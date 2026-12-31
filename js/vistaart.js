/* Biostorm · Bilder der großen Kulissen (gezeichnet in js/vista.js).

   Jede Kulisse hat eine oder mehrere große Grafiken. Im Spiel kommen sie als PNG aus assets/vistas/ (Abschnitt
   vistas in assets/manifest.js, geladen in js/assets.js). Fehlt eine Datei, erzeugt VISTA_MAKE sie hier selbst; das
   dauert bei dieser Größe spürbar, deshalb gibt es die Dateien. Nach Änderungen: node tools/export.mjs vistas/

   Aufbau: je Sektor ein Abschnitt mit den Bild-Erzeugern, am Ende VISTA_MAKE und vistaArt (Zugriff).
   Braucht die Rampen aller Art-Dateien, wird also nach ihnen geladen. Globale Namen beginnen mit vista / VISTA. */

/* ---------- Brutnest: ein Brustkorb, groß wie eine Kathedrale, darin schlägt ein Herz ---------- */

/**
 * Maße des Brustkorbs in Spielpixeln (Bild w x h; x ab der Mitte, y ab der Oberkante):
 * pairs Rippenpaare ab Höhe y0 im Abstand gap, heart Mitte des Herzens, pit halbe Größe der Höhlung um das Herz.
 */
const VISTA_RIBS = { w: 470, h: 500, pairs: 9, y0: 82, gap: 37, heart: { x: 4, y: 232 }, pit: { x: 62, y: 72 } };

/** Rippen vorab auswürfeln, damit keine der anderen gleicht: Ansatz y, Länge, Durchhang, Dicke und Bruchstelle. */
const VISTA_RIB_LIST = [0, 1].flatMap(side =>
  Array.from({ length: VISTA_RIBS.pairs }, (_, i) => {
    const r = n => hash(i * 7 + n, side + 71) - 0.5, // Streuung -0,5 … 0,5
      mid = Math.sin(((i + 1.2) / (VISTA_RIBS.pairs + 1.4)) * Math.PI); // zur Mitte des Korbs am längsten
    return {
      side,
      y: VISTA_RIBS.y0 + i * VISTA_RIBS.gap + r(1) * 9,
      len: 88 + 122 * mid + r(2) * 34,
      sag: 52 + r(3) * 34,
      wide: 6.4 + r(4) * 1.6,
      snapAt: hash(i, side + 7) > 0.8 ? 0.5 + r(5) * 0.2 : 9 // manche Rippe ist abgebrochen
    };
  })
);
/** RGB-Farbe c (0 … 255), mit k abgedunkelt, als Hex-Farbe für mkSpr. */
const vistaHex = (c, k) => '#' + c.slice(0, 3).map(q => Math.round(q * k).toString(16).padStart(2, '0')).join('');
/** Mittellinie der Wirbelsäule: leicht gewunden, das untere Ende biegt zur Seite weg. */
const vistaSpineX = y => 7 * Math.sin(y / 62) + 34 * terSmooth((y - 400) / 130) - 12 * terSmooth((70 - y) / 90);

/** Höhe der Knochen über ihrem Bett bei (x, y); sinkt zu den Enden hin unter den Boden (negativ). */
function vistaRibsBone(x, y) {
  const du = x - vistaSpineX(y),
    au = Math.abs(du),
    side = du < 0 ? 0 : 1;
  // Wirbelsäule: zu beiden Enden schmaler und tiefer im Boden
  const end = Math.min(terSmooth((y - 8) / 90), terSmooth((492 - y) / 110)),
    size = 0.55 + 0.45 * end,
    n = y / 18.5,
    f = (n % 1) - 0.5,
    lean = (hash(Math.floor(n), 5) - 0.5) * 0.3; // jeder Wirbel sitzt etwas schief
  let h = Math.max(
    ell(du, f + (du / 60) * lean, 0, 0, 10 * size, 0.5, 11),
    ell(au, f, 11 * size, 0.1, 9 * size, 0.24, 7),
    ell(du, f, 0, 0.1, 4 * size, 0.55, 14)
  );
  h = h ? h - 9 * (1 - end) : -20;
  // Rippen: Bögen nach außen unten, deren Spitzen im Gewebe verschwinden
  for (const r of VISTA_RIB_LIST) {
    const k = au / r.len;
    if (r.side != side || k > 1.1) continue;
    // Bruchkante gesplittert statt glatt
    if (k > r.snapAt + 0.09 * (vnoise(y * 0.9, r.y) - 0.5) + 0.05 * (vnoise(y * 0.35, r.y + 9) - 0.5)) continue;
    const mid = r.y - 9 * Math.sin(Math.min(1, k) * Math.PI) + r.sag * k ** 2.6 + 5 * (vnoise(k * 5, r.y) - 0.5),
      slope = (r.sag * 2.6 * k ** 1.6 - 9 * Math.PI * Math.cos(Math.min(1, k) * Math.PI)) / r.len,
      half = r.wide * (1 - 0.45 * k) * (0.9 + 0.25 * vnoise(k * 9, r.y + 3)) * Math.hypot(1, slope),
      q = 1 - ((y - mid) / half) ** 2;
    if (q > -3) h = Math.max(h, (q > 0 ? Math.sqrt(q) : q * 0.7) * 9 * (1 - 0.35 * k) - 11 * terSmooth((k - 0.55) / 0.5) - 7 * (1 - end) * (1 - k));
  }
  return h;
}

/**
 * Brustkorb von oben, im Brutnest versunken: Knochen ragen nur dort heraus, wo sie höher liegen als das Gewebe.
 * Das Gewebe schwappt als Wulst an ihnen hoch, Ranken wie im Boden (bgTendril) wachsen darüber, und zum Rand
 * hin löst sich alles in den Boden auf. Liegt als Einzelbild auf der mittleren Bodenebene (m7Decal).
 */
