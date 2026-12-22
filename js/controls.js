/* Biostorm · Tastenbelegung: frei belegbar für Tastatur und Gamepad, je Pilot, im Browser gespeichert.
   core.js liest die Eingaben über BIND, das Optionsmenü "Tastenbelegung" (js/ui.js, js/main.js) ändert sie. */

/** Aktionen eines Piloten auf der Tastatur: hoch, runter, links, rechts, Feuer, Bombe, Resonanz (js/reso.js), Ausweichrolle (js/flight.js). */
const ACTS = ['u', 'd', 'l', 'r', 'f', 'b', 'x', 'v'];
/** Anzeigenamen der Aktionen (deutsch, tr() übersetzt). */
const ACT_NAME = { u: 'Hoch', d: 'Runter', l: 'Links', r: 'Rechts', f: 'Feuer', b: 'Bombe', x: 'Resonanz', v: 'Ausweichrolle' };
/** Gamepad-Aktionen eines Piloten (Richtungen bleiben fest auf Stick und Steuerkreuz). */
const PAD_ACTS = ['f', 'b', 'x', 'v', 'st'];
const PAD_ACT_NAME = { f: 'Pad Feuer', b: 'Pad Bombe', x: 'Pad Resonanz', v: 'Pad Ausweichrolle', st: 'Pad Pause' };
/**
 * Alle Eingabefelder eines Piloten in IN[i] (je Feld auch 'p' + Feld = in diesem Bild neu gedrückt).
 * Eine Stelle für core.js, net.js und den Balance-Bot, damit eine neue Aktion nirgends fehlt.
 */
const IN_KEYS = 'udlrfbxv';
/** Allgemeine Tasten, die für beide Piloten gelten. */
const GLOB_ACTS = ['pause', 'fs', 'music'];
const GLOB_NAME = { pause: 'Pause', fs: 'Vollbild', music: 'Musik an/aus' };

/**
 * Standardbelegung (Phil, 2026-12-09): Bombe auf linker Shift-Taste, rechter Strg-Taste und Pad-Knopf B.
 * Resonanz (ab v0.4.47): P1 E (neben WASD), P2 Shift rechts (vorher zweite Bombentaste), Pad Y/△ und LB/L1.
 * Ausweichrolle (ab v0.6.42): P1 Q (neben WASD), P2 die Taste neben Shift rechts oder Num 1, Pad LT/L2.
 */
function defaultBind() {
  return {
    key: [
      { u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], f: ['Space'], b: ['ShiftLeft'], x: ['KeyE'], v: ['KeyQ'] },
      {
        u: ['ArrowUp'],
        d: ['ArrowDown'],
        l: ['ArrowLeft'],
        r: ['ArrowRight'],
        f: ['Enter', 'NumpadEnter', 'Numpad0'],
        b: ['ControlRight'],
        x: ['ShiftRight'],
        v: ['Slash', 'Numpad1']
      }
    ],
    // Knopf-Nummern im Standard-Mapping: 0 A/✕, 1 B/○, 2 X/□, 3 Y/△, 4 LB/L1, 5 RB/R1, 6 LT/L2, 7 RT/R2, 9 Start
    pad: [
      { f: [0, 2, 5, 7], b: [1], x: [3, 4], v: [6], st: [9] },
      { f: [0, 2, 5, 7], b: [1], x: [3, 4], v: [6], st: [9] }
    ],
    glob: { pause: ['Escape', 'KeyP'], fs: ['KeyF'], music: ['KeyM'] }
  };
}

/** Speicherschlüssel im Browser. */
const BIND_KEY = 'biostorm-keys';

/** Prüft, ob gespeicherte Belegung o vollständig ist (sonst Standard, damit niemand ohne Feuertaste dasteht). */
function bindValid(o) {
  try {
    const listOk = (a, t) => Array.isArray(a) && a.every(v => typeof v == t);
    return (
      [0, 1].every(
        i => ACTS.every(k => listOk(o.key[i][k], 'string')) && PAD_ACTS.every(k => listOk(o.pad[i][k], 'number'))
      ) && GLOB_ACTS.every(k => listOk(o.glob[k], 'string'))
    );
  } catch (e) {
    return false;
  }
}

