/* Biostorm · Maskenträger: Gegner der Trugbild-Bastion (ab v0.5.34)
   In der Trugbild-Bastion (holo) tragen die normalen Gegner die gestohlenen Gesichter des Vielgesichtigen: blasse
   Porzellanmasken mit leeren Augenschlitzen und stummem Mund, eingefasst in dunkles Festungsviolett mit
   Magenta-Nähten. An den Rändern reißt das Bild in versetzte Zeilen (Bildfehler in Magenta und Cyan), denn
   keiner dieser Leiber ist ganz echt. Nur Optik: Bildgrößen, Trefferradien und Werte bleiben wie bei den alten
   Sprites, darum passen die Trefferzonen weiter zum Bild. Warnzeichen bleiben eindeutig: die spiegelnde Platte
   des geschlossenen Spiegelschiffs (Schüsse prallen ab), sein offenes Magenta-Gesicht (verwundbar), das
   Cyan-Auge der Glitch-Drohne, die Linse des Projektors und die Linsenleiste des Scanners.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (Maske, Bildfehler-Zeilen, Facettenplatte)
   2. Sprites der Variante "T" für Grundgegner (headT, segT, sporeT, jellyT, dartT, barnT, splitT, miniT) und die
      eigenen Gegner der Bastion (en_mimicT, en_mimicOpenT, en_blinkT, en_projectorT, en_scanT)
   3. Hindernisse (rockT/rockXLT über ROCK_KEY.holo, zerbrochene Statuenköpfe) und Maskensplitter debrisT
   4. Bewegtes (masqFx): flackernde Augenschlitze, Bildfehler-Streifen
   5. Abschuss als Bildzerfall (pfxDerez): das Bild reißt in Zeilen, Pixel steigen auf, Maskensplitter fallen

   Haken: nestSpr() (js/nestart.js) wählt in der Trugbild-Bastion die Variante T; drawEnemy (js/render.js) und
   holoDrawKind (js/holo.js) rufen danach masqFx(); killE (js/game.js) wählt das Material 'derez'. Trugbilder
   (Täuschungen ohne Schatten, holoSpr) zeigen dieselben Sprites, flimmernd und ohne Schatten: die Regel des
   Sektors bleibt lesbar. Geladen nach js/holoart.js (braucht RAMP.neon, holoNeon, holoCyan, dazu mkSpr, Pt, Un,
   ell, rot, hash, sprSpike, sprLimb aus js/sprites.js und artBox, artFacet, artShard, artCell aus
   js/sectorart.js). Globale Namen beginnen mit masq/MASQ_ (Buchstabe T wie Trugbild). Zeichenfunktionen ändern
   keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Porzellan der Masken: kühles Lavendelweiß, hell genug, dass jeder Gegner vor dem dunklen Festungsboden sofort
// als Umriss lesbar ist (die Bastion soll bedrohlich wirken, nicht finster)
RAMP.masq = ['#140c1e', '#33264a', '#5e4e78', '#9686b0', '#cdc2de', '#f3ecfa'];
RGB.masq = RAMP.masq.map(rgbOf);

/** Feste Farben: leere Augen, Magenta-Glut, Cyan-Bildfehler, Riss. */
const MASQ_COL = {
  void: '#0a0614', // leere Augenhöhle, stummer Mund
  glow: '#ff5ad8', // glühende Augenschlitze (Magenta)
  hot: '#ffd0f4', // heller Kern der Glut
  cyan: '#78fff0', // Bildfehler, Tränenspur
  crack: '#2a1a3a', // Riss im Porzellan
  tent: ['#7a4aa0', '#4a2a6e', '#2e1a48'] // Kabelschleier der Schleierträger (statt Quallententakel)
};

/** Ist gerade die Trugbild-Bastion aktiv (nicht in Bonus-Etappe oder Abschluss)? */
const masqOn = () => typeof PAL != 'undefined' && PAL.th == 'holo' && !(G && (G.phase == 'bonus' || G.phase == 'clear'));

/**
 * Porzellanmaske mit Mitte (cx, cy), Radien rx/ry und Höhe h. Leicht nach unten verjüngtes Oval mit Nasengrat,
 * zwei schräg zur Mitte abfallenden Augenschlitzen (böser Blick) und schmalem Mund.
 * o = { glow: Augen glühen Magenta, crack: Riss von oben, tear: Cyan-Tränenspur, open: offener Mund (Glut),
 * one: nur ein großes Mittelauge (Zyklop) }. Liefert ein Pixel oder null.
 */