function vistaRibsArt() {
  const { w, h, heart, pit } = VISTA_RIBS;
  // Deckkraft a (0 … 1) mit Bayer-Muster statt weichem Verlauf, wie die übrigen Übergänge im Spiel
  const dither = (a, x, y) => a > BAY[(y & 3) * 4 + (x & 3)] + 0.5;
  return mkSpr(
    w,
    h,
    (u, v) => {
      const X = (u * w) / 2,
        Y = ((v + 1) * h) / 2,
        fx = Math.floor((X + w / 2) * PXS),
        fy = Math.floor(Y * PXS),
        // Gewebe: grobe Wellen, die Knochen stellenweise ganz verschlucken, dazu feine Falten
        soil = 15 * vnoise(X / 36 + 20, Y / 30) + 3 * vnoise(X / 9 + 5, Y / 9) - 3.5,
        bone = vistaRibsBone(X, Y) - soil,
        // Wie weit innen im Korb: 1 Mitte, 0 Rand; der Rand ist ausgefranst
        rim = Math.hypot(X / 215, (Y - 245) / 238) + 0.5 * (vnoise(X / 38 + 3, Y / 38) - 0.5) + 0.16 * (vnoise(X / 9, Y / 9 + 40) - 0.5),
        inside = clamp((0.98 - rim) / 0.4, 0, 1),
        hole = Math.hypot((X - heart.x) / pit.x, (Y - heart.y) / pit.y) + 0.35 * (vnoise(X / 13, Y / 13 + 8) - 0.5);
      // Ranken über den Knochen, vor allem an Kopf- und Schwanzende; laufen spitz aus
      const cover = clamp(1.15 - Math.abs(rim - 0.72) / 0.34, 0, 1) * terSmooth((hole - 1) / 0.4),
        r = cover > 0 ? bgTendril(X + 240, Y + 60, 480, 640, 29) : null;
      if (r && r.t > 1 - cover) return Pt(14 + Math.sqrt(r.t) * 5, RAMP.flesh, { t: -1.6 });
      // Knochen: dunkel, fleckig, am Übergang zum Gewebe blutig
      if (bone > 0) {
        const stain = vnoise(X / 11, Y / 11);
        if (bone < 1.3) return Pt(5 + bone, RAMP.flesh, { t: -1.6 });
        return Pt(5 + bone, stain > 0.84 ? MK_BRUISE : RAMP.bone, { t: -1.5 - (stain > 0.55 ? 0.6 : 0) - 0.8 * vnoise(X / 3, Y / 3) });
      }
      // Wulst: schmaler Saum aus Fleisch, der am Knochen hochschwappt
      if (bone > -1.8) return Pt(5 + bone * 1.1, RAMP.flesh, { t: -1.9 });
      // Darüber gewachsener Boden: dieselben Schuppen wie im Nest (bioFar), sie verschlucken die Knochen
      if (bone > -13 && hole > 1 && dither(clamp((bone + 13) / 7, 0, 1) * (0.25 + inside * 1.5), fx, fy)) {
        const c = bioFar(X + 240, Y + 40, fx, fy, 480, 640);
        return { h: 1, c: vistaHex(c, 0.62) };
      }
      if (inside <= 0) return null;
      if (hole < 1) {
        // Höhlung mit Blick auf das Herz: nur ein Schattenrand und einzelne gespannte Sehnen
        const sinew = Math.abs(vnoise(X / 26 + 4, Y / 60 + 2) - 0.5);
        if (sinew < 0.03) return Pt(3, RAMP.flesh, { t: -1.5 });
        return hole > 0.72 ? { h: 0.5, c: '#050103', a: Math.round(210 * ((hole - 0.72) / 0.28)) || 1 } : null;
      }
      // Zwischen den Rippen: eingesunkene Haut mit dunklen Adern, sonst der Boden im Schatten des Korbs
      const skin = vnoise(X / 30 + 3, Y / 24) + 0.25 * (vnoise(X / 7, Y / 7) - 0.5);
      if (skin > 0.5 && dither((skin - 0.5) * 6 * inside, fx, fy)) {
        const vein = Math.abs(vnoise(X / 21 + 9, Y / 21) - 0.5) < 0.03;
        return Pt(1 + skin * 4 + (vein ? 1 : 0), vein ? MK_VEIN : RAMP.flesh, { t: vein ? 0 : -2.3 });
      }
      return { h: 0.5, c: '#050103', a: Math.round(150 * inside) || 1 };
    },
    null
  );
}

/** Herz im Brustkorb: Muskel mit Kranzadern und Gefäßstümpfen. */
function vistaHeartArt() {
  return mkSpr(120, 140, (u, v) => {
    const body = Math.max(ell(u, v, -0.18, -0.05, 0.6, 0.62, 26), ell(u, v, 0.26, -0.1, 0.56, 0.55, 24), ell(u, v, 0.05, 0.3, 0.46, 0.62, 24)),
      tube = Math.max(
        (sprLimb(u, v, [[-0.2, -0.4], [-0.3, -0.75], [-0.62, -0.95]], 0.17, 15, 0.8) || { h: 0 }).h,
        (sprLimb(u, v, [[0.2, -0.4], [0.24, -0.8], [0.6, -0.98]], 0.15, 13, 0.8) || { h: 0 }).h,
        (sprLimb(u, v, [[0.5, 0], [0.85, 0.1], [0.98, 0.4]], 0.1, 9, 0.7) || { h: 0 }).h
      );
    if (!body) return Pt(tube, RAMP.flesh, { t: -1 });
    const vein = Math.abs(Math.sin(u * 5 + v * 3 + vnoise(u * 5, v * 5) * 5)) < 0.1;
    return Pt(body + (vein ? 2 : 0), vein ? RAMP.red : RAMP.flesh, { t: vein ? 1 : 0 });
  });
}

/* ---------- Tiefenschlund: ein Schlundwal, länger als das Bild, gleitet unter den Schiffen hindurch ---------- */

/** Halbe Breite des Walleibs an v (-1 Maul … 1 Schwanz). */
function vistaWhaleHalf(v) {
  const k = (v + 1) / 2;
  return k < 0.2 ? 0.46 * Math.sqrt(Math.max(0, 1 - (1 - k / 0.2) ** 2)) ** 0.8 : 0.46 * (1 - terSmooth((k - 0.2) / 0.72)) + 0.035;
}
/** Leuchtpunkte entlang des Rückens: [u, v, Größe], auch für die Lichter beim Zeichnen. */
const VISTA_WHALE_DOTS = [];
for (let i = 0; i < 26; i++) {
  const v = -0.74 + i * 0.058;
  for (const s of [-1, 1]) {
    VISTA_WHALE_DOTS.push([s * vistaWhaleHalf(v) * 0.72, v, i % 4 == 0 ? 1 : 0]);
    if (i % 2) VISTA_WHALE_DOTS.push([s * vistaWhaleHalf(v) * 0.36, v + 0.02, 0]);
  }
}
/** Wal von oben: breites Maul mit Nadelzähnen, Kiemenfurchen, Brustflossen, Schwanzfluke, Leuchtpunkt-Reihen. */
function vistaWhaleArt() {
  return mkSpr(300, 520, (u, v) => {
    const half = vistaWhaleHalf(v),
      du = Math.abs(u);
    for (const [a, b, big] of VISTA_WHALE_DOTS)
      if (Math.hypot((u - a) * 150, (v - b) * 260) < (big ? 2.6 : 1.3)) return { h: 30, c: big ? '#c8fff4' : '#4fc8b8' };
    // Maul: offener Spalt vorn, davor Nadelzähne
    const jaw = -0.9 + 0.75 * du * du;
    if (du < half * 0.9 && v > jaw - 0.05 && v < jaw + 0.045) {
      const tooth = Math.abs((((u + 1) * 34) % 1) - 0.5);
      if (tooth < 0.32 * (1 - (v - jaw + 0.05) / 0.095)) return Pt(12, RAMP.bone, { t: 0 });
      return Pt(1, RAMP.abyss, { t: -3 });
    }
    if (du < half && v < 0.92) {
      const h = Math.sqrt(1 - (du / half) ** 2) * 46 * (0.4 + half * 1.5),
        // Kiemenfurchen hinter dem Kopf, Falten auf dem Rücken
        gill = v > -0.66 && v < -0.36 && du > half * 0.5 && ((v + du * 0.35) * 22) % 1 > 0.72,
        ridge = du < 0.03 && (v * 30) % 1 > 0.3,
        scar = Math.abs(vnoise(u * 6 + 4, v * 14) - 0.5) < 0.02;
      if (gill) return Pt(h - 3, RAMP.abyss, { t: -3 });
      if (ridge) return Pt(h + 4, RAMP.teal, { t: 0 });
      return Pt(h * (0.92 + 0.12 * vnoise(u * 18, v * 30)), scar || vnoise(u * 9, v * 26) + 0.5 * vnoise(u * 30, v * 60) > 1.12 ? RAMP.teal : RAMP.abyss, { t: -1 });
    }
    // Brustflossen (weit nach hinten geschwungen) und zweites, kleines Paar
    const fin = (a, b, len, wd) => {
        const k = (du - a) / len;
        if (k < 0 || k > 1) return 0;
        const mid = b + 0.3 * k * k,
          w = wd * (1 - k) ** 0.7 + 0.004;
        return Math.abs(v - mid) < w ? (1 - Math.abs(v - mid) / w) * 9 + 3 : 0;
      },
      f = Math.max(fin(0.36, -0.42, 0.62, 0.12), fin(0.16, 0.24, 0.32, 0.05));
    if (f) return Pt(f, ((v - du * 0.5) * 40) % 1 > 0.75 ? RAMP.teal : RAMP.abyss, { t: 0 });
    // Fluke
    const kf = du / 0.62,
      mf = 0.84 + 0.1 * kf * kf;
    if (kf < 1 && Math.abs(v - mf) < 0.055 * (1 - kf) ** 0.6 + 0.004) return Pt(8 * (1 - kf) + 3, RAMP.teal, { t: -1 });
    return null;
  });
}

