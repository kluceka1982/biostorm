/* Biostorm · Sprites der Sektoren Frostschweif (ice), Schiffsfriedhof (grave), Glutschmiede (forge), Singularität (void) und
   Sonnenkorona (sun, ab v0.4.44: en_pjelly/sail/spot/spewer/scomet, en_moth(+Fold), hel* Heliarch, sunPlate) sowie
   die Sektor-Symbole der Sternenkarte.

   Nur Grafik: Die Sprites landen in SP (wie in js/sprites.js, js/sector.js, js/terrain.js) und sind über
   assets/manifest.js als PNG austauschbar. Wie sich die Gegner verhalten, steht im Spielcode (js/sector.js),
   nicht hier. Größen in Spielpixeln, erzeugt mit doppelter Pixeldichte (mkSpr, PXS).

   Namen: Sektor-Gegner en_*, Mini-Bosse en_* (+ zweite Pose), Boss-Teile cryo* (Kryokoloss) und adm*
   (Totenadmiral), anv* (Ambossfürst), hor* (Horizontfresser), Hindernisse rock/rockXL/crate/gate mit Themen-Endung wie die bestehenden Sektoren
   (rockI/rockG, crateice/crategrave …), Trümmer debrisI/debrisG, Kartensymbole map_<thema>.

   Alle Bosse blicken wie die übrigen nach unten (zu den Spielern), Licht kommt von oben links. */

/* ---------- Form-Helfer ---------- */

/** Abstand des Punkts (u, v) zur Strecke a–b. */
function artSegD(u, v, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    t = clamp(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(u - ax - dx * t, v - ay - dy * t);
}

/**
 * Pyramide über einem regelmäßigen n-Eck (Radius r bis zur Ecke, gedreht um a0): Höhe > 0 innen.
 * Ergibt flache Facetten mit scharfen Graten, darum der Grundbaustein aller Kristalle.
 */
function artFacet(u, v, n, r, a0 = 0) {
  let m = -1e9;
  for (let k = 0; k < n; k++) {
    const a = a0 + (k + 0.5) * (TAU / n);
    m = Math.max(m, u * Math.cos(a) + v * Math.sin(a));
  }
  return r * Math.cos(Math.PI / n) - m;
}

/** Abgerundeter Kasten als Höhenform (wie secBox in js/sector.js, hier eigenständig). */
const artBox = (u, v, rx, ry, hh) => {
  const q = 1 - Math.abs(u / rx) ** 4 - Math.abs(v / ry) ** 4;
  return q > 0 ? Math.min(1, q * 3) * hh : 0;
};

/**
 * Splitter: schmale Kristallnadel vom Punkt (cx, cy) in Richtung a, Länge len, halbe Breite wd am Fuß.
 * Liefert die Höhe (Grat in der Mitte) oder 0.
 */
function artShard(u, v, cx, cy, a, len, wd, hh) {
  const [p, q] = rot(u - cx, v - cy, a);
  if (p < 0 || p > len) return 0;
  const half = wd * (1 - p / len);
  if (Math.abs(q) >= half) return 0;
  return (1 - Math.abs(q) / half) * hh * (0.6 + 0.4 * (1 - p / len));
}

/** Ausgefranster Umriss: Radius einer unregelmäßigen Scholle (seed) in Richtung des Punkts, 0.45 bis 0.95. */
function artJag(u, v, seed, seg = 9) {
  const t = ((Math.atan2(v, u) / TAU + 1) % 1) * seg,
    i = Math.floor(t),
    f = t - i,
    r0 = 0.55 + 0.4 * hash(seed * 31 + i, 5),
    r1 = 0.55 + 0.4 * hash(seed * 31 + ((i + 1) % seg), 5);
  return r0 + (r1 - r0) * f;
}

/**
 * Einfaches Zellrauschen für Platten auf großen Sprites: Gitter der Größe s (in u/v-Einheiten), je Zelle ein
 * verschobener Kern. Liefert e (Abstand zur Zellwand) und id der Zelle.
 */
function artCell(u, v, s, seed) {
  const ci = Math.floor(u / s),
    cj = Math.floor(v / s);
  let d1 = 9,
    d2 = 9,
    id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const ii = ci + i,
        jj = cj + j,
        px = (ii + 0.15 + 0.7 * hash(ii + seed * 97, jj)) * s,
        py = (jj + 0.15 + 0.7 * hash(ii, jj + seed * 89)) * s,
        d = Math.hypot(u - px, v - py);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash(ii + 7, jj + seed);
      } else if (d < d2) d2 = d;
    }
  return { e: (d2 - d1) / s, id };
}

/* ---------- Kryokoloss (Endboss Frostschweif), ab v0.5.9: uralter Eisriese ----------
   Der alte Leib (cryoBodyPx, 120 × 96) bleibt in der Mitte, Trefferzonen gleich. Dazu kommen ein Kamm aus langen
   Eisnadeln über Rücken und Schultern, zwei Hauer aus Kristall am Kopf, Eiskrallen an den Fäusten und
   eingefrorene Runen, die kalt aus den Plattenfugen leuchten. Was sich bewegt (Frostatem aus dem Sehschlitz,
   Glitzern auf den Nadelspitzen, pulsierende Runen), zeichnet drawCryoFrost in js/frost.js an den Stellen aus
   CRYO_FROST. */

/**
 * Lage der beweglichen Teile, in Sprite-Einheiten des ganzen Bilds (u, v von -1 bis 1, Bild 152 × 124).
 * visor: Sehschlitz (Frostatem), tip: Nadelspitzen zum Glitzern, rune: Runen in den Fugen (Mitte).
 */
const CRYO_FROST = {
  visor: [0, 0.54],
  tip: [
    [0, -0.97],
    [-0.62, -0.92],
    [0.62, -0.92],
    [-0.95, -0.55],
    [0.95, -0.55],
    [-0.28, 0.95],
    [0.28, 0.95]
  ],
  rune: [
    [-0.3, -0.38],
    [0.32, -0.3],
    [-0.36, 0.2],
    [0.38, 0.24]
  ]
};
/**
 * Brocken aus Schwarzeis (ab v0.5.25): facettierter Block mit schartigem Umriss, ein paar kurzen Eisdornen, die
 * kaum über die runde Trefferzone hinausstehen, kalt leuchtenden Rissen und Reif auf der Oberseite.
 * seed = Lage der Facetten, hh = Höhe.
 */
const rimeRock = (seed, hh) => (u, v) => {
  const f = artFacet(u, v, 7, 0.94, seed) * (0.75 + 0.4 * vnoise(u * 3 + seed * 5, v * 3)),
    e = ell(u, v, 0, 0, 0.98, 0.94, 1);
  // Eisdornen: fünf kurze Spitzen vom Rand nach außen
  let thorn = 0;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + seed;
    thorn = Math.max(thorn, sprSpike(u, v, Math.cos(a) * 0.7, Math.sin(a) * 0.68, Math.cos(a) * 0.98, Math.sin(a) * 0.96, 0.08, hh * 0.45));
  }
  if (f <= 0 || !e) return thorn ? Pt(thorn, RAMP.frost, { t: 0 }) : null;
  const h = f * hh,
    crack = Math.abs(vnoise(u * 5 + seed, v * 5 - seed) - 0.5) < 0.022;

  if (crack) return { h, c: hash(Math.floor(u * 6), Math.floor(v * 6) + seed) > 0.5 ? '#7fe8ff' : '#2a6a9a' };
  const snow = vnoise(u * 4 + seed, v * 4 + 3) > 0.7 && v < -0.2;
  return Pt(h, snow ? RAMP.frost : RAMP.rime, { t: snow ? 0 : 1 });
};

/** Eisnadeln des Kamms: Fuß (u, v), Richtung (Bogenmaß, oben = -π/2), Länge, Fußbreite (Bild 152 × 124). */
const CRYO_SPIKES = [
  [0, -0.42, -Math.PI / 2, 0.56, 0.1],
  [-0.14, -0.4, -Math.PI / 2 - 0.25, 0.44, 0.08],
  [0.14, -0.4, -Math.PI / 2 + 0.25, 0.44, 0.08],
  [-0.4, -0.36, -Math.PI / 2 - 0.45, 0.62, 0.11],
  [0.4, -0.36, -Math.PI / 2 + 0.45, 0.62, 0.11],
  [-0.5, -0.24, -Math.PI / 2 - 0.95, 0.56, 0.1],
  [0.5, -0.24, -Math.PI / 2 + 0.95, 0.56, 0.1],
  [-0.56, -0.08, Math.PI + 0.2, 0.36, 0.08],
  [0.56, -0.08, -0.2, 0.36, 0.08]
];

/**
 * Alter Leib des Kryokolosses (120 × 96): gebückter Koloss von oben. Breite Schultern mit Kristallbündeln,
 * Rückenkamm aus Eisnadeln, Arme nach vorn (unten) mit Eisfäusten, Kopf mit leuchtendem Sehschlitz. Der Leib ist
 * mit Eisplatten bedeckt, in den Fugen schimmert dunkles Kometengestein oder eine eingefrorene Rune. In der
 * Mitte die Kuhle für Panzer (cryoShell) und Kern.
 */
function cryoBodyPx(u, v) {
  // Kuhle mit erhabenem Raureif-Rand
  const pit = Math.hypot(u / 0.3, (v + 0.02) / 0.37);
  if (pit < 1) return Pt(3 + pit * 6, RAMP.ice, { t: -3 + pit * 1.5 });
  if (pit < 1.18) return Pt(24 - (pit - 1) * 20, RAMP.frost, { t: 1 });
  // Sehschlitz im Kopf
  if (Math.abs(v - 0.7) < 0.03 && Math.abs(u) < 0.13) return { h: 24, c: Math.abs(u) < 0.05 ? '#f0fdff' : '#8fe8ff' };
  const torso = ell(u, v, 0, 0, 0.56, 0.74, 22),
    head = ell(u, v, 0, 0.66, 0.2, 0.17, 26);
  let shoulder = 0,
    arm = 0,
    fist = 0,
    crys = 0,
    spine = 0;
  for (const s of [-1, 1]) {
    shoulder = Math.max(shoulder, ell(u, v, s * 0.55, -0.28, 0.36, 0.34, 24));
    // Oberarm schräg nach vorn außen, Unterarm zur Faust
    if (artSegD(u, v, s * 0.62, -0.1, s * 0.74, 0.38) < 0.11) arm = Math.max(arm, 17);
    fist = Math.max(fist, artFacet(u - s * 0.76, v - 0.6, 6, 0.22, 0.4) * 70);
    // Kristallbündel auf der Schulter: Nadeln fächern nach außen oben
    for (let k = 0; k < 5; k++) {
      const ang = -Math.PI / 2 + s * (0.35 + k * 0.28);
      crys = Math.max(crys, artShard(u, v, s * 0.6, -0.35, ang, 0.36 + 0.14 * (k % 2), 0.09, 34));
    }
  }
  // Rückenkamm: drei kleine Kristalle entlang der Mittellinie hinten (oben)
  for (const [cx, cy, r] of [
    [0, -0.56, 0.1],
    [-0.12, -0.7, 0.07],
    [0.12, -0.7, 0.07]
  ])
    spine = Math.max(spine, artFacet(u - cx, v - cy, 5, r, 0.3) * 160);
  const body = Math.max(torso, shoulder);
  let plate = null;
  if (body > 0) {
    // Eisplatten: Fugen dunkel, darin ab und zu Gestein; jede Platte leicht anders getönt
    const c = artCell(u, v, 0.26, 3),
      tone = c.id > 0.66 ? 1 : c.id < 0.25 ? -1 : 0;
    if (c.e < 0.06)
      // Fugen: dunkles Kometengestein, in manchen leuchtet eine eingefrorene Rune kalt blau
      plate = c.id > 0.22 && c.id < 0.5 ? { h: body - 1, c: c.e < 0.025 ? '#a8f0ff' : '#2f9fd8' } : Pt(body - 1, c.id > 0.5 ? RAMP.steel2 : RAMP.ice, { t: -1 });
    else plate = Pt(body + c.e * 3, c.id > 0.8 ? RAMP.frost : RAMP.ice, { t: tone });
  }
  return Un(
    plate,
    Pt(head, RAMP.frost),
    Pt(arm, RAMP.ice, { t: -1 }),
    Pt(fist, RAMP.frost),
    Pt(crys, RAMP.frost, { t: 1 }),
    Pt(spine, RAMP.frost)
  );
}

/**
 * Ganzer Kryokoloss (152 × 124): der alte Leib in der Mitte, dahinter der Kamm aus langen Eisnadeln
 * (CRYO_SPIKES, Spitzen fast weiß), vorn zwei gebogene Kristallhauer am Kopf und je drei Eiskrallen an den
 * Fäusten. Alles Kristall mit scharfen Graten (artShard).
 */
const cryoFullPx = sprGrow(cryoBodyPx, { kx: 120 / 152, ky: 96 / 124, hk: 1 }, (u, v) => {
  let best = null;
  const take = p => {
    if (p && (!best || p.h > best.h)) best = p;
  };
  // Kamm aus Eisnadeln: dunkles Kerneis am Fuß, zur Spitze heller Raureif
  for (const [x0, y0, a, len, wd] of CRYO_SPIKES) {
    const h = artShard(u, v, x0, y0, a, len, wd, 22);
    if (!h) continue;
    const along = Math.hypot(u - x0, v - y0) / len;
    take(Pt(h + 8, along > 0.6 ? RAMP.frost : RAMP.ice, { t: along > 0.85 ? 1 : 0 }));
  }
  // Hauer: gebogen vom Kopf schräg nach vorn außen (zwei Stücke, damit sie sich krümmen)
  for (const s of [-1, 1]) {
    const h1 = artShard(u, v, s * 0.1, 0.56, Math.PI / 2 + s * -0.7, 0.24, 0.06, 18),
      h2 = artShard(u, v, s * 0.24, 0.72, Math.PI / 2 + s * -0.15, 0.24, 0.045, 16);
    if (h1 || h2) take(Pt(Math.max(h1, h2) + 12, RAMP.frost, { t: h2 > h1 ? 1 : 0 }));
    // Eiskrallen an der Faust (Faust liegt bei ±0.6, 0.47): drei Krallen nach vorn
    for (const k of [-1, 0, 1]) {
      const h = artShard(u, v, s * (0.6 + k * 0.07), 0.56, Math.PI / 2 + k * 0.3 - s * 0.15, 0.3 - Math.abs(k) * 0.08, 0.05, 16);
      if (h) take(Pt(h + 10, RAMP.frost, { t: 0 }));
    }
  }
  return best;
});

/* ---------- Frostschweif ---------- */

