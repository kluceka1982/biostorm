/* Biostorm · Bewegtes Titelbild (seit v0.6.50): Blick aus einem überwucherten Leitstand auf den befallenen Planeten.
   Der Planet ist aufgerissen, darunter liegt ein riesiges Auge. Es folgt der Maus, sonst der gewählten Menüzeile,
   schweift ab und zu umher und blinzelt. Trümmer der Kruste kreisen um ihn, Schwarmpunkte lösen sich aus dem Riss,
   im Nebel wetterleuchtet es. Davor stehen Wolf und Rabe in ihren Schiffen aus dem Hangar.
   Das Menü liegt auf dem Bildschirm der Konsole links (Maße TITLE_WALL in js/titleart.js), die Pilotenakte auf
   einem eigenen Monitor vor dem Fenster. Zeichnet nur auf der Welt-Ebene (gx*), Text kommt in drawTitle (js/ui.js).
   Globale Namen mit titleScene / TSC. */

/** Mitte des Planeten in Spielpixeln. */
const TSC_PLANET = { x: 360, y: 119 };
/** Zustand des Titelbilds: Beginn, letztes Bild, Blickrichtung (−1 … 1), Zeit der letzten Mausbewegung, letzter Mausort. */
const TSC = { t0: 0, last: -9, lx: 0, ly: 0, mouseAt: -99, mx: 0, my: 0 };
/** Trümmer der Kruste: feste Bahn je Brocken (Radius, Höhe der Ellipse, Tempo, Versatz, Größe 0 … 4). */
const TSC_SHARDS = Array.from({ length: 22 }, (_, j) => ({
  a: hash(j, 1) * TAU,
  r: 112 + hash(j, 2) * 26,
  k: 0.42 + hash(j, 3) * 0.1,
  v: 0.025 + hash(j, 4) * 0.025,
  s: j < 2 ? j : 2 + Math.floor(hash(j, 5) * 3)
}));

/** Bild einer Titelgrafik (kurz für vistaArt(key).img). */
const titleImg = key => vistaArt(key).img;

/** Wetterleuchten 0 … 1 zur Zeit t: etwa alle 7 s ein kurzer, zuckender Doppelblitz. */
function titleStorm(t) {
  const n = Math.floor(t / 7),
    at = t - n * 7 - 1 - hash(n, 77) * 4;
  return at < 0 || at > 0.6 ? 0 : (1 - at / 0.6) * (at % 0.18 < 0.09 ? 1 : 0.35);
}

/** Blickrichtung des Auges weich nachführen: Maus (falls gerade bewegt), sonst Menü, dazwischen Umherschweifen. */
function titleLook(t) {
  if (MOUSE.x >= 0 && (Math.abs(MOUSE.x - TSC.mx) > 2 || Math.abs(MOUSE.y - TSC.my) > 2)) {
    TSC.mouseAt = t;
    TSC.mx = MOUSE.x;
    TSC.my = MOUSE.y;
  }
  let gx = -0.85, // Menü liegt links; die gewählte Zeile hebt oder senkt den Blick
    gy = clamp((MENU.cur - 3) * 0.16, -0.7, 0.7);
  if (t - TSC.mouseAt < 4) {
    gx = clamp((TSC.mx / 2 - TSC_PLANET.x) / 130, -1, 1);
    gy = clamp((TSC.my / 2 - TSC_PLANET.y) / 100, -1, 1);
  } else if (t % 11 > 6.5) {
    // Umherschweifen: alle 0,9 s ein neues Ziel
    const n = Math.floor(t / 0.9);
    gx = hash(n, 5) * 1.8 - 0.9;
    gy = hash(n, 6) * 1.4 - 0.7;
  }
  TSC.lx += (gx - TSC.lx) * 0.13;
  TSC.ly += (gy - TSC.ly) * 0.13;
}

/** Öffnung der Lider 0 … 1: beim ersten Erscheinen langsam auf, danach Blinzeln und leichtes Zusammenkneifen. */
function titleLids(age, t) {
  const wake = terSmooth(clamp((age - 0.5) / 1.6, 0, 1)),
    b = (t % 6.3) / 0.34,
    blink = age > 4 && b < 1 ? 1 - Math.sin(b * Math.PI) : 1;
  return wake * blink * (0.9 + 0.06 * Math.sin(t * 0.8));
}

/**
 * Planet mit Auge um (cx, cy): Augapfel, Iris, Lider, darüber die Kruste. open = Öffnung der Lider (0 … 1),
 * lx/ly = Blickrichtung (−1 … 1). Auch vom Start-Bild des Vorspanns benutzt (js/story.js), a = Deckkraft der Lichter.
 */
