/* Biostorm · Mode-7-artige Effekte im SNES-Stil: gekippter Boden, rollende Kamera,
   Boss-Auftritt aus der Tiefe und Sektorwechsel als Sturzflug.

   Alles hier ist rein visuell. Die Werte leiten sich nur aus Zustand, Scrollposition (SC),
   Boss-Zeit und Phasen-Timern ab, die der Gast ohnehin per Snapshot bekommt. Online bleibt
   das Spiel dadurch synchron, ohne dass zusätzliche Daten übertragen werden.

   Technik: ein Shader (js/gfx.js, gxMode7) rechnet für jedes Pixel aus, welcher Punkt der
   gekachelten Bodenebene dort zu sehen ist. Weiter oben liegende Zeilen sind weiter weg,
   also breiter und kleiner. */

/** Grundneigung des Bodens (0 = flach von oben, 0.85 = fast bis zum Horizont), von Phil gewählt. */
const M7_TILT = 0.45;
/** Wie stark die Kamera mitrollt, wenn die Schiffe zur Seite fliegen (0 = gar nicht). */
const M7_ROLL = 0.4;
/**
 * Mitschwingende Kamera (Polier-Konzept G6). Bewegt nur Boden und große Kulissen, nie Schiffe, Wände, Gegner oder
 * Kugeln: Das Zielen und Ausweichen bleibt genau gleich. Alle Werte gelten für Stufe 1 und wachsen mit M7_SWAY_LEVEL.
 * side   seitlicher Versatz des Bodens (Spielpixel), wenn die Schiffe ganz am Rand fliegen
 * bank   Schräglage (Bogenmaß) bei vollem seitlichem Tempo, bankV = dieses Tempo (logische Pixel je Sekunde)
 * speed  zusätzliche Neigung bei Scroll-Tempo PACE.windFull: Der Horizont rückt näher, der Boden streckt sich
 * look   zusätzliche Neigung, wenn die Schiffe ganz oben im Bild fliegen (Blick nach vorn)
 * ease   Angleichung je Sekunde (klein = träge und weich)
 */
const M7_SWAY = { side: 32, bank: 0.06, bankV: 330, speed: 0.09, look: 0.03, ease: 3.2 };
/** Namen der Stufen für die Option "Kamera". Stufe 0 = ruhige Kamera wie bis v0.6.49. */
const M7_SWAY_STEPS = ['Aus', 'Sanft', 'Deutlich'];
/** Schlüssel im localStorage für die Option "Kamera". */
const M7_SWAY_KEY = 'biostorm-camera';
/** Gewählte Stufe. Standard "Sanft", außer das Betriebssystem verlangt weniger Bewegung. */
let M7_SWAY_LEVEL = (() => {
  try {
    const v = localStorage.getItem(M7_SWAY_KEY);
    if (v !== null) return clamp(Math.round(+v) || 0, 0, M7_SWAY_STEPS.length - 1);
  } catch (e) {}
  return m7ReducedMotion() ? 0 : 1;
})();
/** Anzeige der Option im Menü. */
const m7SwayName = () => M7_SWAY_STEPS[M7_SWAY_LEVEL];
/** Option "Kamera" umstellen (dir -1/+1 stuft ab und auf, 0 schaltet reihum weiter) und speichern. */
function stepM7Sway(dir) {
  const n = M7_SWAY_STEPS.length;
  M7_SWAY_LEVEL = dir ? clamp(M7_SWAY_LEVEL + dir, 0, n - 1) : (M7_SWAY_LEVEL + 1) % n;
  try {
    localStorage.setItem(M7_SWAY_KEY, String(M7_SWAY_LEVEL));
  } catch (e) {}
  sfx('select');
}

/** Dauer des Sturzflugs am Ende eines Sektors und des Auftauchens im neuen Sektor (Sekunden). */
const M7_DIVE_T = 1.6;
const M7_EMERGE_T = 1.8;
/** Dauer des Boss-Auftritts aus der Tiefe (Sekunden Boss-Zeit). */
const M7_BOSS_T = 2.6;

/** Scroll-Tempo der mittleren Bodenebene gegenüber den Wänden. */
const M7_MID = 0.5;

