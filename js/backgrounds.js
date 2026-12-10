/* Biostorm · Hintergründe und Wandtexturen der vier Sektoren, prozedural erzeugt.

   Wird nur gebraucht, wenn die passende PNG in assets/backgrounds/ bzw. assets/textures/ fehlt,
   und von tools/export.mjs, um genau diese PNGs zu schreiben.

   Pixeldichte: Alle Ebenen entstehen wie die Sprites in PXS-facher Dichte (js/gfx.js). Eine Ebene
   ist 480 Spielpixel breit, also 960 echte Pixel; canvas._res = PXS sagt der Bühne, wie fein sie ist.
   Die Erzeuger rechnen in Spielpixeln (u, v als Kommazahl) und dithern auf den feinen Pixeln (x, y).

   Kacheln: Ferne und mittlere Ebene liegen als Mode-7-Boden unter dem Level und werden dort in
   beide Richtungen wiederholt. Darum ist jedes Rauschen hier periodisch (Periode = Ebenengröße),
   sonst gäbe es sichtbare Nähte. Die Vordergrund-Ebene (fg) kachelt nur senkrecht.

   Ebenen je Sektor:
   - far  Boden ganz hinten (Gewebe, Wolkenmeer, Rumpfplatten, überwucherte Platten), deckend
   - mid  schwebende Teile darüber (Ranken, Himmelsquallen, Träger, Sporen) mit Schatten, sonst durchsichtig
   - fg   Ranken oder Streben am linken und rechten Rand, über den Schiffen */

/* ---------- Leinwand-Helfer ---------- */

/** Erzeugt eine Ebene der Größe w x h (in echten Pixeln); fn(x, y) liefert je Pixel [r, g, b, a?] oder null. */
function mkLayerSized(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'),
    id = g.createImageData(w, h),
    d = id.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const r = fn(x, y);
      if (!r) continue;
      const o = (y * w + x) * 4;
      d[o] = r[0];
      d[o + 1] = r[1];
      d[o + 2] = r[2];
      d[o + 3] = r[3] ?? 255;
    }
  g.putImageData(id, 0, 0);
  return c;
}

/**
 * Erzeugt eine Ebene von w x h Spielpixeln in voller Pixeldichte.
 * fn(u, v, x, y): u/v Mitte des feinen Pixels in Spielpixeln, x/y das feine Pixel selbst (fürs Dithering).
 */
function mkLayerHi(w, h, fn) {
  const c = mkLayerSized(w * PXS, h * PXS, (x, y) => fn((x + 0.5) / PXS, (y + 0.5) / PXS, x, y));
  c._res = PXS;
  return c;
}

/* ---------- Farben ---------- */

/** Wählt eine Farbe aus einer Farbrampe mit Bayer-Dithering (SNES-Look); lo/hi begrenzen die Stufen. */
const rampPick = (rg, v, x, y, lo = 0, hi = 99) =>
  rg[clamp(Math.round(v * (rg.length - 1) + BAY[(y & 3) * 4 + (x & 3)]), lo, Math.min(hi, rg.length - 1))];

/** Mischt zwei RGB-Farben (t = 0 → a, t = 1 → b). */
const bgMix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Feste Leuchtfarben der Lichter und Sporen (als RGB). */
const BG_LIT = {
  acid: rgbOf('#c6ff5e'),
  acidHot: rgbOf('#f2ffc8'),
  cyan: rgbOf('#7fd8ff'),
  cyanHot: rgbOf('#e6fbff'),
  amber: rgbOf('#ffb02e'),
  amberHot: rgbOf('#fff0c0'),
  red: rgbOf('#ff3b48'),
  redHot: rgbOf('#ffd0c8'),
  coral: rgbOf('#ff9a7a'),
  coralHot: rgbOf('#fff0e4')
};

/**
 * Kleines Licht mit Kern und Hof: d Abstand zum Mittelpunkt (Spielpixel), r Radius.
 * Liefert die Farbe oder null, wenn der Punkt außerhalb liegt. Der Hof ist gedithert.
 */
function bgLamp(d, r, base, hot, under, x, y) {
  if (d < r * 0.45) return hot;
  if (d < r) return base;
  if (d < r * 2.2) {
    // Hof: nach außen schwächer, Bayer entscheidet pro feinem Pixel
    const k = 1 - (d - r) / (r * 1.2);
    if (k * 0.55 > BAY[(y & 3) * 4 + (x & 3)] + 0.47) return bgMix(under, base, 0.45);
  }
  return null;
}

/* ---------- Periodisches Rauschen ---------- */

/**
 * Periodisches Wertrauschen: wiederholt sich alle px (waagerecht) und py (senkrecht) Gitterzellen.
 * Grundlage aller nahtlosen Ebenen und Wandkacheln.
 */
const pn = (x, y, px, py) => {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    u = x - xi,
    v = y - yi,
    s = t => t * t * (3 - 2 * t),
    h = (a, b) => hash(((a % px) + px) % px, ((b % py) + py) % py);
  const a = h(xi, yi),
    b = h(xi + 1, yi),
    c = h(xi, yi + 1),
    d = h(xi + 1, yi + 1),
    su = s(u),
    sv = s(v);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
};

/**
 * Fraktales Rauschen (mehrere Oktaven pn), nahtlos über die Ebene W x H.
 * s ist die gröbste Strukturgröße in Spielpixeln und muss W und H glatt teilen (z. B. 160, 80, 40).
 * seed verschiebt das Muster, damit verschiedene Zwecke nicht dasselbe Rauschen sehen.
 */