function masqFace(u, v, cx, cy, rx, ry, h, o = {}) {
  const du = (u - cx) / rx,
    dv = (v - cy) / ry,
    w = 1 - Math.max(0, dv) * 0.28, // unten schmaler (Kinn)
    q = (du / w) ** 2 + dv ** 2;
  if (q > 1) return null;
  const hh = h * (0.45 + 0.55 * Math.sqrt(1 - q));
  // Augen: Mandelschlitze, außen höher als innen
  if (o.one) {
    const r = Math.hypot(du, (dv + 0.12) * 1.3);
    if (r < 0.34) return { h: hh, c: r < 0.13 ? '#ffffff' : r < 0.22 ? MASQ_COL.cyan : '#1f9aa6' };
  } else
    for (const s of [-1, 1]) {
      const ex = du - s * 0.38,
        ey = dv + 0.16 + s * ex * 0.4;
      if (Math.abs(ex) < 0.28 && Math.abs(ey) < 0.13 - Math.abs(ex) * 0.25)
        return { h: hh - 0.5, c: o.glow ? (Math.abs(ey) < 0.035 ? MASQ_COL.hot : MASQ_COL.glow) : MASQ_COL.void };
    }
  // Mund: schmaler Strich, offen = glühender Schlund
  if (o.open) {
    const m = ((du / 0.3) ** 2 + ((dv - 0.5) / 0.22) ** 2);
    if (m < 1) return { h: hh - 0.5, c: m < 0.35 ? MASQ_COL.hot : MASQ_COL.glow };
  } else if (Math.abs(dv - 0.52) < 0.05 && Math.abs(du) < 0.24) return { h: hh - 0.4, c: MASQ_COL.void };
  // Riss: zackig von oben nach unten über die rechte Wange
  if (o.crack && dv < 0.35 && Math.abs(du - 0.12 - dv * 0.25 - Math.sin(dv * 11) * 0.05) < 0.045) return { h: hh - 0.6, c: MASQ_COL.crack };
  // Tränenspur in Cyan unter dem linken Auge (Bildfehler, der wie eine Träne herunterläuft)
  if (o.tear && Math.abs(du + 0.42) < 0.06 && dv > -0.02 && dv < 0.75) return { h: hh, c: MASQ_COL.cyan };
  // Nasengrat und Stirnwulst
  const ridge = (Math.abs(du) < 0.07 && dv > -0.15 && dv < 0.3) || Math.abs(dv + 0.42) < 0.05 ? 0.5 : 0;
  return Pt(hh + ridge, RAMP.masq, { t: dv < -0.55 ? 1 : du > 0.55 ? -1 : 0 });
}

/**
 * Bildfehler: Versatz einer Pixelzeile y (seed = Muster je Gegnerart). Etwa jede sechste Zeile ist nach links
 * oder rechts verrutscht. Liefert den Versatz in u-Einheiten (0 = Zeile heil).
 */
const masqShift = (y, seed, k = 0.16) => (hash(y, seed) > 0.83 ? k * (hash(y, seed + 1) > 0.5 ? 1 : -1) : 0);

/** Farbe einer verrutschten Zeile: Magenta nach rechts, Cyan nach links (wie ein verschobener Farbkanal). */
const masqShiftCol = s => (s > 0 ? MASQ_COL.glow : MASQ_COL.cyan);

/**
 * Zerrissenes Bild: zeichnet fn(u, v) mit verrutschten Zeilen (masqShift). Die Zeile bleibt schattiert, nur der
 * überstehende Rand leuchtet im Farbkanal der Richtung, auf der anderen Seite bleibt eine Lücke.
 */
function masqTorn(fn, u, v, y, seed, k = 0.16) {
  const s = masqShift(y, seed, k),
    p1 = fn(u - s, v);
  if (!s || !p1) return p1;
  return fn(u, v) ? p1 : { h: p1.h, c: masqShiftCol(s) };
}

/** Festungsplatte: Facetten mit Magenta-Naht (wie am Vielgesichtigen). f = Facettenhöhe, h = Höhe. */
function masqPlate(u, v, f, h, t = 0) {
  if (f < 0.06) return { h, c: holoNeon(0.45 + f * 4) };
  return Pt(h, RAMP.neon, { t: v < -0.3 ? t + 1 : u > 0.4 ? t - 1 : t });
}

/* ---------- 2. Sprites der Variante T ---------- */