/** Laufender Zustand der Effekte, nur lokal (wird nicht übers Netz geschickt). */
const M7 = {
  roll: 0, // geglättete Rolldrehung der Kamera
  side: 0, // geglätteter seitlicher Versatz der Kamera (Spielpixel)
  bank: 0, // geglättete Schräglage in Kurven
  pitch: 0, // geglättete zusätzliche Neigung durch Tempo und Blick nach vorn
  px: null, // mittlere x-Lage der Schiffe im letzten Bild (für ihr seitliches Tempo)
  extra: 0, // zusätzlicher Flugweg beim Sturzflug (Bodenpixel)
  flash: 0, // weißer Blitz beim Eintauchen, klingt von selbst ab
  lastT: 0, // letzte Zeit von tt, um die Bildzeit zu messen
  cam: { tilt: M7_TILT, rot: 0, zoom: 1 } // Kamera des aktuellen Bilds
};

/** Weiches Abbremsen (schnell starten, sanft ankommen), t von 0 bis 1. */
const m7Ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

/**
 * Zeichnet eine Ebene als perspektivischen Boden in die Welt. Die eigentliche Rechnung
 * (Horizont, Abstand je Bildzeile, Drehung, Zoom) macht ein Shader auf der Grafikkarte, siehe gxMode7 in js/gfx.js.
 * img Ebenenbild (wird in beide Richtungen gekachelt), off Scrollversatz in Bodenpixeln,
 * tilt Neigung, rot Drehung um die Kamera (Bogenmaß), zoom Maßstab, alpha Deckkraft,
 * side seitlicher Versatz der Kamera in Bodenpixeln.
 */
function m7Plane(img, off, tilt, rot, zoom, alpha, side = 0) {
  gxMode7(img, off, tilt, rot, zoom, alpha, side);
}

/**
 * Mitschwingende Kamera: gleicht Versatz, Schräglage und Neigung weich an die Schiffe und das Tempo an.
 * live = lebende Piloten. Leitet sich nur aus Lage und Scroll-Tempo ab, online braucht es keine Übertragung.
 * Nur in Wellen und Bosskampf; Bonus-Etappen haben eigene Kameras.
 */
function m7Sway(live, dt) {
  const k = M7_SWAY_LEVEL,
    on = k > 0 && live.length > 0 && (G.phase == 'waves' || G.phase == 'warn' || G.phase == 'boss');
  let side = 0,
    bank = 0,
    pitch = 0;
  if (on) {
    const mean = f => live.reduce((s, p) => s + p[f], 0) / live.length,
      x = mean('x'),
      // Seitliches Tempo aus der Lage; ein Sprung (Wiedereinstieg, Pilot fällt aus) zählt nicht als Schwenk
      vx = M7.px === null || dt <= 0 ? 0 : (x - M7.px) / dt,
      wind = clamp((G.sv - PACE.waves) / (PACE.windFull - PACE.waves), -0.4, 1);
    M7.px = x;
    side = ((x - W / 2) / (W / 2)) * M7_SWAY.side * k;
    bank = Math.abs(vx) > 1500 ? 0 : -clamp(vx / M7_SWAY.bankV, -1, 1) * M7_SWAY.bank * k;
    pitch = (wind * M7_SWAY.speed + clamp(1 - mean('y') / (H * 0.75), 0, 1) * M7_SWAY.look) * k;
  } else M7.px = null;
  const e = Math.min(1, dt * M7_SWAY.ease);
  M7.side += (side - M7.side) * e;
  M7.bank += (bank - M7.bank) * e;
  M7.pitch += (pitch - M7.pitch) * e * 0.6; // Neigung träger, sonst pumpt der Boden
}

/**
 * Berechnet die Kamera für dieses Bild: Neigung, Drehung, Zoom, zusätzlicher Flugweg
 * und den Blitz beim Sturzflug. Muss einmal pro Bild vor dem Boden laufen.
 */
