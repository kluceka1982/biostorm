/* =============================================================================
   Biostorm · Bausteine des Titelmenüs (seit v0.4.14)
   - Pixel-Icons für Menüpunkte (MENU_ICONS)
   - gegliederte Menüliste mit Gruppen-Überschriften und Einflug-Animation (groupList)
   - Tafel "Pilotenakte" mit Bestwert, Abzeichen, Bossen und Sektoren (drawPilotFile)
   - Tastenhilfe unten links, passend zu Tastatur oder Gamepad (drawHintBar)
   - Online-Tafel mit Raumcode in Kästchen (drawOnlineBox)
   Alles zeichnet auf das 2D-Overlay #g (ctx); klickbare Flächen über hot() aus js/ui.js.
   Die Einträge selbst stehen in TITLE_ITEMS / OPTION_ITEMS (js/main.js) und EXTRA_ITEMS (js/meta.js).
   ============================================================================= */

/** Akzentfarbe des Titelmenüs (Brutnest-Grün wie das Logo). */
const MENU_ACCENT = '#c6ff5e';

/**
 * Pixel-Icons 7×7, eine Zeichenkette je Zeile ('1' = Pixel gesetzt).
 * Gezeichnet mit 2 Pixel je Punkt, also 14×14 auf dem Overlay.
 */
const MENU_ICONS = {
  play: ['1000000', '1110000', '1111100', '1111111', '1111100', '1110000', '1000000'],
  ship: ['0001000', '0011100', '0011100', '0111110', '1111111', '1101011', '1000001'],
  paint: ['0001000', '0011100', '0011100', '0111110', '1111111', '1111101', '0111110'], // Farbtropfen (Hangar: Lackierung)
  shot: ['0001000', '0011100', '0001000', '0000000', '0001000', '0011100', '0111110'], // Schuss (Hangar: Startwaffe)
  two: ['0100010', '1110111', '1110111', '1110111', '1111111', '1010101', '0000000'],
  host: ['0011100', '0100010', '1001001', '0010100', '0001000', '0001000', '0011100'],
  join: ['0001000', '0001000', '0101010', '0011100', '0001000', '1000001', '1111111'],
  star: ['0001000', '0011100', '1111111', '0111110', '0011100', '0110110', '1100011'],
  box: ['1111111', '1000001', '1111111', '1010101', '1000001', '1000001', '1111111'],
  gear: ['0101010', '1111111', '0110110', '1100011', '0110110', '1111111', '0101010'],
  back: ['0001000', '0011000', '0111111', '1111111', '0111111', '0011000', '0001000'],
  pad: ['0000000', '0111110', '1101011', '1000001', '1101011', '0111110', '0000000'],
  // Gamepad mit Schwingungsstrichen links und rechts (Option Rumble, js/feedback.js)
  rumble: ['1000001', '0011100', '1110111', '0100010', '1110111', '0011100', '1000001'],
  key: ['1111111', '1010101', '1111111', '1101011', '1111111', '1000001', '1111111'],
  mouse: ['0011100', '0101010', '0101010', '0111110', '0100010', '0100010', '0011100'],
  cross: ['0001000', '0001000', '0000000', '1100011', '0000000', '0001000', '0001000'],
  note: ['0001111', '0001001', '0001001', '0001001', '0111001', '1111111', '0110110'],
  speaker: ['0000100', '0011100', '1111101', '1111101', '1111101', '0011100', '0000100'],
  screen: ['1110111', '1000001', '1000001', '0000000', '1000001', '1000001', '1110111'],
  burst: ['1001001', '0101010', '0000000', '1101011', '0000000', '0101010', '1001001'], // Einschlag (Option Trefferstopp)
  tilt: ['0000011', '0001100', '0110000', '1001001', '0000110', '0011000', '1100000'], // gekippter Horizont (Option Kamera)
  pixel: ['1100110', '1100110', '0011001', '0011001', '1100110', '1100110', '0011001'],
  globe: ['0011100', '0101010', '1111111', '1001001', '1111111', '0101010', '0011100'],
  skull: ['0111110', '1111111', '1001001', '1111111', '0110110', '0111110', '0101010'],
  coin: ['0011100', '0111110', '1101011', '1101111', '1101011', '0111110', '0011100'],
  cup: ['1111111', '1111111', '0111110', '0011100', '0001000', '0011100', '0111110'],
  medal: ['1000001', '0100010', '0011100', '0111110', '0111110', '0111110', '0011100'],
  wrench: ['0000110', '0001110', '0011100', '0111000', '1110000', '1100000', '1000000']
};

