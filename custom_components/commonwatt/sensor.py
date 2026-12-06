"""Power sensors for parties, sources and the building."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from time import monotonic

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.const import UnitOfPower
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import (
    CONF_MAX_INTERVAL,
    CONF_MIN_CHANGE,
    DEFAULT_MAX_INTERVAL,
    DEFAULT_MIN_CHANGE,
    DOMAIN,
    SUBENTRY_PARTY,
    SUBENTRY_SOURCE,
)
from .coordinator import CommonWattConfigEntry, CommonWattCoordinator
from .engine import Ownership, PartyResult, Result, SourceResult


@dataclass(frozen=True, kw_only=True)
class PartySensorDescription(SensorEntityDescription):
    """Describes a per-party sensor."""

    value_fn: Callable[[PartyResult], float]


@dataclass(frozen=True, kw_only=True)
class SourceSensorDescription(SensorEntityDescription):
    """Describes a per-source sensor."""

    value_fn: Callable[[SourceResult], float]


def _power(key: str, **kwargs) -> dict:
    return {
        "key": key,
        "translation_key": key,
        "device_class": SensorDeviceClass.POWER,
        "state_class": SensorStateClass.MEASUREMENT,
        "native_unit_of_measurement": UnitOfPower.WATT,
        "suggested_display_precision": 0,
        **kwargs,
    }


PARTY_SENSORS: tuple[PartySensorDescription, ...] = (
    PartySensorDescription(**_power("consumption"), value_fn=lambda r: r.consumption),
    PartySensorDescription(**_power("grid"), value_fn=lambda r: r.grid),
    PartySensorDescription(**_power("shared_total"), value_fn=lambda r: r.shared_total),
    PartySensorDescription(**_power("own_used"), value_fn=lambda r: r.own_used),
    PartySensorDescription(**_power("export"), value_fn=lambda r: r.export),
)

SOURCE_SENSORS: tuple[SourceSensorDescription, ...] = (
    SourceSensorDescription(**_power("production"), value_fn=lambda r: r.production),
    SourceSensorDescription(**_power("feed_in"), value_fn=lambda r: r.feed_in),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: CommonWattConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Create sensors for the building and each party and source."""
    coordinator = entry.runtime_data
    building = DeviceInfo(
        identifiers={(DOMAIN, entry.entry_id)},
        name=entry.title,
        manufacturer="CommonWatt",
        model="Building",
        entry_type=DeviceEntryType.SERVICE,
    )
    async_add_entities(
        [
            BuildingSensor(coordinator, building, "grid_power", lambda r: r.grid_power),
            BuildingSensor(coordinator, building, "balance_error", lambda r: r.balance_error),
        ]
    )

    shared_sources = [s for s in coordinator.topology.sources if s.ownership is Ownership.SHARED]

    for sub_id, sub in entry.subentries.items():
        device = DeviceInfo(
            identifiers={(DOMAIN, f"{entry.entry_id}_{sub_id}")},
            name=sub.title,
            manufacturer="CommonWatt",
            model="Party" if sub.subentry_type == SUBENTRY_PARTY else "Source",
            entry_type=DeviceEntryType.SERVICE,
            via_device=(DOMAIN, entry.entry_id),
        )
        entities: list[SensorEntity] = []
        if sub.subentry_type == SUBENTRY_PARTY:
            entities.extend(
                PartySensor(coordinator, device, sub_id, desc) for desc in PARTY_SENSORS
            )
            entities.extend(
                PartySharedSensor(coordinator, device, sub_id, source.id, source.name)
                for source in shared_sources
            )
        elif sub.subentry_type == SUBENTRY_SOURCE:
            entities.extend(
                SourceSensor(coordinator, device, sub_id, desc) for desc in SOURCE_SENSORS
            )
        if entities:
            async_add_entities(entities, config_subentry_id=sub_id)


