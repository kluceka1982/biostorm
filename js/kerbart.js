/* Biostorm · Kettenhunde: Gegner der Station Kerberos (ab v0.5.29)
   In der Station Kerberos (mech) sehen die normalen Gegner aus wie die Wachmeute der Bastion-7: dunkles
   Geschützmetall in kantigen Panzerplatten mit Nieten, je drei rote Sensorlinsen (die drei Köpfe des Kerberos),
   Klauen, Sägezähne und Klingen, gelb-schwarze Warnstreifen an den Kanten und kalt-blaue Kühlschlitze. Nur Optik:
   Bildgrößen, Trefferradien und Werte bleiben wie bei der alten Metall-Variante M, darum passen die Trefferzonen
   weiter zum Bild. Warnzeichen bleiben eindeutig: rote Linsen und Sprengköpfe, die Glaskuppel des Schildträgers.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (Panzerplatte, Linsentrio, Klinge, Sägezahn)
   2. Sprites der Variante "Z" für Grundgegner (headZ, segZ, sporeZ, jellyZ, dartZ, barnZ, splitZ, miniZ) und
      Sektor-Gegner (en_turretZ, en_minerZ, en_mineZ, en_adroneZ, en_shieldmZ)
   3. Bewegtes (kerbFx): pulsierende Linsen, Kühlschlitze, Rotorschimmer
   4. Abschuss als Kurzschluss (pfxShort): Lichtbögen, Blechsplitter, Schrauben, Ölrauch
   5. Klänge des Zwingers (ab v0.5.31): Instrumente kerbChain, kerbCreak, kerbPress, kerbKlaxon für die Musik lv1

   Haken: nestSpr() (js/nestart.js) wählt in der Station Kerberos die Variante Z; drawEnemy (js/render.js) und
   drawSectorEnemy (js/sector.js) rufen danach kerbFx(); killE (js/game.js) wählt das Material 'short'. Der
   Schiffsfriedhof behält die alte Metall-Variante M. Geladen nach js/smeltart.js (braucht mkSpr, Pt, Un, ell,
   rot, vnoise, hash, sprSpike aus js/sprites.js und artCell, artBox, artSegD aus js/sectorart.js).
   Globale Namen beginnen mit kerb/KERB_ (Buchstabe Z wie Zerberus). Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Geschützmetall: dunkler und kälter als das alte Metall, die hellen Stufen bleiben kräftig genug, damit die
// Gegner auf den hellen Stationsplatten und vor dem schwarzen All als Umriss lesbar bleiben
RAMP.kerbHide = ['#05070a', '#10151c', '#1d2530', '#2f3a48', '#4b5a6c', '#8496ab'];
RGB.kerbHide = RAMP.kerbHide.map(rgbOf);

/** Feste Farben: Sensorlinsen, Kühlschlitze, Klingen, Warnstreifen. */
const KERB_COL = {
  eye: '#ff2a1a', // rote Linse
  eyeHot: '#ffd0b8', // heller Kern der Linse
  eyeDim: '#7a0c08', // Fassung
  vent: '#5fd0ff', // kalt-blauer Kühlschlitz
  ventDeep: '#1d5a7a',
  edge: '#c9d4e2', // geschliffene Klinge
  arc: ['#ffffff', '#bfefff', '#5fd0ff'] // Lichtbögen beim Kurzschluss
};

/** Ist gerade die Station Kerberos aktiv? */
const kerbOn = () => typeof PAL != 'undefined' && PAL.th == 'mech';

/**
 * Panzerplatte: Zellen (Größe s) mit dunklen Fugen und je einer Niete in der Zellmitte; Licht von oben links.
 * h = Höhe der Haut. Liefert immer ein Pixel.
 */
function kerbPlate(u, v, h, s, seed) {
  const c = artCell(u, v, s, seed);
  if (c.e < 0.04) return Pt(Math.max(0.5, h - 1), RAMP.kerbHide, { t: -2 }); // Fuge
  return Pt(h + Math.min(c.e, 0.15) * 4, RAMP.kerbHide, { t: v < -0.3 ? 1 : u > 0.5 ? -1 : 0 });
}

/**
 * Drei rote Sensorlinsen im Dreieck um (cx, cy), Abstand d, Linsenradius r. Die mittlere sitzt oben.
 * Liefert ein Pixel oder null.
 */
function kerbEyes(u, v, cx, cy, d, r, h) {
  for (const [ox, oy] of [
    [0, -d * 0.6],
    [-d, d * 0.4],
    [d, d * 0.4]
  ]) {
    const e = Math.hypot(u - cx - ox, v - cy - oy);
    if (e < r * 0.45) return { h: h + 1.2, c: KERB_COL.eyeHot };
    if (e < r) return { h: h + 1, c: KERB_COL.eye };
    if (e < r * 1.45) return { h: h + 0.6, c: KERB_COL.eyeDim };
  }
  return null;
}

/**
 * Klinge von (x0, y0) zur Spitze (x1, y1), halbe Breite wd am Fuß: dunkler Stahl, die Schneide (Rand der Klinge)
 * hell geschliffen. Liefert ein Pixel oder null.
 */
function kerbBlade(u, v, x0, y0, x1, y1, wd, hh) {
  const sp = sprSpike(u, v, x0, y0, x1, y1, wd, hh);
  if (!sp) return null;
  // Nur das vordere Viertel ist blank geschliffen, der Rest dunkler Stahl
  const tip = Math.hypot(u - x1, v - y1) < Math.hypot(x1 - x0, y1 - y0) * 0.25;
  return tip ? { h: sp + 1, c: KERB_COL.edge } : Pt(sp + 1, RAMP.steel, { t: -1 });
}

