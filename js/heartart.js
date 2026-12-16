/* Biostorm · Grafik des Finales: Schwarmherz in drei Phasen (Sektor Befallener Kern, Thema 'hive').

   Nur Grafik: Die Sprites landen in SP und sind über assets/manifest.js als PNG austauschbar. Wie sich der
   Boss verhält, steht in js/boss.js. Größen in Spielpixeln, erzeugt mit doppelter Pixeldichte (mkSpr, PXS).

   Phase 1  reactor      überwucherter Reaktor, hängt an einer Halterung von der Decke. Die senkrechte Naht in
                         der Mitte ist die Bruchkante: In Phase 2 zeichnet js/render.js die linke und rechte
                         Hälfte dieses Sprites getrennt.
   Phase 3  heartBig     das nackte Herz, füllt den oberen Bildschirm. Kammer geschlossen (Membran zu)
            heartBigOpen Kammer offen: der glühende Kern liegt frei (nur dann verwundbar)
            heartVine    Glied einer Fangranke, heartVineTip die Klaue an ihrem Ende

   Licht kommt wie überall von oben links, der Boss blickt nach unten zu den Spielern.
   Benötigt die Form-Helfer aus js/sprites.js (ell, Pt, Un, rot, vnoise, hash) und js/sectorart.js (artSegD). */

/* ---------- Form-Helfer ---------- */

/** Wulstiges Rauschen (Fleischknoten): 0 bis 1, höher = dicker. sd verschiebt das Muster. */
const hartLump = (x, y, sd) => vnoise(x * 0.06 + sd, y * 0.06 - sd) * 0.75 + vnoise(x * 0.15 - sd, y * 0.15 + sd) * 0.25;

/** Dünne Adern: 1 genau auf einer Ader, sonst 0 (Grat im Rauschen). */
const hartVein = (x, y, sd) => (Math.abs(vnoise(x * 0.035 + sd, y * 0.035) - 0.5) < 0.018 ? 1 : 0);

/* ---------- Phase 1: überwucherter Reaktor ---------- */

/** Knochenklauen am Reaktor: Ansatz an der Halterung (x) und Winkel, unter dem die Spitze auf der Kugel liegt. */
const HART_CLAWS = [
  [-14, 2.75],
  [-8, 2.05],
  [0, 1.57],
  [8, 1.09],
  [14, 0.39]
];

/**
 * Reaktor 176 × 150 Spielpixel. Rechnung in Pixeln um die Mitte (X nach rechts, Y nach unten), damit Kreise
 * rund bleiben. Bausteine von hinten nach vorn: Deckenhalterung, Metallkugel mit Kühlrippen, Knochenklauen, die
 * die Kugel von oben umgreifen, Fleischwucherung mit Leuchtpusteln, Bruchnaht in der Mitte.
 */
