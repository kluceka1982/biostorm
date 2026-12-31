/* Biostorm · Grafik der Story-Bilder (Vorspann und Epilog, Ablauf in js/story.js), seit v0.6.50 neu und größer.
   Nur Bilder, keine Logik: Station Kerberos (gesund und überwuchert), der Gasriese mit Trümmerring, der Erzfrachter,
   der die erste Spore an Bord bringt, und der Hangar der Grenzwache. Was sich bewegt (Lichter, Sporen, Adern,
   Schwarm), zeichnet js/story.js mit den gx*-Funktionen darüber. Himmel, Brocken, Planet und die großen Schiffe
   stammen aus dem Titelbild (js/titleart.js).
   Wie dort hängen sich alle Bilder in VISTA_MAKE ein (Dateien assets/title/story_*.png, geholt mit vistaArt). */

/**
 * Abgerundeter Kasten für die Formfunktionen (wie in js/sprites.js): Höhe hh in der Mitte, zum Rand hin
 * abfallend, damit die Lichtschattierung eine Fase zeigt. rx/ry = halbe Breite/Höhe in u/v.
 */
const stBox = (u, v, rx, ry, hh) => {
  const q = 1 - Math.abs(u / rx) ** 4 - Math.abs(v / ry) ** 4;
  return q > 0 ? Math.min(1, q * 3) * hh : 0;
};

/** Größe der Station in Spielpixeln; die Lichter in js/story.js rechnen damit. */
const ST_STATION_W = 208,
  ST_STATION_H = 118;
/** Lage des Rings der Station in u/v (Ellipse, weil wir schräg von oben auf sie schauen). */
const ST_RING = { rx: 0.62, ry: 0.42 };

/**
 * Station Kerberos von der Seite: Mittelturm mit Decks, schräger Wohnring mit Speichen, zwei Sonnensegel an einem
 * Gitterträger, Schüsseln, Tanks und eine Andockbucht. Fenster bleiben dunkel; ihr Licht kommt in js/story.js
 * als eigene Punkte dazu (an im Vorspann, aus im befallenen System, wieder an im Epilog).
 */
