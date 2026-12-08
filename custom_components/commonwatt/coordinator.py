"""Coordinator: reads the configured entities on a fixed tick and runs the engine.

The configuration is handled as a flat list of *nodes*
(``{"id", "type", "title", "data"}``), one per config sub entry. The same
functions turn a draft node list from the panel into a preview, so the editor
can show live results before anything is saved.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import timedelta
import logging
import time
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN, UnitOfPower
from homeassistant.core import CoreState, HomeAssistant, callback
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from homeassistant.util import dt as dt_util

from .const import (
    CONF_EXPORT_ENERGY,
    CONF_IMPORT_ENERGY,
    CONF_CONSUMPTION_ENERGY,
    CONF_ENERGY_METHOD,
    CONF_FEED_IN_PRICE,
    CONF_FEED_IN_PRICE_ENTITY,
    CONF_INVERT,
    CONF_KIND,
    CONF_MAX_POWER,
    CONF_METER,
    CONF_OWNER,
    CONF_OWNERSHIP,
    CONF_PARENT,
    CONF_POWER_ENTITY,
    CONF_POWER_MODE,
    CONF_PRICE,
    CONF_PRICE_ENTITY,
    CONF_PRODUCTION_ENERGY,
    CONF_RULE,
    CONF_SHARES,
    CONF_SLICE_SECONDS,
    CONF_UPDATE_INTERVAL,
    DEFAULT_ENERGY_METHOD,
    DEFAULT_MAX_POWER,
    DEFAULT_SLICE_SECONDS,
    DEFAULT_UPDATE_INTERVAL,
    DOMAIN,
    ENERGY_METHOD_METERS,
    ENERGY_METHOD_POWER,
    NO_PARENT,
    PRICE_CHANGES,
    POWER_MODE_UNSIGNED,
    SUBENTRY_METER,
    SUBENTRY_PARTY,
    SUBENTRY_SOURCE,
)
from .costs import CostBook, PricePlan, SourcePrices, fixed_price, price_factor
from .energy import Ledger, SourceCounters
from .metered import NodeReading, Slice, Slicer
from .engine import (
    Meter,
    MeterKind,
    Ownership,
    Party,
    Result,
    Rule,
    Source,
    Topology,
    TopologyError,
    calculate,
    validate,
)

_LOGGER = logging.getLogger(__name__)

type CommonWattConfigEntry = ConfigEntry[CommonWattCoordinator]

# seconds between two comparisons with the grid meter's counters
RECONCILE_INTERVAL = 300
STORAGE_VERSION = 1

_ENERGY_FACTORS = {"Wh": 1.0, "kWh": 1000.0, "MWh": 1_000_000.0}

_POWER_FACTORS = {
    UnitOfPower.WATT: 1.0,
    UnitOfPower.KILO_WATT: 1000.0,
    UnitOfPower.MEGA_WATT: 1_000_000.0,
}


def signal_update(entry_id: str) -> str:
    """Dispatcher signal sent after every calculation of a building."""
    return f"{DOMAIN}_update_{entry_id}"


def nodes_from_entry(entry: ConfigEntry) -> list[dict[str, Any]]:
    """The building's configuration as a node list."""
    return [
        {"id": sub_id, "type": sub.subentry_type, "title": sub.title, "data": dict(sub.data)}
        for sub_id, sub in entry.subentries.items()
    ]


def build_topology(nodes: list[dict[str, Any]]) -> Topology:
    """Translate a node list into an engine topology."""
    meters: list[Meter] = []
    parties: list[Party] = []
    sources: list[Source] = []
    for node in nodes:
        data = node["data"]
        if node["type"] == SUBENTRY_METER:
            parent = data.get(CONF_PARENT)
            meters.append(
                Meter(
                    id=node["id"],
                    name=node["title"],
                    kind=MeterKind(data[CONF_KIND]),
                    parent_id=None if parent in (None, NO_PARENT) else parent,
                )
            )
        elif node["type"] == SUBENTRY_PARTY:
            parties.append(Party(id=node["id"], name=node["title"], meter_id=data[CONF_METER]))
        elif node["type"] == SUBENTRY_SOURCE:
            sources.append(
                Source(
                    id=node["id"],
                    name=node["title"],
                    meter_id=data[CONF_METER],
                    ownership=Ownership(data[CONF_OWNERSHIP]),
                    owner_id=data.get(CONF_OWNER),
                    rule=Rule(data.get(CONF_RULE, Rule.FIXED_SURPLUS)),
                    shares={k: float(v) for k, v in (data.get(CONF_SHARES) or {}).items()},
                )
            )
    return Topology(tuple(meters), tuple(parties), tuple(sources))