function drawTitlePlanet(cx, cy, open, lx, ly, t, a = 1) {
  const P = TITLE_PLANET,
    c = P.size / 2,
    nx = -Math.sin(P.tilt), // Richtung quer zum Riss
    ny = Math.cos(P.tilt),
    ix = cx + lx * 34 * ny + ly * 7 * nx, // Iris gleitet vor allem längs des Risses (Richtung ny, -nx)
    iy = cy - lx * 34 * nx + ly * 7 * ny,
    lid = open * (P.sh + 2),
    beat = 0.5 + 0.5 * Math.sin(t * 2.1);
  gxCircle(cx, cy, P.sw, '#0a0205'); // Grund, falls zwischen Auge und Kruste etwas offen bleibt
  gxImg(titleImg('titleBall'), snap(cx - 84), snap(cy - 52));
  gxImg(titleImg('titleIris'), snap(ix - 29), snap(iy - 29));
  gxGlow(ix, iy, 34, '#ff7a24', (0.3 + 0.15 * beat) * open * a);
  gxImg(titleImg('titleLid0'), snap(cx - 85 - nx * lid), snap(cy - 50 - ny * lid));
  gxImg(titleImg('titleLid1'), snap(cx - 85 + nx * lid), snap(cy - 50 + ny * lid));
  gxImg(titleImg('titlePlanet'), snap(cx - c), snap(cy - c));
  // Schein: Lichtsichel rechts oben, Glut aus dem Riss, giftiger Dunst unten
  gxGlow(cx + 66, cy - 66, 70, '#ff9a6a', 0.16 * a);
  gxGlow(cx, cy, 120, '#c4301c', (0.1 + 0.06 * beat) * a);
  gxGlow(cx + 30, cy + 80, 60, '#9cff6a', 0.07 * a);
}

/** Trümmerring zeichnen: front = vordere (true) oder hintere Hälfte der Bahnen. */
function drawTitleShards(t, front) {
  for (const s of TSC_SHARDS) {
    const a = s.a + t * s.v,
      dx = Math.cos(a) * s.r,
      dy = Math.sin(a) * s.r * s.k;
    if (dy > 0 != front) continue;
    const [x, y] = rot(dx, dy, 0.42), // Bahn schräg gestellt
      art = vistaArt('titleShard' + s.s);
    gxImg(art.img, snap(TSC_PLANET.x + x - art.w / 2), snap(TSC_PLANET.y + y - art.h / 2), { tint: front ? '#d8c8c8' : '#6a5a66' });
  }
}

/** Ein Schiff groß vor dem Fenster: Bild aus titleShip, Lackierung, flackernde Düsen. */
function drawTitleShip(i, x, y, k, t, a = 1) {
  const s = titleShip(i, k),
    paint = shipPaint(i),
    acc = paint.acc || (i ? '#ffb02e' : '#38e8ff'),
    eng = shipEngines(i);
  for (const ex of eng.xs) {
    const fx = snap(x + (ex + 0.5) * k),
      fy = snap(y + (eng.y - 1) * k),
      len = (5 + Math.sin(t * 31 + ex) * 1 + Math.sin(t * 47 + i) * 1) * k;
    // Flamme aus drei Pixelsäulen: außen Pilotenfarbe, innen weiß
    gxGradRect('v', fx - 1.5 * (k / 2), fy, 3 * (k / 2), len, [[0, acc], [1, acc + '00']], a, true);
    gxGradRect('v', fx - 0.5 * (k / 2), fy, k / 2, len * 0.6, [[0, '#ffffff'], [1, '#ffffff00']], a, true);
    gxGlow(fx, fy + 3, 9 * k * 0.8, acc, 0.55 * a);
  }
  gxImg(s.img, snap(x - s.w / 2), snap(y - s.h / 2), { tint: paint.tint, a });
}

