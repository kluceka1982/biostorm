/* Biostorm · Abspann nach dem Sieg: Die Credits laufen, im Hintergrund fliegen beide Spielerschiffe
   über den Mode-7-Boden und wechseln mehrmals im Sturzflug die Richtung (wie nach einem Boss).
   Bei jedem Richtungswechsel blitzt es kurz auf und der Boden wechselt in den nächsten Sektor:
   Brutnest → Station Kerberos → Befallener Kern → zurück ins Brutnest. Danach folgt der Sieg-Bildschirm.

   Ablauf und Online: Der Gastgeber (oder das lokale Spiel) zählt G.credT hoch und entscheidet,
   wann der Abspann endet oder übersprungen wird. Das Bild selbst leitet sich nur aus der lokalen
   Zeit seit Beginn des Abspanns ab (screenAge), damit es auch beim Gast flüssig läuft, obwohl
   Snapshots nur ~30-mal pro Sekunde und gerundet ankommen. Es werden keine Extra-Daten übertragen. */

/** Die Zeilen des Abspanns, wörtlich und in beiden Sprachen gleich (stehen deshalb nicht in I18N). */
const CRED_LINES = ['A game by chleb and claude', 'Dedicated to my friends', 'An experiment', 'Glowishcoding 2026'];
/** Farbe jeder Zeile (die letzte im Grün des Glowishcoding-Logos). */
const CRED_COLORS = ['#e8f1f4', '#ffd9a8', '#bfe9ff', '#c6ff5e'];
/** Sektor-Kulisse während jeder Zeile (Index in LV): die Reise noch einmal im Schnelldurchlauf. */
const CRED_THEMES = [0, 1, 2, 0];
/** Richtung und Stärke der Kurve nach jeder Zeile (Bogenmaß; + = rechts herum, - = links herum). */
const CRED_TURNS = [1.9, -2.6, 2.2];

/** Auftauchen aus dem Sturzflug zu Beginn (Sekunden). */
const CRED_EMERGE = 2.2;
/** Länge eines Abschnitts mit einer Zeile, inklusive der Kurve an seinem Ende (Sekunden). */
const CRED_LEG = 7.2;
/** Dauer einer Kurve bzw. des Sturzflugs am Ende jedes Abschnitts (Sekunden). */
const CRED_TURN = 2;
/** Gesamtlänge: Auftauchen, vier Abschnitte (der letzte endet im großen Sturzflug), kurzer Ausklang. */
const CRED_END = CRED_EMERGE + CRED_LINES.length * CRED_LEG + 0.6;
/** Ab wann sich der Abspann überspringen lässt (Sekunden), damit ein letzter Schuss ihn nicht sofort beendet. */
const CRED_SKIP_AFTER = 1;
/** Grundtempo über dem Boden in Bodenpixeln pro Sekunde. */
const CRED_SPEED = 70;

/** Lokaler Zustand nur für das Bild (wird nicht übers Netz geschickt). */
const CRED = {
  dist: 0, // zurückgelegter Weg über dem Boden (Bodenpixel), wird Bild für Bild aufsummiert
  lastAge: 0 // Zeit des letzten Bilds, um die Bildzeit zu messen
};

/** Weiches Ein- und Ausschwingen (0..1 → 0..1, waagerecht an beiden Enden). */
const credSmooth = u => {
  const k = clamp(u, 0, 1);
  return k * k * (3 - 2 * k);
};

/* ---------- Ablauf (Gastgeber bzw. lokal) ---------- */

/** Startet den Abspann (statt sofort des Sieg-Bildschirms) mit eigener Musik. */
function startCredits() {
  state = 'credits';
  G.credT = 0;
  setSong('credits');
}

/** Ein Schritt im Abspann: Zeit zählen, bei Ende oder Tastendruck weiter zum Sieg-Bildschirm. */
function updCredits(dt) {
  G.credT += dt;
  SC += 30 * dt; // nur für die Sterne im Hintergrund
  const k = MI();
  const skip = G.credT > CRED_SKIP_AFTER && (k.ok || k.back || k.start || padStart);
  if (skip || G.credT >= CRED_END) endCredits();
}

