/* Biostorm · Bewegte Bilder hinter Sieg und Game Over (seit v0.6.52, Präfix end/END_).
   Game Over: Blick aus dem Schlund des Schwarms. Draußen starrt der Planet mit dem Auge, davor treiben die
   zerbrochenen Schiffe herein, der Kiefer schließt sich mit jedem Herzschlag ein Stück.
   Sieg: Landedeck der befreiten Station. Das Auge des Planeten ist zu, die Sonne bricht hinter ihm hervor,
   Wolf und Rabe fliegen eine Ehrenrunde, die Besatzung jubelt, Leuchtraketen steigen auf.
   Zeichnet nur auf der Welt-Ebene (gx*); Text und Punkte kommen in drawOver/drawWin (js/ui.js). Alles hängt nur
   an der Uhr, darum läuft es beim Gast genauso. Grafik in js/endart.js und js/titleart.js. */

/* ---------- Game Over ---------- */

/** Mitte des Planeten und Größe im Game-Over-Bild. */
const END_EYE = { x: 240, y: 62, k: 0.56 };

/**
 * Wrack eines Schiffs um (x, y): Bild von titleShip in zwei Hälften zerbrochen, verkohlt, die Bruchstelle glüht.
 * rot = Drehung, gap = Abstand der Hälften.
 */
function drawEndWreck(i, x, y, rot0, gap, t) {
  const s = titleShip(i, 3),
    cut = Math.round(s.h * 0.55), // Bruch hinter dem Cockpit
    dx = -Math.sin(rot0), // Längsachse des Schiffs
    dy = Math.cos(rot0),
    flick = 0.6 + 0.4 * hash(Math.floor(t * 14), i + 3);
  // Rauch steigt aus dem Bruch
  for (let j = 0; j < 14; j++) {
    const p = (t * 0.22 + j / 14) % 1;
    gxCircle(x + Math.sin(j * 2.4 + t * 0.6) * (3 + p * 12), y - p * 46, 2 + p * 7, '#1a1216', 0.4 * (1 - p));
  }
  [
    [0, 0, cut, -gap, -0.16],
    [1, cut, s.h - cut, gap, 0.2]
  ].forEach(([rear, sy, h, off, twist]) => {
    gxGroup({ x: x + dx * off, y: y + dy * off, px: s.w / 2, py: rear ? 0 : h, rot: rot0 + twist * (gap / 6) });
    gxImg(s.img, 0, 0, { frame: [0, sy, s.w, h], tint: '#6a5660' });
    // Ausgefranste, glühende Bruchkante
    for (let j = 0; j < 20; j++) {
      const ex = s.w * (0.24 + (j / 20) * 0.52),
        eh = 0.5 + hash(j, rear + 7) * 3;
      gxRect(snap(ex), rear ? 0 : h - eh, 1.5, eh, j % 3 ? '#1a0c0c' : '#ff7a24', j % 3 ? 1 : flick);
    }
    gxEndGroup();
  });
  gxGlow(x, y, 24, '#ff7a24', 0.55 * flick);
  // Funken sprühen in Schüben
  const n = Math.floor(t / 1.3 + i * 0.5),
    p = t / 1.3 + i * 0.5 - n;
  for (let j = 0; j < 10; j++) {
    const vx = (hash(n * 11 + j, 3) - 0.5) * 60,
      vy = -10 - hash(n * 11 + j, 4) * 24;
    gxRect(snap(x + vx * p), snap(y + vy * p + 50 * p * p), 1, 1, j % 3 ? '#ffb02e' : '#ffffff', (1 - p) * 0.9, true);
  }
  // Notlicht des Cockpits blinkt, wird schwächer
  if (t % 1.2 < 0.5) {
    const lx = x - dx * (gap + cut * 0.55),
      ly = y - dy * (gap + cut * 0.55);
    gxRect(snap(lx), snap(ly), 1.5, 1.5, '#ff3b30', 1, true);
    gxGlow(lx, ly, 10, '#ff3b30', 0.6);
  }
}

