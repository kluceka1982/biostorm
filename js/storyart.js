/* Biostorm · Grafik der Story-Bilder (Vorspann und Epilog, Ablauf in js/story.js).
   Nur Sprites, keine Logik: Station Kerberos, der Gasriese des Kerberos-Systems und der Erzfrachter,
   der die erste Spore an Bord bringt. Alles andere in den Story-Bildern (Sterne, Hangar, Lichter, Adern)
   zeichnet js/story.js direkt mit den gx*-Funktionen, damit es sich bewegen kann.
   Austauschbar wie alle Sprites über assets/sprites/story_*.png (manifest.js). */

/**
 * Abgerundeter Kasten für die Formfunktionen (wie in js/sprites.js): Höhe hh in der Mitte, zum Rand hin
 * abfallend, damit die Lichtschattierung eine Fase zeigt. rx/ry = halbe Breite/Höhe in u/v.
 */
const stBox = (u, v, rx, ry, hh) => {
  const q = 1 - Math.abs(u / rx) ** 4 - Math.abs(v / ry) ** 4;
  return q > 0 ? Math.min(1, q * 3) * hh : 0;
};

/** Größe der Station in Spielpixeln; die Lichter in js/story.js rechnen damit. */
const ST_STATION_W = 128,
  ST_STATION_H = 72;
/** Lage des Rings der Station in u/v (Ellipse, weil wir schräg von oben auf sie schauen). */
const ST_RING = { rx: 0.62, ry: 0.42 };

/**
 * Station Kerberos von der Seite: Mittelturm, schräger Wohnring mit Speichen, zwei Sonnensegel an einem
 * Gitterträger und oben eine Antenne mit Schüssel. Fenster bleiben dunkel; ihr Licht kommt in js/story.js
 * als eigene Punkte dazu (an im Vorspann, aus im befallenen System, wieder an im Epilog).
 */
function stStation(u, v) {
  // Antenne mit Schüssel über dem Turm
  if (Math.abs(u) < 0.012 && v > -0.98 && v < -0.55) return Pt(3, RAMP.metal);
  const dish = Pt(ell(u, v, 0.03, -0.9, 0.07, 0.07, 4), RAMP.steel);
  // Mittelturm: hoher Zylinder mit Querbändern
  const tower = Pt(ell(u, v, 0, 0, 0.11, 0.62, 14), RAMP.steel, { t: Math.abs(Math.sin(v * 14)) < 0.2 ? -1 : 0 });
  // Ring: Abstand zur Ellipse, Vorderseite (v > 0) etwas höher, damit sie vor dem Turm liegt
  const rr = Math.hypot(u / ST_RING.rx, v / ST_RING.ry),
    ringH = Math.abs(rr - 1) < 0.14 ? (1 - Math.abs(rr - 1) / 0.14) * 6 + (v > 0 ? 10 : 2) : 0,
    ring = Pt(ringH, RAMP.metal, { t: Math.floor((Math.atan2(v, u) / TAU) * 24 + 24) % 3 == 0 ? 1 : 0 });
  // Vier Speichen vom Turm zum Ring
  let spoke = null;
  for (const a of [0.6, 2.5, 3.8, 5.6]) {
    const [p, q] = rot(u / ST_RING.rx, v / ST_RING.ry, a);
    if (p > 0.1 && p < 0.9 && Math.abs(q) < 0.05) spoke = Pt(4, RAMP.steel);
  }
  // Gitterträger quer und die beiden Sonnensegel mit Zellraster
  const truss = Math.abs(v) < 0.035 && Math.abs(u) < 0.95 ? Pt(3, RAMP.metal, { t: Math.floor(u * 30) % 2 ? -1 : 0 }) : null;
  let sail = null;
  for (const s of [-1, 1]) {
    const h = stBox(u - s * 0.86, v, 0.1, 0.46, 5);
    if (h) {
      const grid = Math.abs(Math.sin((u - s * 0.86) * 60)) < 0.25 || Math.abs(Math.sin(v * 24)) < 0.2;
      sail = Pt(h, RAMP.glass1, { t: grid ? -2 : 0 });
    }
  }
  // Andockbucht unten am Turm
  const dock = Pt(stBox(u, v - 0.72, 0.16, 0.12, 9), RAMP.metal);
  return Un(dish, tower, ring, spoke, truss, sail, dock);
}

