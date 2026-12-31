/* Biostorm · Grafik für Intro und Titelbild (seit v0.6.51, Präfix title/TITLE_).
   Nur Bilder, keine Logik; gezeichnet und bewegt werden sie in js/titlescene.js (Titel) und js/intro.js (Intro).
   - Titel: Sternennebel, befallener Planet mit aufgerissenem Auge, Trümmer, Leitstand mit Konsole und Fenster
   - Klick-Bildschirm: Labor mit Brutzylinder, darin das schlafende Wesen
   - Entwickler-Intro: Werkbank, Brotlaib und Controller
   Alle Bilder hängen sich in VISTA_MAKE ein (js/vistaart.js) und kommen damit wie die großen Kulissen aus
   Dateien (assets/title/, Abschnitt vistas in assets/manifest.js); fehlt eine, erzeugt vistaArt() sie hier.
   Maße in Spielpixeln (Bild 480 × 320), gezeichnet wird in doppelter Dichte. */

/** Farbrampen der Titelbilder: Nebel in Blutrot und Giftgrün, Planetenkruste, rohes Fleisch, Krankgrün, Geschützmetall. */
const TITLE_RAMP = {
  nebula: ['#020206', '#05050d', '#0b0914', '#170d1e', '#2b1226', '#4a182c', '#742636', '#a8443c'],
  mist: ['#020206', '#04070c', '#071013', '#0b1d1b', '#123024', '#1f4a2e', '#3a6e3a'],
  crust: ['#030206', '#0a060c', '#180c14', '#2e151d', '#4e2328', '#7c3c36', '#b86a4e', '#f2b482'],
  gore: ['#0a0205', '#22060f', '#480d1d', '#7a1a30', '#b0364c', '#ec7c84'],
  sick: ['#030806', '#0a1c13', '#163621', '#2d5a2c', '#5f963a', '#c2ec70'],
  gun: ['#040508', '#0a0d13', '#121821', '#1d2632', '#2e3b4b', '#4a5c70'],
  wood: ['#080504', '#160d09', '#2a1810', '#43281a', '#644026', '#8f6238']
};

/* ---------- Werkzeuge ---------- */

/**
 * Bild aus w × h Spielpixeln, Pixel für Pixel in doppelter Dichte, mit geordnetem Dithering.
 * fn(x, y) in Spielpixeln (halbe Schritte) → null | { m: Rampe, v: Stufe (Kommazahl) } | { c: Farbe }, dazu a = Deckkraft.
 * Anders als mkSpr ohne Höhen und Schatten: für Himmel und Planet, die ihr Licht selbst rechnen.
 */
function titlePix(w, h, fn) {
  const W = w * PXS,
    H = h * PXS,
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  c._res = PXS;
  const g = c.getContext('2d'),
    id = g.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const r = fn((x + 0.5) / PXS, (y + 0.5) / PXS, x, y);
      if (!r) continue;
      const col = rgbOf(r.c || r.m[clamp(Math.round(r.v + BAY[(y & 3) * 4 + (x & 3)]), 0, r.m.length - 1)]),
        o = (y * W + x) * 4;
      id.data[o] = col[0];
      id.data[o + 1] = col[1];
      id.data[o + 2] = col[2];
      id.data[o + 3] = r.a == null ? 255 : r.a;
    }
  g.putImageData(id, 0, 0);
  return { img: c, sh: c, w, h };
}
/** Wolkiges Rauschen aus mehreren Lagen (0 … 1). */
function titleFbm(x, y, oct = 4) {
  let sum = 0,
    amp = 0.5,
    all = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vnoise(x, y);
    all += amp;
    x = x * 2.03 + 17.3;
    y = y * 2.03 + 9.1;
    amp /= 2;
  }
  return sum / all;
}
/** Zellmuster (Risse zwischen Schollen): [Abstand zur nächsten Zelle, Abstand zum Rand, Zellnummer 0 … 1]. */
function titleCell(x, y) {
  let a = 9,
    b = 9,
    id = 0;
  const xi = Math.floor(x),
    yi = Math.floor(y);
  for (let j = -1; j < 2; j++)
    for (let i = -1; i < 2; i++) {
      const cx = xi + i,
        cy = yi + j,
        d = Math.hypot(cx + hash(cx, cy) - x, cy + hash(cx + 57, cy + 13) - y);
      if (d < a) {
        b = a;
        a = d;
        id = hash(cx + 5, cy + 91);
      } else if (d < b) b = d;
    }
  return [a, b - a, id];
}
/** Kasten von (x0, y0) bis (x1, y1) mit Fase der Breite e: liefert die Höhe hh (0 außerhalb). */
const titleBox = (x, y, x0, y0, x1, y1, hh, e = 2) => {
  const d = Math.min(x - x0, x1 - x, y - y0, y1 - y);
  return d <= 0 ? 0 : Math.min(1, d / e) * hh;
};
/** Waagerechtes oder senkrechtes Rohr: Abstand q von der Mittellinie, Radius r. */
const titleTube = (q, r, hh) => (Math.abs(q) < r ? Math.sqrt(1 - (q / r) ** 2) * hh : 0);
/** Schraube um (cx, cy) mit Radius r und Schlitz, oder null. */
function titleBolt(x, y, cx, cy, r = 1.8, m = TITLE_RAMP.gun) {
  const d = Math.hypot(x - cx, y - cy);
  if (d > r) return null;
  return Pt(9 + Math.sqrt(1 - (d / r) ** 2) * 2.2, m, { t: Math.abs(x - cx + (y - cy) * 0.6) < 0.35 ? -2 : 1 });
}
/**
 * Ranken des Schwarms: Liste { p: Punkte, w: Breite, m: Rampe }. Der Umfang jeder Ranke wird vorgemerkt,
 * damit weit entfernte Pixel nicht rechnen müssen. Liefert eine Funktion (x, y) → Formteil oder null.
 */
function titleVines(list) {
  const V = list.map(v => {
    const xs = v.p.map(p => p[0]),
      ys = v.p.map(p => p[1]);
    return { ...v, x0: Math.min(...xs) - v.w, x1: Math.max(...xs) + v.w, y0: Math.min(...ys) - v.w, y1: Math.max(...ys) + v.w };
  });
  return (x, y, base = 8) => {
    let best = null;
    V.forEach((v, n) => {
      if (x < v.x0 || x > v.x1 || y < v.y0 || y > v.y1) return;
      const l = sprLimb(x, y, v.p, v.w, v.w * 1.5, v.taper ?? 0.25);
      if (!l || (best && best.h > base + l.h)) return;
      // Geringelte Haut, dazwischen vereinzelt glimmende Pusteln
      const wob = vnoise(x * 0.22 + n * 5, y * 0.22),
        ring = Math.sin(l.t * v.p.length * 5 + wob * 5 + n) > 0.62,
        vein = Math.abs(vnoise(x * 0.3 + 40, y * 0.3 + n * 7) - 0.5) < 0.05,
        pus = l.h > v.w * 1.1 && vnoise(x * 0.35 + n * 9, y * 0.35) > 0.88;
      best = pus ? Pt(base + l.h + 1, TITLE_RAMP.sick, { t: 1 }) : Pt(base + l.h - (ring ? 0.7 : 0) + wob * 1.5, v.m || TITLE_RAMP.gore, { t: (ring ? -1.9 : -1.1) + (vein ? 1.3 : 0) + (wob - 0.5) * 1.2 });
    });
    return best;
  };
}
/** Punkte einer geschwungenen Linie durch die Stützpunkte (Catmull-Rom), n Schritte je Abschnitt. */
function titleCurve(pts, n = 6) {
  const out = [],
    P = i => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const t = k / n,
        [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      out.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)));
    }
  out.push(pts[pts.length - 1]);
  return out;
}