/* ---------- Schiffsfriedhof: ein toter Schlachtkreuzer, der im Vorbeiziehen zerbricht ---------- */

/** Fenster des Kreuzers: [u, v], Lichter flackern beim Zeichnen. */
const VISTA_WINDOWS = [];
for (let i = 0; i < 90; i++) VISTA_WINDOWS.push([(hash(i, 1) * 2 - 1) * 0.5, hash(i, 2) * 1.8 - 0.9]);
/** Halbe Breite des Rumpfs an v (-1 Bug … 1 Heck), kantig gestuft. */
function vistaHullHalf(v) {
  if (v < -0.62) return 0.12 + ((v + 1) / 0.38) * 0.24;
  if (v < -0.2) return 0.42;
  if (v < 0.12) return 0.3;
  if (v < 0.66) return 0.56;
  return 0.4;
}
/** Bruchkante quer durch den Rumpf (gezackt), v an Stelle u. */
const vistaCrack = u => -0.03 + 0.09 * (vnoise(u * 7 + 2, 3) - 0.5) * 2 + 0.035 * (hash(Math.floor(u * 28), 5) - 0.5) * 2;
/** Kreuzer von oben; half 0 = Bugteil, 1 = Heckteil. */
function vistaWreckArt(half) {
  return mkSpr(270, 540, (u, v) => {
    const c = vistaCrack(u);
    if (half ? v < c : v > c) return null;
    const du = Math.abs(u),
      w = vistaHullHalf(v),
      nearCrack = Math.abs(v - c);
    // Geschütztürme mit Rohren auf der Mittellinie
    for (const tv of [-0.5, -0.27, 0.27, 0.48]) {
      const r = Math.hypot(u * 135, (v - tv) * 270);
      if (r < 19) return Pt(26 + Math.sqrt(1 - (r / 19) ** 2) * 9, RAMP.hull, { t: r > 15 ? -1 : 1 });
      if (Math.abs(du - 0.05) < 0.018 && v < tv && v > tv - 0.13) return Pt(28, RAMP.metal, { t: -1 });
    }
    // Brücke am Heck
    if (du < 0.17 && v > 0.62 && v < 0.82) {
      const top = du < 0.1 && v > 0.66 && v < 0.77;
      return Pt(top ? 38 : 31, RAMP.hull, { t: (v * 120) % 4 < 1 ? -2 : 1 });
    }
    // Triebwerksglocken
    if (v > 0.86) {
      for (const e of [-0.27, 0, 0.27]) {
        const r = Math.abs(u - e) / 0.1;
        if (r < 1 && v < 0.98) return Pt(16 * Math.sqrt(1 - r * r) + 3, RAMP.scorch, { t: ((v * 60) | 0) % 2 ? -1 : 0 });
      }
      if (v > 0.9) return null;
    }
    if (du > w) {
      // Ausleger und abgerissene Masten an den Seiten
      const boom = (v > 0.3 && v < 0.36) || (v > -0.44 && v < -0.41);
      return boom && du < 0.86 - 0.1 * hash(Math.floor(v * 40), u > 0 ? 1 : 0) ? Pt(8, RAMP.rust, { t: -1 }) : null;
    }
    // Rumpfplatten: Raster mit Fugen, Löchern (Spanten sichtbar) und Rostfahnen
    const X = Math.floor((u + 1) * 135),
      Y = Math.floor((v + 1) * 270),
      px = Math.floor(X / 18),
      py = Math.floor(Y / 26),
      seam = X % 18 == 0 || Y % 26 == 0,
      hole = vnoise(u * 5 + 11, v * 10 + 2) > 0.77 || nearCrack < 0.018 * vnoise(u * 30, 2),
      edge = (1 - du / w) * w * 135,
      h = Math.min(22, 8 + edge * 0.9) + (hash(px, py) > 0.6 ? 2 : 0);
    if (hole) return X % 9 < 2 || Y % 13 < 2 ? Pt(9, RAMP.rust, { t: 0 }) : Pt(2, RAMP.hull, { t: -4 });
    if (seam) return Pt(h - 1.5, RAMP.hull, { t: -2 });
    const rust = vnoise(u * 9, v * 5 + 7) + 0.25 * vnoise(u * 40, v * 9);
    return Pt(h, nearCrack < 0.06 ? RAMP.scorch : rust > 0.82 ? RAMP.rust : RAMP.hull, { t: hash(px * 3, py) > 0.75 ? 1 : 0 });
  });
}

/* ---------- Singularität: ein Planet, den das Loch in Scherben reißt ---------- */

