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
/** Dauer des Sturzflugs am Ende eines Sektors und des Auftauchens im neuen Sektor (Sekunden). */
const M7_DIVE_T = 1.6;
const M7_EMERGE_T = 1.8;
/** Dauer des Boss-Auftritts aus der Tiefe (Sekunden Boss-Zeit). */
const M7_BOSS_T = 2.6;

/** Laufender Zustand der Effekte, nur lokal (wird nicht übers Netz geschickt). */
const M7 = {
  roll: 0, // geglättete Rolldrehung der Kamera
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
 * tilt Neigung, rot Drehung um die Kamera (Bogenmaß), zoom Maßstab, alpha Deckkraft.
 */
function m7Plane(img, off, tilt, rot, zoom, alpha) {
  gxMode7(img, off, tilt, rot, zoom, alpha);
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
  let rollTarget = 0;
  if (state == 'play' && G && G.players) {
    const live = G.players.filter(p => alive(p));
    if (live.length) {
      const avgX = live.reduce((s, p) => s + p.x, 0) / live.length;
      rollTarget = (-(avgX - W / 2) / W) * 0.25 * M7_ROLL;
    }
  }
  M7.roll += (rollTarget - M7.roll) * Math.min(1, dt * 3);
  rot = reduce ? 0 : M7.roll;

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
  M7.cam = { tilt, rot, zoom };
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
  m7Plane(layer(PAL.th, name), off, tilt, cam.rot, cam.zoom, 1);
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