/** Ganze Game-Over-Szene. age = Sekunden seit dem Erscheinen, beat = Herzschlag 0 … 1. */
function drawOverScene(age, beat) {
  const t = tt,
    { x: cx, y: cy, k } = END_EYE,
    shut = terSmooth(clamp(age / 7, 0, 1)), // Kiefer schließen sich langsam
    open = terSmooth(clamp((age - 0.6) / 1.4, 0, 1)); // Auge geht auf
  gxRect(0, 0, LW, LH, '#020206');
  gxImg(titleImg('titleSky'), 0, 0, { tint: '#c87a80' });
  // Planet mit dem Auge: starrt nach unten auf die Wracks. Lichter selbst, Gruppen skalieren sie nicht
  gxGroup({ x: cx, y: cy, scale: k });
  drawTitlePlanet(0, 0, open * (0.94 + beat * 0.06), Math.sin(t * 0.5) * 0.5 * open, 0.75 * open, t, 0);
  gxEndGroup();
  gxGlow(cx, cy, 78, '#c4301c', 0.22 + beat * 0.25);
  gxGlow(cx, cy + 6, 26, '#ff7a24', open * (0.5 + beat * 0.3));
  // Schwarm wimmelt vor dem Planeten
  for (let j = 0; j < 90; j++) {
    const a = t * (0.2 + hash(j, 3) * 0.4) + hash(j, 9) * TAU,
      r = 60 + hash(j, 13) * 170;
    gxRect(snap(cx + Math.cos(a) * r), snap(cy + 40 + Math.sin(a) * r * 0.4), j % 5 ? 1 : 2, 1, j % 9 ? '#1a070c' : '#8a3a44');
  }
  // Trümmer taumeln herein
  for (let j = 0; j < 9; j++) {
    const art = vistaArt('titleShard' + (2 + (j % 3))),
      p = (t * (0.02 + hash(j, 4) * 0.02) + hash(j, 5)) % 1;
    gxImg(art.img, snap(70 + hash(j, 6) * 330), snap(60 + p * 260), { tint: '#7a5a60', a: Math.min(1, p * 6) });
  }
  // Wracks der Piloten, die mitgeflogen sind
  const sink = Math.min(14, age * 1.4);
  G.players.forEach((_, i) =>
    drawEndWreck(i, i ? 378 : 102, 152 + sink + Math.sin(t * 0.5 + i * 2) * 4, (i ? -0.7 : 0.6) + Math.sin(t * 0.23 + i) * 0.12, 4 + Math.min(4, age * 0.5), t)
  );
  // Glut fällt durch den Schlund
  for (let j = 0; j < 26; j++) {
    const x = hash(j, 1) * LW + Math.sin(t * 0.4 + j) * 10,
      y = (hash(j, 2) * LH + t * (8 + (j % 4) * 5)) % LH;
    gxRect(snap(x), snap(y), 1, 1, j % 3 ? '#6a2430' : '#ff7a3a', 0.9, true);
    if (j % 3 == 0) gxGlow(x + 0.5, y + 0.5, 6, '#ff6a3a', 0.4);
  }
  // Schlund: beide Kiefer rücken herein und zucken im Herzschlag
  const bite = (1 - shut) * 46 - beat * 3,
    topY = snap(-bite),
    botY = snap(LH - END_MAW.bot + bite);
  gxImg(titleImg('endMawTop'), 0, topY);
  gxImg(titleImg('endMawBottom'), 0, botY);
  gxGlow(20, 60, 90, '#c4301c', 0.1 + beat * 0.14);
  gxGlow(460, 60, 90, '#c4301c', 0.1 + beat * 0.14);
  // Speichelfäden hängen vom Oberkiefer, Tropfen lösen sich
  for (let j = 0; j < 9; j++) {
    const x = 34 + j * 52 + hash(j, 31) * 20,
      y = topY + endGum(x, true) + 2,
      p = (t * (0.16 + hash(j, 32) * 0.12) + hash(j, 33)) % 1,
      len = 5 + Math.min(p, 0.6) * 34;
    gxRect(snap(x), snap(y), 0.5, len, '#c6ff8a', 0.45);
    gxRect(snap(x) - 0.5, snap(y + (p < 0.6 ? len : len + ((p - 0.6) / 0.4) ** 2 * 200)), 1.5, 2, '#d8ffb0', p < 0.95 ? 0.8 : 0);
  }
}

/* ---------- Sieg ---------- */