function hartReactor(u, v) {
  const X = u * 88,
    Y = v * 75,
    cy = 6, // Kugelmitte etwas unter der Spritemitte (oben hängt die Halterung)
    dx = X,
    dy = Y - cy,
    r = Math.hypot(dx, dy),
    a = Math.atan2(dy, dx),
    R0 = 54; // Radius der Metallkugel

  // Bruchnaht: gezackte senkrechte Linie durch alles (Phase 2 bricht genau hier)
  const seam = Math.abs(X + Math.sin(Y * 0.35) * 1.4) < 0.9;

  // Fleischwucherung: von oben her dicker, unten nur noch Ausläufer
  const lump = hartLump(X, Y, 3.1),
    grow = lump + (-dy / 75) * 0.4 - 0.02,
    fleshR = R0 + 4 + (grow - 0.45) * 40; // unregelmäßiger Rand der Wucherung
  // Knochenklauen: fünf Finger greifen von der Halterung über die Kugel nach unten (gebogene Linien)
  let bone = 0;
  for (const [sx, th] of HART_CLAWS) {
    const ex = Math.cos(th) * (R0 + 2),
      ey = Math.sin(th) * (R0 + 2) + cy,
      bx = ex * 1.3, // Kontrollpunkt: Finger wölbt sich nach außen über die Kugel
      by = -26;
    let best = 99,
      bt = 0,
      px = sx,
      py = -44;
    // Kurve in 12 Strecken zerlegt; Abstand zur nächsten Strecke, bt = wie weit entlang des Fingers
    for (let k = 1; k <= 12; k++) {
      const t = k / 12,
        qx = (1 - t) ** 2 * sx + 2 * (1 - t) * t * bx + t * t * ex,
        qy = (1 - t) ** 2 * -44 + 2 * (1 - t) * t * by + t * t * ey,
        d = artSegD(X, Y, px, py, qx, qy);
      if (d < best) {
        best = d;
        bt = t;
      }
      px = qx;
      py = qy;
    }
    const wd = 4.6 - bt * 2.2,
      knuckle = Math.abs(bt - 0.35) < 0.05 || Math.abs(bt - 0.7) < 0.05 ? 1.2 : 0;
    if (best < wd + knuckle) bone = Math.max(bone, (1 - best / (wd + knuckle)) * 4 + 12 + knuckle);
  }

  // Deckenhalterung: rostiger Kragen mit Warnstreifen, reicht bis an den oberen Rand
  if (Math.abs(X) < 24 - Math.max(0, Y + 75) * 0.05 && Y < -38) {
    const band = Y > -50 && Y < -42;
    if (seam) return { h: 2, m: RAMP.metal, t: -6 };
    return Pt(band ? 7 : 9 - Math.abs(X) * 0.15, band ? RAMP.hazard : RAMP.rust, {
      t: band ? (((X + Y) / 4) & 1 ? -2 : 0) : Math.abs(X % 8) < 1 ? -2 : 0
    });
  }

  // Leuchtpusteln in der Wucherung (feste Verteilung)
  if (r > R0 - 6 && r < fleshR + 2) {
    const px = Math.floor((X + 200) / 13),
      py = Math.floor((Y + 200) / 13),
      ox = (px + 0.5) * 13 - 200 + (hash(px, py + 70) - 0.5) * 6,
      oy = (py + 0.5) * 13 - 200 + (hash(px + 5, py) - 0.5) * 6,
      d = Math.hypot(X - ox, Y - oy);
    if (hash(px, py) > 0.8 && d < 2.6) return { h: 14, c: d < 1.2 ? '#ffe0c8' : '#ff7a5a' };
  }

  if (bone && !seam) return Pt(bone, RAMP.bone, { t: bone > 10 ? 0.5 : 0 });

  // Fleisch über der Kugel und darum herum
  if (r < fleshR && grow > 0.52) {
    if (seam) return { h: 2, m: RAMP.flesh, t: -6 };
    const h = (grow - 0.52) * 30 + Math.max(0, R0 - r) * 0.2 + 4;
    if (hartVein(X, Y, 8)) return Pt(h + 1, RAMP.purple, { t: 1 });
    return Pt(h, RAMP.flesh, { t: Math.abs(Math.sin(lump * 40)) < 0.15 ? -1 : 0 });
  }

  if (r >= R0) return null;
  if (seam) return { h: 1, m: RAMP.metal, t: -6 };
  // Kernfenster in der Mitte: Vertiefung, das Glühen zeichnet render.js darüber
  if (r < 15) return { h: 1, m: RAMP.steel, t: r < 12 ? -6 : -3 };
  // Metallkugel: Kühlrippen außen, glatter Ring innen, Nieten
  const k = ell(dx, dy, 0, 0, R0, R0, 26);
  const fin = r > 36 && Math.abs(Math.sin(a * 11)) < 0.22,
    groove = Math.abs(r - 34) < 1.1 || Math.abs(r - 18) < 1,
    rivet = Math.abs(r - 27) < 1.6 && Math.abs(Math.sin(a * 6)) > 0.985;
  if (rivet) return Pt(k + 2, RAMP.steel, { t: 1 });
  return Pt(k + (fin ? 2 : 0), r < 34 ? RAMP.steel : RAMP.metal, { t: groove ? -2 : fin ? 0.5 : 0 });
}

/* ---------- Phase 3: das nackte Herz ---------- */

