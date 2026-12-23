/* Biostorm · Text-Ebene: HUD, Händler-Bildschirm, Titel, Pause, Sieg, Game Over */
/* Text-Ebene */
const PXF = '"Press Start 2P",monospace';
/** Text auf der Overlay-Ebene. w = 700 nutzt die Pixelschrift, mw = maximale Breite (verkleinert automatisch). */
function txt(s, x, y, size, c, al = 'center', w = 700, mw = W - 16) {
  s = tr(String(s)); // in die eingestellte Sprache übersetzen
  if (w == 700) {
    const ps = size <= 12 ? 8 : size <= 16 ? 12 : size <= 24 ? 16 : size <= 36 ? 24 : 32;
    ctx.font = `${ps}px ${PXF}`;
  } else ctx.font = `${w} ${size}px ${FONT}`;
  ctx.textAlign = al;
  const m = ctx.measureText(s).width;
  ctx.save();
  if (m > mw) {
    const k = mw / m,
      ax = al == 'center' ? x : al == 'right' ? x : x;
    ctx.translate(ax, y);
    ctx.scale(k, 1);
    ctx.translate(-ax, -y);
  }
  if (w == 700) {
    ctx.fillStyle = '#000000aa';
    ctx.fillText(s, x + 2, y + 2);
  }
  ctx.fillStyle = c;
  ctx.fillText(s, x, y);
  ctx.restore();
}
/** Bricht Text in Zeilen von höchstens w Pixeln um. */
function wrap(s, x, y, mw, lh, size, c) {
  s = tr(s);
  ctx.font = `500 ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = c;
  let line = '';
  for (const w of s.split(' ')) {
    const tst = line ? line + ' ' + w : w;
    if (ctx.measureText(tst).width > mw && line) {
      ctx.fillText(line, x, y);
      y += lh;
      line = w;
    } else line = tst;
  }
  ctx.fillText(line, x, y);
  return y; // Grundlinie der letzten Zeile, damit Aufrufer darunter weiterschreiben können
}
/** Dunkles Feld mit Rahmen für Menüs und Hinweise. */
function panel(x, y, w, h, stroke) {
  ctx.fillStyle = '#05070bf2';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke || '#2a3646';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#ffffff10';
  ctx.fillRect(x + 3, y + 3, w - 6, 2);
}
/* ---------- Maus: klickbare Flächen ---------- */

/**
 * Klickbare Flächen des zuletzt gezeichneten Bildes. Die Zeichenfunktionen tragen sie mit hot() ein,
 * mouseTick() wertet sie im nächsten Frame aus. Später eingetragene Flächen liegen oben (Overlays).
 */
let HOT = [];
/**
 * Trägt eine klickbare Fläche ein. h: Aktionen, alle optional:
 * hover() beim Überfahren, click() beim Klick, drag(fx) solange gedrückt (fx = 0..1 waagerecht in der Fläche).
 * Eine Fläche ohne Aktionen blockt nur, was darunter liegt (z. B. der Hintergrund eines Fensters).
 */
function hot(x, y, w, h, act = {}) {
  HOT.push({ x, y, w, h, ...act });
}
/** Liegt der Mauszeiger im Rechteck? */
function mouseIn(x, y, w, h) {
  return MOUSE.x >= x && MOUSE.x < x + w && MOUSE.y >= y && MOUSE.y < y + h;
}
/** Wertet Maus-Bewegung, Klick und Ziehen gegen die Flächen des letzten Bildes aus (vor update() aufrufen). */
function mouseTick() {
  let top = null;
  for (let i = HOT.length - 1; i >= 0; i--) {
    const r = HOT[i];
    if (mouseIn(r.x, r.y, r.w, r.h)) {
      top = r;
      break;
    }
  }
  const fx = top ? clamp((MOUSE.x - top.x) / top.w, 0, 1) : 0;
  if (top && MOUSE.moved && top.hover) top.hover();
  if (top && MOUSE.click && top.click) top.click(fx);
  if (top && MOUSE.down && top.drag) top.drag(fx);
  // Handzeiger über allem, was man anklicken kann; im Spiel mit Maussteuerung ein Fadenkreuz als Ziel
  cv.style.cursor = top && (top.click || top.drag) ? 'pointer' : mouseMoves() ? 'crosshair' : '';
  MOUSE.moved = MOUSE.click = false;
}
/** Setzt eine Lautstärke (mus oder sfx) aus der Mausposition auf dem Regler (fx = 0..1). */
function volFromMouse(k, fx) {
  const want = Math.round(fx * 10) / 10;
  if (want != VOL[k]) setVol(k, want - VOL[k]);
}

/**
 * HUD im Spielfeld während des Bosskampfs: nur ein schmaler Zeitbalken für offene Fenster (Auge offen,
 * Schild unten, Hälfte regeneriert). Bosse zeigen bewusst keinen Text (Phil, 2026-12-10).
 */
function drawHUD() {
  const b = G.boss;
  if (!b || b.dying || !b.gOn || !(b.gMax > 0)) return;
  const k = clamp(b.gT / b.gMax, 0, 1),
    blink = k < 0.3 && ((tt * 8) | 0) % 2; // kurz vor Ende blinkt der Balken
  ctx.fillStyle = '#04060acc';
  ctx.fillRect(W / 2 - 124, 12, 248, 10);
  ctx.fillStyle = blink ? '#ffffff' : PAL.acc;
  ctx.fillRect(W / 2 - 120, 15, 240 * k, 4);
}

/* ---------- Seitenleisten (HTML neben dem Spielfeld) ---------- */
const SIDE = { L: document.getElementById('sideL'), R: document.getElementById('sideR'), last: '', tight: 0, h: '' };

/* ---------- Pixel-Icons für die Seitenleisten ---------- */

/**
 * Kleine Pixel-Icons als Bitmuster (9 × 9): '#' = Farbe des Icons, '+' = heller Glanzpunkt, sonst leer.
 * Werden als scharfes SVG gezeichnet (sideIcon), passend zum Pixel-Look des Spiels.
 */
const ICONS = {
  shield: ['.#######.', '#########', '###+#####', '##++#####', '###+#####', '#########', '.#######.', '..#####..', '....#....'],
  ship: ['....#....', '...###...', '...#+#...', '..#####..', '.#######.', '#########', '##.###.##', '#...#...#', '.........'],
  bomb: ['......#+.', '.....#...', '...###...', '..#####..', '.##+####.', '.#+#####.', '.#######.', '..#####..', '...###...'],
  plasma: ['#...#...#', '#...#...#', '.#..#..#.', '.#..#..#.', '..#.#.#..', '..#.#.#..', '...###...', '...#+#...', '...###...'],
  lance: ['....+....', '....#....', '....#....', '...###...', '...#+#...', '...#+#...', '...#+#...', '..#####..', '...###...'],
  needle: ['.#.....#.', '...#.#...', '#.......#', '..#...#..', '....#....', '.#.....#.', '...#.#...', '...###...', '...#+#...'],
  side: ['.........', '..#...#..', '.##...##.', '###+.+###', '.##...##.', '..#...#..', '.........', '.........', '.........'],
  rear: ['...###...', '...#+#...', '...###...', '.........', '...###...', '.#######.', '..#####..', '...###...', '....#....'],
  homing: ['......##.', '.....#+#.', '....###..', '...###...', '..###....', '.##......', '##.......', '#........', '.........'],
  drone: ['...###...', '..#...#..', '.#.....#.', '#...+...#', '#..#+#..#', '#...+...#', '.#.....#.', '..#...#..', '...###...'],
  regen: ['.#######.', '####+####', '####+####', '##+++++##', '####+####', '####+####', '.#######.', '..#####..', '....#....'],
  magnet: ['##.....##', '##.....##', '++.....++', '##.....##', '##.....##', '.##...##.', '..#####..', '...###...', '.........'],
  refl: ['.#######.', '#.......#', '.........', '...+.+...', '....#....', '...#.#...', '..#...#..', '.#.....#.', '.........'],
  bolt: ['.....###.', '....###..', '...###...', '..#####..', '...+##...', '...##....', '..##.....', '.##......', '.#.......'],
  link: ['.........', '.##...##.', '#..#.#..#', '#..+++..#', '#..#.#..#', '.##...##.', '.........', '.........', '.........'],
  cash: ['....#....', '...###...', '..##+##..', '.##+####.', '#########', '.#######.', '..#####..', '...###...', '....#....'],
  combo: ['#.......#', '.#.....#.', '..#...#..', '...#+#...', '....+....', '...#+#...', '..#...#..', '.#.....#.', '#.......#']
};
/** Fertige SVG-Texte je Icon, Farbe und Größe (die Leisten werden oft neu gebaut). */
const ICON_CACHE = {};
/** Pixel-Icon k in Farbe c, px = Bildschirmpixel je Icon-Pixel. */
function sideIcon(k, c, px = 2) {
  const key = k + c + px;
  if (ICON_CACHE[key]) return ICON_CACHE[key];
  const rows = ICONS[k],
    w = rows[0].length,
    h = rows.length;
  let rects = '';
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch == '#') rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`;
      else if (ch == '+') rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="#ffffff"/>`;
    })
  );
  return (ICON_CACHE[key] =
    `<svg class="ico" width="${w * px}" height="${h * px}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`);
}
/** Icon der Module (Kennung wie in MODS, js/weapons.js). */
const MOD_ICON = { side: 'side', rear: 'rear', homing: 'homing', drone: 'drone', regen: 'regen', magnet: 'magnet', refl: 'refl' };
/** Volle Modulnamen für die Seitenleiste (Kurzname aus MODS wäre zu kryptisch). */
const MOD_NAME = {
  side: 'Flanke',
  rear: 'Heck',
  homing: 'Sporen',
  drone: 'Drohne',
  regen: 'Schildgen.',
  magnet: 'Magnet',
  refl: 'Reflektor'
};

