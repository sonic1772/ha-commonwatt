"""Tests for the meter-reading method (slices of counter deltas)."""

from __future__ import annotations

import pytest
from homeassistant.config_entries import ConfigSubentry, ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.commonwatt.const import DOMAIN
from custom_components.commonwatt.energy import ESTIMATED, GRID_EXPORT, GRID_IMPORT, party_key, source_key
from custom_components.commonwatt.metered import NodeReading, Slicer

W = {"unit_of_measurement": "W", "device_class": "power"}
KWH = {"unit_of_measurement": "kWh", "device_class": "energy"}


# --- slicer (pure) -----------------------------------------------------------


def run(slicer: Slicer, start: float, seconds: int, power: dict[str, float]) -> float:
    t = start
    for _ in range(seconds // 5):
        slicer.tick(t, power, max_gap=30)
        t += 5
    slicer.tick(t, power, max_gap=30)
    return t


def test_slice_uses_counter_deltas_not_power():
    s = Slicer(length=60)
    reading = {"g": NodeReading(in_wh=1000, out_wh=50, has_in=True, has_out=True)}
    t = run(s, 0, 60, {"g": 500})
    assert s.due(t)
    first = s.close(t, reading)  # baselines only: power fills in
    assert first is not None
    assert first.in_wh["g"] == pytest.approx(500 / 60)
    assert first.from_power == 2 and first.estimated_wh == pytest.approx(500 / 60)
    t = run(s, t, 60, {"g": 500})  # power says 8.3 Wh ...
    second = s.close(t, {"g": NodeReading(in_wh=1012, out_wh=51, has_in=True, has_out=True)})
    assert second is not None  # ... the counters say 12 in, 1 out
    assert second.net_wh["g"] == pytest.approx(11)
    assert second.avg_power("g") == pytest.approx(11 * 60)
    assert second.from_counters == 2 and second.estimated_wh == 0


def test_node_without_counter_uses_power_and_is_not_estimated():
    s = Slicer(length=60)
    t = run(s, 0, 60, {"pv": -120})
    piece = s.close(t, {"pv": NodeReading()})
    assert piece is not None
    assert piece.net_wh["pv"] == pytest.approx(-2)
    assert piece.out_wh["pv"] == pytest.approx(2)
    assert piece.estimated_wh == 0


def test_implausible_or_missing_counter_restarts_baseline():
    s = Slicer(length=60)
    ok = lambda v: {"g": NodeReading(in_wh=v, has_in=True, limit_w=1000)}  # noqa: E731
    t = run(s, 0, 60, {"g": 600})
    s.close(t, ok(0))
    t = run(s, t, 60, {"g": 600})
    jump = s.close(t, ok(5000))  # 5 kWh in a minute at 1 kW max: rejected
    assert jump is not None and jump.in_wh["g"] == pytest.approx(10)
    assert s.rejected["g:in"] == 1
    t = run(s, t, 60, {"g": 600})
    assert s.close(t, ok(5011)).in_wh["g"] == pytest.approx(11)  # counts from 5000
    t = run(s, t, 60, {"g": 600})
    gone = s.close(t, {"g": NodeReading(in_wh=None, has_in=True)})
    assert gone.in_wh["g"] == pytest.approx(10) and gone.estimated_wh == pytest.approx(10)
    t = run(s, t, 60, {"g": 600})
    back = s.close(t, ok(5100))  # first value after the gap: baseline only
    assert back.in_wh["g"] == pytest.approx(10)


def test_slice_stays_open_without_any_information():
    s = Slicer(length=60)
    assert s.close(0, {}) is None  # never ticked
    s.tick(0, {}, max_gap=30)
    assert s.close(0, {}) is None  # zero length
    t = run(s, 0, 60, {})
    readings = {"g": NodeReading(in_wh=10, has_in=True), "x": NodeReading()}
    assert s.close(t, readings) is None
    assert s.baselines["g:in"].value == 10  # counting started anyway
    t = run(s, t, 60, {"x": 60})
    piece = s.close(t, {"g": NodeReading(in_wh=13, has_in=True), "x": NodeReading()})
    assert piece is not None and piece.seconds == 120
    assert piece.in_wh["g"] == 3 and piece.in_wh["x"] == pytest.approx(1)
    assert piece.avg_power("nothing") == 0


def test_slicer_persistence():
    s = Slicer(length=60)
    t = run(s, 0, 60, {"g": 1})
    s.close(t, {"g": NodeReading(in_wh=7, has_in=True)})
    again = Slicer.from_dict(s.as_dict(), 30)
    assert again.length == 30 and again.start == t
    assert again.baselines["g:in"].value == 7
    assert Slicer.from_dict(None, 60).start is None
    assert Slicer.from_dict({"baselines": {"x": 1}}, 60).baselines == {}


# --- integration -------------------------------------------------------------


def _house(method: str = "meters") -> MockConfigEntry:
    """Grid meter, sub meter for flat K, remainder H, shared PV with counters."""
    return MockConfigEntry(
        domain=DOMAIN, title="Haus",
        data={"update_interval": 5, "energy_method": method, "slice_seconds": 60},
        subentries_data=[
            ConfigSubentryData(subentry_type="meter", title="Netz", unique_id="grid", subentry_id="grid", data={
                "kind": "grid", "parent": "__none__", "power_entity": "sensor.hz",
                "power_mode": "signed", "invert": False,
                "import_energy_entity": "sensor.hz_in", "export_energy_entity": "sensor.hz_out"}),
            ConfigSubentryData(subentry_type="meter", title="Keller", unique_id="k", subentry_id="k", data={
                "kind": "consumption", "parent": "grid", "power_entity": "sensor.k",
                "power_mode": "signed", "invert": False, "import_energy_entity": "sensor.k_in"}),
            ConfigSubentryData(subentry_type="meter", title="Rest", unique_id="h", subentry_id="h", data={
                "kind": "virtual", "parent": "grid"}),
        ],
    )


async def _start(hass: HomeAssistant, entry: MockConfigEntry, monkeypatch, clock):
    import custom_components.commonwatt.coordinator as coord

    monkeypatch.setattr(coord.time, "time", lambda: clock["t"])
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry.runtime_data


def _ids(entry: MockConfigEntry) -> dict[str, str]:
    return {sub.title: sid for sid, sub in entry.subentries.items()}


def _set(hass, hz_w, k_w, hz_in, hz_out, k_in):
    hass.states.async_set("sensor.hz", str(hz_w), W)
    hass.states.async_set("sensor.k", str(k_w), W)
    hass.states.async_set("sensor.hz_in", str(hz_in), KWH)
    hass.states.async_set("sensor.hz_out", str(hz_out), KWH)
    hass.states.async_set("sensor.k_in", str(k_in), KWH)


async def test_meter_method_distributes_counter_deltas(hass: HomeAssistant, monkeypatch) -> None:
    clock = {"t": 1_000_000.0}
    _set(hass, 1000, 400, 100.0, 50.0, 20.0)
    entry = _house()
    coordinator = await _start(hass, entry, monkeypatch, clock)
    # the power sensors claim 1000 W / 400 W, the counters say 1.2 kWh / 0.3 kWh per hour
    for minute in range(1, 61):
        for _ in range(12):
            clock["t"] += 5
            await coordinator.async_refresh()
        _set(hass, 1000, 400, 100.0 + 0.02 * minute, 50.0, 20.0 + 0.005 * minute)
    await hass.async_block_till_done()
    meters = coordinator.ledger_meters
    # first slice set the baselines (power), the other 59 come from the counters
    grid = 59 * 20 + 1000 / 60
    assert meters.value(GRID_IMPORT) == pytest.approx(grid, abs=1)
    assert coordinator.ledger.value(GRID_IMPORT) == pytest.approx(grid, abs=1)  # shown = meters
    # the power method integrates 1000 W, aligned with the counters every 5 minutes
    assert coordinator.ledger_power.value(GRID_IMPORT) == pytest.approx(grid, abs=25)
    assert meters.value(ESTIMATED) == pytest.approx(1000 / 60 + 400 / 60, abs=0.5)
    assert coordinator.last_slice is not None
    assert coordinator.last_slice.from_counters == 3  # grid in/out, keller in

    registry = er.async_get(hass)
    shown = registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_energy_grid_import")
    power = registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_energy_grid_import_power")
    metered = registry.async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_energy_grid_import_meters")
    assert float(hass.states.get(shown).state) == pytest.approx(grid / 1000, abs=0.011)
    # comparison sensors are diagnostic and disabled until the user turns them on
    for entity_id in (power, metered):
        assert registry.async_get(entity_id).entity_category == "diagnostic"
        assert registry.async_get(entity_id).disabled_by == er.RegistryEntryDisabler.INTEGRATION
    registry.async_update_entity(metered, disabled_by=None)
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert float(hass.states.get(metered).state) == pytest.approx(grid / 1000, abs=0.011)


async def test_meter_method_settles_both_directions_in_a_slice(hass: HomeAssistant, monkeypatch) -> None:
    clock = {"t": 1_000_000.0}
    _set(hass, 0, 0, 100.0, 50.0, 20.0)
    entry = _house()
    coordinator = await _start(hass, entry, monkeypatch, clock)
    for minute in range(1, 4):
        for _ in range(12):
            clock["t"] += 5
            await coordinator.async_refresh()
        # 10 Wh imported and 4 Wh exported within each minute
        _set(hass, 0, 0, 100.0 + 0.01 * minute, 50.0 + 0.004 * minute, 20.0)
    meters = coordinator.ledger_meters
    assert meters.value(GRID_IMPORT) == pytest.approx(20, abs=0.6)
    assert meters.value(GRID_EXPORT) == pytest.approx(8, abs=0.6)


async def test_old_store_is_taken_over_and_method_switch_never_decreases(
    hass: HomeAssistant, hass_storage, monkeypatch
) -> None:
    clock = {"t": 1_000_000.0}
    _set(hass, 1000, 0, 100.0, 50.0, 20.0)
    entry = _house(method="power")
    hass_storage[f"{DOMAIN}.{entry.entry_id}"] = {
        "version": 1, "key": f"{DOMAIN}.{entry.entry_id}",
        "data": {"totals": {GRID_IMPORT: 5000.0}, "debt": {}, "last_tick": None,
                 "window": {}, "counters": {}},
    }
    coordinator = await _start(hass, entry, monkeypatch, clock)
    # all three ledgers start at the old totals
    for ledger in (coordinator.ledger, coordinator.ledger_power, coordinator.ledger_meters):
        assert ledger.value(GRID_IMPORT) == pytest.approx(5000, abs=5)
    coordinator.ledger_meters.totals[GRID_IMPORT] = 4000.0  # meters lag behind
    before = coordinator.ledger.value(GRID_IMPORT)
    await coordinator.async_save()

    # switch to the meter method: the shown total keeps its value and grows from there
    hass.config_entries.async_update_entry(entry, data={**entry.data, "energy_method": "meters"})
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    coordinator = entry.runtime_data
    assert coordinator.method == "meters"
    assert coordinator.ledger.value(GRID_IMPORT) == pytest.approx(before)
    coordinator.ledger_meters.totals[GRID_IMPORT] = 4010.0
    await coordinator.async_refresh()
    assert coordinator.ledger.value(GRID_IMPORT) == pytest.approx(before + 10, abs=0.5)

    # an unknown method falls back to power; a reload with the same method keeps the snapshot
    await coordinator.async_save()
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.runtime_data._snapshot[GRID_IMPORT] == pytest.approx(4010)


async def test_unknown_method_falls_back_to_power(hass: HomeAssistant, monkeypatch) -> None:
    clock = {"t": 1_000_000.0}
    _set(hass, 1000, 0, 100.0, 50.0, 20.0)
    entry = _house(method="bogus")
    coordinator = await _start(hass, entry, monkeypatch, clock)
    assert coordinator.method == "power"
    assert coordinator.ledger_for("power") is coordinator.ledger_power
    assert coordinator.ledger_for(None) is coordinator.ledger


async def test_shared_source_counters_in_meter_method(hass: HomeAssistant, monkeypatch) -> None:
    clock = {"t": 1_000_000.0}
    _set(hass, -500, 300, 100.0, 50.0, 20.0)
    hass.states.async_set("sensor.pv", "1200", W)
    hass.states.async_set("sensor.pv_prod", "10.0", KWH)
    entry = _house()
    entry.add_to_hass(hass)
    ids = _ids(entry)
    hass.config_entries.async_add_subentry(entry, ConfigSubentry(
        subentry_type="party", title="K", unique_id="pk", data={"meter": ids["Keller"]}))
    hass.config_entries.async_add_subentry(entry, ConfigSubentry(
        subentry_type="party", title="H", unique_id="ph", data={"meter": ids["Rest"]}))
    ids = _ids(entry)
    hass.config_entries.async_add_subentry(entry, ConfigSubentry(
        subentry_type="source", title="PV", unique_id="pv", data={
            "meter": ids["Netz"], "ownership": "shared", "rule": "fixed_surplus",
            "shares": {ids["K"]: 1, ids["H"]: 1}, "power_entity": "sensor.pv",
            "production_energy_entity": "sensor.pv_prod"}))
    import custom_components.commonwatt.coordinator as coord

    monkeypatch.setattr(coord.time, "time", lambda: clock["t"])
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    coordinator = entry.runtime_data
    ids = _ids(entry)
    for minute in range(1, 4):
        for _ in range(12):
            clock["t"] += 5
            await coordinator.async_refresh()
        # PV 20 Wh/min, K 5 Wh/min, export 8 Wh/min, so H uses 7 Wh/min
        _set(hass, -500, 300, 100.0, 50.0 + 0.008 * minute, 20.0 + 0.005 * minute)
        hass.states.async_set("sensor.pv_prod", str(10.0 + 0.02 * minute), KWH)
    meters = coordinator.ledger_meters
    pv = ids["PV"]
    # two slices from the counters (the first one set the baselines)
    assert meters.value(source_key(pv, "production")) - 20 == pytest.approx(40, abs=0.5)
    assert meters.value(party_key(ids["K"], f"shared:{pv}")) - 5 == pytest.approx(10, abs=0.5)
    assert meters.value(party_key(ids["H"], f"shared:{pv}")) - 7 == pytest.approx(14, abs=0.5)
    assert meters.value(GRID_EXPORT) - 500 / 60 == pytest.approx(16, abs=0.5)


async def test_outage_is_split_by_average_and_counted_as_estimated(
    hass: HomeAssistant, monkeypatch
) -> None:
    clock = {"t": 1_000_000.0}
    _set(hass, 600, 0, 100.0, 50.0, 20.0)
    entry = _house()
    coordinator = await _start(hass, entry, monkeypatch, clock)
    for _ in range(12):
        clock["t"] += 5
        await coordinator.async_refresh()
    start = coordinator.ledger_meters.value(GRID_IMPORT)
    # Home Assistant was down for an hour; the counters kept counting
    clock["t"] += 3600
    _set(hass, 600, 0, 100.6, 50.0, 20.0)
    await coordinator.async_refresh()
    meters = coordinator.ledger_meters
    assert meters.value(GRID_IMPORT) - start == pytest.approx(600, abs=1)
    assert meters.value(ESTIMATED) >= 600


async def test_invalid_layout_books_nothing(hass: HomeAssistant, monkeypatch) -> None:
    clock = {"t": 1_000_000.0}
    hass.states.async_set("sensor.hz", "100", W)
    entry = MockConfigEntry(
        domain=DOMAIN, title="Haus", data={"update_interval": 5, "energy_method": "meters"},
        subentries_data=[ConfigSubentryData(subentry_type="meter", title="Unter", unique_id=None, data={
            "kind": "consumption", "parent": "missing", "power_entity": "sensor.hz",
            "power_mode": "signed", "invert": False})],
    )
    coordinator = await _start(hass, entry, monkeypatch, clock)
    for _ in range(20):
        clock["t"] += 5
        await coordinator.async_refresh()
    assert coordinator.last_slice is None
    assert coordinator.ledger.totals == {}
