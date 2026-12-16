/* Biostorm · Erfrorene Gegner im Frostschweif (ab v0.5.25)
   Im Frostschweif (ice) sehen die normalen Gegner aus wie Wesen, die im Kometeneis erfroren sind und trotzdem
   weiterfliegen: schwarzblaues, erfrorenes Fleisch mit violetten Frostbeulen, Eisnadeln, die aus dem Leib
   herauswachsen, eine Kruste aus Raureif auf der Oberseite, milchig tote Augen und eine Atemfahne aus Reif.
   Passend zu den eingefrorenen Wesen im Boden des Sektors (rimeCorpse in js/backgrounds.js).
   Nur Optik: Bildgrößen, Trefferradien und Werte bleiben wie bei der alten Variante, darum passen die
   Trefferzonen weiter zum Bild.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (totes Auge, Eisnadel, Frostbeule, Reifkruste)
   2. Sprites der Variante "K" (Kälte): segK, headK, sporeK, jellyK, dartK, splitK, miniK und die Sektor-Gegner
      en_shardK, en_spinnerK, en_mirrorK, en_cometK und die Gletscherkrabbe en_crabK/en_crabOpenK (Mini-Boss),
      alle als austauschbare PNGs in assets/manifest.js
   3. Bewegte Zusätze (rimeFx): Atemfahnen aus Reif, Eiszapfen unter der Qualle, glimmende Kokons
   4. Abschuss: Der Leib zerspringt in Eissplitter und Reifstaub (pfxShatter, Trümmer debrisK)

   Haken: nestSpr() (js/nestart.js) wählt im Frostschweif die Variante K; drawEnemy (js/render.js) und die
   Zeichnung der Frostschweif-Gegner (js/frost.js) rufen danach rimeFx(); killE (js/game.js) wählt das Material
   'rime' für pfxExplosion (js/particles.js). Alle anderen Sektoren behalten ihre Gegner.
   Geladen nach js/abyssart.js (braucht mkSpr, Pt, Un, ell, rot, vnoise, hash, sprSpike aus js/sprites.js).
   Globale Namen beginnen mit rime/RIME_ (frost/FROST_ gehört der Spiellogik in js/frost.js).
   Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Erfrorenes Fleisch: schwarzblau mit einem Hauch Violett, hell genug, dass die Gegner vor dem dunklen Eis lesbar
// bleiben; dazu die Frostbeulen in dunklem Violett
RAMP.rimeFlesh = ['#04060c', '#0d1528', '#1b2a48', '#2f456c', '#4f6c98', '#8eaad0'];
RAMP.rimeBruise = ['#06040c', '#160d26', '#2a1a40', '#42305e', '#62508a', '#9282b8'];
for (const k of ['rimeFlesh', 'rimeBruise']) RGB[k] = RAMP[k].map(rgbOf);

/** Feste Farben: tote Augen, Eisnadeln, gefrorenes Blut, Reifatem, kalter Kern. */
const RIME_COL = {
  eye: '#dfe8ee', // milchig weißes, totes Auge
  eyeRim: '#8a9cb0', // Lidrand
  pupil: '#5e7088', // trübe, graue Pupille: starrer Blick
  needle: '#bfefff', // Eisnadel
  tip: '#f2faff', // Nadelspitze
  blood: '#3a1428', // gefrorenes Blut im Maul
  breath: '#d8eef8', // Atemfahne aus Reif
  core: '#7fe8ff' // kalter Kern (Warnsignal der Splitterdrohne bleibt)
};

/** Ist gerade der Frostschweif aktiv? */
const rimeOn = () => typeof PAL != 'undefined' && PAL.th == 'ice';

/**
 * Totes Auge: milchig weißer Ball mit dunklem Lidrand und trüber, leicht verrutschter Pupille, ohne Glanz.
 * (cx, cy) Mitte, r Radius, h Höhe. Gibt ein Pixel zurück oder null.
 */
function rimeEye(u, v, cx, cy, r, h) {
  const d = Math.hypot(u - cx, v - cy);
  if (d >= r) return null;
  if (d > r * 0.78) return { h: h + 0.3, c: RIME_COL.eyeRim };
  if (Math.hypot(u - cx - r * 0.15, v - cy - r * 0.1) < r * 0.28) return { h: h + 0.5, c: RIME_COL.pupil };
  return { h: h + 0.5, c: RIME_COL.eye };
}

/**
 * Eisnadel, die aus dem Leib wächst: vom Fuß (x0, y0) zur Spitze (x1, y1), halbe Fußbreite w, Höhe hh.
 * Die Spitze ist fast weiß. Gibt ein Pixel zurück oder null.
 */
function rimeNeedle(u, v, x0, y0, x1, y1, w, hh) {
  const h = sprSpike(u, v, x0, y0, x1, y1, w, hh);
  if (!h) return null;
  // Abstand zur Spitze im Verhältnis zur Nadellänge: vorn heller
  const t = Math.hypot(u - x1, v - y1) / Math.hypot(x1 - x0, y1 - y0);
  return t < 0.3 ? { h, c: RIME_COL.tip } : Pt(h, RAMP.frost, { t: t < 0.6 ? 1 : 0 });
}

