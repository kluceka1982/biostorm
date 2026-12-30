/* Biostorm · Große Kulissen: Riesiges zieht tief unter den Schiffen vorbei (Polier-Konzept G7).

   Reine Optik: Kulissen liegen zwischen dem Mode-7-Boden und den Wänden, machen keinen Schaden und nehmen keine
   Schüsse an. Damit sie nie wie ein Gegner wirken, sind sie dunkel getönt, bewegen sich langsam und liegen im Dunst.

   Der Zustand steckt ganz in der Wellenuhr (G.wt): Gastgeber und Gast sehen dasselbe Bild, ohne dass etwas
   übertragen wird. Beim Mini-Boss steht die Uhr, deshalb liegen die Auftritte (VISTA_PLAN) davor oder danach.

   Aufbau: VISTA_PLAN nennt je Sektor (Index in LV) die Auftritte, VISTA_KINDS zeichnet sie. Die Bilder entstehen
   erst beim ersten Auftritt bzw. über vistaPrepare(k).

   Haken: drawBG → drawVista (js/render.js). Globale Namen beginnen mit vista / VISTA. */

/** Auftritte je Sektor: t Beginn und dur Dauer in Sekunden auf der Wellenuhr, k Art, x Mitte in Spielpixeln. */
const VISTA_PLAN = {
  0: [{ t: 22, dur: 17, k: 'ribs', x: 240 }],
  1: [{ t: 16, dur: 16, k: 'whale', x: 240 }],
  5: [{ t: 17, dur: 19, k: 'wreck', x: 240 }],
  7: [{ t: 14, dur: 20, k: 'planet', x: 240 }]
};

/** Fertige Bilder der Kulissen (Schlüssel → Sprite aus mkSpr bzw. Liste). */
const VISTA_ART = {};

/** Bild key holen; beim ersten Mal erzeugt make() es. */
const vistaArt = (key, make) => VISTA_ART[key] || (VISTA_ART[key] = make());

/** Weiches Ein- und Ausblenden über den Fortschritt p (0 … 1). */
const vistaFade = p => terSmooth(p / 0.12) * terSmooth((1 - p) / 0.12);

/** Laufende Kulisse zeichnen (aus drawBG, über dem Boden, unter Dunst und Wänden). */
function drawVista() {
  if (!G || G.phase != 'waves') return;
  for (const v of VISTA_PLAN[secIdx()] || []) {
    const p = (G.wt - v.t) / v.dur;
    if (p > 0 && p < 1) VISTA_KINDS[v.k](v, p, G.wt - v.t);
  }
}

/**
 * Zeichnet Sprite s in waagerechten Streifen, jeder um off(j) Spielpixel seitlich versetzt: So schlängelt sich ein
 * Leib, ohne dass es viele Einzelbilder braucht. x = Mitte, y = Oberkante.
 */
function vistaWave(s, x, y, off, o = {}) {
  const step = 3;
  for (let j = 0; j < s.h; j += step) {
    const yy = y + j;
    if (yy < -step || yy > LH) continue;
    gxImg(s.img, snap(x - s.w / 2 + off(j)), snap(yy), { ...o, frame: [0, j, s.w, Math.min(step, s.h - j)] });
  }
}

/* ---------- Brutnest: ein Brustkorb, groß wie eine Kathedrale, darin schlägt ein Herz ---------- */

