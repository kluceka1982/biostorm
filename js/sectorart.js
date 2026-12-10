/* Biostorm · Sprites der Sektoren Frostschweif (Thema 'ice') und Schiffsfriedhof (Thema 'grave') sowie
   die Sektor-Symbole der Sternenkarte.

   Nur Grafik: Die Sprites landen in SP (wie in js/sprites.js, js/sector.js, js/terrain.js) und sind über
   assets/manifest.js als PNG austauschbar. Wie sich die Gegner verhalten, steht im Spielcode (js/sector.js),
   nicht hier. Größen in Spielpixeln, erzeugt mit doppelter Pixeldichte (mkSpr, PXS).

   Namen: Sektor-Gegner en_*, Mini-Bosse en_* (+ zweite Pose), Boss-Teile cryo* (Kryokoloss) und adm*
   (Totenadmiral), Hindernisse rock/rockXL/crate/gate mit Themen-Endung wie die bestehenden Sektoren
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
  SP.en_crab = mkSpr(48, 36, crab(0));
  SP.en_crabOpen = mkSpr(48, 36, crab(1));

  // Kryokoloss: gebückter Koloss von oben. Breite Schultern mit Kristallbündeln, Rückenkamm aus Eisnadeln,
  // Arme nach vorn (unten) mit Eisfäusten, Kopf mit leuchtendem Sehschlitz. Der Leib ist mit Eisplatten bedeckt,
  // in den Fugen schimmert dunkles Kometengestein. In der Mitte die Kuhle für Panzer (cryoShell) und Kern.
  SP.cryoBody = mkSpr(120, 96, (u, v) => {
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
      if (c.e < 0.06) plate = Pt(body - 1, c.id > 0.5 ? RAMP.steel2 : RAMP.ice, { t: -1 });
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
  });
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

  // Hindernisse: Eisbrocken (klein und groß), Fracht im Eisblock, Schrankenglied aus Eissäulen
  const iceRock = (seed, hh) => (u, v) => {
    const f = artFacet(u, v, 7, 0.98, seed) * (0.75 + 0.4 * vnoise(u * 3 + seed * 5, v * 3)),
      e = ell(u, v, 0, 0, 0.98, 0.94, 1);
    if (f <= 0 || !e) return null;
    const snow = vnoise(u * 4 + seed, v * 4 + 3) > 0.6 && v < 0.2;
    return Pt(f * hh, snow ? RAMP.frost : RAMP.ice, { t: snow ? 1 : 0 });
  };
  SP.rockI = mkSpr(24, 24, iceRock(1.3, 11));
  SP.rockXLI = mkSpr(48, 48, (u, v) => {
    // Großer Brocken: zwei verwachsene Kristallblöcke, damit er nicht wie der kleine aussieht
    const a = iceRock(2.1, 16)(u * 1.15 + 0.12, v * 1.15 + 0.1),
      b = iceRock(0.4, 13)((u - 0.42) * 1.9, (v - 0.4) * 1.9);
    return Un(a, b);
  });
  SP.crateice = mkSpr(16, 16, (u, v) => {
    // Eingefrorene Kapsel: gelb-schwarze Fracht schimmert durch das Eis
    const ice = artBox(u, v, 0.92, 0.92, 6);
    if (!ice) return null;
    if (Math.abs(u) < 0.32 && Math.abs(v) < 0.5) {
      const stripe = Math.floor((u + v + 2) * 4) % 2;
      return Pt(ice - 1, stripe ? RAMP.hazard : RAMP.metal, { t: -1 });
    }
    return Pt(ice, RAMP.ice, { t: Math.abs(u - v) < 0.12 ? 2 : 0 });
  });
  // Schrankenglied: zwei Eissäulen je Glied, kachelt nahtlos (Periode 1 in u, Feldbreite 2)
  SP.gateice = mkSpr(16, 16, (u, v) => {
    const p = (((u + 1) % 1) + 1) % 1,
      col = 0.5 - Math.abs(p - 0.5); // 0 an der Fuge, 0.5 in der Säulenmitte
    if (Math.abs(v) > 0.95 - (0.5 - col) * 0.7) return null;
    return Pt(3 + col * 14 - Math.abs(v) * 3, Math.abs(v) > 0.6 ? RAMP.ice : RAMP.frost, { t: col > 0.42 ? 1 : 0 });
  });
  // Trümmer: Eissplitter mit Glanzpunkt
  const four = fn => [0, 1, 2, 3].map(fn);
  SP.debrisI = four(f =>
    pfxChunk(f + 24, RAMP.frost, RAMP.ice, (u, v) => (Math.hypot(u + 0.25, v + 0.25) < 0.14 ? '#f2faff' : null))
  );
}

/* ---------- Schiffsfriedhof ---------- */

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
  SP.en_tow = mkSpr(56, 32, (u, v) => {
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
  });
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

  // Totenadmiral: Rumpf eines toten Flaggschiffs von oben, Bug unten. Langer Mittelrumpf mit Aufbau,
  // zwei Seitenflügel (der rechte abgerissen), einige Durchschüsse mit Brandrand, Fensterreihen an den
  // Flügelkanten (fast alle erloschen). Brücke, Geschütze und Schwachstellen setzt das Spiel darauf.
  const ADM_HOLES = [
    [0.55, -0.32, 0.08],
    [-0.52, 0.02, 0.06],
    [0.18, 0.5, 0.045],
    [-0.72, -0.5, 0.05],
    [0.08, -0.62, 0.04]
  ];
  SP.admBody = mkSpr(128, 96, (u, v) => {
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
  });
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

/* ---------- Sternenkarte ---------- */

/**
 * Sektor-Symbole für die Knoten der Sternenkarte, 32 x 32: je Thema ein kleiner Himmelskörper
 * in den Farben des Sektors (bio, deep, ice, mech, grave, hive).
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
  buildMapSprites();
}
buildNewSectorSprites();
