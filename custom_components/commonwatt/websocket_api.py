"""WebSocket API used by the CommonWatt panel."""

from __future__ import annotations

from dataclasses import asdict
from types import MappingProxyType
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntry, ConfigEntryState, ConfigSubentry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import (
    CONF_BATTERY_POWER,
    CONF_BATTERY_SOC,
    CONF_EXPORT_ENERGY,
    CONF_IMPORT_ENERGY,
    CONF_INVERT,
    CONF_MAX_POWER,
    CONF_PRODUCTION_ENERGY,
    CONF_CONSUMPTION_ENERGY,
    CONF_KIND,
    CONF_MAX_INTERVAL,
    CONF_METER,
    CONF_MIN_CHANGE,
    CONF_ENERGY_METHOD,
    CONF_FEED_IN_PRICE,
    CONF_FEED_IN_PRICE_ENTITY,
    CONF_FEED_IN_PRICE_FROM,
    CONF_FEED_IN_PRICE_NEXT,
    CONF_SLICE_SECONDS,
    CONF_OWNER,
    CONF_OWNERSHIP,
    CONF_PARENT,
    CONF_POWER_ENTITY,
    CONF_POWER_MODE,
    CONF_PRICE,
    CONF_PRICE_ENTITY,
    CONF_PRICE_FROM,
    CONF_PRICE_NEXT,
    CONF_RULE,
    CONF_SHARES,
    CONF_SOURCE_KIND,
    CONF_UPDATE_INTERVAL,
    DOMAIN,
    NO_PARENT,
    POWER_MODE_SIGNED,
    POWER_MODE_UNSIGNED,
    SOURCE_KIND_BATTERY,
    SOURCE_KIND_OTHER,
    SOURCE_KIND_PV,
    SUBENTRY_METER,
    SUBENTRY_PARTY,
    SUBENTRY_SOURCE,
)
from .coordinator import CommonWattData, InputReader, nodes_from_entry, signal_update
from .engine import MeterKind, Ownership, Rule

NEW_PREFIX = "new:"

_ENTITY = vol.Any(None, "", cv.entity_id)


def _day(value: Any) -> str:
    """A valid-from day as YYYY-MM-DD (kept as text in the sub entry)."""
    return cv.date(value).isoformat()


_DAY = vol.Any(None, "", _day)
_PRICE = vol.Any(None, "", vol.All(vol.Coerce(float), vol.Range(min=-10, max=10)))

METER_DATA = vol.Schema(
    {
        vol.Required(CONF_KIND): vol.In([k.value for k in MeterKind]),
        vol.Optional(CONF_PARENT, default=NO_PARENT): vol.Any(None, str),
        vol.Optional(CONF_POWER_ENTITY): _ENTITY,
        vol.Optional(CONF_POWER_MODE, default=POWER_MODE_SIGNED): vol.In(
            [POWER_MODE_SIGNED, POWER_MODE_UNSIGNED]
        ),
        vol.Optional(CONF_IMPORT_ENERGY): _ENTITY,
        vol.Optional(CONF_EXPORT_ENERGY): _ENTITY,
        vol.Optional(CONF_INVERT, default=False): bool,
        vol.Optional(CONF_MAX_POWER): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=1))),
        vol.Optional(CONF_PRICE): _PRICE,
        vol.Optional(CONF_PRICE_ENTITY): _ENTITY,
        vol.Optional(CONF_PRICE_NEXT): _PRICE,
        vol.Optional(CONF_PRICE_FROM): _DAY,
    }
)
PARTY_DATA = vol.Schema({vol.Required(CONF_METER): str})
SOURCE_DATA = vol.Schema(
    {
        vol.Optional(CONF_SOURCE_KIND, default=SOURCE_KIND_PV): vol.In(
            [SOURCE_KIND_PV, SOURCE_KIND_BATTERY, SOURCE_KIND_OTHER]
        ),
        vol.Required(CONF_POWER_ENTITY): cv.entity_id,
        vol.Optional(CONF_INVERT, default=False): bool,
        vol.Required(CONF_METER): str,
        vol.Required(CONF_OWNERSHIP): vol.In([o.value for o in Ownership]),
        vol.Optional(CONF_OWNER): vol.Any(None, str),
        vol.Optional(CONF_RULE): vol.In([r.value for r in Rule]),
        vol.Optional(CONF_SHARES): {str: vol.Coerce(float)},
        vol.Optional(CONF_MAX_POWER): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=1))),
        vol.Optional(CONF_PRODUCTION_ENERGY): _ENTITY,
        vol.Optional(CONF_CONSUMPTION_ENERGY): _ENTITY,
        vol.Optional(CONF_BATTERY_POWER): _ENTITY,
        vol.Optional(CONF_BATTERY_SOC): _ENTITY,
        vol.Optional(CONF_PRICE): _PRICE,
        vol.Optional(CONF_PRICE_ENTITY): _ENTITY,
        vol.Optional(CONF_FEED_IN_PRICE): _PRICE,
        vol.Optional(CONF_FEED_IN_PRICE_ENTITY): _ENTITY,
        vol.Optional(CONF_PRICE_NEXT): _PRICE,
        vol.Optional(CONF_PRICE_FROM): _DAY,
        vol.Optional(CONF_FEED_IN_PRICE_NEXT): _PRICE,
        vol.Optional(CONF_FEED_IN_PRICE_FROM): _DAY,
    }
)
_SCHEMAS = {SUBENTRY_METER: METER_DATA, SUBENTRY_PARTY: PARTY_DATA, SUBENTRY_SOURCE: SOURCE_DATA}