/** Sägezahnkante: true, wenn (t) auf einer Zahnspitze liegt (n Zähne je Einheit, Zahnhöhe k). */
const kerbSaw = (t, n, k) => ((((t * n) % 1) + 1) % 1) < k;

/** Warnstreifen: gelb-schwarz schräg, Breite w (in u/v-Einheiten). */
const kerbHazard = (u, v, h, w = 0.18) => Pt(h, RAMP.hazard, { t: Math.floor((u + v + 4) / w) % 2 ? -3 : 0 });

/* ---------- 2. Sprites der Variante Z ---------- */

/** Erzeugt die Sprites der Kettenhunde. Gleiche Bildgrößen wie die Metall-Variante M bzw. die alten Sektor-Sprites. */
function buildKerbSprites() {
  // Kettenwurm, Glied: gepanzerter Wirbel mit Warnstreifen-Gürtel und je Seite einer Klinge nach hinten
  SP.segZ = mkSpr(10, 10, (u, v) => {
    const au = Math.abs(u);
    const blade = kerbBlade(au, v, 0.55, 0.1, 0.98, -0.6, 0.18, 4);
    if (blade) return blade;
    const body = artBox(u, v, 0.78, 0.86, 5);
    if (!body) return null;
    if (Math.abs(v - 0.1) < 0.16) return kerbHazard(u, v, body + 0.3, 0.3);
    if (au < 0.12 && v < -0.2) return { h: body + 0.5, c: KERB_COL.ventDeep }; // Kabelschacht
    return kerbPlate(u, v, body, 1.08, 2);
  });
  // Kettenwurm, Kopf (Maul nach unten): kantiger Hundeschädel mit drei roten Linsen und zwei Sägekiefern; der
  // rote Schlitz im Maul bleibt das Warnzeichen wie bei der alten Variante
  SP.headZ = mkSpr(12, 12, (u, v) => {
    const au = Math.abs(u);
    // Sägekiefer: zwei Klingen schräg nach unten, innen gezahnt
    const jaw = sprSpike(au, v, 0.32, 0.35, 0.22, 0.98, 0.2, 5);
    if (jaw) return au < 0.25 && kerbSaw(v, 7, 0.5) ? { h: jaw + 1, c: KERB_COL.edge } : Pt(jaw + 1, RAMP.steel, { t: 1 });
    // Ohren: kurze Spitzen nach oben außen
    const ear = kerbBlade(au, v, 0.55, -0.5, 0.92, -0.98, 0.16, 5);
    if (ear) return ear;
    if (au < 0.3 && Math.abs(v - 0.5) < 0.1) return { h: 5.5, c: KERB_COL.eye }; // Schlund
    const eyes = kerbEyes(u, v, 0, -0.12, 0.3, 0.13, 6);
    if (eyes) return eyes;
    const skull = artBox(u, v + 0.05, 0.82, 0.8, 6) * (1 - Math.max(0, v - 0.3) * 0.4);
    return skull ? kerbPlate(u, v, skull, 0.99, 3) : null;
  });
  // Rotordrohne (Spore): vier Ausleger mit Sägeblättern statt Kugeln, in der Mitte das Linsentrio
  SP.sporeZ = mkSpr(12, 12, (u, v) => {
    const r = Math.hypot(u, v);
    const eyes = kerbEyes(u, v, 0, 0, 0.17, 0.08, 5);
    if (eyes && r < 0.3) return eyes;
    // Sägeblätter an den Enden der Ausleger: Ring mit Zahnkranz
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1]
    ]) {
      const du = u - a * 0.66,
        dv = v - b * 0.66,
        d = Math.hypot(du, dv),
        ang = Math.atan2(dv, du);
      if (d < 0.08) return Pt(4, RAMP.steel, { t: 1 }); // Nabe
      if (d < 0.22) return Pt(3, RAMP.kerbHide, { t: d > 0.16 ? 1 : 0 });
      if (d < 0.3 && kerbSaw(ang / TAU, 8, 0.45)) return { h: 3, c: KERB_COL.edge };
    }
    // Ausleger als flache Träger
    if (r < 0.62 && (Math.abs(u - v) < 0.16 || Math.abs(u + v) < 0.16)) return Pt(2.4, RAMP.kerbHide, { t: 0 });
    const hub = ell(u, v, 0, 0, 0.42, 0.42, 5);
    return hub ? kerbPlate(u, v, hub, 0.72, 4) : null;
  });
  // Kanonenboot (Qualle): gepanzerter Trichter mit Bugklinge oben, Kanonen an den Seiten, Linsentrio im Bug;
  // die Triebwerksflammen oben zeichnet drawEnemy wie bei der alten Variante
  SP.jellyZ = mkSpr(18, 14, (u, v) => {
    const au = Math.abs(u),
      wd = 0.3 + 0.62 * (1 - (v + 1) / 2);
    // Kanonenrohre unten an den Seiten
    if (Math.abs(au - 0.52) < 0.08 && v > 0.05 && v < 0.98) return Pt(4, RAMP.steel, { t: v > 0.85 ? -1 : 1 });
    if (Math.abs(au - 0.52) < 0.12 && v > 0.88) return { h: 4, c: KERB_COL.eye }; // Mündung glimmt
    // Seitenklingen am oberen Rand
    const blade = kerbBlade(au, v, 0.72, -0.6, 0.99, -0.05, 0.14, 4);
    if (blade) return blade;
    const eyes = kerbEyes(u, v, 0, 0.08, 0.2, 0.1, 6);
    if (eyes) return eyes;
    if (au >= wd || v < -0.95 || v > 0.85) return null;
    const h = 2 + Math.min(1, (wd - au) * 6) * 3;
    if (v < -0.62) return kerbHazard(u, v, h, 0.22); // Warnstreifen am Heck
    if (Math.abs(au - wd + 0.08) < 0.04 && v > -0.4) return { h, c: KERB_COL.ventDeep }; // Kühlschlitz an der Kante
    return kerbPlate(u, v, h, 0.9, 5);
  });
  // Rakete (16 Drehungen, Spitze bei +u): Haifischnase mit rotem Sprengkopf, gezahnte Leitwerke hinten
  SP.dartZ = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      // Sprengkopf
      const war = ell(u, v, 0.62, 0, 0.3, 0.2, 3.5);
      if (war) return u > 0.78 ? { h: war, c: KERB_COL.eyeHot } : Pt(war, RAMP.red, { t: 1 });
      // Leitwerke: gezahnte Dreiecke hinten außen
      for (const s of [-1, 1]) {
        const fin = sprSpike(u, v, -0.35, s * 0.1, -0.85, s * 0.62, 0.3, 2.5);
        if (fin) return kerbSaw(u, 6, 0.4) && Math.abs(v) > 0.35 ? { h: fin + 1, c: KERB_COL.edge } : Pt(fin + 1, RAMP.kerbHide, { t: 1 });
      }
      if (u > -0.85 && u < 0.45 && Math.abs(v) < 0.2) {
        if (Math.abs(u + 0.1) < 0.08) return kerbHazard(u, v, 3, 0.12); // Warnring
        return Pt(3 - Math.abs(v) * 4, RAMP.kerbHide, { t: v < 0 ? 1 : -1 });
      }
      return null;
    })
  );
  // Wandgeschütz: gepanzerter Sockel an der Wand mit Warnstreifen, auf der Kuppel drei Stacheln zum Spielfeld hin;
  // Rohr und Linse zeichnet drawEnemy
  SP.barnZ = mkSpr(12, 12, (u, v) => {
    for (const a of [-0.9, 0, 0.9]) {
      const sx = -0.5 + Math.cos(a) * 0.6,
        sy = Math.sin(a) * 0.55,
        spike = kerbBlade(u, v, sx, sy, -0.5 + Math.cos(a) * 1.05, Math.sin(a) * 0.98, 0.14, 4);
      if (spike) return spike;
    }
    if (u < -0.35) {
      const h = artBox(u + 0.7, v, 0.4, 0.95, 3);
      return h ? kerbHazard(u, v, h, 0.28) : null;
    }
    const dome = ell(u, v, -0.5, 0, 0.85, 0.72, 5.5);
    return dome ? kerbPlate(u, v, dome, 0.9, 6) : null;
  });
  // Minenträger (Spalter): Panzerkugel mit Stachelkranz und vier Linsentrios an den alten roten Punkten
  SP.splitZ = mkSpr(22, 22, (u, v) => {
    const a = Math.atan2(v, u),
      r = Math.hypot(u, v);
    for (let k = 0; k < 4; k++) {
      const b = (k / 4) * TAU + 0.8,
        eyes = kerbEyes(u, v, Math.cos(b) * 0.45, Math.sin(b) * 0.45, 0.09, 0.05, 10);
      if (eyes) return eyes;
    }
    // Stachelkranz: acht Klingen nach außen, dazwischen kurze Zähne
    for (let k = 0; k < 8; k++) {
      const b = (k / 8) * TAU + 0.39,
        blade = kerbBlade(u, v, Math.cos(b) * 0.7, Math.sin(b) * 0.7, Math.cos(b) * 0.99, Math.sin(b) * 0.99, 0.12, 5);
      if (blade) return blade;
    }
    const body = ell(u, v, 0, 0, 0.8, 0.8, 10);
    if (!body) return null;
    // Panzerband über den Äquator mit Warnstreifen
    if (Math.abs(v) < 0.07) return kerbHazard(u, v, body + 0.3, 0.16);
    if (r > 0.68 && kerbSaw(a / TAU, 16, 0.5)) return Pt(body + 0.5, RAMP.steel, { t: 1 });
    return kerbPlate(u, v, body, 0.68, 7);
  });
  // Stachelmine (aus dem Minenträger): Kugel mit vier Dornen und roter Linse
  SP.miniZ = mkSpr(8, 8, (u, v) => {
    if (Math.hypot(u, v) < 0.22) return { h: 4, c: Math.hypot(u, v) < 0.1 ? KERB_COL.eyeHot : KERB_COL.eye };
    for (let k = 0; k < 4; k++) {
      const b = (k / 4) * TAU + 0.785,
        sp = sprSpike(u, v, Math.cos(b) * 0.4, Math.sin(b) * 0.4, Math.cos(b) * 0.98, Math.sin(b) * 0.98, 0.2, 3);
      if (sp) return Pt(sp + 1, RAMP.steel, { t: 1 });
    }
    return Pt(ell(u, v, 0, 0, 0.7, 0.7, 4), RAMP.kerbHide);
  });

  // Geschützturm: achteckiger Panzersockel mit Klingen an den Ecken und Warnstreifen-Ring; Rohr, Ziellaser und
  // Leuchten zeichnet drawSectorEnemy wie bisher
  SP.en_turretZ = mkSpr(14, 14, (u, v) => {
    const au = Math.abs(u),
      av = Math.abs(v);
    const blade = kerbBlade(au, av, 0.5, 0.5, 0.97, 0.97, 0.16, 4);
    if (blade) return blade;
    const oc = Math.max(au, av, (au + av) / 1.3);
    if (oc > 0.86) return null;
    const r = Math.hypot(u, v);
    if (r < 0.2) return { h: 6, c: KERB_COL.eye };
    if (r < 0.42) return Pt(6 - r * 4, RAMP.steel, { t: r < 0.3 ? 1 : 0 }); // Drehkranz
    if (r < 0.52) return kerbHazard(u, v, 4.5, 0.16);
    return kerbPlate(u, v, 4 - (oc - 0.6) * 4, 0.9, 8);
  });
  // Minenleger: flacher Panzerkahn mit Sägekante vorn und hinten, Warnstreifen-Mittelband und Kühlschlitzen
  SP.en_minerZ = mkSpr(20, 12, (u, v) => {
    const au = Math.abs(u);
    // Sägezähne an den Stirnseiten
    if (au > 0.86 && au < 0.99 && Math.abs(v) < 0.55 && kerbSaw(v, 4, 0.5)) return { h: 3, c: KERB_COL.edge };
    const h = artBox(u, v, 0.88, 0.8, 5);
    if (!h) return null;
    if (Math.abs(v) < 0.2) return kerbHazard(u, v, h, 0.16);
    if (Math.abs(v + 0.5) < 0.08 && au < 0.6 && kerbSaw(u, 5, 0.5)) return { h, c: KERB_COL.vent }; // Kühlschlitze
    const eyes = kerbEyes(u, v, 0, 0.5, 0.18, 0.08, h);
    if (eyes) return eyes;
    return kerbPlate(u, v, h, 0.72, 9);
  });
  // Mine: dunkle Kugel mit sechs Dornen (rotes Blinken zeichnet drawSectorEnemy)
  SP.en_mineZ = mkSpr(8, 8, (u, v) => {
    for (let k = 0; k < 6; k++) {
      const b = (k / 6) * TAU,
        sp = sprSpike(u, v, Math.cos(b) * 0.4, Math.sin(b) * 0.4, Math.cos(b) * 0.98, Math.sin(b) * 0.98, 0.18, 3);
      if (sp) return Pt(sp + 1, RAMP.steel, { t: 1 });
    }
    if (Math.hypot(u, v) < 0.16) return { h: 3.5, c: KERB_COL.eyeDim };
    return Pt(ell(u, v, 0, 0, 0.66, 0.66, 3), RAMP.kerbHide, { t: 1 });
  });
  // Panzerdrohne: Kugel aus Panzerplatten mit vier Klauen nach außen und einem Linsentrio in der Mitte
  // (Triebwerk und Blickpunkt zeichnet drawSectorEnemy)
  SP.en_adroneZ = mkSpr(16, 16, (u, v) => {
    for (let k = 0; k < 4; k++) {
      const b = (k / 4) * TAU + 0.785,
        [p, q] = rot(u, v, b);
      // Klaue: gebogener Haken nach außen
      if (p > 0.6 && p < 0.98 && Math.abs(q - (p - 0.6) * 0.5) < 0.1 * (1 - (p - 0.6) * 1.8))
        return p > 0.85 ? { h: 4, c: KERB_COL.edge } : Pt(4, RAMP.steel, { t: 1 });
    }
    const eyes = kerbEyes(u, v, 0, 0, 0.2, 0.09, 7);
    if (eyes) return eyes;
    const core = ell(u, v, 0, 0, 0.42, 0.42, 7);
    if (core) return Pt(core, RAMP.steel, { t: 0 });
    const shell = ell(u, v, 0, 0, 0.8, 0.8, 4);
    return shell ? kerbPlate(u, v, shell, 0.81, 10) : null;
  });
  // Schildträger: Panzerkasten mit Hörnern und Warnstreifen, die Glaskuppel bleibt hell (Signal: zuerst ihn!)
  SP.en_shieldmZ = mkSpr(16, 16, (u, v) => {
    const au = Math.abs(u);
    const horn = kerbBlade(au, v, 0.6, -0.35, 0.95, -0.95, 0.16, 5);
    if (horn) return horn;
    const dome = ell(u, v, 0, -0.2, 0.5, 0.45, 7);
    if (dome) return Pt(dome, RAMP.glass1);
    const h = artBox(u, v, 0.88, 0.68, 4);
    if (!h) return null;
    if (v > 0.45) return kerbHazard(u, v, h, 0.2);
    if (Math.abs(au - 0.72) < 0.05 && v < 0.3) return { h, c: KERB_COL.vent }; // Kühlschlitze an den Seiten
    return kerbPlate(u, v, h, 0.81, 11);
  });
}
buildKerbSprites();