/* ---------- Titel: Himmel ---------- */

/** Sternennebel: blutrote Schwaden, dunkle Staubbänder, giftgrüner Dunst unten rechts, Sterne. */
function titleSkyArt() {
  return titlePix(480, 320, (x, y, px, py) => {
    const wx = titleFbm(x * 0.008 + 3, y * 0.008 + 1) * 3, // Verzerrung, damit die Schwaden ziehen
      wy = titleFbm(x * 0.008 + 40, y * 0.008 + 7) * 3,
      n = titleFbm(x * 0.012 + wx, y * 0.018 + wy, 5),
      band = 1 - Math.abs((y - 60 - (x - 240) * -0.32) / 190), // helles Band schräg durchs Bild
      dust = titleFbm(x * 0.02 + wy + 80, y * 0.03 + wx, 4),
      red = (n * 1.9 - 0.42) * Math.max(0.12, band) * 8.5 - Math.max(0, dust - 0.52) * 15,
      green = (titleFbm(x * 0.011 + wy + 200, y * 0.015 + wx + 30, 5) - 0.42) * 15 * clamp((x + y * 1.2 - 420) / 260, 0, 1);
    // Sterne: selten, heller in den Lücken des Staubs; wenige mit Strahlenkreuz
    const s = hash(px * 3 + 1, py * 7 + 5);
    if (s > 0.9986 && dust < 0.6) return { c: s > 0.9997 ? '#ffffff' : s > 0.9992 ? '#b9c8e8' : '#66708c' };
    const cx = Math.floor(px / 60),
      cy = Math.floor(py / 60);
    if (hash(cx + 7, cy + 3) > 0.86) {
      const dx = Math.abs(px - cx * 60 - 10 - Math.floor(hash(cx, cy) * 40)),
        dy = Math.abs(py - cy * 60 - 10 - Math.floor(hash(cy, cx) * 40));
      if ((dx == 0 && dy < 5) || (dy == 0 && dx < 5)) return { c: dx + dy == 0 ? '#ffffff' : dx + dy < 2 ? '#c8d4f0' : '#4a5270' };
    }
    return green > red ? { m: TITLE_RAMP.mist, v: Math.max(0.3, green) } : { m: TITLE_RAMP.nebula, v: Math.max(0.3, red) };
  });
}

/* ---------- Titel: Planet mit Auge ---------- */

/**
 * Maße des Planeten: Bildgröße, Radius, Neigung des Risses, halbe Breite und Höhe der Öffnung.
 * js/titlescene.js legt danach Augapfel, Iris und Lider unter die Kruste.
 */
const TITLE_PLANET = { size: 220, r: 100, tilt: -0.2, sw: 72, sh: 34 };
/** Lage (x, y) relativ zur Planetenmitte im gedrehten System des Risses: a längs, b quer. */
const titleSlitAt = (x, y) => rot(x, y, TITLE_PLANET.tilt);
/** Halbe Höhe der Öffnung an der Stelle a, ausgefranst durch Rauschen. */
const titleSlit = (a, rough = 5) => {
  const q = 1 - (Math.abs(a) / TITLE_PLANET.sw) ** 2;
  return q <= 0 ? 0 : TITLE_PLANET.sh * q ** 0.75 + (vnoise(a * 0.22 + 50, 3) - 0.5) * rough * Math.min(1, q * 3);
};

