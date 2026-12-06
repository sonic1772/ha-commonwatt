/*
 * CommonWatt flow card for dashboards: the building in the middle, sources
 * on the left, units on the right, animated lines in the direction of flow.
 *
 *   type: custom:commonwatt-flow-card
 *   entry_id: <optional, first building if left out>
 */

const CARD_TEXT = {
  de: { grid: "Netz", house: "Haus", noData: "Keine Live-Werte", charging: "lädt", pv: "PV", own: "eigen" },
  en: { grid: "Grid", house: "House", noData: "No live values", charging: "charging", pv: "PV", own: "own" },
};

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

const cwEsc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const cwW = (v) => {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  const a = Math.abs(v);
  return a >= 1000 ? `${(v / 1000).toFixed(2).replace(".", ",")} kW` : `${Math.round(v)} W`;
};

const CARD_STYLE = `
:host{display:block}
ha-card,.card{padding:16px;display:block}
.head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px}
.head h2{margin:0;font-size:17px;font-weight:500;color:var(--primary-text-color)}
.live{font-size:12px;color:var(--secondary-text-color)}
svg text{fill:var(--primary-text-color,#1b2421);font-family:inherit}
svg text.q{fill:var(--secondary-text-color,#5b6b66)}
.ring{fill:var(--card-background-color,#fff)}
@keyframes cwf{to{stroke-dashoffset:-40}}
@media (prefers-reduced-motion:no-preference){.fl{animation:cwf 1.1s linear infinite}.rev{animation-direction:reverse}}
.bars{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--primary-text-color)}
.bar{display:flex;height:6px;border-radius:3px;overflow:hidden;background:var(--divider-color,#ddd)}
.bar i{display:block}
.row{display:flex;justify-content:space-between;gap:8px}
.muted{color:var(--secondary-text-color);font-size:13px}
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
    return { columns: 6, min_columns: 4, rows: 7 };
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
  }

  async _start() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    try {
      const list = await this._hass.callWS({ type: "commonwatt/list" });
      const b = list.find((x) => x.entry_id === this._config.entry_id) || list[0];
      if (!b) return this._renderMessage("CommonWatt: no building");
      this._entryId = b.entry_id;
      this._data = b;
      this._render();
      await this._subscribe();
    } catch (e) {
      this._renderMessage(`CommonWatt: ${e.message || e}`);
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

  _renderMessage(text) {
    this.shadowRoot.innerHTML = `<style>${CARD_STYLE}</style><ha-card><div class="muted">${cwEsc(text)}</div></ha-card>`;
  }

  _render() {
    const d = this._data;
    const T = this.T;
    const r = d?.live?.result;
    const nodes = d?.nodes || [];
    const parties = nodes.filter((n) => n.type === "party");
    const sources = nodes.filter((n) => n.type === "source");
    if (!r) {
      this.shadowRoot.innerHTML = `<style>${CARD_STYLE}</style><ha-card><div class="head"><h2>${cwEsc(d?.title)}</h2></div><div class="muted">${cwEsc(T.noData)}</div></ha-card>`;
      return;
    }
    // left: grid, shared sources, private sources; right: units
    const left = [{ id: "__grid__", label: T.grid, value: r.grid_power, kind: "grid" }];
    for (const s of sources.filter((x) => x.data.ownership === "shared")) left.push({ id: s.id, label: s.title, value: r.sources[s.id]?.production ?? 0, kind: "sh", icon: s.data.source_kind });
    for (const s of sources.filter((x) => x.data.ownership !== "shared")) left.push({ id: s.id, label: s.title, value: r.sources[s.id]?.production ?? 0, kind: "own", icon: s.data.source_kind });
    const right = parties.map((p) => ({ id: p.id, label: p.title, value: r.parties[p.id]?.consumption ?? 0, pr: r.parties[p.id] }));

    const n = Math.max(left.length, right.length, 2);
    const step = 110;
    const H = Math.max(320, (n - 1) * step + 130);
    const cx = 200, cy = H / 2 - 10, rad = 34;
    const ys = (count) => Array.from({ length: count }, (_, i) => H / 2 - 10 - ((count - 1) * step) / 2 + i * step);
    const ly = ys(left.length), ry = ys(right.length);
    const col = { grid: "#8A9893", sh: "#1D9E75", own: "#BA7517", p: "#7F77DD" };
    const ring = { grid: "#5F5E5A", sh: "#0F6E56", own: "#BA7517", p: "#534AB7" };
    const width = (v) => Math.min(9, 1.5 + Math.abs(v) / 200);
    let lines = "", circles = "";
    left.forEach((it, i) => {
      const x = 56, y = ly[i];
      if (Math.abs(it.value) >= 1) {
        const rev = it.value < 0 ? " rev" : "";
        lines += `<path class="fl${rev}" d="M${x + rad} ${y} L${cx - 44} ${cy}" fill="none" stroke="${col[it.kind]}" stroke-width="${width(it.value)}" stroke-dasharray="12 8"/>`;
      }
      const sub = it.kind === "grid" ? cwW(Math.abs(it.value)) : it.value < -1 ? `${T.charging} ${cwW(-it.value)}` : cwW(it.value);
      const ic = it.kind === "grid" ? "grid" : it.icon || "pv";
      circles += `<circle class="ring" cx="${x}" cy="${y}" r="${rad}" stroke="${ring[it.kind]}" stroke-width="3"/>
        <path transform="translate(${x - 9} ${y - 25}) scale(0.75)" d="${CW_ICONS[ic] || CW_ICONS.other}" fill="${ring[it.kind]}"/>
        <text x="${x}" y="${y + 12}" text-anchor="middle" font-size="13" font-weight="600">${cwEsc(sub)}</text>
        <text class="q" x="${x}" y="${y + rad + 15}" text-anchor="middle" font-size="12">${cwEsc(it.label.length > 16 ? it.label.slice(0, 15) + "…" : it.label)}</text>`;
    });
    right.forEach((it, i) => {
      const x = 344, y = ry[i];
      if (it.value >= 1) lines += `<path class="fl" d="M${cx + 44} ${cy} L${x - rad} ${y}" fill="none" stroke="${col.p}" stroke-width="${width(it.value)}" stroke-dasharray="12 8"/>`;
      circles += `<circle class="ring" cx="${x}" cy="${y}" r="${rad + 4}" stroke="${ring.p}" stroke-width="3"/>
        <path transform="translate(${x - 9} ${y - 27}) scale(0.75)" d="${CW_ICONS.unit}" fill="${ring.p}"/>
        <text x="${x}" y="${y + 12}" text-anchor="middle" font-size="13" font-weight="600">${cwEsc(cwW(it.value))}</text>
        <text class="q" x="${x}" y="${y + rad + 19}" text-anchor="middle" font-size="12">${cwEsc(it.label.length > 16 ? it.label.slice(0, 15) + "…" : it.label)}</text>`;
    });
    const total = right.reduce((a, it) => a + it.value, 0);
    circles += `<circle class="ring" cx="${cx}" cy="${cy}" r="42" stroke="var(--secondary-text-color,#5b6b66)" stroke-width="2"/>
      <path transform="translate(${cx - 11} ${cy - 30}) scale(0.92)" d="${CW_ICONS.house}" fill="var(--secondary-text-color,#5b6b66)"/>
      <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="14" font-weight="600">${cwEsc(cwW(total))}</text>`;

    const bars = right
      .filter((it) => it.pr && it.pr.consumption > 0)
      .map((it) => {
        const pr = it.pr;
        const pct = (v) => Math.max(0, (v / pr.consumption) * 100);
        const parts = [];
        if (pr.own_used > 0.5) parts.push(`${T.own} ${Math.round(pct(pr.own_used))} %`);
        if (pr.shared_total > 0.5) parts.push(`${T.pv} ${Math.round(pct(pr.shared_total))} %`);
        if (pr.grid > 0.5) parts.push(`${T.grid} ${Math.round(pct(pr.grid))} %`);
        return `<div class="row"><span>${cwEsc(it.label)}</span><span>${cwEsc(parts.join(" · "))}</span></div>
          <div class="bar" aria-hidden="true"><i style="width:${pct(pr.own_used)}%;background:#BA7517"></i><i style="width:${pct(pr.shared_total)}%;background:#1D9E75"></i><i style="width:${pct(pr.grid)}%;background:#8A9893"></i></div>`;
      })
      .join("");

    this.shadowRoot.innerHTML = `<style>${CARD_STYLE}</style><ha-card>
      <div class="head"><h2>${cwEsc(this._config.title || d.title)}</h2><span class="live">live</span></div>
      <svg viewBox="0 0 400 ${H}" width="100%" role="img" aria-label="${cwEsc(d.title)}">${lines}${circles}</svg>
      <div class="bars">${bars}</div></ha-card>`;
  }
}

if (!customElements.get("commonwatt-flow-card")) {
  customElements.define("commonwatt-flow-card", CommonWattFlowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "commonwatt-flow-card",
    name: "CommonWatt",
    description: "Live power flow of a CommonWatt building: sources, house and units.",
    preview: true,
  });
}
