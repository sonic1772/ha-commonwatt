<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/commonwatt-logo-dark.png">
    <img src="docs/assets/commonwatt-logo.png" alt="CommonWatt" width="420">
  </picture>
</p>

# CommonWatt

**Fair sharing of electricity between several parties in one building – for Home Assistant.**

CommonWatt monitors your electricity meters, calculates the energy balance of a building and splits the current power flow fairly between households: a main flat and a granny flat, a multi-family house, a landlord and tenants. Shared PV is distributed by a key you choose, private PV and batteries only supply their owner, and the grid fills the gap.

> [!WARNING]
> **Under development – do not use in production yet.**
> CommonWatt has no tested release so far. What you install is a development snapshot that can change or break at any time, and its numbers are not yet verified against real meter readings. Try it only alongside your existing setup.

Power (W) and energy (kWh) distribution, the graphical editor and the dashboard card work. Prices and meter monitoring follow in the next phases.

## Use cases

- **Granny flat or basement flat** with its own sub meter behind the house connection: split the roof PV and know who used how much grid power.
- **Multi-family house** with a shared PV system (in Germany: *Gemeinschaftliche Gebäudeversorgung* or *Mieterstrom*): distribute the PV by a static, dynamic or combined key.
- **Landlord and tenant** where only some units have their own meter: calculate the rest as a virtual meter.
- **Private balcony plant or battery** in one unit that must never supply the neighbours.

## How it works

You describe your building with four building blocks:

| Block | What it is |
| --- | --- |
| **Meter** | A metering point and its position in the tree: grid meter (bidirectional), sub meter, or *virtual* (calculated as the remainder of its parent). |
| **Party** | A household. Its consumption is measured by one meter. |
| **Source** | PV, balcony plant or battery, attached behind a meter. *Private* sources only supply their owner; *shared* sources are split by a rule. |
| **Building** | The config entry that holds everything. |

Every tick (default 5 s) CommonWatt calculates, in this order:

1. Net demand of every party from the meter tree.
2. Private sources cover their owner first. Their surplus is never given to other parties.
3. Shared sources are split by their rule.
4. The rest comes from the grid; what nobody can use is fed in.

### Distribution rules for shared sources

| Rule | Behaviour | German “Gemeinschaftliche Gebäudeversorgung” |
| --- | --- | --- |
| Fixed key | Each party gets a fixed share; unused share is fed in. | static key |
| By consumption | Split by current consumption. | dynamic key |
| Fixed key + surplus | Fixed share; what one party doesn't need goes to the others. | combined |

## Installation

CommonWatt is not yet part of the default Marketplace list, so add it by link:

1. **Home Assistant 2026.11+:** *Settings → Marketplace → Add from link*, enter `sonic1772/ha-commonwatt`.
   **Older versions with HACS:** HACS → three-dot menu → *Custom repositories* → add `https://github.com/sonic1772/ha-commonwatt` as type *Integration*.
2. Install **CommonWatt** and restart Home Assistant.
3. *Settings → Devices & services → Add integration → CommonWatt*, give the building a name.
4. Open **CommonWatt** in the sidebar. A wizard walks you through the grid connection, the units, PV systems and batteries and the distribution, with live values from your meters at every step.

Afterwards the sidebar entry shows the meter tree with live values and animated power flow, in the same three tiers as the dashboard card (grid on top, units in the middle, own sources below). A second view, **Who gets what**, shows a Sankey diagram from the sources to the units – live, or for today, this month and this year. Tap any box to change it; the side panel previews the new distribution before you save. (Meters, parties and sources can also be edited as sub entries on the integration page.)

Requires Home Assistant 2025.6 or newer. Brand images are shown from Home Assistant 2026.3.

## Configuration parameters

**Building** (set when adding the integration, changeable via *Reconfigure*):

| Field | Meaning | Default |
| --- | --- | --- |
| Name | Name of the building, used for the device and in the panel. | – |
| Calculation interval | How often the distribution is calculated, in seconds (1–60). | 5 s |
| Write threshold | Minimum change of a power value before it is stored. | 10 W |
| Write at least every | A value is stored after this time even if it barely changed. | 60 s |
| Energy calculation | *Power*: integrate power, align with the counters every 5 minutes. *Meter readings*: split what the calibrated counters measured per slice. See *Two ways to calculate energy*. | Power |
| Slice length | Length of a slice for the *meter readings* method, in seconds (10–3600). | 60 s |

**Meter:** name; type (*grid*, *sub meter*, *virtual*); parent meter; power sensor (W or kW); sign (*signed*: negative = feed-in, or *unsigned + direction from counters*); import and export energy counters (needed for unsigned meters and for matching the real readings); invert (for meters mounted the other way round); maximum power (readings above it are measurement errors, see *Plausibility checks*).

**Meter** prices (grid meter only): *grid price* per kWh, optionally a *grid price entity* and a *new grid price* with its *valid-from* day (see *Costs and revenues*).

**Party:** name; the meter that measures its consumption (one meter per party).