/** Größe des Planeten (Spielpixel) und Mittelpunkte seiner Scherben in u, v. */
const VISTA_PLANET = { size: 280, shards: [] };
for (let i = 0; i < 13; i++) {
  const a = i * 2.4,
    r = 0.24 * Math.sqrt(i);
  VISTA_PLANET.shards.push([Math.cos(a) * r, Math.sin(a) * r]);
}
/** Nächste Scherbe zu (u, v) und Abstand zur Bruchlinie (klein = am Rand der Scherbe). */
function vistaShardAt(u, v) {
  const wu = u + 0.09 * (vnoise(u * 6, v * 6) - 0.5) * 2,
    wv = v + 0.09 * (vnoise(u * 6 + 9, v * 6) - 0.5) * 2;
  let i0 = 0,
    d0 = 9,
    d1 = 9;
  VISTA_PLANET.shards.forEach(([a, b], i) => {
    const d = Math.hypot(wu - a, wv - b);
    if (d < d0) [d1, d0, i0] = [d0, d, i];
    else if (d < d1) d1 = d;
  });
  return [i0, d1 - d0];
}
/** Alle Scherben als eigene Bilder: Kruste mit Kratern und Schluchten, Bruchkanten glühen vom Erdinneren. */
function vistaPlanetArt() {
  const S = VISTA_PLANET.size,
    box = 0.44; // halbe Kantenlänge eines Scherbenbilds in u, v
  return VISTA_PLANET.shards.map(([a, b], i) =>
    mkSpr(Math.round(S * box), Math.round(S * box), (p, q) => {
      const u = a + p * box,
        v = b + q * box,
        r = Math.hypot(u, v);
      if (r > 0.97) return null;
      const [id, d] = vistaShardAt(u, v);
      if (id != i || d < 0.012) return null;
      if (d < 0.035) return { h: 20, c: d < 0.022 ? '#ffd890' : '#e8702a' };
      if (d < 0.06) return Pt(30, RAMP.disk, { t: -1 });
      const land = vnoise(u * 5 + 20, v * 5) * 0.65 + vnoise(u * 13, v * 13) * 0.35,
        crater = vnoise(u * 9 + 50, v * 9),
        h = Math.sqrt(1 - r * r) * 60 + land * 10 - (crater > 0.76 ? 5 : 0);
      return Pt(h, land > 0.56 ? RAMP.umbra : land > 0.4 ? RAMP.hull : RAMP.storm, { t: crater > 0.76 ? -1 : 0 });
    })
  );
}

/* ---------- Station Kerberos: ein Dockring, der sich unter den Schiffen dreht ---------- */

/** Dockring von oben: Außenring mit Warnstreifen, sechs Gitterarme, Innenring, Nabe; dazwischen angedockte Schiffe. */
function vistaDockArt() {
  return mkSpr(400, 400, (u, v) => {
    const r = Math.hypot(u, v),
      an = Math.atan2(v, u) + Math.PI,
      sixth = TAU / 6,
      a6 = ((an + sixth / 2) % sixth) - sixth / 2, // Winkel zum nächsten Gitterarm
      across = Math.abs(r * Math.sin(a6)); // Abstand quer zum Arm
    if (r > 0.98) return null;
    // Außenring: Platten mit Fugen, Fensterband, stellenweise Warnstreifen
    if (r > 0.78) {
      const seg = (an / TAU) * 48,
        plate = hash(Math.floor(seg), r > 0.88 ? 1 : 0),
        edge = Math.min(r - 0.78, 0.98 - r) * 200,
        h = Math.min(18, 6 + edge * 1.6) + (plate > 0.7 ? 2 : 0);
      if (seg % 1 < 0.05 || Math.abs(r - 0.88) < 0.004) return Pt(h - 3, RAMP.kerbHide, { t: -2 });
      if (r > 0.93 && Math.floor(seg / 4) % 3 == 0) return Pt(h, (an * 40 + r * 60) % 2 < 1 ? RAMP.hazard : RAMP.kerbHide, { t: -1 });
      return Pt(h, plate > 0.86 ? RAMP.scorch : RAMP.kerbHide, { t: plate > 0.5 ? 0 : -1 });
    }
    // Nabe mit Linse, davor drei Klauen (Zeichen der Station)
    if (r < 0.25) {
      if (r < 0.07) return { h: 40, c: r < 0.035 ? '#ff8a6a' : '#a81c14' };
      const claw = Math.abs(((an / TAU) * 3) % 1 - 0.5) < 0.09 && r < 0.2;
      return Pt(24 + Math.sqrt(1 - (r / 0.25) ** 2) * 16 + (claw ? 5 : 0), RAMP.kerbHide, { t: claw ? 1 : r > 0.21 ? -2 : 0 });
    }
    // Gitterarme: zwei Holme und Kreuzstreben
    if (across < 0.05) {
      const brace = Math.abs((((r * 14) % 1) - 0.5) * 0.09) - Math.abs(across - 0.025);
      return across > 0.036 || Math.abs(brace) < 0.007 ? Pt(12, RAMP.metal, { t: -1 }) : null;
    }
    // Innenring
    if (r > 0.45 && r < 0.53) return Pt(10 + Math.min(r - 0.45, 0.53 - r) * 160, RAMP.kerbHide, { t: (an * 24) % 1 < 0.1 ? -2 : 0 });
    // Angedockte Schiffe: Bug zeigt zur Nabe, je Feld zwei Plätze, manche leer
    const slot = (an / TAU) * 18,
      id = Math.floor(slot),
      k = (0.78 - r) / 0.2,
      side = Math.abs(((slot % 1) - 0.5) * (TAU / 18) * r);
    if (id % 3 != 0 && hash(id, 4) > 0.25 && k > 0 && k < 1) {
      const half = k < 0.25 ? 0.055 : k < 0.45 ? 0.034 : 0.044 * (1 - (k - 0.45) / 0.55);
      if (side < half) return Pt(9 + (1 - side / half) * 9, k < 0.12 ? RAMP.scorch : RAMP.metal, { t: side < 0.008 ? 1 : -1 });
    }
    return null;
  });
}

/* ---------- Befallener Kern: ein riesiges Auge, das erwacht und den Schiffen nachsieht ---------- */

