"""Reader, problem reporting, diagnostics, devices and error paths."""

from __future__ import annotations

from typing import Any

from homeassistant import config_entries
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import device_registry as dr, issue_registry as ir
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.commonwatt.const import DOMAIN
from custom_components.commonwatt.coordinator import InputReader
from custom_components.commonwatt.diagnostics import async_get_config_entry_diagnostics

W = {"unit_of_measurement": "W", "device_class": "power"}
GRID = {"kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
        "power_mode": "signed", "invert": False}


def _entry(*subs: ConfigSubentryData, title: str = "Haus") -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN, title=title, data={"update_interval": 5}, subentries_data=list(subs)
    )


def _sub(sub_type: str, title: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(subentry_type=sub_type, title=title, unique_id=None, data=data)


async def _setup(hass: HomeAssistant, entry: MockConfigEntry) -> MockConfigEntry:
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


# --- input reader -----------------------------------------------------------


async def test_reader_units_and_bad_values(hass: HomeAssistant) -> None:
    reader = InputReader(hass)
    assert reader.power(None) is None
    assert reader.power("sensor.none") is None
    hass.states.async_set("sensor.a", "unavailable", W)
    assert reader.power("sensor.a") is None
    hass.states.async_set("sensor.a", "abc", W)
    assert reader.power("sensor.a") is None
    hass.states.async_set("sensor.a", "1.5", {"unit_of_measurement": "kW"})
    assert reader.power("sensor.a") == 1500
    hass.states.async_set("sensor.a", "500", {"unit_of_measurement": "kW"})
    # 500 kW: a measurement error; the last plausible value stands in
    assert reader.power("sensor.a") == 1500
    assert reader.rejected["sensor.a"] == 1
    hass.states.async_set("sensor.b", "70000", W)
    assert reader.power("sensor.b", 3000) is None  # nothing plausible to hold

    assert reader.energy_wh(None) is None
    assert reader.energy_wh("sensor.none") is None
    hass.states.async_set("sensor.e", "unknown")
    assert reader.energy_wh("sensor.e") is None
    hass.states.async_set("sensor.e", "x")
    assert reader.energy_wh("sensor.e") is None
    hass.states.async_set("sensor.e", "2", {"unit_of_measurement": "kWh"})
    assert reader.energy_wh("sensor.e") == 2000
    hass.states.async_set("sensor.e", "300", {"unit_of_measurement": "Wh"})
    assert reader.energy_wh("sensor.e") == 300


async def test_reader_unsigned_grid_meter(hass: HomeAssistant) -> None:
    reader = InputReader(hass)
    data = {"kind": "grid", "power_entity": "sensor.p", "power_mode": "unsigned_direction",
            "import_energy_entity": "sensor.imp", "export_energy_entity": "sensor.exp"}
    nodes = [{"id": "g", "type": "meter", "title": "Netz", "data": data},
             {"id": "s", "type": "source", "title": "PV",
              "data": {"power_entity": "sensor.pv", "invert": True}}]
    hass.states.async_set("sensor.p", "400", W)
    hass.states.async_set("sensor.pv", "-100", W)
    hass.states.async_set("sensor.imp", "10")
    hass.states.async_set("sensor.exp", "5")
    meters, sources, missing = reader.read(nodes)
    assert meters == {"g": 400} and sources == {"s": 100} and not missing

    hass.states.async_set("sensor.exp", "5.1")  # export counter moves: feeding in
    assert reader.read(nodes)[0] == {"g": -400}
    hass.states.async_set("sensor.exp", "nan?")
    assert reader.read(nodes, remember=False)[0] == {"g": -400}
    hass.states.async_set("sensor.imp", "10.2")  # import counter moves: buying
    assert reader.read(nodes)[0] == {"g": 400}

    hass.states.async_remove("sensor.pv")
    assert reader.read(nodes)[2] == ["sensor.pv"]
    nodes[0]["data"] = {**data, "power_entity": None}
    assert "Netz" in reader.read(nodes)[2]
    assert reader._number(None) is None
    assert reader._number("sensor.gone") is None


# --- problem reporting --------------------------------------------------------


async def test_missing_meter_is_logged_once(hass: HomeAssistant, caplog) -> None:
    hass.states.async_set("sensor.hz", "100", W)
    entry = await _setup(hass, _entry(_sub("meter", "Netz", GRID)))
    coordinator = entry.runtime_data

    hass.states.async_set("sensor.hz", "unavailable", W)
    await coordinator.async_refresh()
    await coordinator.async_refresh()
    assert caplog.text.count("no usable value from sensor.hz") == 1

    hass.states.async_set("sensor.hz", "100", W)
    await coordinator.async_refresh()
    assert "all meters report again" in caplog.text


async def test_invalid_layout_raises_repair_issue(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.nw", "100", W)
    consumption = {"kind": "consumption", "parent": "__none__", "power_entity": "sensor.nw"}
    entry = await _setup(hass, _entry(_sub("meter", "Allein", consumption)))
    issue_id = f"invalid_layout_{entry.entry_id}"
    registry = ir.async_get(hass)
    assert registry.async_get_issue(DOMAIN, issue_id) is not None

    sub_id = next(iter(entry.subentries))
    hass.config_entries.async_update_subentry(
        entry, entry.subentries[sub_id], data={**GRID, "power_entity": "sensor.nw"}
    )
    await hass.async_block_till_done()
    assert registry.async_get_issue(DOMAIN, issue_id) is None

    # removing the building takes a pending issue with it
    hass.config_entries.async_update_subentry(entry, entry.subentries[sub_id], data=consumption)
    await hass.async_block_till_done()
    assert registry.async_get_issue(DOMAIN, issue_id) is not None
    await hass.config_entries.async_remove(entry.entry_id)
    assert registry.async_get_issue(DOMAIN, issue_id) is None


# --- diagnostics and devices ---------------------------------------------------


async def test_diagnostics_redacts_names(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hz", "100", W)
    entry = await _setup(hass, _entry(_sub("meter", "Zähler Müller", GRID), title="Müller"))
    diag = await async_get_config_entry_diagnostics(hass, entry)
    text = str(diag)
    assert "Müller" not in text
    assert diag["inputs"]["sensor.hz"]["state"] == "100"
    assert diag["result"]["grid_power"] == 100
    assert "totals" in diag["ledger"]["main"]


async def test_removed_party_removes_its_device(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hz", "100", W)
    entry = await _setup(hass, _entry(_sub("meter", "Netz", GRID)))
    grid_id = next(iter(entry.subentries))
    hass.config_entries.async_add_subentry(
        entry,
        config_entries.ConfigSubentry(
            data={"meter": grid_id}, subentry_type="party", title="Wohnung", unique_id=None
        ),
    )
    await hass.async_block_till_done()
    party_id = next(s for s in entry.subentries if s != grid_id)
    devices = dr.async_get(hass)
    assert devices.async_get_device({(DOMAIN, f"{entry.entry_id}_{party_id}")}) is not None

    hass.config_entries.async_remove_subentry(entry, party_id)
    await hass.async_block_till_done()
    assert devices.async_get_device({(DOMAIN, f"{entry.entry_id}_{party_id}")}) is None


# --- config flow error paths ---------------------------------------------------


async def _meter_flow(hass: HomeAssistant, entry: MockConfigEntry, data: dict[str, Any]) -> Any:
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "meter"), context={"source": config_entries.SOURCE_USER}
    )
    return await hass.config_entries.subentries.async_configure(result["flow_id"], data)


async def test_meter_flow_errors(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hz", "100", W)
    entry = await _setup(hass, _entry(_sub("meter", "Netz", GRID)))
    grid_id = next(iter(entry.subentries))
    base = {"name": "X", "power_mode": "signed", "invert": False}

    result = await _meter_flow(hass, entry, {**base, "kind": "grid", "parent": grid_id,
                                             "power_entity": "sensor.hz"})
    assert result["errors"] == {"parent": "grid_has_parent"}
    result = await _meter_flow(hass, entry, {**base, "kind": "grid", "parent": "__none__",
                                             "power_entity": "sensor.hz"})
    assert result["errors"] == {"kind": "grid_exists"}
    result = await _meter_flow(hass, entry, {**base, "kind": "consumption",
                                             "parent": "__none__"})
    assert result["errors"] == {"parent": "parent_required", "power_entity": "power_required"}
    result = await _meter_flow(hass, entry, {**base, "kind": "consumption", "parent": grid_id,
                                             "power_entity": "sensor.hz",
                                             "power_mode": "unsigned_direction"})
    assert result["errors"] == {"power_mode": "counters_required"}

    result = await _meter_flow(hass, entry, {**base, "kind": "virtual", "parent": grid_id})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    result = await _meter_flow(hass, entry, {**base, "kind": "virtual", "parent": grid_id})
    assert result["errors"] == {"kind": "virtual_exists"}


async def test_party_and_source_flow_errors(hass: HomeAssistant) -> None:
    empty = await _setup(hass, _entry())
    for sub_type, reason in (("party", "no_meters"), ("source", "no_meters_or_parties")):
        result = await hass.config_entries.subentries.async_init(
            (empty.entry_id, sub_type), context={"source": config_entries.SOURCE_USER}
        )
        assert result["reason"] == reason

    hass.states.async_set("sensor.hz", "100", W)
    entry = await _setup(hass, _entry(_sub("meter", "Netz", GRID), title="Zwei"))
    grid_id = next(iter(entry.subentries))
    hass.config_entries.async_add_subentry(
        entry,
        config_entries.ConfigSubentry(
            data={"meter": grid_id}, subentry_type="party", title="A", unique_id=None
        ),
    )
    await hass.async_block_till_done()
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "party"), context={"source": config_entries.SOURCE_USER}
    )
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"name": "B", "meter": grid_id}
    )
    assert result["errors"] == {"meter": "meter_taken"}

    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "source"), context={"source": config_entries.SOURCE_USER}
    )
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"],
        {"name": "PV", "source_kind": "pv", "ownership": "shared", "meter": grid_id,
         "power_entity": "sensor.hz", "invert": False},
    )
    assert result["step_id"] == "shared"
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"rule": "fixed", "A": 0}
    )
    assert result["errors"] == {"base": "no_shares"}


