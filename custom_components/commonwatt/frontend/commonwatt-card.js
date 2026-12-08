/*
 * CommonWatt card for dashboards: live power flow of a building in three
 * tiers. The grid sits on top and feeds the units from above; the units sit
 * in the middle; the building's own sources (and the battery of a private
 * source) sit below and feed the units from underneath. Only feed-in to the
 * grid leaves that order: it runs up along the outer edge. All lines are
 * orthogonal on fixed lanes, their width shows the power.
 *
 *   type: custom:commonwatt-flow-card
 *   entry_id: <optional, first building if left out>
 *   title: <optional>
 */

import { CW_COLORS as COL, cwPlan, cwFlowSvg, cwFlowCss } from "./commonwatt-flow.js";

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
        balanceOk: "Bilanz geht auf", balanceOff: "Bilanz weicht ab", missing: "keine Daten",
        battery: "Akku", discharging: "entlädt", idle: "ruht" },
  en: { grid: "Grid", import: "import", export: "export", noData: "No live values", charging: "charging",
        shared: "shared", private: "private", computed: "calculated", own: "own", pv: "PV", feedIn: "Fed in",
        balanceOk: "Balance adds up", balanceOff: "Balance is off", missing: "no data",
        battery: "Battery", discharging: "discharging", idle: "idle" },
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

