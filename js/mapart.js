/* Biostorm · Grafik der Sternenkarte: Kulisse, Weglinien, Knoten und Abflug der Schiffe.

   Nur Zeichnen, keine Logik: js/starmap.js entscheidet, welche Orte wählbar sind und wer abstimmt, und ruft
   die Funktionen hier aus drawMap() auf. Positionen kommen als Logik-Koordinaten (960 x 640, wie mapPos)
   und werden hier mit lx() auf Spielpixel umgerechnet. Alles läuft über die gx*-Funktionen (js/gfx.js);
   weiche Lichter (gxGlow) kommen nur bei Grafik "Modern" dazu, die Karte muss auch "Klassisch" wirken.

   Stimmung (Phil, 2026-12-10: "atmosphärischer"): Der Kern verseucht die Karte von oben. Sein roter Schein
   und seine Ranken wachsen mit jeder Ebene, die die Piloten ihm näher kommen. Zwei Nebel-Ebenen driften
   verschieden schnell (Tiefe), Sterne funkeln, ein Holo-Raster liegt um den aktuellen Ort. */

/* ---------- Einstellungen ---------- */

/** Farben der Karte: geflogene Wege, wählbare Wege, Holo-Raster, Verderbnis des Kerns. */
const MAPART = {
  flown: '#bff4ff',
  option: '#ffd25e',
  grid: '#7fd8ff',
  rot: '#ff3c64',
  rotDeep: '#5a0a28'
};

/** Feste Sterne der Karte (Logik-Koordinaten), einmal aus dem Zufallswert erzeugt. z = Helligkeit 0..1. */
const MAP_STARS = Array.from({ length: 80 }, (_, i) => ({
  x: hash(i, 701) * 960,
  y: hash(i, 702) * 640,
  z: hash(i, 703)
}));

/* ---------- Kulisse ---------- */

/**
 * Hintergrund der Karte: zwei Nebel-Ebenen mit Parallaxe, die Verderbnis um den Kern (kern = [x, y] in
 * Logik-Koordinaten, k = 0..1 wie nah die Piloten ihm schon sind), funkelnde Sterne und das Holo-Raster
 * um den aktuellen Ort (here = [x, y] oder null).
 */
function mapArtBackdrop(kern, k, here) {
  // Ferne Ebene langsam, nahe Ebene schneller: ergibt Tiefe
  drawStrip(layer('map', 'far'), tt * 2);
  const [kx, ky] = [lx(kern[0]), lx(kern[1])],
    rot = 0.35 + 0.4 * k, // Stärke des roten Scheins
    breathe = 0.9 + 0.1 * Math.sin(tt * 1.3); // langsames Atmen
  gxRadial(
    kx,
    ky,
    (150 + 90 * k) * breathe,
    [
      [0, MAPART.rot],
      [0.35, MAPART.rotDeep],
      [1, '#00000000']
    ],
    rot
  );
  if (BG_GEN.map.mid || LFILE.map_mid) drawStrip(layer('map', 'mid'), tt * 6);
  mapArtTendrils(kx, ky, k);
  // Sterne: helle funkeln, die hellsten bekommen ein kleines Kreuz und (Modern) einen Schein
  for (const s of MAP_STARS) {
    const x = Math.round(lx(s.x)),
      y = Math.round(lx(s.y)),
      tw = 0.55 + 0.45 * Math.sin(tt * (1.5 + s.z * 2) + s.x);
    gxRect(x, y, 1, 1, s.z > 0.75 ? '#e6fbff' : '#9c90d0', s.z > 0.75 ? tw : 0.6);
    if (s.z > 0.93) {
      gxRect(x - 2, y, 5, 1, '#e6fbff', 0.35 * tw);
      gxRect(x, y - 2, 1, 5, '#e6fbff', 0.35 * tw);
      gxGlow(x + 0.5, y + 0.5, 6, '#9fc8ff', 0.3 * tw);
    }
  }
  if (here) mapArtGrid(lx(here[0]), lx(here[1]));
}

/**
 * Ranken der Verderbnis: geschwungene, leicht wogende Linien vom Kern nach außen unten.
 * Mit k wachsen sie (Länge) und werden kräftiger.
 */
function mapArtTendrils(kx, ky, k) {
  const n = 9,
    len = 110 + 120 * k;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.1 + (i * 0.8) / (n - 1)), // Fächer nach unten
      sway = Math.sin(tt * 0.6 + i * 1.7) * 6,
      c = Math.cos(a),
      s = Math.sin(a),
      side = i % 2 ? 1 : -1;
    gxBezier(
      [kx, ky],
      [kx + c * len * 0.35 + sway, ky + s * len * 0.15],
      [kx + c * len * 0.7 + side * 12, ky + s * len * 0.55 + sway],
      [kx + c * len, ky + s * len * 0.7],
      MAPART.rot,
      0.18 + 0.2 * k
    );
  }
}