/** Ort der aufgehenden Sonne, Mitte und Größe des toten Planeten. */
const END_DAWN = { sx: 292, sy: 52, px: 222, py: 84, k: 0.72 };
/** Lichtstrahl: schmaler Keil, an der Spitze links hell, nach rechts weich auslaufend. */
const END_RAY = gxCanvas(
  256,
  32,
  g => {
    const gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, 'rgba(255,220,140,0.6)');
    gr.addColorStop(1, 'rgba(255,220,140,0)');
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

/** Besatzungsmitglied j auf dem Deck: kleine Figur im Gegenlicht, springt und reißt die Arme hoch. */
function drawEndCrew(j, x, y, t) {
  const hop = Math.max(0, Math.sin(t * (4 + hash(j, 2) * 2) + j * 1.9)),
    up = Math.sin(t * 3 + j * 2.3) > -0.3, // Arme oben oder in die Hüfte gestemmt
    suit = ['#3a4a5e', '#5e4a30', '#4a3a3a', '#2e4a4a'][j % 4],
    fy = 0;
  gxGroup({ x, y: snap(y - hop * 3.5), scale: 1.5 });
  x = 0;
  gxRect(x - 1.5, fy - 3.5, 1, 3.5, '#0c1016');
  gxRect(x + 0.5, fy - 3.5, 1, 3.5, '#0c1016');
  gxRect(x - 1.5, fy - 7.5, 3, 4, suit);
  gxRect(x + 1, fy - 7.5, 0.5, 4, '#ffd98a'); // Lichtkante zur Sonne hin
  gxRect(x - 1, fy - 10, 2, 2, '#c49a78');
  gxRect(x - 1, fy - 10.5, 2, 1, j % 3 ? '#20262e' : '#c8a03a');
  for (const s of [-1, 1]) gxRect(x + (s < 0 ? -2.5 : 1.5), up ? fy - 11 : fy - 7, 1, up ? 4 : 3, suit);
  gxEndGroup();
}

/** Leuchtrakete Nummer j: steigt mit Funkenschweif vom Deck auf und zerplatzt zu einem Kranz aus Funken. */
function drawEndFlare(j, t) {
  const cycle = 3.4,
    n = Math.floor(t / cycle + j * 0.27),
    p = (t / cycle + j * 0.27 - n) * cycle, // Sekunden seit dem Abschuss
    seed = n * 7 + j,
    left = hash(seed, 1) < 0.5,
    x0 = left ? 20 + hash(seed, 2) * 100 : 360 + hash(seed, 2) * 100,
    x1 = x0 + (hash(seed, 3) - 0.5) * 40,
    y1 = 34 + hash(seed, 4) * 60,
    col = ['#38e8ff', '#ffb02e', '#c6ff5e'][seed % 3];
  if (p < 1) {
    const q = 1 - (1 - p) ** 2,
      x = x0 + (x1 - x0) * q,
      y = 226 + (y1 - 226) * q;
    gxLine(x, y, x - (x1 - x0) * 0.08, y + 16 * (1 - p) + 3, 1, col, 0.7, true);
    gxRect(snap(x), snap(y), 1, 1.5, '#ffffff');
    gxGlow(x, y, 9, col, 0.7);
    return;
  }
  const q = (p - 1) / 1.7;
  if (q > 1) return;
  gxGlow(x1, y1, 34, col, (1 - q) * 0.6);
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * TAU + hash(seed, k),
      r = (1 - (1 - q) ** 3) * (13 + hash(k, seed) * 19);
    gxRect(snap(x1 + Math.cos(a) * r), snap(y1 + Math.sin(a) * r + q * q * 14), k % 4 ? 1 : 1.5, 1, k % 5 ? col : '#ffffff', (1 - q) * (Math.sin(t * 30 + k) > -0.4 ? 1 : 0.3), true);
  }
}

/** Schiff i auf der Ehrenrunde: Ellipse vor und hinter dem Planeten, Größe und Helligkeit nach Tiefe. */
function drawEndLap(i, t, front) {
  const a = t * 0.5 - i * 0.34,
    at = q => [240 + Math.cos(q) * 196, 82 + Math.sin(q) * 42 - Math.cos(q) * 18],
    depth = Math.sin(a); // 1 = vorn, −1 = hinten
  if (depth > 0 != front) return;
  const [x, y] = at(a),
    [nx, ny] = at(a + 0.05),
    dir = Math.atan2(ny - y, nx - x),
    k = 0.66 + depth * 0.3,
    s = titleShip(i, 2),
    paint = shipPaint(i),
    col = paint.acc || (i ? '#ffb02e' : '#38e8ff');
  // Lichtspur entlang der Bahn
  for (let j = 1; j < 26; j++) {
    const [x0, y0] = at(a - j * 0.018 - 0.05),
      [x1, y1] = at(a - (j - 1) * 0.018 - 0.05);
    gxLine(x0, y0, x1, y1, 2 * k * (1 - j / 30), col, 0.6 * (1 - j / 26), true);
  }
  gxGlow(x - Math.cos(dir) * 19 * k, y - Math.sin(dir) * 19 * k, 16 * k, col, 0.8);
  gxGroup({ x, y, px: s.w / 2, py: s.h / 2, rot: dir + Math.PI / 2, scale: k });
  gxImg(s.img, 0, 0, { tint: front ? paint.tint : '#a09090' });
  gxEndGroup();
}