/** Frostbeule: fleckige violette Stellen aus Rauschen (s verschiebt das Muster je Gegnerart). */
const rimeBruise = (u, v, s) => vnoise(u * 3 + s, v * 3 + s * 2) > 0.66;

/** Reifkruste: auf der Oberseite (v < lim) liegt in Flecken weißer Raureif. */
const rimeCrust = (u, v, s, lim = -0.2) => v < lim && vnoise(u * 4 + s * 3, v * 4 + s) > 0.66;

/**
 * Erfrorene Haut an der Stelle (u, v) mit Höhe h: Reifkruste oben, Frostbeulen, sonst blaues Fleisch.
 * s = Muster je Gegnerart, t = Grundton.
 */
function rimeSkin(u, v, h, s, t = 0) {
  if (h <= 0) return null;
  if (rimeCrust(u, v, s)) return Pt(h + 0.3, RAMP.frost, { t: -1 });
  if (rimeBruise(u, v, s)) return Pt(h, RAMP.rimeBruise, { t });
  return Pt(h, RAMP.rimeFlesh, { t });
}

/* ---------- 2. Sprites der Variante K ---------- */

/** Erzeugt die Sprites der Erfrorenen. Gleiche Bildgrößen wie Variante B bzw. die alten Sektor-Sprites. */
function buildRimeSprites() {
  // Wurm, Segment: erfrorener Leibring, Reifkruste oben, je Seite eine Eisnadel schräg nach hinten außen
  SP.segK = mkSpr(10, 10, (u, v) => {
    const au = Math.abs(u),
      needle = rimeNeedle(au, v, 0.5, -0.05, 0.98, -0.55, 0.13, 5);
    if (needle) return needle;
    // Wirbelgrat in der Mitte: kleine Eishöcker
    if (au < 0.12 && v < 0.4 && Math.sin(v * 14) > 0.2) return Pt(5.6, RAMP.frost, { t: -1 });
    return rimeSkin(u, v, ell(u, v, 0, 0, 0.82, 0.9, 5), 1, au > 0.5 ? -1 : 0);
  });
  // Wurm, Kopf (Maul nach unten): zwei milchig tote Augen, Maul mit Eiszapfen statt Zähnen und gefrorenem Blut,
  // drei Eisnadeln als Krone auf dem Schädel
  SP.headK = mkSpr(12, 12, (u, v) => {
    const au = Math.abs(u);
    const eye = rimeEye(au, v, 0.4, -0.05, 0.22, 6);
    if (eye) return eye;
    for (const [x0, x1, y1] of [[0, 0, -0.98], [0.3, 0.55, -0.92]]) {
      const n = rimeNeedle(au, v, x0, -0.45, x1, y1, 0.12, 7);
      if (n) return n;
    }
    // Maul: dunkler Spalt, von oben hängen Eiszapfen hinein
    if (ell(u, v, 0, 0.55, 0.55, 0.3, 1) > 0) {
      const saw = Math.abs(((((u + 1) * 4.5) % 1) + 1) % 1 - 0.5) * 2; // 0 an jeder Zapfenmitte
      if (v < 0.35 + (1 - saw) * 0.32) return { h: 5, c: saw < 0.35 ? RIME_COL.tip : RIME_COL.needle };
      return { h: 2, c: RIME_COL.blood };
    }
    return rimeSkin(u, v, ell(u, v, 0, 0.05, 0.92, 0.95, 6), 2, au > 0.6 ? -1 : 0);
  });
  // Frostspore: erfrorener Fleischball, aus dem rundum lange Eisnadeln wachsen; in der Mitte ein großes totes Auge
  SP.sporeK = mkSpr(12, 12, (u, v) => {
    const eye = rimeEye(u, v, 0, 0, 0.3, 5);
    if (eye) return eye;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.2,
        len = k % 2 ? 0.8 : 0.98;
      const n = rimeNeedle(u, v, Math.cos(a) * 0.35, Math.sin(a) * 0.35, Math.cos(a) * len, Math.sin(a) * len, 0.1, 4);
      if (n) return n;
    }
    return rimeSkin(u, v, ell(u, v, 0, 0, 0.56, 0.56, 4.5), 3, 1);
  });
  // Erfrorene Qualle: Glocke aus starrem, erfrorenem Fleisch, darin drei tote Augen und dunkle, gefrorene
  // Innereien; Reif auf der Kuppel. Statt der Tentakel hängen Eiszapfen am Saum (rimeFx).
  SP.jellyK = mkSpr(18, 14, (u, v) => {
    if (v > 0.45) return null;
    const bell = ell(u, v, 0, 0.45, 0.98, 1.35, 7);
    if (bell <= 0) return null;
    for (const [ex, ey, r] of [[0, -0.05, 0.17], [-0.42, 0.12, 0.12], [0.42, 0.12, 0.12]]) {
      const eye = rimeEye(u, v, ex, ey, r, bell);
      if (eye) return eye;
    }
    // Saum: Wulst aus Raureif
    if (v > 0.3) return Pt(bell + 0.3, RAMP.frost, { t: -1 });
    // Rippen der Glocke als dunkle Furchen
    if (Math.abs(Math.sin(u * 7)) > 0.97 && v < 0.1) return Pt(bell, RAMP.rimeFlesh, { t: -2 });
    return rimeSkin(u, v, bell, 4, v < -0.6 ? -1 : 0);
  });
  // Erfrorener Pfeil (16 Drehungen, Kopf bei +u): ausgezehrter Leib, eine Eisnadel als Schnabel, zerrissene,
  // bereifte Hautflügel und ein totes Auge
  SP.dartK = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      const eye = rimeEye(u, v, 0.32, -0.05, 0.13, 5);
      if (eye) return eye;
      const beak = rimeNeedle(u, v, 0.5, 0, 1, 0, 0.12, 4.5);
      if (beak) return beak;
      // Flügel: zerrissene Hinterkante (Zacken nach hinten), Reif an der Außenkante
      const fin = s => {
        const f = ell(u, v, -0.25, s * 0.42, 0.4, 0.24, 1.8);
        if (!f || (u < -0.4 && Math.sin(v * 26) > 0.3)) return null;
        return Pt(f, Math.abs(v) > 0.55 ? RAMP.frost : RAMP.rimeBruise, { t: Math.abs(v) > 0.55 ? -1 : 1 });
      };
      return Un(rimeSkin(u, v, ell(u, v, 0.05, 0, 0.78, 0.2, 4), 5, v < -0.08 ? 1 : 0), fin(1), fin(-1));
    })
  );
  // Erfrorener Brutsack (Spalter): Fleischsack mit Reifkruste, an den sechs alten Brennpunkten Kokons aus Eis,
  // in jedem ein dunkler, gekrümmter Leib mit einem toten Auge
  SP.splitK = mkSpr(22, 22, (u, v) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4,
        ex = Math.cos(a) * 0.55,
        ey = Math.sin(a) * 0.55,
        d = Math.hypot(u - ex, v - ey);
      if (d < 0.2) {
        if (Math.hypot(u - ex - 0.04, v - ey - 0.03) < 0.045) return { h: 10, c: RIME_COL.eye };
        const ca = Math.atan2(v - ey, u - ex) - a;
        if (d < 0.12 && Math.cos(ca) > -0.2) return { h: 9.5, c: '#141a30' }; // Leib im Kokon
        return Pt(9, RAMP.ice, { t: d < 0.16 ? 1 : 2 }); // Eishülle
      }
    }
    // Eisnadeln zwischen den Kokons
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4 + TAU / 12;
      const n = rimeNeedle(u, v, Math.cos(a) * 0.6, Math.sin(a) * 0.6, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.08, 7);
      if (n) return n;
    }
    return rimeSkin(u, v, ell(u, v, 0, 0, 0.88, 0.88, 8), 6, 0);
  });
  // Brut (aus dem Brutsack): kleiner erfrorener Klumpen mit einem toten Auge und drei Eisnadeln
  SP.miniK = mkSpr(8, 8, (u, v) => {
    const eye = rimeEye(u, v, 0, 0.05, 0.32, 4);
    if (eye) return eye;
    for (const a of [-Math.PI / 2, -Math.PI / 2 - 2.1, -Math.PI / 2 + 2.1]) {
      const n = rimeNeedle(u, v, Math.cos(a) * 0.45, Math.sin(a) * 0.45, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.16, 3);
      if (n) return n;
    }
    return rimeSkin(u, v, ell(u, v, 0, 0, 0.7, 0.7, 4), 7, 1);
  });
  // Splitterdrohne: ein erfrorenes Auge im Fleischklumpen, von vier Eisnadeln durchbohrt. Das Aufblitzen vor dem
  // Sturz zeichnet js/frost.js wie bisher.
  SP.en_shardK = mkSpr(12, 12, (u, v) => {
    const eye = rimeEye(u, v, 0, 0, 0.24, 8);
    if (eye) return eye;
    let best = null;
    for (let k = 0; k < 4; k++) {
      const h = artShard(u, v, 0, 0, k * (TAU / 4) + TAU / 8, 1.0, 0.26, 7);
      if (h > 0 && (!best || h > best.h)) best = h > 5.5 ? { h, c: RIME_COL.tip } : Pt(h, RAMP.ice, { t: 1 });
    }
    return Un(best, rimeSkin(u, v, ell(u, v, 0, 0, 0.42, 0.42, 7.5), 8, 0));
  });
  // Frostspinne: erfrorener Hinterleib mit Frostbeulen und einer Reihe Eisnadeln statt des Zeichens, Kopf mit
  // sechs toten Augen in Gruppen, Beine aus Eis mit dunklen, erfrorenen Gelenken
  SP.en_spinnerK = mkSpr(16, 16, (u, v) => {
    for (const [ex, ey, r] of [[0.1, 0.5, 0.075], [-0.1, 0.5, 0.075], [0.2, 0.4, 0.05], [-0.2, 0.4, 0.05], [0.06, 0.36, 0.045], [-0.06, 0.36, 0.045]]) {
      const eye = rimeEye(u, v, ex, ey, r, 7);
      if (eye) return eye;
    }
    const abd = ell(u, v, 0, -0.12, 0.46, 0.5, 6),
      head = ell(u, v, 0, 0.42, 0.26, 0.22, 5);
    // Eisnadeln entlang der Rückenmitte
    for (let i = 0; i < 3; i++) {
      const n = rimeNeedle(u, v, 0, -0.35 + i * 0.2, (i - 1) * 0.12, -0.55 + i * 0.2, 0.08, 9);
      if (n) return n;
    }
    let leg = 0,
      joint = false;
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const ky = -0.45 + i * 0.3,
          kx = s * 0.72,
          fx = s * 0.97,
          fy = ky + 0.25 + i * 0.05,
          d = Math.min(artSegD(u, v, s * 0.3, ky * 0.6, kx, ky - 0.12), artSegD(u, v, kx, ky - 0.12, fx, fy));
        if (d < 0.07) leg = Math.max(leg, 2.5);
        if (Math.hypot(u - kx, v - ky + 0.12) < 0.09) joint = true;
      }
    if (joint) return Pt(3, RAMP.rimeBruise, { t: 0 });
    return Un(rimeSkin(u, v, abd, 9, v < -0.4 ? 1 : 0), rimeSkin(u, v, head, 10, -1), Pt(leg, RAMP.ice, { t: 1 }));
  });
  // Spiegelkristall: Säule aus klarem, dunklem Eis, in der ein Erfrorener steckt (Schemen mit zwei toten Augen);
  // der helle Lichtstreif zeigt weiter, dass der Kristall glänzt und Schüsse zurückwirft
  SP.en_mirrorK = mkSpr(14, 18, (u, v) => {
    const h = artFacet(u, v * 0.62, 6, 0.95, Math.PI / 2) * 12;
    if (h <= 0) return null;
    if (Math.abs(u + 0.35) < 0.06 && Math.abs(v) < 0.55) return { h: h + 1, c: '#e6fbff' }; // Lichtstreif
    for (const s of [-1, 1]) {
      const eye = rimeEye(u, v, s * 0.16, -0.32, 0.11, h);
      if (eye) return eye;
    }
    // Schemen: Kopf und Schultern eines Leibs, dunkel durch das Eis
    const ghost = Math.min(Math.hypot(u / 0.32, (v + 0.3) / 0.22), Math.hypot(u / 0.5, (v - 0.15) / 0.4));
    if (ghost < 1) return Pt(h, RAMP.rimeFlesh, { t: -1 });
    const sheen = Math.abs(u * 0.9 + v * 0.45 + 0.15) < 0.1;
    return Pt(h, Math.abs(u) > 0.45 ? RAMP.ice : RAMP.rime, { t: sheen ? 2 : 1 });
  });
  // Kometenbrocken: Klumpen aus erfrorenen Leibern und Kometeneis. Rippen ragen heraus, Reifkappen, ein totes Auge.
  SP.en_cometK = mkSpr(20, 20, (u, v) => {
    const h = ell(u, v, 0, 0, 0.95, 0.9, 8) * (0.7 + 0.5 * vnoise(u * 4 + 21, v * 4 + 3));
    if (h <= 0) return null;
    const eye = rimeEye(u, v, 0.25, 0.2, 0.15, h);
    if (eye) return eye;
    // Rippenbögen: helle, gebogene Streifen auf der linken Hälfte
    if (u < 0.05 && Math.abs(Math.sin((u * u + v) * 9)) < 0.2 && Math.hypot(u + 0.35, v) < 0.5) return Pt(h + 0.5, RAMP.bone, { t: 0 });
    if (vnoise(u * 5 + 7, v * 5 + 13) > 0.6 && v < 0.2) return Pt(h + 1, RAMP.frost, { t: 0 });
    return rimeSkin(u, v, h, 11, -1);
  });
}
buildRimeSprites();

