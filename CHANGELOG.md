# Changelog

All notable changes to CommonWatt are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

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

[Unreleased]: https://github.com/sonic1772/ha-commonwatt/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/sonic1772/ha-commonwatt/releases/tag/v0.1.0