/** Befallener Planet: Schollen mit glühenden Rissen, Lichtsichel von rechts oben, Fleischwulst um den Riss. */
function titlePlanetArt() {
  const P = TITLE_PLANET,
    c = P.size / 2;
  return titlePix(P.size, P.size, (px, py) => {
    const x = px - c,
      y = py - c,
      r = Math.hypot(x, y),
      an = Math.atan2(y, x),
      [a, b] = titleSlitAt(x, y),
      half = titleSlit(a),
      gap = Math.abs(b) - half, // Abstand zur Öffnung (innen negativ)
      smooth = Math.abs(b) - titleSlit(a, 0); // dasselbe ohne Fransen, sonst zacken die Falten
    if (half > 0 && gap < 0) return null; // Loch: darunter liegt das Auge
    const edge = P.r + (vnoise(an * 9 + 30, 4) - 0.5) * 3; // leicht unruhiger Horizont
    if (r > edge) {
      // Dunst über dem Horizont, nur auf der Lichtseite, dazu Dornen des Befalls
      const lit = clamp((x - y) / r, 0, 1.3),
        air = 1 - (r - edge) / 7;
      if (air > 0 && lit > 0.35 && air * lit > 0.45 + BAY[((py * 2) & 3) * 4 + ((px * 2) & 3)] * 0.5) return { c: air > 0.7 ? '#e07a58' : '#7a2c34', a: Math.round(200 * air) };
      return null;
    }
    // Kugelnormale und Licht von rechts oben
    const nx = x / P.r,
      ny = y / P.r,
      nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)),
      bend = 1 / (0.45 + nz), // Muster rückt zum Rand hin zusammen
      tx = nx * bend * 7,
      ty = ny * bend * 7,
      day = nx * 0.66 - ny * 0.62 + nz * 0.12, // -1 … 1
      [cd, ce] = titleCell(tx * 0.9 + 20 + titleFbm(tx, ty) * 0.9, ty * 0.9 + 20),
      rough = titleFbm(tx * 1.6 + 9, ty * 1.6 + 4, 5),
      rim = half > 0 || Math.abs(a) < P.sw + 14 ? Math.max(0, 1 - Math.hypot(Math.max(0, Math.abs(a) - P.sw), Math.max(0, gap)) / 17) : 0;
    let v = 1.1 + Math.max(0, day) * 5.6 + (rough - 0.5) * 3.6 - (cd > 0.55 ? 0.5 : 0);
    // Fleischwulst um den Riss: Falten längs der Kante, oben Schatten, unten Glanz vom Auge
    if (rim > 0.04 + (rough - 0.5) * 0.35) {
      const fold = Math.sin(smooth * 0.85 + Math.sin(a * 0.07) * 1.6 + rough * 6),
        ridge = Math.sin(a * 0.42 + rough * 7) > 0.72, // senkrechte Kerben wie gespannte Haut
        wet = fold > 0.86 && rim > 0.35;
      return { m: TITLE_RAMP.gore, v: 1.1 + rim * 1.7 + fold * 0.8 + day * 1.3 - (ridge ? 1 : 0) + (wet ? 1.6 : 0) - (gap < 1.2 ? 1.4 : 0) };
    }
    // Befall: grünliche Kolonien mit hellen Kernen, vor allem nahe am Riss und unten
    const rot2 = titleFbm(tx * 0.8 + 70, ty * 0.8 + 11, 4) + (ny > 0 ? 0.05 : 0);
    if (rot2 > 0.62) {
      const core = vnoise(px * 0.5 + 4, py * 0.5) > 0.86;
      return core ? { m: TITLE_RAMP.sick, v: 4 + day } : { m: TITLE_RAMP.sick, v: 1.2 + (rot2 - 0.62) * 9 + Math.max(0, day) * 2.6 + (rough - 0.5) * 2 };
    }
    // Risse zwischen den Schollen glühen auf der Nachtseite
    if (ce < 0.055) {
      const hot = clamp(1.25 - r / P.r, 0, 1) + clamp(-day, 0, 0.6);
      return ce < 0.022 && hot > 0.5 ? { m: RAMP.fire, v: 0.8 + hot * 2.2 } : { m: TITLE_RAMP.gore, v: 0.8 + hot * 1.7 };
    }
    if (ce < 0.1) v += 0.8; // helle Schollenkante
    // Krater
    const k = titleCell(tx * 2.1 + 60, ty * 2.1 + 3);
    if (k[2] > 0.72 && k[0] < 0.3) v += k[0] > 0.23 ? 1.2 : -1.2;
    return { m: TITLE_RAMP.crust, v };
  });
}
/** Augapfel unter der Kruste: gewölbt, vergilbt, von Adern durchzogen, oben im Schatten des Lids. */
function titleBallArt() {
  return titlePix(168, 104, (px, py) => {
    const x = (px - 84) / 84,
      y = (py - 52) / 52,
      r = Math.hypot(x, y);
    if (r > 1) return null;
    const an = Math.atan2(y, x),
      wob = titleFbm(px * 0.06 + 8, py * 0.06, 3),
      vein = Math.abs(vnoise(an * 8 + 40 + wob * 2.5, r * 4) - 0.5) < 0.035 + 0.07 * r * r,
      lum = 4.6 - r * r * 3.1 - Math.max(0, -y) * 1.6 + (wob - 0.5) * 1.4;
    return vein ? { m: TITLE_RAMP.gore, v: lum - 0.6 } : { m: RAMP.bone, v: lum };
  });
}
/** Iris wie im Logo: glühende Strahlen, Schlitzpupille, dunkler Rand, Glanzpunkt. */
function titleIrisArt() {
  return titlePix(58, 58, (px, py) => {
    const x = (px - 29) / 28,
      y = (py - 29) / 28,
      r = Math.hypot(x, y),
      an = Math.atan2(y, x);
    if (r > 1) return null;
    if (Math.hypot(x + 0.38, y + 0.42) < 0.1) return { c: '#fff6da' };
    const slit = 0.17 * Math.sqrt(Math.max(0, 1 - (y / 0.84) ** 2));
    if (Math.abs(x) < slit) return { c: '#050104' };
    const ray = vnoise(an * 14 + 60, r * 3.4);
    if (r > 0.88) return { m: TITLE_RAMP.gore, v: 1.4 - (r - 0.88) * 12 };
    return { m: r < 0.52 + ray * 0.2 ? RAMP.fire : RAMP.red, v: (r < 0.5 ? 3.4 : 2.7) + (ray - 0.5) * 3.4 - Math.max(0, -y) * 0.9 };
  });
}
/** Lid (dir -1 oben, 1 unten) als halbe Mandel, schon in der Neigung des Risses gezeichnet. */
function titleLidArt(dir) {
  const w = 170,
    h = 100;
  return titlePix(w, h, (px, py) => {
    const [a, b] = titleSlitAt(px - w / 2, py - h / 2),
      q = b * dir; // Abstand von der Lidkante
    if (q < 0 || Math.abs(a) > TITLE_PLANET.sw + 3 || q > titleSlit(a) + 4) return null;
    const n = titleFbm(px * 0.07, py * 0.07 + dir * 9, 4),
      fold = Math.sin(q * 0.75 + n * 5),
      vein = Math.abs(vnoise(a * 0.09 + 9, q * 0.12 + dir) - 0.5) < 0.035;
    if (q < 2.4) return { m: TITLE_RAMP.gore, v: q < 1 ? 4.4 : 3 };
    return { m: TITLE_RAMP.gore, v: 1.9 + fold * 0.7 + (n - 0.5) * 2 - q * 0.02 + (vein ? 1.1 : 0) };
  });
}
/** Gesteinsbrocken der geborstenen Kruste (Nummer n), Bruchkante glüht noch. */
function titleShardArt(n) {
  const s = [46, 34, 26, 18, 12][n];
  return mkSpr(s, Math.round(s * 0.8), (u, v) => {
    const an = Math.atan2(v, u),
      r = Math.hypot(u, v),
      e = 0.62 + 0.36 * vnoise(an * 1.7 + n * 13 + 6, n * 5);
    if (r > e) return null;
    const rough = titleFbm(u * 4 + n * 9, v * 4, 4),
      hot = Math.abs(vnoise(u * 3 + n * 4, v * 3 + 8) - 0.5) < 0.03 && r < e - 0.14;
    if (hot) return { h: 3, c: hash(u * 40, v * 40) > 0.4 ? '#c4401c' : '#7a1a1a' };
    return Pt((1 - (r / e) ** 2) * s * 0.28 + rough * s * 0.16, TITLE_RAMP.crust, { t: -0.6 });
  });
}

/* ---------- Titel: Leitstand mit Konsole und Fenster ---------- */

/**
 * Aufteilung des Leitstands (Spielpixel). screen = Bildschirm der Konsole (Menü), win = Fensteröffnung,
 * file = Monitor der Pilotenakte. Lampen: [x, y, Farbe, Takt], gezeichnet in js/titlescene.js.
 */