/** Erzeugt die Sprites der Maskenträger. Gleiche Bildgrößen wie die alten Sprites der Bastion. */
function buildMasqSprites() {
  // Maskenwurm, Glied: Facettenwirbel mit Magenta-Naht und je Seite einem Dorn nach hinten
  SP.segT = mkSpr(10, 10, (u, v) => {
    const au = Math.abs(u),
      thorn = sprSpike(au, v, 0.55, 0.05, 0.98, -0.65, 0.18, 4);
    if (thorn) return thorn < 1.2 ? { h: thorn + 1, c: MASQ_COL.glow } : Pt(thorn + 1, RAMP.neon, { t: 1 });
    const f = artFacet(u, v, 6, 0.86, 0);
    if (f <= 0) return null;
    if (Math.hypot(u, v) < 0.16) return { h: 5, c: MASQ_COL.cyan }; // Lichtkern im Wirbel
    return masqPlate(u, v, f, 2.5 + f * 4);
  });
  // Maskenwurm, Kopf (Blick nach unten): Maske mit glühenden Schlitzen, darüber eine Krone aus drei Dornen
  SP.headT = mkSpr(12, 12, (u, v) => {
    for (const j of [-1, 0, 1]) {
      const sp = sprSpike(u, v, j * 0.3, -0.45, j * 0.5, -0.98 + Math.abs(j) * 0.12, 0.13, 5);
      if (sp) return sp < 1.4 ? { h: sp + 1, c: MASQ_COL.glow } : Pt(sp + 2, RAMP.neon, { t: 1 });
    }
    const hood = ell(u, v, 0, -0.08, 0.92, 0.82, 4);
    const face = masqFace(u, v, 0, 0.1, 0.8, 0.86, 6, { glow: true });
    if (face) return face;
    return hood ? masqPlate(u, v, artFacet(u, v + 0.1, 5, 1, 0.3), hood) : null;
  });
  // Spore: schwebende kleine Maske, aus der sechs dünne Kabel mit glühenden Enden ragen
  SP.sporeT = mkSpr(12, 12, (u, v, x, y) => {
    const face = masqTorn((a, b) => masqFace(a, b, 0, 0, 0.52, 0.6, 5, { crack: true }), u, v, y, 21, 0.12);
    if (face) return face;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.26,
        tx = Math.cos(a) * 0.95,
        ty = Math.sin(a) * 0.95;
      if (Math.hypot(u - tx, v - ty) < 0.13) return { h: 3, c: MASQ_COL.glow };
      const c = sprSpike(u, v, Math.cos(a) * 0.4, Math.sin(a) * 0.45, tx, ty, 0.1, 2.5);
      if (c) return Pt(c + 0.5, RAMP.neon, { t: 1 });
    }
    return null;
  });
  // Schleierträger (Qualle): breite Maske unter einer Kapuze aus Facettenplatten; die Kabel darunter zeichnet
  // drawEnemy wie die alten Tentakel (Farben MASQ_COL.tent)
  const veil = (u, v) => {
    const face = masqFace(u, v, 0, 0.16, 0.5, 0.74, 7, { tear: true });
    if (face) return face;
    // Kapuze: oben breit, an den Seiten bis fast nach unten, unten offen; zwei Dornen oben
    for (const sg of [-1, 1]) {
      const sp = sprSpike(u, v, sg * 0.45, -0.5, sg * 0.7, -0.98, 0.14, 4);
      if (sp) return sp < 1.2 ? { h: sp + 1, c: MASQ_COL.glow } : Pt(sp + 2, RAMP.neon, { t: 1 });
    }
    const hood = 1 - Math.abs(u) / (0.98 - Math.max(0, v) * 0.18) - Math.max(0, -v - 0.3) * 1.3;
    if (hood <= 0 || v > 0.86) return null;
    return masqPlate(u, v, artFacet(u * 0.8, v + 0.3, 7, 1.1, 0.2), 2 + hood * 6, -1);
  };
  SP.jellyT = mkSpr(18, 14, (u, v, x, y) => masqTorn(veil, u, v, y, 23, 0.1));
  // Spiegelsplitter (Pfeil, 16 Drehungen, Spitze bei +u): schmale Scherbe mit Spiegelglanz, hinten eine kleine
  // Maske, die nach vorn starrt
  SP.dartT = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      const shard = artShard(u, v, -0.3, 0, 0, 1.25, 0.34, 4);
      if (shard) {
        if (Math.abs(v + 0.02) < 0.05 && u > 0.1) return { h: shard + 1, c: '#ffffff' }; // Glanzgrat
        return { h: shard + 1, c: v < 0 ? '#b8fff8' : '#4fd8e0' };
      }
      const face = masqFace(u, v, -0.5, 0, 0.36, 0.42, 4, { glow: true });
      if (face) return face;
      // Zwei Dornen nach hinten außen
      for (const s of [-1, 1]) {
        const sp = sprSpike(u, v, -0.55, s * 0.25, -0.98, s * 0.7, 0.14, 3);
        if (sp) return Pt(sp + 0.5, RAMP.neon, { t: 1 });
      }
      return null;
    })
  );
  // Wandauge: halbe Maske im Wandsockel, das Auge (mit Pupille) zeichnet drawEnemy
  SP.barnT = mkSpr(12, 12, (u, v) => {
    if (u < -0.4) {
      const h = artBox(u + 0.7, v, 0.35, 0.95, 3);
      return h ? masqPlate(u, v, Math.abs(v * 3) % 1 < 0.12 ? 0 : 1, h) : null;
    }
    const face = masqFace(u, v, -0.15, 0, 0.75, 0.85, 5, { crack: true });
    return face;
  });
  // Vielgesicht (Spalter): Facettenkugel, aus der vier Masken in alle Richtungen starren; in der Mitte eine
  // Magenta-Naht in Kreuzform
  SP.splitT = mkSpr(22, 22, (u, v) => {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.8,
        cx = Math.cos(a) * 0.5,
        cy = Math.sin(a) * 0.5;
      // Maske um die eigene Achse gedreht, damit sie nach außen blickt
      const [p, q] = rot(u - cx, v - cy, a - Math.PI / 2),
        face = masqFace(p, q, 0, 0, 0.28, 0.32, 9, { glow: k % 2 == 0 });
      if (face) return face;
    }
    // Dornenkranz zwischen den Masken
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.8 + Math.PI / 4,
        sp = sprSpike(u, v, Math.cos(a) * 0.6, Math.sin(a) * 0.6, Math.cos(a) * 0.99, Math.sin(a) * 0.99, 0.14, 6);
      if (sp) return sp < 1.6 ? { h: sp + 1, c: MASQ_COL.glow } : Pt(sp + 2, RAMP.neon, { t: 1 });
    }
    const body = ell(u, v, 0, 0, 0.8, 0.8, 8);
    if (!body) return null;
    if ((Math.abs(u) < 0.05 || Math.abs(v) < 0.05) && Math.hypot(u, v) < 0.3) return { h: body + 0.5, c: holoNeon(1 - Math.hypot(u, v) * 2) };
    return masqPlate(u, v, artFacet(u, v, 8, 0.85, 0.4), body);
  });
  // Maskensplitter (aus dem Vielgesicht): halbe Maske mit gezacktem Bruch und einem glühenden Auge
  SP.miniT = mkSpr(8, 8, (u, v) => {
    if (u > 0.15 + Math.sin(v * 9) * 0.12) return null; // Bruchkante
    return masqFace(u, v, 0, 0, 0.9, 0.95, 4, { glow: true });
  });

  /* Eigene Gegner der Bastion */

  // Spiegelschiff: wie bisher Pfeilrumpf mit Spiegelflügeln. Zu: die Flügel decken eine spiegelnde Platte, in der
  // ein blasses Gesicht zu sehen ist (Schüsse prallen ab). Offen: darunter schreit eine Maske mit glühendem Mund
  // (verwundbar). Dazu Dornen am Bug.
  const mimic = open => (u, v) => {
    const au = Math.abs(u);
    const hull = 1 - au / 0.42 - Math.abs(v - 0.05) / 0.95;
    const wx = open ? 0.72 : 0.5,
      wy = open ? -0.35 : 0,
      wing = 1 - Math.abs(au - wx) / 0.3 - Math.abs(v - wy) / 0.5;
    let best = null;
    // Flügelkanten mit kleinen Dornen nach außen
    const thorn = sprSpike(au, v, wx + 0.18, wy + 0.25, wx + 0.3, wy + 0.62, 0.08, 5);
    if (thorn) best = Pt(thorn + 2, RAMP.neon, { t: 1 });
    if (wing > 0) {
      const glint = Math.abs(u * 0.7 + v - (open ? -0.6 : -0.1)) < 0.08;
      best = Un(best, glint ? { h: 4 + wing * 3, c: '#ffffff' } : Pt(3 + wing * 4, RAMP.holo, { t: 1 + (v < wy ? 1 : 0) }));
    }
    if (hull > 0) {
      const face = open ? masqFace(u, v, 0, 0.12, 0.26, 0.3, 8, { glow: true, open: true }) : null;
      if (face) best = Un(best, face);
      else best = Un(best, masqPlate(u, v, artFacet(u * 2, v, 4, 1, 0), 3 + hull * 6));
    }
    // Zu: spiegelnde Platte über der Kanzel, darin ein blasses Gesicht (nur Linien)
    if (!open && au < 0.26 && Math.abs(v - 0.1) < 0.32) {
      const du = u / 0.22,
        dv = (v - 0.1) / 0.28,
        eye = Math.abs(Math.abs(du) - 0.42) < 0.22 && Math.abs(dv + 0.2) < 0.12,
        mouth = Math.abs(du) < 0.3 && Math.abs(dv - 0.45) < 0.08;
      best = Un(best, { h: 9, c: au < 0.04 ? '#ffffff' : eye || mouth ? '#5ab8c8' : '#9ae8f0' });
    }
    return best;
  };
  SP.en_mimicT = mkSpr(20, 18, mimic(0));
  SP.en_mimicOpenT = mkSpr(20, 18, mimic(1));

  // Glitch-Drohne: zerrissener Maskenkopf mit einem einzigen Cyan-Auge, die Zeilen springen wild
  const cyclops = (u, v) => {
    const face = masqFace(u, v, 0, 0.05, 0.72, 0.88, 6, { one: true, crack: true });
    if (face) return face;
    // Zwei Hörner
    for (const sg of [-1, 1]) {
      const sp = sprSpike(u, v, sg * 0.4, -0.6, sg * 0.8, -0.98, 0.14, 4);
      if (sp) return Pt(sp + 2, RAMP.neon, { t: 1 });
    }
    return null;
  };
  SP.en_blinkT = mkSpr(14, 14, (u, v, x, y) => masqTorn(cyclops, u, v, y, 3, 0.24));

  // Projektor-Turm: achteckiger Sockel, drei Streben, oben die Cyan-Linse. Zwischen den Streben starren drei
  // kleine Masken nach außen (die Gesichter, die er an die Wände wirft).
  SP.en_projectorT = mkSpr(24, 24, (u, v) => {
    const base = artFacet(u, v, 8, 0.95, Math.PI / 8);
    if (base <= 0) return null;
    const r = Math.hypot(u, v + 0.1);
    if (r < 0.22) return { h: 10, c: holoCyan(1 - r * 4) };
    if (r < 0.32) return Pt(9, RAMP.neon, { t: 1 });
    const a = Math.atan2(v + 0.1, u);
    for (let k = 0; k < 3; k++) {
      const b = (k / 3) * TAU + Math.PI / 6 + Math.PI / 3,
        cx = Math.cos(b) * 0.56,
        cy = Math.sin(b) * 0.56 - 0.1,
        [p, q] = rot(u - cx, v - cy, b - Math.PI / 2),
        face = masqFace(p, q, 0, 0, 0.2, 0.24, 7, {});
      if (face) return face;
    }
    const strut = Math.abs(((((a / TAU + 1) * 3) % 1) + 1) % 1 - 0.5) > 0.42;
    if (strut && r < 0.75) return Pt(7, RAMP.neon, { t: 0 });
    if (base < 0.12) return { h: 4, c: '#a01e80' };
    return Pt(3 + base * 4, RAMP.neon, { t: -1 });
  });

  // Scanner: Maskenhelm mit langem Visierschlitz in Cyan (von dort fällt der Suchkegel), Hörner statt Antennen
  SP.en_scanT = mkSpr(20, 16, (u, v) => {
    for (const s of [-1, 1]) {
      const horn = sprSpike(u, v, s * 0.5, -0.4, s * 0.88, -0.98, 0.13, 5);
      if (horn) return horn < 1.3 ? { h: horn + 1, c: MASQ_COL.glow } : Pt(horn + 2, RAMP.neon, { t: 1 });
    }
    const body = artBox(u, v + 0.05, 0.88, 0.6, 6);
    if (!body) return null;
    if (v > 0.22 && v < 0.42 && Math.abs(u) < 0.72) return { h: 7, c: holoCyan(1 - Math.abs(u)) }; // Visier
    const face = masqFace(u, v, 0, -0.05, 0.5, 0.5, 7, { glow: true });
    if (face && v < 0.2) return face;
    return masqPlate(u, v, artFacet(u, v * 1.5, 6, 1, 0), body);
  });
}

