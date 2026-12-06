/*
 * CommonWatt panel: graphical editor with live values.
 * Plain web component, no build step. Talks to the integration through the
 * commonwatt/* WebSocket commands.
 */

const TEXT = {
  de: {
    title: "CommonWatt",
    live: "Live",
    addUnit: "+ Wohnung",
    addSource: "+ Quelle",
    addMeter: "+ Zähler",
    wizard: "Assistent",
    noBuilding: "Noch kein Gebäude angelegt.",
    createBuilding: "Gebäude anlegen",
    grid: "Netz",
    import: "Bezug",
    export: "Einspeisung",
    unit: "Wohnung",
    computed: "berechnet (Rest)",
    shared: "gemeinsam",
    private: "privat",
    noData: "keine Daten",
    fromPv: "gemeinsam",
    fromOwn: "eigen",
    fromGrid: "Netz",
    overview: "Übersicht",
    balanceOk: "Bilanz geht auf",
    balanceOff: "Bilanz weicht ab",
    deviation: "Abweichung",
    missing: "Ohne Werte",
    problems: "Hinweise",
    nothing: "Tippe ein Element im Baum an, um es zu bearbeiten.",
    name: "Name",
    role: "Was ist das?",
    roleGrid: "Netzanschluss (Hauptzähler)",
    roleUnit: "Wohnung mit eigenem Zähler",
    roleRest: "Wohnung ohne eigenen Zähler (Rest)",
    roleSub: "Unterzähler ohne Wohnung",
    parent: "Hängt hinter",
    sensor: "Leistungssensor",
    sensorHintMeter: "Bezug muss positiv angezeigt werden.",
    sensorHintSource: "Erzeugung bzw. Entladen positiv, Laden negativ.",
    invert: "Vorzeichen umkehren",
    unsigned: "Zähler zeigt keine Richtung (immer positiv)",
    importCounter: "Zählerstand Bezug",
    exportCounter: "Zählerstand Einspeisung",
    kind: "Art",
    pv: "PV-Anlage",
    battery: "Akku",
    other: "Sonstige",
    attached: "Angeschlossen hinter",
    belongs: "Gehört",
    auto: "automatisch",
    allShared: "allen (gemeinsam)",
    autoShared: "Hängt am Hauptzähler: alle teilen.",
    autoPrivate: "Hängt in {name}: gehört {name} allein.",
    rule: "Aufteilung",
    ruleFixedSurplus: "Fester Anteil, Überschuss an die anderen",
    ruleFixed: "Fester Anteil, Rest wird eingespeist",
    ruleProportional: "Nach aktuellem Verbrauch",
    share: "Anteil",
    preview: "So wird gerade verteilt",
    feedIn: "Eingespeist",
    consumption: "Verbrauch",
    save: "Speichern",
    cancel: "Abbrechen",
    delete: "Löschen",
    saving: "Speichert …",
    saved: "Gespeichert",
    hasChildren: "Erst die Zähler darunter entfernen.",
    errors: {
      exactly_one_root: "Es braucht genau einen Netzanschluss.",
      root_must_be_grid: "Ganz oben muss der Netzanschluss stehen.",
      multiple_virtual: "Pro Zähler darf nur eine Wohnung ohne eigenen Zähler hängen.",
      shared_source_without_shares: "Eine gemeinsame Quelle braucht mindestens einen Anteil über 0.",
      private_source_without_owner: "Eine private Quelle braucht einen Eigentümer.",
      unknown_meter: "Ein Element verweist auf einen Zähler, den es nicht gibt.",
      not_calculated: "Noch nicht berechnet.",
      cycle: "Die Zähler hängen im Kreis.",
    },
    wiz: {
      title: "Gebäude einrichten",
      steps: ["Netzanschluss", "Wohnungen", "Erzeugung & Akkus", "Aufteilung", "Prüfen"],
      back: "Zurück",
      next: "Weiter",
      finish: "Speichern",
      close: "Schließen",
      stepOf: "Schritt {n} von 5",
      q0: "Welcher Sensor zeigt die Leistung am Hauptzähler?",
      q0text: "Das ist der Zähler deines Netzbetreibers am Hausanschluss.",
      signQ: "Was zeigt der Wert, wenn du Strom einspeist?",
      signMinus: "Ein Minus",
      signPlus: "Weiterhin eine positive Zahl",
      signUnknown: "Weiß ich nicht",
      signUnknownText: "Wir nehmen ein Minus an. Geht die Bilanz später nicht auf, stell es hier um.",
      q1: "Welche Wohnungen gibt es?",
      q1text: "Höchstens eine Wohnung darf ohne eigenen Zähler sein, sie wird als Rest berechnet.",
      withMeter: "Eigener Zähler",
      rest: "Kein eigener Zähler (Rest)",
      addUnit: "+ Wohnung",
      q2: "Gibt es PV-Anlagen oder Akkus?",
      q2text: "Wo eine Anlage angeschlossen ist, entscheidet, wem ihr Strom gehört.",
      whereGrid: "Am Hauptzähler: alle teilen",
      whereUnit: "In {name}: gehört nur {name}",
      addSource: "+ Anlage",
      q3: "Wie wird gemeinsamer Strom aufgeteilt?",
      noShared: "Keine gemeinsamen Anlagen: Es gibt nichts aufzuteilen.",
      q4: "Passt das so?",
      q4text: "Das ist die Aufteilung mit deinen echten Werten von gerade eben.",
      livePreview: "Live-Vorschau",
      dropWarning: "Achtung: {n} vorhandene Elemente kann der Assistent nicht darstellen. Sie werden beim Speichern entfernt.",
      needUnit: "Lege mindestens eine Wohnung an.",
      oneRest: "Nur eine Wohnung darf ohne eigenen Zähler sein.",
      needSensor: "Wähle einen Sensor.",
      remove: "Entfernen",
    },
  },
  en: {
    title: "CommonWatt",
    live: "Live",
    addUnit: "+ Unit",
    addSource: "+ Source",
    addMeter: "+ Meter",
    wizard: "Wizard",
    noBuilding: "No building yet.",
    createBuilding: "Create building",
    grid: "Grid",
    import: "import",
    export: "export",
    unit: "Unit",
    computed: "calculated (remainder)",
    shared: "shared",
    private: "private",
    noData: "no data",
    fromPv: "shared",
    fromOwn: "own",
    fromGrid: "grid",
    overview: "Overview",
    balanceOk: "Balance adds up",
    balanceOff: "Balance is off",
    deviation: "deviation",
    missing: "Without values",
    problems: "Notes",
    nothing: "Tap an element in the tree to edit it.",
    name: "Name",
    role: "What is it?",
    roleGrid: "Grid connection (main meter)",
    roleUnit: "Unit with its own meter",
    roleRest: "Unit without own meter (remainder)",
    roleSub: "Sub meter without unit",
    parent: "Behind",
    sensor: "Power sensor",
    sensorHintMeter: "Import must be shown as positive.",
    sensorHintSource: "Production or discharge positive, charging negative.",
    invert: "Invert sign",
    unsigned: "Meter shows no direction (always positive)",
    importCounter: "Import counter",
    exportCounter: "Export counter",
    kind: "Type",
    pv: "PV system",
    battery: "Battery",
    other: "Other",
    attached: "Connected behind",
    belongs: "Belongs to",
    auto: "automatic",
    allShared: "everyone (shared)",
    autoShared: "Connected at the main meter: everyone shares.",
    autoPrivate: "Connected in {name}: belongs to {name} only.",
    rule: "Distribution",
    ruleFixedSurplus: "Fixed share, surplus to the others",
    ruleFixed: "Fixed share, rest is fed in",
    ruleProportional: "By current consumption",
    share: "Share",
    preview: "Current distribution",
    feedIn: "Fed in",
    consumption: "Consumption",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    saving: "Saving …",
    saved: "Saved",
    hasChildren: "Remove the meters below it first.",
    errors: {
      exactly_one_root: "There must be exactly one grid connection.",
      root_must_be_grid: "The grid connection must be at the top.",
      multiple_virtual: "Only one unit without own meter per meter.",
      shared_source_without_shares: "A shared source needs at least one share above 0.",
      private_source_without_owner: "A private source needs an owner.",
      unknown_meter: "An element refers to a meter that does not exist.",
      not_calculated: "Not calculated yet.",
      cycle: "The meters form a loop.",
    },
    wiz: {
      title: "Set up building",
      steps: ["Grid connection", "Units", "Generation & batteries", "Distribution", "Check"],
      back: "Back",
      next: "Next",
      finish: "Save",
      close: "Close",
      stepOf: "Step {n} of 5",
      q0: "Which sensor shows the power at the main meter?",
      q0text: "That is your grid operator's meter at the house connection.",
      signQ: "What does it show while you export?",
      signMinus: "A minus",
      signPlus: "Still a positive number",
      signUnknown: "I don't know",
      signUnknownText: "We assume a minus. If the balance does not add up later, change it here.",
      q1: "Which units are there?",
      q1text: "At most one unit may have no own meter; it is calculated as the remainder.",
      withMeter: "Own meter",
      rest: "No own meter (remainder)",
      addUnit: "+ Unit",
      q2: "Are there PV systems or batteries?",
      q2text: "Where a system is connected decides who owns its power.",
      whereGrid: "At the main meter: everyone shares",
      whereUnit: "In {name}: belongs to {name} only",
      addSource: "+ System",
      q3: "How is shared power split?",
      noShared: "No shared systems: nothing to split.",
      q4: "Does this look right?",
      q4text: "This is the distribution with your real values from just now.",
      livePreview: "Live preview",
      dropWarning: "Note: {n} existing elements cannot be shown in the wizard. They are removed when you save.",
      needUnit: "Add at least one unit.",
      oneRest: "Only one unit may have no own meter.",
      needSensor: "Choose a sensor.",
      remove: "Remove",
    },
  },
};

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const fmtW = (v) => {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  const a = Math.abs(v);
  return a >= 1000 ? `${(v / 1000).toFixed(2).replace(".", ",")} kW` : `${Math.round(v)} W`;
};