/* ---------- Gletscherkrabbe der Erfrorenen (Mini-Boss, ab v0.5.25) ----------
   Gleicher Aufbau und gleiche Lagen wie die alte Krabbe (js/sectorart.js, 68 × 52, alter Leib gestaucht über
   sprGrow), darum passen Trefferradius und Koop-Punkte weiter. Neu: Panzer aus Schwarzeis mit Reif an den Graten,
   Scheren und Stelzbeine aus erfrorenem Fleisch mit Eiskrallen, und ein Erfrorener steckt halb im Rückenpanzer:
   Kopf mit toten Augen und ein Arm, der aus dem Eis greift. Offen klafft der Panzer wie bisher in der Mitte, darunter
   leuchtet das Herz (Schwachstelle, Farbe bleibt). */

/**
 * Leib der Gletscherkrabbe (alte Bildfläche, u/v -1..1): Panzer, Scheren, Beine, Stielaugen. open = Panzer offen,
 * bare = ohne Scheren (ab v0.6.2 zeichnet js/frost.js die Scheren als eigene, abbrechbare Teile darüber).
 */
const rimeCrabBody = (open, bare) => (u, v) => {
  // Stielaugen: tot und milchig, auf dünnen Stielen aus Eis
  for (const s of [-1, 1]) {
    const eye = rimeEye(u, v, s * 0.16, 0.42, 0.075, 15);
    if (eye) return eye;
    if (artSegD(u, v, s * 0.1, 0.25, s * 0.16, 0.4) < 0.03) return Pt(12, RAMP.frost, { t: -1 });
  }
  // Panzer mit Zacken am Rand (Winkel-Säge)
  const ang = Math.atan2(v + 0.15, u),
    rim = 1 + 0.1 * Math.max(0, Math.cos(ang * 11)),
    shell = ell(u / rim, v / rim, 0, -0.15, 0.62, 0.56, 14);
  // Offen: Spalt in der Mitte, darin das Herz (gleiche Lage wie bisher)
  if (open && shell && Math.abs(u) < 0.07 + (0.12 * (0.4 - v)) / 0.9 && v < 0.3) {
    const k = 1 - Math.abs(u) / 0.2;
    return { h: 4, c: k > 0.55 ? '#f0fdff' : '#8fe8ff' };
  }
  // Der Erfrorene im Rückenpanzer: Kopf mit zwei toten Augen, darunter Brustkorb mit Rippen, halb im Eis
  if (shell) {
    for (const s of [-1, 1]) {
      const eye = rimeEye(u, v, -0.22 + s * 0.075, -0.47, 0.055, shell + 3);
      if (eye) return eye;
    }
    const head = ell(u, v, -0.22, -0.46, 0.15, 0.13, 3);
    if (head) return Pt(shell + head, RAMP.rimeFlesh, { t: 1 });
    const chest = ell(u, v, -0.22, -0.22, 0.17, 0.14, 2);
    if (chest) return Pt(shell + chest, Math.abs(Math.sin(v * 40)) < 0.35 ? RAMP.frost : RAMP.rimeFlesh, { t: -1 });
  }
  // Scheren: zwei Backen aus erfrorenem Fleisch, die Spitzen aus Eis; offen weiter gespreizt
  let claw = null;
  for (const s of bare ? [] : [-1, 1]) {
    const cx = s * 0.56,
      cy = 0.55,
      gap = open ? 0.9 : 0.3,
      body = ell(u, v, cx, cy, 0.3, 0.3, 9),
      cut = v > cy - 0.05 && Math.abs(u - cx) < (v - cy + 0.05) * gap;
    if (body && !cut) claw = v > cy + 0.2 ? Pt(body, RAMP.frost, { t: -1 }) : rimeSkin(u, v, body, 12, 0);
    if (!claw && artSegD(u, v, s * 0.35, 0.1, cx, cy - 0.1) < 0.07) claw = Pt(6, RAMP.rimeFlesh, { t: 0 });
  }
  // Beine: drei je Seite, dunkles Fleisch
  let leg = null;
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const ky = -0.5 + i * 0.25;
      if (Math.min(artSegD(u, v, s * 0.5, ky, s * 0.82, ky - 0.2), artSegD(u, v, s * 0.82, ky - 0.2, s * 0.98, ky + 0.05)) < 0.045)
        leg = Pt(4, RAMP.rimeFlesh, { t: 1 });
    }
  // Panzerplatten aus Schwarzeis, Fugen dunkel, Reif auf den Graten
  let plate = null;
  if (shell) {
    const c = artCell(u, v, 0.22, 5);
    if (c.e < 0.025) plate = Pt(shell - 0.5, RAMP.rime, { t: -3 });
    else if (c.e < 0.045 && c.id > 0.5) plate = Pt(shell, RAMP.frost, { t: -1 });
    else plate = Pt(shell + c.e * 2, RAMP.rime, { t: c.id > 0.7 ? 0 : -1 });
  }
  return Un(plate, claw, leg);
};

