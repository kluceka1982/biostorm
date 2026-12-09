/* Biostorm · Grundlagen: Canvas, Fenstergröße, Vollbild, Hilfsfunktionen, Sektoren, Tastatur und Gamepads */
/** Spielversion (Semantic Versioning: MAJOR.MINOR.PATCH). Bei jeder Veröffentlichung hochzählen, siehe CLAUDE.md. */
const VERSION = '0.4.0';
/**
 * Änderungshistorie, neueste Version zuerst. Erscheint im Fenster hinter der Versionsnummer im Hauptmenü.
 * Einträge auf Deutsch schreiben und die englische Fassung in I18N (js/i18n.js) eintragen.
 */
const CHANGELOG = [
  {
    v: '0.4.0',
    date: '2026-12-09',
    notes: [
      'Hintergründe und Wände in doppelter Pixeldichte, deutlich detaillierter',
      'Brutnest: gewölbtes Gewebe mit Adern, leuchtenden Kernen, schwebenden Ranken und Sporen',
      'Station Kerberos: Rumpfplatten mit Luken, Lüftungsgittern, Warnstreifen, Rohrgräben und Gitterträgern',
      'Befallener Kern: rostige Station, überwuchert von Biomasse, mit rotem Notlicht',
      'Schwebende Teile werfen Schatten auf den Boden, auch in Titel und Händler'
    ]
  },
  {
    v: '0.3.0',
    date: '2026-12-09',
    notes: [
      'Eigenes Partikelsystem: Funken, Rauch und Trümmer',
      'Funkenregen, Druckring und Trümmerkranz bei Boss-Phasenwechseln',
      'Beschädigte Bosse qualmen und sprühen Funken, zerstörte Teile dampfen und tropfen',
      'Treffer: Metallfunken auf der Station, Schleimtropfen im Bio-Sektor',
      'Triebwerksglut hinter den Schiffen, Funken beim Schrammen an der Wand',
      'Online sieht der Gast dieselben Effekte'
    ]
  },
  {
    v: '0.2.1',
    date: '2026-12-09',
    notes: [
      'Gegnerwellen schießen weniger und langsamer, Ausweichen ist wieder möglich',
      'Kein Beschuss mehr aus nächster Nähe oder vom unteren Bildrand',
      'Bosse unverändert'
    ]
  },
  {
    v: '0.2.0',
    date: '2026-12-09',
    notes: [
      'Grafik läuft über PixiJS (WebGL) statt Canvas 2D',
      'Doppelte Pixeldichte: Schiffe, Gegner und Bosse mit mehr Details',
      'Licht und Bloom an Schüssen, Triebwerken, Explosionen und Bossen',
      'Druckwellen bei großen Explosionen und Hitzeflimmern',
      'Mode-7-Boden als Shader auf der Grafikkarte',
      'Optionsmenü: Grafik Modern oder Klassisch (ohne Effekte)'
    ]
  },
  {
    v: '0.1.1',
    date: '2026-12-09',
    notes: [
      'Intro bei jedem Start: Klick-Bildschirm, damit der Ton sofort läuft',
      'Entwickler-Intro mit Pixel-Brot, umlaufendem Leuchten und Ping'
    ]
  },
  {
    v: '0.1.0',
    date: '2026-12-09',
    notes: [
      'Erste spielbare Version: drei Sektoren mit Händler und gemeinsamer Kasse',
      'Taktik-Bosse: Mutterkern, Bastion-7 und Schwarmherz',
      'Koop lokal an einer Tastatur und online über Raumcode',
      'Gamepads für Xbox, PlayStation und Switch Pro',
      'Breites Spielfeld mit schlanken Seitenleisten',
      'Optionsmenü mit Steuerung, Lautstärke, Vollbild und Sprache',
      'Englisch als Standard, Deutsch umschaltbar',
      'Menüs auch mit der Maus bedienbar',
      'Alle Grafiken und Klänge als austauschbare Dateien'
    ]
  }
];

const cv = document.getElementById('g'),
  ctx = cv.getContext('2d');
/** Logische Spielgröße 960x640 (die Welt wird halb so groß, 480x320, gezeichnet und hochskaliert). */
const W = 960,
  H = 640,
  TAU = Math.PI * 2,
  FONT = '"Chakra Petch",system-ui,sans-serif';
/** Pixeldichte des Bildschirms, damit Text auf hochauflösenden Displays scharf bleibt. */
let DPR = 1;
/** Bildschirm-Element und Overlay-Canvas für Text und HUD. */
const scr = document.getElementById('scr'),
  stage = document.getElementById('stage');