**Source:** name; type (*PV*, *battery*, *other*); meter it is connected behind; power sensor (positive = production, battery: positive = discharging); invert; *private* with an owner, or *shared* with a rule and a share per party; maximum power; optional energy counters for production and for what the source draws itself (standby, charging). With a production counter the source's kWh are aligned with it every 5 minutes, which is recommended for calibrated PV meters. Optional battery power (charging positive) and charge level of a battery inside the source, e.g. the battery of a balcony plant; they are only shown in the dashboard card and do not change the calculation. Optional prices: *price for parties* per kWh a party receives from this source, and *feed-in tariff* per kWh the source feeds in, each with an optional entity and a new value with its valid-from day (see *Costs and revenues*).

## Supported meters

CommonWatt works with any meter that Home Assistant shows as a power sensor in W or kW: Shelly (Pro) EM and 3EM, ESPHome or Tasmota IR readers on the official meter, Tibber Pulse, Victron GX, inverter integrations (Fronius, SMA, Huawei, Kostal, …), Zigbee or Z-Wave meter plugs. Energy counters in Wh or kWh are optional but recommended for the grid meter.

Not suitable: sensors that only report energy (kWh) without power, and power sensors that update less often than every minute; the live split is then too coarse.

## Plausibility checks

Every meter and source has a configurable **maximum power** (empty: 100 kW). A reading above it is treated as a measurement or transmission error: it is not used, the last plausible value stands in for up to 60 seconds, and the event is counted. Energy counters are checked against the same limit: a counter that jumps further than that power could deliver, or runs backwards, is not used for the alignment. The number of rejected readings per sensor and counter is part of the diagnostics.

## Data updates

CommonWatt does not poll devices. Every calculation interval (default 5 s) it reads the current states of the configured sensors in Home Assistant, calculates the distribution and books the energy. Every 5 minutes the booked energy is compared with the grid meter's counters and with the counters of sources that have them. Values are written to the database only when they changed noticeably (see *Database friendly*).

## Sensors

Every value exists twice: as live power (W) and as energy (kWh, `total_increasing`, usable in the Energy dashboard).

Per party: consumption, from grid, from shared sources, from each shared source, from own sources, own surplus fed in.
Per source: production, fed in.
Per building: grid power, grid import and export, balance error (should stay near 0 W; larger values point to a wrong tree or a missing meter), estimated energy.

Diagnostic sensors for comparing the two energy methods (see below): grid import and export per building, consumption and energy from grid per party, production per source, each once *(power method)* and once *(meter method)*. They are disabled by default; turn them on under the building's or party's device page.

### Costs and revenues

Prices are entered in the panel's **Prices** view: a list of every price (grid import, and per source the price for the units and the feed-in tariff) with the price valid now, where it comes from and a planned change. Tap a row to set a fixed price or an entity, or to plan a change with its date. Below the list, the costs of each unit and the revenue of each source in the current month (from the statistics). Prices can also be set as sub entries on the integration page.

Every price is set in the currency of your Home Assistant installation per kWh: a fixed value, and optionally an entity (sensor, `input_number` or `number`) that wins while it has a usable value. With an entity, dynamic tariffs or a peak/off-peak helper work; prices in ct/kWh, …/kWh and …/MWh are recognised by the entity's unit. If the entity is unavailable, the fixed value applies.

- **Grid price** (grid meter): what a kWh from the grid costs.
- **Price for parties** (source): what a party pays per kWh it receives from a shared PV system, or the owner pays for its private balcony plant (e.g. to account for its purchase). Leave empty if the source is free.
- **Feed-in tariff** (source): what is paid per kWh the source feeds into the grid.

**Price changes ahead of time:** next to each fixed price you can enter a *new price* and the day it is *valid from*. Until that day the current price applies, from 00:00 local time on that day the new one; costs booked before stay as they are. Once it applies you can move it into the main field and clear the two fields, or simply leave it; there is one pending change per price.

Sensors appear only where a price is set (`monetary`, state class `total`):

- Per party: *electricity cost* (total), *grid cost*, *cost <source>* for each priced source that can supply it.
- Per source: *revenue from parties* and *feed-in revenue*.
- Per building: *grid import cost*.

Whenever the energy totals grow, the growth is priced at the price valid at that moment, so a changed price only applies from then on and dynamic tariffs are charged per tick. Costs count from when prices are set; energy booked before is not charged retroactively, and energy booked while a price was missing stays uncharged.

### Matching the real meters

If the grid meter has import and export counters configured, CommonWatt compares its booked energy with them every 5 minutes and splits the difference like the bookings, so the totals per party add up to what the grid meter shows. Time without values (an outage, a restart) is filled the same way and reported as *estimated energy*.

### Two ways to calculate energy

**Power** (default): power is integrated every calculation tick and aligned with the counters every 5 minutes, as described above.

**Meter readings**: time is cut into slices (60 s by default). For each slice CommonWatt takes how far every calibrated counter advanced – import minus export for meters, production minus drawn energy for sources – and splits exactly these Wh with the same rules as live power. Power is then only used for the live values and to fill in a side that has no counter, or whose counter is missing or implausible (counted as estimated). After a restart the first slice covers the downtime with the real counter values.

