/*
 * CommonWatt power flow in three tiers, shared by the dashboard card and the
 * panel's tree view.
 *
 * The grid connection sits on top and feeds the units from above; units
 * (and sub meters) sit in the middle in meter-tree order; the building's own
 * sources sit below and feed the units from underneath: shared sources in
 * the middle, private ones under their owner, a source's battery between the
 * source and its owner. Feed-in is the only flow that runs the other way, up
 * along the outer edge. Every box and lane gets a fixed position computed
 * here, so nothing has to be measured in the browser and parallel lines
 * cannot drift apart.
 */

export const CW_COLORS = { grid: "#8A9893", sh: "#1D9E75", own: "#BA7517" };

/** Default geometry in natural pixels; callers may override any of it. */
export const CW_GEOMETRY = {
  nw: 150, // unit and grid box width
  sw: 132, // source and battery box width
  gap: 48, // between units
  side: 44, // outer room for the feed-in lanes
  netH: 70, unitH: 82, srcH: 70,
  busGrid: 34, // grid bus below the grid box
  unitY: 150,
  busShared: 46, // first shared bus below the units
  srcGap: 112, // units bottom to the source row
  chain: 34, // between a battery and its source
  lane: 10, // between parallel buses
};

/** Power to stroke width. */
export const cwTier = (w) => (w < 1 ? 0 : w < 300 ? 3 : w < 1500 ? 5 : 8);

/** Rounded orthogonal path through the points. */
export function cwPath(pts, R = 12) {
  const p = pts.filter((q, i) => i === 0 || Math.abs(q[0] - pts[i - 1][0]) + Math.abs(q[1] - pts[i - 1][1]) > 0.5);
  if (p.length < 2) return "";
  const f = (v) => v.toFixed(1);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1];
    const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1);
    const r = Math.min(R, l1 / 2, l2 / 2);
    d += ` L${f(x1 - ((x1 - x0) / l1) * r)} ${f(y1 - ((y1 - y0) / l1) * r)}`
      + ` Q${f(x1)} ${f(y1)} ${f(x1 + ((x2 - x1) / l2) * r)} ${f(y1 + ((y2 - y1) / l2) * r)}`;
  }
  const last = p[p.length - 1];
  return `${d} L${f(last[0])} ${f(last[1])}`;
}

/** Places items with a wanted centre x on one row without overlap. */
export function cwSpread(items, width, minX, gap) {
  const sorted = [...items].sort((a, b) => a.want - b.want);
  let edge = minX;
  for (const it of sorted) {
    it.x = Math.max(it.want, edge + it.w / 2);
    edge = it.x + it.w / 2 + gap;
  }
  return Math.max(width, edge - gap);
}

const isRoot = (m) => !m.data.parent || m.data.parent === "__none__";
const EMPTY = { parties: {}, sources: {}, node_flow: {} };

/** The middle tier: every meter below the root, with its party if it has one. */
export function cwUnits(nodes) {
  const meters = nodes.filter((n) => n.type === "meter");
  const parties = nodes.filter((n) => n.type === "party");
  const out = [];
  const seen = new Set();
  const walk = (id) => {
    for (const m of meters.filter((x) => x.data.parent === id)) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      out.push({ meter: m, party: parties.find((x) => x.data.meter === m.id) || null });
      walk(m.id);
    }
  };
  const root = meters.find(isRoot);
  if (root) walk(root.id);
  return out;
}

/**
 * Positions of all boxes and the lanes between them.
 * Returns {W, H, net, root, units, boxes, lanes, labels, unitTop, g}.
 */