/**
 * Anbauten der Gletscherkrabbe: drei lange Stelzbeine je Seite (Fleisch, Eiskralle am Ende, Eisdorn am Knie),
 * ein Kamm aus Eisnadeln auf dem Rücken und der Arm des Erfrorenen, der aus dem Panzer nach oben links greift.
 */
const rimeCrabExtra = (u, v) => {
  let best = null;
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const ky = -0.5 + i * 0.3,
        leg = sprLimb(u, v, [[s * 0.55, ky], [s * 0.86, ky - 0.26], [s * 0.99, ky + 0.14]], 0.05, 5, 0.3);
      if (leg) best = Un(best, leg.t > 0.75 ? Pt(leg.h, RAMP.frost, { t: 1 }) : Pt(leg.h, RAMP.rimeFlesh, { t: 1 }));
      best = Un(best, rimeNeedle(u, v, s * 0.86, ky - 0.26, s * 0.98, ky - 0.5, 0.05, 6));
    }
  // Eisnadelkamm: sieben Nadeln, in der Mitte am längsten
  for (let i = -3; i <= 3; i++) {
    const a = -Math.PI / 2 + i * 0.16,
      len = 0.55 - Math.abs(i) * 0.06,
      x0 = i * 0.09,
      y0 = -0.45;
    best = Un(best, rimeNeedle(u, v, x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len, 0.05, 10));
  }
  // Arm des Erfrorenen: Ober- und Unterarm, am Ende gespreizte, dünne Finger
  const arm = sprLimb(u, v, [[-0.3, -0.32], [-0.52, -0.52], [-0.47, -0.8]], 0.06, 11, 0.6);
  if (arm) best = Un(best, Pt(arm.h, RAMP.rimeFlesh, { t: arm.t > 0.5 ? 1 : 0 }));
  for (const f of [-0.35, 0, 0.35]) best = Un(best, sprSpike(u, v, -0.46, -0.78, -0.46 + Math.sin(f) * 0.12, -0.78 - Math.cos(f) * 0.14, 0.03, 10) ? Pt(10, RAMP.rimeFlesh, { t: 2 }) : null);
  return best;
};

