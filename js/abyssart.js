/* Biostorm · Tiefsee-Grundgegner für den Tiefenschlund (ab v0.5.15)
   Im Tiefenschlund (deep) sehen die normalen Gegner aus wie Raubtiere aus der lichtlosen Tiefe, im Stil des
   Leitrochens: fast schwarze Haut, Reihen kleiner Leuchtpunkte (Photophoren), Nadelzähne, blasse Perlaugen,
   Waben-Elektroorgane und Peitschenfäden mit Leuchtködern. Nur Optik: Bildgrößen, Trefferradien und Werte
   bleiben wie bei der alten Variante, darum passen die Trefferzonen weiter zum Bild.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (Leuchtpunkt-Reihe, Nadelzahn, Perlauge)
   2. Sprites der Variante "A" (segA, headA, sporeA, jellyA, dartA, splitA, miniA, en_rayA, en_bloatA, en_arcA,
      en_squidA), alle als austauschbare PNGs in assets/manifest.js
   3. Bewegte Zusätze (abyssFx): Leuchtköder, blinkende Photophoren, Nesselfäden, pochende Embryonen
   Dazu die Gallertfetzen debrisA als Trümmer des Tiefenschlunds (PFX_MAT.deep.debris).

   Haken: nestSpr() (js/nestart.js) wählt im Tiefenschlund die Variante A; drawEnemy (js/render.js) und
   drawSectorEnemy (js/sector.js) rufen danach abyssFx(). Alle anderen Sektoren behalten ihre Gegner.
   Geladen nach js/nestart.js (braucht mkSpr, Pt, Un, ell, rot, vnoise, hash, sprLimb, sprSpike aus js/sprites.js).
   Globale Namen beginnen mit abyss/ABYSS_. Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Tiefseehaut: blauschwarz mit einem Hauch Violett (dunkler als RAMP.storm) und durchscheinende Gallerte
// Haut so hell im Licht, dass die Gegner vor dem dunklen Himmel lesbar bleiben; dazu Weinrot für den Vampirkalmar
RAMP.abyssSkin = ['#04040e', '#0c0c24', '#181a3c', '#2a2c5c', '#454a88', '#7a82c0'];
RAMP.abyssGel = ['#020309', '#060a1a', '#0c142c', '#152242', '#22385e', '#3e6a8a'];
RAMP.abyssWine = ['#070208', '#180612', '#2c0a1e', '#48122e', '#6e2240', '#a04a62'];
for (const k of ['abyssSkin', 'abyssGel', 'abyssWine']) RGB[k] = RAMP[k].map(rgbOf);

/** Feste Farben: Leuchtpunkte, Köder, Zähne, Perlaugen, Nesselperlen, Embryonen, Tentakel. */
const ABYSS_COL = {
  glow: '#7ff0e0', // Photophoren (Türkis wie beim Leitrochen)
  pale: '#bffcff', // heller Kern der Leuchtpunkte
  lure: '#ff6ad5', // Leuchtköder (Magenta wie die Kiemen des Leitrochens)
  tooth: '#d8ecea', // Nadelzähne
  pearl: '#e8f4ff', // Perlaugen
  pupil: '#0a0814',
  gonad: '#c0306a', // rote Innereien der Qualle
  tent: ['#2a3266', '#181c44', '#0c0e26'] // Tentakel der Qualle: oben heller, unten dunkel
};

/** Ist gerade der Tiefenschlund aktiv? */
const abyssOn = () => typeof PAL != 'undefined' && PAL.th == 'deep';

/**
 * Leuchtpunkt-Reihe: liegt (u, v) auf einem der n Punkte entlang der Strecke (x0, y0)–(x1, y1)?
 * r = Punktradius. Gibt den Index des Punkts zurück oder -1.
 */
function abyssDots(u, v, x0, y0, x1, y1, n, r) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    if (Math.hypot(u - x0 - (x1 - x0) * t, v - y0 - (y1 - y0) * t) < r) return i;
  }
  return -1;
}