/** Zeichnet Icon k mit linker oberer Ecke (x, y) in Farbe c. Unbekannte Namen zeichnen nichts. */
function menuIcon(k, x, y, c) {
  const rows = MENU_ICONS[k];
  if (!rows) return;
  ctx.fillStyle = c;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] == '1') ctx.fillRect(x + i * 2, y + j * 2, 2, 2);
  });
}

/* ---------- Einflug-Animation ---------- */

/** Welche Liste gerade sichtbar ist (key) und seit wann (t0, in Sekunden der Spieluhr tt). */
const MENU_FLY = { key: '', t0: 0 };
/** Dauer des Einflugs je Eintrag und Versatz zwischen zwei Einträgen (Sekunden). */
const MENU_FLY_DUR = 0.24,
  MENU_FLY_STEP = 0.035;

/**
 * Meldet, dass Liste key gezeichnet wird. Wechselt die Liste (Titel → Optionen …),
 * beginnt der Einflug neu und ein kurzes Rauschen ertönt. Liefert das Alter der Liste in Sekunden.
 */
function menuFly(key) {
  if (MENU_FLY.key != key) {
    MENU_FLY.key = key;
    MENU_FLY.t0 = tt;
    sfx('uiIn');
  }
  return tt - MENU_FLY.t0;
}
/** Fortschritt 0…1 des Einflugs für Zeile row (weich abgebremst: 1 − (1 − p)³). */
function flyEase(age, row) {
  const p = clamp((age - row * MENU_FLY_STEP) / MENU_FLY_DUR, 0, 1);
  return 1 - (1 - p) ** 3;
}

/* ---------- Gegliederte Menüliste ---------- */

/** Zeilenhöhe einer normalen Zeile, einer Zeile mit Unterzeile und Platz für eine Gruppen-Überschrift. */
const ROW_H = 28,
  ROW_H_SUB = 46,
  GROUP_H = 26;
/** Engere Zeilen für das Optionsmenü (16 Einträge in drei Gruppen, ab v0.6.50 mit Kamera). */
const OPT_ROW_H = 23;

/**
 * Höhe, die groupList für diese Einträge braucht (zum Platzieren von Tafeln darunter).
 */
function groupListHeight(items) {
  let h = 0,
    grp = null;
  items.forEach((it, j) => {
    if (it.grp && it.grp != grp) h += (j ? 12 : 0) + GROUP_H;
    else if (!it.grp && grp) h += 12;
    grp = it.grp || null;
    h += it.sub ? ROW_H_SUB : ROW_H;
  });
  return h;
}

/** Tiefste erlaubte Grundlinie einer Menüliste (Spielfeld-Pixel): darunter liegt die Tastenhilfe. */
const LIST_BOTTOM = H - 50;
/**
 * Größte Zeilenhöhe, mit der die letzte Zeile einer Liste ab y0 noch über der Tastenhilfe bleibt.
 * Lange Listen rücken so von selbst enger zusammen, kurze behalten ROW_H.
 */
function groupListRowH(items, y0) {
  const gaps = groupListHeight(items) - items.reduce((h, it) => h + (it.sub ? ROW_H_SUB : ROW_H), 0); // nur Gruppen-Abstände
  return clamp(Math.floor((LIST_BOTTOM - y0 - gaps) / Math.max(1, items.length - 1)), 18, ROW_H);
}

/**
 * Zeichnet eine Menüliste mit Gruppen-Überschriften, Icons und Einflug.
 * Einträge: { n, a, val?, vol?, grp?, ic?, sub?, tag? }
 *   grp = Überschrift der Gruppe (erscheint, wenn sie wechselt), ic = Icon aus MENU_ICONS,
 *   sub() = zweite, kleinere Zeile (z. B. Spielstand), tag = Farbe für val (z. B. "NEU" in Gelb),
 *   vol = Lautstärke-Regler wie in menuList (js/ui.js).
 * key = Name der Liste für den Einflug. rowH = Höhe einer normalen Zeile (lange Listen wie die Optionen
 * rücken etwas enger, damit "Zurück" nicht in die Tastenhilfe rutscht). Liefert die Unterkante der Liste.
 */
