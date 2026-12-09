/*
 * CommonWatt panel: graphical editor with live values.
 * Plain web component, no build step. Talks to the integration through the
 * commonwatt/* WebSocket commands.
 */

import { cwPlan, cwFlowSvg, cwFlowCss } from "./commonwatt-flow.js";

const TEXT = {
  de: {
    prices: {
      view: "Preise",
      title: "Preise",
      hint: "Alle Preise an einem Ort. Antippen zum Ändern.",
      what: "Was",
      now: "Gilt jetzt",
      origin: "Herkunft",
      planned: "Vorgemerkt",
      grid: "Netzbezug",
      forUnits: "für Wohnungen",
      forOwner: "für {name}",
      feedIn: "Einspeisung",
      fixed: "fest",
      entity: "Entität",
      entityFallback: "Entität (ohne Wert, fester Preis)",
      none: "kein Preis",
      from: "ab {day}: {price}",
      addChange: "+ Änderung",
      addPrice: "+ Preis",
      edit: "Ändern",
      modeFixed: "Fester Preis",
      modeEntity: "Aus Entität",
      price: "Preis",
      entityField: "Preis-Entität",
      entityHint: "Sensor oder Helfer mit dem aktuellen Preis (dynamischer Tarif, HT/NT). ct/kWh, €/kWh und €/MWh werden erkannt.",
      fallback: "Ersatzpreis",
      fallbackHint: "Gilt, solange die Entität keinen Wert hat. Leer lassen, wenn nicht nötig.",
      change: "Preisänderung vormerken",
      newPrice: "Neuer Preis",
      validFrom: "Gültig ab",
      changeHint: "Gilt ab 0:00 Uhr an diesem Tag. Bisherige Kosten bleiben unverändert.",
      clearChange: "Vormerkung löschen",
      empty: "Leer lassen = kein Preis, diese Energie kostet nichts.",
      sideHint: "Tippe auf einen Preis, um ihn zu ändern oder eine Preisänderung mit Datum vorzumerken.",
      costs: "Kosten {month}",
      revenue: "{name} · Erlös {month}",
      noCosts: "Sobald Preise eingetragen sind, stehen hier die Kosten des Monats.",
      badPrice: "Bitte eine Zahl eingeben.",
      needBoth: "Neuen Preis und Datum bitte zusammen eintragen.",
      needEntity: "Bitte eine Entität wählen.",
    },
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
    viewTree: "Zählerbaum",
    viewFlow: "Wer bekommt was",
    periodNow: "Jetzt",
    periodDay: "Heute",
    periodMonth: "Monat",
    periodYear: "Jahr",
    ownSources: "Eigene Quellen {name}",
    feedInNode: "Einspeisung",
    selfSupply: "Eigenversorgung",
    noStats: "Für diesen Zeitraum gibt es noch keine Werte. Die kWh-Zähler brauchen etwas Laufzeit.",
    charging: "lädt",
    discharging: "entlädt",
    idle: "ruht",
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
    maxPower: "Höchstleistung (W)",
    maxPowerHint: "Größere Werte gelten als Fehlmessung und werden verworfen. Leer: 100 kW.",
    prodCounter: "Zählerstand Erzeugung (optional)",
    consCounter: "Zählerstand Bezug der Quelle (optional)",
    counterHint: "Mit Zählerstand gleicht CommonWatt die kWh alle 5 Minuten mit dem Zähler ab.",
    balanceRest: "Rest-Zähler gleicht aus",
    balanceRestHint: "Messfehler landen beim berechneten Rest, die Bilanz ist deshalb immer 0.",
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
    prices: {
      view: "Prices",
      title: "Prices",
      hint: "All prices in one place. Tap to change.",
      what: "What",
      now: "Valid now",
      origin: "Source",
      planned: "Planned",
      grid: "Grid import",
      forUnits: "for units",
      forOwner: "for {name}",
      feedIn: "Feed-in",
      fixed: "fixed",
      entity: "entity",
      entityFallback: "entity (no value, fixed price)",
      none: "no price",
      from: "from {day}: {price}",
      addChange: "+ Change",
      addPrice: "+ Price",
      edit: "Change",
      modeFixed: "Fixed price",
      modeEntity: "From entity",
      price: "Price",
      entityField: "Price entity",
      entityHint: "Sensor or helper with the current price (dynamic tariff, peak/off-peak). ct/kWh, …/kWh and …/MWh are recognised.",
      fallback: "Fallback price",
      fallbackHint: "Applies while the entity has no value. Leave empty if not needed.",
      change: "Plan a price change",
      newPrice: "New price",
      validFrom: "Valid from",
      changeHint: "Applies from 00:00 on that day. Costs booked before stay unchanged.",
      clearChange: "Remove planned change",
      empty: "Empty = no price, this energy is free.",
      sideHint: "Tap a price to change it or to plan a price change with a date.",
      costs: "Costs {month}",
      revenue: "{name} · revenue {month}",
      noCosts: "Once prices are set, the month's costs show up here.",
      badPrice: "Please enter a number.",
      needBoth: "Enter the new price together with its date.",
      needEntity: "Please choose an entity.",
    },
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
    viewTree: "Meter tree",
    viewFlow: "Who gets what",
    periodNow: "Now",
    periodDay: "Today",
    periodMonth: "Month",
    periodYear: "Year",
    ownSources: "Own sources {name}",
    feedInNode: "Fed in",
    selfSupply: "Self-supply",
    noStats: "No values for this period yet. The kWh counters need some running time.",
    charging: "charging",
    discharging: "discharging",
    idle: "idle",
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
    maxPower: "Maximum power (W)",
    maxPowerHint: "Larger readings are treated as measurement errors and ignored. Empty: 100 kW.",
    prodCounter: "Production counter (optional)",
    consCounter: "Consumption counter of the source (optional)",
    counterHint: "With a counter, CommonWatt aligns the kWh with the meter every 5 minutes.",
    balanceRest: "Remainder meter balances",
    balanceRestHint: "Measurement errors end up in the calculated remainder, so the balance is always 0.",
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

// Material Design Icons (Apache 2.0), https://pictogrammers.com
const ICONS = {
 "grid": "M8.28,5.45L6.5,4.55L7.76,2H16.23L17.5,4.55L15.72,5.44L15,4H9L8.28,5.45M18.62,8H14.09L13.3,5H10.7L9.91,8H5.38L4.1,10.55L5.89,11.44L6.62,10H17.38L18.1,11.45L19.89,10.56L18.62,8M17.77,22H15.7L15.46,21.1L12,15.9L8.53,21.1L8.3,22H6.23L9.12,11H11.19L10.83,12.35L12,14.1L13.16,12.35L12.81,11H14.88L17.77,22M11.4,15L10.5,13.65L9.32,18.13L11.4,15M14.68,18.12L13.5,13.64L12.6,15L14.68,18.12Z",
 "meter": "M21 11C21 6.03 16.97 2 12 2S3 6.03 3 11C3 14.92 5.5 18.24 9 19.5V22H11V19.94C11.33 20 11.66 20 12 20S12.67 20 13 19.94V22H15V19.5C18.5 18.24 21 14.92 21 11M12 18C8.14 18 5 14.86 5 11S8.14 4 12 4 19 7.14 19 11 15.86 18 12 18M8 7H16V9H8V7M12.75 10L9.75 13L11 14.25L9.75 15.5L11.25 17L14.25 14L13 12.75L14.25 11.5L12.75 10Z",
 "unit": "M12 5.69L17 10.19V18H15V12H9V18H7V10.19L12 5.69M12 3L2 12H5V20H11V14H13V20H19V12H22",
 "rest": "M19.31 18.9C19.75 18.21 20 17.38 20 16.5C20 14 18 12 15.5 12S11 14 11 16.5 13 21 15.5 21C16.37 21 17.19 20.75 17.88 20.32L21 23.39L22.39 22L19.31 18.9M15.5 19C14.12 19 13 17.88 13 16.5S14.12 14 15.5 14 18 15.12 18 16.5 16.88 19 15.5 19M5 20V12H2L12 3L22 12H20.18C19.33 11.11 18.23 10.47 17 10.18L12 5.69L7 10.19V18H9.18C9.35 18.72 9.64 19.39 10.03 20H5Z",
 "pv": "M20 12H4L2 22H22L20 12M18.36 14L18.76 16H13V14H18.36M11 14V16H5.24L5.64 14H11M4.84 18H11V20H4.44L4.84 18M13 20V18H19.16L19.56 20H13M11 8H13V11H11V8M15.76 7.21L17.18 5.79L19.3 7.91L17.89 9.33L15.76 7.21M4.71 7.91L6.83 5.79L8.24 7.21L6.12 9.33L4.71 7.91M3 2H6V4H3V2M18 2H21V4H18V2M12 7C14.76 7 17 4.76 17 2H15C15 3.65 13.65 5 12 5S9 3.65 9 2H7C7 4.76 9.24 7 12 7Z",
 "battery": "M15 9H16V7.5H20V9H21C21.55 9 22 9.45 22 10V21C22 21.55 21.55 22 21 22H15C14.45 22 14 21.55 14 21V10C14 9.45 14.45 9 15 9M16 11V14H20V11H16M12 5.69L7 10.19V18H12V20H5V12H2L12 3L14.78 5.5H14V7.17L13.76 7.27L12 5.69Z",
 "other": "M11 9.47V11H14.76L13 14.53V13H9.24L11 9.47M13 1L6 15H11V23L18 9H13V1Z",
 "house": "M5 20V12H2L12 3L22 12H19V20H5M12 5.69L7 10.19V18H17V10.19L12 5.69M11.5 18V14H9L12.5 7V11H15L11.5 18Z"
};

const icon = (name, cls = "ic") =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name] || ICONS.other}"/></svg>`;

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const fmtW = (v) => {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  const a = Math.abs(v);
  return a >= 1000 ? `${(v / 1000).toFixed(2).replace(".", ",")} kW` : `${Math.round(v)} W`;
};

