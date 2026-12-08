"""Config flow: one entry per building, sub entries for meters, parties and sources."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components.sensor import SensorDeviceClass
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentryFlow,
    SubentryFlowResult,
)
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import (
    CONF_BATTERY_POWER,
    CONF_BATTERY_SOC,
    CONF_EXPORT_ENERGY,
    CONF_IMPORT_ENERGY,
    CONF_CONSUMPTION_ENERGY,
    CONF_ENERGY_METHOD,
    CONF_FEED_IN_PRICE,
    CONF_FEED_IN_PRICE_ENTITY,
    CONF_INVERT,
    CONF_MAX_POWER,
    CONF_PRODUCTION_ENERGY,
    CONF_KIND,
    CONF_MAX_INTERVAL,
    CONF_METER,
    CONF_MIN_CHANGE,
    CONF_OWNER,
    CONF_OWNERSHIP,
    CONF_PARENT,
    CONF_POWER_ENTITY,
    CONF_POWER_MODE,
    CONF_PRICE,
    CONF_PRICE_ENTITY,
    CONF_RULE,
    CONF_SHARES,
    CONF_SLICE_SECONDS,
    CONF_SOURCE_KIND,
    CONF_UPDATE_INTERVAL,
    DEFAULT_ENERGY_METHOD,
    DEFAULT_MAX_INTERVAL,
    DEFAULT_MIN_CHANGE,
    DEFAULT_SLICE_SECONDS,
    DEFAULT_UPDATE_INTERVAL,
    DOMAIN,
    ENERGY_METHOD_METERS,
    ENERGY_METHOD_POWER,
    NO_PARENT,
    PRICE_CHANGES,
    POWER_MODE_SIGNED,
    POWER_MODE_UNSIGNED,
    SOURCE_KIND_BATTERY,
    SOURCE_KIND_OTHER,
    SOURCE_KIND_PV,
    SUBENTRY_METER,
    SUBENTRY_PARTY,
    SUBENTRY_SOURCE,
)
from .engine import MeterKind, Ownership, Rule

POWER_ENTITY = selector.EntitySelector(
    selector.EntitySelectorConfig(domain="sensor", device_class=SensorDeviceClass.POWER)
)
ENERGY_ENTITY = selector.EntitySelector(
    selector.EntitySelectorConfig(domain="sensor", device_class=SensorDeviceClass.ENERGY)
)
SOC_ENTITY = selector.EntitySelector(
    selector.EntitySelectorConfig(domain="sensor", device_class=SensorDeviceClass.BATTERY)
)
MAX_POWER = selector.NumberSelector(
    selector.NumberSelectorConfig(
        min=1, max=1_000_000, step=1, unit_of_measurement="W", mode=selector.NumberSelectorMode.BOX
    )
)

PRICE_ENTITY = selector.EntitySelector(
    selector.EntitySelectorConfig(domain=["sensor", "input_number", "number"])
)


def _price(currency: str) -> selector.NumberSelector:
    """Price per kWh in the currency of the installation."""
    return selector.NumberSelector(
        selector.NumberSelectorConfig(
            min=-10, max=10, step="any", unit_of_measurement=f"{currency}/kWh",
            mode=selector.NumberSelectorMode.BOX,
        )
    )


def _price_fields(
    data: dict[str, Any], currency: str, pairs: tuple[tuple[str, str], ...]
) -> dict[Any, Any]:
    """Optional fixed price and price entity fields, filled with the current values."""
    fields: dict[Any, Any] = {}
    for fixed_key, entity_key in pairs:
        fields[vol.Optional(fixed_key, description={"suggested_value": data.get(fixed_key)})] = (
            _price(currency)
        )
        fields[vol.Optional(entity_key, description={"suggested_value": data.get(entity_key)})] = (
            PRICE_ENTITY
        )
        next_key, from_key = PRICE_CHANGES[fixed_key]
        fields[vol.Optional(next_key, description={"suggested_value": data.get(next_key)})] = (
            _price(currency)
        )
        fields[vol.Optional(from_key, description={"suggested_value": data.get(from_key)})] = (
            selector.DateSelector()
        )
    return fields


def _check_price_changes(user_input: dict[str, Any], errors: dict[str, str]) -> None:
    """A new price needs its valid-from day and the other way round."""
    for next_key, from_key in PRICE_CHANGES.values():
        has_next = user_input.get(next_key) not in (None, "")
        has_from = bool(user_input.get(from_key))
        if has_next != has_from:
            errors[from_key if has_next else next_key] = "price_change_incomplete"


def _select(options: list[str], key: str) -> selector.SelectSelector:
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=options, translation_key=key, mode=selector.SelectSelectorMode.DROPDOWN
        )
    )


def _choices(entry: ConfigEntry, subentry_type: str, exclude: str | None = None) -> list[selector.SelectOptionDict]:
    return [
        selector.SelectOptionDict(value=sub_id, label=sub.title)
        for sub_id, sub in entry.subentries.items()
        if sub.subentry_type == subentry_type and sub_id != exclude
    ]


def _choice_selector(options: list[selector.SelectOptionDict]) -> selector.SelectSelector:
    return selector.SelectSelector(
        selector.SelectSelectorConfig(options=options, mode=selector.SelectSelectorMode.DROPDOWN)
    )

SOURCE_PRICE_KEYS = (
    CONF_PRICE, CONF_PRICE_ENTITY, CONF_FEED_IN_PRICE, CONF_FEED_IN_PRICE_ENTITY,
    *(key for pair in PRICE_CHANGES.values() for key in pair),
)


class CommonWattConfigFlow(ConfigFlow, domain=DOMAIN):
    """Create a building."""

    VERSION = 1

    @classmethod
    @callback
    def async_get_supported_subentry_types(
        cls, config_entry: ConfigEntry
    ) -> dict[str, type[ConfigSubentryFlow]]:
        """Meters, parties and sources are sub entries of a building."""
        return {
            SUBENTRY_METER: MeterSubentryFlow,
            SUBENTRY_PARTY: PartySubentryFlow,
            SUBENTRY_SOURCE: SourceSubentryFlow,
        }

    def _schema(self, defaults: dict[str, Any]) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME, default=defaults.get(CONF_NAME, "")): str,
                vol.Required(
                    CONF_UPDATE_INTERVAL,
                    default=defaults.get(CONF_UPDATE_INTERVAL, DEFAULT_UPDATE_INTERVAL),
                ): selector.NumberSelector(
                    selector.NumberSelectorConfig(
                        min=1, max=60, step=1, unit_of_measurement="s",
                        mode=selector.NumberSelectorMode.BOX,
                    )
                ),
                vol.Required(
                    CONF_MIN_CHANGE, default=defaults.get(CONF_MIN_CHANGE, DEFAULT_MIN_CHANGE)
                ): selector.NumberSelector(
                    selector.NumberSelectorConfig(
                        min=0, max=1000, step=1, unit_of_measurement="W",
                        mode=selector.NumberSelectorMode.BOX,
                    )
                ),
                vol.Required(
                    CONF_MAX_INTERVAL,
                    default=defaults.get(CONF_MAX_INTERVAL, DEFAULT_MAX_INTERVAL),
                ): selector.NumberSelector(
                    selector.NumberSelectorConfig(
                        min=5, max=3600, step=1, unit_of_measurement="s",
                        mode=selector.NumberSelectorMode.BOX,
                    )
                ),
                vol.Required(
                    CONF_ENERGY_METHOD,
                    default=defaults.get(CONF_ENERGY_METHOD, DEFAULT_ENERGY_METHOD),
                ): _select([ENERGY_METHOD_POWER, ENERGY_METHOD_METERS], "energy_method"),
                vol.Required(
                    CONF_SLICE_SECONDS,
                    default=defaults.get(CONF_SLICE_SECONDS, DEFAULT_SLICE_SECONDS),
                ): selector.NumberSelector(
                    selector.NumberSelectorConfig(
                        min=10, max=3600, step=1, unit_of_measurement="s",
                        mode=selector.NumberSelectorMode.BOX,
                    )
                ),
            }
        )

    @staticmethod
    def _data(user_input: dict[str, Any]) -> dict[str, Any]:
        return {
            CONF_UPDATE_INTERVAL: int(user_input[CONF_UPDATE_INTERVAL]),
            CONF_MIN_CHANGE: float(user_input[CONF_MIN_CHANGE]),
            CONF_MAX_INTERVAL: int(user_input[CONF_MAX_INTERVAL]),
            CONF_ENERGY_METHOD: user_input.get(CONF_ENERGY_METHOD, DEFAULT_ENERGY_METHOD),
            CONF_SLICE_SECONDS: int(user_input.get(CONF_SLICE_SECONDS, DEFAULT_SLICE_SECONDS)),
        }

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Name of the building, calculation interval and database throttle."""
        if user_input is not None:
            return self.async_create_entry(
                title=user_input[CONF_NAME], data=self._data(user_input)
            )
        return self.async_show_form(step_id="user", data_schema=self._schema({}))

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Change name or interval."""
        entry = self._get_reconfigure_entry()
        if user_input is not None:
            return self.async_update_reload_and_abort(
                entry, title=user_input[CONF_NAME], data=self._data(user_input)
            )
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self._schema({CONF_NAME: entry.title, **entry.data}),
        )


class _Base(ConfigSubentryFlow):
    """Shared helpers for create and reconfigure."""

    def _current(self) -> tuple[str | None, dict[str, Any], str]:
        if self.source == "reconfigure":
            sub = self._get_reconfigure_subentry()
            return sub.subentry_id, dict(sub.data), sub.title
        return None, {}, ""

    def _finish(self, title: str, data: dict[str, Any]) -> SubentryFlowResult:
        if self.source == "reconfigure":
            return self.async_update_and_abort(
                self._get_entry(), self._get_reconfigure_subentry(), title=title, data=data
            )
        return self.async_create_entry(title=title, data=data)


class MeterSubentryFlow(_Base):
    """Add or change a meter."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Meter details."""
        entry = self._get_entry()
        own_id, data, title = self._current()
        errors: dict[str, str] = {}

        if user_input is not None:
            kind = user_input[CONF_KIND]
            parent = user_input.get(CONF_PARENT, NO_PARENT)
            others = [
                s for sid, s in entry.subentries.items()
                if s.subentry_type == SUBENTRY_METER and sid != own_id
            ]
            if kind == MeterKind.GRID:
                if parent != NO_PARENT:
                    errors[CONF_PARENT] = "grid_has_parent"
                elif any(s.data[CONF_KIND] == MeterKind.GRID for s in others):
                    errors[CONF_KIND] = "grid_exists"
            elif parent == NO_PARENT:
                errors[CONF_PARENT] = "parent_required"
            if kind == MeterKind.VIRTUAL:
                if any(
                    s.data[CONF_KIND] == MeterKind.VIRTUAL and s.data.get(CONF_PARENT) == parent
                    for s in others
                ):
                    errors[CONF_KIND] = "virtual_exists"
            elif not user_input.get(CONF_POWER_ENTITY):
                errors[CONF_POWER_ENTITY] = "power_required"
            if (
                user_input.get(CONF_POWER_MODE) == POWER_MODE_UNSIGNED
                and not (user_input.get(CONF_IMPORT_ENERGY) and user_input.get(CONF_EXPORT_ENERGY))
            ):
                errors[CONF_POWER_MODE] = "counters_required"
            _check_price_changes(user_input, errors)
            if not errors:
                name = user_input.pop(CONF_NAME)
                return self._finish(name, user_input)
            data = user_input

        parents = [selector.SelectOptionDict(value=NO_PARENT, label="—")] + _choices(
            entry, SUBENTRY_METER, exclude=own_id
        )
        schema = {
            vol.Required(CONF_NAME, default=data.get(CONF_NAME, title)): str,
            vol.Required(CONF_KIND, default=data.get(CONF_KIND, MeterKind.CONSUMPTION)): _select(
                [k.value for k in MeterKind], "meter_kind"
            ),
            vol.Required(CONF_PARENT, default=data.get(CONF_PARENT, NO_PARENT)): _choice_selector(
                parents
            ),
            vol.Optional(
                CONF_POWER_ENTITY,
                description={"suggested_value": data.get(CONF_POWER_ENTITY)},
            ): POWER_ENTITY,
            vol.Required(
                CONF_POWER_MODE, default=data.get(CONF_POWER_MODE, POWER_MODE_SIGNED)
            ): _select([POWER_MODE_SIGNED, POWER_MODE_UNSIGNED], "power_mode"),
            vol.Optional(
                CONF_IMPORT_ENERGY,
                description={"suggested_value": data.get(CONF_IMPORT_ENERGY)},
            ): ENERGY_ENTITY,
            vol.Optional(
                CONF_EXPORT_ENERGY,
                description={"suggested_value": data.get(CONF_EXPORT_ENERGY)},
            ): ENERGY_ENTITY,
            vol.Required(CONF_INVERT, default=data.get(CONF_INVERT, False)): bool,
            vol.Optional(
                CONF_MAX_POWER, description={"suggested_value": data.get(CONF_MAX_POWER)}
            ): MAX_POWER,
            **_price_fields(data, self.hass.config.currency, ((CONF_PRICE, CONF_PRICE_ENTITY),)),
        }
        return self.async_show_form(step_id="user", data_schema=vol.Schema(schema), errors=errors)

    async_step_reconfigure = async_step_user