/** Knochendornen am Herz (Spielpixel um die Mitte): Fuß x0, y0, Spitze x1, y1, halbe Breite am Fuß. */
const HEART_THORNS = [
  [-112, 22, -126, 44, 5],
  [-96, 36, -110, 60, 5],
  [-80, 46, -88, 68, 4],
  [112, 22, 126, 44, 5],
  [96, 36, 110, 60, 5],
  [80, 46, 88, 68, 4],
  [-120, -14, -127, -34, 4],
  [120, -14, 127, -34, 4]
];

/**
 * Lage der bewegten Teile auf Reaktor und Herz (Spielpixel um die Spritemitte), gezeichnet in js/heart.js:
 * reactorEyes / heartEyes  Augen der Brut, die aus dem Fleisch blicken [x, y, Größe]
 * reactorDrip              Stellen, an denen Fleischranken unter dem Reaktor hängen [x, y, Länge]
 * heartLarva               durchscheinende Stellen, unter denen sich Larven winden [x, y, Radius]
 * heartPus                 Eiterbeulen [x, y, Größe]
 */
const HEART_GORE = {
  reactorEyes: [
    [-46, -18, 3.4],
    [-52, 10, 2.6],
    [-40, 30, 2.2],
    [42, -30, 3.2],
    [50, -6, 2.6],
    [-32, -40, 2.4],
    [30, -46, 2]
  ],
  reactorDrip: [
    [-52, 30, 18],
    [-36, 46, 14],
    [40, 42, 16],
    [56, 24, 12],
    [-14, 58, 10]
  ],
  heartEyes: [
    [-92, -26, 4],
    [-106, -4, 3],
    [-40, -44, 3.2],
    [-74, 20, 3.4],
    [88, -34, 4],
    [106, -4, 3.2],
    [42, -46, 3],
    [72, 22, 3.6],
    [-34, 8, 2.6],
    [34, 4, 2.8],
    [-62, -36, 2.4],
    [64, -30, 2.2]
  ],
  heartLarva: [
    [-56, -8, 11],
    [60, -12, 10]
  ],
  heartPus: [
    [-86, 4, 2.2],
    [-20, -22, 1.8],
    [26, -26, 2],
    [96, 14, 2.4],
    [-60, 34, 1.6],
    [54, 38, 1.8]
  ]
};

/** Lage der vier Rankenlöcher im Herz-Sprite (Spielpixel relativ zur Mitte); js/boss.js nutzt dieselben Werte ×2. */
const HEART_SOCKETS = [
  [-104, 4],
  [-62, 40],
  [62, 40],
  [104, 4]
];

/**
 * Das nackte Herz, 256 × 144 Spielpixel: zwei Muskel-Lappen und eine Spitze nach unten, drei Schlagadern
 * verschwinden oben aus dem Bild, eingewachsene Stationsplatten und Rohre. Unten in der Mitte die Kammer.
 * open = 0: Membran geschlossen (gepanzert), 1: aufgerissen, der Kern glüht (Farben fest, nicht schattiert).
 */