/* ---------- 3. Hindernisse und Trümmer ---------- */

/**
 * Zerbrochener Statuenkopf: Facettenbrocken aus Festungsmetall, auf dem eine riesige, gesprungene Maske liegt;
 * aus dem Bruch leuchtet eine Magenta-Naht. seed = Form, fx/fy/fr = Lage und Größe der Maske.
 */
const masqStatue = (seed, fx, fy, fr, hh) => (u, v) => {
  const f = artFacet(u + 0.08 * Math.sin(v * 5 + seed), v, 6, 0.92, seed);
  if (f <= 0) return null;
  const face = masqFace(u, v, fx, fy, fr, fr * 1.15, hh + 2, { crack: true, glow: seed % 2 == 1 });
  if (face) return face;
  if (Math.abs(u * 0.6 - v + 0.1 * Math.sin(u * 7 + seed)) < 0.05) return { h: f * hh, c: holoNeon(0.6 + f) };
  return masqPlate(u, v, f, f * hh);
};

/** Erzeugt Brocken und Trümmer der Maskenträger. */
function buildMasqObstacles() {
  SP.rockT = mkSpr(24, 24, masqStatue(3, -0.05, -0.08, 0.5, 9));
  SP.rockXLT = mkSpr(48, 48, (u, v) =>
    Un(masqStatue(7, -0.12, -0.15, 0.48, 14)(u * 1.05, v * 1.05), masqStatue(11, 0, 0, 0.6, 9)((u + 0.5) * 2, (v - 0.45) * 2))
  );
  // Maskensplitter: Porzellanscherben, eine mit Augenschlitz, eine mit Magenta-Riss
  SP.debrisT = [0, 1, 2, 3].map(f =>
    pfxChunk(f + 90, RAMP.masq, null, (u, v, k) => {
      if (k == 0 && Math.abs(v + 0.05 - u * 0.3) < 0.09 && Math.abs(u) < 0.4) return MASQ_COL.void;
      if (k == 1 && Math.abs(u - v * 0.5) < 0.07) return MASQ_COL.glow;
      if (k == 3 && v > 0.3) return '#4a2a6e'; // Rückseite aus Festungsmetall
      return null;
    })
  );
}

