/* Biostorm · Pixel-Remaster Brutnest, Teil 2: die übrigen Grundgegner und die Brutmutter (Technik: core.mjs).
   Bildgrößen, Augen, Furunkel und Eiterfenster liegen wie bei den alten Sprites, weil das Spiel dort Bewegtes
   darüberzeichnet (nestFx, nestBarnEye, js/matron.js). Einheit = Spielpixel, y nach unten, z zum Betrachter. */
import { ball, cap, chain, arc, join, carve, put, close, bound, noise, blot, along } from './core.mjs';

const { sin, cos, abs, hypot, atan2, max, PI } = Math;
const TAU = PI * 2;
/** Rauhe Haut: kleiner Höhenversatz aus Rauschen. */
const rough = (x, y, k = 0.9, a = 0.5) => (noise(x * k + 5, y * k + 9) - 0.5) * a;
/** Kugelige Pustel auf der Haut. */
const pimple = (x, y, z, cx, cy, cz, r) => put(ball(x, y, z, cx, cy, cz, r), 'pus', 0.06);

/* ---------- Wurm: Glied (10 × 10) und Kopf (12 × 12) ---------- */
function segScene(x, y, z) {
  put(ball(x, y, z, 0, 0.4, -0.6, 4.2, 4, 3.8) - sin(y * 2.8) * 0.18, blot(x * 0.3, y * 0.3) > 0.6 ? 'bruise' : 'flesh', 0.03);
  // Rückenplatte mit Grat, darunter lugt Fleisch hervor
  put(max(ball(x, y, z, 0, -0.7, 0, 3.7, 3.2, 4), y - 1.2 + abs(x) * 0.25), 'chitin', abs(sin(x * 1.5 + (x < 0 ? -0.4 : 0.4))) > 0.93 ? -0.2 : 0);
  put(cap(x, y, z, [0, -2.6, 3.2, 0.9], [0, 1.2, 4.6, 0.3]) * 0.9, 'horn', -0.02); // Rückendorn
  for (const s of [-1, 1]) put(cap(x, y, z, [s * 2.6, 0, 1.4, 1.1], [s * 4.5, 2.4, 1.6, 0.25]) * 0.9, 'horn', 0);
}
const HEAD_FANGS = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * TAU + 0.31;
  return [[cos(a) * 3.3, 2.1 + sin(a) * 2.5, 3, 0.62], [cos(a) * 1.7, 2.1 + sin(a) * 1.2, 4, 0.15]];
});
function headScene(x, y, z) {
  let d = ball(x, y, z, 0, 0, -0.6, 5.2, 5.2, 4.6) - rough(x, y);
  const lip = Math.sqrt((hypot(x / 1.25, y - 2.1) - 2.7) ** 2 + (z - 3) ** 2) - 0.9;
  d = join(d, lip, 0.8);
  d = carve(d, ball(x, y, z, 0, 2.1, 4.6, 3, 2.3, 4), 0.5);
  const throat = hypot(x / 1.3, y - 2.1) < 2.2;
  put(d * 0.85, throat ? 'maw' : lip < d + 0.5 ? 'wet' : 'flesh', throat ? 0.1 : 0);
  // Stirnplatte in zwei Hälften
  if (y < 0) put(max(ball(x, y, z, 0, -1.4, 0, 5.1, 4, 4.4), 0.35 - abs(x), y + 0.5), 'chitin', 0.04);
  for (const [ex, ey, r] of [[-2.3, -1.7, 1.05], [2.3, -1.7, 1.05], [0, -3.3, 0.85]]) put(ball(x, y, z, ex, ey, 3.7, r), 'glare', 0.1);
  for (const f of HEAD_FANGS) put(cap(x, y, z, f[0], f[1]) * 0.9, 'horn', 0.05);
}
/** Glutroter Schlund und Pupillen des Wurmkopfs. */
const headPaint = (x, y, z, m) => {
  if (m == 'maw' && hypot(x / 1.3, y - 2.1) < 1.1) return '#8a1018';
  if (m == 'glare' && ((abs(abs(x) - 2.3) < 0.26 && y > -2.4) || (abs(x) < 0.26 && y < -2.8))) return '#120408';
  return null;
};