/* ---------- 2b. Hindernisse und Panzerzug der Station (ab v0.5.29) ---------- */

/**
 * Stahlschrott-Brocken: zerrissenes Panzerblech mit gezacktem Umriss, verbogenem Trägerstück, Warnstreifen-Rest und
 * einer erloschenen Sensorlinse. seed verschiebt Umriss und Teile; lens = Linsen (true = eine glimmt noch).
 */
const kerbScrap = (seed, lens) => (u, v) => {
  const r = Math.hypot(u, v),
    rim = artJag(u, v, seed, 11) * 0.98;
  if (r > rim) return null;
  const h = (1 - r / rim) * 6 + 3;
  // Verbogener Träger quer über den Brocken
  const [p, q] = rot(u, v, 0.5 + seed * 0.7);
  if (Math.abs(q - Math.sin(p * 2) * 0.12) < 0.1) return Pt(h + 1.5, RAMP.steel, { t: Math.abs(p * 8) % 1 < 0.2 ? -2 : 0 });
  // Linsen eines zerstörten Kettenhunds
  for (const [lu, lv, live] of lens) {
    const d = Math.hypot(u - lu, v - lv);
    if (d < 0.09) return { h: h + 1, c: live ? KERB_COL.eye : KERB_COL.eyeDim };
    if (d < 0.14) return Pt(h + 0.5, RAMP.steel, { t: 1 });
  }
  // Warnstreifen-Rest an einer Kante
  if (u + v * 0.3 > 0.45 && r > rim * 0.6) return kerbHazard(u, v, h, 0.2);
  // Ausgefranste Kante: dunkler, mit einzelnen hellen Rissgraten
  if (r > rim - 0.12) return Pt(h, RAMP.kerbHide, { t: hash(Math.floor(u * 20), Math.floor(v * 20)) > 0.7 ? 1 : -1 });
  return kerbPlate(u, v, h, 0.55, seed);
};