@dataclass
class _Direction:
    """Remembers the last import/export counters of an unsigned grid meter."""

    import_value: float | None = None
    export_value: float | None = None
    sign: float = 1.0


@dataclass
class CommonWattData:
    """Outcome of one calculation tick."""

    result: Result | None = None
    missing: list[str] = field(default_factory=list)
    error: str | None = None
    # the power values read in this tick (also when some are missing)
    meter_power: dict[str, float] = field(default_factory=dict)
    source_power: dict[str, float] = field(default_factory=dict)


# how long the last plausible value stands in for an implausible reading
HOLD_SECONDS = 60


def _limit(data: dict[str, Any]) -> float:
    """Configured highest plausible power of a node in W."""
    try:
        value = float(data.get(CONF_MAX_POWER) or DEFAULT_MAX_POWER)
    except (TypeError, ValueError):
        return DEFAULT_MAX_POWER
    return value if value > 0 else DEFAULT_MAX_POWER


class InputReader:
    """Reads power values for a node list from the state machine."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Set up the reader."""
        self.hass = hass
        self._directions: dict[str, _Direction] = {}
        # last plausible value per entity and when it was read
        self._good: dict[str, tuple[float, float]] = {}
        # implausible readings per entity since start
        self.rejected: dict[str, int] = {}

    def power(
        self,
        entity_id: str | None,
        limit: float = DEFAULT_MAX_POWER,
        *,
        remember: bool = True,
    ) -> float | None:
        """Power of an entity in W, or None when it has no usable value.

        A reading above ``limit`` is a measurement or transmission error: it
        is counted and the last plausible value is used for up to
        ``HOLD_SECONDS``, so a single outlier neither books energy nor makes
        the live values drop out.
        """
        if not entity_id:
            return None
        state = self.hass.states.get(entity_id)
        if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            return None
        try:
            value = float(state.state)
        except ValueError:
            return None
        unit = state.attributes.get("unit_of_measurement", UnitOfPower.WATT)
        watts = value * _POWER_FACTORS.get(unit, 1.0)
        now = time.monotonic()
        if abs(watts) > limit:
            if remember:
                self.rejected[entity_id] = self.rejected.get(entity_id, 0) + 1
            good = self._good.get(entity_id)
            if good is not None and now - good[1] <= HOLD_SECONDS:
                return good[0]
            return None
        if remember:
            self._good[entity_id] = (watts, now)
        return watts

    def energy_wh(self, entity_id: str | None) -> float | None:
        """Meter counter in Wh, or None when it has no usable value."""
        if not entity_id:
            return None
        state = self.hass.states.get(entity_id)
        if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            return None
        try:
            value = float(state.state)
        except ValueError:
            return None
        unit = state.attributes.get("unit_of_measurement", "kWh")
        return value * _ENERGY_FACTORS.get(unit, 1000.0)

    def _number(self, entity_id: str | None) -> float | None:
        if not entity_id:
            return None
        state = self.hass.states.get(entity_id)
        if state is None:
            return None
        try:
            return float(state.state)
        except ValueError:
            return None

    def price(self, data: dict[str, Any], fixed_key: str, entity_key: str) -> float | None:
        """Price per kWh of a node: the price entity while it has a value, else the fixed price.

        The fixed price is the new one once its valid-from day has begun.
        """
        entity_id = data.get(entity_key)
        state = self.hass.states.get(entity_id) if entity_id else None
        if state is not None:
            try:
                value = float(state.state)
            except ValueError:
                pass
            else:
                return value * price_factor(state.attributes.get("unit_of_measurement"))
        next_key, from_key = PRICE_CHANGES[fixed_key]
        return fixed_price(data, fixed_key, next_key, from_key, dt_util.now().date())

    def grid_sign(self, node_id: str, data: dict[str, Any], *, remember: bool = True) -> float:
        """Direction of an unsigned grid meter from its energy counters."""
        direction = self._directions.get(node_id, _Direction())
        if not remember:
            return direction.sign
        imp = self._number(data.get(CONF_IMPORT_ENERGY))
        exp = self._number(data.get(CONF_EXPORT_ENERGY))
        if imp is not None and direction.import_value is not None and imp > direction.import_value:
            direction.sign = 1.0
        if exp is not None and direction.export_value is not None and exp > direction.export_value:
            direction.sign = -1.0
        if imp is not None:
            direction.import_value = imp
        if exp is not None:
            direction.export_value = exp
        self._directions[node_id] = direction
        return direction.sign

    def read(
        self, nodes: list[dict[str, Any]], *, remember: bool = True
    ) -> tuple[dict[str, float], dict[str, float], list[str]]:
        """Meter and source power for all nodes, plus entities without a value."""
        meter_power: dict[str, float] = {}
        source_power: dict[str, float] = {}
        missing: list[str] = []
        for node in nodes:
            data = node["data"]
            if node["type"] == SUBENTRY_METER:
                if data.get(CONF_KIND) == MeterKind.VIRTUAL:
                    continue
                value = self.power(data.get(CONF_POWER_ENTITY), _limit(data), remember=remember)
                if value is None:
                    missing.append(data.get(CONF_POWER_ENTITY) or node["title"])
                    continue
                if data.get(CONF_POWER_MODE) == POWER_MODE_UNSIGNED:
                    value = abs(value) * self.grid_sign(node["id"], data, remember=remember)
                if data.get(CONF_INVERT):
                    value = -value
                meter_power[node["id"]] = value
            elif node["type"] == SUBENTRY_SOURCE:
                value = self.power(data.get(CONF_POWER_ENTITY), _limit(data), remember=remember)
                if value is None:
                    missing.append(data.get(CONF_POWER_ENTITY) or node["title"])
                    continue
                source_power[node["id"]] = -value if data.get(CONF_INVERT) else value
        return meter_power, source_power, missing

    def evaluate(self, nodes: list[dict[str, Any]], *, remember: bool = True) -> CommonWattData:
        """Validate and calculate a node list against the current states."""
        try:
            topology = build_topology(nodes)
            validate(topology)
        except (TopologyError, KeyError, ValueError) as err:
            return CommonWattData(error=str(err) or type(err).__name__)
        meter_power, source_power, missing = self.read(nodes, remember=remember)
        if missing:
            return CommonWattData(
                missing=missing, meter_power=meter_power, source_power=source_power
            )
        return CommonWattData(
            result=calculate(topology, meter_power, source_power),
            meter_power=meter_power,
            source_power=source_power,
        )


