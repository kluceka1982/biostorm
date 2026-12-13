/* Biostorm · Pixel-Sprites: eingebaute Erzeugung (Rückfall, falls eine PNG in assets/ fehlt)
   Sprites werden mit PXS-facher Pixeldichte erzeugt (js/gfx.js): ein 18x20-Schiff hat also 36x40 echte
   Pixel. Größenangaben (w, h) bleiben in Spielpixeln, die Feinheit steckt in canvas._res. */
/** 4x4-Bayer-Matrix für geordnetes Dithering. */
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);
/** Hex-Farbe in [r, g, b] umrechnen. */
const rgbOf = c => {
  const n = parseInt(c.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
/** Farbrampen (dunkel bis hell) für Materialien: Stahl, Fleisch, Chitin, Glas usw. */
const RAMP = {
  steel: ['#0e1219', '#1d2430', '#323d4f', '#56647a', '#8a99b0', '#c9d4e2'],
  steel2: ['#120f0e', '#29201c', '#43362f', '#6a5749', '#9b8471', '#d5c2ab'],
  glass1: ['#03161e', '#073344', '#0f6680', '#2fb4d6', '#9cf0ff'],
  glass2: ['#1e0e02', '#45230a', '#80460f', '#d6861f', '#ffd98a'],
  flesh: ['#12070b', '#2c0e18', '#521a2b', '#83304a', '#b85a6f', '#e29a9f'],
  chitin: ['#07100c', '#0f2219', '#1d3a2a', '#33583f', '#5c8560', '#9cbf8f'],
  bone: ['#14120e', '#2a261e', '#4a4334', '#756a52', '#a99a7a', '#ddd0b0'],
  purple: ['#0c0714', '#1d1030', '#342052', '#55367d', '#8461b0', '#bda2e0'],
  metal: ['#080a0e', '#141921', '#252d3a', '#3d4859', '#62718a', '#9aaac0'],
  rust: ['#100905', '#25140b', '#432514', '#6a3d22', '#9a6038', '#cf9462'],
  hazard: ['#151004', '#3a2b06', '#6e520c', '#b38a18', '#e8bf3a', '#fff08a'],
  fire: ['#2a0d0a', '#6b1d10', '#b3401a', '#f07a24', '#ffc24a', '#fff4c8'],
  red: ['#1a0303', '#4a0808', '#8a1010', '#d42a1a', '#ff6a3a', '#ffd0a0'],
  crust: ['#140904', '#3a1c0b', '#663416', '#955422', '#c27c36', '#e8ad62'],
  // Tiefenschlund: Türkis der Leuchtorgane und Sturm-Violett der Wolkenwesen
  teal: ['#02090c', '#062024', '#0b3a40', '#15625f', '#2a9a8c', '#7fe6d2'],
  storm: ['#07060f', '#15112a', '#272046', '#3d3468', '#61559a', '#9c90d0'],
  // Frostschweif: blaues Kerneis (ice) und fast weißer Raureif (frost)
  ice: ['#08101e', '#142a48', '#24507a', '#3f84b0', '#7cc0e2', '#d4f2ff'],
  frost: ['#1a2436', '#33465f', '#566d8a', '#8aa3bd', '#c0d4e6', '#f2faff'],
  // ab v0.5.25: blauschwarzes Gletschereis (rime) für Boden, Wände, Hindernisse und Gegner des Frostschweifs
  rime: ['#020409', '#050c18', '#0a1a2e', '#123050', '#22547c', '#4e8db8'],
  // Schiffsfriedhof: kalter, grünstichiger Rumpfstahl (hull) und verbrannter Lack (scorch)
  hull: ['#05070a', '#0e1317', '#1b2328', '#2d393e', '#4a5a5c', '#7d8c88'],
  scorch: ['#0b0605', '#1e100b', '#3a1f14', '#5c3420', '#86522f', '#b47c4c'],
  // Glutschmiede: erkaltetes Basaltgestein (basalt) und angelaufenes Schmiedeeisen (iron)
  basalt: ['#080606', '#161110', '#271e1b', '#3b2e29', '#56443b', '#7c6352'],
  iron: ['#0b0807', '#1c1512', '#33261f', '#523b2c', '#7b5a40', '#b08660'],
  // Singularität: fast schwarzes Violett (abyss), heller Äther (aether), Akkretionsscheibe (disk)
  abyss: ['#030208', '#0b0818', '#181232', '#2a2154', '#463a86', '#7b6cc0'],
  aether: ['#120a24', '#271a4c', '#45318a', '#6e54c2', '#a58ae6', '#e4d8ff'],
  disk: ['#160812', '#3c1426', '#7a2636', '#c8543a', '#ffa858', '#fff0cc'],
  // Sonnenkorona: Plasma vom Rot zum Weißgold (solar) und dunkles, von unten angeglühtes Gestein (umbra)
  solar: ['#3a0a04', '#7a1a06', '#c4400c', '#f07a18', '#ffc040', '#fff2b0'],
  umbra: ['#070302', '#160a06', '#2a140c', '#442212', '#6e3818', '#b06028'],
  // Geblendete der Sonnenkorona (js/glareart.js, ab v0.5.39): ausgebleichter Knochen und Blattgold; hier statt
  // dort, weil auch der Heliarch (js/sectorart.js, früher geladen) die Knochenrampe braucht
  glareBone: ['#1a0f09', '#3c2a1c', '#6a5238', '#a08660', '#d4c092', '#fbf0d0'],
  glareGold: ['#2a1404', '#5c3208', '#9c6210', '#d89c22', '#ffd452', '#fff6c4']
};
/** Rampen als RGB-Werte (vorberechnet). */
const RGB = {};
for (const k in RAMP) RGB[k] = RAMP[k].map(rgbOf);
/** Pseudozufall aus Koordinaten (immer gleich für gleiche Eingabe). */
const hash = (x, y) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Weiches Wertrauschen für organische Muster. */
const vnoise = (x, y) => {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    u = x - xi,
    v = y - yi,
    s = t => t * t * (3 - 2 * t),
    a = hash(xi, yi),
    b = hash(xi + 1, yi),
    c = hash(xi, yi + 1),
    d = hash(xi + 1, yi + 1),
    su = s(u),
    sv = s(v);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
};
/**
 * Ergänzt ein Sprite um weiße Blitz-Version (wh) und Schatten (sh).
 * Ergebnis: { img, w, h, wh, sh } mit w/h in Spielpixeln (Canvas-Größe geteilt durch die Pixeldichte _res).
 */
function fx(c) {
  const res = c._res || 1;
  const mk = col => {
    const n = document.createElement('canvas');
    n.width = c.width;
    n.height = c.height;
    n._res = res;
    const g = n.getContext('2d');
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col;
    g.fillRect(0, 0, n.width, n.height);
    return n;
  };
  return { img: c, w: c.width / res, h: c.height / res, wh: mk('#ffffff'), sh: mk('rgba(0,0,0,.45)') };
}
/**
 * Erzeugt ein Sprite mit w x h Spielpixeln aus einer Formfunktion, in PXS-facher Pixeldichte.
 * fn(u, v, x, y) -> null | {h: Höhe in Spielpixeln, m: Farbrampe, t: Tonversatz, c: Leuchtfarbe, a: Deckkraft}
 * u, v laufen von -1 bis 1 über das Sprite (in feinen Schritten), x, y sind die ganzzahligen Spielpixel.
 * Aus den Höhen entsteht eine Lichtschattierung (Licht von links oben), dazu eine dunkle Umrisslinie.
 */
function mkSpr(w, h, fn, outline = '#06070a') {
  const S = PXS,
    W = w * S, // Größe in echten Pixeln
    H = h * S;
  const cell = new Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      cell[y * W + x] = fn(((x + 0.5) / W) * 2 - 1, ((y + 0.5) / H) * 2 - 1, Math.floor(x / S), Math.floor(y / S)) || null;
  const Hh = (x, y) => (x < 0 || y < 0 || x >= W || y >= H || !cell[y * W + x] ? 0 : cell[y * W + x].h),
    oc = outline && rgbOf(outline);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  c._res = S;
  const g = c.getContext('2d'),
    id = g.createImageData(W, H),
    d = id.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4,
        k = cell[y * W + x];
      if (!k) {
        // Umriss: leeres Pixel direkt neben einem gefüllten
        if (oc && (Hh(x - 1, y) || Hh(x + 1, y) || Hh(x, y - 1) || Hh(x, y + 1))) {
          d[o] = oc[0];
          d[o + 1] = oc[1];
          d[o + 2] = oc[2];
          d[o + 3] = 255;
        }
        continue;
      }
      let col;
      if (k.c) col = rgbOf(k.c);
      else {
        // Normale aus dem Höhenunterschied der Nachbarn (mal S, weil die Nachbarn feiner liegen)
        const nx = (Hh(x - 1, y) - Hh(x + 1, y)) * 0.5 * S,
          ny = (Hh(x, y - 1) - Hh(x, y + 1)) * 0.5 * S,
          dl = (nx * -0.5 + ny * -0.62 + 0.6) / Math.hypot(nx, ny, 1);
        const r = k.m,
          v = clamp(0.1 + 0.95 * Math.max(0, dl), 0, 1);
        col = rgbOf(
          r[
            clamp(
              Math.round(v * (r.length - 1) + BAY[(y & 3) * 4 + (x & 3)] * 0.9 + (k.t || 0)),
              0,
              r.length - 1
            )
          ]
        );
      }
      d[o] = col[0];
      d[o + 1] = col[1];
      d[o + 2] = col[2];
      d[o + 3] = k.a || 255;
    }
  g.putImageData(id, 0, 0);
  return fx(c);
}
/** Höhe einer Ellipsen-Kuppel bei (u, v): Mitte cx/cy, Radien rx/ry, Höhe hh. 0 außerhalb. */
const ell = (u, v, cx, cy, rx, ry, hh) => {
  const q = 1 - ((u - cx) / rx) ** 2 - ((v - cy) / ry) ** 2;
  return q > 0 ? Math.sqrt(q) * hh : 0;
};
/** Ein Formteil mit Höhe h und Material m (null, wenn h <= 0). */
const Pt = (h, m, x) => (h > 0 ? Object.assign({ h, m }, x) : null);
/** Vereinigung: das höchste Formteil gewinnt. */
const Un = (...ps) => {
  let b = null;
  for (const p of ps) if (p && (!b || p.h >= b.h)) b = p;
  return b;
};
/** Dreht (u, v) um Winkel a. */
const rot = (u, v, a) => [u * Math.cos(a) + v * Math.sin(a), -u * Math.sin(a) + v * Math.cos(a)];

/* ---------- Bausteine für große, bedrohliche Leiber (Mini-Bosse, ab v0.4.36) ---------- */

/**
 * Vergrößert einen vorhandenen Leib fn(u, v) und schafft Platz für Anbauten: Der Leib liegt gestaucht auf dem
 * Anteil kx × ky des neuen Bildes (Mitte um ox, oy verschoben), seine Höhen wachsen mit hk, damit die
 * Schattierung zur größeren Form passt. extra(u, v) zeichnet Beine, Stacheln oder Ranken in den frei gewordenen
 * Rand; überlappen sich Leib und Anbau, gewinnt das höhere Teil (wie bei Un).
 * o = { kx, ky, ox, oy, hk } (fehlende Werte: k 0.78, Versatz 0, hk 1.2).
 */
const sprGrow = (fn, o, extra) => (u, v) => {
  const kx = o.kx || 0.78,
    ky = o.ky || 0.78,
    bu = (u - (o.ox || 0)) / kx, // Koordinaten im alten Leib
    bv = (v - (o.oy || 0)) / ky;
  let body = null;
  if (Math.abs(bu) <= 1 && Math.abs(bv) <= 1) {
    const r = fn(bu, bv);
    if (r) body = Object.assign({}, r, { h: r.h * (o.hk || 1.2) });
  }
  return Un(body, extra ? extra(u, v) : null);
};

/** Abstand von (u, v) zur Strecke (x0, y0)–(x1, y1) und Lage t (0 am Anfang, 1 am Ende) des nächsten Punkts. */
const sprSegT = (u, v, x0, y0, x1, y1) => {
  const dx = x1 - x0,
    dy = y1 - y0,
    t = clamp(((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return [Math.hypot(u - x0 - dx * t, v - y0 - dy * t), t];
};

/**
 * Spitzer Stachel von (x0, y0) zur Spitze (x1, y1): am Fuß halbe Breite wd, zur Spitze hin null.
 * Liefert die Höhe (Grat in der Mitte, zur Spitze flacher) oder 0.
 */
const sprSpike = (u, v, x0, y0, x1, y1, wd, hh) => {
  const [d, t] = sprSegT(u, v, x0, y0, x1, y1),
    half = wd * (1 - t);
  return d < half ? (1 - d / half) * hh * (0.55 + 0.45 * (1 - t)) : 0;
};

/**
 * Gelenkiges Glied entlang der Punktliste pts ([[u, v], ...]): halbe Breite wd am Anfang, wd * taper am Ende.
 * Liefert { h, t } (Höhe als runder Schlauch, t = Lage entlang des ganzen Glieds 0..1) oder null.
 */
const sprLimb = (u, v, pts, wd, hh, taper = 0.4) => {
  let best = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [d, t] = sprSegT(u, v, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]),
      k = (i + t) / (pts.length - 1), // Lage entlang aller Glieder
      w = wd * (1 - (1 - taper) * k);
    if (d < w) {
      const h = Math.sqrt(1 - (d / w) ** 2) * hh;
      if (!best || h > best.h) best = { h, t: k };
    }
  }
  return best;
};
/**
 * Wabenraster für Elektroorgane (Tiefenschlund: Felsen in js/sector.js, Wand in js/backgrounds.js): Reihen versetzter Zellen, die bei kleiner Größe wie
 * Sechsecke wirken. (cu, cv) in Zelleinheiten, gw x gh Zellen bis zur Wiederholung (gerade Zeilenzahl);
 * liefert id der Zelle (wiederholt sich mit dem Raster, damit Kacheln nahtlos bleiben), d (Abstand zur
 * Mitte, 0..0.7) und wall (true auf dem Steg zwischen zwei Zellen).
 */
function deepComb(cu, cv, gw = 1e6, gh = 1e6) {
  const row = Math.floor(cv),
    off = (row & 1) * 0.5, // jede zweite Reihe um eine halbe Zelle versetzt
    col = Math.floor(cu + off),
    fx = cu + off - col - 0.5,
    fy = cv - row - 0.5,
    d = Math.max(Math.abs(fx) * 0.9 + Math.abs(fy) * 0.45, Math.abs(fy)); // abgeschrägte Ecken
  return { id: (((col % gw) + gw) % gw) * 131 + (((row % gh) + gh) % gh) * 17, d, wall: d > 0.4 };
}

/** Kleine Pixel-Symbole (z. B. auf Pickups). */
/** Leuchtfarbe der Pickup-Kapseln: Power, Schild (Energie), Schnellfeuer, Pulsbombe. */
/** Waffenkapsel W0/W1/W2 = Plasma, Lanze, Schwarmnadeln in deren Farben (js/weapons.js). */
const PICK_COL = {
  P: '#ff3b6b',
  E: '#38e8ff',
  R: '#ffd25e',
  B: '#cdb8ff',
  W0: WPN.plasma.c,
  W1: WPN.lance.c,
  W2: WPN.needle.c
};
const GLYPH = {
  P: ['111', '101', '111', '100', '100'],
  E: ['111', '100', '110', '100', '111'],
  R: ['110', '101', '110', '101', '101'],
  B: ['110', '101', '110', '101', '110'], // Pulsbombe
  W0: ['101', '101', '010', '010', '010'], // Plasma: Fächer
  W1: ['010', '111', '010', '010', '010'], // Lanze: Speer
  W2: ['101', '010', '101', '010', '101'] // Schwarmnadeln: Streuung
};

/** Alle Sprites, nach Name. Werden von buildSprites() erzeugt und von assets.js durch Dateien ersetzt. */
const SP = {};
/** Spielerschiff i mit Neigung tilt (-1..1). Neigung hebt eine Seite an, nur innerhalb der Form. */
function shipSpr(i, tilt) {
  const hull = i ? RAMP.steel2 : RAMP.steel,
    acc = i ? '#ffb02e' : '#38e8ff',
    sx = 1 - Math.abs(tilt) * 0.2;
  return mkSpr(18, 20, (u0, v) => {
    const u = u0 / sx,
      tl0 = tilt * u * 2.4,
      ps = [],
      T = (h, k = 1) => (h > 0 ? Math.max(0.5, h + tl0 * k) : 0);
    ps.push(Pt(T(ell(u, v, 0, 0.02, 0.3, 0.98, 7), 0.3), hull));
    if (!i) {
      if (v > -0.25 && v < 0.74 && Math.abs(u) < (v + 0.25) * 1.05)
        ps.push(Pt(T(2.6 - Math.abs(u) * 1.3), hull, { t: v > 0.55 ? -1 : 0 }));
    } else {
      if (v > -0.1 && v < 0.78 && Math.abs(u) < 0.55 + (0.45 * (v + 0.1)) / 0.88)
        ps.push(Pt(T(2.3 - Math.abs(u) * 0.9), hull, { t: Math.abs(u) > 0.72 ? -1 : 0 }));
      for (const s of [-1, 1]) ps.push(Pt(T(ell(u, v, s * 0.55, -0.25, 0.14, 0.62, 4)), hull));
    }
    for (const s of [-1, 1])
      ps.push(Pt(T(ell(u, v, s * (i ? 0.55 : 0.42), 0.72, 0.14, 0.26, 4.2)), RAMP.metal));
    ps.push(Pt(ell(u, v, 0, -0.3, 0.13, 0.28, 8.6), i ? RAMP.glass2 : RAMP.glass1));
    if (Math.abs(Math.abs(u) - 0.88) < 0.09 && Math.abs(v - 0.62) < 0.07) return { h: 3, c: acc };
    return Un(...ps);
  });
}
/* ---------- Schiffsformen aus dem Hangar (ab v0.4.39, Phil: durch Abzeichen freischaltbar, rein optisch) ----------
   Jede Form ist so groß wie das Werksschiff (18 x 20), die Trefferzone bleibt gleich (Balance unberührt).
   Das Cockpitglas behält die Pilotenfarbe (P1 Cyan, P2 Bernstein), damit man Wolf und Rabe auch mit gleicher
   Form unterscheidet. Der Rumpf ist grau bzw. bräunlich, damit die Lackierung (multiplikative Tönung) greift.
   eng = Düsen als waagerechter Versatz in Spielpixeln (für Flammen in drawShipAt und Glutkörner in pfxAmbient),
   engY = Höhe der Düsen unter der Schiffsmitte. Name und Abzeichen stehen in SHIP_FORMS (js/meta.js). */

/** Rumpframpe, Cockpitglas und Leuchtfarbe des Piloten i. */
const formHull = i => (i ? RAMP.steel2 : RAMP.steel);
const formGlass = i => (i ? RAMP.glass2 : RAMP.glass1);
const formLight = i => (i ? '#ffb02e' : '#38e8ff');

const SHIP_FORM_ART = {
  /** Sichel: schlanker Rumpf, zwei nach vorn gebogene Sichelflügel mit leuchtenden Spitzen. */
  sichel: {
    eng: [-3, 2],
    engY: 8,
    fn(u, v, i) {
      const ps = [],
        au = Math.abs(u);
      ps.push(Pt(ell(u, v, 0, 0.05, 0.2, 0.95, 6.5), formHull(i)));
      // Flügel = unterer Teil eines Rings um (0, -0.35): zieht sich seitlich nach vorn hoch
      const r = Math.hypot(u, (v + 0.35) * 0.9);
      if (r > 0.7 && r < 0.92 && au > 0.12 && v > -0.35 - (1 - au) * 0.3) {
        if (au > 0.72 && v < -0.2) return { h: 3, c: formLight(i) }; // Leuchtspitzen
        const k = 1 - Math.abs(r - 0.81) / 0.11; // Grat in der Mitte des Flügels
        ps.push(Pt(1.5 + k * 1.6, formHull(i), { t: au > 0.7 ? -1 : 0 }));
      }
      for (const s of [-1, 1]) ps.push(Pt(ell(u, v, s * 0.24, 0.78, 0.1, 0.22, 4), RAMP.metal));
      ps.push(Pt(ell(u, v, 0, -0.25, 0.11, 0.26, 8), formGlass(i)));
      return Un(...ps);
    }
  },
  /** Rochen: flacher, breiter Leib mit gewellter Vorderkante, Kopfflossen und Schwanzstachel. */
  rochen: {
    eng: [-2, 1],
    engY: 6,
    fn(u, v, i) {
      const ps = [],
        au = Math.abs(u);
      // Vorderkante steigt zu den Seiten nach hinten an, Hinterkante fällt nach außen ab
      const front = -0.25 + au * 0.55 - au ** 3 * 0.2,
        back = 0.55 - au * 0.35;
      if (v > front && v < back && au < 0.98)
        ps.push(Pt(2.4 - au * 1.4 + 0.3 * Math.sin(u * 14), formHull(i), { t: au > 0.8 ? -1 : 0 }));
      ps.push(Pt(ell(u, v, 0, 0, 0.24, 0.7, 5.5), formHull(i)));
      // Schwanzstachel, wird nach hinten dünner
      if (v > 0.4 && au < 0.07 * (1 - (v - 0.5) / 0.5)) ps.push(Pt(3, RAMP.metal));
      for (const s of [-1, 1]) {
        ps.push(Pt(ell(u, v, s * 0.17, -0.72, 0.07, 0.2, 4), formHull(i))); // Kopfflossen
        ps.push(Pt(ell(u, v, s * 0.17, 0.55, 0.08, 0.14, 4.2), RAMP.metal)); // Düsen
        if (Math.hypot(u - s * 0.62, v - 0.08) < 0.07) return { h: 3, c: formLight(i) };
      }
      ps.push(Pt(ell(u, v, 0, -0.28, 0.12, 0.22, 7.5), formGlass(i)));
      return Un(...ps);
    }
  },
  /** Amboss: kantiger Panzerblock mit Bugkeil und zwei schweren Triebwerksgondeln. */
  amboss: {
    eng: [-7, 6],
    engY: 9,
    fn(u, v, i) {
      const ps = [],
        au = Math.abs(u);
      if (au < 0.5 && v > -0.55 + au * 0.6 && v < 0.75)
        ps.push(Pt(5 - au * 2 + (v < -0.2 ? 0.8 : 0), formHull(i), { t: Math.abs(v - 0.15) < 0.04 ? -1 : 0 }));
      // Gondeln mit Panzerrippen (jede zweite Reihe dunkler)
      if (au > 0.5 && au < 0.92 && v > -0.15 && v < 0.95)
        ps.push(Pt(4 - Math.abs(au - 0.71) * 6, RAMP.metal, { t: (v * 10) & 1 ? -1 : 0 }));
      if (au > 0.6 && au < 0.82 && v > -0.4 && v < -0.12) return { h: 3, c: formLight(i) };
      ps.push(Pt(ell(u, v, 0, -0.15, 0.13, 0.17, 8), formGlass(i)));
      return Un(...ps);
    }
  },
  /** Horizontsegler: Spindel mit einem Ring aus Segelstahl, vier Leuchtpunkte darauf. */
  segler: {
    eng: [-2, 1],
    engY: 9,
    fn(u, v, i) {
      const ps = [],
        r = Math.hypot(u, (v - 0.12) * 1.15);
      ps.push(Pt(ell(u, v, 0, 0, 0.17, 0.98, 7), formHull(i)));
      if (r > 0.66 && r < 0.88) ps.push(Pt(3 - Math.abs(r - 0.77) * 12, formHull(i), { t: r > 0.8 ? -1 : 0 }));
      if (Math.abs(v - 0.12) < 0.06 && Math.abs(u) < 0.7) ps.push(Pt(2.4, RAMP.metal)); // Streben
      for (const a of [0.5, 2.6, 4.0, 5.4])
        if (Math.hypot(u - Math.cos(a) * 0.77, v - 0.12 - Math.sin(a) * 0.67) < 0.07) return { h: 3, c: formLight(i) };
      for (const s of [-1, 1]) ps.push(Pt(ell(u, v, s * 0.17, 0.82, 0.08, 0.16, 4.5), RAMP.metal));
      ps.push(Pt(ell(u, v, 0, -0.35, 0.1, 0.24, 8.5), formGlass(i)));
      return Un(...ps);
    }
  },
  /** Wrackläufer: aus Trümmern zusammengeflickt, links ein großer Flügel, rechts Stumpf und Ausleger, Rostflecken. */
  wrack: {
    eng: [-3, 1],
    engY: 8,
    fn(u, v, i) {
      const ps = [],
        rost = vnoise(u * 6 + 3, v * 6); // Rostflecken über den Rumpf verteilt
      ps.push(Pt(ell(u, v, -0.08, 0.05, 0.28, 0.95, 6.5), rost > 0.7 ? RAMP.rust : formHull(i)));
      if (u < -0.15 && u > -0.95 && v > -0.1 + (-u - 0.15) * 0.4 && v < 0.6 + (u + 0.15) * 0.2)
        ps.push(Pt(2.6 + u, rost > 0.62 ? RAMP.rust : formHull(i), { t: hash((u * 9) | 0, (v * 9) | 0) > 0.8 ? -1 : 0 }));
      if (u > 0.15 && u < 0.5 && v > 0.1 && v < 0.5) ps.push(Pt(2.2, RAMP.metal)); // Flügelstumpf
      if (u > 0.45 && u < 0.6 && v > -0.6 && v < 0.6) ps.push(Pt(2.8, formHull(i))); // Ausleger
      if (Math.hypot(u - 0.52, v + 0.62) < 0.08) return { h: 3, c: formLight(i) };
      for (const s of [-0.3, 0.12]) ps.push(Pt(ell(u, v, s, 0.78, 0.11, 0.22, 4), RAMP.metal));
      ps.push(Pt(ell(u, v, -0.08, -0.3, 0.12, 0.25, 8), formGlass(i)));
      return Un(...ps);
    }
  },
  /** Sporenjäger: gezähmter Schwarm-Leib aus Chitin mit Rippen, Knochenmandibeln und Hautschwingen. */
  spore: {
    eng: [-2, 1],
    engY: 8,
    fn(u, v, i) {
      const ps = [],
        au = Math.abs(u),
        rib = 0.5 + 0.5 * Math.cos(v * 22); // Querrippen
      ps.push(Pt(ell(u, v, 0, 0.1, 0.32, 0.85, 6) * (0.85 + 0.15 * rib), RAMP.chitin, { t: rib > 0.9 ? 1 : 0 }));
      for (const s of [-1, 1]) {
        const h = sprSpike(u, v, s * 0.28, -0.35, s * 0.14, -1.0, 0.11, 4); // Mandibeln nach vorn
        if (h) ps.push(Pt(h, RAMP.bone));
        if (Math.hypot(u - s * 0.12, v - 0.45) < 0.06) return { h: 3, c: '#c6ff5e' }; // Leuchtdrüsen
      }
      // Hautschwingen, Hinterkante leicht gewellt, Adern etwas heller
      const fold = Math.sin(au * 9);
      if (au > 0.25 && au < 0.95 && v > -0.05 + au * 0.25 && v < 0.35 + au * 0.35 - fold * 0.08)
        ps.push(Pt(1.8, RAMP.flesh, { t: Math.abs(fold) < 0.2 ? 1 : -1 }));
      ps.push(Pt(ell(u, v, 0, -0.18, 0.12, 0.2, 8), formGlass(i)));
      return Un(...ps);
    }
  }
};

/**
 * Sprite der Schiffsform id für Pilot i mit Neigung tilt (-1..1), wie shipSpr: schmaler in der Kurve,
 * eine Seite angehoben (nur, wo schon Rumpf ist; Leuchtpunkte bleiben unverändert).
 */
function shipFormSpr(id, i, tilt) {
  const fn = SHIP_FORM_ART[id].fn,
    sx = 1 - Math.abs(tilt) * 0.2;
  return mkSpr(18, 20, (u0, v) => {
    const u = u0 / sx,
      r = fn(u, v, i);
    if (r && r.m) r.h = Math.max(0.5, r.h + tilt * u * 2.4 * 0.5);
    return r;
  });
}
/* ---------- Mutterkern (Endboss Brutnest), ab v0.5.8: krankes, nasses Fleisch passend zur Brutmutter ----------
   Statt einer glatten Kugel mit Chitinzacken ein unförmiger Klumpen: Blutergüsse, wulstige dunkle Adern,
   gerissene Knochenplatten, durchscheinende Häute, in denen Larven treiben, ein wulstiger Schließmuskel ums
   Auge. Was sich bewegt (Pochen der Adern, Pusteln, Larven, Schleimfäden, Ranken), zeichnet drawMotherGore
   in js/render.js an den Stellen aus MOTHER_GORE. */

/**
 * Lage der beweglichen Ekel-Teile auf dem Körper, in Sprite-Einheiten (u, v von -1 bis 1, Körper 116 × 96).
 * pocket: durchscheinende Häute mit Larven (Mitte, Radius), im Sprite als trübe Mulden angelegt.
 * pus: Pusteln (Lage, Größe), drip: Stellen, an denen Schleim herunterhängt, tendril: hängende Ranken unten.
 */
const MOTHER_GORE = {
  pocket: [
    [-0.62, 0.38, 0.17],
    [0.58, 0.44, 0.15],
    [0.12, -0.7, 0.13]
  ],
  pus: [
    [-0.78, -0.12, 1.6],
    [-0.7, -0.02, 1.1],
    [-0.46, -0.58, 1.3],
    [0.74, -0.3, 1.5],
    [0.66, -0.4, 1],
    [0.36, 0.7, 1.4],
    [-0.3, 0.74, 1.2],
    [0.82, 0.12, 1.1]
  ],
  drip: [
    [-0.42, 0.84],
    [0.08, 0.92],
    [0.5, 0.8]
  ],
  tendril: [
    [-0.55, 0.78, -0.35],
    [-0.2, 0.9, -0.1],
    [0.25, 0.9, 0.12],
    [0.6, 0.74, 0.4]
  ]
};

/** Farbrampe für Blutergüsse: krankes Violett bis fahles Gelbgrün (Fleischfarbe einer Leiche). */
const MK_BRUISE = ['#0e060e', '#24102a', '#3c1c3c', '#5a3048', '#7a5a52', '#a89a6a'];
/** Farbrampe für Adern: fast schwarzes Blutrot. */
const MK_VEIN = ['#080206', '#1a040c', '#320814', '#4e1020', '#6e1c2c', '#94303c'];
/** Farbrampe für Eiter und Häute: trübes Gelbgrün. */
const MK_PUS = ['#141206', '#2e2a0c', '#4e4818', '#7a722a', '#aca24a', '#dcd488'];

/** Rand des Körpers je Winkel: unförmig mit Beulen (0.84 bis 0.98 statt eines Kreises). */
const motherEdge = a => 0.84 + 0.14 * vnoise(Math.cos(a) * 1.8 + 5, Math.sin(a) * 1.8 + 9);

/**
 * Körper des Mutterkerns (116 × 96): unförmiger Fleischklumpen mit Mulde fürs Auge (Mitte, offen oder vom Lid
 * bedeckt). Blutergüsse, wulstige Adern zum Auge hin, gerissene Knochenplatten oben, trübe Häute (Larvennester),
 * ein faltiger, nasser Schließmuskel um die Augenmulde und kleine Geschwülste am Rand.
 */
function motherBodyPx(u, v) {
  const r = Math.hypot(u, v * 1.05),
    a = Math.atan2(v, u),
    edge = motherEdge(a);
  // Augenmulde: tiefes, dunkles Loch (darin liegen Lid oder Auge)
  const eye = ell(u, v, 0, 0.05, 0.42, 0.36, 1);
  if (eye) return { h: 0.6, m: RAMP.flesh, t: -6 };
  // Geschwülste: kleine Knollen, die über den Rand hinausquellen
  let lump = 0;
  for (const [cx, cy, rr] of [
    [-0.88, 0.3, 0.16],
    [0.9, -0.15, 0.13],
    [-0.35, 0.86, 0.15],
    [0.52, 0.8, 0.12],
    [-0.6, -0.72, 0.12]
  ])
    lump = Math.max(lump, ell(u, v, cx, cy, rr, rr * 1.1, 9));
  if (r > edge) return lump ? Pt(lump + 16, vnoise(u * 9, v * 9) > 0.55 ? MK_BRUISE : RAMP.flesh, { t: -0.5 }) : null;
  // Grundform: Kuppel bis zum unförmigen Rand, dazu Wülste aus Rauschen
  const n = vnoise(u * 3 + 2, v * 3 + 6),
    body = Math.sqrt(Math.max(0, 1 - (r / edge) ** 2)) * 33 + n * 5,
    h = Math.max(body, lump + 16);
  // Schließmuskel: wulstiger, faltiger Ring um die Augenmulde, innen nass und dunkelrot
  const er = Math.hypot(u / 0.42, (v - 0.05) / 0.36);
  if (er < 1.32) {
    const fold = Math.sin(Math.atan2(v - 0.05, u) * 15);
    return Pt(h + 3 + (1.32 - er) * 6 + fold * 1.2, RAMP.flesh, { t: er < 1.12 ? -1.5 : fold > 0.6 ? 1 : -0.5 });
  }
  // Durchscheinende Häute (Larvennester): trübe Mulden
  for (const [cx, cy, rr] of MOTHER_GORE.pocket) {
    const d = Math.hypot(u - cx, (v - cy) * 1.1);
    if (d < rr) return Pt(h - 3 + d * 6, MK_PUS, { t: d > rr * 0.8 ? -1 : 0 });
    if (d < rr + 0.05) return Pt(h + 1, MK_VEIN, { t: 1 }); // wulstiger Rand der Haut
  }
  // Wulstige Adern: verästeln sich vom Rand zur Augenmulde
  const vw = vnoise(r * 5 + 12, a * 1.3 + 4),
    vein = Math.abs(Math.sin(a * 7 + vw * 4)) < 0.09 || Math.abs(vnoise(u * 6 + 40, v * 6 + 40) - 0.5) < 0.03;
  if (vein && r > 0.5) return Pt(h + 1.8, MK_VEIN, { t: 0.5 });
  // Blutergüsse: fleckig, krank
  const br = vnoise(u * 2.6 + 11, v * 2.6 + 3);
  if (br > 0.55) return Pt(h, MK_BRUISE, { t: br > 0.68 ? -0.5 : 0.5 });
  // Rohes Fleisch mit feinen Falten
  return Pt(h, RAMP.flesh, { t: Math.abs(Math.sin(u * 9 + Math.sin(v * 7) * 2)) < 0.12 ? -1.5 : -0.5 });
}

/**
 * Ganzer Mutterkern mit Anbauten (140 × 116): der Körper aus motherBodyPx in alter Größe, dazu ein Kranz
 * gekrümmter Chitinstacheln oben und seitlich (wie der Stachelfächer der Brutmutter), am Fuß mit Fleisch
 * überwachsen, an der Spitze knochenbleich.
 */
const motherFullPx = sprGrow(motherBodyPx, { kx: 116 / 140, ky: 96 / 116, hk: 1 }, (u, v) => {
  let best = null;
  MOTHER_SPIKES.forEach(([a, len, wd], i) => {
    const ca = Math.cos(a),
      sa = Math.sin(a),
      // Fuß im Fleisch, Spitze außen; leicht nach hinten (oben) gebogen über einen Knick
      x0 = ca * 0.62,
      y0 = sa * 0.6,
      xm = ca * (0.62 + len * 0.55),
      ym = sa * (0.6 + len * 0.55) - 0.03,
      x1 = ca * (0.62 + len) + (i % 2 ? 0.03 : -0.03),
      y1 = sa * (0.6 + len) - 0.1,
      h1 = sprSpike(u, v, x0, y0, xm, ym, wd, 14),
      h2 = sprSpike(u, v, xm, ym, x1, y1, wd * 0.55, 12),
      h = Math.max(h1, h2 ? h2 + 3 : 0);
    if (!h) return;
    const tip = h2 > 0 && Math.hypot(u - x1, v - y1) < len * 0.3;
    const p = Pt(h + 12, tip ? RAMP.bone : RAMP.chitin, { t: tip ? 0 : Math.abs(Math.sin((u + v) * 30)) < 0.2 ? -1 : 0 });
    if (!best || p.h > best.h) best = p;
  });
  return best;
});
/** Stachelkranz des Mutterkerns: Winkel (oben = -π/2), Länge und Fußbreite in Sprite-Einheiten (140 × 116). */
const MOTHER_SPIKES = [
  [-Math.PI / 2, 0.46, 0.15],
  [-Math.PI / 2 - 0.48, 0.42, 0.14],
  [-Math.PI / 2 + 0.48, 0.42, 0.14],
  [-Math.PI / 2 - 0.95, 0.38, 0.13],
  [-Math.PI / 2 + 0.95, 0.38, 0.13],
  [-Math.PI / 2 - 1.4, 0.32, 0.12],
  [-Math.PI / 2 + 1.4, 0.32, 0.12],
  [Math.PI - 0.5, 0.24, 0.1],
  [0.5, 0.24, 0.1]
];

/**
 * Geschlossenes Lid über dem Auge (42 × 34): zwei wulstige Fleischlippen, die sich an einer nassen, gewellten
 * Naht treffen; oben ein paar Warzen, Adern laufen zur Naht.
 */
function motherLidPx(u, v) {
  const dome = ell(u, v, 0, 0, 0.98, 0.98, 12);
  if (!dome) return null;
  const seam = 0.06 * Math.sin(u * 7); // Naht leicht gewellt
  if (Math.abs(v - seam) < 0.07) return { h: 1, c: Math.abs(v - seam) < 0.03 ? '#e8ff9a' : '#2a0610' }; // Schleim in der Naht
  const lip = Math.abs(v - seam) < 0.24; // Lippenwulst entlang der Naht
  // Warzen auf dem Oberlid statt glatter Haut
  const wart = v < -0.3 && vnoise(u * 6 + 2, v * 6 + 8) > 0.62;
  if (wart) return Pt(dome + 1.5, MK_BRUISE, { t: 0.5 });
  const vein = Math.abs(Math.sin(Math.atan2(v - seam, u) * 6 + vnoise(u * 4, v * 4) * 3)) < 0.1;
  if (vein) return Pt(dome + 1, MK_VEIN, { t: 0.5 });
  const br = vnoise(u * 3 + 7, v * 3 + 1) > 0.65;
  return Pt(dome + (lip ? 2 : 0), br ? MK_BRUISE : RAMP.flesh, { t: lip ? 0.5 : 0 });
}

/**
 * Knoten an einem Nährstrang (16 × 16): warzige Eiterblase mit grün glühendem Kern (das Ziel bleibt grün,
 * damit man es erkennt), dunkle Adern laufen zum Kern.
 */
function motherNodePx(u, v) {
  const r = Math.hypot(u, v),
    a = Math.atan2(v, u);
  if (r < 0.3) return { h: 7, c: r < 0.14 ? '#fff8c0' : '#c6ff5e' };
  if (r < 0.4) return Pt(6, MK_PUS, { t: 1 });
  const wart = vnoise(u * 5 + 3, v * 5 + 1) > 0.66;
  return Pt(ell(u, v, 0, 0, 0.95, 0.95, 7) + (wart ? 1.5 : 0), wart ? MK_BRUISE : RAMP.flesh, {
    t: Math.abs(Math.sin(a * 4 + r * 3)) < 0.2 ? -1.5 : 0
  });
}

/** Glied eines Nährstrangs (10 × 10): nasser Fleischschlauch, oben überwachsene Chitinschuppe, dunkle Ader quer. */
function motherVeinPx(u, v) {
  if (Math.abs(u - v * 0.3) < 0.12 && ell(u, v, 0, 0, 0.95, 0.95, 5)) return Pt(ell(u, v, 0, 0, 0.95, 0.95, 5) + 0.5, MK_VEIN);
  return Un(
    Pt(ell(u, v, 0, 0, 0.95, 0.95, 5), RAMP.flesh),
    v < -0.2 ? Pt(ell(u, v, 0, -0.15, 0.7, 0.55, 5.4), MK_BRUISE) : null
  );
}

/** Augapfel (34 × 26): vergilbt und blutunterlaufen, rote Äderchen vom Rand zur Mitte. */
function motherEyePx(u, v) {
  const r = Math.hypot(u, v),
    dome = ell(u, v, 0, 0, 0.98, 0.98, 9);
  if (!dome) return null;
  const a = Math.atan2(v, u),
    vein = r > 0.42 && Math.abs(Math.sin(a * 9 + vnoise(r * 4, a * 2 + 5) * 3)) < 0.07 + (r - 0.42) * 0.08;
  if (vein) return { h: dome, c: r > 0.8 ? '#8a1010' : '#c42a2a' };
  return Pt(dome, r > 0.75 ? MK_PUS : RAMP.bone, { t: r > 0.75 ? 1 : 1 - r });
}

/* ---------- Leviathan (Endboss Tiefenschlund), ab v0.5.9: Ungeheuer der Tiefe ----------
   Ein uralter Tiefseeräuber: Kamm aus Knochenstacheln mit Flossenhaut, Schuppenpanzer mit hellen Narben,
   Seepocken an den Flanken, Leuchtorgane in Bögen. Rechnung in Spielpixeln um die Mitte (X, Y), der alte
   Kopf (120 × 96) liegt unverändert darin, damit Maul und Kiemen an ihren Stellen bleiben. */

/** Stachelkamm am Hinterkopf: Winkel der Stacheln (Bogenmaß, nach oben = -π/2) und ihre Länge. */
const LEVI_SPINES = [
  [-2.75, 13],
  [-2.45, 17],
  [-2.15, 20],
  [-1.85, 16],
  [-1.29, 16],
  [-0.99, 20],
  [-0.69, 17],
  [-0.39, 13]
];
/** Seepocken-Nester an den Flanken (X, Y in Spielpixeln, Radius). */
const LEVI_BARNACLES = [
  [-22, -34, 5],
  [30, 22, 4]
];
/**
 * Waben-Elektroorgane an den Schläfen (ab v0.5.18, wie beim Leitrochen): Mitte X, Y und Halbachsen in
 * Spielpixeln. drawLeviGore (js/render.js) lässt sie im Takt aufglühen.
 */
const LEVI_ORGANS = [
  [-38, -6, 10, 8],
  [38, -6, 10, 8]
];

/** Leib des Leviathans, 132 × 106 Spielpixel. */
function leviBodyPx(u, v) {
  const X = u * 66,
    Y = v * 53,
    uo = X / 60, // Koordinaten des alten Kopfes (120 × 96)
    vo = Y / 48;
  const head = Math.abs(uo) <= 1 && Math.abs(vo) <= 1 ? ell(uo, vo, 0, 0.05, 0.92, 0.9, 30) : 0;
  // Naht des geschlossenen Mauls (wie bisher)
  if (head && Math.abs(vo - (0.7 + uo * uo * 0.8)) < 0.025 && Math.abs(uo) < 0.3) return { h: 2, m: RAMP.storm, t: -6 };
  // Stachelkamm hinter dem Kopf: Knochenstacheln, dazwischen gespannte, dunkle Flossenhaut
  let spine = 0;
  const cy = 2.4; // Kopfmitte in Spielpixeln
  for (const [a, len] of LEVI_SPINES) {
    const bx = Math.cos(a) * 44,
      by = cy + Math.sin(a) * 34,
      tx = Math.cos(a) * (50 + len),
      ty = cy + Math.sin(a) * (38 + len);
    spine = Math.max(spine, sprSpike(X, Y, bx, by, tx, ty, 3.6, 7));
  }
  const ang = Math.atan2(Y - cy, X),
    rim = Math.hypot(X / 55, (Y - cy) / 43); // 1 = Kopfrand
  if (!head && spine) return Pt(spine + 4, RAMP.bone, { t: spine > 5 ? 1 : 0 });
  if (!head && ang < -0.3 && ang > -2.85) {
    // Flossenhaut: reicht zwischen den Stacheln nach außen, Rand gewellt, feine Strahlen
    let reach = 1.1;
    for (const [a] of LEVI_SPINES) reach = Math.max(reach, 1.32 - Math.abs(ang - a) * 1.6);
    if (rim < reach) {
      // ab v0.5.18 fast schwarze Haut, nur die Strahlen schimmern türkis
      const ray = Math.abs(Math.sin(ang * 26)) < 0.18;
      return ray ? Pt(3 + (reach - rim) * 6, RAMP.teal, { t: -1 }) : Pt(3 + (reach - rim) * 6, RAMP.storm, { t: -2 });
    }
  }
  if (!head) {
    // Seitenflossen wie bisher (vorne an den Schultern)
    const fin = Math.max(ell(uo, vo, -0.72, -0.5, 0.32, 0.42, 14), ell(uo, vo, 0.72, -0.5, 0.32, 0.42, 14));
    const finRay = Math.abs(Math.sin(Math.atan2(vo + 0.5, Math.abs(uo) - 0.72) * 9)) < 0.2;
    return fin ? (finRay ? Pt(fin, RAMP.teal, { t: -1 }) : Pt(fin, RAMP.storm, { t: -1 })) : null;
  }
  // Stacheln, die vor dem Kopfrand stehen, ragen über ihn
  if (spine > head * 0.3 + 3 && rim > 0.86) return Pt(head + spine * 0.4, RAMP.bone, { t: 1 });
  // Leuchtflecken in zwei Bögen über den Augen (feste Verteilung, wie bisher)
  const arcD = Math.abs(Math.hypot(Math.abs(uo) - 0.1, vo - 0.55) - 0.62);
  // (ab v0.5.18 als Reihe einzelner Photophoren statt durchgehender Striche)
  if (head > 8 && arcD < 0.035 && ((uo + 1) * 28) % 1 < 0.45 && hash(Math.floor((uo + 1) * 7), 3) > 0.25)
    return { h: head, c: '#7ff0e0' };
  // Waben-Elektroorgane: dunkle Stege, die Zellen glimmen türkis, einzelne sind geladen (hell)
  for (const [ox, oy, rx, ry] of LEVI_ORGANS) {
    const q = ((X - ox) / rx) ** 2 + ((Y - oy) / ry) ** 2;
    if (q > 1) continue;
    const comb = deepComb((X + 80) / 2.6, (Y + 60) / 2.6);
    if (comb.wall || q > 0.86) return Pt(head + 0.4, RAMP.storm, { t: -3 });
    if (hash(comb.id, 41) > 0.84) return { h: head + 1, c: comb.d < 0.2 ? '#e6fbff' : '#7fe6d2' };
    return Pt(head + 1, RAMP.teal, { t: -1 - comb.d * 2 });
  }
  // Photophoren: eine Reihe kleiner Lichter entlang der unteren Flanken (wie Leuchtpunkte eines Tiefseefischs)
  const flank = Math.abs(ang - Math.PI / 2); // 0 = genau unten
  if (flank > 0.75 && flank < 1.75)
    if (Math.abs(rim - 0.88) < 0.024 && (flank / 0.085) % 1 < 0.4) return { h: head + 0.5, c: '#7fe6d2' };
  // Seepocken: kleine Kegel mit dunklem Loch, in Nestern
  for (const [bx, by, br] of LEVI_BARNACLES) {
    if (Math.hypot(X - bx, Y - by) > br + 2) continue;
    const gx = Math.floor((X - bx + 20) / 3.2),
      gy = Math.floor((Y - by + 20) / 3.2),
      ox = bx - 20 + (gx + 0.5) * 3.2 + (hash(gx, gy + 9) - 0.5) * 1.2,
      oy = by - 20 + (gy + 0.5) * 3.2 + (hash(gx + 4, gy) - 0.5) * 1.2,
      d = Math.hypot(X - ox, Y - oy);
    if (hash(gx, gy + 31) > 0.35 && d < 1.5 && Math.hypot(ox - bx, oy - by) < br) {
      if (d < 0.6) return { h: head + 1, m: RAMP.bone, t: -5 };
      return Pt(head + 2.5 - d, RAMP.bone, { t: -0.5 });
    }
  }
  // Narben: drei helle, gezackte Krallenspuren über die linke Stirn, eine über die rechte Wange
  for (const [x0, y0, x1, y1] of [
    [-34, -22, -12, -2],
    [-30, -26, -8, -6],
    [-26, -30, -4, -10],
    [20, 6, 38, 20]
  ]) {
    const [d] = sprSegT(X, Y, x0, y0, x1, y1);
    if (d < 0.9 + Math.sin(X * 1.7) * 0.3) return Pt(head - 1, RAMP.flesh, { t: 1 });
    if (d < 1.6) return Pt(head + 0.6, RAMP.storm, { t: 1 });
  }
  // Brauenwülste: knochige Grate über den Augenreihen, darunter tiefe Schatten (finsterer Blick)
  for (const sg of [-1, 1]) {
    const [d, t] = sprSegT(X, Y, sg * 17, 11, sg * 41, 3);
    if (d < 2.4 - t) return Pt(head + 3 - d, RAMP.bone, { t: d < 0.8 ? 1 : 0 });
    if (d < 4.5 && Y > 11 - (Math.abs(X) - 17) / 3) return Pt(head - 1, RAMP.storm, { t: -2 });
  }
  // Rückenhöcker: kleine Knochenbuckel in einer Reihe auf der Stirn (wie bisher)
  const nub = Math.abs(uo) < 0.09 && vo < 0.2 ? ell(uo, ((vo + 1) * 7) % 1 - 0.5, 0, 0, 0.09, 0.3, 4) : 0;
  if (nub) return Pt(head + nub, RAMP.bone);
  // Schuppenpanzer: versetzte Reihen runder Schuppen, Unterseite zur Schnauze hin dunkler
  const sy = (Y + 60) / 5,
    row = Math.floor(sy),
    sx = (X + 80) / 6 + (row % 2) * 0.5,
    sd = Math.hypot((sx % 1) - 0.5, (sy % 1) * 1.1);
  const scaleEdge = Math.abs(sd - 0.62) < 0.08,
    shade = vo > 0.5 ? -1 : Math.abs(Math.sin(vo * 22 + uo * uo * 6)) < 0.08 ? -1 : 0;
  // ab v0.5.18 eine Stufe dunkler: fast schwarze Haut wie beim Leitrochen, die Schuppen nur angedeutet
  return Pt(head, RAMP.storm, { t: scaleEdge ? shade - 3 : sd < 0.25 ? shade - 1 : shade - 2 });
}

/**
 * Schwanzglied 20 × 14: runder, fast schwarzer Wirbel mit einem Photophor auf dem Rücken (ab v0.5.18 statt des
 * hellen Streifs) und je einem Knochendorn nach außen.
 */
function leviSegPx(u, v) {
  const X = u * 10,
    Y = v * 7;
  const body = ell(X, Y, 0, 0, 6.6, 6.6, 5);
  const sp = Math.max(sprSpike(X, Y, -5, 0, -10, -5, 2, 3), sprSpike(X, Y, 5, 0, 10, -5, 2, 3));
  return Un(
    body && Math.hypot(X, Y) < 1.3 ? { h: body + 0.5, c: Math.hypot(X, Y) < 0.6 ? '#e6fbff' : '#7fe6d2' } : null,
    body ? Pt(body, RAMP.storm, { t: Math.abs(Y) < 0.8 ? -3 : -2 }) : null,
    sp ? Pt(sp + 1, RAMP.bone, { t: 1 }) : null
  );
}

/* ---------- Bastion-7 (Endboss Station Kerberos), ab v0.5.9: Festungswächterin der Station ----------
   Statt eines glatten Achtecks eine schwer gepanzerte Kampfplattform: genietete Panzerplatten, Lüftungsgitter
   mit roter Glut, eine Zwillingskanone am Bug, ein Sensormast am Heck und vier Klammerbeine, mit denen sie sich
   wie eine Spinne an der Station festkrallt. Trefferzonen bleiben gleich (Rumpf 104 × 80 in der Mitte, die
   Beine sind reine Zier). Was sich bewegt (Radar, Warnlichter, Gitterglut, Blende um die Linse), zeichnet
   drawBastionMech in js/render.js an den Stellen aus BASTION_MECH. */

/**
 * Lage der beweglichen Teile, in Sprite-Einheiten des ganzen Bilds (u, v von -1 bis 1, Bild 136 × 112).
 * grille: Lüftungsgitter (Mitte, halbe Breite, halbe Höhe), tip: Krallenspitzen der Beine (Warnlichter),
 * mast: Fuß des Sensormasts (dort dreht das Radar), gun: Mündungen der Zwillingskanone.
 */
const BASTION_MECH = {
  grille: [
    [-0.47, 0.02, 0.07, 0.17],
    [0.47, 0.02, 0.07, 0.17]
  ],
  tip: [
    [-0.93, -0.46],
    [0.93, -0.46],
    [-0.8, 0.84],
    [0.8, 0.84]
  ],
  mast: [0, -0.9],
  gun: [
    [-0.09, 0.98],
    [0.09, 0.98]
  ]
};
/** Beine der Bastion: Gelenkpunkte von der Schulter am Rumpf über das Knie zur Kralle (Bild 136 × 112). */
const BASTION_LEGS = [
  [
    [-0.6, -0.42],
    [-0.86, -0.84],
    [-0.93, -0.46]
  ],
  [
    [-0.6, 0.4],
    [-0.92, 0.56],
    [-0.8, 0.84]
  ]
];

/** Abgerundeter Kasten als Höhenform (wie artBox in js/sectorart.js; hier eigenständig, weil früher geladen). */
const artBoxS = (u, v, rx, ry, hh) => {
  const q = 1 - Math.abs(u / rx) ** 4 - Math.abs(v / ry) ** 4;
  return q > 0 ? Math.min(1, q * 3) * hh : 0;
};

/**
 * Rumpf der Bastion (104 × 80, Lage wie das alte Achteck): abgeschrägtes Panzerachteck mit Plattenfugen und
 * Nieten, Lüftungsgittern links und rechts, einem wulstigen Sockelring um die Linse (Mitte), zwei
 * Geschützkuppeln unten und gelb-schwarzem Warnstreifen am Bug. Die Linse selbst ist SP.lens.
 */
function bastionHullPx(u, v) {
  const oc = Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) / 1.35);
  if (oc > 0.96) return null;
  const edge = Math.min((0.96 - oc) * 60, 9); // Grundhöhe: flache Kuppel mit abgeschrägter Kante
  // Linsenschacht: dunkles Loch, darum ein dicker Sockelring mit acht Klammern
  const r = Math.hypot(u / 0.34, v / 0.42);
  if (r < 1) return { h: 0.5, m: RAMP.metal, t: -6 };
  if (r < 1.35) {
    const clampA = Math.abs((((Math.atan2(v, u) / TAU + 1) * 8) % 1) - 0.5) < 0.14;
    return Pt(edge + 3 + (1.35 - r) * 6, clampA ? RAMP.hazard : RAMP.steel, { t: clampA ? -1 : r < 1.08 ? -2 : 0 });
  }
  // Geschützkuppeln links und rechts unten (wie bisher), jetzt mit dunklem Drehkranz
  for (const s of [-1, 1]) {
    const d = Math.hypot(u - s * 0.62, v - 0.5);
    if (d < 0.2) return d > 0.17 ? Pt(edge + 2, RAMP.metal, { t: -3 }) : Pt(ell(u, v, s * 0.62, 0.5, 0.17, 0.17, 14) + 9, RAMP.steel);
  }
  // Lüftungsgitter: tiefe Schlitze (die rote Glut darin zeichnet drawBastionMech)
  for (const s of [-1, 1])
    if (Math.abs(u - s * 0.62) < 0.1 && Math.abs(v) < 0.24) {
      const slit = ((v + 1) * 40) % 3 < 1.4;
      return Pt(edge - (slit ? 4 : 0), RAMP.metal, { t: slit ? -4 : 1 });
    }
  // Warnstreifen am Bug
  if (v > 0.68) return Pt(edge, RAMP.hazard, { t: (((u + v) * 26 + 40) | 0) % 2 ? -2 : 0 });
  // Panzerplatten: Fugen auf einem schrägen Raster, Nieten an den Plattenecken, einzelne Platten heller,
  // dazu Rußspuren (Brandflecken) aus Rauschen
  const pu = (u + 1) * 4.5,
    pv = (v + 1) * 3.2,
    seam = Math.abs((pu % 1) - 0.5) > 0.46 || Math.abs((pv % 1) - 0.5) > 0.45,
    rivet = Math.abs((pu % 1) - 0.5) > 0.34 && Math.abs((pv % 1) - 0.5) > 0.32 && Math.abs((pu % 1) - 0.5) < 0.42,
    tone = hash(Math.floor(pu), Math.floor(pv) + 70) > 0.72 ? 1 : 0,
    soot = vnoise(u * 5 + 30, v * 5 + 11) > 0.68;
  if (rivet && !seam) return Pt(edge + 1.5, RAMP.steel, { t: 1 });
  // Kantenwulst: die abgeschrägte Außenkante bekommt eine dunkle Panzerleiste mit Kerben
  if (oc > 0.88) return Pt(edge + 1, RAMP.metal, { t: ((Math.atan2(v, u) * 12) | 0) % 2 ? -1 : 0 });
  // Platten liegen unterschiedlich hoch (Relief), dunkles Geschützmetall statt hellem Blech
  const lift = hash(Math.floor(pu) + 3, Math.floor(pv) + 9) * 2;
  return Pt(edge + lift + (seam ? -1.5 : 0), RAMP.metal, { t: seam ? -3 : soot ? -2 : tone - 1 });
}

