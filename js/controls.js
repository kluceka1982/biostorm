/* Biostorm · Tastenbelegung: frei belegbar für Tastatur und Gamepad, je Pilot, im Browser gespeichert.
   core.js liest die Eingaben über BIND, das Optionsmenü "Tastenbelegung" (js/ui.js, js/main.js) ändert sie. */

/** Aktionen eines Piloten auf der Tastatur: hoch, runter, links, rechts, Feuer, Bombe. */
const ACTS = ['u', 'd', 'l', 'r', 'f', 'b'];
/** Anzeigenamen der Aktionen (deutsch, tr() übersetzt). */
const ACT_NAME = { u: 'Hoch', d: 'Runter', l: 'Links', r: 'Rechts', f: 'Feuer', b: 'Bombe' };
/** Gamepad-Aktionen eines Piloten (Richtungen bleiben fest auf Stick und Steuerkreuz). */
const PAD_ACTS = ['f', 'b', 'st'];
const PAD_ACT_NAME = { f: 'Pad Feuer', b: 'Pad Bombe', st: 'Pad Pause' };
/** Allgemeine Tasten, die für beide Piloten gelten. */
const GLOB_ACTS = ['pause', 'fs', 'music'];
const GLOB_NAME = { pause: 'Pause', fs: 'Vollbild', music: 'Musik an/aus' };

/** Standardbelegung (Phil, 2026-12-09): Bombe auf linker Shift-Taste, rechter Strg-Taste und Pad-Knopf B. */
function defaultBind() {
  return {
    key: [
      { u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], f: ['Space'], b: ['ShiftLeft'] },
      {
        u: ['ArrowUp'],
        d: ['ArrowDown'],
        l: ['ArrowLeft'],
        r: ['ArrowRight'],
        f: ['Enter', 'NumpadEnter', 'Numpad0'],
        b: ['ControlRight', 'ShiftRight']
      }
    ],
    // Knopf-Nummern im Standard-Mapping: 0 A/✕, 1 B/○, 2 X/□, 5 RB/R1, 7 RT/R2, 9 Start
    pad: [
      { f: [0, 2, 5, 7], b: [1], st: [9] },
      { f: [0, 2, 5, 7], b: [1], st: [9] }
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

/** Aktuelle Belegung: gespeicherte, sonst Standard. */
let BIND = (() => {
  try {
    const o = JSON.parse(localStorage.getItem(BIND_KEY));
    if (o && bindValid(o)) return o;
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