/** Brustkorb von oben: Wirbelsäule in der Mitte, neun Rippenpaare, dazwischen gespannte Haut. */
function vistaRibsArt() {
  const pairs = 9,
    spine = v => 0.025 * Math.sin(v * 5);
  return mkSpr(400, 420, (u, v) => {
    const cx = spine(v),
      du = Math.abs(u - cx),
      side = u < cx ? 0 : 1;
    // Wirbel: Knubbel mit Dornfortsatz nach unten
    const w = (v + 1) * 11,
      wf = (w % 1) - 0.5,
      vert = Math.max(ell(du, wf, 0, 0, 0.062, 0.46, 13), ell(du, wf, 0.05, -0.1, 0.05, 0.22, 9));
    if (vert && Math.abs(v) < 0.95) return Pt(vert * (0.8 + 0.3 * vnoise(u * 60, v * 60)), RAMP.bone, { t: -1 });
    // Rippen: Bögen, die nach außen unten schwingen; zur Mitte des Korbs am längsten
    let best = 0;
    for (let i = 0; i < pairs; i++) {
      const v0 = -0.86 + (i / (pairs - 1)) * 1.5,
        len = 0.5 + 0.42 * Math.sin(((i + 1) / (pairs + 1)) * Math.PI),
        broken = hash(i, side + 7) > 0.8 ? 0.62 : 1; // manche Rippe ist abgebrochen
      const k = du / len;
      if (k > broken || k < 0.02) continue;
      const mid = v0 - 0.05 * Math.sin(k * Math.PI) + 0.3 * k * k * k,
        half = 0.03 * (1 - 0.55 * k) + 0.004 * vnoise(k * 30 + i, side),
        q = 1 - ((v - mid) / half) ** 2;
      if (q > 0) best = Math.max(best, Math.sqrt(q) * 9 * (1 - 0.4 * k));
    }
    if (best) return Pt(best, RAMP.bone, { t: vnoise(u * 26, v * 26) > 0.66 ? -2 : -1 });
    // Haut zwischen den Rippen: löchrig, von Adern durchzogen
    const env = du / (0.86 * Math.sin(clamp((v + 1.02) / 1.95, 0, 1) * Math.PI) ** 0.6 + 0.001),
      skin = vnoise(u * 7 + 3, v * 9);
    if (env < 0.92 && skin > 0.46) {
      const vein = Math.abs(vnoise(u * 11 + 9, v * 11) - 0.5) < 0.035;
      return Pt(2 + skin * 3, vein ? RAMP.red : RAMP.flesh, { t: vein ? -1 : -2 });
    }
    return null;
  });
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

/* ---------- Zeichnen ---------- */

/** Zeichenfunktionen je Art: (v Auftritt, p Fortschritt 0 … 1, t Sekunden seit Beginn). */
const VISTA_KINDS = {
  /** Brustkorb zieht vorbei, Herz schlägt in zwei Stößen, das Licht pulst durch die Rippen. */
  ribs(v, p, t) {
    const S = vistaArt('ribs', vistaRibsArt),
      H1 = vistaArt('heart', vistaHeartArt),
      a = vistaFade(p),
      y = -S.h + (LH + S.h) * p,
      c = (t * 0.9) % 1, // Herzschlag: kurz-kurz-Pause
      beat = Math.max(0, 1 - Math.abs(c - 0.08) / 0.09) + 0.7 * Math.max(0, 1 - Math.abs(c - 0.3) / 0.1),
      hx = v.x + 6,
      hy = y + S.h * 0.44,
      k = 1 + 0.09 * beat;
    gxGlow(hx, hy, 105 + 30 * beat, '#ff3a2a', (0.2 + 0.4 * beat) * a);
    gxImg(H1.img, snap(hx - (H1.w * k) / 2), snap(hy - (H1.h * k) / 2), { w: H1.w * k, h: H1.h * k, a: a, tint: beat > 0.5 ? '#ffb0a0' : '#c08078' });
    gxImg(S.sh, snap(v.x - S.w / 2 + 5), snap(y + 9), { a: 0.7 * a });
    gxImg(S.img, snap(v.x - S.w / 2), snap(y), { a, tint: '#a89a92' });
  },

  /** Schlundwal überholt die Schiffe von unten, der Leib schlängelt sich, Leuchtpunkte laufen als Welle nach hinten. */
  whale(v, p, t) {
    const S = vistaArt('whale', vistaWhaleArt),
      a = vistaFade(p),
      y = LH + 20 - (LH + S.h + 40) * p,
      cx = v.x + 46 * Math.sin(p * 4.2 - 1),
      off = j => (2 + 20 * (j / S.h) ** 1.6) * Math.sin(t * 1.5 - j * 0.013);
    vistaWave({ ...S, img: S.sh }, cx + 8, y + 12, off, { a }); // Schatten auf dem Grund
    vistaWave(S, cx, y, off, { a, tint: '#b4ccd8' });
    for (const [u, w, big] of VISTA_WHALE_DOTS) {
      const j = ((w + 1) / 2) * S.h,
        run = Math.max(0, Math.sin(t * 2.6 - w * 7)) ** 3;
      if (big || run > 0.3) gxGlow(cx + (u * S.w) / 2 + off(j), y + j, big ? 11 : 6, '#7fe6d2', (0.12 + 0.5 * run) * a);
    }
  },

  /** Kreuzer: Bug und Heck treiben auseinander, im Bruch entlädt sich der Reaktor, Fenster flackern und erlöschen. */
  wreck(v, p, t) {
    const S = [0, 1].map(h => vistaArt('wreck' + h, () => vistaWreckArt(h))),
      a = vistaFade(p),
      y = -S[0].h + (LH + S[0].h) * p,
      part = terSmooth((p - 0.3) / 0.6), // Bruch öffnet sich, sobald er im Bild ist
      cy = y + S[0].h * 0.485;
    const flick = Math.max(0, Math.sin(t * 7) * Math.sin(t * 17.3)) * part;
    gxGlow(v.x, cy, 60 + 60 * part, '#ff8a3a', (0.12 + 0.35 * part * (0.6 + 0.4 * Math.sin(t * 9))) * a);
    S.forEach((s, h) => {
      const dir = h ? 1 : -1;
      gxGroup({ x: v.x + dir * 10 * part, y: cy + dir * 24 * part, px: s.w / 2, py: s.h * 0.485, rot: dir * 0.1 * part + 0.06 });
      gxImg(s.sh, 6, 10, { a: 0.7 * a });
      gxImg(s.img, 0, 0, { a, tint: '#868c8e' });
      VISTA_WINDOWS.forEach(([u, w], i) => {
        if (w > -0.03 != !!h || Math.abs(u) > vistaHullHalf(w) - 0.05) return;
        const alive = hash(i, 9) > part * 0.9 && ((t * 5 + hash(i, 3) * 40) | 0) % 9 != 0;
        if (alive) gxRect(snap(((u + 1) * s.w) / 2), snap(((w + 1) * s.h) / 2), 1.5, 1, '#ffc46a', 0.85 * a);
      });
      gxEndGroup();
    });
    // Überschläge zwischen den Bruchkanten
    if (flick > 0.15)
      for (let i = 0; i < 3; i++) {
        const x0 = v.x + (hash(i, (t * 9) | 0) - 0.5) * 110;
        let x = x0,
          yy = cy - 26 * part;
        for (let j = 0; j < 5; j++) {
          const nx = x + (hash(i * 7 + j, (t * 14) | 0) - 0.5) * 18,
            ny = yy + (52 * part) / 5;
          gxLine(x, yy, nx, ny, 1, '#ffe0b0', a, true);
          [x, yy] = [nx, ny];
        }
        gxGlow(x0, cy, 26, '#ffb060', 0.5 * a);
      }
  },

  /** Planet: Scherben lösen sich, die oberen zuerst, und werden nach oben zum Loch gezogen; Glutfäden folgen. */
  planet(v, p, t) {
    const S = vistaArt('planet', vistaPlanetArt),
      R0 = VISTA_PLANET.size / 2,
      a = vistaFade(p),
      cx = v.x,
      cy = -R0 + (LH * 0.56 + R0) * terSmooth(p * 2.6),
      core = terSmooth((p - 0.32) / 0.55);
    // dunkle Scheibe dahinter: Der Boden mit seinen Glutströmen tritt zurück
    gxCircle(cx, cy, R0 * (1.02 + 0.3 * core), '#040208', 0.6 * a);
    gxGlow(cx, cy, R0 * 0.95, '#c8481c', (0.06 + 0.2 * core) * a);
    gxGlow(cx, cy, 34 + 8 * Math.sin(t * 5), '#ff9a50', core * 0.5 * a);
    gxCircle(cx, cy, 30 * (1 - 0.6 * core), '#d87830', 0.8 * a);
    S.forEach((s, i) => {
      const [u, w] = VISTA_PLANET.shards[i],
        // Scherben am oberen Rand spüren den Zug zuerst
        k = clamp((p - 0.42 - (w + 1) * 0.12) / 0.34, 0, 1),
        pull = k * k,
        x = cx + u * R0 * (1 + 0.35 * core) * (1 - 0.75 * pull),
        y = cy + w * R0 * (1 + 0.35 * core) - pull * (cy + R0 * 1.6),
        g = gxGroup({ x, y, px: s.w / 2, py: s.h / 2, rot: (hash(i, 4) - 0.5) * (0.5 * core + 1.6 * pull) });
      // Gezeiten: je näher am Loch, desto schmaler und länger
      g.scale.set(1 - 0.55 * pull, 1 + 0.9 * pull);
      gxImg(s.img, 0, 0, { a, tint: '#c4bcd0' });
      gxEndGroup();
      if (pull > 0.02)
        for (let j = 0; j < 4; j++) {
          const lxx = x + (hash(i, j) - 0.5) * 50 * (1 - 0.6 * pull);
          gxLine(lxx, y + 20 + j * 7, cx + (lxx - cx) * 0.9, y - 60 - 90 * pull, 0.5, '#ff9a50', 0.45 * a * Math.min(1, pull * 4), true);
        }
    });
  }
};
