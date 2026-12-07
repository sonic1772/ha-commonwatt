"""Diagnostics for CommonWatt."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant

from .coordinator import CommonWattConfigEntry

# names the user gave to the building, flats and plants can identify people
TO_REDACT = {"title", "name"}


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: CommonWattConfigEntry
) -> dict[str, Any]:
    """Return the layout, the inputs, the last result and the energy ledger."""
    coordinator = entry.runtime_data
    data = coordinator.data
    inputs: dict[str, Any] = {}
    for node in coordinator.nodes:
        for key, entity_id in node["data"].items():
            if isinstance(entity_id, str) and entity_id.startswith("sensor."):
                state = hass.states.get(entity_id)
                inputs[entity_id] = {
                    "state": state.state if state else None,
                    "unit": state.attributes.get("unit_of_measurement") if state else None,
                    "last_reported": state.last_reported.isoformat() if state else None,
                }
    return {
        "entry": async_redact_data({"data": dict(entry.data), "title": entry.title}, TO_REDACT),
        "nodes": async_redact_data(coordinator.nodes, TO_REDACT),
        "inputs": inputs,
        "error": data.error if data else None,
        "missing": list(data.missing) if data else [],
        "result": asdict(data.result) if data and data.result else None,
        "energy_method": coordinator.method,
        "ledger": coordinator.as_dict(),
        "last_slice": asdict(coordinator.last_slice) if coordinator.last_slice else None,
        # implausible readings since start: power per entity, counters per account
        "rejected": {
            "power": dict(coordinator.reader.rejected),
            "counters": dict(coordinator.ledger_power.rejected),
            "slice_counters": dict(coordinator.slicer.rejected),
        },
    }
