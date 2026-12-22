/* Biostorm · Smartphone und Tablet (ab v0.4.55, Schritt 7 des Plans zu v0.5.0, Phil 2026-12-12)
   Globale Namen mit Präfix mob/MOB_.

   Inhalt:
   1. Erkennung: Geräte mit Finger als Hauptzeiger schalten den Handy-Modus ein (Klasse body.mob).
      Dann fallen Kopfzeile, Fußzeile und Seitenleisten weg, das Spielfeld nimmt den ganzen Bildschirm.
      Gespielt wird quer (Phil: Empfehlung A); hochkant zeigt ein Hinweis "Gerät drehen".
   2. Steuerung (Phil: "Lieber fester Stick"): ein fester Analog-Stick unten links, solange der Daumen darauf
      liegt, feuert das Schiff (loslassen lädt wie bei der Feuertaste den Ladeschuss). Rechts Knöpfe für
      Bombe und Resonanz (js/reso.js), oben rechts Pause und Vollbild. Option "Touch-Seiten" spiegelt alles
      für Linkshänder. Der Stick liefert sx/sy wie ein Gamepad-Stick (js/controls.js stickVec), dadurch läuft
      er ohne Sonderweg durch updPlayers (js/player.js) und online über die Gast-Eingabe (js/core.js).
   3. Menüs: Tippen ist ein Mausklick (hot() in js/ui.js). Für den Raumcode öffnet ein verstecktes
      Eingabefeld die Bildschirmtastatur.
   4. HUD im Spielfeld: ohne Seitenleisten zeigt eine schmale Kopfzeile Schild, Leben, Bomben und Punkte,
      solo dazu Kasse und Sektor-Strecke (mobHud, gerufen aus drawPlay in js/ui.js).
   5. Vibration: die Option "Rumble" (js/feedback.js) lässt auch das Handy vibrieren (navigator.vibrate,
      Android; iPhones erlauben es Webseiten nicht).
   6. Handy-App (PWA): über http(s) bekommt die Seite ein Manifest und einen Service Worker (sw.js), damit sie
      sich auf den Startbildschirm legen lässt und offline im Vollbild läuft. Per Doppelklick (file://) bleibt
      beides aus, dort gibt es weder Manifest noch Service Worker.
   Grafik bleibt auch auf dem Handy "Modern" (Phil, 2026-12-12). */

/* ---------- 1. Erkennung und Zustand ---------- */

/** Speicherschlüssel der Option "Touch-Seiten" (Linkshänder). */
const MOB_LEFTY_KEY = 'biostorm-touch-left';

/**
 * Zustand des Handy-Modus.
 * on: Handy-Modus aktiv (Finger als Hauptzeiger oder erster Fingertipp).
 * lefty: Seiten gespiegelt (Stick rechts, Knöpfe links).
 * stick: laufender Daumen auf dem Stick (id des Zeigers, Mittelpunkt cx/cy und Radius r in CSS-Pixeln der
 *        Bühne, aktueller Ausschlag vx/vy je -1…1), null = kein Daumen.
 * bomb/reso: Knopf seit dem letzten Bild gedrückt (wird in mobSteer verbraucht).
 * fsTried: Vollbild wurde beim ersten Fingertipp schon einmal angefragt.
 * key: zuletzt gesetzte Anzeige (nur bei Änderungen das DOM anfassen).
 */
const MOB = {
  on: false,
  lefty: false,
  stick: null,
  pfire: false,
  bomb: false,
  reso: false,
  fsTried: false,
  key: '',
  layoutKey: ''
};
try {
  MOB.lefty = localStorage.getItem(MOB_LEFTY_KEY) == '1';
} catch (e) {}

/** Totzone des Touch-Sticks (Anteil am Radius): kleine Daumenbewegungen in der Mitte zählen nicht. */
const MOB_DEAD = 0.14;
/** Ab diesem Ausschlag (Anteil am Radius) fliegt das Schiff mit vollem Tempo. */
const MOB_FULL = 0.85;