/* ---------- Spore (12 × 12): Stachelsack mit durchscheinendem Kern ---------- */
const SPORE_SPIKES = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * TAU + 0.2,
    l = i % 2 ? 5.7 : 5;
  return [[cos(a) * 2.6, sin(a) * 2.6, 0.6, 0.95], [cos(a) * l, sin(a) * l, 1.4, 0.15]];
});
function sporeScene(x, y, z) {
  const a = atan2(y, x);
  put(ball(x, y, z, 0, 0, 0, 3.7) - sin(a * 5 + 1) * 0.35 - rough(x, y), blot(x * 0.35, y * 0.35) > 0.62 ? 'pus' : 'chitin', 0);
  put(ball(x, y, z, 0, 0, 2.6, 1.9), 'goo', 0.25);
  // Wulst um den Kern
  put(Math.sqrt((hypot(x, y) - 1.9) ** 2 + (z - 3) ** 2) - 0.55, 'wet', 0);
  for (const p of SPORE_SPIKES) {
    const d = cap(x, y, z, p[0], p[1]);
    put(d * 0.9, along > 0.72 ? 'blood' : 'horn', 0.03);
  }
}

/* ---------- Qualle (18 × 14): durchscheinende Glocke, darin ein Eiterorgan ---------- */
function jellyScene(x, y, z) {
  const a = atan2(y - 2.4, x),
    rib = sin(a * 9);
  // Glocke mit Längsrippen, unten offen und gewellt
  const hem = 1.8 + sin(x * 2.1) * 0.7 + sin(x * 0.9 + 1) * 0.4;
  let d = ball(x, y, z, 0, 2.6, -1, 8.4, 9, 6.6) - rib * 0.16;
  d = max(d, y - hem);
  put(d * 0.85, 'jelly', rib * 0.08);
  // Saumwulst
  const rim = Math.sqrt((y - hem + 0.3) ** 2 + (z - Math.sqrt(max(0, 1 - (x / 8.4) ** 2)) * 5.6) ** 2) - 0.7;
  if (abs(x) < 8.2) put(rim * 0.8, 'jelly', 0.18);
}
const jellyPaint = (x, y) => {
  // Eiterorgan mit gekrümmten Larven, scheint durch die Haut
  const q = hypot(x / 3.4, (y + 0.4) / 2.4);
  if (q < 1) {
    for (const [lx, ly] of [[-1.5, -0.6], [1.4, 0.4]]) {
      const r = hypot(x - lx, y - ly);
      if (abs(r - 0.75) < 0.32 && y - ly > -0.4) return '#3a1c10';
    }
    return ['pus', q > 0.78 ? -0.3 : -0.04];
  }
  if (q < 1.22) return ['jelly', -0.3];
  return null;
};