function bgFbm(u, v, s, oct, W, H, seed = 0) {
  let sum = 0,
    amp = 1,
    norm = 0;
  for (let i = 0; i < oct; i++) {
    const f = (1 << i) / s;
    sum += amp * pn(u * f + seed * 17.3, v * f + seed * 9.1, W * f, H * f);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

/**
 * Geripptes Rauschen: 1 auf den "Graten" des Rauschens, sonst kleiner. Ergibt verzweigte Adern und Ranken.
 */
const bgRidge = (u, v, s, oct, W, H, seed) => 1 - Math.abs(bgFbm(u, v, s, oct, W, H, seed) - 0.5) * 2;

/**
 * Periodisches Zellrauschen (Worley): Zellgröße s Spielpixel, nahtlos über W x H.
 * Liefert d1 (Abstand zum nächsten Zellkern), d2 (zum zweitnächsten), id der Zelle und
 * dx/dy (Versatz zum Kern). d2 - d1 ist der Abstand zur Zellwand.
 */
function bgCell(u, v, s, W, H, seed) {
  const gw = W / s,
    gh = H / s,
    ci = Math.floor(u / s),
    cj = Math.floor(v / s);
  let d1 = 1e9,
    d2 = 1e9,
    id = 0,
    dx = 0,
    dy = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const ii = ci + i,
        jj = cj + j,
        wi = ((ii % gw) + gw) % gw,
        wj = ((jj % gh) + gh) % gh;
      // Kern der Zelle: zufällig, aber nicht zu nah am Rand, damit die Zellen rundlich bleiben
      const px = (ii + 0.2 + 0.6 * hash(wi + seed * 131, wj)) * s,
        py = (jj + 0.2 + 0.6 * hash(wi, wj + seed * 257)) * s,
        d = Math.hypot(u - px, v - py);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = wi + wj * gw;
        dx = u - px;
        dy = v - py;
      } else if (d < d2) d2 = d;
    }
  return { d1, d2, id, dx, dy };
}

/** Wölbung einer Zelle aus dem Abstand zur Zellwand e: am Rand 0, innen sanft auf 1 (Kuppel). */
const bgBulge = (e, r) => {
  const t = clamp(e / r, 0, 1);
  return 1 - (1 - t) * (1 - t);
};

/* ---------- Sektor 1: Brutnest (Bio) ---------- */

/**
 * Gewebe-Boden des Brutnests: gewölbte Zellen aus Fleisch und Chitin, Adern dazwischen,
 * in manchen Zellen ein leuchtender Kern. Licht kommt von oben links.
 */
function bioFar(u, v, x, y, W, H) {
  const c = bgCell(u, v, 40, W, H, 1),
    cl = bgCell(u - 0.75, v - 0.75, 40, W, H, 1), // gleicher Punkt, ein Stück Richtung Licht versetzt
    h = bgBulge(c.d2 - c.d1, 12),
    hl = bgBulge(cl.d2 - cl.d1, 12),
    light = (h - hl) * 2.4; // > 0: Fläche zeigt zum Licht
  // Großflächig: wo Fleisch, wo Chitin (mit etwas feinem Rauschen, damit die Grenze ausfranst)
  const zone = bgFbm(u, v, 160, 3, W, H, 2) + (bgFbm(u, v, 10, 1, W, H, 3) - 0.5) * 0.12,
    ramp = zone > 0.56 ? RGB.flesh : RGB.chitin,
    grain = bgFbm(u, v, 10, 2, W, H, 4) - 0.5;
  let val = 0.08 + h * 0.26 + light * 0.45 + grain * 0.14;
  // Zellwände sind tiefe Furchen
  if (c.d2 - c.d1 < 1.1) return rampPick(ramp, 0.02, x, y, 0, 1);
  if (c.d2 - c.d1 < 2) val *= 0.5;
  // Feine Poren auf der Oberfläche: dunkler Punkt mit heller Unterkante
  const pu = Math.floor(u / 3),
    pv = Math.floor(v / 3);
  if (hash(pu + 300, pv) > 0.86 && h > 0.5) {
    const d = Math.hypot(u - (pu + 0.5 + hash(pu, pv + 9) * 2) , v - (pv + 0.5 + hash(pu + 9, pv) * 2));
    if (d < 0.55) return rampPick(ramp, 0.0, x, y, 0, 1);
    if (d < 0.95 && v > pv + 1.5) val += 0.12;
  }
  // Adern: dunkelrot, mit hellerer Mitte, liegen über allem außer den Kernen
  const vein = bgRidge(u, v, 80, 2, W, H, 5);
  if (vein > 0.955) {
    const k = (vein - 0.955) / 0.045;
    return rampPick(RGB.flesh, 0.22 + k * 0.42, x, y, 1, 4);
  }
  // Leuchtende Kerne in etwa jeder vierten Zelle
  if (hash(c.id, 77) > 0.8) {
    const lit = bgLamp(c.d1, 1.4 + hash(c.id, 78) * 1.2, BG_LIT.acid, BG_LIT.acidHot, rampPick(ramp, val, x, y), x, y);
    if (lit) return lit;
  }
  return rampPick(ramp, val, x, y, 0, 3);
}