function groupList(items, menu, key, x, y0, w, col = MENU_ACCENT, rowH = ROW_H) {
  const age = menuFly(key);
  let y = y0,
    grp = null;
  items.forEach((it, j) => {
    // Neue Gruppe: Überschrift mit feiner Linie bis zum rechten Rand
    if (it.grp && it.grp != grp) {
      if (j) y += 12;
      const e = flyEase(age, j);
      ctx.globalAlpha = e;
      txt(it.grp.toUpperCase(), x + 16, y, 8, '#5d7584', 'left');
      ctx.font = `8px ${PXF}`;
      const hw = ctx.measureText(tr(it.grp.toUpperCase())).width + 12;
      ctx.fillStyle = '#5d758455';
      ctx.fillRect(x + 16 + hw, y - 4, (w - 32 - hw) * e, 1);
      ctx.globalAlpha = 1;
      y += GROUP_H;
    } else if (!it.grp && grp) y += 12; // Eintrag ohne Gruppe (z. B. Zurück) etwas abgesetzt
    grp = it.grp || null;

    const sub = it.sub ? it.sub() : '',
      h = sub ? ROW_H_SUB : rowH;
    drawGroupRow(it, j, menu, x + (flyEase(age, j) - 1) * 40, y, w, h, col, sub, flyEase(age, j));
    y += h;
  });
  return y;
}