/**
 * Nadelzähne entlang einer waagerechten Kante bei v = edge zwischen u0 und u1, Spitzen zeigen in Richtung dir
 * (+1 nach unten, -1 nach oben). k = Zähne je Einheit, len = Zahnlänge. true, wenn (u, v) auf einem Zahn liegt.
 */
function abyssTeeth(u, v, u0, u1, edge, dir, k, len) {
  if (u < u0 || u > u1) return false;
  const d = (v - edge) * dir; // 0 an der Kante, wächst zur Spitze
  if (d < 0 || d > len) return false;
  const saw = Math.abs((((u - u0) * k) % 1) - 0.5) * 2; // 0 an jeder Zahnmitte
  return saw < 0.7 * (1 - d / len);
}

/** Perlauge: blasser Ball mit winziger Pupille und Glanzpunkt. Gibt ein Pixel zurück oder null. */
function abyssEye(u, v, cx, cy, r, h) {
  const d = Math.hypot(u - cx, v - cy);
  if (d >= r) return null;
  if (Math.hypot(u - cx + r * 0.35, v - cy + r * 0.35) < r * 0.3) return { h: h + 1, c: '#ffffff' };
  if (d < r * 0.35) return { h: h + 0.5, c: ABYSS_COL.pupil };
  return { h: h + 0.5, c: d < r * 0.7 ? ABYSS_COL.pearl : '#9cb0c8' };
}

/* ---------- 2. Sprites der Variante A ---------- */