class _Base(CoordinatorEntity[CommonWattCoordinator], SensorEntity):
    """Common base with a database throttle.

    The coordinator calculates every few seconds, but a state is only written
    when the value moved by at least ``min_change`` W or ``max_interval``
    seconds have passed since the last write. This keeps the recorder (and
    anything else listening, such as InfluxDB) from filling up.
    """

    _attr_has_entity_name = True

    def __init__(self, coordinator: CommonWattCoordinator, device: DeviceInfo) -> None:
        super().__init__(coordinator)
        self._attr_device_info = device
        data = coordinator.config_entry.data
        self._min_change = float(data.get(CONF_MIN_CHANGE, DEFAULT_MIN_CHANGE))
        self._max_interval = float(data.get(CONF_MAX_INTERVAL, DEFAULT_MAX_INTERVAL))
        self._written_value: float | None = None
        self._written_available: bool | None = None
        self._written_at = 0.0

    def _should_write(self) -> bool:
        value, available = self.native_value, self.available
        if available != self._written_available:
            return True
        if value is None or self._written_value is None:
            return value != self._written_value
        if abs(value - self._written_value) >= self._min_change:
            return True
        return monotonic() - self._written_at >= self._max_interval

    def _remember_write(self) -> None:
        self._written_value = self.native_value
        self._written_available = self.available
        self._written_at = monotonic()

    async def async_added_to_hass(self) -> None:
        """Remember the first state written when the entity is added."""
        await super().async_added_to_hass()
        self._remember_write()

    @callback
    def _handle_coordinator_update(self) -> None:
        """Write the new value only when it is worth a database row."""
        if self._should_write():
            self._remember_write()
            self.async_write_ha_state()

    @property
    def _result(self) -> Result | None:
        data = self.coordinator.data
        return data.result if data else None

    @property
    def available(self) -> bool:
        return super().available and self._result is not None


class BuildingSensor(_Base):
    """A building-level power value."""

    def __init__(
        self,
        coordinator: CommonWattCoordinator,
        device: DeviceInfo,
        key: str,
        value_fn: Callable[[Result], float],
    ) -> None:
        super().__init__(coordinator, device)
        self.entity_description = SensorEntityDescription(**_power(key))
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{key}"
        self._value_fn = value_fn

    @property
    def native_value(self) -> float | None:
        return self._value_fn(self._result) if self._result else None


class PartySensor(_Base):
    """A power value of one party."""

    entity_description: PartySensorDescription

    def __init__(self, coordinator, device, party_id: str, desc: PartySensorDescription) -> None:
        super().__init__(coordinator, device)
        self.entity_description = desc
        self._party_id = party_id
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{party_id}_{desc.key}"

    @property
    def native_value(self) -> float | None:
        if not self._result or self._party_id not in self._result.parties:
            return None
        return self.entity_description.value_fn(self._result.parties[self._party_id])


class PartySharedSensor(_Base):
    """How much of one shared source a party receives."""

    def __init__(self, coordinator, device, party_id: str, source_id: str, source_name: str) -> None:
        super().__init__(coordinator, device)
        self.entity_description = SensorEntityDescription(
            **_power("shared_source"), translation_placeholders={"source": source_name}
        )
        self._party_id = party_id
        self._source_id = source_id
        self._attr_unique_id = (
            f"{coordinator.config_entry.entry_id}_{party_id}_shared_{source_id}"
        )

    @property
    def native_value(self) -> float | None:
        if not self._result or self._party_id not in self._result.parties:
            return None
        return self._result.parties[self._party_id].shared.get(self._source_id, 0.0)


class SourceSensor(_Base):
    """A power value of one source."""

    entity_description: SourceSensorDescription

    def __init__(self, coordinator, device, source_id: str, desc: SourceSensorDescription) -> None:
        super().__init__(coordinator, device)
        self.entity_description = desc
        self._source_id = source_id
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{source_id}_{desc.key}"

    @property
    def native_value(self) -> float | None:
        if not self._result or self._source_id not in self._result.sources:
            return None
        return self.entity_description.value_fn(self._result.sources[self._source_id])
