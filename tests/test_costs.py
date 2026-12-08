"""Costs and revenues: pure cost book and end-to-end with Home Assistant."""

from __future__ import annotations

import pytest

from homeassistant import config_entries
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.commonwatt.const import DOMAIN
from custom_components.commonwatt.costs import (
    CostBook,
    PricePlan,
    SourcePrices,
    price_factor,
)

W = {"unit_of_measurement": "W", "device_class": "power"}


# --- pure cost book ---------------------------------------------------------


def test_price_factor_units() -> None:
    assert price_factor(None) == 1.0
    assert price_factor("EUR/kWh") == 1.0
    assert price_factor("€/MWh") == pytest.approx(0.001)
    assert price_factor("EUR/Wh") == 1000.0
    assert price_factor("ct/kWh") == pytest.approx(0.01)
    assert price_factor("Cent / kWh") == pytest.approx(0.01)
    assert price_factor("ct/MWh") == pytest.approx(0.00001)


def test_first_update_only_sets_the_baseline() -> None:
    book = CostBook()
    plan = PricePlan(parties=("a",), grid=0.30)
    book.update({"party:a:grid": 5000.0, "grid:import": 5000.0}, plan)
    assert book.totals == {}  # history before costs is never charged
    book.update({"party:a:grid": 6000.0, "grid:import": 6000.0}, plan)
    assert book.value("party:a:grid") == pytest.approx(0.30)
    assert book.value("party:a:total") == pytest.approx(0.30)
    assert book.value("grid:import") == pytest.approx(0.30)


def test_price_of_the_moment_is_used() -> None:
    book = CostBook()
    book.update({"party:a:grid": 0.0}, PricePlan(parties=("a",)))
    book.update({"party:a:grid": 1000.0}, PricePlan(parties=("a",), grid=0.20))
    book.update({"party:a:grid": 3000.0}, PricePlan(parties=("a",), grid=0.40))
    # no price: energy passes without charge and is not charged later
    book.update({"party:a:grid": 4000.0}, PricePlan(parties=("a",)))
    book.update({"party:a:grid": 4000.0}, PricePlan(parties=("a",), grid=1.0))
    assert book.value("party:a:grid") == pytest.approx(0.20 + 0.80)


def test_new_account_after_start_counts_from_zero() -> None:
    book = CostBook()
    plan = PricePlan(parties=("a",), grid=0.5)
    book.update({}, plan)
    book.update({"party:a:grid": 2000.0}, plan)
    assert book.value("party:a:grid") == pytest.approx(1.0)


def test_shared_and_private_sources_and_feed_in() -> None:
    plan = PricePlan(
        parties=("a", "b"),
        grid=0.30,
        sources={
            "pv": SourcePrices(price=0.10, feed_in=0.08),
            "bkw": SourcePrices(price=0.05, feed_in=None, owner="a"),
            "free": SourcePrices(price=None, feed_in=None),
        },
    )
    book = CostBook()
    book.update({}, plan)
    book.update(
        {
            "party:a:shared:pv": 2000.0,
            "party:b:shared:pv": 1000.0,
            "party:b:grid": 1000.0,
            "party:a:own_used": 4000.0,
            "source:bkw:production": 5000.0,
            "source:bkw:feed_in": 1000.0,
            "source:pv:feed_in": 500.0,
            "party:a:shared:free": 1000.0,
        },
        plan,
    )
    assert book.value("party:a:source:pv") == pytest.approx(0.20)
    assert book.value("party:b:source:pv") == pytest.approx(0.10)
    assert book.value("source:pv:sales") == pytest.approx(0.30)
    assert book.value("source:pv:feed_in") == pytest.approx(0.04)
    assert book.value("party:a:source:bkw") == pytest.approx(0.20)
    assert book.value("source:bkw:sales") == pytest.approx(0.20)
    assert book.value("party:a:total") == pytest.approx(0.40)
    assert book.value("party:b:total") == pytest.approx(0.40)
    assert "party:a:source:free" not in book.totals


def test_private_sources_split_by_what_each_gave() -> None:
    plan = PricePlan(
        parties=("a",),
        sources={
            "x": SourcePrices(price=0.10, owner="a"),
            "y": SourcePrices(price=0.20, owner="a"),
            "z": SourcePrices(price=None, owner="a"),
        },
    )
    book = CostBook()
    book.update({}, plan)
    book.update(
        {"party:a:own_used": 3000.0, "source:x:production": 1000.0, "source:y:production": 2000.0},
        plan,
    )
    assert book.value("party:a:source:x") == pytest.approx(0.10)
    assert book.value("party:a:source:y") == pytest.approx(0.40)
    # no production booked in this step: split evenly
    book.update(
        {"party:a:own_used": 6000.0, "source:x:production": 1000.0, "source:y:production": 2000.0},
        plan,
    )
    assert book.value("party:a:source:x") == pytest.approx(0.20)
    assert book.value("party:a:source:y") == pytest.approx(0.60)
    assert "party:a:source:z" not in book.totals