/** Holo-Raster des Navigationsrechners: konzentrische Ringe und Strahlen um (x, y), sehr schwach. */
function mapArtGrid(x, y) {
  for (let r = 30; r <= 210; r += 30) gxRing(x, y, r, r, MAPART.grid, 0.07);
  // Ein Abtaststrahl läuft langsam im Kreis
  const sweep = tt * 0.5;
  for (let j = 0; j < 24; j++) {
    const a = (j / 24) * TAU,
      lit = Math.max(0, Math.cos(a - sweep)) ** 8;
    gxLine(
      x + Math.cos(a) * 30,
      y + Math.sin(a) * 30,
      x + Math.cos(a) * 210,
      y + Math.sin(a) * 210,
      0.5,
      MAPART.grid,
      0.05 + 0.12 * lit
    );
  }
}

/* ---------- Wege ---------- */

/** Stützpunkt der geschwungenen Weglinie von (x0, y0) nach (x1, y1) (Logik-Koordinaten). */
function mapLaneCtrl(x0, y0, x1, y1) {
  return [(x0 + x1) / 2 + (y1 - y0) * 0.18, (y0 + y1) / 2 - (x1 - x0) * 0.08];
}

/** Punkt auf der Weglinie bei t (0 = Start, 1 = Ziel), quadratische Kurve, Logik-Koordinaten. */
function mapLanePoint(x0, y0, x1, y1, t) {
  const [cx, cy] = mapLaneCtrl(x0, y0, x1, y1),
    u = 1 - t;
  return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
}

/**
 * Weglinie zwischen zwei Orten. state: 'flown' (geflogen, hell mit Schein), 'chosen' (gerade gewählt),
 * 'option' (wählbar: gestrichelt, Lichtpunkte wandern zum Ziel) oder 'dim' (nur angedeutet).
 */
function mapArtLane(a, b, state) {
  const [x0, y0] = a,
    [x1, y1] = b,
    n = 28;
  const col = state == 'flown' ? MAPART.flown : state == 'dim' ? '#ffffff' : MAPART.option;
  for (let i = 0; i < n; i++) {
    // Strichmuster: wählbar lange Striche, angedeutet nur Punkte
    if (state == 'option' && i % 3 == 2) continue;
    if (state == 'dim' && i % 3) continue;
    const [px, py] = mapLanePoint(x0, y0, x1, y1, i / n),
      [qx, qy] = mapLanePoint(x0, y0, x1, y1, (i + 1) / n),
      w = state == 'flown' || state == 'chosen' ? 1.5 : 1,
      alpha = state == 'dim' ? 0.14 : state == 'option' ? 0.6 : 1;
    gxLine(lx(px), lx(py), lx(qx), lx(qy), w, col, alpha);
  }
  if (state == 'flown' || state == 'chosen') {
    // Schein entlang der Linie (Modern) und ein weicher Saum (auch Klassisch)
    for (let i = 0; i < n; i += 2) {
      const [px, py] = mapLanePoint(x0, y0, x1, y1, i / n),
        [qx, qy] = mapLanePoint(x0, y0, x1, y1, (i + 2) / n);
      gxLine(lx(px), lx(py), lx(qx), lx(qy), 4, col, 0.12);
      gxGlowLine(lx(px), lx(py), lx(qx), lx(qy), 4, col, 0.25);
    }
  }
  if (state == 'option' || state == 'chosen') {
    // Lichtpunkte, die zum Ziel wandern
    for (let j = 0; j < 2; j++) {
      const t = (tt * 0.25 + j * 0.5 + (x1 % 7) * 0.1) % 1,
        [px, py] = mapLanePoint(x0, y0, x1, y1, t);
      gxRadial(lx(px), lx(py), 5, [
        [0, '#fff6d0'],
        [1, '#ffd25e00']
      ]);
      gxGlow(lx(px), lx(py), 8, MAPART.option, 0.5);
    }
  }
}

/* ---------- Orte ---------- */

/**
 * Ort auf der Karte: Schein in der Sektorfarbe, bei wählbaren Orten ein Umlaufring mit Mond, darüber das
 * Sektor-Symbol (SP.map_<thema>, js/sectorart.js). r = Radius in Logik-Pixeln, mode: 'choice' (wählbar),
 * 'here' (aktueller Ort), 'past' (geflogen), 'dim' (nicht erreichbar), 'unknown' (noch nie besucht: nur ein
 * dunkler Schatten mit schwachem Rand, den Namen ersetzt starmap.js durch "???"). Der Kern pulsiert bedrohlich rot.
 * Liefert false, wenn kein Symbol da ist (dann zeichnet starmap.js den einfachen Planeten).
 */