/**
 * Prüft, ob bei (u, v) eine schwebende Ranke liegt. Liefert null oder { t, lit }:
 * t 0 (Rand) bis 1 (Mitte der Ranke), lit Licht von oben links (-1 bis 1).
 * Ranken folgen der Linie, auf der ein grobes Rauschen genau 0.5 ist. Der Abstand zu dieser Linie
 * wird über die Steigung des Rauschens geschätzt, so bleibt die Ranke überall etwa gleich dick.
 */
function bgTendril(u, v, W, H, seed) {
  const n = bgFbm(u, v, 160, 3, W, H, seed) - 0.5;
  if (Math.abs(n) > 0.06) return null; // weit weg von jeder Ranke: Rechnung sparen
  const gx = (bgFbm(u + 0.5, v, 160, 3, W, H, seed) - 0.5 - n) * 2,
    gy = (bgFbm(u, v + 0.5, 160, 3, W, H, seed) - 0.5 - n) * 2,
    g = Math.hypot(gx, gy) || 1e-6,
    dist = Math.abs(n) / g, // Abstand zur Mittellinie in Spielpixeln
    width = 2.2 + 3.4 * pn(u / 40, v / 40, W / 40, H / 40); // Dicke schwankt langsam
  if (dist > width) return null;
  // Querschnitt rund: Richtung von der Mittellinie nach außen, Licht kommt von oben links
  const side = Math.sign(n) || 1,
    nx = (side * gx) / g,
    ny = (side * gy) / g,
    t = 1 - dist / width;
  return { t, lit: (-nx - ny) * 0.7 * (1 - t) };
}

/**
 * Schwebende Teile im Brutnest: Ranken mit Schuppenringen, Sporenbälle, dünne Schleier.
 * Unter Ranken liegt ein halbdurchsichtiger Schatten auf dem fernen Boden.
 */
function bioMid(u, v, x, y, W, H) {
  const r = bgTendril(u, v, W, H, 11);
  if (r) {
    // Runder Querschnitt mit Licht von oben links, dazu feine dunkle Schuppen
    const scale = bgFbm(u, v, 5, 1, W, H, 12) > 0.68 ? -0.12 : 0,
      val = 0.14 + r.t * 0.3 + r.lit * 0.35 + scale;
    // Selten sitzt eine leuchtende Pustel auf der Ranke
    if (r.t > 0.5 && hash(Math.floor(u / 3), Math.floor(v / 3) + 900) > 0.99) return BG_LIT.acid;
    return [...rampPick(RGB.flesh, val, x, y, 0, 4), 255];
  }
  // Schatten der Ranke: dieselbe Ranke, nach unten rechts versetzt
  if (bgTendril(u - 4, v - 6, W, H, 11)) return [0, 0, 0, 120];
  // Sporenbälle: kleine Kugeln mit leuchtendem Kern
  const s = bgCell(u, v, 32, W, H, 13);
  if (hash(s.id, 14) > 0.8) {
    const r = 1.6 + hash(s.id, 15) * 2.4;
    if (s.d1 < r) {
      // Kugel-Licht von oben links
      const nx = s.dx / r,
        ny = s.dy / r,
        val = 0.35 + (-nx - ny) * 0.3 + (1 - s.d1 / r) * 0.25;
      if (s.d1 < r * 0.35) return [...BG_LIT.acid, 255];
      return [...rampPick(RGB.purple, val, x, y, 1, 5), 255];
    }
    if (Math.hypot(s.dx - 3, s.dy - 4) < r) return [0, 0, 0, 90];
  }
  // Dünne violette Schleier
  const m = bgFbm(u, v, 160, 3, W, H, 16);
  if (m > 0.68) return [...rampPick(RGB.purple, (m - 0.68) * 2.2, x, y, 0, 2), 90];
  return null;
}

/* ---------- Sektor 2: Tiefenschlund (Gasriese) ---------- */

/**
 * Wolkenmeer eines Gasriesen von oben: verwirbelte Bänder aus Sturm-Violett, dazwischen türkise Strömungen.
 * Die Verwirbelung verschiebt die Leseposition des Rauschens um ein zweites Rauschen (domain warping);
 * weil beide periodisch sind, bleibt die Ebene nahtlos. Licht kommt von oben links, wie überall.
 * Einzelne Wolkenkerne leuchten von innen (Blitze tief unten), dazu winziges Leuchtplankton.
 */
function deepFar(u, v, x, y, W, H) {
  const wx = (bgFbm(u, v, 160, 3, W, H, 61) - 0.5) * 90,
    wy = (bgFbm(u, v, 160, 3, W, H, 62) - 0.5) * 60,
    cloud = (a, b) => bgFbm(a + wx, b + wy, 80, 4, W, H, 63) * 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(((b + wy) / H) * TAU * 4)),
    n = cloud(u, v),
    light = (n - cloud(u - 1.5, v - 1.5)) * 6, // > 0: Wolkenhang zeigt zum Licht
    zone = bgFbm(u + wx * 0.5, v, 160, 2, W, H, 64),
    ramp = zone > 0.6 ? RGB.teal : RGB.storm;
  // Leuchtplankton: einzelne helle Punkte
  if (hash(Math.floor(u * 2) + 400, Math.floor(v * 2)) > 0.9985) return [...BG_LIT.cyanHot];
  // Wolkenkerne, die von innen aufleuchten
  const c = bgCell(u, v, 80, W, H, 65);
  if (hash(c.id, 66) > 0.86) {
    const lit = bgLamp(c.d1, 3 + hash(c.id, 67) * 3, BG_LIT.cyan, BG_LIT.cyanHot, rampPick(ramp, n, x, y), x, y);
    if (lit) return lit;
  }
  return rampPick(ramp, 0.05 + n * 0.45 + light * 0.5, x, y, 0, 4);
}

