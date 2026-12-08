"""Constants for CommonWatt."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "commonwatt"

CONF_UPDATE_INTERVAL: Final = "update_interval"
DEFAULT_UPDATE_INTERVAL: Final = 5  # seconds

# database throttle: write a sensor state only on a noticeable change ...
CONF_MIN_CHANGE: Final = "min_change"
DEFAULT_MIN_CHANGE: Final = 10  # W
# ... or at the latest after this many seconds
CONF_MAX_INTERVAL: Final = "max_interval"
DEFAULT_MAX_INTERVAL: Final = 60  # seconds

SUBENTRY_METER: Final = "meter"
SUBENTRY_PARTY: Final = "party"
SUBENTRY_SOURCE: Final = "source"

# meter
CONF_KIND: Final = "kind"
CONF_PARENT: Final = "parent"
CONF_POWER_ENTITY: Final = "power_entity"
CONF_POWER_MODE: Final = "power_mode"
CONF_IMPORT_ENERGY: Final = "import_energy_entity"
CONF_EXPORT_ENERGY: Final = "export_energy_entity"
CONF_INVERT: Final = "invert"
# highest plausible power of a meter or source in W; larger readings are
# measurement errors (also used to judge jumps of energy counters)
CONF_MAX_POWER: Final = "max_power"
DEFAULT_MAX_POWER: Final = 100_000.0  # W, when nothing is configured

POWER_MODE_SIGNED: Final = "signed"
POWER_MODE_UNSIGNED: Final = "unsigned_direction"  # direction from energy counters

NO_PARENT: Final = "__none__"

# party
CONF_METER: Final = "meter"

# source
CONF_SOURCE_KIND: Final = "source_kind"
CONF_OWNERSHIP: Final = "ownership"
CONF_OWNER: Final = "owner"
CONF_RULE: Final = "rule"
CONF_SHARES: Final = "shares"
# optional energy counters of a source: what it delivered / drew
CONF_PRODUCTION_ENERGY: Final = "production_energy_entity"
CONF_CONSUMPTION_ENERGY: Final = "consumption_energy_entity"
# optional storage of a source (e.g. the battery of a balcony plant), shown
# in the flow card: battery power (charging +, discharging -) and charge level
CONF_BATTERY_POWER: Final = "battery_power_entity"
CONF_BATTERY_SOC: Final = "battery_soc_entity"

SOURCE_KIND_PV: Final = "pv"
SOURCE_KIND_BATTERY: Final = "battery"
SOURCE_KIND_OTHER: Final = "other"

# how energy (kWh) is measured and distributed
CONF_ENERGY_METHOD: Final = "energy_method"
ENERGY_METHOD_POWER: Final = "power"  # integrate power, align with counters every 5 min
ENERGY_METHOD_METERS: Final = "meters"  # distribute counter deltas per slice
DEFAULT_ENERGY_METHOD: Final = ENERGY_METHOD_POWER
# slice length of the meter method
CONF_SLICE_SECONDS: Final = "slice_seconds"
DEFAULT_SLICE_SECONDS: Final = 60

# prices in currency per kWh: a fixed value and an optional entity that wins
# while it has a usable value (dynamic tariff, peak/off-peak helper)
CONF_PRICE: Final = "price"  # grid meter: import price; source: internal price
CONF_PRICE_ENTITY: Final = "price_entity"
CONF_FEED_IN_PRICE: Final = "feed_in_price"  # source: feed-in tariff
CONF_FEED_IN_PRICE_ENTITY: Final = "feed_in_price_entity"
# a price change entered ahead of time: the new fixed price applies from the
# start of the given day (local time), format YYYY-MM-DD
CONF_PRICE_NEXT: Final = "price_next"
CONF_PRICE_FROM: Final = "price_from"
CONF_FEED_IN_PRICE_NEXT: Final = "feed_in_price_next"
CONF_FEED_IN_PRICE_FROM: Final = "feed_in_price_from"
# fixed price key -> (new price key, valid-from key)
PRICE_CHANGES: Final = {
    CONF_PRICE: (CONF_PRICE_NEXT, CONF_PRICE_FROM),
    CONF_FEED_IN_PRICE: (CONF_FEED_IN_PRICE_NEXT, CONF_FEED_IN_PRICE_FROM),
}