/** Erzeugt Gegner, Mini-Boss, Boss-Teile, Hindernisse und Trümmer des Frostschweifs. */
function buildIceSprites() {
  // Splitterdrohne: vier Eisnadeln um einen leuchtenden Kern, zerspringt im Spiel in Splitter
  SP.en_shard = mkSpr(12, 12, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.2) return { h: 8, c: r < 0.1 ? '#f0fdff' : '#8fe8ff' };
    let best = null;
    for (let k = 0; k < 4; k++) {
      const h = artShard(u, v, 0, 0, k * (TAU / 4) + TAU / 8, 1.0, 0.3, 7);
      if (h > 0 && (!best || h > best.h)) best = Pt(h, k % 2 ? RAMP.ice : RAMP.frost);
    }
    return Un(best, Pt(artFacet(u, v, 4, 0.5, 0) * 9, RAMP.ice));
  });

  // Frostspinner: Spinne aus Raureif, acht dünne Eisbeine, Leuchtaugen vorn (unten), Sanduhr-Zeichen auf dem Rücken
  SP.en_spinner = mkSpr(16, 16, (u, v) => {
    for (const s of [-1, 1]) if (Math.hypot(u - s * 0.12, v - 0.52) < 0.08) return { h: 7, c: '#8fe8ff' };
    const abd = ell(u, v, 0, -0.12, 0.46, 0.5, 6),
      head = ell(u, v, 0, 0.42, 0.26, 0.22, 5);
    if (abd > 3 && Math.abs(u) < 0.05 + Math.abs(v + 0.12) * 0.35 && Math.abs(v + 0.12) < 0.3)
      return { h: abd, c: '#bff6ff' };
    let leg = 0;
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        // Knie nach außen oben, Fuß weiter außen: zwei Glieder je Bein
        const ky = -0.45 + i * 0.3,
          kx = s * 0.72,
          fx = s * 0.97,
          fy = ky + 0.25 + i * 0.05,
          d = Math.min(artSegD(u, v, s * 0.3, ky * 0.6, kx, ky - 0.12), artSegD(u, v, kx, ky - 0.12, fx, fy));
        if (d < 0.065) leg = Math.max(leg, 2.5);
      }
    return Un(Pt(abd, RAMP.frost, { t: v < -0.4 ? 1 : 0 }), Pt(head, RAMP.ice), Pt(leg, RAMP.ice, { t: 1 }));
  });

  // Spiegelkristall: hohe Sechskant-Säule mit Spiegelfacetten und hellem Lichtstreif (wirft im Spiel Schüsse zurück)
  SP.en_mirror = mkSpr(14, 18, (u, v) => {
    const h = artFacet(u, v * 0.62, 6, 0.95, Math.PI / 2) * 12;
    if (h <= 0) return null;
    if (Math.abs(u) < 0.07 && Math.abs(v) < 0.45) return { h: h + 1, c: '#e6fbff' };
    const sheen = Math.abs(u * 0.9 + v * 0.45 + 0.15) < 0.1;
    return Pt(h, Math.abs(u) > 0.45 ? RAMP.ice : RAMP.frost, { t: sheen ? 2 : 0 });
  });

  // Kometenbrocken: dunkles Kometengestein mit Eiskappen und einem glimmenden Riss
  SP.en_comet = mkSpr(20, 20, (u, v) => {
    const h = ell(u, v, 0, 0, 0.95, 0.9, 8) * (0.7 + 0.5 * vnoise(u * 4 + 21, v * 4 + 3));
    if (h <= 0) return null;
    if (h > 3 && Math.abs(vnoise(u * 3 + 5, v * 3 + 1) - 0.5) < 0.03) return { h, c: '#8fe8ff' };
    if (vnoise(u * 5 + 7, v * 5 + 13) > 0.58 && v < 0.3) return Pt(h + 1, RAMP.frost, { t: 1 });
    return Pt(h, RAMP.steel2, { t: -1 });
  });

  // Gletscherkrabbe (Mini-Boss): Eispanzer mit Kristallzacken, zwei Scheren vorn, Stielaugen.
  // Offen: Panzer klafft in der Mitte auf, darunter leuchtet das Herz; Scheren gespreizt.
  const crab = open => (u, v) => {
    // Stielaugen
    for (const s of [-1, 1]) {
      if (Math.hypot(u - s * 0.16, v - 0.42) < 0.06) return { h: 16, c: '#8fe8ff' };
      if (artSegD(u, v, s * 0.1, 0.25, s * 0.16, 0.4) < 0.03) return Pt(12, RAMP.ice);
    }
    // Panzer mit Zacken am Rand (Winkel-Säge)
    const ang = Math.atan2(v + 0.15, u),
      rim = 1 + 0.08 * Math.max(0, Math.cos(ang * 11)),
      shell = ell(u / rim, v / rim, 0, -0.15, 0.62, 0.56, 14);
    if (open && shell && Math.abs(u) < 0.07 + (0.12 * (0.4 - v)) / 0.9 && v < 0.3) {
      const k = 1 - Math.abs(u) / 0.2;
      return { h: 4, c: k > 0.55 ? '#f0fdff' : '#8fe8ff' };
    }
    // Scheren: zwei Backen, offen weiter gespreizt
    let claw = null;
    for (const s of [-1, 1]) {
      const cx = s * 0.56,
        cy = 0.55,
        gap = open ? 0.9 : 0.3,
        body = ell(u, v, cx, cy, 0.3, 0.3, 9),
        // Keil von der Scherenmitte nach vorn: die Lücke zwischen den beiden Backen
        cut = v > cy - 0.05 && Math.abs(u - cx) < (v - cy + 0.05) * gap;
      if (body && !cut) claw = Pt(body, RAMP.frost, { t: Math.abs(u - cx) < 0.06 ? -1 : 0 });
      // Arm zur Schere
      if (!claw && artSegD(u, v, s * 0.35, 0.1, cx, cy - 0.1) < 0.07) claw = Pt(6, RAMP.ice);
    }
    // Beine: drei je Seite
    let leg = null;
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const ky = -0.5 + i * 0.25;
        if (
          Math.min(
            artSegD(u, v, s * 0.5, ky, s * 0.82, ky - 0.2),
            artSegD(u, v, s * 0.82, ky - 0.2, s * 0.98, ky + 0.05)
          ) < 0.045
        )
          leg = Pt(4, RAMP.ice, { t: 1 });
      }
    // Platten auf dem Panzer: Facetten-Muster und eisige Grate
    const plate = shell
      ? Pt(shell, (Math.floor((u + 1) * 4) + Math.floor((v + 1) * 3)) % 2 ? RAMP.frost : RAMP.ice)
      : null;
    return Un(plate, claw, leg);
  };
  // Anbauten der Gletscherkrabbe (ab v0.4.36): drei lange Stelzbeine je Seite mit Eisdornen an den Gelenken
  // und Spitzen aus Kerneis, dazu ein Kamm aus Eisnadeln, der vom Panzerrücken nach hinten (oben) ragt
  const crabExtra = (u, v) => {
    let best = null;
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const ky = -0.5 + i * 0.3,
          leg = sprLimb(u, v, [[s * 0.55, ky], [s * 0.86, ky - 0.26], [s * 0.99, ky + 0.14]], 0.05, 5, 0.3);
        if (leg) best = Un(best, Pt(leg.h, leg.t > 0.75 ? RAMP.ice : RAMP.frost, { t: leg.t > 0.75 ? 1 : 0 }));
        // Eisdorn am Kniegelenk
        best = Un(best, Pt(artShard(u, v, s * 0.86, ky - 0.26, -Math.PI / 2 + s * 0.5, 0.2, 0.05, 6), RAMP.frost, { t: 1 }));
      }
    // Eisnadelkamm: sieben Nadeln, in der Mitte am längsten
    for (let i = -3; i <= 3; i++) {
      const sh = artShard(u, v, i * 0.09, -0.45, -Math.PI / 2 + i * 0.16, 0.55 - Math.abs(i) * 0.06, 0.05, 10);
      if (sh) best = Un(best, sh > 6 ? { h: sh, c: '#d4f2ff' } : Pt(sh, RAMP.ice, { t: 1 }));
    }
    return best;
  };
  const crabBig = open => sprGrow(crab(open), { kx: 0.76, ky: 0.74, oy: 0.08 }, crabExtra);
  SP.en_crab = mkSpr(68, 52, crabBig(0));
  SP.en_crabOpen = mkSpr(68, 52, crabBig(1));

  // Kryokoloss: alter Leib mit Eisnadelkamm, Hauern und Krallen (cryoFullPx oben)
  SP.cryoBody = mkSpr(152, 124, cryoFullPx);
  // Eispanzer über dem Kern: dicke Facettenkuppel mit Rissen. Angetaut: flacher, glühende Risse, Tropfen.
  const shell = thaw => (u, v) => {
    const f = artFacet(u, v, 8, 0.98, Math.PI / 8),
      d = ell(u, v, 0, 0, 0.98, 0.98, 1);
    if (f <= 0 || !d) return null;
    const h = Math.min(f * 16, 12) * (thaw ? 0.55 : 1) + 2,
      crack = Math.abs(vnoise(u * 3 + 9, v * 3 + 2) - 0.5) < (thaw ? 0.045 : 0.02);
    if (crack) return thaw ? { h, c: Math.hypot(u, v) < 0.5 ? '#ffd27a' : '#f07a24' } : Pt(h, RAMP.ice, { t: -2 });
    // Angetaut: Schmelzwasser-Tropfen am unteren Rand
    if (thaw && v > 0.55 && Math.abs(Math.sin(u * 14)) < 0.25) return Pt(h, RAMP.ice, { t: 1 });
    return Pt(h, thaw ? RAMP.ice : RAMP.frost, { t: thaw ? -1 : 0 });
  };
  SP.cryoShell = mkSpr(44, 40, shell(0));
  SP.cryoShellThaw = mkSpr(44, 40, shell(1));
  // Kern: glutheißes Herz im Eis (Schwachstelle), Ring aus dunklen Kristallen
  SP.cryoCore = mkSpr(24, 24, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.3) return { h: 9, c: r < 0.16 ? '#fff4c8' : '#ffd27a' };
    if (r < 0.55) return { h: 8, c: r < 0.43 ? '#ffb46a' : '#f07a24' };
    if (r > 0.97) return null;
    return Pt(artFacet(u, v, 7, 1.05, 0.2) * 10, RAMP.ice, { t: -1 });
  });

  // Hindernisse (ab v0.5.25 Schwarzeis): Eisbrocken (klein und groß), Fracht im Eisblock, Schrankenglied
  SP.rockI = mkSpr(24, 24, rimeRock(1.3, 11));
  SP.rockXLI = mkSpr(48, 48, (u, v) => {
    // Großer Brocken: zwei verwachsene Blöcke
    const a = rimeRock(2.1, 16)(u * 1.15 + 0.12, v * 1.15 + 0.1),
      b = rimeRock(0.4, 13)((u - 0.42) * 1.9, (v - 0.4) * 1.9);
    return Un(a, b);
  });
  SP.crateice = mkSpr(16, 16, (u, v) => {
    // Eingefrorene Kapsel: gelb-schwarze Fracht schimmert durch dunkles Eis, Reif an den Kanten
    const ice = artBox(u, v, 0.92, 0.92, 6);
    if (!ice) return null;
    if (Math.abs(u) < 0.32 && Math.abs(v) < 0.5) {
      const stripe = Math.floor((u + v + 2) * 4) % 2;
      return Pt(ice - 1, stripe ? RAMP.hazard : RAMP.metal, { t: -2 });
    }
    if (Math.abs(u) > 0.78 || Math.abs(v) > 0.78) return Pt(ice, RAMP.frost, { t: -1 });
    return Pt(ice, RAMP.rime, { t: Math.abs(u - v) < 0.12 ? 2 : 1 });
  });
  // Schrankenglied: zwei gezackte Säulen aus Schwarzeis je Glied mit fahler Spitze, kachelt nahtlos (Periode 1 in u)
  SP.gateice = mkSpr(16, 16, (u, v) => {
    const p = (((u + 1) % 1) + 1) % 1,
      col = 0.5 - Math.abs(p - 0.5), // 0 an der Fuge, 0.5 in der Säulenmitte
      jag = Math.abs(((v * 3 + 3) % 1) - 0.5) * 0.12; // Zacken an den Seiten
    if (Math.abs(v) > 0.95 - (0.5 - col) * 0.7 || col < 0.08 + jag) return null;
    if (Math.abs(v) > 0.7) return Pt(3 + col * 12, RAMP.frost, { t: 0 });
    // kalter Kern: schmaler eisblauer Streifen in der Säulenmitte
    if (col > 0.45) return { h: 3 + col * 14, c: '#7fe8ff' };
    return Pt(3 + col * 14 - Math.abs(v) * 3, RAMP.rime, { t: 1 });
  });
  // Trümmer: Eissplitter mit Glanzpunkt
  const four = fn => [0, 1, 2, 3].map(fn);
  SP.debrisI = four(f =>
    pfxChunk(f + 24, RAMP.frost, RAMP.ice, (u, v) => (Math.hypot(u + 0.25, v + 0.25) < 0.14 ? '#f2faff' : null))
  );
}

/* ---------- Schiffsfriedhof ---------- */

/* ---------- Totenadmiral (Endboss Schiffsfriedhof), ab v0.5.9: Geisterflaggschiff ----------
   Der alte Rumpf (admHullPx, 128 × 96) bleibt in der Mitte, Trefferzonen und Schwachstellen-Plätze gleich.
   Dazu kommen ein gezahnter Rammsporn am Bug, nackte Spanten, die aus der abgerissenen rechten Seite ragen,
   ein abgeknickter Antennenmast links und zerfetzte Sonnensegel an zwei Masten am Heck. Was sich bewegt
   (Schwelbrände in den Durchschüssen, bleiche Geisterflammen aus den Triebwerken, baumelnde Kabel mit Funken,
   sterbende Positionslichter), zeichnet drawAdmiralWreck in js/grave.js an den Stellen aus ADM_WRECK. */

/**
 * Lage der beweglichen Teile, in Sprite-Einheiten des ganzen Bilds (u, v von -1 bis 1, Bild 164 × 124).
 * fire: Schwelbrände (Durchschüsse), engine: Triebwerksdüsen am Heck, cable: Kabelenden (Spanten, Mast),
 * nav: Positionslichter an Mastspitzen.
 */
const ADM_WRECK = {
  fire: [
    [0.43, -0.25],
    [-0.4, 0.02],
    [0.14, 0.39],
    [-0.56, -0.39]
  ],
  engine: [
    [-0.14, -0.72],
    [0, -0.72],
    [0.14, -0.72]
  ],
  cable: [
    [0.8, -0.42],
    [0.88, -0.22],
    [0.74, -0.04],
    [-0.95, -0.62]
  ],
  nav: [
    [-0.97, -0.64],
    [-0.4, -0.96],
    [0.32, -0.96]
  ]
};
/** Nackte Spanten an der abgerissenen rechten Seite: Fuß (u, v) und Ende (u, v) im ganzen Bild. */
const ADM_RIBS = [
  [0.5, -0.46, 0.82, -0.42],
  [0.5, -0.3, 0.9, -0.22],
  [0.5, -0.14, 0.78, -0.04],
  [0.48, 0.02, 0.66, 0.1]
];
/** Zerfetzte Sonnensegel am Heck: Mastfuß (u, v), Mastspitze (u, v), Segelbreite (zur Mitte hin). */
const ADM_SAILS = [
  [-0.26, -0.6, -0.4, -0.97, -0.36],
  [0.22, -0.6, 0.32, -0.97, 0.3]
];

const ADM_HOLES = [
  [0.55, -0.32, 0.08],
  [-0.52, 0.02, 0.06],
  [0.18, 0.5, 0.045],
  [-0.72, -0.5, 0.05],
  [0.08, -0.62, 0.04]
];

/**
 * Alter Rumpf des Totenadmirals (128 × 96): totes Flaggschiff von oben, Bug unten. Langer Mittelrumpf mit
 * Aufbau, zwei Seitenflügel (der rechte abgerissen), einige Durchschüsse mit Brandrand, Fensterreihen an den
 * Flügelkanten (fast alle erloschen). Brücke, Geschütze und Schwachstellen setzt das Spiel darauf.
 */
function admHullPx(u, v) {
  // Triebwerksdüsen am Heck (oben)
  for (const s of [-1, 0, 1])
    if (v < -0.84 && Math.hypot((u - s * 0.18) * 1.3, v + 0.9) < 0.09) return { h: 6, c: s ? '#1b2328' : '#3a1f14' };
  // Mittelrumpf: hinten gerade, vorn zur Spitze verjüngt
  const spineW = v < 0.25 ? 0.26 : 0.26 * (1 - (v - 0.25) / 0.73),
    spine = v > -0.86 && v < 0.98 && Math.abs(u) < spineW ? Math.min((spineW - Math.abs(u)) * 70, 12) + 4 : 0;
  // Flügel: von hinten bis zur Mitte breit, dann schräg zum Rumpf; rechts abgerissen (gezackte Kante)
  const tear = 0.66 + 0.12 * vnoise(v * 9 + 3, 1.5),
    wingW = v < -0.78 ? 0 : v < 0.05 ? 0.94 : 0.94 - (v - 0.05) * 1.5,
    wingEdge = u > 0 ? Math.min(wingW, tear) : wingW,
    wing = Math.abs(u) < wingEdge ? Math.min((wingEdge - Math.abs(u)) * 40, 6) + 2 : 0;
  // Aufbau auf dem Rücken (Sockel der Brücke)
  const deck = artBox(u, v + 0.25, 0.16, 0.3, 1) * 6;
  if (!spine && !wing) return null;
  // Durchschüsse: Loch mit ausgefranstem Rand, darum verbrannter Lack
  for (const [hx, hy, hr] of ADM_HOLES) {
    const d = Math.hypot(u - hx, (v - hy) * 1.3),
      rr = hr * (0.8 + 0.4 * artJag(u - hx, v - hy, hx * 10 + 3, 7));
    if (d < rr) return null;
    if (d < rr * 1.9 && vnoise(u * 20, v * 20) > (d - rr) / rr - 0.2)
      return Pt(Math.max(spine, wing) - 1, RAMP.scorch, { t: -1 });
  }
  // Abrisskante rechts: verbogenes Metall
  if (u > 0 && Math.abs(u - tear) < 0.03 && wing) return Pt(wing + 1, RAMP.scorch, { t: 1 });
  const h = Math.max(spine, wing) + deck;
  // Fensterreihe entlang der Flügelkante, fast alle tot
  if (!spine && wing && Math.abs(wingEdge - Math.abs(u) - 0.07) < 0.018 && Math.floor((v + 1) * 22) % 2) {
    const lit = hash(Math.floor((v + 1) * 22), u > 0 ? 5 : 6) > 0.85;
    return lit ? { h, c: '#ffb02e' } : Pt(h, RAMP.hull, { t: -3 });
  }
  // Plattenfugen und leicht unterschiedlich helle Platten
  const pc = Math.floor((u + 1) * 4),
    pr = Math.floor((v + 1) * 3),
    seam = Math.abs(((u + 1) * 4) % 1) < 0.025 || Math.abs(((v + 1) * 3) % 1) < 0.02,
    tone = hash(pc, pr + 40) > 0.7 ? 1 : hash(pc, pr + 41) < 0.2 ? -1 : 0;
  // Drehkränze für die Geschütze (admTurret) auf den Flügeln: dunkler Ring
  for (const [mx, my] of [
    [-0.48, -0.45],
    [0.42, -0.5],
    [-0.5, 0.05]
  ])
    if (Math.abs(Math.hypot(u - mx, (v - my) * 1.33) - 0.1) < 0.018) return Pt(h, RAMP.hull, { t: -2 });
  // Längsrippen auf dem Mittelrumpf
  const rib = spine && Math.abs(Math.abs(u) - 0.13) < 0.015;
  return Pt(h, RAMP.hull, { t: seam || rib ? -1 : tone });
}

