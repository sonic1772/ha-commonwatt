/*
 * CommonWatt power-flow lines in the style of a metro map, shared by the
 * panel and the dashboard card.
 *
 * Every possible flow of the meter tree is a lane: grid import, feed-in of
 * each shared source, surplus of private sources, and a direct route from
 * every shared source to each unit it can supply. Lanes keep their place
 * whether or not power flows, so nothing jumps around: idle lanes are thin
 * rails, active lanes are coloured, sized by power, with a light pulse in
 * the direction of flow. Lanes that share a way run side by side with
 * rounded corners.
 */

export const CW_COLORS = { grid: "#8A9893", sh: "#1D9E75", own: "#BA7517" };

const byType = (nodes, t) => nodes.filter((n) => n.type === t);
const isRoot = (m) => !m.data.parent || m.data.parent === "__none__";

/** All lanes of a tree with their current power (0 = idle). */
export function cwLanes(nodes, result, C = CW_COLORS) {
  const lanes = [];
  const meters = byType(nodes, "meter");
  const parties = byType(nodes, "party");
  const sources = byType(nodes, "source");
  const partyOf = (meterId) => parties.find((p) => p.data.meter === meterId);
  const privateOf = (partyId) =>
    sources.filter((s) => s.data.ownership !== "shared" && s.data.owner === partyId);
  const shared = sources.filter((s) => s.data.ownership === "shared");
  const res = result || null;

  const root = meters.find(isRoot);
  if (root) {
    const g = res ? res.node_flow[root.id] ?? 0 : 0;
    lanes.push({ key: "net:grid", a: "__net__", b: root.id, color: C.grid, w: Math.max(g, 0), up: false, order: 0 });
    shared.forEach((s, i) =>
      lanes.push({ key: `net:${s.id}`, a: "__net__", b: root.id, color: C.sh, w: res?.sources[s.id]?.feed_in || 0, up: true, order: 1 + i }));
    if (sources.some((s) => s.data.ownership !== "shared")) {
      const own = res ? parties.reduce((a, p) => a + (res.parties[p.id]?.export || 0), 0) : 0;
      lanes.push({ key: "net:own", a: "__net__", b: root.id, color: C.own, w: own, up: true, order: 90 });
    }
  }

  for (const m of meters) {
    if (isRoot(m)) continue;
    const party = partyOf(m.id);
    const pr = party && res ? res.parties[party.id] : null;
    if (party) {
      lanes.push({ key: `e:${m.id}:grid`, a: m.data.parent, b: m.id, color: C.grid, w: pr ? pr.grid : 0, up: false, order: 0 });
      if (privateOf(party.id).length) {
        lanes.push({ key: `e:${m.id}:own`, a: m.data.parent, b: m.id, color: C.own, w: pr ? pr.export : 0, up: true, order: 90 });
      }
    } else {
      const f = res ? res.node_flow[m.id] || 0 : 0;
      lanes.push({ key: `e:${m.id}`, a: m.data.parent, b: m.id, color: C.grid, w: Math.abs(f), up: f < 0, order: 0 });
    }
  }

  for (const s of sources) {
    const sr = res?.sources[s.id];
    if (s.data.ownership === "shared") {
      lanes.push({ key: `s:${s.id}`, a: s.data.meter, b: s.id, color: C.sh, w: sr ? sr.feed_in : 0, up: true, order: 1 });
      for (const p of parties) {
        const possible = s.data.rule === "proportional" || (s.data.shares?.[p.id] || 0) > 0;
        const w = res?.parties[p.id]?.shared?.[s.id] || 0;
        if (!possible && w < 1) continue;
        lanes.push({ key: `r:${s.id}:${p.id}`, route: true, a: s.id, b: p.data.meter, via: s.data.meter, color: C.sh, w, up: false, order: 1 });
      }
    } else {
      const prod = sr ? sr.production : 0;
      lanes.push({ key: `s:${s.id}`, a: s.data.meter, b: s.id, color: C.own, w: Math.abs(prod), up: prod >= 0, order: 90 });
    }
  }
  return lanes;
}

const tier = (w) => (w < 1 ? 0 : w < 300 ? 3 : w < 1500 ? 5 : 8);

/** Rounded orthogonal path through the points. */
function roundPath(pts, R = 14) {
  const p = pts.filter((q, i) => i === 0 || Math.abs(q[0] - pts[i - 1][0]) + Math.abs(q[1] - pts[i - 1][1]) > 0.5);
  if (p.length < 2) return "";
  const f = (v) => v.toFixed(1);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1];
    const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1);
    const r = Math.min(R, l1 / 2, l2 / 2);
    const ax = x1 - ((x1 - x0) / l1) * r, ay = y1 - ((y1 - y0) / l1) * r;
    const bx = x1 + ((x2 - x1) / l2) * r, by = y1 + ((y2 - y1) / l2) * r;
    d += ` L${f(ax)} ${f(ay)} Q${f(x1)} ${f(y1)} ${f(bx)} ${f(by)}`;
  }
  const last = p[p.length - 1];
  return `${d} L${f(last[0])} ${f(last[1])}`;
}

/**
 * SVG markup for the lanes. ``box(id)`` returns {x, w, top, bottom} of a
 * card (or "__net__" for the grid label) in SVG coordinates.
 */
