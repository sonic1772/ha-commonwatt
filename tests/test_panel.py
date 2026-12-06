"""The sidebar panel is registered when the frontend is available."""

from __future__ import annotations

import pytest

from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL, DATA_PANELS
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.commonwatt.const import DOMAIN

pytest.importorskip("hass_frontend")


async def test_panel_registered_and_script_served(hass: HomeAssistant, hass_client) -> None:
    assert await async_setup_component(hass, "frontend", {})
    entry = MockConfigEntry(domain=DOMAIN, title="Haus", data={"update_interval": 5})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    panel = hass.data[DATA_PANELS]["commonwatt"]
    assert panel.config["_panel_custom"]["name"] == "commonwatt-panel"

    client = await hass_client()
    resp = await client.get("/commonwatt_static/commonwatt-panel.js")
    assert resp.status == 200
    assert "customElements.define" in await resp.text()
    resp = await client.get("/commonwatt_static/commonwatt-card.js")
    assert resp.status == 200
    assert any("commonwatt-card.js" in u for u in hass.data[DATA_EXTRA_MODULE_URL].urls)

    assert await hass.config_entries.async_unload(entry.entry_id)
    assert "commonwatt" not in hass.data[DATA_PANELS]
