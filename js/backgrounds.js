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
  coralHot: rgbOf('#fff0e4'),
  // Frostschweif: kaltes Eisleuchten; Schiffsfriedhof: fahles Geistergrün der toten Anzeigen
  ice: rgbOf('#8fe8ff'),
  iceHot: rgbOf('#f0fdff'),
  ghost: rgbOf('#7fffd0'),
  ghostHot: rgbOf('#e8fff4'),
  // Glutschmiede: Lava; Singularität: Äther-Violett und das Gelb verbogenen Sternenlichts
  lava: rgbOf('#ff7a26'),
  lavaHot: rgbOf('#fff1c4'),
  aether: rgbOf('#a58ae6'),
  aetherHot: rgbOf('#f0eaff'),
  // Sonnenkorona: Plasmagold und weißes Sternlicht
  sun: rgbOf('#ffc040'),
  sunHot: rgbOf('#fff2b0')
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
    const d = Math.hypot(u - (pu + 0.5 + hash(pu, pv + 9) * 2), v - (pv + 0.5 + hash(pu + 9, pv) * 2));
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
 * Abgrund eines Gasriesen von oben (ab v0.5.16 düsterer, passend zum Leitrochen): Die Wolkenbänder sind kaum
 * noch zu sehen, fast schwarzes Sturm-Violett, dazwischen tiefe Schlünde, in denen gar kein Licht mehr ist.
 * Türkis bleibt nur als dünne Strömungsfäden. Leben verrät sich allein über Licht: Reihen von Photophoren
 * ferner Tiefseewesen, selten ein Blitz tief unten, dazu fahler Tiefseeschnee.
 * Die Verwirbelung verschiebt die Leseposition des Rauschens um ein zweites Rauschen (domain warping);
 * weil beide periodisch sind, bleibt die Ebene nahtlos. Licht kommt von oben links, wie überall.
 */
function deepFar(u, v, x, y, W, H) {
  const wx = (bgFbm(u, v, 160, 3, W, H, 61) - 0.5) * 90,
    wy = (bgFbm(u, v, 160, 3, W, H, 62) - 0.5) * 60,
    cloud = (a, b) =>
      bgFbm(a + wx, b + wy, 80, 4, W, H, 63) * 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(((b + wy) / H) * TAU * 4)),
    n = cloud(u, v),
    light = (n - cloud(u - 1.5, v - 1.5)) * 6, // > 0: Wolkenhang zeigt zum Licht
    abyss = bgFbm(u, v, 160, 2, W, H, 68), // grobe Tiefe: klein = Schlund ohne Licht
    base = rampPick(RGB.storm, n * 0.2 + light * 0.3 - (0.45 - abyss) * 0.6, x, y, 0, 2);
  // Tiefseeschnee: winzige, fahle Flocken (kein Leuchten, nur ein Hauch heller)
  if (hash(Math.floor(u * 2) + 400, Math.floor(v * 2)) > 0.997) return bgMix(base, RGB.storm[4], 0.55);
  // Photophoren-Reihe eines fernen Tiefseewesens: 4–7 Lichtpunkte auf einem flachen Bogen
  const c = bgCell(u, v, 80, W, H, 65);
  if (hash(c.id, 66) > 0.8) {
    const a = hash(c.id, 67) * TAU, // Lage der Reihe
      lu = c.dx * Math.cos(a) + c.dy * Math.sin(a), // entlang der Reihe
      lv = -c.dx * Math.sin(a) + c.dy * Math.cos(a), // quer dazu
      len = 6 + hash(c.id, 69) * 9,
      bow = lv - (lu * lu) / (len * 4); // flach gebogen wie eine Flanke
    if (Math.abs(lu) < len && Math.abs(bow) < 0.6 && ((lu + len) % 3) < 0.8)
      return hash(c.id, 70) > 0.5 ? BG_LIT.cyan : bgMix(base, BG_LIT.cyan, 0.6);
  }
  // Selten leuchtet ein Wolkenkern tief unten auf (ferner Blitz), gedämpft violett
  if (hash(c.id, 66) < 0.06) {
    const lit = bgLamp(c.d1, 2 + hash(c.id, 67) * 2, bgMix(base, BG_LIT.aether, 0.5), BG_LIT.aether, base, x, y);
    if (lit) return lit;
  }
  // Strömungsfäden: nur auf den Graten des Rauschens ein dünner, dunkler Türkisschimmer
  const ridge = bgRidge(u + wx * 0.5, v + wy * 0.5, 160, 3, W, H, 64);
  if (ridge > 0.975 && abyss > 0.42) return rampPick(RGB.teal, 0.2 + (ridge - 0.975) * 8, x, y, 1, 2);
  return base;
}

/**
 * Schwebende Ebene des Tiefenschlunds: Tiefseequallen und Köderfäden.
 * Quallen: fast schwarze, durchscheinende Glocke mit einem Kranz aus Photophoren am Saum und lange Fäden,
 * an deren Enden je ein kleiner Leuchtköder hängt. Köderfaden: einzelner, sehr langer Peitschenfaden aus der
 * Tiefe mit einer leuchtenden Knolle (wie die Fäden des Leitrochens). Beide werfen Schatten aufs Wolkenmeer.
 */