/** Hat das Gerät einen Finger als Hauptzeiger (Handy, Tablet)? Laptops mit Touchscreen zählen erst beim ersten Tipp. */
function mobDetect() {
  try {
    return matchMedia('(pointer: coarse)').matches && 'ontouchstart' in window;
  } catch (e) {
    return false;
  }
}

/** Schaltet den Handy-Modus ein (Layout, Knöpfe) und passt das Spielfeld an die neue Fläche an. */
function mobEnable() {
  if (MOB.on) return;
  MOB.on = true;
  document.body.classList.add('mob');
  document.body.classList.toggle('mob-left', MOB.lefty);
  MOB.layoutKey = '';
  fit();
}

/** Läuft gerade ein Flug, in dem Stick und Knöpfe gelten (keine Pause, kein Menü)? */
const mobLive = () => MOB.on && state == 'play' && !paused && !!G;

/* ---------- 2. Bedienelemente (DOM über dem Spielfeld, innerhalb von #stage, damit sie im Vollbild bleiben) ---------- */

/** Baut Stick, Knöpfe, Hinweis "Gerät drehen" und das versteckte Eingabefeld für den Raumcode. */
const MOB_UI = (() => {
  const root = document.createElement('div');
  root.id = 'mob';
  root.innerHTML =
    '<div class="mstick"><i></i></div>' +
    '<button type="button" class="mbtn mbomb" aria-label="Bombe"><span class="mic">✸</span><b></b></button>' +
    '<button type="button" class="mbtn mreso" aria-label="Resonanz"><span class="mic">≋</span></button>' +
    '<button type="button" class="mbtn mroll" aria-label="Ausweichrolle"><span class="mic">↻</span></button>' +
    '<button type="button" class="mbtn msmall mpause" aria-label="Pause">❚❚</button>' +
    '<button type="button" class="mbtn msmall mfs" aria-label="Vollbild">⛶</button>' +
    '<div class="mrotate"><div class="mrot-ic"></div><p></p></div>' +
    '<input class="mcode" type="text" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Raumcode">';
  stage.appendChild(root);
  const q = s => root.querySelector(s);
  return {
    root,
    stick: q('.mstick'),
    knob: q('.mstick i'),
    bomb: q('.mbomb'),
    bombN: q('.mbomb b'),
    reso: q('.mreso'),
    roll: q('.mroll'),
    pause: q('.mpause'),
    fs: q('.mfs'),
    rotate: q('.mrotate p'),
    code: q('.mcode')
  };
})();

/**
 * Ordnet Stick und Knöpfe an. Im Querformat bleiben neben dem 3:2-Spielfeld meist schwarze Ränder:
 * Passen Stick und Knöpfe dort hinein, stehen sie außerhalb des Spielfelds, sonst halb durchsichtig darüber.
 * Alle Maße in CSS-Pixeln der Bühne (#stage).
 */
