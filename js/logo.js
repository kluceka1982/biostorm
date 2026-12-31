/* Biostorm · Spiel-Logo: Pixel-Schriftzug "BIOSTORM" als Sprite (SP.logo) plus lebendige Effekte.
   Idee (seit v0.6.51 neu gezeichnet): "BIO" ist gewachsen (gerippter Chitinpanzer mit Dornen, Adern und Eiterlichtern),
   im O sitzt ein Auge des Schwarms. "STORM" ist geschmiedeter Stationsstahl mit Chromglanz, Nieten, Rissen und
   Klingen. Der Befall kriecht von links in den Stahl hinein, Sehnen spannen sich zwischen den Buchstaben.
   Alles sitzt auf einer dunklen Rückenplatte, damit der Schriftzug vor jeder Kulisse lesbar bleibt.

   Benutzt wird das Logo im Titelbild (drawTitleLogo, js/ui.js), im Ladebildschirm (js/loader.js, nur die Datei),
   auf der Schlusskarte des Abspanns (js/credits.js) und klein in der Kopfzeile der Seite (#logoBar, index.html),
   dort mit eigener, sparsamer Animationsschleife.
   Austauschbar über assets/sprites/ui_logo.png (manifest.js). Jede Datei bekommt die Grundeffekte
   (Lichtstreifen, Farbversatz); Auge, Tropfen und Funken nur, wenn sie so groß ist wie das eingebaute Logo,
   weil nur dann deren Lage stimmt. */

/**
 * Umrisse der Buchstaben als Vielecke in Buchstaben-Einheiten (Versalhöhe 10, y nach unten).
 * w = Breite, o = Außenkante, h = Löcher. Einige Kanten laufen über die Grundlinie hinaus (Fänge, Klingen).
 */
const LOGO_GLYPH = {
  B: {
    w: 7.4,
    o: [[-0.9, -0.5], [5.6, 0], [7, 1.4], [7, 3.8], [6, 4.9], [7.4, 6], [7.4, 8.6], [6, 10], [2.5, 10], [-0.5, 13.2], [0, 9.6], [0, 1.4]],
    h: [[[2.5, 2.1], [4.2, 2.1], [4.7, 2.6], [4.7, 3.4], [4.2, 3.9], [2.5, 3.9]], [[2.5, 6], [4.5, 6], [5, 6.5], [5, 7.4], [4.5, 7.9], [2.5, 7.9]]]
  },
  I: { w: 2.7, o: [[-0.4, -0.2], [1.35, 0.3], [3.1, -0.2], [2.7, 1.4], [2.7, 8.8], [3.2, 10.2], [1.35, 11.6], [-0.5, 10.2], [0, 8.8], [0, 1.4]], h: [] },
  O: { w: 8.6, o: [[2, 0], [6.6, 0], [8.6, 2], [8.6, 8], [6.6, 10], [2, 10], [0, 8], [0, 2]], h: [[[3, 1.9], [5.6, 1.9], [6.7, 3.2], [6.7, 6.8], [5.6, 8.1], [3, 8.1], [1.9, 6.8], [1.9, 3.2]]] },
  S: {
    w: 7,
    o: [[1.4, 0], [8, -0.3], [6.2, 2.3], [2.7, 2.3], [2.4, 2.6], [2.4, 3.5], [2.7, 3.8], [5.6, 3.8], [7, 5.2], [7, 8.6], [5.6, 10], [-1, 10.3], [0.8, 7.7], [4.3, 7.7], [4.6, 7.4], [4.6, 6.4], [4.3, 6.1], [1.4, 6.1], [0, 4.7], [0, 1.4]],
    h: []
  },
  T: { w: 7.2, o: [[-0.1, 0], [7.3, 0], [6.5, 2.4], [4.8, 2.4], [4.8, 9.2], [3.6, 12], [2.4, 9.2], [2.4, 2.4], [0.7, 2.4]], h: [] },
  Q: { w: 7.8, o: [[1.8, 0], [6, 0], [7.8, 1.8], [7.8, 8.2], [6, 10], [1.8, 10], [0, 8.2], [0, 1.8]], h: [[[2.8, 2.3], [5, 2.3], [5.4, 2.7], [5.4, 7.3], [5, 7.7], [2.8, 7.7], [2.4, 7.3], [2.4, 2.7]]] }, // O von STORM
  R: {
    w: 7.4,
    o: [[0, 0], [5.6, 0], [7, 1.4], [7, 4.4], [5.7, 5.7], [8, 11.4], [5.2, 10], [3.5, 6.2], [2.4, 6.2], [2.4, 10], [0, 10]],
    h: [[[2.4, 2.2], [4.3, 2.2], [4.7, 2.6], [4.7, 3.6], [4.3, 4], [2.4, 4]]]
  },
  M: { w: 9.2, o: [[0, 0], [2.4, 0], [4.6, 3.3], [6.8, 0], [10.4, -0.6], [9.2, 1.6], [9.2, 9.6], [9.8, 13.2], [6.8, 10], [6.8, 4.7], [4.6, 7.8], [2.4, 4.7], [2.4, 10], [0, 10]], h: [] }
};
/** Maße des Logos: feine Pixel je Einheit, Abstand der Buchstaben (Einheiten), Ränder in Spielpixeln. */
const LOGO_UNIT = 8,
  LOGO_GAP = 0.95,
  LOGO_MX = 13,
  LOGO_MY = 11,
  LOGO_CAP = 10, // Versalhöhe in Einheiten
  LOGO_FOOT = 17; // Platz unter der Grundlinie für Fänge und Tropfen