/**
 * Schwebende Ebene des Tiefenschlunds: dünne Wolkenschleier und Himmelsquallen (leuchtende Glocke mit
 * Fäden darunter), jeweils mit einem Schatten auf dem Wolkenmeer.
 */
function deepJelly(u, v, W, H) {
  const c = bgCell(u, v, 80, W, H, 73);
  if (hash(c.id, 74) < 0.82) return null;
  const r = 4 + hash(c.id, 75) * 5;
  // Glocke: obere Halbellipse
  if (c.dy < 0.5 && Math.hypot(c.dx, c.dy * 1.3) < r) return { k: 'bell', t: 1 - Math.hypot(c.dx, c.dy * 1.3) / r, dx: c.dx / r, dy: c.dy / r };
  // Fäden: wellige senkrechte Linien unter der Glocke
  if (c.dy >= 0.5 && c.dy < r * 2.6 && Math.abs(c.dx) < r * 0.8) {
    const wave = c.dx + Math.sin(c.dy * 0.6 + c.id) * 1.2;
    if (Math.abs(((wave + r) % 2.6) - 1.3) < 0.35) return { k: 'thread', t: 1 - c.dy / (r * 2.6) };
  }
  return null;
}
function deepMid(u, v, x, y, W, H) {
  const j = deepJelly(u, v, W, H);
  if (j) {
    if (j.k == 'thread') return [...rampPick(RGB.teal, 0.3 + j.t * 0.4, x, y, 1, 5), 200];
    if (j.t > 0.75 && j.dy > -0.4) return [...BG_LIT.cyanHot, 255];
    return [...rampPick(RGB.teal, 0.2 + j.t * 0.5 + (-j.dx - j.dy) * 0.25, x, y, 1, 5), 235];
  }
  if (deepJelly(u - 5, v - 7, W, H)) return [0, 0, 0, 110];
  // Wolkenschleier
  const m = bgFbm(u, v, 160, 3, W, H, 71);
  if (m > 0.62) return [...rampPick(RGB.storm, 0.2 + (m - 0.62) * 3, x, y, 1, 5), 120];
  return null;
}

/* ---------- Sektor 3: Station Kerberos (Mech) ---------- */

/** Plattenraster des Stationsrumpfs: Plattenbreite und -höhe in Spielpixeln (teilen 480 x 640 glatt). */
const BG_PLATE_W = 48,
  BG_PLATE_H = 32;
/** Senkrechte Gräben mit Leitungen im Rumpf: [linker Rand, Breite] in Spielpixeln. */
const BG_TRENCH = [
  [140, 16],
  [382, 12]
];

/**
 * Rumpfplatten der Station. Liefert { col, lamp } (lamp = Farbe eines Lichts, sonst null) oder
 * wahlweise nur die Grundfarbe. ramp ist die Metallrampe (rostig im befallenen Kern),
 * lampCols die Leuchtfarben [Grund, Kern] der kleinen Lichter.
 */
