/* Biostorm · Mode-7-artige Effekte im SNES-Stil: gekippter Boden, rollende Kamera,
   Boss-Auftritt aus der Tiefe und Sektorwechsel als Sturzflug.

   Alles hier ist rein visuell. Die Werte leiten sich nur aus Zustand, Scrollposition (SC),
   Boss-Zeit und Phasen-Timern ab, die der Gast ohnehin per Snapshot bekommt. Online bleibt
   das Spiel dadurch synchron, ohne dass zusätzliche Daten übertragen werden.

   Technik ohne Pixel-Auslesen (file:// würde geladene Bilder sperren):
   1. Die Ebene wird als gekacheltes Muster gedreht und gezoomt in ein Zwischenbild gemalt.
   2. Danach holt sich jede Bildzeile per drawImage eine passend breite Zeile aus dem
      Zwischenbild. Weiter oben liegende Zeilen sind weiter weg, also breiter und kleiner. */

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

/** Zwischenbild für die gedrehte Ebene. Wird für jede Ebene nacheinander wiederverwendet. */
const M7_PLANE = document.createElement('canvas');
M7_PLANE.width = 1024;
M7_PLANE.height = 1400;
const M7G = M7_PLANE.getContext('2d');
M7G.imageSmoothingEnabled = false;
/** Muster je Bild, damit sie nicht jedes Bild neu angelegt werden. */
const M7_PATTERNS = new Map();

/** Weiches Abbremsen (schnell starten, sanft ankommen), t von 0 bis 1. */
const m7Ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

/** Liefert ein wiederholendes Muster für das Bild img (gecacht). */
function m7Pattern(img) {
  let p = M7_PATTERNS.get(img);
  if (!p) {
    p = M7G.createPattern(img, 'repeat');
    M7_PATTERNS.set(img, p);
  }
  return p;
}

/**
 * Zeichnet eine Ebene als perspektivischen Boden auf die Welt-Leinwand L.
 * img Ebenenbild (wird in beide Richtungen gekachelt), off Scrollversatz in Bodenpixeln,
 * tilt Neigung, rot Drehung um die Kamera (Bogenmaß), zoom Maßstab, alpha Deckkraft.
 */
function m7Plane(img, off, tilt, rot, zoom, alpha) {
  // Horizont oberhalb des Bildes: je stärker die Neigung, desto näher rückt er an den oberen Rand.
  // Höchstens 60 Pixel darüber, sonst wird die ferne Bodenzeile unendlich breit.
  const t = Math.max(0.001, tilt);
  const horizonY = Math.min(-60, LH - (LH / t) * 0.9);
  // Abstand z einer Bildzeile y ist z0² / (y - Horizont). Unten ist z = z0, dort gilt Maßstab 1.
  const z0 = LH - horizonY;
  const zTop = (z0 * z0) / -horizonY;
  const depth = zTop - z0; // so viele Bodenzeilen liegen über dem unteren Bildrand
  // q verkleinert das Zwischenbild, falls die breiteste (oberste) Bodenzeile nicht hineinpasst
  const q = Math.max(1, (LW * zTop) / z0 / (M7_PLANE.width - 20), depth / (M7_PLANE.height - 60));
  // Kamera-Ankerpunkt im Zwischenbild: unten in der Mitte, dort dreht sich der Boden
  const cx = M7_PLANE.width / 2,
    baseY = M7_PLANE.height - 40;

  // 1. Ebene gedreht und gezoomt ins Zwischenbild malen (nur Zeichenbefehle, kein Pixellesen)
  const k = zoom / q,
    cos = Math.cos(rot) * k,
    sin = Math.sin(rot) * k;
  M7G.setTransform(1, 0, 0, 1, 0, 0);
  M7G.clearRect(0, 0, M7_PLANE.width, M7_PLANE.height);
  M7G.setTransform(cos, sin, -sin, cos, cx, baseY);
  const pat = m7Pattern(img);
  // Muster so verschieben, dass die Bildmitte über der Kamera liegt und der Boden scrollt
  pat.setTransform(new DOMMatrix([1, 0, 0, 1, LW / 2, off % img.height]));
  M7G.fillStyle = pat;
  M7G.fillRect(-6000, -9000, 12000, 12000);

  // 2. Zeile für Zeile perspektivisch auf die Welt-Leinwand übertragen
  L.globalAlpha = alpha;
  for (let y = 0; y < LH; y++) {
    const z = (z0 * z0) / (y + 0.5 - horizonY); // Abstand dieser Bildzeile vom Betrachter
    const srcW = (LW * z) / z0 / q; // so breit ist der Boden dort (im Zwischenbild)
    const srcY = baseY - (z - z0) / q; // und so weit hinter dem unteren Rand liegt er
    L.drawImage(M7_PLANE, cx - srcW / 2, srcY, srcW, Math.max(1 / q, 0.01), 0, y, LW, 1);
  }
  L.globalAlpha = 1;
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
    // Auftauchen im neuen Sektor: steil und schnell, dann flacht alles ab
    if (G.phase == 'waves' && G.t < M7_EMERGE_T) {
      const b = m7Ease(G.t / M7_EMERGE_T);
      tilt = 0.85 + (M7_TILT - 0.85) * b;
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
  const g = L.createLinearGradient(0, 0, 0, LH * 0.7);
  const strength = Math.min(1, M7.cam.tilt * 1.6);
  g.addColorStop(0, PAL.space[0]);
  g.addColorStop(1, PAL.space[0] + '00');
  L.globalAlpha = 0.55 * strength;
  L.fillStyle = g;
  L.fillRect(0, 0, LW, LH);
  L.globalAlpha = 1;
}

/** Weißer Blitz über der ganzen Welt (Sturzflug in den nächsten Sektor). */
function m7DrawFlash() {
  if (M7.flash <= 0) return;
  L.fillStyle = 'rgba(255,255,255,' + Math.min(1, M7.flash) + ')';
  L.fillRect(0, 0, LW, LH);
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
  L.save();
  L.globalAlpha = 0.35 + 0.65 * a; // in der Ferne noch im Dunst
  L.translate(pivotX, shownY);
  L.rotate(angle);
  L.scale(scale, scale);
  L.translate(-pivotX, -pivotY);
  draw();
  L.restore();
}