/** Passt die Canvas-Größe an das Fenster an (ganzzahlige oder halbe Skalierung, damit Pixel scharf bleiben). */
const fit = () => {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  // Breite der Seitenleisten abziehen
  const side = document.getElementById('sideL'),
    aw = stage.clientWidth - 2 * ((side ? side.offsetWidth : 0) + 12),
    ah = stage.clientHeight;
  let k = Math.min(aw / (W / 2), ah / (H / 2));
  if (k >= 2) k = Math.floor(k * 2) / 2;
  scr.style.width = Math.max(W / 2, Math.floor((W / 2) * k)) + 'px';
  const cw = scr.clientWidth || W;
  // Seitenleisten so hoch wie das Spielfeld, damit die Anzeigen direkt daneben stehen
  for (const id of ['sideL', 'sideR']) {
    const el = document.getElementById(id);
    if (el) el.style.height = Math.round((cw * H) / W) + 'px';
  }
  cv.width = Math.round(cw * DPR);
  cv.height = Math.round(((cw * H) / W) * DPR);
};
fit();
addEventListener('resize', fit);
new ResizeObserver(fit).observe(stage);
/** Vollbild ein- und ausschalten. */
function toggleFS() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else
      stage.requestFullscreen().catch(() => {
        padToast = { t: 3, s: 'Vollbild ist hier gesperrt' };
      });
  } catch (e) {
    padToast = { t: 3, s: 'Vollbild ist hier gesperrt' };
  }
}
document.getElementById('fs').addEventListener('click', () => {
  toggleFS();
  cv.focus();
});
/** Kleine Helfer: R Zufallszahl zwischen a und b, clamp begrenzen, pick zufälliges Element. */
const R = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  pick = a => a[(Math.random() * a.length) | 0];
/** Zwischenspeicher für shade(). */
const shc = {};
/** Hellt eine Hex-Farbe auf (p > 0) oder dunkelt sie ab (p < 0). */
function shade(c, k) {
  const key = c + k;
  if (shc[key]) return shc[key];
  const n = parseInt(c.slice(1), 16),
    rgb = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)));
  return (shc[key] = `rgb(${rgb})`);
}

/** Die drei Sektoren: Name, Boss, Thema (bio/mech/hive) und Farben. */
const LV = [
  {
    name: 'Brutnest',
    boss: 'Mutterkern',
    th: 'bio',
    rim: '#9cff6a',
    acc: '#c6ff5e',
    eb: '#ff3b6b',
    space: ['#020504', '#07140f']
  },
  {
    name: 'Station Kerberos',
    boss: 'Bastion-7',
    th: 'mech',
    rim: '#7fd8ff',
    acc: '#ffb02e',
    eb: '#ff5a2a',
    space: ['#020307', '#0a1220']
  },
  {
    name: 'Befallener Kern',
    boss: 'Schwarmherz',
    th: 'hive',
    rim: '#ff9a7a',
    acc: '#ff3b6b',
    eb: '#c6ff5e',
    space: ['#050203', '#180a0d']
  }
];

/* ---------- Eingabe: pro Spieler ein Zustand, später auch aus dem Netz befüllbar ---------- */
const keys = new Set(),
  pressed = new Set();
/** Tastenbelegung: Pilot 1 WASD + Leertaste, Pilot 2 Pfeile + Enter (und Alternativen). */
const CTRL = [
  { u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], f: ['Space', 'KeyF', 'KeyG'] },
  {
    u: ['ArrowUp'],
    d: ['ArrowDown'],
    l: ['ArrowLeft'],
    r: ['ArrowRight'],
    f: ['Enter', 'NumpadEnter', 'Numpad0', 'ShiftRight', 'ControlRight', 'Slash', 'Period']
  }
];
/** Tasten, deren Browser-Standardverhalten (Scrollen usw.) im Spiel unterdrückt wird. */
const GK = new Set([
  'Escape',
  'Backspace',
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Enter',
  'NumpadEnter',
  'Numpad0',
  'Slash',
  'Period',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD'
]);
/** Spielzustand: intro (bei jedem Start), title, play, shop, over, win. paused für die Pause. */
let state = 'intro',
  paused = false,
  G = null,
  NET = null;
