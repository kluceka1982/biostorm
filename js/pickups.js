/* Biostorm · Power-up-Kapseln: Symbole, Farben, Wechsel der Art, Zeichnen und Beschriftung (ab v0.6.47)
 *
 * Phil, 2026-12-23: Die Kapseln waren zu undeutlich. Jetzt zeigt jede Kapsel groß, was sie bringt
 * (Farbe + Symbol + Name darunter), und schaltet reihum weiter, solange sie niemand einsammelt.
 * Wer wartet, kann sich also aussuchen, was er nimmt.
 *
 * Ablauf:
 *   - G.pk enthält Credits (k 'c'), Vorratskapseln (k 'P', 'E', 'R', 'B') und die Waffenkapsel (k 'W').
 *   - k.k ist immer die gerade gezeigte Art. pickupCycle() schaltet sie beim Gastgeber weiter, der Gast
 *     bekommt sie mit dem Spielzustand. Alles andere (collect in js/main.js, Balance-Bot) liest nur k.k.
 *   - k.ct ist die Uhr des Wechsels: bei Vorratskapseln die Sekunden seit dem letzten Wechsel, bei der
 *     Waffenkapsel die gesamte Zeit (wpnCycle rechnet daraus die Waffe aus).
 *   - Zieht ein Schiff die Kapsel schon an, steht die Uhr: Man bekommt, was man beim Zugreifen gesehen hat.
 *   - Die verlorene Kanonenstufe eines abgeschossenen Piloten (k.own) wechselt nie, sie bleibt seine Kanone.
 *
 * Der Lichtkranz um die Kapsel ist die Uhr: Er füllt sich mit der Farbe der nächsten Art. Voll = Wechsel.
 *
 * Haken: pickupCycle (update in js/main.js), drawPickup (drawWorld in js/render.js), drawPickupLabels
 * (drawPlay in js/ui.js), buildPickupSprites (buildSprites in js/sprites.js), capKey (js/sprites.js, js/render.js).
 */

/* ---------- 1. Werte ---------- */

/** Reihenfolge des Wechsels bei den Vorratskapseln: Kanone, Schild, Schnellfeuer, Pulsbombe. */
const PICKUP_ORDER = ['P', 'E', 'R', 'B'];
/**
 * Sekunden, die jede Art zu sehen ist. Eine Runde dauert 6,4 s, eine Kapsel braucht von der Mitte des
 * Spielfelds bis zum unteren Rand etwa ebenso lange. Kanone und Bombe sind wertvoller und kürzer zu sehen,
 * das Schild am längsten: Wer blind zugreift, soll am ehesten das bekommen.
 */
const PICKUP_TIME = { P: 1.3, E: 2.2, R: 1.6, B: 1.3 };
/** Sekunden je Waffe der Waffenkapsel. */
const WPN_CYCLE = 1.6;
/** Dauer der Drehung nach einem Wechsel (s) und Lichtpunkte des Kranzes. */
const PICKUP_FLIP = 0.18,
  PICKUP_DOTS = 14;

/** Leuchtfarbe je Art. W0/W1/W2 = Waffenkapsel mit Plasma, Lanze, Schwarmnadeln (Farben aus js/weapons.js). */
const PICK_COL = {
  P: '#ff4d5e',
  E: '#38e8ff',
  R: '#ffd25e',
  B: '#b98cff',
  W0: WPN.plasma.c,
  W1: WPN.lance.c,
  W2: WPN.needle.c
};
/** Name unter der Kapsel (Übersetzung in I18N, js/i18n.js). */
const PICKUP_NAME = {
  P: 'KANONE',
  E: 'SCHILD',
  R: 'SCHNELLFEUER',
  B: 'BOMBE',
  W0: WPN.plasma.s,
  W1: WPN.lance.s,
  W2: WPN.needle.s
};

/* ---------- 2. Wechsel ---------- */

/** Index der Waffe, die Waffenkapsel k gerade anzeigt (0 Plasma, 1 Lanze, 2 Nadeln). */
const wpnCycle = k => Math.floor((k.ct || 0) / WPN_CYCLE) % WPN_ORDER.length;
/** Sprite-, Farb- und Namensschlüssel einer Kapsel (Waffenkapsel je nach Waffe W0, W1, W2). */
const capKey = k => (k.k == 'W' ? 'W' + wpnCycle(k) : k.k);