/** Farbrampen nur fürs Logo: giftiges Chitin, Chromstahl, dunkle Rückenplatte, rohes Fleisch. */
const LOGO_RAMP = {
  bio: ['#030806', '#0a1c13', '#163621', '#2d5a2c', '#5f963a', '#c2ec70'],
  chrome: ['#080b12', '#182130', '#31425a', '#5a7391', '#9ab5cf', '#f0f9ff'],
  plate: ['#04050a', '#090c13', '#11161f', '#1c2430', '#2c3746', '#46566a'],
  gore: ['#0c0306', '#2a0812', '#561122', '#8c2036', '#c4445a', '#ff9a9a']
};

/** Abstand eines Punkts zum Rand eines Buchstabens in Einheiten: innen positiv, außen negativ. */
function logoDist(gl, x, y) {
  let min = 1e9,
    inside = false;
  for (const poly of [gl.o, ...gl.h])
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[j],
        [bx, by] = poly[i];
      min = Math.min(min, sprSegT(x, y, ax, ay, bx, by)[0]);
      // Strahlentest: jede gekreuzte Kante wechselt zwischen innen und außen (Löcher zählen so von selbst ab)
      if (ay > y != by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
  return inside ? min : -min;
}

/**
 * Baut das Logo-Sprite. Von hinten nach vorn: Dornen und Klingen, Rückenplatte, Tiefe der Buchstaben, Sehnen,
 * Vorderflächen mit Fase, Tropfen, Auge. Gibt das Sprite mit den Lagen von Auge, Tropfen und Funkenkanten zurück.
 */
function mkLogo() {
  const U = LOGO_UNIT,
    word = ['B', 'I', 'O', 'S', 'T', 'Q', 'R', 'M'],
    ox = LOGO_MX * PXS,
    oy = LOGO_MY * PXS;
  // 1. Buchstaben nebeneinander setzen
  let pen = 0;
  const at = word.map(k => {
    const x = pen;
    pen += LOGO_GLYPH[k].w + LOGO_GAP;
    return x;
  });
  const wordW = pen - LOGO_GAP,
    FW = Math.ceil((wordW * U) / PXS) * PXS + ox * 2,
    FH = oy + LOGO_CAP * U + LOGO_FOOT * PXS;

  // 2. Abstandsfeld in feinen Pixeln: innen positiv, außen negativ, dazu der nächste Buchstabe
  const dist = new Float32Array(FW * FH).fill(-99),
    letter = new Int8Array(FW * FH);
  word.forEach((k, li) => {
    const gl = LOGO_GLYPH[k],
      x0 = Math.max(0, Math.floor(ox + (at[li] - 2.4) * U)),
      x1 = Math.min(FW, Math.ceil(ox + (at[li] + gl.w + 2.4) * U));
    for (let y = 0; y < FH; y++)
      for (let x = x0; x < x1; x++) {
        const d = logoDist(gl, (x + 0.5 - ox) / U - at[li], (y + 0.5 - oy) / U) * U,
          i = y * FW + x;
        if (d > dist[i]) {
          dist[i] = d;
          letter[i] = li;
        }
      }
  });
  const dAt = (x, y) => (x < 0 || y < 0 || x >= FW || y >= FH ? -99 : dist[y * FW + x]);

  // 3. Dornen (links, organisch) und Klingen (rechts, Stahl): [x0, y0, x1, y1, halbe Breite] in Einheiten
  const thorns = [
      [0.8, 2, -3, -1.6, 1.5], [0.4, 4.6, -3.1, 3.6, 1.2], [0.4, 7.6, -2.9, 8.2, 1.1], [2.4, 0.8, 1.9, -2.6, 1.1], [5, 0.8, 6.6, -2.4, 1.1],
      [9.6, 0.8, 9.8, -2.7, 1.2], [13.6, 1, 11.9, -2.5, 1.3], [16.4, 0.8, 16.9, -2.7, 1.4], [19.4, 1.2, 21.8, -2, 1.2], [15, 9.4, 13.9, 13, 1.1], [18.8, 9.2, 20.4, 12.4, 1]
    ],
    blades = [
      [wordW - 0.8, 3.4, wordW + 3.1, 2.2, 1.2], [wordW - 0.8, 5.4, wordW + 2.7, 5.2, 1.1], [wordW - 0.8, 7.4, wordW + 3.1, 8.6, 1.2],
      [30.4, 1, 31.4, -2.3, 1.3], [38.6, 1, 38.9, -2, 1.2], [46.6, 1, 48, -2.2, 1.2]
    ];
  // 4. Sehnen: spannen sich zwischen den befallenen Buchstaben bis in den Stahl
  const sinews = [
    [[6, 2.6], [7.8, 3.3], [9, 2.4]], [[6.6, 7.4], [8, 8.3], [9.4, 7.6]], [[10.2, 4.6], [11.6, 5.3], [13, 4.4]], [[10.4, 8.6], [11.8, 9.3], [13.4, 8.4]],
    [[19.6, 3], [21.4, 4], [23.2, 3.2]], [[19.8, 7], [21.4, 7.8], [23, 8.8]]
  ];

  // 5. Adern: gewundene Pfade (fest gesät), die in BIO starten und im Stahl dünner auslaufen
  const vein = new Uint8Array(FW * FH),
    bioEnd = ox + (at[3] + 1) * U;
  for (let n = 0; n < 11; n++) {
    let x = ox + hash(n, 1) * 19 * U,
      y = oy + (0.8 + hash(n, 2) * 8.4) * U,
      a = (hash(n, 3) - 0.5) * 1.6;
    const len = 90 + hash(n, 4) * 190;
    for (let s = 0; s < len; s++) {
      a = clamp(a + (hash(n * 97 + s, 5) - 0.5) * 0.7, -1.2, 1.2);
      x += Math.cos(a) * 1.2;
      y += Math.sin(a) * 1.2;
      if (x > bioEnd && hash(n * 31 + s, 6) < 0.016) break;
      const xi = Math.round(x),
        yi = Math.round(y);
      if (xi >= FW || yi < 0 || yi >= FH - 1) break;
      vein[yi * FW + xi] = 1;
      if (x < bioEnd) vein[(yi + 1) * FW + xi] = 1;
    }
  }

  // 6. Tropfen an der Unterkante der befallenen Buchstaben: Spalte, Ansatz, Länge in feinen Pixeln
  const drips = [],
    drip = new Uint8Array(FW * FH);
  for (let x = ox; x < ox + 28 * U; x++) {
    let y = FH - 1;
    while (y > 0 && dAt(x, y) <= 0) y--;
    if (y < oy + 9 * U || y > oy + 11 * U) continue;
    if (hash(x, 7) < (x < bioEnd ? 0.09 : 0.03) && !drips.some(d => Math.abs(d.x - x) < 11)) drips.push({ x, y: y - 2, len: 7 + Math.floor(hash(x, 8) * 14) });
  }
  for (const d of drips)
    for (let k = 0; k <= d.len + 3; k++) {
      const w = k > d.len - 1 ? 2 : k < 4 ? 2 : 1; // Faden, unten ein dicker Tropfen
      for (let dx = -w + 1; dx <= w - (k > d.len + 1 ? 1 : 0); dx++) if (d.y + k < FH) drip[(d.y + k) * FW + d.x + dx] = 1;
    }

  // 7. Auge im ersten O: füllt das Loch, Schlitzpupille, umringt von einer Fleischwulst
  const eye = { x: ox + (at[2] + 4.3) * U, y: oy + 5 * U, rx: 2.55 * U, ry: 3.25 * U };

  const spr = mkSpr(FW / PXS, FH / PXS, (u, v) => {
    const x = Math.floor(((u + 1) / 2) * FW),
      y = Math.floor(((v + 1) / 2) * FH),
      i = y * FW + x,
      ux = (x + 0.5 - ox) / U, // Lage in Buchstaben-Einheiten
      uy = (y + 0.5 - oy) / U,
      d = dist[i],
      li = letter[i],
      // Befall: BIO ganz, danach Flecken, die nach rechts seltener werden (Rauschen gegen Entfernung)
      sick = li <= 2 || vnoise(x * 0.06 + 3, y * 0.07) > 0.3 + (x - bioEnd) / (11 * U);

    // Auge mit Iris-Strahlen, Schlitz und Glanz
    const ex = (x + 0.5 - eye.x) / eye.rx,
      ey = (y + 0.5 - eye.y) / eye.ry,
      eq = 1 - ex * ex - ey * ey;
    if (li == 2 && d <= 0.5 && eq > 0) {
      const slit = 0.2 * (1 - (ey / 0.86) ** 2);
      if (Math.abs(ex) < slit) return { h: 9, c: '#0a0204' };
      if (Math.hypot((ex + 0.42) * 0.8, ey + 0.46) < 0.11) return { h: 9, c: '#fff6da' };
      const an = Math.atan2(ey, ex * 0.8),
        r = Math.hypot(ex, ey),
        ray = vnoise(an * 9 + 40, r * 2.5);
      if (eq < 0.2) return Pt(6, LOGO_RAMP.gore, { t: 0 });
      return Pt(4 + Math.sqrt(eq) * 7, r < 0.45 + ray * 0.15 ? RAMP.fire : RAMP.red, { t: ray > 0.6 ? 1.3 : r > 0.75 ? -0.6 : 0.5 });
    }
    if (drip[i]) return Pt(9, LOGO_RAMP.bio, { t: 1.4 });

    // Vorderfläche: breite Fase, darin eine vertiefte Fläche mit Material
    if (d > 0) {
      const bevel = Math.min(d, 4) * 1.15;
      if (sick) {
        // Chitin: Rippen quer zum Balken, Wülste aus Rauschen, Adern, glimmende Eiterpunkte
        const rib = Math.sin(uy * 5.2 + Math.sin(ux * 1.7) * 1.2),
          n = vnoise(x * 0.16, y * 0.16),
          edgeSick = li > 2 && vnoise(x * 0.06 + 3, y * 0.07) < 0.36 + (x - bioEnd) / (11 * U); // Rand des Befalls im Stahl
        if (vein[i] && hash(x >> 2, y >> 2) < 0.1) return { h: 14, c: '#e4ff9a' };
        if (vein[i]) return Pt(9 + bevel, LOGO_RAMP.gore, { t: 1.2 });
        if (edgeSick) return Pt(8 + bevel, LOGO_RAMP.gore, { t: 0.4 });
        return Pt(6 + bevel + (d > 3 ? rib * 0.9 + n * 1.6 : 0), LOGO_RAMP.bio, { t: (d > 3 && rib < -0.75 ? -1.3 : 0) + (uy < 2.5 ? 0.9 : uy > 7.5 ? -0.5 : 0.3) });
      }
      // Stahl: Chromglanz mit Horizontlinie, Risse, Nieten
      const q = clamp(uy / LOGO_CAP, 0, 1.1),
        glint = q < 0.47 ? 0.9 - q * 3 : q < 0.53 ? -2 : -1.1 + (q - 0.53) * 4.2, // oben hell, dunkle Kimm, unten wieder hell
        crack = Math.abs(vnoise(x * 0.045 + 60, y * 0.06 + 9) - 0.5) < 0.012 + 0.006 * hash(x >> 1, y >> 1);
      if (vein[i]) return Pt(7 + bevel, LOGO_RAMP.gore, { t: 0.6 });
      if (crack && d > 1) return Pt(2 + bevel * 0.4, LOGO_RAMP.chrome, { t: -2 });
      // Nieten sitzen im Raster auf der Mitte der Balken
      const rx = ((x + 5) % 26) - 13,
        ry = ((y + 3) % 26) - 13,
        rr = rx * rx + ry * ry;
      if (d > 5.5 && rr < 7) return Pt(8 + bevel + Math.sqrt(7 - rr), LOGO_RAMP.chrome, { t: 0.5 });
      return Pt(6 + bevel - (d > 6.5 ? 0.8 : 0), LOGO_RAMP.chrome, { t: d < 4 ? 0.2 + glint * 0.35 : glint + (hash(x >> 2, y) - 0.5) * 0.5 });
    }

    // Sehnen zwischen den Buchstaben (liegen vor der Tiefe, hinter den Flächen)
    for (const s of sinews) {
      const limb = sprLimb(ux, uy, s, 0.42, 8, 0.8);
      if (limb) return Pt(4 + limb.h, LOGO_RAMP.gore, { t: 0.5 });
    }
    // Tiefe: Buchstaben schräg nach rechts unten verlängert
    for (let k = 1; k <= 7; k++) {
      const X = x - Math.round(k * 0.45);
      if (dAt(X, y - k) > 0) {
        const bio = letter[(y - k) * FW + X] <= 2;
        return Pt(4 - k * 0.3, bio ? LOGO_RAMP.gore : LOGO_RAMP.chrome, { t: (bio ? -0.9 : -1.6) - (k > 4 ? 0.8 : 0) });
      }
    }
    // Rückenplatte mit heller Kante; endet knapp außerhalb der Tiefe
    let back = d;
    for (let k = 2; k <= 6; k += 2) back = Math.max(back, dAt(x - Math.round(k * 0.45), y - k));
    if (back > -5.5) return Pt(3 + Math.min(2.5, (back + 5.5) * 1.2), x < bioEnd ? LOGO_RAMP.gore : LOGO_RAMP.plate, { t: x < bioEnd ? -1.6 : back < -4 ? 0.6 : -0.4 });
    for (const [a, b, c, e, w] of thorns) {
      const h = sprSpike(ux, uy, a, b, c, e, w, 9);
      if (h) return Pt(h, Math.hypot(ux - c, uy - e) < 1.1 ? RAMP.bone : LOGO_RAMP.bio, { t: -0.2 });
    }
    for (const [a, b, c, e, w] of blades) {
      const h = sprSpike(ux, uy, a, b, c, e, w, 9);
      if (h) return Pt(h, LOGO_RAMP.chrome, { t: -0.4 });
    }
    return null;
  });
  // Lagen in feinen Pixeln für die Effekte beim Zeichnen
  spr.eye = eye;
  spr.drips = drips.map(d => ({ x: d.x, y: d.y + d.len + 3 }));
  spr.steel = { x0: ox + (at[4] + 0.5) * U, x1: ox + (wordW - 0.5) * U, y0: oy + U, y1: oy + (LOGO_CAP - 1) * U };
  return spr;
}
SP.logo = mkLogo();
/** Lage von Auge und Tropfen des eingebauten Logos. Eine ausgetauschte Datei (js/assets.js ersetzt SP.logo)
 *  in gleicher Größe behält diese Effekte, bei anderer Größe entfallen sie. */
const LOGO_META = { w: SP.logo.img.width, h: SP.logo.img.height, eye: SP.logo.eye, drips: SP.logo.drips, steel: SP.logo.steel };

/** Eingefärbte Silhouetten des Logos für den Farbversatz, je Bild einmal erzeugt (auch für ausgetauschte Dateien). */
let LOGO_TINT = null;
function logoTints() {
  const img = SP.logo.img;
  if (LOGO_TINT && LOGO_TINT.img == img) return LOGO_TINT;
  const tint = col => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  };
  LOGO_TINT = { img, red: tint('#ff3b6b'), cyan: tint('#38e8ff') };
  return LOGO_TINT;
}

