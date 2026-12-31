/* Biostorm · Pixel-Remaster Brutnest: Panzerkäfer und Mutterkern als räumliche Formen (Technik: core.mjs).
   Die Maße und Lagen gehören zum Spiel: Bildgröße wie das alte Sprite, Augenmulde, Larvennester, Pusteln und
   Ranken des Mutterkerns liegen genau dort, wo js/render.js (drawMotherGore) sie animiert (MOTHER_GORE). */
import { ball, cap, chain, arc, join, carve, put, close, bound, noise, blot, len, along } from './core.mjs';

/* ---------- Materialien: Rampen mit Farbwanderung (Schatten kühl-violett, Lichter warm) ---------- */
const COOL = ['#2a1238', '#43205a', '#653a80', '#8a5aa6'];
export const MATS = {
  flesh: { ramp: ['#12050f', '#260918', '#430f24', '#661a30', '#8c2b3c', '#ae4248', '#c86458', '#dc8a70', '#f2b896'], gain: 1.0, base: 0.02, spec: 0.35, sharp: 34, rim: COOL },
  wet: { ramp: ['#0c0208', '#22040e', '#430816', '#6e1220', '#9c2530', '#c84a48', '#ee8a78', '#ffd8c4'], gain: 1.05, spec: 0.75, sharp: 40, rim: COOL },
  bruise: { ramp: ['#0c0614', '#1a0d28', '#2f1840', '#4a2752', '#6c3c5c', '#8f5c66', '#b48a78'], gain: 1.05, spec: 0.35, rim: COOL },
  chitin: { ramp: ['#04070b', '#091217', '#0e2023', '#15352f', '#20503a', '#366f42', '#558a4a', '#86ac5c', '#c4d890'], gain: 0.84, spec: 0.65, sharp: 26, rim: ['#1c2a4a', '#2c4a74', '#4a7a9c'] },
  bone: { ramp: ['#170f12', '#33221f', '#584033', '#83684c', '#ad946a', '#d2bf90', '#efe6c0', '#fffbe6'], gain: 1.08, base: 0.06, spec: 0.35, rim: ['#4a3450', '#6e5874'] },
  pus: { ramp: ['#1a1006', '#38260a', '#5e4712', '#8a7020', '#a88e34', '#c8b450', '#e2d47c', '#fbf4c0'], gain: 0.92, base: 0.1, spec: 0.8, sharp: 40 },
  maw: { ramp: ['#050104', '#0e030a', '#1c0610', '#320b18', '#501422'], gain: 0.7 },
  eye: { ramp: ['#3a1a08', '#7a4210', '#c08020', '#f0c84a', '#fff4b0'], gain: 1.1, base: 0.2, spec: 0.8, sharp: 40 },
  sclera: { ramp: ['#2c1418', '#5a3026', '#8a5c3c', '#a88650', '#c0a468', '#d2be88', '#ece0b4'], gain: 0.95, base: 0.02, spec: 0.5, sharp: 60 }
};
const ink = '#0a0306';

/* ================= Mutterkern, Körper (140 × 116) ================= */
// Lagen aus MOTHER_GORE (js/sprites.js) in Spielpixeln: Einheiten 58 × 48
const POCKET = [[-36, 18, 9.8], [33.6, 21, 8.7], [7, -32.5, 7]];
const TUMOR = [[-51, 14, 9], [52, -7, 7.5], [-20, 41, 8], [30, 38, 7], [-35, -34, 7.5], [47, 25, 6], [-44, -18, 7]];
const EYE_Y = 2.4; // Mitte der Augenmulde

/** Grobe Form des Rumpfs (Abstand): große Beulen, weich verschmolzen. */
function motherTrunk(x, y, z) {
  let d = ball(x, y, z, 0, 2, -4, 47, 38, 24);
  for (const [cx, cy, r] of TUMOR) d = join(d, ball(x, y, z, cx, cy, 2, r), 5);
  d = join(d, ball(x, y, z, 0, -25, 8, 28, 13, 13), 8);
  d = join(d, ball(x, y, z, -28, 22, 4, 17, 14, 14), 6);
  return join(d, ball(x, y, z, 27, 23, 4, 16, 14, 13), 6);
}
/** Höhe z der Rumpfoberfläche an der Stelle (x, y): So sitzen Anbauten genau auf der Haut. */
const skinZ = (x, y) => {
  let z = 40;
  for (let i = 0; i < 80 && z > -12; i++) z -= Math.max(0.05, motherTrunk(x, y, z) * 0.7);
  return z;
};