/** Uhr der Kapsel k um dt weiterstellen und nach Ablauf die Art wechseln (nur Gastgeber, nicht während des Anziehens). */
function pickupCycle(k, dt) {
  if (k.k == 'c' || k.own) return;
  k.ct = (k.ct || 0) + dt;
  if (k.k == 'W' || k.ct < PICKUP_TIME[k.k]) return;
  k.ct = 0;
  k.k = pickupNext(k.k);
}
/** Art, die nach der Vorratskapsel-Art id kommt. */
const pickupNext = id => PICKUP_ORDER[(PICKUP_ORDER.indexOf(id) + 1) % PICKUP_ORDER.length];

/**
 * Zustand der Uhr zum Zeichnen: f = Anteil der abgelaufenen Zeit (0..1), t = Sekunden seit dem Wechsel,
 * next = Schlüssel der nächsten Art (null = diese Kapsel wechselt nicht).
 */
function pickupClock(k) {
  if (k.own) return { f: 0, t: 1, next: null };
  const ct = k.ct || 0;
  if (k.k == 'W') {
    const t = ct % WPN_CYCLE;
    return { f: t / WPN_CYCLE, t, next: 'W' + ((wpnCycle(k) + 1) % WPN_ORDER.length) };
  }
  return { f: Math.min(1, ct / PICKUP_TIME[k.k]), t: ct, next: pickupNext(k.k) };
}

/* ---------- 3. Sprites ---------- */

/**
 * Symbole als Formfunktionen: (x, y) in Spielpixeln ab der Mitte der Kapsel, true = Symbol.
 * Bewusst einfache, dicke Formen, die auch im Gewühl auf einen Blick zu erkennen sind.
 */
const PICKUP_ICON = {
  // Kanone: zwei Winkel nach oben (eine Stufe stärker)
  P: (x, y) => [-3.6, 1].some(top => Math.abs(x) < 5 && y - top - Math.abs(x) * 0.8 > 0 && y - top - Math.abs(x) * 0.8 < 3),
  // Schild: Wappen, oben gerade, unten spitz
  E: (x, y) => y > -5 && y < 5.6 && Math.abs(x) < (y < 0 ? 4.6 : 4.6 * Math.sqrt(1 - y / 5.6)),
  // Schnellfeuer: Blitz aus zwei schrägen Keilen
  R: (x, y) =>
    (y > -6 && y < 1 && x > -3.4 - y * 0.35 - 1.6 && x < 1.6 - y * 0.45) ||
    (y >= -1 && y < 6.2 && x < 4.2 - y * 0.75 && x > -0.6 - y * 0.35),
  // Pulsbombe: Kugel mit Hals und Zündschnur
  B: (x, y) =>
    Math.hypot(x + 0.8, y - 1.4) < 4.3 ||
    Math.hypot(x - 2.4, y + 2.4) < 1.5 ||
    (Math.abs(x - y * -0.9 - 0.4) < 0.9 && y < -2 && y > -5.6),
  // Plasma: Fächer aus drei Kugeln, deren dünne Bahnen unten zusammenlaufen
  W0: (x, y) =>
    [[-4.6, -1.8], [0, -4.2], [4.6, -1.8]].some(
      ([kx, ky]) => Math.hypot(x - kx, y - ky) < 2 || (y > ky && y < 6 && Math.abs(x - (kx * (6 - y)) / (6 - ky)) < 0.6)
    ),
  // Lanze: langer Speer mit breiter Spitze
  W1: (x, y) => (Math.abs(x) < 1.1 && y > -3 && y < 7) || (y > -7 && y < -0.5 && Math.abs(x) < (y + 7) * 0.62),
  // Schwarmnadeln: fünf versetzte kurze Nadeln
  W2: (x, y) =>
    [[-4.4, 1.5], [-2.2, -2.5], [0, 2.5], [2.2, -2.5], [4.4, 1.5]].some(
      ([nx, ny]) => Math.abs(x - nx) < 0.8 && Math.abs(y - ny) < 2.8
    )
};

/** Kantenlänge der Kapsel-Sprites in Spielpixeln (vorher 11). */
const PICKUP_SIZE = 24;

/** Mischt Farbe a mit Farbe b (k = Anteil von b, 0..1) und gibt sie als #rrggbb zurück. */
function pickupMix(a, b, k) {
  const p = rgbOf(a),
    q = rgbOf(b);
  return '#' + [0, 1, 2].map(i => Math.round(p[i] + (q[i] - p[i]) * k).toString(16).padStart(2, '0')).join('');
}

