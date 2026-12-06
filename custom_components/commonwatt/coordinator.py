"""Coordinator: reads the configured entities on a fixed tick and runs the engine."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import timedelta
import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN, UnitOfPower
from homeassistant.core import HomeAssistant
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import (
    CONF_EXPORT_ENERGY,
    CONF_IMPORT_ENERGY,
    CONF_INVERT,
    CONF_KIND,
    CONF_METER,
    CONF_OWNER,
    CONF_OWNERSHIP,
    CONF_PARENT,
    CONF_POWER_ENTITY,
    CONF_POWER_MODE,
    CONF_RULE,
    CONF_SHARES,
    CONF_UPDATE_INTERVAL,
    DEFAULT_UPDATE_INTERVAL,
    DOMAIN,
    NO_PARENT,
    POWER_MODE_UNSIGNED,
    SUBENTRY_METER,
    SUBENTRY_PARTY,
    SUBENTRY_SOURCE,
)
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

_POWER_FACTORS = {
    UnitOfPower.WATT: 1.0,
    UnitOfPower.KILO_WATT: 1000.0,
    UnitOfPower.MEGA_WATT: 1_000_000.0,
}


def build_topology(entry: ConfigEntry) -> Topology:
    """Translate the config entry and its subentries into an engine topology."""
    meters: list[Meter] = []
    parties: list[Party] = []
    sources: list[Source] = []
    for sub_id, sub in entry.subentries.items():
        data = sub.data
        if sub.subentry_type == SUBENTRY_METER:
            parent = data.get(CONF_PARENT)
            meters.append(
                Meter(
                    id=sub_id,
                    name=sub.title,
                    kind=MeterKind(data[CONF_KIND]),
                    parent_id=None if parent in (None, NO_PARENT) else parent,
                )
            )
        elif sub.subentry_type == SUBENTRY_PARTY:
            parties.append(Party(id=sub_id, name=sub.title, meter_id=data[CONF_METER]))
        elif sub.subentry_type == SUBENTRY_SOURCE:
            sources.append(
                Source(
                    id=sub_id,
                    name=sub.title,
                    meter_id=data[CONF_METER],
                    ownership=Ownership(data[CONF_OWNERSHIP]),
                    owner_id=data.get(CONF_OWNER),
                    rule=Rule(data.get(CONF_RULE, Rule.FIXED_SURPLUS)),
                    shares={k: float(v) for k, v in data.get(CONF_SHARES, {}).items()},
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
    """What the sensors read after each tick."""

    result: Result | None = None
    missing: list[str] = field(default_factory=list)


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
        self.topology = build_topology(entry)
        self.topology_error: str | None = None
        try:
            validate(self.topology)
        except TopologyError as err:
            self.topology_error = str(err)
        self._directions: dict[str, _Direction] = {}

    def _read_power(self, entity_id: str) -> float | None:
        state = self.hass.states.get(entity_id)
        if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            return None
        try:
            value = float(state.state)
        except ValueError:
            return None
        unit = state.attributes.get("unit_of_measurement", UnitOfPower.WATT)
        return value * _POWER_FACTORS.get(unit, 1.0)

    def _read_float(self, entity_id: str | None) -> float | None:
        if not entity_id:
            return None
        state = self.hass.states.get(entity_id)
        if state is None:
            return None
        try:
            return float(state.state)
        except ValueError:
            return None

    def _grid_sign(self, sub_id: str, data: dict) -> float:
        """Direction of an unsigned grid meter from its energy counters."""
        direction = self._directions.setdefault(sub_id, _Direction())
        imp = self._read_float(data.get(CONF_IMPORT_ENERGY))
        exp = self._read_float(data.get(CONF_EXPORT_ENERGY))
        if imp is not None and direction.import_value is not None and imp > direction.import_value:
            direction.sign = 1.0
        if exp is not None and direction.export_value is not None and exp > direction.export_value:
            direction.sign = -1.0
        if imp is not None:
            direction.import_value = imp
        if exp is not None:
            direction.export_value = exp
        return direction.sign

    async def _async_update_data(self) -> CommonWattData:
        if self.topology_error:
            raise UpdateFailed(f"Invalid topology: {self.topology_error}")

        meter_power: dict[str, float] = {}
        source_power: dict[str, float] = {}
        missing: list[str] = []

        for sub_id, sub in self.config_entry.subentries.items():
            data = sub.data
            if sub.subentry_type == SUBENTRY_METER:
                if data[CONF_KIND] == MeterKind.VIRTUAL:
                    continue
                value = self._read_power(data[CONF_POWER_ENTITY])
                if value is None:
                    missing.append(data[CONF_POWER_ENTITY])
                    continue
                if data.get(CONF_POWER_MODE) == POWER_MODE_UNSIGNED:
                    value = abs(value) * self._grid_sign(sub_id, data)
                if data.get(CONF_INVERT):
                    value = -value
                meter_power[sub_id] = value
            elif sub.subentry_type == SUBENTRY_SOURCE:
                value = self._read_power(data[CONF_POWER_ENTITY])
                if value is None:
                    missing.append(data[CONF_POWER_ENTITY])
                    continue
                source_power[sub_id] = -value if data.get(CONF_INVERT) else value

        if missing:
            raise UpdateFailed(f"No value from: {', '.join(missing)}")

        return CommonWattData(result=calculate(self.topology, meter_power, source_power))