function bgPlate(u, v, x, y, W, H, ramp, lampCols) {
  // Gräben mit zwei Rohren: links im Schatten, rechte Kante beleuchtet
  for (const [tx, tw] of BG_TRENCH)
    if (u >= tx && u < tx + tw) {
      const lu = u - tx;
      if (lu < 0.5) return rampPick(ramp, 0.05, x, y);
      if (lu > tw - 0.5) return rampPick(ramp, 0.75, x, y);
      const pw = (tw - 3) / 2; // Rohrbreite
      for (const p0 of [1.5, 1.5 + pw]) {
        const s = (lu - p0 - pw / 2) / (pw / 2);
        if (Math.abs(s) < 1) {
          // Rohr mit runden Querschnitt, alle 40 Pixel ein Flansch
          const flange = v % 40 < 2.5,
            val = 0.15 + Math.sqrt(1 - s * s) * 0.45 - s * 0.15 + (flange ? 0.18 : 0);
          return rampPick(flange ? RGB.steel : ramp, val, x, y, 0, 5);
        }
      }
      return rampPick(ramp, 0.06, x, y, 0, 1);
    }
  // Platte bestimmen; manche Platten sind senkrecht geteilt
  const pc = Math.floor(u / BG_PLATE_W),
    pr = Math.floor(v / BG_PLATE_H),
    split = hash(pc, pr + 50) > 0.5;
  let lu = u - pc * BG_PLATE_W,
    pw = BG_PLATE_W,
    sub = 0;
  if (split) {
    pw = BG_PLATE_W / 2;
    sub = lu >= pw ? 1 : 0;
    lu -= sub * pw;
  }
  const lv = v - pr * BG_PLATE_H,
    ph = BG_PLATE_H,
    f = hash(pc * 7 + sub, pr * 13 + 3), // Art der Platte
    tone = hash(pc * 3 + sub, pr + 77) - 0.5, // leicht unterschiedliche Helligkeit je Platte
    grime = bgFbm(u, v, 20, 2, W, H, 21) - 0.5;
  // Fuge und Fase: oben/links hell, unten/rechts dunkel
  if (lu < 0.5 || lv < 0.5) return rampPick(ramp, 0.02, x, y);
  if (lu < 1 || lv < 1) return rampPick(ramp, 0.62 + tone * 0.2, x, y);
  if (lu > pw - 1 || lv > ph - 1) return rampPick(ramp, 0.12, x, y);
  let val = 0.3 + tone * 0.16 + grime * 0.14 - (lv / ph) * 0.05;
  // Nieten in den Ecken
  for (const [rx, ry] of [
    [3, 3],
    [pw - 3, 3],
    [3, ph - 3],
    [pw - 3, ph - 3]
  ]) {
    const dx = lu - rx,
      dy = lv - ry;
    if (dx * dx + dy * dy < 0.8) return rampPick(ramp, dx + dy < 0 ? 0.85 : 0.12, x, y);
  }
  // Besonderheiten je nach Plattenart
  if (f < 0.13) {
    // Lüftungsgitter: dunkle Schlitze mit heller Oberkante
    if (lu > 5 && lu < pw - 5 && lv > 6 && lv < ph - 6) {
      const sl = (lv - 6) % 3;
      return rampPick(ramp, sl < 1.5 ? 0.04 : sl < 2 ? 0.6 : 0.25, x, y);
    }
  } else if (f < 0.21) {
    // Warnstreifen am Plattenrand (schräg, gelb-schwarz, abgenutzt)
    if (lu < 4 || lv < 4 || lu > pw - 4 || lv > ph - 4) {
      const stripe = (u + v) % 6 < 3;
      if (stripe && grime < 0.18) return rampPick(RGB.hazard, 0.45 + tone * 0.2, x, y, 1, 4);
      return rampPick(ramp, 0.1, x, y);
    }
  } else if (f < 0.31) {
    // Lichterreihe in der Plattenmitte (Positionslichter)
    if (Math.abs(lv - ph / 2) < 3 && lu > 4 && lu < pw - 4) {
      const lx0 = Math.round((lu - 4) / 6) * 6 + 4,
        d = Math.hypot(lu - lx0, lv - ph / 2),
        on = hash(Math.floor(u / 6), pr + 400) > 0.3;
      if (on) {
        const lamp = bgLamp(d, 0.9, lampCols[0], lampCols[1], rampPick(ramp, val, x, y), x, y);
        if (lamp) return lamp;
      }
      if (Math.abs(lv - ph / 2) < 1.6) return rampPick(ramp, 0.08, x, y);
    }
  } else if (f < 0.4) {
    // Runde Luke: Ring mit Fase, dunkle Mitte mit Kreuzverstrebung
    const dx = lu - pw / 2,
      dy = lv - ph / 2,
      d = Math.hypot(dx, dy),
      r = Math.min(pw, ph) / 2 - 4;
    if (d < r) {
      if (d > r - 1.5) return rampPick(ramp, (dx + dy) / d < 0 ? 0.7 : 0.1, x, y);
      if (Math.abs(dx) < 0.8 || Math.abs(dy) < 0.8) return rampPick(ramp, 0.4, x, y);
      return rampPick(ramp, 0.12 + (1 - d / r) * 0.1, x, y);
    }
  } else if (f < 0.55) {
    // Aufgesetzter Kasten (Technik): erhöht, mit Schattenwurf nach unten rechts
    const bx = 6 + hash(pc, pr + 9) * (pw - 20),
      by = 5 + hash(pc + 9, pr) * (ph - 16),
      bw = 8,
      bh = 6;
    if (lu > bx && lu < bx + bw && lv > by && lv < by + bh) {
      const edge = lu < bx + 0.8 || lv < by + 0.8 ? 0.3 : lu > bx + bw - 0.8 || lv > by + bh - 0.8 ? -0.15 : 0;
      return rampPick(RGB.steel, 0.38 + edge, x, y);
    }
    if (lu > bx + 1.5 && lu < bx + bw + 2 && lv > by + 1.5 && lv < by + bh + 2) val -= 0.16;
  }
  return rampPick(ramp, val, x, y, 0, 4);
}

/** Rumpf der Station Kerberos: Platten, Gräben mit Rohren, Lichter in Cyan und Bernstein. */
function mechFar(u, v, x, y, W, H) {
  const amber = hash(Math.floor(u / BG_PLATE_W), Math.floor(v / BG_PLATE_H) + 31) > 0.6;
  return bgPlate(u, v, x, y, W, H, RGB.metal, amber ? [BG_LIT.amber, BG_LIT.amberHot] : [BG_LIT.cyan, BG_LIT.cyanHot]);
}

/** Gitterträger, die über dem Rumpf schweben: [obere Kante, x von, x bis] in Spielpixeln (Höhe 12). */
const BG_GIRDERS = [
  [40, 0, 192],
  [200, 240, 480],
  [330, 96, 352],
  [470, 0, 480],
  [570, 288, 448]
];
const BG_GIRDER_H = 12;

/**
 * Prüft, ob bei (u, v) ein Gitterträger liegt. Liefert null oder { val, lamp }:
 * val Helligkeit (0..1) des Trägers, lamp true für das Warnlicht am Ende.
 * Träger: zwei Gurte oben und unten, dazwischen X-Streben, alle 16 Pixel ein Pfosten.
 */