/* ---------- Bausteine ---------- */

/** Rundet einen Anteil 0..1 auf Prozent in 5er-Schritten (weniger DOM-Änderungen bei laufenden Balken). */
const pct5 = v => Math.round(clamp(v, 0, 1) * 20) * 5;
/** Balken mit Anteil v (0..1) in Farbe c; cls: 'seg' = in 10 Segmente geteilt (Schild), 'thin' = schmal. */
const sideMeter = (v, c, cls = '') =>
  `<span class="meter ${cls}" style="color:${c}"><i style="width:${pct5(v)}%"></i></span>`;
/** Wiederholt ein Icon: n gefüllt, bis max gedimmt (Leben, Bomben). */
function iconRow(k, n, max, c) {
  let s = '';
  for (let j = 0; j < Math.max(n, max); j++) s += j < n ? sideIcon(k, c) : `<span class="off">${sideIcon(k, '#33404d')}</span>`;
  return s;
}
/** Zustands-Plakette mit Icon, Text und optionalem Wert (Schnellfeuer, Verbund …). */
const chip = (icon, c, label, val = '') =>
  `<span class="chip" style="color:${c}">${sideIcon(icon, c)}<span>${tr(label)}</span><b>${val}</b></span>`;

/* ---------- Pilotenkarte ---------- */

/**
 * Status eines Piloten: Kopf mit Punkten, Schild, Leben und Bomben, Hauptwaffe mit Stufe und Ladung,
 * die drei Modul-Steckplätze als Kacheln und kurzzeitige Zustände als Plaketten.
 */
function sidePilot(p, i) {
  if (!p) return '';
  return (
    `<div class="card${fbCardClass(i)}" style="--pc:${p.c}">` +
    `<div class="head"><span class="name">${tr('PILOT ' + (i + 1))}</span>` +
    `<span class="score">${String(p.score).padStart(7, '0')}</span></div>` +
    sideHull(p) +
    sideWeapon(p) +
    sideModules(p) +
    sideStatus(p) +
    `</div>`
  );
}

/** Schild als großer Segmentbalken mit Zahl, darunter Leben und Bomben als Icons; Zustand bei Abschuss. */
function sideHull(p) {
  const e = Math.max(0, Math.round(p.energy)),
    low = e <= 30 && !p.out,
    col = low ? '#ff4b4b' : p.c;
  let state = '';
  if (p.out)
    // Ausgeschieden: zu zweit wartet die Rettungskapsel auf den Partner (Fortschritt der Bergung)
    state =
      G.n > 1
        ? `<div class="alert">${tr('KAPSEL')} ${pct5(p.rev / REVIVE_TIME)}%</div>`
        : `<div class="alert">${tr('AUS')}</div>`;
  else if (p.dead > 0) state = `<div class="alert">${tr('ZERSTÖRT')} · ${Math.ceil(p.dead)}s</div>`;
  return (
    `<div class="sec">` +
    `<div class="line">${sideIcon('shield', col)}<span class="lab">${tr('SCHILD')}</span>` +
    `<b class="num${low ? ' warn' : ''}">${p.out ? '—' : e}</b></div>` +
    sideMeter(p.out ? 0 : e / 100, col, 'seg') +
    state +
    `<div class="icons">${iconRow('ship', Math.min(p.lives, 6), 0, p.c)}</div>` +
    `<div class="icons">${iconRow('bomb', p.bombs, BOMB_MAX, '#cdb8ff')}</div>` +
    `</div>`
  );
}

/** Hauptwaffe (js/weapons.js) mit Icon und Namen in ihrer Farbe, Stufe als Kästchen, Ladebalken des Aufladeschusses. */
function sideWeapon(p) {
  const w = WPN[p.wpn] || WPN.plasma,
    full = p.chg >= 1;
  let lv = '';
  for (let j = 0; j < 5; j++) lv += `<i class="${j < p.power ? 'on' : ''}"></i>`;
  return (
    `<div class="sec wpn" style="--wc:${w.c}">` +
    `<div class="line">${sideIcon(p.wpn in WPN ? p.wpn : 'plasma', w.c, 3)}` +
    `<span class="wname">${tr(w.n)}</span></div>` +
    `<div class="lv">${lv}</div>` +
    `<div class="line small"><span class="lab">${tr('LADUNG')}</span>` +
    `<b class="${full ? 'ready' : ''}">${full ? tr('BEREIT') : ''}</b></div>` +
    sideMeter(p.chg || 0, full ? '#ffffff' : w.c, 'thin') +
    sideReso(p) +
    `</div>`
  );
}

/**
 * Resonanz-Leiste (js/reso.js) unter der Ladung: füllt sich in Resonanzfarbe, voll = BEREIT,
 * in der Überladung läuft sie als weißer Balken herunter (Gleichklang zu zweit eigens benannt).
 */
function sideReso(p) {
  const over = p.ro > 0,
    full = (p.rs || 0) >= RESO.max,
    lab = over ? (G.blade > 0 ? 'GLEICHKLANG' : 'ÜBERLADUNG') : full ? 'BEREIT' : '';
  return (
    `<div class="line small"><span class="lab">${tr('RESONANZ')}</span>` +
    `<b class="${full || over ? 'ready' : ''}">${lab ? tr(lab) : ''}</b></div>` +
    sideMeter(over ? p.ro / RESO.dur : (p.rs || 0) / RESO.max, over || full ? '#ffffff' : RESO_COL, 'thin')
  );
}

/** Die drei Modul-Steckplätze als Kacheln: Icon, Name und Stufe; freie Plätze gestrichelt. */
function sideModules(p) {
  const mods = Object.keys(MODS).filter(k => p[k] > 0);
  let tiles = '';
  for (let j = 0; j < MOD_SLOTS; j++) {
    const k = mods[j];
    tiles += k
      ? `<span class="tile on">${sideIcon(MOD_ICON[k], p.c, 3)}${p[k] > 1 ? `<b>${p[k]}</b>` : ''}` +
        `<em>${tr(MOD_NAME[k])}</em></span>`
      : `<span class="tile"><em>${tr('frei')}</em></span>`;
  }
  return `<div class="sec"><span class="lab">${tr('MODULE')}</span><div class="tiles">${tiles}</div></div>`;
}

/** Kurzzeitige Zustände als Plaketten, nur solange sie gelten. */
function sideStatus(p) {
  if (!alive(p)) return '';
  let s = '';
  if (p.rapid > 0) s += chip('bolt', '#ffd25e', 'Schnellfeuer', Math.ceil(p.rapid) + 's');
  if (G.link) s += chip('link', '#e8fbff', 'Verbund', '+25%');
  if (p.refl) s += chip('refl', p.reflT > 0 ? '#7d8b99' : '#cdeeff', 'Reflektor', p.reflT > 0 ? Math.ceil(p.reflT) + 's' : tr('bereit'));
  if (p.regen && p.calm > REGEN_DELAY && p.energy < 100) s += chip('regen', '#7dffb0', 'Schild lädt');
  return s ? `<div class="chips">${s}</div>` : '';
}

/* ---------- Sektor, Kasse, Kombo ---------- */

/** Sektor mit Fortschritt (im Bosskampf der Bossname, dessen Energie steht über dem Boss), Kasse und Kombo. */
function sideInfo() {
  const boss = G.phase == 'warn' || G.phase == 'boss';
  return (
    `<div class="card info" style="--pc:${PAL.rim}">` +
    `<div class="head"><span class="name">${tr('SEKTOR ' + (G.level + 1)).toUpperCase()}</span>` +
    `<span class="sub">${tr(PAL.name)}</span></div>` +
    (boss
      ? `<div class="alert boss">${tr(PAL.boss)}</div>`
      : inBonus()
        ? // Bonus-Etappe: Name des Minispiels und verbleibende Zeit
          `<div class="alert">${tr(BONUS_GAMES[G.bo.id].name)}</div>` +
          sideMeter(1 - bonusProgress(G.bo), '#ffd25e', 'thin')
        : sideTrack()) + // Strecke bis zum Boss mit Marken (Skriptzeit: steht beim Mini-Boss still)
    `<div class="line big">${sideIcon('cash', '#ffd25e', 3)}<b class="cash">${G.cash}</b></div>` +
    // Kombo-Multiplikator mit verbleibender Zeit (erst ab x2 sichtbar)
    (comboMult() > 1
      ? `<div class="line big">${sideIcon('combo', '#ffd25e', 3)}<b class="combo">x${comboMult()}</b></div>` +
        sideMeter(G.comboT / COMBO_TIME, '#ffd25e', 'thin')
      : '') +
    `</div>`
  );
}

/**
 * Strecke bis zum Boss: Balken der Skriptzeit (G.wt / G.len) mit Marken aus dem Wellenskript:
 * Striche für die beiden Ereignisse, eine Raute für den Mini-Boss, eine rote Raute am Ende für den Boss.
 * Schon passierte Marken werden blass. Ohne Schrift außer der kleinen Überschrift.
 */