function mobLayout() {
  const sw = stage.clientWidth,
    sh = stage.clientHeight,
    gut = Math.max(0, (sw - scr.clientWidth) / 2),
    key = [sw, sh, gut, MOB.lefty].join();
  if (key == MOB.layoutKey) return;
  MOB.layoutKey = key;
  // Stick-Radius nach Bildschirmhöhe (Handy quer ~360–430 px hoch), Knöpfe etwas kleiner als der Stick
  const r = Math.round(clamp(sh * 0.15, 42, 78)),
    b = Math.round(r * 0.82),
    // Stick mit Abstand zum Handyrand (Phil, 2026-12-12: weiter zur Mitte, damit der Daumen Platz hat):
    // im schwarzen Rand an dessen innerer Kante, darf dabei etwas ins Spielfeld ragen; ohne Rand gut eine
    // Stickbreite vom Bildschirmrand entfernt
    edge = gut > 2 * r + 12 ? Math.min(gut / 2 + r * 0.75, gut) : r * 1.9 + 16,
    side = x => (MOB.lefty ? sw - x : x), // Linkshänder: links und rechts tauschen
    put = (el, x, y, d) => {
      el.style.width = el.style.height = d + 'px';
      el.style.left = Math.round(x - d / 2) + 'px';
      el.style.top = Math.round(y - d / 2) + 'px';
    };
  // Stick unten links (Linkshänder: unten rechts); MOB.stick rechnet mit genau diesem Mittelpunkt
  MOB.cx = side(edge);
  MOB.cy = sh - r - 40; // etwas höher, auch unten bleibt Platz zum Rand
  MOB.r = r;
  put(MOB_UI.stick, MOB.cx, MOB.cy, 2 * r);
  // Bombe unten rechts (Daumen), Resonanz darüber. Im Rand stehen beide genau übereinander; über dem Spielfeld
  // rückt die Resonanz etwas zur Mitte, damit der Daumen sie im Bogen erreicht
  const inGut = gut > 2 * b + 12,
    bx = sw - (inGut ? gut / 2 : b + 22),
    rx = inGut ? bx : bx - b * 0.6;
  put(MOB_UI.bomb, side(bx), sh - b - 26, 2 * b);
  put(MOB_UI.reso, side(rx), sh - 3 * b - 44, 2 * b);
  // Ausweichrolle links neben der Bombe: Der Daumen wippt zwischen beiden (js/flight.js)
  put(MOB_UI.roll, side(bx - b * 2.15), sh - b * 0.85 - 26, 1.7 * b);
  // Pause und Vollbild klein oben in der Ecke
  const s = Math.round(clamp(sh * 0.1, 34, 46));
  put(MOB_UI.pause, side(sw - s / 2 - 12), s / 2 + 12, s);
  put(MOB_UI.fs, side(sw - s * 1.5 - 22), s / 2 + 12, s);
}

/** Berechnet den Stick-Ausschlag aus der Daumenposition (CSS-Pixel der Bühne) und setzt den Knauf. */
function mobStickMove(x, y) {
  const st = MOB.stick;
  let vx = (x - MOB.cx) / MOB.r,
    vy = (y - MOB.cy) / MOB.r;
  const m = Math.hypot(vx, vy);
  if (m > 1) {
    vx /= m;
    vy /= m;
  }
  st.vx = vx;
  st.vy = vy;
  // Knauf folgt dem Daumen bis an den Rand des Sticks
  MOB_UI.knob.style.transform = `translate(${Math.round(vx * MOB.r * 0.62)}px,${Math.round(vy * MOB.r * 0.62)}px)`;
}

/**
 * Flugvektor des Sticks (Länge 0…1) wie stickVec in js/controls.js: rund gerechnet, Totzone in der Mitte,
 * volles Tempo ab MOB_FULL, auf 0,05 gerundet (online schickt der Gast nur spürbare Änderungen).
 */
function mobStickVec() {
  const st = MOB.stick;
  if (!st) return [0, 0];
  const m = Math.hypot(st.vx, st.vy);
  if (m <= MOB_DEAD) return [0, 0];
  const k = clamp((m - MOB_DEAD) / (MOB_FULL - MOB_DEAD), 0, 1) / m,
    q = v => Math.round(v * 20) / 20;
  return [q(st.vx * k), q(st.vy * k)];
}

/** Position eines Zeigers in CSS-Pixeln der Bühne. */
function mobStagePos(e) {
  const r = stage.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}

/** Liegt der Punkt (Bühne) in der Stick-Hälfte? Großzügig: die ganze untere Ecke auf der Stick-Seite. */
function mobInStickZone(x, y) {
  const sw = stage.clientWidth,
    half = MOB.lefty ? x > sw * 0.55 : x < sw * 0.45;
  return half && y > stage.clientHeight * 0.3;
}