/* ---------- Pfeil (12 × 12, 16 Drehstufen): knöcherner Jäger mit Hautflügeln, Kopf bei +x ---------- */
const dartScene = k => {
  const a = (k / 16) * TAU,
    c = cos(a),
    s = sin(a);
  return (X, Y, z) => {
    const x = X * c + Y * s,
      y = -X * s + Y * c, // in die Lage der Figur drehen
      ay = abs(y);
    // Leib aus Ringen, hinten ein Stachel
    const ring = sin(x * 3.4);
    put(chain(x, y, z, [[-3, 0, 0.4, 0.9], [-0.8, 0, 1, 1.7], [2, 0, 1.2, 1.9]], 0.6) - ring * 0.25, ring > -0.2 ? 'horn' : 'wet', ring * 0.08);
    put(cap(x, y, z, [-2.6, 0, 0.4, 0.7], [-5.6, 0, 0.6, 0.12]), 'blood', 0);
    put(ball(x, y, z, 3.1, 0, 1.4, 1.9, 1.7, 1.7), 'chitin', 0.06);
    put(ball(x, y, z, 3.5, 0, 2.7, 0.9), 'blaze', 0.1);
    put(chain(x, ay, z, [[3.4, 1.3, 1, 0.6], [5, 1.7, 1, 0.45], [5.7, 0.7, 1, 0.12]], 0.3), 'horn', 0.05); // Kieferzangen
    // Flügel: nach hinten gelegte, zerfranste Haut mit Adern, vorn ein Fingerknochen
    put(chain(x, ay, z, [[1, 1.2, 0.8, 0.55], [-0.6, 4, 1.2, 0.4], [-3.4, 5.4, 0.8, 0.12]], 0.4), 'horn', -0.08);
    const lead = 0.8 - max(0, ay - 1.2) * 0.62 - max(0, ay - 4) * 1.1,
      back = -3.2 - sin(ay * 2.6) * 0.7;
    put(max(abs(z - 0.4) - 0.35, x - lead, back - x, ay - 5.2) * 0.7, 'wet', -0.16 + sin(atan2(ay, x - 2) * 16) * 0.12);
  };
};

/* ---------- Wandauge (12 × 12): Fleischwarze an der Wand, das Auge zeichnet das Spiel ---------- */
function barnScene(x, y, z) {
  const de = hypot(x - 2, y);
  let d = ball(x, y, z, -6, 0, -1, 10.6, 5.5, 5.6) - rough(x, y, 0.8, 0.7);
  const fold = Math.sqrt((de - 3) ** 2 + (z - 3.2) ** 2) - 1 - sin(atan2(y, x - 2) * 9) * 0.22;
  d = join(d, fold, 0.9);
  d = carve(d, ball(x, y, z, 2, 0, 4.8, 2.6, 2.6, 4), 0.5);
  put(d * 0.85, de < 2.3 ? 'maw' : fold < d + 0.5 ? 'wet' : blot(x * 0.3 + 2, y * 0.3) > 0.58 ? 'bruise' : 'flesh', 0);
  pimple(x, y, z, -2.4, -3.3, 3, 1.1);
  pimple(x, y, z, -3.4, 2.9, 3.2, 0.9);
  // Knochendornen um die Höhle
  for (const s of [-1, 1]) put(cap(x, y, z, [0.2, s * 3.6, 2.2, 0.9], [3.4, s * 5.4, 2.6, 0.15]) * 0.9, 'horn', 0);
}

/* ---------- Spalter (22 × 22): praller Sack mit sechs glühenden Furunkeln ---------- */
const BOILS = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * TAU + 0.4;
  return [cos(a) * 6.05, sin(a) * 6.05];
});
function splitScene(x, y, z) {
  const r = hypot(x, y),
    a = atan2(y, x);
  let d = ball(x, y, z, 0, 0, 0, 9.4, 9.4, 8) - rough(x, y, 0.5, 1.1) - rough(x, y, 1.2, 0.35);
  let mat = blot(x * 0.17 + 7, y * 0.17) > 0.58 ? 'bruise' : 'flesh',
    tone = 0;
  // Platznähte laufen von der Mitte zwischen den Furunkeln nach außen, darin steht Eiter
  const seam = abs((((a - 0.4 - PI / 6 + sin(r * 0.9) * 0.16) / (PI / 3)) % 1 + 1.5) % 1 - 0.5) * r * (PI / 3);
  if (z > 0 && r > 1.6 && r < 8.6 && seam < 0.95) {
    d += 0.7 - seam * 0.5;
    mat = seam < 0.4 ? 'pus' : 'wet';
    tone = seam < 0.4 ? -0.2 : 0;
  }
  for (const [bx, by] of BOILS) {
    const zz = 5.6,
      rim = ball(x, y, z, bx, by, zz - 0.8, 2.5, 2.5, 1.9);
    if (rim < d) ((mat = 'wet'), (tone = 0.03));
    d = join(d, rim, 1);
    put(ball(x, y, z, bx, by, zz + 0.3, 1.5), 'blaze', 0.25 - hypot(x - bx + 0.4, y - by + 0.4) * 0.16);
  }
  // Nabel in der Mitte
  const nav = Math.sqrt((r - 1.7) ** 2 + (z - 7.6) ** 2) - 0.8 - sin(a * 7) * 0.2;
  if (nav < d) ((mat = 'wet'), (tone = 0.05));
  put(join(d, nav, 0.8) * 0.8, mat, tone);
  if (r < 1.1) put(ball(x, y, z, 0, 0, 7.4, 1.2, 1.2, 0.6), 'maw', 0);
}