/** Erzeugt Brocken, Kisten, Schrankenglieder und Panzerzug der Station Kerberos. */
function buildKerbObstacles() {
  // Brocken (ROCK_KEY.mech = 'Z'): im Ereignis fliegen jetzt Stahlschrott statt Bio-Gewebe durchs Bild
  SP.rockZ = mkSpr(24, 24, kerbScrap(3, [[-0.25, -0.2, false]]));
  SP.rockXLZ = mkSpr(48, 48, kerbScrap(5, [
    [-0.3, -0.25, true],
    [-0.12, -0.35, false],
    [-0.12, -0.12, false]
  ]));
  // Munitionskiste: Geschützmetall mit Kreuzgurten in Warnfarbe und einer roten Linse in der Mitte
  SP.cratemechZ = mkSpr(16, 16, (u, v) => {
    const h = artBox(u, v, 0.92, 0.92, 5);
    if (!h) return null;
    const r = Math.hypot(u, v);
    if (r < 0.14) return { h: h + 1, c: KERB_COL.eye };
    if (r < 0.24) return Pt(h + 0.8, RAMP.steel, { t: 1 });
    if (Math.abs(u - v) < 0.14 || Math.abs(u + v) < 0.14) return kerbHazard(u, v, h + 0.4, 0.14);
    if (Math.abs(u) > 0.78 || Math.abs(v) > 0.78) return Pt(h, RAMP.steel, { t: 0 }); // Kantenschutz
    return kerbPlate(u, v, h, 0.9, 12);
  });
  // Schrankenglied: Panzerplatte mit Sägezahn-Kanten oben und unten, Warnstreifen in der Mitte
  SP.gatemechZ = mkSpr(16, 16, (u, v) => {
    const av = Math.abs(v);
    if (av > 0.72) return av < 0.72 + 0.26 * (1 - Math.abs((((u + 1) * 2) % 1) * 2 - 1)) ? Pt(4, RAMP.steel, { t: av > 0.85 ? 1 : 0 }) : null;
    if (Math.hypot(Math.abs(u) - 0.68, av - 0.5) < 0.09) return Pt(6, RAMP.steel, { t: 2 }); // Nieten
    const h = artBox(u, v, 0.99, 0.74, 5);
    if (!h) return null;
    if (av < 0.26) return kerbHazard(u, v, h, 0.22);
    return kerbPlate(u, v, h, 0.9, 13);
  });
  // Panzerzug: dunkle Panzerwagen mit Linsentrio auf der Geschützkuppel, Sägezähnen an den Kettenschürzen und
  // roten Sehschlitzen; Endwagen mit gezahntem Rammpflug. Lage aller Teile wie beim alten Zug (Trefferzonen gleich).
  const car = end => (u, v) => {
    if (end && u > 0.62) {
      // Rammpflug: Keil nach rechts, Schneide gezahnt
      const half = 0.85 * (1 - (u - 0.62) / 0.38);
      if (Math.abs(v) > half) return null;
      if (Math.abs(v) > half - 0.12 && kerbSaw(u, 9, 0.5)) return { h: 7, c: KERB_COL.edge };
      return Math.floor((u * 3 + v) * 5) % 2 ? kerbHazard(u, v, 4 + 4 * (1 - Math.abs(v) / (half + 0.01)), 0.2) : Pt(5, RAMP.kerbHide, { t: 1 });
    }
    const bx = end ? u + 0.18 : u,
      rx = end ? 0.8 : 0.95;
    // Kettenschürzen oben und unten mit Sägezähnen nach außen
    if (Math.abs(v) > 0.72 && Math.abs(bx) < rx * 0.96) {
      if (Math.abs(v) > 0.9) return kerbSaw(u, 7, 0.45) ? Pt(3, RAMP.steel, { t: 1 }) : null;
      return Pt(4, RAMP.kerbHide, { t: Math.floor((u + 1) * 14) % 2 ? -1 : 0 });
    }
    // Geschützkuppel mit Rohr(en) nach vorn (unten), auf der Kuppel drei rote Linsen
    const dome = ell(bx, v, 0, -0.05, 0.34, 0.5, 9);
    for (const gx of end ? [-0.07, 0.07] : [0]) if (Math.abs(bx - gx) < 0.045 && v > 0 && v < 0.75) return Pt(10, RAMP.steel, { t: 1 });
    if (dome) {
      // Linsentrio: oben eine, darunter zwei (Wagen ist breiter als hoch, darum u gestaucht)
      for (const [cx, cy] of [
        [0, -0.38],
        [-0.12, -0.12],
        [0.12, -0.12]
      ]) {
        const d = Math.hypot((bx - cx) * 1.4, v - cy);
        if (d < 0.07) return { h: dome + 7, c: KERB_COL.eyeHot };
        if (d < 0.12) return { h: dome + 7, c: KERB_COL.eye };
      }
      return Pt(dome + 6, RAMP.kerbHide, { t: 1 });
    }
    // Wagenkasten: rote Sehschlitze, Warnstreifen an den Enden, Nieten, Panzerplatten
    if (Math.abs(v - 0.1) < 0.08 && Math.abs(bx) > 0.42 && Math.abs(bx) < rx * 0.85 && Math.floor((u + 1) * 7) % 2) return { h: 6, c: KERB_COL.eye };
    const box = artBox(bx, v * 1.1, rx, 0.78, 6);
    if (!box) return null;
    if (Math.abs(bx) > rx * 0.86 && Math.floor((v + 1) * 6) % 2) return kerbHazard(u, v, box, 0.25);
    return kerbPlate(u, v, box, 0.7, end ? 14 : 15);
  };
  SP.en_trainZ = mkSpr(34, 26, car(0));
  SP.en_trainEndZ = mkSpr(36, 26, car(1));
}
buildKerbObstacles();
ROCK_KEY.mech = 'Z'; // Brocken der Station: rockZ/rockXLZ (js/sector.js, js/events.js)

