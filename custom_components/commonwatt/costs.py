"""Electricity costs and revenues on top of the energy ledger.

Pure Python, no Home Assistant dependency.

How it works
------------
* After every calculation the energy accounts of the shown ledger are
  compared with the last seen values. Each increase is priced with the price
  valid *now* and added to money accounts. A dynamic tariff (price entity)
  is therefore charged at the price of the moment the energy was booked, and
  a changed fixed price only applies from the change on.
* Energy booked before costs were set up is never charged: the first run only
  remembers the current totals.
* Energy without a price (nothing configured, price entity unavailable and no
  fixed fallback) is not charged later either.

Money accounts
--------------
* ``party:<id>:grid`` – grid energy of a party times the grid price
* ``party:<id>:source:<sid>`` – energy of a source used by a party times its price
* ``party:<id>:total`` – sum of the two above
* ``source:<sid>:sales`` – what the parties paid for the source's energy
* ``source:<sid>:feed_in`` – fed-in energy times the feed-in tariff
* ``grid:import`` – grid import of the building times the grid price
"""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import date
from typing import Any

from .energy import GRID_IMPORT, party_key, source_key

COST_GRID_IMPORT = "grid:import"


def party_cost_key(party_id: str, what: str) -> str:
    """Money account of a party: total, grid or source:<sid>."""
    return f"party:{party_id}:{what}"


def source_money_key(source_id: str, what: str) -> str:
    """Money account of a source: sales or feed_in."""
    return f"source:{source_id}:{what}"


@dataclass(frozen=True)
class SourcePrices:
    """Prices of one source in currency per kWh (None = not priced)."""

    price: float | None = None  # what a party pays for energy it used
    feed_in: float | None = None  # what the grid operator pays for feed-in
    owner: str | None = None  # party of a private source, None when shared


@dataclass(frozen=True)
class PricePlan:
    """All prices valid at one moment."""

    parties: tuple[str, ...] = ()
    grid: float | None = None
    sources: dict[str, SourcePrices] = field(default_factory=dict)


def price_factor(unit: str | None) -> float:
    """Factor that turns a price in ``unit`` into currency per kWh.

    Understands ``…/kWh``, ``…/MWh`` and ``…/Wh`` and cent prices
    (``ct/kWh``, ``cent/kWh``, ``¢/kWh``). Anything else counts as per kWh.
    """
    if not unit:
        return 1.0
    text = unit.strip().lower().replace(" ", "")
    factor = 1.0
    if text.endswith("/mwh"):
        factor = 0.001
    elif text.endswith("/wh"):
        factor = 1000.0
    if text.startswith(("ct", "cent", "¢", "c/")):
        factor /= 100
    return factor


def _number(value: Any) -> float | None:
    if value in (None, ""):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _day(value: Any) -> date | None:
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(str(value))
    except ValueError:
        return None


def fixed_price(
    data: Mapping[str, Any], fixed_key: str, next_key: str, from_key: str, today: date
) -> float | None:
    """Fixed price valid ``today``.

    A new price entered ahead of time takes over from the start of its
    valid-from day; until then (or without a valid date) the current one applies.
    """
    start = _day(data.get(from_key))
    upcoming = _number(data.get(next_key))
    if upcoming is not None and start is not None and today >= start:
        return upcoming
    return _number(data.get(fixed_key))


@dataclass
class CostBook:
    """Running money totals of one building."""

    totals: dict[str, float] = field(default_factory=dict)
    # energy totals (Wh) seen at the last update, per ledger account
    seen: dict[str, float] = field(default_factory=dict)
    started: bool = False

    def _add(self, key: str, amount: float) -> None:
        if amount:
            self.totals[key] = self.totals.get(key, 0.0) + amount

    def _charge(self, party: str, what: str, amount: float) -> None:
        self._add(party_cost_key(party, what), amount)
        self._add(party_cost_key(party, "total"), amount)

    def update(self, energy: dict[str, float], plan: PricePlan) -> None:
        """Price what the energy accounts grew by since the last update."""
        grown: dict[str, float] = {}
        for key, value in energy.items():
            before = self.seen.get(key, None if not self.started else 0.0)
            if before is not None and value > before:
                grown[key] = value - before
            self.seen[key] = value
        first = not self.started
        self.started = True
        if first:
            return

        def kwh(key: str) -> float:
            return grown.get(key, 0.0) / 1000

        if plan.grid is not None:
            for pid in plan.parties:
                self._charge(pid, "grid", kwh(party_key(pid, "grid")) * plan.grid)
            self._add(COST_GRID_IMPORT, kwh(GRID_IMPORT) * plan.grid)

        private: dict[str, list[str]] = {}
        for sid, prices in plan.sources.items():
            if prices.feed_in is not None:
                self._add(
                    source_money_key(sid, "feed_in"),
                    kwh(source_key(sid, "feed_in")) * prices.feed_in,
                )
            if prices.owner is not None:
                private.setdefault(prices.owner, []).append(sid)
                continue
            if prices.price is None:
                continue
            for pid in plan.parties:
                amount = kwh(party_key(pid, f"shared:{sid}")) * prices.price
                self._charge(pid, f"source:{sid}", amount)
                self._add(source_money_key(sid, "sales"), amount)

        for owner, sids in private.items():
            self._charge_private(owner, sids, plan, kwh)

    def _charge_private(
        self,
        owner: str,
        sids: list[str],
        plan: PricePlan,
        kwh: Callable[[str], float],
    ) -> None:
        """Split the owner's energy from own sources by what each source gave."""
        used = kwh(party_key(owner, "own_used"))
        if used <= 0:
            return
        weights = {
            sid: max(kwh(source_key(sid, "production")) - kwh(source_key(sid, "feed_in")), 0.0)
            for sid in sids
        }
        total = sum(weights.values())
        if total <= 0:
            weights = dict.fromkeys(sids, 1.0)
            total = float(len(sids))
        for sid in sids:
            price = plan.sources[sid].price
            if price is None:
                continue
            amount = used * weights[sid] / total * price
            self._charge(owner, f"source:{sid}", amount)
            self._add(source_money_key(sid, "sales"), amount)

    # ---------- reading & persistence ----------
    def value(self, key: str) -> float:
        """Money total of an account."""
        return self.totals.get(key, 0.0)

    def as_dict(self) -> dict[str, Any]:
        """Data to store between restarts."""
        return {"totals": self.totals, "seen": self.seen, "started": self.started}

    @classmethod
    def from_dict(cls, data: dict[str, Any] | None) -> CostBook:
        """Restore a cost book; a missing or broken store gives an empty one."""
        if not data:
            return cls()
        try:
            return cls(
                totals={k: float(v) for k, v in data.get("totals", {}).items()},
                seen={k: float(v) for k, v in data.get("seen", {}).items()},
                started=bool(data.get("started", False)),
            )
        except (TypeError, ValueError, AttributeError):
            return cls()
