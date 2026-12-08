"""Maximum power, outlier handling and source counters."""

from __future__ import annotations

from unittest.mock import patch

from homeassistant import config_entries
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import CoreState, HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.commonwatt import coordinator as cw_coordinator
from custom_components.commonwatt.const import DOMAIN
from custom_components.commonwatt.coordinator import InputReader
from custom_components.commonwatt.engine import PartyResult, Result, SourceResult
from custom_components.commonwatt.energy import Ledger, SourceCounters, party_key, source_key

W = {"unit_of_measurement": "W"}


def test_hold_expires(hass: HomeAssistant) -> None:
    reader = InputReader(hass)
    hass.states.async_set("sensor.p", "500", W)
    with patch.object(cw_coordinator.time, "monotonic", return_value=1000.0):
        assert reader.power("sensor.p", 3000) == 500
    hass.states.async_set("sensor.p", "65535", W)
    with patch.object(cw_coordinator.time, "monotonic", return_value=1030.0):
        assert reader.power("sensor.p", 3000) == 500
        # a preview does not count
        assert reader.power("sensor.p", 3000, remember=False) == 500
    with patch.object(cw_coordinator.time, "monotonic", return_value=1100.0):
        assert reader.power("sensor.p", 3000) is None
    assert reader.rejected["sensor.p"] == 2


def test_node_limits_in_read(hass: HomeAssistant) -> None:
    reader = InputReader(hass)
    hass.states.async_set("sensor.pv", "5000", W)
    nodes = [{"id": "s", "type": "source", "title": "PV",
              "data": {"power_entity": "sensor.pv", "max_power": 3000}}]
    assert reader.read(nodes)[2] == ["sensor.pv"]
    nodes[0]["data"]["max_power"] = "nonsense"
    assert reader.read(nodes)[1] == {"s": 5000}
    nodes[0]["data"]["max_power"] = 0
    assert reader.read(nodes)[1] == {"s": 5000}


def _result(own: float, export: float, shared: float, feed: float, prod_private: float) -> Result:
    return Result(
        parties={
            "a": PartyResult(net_demand=0, consumption=own + shared, own_used=own, export=export,
                             shared={"pv": shared}),
        },
        sources={
            "bk": SourceResult(production=prod_private, feed_in=export),
            "pv": SourceResult(production=shared + feed, feed_in=feed),
        },
        node_flow={},
        grid_power=-(export + feed),
        balance_error=0.0,
    )


def test_source_counters_align_private_and_shared() -> None:
    ledger = Ledger()
    # one hour: private 300 W used + 100 W exported; shared 600 W used + 400 W fed in
    ledger.tick(0, _result(300, 100, 600, 400, 400), max_gap=30)
    ledger.reconcile(0, None, None, sources={
        "bk": SourceCounters(production_wh=0, consumption_wh=0, owner="a"),
        "pv": SourceCounters(production_wh=0, limit_w=11000),
    })
    for t in range(5, 3601, 5):
        ledger.tick(t, _result(300, 100, 600, 400, 400), max_gap=30)
    assert round(ledger.value(source_key("pv", "production"))) == 1000
    # the real counters say 440 Wh and 1100 Wh
    ledger.reconcile(3600, None, None, sources={
        "bk": SourceCounters(production_wh=440, consumption_wh=3, owner="a"),
        "pv": SourceCounters(production_wh=1100, limit_w=11000),
    })
    assert round(ledger.value(source_key("bk", "production"))) == 440
    assert round(ledger.value(party_key("a", "own_used"))) == 330
    assert round(ledger.value(party_key("a", "export"))) == 110
    assert round(ledger.value(source_key("pv", "production"))) == 1100
    assert round(ledger.value(party_key("a", "shared:pv"))) == 660
    assert round(ledger.value(source_key("pv", "feed_in"))) == 440
    assert round(ledger.value(source_key("bk", "feed_in"))) == 110
    assert round(ledger.value(party_key("a", "consumption"))) == 330 + 660
    assert round(ledger.value(source_key("bk", "consumption"))) == 3


def test_source_counter_after_gap_and_spike() -> None:
    ledger = Ledger()
    ledger.tick(0, _result(0, 0, 500, 500, 0), max_gap=30)
    ledger.reconcile(0, None, None, sources={"pv": SourceCounters(production_wh=0, limit_w=11000)})
    ledger.tick(600, None, max_gap=30)  # ten minutes without values
    ledger.reconcile(600, None, None, sources={"pv": SourceCounters(production_wh=200, limit_w=11000)})
    # split by the last known result: half used, half fed in, all estimated
    assert round(ledger.value(party_key("a", "shared:pv"))) == 100
    assert round(ledger.value(source_key("pv", "feed_in"))) == 100
    assert round(ledger.value("estimated")) == 200
    # a jump faster than 11 kW is a reading error
    ledger.reconcile(900, None, None, sources={"pv": SourceCounters(production_wh=50_200, limit_w=11000)})
    assert ledger.rejected[source_key("pv", "production")] == 1
    assert round(ledger.value(source_key("pv", "production"))) == 200
    # private source with nothing to go by keeps its total untouched
    empty = Ledger()
    empty.reconcile(0, None, None, sources={"x": SourceCounters(production_wh=0, owner="nobody")})
    empty.reconcile(300, None, None, sources={"x": SourceCounters(production_wh=50, owner="nobody")})
    assert empty.value(source_key("x", "production")) == 50