function mapArtNode(L, x, y, r, mode) {
  const S = SP['map_' + L.th];
  if (!S) return false;
  const X = lx(x),
    Y = lx(y),
    R = lx(r),
    dim = mode == 'dim',
    big = mode == 'choice' || mode == 'here',
    s = (r * 2.2) / 2 / S.w; // Bildgröße passend zum Knotenradius (Logik-Pixel → Spielpixel)
  if (mode == 'unknown') {
    // Unbekannter Ort: schwarzer Umriss des Symbols, ein kalter Rand und ein langsames Flackern
    gxRadial(X, Y, R * 1.6, [
      [0, '#9c90d022'],
      [1, '#9c90d000']
    ]);
    gxImg(S.img, X - (S.w * s) / 2, Y - (S.h * s) / 2, { w: S.w * s, h: S.h * s, tint: '#05040a', a: 0.9 });
    gxRing(X, Y, R * 0.95, R * 0.95, '#61559a', 0.25 + 0.15 * Math.sin(tt * 2 + x));
    return true;
  }
  // Schein in der Sektorfarbe
  gxRadial(X, Y, R * (big ? 2.3 : 1.7), [
    [0, L.rim + (dim ? '22' : '66')],
    [1, L.rim + '00']
  ]);
  // Kern: pulsierender roter Ring, der ihn bedrohlich wirken lässt
  if (L.th == 'hive') {
    const p = (tt * 0.6) % 1;
    gxRing(X, Y, R * (1.2 + p * 0.8), R * (1.2 + p * 0.8), MAPART.rot, 0.5 * (1 - p));
    gxGlow(X, Y, R * 2.2, MAPART.rot, 0.35);
  }
  // Umlaufring mit Mond (leicht gekippt, Mond läuft vorn hell und hinten blass)
  if (big) {
    const a = tt * 0.9 + x * 0.01,
      rx = R * 1.5,
      ry = R * 0.5;
    gxRing(X, Y, rx, ry, L.rim, 0.45);
    gxRect(
      Math.round(X + Math.cos(a) * rx) - 1,
      Math.round(Y + Math.sin(a) * ry) - 1,
      2,
      2,
      '#ffffff',
      Math.sin(a) > 0 ? 1 : 0.4
    );
  }
  gxImg(S.img, X - (S.w * s) / 2, Y - (S.h * s) / 2, { w: S.w * s, h: S.h * s, a: dim ? 0.4 : 1 });
  if (!dim) gxGlow(X, Y, R * 1.4, L.rim, 0.25);
  return true;
}

/* ---------- Schiffe ---------- */

/**
 * Die Schiffe der Piloten auf der Karte: vor der Wahl schweben sie links und rechts neben dem aktuellen Ort
 * (from), nach der Wahl (go = 0..1) fliegen sie den Weg zum Ziel (to) entlang, mit Triebwerksschein und Spur.
 * players: G.players (Farbe/Lackierung über shipSpriteOf, wenn vorhanden).
 */
function mapArtShips(players, from, to, go) {
  players.forEach((p, i) => {
    if (p.out) return;
    const side = players.length > 1 ? (i ? 1 : -1) : 0,
      bob = Math.sin(tt * 2 + i) * 1.5,
      e = go * go * (3 - 2 * go); // weich anfahren und abbremsen
    let x, y;
    if (go > 0 && to) {
      const [px, py] = mapLanePoint(from[0], from[1], to[0], to[1], e);
      x = lx(px) + side * 10 * (1 - e);
      y = lx(py);
      // Spur hinter dem Schiff
      for (let j = 1; j <= 5; j++) {
        const [tx, ty] = mapLanePoint(from[0], from[1], to[0], to[1], Math.max(0, e - j * 0.03));
        gxRect(lx(tx) + side * 10 * (1 - e) - 1, lx(ty), 2, 2, p.c || '#7fd8ff', 0.5 - j * 0.08);
      }
    } else {
      x = lx(from[0]) + side * 30;
      y = lx(from[1]) + bob;
    }
    const sp = shipSprites(i % 2), // Schiffsform aus dem Hangar (js/meta.js)
      S = Array.isArray(sp) ? sp[2] : sp;
    if (!S) return;
    // Kleiner als im Spiel (Karte), Triebwerksschein darunter
    const k = 0.7;
    gxGlow(x, y + S.h * k * 0.5, 6, p.c || '#7fd8ff', 0.5);
    gxImg(S.img, x - (S.w * k) / 2, y - (S.h * k) / 2, { w: S.w * k, h: S.h * k, tint: shipPaint(i % 2).tint });
  });
}
