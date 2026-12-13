/* Biostorm · Kettenhunde: Gegner der Station Kerberos (ab v0.5.26)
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