/** Hörner: Fuß, Stützpunkt, Spitze, Fußstärke. Fächer oben wie bisher, unregelmäßig gebogen. */
const HORNS = [
  [[0, -32, 10], [-3, -48, 20], [5, -57, 12], 5.4],
  [[-17, -31, 10], [-26, -44, 20], [-20, -56, 10], 5],
  [[17, -31, 10], [27, -45, 20], [23, -56, 10], 5],
  [[-32, -24, 8], [-46, -33, 18], [-45, -49, 8], 4.6],
  [[32, -24, 8], [46, -32, 18], [48, -48, 8], 4.6],
  [[-43, -11, 6], [-59, -16, 15], [-64, -31, 5], 4.2],
  [[43, -12, 6], [58, -16, 15], [65, -30, 5], 4.2]
].map(([a, b, c, r]) => {
  const p = arc(a, b, c, r, 0.35, 8, 0.85);
  return { p, b: bound(p), foot: a, r };
});
/** Klauenbeine: greifen seitlich um den Leib (Hüfte, Knie, Spitze). */
const LEGS = [];
for (const s of [-1, 1])
  for (const [hip, knee, foot, r] of [
    [[44, 4, -6], [63.5, 0, 4], [63, 25, 8], 3.4],
    [[43, 18, -6], [62, 27, 2], [55, 49, 8], 3.2],
    [[32, 32, -6], [50, 44, 0], [38, 56, 8], 3.1]
  ]) {
    const m = q => [q[0] * s, q[1], q[2]],
      up = [[...m(hip), r + 0.8], [...m(knee), r]],
      low = arc(m(knee), m([foot[0] * 0.98 + 3, (knee[1] + foot[1]) / 2, foot[2] + 3]), m(foot), r * 0.95, 0.3, 5);
    const barbs = [1, 2, 3].map(i => {
      const q = low[i];
      return [[q[0], q[1], q[2], q[3] * 0.6], [q[0] + s * (q[3] + 2.4), q[1] - 1.8, q[2] + 1, 0.2]];
    });
    LEGS.push({ up, low, barbs, b: bound([...up, ...low, ...barbs.map(q => q[1])]) });
  }
/** Muskelstränge: ziehen vom Schließmuskel spiralig nach außen. */
const ROPES = Array.from({ length: 19 }, (_, i) => {
  const a = (i / 19) * Math.PI * 2 + 0.2 * Math.sin(i * 5.1),
    tw = 0.34 + 0.16 * Math.sin(i * 2.3),
    R = 0.86 + 0.12 * Math.sin(i * 3.7),
    at = (q, k, up, r) => {
      const X = Math.cos(a + q) * 47 * k,
        Y = EYE_Y + Math.sin(a + q) * 39 * k;
      return [X, Y, skinZ(X, Y) + up, r];
    },
    p = [at(0, 0.62, -0.5, 2.4), at(tw * 0.4, 0.73, 0, 2.7), at(tw * 0.8, 0.84 * R, 0, 2.3), at(tw * 1.2, 0.97 * R, -0.6, 1.2)];
  return { p, b: bound(p), s: i };
});
/** Larvennester und Nebenaugen auf Höhe der Haut. */
const NESTS = POCKET.map(([x, y, r]) => [x, y, r, skinZ(x, y)]);
/** Fangzähne rund um die Augenmulde, zeigen nach innen. */
const FANGS = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 + 0.07,
    l = i % 2 ? 0.83 : 0.74,
    at = (k, z, r) => [Math.cos(a) * 25.5 * k, EYE_Y + Math.sin(a) * 19.5 * k, z, r],
    p = [at(1.16, 17, 1.7), at(1.02, 21, 1.3), at(l, 19.5, 0.25)];
  return { p, b: bound(p) };
});
/** Kleine Nebenaugen: [x, y, z, r, Blick x, Blick y]. */
const EYES = [[-31, -16, 18, 3.4, 0.5, 0.7], [-25, -23.5, 16.5, 2.3, 0.4, 0.8], [30, -14, 18, 2.6, -0.4, 0.8], [24, -22, 17.5, 3.1, -0.3, 0.8], [-41, -3, 13, 2.2, 0.7, 0.4]].map(([x, y, , r, gx, gy]) => [x, y, skinZ(x, y) + 0.6, r, gx, gy]);