/** Halbe Höhe des Lidspalts (Spielpixel) im Abstand x von der Mitte; Spalt 260 breit, 150 hoch. */
const vistaSlit = x => 76 * Math.max(0, 1 - (Math.abs(x) / 130) ** 2) ** 0.8;
/** Augenhöhle: Fleischwulst mit mandelförmigem Loch, Dornenkranz, Adern und Pusteln. */
function vistaSocketArt() {
  return mkSpr(430, 350, (u, v) => {
    const x = u * 215,
      y = v * 175,
      slit = vistaSlit(x),
      ay = Math.abs(y);
    if (Math.abs(x) < 130 && ay < slit) return null; // Loch: darunter liegen Lider und Augapfel
    const an = Math.atan2(v, u),
      r = Math.hypot(u, v),
      rim = 0.72 + 0.07 * (vnoise(an * 3 + 20, 2) - 0.5) + 0.03 * Math.sin(an * 9);
    if (r < rim) {
      const rise = Math.max(0, 1 - Math.hypot(Math.max(0, Math.abs(x) - 118), ay - slit) / 26), // Wulst um den Spalt
        n = vnoise(u * 12 + 5, v * 11),
        vein = Math.abs(vnoise(u * 7 + 31, v * 7) - 0.5) < 0.022,
        fold = Math.sin(ay * 0.42 + Math.abs(x) * 0.05) * 2 * rise,
        pus = vnoise(u * 15 + 70, v * 13) > 0.87;
      return Pt(10 + 16 * Math.sqrt(1 - (r / rim) ** 2) + rise * 12 + fold + n * 5, pus ? RAMP.nestPus : vein ? RAMP.nestBruise : RAMP.nestHive, {
        t: pus ? 0 : vein ? 1 : rise > 0.8 ? 1 : 0
      });
    }
    // Dornenkranz: lange Stacheln, die sich zum Rand hin krümmen
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + (hash(i, 8) - 0.5) * 0.16,
        len = 0.84 + 0.15 * hash(i, 2),
        s = sprSpike(u, v, Math.cos(a) * 0.66, Math.sin(a) * 0.66, Math.cos(a + 0.09) * len, Math.sin(a + 0.09) * len, 0.045, 14);
      if (s) return Pt(s, r > 0.86 ? RAMP.bone : RAMP.nestHive, { t: 0 });
    }
    return null;
  });
}
/** Lid (dir -1 oben, 1 unten): halbe Mandel, die beim Öffnen unter die Wulst gleitet. */
function vistaLidArt(dir) {
  return mkSpr(264, 80, (u, v) => {
    const x = u * 132,
      y = dir < 0 ? 40 - v * 40 : 40 + v * 40; // Abstand von der Mittellinie (0 … 80)
    if (y > vistaSlit(x * 0.985) + 3) return null;
    const crease = (y * 0.13 + Math.abs(x) * 0.012) % 1 < 0.14,
      vein = Math.abs(vnoise(x * 0.05 + 9, y * 0.07 + dir) - 0.5) < 0.03;
    return Pt(12 + Math.sqrt(Math.max(0, 1 - (y / 84) ** 2)) * 18 - (crease ? 3 : 0), y < 4 ? RAMP.nestBruise : vein ? RAMP.nestBruise : RAMP.nestHive, { t: y < 4 ? 1 : 0 });
  });
}
/** Augapfel: vergilbt, von roten Adern durchzogen. */
function vistaBallArt() {
  return mkSpr(270, 160, (u, v) => {
    if (u * u + v * v > 1) return null;
    const an = Math.atan2(v, u),
      r = Math.hypot(u, v),
      vein = Math.abs(vnoise(an * 7 + 40, r * 5) - 0.5) < 0.05 * r;
    return Pt(Math.sqrt(1 - r * r) * 40, vein ? RAMP.red : RAMP.nestSick, { t: vein ? -1 : -1 });
  });
}
/** Iris mit Schlitzpupille. */
function vistaIrisArt() {
  return mkSpr(116, 116, (u, v) => {
    const r = Math.hypot(u, v),
      an = Math.atan2(v, u);
    if (r > 0.98) return null;
    if (Math.abs(u) < 0.2 * Math.sqrt(Math.max(0, 1 - (v / 0.86) ** 2))) return { h: 12, c: '#050207' };
    const ray = vnoise(an * 16 + 60, r * 3);
    return Pt(12 + 6 * (1 - r) + ray * 3, r > 0.88 ? RAMP.nestBruise : ray > 0.62 ? RAMP.red : RAMP.crust, { t: r < 0.5 ? 0 : -1 });
  });
}

/* ---------- Frostschweif: ein Ungeheuer, im Gletscher eingefroren ---------- */

/** Mittelpunkte der Augen in u, v (auch für die Lichter beim Zeichnen). */
const VISTA_BEAST_EYES = [[0.13, 0.03], [0.2, -0.1]];
/** Ungeheuer von vorn oben: gehörnter Langschädel, offenes Maul, zwei Arme mit Krallen, dahinter das Rückgrat. */
function vistaBeastArt() {
  return mkSpr(420, 480, (u, v) => {
    const du = Math.abs(u),
      n = vnoise(u * 14, v * 16),
      ps = [];
    // Augenhöhlen
    for (const [a, b] of VISTA_BEAST_EYES) if (Math.hypot((du - a) * 1.1, v - b) < 0.04) return { h: 20, c: '#03060c' };
    // Schädel: breite Stirn, lange Schnauze
    const half = v < -0.02 ? 0.3 * Math.sqrt(Math.max(0, 1 - ((v + 0.02) / 0.24) ** 2)) : 0.3 - 0.36 * terSmooth((v + 0.02) / 0.5) * 0.5;
    if (v > -0.26 && v < 0.46 && du < half) {
      const jaw = 0.16 + du * 0.4; // Maul öffnet sich nach unten
      if (v > jaw && du < half - 0.03) {
        const tooth = Math.abs(((v * 26) % 1) - 0.5) * 0.09;
        if (du > half - 0.03 - tooth * 1.6) return Pt(22, RAMP.frost, { t: 0 });
        return Pt(3, RAMP.rime, { t: -2 });
      }
      const brow = v < 0 && Math.abs(v + 0.05 + du * 0.3) < 0.02 ? 6 : 0;
      ps.push(Pt(20 + Math.sqrt(1 - (du / half) ** 2) * 30 + brow + n * 4, RAMP.rimeFlesh, { t: Math.abs(vnoise(u * 9, v * 9 + 7) - 0.5) < 0.03 ? -2 : 0 }));
    }
    // Hörner: weit geschwungen, geringelt
    const horn = sprLimb(du, v, [[0.2, -0.16], [0.46, -0.3], [0.62, -0.16], [0.6, 0.06]], 0.07, 22, 0.12);
    if (horn) ps.push(Pt(horn.h + 8 + ((horn.t * 26) % 1 > 0.6 ? 2 : 0), RAMP.frost, { t: -1 }));
    // Rückgrat und Rippen nach oben ins Eis
    if (v < -0.2) {
      const w = ((v + 1) * 13) % 1;
      ps.push(Pt(ell(du, w - 0.5, 0, 0, 0.07, 0.45, 20), RAMP.rimeBruise, { t: 0 }));
      const rib = (v + du * du * 0.7 + 1.2) * 9,
        env = 0.52 * Math.sin(clamp((v + 1.05) / 0.9, 0, 1) * Math.PI) ** 0.5;
      if (du < env && Math.abs((rib % 1) - 0.5) < 0.2 && v > -0.96) ps.push(Pt(11 * (1 - du / (env + 0.1)) + 3, RAMP.rimeBruise, { t: 0 }));
    }
    // Arme und Krallen: greifen nach vorn
    const arm = sprLimb(du, v, [[0.34, -0.52], [0.76, -0.34], [0.84, 0.14], [0.66, 0.42]], 0.11, 26, 0.6);
    if (arm) ps.push(Pt(arm.h + n * 4, RAMP.rimeFlesh, { t: Math.abs(vnoise(u * 11 + 3, v * 11) - 0.5) < 0.03 ? -2 : 0 }));
    for (let i = 0; i < 4; i++) {
      const s = sprSpike(du, v, 0.58 + i * 0.055, 0.42, 0.42 + i * 0.13, 0.78 - Math.abs(i - 1.5) * 0.05, 0.036, 18);
      if (s) ps.push(Pt(s + 6, RAMP.frost, { t: 0 }));
    }
    const best = Un(...ps);
    if (!best) return null;
    // Trübes Eis davor: Schlieren verdecken einzelne Stellen
    const veil = vnoise(u * 4 + 12, v * 9 + 3) * 0.7 + vnoise(u * 16, v * 30) * 0.3;
    return veil > 0.7 ? Pt(best.h * 0.35 + 6, RAMP.rime, { t: 1 }) : best;
  });
}

/* ---------- Glutschmiede: ein Riesenschwert unter zwei Schmiedehämmern ---------- */