let newCounter = 0;
const newId = (p) => `new:${p}${Date.now().toString(36)}${newCounter++}`;

const STYLE = `
:host{display:block;height:100%;background:var(--primary-background-color);color:var(--primary-text-color);font-family:var(--paper-font-body1_-_font-family, Roboto, system-ui, sans-serif);
 --cw-teal:#0F6E56;--cw-teal-tint:rgba(29,158,117,.14);--cw-amber:#BA7517;--cw-amber-tint:rgba(239,159,39,.16);--cw-purple:#534AB7;--cw-purple-tint:rgba(127,119,221,.16);--cw-red:#C62828;--cw-line:var(--divider-color,#c9d3cf)}
*{box-sizing:border-box}
button{font:inherit;cursor:pointer}
.app{display:flex;flex-direction:column;min-height:100%}
header{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 16px;background:var(--app-header-background-color,var(--card-background-color));color:var(--app-header-text-color,var(--primary-text-color));border-bottom:1px solid var(--cw-line)}
.menu{display:none;background:none;border:0;color:inherit;padding:8px;min-width:44px;min-height:44px}
.brand{display:flex;align-items:center;gap:10px;flex:1 1 220px;min-width:0}
.brand h1{margin:0;font-size:20px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.brand select{font:inherit;padding:6px;border-radius:6px;border:1px solid var(--cw-line);background:var(--card-background-color);color:var(--primary-text-color)}
.pill{font-size:12px;padding:3px 8px;border-radius:99px;background:var(--cw-teal-tint);color:var(--primary-text-color)}
.tools{display:flex;flex-wrap:wrap;gap:8px}
.btn{min-height:40px;padding:0 14px;border-radius:8px;border:1px solid var(--cw-line);background:var(--card-background-color);color:var(--primary-text-color);font-size:14px}
.btn.primary{background:var(--cw-teal);border-color:var(--cw-teal);color:#fff;font-weight:500}
.btn.danger{color:var(--cw-red);border-color:var(--cw-red)}
.btn:disabled{opacity:.5;cursor:default}
.body{display:flex;flex-wrap:wrap;flex:1;min-height:0}
main{flex:999 1 560px;min-width:0;overflow:auto;padding:24px 12px}
aside{flex:1 1 340px;max-width:440px;background:var(--card-background-color);border-left:1px solid var(--cw-line);padding:20px;display:flex;flex-direction:column;gap:16px}
@media (max-width:900px){aside{max-width:none;border-left:0;border-top:1px solid var(--cw-line)}}
.tree{display:flex;justify-content:center;min-width:max-content;padding:0 12px}
.tree ul{display:flex;justify-content:center;padding:20px 0 0;margin:0;position:relative}
.tree>ul{padding-top:0}
.tree li{list-style:none;position:relative;padding:20px 6px 0;display:flex;flex-direction:column;align-items:center}
.tree>ul>li{padding-top:0}
.tree li::before,.tree li::after{content:"";position:absolute;top:0;right:50%;width:50%;height:20px;border-top:2px solid var(--cw-line)}
.tree li::after{right:auto;left:50%;border-left:2px solid var(--cw-line)}
.tree li:only-child::before,.tree li:only-child::after{display:none}
.tree li:only-child{padding-top:20px}
.tree>ul>li:only-child{padding-top:0}
.tree li:first-child::before,.tree li:last-child::after{border:0}
.tree li:last-child::before{border-right:2px solid var(--cw-line);border-radius:0 8px 0 0}
.tree li:first-child::after{border-radius:8px 0 0 0}
.tree ul ul::before{content:"";position:absolute;top:0;left:50%;height:20px;border-left:2px solid var(--cw-line)}
.tree li:only-child>.card{position:relative}
.tree ul ul>li:only-child::after{display:block;border-top:0;left:50%;width:0}
.card{width:200px;text-align:left;padding:12px;border-radius:12px;border:1px solid var(--cw-line);background:var(--card-background-color);color:var(--primary-text-color)}
.card:hover{border-color:var(--secondary-text-color)}
.card.sel{outline:3px solid var(--primary-color);outline-offset:2px}
.card.grid{border-width:2px}
.card.rest{border-style:dashed}
.card.src-shared{background:var(--cw-teal-tint);border-color:var(--cw-teal)}
.card.src-private{background:var(--cw-amber-tint);border-color:var(--cw-amber)}
.card.bad{border-color:var(--cw-red)}
.card.small{width:160px;padding:10px}
.row{display:flex;justify-content:space-between;align-items:center;gap:6px}
.cname{font-size:14px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.badge{font-size:11px;font-weight:500;padding:2px 7px;border-radius:99px;white-space:nowrap}
.badge{background:var(--secondary-background-color,rgba(0,0,0,.06))}.badge.unit{background:var(--cw-purple-tint)}
.badge.shared{background:var(--cw-teal);color:#fff}
.badge.private{background:var(--cw-amber);color:#fff}
.val{font-size:24px;font-weight:500;margin-top:4px}
.card.small .val{font-size:18px}
.sub{font-size:12px;color:var(--secondary-text-color);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bad .val,.bad .sub{color:var(--cw-red)}
.bar{display:flex;height:6px;border-radius:3px;overflow:hidden;margin-top:8px;background:var(--cw-line)}
.bar i{display:block}
.b-own{background:var(--cw-amber)}.b-sh{background:#1D9E75}.b-gr{background:var(--secondary-text-color)}
.legend{font-size:11px;color:var(--secondary-text-color);margin-top:4px}
.status{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:24px}
.chip{padding:6px 12px;border-radius:99px;font-size:13px;background:var(--cw-teal-tint)}
.chip.warn{background:rgba(198,40,40,.12);color:var(--cw-red)}
h2{margin:0;font-size:20px;font-weight:500}
h3{margin:0;font-size:14px;font-weight:500}
.muted{color:var(--secondary-text-color);font-size:13px;line-height:1.45}
label.f,.f{display:flex;flex-direction:column;gap:6px;font-size:14px}
input[type=text],select{font:inherit;font-size:14px;padding:10px;border-radius:8px;border:1px solid var(--cw-line);background:var(--card-background-color);color:var(--primary-text-color);width:100%}
.inp{display:flex;align-items:center;gap:8px}
.inp input{flex:1;min-width:0}
.livev{font-weight:500;color:var(--cw-teal);white-space:nowrap;font-size:14px}
.livev.bad{color:var(--cw-red)}
.check{display:flex;align-items:center;gap:8px;font-size:14px;min-height:32px}
.check input{width:18px;height:18px;accent-color:var(--cw-teal)}
.opts{display:flex;flex-direction:column;gap:8px}
.opt{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:10px;border:1px solid var(--cw-line);font-size:14px;cursor:pointer}
.opt.on{border:2px solid var(--cw-teal);background:var(--cw-teal-tint)}
.opt input{margin-top:3px;accent-color:var(--cw-teal)}
.shares{display:flex;flex-direction:column;gap:8px}
.share{display:grid;grid-template-columns:minmax(0,1fr) 120px 56px;gap:8px;align-items:center;font-size:14px}
.share input[type=range]{width:100%;accent-color:var(--cw-teal)}
.box{padding:12px;border-radius:10px;background:var(--secondary-background-color,rgba(0,0,0,.04));font-size:13px;display:flex;flex-direction:column;gap:4px}
.err{color:var(--cw-red);font-size:13px}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:8px}
.empty{max-width:420px;margin:60px auto;text-align:center;display:flex;flex-direction:column;gap:16px;align-items:center}
.wiz{display:flex;flex-wrap:wrap;flex:1;min-height:0}
.wiz nav{flex:1 1 220px;max-width:260px;background:var(--card-background-color);border-right:1px solid var(--cw-line);padding:20px 16px}
.wiz nav ol{list-style:none;margin:16px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
.wiz nav li{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:8px;font-size:14px;color:var(--secondary-text-color)}
.wiz nav li.done{color:var(--primary-text-color)}
.wiz nav li.cur{background:var(--cw-teal-tint);color:var(--primary-text-color);font-weight:500}
.dot{width:24px;height:24px;border-radius:99px;border:1px solid var(--cw-line);display:flex;align-items:center;justify-content:center;font-size:12px;flex:none}
li.done .dot{background:var(--cw-teal);border-color:var(--cw-teal);color:#fff}
li.cur .dot{border:2px solid var(--cw-teal)}
.wiz section{flex:999 1 420px;min-width:0;padding:28px 24px;display:flex;flex-direction:column;gap:18px;max-width:760px}
.wiz section h2{font-size:24px}
.wiz aside{flex:1 1 260px;max-width:320px}
.wrow{display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:12px;border:1px solid var(--cw-line);background:var(--card-background-color)}
.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
@media (max-width:600px){.grid2{grid-template-columns:minmax(0,1fr)}.share{grid-template-columns:minmax(0,1fr) 56px}.share input[type=range]{display:none}}
.mini{display:flex;flex-direction:column;gap:6px}
.mini div{display:flex;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:8px;border:1px solid var(--cw-line);font-size:13px}
.mini .l1{margin-left:14px}.mini .l2{margin-left:28px}
.toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:var(--primary-text-color);color:var(--primary-background-color);padding:10px 16px;border-radius:8px;font-size:14px}
`;

class CommonWattPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._buildings = [];
    this._entryId = null;
    this._building = null;
    this._sel = null;
    this._draft = null;
    this._preview = null;
    this._wizard = null;
    this._unsub = null;
    this._busy = false;
    this._previewTimer = null;
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._start();
    else this._refreshLiveInputs();
  }

  set narrow(v) {
    this._narrow = v;
    const m = this.shadowRoot.querySelector(".menu");
    if (m) m.style.display = v ? "block" : "none";
  }

  set panel(v) {}

  disconnectedCallback() {
    if (this._unsub) this._unsub();
    this._unsub = null;
  }

  connectedCallback() {
    if (this._hass && !this._unsub && this._entryId) this._subscribe();
  }

  get L() {
    const lang = (this._hass?.locale?.language || this._hass?.language || "en").slice(0, 2);
    return TEXT[lang] || TEXT.en;
  }

  t(key, vars = {}) {
    let s = key.split(".").reduce((o, k) => (o ? o[k] : undefined), this.L) ?? key;
    for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
    return s;
  }

  async _start() {
    try {
      this._buildings = await this._hass.callWS({ type: "commonwatt/list" });
    } catch (e) {
      this._buildings = [];
    }
    if (this._buildings.length) {
      this._entryId = this._entryId || this._buildings[0].entry_id;
      this._building = this._buildings.find((b) => b.entry_id === this._entryId);
      if (!this._rootMeter()) this._openWizard();
      await this._subscribe();
    }
    this._render();
  }

  async _subscribe() {
    if (this._unsub) {
      try { await this._unsub(); } catch (e) { /* already gone */ }
    }
    this._unsub = await this._hass.connection.subscribeMessage((msg) => this._onLive(msg), {
      type: "commonwatt/subscribe",
      entry_id: this._entryId,
    });
  }

  _onLive(payload) {
    this._building = payload;
    if (this._wizard) {
      this._renderWizardPreview();
      return;
    }
    if (!this.shadowRoot.querySelector(".app")) {
      this._render();
      return;
    }
    this._renderTree();
    if (!this._draft) this._renderSide();
    else this._refreshLiveInputs();
  }

  // ---------- model helpers ----------
  get _nodes() {
    return this._building?.nodes || [];
  }
  get _live() {
    return this._building?.live || {};
  }
  _byType(nodes, t) {
    return nodes.filter((n) => n.type === t);
  }
  _rootMeter(nodes = this._nodes) {
    return nodes.find((n) => n.type === "meter" && (!n.data.parent || n.data.parent === "__none__"));
  }
  _childMeters(id, nodes = this._nodes) {
    return nodes.filter((n) => n.type === "meter" && n.data.parent === id);
  }
  _partyOf(meterId, nodes = this._nodes) {
    return nodes.find((n) => n.type === "party" && n.data.meter === meterId);
  }
  _sourcesAt(meterId, nodes = this._nodes) {
    return nodes.filter((n) => n.type === "source" && n.data.meter === meterId);
  }
  _node(id, nodes = this._nodes) {
    return nodes.find((n) => n.id === id);
  }
  _stateW(entityId) {
    const st = entityId && this._hass.states[entityId];
    if (!st || ["unavailable", "unknown"].includes(st.state)) return null;
    const v = parseFloat(st.state);
    if (Number.isNaN(v)) return null;
    const u = st.attributes.unit_of_measurement;
    return u === "kW" ? v * 1000 : u === "MW" ? v * 1e6 : v;
  }
  _stateText(entityId) {
    const st = entityId && this._hass.states[entityId];
    if (!st || ["unavailable", "unknown"].includes(st.state)) return null;
    return `${st.state} ${st.attributes.unit_of_measurement || ""}`.trim();
  }
  _isMissing(entityId) {
    return !!entityId && (this._live.missing || []).includes(entityId);
  }

  // ---------- rendering ----------
  _render() {
    const root = this.shadowRoot;
    if (this._wizard) {
      root.innerHTML = `<style>${STYLE}</style><div class="app">${this._headerHTML(true)}<div class="wiz" id="wiz"></div></div>`;
      this._bindHeader();
      this._renderWizard();
      return;
    }
    if (!this._buildings.length) {
      root.innerHTML = `<style>${STYLE}</style><div class="app">${this._headerHTML(false)}
        <div class="empty"><h2>${esc(this.t("noBuilding"))}</h2>
        <button class="btn primary" id="create">${esc(this.t("createBuilding"))}</button></div></div>`;
      this._bindHeader();
      root.getElementById("create").addEventListener("click", () =>
        this._navigate("/config/integrations/dashboard/add?domain=commonwatt"));
      return;
    }
    root.innerHTML = `<style>${STYLE}</style><div class="app">${this._headerHTML(true)}
      <div class="body"><main id="tree"></main><aside id="side"></aside></div></div>`;
    this._bindHeader();
    this._renderTree();
    this._renderSide();
  }

  _headerHTML(withTools) {
    const opts = this._buildings
      .map((b) => `<option value="${esc(b.entry_id)}" ${b.entry_id === this._entryId ? "selected" : ""}>${esc(b.title)}</option>`)
      .join("");
    const title = this._buildings.length > 1
      ? `<select id="bsel" aria-label="Gebäude">${opts}</select>`
      : `<h1>${esc(this._building?.title || this.t("title"))}</h1>`;
    const tools = withTools && !this._wizard
      ? `<div class="tools">
          <button class="btn" data-add="unit">${esc(this.t("addUnit"))}</button>
          <button class="btn" data-add="source">${esc(this.t("addSource"))}</button>
          <button class="btn" data-add="meter">${esc(this.t("addMeter"))}</button>
          <button class="btn" id="wizbtn">${esc(this.t("wizard"))}</button>
        </div>`
      : "";
    return `<header>
      <button class="menu" id="menu" aria-label="Menu" style="display:${this._narrow ? "block" : "none"}">☰</button>
      <div class="brand">${title}<span class="pill">${esc(this.t("live"))}</span></div>${tools}</header>`;
  }

  _bindHeader() {
    const r = this.shadowRoot;
    r.getElementById("menu")?.addEventListener("click", () =>
      this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true })));
    r.getElementById("bsel")?.addEventListener("change", async (e) => {
      this._entryId = e.target.value;
      this._building = this._buildings.find((b) => b.entry_id === this._entryId);
      this._sel = null;
      this._draft = null;
      await this._subscribe();
      this._render();
    });
    r.querySelectorAll("[data-add]").forEach((b) =>
      b.addEventListener("click", () => this._newNode(b.dataset.add)));
    r.getElementById("wizbtn")?.addEventListener("click", () => {
      this._openWizard();
      this._render();
    });
  }

  _navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  _renderTree() {
    const el = this.shadowRoot.getElementById("tree");
    if (!el) return;
    const nodes = this._draft ? this._draftNodes() : this._nodes;
    const root = this._rootMeter(nodes);
    if (!root) {
      el.innerHTML = `<div class="empty"><p class="muted">${esc(this.t("errors.exactly_one_root"))}</p></div>`;
      return;
    }
    const res = this._live.result;
    const chips = [];
    if (res) {
      const ok = Math.abs(res.balance_error) < 20;
      chips.push(`<span class="chip ${ok ? "" : "warn"}">${esc(this.t(ok ? "balanceOk" : "balanceOff"))} · ${fmtW(res.balance_error)} ${esc(this.t("deviation"))}</span>`);
    }
    for (const m of this._live.missing || []) {
      chips.push(`<span class="chip warn">${esc(this.t("missing"))}: ${esc(m)}</span>`);
    }
    if (this._live.error) chips.push(`<span class="chip warn">${esc(this._errText(this._live.error))}</span>`);
    el.innerHTML = `<div class="tree"><ul>${this._meterHTML(root, nodes)}</ul></div><div class="status">${chips.join("")}</div>`;
    el.querySelectorAll("[data-id]").forEach((c) =>
      c.addEventListener("click", () => this._select(c.dataset.id)));
  }

  _meterHTML(meter, nodes) {
    const res = this._live.result;
    const party = this._partyOf(meter.id, nodes);
    const isRoot = meter.data.kind === "grid";
    const isRest = meter.data.kind === "virtual";
    const flow = res ? res.node_flow[meter.id] : undefined;
    const bad = this._isMissing(meter.data.power_entity);
    const sel = this._sel === meter.id ? " sel" : "";
    let body;
    if (isRoot) {
      const label = flow === undefined ? "" : flow >= 0 ? this.t("import") : this.t("export");
      body = `<div class="row"><span class="cname">${esc(meter.title)}</span><span class="badge">${esc(this.t("grid"))}</span></div>
        <div class="val">${fmtW(flow === undefined ? null : Math.abs(flow))}</div><div class="sub">${esc(label)}</div>`;
    } else {
      const pr = party && res ? res.parties[party.id] : null;
      const title = party ? party.title : meter.title;
      let bar = "";
      if (pr && pr.consumption > 0) {
        const pct = (v) => `${Math.max(0, (v / pr.consumption) * 100).toFixed(1)}%`;
        bar = `<div class="bar" role="img" aria-label="${esc(this.t("fromOwn"))} ${fmtW(pr.own_used)}, ${esc(this.t("fromPv"))} ${fmtW(pr.shared_total)}, ${esc(this.t("fromGrid"))} ${fmtW(pr.grid)}">
          <i class="b-own" style="width:${pct(pr.own_used)}"></i><i class="b-sh" style="width:${pct(pr.shared_total)}"></i><i class="b-gr" style="width:${pct(pr.grid)}"></i></div>
          <div class="legend">${esc(this.t("fromOwn"))} ${fmtW(pr.own_used)} · ${esc(this.t("fromPv"))} ${fmtW(pr.shared_total)} · ${esc(this.t("fromGrid"))} ${fmtW(pr.grid)}</div>`;
      }
      const value = pr ? pr.consumption : flow;
      body = `<div class="row"><span class="cname">${esc(title)}</span>${party ? `<span class="badge unit">${esc(this.t("unit"))}</span>` : ""}</div>
        <div class="val">${bad ? esc(this.t("noData")) : fmtW(value)}</div>
        <div class="sub">${esc(isRest ? this.t("computed") : meter.data.power_entity || "")}</div>${bar}`;
    }
    const cls = `card${isRoot ? " grid" : ""}${isRest ? " rest" : ""}${bad ? " bad" : ""}${sel}`;
    const kids = [
      ...this._childMeters(meter.id, nodes).map((m) => this._meterHTML(m, nodes)),
      ...this._sourcesAt(meter.id, nodes).map((s) => this._sourceHTML(s)),
    ];
    return `<li><button class="${cls}" data-id="${esc(meter.id)}">${body}</button>${kids.length ? `<ul>${kids.join("")}</ul>` : ""}</li>`;
  }

  _sourceHTML(src) {
    const res = this._live.result;
    const sr = res ? res.sources[src.id] : null;
    const shared = src.data.ownership === "shared";
    const bad = this._isMissing(src.data.power_entity);
    const sel = this._sel === src.id ? " sel" : "";
    const kind = { pv: this.t("pv"), battery: this.t("battery"), other: this.t("other") }[src.data.source_kind || "pv"];
    return `<li><button class="card small src-${shared ? "shared" : "private"}${bad ? " bad" : ""}${sel}" data-id="${esc(src.id)}">
      <div class="row"><span class="cname">${esc(src.title)}</span><span class="badge ${shared ? "shared" : "private"}">${esc(this.t(shared ? "shared" : "private"))}</span></div>
      <div class="val">${bad ? esc(this.t("noData")) : fmtW(sr ? sr.production : null)}</div>
      <div class="sub">${esc(kind)}${sr && sr.feed_in > 1 ? ` · ${esc(this.t("feedIn"))} ${fmtW(sr.feed_in)}` : ""}</div></button></li>`;
  }

  _errText(code) {
    const key = String(code).split(":")[0];
    return this.L.errors[key] || code;
  }

  // ---------- side panel ----------
  _renderSide() {
    const el = this.shadowRoot.getElementById("side");
    if (!el) return;
    if (!this._draft) {
      el.innerHTML = this._overviewHTML();
      return;
    }
    el.innerHTML = this._draft.type === "source" ? this._sourceFormHTML() : this._meterFormHTML();
    this._bindForm(el);
    this._refreshLiveInputs();
    this._schedulePreview();
  }

  _overviewHTML() {
    const res = this._live.result;
    const parties = this._byType(this._nodes, "party");
    const rows = parties
      .map((p) => {
        const pr = res?.parties[p.id];
        return `<div class="row"><span>${esc(p.title)}</span><b>${fmtW(pr ? pr.consumption : null)}</b></div>`;
      })
      .join("");
    const grid = res ? `<div class="row"><span>${esc(this.t("grid"))}</span><b>${fmtW(res.grid_power)}</b></div>` : "";
    return `<h2>${esc(this.t("overview"))}</h2>
      <div class="box">${grid}${rows}</div>
      <p class="muted">${esc(this.t("nothing"))}</p>`;
  }

  _select(id) {
    const node = this._node(id);
    if (!node) return;
    this._sel = id;
    if (node.type === "source") {
      this._draft = { type: "source", node: structuredClone(node) };
    } else {
      const meter = node.type === "party" ? this._node(node.data.meter) : node;
      const party = this._partyOf(meter.id);
      this._sel = meter.id;
      this._draft = {
        type: "meter",
        node: structuredClone(meter),
        party: party ? structuredClone(party) : null,
        isUnit: !!party,
      };
    }
    this._preview = null;
    this._renderTree();
    this._renderSide();
  }

  _newNode(kind) {
    const root = this._rootMeter();
    if (kind === "source") {
      const id = newId("s");
      this._draft = {
        type: "source", isNew: true,
        node: { id, type: "source", title: this.t("pv"), data: { source_kind: "pv", power_entity: "", invert: false, meter: root?.id || "", ownership: "shared", rule: "fixed_surplus", shares: {} } },
      };
      this._sel = id;
    } else {
      const id = newId("m");
      const isUnit = kind === "unit";
      const hasGrid = !!root;
      this._draft = {
        type: "meter", isNew: true, isUnit,
        node: { id, type: "meter", title: isUnit ? this.t("unit") : this.t("addMeter").replace("+ ", ""), data: { kind: hasGrid ? "consumption" : "grid", parent: hasGrid ? root.id : "__none__", power_entity: "", power_mode: "signed", invert: false } },
        party: isUnit && hasGrid ? { id: newId("p"), type: "party", title: this.t("unit"), data: { meter: id } } : null,
      };
      this._sel = id;
    }
    this._preview = null;
    this._renderTree();
    this._renderSide();
  }

  _draftNodes() {
    const d = this._draft;
    let nodes = this._nodes.map((n) => structuredClone(n));
    if (!d) return nodes;
    const put = (node) => {
      const i = nodes.findIndex((n) => n.id === node.id);
      if (i >= 0) nodes[i] = node;
      else nodes.push(node);
    };
    put(d.node);
    if (d.type === "meter") {
      const old = this._partyOf(d.node.id);
      if (d.isUnit && d.party) {
        d.party.title = d.node.title;
        put(d.party);
      } else if (old) {
        nodes = nodes.filter((n) => n.id !== old.id);
        nodes.forEach((n) => {
          if (n.type === "source" && n.data.shares) delete n.data.shares[old.id];
          if (n.type === "source" && n.data.owner === old.id) {
            n.data.ownership = "shared";
            delete n.data.owner;
          }
        });
      }
    }
    return nodes;
  }

  _entityList(id, filter) {
    const opts = Object.values(this._hass.states)
      .filter(filter)
      .map((s) => `<option value="${esc(s.entity_id)}">${esc(s.attributes.friendly_name || "")}</option>`)
      .join("");
    return `<datalist id="${id}">${opts}</datalist>`;
  }

  _powerList() {
    return this._entityList("cw-power", (s) =>
      s.entity_id.startsWith("sensor.") && (s.attributes.device_class === "power" || ["W", "kW"].includes(s.attributes.unit_of_measurement)));
  }

  _energyList() {
    return this._entityList("cw-energy", (s) =>
      s.entity_id.startsWith("sensor.") && ["kWh", "Wh", "MWh"].includes(s.attributes.unit_of_measurement));
  }

  _sensorField(name, value, label, hint, list = "cw-power") {
    return `<label class="f">${esc(label)}
      <span class="inp"><input type="text" name="${name}" list="${list}" value="${esc(value || "")}" autocomplete="off" spellcheck="false">
      <span class="livev" data-live="${name}"></span></span>
      ${hint ? `<span class="muted">${esc(hint)}</span>` : ""}</label>`;
  }

  _meterOptions(selected, excludeId) {
    const nodes = this._draftNodes();
    const banned = new Set();
    if (excludeId) {
      const walk = (id) => {
        banned.add(id);
        this._childMeters(id, nodes).forEach((c) => walk(c.id));
      };
      walk(excludeId);
    }
    return this._byType(nodes, "meter")
      .filter((m) => !banned.has(m.id))
      .map((m) => {
        const p = this._partyOf(m.id, nodes);
        const label = p ? p.title : m.title;
        return `<option value="${esc(m.id)}" ${m.id === selected ? "selected" : ""}>${esc(label)}</option>`;
      })
      .join("");
  }

  _meterFormHTML() {
    const d = this._draft;
    const m = d.node;
    const root = this._rootMeter();
    const canGrid = !root || root.id === m.id;
    let role = m.data.kind === "grid" ? "grid" : m.data.kind === "virtual" ? "rest" : d.isUnit ? "unit" : "sub";
    const roles = [
      canGrid ? ["grid", this.t("roleGrid")] : null,
      ["unit", this.t("roleUnit")],
      ["rest", this.t("roleRest")],
      ["sub", this.t("roleSub")],
    ].filter(Boolean);
    const roleHTML = roles
      .map(([v, l]) => `<label class="opt ${role === v ? "on" : ""}"><input type="radio" name="role" value="${v}" ${role === v ? "checked" : ""}>${esc(l)}</label>`)
      .join("");
    const unsigned = m.data.power_mode === "unsigned_direction";
    return `${this._powerList()}${this._energyList()}
      <h2>${esc(d.party ? d.party.title : m.title)}</h2>
      <label class="f">${esc(this.t("name"))}<input type="text" name="title" value="${esc(d.party ? d.party.title : m.title)}"></label>
      <div class="f"><span>${esc(this.t("role"))}</span><div class="opts">${roleHTML}</div></div>
      ${role !== "grid" ? `<label class="f">${esc(this.t("parent"))}<select name="parent">${this._meterOptions(m.data.parent, m.id)}</select></label>` : ""}
      ${role !== "rest" ? this._sensorField("power_entity", m.data.power_entity, this.t("sensor"), this.t("sensorHintMeter")) : ""}
      ${role !== "rest" ? `<label class="check"><input type="checkbox" name="invert" ${m.data.invert ? "checked" : ""}>${esc(this.t("invert"))}</label>` : ""}
      ${role === "grid" ? `<label class="check"><input type="checkbox" name="unsigned" ${unsigned ? "checked" : ""}>${esc(this.t("unsigned"))}</label>` : ""}
      ${role === "grid" && unsigned ? this._sensorField("import_energy_entity", m.data.import_energy_entity, this.t("importCounter"), "", "cw-energy") + this._sensorField("export_energy_entity", m.data.export_energy_entity, this.t("exportCounter"), "", "cw-energy") : ""}
      <div class="box" id="pv"></div>
      ${this._actionsHTML()}`;
  }

  _sourceFormHTML() {
    const s = this._draft.node;
    const nodes = this._draftNodes();
    const parties = this._byType(nodes, "party");
    const attachedParty = this._partyOf(s.data.meter, nodes);
    const autoOwner = attachedParty ? attachedParty.id : "";
    const ownerSel = s.data.ownership === "shared" ? (autoOwner ? "__shared__" : "__auto__") : s.data.owner === autoOwner ? "__auto__" : s.data.owner;
    const autoText = attachedParty ? this.t("autoPrivate", { name: esc(attachedParty.title) }) : this.t("autoShared");
    const ownerOpts = [
      `<option value="__auto__" ${ownerSel === "__auto__" ? "selected" : ""}>${esc(this.t("auto"))}</option>`,
      `<option value="__shared__" ${ownerSel === "__shared__" ? "selected" : ""}>${esc(this.t("allShared"))}</option>`,
      ...parties.map((p) => `<option value="${esc(p.id)}" ${ownerSel === p.id ? "selected" : ""}>${esc(p.title)}</option>`),
    ].join("");
    const rules = [["fixed_surplus", this.t("ruleFixedSurplus")], ["fixed", this.t("ruleFixed")], ["proportional", this.t("ruleProportional")]];
    const rule = s.data.rule || "fixed_surplus";
    const shares = s.data.shares || {};
    const even = parties.length ? Math.round(100 / parties.length) : 0;
    const shareRows = parties
      .map((p) => {
        const v = shares[p.id] ?? even;
        return `<div class="share"><span>${esc(p.title)}</span><input type="range" min="0" max="100" step="1" name="share:${esc(p.id)}" value="${v}" aria-label="${esc(this.t("share"))} ${esc(p.title)}"><span><b data-share="${esc(p.id)}">${v}</b> %</span></div>`;
      })
      .join("");
    const sharedBlock = s.data.ownership === "shared"
      ? `<div class="f"><span>${esc(this.t("rule"))}</span><div class="opts">${rules.map(([v, l]) => `<label class="opt ${rule === v ? "on" : ""}"><input type="radio" name="rule" value="${v}" ${rule === v ? "checked" : ""}>${esc(l)}</label>`).join("")}</div></div>
         ${rule !== "proportional" ? `<div class="shares">${shareRows}</div>` : ""}`
      : "";
    return `${this._powerList()}
      <h2>${esc(s.title)}</h2>
      <label class="f">${esc(this.t("name"))}<input type="text" name="title" value="${esc(s.title)}"></label>
      <label class="f">${esc(this.t("kind"))}<select name="source_kind">
        ${["pv", "battery", "other"].map((k) => `<option value="${k}" ${s.data.source_kind === k ? "selected" : ""}>${esc(this.t(k))}</option>`).join("")}</select></label>
      ${this._sensorField("power_entity", s.data.power_entity, this.t("sensor"), this.t("sensorHintSource"))}
      <label class="check"><input type="checkbox" name="invert" ${s.data.invert ? "checked" : ""}>${esc(this.t("invert"))}</label>
      <label class="f">${esc(this.t("attached"))}<select name="meter">${this._meterOptions(s.data.meter)}</select></label>
      <label class="f">${esc(this.t("belongs"))}<select name="owner">${ownerOpts}</select><span class="muted">${autoText}</span></label>
      ${sharedBlock}
      <div class="box" id="pv"></div>
      ${this._actionsHTML()}`;
  }

  _actionsHTML() {
    return `<div class="err" id="ferr"></div><div class="actions">
      <button class="btn primary" id="fsave">${esc(this.t("save"))}</button>
      <button class="btn" id="fcancel">${esc(this.t("cancel"))}</button>
      ${this._draft.isNew ? "" : `<button class="btn danger" id="fdel">${esc(this.t("delete"))}</button>`}</div>`;
  }

  _bindForm(el) {
    const rerenderOn = new Set(["role", "unsigned", "meter", "owner", "rule", "parent"]);
    el.querySelectorAll("input,select").forEach((inp) => {
      const ev = inp.type === "range" || inp.type === "text" ? "input" : "change";
      inp.addEventListener(ev, () => {
        this._readForm(el);
        if (inp.type === "range") {
          const b = el.querySelector(`[data-share="${CSS.escape(inp.name.slice(6))}"]`);
          if (b) b.textContent = inp.value;
        }
        if (rerenderOn.has(inp.name)) this._renderSide();
        else {
          this._refreshLiveInputs();
          this._schedulePreview();
        }
        this._renderTree();
      });
    });
    el.querySelector("#fsave").addEventListener("click", () => this._saveDraft());
    el.querySelector("#fcancel").addEventListener("click", () => {
      this._draft = null;
      this._sel = null;
      this._renderTree();
      this._renderSide();
    });
    el.querySelector("#fdel")?.addEventListener("click", () => this._deleteDraft());
  }

  _readForm(el) {
    const d = this._draft;
    const val = (n) => el.querySelector(`[name="${n}"]`);
    const title = val("title")?.value.trim() || d.node.title;
    if (d.type === "meter") {
      const m = d.node;
      m.title = title;
      const role = el.querySelector('[name="role"]:checked')?.value;
      if (role) {
        m.data.kind = role === "grid" ? "grid" : role === "rest" ? "virtual" : "consumption";
        d.isUnit = role === "unit" || role === "rest";
        if (role === "grid") m.data.parent = "__none__";
        else if (!m.data.parent || m.data.parent === "__none__") m.data.parent = this._rootMeter()?.id || "__none__";
        if (d.isUnit && !d.party) d.party = { id: newId("p"), type: "party", title, data: { meter: m.id } };
      }
      if (val("parent")) m.data.parent = val("parent").value;
      if (val("power_entity")) m.data.power_entity = val("power_entity").value.trim();
      if (m.data.kind === "virtual") delete m.data.power_entity;
      if (val("invert")) m.data.invert = val("invert").checked;
      if (val("unsigned")) m.data.power_mode = val("unsigned").checked ? "unsigned_direction" : "signed";
      if (m.data.kind !== "grid") m.data.power_mode = "signed";
      if (val("import_energy_entity")) m.data.import_energy_entity = val("import_energy_entity").value.trim();
      if (val("export_energy_entity")) m.data.export_energy_entity = val("export_energy_entity").value.trim();
      if (d.party) d.party.title = title;
    } else {
      const s = d.node;
      s.title = title;
      s.data.source_kind = val("source_kind").value;
      s.data.power_entity = val("power_entity").value.trim();
      s.data.invert = val("invert").checked;
      s.data.meter = val("meter").value;
      const owner = val("owner").value;
      const attached = this._partyOf(s.data.meter, this._draftNodes());
      if (owner === "__shared__" || (owner === "__auto__" && !attached)) {
        s.data.ownership = "shared";
        delete s.data.owner;
      } else {
        s.data.ownership = "private";
        s.data.owner = owner === "__auto__" ? attached.id : owner;
      }
      const rule = el.querySelector('[name="rule"]:checked')?.value;
      if (rule) s.data.rule = rule;
      if (s.data.ownership === "shared") {
        s.data.rule = s.data.rule || "fixed_surplus";
        const shares = {};
        const parties = this._byType(this._draftNodes(), "party");
        const even = parties.length ? Math.round(100 / parties.length) : 0;
        parties.forEach((p) => {
          const r = val(`share:${p.id}`);
          shares[p.id] = r ? Number(r.value) : (s.data.shares?.[p.id] ?? even);
        });
        s.data.shares = shares;
      } else {
        delete s.data.rule;
        delete s.data.shares;
      }
    }
  }

  _refreshLiveInputs() {
    const root = this.shadowRoot;
    root.querySelectorAll("[data-live]").forEach((span) => {
      const inp = span.parentElement.querySelector("input");
      const id = inp?.value.trim();
      if (!id) {
        span.textContent = "";
        return;
      }
      const txt = this._stateText(id);
      span.textContent = txt ?? this.t("noData");
      span.classList.toggle("bad", txt === null);
    });
  }

  _schedulePreview() {
    clearTimeout(this._previewTimer);
    this._previewTimer = setTimeout(() => this._runPreview(), 300);
  }

  async _runPreview() {
    const box = this.shadowRoot.getElementById("pv");
    if (!box || !this._draft) return;
    let res;
    try {
      res = await this._hass.callWS({ type: "commonwatt/preview", entry_id: this._entryId, nodes: this._draftNodes() });
    } catch (e) {
      box.innerHTML = `<span class="err">${esc(e.message || e)}</span>`;
      return;
    }
    if (!this._draft) return;
    if (res.error) {
      box.innerHTML = `<span class="err">${esc(this._errText(res.error))}</span>`;
      return;
    }
    if (res.missing?.length) {
      box.innerHTML = `<span class="err">${esc(this.t("missing"))}: ${res.missing.map(esc).join(", ")}</span>`;
      return;
    }
    const r = res.result;
    const nodes = this._draftNodes();
    const name = (pid) => this._node(pid, nodes)?.title || pid;
    let html = `<b>${esc(this.t("preview"))}</b>`;
    if (this._draft.type === "source") {
      const sr = r.sources[this._draft.node.id];
      if (sr) {
        for (const [pid, w] of Object.entries(sr.delivered)) html += `<div class="row"><span>${esc(name(pid))}</span><b>${fmtW(w)}</b></div>`;
        html += `<div class="row muted"><span>${esc(this.t("feedIn"))}</span><span>${fmtW(sr.feed_in)}</span></div>`;
      }
    } else {
      for (const [pid, pr] of Object.entries(r.parties)) {
        html += `<div class="row"><span>${esc(name(pid))}</span><b>${fmtW(pr.consumption)}</b></div>
          <div class="legend">${esc(this.t("fromOwn"))} ${fmtW(pr.own_used)} · ${esc(this.t("fromPv"))} ${fmtW(pr.shared_total)} · ${esc(this.t("fromGrid"))} ${fmtW(pr.grid)}</div>`;
      }
    }
    const ok = Math.abs(r.balance_error) < 20;
    html += `<div class="row ${ok ? "muted" : "err"}"><span>${esc(this.t(ok ? "balanceOk" : "balanceOff"))}</span><span>${fmtW(r.balance_error)}</span></div>`;
    box.innerHTML = html;
  }

  async _apply(nodes) {
    this._busy = true;
    try {
      const res = await this._hass.callWS({ type: "commonwatt/apply", entry_id: this._entryId, nodes });
      this._toast(this.t("saved"));
      return res;
    } finally {
      this._busy = false;
    }
  }

  async _saveDraft() {
    const err = this.shadowRoot.getElementById("ferr");
    const btn = this.shadowRoot.getElementById("fsave");
    btn.disabled = true;
    btn.textContent = this.t("saving");
    try {
      const res = await this._apply(this._draftNodes());
      const newSel = res.ids?.[this._draft.node.id] || this._draft.node.id;
      this._draft = null;
      this._sel = newSel;
      this._renderSide();
    } catch (e) {
      err.textContent = this._errText(e.code || e.message || e);
      btn.disabled = false;
      btn.textContent = this.t("save");
    }
  }

  async _deleteDraft() {
    const d = this._draft;
    const err = this.shadowRoot.getElementById("ferr");
    const id = d.node.id;
    if (d.type === "meter" && this._childMeters(id).length) {
      err.textContent = this.t("hasChildren");
      return;
    }
    const party = d.type === "meter" ? this._partyOf(id) : null;
    const drop = new Set([id, party?.id, ...(d.type === "meter" ? this._sourcesAt(id).map((s) => s.id) : [])]);
    const nodes = this._nodes.filter((n) => !drop.has(n.id)).map((n) => structuredClone(n));
    nodes.forEach((n) => {
      if (n.type === "source" && party) {
        if (n.data.shares) delete n.data.shares[party.id];
        if (n.data.owner === party.id) {
          n.data.ownership = "shared";
          delete n.data.owner;
        }
      }
    });
    try {
      await this._apply(nodes);
      this._draft = null;
      this._sel = null;
      this._renderSide();
    } catch (e) {
      err.textContent = this._errText(e.code || e.message || e);
    }
  }

  _toast(text) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = text;
    this.shadowRoot.appendChild(t);
    setTimeout(() => t.remove(), 2000);
  }

  // ---------- wizard ----------
  _openWizard() {
    const nodes = this._nodes;
    const root = this._rootMeter(nodes);
    const w = {
      step: 0,
      grid: root
        ? { id: root.id, title: root.title, entity: root.data.power_entity || "", invert: !!root.data.invert, sign: root.data.power_mode === "unsigned_direction" ? "plus" : "minus", imp: root.data.import_energy_entity || "", exp: root.data.export_energy_entity || "" }
        : { id: "new:grid", title: this.L === TEXT.de ? "Hauptzähler" : "Main meter", entity: "", invert: false, sign: "minus", imp: "", exp: "" },
      units: [],
      sources: [],
      error: "",
      dropped: 0,
    };
    const represented = new Set(root ? [root.id] : []);
    if (root) {
      for (const m of this._childMeters(root.id, nodes)) {
        const p = this._partyOf(m.id, nodes);
        if (!p) continue;
        w.units.push({ key: p.id, meterId: m.id, partyId: p.id, title: p.title, mode: m.data.kind === "virtual" ? "rest" : "meter", entity: m.data.power_entity || "", invert: !!m.data.invert });
        represented.add(m.id).add(p.id);
      }
      for (const s of this._byType(nodes, "source")) {
        let where = null;
        if (s.data.meter === root.id) where = "grid";
        else {
          const u = w.units.find((x) => x.meterId === s.data.meter);
          if (u) where = u.key;
        }
        if (!where) continue;
        w.sources.push({ key: s.id, id: s.id, title: s.title, kind: s.data.source_kind || "pv", entity: s.data.power_entity, invert: !!s.data.invert, where, rule: s.data.rule || "fixed_surplus", shares: { ...(s.data.shares || {}) } });
        represented.add(s.id);
      }
    }
    w.dropped = nodes.filter((n) => !represented.has(n.id)).length;
    this._wizard = w;
    this._draft = null;
    this._sel = null;
  }

  _wizardNodes() {
    const w = this._wizard;
    const g = w.grid;
    const nodes = [{
      id: g.id, type: "meter", title: g.title || "Grid",
      data: { kind: "grid", parent: "__none__", power_entity: g.entity, power_mode: g.sign === "plus" ? "unsigned_direction" : "signed", invert: g.invert, ...(g.sign === "plus" ? { import_energy_entity: g.imp, export_energy_entity: g.exp } : {}) },
    }];
    for (const u of w.units) {
      u.meterId = u.meterId || newId("m");
      u.partyId = u.partyId || newId("p");
      nodes.push({ id: u.meterId, type: "meter", title: u.title, data: u.mode === "rest" ? { kind: "virtual", parent: g.id } : { kind: "consumption", parent: g.id, power_entity: u.entity, invert: u.invert } });
      nodes.push({ id: u.partyId, type: "party", title: u.title, data: { meter: u.meterId } });
    }
    const even = w.units.length ? Math.round(100 / w.units.length) : 0;
    for (const s of w.sources) {
      s.id = s.id || newId("s");
      const unit = w.units.find((u) => u.key === s.where);
      const data = { source_kind: s.kind, power_entity: s.entity, invert: s.invert, meter: unit ? unit.meterId : g.id, ownership: unit ? "private" : "shared" };
      if (unit) data.owner = unit.partyId;
      else {
        data.rule = s.rule || "fixed_surplus";
        data.shares = Object.fromEntries(w.units.map((u) => [u.partyId, s.shares[u.key] ?? s.shares[u.partyId] ?? even]));
      }
      nodes.push({ id: s.id, type: "source", title: s.title, data });
    }
    return nodes;
  }

  _renderWizard() {
    const el = this.shadowRoot.getElementById("wiz");
    if (!el) return;
    const w = this._wizard;
    const W = this.L.wiz;
    const steps = W.steps
      .map((s, i) => `<li class="${i < w.step ? "done" : i === w.step ? "cur" : ""}" ${i === w.step ? 'aria-current="step"' : ""}><span class="dot">${i < w.step ? "✓" : i + 1}</span>${esc(s)}</li>`)
      .join("");
    el.innerHTML = `<nav><h2>${esc(W.title)}</h2><ol>${steps}</ol></nav>
      <section><div class="muted">${esc(this.t("wiz.stepOf", { n: w.step + 1 }))}</div>${this._wizardStepHTML()}
        <div class="err" id="werr">${esc(w.error || "")}</div>
        <div class="actions">
          ${w.step > 0 ? `<button class="btn" id="wback">${esc(W.back)}</button>` : ""}
          ${w.step < 4 ? `<button class="btn primary" id="wnext">${esc(W.next)}</button>` : `<button class="btn primary" id="wfinish">${esc(W.finish)}</button>`}
          ${this._rootMeter() ? `<button class="btn" id="wclose">${esc(W.close)}</button>` : ""}
        </div></section>
      <aside><h3>${esc(W.livePreview)}</h3><div class="mini" id="wprev"></div></aside>`;
    this._bindWizard(el);
    this._refreshLiveInputs();
    this._renderWizardPreview();
  }

  _wizardStepHTML() {
    const w = this._wizard;
    const W = this.L.wiz;
    const opt = (name, value, cur, title, text = "") =>
      `<label class="opt ${cur === value ? "on" : ""}"><input type="radio" name="${name}" value="${esc(value)}" ${cur === value ? "checked" : ""}><span><b>${esc(title)}</b>${text ? `<br><span class="muted">${esc(text)}</span>` : ""}</span></label>`;
    if (w.step === 0) {
      const g = w.grid;
      return `${this._powerList()}${this._energyList()}<h2>${esc(W.q0)}</h2><p class="muted">${esc(W.q0text)}</p>
        ${w.dropped ? `<p class="err">${esc(this.t("wiz.dropWarning", { n: w.dropped }))}</p>` : ""}
        <label class="f">${esc(this.t("name"))}<input type="text" data-w="grid.title" value="${esc(g.title)}"></label>
        ${this._sensorField("grid.entity", g.entity, this.t("sensor"), "").replace('name="grid.entity"', 'name="grid.entity" data-w="grid.entity"')}
        <div class="f"><span>${esc(W.signQ)}</span><div class="opts">
          ${opt("sign", "minus", g.sign, W.signMinus)}${opt("sign", "plus", g.sign, W.signPlus)}${opt("sign", "unknown", g.sign, W.signUnknown, W.signUnknownText)}</div></div>
        ${g.sign === "plus" ? this._sensorField("grid.imp", g.imp, this.t("importCounter"), "", "cw-energy").replace('name="grid.imp"', 'name="grid.imp" data-w="grid.imp"') + this._sensorField("grid.exp", g.exp, this.t("exportCounter"), "", "cw-energy").replace('name="grid.exp"', 'name="grid.exp" data-w="grid.exp"') : ""}`;
    }
    if (w.step === 1) {
      const rows = w.units
        .map((u, i) => `<div class="wrow">
          <div class="grid2"><label class="f">${esc(this.t("name"))}<input type="text" data-w="units.${i}.title" value="${esc(u.title)}"></label>
          <label class="f">${esc(this.t("kind"))}<select data-w="units.${i}.mode"><option value="meter" ${u.mode === "meter" ? "selected" : ""}>${esc(W.withMeter)}</option><option value="rest" ${u.mode === "rest" ? "selected" : ""}>${esc(W.rest)}</option></select></label></div>
          ${u.mode === "meter" ? this._sensorField(`units.${i}.entity`, u.entity, this.t("sensor"), "").replace(`name="units.${i}.entity"`, `name="units.${i}.entity" data-w="units.${i}.entity"`) : ""}
          <div><button class="btn danger" data-del="units.${i}">${esc(W.remove)}</button></div></div>`)
        .join("");
      return `${this._powerList()}<h2>${esc(W.q1)}</h2><p class="muted">${esc(W.q1text)}</p>${rows}
        <div><button class="btn" id="wadd-unit">${esc(W.addUnit)}</button></div>`;
    }
    if (w.step === 2) {
      const where = (s, i) => {
        const o = [`<option value="grid" ${s.where === "grid" ? "selected" : ""}>${esc(W.whereGrid)}</option>`,
          ...w.units.map((u) => `<option value="${esc(u.key)}" ${s.where === u.key ? "selected" : ""}>${esc(this.t("wiz.whereUnit", { name: u.title }))}</option>`)];
        return `<select data-w="sources.${i}.where">${o.join("")}</select>`;
      };
      const rows = w.sources
        .map((s, i) => `<div class="wrow">
          <div class="grid2"><label class="f">${esc(this.t("name"))}<input type="text" data-w="sources.${i}.title" value="${esc(s.title)}"></label>
          <label class="f">${esc(this.t("kind"))}<select data-w="sources.${i}.kind">${["pv", "battery", "other"].map((k) => `<option value="${k}" ${s.kind === k ? "selected" : ""}>${esc(this.t(k))}</option>`).join("")}</select></label></div>
          ${this._sensorField(`sources.${i}.entity`, s.entity, this.t("sensor"), this.t("sensorHintSource")).replace(`name="sources.${i}.entity"`, `name="sources.${i}.entity" data-w="sources.${i}.entity"`)}
          <label class="check"><input type="checkbox" data-w="sources.${i}.invert" ${s.invert ? "checked" : ""}>${esc(this.t("invert"))}</label>
          <label class="f">${esc(this.t("attached"))}${where(s, i)}</label>
          <div><button class="btn danger" data-del="sources.${i}">${esc(W.remove)}</button></div></div>`)
        .join("");
      return `${this._powerList()}<h2>${esc(W.q2)}</h2><p class="muted">${esc(W.q2text)}</p>${rows}
        <div><button class="btn" id="wadd-source">${esc(W.addSource)}</button></div>`;
    }
    if (w.step === 3) {
      const shared = w.sources.map((s, i) => [s, i]).filter(([s]) => s.where === "grid");
      if (!shared.length) return `<h2>${esc(W.q3)}</h2><p class="muted">${esc(W.noShared)}</p>`;
      const even = w.units.length ? Math.round(100 / w.units.length) : 0;
      return `<h2>${esc(W.q3)}</h2>` + shared
        .map(([s, i]) => `<div class="wrow"><h3>${esc(s.title)}</h3><div class="opts">
          ${opt(`rule.${i}`, "fixed_surplus", s.rule, this.t("ruleFixedSurplus"))}${opt(`rule.${i}`, "fixed", s.rule, this.t("ruleFixed"))}${opt(`rule.${i}`, "proportional", s.rule, this.t("ruleProportional"))}</div>
          ${s.rule !== "proportional" ? `<div class="shares">${w.units.map((u) => {
            const v = s.shares[u.key] ?? s.shares[u.partyId] ?? even;
            return `<div class="share"><span>${esc(u.title)}</span><input type="range" min="0" max="100" data-w="sources.${i}.shares.${esc(u.key)}" value="${v}" aria-label="${esc(this.t("share"))} ${esc(u.title)}"><span><b data-sv="${i}.${esc(u.key)}">${v}</b> %</span></div>`;
          }).join("")}</div>` : ""}</div>`)
        .join("");
    }
    return `<h2>${esc(W.q4)}</h2><p class="muted">${esc(W.q4text)}</p><div class="box" id="wsum"></div>`;
  }

  _bindWizard(el) {
    const w = this._wizard;
    const W = this.L.wiz;
    const setPath = (path, value) => {
      const parts = path.split(".");
      let o = w;
      for (let i = 0; i < parts.length - 1; i++) {
        const k = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i];
        if (o[k] === undefined) o[k] = {};
        o = o[k];
      }
      o[parts[parts.length - 1]] = value;
    };
    el.querySelectorAll("[data-w]").forEach((inp) => {
      const ev = inp.type === "text" || inp.type === "range" ? "input" : "change";
      inp.addEventListener(ev, () => {
        const v = inp.type === "checkbox" ? inp.checked : inp.type === "range" ? Number(inp.value) : inp.value;
        setPath(inp.dataset.w, v);
        if (inp.type === "range") {
          const m = inp.dataset.w.match(/^sources\.(\d+)\.shares\.(.+)$/);
          const b = m && el.querySelector(`[data-sv="${m[1]}.${CSS.escape(m[2])}"]`);
          if (b) b.textContent = inp.value;
        }
        if (inp.tagName === "SELECT") this._renderWizard();
        else {
          this._refreshLiveInputs();
          this._renderWizardPreviewSoon();
        }
      });
    });
    el.querySelectorAll('input[type=radio]').forEach((r) =>
      r.addEventListener("change", () => {
        if (r.name === "sign") w.grid.sign = r.value;
        else if (r.name.startsWith("rule.")) w.sources[Number(r.name.slice(5))].rule = r.value;
        this._renderWizard();
      }));
    el.querySelectorAll("[data-del]").forEach((b) =>
      b.addEventListener("click", () => {
        const [list, i] = b.dataset.del.split(".");
        const [gone] = w[list].splice(Number(i), 1);
        if (list === "units") w.sources.forEach((s) => { if (s.where === gone.key) s.where = "grid"; });
        this._renderWizard();
      }));
    el.querySelector("#wadd-unit")?.addEventListener("click", () => {
      w.units.push({ key: newId("u"), title: `${this.t("unit")} ${w.units.length + 1}`, mode: "meter", entity: "", invert: false });
      this._renderWizard();
    });
    el.querySelector("#wadd-source")?.addEventListener("click", () => {
      w.sources.push({ key: newId("q"), title: this.t("pv"), kind: "pv", entity: "", invert: false, where: "grid", rule: "fixed_surplus", shares: {} });
      this._renderWizard();
    });
    el.querySelector("#wback")?.addEventListener("click", () => {
      w.step -= 1;
      w.error = "";
      this._renderWizard();
    });
    el.querySelector("#wnext")?.addEventListener("click", () => {
      w.error = this._wizardCheck();
      if (!w.error) w.step += 1;
      this._renderWizard();
    });
    el.querySelector("#wclose")?.addEventListener("click", () => {
      this._wizard = null;
      this._render();
    });
    el.querySelector("#wfinish")?.addEventListener("click", async (e) => {
      e.target.disabled = true;
      e.target.textContent = this.t("saving");
      try {
        await this._apply(this._wizardNodes());
        this._wizard = null;
        this._render();
      } catch (err) {
        w.error = this._errText(err.code || err.message || err);
        this._renderWizard();
      }
    });
  }

  _wizardCheck() {
    const w = this._wizard;
    const W = this.L.wiz;
    if (w.step === 0 && !w.grid.entity) return W.needSensor;
    if (w.step === 1) {
      if (!w.units.length) return W.needUnit;
      if (w.units.filter((u) => u.mode === "rest").length > 1) return W.oneRest;
      if (w.units.some((u) => u.mode === "meter" && !u.entity)) return W.needSensor;
    }
    if (w.step === 2 && w.sources.some((s) => !s.entity)) return W.needSensor;
    return "";
  }

  _renderWizardPreviewSoon() {
    clearTimeout(this._previewTimer);
    this._previewTimer = setTimeout(() => this._renderWizardPreview(), 400);
  }

  async _renderWizardPreview() {
    const box = this.shadowRoot.getElementById("wprev");
    const sum = this.shadowRoot.getElementById("wsum");
    if (!box || !this._wizard?.grid.entity) {
      if (box) box.innerHTML = "";
      return;
    }
    const nodes = this._wizardNodes();
    let res;
    try {
      res = await this._hass.callWS({ type: "commonwatt/preview", entry_id: this._entryId, nodes });
    } catch (e) {
      box.innerHTML = `<span class="err">${esc(e.message || e)}</span>`;
      return;
    }
    const r = res.result;
    const w = this._wizard;
    if (!w) return;
    const g = w.grid;
    const line = (cls, label, value) => `<div class="${cls}"><span>${esc(label)}</span><b>${value}</b></div>`;
    let html = line("", this.t("grid"), r ? fmtW(r.node_flow[g.id]) : esc(this._stateText(g.entity) ?? this.t("noData")));
    const srcLine = (s, cls) => {
      const sr = r?.sources[s.id];
      return line(cls, s.title, sr ? fmtW(sr.production) : "—");
    };
    for (const u of w.units) {
      const pr = r?.parties[u.partyId];
      html += line("l1", u.title, pr ? fmtW(pr.consumption) : "—");
      for (const s of w.sources.filter((x) => x.where === u.key)) html += srcLine(s, "l2");
    }
    for (const s of w.sources.filter((x) => x.where === "grid")) html += srcLine(s, "l1");
    if (res.error && w.step > 1) html += `<p class="err">${esc(this._errText(res.error))}</p>`;
    if (res.missing?.length) html += `<p class="err">${esc(this.t("missing"))}: ${res.missing.map(esc).join(", ")}</p>`;
    if (r) {
      const ok = Math.abs(r.balance_error) < 20;
      html += `<p class="${ok ? "muted" : "err"}">${esc(this.t(ok ? "balanceOk" : "balanceOff"))} · ${fmtW(r.balance_error)}</p>`;
    }
    box.innerHTML = html;
    if (sum) {
      let s = "";
      if (r) {
        for (const u of w.units) {
          const pr = r.parties[u.partyId];
          if (!pr) continue;
          s += `<div class="row"><span>${esc(u.title)}</span><b>${fmtW(pr.consumption)}</b></div>
            <div class="legend">${esc(this.t("fromOwn"))} ${fmtW(pr.own_used)} · ${esc(this.t("fromPv"))} ${fmtW(pr.shared_total)} · ${esc(this.t("fromGrid"))} ${fmtW(pr.grid)}</div>`;
        }
        for (const src of w.sources) {
          const sr = r.sources[src.id];
          if (sr) s += `<div class="row muted"><span>${esc(src.title)} · ${esc(this.t("feedIn"))}</span><span>${fmtW(sr.feed_in)}</span></div>`;
        }
      } else {
        s = `<span class="err">${esc(res.error ? this._errText(res.error) : (res.missing || []).join(", "))}</span>`;
      }
      sum.innerHTML = s;
    }
  }
}

customElements.define("commonwatt-panel", CommonWattPanel);