function m7UpdateCamera() {
  // Bildzeit aus der globalen Uhr tt, begrenzt gegen Sprünge (z. B. nach Tab-Wechsel)
  const dt = clamp(tt - M7.lastT, 0, 0.05);
  M7.lastT = tt;
  const reduce = m7ReducedMotion();

  let tilt = M7_TILT,
    rot = 0,
    zoom = 1,
    boost = 0; // zusätzliche Fluggeschwindigkeit in Bodenpixeln pro Sekunde

  // Kamera rollt leicht in Richtung der Schiffe (Mittelwert aller lebenden Spieler)
  let rollTarget = 0,
    live = [];
  if (state == 'play' && G && G.players) {
    live = G.players.filter(p => alive(p));
    if (live.length) {
      const avgX = live.reduce((s, p) => s + p.x, 0) / live.length;
      rollTarget = (-(avgX - W / 2) / W) * 0.25 * M7_ROLL;
    }
  }
  M7.roll += (rollTarget - M7.roll) * Math.min(1, dt * 3);
  m7Sway(live, dt);
  rot = (reduce ? 0 : M7.roll) + M7.bank; // die Schräglage regelt die Option "Kamera"
  tilt += M7.pitch;

  if (state == 'play' && G && !reduce) {
    // Sturzflug am Ende des Sektors: Boden kippt steil, Tempo steigt, Kamera schraubt sich hinein
    if (G.phase == 'clear' && G.clearT < M7_DIVE_T) {
      const a = 1 - G.clearT / M7_DIVE_T;
      tilt = M7_TILT + (0.85 - M7_TILT) * m7Ease(a);
      boost = 900 * a * a;
      rot += a * a * 2.2;
      zoom = 1 + a * 1.5;
      // Kurz vor dem Ende blitzt es weiß auf (der Blitz trägt in den Händler hinein)
      M7.flash = Math.max(M7.flash, (a - 0.85) / 0.15);
    }
    // Bonus-Etappe: eigene Neigung je Minispiel und schneller Flug (js/bonus.js)
    const bonus = G.phase == 'bonus' && G.bo ? BONUS_GAMES[G.bo.id] : null;
    if (bonus) {
      tilt = bonus.tilt;
      boost = 160;
      // Eigene Kamerabewegung des Minispiels (z. B. drehender Grabschacht), nicht bei reduzierter Bewegung
      const cam = bonus.cam && !reduce ? bonus.cam(G.bo) : null;
      if (cam) {
        rot += cam.rot || 0;
        zoom *= cam.zoom || 1;
        boost += cam.boost || 0; // eigenes Zusatztempo (z. B. Korridorflug der Schleusenflucht, ab v0.6.29)
        tilt += cam.tilt || 0; // zusätzliche Neigung (z. B. atmender Boden im Sporenregen, ab v0.6.35)
      }
    }
    // Auftauchen im neuen Sektor oder in der Bonus-Etappe: steil und schnell, dann flacht alles ab
    const since = bonus ? G.bo.t : G.phase == 'waves' ? G.t : 1e9;
    if (since < M7_EMERGE_T) {
      const b = m7Ease(since / M7_EMERGE_T),
        flat = bonus ? bonus.tilt : M7_TILT;
      tilt = 0.85 + (flat - 0.85) * b;
      boost = 600 * (1 - b);
      rot -= (1 - b) * 1.2;
      zoom = 1 + (1 - b) * 1.2;
    }
  }
  M7.extra += boost * dt;
  M7.flash = Math.max(0, M7.flash - dt * 2.5);
  M7.cam = { tilt, rot, zoom, side: M7.side };
}

/** true, wenn das System reduzierte Bewegung wünscht (dann kein Rollen und kein Sturzflug). */
function m7ReducedMotion() {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    return false;
  }
}

/**
 * Zeichnet eine Hintergrundebene ('far' oder 'mid') als gekippten Boden mit der Kamera dieses Bilds.
 * speed ist der Parallaxe-Faktor wie bisher (ferne Ebene langsamer als die mittlere).
 */
function m7Layer(name, speed) {
  const cam = M7.cam;
  const off = (SC / 2 + M7.extra) * speed;
  // Die mittlere Ebene liegt näher an der Kamera und kippt daher etwas weniger
  const tilt = name == 'mid' ? cam.tilt * 0.85 : cam.tilt;
  // Seitlich wie beim Scrollen: die nahe Ebene verschiebt sich stärker als die ferne, das gibt Tiefe
  const side = (cam.side || 0) * (name == 'mid' ? 1 : 0.45);
  m7Plane(layer(PAL.th, name), off, tilt, cam.rot, cam.zoom, 1, side);
}