/**
 * Ganze Bastion mit Anbauten (136 × 112): der Rumpf aus bastionHullPx in alter Größe, dazu vier Klammerbeine
 * (Panzerglieder mit Kolben und Warnstreifen am Knie, Krallen aus hellem Stahl), die Zwillingskanone am Bug und
 * der Sensormast am Heck. Beine und Mast liegen unter dem Rumpf, die Kanone darüber.
 */
const bastionFullPx = sprGrow(bastionHullPx, { kx: 104 / 136, ky: 80 / 112, hk: 1 }, (u, v) => {
  let best = null;
  const take = p => {
    if (p && (!best || p.h > best.h)) best = p;
  };
  // Klammerbeine (links aus BASTION_LEGS, rechts gespiegelt): kantige Panzerglieder mit dunklen Ringfugen,
  // Warnstreifen am Knie und einer zweizinkigen Kralle aus hellem Stahl an der Spitze
  for (const s of [-1, 1])
    for (const leg of BASTION_LEGS) {
      const pts = leg.map(([a, b]) => [s < 0 ? a : -a, b]), // rechts gespiegelt
        L = sprLimb(u, v, pts, 0.095, 8, 0.4);
      if (L) {
        const knee = Math.hypot(u - pts[1][0], (v - pts[1][1]) * 0.8) < 0.09,
          ring = (L.t * 9) % 1 < 0.14, // Fugen zwischen den Panzerringen
          flat = Math.min(L.h, 6); // abgeflachter Grat: wirkt kantig statt rund wie ein Rohr
        take(
          Pt(flat + 5, knee ? RAMP.hazard : RAMP.metal, {
            t: knee ? ((((u + v) * 40) | 0) % 2 ? -2 : 0) : ring ? -2 : L.h > 6.5 ? 1 : 0
          })
        );
      }
      // Gelenkkugel am Knie
      const kn = ell(u, v, pts[1][0], pts[1][1], 0.07, 0.085, 6);
      if (kn) take(Pt(kn + 8, RAMP.steel, { t: 0 }));
      // Kralle: zwei Zinken spreizen sich an der Spitze in Laufrichtung des Unterschenkels
      const [kx, ky] = pts[1],
        [tx, ty] = pts[2],
        a = Math.atan2(ty - ky, tx - kx);
      for (const sp of [-0.55, 0.55]) {
        const h = sprSpike(u, v, tx, ty, tx + Math.cos(a + sp) * 0.13, ty + Math.sin(a + sp) * 0.13, 0.05, 8);
        if (h) take(Pt(h + 7, RAMP.steel, { t: 1 }));
      }
    }
  // Sensormast am Heck: Sockel und Stange nach oben, Antennen seitlich
  const [mx, my] = BASTION_MECH.mast;
  const sock = ell(u, v, mx, my + 0.12, 0.12, 0.1, 6);
  if (sock) take(Pt(sock + 6, RAMP.steel));
  if (Math.abs(u - mx) < 0.025 && v > my - 0.08 && v < my + 0.1) take(Pt(14, RAMP.steel, { t: 1 }));
  for (const s of [-1, 1]) if (Math.abs(v - (my + 0.06) + (u - mx) * s * 0.5) < 0.02 && Math.abs(u - mx) < 0.22 && s * (u - mx) > 0) take(Pt(9, RAMP.metal, { t: 1 }));
  // Zwillingskanone am Bug: zwei schwere Rohre mit Mündungsbremse
  for (const [gx, gy] of BASTION_MECH.gun)
    if (Math.abs(u - gx) < 0.045 && v > 0.62 && v < gy) {
      const brake = v > gy - 0.08;
      take(Pt(16 - Math.abs(u - gx) * 60 + (brake ? 2 : 0), brake ? RAMP.steel : RAMP.metal, { t: brake ? 1 : 0 }));
    }
  const mantle = artBoxS(u, v - 0.66, 0.2, 0.08, 15);
  if (mantle) take(Pt(mantle, RAMP.steel, { t: Math.abs(u) < 0.02 ? -2 : 0 }));
  return best;
});