/* ---------- Maden: Junglarve (8 × 8) und Larve (7 × 7) ---------- */
const grub = (k, core) => (x, y, z) => {
  const X = x / k,
    Y = y / k,
    Z = z / k,
    bend = sin(Y * 0.8) * 0.35;
  put((ball(X - bend, Y, Z, 0, -0.5, 0, 2.6, 3, 2.4) - sin(Y * 3.4) * 0.22) * k * 0.85, 'belly', -0.16 + sin(Y * 3.4) * 0.1);
  put(ball(X - bend, Y, Z, 0, 2.3, 0.6, 1.7, 1.25, 1.6) * k, 'chitin', 0.05);
  for (const s of [-1, 1]) put(cap(X - bend, Y, Z, [s * 1, 2.8, 1, 0.45], [s * 0.45, 3.8, 1.2, 0.15]) * k, 'horn', 0.05);
  if (core) put(ball(X - bend, Y, Z, 0, -0.5, 2, 0.9) * k, 'blaze', 0.1);
};

/* ---------- Brutsack (14 × 16): hängt mit einem Stiel links an der Wand ---------- */
function broodScene(x, y, z) {
  put(chain(x, y, z, [[-7.5, -2.4, 0, 1.5], [-5, -2.2, 0.6, 1.1], [-2.6, -3, 1, 1.6]], 0.8), 'wet', -0.04);
  let d = join(ball(x, y, z, 0.2, -1.4, 0, 4.7, 4.8, 4.2), ball(x, y, z, 0.5, 2.9, 0.2, 4.6, 4.2, 4.4), 2) - rough(x, y);
  // Muskelfasern umspannen den Beutel und laufen zum Stiel
  const fib = sin(atan2(y + 2.4, x + 7) * 26);
  let mat = blot(x * 0.25 + 4, y * 0.25 + 1) > 0.6 ? 'bruise' : 'flesh',
    tone = fib * 0.07;
  d -= fib * 0.14;
  const win = hypot((x - 0.6) / 1.02, y - 2.1) - 0.5; // Rand des Eiterfensters
  const rim = Math.sqrt((win - 3) ** 2 + (z - 3.7) ** 2) - 0.8 - sin(atan2(y - 2.1, x - 0.6) * 9) * 0.2;
  if (rim < d) ((mat = 'wet'), (tone = 0.04));
  put(join(d, rim, 0.8) * 0.85, mat, tone);
  put(ball(x, y, z, 0.6, 2.1, 2.9, 3.4, 3.4, 2.3), 'pus', -0.12);
  pimple(x, y, z, 3.3, -2.9, 2.8, 0.95);
}