/** Schwert von oben, Spitze nach unten: dornige Parierstange, Hohlkehle mit Runen. */
function vistaSwordArt() {
  return mkSpr(300, 560, (u, v) => {
    const du = Math.abs(u),
      X = u * 150,
      Y = v * 280;
    // Griff und Knauf
    if (v < -0.72) {
      const knob = ell(X, Y, 0, -258, 20, 20, 24);
      if (knob) return Pt(knob + 4, RAMP.iron, { t: 0 });
      return Math.abs(X) < 11 && v > -0.95 ? Pt(8 + Math.sqrt(121 - X * X), RAMP.smeltHide, { t: (Y + X * 0.6 + 600) % 9 < 2 ? -2 : 0 }) : null;
    }
    // Parierstange mit Dornen
    const bar = sprLimb(du, v, [[0, -0.69], [0.5, -0.67], [0.92, -0.76]], 0.055, 26, 0.3),
      thorn = Math.max(sprSpike(du, v, 0.46, -0.68, 0.58, -0.55, 0.05, 16), sprSpike(du, v, 0.72, -0.7, 0.84, -0.6, 0.04, 13));
    if (bar) return Pt(bar.h + 10, RAMP.iron, { t: 0 });
    if (thorn) return Pt(thorn, RAMP.iron, { t: 0 });
    // Klinge: zwei Schneiden, Grat, Hohlkehle; Scharten am Rand
    const half = (v < 0.62 ? 78 - 12 * (v + 0.7) : 62.2 * (1 - ((v - 0.62) / 0.38) ** 1.4)) - 5 * Math.max(0, vnoise(Y * 0.09, u > 0 ? 3 : 8) - 0.72) * 4;
    if (Math.abs(X) > half) return null;
    if (Math.abs(X) < 15 && v < 0.5) {
      const cell = Math.floor((Y + 280) / 26),
        gy = ((Y + 280) % 26) / 26 - 0.5,
        rune = Math.abs(gy) < 0.3 && (Math.abs(X - (hash(cell, 1) - 0.5) * 16) < 1.5 || Math.abs(gy * 20 - (hash(cell, 2) - 0.5) * X * 1.4) < 1.5);
      return rune ? { h: 6, c: '#e8702a' } : Pt(6 + Math.abs(X) * 0.3, RAMP.basalt, { t: -1 });
    }
    return Pt(Math.min(half - Math.abs(X), 22) * 0.9 + 6, RAMP.iron, { t: vnoise(X * 0.05, Y * 0.2) > 0.6 ? 0 : -1 });
  });
}
/** Schmiedehammer von oben: Kopf rechts, Stiel nach links in die Wand. */
function vistaHammerArt() {
  return mkSpr(270, 120, (u, v) => {
    const X = u * 135,
      Y = v * 60;
    if (X > 44 && X < 128 && Math.abs(Y) < 54) {
      const e = Math.min(X - 44, 128 - X, 54 - Math.abs(Y)),
        bolt = Math.hypot(Math.abs(X - 86) - 28, Math.abs(Y) - 38) < 5;
      return Pt(Math.min(26, 10 + e * 1.7) + (bolt ? 4 : 0), bolt ? RAMP.iron : RAMP.basalt, { t: Math.abs(Y) > 17 && Math.abs(Y) < 24 ? -2 : bolt ? 1 : 0 });
    }
    for (const s of [-1, 1]) {
      const spike = sprSpike(X, Y, 86, s * 50, 86, s * 60, 9, 12);
      if (spike) return Pt(spike, RAMP.iron, { t: 1 });
    }
    if (X <= 44 && Math.abs(Y) < 15) return Pt(8 + Math.sqrt(1 - (Y / 15) ** 2) * 13, RAMP.iron, { t: (X + 200) % 34 < 5 ? 1 : -1 });
    return null;
  });
}

/* ---------- Sonnenkorona: das Gerippe eines sechsflügligen Seraphs ---------- */

/** Flügel des Seraphs: [Ansatz v, Ellbogen, Handgelenk, Zahl der Schwungknochen, Länge]. */
const VISTA_WINGS = [
  [-0.3, [0.42, -0.62], [0.84, -0.72], 10, 0.62],
  [-0.2, [0.46, -0.22], [0.9, -0.12], 9, 0.5],
  [-0.08, [0.3, 0.16], [0.5, 0.4], 7, 0.44]
];
/** Seraph von oben: Schädel, Brustkorb, drei Flügelpaare aus Knochen, Blattgold an den Gelenken. */
function vistaSeraphArt() {
  return mkSpr(450, 430, (u, v) => {
    const du = Math.abs(u),
      ps = [];
    // Schädel mit leeren Höhlen
    const sk = ell(du, v, 0, -0.56, 0.1, 0.13, 26);
    if (Math.hypot(du - 0.042, (v + 0.55) * 0.9) < 0.026) return { h: 30, c: '#120704' };
    if (du < 0.012 && Math.abs(v + 0.49) < 0.02) return { h: 30, c: '#120704' };
    if (sk) ps.push(Pt(sk + 10, RAMP.glareBone, { t: v > -0.47 && (u * 60 + 60) % 1 > 0.7 ? -2 : 0 }));
    // Wirbelsäule und Rippen
    if (v > -0.44 && v < 0.86) {
      const taper = v > 0.1 ? 1 - (v - 0.1) / 0.9 : 1,
        w = ((v + 1) * 17) % 1;
      ps.push(Pt(ell(du, w - 0.5, 0, 0, 0.034 * taper + 0.008, 0.45, 17), RAMP.glareBone, { t: 0 }));
      const rib = (v - du * du * 1.6 + 1.3) * 15,
        env = 0.2 * Math.sin(clamp((v + 0.44) / 0.5, 0, 1) * Math.PI) ** 0.6;
      if (v < 0.06 && du < env && Math.abs((rib % 1) - 0.5) < 0.22) ps.push(Pt(12 - du * 30, RAMP.glareBone, { t: -1 }));
    }
    // Flügel: Armknochen und ein Fächer aus Schwungknochen
    for (const [v0, el, wr, n, len] of VISTA_WINGS) {
      const arm = sprLimb(du, v, [[0.05, v0], el, wr], 0.032, 20, 0.5);
      if (arm) ps.push(Pt(arm.h + 6, Math.abs(arm.t - 0.5) < 0.04 ? RAMP.glareGold : RAMP.glareBone, { t: 0 }));
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n,
          bx = k < 0.5 ? 0.05 + (el[0] - 0.05) * k * 2 : el[0] + (wr[0] - el[0]) * (k * 2 - 1),
          by = k < 0.5 ? v0 + (el[1] - v0) * k * 2 : el[1] + (wr[1] - el[1]) * (k * 2 - 1),
          a = 1.5 - k * 1.15, // innen zeigen die Schwungknochen nach unten, außen zur Seite
          l = len * (0.55 + 0.45 * Math.sin(k * 2.6)) * (hash(i, n) > 0.86 ? 0.5 : 1),
          s = sprSpike(du, v, bx, by, bx + Math.cos(a) * l * 0.62, by + Math.sin(a) * l, 0.021, 9);
        if (s) ps.push(Pt(s + 1, RAMP.glareBone, { t: -1 }));
      }
    }
    return Un(...ps);
  });
}
/** Strahlenkranz hinter dem Schädel (dreht sich). */
function vistaHaloArt() {
  return mkSpr(200, 200, (u, v) => {
    const r = Math.hypot(u, v),
      an = Math.atan2(v, u) + Math.PI,
      ray = Math.abs((((an / TAU) * 24) % 1) - 0.5) * 2, // 0 in der Mitte eines Strahls
      long = Math.floor((an / TAU) * 24) % 2;
    if (r > 0.44 && r < 0.54) return Pt(6 + Math.min(r - 0.44, 0.54 - r) * 160, RAMP.glareGold, { t: -1 });
    if (r >= 0.54 && r < (long ? 0.98 : 0.76) && ray < 0.7 * (1 - (r - 0.54) / (long ? 0.44 : 0.22))) return Pt(5 + (1 - ray) * 5, RAMP.glareGold, { t: -1 });
    return null;
  });
}