/**
 * Gasriese des Kerberos-Systems (rund, 200 Spielpixel): Wolkenbänder aus Rost und Sturm-Violett,
 * verwirbelt durch Rauschen, dazu ein großer Sturmwirbel unten rechts.
 */
function stGiant(u, v) {
  const q = ell(u, v, 0, 0, 1, 1, 90);
  if (!q) return null;
  // Bänder: waagerechte Streifen, die das Rauschen leicht verbiegt
  const n = vnoise(u * 3 + 4, v * 9 + 1) * 0.5 + vnoise(u * 9, v * 20) * 0.2,
    band = Math.sin(v * 13 + n * 3),
    // Sturmwirbel: Ellipse, in der sich ein Spiralmuster dreht
    dx = (u - 0.32) / 0.2,
    dy = (v - 0.36) / 0.11,
    eye = dx * dx + dy * dy < 1;
  if (eye) {
    const sw = Math.sin(Math.atan2(dy, dx) * 2 + Math.hypot(dx, dy) * 6);
    return Pt(q, RAMP.crust, { t: sw > 0 ? 1 : -1 });
  }
  return Pt(q, band > 0.2 ? RAMP.crust : RAMP.storm, { t: band > 0.7 ? 1 : band < -0.6 ? -1 : 0 });
}

/** Größe des Frachters in Spielpixeln und Lage seiner Ladeluke (Spielpixel im Sprite), für das grüne Pulsieren. */
const ST_FREIGHTER_W = 168,
  ST_FREIGHTER_H = 48,
  ST_HATCH = { x: 74, y: 30, w: 26, h: 8 };

/**
 * Erzfrachter von der Seite, Bug nach rechts: langer Rumpf, vier Container obendrauf (einer offen beschädigt),
 * Brückenturm am Bug, drei Triebwerksglocken am Heck. In der Mitte unten die Ladeluke (dunkle Vertiefung,
 * aus der in js/story.js das grüne Licht der Spore dringt).
 */
function stFreighter(u, v) {
  // Ladeluke: dunkle Vertiefung im Rumpf
  const hx = ((ST_HATCH.x + ST_HATCH.w / 2) / ST_FREIGHTER_W) * 2 - 1,
    hy = ((ST_HATCH.y + ST_HATCH.h / 2) / ST_FREIGHTER_H) * 2 - 1;
  if (Math.abs(u - hx) < ST_HATCH.w / ST_FREIGHTER_W && Math.abs(v - hy) < ST_HATCH.h / ST_FREIGHTER_H)
    return { h: 1, c: '#06090c' };
  // Rumpf mit Warnstreifen am Bug
  const hull = Pt(stBox(u + 0.1, v - 0.2, 0.75, 0.32, 8), u > 0.5 && Math.abs(v - 0.42) < 0.05 ? RAMP.hazard : RAMP.metal, {
    t: Math.abs(Math.sin(u * 22)) < 0.12 ? -1 : 0
  });
  // Container in wechselnden Farben auf dem Rumpf
  let cargo = null;
  [-0.62, -0.3, 0.02, 0.34].forEach((cx, k) => {
    const h = stBox(u - cx, v + 0.3, 0.14, 0.2, 6);
    if (h) cargo = Pt(h, k % 2 ? RAMP.rust : RAMP.steel2, { t: Math.abs(Math.sin(u * 40)) < 0.2 ? -1 : 0 });
  });
  // Brückenturm am Bug mit schmalem Fensterband
  if (Math.abs(u - 0.72) < 0.1 && Math.abs(v + 0.38) < 0.03) return { h: 9, c: '#9cf0ff' };
  const bridge = Pt(stBox(u - 0.72, v + 0.25, 0.14, 0.36, 10), RAMP.steel);
  // Triebwerksglocken am Heck
  let engine = null;
  for (const ey of [-0.2, 0.2, 0.55]) {
    const h = stBox(u + 0.9, v - ey * 0.8, 0.1, 0.13, 6);
    if (h) engine = Pt(h, RAMP.metal, { t: -1 });
  }
  return Un(hull, cargo, bridge, engine);
}

/** Erzeugt alle Story-Sprites (beim Laden, bevor js/assets.js die PNG-Dateien darüberlegt). */
function buildStorySprites() {
  SP.stStation = mkSpr(ST_STATION_W, ST_STATION_H, stStation);
  SP.stGiant = mkSpr(200, 200, stGiant, null);
  SP.stFreighter = mkSpr(ST_FREIGHTER_W, ST_FREIGHTER_H, stFreighter);
}
buildStorySprites();
