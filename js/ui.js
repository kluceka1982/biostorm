/* Biostorm · Text-Ebene: HUD, Händler-Bildschirm, Titel, Pause, Sieg, Game Over */
/* Text-Ebene */
const PXF = '"Press Start 2P",monospace';
/** Text auf der Overlay-Ebene. w = 700 nutzt die Pixelschrift, mw = maximale Breite (verkleinert automatisch). */
function txt(s, x, y, size, c, al = 'center', w = 700, mw = W - 16) {
  s = String(s);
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
}
/** Dunkles Feld mit Rahmen für Menüs und Hinweise. */
function panel(x, y, w, h, stroke) {
  ctx.fillStyle = '#05070bdd';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke || '#2a3646';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#ffffff10';
  ctx.fillRect(x + 3, y + 3, w - 6, 2);
}
/** HUD: Punkte, Energie, Leben, Sektor, Kasse, Boss-Status und Taktik-Hinweis. */
function drawHUD() {
  ctx.fillStyle = '#04060acc';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = PAL.rim;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 46, W, 2);
  ctx.globalAlpha = 1;
  G.players.forEach((p, i) => {
    const rt = i == 1,
      x = rt ? W - 10 : 10,
      al = rt ? 'right' : 'left',
      sg = rt ? -1 : 1;
    txt('P' + (i + 1), x, 20, 12, p.c, al);
    txt(String(p.score).padStart(7, '0'), x + sg * 30, 20, 12, '#e8f1f4', al);
    const bx = rt ? W - 10 - 90 : 10;
    ctx.fillStyle = '#ffffff1a';
    ctx.fillRect(bx, 29, 90, 8);
    ctx.fillStyle = p.energy > 30 ? p.c : '#ff4646';
    const ew = (Math.round((Math.max(0, p.energy) / 100) * 22) * 90) / 22;
    ctx.fillRect(rt ? bx + 90 - ew : bx, 29, ew, 8);
    ctx.fillStyle = '#04060a';
    for (let k = 1; k < 22; k++) ctx.fillRect(bx + (k * 90) / 22, 29, 1, 8);
    for (let j = 0; j < Math.min(p.lives, 6); j++) {
      const lx2 = x + sg * (100 + j * 12);
      ctx.fillStyle = p.c;
      ctx.fillRect(lx2 - 1, 28, 3, 3);
      ctx.fillRect(lx2 - 4, 31, 9, 5);
    }
    if (p.out) txt('AUS', x + sg * 112, 38, 11, '#ff6b6b', al);
  });
  const cx = G.n == 1 ? W - 90 : W / 2,
    bw = G.n == 1 ? 150 : 96;
  if (G.boss) {
    const b = G.boss;
    txt(PAL.boss, cx, 17, 11, '#ff9ab8');
    ctx.fillStyle = '#ffffff1a';
    ctx.fillRect(cx - bw / 2, 24, bw, 6);
    ctx.fillStyle = '#ff3b6b';
    ctx.fillRect(cx - bw / 2, 24, bw * clamp(b.hp / b.max, 0, 1), 6);
    if (b.status && !b.dying) {
      ctx.fillStyle = '#04060acc';
      ctx.fillRect(W / 2 - 110, 48, 220, 20);
      txt(b.status, W / 2, 63, 12, '#ffd0a0', undefined, 600);
    }
    if (b.hintT > 0 && !b.dying && (b.hintT > 1 || ((tt * 6) | 0) % 2)) {
      ctx.globalAlpha = Math.min(1, b.hintT);
      ctx.fillStyle = '#04060add';
      ctx.fillRect(16, H - 120, W - 32, 30);
      txt(b.hint, W / 2, H - 100, 15, PAL.acc, undefined, 700, W - 40);
      ctx.globalAlpha = 1;
    }
  } else {
    txt('SEKTOR ' + (G.level + 1), cx, 17, 11, PAL.rim);
    ctx.fillStyle = '#ffffff1a';
    ctx.fillRect(cx - bw / 2, 24, bw, 4);
    ctx.fillStyle = PAL.rim;
    ctx.fillRect(cx - bw / 2, 24, bw * Math.min(1, G.t / G.len), 4);
  }
  txt('◆ ' + G.cash, cx, 42, 11, '#ffd25e', undefined, 600);
}
/** Overlay während des Spiels: HUD, Warnung, Sektor-Titel, schwebende Texte. */
function drawPlay() {
  drawWorld();
  for (const f of G.ft) {
    ctx.globalAlpha = Math.min(1, f.t * 2);
    txt(f.s, f.x, f.y, 12, f.c);
  }
  ctx.globalAlpha = 1;
  drawHUD();
  if (G.banner > 0) {
    ctx.globalAlpha = Math.min(1, G.banner);
    txt('SEKTOR ' + (G.level + 1), W / 2, H / 2 - 30, 32, '#fff');
    txt(PAL.name, W / 2, H / 2 + 6, 16, PAL.rim);
    ctx.globalAlpha = 1;
  }
  if (G.phase == 'warn' && ((tt * 3) | 0) % 2 == 0) {
    txt('WARNUNG', W / 2, H / 2 - 10, 36, '#ff3b30');
    txt(PAL.boss + ' nähert sich', W / 2, H / 2 + 22, 16, '#ffc2cf', undefined, 600);
  }
  if (G.phase == 'clear') {
    txt('SEKTOR GESÄUBERT', W / 2, H / 2 - 10, 24, PAL.acc);
    txt(
      G.level >= LV.length - 1 && !G.loop ? 'Der Schwarm wankt …' : 'Der Händler wartet schon',
      W / 2,
      H / 2 + 18,
      16,
      '#e8f1f4',
      undefined,
      600
    );
  }
  if (G.players.every(p => p.out)) txt('Alle Schiffe verloren', W / 2, H / 2, 16, '#ff6b6b');
}
/** Händler-Bildschirm. */
function drawShop() {
  const S = G.shop;
  PAL = LV[G.level % LV.length];
  drawBG();
  L.fillStyle = '#000000a0';
  L.fillRect(0, 0, LW, LH);
  L.drawImage(SP.merchant.sh, 18, 23);
  L.drawImage(SP.merchant.img, 14, 18 + Math.round(Math.sin(tt * 2)));
  panel(126, 26, 342, 110);
  txt('QUOLL · WAFFENHÄNDLER', 142, 52, 12, '#b99cff', 'left');
  wrap(S.msg, 142, 78, 312, 20, 15, S.mc);
  txt(
    'Sektor ' + (G.level + 1) + ': ' + LV[G.level % LV.length].name + '   ·   Kasse ◆ ' + G.cash,
    W / 2,
    162,
    14,
    PAL.rim,
    undefined,
    700
  );
  const n = G.players.length,
    cw = n == 1 ? 300 : 222;
  G.players.forEach((p, i) => {
    const x0 = n == 1 ? (W - cw) / 2 : 12 + i * (cw + 12),
      y0 = 176;
    panel(x0, y0, cw, 420, S.ready[i] ? p.c : null);
    txt('PILOT ' + (i + 1), x0 + 12, y0 + 24, 12, p.c, 'left');
    if (p.out) txt('ohne Schiff', x0 + cw - 12, y0 + 24, 13, '#ff7676', 'right', 600);
    ITEMS.forEach((it, j) => {
      const y = y0 + 38 + j * 41,
        sel = S.cur[i] == j;
      if (sel) {
        ctx.fillStyle = p.c + '26';
        ctx.fillRect(x0 + 6, y, cw - 12, 38);
        ctx.strokeStyle = p.c;
        ctx.lineWidth = 2;
        ctx.strokeRect(x0 + 7, y + 1, cw - 14, 36);
      }
      const cost = price(p, it);
      txt(
        it.n,
        x0 + 14,
        y + (sel ? 17 : 24),
        15,
        it.id == 'go' ? (S.ready[i] ? p.c : '#fff') : '#e8f1f4',
        'left',
        600
      );
      if (sel) txt(it.d, x0 + 14, y + 32, 11, '#a9bcc6', 'left', 500);
      if (it.id == 'go') {
        if (S.ready[i]) txt('BEREIT', x0 + cw - 14, y + 26, 12, p.c, 'right');
      } else {
        txt(
          cost == null ? 'MAX' : cost,
          x0 + cw - 14,
          y + (it.cost.length > 1 ? 19 : 25),
          12,
          cost == null ? '#7f8f99' : G.cash >= cost ? '#ffd25e' : '#ff6a5a',
          'right'
        );
        if (it.cost.length > 1) {
          const lv = p[it.id] - (it.id == 'power' ? 1 : 0);
          for (let k = 0; k < it.cost.length; k++) {
            ctx.fillStyle = k < lv ? p.c : '#ffffff26';
            ctx.fillRect(x0 + cw - 14 - (it.cost.length - k) * 9, y + 26, 7, 5);
          }
        }
      }
    });
  });
  txt(
    n == 1
      ? 'W/S oder Stick wählen · Leertaste / A kaufen'
      : 'P1: W/S + Leertaste   ·   P2: ↑/↓ + Enter   ·   Pads: Stick + A',
    W / 2,
    622,
    13,
    '#93a8b2',
    undefined,
    500
  );
}
/** Zeichnet eine Menüliste; Lautstärke-Einträge als Balken. */
function menuList(items, cur, y0, col) {
  items.forEach((it, j) => {
    const sel = j == cur,
      y = y0 + j * 30;
    if (sel) {
      ctx.fillStyle = col + '22';
      ctx.fillRect(W / 2 - 150, y - 19, 300, 27);
      txt('▶', W / 2 - 136, y, 12, col);
    }
    if (it.vol) {
      const v = VOL[it.vol],
        c = sel ? col : '#c9d4e2';
      txt(it.n.toUpperCase(), W / 2 - 30, y, 12, c);
      for (let b = 0; b < 10; b++) {
        ctx.fillStyle = b < Math.round(v * 10) ? c : '#2a3440';
        ctx.fillRect(W / 2 + 40 + b * 9, y - 11, 6, 10);
      }
      if (sel) {
        txt('◀', W / 2 + 28, y, 12, c);
        txt('▶', W / 2 + 140, y, 12, c);
      }
    } else txt(it.n.toUpperCase(), W / 2, y, 12, sel ? col : '#c9d4e2');
  });
}
/** Pausenmenü. */
function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,.65)';
  ctx.fillRect(0, 0, W, H);
  const it = PAUSE_ITEMS();
  panel(W / 2 - 170, H / 2 - 150, 340, 110 + it.length * 30);
  txt('PAUSE', W / 2, H / 2 - 104, 24, '#fff');
  if (NET) txt('Pausiert für beide Piloten', W / 2, H / 2 - 80, 12, '#93a8b2', undefined, 600);
  menuList(it, PM.cur, H / 2 - 46, '#c6ff5e');
}
/** Steuerungsübersicht. */
function drawHelp() {
  ctx.fillStyle = 'rgba(0,0,0,.8)';
  ctx.fillRect(0, 0, W, H);
  panel(30, 90, W - 60, 440);
  txt('STEUERUNG', W / 2, 130, 16, '#c6ff5e');
  const rows = [
    ['Pilot 1', 'WASD fliegen, Leertaste feuert', '#38e8ff'],
    ['Pilot 2', 'Pfeile fliegen, Enter oder Num 0 feuert', '#ffb02e'],
    ['Gamepads', 'Stick oder Kreuz, A / ✕ / B feuert, Start pausiert', '#e8f1f4'],
    ['Menü', 'Hoch/runter wählen, Feuer bestätigt, links/rechts Lautstärke', '#e8f1f4'],
    ['Esc / P', 'Pause und Menü', '#e8f1f4'],
    ['F / M', 'Vollbild / Musik', '#e8f1f4'],
    ['Online', 'Hosten zeigt einen Raumcode, der Mitspieler tippt ihn ein', '#e8f1f4'],
    ['Händler', 'Gemeinsame Kasse, Weiter meldet dich bereit', '#e8f1f4']
  ];
  rows.forEach(([a, b, c], j) => {
    txt(a, 60, 180 + j * 40, 15, c, 'left', 700);
    wrap(b, 170, 180 + j * 40, 270, 16, 14, '#c9d4e2');
  });
  txt('Feuer oder Esc schließt', W / 2, 510, 12, '#93a8b2', undefined, 600);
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
  if (planetY != null) {
    L.globalAlpha = 0.85;
    L.drawImage(SP.planet.img, LW / 2 - 75 + Math.round(Math.sin(tt * 0.1) * 6), planetY);
    L.globalAlpha = 1;
  }
  drawStrip(layer(PAL.th, 'mid'), (SC / 2) * 0.5);
  drawWalls();
  if (tint) {
    L.fillStyle = tint;
    L.fillRect(0, 0, LW, LH);
  }
}
/** Titelbildschirm mit Menü und Online-Eingabe. */
function drawTitle() {
  scene(0, 20 + Math.sin(tt * 0.3) * 3);
  L.fillStyle = '#00000055';
  L.fillRect(0, 0, LW, LH);
  for (let k = 0; k < 2; k++) {
    const x = W / 2 + (k ? 70 : -70) + Math.sin(tt * 0.9 + k * 2) * 16,
      y = 270 + Math.sin(tt * 1.3 + k) * 6;
    drawShipAt(k, x, y, Math.cos(tt * 0.9 + k * 2) * 0.6, 0);
  }
  const fl = 0.85 + 0.15 * Math.sin(tt * 3);
  ctx.globalAlpha = fl;
  txt('BIOSTORM', W / 2, 150, 48, '#c6ff5e');
  ctx.globalAlpha = 1;
  txt('Zwei Piloten. Ein Schwarm. Das letzte Gefecht.', W / 2, 186, 15, '#c9d4e2', undefined, 600);
  const bl = ((tt * 2) | 0) % 2 == 0;
  if (TM.mode == 'menu') {
    const it = TITLE_ITEMS();
    panel(W / 2 - 170, 336, 340, 32 + it.length * 30);
    menuList(it, MENU.cur, 366, '#c6ff5e');
  } else {
    panel(W / 2 - 176, 386, 352, 150);
    if (TM.mode == 'host') {
      txt('Dein Raumcode', W / 2, 414, 15, '#93a8b2', undefined, 600);
      txt(NET ? NET.code : '', W / 2, 466, 32, '#c6ff5e');
      txt('Gib ihn Pilot 2 · Esc bricht ab', W / 2, 504, 13, '#93a8b2', undefined, 500);
    } else if (TM.mode == 'join') {
      txt('Raumcode eingeben', W / 2, 414, 15, '#93a8b2', undefined, 600);
      txt((TM.code + (bl ? '_' : ' ')).padEnd(5, '·'), W / 2, 466, 32, '#ffb02e');
      txt(
        TM.code.length == 5 ? 'Enter verbindet · Esc zurück' : '5 Zeichen · Esc zurück',
        W / 2,
        504,
        13,
        '#93a8b2',
        undefined,
        500
      );
    } else {
      txt('ONLINE', W / 2, 436, 16, '#e8f1f4');
      txt('Esc bricht ab', W / 2, 504, 13, '#93a8b2', undefined, 500);
    }
  }
  if (TM.msg) wrap(TM.msg, W / 2 - 166, TM.mode == 'menu' ? 600 : 560, 332, 17, 13, '#ffd25e');
  if (best && !TM.msg) txt('BESTER TEAMSCORE ' + best, W / 2, 600, 12, '#ffd25e');
  if (!AC)
    txt('Ins Bild klicken · Ton startet mit der ersten Taste', W / 2, 626, 12, '#6f8794', undefined, 500);
}
/** Game-Over-Bildschirm. */
function drawOver() {
  scene(2, 150, '#3a000a66');
  for (let k = 0; k < 14; k++) {
    const x = (hash(k, 1) * LW + Math.sin(tt * 0.3 + k) * 10) | 0,
      y = ((hash(k, 2) * LH + tt * (6 + (k % 4) * 3)) % LH) | 0;
    L.fillStyle = k % 3 ? '#3a1626' : '#ff6a3a';
    L.fillRect(x, y, k % 4 ? 1 : 2, 1);
  }
  txt('GAME OVER', W / 2, 200, 36, '#ff3b30');
  txt('Der Schwarm hat euch verschlungen.', W / 2, 236, 16, '#ffc2cf', undefined, 600);
  panel(W / 2 - 150, 268, 300, 170);
  txt('TEAMSCORE ' + G.final, W / 2, 302, 16, '#fff');
  G.players.forEach((p, i) => txt('P' + (i + 1) + '  ' + p.score, W / 2, 338 + i * 28, 12, p.c));
  txt(
    'Erreicht: Sektor ' + (G.level + 1) + ' · ' + LV[G.level % LV.length].name,
    W / 2,
    404,
    14,
    '#cfe',
    undefined,
    600
  );
  if (G.newBest) txt('NEUER BESTWERT', W / 2, 428, 12, '#ffd25e');
  txt(
    NET
      ? NET.role == 'host'
        ? 'Feuer: neue Runde · Esc: Verbindung trennen'
        : 'Warte auf den Gastgeber · Esc: verlassen'
      : 'Leertaste, Enter oder Start: zum Titel',
    W / 2,
    500,
    15,
    '#e8f1f4',
    undefined,
    600
  );
}
/** Sieg-Bildschirm. */
function drawWin() {
  scene(0, 30, null);
  const glow = L.createRadialGradient(LW / 2, 105, 10, LW / 2, 105, 140);
  glow.addColorStop(0, '#fff4c8aa');
  glow.addColorStop(0.4, '#ffc24a33');
  glow.addColorStop(1, '#0000');
  L.fillStyle = glow;
  L.fillRect(0, 0, LW, LH);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU + tt * 0.2,
      r = (tt * 30 + k * 13) % 140;
    L.fillStyle = k % 2 ? '#ffc24a' : '#fff4c8';
    L.fillRect((LW / 2 + Math.cos(a) * r) | 0, (105 + Math.sin(a) * r) | 0, 1, 1);
  }
  for (let k = 0; k < 2; k++) drawShipAt(k, W / 2 + (k ? 50 : -50), 420 - ((tt * 40 + k * 30) % 520), 0, 0);
  txt('SIEG', W / 2, 330, 32, '#ffd25e');
  txt('Der Schwarm ist gebrochen. Die Station ist frei.', W / 2, 364, 16, '#fff4c8', undefined, 600);
  panel(W / 2 - 150, 392, 300, 120);
  txt('TEAMSCORE ' + G.final, W / 2, 426, 16, '#fff');
  G.players.forEach((p, i) => txt('P' + (i + 1) + '  ' + p.score, W / 2, 456 + i * 24, 12, p.c));
  txt(
    NET && NET.role == 'guest' ? 'Warte auf den Gastgeber' : 'Feuer: weiterfliegen (schwerer) · Esc: Titel',
    W / 2,
    560,
    15,
    '#e8f1f4',
    undefined,
    600
  );
}
