"""CommonWatt: fair sharing of electricity between parties in one building."""

from __future__ import annotations

from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv, issue_registry as ir
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType

from .const import DOMAIN
from .coordinator import CommonWattConfigEntry, CommonWattCoordinator
from .panel import async_register_panel, async_unregister_panel
from .websocket_api import async_register as async_register_websocket

PLATFORMS: list[Platform] = [Platform.SENSOR]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the panel's WebSocket commands."""
    async_register_websocket(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: CommonWattConfigEntry) -> bool:
    """Set up a building from a config entry."""
    coordinator = CommonWattCoordinator(hass, entry)
    await coordinator.async_load()
    await coordinator.async_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    await async_register_panel(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: CommonWattConfigEntry) -> bool:
    """Unload a config entry."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        await entry.runtime_data.async_save()
    others = [
        e for e in hass.config_entries.async_entries(DOMAIN)
        if e.entry_id != entry.entry_id and e.state is ConfigEntryState.LOADED
    ]
    if unloaded and not others:
        async_unregister_panel(hass)
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: CommonWattConfigEntry) -> None:
    """Delete the stored energy totals with the building."""
    await Store(hass, 1, f"{DOMAIN}.{entry.entry_id}").async_remove()
    ir.async_delete_issue(hass, DOMAIN, f"invalid_layout_{entry.entry_id}")


async def _async_reload(hass: HomeAssistant, entry: CommonWattConfigEntry) -> None:
    """Reload when the building, a meter, party or source changes.

    While the panel applies several changes at once it reloads by itself
    at the end, so single changes are skipped then.
    """
    if entry.entry_id in hass.data.get(DOMAIN, {}).get("batch", set()):
        return
    await hass.config_entries.async_reload(entry.entry_id)