class PartySubentryFlow(_Base):
    """Add or change a party."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Party name and its meter."""
        entry = self._get_entry()
        own_id, data, title = self._current()
        meters = _choices(entry, SUBENTRY_METER)
        if not meters:
            return self.async_abort(reason="no_meters")
        errors: dict[str, str] = {}
        if user_input is not None:
            taken = any(
                s.subentry_type == SUBENTRY_PARTY
                and sid != own_id
                and s.data[CONF_METER] == user_input[CONF_METER]
                for sid, s in entry.subentries.items()
            )
            if taken:
                errors[CONF_METER] = "meter_taken"
            else:
                name = user_input.pop(CONF_NAME)
                return self._finish(name, user_input)
            data = user_input
        schema = vol.Schema(
            {
                vol.Required(CONF_NAME, default=data.get(CONF_NAME, title)): str,
                vol.Required(CONF_METER, default=data.get(CONF_METER, meters[0]["value"])):
                    _choice_selector(meters),
            }
        )
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors)

    async_step_reconfigure = async_step_user


class SourceSubentryFlow(_Base):
    """Add or change a source (PV, battery, ...)."""

    def __init__(self) -> None:
        """Keep data between the steps."""
        super().__init__()
        self._data: dict[str, Any] = {}
        self._title = ""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """What the source is and where it is attached."""
        entry = self._get_entry()
        _, data, title = self._current()
        meters = _choices(entry, SUBENTRY_METER)
        parties = _choices(entry, SUBENTRY_PARTY)
        if not meters or not parties:
            return self.async_abort(reason="no_meters_or_parties")
        errors: dict[str, str] = {}
        if user_input is not None:
            _check_price_changes(user_input, errors)
        if user_input is not None and not errors:
            self._title = user_input.pop(CONF_NAME)
            self._data = {**data, **user_input}
            # an optional field left empty clears the old value
            for key in (
                CONF_MAX_POWER, CONF_PRODUCTION_ENERGY, CONF_CONSUMPTION_ENERGY,
                CONF_BATTERY_POWER, CONF_BATTERY_SOC, *SOURCE_PRICE_KEYS,
            ):
                if key not in user_input:
                    self._data.pop(key, None)
            if user_input[CONF_OWNERSHIP] == Ownership.PRIVATE:
                return await self.async_step_private()
            return await self.async_step_shared()
        if user_input is not None:
            data = {**data, **user_input}
            title = user_input.get(CONF_NAME, title)
        schema = vol.Schema(
            {
                vol.Required(CONF_NAME, default=title): str,
                vol.Required(CONF_SOURCE_KIND, default=data.get(CONF_SOURCE_KIND, SOURCE_KIND_PV)):
                    _select([SOURCE_KIND_PV, SOURCE_KIND_BATTERY, SOURCE_KIND_OTHER], "source_kind"),
                vol.Required(
                    CONF_POWER_ENTITY, description={"suggested_value": data.get(CONF_POWER_ENTITY)}
                ): POWER_ENTITY,
                vol.Required(CONF_INVERT, default=data.get(CONF_INVERT, False)): bool,
                vol.Optional(
                    CONF_MAX_POWER, description={"suggested_value": data.get(CONF_MAX_POWER)}
                ): MAX_POWER,
                vol.Optional(
                    CONF_PRODUCTION_ENERGY,
                    description={"suggested_value": data.get(CONF_PRODUCTION_ENERGY)},
                ): ENERGY_ENTITY,
                vol.Optional(
                    CONF_CONSUMPTION_ENERGY,
                    description={"suggested_value": data.get(CONF_CONSUMPTION_ENERGY)},
                ): ENERGY_ENTITY,
                vol.Optional(
                    CONF_BATTERY_POWER,
                    description={"suggested_value": data.get(CONF_BATTERY_POWER)},
                ): POWER_ENTITY,
                vol.Optional(
                    CONF_BATTERY_SOC,
                    description={"suggested_value": data.get(CONF_BATTERY_SOC)},
                ): SOC_ENTITY,
                **_price_fields(
                    data, self.hass.config.currency,
                    ((CONF_PRICE, CONF_PRICE_ENTITY),
                     (CONF_FEED_IN_PRICE, CONF_FEED_IN_PRICE_ENTITY)),
                ),
                vol.Required(CONF_METER, default=data.get(CONF_METER, meters[0]["value"])):
                    _choice_selector(meters),
                vol.Required(
                    CONF_OWNERSHIP, default=data.get(CONF_OWNERSHIP, Ownership.SHARED)
                ): _select([o.value for o in Ownership], "ownership"),
            }
        )
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors)

    async_step_reconfigure = async_step_user

    async def async_step_private(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Owner of a private source."""
        parties = _choices(self._get_entry(), SUBENTRY_PARTY)
        if user_input is not None:
            data = {**self._data, **user_input}
            data.pop(CONF_RULE, None)
            data.pop(CONF_SHARES, None)
            return self._finish(self._title, data)
        schema = vol.Schema(
            {
                vol.Required(CONF_OWNER, default=self._data.get(CONF_OWNER, parties[0]["value"])):
                    _choice_selector(parties)
            }
        )
        return self.async_show_form(step_id="private", data_schema=schema)

    async def async_step_shared(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        """Distribution rule and the key for each party."""
        entry = self._get_entry()
        parties = {
            sid: sub.title for sid, sub in entry.subentries.items()
            if sub.subentry_type == SUBENTRY_PARTY
        }
        old_shares: dict[str, float] = self._data.get(CONF_SHARES, {})
        errors: dict[str, str] = {}
        if user_input is not None:
            rule = user_input.pop(CONF_RULE)
            shares = {
                sid: float(user_input.get(name, 0)) for sid, name in parties.items()
            }
            if not any(v > 0 for v in shares.values()):
                errors["base"] = "no_shares"
            else:
                data = {**self._data, CONF_RULE: rule, CONF_SHARES: shares}
                data.pop(CONF_OWNER, None)
                return self._finish(self._title, data)
        number = selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=0, max=100, step=1, unit_of_measurement="%",
                mode=selector.NumberSelectorMode.BOX,
            )
        )
        even = round(100 / len(parties)) if parties else 0
        fields: dict[Any, Any] = {
            vol.Required(CONF_RULE, default=self._data.get(CONF_RULE, Rule.FIXED_SURPLUS)):
                _select([r.value for r in Rule], "rule"),
        }
        for sid, name in parties.items():
            fields[vol.Required(name, default=old_shares.get(sid, even))] = number
        return self.async_show_form(
            step_id="shared", data_schema=vol.Schema(fields), errors=errors
        )