function motherScene(x, y, z) {
  // Beine und Hörner zuerst (hinten), dann der Leib
  for (const L of LEGS)
    if (close(x, y, z, L.b)) {
      const u = cap(x, y, z, L.up[0], L.up[1]),
        ut = along;
      put((u - Math.max(0, Math.sin(ut * 25)) * 0.5) * 0.85, 'chitin', Math.sin(ut * 25) * 0.12);
      const v = chain(x, y, z, L.low),
        t = along;
      put(v * 0.9, t > 0.62 ? 'bone' : 'chitin', t > 0.62 ? t * 0.3 - 0.25 : Math.sin(t * 26) * 0.1);
      for (const s of L.barbs) put(cap(x, y, z, s[0], s[1]) * 0.9, 'bone', -0.12); // Dornen an der Außenkante
      put(ball(x, y, z, L.up[1][0], L.up[1][1], L.up[1][2], 4.1) * 0.9, 'chitin', 0.05);
    }
  for (const h of HORNS)
    if (close(x, y, z, h.b)) {
      const d = chain(x, y, z, h.p, 1.5),
        t = along,
        ring = Math.sin(t * 46) * 0.32 * (1 - t); // Ringwülste, zur Spitze glatter
      put((d - ring) * 0.8, t > 0.7 ? 'bone' : 'chitin', (t > 0.7 ? -0.1 : -0.05) + t * 0.25 + Math.sin(t * 46) * 0.1);
    }
  if (len(x, y * 1.15, z * 1.3) > 74) {
    put(len(x, y * 1.15, z * 1.3) * 0.75 - 53, 'flesh');
    return;
  }
  let d = motherTrunk(x, y, z);
  let mat = 'flesh',
    tone = 0;
  if (d < 6) {
    // Fleischwülste am Fuß der Hörner
    for (const h of HORNS) d = join(d, ball(x, y, z, h.foot[0] * 1.03, h.foot[1] * 1.05, h.foot[2] + 1, h.r + 2.2, h.r + 1.6, h.r + 1), 2);
    // Muskelstränge, fein gefasert
    let rope = 1e3,
      rt = 0,
      rs = 0;
    for (const q of ROPES) {
      const v = chain(x, y, z, q.p, 2);
      if (v < rope) {
        rope = v;
        rt = along;
        rs = q.s;
      }
    }
    if (rope < d + 0.4) tone = Math.sin(Math.atan2(y - EYE_Y, x) * 74 + rs * 2 + rt * 5) * 0.1 + 0.03;
    d = join(d, rope, 1.3);
    // Augenmulde und Schließmuskel aus Falten
    const ex = x / 25,
      ey = (y - EYE_Y) / 18.6,
      er = Math.sqrt(ex * ex + ey * ey),
      ea = Math.atan2(ey, ex);
    const fold = Math.sin(ea * 24 + Math.sin(ea * 5) * 0.8),
      tor = Math.sqrt(((er - 1.2) * 22) ** 2 + (z - 17.5) ** 2) - 4.4 - fold * 0.75;
    if (tor < d + 0.6) {
      mat = 'wet';
      tone = fold * 0.1;
    }
    d = join(d, tor, 1.6);
    d = carve(d, ball(x, y, z, 0, EYE_Y, 22, 25, 18.6, 25), 1.6);
    if (er < 1.02) {
      mat = 'maw';
      tone = 0;
    }
    // Haut: Beulen, Poren, wulstige Adern
    if (mat == 'flesh') {
      const vn = Math.abs(noise(x * 0.13 + 40, y * 0.13 + 40) - 0.5),
        fine = noise(x * 0.55 + 7, y * 0.55 + 3);
      if (rope > d + 1.2) {
        d -= (noise(x * 0.3 + 9, y * 0.3) - 0.5) * 1.6 + (fine - 0.5) * 0.7;
        if (vn < 0.035) {
          d -= (0.035 - vn) * 26;
          mat = 'wet';
          tone = -0.12;
        } else if (blot(x * 0.07 + 11, y * 0.07 + 3) > 0.57) mat = 'bruise';
        if (fine > 0.8) tone += 0.12;
        else if (fine < 0.16) tone -= 0.22;
      }
    }
  }
  // Larvennester: pralle Häute, der Rand wulstig
  for (const [cx, cy, r, zz] of NESTS) {
    const s = ball(x, y, z, cx, cy, zz + 1.8, r * 0.95, r * 0.88, r * 0.6),
      q = Math.sqrt((Math.hypot(x - cx, (y - cy) * 1.06) - r) ** 2 + (z - zz - 1.6) ** 2) - 1.7 - Math.sin(Math.atan2(y - cy, x - cx) * 11) * 0.35;
    d = join(d, q, 1.4);
    if (q < d + 0.7) {
      mat = 'wet';
      tone = 0.02;
    }
    put(s * 0.9, 'pus', 0);
  }
  // Nebenaugen in Lidfalten
  for (const [cx, cy, cz, r] of EYES) {
    const lid = ball(x, y, z, cx, cy - 0.5, cz - 0.8, r + 1.5, r + 1.2, r + 0.9);
    if (lid < d + 0.5) {
      mat = 'wet';
      tone = -0.05;
    }
    d = carve(join(d, lid, 1.2), ball(x, y, z, cx, cy + 0.3, cz + 2.6, r + 0.5, r * 0.72, r + 1.4), 0.5);
    put(ball(x, y, z, cx, cy + 0.2, cz + 0.2, r) * 0.9, 'eye');
  }
  put(d * 0.72, mat, tone);
  for (const f of FANGS)
    if (close(x, y, z, f.b)) {
      const v = chain(x, y, z, f.p, 0.8);
      put(v * 0.9, 'bone', along * 0.25 - 0.2);
    }
}
function motherPaint(x, y, z, m) {
  if (m == 'pus') {
    // Äderchen vom Rand her; die Larven darin bewegt das Spiel (drawMotherGore)
    for (const [cx, cy, r] of POCKET) {
      const u = (x - cx) / r,
        v = (y - cy) / r;
      if (Math.hypot(u, v) > 1.1) continue;
      const a = Math.atan2(v, u) + cx,
        q = Math.hypot(u, v);
      if (q > 0.58 && Math.abs(Math.sin(a * 4.5 + q * 3)) < 0.17) return ['wet', 0.05];
    }
  }
  if (m == 'eye')
    for (const [cx, cy, , r, gx, gy] of EYES) {
      const u = x - cx - gx * r * 0.35,
        v = y - cy - gy * r * 0.35;
      if (Math.abs(u) < r * 0.2 && Math.abs(v) < r * 0.62) return ink;
    }
  return null;
}

