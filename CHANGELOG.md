# Changelog

All notable changes to CommonWatt are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- **Prices and costs.** Grid price on the grid meter, and per source a price for the parties and a feed-in tariff, each as a fixed value per kWh with an optional entity that wins while it has a value (dynamic tariff, peak/off-peak helper; ct/kWh, …/kWh and …/MWh are recognised). New monetary sensors where a price is set: per party electricity cost, grid cost and cost per source; per source revenue from parties and feed-in revenue; per building grid import cost. Energy is priced at the price of the moment it is booked; costs count from when prices are set and are stored across restarts.
- Panel view **Prices**: all prices in one list (valid now, fixed or entity, planned change); tap to edit a fixed price or price entity and to plan a change with a valid-from day; tiles with each unit's costs and each source's revenue in the current month. Euro prices are shown and entered in ct/kWh.
- Price changes ahead of time: every fixed price can get a new value and a *valid from* day; the new price applies from 00:00 local time on that day, costs booked before stay unchanged.
- Energy method **Meter readings**: per time slice (default 60 s) the deltas of all calibrated counters are split with the normal distribution rules, so the kWh per party come straight from the counters. Power is only used for live values and as a fallback for missing counters. New building settings *Energy calculation* (Power / Meter readings) and *Slice length*.
- Both energy methods always run in parallel; new diagnostic sensors (disabled by default) show grid import/export, consumption and energy from grid per party and production per source for each method. Switching the method never lowers a total.
- Flow in the meter tree: smooth curved connections with a strand per origin (grid, shared sources, own sources), thicker for more power, with pulses in the direction of flow. Shared PV runs as one continuous strand from the source into each unit it supplies.
- Second panel view **Who gets what**: a Sankey diagram from sources to units and feed-in, live or for today, this month and this year (from the kWh statistics), with self-supply, feed-in and consumption.
- Type icons (grid connection, meter, unit, calculated unit, PV, battery, other) on the tree cards and in the dashboard card.
- Dashboard card `custom:commonwatt-flow-card`, registered automatically: the meter tree with live values, type icons and the same curved power-flow strands as the panel, read-only and scaled to fit the card width.
- Energy (kWh) per party: consumption, from grid, from own sources, from shared sources and from each shared source, own surplus fed in. Per source: production and fed in. Per building: grid import, grid export and estimated energy. All `total_increasing`, ready for the Energy dashboard.
- Reconciliation with the grid meter: every 5 minutes the booked grid import and export are aligned with the meter's counters; the difference is split like the bookings.
- Outages and restarts: missing time is filled from the meter counters at the next reconciliation and counted as estimated energy.
- Energy totals are stored and survive restarts and edits; they never decrease (a negative correction is taken off later bookings).
- Power values above 100 kW are treated as transmission errors and skipped.
- Maximum power per meter and source. Readings above it are ignored (the last plausible value stands in for up to 60 s) and counted in the diagnostics; energy counter jumps are checked against the same limit.
- Optional battery power and charge level per source (e.g. the battery of a balcony plant), shown in the dashboard card between the source and its owner.
- Optional energy counters for sources (production and drawn energy), aligned every 5 minutes like the grid meter; new sensor *Energy drawn* per source.
- Home Assistant integration quality scale: status of every rule in `quality_scale.yaml`.
- Diagnostics download (names are redacted).
- Repair issue when the meter tree cannot be calculated; it disappears once the tree is fixed.
- Entity icons from `icons.json`.
- README: use cases, configuration parameters, supported meters, data updates, automation example, known limitations, troubleshooting, removal.
- CI checks strict typing (mypy) and test coverage of at least 95 %.

### Fixed
- The dashboard card no longer rebuilds itself on every update: its frame stays and only the drawing is swapped, so its height stays put and the page does not jump while values change.
- The second line of the boxes in the dashboard card (e.g. *import*, *Grid 100 %*, *shared*, *idle*, *private*) is no longer cut off: the text lines have fixed line heights and do not shrink, so they fit the fixed box height under any theme.

### Changed
- The panel's meter tree uses the same three-tier flow layout as the dashboard card, including the battery of a source; boxes stay clickable for editing. The layout lives in a shared module (`commonwatt-flow.js`), the old metro-line module is gone.
- Dashboard card redrawn in three tiers: grid on top feeding the units from above, own sources below feeding them from underneath, shared sources centred, private ones under their owner. All lines run on fixed orthogonal lanes, so parallel lines no longer drift apart; only feed-in runs up along the outer edge. Values are written next to the lines.
- The balance chip explains that a calculated remainder meter balances by construction; the card only shows the balance when it is off.
- The wizard keeps settings it does not show (limits, counters).
- No warning about missing meter values while Home Assistant is still starting.
- Power-flow lines in the meter tree and the dashboard card are drawn like a metro map: every possible flow is its own lane, lanes that share a way run side by side with rounded corners, a light pulse shows the direction. Lanes keep their place when a flow starts or stops; a connection without any flow is shown as a thin rail.
- A meter without a usable value and its recovery are logged once each, instead of not at all.
- *Balance error* is a diagnostic sensor; *estimated energy* is disabled by default.
- Base entity moved to `entity.py`; sensor platform declares `PARALLEL_UPDATES`.

## [0.2.0] - 2026-12-06

### Added
- Graphical editor as its own sidebar entry **CommonWatt**: the meter tree with live values in every box, a bar per unit showing where its power comes from, and a side panel to edit an element with live sensor values and a preview of the distribution before saving.
- Setup wizard for new buildings: grid connection, units, generation and batteries, distribution, check, with a live preview of the result.
- In the editor, a unit is a meter and a party in one; where a source is connected decides whether it is private or shared.
- WebSocket API for the panel (`commonwatt/list`, `subscribe`, `preview`, `apply`).

### Changed
- `commonwatt/list` and `commonwatt/subscribe` are readable by all users so the dashboard card works for non-admins; preview and apply stay admin-only.
- Missing sensor values no longer count as a failed update; the sensors become unavailable and the panel names the missing entities.

## [0.1.0] - 2026-12-06

First public preview (Phase 1: core).

### Added
- Calculation engine: meter tree with grid, sub and virtual (remainder) meters; private and shared sources; distribution rules *fixed key*, *by consumption* and *fixed key + surplus*.
- Config flow: one building per config entry, meters, parties and sources as sub entries that can be added and changed individually.
- Grid meters with signed power or unsigned power with the direction taken from the energy counters.
- Power sensors per party (consumption, from grid, from shared sources and each shared source, from own sources, own surplus fed in), per source (production, fed in) and per building (grid power, balance error).
- Database throttle: sensor states are written only on a change of at least 10 W or every 60 s (both configurable).
- German and English user interface, brand images for Home Assistant 2026.3+.
- CI with hassfest, HACS validation and tests against Home Assistant.

[Unreleased]: https://github.com/sonic1772/ha-commonwatt/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/sonic1772/ha-commonwatt/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/sonic1772/ha-commonwatt/releases/tag/v0.1.0