/** Abspann vorbei oder übersprungen: Sieg-Bildschirm mit Punkten und Siegmusik. */
function endCredits() {
  state = 'win';
  setSong('win');
}

/* ---------- Kamera und Flugbahn (rein aus der Zeit berechnet) ---------- */

/**
 * In welcher Kurve steckt der Abspann zur Zeit t?
 * Liefert { i: Nummer der Kurve, u: Fortschritt 0..1 } oder null, wenn gerade geradeaus geflogen wird.
 * Kurve i liegt am Ende von Abschnitt i; die letzte (i == Anzahl Zeilen - 1) ist der große Sturzflug.
 */
function credTurnAt(t) {
  for (let i = 0; i < CRED_LINES.length; i++) {
    const start = CRED_EMERGE + (i + 1) * CRED_LEG - CRED_TURN;
    if (t >= start && t < start + CRED_TURN) return { i, u: (t - start) / CRED_TURN };
  }
  return null;
}

/** Blickrichtung über dem Boden zur Zeit t: Summe aller bereits geflogenen Kurven (Bogenmaß). */
function credHeading(t) {
  let h = 0;
  CRED_TURNS.forEach((ang, i) => {
    const start = CRED_EMERGE + (i + 1) * CRED_LEG - CRED_TURN;
    // Die Kamera dreht etwas verzögert mit (erst ab 15 % der Kurve), die Schiffe ziehen vorweg
    h += ang * credSmooth((t - start) / CRED_TURN * 1.15 - 0.15);
  });
  return h;
}

/** Welcher Abschnitt (und damit welche Zeile und welcher Sektor) gilt zur Zeit t? Wechsel mitten in der Kurve. */
function credLegAt(t) {
  const i = Math.floor((t - CRED_EMERGE + CRED_TURN / 2) / CRED_LEG);
  return clamp(i, 0, CRED_LINES.length - 1);
}

/**
 * Kamera des Bodens zur Zeit t, angelehnt an den Sturzflug nach einem Boss (js/mode7.js):
 * In jeder Kurve kippt der Boden steil, die Kamera zoomt hinein und das Tempo steigt.
 * Liefert tilt, rot, zoom, boost (Extra-Tempo) und flash (weißer Blitz 0..1).
 */
function credCamera(t) {
  let tilt = M7_TILT,
    zoom = 1,
    boost = 0,
    flash = 0,
    rot = credHeading(t);

  // Auftauchen: steil und schnell, dann flacht alles ab (wie beim Sektorstart)
  if (t < CRED_EMERGE) {
    const b = m7Ease(t / CRED_EMERGE);
    tilt = 0.85 + (M7_TILT - 0.85) * b;
    boost = 600 * (1 - b);
    rot -= (1 - b) * 1.2;
    zoom = 1 + (1 - b) * 1.2;
  }

  const turn = credTurnAt(t);
  if (turn && turn.i < CRED_TURNS.length) {
    // Kurve: Glockenkurve 0 → 1 → 0, Höhepunkt in der Mitte, dort wechselt auch der Sektor
    const bell = Math.sin(Math.PI * turn.u);
    tilt = M7_TILT + (0.85 - M7_TILT) * bell;
    zoom = 1 + 0.9 * bell;
    boost = 750 * bell * bell;
    flash = Math.max(0, 1 - Math.abs(turn.u - 0.5) / 0.1) * 0.75;
  } else if (turn) {
    // Letzter, großer Sturzflug wie am Ende eines Sektors: Boden kippt, Kamera schraubt sich hinein
    const a = m7Ease(turn.u);
    tilt = M7_TILT + (0.85 - M7_TILT) * a;
    boost = 900 * a * a;
    rot += a * a * 2.2;
    zoom = 1 + a * 1.5;
    flash = clamp((turn.u - 0.8) / 0.2, 0, 1);
  } else if (t >= CRED_EMERGE + CRED_LINES.length * CRED_LEG) {
    flash = 1; // Ausklang: bleibt weiß, der Sieg-Bildschirm blendet aus dem Weiß heraus ein
  }
  return { tilt, rot, zoom, boost, flash };
}