/* ================= Mutterkern, Einzelteile ================= */
/** Geschlossenes Lid (42 × 34): zwei Lippen aus Muskelfasern, die sich an einer nassen Naht verzahnen. */
const seamY = x => Math.sin(x * 0.33) * 1.05;
function lidScene(x, y, z) {
  const s = seamY(x),
    v = y - s;
  let d = ball(x, y, z, 0, 0, -3, 20.4, 16.4, 14);
  const fib = Math.sin(Math.atan2(v, Math.abs(x) - 26) * 34 + Math.sin(x * 0.4)) * Math.min(1, Math.abs(v) / 5);
  d -= fib * 0.4 + (noise(x * 0.4 + 3, y * 0.4 + 8) - 0.5) * 0.9;
  let mat = blot(x * 0.1 + 7, y * 0.1 + 1) > 0.6 ? 'bruise' : 'flesh',
    tone = fib * 0.08 + (v < 0 ? 0.03 : -0.04);
  // Lippenwulst mit Querfalten, dazwischen die tiefe Naht
  const q = Math.abs(x) / 20.4,
    zz = Math.sqrt(Math.max(0, 1 - q * q)) * 14 - 3.6,
    lip = Math.hypot(Math.abs(v) - 2.3, z - zz) - 2 - Math.sin(x * 1.5) * 0.3;
  if (q < 0.98) {
    if (lip < d + 0.6) {
      mat = 'wet';
      tone = Math.sin(x * 1.5) * 0.08;
    }
    d = join(d, lip, 1.4);
  }
  for (const [wx, wy, r] of [[-9, -9, 2], [-4, -11.5, 1.4], [8, -9, 1.7], [12, -6.5, 1.2], [-11, 8, 1.5], [5, 10.5, 1.8]]) {
    const w = ball(x, y, z, wx, wy, Math.sqrt(Math.max(0, 1 - (wx / 20.4) ** 2 - (wy / 16.4) ** 2)) * 14 - 3, r);
    if (w < d) {
      mat = 'pus';
      tone = -0.1;
    }
    d = join(d, w, 0.8);
  }
  put(d * 0.75, mat, tone);
}
const lidPaint = (x, y, z, m) => {
  const v = Math.abs(y - seamY(x));
  if (v < 0.3 && Math.abs(x) < 17) return '#e8ff9a'; // Schleim in der Naht (zeigt wie bisher das geschlossene Auge)
  if (v < 0.8) return '#2a0610';
  return null;
};
/** Augapfel (34 × 26): vergilbt, blutunterlaufene Äderchen, dunkler Rand unter dem Lid. */
const eyeScene = (x, y, z) => {
  const r = Math.hypot(x / 16.6, y / 12.6);
  put(ball(x, y, z, 0, 0, -4, 16.6, 12.6, 13), 'sclera', r > 0.8 ? -(r - 0.8) * 2.4 : 0);
};
const eyePaint = (x, y) => {
  const r = Math.hypot(x / 16.6, y / 12.6),
    a = Math.atan2(y / 12.6, x / 16.6);
  // Äderchen: gezackte Linien vom Rand, zur Mitte hin dünner
  for (let i = 0; i < 17; i++) {
    const a0 = (i / 17) * Math.PI * 2 - Math.PI + Math.sin(i * 7) * 0.12,
      inner = 0.5 + 0.22 * Math.abs(Math.sin(i * 3.1));
    if (r < inner) continue;
    const w = a0 + (noise(r * 9 + i * 13, 4) - 0.5) * 0.5,
      dd = Math.abs(((a - w + 9.4248) % 6.2832) - 3.1416) * r;
    if (dd < 0.018 + (r - inner) * 0.05) return r > 0.86 ? '#7a1418' : r > 0.7 ? '#a82626' : '#cc5040';
  }
  return null;
};
/** Iris (14 × 14): Faserkranz um die Pupille; die Schlitzpupille zeichnet das Spiel. */
const irisScene = (x, y, z) => put(ball(x, y, z, 0, 0, -2, 6.6, 6.6, 5), 'eye');
const irisPaint = (x, y) => {
  const r = Math.hypot(x, y) / 6.6,
    a = Math.atan2(y, x);
  if (r > 0.88) return '#4a1c08';
  if (r > 0.74) return '#8a4a10';
  if (r > 0.4) return Math.sin(a * 13 + Math.sin(r * 9)) > 0.25 ? '#fff0a0' : r > 0.58 ? '#d89424' : '#f0c04a';
  return r > 0.28 ? '#fff8d0' : '#ffe07a';
};
/** Knoten am Nährstrang (16 × 16): Eiterblase in Fleischkrallen, der Kern bleibt giftgrün (Ziel!). */
const CLAWS = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2 + 0.3,
    at = (k, z, r) => [Math.cos(a) * k, Math.sin(a) * k, z, r];
  return arc(at(6, -3, 0), at(8, 3, 0), at(4.2, 5.4, 0), 1.6, 0.3, 5);
});
function nodeScene(x, y, z) {
  put(ball(x, y, z, 0, 0, -2, 6.6) - (noise(x * 0.8, y * 0.8) - 0.5) * 0.8, 'flesh');
  put(ball(x, y, z, 0, 0, 2.6, 3.9), 'goo', 0.35 - Math.hypot(x + 0.8, y + 0.8) * 0.13);
  for (const p of CLAWS) {
    const d = chain(x, y, z, p, 0.8);
    put(d * 0.9, along > 0.7 ? 'bone' : 'wet', along > 0.7 ? 0 : -0.05);
  }
}
/** Glied der Nährstränge (10 × 10): nasser Darm, oben eine überwachsene Chitinschuppe. */
function veinScene(x, y, z) {
  put(ball(x, y, z, 0, 0, -1, 4.5) - (noise(x * 0.9, y * 0.9) - 0.5) * 0.5, 'wet', -0.1);
  put(ball(x, y, z, 0, -1.2, 1.4, 2.9, 2, 2.6), 'bruise', -0.04);
}