/**
 * Ganzes Geisterflaggschiff (164 × 124): alter Rumpf in der Mitte, dazu der Rammsporn mit Zähnen am Bug, die
 * nackten Spanten (ADM_RIBS), ein abgeknickter Antennenmast links und zwei Heckmasten mit zerfetzten
 * Sonnensegeln (ADM_SAILS). Das höchste Teil gewinnt, darum liegen Segel unter dem Rumpf, Sporn darüber.
 */
const admFullPx = sprGrow(admHullPx, { kx: 128 / 164, ky: 96 / 124, hk: 1 }, (u, v) => {
  let best = null;
  const take = p => {
    if (p && (!best || p.h > best.h)) best = p;
  };
  // Rammsporn: langer Keil vom Bug nach vorn, Zähne seitlich schräg nach hinten
  const ram = sprSpike(u, v, 0, 0.5, 0, 0.99, 0.12, 12);
  if (ram) take(Pt(ram + 6, RAMP.hull, { t: Math.abs(u) < 0.012 ? 1 : 0 }));
  for (const ty of [0.64, 0.75, 0.86])
    for (const s of [-1, 1]) {
      const tip = [s * (0.15 - (ty - 0.64) * 0.4), ty - 0.1],
        h = sprSpike(u, v, s * 0.03, ty, tip[0], tip[1], 0.04, 8),
        rust = Math.hypot(u - tip[0], v - tip[1]) < 0.05; // nur die Spitzen rostig verbrannt
      if (h) take(Pt(h + 7, rust ? RAMP.scorch : RAMP.hull, { t: 1 }));
    }
  // Nackte Spanten: schmale Träger mit dunklen Querstreben, ausgefranstes Ende
  for (const [x0, y0, x1, y1] of ADM_RIBS) {
    const [d, t] = sprSegT(u, v, x0, y0, x1, y1);
    if (d < 0.022 && t < 0.97) take(Pt(4 - d * 60, t > 0.75 ? RAMP.scorch : RAMP.hull, { t: (t * 9) % 1 < 0.2 ? -2 : 0 }));
  }
  // Antennenmast links: Stange nach außen, am Ende abgeknickt, zwei Querstreben
  const m1 = sprSegT(u, v, -0.72, -0.36, -0.9, -0.52),
    m2 = sprSegT(u, v, -0.9, -0.52, -0.97, -0.66);
  if (m1[0] < 0.018 || m2[0] < 0.015) take(Pt(5, RAMP.metal, { t: 1 }));
  for (const k of [0.35, 0.7]) {
    const cx = -0.72 - 0.18 * k,
      cy = -0.36 - 0.16 * k;
    if (sprSegT(u, v, cx - 0.04, cy + 0.05, cx + 0.04, cy - 0.05)[0] < 0.012) take(Pt(5, RAMP.metal));
  }
  // Heckmasten mit zerfetzten Sonnensegeln: dunkle Zellen mit Rahmen, Löcher und ein ausgefranster Rand
  for (const [x0, y0, x1, y1, w] of ADM_SAILS) {
    const [d, t] = sprSegT(u, v, x0, y0, x1, y1);
    if (d < 0.016) take(Pt(6, RAMP.metal, { t: 1 }));
    // Segel spannt sich vom Mast nach außen (w) zwischen 12 % und 90 % der Mastlänge
    const tm = (v - y0) / (y1 - y0), // Lage entlang des Masts nach der Höhe
      mx = x0 + (x1 - x0) * tm,
      off = (u - mx) / w; // 0 am Mast, 1 am freien Rand
    if (tm > 0.12 && tm < 0.9 && off > 0.04 && off < 1) {
      const torn = vnoise(u * 14 + x0 * 9, v * 14) > 0.62 || off > 0.6 + 0.35 * vnoise(v * 18 + 4, x0 * 5);
      if (!torn) {
        const grid = (off * 6) % 1 < 0.15 || (tm * 10) % 1 < 0.15;
        take(Pt(2, grid ? RAMP.metal : RAMP.glass1, { t: grid ? 0 : -2 }));
      }
    }
  }
  return best;
});

/** Erzeugt Gegner, Mini-Boss, Boss-Teile, Hindernisse und Trümmer des Schiffsfriedhofs. */
function buildGraveSprites() {
  // Bergungsdrohne: kantiger Körper mit Warnstreifen, Greifzangen vorn (unten), Scheinwerfer in der Mitte
  SP.en_salv = mkSpr(14, 12, (u, v) => {
    if (Math.hypot(u, v - 0.3) < 0.16) return { h: 7, c: Math.hypot(u, v - 0.3) < 0.08 ? '#fffbe8' : '#ffe8a0' };
    for (const s of [-1, 1])
      if (artSegD(u, v, s * 0.35, 0.5, s * 0.2, 0.95) < 0.09 || artSegD(u, v, s * 0.2, 0.95, s * 0.05, 0.85) < 0.07)
        return Pt(3, RAMP.metal, { t: 1 });
    const body = artBox(u, v + 0.15, 0.9, 0.62, 5);
    if (!body) return null;
    const stripe = v < -0.45 && Math.floor((u + v + 2) * 4) % 2;
    return Pt(body, stripe ? RAMP.hazard : RAMP.hull, { t: Math.abs(u) > 0.7 ? -1 : 0 });
  });

  // Wiederhochfahrender Geschützturm: verkohlter Sockel, Doppellauf nach unten; aus = dunkle Linse, an = rotes Auge
  const turret = on => (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.2) return on ? { h: 8, c: r < 0.1 ? '#ffd0c8' : '#ff3b48' } : Pt(7, RAMP.hull, { t: -2 });
    for (const s of [-1, 1])
      if (Math.abs(u - s * 0.17) < 0.07 && v > 0.1 && v < 0.98) return Pt(6, RAMP.metal, { t: v > 0.85 ? -2 : 0 });
    const base = ell(u, v, 0, 0, 0.92, 0.92, 6);
    if (!base) return null;
    const burnt = vnoise(u * 4 + 3, v * 4 + 8) > 0.55;
    return Pt(base, burnt ? RAMP.scorch : RAMP.hull, { t: Math.abs(r - 0.6) < 0.05 ? -2 : 0 });
  };
  SP.en_dturret = mkSpr(16, 16, turret(0));
  SP.en_dturretOn = mkSpr(16, 16, turret(1));

  // Treibmine: Kugel mit sechs Stacheln und rotem Blinklicht oben
  SP.en_dmine = mkSpr(10, 10, (u, v) => {
    if (Math.hypot(u + 0.15, v + 0.2) < 0.15) return { h: 6, c: '#ff3b48' };
    let spike = 0;
    for (let k = 0; k < 6; k++) spike = Math.max(spike, artShard(u, v, 0, 0, k * (TAU / 6) + 0.3, 0.98, 0.16, 4));
    return Un(Pt(ell(u, v, 0, 0, 0.62, 0.62, 5), RAMP.scorch), Pt(spike, RAMP.metal));
  });

  // Enterkapsel: spitze Kapsel mit Bohrkopf vorn (unten), Bernsteinfenster, Triebwerk hinten (oben)
  SP.en_boarder = mkSpr(12, 16, (u, v) => {
    if (v > 0.55) {
      // Bohrkopf: Kegel mit schrägen Rillen
      const half = 0.55 * (1 - (v - 0.55) / 0.45);
      if (Math.abs(u) > half) return null;
      return Pt(4 * (1 - Math.abs(u) / (half + 0.01)) + 1, RAMP.steel, { t: Math.floor((u + v) * 8) % 2 ? -1 : 1 });
    }
    if (v < -0.85 && Math.abs(u) < 0.3) return { h: 3, c: '#ffb02e' };
    if (Math.abs(u) < 0.22 && Math.abs(v + 0.05) < 0.15) return { h: 7, c: '#ffd27a' };
    const body = ell(u, v, 0, -0.1, 0.8, 0.75, 6);
    return Pt(body, Math.abs(v - 0.4) < 0.08 ? RAMP.hazard : RAMP.scorch);
  });

  // Abschleppkreuzer (Mini-Boss): breiter Rumpf mit Warnstreifen, zwei Triebwerke hinten (oben),
  // Kranausleger in der Mitte vorn (der Haken hängt im Spiel an einer Kette darunter), Scheinwerfer vorn
  const towBody = (u, v) => {
    for (const s of [-1, 1]) {
      if (Math.hypot((u - s * 0.84) * 1.7, v - 0.48) < 0.11) return { h: 9, c: '#fffbe8' };
      if (Math.abs(u - s * 0.55) < 0.14 && v < -0.78) return { h: 6, c: '#ffb02e' };
    }
    // Kranausleger: Gitter mit zwei Holmen und Querstreben
    if (Math.abs(u) < 0.08 && v > 0.3) {
      const rail = Math.abs(Math.abs(u) - 0.06) < 0.025,
        brace = Math.abs(((v * 6) % 1) - 0.5) < 0.12;
      return rail || brace ? Pt(10, RAMP.hazard) : null;
    }
    // Brücke mit Bernsteinfenstern
    if (Math.abs(v + 0.15) < 0.06 && Math.abs(u) < 0.22 && Math.floor((u + 1) * 20) % 2) return { h: 11, c: '#ffd27a' };
    const bridge = artBox(u, v + 0.15, 0.26, 0.28, 10),
      hull = artBox(u, v, 0.98, 0.62, 7),
      eng = Math.max(artBox(u - 0.55, v + 0.65, 0.18, 0.3, 6), artBox(u + 0.55, v + 0.65, 0.18, 0.3, 6));
    const edge = Math.abs(v) > 0.45 && Math.abs(u) < 0.9 && Math.floor((u * 2 + v + 4) * 5) % 2;
    return Un(
      Pt(hull, edge ? RAMP.hazard : RAMP.hull, {
        t: Math.abs(((u + 1) * 4) % 1) < 0.04 ? -1 : hash(Math.floor((u + 1) * 4), 3) > 0.6 ? 1 : 0
      }),
      Pt(bridge, RAMP.hull, { t: 1 }),
      Pt(eng, RAMP.metal)
    );
  };
  // Anbauten des Abschleppkreuzers (ab v0.4.36): Geschützkasematten an beiden Flanken mit Doppelrohren nach vorn
  // (unten), Antennenmasten mit roten Positionslichtern hinten (oben) und Rammsporne an den Bugecken
  const towExtra = (u, v) => {
    let best = null;
    for (const s of [-1, 1]) {
      // Kasematte: gepanzerter Kasten außen am Rumpf, Warnstreifen an der Vorderkante
      const cas = artBox(u - s * 0.86, v - 0.02, 0.13, 0.34, 8);
      if (cas) best = Pt(cas, v > 0.26 ? RAMP.hazard : RAMP.hull, { t: Math.abs(u - s * 0.86) > 0.09 ? -1 : 1 });
      for (const gx of [0.82, 0.9]) if (Math.abs(u - s * gx) < 0.022 && v > 0.2 && v < 0.82) best = Un(best, Pt(9, RAMP.metal, { t: 1 }));
      // Antennenmast mit Positionslicht
      if (Math.abs(u - s * 0.3) < 0.015 && v < -0.6 && v > -0.95) best = Un(best, Pt(9, RAMP.steel));
      if (Math.hypot((u - s * 0.3) * 2.2, v + 0.95) < 0.06) best = Un(best, { h: 10, c: '#ff3b30' });
      // Rammsporn an der Bugecke
      best = Un(best, Pt(sprSpike(u, v, s * 0.66, 0.6, s * 0.76, 0.99, 0.07, 6), RAMP.steel, { t: 1 }));
    }
    return best;
  };
  SP.en_tow = mkSpr(72, 44, sprGrow(towBody, { kx: 0.78, ky: 0.74, oy: -0.05 }, towExtra));
  // Abschlepphaken: Schaft mit Öse oben und drei gebogenen Zinken unten
  SP.en_towHook = mkSpr(12, 16, (u, v) => {
    if (Math.abs(Math.hypot(u, v + 0.8) - 0.15) < 0.07) return Pt(3, RAMP.metal);
    if (Math.abs(u) < 0.12 && v > -0.65 && v < 0.3) return Pt(4, RAMP.hazard, { t: Math.abs(u) > 0.07 ? -1 : 0 });
    for (const s of [-1, 0, 1]) {
      // Zinke: Bogen nach außen und wieder nach innen
      const cx = s * 0.4,
        d = Math.abs(Math.hypot(u - cx * 0.6, v - 0.35) - 0.45);
      if (d < 0.08 && v > 0.3 && (s == 0 ? Math.abs(u) < 0.1 : Math.sign(u) == s)) return Pt(4, RAMP.steel);
    }
    return null;
  });

  // Totenadmiral: alter Rumpf mit Rammsporn, Spanten, Mast und Sonnensegeln (admFullPx oben)
  SP.admBody = mkSpr(164, 124, admFullPx);
  // Kommandobrücke: gestufter Turm, geisterhaft grüne Sichtfenster vorn, Antennenmast
  SP.admBridge = mkSpr(32, 24, (u, v) => {
    if (Math.abs(v - 0.45) < 0.08 && Math.abs(u) < 0.55)
      return { h: 9, c: Math.floor((u + 1) * 9) % 3 ? '#7fffd0' : '#2a6a58' };
    if (Math.abs(u + 0.5) < 0.05 && v < -0.2) return Pt(10, RAMP.metal);
    return Un(
      Pt(artBox(u, v, 0.92, 0.85, 6), RAMP.hull, { t: 1 }),
      Pt(artBox(u, v + 0.15, 0.6, 0.5, 9), RAMP.hull, { t: 1 })
    );
  });
  // Schwachstelle (nur im Lichtkegel sichtbar): offener Reaktorschacht mit Gitter, fahl grün glühend
  SP.admWeak = mkSpr(16, 16, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.55) {
      const bar = Math.abs(u) < 0.06 || Math.abs(v) < 0.06;
      if (bar) return Pt(5, RAMP.metal);
      return { h: 2, c: r < 0.3 ? '#e8fff4' : '#7fffd0' };
    }
    return Pt(ell(u, v, 0, 0, 0.95, 0.95, 6), RAMP.scorch, { t: r > 0.8 ? -1 : 0 });
  });
  // Geschützturm des Admirals: runder Drehkranz, zwei schwere Läufe nach unten
  SP.admTurret = mkSpr(16, 16, (u, v) => {
    for (const s of [-1, 1])
      if (Math.abs(u - s * 0.2) < 0.09 && v > 0 && v < 0.98) return Pt(7, RAMP.steel, { t: v > 0.85 ? -2 : 0 });
    if (Math.hypot(u, v + 0.05) < 0.18) return Pt(9, RAMP.hull, { t: 1 });
    return Pt(ell(u, v, 0, -0.05, 0.9, 0.85, 6), RAMP.hull, { t: Math.abs(Math.hypot(u, v) - 0.55) < 0.05 ? -2 : 0 });
  });

  // Hindernisse: Rumpfstücke (klein und groß), Bergungscontainer, Schrankenglied als Gitterträger
  const hullChunk = (seed, hh, big) => (u, v) => {
    // Umriss: Vieleck mit wenigen, harten Ecken (gerissene Platte)
    const seg = big ? 7 : 5,
      t = ((Math.atan2(v, u) / TAU + 1) % 1) * seg,
      i = Math.floor(t),
      f = t - i,
      r0 = 0.72 + 0.24 * hash(seed * 31 + i, 5),
      r1 = 0.72 + 0.24 * hash(seed * 31 + ((i + 1) % seg), 5),
      // Gerade Kante zwischen zwei Ecken (statt weicher Sterne)
      a0 = (i / seg) * TAU,
      a1 = ((i + 1) / seg) * TAU,
      x0 = Math.cos(a0) * r0,
      y0 = Math.sin(a0) * r0,
      x1 = Math.cos(a1) * r1,
      y1 = Math.sin(a1) * r1,
      side = (x1 - x0) * (v - y0) - (y1 - y0) * (u - x0),
      len = Math.hypot(x1 - x0, y1 - y0),
      inside = side / len; // Abstand nach innen von der Kante
    if (inside <= 0 || f < 0) return null;
    const h = Math.min(inside * hh * 4, hh);
    if (inside < 0.07) return Pt(h, RAMP.scorch, { t: -1 }); // verbrannte Bruchkante
    // Spant quer über die Platte, beim großen Stück dazu eine Reihe Nieten
    if (Math.abs(v - 0.1 - u * 0.2) < 0.06) return Pt(h + 3, RAMP.metal, { t: 1 });
    if (big && Math.abs(v + 0.35 - u * 0.2) < 0.03 && Math.abs((((u + 1) * 8) % 1) - 0.5) < 0.2)
      return Pt(h + 1, RAMP.metal, { t: 1 });
    const seam = Math.abs(((u + 1) * (big ? 4 : 2.5)) % 1) < 0.04;
    return Pt(h, RAMP.hull, { t: seam ? -1 : 0 });
  };
  SP.rockG = mkSpr(24, 24, hullChunk(3, 8, 0));
  SP.rockXLG = mkSpr(48, 48, hullChunk(5, 14, 1));
  SP.crategrave = mkSpr(16, 16, (u, v) => {
    if (Math.hypot(u - 0.55, v + 0.55) < 0.13) return { h: 7, c: '#ffb02e' };
    const box = artBox(u, v, 0.92, 0.8, 6),
      rib = Math.abs(((u + 1) * 3) % 1) < 0.12,
      stripe = Math.abs(v) > 0.55 && Math.floor((u - v + 4) * 4) % 2;
    return Pt(box, stripe ? RAMP.hazard : RAMP.scorch, { t: rib ? 1 : 0 });
  });
  // Gitterträger: Gurte oben und unten, Diagonalstreben dazwischen; Periode 1 in u, kachelt nahtlos
  SP.gategrave = mkSpr(16, 16, (u, v) => {
    if (Math.abs(v) > 0.9) return null;
    if (Math.abs(v) > 0.58) return Pt(5 - (Math.abs(v) - 0.58) * 6, RAMP.hull, { t: v > 0 ? -1 : 1 });
    const p = (((u + 1) % 1) + 1) % 1,
      diag = Math.min(Math.abs(p - (v + 0.58) / 1.16), Math.abs(1 - p - (v + 0.58) / 1.16));
    if (diag < 0.07 || p < 0.06 || p > 0.94) return Pt(3.5, vnoise(u * 4, v * 4) > 0.55 ? RAMP.scorch : RAMP.hull);
    return null;
  });
  // Trümmer: Rumpfstücke, eins mit Warnstreifen, eins mit glimmender Bruchstelle
  const four = fn => [0, 1, 2, 3].map(fn);
  SP.debrisG = four(f =>
    pfxChunk(f + 32, RAMP.hull, RAMP.scorch, (u, v, k) => {
      if (k == 1 && Math.abs(((u + v) * 3) % 1) < 0.35 && v < 0) return '#b38a18';
      if (k == 3 && Math.hypot(u - 0.2, v - 0.2) < 0.16) return '#ffb02e';
      return null;
    })
  );
}