export function cwPlan(nodes, result, storage = {}, fmt = (w) => `${Math.round(w)} W`, geometry = {}) {
  const g = { ...CW_GEOMETRY, ...geometry };
  const r = result || EMPTY;
  const C = CW_COLORS;
  const root = nodes.find((n) => n.type === "meter" && isRoot(n)) || null;
  const units = cwUnits(nodes);
  const sources = nodes.filter((n) => n.type === "source");
  const shared = sources.filter((s) => s.data.ownership === "shared");
  const priv = sources.filter((s) => s.data.ownership !== "shared");
  const n = Math.max(1, units.length);
  let W = g.side * 2 + n * g.nw + (n - 1) * g.gap;
  const unitTop = g.unitY, unitBot = g.unitY + g.unitH;
  units.forEach((u, i) => { u.x = g.side + g.nw / 2 + i * (g.nw + g.gap); });
  const unitOf = (partyId) => units.find((u) => u.party && u.party.id === partyId);

  // bottom row: shared sources in the middle, private ones under their owner
  const srcTop = unitBot + g.srcGap;
  const items = [];
  shared.forEach((s, i) => items.push({ s, w: g.sw, want: W / 2 + (i - (shared.length - 1) / 2) * (g.sw + 24) }));
  for (const s of priv) {
    const u = unitOf(s.data.owner);
    items.push({ s, w: g.sw, own: u, bat: storage[s.id],
      want: u ? u.x + g.nw / 2 - g.sw / 2 + 8 : W - g.side - g.sw / 2 });
  }
  const right = cwSpread(items, W - g.side, g.side, 24);
  if (right > W - g.side) W = right + g.side;
  const net = { x: W / 2, top: 0, bot: g.netH };

  // entry points at the bottom of a unit: shared on the left, private on the right
  for (const u of units) {
    const mine = items.filter((it) => it.own === u);
    u.privX = mine.length ? Math.min(Math.max(mine[0].x, u.x + 18), u.x + g.nw / 2 - 16) : u.x;
    u.shX = mine.length ? u.x - 18 : u.x;
  }

  const boxes = [];
  const lanes = [];
  const labels = [];
  let bottom = srcTop + g.srcH;
  const busY = net.bot + g.busGrid;

  // grid -> units, from above
  for (const u of units) {
    const w = u.party ? r.parties[u.party.id]?.grid || 0 : Math.abs(r.node_flow[u.meter.id] || 0);
    const up = !u.party && (r.node_flow[u.meter.id] || 0) < 0;
    const pts = [[net.x, net.bot], [net.x, busY], [u.x, busY], [u.x, unitTop]];
    lanes.push({ pts: up ? pts.reverse() : pts, w, color: C.grid });
    if (w >= 1) labels.push({ x: u.x + 7, y: unitTop - 10, t: fmt(w), color: C.grid });
  }

  // shared sources -> units, from below
  shared.forEach((s, k) => {
    const it = items.find((x) => x.s === s);
    const levelY = unitBot + g.busShared + k * g.lane;
    for (const u of units) {
      if (!u.party) continue;
      const possible = s.data.rule === "proportional" || (s.data.shares?.[u.party.id] || 0) > 0;
      const w = r.parties[u.party.id]?.shared?.[s.id] || 0;
      if (!possible && w < 1) continue;
      lanes.push({ pts: [[it.x, srcTop], [it.x, levelY], [u.shX, levelY], [u.shX, unitBot]], w, color: C.sh });
      if (w >= 1) labels.push({ x: u.shX + 7, y: unitBot + 18, t: fmt(w), color: C.sh });
    }
    boxes.push({ kind: "src", s, x: it.x, top: srcTop, w: g.sw, h: g.srcH, value: r.sources[s.id]?.production ?? null });
  });

  // private chains: source (bottom) -> battery -> owner, from below
  priv.forEach((s, k) => {
    const it = items.find((x) => x.s === s);
    const prod = r.sources[s.id]?.production ?? 0;
    const bat = it.bat;
    const charge = bat && bat.power !== null ? bat.power : 0;
    let top = srcTop;
    let value = r.sources[s.id]?.production ?? null;
    if (bat) {
      boxes.push({ kind: "bat", s, bat, x: it.x, top: srcTop, w: g.sw, h: g.srcH });
      top = srcTop + g.srcH + g.chain;
      // what the source made before its battery: delivered plus charged
      const made = Math.max(0, prod + Math.max(0, charge));
      value = made;
      lanes.push({ pts: [[it.x, top], [it.x, srcTop + g.srcH]], w: made, color: C.own });
      if (made >= 1) labels.push({ x: it.x + 7, y: top - g.chain / 2 + 4, t: fmt(made), color: C.own });
    }
    boxes.push({ kind: "src", s, x: it.x, top, w: g.sw, h: g.srcH, value });
    bottom = Math.max(bottom, top + g.srcH);
    const u = it.own;
    if (u) {
      const levelY = unitBot + g.busShared - g.lane * (k + 1);
      const pts = Math.abs(it.x - u.privX) < 1
        ? [[it.x, srcTop], [it.x, unitBot]]
        : [[it.x, srcTop], [it.x, levelY], [u.privX, levelY], [u.privX, unitBot]];
      const w = Math.abs(prod);
      lanes.push({ pts: prod >= 0 ? pts : [...pts].reverse(), w, color: C.own });
      if (w >= 1) labels.push({ x: u.privX + 7, y: unitBot + 18, t: fmt(w), color: C.own });
    }
  });

  // feed-in: the only flow that leaves the order, along the outer edges
  const lowY = bottom + 18;
  const midNet = net.bot / 2;
  const midUnits = (unitTop + unitBot) / 2;
  shared.forEach((s, k) => {
    const it = items.find((x) => x.s === s);
    const w = r.sources[s.id]?.feed_in || 0;
    const x = 14 + k * g.lane, y = lowY + k * g.lane;
    lanes.push({ pts: [[it.x, srcTop + g.srcH], [it.x, y], [x, y], [x, midNet], [net.x - g.nw / 2, midNet]], w, color: C.sh });
    if (w >= 1) labels.push({ x: x + 14, y: midUnits, t: fmt(w), color: C.sh, rot: true });
  });
  const lastPriv = boxes.filter((b) => b.kind === "src" && b.s.data.ownership !== "shared").pop();
  if (lastPriv) {
    const w = units.reduce((a, u) => a + (u.party ? r.parties[u.party.id]?.export || 0 : 0), 0);
    const x = W - 14;
    lanes.push({ pts: [[lastPriv.x, lastPriv.top + g.srcH], [lastPriv.x, lowY], [x, lowY], [x, midNet], [net.x + g.nw / 2, midNet]], w, color: C.own });
    if (w >= 1) labels.push({ x: x - 6, y: midUnits, t: fmt(w), color: C.own, rot: true });
  }
  const H = lowY + Math.max(shared.length, 1) * g.lane + 6;
  return { W, H, net, root, units, boxes, lanes, labels, unitTop, g };
}

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** SVG markup for the lanes and their labels. */
export function cwFlowSvg(plan, fmt = (w) => `${Math.round(w)} W`) {
  const idle = 1.5;
  let rails = "", halos = "", bases = "", lights = "", text = "";
  const seen = new Set();
  for (const l of plan.lanes) {
    const d = cwPath(l.pts);
    if (!d) continue;
    const sw = cwTier(l.w);
    if (!sw) {
      if (seen.has(d)) continue;
      seen.add(d);
      rails += `<path class="mr" d="${d}" stroke-width="${idle}"/>`;
      continue;
    }
    const slow = l.w < 300 ? " slow" : "";
    halos += `<path class="mh" d="${d}" stroke-width="${sw + 4}"/>`;
    bases += `<path class="mb" d="${d}" stroke="${l.color}" stroke-width="${sw}"><title>${esc(fmt(l.w))}</title></path>`;
    lights += `<path class="ml${slow}" d="${d}" stroke="${l.color}" stroke-width="${sw}"/>`
      + `<path class="ml mc${slow}" d="${d}" stroke-width="${Math.max(1, sw / 3).toFixed(1)}"/>`;
  }
  for (const t of plan.labels) {
    const x = t.x.toFixed(1), y = t.y.toFixed(1);
    text += t.rot
      // feed-in runs upwards along the edge: label it the same way
      ? `<text class="lbl" x="${x}" y="${y}" fill="${t.color}" text-anchor="middle" transform="rotate(-90 ${x} ${y})">→ ${esc(t.t)}</text>`
      : `<text class="lbl" x="${x}" y="${y}" fill="${t.color}">${esc(t.t)}</text>`;
  }
  return `<svg class="links" width="${plan.W}" height="${plan.H}" viewBox="0 0 ${plan.W} ${plan.H}" aria-hidden="true">${rails}${halos}${bases}${lights}${text}</svg>`;
}

/** Styles for the lanes; ``halo`` is the colour behind the drawing. */
export const cwFlowCss = (halo) => `
.mr{fill:none;stroke:var(--cw-line,#DDE3E0);stroke-linecap:butt}
.mh{fill:none;stroke:${halo};stroke-linejoin:round;stroke-linecap:butt}
.mb{fill:none;stroke-opacity:.35;stroke-linejoin:round;stroke-linecap:butt}
.ml{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:28 260}
.mc{stroke:#fff;stroke-opacity:.75}
.lbl{font-size:11px;font-weight:600;paint-order:stroke;stroke:${halo};stroke-width:4px;stroke-linejoin:round}
@keyframes cwmetro{to{stroke-dashoffset:-288}}
@media (prefers-reduced-motion:no-preference){.ml{animation:cwmetro 1.6s linear infinite}.ml.slow{animation-duration:3.2s}}
@media (prefers-reduced-motion:reduce){.ml{display:none}.mb{stroke-opacity:.8}}
`;