const TITLE_WALL = {
  screen: { x0: 16, y0: 78, x1: 221, y1: 299 },
  win: { x0: 236, y0: 9, x1: 471, y1: 299 },
  file: { x: 292, y: 218, w: 172, h: 74 },
  lamps: [[229, 96, '#ff3b30', 1.1], [229, 106, '#ffb02e', 0], [229, 116, '#c6ff5e', 0.4], [8, 120, '#ff3b30', 0.7], [8, 208, '#c6ff5e', 0.3], [229, 262, '#38e8ff', 0.5]]
};
/** Ranken, die in den Leitstand eingedrungen sind: aus der Ecke unten rechts, von oben und um die Konsole. */
const TITLE_VINES = [
  { w: 9, p: titleCurve([[486, 330], [470, 290], [478, 240], [466, 196], [474, 160], [468, 130]]) },
  { w: 6, p: titleCurve([[486, 262], [462, 250], [470, 222], [452, 204], [456, 190]]) },
  { w: 7, p: titleCurve([[486, -6], [452, 6], [428, 2], [404, 14], [384, 8], [370, 20]]) },
  { w: 4.5, p: titleCurve([[486, 20], [466, 24], [462, 48], [470, 66], [460, 82]]) },
  { w: 7, p: titleCurve([[262, 330], [244, 304], [250, 276], [234, 250], [238, 222], [228, 200], [232, 182]]) },
  { w: 4, p: titleCurve([[300, 326], [278, 306], [262, 312], [246, 300], [226, 306], [206, 302]]) },
  { w: 5, p: titleCurve([[-6, 316], [10, 300], [6, 270], [13, 248], [6, 226], [10, 212]]) },
  { w: 3, p: titleCurve([[-4, 286], [14, 292], [30, 303], [52, 300], [70, 305]]) }
];
/** Leitstand: Konsole links, Fensterrahmen, Querbalken unten, Rohre, Kabel, Ranken. Der Bildschirm ist fast schwarz. */
function titleWallArt() {
  const W = TITLE_WALL,
    S = W.screen,
    F = W.win,
    vines = titleVines(TITLE_VINES),
    // Kabel hängen lose von der Decke ins Fenster und an der Konsole herab
    cables = [
      [[330, -4], [336, 14], [352, 22], [372, 16], [380, -4]],
      [[344, -4], [354, 16], [376, 28], [398, 18], [404, -4]],
      [[252, -4], [246, 20], [250, 44], [242, 66], [236, 84]]
    ].map(p => titleCurve(p)),
    bolts = [];
  for (let y = 88; y < 296; y += 26) bolts.push([12, y], [225, y + 7]);
  for (let x = 24; x < 480; x += 38) bolts.push([x, 314]);
  for (let x = 262; x < 480; x += 42) bolts.push([x, 4]);
  return mkSpr(480, 320, (u, v) => {
    const x = (u + 1) * 240,
      y = (v + 1) * 160,
      parts = [vines(x, y)];
    for (const c of cables) {
      const l = sprLimb(x, y, c, 1.3, 3, 1);
      if (l) parts.push(Pt(6 + l.h, TITLE_RAMP.gun, { t: Math.sin(l.t * 60) > 0.7 ? 1 : -0.6 }));
    }
    // Fensteröffnung mit abgeschrägten Ecken bleibt leer (nur Ranken und Kabel ragen hinein)
    const cut = 16,
      inWin = x > F.x0 && x < F.x1 && y > F.y0 && y < F.y1 && x - F.x0 + (y - F.y0) > cut && F.x1 - x + (y - F.y0) > cut && x - F.x0 + (F.y1 - y) > cut && F.x1 - x + (F.y1 - y) > cut;
    if (inWin) return Un(...parts);
    // Bildschirm der Konsole: dunkles Glas mit Rasterzeilen, Schein zur Mitte, abgerundete Ecken
    const sx = Math.min(x - S.x0, S.x1 - x),
      sy = Math.min(y - S.y0, S.y1 - y);
    if (sx > 0 && sy > 0 && sx + sy > 6) {
      const vine = parts[0],
        line = Math.floor(y * 2) % 4 < 2,
        grid = Math.floor(x * 2) % 24 == 0 || Math.floor(y * 2) % 24 == 0;
      if (vine) return vine;
      return { h: 1, c: sx < 2 || sy < 2 ? '#010203' : grid ? '#0a1512' : line ? '#050a0b' : '#04070a' };
    }
    // Rahmen: äußere Platte, Bildschirmfassung, Fensterfassung
    const seam = x < 236 ? Math.abs(((x + (Math.floor(y / 27) % 2) * 34) % 68) - 34) < 0.6 || y % 27 < 1 : Math.abs((x % 58) - 29) < 0.6 && (y > 303 || y < 8),
      grime = titleFbm(x * 0.05, y * 0.09, 4);
    let h = seam ? 1.5 : 3 + grime * 1.2,
      m = TITLE_RAMP.gun,
      t = (grime - 0.5) * 2.2 - 0.3;
    // Fassung des Bildschirms: erhabener Ring mit Warnstreifen in den Ecken
    const ring = Math.min(x - S.x0 + 6, S.x1 + 6 - x, y - S.y0 + 6, S.y1 + 6 - y);
    if (ring > 0) {
      h = 4 + Math.min(1, ring / 1.6) * 3 - (ring > 4 ? (ring - 4) * 1.5 : 0);
      t = 0.4;
      const corner = (x < S.x0 + 26 || x > S.x1 - 26) && (y < S.y0 || y > S.y1);
      if (corner && ring > 1.5) {
        m = RAMP.hazard;
        t = Math.floor((x + y) / 4) % 2 ? -3.4 : -1;
      }
    }
    // Fassung des Fensters: doppelte Kante
    const fr = Math.max(F.x0 - x, x - F.x1, F.y0 - y, y - F.y1, (cut - (x - F.x0 + y - F.y0)) * 0.7, (cut - (F.x1 - x + y - F.y0)) * 0.7, (cut - (x - F.x0 + F.y1 - y)) * 0.7, (cut - (F.x1 - x + F.y1 - y)) * 0.7);
    if (fr >= 0 && fr < 5) {
      h = fr < 1.5 ? 2 + fr * 3 : fr < 3.4 ? 6.5 : 4;
      t = fr < 3.4 ? 0.6 : -1;
      m = TITLE_RAMP.gun;
    }
    // Querbalken unten mit Lüftungsschlitzen
    if (y > 306 && x < 236 && x > 120 && Math.floor(x / 5) % 2 && y < 317 && y > 309) {
      h = 1;
      t = -3;
    }
    parts.push(Pt(h, m, { t }));
    // Rohre: links außen senkrecht, oben über der Konsole zwei waagerechte
    const flange = (q, k) => (Math.abs(((q + k) % 46) - 23) < 2.4 ? 1.2 : 0);
    const p1 = titleTube(x - 4, 3.2 + flange(y, 0), 5 + flange(y, 0)),
      p2 = x < 240 ? titleTube(y - 6, 3.6 + flange(x, 9), 6 + flange(x, 9)) : 0,
      p3 = x < 240 ? titleTube(y - 16, 2.4 + flange(x, 30), 4.4 + flange(x, 30)) : 0;
    if (p1) parts.push(Pt(4 + p1, RAMP.rust, { t: -1.2 + (grime - 0.5) * 2 }));
    if (p2) parts.push(Pt(4 + p2, TITLE_RAMP.gun, { t: 0.6 }));
    if (p3) parts.push(Pt(4 + p3, RAMP.rust, { t: -1 + (grime - 0.5) * 2 }));
    for (const [bx, by] of bolts) parts.push(titleBolt(x, y, bx, by, 1.6));
    // Lampenfassungen
    for (const [bx, by] of W.lamps) if (Math.hypot(x - bx, y - by) < 2.8) parts.push(Pt(Math.hypot(x - bx, y - by) < 1.6 ? 9 : 11, TITLE_RAMP.gun, { t: Math.hypot(x - bx, y - by) < 1.6 ? -3 : 1 }));
    return Un(...parts);
  }, null);
}
/** Monitor der Pilotenakte: hängt an zwei Armen vor dem Fenster. */
function titleFileArt() {
  const { w, h } = TITLE_WALL.file,
    top = 0,
    vines = titleVines([
      { w: 4.5, p: titleCurve([[w + 4, h + 12], [w - 6, h - 6], [w - 2, h - 26], [w - 10, h - 42], [w - 4, h - 58]]) },
      { w: 3, p: titleCurve([[w + 4, h + 2], [w - 20, h + 3], [w - 40, h - 3], [w - 62, h + 2], [w - 80, h - 2]]) }
    ]);
  return mkSpr(w, h + 14, (u, v) => {
    const x = ((u + 1) * w) / 2,
      y = ((v + 1) * (h + 14)) / 2,
      vine = vines(x, y, 9),
      cut = Math.min(x, w - x) + Math.min(y - top, h - y); // Ecken abgeschrägt
    if (y < h && cut > 5) {
      const d = Math.min(x, w - x, y - top, h - y);
      if (d > 5) return vine || { h: 1, c: Math.floor(y * 2) % 4 < 2 ? '#060b0d' : '#04080a' };
      const haz = x < 34 && y < 5 && d > 1;
      return Un(vine, titleBolt(x, y, 8, h - 2.6, 1.3), titleBolt(x, y, w - 8, 2.6, 1.3), Pt(3 + Math.min(d, 1.6) * 1.8 - (d > 3.8 ? 2 : 0), haz ? RAMP.hazard : TITLE_RAMP.gun, { t: haz ? (Math.floor((x + y) / 4) % 2 ? -3.4 : -1) : 0.4 }));
    }
    const arm = y >= h - 1 ? Math.max(titleBox(x, y, 26, h - 2, 36, h + 16, 5), titleBox(x, y, w - 36, h - 2, w - 26, h + 16, 5)) : 0;
    return Un(vine, Pt(arm, TITLE_RAMP.gun));
  });
}