/** Gletscherkrabbe der Erfrorenen in beiden Posen (gleiche Bildgröße wie en_crab/en_crabOpen). */
const rimeCrab = (open, bare) => sprGrow(rimeCrabBody(open, bare), { kx: 0.76, ky: 0.74, oy: 0.08 }, rimeCrabExtra);
SP.en_crabK = mkSpr(68, 52, rimeCrab(0));
SP.en_crabOpenK = mkSpr(68, 52, rimeCrab(1));
// Ab v0.6.2: Leib ohne Scheren (die Scheren sind eigene Ziele und werden einzeln darüber gezeichnet)
SP.en_crabBodyK = mkSpr(68, 52, rimeCrab(0, 1));
SP.en_crabBodyOpenK = mkSpr(68, 52, rimeCrab(1, 1));

/**
 * Eine Schere der Gletscherkrabbe als eigenes Bild (linke Schere, die rechte wird gespiegelt; Zangen zeigen nach
 * unten). Handballen aus Schwarzeis mit Reif an den Fugen und einem Lichtriss, zwei gebogene Zangenfinger aus
 * erfrorenem Fleisch mit Eiszähnen an der Innenkante und Spitzen aus klarem Eis, Eisdornen auf dem Rücken.
 * open = weit gespreizt (vor dem Zuschnappen), sonst fast geschlossen.
 */