/** Erzeugt die Tiefsee-Sprites. Gleiche Bildgrößen wie Variante B bzw. die alten Sektor-Sprites. */
function buildAbyssSprites() {
  // Aalwurm, Segment: Knochenplatte über schwarzer Haut, je Seite ein Leuchtpunkt, kurze Seitenstacheln
  SP.segA = mkSpr(10, 10, (u, v) => {
    const au = Math.abs(u);
    if (Math.hypot(au - 0.62, v - 0.15) < 0.12) return { h: 6, c: au > 0.66 ? ABYSS_COL.glow : ABYSS_COL.pale };
    const spine = sprSpike(u, v, Math.sign(u) * 0.55, -0.1, Math.sign(u) * 0.98, -0.42, 0.14, 4);
    return Un(
      Pt(ell(u, v, 0, 0, 0.82, 0.9, 5), RAMP.abyssSkin, { t: au > 0.5 ? -1 : 0 }),
      au < 0.14 && v < 0.5 ? Pt(5.6 + (Math.sin(v * 12) > 0 ? 0.6 : 0), RAMP.bone, { t: -1 }) : null, // Knochengrat
      spine ? Pt(spine, RAMP.bone, { t: -1 }) : null
    );
  });
  // Aalwurm, Kopf (Maul nach unten): weit aufgerissener Unterkiefer mit Nadelzähnen, Perlaugen hoch am Schädel,
  // Leuchtreihe an den Wangen. Den Köder an der Angel davor zeichnet abyssFx.
  SP.headA = mkSpr(12, 12, (u, v) => {
    const au = Math.abs(u);
    const eye = abyssEye(au, v, 0.42, -0.2, 0.2, 6);
    if (eye) return eye;
    // Schlund: dunkles Loch, oben und unten Zähne nach innen
    if (ell(u, v, 0, 0.5, 0.62, 0.36, 1) > 0) {
      if (abyssTeeth(u, v, -0.6, 0.6, 0.2, 1, 3.2, 0.3)) return { h: 5, c: ABYSS_COL.tooth };
      if (abyssTeeth(u, v, -0.5, 0.5, 0.86, -1, 3.6, 0.28)) return { h: 4, c: ABYSS_COL.tooth };
      return { h: 2, c: v > 0.5 ? '#2a0a1c' : '#140410' };
    }
    if (abyssDots(au, v, 0.72, -0.05, 0.62, 0.45, 3, 0.07) >= 0) return { h: 6, c: ABYSS_COL.glow };
    return Un(
      Pt(ell(u, v, 0, 0.05, 0.92, 0.95, 6), RAMP.abyssSkin, { t: au > 0.6 ? -1 : 0 }),
      v < -0.1 ? Pt(ell(u, v, 0, -0.35, 0.5, 0.55, 6.8), RAMP.bone, { t: -2 }) : null
    );
  });
  // Nesselspore: kleiner schwarzer Seeigel mit langen, dünnen Nadeln; der Kern glimmt türkis
  SP.sporeA = mkSpr(12, 12, (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u),
      da = Math.abs(((((a * 12) / TAU) % 1) + 1.5) % 1 - 0.5); // 12 Nadeln
    if (r < 0.16) return { h: 6, c: ABYSS_COL.pale };
    if (r < 0.26) return { h: 5.5, c: ABYSS_COL.glow };
    if (r > 0.82 && r < 0.98 && da < 0.06) return { h: 3, c: ABYSS_COL.glow }; // leuchtende Nadelspitzen
    return Un(
      Pt(ell(u, v, 0, 0, 0.56, 0.56, 4.5), RAMP.abyssSkin, { t: 1 }),
      r < 1 && da < 0.12 * (1 - r) + 0.03 ? Pt((1 - r) * 5 + 1, RAMP.bone, { t: 0 }) : null
    );
  });
  // Tiefseequalle: dunkle, durchscheinende Glocke mit Rippen, roten Innereien und einem Kranz Leuchtpunkte am Saum
  SP.jellyA = mkSpr(18, 14, (u, v) => {
    if (v > 0.45) return null;
    const bell = ell(u, v, 0, 0.45, 0.98, 1.35, 7);
    if (bell <= 0) return null;
    // Saum: Leuchtpunkte in gleichmäßigem Abstand
    if (v > 0.3 && Math.abs(((u * 5.5) % 1 + 1) % 1 - 0.5) < 0.16) return { h: 5, c: ABYSS_COL.glow };
    // Innereien: vier rote Bögen um die Mitte, darin ein blasser Kern
    if (Math.hypot(u, v + 0.05) < 0.16) return { h: 7, c: ABYSS_COL.pale };
    const gon = Math.hypot(Math.abs(u) - 0.3, v + 0.02);
    if (gon < 0.13) return { h: 6.5, c: gon < 0.06 ? '#ff6a9a' : ABYSS_COL.gonad };
    const rib = Math.abs(Math.sin(u * 9)) > 0.93;
    return Pt(bell, RAMP.abyssGel, { t: rib ? 1 : v < -0.6 ? -1 : 0 });
  });
  // Viperfisch-Pfeil (16 Drehungen, Kopf bei +u): schlanker, schwarzer Leib, Maul voller Nadelzähne, Perlauge,
  // Leuchtpunkte am Bauch und dünne, zerrissene Flossen statt der violetten Flügel
  SP.dartA = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      const eye = abyssEye(u, v, 0.48, -0.08, 0.13, 5);
      if (eye) return eye;
      // Zähne ragen aus dem Maul nach vorn und über den Kiefer
      if (u > 0.55 && u < 0.92 && Math.abs(v) < 0.18) {
        const saw = Math.abs(((u * 9) % 1) - 0.5);
        if (Math.abs(v) > 0.06 && saw < 0.2) return { h: 5, c: ABYSS_COL.tooth };
      }
      if (abyssDots(u, v, -0.45, 0.16, 0.3, 0.16, 4, 0.06) >= 0) return { h: 4.5, c: ABYSS_COL.glow };
      const fin = s => Pt(ell(u, v, -0.3, s * 0.4, 0.36, 0.22, 1.6), RAMP.abyssSkin, { t: 2 });
      return Un(
        Pt(ell(u, v, 0.05, 0, 0.82, 0.22, 4), RAMP.abyssSkin, { t: v < -0.08 ? 1 : 0 }),
        fin(1),
        fin(-1),
        Pt(ell(u, v, -0.82, 0, 0.18, 0.12, 2), RAMP.abyssSkin) // Schwanzansatz
      );
    })
  );
  // Laichballen (Spalter): Kugel aus Gallerte voller Eier, in jedem Ei ein dunkler Embryo mit Leuchtauge.
  // Die sechs alten Brennpunkte liegen an derselben Stelle: dort sitzen die großen Eier.
  SP.splitA = mkSpr(22, 22, (u, v) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4,
        ex = Math.cos(a) * 0.55,
        ey = Math.sin(a) * 0.55,
        d = Math.hypot(u - ex, v - ey);
      if (d < 0.2) {
        if (Math.hypot(u - ex - 0.04, v - ey - 0.03) < 0.05) return { h: 10, c: ABYSS_COL.glow }; // Leuchtauge
        // Embryo als gekrümmtes Komma im Ei
        const ca = Math.atan2(v - ey, u - ex) - a;
        if (d < 0.12 && Math.cos(ca) > -0.2) return { h: 9.5, c: '#14102c' };
        return { h: 9, c: d < 0.16 ? '#1f5a62' : '#123040' };
      }
    }
    // kleine Eier dazwischen
    const sx = Math.floor((u + 1) * 5),
      sy = Math.floor((v + 1) * 5),
      cu = (sx + 0.5) / 5 - 1,
      cv = (sy + 0.5) / 5 - 1;
    const egg = hash(sx + 11, sy + 7) > 0.55 && Math.hypot(u - cu, v - cv) < 0.08 && Math.hypot(u, v) < 0.8;
    return Pt(ell(u, v, 0, 0, 0.92, 0.92, 8), RAMP.abyssGel, {
      t: egg ? 2 : Math.abs(Math.sin(u * 7 + Math.sin(v * 5) * 2)) < 0.14 ? -1.4 : 0
    });
  });
  // Brut (aus dem Laichballen): winziger schwarzer Fisch mit großem Leuchtauge und Zahnreihe
  SP.miniA = mkSpr(8, 8, (u, v) => {
    if (Math.hypot(u, v + 0.15) < 0.28) return { h: 4, c: Math.hypot(u, v + 0.15) < 0.12 ? ABYSS_COL.pale : ABYSS_COL.glow };
    if (v > 0.35 && v < 0.62 && Math.abs(((u * 6) % 1 + 1) % 1 - 0.5) < 0.22 && Math.abs(u) < 0.5) return { h: 3, c: ABYSS_COL.tooth };
    return Pt(ell(u, v, 0, 0, 0.9, 0.9, 4), RAMP.abyssSkin, { t: 1 });
  });
  // Sturmrochen (Kopf nach rechts): ein kleiner Verwandter des Leitrochens. Schwarze Schwingen mit zerfranster
  // Hinterkante, Knorpelstrahlen mit Leuchtpunkten, Waben-Organ am Rücken, Nadelzähne vorn, Schwanz als Peitsche.
  SP.en_rayA = mkSpr(18, 12, (u, v) => {
    const av = Math.abs(v);
    const eye = abyssEye(u, av, 0.5, 0.2, 0.08, 5);
    if (eye) return eye;
    // Schwanz: dünne Peitsche nach links, am Ende ein Leuchtköder
    if (u < -0.88 && av < 0.09) return { h: 2, c: ABYSS_COL.lure };
    if (u < -0.45 && av < 0.06) return Pt(1.5, RAMP.abyssSkin, { t: 1 });
    const fray = 0.07 * Math.max(0, Math.sin(av * 30)) * Math.min(1, av * 1.6) * (u < 0.1 ? 1 : 0);
    const d = av / 0.98 + ((u - 0.12) / 0.8) ** 2 + fray;
    if (d >= 1) return null;
    const h = (1 - d) * 5 + 1;
    // Nadelzähne an der Schnauze
    if (u > 0.72 && av < 0.16 && Math.abs(((v * 14) % 1 + 1) % 1 - 0.5) < 0.2) return { h: h + 1, c: ABYSS_COL.tooth };
    // Waben-Organ in der Rückenmitte
    if (Math.hypot((u - 0.05) / 0.28, v / 0.14) < 1) {
      const cx = u * 12,
        cy = v * 10 + (Math.floor(u * 12) % 2) * 0.5,
        wall = Math.min(Math.abs(cx - Math.round(cx)), Math.abs(cy - Math.round(cy)));
      return wall < 0.18 ? Pt(h + 0.5, RAMP.abyssSkin, { t: 1 }) : { h: h + 0.3, c: '#2a9a8c' };
    }
    // Knorpelstrahlen nach außen, mit Leuchtpunkten an den Enden
    const ang = Math.atan2(av, u - 0.1),
      rib = Math.abs(((ang * 4) % 1 + 1) % 1 - 0.5);
    if (rib < 0.09 && av > 0.2) return av > 0.58 && av < 0.72 ? { h: h + 0.5, c: ABYSS_COL.glow } : Pt(h + 0.4, RAMP.abyssSkin, { t: 1 });
    return Pt(h, RAMP.abyssSkin, { t: av > 0.6 ? -1 : 0 });
  });
  // Gasblase: Schwimmblase einer Staatsqualle, dunkle Haut mit glimmenden Adern; der orange Kern bleibt als Warnung
  SP.en_bloatA = mkSpr(16, 16, (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u);
    if (r < 0.3) return { h: 7, c: r < 0.14 ? '#fff0c8' : '#ffb46a' };
    if (r < 0.4) return { h: 6, c: '#b3401a' };
    const body = ell(u, v, 0, 0, 0.95, 0.95, 7);
    if (body <= 0) return null;
    // Adern: von innen nach außen, leicht geschwungen, glimmen rötlich
    const vein = Math.abs(Math.sin(a * 5 + r * 3 + vnoise(u * 3 + 5, v * 3) * 2)) < 0.12;
    if (vein && r < 0.85) return { h: body, c: r < 0.6 ? '#9a3a2a' : '#5a1e24' };
    // Nesselknospen am Rand
    if (abyssDots(Math.abs(u), v, 0.55, 0.62, 0.2, 0.86, 3, 0.07) >= 0) return { h: body + 0.5, c: ABYSS_COL.lure };
    return Pt(body, RAMP.abyssSkin, { t: r > 0.8 ? -1 : 1 });
  });
  // Funkenqualle: kleine schwarze Glocke mit zwei Elektrodenhörnern, blassem Kern (Signal) und Leuchtsaum
  SP.en_arcA = mkSpr(11, 11, (u, v) => {
    if (Math.hypot(u, v + 0.1) < 0.24) return { h: 5, c: '#e6fbff' };
    for (const s of [-1, 1]) {
      const horn = sprSpike(u, v, s * 0.45, -0.35, s * 0.85, -0.95, 0.16, 4);
      if (horn) return Math.hypot(u - s * 0.8, v + 0.88) < 0.14 ? { h: 5, c: ABYSS_COL.pale } : Pt(horn, RAMP.bone, { t: -1 });
    }
    if (v > 0.35) return Math.abs(Math.sin(u * 9)) < 0.3 ? Pt(1.5, RAMP.abyssSkin, { t: 2 }) : null;
    const bell = ell(u, v, 0, 0.35, 0.95, 1.2, 5);
    if (bell > 0 && v > 0.15) return { h: bell, c: Math.abs(Math.sin(u * 8)) < 0.4 ? ABYSS_COL.glow : '#15625f' };
    return Pt(bell, RAMP.abyssSkin, { t: 1 });
  });
  // Vampirkalmar: schwarzroter Mantel mit Flossen wie Ohren, große Augen (bleiben gelb), Arme mit Hautsegel und
  // Dornen (Cirren), an den Armspitzen Leuchtpunkte
  SP.en_squidA = mkSpr(14, 18, (u, v) => {
    const au = Math.abs(u);
    if (Math.hypot(au - 0.35, v - 0.15) < 0.13) return Math.hypot(au - 0.35, v - 0.15) < 0.05 ? { h: 7, c: '#2a0505' } : { h: 6, c: '#ffe14a' };
    if (v > 0.35) {
      // Arme: acht Streifen, verbunden durch ein dunkles Hautsegel; Dornen als helle Punkte
      const arm = Math.abs(Math.sin(u * 7 + v * 2)) < 0.35 && au < 0.82;
      if (arm && v > 0.85 && hash(Math.floor(u * 9 + 20), 3) > 0.3) return { h: 3, c: ABYSS_COL.glow };
      if (arm && Math.abs(((v * 9) % 1) - 0.5) < 0.12 && Math.sin(u * 7 + v * 2) > 0) return { h: 3, c: ABYSS_COL.tooth };
      if (arm) return Pt(2.6 - v, RAMP.abyssWine, { t: 0 });
      if (au < 0.75 * (1.2 - v)) return Pt(1.2, RAMP.abyssSkin, { t: 1 }); // Hautsegel zwischen den Armen
      return null;
    }
    // Flossen oben links und rechts
    const fin = ell(au, v, 0.72, -0.62, 0.26, 0.18, 3);
    const mantle = ell(u, v, 0, -0.15, 0.82, 0.85, 7);
    if (mantle <= 0 && fin > 0) return Pt(fin, RAMP.abyssWine, { t: 1 });
    if (abyssDots(au, v, 0.22, -0.75, 0.62, -0.15, 3, 0.06) >= 0 && mantle > 0) return { h: mantle + 0.5, c: ABYSS_COL.glow };
    return Pt(mantle, RAMP.abyssWine, { t: Math.abs(Math.sin(u * 10)) < 0.2 ? -1 : 0 });
  });
}
buildAbyssSprites();

