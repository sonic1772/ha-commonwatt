"""Energy from meter readings: distribute counter deltas per time slice.

Pure Python, no Home Assistant dependency.

How it works
------------
* Time is cut into slices (default 60 s). At the end of a slice every node
  (meter or source) gets the energy its calibrated counters advanced in that
  slice: ``in`` counter minus ``out`` counter (import - export for meters,
  production - drawn for sources).
* A side without a counter, or whose counter is missing or implausible, is
  filled with the power integrated over the slice. That energy is counted as
  estimated. When a counter returns, its first reading only sets a new
  baseline, so nothing is counted twice.
* The slice energies, divided by the slice length, are average powers. The
  normal calculation core splits them exactly as it splits live power, so
  the distribution rules stay the same and the totals equal the counters.
* If a node has neither a counter nor any power value, the slice is kept
  open (counters are not consumed) until it can be closed.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

MAX_POWER_W = 100_000.0
DEFAULT_SLICE_SECONDS = 60


@dataclass
class NodeReading:
    """Counters of one node at the end of a slice (Wh, None = no value)."""

    in_wh: float | None = None
    out_wh: float | None = None
    has_in: bool = False  # a counter is configured for this side
    has_out: bool = False
    limit_w: float = MAX_POWER_W


@dataclass
class Slice:
    """Energy of one closed slice."""

    seconds: float
    net_wh: dict[str, float]  # node -> in - out
    in_wh: dict[str, float]
    out_wh: dict[str, float]
    estimated_wh: float = 0.0
    from_counters: int = 0  # sides taken from counters
    from_power: int = 0  # sides filled from power

    def avg_power(self, node: str) -> float:
        """Average net power of a node in the slice (W)."""
        return self.net_wh.get(node, 0.0) * 3600 / self.seconds if self.seconds > 0 else 0.0


@dataclass
class _Baseline:
    value: float | None = None
    at: float | None = None


@dataclass
class Slicer:
    """Cuts time into slices and measures each node's energy per slice."""

    length: float = DEFAULT_SLICE_SECONDS
    start: float | None = None
    baselines: dict[str, _Baseline] = field(default_factory=dict)
    # power integrated since the slice start, per node and side
    integrated_in: dict[str, float] = field(default_factory=dict)
    integrated_out: dict[str, float] = field(default_factory=dict)
    seen: set[str] = field(default_factory=set)
    last_tick: float | None = None
    last_power: dict[str, float] = field(default_factory=dict)
    rejected: dict[str, int] = field(default_factory=dict)

    def tick(self, now: float, power: dict[str, float], max_gap: float) -> None:
        """Integrate the power of the previous tick, then remember ``power``."""
        if self.start is None:
            self.start = now
        if self.last_tick is not None:
            seconds = now - self.last_tick
            if 0 < seconds <= max_gap:
                hours = seconds / 3600
                for node, watts in self.last_power.items():
                    self.integrated_in[node] = self.integrated_in.get(node, 0.0) + max(watts, 0.0) * hours
                    self.integrated_out[node] = self.integrated_out.get(node, 0.0) + max(-watts, 0.0) * hours
                    self.seen.add(node)
        self.last_tick = now
        self.last_power = dict(power)

    def due(self, now: float) -> bool:
        """True when the current slice is long enough to be closed."""
        return self.start is not None and now - self.start >= self.length

    def _delta(self, name: str, value: float | None, now: float, limit_w: float) -> tuple[float | None, bool]:
        """Increase of a counter since its baseline; second item: plausible."""
        base = self.baselines.get(name)
        if value is None or base is None or base.value is None or base.at is None:
            return None, True
        delta = value - base.value
        hours = max(now - base.at, 0.0) / 3600
        if delta < 0 or delta > limit_w * hours * 1.1 + 1:
            return None, False
        return delta, True

    def close(self, now: float, readings: dict[str, NodeReading]) -> Slice | None:
        """Close the slice; None when a node has no information yet."""
        if self.start is None:
            return None
        seconds = now - self.start
        if seconds <= 0:
            return None
        net: dict[str, float] = {}
        ins: dict[str, float] = {}
        outs: dict[str, float] = {}
        new_base: dict[str, float | None] = {}
        estimated = 0.0
        counted = filled = 0
        for node, reading in readings.items():
            values: list[float] = []
            for side, has, value, integrated in (
                ("in", reading.has_in, reading.in_wh, self.integrated_in),
                ("out", reading.has_out, reading.out_wh, self.integrated_out),
            ):
                name = f"{node}:{side}"
                delta: float | None = None
                if has:
                    delta, plausible = self._delta(name, value, now, reading.limit_w)
                    if not plausible:
                        self.rejected[name] = self.rejected.get(name, 0) + 1
                    # a missing value clears the baseline: no double counting later
                    new_base[name] = value
                if delta is not None:
                    counted += 1
                    values.append(delta)
                    continue
                if node not in self.seen and has:
                    # counter missing and no power either: nothing known about
                    # this side, keep the slice open, but let counters without
                    # a baseline start counting now
                    self._start_baselines(new_base, now)
                    return None
                # a side without a counter falls back to power (0 if none)
                fallback = integrated.get(node, 0.0)
                values.append(fallback)
                if has:
                    filled += 1
                    estimated += fallback
            if node not in self.seen and not (reading.has_in or reading.has_out):
                self._start_baselines(new_base, now)
                return None
            ins[node], outs[node] = values
            net[node] = values[0] - values[1]
        for name, value in new_base.items():
            self.baselines[name] = _Baseline(value, now if value is not None else None)
        self.start = now
        self.integrated_in = {}
        self.integrated_out = {}
        self.seen = set()
        return Slice(seconds, net, ins, outs, estimated, counted, filled)

    def _start_baselines(self, values: dict[str, float | None], now: float) -> None:
        for name, value in values.items():
            base = self.baselines.get(name)
            if value is not None and (base is None or base.value is None):
                self.baselines[name] = _Baseline(value, now)

    # ---------- persistence ----------
    def as_dict(self) -> dict[str, Any]:
        """Data to store between restarts (counter baselines and slice start)."""
        return {
            "start": self.start,
            "baselines": {k: [b.value, b.at] for k, b in self.baselines.items()},
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any] | None, length: float) -> Slicer:
        """Restore a slicer; a broken store gives a fresh one."""
        slicer = cls(length=length)
        if not data:
            return slicer
        try:
            slicer.start = data.get("start")
            slicer.baselines = {
                k: _Baseline(v[0], v[1]) for k, v in data.get("baselines", {}).items()
            }
        except (TypeError, IndexError, AttributeError):
            return cls(length=length)
        return slicer