/**
 * Ergänzt in einer gespeicherten Belegung o Aktionen, die es beim Speichern noch nicht gab (z. B. Resonanz ab
 * v0.4.47), mit der Standardbelegung. Tasten, die der Spieler schon anders vergeben hat, werden nicht gestohlen:
 * Die neue Aktion bekommt nur freie Standardtasten (notfalls bleibt sie leer und ist im Menü belegbar).
 */
function bindMigrate(o) {
  try {
    const d = defaultBind(),
      used = new Set();
    // Alte Standardbelegung von Pilot 2 (Bombe auf Strg rechts UND Shift rechts): Shift rechts wird frei für Resonanz
    const b2 = o.key[1] && o.key[1].b;
    if (!o.key[1].x && Array.isArray(b2) && b2.join() == 'ControlRight,ShiftRight') o.key[1].b = ['ControlRight'];
    o.key.forEach(k => Object.values(k).forEach(l => Array.isArray(l) && l.forEach(c => used.add(c))));
    Object.values(o.glob || {}).forEach(l => Array.isArray(l) && l.forEach(c => used.add(c)));
    [0, 1].forEach(i => {
      for (const a of ACTS) if (!Array.isArray(o.key[i][a])) o.key[i][a] = d.key[i][a].filter(c => !used.has(c));
      const padUsed = new Set(Object.values(o.pad[i]).flat());
      for (const a of PAD_ACTS) if (!Array.isArray(o.pad[i][a])) o.pad[i][a] = d.pad[i][a].filter(b => !padUsed.has(b));
    });
  } catch (e) {}
  return o;
}

/** Aktuelle Belegung: gespeicherte (um neue Aktionen ergänzt), sonst Standard. */
let BIND = (() => {
  try {
    const o = JSON.parse(localStorage.getItem(BIND_KEY));
    if (o && bindValid(bindMigrate(o))) return o;
  } catch (e) {}
  return defaultBind();
})();

/** Speichert die Belegung im Browser. */
function saveBind() {
  try {
    localStorage.setItem(BIND_KEY, JSON.stringify(BIND));
  } catch (e) {}
  // Hilfezeile unter dem Spielfeld an die neue Belegung anpassen (js/i18n.js)
  if (typeof applyLangDom == 'function') applyLangDom();
}