/**
 * Lage von Schiff k (0 = P1, 1 = P2) zur Zeit t in Logik-Koordinaten (960×640):
 * x, y, Neigungs-Frame dx (-1..1), Drehung yaw (Bogenmaß, + = im Uhrzeigersinn) und Größe scale.
 */
function credShip(k, t) {
  const side = k ? 1 : -1;
  // Grundformation unten in der Mitte, leicht versetzt, mit ruhigem Auf und Ab
  let x = W / 2 + side * 80 + Math.sin(t * 0.7 + k * 2.1) * 16,
    y = 450 + k * 22 + Math.sin(t * 1.1 + k * 1.3) * 8,
    dx = Math.cos(t * 0.7 + k * 2.1) * 0.25,
    yaw = 0,
    scale = 1;

  // Einflug: von unten heran
  if (t < CRED_EMERGE) y += (1 - m7Ease(t / CRED_EMERGE)) * 260;

  const turn = credTurnAt(t);
  if (turn && turn.i < CRED_TURNS.length) {
    const dir = Math.sign(CRED_TURNS[turn.i]);
    // P2 fliegt die Kurve ein Stück später als P1 (wie in einer Formation hintereinander)
    const u = clamp(turn.u - k * 0.1, 0, 1),
      bell = Math.sin(Math.PI * u);
    // Die Schiffe ziehen in die Kurve vorweg, die Kamera folgt: zur Seite, gedreht, kurz tiefer im Sturzflug
    x += dir * 150 * bell;
    y += 30 * bell;
    yaw = dir * 0.75 * bell;
    dx = dir * bell;
    scale = 1 - 0.22 * bell;
    // Im Sturz kreuzen sich die Bahnen: das äußere Schiff schneidet nach innen
    x -= side * dir * 60 * Math.sin(Math.PI * credSmooth(u));
  } else if (turn) {
    // Großer Sturzflug am Ende: beide schießen in die Tiefe Richtung Horizont und werden klein
    const a = m7Ease(turn.u);
    y -= a * 360;
    x += -side * a * 50;
    scale = 1 - 0.8 * a;
    yaw = side * a * 0.4;
  }
  return { x, y, dx, yaw, scale };
}

/* ---------- Zeichnen ---------- */

/**
 * Hintergrund wie drawBG (js/render.js), aber mit der Kamera des Abspanns statt der Spielkamera.
 * cam aus credCamera, theme = Index in LV.
 */
function credDrawFloor(cam, theme) {
  PAL = LV[theme];
  WK = 0; // keine Höhlenwände: freier Flug
  gxGradRect('v', 0, 0, LW, LH, [
    [0, PAL.space[1]],
    [1, PAL.space[0]]
  ]);
  // Sterne ziehen mit dem Tempo des Fluges nach unten
  for (const s of STARS) {
    const y = snap(((s.y + (SC + CRED.dist * 2) * s.z * 0.3) % (H + 10)) / 2),
      x = lx(s.x);
    gxRect(x, y, s.z > 0.8 ? 1 : 0.5, s.z > 0.8 ? 1 : 0.5, s.z > 0.8 ? '#c9d4e2' : '#56647a');
  }
  // Boden: Kamera dieses Bilds setzen, dann ferne und mittlere Ebene wie im Spiel zeichnen
  M7.cam = { tilt: cam.tilt, rot: cam.rot, zoom: cam.zoom };
  M7.extra = CRED.dist;
  m7Layer('far', 0.22);
  gxRect(0, 0, LW, LH, '#000', 0.3); // etwas heller als im Spiel: hier gibt es nichts auszuweichen
  m7Layer('mid', 0.5);
  m7Fog();
  gxRect(0, 0, LW, LH, '#000', 0.18);
}