/** Lampen des Leitstands, Schein auf den Ranken und Funken aus dem gerissenen Kabel. */
function drawTitleLamps(t) {
  for (const [x, y, c, ph] of TITLE_WALL.lamps) {
    const on = c == '#ff3b30' ? (t + ph) % 1.6 < 0.8 : (t * 0.7 + ph) % 3 > 0.12;
    gxRect(x - 1.5, y - 1.5, 3, 3, on ? c : shade(c, -0.75));
    if (!on) continue;
    gxRect(x - 1, y - 1, 1, 1, '#ffffff', 0.8);
    gxGlow(x, y, 11, c, 0.5);
  }
  // Kurzschluss am Kabelende: alle paar Sekunden ein Funkenregen
  const n = Math.floor(t / 3.7),
    p = (t - n * 3.7) / 0.8;
  if (p < 1 && hash(n, 8) > 0.35) {
    gxGlow(236, 84, 18, '#9cf0ff', (1 - p) * (0.4 + 0.5 * hash(Math.floor(t * 30), 2)));
    for (let j = 0; j < 9; j++) {
      const vx = (hash(n * 9 + j, 3) - 0.4) * 34,
        vy = -10 - hash(n * 9 + j, 4) * 16;
      gxRect(snap(236 + vx * p), snap(84 + vy * p + 60 * p * p), 1, 1, j % 3 ? '#9cf0ff' : '#ffffff', 1 - p, true);
    }
  }
}

/** Ganze Titelszene. file = Monitor der Pilotenakte zeigen (nur im Hauptmenü selbst). */
function drawTitleScene(file) {
  const t = tt;
  if (t - TSC.last > 0.5 || t < TSC.last) TSC.t0 = t; // Titel gerade betreten: Auge geht wieder langsam auf
  TSC.last = t;
  const age = t - TSC.t0,
    storm = titleStorm(t),
    by = Math.sin(t * 0.35) * 2,
    { x: cx, y: cy } = TSC_PLANET;
  titleLook(t);

  // Weltraum: Nebel, im Blitz heller, dazu funkelnde Sterne
  gxRect(0, 0, LW, LH, '#020206');
  gxImg(titleImg('titleSky'), 0, 0);
  if (storm > 0) {
    gxImg(titleImg('titleSky'), 0, 0, { a: storm, add: true });
    gxGlow(430, 40, 110, '#b48cff', storm * 0.5);
  }
  for (let j = 0; j < 26; j++) {
    const tw = Math.sin(t * (1 + hash(j, 9)) + j * 2);
    if (tw > 0.2) gxRect(snap(236 + hash(j, 1) * 236), snap(8 + hash(j, 2) * 290), 0.5, 0.5, '#e8f1ff', tw);
  }

  drawTitleShards(t, false);
  drawTitlePlanet(cx, cy + by, titleLids(age, t), TSC.lx, TSC.ly, t);
  // Schwarm: dunkle Punkte quellen aus dem Riss und kreisen davon
  for (let j = 0; j < 34; j++) {
    const p = (t * (0.05 + hash(j, 21) * 0.05) + hash(j, 22)) % 1,
      a = hash(j, 23) * TAU + p * 2.4,
      r = 20 + p * 130;
    gxRect(snap(cx + Math.cos(a) * r), snap(cy + by + Math.sin(a) * r * 0.62), 1, 1, j % 4 ? '#140609' : '#c6ff5e', Math.min(1, p * 5, (1 - p) * 4));
  }
  drawTitleShards(t, true);

  // Wolf und Rabe im Anflug, leicht schaukelnd
  drawTitleShip(1, 296 + Math.sin(t * 0.5 + 2) * 3, 194 + Math.sin(t * 0.9 + 1) * 3, 1.5, t);
  drawTitleShip(0, 264 + Math.sin(t * 0.6) * 4, 226 + Math.sin(t * 0.8) * 3, 2, t);

  // Leitstand davor, im Blitz kurz aufgehellt; schwache Spiegelung im Fensterglas
  for (let j = 0; j < 3; j++) gxLine(300 + j * 9, 10, 236, 120 + j * 16, j == 1 ? 4 : 1.5, '#cfe6ff', 0.035, true);
  const wall = titleImg('titleWall');
  gxImg(wall, 0, 0);
  if (storm > 0) gxImg(wall, 0, 0, { a: storm * 0.35, add: true });
  gxGlow(120, 190, 130, '#9cff6a', 0.035); // Schein des Bildschirms
  // Schmales Lichtband wandert über den Bildschirm
  const S = TITLE_WALL.screen;
  gxRect(S.x0 + 3, S.y0 + 4 + ((t * 26) % (S.y1 - S.y0 - 12)), S.x1 - S.x0 - 6, 3, '#c6ff5e', 0.03, true);
  drawTitleLamps(t);
  if (file) {
    const F = TITLE_WALL.file,
      up = (1 - terSmooth(clamp(age / 0.5, 0, 1))) * 100; // fährt beim Erscheinen von unten hoch
    gxImg(titleImg('titleFile'), F.x, F.y + up);
  }
}