function sideTrack() {
  const len = G.len || 1,
    pos = Math.min(1, G.wt / len);
  let marks = '';
  for (const w of G.script || []) {
    const cls = w.k == 'mini' ? 'mini' : w.k == 'event' || w.k == 'event2' ? 'ev' : '';
    if (!cls) continue;
    marks += `<em class="${cls}${G.wt >= w.t ? ' past' : ''}" style="left:${((w.t / len) * 100).toFixed(1)}%"></em>`;
  }
  return (
    `<span class="lab">${tr('STRECKE')}</span>` +
    `<div class="track">${sideMeter(pos, PAL.rim, 'thin')}${marks}<em class="boss"></em></div>`
  );
}

/* ---------- Lauf-Karte: Route, Aufträge, Verbindung (v0.4.20, Phil) ---------- */

/**
 * Route des Laufs als Rauten je Ebene (js/starmap.js): geflogene Sektoren in ihrer Farbe, der laufende leuchtet,
 * kommende sind dunkel; steht die Wahl noch aus (mehrere Sektoren auf der Ebene), zeigt die Raute ein Fragezeichen.
 * Der Name des Sektors steht als Tooltip an der Raute.
 */
function sideRoute() {
  const n = runStages(),
    cur = stageOf();
  let nodes = '';
  for (let s = 0; s < n; s++) {
    const choice = G.mode != 'rush' && layerRow(s).length > 1, // nur sichtbare Sektoren (js/starmap.js)
      k = s <= cur || !choice ? secIdx(s) : null,
      L = k != null ? LV[k] : null,
      cls = s < cur ? 'done' : s == cur ? 'now' : L ? '' : 'unk';
    nodes += `<span class="node ${cls}"${L ? ` style="--nc:${L.rim}" title="${tr(L.name)}"` : ''}></span>`;
  }
  return `<div class="sec"><span class="lab">${tr('ROUTE')}</span><div class="route">${nodes}</div></div>`;
}

/** Aufträge dieses Laufs (js/meta.js) mit Fortschritt; erfüllte zeigen die Belohnung. */
function sideTasks() {
  if (!G.tasks || !G.tasks.length) return '';
  let list = '';
  for (const t of G.tasks) {
    const T = taskDef(t.id); // Bossjagd mit eigenen Zielen (js/meta.js)
    if (!T) continue;
    const v = Math.min(t.v, T.goal);
    list +=
      `<div class="task${t.done ? ' ok' : ''}"><i>${t.done ? '✓' : '○'}</i><span>${tr(T.n)}</span>` +
      `<b>${t.done ? '+' + T.cash : T.goal >= 1000 ? Math.floor((v / T.goal) * 100) + '%' : v + '/' + T.goal}</b>` +
      (t.done || T.goal == 1 ? '' : sideMeter(v / T.goal, '#93a8b2', 'thin')) +
      `</div>`;
  }
  return `<div class="sec"><span class="lab">${tr('AUFTRÄGE')}</span>${list}</div>`;
}

/**
 * Online-Verbindung: vier Empfangsbalken nach der Antwortzeit (NET.rtt aus js/net.js) und der Ping in ms.
 * Nur online sichtbar; bei einer Unterbrechung rot mit "getrennt".
 */
function sideNet() {
  if (!NET || (!NET.on && !NET.lost && !(NET.retry > 0))) return '';
  const lost = !NET.on || NET.retry > 0,
    rtt = NET.rtt,
    bars = lost ? 0 : rtt == null ? 2 : rtt < 60 ? 4 : rtt < 120 ? 3 : rtt < 200 ? 2 : 1,
    col = bars >= 3 ? '#7dffb0' : bars == 2 ? '#ffd25e' : '#ff4b4b';
  let sig = '';
  for (let j = 0; j < 4; j++) sig += `<i class="${j < bars ? 'on' : ''}"></i>`;
  return (
    `<div class="sec"><div class="line small"><span class="lab">${tr('VERBINDUNG')}</span>` +
    `<b style="color:${col}">${lost ? tr('getrennt') : rtt == null ? '…' : Math.round(rtt) + ' ms'}</b>` +
    `<span class="sig" style="color:${col}">${sig}</span></div></div>`
  );
}

/** Schwierigkeitsstufe des Laufs (js/diff.js) als kleine Zeile in ihrer Farbe. */
function sideDiff() {
  const d = G.diff || (G.n > 1 ? 'duo' : 'solo');
  return `<div class="sec"><span class="lab">${tr('STUFE')}</span><span class="diff" style="color:${DIFF_COL[d]}">${tr(DIFF_NAME[d])}</span></div>`;
}
/** Lauf-Karte (nur im Flug): Stufe, Route, Aufträge und online die Verbindung. Steht unten in der Leiste. */
function sideRun() {
  return `<div class="card run">${sideDiff()}${sideRoute()}${sideTasks()}${sideNet()}</div>`;
}

/**
 * Rahmen um das Spielfeld in der Farbe des laufenden Sektors (css/style.css, --rim und --sp1).
 * Im Titel gilt Sektor 1 (PAL = LV[0]); nur bei einer Änderung schreiben, die Überblendung macht das CSS.
 */
function sideTheme() {
  const L = PAL || LV[0],
    key = L.rim + L.space[1];
  if (SIDE.theme == key) return;
  SIDE.theme = key;
  document.body.style.setProperty('--rim', L.rim);
  document.body.style.setProperty('--sp1', L.space[1]);
}

/** Höchste Stufe, in der die Seitenleisten zusammenrücken (Klassen tight1 bis tight3 in css/style.css). */
const SIDE_TIGHT_MAX = 3;
/**
 * Rückt beide Seitenleisten Stufe für Stufe enger, bis nichts mehr unten abgeschnitten wird (kleine Fenster,
 * viele Zustände). Gelockert wird erst bei neuer Fensterhöhe, damit die Leisten im Flug nicht hin und her springen.
 */
function sideFit() {
  const apply = () => {
    for (const el of [SIDE.L, SIDE.R])
      for (let k = 1; k <= SIDE_TIGHT_MAX; k++) el.classList.toggle('tight' + k, k <= SIDE.tight);
  };
  // 2 Pixel Spielraum: Vergrößerte Karten (--ss) runden auf krumme Höhen
  const cut = () => [SIDE.L, SIDE.R].some(el => el.scrollHeight > el.clientHeight + 2);
  while (SIDE.tight < SIDE_TIGHT_MAX && cut()) {
    SIDE.tight++;
    apply();
  }
}

/** Füllt die Seitenleisten (nur bei Änderungen, damit das DOM ruhig bleibt). Außerhalb des Spiels unsichtbar. */
function updSide() {
  sideTheme();
  const on = G && (state == 'play' || state == 'shop');
  SIDE.L.classList.toggle('on', !!on);
  SIDE.R.classList.toggle('on', !!on);
  if (!on) return;
  // Leisten genau so hoch wie das Spielfeld, damit sie oben und unten bündig abschließen
  const h = document.getElementById('scr').clientHeight + 'px';
  if (SIDE.h != h) {
    SIDE.h = SIDE.L.style.height = SIDE.R.style.height = h;
    // Neue Höhe: wieder locker beginnen, sideFit rückt bei Bedarf zusammen
    SIDE.tight = 0;
    SIDE.last = '';
    for (const el of [SIDE.L, SIDE.R]) el.classList.remove('tight1', 'tight2', 'tight3');
  }
  // Sektor und Kasse: solo in der rechten Leiste, zu zweit unten links; die Lauf-Karte (Route, Aufträge,
  // Verbindung) steht in der jeweils anderen Leiste unten (beides nur im Flug)
  const fly = state == 'play',
    info = fly ? sideInfo() : '',
    run = fly ? sideRun() : '',
    l = sidePilot(G.players[0], 0) + (G.n > 1 ? info : run),
    r = G.n > 1 ? sidePilot(G.players[1], 1) + run : info;
  if (l + r == SIDE.last) return;
  SIDE.last = l + r;
  SIDE.L.innerHTML = l;
  SIDE.R.innerHTML = r;
  sideFit();
}
/* ---------- Boss-Energie direkt über dem Boss ---------- */

/**
 * Nachlaufender Wert der Boss-Energie für die weiße Schadensspur (nur Anzeige, deshalb nicht im Spielzustand G;
 * läuft beim Gastgeber und beim Gast gleich aus dem übertragenen b.hp).
 */
const BOSSBAR = { trail: 1, k: '' };
/** Breite der Leiste und Abstand über der Oberkante des Bosses (logische Pixel). */
const BOSSBAR_W = 240,
  BOSSBAR_GAP = 18;
/** Oberkante des Bosses: Bastion-7 ist breiter gebaut als ihr Kern, das Schwarmherz teilt sich in zwei Hälften. */
function bossTop(b) {
  if (b.halves) return Math.min(...b.halves.map(h => h.y)) - BOSS_CFG.heart.halfR;
  return b.y - (b.k == 'bastion' ? 80 : b.r);
}
/**
 * Lebensanzeige über dem Boss: Name, segmentierte Leiste, weiße Spur des letzten Schadens, Marke für die
 * Wutphase. Erscheint erst nach dem Auftritt und verschwindet beim Tod.
 */