/**
 * Gallertfetzen (ab v0.5.16): Trümmer im Tiefenschlund, wenn etwas explodiert (z. B. eine Gasblase in ihrer
 * Feuerwolke). Durchscheinend blauschwarze Gallerte über dunkler Haut, in zwei Formen ein verlöschender
 * Leuchtpunkt. Ersetzt dort die grünen Fleischbrocken (debrisB); pfxChunk aus js/particles.js.
 */
SP.debrisA = [0, 1, 2, 3].map(f =>
  pfxChunk(f + 24, RAMP.abyssGel, RAMP.abyssSkin, (u, v, k) => (k % 2 == 0 && Math.hypot(u - 0.1, v + 0.1) < 0.15 ? ABYSS_COL.glow : null))
);
PFX_MAT.deep.debris = 'debrisA';

/* ---------- 3. Bewegte Zusätze (nur Zeichnen, aus drawEnemy/drawSectorEnemy) ---------- */

/**
 * Bewegtes zu einem Gegner im Tiefenschlund: e = Gegner, x/y = Mitte in Spielpixeln.
 * Jeder Gegner bekommt über seine Lage einen eigenen Versatz, damit nicht alle im Gleichtakt leuchten.
 * Leuchten über gxGlow fällt bei "Klassisch" weg; die festen Pixel (Köder, Fäden) bleiben.
 */
