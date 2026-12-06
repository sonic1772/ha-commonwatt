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

Power (W) and energy (kWh) distribution and the graphical editor work. Prices, meter monitoring and the flow-diagram card follow in the next phases.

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

Afterwards the sidebar entry shows the meter tree with live values and animated power flow. A second view, **Who gets what**, shows a Sankey diagram from the sources to the units – live, or for today, this month and this year. Tap any box to change it; the side panel previews the new distribution before you save. (Meters, parties and sources can also be edited as sub entries on the integration page.)

Requires Home Assistant 2025.6 or newer. Brand images are shown from Home Assistant 2026.3.

## Sensors

Every value exists twice: as live power (W) and as energy (kWh, `total_increasing`, usable in the Energy dashboard).

Per party: consumption, from grid, from shared sources, from each shared source, from own sources, own surplus fed in.
Per source: production, fed in.
Per building: grid power, grid import and export, balance error (should stay near 0 W; larger values point to a wrong tree or a missing meter), estimated energy.

### Matching the real meters

If the grid meter has import and export counters configured, CommonWatt compares its booked energy with them every 5 minutes and splits the difference like the bookings, so the totals per party add up to what the grid meter shows. Time without values (an outage, a restart) is filled the same way and reported as *estimated energy*.

### Dashboard card

CommonWatt brings its own card. Add it from the card picker (search for *CommonWatt*) or in YAML:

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

## Roadmap

1. **Core** – meter tree, parties, sources, power distribution *(this release)*
2. **Energy** – kWh per party matching the real meter readings, spike filter, outage handling
3. **Batteries** – origin bookkeeping and mixed price of stored energy
4. **Prices** – grid price per party (fixed, time-of-use, entity), price history, costs
5. **Monitoring** – meter health sensors, built-in notifications (pick your phone in the panel, tick what to be told about: meter offline, balance off, …) and Repairs entries

## Disclaimer

CommonWatt calculates; it does not replace calibrated meters. For official billing, the readings of the calibrated meters apply. Consumption data of other households is personal data – agree on its use with them.

## License

MIT