function bgGirder(u, v) {
  for (const [y0, x0, x1] of BG_GIRDERS) {
    const lv = v - y0;
    if (lv < 0 || lv >= BG_GIRDER_H || u < x0 || u >= x1) continue;
    // Warnlicht an offenen Enden (nicht an Trägern über die ganze Breite)
    if (x1 - x0 < 480 && Math.hypot(u - (x1 - 2), lv - BG_GIRDER_H / 2) < 1.4) return { val: 1, lamp: true };
    if (lv < 2.5) return { val: 0.55 - lv * 0.12 };
    if (lv > BG_GIRDER_H - 2.5) return { val: 0.3 - (lv - BG_GIRDER_H + 2.5) * 0.08 };
    const p = (u - x0) % 16,
      k = ((lv - 2.5) / (BG_GIRDER_H - 5)) * 16;
    if (p < 1.5) return { val: 0.45 };
    if (Math.abs(p - k) < 1 || Math.abs(16 - p - k) < 1) return { val: 0.32 };
    return null; // Lücke zwischen den Streben: Blick auf den Boden
  }
  return null;
}

/** Schwebende Ebene der Station: Gitterträger mit Schatten und Warnlichtern. */
function mechMid(u, v, x, y, W, H) {
  const g = bgGirder(u, v);
  if (g) return g.lamp ? [...BG_LIT.red, 255] : [...rampPick(RGB.steel, g.val, x, y, 0, 5), 255];
  if (bgGirder(u - 5, v - 7)) return [0, 0, 0, 130];
  return null;
}

/* ---------- Sektor 4: Befallener Kern (Hive) ---------- */

/** Wie stark die Station bei (u, v) überwuchert ist (0 frei, > 0.55 ganz von Biomasse bedeckt). */
const bgInfest = (u, v, W, H) => bgFbm(u, v, 160, 3, W, H, 31) + (bgFbm(u, v, 40, 2, W, H, 32) - 0.5) * 0.3;

/**
 * Befallener Kern: Rumpfplatten der Station, rostig und rot beleuchtet, über die eine
 * Biomasse aus Fleischzellen wächst. Am Rand der Wucherung kriechen Adern über das Metall.
 */
function hiveFar(u, v, x, y, W, H) {
  const m = bgInfest(u, v, W, H);
  if (m > 0.56) {
    // Biomasse: Zellen wie im Brutnest, aber rötlich, mit korallenfarbenen Kernen
    const c = bgCell(u, v, 20, W, H, 33),
      cl = bgCell(u - 0.75, v - 0.75, 20, W, H, 33),
      h = bgBulge(c.d2 - c.d1, 8),
      light = (h - bgBulge(cl.d2 - cl.d1, 8)) * 2.4,
      edge = clamp((m - 0.56) / 0.06, 0, 1); // am Rand der Wucherung flacher
    let val = 0.12 + h * 0.34 * edge + light * 0.5 * edge;
    if (c.d2 - c.d1 < 1) val *= 0.3;
    if (hash(c.id, 34) > 0.78) {
      const lit = bgLamp(c.d1, 1.8, BG_LIT.coral, BG_LIT.coralHot, rampPick(RGB.flesh, val, x, y), x, y);
      if (lit) return lit;
    }
    return rampPick(RGB.flesh, val, x, y, 0, 4);
  }
  // Kriechende Adern auf dem Metall in der Nähe der Wucherung
  if (m > 0.44 && bgRidge(u, v, 40, 2, W, H, 35) > 0.97 - (m - 0.44) * 0.4) return rampPick(RGB.flesh, 0.42, x, y, 1, 4);
  // Metall: je näher an der Wucherung, desto rostiger
  // Rost je ganze Platte: je näher die Plattenmitte an der Wucherung, desto wahrscheinlicher
  const pc = Math.floor(u / BG_PLATE_W),
    pr = Math.floor(v / BG_PLATE_H),
    mc = bgInfest((pc + 0.5) * BG_PLATE_W, (pr + 0.5) * BG_PLATE_H, W, H),
    rusty = hash(pc, pr + 36) < 0.25 + (mc - 0.3) * 2.5,
    ramp = rusty ? RGB.rust : RGB.metal;
  return bgPlate(u, v, x, y, W, H, ramp, [BG_LIT.red, BG_LIT.redHot]);
}

/** Schwebende Ebene des befallenen Kerns: rostige Träger, umschlungen von Ranken. */
function hiveMid(u, v, x, y, W, H) {
  const r = bgTendril(u, v, W, H, 41);
  if (r) {
    const scale = bgFbm(u, v, 5, 1, W, H, 42) > 0.68 ? -0.12 : 0;
    if (r.t > 0.5 && hash(Math.floor(u / 3), Math.floor(v / 3) + 700) > 0.99) return BG_LIT.coral;
    return [...rampPick(RGB.flesh, 0.12 + r.t * 0.3 + r.lit * 0.35 + scale, x, y, 0, 4), 255];
  }
  const g = bgGirder(u, v);
  if (g) return g.lamp ? [...BG_LIT.red, 255] : [...rampPick(RGB.rust, g.val * 0.9, x, y, 0, 5), 255];
  if (bgTendril(u - 4, v - 6, W, H, 41) || bgGirder(u - 5, v - 7)) return [0, 0, 0, 125];
  // Rötlicher Dunst statt violetter Schleier
  const m = bgFbm(u, v, 160, 3, W, H, 43);
  if (m > 0.67) return [...rampPick(RGB.red, (m - 0.67) * 2, x, y, 0, 2), 130];
  return null;
}

/* ---------- Vordergrund: Ranken und Streben an den Rändern (über den Schiffen) ---------- */

