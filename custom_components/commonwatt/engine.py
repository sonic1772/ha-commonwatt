"""Pure calculation core of CommonWatt.

This module has no Home Assistant dependency so it can be unit tested in
isolation. It works on instantaneous power values (W) for one calculation
tick and answers: how much power does each party draw, and where does it come
from (own private sources, shared sources, grid)?

Sign conventions
----------------
* Meter power is the net flow *into* the node from its parent (W).
  For the grid meter that is import (+) / export (-).
* Source power is production (+). A battery reports discharge (+) and
  charging (-).

Allocation order (per tick)
---------------------------
1. Net demand of every party from the meter tree (virtual meters = residual).
2. Private sources are already behind the owner's meter, so the meter reading
   is net of them. A negative net demand means the party is exporting surplus
   of its private sources; that surplus is never given to other parties.
3. Shared sources are distributed by their rule.
4. Remaining demand comes from the grid.
5. What nobody can use is fed in and credited to the source.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum


class MeterKind(StrEnum):
    """Kinds of meters in the tree."""

    GRID = "grid"  # bidirectional grid connection meter, root of the tree
    CONSUMPTION = "consumption"  # sub meter measuring consumption only
    VIRTUAL = "virtual"  # computed as residual of its parent


class Ownership(StrEnum):
    """Who a source belongs to."""

    SHARED = "shared"
    PRIVATE = "private"


class Rule(StrEnum):
    """Distribution rules for shared sources."""

    FIXED = "fixed"  # fixed key, unused share is fed in
    PROPORTIONAL = "proportional"  # by current demand
    FIXED_SURPLUS = "fixed_surplus"  # fixed key, unused share goes to others


@dataclass(frozen=True)
class Meter:
    """A metering point in the tree."""

    id: str
    name: str
    kind: MeterKind
    parent_id: str | None = None


@dataclass(frozen=True)
class Party:
    """A household or user that receives energy."""

    id: str
    name: str
    meter_id: str


@dataclass(frozen=True)
class Source:
    """A producer or storage: PV, balcony plant, battery."""

    id: str
    name: str
    meter_id: str  # node the source is attached to
    ownership: Ownership
    owner_id: str | None = None  # party id for private sources
    rule: Rule = Rule.FIXED_SURPLUS
    shares: dict[str, float] = field(default_factory=dict)  # party id -> weight


@dataclass(frozen=True)
class Topology:
    """The whole building."""

    meters: tuple[Meter, ...]
    parties: tuple[Party, ...]
    sources: tuple[Source, ...]


class TopologyError(ValueError):
    """Raised when the configured tree cannot be calculated."""


@dataclass
class PartyResult:
    """Power flows of one party in one tick (all W, >= 0)."""

    net_demand: float = 0.0  # signed flow into the party's node
    consumption: float = 0.0  # own_used + shared + grid
    own_used: float = 0.0  # covered by own private sources
    shared: dict[str, float] = field(default_factory=dict)  # source id -> W
    grid: float = 0.0
    export: float = 0.0  # surplus of own private sources

    @property
    def shared_total(self) -> float:
        """Sum of all shared sources."""
        return sum(self.shared.values())


@dataclass
class SourceResult:
    """Power flows of one source in one tick (W)."""

    production: float = 0.0
    delivered: dict[str, float] = field(default_factory=dict)  # party id -> W
    feed_in: float = 0.0


@dataclass
class Result:
    """Complete result of one calculation tick."""

    parties: dict[str, PartyResult]
    sources: dict[str, SourceResult]
    node_flow: dict[str, float]
    grid_power: float
    balance_error: float  # allocated grid - exports - feed-in - real grid


def validate(topology: Topology) -> None:
    """Check the tree for errors the engine cannot handle."""
    meters = {m.id: m for m in topology.meters}
    roots = [m for m in topology.meters if m.parent_id is None]
    if len(roots) != 1:
        raise TopologyError("exactly_one_root")
    if roots[0].kind is not MeterKind.GRID:
        raise TopologyError("root_must_be_grid")
    for meter in topology.meters:
        if meter.parent_id is not None and meter.parent_id not in meters:
            raise TopologyError("unknown_parent")
        if meter.kind is MeterKind.GRID and meter.parent_id is not None:
            raise TopologyError("grid_must_be_root")
    # cycles
    for meter in topology.meters:
        seen: set[str] = set()
        node: Meter | None = meter
        while node is not None:
            if node.id in seen:
                raise TopologyError("cycle")
            seen.add(node.id)
            node = meters.get(node.parent_id) if node.parent_id else None
    # at most one virtual child per node
    for parent in topology.meters:
        virtual = [
            m
            for m in topology.meters
            if m.parent_id == parent.id and m.kind is MeterKind.VIRTUAL
        ]
        if len(virtual) > 1:
            raise TopologyError("multiple_virtual")
    party_ids = {p.id for p in topology.parties}
    for party in topology.parties:
        if party.meter_id not in meters:
            raise TopologyError("party_unknown_meter")
    for source in topology.sources:
        if source.meter_id not in meters:
            raise TopologyError("source_unknown_meter")
        if source.ownership is Ownership.PRIVATE:
            if source.owner_id not in party_ids:
                raise TopologyError("private_source_without_owner")
        elif not any(w > 0 for p, w in source.shares.items() if p in party_ids):
            raise TopologyError("shared_source_without_shares")


def _children(topology: Topology, meter_id: str) -> list[Meter]:
    return [m for m in topology.meters if m.parent_id == meter_id]


def node_flows(
    topology: Topology,
    meter_power: dict[str, float],
    source_power: dict[str, float],
) -> dict[str, float]:
    """Net flow into every node (W). Virtual nodes are computed as residual."""
    flows: dict[str, float] = {}
    root = next(m for m in topology.meters if m.parent_id is None)

    def visit(meter: Meter) -> None:
        children = _children(topology, meter.id)
        measured = [c for c in children if c.kind is not MeterKind.VIRTUAL]
        for child in measured:
            flows[child.id] = meter_power[child.id]
        virtual = [c for c in children if c.kind is MeterKind.VIRTUAL]
        if virtual:
            injected = sum(
                source_power.get(s.id, 0.0)
                for s in topology.sources
                if s.meter_id == meter.id
            )
            flows[virtual[0].id] = (
                flows[meter.id] + injected - sum(flows[c.id] for c in measured)
            )
        for child in children:
            visit(child)

    flows[root.id] = meter_power[root.id]
    visit(root)
    return flows


def _distribute(
    source: Source, available: float, remaining: dict[str, float]
) -> dict[str, float]:
    """Split ``available`` W of a shared source among parties."""
    weights = {p: w for p, w in source.shares.items() if p in remaining and w > 0}
    given = dict.fromkeys(remaining, 0.0)
    if available <= 0 or not weights:
        return given

    if source.rule is Rule.PROPORTIONAL:
        total_demand = sum(remaining[p] for p in weights)
        if total_demand <= 0:
            return given
        use = min(available, total_demand)
        for p in weights:
            given[p] = use * remaining[p] / total_demand
        return given

    total_weight = sum(weights.values())
    leftover = 0.0
    for p, w in weights.items():
        share = available * w / total_weight
        given[p] = min(share, remaining[p])
        leftover += share - given[p]

    if source.rule is Rule.FIXED_SURPLUS:
        # hand unused shares to parties that still need power, by weight,
        # repeating until either the surplus or the demand is used up
        for _ in range(len(weights)):
            hungry = {p: w for p, w in weights.items() if remaining[p] - given[p] > 1e-9}
            if leftover <= 1e-9 or not hungry:
                break
            hungry_weight = sum(hungry.values())
            spill = 0.0
            for p, w in hungry.items():
                offer = leftover * w / hungry_weight
                take = min(offer, remaining[p] - given[p])
                given[p] += take
                spill += offer - take
            leftover = spill
    return given


def calculate(
    topology: Topology,
    meter_power: dict[str, float],
    source_power: dict[str, float],
) -> Result:
    """Run one calculation tick."""
    flows = node_flows(topology, meter_power, source_power)
    party_by_meter = {p.meter_id: p for p in topology.parties}

    parties: dict[str, PartyResult] = {}
    for party in topology.parties:
        demand = flows[party.meter_id]
        # sub meters below the party that belong to another party are not ours
        for child in _children(topology, party.meter_id):
            if child.id in party_by_meter and party_by_meter[child.id] is not party:
                demand -= flows[child.id]
        parties[party.id] = PartyResult(net_demand=demand)

    sources = {s.id: SourceResult(production=source_power.get(s.id, 0.0)) for s in topology.sources}

    # private sources: meter readings are already net of them
    for source in topology.sources:
        if source.ownership is not Ownership.PRIVATE or source.owner_id is None:
            continue
        res = parties[source.owner_id]
        prod = max(sources[source.id].production, 0.0)
        res.own_used += prod
    for res in parties.values():
        if res.net_demand < 0:
            res.export = -res.net_demand
            res.own_used = max(res.own_used - res.export, 0.0)
    for source in topology.sources:
        if source.ownership is Ownership.PRIVATE and source.owner_id is not None:
            res = parties[source.owner_id]
            prod = max(sources[source.id].production, 0.0)
            total_private = sum(
                max(sources[s.id].production, 0.0)
                for s in topology.sources
                if s.ownership is Ownership.PRIVATE and s.owner_id == source.owner_id
            )
            ratio = prod / total_private if total_private > 0 else 0.0
            sources[source.id].delivered[source.owner_id] = res.own_used * ratio
            sources[source.id].feed_in = res.export * ratio

    remaining = {pid: max(r.net_demand, 0.0) for pid, r in parties.items()}

    # shared sources in configuration order
    for source in topology.sources:
        if source.ownership is not Ownership.SHARED:
            continue
        available = max(sources[source.id].production, 0.0)
        given = _distribute(source, available, remaining)
        for pid, watts in given.items():
            if watts <= 0:
                continue
            parties[pid].shared[source.id] = parties[pid].shared.get(source.id, 0.0) + watts
            remaining[pid] -= watts
            sources[source.id].delivered[pid] = watts
        sources[source.id].feed_in = available - sum(given.values())

    for pid, res in parties.items():
        res.grid = max(remaining[pid], 0.0)
        res.consumption = res.own_used + res.shared_total + res.grid

    root = next(m for m in topology.meters if m.parent_id is None)
    grid_power = flows[root.id]
    allocated = (
        sum(r.grid for r in parties.values())
        - sum(r.export for r in parties.values())
        - sum(
            sources[s.id].feed_in
            for s in topology.sources
            if s.ownership is Ownership.SHARED
        )
    )
    return Result(
        parties=parties,
        sources=sources,
        node_flow=flows,
        grid_power=grid_power,
        balance_error=allocated - grid_power,
    )