buildMasqSprites();
buildMasqObstacles();

/* ---------- 4. Bewegtes ---------- */

/**
 * Bewegtes zu einem Gegner in der Trugbild-Bastion: e = Gegner, x/y = Mitte in Spielpixeln. Augenschlitze
 * glimmen im eigenen Takt, ab und zu läuft ein Bildfehler-Streifen quer über den Leib. Leuchten über gxGlow
 * fällt bei "Klassisch" weg, die Sprites tragen Augen und Nähte ohnehin selbst.
 */
function masqFx(e, x, y) {
  if (!masqOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1,
    pulse = 0.5 + 0.5 * Math.sin(tt * 4 + s * TAU),
    // Bildfehler: kurz und selten, je Gegner zu anderer Zeit
    glitch = Math.sin(tt * 1.7 + s * 40) > 0.94;
  const band = (w, dy) => {
    if (!glitch) return;
    const yy = snap(y + dy + ((tt * 30) % 4)),
      off = Math.sin(tt * 50 + s * 9) > 0 ? 1 : -1;
    gxRect(snap(x - w / 2 + off * 2), yy, w, 0.5, MASQ_COL.glow, 0.55);
    gxRect(snap(x - w / 2 - off * 2), yy + 0.5, w, 0.5, MASQ_COL.cyan, 0.45);
  };
  switch (e.k) {
    case 'seg':
      if (e.head) gxGlow(x, y - 1, 6, MASQ_COL.glow, 0.2 + pulse * 0.3);
      break;
    case 'spore':
      gxGlow(x, y, 7, MASQ_COL.glow, 0.15 + pulse * 0.2);
      band(10, -2);
      break;
    case 'jelly':
      gxGlow(x, y + 2, 9, MASQ_COL.cyan, 0.12 + pulse * 0.15);
      band(16, -1);
      break;
    case 'split':
      // Die Augen der vier Masken glühen reihum auf
      for (let j = 0; j < 4; j += 2) {
        const a = (j / 4) * TAU + 0.8,
          on = Math.sin(tt * 3 + j * 1.6 + s * 6) > 0.2;
        if (on) gxGlow(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, MASQ_COL.glow, 0.6);
      }
      band(20, 0);
      break;
    case 'blink':
      band(14, -1);
      break;
    case 'scan':
    case 'mimic':
    case 'projector':
      band(e.k == 'projector' ? 22 : 18, 0);
      break;
  }
}

/* ---------- 5. Abschuss als Bildzerfall (aus pfxExplosion, Material 'derez') ---------- */

/**
 * Maskenträger zerstört: kein Feuerball, sondern ein Bildzerfall. Ein greller Scanstrich blitzt quer auf, der
 * Leib reißt in Zeilen, die in Magenta und Cyan auseinandergleiten, einzelne Pixel steigen wie Asche aus Licht
 * nach oben, und Porzellansplitter der Maske fallen trudelnd zu Boden. n = Stärke, big = großer Gegner.
 */
function pfxDerez(x, y, n, big) {
  const w = big ? 40 : 22; // Breite des zerreißenden Bilds (Logik-Einheiten)
  pfxFlash(x, y, big ? 10 : 6, '#ffffff', 0.05);
  // Scanstrich: eine helle Zeile, die kurz quer über das Ziel blitzt
  for (let i = -w * 1.4; i <= w * 1.4; i += 2) pfxAdd(PK.DROP, x + i, y, 0, 0, 0.09, { c: '#ffffff', g: 0, d: 0, s: 1 });
  // Zeilen gleiten auseinander: abwechselnd Magenta nach rechts, Cyan nach links
  const rows = big ? 8 : 5;
  for (let r = 0; r < rows; r++) {
    const yy = y + (r - (rows - 1) / 2) * 3.5,
      dir = r % 2 ? 1 : -1,
      sp = R(90, big ? 240 : 170),
      col = dir > 0 ? MASQ_COL.glow : MASQ_COL.cyan;
    for (let i = -w / 2; i <= w / 2; i += 2)
      if (Math.random() < 0.85) pfxAdd(PK.DROP, x + i, yy, dir * sp, 0, R(0.3, 0.5), { c: col, g: 0, d: 3, s: 2 });
  }
  // Lichtpixel steigen auf und verlöschen
  for (let i = pfxN(big ? 16 : 8); i-- > 0; )
    pfxAdd(PK.EMBER, x + R(-w / 2, w / 2), y + R(-8, 8), R(-15, 15), R(-70, -30), R(0.5, 1.1), {
      c: Math.random() < 0.5 ? MASQ_COL.glow : MASQ_COL.cyan,
      g: 0,
      d: 1.2
    });
  // Porzellansplitter der Maske
  for (let i = pfxN(big ? 5 : 2); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(50, big ? 200 : 130));
    pfxAdd(PK.DEBRIS, x, y, vx, vy, R(0.7, 1.1) * (big ? 1.3 : 1), {
      c: 'debrisT',
      f: (Math.random() * 4) | 0,
      s: R(0.6, 1.1),
      d: 1.6,
      w: R(-9, 9),
      drift: PFX_CFG.scroll,
      hc: MASQ_COL.glow
    });
  }
  pfxRing(x, y, big ? 18 : 10, MASQ_COL.glow, 0.2);
}