function deepJelly(u, v, W, H) {
  const c = bgCell(u, v, 80, W, H, 73);
  if (hash(c.id, 74) < 0.8) return null;
  const r = 4 + hash(c.id, 75) * 5,
    e = Math.hypot(c.dx, c.dy * 1.3);
  // Glocke: obere Halbellipse, der Saum (äußerer Ring) trägt Photophoren
  if (c.dy < 0.5 && e < r) {
    const ang = Math.atan2(c.dy * 1.3, c.dx);
    return { k: 'bell', t: 1 - e / r, dx: c.dx / r, dy: c.dy / r, rim: e > r - 1.1 && ((ang / TAU) * 14 + 14) % 1 < 0.4 };
  }
  // Fäden: wellige senkrechte Linien unter der Glocke, deutlich länger als früher, am Ende ein Köder
  const L = r * 4.2;
  if (c.dy >= 0.5 && c.dy < L + 1.5 && Math.abs(c.dx) < r * 0.8) {
    const wave = c.dx + Math.sin(c.dy * 0.5 + c.id) * 1.4 * (c.dy / L),
      lane = Math.abs(((wave + r) % 2.6) - 1.3);
    if (c.dy > L - 1 && lane < 0.9) return { k: 'lure', t: 0 };
    if (c.dy < L - 1 && lane < 0.3) return { k: 'thread', t: 1 - c.dy / L };
  }
  // Köderfaden: in manchen großen Zellen ein langer, sanft geschwungener Faden mit Leuchtknolle unten
  const f = bgCell(u, v, 160, W, H, 76);
  if (hash(f.id, 77) > 0.72) {
    const len = 40 + hash(f.id, 78) * 30,
      sway = Math.sin(f.dy * 0.09 + f.id) * 5;
    if (f.dy > -len && f.dy < 0 && Math.abs(f.dx - sway) < 0.45) return { k: 'whip', t: 1 + f.dy / len };
    const bx = f.dx - Math.sin(f.id) * 5; // Knolle am unteren Ende (dy = 0)
    if (Math.hypot(bx, f.dy - 1.5) < 2.2) return { k: 'bulb', t: 1 - Math.hypot(bx, f.dy - 1.5) / 2.2 };
  }
  return null;
}
function deepMid(u, v, x, y, W, H) {
  const j = deepJelly(u, v, W, H);
  if (j) {
    if (j.k == 'thread') return [...rampPick(RGB.storm, 0.25 + j.t * 0.35, x, y, 1, 4), 170];
    if (j.k == 'whip') return [...rampPick(RGB.storm, 0.2 + j.t * 0.35, x, y, 1, 4), 200];
    if (j.k == 'lure') return [...BG_LIT.cyan, 255];
    if (j.k == 'bulb') return [...(j.t > 0.5 ? BG_LIT.cyanHot : BG_LIT.cyan), 255];
    if (j.rim) return [...BG_LIT.cyan, 255];
    // Kleiner Leuchtkern oben in der Glocke, sonst fast schwarzes, durchscheinendes Gewebe
    if (j.t > 0.82 && j.dy > -0.5) return [...rampPick(RGB.teal, 0.8, x, y, 3, 5), 255];
    return [...rampPick(RGB.storm, 0.12 + j.t * 0.35 + (-j.dx - j.dy) * 0.22, x, y, 0, 3), 215];
  }
  if (deepJelly(u - 5, v - 7, W, H)) return [0, 0, 0, 120];
  // Dunkle Schleier, die das Wolkenmeer stellenweise ganz verschlucken
  const m = bgFbm(u, v, 160, 3, W, H, 71);
  if (m > 0.6) return [...rampPick(RGB.storm, (m - 0.6) * 1.2, x, y, 0, 1), 140];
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

/**
 * Dunkles Geschützmetall der Station Kerberos (ab v0.5.29): kälter und eine Stufe dunkler als das alte Metall,
 * damit die Station nicht mehr wie ein sauberer Hangar wirkt, sondern wie ein abgedunkelter Zwinger.
 */
RGB.kerbHull = ['#050608', '#0b0f14', '#151b23', '#212934', '#323d4b', '#4f5d70'].map(rgbOf);
/** Rote Notbeleuchtung der Station (Lichtpfützen auf dem Rumpf). */
const KERB_RED = rgbOf('#8a1212');

/**
 * Krallenspuren: Gruppen aus drei parallelen, schrägen Furchen, als hätte etwas Großes über den Rumpf gekratzt.
 * Eine mögliche Gruppe je Kachel von 96 x 128 Pixeln (480 x 640 teilt sich glatt, darum nahtlos).
 * Liefert -1 (Furche, dunkel), 1 (hell aufgeworfener Rand) oder 0.
 */
function kerbClaw(u, v) {
  const cx = Math.floor(u / 96),
    cy = Math.floor(v / 128);
  if (hash(cx + 3, cy + 61) < 0.45) return 0;
  const a = 0.5 + hash(cx, cy + 62) * 0.6, // Richtung der Furchen
    ox = cx * 96 + 20 + hash(cx + 1, cy + 63) * 56,
    oy = cy * 128 + 20 + hash(cx + 2, cy + 64) * 70,
    du = u - ox,
    dv = v - oy,
    along = du * Math.cos(a) + dv * Math.sin(a), // Lage entlang der Furche
    across = -du * Math.sin(a) + dv * Math.cos(a); // Abstand quer dazu
  if (along < 0 || along > 38) return 0;
  const taper = Math.sin((along / 38) * Math.PI); // in der Mitte am tiefsten, an den Enden spitz
  for (const k of [-4, 0, 4]) {
    const d = across - k - along * 0.04; // leicht gespreizt wie eine Pranke
    if (Math.abs(d) < 0.6 * taper + 0.15) return -1;
    if (d > 0 && d < 0.6 * taper + 1) return 1;
  }
  return 0;
}

/**
 * Rumpf der Station Kerberos (ab v0.5.29 düsterer): dunkle Platten, rote Positionslichter (nur noch wenige
 * bernsteinfarbene), rote Notlicht-Pfützen, Brandflecken mit rostigem Saum und Krallenspuren.
 */
function mechFar(u, v, x, y, W, H) {
  const amber = hash(Math.floor(u / BG_PLATE_W), Math.floor(v / BG_PLATE_H) + 31) > 0.85;
  let c = bgPlate(u, v, x, y, W, H, RGB.kerbHull, amber ? [BG_LIT.amber, BG_LIT.amberHot] : [BG_LIT.red, BG_LIT.redHot]);
  const claw = kerbClaw(u, v);
  if (claw < 0) return rampPick(RGB.kerbHull, 0.02, x, y);
  if (claw > 0) c = rampPick(RGB.kerbHull, 0.7, x, y);
  // Brandflecken: rußschwarz in der Mitte, rostiger Saum
  const burn = bgFbm(u, v, 70, 3, W, H, 71);
  if (burn > 0.66) c = bgMix(c, [8, 7, 7], Math.min(0.85, (burn - 0.66) * 6));
  else if (burn > 0.62) c = bgMix(c, [70, 34, 22], 0.35);
  // Rote Notbeleuchtung: weiche Lichtpfützen (Bayer-Raster, damit es pixelig bleibt)
  const red = bgFbm(u, v, 150, 2, W, H, 73);
  if (red > 0.6 && (red - 0.6) * 4 > BAY[(y & 3) * 4 + (x & 3)] * 0.6) c = bgMix(c, KERB_RED, 0.22);
  return c;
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

/** Schwebende Ebene der Station: Gitterträger aus dunklem Geschützmetall mit Schatten und roten Warnlichtern. */
function mechMid(u, v, x, y, W, H) {
  const g = bgGirder(u, v);
  if (g) return g.lamp ? [...BG_LIT.red, 255] : [...rampPick(RGB.kerbHull, g.val + 0.12, x, y, 0, 5), 255];
  if (bgGirder(u - 5, v - 7)) return [0, 0, 0, 150];
  return null;
}

/* ---------- Sektor 4: Befallener Kern (Hive), ab v0.5.33 im Stil der Kern-Gegner ----------
   Die Station ist zum größten Teil von kranker Biomasse überwuchert, passend zu den Kern-Gegnern und
   -Hindernissen (js/nestart.js): verquollene Haut in Kern-Violett mit Blutergüssen (RGB.nestHive, nestBruise),
   dunkle Adern, gelbe Pusteln mit schwachem Hof, Eitertaschen mit Larven und hier und da ein gelbes Schlitzauge
   im Fleisch. Am Rand der Wucherung kriechen dicke Adern mit Knoten über die Rumpfplatten, und ein nasser
   Schleimfilm liegt auf dem Metall. Die Rampen stehen in js/nestart.js (die Ebenen entstehen erst beim ersten
   Gebrauch, dann ist sie geladen). Präfix hive. */

/** Ab diesem Befallswert (bgInfest) liegt Biomasse statt Metall (vor v0.5.33: 0.56, jetzt mehr Fleisch). */
const HIVE_FLESH = 0.52;

/** Feste Farben des Kern-Bodens (RGB): Pustel (Rand, Eiter, Glanz), Larve, Auge (Lederhaut, Iris, Pupille). */
const HIVE_COL = {
  pustRim: rgbOf('#5a1a22'),
  pus: rgbOf('#c8b84a'),
  pusHot: rgbOf('#fff2a0'),
  larva: rgbOf('#2a1a08'),
  sclera: rgbOf('#cfc8a0'),
  iris: rgbOf('#d8e05a'),
  pupil: rgbOf('#140806'),
  wet: rgbOf('#f0c8d8')
};

/** Wie stark die Station bei (u, v) überwuchert ist (0 frei, > HIVE_FLESH ganz von Biomasse bedeckt). */
const bgInfest = (u, v, W, H) => bgFbm(u, v, 160, 3, W, H, 31) + (bgFbm(u, v, 40, 2, W, H, 32) - 0.5) * 0.3;

/**
 * Gelbes Schlitzauge in einer Fleischzelle: (dx, dy) Versatz zur Zellmitte, r Radius. Dunkles Lid außen,
 * gelbliche Lederhaut, gelbe Iris mit senkrechtem Schlitz, ein Glanzpunkt oben links. Liefert RGB oder null.
 */
function hiveEye(dx, dy, r, under) {
  const q = Math.hypot(dx / r, dy / (r * 0.62)); // mandelförmig: breiter als hoch
  if (q > 1.15) return null;
  if (q > 0.92) return bgMix(under, HIVE_COL.pupil, 0.6); // geschwollenes Lid
  const d = Math.hypot(dx, dy);
  if (Math.hypot(dx + r * 0.22, dy + r * 0.2) < r * 0.12) return HIVE_COL.pusHot; // Glanz
  if (Math.abs(dx) < r * 0.09 && Math.abs(dy) < r * 0.5) return HIVE_COL.pupil; // Schlitzpupille
  if (d < r * 0.5) return bgMix(HIVE_COL.iris, HIVE_COL.pupil, d / r); // Iris, zum Rand dunkler
  return bgMix(HIVE_COL.sclera, under, 0.25 + q * 0.35); // trübe Lederhaut mit roten Rändern
}

/**
 * Biomasse des Kern-Bodens: gewölbte Wülste aus violetter und rosa Haut, Furchen mit Adern, in manchen
 * Wülsten eine Pustel, eine Eitertasche mit Larven oder ein Auge. m = Befallswert (am Rand der Wucherung flacher).
 */
function hiveFlesh(u, v, x, y, W, H, m) {
  const c = bgCell(u, v, 20, W, H, 33),
    cl = bgCell(u - 0.75, v - 0.75, 20, W, H, 33),
    e = c.d2 - c.d1,
    h = bgBulge(e, 8),
    light = (h - bgBulge(cl.d2 - cl.d1, 8)) * 2.4, // > 0: Fläche zeigt zum Licht (oben links)
    flat = clamp((m - HIVE_FLESH) / 0.06, 0, 1), // am Rand der Wucherung flach auslaufen
    kind = hash(c.id, 34);
  // Furche zwischen den Wülsten: tiefes Blutergussrot
  if (e < 1.1) return rampPick(RGB.nestBruise, 0.08, x, y, 0, 1);
  // Haut des Wulstes: violett oder rosa, fleckig mit Blutergüssen
  const bruise = bgFbm(u, v, 16, 2, W, H, 36) > 0.6,
    ramp = bruise ? RGB.nestBruise : hash(c.id, 37) < 0.55 ? RGB.nestHive : RGB.flesh,
    val = 0.2 + h * 0.36 * flat + light * 0.5 * flat,
    skin = rampPick(ramp, val, x, y, 0, 5);
  if (flat > 0.5) {
    // Auge (selten): etwa jede vierzigste Zelle
    if (kind > 0.965) {
      const eye = hiveEye(c.dx, c.dy, 7, skin);
      if (eye) return eye;
    }
    // Eitertasche mit Larven: dunkler Rand, trüber Eiter, darin gekrümmte Larvenschatten
    if (kind > 0.9 && c.d1 < 5.6) {
      if (c.d1 > 4.6) return HIVE_COL.pustRim;
      for (let i = 0; i < 3; i++) {
        const a = hash(c.id, 40 + i) * TAU,
          lx = Math.cos(a) * 2.4,
          ly = Math.sin(a) * 2.4;
        if (Math.abs(Math.hypot(c.dx - lx, c.dy - ly) - 1.1) < 0.45) return HIVE_COL.larva;
      }
      if (Math.hypot(c.dx + 1.8, c.dy + 1.8) < 0.9) return HIVE_COL.pusHot; // nasser Glanz
      return rampPick(RGB.nestPus, 0.45 + light * 0.3 - c.d1 * 0.05, x, y, 1, 5);
    }
    // Pustel mit schwachem gelbem Hof (die "Lichter" des Bodens)
    if (kind > 0.72) {
      const p = bgLamp(c.d1, 2.4, HIVE_COL.pus, HIVE_COL.pusHot, skin, x, y);
      if (p) return c.d1 > 2.0 && c.d1 < 2.4 ? HIVE_COL.pustRim : p;
    }
  }
  // Feine Adern quer über die Haut
  if (bgRidge(u, v, 10, 2, W, H, 38) > 0.965) return rampPick(RGB.nestBruise, 0.12, x, y, 0, 2);
  // Nasser Glanz auf den Kuppen zum Licht
  if (light > 0.45 && h > 0.6 && hash(Math.floor(u), Math.floor(v) + 39) > 0.9) return HIVE_COL.wet;
  return skin;
}

/**
 * Befallener Kern: Rumpfplatten der Station, rostig und rot beleuchtet, fast überall überwuchert von
 * Biomasse (hiveFlesh). Am Rand der Wucherung kriechen dicke Adern mit Knoten über das Metall, darunter
 * liegt ein nasser violetter Schleimfilm.
 */
function hiveFar(u, v, x, y, W, H) {
  const m = bgInfest(u, v, W, H);
  if (m > HIVE_FLESH) return hiveFlesh(u, v, x, y, W, H, m);
  // Dicke, kriechende Adern auf dem Metall: je näher an der Wucherung, desto breiter
  const vr = bgRidge(u, v, 40, 2, W, H, 35),
    vw = 0.975 - (m - 0.38) * 0.55;
  if (m > 0.38 && vr > vw) {
    const t = (vr - vw) / (1 - vw); // 0 am Rand der Ader, 1 in der Mitte
    // Knoten in der Ader: alle paar Pixel eine Pustel
    if (t > 0.6 && hash(Math.floor(u / 8), Math.floor(v / 8) + 44) > 0.96) return t > 0.8 ? HIVE_COL.pusHot : HIVE_COL.pus;
    return rampPick(RGB.nestHive, 0.15 + t * 0.55, x, y, 0, 5);
  }
  if (m > 0.38 && vr > vw - 0.012) return rampPick(RGB.nestBruise, 0, x, y, 0, 0); // Schatten neben der Ader
  // Metall: Rost je ganze Platte, je näher die Plattenmitte an der Wucherung, desto wahrscheinlicher
  const pc = Math.floor(u / BG_PLATE_W),
    pr = Math.floor(v / BG_PLATE_H),
    mc = bgInfest((pc + 0.5) * BG_PLATE_W, (pr + 0.5) * BG_PLATE_H, W, H),
    rusty = hash(pc, pr + 36) < 0.25 + (mc - 0.3) * 2.5,
    plate = bgPlate(u, v, x, y, W, H, rusty ? RGB.rust : RGB.metal, [BG_LIT.red, BG_LIT.redHot]);
  // Schleimfilm nahe der Wucherung: violett getönt und fleckig
  const film = m - 0.4 + (bgFbm(u, v, 10, 1, W, H, 45) - 0.5) * 0.12;
  if (film > 0) {
    return bgMix(plate, RGB.nestHive[3], clamp(film * 5, 0, 0.55));
  }
  return plate;
}

/**
 * Rippenbögen des Kerns (ab v0.4.10, Finale bedrohlicher): Knochenrippen wachsen aus beiden Rändern zur Mitte und
 * enden spitz, die Mitte bleibt frei. Eine Rippe je 320 Pixel Strecke und Seite, links und rechts versetzt, damit
 * es wie das Innere eines riesigen Brustkorbs wirkt. Ab v0.5.33 steckt der Ansatz in einer violetten
 * Fleischmanschette mit Adern. Liefert eine Farbe, Schatten oder null.
 */
function hiveRib(u, v, W, H, x, y) {
  const P = 320, // Abstand der Rippen (640 / 2, damit die Ebene nahtlos kachelt)
    right = u > W / 2,
    d = right ? W - 1 - u : u, // Abstand zum eigenen Rand
    len = 178, // so weit reicht eine Rippe ins Bild
    y0 = right ? 210 : 50, // Ansatzhöhe im Abschnitt (rechts versetzt)
    k = Math.min(1, d / len),
    yc = y0 + 64 * k ** 1.7, // Rippe biegt sich zur Spitze hin nach unten
    th = 11 * (1 - k * 0.8) + 1.5; // dick am Ansatz, spitz am Ende
  if (d > len) return null;
  // Abstand zur Mittellinie, periodisch über die Strecke
  let dv = (((v - yc) % P) + P) % P;
  if (dv > P / 2) dv -= P;
  // Fleischmanschette am Ansatz: Kette aus runden Wülsten, etwas dicker als der Knochen, zum Ende hin rund
  // auslaufend (ab v0.5.33), mit Adern und einer Pustel
  const sleeve = 50, // Länge der Manschette
    tip = clamp((sleeve - d) / 12, 0, 1), // 1 bis kurz vor dem Ende, dann rund auf 0
    bulge = 1.8 + 2.4 * Math.abs(Math.sin(d * 0.17)), // Wülste entlang der Rippe
    wid = (th + bulge) * Math.sqrt(1 - (1 - tip) ** 2);
  if (Math.abs(dv) < wid) {
    const s = dv / wid,
      fold = 1 - Math.abs(Math.sin(d * 0.17)); // Furche zwischen zwei Wülsten
    if (Math.hypot(d - 30, dv + 2) < 2.2) return [...(Math.hypot(d - 29.4, dv + 2.6) < 0.8 ? HIVE_COL.pusHot : HIVE_COL.pus), 255];
    if (fold > 0.93 || Math.abs(Math.sin(d * 0.21 + dv * 0.6)) < 0.07) return [...rampPick(RGB.nestBruise, 0.1, x, y, 0, 2), 255];
    return [...rampPick(RGB.nestHive, 0.18 + (1 - s * s) * 0.42 - s * 0.16 - fold * 0.08, x, y, 0, 5), 255];
  }
  if (Math.abs(dv) < th) {
    const s = dv / th; // -1 oben bis 1 unten
    // Gelenk-Wulst alle paar Pixel, Licht von oben
    const knob = Math.abs(Math.sin(d * 0.09)) > 0.96 ? 0.12 : 0;
    return [...rampPick(RGB.bone, 0.12 + (1 - s * s) * 0.32 - s * 0.14 + knob, x, y, 0, 4), 255];
  }
  if (dv > 0 && dv < th + 7) return [0, 0, 0, 120]; // Schlagschatten darunter
  return null;
}

/**
 * Schwebende Ebene des befallenen Kerns: Rippenbögen, rostige Träger und darüber dicke violette Ranken mit
 * Blutergüssen und gelben Pustelknoten; dazwischen ein fauliger violetter Dunst.
 */
function hiveMid(u, v, x, y, W, H) {
  const rib = hiveRib(u, v, W, H, x, y);
  if (rib && rib[3] == 255) return rib;
  const r = bgTendril(u, v, W, H, 41);
  if (r) {
    // Pustelknoten auf dem Rücken der Ranke
    if (r.t > 0.55 && hash(Math.floor(u / 6), Math.floor(v / 6) + 700) > 0.985)
      return [...(r.lit > 0.05 ? HIVE_COL.pusHot : HIVE_COL.pus), 255];
    const bruise = bgFbm(u, v, 8, 1, W, H, 42) > 0.62,
      ring = Math.abs(Math.sin((u + v) * 0.45)) < 0.12 ? -0.1 : 0; // Querfalten
    return [...rampPick(bruise ? RGB.nestBruise : RGB.nestHive, 0.14 + r.t * 0.3 + r.lit * 0.4 + ring, x, y, 0, 5), 255];
  }
  const g = bgGirder(u, v);
  if (g) return g.lamp ? [...BG_LIT.red, 255] : [...rampPick(RGB.rust, g.val * 0.9, x, y, 0, 5), 255];
  if (bgTendril(u - 4, v - 6, W, H, 41) || bgGirder(u - 5, v - 7)) return [0, 0, 0, 125];
  if (rib) return rib; // Schatten einer Rippe
  // Fauliger violetter Dunst
  const m = bgFbm(u, v, 160, 3, W, H, 43);
  if (m > 0.67) return [...rampPick(RGB.nestHive, 0.3 + (m - 0.67) * 2, x, y, 1, 4), 110];
  return null;
}

/* ---------- Frostschweif (Eisschweif eines Kometen), ab v0.5.25 Schwarzeis ----------
   Der Komet ist kein freundliches Eis mehr: Man fliegt über blauschwarzes Gletschereis, in dem riesige Wesen
   eingefroren liegen (nur Schemen mit Rippen und blassen Augen), über bodenlose Gletscherspalten, aus denen
   kaltes Licht steigt, und an Wänden aus scharfkantigem Schwarzeis vorbei. Präfix rime (Raureif), weil frost
   schon für die Spielwerte in js/frost.js vergeben ist. */

/**
 * Eingefrorenes Wesen im Boden: großer, dunkler Leib mit Wirbelsäule, gebogenen Rippen, zwei Paar Klauenbeinen
 * und einem Schädel mit leeren, blass glimmenden Augen. Liegt in etwa jeder dritten großen Zelle, beliebig
 * gedreht. Liefert null oder { k: 'body' | 'rib' | 'eye', t: 0 Rand bis 1 Mitte }.
 */
function rimeCorpse(u, v, W, H) {
  const c = bgCell(u, v, 160, W, H, 141);
  if (hash(c.id, 142) < 0.7) return null;
  const a = hash(c.id, 143) * TAU,
    lu = c.dx * Math.cos(a) + c.dy * Math.sin(a), // entlang des Leibs (Schädel bei +len)
    lv = -c.dx * Math.sin(a) + c.dy * Math.cos(a), // quer dazu
    len = 34 + hash(c.id, 144) * 20,
    wd = 10 + hash(c.id, 145) * 5;
  if (Math.abs(lu) > len + wd * 2 || Math.abs(lv) > wd * 3) return null;
  // Leib leicht geschwungen, zum Schwanz hin schmal
  const bend = lv - Math.sin((lu / len) * 2 + c.id) * 4,
    t = clamp((lu + len) / (2 * len), 0, 1),
    half = wd * Math.sqrt(t) * (1 - 0.2 * t);
  // Schädel vorn: länglich, mit zwei schrägen Augenhöhlen und einer Reihe Zähne
  const sx = lu - len,
    skull = Math.hypot(sx / (wd * 1.1), bend / (wd * 0.7));
  if (skull < 1) {
    for (const s of [-1, 1]) if (Math.hypot(sx - wd * 0.15, (bend - s * wd * 0.3) * 1.6) < 2) return { k: 'eye', t: 1 };
    if (sx > wd * 0.75 && Math.abs(bend) < wd * 0.5 && (bend + 20) % 2 < 0.8) return { k: 'rib', t: 1 };
    return { k: 'body', t: 1 - skull };
  }
  // Klauenbeine: zwei Paar dünne, geknickte Glieder seitlich aus dem vorderen Leib
  for (const at of [0.35, 0.05]) {
    const lx0 = len * at;
    for (const s of [-1, 1]) {
      const q = s * bend; // Abstand zur Seite, auf der das Bein liegt
      if (q < half * 0.6 || q > wd * 2.6) continue;
      const knee = lx0 + (q - wd) * 0.6 - Math.max(0, q - wd * 1.8) * 1.6; // erst schräg nach vorn, dann geknickt
      if (Math.abs(lu - knee) < 1) return { k: 'rib', t: 0.6 };
    }
  }
  if (lu > len || Math.abs(bend) > half) return null;
  // Wirbelsäule als Mittellinie, gebogene Rippen im vorderen Teil
  if (Math.abs(bend) < 0.9) return { k: 'rib', t: 1 };
  if (t > 0.3 && (lu - bend * bend * 0.05 + 200) % 5 < 1.2) return { k: 'rib', t: 1 - Math.abs(bend) / half };
  return { k: 'body', t: 1 - Math.abs(bend) / half };
}

/**
 * Gletscherspalte: schartiger, fast gerader Riss entlang der Ränder großer Schollen (Zellwände von 160 px),
 * nur auf manchen Abschnitten offen. Liefert die Tiefe im Riss (> 0) bzw. <= 0 außerhalb; -1.5 bis 0 ist der Hang.
 */
function rimeGorge(u, v, W, H) {
  // Kleines Rauschen verschiebt die Leseposition: die Kanten werden schartig statt glatt
  const ju = (bgFbm(u, v, 10, 2, W, H, 147) - 0.5) * 4,
    jv = (bgFbm(u, v, 10, 2, W, H, 148) - 0.5) * 4,
    c = bgCell(u + ju, v + jv, 160, W, H, 149),
    open = bgFbm(u, v, 160, 2, W, H, 150); // welche Abschnitte offen sind
  if (open < 0.48) return -9;
  const w = (open - 0.48) * 22; // halbe Breite, wächst zur Mitte eines offenen Abschnitts
  return w - (c.d2 - c.d1) / 2;
}

/**
 * Boden des Frostschweifs: dunkles, blaues Gletschereis von oben. Weiche Verwehungen, darunter eingefrorene Wesen
 * (dunkle Schemen, Rippen in fahlem Reif, blasse Augen), bodenlose Gletscherspalten mit kaltem Licht an der
 * Kante, feine Risse, in manchen leuchtet das Eis von unten. Bewusst dunkel, damit Gegner und Schüsse davor
 * gut zu sehen sind.
 */
function iceFar(u, v, x, y, W, H) {
  // Verwehungen: Rauschen, dessen Leseposition von einem zweiten Rauschen verschoben wird (weich, fließend)
  const wx = (bgFbm(u, v, 160, 2, W, H, 85) - 0.5) * 60,
    wy = (bgFbm(u, v, 160, 2, W, H, 86) - 0.5) * 120,
    drift = (a, b) => bgFbm(a + wx, b + wy, 80, 4, W, H, 87),
    n = drift(u, v),
    light = (n - drift(u - 1.5, v - 1.5)) * 6,
    base = rampPick(RGB.rime, 0.22 + n * 0.42 + light * 0.4, x, y, 1, 4);
  // Gletscherspalten: schwarze Risse ohne Boden, an der Kante steigt kaltes Licht aus der Tiefe
  const gorge = rimeGorge(u, v, W, H);
  if (gorge > 1.2) return rampPick(RGB.rime, 0, x, y, 0, 0);
  if (gorge > 0.5) return bgMix(RGB.ice[3], BG_LIT.ice, 0.4);
  if (gorge > 0) return rampPick(RGB.ice, 0.85, x, y, 3, 5);
  if (gorge > -1.5) return bgMix(base, RGB.rime[0], 0.45); // Schatten am Hang vor der Spalte
  // Eingefrorene Wesen: unter dem Eis gedämpft, die Augen glimmen blass
  const corpse = rimeCorpse(u, v, W, H);
  if (corpse) {
    if (corpse.k == 'eye') return rampPick(RGB.ice, 0.8, x, y, 3, 5);
    if (corpse.k == 'rib') return bgMix(base, RGB.frost[3], 0.3 + corpse.t * 0.2);
    return bgMix(base, RGB.rime[0], 0.6 + corpse.t * 0.35);
  }
  // Feine Risse: schartige Zellwände (40 px), dunkel; in manchen Schollen leuchtet der Riss eisblau
  const c = bgCell(u, v, 80, W, H, 81),
    jit = (bgFbm(u, v, 10, 2, W, H, 88) - 0.5) * 3,
    fine = bgCell(u + jit, v - jit, 40, W, H, 89);
  if (fine.d2 - fine.d1 < 0.7 && bgFbm(u, v, 80, 2, W, H, 90) > 0.5)
    return hash(c.id, 84) > 0.45 ? rampPick(RGB.ice, 0.7, x, y, 3, 4) : rampPick(RGB.rime, 0, x, y, 0, 0);
  // Schollenränder: Presseisgrat (heller Saum zum Licht, sonst dunkle Furche)
  const e = c.d2 - c.d1;
  if (e < 1.4) return rampPick(c.dx + c.dy < 0 ? RGB.ice : RGB.rime, c.dx + c.dy < 0 ? 0.45 : 0.1, x, y, 0, 3);
  // Selten ein Glitzerpunkt im Reif
  if (hash(Math.floor(u * 2) + 500, Math.floor(v * 2)) > 0.9992) return rampPick(RGB.frost, 0.6, x, y, 2, 4);
  return base;
}

/**
 * Prüft, ob bei (u, v) ein schwebender Eissplitter liegt: lange, schmale Raute (Nadel) in beliebiger Richtung,
 * etwa jede vierte Zelle. Liefert null oder { t: 0 Rand bis 1 Grat, lit: Seite zum Licht (oben links) }.
 */
function iceCrystal(u, v, W, H) {
  const c = bgCell(u, v, 48, W, H, 91);
  if (hash(c.id, 92) < 0.75) return null;
  const a = hash(c.id, 94) * TAU,
    len = 6 + hash(c.id, 93) * 9,
    wd = 1.4 + hash(c.id, 95) * 1.4,
    lu = c.dx * Math.cos(a) + c.dy * Math.sin(a),
    lv = -c.dx * Math.sin(a) + c.dy * Math.cos(a),
    f = 1 - Math.abs(lu) / len - Math.abs(lv) / wd; // Raute: > 0 innen
  if (f <= 0) return null;
  // Licht von oben links: welche Hälfte der Nadel zeigt dorthin?
  const nx = -Math.sin(a) * Math.sign(lv || 1),
    ny = Math.cos(a) * Math.sign(lv || 1);
  return { t: f, lit: (-nx - ny) * 0.5 };
}

/** Schwebende Ebene des Frostschweifs: Eisnadeln mit Schatten, Gasstreifen des Schweifs, Schneeflocken. */
function iceMid(u, v, x, y, W, H) {
  const k = iceCrystal(u, v, W, H);
  if (k) {
    if (k.t > 0.82) return [...rampPick(RGB.frost, 0.75, x, y, 3, 5), 255]; // Grat
    return [...rampPick(RGB.ice, 0.3 + k.lit * 0.5 + k.t * 0.2, x, y, 1, 5), 255];
  }
  if (iceCrystal(u - 5, v - 7, W, H)) return [0, 0, 0, 120];
  // Schweifstreifen: lange, dünne, halbdurchsichtige Gasbahnen in Flugrichtung (kälter und dunkler als früher)
  const s = pn(u / 12, v / 80, W / 12, H / 80);
  if (s > 0.84) return [...rampPick(RGB.ice, 0.3 + (s - 0.84) * 2.5, x, y, 1, 3), 40];
  if (hash(Math.floor(u), Math.floor(v) + 1200) > 0.998) return [...RGB.frost[3], 170];
  return null;
}

/* ---------- Schiffsfriedhof (Wrackfeld einer toten Flotte) ---------- */

/** Wie stark der Rumpf bei (u, v) weggerissen ist (> 0.6 = Loch ins All). */
const bgGraveHole = (u, v, W, H) => bgFbm(u, v, 160, 3, W, H, 101) + (bgFbm(u, v, 20, 2, W, H, 102) - 0.5) * 0.25;

/**
 * Rostfahne auf Rumpfplatten (ab v0.5.29): unter der oberen Plattenfuge (Nieten) läuft Rost in schmalen Streifen
 * nach unten. Spalten von 2 Pixeln, etwa jede siebte trägt eine Fahne mit eigener Länge. rowH = Plattenhöhe.
 * Liefert die Stärke 0 (kein Rost) bis 1 (direkt unter der Niete).
 */
function graveRust(u, v, rowH, seed) {
  const col = Math.floor(u / 2),
    row = Math.floor(v / rowH),
    lv = v - row * rowH;
  if (hash(col + seed, row * 7 + seed) < 0.86) return 0;
  const len = 6 + hash(col, row + seed * 3) * (rowH - 8);
  return lv < len ? 1 - lv / len : 0;
}

/**
 * Blick durch ein Loch im Rumpf auf das Gerippe eines tieferen Wracks (ab v0.5.29): gewaltige Spanten wie Rippen
 * eines toten Riesen, leicht gebogen, an einem Kiel aufgereiht; einige fehlen, dahinter das schwarze All mit
 * wenigen Sternen. Alles deutlich dunkler als der Rumpf davor, damit die Tiefe lesbar ist.
 * Nahtlos: Spantenabstand 20 teilt 640, die Biegung ist ein Sinus über die volle Breite.
 */
function graveDeep(u, v, x, y, W, H) {
  // Kiel: alle 160 Pixel ein breiter Längsträger, leicht schräg verschoben je Abschnitt
  const kc = Math.floor(u / 160),
    ku = u - kc * 160 - 80 - (hash(kc, 151) - 0.5) * 40,
    keel = Math.abs(ku) < 5;
  // Spanten: quer, zum Kiel hin nach oben gebogen (wie Rippen)
  const bend = Math.cos(((u - kc * 160) / 160) * TAU) * -4,
    rv = (((v + bend) % 20) + 20) % 20,
    ribId = (((Math.floor((v + bend) / 20)) % 32) + 32) % 32, // Nummer des Spants, nahtlos über 640 Pixel
    torn = hash(ribId + kc * 31, 152) > 0.72 && Math.abs(ku) > 18 + hash(ribId, 153) * 40; // Spant abgebrochen
  if (keel) {
    // Kiel mit Lichterreihe, fast alle Lampen tot
    if (Math.abs(ku) < 1 && v % 32 < 1.2) return hash(Math.floor(v / 32), kc + 154) > 0.85 ? [...BG_LIT.amber] : rampPick(RGB.hull, 0.3, x, y, 0, 3);
    return rampPick(RGB.hull, 0.25 + (ku < 0 ? 0.15 : 0) + (rv < 1 ? 0.1 : 0), x, y, 0, 4);
  }
  if (rv < 5 && !torn) {
    // Spant: oben die beleuchtete Kante, unten im Schatten; Rost tropft an der Unterseite
    if (rv > 3.6 && hash(Math.floor(u / 2), ribId + 155) > 0.8) return rampPick(RGB.rust, 0.25, x, y, 0, 3);
    return rampPick(RGB.hull, rv < 1.2 ? 0.55 : 0.3 - rv * 0.03, x, y, 0, 4);
  }
  // Schatten unter jedem Spant
  if (rv < 8 && !torn) return rampPick(RGB.hull, 0, x, y, 0, 0);
  const st = hash(Math.floor(u * 2) + 700, Math.floor(v * 2));
  if (st > 0.9975) return rgbOf('#9aaac0');
  if (st > 0.994) return rgbOf('#3d4859');
  return rampPick(RGB.hull, 0, x, y, 0, 0);
}

/**
 * Boden des Schiffsfriedhofs: Rumpfplatten eines riesigen Wracks in kaltem, fast schwarzem Stahl, fast alle
 * Lichter tot (nur selten glimmt Bernstein). Ab v0.5.29 laufen Rostfahnen von den Nieten nach unten, und durch
 * die großen Löcher sieht man auf das Gerippe eines noch tieferen Wracks (graveDeep). Die Lochränder sind
 * schmal verkohlt, nur selten glimmt dort noch Glut.
 */
function graveFar(u, v, x, y, W, H) {
  const m = bgGraveHole(u, v, W, H);
  if (m > 0.56) return graveDeep(u, v, x, y, W, H);
  if (m > 0.54) {
    if (hash(Math.floor(u * 2) + 800, Math.floor(v * 2)) > 0.993) return [...BG_LIT.amber];
    return rampPick(RGB.scorch, 0.05 + (0.56 - m) * 4, x, y, 0, 1);
  }
  // Rumpf deutlich dunkler als Gegner und Boss (die ja auch aus Wrackstahl sind), zum Lochrand hin verrußt
  let col = bgPlate(u, v, x, y, W, H, RGB.hull, [RGB.scorch[2], BG_LIT.amber]);
  const rust = graveRust(u, v, BG_PLATE_H, 161);
  if (rust > 0) col = bgMix(col, RGB.rust[rust > 0.6 ? 3 : 2], 0.35 + rust * 0.35);
  const soot = m > 0.46 ? ((m - 0.46) / 0.08) * 0.5 : 0;
  return bgMix(col, [0, 0, 0], 0.3 + soot);
}

/**
 * Prüft, ob bei (u, v) ein treibendes Wrackteil liegt: Rumpfplatte mit abgerissener Ecke oder Stück eines
 * Gitterträgers. Liefert null oder { val, lamp }.
 */
function graveDebris(u, v, W, H) {
  const c = bgCell(u, v, 64, W, H, 111);
  if (hash(c.id, 112) < 0.68) return null;
  const [p, q] = rot(c.dx, c.dy, hash(c.id, 113) * TAU),
    kind = hash(c.id, 114);
  if (kind < 0.55) {
    // Platte mit Fase und abgerissener Ecke, selten ein Notlicht
    const w = 5 + hash(c.id, 115) * 7,
      hh = 3 + hash(c.id, 116) * 4;
    if (Math.abs(p) >= w || Math.abs(q) >= hh || p + q > w * 0.85) return null;
    if (kind < 0.1 && Math.hypot(p + w - 2, q) < 0.9) return { val: 1, lamp: true };
    const bevel = q < -hh + 0.8 || p < -w + 0.8 ? 0.22 : q > hh - 0.8 || p > w - 0.8 ? -0.12 : 0;
    return { val: 0.28 + bevel + (Math.abs(p % 4) < 0.4 ? -0.08 : 0) };
  }
  // Trägerstück: zwei Gurte, Querstreben alle 4 Pixel
  const L = 10 + hash(c.id, 117) * 12;
  if (Math.abs(p) >= L || Math.abs(q) >= 1.8) return null;
  if (Math.abs(q) > 1.1) return { val: q < 0 ? 0.42 : 0.2 };
  return Math.abs(((((p + L) % 4) + 4) % 4) - 2) < 0.5 ? { val: 0.3 } : null;
}

/**
 * Toter Raumfahrer, der zwischen den Wracks treibt (ab v0.5.29): Helm mit dunklem Visier (ein matter
 * Bernsteinreflex), Rumpf mit Tornister, Arme und Beine schlaff abgespreizt, in jeder Zelle anders gedreht.
 * Etwa jede zwanzigste Zelle (80 Pixel, teilt 480 und 640) hat einen (Phil: selten). Liefert null oder { val (Helligkeit 0..1), visor, glint }.
 */
function graveCorpse(u, v, W, H) {
  const c = bgCell(u, v, 80, W, H, 171);
  if (hash(c.id, 172) < 0.955) return null;
  const [p, q] = rot(c.dx, c.dy, hash(c.id, 173) * TAU);
  if (Math.abs(p) > 9 || Math.abs(q) > 9) return null;
  // Helm: Kugel oben, das Visier zeigt zur Seite
  const hd = Math.hypot(p, q + 4.5);
  if (hd < 2.4) {
    if (hd < 1.6 && p > -0.6) return { visor: true, glint: p > 0.6 && q + 4.5 < -0.3 };
    return { val: 0.75 - (p + q + 4.5) * 0.08 };
  }
  // Rumpf mit Tornister (dunkler Kasten auf dem Rücken)
  if (Math.abs(p) < 2.2 && q > -2.4 && q < 2.6) return { val: p < -1.4 ? 0.3 : 0.6 - q * 0.04 };
  // Gliedmaßen: Strecken mit leichtem Knick, schlaff vom Körper weg
  const limb = (x0, y0, x1, y1, x2, y2) => Math.min(bgSegD(p, q, x0, y0, x1, y1), bgSegD(p, q, x1, y1, x2, y2)) < 0.9;
  if (limb(-2, -1.6, -5.5, 0.5, -6.5, 4) || limb(2, -1.6, 5, -4, 7.5, -5.5)) return { val: 0.5 };
  if (limb(-1.2, 2.4, -2.5, 5.5, -2, 8.5) || limb(1.2, 2.4, 3.5, 5, 5.5, 7)) return { val: 0.45 };
  return null;
}

/** Abstand von (p, q) zur Strecke (x0, y0)–(x1, y1). */
function bgSegD(p, q, x0, y0, x1, y1) {
  const dx = x1 - x0,
    dy = y1 - y0,
    t = clamp(((p - x0) * dx + (q - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p - x0 - dx * t, q - y0 - dy * t);
}

/**
 * Schwebende Ebene des Schiffsfriedhofs: treibende Wrackteile mit Schatten, kalter Staubschleier, dazu ab
 * v0.5.29 tote Raumfahrer in bleichen Anzügen (graveCorpse), die langsam zwischen den Trümmern treiben.
 */
function graveMid(u, v, x, y, W, H) {
  const b = graveCorpse(u, v, W, H);
  if (b) {
    if (b.visor) return b.glint ? [...BG_LIT.amber, 255] : [...rgbOf('#0c1012'), 255];
    return [...rampPick(RGB.steel, b.val * 0.7, x, y, 1, 4), 255]; // bleicher Anzug, kalt wie der Rumpf
  }
  if (graveCorpse(u - 5, v - 7, W, H)) return [0, 0, 0, 130];
  const d = graveDebris(u, v, W, H);
  if (d) return d.lamp ? [...BG_LIT.amber, 255] : [...rampPick(RGB.hull, d.val + 0.08, x, y, 0, 5), 255];
  if (graveDebris(u - 5, v - 7, W, H)) return [0, 0, 0, 130];
  const m = bgFbm(u, v, 160, 3, W, H, 118);
  if (m > 0.66) return [...rampPick(RGB.hull, (m - 0.66) * 3, x, y, 1, 3), 80];
  return null;
}

/* ---------- Glutschmiede (Höllenschmiede auf einem Lavamond) ----------
   Ab v0.5.22 im Stil des Ambossfürsten: fast schwarzer Obsidian in schroffen Platten, deren Fugen von unten
   glühen, breite Lavaströme mit treibender Kruste, Dornenfelder aus Obsidian mit glühenden Spitzen, Ascheregen.
   Grundsatz wie im Tiefenschlund: der Boden bleibt dunkel, Licht kommt nur aus Rissen, Lava und Glut, damit
   Gegner und Kugeln davor lesbar bleiben. */

/** Lavafarbe nach Glut k (0 = dunkelrot erkaltend, 1 = weißglühend) mit Dithering. */
const bgLava = (k, x, y) => rampPick(RGB.fire, 0.15 + k * 0.85, x, y, 1, 5);

/**
 * Obsidiandorn auf dem Boden: Kegel aus Zellrauschen (Zellgröße 40, etwa jede vierte Zelle). Liefert null
 * oder { h (0 am Fuß bis 1 an der Spitze), lit (Flanke zur Lava hin, also nach unten, 0..1), hot (Spitze glüht),
 * ridge (auf einem Grat) }. Von oben gesehen ein Stern aus scharfen Graten.
 */
function smeltThorn(u, v, W, H) {
  const c = bgCell(u, v, 40, W, H, 241);
  if (hash(c.id, 242) < 0.72) return null;
  const r = 6 + hash(c.id, 243) * 6,
    n = 4 + Math.floor(hash(c.id, 245) * 3), // Zahl der Grate (4 bis 6)
    a = Math.atan2(c.dy, c.dx) + hash(c.id, 246) * TAU,
    // Sternform: Grate reichen bis r, zwischen ihnen zieht sich der Fuß auf knapp die Hälfte ein
    arm = Math.abs(Math.cos((a * n) / 2)),
    rr = r * (0.45 + 0.55 * arm ** 1.5),
    d = Math.hypot(c.dx, c.dy) / rr;
  if (d > 1) return null;
  return { h: (1 - d) * (0.5 + arm * 0.5), lit: Math.max(0, c.dy / r), hot: hash(c.id, 244) > 0.5, ridge: arm > 0.95 };
}

/**
 * Boden der Glutschmiede: Obsidianplatten (Zellen, glasig, Licht von unten aus der Lava), deren Fugen in
 * Flecken rot nachglühen; breite Lavaströme mit weißem Kern und treibenden Krustenschollen; Lavaseen;
 * Dornenfelder mit Schatten nach oben; Aschefelder dämpfen das Bild.
 */
function forgeFar(u, v, x, y, W, H) {
  // Dornen zuerst: sie stehen auch in Lava und Asche
  const th = smeltThorn(u, v, W, H);
  if (th) {
    if (th.hot && th.h > 0.8) return bgLava(0.3 + th.h * 0.6, x, y); // Glühende Spitze
    // Flanke zur Lava (unten) rot angestrahlt, abgewandte Seite schwarz; Grat dazwischen etwas heller
    if (th.lit > 0.55 && th.h < 0.35) return rampPick(RGB.fire, 0.1 + th.lit * 0.15, x, y, 1, 2); // Saum im Lavalicht
    return rampPick(RGB.basalt, (th.ridge ? 0.3 : 0.08) + th.h * 0.35 - th.lit * 0.15, x, y, 0, 5); // Grate hell, Flanken dunkel
  }
  // Schatten der Dornen fällt nach oben (Licht von unten)
  if (smeltThorn(u, v + 7, W, H)) return rampPick(RGB.basalt, 0, x, y, 0, 0);

  const lake = bgFbm(u, v, 160, 3, W, H, 151);
  // Lavasee: Kruste aus Schollen, dazwischen gleißende Spalten; Ufer dunkelrot
  if (lake > 0.68) {
    const c = bgCell(u, v, 10, W, H, 152),
      e = c.d2 - c.d1;
    if (e > 1.1 && hash(c.id, 153) > 0.15) return rampPick(RGB.basalt, 0.05 + bgBulge(e, 4) * 0.12, x, y, 0, 2);
    return bgLava(0.45 + (lake - 0.68) * 2 + (e < 0.6 ? 0.2 : 0), x, y);
  }
  if (lake > 0.65) return rampPick(RGB.fire, 0.1, x, y, 0, 1);

  // Lavastrom: breiter als früher, weißer Kern, treibende Schollen am Rand
  const river = bgRidge(u, v, 80, 3, W, H, 154);
  if (river > 0.955) return bgLava(0.55 + (river - 0.955) * 10, x, y);
  if (river > 0.92) {
    const c = bgCell(u, v, 5, W, H, 159),
      e = c.d2 - c.d1;
    if (e > 0.9 && hash(c.id, 160) > 0.35) return rampPick(RGB.basalt, 0.06, x, y, 0, 2); // Krustenscholle
    return bgLava(0.2 + (river - 0.92) * 9, x, y);
  }
  if (river > 0.89) return rampPick(RGB.fire, 0.06, x, y, 0, 1); // Hitzesaum

  // Obsidianplatten: schroffe Zellen, Facetten (wie Glas) statt weicher Kuppeln
  const c = bgCell(u, v, 14, W, H, 155),
    e = c.d2 - c.d1,
    heat = bgFbm(u, v, 80, 2, W, H, 157); // wo es unter der Kruste noch heiß ist
  if (e < 0.9) {
    // Fuge: in heißen Gegenden glüht sie von unten, sonst schwarz
    if (heat > 0.64) return bgLava((heat - 0.64) * 2.5 + (0.9 - e) * 0.2, x, y);
    if (heat > 0.58) return rampPick(RGB.fire, 0.08, x, y, 0, 1);
    return rampPick(RGB.basalt, 0, x, y, 0, 0);
  }
  // Hitzehof neben glühenden Fugen
  if (heat > 0.66 && e < 2) return rampPick(RGB.fire, 0.04, x, y, 0, 1);
  const a = hash(c.id, 156) * TAU,
    g = (c.dx * Math.cos(a) + c.dy * Math.sin(a)) / 14, // Neigung der Facette
    ash = bgFbm(u, v, 160, 2, W, H, 156) + (bgFbm(u, v, 10, 1, W, H, 158) - 0.5) * 0.15,
    val = 0.06 + hash(c.id, 158) * 0.1 + g * 0.14 + (c.dy > 3 && e < 2.4 ? 0.06 : 0); // Unterkante fängt Lavalicht
  // Glasiger Glanzstrich auf manchen Platten
  if (hash(c.id, 159) > 0.86 && Math.abs(g - 0.25) < 0.04) return rampPick(RGB.basalt, 0.5, x, y, 2, 4);
  return rampPick(ash > 0.62 ? RGB.steel2 : RGB.basalt, ash > 0.62 ? val * 0.8 : val, x, y, 0, 3);
}

/**
 * Prüft, ob bei (u, v) ein schwebender Schlackebrocken der mittleren Ebene liegt. Liefert null oder
 * { val, glow } (glow > 0 = von unten angeglühte Kante).
 */
function forgeChunk(u, v, W, H) {
  const c = bgCell(u, v, 56, W, H, 161);
  if (hash(c.id, 162) < 0.72) return null;
  const r = 4 + hash(c.id, 163) * 7,
    d = Math.hypot(c.dx, c.dy) / (r * artJag(c.dx, c.dy, c.id % 97, 5)); // weniger, schärfere Zacken
  if (d > 1) return null;
  return { val: 0.2 - c.dx * 0.02 - c.dy * 0.03, glow: c.dy > r * 0.35 && d > 0.65 ? d : 0 };
}

/** Schwebende Ebene: Schlackebrocken mit Glutkante und Schatten, schwere Rauchschwaden, Ascheflocken, Funken. */
function forgeMid(u, v, x, y, W, H) {
  const k = forgeChunk(u, v, W, H);
  if (k) {
    return k.glow ? [...bgLava(0.4, x, y), 255] : [...rampPick(RGB.basalt, k.val, x, y, 0, 4), 255];
  }
  if (forgeChunk(u - 5, v - 7, W, H)) return [0, 0, 0, 140];
  // Funken (aufsteigende Glut) und graue Ascheflocken
  const cell = hash(Math.floor(u), Math.floor(v) + 1700);
  if (cell > 0.9975) return [...BG_LIT.lava, 230];
  if (cell < 0.003) return [...rampPick(RGB.steel2, 0.55, x, y, 3, 4), 170];
  // Rauch: dicke, dunkle Schwaden, unten rot angestrahlt
  const sm = bgFbm(u + v * 0.25, v, 80, 3, W, H, 164);
  if (sm > 0.6) {
    const under = bgFbm(u + v * 0.25, v + 6, 80, 3, W, H, 164) < sm - 0.03; // Unterkante der Schwade
    return under
      ? [...rampPick(RGB.fire, 0.1, x, y, 0, 1), 70]
      : [...rampPick(RGB.basalt, 0.05 + (sm - 0.6) * 0.5, x, y, 0, 2), Math.round(70 + (sm - 0.6) * 380)];
  }
  return null;
}

/* ---------- Singularität (Schwarzes Loch mit Akkretionsscheibe) ---------- */

/**
 * Boden der Singularität (ab v0.5.26 im Stil des Horizontfressers): fast schwarzer Abgrund, Licht nur aus der
 * Akkretionsscheibe. Wenige, schmale Glutströme ziehen schräg durch das Bild, ihr Kern glüht weißorange, der Saum
 * verglimmt violett. Sterne sind von der Gezeitenkraft zu langen Fäden zerrissen, die zum Loch (nach oben) zeigen
 * (Spaghettifizierung: heller Kopf unten, verblassender Schweif oben). Vereinzelt liegen kleine Schlünde im Boden:
 * ein schwarzer Kern mit orangem Photonenring und violettem Linsenhof. Das Loch selbst ist nicht im Bild.
 */
function voidFar(u, v, x, y, W, H) {
  // Kleiner Schlund: schwarzer Kern, dünner Photonenring, schwacher violetter Hof
  const m = bgCell(u, v, 120, W, H, 176);
  if (hash(m.id, 177) > 0.6) {
    const r = 5 + hash(m.id, 178) * 6,
      d = Math.hypot(m.dx, m.dy * 1.25); // leicht gekippt wie der Boden
    if (d < r) return rampPick(RGB.abyss, 0, x, y, 0, 0);
    if (d < r + 1.2) return rampPick(RGB.disk, 0.75 + (m.dy > 0 ? 0.2 : 0), x, y, 3, 5);
    if (d < r * 2.2 && Math.abs(((Math.atan2(m.dy, m.dx) + d * 0.35) / TAU) * 5 % 1) < 0.18)
      return rampPick(RGB.aether, 0.45 - (d - r) / (r * 1.2) * 0.35, x, y, 0, 3); // eingesogene Spiralfäden
  }
  // Verbiegung: die Ströme schwingen langsam hin und her
  const bend = (bgFbm(u, v, 160, 2, W, H, 171) - 0.5) * 90,
    // Strömung schräg: Leseposition entlang einer Diagonale verschoben (Verschiebung selbst periodisch)
    sv = v + bend + u * 0.5,
    band = pn(u / 160, sv / 8, W / 160, H / 8) * 0.6 + pn(u / 40, sv / 4, W / 40, H / 4) * 0.4,
    heat = bgFbm(u, v, 160, 3, W, H, 172);
  // Zerrissene Sterne: senkrechte Fäden, unten ein heller Kopf, nach oben dünner und dunkler
  const c = bgCell(u, v, 24, W, H, 173);
  if (hash(c.id, 174) > 0.5) {
    const len = 6 + hash(c.id, 175) * 14,
      up = -c.dy; // Abstand über dem Kopf
    if (Math.abs(c.dx) < 0.45 && up > -0.8 && up < len) {
      if (up < 0.8) return hash(c.id, 176) > 0.7 ? [...BG_LIT.aetherHot] : rampPick(RGB.disk, 0.85, x, y, 3, 5);
      return rampPick(RGB.aether, 0.55 - (up / len) * 0.5, x, y, 0, 4);
    }
  }
  // Glutströme: nur der schmale Kamm des Bandes leuchtet (Kern weißorange, Saum dunkelrot und violett)
  if (band > 0.63) {
    const k = (band - 0.63) * 3;
    if (heat + BAY[(y & 3) * 4 + (x & 3)] * 0.06 > 0.5) return rampPick(RGB.disk, k * 1.1 + 0.15, x, y, 0, 5);
    return rampPick(RGB.aether, k * 0.75 + 0.05, x, y, 0, 3);
  }
  // Grund: sehr dunkles Violett, zu den Strömen hin etwas heller (violetter Staub)
  return rampPick(RGB.abyss, 0.12 + Math.max(0, band - 0.4) * 0.7, x, y, 0, 3);
}

/**
 * Prüft, ob bei (u, v) eine Gravitationslinse der mittleren Ebene liegt: ein Ring aus verbogenem Licht um
 * einen unsichtbaren dunklen Körper (Einstein-Ring). Liefert null oder { k: Helligkeit 0..1, core, hot (oranger statt violetter Ring) }.
 */
function voidLens(u, v, W, H) {
  const c = bgCell(u, v, 80, W, H, 181);
  if (hash(c.id, 182) < 0.78) return null;
  const r = 6 + hash(c.id, 183) * 9,
    d = Math.hypot(c.dx, c.dy);
  if (d < r * 0.55) return { k: 0, core: true };
  const ring = Math.abs(d - r);
  if (ring > 1.4) return null;
  // Ring nicht gleichmäßig: auf einer Seite heller (Lichtquelle dahinter)
  const side = 0.5 + 0.5 * Math.cos(Math.atan2(c.dy, c.dx) - hash(c.id, 184) * TAU);
  return { k: (1 - ring / 1.4) * (0.4 + side * 0.6), core: false, hot: hash(c.id, 189) > 0.5 }; // hot: oranger Photonenring
}

/**
 * Schwebende Ebene der Singularität: Linsenringe mit dunklem Kern (abwechselnd violett und als oranger
 * Photonenring), Trümmer, die die Gezeitenkraft zu langen Splittern zum Loch hin (nach oben) zieht, und ein
 * feiner Gasschleier.
 */
function voidMid(u, v, x, y, W, H) {
  const l = voidLens(u, v, W, H);
  if (l) {
    if (l.core) return [0, 0, 0, 200];
    const ramp = l.hot ? RGB.disk : RGB.aether;
    return [...rampPick(ramp, 0.3 + l.k * 0.7, x, y, 2, 5), Math.round(110 + l.k * 145)];
  }
  // Trümmer: dunkle Splitter, nach oben lang gezogen; die Unterkante glüht im Licht der Scheibe,
  // nach oben läuft ein Schweif aus zerrissenem Gestein aus
  const c = bgCell(u, v, 40, W, H, 185);
  if (hash(c.id, 186) > 0.74) {
    const r = 1.5 + hash(c.id, 187) * 3,
      stretch = 1 + Math.max(0, -c.dy) / (r * 0.9), // oberhalb der Mitte zieht sich der Splitter lang
      d = Math.hypot(c.dx * stretch, c.dy / (c.dy < 0 ? 3 : 1)) / (r * artJag(c.dx, c.dy, c.id % 89, 6));
    if (d < 1)
      return [
        ...(c.dy > r * 0.3 && d > 0.55
          ? rampPick(RGB.disk, 0.55 + (d - 0.55), x, y, 2, 5)
          : rampPick(RGB.abyss, 0.35 + c.dy * 0.04, x, y, 0, 3)),
        255
      ];
  }
  const g = bgFbm(u - v * 0.5, v, 80, 3, W, H, 188);
  if (g > 0.68) return [...rampPick(RGB.aether, (g - 0.68) * 1.6, x, y, 0, 2), 45];
  return null;
}

/* ---------- Trugbild-Bastion (Festung einer Maschinen-KI, ab v0.4.42) ---------- */

/* Rampen RGB.neon (Festungsmetall) und RGB.holo (Cyan-Licht) stehen in js/holoart.js; die Ebenen entstehen erst
   beim ersten Zeichnen, dann sind sie da. */
const BG_HOLO = { tile: 40, neon: rgbOf('#ff5ad8'), neonHot: rgbOf('#ffd0f4'), cyan: rgbOf('#78fff0'), void: rgbOf('#0a0614') };

/**
 * Gesicht der Maskenträger als Relief oder Zeichnung (ab v0.5.34): (dx, dy) = Lage zur Mitte, rx/ry = Radien.
 * Liefert null außerhalb, sonst { k, l }: k = 'rim' (Fuge um die Maske), 'eye' (Augenschlitz), 'mouth' (Mund),
 * 'skin' (Fläche), l = Licht 0 … 1 aus der Wölbung (Licht von oben links).
 */
function bgMaskFace(dx, dy, rx, ry) {
  const du = dx / rx,
    dv = dy / ry,
    w = 1 - Math.max(0, dv) * 0.28,
    q = (du / w) ** 2 + dv ** 2;
  if (q > 1) return null;
  if (q > 0.86) return { k: 'rim', l: 0 };
  for (const s of [-1, 1]) {
    const ex = du - s * 0.38,
      ey = dv + 0.16 + s * ex * 0.4;
    if (Math.abs(ex) < 0.28 && Math.abs(ey) < 0.12 - Math.abs(ex) * 0.22) return { k: 'eye', l: 1 };
  }
  if (Math.abs(dv - 0.52) < 0.05 && Math.abs(du) < 0.24) return { k: 'mouth', l: 0 };
  const z = Math.sqrt(1 - q);
  return { k: 'skin', l: clamp(0.35 + (-du * 0.45 - dv * 0.55) * (1 - z) + z * 0.25, 0, 1) };
}

/**
 * Boden der Trugbild-Bastion: dunkle Bodenplatten im 40er-Raster mit Fase (Licht von oben links). In den Fugen
 * laufen Neonleitungen, die abschnittsweise leuchten; dazwischen Leiterbahnen in Cyan mit Lötpunkten, und ab und
 * zu ein Projektionsring auf dem Boden (dort entstehen die Trugbilder).
 */
function holoFar(u, v, x, y, W, H) {
  const T = BG_HOLO.tile,
    tc = Math.floor(u / T),
    tr = Math.floor(v / T),
    lu = u - tc * T,
    lv = v - tr * T;
  // Gesichtsrelief (ab v0.5.34): selten (etwa jede fünfte Zelle) ist ein gestohlenes Gesicht in den Boden geprägt, groß, blass und mit
  // glimmenden Augenschlitzen, als würde die Festung von unten zusehen
  const fc = bgCell(u, v, 160, W, H, 261);
  if (hash(fc.id, 262) > 0.8) {
    const sz = 0.8 + hash(fc.id, 263) * 0.5,
      f = bgMaskFace(fc.dx, fc.dy, 15 * sz, 19 * sz);
    if (f) {
      if (f.k == 'rim') return rampPick(RGB.neon, 0.02, x, y, 0, 1);
      if (f.k == 'eye') return hash(fc.id, 264) > 0.3 ? (f.l > 0.5 && (x + y) % 3 == 0 ? BG_HOLO.neonHot : BG_HOLO.neon) : BG_HOLO.void;
      if (f.k == 'mouth') return BG_HOLO.void;
      return rampPick(RGB.masq, 0.18 + f.l * 0.55, x, y, 1, 4);
    }
  }
  // Projektionsring: Kreis aus Cyan mit Strichen nach innen
  const c = bgCell(u, v, 80, W, H, 231);
  if (hash(c.id, 232) > 0.75) {
    const r = 10 + hash(c.id, 233) * 6,
      d = Math.hypot(c.dx, c.dy);
    if (Math.abs(d - r) < 0.6) return BG_HOLO.cyan;
    if (d < r && Math.abs(((Math.atan2(c.dy, c.dx) / TAU) * 16 + 16) % 1 - 0.5) < 0.08 && d > r - 3)
      return rampPick(RGB.holo, 0.5, x, y, 1, 4);
  }
  // Fugen mit Neonleitung: leuchtet in Abschnitten (Rauschen entlang der Fuge)
  if (lu < 1.2 || lv < 1.2) {
    const along = lu < 1.2 ? v : u,
      on = pn(along / 20, (lu < 1.2 ? tc : tr + 40) * 3.7, (lu < 1.2 ? H : W) / 20, 99) > 0.55;
    if (on) return lu < 0.6 || lv < 0.6 ? BG_HOLO.neonHot : BG_HOLO.neon;
    return rampPick(RGB.neon, 0, x, y, 0, 0);
  }
  // Fase: obere und linke Kante hell, untere und rechte dunkel
  if (lu < 2.2 || lv < 2.2) return rampPick(RGB.neon, 0.45, x, y, 2, 4);
  if (lu > T - 1.2 || lv > T - 1.2) return rampPick(RGB.neon, 0.05, x, y, 0, 1);
  // Leiterbahnen: je Platte eine waagerechte und eine senkrechte Bahn an zufälliger Stelle, mit Lötpunkt
  const hy = 6 + Math.floor(hash(tc, tr + 60) * (T - 12)),
    hx = 6 + Math.floor(hash(tc + 60, tr) * (T - 12));
  if (Math.hypot(lu - hx, lv - hy) < 1.4) return BG_HOLO.cyan;
  if ((Math.abs(lv - hy) < 0.4 && lu > 4 && lu < hx) || (Math.abs(lu - hx) < 0.4 && lv > hy && lv < T - 4))
    return hash(tc, tr + 61) > 0.5 ? rampPick(RGB.holo, 0.35, x, y, 1, 3) : rampPick(RGB.neon, 0.55, x, y, 2, 4);
  const tone = hash(tc * 3, tr + 62) - 0.5,
    grime = bgFbm(u, v, 40, 2, W, H, 234) - 0.5;
  return rampPick(RGB.neon, 0.16 + tone * 0.12 + grime * 0.15, x, y, 0, 3);
}

/**
 * Schwebende Ebene der Trugbild-Bastion: Holo-Tafeln (durchscheinende Rechtecke mit Rahmen, Scanlinien und
 * Zeichenreihen) und einzelne echte Träger. Auch hier gilt die Regel des Sektors: Nur die Träger werfen
 * Schatten, die Tafeln nicht.
 */
function holoMid(u, v, x, y, W, H) {
  const c = bgCell(u, v, 80, W, H, 241),
    kind = hash(c.id, 242);
  // Echter Träger: schmaler Balken quer, mit Schatten nach unten rechts
  const beam = (dx, dy) => kind < 0.3 && Math.abs(dy) < 2.2 && Math.abs(dx) < 14 + hash(c.id, 243) * 10;
  if (beam(c.dx, c.dy)) return [...rampPick(RGB.neon, c.dy < -1 ? 0.6 : 0.3, x, y, 1, 5), 255];
  const cs = bgCell(u - 5, v - 7, 80, W, H, 241);
  if (hash(cs.id, 242) < 0.3 && beam(cs.dx, cs.dy)) return [0, 0, 0, 120];
  if (kind < 0.62) return null;
  // Holo-Tafel: Rahmen hell, Inneres sehr blass mit Scanlinien und kurzen Zeichenreihen
  const w = 10 + hash(c.id, 244) * 10,
    h = 6 + hash(c.id, 245) * 6;
  if (Math.abs(c.dx) > w || Math.abs(c.dy) > h) return null;
  const col = hash(c.id, 246) > 0.5 ? BG_HOLO.cyan : BG_HOLO.neon;
  if (Math.abs(c.dx) > w - 0.6 || Math.abs(c.dy) > h - 0.6) return [...col, 170];
  // Jede zweite Tafel zeigt statt Zeichen ein Gesicht, das herüberstarrt (ab v0.5.34)
  if (hash(c.id, 247) > 0.5) {
    const f = bgMaskFace(c.dx, c.dy + 0.5, h * 0.7, h * 0.85);
    if (f && f.k != 'skin') return [...col, f.k == 'eye' ? 230 : 150];
    if (f) return [...col, 30 + f.l * 50];
    return [...col, (y & 3) < 1 ? 34 : 14];
  }
  const row = Math.floor((c.dy + h) / 2.5),
    glyph = Math.abs((c.dy + h) % 2.5) < 1 && hash(Math.floor((c.dx + w) / 1.5), row + c.id) > 0.45 && c.dx < w * (0.2 + hash(row, c.id) * 0.7);
  if (glyph) return [...col, 140];
  return [...col, (y & 3) < 1 ? 40 : 18];
}

/**
 * Vordergrund der Trugbild-Bastion: Neonstreben ragen vom Rand herein, mit Lichtleiste an der Unterkante und
 * einer flimmernden Holo-Verlängerung (gestrichelt), die weiter ins Bild reicht als die echte Strebe.
 */
function fgHolo(edge, right, u, v, x, y) {
  const k = Math.floor(v / 36),
    on = hash(k, right ? 251 : 252) > 0.35,
    len = 8 + hash(k, right ? 253 : 254) * 12,
    y0 = k * 36 + 18,
    dy = v - y0;
  if (edge < 2) return [...rampPick(RGB.neon, 0.3, x, y, 0, 3), 255];
  if (!on || Math.abs(dy) > 3) return null;
  // Kameraauge am Ende der echten Strebe (ab v0.5.34): Magenta-Linse in dunkler Fassung
  const cam = Math.hypot(edge - len + 1, dy);
  if (cam < 3) return cam < 1.2 ? [...BG_HOLO.neonHot, 255] : cam < 2 ? [...BG_HOLO.neon, 255] : [...BG_HOLO.void, 255];
  if (edge < len) {
    if (dy > 2.2) return [...BG_HOLO.neon, 255];
    return [...rampPick(RGB.neon, dy < -1.5 ? 0.6 : 0.25, x, y, 0, 4), 255];
  }
  // Holo-Verlängerung: nur Umriss, gestrichelt
  if (edge < len + 8 && Math.abs(Math.abs(dy) - 2.6) < 0.4 && Math.floor(edge) % 3 != 0) return [...BG_HOLO.cyan, 150];
  return null;
}

/**
 * Wand der Trugbild-Bastion: Metallplatten wie in Kerberos im dunklen Festungsviolett, in den Fugen ab und zu
 * eine Neonnaht, auf manchen Platten Lüftungsgitter in Cyan.
 */
function wallHolo(u, v, x, y) {
  const lu = u % 16,
    lv = v % 24;
  // Maskengalerie (ab v0.5.34): in manchen Platten hängt ein gestohlenes Gesicht, die Augen glimmen
  const pc = Math.floor(u / 16),
    pr = Math.floor(v / 24);
  if (hash(pc + 31, pr + 7) > 0.55) {
    const f = bgMaskFace(lu - 8, lv - 12, 5.5, 7.5);
    if (f) {
      if (f.k == 'rim') return RGB.neon[0];
      if (f.k == 'eye') return BG_HOLO.neon;
      if (f.k == 'mouth') return BG_HOLO.void;
      return rampPick(RGB.masq, 0.15 + f.l * 0.6, x, y, 1, 5);
    }
  }
  if ((lu < 0.5 || lv < 0.5) && pn(u / 8, v / 8, WALL_TW / 8, WALL_TH / 8) > 0.55) return BG_HOLO.neon;
  return wallMech(u, v, x, y, RGB.neon);
}

/* ---------- Sonnenkorona (Oberfläche eines sterbenden Sterns) ---------- */

/**
 * Saugader des Heliarchen (ab v0.5.33): Der Sonnentrinker zapft den Stern über schwarze Adern an, die längs der
 * Flugrichtung nach oben laufen, zu ihm hin. Je Spalte (96 Spielpixel) höchstens ein Stamm, der sanft pendelt
 * (Sinus mit ganzer Periodenzahl über die Ebenenhöhe, darum nahtlos), dazu feine Seitenwurzeln aus Grat-Rauschen
 * nahe am Stamm. Liefert 0 (keine Ader), 1 (glühender Rand), 2 (schwarzer Kern) oder 3 (pochender Knoten).
 */
function sunDrain(u, v, W, H) {
  const col = Math.floor(u / 96);
  if (hash(col, 235) < 0.6) return 0; // nur wenige Spalten haben einen Stamm
  const ph = hash(col, 236) * TAU,
    cx = col * 96 + 48 + Math.sin((v / H) * TAU * 2 + ph) * 22 + Math.sin((v / H) * TAU * 5 + ph * 2) * 6,
    d = Math.abs(u - cx),
    w = 1.6 + Math.sin((v / H) * TAU * 3 + ph) * 0.6; // Stamm wird dicker und dünner
  // Knoten: in festen Abständen eine Verdickung, in der Licht pocht
  const nv = (((v + hash(col, 237) * 80) % 80) + 80) % 80;
  if (Math.hypot(d * 0.9, nv - 40) < 3.2) return 3;
  if (d < w) return 2;
  if (d < w + 1.1) return 1;
  // Seitenwurzeln: feine Grate, nur nahe am Stamm
  if (d < 20) {
    const r = bgRidge(u, v, 40, 2, W, H, 238);
    if (r > 0.985 - d * 0.0006) return 2;
    if (r > 0.965 - d * 0.0006) return 1;
  }
  return 0;
}

/**
 * Boden der Sonnenkorona: Granulation der Photosphäre (gewölbte Plasmazellen, innen heller, die Fugen dazwischen
 * dunkelrot), lange dunkle Filamente und Sonnenflecken. Ab v0.5.33 bedrohlicher, aber nicht dunkler: Die Flecken
 * sind Schlünde mit einem Kranz bleicher Zähne, und durch das Plasma ziehen die schwarzen Saugadern des
 * Heliarchen mit glühendem Rand und hellen Knoten, in denen das abgezapfte Licht pocht. Das Plasma ist dunkler
 * (tiefes Rot statt Orange), damit die hellen Gegner aus Knochen und Gold davor klar zu sehen sind; das Licht von
 * unten legt das Spiel selbst darüber (js/sun.js).
 */
function sunFar(u, v, x, y, W, H) {
  // Schlund (Sonnenfleck): schwarzer Rachen, am Rand ein Kranz bleicher Zähne nach innen, darum die Penumbra
  const spot = bgCell(u, v, 160, W, H, 241);
  if (hash(spot.id, 242) > 0.45) {
    const r = 6 + hash(spot.id, 243) * 10,
      d = Math.hypot(spot.dx, spot.dy) / r,
      a = Math.atan2(spot.dy, spot.dx),
      tri = Math.abs(((((a / TAU) * 13 + hash(spot.id, 244)) % 1) + 1) % 1 - 0.5) * 2; // 0 an der Zahnspitze
    if (d < 0.5 && d > 0.5 - 0.22 * (1 - tri)) return rampPick(RGB.glareBone, 0.55 + (d - 0.3), x, y, 2, 5);
    if (d < 0.5) return rampPick(RGB.umbra, 0.02 + d * 0.15, x, y, 0, 1);
    if (d < 1) {
      const fib = Math.abs(Math.sin(a * 18 + d * 3)) < 0.4;
      return rampPick(fib ? RGB.solar : RGB.umbra, fib ? 0.15 + d * 0.2 : 0.35, x, y, 0, 3);
    }
  }
  // Saugadern: schwarzer Kern, glühender Rand, an Knoten pocht das abgezapfte Licht weißgold
  const dr = sunDrain(u, v, W, H);
  if (dr == 3) return rampPick(RGB.solar, 0.9, x, y, 4, 5);
  if (dr == 2) return rampPick(RGB.umbra, 0.08, x, y, 0, 2);
  if (dr == 1) return rampPick(RGB.solar, 0.7, x, y, 3, 5);
  // Filamente: lange, dunkle Fäden aus kühlerem Plasma
  const fil = bgRidge(u + v * 0.4, v, 80, 3, W, H, 244);
  if (fil > 0.975) return rampPick(RGB.umbra, 0.45, x, y, 1, 4);
  // Granulation: Plasmazellen mit heller Mitte, tiefe Fugen dazwischen
  const c = bgCell(u, v, 10, W, H, 245),
    e = c.d2 - c.d1;
  if (e < 0.7) return rampPick(RGB.umbra, 0.15, x, y, 0, 2);
  const glow = bgFbm(u, v, 160, 2, W, H, 246),
    val = 0.04 + bgBulge(e, 4) * 0.22 + (glow - 0.5) * 0.28 + hash(c.id, 247) * 0.05;
  // Einzelne Zellen kochen hell auf (Fackeln), selten
  if (hash(c.id, 248) > 0.992 && e > 2) return rampPick(RGB.solar, 0.5 + bgBulge(e, 4) * 0.25, x, y, 2, 4);
  return rampPick(RGB.solar, val, x, y, 0, 2);
}

/**
 * Schwebende Ebene der Sonnenkorona: Protuberanzen als leuchtende Bögen (halbdurchsichtig), dunkle Gesteinsbrocken
 * mit glühender Unterkante und ihrem Schatten nach oben (das Licht kommt vom Stern), dazu helle Funken. Ab v0.5.33
 * treiben dazwischen ausgebleichte Gerippe: Wirbelsäule mit Rippenbögen, die Unterseite im Sternlicht, der
 * Schatten fällt nach oben.
 */
function sunMid(u, v, x, y, W, H) {
  // Gerippe: senkrechte Wirbelsäule, Rippen biegen sich nach unten (zum Stern hin)
  const bc = bgCell(u, v, 160, W, H, 255);
  if (hash(bc.id, 256) > 0.75) {
    const len = 14 + hash(bc.id, 257) * 10,
      dx = bc.dx,
      dy = bc.dy,
      spine = Math.abs(dx) < 1.3 && Math.abs(dy) < len,
      k = Math.round(dy / 5),
      rib = Math.abs(k) <= len / 5 - 1 && Math.abs(dx) < 12 - Math.abs(k) * 1.2 && Math.abs(dy - k * 5 - dx * dx * 0.035) < 0.9;
    if (spine || rib) {
      const lit = rib ? dy - k * 5 - dx * dx * 0.035 > 0.2 : Math.abs(((dy % 3) + 3) % 3 - 1.5) < 0.5;
      return [...rampPick(RGB.glareBone, lit ? 0.45 : 0.15, x, y, 0, 3), 255]; // gedämpft: keine Verwechslung mit Gegnern
    }
    // Schatten des Gerippes nach oben
    if (Math.abs(dx) < 12 && dy < -len && dy > -len - 16) return [0, 0, 0, 60];
  }
  // Gesteinsbrocken: Unterseite glüht, Schatten fällt nach oben (Versatz nach unten prüfen)
  const c = bgCell(u, v, 64, W, H, 251);
  if (hash(c.id, 252) > 0.74) {
    const r = 3 + hash(c.id, 253) * 5,
      d = Math.hypot(c.dx, c.dy) / (r * artJag(c.dx, c.dy, c.id % 83, 7));
    if (d < 1) return [...(c.dy > r * 0.35 && d > 0.6 ? rampPick(RGB.solar, 0.75, x, y, 3, 5) : rampPick(RGB.umbra, 0.3 - c.dy * 0.04, x, y, 0, 4)), 255];
  }
  const sh = bgCell(u, v + 8, 64, W, H, 251);
  if (hash(sh.id, 252) > 0.74) {
    const r = 3 + hash(sh.id, 253) * 5;
    if (Math.abs(sh.dx) < r * 0.9 && sh.dy < 0 && sh.dy > -r * 3) return [0, 0, 0, 90];
  }
  if (hash(Math.floor(u), Math.floor(v) + 2500) > 0.998) return [...BG_LIT.sunHot, 230];
  // Protuberanzen: Bogen-Rauschen (gestreckte Grate), außen rot, innen gold, halbdurchsichtig
  const arc = bgRidge(u * 0.7 + Math.sin(v / 40) * 8, v, 80, 2, W, H, 254);
  if (arc > 0.96) return [...rampPick(RGB.solar, 0.35 + (arc - 0.96) * 10, x, y, 2, 4), Math.round(50 + (arc - 0.96) * 2000)];
  return null;
}

/* ---------- Sternenkarte ---------- */

/**
 * Hintergrund der Sternenkarte: tiefes All mit violetten und türkisen Nebeln und Sternen in drei Größen.
 * Kachelt wie die übrigen Ebenen, wird aber flach (nicht als Mode-7-Boden) gezeichnet.
 */
function mapFar(u, v, x, y, W, H) {
  const st = hash(Math.floor(u * 2) + 900, Math.floor(v * 2));
  if (st > 0.999) return [...BG_LIT.cyanHot];
  if (st > 0.9975) return rgbOf('#9c90d0');
  if (st > 0.995) return rgbOf('#3d3468');
  // Heller Stern mit Kreuz-Schein (wenige)
  const c = bgCell(u, v, 80, W, H, 123);
  if (hash(c.id, 124) > 0.7) {
    const lit = bgLamp(c.d1, 0.9, BG_LIT.cyan, BG_LIT.cyanHot, RGB.storm[0], x, y);
    if (lit) return lit;
    if ((Math.abs(c.dx) < 0.4 && Math.abs(c.dy) < 4) || (Math.abs(c.dy) < 0.4 && Math.abs(c.dx) < 4))
      return rgbOf('#61559a');
  }
  const n1 = bgFbm(u, v, 160, 4, W, H, 121),
    n2 = bgFbm(u, v, 80, 3, W, H, 122);
  // Türkiser Nebel nur dort, wo er heller wäre als der violette (sonst entsteht ein dunkler Saum)
  const sv = Math.max(0, n1 - 0.42) * 1.5,
    tv = (n2 - 0.5) * 2;
  if (tv > sv) return rampPick(RGB.teal, tv, x, y, 0, 3);
  return rampPick(RGB.storm, sv, x, y, 0, 3);
}

/**
 * Zweite Ebene der Sternenkarte (halbdurchsichtig, wird schneller verschoben als map_far): leuchtende
 * Nebelfäden in Türkis und Violett und dunkle Staubbahnen, die Sterne und Nebel dahinter verdecken.
 * Ergibt mit der fernen Ebene eine Tiefenstaffelung (Parallaxe).
 */
function mapMid(u, v, x, y, W, H) {
  const fil = bgRidge(u, v, 160, 4, W, H, 141),
    dust = bgFbm(u, v, 80, 3, W, H, 142);
  if (fil > 0.94) {
    const k = (fil - 0.94) / 0.06,
      ramp = bgFbm(u, v, 160, 2, W, H, 143) > 0.5 ? RGB.teal : RGB.storm;
    return [...rampPick(ramp, 0.3 + k * 0.6, x, y, 1, 5), Math.round(30 + k * 70)];
  }
  if (dust < 0.36) return [0, 0, 0, Math.round(Math.min(1, (0.36 - dust) * 6) * 170)];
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
  if (th == 'ice') return fgIce(edge, right, u, v, x, y);
  if (th == 'grave') return fgGrave(edge, right, u, v, x, y);
  if (th == 'forge') return fgForge(edge, right, u, v, x, y);
  if (th == 'void') return fgVoid(edge, right, u, v, x, y);
  if (th == 'sun') return fgSun(edge, right, u, v, x, y);
  if (th == 'holo') return fgHolo(edge, right, u, v, x, y);
  if (BG_FG_EXT[th]) return BG_FG_EXT[th](edge, right, u, v, x, y); // Sektoren mit eigener Grafikdatei (z. B. js/relicart.js)
  if (th == 'deep') return fgDeep(edge, right, u, v, x, y);
  if (th == 'mech') return fgKerb(edge, right, u, v, x, y);
  if (th == 'hive') return fgHive(edge, right, u, v, x, y);
  // Abschnitte von 240 Pixeln Höhe; in manchen ragt etwas herein
  const band = Math.floor(v / 240),
    yy = v % 240,
    on = hash(band * 2 + (right ? 1 : 0), { mech: 7, deep: 5 }[th] || 3) > 0.35;
  if (!on || yy < 60 || yy > 210) return null;
  const rim = rgbOf({ bio: '#9cff6a', mech: '#7fd8ff', deep: '#7ff0e0' }[th] || '#ff9a7a');
  // Organisch: Brutnest und teils der Kern
  if (th == 'bio' || (th == 'hive' && hash(band, 61) > 0.5)) {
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
      return [...({ bio: BG_LIT.acid, deep: BG_LIT.cyan }[th] || BG_LIT.coral), 255];
    const base = { bio: RGB.chitin, deep: RGB.storm }[th] || RGB.flesh;
    return [...rampPick(base, 0.05 + (pn(u / 4, v / 4, 120, 240) - 0.5) * 0.2, x, y, 0, 1), 255];
  }
  // Technisch: Haltestrebe mit breiterem Fuß an beiden Enden, Bolzen und Warnstreifen
  const prof = yy < 82 || yy > 188 ? 20 : 13;
  if (edge > prof) return null;
  if (edge > prof - 0.5) return [...rim.map(c => c * 0.75), 255];
  const ramp = th == 'hive' ? RGB.rust : RGB.metal;
  // Warnstreifen auf der Stirnseite des Fußes
  if ((yy < 82 || yy > 188) && edge > prof - 4 && (u + v) % 6 < 3)
    return [...rampPick(RGB.hazard, 0.3, x, y, 1, 3), 255];
  // Bolzen in Reihe
  if (Math.abs(edge - 6) < 1 && yy % 14 < 1.6) return [...rampPick(ramp, 0.6, x, y), 255];
  // Längsrillen
  const groove = Math.abs(edge - 9.5) < 0.5 ? -0.08 : 0;
  return [...rampPick(ramp, 0.1 + groove + (yy % 40 < 1 ? 0.15 : 0), x, y, 0, 2), 255];
}

/**
 * Vordergrund des Kerns (ab v0.5.33): meist ein violetter Fangarm mit Blutergüssen, an der Innenkante eine Reihe
 * Saugnäpfe, auf dem Rücken gelbe Pusteln; seltener eine rostige Haltestrebe, um die sich Fleischbänder
 * schnüren. Sehr dunkle Silhouette mit blassvioletter Lichtkante. edge = Abstand zum Rand in Spielpixeln.
 */
function fgHive(edge, right, u, v, x, y) {
  const band = Math.floor(v / 240),
    yy = v % 240,
    on = hash(band * 2 + (right ? 1 : 0), 3) > 0.35;
  if (!on || yy < 60 || yy > 210) return null;
  const rim = rgbOf('#b878c0');
  if (hash(band, 61) > 0.3) {
    // Fangarm: dicker in der Mitte des Abschnitts, leicht gewellt
    const swell = Math.sin(((yy - 60) / 150) * Math.PI),
      p = 4 + swell * (11 + Math.sin(yy * 0.08 + band) * 5) + (pn(yy / 6, band, 40, 99) - 0.5) * 3;
    if (edge > p) return null;
    if (edge > p - 0.5) return [...rim.map(c => c * 0.8), 255];
    // Saugnäpfe an der Innenkante: dunkler Ring mit hellerem Rand
    const sy = (yy + band * 5) % 9;
    if (swell > 0.3 && edge > p - 3.2) {
      const d = Math.hypot(edge - (p - 1.8), sy - 4.5);
      if (d < 1) return [...RGB.nestBruise[0], 255];
      if (d < 1.8) return [...rampPick(RGB.nestHive, 0.6, x, y, 2, 5), 255];
    }
    if (edge > p - 1.5) return [...rampPick(RGB.nestHive, 0.35, x, y), 255];
    // Pusteln auf dem Rücken
    if (swell > 0.4 && Math.hypot(edge - p * 0.45, ((yy + band * 11) % 31) - 15) < 1.6)
      return [...(edge < p * 0.45 && ((yy + band * 11) % 31) < 15 ? HIVE_COL.pusHot : HIVE_COL.pus), 255];
    const base = pn(u / 4, v / 4, 120, 240) > 0.6 ? RGB.nestBruise : RGB.nestHive;
    return [...rampPick(base, 0.06 + (pn(u / 4, v / 4, 120, 240) - 0.5) * 0.2, x, y, 0, 2), 255];
  }
  // Rostige Haltestrebe mit breiterem Fuß, um die sich Fleischbänder schnüren
  const prof = yy < 82 || yy > 188 ? 20 : 13,
    wrap = yy > 90 && yy < 180 && (yy + band * 13) % 34 < 7; // Fleischband
  if (edge > prof + (wrap ? 2 : 0)) return null;
  if (wrap) {
    const k = ((yy + band * 13) % 34) / 7; // 0 oben bis 1 unten im Band
    if (edge > prof + 1.5) return [...rim.map(c => c * 0.7), 255];
    return [...rampPick(RGB.nestHive, 0.15 + Math.sin(k * Math.PI) * 0.35 - k * 0.1, x, y, 0, 4), 255];
  }
  if (edge > prof - 0.5) return [...rim.map(c => c * 0.6), 255];
  if (Math.abs(edge - 6) < 1 && yy % 14 < 1.6) return [...rampPick(RGB.rust, 0.6, x, y), 255]; // Bolzen
  const groove = Math.abs(edge - 9.5) < 0.5 ? -0.08 : 0;
  return [...rampPick(RGB.rust, 0.1 + groove + (yy % 40 < 1 ? 0.15 : 0), x, y, 0, 2), 255];
}

/**
 * Vordergrund der Station Kerberos (ab v0.5.29): Greifarme der Station ragen vom Rand herein: dicker
 * Hydraulikarm mit Gelenk und Warnstreifen, vorne eine Klaue aus zwei Haken, dazu ein rotes Sensorauge am Gelenk.
 * Sehr dunkle Silhouette mit roter Lichtkante. edge = Abstand zum Rand in Spielpixeln.
 */
function fgKerb(edge, right, u, v, x, y) {
  const band = Math.floor(v / 160),
    yy = v - band * 160 - 80, // Lage relativ zur Armmitte
    on = hash(band * 2 + (right ? 1 : 0), 7) > 0.4;
  if (!on) return null;
  const len = 15 + hash(band, right ? 81 : 82) * 7, // so weit ragt der Arm herein (Spielfeld bleibt frei)
    rim = [...BG_LIT.red.map(c => c * 0.7), 255];
  // Fuß an der Wand: breiter Block mit Warnstreifen
  if (edge < 4 && Math.abs(yy) < 14) {
    if (edge > 3.5) return rim;
    return (u + v) % 6 < 3 ? [...rampPick(RGB.hazard, 0.25, x, y, 1, 3), 255] : [...rampPick(RGB.kerbHull, 0.08, x, y, 0, 2), 255];
  }
  // Klaue: zwei Haken, die sich von der Armspitze nach oben und unten zurückkrümmen
  for (const s of [-1, 1]) {
    const t = (edge - (len - 4)) / 8; // 0 am Ansatz, 1 an der Spitze
    if (t >= 0 && t <= 1) {
      const cy = s * (3 + Math.sin(t * Math.PI * 0.8) * 6),
        half = 1.8 * (1 - t) + 0.4;
      if (Math.abs(yy - cy) < half) return t > 0.75 ? [...BG_LIT.red, 255] : [...rampPick(RGB.kerbHull, 0.25, x, y, 0, 3), 255];
      if (Math.abs(yy - cy) < half + 0.6) return rim;
    }
  }
  // Arm: Rohr mit Querrillen, am Gelenk (Mitte) ein rotes Auge
  if (edge < len && Math.abs(yy) < 3) {
    const joint = Math.hypot(edge - len * 0.55, yy);
    if (joint < 1.2) return [...BG_LIT.redHot, 255];
    if (joint < 2.2) return [...BG_LIT.red, 255];
    if (Math.abs(yy) > 2.4) return rim;
    return [...rampPick(RGB.kerbHull, 0.12 - Math.abs(yy) * 0.03 + (edge % 4 < 1 ? 0.1 : 0), x, y, 0, 3), 255];
  }
  return null;
}

/**
 * Vordergrund des Frostschweifs: Eiszähne, die vom Rand hereinragen wie die Fänge eines Gebisses. Lang, leicht
 * nach unten gekrümmt, aus Schwarzeis mit fahler Spitze; dazwischen ein schartiger Eissaum.
 * edge = Abstand zum Rand in Spielpixeln.
 */
function fgIce(edge, right, u, v, x, y) {
  const k = Math.floor(v / 20), // ein möglicher Zahn je 20 Pixel
    on = hash(k, right ? 91 : 92) > 0.35,
    len = 12 + hash(k, right ? 93 : 94) ** 0.7 * 14,
    y0 = k * 20 + 10 + (hash(k, 95) - 0.5) * 6 + (edge * edge) / (len * 1.6), // Zahn krümmt sich nach unten
    half = 6 * (1 - edge / len) ** 0.8,
    dy = v - y0;
  // Schartiger Saum am Rand
  if (edge < 2 + Math.abs(Math.sin(v * 0.21) + Math.sin(v * 0.53)) * 1.4) return [...rampPick(RGB.rime, 0.3, x, y, 0, 3), 255];
  if (!on || edge > len || Math.abs(dy) > half) return null;
  // Spitze fahl wie Reif, Kante zum Licht eisblau, Rest Schwarzeis
  if (edge > len * 0.72) return [...rampPick(RGB.frost, 0.55 + (edge / len) * 0.3, x, y, 2, 5), 255];
  if (dy < 0 && Math.abs(dy) > half - 0.7) return [...rampPick(RGB.ice, 0.75, x, y, 3, 4), 255];
  return [...rampPick(RGB.rime, dy < 0 ? 0.65 : 0.3, x, y, 1, 5), 255];
}

/**
 * Vordergrund des Schiffsfriedhofs: Spanten eines aufgerissenen Rumpfs ragen vom Rand herein, leicht gebogen,
 * mit gezackten Enden; selten glimmt am Ende ein Notlicht.
 */
function fgGrave(edge, right, u, v, x, y) {
  const k = Math.floor(v / 40),
    on = hash(k, right ? 101 : 102) > 0.3,
    len = 10 + hash(k, right ? 103 : 104) * 16,
    // Spant biegt sich zum Ende hin nach unten
    y0 = k * 40 + 20 + edge * edge * 0.02,
    dy = Math.abs(v - y0),
    jag = len - hash(Math.floor(v), k) * 3; // gezacktes Ende
  // Außenhaut am Rand
  if (edge < 3) return [...rampPick(RGB.hull, 0.3 + (v % 12 < 1 ? -0.2 : 0), x, y, 0, 3), 255];
  // Ab v0.5.29: am Ende mancher Spanten hängt ein abgerissenes Kabel herab, mit Bernsteinglut an der Spitze
  if (on && hash(k, 106) > 0.45) {
    const yb = k * 40 + 20 + (len - 3) ** 2 * 0.02, // Ansatz am Spant
      cx = len - 3 - Math.sin((v - yb) * 0.25) * 1.2, // pendelt leicht
      cl = 8 + hash(k, 107) * 9; // bleibt im eigenen 40-Pixel-Abschnitt
    if (v > yb + 2 && v < yb + cl && Math.abs(edge - cx) < 0.7)
      return v > yb + cl - 1.2 ? [...BG_LIT.amber, 255] : [...rampPick(RGB.hull, 0.2, x, y, 0, 3), 255];
  }
  if (!on || edge > jag || dy > 2.6) return null;
  if (edge > jag - 1.2 && hash(k, 105) > 0.75) return [...BG_LIT.amber, 255];
  if (dy > 2) return [...rampPick(RGB.scorch, 0.3, x, y, 0, 3), 255];
  return [...rampPick(RGB.hull, v < y0 ? 0.55 : 0.25, x, y, 0, 4), 255];
}

/**
 * Vordergrund der Glutschmiede (ab v0.5.22): geschmiedete Hörner wie die des Ambossfürsten ragen vom Rand
 * herein, gebogen nach unten, aus Ringen geschmiedet (helle Grate), die Spitze weißglühend. Zwischen manchen
 * Hörnern hängt eine Kette mit einem Haken. Abschnitte von 60 Pixeln Höhe, nicht jeder ist besetzt.
 */
function fgForge(edge, right, u, v, x, y) {
  const k = Math.floor(v / 60),
    yy = v - k * 60,
    seed = k * 2 + (right ? 1 : 0),
    on = hash(seed, 191) > 0.35,
    len = 12 + hash(seed, 192) * 12,
    // Mittellinie des Horns: beginnt bei yy 22 am Rand und biegt sich nach unten
    cy = 22 + (edge / len) ** 2 * 10,
    half = 6.5 * (1 - edge / len) ** 0.8,
    dy = yy - cy;
  // Kette in den freien Abschnitten: Glieder abwechselnd hoch/quer, unten ein Haken
  if (!on) {
    const cx = 5 + hash(seed, 193) * 6,
      dx = edge - cx;
    if (hash(seed, 194) > 0.5 || yy > 50) return null;
    if (yy > 40) {
      // Haken: Bogen nach außen
      const hd = Math.abs(Math.hypot(dx - 2, yy - 42) - 3);
      return hd < 0.9 && !(dx < 2 && yy < 42) ? [...rampPick(RGB.iron, 0.45, x, y, 1, 4), 255] : null;
    }
    const link = Math.floor(yy / 4) % 2,
      ly = yy % 4;
    if (link ? Math.abs(dx) < 0.7 : Math.abs(Math.abs(dx) - 1.2) < 0.6 && ly > 0.5 && ly < 3.5)
      return [...rampPick(RGB.iron, link ? 0.25 : 0.4, x, y, 0, 4), 255];
    return null;
  }
  if (edge > len || Math.abs(dy) > half) return null;
  const t = edge / len;
  // Spitze: von orange zu weiß
  if (t > 0.78) return [...(t > 0.9 ? BG_LIT.lavaHot : BG_LIT.lava), 255];
  if (t > 0.7) return [...rampPick(RGB.fire, 0.55, x, y, 2, 4), 255];
  // Schmiederinge: alle 3 Pixel ein heller Grat
  const ring = (edge + Math.abs(dy) * 0.3) % 3 < 0.8;
  // Licht von unten: Unterseite rötlich, Oberseite schwarz
  if (dy > half - 1.2) return [...rampPick(RGB.fire, 0.12, x, y, 1, 2), 255];
  return [...rampPick(RGB.iron, (dy > 0 ? 0.22 : 0.08) + (ring ? 0.18 : 0), x, y, 0, 4), 255];
}

/**
 * Vordergrund der Singularität (ab v0.5.26): Fangarme des Horizontfressers greifen vom Rand herein. Jeder Arm
 * krümmt sich nach unten (vom Loch weg, als taste er nach den Schiffen), ist fast schwarz-violett mit hellem
 * Grat, trägt auf der Innenseite eine Reihe Saugnäpfe und endet in einer glühenden Klaue. Abschnitte von
 * 200 Pixeln Höhe, nicht in jedem greift ein Arm. Am Rand selbst ein dünner violetter Saum.
 * edge = Abstand zum Rand (0 bis 26).
 */
function fgVoid(edge, right, u, v, x, y) {
  if (edge < 1.2 && pn(v / 6, 0, 160, 1) > 0.55) return [...BG_LIT.aether, 255];
  const band = Math.floor(v / 200),
    yy = v % 200,
    on = hash(band * 2 + (right ? 1 : 0), 211) > 0.3;
  if (!on || yy < 30 || yy > 190) return null;
  // Mittellinie des Arms: läuft vom Rand (Wurzel bei yy0) schräg nach innen und biegt sich nach unten
  const yy0 = 40 + hash(band, right ? 212 : 213) * 40,
    reach = 18 + hash(band, right ? 214 : 215) * 7, // wie weit die Klaue hereinragt
    t = edge / reach; // 0 am Rand, 1 an der Klaue
  if (t > 1.08) return null;
  const mid = yy0 + t * t * 70 + Math.sin(t * 5 + band) * 4, // Bogen nach unten
    wd = 7 * (1 - t * 0.8) + 1,
    dy = yy - mid;
  // Klaue: gekrümmte Spitze am Ende, glüht
  if (t > 0.9) return Math.abs(dy - (t - 0.9) * 30) < 1.4 * (1.1 - t) * 6 ? [...rampPick(RGB.disk, 0.95, x, y, 4, 5), 255] : null;
  if (Math.abs(dy) > wd) return null;
  // Saugnäpfe auf der Unterseite (zu den Schiffen): heller Ring, dunkle Mitte
  const sk = (t * 9) % 1,
    sd = Math.hypot((sk - 0.5) * (reach / 9), dy - wd * 0.45);
  if (dy > 0 && t < 0.85 && sd < wd * 0.38) return sd < wd * 0.16 ? [...rampPick(RGB.abyss, 0, x, y, 0, 0), 255] : [...rampPick(RGB.aether, 0.65, x, y, 3, 4), 255];
  if (dy < -wd + 1) return [...rampPick(RGB.aether, 0.45, x, y, 2, 3), 255]; // Grat oben
  return [...rampPick(RGB.abyss, 0.25 - dy / wd * 0.1, x, y, 0, 3), 255];
}

/**
 * Vordergrund der Sonnenkorona: Knochendornen ragen schräg vom Rand herein und neigen sich nach oben (vom Licht
 * weg), mit Wirbelknoten und vergoldeter Spitze; ihre Unterkante glüht im Licht des Sterns (Licht von unten).
 * Am Rand ein dünner Saum aus erstarrtem Plasma. Ab v0.5.33 Knochen statt dunkler Felsnadeln.
 */
function fgSun(edge, right, u, v, x, y) {
  const k = Math.floor(v / 28),
    on = hash(k, right ? 261 : 262) > 0.35,
    len = 8 + hash(k, right ? 263 : 264) * 18,
    // Dorn neigt sich nach oben (vom Licht weg)
    y0 = k * 28 + 14 - edge * 0.45,
    half = 4.5 * (1 - edge / len),
    dy = v - y0;
  if (edge < 2 + Math.sin(v * 0.05) * 1) return [...rampPick(RGB.umbra, 0.25, x, y, 0, 3), 255];
  if (!on || edge > len || Math.abs(dy) > half) return null;
  if (edge > len * 0.72) return [...rampPick(RGB.glareGold, dy > 0 ? 0.85 : 0.55, x, y, 2, 5), 255]; // Goldspitze
  if (dy > half - 0.9) return [...BG_LIT.sun, 255]; // Unterkante im Sternlicht
  const knot = Math.abs((edge % 5) - 2.5) < 0.6; // Wirbelknoten: dunkle Fuge
  return [...rampPick(RGB.glareBone, knot ? 0.05 : dy > 0 ? 0.5 : 0.25, x, y, 0, 4), 255];
}

/**
 * Vordergrund im Tiefenschlund (ab v0.5.16): Peitschenfäden eines riesigen Tiefseewesens ragen vom Rand
 * herein, fast schwarz mit feiner türkiser Kante. Auf der Mitte des Fadens läuft eine Reihe Photophoren,
 * nach außen stehen dünne Nadelzähne ab, am unteren Ende hängt ein Leuchtköder.
 * edge = Abstand zum Rand, Abschnitte von 240 Pixeln Höhe wie bei den anderen Themen.
 */
function fgDeep(edge, right, u, v, x, y) {
  const band = Math.floor(v / 240),
    yy = v % 240,
    on = hash(band * 2 + (right ? 1 : 0), 5) > 0.35;
  if (!on || yy < 50 || yy > 224) return null;
  // Köder: Knolle am Ende des Fadens (bei yy 214), leicht vom Rand abgerückt
  const ld = Math.hypot(edge - 7, yy - 214);
  if (ld < 3.2) return ld < 1.4 ? [...BG_LIT.cyanHot, 255] : [...BG_LIT.cyan, 255];
  if (yy > 210) return null;
  // Profil: dünn am Anfang, in der Mitte geschwollen, zum Köder hin ein dünner Stiel
  const k = (yy - 50) / 160,
    swell = Math.sin(Math.min(1, k * 1.25) * Math.PI),
    prof = 2 + swell * (7 + Math.sin(yy * 0.07 + band) * 3) + (pn(yy / 6, band, 40, 99) - 0.5) * 2,
    stalk = k > 0.8 ? Math.abs(edge - 7) < 0.8 : false; // Stiel zur Knolle
  if (stalk) return [...rampPick(RGB.storm, 0.3, x, y, 1, 3), 255];
  // Nadelzähne: dünne, helle Spitzen, die über das Profil hinausstehen
  const tooth = (yy + band * 7) % 19,
    needle = tooth < 4 && swell > 0.3 && edge > prof && edge < prof + (4 - tooth) * 1.6 && Math.abs(tooth - 1) < 1.2;
  if (needle) return [...rampPick(RGB.bone, 0.55, x, y, 2, 5), 255];
  if (edge > prof) return null;
  if (edge > prof - 0.6) return [...rampPick(RGB.teal, 0.55, x, y, 2, 4), 255]; // feine Kante
  // Photophoren-Reihe auf der Fadenmitte
  if (Math.abs(edge - prof * 0.5) < 0.8 && yy % 7 < 1.6 && swell > 0.4) return [...BG_LIT.cyan, 255];
  return [...rampPick(RGB.storm, 0.04 + (pn(u / 4, v / 4, 120, 240) - 0.5) * 0.15, x, y, 0, 1), 255];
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
  hive: { far: hiveFar, mid: hiveMid },
  ice: { far: iceFar, mid: iceMid },
  grave: { far: graveFar, mid: graveMid },
  forge: { far: forgeFar, mid: forgeMid },
  void: { far: voidFar, mid: voidMid },
  holo: { far: holoFar, mid: holoMid },
  sun: { far: sunFar, mid: sunMid },
  map: { far: mapFar, mid: mapMid } // Sternenkarte
};
/** Liefert die Hintergrund-Ebene th/n: aus assets/ geladen (LFILE), sonst einmal erzeugt (LGEN). */
function layer(th, n) {
  const k = th + '_' + n;
  if (LFILE[k]) return LFILE[k];
  if (!LGEN[k]) {
    // far/mid 480 x 640, fg 480 x 960 Spielpixel
    const W = LW,
      H = n == 'fg' ? 960 : 640,
      gen = n == 'fg' ? (u, v, x, y) => fgLayer(th, u, v, x, y, W, H) : (BG_GEN[th] || BG_GEN.mech)[n]; // Rückfall für neue Themen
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
  if (kind < 0.25 && lu > 3 && lu < 13 && lv > 6 && lv < 18)
    return rampPick(ramp, (lv - 6) % 2.5 < 1 ? 0.05 : 0.45, x, y);
  return rampPick(ramp, 0.36 + tone * 0.18 + (pn(u / 8, v / 8, 8, 12) - 0.5) * 0.12 - (lv / 24) * 0.06, x, y, 0, 5);
}

/**
 * Wand der Station Kerberos (ab v0.5.29): Metallwand aus dunklem Geschützmetall mit Krallenspuren und einem roten
 * Notlicht-Streifen je Kachel (gleiches Raster wie wallMech, damit die Kacheln nahtlos bleiben).
 */
function wallKerb(u, v, x, y) {
  // Krallenspur: drei schräge Furchen in der oberen Kachelhälfte (64 x 96 Kachel)
  const du = u - 18,
    dv = v - 30;
  if (du > 0 && du < 26) {
    const t = Math.sin((du / 26) * Math.PI);
    for (const k of [0, 5, 10]) {
      const d = dv - du * 0.7 - k;
      if (Math.abs(d) < 0.5 * t + 0.1) return rampPick(RGB.kerbHull, 0.02, x, y);
      if (d > 0 && d < 0.5 * t + 0.9) return rampPick(RGB.kerbHull, 0.75, x, y);
    }
  }
  // Notlicht-Streifen: schmales rotes Band mit dunkler Fassung
  if (Math.abs(v - 72) < 1.2 && u > 4 && u < 28) return Math.abs(v - 72) < 0.5 ? BG_LIT.redHot : BG_LIT.red;
  if (Math.abs(v - 72) < 2 && u > 3 && u < 29) return rampPick(RGB.kerbHull, 0.05, x, y);
  return wallMech(u, v, x, y, RGB.kerbHull);
}

/**
 * Wand des Kerns (ab v0.5.33 im Stil der Kern-Gegner): überwiegend wulstige Haut in Kern-Violett und Rosa mit
 * Blutergüssen und Adern, in den Wülsten gelbe Pusteln und selten ein Schlitzauge. Dazwischen schauen noch
 * rostige Wandplatten der Station heraus, gesäumt von einem dunklen Fleischrand.
 */
function wallHive(u, v, x, y) {
  const W = WALL_TW,
    H = WALL_TH,
    m = pn(u / 16, v / 16, 4, 6) + (pn(u / 4, v / 4, 16, 24) - 0.5) * 0.25;
  if (m > 0.44) {
    const c = bgCell(u, v, 8, W, H, 55),
      cl = bgCell(u - 0.6, v - 0.6, 8, W, H, 55),
      e = c.d2 - c.d1,
      h = bgBulge(e, 3.5),
      light = (h - bgBulge(cl.d2 - cl.d1, 3.5)) * 2.4,
      kind = hash(c.id, 56);
    if (e < 0.7) return rampPick(RGB.nestBruise, 0.05, x, y, 0, 1); // Furche
    const ramp = pn(u / 8, v / 8, 8, 12) > 0.62 ? RGB.nestBruise : hash(c.id, 59) < 0.6 ? RGB.nestHive : RGB.flesh,
      skin = rampPick(ramp, 0.16 + h * 0.34 + light * 0.45, x, y, 0, 5);
    if (kind > 0.95) {
      const eye = hiveEye(c.dx, c.dy, 3.6, skin);
      if (eye) return eye;
    }
    if (kind > 0.78) {
      const p = bgLamp(c.d1, 1.5, HIVE_COL.pus, HIVE_COL.pusHot, skin, x, y);
      if (p) return p;
    }
    if (bgRidge(u, v, 16, 1, W, H, 58) > 0.95) return rampPick(RGB.nestBruise, 0.15, x, y, 0, 2); // Ader
    return skin;
  }
  if (m > 0.39) return rampPick(RGB.nestBruise, 0.12, x, y, 0, 2); // dunkler Saum um die Wucherung
  return wallMech(u, v, x, y, RGB.rust);
}

/**
 * Wand im Tiefenschlund (ab v0.5.16): fast schwarzes, poröses Riffgestein aus großen gewölbten Platten.
 * Stellenweise wachsen Waben-Elektroorgane darauf (kleine Sechseck-Zellen mit dunklen Stegen, einzelne
 * Zellen glimmen türkis wie das Organ des Leitrochens), entlang mancher Plattenfugen laufen Photophoren-Reihen.
 */
function wallDeep(u, v, x, y) {
  const W = WALL_TW,
    H = WALL_TH,
    c = bgCell(u, v, 16, W, H, 57),
    cl = bgCell(u - 0.6, v - 0.6, 16, W, H, 57),
    e = c.d2 - c.d1,
    h = bgBulge(e, 5),
    light = (h - bgBulge(cl.d2 - cl.d1, 5)) * 2.4;
  // Fuge: schwarz; an jeder dritten Platte sitzt eine Reihe Photophoren darin
  if (e < 0.8) {
    if (hash(c.id, 58) > 0.66 && (u + v * 0.7) % 3 < 0.9) return BG_LIT.cyan;
    return rampPick(RGB.storm, 0, x, y, 0, 0);
  }
  // Waben-Elektroorgan: Flecken aus 4-Pixel-Zellen (4 teilt 64 und 96, die Kachel bleibt nahtlos)
  const organ = pn(u / 16, v / 16, 4, 6);
  if (organ > 0.6) {
    const comb = deepComb(u / 4, v / 4, W / 4, H / 4);
    if (comb.wall) return rampPick(RGB.storm, 0.02, x, y, 0, 1);
    const glow = hash(comb.id, 59) > 0.8 && organ > 0.66; // einzelne Zellen geladen
    if (glow) return comb.d < 0.22 ? BG_LIT.cyanHot : rampPick(RGB.teal, 0.85, x, y, 3, 5);
    return rampPick(RGB.teal, 0.2 + (0.5 - comb.d) * 0.6 + light * 0.3, x, y, 1, 3);
  }
  // Poren im Gestein
  if (pn(u / 2, v / 2, 32, 48) > 0.78) return rampPick(RGB.storm, 0, x, y, 0, 0);
  return rampPick(RGB.storm, 0.06 + h * 0.2 + light * 0.4 + (pn(u / 4, v / 4, 16, 24) - 0.5) * 0.1, x, y, 0, 3);
}

/**
 * Wand im Frostschweif: Schwarzeis aus scharfkantigen Facetten (jede Zelle eine schräge Fläche mit eigenem Ton),
 * schwarze Fugen, schmale eisblaue Kante zum Licht. In manchen Fugen glimmt kaltes Licht aus der Tiefe, und
 * hier und da steckt ein eingefrorener Splitter Knochen im Eis.
 */
function wallIce(u, v, x, y) {
  const W = WALL_TW,
    H = WALL_TH,
    c = bgCell(u, v, 14, W, H, 131),
    cl = bgCell(u - 0.8, v - 0.8, 14, W, H, 131),
    e = c.d2 - c.d1;
  // Fuge: schwarz, in jeder fünften Zelle leuchtet sie kalt
  if (e < 0.8) return hash(c.id, 136) > 0.8 ? rampPick(RGB.ice, 0.6, x, y, 2, 4) : rampPick(RGB.rime, 0, x, y, 0, 0);
  // Kante zum Licht: hier wechselt beim Schritt nach oben links die Zelle
  if (cl.id != c.id && e < 1.6) return rampPick(RGB.ice, 0.75, x, y, 3, 5);
  // Eingefrorener Knochensplitter: kurzer, fahler Strich quer in der Zelle
  if (hash(c.id, 134) > 0.9) {
    const a = hash(c.id, 137) * TAU,
      lu = c.dx * Math.cos(a) + c.dy * Math.sin(a),
      lv = -c.dx * Math.sin(a) + c.dy * Math.cos(a);
    if (Math.abs(lu) < 3.5 && Math.abs(lv) < 0.7) return rampPick(RGB.bone, 0.45 - Math.abs(lu) * 0.06, x, y, 1, 3);
  }
  // Facette: Neigung je Zelle in eine zufällige Richtung, daraus der Helligkeitsverlauf
  const a = hash(c.id, 132) * TAU,
    g = (c.dx * Math.cos(a) + c.dy * Math.sin(a)) / 14;
  return rampPick(hash(c.id, 135) > 0.75 ? RGB.ice : RGB.rime, 0.3 + hash(c.id, 133) * 0.35 + g * 0.5, x, y, 0, 5);
}

/**
 * Wand im Schiffsfriedhof: kalte Rumpfplatten (wie Kerberos, aber im dunklen Wrackstahl), über die sich
 * Brandspuren ziehen; wo es am heißesten war, ist die Platte aufgerissen und dahinter ist es schwarz.
 */
function wallGrave(u, v, x, y) {
  const burn = pn(u / 16, v / 16, 4, 6) + (pn(u / 4, v / 4, 16, 24) - 0.5) * 0.3;
  if (burn > 0.76) return rampPick(RGB.hull, 0, x, y, 0, 0);
  if (burn > 0.69) return rampPick(RGB.scorch, 0.1 + (0.76 - burn) * 4, x, y, 0, 3);
  // Ab v0.5.29: Bullaugen (alle 32 x 48 Pixel, versetzt zu den Warnlichtern) mit dunklem Glas, in wenigen
  // glimmt noch Bernstein; Rostfahnen laufen von den Plattenfugen nach unten
  const pu = (u % 32) - 24,
    pv = (v % 48) - 30,
    pd = Math.hypot(pu, pv);
  if (pd < 4.2 && burn < 0.6) {
    if (pd > 3.2) return rampPick(RGB.hull, pu + pv < 0 ? 0.6 : 0.15, x, y, 0, 4); // Ring
    const lit = hash(Math.floor(u / 32), Math.floor(v / 48) + 181) > 0.8;
    if (lit) return pd < 1.2 ? [...BG_LIT.amberHot] : [...bgMix(BG_LIT.amber, [0, 0, 0], 0.4 + pd * 0.1)];
    return pu < -1 && pv < -1 && pu + pv > -4 ? rgbOf('#2a3432') : rgbOf('#0a0e0e');
  }
  const col = wallMech(u, v, x, y, burn > 0.6 ? RGB.scorch : RGB.hull),
    rust = graveRust(u, v, 24, 183);
  return rust > 0 ? bgMix(col, RGB.rust[rust > 0.6 ? 3 : 2], 0.3 + rust * 0.35) : col;
}

/**
 * Wand in der Glutschmiede (ab v0.5.22 wie der Leib des Ambossfürsten): schroffe, fast schwarze Felsplatten,
 * deren Fugen an vielen Stellen orange glühen (Glut sickert von innen durch); die Unterkante jeder Platte
 * fängt das Lavalicht von unten, einzelne Platten sind noch rotglühend. Dazwischen geschmiedete Eisenbänder
 * mit Nieten, die quer über die Wand laufen (Reste der alten Schmiede).
 */
function wallForge(u, v, x, y) {
  const W = WALL_TW,
    H = WALL_TH,
    c = bgCell(u, v, 12, W, H, 211),
    cb = bgCell(u, v + 1, 12, W, H, 211), // ein Stück nach unten: Unterkante zum Licht
    e = c.d2 - c.d1,
    seep = pn(u / 8, v / 8, 8, 12); // wo die Glut durchsickert
  // Eisenband: alle 48 Pixel ein Querband (48 teilt 96), mit Nieten und Rost
  const by = v % 48;
  if (by < 5) {
    if (by < 1 || by > 4) return rampPick(RGB.iron, 0.05, x, y, 0, 1);
    if (u % 8 < 2 && Math.abs(by - 2.5) < 1) return rampPick(RGB.iron, 0.75, x, y, 3, 5); // Niete
    return rampPick(RGB.iron, by < 2.5 ? 0.25 : 0.4, x, y, 0, 4);
  }
  if (e < 0.9) if (seep > 0.62) return bgLava(0.3 + (seep - 0.62) * 2.5, x, y);
    return rampPick(RGB.basalt, 0, x, y, 0, 0);
  if (seep > 0.66 && e < 1.8) return rampPick(RGB.fire, 0.05, x, y, 0, 1); // Hitzehof
  if (cb.id != c.id && e < 1.8) return rampPick(RGB.fire, 0.06, x, y, 0, 1); // Unterkante im Lavalicht
  if (hash(c.id, 213) > 0.96) return rampPick(RGB.fire, 0.08 + bgBulge(e, 4) * 0.2, x, y, 0, 2);
  return rampPick(RGB.basalt, 0.05 + hash(c.id, 214) * 0.12 + bgBulge(e, 4) * 0.12, x, y, 0, 3);
}

/**
 * Wand in der Singularität (ab v0.5.26): schwarzes, glasiges Gestein mit schrägen Bruchflächen; die
 * Kanten schimmern nur noch schwach violett, dünne Adern aus Scheibenglut ziehen hindurch, und vereinzelt
 * starrt aus einer Platte ein Schlitzauge wie die Augen auf dem Panzer des Horizontfressers.
 */
function wallVoid(u, v, x, y) {
  const W = WALL_TW,
    H = WALL_TH,
    c = bgCell(u, v, 16, W, H, 221),
    cl = bgCell(u - 0.8, v - 0.8, 16, W, H, 221),
    e = c.d2 - c.d1;
  if (bgRidge(u, v, 32, 3, W, H, 222) > 0.994) return rampPick(RGB.disk, 0.7, x, y, 3, 5); // Glutader
  if (e < 0.7) return rampPick(RGB.abyss, 0, x, y, 0, 0);
  if (cl.id != c.id && e < 1.6) return rampPick(RGB.aether, 0.2, x, y, 0, 2);
  // Schlitzauge in manchen Platten: oranger Ring, gelber Kern, schwarze senkrechte Pupille
  if (hash(c.id, 225) > 0.9) {
    const d = Math.hypot(c.dx, c.dy * 1.6);
    if (d < 3.2) {
      if (Math.abs(c.dx) < 0.55 && d < 2.6) return rampPick(RGB.abyss, 0, x, y, 0, 0);
      return rampPick(RGB.disk, d < 2.2 ? 0.95 : 0.6, x, y, 3, 5);
    }
    if (d < 4.2) return rampPick(RGB.disk, 0.25, x, y, 1, 2); // Lidrand
  }
  const a = hash(c.id, 223) * TAU,
    g = (c.dx * Math.cos(a) + c.dy * Math.sin(a)) / 16;
  return rampPick(RGB.abyss, 0.14 + hash(c.id, 224) * 0.22 + g * 0.35, x, y, 0, 4);
}

/**
 * Erzeuger für Vordergrund und Wand weiterer Sektoren mit eigener Grafikdatei (z. B. js/relicart.js):
 * BG_FG_EXT[th](edge, right, u, v, x, y) wie fgVoid, BG_WALL_EXT[th](u, v, x, y) wie wallVoid.
 * Ferne und mittlere Ebene tragen sie direkt in BG_GEN ein.
 */
const BG_FG_EXT = {},
  BG_WALL_EXT = {};

/**
 * Wand in der Sonnenkorona: erstarrte Plasmakruste in großen Schollen, dunkelbraun, die Unterkanten der Schollen
 * glühen im Sternlicht (Licht von unten); durch einzelne Risse scheint das Gold des Sterns. Ab v0.5.33 ist die
 * Kruste zur Mauer der Sonnenkathedrale gewachsen: Strebepfeiler aus Knochen und schmale Spitzbogenfenster, hinter
 * denen das abgezapfte Licht glüht.
 */
function wallSun(u, v, x, y) {
  const W = WALL_TW,
    H = WALL_TH;
  // Spitzbogenfenster: je Kachel zwei, versetzt; innen Gold, ein dunkles Maßwerk-Kreuz, Knochenrahmen
  const lu = u % 32,
    lv = (v + (u < 32 ? 0 : 48)) % 96,
    du = Math.abs(lu - 16),
    arch = lv < 22 ? 3.2 * Math.sqrt(Math.max(0, (lv - 10) / 12)) : 3.2;
  if (lv > 10 && lv < 50 && du < arch + 1.1) {
    if (du > arch) return rampPick(RGB.glareBone, lv > 44 ? 0.7 : 0.4, x, y, 1, 4); // Rahmen
    if (du < 0.5 || Math.abs(lv - 30) < 0.5) return rampPick(RGB.umbra, 0.05, x, y, 0, 1); // Maßwerk
    return rampPick(RGB.solar, 0.55 + (lv - 10) / 80, x, y, 3, 5);
  }
  // Strebepfeiler: senkrechte Knochenrippe zwischen den Fenstern, Querwülste, Unterseite angeglüht
  const pu = Math.abs((u % 32) - 0);
  if (pu < 2.2 || pu > 29.8) {
    const ring = Math.abs((v % 8) - 4) < 0.7;
    return rampPick(RGB.glareBone, ring ? 0.12 : 0.35 + (u % 32 < 2.2 ? 0.1 : 0), x, y, 0, 4);
  }
  const c = bgCell(u, v, 16, W, H, 271),
    cb = bgCell(u, v + 1.2, 16, W, H, 271),
    e = c.d2 - c.d1;
  if (bgRidge(u, v, 32, 2, W, H, 272) > 0.97) return rampPick(RGB.solar, 0.7, x, y, 3, 5);
  if (e < 0.8) return rampPick(RGB.umbra, 0, x, y, 0, 1);
  // Unterkante zum Licht: beim Schritt nach unten wechselt die Zelle
  if (cb.id != c.id && e < 2) return rampPick(RGB.solar, 0.55, x, y, 2, 4);
  return rampPick(RGB.umbra, 0.15 + hash(c.id, 273) * 0.2 + bgBulge(e, 4) * 0.2 + c.dy * 0.012, x, y, 0, 4);
}

/** Erzeugt die kachelbare Wandtextur eines Themas (64 x 96 Spielpixel, PXS-fach fein). */
function genWallTex(th) {
  const gen =
    { bio: wallBio, mech: wallKerb, hive: wallHive, deep: wallDeep, ice: wallIce, grave: wallGrave, forge: wallForge, void: wallVoid, holo: wallHolo, sun: wallSun }[
      th
    ] ||
    BG_WALL_EXT[th] ||
    wallMech;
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