function abyssFx(e, x, y) {
  if (!abyssOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1,
    blink = 0.5 + 0.5 * Math.sin(tt * 3 + s * TAU);
  switch (e.k) {
    case 'seg':
      if (e.head) {
        // Angel aus der Stirn, an der Spitze ein pendelnder Köder vor dem Maul
        const lx2 = x + Math.sin(tt * 2.5 + s * 6) * 2,
          ly2 = y + 9;
        gxLine(x, y - 2, lx2, ly2, 0.5, '#3a4270', 0.9);
        gxCircle(lx2, ly2, 1, ABYSS_COL.lure);
        gxGlow(lx2, ly2, 5, ABYSS_COL.lure, 0.35 + blink * 0.3);
      }
      break;
    case 'jelly':
      // Nesselperlen an den Tentakeln funkeln nacheinander
      for (let k = -2; k <= 2; k++) {
        const j = (tt * 4 + k * 1.7 + s * 9) % 9,
          xx = x + k * 3 + Math.sin(e.t * 4 + k + j * 0.5) * 1.5 * (j / 4);
        gxRect(snap(xx), y + 1 + j, 0.5, 0.5, ABYSS_COL.pale);
      }
      gxGlow(x, y, 9, ABYSS_COL.gonad, 0.15 + blink * 0.15);
      break;
    case 'split': {
      // Embryonen zucken: ihre Leuchtaugen blitzen einzeln auf
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU + 0.4,
          on = Math.sin(tt * 5 + j * 2.1 + s * 6) > 0.6;
        if (on) gxGlow(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 3, ABYSS_COL.glow, 0.7);
      }
      break;
    }
    case 'spore':
      gxGlow(x, y, 6, ABYSS_COL.glow, 0.2 + blink * 0.2);
      break;
    case 'ray': {
      // Leuchtköder am Schwanzende (Schwanz zeigt gegen die Flugrichtung)
      const tx = x - (e.dir < 0 ? -1 : 1) * 9;
      gxGlow(tx, y, 4, ABYSS_COL.lure, 0.3 + blink * 0.3);
      break;
    }
    case 'bloat':
      // Nesselfäden hängen unter der Blase und wehen
      for (const dx of [-4, -1, 2, 5]) {
        const by = y + Math.sin(e.t * 2) * 2 + 6;
        for (let j = 0; j < 7; j++) {
          const xx = x + dx + Math.sin(tt * 3 + dx + j * 0.6) * (j / 6) * 1.5;
          gxRect(snap(xx), by + j, 0.5, 0.5, j == 6 ? ABYSS_COL.lure : '#2f3266');
        }
      }
      break;
    case 'squid':
      // Leuchtpunkte an den Armspitzen blinken (Vampirkalmar lockt mit Licht)
      gxGlow(x, y + 8, 6, ABYSS_COL.glow, 0.15 + blink * 0.25);
      break;
  }
}