function stStation(u, v) {
  const x = u * ST_STATION_W * 0.5, // Spielpixel ab der Mitte
    y = v * ST_STATION_H * 0.5,
    grime = titleFbm(x * 0.12 + 9, y * 0.12, 4) - 0.5,
    parts = [];
  // Antennenmast mit Streben, Schüssel und Nebenmasten
  if (Math.abs(x) < 0.8 && v > -0.99 && v < -0.5) parts.push(Pt(3, RAMP.steel));
  for (const [ax, a0, a1] of [[-5, -0.82, -0.5], [6, -0.78, -0.5], [-9, -0.68, -0.45]]) if (Math.abs(x - ax) < 0.4 && v > a0 && v < a1) parts.push(Pt(2, RAMP.metal));
  const dish = ell(x, y, 3.4, -53, 7, 4.4, 6);
  if (dish) parts.push(Pt(dish > 4.6 ? 2 : dish, RAMP.steel, { t: dish > 4.6 ? -1.5 : 0 }));
  // Mittelturm: gestapelte Decks mit Fugen, Leitern und Lüftern
  const tower = ell(u, v, 0, 0, 0.12, 0.64, 20);
  if (tower) {
    const deck = ((y % 6) + 6) % 6,
      groove = deck < 0.8,
      port = !groove && deck > 2.4 && deck < 4 && Math.abs(((x + 60) % 3.4) - 1.7) < 0.6;
    parts.push(Pt(tower - (groove ? 2 : 0) - (port ? 1.4 : 0), RAMP.steel, { t: (groove ? -1.2 : port ? -2.4 : -0.3) + grime * 2 }));
  }
  // Drei Kragen, die breiter sind als der Turm
  for (const [cy, w, h] of [[-26, 17, 5], [-10, 20, 4], [22, 18, 5]]) {
    const c = stBox(x, y - cy, w, h, 22);
    if (c) parts.push(Pt(c, TITLE_RAMP.gun, { t: 1.2 + grime * 2 - (Math.abs(((x + 60) % 5) - 2.5) < 0.5 ? 1.2 : 0) }));
  }
  // Wohnring: Vorderseite (v > 0) liegt vor dem Turm, Segmente mit Fugen und dunklen Fensterreihen
  const rr = Math.hypot(u / ST_RING.rx, v / ST_RING.ry),
    an = Math.atan2(v / ST_RING.ry, u / ST_RING.rx),
    rq = Math.abs(rr - 1) / 0.15;
  if (rq < 1) {
    const seg = (((an / TAU) * 36) % 1 + 1) % 1,
      seam = seg < 0.09,
      windows = Math.abs(rr - 1) < 0.03 && Math.floor(seg * 7) % 2;
    parts.push(Pt(Math.sqrt(1 - rq * rq) * 8 + (v > 0 ? 18 : 2) - (seam ? 1.6 : 0), RAMP.metal, { t: (seam ? -1.4 : windows ? -2.6 : 0.6) + grime * 2.4 }));
  }
  // Speichen mit Verstrebung
  for (const a of [0.6, 2.5, 3.8, 5.6]) {
    const [p, q] = rot(u / ST_RING.rx, v / ST_RING.ry, a);
    if (p > 0.1 && p < 0.92 && Math.abs(q) < 0.06) parts.push(Pt(6 - Math.abs(q) * 40, RAMP.steel, { t: Math.floor(p * 24) % 2 ? -1 : 0 }));
  }
  // Gitterträger quer: zwei Gurte und Diagonalen
  if (Math.abs(y) < 3 && Math.abs(u) < 0.96) {
    const diag = Math.abs(((x + 200 + y) % 6) - 3) < 0.6 || Math.abs(((x + 200 - y) % 6) - 3) < 0.6;
    if (Math.abs(y) > 2 || diag) parts.push(Pt(3, RAMP.metal, { t: 0 }));
  }
  // Sonnensegel: Zellraster, einzelne Zellen dunkel oder gesprungen
  for (const s of [-1, 1]) {
    const px = x - s * 89,
      h = stBox(px, y, 12, 28, 5);
    if (!h) continue;
    const cx = Math.floor((px + 12) / 4),
      cy = Math.floor((y + 28) / 4),
      line = ((px + 12) % 4) < 0.6 || ((y + 28) % 4) < 0.6,
      frame = Math.abs(px) > 10.8 || Math.abs(y) > 26 || Math.abs(px) < 0.8;
    parts.push(frame ? Pt(h + 1.5, RAMP.steel) : Pt(h, RAMP.glass1, { t: (line ? -2 : hash(cx * 3 + s, cy) > 0.86 ? -1.6 : -0.6) + (hash(cx, cy + s) - 0.5) }));
  }
  // Tanks unter dem Träger
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const t = ell(x, y, s * (30 + k * 12), 8, 5, 7, 8);
    if (t) parts.push(Pt(t, k ? RAMP.rust : RAMP.steel2, { t: -0.6 + grime * 2 }));
  }
  // Andockbucht unten: Trichter mit dunkler Öffnung und Greifarmen
  const dock = stBox(x, y - 43, 17, 8, 24);
  if (dock) parts.push(Math.abs(x) < 9 && Math.abs(y - 45) < 3 ? { h: 3, c: '#030406' } : Pt(dock, TITLE_RAMP.gun, { t: 1.4 + grime * 2 }));
  if (y > 38 && y < 42 && Math.abs(x) < 15) parts.push(Pt(27, RAMP.hazard, { t: Math.floor((x + 60) / 3) % 2 ? -3.4 : -1 }));
  for (const s of [-1, 1]) {
    const arm = sprLimb(x, y, [[s * 13, 46], [s * 17, 53], [s * 9, 58]], 1.6, 4, 0.5);
    if (arm) parts.push(Pt(arm.h + 2, RAMP.steel));
  }
  return Un(...parts);
}
/** Ranken und Wucherungen über der Station (nur der Befall, liegt deckungsgleich über stStation). */
function stStationSickArt() {
  const C = [ST_STATION_W / 2, ST_STATION_H / 2],
    list = [];
  // Ranken steigen aus der Andockbucht am Turm hoch und laufen über Ring und Segel
  [[[0, 48], [-12, 26], [-6, 4], [-16, -14], [-6, -34], [2, -52]], [[4, 48], [16, 30], [8, 8], [18, -8], [8, -28], [12, -46]],
    [[-6, 46], [-34, 34], [-58, 18], [-70, -2], [-92, -14], [-98, -30]], [[8, 46], [38, 34], [62, 14], [72, 0], [90, 12], [100, 30]],
    [[-40, 32], [-50, 22], [-80, 20], [-94, 34]], [[44, 30], [58, -10], [44, -26], [22, -24]], [[-20, 38], [-40, 6], [-62, -12], [-40, -26], [-18, -22]], [[60, 14], [86, -12], [98, -28]]
  ].forEach((p, k) => list.push({ w: k < 2 ? 5 : k < 4 ? 4.4 : 3, p: titleCurve(p.map(([x, y]) => [x + C[0], y + C[1]])) }));
  const vines = titleVines(list);
  return mkSpr(ST_STATION_W, ST_STATION_H, (u, v) => {
    const x = (u + 1) * C[0],
      y = (v + 1) * C[1],
      vine = vines(x, y, 12),
      // Fleischklumpen dort, wo unter dem Bild Rumpf ist
      n = titleFbm(x * 0.07 + 5, y * 0.07 + 2, 4),
      base = n > 0.6 ? stStation(u, v) : null,
      lump = base ? Pt(base.h + 3 + (n - 0.6) * 40, vnoise(x * 0.5, y * 0.5) > 0.84 ? TITLE_RAMP.sick : TITLE_RAMP.gore, { t: -0.6 + (vnoise(x * 0.3, y * 0.3) - 0.5) * 2 }) : null;
    return Un(vine, lump);
  });
}