/**
 * Baut SP.capP, SP.capE … : Stahlrand, breiter Ring in der Leuchtfarbe, dunkles Glas in derselben Farbe,
 * darauf das helle Symbol mit dunklem Rand. Vorratskapseln sind sechseckig, Waffenkapseln rautenförmig.
 */
function buildPickupSprites() {
  const S = PICKUP_SIZE / 2;
  for (const id in PICKUP_ICON) {
    const col = PICK_COL[id],
      icon = PICKUP_ICON[id],
      weapon = id[0] == 'W',
      light = pickupMix(col, '#ffffff', 0.72),
      glass = pickupMix(col, '#05070d', 0.72),
      glassTop = pickupMix(col, '#05070d', 0.55),
      dark = '#05070d';
    SP['cap' + id] = mkSpr(PICKUP_SIZE, PICKUP_SIZE, (u, v) => {
      const x = u * S,
        y = v * S,
        ax = Math.abs(x),
        ay = Math.abs(y),
        // Abstand zur Mitte in der Form der Kapsel: Raute mit gekappten Ecken oder Sechseck
        d = weapon ? Math.max((ax + ay) * 0.78, ax, ay) : Math.max(ay, ax * 0.866 + ay * 0.5);
      if (d > S - 0.6) return null;
      if (d > S - 1.8) return Pt(5, RAMP.steel, { t: y < 0 ? 2 : 0 });
      if (d > S - 3.6) return { h: 6, c: y < -2 ? pickupMix(col, '#ffffff', 0.35) : col };
      if (icon(x, y)) return { h: 8, c: light };
      // Dunkler Rand ums Symbol: ein halber Spielpixel in jede Richtung
      for (const [dx, dy] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) if (icon(x + dx, y + dy)) return { h: 7, c: dark };
      return { h: 4, c: y < -3 ? glassTop : glass };
    });
  }
}

/* ---------- 4. Zeichnen (beim Gastgeber und beim Gast) ---------- */

/** Kapsel k zeichnen: Lichthof, Drehung nach dem Wechsel und Lichtkranz als Uhr. */
function drawPickup(k) {
  const key = capKey(k),
    col = PICK_COL[key] || '#fff',
    s = SP['cap' + key],
    clock = pickupClock(k),
    y0 = k.y + pickupBob(k),
    x = lx(k.x),
    y = lx(y0),
    pulse = 0.5 + 0.5 * Math.sin(k.t * 5);
  // Dunkler Hof darunter hebt die Kapsel auch von hellem Boden ab, darüber das Leuchten in der Farbe der Art
  gxCircle(x, y, 17, '#04060c', 0.42);
  gxGlow(x, y, 26 + pulse * 5, col, 0.14 + pulse * 0.08); // schwach: Licht liegt über dem Sprite und würde das Symbol ausbleichen
  // Lichtkranz: füllt sich im Uhrzeigersinn mit der Farbe der nächsten Art
  for (let j = 0; j < PICKUP_DOTS; j++) {
    const a = (j / PICKUP_DOTS) * TAU - Math.PI / 2,
      full = clock.next && j / PICKUP_DOTS < clock.f;
    gxRect(snap(x + Math.cos(a) * 15 - 1), snap(y + Math.sin(a) * 15 - 1), 2, 2, full ? PICK_COL[clock.next] : col, full ? 1 : 0.45);
  }
  // Nach dem Wechsel dreht sich die Kapsel kurz auf wie eine Münze und blitzt hell
  const open = clamp(clock.t / PICKUP_FLIP, 0.15, 1),
    w = s.w * open;
  gxImg(s.sh, x - w / 2 + 5, y - s.h / 2 + 8, { w, h: s.h });
  gxImg(s.img, x - w / 2, y - s.h / 2, { w, h: s.h });
  if (open < 1) gxImg(s.wh, x - w / 2, y - s.h / 2, { w, h: s.h, a: 0.7 * (1 - open) });
}
/** Sanftes Auf und Ab der Kapsel (logische Pixel). */
const pickupBob = k => Math.sin(k.t * 4) * 2;

/** Name unter jeder Kapsel auf der scharfen Text-Ebene. Am unteren Rand rückt er über die Kapsel. */
function drawPickupLabels() {
  for (const k of G.pk) {
    if (k.k == 'c' || k.y < 0) continue;
    const key = capKey(k),
      below = k.y < H - 60;
    txt(PICKUP_NAME[key], clamp(k.x, 60, W - 60), k.y + (below ? 46 : -36), 14, pickupMix(PICK_COL[key], '#ffffff', 0.35));
  }
}