function hartHeart(u, v, open) {
  const X = u * 128,
    Y = v * 72;

  // Kammer: senkrechter Schlitz in der Herzspitze
  const kx = X / (open ? 26 : 17),
    ky = (Y - 26) / (open ? 30 : 28),
    kd = Math.hypot(kx, ky);
  if (open && kd < 0.78) {
    // Offener Kern: glühende Schichten von innen nach außen, dazwischen pulsierende Fasern
    const fib = Math.abs(Math.sin(Math.atan2(ky, kx) * 7 + kd * 6)) < 0.18;
    const col = kd < 0.25 ? '#fff4c8' : kd < 0.45 ? '#ffd27a' : kd < 0.62 ? (fib ? '#ff6a3d' : '#ffb02e') : fib ? '#8a1010' : '#ff3b6b';
    return { h: 2, c: col };
  }
  if (open && kd < 1) {
    // Zurückgezogene Lippen mit Zahnreihe (Knochen), die nach innen zeigt
    const ang = Math.atan2(ky, kx),
      tooth = Math.abs(Math.sin(ang * 9)) > 0.55 && kd < 0.9;
    if (tooth) return Pt(10 - kd * 4, RAMP.bone, { t: 0.5 });
    return Pt(12 + (kd - 0.78) * 30, RAMP.flesh, { t: 1 });
  }
  if (!open && kd < 1) {
    // Geschlossene Membran: Wülste, die zur Naht in der Mitte hin einfallen, Naht dunkel
    if (Math.abs(kx + Math.sin(ky * 5) * 0.08) < 0.06) return { h: 4, m: RAMP.flesh, t: -6 };
    return Pt(10 + Math.abs(kx) * 6 - ky * ky * 4, RAMP.flesh, { t: Math.abs(Math.sin(ky * 9)) < 0.2 ? -1 : 0.5 });
  }

  // Grundform: zwei Lappen + Spitze (Höhen addieren sich weich)
  const lobe = Math.max(
      ell(X, Y, -48, -10, 80, 60, 30),
      ell(X, Y, 48, -10, 80, 60, 30),
      ell(X, Y, 0, 26, 56, 46, 32)
    ),
    lump = hartLump(X, Y, 11),
    // Unruhiger Rand: Wülste ragen über die Grundform hinaus
    body = lobe > 0 ? lobe - 3 + (lump - 0.5) * 10 : 0;

  // Schlagadern: drei dicke Rohre nach oben aus dem Bild, das mittlere halb Stahl
  for (const [ax, w, steel] of [
    [-58, 13, 0],
    [0, 16, 1],
    [58, 13, 0]
  ]) {
    const ox = ax + Math.sin(Y * 0.06 + ax) * 4, // leicht gewunden
      d = Math.abs(X - ox);
    if (Y < -30 && d < w) {
      const h = Math.sqrt(1 - (d / w) ** 2) * 14 + 18;
      if (steel && Math.abs(((Y + 200) % 14) - 7) < 2) return Pt(h + 1, RAMP.rust, { t: 0.5 }); // Stahlmanschetten
      if (hartVein(X * 2, Y, 21)) return Pt(h + 1, RAMP.purple, { t: 1 });
      return Pt(h, steel ? RAMP.steel2 : RAMP.flesh, { t: Math.abs(Math.sin(Y * 0.5)) < 0.12 ? -1 : 0 });
    }
  }

  // Knochendornen (ab v0.5.9): brechen am unteren Rand der Lappen durch das Fleisch, Spitzen nach außen unten
  let thorn = 0;
  for (const [x0, y0, x1, y1, wd] of HEART_THORNS) thorn = Math.max(thorn, sprSpike(X, Y, x0, y0, x1, y1, wd, 9));
  if (thorn && (body <= 0 || thorn > 4)) return Pt(body + thorn + 2, RAMP.bone, { t: thorn > 6 ? 1 : 0 });

  if (body <= 0) {
    // Fangranken-Ansätze ragen leicht über den Rand
    for (const [sx, sy] of HEART_SOCKETS) if (Math.hypot(X - sx, Y - sy) < 10) return Pt(8, RAMP.flesh, { t: -1 });
    return null;
  }

  // Rankenlöcher: Schließmuskel mit dunklem Loch
  for (const [sx, sy] of HEART_SOCKETS) {
    const d = Math.hypot(X - sx, Y - sy);
    if (d < 4) return { h: 2, m: RAMP.flesh, t: -6 };
    if (d < 10) return Pt(body + 6 - d * 0.3, RAMP.flesh, { t: Math.abs(Math.sin(Math.atan2(Y - sy, X - sx) * 6)) < 0.3 ? -1 : 1 });
  }

  // Eingewachsene Stationsplatten auf den Lappen (Rost, Nieten), teils von Fleisch überwulstet
  for (const [px, py, pa] of [
    [-70, -18, 0.35],
    [74, -22, -0.3],
    [-22, -34, 0.1]
  ]) {
    const [p, q] = rot(X - px, Y - py, pa);
    if (Math.abs(p) < 17 && Math.abs(q) < 11 && lump < 0.62) {
      const rivet = (Math.abs(Math.abs(p) - 14) < 1.3 && Math.abs(Math.abs(q) - 8) < 1.3);
      return Pt(body + 3, RAMP.rust, { t: rivet ? 1.5 : Math.abs(p) > 15.5 || Math.abs(q) > 9.5 ? -1.5 : 0 });
    }
  }

  // Leuchtende Pusteln wie am Reaktor
  const px = Math.floor((X + 300) / 15),
    py = Math.floor((Y + 300) / 15),
    ox = (px + 0.5) * 15 - 300 + (hash(px, py + 11) - 0.5) * 7,
    oy = (py + 0.5) * 15 - 300 + (hash(px + 3, py) - 0.5) * 7,
    pd = Math.hypot(X - ox, Y - oy);
  if (hash(px, py + 40) > 0.86 && pd < 2.8) return { h: body + 2, c: pd < 1.3 ? '#ffe0c8' : '#ff7a5a' };

  // Blutergüsse: kranke, violett-gelbe Flecken auf dem Muskel (Rauschen, nur wo es dick wird)
  const bruise = hartLump(X * 0.7 + 40, Y * 0.7, 29);
  if (bruise > 0.66) return Pt(body, MK_BRUISE, { t: bruise > 0.72 ? 0.5 : -0.5 });
  // Adern als erhabene violette Linien, Muskelfasern als feine Rillen schräg zur Spitze
  if (hartVein(X, Y, 5) || hartVein(X * 1.3, Y * 0.8, 17)) return Pt(body + 1.5, RAMP.purple, { t: 1 });
  const fiber = Math.abs(Math.sin((X * 0.8 + Y * (X < 0 ? 0.6 : -0.6)) * 0.45)) < 0.12;
  return Pt(body, RAMP.flesh, { t: (fiber ? -1 : lump > 0.62 ? 0.3 : -0.4) - (body < 8 ? 1 : 0) });
}