def test_store_roundtrip_and_broken_store() -> None:
    book = CostBook()
    book.update({"party:a:grid": 0.0}, PricePlan(parties=("a",), grid=1.0))
    book.update({"party:a:grid": 1000.0}, PricePlan(parties=("a",), grid=1.0))
    again = CostBook.from_dict(book.as_dict())
    assert again == book
    assert CostBook.from_dict(None) == CostBook()
    assert CostBook.from_dict({"totals": {"x": "abc"}}) == CostBook()


# --- Home Assistant ---------------------------------------------------------


def _sub(sub_type: str, title: str, data: dict) -> ConfigSubentryData:
    return ConfigSubentryData(subentry_type=sub_type, title=title, unique_id=None, data=data)


async def test_costs_end_to_end(hass: HomeAssistant, monkeypatch) -> None:
    import custom_components.commonwatt.coordinator as coord

    clock = {"t": 1_000_000.0}
    monkeypatch.setattr(coord.time, "time", lambda: clock["t"])
    hass.config.currency = "EUR"
    hass.states.async_set("sensor.hz", "1000", W)
    hass.states.async_set("sensor.nw", "500", W)
    hass.states.async_set("sensor.pv", "0", W)
    hass.states.async_set("sensor.bkw", "0", W)
    hass.states.async_set("sensor.tarif", "unknown", {"unit_of_measurement": "ct/kWh"})
    entry = MockConfigEntry(
        domain=DOMAIN, title="Haus", data={"update_interval": 5},
        subentries_data=[
            _sub("meter", "Netz", {
                "kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
                "power_mode": "signed", "invert": False,
                "price": 0.40, "price_entity": "sensor.tarif",
            }),
        ],
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    grid_id = next(iter(entry.subentries))
    for sub in (
        _sub("meter", "NW", {"kind": "consumption", "parent": grid_id,
                             "power_entity": "sensor.nw", "power_mode": "signed"}),
        _sub("meter", "HW", {"kind": "virtual", "parent": grid_id, "power_mode": "signed"}),
    ):
        hass.config_entries.async_add_subentry(entry, config_entries.ConfigSubentry(**sub))
    await hass.async_block_till_done()
    ids = {s.title: sid for sid, s in entry.subentries.items()}
    for sub in (
        _sub("party", "Keller", {"meter": ids["NW"]}),
        _sub("party", "Haupt", {"meter": ids["HW"]}),
    ):
        hass.config_entries.async_add_subentry(entry, config_entries.ConfigSubentry(**sub))
    await hass.async_block_till_done()
    ids = {s.title: sid for sid, s in entry.subentries.items()}
    for sub in (
        _sub("source", "PV", {
            "source_kind": "pv", "power_entity": "sensor.pv", "meter": grid_id,
            "ownership": "shared", "rule": "fixed_surplus",
            "shares": {ids["Keller"]: 50, ids["Haupt"]: 50},
            "price": 0.12, "feed_in_price": 0.08,
        }),
        _sub("source", "BKW", {
            "source_kind": "battery", "power_entity": "sensor.bkw", "meter": ids["HW"],
            "ownership": "private", "owner": ids["Haupt"],
        }),
    ):
        hass.config_entries.async_add_subentry(entry, config_entries.ConfigSubentry(**sub))
    await hass.async_block_till_done()
    ids = {s.title: sid for sid, s in entry.subentries.items()}
    coordinator = entry.runtime_data

    async def run(seconds: int) -> None:
        for _ in range(seconds // 5):
            clock["t"] += 5
            await coordinator.async_refresh()
        await hass.async_block_till_done()

    await run(3600)  # 1 kWh grid: 0.5 Keller, 0.5 Haupt at the fixed 0.40
    hass.states.async_set("sensor.tarif", "20", {"unit_of_measurement": "ct/kWh"})
    await run(3600)  # dynamic tariff wins: 0.20
    hass.states.async_set("sensor.hz", "-1000", W)
    hass.states.async_set("sensor.pv", "2500", W)
    await run(3600)  # PV: Keller 0.5 kWh, Haupt 1 kWh (rest meter) at 0.12, 1 kWh fed in

    reg = er.async_get(hass)
    eid = entry.entry_id

    def value(suffix: str) -> float:
        entity_id = reg.async_get_entity_id("sensor", DOMAIN, f"{eid}_{suffix}")
        assert entity_id, suffix
        return float(hass.states.get(entity_id).state)

    keller, haupt, pv = ids["Keller"], ids["Haupt"], ids["PV"]
    assert value(f"{keller}_cost_grid") == pytest.approx(0.30, abs=0.01)
    assert value(f"{keller}_cost_source_{pv}") == pytest.approx(0.06, abs=0.01)
    assert value(f"{keller}_cost_total") == pytest.approx(0.36, abs=0.01)
    assert value(f"{haupt}_cost_total") == pytest.approx(0.42, abs=0.01)
    assert value("cost_grid_import") == pytest.approx(0.60, abs=0.01)
    assert value(f"{pv}_revenue_sales") == pytest.approx(0.18, abs=0.01)
    assert value(f"{pv}_revenue_feed_in") == pytest.approx(0.08, abs=0.01)
    state = hass.states.get(reg.async_get_entity_id("sensor", DOMAIN, f"{eid}_cost_grid_import"))
    assert state.attributes["unit_of_measurement"] == "EUR"
    assert state.attributes["state_class"] == "total"
    assert state.attributes["device_class"] == "monetary"
    # unpriced private source: no cost sensors for it
    assert reg.async_get_entity_id("sensor", DOMAIN, f"{eid}_{haupt}_cost_source_{ids['BKW']}") is None
    assert reg.async_get_entity_id("sensor", DOMAIN, f"{eid}_{ids['BKW']}_revenue_sales") is None

    # money totals survive a reload
    before = coordinator.costs.value(f"party:{keller}:total")
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.runtime_data.costs.value(f"party:{keller}:total") == pytest.approx(before)


async def test_reader_price_falls_back_to_fixed(hass: HomeAssistant) -> None:
    reader = coord_reader(hass)
    assert reader.price({}, "price", "price_entity") is None
    assert reader.price({"price": "abc"}, "price", "price_entity") is None
    hass.states.async_set("sensor.p", "abc")
    assert reader.price(
        {"price": 0.3, "price_entity": "sensor.p"}, "price", "price_entity"
    ) == 0.3
    hass.states.async_set("sensor.p", "250", {"unit_of_measurement": "EUR/MWh"})
    assert reader.price({"price_entity": "sensor.p"}, "price", "price_entity") == pytest.approx(0.25)


def coord_reader(hass: HomeAssistant):
    from custom_components.commonwatt.coordinator import InputReader

    return InputReader(hass)


async def test_price_fields_in_subentry_flows(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hz", "0", W)
    hass.states.async_set("sensor.pv", "0", W)
    entry = MockConfigEntry(
        domain=DOMAIN, title="Haus", data={"update_interval": 5},
        subentries_data=[
            _sub("meter", "Netz", {"kind": "grid", "parent": "__none__",
                                   "power_entity": "sensor.hz", "power_mode": "signed"}),
            _sub("party", "A", {"meter": "x"}),
        ],
    )
    entry.add_to_hass(hass)
    grid_id = next(s for s, v in entry.subentries.items() if v.title == "Netz")
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "source"), context={"source": config_entries.SOURCE_USER}
    )
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {
        "name": "PV", "source_kind": "pv", "power_entity": "sensor.pv", "invert": False,
        "meter": grid_id, "ownership": "shared", "price": 0.1, "feed_in_price": 0.08,
    })
    party = next(s for s, v in entry.subentries.items() if v.title == "A")
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"rule": "fixed_surplus", "A": 100}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    pv = next(v for v in entry.subentries.values() if v.title == "PV")
    assert pv.data["price"] == 0.1
    assert pv.data["feed_in_price"] == 0.08
    assert pv.data["shares"] == {party: 100.0}

    # an emptied price field removes the price
    result = await entry.start_subentry_reconfigure_flow(hass, pv.subentry_id)
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {
        "name": "PV", "source_kind": "pv", "power_entity": "sensor.pv", "invert": False,
        "meter": grid_id, "ownership": "shared", "feed_in_price": 0.07,
    })
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"rule": "fixed_surplus", "A": 100}
    )
    assert result["type"] is FlowResultType.ABORT
    pv = entry.subentries[pv.subentry_id]
    assert "price" not in pv.data
    assert pv.data["feed_in_price"] == 0.07