/* ---------- Glutschmiede ---------- */

/** Glutfarbe für Lavaadern und Risse: k = 0 (dunkelrot, erkaltend) bis 1 (weißglühend). */
const artGlow = k => ['#4a120a', '#8a2412', '#d4481a', '#ff7a26', '#ffb84a', '#fff1c4'][clamp(Math.round(k * 5), 0, 5)];

/**
 * Lava-Riss im Gestein: schmale Linie im Rauschen (Höhenlinie bei 0.5). Liefert die Glut (0 bis 1)
 * oder 0, wenn (u, v) nicht auf einem Riss liegt. sc = Maßstab, w = halbe Rissbreite, seed verschiebt das Muster.
 */
function artVein(u, v, sc, w, seed) {
  const d = Math.abs(vnoise(u * sc + seed * 7.1, v * sc + seed * 3.3) - 0.5);
  return d < w ? 1 - d / w : 0;
}

/* ---------- Ambossfürst (Endboss Glutschmiede), ab v0.5.9: Schmiededämon ----------
   Der alte Rumpf (anvHullPx, 128 × 96) bleibt in der Mitte, Trefferzonen gleich. Dazu kommen zwei mächtige,
   geschmiedete Hörner, die von den Schultern nach oben außen schwingen (Spitzen weißglühend), eine Krone aus
   Eisendornen zwischen den Schloten und ein Glutmaul mit Rost im Amboss-Horn. Was sich bewegt (Flammen und
   Rauch aus den Schloten, pochende Lavaadern, flüssiges Eisen, das aus dem Glutmaul tropft), zeichnet
   drawAnvilForge in js/forge.js an den Stellen aus ANV_FORGE. */

/**
 * Lage der beweglichen Teile, in Sprite-Einheiten des ganzen Bilds (u, v von -1 bis 1, Bild 160 × 124).
 * stack: Schlotöffnungen, maw: Glutmaul (Mitte, halbe Breite), drip: Tropfstellen, horn: Hornspitzen,
 * vein: Stellen, an denen die Lavaadern pochen.
 */
const ANV_FORGE = {
  stack: [
    [-0.5, -0.62],
    [-0.3, -0.62],
    [0.3, -0.62],
    [0.5, -0.62]
  ],
  maw: [0, 0.5, 0.1],
  drip: [
    [-0.06, 0.56],
    [0.05, 0.56],
    [0, 0.75]
  ],
  horn: [
    [-0.96, -0.96],
    [0.96, -0.96]
  ],
  vein: [
    [-0.5, -0.2],
    [0.52, -0.25],
    [-0.3, 0.3],
    [0.34, 0.28]
  ]
};

/**
 * Alter Rumpf des Ambossfürsten (128 × 96): Schmiedekoloss von oben. Breite Schultern mit Schornsteinen (oben),
 * ein Amboss-Rumpf, der nach vorn (unten) in eine Hornspitze ausläuft, in der Mitte eine Mulde, in der
 * Brustpanzer und Kern sitzen. Im Amboss-Horn ein Glutmaul mit Rost (ab v0.5.9).
 */
function anvHullPx(u, v) {
  // Schornsteine: vier Schlote am Rücken, glühende Öffnungen
  for (const cx of [-0.62, -0.38, 0.38, 0.62]) {
    const ch = ell(u, v, cx, -0.78, 0.09, 0.14, 14);
    if (ch) {
      const hole = Math.hypot((u - cx) * 1.6, (v + 0.8) * 1.2);
      if (hole < 0.06) return { h: ch, c: artGlow(0.8) };
      if (hole < 0.09) return { h: ch, c: '#160b07' };
      return Pt(ch, RAMP.iron, { t: 1 });
    }
  }
  // Rumpf: Amboss-Silhouette (breit oben, Taille, Horn nach unten)
  const waist = v < -0.2 ? 0.96 : v < 0.35 ? 0.96 - (v + 0.2) * 0.75 : 0.55 - (v - 0.35) * 0.78;
  if (v < -0.72 || v > 0.98 || Math.abs(u) > waist) return null;
  const edge = waist - Math.abs(u),
    top = v + 0.72;
  let h = Math.min(edge * 40, 14, top * 40) + 6;
  // Mulde: ovale Vertiefung in der Mitte (dort sitzen Panzer und Kern)
  const pit = Math.hypot(u / 0.42, (v - 0.05) / 0.45);
  if (pit < 1) {
    if (pit > 0.88) return { h: h + 2, c: artGlow(0.3 + (pit - 0.88) * 3) };
    return Pt(h - (1 - pit) * 8, RAMP.basalt, { t: -1 });
  }
  // Wulst um die Mulde
  if (pit < 1.15) h += (1.15 - pit) * 18;
  // Schmiedeplatten mit Nieten, Lavaadern zwischen einzelnen Platten, Hitzefärbung zur Mulde hin
  const plate = artCell(u * 1.4, v, 0.32, 11);
  // Ab v0.5.22 etwas mehr glühende Fugen (wie Boden und Gegner der Glutschmiede)
  if (plate.e < 0.035)
    return plate.id > 0.45 ? { h, c: artGlow(0.35 + plate.id * 0.3) } : Pt(h - 1, RAMP.basalt, { t: -1 });
  // Nieten: einzelne helle Punkte nahe der Plattenkante
  if (plate.e > 0.1 && plate.e < 0.13 && hash(Math.floor(u * 22), Math.floor(v * 22)) > 0.88)
    return Pt(h + 1, RAMP.steel2, { t: 2 });
  // Glutmaul im Amboss-Horn (ab v0.5.9): Rost aus Querstäben, dahinter flüssiges Eisen
  if (Math.abs(u) < 0.13 && Math.abs(v - 0.62) < 0.08) {
    const bar = ((v + 1) * 50) % 2 < 0.8;
    return bar ? Pt(h + 1, RAMP.iron, { t: 1 }) : { h: h - 2, c: artGlow(0.75 - Math.abs(u) * 2) };
  }
  // Horn: helleres, abgewetztes Eisen; Schultern dunkler. Ab v0.5.22 eine Stufe dunkler (Obsidian der Glutschmiede)
  const worn = v > 0.45 && Math.abs(u) < 0.18 && edge > 0.1;
  return Pt(h + plate.e * 4, worn ? RAMP.steel2 : RAMP.iron, { t: (pit < 1.4 ? 1 : v < -0.45 ? -1 : 0) - 1 });
}

/**
 * Ganzer Ambossfürst (160 × 124): der alte Rumpf in der Mitte, dazu zwei geschmiedete Hörner (zwei Glieder,
 * damit sie sich nach oben krümmen, Querbänder wie gehämmerte Ringe, Spitzen weißglühend) und eine Krone aus
 * Eisendornen zwischen den Schloten.
 */
const anvFullPx = sprGrow(anvHullPx, { kx: 128 / 160, ky: 96 / 124, hk: 1 }, (u, v) => {
  let best = null;
  const take = p => {
    if (p && (!best || p.h > best.h)) best = p;
  };
  for (const s of [-1, 1]) {
    // Horn: vom Schulterrand schräg nach außen, dann steil nach oben zur Spitze
    const L = sprLimb(u, v, [[s * 0.6, -0.4], [s * 0.86, -0.62], [s * 0.96, -0.96]], 0.13, 10, 0.1);
    if (L) {
      const band = (L.t * 7) % 1 < 0.13,
        hot = L.t > 0.78; // Spitze glüht von der Schmiedehitze
      take(hot ? { h: L.h + 10, c: artGlow(0.45 + (L.t - 0.78) * 3) } : Pt(L.h + 10, band ? RAMP.steel2 : RAMP.iron, { t: band ? 1 : 0 }));
    }
    // Dornenkrone: kurze Eisendornen zwischen und neben den Schloten
    for (const [x0, len] of [
      [0.12, 0.26],
      [0.72, 0.2]
    ]) {
      const h = sprSpike(u, v, s * x0, -0.52, s * (x0 + 0.04), -0.52 - len, 0.05, 9);
      if (h) take(Pt(h + 12, RAMP.iron, { t: 1 }));
    }
    // Dornen an den schrägen Flanken des Amboss-Horns, nach außen vorn
    for (const [x0, y0] of [
      [0.378, 0.348],
      [0.284, 0.464],
      [0.192, 0.58]
    ]) {
      const h = sprSpike(u, v, s * x0, y0, s * (x0 + 0.13), y0 + 0.12, 0.045, 8);
      if (h) take(Pt(h + 10, RAMP.iron, { t: 1 }));
    }
  }
  const mid = sprSpike(u, v, 0, -0.52, 0, -0.9, 0.06, 10);
  if (mid) take(Pt(mid + 12, RAMP.iron, { t: 1 }));
  return best;
});