/**
 * Erster Fingertipp: Handy-Modus an (falls die Erkennung ihn verpasst hat), Vollbild und Querformat anfragen.
 * Das Vollbild geht nur aus einer Berührung heraus; iPhones kennen es nicht (dort hilft "Zum Home-Bildschirm").
 */
function mobFirstTouch() {
  mobEnable();
  if (MOB.fsTried || document.fullscreenElement || mobStandalone()) return;
  MOB.fsTried = true;
  mobFullscreen();
}

/** Vollbild auf der Bühne an und das Querformat festhalten (beides darf still scheitern). */
function mobFullscreen() {
  try {
    if (!stage.requestFullscreen) return;
    const p = stage.requestFullscreen({ navigationUI: 'hide' });
    if (p && p.then)
      p.then(() => {
        try {
          const l = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape');
          if (l && l.catch) l.catch(() => {});
        } catch (e) {}
      }).catch(() => {});
  } catch (e) {}
}

/** Läuft das Spiel als installierte App (vom Startbildschirm)? Dann ist es schon randlos. */
const mobStandalone = () => {
  try {
    return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  } catch (e) {
    return false;
  }
};

// Fingertipps auf der Bühne: im Flug gehören sie Stick und Knöpfen, sonst sind sie Mausklicks (Menüs).
// Fangphase, damit der Flug-Tipp nicht zusätzlich beim Spielfeld-Canvas als Klick oder Mausziel ankommt.
stage.addEventListener(
  'pointerdown',
  e => {
    if (e.pointerType != 'touch') return;
    mobFirstTouch();
    audioInit();
    // Raumcode eingeben: das versteckte Feld holt die Bildschirmtastatur (nur aus einer Berührung heraus möglich)
    if (state == 'title' && TM.mode == 'join') {
      MOB_UI.code.value = TM.code;
      MOB_UI.code.focus();
    }
    if (!mobLive() || e.target.closest('.mbtn')) return;
    e.stopPropagation();
    e.preventDefault();
    const [x, y] = mobStagePos(e);
    if (MOB.stick || !mobInStickZone(x, y)) return;
    MOB.stick = { id: e.pointerId, vx: 0, vy: 0 };
    MOB.pfire = true;
    MOB_UI.stick.classList.add('on');
    try {
      stage.setPointerCapture(e.pointerId);
    } catch (err) {}
    mobStickMove(x, y);
  },
  true
);
stage.addEventListener(
  'pointermove',
  e => {
    if (e.pointerType != 'touch') return;
    // Im Flug kein Mausziel aus Fingerbewegungen (sonst flöge das Schiff zum Finger, js/core.js)
    if (mobLive()) e.stopPropagation();
    if (MOB.stick && e.pointerId == MOB.stick.id) mobStickMove(...mobStagePos(e));
  },
  true
);
/** Daumen weg vom Stick: Knauf zurück in die Mitte, Feuer aus (der Ladeschuss beginnt zu laden). */
function mobStickEnd(e) {
  if (!MOB.stick || (e && e.pointerId != MOB.stick.id)) return;
  MOB.stick = null;
  MOB_UI.stick.classList.remove('on');
  MOB_UI.knob.style.transform = '';
}
stage.addEventListener('pointerup', mobStickEnd, true);
stage.addEventListener('pointercancel', mobStickEnd, true);

/** Verdrahtet einen Knopf: reagiert sofort beim Berühren (nicht erst beim Loslassen) und leuchtet kurz auf. */
function mobButton(el, fn) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    el.classList.add('down');
    fn();
  });
  const up = () => el.classList.remove('down');
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
  el.addEventListener('contextmenu', e => e.preventDefault());
}
mobButton(MOB_UI.bomb, () => (MOB.bomb = true));
mobButton(MOB_UI.reso, () => (MOB.reso = true));
mobButton(MOB_UI.roll, () => (MOB.roll = true));
mobButton(MOB_UI.pause, () => {
  if (state == 'play' && !paused) setPause(true);
});
mobButton(MOB_UI.fs, () => (document.fullscreenElement ? toggleFS() : mobFullscreen()));