def test_panel_schema_accepts_prices() -> None:
    from custom_components.commonwatt.websocket_api import _clean_nodes

    nodes = _clean_nodes([
        {"id": "g", "type": "meter", "title": "Netz",
         "data": {"kind": "grid", "price": "0.32", "price_entity": ""}},
        {"id": "s", "type": "source", "title": "PV",
         "data": {"power_entity": "sensor.pv", "meter": "g", "ownership": "shared",
                  "price": 0.1, "feed_in_price": None,
                  "feed_in_price_entity": "sensor.verguetung"}},
    ])
    assert nodes[0]["data"]["price"] == 0.32
    assert "price_entity" not in nodes[0]["data"]
    assert nodes[1]["data"]["feed_in_price_entity"] == "sensor.verguetung"
    assert "feed_in_price" not in nodes[1]["data"]


def test_price_change_ahead_of_time() -> None:
    from datetime import date

    from custom_components.commonwatt.costs import fixed_price

    data = {"price": 0.32, "price_next": 0.35, "price_from": "2027-01-01"}
    args = ("price", "price_next", "price_from")
    assert fixed_price(data, *args, date(2026, 12, 31)) == 0.32
    assert fixed_price(data, *args, date(2027, 1, 1)) == 0.35
    assert fixed_price({**data, "price_from": date(2027, 1, 1)}, *args, date(2027, 1, 2)) == 0.35
    # without a usable day or new price the current price stays
    assert fixed_price({**data, "price_from": "bald"}, *args, date(2030, 1, 1)) == 0.32
    assert fixed_price({**data, "price_next": ""}, *args, date(2030, 1, 1)) == 0.32
    # only a future price: nothing is charged before its day
    assert fixed_price({"price_next": 0.35, "price_from": "2027-01-01"}, *args,
                       date(2026, 12, 31)) is None