const rimeClaw = open => (u, v) => {
  let best = null;
  // Zangenfinger: außen fest, innen beweglich; offen weit auseinander
  const spread = open ? 0.75 : 0.02,
    fingers = [
      [[-0.32, -0.15], [-0.42 - spread * 0.4, 0.35], [-0.08 - spread, 0.92]],
      [[0.3, -0.15], [0.38 + spread * 0.4, 0.32], [0.08 + spread, 0.88]]
    ];
  for (const f of fingers) {
    const l = sprLimb(u, v, f, 0.17, 9, 0.15);
    if (l) best = Un(best, l.t > 0.72 ? Pt(l.h + 1, RAMP.frost, { t: 1 }) : Pt(l.h, RAMP.rimeFlesh, { t: l.t > 0.4 ? 0 : 1 }));
    // Eiszähne an der Innenkante der Finger
    for (const k of [0.35, 0.6]) {
      const i = Math.min(f.length - 2, Math.floor(k * 2)),
        t = k * 2 - i,
        x = f[i][0] + (f[i + 1][0] - f[i][0]) * t,
        y = f[i][1] + (f[i + 1][1] - f[i][1]) * t,
        s = x < 0 ? 1 : -1;
      best = Un(best, rimeNeedle(u, v, x, y, x + s * 0.22, y + 0.08, 0.05, 10));
    }
  }
  // Handballen: Schwarzeis-Platten, Fugen mit Reif, ein Lichtriss quer darüber (Schwachstelle)
  const palm = ell(u, v, 0, -0.38, 0.62, 0.48, 12);
  if (palm) {
    const c = artCell(u, v, 0.3, 9);
    let px;
    if (artSegD(u, v, -0.4, -0.6, 0.25, -0.2) < 0.045) px = Pt(palm + 1, RAMP.frost, { t: 2 });
    else if (c.e < 0.03) px = Pt(palm - 0.5, RAMP.frost, { t: -1 });
    else px = Pt(palm + c.e * 2, RAMP.rime, { t: c.id > 0.6 ? 1 : 0 });
    best = Un(best, px);
  }
  // Eisdornen auf dem Rücken
  best = Un(best, rimeNeedle(u, v, -0.35, -0.6, -0.6, -0.98, 0.07, 14));
  best = Un(best, rimeNeedle(u, v, 0.05, -0.75, 0.0, -1, 0.06, 14));
  best = Un(best, rimeNeedle(u, v, 0.4, -0.55, 0.62, -0.92, 0.06, 14));
  return best;
};
SP.en_crabClawK = mkSpr(32, 32, rimeClaw(0));
SP.en_crabClawOpenK = mkSpr(32, 32, rimeClaw(1));

/**
 * Erfrorene Brocken (Trümmer beim Abschuss): blaues Fleisch mit einer Kante aus Eis, in zwei Formen ein Rest
 * Raureif. Ersetzt nur bei den Erfrorenen die Eissplitter debrisI (pfxChunk aus js/particles.js).
 */
SP.debrisK = [0, 1, 2, 3].map(f =>
  pfxChunk(f + 41, RAMP.rimeFlesh, RAMP.ice, (u, v, k) => (k % 2 == 0 && Math.hypot(u + 0.2, v + 0.2) < 0.16 ? RIME_COL.tip : null))
);

/* ---------- 3. Bewegte Zusätze (nur Zeichnen, aus drawEnemy und js/frost.js) ---------- */