/* ---------- 6. Mini-Boss Spiegelwächter ---------- */

/**
 * Spiegelwächter als Maskenträger (Variante T, gleiche Mitte und gleicher Trefferradius wie das alte Sprite):
 * der gepanzerte Leib mit dem Magenta-Augenkranz bleibt (er glüht, wenn der Schild zersprungen ist, und zeigt
 * so das Trefferfenster), dazu vier gestohlene Gesichter auf den Brustplatten, sechs Spinnenbeine mit
 * glühenden Klauen, lange Hörner und hinter dem Kopf ein Kranz aus zersprungenen Spiegelscherben.
 */
function buildMasqPrism() {
  const body = (u, v) => {
    const h = ell(u, v, 0, 0, 0.86, 0.8, 14);
    if (!h) return null;
    const r = Math.hypot(u, v + 0.05);
    // Augenkranz in der Mitte (Schwachstelle, wie bisher)
    if (r < 0.2) return { h: h + 1, c: r < 0.09 ? '#ffffff' : MASQ_COL.glow };
    if (Math.abs(r - 0.3) < 0.05) return { h: h + 0.5, c: '#a01e80' };
    // Vier Gesichter auf den Brustplatten, die oberen beiden mit glühenden Augen
    for (const [fx, fy, g] of [[-0.48, -0.32, 1], [0.48, -0.32, 1], [-0.5, 0.3, 0], [0.5, 0.3, 0]]) {
      const face = masqFace(u, v, fx, fy, 0.2, 0.24, h + 1, { glow: !!g, crack: !g });
      if (face) return face;
    }
    const f = artFacet(u, v, 6, 0.95, 0);
    return masqPlate(u, v, f < 0.07 ? 0 : f, h, v < -0.3 ? 1 : 0);
  };
  const extra = (u, v) => {
    let best = null;
    // Spiegelkranz: zersprungene Scherben fächern hinter dem Kopf nach oben auf
    for (let j = -4; j <= 4; j++) {
      const a = -Math.PI / 2 + j * 0.3,
        sh = artShard(u, v, Math.cos(a) * 0.3, Math.sin(a) * 0.3 - 0.1, a, 0.62 - Math.abs(j) * 0.04, 0.09, 5);
      if (sh) best = Un(best, { h: sh + 1, c: Math.abs(j) % 2 ? '#b8fff8' : sh > 3 ? '#ffffff' : '#4fd8e0' });
    }
    for (const s of [-1, 1]) {
      // Sechs Spinnenbeine (statt vier), Klauen glühen
      for (const [ky, kx] of [[-0.25, 1], [0.12, 0.96], [0.45, 0.88]]) {
        const leg = sprLimb(u, v, [[s * 0.55, ky], [s * 0.88 * kx, ky - 0.32], [s * 0.99 * kx, ky + 0.42]], 0.065, 6);
        if (leg) best = Un(best, leg.t > 0.93 ? { h: leg.h + 1, c: MASQ_COL.glow } : Pt(leg.h + 2, RAMP.neon, { t: leg.t < 0.5 ? 0 : -1 }));
      }
      // Lange Hörner nach oben außen, Spitzen in Cyan
      const horn = sprSpike(u, v, s * 0.3, -0.5, s * 0.72, -0.99, 0.11, 9);
      if (horn) best = Un(best, horn < 2 ? { h: horn + 1, c: MASQ_COL.cyan } : Pt(horn + 4, RAMP.neon, { t: 1 }));
    }
    // Kopfkamm: fünf Stacheln mit hellen Spitzen
    for (let j = -2; j <= 2; j++) {
      const sp = sprSpike(u, v, j * 0.1, -0.55, j * 0.13, -0.8, 0.05, 7);
      if (sp) best = Un(best, sp < 1.5 ? { h: sp + 1, c: '#ffb0ee' } : Pt(sp + 2, RAMP.neon, { t: 1 }));
    }
    return best;
  };
  SP.en_prismT = mkSpr(96, 88, sprGrow(body, { kx: 0.57, ky: 0.6, oy: 0.06 }, extra));
}
buildMasqPrism();