/**
 * Stahlträger (Hindernis 'block') und Schotten (Ereignis Alarm) in der Station: dunkle Panzerträger mit gezahnten
 * Kanten oben und unten, Warnstreifen in der Mitte und roten Warnlampen an den Enden. x, y Mitte, w/h Größe in
 * Spielpixeln (wie die alte Rechteck-Zeichnung, darum gleiche Kollision).
 */
function kerbBlock(x, y, w, h) {
  const x0 = x - w / 2,
    y0 = y - h / 2;
  gxRect(x0 + 3, y0 + 4, w, h, '#000000', 0.45); // Schatten
  gxRect(x0, y0, w, h, '#151b23');
  gxRect(x0, y0, w, 1, '#4b5a6c'); // Lichtkante oben
  gxRect(x0, y0 + h - 1, w, 1, '#05070a');
  // Sägezähne oben und unten: alle 4 Pixel ein Zahn
  for (let i = 1; i < w - 2; i += 4) {
    gxRect(x0 + i, y0 - 1, 2, 1, '#4b5a6c');
    gxRect(x0 + i + 0.5, y0 - 2, 1, 1, '#8496ab');
    gxRect(x0 + i, y0 + h, 2, 1, '#2f3a48');
  }
  // Warnstreifen in der Mitte, Nieten
  for (let i = 3; i < w - 6; i += 6) gxRect(x0 + i, y - 1, 3, 2, '#b38a18');
  for (let i = 4; i < w - 3; i += 10) {
    gxRect(x0 + i, y0 + 2, 1, 1, '#4b5a6c');
    gxRect(x0 + i, y0 + h - 3, 1, 1, '#4b5a6c');
  }
  // Rote Warnlampen an beiden Enden, pulsieren langsam
  const pulse = 0.5 + 0.5 * Math.sin(tt * 3 + x * 0.1);
  for (const lx2 of [x0 + 2, x0 + w - 3]) {
    gxRect(lx2, y - 1, 1, 2, KERB_COL.eye);
    gxGlow(lx2 + 0.5, y, 5, KERB_COL.eye, 0.25 + pulse * 0.3);
  }
}