function drawBossBar(b) {
  if (b.intro > 0 || b.dying || !b.max) return;
  const v = clamp(b.hp / b.max, 0, 1);
  // Neuer Boss: Spur zurücksetzen; sonst läuft sie dem echten Wert langsam hinterher
  if (BOSSBAR.k != b.k + G.level) {
    BOSSBAR.k = b.k + G.level;
    BOSSBAR.trail = v;
  }
  BOSSBAR.trail = v > BOSSBAR.trail ? v : Math.max(v, BOSSBAR.trail - 0.25 * (1 / 60));
  const w = BOSSBAR_W,
    x = clamp(b.halves ? W / 2 : b.x, w / 2 + 12, W - w / 2 - 12) - w / 2,
    y = clamp(bossTop(b) - BOSSBAR_GAP, 54, H - 80), // unter der Statuszeile oben (js/ui.js drawHUD)
    hit = b.flash > 0;
  txt(PAL.boss.toUpperCase(), x, y - 8, 12, '#ffc2cf', 'left');
  txt(Math.ceil(v * 100) + ' %', x + w, y - 8, 12, v < (b.phN ? BOSS_CFG.heart.agonyAt : BOSS_CFG.rageAt) ? '#ff3b30' : '#ffc2cf', 'right');
  // Rahmenlose Leiste: dunkler Grund, weiße Schadensspur, rote Füllung, dunkle Fugen alle 10 %
  ctx.fillStyle = '#04060acc';
  ctx.fillRect(x - 2, y - 2, w + 4, 10);
  ctx.fillStyle = '#ffffffb0';
  ctx.fillRect(x, y, w * BOSSBAR.trail, 6);
  ctx.fillStyle = hit ? '#ffffff' : '#ff3b6b';
  ctx.fillRect(x, y, w * v, 6);
  ctx.fillStyle = '#ff8fa6';
  ctx.fillRect(x, y, w * v, 1);
  ctx.fillStyle = '#04060a';
  for (let j = 1; j < 10; j++) ctx.fillRect(x + (w * j) / 10 - 1, y, 2, 6);
  // Bosse mit mehreren Phasen (Schwarmherz: b.phN = 3) zeigen statt der Wut-Marke kleine Rauten unter der
  // Leiste: erledigte Phasen hell, die laufende blinkt, kommende dunkel (ohne Text, Phil)
  if (b.phN) {
    for (let k = 0; k < b.phN; k++) {
      const done = k + 1 < b.ph,
        cur = k + 1 == b.ph;
      ctx.fillStyle = done ? '#ff8fa6' : cur ? (((Date.now() / 300) | 0) % 2 ? '#ffd25e' : '#ff3b6b') : '#3a1520';
      ctx.fillRect(x + w / 2 + (k - (b.phN - 1) / 2) * 14 - 3, y + 10, 6, 4);
    }
    return;
  }
  // Marke, ab der der Boss wütend wird
  ctx.fillStyle = '#ffd25e';
  ctx.fillRect(x + w * BOSS_CFG.rageAt - 1, y - 3, 2, 12);
}

/** Overlay während des Spiels: HUD, Warnung, Sektor-Titel, schwebende Texte. */
function drawPlay() {
  drawWorld();
  drawPickupLabels(); // Namen unter den Power-up-Kapseln (js/pickups.js)
  fbDrawVignette(); // roter Rand nach Treffern (js/feedback.js)
  for (const f of G.ft) {
    ctx.globalAlpha = Math.min(1, f.t * 2);
    txt(f.s, f.x, f.y, 12, f.c);
  }
  ctx.globalAlpha = 1;
  drawHUD();
  mobHud(); // Handy: Schild, Leben, Bomben, Punkte statt der Seitenleisten (js/mobile.js)
  drawSectorHUD(); // Lebensbalken des Mini-Bosses
  drawBonusHUD(); // Bonus-Etappe: Titel, Zeitbalken, Bonus-Konto, Abrechnung (js/bonus.js)
  drawSchool(); // Flugschule: Aufgabe und Ziele (js/school.js)
  drawNotes(); // Abzeichen, Aufträge, Einsteiger (js/meta.js)
  if (G.boss) drawBossBar(G.boss); // Boss-Energie über dem Boss
  bossShowCard(); // Namenszug beim Auftritt (js/bossshow.js)
  bossShowMiniCard(); // ... und der kleine der Mini-Bosse
  if (G.banner > 0) {
    ctx.globalAlpha = Math.min(1, G.banner);
    txt('SEKTOR ' + (G.level + 1), W / 2, H / 2 - 30, 32, '#fff');
    txt(PAL.name, W / 2, H / 2 + 6, 16, PAL.rim);
    ctx.globalAlpha = 1;
  }
  if (G.phase == 'warn' && PAL.warnT && typeof heartSeqHud == 'function') heartSeqHud(); // Sequenz vor dem Endboss
  else if (G.phase == 'warn' && ((tt * 3) | 0) % 2 == 0) {
    txt('WARNUNG', W / 2, H / 2 - 10, 36, '#ff3b30');
    txt(PAL.boss + ' nähert sich', W / 2, H / 2 + 22, 16, '#ffc2cf', undefined, 600);
  }
  if (G.phase == 'clear') {
    // Überschrift und Bilanz blenden vor dem Sturzflug aus, damit der Sturzflug frei zu sehen ist
    // (bei 0 Sekunden Restzeit bis zum Sturzflug ist alles weg)
    const fade = clamp((G.clearT - M7_DIVE_T) / RATE_FADE, 0, 1);
    if (fade <= 0) return drawAllLost();
    ctx.globalAlpha = fade;
    const y = G.rate ? H / 2 - 110 : H / 2 - 10;
    txt('SEKTOR GESÄUBERT', W / 2, y, 24, PAL.acc);
    txt(
      lastStage() && !G.loop
        ? 'Der Schwarm wankt …'
        : (PAL.bonus || []).length
          ? 'Bonus-Etappe voraus'
          : 'Der Händler wartet schon',
      W / 2,
      y + 28,
      16,
      '#e8f1f4',
      undefined,
      600
    );
    if (G.rate) drawRating(G.rate, y + 62);
    ctx.globalAlpha = 1;
  }
  drawAllLost();
}
/** Hinweis, wenn kein Schiff mehr fliegt. */
function drawAllLost() {
  if (G.players.every(p => p.out)) txt('Alle Schiffe verloren', W / 2, H / 2, 16, '#ff6b6b');
}
/**
 * Sektor-Wertung nach dem Boss (js/weapons.js, rateSector): vier Ziele mit Haken und die Medaille
 * (in der Bossjagd zählen Pulsbomben statt der Kombo).
 * Die Zeilen erscheinen nacheinander, damit die Bilanz wie ein Bordbericht hereinläuft.
 */
function drawRating(r, y) {
  const rows = [
      ['Trefferquote', r.acc + ' %', '≥ ' + Math.round(RATE.acc * 100) + ' %'],
      ['Treffer kassiert', r.hurt, '≤ ' + RATE.hurt * G.players.length],
      r.rush ? ['Pulsbomben', String(r.bomb), '0'] : ['Höchste Kombo', 'x' + r.combo, '≥ x' + RATE.combo],
      ['Zeit am Boss', r.bt + ' s', '≤ ' + RATE.boss + ' s']
    ],
    // Seit Beginn der Bilanz (Boss-Pause 3,5 s + RATE_SHOW) laufen drei Zeilen pro Sekunde herein
    shown = Math.max(0, (3.5 + RATE_SHOW - G.clearT) * 3);
  ctx.fillStyle = '#04060acc';
  ctx.fillRect(W / 2 - 220, y - 22, 440, 196);
  rows.forEach(([name, val, goal], j) => {
    if (j >= shown) return;
    const yy = y + j * 30,
      c = r.ok[j] ? '#c6ff5e' : '#7f8f99';
    txt(name, W / 2 - 200, yy, 15, '#e8f1f4', 'left', 600);
    txt(val, W / 2 + 70, yy, 12, c, 'right');
    txt(goal, W / 2 + 90, yy, 13, '#7f8f99', 'left', 500);
    txt(r.ok[j] ? '✓' : '·', W / 2 + 196, yy, 16, c, 'right', 700);
  });
  if (shown < rows.length + 1) return;
  const m = MEDAL[r.medal];
  if (m) {
    txt(m.n, W / 2, y + 140, 24, m.c);
    if (m.disc) txt('Rabatt beim Händler −' + Math.round(m.disc * 100) + ' %', W / 2, y + 162, 13, m.c, undefined, 600);
  } else txt('Keine Medaille', W / 2, y + 140, 16, '#7f8f99');
}
/** Händler-Bildschirm. */
function drawShop() {
  const S = G.shop;
  PAL = curSec();
  drawBG();
  gxRect(0, 0, LW, LH, '#000000a0');
  // Händler Quoll schwebt leicht auf und ab, seine Augen glimmen
  const my = 18 + snap(Math.sin(tt * 2));
  gxImg(SP.merchant.sh, 18, 23);
  gxImg(SP.merchant.img, 14, my);
  gxGlow(34, my + 14, 22, '#c6ff5e', 0.3 + 0.1 * Math.sin(tt * 3));
  panel(126, 26, 342, 110);
  txt('QUOLL · WAFFENHÄNDLER', 142, 52, 12, '#b99cff', 'left');
  wrap(S.msg, 142, 78, 312, 20, 15, S.mc);
  txt(
    'Sektor ' + (G.level + 1) + ': ' + curSec().name + '   ·   Kasse ◆ ' + G.cash,
    W / 2,
    162,
    14,
    PAL.rim,
    undefined,
    700
  );
  // Medaillen-Rabatt aus der letzten Sektor-Wertung (js/weapons.js)
  if (G.disc) txt('Rabatt −' + Math.round(G.disc * 100) + ' %', W - 16, 162, 12, '#ffd25e', 'right');
  const n = G.players.length,
    cw = n == 1 ? 300 : 222;
  G.players.forEach((p, i) => drawShopColumn(p, i, n == 1 ? (W - cw) / 2 : 12 + i * (cw + 12), 176, cw));
  txt(
    n == 1
      ? 'W/S, Stick oder Maus wählen · Leertaste, A oder Klick kauft · Bombe verkauft Modul'
      : 'P1: W/S + Leertaste   ·   P2: ↑/↓ + Enter   ·   Pads: Stick + A   ·   Bombe verkauft Modul',
    W / 2,
    628,
    13,
    '#93a8b2',
    undefined,
    500
  );
}
/** Zeilenhöhe der Händler-Angebote; 14 Angebote passen so mit Beschreibung in die Spalte. */
const SHOP_ROW = 25;
/**
 * Händler-Spalte von Pilot p bei (x0, y0) mit Breite cw: Kopf mit Steckplätzen, Angebote, darunter
 * die Beschreibung des gewählten Angebots und bei eingebauten Modulen die Schaltfläche zum Verkaufen.
 */