/* ---------- 7. Klänge der Maskerade (Musik lv11 in js/audio.js, ab v0.5.36) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.masqVox = 0.035;
MIX.masqTick = 0.06;
MIX.masqStutter = 0.12;

/** Vokale des Maschinenchors als zwei Formanten (Hz): a, o, u, e, i. Wechseln je Takt. */
const MASQ_VOWELS = [
  [730, 1090],
  [570, 840],
  [300, 870],
  [530, 1840],
  [390, 1990]
];

/**
 * Eine synthetische Stimme: zwei verstimmte Sägezähne durch zwei Formantfilter, die während des Tons vom Vokal
 * v0 zum Vokal v1 gleiten (der Mund verformt sich). Geht in den Musikbus und in den Hall. f = Tonhöhe,
 * t/d = Beginn/Dauer, vol = Lautstärke, att = Einschwingzeit.
 */
function masqVoice(f, t, d, vol, v0, v1, att) {
  const g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + att);
  g.gain.setValueAtTime(vol, t + Math.max(att, d - 0.12));
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  g.connect(musG);
  g.connect(musRev);
  for (let k = 0; k < 2; k++) {
    const bp = AC.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 6;
    bp.frequency.setValueAtTime(v0[k], t);
    bp.frequency.linearRampToValueAtTime(v1[k], t + d);
    bp.connect(g);
    for (const dt of [0.996, 1.005]) {
      const o = AC.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * dt, t);
      // leichtes, mechanisch gleichmäßiges Vibrato: Stimmen ohne Atem
      const lfo = AC.createOscillator(),
        lg = AC.createGain();
      lfo.frequency.value = 5.2;
      lg.gain.value = f * 0.006;
      lfo.connect(lg);
      lg.connect(o.frequency);
      o.connect(bp);
      o.start(t);
      lfo.start(t);
      o.stop(t + d + 0.05);
      lfo.stop(t + d + 0.05);
    }
  }
}

/**
 * Neue Instrumente der Trugbild-Bastion (über INSTR_EXT in playStep, je Sechzehntel):
 * masqVox      Maschinenchor: auf jeder Eins singen drei Stimmen den Akkord, der Vokal gleitet über den Takt
 *              (a → o, e → u …). In jedem zweiten Takt bricht der Chor in der zweiten Hälfte ab und stottert:
 *              derselbe Akkord in sechs kurzen Fetzen, wie ein hängendes Bild
 * masqTick     Uhrwerk: Tick und Tack auf jeder Achtel (hell/dunkel, trocken), auf jeder Eins schlägt die Unruh
 *              mit einem tiefen Klonk und einem kurzen Metallklang; alle vier Takte wird das Werk aufgezogen
 *              (schnelles Ratschen)
 * masqStutter  Bildfehler-Beat: an wenigen, je Takt anderen Stellen reißt der Beat in Zweiunddreißigstel-
 *              Wiederholer aus Kick und Rauschen, die nach unten fallen; am Ende jedes zweiten Takts ein Bandstopp
 *              (ein Ton sackt durch, als würde die Maschine kurz stehenbleiben)
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, root, iv, MX } = c;

  if (on('masqVox') && st == 0) {
    const a = MASQ_VOWELS[barNo % 5],
      b = MASQ_VOWELS[(barNo * 3 + 2) % 5],
      broken = barNo % 2 == 1,
      len = broken ? barLen * 0.5 : barLen * 1.02;
    for (let k = 0; k < 3; k++) masqVoice(mtof(root + 12 + iv[k]), t, len, MX.masqVox, a, b, barLen * 0.18);
    // Stottern: sechs kurze Fetzen desselben Akkords in der zweiten Takthälfte
    if (broken)
      for (let j = 0; j < 6; j++) {
        const at = t + barLen * 0.5 + j * dur * 0.75 * (j < 4 ? 1 : 1.6);
        for (let k = 0; k < 3; k++) masqVoice(mtof(root + 12 + iv[k]), at, dur * 0.5, MX.masqVox * (1 - j * 0.1), b, b, 0.004);
      }
  }

  if (on('masqTick') && st % 2 == 0) {
    const tick = (st / 2) % 2 == 0;
    noise(t, 0.012, MX.masqTick, 'bandpass', tick ? 4800 : 2600, drumG);
    tone(tick ? 2400 : 1500, t, 0.03, 'sine', MX.masqTick * 0.35, drumG, 0, 0.001);
    if (st == 0) {
      tone(95, t, 0.22, 'sine', MX.masqTick * 2.2, drumG, 60, 0.002); // Klonk der Unruh
      bell(mtof(root + 31), t, 0.4, MX.masqTick * 0.25, bellG); // kurzer Metallklang
    }
  }
  // Aufziehen: alle vier Takte am Taktende ein schnelles Ratschen
  if (on('masqTick') && barNo % 4 == 3 && st == 12)
    for (let j = 0; j < 9; j++) noise(t + j * dur * 0.42, 0.008, MX.masqTick * 0.8, 'bandpass', 3400 + j * 120, drumG);

  if (on('masqStutter')) {
    // Wiederholer: an ein bis zwei Stellen je Takt (nie auf der Eins) acht Zweiunddreißigstel, die abfallen
    if (st > 2 && st % 2 == 1 && hash(barNo * 7, st) > 0.82)
      for (let j = 0; j < 8; j++) {
        const at = t + j * dur * 0.5,
          k = 1 - j * 0.09;
        tone(150 - j * 9, at, dur * 0.4, 'sine', MX.masqStutter * k, drumG, 50, 0.001);
        noise(at, dur * 0.25, MX.masqStutter * 0.3 * k, 'bandpass', 2200 - j * 160, drumG);
      }
    // Bandstopp: am Ende jedes zweiten Takts sackt ein Ton durch
    if (barNo % 2 == 1 && st == 14) {
      const f = mtof(root + 24);
      tone(f, t, dur * 2, 'square', MX.masqStutter * 0.18, padF, f * 0.25, 0.004);
      noise(t, dur * 2, MX.masqStutter * 0.12, 'lowpass', 900, drumG);
    }
  }
});

/* ---------- Boss-Thema des Vielgesichtigen (ab v0.6.38, Teilwechsel in js/mirage.js) ---------- */