/* ---------- Fangranken ---------- */

/** Rankenglied 12 × 12: muskulöser Schlauch mit zwei Dornen. */
function hartVine(u, v) {
  const r = Math.hypot(u, v);
  const thorn = Math.max(
    artSegD(u, v, 0.4, -0.4, 0.95, -0.95) < 0.12 ? 3 : 0,
    artSegD(u, v, -0.4, 0.4, -0.95, 0.95) < 0.12 ? 3 : 0
  );
  if (r < 0.7) return Pt(ell(u, v, 0, 0, 0.7, 0.7, 4) + 1, RAMP.flesh, { t: Math.abs(u + v) < 0.12 ? -1 : 0 });
  if (thorn) return Pt(thorn, RAMP.bone);
  return null;
}

/** Rankenspitze 18 × 18: Knochenklaue aus drei gekrümmten Haken, Spitzen nach unten. */
function hartVineTip(u, v) {
  const r = Math.hypot(u, v + 0.35);
  if (r < 0.42) return Pt(ell(u, v, 0, -0.35, 0.42, 0.42, 5), RAMP.flesh, { t: 0.5 });
  let best = null;
  for (const s of [-1, 0, 1]) {
    // Haken: Bogen von der Wurzel nach außen und unten, am Ende nach innen gekrümmt
    for (let k = 0; k < 7; k++) {
      const t = k / 6,
        hx = s * (0.25 + Math.sin(t * 2.4) * 0.45) * (s ? 1 : 0),
        hy = -0.2 + t * 1.1,
        d = Math.hypot(u - hx, v - hy),
        wd = 0.2 * (1 - t * 0.8);
      if (d < wd) best = Un(best, Pt((1 - d / wd) * 3 + 2, RAMP.bone, { t: t > 0.8 ? 1 : 0 }));
    }
  }
  return best;
}

/** Erzeugt alle Sprites des Finales (beim Laden, bevor js/assets.js die PNG-Dateien darüberlegt). */
function buildHeartSprites() {
  SP.reactor = mkSpr(176, 150, hartReactor);
  SP.heartBig = mkSpr(256, 144, (u, v) => hartHeart(u, v, 0));
  SP.heartBigOpen = mkSpr(256, 144, (u, v) => hartHeart(u, v, 1));
  SP.heartVine = mkSpr(12, 12, hartVine);
  SP.heartVineTip = mkSpr(18, 18, hartVineTip);
}
buildHeartSprites();

/* ---------- Klänge des Finales (ab v0.6.38, Songs final1/final2/final3 in js/audio.js) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.heartChoir = 0.016;
MIX.heartVox = 0.03;
MIX.heartBrass = 0.04;
MIX.heartTimp = 0.55;

/**
 * Eine Chorstimme: drei leicht verstimmte Sägezähne durch zwei Formantfilter (wie ein gesungenes "ah"), mit
 * weichem Einsatz und sanftem Vibrato über ein langsames Verstimmen. f = Tonhöhe, d = Dauer, att = Einschwingzeit.
 */