const CARD_STYLE = `
:host{display:block}
ha-card{display:block;padding:14px 12px 12px;overflow:hidden}
.head{display:flex;justify-content:space-between;align-items:baseline;margin:0 4px 6px}
.head h2{margin:0;font-size:17px;font-weight:500;color:var(--primary-text-color,#1b2421)}
.live{font-size:12px;color:var(--secondary-text-color,#5b6b66)}
.fit{position:relative;width:100%;overflow:hidden}
.wrap{position:absolute;left:0;top:0;transform-origin:0 0}
.links{position:absolute;left:0;top:0;overflow:visible}
.n{position:absolute;box-sizing:border-box;padding:6px 10px;line-height:1.2;border-radius:10px;border:1px solid var(--divider-color,#dde3e0);background:var(--card-background-color,#fff);color:var(--primary-text-color,#1b2421);display:flex;flex-direction:column;justify-content:center;z-index:1}
.n.grid{border:2px solid var(--primary-text-color,#1b2421)}
.n.rest{border-style:dashed}
.n.sh{background:color-mix(in srgb,#1D9E75 14%,var(--card-background-color,#fff));border-color:#0F6E56}
.n.own{background:color-mix(in srgb,#EF9F27 16%,var(--card-background-color,#fff));border-color:#BA7517}
.n.bad{border-color:#C62828}
.nm{display:flex;align-items:center;gap:5px;font-size:12px;line-height:16px;font-weight:500;min-width:0;flex:none}
.nm span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ic{width:16px;height:16px;flex:none;fill:var(--secondary-text-color,#5b6b66)}
.grid .ic{fill:var(--primary-text-color,#1b2421)}
.unit .ic{fill:#534AB7}
.sh .ic{fill:#0F6E56}
.own .ic{fill:#BA7517}
.v{font-size:17px;line-height:20px;font-weight:600;margin-top:2px;white-space:nowrap;flex:none}
.bad .v{color:#C62828;font-size:13px}
.s{font-size:10.5px;line-height:14px;min-height:14px;color:var(--secondary-text-color,#5b6b66);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:none}
.bar{display:flex;flex:none;height:4px;border-radius:2px;overflow:hidden;margin-top:5px;background:var(--divider-color,#dde3e0)}
.bar i{display:block}
${cwFlowCss("var(--ha-card-background,var(--card-background-color,#fff))")}
.foot{display:flex;justify-content:center;margin-top:8px}
.foot:empty{display:none}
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
    return 7;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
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
    if (this._ro && this._fit) this._ro.observe(this._fit);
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
    this._shell = null;
    this.shadowRoot.innerHTML = `<style>${CARD_STYLE}</style><ha-card><div class="muted">${cwEsc(text)}</div></ha-card>`;
  }

  get _nodes() {
    return this._data?.nodes || [];
  }
  _missing(entity) {
    return !!entity && (this._data?.live?.missing || []).includes(entity);
  }

  // ---------- boxes ----------
  _box(cls, b, inner, id) {
    return `<div class="n ${cls}" style="left:${b.x - b.w / 2}px;top:${b.top}px;width:${b.w}px;height:${b.h}px"${id ? ` data-id="${cwEsc(id)}"` : ""}>${inner}</div>`;
  }

  _netHTML(plan) {
    const T = this.T;
    const g = this._data.live.result.node_flow[plan.root.id];
    const inner = `<div class="nm">${cwIcon("grid")}<span>${cwEsc(T.grid)}</span></div>
      <div class="v">${cwW(g === undefined ? null : Math.abs(g))}</div>
      <div class="s">${cwEsc(g === undefined ? "" : g >= 0 ? T.import : T.export)}</div>`;
    return this._box("grid", { x: plan.net.x, top: 0, w: plan.g.nw, h: plan.g.netH }, inner, plan.root.id);
  }

  _unitHTML(u, plan) {
    const T = this.T;
    const r = this._data.live.result;
    const pr = u.party ? r.parties[u.party.id] : null;
    const isRest = u.meter.data.kind === "virtual";
    const bad = this._missing(u.meter.data.power_entity);
    let bar = "";
    let sub = isRest ? T.computed : "";
    if (pr && pr.consumption > 0) {
      const pct = (v) => Math.max(0, (v / pr.consumption) * 100);
      bar = `<div class="bar"><i style="width:${pct(pr.own_used)}%;background:${COL.own}"></i><i style="width:${pct(pr.shared_total)}%;background:${COL.sh}"></i><i style="width:${pct(pr.grid)}%;background:${COL.grid}"></i></div>`;
      const parts = [];
      if (pr.shared_total >= 1) parts.push(`${T.pv} ${Math.round(pct(pr.shared_total))} %`);
      if (pr.own_used >= 1) parts.push(`${T.own} ${Math.round(pct(pr.own_used))} %`);
      if (pr.grid >= 1) parts.push(`${T.grid} ${Math.round(pct(pr.grid))} %`);
      sub = parts.join(" · ");
    }
    const value = pr ? pr.consumption : r.node_flow[u.meter.id] ?? null;
    const ic = u.party ? (isRest ? "rest" : "unit") : "meter";
    const inner = `<div class="nm${u.party ? " unit" : ""}">${cwIcon(ic)}<span>${cwEsc(u.party ? u.party.title : u.meter.title)}</span></div>
      <div class="v">${bad ? cwEsc(T.missing) : cwW(value)}</div>
      <div class="s">${cwEsc(sub)}</div>${bar}`;
    return this._box(`${u.party ? "unit" : ""}${isRest ? " rest" : ""}${bad ? " bad" : ""}`,
      { x: u.x, top: plan.unitTop, w: plan.g.nw, h: plan.g.unitH }, inner, u.party ? u.party.id : u.meter.id);
  }

  _srcHTML(b) {
    const T = this.T;
    const src = b.s;
    const shared = src.data.ownership === "shared";
    const bad = this._missing(src.data.power_entity);
    let sub = shared ? T.shared : T.private;
    if (b.value !== null && b.value < -1) sub += ` · ${T.charging}`;
    const inner = `<div class="nm">${cwIcon(src.data.source_kind || "pv")}<span>${cwEsc(src.title)}</span></div>
      <div class="v">${bad ? cwEsc(T.missing) : cwW(b.value)}</div><div class="s">${cwEsc(sub)}</div>`;
    return this._box(`${shared ? "sh" : "own"}${bad ? " bad" : ""}`, b, inner, src.id);
  }

  _batHTML(b) {
    const T = this.T;
    const { power, soc } = b.bat;
    let sub = "";
    if (power !== null) {
      sub = power >= 1 ? `${T.charging} ${cwW(power)}` : power <= -1 ? `${T.discharging} ${cwW(-power)}` : T.idle;
    }
    const inner = `<div class="nm">${cwIcon("battery")}<span>${cwEsc(T.battery)}</span></div>
      <div class="v">${soc === null ? "—" : `${Math.round(soc)} %`}</div><div class="s">${cwEsc(sub)}</div>`;
    return this._box("own", b, inner, `${b.s.id}:battery`);
  }

  // ---------- rendering ----------
  /**
   * Builds the card's frame once and afterwards only swaps the drawing, so
   * the card keeps its height while it updates and the page never jumps.
   */
  _ensureShell(title) {
    if (this._shell && this._shell.isConnected) return;
    this.shadowRoot.innerHTML = `<style>${CARD_STYLE}</style><ha-card>
      <div class="head"><h2></h2><span class="live">live</span></div>
      <div class="fit"><div class="wrap"></div></div><div class="foot"></div></ha-card>`;
    this._shell = this.shadowRoot.querySelector("ha-card");
    this._fit = this.shadowRoot.querySelector(".fit");
    this._wrap = this.shadowRoot.querySelector(".wrap");
    this._foot = this.shadowRoot.querySelector(".foot");
    this._width = 0;
    this._ro?.disconnect();
    this._ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width || 0;
      if (w && Math.abs(w - this._width) > 0.5) {
        this._width = w;
        this._scale();
      }
    });
    this._ro.observe(this._fit);
  }

  _render() {
    const d = this._data;
    const T = this.T;
    const title = this._config.title || d?.title || "CommonWatt";
    const plan = d?.live?.result ? cwPlan(this._nodes, d.live.result, d.storage || {}, cwW) : null;
    if (!plan || !plan.root) {
      this._shell = null;
      this.shadowRoot.innerHTML = `<style>${CARD_STYLE}</style><ha-card><div class="head"><h2>${cwEsc(title)}</h2></div><div class="muted">${cwEsc(T.noData)}</div></ha-card>`;
      return;
    }
    this._ensureShell();
    this.shadowRoot.querySelector(".head h2").textContent = title;
    const r = d.live.result;
    const ok = Math.abs(r.balance_error) < 20;
    // with a calculated remainder the balance is 0 by construction: only show a problem
    const rest = this._nodes.some((n) => n.type === "meter" && n.data.kind === "virtual");
    this._foot.innerHTML = rest && ok ? "" : `<span class="chip ${ok ? "" : "warn"}">${cwEsc(ok ? T.balanceOk : T.balanceOff)}</span>`;
    const boxes = plan.boxes.map((b) => (b.kind === "bat" ? this._batHTML(b) : this._srcHTML(b))).join("");
    this._wrap.style.width = `${plan.W}px`;
    this._wrap.style.height = `${plan.H}px`;
    this._wrap.innerHTML = cwFlowSvg(plan, cwW) + this._netHTML(plan)
      + plan.units.map((u) => this._unitHTML(u, plan)).join("") + boxes;
    if (!this._natural || this._natural.W !== plan.W || this._natural.H !== plan.H) {
      this._natural = { W: plan.W, H: plan.H };
      this._scale();
    }
  }

  /** Fits the drawing to the card width; never reads layout during an update. */
  _scale() {
    if (!this._natural || !this._fit) return;
    const { W, H } = this._natural;
    const avail = this._width || W;
    const scale = Math.min(1.25, avail / W);
    this._wrap.style.left = `${Math.max(0, (avail - W * scale) / 2)}px`;
    this._wrap.style.transform = `scale(${scale})`;
    this._fit.style.height = `${H * scale}px`;
  }
}

if (!customElements.get("commonwatt-flow-card")) {
  customElements.define("commonwatt-flow-card", CommonWattFlowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "commonwatt-flow-card",
    name: "CommonWatt",
    description: "Live power flow of a CommonWatt building: grid on top, units in the middle, own sources below.",
    preview: true,
  });
}
