"""Sidebar panel with the graphical editor."""

from __future__ import annotations

import json
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import DOMAIN

PANEL_URL = "commonwatt"
STATIC_URL = "/commonwatt_static"
_FRONTEND_DIR = Path(__file__).parent / "frontend"


async def async_register_panel(hass: HomeAssistant) -> None:
    """Serve the panel's script and add CommonWatt to the sidebar (once)."""
    if "frontend" not in hass.config.components:
        return
    flags = hass.data.setdefault(DOMAIN, {})
    if not flags.get("static_registered"):
        await hass.http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL, str(_FRONTEND_DIR), cache_headers=False)]
        )
        flags["static_registered"] = True
    if flags.get("panel_registered"):
        return
    manifest = await hass.async_add_executor_job(
        lambda: json.loads((Path(__file__).parent / "manifest.json").read_text())
    )
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL,
        webcomponent_name="commonwatt-panel",
        sidebar_title="CommonWatt",
        sidebar_icon="mdi:home-lightning-bolt-outline",
        module_url=f"{STATIC_URL}/commonwatt-panel.js?v={manifest['version']}",
        require_admin=True,
        config={},
    )
    flags["panel_registered"] = True


def async_unregister_panel(hass: HomeAssistant) -> None:
    """Remove the sidebar entry when the last building is gone."""
    flags = hass.data.get(DOMAIN, {})
    if flags.pop("panel_registered", False):
        frontend.async_remove_panel(hass, PANEL_URL)