NODE = vol.Schema(
    {
        vol.Required("id"): str,
        vol.Required("type"): vol.In(list(_SCHEMAS)),
        vol.Required("title"): vol.All(str, vol.Length(min=1, max=100)),
        vol.Required("data"): dict,
    }
)


def async_register(hass: HomeAssistant) -> None:
    """Register the panel's commands."""
    websocket_api.async_register_command(hass, ws_list)
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_preview)
    websocket_api.async_register_command(hass, ws_apply)


def _result_payload(data: CommonWattData | None) -> dict[str, Any]:
    if data is None:
        return {"result": None, "missing": [], "error": "not_calculated"}
    result = None
    if data.result is not None:
        result = asdict(data.result)
        for party in result["parties"].values():
            party["shared_total"] = sum(party["shared"].values())
    return {"result": result, "missing": data.missing, "error": data.error}


def _number(hass: HomeAssistant, entity_id: str | None) -> float | None:
    """Current numeric state of an entity, None when unknown."""
    state = hass.states.get(entity_id) if entity_id else None
    if state is None:
        return None
    try:
        return float(state.state)
    except ValueError:
        return None


def _storage_payload(hass: HomeAssistant, nodes: list[dict[str, Any]]) -> dict[str, Any]:
    """Battery power (charging +) and charge level of sources that have one."""
    storage: dict[str, Any] = {}
    for node in nodes:
        data = node["data"]
        if node["type"] != SUBENTRY_SOURCE or not (
            data.get(CONF_BATTERY_POWER) or data.get(CONF_BATTERY_SOC)
        ):
            continue
        storage[node["id"]] = {
            "power": _number(hass, data.get(CONF_BATTERY_POWER)),
            "soc": _number(hass, data.get(CONF_BATTERY_SOC)),
        }
    return storage