/** Atemfahne: drei blasse Reifwölkchen, die vom Maul (x, y) wegtreiben und vergehen. s = Versatz je Gegner. */
function rimeBreath(x, y, s) {
  for (let j = 0; j < 3; j++) {
    const p = (tt * 0.8 + s + j / 3) % 1; // Fortschritt jedes Wölkchens
    gxCircle(x + Math.sin(p * 5 + s * 9) * 1.5, y + p * 7, 0.6 + p * 1.6, RIME_COL.breath, 0.3 * (1 - p));
  }
}

/**
 * Bewegtes zu einem Erfrorenen im Frostschweif: e = Gegner, x/y = Mitte in Spielpixeln.
 * Jeder Gegner bekommt über seine Lage einen eigenen Versatz, damit nicht alle im Gleichtakt atmen.
 * Leuchten über gxGlow fällt bei "Klassisch" weg; die festen Pixel (Zapfen, Atem) bleiben.
 */
function rimeFx(e, x, y) {
  if (!rimeOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1;
  switch (e.k) {
    case 'seg':
      if (e.head) rimeBreath(x, y + 4, s);
      break;
    case 'jelly':
      // Eiszapfen hängen starr am Saum, ihre Spitzen glitzern nacheinander
      for (let k = -3; k <= 3; k++) {
        const len = 3 + ((k * 7 + 9) % 4),
          xx = snap(x + k * 2.3);
        gxRect(xx, y + 3, 0.5, len, RIME_COL.needle);
        const glint = Math.sin(tt * 4 + k * 1.3 + s * 6) > 0.85;
        gxRect(xx, y + 3 + len, 0.5, 0.5, glint ? '#ffffff' : RIME_COL.tip);
      }
      rimeBreath(x, y + 4, s);
      break;
    case 'split':
      // In den Kokons regt sich etwas: ein Auge nach dem anderen glimmt kurz kalt auf
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU + 0.4;
        if (Math.sin(tt * 3 + j * 2.1 + s * 6) > 0.8) gxGlow(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 3, RIME_COL.core, 0.6);
      }
      break;
    case 'spore':
      gxGlow(x, y, 6, RIME_COL.breath, 0.12);
      break;
    case 'spinner':
      rimeBreath(x, y + 5, s);
      break;
    case 'comet':
      rimeBreath(x + 2, y + 3, s);
      break;
  }
}

/* ---------- 4. Abschuss: Eissplitter und Reifstaub ---------- */

/**
 * Ein Erfrorener zerspringt (ab v0.5.25, statt Feuerball): heller, kalter Aufblitz, ein Schauer aus Eissplittern,
 * die zur Seite und nach unten fallen, erfrorene Brocken und eine Wolke aus Reifstaub, die langsam stehen bleibt.
 * n = Stärke wie bei pfxExplosion, big = großer Gegner.
 */
function pfxShatter(x, y, n, big) {
  pfxFlash(x, y, big ? 11 : 6, '#e6fbff', 0.07);
  pfxRing(x, y, big ? 22 : 12, '#bfefff', 0.3);
  // Eissplitter: schnell, fallen schwer (wie Funken, aber ohne Glut)
  for (let i = pfxN(n * 0.9); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(40, big ? 260 : 170));
    pfxAdd(PK.DROP, x, y, vx, vy, R(0.35, big ? 0.9 : 0.6), {
      c: Math.random() < 0.35 ? '#ffffff' : Math.random() < 0.5 ? RIME_COL.needle : '#7cc0e2',
      g: PFX_CFG.sparkGrav,
      d: 1.6,
      s: Math.random() < (big ? 0.45 : 0.2) ? 2 : 1
    });
  }
  // Erfrorene Brocken
  pfxDebris(x, y, big ? 4 + n / 8 : 2, { debris: 'debrisK' }, 50, big ? 200 : 130, big ? 1.3 : 0.9);
  // Reifstaub: helle, dünne Wolken, die kaum aufsteigen und mit dem Boden zurückbleiben
  for (let i = pfxN(big ? 5 : 3); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(10, big ? 55 : 30));
    pfxAdd(PK.SMOKE, x + R(-5, 5), y + R(-5, 5), vx, vy, R(0.9, big ? 1.6 : 1.2), {
      c: Math.random() < 0.4 ? '#e6f4fc' : '#a8c4d8',
      s: (big ? 1.4 : 0.9) * R(0.8, 1.2),
      d: 2,
      w: R(-0.4, 0.4),
      a: R(0.5, 0.75),
      drift: PFX_CFG.scroll
    });
  }
}

/* ---------- Boss-Thema des Kryokolosses (ab v0.6.38, Teilwechsel in js/cryo.js) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.rimeCrack = 0.09;
MIX.rimeFreeze = 0.05;

/** Eisbruch: scharfes Knacken (Rauschen im hohen Band) und drei splitternde, fallende Glastöne. */
function rimeCrackAt(t, vol, root) {
  noise(t, 0.05, vol, 'bandpass', 4200, drumG);
  noise(t + 0.02, 0.18, vol * 0.4, 'highpass', 6000, drumG);
  for (let k = 0; k < 3; k++) {
    const f = mtof(root + 36 + k * 5);
    tone(f, t + k * 0.03, 0.2, 'sine', vol * 0.25, bellG, f * 0.7, 0.002);
  }
}