/* ---------- Klick-Bildschirm: Labor mit Brutzylinder ---------- */

/** Lage des Zylinders (Mitte, Glas von y0 bis y1, halbe Breite) und der Monitore im Labor. */
const TITLE_TANK = { x: 240, y0: 62, y1: 206, rx: 47 };
const TITLE_LAB_SCREENS = [
  { x: 68, y: 92, w: 62, h: 40 },
  { x: 350, y: 92, w: 62, h: 40 },
  { x: 86, y: 146, w: 38, h: 26 },
  { x: 356, y: 146, w: 38, h: 26 }
];
/** Labor: Wand mit Spanten, Rohre, Monitore, Gitterboden, Kappe und Sockel des Zylinders, Ranken. */
function titleLabArt() {
  const T = TITLE_TANK,
    // Schläuche von der Decke und aus dem Boden in den Zylinder, links und rechts gespiegelt
    hoses = [
      [[196, 44], [170, 34], [150, 52], [146, 84], [143, 106], [133, 112]],
      [[200, 50], [178, 58], [168, 88], [160, 138], [150, 158], [127, 160]],
      [[196, 222], [172, 214], [160, 228], [130, 222], [96, 236]],
      [[204, 230], [180, 236], [150, 232], [120, 246], [60, 244]]
    ].map(p => titleCurve(p)),
    vines = titleVines([
      { w: 8, p: titleCurve([[186, 236], [150, 214], [128, 218], [100, 200], [70, 206], [44, 184], [36, 150]]) },
      { w: 7, p: titleCurve([[296, 236], [330, 216], [352, 222], [384, 200], [410, 204], [440, 176], [446, 130], [436, 100]]) },
      { w: 5, p: titleCurve([[290, 226], [316, 196], [310, 168], [326, 150], [318, 126]]) },
      { w: 4.5, p: titleCurve([[190, 226], [168, 200], [174, 176], [160, 158]]) },
      { w: 9, p: titleCurve([[-8, 60], [20, 44], [30, 16], [60, -6]]) },
      { w: 9, p: titleCurve([[488, 70], [462, 50], [448, 20], [410, -6]]) },
      { w: 4, p: titleCurve([[200, 240], [170, 252], [140, 250], [110, 266], [70, 262]]) },
      { w: 4, p: titleCurve([[284, 240], [320, 254], [350, 250], [390, 270], [430, 262]]) }
    ]);
  return mkSpr(480, 320, (u, v) => {
    const x = (u + 1) * 240,
      y = (v + 1) * 160,
      mx = Math.abs(x - 240), // Labor ist symmetrisch
      far = clamp(1.25 - mx / 190, 0, 1), // zur Mitte hin vom Zylinder beleuchtet
      dim = far * 2.4 - 2.3, // Tonversatz: außen versinkt alles im Dunkel
      grime = titleFbm(x * 0.05, y * 0.07, 4),
      parts = [];
    const vine = vines(x, y, 9);
    if (vine) {
      vine.t = (vine.t || 0) + dim * 0.5;
      parts.push(vine);
    }
    const floorY = 226;
    if (y < floorY) {
      // Rückwand: Kassetten zwischen Spanten, die sich zur Mitte neigen
      const rib = Math.abs(((mx + y * 0.12 + 8) % 54) - 27),
        row = Math.abs((y % 44) - 22);
      let h = 2 + grime,
        t = (grime - 0.5) * 2.4;
      if (rib < 4.5) {
        h = 4 + Math.sqrt(1 - (rib / 4.5) ** 2) * 3;
        t += 0.3;
      } else if (row > 20.8) {
        h = 1;
        t = -1.5;
      } else if (rib < 6 || row > 19.6) h = 3.4;
      parts.push(Pt(h, TITLE_RAMP.gun, { t: t + dim + 0.5 }));
      // Dicke Rohre oben und eins über den Monitoren
      for (const [py, r] of [[12, 6], [26, 4], [34, 2.4]]) {
        const fl = Math.abs(((mx + py * 3) % 62) - 31) < 3 ? 1.4 : 0,
          p = titleTube(y - py, r + fl, r * 1.3 + fl);
        if (p) parts.push(Pt(5 + p, py == 26 ? RAMP.rust : TITLE_RAMP.gun, { t: dim * 0.7 + (grime - 0.5) * 2 - (py == 26 ? 1.3 : 0) }));
      }
    } else {
      // Gitterboden: Fugen laufen auf den Zylinder zu, nach vorn werden die Platten größer
      const z = 60 / (y - floorY + 16), // 1 / Entfernung
        gx = (mx * z) / 9,
        gy = z * 9,
        joint = Math.abs((gx % 1) - 0.5) > 0.44 || Math.abs((gy % 1) - 0.5) > 0.42,
        hole = !joint && (Math.floor(gx * 6) + Math.floor(gy * 5)) % 2;
      parts.push(Pt(joint ? 3 : hole ? 1 : 2.2, TITLE_RAMP.gun, { t: (joint ? 0.9 : hole ? -1.6 : -0.3) + dim + (grime - 0.5) - (y - floorY) * 0.012 }));
      if (y < floorY + 4) parts.push(Pt(4, RAMP.hazard, { t: (Math.floor((x + y) / 6) % 2 ? -3.6 : -1.4) + dim * 0.6 }));
    }
    // Monitore: Gehäuse und dunkles Glas
    for (const s of TITLE_LAB_SCREENS) {
      const h = titleBox(x, y, s.x - 5, s.y - 5, s.x + s.w + 5, s.y + s.h + 7, 9, 2.5);
      if (!h) continue;
      if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return { h: 5, c: Math.floor(y * 2) % 4 < 2 ? '#04100d' : '#030a0a' };
      parts.push(Pt(h, TITLE_RAMP.gun, { t: 0.3 + dim * 0.4 }));
      if (y > s.y + s.h + 2 && y < s.y + s.h + 4 && x > s.x + 4 && x < s.x + 16) return { h: 9, c: Math.floor(x / 2) % 2 ? '#c6ff5e' : '#1d2632' };
    }
    for (const c of hoses) {
      const l = sprLimb(240 - mx, y, c, 3, 5, 0.9);
      if (l) parts.push(Pt(9 + l.h - (Math.sin(l.t * 90) > 0.4 ? 0.8 : 0), RAMP.metal, { t: dim * 0.4 - 0.6 }));
    }
    // Zylinder: Kappe, Sockel, Klammern; das Glasinnere ist dunkle Nährlösung, zur Mitte heller
    const inGlass = mx < T.rx && y > T.y0 && y < T.y1;
    if (inGlass) {
      const q = mx / T.rx,
        deep = titleFbm(x * 0.05 + 3, y * 0.035, 4);
      return { h: 4, c: TITLE_RAMP.sick[clamp(Math.round(2.5 - q * q * 1.9 + (deep - 0.5) * 2.4 - Math.abs(y - 140) * 0.007 + BAY[(Math.floor(y * 2) & 3) * 4 + (Math.floor(x * 2) & 3)]), 0, 4)] };
    }
    const steps = [ // [halbe Breite, y0, y1, Höhe]: Stufen von Kappe und Sockel
      [30, 26, 42, 14], [44, 38, 50, 17], [55, 47, T.y0 + 2, 20],
      [55, T.y1 - 2, 218, 20], [66, 215, 228, 22], [78, 225, 240, 24]
    ];
    for (const [w, y0, y1, hh] of steps)
      if (mx < w && y > y0 && y < y1) {
        const round = Math.sqrt(1 - (mx / w) ** 2) * hh, // Zylinderwölbung
          edge = Math.min(1, Math.min(y - y0, y1 - y) / 1.6),
          band = y1 - y0 > 11 && Math.abs(y - (y0 + y1) / 2) < 2.4,
          tooth = band && Math.floor(x / 5) % 2;
        parts.push(Pt(12 + round * 0.5 * edge + edge * 4, band ? RAMP.hazard : TITLE_RAMP.gun, { t: band ? (tooth ? -3.4 : -0.8) : 0.9 - (mx / w) * 1.4 }));
      }
    // Haltebügel vor dem Glas
    if (mx > T.rx - 1 && mx < T.rx + 7 && y > T.y0 && y < T.y1) parts.push(Pt(18 + titleTube(mx - T.rx - 3, 4, 5), TITLE_RAMP.gun, { t: 0.8 - (Math.abs((y % 24) - 12) < 2 ? 1.6 : 0) }));
    return Un(...parts);
  }, null);
}
/** Das schlafende Wesen: zusammengerollt, großer Schädel mit Dornenkamm, Wirbelsäule, Klauen, Nabelschnüre. Auge zu. */
const TITLE_BEAST_EYE = { x: 25, y: 35 };
function titleBeastArt() {
  const w = 76,
    h = 128,
    spine = titleCurve([[44, 26], [59, 46], [62, 72], [52, 94], [34, 102], [22, 92], [26, 80], [35, 82]]),
    limbs = [
      { w: 4, p: titleCurve([[48, 58], [32, 60], [22, 70], [14, 62]]) }, // Arm
      { w: 4.5, p: titleCurve([[50, 84], [30, 82], [18, 92], [26, 104]]) }, // Bein
      { w: 2, p: titleCurve([[14, 63], [8, 60], [6, 54]]) }, { w: 2, p: titleCurve([[14, 63], [9, 66], [4, 64]]) }, { w: 2, p: titleCurve([[14, 63], [13, 70], [8, 74]]) },
      { w: 2.2, taper: 0.8, p: titleCurve([[52, 96], [58, 110], [50, 120], [54, 130]]) }, // Nabelschnüre
      { w: 1.6, taper: 0.8, p: titleCurve([[40, 101], [36, 112], [42, 120], [38, 130]]) }
    ];
  return mkSpr(w, h, (u, v) => {
    const x = ((u + 1) * w) / 2,
      y = ((v + 1) * h) / 2,
      n = titleFbm(x * 0.14, y * 0.14, 4),
      parts = [];
    // Leib entlang der Wirbelsäule, Ringe als Rippen
    const b = sprLimb(x, y, spine, 14, 15, 0.22);
    if (b) {
      const rib = Math.sin(b.t * 62);
      parts.push(Pt(4 + b.h + rib * 1.3 + n * 2.5, n > 0.62 ? TITLE_RAMP.gore : TITLE_RAMP.sick, { t: (rib < -0.4 ? -2 : -0.9) + (n - 0.5) * 2 }));
    }
    // Dornenkamm auf dem Rücken
    for (let k = 1; k < 9; k++) {
      const p = spine[k * 3],
        q = spine[k * 3 + 1],
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        l = Math.hypot(dx, dy),
        s = sprSpike(x, y, p[0] + (dy / l) * 9, p[1] - (dx / l) * 9, p[0] + (dy / l) * (24 - k) - dx, p[1] - (dx / l) * (24 - k) - dy, 3, 8);
      if (s) parts.push(Pt(s + 3, RAMP.bone, { t: -0.8 }));
    }
    for (const l of limbs) {
      const s = sprLimb(x, y, l.p, l.w, l.w * 1.8, l.taper ?? 0.5);
      if (s) parts.push(Pt(12 + s.h, TITLE_RAMP.sick, { t: -0.8 }));
    }
    // Schädel: lang nach hinten gezogen, Kiefer mit Zähnen, geschlossenes Auge als Wulst
    const sk = Math.max(ell(x, y, 34, 26, 25, 19, 19), ell(x, y, 50, 16, 20, 13, 15), ell(x, y, 18, 42, 11, 9, 12));
    if (sk) {
      const dE = Math.hypot((x - TITLE_BEAST_EYE.x) / 7.5, (y - TITLE_BEAST_EYE.y) / 5.5),
        vein = Math.abs(vnoise(x * 0.12 + 30, y * 0.14) - 0.5) < 0.04;
      if (dE < 1) parts.push(Pt(16 + sk * 0.4 + (1 - dE) * 5 - (Math.abs(y - TITLE_BEAST_EYE.y - (x - TITLE_BEAST_EYE.x) * -0.15) < 0.6 ? 4 : 0), TITLE_RAMP.gore, { t: 0.4 }));
      else parts.push(Pt(14 + sk * 0.9 + n * 2.4, vein ? TITLE_RAMP.gore : TITLE_RAMP.sick, { t: (vein ? -0.4 : -0.7) + (n - 0.5) * 2 }));
    }
    for (let k = 0; k < 8; k++) {
      const s = sprSpike(x, y, 9 + k * 2.6, 45 + k * 0.5, 7 + k * 2.6, 52 + (k % 2 ? 1 : 6) - k * 0.4, 1.7, 5); // Zähne, jeder zweite ein Fangzahn
      if (s) parts.push(Pt(30 + s, RAMP.bone, { t: 0.6 }));
    }
    return Un(...parts);
  }, '#030806');
}
/** Sprünge im Glas (drei Stufen nebeneinander nutzbar): Linien laufen vom Einschlag auf Höhe des Auges aus. */
function titleCrackArt(n) {
  const w = TITLE_TANK.rx * 2,
    h = TITLE_TANK.y1 - TITLE_TANK.y0,
    lines = [];
  for (let k = 0; k < 7 + n * 5; k++) {
    let a = (k / (7 + n * 5)) * TAU + hash(k, 3) * 0.5,
      x = 36,
      y = 52;
    const len = (14 + n * 22) * (0.5 + hash(k, 9));
    for (let d = 0; d < len; d += 6) {
      const nx = x + Math.cos(a) * 6,
        ny = y + Math.sin(a) * 6;
      lines.push([x, y, nx, ny]);
      x = nx;
      y = ny;
      a += (hash(k * 7 + d, 5) - 0.5) * 1.1;
    }
  }
  return titlePix(w, h, (x, y) => {
    let d = 9;
    for (const l of lines) d = Math.min(d, sprSegT(x, y, ...l)[0]);
    return d < 0.45 ? { c: '#eaffd0' } : d < 1 ? { c: '#6fa05a', a: 170 } : null;
  });
}