/** Eine Zeile von groupList: Auswahlbalken, Icon, Name, Wert/Regler, Unterzeile. e = Einflug 0…1. */
function drawGroupRow(it, j, menu, x, y, w, h, col, sub, e) {
  const sel = j == menu.cur,
    c = sel ? col : '#c9d4e2',
    // Oberkante der Zeile: in engen Listen liegt der Balken mittig um die Schrift statt darüber hinaus
    y0 = h < ROW_H ? Math.round(y - 5 - h / 2) : y - 20;
  // Maus: Überfahren wählt den Eintrag, Klick bestätigt (Regler haben eine eigene Fläche)
  hot(x, y0, w, h, {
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
  ctx.globalAlpha = e;
  if (sel) {
    // Auswahl: weich auslaufender Lichtbalken mit Akzentkante links und leichtem Pulsieren
    const g = ctx.createLinearGradient(x, 0, x + w, 0),
      a = Math.round(52 + Math.sin(tt * 4) * 12).toString(16);
    g.addColorStop(0, col + a);
    g.addColorStop(1, col + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x, y0, w, h - 2);
    ctx.fillStyle = col;
    ctx.fillRect(x, y0, 3, h - 2);
    // Pixel-Kanten: gestufte Winkel oben und unten, die nach rechts in einzelne Punkte zerfallen
    for (const yy of [y0, y0 + h - 4]) {
      ctx.fillRect(x + 3, yy, 10, 2);
      for (let k = 0; k < 14; k++) {
        ctx.globalAlpha = e * (1 - k / 14) * 0.7;
        ctx.fillRect(x + 16 + k * (4 + k), yy, 4, 2);
      }
      ctx.globalAlpha = e;
    }
    // Wandernder Lichtpunkt auf der Unterkante
    ctx.globalAlpha = e * 0.8;
    ctx.fillRect(x + ((tt * 120) % w), y0 + h - 4, 6, 2);
    ctx.globalAlpha = e;
  }
  // Icon (fällt es weg, rückt der Name nicht nach, damit die Spalten bündig bleiben)
  menuIcon(it.ic, x + 16, y - 13, sel ? col : '#6f8794');
  txt(it.n.toUpperCase(), x + 42, y, 12, c, 'left');
  if (it.val) {
    const v = it.val();
    if (v) txt(v, x + w - 16, y, 8, it.tag || (sel ? col : '#8496a3'), 'right');
  }
  if (sub) txt(sub, x + 42, y + 18, 12, sel ? '#a9c78a' : '#6f8794', 'left', 500, w - 58);
  if (it.vol) drawVolume(it, j, menu, x, y, w, c, sel);
  ctx.globalAlpha = 1;
}

/** Lautstärke als 10 Segmente mit Klick-/Zieh-Fläche (wie in menuList, js/ui.js). */
function drawVolume(it, j, menu, x, y, w, c, sel) {
  const v = Math.round(VOL[it.vol] * 10),
    bx = x + w - 120;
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

/* ---------- Pilotenakte ---------- */

/** Anzahl verschiedener Bosse im Spiel (aus LV, ohne doppelte Einträge). */
const bossTotal = () => new Set(LV.filter((L, k) => secOn(k)).map(L => L.bk).filter(Boolean)).size; // ohne Sektoren im Bau

/**
 * Tafel "Pilotenakte" unten rechts: bester Teamscore, Abzeichen, besiegte Bosse, erkundete Sektoren.
 * Steht auf dem Monitor vor dem Fenster (drawTitleScene, js/titlescene.js); hinter jeder Zählung läuft ein
 * Balken aus Pixel-Segmenten mit.
 */
function drawPilotFile(x, y, w) {
  const bosses = LV.filter((L, k) => L.bk && META.bosses[L.bk] && LV.findIndex(M => M.bk == L.bk) == k).length,
    secs = LV.filter((L, k) => secOn(k) && META.secs && META.secs[k]).length,
    rows = [
      ['Bester Teamscore', Math.max(best, hsBest())],
      ['Abzeichen', badgeCount(), BADGES.length],
      ['Bosse besiegt', bosses, bossTotal()],
      ['Sektoren erkundet', secs, LV.filter((L, k) => secOn(k)).length]
    ],
    e = flyEase(menuFly(MENU_FLY.key), 12);
  ctx.globalAlpha = e;
  txt('PILOTENAKTE', x + 12, y + 20, 8, MENU_ACCENT, 'left');
  // Herzschlag-Linie neben der Überschrift
  for (let k = 0; k < 60; k++) {
    const q = (k / 60 - tt * 0.4) % 1,
      p = ((q % 1) + 1) % 1,
      up = p > 0.4 && p < 0.44 ? -8 : p > 0.44 && p < 0.48 ? 6 : 0;
    ctx.fillStyle = MENU_ACCENT + (k > 50 ? '66' : '33');
    ctx.fillRect(x + w - 136 + k * 2, y + 15 + up, 2, 2);
  }
  rows.forEach(([name, n, all], k) => {
    const ry = y + 45 + k * 22;
    txt(name.toUpperCase(), x + 12, ry, 12, '#8496a3', 'left', 500);
    txt(all ? n + ' / ' + all : String(n), x + w - 12, ry, 12, '#e8f1f4', 'right', 600);
    if (!all) return;
    const segs = 47,
      on = n ? Math.max(1, Math.round((n / all) * segs)) : 0;
    for (let j = 0; j < segs; j++) {
      ctx.fillStyle = j < on ? (j == on - 1 ? '#f2ffd8' : MENU_ACCENT) : '#17222b';
      ctx.fillRect(x + 12 + j * 6, ry + 5, 4, 2);
    }
  });
  ctx.globalAlpha = 1;
}

/* ---------- Tastenhilfe ---------- */

/** Beschriftung der Gamepad-Knöpfe 0 (unten) und 1 (rechts) je nach Controllertyp. */
function padGlyphs() {
  let id = '';
  try {
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
    id = gp ? gp.id : '';
  } catch (e) {}
  const t = PADNAME(id);
  if (t == 'PlayStation') return ['✕', '○'];
  if (t == 'Switch Pro') return ['B', 'A'];
  return ['A', 'B'];
}

/** Zeichnet eine Taste als Umriss-Kästchen mit Beschriftung; liefert die x-Position dahinter. */
function keyCap(s, x, y, c) {
  s = tr(s);
  ctx.font = `8px ${PXF}`;
  const w = Math.max(18, ctx.measureText(s).width + 10);
  ctx.strokeStyle = c;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y - 13.5, w, 17);
  ctx.fillStyle = '#ffffff10';
  ctx.fillRect(x + 1, y - 13, w - 1, 3);
  txt(s, x + w / 2 + 0.5, y, 8, c);
  return x + w + 6;
}

/**
 * Tastenhilfe unten links: Wählen, Bestätigen, Zurück. Zeigt Gamepad-Knöpfe, sobald zuletzt
 * ein Gamepad benutzt wurde, sonst die Tasten, die in Menüs immer gelten (W/S, Leertaste, Esc).
 * back = Zurück-Hinweis zeigen, okLabel = Beschriftung der Bestätigen-Taste.
 */
function drawHintBar(x, y, back = true, okLabel = 'Start') {
  const dim = '#8496a3',
    [ok, bk] = padGlyphs(),
    // Handy (js/mobile.js): keine Tasten, Menüpunkte werden angetippt
    parts = MOB.on
      ? [[['Tippen'], okLabel, MENU_ACCENT]]
      : PAD_LAST
      ? [[['Kreuz'], 'Wählen', dim], [[ok], okLabel, MENU_ACCENT], ...(back ? [[[bk], 'Zurück', dim]] : [])]
      : [[['W', 'S'], 'Wählen', dim], [['Leertaste'], okLabel, MENU_ACCENT], ...(back ? [[['Esc'], 'Zurück', dim]] : [])];
  for (const [caps, label, c] of parts) {
    for (const s of caps) x = keyCap(s, x, y, c);
    txt(label, x, y, 12, dim, 'left', 500);
    ctx.font = `500 12px ${FONT}`;
    x += ctx.measureText(tr(label)).width + 22;
  }
}

/* ---------- Online-Tafel ---------- */

/**
 * Online-Bildschirm im Titel (Raum hosten, Code eingeben, Verbinden).
 * Code als fünf Kästchen; Klick auf die Hinweiszeile bricht ab (wie Esc).
 */
function drawOnlineBox(x, y, w) {
  if (!mouseIn(x, y + 192 + 20, w, 28)) ONLINE_BACK.cur = -1; // Hervorhebung nur, solange die Maus darauf steht
  const age = menuFly('online:' + TM.mode),
    e = flyEase(age, 0),
    h = 170,
    bl = ((tt * 2) | 0) % 2 == 0,
    cancel = () => {
      sfx('back');
      if (TM.mode == 'join') TM.mode = 'menu';
      else netFail('');
    };
  ctx.globalAlpha = e;
  txt('ONLINE', x + 16, y, 8, '#5d7584', 'left');
  ctx.fillStyle = '#5d758455';
  ctx.fillRect(x + 80, y - 4, (w - 96) * e, 1);
  const by = y + 22;
  ctx.fillStyle = '#05070bcc';
  ctx.fillRect(x, by, w, h);
  const col = TM.mode == 'join' ? '#ffb02e' : MENU_ACCENT;
  ctx.fillStyle = col;
  ctx.fillRect(x, by, 2, h);

  if (TM.mode == 'host' || TM.mode == 'join') {
    const host = TM.mode == 'host',
      code = host ? (NET ? NET.code : '').replace(/^biostorm-/i, '') : TM.code;
    menuIcon(host ? 'host' : 'join', x + 16, by + 18, col);
    txt(host ? 'Dein Raumcode' : 'Raumcode eingeben', x + 42, by + 30, 15, '#c9d4e2', 'left', 600);
    // Fünf Kästchen für die Zeichen des Codes, beim Eingeben blinkt das nächste
    for (let k = 0; k < 5; k++) {
      const cx = x + 42 + k * 52,
        cy = by + 52,
        ch = code[k] || '',
        next = !host && k == code.length;
      ctx.strokeStyle = ch ? col : next && bl ? col : '#2a3646';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + 1, cy + 1, 42, 50);
      ctx.fillStyle = ch ? col + '18' : '#ffffff06';
      ctx.fillRect(cx + 2, cy + 2, 40, 48);
      if (ch) txt(ch.toUpperCase(), cx + 22, cy + 38, 24, col);
    }
    const hint = host ? 'Gib ihn Pilot 2 · Esc bricht ab' : code.length == 5 ? 'Enter verbindet · Esc zurück' : '5 Zeichen · Esc zurück';
    txt(hint, x + 42, by + 140, 13, '#93a8b2', 'left', 500);
  } else {
    // Verbinden läuft: kleiner Lauf-Indikator aus drei Punkten
    menuIcon('host', x + 16, by + 18, col);
    txt('Verbinde …', x + 42, by + 30, 15, '#c9d4e2', 'left', 600);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = ((tt * 3) | 0) % 3 == k ? col : '#2a3646';
      ctx.fillRect(x + 42 + k * 16, by + 70, 8, 8);
    }
    txt('Esc bricht ab', x + 42, by + 140, 13, '#93a8b2', 'left', 500);
  }
  ctx.globalAlpha = 1;
  hot(x, by + 120, w, 32, { click: cancel });
  // Zurück-Eintrag unter der Tafel wie in den anderen Untermenüs (Maus, Esc oder B/○ wirken gleich)
  const back = [{ ic: 'back', n: 'Zurück', a: cancel }];
  return groupList(back, ONLINE_BACK, 'online:' + TM.mode, x, by + h + 40, w);
}
/**
 * Auswahl des Zurück-Eintrags im Online-Bildschirm: -1 = nicht hervorgehoben (Enter verbindet dort,
 * also soll Zurück nicht wie gewählt aussehen), 0 = mit der Maus überfahren.
 */
const ONLINE_BACK = { cur: -1 };
