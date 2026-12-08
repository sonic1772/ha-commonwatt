"""Power sensors for parties, sources and the building."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from typing import Any

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.const import EntityCategory, UnitOfEnergy, UnitOfPower
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import (
    CONF_FEED_IN_PRICE,
    CONF_FEED_IN_PRICE_ENTITY,
    CONF_KIND,
    CONF_OWNER,
    CONF_OWNERSHIP,
    CONF_PRICE,
    CONF_PRICE_ENTITY,
    DOMAIN,
    PRICE_CHANGES,
    ENERGY_METHOD_METERS,
    ENERGY_METHOD_POWER,
    SUBENTRY_METER,
    SUBENTRY_PARTY,
    SUBENTRY_SOURCE,
)
from .costs import COST_GRID_IMPORT, party_cost_key, source_money_key
from .coordinator import CommonWattConfigEntry, CommonWattCoordinator
from .energy import ESTIMATED, GRID_EXPORT, GRID_IMPORT, party_key, source_key
from .engine import MeterKind, Ownership, PartyResult, Result, SourceResult
from .entity import CommonWattEntity

# calculation runs in the coordinator; entities never poll
PARALLEL_UPDATES = 0

COMPARE_METHODS = (ENERGY_METHOD_POWER, ENERGY_METHOD_METERS)


def _compare(
    coordinator: CommonWattCoordinator,
    device: DeviceInfo,
    owner_id: str | None,
    key: str,
    accounts: list[str],
) -> list[SensorEntity]:
    """Diagnostic twins of an energy sensor, one per method, for comparison."""
    return [
        EnergySensor(
            coordinator, device, owner_id, f"{key}_{method}", accounts,
            entity_category=EntityCategory.DIAGNOSTIC, method=method,
            enabled_default=False,
        )
        for method in COMPARE_METHODS
    ]


@dataclass(frozen=True, kw_only=True)
class PartySensorDescription(SensorEntityDescription):
    """Describes a per-party sensor."""

    value_fn: Callable[[PartyResult], float]


@dataclass(frozen=True, kw_only=True)
class SourceSensorDescription(SensorEntityDescription):
    """Describes a per-source sensor."""

    value_fn: Callable[[SourceResult], float]


def _energy(key: str, **kwargs: Any) -> dict[str, Any]:
    return {
        "key": key,
        "translation_key": key,
        "device_class": SensorDeviceClass.ENERGY,
        "state_class": SensorStateClass.TOTAL_INCREASING,
        "native_unit_of_measurement": UnitOfEnergy.KILO_WATT_HOUR,
        "suggested_display_precision": 2,
        **kwargs,
    }


def _priced(data: Mapping[str, Any], fixed_key: str, entity_key: str) -> bool:
    """Whether a price is configured (fixed, entity or a change ahead)."""
    upcoming = PRICE_CHANGES[fixed_key][0]
    return (
        data.get(fixed_key) not in (None, "")
        or data.get(upcoming) not in (None, "")
        or bool(data.get(entity_key))
    )


def _power(key: str, **kwargs: Any) -> dict[str, Any]:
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
            BuildingSensor(
                coordinator, building, "balance_error", lambda r: r.balance_error,
                entity_category=EntityCategory.DIAGNOSTIC,
            ),
            EnergySensor(coordinator, building, None, "energy_grid_import", [GRID_IMPORT]),
            EnergySensor(coordinator, building, None, "energy_grid_export", [GRID_EXPORT]),
            EnergySensor(
                coordinator, building, None, "energy_estimated", [ESTIMATED],
                entity_category=EntityCategory.DIAGNOSTIC, enabled_default=False,
            ),
            *_compare(coordinator, building, None, "energy_grid_import", [GRID_IMPORT]),
            *_compare(coordinator, building, None, "energy_grid_export", [GRID_EXPORT]),
        ]
    )

    shared_sources = [s for s in coordinator.topology.sources if s.ownership is Ownership.SHARED]

    # money sensors only where a price is configured
    grid_priced = any(
        _priced(sub.data, CONF_PRICE, CONF_PRICE_ENTITY)
        for sub in entry.subentries.values()
        if sub.subentry_type == SUBENTRY_METER and sub.data.get(CONF_KIND) == MeterKind.GRID
    )
    priced_sources = {
        sub_id: sub for sub_id, sub in entry.subentries.items()
        if sub.subentry_type == SUBENTRY_SOURCE
        and _priced(sub.data, CONF_PRICE, CONF_PRICE_ENTITY)
    }
    if grid_priced:
        async_add_entities(
            [CostSensor(coordinator, building, None, "cost_grid_import", COST_GRID_IMPORT)]
        )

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
            for what in ("consumption", "grid", "own_used", "export"):
                entities.append(
                    EnergySensor(coordinator, device, sub_id, f"energy_{what}",
                                 [party_key(sub_id, what)])
                )
            for what in ("consumption", "grid"):
                entities.extend(
                    _compare(coordinator, device, sub_id, f"energy_{what}",
                             [party_key(sub_id, what)])
                )
            entities.append(
                EnergySensor(coordinator, device, sub_id, "energy_shared_total",
                             [party_key(sub_id, f"shared:{s.id}") for s in shared_sources])
            )
            entities.extend(
                EnergySensor(coordinator, device, sub_id, f"energy_shared_{source.id}",
                             [party_key(sub_id, f"shared:{source.id}")],
                             translation_key="energy_shared_source",
                             placeholders={"source": source.name})
                for source in shared_sources
            )
            supplying = {
                src_id: src for src_id, src in priced_sources.items()
                if src.data.get(CONF_OWNERSHIP) == Ownership.SHARED
                or src.data.get(CONF_OWNER) == sub_id
            }
            if grid_priced or supplying:
                entities.append(
                    CostSensor(coordinator, device, sub_id, "cost_total",
                               party_cost_key(sub_id, "total"))
                )
            if grid_priced:
                entities.append(
                    CostSensor(coordinator, device, sub_id, "cost_grid",
                               party_cost_key(sub_id, "grid"))
                )
            entities.extend(
                CostSensor(coordinator, device, sub_id, f"cost_source_{src_id}",
                           party_cost_key(sub_id, f"source:{src_id}"),
                           translation_key="cost_source", placeholders={"source": src.title})
                for src_id, src in supplying.items()
            )
        elif sub.subentry_type == SUBENTRY_SOURCE:
            entities.extend(
                SourceSensor(coordinator, device, sub_id, desc) for desc in SOURCE_SENSORS
            )
            entities.extend(
                EnergySensor(coordinator, device, sub_id, f"energy_{what}",
                             [source_key(sub_id, what)])
                for what in ("production", "feed_in")
            )
            # what the source itself drew (standby, charging from the house)
            entities.append(
                EnergySensor(coordinator, device, sub_id, "energy_drawn",
                             [source_key(sub_id, "consumption")])
            )
            entities.extend(
                _compare(coordinator, device, sub_id, "energy_production",
                         [source_key(sub_id, "production")])
            )
            if sub_id in priced_sources:
                entities.append(
                    CostSensor(coordinator, device, sub_id, "revenue_sales",
                               source_money_key(sub_id, "sales"))
                )
            if _priced(sub.data, CONF_FEED_IN_PRICE, CONF_FEED_IN_PRICE_ENTITY):
                entities.append(
                    CostSensor(coordinator, device, sub_id, "revenue_feed_in",
                               source_money_key(sub_id, "feed_in"))
                )
        if entities:
            async_add_entities(entities, config_subentry_id=sub_id)


class _Base(CommonWattEntity, SensorEntity):
    """Sensor flavour of the CommonWatt entity."""


class BuildingSensor(_Base):
    """A building-level power value."""

    def __init__(
        self,
        coordinator: CommonWattCoordinator,
        device: DeviceInfo,
        key: str,
        value_fn: Callable[[Result], float],
        *,
        entity_category: EntityCategory | None = None,
    ) -> None:
        super().__init__(coordinator, device)
        self.entity_description = SensorEntityDescription(
            **_power(key), entity_category=entity_category
        )
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{key}"
        self._value_fn = value_fn

    @property
    def native_value(self) -> float | None:
        return self._value_fn(self._result) if self._result else None


class PartySensor(_Base):
    """A power value of one party."""

    entity_description: PartySensorDescription

    def __init__(
        self,
        coordinator: CommonWattCoordinator,
        device: DeviceInfo,
        party_id: str,
        desc: PartySensorDescription) -> None:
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

    def __init__(
        self,
        coordinator: CommonWattCoordinator,
        device: DeviceInfo,
        party_id: str,
        source_id: str,
        source_name: str,
    ) -> None:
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

    def __init__(
        self,
        coordinator: CommonWattCoordinator,
        device: DeviceInfo,
        source_id: str,
        desc: SourceSensorDescription) -> None:
        super().__init__(coordinator, device)
        self.entity_description = desc
        self._source_id = source_id
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{source_id}_{desc.key}"

    @property
    def native_value(self) -> float | None:
        if not self._result or self._source_id not in self._result.sources:
            return None
        return self.entity_description.value_fn(self._result.sources[self._source_id])


class EnergySensor(_Base):
    """Energy (kWh) booked on one or more ledger accounts.

    Stays available while live values are missing: the totals are still
    valid, they just do not grow until the meters report again. ``method``
    pins the sensor to one method's ledger (comparison sensors); without it
    the sensor follows the method chosen for the building.
    """

    _is_energy = True

    def __init__(
        self,
        coordinator: CommonWattCoordinator,
        device: DeviceInfo,
        owner_id: str | None,
        key: str,
        accounts: list[str],
        *,
        translation_key: str | None = None,
        placeholders: dict[str, str] | None = None,
        entity_category: EntityCategory | None = None,
        enabled_default: bool = True,
        method: str | None = None,
    ) -> None:
        super().__init__(coordinator, device)
        self._method = method
        self.entity_description = SensorEntityDescription(
            **_energy(key, translation_key=translation_key or key),
            translation_placeholders=placeholders,
            entity_category=entity_category,
            entity_registry_enabled_default=enabled_default,
        )
        entry_id = coordinator.config_entry.entry_id
        self._attr_unique_id = f"{entry_id}_{owner_id}_{key}" if owner_id else f"{entry_id}_{key}"
        self._accounts = accounts

    @property
    def available(self) -> bool:
        return True

    @property
    def native_value(self) -> float:
        ledger = self.coordinator.ledger_for(self._method)
        return round(sum(ledger.value(a) for a in self._accounts) / 1000, 4)


class CostSensor(_Base):
    """Money (cost or revenue) booked on one account of the cost book.

    Uses the currency set in Home Assistant's general settings. Like the
    energy sensors it stays available while live values are missing.
    """

    _is_energy = True  # written on a change of at least 0.01

    def __init__(
        self,
        coordinator: CommonWattCoordinator,
        device: DeviceInfo,
        owner_id: str | None,
        key: str,
        account: str,
        *,
        translation_key: str | None = None,
        placeholders: dict[str, str] | None = None,
    ) -> None:
        super().__init__(coordinator, device)
        self.entity_description = SensorEntityDescription(
            key=key,
            translation_key=translation_key or key,
            translation_placeholders=placeholders,
            device_class=SensorDeviceClass.MONETARY,
            state_class=SensorStateClass.TOTAL,
            native_unit_of_measurement=coordinator.hass.config.currency,
            suggested_display_precision=2,
        )
        entry_id = coordinator.config_entry.entry_id
        self._attr_unique_id = f"{entry_id}_{owner_id}_{key}" if owner_id else f"{entry_id}_{key}"
        self._account = account

    @property
    def available(self) -> bool:
        return True

    @property
    def native_value(self) -> float:
        return round(self.coordinator.costs.value(self._account), 4)