/** Erzeugt alle eingebauten Sprites. */
function buildSprites() {
  for (const i of [0, 1]) SP['ship' + i] = [-1, -0.5, 0, 0.5, 1].map(t => shipSpr(i, t));
  // Schiffsformen aus dem Hangar: SP.ship0_sichel usw., je fünf Neigungen wie das Werksschiff
  for (const id in SHIP_FORM_ART)
    for (const i of [0, 1]) SP['ship' + i + '_' + id] = [-1, -0.5, 0, 0.5, 1].map(t => shipFormSpr(id, i, t));
  // Bio
  SP.segB = mkSpr(10, 10, (u, v) =>
    Un(
      Pt(ell(u, v, 0, 0, 0.95, 0.95, 5), RAMP.flesh),
      v < -0.05
        ? Pt(ell(u, v, 0, -0.1, 0.85, 0.75, 5.4), RAMP.chitin, { t: Math.abs(u) < 0.1 ? -1 : 0 })
        : null
    )
  );
  SP.headB = mkSpr(12, 12, (u, v) => {
    if (Math.hypot(Math.abs(u) - 0.38, v - 0.3) < 0.16) return { h: 6, c: '#c6ff5e' };
    return Un(
      Pt(ell(u, v, 0, 0, 0.95, 0.95, 6), RAMP.flesh),
      v < 0.1 ? Pt(ell(u, v, 0, -0.15, 0.9, 0.75, 6.6), RAMP.chitin) : null,
      Pt(ell(u, v, 0, 0.85, 0.35, 0.3, 3), RAMP.bone)
    );
  });
  SP.sporeB = mkSpr(12, 12, (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u),
      da = Math.abs((((((a * 8) / TAU) % 1) + 1.5) % 1) - 0.5);
    if (r < 0.18) return { h: 6, c: '#c6ff5e' };
    return Un(
      Pt(ell(u, v, 0, 0, 0.62, 0.62, 4.5), RAMP.chitin),
      r < 1 && da < 0.2 * (1 - r) + 0.04 ? Pt((1 - r) * 6, RAMP.bone) : null
    );
  });
  SP.jellyB = mkSpr(18, 14, (u, v) => {
    if (v > 0.45) return null;
    if (Math.hypot(u, v + 0.05) < 0.2) return { h: 7, c: '#e7b8ff' };
    return Pt(ell(u, v, 0, 0.45, 0.98, 1.35, 7), RAMP.purple, { t: Math.sin(u * 9) > 0.75 ? -1 : 0 });
  });
  SP.dartB = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      if (Math.hypot(u - 0.62, v) < 0.13) return { h: 5, c: '#ff3b30' };
      return Un(
        Pt(ell(u, v, 0.05, 0, 0.75, 0.27, 4), RAMP.bone),
        Pt(ell(u, v, -0.25, 0.45, 0.38, 0.28, 1.6), RAMP.purple),
        Pt(ell(u, v, -0.25, -0.45, 0.38, 0.28, 1.6), RAMP.purple)
      );
    })
  );
  SP.barnB = mkSpr(12, 12, (u, v) => {
    const a = Math.atan2(v, u + 1);
    return Pt(ell(u, v, -1, 0, 1.55, 0.95, 6), RAMP.bone, { t: Math.abs(Math.sin(a * 5)) < 0.25 ? -1 : 0 });
  });
  SP.splitB = mkSpr(22, 22, (u, v) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4;
      if (Math.hypot(u - Math.cos(a) * 0.55, v - Math.sin(a) * 0.55) < 0.11) return { h: 9, c: '#ff6a3d' };
    }
    return Pt(ell(u, v, 0, 0, 0.92, 0.92, 10), RAMP.flesh, {
      t: Math.abs(Math.sin(u * 7 + Math.sin(v * 5) * 2)) < 0.18 ? -1.4 : 0
    });
  });
  SP.miniB = mkSpr(8, 8, (u, v) =>
    Math.hypot(u, v) < 0.25 ? { h: 4, c: '#ff6a3d' } : Pt(ell(u, v, 0, 0, 0.9, 0.9, 4), RAMP.flesh)
  );
  // Militär
  const box = (u, v, rx, ry, hh) => {
    const q = 1 - Math.abs(u / rx) ** 4 - Math.abs(v / ry) ** 4;
    return q > 0 ? Math.min(1, q * 3) * hh : 0;
  };
  SP.segM = mkSpr(10, 10, (u, v) =>
    Pt(box(u, v, 0.92, 0.92, 4), Math.abs(v) < 0.22 ? RAMP.hazard : RAMP.metal, {
      t: Math.abs(v) < 0.22 && Math.floor((u + 1) * 3) % 2 ? -2 : 0
    })
  );
  SP.headM = mkSpr(12, 12, (u, v) => {
    if (Math.abs(u) < 0.42 && Math.abs(v - 0.5) < 0.13) return { h: 5, c: '#ff3b30' };
    return Un(Pt(box(u, v, 0.95, 0.95, 5), RAMP.metal), Pt(ell(u, v, 0, -0.2, 0.5, 0.45, 6), RAMP.steel));
  });
  SP.sporeM = mkSpr(12, 12, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.15) return { h: 6, c: '#ff3b30' };
    return Un(
      Pt(ell(u, v, 0, 0, 0.45, 0.45, 5), RAMP.metal),
      r < 0.92 && (Math.abs(u - v) < 0.24 || Math.abs(u + v) < 0.24) ? Pt(2.2, RAMP.metal) : null,
      ...[
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1]
      ].map(([a, b]) => Pt(ell(u, v, a * 0.66, b * 0.66, 0.26, 0.26, 3), RAMP.rust))
    );
  });
  SP.jellyM = mkSpr(18, 14, (u, v) => {
    const wd = 0.32 + 0.62 * (1 - (v + 1) / 2);
    if (Math.hypot(u, v - 0.05) < 0.16) return { h: 6, c: '#ff4a2a' };
    const can = Math.abs(Math.abs(u) - 0.52) < 0.1 && v > 0.1 ? Pt(4, RAMP.steel) : null;
    return Un(
      Math.abs(u) < wd && v > -0.95 && v < 0.85
        ? Pt(2 + Math.min(1, (wd - Math.abs(u)) * 6) * 2.5, RAMP.metal, {
            t: v < -0.6 && Math.floor((u + 1) * 6) % 2 ? -2 : 0
          })
        : null,
      can
    );
  });
  SP.dartM = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      return Un(
        u > -0.8 && u < 0.6 && Math.abs(v) < 0.2 ? Pt(3, RAMP.steel) : null,
        Pt(ell(u, v, 0.6, 0, 0.28, 0.2, 3.5), RAMP.red),
        u < -0.5 && u > -0.85 && Math.abs(v) < 0.48 ? Pt(1.4, RAMP.metal) : null
      );
    })
  );
  SP.barnM = mkSpr(12, 12, (u, v) =>
    Un(
      u < -0.35
        ? Pt(box(u + 0.7, v, 0.4, 0.95, 3), RAMP.hazard, { t: Math.floor((v + 1) * 4) % 2 ? -2 : 0 })
        : null,
      Pt(ell(u, v, -0.5, 0, 0.85, 0.72, 5.5), RAMP.metal)
    )
  );
  SP.splitM = mkSpr(22, 22, (u, v) => {
    const a = Math.atan2(v, u),
      r = Math.hypot(u, v);
    for (let k = 0; k < 4; k++) {
      const b = (k / 4) * TAU + 0.8;
      if (Math.hypot(u - Math.cos(b) * 0.45, v - Math.sin(b) * 0.45) < 0.09) return { h: 11, c: '#ff3b30' };
    }
    return Un(
      Pt(ell(u, v, 0, 0, 0.8, 0.8, 10), RAMP.metal, { t: Math.abs(u) < 0.05 || Math.abs(v) < 0.05 ? -2 : 0 }),
      r < 1 && Math.abs((((((a * 8) / TAU) % 1) + 1.5) % 1) - 0.5) < 0.12 && r > 0.7 ? Pt(4, RAMP.rust) : null
    );
  });
  SP.miniM = mkSpr(8, 8, (u, v) =>
    Math.hypot(u, v) < 0.25 ? { h: 4, c: '#ff3b30' } : Pt(ell(u, v, 0, 0, 0.9, 0.9, 4), RAMP.metal)
  );
  // Bosse (seit dem breiten Spielfeld größer: Trefferzonen dazu stehen in BOSS_CFG in js/boss.js)
  SP.bossB = mkSpr(140, 116, motherFullPx);
  SP.bossM = mkSpr(136, 112, bastionFullPx);
  SP.shellB = mkSpr(42, 34, motherLidPx);
  SP.nodeB = mkSpr(16, 16, motherNodePx);
  SP.pylon = mkSpr(20, 28, (u, v) => {
    if (Math.abs(u) < 0.3 && Math.abs(v) < 0.25)
      return { h: 5, c: Math.abs(v) < 0.1 ? '#e0fbff' : '#38e8ff' };
    return Un(
      Pt(box(u, v, 0.75, 0.98, 4), RAMP.metal, { t: Math.abs(v) > 0.75 ? -1 : 0 }),
      Math.abs(v) > 0.6
        ? Pt(box(u, v, 0.98, 0.98, 3), RAMP.hazard, { t: ((u * 4 + v * 4 + 8) | 0) % 2 ? -2 : 0 })
        : null
    );
  });
  SP.reactor = mkSpr(108, 108, (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u),
      n = vnoise(u * 4 + 3, v * 4 + 7);
    if (r > 0.97) return null;
    if (r < 0.28) return { h: 1, m: RAMP.metal, t: -6 };
    if (n > 0.6 && r > 0.45)
      return Pt(ell(u, v, 0, 0, 1, 1, 33) + 4, RAMP.flesh, {
        t: Math.abs(Math.sin(n * 14)) < 0.2 ? -1.5 : 0
      });
    return Pt(ell(u, v, 0, 0, 1, 1, 33), r < 0.5 ? RAMP.steel : RAMP.metal, {
      t:
        Math.abs(Math.sin(a * 8)) < 0.08 || Math.abs(r - 0.5) < 0.03
          ? -2
          : r > 0.86 && ((a * 12) | 0) % 2
            ? 1
            : 0
    });
  });
  SP.hoseSeg = mkSpr(9, 9, (u, v) =>
    Pt(ell(u, v, 0, 0, 0.95, 0.95, 4), RAMP.rust, { t: Math.abs(v) < 0.15 ? -1 : 0 })
  );
  SP.valve = mkSpr(20, 20, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.25) return { h: 6, c: r < 0.12 ? '#ffd0a0' : '#ff3b30' };
    return Pt(ell(u, v, 0, 0, 0.95, 0.95, 6), r > 0.6 ? RAMP.hazard : RAMP.metal, {
      t: r > 0.6 && (((Math.atan2(v, u) * 4) / Math.PI + 8) | 0) % 2 ? -2 : 0
    });
  });
  // Leviathan (Tiefenschlund), ab v0.5.9 bedrohlicher: Tiefsee-Ungeheuer von oben, Maul unten. Der Kopf ist
  // derselbe wie vorher (Naht des geschlossenen Mauls bei v ≈ 0.7 des alten 120 × 96-Kopfes, mouthDy), dazu
  // ein Stachelkamm mit Haut dazwischen, Schuppen, Narben und Seepocken. Was sich bewegt (Leuchtorgane, Angel,
  // Barteln, Flossenstrahlen, Fangzähne), zeichnet drawLeviGore in js/render.js.
  SP.leviBody = mkSpr(132, 106, leviBodyPx);
  // Kieme (linke Seite, rechts gespiegelt): geschlossen dunkle Hautfalten, offen glühende Schlitze
  const leviGill = open => (u, v) => {
    const base = ell(u, v, 0, 0, 0.9, 0.95, 6);
    if (!base) return null;
    const slit = Math.abs(Math.sin((u + 0.2) * 7.5)) < (open ? 0.45 : 0.18) && Math.abs(v) < 0.8;
    if (slit) return open ? { h: base, c: Math.abs(v) < 0.3 ? '#ffd0f0' : '#ff6ad5' } : Pt(base * 0.4 + 0.5, RAMP.storm, { t: -2 });
    return Pt(base, open ? RAMP.flesh : RAMP.storm, { t: 1 });
  };
  SP.leviGill = mkSpr(18, 22, leviGill(0));
  SP.leviGillOpen = mkSpr(18, 22, leviGill(1));
  // Offenes Maul: zwei Reihen nadelspitzer Zähne nach innen, wulstiger Schlund mit Ringfalten, glühender Kern
  SP.leviMaw = mkSpr(40, 26, (u, v) => {
    const r = Math.hypot(u / 0.95, v / 0.9),
      a = Math.atan2(v, u);
    if (r > 1) return null;
    // Äußere Zahnreihe: lange Nadeln (spitz nach innen), dazwischen Zahnfleisch
    const t1 = 0.5 + 0.5 * Math.cos(a * 14);
    if (r > 0.97 - t1 * 0.3) return r > 0.86 && t1 < 0.3 ? Pt(3, RAMP.flesh, { t: 1 }) : Pt(4 + t1 * 2, RAMP.bone, { t: t1 > 0.8 ? 1 : 0 });
    // Innere, versetzte Reihe kürzerer Zähne
    const t2 = 0.5 + 0.5 * Math.cos(a * 14 + Math.PI);
    if (r > 0.7 - t2 * 0.16 && r < 0.72) return Pt(3 + t2, RAMP.bone, { t: 0 });
    if (r < 0.26) return { h: 2, c: r < 0.13 ? '#fff4c8' : '#ffe14a' };
    // Schlund: dunkle Ringfalten, die zum glühenden Kern hin heller werden
    const fold = Math.abs(Math.sin(r * 26)) < 0.3;
    return { h: 1, c: fold ? (r < 0.45 ? '#7a1a30' : '#2a0814') : r < 0.45 ? '#4a0c22' : '#16040c' };
  });
  // Schwanzglied (für chain in js/render.js): Wirbel mit Knochendorn zu jeder Seite
  SP.leviSeg = mkSpr(20, 14, leviSegPx);
  SP.armB = mkSpr(10, 10, motherVeinPx);
  SP.armM = mkSpr(10, 10, (u, v) =>
    Pt(box(u, v, 0.9, 0.9, 4), Math.abs(u) < 0.25 ? RAMP.hazard : RAMP.metal)
  );
  SP.sclera = mkSpr(34, 26, motherEyePx);
  SP.iris = mkSpr(
    14,
    14,
    (u, v) => {
      const r = Math.hypot(u, v);
      return r < 0.95 ? { h: 3, c: r < 0.4 ? '#fff08a' : r < 0.75 ? '#e8bf3a' : '#8a5a0c' } : null;
    },
    null
  );
  SP.lens = mkSpr(
    18,
    20,
    (u, v) => {
      const r = Math.hypot(u, v * 0.85);
      return r < 0.95 ? { h: 3, c: r < 0.3 ? '#ffd0a0' : r < 0.6 ? '#ff3b30' : '#8a1010' } : null;
    },
    null
  );
  // Pickups, Kugeln, Händler, Planet
  SP.gem = [1, 0.6, 0.22, 0.6].map(sc =>
    mkSpr(6, 8, (u, v) =>
      Math.abs(u / sc) + Math.abs(v) < 1 ? Pt(3 - Math.abs(v) * 2, RAMP.hazard, { t: 1 }) : null
    )
  );
  for (const g in GLYPH) {
    const col = PICK_COL[g];
    SP['cap' + g] = mkSpr(11, 11, (u, v, x, y) => {
      const gx = x - 4,
        gy = y - 3;
      if (gx >= 0 && gx < 3 && gy >= 0 && gy < 5 && GLYPH[g][gy][gx] == '1') return { h: 4, c: col };
      return Pt(box(u, v, 0.95, 0.95, 4), RAMP.steel);
    });
  }
  SP.merchant = mkSpr(40, 44, (u, v) => {
    for (const [ex, ey] of [
      [-0.2, -0.22],
      [0.18, -0.26],
      [0, -0.06]
    ])
      if (Math.hypot(u - ex, v - ey) < 0.07) return { h: 9, c: '#c6ff5e' };
    if (ell(u, v, 0, -0.15, 0.38, 0.32, 1)) return { h: 0.5, m: RAMP.purple, t: -6 };
    return Un(
      Pt(ell(u, v, 0, -0.2, 0.62, 0.62, 12), RAMP.purple),
      Pt(ell(u, v, 0, 0.75, 0.98, 0.55, 10), RAMP.purple, { t: Math.abs(u) < 0.06 ? -1 : 0 }),
      Pt(ell(u, v, 0.55, 0.45, 0.18, 0.18, 13), RAMP.hazard)
    );
  });
  SP.planet = mkSpr(
    150,
    150,
    (u, v) => {
      const q = ell(u, v, 0, 0, 1, 1, 70);
      if (!q) return null;
      const n = vnoise(u * 5 + 9, v * 5 + 3) + vnoise(u * 11, v * 11) * 0.5;
      return Pt(q, n > 0.95 ? RAMP.chitin : RAMP.flesh, {
        t: -1.5 + (n > 1.1 ? 1 : 0) + (Math.abs(Math.sin(n * 9)) < 0.15 ? -1 : 0)
      });
    },
    null
  );
  /* --- Intro: Kapsel auf dem Klick-Bildschirm, Brot mit Controller und Logo im Entwickler-Intro --- */
  // Bio-Kapsel in einer Metallhalterung, mit leuchtendem Spalt (Dark-SciFi-Gegenstück zum Lagerfeuer)
  SP.introPod = mkSpr(60, 64, (u, v) => {
    // Leuchtender Spalt in der Mitte, oben und unten schmaler
    if (Math.abs(u) < 0.07 * (1 - v * v) + 0.01 && Math.abs(v + 0.08) < 0.52) return { h: 20, c: '#c6ff5e' };
    const egg = ell(u, v, 0, -0.08, 0.6, 0.86, 18),
      // Adern: schmale Bänder entlang eines Rauschmusters
      vein = Math.abs(Math.sin(u * 7 + vnoise(u * 4 + 3, v * 4) * 4)) < 0.16,
      arms = [-1, 1].map(s =>
        Pt(box(u - s * 0.66, v - 0.3, 0.16, 0.52, 13), RAMP.metal, { t: v > 0.6 ? -1 : 0 })
      ),
      base = Pt(box(u, v - 0.86, 0.9, 0.14, 9), RAMP.steel);
    return Un(Pt(egg, vein ? RAMP.flesh : RAMP.chitin, { t: vein ? 1 : 0 }), ...arms, base);
  });
  // Brotlaib mit drei eingeschnittenen, warm glühenden Kerben
  SP.bread = mkSpr(96, 48, (u, v) => {
    // Laib: breite Kuppel, oben etwas unruhig wie eine echte Kruste
    const top = vnoise(u * 6 + 11, 2) * 0.12,
      loaf = ell(u, v, 0, 0.08 - top, 0.97, 0.86, 16);
    if (!loaf) return null;
    // Kerben: schräg gestellte schmale Rechtecke bei drei Positionen
    for (const cx of [-0.45, 0, 0.45]) {
      const [a, b] = rot(u - cx, v + 0.2, -0.55);
      if (Math.abs(a) < 0.2 && Math.abs(b) < 0.06 + 0.03 * (1 - Math.abs(a) / 0.2))
        return Pt(loaf * 0.75, RAMP.fire, { t: 1 });
    }
    // Mehlige Sprenkel und dunkle Poren
    const n = hash(Math.round((u + 1) * 48), Math.round((v + 1) * 24));
    return Pt(loaf, RAMP.crust, { t: n > 0.93 ? 1 : n < 0.07 ? -1 : 0 });
  });
  // Controller im Stil alter Konsolen, Metallgehäuse mit farbigen Knöpfen
  SP.pad = mkSpr(64, 22, (u, v) => {
    // Steuerkreuz links
    if (
      (Math.abs(u + 0.62) < 0.05 && Math.abs(v) < 0.42) ||
      (Math.abs(u + 0.62) < 0.15 && Math.abs(v) < 0.13)
    )
      return { h: 4, m: RAMP.steel, t: -3 };
    // Vier Knöpfe rechts in Spielfarben
    const btn = [
      [0.48, 0, '#ff5a4a'],
      [0.62, -0.38, '#ffd25e'],
      [0.62, 0.38, '#38e8ff'],
      [0.76, 0, '#c6ff5e']
    ];
    for (const [bx, by, c] of btn) if (Math.hypot((u - bx) * 3.2, v - by) < 0.25) return { h: 6, c };
    // Kleine Start/Select-Tasten in der Mitte
    if (Math.abs(v - 0.15) < 0.12 && Math.abs(Math.abs(u) - 0.1) < 0.06) return { h: 4, c: '#ffb02e' };
    return Un(
      Pt(ell(u, v, -0.62, 0, 0.38, 1, 6), RAMP.metal),
      Pt(ell(u, v, 0.62, 0, 0.38, 1, 6), RAMP.metal),
      Pt(box(u, v, 0.66, 0.72, 5), RAMP.metal)
    );
  });
  // Entwickler-Logo: spitze Klammern mit leuchtendem Kreuz, Cyan nach Violett
  SP.glowish = mkSpr(
    30,
    18,
    (u, v) => {
      const x = (u + 1) * 15,
        y = (v + 1) * 9,
        dy = Math.abs(y - 9);
      // linke Klammer <, rechte Klammer >
      if (Math.abs(x - (3 + dy * 0.7)) < 1.3 && dy < 7) return { h: 3, c: dy < 3 ? '#38e8ff' : '#7f6bff' };
      if (Math.abs(x - (27 - dy * 0.7)) < 1.3 && dy < 7) return { h: 3, c: dy < 3 ? '#38e8ff' : '#7f6bff' };
      // Kreuz in der Mitte mit hellem Kern
      if ((Math.abs(x - 15) < 1 && dy < 5) || (Math.abs(y - 9) < 1 && Math.abs(x - 15) < 5))
        return { h: 3, c: Math.abs(x - 15) < 2 && dy < 2 ? '#ffffff' : '#9cf0ff' };
      return null;
    },
    null
  );
  // Explosion: 7 Frames, ein Feuerring wächst und verglüht (24x24 Spielpixel, fein erzeugt)
  SP.expl = Array.from({ length: 7 }, (_, f) => {
    const N = 24 * PXS,
      c = document.createElement('canvas');
    c.width = c.height = N;
    c._res = PXS;
    const g = c.getContext('2d'),
      id = g.createImageData(N, N),
      d = id.data,
      p = (f + 1) / 7;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = ((x + 0.5) / N) * 2 - 1,
          v = ((y + 0.5) / N) * 2 - 1,
          r = Math.hypot(u, v),
          n = hash(x + f * 31 * PXS, y);
        let I =
          (1 - Math.abs(r - p * 0.85) / (0.25 + p * 0.25)) * (1.15 - p * 0.7) +
          (p < 0.3 ? (1 - r / 0.5) * 0.8 : 0);
        I += (n - 0.5) * 0.35;
        if (I < 0.15) continue;
        const k = clamp(Math.round(I * 5 + BAY[(y & 3) * 4 + (x & 3)]), 0, 5),
          col = RGB.fire[k],
          o = (y * N + x) * 4;
        d[o] = col[0];
        d[o + 1] = col[1];
        d[o + 2] = col[2];
        d[o + 3] = 255;
      }
    g.putImageData(id, 0, 0);
    return c;
  });
}
buildSprites();
/** Gegnerische Schüsse je Farbe (zwischengespeichert). */
const EBUL = {};
function ebul(c) {
  if (!EBUL[c])
    EBUL[c] = [0, 1].map(f =>
      mkSpr(
        5,
        5,
        (u, v) => {
          const r = Math.hypot(u, v);
          return r < 1 ? { h: 2, c: r < (f ? 0.6 : 0.4) ? '#ffffff' : c } : null;
        },
        null
      )
    );
  return EBUL[c];
}