function heartSing(f, t, d, vol, att) {
  const g = AC.createGain(),
    f1 = AC.createBiquadFilter(),
    f2 = AC.createBiquadFilter();
  f1.type = f2.type = 'bandpass';
  f1.frequency.value = 760; // erster Formant "a"
  f2.frequency.value = 1180; // zweiter Formant "a"
  f1.Q.value = 3;
  f2.Q.value = 4;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + att);
  g.gain.setValueAtTime(vol, t + Math.max(att, d - 0.12));
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  f1.connect(g);
  f2.connect(g);
  g.connect(padF);
  for (const det of [1, 1.006, 0.994]) {
    const o = AC.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * det, t);
    o.frequency.linearRampToValueAtTime(f * det * 1.003, t + d * 0.5); // leichtes Schweben
    o.connect(f1);
    o.connect(f2);
    o.start(t);
    o.stop(t + d + 0.03);
  }
}

/**
 * Neue Instrumente des Finales (über INSTR_EXT in playStep, je Sechzehntel):
 * heartChoir  großer Chor: der Akkord des Takts in Tenor- und Sopranlage auf "ah", lang ausgehalten (heartSing).
 * heartVox    der Chor singt das Leitmotiv: jede Note der Melodie (c.ev) als Chorstimme mit Unteroktave; so trägt
 *             der Chor das Motiv auch dort, wo kein 'lead' spielt.
 * heartBrass  Blechbläser-Schläge auf 1, 1+, 2+ und 3+: Akkord in drei Lagen aus Sägezähnen, deren Filter beim
 *             Anblasen hell aufreißt und schnell dunkler wird (das typische "Bläp" von Blech).
 * heartTimp   Pauken: auf der Eins der Grundton, auf der Drei die Quinte darunter (tiefer Sinus mit Fellrauschen);
 *             jeder vierte Takt endet mit einem Wirbel, der in die nächste Eins anschwillt.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, root, bass, iv, MX, ev } = c;

  if (on('heartChoir') && st == 0)
    for (const n of iv) {
      heartSing(mtof(root + n), t, barLen * 1.02, MX.heartChoir, barLen * 0.25);
      heartSing(mtof(root + 12 + n), t, barLen * 1.02, MX.heartChoir * 0.7, barLen * 0.3);
    }

  if (on('heartVox') && ev) {
    const d = dur * ev.len * 0.97;
    heartSing(mtof(ev.n), t, d, MX.heartVox, Math.min(0.08, d * 0.3));
    heartSing(mtof(ev.n - 12), t, d, MX.heartVox * 0.6, Math.min(0.08, d * 0.3));
  }

  if (on('heartBrass') && (st == 0 || st == 3 || st == 6 || st == 10)) {
    const f = AC.createBiquadFilter(),
      g = AC.createGain(),
      len = dur * (st == 0 ? 2.2 : 1.3);
    f.type = 'lowpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(700, t + 0.16);
    g.gain.value = 1;
    f.connect(g);
    g.connect(padF);
    for (const n of [0, 7, 12, 12 + iv[1], 19]) {
      const o = AC.createOscillator(),
        og = AC.createGain();
      o.type = 'sawtooth';
      o.frequency.value = mtof(root + n);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(MX.heartBrass, t + 0.015);
      og.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(og);
      og.connect(f);
      o.start(t);
      o.stop(t + len + 0.02);
    }
  }

  if (on('heartTimp')) {
    const hit = (fq, v) => {
      tone(fq, t, 0.5, 'sine', v, drumG, fq * 0.92, 0.003);
      noise(t, 0.08, v * 0.12, 'lowpass', 700, drumG);
    };
    if (st == 0) hit(mtof(bass + 12), MX.heartTimp);
    if (st == 8) hit(mtof(bass + 7), MX.heartTimp * 0.8);
    // Wirbel am Ende jedes vierten Takts, schwillt an
    if (barNo % 4 == 3 && st >= 12) hit(mtof(bass + 12), MX.heartTimp * (0.3 + (st - 12) * 0.15));
  }
});
