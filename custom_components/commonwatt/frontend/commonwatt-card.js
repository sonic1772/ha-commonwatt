/*
 * CommonWatt card for dashboards: the meter tree with live values and
 * curved power-flow strands, read-only, like the tree in the CommonWatt panel.
 *
 *   type: custom:commonwatt-flow-card
 *   entry_id: <optional, first building if left out>
 *   title: <optional>
 */

// Material Design Icons (Apache 2.0), https://pictogrammers.com
const CW_ICONS = {
 "grid": "M8.28,5.45L6.5,4.55L7.76,2H16.23L17.5,4.55L15.72,5.44L15,4H9L8.28,5.45M18.62,8H14.09L13.3,5H10.7L9.91,8H5.38L4.1,10.55L5.89,11.44L6.62,10H17.38L18.1,11.45L19.89,10.56L18.62,8M17.77,22H15.7L15.46,21.1L12,15.9L8.53,21.1L8.3,22H6.23L9.12,11H11.19L10.83,12.35L12,14.1L13.16,12.35L12.81,11H14.88L17.77,22M11.4,15L10.5,13.65L9.32,18.13L11.4,15M14.68,18.12L13.5,13.64L12.6,15L14.68,18.12Z",
 "meter": "M21 11C21 6.03 16.97 2 12 2S3 6.03 3 11C3 14.92 5.5 18.24 9 19.5V22H11V19.94C11.33 20 11.66 20 12 20S12.67 20 13 19.94V22H15V19.5C18.5 18.24 21 14.92 21 11M12 18C8.14 18 5 14.86 5 11S8.14 4 12 4 19 7.14 19 11 15.86 18 12 18M8 7H16V9H8V7M12.75 10L9.75 13L11 14.25L9.75 15.5L11.25 17L14.25 14L13 12.75L14.25 11.5L12.75 10Z",
 "unit": "M12 5.69L17 10.19V18H15V12H9V18H7V10.19L12 5.69M12 3L2 12H5V20H11V14H13V20H19V12H22",
 "rest": "M19.31 18.9C19.75 18.21 20 17.38 20 16.5C20 14 18 12 15.5 12S11 14 11 16.5 13 21 15.5 21C16.37 21 17.19 20.75 17.88 20.32L21 23.39L22.39 22L19.31 18.9M15.5 19C14.12 19 13 17.88 13 16.5S14.12 14 15.5 14 18 15.12 18 16.5 16.88 19 15.5 19M5 20V12H2L12 3L22 12H20.18C19.33 11.11 18.23 10.47 17 10.18L12 5.69L7 10.19V18H9.18C9.35 18.72 9.64 19.39 10.03 20H5Z",
 "pv": "M20 12H4L2 22H22L20 12M18.36 14L18.76 16H13V14H18.36M11 14V16H5.24L5.64 14H11M4.84 18H11V20H4.44L4.84 18M13 20V18H19.16L19.56 20H13M11 8H13V11H11V8M15.76 7.21L17.18 5.79L19.3 7.91L17.89 9.33L15.76 7.21M4.71 7.91L6.83 5.79L8.24 7.21L6.12 9.33L4.71 7.91M3 2H6V4H3V2M18 2H21V4H18V2M12 7C14.76 7 17 4.76 17 2H15C15 3.65 13.65 5 12 5S9 3.65 9 2H7C7 4.76 9.24 7 12 7Z",
 "battery": "M15 9H16V7.5H20V9H21C21.55 9 22 9.45 22 10V21C22 21.55 21.55 22 21 22H15C14.45 22 14 21.55 14 21V10C14 9.45 14.45 9 15 9M16 11V14H20V11H16M12 5.69L7 10.19V18H12V20H5V12H2L12 3L14.78 5.5H14V7.17L13.76 7.27L12 5.69Z",
 "other": "M11 9.47V11H14.76L13 14.53V13H9.24L11 9.47M13 1L6 15H11V23L18 9H13V1Z",
 "house": "M5 20V12H2L12 3L22 12H19V20H5M12 5.69L7 10.19V18H17V10.19L12 5.69M11.5 18V14H9L12.5 7V11H15L11.5 18Z"
};

const CARD_TEXT = {
  de: { grid: "Netz", import: "Bezug", export: "Einspeisung", noData: "Keine Live-Werte", charging: "lädt",
        shared: "gemeinsam", private: "privat", computed: "berechnet", own: "eigen", pv: "PV", feedIn: "Einspeisung",
        balanceOk: "Bilanz geht auf", balanceOff: "Bilanz weicht ab", missing: "keine Daten" },
  en: { grid: "Grid", import: "import", export: "export", noData: "No live values", charging: "charging",
        shared: "shared", private: "private", computed: "calculated", own: "own", pv: "PV", feedIn: "Fed in",
        balanceOk: "Balance adds up", balanceOff: "Balance is off", missing: "no data" },
};