/** Zeichnet beide Spielerschiffe (bei einem Spieler trotzdem beide: der Abspann gehört beiden Schiffen). */
function credDrawShips(t) {
  for (let k = 0; k < 2; k++) {
    const s = credShip(k, t);
    if (s.scale < 0.05) continue;
    if (Math.abs(s.yaw) < 0.02 && Math.abs(s.scale - 1) < 0.01) {
      drawShipAt(k, s.x, s.y, s.dx, 0);
      continue;
    }
    // Gedreht oder verkleinert: in einer Gruppe um die Schiffsmitte. Lichter bleiben dabei aus,
    // weil sie die Drehung nicht mitmachen würden (wie beim Boss-Auftritt in js/mode7.js).
    const px = lx(s.x),
      py = lx(s.y);
    gxGroup({ x: px, y: py, px, py, rot: s.yaw, scale: s.scale });
    GX.mute = true;
    drawShipAt(k, s.x, s.y, s.dx, 0);
    GX.mute = false;
    gxEndGroup();
  }
}

/**
 * Eine Zeile des Abspanns: groß, mittig, mit leichtem Farbversatz in den Schiffsfarben (Cyan/Orange)
 * und einer dünnen Linie darunter, die sich beim Einblenden von der Mitte aus öffnet.
 */
function credDrawLine(s, col, a, rise) {
  if (a <= 0) return;
  const y = 230 - rise;
  ctx.globalAlpha = a * 0.55;
  txt(s, W / 2 - 2, y, 32, '#38e8ff');
  txt(s, W / 2 + 2, y, 32, '#ffb02e');
  ctx.globalAlpha = a;
  txt(s, W / 2, y, 32, col);
  const half = 170 * a;
  ctx.fillStyle = col;
  ctx.globalAlpha = a * 0.5;
  ctx.fillRect(W / 2 - half, y + 22, half * 2, 2);
  ctx.globalAlpha = 1;
}

/** Abspann zeichnen (Gastgeber und Gast gleich). */
function drawCredits() {
  const t = screenAge();
  const dt = clamp(t - CRED.lastAge, 0, 0.05);
  if (t < 0.05) CRED.dist = 0; // neuer Abspann: Weg von vorn zählen
  CRED.lastAge = t;

  const cam = credCamera(t),
    leg = credLegAt(t);
  CRED.dist += (CRED_SPEED + cam.boost) * dt;

  // Welt: Boden des aktuellen Sektors, darüber die beiden Schiffe und der Blitz der Kurven
  credDrawFloor(cam, CRED_THEMES[leg]);
  credDrawShips(t);
  if (cam.flash > 0) gxRect(0, 0, LW, LH, '#ffffff', Math.min(1, cam.flash));

  // Text: jede Zeile blendet nach der vorigen Kurve ein und vor der nächsten wieder aus
  const legStart = CRED_EMERGE + leg * CRED_LEG,
    inLeg = t - legStart,
    fadeOutAt = CRED_LEG - CRED_TURN - 0.2,
    a = Math.min(fadeIn(inLeg, 0.5, 1), 1 - fadeIn(inLeg, fadeOutAt - 0.6, 0.6)),
    rise = (1 - fadeIn(inLeg, 0.5, 1)) * -14 + fadeIn(inLeg, fadeOutAt - 0.6, 0.6) * 14;
  credDrawLine(CRED_LINES[leg], CRED_COLORS[leg], a, rise);

  // Hinweis zum Überspringen (nicht beim Gast: dort entscheidet der Gastgeber)
  const host = !(NET && NET.role == 'guest');
  ctx.globalAlpha = fadeIn(t, 1.5, 1) * 0.7;
  txt(host ? 'Feuer: überspringen' : 'Warte auf den Gastgeber', W / 2, H - 30, 12, '#93a8b2', 'center', 600);
  ctx.globalAlpha = 1;
  if (host && t > CRED_SKIP_AFTER) hot(0, 0, W, H, { click: endCredits });

  // Anfang: aus dem Weiß des Boss-Sturzflugs heraus einblenden
  const white = 1 - fadeIn(t, 0, 1);
  if (white > 0) {
    ctx.fillStyle = `rgba(255,255,255,${white})`;
    ctx.fillRect(0, 0, W, H);
  }
}