/**
 * Vordergrund-Ebene th bei (u, v): ragt höchstens 26 Spielpixel vom linken und rechten Rand herein,
 * damit sie das Spielfeld nicht verdeckt. Sehr dunkle Silhouette mit Lichtkante in der Sektorfarbe.
 */
function fgLayer(th, u, v, x, y, W, H) {
  const right = u >= W / 2,
    edge = right ? W - u : u; // Abstand zum Rand
  if (edge > 26) return null;
  // Abschnitte von 240 Pixeln Höhe; in manchen ragt etwas herein
  const band = Math.floor(v / 240),
    yy = v % 240,
    on = hash(band * 2 + (right ? 1 : 0), { mech: 7, deep: 5 }[th] || 3) > 0.35;
  if (!on || yy < 60 || yy > 210) return null;
  const rim = rgbOf({ bio: '#9cff6a', mech: '#7fd8ff', deep: '#7ff0e0' }[th] || '#ff9a7a');
  // Organisch: Brutnest, Tiefenschlund (lange Fangfäden von Wolkenwesen) und teils der Kern
  if (th == 'bio' || th == 'deep' || (th == 'hive' && hash(band, 61) > 0.5)) {
    // Organisch: gewundener Fangarm mit Dornen, dicker in der Mitte des Abschnitts
    const swell = Math.sin(((yy - 60) / 150) * Math.PI),
      prof = 4 + swell * (10 + Math.sin(yy * 0.08 + band) * 5) + (pn(yy / 6, band, 40, 99) - 0.5) * 3,
      thorn = (yy + band * 7) % 23 < 6 ? (6 - ((yy + band * 7) % 23)) * 0.9 : 0;
    const p = prof + thorn * swell;
    if (edge > p) return null;
    if (edge > p - 0.5) return [...rim.map(c => c * 0.8), 255];
    if (edge > p - 1.5) return [...rampPick(RGB.flesh, 0.35, x, y), 255];
    // Glimmende Pusteln
    if (hash(Math.floor(u / 2), Math.floor(v / 2) + band) > 0.992)
      return [...{ bio: BG_LIT.acid, deep: BG_LIT.cyan }[th] || BG_LIT.coral, 255];
    const base = { bio: RGB.chitin, deep: RGB.storm }[th] || RGB.flesh;
    return [...rampPick(base, 0.05 + (pn(u / 4, v / 4, 120, 240) - 0.5) * 0.2, x, y, 0, 1), 255];
  }
  // Technisch: Haltestrebe mit breiterem Fuß an beiden Enden, Bolzen und Warnstreifen
  const prof = yy < 82 || yy > 188 ? 20 : 13;
  if (edge > prof) return null;
  if (edge > prof - 0.5) return [...rim.map(c => c * 0.75), 255];
  const ramp = th == 'hive' ? RGB.rust : RGB.metal;
  // Warnstreifen auf der Stirnseite des Fußes
  if ((yy < 82 || yy > 188) && edge > prof - 4 && (u + v) % 6 < 3) return [...rampPick(RGB.hazard, 0.3, x, y, 1, 3), 255];
  // Bolzen in Reihe
  if (Math.abs(edge - 6) < 1 && yy % 14 < 1.6) return [...rampPick(ramp, 0.6, x, y), 255];
  // Längsrillen
  const groove = Math.abs(edge - 9.5) < 0.5 ? -0.08 : 0;
  return [...rampPick(ramp, 0.1 + groove + (yy % 40 < 1 ? 0.15 : 0), x, y, 0, 2), 255];
}

/* ---------- Ebenen-Verwaltung ---------- */

/** Ebenen: Datei aus assets/backgrounds/ (LFILE) oder eingebaut erzeugt (LGEN). */
const LFILE = {},
  LGEN = {};
/** Erzeuger der fernen und mittleren Ebene je Thema. */
const BG_GEN = {
  bio: { far: bioFar, mid: bioMid },
  deep: { far: deepFar, mid: deepMid },
  mech: { far: mechFar, mid: mechMid },
  hive: { far: hiveFar, mid: hiveMid }
};
/** Liefert die Hintergrund-Ebene th/n: aus assets/ geladen (LFILE), sonst einmal erzeugt (LGEN). */
function layer(th, n) {
  const k = th + '_' + n;
  if (LFILE[k]) return LFILE[k];
  if (!LGEN[k]) {
    // far/mid 480 x 640, fg 480 x 960 Spielpixel
    const W = LW,
      H = n == 'fg' ? 960 : 640,
      gen = n == 'fg' ? (u, v, x, y) => fgLayer(th, u, v, x, y, W, H) : BG_GEN[th][n];
    LGEN[k] = mkLayerHi(W, H, (u, v, x, y) => gen(u, v, x, y, W, H));
  }
  return LGEN[k];
}

/* ---------- Wandtexturen (64 x 96 Spielpixel, nahtlos, in doppelter Pixeldichte) ---------- */

/** Größe einer Wandkachel in Spielpixeln. */
const WALL_TW = 64,
  WALL_TH = 96;