/* ================= Panzerkäfer (18 × 20), Kopf unten ================= */
const bugLegs = [];
for (const s of [-1, 1])
  for (const P of [
    [[3, 2.4, 0], [7.6, 2.2, 2.6], [7.2, 7.8, 0]],
    [[4, -1.6, 0], [8.3, -3, 2.6], [8.4, 2.4, 0]],
    [[3, -5, 0], [6.8, -8.4, 2.6], [8.5, -5.4, 0]]
  ])
    bugLegs.push(P.map((q, i) => [q[0] * s, q[1], q[2], [1, 0.85, 0.25][i]]));
/** Blasen der Parasiten auf dem Panzer: [x, y, Radius]. */
const BLISTER = [[-3.5, -4, 1.3], [3.4, -0.4, 1.05], [-2.9, -0.9, 0.7]];
/** Knochendornen am Rand der Flügeldecken: [Fuß x, y, Spitze x, y]. */
const BARBS = [[5.6, -5.4, 7.6, -6.8], [6.2, -2.6, 8, -3], [6, 0.2, 7.6, 0.9]];
const bugZ = (x, y) => Math.sqrt(Math.max(0, 1 - ((Math.abs(x) - 2.4) / 3.7) ** 2 - ((y + 2.2) / 6.2) ** 2)) * 4.6 + 1;
function bugHead(x, y, z) {
  put(ball(x, y, z, 0, 5.3, 2, 3.7, 2.7, 2.7), 'chitin', 0.02);
  for (const s of [-1, 1]) {
    put(ball(x, y, z, s * 2, 5.9, 3.9, 1.25, 1, 1.1), 'ember');
    // Mandibeln: gebogene Knochenzangen, blutig an der Spitze (bugPaint)
    const d = chain(x, y, z, [[s * 2, 6.8, 2, 1], [s * 3.1, 8, 2.6, 0.85], [s * 1, 9.3, 2.8, 0.3]], 0.5);
    put(d * 0.9, 'bone', 0.05);
  }
}
/** Beine mit hellen Krallen. */
const bugFeet = (x, y, z) => {
  for (const p of bugLegs) {
    const d = chain(x, y, z, p, 0.3);
    put(d, along > 0.82 ? 'bone' : 'chitin', 0.06);
  }
};
function bugScene(x, y, z) {
  bugFeet(x, y, z);
  bugHead(x, y, z);
  // Halsschild: gewölbter Kragen mit zwei Hörnern
  put(ball(x, y, z, 0, 2.7, 2.4, 5.2, 2.1, 3.4), 'chitin', 0.04);
  for (const s of [-1, 1]) put(cap(x, y, z, [s * 4.2, 2.6, 4, 1.15], [s * 6.8, 5.4, 5, 0.25]) * 0.9, 'bone', 0);
  // Flügeldecken klaffen zum Heck (oben) auseinander, dazwischen quillt nasses Fleisch
  put(ball(x, y, z, 0, -3.4, 2, 2.4, 5.4, 3) - Math.sin(y * 2.6) * 0.2, 'wet', 0.06);
  for (const s of [-1, 1]) {
    const cx = s * (2.7 + Math.max(0, -y - 2) * 0.2),
      crack = s > 0 && y < 1.4 && y > -6.4 ? Math.abs(x - 4 - Math.sin(y * 1.2) * 0.6) : 9;
    put(ball(x, y, z, cx, -2.4, 0.4, 4, 6.2, 5), crack < 0.3 ? 'pus' : 'chitin', crack < 0.3 ? -0.25 : blot(x * 0.3 + 3, y * 0.3 + s) > 0.6 ? -0.12 : 0.03);
    for (const q of BARBS) put(cap(x, y, z, [s * q[0], q[1], 1.6, 0.8], [s * q[2], q[3], 2.4, 0.2]) * 0.9, 'bone', -0.08);
  }
  for (const [bx, by, r] of BLISTER) put(ball(x, y, z, bx, by, bugZ(bx, by), r), 'pus', 0.06);
}
/** Bauch (aufgebäumt, verwundbar): weiche, bleiche Segmente, pochende Eitersäcke, Beine gespreizt. */
function bellyScene(x, y, z) {
  bugFeet(x, y, z);
  bugHead(x, y, z);
  put(ball(x, y, z, 0, -2, -1.2, 6.2, 6.6, 3.4), 'chitin', 0.05); // Panzerrand
  const seg = Math.sin(y * 2.3 - Math.abs(x) * 0.35);
  put((ball(x, y, z, 0, -2, 0.6, 5, 5.7, 4.2) - seg * 0.45) * 0.85, blot(x * 0.35 + 4, y * 0.35) > 0.64 ? 'bruise' : 'belly', seg * 0.16);
  for (const [bx, by, r] of [[1.9, -4, 1.4], [-2.2, -0.6, 1.2]]) put(ball(x, y, z, bx, by, 4, r), 'pus', 0.08);
}
const bugPaint = (x, y, z, m) => {
  if (m == 'bone' && y > 8.5) return '#c02418'; // blutige Spitzen
  return null;
};