async def test_reader_uses_new_price_from_its_day(hass: HomeAssistant, freezer) -> None:
    reader = coord_reader(hass)
    data = {"feed_in_price": 0.08, "feed_in_price_next": 0.07,
            "feed_in_price_from": "2027-01-01"}
    freezer.move_to("2026-12-31 12:00:00+00:00")
    assert reader.price(data, "feed_in_price", "feed_in_price_entity") == 0.08
    freezer.move_to("2027-01-01 12:00:00+00:00")
    assert reader.price(data, "feed_in_price", "feed_in_price_entity") == 0.07


async def test_price_change_needs_both_fields(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.hz", "0", W)
    entry = MockConfigEntry(
        domain=DOMAIN, title="Haus", data={"update_interval": 5},
        subentries_data=[
            _sub("meter", "Netz", {"kind": "grid", "parent": "__none__",
                                   "power_entity": "sensor.hz", "power_mode": "signed"}),
            _sub("party", "A", {"meter": "x"}),
        ],
    )
    entry.add_to_hass(hass)
    grid_id = next(s for s, v in entry.subentries.items() if v.title == "Netz")
    grid = {"name": "Netz", "kind": "grid", "parent": "__none__",
            "power_entity": "sensor.hz", "power_mode": "signed", "invert": False,
            "price": 0.32}
    result = await entry.start_subentry_reconfigure_flow(hass, grid_id)
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {**grid, "price_next": 0.35}
    )
    assert result["errors"] == {"price_from": "price_change_incomplete"}
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {**grid, "price_from": "2027-01-01"}
    )
    assert result["errors"] == {"price_next": "price_change_incomplete"}
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {**grid, "price_next": 0.35, "price_from": "2027-01-01"}
    )
    assert result["type"] is FlowResultType.ABORT
    assert entry.subentries[grid_id].data["price_from"] == "2027-01-01"

    source = {"name": "PV", "source_kind": "pv", "power_entity": "sensor.hz", "invert": False,
              "meter": grid_id, "ownership": "shared", "feed_in_price_next": 0.07}
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "source"), context={"source": config_entries.SOURCE_USER}
    )
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], source)
    assert result["errors"] == {"feed_in_price_from": "price_change_incomplete"}
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {**source, "feed_in_price_from": "2027-01-01"}
    )
    assert result["step_id"] == "shared"


def test_panel_schema_checks_the_day() -> None:
    import voluptuous as vol

    from custom_components.commonwatt.websocket_api import _clean_nodes

    node = {"id": "g", "type": "meter", "title": "Netz",
            "data": {"kind": "grid", "price_next": 0.35, "price_from": "2027-01-01"}}
    assert _clean_nodes([node])[0]["data"]["price_from"] == "2027-01-01"
    with pytest.raises(vol.Invalid):
        _clean_nodes([{**node, "data": {"kind": "grid", "price_from": "1.1.2027"}}])