/* ---------- 3. Bewegte Zusätze (nur Zeichnen, aus drawEnemy und drawSectorEnemy) ---------- */

/**
 * Bewegtes zu einem Gegner in der Station Kerberos: e = Gegner, x/y = Mitte in Spielpixeln.
 * Jeder Gegner bekommt über seine Lage einen eigenen Versatz, damit nicht alle im Gleichtakt pulsieren.
 * Leuchten über gxGlow fällt bei "Klassisch" weg, die Sprites tragen die Linsen ohnehin selbst.
 */
function kerbFx(e, x, y) {
  if (!kerbOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1,
    pulse = 0.5 + 0.5 * Math.sin(tt * 5 + s * TAU);
  switch (e.k) {
    case 'seg':
      if (e.head) gxGlow(x, y - 1, 6, KERB_COL.eye, 0.25 + pulse * 0.3); // Linsen des Hundeschädels
      break;
    case 'spore':
      gxGlow(x, y, 7, KERB_COL.eye, 0.2 + pulse * 0.25);
      break;
    case 'jelly':
      gxGlow(x, y + 1, 7, KERB_COL.eye, 0.2 + pulse * 0.25);
      break;
    case 'split':
      // Die vier Linsentrios leuchten reihum auf
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * TAU + 0.8,
          on = Math.sin(tt * 3 + j * 1.6 + s * 6) > 0.4;
        if (on) gxGlow(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, KERB_COL.eye, 0.6);
      }
      break;
    case 'miner':
      gxGlow(x, y - 3, 6, KERB_COL.vent, 0.15 + pulse * 0.2); // Kühlschlitze
      break;
    case 'adrone':
      gxGlow(x, y, 6, KERB_COL.eye, 0.2 + pulse * 0.3);
      break;
  }
}

/* ---------- 4. Abschuss als Kurzschluss (aus pfxExplosion, Material 'short') ---------- */

/**
 * Kettenhund zerstört: grellblauer Kurzschluss statt Feuerball. Drei Lichtbögen zucken aus der Mitte (Ketten aus
 * kurzlebigen Punkten im Zickzack), die roten Linsen erlöschen mit einem letzten Aufblitzen, Blechsplitter und
 * Schrauben fliegen weg, schwarzer Ölrauch bleibt am Boden zurück. n = Stärke, big = großer Gegner.
 */