async def test_reconfigure_building(hass: HomeAssistant) -> None:
    entry = await _setup(hass, _entry())
    result = await entry.start_reconfigure_flow(hass)
    assert result["step_id"] == "reconfigure"
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {"name": "Neu", "update_interval": 10, "min_change": 5, "max_interval": 30},
    )
    assert result["reason"] == "reconfigure_successful"
    assert entry.title == "Neu"
    assert entry.data["update_interval"] == 10


# --- websocket error paths -----------------------------------------------------


async def test_websocket_errors(hass: HomeAssistant, hass_ws_client) -> None:
    hass.states.async_set("sensor.hz", "100", W)
    entry = await _setup(hass, _entry(_sub("meter", "Netz", GRID)))
    grid_id = next(iter(entry.subentries))
    client = await hass_ws_client(hass)

    async def call(**msg: Any) -> dict[str, Any]:
        await client.send_json_auto_id(msg)
        return await client.receive_json()

    for kind in ("preview", "apply", "subscribe"):
        msg = await call(type=f"commonwatt/{kind}", entry_id="nope",
                         **({} if kind == "subscribe" else {"nodes": []}))
        assert msg["error"]["code"] == "not_found"

    bad = [{"id": grid_id, "type": "meter", "title": "Netz", "data": {"kind": "weird"}}]
    msg = await call(type="commonwatt/preview", entry_id=entry.entry_id, nodes=bad)
    assert msg["result"]["error"].startswith("invalid")
    msg = await call(type="commonwatt/apply", entry_id=entry.entry_id, nodes=bad)
    assert msg["error"]["code"] == "invalid"

    dangling = [{"id": grid_id, "type": "meter", "title": "Netz", "data": GRID},
                {"id": "new:p", "type": "party", "title": "P", "data": {"meter": "x"}}]
    msg = await call(type="commonwatt/preview", entry_id=entry.entry_id, nodes=dangling)
    assert msg["result"]["error"] == "unknown_meter"

    for nodes, code in (
        ([{"id": grid_id, "type": "meter", "title": "N", "data": {**GRID, "parent": "zz"}}],
         "unknown_parent"),
        ([{"id": grid_id, "type": "meter", "title": "N", "data": GRID},
          {"id": "new:s", "type": "source", "title": "S",
           "data": {"meter": grid_id, "ownership": "private", "owner": "zz",
                    "power_entity": "sensor.hz"}}], "unknown_owner"),
        ([{"id": grid_id, "type": "meter", "title": "N", "data": GRID},
          {"id": "new:s", "type": "source", "title": "S",
           "data": {"meter": grid_id, "ownership": "shared", "shares": {"zz": 1},
                    "power_entity": "sensor.hz"}}], "unknown_share"),
        ([{"id": "ghost", "type": "meter", "title": "N", "data": GRID}], "unknown_node"),
        ([{"id": grid_id, "type": "meter", "title": "N", "data": GRID},
          {"id": "new:a", "type": "meter", "title": "A",
           "data": {"kind": "consumption", "parent": "new:b", "power_entity": "sensor.hz"}},
          {"id": "new:b", "type": "meter", "title": "B",
           "data": {"kind": "consumption", "parent": "new:a", "power_entity": "sensor.hz"}}],
         "cycle"),
    ):
        msg = await call(type="commonwatt/apply", entry_id=entry.entry_id, nodes=nodes)
        assert msg["error"]["code"] == code, (code, msg)

    # a subscription keeps pushing after the entry changed
    msg = await call(type="commonwatt/subscribe", entry_id=entry.entry_id)
    assert msg["success"]
    event = await client.receive_json()
    assert event["event"]["title"] == "Haus"