/** Durchmesser des Gasriesen in Spielpixeln. */
const ST_GIANT = 260;
/**
 * Gasriese des Kerberos-Systems: verwirbelte Wolkenbänder aus Rost und Sturm-Violett, großer Sturm unten rechts,
 * Licht von rechts oben, die linke Seite liegt in der Nacht (dort zucken in js/story.js Blitze).
 */
function stGiantArt() {
  const R0 = ST_GIANT / 2;
  return titlePix(ST_GIANT, ST_GIANT, (px, py) => {
    const u = (px - R0) / (R0 - 1),
      v = (py - R0) / (R0 - 1),
      r = Math.hypot(u, v);
    if (r > 1) return null;
    const nz = Math.sqrt(1 - r * r),
      day = clamp(u * 0.62 - v * 0.42 + nz * 0.5, -0.2, 1),
      bend = u / (0.5 + nz * 0.5), // Bänder wölben sich um die Kugel
      lat = v * 1.05 - (1 - nz) * v * 0.25 + u * 0.12;
    // Verwirbelung: Rauschen versetzt die Bänder, an ihren Grenzen am stärksten
    const w1 = titleFbm(bend * 3 + 4, lat * 9 + 1, 5) - 0.5,
      w2 = titleFbm(bend * 8 + 30, lat * 26 + w1 * 6, 4) - 0.5,
      dx = (u - 0.3) / 0.24,
      dy = (lat - 0.4) / 0.115,
      e = Math.hypot(dx, dy);
    let band = Math.sin(lat * 15 + w1 * 3.4 + w2 * 1.4);
    if (e < 1.5) {
      // Sturmauge: Spirale, die zum Rand in die Bänder übergeht
      const sp = Math.sin(Math.atan2(dy, dx) * 2 + e * 9 + w2 * 3);
      band = e < 1 ? sp : sp + (band - sp) * ((e - 1) / 0.5);
      if (e < 0.22) return { m: TITLE_RAMP.gore, v: 0.6 + day * 3.4 };
    }
    const lum = 0.1 + Math.max(0, day - 0.08) * 4.3 + w2 * 2.2 + band * 0.4;
    if (r > 0.985 && day > 0.3) return { m: RAMP.crust, v: lum + 1 };
    return { m: band > 0.25 ? RAMP.crust : band < -0.55 ? RAMP.storm : TITLE_RAMP.crust, v: Math.max(0, lum - (r > 0.93 ? (r - 0.93) * 14 : 0)) };
  });
}
/** Trümmerring des Gasriesen als flache Ellipse (half 0 = hintere, 1 = vordere Hälfte), mit Lücken und Planetenschatten. */
const ST_DISC = { w: 440, h: 110 };
function stDiscArt(half) {
  return titlePix(ST_DISC.w, ST_DISC.h / 2, (px, py, ix, iy) => {
    const x = (px - ST_DISC.w / 2) / (ST_DISC.w / 2),
      y = (half ? py : py - ST_DISC.h / 2) / (ST_DISC.h / 2),
      r = Math.hypot(x, y);
    if (r > 1 || r < 0.66) return null;
    const lanes = vnoise(r * 46, 3) * 0.7 + vnoise(r * 130, 8) * 0.4,
      gap = Math.abs(r - 0.84) < 0.012,
      grain = hash(ix, iy),
      dense = lanes * (gap ? 0.1 : 1) * Math.min(1, (r - 0.66) * 14, (1 - r) * 16);
    if (grain > dense + 0.12) return null;
    const night = x < -0.1 && !half ? 1.6 : 0; // Schatten des Planeten auf der Rückseite
    return { m: grain < 0.02 ? RAMP.bone : RAMP.steel2, v: 1 + dense * 3 + x * 1.1 - night };
  });
}