function drawShopColumn(p, i, x0, y0, cw) {
  const S = G.shop,
    ph = 38 + ITEMS.length * SHOP_ROW + 44;
  panel(x0, y0, cw, ph, S.ready[i] ? p.c : null);
  txt('PILOT ' + (i + 1), x0 + 12, y0 + 24, 12, p.c, 'left');
  txt('Module ' + modSlots(p) + '/' + MOD_SLOTS, x0 + cw / 2 + 14, y0 + 24, 12, '#a9bcc6', 'center', 600);
  if (p.out) txt('ohne Schiff', x0 + cw - 12, y0 + 24, 13, '#ff7676', 'right', 600);
  ITEMS.forEach((it, j) => {
    const y = y0 + 34 + j * SHOP_ROW,
      sel = S.cur[i] == j;
    // Maus: Überfahren wählt, Klick kauft (nur in der eigenen Spalte)
    if (shopMouseOk(i))
      hot(x0 + 6, y, cw - 12, SHOP_ROW - 2, {
        hover: () => shopMouse(i, j, false),
        click: () => shopMouse(i, j, true)
      });
    if (sel) {
      ctx.fillStyle = p.c + '26';
      ctx.fillRect(x0 + 6, y, cw - 12, SHOP_ROW - 2);
      ctx.strokeStyle = p.c;
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 7, y + 1, cw - 14, SHOP_ROW - 4);
    }
    // Eingebaute Module bekommen einen Punkt in Pilotenfarbe vor dem Namen
    if (it.grp == 'mod' && p[it.id] > 0) {
      ctx.fillStyle = p.c;
      ctx.fillRect(x0 + 12, y + 10, 4, 4);
    }
    // Hauptwaffe: statt des Namens steht die aktuelle Waffe in ihrer Farbe in der Zeile
    const w = WPN[p.wpn] || WPN.plasma,
      name = it.id == 'wpn' ? w.n : it.n,
      col = it.id == 'wpn' ? w.c : it.id == 'go' ? (S.ready[i] ? p.c : '#fff') : '#e8f1f4';
    txt(name, x0 + 22, y + 17, 14, col, 'left', 600, cw - 84);
    if (it.id == 'go') {
      if (S.ready[i]) txt('BEREIT', x0 + cw - 14, y + 17, 12, p.c, 'right');
      return;
    }
    const cost = price(p, it),
      multi = it.cost.length > 1;
    txt(
      cost == null ? 'MAX' : cost,
      x0 + cw - 14,
      y + (multi ? 12 : 17),
      12,
      cost == null ? '#7f8f99' : G.cash >= cost ? '#ffd25e' : '#ff6a5a',
      'right'
    );
    if (multi) {
      // Stufen als kleine Balken unter dem Preis
      const lv = itemLevel(p, it);
      for (let k = 0; k < it.cost.length; k++) {
        ctx.fillStyle = k < lv ? p.c : '#ffffff26';
        ctx.fillRect(x0 + cw - 14 - (it.cost.length - k) * 9, y + 16, 7, 4);
      }
    }
  });
  // Beschreibung des gewählten Angebots, bei der Hauptwaffe die der aktuellen Waffe
  const it = ITEMS[S.cur[i]],
    yd = y0 + 34 + ITEMS.length * SHOP_ROW + 14;
  txt(it.d, x0 + 12, yd, 11, '#a9bcc6', 'left', 500, cw - 24);
  const sv = sellValue(p, it);
  if (it.id == 'wpn') txt((WPN[p.wpn] || WPN.plasma).d, x0 + 12, yd + 18, 11, '#7f8f99', 'left', 500, cw - 24);
  else if (sv) {
    // Verkaufen: Bombe-Taste oder Klick auf diese Zeile
    const label = tr('Verkaufen +' + sv);
    txt(label, x0 + 12, yd + 18, 11, '#ffd25e', 'left', 600, cw - 24);
    if (shopMouseOk(i)) hot(x0 + 6, yd + 4, cw - 12, 20, { click: () => shopMouse(i, S.cur[i], false, true) });
  }
}
/** Zeichnet eine Menüliste; Lautstärke-Einträge als Balken. */
function menuList(items, menu, y0, col, x = W / 2 - 160, w = 320) {
  const cur = menu.cur;
  items.forEach((it, j) => {
    const sel = j == cur,
      y = y0 + j * 32,
      c = sel ? col : '#c9d4e2';
    // Maus: Überfahren wählt den Eintrag, Klick bestätigt (Regler und Umschalter haben eigene Flächen)
    hot(x, y - 22, w, 32, {
      hover: () => {
        if (menu.cur != j) sfx('uiMove');
        menu.cur = j;
      },
      click: () => {
        if (it.vol) return;
        sfx(it.val ? 'tick' : 'select');
        it.a();
      }
    });
    if (sel) {
      // Auswahl: weich auslaufender Lichtbalken mit Akzentkante links
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, col + '40');
      g.addColorStop(1, col + '00');
      ctx.fillStyle = g;
      ctx.fillRect(x, y - 20, w, 28);
      ctx.fillStyle = col;
      ctx.fillRect(x, y - 20, 3, 28);
    }
    txt(String(j + 1).padStart(2, '0'), x + 16, y, 8, sel ? col : '#4a5a68', 'left');
    txt(it.n.toUpperCase(), x + 46, y, 12, c, 'left');
    if (it.val) txt(it.val(), x + w - 16, y, 12, c, 'right');
    if (it.vol) {
      // Lautstärke als 10 Segmente, Pfeile zeigen die Bedienung an
      const v = Math.round(VOL[it.vol] * 10),
        bx = x + w - 120;
      // Regler per Klick oder Ziehen: Fläche etwas breiter, damit 0 und 100 % leicht erreichbar sind
      hot(bx - 14, y - 20, 118, 28, {
        hover: () => (menu.cur = j),
        drag: fx => volFromMouse(it.vol, fx)
      });
      for (let b = 0; b < 10; b++) {
        ctx.fillStyle = b < v ? c : '#2a3440';
        ctx.fillRect(bx + b * 9, y - 11, 6, 10);
      }
      if (sel) {
        txt('◀', bx - 14, y, 12, c);
        txt('▶', bx + 100, y, 12, c);
      }
    }
  });
}
/** Zeitpunkt (tt), zu dem der Pausenbildschirm zuletzt gezeichnet wurde: Lücke = neu geöffnet, Einflug von vorn. */
let PAUSE_SEEN = -1;
/**
 * Pausenbildschirm im Stil des Titelmenüs (js/titlemenu.js): links Überschrift und gegliederte Liste
 * (Pause oder Optionen), rechts die Aufträge dieses Laufs als Tafel, unten die Tastenhilfe.
 */
