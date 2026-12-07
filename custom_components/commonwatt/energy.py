"""Energy bookkeeping (Wh) on top of the power results.

Pure Python, no Home Assistant dependency.

How it works
------------
* Every tick the power result of the *previous* tick is multiplied by the
  time since then and booked on per-party and per-source accounts.
* Gaps (missing values, restarts) are not integrated. Their energy shows up
  later as a difference to the real meter readings.
* Every few minutes the grid meter's import and export counters are compared
  with what was booked in that window. The difference is distributed in
  proportion to how the window was booked (or, after a gap, to the last known
  split) and counted as *estimated* when a gap was involved.
* Booked totals never go down: a negative correction is kept as a debt and
  taken off future bookings, because Home Assistant would read a falling
  ``total_increasing`` sensor as a meter reset.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from .engine import Result

# Upper bound for counter jumps when nothing else is configured.
MAX_POWER_W = 100_000.0

GRID_IMPORT = "grid:import"
GRID_EXPORT = "grid:export"
ESTIMATED = "estimated"


def party_key(party_id: str, what: str) -> str:
    """Account of a party: consumption, grid, own_used, export or shared:<source>."""
    return f"party:{party_id}:{what}"


def source_key(source_id: str, what: str) -> str:
    """Account of a source: production or feed_in."""
    return f"source:{source_id}:{what}"


@dataclass
class SourceCounters:
    """Energy counters of one source for a reconciliation."""

    production_wh: float | None = None
    consumption_wh: float | None = None
    limit_w: float = MAX_POWER_W
    owner: str | None = None  # party of a private source, None when shared


@dataclass
class _Counter:
    value: float | None = None  # last accepted reading in Wh
    at: float | None = None  # timestamp of that reading


@dataclass
class Ledger:
    """Running energy totals of one building."""

    totals: dict[str, float] = field(default_factory=dict)
    debt: dict[str, float] = field(default_factory=dict)
    # bookings since the last reconciliation, per key
    window: dict[str, float] = field(default_factory=dict)
    window_gap: bool = False
    last_tick: float | None = None
    last_result: Result | None = None
    counters: dict[str, _Counter] = field(default_factory=dict)
    last_factor: dict[str, float] = field(default_factory=dict)
    # implausible counter readings per counter since start
    rejected: dict[str, int] = field(default_factory=dict)

    # ---------- booking ----------
    def _book(self, key: str, wh: float, *, window: bool = True) -> None:
        if wh == 0:
            return
        if window:
            self.window[key] = self.window.get(key, 0.0) + wh
        if wh < 0:
            self.debt[key] = self.debt.get(key, 0.0) - wh
            return
        owed = self.debt.get(key, 0.0)
        paid = min(owed, wh)
        if paid:
            self.debt[key] = owed - paid
        self.totals[key] = self.totals.get(key, 0.0) + wh - paid

    def _book_result(self, result: Result, hours: float, *, window: bool = True) -> None:
        for pid, pr in result.parties.items():
            self._book(party_key(pid, "consumption"), pr.consumption * hours, window=window)
            self._book(party_key(pid, "grid"), pr.grid * hours, window=window)
            self._book(party_key(pid, "own_used"), pr.own_used * hours, window=window)
            self._book(party_key(pid, "export"), pr.export * hours, window=window)
            for sid, watts in pr.shared.items():
                self._book(party_key(pid, f"shared:{sid}"), watts * hours, window=window)
        for sid, sr in result.sources.items():
            self._book(source_key(sid, "production"), max(sr.production, 0.0) * hours, window=window)
            self._book(source_key(sid, "consumption"), max(-sr.production, 0.0) * hours, window=window)
            self._book(source_key(sid, "feed_in"), sr.feed_in * hours, window=window)
        grid = result.grid_power
        self._book(GRID_IMPORT, max(grid, 0.0) * hours, window=window)
        self._book(GRID_EXPORT, max(-grid, 0.0) * hours, window=window)

    def tick(self, now: float, result: Result | None, max_gap: float) -> None:
        """Book the time since the last tick, then remember the new result.

        ``result`` is None when no calculation was possible; that time is a gap.
        """
        if self.last_tick is not None and self.last_result is not None:
            seconds = now - self.last_tick
            if 0 < seconds <= max_gap:
                self._book_result(self.last_result, seconds / 3600)
            elif seconds > max_gap:
                self.window_gap = True
        elif self.last_tick is not None:
            self.window_gap = True
        self.last_tick = now
        if result is not None:
            self.last_result = result

    # ---------- reconciliation ----------
    def _counter_delta(
        self, name: str, value_wh: float | None, now: float, limit_w: float = MAX_POWER_W
    ) -> float | None:
        """Accepted increase of a meter counter since its last reading, in Wh.

        A decrease (reset, replaced meter, reading error) or an increase
        faster than ``limit_w`` could produce is not used: counting starts
        again from the new reading and the event is counted as rejected.
        """
        if value_wh is None:
            return None
        counter = self.counters.setdefault(name, _Counter())
        previous, at = counter.value, counter.at
        counter.value, counter.at = value_wh, now
        if previous is None or at is None:
            return None
        delta = value_wh - previous
        hours = max(now - at, 0.0) / 3600
        if delta < 0 or delta > limit_w * hours * 1.1 + 1:
            self.rejected[name] = self.rejected.get(name, 0) + 1
            return None
        return delta

    def _distribute(self, keys: list[tuple[str, float]], residual: float) -> None:
        """Spread ``residual`` Wh over ``keys`` by their weights."""
        total = sum(w for _, w in keys if w > 0)
        if total <= 0:
            return
        for key, weight in keys:
            if weight > 0:
                self._book(key, residual * weight / total, window=False)

    def _grid_import_keys(self) -> list[tuple[str, float]]:
        keys = [(k, v) for k, v in self.window.items() if k.endswith(":grid") and k.startswith("party:")]
        if not any(v > 0 for _, v in keys) and self.last_result is not None:
            keys = [(party_key(pid, "grid"), pr.grid) for pid, pr in self.last_result.parties.items()]
        return keys

    def _grid_export_keys(self) -> list[tuple[str, float]]:
        keys = [
            (k, v) for k, v in self.window.items()
            if (k.startswith("party:") and k.endswith(":export"))
            or (k.startswith("source:") and k.endswith(":feed_in"))
        ]
        if not any(v > 0 for _, v in keys) and self.last_result is not None:
            r = self.last_result
            keys = [(party_key(pid, "export"), pr.export) for pid, pr in r.parties.items()]
            keys += [(source_key(sid, "feed_in"), sr.feed_in) for sid, sr in r.sources.items()]
        return keys

    def reconcile(
        self,
        now: float,
        import_wh: float | None,
        export_wh: float | None,
        *,
        sources: dict[str, SourceCounters] | None = None,
        grid_limit_w: float = MAX_POWER_W,
    ) -> None:
        """Align the booked energy with the real meter counters.

        Sources with counters are aligned first, then the grid meter; the
        window of bookings starts anew afterwards.
        """
        for sid, counters in (sources or {}).items():
            self._reconcile_source(now, sid, counters)
        self.settle_grid(
            self._counter_delta("import", import_wh, now, grid_limit_w),
            self._counter_delta("export", export_wh, now, grid_limit_w),
        )

    def settle_grid(self, import_wh: float | None, export_wh: float | None) -> None:
        """Align the window's grid bookings with measured import and export.

        ``None`` means no measurement for that direction. The difference is
        split like the window's bookings; the window starts anew afterwards.
        """
        for name, delta, total_key, keys_fn in (
            ("import", import_wh, GRID_IMPORT, self._grid_import_keys),
            ("export", export_wh, GRID_EXPORT, self._grid_export_keys),
        ):
            if delta is None:
                continue
            booked = self.window.get(total_key, 0.0)
            residual = delta - booked
            if booked > 0:
                self.last_factor[name] = delta / booked
            if abs(residual) < 0.5:
                continue
            keys = keys_fn()
            # the party accounts that make up this residual ...
            self._distribute(keys, residual)
            # ... and the matching consumption of each party (grid only)
            if name == "import":
                self._distribute(
                    [(k.rsplit(":", 1)[0] + ":consumption", w) for k, w in keys], residual
                )
            self._book(total_key, residual, window=False)
            self._mark_estimated(residual)
        self.window = {}
        self.window_gap = False

    def book_result(self, result: Result, hours: float) -> None:
        """Book a result held for ``hours`` into the window (public helper)."""
        self._book_result(result, hours)

    def book_estimated(self, wh: float) -> None:
        """Count energy as estimated."""
        self._book(ESTIMATED, abs(wh), window=False)

    def copy_totals(self) -> Ledger:
        """A new ledger starting at this one's totals (no window, no counters)."""
        return Ledger(totals=dict(self.totals))

    def add_increase(self, before: dict[str, float], after: dict[str, float]) -> None:
        """Book how much each account of another ledger grew."""
        for key, value in after.items():
            grown = value - before.get(key, 0.0)
            if grown > 0:
                self.totals[key] = self.totals.get(key, 0.0) + grown

    def _mark_estimated(self, residual: float) -> None:
        if self.window_gap:
            self._book(ESTIMATED, abs(residual), window=False)

    def _reconcile_source(self, now: float, sid: str, counters: SourceCounters) -> None:
        """Align a source's production and consumption with its counters."""
        prod_key = source_key(sid, "production")
        delta = self._counter_delta(prod_key, counters.production_wh, now, counters.limit_w)
        if delta is not None:
            residual = delta - self.window.get(prod_key, 0.0)
            if abs(residual) >= 0.5:
                self._spread_production(sid, counters.owner, residual)
                self._book(prod_key, residual, window=False)
                self._mark_estimated(residual)
        cons_key = source_key(sid, "consumption")
        delta = self._counter_delta(cons_key, counters.consumption_wh, now, counters.limit_w)
        if delta is not None:
            residual = delta - self.window.get(cons_key, 0.0)
            if abs(residual) >= 0.5:
                self._book(cons_key, residual, window=False)
                self._mark_estimated(residual)

    def _spread_production(self, sid: str, owner: str | None, residual: float) -> None:
        """Hand a production difference to whoever received the energy.

        In proportion to the window (or, after a gap, the last split): the
        parties that used it (their supply and consumption) and the feed-in.
        """
        feed_key = source_key(sid, "feed_in")
        if owner is None:
            suffix = f":shared:{sid}"
            used = {k: v for k, v in self.window.items() if k.startswith("party:") and k.endswith(suffix)}
        else:
            used = {party_key(owner, "own_used"): self.window.get(party_key(owner, "own_used"), 0.0)}
        feed = self.window.get(feed_key, 0.0)
        if sum(v for v in used.values() if v > 0) + max(feed, 0.0) <= 0 and self.last_result is not None:
            r = self.last_result
            if owner is None:
                used = {party_key(pid, f"shared:{sid}"): pr.shared.get(sid, 0.0) for pid, pr in r.parties.items()}
            elif owner in r.parties:
                used = {party_key(owner, "own_used"): r.parties[owner].own_used}
            feed = r.sources[sid].feed_in if sid in r.sources else 0.0
        total = sum(v for v in used.values() if v > 0) + max(feed, 0.0)
        if total <= 0:
            return
        for key, weight in used.items():
            if weight <= 0:
                continue
            part = residual * weight / total
            self._book(key, part, window=False)
            self._book(key.split(":")[0] + ":" + key.split(":")[1] + ":consumption", part, window=False)
        if feed > 0:
            part = residual * feed / total
            self._book(feed_key, part, window=False)
            if owner is not None:
                self._book(party_key(owner, "export"), part, window=False)

    # ---------- reading & persistence ----------
    def value(self, key: str) -> float:
        """Booked total of an account in Wh."""
        return self.totals.get(key, 0.0)

    def as_dict(self) -> dict[str, Any]:
        """Data to store between restarts."""
        return {
            "totals": self.totals,
            "debt": self.debt,
            "last_tick": self.last_tick,
            "window": self.window,
            "counters": {k: [c.value, c.at] for k, c in self.counters.items()},
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any] | None) -> Ledger:
        """Restore a ledger; a missing or broken store gives an empty one."""
        ledger = cls()
        if not data:
            return ledger
        try:
            ledger.totals = {k: float(v) for k, v in data.get("totals", {}).items()}
            ledger.debt = {k: float(v) for k, v in data.get("debt", {}).items()}
            ledger.last_tick = data.get("last_tick")
            ledger.window = {k: float(v) for k, v in data.get("window", {}).items()}
            ledger.counters = {
                k: _Counter(v[0], v[1]) for k, v in data.get("counters", {}).items()
            }
        except (TypeError, ValueError, IndexError, AttributeError):
            return cls()
        # time since the last run is a gap until the counters say otherwise
        ledger.window_gap = ledger.last_tick is not None
        return ledger