let newCounter = 0;
const newId = (p) => `new:${p}${Date.now().toString(36)}${newCounter++}`;

// the tree view uses the card's three-tier layout with the panel's larger boxes
const PANEL_GEOMETRY = {
  nw: 200, sw: 176, gap: 40, side: 48,
  netH: 92, unitH: 148, srcH: 92,
  busGrid: 40, unitY: 172, busShared: 52, srcGap: 120, chain: 40,
};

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
.treewrap{position:relative;margin:0 auto}
.links{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}
.card.abs{position:absolute;overflow:hidden;z-index:1}
${cwFlowCss("var(--primary-background-color,#fafafa)")}
.card{width:200px;text-align:left;padding:12px;border-radius:12px;border:1px solid var(--cw-line);background:var(--card-background-color,#fff);position:relative;color:var(--primary-text-color)}
.card:hover{border-color:var(--secondary-text-color)}
.card.sel{outline:3px solid var(--primary-color);outline-offset:2px}
.card.grid{border-width:2px}
.card.rest{border-style:dashed}
.card.src-shared{background:var(--cw-teal-tint);border-color:var(--cw-teal)}
.card.src-private{background:var(--cw-amber-tint);border-color:var(--cw-amber)}
.card.bad{border-color:var(--cw-red)}
.card.small{width:176px;padding:10px}
.row{display:flex;justify-content:space-between;align-items:center;gap:6px}
.cname{font-size:14px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center;gap:6px;min-width:0}
.cname span{overflow:hidden;text-overflow:ellipsis}
.ic{width:20px;height:20px;flex:none;fill:var(--secondary-text-color,#5b6b66)}
.card.grid .ic{fill:var(--primary-text-color,#1b2421)}
.card.src-shared .ic{fill:#0F6E56}
.card.src-private .ic{fill:#BA7517}
.unit-ic .ic{fill:#534AB7}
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
input[type=text],input[type=number],input[type=date],select{box-sizing:border-box;font:inherit;font-size:14px;padding:10px;border-radius:8px;border:1px solid var(--cw-line);background:var(--card-background-color);color:var(--primary-text-color);width:100%}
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
.flowin{position:absolute;top:0;left:50%;transform:translateX(-50%);height:20px;display:flex;gap:2px;z-index:1}
.flowin i,.netbar i{display:block;height:100%;border-radius:2px}
.f-grid{background:repeating-linear-gradient(180deg,#8A9893 0 8px,#C9D3CF 8px 14px)}
.f-sh{background:repeating-linear-gradient(180deg,#1D9E75 0 8px,#9FE1CB 8px 14px)}
.f-own{background:repeating-linear-gradient(180deg,#BA7517 0 8px,#FAC775 8px 14px)}
@keyframes cwd{from{background-position:0 0}to{background-position:0 14px}}
@keyframes cwu{from{background-position:0 14px}to{background-position:0 0}}
@media (prefers-reduced-motion:no-preference){.dn i{animation:cwd .9s linear infinite}.up i{animation:cwu .9s linear infinite}}
.netlabel{font-size:12px;color:var(--secondary-text-color)}
.netbar{height:20px;display:flex;gap:2px}
.seg{display:flex;border:1px solid var(--cw-line);border-radius:8px;overflow:hidden}
.seg button{min-height:36px;padding:0 12px;border:0;background:var(--card-background-color);color:var(--primary-text-color);font-size:13px}
.seg button.on{background:var(--cw-teal);color:#fff;font-weight:500}
.flowview{max-width:1000px;margin:0 auto;display:flex;flex-direction:column;gap:14px}
.sankey{background:var(--card-background-color);border:1px solid var(--cw-line);border-radius:14px;padding:12px}
.sankey svg text{fill:var(--primary-text-color)}
.sankey svg text.q{fill:var(--secondary-text-color)}
.kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.kpi{padding:12px;border-radius:12px;background:var(--card-background-color);border:1px solid var(--cw-line)}
.kpi b{display:block;font-size:22px;font-weight:500}
@media (max-width:600px){.kpis{grid-template-columns:minmax(0,1fr)}}
@keyframes cwdash{to{stroke-dashoffset:-48}}
@media (prefers-reduced-motion:no-preference){.sk-flow{animation:cwdash 1.2s linear infinite}}
.ptable{background:var(--card-background-color);border:1px solid var(--cw-line);border-radius:14px;overflow-x:auto}
.ptable table{width:100%;border-collapse:collapse;font-size:14px;min-width:520px}
.ptable th{text-align:left;font-weight:500;font-size:12px;color:var(--secondary-text-color);padding:12px 14px}
.ptable td{padding:10px 14px;border-top:1px solid var(--cw-line)}
.ptable tr.on td{background:var(--cw-teal-tint)}
.pdot{display:inline-block;width:10px;height:10px;border-radius:99px;margin-right:10px;vertical-align:middle;flex:none}
.plink{background:none;border:0;padding:0;color:inherit;text-align:left;min-height:36px;display:flex;align-items:center}
.linkbtn{background:none;border:0;padding:0;color:var(--cw-teal);font-size:13px;min-height:36px}
.pchip{padding:4px 10px;border-radius:99px;background:var(--cw-teal-tint);font-size:12px;white-space:nowrap}
.pin{display:flex;align-items:center;gap:8px;min-width:0}.pin input{flex:1;min-width:0;width:100%}
.box .linkbtn{align-self:flex-start}
.mini2{display:flex;flex-wrap:wrap;gap:10px}.mini2 label{flex:1 1 140px;min-width:0}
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
    this._view = "tree";
    this._period = "now";
    this._stats = null;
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
    if (this._view === "flow") {
      if (this._period === "now") this._renderFlow();
      return;
    }
    if (this._view === "prices") {
      this._renderPrices();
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
    if (this._view === "prices") {
      root.innerHTML = `<style>${STYLE}</style><div class="app">${this._headerHTML(true)}
        <div class="body"><main id="prices"></main><aside id="pside"></aside></div></div>`;
      this._bindHeader();
      this._pSig = null;
      this._pStats = null;
      this._renderPrices();
      this._renderPriceSide();
      return;
    }
    if (this._view === "flow") {
      root.innerHTML = `<style>${STYLE}</style><div class="app">${this._headerHTML(true)}
        <div class="body"><main id="flow"></main></div></div>`;
      this._bindHeader();
      this._renderFlow();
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
    const viewSeg = withTools && !this._wizard
      ? `<div class="seg" role="group" aria-label="Ansicht">
          <button data-view="tree" class="${this._view === "tree" ? "on" : ""}">${esc(this.t("viewTree"))}</button>
          <button data-view="flow" class="${this._view === "flow" ? "on" : ""}">${esc(this.t("viewFlow"))}</button>
          <button data-view="prices" class="${this._view === "prices" ? "on" : ""}">${esc(this.t("prices.view"))}</button></div>`
      : "";
    const tools = withTools && !this._wizard
      ? this._view === "prices" ? `<div class="tools">${viewSeg}</div>` : `<div class="tools">${viewSeg}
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
    r.querySelectorAll("[data-view]").forEach((b) =>
      b.addEventListener("click", () => {
        this._view = b.dataset.view;
        this._draft = null;
        this._priceEdit = null;
        this._sel = null;
        this._render();
      }));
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
      const rest = this._nodes.some((n) => n.type === "meter" && n.data.kind === "virtual");
      chips.push(rest && ok
        ? `<span class="chip" title="${esc(this.t("balanceRestHint"))}">${esc(this.t("balanceRest"))}</span>`
        : `<span class="chip ${ok ? "" : "warn"}">${esc(this.t(ok ? "balanceOk" : "balanceOff"))} · ${fmtW(res.balance_error)} ${esc(this.t("deviation"))}</span>`);
    }
    for (const m of this._live.missing || []) {
      chips.push(`<span class="chip warn">${esc(this.t("missing"))}: ${esc(m)}</span>`);
    }
    if (this._live.error) chips.push(`<span class="chip warn">${esc(this._errText(this._live.error))}</span>`);
    const plan = cwPlan(nodes, res, this._building?.storage || {}, fmtW, PANEL_GEOMETRY);
    const place = (x, top, w, h) => `style="left:${x - w / 2}px;top:${top}px;width:${w}px;height:${h}px"`;
    const g = plan.g;
    const boxes = [
      this._meterHTML(root, nodes, place(plan.net.x, 0, g.nw, g.netH)),
      ...plan.units.map((u) => this._meterHTML(u.meter, nodes, place(u.x, plan.unitTop, g.nw, g.unitH))),
      ...plan.boxes.map((b) => (b.kind === "bat"
        ? this._batteryHTML(b, place(b.x, b.top, b.w, b.h))
        : this._sourceHTML(b.s, place(b.x, b.top, b.w, b.h), b.value))),
    ];
    el.innerHTML = `<div class="treewrap" style="width:${plan.W}px;height:${plan.H}px">${cwFlowSvg(plan, fmtW)}${boxes.join("")}</div><div class="status">${chips.join("")}</div>`;
    el.querySelectorAll("[data-id]").forEach((c) =>
      c.addEventListener("click", () => this._select(c.dataset.id)));
  }

  _meterHTML(meter, nodes, pos) {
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
      body = `<div class="row"><span class="cname">${icon("grid")}<span>${esc(meter.title)}</span></span></div>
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
      const ic = party ? `<span class="unit-ic">${icon(isRest ? "rest" : "unit")}</span>` : icon("meter");
      body = `<div class="row"><span class="cname">${ic}<span>${esc(title)}</span></span></div>
        <div class="val">${bad ? esc(this.t("noData")) : fmtW(value)}</div>
        <div class="sub">${esc(isRest ? this.t("computed") : meter.data.power_entity || "")}</div>${bar}`;
    }
    const cls = `card${isRoot ? " grid" : ""}${isRest ? " rest" : ""}${bad ? " bad" : ""}${sel}`;
    return `<button class="${cls} abs" ${pos} data-id="${esc(meter.id)}">${body}</button>`;
  }

  _sourceHTML(src, pos, value) {
    const res = this._live.result;
    const sr = res ? res.sources[src.id] : null;
    const shared = src.data.ownership === "shared";
    const bad = this._isMissing(src.data.power_entity);
    const sel = this._sel === src.id ? " sel" : "";
    const kind = { pv: this.t("pv"), battery: this.t("battery"), other: this.t("other") }[src.data.source_kind || "pv"];
    return `<button class="card small abs src-${shared ? "shared" : "private"}${bad ? " bad" : ""}${sel}" ${pos} data-id="${esc(src.id)}">
      <div class="row"><span class="cname">${icon(src.data.source_kind || "pv")}<span>${esc(src.title)}</span></span></div>
      <div class="val">${bad ? esc(this.t("noData")) : fmtW(value ?? (sr ? sr.production : null))}</div>
      <div class="sub"><span class="badge ${shared ? "shared" : "private"}">${esc(this.t(shared ? "shared" : "private"))}</span> ${esc(kind)}${sr && sr.feed_in > 1 ? ` · ${esc(this.t("feedIn"))} ${fmtW(sr.feed_in)}` : ""}${sr && sr.production < -1 ? ` · ${esc(this.t("charging"))}` : ""}</div></button>`;
  }

  _batteryHTML(b, pos) {
    const { power, soc } = b.bat;
    let sub = "";
    if (power !== null) {
      sub = power >= 1 ? `${this.t("charging")} ${fmtW(power)}`
        : power <= -1 ? `${this.t("discharging")} ${fmtW(-power)}` : this.t("idle");
    }
    const sel = this._sel === b.s.id ? " sel" : "";
    return `<button class="card small abs src-private${sel}" ${pos} data-id="${esc(b.s.id)}">
      <div class="row"><span class="cname">${icon("battery")}<span>${esc(this.t("battery"))}</span></span></div>
      <div class="val">${soc === null ? "—" : `${Math.round(soc)} %`}</div>
      <div class="sub">${esc(b.s.title)}${sub ? ` · ${esc(sub)}` : ""}</div></button>`;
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

  _readMaxPower(val, data) {
    const el = val("max_power");
    if (!el) return;
    const v = parseFloat(el.value);
    if (v > 0) data.max_power = v;
    else delete data.max_power;
  }

  _maxPowerField(value) {
    return `<label class="f">${esc(this.t("maxPower"))}<input type="number" name="max_power" min="1" step="1" inputmode="numeric" value="${value ?? ""}"><span class="muted">${esc(this.t("maxPowerHint"))}</span></label>`;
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
      ${role !== "rest" ? this._maxPowerField(m.data.max_power) : ""}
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
    return `${this._powerList()}${this._energyList()}
      <h2>${esc(s.title)}</h2>
      <label class="f">${esc(this.t("name"))}<input type="text" name="title" value="${esc(s.title)}"></label>
      <label class="f">${esc(this.t("kind"))}<select name="source_kind">
        ${["pv", "battery", "other"].map((k) => `<option value="${k}" ${s.data.source_kind === k ? "selected" : ""}>${esc(this.t(k))}</option>`).join("")}</select></label>
      ${this._sensorField("power_entity", s.data.power_entity, this.t("sensor"), this.t("sensorHintSource"))}
      <label class="check"><input type="checkbox" name="invert" ${s.data.invert ? "checked" : ""}>${esc(this.t("invert"))}</label>
      ${this._maxPowerField(s.data.max_power)}
      ${this._sensorField("production_energy_entity", s.data.production_energy_entity, this.t("prodCounter"), this.t("counterHint"), "cw-energy")}
      ${this._sensorField("consumption_energy_entity", s.data.consumption_energy_entity, this.t("consCounter"), "", "cw-energy")}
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
      this._readMaxPower(val, m.data);
      if (d.party) d.party.title = title;
    } else {
      const s = d.node;
      s.title = title;
      s.data.source_kind = val("source_kind").value;
      s.data.power_entity = val("power_entity").value.trim();
      s.data.invert = val("invert").checked;
      this._readMaxPower(val, s.data);
      for (const k of ["production_energy_entity", "consumption_energy_entity"]) {
        const v = val(k)?.value.trim();
        if (v) s.data[k] = v;
        else delete s.data[k];
      }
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

  // ---------- prices view ----------
  get _cents() {
    return (this._hass.config?.currency || "EUR") === "EUR";
  }
  get _priceUnit() {
    return this._cents ? "ct/kWh" : `${this._hass.config?.currency || ""}/kWh`;
  }
  get _lang() {
    return this._hass.locale?.language || this._hass.language || "de";
  }
  // stored prices are currency per kWh, the panel shows ct/kWh for euro
  _toShown(v) {
    if (v === null || v === undefined || v === "") return "";
    const n = Number(v) * (this._cents ? 100 : 1);
    return String(Math.round(n * 10000) / 10000).replace(".", this._lang.startsWith("de") ? "," : ".");
  }
  _fromShown(text) {
    const t = String(text ?? "").trim().replace(",", ".");
    if (!t) return null;
    const n = Number(t);
    if (!Number.isFinite(n)) return NaN;
    return Math.round((n / (this._cents ? 100 : 1)) * 1e8) / 1e8;
  }
  _fmtPrice(v) {
    if (v === null || v === undefined) return "—";
    const n = v * (this._cents ? 100 : 1);
    return `${n.toLocaleString(this._lang, { maximumFractionDigits: this._cents ? 2 : 4 })} ${this._priceUnit}`;
  }
  _fmtMoney(v) {
    if (v === null || v === undefined) return "—";
    return v.toLocaleString(this._lang, { style: "currency", currency: this._hass.config?.currency || "EUR" });
  }
  _today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  _fmtDay(iso) {
    const [y, m, d] = String(iso).split("-").map(Number);
    if (!y || !m || !d) return String(iso);
    return new Date(y, m - 1, d).toLocaleDateString(this._lang, { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  _entityPrice(entityId) {
    const st = entityId && this._hass.states[entityId];
    if (!st) return null;
    const v = parseFloat(st.state);
    if (Number.isNaN(v)) return null;
    const u = String(st.attributes.unit_of_measurement || "").toLowerCase().replace(/\s/g, "");
    let f = u.endsWith("/mwh") ? 0.001 : u.endsWith("/wh") ? 1000 : 1;
    if (/^(ct|cent|¢|c\/)/.test(u)) f /= 100;
    return v * f;
  }
  _priceRows() {
    const nodes = this._nodes;
    const rows = [];
    const root = this._rootMeter();
    if (root) rows.push({ node: root, key: "price", ent: "price_entity", label: this.t("prices.grid"), color: "#3B6FB6" });
    const colors = { pv: "#E8890C", battery: "#1F9E8F", other: "#8A9893" };
    for (const src of this._byType(nodes, "source")) {
      const color = colors[src.data.source_kind] || colors.other;
      const owner = src.data.ownership === "shared" ? null : this._node(src.data.owner);
      const who = owner ? this.t("prices.forOwner", { name: owner.title }) : this.t("prices.forUnits");
      rows.push({ node: src, key: "price", ent: "price_entity", label: `${src.title} · ${who}`, color });
      rows.push({ node: src, key: "feed_in_price", ent: "feed_in_price_entity", label: `${src.title} · ${this.t("prices.feedIn")}`, color });
    }
    return rows;
  }
  _rowState(row) {
    const d = row.node.data;
    const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
    const fixed = num(d[row.key]);
    const next = num(d[`${row.key}_next`]);
    const from = d[`${row.key}_from`] || null;
    const started = next !== null && from && this._today() >= from;
    const fixedNow = started ? next : fixed;
    const entity = d[row.ent] || null;
    const entVal = entity ? this._entityPrice(entity) : null;
    const current = entVal ?? fixedNow;
    const origin = entity ? (entVal !== null ? "entity" : current !== null ? "entityFallback" : "none")
      : current !== null ? "fixed" : "none";
    const pending = next !== null && from && !started ? { next, from } : null;
    return { current, origin, pending, entity, fixed, next, from };
  }

  _renderPrices() {
    const el = this.shadowRoot.getElementById("prices");
    if (!el) return;
    const rows = this._priceRows();
    const states = rows.map((r) => this._rowState(r));
    const sig = JSON.stringify([this._nodes, states.map((s) => s.current), this._priceEdit?.i]);
    if (sig === this._pSig) return;
    this._pSig = sig;
    this._pRows = rows;
    const body = rows.map((r, i) => {
      const st = states[i];
      const planned = st.pending
        ? `<span class="pchip">${esc(this.t("prices.from", { day: this._fmtDay(st.pending.from), price: this._fmtPrice(st.pending.next) }))}</span>`
        : `<button class="linkbtn" data-prow="${i}" data-pfocus="change">${esc(this.t(st.origin === "none" ? "prices.addPrice" : "prices.addChange"))}</button>`;
      return `<tr class="${this._priceEdit?.i === i ? "on" : ""}">
        <td><button class="plink" data-prow="${i}"><span class="pdot" style="background:${r.color}"></span>${esc(r.label)}</button></td>
        <td><b>${st.current === null ? `<span class="muted">${esc(this.t("prices.none"))}</span>` : esc(this._fmtPrice(st.current))}</b></td>
        <td class="muted">${esc(st.origin === "none" ? "–" : this.t(`prices.${st.origin}`))}</td>
        <td>${planned}</td></tr>`;
    }).join("");
    el.innerHTML = `<div class="flowview">
      <div class="row"><h2>${esc(this.t("prices.title"))}</h2></div>
      <p class="muted">${esc(this.t("prices.hint"))}</p>
      <div class="ptable"><table>
        <thead><tr><th>${esc(this.t("prices.what"))}</th><th>${esc(this.t("prices.now"))}</th><th>${esc(this.t("prices.origin"))}</th><th>${esc(this.t("prices.planned"))}</th></tr></thead>
        <tbody>${body}</tbody></table></div>
      <div id="pcost">${this._priceCostsHTML()}</div></div>`;
    el.querySelectorAll("[data-prow]").forEach((b) =>
      b.addEventListener("click", () => {
        const i = Number(b.dataset.prow);
        const st = this._rowState(this._pRows[i]);
        this._priceEdit = { i, mode: st.entity ? "entity" : "fixed", focus: b.dataset.pfocus || "price" };
        this._pSig = null;
        this._renderPrices();
        this._renderPriceSide();
      }));
    if (!this._pStats) this._loadPriceStats();
  }

  _priceCostsHTML() {
    const tiles = this._pStats?.tiles;
    if (!tiles) return `<div class="kpis"><div class="kpi"><span class="muted">…</span></div></div>`;
    if (!tiles.length) return `<p class="muted">${esc(this.t("prices.noCosts"))}</p>`;
    return `<div class="kpis">${tiles
      .map((t) => `<div class="kpi"><span class="muted">${esc(t.label)}</span><b>${esc(this._fmtMoney(t.value))}</b></div>`)
      .join("")}</div>`;
  }

  async _loadPriceStats() {
    this._pStats = { tiles: null };
    const ent = this._building?.entities || {};
    const e = this._entryId;
    const month = new Date().toLocaleDateString(this._lang, { month: "long" });
    const want = [];
    for (const p of this._byType(this._nodes, "party")) {
      want.push({ label: `${p.title} · ${this.t("prices.costs", { month })}`, uids: [`${e}_${p.id}_cost_total`] });
    }
    for (const s of this._byType(this._nodes, "source")) {
      want.push({ label: this.t("prices.revenue", { name: s.title, month }), uids: [`${e}_${s.id}_revenue_sales`, `${e}_${s.id}_revenue_feed_in`] });
    }
    const change = async (sid) => {
      try {
        const r = await this._hass.callWS({ type: "recorder/statistic_during_period", statistic_id: sid, calendar: { period: "month" }, types: ["change"] });
        return r?.change ?? 0;
      } catch (err) {
        return 0;
      }
    };
    const tiles = [];
    for (const w of want) {
      const sids = w.uids.map((u) => ent[u]).filter(Boolean);
      if (!sids.length) continue;
      const values = await Promise.all(sids.map(change));
      tiles.push({ label: w.label, value: values.reduce((a, b) => a + b, 0) });
    }
    this._pStats = { tiles };
    const box = this.shadowRoot.getElementById("pcost");
    if (box) box.innerHTML = this._priceCostsHTML();
  }

  _priceEntityList() {
    return this._entityList("cw-price", (s) =>
      /^(sensor|input_number|number)\./.test(s.entity_id) &&
      (s.entity_id.startsWith("input_number.") || /\/(k|m)?wh$/i.test(String(s.attributes.unit_of_measurement || "").replace(/\s/g, ""))));
  }

  _renderPriceSide() {
    const el = this.shadowRoot.getElementById("pside");
    if (!el) return;
    const pe = this._priceEdit;
    const row = pe && this._pRows?.[pe.i];
    if (!row) {
      el.innerHTML = `<h2>${esc(this.t("prices.title"))}</h2><p class="muted">${esc(this.t("prices.sideHint"))}</p>`;
      return;
    }
    const st = this._rowState(row);
    const unit = esc(this._priceUnit);
    const priceField = (name, label, value, hint) => `<label class="f">${esc(label)}
      <span class="pin"><input type="text" name="${name}" inputmode="decimal" autocomplete="off" value="${esc(this._toShown(value))}"><span class="muted">${unit}</span></span>
      ${hint ? `<span class="muted">${esc(hint)}</span>` : ""}</label>`;
    const fixedPart = pe.mode === "fixed"
      ? priceField("p", this.t("prices.price"), st.fixed, this.t("prices.empty"))
      : `${this._priceEntityList()}<label class="f">${esc(this.t("prices.entityField"))}
          <span class="inp"><input type="text" name="pe" list="cw-price" autocomplete="off" spellcheck="false" value="${esc(st.entity || "")}"></span>
          <span class="muted">${esc(this.t("prices.entityHint"))}</span></label>
         ${priceField("p", this.t("prices.fallback"), st.fixed, this.t("prices.fallbackHint"))}`;
    el.innerHTML = `<h2>${esc(row.label)}</h2>
      <div class="seg" role="group" aria-label="${esc(this.t("prices.origin"))}">
        <button data-pmode="fixed" class="${pe.mode === "fixed" ? "on" : ""}">${esc(this.t("prices.modeFixed"))}</button>
        <button data-pmode="entity" class="${pe.mode === "entity" ? "on" : ""}">${esc(this.t("prices.modeEntity"))}</button></div>
      ${fixedPart}
      <div class="box"><b>${esc(this.t("prices.change"))}</b>
        <div class="mini2">
          <label class="f">${esc(this.t("prices.newPrice"))}<span class="pin"><input type="text" name="pn" inputmode="decimal" autocomplete="off" value="${esc(this._toShown(st.next))}"><span class="muted">${unit}</span></span></label>
          <label class="f">${esc(this.t("prices.validFrom"))}<input type="date" name="pd" value="${esc(st.from || "")}"></label>
        </div>
        <span class="muted">${esc(this.t("prices.changeHint"))}</span>
        ${st.next !== null || st.from ? `<button class="linkbtn" id="pclear">${esc(this.t("prices.clearChange"))}</button>` : ""}
      </div>
      <div class="err" id="ferr"></div>
      <div class="actions">
        <button class="btn primary" id="psave">${esc(this.t("save"))}</button>
        <button class="btn" id="pcancel">${esc(this.t("cancel"))}</button></div>`;
    el.querySelectorAll("[data-pmode]").forEach((b) =>
      b.addEventListener("click", () => {
        pe.mode = b.dataset.pmode;
        this._renderPriceSide();
      }));
    el.querySelector("#pclear")?.addEventListener("click", () => {
      el.querySelector('[name="pn"]').value = "";
      el.querySelector('[name="pd"]').value = "";
    });
    el.querySelector("#pcancel").addEventListener("click", () => {
      this._priceEdit = null;
      this._pSig = null;
      this._renderPrices();
      this._renderPriceSide();
    });
    el.querySelector("#psave").addEventListener("click", () => this._savePrice(el, row));
    el.querySelector(pe.focus === "change" ? '[name="pn"]' : '[name="p"]')?.focus();
  }

  async _savePrice(el, row) {
    const err = el.querySelector("#ferr");
    const val = (n) => el.querySelector(`[name="${n}"]`)?.value ?? "";
    const price = this._fromShown(val("p"));
    const next = this._fromShown(val("pn"));
    const from = val("pd").trim();
    if (Number.isNaN(price) || Number.isNaN(next)) {
      err.textContent = this.t("prices.badPrice");
      return;
    }
    if ((next === null) !== !from) {
      err.textContent = this.t("prices.needBoth");
      return;
    }
    const entity = this._priceEdit.mode === "entity" ? val("pe").trim() : "";
    if (this._priceEdit.mode === "entity" && !entity) {
      err.textContent = this.t("prices.needEntity");
      return;
    }
    const nodes = this._nodes.map((n) => structuredClone(n));
    const d = nodes.find((n) => n.id === row.node.id).data;
    const put = (k, v) => {
      if (v === null || v === "") delete d[k];
      else d[k] = v;
    };
    put(row.key, price);
    put(row.ent, entity);
    put(`${row.key}_next`, next);
    put(`${row.key}_from`, from);
    const btn = el.querySelector("#psave");
    btn.disabled = true;
    btn.textContent = this.t("saving");
    try {
      await this._apply(nodes);
      this._priceEdit = null;
      this._pSig = null;
      this._pStats = null;
      this._renderPriceSide();
    } catch (e) {
      err.textContent = this._errText(e.code || e.message || e);
      btn.disabled = false;
      btn.textContent = this.t("save");
    }
  }

  // ---------- flow view (who gets what) ----------
  _flowData() {
    const nodes = this._nodes;
    const parties = this._byType(nodes, "party");
    const sources = this._byType(nodes, "source");
    const shared = sources.filter((x) => x.data.ownership === "shared");
    if (this._period === "now") {
      const r = this._live.result;
      if (!r) return null;
      const P = {};
      for (const p of parties) {
        const pr = r.parties[p.id];
        if (pr) P[p.id] = { grid: pr.grid, own: pr.own_used, export: pr.export, shared: { ...pr.shared } };
      }
      const S = {};
      for (const src of sources) {
        const sr = r.sources[src.id];
        if (sr) S[src.id] = { feed_in: sr.feed_in };
      }
      return { unit: "W", P, S, parties, shared, balance: r.balance_error };
    }
    if (!this._stats || this._stats.period !== this._period) return undefined;
    return { unit: "kWh", ...this._stats.data, parties, shared, balance: null };
  }

  async _loadStats() {
    const period = this._period;
    const ent = this._building.entities || {};
    const e = this._entryId;
    const parties = this._byType(this._nodes, "party");
    const sources = this._byType(this._nodes, "source");
    const shared = sources.filter((x) => x.data.ownership === "shared");
    const want = [];
    for (const p of parties) {
      want.push([p.id, "grid", `${e}_${p.id}_energy_grid`]);
      want.push([p.id, "own", `${e}_${p.id}_energy_own_used`]);
      want.push([p.id, "export", `${e}_${p.id}_energy_export`]);
      for (const src of shared) want.push([p.id, `shared:${src.id}`, `${e}_${p.id}_energy_shared_${src.id}`]);
    }
    for (const src of sources) want.push([src.id, "feed_in", `${e}_${src.id}_energy_feed_in`]);
    const calls = want.map(async ([owner, what, uid]) => {
      const sid = ent[uid];
      if (!sid) return [owner, what, 0];
      try {
        const r = await this._hass.callWS({ type: "recorder/statistic_during_period", statistic_id: sid, calendar: { period }, types: ["change"] });
        return [owner, what, r?.change ?? 0];
      } catch (err) {
        return [owner, what, 0];
      }
    });
    const rows = await Promise.all(calls);
    const P = {};
    const S = {};
    for (const [owner, what, v] of rows) {
      if (what === "feed_in") {
        S[owner] = { feed_in: v };
        continue;
      }
      P[owner] = P[owner] || { grid: 0, own: 0, export: 0, shared: {} };
      if (what.startsWith("shared:")) P[owner].shared[what.slice(7)] = v;
      else P[owner][what] = v;
    }
    if (this._period === period) {
      this._stats = { period, data: { P, S } };
      this._renderFlow();
    }
  }

  _fmt(v, unit) {
    if (v === null || v === undefined) return "—";
    if (unit === "W") return fmtW(v);
    return `${(Math.round(v * 100) / 100).toLocaleString(this._hass.locale?.language || "de", { maximumFractionDigits: 2 })} kWh`;
  }

  _renderFlow() {
    const el = this.shadowRoot.getElementById("flow");
    if (!el) return;
    const periods = [["now", "periodNow"], ["day", "periodDay"], ["month", "periodMonth"], ["year", "periodYear"]];
    const seg = `<div class="seg" role="group" aria-label="Zeitraum">${periods
      .map(([k, l]) => `<button data-period="${k}" class="${this._period === k ? "on" : ""}">${esc(this.t(l))}</button>`).join("")}</div>`;
    const d = this._flowData();
    let body;
    if (d === undefined) {
      body = `<div class="sankey"><p class="muted">…</p></div>`;
      this._loadStats();
    } else if (d === null) {
      body = `<div class="sankey"><p class="muted">${esc(this._errText(this._live.error || "not_calculated"))}</p></div>`;
    } else {
      body = this._sankeyHTML(d);
    }
    el.innerHTML = `<div class="flowview"><div class="row"><h2>${esc(this.t("viewFlow"))}</h2>${seg}</div>${body}</div>`;
    el.querySelectorAll("[data-period]").forEach((b) =>
      b.addEventListener("click", () => {
        this._period = b.dataset.period;
        this._stats = null;
        this._renderFlow();
      }));
  }

  _sankeyHTML(d) {
    const { unit, P, S, parties, shared } = d;
    const name = (id) => this._node(id)?.title || id;
    const left = [];
    const right = [];
    const links = [];
    const feedId = "__feed__";
    let feedTotal = 0;
    for (const src of shared) {
      for (const p of parties) {
        const v = P[p.id]?.shared?.[src.id] || 0;
        if (v > 0) links.push([src.id, p.id, v, "sh"]);
      }
      const f = S[src.id]?.feed_in || 0;
      if (f > 0) { links.push([src.id, feedId, f, "sh"]); feedTotal += f; }
    }
    for (const p of parties) {
      const g = P[p.id]?.grid || 0;
      if (g > 0) links.push(["__grid__", p.id, g, "gr"]);
    }
    for (const p of parties) {
      const own = P[p.id]?.own || 0;
      const ex = P[p.id]?.export || 0;
      if (own > 0) links.push([`own:${p.id}`, p.id, own, "own"]);
      if (ex > 0) { links.push([`own:${p.id}`, feedId, ex, "own"]); feedTotal += ex; }
    }
    const sum = (id, side) => links.filter((l) => (side ? l[1] : l[0]) === id).reduce((a, l) => a + l[2], 0);
    for (const src of shared) if (sum(src.id, 0) > 0) left.push([src.id, src.title, "sh"]);
    if (sum("__grid__", 0) > 0) left.push(["__grid__", this.t("grid"), "gr"]);
    for (const p of parties) if (sum(`own:${p.id}`, 0) > 0) left.push([`own:${p.id}`, this.t("ownSources", { name: p.title }), "own"]);
    for (const p of parties) if (sum(p.id, 1) > 0) right.push([p.id, p.title, "p"]);
    if (feedTotal > 0) right.push([feedId, this.t("feedInNode"), "feed"]);
    if (!links.length) return `<div class="sankey"><p class="muted">${esc(this.t("noStats"))}</p></div>`;

    const W = 1000, H = 440, top = 20, gap = 22, nodeW = 18, x0 = 250, x1 = W - 250;
    const totL = left.reduce((a, n) => a + sum(n[0], 0), 0);
    const totR = right.reduce((a, n) => a + sum(n[0], 1), 0);
    const k = (H - gap * Math.max(left.length, right.length, 1)) / Math.max(totL, totR, 1e-9);
    const place = (list, side) => {
      let y = top;
      const pos = {};
      for (const [id] of list) {
        const h = Math.max(2, sum(id, side) * k);
        pos[id] = { y, h, off: 0 };
        y += h + gap;
      }
      return pos;
    };
    const L = place(left, 0);
    const R = place(right, 1);
    const color = { sh: "#1D9E75", gr: "#8A9893", own: "#BA7517", p: "#534AB7", feed: "#5DCAA5" };
    let paths = "";
    let flows = "";
    for (const [a, b, v, c] of links) {
      if (!L[a] || !R[b]) continue;
      const h = Math.max(1, v * k);
      const ya = L[a].y + L[a].off, yb = R[b].y + R[b].off;
      L[a].off += h; R[b].off += h;
      const xm = (x0 + x1) / 2;
      paths += `<path d="M${x0} ${ya}C${xm} ${ya},${xm} ${yb},${x1} ${yb}L${x1} ${yb + h}C${xm} ${yb + h},${xm} ${ya + h},${x0} ${ya + h}Z" fill="${color[c]}" fill-opacity="0.32"><title>${esc(this._fmt(v, unit))}</title></path>`;
      if (unit === "W") flows += `<path class="sk-flow" d="M${x0} ${ya + h / 2}C${xm} ${ya + h / 2},${xm} ${yb + h / 2},${x1} ${yb + h / 2}" fill="none" stroke="${color[c]}" stroke-width="2" stroke-dasharray="10 14"/>`;
    }
    let nodesSvg = "";
    for (const [id, label, c] of left) {
      const p = L[id];
      nodesSvg += `<rect x="${x0 - nodeW}" y="${p.y}" width="${nodeW}" height="${p.h}" rx="3" fill="${color[c]}"/>
        <text x="${x0 - nodeW - 10}" y="${p.y + p.h / 2 - 2}" text-anchor="end" font-size="15" font-weight="500">${esc(label)}</text>
        <text class="q" x="${x0 - nodeW - 10}" y="${p.y + p.h / 2 + 16}" text-anchor="end" font-size="13">${esc(this._fmt(sum(id, 0), unit))}</text>`;
    }
    for (const [id, label, c] of right) {
      const p = R[id];
      nodesSvg += `<rect x="${x1}" y="${p.y}" width="${nodeW}" height="${p.h}" rx="3" fill="${color[c]}"/>
        <text x="${x1 + nodeW + 10}" y="${p.y + p.h / 2 - 2}" font-size="15" font-weight="500">${esc(label)}</text>
        <text class="q" x="${x1 + nodeW + 10}" y="${p.y + p.h / 2 + 16}" font-size="13">${esc(this._fmt(sum(id, 1), unit))}</text>`;
    }
    const hTot = Math.max(...Object.values(L).map((p) => p.y + p.h), ...Object.values(R).map((p) => p.y + p.h)) + top;
    const consumption = parties.reduce((a, p) => a + sum(p.id, 1), 0);
    const gridTot = sum("__grid__", 0);
    const selfPct = consumption > 0 ? Math.round(((consumption - gridTot) / consumption) * 100) : 0;
    const bal = d.balance;
    const kpi = `<div class="kpis">
      <div class="kpi"><span class="muted">${esc(this.t("selfSupply"))}</span><b>${selfPct} %</b></div>
      <div class="kpi"><span class="muted">${esc(this.t("feedInNode"))}</span><b>${esc(this._fmt(feedTotal, unit))}</b></div>
      <div class="kpi"><span class="muted">${esc(this.t("consumption"))}</span><b>${esc(this._fmt(consumption, unit))}</b></div></div>
      ${bal !== null && bal !== undefined ? `<div class="status"><span class="chip ${Math.abs(bal) < 20 ? "" : "warn"}">${esc(this.t(Math.abs(bal) < 20 ? "balanceOk" : "balanceOff"))} · ${fmtW(bal)}</span></div>` : ""}`;
    return `<div class="sankey"><svg viewBox="0 0 ${W} ${hTot}" width="100%" role="img" aria-label="${esc(this.t("viewFlow"))}">${paths}${flows}${nodesSvg}</svg></div>${kpi}`;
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
    // keep settings the wizard does not show (limits, counters, ...)
    const before = Object.fromEntries(this._nodes.map((n) => [n.id, n.data]));
    for (const n of nodes) if (before[n.id]) n.data = { ...before[n.id], ...n.data };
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
