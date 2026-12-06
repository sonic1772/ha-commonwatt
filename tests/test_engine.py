"""Tests for the pure calculation core."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

# load engine.py directly so these tests run without Home Assistant installed
_spec = importlib.util.spec_from_file_location(
    "cw_engine",
    Path(__file__).parents[1] / "custom_components" / "commonwatt" / "engine.py",
)
engine = importlib.util.module_from_spec(_spec)
sys.modules["cw_engine"] = engine
_spec.loader.exec_module(engine)

Meter = engine.Meter
MeterKind = engine.MeterKind
Party = engine.Party
Source = engine.Source
Ownership = engine.Ownership
Rule = engine.Rule
Topology = engine.Topology


def house(rule=Rule.FIXED_SURPLUS) -> Topology:
    """Sascha's house: grid meter, basement sub meter, main flat as residual."""
    return Topology(
        meters=(
            Meter("hz", "Hauptzähler", MeterKind.GRID),
            Meter("nw", "Kellerwohnung", MeterKind.CONSUMPTION, "hz"),
            Meter("hw", "Hauptwohnung", MeterKind.VIRTUAL, "hz"),
        ),
        parties=(
            Party("keller", "Kellerwohnung", "nw"),
            Party("haupt", "Hauptwohnung", "hw"),
        ),
        sources=(
            Source("pv", "PV Dach", "hz", Ownership.SHARED, rule=rule,
                   shares={"keller": 50, "haupt": 50}),
            Source("victron", "Victron", "hw", Ownership.PRIVATE, owner_id="haupt"),
            Source("balkon", "Balkon", "hw", Ownership.PRIVATE, owner_id="haupt"),
        ),
    )


def run(topo, hz, nw, pv=0.0, victron=0.0, balkon=0.0):
    engine.validate(topo)
    return engine.calculate(
        topo,
        {"hz": hz, "nw": nw},
        {"pv": pv, "victron": victron, "balkon": balkon},
    )


def test_virtual_meter_is_residual():
    # HW net = hz + pv - nw
    r = run(house(), hz=200, nw=900, pv=1000)
    assert r.node_flow["hw"] == pytest.approx(300)


def test_surplus_of_one_party_goes_to_the_other():
    # pv 1000 -> 500/500; keller needs 900, haupt only 300 -> 200 spill to keller
    r = run(house(), hz=200, nw=900, pv=1000)
    k, h = r.parties["keller"], r.parties["haupt"]
    assert k.shared["pv"] == pytest.approx(700)
    assert k.grid == pytest.approx(200)
    assert h.shared["pv"] == pytest.approx(300)
    assert h.grid == pytest.approx(0)
    assert r.sources["pv"].feed_in == pytest.approx(0)
    assert r.balance_error == pytest.approx(0)


def test_everything_covered_rest_fed_in():
    # haupt gross 1500 = victron 300 + balkon 400 + 800 from the house bus
    hw_net = 800
    pv, nw = 2000, 600
    hz = nw + hw_net - pv  # -600 export
    r = run(house(), hz=hz, nw=nw, pv=pv, victron=300, balkon=400)
    k, h = r.parties["keller"], r.parties["haupt"]
    assert k.grid == h.grid == pytest.approx(0)
    assert h.own_used == pytest.approx(700)
    assert h.consumption == pytest.approx(1500)
    assert r.sources["pv"].feed_in == pytest.approx(600)
    assert r.balance_error == pytest.approx(0)


def test_private_surplus_is_never_shared():
    # haupt produces 1000 privately, uses 200 -> net -800
    r = run(house(), hz=500 - 800, nw=500, victron=1000)
    k, h = r.parties["keller"], r.parties["haupt"]
    assert k.grid == pytest.approx(500)
    assert h.export == pytest.approx(800)
    assert h.own_used == pytest.approx(200)
    assert r.sources["victron"].feed_in == pytest.approx(800)
    assert r.balance_error == pytest.approx(0)


def test_battery_charging_is_consumption():
    # victron charges with 500 W from the bus
    r = run(house(), hz=400 + 700, nw=400, victron=-500)
    h = r.parties["haupt"]
    assert h.net_demand == pytest.approx(700)
    assert h.grid == pytest.approx(700)
    assert h.own_used == pytest.approx(0)


def test_fixed_rule_feeds_in_unused_share():
    r = run(house(Rule.FIXED), hz=-100, nw=900, pv=1000)  # haupt net 0
    k = r.parties["keller"]
    assert k.shared["pv"] == pytest.approx(500)
    assert k.grid == pytest.approx(400)
    assert r.sources["pv"].feed_in == pytest.approx(500)
    assert r.balance_error == pytest.approx(0)


def test_proportional_rule():
    r = run(house(Rule.PROPORTIONAL), hz=1000 + 300 - 800 + 0, nw=1000, pv=800)
    k, h = r.parties["keller"], r.parties["haupt"]
    # demands 1000 and 300 -> 800 split 10:3
    assert k.shared["pv"] == pytest.approx(800 * 1000 / 1300)
    assert h.shared["pv"] == pytest.approx(800 * 300 / 1300)
    assert r.balance_error == pytest.approx(0)


def test_three_parties_spill_repeats():
    topo = Topology(
        meters=(
            Meter("g", "Netz", MeterKind.GRID),
            Meter("a", "A", MeterKind.CONSUMPTION, "g"),
            Meter("b", "B", MeterKind.CONSUMPTION, "g"),
            Meter("c", "C", MeterKind.VIRTUAL, "g"),
        ),
        parties=(Party("A", "A", "a"), Party("B", "B", "b"), Party("C", "C", "c")),
        sources=(Source("pv", "PV", "g", Ownership.SHARED,
                        shares={"A": 1, "B": 1, "C": 1}),),
    )
    # pv 3000 -> 1000 each; A needs 100, B needs 1500, C needs 2500
    flows = {"g": 100 + 1500 + 2500 - 3000, "a": 100, "b": 1500}
    engine.validate(topo)
    r = engine.calculate(topo, flows, {"pv": 3000})
    assert r.parties["A"].shared["pv"] == pytest.approx(100)
    total = sum(p.shared_total for p in r.parties.values())
    assert total == pytest.approx(3000)
    assert r.balance_error == pytest.approx(0)


@pytest.mark.parametrize(
    ("topo", "code"),
    [
        (Topology((Meter("a", "A", MeterKind.CONSUMPTION),), (), ()), "root_must_be_grid"),
        (Topology((Meter("g", "G", MeterKind.GRID), Meter("v1", "V", MeterKind.VIRTUAL, "g"),
                   Meter("v2", "V", MeterKind.VIRTUAL, "g")), (), ()), "multiple_virtual"),
        (Topology((Meter("g", "G", MeterKind.GRID),), (Party("p", "P", "x"),), ()),
         "party_unknown_meter"),
        (Topology((Meter("g", "G", MeterKind.GRID),), (),
                  (Source("s", "S", "g", Ownership.SHARED),)), "shared_source_without_shares"),
    ],
)
def test_validation(topo, code):
    with pytest.raises(engine.TopologyError, match=code):
        engine.validate(topo)