/** Größe des Frachters in Spielpixeln und Lage seiner Ladeluke (Spielpixel im Sprite), für das grüne Pulsieren. */
const ST_FREIGHTER_W = 300,
  ST_FREIGHTER_H = 96,
  ST_HATCH = { x: 128, y: 62, w: 44, h: 15 };
/** Höhen der drei Triebwerksglocken (Spielpixel im Sprite), für die Flammen in js/story.js. */
const ST_FREIGHTER_ENG = [38, 54, 70];

/**
 * Erzfrachter von der Seite, Bug nach rechts: langer, vernarbter Rumpf mit Plattenfugen und Rohrbündel, acht Container
 * in zwei Lagen, Kran, Brückenturm mit Antennen, drei Triebwerksglocken. Unten in der Mitte die Ladeluke (dunkle
 * Vertiefung, aus der in js/story.js das grüne Licht der Spore dringt), um sie herum beginnt schon der Befall.
 */
function stFreighterArt() {
  const HT = ST_HATCH,
    vines = titleVines([
      { w: 3.4, p: titleCurve([[132, 78], [118, 84], [104, 76], [94, 66], [98, 54]]) },
      { w: 3, p: titleCurve([[168, 78], [184, 84], [196, 74], [212, 72], [216, 60]]) },
      { w: 2.4, p: titleCurve([[150, 64], [152, 52], [142, 42], [146, 30]]) },
      { w: 2, p: titleCurve([[160, 78], [164, 90], [156, 96]]) }, { w: 2, p: titleCurve([[140, 78], [136, 88], [142, 95]]) }
    ]);
  return mkSpr(ST_FREIGHTER_W, ST_FREIGHTER_H, (u, v) => {
    const x = ((u + 1) / 2) * ST_FREIGHTER_W,
      y = ((v + 1) / 2) * ST_FREIGHTER_H,
      grime = titleFbm(x * 0.06, y * 0.12, 4) - 0.5,
      streak = titleFbm(x * 0.35 + 5, y * 0.03, 3) - 0.5, // Rostfahnen laufen nach unten
      parts = [vines(x, y, 20)];
    // Ladeluke mit Warnrand
    if (x > HT.x && x < HT.x + HT.w && y > HT.y && y < HT.y + HT.h) return parts[0] || { h: 1, c: Math.floor(x) % 6 == 0 ? '#0a1510' : '#050907' };
    if (x > HT.x - 3 && x < HT.x + HT.w + 3 && y > HT.y - 3 && y < HT.y + HT.h + 3) parts.push(Pt(18, RAMP.hazard, { t: Math.floor((x + y) / 4) % 2 ? -3.4 : -1.2 }));
    // Rumpf: hinten hoch, vorn zum Bug abgeschrägt
    const top = 44 + Math.max(0, x - 250) * 0.35,
      bot = 82 - Math.max(0, x - 236) * 0.42 - Math.max(0, 40 - x) * 0.25,
      hull = x > 16 && x < 292 ? titleBox(x, y, 16, top, 292, bot, 14, 7) : 0;
    if (hull) {
      const row = Math.floor((y - 44) / 9),
        seam = (y - 44) % 9 < 0.6 || Math.abs(((x + hash(row, 5) * 60) % (30 + hash(row, 8) * 22)) - 11) < 0.35,
        pipe = y > 50 && y < 55 && x > 40 && x < 240,
        rust = streak + grime * 0.6 > 0.1;
      parts.push(pipe ? Pt(hull + 2 + titleTube(((y - 50) % 2.5) - 1.25, 1.25, 2), RAMP.metal, { t: Math.abs((x % 30) - 15) < 1.4 ? 1 : -0.4 }) : Pt(hull - (seam ? 1 : 0), rust ? RAMP.rust : RAMP.metal, { t: (seam ? -1.3 : 0.2) + grime * 2.6 - (y > 68 ? 0.8 : 0) }));
      if (x > 246 && x < 270 && y > 58 && y < 62) parts.push(Pt(19, RAMP.hazard, { t: Math.floor((x + y) / 4) % 2 ? -3.4 : -1 }));
    }
    // Container: zwei Lagen, gerippt, mit Türen; einer fehlt, einer ist aufgeplatzt
    for (let k = 0; k < 10; k++) {
      const lay = k % 2,
        x0 = 38 + Math.floor(k / 2) * 38,
        y0 = lay ? 13 : 29,
        h = titleBox(x, y, x0, y0, x0 + 36, y0 + 15.5, 7, 1.4);
      if (k == 5 || !h) continue; // Lücke in der oberen Lage
      const m = [RAMP.rust, RAMP.steel2, RAMP.metal, RAMP.crust, RAMP.rust, RAMP.metal, RAMP.steel2, RAMP.rust, RAMP.metal, RAMP.crust][k],
        rib = (x - x0) % 3 < 1.1;
      if (k == 6 && Math.hypot((x - x0 - 20) / 9, (y - y0 - 8) / 5) < 0.8 + grime) parts.push({ h: 2, c: '#050605' });
      else parts.push(Pt(h + 4 - (rib ? 0.9 : 0), m, { t: (rib ? -1 : 0) - 0.5 + grime * 2.6 + streak }));
    }
    // Ladekran in der Lücke
    const crane = sprLimb(x, y, [[124, 46], [126, 14], [152, 5]], 1.5, 4, 0.7);
    if (crane) parts.push(Pt(crane.h + 6, RAMP.hazard, { t: -1.6 + (Math.sin(crane.t * 50) > 0 ? 0.8 : 0) }));
    if (Math.abs(x - 151) < 0.35 && y > 5 && y < 26) parts.push(Pt(3, RAMP.metal));
    // Brückenturm am Bug: drei Decks, Fensterband, Antennen
    for (const [x0, y0, x1, y1, h] of [[232, 26, 276, 48, 16], [238, 14, 270, 28, 18], [246, 7, 264, 16, 20]]) {
      const b = titleBox(x, y, x0, y0, x1, y1, h, 3);
      if (!b) continue;
      if (y0 == 14 && y > 18 && y < 21.5 && x > 244) return { h: 18, c: Math.floor(x) % 5 == 0 ? '#1d2430' : x > 258 ? '#ffd98a' : '#9cf0ff' };
      const port = y0 == 26 && y > 34 && y < 37 && x % 5 > 3;
      if (port) return { h: 14, c: hash(Math.floor(x / 5), 3) > 0.4 ? '#ffc24a' : '#0a0d13' };
      parts.push(Pt(b, RAMP.steel, { t: -0.6 + grime * 2.4 - (Math.abs((y - y0) % 7) < 0.6 ? 1 : 0) }));
    }
    for (const [ax, a0] of [[250, 0], [255, 3], [260, 1]]) if (Math.abs(x - ax) < 0.4 && y > a0 && y < 9) parts.push(Pt(3, RAMP.steel));
    // Triebwerksblock mit Glocken
    const block = titleBox(x, y, 14, 32, 44, 78, 17, 4);
    if (block) parts.push(Pt(block, TITLE_RAMP.gun, { t: 1 + grime * 2 - (x % 6 < 1 ? 1.4 : 0) }));
    for (const ey of ST_FREIGHTER_ENG) {
      const flare = 7 + (16 - x) * 0.16,
        b = x > 1 && x < 17 ? titleTube(y - ey, flare, 9) : 0;
      if (b) parts.push(Pt(b + 4, x < 4 ? RAMP.fire : RAMP.metal, { t: x < 4 ? -1.6 : -0.4 - (Math.floor(x) % 4 == 0 ? 1 : 0) }));
    }
    return Un(...parts);
  });
}