/** Titelmenü: Modus (menu, host, join) und eingetippter Raumcode. */
const TM = { mode: 'menu', msg: '', code: '' };
addEventListener('keydown', e => {
  if (GK.has(e.code)) e.preventDefault();
  if (state == 'title' && TM.mode == 'join') {
    if (/^[a-z0-9]$/i.test(e.key) && TM.code.length < 5) TM.code += e.key.toUpperCase();
    if (e.key == 'Backspace') TM.code = TM.code.slice(0, -1);
  }
  if (!e.repeat) pressed.add(e.code);
  keys.add(e.code);
  audioInit();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => {
  keys.clear();
  if (state === 'play' && !NET) paused = true;
});
/**
 * Maus-Zustand in logischen Koordinaten (960x640).
 * moved: seit dem letzten Frame bewegt, click: in diesem Frame geklickt, down: Taste gehalten, wheel: Mausrad-Schritte.
 */
const MOUSE = { x: -1, y: -1, moved: false, click: false, down: false, wheel: 0 };
/** Rechnet die Bildschirmposition des Zeigers in Spielkoordinaten um (das Canvas wird skaliert dargestellt). */
function mousePos(e) {
  const r = cv.getBoundingClientRect();
  MOUSE.x = ((e.clientX - r.left) * W) / r.width;
  MOUSE.y = ((e.clientY - r.top) * H) / r.height;
}
cv.addEventListener('pointermove', e => {
  mousePos(e);
  MOUSE.moved = true;
});
cv.addEventListener('pointerdown', e => {
  cv.focus();
  audioInit();
  if (e.button != 0) return;
  mousePos(e);
  MOUSE.click = true;
  MOUSE.down = true;
});
addEventListener('pointerup', () => (MOUSE.down = false));
cv.addEventListener('pointerleave', () => {
  MOUSE.x = MOUSE.y = -1;
  MOUSE.down = false;
});
cv.addEventListener(
  'wheel',
  e => {
    MOUSE.wheel += Math.sign(e.deltaY);
    e.preventDefault();
  },
  { passive: false }
);
/** dn: Taste gerade gedrückt. pr: Taste in diesem Frame neu gedrückt. */
const dn = l => l.some(k => keys.has(k)),
  pr = l => l.some(k => pressed.has(k));
/** Eingabe je Spieler (u d l r f) und Gamepad-Zustand des letzten Frames. */
const IN = [{}, {}],
  PADP = [{}, {}];
let PADS = [],
  padStart = false,
  padToast = { t: 0, s: '' };
/** Erkennt den Controllertyp am Namen (für die Anzeige). */
const PADNAME = id =>
  /054c|playstation|dualsense|dualshock/i.test(id)
    ? 'PlayStation'
    : /057e|nintendo|pro controller/i.test(id)
      ? 'Switch Pro'
      : /xbox|xinput|045e/i.test(id)
        ? 'Xbox'
        : 'Gamepad';
addEventListener('gamepadconnected', e => {
  padToast = { t: 3, s: PADNAME(e.gamepad.id) + '-Controller verbunden' };
  audioInit();
});
addEventListener('gamepaddisconnected', e => {
  padToast = { t: 3, s: PADNAME(e.gamepad.id) + '-Controller getrennt' };
});
/** Liest alle Gamepads (Standard-Mapping): Stick/Kreuz, Feuer, Start, Zurück. p-Felder = neu gedrückt. */
function readPads() {
  PADS = [];
  padStart = false;
  let list = [];
  try {
    list = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean);
  } catch (e) {}
  list.slice(0, 2).forEach((gp, i) => {
    const b = j => !!(gp.buttons[j] && gp.buttons[j].pressed),
      ax = j => gp.axes[j] || 0,
      o = {};
    o.u = b(12) || ax(1) < -0.4;
    o.d = b(13) || ax(1) > 0.4;
    o.l = b(14) || ax(0) < -0.4;
    o.r = b(15) || ax(0) > 0.4;
    o.f = b(0) || b(2) || b(7) || b(5);
    o.st = b(9);
    o.bk = b(1);
    const pv = PADP[i];
    for (const k of ['u', 'd', 'l', 'r', 'f', 'st', 'bk']) o['p' + k] = o[k] && !pv[k];
    PADP[i] = o;
    if (o.pst) padStart = true;
    PADS.push(o);
  });
}
/** Verknüpft Tastatur- und Gamepad-Eingabe eines Spielers. */
const orIn = (o, p) => {
  if (!p) return;
  for (const k of 'udlrf') {
    o[k] = o[k] || p[k];
    o['p' + k] = o['p' + k] || p['p' + k];
  }
};
/** Sammelt die Eingaben beider Spieler. Online liefert der Gast seine Tasten, der Gastgeber nimmt sie für Pilot 2. */
function readInput() {
  readPads();
  if (NET && NET.on) {
    const loc = {};
    for (const k of 'udlrf') {
      loc[k] = dn(CTRL[0][k]) || dn(CTRL[1][k]);
      loc['p' + k] = pr(CTRL[0][k]) || pr(CTRL[1][k]);
    }
    orIn(loc, PADS[0]);
    if (NET.role == 'host') {
      Object.assign(IN[0], loc);
      const r = NET.rk;
      for (const k of 'udlrf') {
        IN[1][k] = !!r[k];
        IN[1]['p' + k] = !!NET.rp[k];
      }
      NET.rp = {};
    } else {
      const m = JSON.stringify(loc);
      if (m !== NET.lastIn) {
        NET.lastIn = m;
        NET.conn.send(JSON.stringify({ t: 'in', k: loc }));
      }
    }
    return;
  }
  CTRL.forEach((c, i) => {
    const o = IN[i];
    for (const k of 'udlrf') {
      o[k] = dn(c[k]);
      o['p' + k] = pr(c[k]);
    }
    orIn(o, PADS[i]);
  });
}
