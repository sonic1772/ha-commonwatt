"""Tests for the panel's WebSocket API."""

from __future__ import annotations

from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.commonwatt.const import DOMAIN

W = {"unit_of_measurement": "W", "device_class": "power"}

GRID = {"kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
        "power_mode": "signed", "invert": False}


async def _setup(hass: HomeAssistant) -> MockConfigEntry:
    hass.states.async_set("sensor.hz", "200", W)
    hass.states.async_set("sensor.nw", "900", W)
    hass.states.async_set("sensor.pv", "1000", W)
    entry = MockConfigEntry(
        domain=DOMAIN, title="Haus", data={"update_interval": 5},
        subentries_data=[ConfigSubentryData(subentry_type="meter", title="Hauptzähler",
                                            unique_id=None, data=GRID)],
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def _house(grid_id: str) -> list[dict]:
    return [
        {"id": grid_id, "type": "meter", "title": "Hauptzähler", "data": GRID},
        {"id": "new:nw", "type": "meter", "title": "Keller Zähler",
         "data": {"kind": "consumption", "parent": grid_id, "power_entity": "sensor.nw"}},
        {"id": "new:hw", "type": "meter", "title": "Haupt Zähler",
         "data": {"kind": "virtual", "parent": grid_id}},
        {"id": "new:k", "type": "party", "title": "Kellerwohnung", "data": {"meter": "new:nw"}},
        {"id": "new:h", "type": "party", "title": "Hauptwohnung", "data": {"meter": "new:hw"}},
        {"id": "new:pv", "type": "source", "title": "PV Dach",
         "data": {"power_entity": "sensor.pv", "meter": grid_id, "ownership": "shared",
                  "rule": "fixed_surplus", "shares": {"new:k": 50, "new:h": 50}}},
    ]


async def test_list_and_preview(hass: HomeAssistant, hass_ws_client) -> None:
    entry = await _setup(hass)
    grid_id = next(iter(entry.subentries))
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "commonwatt/list"})
    msg = await client.receive_json()
    assert msg["success"]
    assert msg["result"][0]["title"] == "Haus"
    assert msg["result"][0]["nodes"][0]["data"]["kind"] == "grid"

    await client.send_json_auto_id(
        {"type": "commonwatt/preview", "entry_id": entry.entry_id, "nodes": _house(grid_id)}
    )
    msg = await client.receive_json()
    assert msg["success"]
    result = msg["result"]["result"]
    assert result["parties"]["new:k"]["grid"] == 200
    assert result["parties"]["new:k"]["shared"]["new:pv"] == 700
    assert result["balance_error"] == 0
    # preview saved nothing
    assert len(entry.subentries) == 1


async def test_apply_creates_updates_and_removes(hass: HomeAssistant, hass_ws_client) -> None:
    entry = await _setup(hass)
    grid_id = next(iter(entry.subentries))
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "commonwatt/subscribe", "entry_id": entry.entry_id})
    msg = await client.receive_json()
    assert msg["success"]
    first = await client.receive_json()
    assert first["type"] == "event"

    await client.send_json_auto_id(
        {"type": "commonwatt/apply", "entry_id": entry.entry_id, "nodes": _house(grid_id)}
    )
    while (msg := await client.receive_json())["type"] == "event":
        pass
    assert msg["success"], msg
    ids = msg["result"]["ids"]
    await hass.async_block_till_done()
    assert len(entry.subentries) == 6
    assert grid_id in entry.subentries  # kept its id
    pv = entry.subentries[ids["new:pv"]]
    assert pv.data["shares"] == {ids["new:k"]: 50.0, ids["new:h"]: 50.0}

    reg = er.async_get(hass)
    entity_id = reg.async_get_entity_id(
        "sensor", DOMAIN, f"{entry.entry_id}_{ids['new:k']}_grid"
    )
    assert hass.states.get(entity_id).state == "200.0"

    # remove the basement flat again (its party and meter)
    nodes = [
        {"id": s, "type": sub.subentry_type, "title": sub.title, "data": dict(sub.data)}
        for s, sub in entry.subentries.items()
        if s not in (ids["new:nw"], ids["new:k"])
    ]
    for node in nodes:
        if node["type"] == "source":
            node["data"]["shares"] = {ids["new:h"]: 100}
    await client.send_json_auto_id(
        {"type": "commonwatt/apply", "entry_id": entry.entry_id, "nodes": nodes}
    )
    while (msg := await client.receive_json())["type"] == "event":
        pass
    assert msg["success"], msg
    assert len(entry.subentries) == 4


async def test_apply_rejects_dangling_reference(hass: HomeAssistant, hass_ws_client) -> None:
    entry = await _setup(hass)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({
        "type": "commonwatt/apply", "entry_id": entry.entry_id,
        "nodes": [{"id": "new:p", "type": "party", "title": "X", "data": {"meter": "nope"}}],
    })
    msg = await client.receive_json()
    assert not msg["success"]
    assert msg["error"]["code"] == "unknown_meter"
    assert len(entry.subentries) == 1


async def test_dashboard_users_can_read_but_not_edit(
    hass: HomeAssistant, hass_ws_client, hass_read_only_access_token
) -> None:
    entry = await _setup(hass)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": "commonwatt/list"})
    msg = await client.receive_json()
    assert msg["success"]
    assert any(uid.endswith("_grid_power") for uid in msg["result"][0]["entities"])
    await client.send_json_auto_id(
        {"type": "commonwatt/apply", "entry_id": entry.entry_id, "nodes": []}
    )
    msg = await client.receive_json()
    assert not msg["success"]
    assert msg["error"]["code"] == "unauthorized"


async def test_battery_of_a_source_is_listed(hass: HomeAssistant, hass_ws_client) -> None:
    """Battery power and charge level of a source go along with the building."""
    entry = await _setup(hass)
    grid_id = next(iter(entry.subentries))
    hass.states.async_set("sensor.bat_power", "170", W)
    hass.states.async_set("sensor.bat_soc", "98.5", {"unit_of_measurement": "%"})
    hass.states.async_set("sensor.soc_broken", "unavailable")
    nodes = _house(grid_id)
    nodes.append({"id": "new:bk", "type": "source", "title": "Balkon",
                  "data": {"power_entity": "sensor.pv", "meter": "new:hw", "ownership": "private",
                           "owner": "new:h", "battery_power_entity": "sensor.bat_power",
                           "battery_soc_entity": "sensor.bat_soc"}})
    nodes.append({"id": "new:b2", "type": "source", "title": "Zweiter Akku",
                  "data": {"power_entity": "sensor.pv", "meter": "new:hw", "ownership": "private",
                           "owner": "new:h", "battery_soc_entity": "sensor.soc_broken",
                           "battery_power_entity": ""}})
    client = await hass_ws_client(hass)
    await client.send_json_auto_id(
        {"type": "commonwatt/apply", "entry_id": entry.entry_id, "nodes": nodes}
    )
    msg = await client.receive_json()
    assert msg["success"], msg
    ids = msg["result"]["ids"]
    await hass.async_block_till_done()
    assert "battery_power_entity" not in entry.subentries[ids["new:b2"]].data

    await client.send_json_auto_id({"type": "commonwatt/list"})
    msg = await client.receive_json()
    storage = msg["result"][0]["storage"]
    assert storage == {
        ids["new:bk"]: {"power": 170.0, "soc": 98.5},
        ids["new:b2"]: {"power": None, "soc": None},
    }