// Raumcode über die Bildschirmtastatur: das Feld ist die Quelle, TM.code folgt ihm (nur Buchstaben und Ziffern)
MOB_UI.code.addEventListener('input', () => {
  const v = MOB_UI.code.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  MOB_UI.code.value = v;
  if (state == 'title' && TM.mode == 'join') TM.code = v;
});
MOB_UI.code.addEventListener('keydown', e => {
  // Enter auf der Bildschirmtastatur: Tastatur schließen, das Spiel nimmt Enter selbst (js/main.js)
  if (e.key == 'Enter') MOB_UI.code.blur();
});

/**
 * Ergänzt die Eingabe o des Piloten, der auf diesem Gerät mit dem Finger fliegt (lokal Pilot 1, online das
 * eigene Schiff): Stick als sx/sy, Feuer solange der Daumen liegt, Bombe, Resonanz und Rolle aus den Knöpfen.
 * Gerufen aus readInput (js/core.js) nach Tastatur, Gamepad und Maus.
 */
function mobSteer(o) {
  if (!mobLive()) {
    MOB.bomb = MOB.reso = MOB.roll = MOB.pfire = false;
    return;
  }
  if (MOB.stick) {
    const [sx, sy] = mobStickVec();
    o.sx = sx;
    o.sy = sy;
    o.mx = o.my = null; // der Stick hat Vorrang vor einem alten Mausziel
    o.f = true;
    if (MOB.pfire) o.pf = true;
  }
  MOB.pfire = false;
  if (MOB.bomb) o.b = o.pb = true;
  if (MOB.reso) o.x = o.px = true;
  if (MOB.roll) o.v = o.pv = true;
  MOB.bomb = MOB.reso = MOB.roll = false;
}

/** Schiff des Fingerpiloten (für Anzeigen an den Knöpfen). */
const mobShip = () => (NET && NET.on ? ownShip() : G && G.players[0]);

/**
 * Jedes Bild: Handy-Modus-Klassen setzen (Knöpfe nur im Flug), Anordnung prüfen, Bombenzahl und
 * Resonanz-Füllung an den Knöpfen zeigen, Vollbild-Knopf nur, wenn Vollbild möglich und noch nicht an.
 */
function mobTick() {
  if (!MOB.on) return;
  mobLayout();
  const live = mobLive();
  if (!live && MOB.stick) mobStickEnd();
  const p = live ? mobShip() : null,
    bombs = p ? p.bombs : 0,
    full = p ? (p.rs || 0) >= RESO.max || p.ro > 0 : false,
    fill = p ? Math.round(clamp(p.ro > 0 ? p.ro / RESO.dur : (p.rs || 0) / RESO.max, 0, 1) * 20) : 0,
    rollK = p ? Math.round((1 - clamp(p.rcd / ROLL.cool, 0, 1)) * 10) : 0, // Ladestand der Ausweichrolle
    fsOk = !!stage.requestFullscreen && !document.fullscreenElement && !mobStandalone(),
    key = [live, bombs, full, fill, rollK, fsOk, MOB.lefty].join();
  if (key == MOB.key) return;
  MOB.key = key;
  document.body.classList.toggle('mob-play', live);
  document.body.classList.toggle('mob-left', MOB.lefty);
  MOB_UI.bombN.textContent = bombs;
  MOB_UI.bomb.classList.toggle('empty', !bombs);
  MOB_UI.reso.classList.toggle('full', full);
  MOB_UI.reso.style.setProperty('--k', fill * 5 + '%');
  MOB_UI.roll.style.setProperty('--k', rollK * 10 + '%');
  MOB_UI.fs.style.display = fsOk ? '' : 'none';
}