const cwEsc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const cwW = (v) => {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  const a = Math.abs(v);
  return a >= 1000 ? `${(v / 1000).toFixed(2).replace(".", ",")} kW` : `${Math.round(v)} W`;
};

const cwIcon = (name) =>
  `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${CW_ICONS[name] || CW_ICONS.other}"/></svg>`;

const COL = { grid: "#8A9893", sh: "#1D9E75", own: "#BA7517" };

const CARD_STYLE = `
:host{display:block}
ha-card{display:block;padding:14px 12px 12px;overflow:hidden}
.head{display:flex;justify-content:space-between;align-items:baseline;margin:0 4px 6px}
.head h2{margin:0;font-size:17px;font-weight:500;color:var(--primary-text-color,#1b2421)}
.live{font-size:12px;color:var(--secondary-text-color,#5b6b66)}
.fit{position:relative;width:100%}
.wrap{position:absolute;left:0;top:0;transform-origin:0 0;padding:0 6px}
.links{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}
.net{position:relative;z-index:1;height:56px;display:flex;justify-content:center;align-items:flex-start;font-size:12px;color:var(--secondary-text-color,#5b6b66)}
.tree{display:flex;justify-content:center;position:relative;z-index:1}
.tree ul{display:flex;justify-content:center;gap:14px;padding:60px 0 0;margin:0}
.tree>ul{padding-top:0}
.tree li{list-style:none;display:flex;flex-direction:column;align-items:center}
.n{width:128px;box-sizing:border-box;padding:8px 9px;border-radius:10px;border:1px solid var(--divider-color,#dde3e0);background:var(--card-background-color,#fff);color:var(--primary-text-color,#1b2421);position:relative}
.n.grid{border-width:2px}
.n.rest{border-style:dashed}
.n.sh{background:color-mix(in srgb,#1D9E75 14%,var(--card-background-color,#fff));border-color:#0F6E56}
.n.own{background:color-mix(in srgb,#EF9F27 16%,var(--card-background-color,#fff));border-color:#BA7517}
.n.bad{border-color:#C62828}
.nm{display:flex;align-items:center;gap:5px;font-size:12px;font-weight:500;min-width:0}
.nm span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ic{width:16px;height:16px;flex:none;fill:var(--secondary-text-color,#5b6b66)}
.grid .ic{fill:var(--primary-text-color,#1b2421)}
.unit .ic{fill:#534AB7}
.sh .ic{fill:#0F6E56}
.own .ic{fill:#BA7517}
.v{font-size:17px;font-weight:600;margin-top:2px}
.bad .v{color:#C62828;font-size:13px}
.s{font-size:10.5px;color:var(--secondary-text-color,#5b6b66);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bar{display:flex;height:4px;border-radius:2px;overflow:hidden;margin-top:5px;background:var(--divider-color,#dde3e0)}
.bar i{display:block}
.lk-base{fill:none;stroke:var(--divider-color,#dde3e0);stroke-width:1.5}
.lk-strand{fill:none;stroke-linecap:butt;stroke-opacity:.38}
.lk{fill:none;stroke-linecap:butt;stroke-dasharray:6 20;stroke-opacity:.95}
@keyframes cwlk{to{stroke-dashoffset:-52}}
@media (prefers-reduced-motion:no-preference){.lk{animation:cwlk 1.1s linear infinite}}
.foot{display:flex;justify-content:center;margin-top:8px}
.chip{font-size:11.5px;padding:3px 10px;border-radius:99px;background:color-mix(in srgb,#1D9E75 14%,transparent);color:var(--primary-text-color,#1b2421)}
.chip.warn{background:color-mix(in srgb,#C62828 14%,transparent);color:#C62828}
.muted{color:var(--secondary-text-color,#5b6b66);font-size:13px;padding:4px}
`;