/** Erzeugt Gegner, Mini-Boss, Boss-Teile, Hindernisse und Trümmer der Glutschmiede. */
function buildForgeSprites() {
  // Schlackenkäfer: dicker Basaltpanzer in zwei Deckflügeln, glühende Fugen und Risse, Kopf mit Zangen vorn (unten)
  SP.en_slag = mkSpr(18, 16, (u, v) => {
    // Zangen: zwei gebogene Haken vor dem Kopf
    for (const s of [-1, 1])
      if (Math.abs(Math.hypot(u - s * 0.05, v - 0.62) - 0.3) < 0.07 && v > 0.62 && u * s > 0)
        return Pt(3, RAMP.iron, { t: 1 });
    // Beine: drei Paare, kurze Stummel seitlich
    for (const s of [-1, 1])
      for (const ly of [-0.4, 0, 0.35])
        if (artSegD(u, v, s * 0.6, ly, s * 0.95, ly + 0.12) < 0.07) return Pt(2, RAMP.basalt, { t: 1 });
    const head = ell(u, v, 0, 0.55, 0.32, 0.25, 5),
      shell = ell(u, v, 0, -0.12, 0.72, 0.68, 8);
    if (head > shell)
      return v > 0.62 && Math.abs(u) < 0.2 && Math.abs(u) > 0.08 ? { h: head, c: '#ffb84a' } : Pt(head, RAMP.iron);
    if (!shell) return null;
    // Mittelnaht der Deckflügel und Risse glühen; Glut nach innen heller
    if (Math.abs(u) < 0.04) return { h: shell, c: artGlow(0.55 + 0.4 * (1 - Math.abs(v + 0.1))) };
    const vein = artVein(u, v, 3.2, 0.045, 1);
    if (vein && shell > 3) return { h: shell, c: artGlow(vein * 0.8) };
    return Pt(shell, RAMP.basalt, { t: v < -0.5 ? 1 : 0 });
  });

  // Glutbrocken: kleiner Klumpen, außen dunkle Kruste, innen weißgelbe Glut
  SP.en_ember = mkSpr(6, 6, (u, v) => {
    const r = Math.hypot(u, v) / artJag(u, v, 4, 6);
    if (r > 1) return null;
    if (r < 0.45) return { h: 3, c: r < 0.25 ? '#fff1c4' : '#ffb84a' };
    return r < 0.7 ? { h: 2, c: '#ff7a26' } : Pt(2, RAMP.basalt, { t: 1 });
  });

  // Funkenwerfer: gedrungener Eisenkessel mit Kühlrippen, Düse nach unten, Glut in der Düsenöffnung
  SP.en_sparker = mkSpr(16, 16, (u, v) => {
    // Düse: Trichter nach unten
    if (v > 0.35 && v < 0.98 && Math.abs(u) < 0.18 + (v - 0.35) * 0.35) {
      if (v > 0.8 && Math.abs(u) < 0.1 + (v - 0.35) * 0.3) return { h: 4, c: v > 0.9 ? '#fff1c4' : '#ffb84a' };
      return Pt(5, RAMP.iron, { t: Math.abs(u) > 0.25 ? -1 : 1 });
    }
    const body = ell(u, v, 0, -0.15, 0.8, 0.72, 7);
    if (!body) return null;
    // Kühlrippen: Querrillen; Sichtfenster in der Mitte zeigt die Glut im Kessel
    if (Math.hypot(u, v + 0.15) < 0.2) return { h: body, c: Math.hypot(u, v + 0.15) < 0.11 ? '#ffd27a' : '#d4481a' };
    const fin = Math.abs((((u + 1) * 4.5) % 1) - 0.5) < 0.12 && Math.abs(u) > 0.3;
    return Pt(body + (fin ? 1 : 0), RAMP.iron, { t: fin ? 1 : v > 0.2 ? -1 : 0 });
  });

  // Lavaschlange: Kopf mit Krustenplatten, glühenden Augen und offenem Maul (unten); Glied als runde Krustenkugel
  SP.en_magma = mkSpr(14, 14, (u, v) => {
    const head = ell(u, v, 0, 0, 0.9, 0.95, 7);
    if (!head) return null;
    for (const s of [-1, 1]) if (Math.hypot(u - s * 0.38, v - 0.18) < 0.13) return { h: head + 1, c: '#fff1c4' };
    if (v > 0.5 && Math.abs(u) < 0.35 - (v - 0.5) * 0.4) return { h: head, c: artGlow(0.5 + v * 0.3) };
    const plate = artCell(u, v, 0.55, 6);
    if (plate.e < 0.08) return { h: head - 1, c: artGlow(0.35 + (1 - plate.e / 0.08) * 0.45) };
    return Pt(head + plate.e * 2, RAMP.basalt, { t: plate.id > 0.6 ? 1 : 0 });
  });
  SP.en_magmaSeg = mkSpr(10, 10, (u, v) => {
    const h = ell(u, v, 0, 0, 0.92, 0.92, 6);
    if (!h) return null;
    // Glühender Gürtel quer, Krustenschollen darauf
    if (Math.abs(v) < 0.12) return { h, c: artGlow(0.6 + (0.12 - Math.abs(v)) * 3) };
    const plate = artCell(u, v, 0.6, 2);
    if (plate.e < 0.1) return { h: h - 1, c: artGlow(0.35) };
    return Pt(h, RAMP.basalt, { t: plate.id > 0.5 ? 1 : 0 });
  });

  // Hammerdrohne: Rotorring oben, Schaft, schwerer Hammerkopf unten mit glühender Schlagfläche
  SP.en_hammer = mkSpr(18, 18, (u, v) => {
    // Hammerkopf: breiter Block, untere Kante weißglühend
    const headH = artBox(u, v - 0.6, 0.62, 0.3, 7);
    if (headH) {
      if (v > 0.82) return { h: headH, c: v > 0.88 ? '#fff1c4' : '#ffb84a' };
      return Pt(headH, RAMP.iron, { t: Math.abs(u) > 0.5 ? -1 : 0 });
    }
    if (Math.abs(u) < 0.1 && v > -0.4 && v < 0.35) return Pt(5, RAMP.metal, { t: Math.abs(u) > 0.06 ? -1 : 0 });
    // Rotorring mit vier Streben und rotem Auge in der Nabe
    const r = Math.hypot(u, (v + 0.55) * 1.6);
    if (r < 0.14) return { h: 7, c: '#ff3b2a' };
    if (Math.abs(r - 0.78) < 0.08) return Pt(4, RAMP.iron, { t: 1 });
    if (r < 0.78 && v < -0.2 && Math.min(Math.abs(u), Math.abs(v + 0.55) * 1.6) < 0.05) return Pt(3, RAMP.metal);
    return r < 0.3 ? Pt(6, RAMP.iron) : null;
  });

  // Feuerwalze (Mini-Boss): liegende Walze aus Panzerringen mit Achsnaben links und rechts.
  // Zu: Ringe dicht, nur dünne Glutfugen. Offen: die Mittelnaht klafft und zeigt den weißglühenden Kern.
  const roller = open => (u, v) => {
    // Achsnaben an den Enden
    for (const s of [-1, 1]) {
      const hub = ell(u, v, s * 0.92, 0, 0.09, 0.5, 6);
      if (hub)
        return Math.hypot((u - s * 0.92) * 4, v) < 0.18
          ? { h: hub, c: open ? '#ffb84a' : '#8a2412' }
          : Pt(hub, RAMP.iron, { t: 1 });
    }
    if (Math.abs(u) > 0.84) return null;
    // Zylinder: Höhe nach Querschnitt (Kreisprofil in v)
    const cyl = Math.sqrt(Math.max(0, 1 - (v / 0.92) ** 2)) * 12;
    if (!cyl) return null;
    const gap = open ? 0.22 : 0.025;
    if (Math.abs(u) < gap) {
      // Offene Naht: Kern mit weißem Herz, zu den Rändern orange
      const k = 1 - Math.abs(u) / gap;
      return { h: cyl - 2, c: open ? artGlow(0.45 + k * 0.55 - Math.abs(v) * 0.3) : artGlow(0.4) };
    }
    // Panzerringe: alle 0.14 in u eine Fuge, Nieten am Rand der Ringe
    const ring = ((((u + 1) / 0.14) % 1) + 1) % 1;
    // Ab v0.5.22 dunkler Obsidian wie die Gegner der Glutschmiede, die Ringfugen glühen kräftiger
    if (ring < 0.1) return { h: cyl - 1, c: artGlow(open ? 0.55 : 0.4) };
    if (Math.abs(v) > 0.55 && Math.abs(ring - 0.5) < 0.08 && Math.abs(Math.abs(v) - 0.72) < 0.06)
      return Pt(cyl + 1, RAMP.iron, { t: 2 });
    // Stachelreihe oben und unten (Walze rollt über den Boden)
    if (artVein(u, v, 3.4, 0.04, 9) && Math.abs(v) < 0.75) return { h: cyl, c: artGlow(open ? 0.6 : 0.3) }; // Glutrisse (zu nur dunkelrot, die Naht bleibt das Signal)
    return Pt(cyl, RAMP.basalt, { t: Math.abs(v) > 0.8 ? -1 : ring > 0.85 ? -1 : 0 });
  };
  // Anbauten der Feuerwalze (ab v0.4.36): Stachelreihen oben und unten auf jedem Panzerring (glühende Spitzen);
  // an den Achsnaben seit v0.5.22 geschmiedete Hörner wie beim Ambossfürsten (Querbänder, Spitze weißglühend)
  // statt der Sichelklingen
  const rollerExtra = (u, v) => {
    let best = null;
    for (let i = 0; i < 12; i++) {
      const sx = (-0.84 + 0.07 + i * 0.14) * 0.82; // Ringmitte im vergrößerten Bild
      for (const s of [-1, 1]) {
        const sp = sprSpike(u, v, sx, s * 0.6, sx, s * 0.99, 0.035, 6);
        if (sp) best = Un(best, sp < 1.8 ? { h: sp + 1, c: artGlow(0.75) } : Pt(sp, RAMP.basalt, { t: 2 }));
      }
    }
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const horn = sprLimb(u, v, [[s * 0.74, 0], [s * 0.93, t * 0.32], [s * 0.99, t * 0.92]], 0.1, 6, 0.12);
        if (horn) {
          const band = (horn.t * 5) % 1 < 0.18;
          best = Un(
            best,
            horn.t > 0.75
              ? { h: horn.h, c: artGlow(0.5 + (horn.t - 0.75) * 2) }
              : Pt(horn.h, band ? RAMP.steel2 : RAMP.iron, { t: band ? 1 : 0 })
          );
        }
      }
    return best;
  };
  const rollerBig = open => sprGrow(roller(open), { kx: 0.82, ky: 0.68 }, rollerExtra);
  SP.en_roller = mkSpr(88, 40, rollerBig(0));
  SP.en_rollerOpen = mkSpr(88, 40, rollerBig(1));

  // Ambossfürst: alter Rumpf mit Hörnern, Dornenkrone und Glutmaul (anvFullPx oben)
  SP.anvBody = mkSpr(160, 124, anvFullPx);
  // Brustpanzer: gewölbte Platte, weißglühend (unverwundbar, muss über die Kühlventile abgeschreckt werden)
  const armor = cool => (u, v) => {
    const h = ell(u, v, 0, 0, 0.96, 0.94, 10);
    if (!h) return null;
    const plate = artCell(u, v, 0.5, cool ? 4 : 9);
    if (cool) {
      // Abgeschreckt: graues Eisen mit hellen Spannungsrissen, an einzelnen Rissen noch Restglut
      if (plate.e < 0.05) return plate.id > 0.7 ? { h, c: artGlow(0.3) } : Pt(h - 1, RAMP.basalt, { t: -2 });
      return Pt(h + plate.e * 3, RAMP.steel, { t: -1 });
    }
    // Glühend: Farbe nach Abstand zur Mitte, Fugen etwas dunkler
    const r = Math.hypot(u, v);
    return { h, c: artGlow(plate.e < 0.05 ? 0.55 : 1 - r * 0.45 - (plate.id > 0.6 ? 0.1 : 0)) };
  };
  SP.anvArmor = mkSpr(48, 40, armor(0));
  SP.anvArmorCool = mkSpr(48, 40, armor(1));
  // Kern: flüssige Schmiedeglut in einem Ring aus Klammern (Schwachstelle)
  SP.anvCore = mkSpr(24, 24, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.55) return { h: 8, c: artGlow(1 - r * 1.1 + 0.15 * vnoise(u * 6, v * 6)) };
    if (r > 0.97) return null;
    const clamp8 = Math.abs((((Math.atan2(v, u) / TAU + 1) * 8) % 1) - 0.5) < 0.18;
    return Pt(clamp8 ? 7 : 4, RAMP.iron, { t: clamp8 ? 1 : -1 });
  });
  // Hammerarm (rechte Seite; für links spiegelt das Spiel): Gelenk links am Rumpf, Kolbenarm, Hammerkopf rechts
  SP.anvHammer = mkSpr(40, 24, (u, v) => {
    // Hammerkopf: hoher Block, Schlagfläche unten glüht
    const head = artBox(u - 0.68, v, 0.3, 0.9, 10);
    if (head) {
      if (v > 0.72) return { h: head, c: v > 0.82 ? '#fff1c4' : '#ffb84a' };
      const band = Math.abs(v + 0.3) < 0.08;
      return Pt(head, band ? RAMP.steel2 : RAMP.iron, { t: band ? 1 : u > 0.9 ? -1 : 0 });
    }
    // Kolben: zwei parallele Stangen mit Zylinder
    if (u > -0.7 && u < 0.4) {
      if (Math.abs(v) < 0.22) return Pt(6, RAMP.iron, { t: Math.abs(v) > 0.16 ? -1 : 0 });
      if (Math.abs(Math.abs(v) - 0.38) < 0.07 && u > -0.2) return Pt(4, RAMP.steel, { t: 1 });
    }
    // Gelenk: Kugel mit Bolzen
    const joint = ell(u, v, -0.82, 0, 0.18, 0.55, 8);
    if (joint)
      return Math.hypot((u + 0.82) * 3, v) < 0.25 ? Pt(joint + 1, RAMP.steel2, { t: 2 }) : Pt(joint, RAMP.iron);
    return null;
  });
  // Kühlventil an der Wand: Rohrflansch mit Handrad; offen: Rad gedreht, weißer Dampf strömt aus
  const valve = open => (u, v) => {
    const r = Math.hypot(u, v);
    if (open && r > 0.7 && r < 1 && vnoise(u * 5 + 3, v * 5) > 0.45)
      return { h: 2, c: r < 0.85 ? '#e8f4ff' : '#a8c4d8', a: 200 };
    if (r > 0.72) return null;
    const a = Math.atan2(v, u) + (open ? 0.4 : 0),
      spoke = Math.abs((((a / TAU + 1) * 4) % 1) - 0.5) > 0.42;
    if (r < 0.18) return Pt(6, RAMP.steel2, { t: 1 });
    if (Math.abs(r - 0.58) < 0.1) return Pt(5, open ? RAMP.steel : RAMP.red, { t: 1 });
    if (spoke && r < 0.5) return Pt(4, RAMP.steel, { t: 0 });
    return Pt(2, RAMP.metal, { t: -1 });
  };
  SP.anvValve = mkSpr(16, 16, valve(0));
  SP.anvValveOpen = mkSpr(16, 16, valve(1));

  // Hindernisse (ab v0.5.22 im Stil des Ambossfürsten): schroffe Obsidianbrocken aus Platten mit glühenden
  // Fugen und Dornen am Rand, Schmelztiegel als Kapsel, Schranke aus glühenden Kettengliedern mit Dornen.
  // Bildgrößen wie vorher, die Trefferzonen hängen nicht am Bild.
  const slagRock = (seed, hh, nThorn) => (u, v) => {
    let best = null;
    // Dornen am Rand: schräg nach außen, Spitzen glühen (wie die Krone des Ambossfürsten)
    for (let i = 0; i < nThorn; i++) {
      const a = (i / nThorn + hash(seed, i) * 0.08) * TAU,
        x0 = Math.cos(a) * 0.62,
        y0 = Math.sin(a) * 0.62,
        x1 = Math.cos(a) * 0.98,
        y1 = Math.sin(a) * 0.98,
        sp = sprSpike(u, v, x0, y0, x1, y1, 0.13, hh * 0.7);
      if (sp) best = Un(best, sp < hh * 0.16 ? { h: sp + 1, c: artGlow(0.75) } : Pt(sp, RAMP.basalt, { t: 1 }));
    }
    const r = Math.hypot(u, v) / (0.78 * artJag(u, v, seed, 7));
    if (r <= 1) {
      const h = (1 - r * r) * hh * (0.8 + 0.3 * vnoise(u * 3 + seed, v * 3));
      // Platten: Fugen glühen orange, zur Mitte heißer; einzelne Platten noch rotglühend
      const plate = artCell(u, v, 0.34, seed);
      let body;
      if (plate.e < 0.07 && r < 0.9) body = { h: h - 0.5, c: artGlow(0.45 + (1 - r) * 0.45) };
      else if (plate.id > 0.88) body = Pt(h, RAMP.fire, { t: -2 });
      else body = Pt(h + plate.e * 3, RAMP.basalt, { t: v > 0.2 ? 0 : plate.id > 0.5 ? 1 : -1 });
      best = Un(best, body);
    }
    return best;
  };
  SP.rockF = mkSpr(24, 24, slagRock(3, 10, 5));
  SP.rockXLF = mkSpr(48, 48, (u, v) =>
    Un(slagRock(5, 15, 7)(u * 1.08 + 0.08, v * 1.08 + 0.06), slagRock(8, 11, 4)((u - 0.5) * 2.1, (v - 0.48) * 2.1))
  );
  // Kapsel: Schmelztiegel aus Eisen mit zwei Griffen, oben flüssiges Metall mit Kruste
  SP.crateforge = mkSpr(16, 16, (u, v) => {
    for (const s of [-1, 1]) {
      const hd = Math.abs(Math.hypot(u - s * 0.82, v) - 0.17);
      if (hd < 0.07 && u * s > 0.8) return Pt(4, RAMP.iron, { t: 1 });
    }
    const r = Math.hypot(u, v);
    if (r > 0.82) return null;
    if (r > 0.62) return Pt(6 - (r - 0.62) * 8, RAMP.iron, { t: v < -0.3 ? 1 : v > 0.4 ? -1 : 0 }); // Rand
    // Schmelze: weiß in der Mitte, orange am Rand, Krustenschollen treiben darauf
    const crust = artCell(u, v, 0.3, 11);
    if (crust.e > 0.12 && crust.id > 0.6) return Pt(3, RAMP.basalt, { t: 0 });
    return { h: 3, c: artGlow(1 - r * 0.9) };
  });
  // Schrankenglied: glühende Kettenglieder (abwechselnd Ring und Steg) mit Dornen nach oben und unten,
  // kachelt nahtlos (Periode 1 in u)
  SP.gateforge = mkSpr(16, 16, (u, v) => {
    const p = (((u + 1) % 1) + 1) % 1,
      q = p - 0.5;
    // Dornen auf dem Ring: oben und unten je einer
    for (const s of [-1, 1]) {
      const sp = sprSpike(u, v, u - q, s * 0.4, u - q, s * 1.0, 0.22, 4);
      if (sp) return sp < 1.2 ? { h: sp + 3, c: artGlow(0.8) } : Pt(sp + 3, RAMP.iron, { t: 1 });
    }
    // Ring (Glied hochkant): Ellipse um p = 0.5
    const ring = Math.abs(Math.hypot(q / 0.32, v / 0.5) - 1);
    if (ring < 0.3) return { h: 6 - ring * 6, c: artGlow(0.95 - ring * 1.2 - Math.abs(v) * 0.3) };
    // Steg zwischen den Ringen (Glied quer): flaches Band
    if (Math.abs(q) > 0.3 && Math.abs(v) < 0.16) return { h: 4, c: artGlow(0.85 - Math.abs(v) * 2) };
    return null;
  });
  // Trümmer: Schlackebrocken mit Glutpunkt
  SP.debrisF = [0, 1, 2, 3].map(f =>
    pfxChunk(f + 40, RAMP.basalt, RAMP.iron, (u, v) => (Math.hypot(u - 0.2, v - 0.15) < 0.15 ? '#ff7a26' : null))
  );
}

/* ---------- Singularität ---------- */