function drawPause() {
  if (tt - PAUSE_SEEN > 0.25) MENU_FLY.key = ''; // Pause frisch geöffnet: Einträge fliegen wieder ein
  PAUSE_SEEN = tt;
  // Spiel abdunkeln, links stärker (wie im Titel), damit Text und Liste gut lesbar sind
  ctx.fillStyle = 'rgba(3,5,8,.8)';
  ctx.fillRect(0, 0, W, H);
  const sh = ctx.createLinearGradient(0, 0, W * 0.55, 0);
  sh.addColorStop(0, '#05070bf0');
  sh.addColorStop(0.7, '#05070bb0');
  sh.addColorStop(1, '#05070b00');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, W, H);
  hot(0, 0, W, H); // Spiel darunter nicht anklickbar

  // Überschrift mit Akzentlinie, darunter Sektor bzw. Online-Zustand
  const lx0 = 64,
    ly = 104;
  txt(OPT ? 'OPTIONEN' : 'PAUSE', lx0, ly, 32, MENU_ACCENT, 'left');
  ctx.fillStyle = MENU_ACCENT;
  ctx.fillRect(lx0, ly + 16, 120, 3);
  ctx.fillStyle = MENU_ACCENT + '44';
  ctx.fillRect(lx0 + 124, ly + 16, 236, 1);
  if (NET && NET.role == 'host' && !NET.on)
    // Raum offen (Einladung oder Abbruch): Code zeigen, damit Pilot 2 (wieder) beitreten kann
    txt(TM.msg && !NET.peer.open ? TM.msg : 'Raumcode ' + NET.code, lx0, ly + 42, 15, '#ffd25e', 'left', 600);
  else if (NET) txt('Pausiert für beide Piloten', lx0, ly + 42, 15, '#c9d4e2', 'left', 600);
  else if (G && G.mode != 'school') txt(curSec().name, lx0, ly + 42, 15, '#c9d4e2', 'left', 600);

  // Liste links: Pausenmenü oder Optionen (gleiche Einträge wie im Titel)
  if (OPT) groupList(OPTION_ITEMS(), OPT, 'popt', 48, 196, 380, MENU_ACCENT, Math.min(OPT_ROW_H, groupListRowH(OPTION_ITEMS(), 196)));
  else if (DEVP) groupList(PAUSE_ITEMS(), PM, 'pdev', 48, 170, 380, MENU_ACCENT, OPT_ROW_H); // Dev-Untermenü (js/dev.js), eng
  else groupList(PAUSE_ITEMS(), PM, 'pause', 48, 206, 380);

  // Rechts: Aufträge dieses Laufs (js/meta.js) als Tafel mit Akzentkante, nur im Pausenmenü selbst
  if (!OPT && !DEVP && G && G.tasks && G.tasks.length) {
    const x = W - 420,
      y = 186,
      w = 372,
      h = 48 + G.tasks.length * 22,
      e = flyEase(tt - MENU_FLY.t0, 4);
    ctx.globalAlpha = e;
    ctx.fillStyle = '#05070bcc';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = MENU_ACCENT;
    ctx.fillRect(x, y, 2, h);
    drawTasks(x + 16, y + 22, w - 32);
    ctx.globalAlpha = 1;
  }
  drawHintBar(64, H - 22, true, 'Bestätigen');
}
/** Sieg und Game Over: Klick wirkt wie Bestätigen (erst nach 1 s, beim Online-Gast entscheidet der Gastgeber). */
function endScreenClick(age) {
  if (age > 1 && !TAGIN && !(NET && NET.role == 'guest')) hot(0, 0, W, H, { click: endScreenOk });
}
/** Steuerungsübersicht. */
function drawHelp() {
  ctx.fillStyle = 'rgba(0,0,0,.8)';
  ctx.fillRect(0, 0, W, H);
  // Klick irgendwo schließt die Übersicht
  hot(0, 0, W, H, {
    click: () => {
      HELP = false;
      sfx('back');
    }
  });
  panel(30, 90, W - 60, 440);
  txt('STEUERUNG', W / 2, 130, 16, '#c6ff5e');
  // Steuerung aus der aktuellen Tastenbelegung (js/controls.js), schon übersetzt
  const k = BIND.key,
    move = i => [k[i].u, k[i].l, k[i].d, k[i].r].map(bindText).join(' '),
    pilot = i =>
      move(i) +
      ' · ' +
      tr('Feuer') +
      ' ' +
      bindText(k[i].f) +
      ' · ' +
      tr('Bombe') +
      ' ' +
      bindText(k[i].b) +
      ' · ' +
      tr('Resonanz') +
      ' ' +
      (bindText(k[i].x || []) || '—') +
      ' · ' +
      tr('Rolle') +
      ' ' +
      (bindText(k[i].v || []) || '—'),
    pad = BIND.pad[0];
  const rows = [
    ['Pilot 1', pilot(0), '#38e8ff'],
    ['Pilot 2', pilot(1), '#ffb02e'],
    [
      'Gamepads',
      tr('Stick oder Kreuz') +
        ' · ' +
        tr('Feuer') +
        ' ' +
        padText(pad.f) +
        ' · ' +
        tr('Bombe') +
        ' ' +
        padText(pad.b) +
        ' · ' +
        tr('Resonanz') +
        ' ' +
        padText(pad.x || []) +
        ' · ' +
        tr('Rolle') +
        ' ' +
        padText(pad.v || []),
      '#e8f1f4'
    ],
    [
      'Maus',
      // Text je nach Mausmodus (js/controls.js): lenken und feuern oder nur feuern
      !MOUSE_PILOT
        ? tr('Maussteuerung') + ': ' + tr('Aus')
        : (MOUSE_MODE == 'fire'
            ? tr('Tasten lenken · Linksklick Feuer · Rechtsklick Bombe · Mittelklick Resonanz · Seitentaste Rolle')
            : tr(
                'Klick fängt die Maus · bewegen lenkt · Linksklick Feuer · Rechtsklick Bombe · Mittelklick Resonanz · Seitentaste Rolle · Esc gibt sie frei'
              )) +
          ' (' +
          tr(mousePilotName()) +
          ')',
      '#e8f1f4'
    ],
    ['Menü', 'Hoch/runter oder Maus wählen, Feuer oder Klick bestätigt', '#e8f1f4'],
    [bindText(BIND.glob.pause), 'Pause und Menü', '#e8f1f4'],
    [bindText(BIND.glob.fs) + ' / ' + bindText(BIND.glob.music), 'Vollbild / Musik', '#e8f1f4'],
    ['Online', 'Hosten zeigt einen Raumcode, der Mitspieler tippt ihn ein', '#e8f1f4'],
    ['Händler', 'Gemeinsame Kasse, Weiter meldet dich bereit', '#e8f1f4']
  ];
  rows.forEach(([a, b, c], j) => {
    // 9 Zeilen im Abstand von 36 passen über die Schließen-Zeile
    txt(a, 60, 176 + j * 36, 15, c, 'left', 700, 150);
    wrap(b, 220, 176 + j * 36, W - 300, 16, 14, '#c9d4e2');
  });
  txt('Feuer, Esc oder Klick schließt', W / 2, 510, 12, '#93a8b2', undefined, 600);
}
/** Menü "Tastenbelegung": Aktionen als Zeilen, Pilot 1 und 2 als Spalten; Klick auf ein Feld startet die Abfrage. */
function drawKeymap() {
  ctx.fillStyle = 'rgba(0,0,0,.85)';
  ctx.fillRect(0, 0, W, H);
  hot(0, 0, W, H); // nichts darunter anklickbar
  // Seit v0.4.47 (Resonanz) zwei Zeilen mehr: etwas höheres, breiteres Fenster und engere Zeilen (ROW)
  const x0 = W / 2 - 350,
    y0 = 40,
    ROW = 23, // 18 Zeilen (seit der Ausweichrolle zwei mehr)
    rows = KM_ROWS(),
    colX = [x0 + 280, x0 + 490],
    colW = 190;
  panel(x0, y0, 700, 560);
  txt('TASTENBELEGUNG', W / 2, y0 + 34, 16, '#c6ff5e');
  txt('Pilot 1', colX[0] + colW / 2, y0 + 62, 12, '#38e8ff', 'center', 600);
  txt('Pilot 2', colX[1] + colW / 2, y0 + 62, 12, '#ffb02e', 'center', 600);
  rows.forEach((row, j) => {
    const y = y0 + 92 + j * ROW,
      sel = j == KM.cur;
    txt(row.n, x0 + 30, y, 13, sel ? '#c6ff5e' : '#c9d4e2', 'left', 600);
    if (!row.grp) {
      // Aktionszeile (Zurücksetzen, Zurück): ganze Breite anklickbar
      hot(x0 + 20, y - 16, 660, 21, {
        hover: () => (KM.cur = j),
        click: () => !KEYCAP && kmActivate(j, 0)
      });
      if (sel) {
        ctx.fillStyle = '#c6ff5e';
        ctx.fillRect(x0 + 20, y - 16, 3, 21);
      }
      return;
    }
    const cols = row.two ? [0, 1] : [0];
    for (const c of cols) {
      const x = row.two ? colX[c] : colX[0],
        w = row.two ? colW : colW * 2 + 10,
        active = sel && (c == KM.col || !row.two),
        waiting = KEYCAP && KEYCAP.grp == row.grp && KEYCAP.act == row.act && (!row.two || KEYCAP.pi == c);
      const list = row.grp == 'key' ? BIND.key[c][row.act] : row.grp == 'pad' ? BIND.pad[c][row.act] : BIND.glob[row.act];
      const label = waiting
        ? row.grp == 'pad'
          ? tr('Knopf drücken …')
          : tr('Taste drücken …')
        : (row.grp == 'pad' ? padText(list) : bindText(list)) || tr('nicht belegt');
      ctx.fillStyle = active ? '#1c2a36' : '#0c1219';
      ctx.fillRect(x, y - 16, w, 21);
      if (active) {
        ctx.strokeStyle = waiting ? '#ffd25e' : '#c6ff5e';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y - 15, w - 2, 19);
      }
      txt(label, x + w / 2, y, 12, waiting ? '#ffd25e' : list.length ? '#e8f1f4' : '#ff6b6b', 'center', 600, w - 12);
      hot(x, y - 16, w, 21, {
        hover: () => {
          KM.cur = j;
          if (row.two) KM.col = c;
        },
        click: () => !KEYCAP && kmActivate(j, c)
      });
    }
  });
  const hint = KEYCAP
    ? KEYCAP.grp == 'pad'
      ? 'Gamepad-Knopf drücken · Esc bricht ab'
      : 'Neue Taste drücken · Esc bricht ab'
    : KM.msg || 'Feuer oder Klick: Taste ändern · Esc: zurück';
  txt(hint, W / 2, y0 + 524, 12, KEYCAP ? '#ffd25e' : '#93a8b2', 'center', 600);
}
/** Leichte Bildschirmzeilen für den Retro-Look. */
function scanlines() {
  ctx.fillStyle = '#00000022';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y + 2, W, 1);
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
  g.addColorStop(0, '#0000');
  g.addColorStop(1, '#000a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
/** Atmosphärische Kulisse für Titel und Endbildschirme (Planet, Nebel). */
function scene(th, planetY, tint) {
  PAL = LV[th];
  WK = 1;
  drawBG();
  if (planetY != null) gxImg(SP.planet.img, LW / 2 - 75 + snap(Math.sin(tt * 0.1) * 6), planetY, { a: 0.85 });
  m7Layer('mid', 0.5); // mittlere Ebene vor dem Planeten, ebenfalls als gekippter Boden
  drawWalls();
  if (tint) gxRect(0, 0, LW, LH, tint);
}
/** Titelbildschirm mit Menü und Online-Eingabe. */
function drawTitle() {
  // Welt-Ebene: Brutnest-Kulisse, Planet rechts, davor kreisen die beiden Schiffe
  scene(0, null);
  gxRect(0, 0, LW, LH, '#00000066');
  const px = LW - 205 + snap(Math.sin(tt * 0.1) * 4),
    py = 70 + snap(Math.sin(tt * 0.3) * 3);
  // Grüner Lichthof um den Planeten (innen ab Radius 60 sichtbar, außen bei 140 weg)
  gxRadial(px + 75, py + 75, 140, [
    [0, '#c6ff5e22'],
    [60 / 140, '#c6ff5e22'],
    [1, '#c6ff5e00']
  ]);
  gxImg(SP.planet.img, px, py);
  gxGlow(px + 75, py + 75, 120, '#c6ff5e', 0.12);
  for (let k = 0; k < 2; k++) {
    const a = tt * 0.6 + k * Math.PI,
      x = 2 * (px + 75) + Math.cos(a) * 230,
      y = 2 * (py + 75) + Math.sin(a) * 60 + 40;
    // nur zeichnen, wenn das Schiff vor dem Planeten ist (untere Hälfte der Umlaufbahn)
    if (Math.sin(a) > -0.2) drawShipAt(k, x, y, -Math.sin(a) * 0.8, 0);
  }
  // Abdunkelung links (Logo und Menü lesbar) und unten (Tastenhilfe, Version)
  const sh = ctx.createLinearGradient(0, 0, W * 0.55, 0);
  sh.addColorStop(0, '#05070bf4');
  sh.addColorStop(0.7, '#05070bcc');
  sh.addColorStop(1, '#05070b00');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, W, H);
  const sb = ctx.createLinearGradient(0, H - 70, 0, H);
  sb.addColorStop(0, '#05070b00');
  sb.addColorStop(1, '#05070bf0');
  ctx.fillStyle = sb;
  ctx.fillRect(0, H - 70, W, 70);

  drawTitleLogo(64, 104);

  // Linke Spalte: Hauptmenü, Optionen, Extras oder Online-Tafel (Bausteine in js/titlemenu.js)
  const mx = 48,
    my = 206,
    mw = 380,
    main = TM.mode == 'menu' && !OPT && !XMENU;
  // Extras, Hangar, Bestenliste (js/meta.js); etwas tiefer, weil darüber noch der Titel des Untermenüs steht
  if (TM.mode == 'menu' && XMENU && !OPT) drawExtras(mx, my + 20);
  else if (TM.mode == 'menu' && OPT) groupList(OPTION_ITEMS(), OPT, 'opt', mx, my - 10, mw, MENU_ACCENT, Math.min(OPT_ROW_H, groupListRowH(OPTION_ITEMS(), my - 10)));
  else if (TM.mode == 'menu') groupList(TITLE_ITEMS(), MENU, 'title', mx, my, mw);
  else drawOnlineBox(mx, my, mw);

  // Rechts unten die Pilotenakte, nur im Hauptmenü selbst
  if (main) drawPilotFile(W - 360, 452, 312);

  // Meldungen (z. B. "Gesperrt: …") und der Hinweis zum Ton über der Tastenhilfe
  if (TM.msg) wrap(TM.msg, 64, H - 62, 480, 17, 13, '#ffd25e');
  else if (!AC && !OPT) txt('Ins Bild klicken · Ton startet mit der ersten Taste', 64, H - 54, 12, '#6f8794', 'left', 500);
  if (TM.mode == 'menu') drawHintBar(64, H - 22, !main);

  // Unten rechts: Versionsnummer (öffnet die Änderungshistorie) und Creator-Zeile
  if (main && !CHLOG) {
    const vx = W - 150,
      vy = H - 58,
      over = mouseIn(vx, vy, 140, 26);
    hot(vx, vy, 140, 26, {
      click: () => {
        CHLOG = { scroll: 0, max: 0 };
        sfx('select');
      }
    });
    txt('v' + VERSION, W - 20, H - 38, 8, over ? MENU_ACCENT : '#8496a3', 'right');
    if (over) txt('Änderungen', W - 86, H - 38, 12, MENU_ACCENT, 'right', 600);
  }
  txt('a bready game experiment - Glowishcoding 2026', W - 20, H - 16, 12, '#8496a3', 'right', 500);
  if (CHLOG) drawChangelog();
}
/**
 * Pixel-Logo (js/logo.js) mit Auge, Adern und Tropfen, darunter Unterstrich und Leitspruch.
 * (lx0, ly) = linke Kante und Grundlinie der Buchstaben wie beim früheren Schriftzug.
 */