/** Option "Touch-Seiten": Stick rechts und Knöpfe links (Linkshänder) oder umgekehrt; gespeichert. */
function toggleMobLefty() {
  MOB.lefty = !MOB.lefty;
  try {
    localStorage.setItem(MOB_LEFTY_KEY, MOB.lefty ? '1' : '0');
  } catch (e) {}
  MOB.layoutKey = MOB.key = '';
  sfx('select');
}
/** Anzeigename der Option (deutsch, tr() übersetzt). */
const mobLeftyName = () => (MOB.lefty ? 'Stick rechts' : 'Stick links');

/** Texte im DOM (Hinweis "Gerät drehen", Knopf-Namen für Screenreader) in der aktuellen Sprache, aus applyLangDom. */
function mobLangDom() {
  MOB_UI.rotate.textContent = tr('Bitte das Gerät quer halten');
  MOB_UI.bomb.setAttribute('aria-label', tr('Bombe'));
  MOB_UI.reso.setAttribute('aria-label', tr('Resonanz'));
  MOB_UI.roll.setAttribute('aria-label', tr('Ausweichrolle'));
  MOB_UI.pause.setAttribute('aria-label', tr('Pause'));
  MOB_UI.fs.setAttribute('aria-label', tr('Vollbild'));
  MOB_UI.code.setAttribute('aria-label', tr('Raumcode eingeben'));
}

/* ---------- 4. HUD im Spielfeld (statt der Seitenleisten) ---------- */

/**
 * Schmale Anzeige oben im Spielfeld, nur im Handy-Modus: je Pilot Punkte, Schildbalken, Leben und Bomben
 * (Pilot 1 links, Pilot 2 rechts), solo rechts Kasse und Strecke bis zum Boss. Die Schiffe kommen nie über
 * y = 64 (js/player.js), dort stört die Zeile kaum. Resonanz und Bomben zeigen zusätzlich die Knöpfe.
 */
function mobHud() {
  if (!MOB.on || !G) return;
  // Am Handy ist das Spielfeld nur gut halb so breit wie die Logik (960): Schrift und Balken darum groß
  const top = 6,
    w = 230,
    h = 50;
  /** Karte eines Piloten mit linker Kante x. */
  const pilot = (p, i, x) => {
    if (!p) return;
    const e = p.out ? 0 : clamp(p.energy / 100, 0, 1),
      low = e <= 0.3 && !p.out,
      col = low ? '#ff4b4b' : p.c;
    ctx.fillStyle = '#04060aaa';
    ctx.fillRect(x, top, w, h);
    ctx.fillStyle = p.c;
    ctx.fillRect(x, top, 3, h);
    txt('P' + (i + 1), x + 10, top + 19, 15, p.c, 'left');
    txt(String(p.score).padStart(7, '0'), x + w - 8, top + 19, 17, '#ffffff', 'right');
    // Schild als Segmentbalken (10 Felder)
    for (let j = 0; j < 10; j++) {
      ctx.fillStyle = j < Math.ceil(e * 10 - 0.001) ? col : '#ffffff1c';
      ctx.fillRect(x + 10 + j * 12, top + 30, 10, 11);
    }
    // Leben (Raute) und Bomben (Stern) rechts neben dem Schild
    txt('♦' + Math.max(0, p.lives) + ' ✸' + p.bombs, x + w - 8, top + 42, 16, '#cdb8ff', 'right', 600);
  };
  pilot(G.players[0], 0, 6);
  if (G.n > 1) pilot(G.players[1], 1, W - w - 6);
  else {
    // Solo: Kasse, Kombo und Strecke bis zum Boss rechts oben
    const x = W - w - 6;
    ctx.fillStyle = '#04060aaa';
    ctx.fillRect(x, top, w, h);
    ctx.fillStyle = PAL.rim;
    ctx.fillRect(x + w - 3, top, 3, h);
    txt('¢ ' + G.cash, x + 10, top + 21, 17, '#ffd25e', 'left');
    if (comboMult() > 1) txt('x' + comboMult(), x + w - 12, top + 21, 17, '#ffd25e', 'right');
    const k = G.phase == 'warn' || G.phase == 'boss' ? 1 : clamp(G.wt / (G.len || 1), 0, 1);
    ctx.fillStyle = '#ffffff1c';
    ctx.fillRect(x + 10, top + 33, w - 24, 7);
    ctx.fillStyle = G.phase == 'boss' ? '#ff3b6b' : PAL.rim;
    ctx.fillRect(x + 10, top + 33, (w - 24) * k, 7);
  }
}