/** Erzeugt Gegner, Mini-Boss, Boss-Teile, Hindernisse und Trümmer der Singularität. */
function buildVoidSprites() {
  // Umkreiser: kleine Kugel mit schrägem Ring (kommt paarweise), helle Polkappe
  SP.en_orbiter = mkSpr(14, 14, (u, v) => {
    const [p, q] = rot(u, v, 0.45),
      ring = Math.hypot(p, q * 3.2);
    const ball = ell(u, v, 0, 0, 0.55, 0.55, 6);
    // Vorderer Ringteil liegt über der Kugel, hinterer darunter
    if (Math.abs(ring - 0.82) < 0.11 && (q > 0 || !ball))
      return Pt(ball + 2 || 3, RAMP.aether, { t: Math.abs(ring - 0.82) < 0.05 ? 2 : 0 });
    if (!ball) return null;
    if (Math.hypot(u + 0.18, v + 0.2) < 0.16) return { h: ball, c: '#e4d8ff' };
    return Pt(ball, RAMP.abyss, { t: 1 });
  });

  // Linsenauge: Glaslinse mit Facettenrand, verzerrtes Licht im Inneren, kleine Pupille
  SP.en_lens = mkSpr(18, 18, (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.97) return null;
    if (r > 0.78) {
      // Fassung: acht Klammern
      const cl = Math.abs((((Math.atan2(v, u) / TAU + 1) * 8) % 1) - 0.5) < 0.2;
      return Pt(cl ? 5 : 3, RAMP.abyss, { t: cl ? 2 : 0 });
    }
    if (r < 0.14) return { h: 7, c: '#0a0614' };
    if (r < 0.22) return { h: 7, c: '#ffe07a' };
    // Linse: konzentrische Lichtringe wie gebogenes Sternenlicht, Glanzlicht oben links
    if (Math.hypot(u + 0.35, v + 0.35) < 0.14) return { h: 6, c: '#ffffff' };
    const band = Math.sin(r * 22 - Math.atan2(v, u) * 2) > 0.6;
    return { h: 6 - r * 2, c: band ? '#a58ae6' : r < 0.5 ? '#45318a' : '#271a4c' };
  });

  // Riftling: gesprungener Rauten-Splitter, Kanten leuchten, Inneres ist ein Fenster ins Nichts
  SP.en_rift = mkSpr(16, 16, (u, v) => {
    const f = artFacet(u, v * 0.8, 4, 0.98, 0);
    if (f <= 0) return null;
    // Zickzack-Riss quer durch die Mitte: dahinter Sterne auf Schwarz
    const crack = Math.abs(v - 0.18 * Math.sin(u * 9)) < 0.16 && f > 0.12;
    if (crack) return { h: f * 8, c: hash(Math.floor(u * 30), Math.floor(v * 30)) > 0.92 ? '#e4d8ff' : '#05030c' };
    if (f < 0.12) return { h: f * 8 + 1, c: '#c8b0ff' };
    return Pt(f * 9, RAMP.abyss, { t: u + v < 0 ? 1 : -1 });
  });

  // Kollapsstern: schwerer dunkler Kern, heller Hüllring, vier Strahlen (implodiert im Spiel)
  SP.en_collapsar = mkSpr(16, 16, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.32) return { h: 6, c: r < 0.24 ? '#05030c' : '#45318a' };
    if (Math.abs(r - 0.44) < 0.1) return { h: 5, c: r < 0.44 ? '#e4d8ff' : '#a58ae6' };
    // Strahlen in Kreuzform, nach außen schmaler
    const a = Math.atan2(v, u),
      ray = Math.abs((((a / TAU + 1) * 4 + 0.5) % 1) - 0.5) < 0.12 * (1 - r);
    if (ray && r < 0.98) return { h: 3, c: r < 0.7 ? '#a58ae6' : '#6e54c2' };
    return null;
  });

  // Ereigniswächter (Mini-Boss, ab v0.5.26 im Stil des Horizontfressers): Kugel aus sechs Platten schwarzen Glases,
  // deren Fugen von innen glühen. Zu: Platten geschlossen, in der Mitte ein halb offenes Schlitzauge (das obere
  // Lid hängt darüber), das die gefangenen Schüsse beobachtet. Offen: Platten zurückgeklappt, der Kern liegt
  // weißglühend frei (verwundbar, bleibt das hellste Signal im Bild). Größe und Trefferzone wie vorher.
  const warden = open => (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u);
    if (r > 0.98) return null;
    if (open) {
      if (r < 0.52) return { h: 10, c: r < 0.23 ? '#ffffff' : r < 0.36 ? '#fff0cc' : r < 0.45 ? '#ffa858' : '#c8543a' };
    } else if (r < 0.3) {
      // Halb offenes Schlitzauge: Lid deckt die obere Hälfte, darunter Iris mit senkrechter Pupille
      const lid = v < -0.02 + 0.04 * Math.cos(u * 6);
      if (lid) return Pt(11, RAMP.abyss, { t: r > 0.24 ? 1 : 0 });
      if (r > 0.25) return { h: 10, c: '#3c1426' };
      if (Math.abs(u) < 0.045) return { h: 10.5, c: '#05030c' };
      return { h: 10.5, c: r < 0.12 ? '#fff4c8' : r < 0.19 ? '#ffe07a' : '#ffa858' };
    }
    // Plattenkante: sechs Sektoren, Fuge dazwischen glüht (zu) bzw. ist offen (offen)
    const sec = ((((a / TAU + 1) * 6) % 1) + 1) % 1,
      seam = Math.min(sec, 1 - sec) < (open ? 0.1 : 0.03);
    if (seam) return open ? null : { h: 6, c: artGlow(0.55 + (1 - r) * 0.35) };
    // Offen: Platten bilden nur noch einen Ring mit Zackenkrone
    if (open && r < 0.6 + 0.12 * Math.abs(Math.sin(sec * Math.PI))) return { h: 6, c: '#160812' };
    const h = Math.sqrt(Math.max(0, 1 - r * r)) * 12 + 2,
      rib = Math.abs(sec - 0.5) < 0.035;
    if (rib) return Pt(h, RAMP.aether, { t: -1 }); // schwacher violetter Grat
    // feine Glutrisse in den Platten
    if (artVein(u * 1.4, v * 1.4, 3, 0.03, 17) && r > 0.35) return { h, c: artGlow(0.4) };
    return Pt(h, RAMP.abyss, { t: r > 0.85 ? -1 : 0 });
  };
  // Anbauten (ab v0.5.26): sechs Krallen in den Plattenfugen, gegen den Drehsinn gebogen, Spitzen glühen; dazwischen
  // ein zerbrochener Ring aus schwarzen Glasscherben mit orangem Schimmer, der den Leib wie ein Halo umschließt
  const wardenExtra = (u, v) => {
    let best = null;
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u);
    for (let k = 0; k < 6; k++) {
      const da = (k / 6) * TAU,
        x0 = Math.cos(da) * 0.62,
        y0 = Math.sin(da) * 0.62,
        // Kralle in zwei Gliedern: erst nach außen, dann seitlich eingekrümmt
        mx = Math.cos(da - 0.12) * 0.82,
        my = Math.sin(da - 0.12) * 0.82,
        x1 = Math.cos(da - 0.42) * 0.97,
        y1 = Math.sin(da - 0.42) * 0.97,
        base = sprSpike(u, v, x0, y0, mx, my, 0.1, 9),
        tip = sprSpike(u, v, mx, my, x1, y1, 0.06, 7);
      if (tip) best = Un(best, Math.hypot(u - x1, v - y1) < 0.08 ? { h: tip + 2, c: '#ffd25e' } : Pt(tip + 2, RAMP.abyss, { t: 1 }));
      if (base) best = Un(best, Pt(base + 1, RAMP.abyss, { t: base > 5 ? 1 : 0 }));
    }
    // Scherbenring: zwölf Bruchstücke zwischen den Krallen
    const seg = ((((a / TAU + 1) * 12) % 1) + 1) % 1;
    if (Math.abs(r - 0.9) < 0.04 && seg > 0.2 && seg < 0.8 && Math.floor((a / TAU + 1) * 12) % 2)
      best = Un(best, seg < 0.3 ? { h: 4, c: '#c8543a' } : Pt(4, RAMP.abyss, { t: 1 }));
    return best;
  };
  const wardenBig = open => sprGrow(warden(open), { kx: 0.76, ky: 0.76 }, wardenExtra);
  SP.en_warden = mkSpr(68, 68, wardenBig(0));
  SP.en_wardenOpen = mkSpr(68, 68, wardenBig(1));

  // Horizontfresser: Wesen um das Schwarze Loch. Ein Kranz aus Panzerplatten mit acht gekrümmten
  // Fangarmen, die sich in die Scheibe drehen; in der Mitte bleibt ein Loch frei (dort zeichnet das Spiel
  // den Ereignishorizont und die Gravitationslinse). Ab v0.5.9 ein Schlund: Ein Ring aus Fangzähnen ragt ins
  // Loch, dazwischen glüht der Rachen; außen krallen sich gekrümmte Dornen mit glühenden Spitzen in den Raum.
  // Die vielen Augen auf dem Panzer, die Tentakel und die Akkretionsscheibe zeichnet js/void.js (bewegt).
  const horMaw = (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u);
    if (r < 0.24) return null; // Loch für Ereignishorizont und Auge
    // Fangzähne: 14 Stück, Spitze innen; je Zahn ein dreieckiger Querschnitt, leicht im Drehsinn gebogen
    if (r < 0.4) {
      const seg = (((a - r * 1.6) / TAU) * 14 + 14) % 1,
        k = (r - 0.24) / 0.16, // 0 Spitze innen, 1 Wurzel
        fang = Math.abs(seg - 0.5) < 0.42 * k;
      if (fang) {
        const ridge = 1 - Math.abs(seg - 0.5) / (0.42 * k + 0.001);
        return { h: 7 + ridge * 4 + k * 2, c: k < 0.3 ? '#fff4e0' : ridge > 0.5 ? '#e8e0d0' : seg < 0.5 ? '#b0a090' : '#5a4a60' };
      }
      // Rachen zwischen den Zähnen: tief dunkelrot, nur ganz innen (am Loch) glühend
      return { h: 3, c: k < 0.3 ? artGlow(0.75 - k) : k < 0.6 ? '#4a120a' : '#1a0610' };
    }
    // Fangarme: Spiralen (Winkel wächst mit dem Radius), acht Stück, verjüngen sich nach außen
    const spiral = (((a + r * 2.4) / TAU) * 8 + 8) % 1,
      arm = Math.abs(spiral - 0.5),
      armW = 0.34 * (1.18 - r);
    if (r < 0.99 && arm < armW) {
      const k = 1 - arm / armW,
        sucker = Math.abs(((r * 14) % 1) - 0.5) < 0.18 && arm < armW * 0.35;
      // Saugnäpfe: heller Ring mit dunkler Mitte
      if (sucker) return { h: 6 + k * 6, c: Math.abs(((r * 14) % 1) - 0.5) < 0.07 ? '#2a1a4a' : '#a58ae6' };
      return Pt(4 + k * 8, RAMP.abyss, { t: k > 0.8 ? 0 : -1 }); // ab v0.5.26 eine Stufe dunkler
    }
    // Panzerkranz um das Loch: Platten mit hellen Kanten, nach außen ausfransend
    const crown = 0.62 + 0.06 * Math.sin(a * 8);
    if (r < crown) {
      const seg = ((a / TAU) * 16 + 16) % 1,
        edge = Math.min(seg, 1 - seg) < 0.06;
      if (edge) return Pt(9, RAMP.abyss, { t: -3 });
      // Akkretionsglut zwischen Platten nahe dem Loch
      if (r < 0.48 && hash(Math.floor((a / TAU) * 16 + 16), 4) > 0.5) return { h: 8, c: artGlow(0.7 - (r - 0.4) * 4) };
      // Feine Risse im Panzer, aus denen violettes Licht dringt
      if (artVein(u * 1.6, v * 1.6, 3, 0.035, 12)) return { h: 9, c: '#6a4ab0' };
      return Pt(10 + (crown - r) * 8, RAMP.aether, { t: r > crown - 0.05 ? -2 : -3 }); // ab v0.5.26 eine Stufe dunkler
    }
    return null;
  };
  // Krallendornen außen: zwölf gekrümmte Stacheln, die dem Drall folgen, mit glühenden Spitzen
  const horClaws = (u, v) => {
    let best = null;
    for (let j = 0; j < 12; j++) {
      const a0 = (j / 12) * TAU + 0.13,
        r0 = 0.66,
        r1 = j % 2 ? 0.92 : 1.0,
        a1 = a0 - 0.32, // gegen den Drehsinn gebogen, wie mitgerissen
        sp = sprSpike(u, v, Math.cos(a0) * r0, Math.sin(a0) * r0, Math.cos(a1) * r1, Math.sin(a1) * r1, 0.07, 9);
      if (sp) best = Un(best, sp < 1.6 ? { h: sp + 2, c: j % 3 ? '#ffd25e' : '#ffe8c0' } : Pt(sp + 3, RAMP.abyss, { t: 1 }));
    }
    return best;
  };
  SP.horBody = mkSpr(144, 128, sprGrow(horMaw, { kx: 0.89, ky: 0.875, hk: 1 }, horClaws));
  // Auge im Loch: senkrechte Schlitzpupille in einem gelbglühenden Iris-Ring (Schwachstelle)
  SP.horCore = mkSpr(28, 28, (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.96) return null;
    if (Math.abs(u) < 0.1 * (1 - Math.abs(v)) + 0.03 && Math.abs(v) < 0.7) return { h: 9, c: '#05030c' };
    if (r < 0.75) {
      const streak = Math.sin(Math.atan2(v, u) * 18) > 0.3;
      return { h: 8, c: r < 0.35 ? '#fff4c8' : streak ? '#ffe07a' : '#ffa858' };
    }
    return { h: 6, c: r < 0.86 ? '#c8543a' : '#3c1426' };
  });
  // Schwerkraftanker: dunkler Obelisk mit zwei leuchtenden Ringen und hellem Kristall in der Spitze
  SP.horAnchor = mkSpr(20, 20, (u, v) => {
    const r = Math.hypot(u, v);
    if (Math.abs(r - 0.86) < 0.07) return { h: 3, c: '#8a6aff' };
    if (Math.abs(r - 0.66) < 0.05) return { h: 4, c: '#c8b0ff' };
    if (r < 0.14) return { h: 10, c: '#ffffff' };
    const f = artFacet(u, v, 4, 0.5, Math.PI / 4);
    if (f > 0) return Pt(f * 18 + 2, RAMP.abyss, { t: u - v > 0 ? -1 : 1 });
    return null;
  });

  // Hindernisse (ab v0.5.26 im Stil des Horizontfressers): Brocken aus schwarzem Glas, von der Gezeitenkraft
  // nach oben zum Loch gezerrt (oben spitz ausgezogen, gezackt), die Unterseite glüht im Licht der Scheibe,
  // feine violette Bruchlinien laufen hindurch. Umriss und Größe bleiben etwa wie vorher (Trefferzone gleich).
  const voidRock = (seed, hh) => (u, v) => {
    // Oberhalb der Mitte wird der Brocken schmaler und zieht sich zu Zacken aus (Spaghettifizierung)
    const pull = v < 0 ? 1 + -v * 0.9 : 1,
      r = Math.hypot(u * pull, v * (v < 0 ? 0.78 : 1)) / artJag(u, v, seed, 11);
    if (r > 1) return null;
    const h = (1 - r * r) * hh * (0.8 + 0.3 * vnoise(u * 4 + seed, v * 4));
    if (r > 0.84 && v > 0.2) return { h, c: artGlow(0.3 + (r - 0.84) * 3 + v * 0.25) }; // Glut an der Unterkante
    if (artVein(u + seed, v, 2.6, 0.03, seed + 3) && r < 0.8) return { h, c: v > 0.1 ? '#7a2636' : '#45318a' }; // Bruchlinien
    // Facetten: harte Grate wie bei Obsidian, Licht von oben links
    const f = artCell(u, v, 0.45, seed);
    return Pt(h + f.e * 2, RAMP.abyss, { t: (f.id > 0.7 ? 0 : -1) - (u > 0.3 ? 1 : 0) + (v > 0.3 ? 1 : 0) });
  };
  SP.rockV = mkSpr(24, 24, voidRock(2, 10));
  SP.rockXLV = mkSpr(48, 48, (u, v) =>
    Un(voidRock(6, 15)(u * 1.1 + 0.08, v * 1.1 + 0.1), voidRock(9, 11)((u + 0.45) * 2.1, (v - 0.45) * 2.1))
  );
  // Kapsel: Käfig aus schwarzem Glas mit vier Krallen, darin ein gefangener kleiner Schlund (schwarz, oranger
  // Photonenring); bleibt als Kapsel erkennbar
  SP.cratevoid = mkSpr(16, 16, (u, v) => {
    const r = Math.hypot(u, v);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4,
        sp = sprSpike(u, v, Math.cos(a) * 0.55, Math.sin(a) * 0.55, Math.cos(a - 0.5) * 0.98, Math.sin(a - 0.5) * 0.98, 0.16, 5);
      if (sp) return sp < 1.4 ? { h: sp + 3, c: artGlow(0.75) } : Pt(sp + 3, RAMP.abyss, { t: 1 });
    }
    const h = artBox(u, v, 0.8, 0.8, 6);
    if (!h) return null;
    if (r < 0.22) return { h, c: '#05030c' };
    if (r < 0.34) return { h, c: r < 0.28 ? '#fff0cc' : '#ffa858' };
    if (r < 0.46) return { h, c: '#45318a' }; // Linsenhof
    return Pt(h, RAMP.abyss, { t: Math.abs(u) > 0.6 || Math.abs(v) > 0.6 ? 1 : -1 });
  });
  // Schrankenglied: Krallenpfosten aus schwarzem Glas mit glühender Spitze oben und unten, dazwischen ein
  // zuckender Lichtbogen aus Scheibenglut und Violett; kachelt nahtlos
  SP.gatevoid = mkSpr(16, 16, (u, v) => {
    const p = (((u + 1) % 1) + 1) % 1,
      post = 0.5 - Math.abs(p - 0.5);
    if (post > 0.34) {
      if (Math.abs(v) > 0.78) return Math.abs(v) < 0.98 && post > 0.4 ? { h: 5, c: artGlow(0.85) } : null; // Krallenspitzen
      return Pt(4 + (post - 0.34) * 30, RAMP.abyss, { t: Math.abs(v) < 0.15 ? 2 : 0 });
    }
    const zig = Math.abs(v - 0.25 * Math.sin(p * TAU * 2 + 1));
    if (zig < 0.05) return { h: 2, c: '#fff0cc' };
    return zig < 0.11 ? { h: 2, c: Math.abs(v) < 0.2 ? '#ffa858' : '#a58ae6' } : null;
  });
  // Trümmer: dunkle Splitter mit violettem Glanz
  SP.debrisV = [0, 1, 2, 3].map(f =>
    pfxChunk(f + 56, RAMP.abyss, null, (u, v) => (Math.hypot(u + 0.2, v + 0.2) < 0.13 ? '#c8b0ff' : null))
  );
}