/* ---------- Spucker (16 × 14): Kröte aus Chitinwarzen mit prallem Kehlsack ---------- */
const WARTS = [[-3.6, -3.2, 1.2], [2.6, -4, 1], [5.4, -1.8, 0.8], [-5.6, -0.8, 0.8], [-0.6, -4.6, 0.8]];
function spitterScene(x, y, z) {
  for (const s of [-1, 1]) {
    // Stummelbeine mit Krallen
    const d = chain(x, y, z, [[s * 5, 1.6, 0, 1.5], [s * 6.7, 3, 1, 1.1], [s * 6.4, 5.6, 1, 0.3]], 0.6);
    put(d * 0.9, along > 0.78 ? 'horn' : 'chitin', 0);
  }
  put(ball(x, y, z, 0, -0.8, 0, 7, 5.4, 5) - rough(x, y, 0.9, 0.9), blot(x * 0.22 + 1, y * 0.22) > 0.62 ? 'bruise' : 'chitin', 0.02);
  for (const [wx, wy, r] of WARTS) pimple(x, y, z, wx, wy, 5 - (wx * wx) / 14 - (wy * wy) / 11, r);
  // Kehlsack, darüber der breite Mundwulst
  put(ball(x, y, z, 0, 3, 2.8, 4.1, 2.7, 3) - sin(x * 2.6) * 0.1, 'pus', -0.02);
  put(chain(x, y, z, arc([-4.6, 1.4, 3.4], [0, 0.2, 7], [4.6, 1.4, 3.4], 0.75, 0.75, 6), 0.6), 'wet', 0.02);
  for (const s of [-1, 1]) {
    put(ball(x, y, z, s * 4, -0.7, 3.4, 1.7, 1.5, 1.4), 'chitin', 0.08);
    put(ball(x, y, z, s * 4, -0.4, 4.3, 1.2), 'glare', 0.1);
  }
}
const spitterPaint = (x, y, z, m) => (m == 'glare' && abs(y + 0.4) < 0.27 ? '#120408' : null);

/* ================= Brutmutter (60 × 54), Maul zu / offen ================= */
const M_LEGS = [];
for (const s of [-1, 1])
  for (let i = 0; i < 4; i++) {
    const y0 = -11 + i * 6.6,
      hip = [s * 15, y0 + 2, -4],
      knee = [s * (26 + (i % 2)), y0 - 5 + i * 0.8, 5],
      foot = [s * 29, y0 + 7 + i * 1.4, 1],
      up = [[...hip, 1.7], [...knee, 1.25]],
      low = arc(knee, [s * 29.2, y0 + i, 4], foot, 1.2, 0.25, 5);
    M_LEGS.push({ up, low, s, b: bound([...up, ...low]) });
  }
const M_HORNS = [-2, -1, 0, 1, 2].map(i => {
  const p = arc([i * 5.6, -15 + abs(i) * 1.2, 4], [i * 8, -21 + abs(i), 9], [i * 9.2 + (i ? 0 : 1), -26.2 + abs(i) * 2, 4], 2.4, 0.2, 6, 0.9);
  return { p, b: bound(p) };
});
/** Fühlfäden unter dem Maul, Spitzen glühen rot. */
const M_FEEL = [-12, -5.2, 5.2, 12].map((fx, i) => {
  const p = Array.from({ length: 7 }, (_, j) => [fx + sin(j * 1.1 + i * 2) * 1.5, 13 + j * 2.15, 2 - j * 0.2, 1.5 - j * 0.2]);
  return { p, b: bound(p) };
});
const M_EYES = [[-11.5, 1.2, 2.3], [-7, 4, 1.5], [10.5, 0.6, 2.5], [6.4, 4.2, 1.4], [14, 4.2, 1.4], [-14.6, 4.4, 1.2]];
const MX = 0,
  MY = 9.6; // Maulmitte
const M_FANGS = open =>
  Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * TAU + 0.196,
      k = open ? 0.62 : 0.3;
    return [[MX + cos(a) * 9, MY + sin(a) * 5.6, 11.6, 1.25], [MX + cos(a) * 9 * k * 1.25, MY + sin(a) * 5.6 * k, 13.4, 0.2]];
  });