// Lautstärke der neuen Klangfarbe (Abmischung wie die übrigen Instrumente in MIX)
MIX.masqBox = 0.03;

/**
 * Instrument des Vielgesichtigen-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * masqBox  Spieluhr: zwei Oktaven über dem Akkord läuft in Achteln Grundton, Terz, Quinte und die große Septime
 *          (das harte H über C), hell und glockig. In manchen Takten hakt sie: der Ton auf der Drei wiederholt
 *          sich in Sechzehnteln, danach schweigt sie bis zum Taktende (die Maske stottert).
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barNo, root, iv, MX } = c;
  if (!on('masqBox')) return;
  const stuck = hash(barNo * 13 + 5, 3) > 0.6;
  if (stuck && st > 11) return; // nach dem Hänger schweigt sie
  const hang = stuck && st >= 8;
  if (!hang && st % 2) return;
  const n = hang ? iv[2] : [iv[0], iv[1], iv[2], 11][(st / 2) % 4];
  bell(mtof(root + 24 + n), t, dur * (hang ? 0.8 : 2.5), MX.masqBox, bellG);
});

/*
 * Boss-Thema Der Vielgesichtige 'boss_mirage': C-Moll mit hartem H und phrygischem Des wie die Trugbild-Bastion.
 * Das Leitmotiv ist eine Spieluhr-Melodie C–Es–G–H, die stotternd abbricht (wiederholte Töne), darüber singt der
 * kalte Maschinenchor, darunter tickt das Uhrwerk. Teil 1 ist das Maskenspiel, Teil 2 der Spiegelsaal (Bildfehler-
 * Beat, Arpeggio, Chor, Motiv höher, im Zwischenteil kurz das schöne Gesicht in As-Dur), Teil 3 der Bildzerfall:
 * alles zerhackt, Doppel-Kick, Blech.
 */
bossSongAdd('boss_mirage', {
  lead: 'square',
  cut: 2200,
  stages: [
    { bpm: 144, order: [0, 1] },
    { bpm: 152, order: [2, 3] },
    { bpm: 160, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Maskenspiel: Spieluhr und Uhrwerk, das Motiv hakt
    {
      ch: 'Cm Cm Ab G',
      play: 'kick masqTick masqBox masqVox bass hat lead',
      mel: 'C5 - Eb5 - G5 - B5 - | C6 - - - . . . . | C5 - Eb5 - G5 - B5 - | B5 B5 B5 . . . . .'
    },
    {
      ch: 'Cm Ab Cm G Cm Fm Db G',
      play: 'kick snareHalf hat bass16 masqTick masqBox masqVox lead',
      mel:
        'C5 - Eb5 - G5 - B5 - | C6 - - - Ab5 - Eb5 - | C5 - Eb5 - G5 - B5 - | D6 D6 D6 . B5 - G5 - |' +
        'C5 - Eb5 - G5 - C6 - | Ab5 - - - F5 - C5 - | Db6 - - - Ab5 - F5 - | B5 B5 B5 . D6 - - -'
    },
    // Teil 2 · Spiegelsaal: Bildfehler-Beat, Arpeggio, Chor, das Motiv eine Oktave höher
    {
      ch: 'Cm Ab Cm G Cm Fm Db G',
      play: 'kick snare hat16 bass16 masqTick masqStutter masqBox masqVox arp16 choir lead',
      mel:
        'C6 - Eb6 - G6 - B6 - | C7 - Ab6 - Eb6 - C6 - | C6 - Eb6 - G6 - B6 - | D7 D7 D7 . B6 - G6 - |' +
        'Eb6 - G6 - C7 - Eb7 - | C7 - Ab6 - F6 - C6 - | Db7 - Ab6 - F6 - Db6 - | B6 B6 B6 B6 . . . .'
    },
    {
      ch: 'Ab Eb Fm G',
      play: 'kick snare hat bass16 masqVox choir bell glitch riser lead',
      mel: 'C6 - - - Bb5 - Ab5 - | G5 - - - - - Eb5 - | F5 - Ab5 - C6 - Db6 - | B5 - - - - - - -'
    },
    // Teil 3 · Bildzerfall: alles zerhackt, Doppel-Kick und Blech
    {
      ch: 'Cm Ab Cm G Cm Db Cm G',
      play: 'kick8 snare hat16 bass16 masqTick masqStutter masqBox masqVox glitch dist stab choir lead',
      mel:
        'C6 Eb6 G6 B6 C7 - . . | Ab6 - Eb6 - C6 - Ab5 - | C6 Eb6 G6 B6 C7 - . . | D7 D7 D7 D7 B6 B6 G6 G6 |' +
        'C6 - G6 - Eb6 - C7 - | Db7 - Ab6 - F6 - Db6 - | C7 - G6 - Eb6 - C6 - | B6 B6 B6 . . . D7 -'
    },
    {
      ch: 'Cm Db Cm G',
      play: 'kick8 snare hat16 bass16 masqStutter masqTick glitch dist stab choir riser lead',
      mel: 'C6 C6 C6 . Eb6 - G6 - | Db7 - - - Ab6 - F6 - | C7 C7 C7 . G6 - Eb6 - | B6 - - - - - - -'
    }
  ]
});
