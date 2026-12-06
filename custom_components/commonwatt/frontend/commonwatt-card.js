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
    for (const s of sources.filter((x) => x.data.ownership === "shared")) left.push({ id: s.id, label: s.title, value: r.sources[s.id]?.production ?? 0, kind: "sh" });
    for (const s of sources.filter((x) => x.data.ownership !== "shared")) left.push({ id: s.id, label: s.title, value: r.sources[s.id]?.production ?? 0, kind: "own" });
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
      circles += `<circle class="ring" cx="${x}" cy="${y}" r="${rad}" stroke="${ring[it.kind]}" stroke-width="3"/>
        <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="13" font-weight="600">${cwEsc(sub)}</text>
        <text class="q" x="${x}" y="${y + rad + 15}" text-anchor="middle" font-size="12">${cwEsc(it.label.length > 16 ? it.label.slice(0, 15) + "…" : it.label)}</text>`;
    });
    right.forEach((it, i) => {
      const x = 344, y = ry[i];
      if (it.value >= 1) lines += `<path class="fl" d="M${cx + 44} ${cy} L${x - rad} ${y}" fill="none" stroke="${col.p}" stroke-width="${width(it.value)}" stroke-dasharray="12 8"/>`;
      circles += `<circle class="ring" cx="${x}" cy="${y}" r="${rad + 4}" stroke="${ring.p}" stroke-width="3"/>
        <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="13" font-weight="600">${cwEsc(cwW(it.value))}</text>
        <text class="q" x="${x}" y="${y + rad + 19}" text-anchor="middle" font-size="12">${cwEsc(it.label.length > 16 ? it.label.slice(0, 15) + "…" : it.label)}</text>`;
    });
    const total = right.reduce((a, it) => a + it.value, 0);
    circles += `<circle class="ring" cx="${cx}" cy="${cy}" r="42" stroke="var(--secondary-text-color,#5b6b66)" stroke-width="2"/>
      <text class="q" x="${cx}" y="${cy - 5}" text-anchor="middle" font-size="12">${cwEsc(T.house)}</text>
      <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="14" font-weight="600">${cwEsc(cwW(total))}</text>`;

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