/* ---------- Echogrotte: ein Höhlenläufer mit unzähligen Beinen ---------- */

/** Rückenplatte des Höhlenläufers, Kopf oben, mit Kristallnadeln. */
function vistaCrawlSegArt() {
  return mkSpr(84, 44, (u, v) => {
    const du = Math.abs(u),
      needle = Math.max(sprSpike(u, v, -0.24, 0.1, -0.44, -0.86, 0.09, 24), sprSpike(u, v, 0.2, 0.1, 0.32, -0.95, 0.09, 24), sprSpike(u, v, 0, 0.2, 0.03, -0.7, 0.07, 26));
    if (needle) return Pt(needle + 16, RAMP.amethyst, { t: 0 });
    const plate = ell(u, v, 0, 0, 0.92, 0.94, 22),
      thorn = Math.max(sprSpike(du, v, 0.7, 0.1, 0.99, 0.7, 0.2, 12), 0);
    if (!plate) return Pt(thorn, RAMP.howlSkin, { t: -1 });
    return Pt(plate + vnoise(u * 9, v * 6) * 3, Math.abs(v - 0.62 + du * 0.3) < 0.08 ? RAMP.howlGum : RAMP.howlSkin, { t: -1 });
  });
}
/** Augenloser Kopf mit Zangen und Schlund (zeigt nach unten). */
function vistaCrawlHeadArt() {
  return mkSpr(120, 120, (u, v) => {
    const du = Math.abs(u),
      claw = sprLimb(du, v, [[0.4, 0.1], [0.78, 0.4], [0.62, 0.8], [0.2, 0.96]], 0.13, 20, 0.1),
      r = Math.hypot(u / 0.34, (v - 0.36) / 0.3);
    if (r < 1) {
      const an = Math.atan2(v - 0.36, u),
        tooth = Math.abs((((an + 4) * 2.6) % 1) - 0.5) * 2;
      return r > 0.5 + 0.5 * tooth ? Pt(24, RAMP.echoGlass, { t: 0 }) : Pt(4, RAMP.howlGum, { t: -1 });
    }
    const head = ell(u, v, 0, -0.06, 0.62, 0.78, 34),
      ps = [claw && Pt(claw.h + 6, RAMP.howlSkin, { t: claw.t > 0.6 ? 1 : 0 })];
    if (head) ps.push(Pt(head + vnoise(u * 8, v * 8) * 5, Math.abs(vnoise(u * 5 + 8, v * 5) - 0.5) < 0.03 ? RAMP.howlGum : RAMP.howlSkin, { t: 0 }));
    return Un(...ps);
  });
}
/** Ein Bein (Ansatz links, Spitze rechts), wird beim Zeichnen gedreht und gespiegelt. */
function vistaCrawlLegArt() {
  return mkSpr(84, 40, (u, v) => {
    const l = sprLimb(u, v, [[-0.95, 0.3], [-0.2, -0.6], [0.4, -0.1], [0.97, 0.85]], 0.2, 12, 0.15);
    return l && Pt(l.h, l.t > 0.7 ? RAMP.amethyst : RAMP.howlSkin, { t: -1 });
  });
}

/* ---------- Vorläufergruft: ein Riesensarkophag öffnet sich ---------- */

/** Halbe Breite des Sarkophags an v: runder Kopf, breite Schultern, schmaler Fuß. */
const vistaTombHalf = v =>
  v < -0.52 ? 0.56 * Math.sqrt(Math.max(0, 1 - ((v + 0.52) / 0.46) ** 2)) + 0.02 : v < -0.36 ? 0.58 + (terSmooth((v + 0.52) / 0.16) * 0.38) : 0.96 - 0.4 * ((v + 0.36) / 1.34);
/** Leuchtrunen auf dem Deckel: [u, v], zünden der Reihe nach von den Füßen zum Kopf. */
const VISTA_RUNES = [];
for (let i = 0; i < 11; i++) for (const s of [-1, 1]) VISTA_RUNES.push([s * (0.16 + 0.05 * (i % 2)), 0.86 - i * 0.085]);
/** Wanne mit dem gebundenen Riesen darin. */
function vistaTombArt() {
  return mkSpr(230, 500, (u, v) => {
    const du = Math.abs(u),
      half = vistaTombHalf(v);
    if (du > half || Math.abs(v) > 0.98) return null;
    const rim = Math.min((half - du) * 115, (0.98 - Math.abs(v)) * 250);
    if (rim < 11) return Pt(14 + Math.min(rim, 11 - rim) * 1.4, RAMP.obsid, { t: 0 });
    // Gebundener: langer Schädel, verschränkte Arme, Beine; Binden laufen schräg
    const skull = ell(u, v, 0, -0.62, 0.27, 0.19, 34),
      body = Math.max(ell(du, v, 0.16, -0.22, 0.42, 0.28, 32), ell(du, v, 0.17, 0.35, 0.2, 0.52, 26)),
      arm = sprLimb(u, v, [[-0.5, -0.3], [-0.1, -0.02], [0.3, -0.2]], 0.1, 42, 0.8) || sprLimb(u, v, [[0.5, -0.3], [0.1, 0.02], [-0.3, -0.16]], 0.1, 40, 0.8);
    if (skull && Math.hypot((du - 0.1) * 1.1, (v + 0.61) * 2) < 0.055) return { h: 30, c: '#080403' };
    const h = Math.max(skull + (skull ? 6 : 0), body, arm ? arm.h : 0);
    if (!h) return Pt(2, RAMP.obsid, { t: -3 });
    const band = (v * 34 + u * (arm ? -14 : 5) + 0.9 * vnoise(u * 5, v * 9) + 60) % 1;
    return Pt(h - (band < 0.16 ? 3 : 0), RAMP.relicLinen, { t: band < 0.16 ? -3 : vnoise(u * 8, v * 14) > 0.7 ? -2 : -1 });
  });
}
/** Deckel mit Langschädel-Maske, verschränkten Zeichen und Runenspur. */
function vistaTombLidArt() {
  return mkSpr(230, 500, (u, v) => {
    const du = Math.abs(u),
      half = vistaTombHalf(v) - 0.03;
    if (du > half || Math.abs(v) > 0.965) return null;
    const edge = Math.min((half - du) * 115, (0.965 - Math.abs(v)) * 250),
      base = Math.min(20, 6 + edge * 0.9),
      crack = Math.abs(vnoise(u * 5 + 3, v * 9) - 0.5) < 0.012;
    if (crack) return Pt(base - 4, RAMP.obsid, { t: -3 });
    for (const [a, b] of VISTA_RUNES) if (Math.abs(du - Math.abs(a)) < 0.035 && Math.abs(v - b) < 0.02 && (Math.abs(du - Math.abs(a)) < 0.012 || Math.abs(v - b) < 0.006)) return Pt(base - 2, RAMP.rune, { t: 0 });
    // Maske: lange Stirn, schmale Augen, strenger Mund
    const face = ell(u, v, 0, -0.6, 0.36, 0.26, 28);
    if (face) {
      if (Math.abs(v + 0.58 - du * 0.12) < 0.014 && du > 0.07 && du < 0.25) return Pt(base, RAMP.rune, { t: -1 });
      if (Math.abs(v + 0.44) < 0.007 && du < 0.1) return Pt(base, RAMP.obsid, { t: -3 });
      return Pt(base + face + (du < 0.03 && v > -0.62 && v < -0.49 ? 7 : 0), RAMP.obsid, { t: 1 });
    }
    // Kragen aus Ringen, darunter Längsstreifen
    const ring = Math.hypot(u, (v + 0.6) * 2.2);
    if (ring < 0.95 && v > -0.6) return Pt(base + ((ring * 16) % 1 < 0.5 ? 4 : 0), (ring * 16) % 4 < 1 ? RAMP.relicLinen : RAMP.obsid, { t: (ring * 16) % 4 < 1 ? -1 : 0 });
    return Pt(base + ((v * 30 + 60) % 1 < 0.12 ? -4 : 0) + (du < 0.06 ? 5 : 0), RAMP.obsid, { t: 0 });
  });
}