class CommonWattCoordinator(DataUpdateCoordinator[CommonWattData]):
    """Fixed-tick calculation for one building."""

    config_entry: CommonWattConfigEntry

    def __init__(self, hass: HomeAssistant, entry: CommonWattConfigEntry) -> None:
        """Set up the coordinator."""
        interval = entry.data.get(CONF_UPDATE_INTERVAL, DEFAULT_UPDATE_INTERVAL)
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=DOMAIN,
            update_interval=timedelta(seconds=interval),
            always_update=True,
        )
        self.nodes = nodes_from_entry(entry)
        try:
            self.topology = build_topology(self.nodes)
        except (KeyError, ValueError):
            self.topology = Topology((), (), ())
        self.reader = InputReader(hass)
        method = entry.data.get(CONF_ENERGY_METHOD, DEFAULT_ENERGY_METHOD)
        self.method = method if method in (ENERGY_METHOD_POWER, ENERGY_METHOD_METERS) else DEFAULT_ENERGY_METHOD
        self.slice_seconds = float(entry.data.get(CONF_SLICE_SECONDS, DEFAULT_SLICE_SECONDS))
        # what the energy sensors show: grows with the chosen method
        self.ledger = Ledger()
        # both methods always run, for comparison
        self.ledger_power = Ledger()
        self.ledger_meters = Ledger()
        self.slicer = Slicer(length=self.slice_seconds)
        self.last_slice: Slice | None = None
        # money on top of the shown ledger
        self.costs = CostBook()
        self._snapshot: dict[str, float] = {}
        self._store: Store[dict[str, Any]] = Store(
            hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}"
        )
        self._interval = interval
        self._last_reconcile: float | None = None
        self._error: str | None = None
        self._reported = False
        self._missing: tuple[str, ...] = ()
        self._unsub_signal = self.async_add_listener(self._notify)

    @callback
    def _notify(self) -> None:
        async_dispatcher_send(self.hass, signal_update(self.config_entry.entry_id))

    def ledger_for(self, method: str | None) -> Ledger:
        """The ledger of a method; None gives the one the sensors show."""
        if method == ENERGY_METHOD_POWER:
            return self.ledger_power
        if method == ENERGY_METHOD_METERS:
            return self.ledger_meters
        return self.ledger

    async def async_load(self) -> None:
        """Restore the energy totals of the last run."""
        self.restore(await self._store.async_load())

    def restore(self, stored: dict[str, Any] | None) -> None:
        """Rebuild the ledgers from stored data.

        A store from before the meter method holds one power ledger: it goes
        on as the power ledger, and the shown and meter ledgers start at its
        totals so all three can be compared directly.
        """
        if stored and "totals" in stored:
            stored = {"power": stored}
        stored = stored or {}
        self.ledger_power = Ledger.from_dict(stored.get("power"))
        self.ledger = (
            Ledger.from_dict(stored["main"]) if stored.get("main")
            else self.ledger_power.copy_totals()
        )
        self.ledger_meters = (
            Ledger.from_dict(stored["meters"]) if stored.get("meters")
            else self.ledger_power.copy_totals()
        )
        self.slicer = Slicer.from_dict(stored.get("slicer"), self.slice_seconds)
        self.costs = CostBook.from_dict(stored.get("costs"))
        snapshot = stored.get("snapshot")
        if stored.get("method") == self.method and isinstance(snapshot, dict):
            self._snapshot = {k: float(v) for k, v in snapshot.items()}
        else:
            # method changed (or new): count from the chosen ledger's current totals
            self._snapshot = dict(self.ledger_for(self.method).totals)

    def as_dict(self) -> dict[str, Any]:
        """Everything to store between restarts."""
        return {
            "method": self.method,
            "main": self.ledger.as_dict(),
            "power": self.ledger_power.as_dict(),
            "meters": self.ledger_meters.as_dict(),
            "slicer": self.slicer.as_dict(),
            "snapshot": self._snapshot,
            "costs": self.costs.as_dict(),
        }

    async def async_save(self) -> None:
        """Write the energy totals now (on unload)."""
        await self._store.async_save(self.as_dict())

    def price_plan(self) -> PricePlan:
        """Prices valid now: grid price of the grid meter, prices of every source."""
        grid: float | None = None
        sources: dict[str, SourcePrices] = {}
        for node in self.nodes:
            data = node["data"]
            if node["type"] == SUBENTRY_METER and data.get(CONF_KIND) == MeterKind.GRID:
                grid = self.reader.price(data, CONF_PRICE, CONF_PRICE_ENTITY)
            elif node["type"] == SUBENTRY_SOURCE:
                private = data.get(CONF_OWNERSHIP) != Ownership.SHARED
                sources[node["id"]] = SourcePrices(
                    price=self.reader.price(data, CONF_PRICE, CONF_PRICE_ENTITY),
                    feed_in=self.reader.price(data, CONF_FEED_IN_PRICE, CONF_FEED_IN_PRICE_ENTITY),
                    owner=data.get(CONF_OWNER) if private else None,
                )
        return PricePlan(
            parties=tuple(p.id for p in self.topology.parties), grid=grid, sources=sources
        )

    def _source_counters(self) -> dict[str, SourceCounters]:
        counters: dict[str, SourceCounters] = {}
        for node in self.nodes:
            if node["type"] != SUBENTRY_SOURCE:
                continue
            data = node["data"]
            prod = self.reader.energy_wh(data.get(CONF_PRODUCTION_ENERGY))
            cons = self.reader.energy_wh(data.get(CONF_CONSUMPTION_ENERGY))
            if prod is None and cons is None:
                continue
            private = data.get(CONF_OWNERSHIP) != Ownership.SHARED
            counters[node["id"]] = SourceCounters(
                production_wh=prod,
                consumption_wh=cons,
                limit_w=_limit(data),
                owner=data.get(CONF_OWNER) if private else None,
            )
        return counters

    def _root_limit(self) -> float:
        for n in self.nodes:
            if n["type"] == SUBENTRY_METER and n["data"].get(CONF_PARENT, NO_PARENT) in (None, NO_PARENT):
                return _limit(n["data"])
        return DEFAULT_MAX_POWER

    def _root_counters(self) -> tuple[float | None, float | None]:
        root = next(
            (
                n for n in self.nodes
                if n["type"] == SUBENTRY_METER
                and n["data"].get(CONF_PARENT, NO_PARENT) in (None, NO_PARENT)
            ),
            None,
        )
        if root is None:
            return None, None
        data = root["data"]
        return (
            self.reader.energy_wh(data.get(CONF_IMPORT_ENERGY)),
            self.reader.energy_wh(data.get(CONF_EXPORT_ENERGY)),
        )

    def _readings(self) -> dict[str, NodeReading]:
        """Counters of every measured node for the meter method."""
        readings: dict[str, NodeReading] = {}
        for node in self.nodes:
            data = node["data"]
            if node["type"] == SUBENTRY_METER:
                if data.get(CONF_KIND) == MeterKind.VIRTUAL:
                    continue
                in_entity, out_entity = data.get(CONF_IMPORT_ENERGY), data.get(CONF_EXPORT_ENERGY)
            elif node["type"] == SUBENTRY_SOURCE:
                in_entity = data.get(CONF_PRODUCTION_ENERGY)
                out_entity = data.get(CONF_CONSUMPTION_ENERGY)
            else:
                continue
            readings[node["id"]] = NodeReading(
                in_wh=self.reader.energy_wh(in_entity),
                out_wh=self.reader.energy_wh(out_entity),
                has_in=bool(in_entity),
                has_out=bool(out_entity),
                limit_w=_limit(data),
            )
        return readings

    def _book_slice(self, piece: Slice) -> None:
        """Split one slice's energy with the calculation core and book it."""
        topology = self.topology
        meter_power = {
            m.id: piece.avg_power(m.id) for m in topology.meters if m.kind is not MeterKind.VIRTUAL
        }
        source_power = {s.id: piece.avg_power(s.id) for s in topology.sources}
        result = calculate(topology, meter_power, source_power)
        ledger = self.ledger_meters
        ledger.book_result(result, piece.seconds / 3600)
        root = next(m.id for m in topology.meters if m.parent_id is None)
        # import and export within one slice cancel in the net value
        ledger.settle_grid(piece.in_wh.get(root), piece.out_wh.get(root))
        ledger.book_estimated(piece.estimated_wh)
        if piece.seconds > 3 * self.slice_seconds:
            # after an outage the measured energy is split by the average
            ledger.book_estimated(piece.in_wh.get(root, 0.0) + piece.out_wh.get(root, 0.0))

    def _run_meter_method(self, now: float, data: CommonWattData) -> None:
        self.slicer.tick(
            now, {**data.meter_power, **data.source_power}, max_gap=max(3 * self._interval, 30)
        )
        if data.error or not self.slicer.due(now):
            return
        piece = self.slicer.close(now, self._readings())
        if piece is not None:
            self.last_slice = piece
            self._book_slice(piece)

    async def _async_update_data(self) -> CommonWattData:
        data = self.reader.evaluate(self.nodes)
        now = time.time()
        self.ledger_power.tick(now, data.result, max_gap=max(3 * self._interval, 30))
        if self._last_reconcile is None or now - self._last_reconcile >= RECONCILE_INTERVAL:
            self.ledger_power.reconcile(
                now,
                *self._root_counters(),
                sources=self._source_counters(),
                grid_limit_w=self._root_limit(),
            )
            self._last_reconcile = now
        self._run_meter_method(now, data)
        chosen = self.ledger_for(self.method).totals
        self.ledger.add_increase(self._snapshot, chosen)
        self._snapshot = dict(chosen)
        self.costs.update(self.ledger.totals, self.price_plan())
        self._store.async_delay_save(self.as_dict, 60)
        self._report(data)
        return data

    @callback
    def _report(self, data: CommonWattData) -> None:
        """Log a problem once when it starts and once when it is over.

        An invalid layout also becomes a repair issue, because only the user
        can fix it (in the CommonWatt panel).
        """
        entry = self.config_entry
        issue_id = f"invalid_layout_{entry.entry_id}"
        if data.error:
            if self._error != data.error:
                _LOGGER.warning("%s: the meter layout is invalid (%s)", entry.title, data.error)
                ir.async_create_issue(
                    self.hass, DOMAIN, issue_id,
                    is_fixable=False,
                    severity=ir.IssueSeverity.ERROR,
                    translation_key="invalid_layout",
                    translation_placeholders={"building": entry.title, "error": data.error},
                )
        elif self._error is not None or not self._reported:
            # also on the first run: an issue may be left from before a reload
            if self._error is not None:
                _LOGGER.info("%s: the meter layout is valid again", entry.title)
            ir.async_delete_issue(self.hass, DOMAIN, issue_id)
        self._reported = True
        self._error = data.error

        missing = tuple(sorted(data.missing))
        if missing and self.hass.state is not CoreState.running:
            # during start-up other integrations are still loading their sensors
            return
        if missing and not self._missing:
            _LOGGER.warning(
                "%s: no usable value from %s, live values are unavailable",
                entry.title, ", ".join(missing),
            )
        elif self._missing and not missing:
            _LOGGER.info("%s: all meters report again", entry.title)
        self._missing = missing