/* ---------- Sonnenkorona ---------- */

/**
 * Plasmafarbe für Glut, Segel und Sonnenlicht der Korona: k = 0 (dunkles Rot am Rand des Sterns) bis 1 (Weißgold).
 * Etwas gelber als artGlow (Schmiedeglut), damit die beiden Sektoren unterscheidbar bleiben.
 */
const artSolar = k => RAMP.solar[clamp(Math.round(k * 5), 0, 5)];

/**
 * Erzeugt Gegner, Mini-Boss, Boss-Teile, Hindernisse und Trümmer der Sonnenkorona. Das Licht kommt hier von unten
 * (vom Stern): untere Kanten bekommen einen hellen Saum (t + 1 bzw. Plasmafarbe), oben bleibt es dunkel.
 */
function buildSunSprites() {
  // Plasmaqualle: durchscheinende Glocke aus Plasma mit weißem Kern, Fangfäden wehen nach oben (sie sinkt nach unten)
  const jelly = big => (u, v) => {
    const bell = ell(u, v, 0, 0.2, 0.82, 0.62, 6);
    if (bell) {
      const r = Math.hypot(u, (v - 0.3) * 1.3);
      if (r < 0.22) return { h: bell + 1, c: r < 0.12 ? '#ffffff' : '#fff2b0' };
      // Rippen der Glocke: helle Linien strahlenförmig, dazwischen durchscheinend
      const rib = Math.abs(((Math.atan2(v - 0.75, u) / TAU) * (big ? 14 : 10) + 10) % 1 - 0.5) < 0.1;
      if (rib) return { h: bell, c: artSolar(0.8) };
      return { h: bell, c: artSolar(0.35 + (1 - r) * 0.4 + (v > 0.6 ? 0.2 : 0)), a: 210 };
    }
    // Fangfäden: wellige Linien nach oben
    for (let i = 0; i < (big ? 5 : 3); i++) {
      const fx = (i - (big ? 2 : 1)) * 0.28 + Math.sin(v * 7 + i) * 0.07;
      if (v < -0.25 && v > -0.98 && Math.abs(u - fx) < 0.05) return { h: 2, c: artSolar(0.55 - (-0.25 - v) * 0.4), a: 200 };
    }
    return null;
  };
  SP.en_pjelly = mkSpr(20, 20, jelly(1));
  SP.en_pjellyS = mkSpr(12, 12, jelly(0));

  // Segelmotte: kleiner dunkler Leib, darüber ein weites Sonnensegel aus Goldfolie mit feinen Adern
  SP.en_sail = mkSpr(22, 18, (u, v) => {
    const body = ell(u, v, 0, 0.1, 0.14, 0.6, 6);
    if (body) return Math.hypot(u, v - 0.6) < 0.1 ? { h: body + 1, c: '#fff2b0' } : Pt(body, RAMP.umbra, { t: v > 0.4 ? 1 : 0 });
    // Segel: Halbmond, vorn (unten) gerade, hinten (oben) bauchig; Adern strahlen vom Leib aus
    const sail = ell(u, v, 0, 0.05, 0.98, 0.85, 3) && v < 0.45 - Math.abs(u) * 0.2;
    if (!sail) return null;
    const vein = Math.abs((((Math.atan2(v - 0.3, u) / TAU) * 12 + 12) % 1) - 0.5) < 0.07;
    if (vein) return { h: 3, c: artSolar(0.45) };
    return { h: 2, c: artSolar(0.6 + 0.3 * (1 - Math.hypot(u, v))), a: 230 };
  });
  // Gekippte Segelmotte: Segel von der Kante gesehen, der Leib liegt frei
  SP.en_sailBank = mkSpr(12, 18, (u, v) => {
    const body = ell(u, v, 0, 0.1, 0.4, 0.62, 6);
    if (body) return Math.hypot(u, v - 0.6) < 0.18 ? { h: body + 1, c: '#fff2b0' } : Pt(body, RAMP.umbra, { t: v > 0.4 ? 1 : 0 });
    if (Math.abs(u + 0.6 - v * 0.2) < 0.12 && Math.abs(v) < 0.9) return { h: 2, c: artSolar(0.7) };
    return null;
  });

  // Fleckmine: Sonnenfleck, schwarzes Zentrum (Umbra), rotbrauner Hof (Penumbra) aus feinen Fasern, glühender Rand
  SP.en_spot = mkSpr(16, 16, (u, v) => {
    const r = Math.hypot(u, v),
      edge = 0.9 + 0.08 * Math.sin(Math.atan2(v, u) * 9);
    if (r > edge) return null;
    if (r < 0.38) return Pt(6 - r * 6, RAMP.umbra, { t: -3 });
    if (r > edge - 0.12) return { h: 3, c: artSolar(0.55) };
    const fib = Math.abs(Math.sin(Math.atan2(v, u) * 22 + r * 4)) < 0.35;
    return Pt(4 - r * 2, RAMP.umbra, { t: fib ? 1 : -1 });
  });

  // Kometenspeier: dunkler Krustenkopf mit zwei Hörnern, Maul vorn (unten) voller Glut, Panzerplatten
  SP.en_spewer = mkSpr(20, 20, (u, v) => {
    for (const s of [-1, 1]) {
      const horn = sprSpike(u, v, s * 0.45, -0.4, s * 0.85, -0.95, 0.15, 6);
      if (horn) return horn < 2 ? { h: horn + 1, c: artSolar(0.8) } : Pt(horn, RAMP.umbra, { t: 1 });
    }
    const head = ell(u, v, 0, 0.05, 0.85, 0.82, 8);
    if (!head) return null;
    const mouth = Math.hypot(u * 1.4, v - 0.55);
    if (mouth < 0.28) return { h: head - 2, c: artSolar(1 - mouth * 2.2) };
    const plate = artCell(u, v, 0.5, 21);
    if (plate.e < 0.06) return { h: head - 1, c: artSolar(0.3 + (v > 0.2 ? 0.25 : 0)) };
    return Pt(head + plate.e * 3, RAMP.umbra, { t: v > 0.45 ? 2 : v < -0.4 ? -1 : 0 });
  });
  // Komet: weißgoldener Kern mit Glutkranz
  SP.en_scomet = mkSpr(8, 8, (u, v) => {
    const r = Math.hypot(u, v) / artJag(u, v, 12, 6);
    if (r > 1) return null;
    return { h: 3, c: artSolar(1.05 - r * 0.8) };
  });

  // Glutmotte (Mini-Boss): großer Mottenleib (Brust, gestreifter Hinterleib), vier Sonnensegel-Flügel mit Adern und
  // Augenflecken, Stacheln am Flügelrand mit glühenden Spitzen, Fühler mit Glutknospen, sechs Beine unter dem Leib
  const mothBody = (u, v) => {
    // Kopf vorn (unten) mit Facettenaugen und Rüssel
    const head = ell(u, v, 0, 0.5, 0.1, 0.1, 7);
    if (head) return Math.abs(u) > 0.04 && v > 0.48 ? { h: head + 1, c: '#fff2b0' } : Pt(head, RAMP.umbra, { t: 1 });
    // Brust mit Pelzkragen, Hinterleib in Ringen nach oben (hinten)
    const thorax = ell(u, v, 0, 0.22, 0.14, 0.2, 9),
      abd = ell(u, v, 0, -0.32, 0.11, 0.42, 8);
    if (thorax >= abd && thorax) {
      const fur = vnoise(u * 30, v * 30) > 0.55;
      return Pt(thorax, fur ? RAMP.solar : RAMP.umbra, { t: fur ? -2 : 0 });
    }
    if (abd) {
      const ring = Math.abs((((v + 1) * 9) % 1) - 0.5) < 0.12;
      return ring ? { h: abd, c: artSolar(0.6) } : Pt(abd, RAMP.umbra, { t: 0 });
    }
    return null;
  };
  const mothWing = (u, v, s, upper) => {
    // Flügel als gedrehte Ellipse, Ansatz an der Brust
    const cx = s * (upper ? 0.5 : 0.36),
      cy = upper ? 0.02 : 0.42,
      [p, q] = rot(u - cx, v - cy, s * (upper ? -0.35 : 0.45)),
      rx = upper ? 0.5 : 0.34,
      ry = upper ? 0.42 : 0.3,
      e = (p / rx) ** 2 + (q / ry) ** 2;
    if (e > 1) return null;
    // Rand: dunkler Saum; Augenfleck; Adern strahlen vom Ansatz aus
    if (e > 0.82) return Pt(3, RAMP.umbra, { t: 1 });
    if (upper && Math.hypot(p - s * 0.1, q + 0.05) < 0.12) return { h: 3, c: Math.hypot(p - s * 0.1, q + 0.05) < 0.06 ? '#1a0603' : '#fff2b0' };
    const ang = Math.atan2(v - 0.2, u - s * 0.08),
      vein = Math.abs(((ang / TAU) * 16 + 16) % 1 - 0.5) < 0.06;
    if (vein) return Pt(4, RAMP.umbra, { t: 2 });
    // Segelhaut: gewölbt (Licht und Schatten wie Goldfolie), zur Wurzel dunkler, zum Rand heller angestrahlt
    const h = 2 + (1 - e) * 3 + vnoise(p * 9 + s * 3, q * 9) * 1.5;
    return Pt(h, RAMP.solar, { t: e < 0.25 ? -2 : e > 0.6 ? 1 : 0, a: 240 });
  };
  const mothExtra = open => (u, v) => {
    let best = null;
    // Fühler: geschwungen nach vorn (unten), Glutknospe an der Spitze
    for (const s of [-1, 1]) {
      const f = sprLimb(u, v, [[s * 0.05, 0.56], [s * 0.14, 0.75], [s * 0.24, 0.84]], 0.018, 3, 0.7);
      if (f) best = Un(best, Pt(f.h + 4, RAMP.umbra, { t: 1 }));
      if (Math.hypot(u - s * 0.25, v - 0.86) < 0.045) best = Un(best, { h: 8, c: '#fff2b0' });
    }
    // Beine: drei Paare, unter dem Leib nach außen geknickt (sieht man zwischen den Flügeln)
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const y0 = 0.14 + i * 0.1,
          l = sprLimb(u, v, [[s * 0.1, y0], [s * 0.22, y0 + 0.12], [s * 0.27, y0 + 0.3]], 0.02, 3, 0.6);
        if (l) best = Un(best, Pt(l.h + 1, RAMP.umbra, { t: l.t > 0.8 ? 1 : 0 }));
      }
    if (!open) return best;
    for (const s of [-1, 1]) {
      // Vier Flügel, die oberen größer
      best = Un(best, mothWing(u, v, s, 1), mothWing(u, v, s, 0));
      // Stacheln am Außenrand der Vorderflügel, Spitzen glühen
      for (let i = 0; i < 4; i++) {
        const a = -0.9 + i * 0.45,
          bx = s * (0.5 + Math.cos(a) * 0.46),
          by = 0.02 + Math.sin(a) * 0.36,
          sp = sprSpike(u, v, bx, by, bx + s * 0.1 * Math.cos(a), by + 0.12 * Math.sin(a), 0.035, 5);
        if (sp) best = Un(best, sp < 1.6 ? { h: sp + 3, c: '#fff2b0' } : Pt(sp + 2, RAMP.umbra, { t: 1 }));
      }
    }
    return best;
  };
  SP.en_moth = mkSpr(96, 60, (u, v) => Un(mothBody(u * 0.62, v), mothExtra(1)(u, v)));
  // Eingeklappt: die Flügel liegen als schmale Bündel am Hinterleib, die Brust glüht offen (Schwachstelle)
  SP.en_mothFold = mkSpr(60, 60, (u, v) => {
    const k = 0.62 * 1.6, // gleicher Maßstab des Leibs wie offen (96 / 60 Bildbreite)
      bu = u * k,
      core = Math.hypot(u * 2.4, (v - 0.33) * 2.2);
    if (core < 0.38) return { h: 12, c: artSolar(1.05 - core * 1.6) };
    let best = Un(mothBody(bu, v), mothExtra(0)(bu, v));
    // Gefaltete Flügel: zwei schmale, nach hinten (oben) zeigende Bündel, Kante glüht
    for (const s of [-1, 1]) {
      const [p, q] = rot(u - s * 0.3, v + 0.08, s * 0.3),
        e = (p / 0.2) ** 2 + (q / 0.78) ** 2;
      if (e < 1) best = Un(best, e > 0.7 ? { h: 6, c: artSolar(0.65) } : Pt(7 - e * 3, RAMP.umbra, { t: Math.sin(q * 30) > 0.6 ? 1 : 0 }));
    }
    // Stacheln an den Schultern
    for (const s of [-1, 1]) {
      const sp = sprSpike(u, v, s * 0.28, 0.1, s * 0.62, -0.18, 0.05, 6);
      if (sp) best = Un(best, sp < 1.8 ? { h: sp + 3, c: '#fff2b0' } : Pt(sp + 3, RAMP.umbra, { t: 1 }));
    }
    return best;
  });

  // Heliarch: Kathedralen-Wesen. Mittlerer Turm mit Spitzen (oben), Strebebögen links und rechts, gotische Fenster
  // voller Sonnenlicht, ein Rosenfenster in der Mitte (dort sitzt das Sonnenherz), Glutspalten an den Flanken.
  // Ab v0.5.9 bedrohlicher: brennende Augenfenster im Turm, glühende Schmelzadern im Mauerwerk (Licht von unten),
  // gebogene Wasserspeier-Hörner an den Schultern und Schlacke-Zapfen unter dem Leib. Flammen auf den Fialen,
  // Tropfen und Flimmern zeichnet js/sun.js (bewegt).
  const helCathedral = (u, v) => {
    // Turmspitzen: fünf Fialen auf dem Rücken, Spitzen glühen
    for (const [cx, top, w] of [[0, -0.99, 0.08], [-0.26, -0.84, 0.06], [0.26, -0.84, 0.06], [-0.5, -0.66, 0.05], [0.5, -0.66, 0.05]]) {
      const sp = sprSpike(u, v, cx, -0.3, cx, top, w, 14);
      if (sp) return sp < 3 ? { h: sp + 10, c: artSolar(0.8) } : Pt(sp + 8, RAMP.umbra, { t: 1 });
    }
    // Leib: Spitzbogen-Umriss (unten breit, nach oben zum Turm schmaler)
    const half = v > 0.1 ? 0.9 - (v - 0.1) * 0.35 : 0.9 - (0.1 - v) * 0.6;
    if (v < -0.55 || v > 0.92 || Math.abs(u) > half) return null;
    const edge = half - Math.abs(u);
    let h = Math.min(edge * 30, 14, (v + 0.55) * 30, (0.92 - v) * 30) + 8;
    // Augenfenster: zwei schräge, schmale Schlitze über dem Sonnenherz (zornig nach innen geneigt), voller Glut
    for (const s of [-1, 1]) {
      const du = u - s * 0.15,
        dv = v + 0.38 + s * du * 0.9;
      if (Math.abs(du) < 0.1 && Math.abs(dv) < 0.04) return { h: h + 1, c: Math.abs(du) < 0.05 ? '#ffffff' : artSolar(0.95) };
      if (Math.abs(du) < 0.12 && Math.abs(dv) < 0.07) return Pt(h + 3, RAMP.umbra, { t: 1 }); // Fensterrahmen
    }
    // Rosenfenster: Kreis mit acht Speichen, hier sitzt Herz bzw. Blende (eigene Sprites darüber)
    const rose = Math.hypot(u / 0.62, (v - 0.04) / 0.6) * 0.27;
    if (rose < 0.27) {
      if (rose > 0.23) return Pt(h + 2, RAMP.umbra, { t: 1 });
      return { h: h - 2, c: '#160a06' };
    }
    // Gotische Fenster: Spitzbogen-Paare links und rechts, innen Sonnenlicht
    for (const s of [-1, 1])
      for (const [wx, wy] of [[0.4, -0.18], [0.62, 0.16]]) {
        const du = u - s * wx,
          dv = v - wy,
          win = Math.abs(du) < 0.065 && dv < 0.16 && dv > -0.16 + Math.abs(du) * 1.4;
        if (win) return { h: h - 1, c: artSolar(0.75 + (dv > 0 ? 0.25 : 0)) };
      }
    // Schmelzadern: feine Risse, in denen das getrunkene Licht glüht, unten (zum Stern) dichter und heller
    if (v > -0.1 && artVein(u * 1.5, v * 1.5, 3, 0.02 + Math.max(0, v) * 0.03, 21)) return { h: h - 1, c: artSolar(0.5 + v * 0.45) };
    // Strebebögen: helle Rippen schräg nach außen
    for (const s of [-1, 1])
      if (artSegD(u, v, s * 0.2, -0.4, s * 0.85, 0.35) < 0.025) return Pt(h + 3, RAMP.umbra, { t: 2 });
    // Mauerwerk: Steinplatten, unten vom Stern angeglüht
    const plate = artCell(u * 1.3, v, 0.24, 31);
    if (plate.e < 0.03) return v > 0.5 ? { h: h - 1, c: artSolar(0.35 + (v - 0.5)) } : Pt(h - 1, RAMP.umbra, { t: -2 });
    return Pt(h + plate.e * 3, RAMP.umbra, { t: v > 0.6 ? 2 : v > 0.35 ? 1 : 0 });
  };
  // Anbauten im vergrößerten Bild: Wasserspeier-Hörner an den Schultern, Schlacke-Zapfen unter dem Leib
  const helHorns = (u, v) => {
    let best = null;
    for (const s of [-1, 1]) {
      // Horn: zwei Glieder, erst nach außen, dann nach oben gebogen, Spitze glüht
      const horn = sprLimb(
        u,
        v,
        [
          [s * 0.62, -0.32],
          [s * 0.86, -0.5],
          [s * 0.9, -0.78],
          [s * 0.8, -0.97]
        ],
        0.07,
        8,
        0.15
      );
      if (horn) best = Un(best, horn.t > 0.85 ? { h: horn.h + 6, c: artSolar(0.9) } : Pt(horn.h + 6, RAMP.umbra, { t: horn.t < 0.3 ? 0 : 1 }));
      // Kleiner Nebendorn am Horn
      const sp = sprSpike(u, v, s * 0.84, -0.55, s * 0.98, -0.6, 0.035, 5);
      if (sp) best = Un(best, Pt(sp + 6, RAMP.umbra, { t: 1 }));
    }
    // Zapfen unten: Schlacke, die nach unten tropft; die Spitzen glühen im Licht des Sterns
    for (const [cx, len] of [[-0.5, 0.12], [-0.3, 0.16], [-0.12, 0.1], [0.12, 0.1], [0.3, 0.16], [0.5, 0.12]]) {
      const sp = sprSpike(u, v, cx, 0.8, cx + 0.01, 0.82 + len, 0.05, 6);
      if (sp) best = Un(best, sp < 2.4 ? { h: sp + 4, c: artSolar(0.85) } : Pt(sp + 4, RAMP.umbra, { t: 2 }));
    }
    return best;
  };
  SP.helBody = mkSpr(124, 108, sprGrow(helCathedral, { kx: 112 / 124, ky: 96 / 108, hk: 1 }, helHorns));
  // Spiegelflügel (rechte Seite, links spiegelt das Spiel): Gerüst aus dunklen Rippen, Spiegelfelder aus Weißgold
  SP.helWing = mkSpr(64, 80, (u, v) => {
    // Umriss: wie ein Kirchenfenster-Segel, am Ansatz (links) schmal, nach außen breit und spitz
    const w = 0.15 + (u + 1) * 0.42,
      tip = v < -0.9 + (u + 1) * 0.05;
    if (Math.abs(v) > w || u > 0.98 || tip) return null;
    // Rippen: strahlenförmig vom Ansatz, dazu Querstreben
    const ang = Math.atan2(v, u + 1.1),
      ray = Math.abs(((ang / TAU) * 22 + 22) % 1 - 0.5) < 0.08,
      cross = Math.abs((((u + 1) * 3.2) % 1) - 0.5) < 0.05,
      rim = Math.abs(v) > w - 0.06 || u > 0.92;
    if (ray || cross || rim) return Pt(rim ? 7 : 5, RAMP.umbra, { t: rim ? 1 : 0 });
    // Spiegelfeld: Glanz je Feld leicht anders, zur Kante heller (spiegelt den Stern)
    const cell = hash(Math.floor((u + 1) * 3.2), Math.floor((ang + 2) * 3.5));
    return { h: 4, c: artSolar(0.6 + cell * 0.35 + (v > 0.3 ? 0.1 : 0)) };
  });
  // Rüsselknoten: Glutknolle, in der das getrunkene Sonnenlicht hochsteigt
  SP.helBulb = mkSpr(18, 18, (u, v) => {
    const h = ell(u, v, 0, 0, 0.9, 0.9, 7);
    if (!h) return null;
    const r = Math.hypot(u, v + 0.1);
    if (r < 0.45) return { h, c: artSolar(1 - r) };
    const ring = Math.abs(Math.sin(Math.atan2(v, u) * 6)) < 0.25;
    return Pt(h, RAMP.umbra, { t: ring ? 1 : v > 0.4 ? 2 : 0 });
  });
  // Sonnenherz: pulsierende weißgoldene Kugel mit Granulation
  SP.helCore = mkSpr(28, 28, (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.95) return null;
    return { h: 8, c: artSolar(1.05 - r * 0.55 - vnoise(u * 8, v * 8) * 0.25) };
  });
  // Blende: Rosette aus acht dunklen Blättern vor dem Herzen, feine Lichtspalten dazwischen
  SP.helShut = mkSpr(28, 28, (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.95) return null;
    const a = (((Math.atan2(v, u) / TAU) * 8 + 8.3 - r * 0.6) % 1 + 1) % 1;
    if (a < 0.06) return { h: 6, c: artSolar(0.75) };
    if (r < 0.12) return Pt(9, RAMP.umbra, { t: 2 });
    return Pt(7 - r * 2 + a, RAMP.umbra, { t: a > 0.8 ? 1 : 0 });
  });
  // Glutspalte: Riss in der Flanke mit Wulstrand
  SP.helVent = mkSpr(14, 14, (u, v) => {
    const h = ell(u, v, 0, 0, 0.9, 0.9, 6);
    if (!h) return null;
    if (Math.abs(u) < 0.22 - Math.abs(v) * 0.15 && Math.abs(v) < 0.75) return { h: h - 2, c: artSolar(0.85 - Math.abs(v) * 0.5) };
    return Pt(h, RAMP.umbra, { t: Math.abs(u) < 0.4 ? 1 : 0 });
  });

  // Sonnenschirm: Schildplatte aus Hitzeschild-Kacheln, Griffösen links und rechts, Unterseite glüht im Sternlicht
  SP.sunPlate = mkSpr(56, 14, (u, v) => {
    for (const s of [-1, 1]) {
      const eye = Math.hypot((u - s * 0.9) * 3.5, v + 0.45);
      if (eye < 0.45 && eye > 0.22) return Pt(5, RAMP.steel2, { t: 1 });
    }
    const h = artBox(u, v * 1.1 - 0.1, 0.84, 0.6, 5);
    if (!h) return null;
    if (v > 0.5) return { h, c: artSolar(0.55 + (v - 0.5)) };
    const tile = Math.abs((((u + 1) * 7) % 1) - 0.5) > 0.44;
    return Pt(h, RAMP.metal, { t: tile ? -1 : v < -0.2 ? 1 : 0 });
  });

  // Schildfelsen: dunkles Gestein, die Unterseite glüht im Licht des Sterns, oben bleibt es schwarz
  const sunRock = (seed, hh) => (u, v) => {
    const r = Math.hypot(u, v) / artJag(u, v, seed, 9);
    if (r > 1) return null;
    const h = (1 - r * r) * hh * (0.75 + 0.4 * vnoise(u * 3 + seed, v * 3));
    if (v > 0.35 && r > 0.72) return { h, c: artSolar(0.4 + (v - 0.35) * 0.9 + (r - 0.72)) };
    return Pt(h, RAMP.umbra, { t: v > 0.2 ? 1 : v < -0.4 ? -1 : 0 });
  };
  SP.rockS = mkSpr(24, 24, sunRock(13, 10));
  SP.rockXLS = mkSpr(48, 48, (u, v) =>
    Un(sunRock(17, 15)(u * 1.1 - 0.08, v * 1.1 + 0.06), sunRock(19, 12)((u + 0.42) * 2, (v - 0.4) * 2))
  );
  // Sonnenkapsel: Hitzeschild-Kiste, unten glühend
  SP.cratesun = mkSpr(16, 16, (u, v) => {
    const h = artBox(u, v, 0.92, 0.92, 6);
    if (!h) return null;
    if (v > 0.74) return { h, c: artSolar(0.5 + (v - 0.74) * 2) };
    if (Math.abs(u) < 0.12 || Math.abs(v) < 0.12) return Pt(h + 1, RAMP.steel2, { t: 1 });
    return Pt(h, RAMP.umbra, { t: 0 });
  });
  // Schrankenglied: Plasmastrang zwischen dunklen Klammern, kachelt nahtlos (Periode 1 in u)
  SP.gatesun = mkSpr(16, 16, (u, v) => {
    const p = (((u + 1) % 1) + 1) % 1;
    if (Math.abs(p - 0.5) > 0.42) return Math.abs(v) < 0.7 ? Pt(5, RAMP.umbra, { t: Math.abs(v) < 0.2 ? 1 : 0 }) : null;
    const w = Math.abs(v + Math.sin(p * TAU) * 0.2);
    if (w > 0.55) return null;
    return { h: 3, c: artSolar(1 - w * 1.4) };
  });
  // Trümmer: Gesteinssplitter mit glühender Unterkante
  SP.debrisS = [0, 1, 2, 3].map(f =>
    pfxChunk(f + 60, RAMP.umbra, RAMP.solar, (u, v) => (v > 0.45 ? '#ffc040' : null))
  );
}