/* ---------- Entwickler-Intro: Werkbank ---------- */

/** Lage des Röhrenmonitors auf der Werkbank (Glas), für den laufenden Code in js/intro.js. */
const TITLE_CRT = { x: 74, y: 88, w: 74, h: 54 };
/** Werkbank im Halbdunkel: Lochwand mit Werkzeug, Röhrenmonitor, Regal mit Modulen, Hängelampe, Tischplatte. */
function titleDeskArt() {
  const C = TITLE_CRT,
    cable = titleCurve([[196, 170], [178, 176], [168, 168], [158, 174], [150, 166], [146, 158]]),
    cord = titleCurve([[240, -4], [241, 14], [240, 30]]);
  return mkSpr(480, 320, (u, v) => {
    const x = (u + 1) * 240,
      y = (v + 1) * 160,
      // Lichtkegel der Lampe: hell auf dem Tisch, nach außen dunkel
      light = clamp(1.3 - Math.hypot((x - 240) / 150, (y - 150) / 105), 0, 1),
      dim = light * 3.2 - 3.4,
      n = titleFbm(x * 0.04, y * 0.12, 4),
      parts = [];
    if (y < 168) {
      // Lochwand
      const dx = (x % 10) - 5,
        dy = (y % 10) - 5,
        hole = dx * dx + dy * dy < 1.6;
      parts.push(Pt(hole ? 0.5 : 2, TITLE_RAMP.gun, { t: (hole ? -1.5 : 0.6) + dim + (n - 0.5) * 1.5 }));
      // Werkzeug an der Wand: Schraubenschlüssel, Zange, Lötkolben als Umrisse
      const wrench = Math.max(titleBox(x, y, 173, 62, 178, 100, 3, 1.5), Math.abs(Math.hypot(x - 175.5, y - 57) - 5) < 2.4 && !(Math.abs(x - 175.5) < 2 && y < 56) ? 3 : 0),
        iron = Math.max(titleBox(x, y, 293, 78, 299, 104, 4, 1.5), titleBox(x, y, 295, 56, 297, 80, 2, 0.8)),
        plier = Math.max(titleTube(x - 316 - (y - 80) * 0.22, 2, 3) * (y > 60 && y < 104), titleTube(x - 316 + (y - 80) * 0.22, 2, 3) * (y > 60 && y < 104));
      if (wrench) parts.push(Pt(4 + wrench, RAMP.steel, { t: dim * 0.6 }));
      if (iron) parts.push(Pt(4 + iron, y > 78 ? RAMP.red : RAMP.steel, { t: dim * 0.6 }));
      if (plier) parts.push(Pt(4 + plier, y > 82 ? RAMP.hazard : RAMP.steel, { t: dim * 0.6 }));
      // Regal rechts mit alten Modulen in verschiedenen Farben
      if (x > 338 && x < 440 && y > 118 && y < 123) parts.push(Pt(8, TITLE_RAMP.wood, { t: 1 + dim * 0.5 }));
      if (x > 344 && x < 434 && y > 84 && y <= 118) {
        const k = Math.floor((x - 344) / 15),
          q = (x - 344) % 15,
          top = 88 + hash(k, 4) * 6,
          mats = [RAMP.metal, RAMP.rust, RAMP.purple, RAMP.steel2, RAMP.teal, RAMP.metal];
        if (q > 1 && q < 14 && y > top) {
          const label = q > 3.5 && q < 11.5 && y > top + 5 && y < top + 18;
          parts.push(Pt(label ? 6 : 7 - (Math.abs(q - 7.5) > 5.5 ? 2 : 0), label ? RAMP.bone : mats[k], { t: dim * 0.5 + (label ? (Math.floor(y) % 4 == 0 ? -1.4 : 0) : 0.6) }));
        }
      }
      // Röhrenmonitor: gewölbtes Glas im klobigen Gehäuse
      const crt = titleBox(x, y, C.x - 11, C.y - 10, C.x + C.w + 11, C.y + C.h + 18, 12, 5);
      if (crt) {
        const gx = (x - C.x - C.w / 2) / (C.w / 2),
          gy = (y - C.y - C.h / 2) / (C.h / 2),
          glass = Math.abs(gx) ** 5 + Math.abs(gy) ** 5;
        if (glass < 1) return { h: 7, c: Math.floor(y * 2) % 4 < 2 ? '#04110c' : '#030b09' };
        parts.push(Pt(5 + crt - (glass < 1.4 ? 4 : 0), RAMP.steel2, { t: -1.2 + light + (glass < 1.4 ? -0.8 : 0) }));
        if (Math.hypot(x - C.x - C.w + 2, y - C.y - C.h - 9) < 2) return { h: 20, c: '#c6ff5e' };
        if (y > C.y + C.h + 7 && y < C.y + C.h + 11 && x > C.x && x < C.x + 34) parts.push(Pt(18, TITLE_RAMP.gun, { t: Math.floor(x / 2) % 2 ? -2 : 0 }));
      }
    } else {
      // Tischplatte in Aufsicht mit Maserung, Kratzern und Vorderkante
      const front = y > 214,
        grain = Math.sin(y * 1.5 + n * 11 + x * 0.015),
        board = Math.abs((x + (y - 168) * (x - 240) * 0.004) % 96) < 0.8;
      if (y > 232) return { h: 1, c: '#020203' };
      parts.push(Pt(front ? 5 - (y - 214) * 0.12 : y > 211 ? 6 : 3 + grain * 0.25, TITLE_RAMP.wood, { t: (front ? -1.8 : 0.5) + dim * 1.1 + grain * 0.4 - (board ? 1.5 : 0) + (hash(x * 0.4, y * 2) > 0.985 ? 1 : 0) }));
      const cb = sprLimb(x, y, cable, 1.3, 3, 1);
      if (cb) parts.push(Pt(8 + cb.h, TITLE_RAMP.gun, { t: 0 }));
    }
    // Hängelampe: Kabel, Schirm, Glühfaden
    const cd = sprLimb(x, y, cord, 1, 2, 1);
    if (cd) parts.push(Pt(10 + cd.h, TITLE_RAMP.gun));
    const sh = (y - 28) / 18;
    if (sh > 0 && sh < 1 && Math.abs(x - 240) < 7 + sh * 25) parts.push(Pt(12 + Math.sqrt(1 - ((x - 240) / (7 + sh * 25)) ** 2) * 9, RAMP.steel2, { t: -0.6 }));
    if (y >= 46 && y < 49 && Math.abs(x - 240) < 13) return { h: 10, c: Math.abs(x - 240) < 8 ? '#fff4c8' : '#ffc24a' };
    return Un(...parts);
  }, null);
}
/** Brotlaib mit rissiger Kruste, vier glühenden Kerben und Mehlstaub (128 × 62). */
function titleBreadArt() {
  return mkSpr(128, 62, (u, v) => {
    const top = titleFbm(u * 5 + 11, 2, 3) * 0.14,
      loaf = ell(u, v, 0, 0.1 - top, 0.97, 0.86, 25);
    if (!loaf) return null;
    const n = titleFbm(u * 11 + 4, v * 6, 4),
      crack = Math.abs(vnoise(u * 9 + 20, v * 6 + 3) - 0.5) < 0.012;
    for (const cx of [-0.6, -0.2, 0.2, 0.6]) {
      const [a, b] = rot(u - cx, (v + 0.24 - cx * cx * 0.35) * 0.5, -0.5),
        q = 1 - (a / 0.2) ** 2,
        w = 0.052 * Math.sqrt(Math.max(0, q));
      if (q > 0 && Math.abs(b) < w) return Pt(loaf * 0.7 + n, RAMP.fire, { t: 0.6 + (Math.abs(b) < w * 0.45 ? 1 : 0) - (hash(u * 90, v * 50) > 0.85 ? 1 : 0) }); // aufgeplatzte Krume
      if (q > -0.25 && Math.abs(b) < w + 0.03) return Pt(loaf + 2.5, RAMP.crust, { t: 1.4 }); // knusprige Lippe
    }
    const flour = vnoise(u * 26, v * 15 + 7) > 0.8 && v < 0.1;
    return Pt(loaf + n * 3.4 - (crack ? 1.6 : 0), flour ? RAMP.bone : RAMP.crust, { t: flour ? 0.4 : (crack ? -1.2 : 0) + (n - 0.5) * 1.6 - Math.max(0, v - 0.3) * 1.6 });
  });
}
/** Controller im Stil alter Konsolen, abgegriffen, mit Kreuz, vier Knöpfen und Schultertasten (86 × 34). */
function titlePadArt() {
  return mkSpr(86, 34, (u, v) => {
    const x = u * 43,
      y = v * 17,
      cross = Math.max(titleBox(x, y, -30.5, -7, -25.5, 8, 3, 1), titleBox(x, y, -35.5, -2, -20.5, 3, 3, 1));
    if (cross) return Pt(8 + cross, RAMP.metal, { t: -1.6 });
    for (const [bx, by, m] of [[20, 0.5, RAMP.red], [28, -6, RAMP.hazard], [28, 7, RAMP.glass1], [36, 0.5, TITLE_RAMP.sick]]) {
      const d = Math.hypot(x - bx, y - by);
      if (d < 3.4) return Pt(9 + Math.sqrt(1 - (d / 3.4) ** 2) * 3, m, { t: 0.6 });
      if (d < 4.4) return Pt(6, RAMP.metal, { t: -2 });
    }
    for (const s of [-1, 1]) {
      const [a, b] = rot(x - s * 5, y - 3, -0.5);
      if (Math.abs(a) < 3 && Math.abs(b) < 1.3) return Pt(8.5, RAMP.metal, { t: -1.8 });
    }
    const wear = hash(Math.floor(x * 2), Math.floor(y * 2)) > 0.97 ? 1.2 : 0,
      seam = Math.abs(y + 11) < 0.4 ? -1.2 : 0,
      label = Math.abs(x) < 9 && y > -8 && y < -4.6; // Schriftzug-Schildchen
    if (label) return Pt(7, RAMP.rust, { t: Math.floor(x * 1.2) % 3 ? 1 : -1 });
    return Un(
      Pt(ell(x, y, -28, 1, 15, 16, 8), RAMP.steel, { t: -0.8 + wear + seam }),
      Pt(ell(x, y, 28, 1, 15, 16, 8), RAMP.steel, { t: -0.8 + wear + seam }),
      Pt(titleBox(x, y, -29, -14, 29, 11, 7, 3), RAMP.steel, { t: -0.8 + wear + seam }),
      Pt(Math.max(titleBox(x, y, -38, -17, -20, -10, 4, 2), titleBox(x, y, 20, -17, 38, -10, 4, 2)), RAMP.metal, { t: 0 })
    );
  });
}

