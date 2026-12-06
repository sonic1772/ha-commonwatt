"""Base entity for CommonWatt."""

from __future__ import annotations

from time import monotonic

from homeassistant.core import callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import (
    CONF_MAX_INTERVAL,
    CONF_MIN_CHANGE,
    DEFAULT_MAX_INTERVAL,
    DEFAULT_MIN_CHANGE,
)
from .coordinator import CommonWattCoordinator
from .engine import Result

# energy entities are written when they grew by at least this many kWh
ENERGY_MIN_CHANGE = 0.01


class CommonWattEntity(CoordinatorEntity[CommonWattCoordinator]):
    """Common base with a database throttle.

    The coordinator calculates every few seconds, but a state is only written
    when the value moved by at least ``min_change`` W or ``max_interval``
    seconds have passed since the last write. This keeps the recorder (and
    anything else listening, such as InfluxDB) from filling up.
    """

    _attr_has_entity_name = True
    _is_energy = False

    def __init__(self, coordinator: CommonWattCoordinator, device: DeviceInfo) -> None:
        """Attach the entity to its device and read the throttle settings."""
        super().__init__(coordinator)
        self._attr_device_info = device
        data = coordinator.config_entry.data
        self._min_change = float(data.get(CONF_MIN_CHANGE, DEFAULT_MIN_CHANGE))
        if self._is_energy:
            self._min_change = ENERGY_MIN_CHANGE
        self._max_interval = float(data.get(CONF_MAX_INTERVAL, DEFAULT_MAX_INTERVAL))
        self._written_value: float | None = None
        self._written_available: bool | None = None
        self._written_at = 0.0

    def _current_value(self) -> float | None:
        """Return the value the throttle compares (the entity state)."""
        value = getattr(self, "native_value", None)
        return float(value) if isinstance(value, (int, float)) else None

    def _should_write(self) -> bool:
        value, available = self._current_value(), self.available
        if available != self._written_available:
            return True
        if value is None or self._written_value is None:
            return value != self._written_value
        if abs(value - self._written_value) >= self._min_change:
            return True
        return monotonic() - self._written_at >= self._max_interval

    def _remember_write(self) -> None:
        self._written_value = self._current_value()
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
        """Live values are unavailable while a meter reports nothing."""
        return super().available and self._result is not None