/* ---------- Sternenkarte ---------- */

/**
 * Sektor-Symbole für die Knoten der Sternenkarte, 32 x 32: je Thema ein kleiner Himmelskörper
 * in den Farben des Sektors (bio, deep, ice, forge, mech, grave, void, hive).
 */
function buildMapSprites() {
  const orb = (u, v, r = 0.8) => ell(u, v, 0, 0, r, r, 10);
  // Brutnest: grüner Fleischplanet mit Adern
  SP.map_bio = mkSpr(32, 32, (u, v) => {
    const h = orb(u, v);
    if (!h) return null;
    if (h > 6 && Math.abs(vnoise(u * 4 + 1, v * 4) - 0.5) < 0.04) return { h, c: '#c6ff5e' };
    return Pt(h, vnoise(u * 3, v * 3 + 7) > 0.55 ? RAMP.flesh : RAMP.chitin);
  });
  // Tiefenschlund: violetter Gasriese mit Wolkenbändern und türkisem Sturmauge
  SP.map_deep = mkSpr(32, 32, (u, v) => {
    const h = orb(u, v);
    if (!h) return null;
    if (Math.hypot((u + 0.3) * 1.6, v - 0.25) < 0.14) return { h, c: '#7ff0e0' };
    return Pt(h, Math.sin((v + vnoise(u * 3, v * 2) * 0.3) * 14) > 0.4 ? RAMP.teal : RAMP.storm);
  });
  // Frostschweif: Eiskomet mit hellem Schweif nach rechts oben
  SP.map_ice = mkSpr(32, 32, (u, v) => {
    const h = ell(u, v, -0.25, 0.25, 0.45, 0.45, 8);
    if (h) return Pt(h, vnoise(u * 5 + 3, v * 5) > 0.5 ? RAMP.frost : RAMP.ice);
    // Schweif: Kegel vom Kern weg, nach außen dünner und durchsichtiger
    const [p, q] = rot(u + 0.25, v - 0.25, -Math.PI / 4);
    if (p > 0 && p < 1.15 && Math.abs(q) < 0.4 * (1 - p / 1.2) + 0.05 && Math.abs(Math.sin(q * 20 + p * 3)) > 0.3)
      return { h: 1, c: p < 0.5 ? '#d4f2ff' : '#7cc0e2', a: Math.round(255 * (1 - p / 1.3)) };
    return null;
  });
  // Station Kerberos: Ringstation mit Lichtern
  SP.map_mech = mkSpr(32, 32, (u, v) => {
    const r = Math.hypot(u, v * 1.6);
    if (r < 0.32) return Pt(ell(u, v, 0, 0, 0.32, 0.22, 7), RAMP.metal);
    if (Math.abs(r - 0.75) < 0.12) {
      if (Math.floor((Math.atan2(v, u) / TAU) * 16 + 16) % 4 == 0 && Math.abs(r - 0.75) < 0.05)
        return { h: 4, c: '#7fd8ff' };
      return Pt(4 - Math.abs(r - 0.75) * 20, RAMP.steel);
    }
    if (Math.abs(u) < 0.05 && r < 0.7) return Pt(2, RAMP.metal);
    return null;
  });
  // Schiffsfriedhof: drei zerbrochene Wracks hintereinander, ein Funke
  SP.map_grave = mkSpr(32, 32, (u, v) => {
    if (Math.hypot(u - 0.3, v + 0.05) < 0.07) return { h: 6, c: '#ffb02e' };
    let best = null;
    for (const [cx, cy, a, l] of [
      [-0.35, -0.35, 0.5, 0.5],
      [0.15, 0.05, -0.3, 0.7],
      [-0.2, 0.5, 0.2, 0.45]
    ]) {
      const [p, q] = rot(u - cx, v - cy, a);
      if (Math.abs(p) < l && Math.abs(q) < 0.13 * (1 - Math.abs(p) / (l * 1.6))) {
        const broken = vnoise(p * 6 + cx * 9, q * 6) > 0.7;
        if (!broken)
          best = Un(best, Pt(4 - Math.abs(q) * 10, Math.abs(p) > l * 0.7 ? RAMP.scorch : RAMP.hull, { t: 1 }));
      }
    }
    return best;
  });
  // Glutschmiede: Lavamond, schwarze Kruste mit glühendem Rissnetz
  SP.map_forge = mkSpr(32, 32, (u, v) => {
    const h = orb(u, v);
    if (!h) return null;
    const vein = artVein(u, v, 3, 0.06, 2);
    if (vein) return { h, c: artGlow(0.4 + vein * 0.6 - Math.hypot(u, v) * 0.3) };
    return Pt(h, RAMP.basalt, { t: 1 });
  });
  // Singularität: Schwarzes Loch mit schräger Akkretionsscheibe und Lichtring
  SP.map_void = mkSpr(
    32,
    32,
    (u, v) => {
      const r = Math.hypot(u, v),
        [p, q] = rot(u, v, -0.35),
        disk = Math.hypot(p, q * 3.4);
      // Vorderer Teil der Scheibe vor dem Loch, hinterer darüber gebogen (Linse)
      if (disk > 0.38 && disk < 0.98 && (q > 0 || r > 0.36)) return { h: 4, c: artGlow(1.05 - disk * 0.75) };
      if (r < 0.32) return { h: 6, c: '#000000' };
      if (r < 0.4) return { h: 5, c: '#ffe0a0' };
      return null;
    },
    null
  );
  // Sonnenkorona: weißgoldene Sonne mit Granulation, dunklem Fleck und Flammenkranz
  SP.map_sun = mkSpr(
    32,
    32,
    (u, v) => {
      const r = Math.hypot(u, v);
      if (r < 0.62) {
        if (Math.hypot(u - 0.2, v + 0.15) < 0.09) return { h: 6, c: '#3a0a04' };
        return { h: 8, c: artSolar(1.05 - r * 0.7 - vnoise(u * 9, v * 9) * 0.3) };
      }
      const flame = 0.72 + 0.2 * Math.abs(Math.sin(Math.atan2(v, u) * 7));
      if (r < flame) return { h: 3, c: artSolar(0.8 - (r - 0.62) * 3), a: 220 };
      return null;
    },
    null
  );
  // Befallener Kern: rot-violette Kugel mit pulsierender Wucherung
  SP.map_hive = mkSpr(32, 32, (u, v) => {
    const h = orb(u, v);
    if (!h) return null;
    if (Math.hypot(u + 0.1, v - 0.1) < 0.16) return { h, c: '#ff9a7a' };
    return Pt(h, vnoise(u * 4 + 9, v * 4) > 0.5 ? RAMP.flesh : Math.abs(u * 5) % 1 < 0.15 ? RAMP.rust : RAMP.purple);
  });
}

/** Erzeugt alle Sprites dieser Datei (beim Laden, bevor js/assets.js die PNG-Dateien darüberlegt). */
function buildNewSectorSprites() {
  buildIceSprites();
  buildGraveSprites();
  buildForgeSprites();
  buildVoidSprites();
  buildSunSprites();
  buildMapSprites();
}
buildNewSectorSprites();