/**
 * Einzelnes Bild, das fest auf dem Boden der mittleren Ebene liegt (z. B. der Brustkorb des Brutnests, js/vista.js):
 * gleiche Kamera, gleiche Perspektive, also wächst es mit dem Boden zusammen. top = Oberkante in Bodenpixeln relativ
 * zur unteren Bildkante (negativ = weiter weg), die Bildmitte liegt um x neben der Mitte der Strecke.
 */
function m7Decal(img, top, a = 1, x = 0) {
  const cam = M7.cam;
  gxMode7(img, top, cam.tilt * 0.85, cam.rot, cam.zoom, a, (cam.side || 0) - x, true);
}
/**
 * Wo ein Punkt der mittleren Bodenebene im Bild erscheint (Umkehrung der Rechnung im Shader GX_M7_FRAG).
 * x ab der Mitte der Strecke, y ab der unteren Bildkante (negativ = weiter weg), beides in Bodenpixeln.
 * Liefert { x, y, sx, sy }: Lage in Spielpixeln und Maßstab in Breite und Höhe.
 */
function m7Point(x, y) {
  const cam = M7.cam,
    horizonY = gxHorizon(cam.tilt * 0.85),
    z0 = LH - horizonY,
    c = Math.cos(cam.rot),
    sn = Math.sin(cam.rot),
    lx0 = x - (cam.side || 0),
    gx = (c * lx0 - sn * y) * cam.zoom,
    gy = (sn * lx0 + c * y) * cam.zoom,
    s = Math.max(0.05, (z0 - gy) / z0); // Entfernung: 1 an der unteren Bildkante, größer = weiter weg
  return { x: LW / 2 + gx / s, y: horizonY + z0 / s, sx: cam.zoom / s, sy: cam.zoom / (s * s) };
}
/**
 * Weg des Bodens (mittlere Ebene) seit dem Sektorstart in Bodenpixeln. Während des Auftauchens fehlt der Rest des
 * Sturzflug-Schubs (Integral von boost in m7UpdateCamera). Hängt nur an SC und G.t, gilt also auch beim Gast.
 */
function m7Travel() {
  const left = m7ReducedMotion() ? 0 : clamp(1 - G.t / M7_EMERGE_T, 0, 1) ** 4 * 600 * (M7_EMERGE_T / 4);
  return (SC / 2 - left) * M7_MID;
}

/** Dunst in der Ferne: der obere Bildteil verschwimmt in der Raumfarbe des Sektors. */
function m7Fog() {
  const strength = Math.min(1, M7.cam.tilt * 1.6);
  gxGradRect(
    'v',
    0,
    0,
    LW,
    LH * 0.7,
    [
      [0, PAL.space[0]],
      [1, PAL.space[0] + '00']
    ],
    0.55 * strength
  );
}

/** Weißer Blitz über der ganzen Welt (Sturzflug in den nächsten Sektor). */
function m7DrawFlash() {
  if (M7.flash <= 0) return;
  gxRect(0, 0, LW, LH, '#ffffff', Math.min(1, M7.flash));
}

/**
 * Boss-Auftritt aus der Tiefe: der Boss erscheint winzig am fernen Ende des Bodens,
 * dreht sich zwei Mal und wächst auf volle Größe. draw zeichnet den Boss ganz normal;
 * hier wird nur die Leinwand darum herum verschoben, gedreht und skaliert.
 */
function m7DrawBossIntro(b, draw) {
  if (b.t >= M7_BOSS_T || b.dying || m7ReducedMotion()) return draw();
  const a = m7Ease(b.t / M7_BOSS_T);
  // Drehpunkt ist der Boss selbst; er startet oben in der Ferne und gleitet an seinen Platz
  const pivotX = lx(b.x),
    pivotY = lx(b.y),
    shownY = 28 + (pivotY - 28) * a;
  const scale = 0.12 + 0.88 * a,
    angle = (1 - a) * Math.PI * 4;
  // Gruppe: Drehpunkt (pivotX, pivotY) wandert nach (pivotX, shownY), dreht sich und wächst.
  // Lichter bleiben währenddessen aus, weil sie die Drehung nicht mitmachen würden.
  gxGroup({ x: pivotX, y: shownY, px: pivotX, py: pivotY, rot: angle, scale, a: 0.35 + 0.65 * a });
  GX.mute = true;
  draw();
  GX.mute = false;
  gxEndGroup();
}
