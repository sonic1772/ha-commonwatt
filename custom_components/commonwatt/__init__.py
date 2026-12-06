"""CommonWatt: fair sharing of electricity between parties in one building."""

from __future__ import annotations

from homeassistant.const import Platform
from homeassistant.core import HomeAssistant

from .coordinator import CommonWattConfigEntry, CommonWattCoordinator

PLATFORMS: list[Platform] = [Platform.SENSOR]


async def async_setup_entry(hass: HomeAssistant, entry: CommonWattConfigEntry) -> bool:
    """Set up a building from a config entry."""
    coordinator = CommonWattCoordinator(hass, entry)
    await coordinator.async_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: CommonWattConfigEntry) -> bool:
    """Unload a config entry."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


async def _async_reload(hass: HomeAssistant, entry: CommonWattConfigEntry) -> None:
    """Reload when the building, a meter, party or source changes."""
    await hass.config_entries.async_reload(entry.entry_id)