async def test_counters_and_limits_from_config(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hz", "100", W)
    hass.states.async_set("sensor.pv", "200", W)
    hass.states.async_set("sensor.pv_total", "10", {"unit_of_measurement": "kWh"})
    grid = {"kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
            "power_mode": "signed", "invert": False, "max_power": 43000}
    entry = MockConfigEntry(domain=DOMAIN, title="Haus", data={"update_interval": 5}, subentries_data=[
        ConfigSubentryData(subentry_type="meter", title="Netz", unique_id=None, data=grid),
    ])
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    grid_id = next(iter(entry.subentries))
    hass.config_entries.async_add_subentry(entry, config_entries.ConfigSubentry(
        data={"meter": grid_id, "power_entity": "sensor.pv", "invert": False, "ownership": "shared",
              "rule": "fixed", "shares": {}, "source_kind": "pv", "max_power": 11000,
              "production_energy_entity": "sensor.pv_total"},
        subentry_type="source", title="PV", unique_id=None))
    await hass.async_block_till_done()
    coordinator = entry.runtime_data
    sid = next(s for s in entry.subentries if s != grid_id)
    assert coordinator._source_counters()[sid].production_wh == 10_000
    assert coordinator._source_counters()[sid].limit_w == 11000
    assert coordinator._root_limit() == 43000
    assert hass.states.get("sensor.pv_energy_drawn") is not None


async def test_source_form_fields_and_clearing(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hz", "100", W)
    grid = {"kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
            "power_mode": "signed", "invert": False}
    entry = MockConfigEntry(domain=DOMAIN, title="Haus", data={"update_interval": 5}, subentries_data=[
        ConfigSubentryData(subentry_type="meter", title="Netz", unique_id=None, data=grid),
        ConfigSubentryData(subentry_type="party", title="A", unique_id=None, data={"meter": "x"}),
    ])
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    grid_id = next(s for s, v in entry.subentries.items() if v.subentry_type == "meter")
    party_id = next(s for s, v in entry.subentries.items() if v.subentry_type == "party")
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "source"), context={"source": config_entries.SOURCE_USER})
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {
        "name": "BK", "source_kind": "pv", "ownership": "private", "meter": grid_id,
        "power_entity": "sensor.hz", "invert": True, "max_power": 3000,
        "production_energy_entity": "sensor.hz", "battery_power_entity": "sensor.hz",
        "battery_soc_entity": "sensor.soc"})
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"owner": party_id})
    await hass.async_block_till_done()
    sub = next(v for v in entry.subentries.values() if v.title == "BK")
    assert sub.data["max_power"] == 3000 and sub.data["production_energy_entity"] == "sensor.hz"
    assert sub.data["battery_power_entity"] == "sensor.hz"
    assert sub.data["battery_soc_entity"] == "sensor.soc"
    # reconfigure without the optional fields clears them
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "source"),
        context={"source": config_entries.SOURCE_RECONFIGURE, "subentry_id": sub.subentry_id})
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {
        "name": "BK", "source_kind": "pv", "ownership": "private", "meter": grid_id,
        "power_entity": "sensor.hz", "invert": True})
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"owner": party_id})
    await hass.async_block_till_done()
    sub = next(v for v in entry.subentries.values() if v.title == "BK")
    assert "max_power" not in sub.data and "production_energy_entity" not in sub.data
    assert "battery_power_entity" not in sub.data and "battery_soc_entity" not in sub.data


async def test_no_warning_while_starting(hass: HomeAssistant, caplog) -> None:
    grid = {"kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
            "power_mode": "signed", "invert": False}
    entry = MockConfigEntry(domain=DOMAIN, title="Haus", data={"update_interval": 5}, subentries_data=[
        ConfigSubentryData(subentry_type="meter", title="Netz", unique_id=None, data=grid)])
    hass.set_state(CoreState.starting)
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert "no usable value" not in caplog.text
    hass.set_state(CoreState.running)
    await entry.runtime_data.async_refresh()
    assert "no usable value from sensor.hz" in caplog.text




def test_private_counter_after_gap_uses_last_split() -> None:
    ledger = Ledger()
    ledger.tick(0, _result(300, 100, 0, 0, 400), max_gap=30)
    ledger.reconcile(0, None, None, sources={"bk": SourceCounters(production_wh=0, owner="a")})
    ledger.tick(900, None, max_gap=30)
    ledger.reconcile(900, None, None, sources={"bk": SourceCounters(production_wh=100, owner="a")})
    assert round(ledger.value(party_key("a", "own_used"))) == 75
    assert round(ledger.value(party_key("a", "export"))) == 25
    assert round(ledger.value(source_key("bk", "feed_in"))) == 25