/** Bio-Wand: gewölbte Chitinschuppen, Fleisch in den Fugen, feine Adern, vereinzelt leuchtende Poren. */
function wallBio(u, v, x, y) {
  const W = WALL_TW,
    H = WALL_TH,
    c = bgCell(u, v, 16, W, H, 51),
    cl = bgCell(u - 0.6, v - 0.6, 16, W, H, 51),
    e = c.d2 - c.d1,
    h = bgBulge(e, 6),
    light = (h - bgBulge(cl.d2 - cl.d1, 6)) * 2.2;
  if (e < 1.2) return rampPick(RGB.flesh, 0.25 + e * 0.15, x, y, 0, 3); // Fleisch in der Fuge
  if (bgRidge(u, v, 32, 2, W, H, 52) > 0.965) return rampPick(RGB.flesh, 0.45, x, y, 1, 4);
  if (hash(c.id, 53) > 0.82 && c.d1 < 1.3) return c.d1 < 0.6 ? BG_LIT.acidHot : BG_LIT.acid;
  return rampPick(RGB.chitin, 0.14 + h * 0.3 + light * 0.45 + (pn(u / 4, v / 4, 16, 24) - 0.5) * 0.1, x, y, 0, 5);
}

/** Metall-Wand: Platten 16 x 24 mit Fase, Nieten, Lüftungsschlitzen und roten Warnlichtern. */
function wallMech(u, v, x, y, ramp = RGB.metal) {
  const W = WALL_TW,
    H = WALL_TH;
  // Rote Warnlichter (wie bisher alle 32 x 48 Pixel)
  const ld = Math.hypot(((u % 32) - 24.5) * 0.8, (v % 48) - 11);
  const lamp = bgLamp(ld, 1, BG_LIT.red, BG_LIT.redHot, ramp[1], x, y);
  if (lamp) return lamp;
  const pc = Math.floor(u / 16),
    pr = Math.floor(v / 24),
    lu = u - pc * 16,
    lv = v - pr * 24,
    tone = hash(pc, pr + 5) - 0.5,
    kind = hash(pc + 11, pr);
  if (lu < 0.5 || lv < 0.5) return rampPick(ramp, 0.02, x, y);
  if (lu < 1 || lv < 1) return rampPick(ramp, 0.65, x, y);
  if (lu > 15 || lv > 23) return rampPick(ramp, 0.12, x, y);
  if (Math.hypot(lu - 3, lv - 3) < 0.8 || Math.hypot(lu - 13, lv - 21) < 0.8) return rampPick(ramp, 0.85, x, y);
  // Jede vierte Platte hat Lüftungsschlitze
  if (kind < 0.25 && lu > 3 && lu < 13 && lv > 6 && lv < 18) return rampPick(ramp, (lv - 6) % 2.5 < 1 ? 0.05 : 0.45, x, y);
  return rampPick(ramp, 0.36 + tone * 0.18 + (pn(u / 8, v / 8, 8, 12) - 0.5) * 0.12 - (lv / 24) * 0.06, x, y, 0, 5);
}

/** Wand im befallenen Kern: rostiges Metall, über das an manchen Stellen Biomasse wächst. */
function wallHive(u, v, x, y) {
  const m = pn(u / 16, v / 16, 4, 6) + (pn(u / 4, v / 4, 16, 24) - 0.5) * 0.25;
  if (m > 0.56) {
    const c = bgCell(u, v, 8, WALL_TW, WALL_TH, 55),
      e = c.d2 - c.d1;
    if (hash(c.id, 56) > 0.85 && c.d1 < 1) return BG_LIT.coral;
    return rampPick(RGB.flesh, 0.12 + bgBulge(e, 3) * 0.4 - (c.dx + c.dy) * 0.03, x, y, 0, 5);
  }
  if (m > 0.5) return rampPick(RGB.flesh, 0.18, x, y, 0, 2); // dunkler Saum um die Wucherung
  return wallMech(u, v, x, y, m > 0.4 ? RGB.rust : RGB.metal);
}

/**
 * Wand im Tiefenschlund: dichte Wolkenbank aus gewölbten Ballen (Zellrauschen), Licht von oben links,
 * in den Furchen tiefes Violett, vereinzelt türkise Leuchtpunkte von Plankton.
 */
function wallDeep(u, v, x, y) {
  const W = WALL_TW,
    H = WALL_TH,
    c = bgCell(u, v, 16, W, H, 57),
    cl = bgCell(u - 0.6, v - 0.6, 16, W, H, 57),
    e = c.d2 - c.d1,
    h = bgBulge(e, 5),
    light = (h - bgBulge(cl.d2 - cl.d1, 5)) * 2.4;
  if (e < 0.8) return rampPick(RGB.storm, 0.05, x, y, 0, 2);
  if (hash(c.id, 58) > 0.88 && c.d1 < 0.9) return c.d1 < 0.45 ? BG_LIT.cyanHot : BG_LIT.cyan;
  return rampPick(RGB.storm, 0.18 + h * 0.32 + light * 0.5 + (pn(u / 4, v / 4, 16, 24) - 0.5) * 0.1, x, y, 0, 5);
}

/** Erzeugt die kachelbare Wandtextur eines Themas (64 x 96 Spielpixel, PXS-fach fein). */
function genWallTex(th) {
  const gen = { bio: wallBio, hive: wallHive, deep: wallDeep }[th] || wallMech;
  return mkLayerHi(WALL_TW, WALL_TH, (u, v, x, y) => gen(u, v, x, y));
}

/** Wandtexturen: aus Dateien (WTEX) oder erzeugt (WGEN), dazu Canvas-Muster (WPAT). */
const WTEX = {},
  WGEN = {},
  WPAT = {};
/** Wandtextur des Themas: Datei, sonst erzeugt. */
function wallTex(th) {
  return WTEX[th] || WGEN[th] || (WGEN[th] = genWallTex(th));
}