function pfxShort(x, y, n, big) {
  pfxFlash(x, y, big ? 12 : 7, '#dff6ff', 0.06);
  pfxFlash(x, y, big ? 6 : 3, KERB_COL.eye, 0.14); // Linsen erlöschen
  pfxRing(x, y, big ? 20 : 11, KERB_COL.vent, 0.25);
  // Lichtbögen: Zickzack nach außen, jeder Punkt lebt nur einen Augenblick
  for (let b = big ? 5 : 3; b-- > 0; ) {
    let a = R(0, TAU),
      px = x,
      py = y;
    const len = R(6, big ? 22 : 13);
    for (let j = 0; j < len; j++) {
      a += R(-0.7, 0.7);
      px += Math.cos(a) * 2.2;
      py += Math.sin(a) * 2.2;
      pfxAdd(PK.DROP, px, py, 0, 0, R(0.16, 0.3) + j * 0.006, { c: KERB_COL.arc[j < 3 ? 0 : (j & 1) + 1], g: 0, d: 0, s: 1 });
    }
  }
  // Funken: kalt-weiß, prallen nach unten weg
  pfxSparks(x, y, n * 0.6, '#bfefff', null, 0, 60, big ? 260 : 180, big ? 0.7 : 0.45);
  // Blechsplitter und Schrauben
  // (wie pfxDebris, aber kalt-blau glühend statt orange: hc = Glühfarbe in pfxDraw)
  for (let i = pfxN(big ? 4 + n / 8 : 2); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(60, big ? 230 : 150));
    pfxAdd(PK.DEBRIS, x, y, vx, vy, R(0.6, 1) * (big ? 1.3 : 0.9), {
      c: 'debrisM',
      f: (Math.random() * 4) | 0,
      s: R(0.6, 1.1),
      d: 1.4,
      w: R(-9, 9),
      drift: PFX_CFG.scroll,
      hc: KERB_COL.vent
    });
  }
  for (let i = pfxN(big ? 6 : 3); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(60, 200));
    pfxAdd(PK.DROP, x, y, vx, vy, R(0.4, 0.8), { c: Math.random() < 0.5 ? '#8a99b0' : '#c9d4e2', g: PFX_CFG.sparkGrav, d: 0.8, s: 1 });
  }
  pfxDrops(x, y, big ? 5 : 3, '#0c0e10', Math.PI / 2, 1.2, 30, 120); // Öl tropft ab
  pfxSmoke(x, y, big ? 3 : 1, '#1a1d22', big ? 14 : 7, big ? 1.4 : 0.9, big ? 1.6 : 1.1);
}

/* ---------- 5. Klänge des Zwingers (Musik lv1 in js/audio.js, ab v0.5.31) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.kerbChain = 0.05;
MIX.kerbCreak = 0.05;
MIX.kerbPress = 0.1;
MIX.kerbKlaxon = 0.025;

/**
 * Neue Instrumente der Station Kerberos (über INSTR_EXT in playStep, je Sechzehntel):
 * kerbChain   Kettenrasseln: am Ende jedes zweiten Takts eine Kette, die über Stahl gezogen wird. Viele kurze,
 *             helle Klicks (Glieder) in unregelmäßigen Abständen, jedes mit eigener Tonhöhe, dazu ein leises,
 *             metallisches Klirren; in den Takten dazwischen nur ein kurzes Nachschleifen
 * kerbCreak   Knarzender Stahl: alle vier Takte ächzt der Rumpf unter Last. Zwei leicht verstimmte, tiefe
 *             Sägezähne rutschen langsam nach unten (Schwebung = Knarzen), dazu ein schmales Rauschband, das
 *             stockend nach unten wandert
 * kerbPress   Hydraulikpresse auf 2 und 4: dumpfer Stoß nach unten, Stahlklang mit unharmonischen Obertönen und
 *             ein Dampfzischen, das danach abklingt
 * kerbKlaxon  Alarmhorn: zwei Töne im Tritonus-Abstand, durch ein enges Band gefiltert, einmal je zwei Takte
 */
INSTR_EXT.push((on, c) => {
  const { t, st, barLen, barNo, root, MX } = c;
  const six = barLen / 16; // Länge eines Sechzehntels

  if (on('kerbChain') && st == 12) {
    const full = barNo % 2 == 1, // ganze Kette nur jeden zweiten Takt
      links = full ? 14 : 4;
    let at = t;
    for (let i = 0; i < links; i++) {
      // Glieder kommen erst schnell, dann langsamer (die Kette kommt zur Ruhe)
      at += six * (0.18 + hash(barNo * 31 + i, 5) * 0.35) * (1 + i / links);
      const fq = 2600 + hash(barNo * 17 + i, 9) * 4200,
        k = 1 - (i / links) * 0.6;
      noise(at, 0.012, MX.kerbChain * k, 'bandpass', fq, drumG);
      if (i % 3 == 0) tone(fq * 0.5, at, 0.05, 'triangle', MX.kerbChain * 0.25 * k, bellG); // Klirren
    }
  }

  if (on('kerbCreak') && barNo % 4 == 2 && st == 4) {
    const len = barLen * 1.4,
      f = mtof(root - 12 + 7);
    tone(f, t, len, 'sawtooth', MX.kerbCreak, padF, f * 0.82, len * 0.3);
    tone(f * 1.013, t, len, 'sawtooth', MX.kerbCreak * 0.8, padF, f * 0.8, len * 0.3);
    // Stockendes Knarzen: drei kurze Rauschbänder, jedes tiefer als das letzte
    for (let j = 0; j < 3; j++) {
      const at = t + len * (0.1 + j * 0.27);
      sweep(at, len * 0.18, MX.kerbCreak * 0.9, 1400 - j * 300, 900 - j * 250, padF);
    }
  }

  if (on('kerbPress') && (st == 4 || st == 12)) {
    const f = mtof(root + 27);
    tone(70, t, 0.16, 'sine', MX.kerbPress * 2, drumG, 38); // Stoß nach unten
    noise(t, 0.025, MX.kerbPress * 1.2, 'bandpass', 1800, drumG); // Anschlag
    tone(f, t, 0.22, 'square', MX.kerbPress * 0.1, bellG, 0, 0.002); // Stahlklang
    tone(f * 2.76, t, 0.12, 'sine', MX.kerbPress * 0.2, bellG, 0, 0.002);
    tone(f * 5.4, t, 0.06, 'sine', MX.kerbPress * 0.12, bellG, 0, 0.002);
    noise(t + 0.05, 0.32, MX.kerbPress * 0.45, 'highpass', 5000, drumG); // Dampfzischen
  }

  if (on('kerbKlaxon') && barNo % 2 == 0 && st == 0) {
    const f = mtof(root + 12);
    for (const [k, off] of [
      [1, 0],
      [Math.SQRT2, 0.5] // Tritonus
    ]) {
      tone(f * k, t + barLen * off, barLen * 0.42, 'square', MX.kerbKlaxon, padF, 0, 0.03);
      tone(f * k * 1.006, t + barLen * off, barLen * 0.42, 'square', MX.kerbKlaxon * 0.7, padF, 0, 0.03);
    }
  }
});