export function cwMetroSvg(lanes, box, fmt = (w) => `${Math.round(w)} W`, opts = {}) {
  const gapLane = opts.gap ?? 3;
  const idle = 1.5;
  const L = lanes
    .map((l) => ({ ...l, A: box(l.a), B: box(l.b), V: l.via ? box(l.via) : null, sw: tier(l.w) }))
    .filter((l) => l.A && l.B && (!l.route || l.V));

  // the parent whose gap a lane crosses horizontally
  for (const l of L) {
    l.hub = l.route ? l.via : l.a;
    l.H = l.route ? l.V : l.A;
    // start end (upper) and end (lower): routes start at the source's top
    l.sx = l.A.x; l.ex = l.B.x;
    l.sy = l.route ? l.A.top : l.A.bottom + (l.a === "__net__" ? 4 : 0);
    l.ey = l.B.top;
  }

  // bus levels per hub: longest horizontal span on top
  const hubs = {};
  for (const l of L) (hubs[l.hub] = hubs[l.hub] || []).push(l);
  for (const list of Object.values(hubs)) {
    list.sort((p, q) => Math.abs(q.ex - q.sx) - Math.abs(p.ex - p.sx) || p.order - q.order || (p.key < q.key ? -1 : 1));
    const H = list[0].H;
    const lower = Math.min(...list.map((l) => l.ey));
    const room = Math.max(10, lower - H.bottom - 20);
    const step = Math.min(10, room / Math.max(1, list.length));
    const mid = H.bottom + (lower - H.bottom) / 2;
    list.forEach((l, i) => { l.level = i; l.y = mid + (i - (list.length - 1) / 2) * step; });
  }

  // spread lanes at each end so they do not cross: lanes leaving to the
  // left sit left, highest level outermost; lanes leaving to the right sit
  // right, highest level outermost
  const ends = {};
  const addEnd = (k, l, role) => {
    const own = role === "s" ? l.sx : l.ex;
    const other = role === "s" ? l.ex : l.sx;
    (ends[k] = ends[k] || []).push({ l, role, dir: Math.sign(Math.round(other - own)) });
  };
  for (const l of L) {
    // a card's top holds the lanes arriving from above and the routes that
    // leave a shared source; a card's bottom holds the lanes to its children
    addEnd(l.route ? `${l.a}|t` : `${l.a}|b`, l, "s");
    addEnd(`${l.b}|t`, l, "e");
  }
  for (const [k, list] of Object.entries(ends)) {
    const bx = box(k.slice(0, k.lastIndexOf("|")));
    const rank = (e) => (e.dir < 0 ? -1000 + (100 - e.l.level) : e.dir > 0 ? 1000 + e.l.level : e.l.order);
    list.sort((p, q) => rank(p) - rank(q) || (p.l.key < q.l.key ? -1 : 1));
    const widths = list.map((e) => Math.max(e.l.sw, idle));
    const total = widths.reduce((a, w) => a + w, 0) + gapLane * (list.length - 1);
    const maxSpan = bx.w * 0.8;
    const squeeze = total > maxSpan ? maxSpan / total : 1;
    let x = bx.x - (total * squeeze) / 2;
    list.forEach((e, i) => {
      const c = x + (widths[i] * squeeze) / 2;
      x += (widths[i] + gapLane) * squeeze;
      if (e.role === "s") e.l.sx = c; else e.l.ex = c;
    });
  }

  // one thin rail per connection, only where nothing flows on it
  const group = (l) => (l.route ? l.key : `${l.a}>${l.b}`);
  const busy = new Set(L.filter((l) => l.sw).map(group));
  const railed = new Set();
  let rails = "", halos = "", bases = "", lights = "";
  for (const l of L) {
    if (!l.sw) {
      const g = group(l);
      if (busy.has(g) || railed.has(g)) continue;
      railed.add(g);
    }
    let pts = Math.abs(l.sx - l.ex) < 1
      ? [[l.sx, l.sy], [l.ex, l.ey]]
      : [[l.sx, l.sy], [l.sx, l.y], [l.ex, l.y], [l.ex, l.ey]];
    if (l.up) pts = pts.slice().reverse();
    const d = roundPath(pts);
    if (!d) continue;
    if (!l.sw) {
      rails += `<path class="mr" d="${d}" stroke-width="${idle}"/>`;
      continue;
    }
    const slow = l.w < 300 ? " slow" : "";
    halos += `<path class="mh" d="${d}" stroke-width="${l.sw + 4}"/>`;
    bases += `<path class="mb" d="${d}" stroke="${l.color}" stroke-width="${l.sw}"><title>${fmt(l.w)}</title></path>`;
    lights += `<path class="ml${slow}" d="${d}" stroke="${l.color}" stroke-width="${l.sw}"/>`
      + `<path class="ml mc${slow}" d="${d}" stroke-width="${Math.max(1, l.sw / 3).toFixed(1)}"/>`;
  }
  return rails + halos + bases + lights;
}

/** Styles for the lanes; ``halo`` is the colour behind the tree. */
export const cwMetroCss = (halo) => `
.mr{fill:none;stroke:var(--cw-line,#DDE3E0);stroke-linecap:butt}
.mh{fill:none;stroke:${halo};stroke-linejoin:round;stroke-linecap:butt}
.mb{fill:none;stroke-opacity:.35;stroke-linejoin:round;stroke-linecap:butt}
.ml{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:28 260}
.mc{stroke:#fff;stroke-opacity:.75}
@keyframes cwmetro{to{stroke-dashoffset:-288}}
@media (prefers-reduced-motion:no-preference){.ml{animation:cwmetro 1.6s linear infinite}.ml.slow{animation-duration:3.2s}}
@media (prefers-reduced-motion:reduce){.ml{display:none}.mb{stroke-opacity:.8}}
`;