function drawTitleLogo(lx0, ly) {
  // 1 feines Logo-Pixel = 1 logischer Pixel; Buchstaben beginnen 4 Pixel unter der Oberkante des Sprites
  const lh = LOGO_ROWS * LOGO_CELL * PXS;
  drawLogo(ctx, lx0 - 4, ly - lh - LOGO_MY * PXS, 1, tt);
  ctx.fillStyle = MENU_ACCENT;
  ctx.fillRect(lx0, ly + 22, 120, 3);
  ctx.fillStyle = MENU_ACCENT + '44';
  ctx.fillRect(lx0 + 124, ly + 22, 236, 1);
  txt('Zwei Piloten. Ein Schwarm. Das letzte Gefecht.', lx0, ly + 48, 15, '#c9d4e2', 'left', 600);
}
/* ---------- Änderungshistorie ---------- */

/** Offenes Änderungshistorie-Fenster: scroll = Verschiebung in Pixeln, max = größte sinnvolle Verschiebung (sonst null). */
let CHLOG = null;
/** Fenster mit allen Versionen aus CHANGELOG (core.js), scrollbar mit Mausrad oder hoch/runter. */
function drawChangelog() {
  const px = W / 2 - 300,
    py = 70,
    pw = 600,
    ph = 500,
    close = () => {
      CHLOG = null;
      sfx('back');
    };
  ctx.fillStyle = 'rgba(0,0,0,.75)';
  ctx.fillRect(0, 0, W, H);
  // Klick neben das Fenster schließt, das Fenster selbst blockt die Flächen darunter
  hot(0, 0, W, H, { click: close });
  hot(px, py, pw, ph);
  panel(px, py, pw, ph, '#c6ff5e55');
  txt('VERSIONSHISTORIE', px + 24, py + 40, 12, '#c6ff5e', 'left');
  // Schließen-Knopf oben rechts
  const cx = px + pw - 44,
    cy = py + 14,
    over = mouseIn(cx, cy, 32, 32);
  hot(cx, cy, 32, 32, { click: close });
  txt('✕', cx + 16, cy + 23, 18, over ? '#c6ff5e' : '#93a8b2', undefined, 600);

  // Inhalt in einem beschnittenen Bereich, damit lange Listen scrollen können
  const top = py + 60,
    viewH = ph - 100;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px + 8, top, pw - 16, viewH);
  ctx.clip();
  let y = top + 24 - CHLOG.scroll;
  for (const e of CHANGELOG) {
    txt('v' + e.v, px + 24, y, 12, '#e8f1f4', 'left');
    txt(e.date, px + pw - 24, y, 13, '#6f8794', 'right', 500);
    y += 28;
    // Überschrift der Version: kurzer, stimmungsvoller Titel (wird über tr() übersetzt)
    if (e.title) {
      txt(e.title, px + 24, y, 17, '#c6ff5e', 'left', 600);
      y += 28;
    }
    for (const n of e.notes) {
      txt('•', px + 30, y, 14, '#c6ff5e', 'left', 600);
      y = wrap(n, px + 48, y, pw - 80, 20, 14, '#c9d4e2') + 26;
    }
    y += 14;
  }
  ctx.restore();
  // Wie weit man scrollen kann: Gesamthöhe des Inhalts minus sichtbare Höhe
  CHLOG.max = Math.max(0, y + CHLOG.scroll - top - viewH);
  txt('Esc oder Klick daneben schließt', W / 2, py + ph - 18, 12, '#6f8794', undefined, 500);
}
/* ---------- Stimmung für Sieg und Game Over: Nebel, Einblenden ---------- */

