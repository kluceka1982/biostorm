/* Biostorm · Bildhauer-Werkzeug (Pixel-Remaster): formt Gegner und Bosse als räumliche Körper und rastert sie
   zu Pixel-Sprites. Läuft nur beim Erzeugen der PNGs (node tools/sculpt.mjs), nie im Spiel.

   Prinzip (Vorbild: die neuen Bosse in Baalbarian): Jede Figur ist eine Abstandsfunktion, zusammengesetzt aus
   Kugeln, Kapseln und Häuten, die weich ineinander übergehen. Je Pixel tastet ein Strahl die Form ab. Daraus
   entstehen echte Schlagschatten, dunkle Falten (Umgebungsverdeckung), Glanz auf nassen Stellen und ein kühles
   Gegenlicht. Zum Schluss wird jedes Pixel auf eine kleine Farbrampe je Material gerundet, dazu Konturen:
   außen fast schwarz, innen dunkel, wo ein Teil deutlich vor dem nächsten liegt.

   Raum: x nach rechts, y nach unten, z zum Betrachter, Einheit = Spielpixel, Ursprung = Bildmitte.
   Licht von oben links wie überall im Spiel. Die Pixeldichte (Pixel je Spielpixel) ist frei wählbar. */
import zlib from 'zlib';
import fs from 'fs';