/* ---------- 6. Boss-Thema von Bastion-7 (ab v0.6.38, Teilwechsel in js/bastion.js) ---------- */

// Lautstärke der neuen Klangfarbe (Abmischung wie die übrigen Instrumente in MIX)
MIX.kerbChug = 0.05;

/**
 * Instrument des Bastion-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * kerbChug  gedämpfter Quint-Akkord auf den Achteln im Rhythmus des Riffs (Pausen auf der Zwei+ und Vier+), zwei
 *           verstimmte Sägezähne auf Grundton und Quinte, kurz abgehackt wie eine gedämpfte Gitarre; die betonten
 *           Schläge (1 und 3) etwas länger.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, bass, MX } = c;
  if (!on('kerbChug') || st % 2 || st == 6 || st == 14) return;
  const f = mtof(bass + 12),
    acc = st % 8 == 0,
    len = dur * (acc ? 1.6 : 0.8);
  for (const [k, det] of [
    [1, 1],
    [1.5, 1.006],
    [1, 0.994]
  ])
    tone(f * k * det, t, len, 'sawtooth', MX.kerbChug * (acc ? 1.3 : 1), bassF, 0, 0.003);
});

/*
 * Boss-Thema Bastion-7 'boss_bastion': E-Moll mit dem B (Tritonus) wie der Zwinger. Das Leitmotiv ist ein
 * stampfendes Riff E–E–G–F#–B, das die Hydraulikpresse auf 2 und 4 trägt. Teil 1 belagert (Riff, Presse,
 * Ketten), Teil 2 bringt das Sperrfeuer (Doppel-Kick, Blech, Riff eine Oktave höher, im Zwischenteil heult der
 * Klaxon), Teil 3 ist entfesselt: Klaxon, Verzerrung, Chor und das Riff ohne Pause.
 */
bossSongAdd('boss_bastion', {
  lead: 'square',
  cut: 2400,
  stages: [
    { bpm: 152, order: [0, 1] },
    { bpm: 160, order: [2, 3] },
    { bpm: 168, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Belagerung: das Riff stampft, die Ketten rasseln
    {
      ch: 'Em Em Bb Em',
      play: 'kick kerbChug kerbChain bass16 hat lead',
      mel: 'E5 E5 . G5 - F#5 . A#5 | - - . . . . . . | E5 E5 . G5 - F#5 . A#5 | B5 - - - - - . .'
    },
    {
      ch: 'Em C Em Bb Em C Am B',
      play: 'kick snare kerbPress kerbChug bass16 kerbChain hat lead',
      mel:
        'E5 E5 . G5 - F#5 . A#5 | - - G5 - E5 - . . | E5 E5 . G5 - F#5 . B5 | A#5 - - - - - . . |' +
        'E5 E5 . G5 - F#5 . A#5 | C6 - - - G5 - E5 - | A5 - C6 - E6 - C6 - | B5 - - - D#5 - F#5 -'
    },
    // Teil 2 · Sperrfeuer: Doppel-Kick, Blech, Riff eine Oktave höher, Klaxon im Zwischenteil
    {
      ch: 'Em C Em Bb Em C Am B',
      play: 'kick8 snare kerbPress kerbChug bass16 kerbChain clank hat16 stab lead',
      mel:
        'E6 E6 . G6 - F#6 . A#6 | - - G6 - E6 - B5 - | E6 E6 . G6 - F#6 . B6 | A#6 - G6 - F6 - E6 - |' +
        'E6 E6 . G6 - F#6 . A#6 | C7 - - - G6 - E6 - | A6 - G6 - E6 - C6 - | B5 - D#6 - F#6 - B6 -'
    },
    {
      ch: 'Am Bb B B',
      play: 'kick8 snare kerbPress kerbChug kerbKlaxon bass16 dist choir riser'
    },
    // Teil 3 · Entfesselt: alles auf einmal, der Klaxon heult über dem Riff
    {
      ch: 'Em C Em Bb Am Bb B B',
      play: 'kick8 snare hat16 kerbPress kerbChug kerbKlaxon bass16 dist stab choir kerbChain lead',
      mel:
        'E6 E6 . G6 - F#6 . A#6 | G6 - E6 - C6 - E6 - | E6 E6 . G6 - F#6 . B6 | A#6 - - - E6 - A#5 - |' +
        'A5 - C6 - E6 - A6 - | A#6 - - - F6 - D6 - | B6 - - - F#6 - D#6 - | B5 - - - - - - -'
    },
    {
      ch: 'Em Bb Em Bb',
      play: 'kick8 snare hat16 kerbPress kerbChug kerbKlaxon bass16 dist stab tom lead',
      mel: 'E6 E6 . E6 G6 . F#6 . | A#6 - - - - - E6 - | E6 E6 . E6 G6 . F#6 . | A#6 - - - B6 - - -'
    }
  ]
});
