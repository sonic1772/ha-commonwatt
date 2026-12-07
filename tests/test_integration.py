"""End-to-end tests against a real Home Assistant core."""

from __future__ import annotations

import pytest

from homeassistant import config_entries
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.commonwatt.const import DOMAIN

W = {"unit_of_measurement": "W", "device_class": "power"}


async def test_user_flow_creates_building(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {"name": "Haus", "update_interval": 5, "min_change": 10, "max_interval": 60},
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Haus"
    assert result["data"] == {
        "update_interval": 5, "min_change": 10.0, "max_interval": 60,
        "energy_method": "power", "slice_seconds": 60,
    }


async def test_throttle_skips_small_changes(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hz", "1000", W)
    entry = MockConfigEntry(
        domain=DOMAIN, title="Haus",
        data={"update_interval": 5, "min_change": 10, "max_interval": 60},
        subentries_data=[
            ConfigSubentryData(
                subentry_type="meter", title="Netz", unique_id=None,
                data={"kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
                      "power_mode": "signed", "invert": False},
            )
        ],
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    entity_id = er.async_get(hass).async_get_entity_id(
        "sensor", DOMAIN, f"{entry.entry_id}_grid_power"
    )
    coordinator = entry.runtime_data

    async def tick(watts: str) -> str:
        hass.states.async_set("sensor.hz", watts, W)
        await coordinator.async_refresh()
        await hass.async_block_till_done()
        return hass.states.get(entity_id).state

    assert await tick("1000") == "1000.0"
    assert await tick("1005") == "1000.0"  # below 10 W: not written
    assert await tick("1015") == "1015.0"  # 15 W change: written
    assert await tick("1016") == "1015.0"


async def _add_sub(hass, entry, sub_type, first, *more):
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, sub_type), context={"source": config_entries.SOURCE_USER}
    )
    assert result["type"] is FlowResultType.FORM, result
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], first)
    for step in more:
        assert result["type"] is FlowResultType.FORM, result
        result = await hass.config_entries.subentries.async_configure(result["flow_id"], step)
    assert result["type"] is FlowResultType.CREATE_ENTRY, result
    await hass.async_block_till_done()
    return next(
        sid for sid, s in entry.subentries.items()
        if s.title == (first.get("name"))
    )


async def test_saschas_house_via_subentry_flows(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hz", "200", W)
    hass.states.async_set("sensor.nw", "900", W)
    hass.states.async_set("sensor.pv", "1000", W)
    hass.states.async_set("sensor.victron", "0", W)

    entry = MockConfigEntry(domain=DOMAIN, title="Haus", data={"update_interval": 5})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    hz = await _add_sub(hass, entry, "meter", {
        "name": "Hauptzähler", "kind": "grid", "parent": "__none__",
        "power_entity": "sensor.hz", "power_mode": "signed", "invert": False,
    })
    nw = await _add_sub(hass, entry, "meter", {
        "name": "Kellerwohnung Zähler", "kind": "consumption", "parent": hz,
        "power_entity": "sensor.nw", "power_mode": "signed", "invert": False,
    })
    hw = await _add_sub(hass, entry, "meter", {
        "name": "Hauptwohnung Zähler", "kind": "virtual", "parent": hz,
        "power_mode": "signed", "invert": False,
    })
    keller = await _add_sub(hass, entry, "party", {"name": "Kellerwohnung", "meter": nw})
    haupt = await _add_sub(hass, entry, "party", {"name": "Hauptwohnung", "meter": hw})
    await _add_sub(
        hass, entry, "source",
        {"name": "PV Dach", "source_kind": "pv", "power_entity": "sensor.pv",
         "invert": False, "meter": hz, "ownership": "shared"},
        {"rule": "fixed_surplus", "Kellerwohnung": 50, "Hauptwohnung": 50},
    )
    await _add_sub(
        hass, entry, "source",
        {"name": "Victron", "source_kind": "battery", "power_entity": "sensor.victron",
         "invert": False, "meter": hw, "ownership": "private"},
        {"owner": haupt},
    )
    await hass.async_block_till_done()

    pv_sub = next(s for s in entry.subentries.values() if s.title == "PV Dach")
    assert pv_sub.data["shares"] == {keller: 50.0, haupt: 50.0}

    reg = er.async_get(hass)

    def value(unique_suffix: str) -> float:
        entity_id = reg.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_{unique_suffix}")
        assert entity_id, unique_suffix
        return float(hass.states.get(entity_id).state)

    # keller 900 W: 500 own share + 200 spill from haupt + 200 grid
    assert value(f"{keller}_consumption") == 900
    assert value(f"{keller}_grid") == 200
    assert value(f"{keller}_shared_{pv_sub.subentry_id}") == 700
    assert value(f"{haupt}_grid") == 0
    assert value(f"{haupt}_consumption") == 300
    assert value("balance_error") == 0


async def test_meter_validation_errors(hass: HomeAssistant) -> None:
    entry = MockConfigEntry(
        domain=DOMAIN, title="Haus", data={"update_interval": 5},
        subentries_data=[
            ConfigSubentryData(
                subentry_type="meter", title="Netz", unique_id=None,
                data={"kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
                      "power_mode": "signed", "invert": False},
            )
        ],
    )
    entry.add_to_hass(hass)
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "meter"), context={"source": config_entries.SOURCE_USER}
    )
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {
        "name": "Zweites Netz", "kind": "grid", "parent": "__none__",
        "power_entity": "sensor.x", "power_mode": "signed", "invert": False,
    })
    assert result["errors"] == {"kind": "grid_exists"}
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {
        "name": "Unter", "kind": "consumption", "parent": "__none__",
        "power_entity": "sensor.x", "power_mode": "signed", "invert": False,
    })
    assert result["errors"] == {"parent": "parent_required"}


async def test_energy_sensors_grow_and_survive_reload(hass: HomeAssistant, monkeypatch) -> None:
    import custom_components.commonwatt.coordinator as coord

    clock = {"t": 1_000_000.0}
    monkeypatch.setattr(coord.time, "time", lambda: clock["t"])
    hass.states.async_set("sensor.hz", "1000", W)
    entry = MockConfigEntry(
        domain=DOMAIN, title="Haus", data={"update_interval": 5},
        subentries_data=[
            ConfigSubentryData(
                subentry_type="meter", title="Netz", unique_id=None,
                data={"kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
                      "power_mode": "signed", "invert": False},
            ),
        ],
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    coordinator = entry.runtime_data
    for _ in range(720):  # one hour in 5 s steps at 1000 W
        clock["t"] += 5
        await coordinator.async_refresh()
    await hass.async_block_till_done()
    entity_id = er.async_get(hass).async_get_entity_id(
        "sensor", DOMAIN, f"{entry.entry_id}_energy_grid_import"
    )
    state = hass.states.get(entity_id)
    assert float(state.state) == pytest.approx(1.0, abs=0.011)
    assert state.attributes["state_class"] == "total_increasing"
    assert state.attributes["unit_of_measurement"] == "kWh"

    # totals are stored and restored across a reload
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.runtime_data.ledger.value("grid:import") == pytest.approx(1000, abs=1)