Both methods always run side by side; the *Energy calculation* setting decides which one feeds the main energy sensors. Switching never makes a total go down: from then on the sensors grow by what the chosen method books. The comparison sensors show both methods so you can watch them for a while before deciding.

Choosing the slice length: a counter's resolution should be small compared with the energy of one slice. Counters in 0.1 Wh or 1 Wh steps that report every few seconds suit 60 s. Coarse counters (0.1 kWh steps) or counters that report only every few minutes need longer slices, otherwise single slices are lumpy (the totals stay right either way).

### Dashboard card

CommonWatt brings its own card. It shows the live power flow in three tiers: the grid on top feeds the units from above, the units sit in the middle, and the building's own sources sit below and feed the units from underneath. Shared sources sit in the middle, private ones under their owner; a source with a battery shows the battery between the source and its owner (charge level, charging or discharging). Feed-in to the grid is the only flow that runs the other way, up along the outer edge. Line width shows the power, thin grey lines carry nothing right now.

Add it from the card picker (search for *CommonWatt*) or in YAML:

```yaml
type: custom:commonwatt-flow-card
# entry_id: <optional, first building if left out>
# title: <optional>
```

### Database friendly

CommonWatt calculates every few seconds but only stores a sensor value when it changed by at least the *write threshold* (default 10 W) or after the *write at least every* interval (default 60 s). Both are set per building.

## Example

A house with a grid meter, a sub meter for the basement flat and a main flat calculated as the remainder. A roof PV is shared 50/50 with surplus going to the other party; a battery and a balcony plant belong to the main flat only.

```
Grid ── Main meter (bidirectional)
        ├─ PV roof          shared, 50/50 + surplus
        ├─ Basement flat    sub meter
        └─ Main flat        virtual (remainder)
             ├─ Battery     private
             └─ Balcony PV  private
```

## Automation example

Tell the basement flat when it runs on free PV power:

```yaml
triggers:
  - trigger: numeric_state
    # the party "Kellerwohnung", sensor "From shared sources" (name depends on your language)
    entity_id: sensor.kellerwohnung_from_shared_sources
    above: 1500
    for: "00:10:00"
actions:
  - action: notify.mobile_app_tenant
    data:
      message: "PV surplus right now – good time for the washing machine."
```

## Known limitations

- Exactly one grid meter per building; several house connections need several buildings.
- One virtual (remainder) meter per parent.
- Battery energy is booked to its owner directly; the origin of stored energy (PV or grid) is not tracked yet.
- The live split is only as good as the slowest power sensor. Meters that update rarely make the balance error jump.
- No standing charge (monthly base fee) and no per-party grid price yet; one grid price applies to all parties.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Live sensors are *unavailable* | A configured power sensor has no value. The log names it (*no usable value from …*). Fix the source or replace the sensor in the panel. |
| Repair entry *Invalid meter layout* | The tree cannot be calculated, e.g. no grid meter at the top. Open the CommonWatt panel and correct the tree; the entry disappears by itself. |
| Balance error stays large | A consumer or source is missing in the tree, a sensor has the wrong sign (use *invert*), or a source is attached to the wrong meter. |
| Grid power has the wrong sign | Unsigned meter: set *unsigned + direction from counters* and add both counters. |
| Energy totals look off after an outage | The gap is filled from the grid meter counters and shown as *estimated energy*. |

When reporting a problem, attach the diagnostics: *Settings → Devices & services → CommonWatt → ⋮ → Download diagnostics*. Names are removed from the file.

## Removal

1. *Settings → Devices & services → CommonWatt → ⋮ → Delete* for each building. Its stored energy totals are deleted with it.
2. Remove dashboard cards of type `custom:commonwatt-flow-card`.
3. Uninstall **CommonWatt** in the Marketplace (or HACS) and restart Home Assistant.

## Quality

CommonWatt follows the [Home Assistant integration quality scale](https://developers.home-assistant.io/docs/core/integration-quality-scale/). The status of every rule is tracked in [`quality_scale.yaml`](custom_components/commonwatt/quality_scale.yaml); tests, strict typing and coverage above 95 % per module are checked on every commit.

## Roadmap

1. **Core** – meter tree, parties, sources, power distribution *(this release)*
2. **Energy** – kWh per party matching the real meter readings, spike filter, outage handling
3. **Batteries** – origin bookkeeping and mixed price of stored energy
4. **Prices** – grid price and per-source prices and feed-in tariffs (fixed or entity), costs per party *(done)*; Prices view in the panel *(done)*; next: standing charge, per-party grid price
5. **Monitoring** – meter health sensors, built-in notifications (pick your phone in the panel, tick what to be told about: meter offline, balance off, …) and Repairs entries

## Disclaimer

CommonWatt calculates; it does not replace calibrated meters. For official billing, the readings of the calibrated meters apply. Consumption data of other households is personal data – agree on its use with them.

## License

MIT