class CommonWattFlowCard extends HTMLElement {
  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = config || {};
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 6 };
  }

  get T() {
    const lang = (this._hass?.locale?.language || this._hass?.language || "en").slice(0, 2);
    return CARD_TEXT[lang] || CARD_TEXT.en;
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._start();
  }

  connectedCallback() {
    if (this._hass && !this._unsub && this._entryId) this._subscribe();
  }

  disconnectedCallback() {
    if (this._unsub) {
      this._unsub();
      this._unsub = null;
    }
    this._ro?.disconnect();
  }

  async _start() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    try {
      const list = await this._hass.callWS({ type: "commonwatt/list" });
      const b = list.find((x) => x.entry_id === this._config.entry_id) || list[0];
      if (!b) return this._message("CommonWatt: no building");
      this._entryId = b.entry_id;
      this._data = b;
      this._render();
      await this._subscribe();
    } catch (e) {
      this._message(`CommonWatt: ${e.message || e}`);
    }
  }

  async _subscribe() {
    this._unsub = await this._hass.connection.subscribeMessage(
      (msg) => {
        this._data = msg;
        this._render();
      },
      { type: "commonwatt/subscribe", entry_id: this._entryId }
    );
  }

  _message(text) {
    this.shadowRoot.innerHTML = `<style>${CARD_STYLE}</style><ha-card><div class="muted">${cwEsc(text)}</div></ha-card>`;
  }

  // ---------- model ----------
  get _nodes() {
    return this._data?.nodes || [];
  }
  _byType(t) {
    return this._nodes.filter((n) => n.type === t);
  }
  _root() {
    return this._nodes.find((n) => n.type === "meter" && (!n.data.parent || n.data.parent === "__none__"));
  }
  _kids(id) {
    return this._nodes.filter((n) => n.type === "meter" && n.data.parent === id);
  }
  _party(meterId) {
    return this._nodes.find((n) => n.type === "party" && n.data.meter === meterId);
  }
  _sources(meterId) {
    return this._nodes.filter((n) => n.type === "source" && n.data.meter === meterId);
  }
  _missing(entity) {
    return !!entity && (this._data?.live?.missing || []).includes(entity);
  }

  // ---------- rendering ----------
  _meterHTML(m) {
    const T = this.T;
    const r = this._data.live.result;
    const party = this._party(m.id);
    const isRoot = m.data.kind === "grid";
    const isRest = m.data.kind === "virtual";
    const bad = this._missing(m.data.power_entity);
    const flow = r ? r.node_flow[m.id] : undefined;
    let body;
    if (isRoot) {
      body = `<div class="nm">${cwIcon("grid")}<span>${cwEsc(m.title)}</span></div>
        <div class="v">${cwW(flow === undefined ? null : Math.abs(flow))}</div>
        <div class="s">${cwEsc(flow === undefined ? "" : flow >= 0 ? T.import : T.export)}</div>`;
    } else {
      const pr = party ? r?.parties[party.id] : null;
      let bar = "";
      let sub = isRest ? T.computed : "";
      if (pr && pr.consumption > 0) {
        const pct = (v) => Math.max(0, (v / pr.consumption) * 100);
        bar = `<div class="bar"><i style="width:${pct(pr.own_used)}%;background:${COL.own}"></i><i style="width:${pct(pr.shared_total)}%;background:${COL.sh}"></i><i style="width:${pct(pr.grid)}%;background:${COL.grid}"></i></div>`;
        const parts = [];
        if (pr.own_used >= 1) parts.push(`${T.own} ${Math.round(pct(pr.own_used))} %`);
        if (pr.shared_total >= 1) parts.push(`${T.pv} ${Math.round(pct(pr.shared_total))} %`);
        if (pr.grid >= 1) parts.push(`${T.grid} ${Math.round(pct(pr.grid))} %`);
        sub = parts.join(" · ");
      }
      const ic = party ? (isRest ? "rest" : "unit") : "meter";
      body = `<div class="nm ${party ? "unit" : ""}">${cwIcon(ic)}<span>${cwEsc(party ? party.title : m.title)}</span></div>
        <div class="v">${bad ? cwEsc(T.missing) : cwW(pr ? pr.consumption : flow)}</div>
        <div class="s">${cwEsc(sub)}</div>${bar}`;
    }
    const cls = `n${isRoot ? " grid" : ""}${isRest ? " rest" : ""}${party ? " unit" : ""}${bad ? " bad" : ""}`;
    const kids = [...this._kids(m.id).map((k) => this._meterHTML(k)), ...this._sources(m.id).map((s) => this._sourceHTML(s))];
    return `<li><div class="${cls}" data-id="${cwEsc(m.id)}">${body}</div>${kids.length ? `<ul>${kids.join("")}</ul>` : ""}</li>`;
  }

  _sourceHTML(src) {
    const T = this.T;
    const sr = this._data.live.result?.sources[src.id];
    const shared = src.data.ownership === "shared";
    const bad = this._missing(src.data.power_entity);
    const prod = sr ? sr.production : null;
    let sub = shared ? T.shared : T.private;
    if (sr && sr.feed_in >= 1) sub += ` · ${T.feedIn} ${cwW(sr.feed_in)}`;
    if (prod !== null && prod < -1) sub += ` · ${T.charging}`;
    return `<li><div class="n ${shared ? "sh" : "own"}${bad ? " bad" : ""}" data-id="${cwEsc(src.id)}">
      <div class="nm">${cwIcon(src.data.source_kind || "pv")}<span>${cwEsc(src.title)}</span></div>
      <div class="v">${bad ? cwEsc(T.missing) : cwW(prod)}</div><div class="s">${cwEsc(sub)}</div></div></li>`;
  }

  _render() {
    const d = this._data;
    const T = this.T;
    const root = this._root();
    const title = cwEsc(this._config.title || d?.title || "CommonWatt");
    if (!d?.live?.result || !root) {
      this.shadowRoot.innerHTML = `<style>${CARD_STYLE}</style><ha-card><div class="head"><h2>${title}</h2></div><div class="muted">${cwEsc(T.noData)}</div></ha-card>`;
      return;
    }
    const r = d.live.result;
    const g = r.node_flow[root.id];
    const ok = Math.abs(r.balance_error) < 20;
    const netLabel = `${T.grid} · ${cwW(Math.abs(g))} ${g >= 0 ? T.import : T.export}`;
    this.shadowRoot.innerHTML = `<style>${CARD_STYLE}</style><ha-card>
      <div class="head"><h2>${title}</h2><span class="live">live</span></div>
      <div class="fit"><div class="wrap"><svg class="links" aria-hidden="true"></svg>
        <div class="net"><span id="net">${cwEsc(netLabel)}</span></div>
        <div class="tree"><ul>${this._meterHTML(root)}</ul></div></div></div>
      <div class="foot"><span class="chip ${ok ? "" : "warn"}">${cwEsc(ok ? T.balanceOk : T.balanceOff)}</span></div></ha-card>`;
    requestAnimationFrame(() => this._layout());
    if (!this._ro) this._ro = new ResizeObserver(() => this._layout());
    this._ro.disconnect();
    this._ro.observe(this.shadowRoot.querySelector("ha-card") || this);
  }

  _layout() {
    const fit = this.shadowRoot.querySelector(".fit");
    const wrap = this.shadowRoot.querySelector(".wrap");
    if (!fit || !wrap) return;
    wrap.style.transform = "none";
    const natural = wrap.scrollWidth;
    const avail = fit.clientWidth || natural;
    const scale = Math.min(1, avail / natural);
    wrap.style.left = `${Math.max(0, (avail - natural * scale) / 2)}px`;
    this._drawLinks(wrap);
    wrap.style.transform = `scale(${scale})`;
    fit.style.height = `${wrap.scrollHeight * scale}px`;
  }

  _edges() {
    const r = this._data.live.result;
    const edges = [];
    for (const m of this._byType("meter")) {
      if (!m.data.parent || m.data.parent === "__none__") continue;
      const party = this._party(m.id);
      const comps = [];
      const pr = party ? r.parties[party.id] : null;
      if (pr) {
        if (pr.grid >= 1) comps.push([COL.grid, pr.grid, "down"]);
        if (pr.export >= 1) comps.push([COL.own, pr.export, "up"]);
      } else {
        const f = r.node_flow[m.id] || 0;
        if (Math.abs(f) >= 1) comps.push([COL.grid, Math.abs(f), f >= 0 ? "down" : "up"]);
      }
      edges.push([m.id, m.data.parent, comps]);
    }
    const routes = [];
    for (const s of this._byType("source")) {
      const sr = r.sources[s.id];
      const comps = [];
      if (sr && s.data.ownership === "shared") {
        if (sr.feed_in >= 1) comps.push([COL.sh, sr.feed_in, "up"]);
        for (const p of this._byType("party")) {
          const w = r.parties[p.id]?.shared?.[s.id] || 0;
          if (w >= 1) routes.push({ from: s.id, to: p.data.meter, via: s.data.meter, w });
        }
      } else if (sr && Math.abs(sr.production) >= 1) {
        comps.push([COL.own, Math.abs(sr.production), sr.production >= 0 ? "up" : "down"]);
      }
      edges.push([s.id, s.data.meter, comps]);
    }
    const root = this._root();
    const g = r.node_flow[root.id];
    edges.push([root.id, "__net__", Math.abs(g) >= 1 ? [[g >= 0 ? COL.grid : COL.sh, Math.abs(g), g >= 0 ? "down" : "up"]] : []]);
    return { edges, routes };
  }

  _drawLinks(wrap) {
    const svg = wrap.querySelector(".links");
    const wb = wrap.getBoundingClientRect();
    svg.setAttribute("width", wrap.scrollWidth);
    svg.setAttribute("height", wrap.scrollHeight);
    const box = (id) => {
      const el = id === "__net__" ? wrap.querySelector("#net") : wrap.querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.left - wb.left + b.width / 2, w: b.width, top: b.top - wb.top, bottom: b.bottom - wb.top };
    };
    const width = (w) => Math.min(12, 2 + w / 140);
    const { edges, routes } = this._edges();
    const list = edges.map(([cid, pid, comps]) => ({ c: box(cid), p: box(pid), pid, comps })).filter((e) => e.c && e.p);
    const byParent = {};
    for (const e of list) (byParent[e.pid] = byParent[e.pid] || []).push(e);
    for (const l of Object.values(byParent)) {
      l.sort((a, b) => a.c.x - b.c.x);
      const span = Math.min(l[0].p.w * 0.7, 34 * l.length);
      l.forEach((e, i) => { e.px = l.length === 1 ? e.p.x : e.p.x - span / 2 + (span * i) / (l.length - 1); });
    }
    let base = "", strands = "", flows = "";
    const pulse = (sw) => Math.max(1.5, Math.min(5, sw * 0.5)).toFixed(1);
    for (const e of list) {
      const x1 = e.px, y1 = e.p.bottom + (e.pid === "__net__" ? 4 : 0), x2 = e.c.x, y2 = e.c.top;
      const dy = Math.max(24, (y2 - y1) * 0.6);
      const curve = (o, rev) => {
        const a = [x1 + o, y1], b = [x2 + o, y2];
        const [s, t] = rev ? [b, a] : [a, b];
        const k = rev ? -dy : dy;
        return `M${s[0].toFixed(1)} ${s[1].toFixed(1)} C${s[0].toFixed(1)} ${(s[1] + k).toFixed(1)},${t[0].toFixed(1)} ${(t[1] - k).toFixed(1)},${t[0].toFixed(1)} ${t[1].toFixed(1)}`;
      };
      base += `<path class="lk-base" d="${curve(0, false)}"/>`;
      const total = e.comps.reduce((a, [, w]) => a + width(w) + 2, -2);
      let off = -total / 2;
      for (const [color, w, dir] of e.comps) {
        const sw = width(w);
        const o = off + sw / 2;
        off += sw + 2;
        const d = curve(o, dir === "up");
        strands += `<path class="lk-strand" d="${d}" stroke="${color}" stroke-width="${sw.toFixed(1)}"><title>${cwW(w)}</title></path>`;
        flows += `<path class="lk" d="${d}" stroke="${color}" stroke-width="${pulse(sw)}"/>`;
      }
    }
    const rs = routes.map((r) => ({ ...r, a: box(r.from), b: box(r.to), v: box(r.via) })).filter((r) => r.a && r.b && r.v);
    rs.sort((r1, r2) => r2.b.x - r1.b.x);
    rs.forEach((r, i) => {
      const sw = width(r.w);
      const jy = r.v.bottom + 18 + i * (sw + 3);
      const sx = r.a.x + (i - (rs.length - 1) / 2) * (sw + 3);
      const ux = r.b.x + (r.b.x < r.a.x ? 1 : -1) * 14;
      const jx = (sx + ux) / 2;
      const d = `M${sx.toFixed(1)} ${r.a.top.toFixed(1)} C${sx.toFixed(1)} ${jy.toFixed(1)},${((sx + jx) / 2).toFixed(1)} ${jy.toFixed(1)},${jx.toFixed(1)} ${jy.toFixed(1)} C${((jx + ux) / 2).toFixed(1)} ${jy.toFixed(1)},${ux.toFixed(1)} ${jy.toFixed(1)},${ux.toFixed(1)} ${r.b.top.toFixed(1)}`;
      strands += `<path class="lk-strand" d="${d}" stroke="${COL.sh}" stroke-width="${sw.toFixed(1)}"><title>${cwW(r.w)}</title></path>`;
      flows += `<path class="lk" d="${d}" stroke="${COL.sh}" stroke-width="${pulse(sw)}"/>`;
    });
    svg.innerHTML = base + strands + flows;
  }
}

if (!customElements.get("commonwatt-flow-card")) {
  customElements.define("commonwatt-flow-card", CommonWattFlowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "commonwatt-flow-card",
    name: "CommonWatt",
    description: "Live meter tree of a CommonWatt building with power-flow strands.",
    preview: true,
  });
}