/* ---------- Boss-Thema des Leviathans (ab v0.6.38, Teilwechsel in js/levi.js) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.abyssWhale = 0.045;
MIX.abyssBolt = 0.16;

/**
 * Instrumente des Leviathan-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * abyssWhale  Walruf: alle zwei Takte ein tiefer, hohler Ruf, der langsam eine Quinte hinauf gleitet und auf dem
 *             zweiten Takt wieder absinkt (zwei verstimmte Dreiecke durch den Flächenfilter, weicher Einsatz).
 * abyssBolt   Blitzschlag: in jedem zweiten Takt auf der Vier+ ein greller Rauschknall mit tiefem Donner danach,
 *             im Mahlstrom (Teil 3) zusätzlich ein zweiter Schlag kurz vor der Eins.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, barLen, barNo, root, MX } = c;

  if (on('abyssWhale') && barNo % 2 == 0 && st == 0) {
    const f = mtof(root + 12),
      up = barLen * 0.9;
    for (const det of [1, 1.007]) {
      tone(f * det, t, up, 'triangle', MX.abyssWhale, padF, f * det * 1.5, up * 0.5); // hinauf
      tone(f * 1.5 * det, t + up, barLen, 'triangle', MX.abyssWhale * 0.8, padF, f * det * 0.94, barLen * 0.2); // absinken
    }
  }

  if (on('abyssBolt') && barNo % 2 == 1 && (st == 14 || (on('kick8') && st == 7))) {
    noise(t, 0.09, MX.abyssBolt, 'highpass', 3500, drumG); // greller Knall
    noise(t + 0.03, 0.5, MX.abyssBolt * 0.6, 'lowpass', 260, drumG); // rollender Donner
    tone(55, t + 0.02, 0.45, 'sine', MX.abyssBolt * 1.4, drumG, 32);
  }
});

/*
 * Boss-Thema Leviathan 'boss_levi': Cis-Moll wie der Tiefenschlund. Das Leitmotiv ist ein weiter Walruf G#–C#–G#
 * über die Oktave. Teil 1 gleitet (Kick, Bass, Walruf), Teil 2 bringt das Gewitter (Blitzschläge, Chor, Verzerrung,
 * Motiv eine Oktave höher), Teil 3 ist der Mahlstrom: kreisendes Arpeggio, Doppel-Kick, Blech und das neapolitanische
 * D (die Akkordfläche kippt einen Halbton über den Grundton).
 */