/** Höhe der Leiboberfläche an (x, y), für Augen und Pusteln. */
const mz = (x, y) => Math.sqrt(max(0, 1 - (x / 21) ** 2 - ((y - 1) / 17) ** 2)) * 13.5;
const motherMini = open => {
  const fangs = M_FANGS(open);
  return (x, y, z) => {
    for (const L of M_LEGS)
      if (close(x, y, z, L.b)) {
        const d = cap(x, y, z, L.up[0], L.up[1]),
          t = along;
        put((d - max(0, sin(t * 19)) * 0.28) * 0.85, 'chitin', 0.1 + sin(t * 19) * 0.1);
        const e = chain(x, y, z, L.low, 0.6);
        put(e * 0.9, along > 0.6 ? 'blood' : 'chitin', along > 0.6 ? 0.05 : 0.08 + sin(along * 24) * 0.08);
        const k = L.up[1];
        put(cap(x, y, z, [k[0], k[1], k[2], 1], [k[0] + L.s * 1, k[1] - 2, k[2], 0.2]) * 0.9, 'horn', -0.04); // Kniedorn
      }
    for (const h of M_HORNS)
      if (close(x, y, z, h.b)) {
        const d = chain(x, y, z, h.p, 1),
          t = along;
        put((d - sin(t * 34) * 0.2 * (1 - t)) * 0.85, 'horn', sin(t * 34) * 0.1 - 0.12 + t * 0.2);
      }
    for (const f of M_FEEL)
      if (close(x, y, z, f.b)) {
        const d = chain(x, y, z, f.p, 0.6);
        put(d * 0.9, along > 0.84 ? 'blaze' : 'wet', sin(along * 40) * 0.08);
      }
    // Leib: Fleisch mit Fettwülsten, dazu der Lippenring ums Maul
    let d = ball(x, y, z, 0, 1, -2, 20.5, 16.5, 15.5);
    if (d > 9) return put(d - 7, 'flesh');
    for (const s of [-1, 1]) d = join(d, ball(x, y, z, s * 14, 8, 1, 7.5, 6.5, 8), 3);
    let mat = blot(x * 0.1 + 3, y * 0.1 + 8) > 0.58 ? 'bruise' : 'flesh',
      tone = 0;
    d -= rough(x, y, 0.45, 1.3) + rough(x, y, 1, 0.5);
    const vn = abs(noise(x * 0.2 + 20, y * 0.2 + 7) - 0.5);
    if (vn < 0.04) {
      d -= (0.04 - vn) * 16;
      mat = 'wet';
      tone = -0.1;
    }
    const ex = (x - MX) / 9,
      ey = (y - MY) / 5.6,
      er = hypot(ex, ey),
      fold = sin(atan2(ey, ex) * 18),
      lip = Math.sqrt(((er - 1.08) * 7.5) ** 2 + (z - 10.6) ** 2) - 2 - fold * 0.35;
    if (lip < d + 0.5) {
      mat = 'wet';
      tone = fold * 0.1;
    }
    d = join(d, lip, 1.2);
    d = carve(d, ball(x, y, z, MX, MY, 13, open ? 8 : 7, open ? 5 : 3.6, open ? 10 : 7), 0.8);
    if (er < 0.9) mat = 'maw';
    // Augen in Lidwülsten
    for (const [cx, cy, r] of M_EYES) {
      const cz = mz(cx, cy),
        lid = ball(x, y, z, cx, cy, cz - 0.4, r + 1, r + 0.8, r + 0.4);
      if (lid < d) {
        mat = 'wet';
        tone = -0.06;
      }
      d = join(d, lid, 0.8);
      put(ball(x, y, z, cx, cy, cz + 0.9, r), 'blaze', 0.32 - hypot(x - cx + r * 0.25, y - cy + r * 0.25) * (0.42 / r));
    }
    put(d * 0.75, mat, tone);
    // Panzerkranz: sieben überlappende Platten fächern sich vom Rücken nach oben und außen
    if (y < 4)
      for (let i = 0; i < 7; i++) {
        const a = -PI / 2 + (i - 3) * 0.44,
          c = cos(a),
          s = sin(a),
          u = x * c + (y + 1) * s, // entlang der Platte nach außen
          v = -x * s + (y + 1) * c, // quer dazu
          w = 1.2 + max(0, u) * 0.24, // zum Rand hin breiter
          lift = 1.2 + (i % 2) * 0.9,
          shell = ball(x, y, z, 0, 0.5, -1.4 + lift, 21, 17.4, 14.6),
          p = max(shell, abs(v) - w * 0.98, 2.5 - u, u - 19.5 + abs(v) * 0.7);
        put(p * 0.75, 'chitin', abs(v) < 0.5 ? 0.14 : abs(v) > w * 0.78 ? -0.12 : sin(u * 1.5) * 0.07);
      }
    if (open) put(ball(x, y, z, MX, MY + 1, 4.2, 7, 4.2, 3), 'blaze', 0.5 - hypot((x - MX) / 7, (y - MY - 1) / 4.2) * 0.75);
    for (const f of fangs) put(cap(x, y, z, f[0], f[1]) * 0.9, 'horn', open ? 0.06 : -0.26);
  };
};