def _entry_payload(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    coordinator = entry.runtime_data if entry.state is ConfigEntryState.LOADED else None
    nodes = nodes_from_entry(entry)
    registry = er.async_get(hass)
    entities = {
        e.unique_id: e.entity_id
        for e in er.async_entries_for_config_entry(registry, entry.entry_id)
    }
    return {
        "entry_id": entry.entry_id,
        "title": entry.title,
        "settings": {
            k: entry.data.get(k)
            for k in (
                CONF_UPDATE_INTERVAL, CONF_MIN_CHANGE, CONF_MAX_INTERVAL,
                CONF_ENERGY_METHOD, CONF_SLICE_SECONDS,
            )
        },
        "nodes": nodes,
        "live": _result_payload(coordinator.data if coordinator else None),
        "storage": _storage_payload(hass, nodes),
        "entities": entities,
    }


def _get_entry(hass: HomeAssistant, entry_id: str) -> ConfigEntry | None:
    entry = hass.config_entries.async_get_entry(entry_id)
    return entry if entry is not None and entry.domain == DOMAIN else None


@websocket_api.websocket_command({vol.Required("type"): "commonwatt/list"})
@callback
def ws_list(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """All buildings with their configuration and the latest result.

    Readable by every user so the dashboard card works for non-admins;
    preview and apply stay admin-only.
    """
    entries = hass.config_entries.async_entries(DOMAIN)
    connection.send_result(msg["id"], [_entry_payload(hass, e) for e in entries])


@websocket_api.websocket_command(
    {vol.Required("type"): "commonwatt/subscribe", vol.Required("entry_id"): str}
)
@callback
def ws_subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Push the building's configuration and result after every calculation.

    The subscription survives reloads of the entry, so the panel keeps
    receiving updates after it saved a change.
    """
    entry_id = msg["entry_id"]
    if _get_entry(hass, entry_id) is None:
        connection.send_error(msg["id"], "not_found", "Unknown building")
        return

    @callback
    def push() -> None:
        entry = _get_entry(hass, entry_id)
        if entry is not None:
            connection.send_message(websocket_api.event_message(msg["id"], _entry_payload(hass, entry)))

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(
        hass, signal_update(entry_id), push
    )
    connection.send_result(msg["id"])
    push()


def _clean_nodes(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    cleaned = []
    for raw in nodes:
        node = NODE(raw)
        data = _SCHEMAS[node["type"]](node["data"])
        data = {k: v for k, v in data.items() if v not in (None, "")}
        cleaned.append({**node, "data": data})
    return cleaned


def _check_references(nodes: list[dict[str, Any]]) -> str | None:
    meters = {n["id"] for n in nodes if n["type"] == SUBENTRY_METER}
    parties = {n["id"] for n in nodes if n["type"] == SUBENTRY_PARTY}
    for node in nodes:
        data = node["data"]
        if node["type"] == SUBENTRY_METER:
            if data.get(CONF_PARENT, NO_PARENT) not in (NO_PARENT, *meters):
                return "unknown_parent"
        elif data.get(CONF_METER) not in meters:
            return "unknown_meter"
        if node["type"] == SUBENTRY_SOURCE:
            if data.get(CONF_OWNER) and data[CONF_OWNER] not in parties:
                return "unknown_owner"
            if any(p not in parties for p in data.get(CONF_SHARES, {})):
                return "unknown_share"
    return None


@websocket_api.websocket_command(
    {
        vol.Required("type"): "commonwatt/preview",
        vol.Required("entry_id"): str,
        vol.Required("nodes"): [dict],
    }
)
@websocket_api.require_admin
@callback
def ws_preview(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Calculate a draft configuration against the current states."""
    entry = _get_entry(hass, msg["entry_id"])
    if entry is None:
        connection.send_error(msg["id"], "not_found", "Unknown building")
        return
    try:
        nodes = _clean_nodes(msg["nodes"])
    except vol.Invalid as err:
        connection.send_result(msg["id"], {"result": None, "missing": [], "error": f"invalid: {err}"})
        return
    if code := _check_references(nodes):
        connection.send_result(msg["id"], {"result": None, "missing": [], "error": code})
        return
    reader = entry.runtime_data.reader if entry.state is ConfigEntryState.LOADED else InputReader(hass)
    connection.send_result(msg["id"], _result_payload(reader.evaluate(nodes, remember=False)))


def _resolve(value: Any, ids: dict[str, str]) -> Any:
    if isinstance(value, str):
        return ids.get(value, value)
    if isinstance(value, dict):
        return {ids.get(k, k): _resolve(v, ids) for k, v in value.items()}
    return value


@websocket_api.websocket_command(
    {
        vol.Required("type"): "commonwatt/apply",
        vol.Required("entry_id"): str,
        vol.Required("nodes"): [dict],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_apply(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Make the building's sub entries match the given node list.

    Existing nodes keep their id (and with it their entities and history);
    ids starting with ``new:`` are created; sub entries missing from the list
    are removed. The entry is reloaded once at the end.
    """
    entry = _get_entry(hass, msg["entry_id"])
    if entry is None:
        connection.send_error(msg["id"], "not_found", "Unknown building")
        return
    try:
        nodes = _clean_nodes(msg["nodes"])
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid", str(err))
        return
    if code := _check_references(nodes):
        connection.send_error(msg["id"], code, code)
        return
    for node in nodes:
        if not node["id"].startswith(NEW_PREFIX):
            sub = entry.subentries.get(node["id"])
            if sub is None or sub.subentry_type != node["type"]:
                connection.send_error(msg["id"], "unknown_node", node["id"])
                return

    flags = hass.data.setdefault(DOMAIN, {})
    flags.setdefault("batch", set()).add(entry.entry_id)
    ids: dict[str, str] = {}
    try:
        keep = {n["id"] for n in nodes if not n["id"].startswith(NEW_PREFIX)}
        for sub_id in [s for s in entry.subentries if s not in keep]:
            hass.config_entries.async_remove_subentry(entry, sub_id)
        # meters first (parents before children), then parties, then sources
        order = {SUBENTRY_METER: 0, SUBENTRY_PARTY: 1, SUBENTRY_SOURCE: 2}
        pending = sorted(nodes, key=lambda n: order[n["type"]])
        while pending:
            progressed = False
            for node in list(pending):
                parent = node["data"].get(CONF_PARENT)
                if (
                    node["type"] == SUBENTRY_METER
                    and parent
                    and parent.startswith(NEW_PREFIX)
                    and parent not in ids
                ):
                    continue
                data = MappingProxyType(_resolve(node["data"], ids))
                if node["id"].startswith(NEW_PREFIX):
                    sub = ConfigSubentry(
                        data=data, subentry_type=node["type"], title=node["title"], unique_id=None
                    )
                    hass.config_entries.async_add_subentry(entry, sub)
                    ids[node["id"]] = sub.subentry_id
                else:
                    hass.config_entries.async_update_subentry(
                        entry, entry.subentries[node["id"]], data=data, title=node["title"]
                    )
                pending.remove(node)
                progressed = True
            if not progressed:
                connection.send_error(msg["id"], "cycle", "Meter parents form a cycle")
                return
    finally:
        flags["batch"].discard(entry.entry_id)
    await hass.config_entries.async_reload(entry.entry_id)
    connection.send_result(msg["id"], {"ids": ids})