/**
 * Instrumente des Kryokoloss-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * rimeCrack   Eisbruch: auf der Vier+ jedes zweiten Takts bricht Eis (rimeCrackAt), alle vier Takte ein zweiter
 *             Bruch auf der Drei.
 * rimeFreeze  Stillstand (Nullpunkt, Teil 3): großer Bruch auf der Eins, danach hängt ein eingefrorener,
 *             sehr hoher Akkord über dem ganzen Takt, während alles andere schweigt.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, barLen, barNo, root, iv, MX } = c;

  if (on('rimeCrack') && ((barNo % 2 == 1 && st == 14) || (barNo % 4 == 3 && st == 8))) rimeCrackAt(t, MX.rimeCrack, root);

  if (on('rimeFreeze') && st == 0) {
    rimeCrackAt(t, MX.rimeCrack * 1.6, root);
    for (const n of iv) {
      tone(mtof(root + 24 + n), t, barLen * 0.95, 'sine', MX.rimeFreeze, bellG, 0, 0.01);
      tone(mtof(root + 36 + n) * 1.003, t, barLen * 0.95, 'triangle', MX.rimeFreeze * 0.35, bellG, 0, 0.01);
    }
  }
});

/*
 * Boss-Thema Kryokoloss 'boss_cryo': Fis-Moll wie der Frostschweif. Das Leitmotiv ist eine fallende Kristalllinie
 * C#–A–F# in Dreiergruppen, die gegen den Takt läuft wie die Glasglocken des Sektors. Teil 1 baut den Eiswall
 * (Kick, Glas, Eisbruch), Teil 2 bringt die Gletscherfäuste (Arpeggio, Chor, Motiv höher), Teil 3 ist der Nullpunkt:
 * Doppel-Kick, Blech, das neapolitanische G, und immer wieder friert ein ganzer Takt ein.
 */
bossSongAdd('boss_cryo', {
  lead: 'square',
  cut: 2300,
  stages: [
    { bpm: 140, order: [0, 1] },
    { bpm: 148, order: [2, 3] },
    { bpm: 156, order: [4, 5, 6, 5] }
  ],
  parts: [
    // Teil 1 · Eiswall: Glas klirrt gegen den Takt, das Motiv fällt
    {
      ch: 'F#m F#m D C#',
      play: 'kick bass glass drone rimeCrack hat lead',
      mel: 'C#6 A5 F#5 . C#6 A5 F#5 . | . . . . . . . . | D6 A5 F#5 . D6 A5 F#5 . | G#5 - - - F5 - - -'
    },
    {
      ch: 'F#m D A E F#m D Bm C#',
      play: 'kick snareHalf hat bass16 glass rimeCrack pad lead',
      mel:
        'C#6 A5 F#5 C#6 A5 F#5 C#6 - | D6 - - - A5 - - - | E6 C#6 A5 E6 C#6 A5 E6 - | B5 - - - G#5 - - - |' +
        'C#6 A5 F#5 C#6 A5 F#5 C#6 - | D6 - F#6 - D6 - A5 - | B5 - D6 - F#6 - D6 - | F5 - - - G#5 - - -'
    },
    // Teil 2 · Gletscherfäuste: dichter, Arpeggio und Chor, das Motiv eine Oktave höher
    {
      ch: 'F#m D A E F#m D Bm C#',
      play: 'kick snare hat16 bass16 glass rimeCrack choir arp16 lead',
      mel:
        'F#6 C#6 A5 F#6 C#6 A5 F#6 - | F#6 - E6 - D6 - A5 - | A6 E6 C#6 A6 E6 C#6 A6 - | G#6 - - - E6 - B5 - |' +
        'F#6 C#6 A5 F#6 C#6 A5 F#6 - | A6 - F#6 - D6 - F#6 - | B6 - F#6 - D6 - B5 - | C#6 - F6 - G#6 - - -'
    },
    {
      ch: 'D E C#m F#m',
      play: 'kick snare hat16 bass16 glass choir tom riser rimeCrack lead',
      mel: 'F#6 - - - E6 - D6 - | E6 - - - G#6 - - - | G#6 - - - E6 - C#6 - | C#6 - - - - - - -'
    },
    // Teil 3 · Nullpunkt: alles, Doppel-Kick, Blech; dazwischen friert ein Takt ein (Teil 5)
    {
      ch: 'F#m D A E F#m D G C#',
      play: 'kick8 snare hat16 bass16 glass arp16 rimeCrack dist stab choir lead',
      mel:
        'C#6 A5 F#5 C#6 A5 F#5 C#6 - | D6 - A5 - F#5 - D6 - | E6 C#6 A5 E6 C#6 A5 E6 - | G#6 - - - E6 - B5 - |' +
        'C#6 A5 F#5 C#6 A5 F#5 C#6 - | A6 - F#6 - D6 - A5 - | B5 - D6 - G6 - B6 - | G#6 - F6 - C#6 - - -'
    },
    { ch: 'F#m', play: 'kickHalf rimeFreeze' },
    {
      ch: 'D G C# C#',
      play: 'kick8 snare hat16 bass16 glass dist stab choir bell riser lead',
      mel: 'A6 - - - F#6 - D6 - | B6 - - - G6 - D6 - | G#6 - - - F6 - C#6 - | C#6 - - - - - - -'
    }
  ]
});