/** Alle Tastaturcodes, die gerade belegt sind (deren Browser-Verhalten wie Scrollen wird im Spiel unterdrückt). */
function boundCodes() {
  const s = new Set(['Escape', 'Backspace', 'Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  for (const k of BIND.key) for (const a of ACTS) k[a].forEach(c => s.add(c));
  for (const a of GLOB_ACTS) BIND.glob[a].forEach(c => s.add(c));
  return s;
}

/** Lesbarer Name einer Taste (deutsch, die Anzeige übersetzt mit tr()). */
function keyName(code) {
  const fixed = {
    Space: 'Leertaste',
    Enter: 'Enter',
    NumpadEnter: 'Num Enter',
    Escape: 'Esc',
    Backspace: 'Rücktaste',
    Tab: 'Tab',
    ShiftLeft: 'Shift links',
    ShiftRight: 'Shift rechts',
    ControlLeft: 'Strg links',
    ControlRight: 'Strg rechts',
    AltLeft: 'Alt',
    AltRight: 'Alt Gr',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Slash: '-',
    Period: '.',
    Comma: ',',
    Minus: 'ß',
    Semicolon: 'Ö',
    Quote: 'Ä',
    BracketLeft: 'Ü',
    BracketRight: '+',
    Backslash: '#',
    IntlBackslash: '<',
    CapsLock: 'Feststell'
  };
  if (fixed[code]) return fixed[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return 'Num ' + code.slice(6);
  return code.replace(/^Numpad/, 'Num ');
}

/** Lesbarer Name eines Gamepad-Knopfs (Xbox / PlayStation). */
function padName(b) {
  const n = ['A/✕', 'B/○', 'X/□', 'Y/△', 'LB/L1', 'RB/R1', 'LT/L2', 'RT/R2', 'Select', 'Start', 'L3', 'R3'];
  return n[b] || 'Knopf ' + b;
}

/**
 * Laufende Abfrage "Taste drücken" (sonst null).
 * grp: 'key' (Pilot-Taste), 'pad' (Pilot-Gamepad) oder 'glob' (allgemein); pi: Pilot 0/1; act: Aktion.
 */
let KEYCAP = null;

/** Legt Taste code auf eine Aktion. Dieselbe Taste wird überall sonst entfernt, damit nichts doppelt belegt ist. */
function assignKey(grp, pi, act, code) {
  let stolen = '';
  const take = (list, name) => {
    const j = list.indexOf(code);
    if (j < 0) return;
    list.splice(j, 1);
    stolen = name;
  };
  BIND.key.forEach((k, i) => ACTS.forEach(a => take(k[a], 'P' + (i + 1) + ' ' + ACT_NAME[a])));
  GLOB_ACTS.forEach(a => take(BIND.glob[a], GLOB_NAME[a]));
  if (grp == 'key') BIND.key[pi][act] = [code];
  else BIND.glob[act] = [code];
  saveBind();
  return stolen;
}

/** Legt Gamepad-Knopf b auf eine Aktion von Pilot pi und entfernt ihn von seinen anderen Pad-Aktionen. */
function assignPad(pi, act, b) {
  let stolen = '';
  for (const a of PAD_ACTS) {
    const j = BIND.pad[pi][a].indexOf(b);
    if (j >= 0 && a != act) {
      BIND.pad[pi][a].splice(j, 1);
      stolen = 'P' + (pi + 1) + ' ' + PAD_ACT_NAME[a];
    }
  }
  BIND.pad[pi][act] = [b];
  saveBind();
  return stolen;
}

/** Setzt alle Tasten auf die Standardbelegung zurück. */
function resetBind() {
  BIND = defaultBind();
  saveBind();
}

/** Text für eine belegte Aktion, z. B. "W" oder "Enter / Num 0", schon übersetzt; leer = nicht belegt. */
const bindText = list => list.map(c => tr(keyName(c))).join(' / ');
const padText = list => list.map(b => tr(padName(b))).join(' / ');

/**
 * Menü "Tastenbelegung": cur = Zeile, col = Pilot-Spalte (0/1), msg = Hinweis unter der Liste.
 * null, solange das Menü zu ist. Zeichnen in js/ui.js (drawKeymap), Bedienung in js/main.js (keymapLogic).
 */
let KM = null;

/** Startet die Abfrage "Taste drücken" für eine Aktion. Nach 8 s ohne Eingabe bricht sie von selbst ab. */
function startCapture(grp, pi, act) {
  KEYCAP = { grp, pi, act, t: 8 };
  KM.msg = '';
  sfx('select');
}

/**
 * Nimmt während der Abfrage eine Taste an (aus dem keydown-Ereignis). Esc bricht ab.
 * Gibt true zurück, wenn die Taste verbraucht ist und nicht ins Spiel gehen soll.
 */
function keyCapture(e) {
  e.preventDefault();
  if (e.repeat) return true;
  if (e.code == 'Escape') {
    KEYCAP = null;
    KM.msg = 'Abgebrochen';
    sfx('back');
    return true;
  }
  // Wartet die Abfrage auf einen Gamepad-Knopf, zählt die Tastatur nicht (außer Esc)
  if (KEYCAP.grp == 'pad') return true;
  const c = KEYCAP;
  KEYCAP = null;
  const stolen = assignKey(c.grp, c.pi, c.act, e.code);
  KM.msg = stolen ? 'Vorher belegt bei ' + stolen : 'Gespeichert';
  sfx('buy');
  return true;
}

/** Pro Frame: wartet die Abfrage auf einen Gamepad-Knopf, nimmt sie den ersten neu gedrückten (Steuerkreuz ausgenommen). */
function padCaptureTick(dt) {
  if (!KEYCAP) return;
  KEYCAP.t -= dt;
  if (KEYCAP.t <= 0) {
    KEYCAP = null;
    KM.msg = 'Abgebrochen';
    return;
  }
  if (KEYCAP.grp != 'pad') return;
  for (const p of PADS) {
    const b = p.np.find(j => j < 12 || j > 15);
    if (b === undefined) continue;
    const c = KEYCAP;
    KEYCAP = null;
    const stolen = assignPad(c.pi, c.act, b);
    KM.msg = stolen ? 'Vorher belegt bei ' + stolen : 'Gespeichert';
    sfx('buy');
    // Der Knopf zählt in diesem Frame nicht mehr als Menü-Eingabe
    for (const q of PADS) for (const k of ['pf', 'pok', 'pbk', 'pst', 'pb']) q[k] = false;
    padStart = false;
    return;
  }
}

/* ---------- Analoger Stick (v0.4.51, Phil 2026-12-11) ---------- */

/**
 * Totzone des linken Sticks: so weit darf er aus der Mitte wandern, ohne dass das Schiff sich bewegt
 * (alte oder abgenutzte Sticks stehen in Ruhe nie genau auf 0). Drei Stufen im Optionsmenü, Standard "Mittel".
 */
const STICK_DZ_STEPS = [
  { n: 'Klein', k: 0.1 },
  { n: 'Mittel', k: 0.18 },
  { n: 'Groß', k: 0.28 }
];
const STICK_DZ_KEY = 'biostorm-stick-dz';
/** Gewählte Stufe (Index in STICK_DZ_STEPS), im Browser gespeichert. */
let STICK_DZ_I = (() => {
  try {
    const v = localStorage.getItem(STICK_DZ_KEY);
    return v === null ? 1 : clamp(Math.round(+v) || 0, 0, STICK_DZ_STEPS.length - 1);
  } catch (e) {
    return 1;
  }
})();
/**
 * Ab diesem Ausschlag fliegt das Schiff mit vollem Tempo. Etwas unter 1, weil viele Sticks schräg
 * nicht ganz bis zum Rand kommen und das Schiff sonst diagonal langsamer wäre.
 */
const STICK_FULL = 0.9;

/** Anzeigename der Totzone im Optionsmenü (deutsch, tr() übersetzt). */
const stickDzName = () => STICK_DZ_STEPS[STICK_DZ_I].n;

/** Optionsmenü: Totzone ändern und speichern. dir = -1/+1 (links/rechts), ohne Richtung reihum. */
function stepStickDz(dir) {
  const n = STICK_DZ_STEPS.length;
  STICK_DZ_I = dir ? clamp(STICK_DZ_I + dir, 0, n - 1) : (STICK_DZ_I + 1) % n;
  try {
    localStorage.setItem(STICK_DZ_KEY, String(STICK_DZ_I));
  } catch (e) {}
  sfx('select');
}

/**
 * Wandelt die Stickachsen (ax, ay, je -1…1) in einen Flugvektor der Länge 0…1.
 * Rund gerechnet (nicht je Achse), damit schräg genauso schnell ist wie gerade. Innerhalb der Totzone 0,
 * danach steigt das Tempo gleichmäßig bis STICK_FULL. Auf 0,05 gerundet, damit der Gast online nur bei
 * spürbarer Änderung eine neue Eingabe schickt.
 */
function stickVec(ax, ay) {
  const dz = STICK_DZ_STEPS[STICK_DZ_I].k,
    m = Math.hypot(ax, ay);
  if (m <= dz) return [0, 0];
  const k = clamp((m - dz) / (STICK_FULL - dz), 0, 1) / m,
    q = v => Math.round(v * 20) / 20;
  return [q(ax * k), q(ay * k)];
}

/* ---------- Maussteuerung ---------- */

/**
 * Welcher Pilot die Maus nimmt: 0 = aus, 1 = Pilot 1, 2 = Pilot 2 (im Browser gespeichert, Standard Pilot 1).
 * Allein oder online steuert die Maus immer das eigene Schiff, solange sie nicht aus ist.
 */
const MOUSE_KEY = 'biostorm-mouse';
let MOUSE_PILOT = (() => {
  try {
    const v = localStorage.getItem(MOUSE_KEY);
    return v === null ? 1 : clamp(+v || 0, 0, 2);
  } catch (e) {
    return 1;
  }
})();

/** Anzeigename der Einstellung im Optionsmenü (deutsch, tr() übersetzt). */
const mousePilotName = () => ['Aus', 'Pilot 1', 'Pilot 2'][MOUSE_PILOT];

/** Optionsmenü: schaltet aus → Pilot 1 → Pilot 2 → aus und speichert die Wahl. */
function toggleMousePilot() {
  MOUSE_PILOT = (MOUSE_PILOT + 1) % 3;
  MSTEER.on = false;
  mouseUnlock();
  try {
    localStorage.setItem(MOUSE_KEY, String(MOUSE_PILOT));
  } catch (e) {}
  sfx('select');
}

/**
 * Mausmodus (Phil, 2026-12-10): 'move' = Maus lenkt und feuert, 'fire' = Tastatur/Pad lenkt, die Maus schießt nur
 * (kein Einfangen, Bewegungen zählen nicht). Im Browser gespeichert, Standard 'move'.
 */
const MOUSE_MODE_KEY = 'biostorm-mouse-mode';
let MOUSE_MODE = (() => {
  try {
    return localStorage.getItem(MOUSE_MODE_KEY) == 'fire' ? 'fire' : 'move';
  } catch (e) {
    return 'move';
  }
})();

/** Anzeigename des Mausmodus im Optionsmenü (deutsch, tr() übersetzt). */
const mouseModeName = () => (MOUSE_MODE == 'fire' ? 'Nur Feuer' : 'Lenken + Feuer');

/** Optionsmenü: wechselt zwischen "Lenken + Feuer" und "Nur Feuer" und speichert die Wahl. */
function toggleMouseMode() {
  MOUSE_MODE = MOUSE_MODE == 'fire' ? 'move' : 'fire';
  MSTEER.on = false;
  mouseUnlock();
  try {
    localStorage.setItem(MOUSE_MODE_KEY, MOUSE_MODE);
  } catch (e) {}
  sfx('select');
}

/** Lenkt die Maus im laufenden Spiel (Modus "Lenken + Feuer")? Dann Fadenkreuz und Einfangen per Klick. */
const mouseMoves = () => MOUSE_MODE == 'move' && mouseLive();

/**
 * Zustand der Maussteuerung im Spiel (Phil, 2026-12-10: relativ mit eingefangener Maus).
 * Der erste Linksklick im Spiel fängt den Zeiger ein (Pointer Lock); Mausbewegungen schieben dann ein
 * unsichtbares Ziel, dem das Schiff mit normalem Tempo folgt. Esc gibt die Maus frei und pausiert.
 * Klappt das Einfangen nicht (z. B. in manchen eingebetteten Seiten), folgt das Schiff dem sichtbaren Zeiger.
 * on: die Maus lenkt gerade (nach einer Mausbewegung; jede Richtungstaste schaltet zurück auf Tastatur/Pad).
 * x/y: Ziel in logischen Koordinaten. mvx/mvy: eingefangene Bewegung seit dem letzten Frame.
 * bomb: Rechtsklick seit dem letzten Frame. reso: Mittelklick oder vordere Seitentaste (Resonanz), roll: hintere
 * Seitentaste (Ausweichrolle) seit dem letzten Frame. unlockT: Zeitpunkt der letzten Freigabe (gegen doppeltes Esc).
 * wake: gesammelte Bewegung, solange die Tastatur lenkt (erst ab MOUSE_WAKE übernimmt die Maus wieder).
 */
const MSTEER = { on: false, x: 0, y: 0, mvx: 0, mvy: 0, bomb: false, reso: false, roll: false, unlockT: 0, wake: 0 };

/**
 * Empfindlichkeit der eingefangenen Maus (Schritt 5, v0.4.50): logische Spielpunkte je Bildschirmpixel Mausbewegung.
 * Fünf Stufen im Optionsmenü, Standard "Normal" (0.9, der alte feste Wert). Die Leine (MOUSE_LEASH) bleibt gleich,
 * das Schiff fliegt also nie schneller als mit Tasten; höhere Stufen brauchen nur weniger Weg auf dem Tisch.
 */
const MOUSE_SENS_STEPS = [
  { n: 'Sehr langsam', k: 0.45 },
  { n: 'Langsam', k: 0.65 },
  { n: 'Normal', k: 0.9 },
  { n: 'Schnell', k: 1.25 },
  { n: 'Sehr schnell', k: 1.7 }
];
const MOUSE_SENS_KEY = 'biostorm-mouse-sens';
/** Gewählte Stufe (Index in MOUSE_SENS_STEPS), im Browser gespeichert. */
let MOUSE_SENS_I = (() => {
  try {
    const v = localStorage.getItem(MOUSE_SENS_KEY);
    return v === null ? 2 : clamp(Math.round(+v) || 0, 0, MOUSE_SENS_STEPS.length - 1);
  } catch (e) {
    return 2;
  }
})();

/** Aktueller Faktor der Mausbewegung. */
const mouseSens = () => MOUSE_SENS_STEPS[MOUSE_SENS_I].k;

/** Anzeigename der Stufe im Optionsmenü (deutsch, tr() übersetzt). */
const mouseSensName = () => MOUSE_SENS_STEPS[MOUSE_SENS_I].n;

/**
 * Optionsmenü: Stufe ändern und speichern. dir = -1 (links) oder +1 (rechts);
 * ohne Richtung (Bestätigen, Klick) geht es eine Stufe weiter und nach "Sehr schnell" wieder zu "Sehr langsam".
 */
function stepMouseSens(dir) {
  const n = MOUSE_SENS_STEPS.length;
  MOUSE_SENS_I = dir ? clamp(MOUSE_SENS_I + dir, 0, n - 1) : (MOUSE_SENS_I + 1) % n;
  try {
    localStorage.setItem(MOUSE_SENS_KEY, String(MOUSE_SENS_I));
  } catch (e) {}
  sfx('select');
}
/** Leine: so weit (logische Punkte) darf das unsichtbare Ziel dem Schiff vorauslaufen. Kurz = direktes Gefühl. */
const MOUSE_LEASH = 40;
/**
 * Lenkt man mit Tasten und schießt mit der Maus, zittert die Maus beim Klicken leicht.
 * Erst eine bewusste Bewegung von so vielen Bildschirmpixeln holt die Steuerung zur Maus zurück.
 */
const MOUSE_WAKE = 12;

/** Läuft gerade ein Spiel, in dem die Maus lenken darf (nicht in Pause, Menüs, Händler)? */
const mouseLive = () => MOUSE_PILOT > 0 && state == 'play' && !paused;

/** Ist die Maus gerade im Spielfeld eingefangen? */
const mouseLocked = () => document.pointerLockElement === cv;

/** Fängt die Maus ein (nur aus einem Klick heraus erlaubt). Fehler, etwa in gesperrten Rahmen, bleiben still. */
function mouseLock() {
  if (mouseLocked() || !cv.requestPointerLock) return;
  try {
    const r = cv.requestPointerLock();
    if (r && r.catch) r.catch(() => {});
  } catch (e) {}
}

/** Gibt die Maus frei, sobald sie nicht mehr lenken darf (Pause, Händler, Titel, Option aus). */
function mouseUnlock() {
  if (mouseLocked() && document.exitPointerLock) document.exitPointerLock();
}

/**
 * Ergänzt die Eingabe o eines Piloten um die Maus: Ziel mx/my, Feuer (linke Taste gehalten), Bombe (Rechtsklick).
 * p = Schiff dieses Piloten (für Startpunkt und Leine des Ziels).
 * Ohne Maussteuerung bleibt mx/my null, damit alte Ziele nicht hängen bleiben (auch online beim Gastgeber).
 */
function mouseSteer(o, p) {
  o.mx = o.my = null;
  if (!mouseLive()) {
    MSTEER.on = MSTEER.bomb = MSTEER.reso = MSTEER.roll = false;
    MSTEER.mvx = MSTEER.mvy = 0;
    mouseUnlock();
    return;
  }
  // Modus "Nur Feuer": Tastatur oder Pad lenken, die Maus schießt nur (Feuer und Bombe weiter unten)
  if (MOUSE_MODE == 'fire') {
    MSTEER.on = false;
    MSTEER.mvx = MSTEER.mvy = 0;
    mouseUnlock();
    mouseButtons(o);
    return;
  }
  const locked = mouseLocked();
  // Solange die Tastatur lenkt, zählt erst eine deutliche Bewegung (Zittern beim Klicken übernimmt nicht)
  // Das Gesammelte verfällt rasch (etwa halbiert alle 8 Bilder), damit Zittern über die Zeit nicht doch übernimmt
  if (!MSTEER.on && locked) MSTEER.wake = MSTEER.wake * 0.92 + Math.abs(MSTEER.mvx) + Math.abs(MSTEER.mvy);
  const moved = locked
    ? (MSTEER.mvx || MSTEER.mvy) && (MSTEER.on || MSTEER.wake >= MOUSE_WAKE)
    : MOUSE.moved && MOUSE.x >= 0;
  // Richtungstaste oder Stick hat Vorrang; die Maus lenkt erst wieder nach der nächsten Bewegung
  if (o.u || o.d || o.l || o.r || o.sx || o.sy) {
    MSTEER.on = false;
    MSTEER.wake = 0;
  } else if (moved) {
    // Beim Umschalten startet das Ziel am Schiff, damit es nicht zu einem alten Punkt springt
    if (!MSTEER.on && p) {
      MSTEER.x = p.x;
      MSTEER.y = p.y;
    }
    MSTEER.on = true;
    MSTEER.wake = 0;
  }
  if (locked && MSTEER.on) {
    // Relativ: Bewegung schiebt das Ziel, die Leine hält es nah am Schiff
    MSTEER.x += MSTEER.mvx * mouseSens();
    MSTEER.y += MSTEER.mvy * mouseSens();
    if (p) {
      const vx = MSTEER.x - p.x,
        vy = MSTEER.y - p.y,
        d = Math.hypot(vx, vy);
      if (d > MOUSE_LEASH) {
        MSTEER.x = p.x + (vx * MOUSE_LEASH) / d;
        MSTEER.y = p.y + (vy * MOUSE_LEASH) / d;
      }
    }
    MSTEER.x = clamp(MSTEER.x, 0, W);
    MSTEER.y = clamp(MSTEER.y, 0, H);
  } else if (MOUSE.x >= 0) {
    // Ersatz ohne Einfangen: das Schiff folgt dem sichtbaren Zeiger
    MSTEER.x = MOUSE.x;
    MSTEER.y = MOUSE.y;
  }
  MSTEER.mvx = MSTEER.mvy = 0;
  if (MSTEER.on) {
    // Ganze Zahlen genügen und halten die Online-Nachrichten kurz
    o.mx = Math.round(MSTEER.x);
    o.my = Math.round(MSTEER.y);
  }
  mouseButtons(o);
}

/**
 * Maustasten für Pilot-Eingabe o: linke Taste halten = Feuer (loslassen lädt den Ladeschuss), Rechtsklick = Bombe,
 * Mittelklick oder vordere Seitentaste = Resonanz (js/reso.js), hintere Seitentaste = Ausweichrolle (js/flight.js).
 */
function mouseButtons(o) {
  o.f = o.f || MOUSE.down;
  o.pf = o.pf || MOUSE.click;
  if (MSTEER.bomb) {
    o.b = o.pb = true;
    MSTEER.bomb = false;
  }
  if (MSTEER.reso) {
    o.x = o.px = true;
    MSTEER.reso = false;
  }
  if (MSTEER.roll) {
    o.v = o.pv = true;
    MSTEER.roll = false;
  }
}

/** Welcher Pilot (0/1) lokal die Maus bekommt; allein immer Pilot 1. */
const mousePilotIndex = () => (G && G.players.length < 2 ? 0 : MOUSE_PILOT - 1);

/** Schiff, das online auf diesem Rechner gesteuert wird (Gastgeber Pilot 1, Gast Pilot 2). */
const ownShip = () => G && G.players && G.players[NET && NET.role == 'guest' ? 1 : 0];