MATS.goo = { ramp: ['#4a8a10', '#86c828', '#c6ff5e', '#eaffa0', '#fffde0'], lit: 0.45 };
/** Glühende Augen der Käfer. */
MATS.ember = { ramp: ['#8a1c08', '#e0481a', '#ffa030', '#fff0a0'], lit: 0.4 };
MATS.belly = { ramp: ['#1a0a10', '#3a1a20', '#643438', '#925a54', '#bc8a78', '#dcb89c', '#f6e0c8'], gain: 1.1, base: 0.03, spec: 0.5, rim: COOL };

/** Alle Figuren: Dateiname in assets/sprites → Beschreibung für render(). */
export const FIGURES = {
  boss_mutterkern_body: { w: 140, h: 116, near: 34, far: -14, scene: motherScene, paint: motherPaint, gap: 3.4 },
  boss_mutterkern_shell: { w: 42, h: 34, near: 16, far: -4, scene: lidScene, paint: lidPaint },
  boss_mutterkern_eye: { w: 34, h: 26, near: 12, far: -4, scene: eyeScene, paint: eyePaint },
  boss_mutterkern_iris: { w: 14, h: 14, near: 6, far: -3, scene: irisScene, paint: irisPaint },
  boss_mutterkern_node: { w: 16, h: 16, near: 9, far: -5, scene: nodeScene, gap: 2 },
  boss_mutterkern_vein: { w: 10, h: 10, near: 6, far: -3, scene: veinScene, gap: 2 },
  enemy_beetle_nest: { w: 18, h: 20, near: 9, far: -3, scene: bugScene, paint: bugPaint, gap: 1.6 },
  enemy_beetle_belly_nest: { w: 18, h: 20, near: 9, far: -3, scene: bellyScene, paint: bugPaint, gap: 1.6 }
};