/** Zusätzliche Materialien dieser Datei. */
export const MOB_MATS = {
  glare: { ramp: ['#6a7a10', '#a8b828', '#dcec58', '#fbffb0'], lit: 0.55 }, // giftgelbe Augen
  blaze: { ramp: ['#5a0c08', '#a01c0c', '#e0421a', '#ff8a34', '#ffd060', '#fff4c8'], lit: 0.42 }, // glutrote Augen, Furunkel
  blood: { ramp: ['#1c0406', '#420a0c', '#7c1412', '#b8281c', '#e85a3a', '#ffb490'], gain: 1.15, base: 0.08, spec: 0.5 },
  horn: { ramp: ['#1c120e', '#3a281e', '#5e4632', '#866a4a', '#aa8e66', '#c8b088', '#e0d0a8'], gain: 0.95, base: 0.02, spec: 0.35, sharp: 20 }, // stumpfes Bein: überstrahlt nicht im Bloom
  jelly: { ramp: ['#0e0720', '#1e1040', '#352064', '#543a8c', '#6c4ca0', '#8a68b8', '#ac8cd0', '#e4ccf4'], gain: 0.88, base: 0, spec: 0.6, sharp: 34, rim: ['#3a1450', '#7a2a78', '#b84a94'] }
};

export const MOBS = {
  enemy_worm_segment_nest: { w: 10, h: 10, near: 6, far: -4, scene: segScene, gap: 1.6 },
  enemy_worm_head_nest: { w: 12, h: 12, near: 7, far: -4, scene: headScene, paint: headPaint, gap: 1.8 },
  enemy_spore_nest: { w: 12, h: 12, near: 6, far: -3, scene: sporeScene, gap: 1.6 },
  enemy_jelly_nest: { w: 18, h: 14, near: 8, far: -4, scene: jellyScene, paint: jellyPaint },
  enemy_dart_nest: { w: 12, h: 12, near: 5, far: -3, frames: Array.from({ length: 16 }, (_, k) => dartScene(k)), gap: 1.5 },
  enemy_wallturret_nest: { w: 12, h: 12, near: 7, far: -4, scene: barnScene, gap: 2 },
  enemy_pod_nest: { w: 22, h: 22, near: 11, far: -3, scene: splitScene },
  enemy_mini_nest: { w: 8, h: 8, near: 5, far: -3, scene: grub(0.95, 1), gap: 1.6 },
  enemy_larva_nest: { w: 7, h: 7, near: 5, far: -3, scene: grub(0.82, 0), gap: 1.6 },
  enemy_broodsac_nest: { w: 14, h: 16, near: 7, far: -4, scene: broodScene },
  enemy_spitter_nest: { w: 16, h: 14, near: 8, far: -4, scene: spitterScene, paint: spitterPaint, gap: 2 },
  miniboss_broodmother: { w: 60, h: 54, near: 17, far: -8, scene: motherMini(0), gap: 2.4 },
  miniboss_broodmother_open: { w: 60, h: 54, near: 17, far: -8, scene: motherMini(1), gap: 2.4 }
};
