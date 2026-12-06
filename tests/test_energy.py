"""Tests for the energy ledger."""

from __future__ import annotations

import pytest

from custom_components.commonwatt.energy import (
    ESTIMATED,
    GRID_EXPORT,
    GRID_IMPORT,
    Ledger,
    party_key,
    source_key,
)
from custom_components.commonwatt.engine import PartyResult, Result, SourceResult


def result(grid_k=200.0, grid_h=0.0, pv=1000.0, shared_k=700.0, shared_h=300.0, feed=0.0):
    """Two parties, one shared PV source."""
    return Result(
        parties={
            "k": PartyResult(net_demand=shared_k + grid_k, consumption=shared_k + grid_k,
                             shared={"pv": shared_k}, grid=grid_k),
            "h": PartyResult(net_demand=shared_h + grid_h, consumption=shared_h + grid_h,
                             shared={"pv": shared_h}, grid=grid_h),
        },
        sources={"pv": SourceResult(production=pv, delivered={"k": shared_k, "h": shared_h},
                                    feed_in=feed)},
        node_flow={},
        grid_power=grid_k + grid_h - feed,
        balance_error=0.0,
    )


def run(ledger: Ledger, seconds: int, res: Result, start: float = 0.0, step: int = 5) -> float:
    t = start
    for _ in range(seconds // step + 1):
        ledger.tick(t, res, max_gap=30)
        t += step
    return t - step


def test_integrates_power_into_energy():
    ledger = Ledger()
    run(ledger, 3600, result())  # one hour
    assert ledger.value(party_key("k", "grid")) == pytest.approx(200)
    assert ledger.value(party_key("k", "consumption")) == pytest.approx(900)
    assert ledger.value(party_key("h", "shared:pv")) == pytest.approx(300)
    assert ledger.value(source_key("pv", "production")) == pytest.approx(1000)
    assert ledger.value(GRID_IMPORT) == pytest.approx(200)


def test_reconcile_scales_grid_to_meter_counter():
    ledger = Ledger()
    ledger.reconcile(0, import_wh=10_000, export_wh=None)  # baseline
    t = run(ledger, 3600, result(grid_k=200, grid_h=100))  # 300 Wh booked
    ledger.reconcile(t, import_wh=10_330, export_wh=None)  # meter says 330 Wh
    assert ledger.value(GRID_IMPORT) == pytest.approx(330)
    # residual 30 Wh split 2:1 like the bookings
    assert ledger.value(party_key("k", "grid")) == pytest.approx(220)
    assert ledger.value(party_key("h", "grid")) == pytest.approx(110)
    assert ledger.value(party_key("k", "consumption")) == pytest.approx(920)
    assert ledger.last_factor["import"] == pytest.approx(1.1)
    assert ledger.value(ESTIMATED) == 0


def test_negative_correction_never_lowers_a_total():
    ledger = Ledger()
    ledger.reconcile(0, import_wh=0, export_wh=None)
    t = run(ledger, 3600, result(grid_k=300, grid_h=0))
    before = ledger.value(party_key("k", "grid"))
    ledger.reconcile(t, import_wh=270, export_wh=None)  # meter says less
    assert ledger.value(party_key("k", "grid")) == pytest.approx(before)
    assert ledger.debt[party_key("k", "grid")] == pytest.approx(30)
    # the next 30 Wh pay off the debt first
    run(ledger, 355, result(grid_k=300, grid_h=0), start=t + 5)  # 360 s = 30 Wh
    assert ledger.value(party_key("k", "grid")) == pytest.approx(before)
    assert ledger.debt[party_key("k", "grid")] == pytest.approx(0, abs=1e-6)


def test_gap_is_filled_from_counters_and_marked_estimated():
    ledger = Ledger()
    ledger.reconcile(0, import_wh=0, export_wh=None)
    run(ledger, 600, result(grid_k=200, grid_h=100))  # 50 Wh booked
    # 2 h outage: no ticks, then values come back
    ledger.tick(600 + 7200, result(grid_k=200, grid_h=100), max_gap=30)
    ledger.reconcile(600 + 7200, import_wh=650, export_wh=None)  # 600 Wh in the gap
    assert ledger.value(GRID_IMPORT) == pytest.approx(650)
    assert ledger.value(party_key("k", "grid")) == pytest.approx(650 * 2 / 3)
    assert ledger.value(ESTIMATED) == pytest.approx(600)


def test_counter_spike_is_ignored():
    ledger = Ledger()
    ledger.reconcile(0, import_wh=1000, export_wh=None)
    t = run(ledger, 300, result())
    ledger.reconcile(t, import_wh=9_000_000, export_wh=None)  # impossible jump
    assert ledger.value(GRID_IMPORT) == pytest.approx(200 * 300 / 3600)


def test_export_reconciliation_hits_feed_in():
    ledger = Ledger()
    ledger.reconcile(0, import_wh=None, export_wh=0)
    t = run(ledger, 3600, result(grid_k=0, grid_h=0, shared_k=100, shared_h=100, pv=700, feed=500))
    ledger.reconcile(t, import_wh=None, export_wh=550)
    assert ledger.value(GRID_EXPORT) == pytest.approx(550)
    assert ledger.value(source_key("pv", "feed_in")) == pytest.approx(550)


def test_store_roundtrip_marks_restart_gap():
    ledger = Ledger()
    ledger.reconcile(0, import_wh=0, export_wh=None)
    t = run(ledger, 600, result())
    restored = Ledger.from_dict(ledger.as_dict())
    assert restored.value(GRID_IMPORT) == pytest.approx(ledger.value(GRID_IMPORT))
    assert restored.window_gap
    assert Ledger.from_dict({"totals": "broken"}).totals == {}
    # after the restart the counters bring in the downtime
    restored.tick(t + 3600, result(), max_gap=30)
    restored.reconcile(t + 3600, import_wh=500, export_wh=None)
    assert restored.value(GRID_IMPORT) == pytest.approx(500)
    assert restored.value(ESTIMATED) > 0