/* ---------- Schiffe in groß ---------- */

/** Zwischenspeicher der großen Schiffsbilder: Schlüssel Pilot + Form + Größe. */
const TITLE_SHIPS = {};
/**
 * Schiff des Piloten i in seiner Hangar-Form, k-fach so groß wie im Spiel, aber mit voller Pixeldichte neu erzeugt
 * und mit Plattenfugen, Nieten und Schmauchspuren. Für Titel und Story, wo die Schiffe nah zu sehen sind.
 */
function titleShip(i, k) {
  const id = shipForm(i).id,
    key = i + id + k;
  if (TITLE_SHIPS[key]) return TITLE_SHIPS[key];
  const fn = SHIP_FORM_ART[id] ? SHIP_FORM_ART[id].fn : shipPx(i, 0),
    w = Math.round(18 * k),
    h = Math.round(20 * k);
  return (TITLE_SHIPS[key] = mkSpr(w, h, (u, v) => {
    const r = fn(u, v, i);
    if (!r || !r.m) return r;
    const x = Math.abs(u) * w, // Fugen links und rechts gleich
      y = (v + 1) * h,
      glass = r.m == RAMP.glass1 || r.m == RAMP.glass2,
      row = Math.floor(y / 13),
      cut = 5 + hash(row, 3 + i) * 12, // je Plattenreihe eine Längsfuge an anderer Stelle
      seam = !glass && (y % 13 < 0.5 || Math.abs(x - cut) < 0.3),
      rivet = !glass && !seam && Math.abs(x - cut - 1.6) < 0.5 && Math.abs((y % 13) - 2) < 0.5,
      soot = titleFbm(u * 5 + i * 9, v * 5 + 3, 4) - 0.5;
    return { ...r, h: r.h * k - (seam ? 0.6 : 0) + (rivet ? 0.6 : 0), t: (r.t || 0) + (seam ? -0.8 : 0) + (rivet ? 1 : 0) + (glass ? 0 : soot * 3 - Math.max(0, v - 0.4) * 1.2) };
  }));
}

/* ---------- Anmeldung bei den großen Bildern (js/vistaart.js) ---------- */

Object.assign(VISTA_MAKE, {
  titleSky: titleSkyArt,
  titlePlanet: titlePlanetArt,
  titleBall: titleBallArt,
  titleIris: titleIrisArt,
  titleLid0: () => titleLidArt(-1),
  titleLid1: () => titleLidArt(1),
  titleShard0: () => titleShardArt(0),
  titleShard1: () => titleShardArt(1),
  titleShard2: () => titleShardArt(2),
  titleShard3: () => titleShardArt(3),
  titleShard4: () => titleShardArt(4),
  titleWall: titleWallArt,
  titleFile: titleFileArt,
  introLab: titleLabArt,
  introBeast: titleBeastArt,
  introCrack0: () => titleCrackArt(0),
  introCrack1: () => titleCrackArt(1),
  introCrack2: () => titleCrackArt(2),
  introDesk: titleDeskArt,
  introBread: titleBreadArt,
  introPad: titlePadArt
});
/** Alle Bilder für Intro, Titel und Story, vorgeladen vom Ladebildschirm (js/loader.js). */
const TITLE_ART = () => Object.keys(VISTA_MAKE).filter(k => /^(title|intro|st[A-Z])/.test(k));