/**
 * Zeichnet das Logo in den 2D-Kontext g: linke obere Ecke (x, y), k Zielpixel je feinem Logo-Pixel,
 * t = Zeit in Sekunden für die Effekte. Effekte: seltenes Zucken mit Farbversatz, wandernder
 * Lichtstreifen nur über den Buchstaben, pulsierendes Auge mit Lidschlag, fallende Schleimtropfen.
 */
function drawLogo(g, x, y, k, t) {
  const L = SP.logo,
    img = L.img,
    same = img.width == LOGO_META.w && img.height == LOGO_META.h,
    eyeAt = same ? LOGO_META.eye : null,
    dripsAt = same ? LOGO_META.drips : null,
    steelAt = same ? LOGO_META.steel : null,
    w = img.width * k,
    h = img.height * k,
    a0 = g.globalAlpha; // Grunddeckkraft des Aufrufers (z. B. Einblenden im Abspann)
  g.save();
  g.imageSmoothingEnabled = false;
  // Zucken: ab und zu (wie früher beim Schriftzug) rot/cyan versetzte Kopien dahinter
  if (Math.sin(t * 7) > 0.97 || Math.sin(t * 2.3) > 0.995) {
    const T = logoTints(),
      d = Math.max(2, Math.round(2 * k));
    g.globalAlpha = a0 * 0.45;
    g.drawImage(T.red, x - d, y, w, h);
    g.drawImage(T.cyan, x + d, y, w, h);
    g.globalAlpha = a0;
  }
  g.drawImage(img, x, y, w, h);
  // Lichtstreifen: Das Logo hellt sich selbst auf (dunkle Umrisse bleiben dunkel), beschnitten auf ein
  // schräges Band, das alle 5 s durchläuft
  const sw = ((t * 0.2) % 1) * (w + 200) - 100;
  g.save();
  g.beginPath();
  g.moveTo(x + sw, y);
  g.lineTo(x + sw + 18 * k, y);
  g.lineTo(x + sw + 18 * k - h * 0.5, y + h);
  g.lineTo(x + sw - h * 0.5, y + h);
  g.closePath();
  g.clip();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = a0 * 0.8;
  g.drawImage(img, x, y, w, h);
  g.restore();
  if (eyeAt) {
    const e = eyeAt,
      ex = x + e.x * k,
      ey = y + e.y * k;
    // Auge glüht im Herzschlag-Takt
    const pulse = 0.35 + 0.25 * Math.max(0, Math.sin(t * 2.6)) ** 4;
    g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(ex, ey, 0, ex, ey, e.ry * k * 1.6);
    gr.addColorStop(0, `rgba(255,80,60,${pulse})`);
    gr.addColorStop(1, 'rgba(255,40,40,0)');
    g.fillStyle = gr;
    g.fillRect(ex - e.ry * k * 1.6, ey - e.ry * k * 1.6, e.ry * k * 3.2, e.ry * k * 3.2);
    g.globalCompositeOperation = 'source-over';
    // Lidschlag etwa alle 7 s: Zeile für Zeile der Augen-Ellipse, damit das Lid nicht über den Rand hinausragt
    const bl = (t % 7) / 0.24;
    if (bl < 1) {
      const rows = Math.round(e.ry * 2),
        lid = Math.round(Math.sin(bl * Math.PI) * rows);
      for (let j = 0; j < lid; j++) {
        const q = (j + 0.5) / rows * 2 - 1,
          half = Math.round(Math.sqrt(1 - q * q) * e.rx);
        g.fillStyle = j > lid - 3 ? '#c4445a' : j % 6 == 0 ? '#1c050c' : '#4a0e1e'; // helle Lidkante, Falten
        g.fillRect(ex - half * k, ey + (j - e.ry) * k, half * 2 * k, k + 0.5);
      }
    }
  }
  // Funkenschlag: Etwa alle 4 s springt ein kurzer Blitz als Pixelkette über den Stahl
  const spark = t % 4.3;
  if (steelAt && spark < 0.34) {
    const n = Math.floor(t / 4.3),
      f = Math.floor(spark * 24), // Form wechselt mehrmals je Blitz
      m = steelAt,
      len = 90 + hash(n, 3) * 90;
    let sx = m.x0 + hash(n, 1) * (m.x1 - m.x0 - len),
      sy = m.y0 + hash(n, 2) * (m.y1 - m.y0);
    g.globalAlpha = a0 * (1 - spark / 0.4);
    for (let j = 0; j < len / 2; j++) {
      sx += 2;
      sy = clamp(sy + Math.round((hash(j >> 1, n * 9 + f) - 0.5) * 6), m.y0, m.y1);
      g.fillStyle = '#38e8ff';
      g.fillRect(x + Math.round(sx) * k, y + Math.round(sy - 1) * k, 2 * k, 4 * k);
      g.fillStyle = '#f0fdff';
      g.fillRect(x + Math.round(sx) * k, y + Math.round(sy) * k, 2 * k, 2 * k);
    }
    g.globalAlpha = a0;
  }
  // Schleimtropfen lösen sich von den Fadenspitzen und fallen (gestaffelt, ein Tropfen je 3–5 s)
  if (dripsAt)
    dripsAt.forEach((d, i) => {
      const per = 3 + (i % 3),
        p = ((t + i * 1.7) % per) / 1.2; // 1,2 s Fallzeit, danach Pause
      if (p >= 1) return;
      g.globalAlpha = a0 * (1 - p);
      g.fillStyle = '#9cff6a';
      g.fillRect(x + (d.x - 1) * k, y + (d.y + p * p * 26) * k, 2 * k, 2 * k);
    });
  g.restore();
}

/* ---------- Kleines Logo in der Kopfzeile (Fenstermodus) ---------- */

/** Höhe des Logos in der Kopfzeile (CSS-Pixel). */
const LOGO_BAR_H = 48;
/** Zeichnet das Logo in die Kopfzeile, etwa 12 Bilder pro Sekunde, nur wenn die Seite sichtbar ist. */
(function logoBarLoop() {
  const c = document.getElementById('logoBar');
  if (!c) return;
  const g = c.getContext('2d');
  let last = 0;
  const step = now => {
    requestAnimationFrame(step);
    if (now - last < 80 || document.hidden || document.fullscreenElement) return;
    last = now;
    const img = SP.logo.img;
    // Canvas in voller Logo-Auflösung; das CSS zeigt es verkleinert auf die Höhe der Kopfzeile
    if (c.width != img.width || c.height != img.height) {
      c.width = img.width;
      c.height = img.height;
      c.style.width = Math.round((img.width / img.height) * LOGO_BAR_H) + 'px';
      c.style.height = LOGO_BAR_H + 'px';
    }
    g.clearRect(0, 0, c.width, c.height);
    drawLogo(g, 0, 0, 1, now / 1000);
  };
  requestAnimationFrame(step);
})();