/** Merkt sich, seit wann der aktuelle Bildschirm (state) zu sehen ist. */
const SCREEN = { st: '', t0: 0 };

/** Sekunden, seit der aktuelle Bildschirm erschienen ist (für das gestaffelte Einblenden). */
function screenAge() {
  if (SCREEN.st !== state) {
    SCREEN.st = state;
    SCREEN.t0 = tt;
  }
  return tt - SCREEN.t0;
}

/** Deckkraft 0..1 für ein Element, das ab Sekunde start in dur Sekunden weich einblendet. */
function fadeIn(age, start, dur = 0.8) {
  const k = clamp((age - start) / dur, 0, 1);
  return k * k * (3 - 2 * k); // weicher Anfang und weiches Ende
}

/**
 * Treibender Nebel auf der Welt-Ebene: große, weiche Schwaden, die langsam
 * seitwärts ziehen. col = Farbe als 'r,g,b', a = Dichte.
 */
function drawFog(col, a) {
  for (let k = 0; k < 7; k++) {
    // Jede Schwade hat ihre eigene Höhe, Größe und Geschwindigkeit
    const r = 70 + hash(k, 7) * 90,
      speed = 4 + hash(k, 8) * 8,
      x =
        ((((hash(k, 9) * (LW + 2 * r) + tt * speed * (k % 2 ? 1 : -1)) % (LW + 2 * r)) + LW + 2 * r) %
          (LW + 2 * r)) -
        r,
      y = LH * (0.25 + hash(k, 10) * 0.7) + Math.sin(tt * 0.2 + k) * 8;
    gxRadial(x, y, r, [
      [0, `rgba(${col},${a})`],
      [1, `rgba(${col},0)`]
    ]);
  }
}

/** Schwarzer Schleier, der beim Erscheinen des Bildschirms in dur Sekunden verschwindet. */
function fadeFromBlack(age, dur) {
  const a = 1 - fadeIn(age, 0, dur);
  if (a <= 0) return;
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.fillRect(0, 0, W, H);
}

/** Game-Over-Bildschirm. */
function drawOver() {
  const age = screenAge();
  endScreenClick(age);
  scene(3, 150, '#3a000a66'); // Kulisse des Finales (Befallener Kern, LV[3])
  drawFog('120,20,30', 0.22);
  // Langsam fallende Glut
  for (let k = 0; k < 14; k++) {
    const x = (hash(k, 1) * LW + Math.sin(tt * 0.3 + k) * 10) | 0,
      y = ((hash(k, 2) * LH + tt * (6 + (k % 4) * 3)) % LH) | 0;
    gxRect(x, y, k % 4 ? 1 : 2, 1, k % 3 ? '#3a1626' : '#ff6a3a');
    if (k % 3 == 0) gxGlow(x + 0.5, y + 0.5, 6, '#ff6a3a', 0.4);
  }
  // Roter Rand, der wie ein immer langsamerer Herzschlag pulsiert
  const beat = Math.max(0, Math.sin(tt * (2.2 - Math.min(1.2, age * 0.08)))) ** 8,
    vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.9);
  vig.addColorStop(0, 'rgba(120,0,10,0)');
  vig.addColorStop(1, `rgba(120,0,10,${0.25 + beat * 0.25})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Gestaffelt einblenden: Titel, Satz, Punkte, Hinweis
  ctx.globalAlpha = fadeIn(age, 0.4, 1.2);
  txt('GAME OVER', W / 2, 200, 36, '#ff3b30');
  ctx.globalAlpha = fadeIn(age, 1.4);
  txt('Der Schwarm hat euch verschlungen.', W / 2, 236, 16, '#ffc2cf', undefined, 600);
  ctx.globalAlpha = fadeIn(age, 2.2);
  panel(W / 2 - 150, 268, 300, 170);
  txt('TEAMSCORE ' + G.final, W / 2, 302, 16, '#fff');
  G.players.forEach((p, i) => txt('P' + (i + 1) + '  ' + p.score, W / 2, 338 + i * 28, 12, p.c));
  txt(
    'Erreicht: Sektor ' + (G.level + 1) + ' · ' + curSec().name,
    W / 2,
    404,
    14,
    '#cfe',
    undefined,
    600
  );
  if (G.rank >= 0 && !TAGIN) txt('PLATZ ' + (G.rank + 1) + ' IN DER BESTENLISTE', W / 2, 428, 12, '#ffd25e');
  else if (G.newBest) txt('NEUER BESTWERT', W / 2, 428, 12, '#ffd25e');
  ctx.globalAlpha = fadeIn(age, 3);
  // Continues (js/meta.js): Punkte fallen auf 0, der Lauf geht ab Sektorbeginn oder Bosswarnung weiter
  const cont = 'Feuer: Continue (' + G.conts + ' übrig)';
  if (!TAGIN)
    txt(
      NET
        ? NET.role == 'host'
          ? G.canCont
            ? cont + ' · Esc: Verbindung trennen'
            : 'Feuer: neue Runde · Esc: Verbindung trennen'
          : 'Warte auf den Gastgeber · Esc: verlassen'
        : G.canCont
          ? cont + ' · Esc: aufgeben'
          : 'Leertaste, Enter oder Start: zum Titel',
      W / 2,
      500,
      15,
      '#e8f1f4',
      undefined,
      600
    );
  if (G.canCont && !TAGIN) txt('Ein Continue setzt die Punkte auf 0', W / 2, 526, 12, '#93a8b2', undefined, 500);
  ctx.globalAlpha = 1;
  if (TAGIN && age > 2.5) drawTagInput(480);
  fadeFromBlack(age, 1.5);
}
/** Lichtstrahl für den Sieg-Bildschirm: schmaler Keil, an der Spitze links hell, nach rechts weich auslaufend. */
const WIN_RAY = gxCanvas(
  256,
  32,
  g => {
    const gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, 'rgba(255,220,140,0.6)');
    gr.addColorStop(1, 'rgba(255,220,140,0.15)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 16);
    g.lineTo(256, 0);
    g.lineTo(256, 32);
    g.closePath();
    g.fill();
  },
  true
);
/** Sieg-Bildschirm. */
function drawWin() {
  const age = screenAge();
  endScreenClick(age);
  scene(0, 30, null);
  drawFog('255,220,150', 0.12);
  // Sonnenaufgang hinter dem Planeten: weiches Leuchten und langsam kreisende Lichtstrahlen
  gxRadial(LW / 2, 105, 140, [
    [0, '#fff4c8aa'],
    [0.4, '#ffc24a33'],
    [1, '#ffc24a00']
  ]);
  gxGlow(LW / 2, 105, 160, '#ffe0a0', 0.15);
  // Langsam kreisende Lichtstrahlen: schmale Keile, additiv
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + tt * 0.05,
      ray = gxImg(WIN_RAY, LW / 2, 105, { w: LW, h: LW * 0.12, a: 0.1, add: true });
    ray.anchor.set(0, 0.5);
    ray.rotation = a + 0.06;
  }
  // Funken, die aus dem Licht nach außen fliegen
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU + tt * 0.2,
      r = (tt * 30 + k * 13) % 140,
      x = snap(LW / 2 + Math.cos(a) * r),
      y = snap(105 + Math.sin(a) * r);
    gxRect(x, y, 1, 1, k % 2 ? '#ffc24a' : '#fff4c8');
    gxGlow(x + 0.5, y + 0.5, 5, '#ffc24a', 0.35);
  }
  for (let k = 0; k < 2; k++) drawShipAt(k, W / 2 + (k ? 50 : -50), 420 - ((tt * 40 + k * 30) % 520), 0, 0);

  // Gestaffelt einblenden: Titel, Satz, Punkte, Hinweis
  ctx.globalAlpha = fadeIn(age, 0.3, 1);
  txt('SIEG', W / 2, 330, 32, '#ffd25e');
  ctx.globalAlpha = fadeIn(age, 1.2);
  txt('Der Schwarm ist gebrochen. Die Station ist frei.', W / 2, 364, 16, '#fff4c8', undefined, 600);
  ctx.globalAlpha = fadeIn(age, 2);
  panel(W / 2 - 150, 392, 300, 120);
  txt('TEAMSCORE ' + G.final, W / 2, 426, 16, '#fff');
  G.players.forEach((p, i) => txt('P' + (i + 1) + '  ' + p.score, W / 2, 456 + i * 24, 12, p.c));
  if (G.rank >= 0 && !TAGIN) txt('PLATZ ' + (G.rank + 1) + ' IN DER BESTENLISTE', W / 2, 504, 12, '#ffd25e');
  ctx.globalAlpha = fadeIn(age, 2.8);
  if (TAGIN) drawTagInput(520);
  else txt(
    NET && NET.role == 'guest' ? 'Warte auf den Gastgeber' : 'Feuer: weiterfliegen (schwerer) · Esc: Titel',
    W / 2,
    560,
    15,
    '#e8f1f4',
    undefined,
    600
  );
  ctx.globalAlpha = 1;
  // Weißer Blitz zum Auftakt statt Schwarz: der Sieg bricht wie Licht herein
  const flash = 1 - fadeIn(age, 0, 1.2);
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,244,200,${flash * 0.8})`;
    ctx.fillRect(0, 0, W, H);
  }
}
