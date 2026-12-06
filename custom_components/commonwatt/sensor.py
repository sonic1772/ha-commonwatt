"""Power sensors for parties, sources and the building."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.const import UnitOfPower
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN, SUBENTRY_PARTY, SUBENTRY_SOURCE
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
    _attr_has_entity_name = True

    def __init__(self, coordinator: CommonWattCoordinator, device: DeviceInfo) -> None:
        super().__init__(coordinator)
        self._attr_device_info = device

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