/* ---------- 5. Vibration ---------- */

/** Zeitpunkt, bis zu dem die letzte Vibration läuft, und ihre Stärke (ein schwacher Puls stört keinen starken). */
const MOB_BUZZ = { until: 0, k: 0 };

/**
 * Lässt das Handy für Pilot i vibrieren, wenn er mit dem Finger fliegt und kein Gamepad hält.
 * fx = Eintrag aus FB_RUMBLE_FX (js/feedback.js): Stärke und Dauer; das Handy kennt nur an/aus, darum wird
 * schwaches Rumble kürzer. Die Option "Rumble" (Aus/Sanft/Voll) gilt auch hier.
 */
function mobBuzz(i, fx, scale = 1) {
  if (!MOB.on || !navigator.vibrate || document.hidden) return;
  if (typeof fbPadOf == 'function' && fbPads()[fbPadOf(i)]) return; // Gamepad rumpelt schon
  const mine = NET && NET.on ? i == (NET.role == 'guest' ? 1 : 0) : i == 0;
  if (!mine) return;
  const lvl = FB_RUMBLE_LEVELS[FB_RUMBLE].k,
    k = clamp(Math.max(fx.strong, fx.weak) * scale * lvl, 0, 1);
  if (k < 0.08) return;
  const now = performance.now();
  if (now < MOB_BUZZ.until && k < MOB_BUZZ.k) return;
  const ms = Math.round(clamp(fx.ms * (0.35 + 0.65 * k), 15, 600));
  MOB_BUZZ.until = now + ms;
  MOB_BUZZ.k = k;
  try {
    navigator.vibrate(ms);
  } catch (e) {}
}

/* ---------- 6. Handy-App (PWA) ---------- */

/**
 * Über http(s) (GitHub Pages, lokaler Server): Manifest, App-Symbol und Service Worker einhängen.
 * Per Doppelklick (file://) nichts davon: Browser lehnen Manifeste und Service Worker dort ab und
 * würden Fehler in die Konsole schreiben.
 */
(function mobPwa() {
  if (!/^https?:$/.test(location.protocol)) return;
  const link = (rel, href) => {
    const l = document.createElement('link');
    l.rel = rel;
    l.href = href;
    document.head.appendChild(l);
  };
  link('manifest', 'manifest.webmanifest');
  link('apple-touch-icon', 'icons/icon-180.png');
  // Service Worker nur auf sicheren Seiten (https oder localhost); Fehler beim Registrieren bleiben still
  if ('serviceWorker' in navigator && (location.protocol == 'https:' || /^(localhost|127\.)/.test(location.hostname))) {
    // Die Skripte hängt der Ladebildschirm erst nach und nach ein (js/loader.js): ist die Seite schon fertig, gleich anmelden
    const reg = () => navigator.serviceWorker.register('sw.js').catch(() => {});
    if (document.readyState == 'complete') reg();
    else addEventListener('load', reg);
  }
})();

// Start: Handy erkannt? Dann gleich im Handy-Layout beginnen (sonst erst beim ersten Fingertipp)
if (mobDetect()) mobEnable();