/** Tor des Hangars (Spielpixel): durch die Öffnung sieht man in js/story.js das All. */
const ST_GATE = { x0: 152, y0: 52, x1: 328, y1: 164 };
/** Landeplätze der beiden Schiffe (Mitte), Wolf links, Rabe rechts. */
const ST_PADS = [[176, 176], [304, 176]];
/** Hangar der Grenzwache: Fluchtperspektive auf das offene Tor, Spanten, Laufstege, Kisten, Schläuche, Bodenmarken. */
function stHangarArt() {
  const Q = ST_GATE,
    cx = 240,
    cy = 112, // Fluchtpunkt
    hoses = [[[176, 214], [150, 226], [120, 214], [92, 222], [60, 206]], [[304, 214], [332, 228], [360, 216], [392, 224], [424, 204]]].map(p => titleCurve(p)),
    chains = [[96, 24, 78], [384, 24, 66]];
  return mkSpr(480, 320, (u, v) => {
    const x = (u + 1) * 240,
      y = (v + 1) * 160,
      cut = 14;
    // Tor mit abgeschrägten oberen Ecken bleibt offen
    const inGate = x > Q.x0 && x < Q.x1 && y > Q.y0 && y < Q.y1 && x - Q.x0 + y - Q.y0 > cut && Q.x1 - x + y - Q.y0 > cut;
    if (inGate) return null;
    const mx = Math.abs(x - cx),
      n = titleFbm(x * 0.05, y * 0.08, 4) - 0.5,
      parts = [],
      // Tiefe: 1 am Tor, größer zum Betrachter. Je Fläche aus dem Abstand zum Fluchtpunkt
      wall = mx / ((Q.x1 - Q.x0) / 2 + 18),
      floor = (y - cy) / (Q.y1 - cy + 4),
      roof = (cy - y) / (cy - Q.y0 + 10),
      z = Math.max(wall, floor, roof, 1);
    const near = clamp((z - 1) / 1.6, 0, 1),
      dim = 0.4 - near * 1.8; // vorn wird es dunkler
    if (z <= 1) {
      // Torwand mit Rahmen und Warnstreifen
      const d = Math.max(Q.x0 - x, x - Q.x1, Q.y0 - y, (cut - (x - Q.x0 + y - Q.y0)) * 0.7, (cut - (Q.x1 - x + y - Q.y0)) * 0.7),
        haz = d > 4 && d < 8;
      parts.push(Pt(d < 3 ? 8 : 5, haz ? RAMP.hazard : TITLE_RAMP.gun, { t: haz ? (Math.floor((x + y) / 6) % 2 ? -3.4 : -1.2) : 1 + n * 2 }));
    } else if (z == floor) {
      // Boden: Platten in Fluchtperspektive, Leitlinien, zwei runde Landefelder
      const gx = (x - cx) / floor / 22,
        gz = 7 / floor,
        joint = Math.abs((((gx % 1) + 1) % 1) - 0.5) > 0.47 || Math.abs((gz * 1.5) % 1) < 0.07,
        guide = Math.abs(Math.abs((x - cx) / floor) - 9) < 1;
      let pad = null;
      ST_PADS.forEach(([px, py]) => {
        const r = Math.hypot((x - px) / 46, (y - py - 24) / 15);
        if (r < 1) pad = r > 0.9 ? Pt(4, RAMP.hazard, { t: Math.floor(Math.atan2(y - py - 24, (x - px) / 3) * 8) % 2 ? -3 : -0.8 }) : r > 0.82 ? Pt(2, TITLE_RAMP.gun, { t: -1.4 }) : Pt(3.2, TITLE_RAMP.gun, { t: 0.7 + n * 3 - (joint ? 1 : 0) });
      });
      parts.push(pad || Pt(joint ? 2 : 3, guide ? RAMP.hazard : TITLE_RAMP.gun, { t: guide ? -1.8 : (joint ? -1.4 : 0.2) + dim + n * 2.6 }));
    } else {
      // Seitenwände und Decke: Spanten laufen auf das Tor zu
      const s = 8 / z,
        rib = Math.abs(((s * 1.6) % 1) - 0.5),
        long = z == wall ? (y - cy) / wall : (x - cx) / roof, // Lage quer zur Tiefe
        beam = Math.abs(((long + 200) % 24) - 12) < 1.2;
      parts.push(Pt(rib > 0.36 ? 7 : beam ? 5 : 3, TITLE_RAMP.gun, { t: (rib > 0.36 ? 0.9 : beam ? 0.3 : -0.4) + dim + n * 2.4 }));
      // Laufsteg mit Geländer an den Wänden
      if (z == wall && long > 2 && long < 5) parts.push(Pt(9, RAMP.steel2, { t: -0.6 + dim }));
      if (z == wall && (Math.abs(long + 5) < 0.5 || (long > -5 && long < 2 && Math.abs(((s * 14) % 1) - 0.5) > 0.42))) parts.push(Pt(8, RAMP.steel, { t: dim }));
    }
    // Kistenstapel links und Tankwagen rechts im Vordergrund
    for (const [x0, y0, w, h, m] of [[22, 190, 40, 28, RAMP.steel2], [30, 166, 28, 24, RAMP.rust], [64, 200, 26, 20, RAMP.metal], [398, 186, 58, 26, RAMP.metal]]) {
      const b = titleBox(x, y, x0, y0, x0 + w, y0 + h, 12, 2.5);
      if (!b) continue;
      const brace = Math.abs((x - x0) / w - (y - y0) / h) < 0.05 || Math.abs((x - x0) / w + (y - y0) / h - 1) < 0.05;
      parts.push(Pt(10 + b + (brace ? 1.6 : 0), m, { t: -1 + n * 2.4 + (brace ? 0.6 : 0) }));
      if (x0 == 398 && x > 408 && x < 446 && y > 194 && y < 202) parts.push(Pt(24, RAMP.hazard, { t: Math.floor((x + y) / 5) % 2 ? -3.4 : -1.2 }));
    }
    for (const wx of [410, 444]) {
      const w = ell(x, y, wx, 213, 7, 7, 8);
      if (w) parts.push(Pt(24 + w, TITLE_RAMP.gun, { t: Math.hypot(x - wx, y - 213) < 2.4 ? 1.6 : -0.6 }));
    }
    for (const h of hoses) {
      const l = sprLimb(x, y, h, 1.8, 4, 1);
      if (l) parts.push(Pt(8 + l.h, TITLE_RAMP.gun, { t: Math.sin(l.t * 130) > 0.5 ? 1 : -0.4 }));
    }
    // Ketten mit Haken von der Decke
    for (const [hx, y0, y1] of chains) {
      if (y > y0 && y < y1 && Math.abs(x - hx) < 1.5) parts.push(Pt(12, RAMP.steel, { t: Math.floor(y / 2) % 2 ? -1.4 : 0 }));
      const hook = sprLimb(x, y, titleCurve([[hx, y1], [hx + 5, y1 + 6], [hx, y1 + 11], [hx - 5, y1 + 7]]), 1.7, 4, 0.5);
      if (hook) parts.push(Pt(12 + hook.h, RAMP.steel));
    }
    return Un(...parts);
  }, null);
}

Object.assign(VISTA_MAKE, {
  stStation: () => mkSpr(ST_STATION_W, ST_STATION_H, stStation),
  stStationSick: stStationSickArt,
  stGiant: stGiantArt,
  stDisc0: () => stDiscArt(0),
  stDisc1: () => stDiscArt(1),
  stFreighter: stFreighterArt,
  stHangar: stHangarArt
});