bossSongAdd('boss_levi', {
  lead: 'sawtooth',
  cut: 2000,
  stages: [
    { bpm: 140, order: [0, 1] },
    { bpm: 148, order: [2, 3] },
    { bpm: 156, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Atmen: der Ruf aus der Tiefe über ruhigem Puls
    {
      ch: 'C#m C#m A G#',
      play: 'kick bass abyssWhale drone hat tom lead',
      mel: 'G#4 - - - C#5 - - - | G#5 - - - - - . . | A4 - - - C#5 - E5 - | D#5 - - - C5 - - -'
    },
    {
      ch: 'C#m A F#m G#m C#m A B G#',
      play: 'kick snareHalf hat bass16 abyssWhale pad lead',
      mel:
        'G#4 - C#5 - G#5 - - - | E5 - - - C#5 - - - | F#5 - - - A5 - G#5 - | D#5 - - - B4 - - - |' +
        'G#4 - C#5 - G#5 - - - | A5 - - - E5 - C#5 - | D#5 - F#5 - B5 - A5 - | G#5 - - - C5 - D#5 -'
    },
    // Teil 2 · Gewitter: Blitze, Chor, Verzerrung, der Ruf eine Oktave höher
    {
      ch: 'C#m A F#m G#m C#m A B G#',
      play: 'kick snare hat16 bass16 abyssWhale abyssBolt choir dist lead',
      mel:
        'C#6 - G#5 - C#6 - G#6 - | E6 - - - C#6 - A5 - | F#6 - E6 - C#6 - A5 - | B5 - - - G#5 - D#5 - |' +
        'C#6 - G#5 - C#6 - G#6 - | A6 - - - G#6 - E6 - | F#6 - D#6 - B5 - D#6 - | C6 - - - G#5 - - -'
    },
    {
      ch: 'A B C#m C#m',
      play: 'kick snare hat16 bass16 abyssBolt choir tom riser lead',
      mel: 'A5 - - - B5 - C#6 - | D#6 - - - F#6 - - - | G#6 - - - - - E6 - | C#6 - - - - - - -'
    },
    // Teil 3 · Mahlstrom: alles kreist, Doppel-Kick, Blech, der Ruf voll ausgespielt
    {
      ch: 'C#m A F#m G#m C#m A D G#',
      play: 'kick8 snare hat16 bass16 arp16 abyssWhale abyssBolt dist stab choir lead',
      mel:
        'G#5 - C#6 - G#6 - C#6 - | E6 - A6 - E6 - C#6 - | F#6 - A6 - F#6 - C#6 - | G#6 - - - D#6 - B5 - |' +
        'G#5 - C#6 - G#6 - C#6 - | E6 - A6 - G#6 - E6 - | F#6 - - - D6 - A5 - | G#5 - C6 - D#6 - G#6 -'
    },
    {
      ch: 'A D G# G#',
      play: 'kick8 snare hat16 bass16 abyssWhale abyssBolt dist stab choir bell riser lead',
      mel: 'E6 - - - C#6 - A5 - | F#6 - - - D6 - A5 - | G#6 - - - - - D#6 - | C6 - - - - - - -'
    }
  ]
});