/* ---------- Trugbild-Bastion: eine Riesenmaske, die nur ein Bild ist ---------- */

/** Porzellanmaske; mood 0 = lächelt, 1 = Fratze. */
function vistaMaskArt(mood) {
  return mkSpr(330, 410, (u, v) => {
    const du = Math.abs(u),
      half = v < -0.1 ? 0.7 * Math.sqrt(Math.max(0, 1 - ((v + 0.1) / 0.72) ** 2)) : 0.7 * (1 - terSmooth((v + 0.1) / 1.25) * 0.98);
    // Augen: schräge Schlitze, bei der Fratze aufgerissen
    const ey = -0.12 - (du - 0.28) * (mood ? 0.55 : 0.22),
      open = (mood ? 0.085 : 0.04) * Math.sqrt(Math.max(0, 1 - ((du - 0.3) / 0.17) ** 2));
    // Mund: Lächeln oder Zahnreihe
    const my = mood ? 0.4 - du * du * 1.2 : 0.42 - du * du * 1.6,
      mo = (mood ? 0.1 : 0.022) * Math.sqrt(Math.max(0, 1 - (du / 0.32) ** 2));
    if (du < half && v < 0.95) {
      if (Math.abs(v - ey) < open) return { h: 2, c: '#0a0412' };
      if (Math.abs(v - my) < mo) return mood && Math.abs(((u * 13 + 40) % 1) - 0.5) < 0.42 && Math.abs(v - my) > mo * 0.25 ? Pt(20, RAMP.masq, { t: 0 }) : { h: 2, c: '#0a0412' };
      const nose = du < 0.07 && v > -0.12 && v < 0.2 ? (1 - du / 0.07) * 12 * ((v + 0.12) / 0.32) : 0,
        brow = Math.abs(v - ey + 0.12) < 0.03 && du > 0.1 && du < 0.5 ? 7 : 0,
        crack = Math.abs(vnoise(u * 4 + 6 + mood * 9, v * 5) - 0.5) < 0.008,
        seam = Math.abs(du - 0.3) < 0.012 && v > 0.02 && v < 0.62; // Tränenspur in Magenta
      if (seam) return { h: 40, c: '#b0308e' };
      return Pt(Math.sqrt(1 - (du / half) ** 2) * 46 + nose + brow, RAMP.masq, { t: crack ? -3 : 0 });
    }
    // Strahlenkrone aus Festungsglas
    for (let i = 0; i < 6; i++) {
      const a = -1.5 + i * 0.24,
        s = sprSpike(du, v, Math.cos(a) * 0.62, -0.12 + Math.sin(a) * 0.62, Math.cos(a) * (0.98 - 0.03 * i), -0.12 + Math.sin(a) * (0.88 - 0.1 * (i % 2)), 0.06, 16);
      if (s) return Pt(s, RAMP.neon, { t: 1 });
    }
    return null;
  });
}

/* ---------- Zugriff ---------- */

/** Erzeuger je Grafik (Schlüssel = Schlüssel in assets/manifest.js, Abschnitt vistas); Liste = mehrere Einzelbilder. */
const VISTA_MAKE = {
  ribs: vistaRibsArt,
  heart: vistaHeartArt,
  whale: vistaWhaleArt,
  dock: vistaDockArt,
  eyeSocket: vistaSocketArt,
  eyeLid0: () => vistaLidArt(-1),
  eyeLid1: () => vistaLidArt(1),
  eyeBall: vistaBallArt,
  eyeIris: vistaIrisArt,
  beast: vistaBeastArt,
  wreck0: () => vistaWreckArt(0),
  wreck1: () => vistaWreckArt(1),
  sword: vistaSwordArt,
  hammer: vistaHammerArt,
  planet: vistaPlanetArt,
  seraph: vistaSeraphArt,
  halo: vistaHaloArt,
  crawlSeg: vistaCrawlSegArt,
  crawlHead: vistaCrawlHeadArt,
  crawlLeg: vistaCrawlLegArt,
  tomb: vistaTombArt,
  tombLid: vistaTombLidArt,
  mask0: () => vistaMaskArt(0),
  mask1: () => vistaMaskArt(1)
};
/** Geladene Dateien (js/assets.js): Schlüssel → { img, frames }. */
const VISTA_FILE = {};
/** Fertige Grafiken: Schlüssel → { img, sh, w, h } oder Liste davon (w, h in Spielpixeln). */
const VISTA_ART = {};

/** Macht aus einem Bild (oder Ausschnitt i von n nebeneinander) ein Kulissen-Sprite mit Schatten in einfacher Dichte. */
function vistaPack(img, i, n) {
  const cut = (res, shadow) => {
    const c = document.createElement('canvas'),
      g = c.getContext('2d');
    c.width = Math.round((img.width / n / PXS) * res);
    c.height = Math.round((img.height / PXS) * res);
    c._res = res;
    g.drawImage(img, (i * img.width) / n, 0, img.width / n, img.height, 0, 0, c.width, c.height);
    if (shadow) {
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(0, 0, c.width, c.height);
    }
    return c;
  };
  return { img: cut(PXS), sh: cut(1, true), w: img.width / n / PXS, h: img.height / PXS };
}
/** Grafik key holen: aus der Datei, sonst selbst erzeugt; danach im Speicher. */
function vistaArt(key) {
  if (VISTA_ART[key]) return VISTA_ART[key];
  const f = VISTA_FILE[key];
  if (!f) return (VISTA_ART[key] = VISTA_MAKE[key]());
  const list = Array.from({ length: f.frames }, (_, i) => vistaPack(f.img, i, f.frames));
  return (VISTA_ART[key] = f.frames > 1 ? list : list[0]);
}