/** Ganze Siegszene. age = Sekunden seit dem Erscheinen. */
function drawWinScene(age) {
  const t = tt,
    D = END_DAWN,
    rise = terSmooth(clamp(age / 5, 0, 1)), // Sonne schiebt sich hinter dem Planeten hervor
    sx = D.sx - (1 - rise) * 26,
    sy = D.sy + (1 - rise) * 16,
    c = TITLE_PLANET.size / 2,
    duo = G.players.length;
  gxRect(0, 0, LW, LH, '#020206');
  gxImg(titleImg('titleSky'), 0, 0, { tint: '#d8b8b0' });
  // Morgenlicht: Schein, langsam kreisende Strahlen, Sonnenscheibe
  gxRadial(sx, sy, 230, [[0, 'rgba(255,200,120,0.45)'], [0.35, 'rgba(255,140,70,0.22)'], [1, 'rgba(120,40,40,0)']], 0.5 + rise * 0.5, true);
  for (let k = 0; k < 11; k++) {
    const ray = gxImg(END_RAY, sx, sy, { w: 300 + (k % 3) * 60, h: 22 + (k % 4) * 12, a: (0.16 + 0.07 * Math.sin(t * 0.7 + k * 2)) * rise, add: true });
    ray.anchor.set(0, 0.5);
    ray.rotation = (k / 11) * TAU + t * 0.04;
  }
  gxImg(titleImg('stSun'), snap(sx - 48), snap(sy - 48), { tint: '#ffd890' });
  gxGlow(sx, sy, 90, '#ffb860', 0.12 + rise * 0.14);
  for (let i = 0; i < duo; i++) drawEndLap(i, t, false);
  // Der tote Planet: Lider geschlossen, Kruste aschgrau, Risse erloschen
  gxGroup({ x: D.px, y: D.py, scale: D.k });
  gxCircle(0, 0, TITLE_PLANET.sw, '#0a0506');
  gxImg(titleImg('endLid0'), -85, -50);
  gxImg(titleImg('endLid1'), -85, -50);
  gxImg(titleImg('endPlanet'), -c, -c);
  gxEndGroup();
  // Gleißender Saum, wo die Sonne hinter dem Rand steht
  const an = Math.atan2(sy - D.py, sx - D.px),
    R0 = TITLE_PLANET.r * D.k;
  for (let j = -30; j <= 30; j++) {
    const q = 1 - Math.abs(j) / 31;
    gxRect(snap(D.px + Math.cos(an + j * 0.026) * R0), snap(D.py + Math.sin(an + j * 0.026) * R0), 1 + q, 1 + q, '#fff4c8', q * rise, true);
  }
  gxGlow(D.px + Math.cos(an) * R0, D.py + Math.sin(an) * R0, 46, '#ffd890', 0.35 * rise);
  // Frachter kehren zurück
  const fx = snap(500 - ((t * 5) % 620)),
    fr = vistaArt('stFreighter');
  gxImg(fr.img, fx, 104, { w: fr.w * 0.3, h: fr.h * 0.3, flip: true, tint: '#a89890' });
  gxGlow(fx + fr.w * 0.3, 104 + fr.h * 0.17, 9, '#ff9a3a', 0.7);
  for (let j = 0; j < 3; j++) drawEndFlare(j, t);
  for (let i = 0; i < duo; i++) drawEndLap(i, t, true);

  // Landedeck davor mit jubelnder Besatzung und blinkenden Mastlichtern
  const dy = LH - END_DECK.h + 14;
  gxImg(titleImg('endDeck'), 0, dy);
  for (let j = 0; j < 15; j++) {
    const left = j < 8,
      x = snap(left ? 42 + j * 11.6 + hash(j, 6) * 5 : 346 + (j - 8) * 15 + hash(j, 6) * 6);
    if (x > 368 && x < 412) continue; // dort stehen Kisten
    drawEndCrew(j, x, dy + END_DECK.y, t);
  }
  for (const [mx, my, ph] of [[22, 2, 0], [452, 0, 0.6], [118, 24, 1.1]]) {
    if ((t + ph) % 1.7 > 0.6) continue;
    gxRect(mx - 1, dy + my - 1, 2, 2, '#ff3b30', 1, true);
    gxGlow(mx, dy + my, 12, '#ff3b30', 0.6);
  }
  // Goldener Staub im Gegenlicht
  for (let j = 0; j < 40; j++) {
    const x = (hash(j, 41) * LW + t * (3 + hash(j, 42) * 6)) % LW,
      y = 20 + hash(j, 43) * 270 + Math.sin(t * 0.6 + j) * 8;
    gxRect(snap(x), snap(y), 0.5 + (j % 3 == 0 ? 0.5 : 0), 0.5 + (j % 3 == 0 ? 0.5 : 0), '#ffd98a', 0.35 + 0.45 * Math.sin(t * 1.3 + j) ** 2, true);
  }
}