/* ---------- Rechnen ---------- */
export const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, k) => a + (b - a) * k;
const norm = v => {
  const l = len(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** Fester Zufallswert 0..1 je Gitterpunkt. */
export const hash = (x, y) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Weiches Rauschen 0..1. */
export const noise = (x, y) => {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    s = t => t * t * (3 - 2 * t),
    u = s(x - xi),
    v = s(y - yi);
  return mix(mix(hash(xi, yi), hash(xi + 1, yi), u), mix(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
};

/** Fleckenmuster 0..1 ohne sichtbares Gitter: zwei Lagen Rauschen, die Stellen vorher verwirbelt. */
export const blot = (x, y) => {
  const a = x + (noise(x * 1.7 + 31, y * 1.7) - 0.5) * 1.5,
    b = y + (noise(x * 1.7, y * 1.7 + 57) - 0.5) * 1.5;
  return noise(a * 0.8 + b * 0.6, b * 0.8 - a * 0.6) * 0.65 + noise(a * 2.3 + 9, b * 2.3 + 4) * 0.35;
};

/* ---------- Formen (liefern den Abstand zur Oberfläche, innen negativ) ---------- */
/** Ellipsoid um (cx, cy, cz) mit den Radien rx, ry, rz. */
export const ball = (x, y, z, cx, cy, cz, rx, ry = rx, rz = rx) => {
  const a = x - cx,
    b = y - cy,
    c = z - cz,
    k0 = len(a / rx, b / ry, c / rz),
    k1 = len(a / rx / rx, b / ry / ry, c / rz / rz);
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
};
/** Lage auf der zuletzt gemessenen Kapsel oder Kette (0 = Anfang, 1 = Ende). */
export let along = 0;
/** Kapsel zwischen A und B, je [x, y, z, Halbmesser]. */
export const cap = (x, y, z, A, B) => {
  const dx = B[0] - A[0],
    dy = B[1] - A[1],
    dz = B[2] - A[2],
    ax = x - A[0],
    ay = y - A[1],
    az = z - A[2],
    q = clamp((ax * dx + ay * dy + az * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
  along = q;
  return len(ax - dx * q, ay - dy * q, az - dz * q) - A[3] - (B[3] - A[3]) * q;
};
/** Weiche Vereinigung: k = Breite des Übergangs. */
export const join = (a, b, k) => {
  const m = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - m * m * k * 0.25;
};
/** Schneidet b weich aus a heraus. */
export const carve = (a, b, k) => -join(-a, b, k);
/** Kette aus Kapseln durch die Punkte P; `along` läuft danach über die ganze Kette. */
export const chain = (x, y, z, P, k = 1) => {
  let d = 1e3,
    best = 1e3,
    at = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const v = cap(x, y, z, P[i], P[i + 1]);
    if (v < best) {
      best = v;
      at = (i + along) / (P.length - 1);
    }
    d = i ? join(d, v, k) : v;
  }
  along = at;
  return d;
};
/** Bogen durch A, B (Stützpunkt) und C mit n Gliedern; Halbmesser läuft von r0 nach r1 (pow > 1: lange dick). */
export const arc = (A, B, C, r0, r1, n = 6, pow = 1) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const q = i / n,
      w = 1 - q;
    return [0, 1, 2].map(a => A[a] * w * w + 2 * B[a] * w * q + C[a] * q * q).concat(r0 + (r1 - r0) * q ** pow);
  });
/** Hüllkugel einer Kette [x, y, z, r]: spart Rechnung, solange der Strahl weit weg ist. */
export const bound = P => {
  const c = [0, 1, 2].map(a => P.reduce((s, p) => s + p[a], 0) / P.length);
  return [...c, Math.max(...P.map(p => len(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + p[3]))];
};

/* ---------- Material des nächstgelegenen Teils ---------- */
let D = 0,
  M = '',
  T = 0;
/** Neues Teil anmelden: Abstand d, Material m, Aufhellung t. Das nächste Teil gewinnt. */
export const put = (d, m, t = 0) => {
  if (d < D) {
    D = d;
    M = m;
    T = t;
  }
};
/** Bisher kleinster Abstand (zum Überspringen ferner Teile). */
export const near = () => D;
/** Lohnt es sich, ein Teil mit Hüllkugel b genauer zu messen? */
export const close = (x, y, z, b) => len(x - b[0], y - b[1], z - b[2]) - b[3] < D;

/* ---------- Rastern ---------- */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const KEY = norm([-0.5, -0.62, 0.62]), // Hauptlicht oben links
  FILL = norm([0.3, 0.5, 0.75]), // schwaches Licht von vorn unten
  RIM = norm([0.72, 0.55, -0.12]), // kühles Gegenlicht unten rechts
  HALF = norm([KEY[0], KEY[1], KEY[2] + 1]);

/**
 * Rastert eine Figur. o = {
 *   w, h        Größe in Spielpixeln        res   Pixel je Spielpixel
 *   near, far   Tiefenbereich (z)           mats  Materialien, siehe unten
 *   scene(x, y, z)   meldet alle Teile mit put()
 *   paint(x, y, z, m, k, n)   optional: feste Farbe '#rrggbb', neues Material oder null
 *   gap         Tiefensprung für die Innenlinie }
 * Material: { ramp: [dunkel … hell], gain, base, spec (Glanz), sharp (Schärfe), rim: [kühle Farben], lit (leuchtet selbst) }
 * Ergebnis: { w, h, data } in echten Pixeln (RGBA).
 */
export function render(o) {
  const S = o.res,
    W = o.w * S,
    H = o.h * S,
    n = W * H,
    depth = new Float32Array(n).fill(-1e3),
    out = new Uint8ClampedArray(n * 4),
    shade = new Array(n).fill(null), // [Material, Stufe] für die Innenlinien
    gap = o.gap || 3,
    e = 0.35 / S + 0.1;
  const pal = {};
  for (const k in o.mats) pal[k] = { gain: 1, base: 0, spec: 0, sharp: 24, ...o.mats[k], c: o.mats[k].ramp.map(rgb), rc: (o.mats[k].rim || []).map(rgb) };
  const dist = (x, y, z) => {
    D = 1e3;
    T = 0;
    o.scene(x, y, z);
    return D;
  };
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const x = (c + 0.5) / S - o.w / 2,
        y = (r + 0.5) / S - o.h / 2;
      let z = o.near,
        hit = false;
      for (let i = 0; i < 160 && z > o.far; i++) {
        const d = dist(x, y, z);
        if (d < 0.06) {
          hit = true;
          break;
        }
        z -= Math.max(0.06, d * 0.8);
      }
      if (!hit) continue;
      let m = M,
        tone = T;
      const i = r * W + c;
      depth[i] = z;
      const N = norm([
          dist(x + e, y, z) - dist(x - e, y, z),
          dist(x, y + e, z) - dist(x, y - e, z),
          dist(x, y, z + e) - dist(x, y, z - e)
        ]),
        dot = v => Math.max(0, N[0] * v[0] + N[1] * v[1] + N[2] * v[2]),
        go = (v, q) => dist(x + v[0] * q, y + v[1] * q, z + v[2] * q);
      // Falten und Winkel: wie viel Luft ist über dem Punkt?
      const ao = clamp(0.1 + (go(N, 1) + go(N, 3.5) / 3.5 + go(N, 8) / 8) * 0.34, 0, 1),
        kl = dot(KEY);
      // Schlagschatten in Richtung des Hauptlichts, weich am Rand
      let sh = 1;
      if (kl > 0)
        for (let q = 0.8, j = 0; j < 14 && q < 36; j++) {
          const h = go(KEY, q);
          sh = Math.min(sh, Math.max(0, (h * 7) / q));
          if (sh < 0.03) break;
          q += Math.max(0.8, h);
        }
      const light = (0.07 + kl * (0.2 + 0.8 * sh) * 0.84 + dot(FILL) * 0.2) * (0.3 + 0.7 * ao),
        spec = dot(HALF),
        rim = dot(RIM) * (0.35 + 0.65 * ao) * (1 - kl * sh);
      let k = light,
        P = pal[m],
        col = null;
      if (o.paint) {
        const q = o.paint(x, y, z, m, light, N);
        if (q) {
          if (q[0] == '#') col = rgb(q);
          else if (Array.isArray(q)) {
            P = pal[(m = q[0])];
            tone += q[1];
          } else P = pal[(m = q)];
        }
      }
      if (!col) {
        k = P.lit ? P.lit + tone + kl * 0.2 : k * P.gain + P.base + tone * (0.3 + k) + spec ** P.sharp * sh * P.spec;
        const th = (BAYER[(r & 3) * 4 + (c & 3)] + 0.5) / 16 - 0.5,
          pick = (a, v) => a[clamp(Math.floor(clamp(v, 0, 0.999) * a.length + th * 0.7), 0, a.length - 1)];
        // Gegenlicht: auf der Schattenseite kippt die Farbe ins Kühle
        if (P.rc.length && rim > 0.42 && k < 0.5) col = pick(P.rc, (rim - 0.42) * 2.2);
        else col = pick(P.c, k);
      }
      shade[i] = P;
      out.set([...col, 255], i * 4);
    }
  // Konturen: außen dunkel (getönt), innen eine Linie, wo ein Teil deutlich vor dem nächsten liegt
  const oc = rgb(o.outline || '#06060a');
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const i = r * W + c,
        nb = [];
      if (c) nb.push(i - 1);
      if (c < W - 1) nb.push(i + 1);
      if (r) nb.push(i - W);
      if (r < H - 1) nb.push(i + W);
      if (!shade[i]) {
        if (nb.some(q => shade[q])) out.set([...oc, 255], i * 4);
      } else if (!shade[i].lit && nb.some(q => shade[q] && depth[q] - depth[i] > gap)) {
        const a = shade[i].c[0];
        for (let j = 0; j < 3; j++) out[i * 4 + j] = Math.round(mix(out[i * 4 + j], a[j], 0.75));
      }
    }
  return { w: W, h: H, data: out };
}

/** Legt gleich große Bilder nebeneinander (Animations- und Drehstufen). */
export function strip(list) {
  if (list.length == 1) return list[0];
  const { w, h } = list[0],
    data = new Uint8ClampedArray(w * list.length * h * 4);
  list.forEach((im, k) => {
    for (let y = 0; y < h; y++) data.set(im.data.subarray(y * w * 4, (y + 1) * w * 4), (y * w * list.length + k * w) * 4);
  });
  return { w: w * list.length, h, data };
}

/* ---------- PNG schreiben ---------- */
const CRC = Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = b => {
  let c = 0xffffffff;
  for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
/** Schreibt ein Bild { w, h, data } als PNG-Datei. */
export function savePng(file, im) {
  const raw = Buffer.alloc((im.w * 4 + 1) * im.h);
  for (let y = 0; y < im.h; y++) Buffer.from(im.data.buffer, y * im.w * 4, im.w * 4).copy(raw, y * (im.w * 4 + 1) + 1);
  const chunk = (t, d) => {
    const b = Buffer.concat([Buffer.from(t), d]),
      l = Buffer.alloc(4),
      e = Buffer.alloc(4);
    l.writeUInt32BE(d.length);
    e.writeUInt32BE(crc(b));
    return Buffer.concat([l, b, e]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(im.w, 0);
  head.writeUInt32BE(im.h, 4);
  head.set([8, 6, 0, 0, 0], 8);
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', head),
      chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
      chunk('IEND', Buffer.alloc(0))
    ])
  );
}
