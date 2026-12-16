/* Biostorm · Blinde Schreier in der Echogrotte (ab v0.5.38)
   In der Echogrotte sehen die normalen Gegner aus wie Höhlenwesen, die seit Ewigkeiten im Dunkeln jagen: augenlos
   (wo Augen sein sollten, ist bleiche Haut über vernarbten Höhlen zugewachsen), mit riesigen, gerippten
   Lauschhäuten und einem Maul, das fast der ganze Kopf ist: Ringe aus Glaszähnen, dahinter glüht die Kehle im
   Takt der Grotte. Aus dem bleichen, faltigen Fleisch wachsen Amethystnadeln wie ein Befall, der sie von innen
   versteinert. Passend zum Glockenwurm (Augen im Glockenmund, Kristallwucherungen, Glaszähne).
   Nur Optik: Bildgrößen, Trefferradien und Werte bleiben wie bei der alten Variante, darum passen die
   Trefferzonen weiter zum Bild. Warnfarben (Leuchtspitzen der Stimmgabel, offenes Drusenauge, glühender
   Schneckenleib, offenes Herz des Kristallwebers) bleiben hell.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (Schlund mit Zahnkranz, zugewachsenes Auge, Kristallnadel aus der Haut,
      Lauschhaut, bleiche Haut)
   2. Sprites der Variante "Y" (Blinde Schreier; V gehört der Singularität: rockV, debrisV): sporeY, jellyY, dartY, splitY, miniY und die
      Grotten-Gegner en_flutterY, en_forkY, en_snailY/en_snailSoftY, en_geodeY, der Kristallweber
      en_weaverY/en_weaverOpenY (Mini-Boss) und die Trümmer debrisY, alle als PNG in assets/manifest.js
   3. Bewegte Zusätze (howlFx): die Kehlen glühen im Takt der Grotte, auf jeden Schlag läuft ein dünner Schallring
      aus dem Maul
   2d. Glockenwurm leicht angeglichen (SP.bellSeg, SP.bellHead): bleiches Fleisch zwischen den Platten, Kopf ohne
      Augen mit Glaszähnen und glühender Kehle
   4. Abschuss: der letzte Schrei (pfxHowl): Aufblitz in Rosa, drei Schallringe, Amethystsplitter, bleiche
      Fleischbrocken und violetter Staub
   5. Klänge der Grotte für die Musik lv9 (ab v0.5.40): hallende Tropfen, Klickfolgen mit Echo, knurrender Schlund,
      ferne Schreie (howlDrip, howlClick, howlThroat, howlCry über INSTR_EXT; das Stück steht in js/echoart.js)

   Haken: nestSpr() (js/nestart.js) wählt in der Echogrotte die Variante Y; drawEnemy (js/render.js) und die
   Zeichnung der Grotten-Gegner (js/echo.js) rufen danach howlFx(); killE (js/game.js) wählt das Material 'howl'
   für pfxExplosion (js/particles.js). Alle anderen Sektoren behalten ihre Gegner.
   Geladen nach js/echoart.js (braucht RAMP.amethyst/echoGlass/cavern und echoArtPx) und vor js/echo.js.
   Globale Namen beginnen mit howl/HOWL_ (echo/ECHO_ gehört der Spiellogik in js/echo.js, echoArt der Grotten-Grafik).
   Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Bleiches Höhlenfleisch: Grau mit einem Stich Flieder, deutlich heller als der Grottenboden, damit die Gegner
// als Umriss lesbar bleiben; dazu Zahnfleisch und Schlund in dunklem Malve
RAMP.howlSkin = ['#0c0812', '#261d31', '#463a52', '#6c5e78', '#9b8ea6', '#d4cadc'];
RAMP.howlGum = ['#0e0610', '#261026', '#43193e', '#662858', '#913c7c', '#c068a8'];
for (const k of ['howlSkin', 'howlGum']) RGB[k] = RAMP[k].map(rgbOf);

/** Feste Farben: Glaszähne, glühende Kehle, Narben, Schallringe. */
const HOWL_COL = {
  tooth: '#f4eaff', // Glaszahn, Spitze
  toothDim: '#b4a2d2', // Glaszahn am Ansatz
  throat: '#ff8af0', // glühende Kehle (dieselbe Farbe wie der Klöppel des Glockenwurms)
  throatHot: '#ffffff', // Mitte der Kehle
  throatDeep: '#2a0a26', // dunkler Rachen um die Glut
  scar: '#1c1424', // zugewachsene Augenhöhle
  stitch: '#7e6c8c', // Wulst um die Narbe
  ring: '#ffc4f6', // Schallring aus dem Maul
  tent: ['#9b8ea6', '#6c5e78', '#3a2c46'] // Fangfäden der Qualle: oben bleich, unten dunkel
};

/** Ist gerade die Echogrotte aktiv? */
const howlOn = () => typeof PAL != 'undefined' && PAL.th == 'echo';

/**
 * Schlund: ovales Maul um (cx, cy) mit Radien rx/ry, Höhe h. Außen ein Kranz aus n Glaszähnen, die nach innen
 * zeigen, dahinter dunkles Zahnfleisch und in der Mitte die glühende Kehle. a0 dreht den Zahnkranz.
 * Gibt ein Pixel zurück oder null (außerhalb des Mauls).
 */
function howlMaw(u, v, cx, cy, rx, ry, h, n = 8, a0 = 0) {
  const q = Math.hypot((u - cx) / rx, (v - cy) / ry);
  if (q >= 1) return null;
  const a = Math.atan2(v - cy, u - cx) + a0,
    saw = Math.abs(((((a / TAU) * n) % 1) + 1) % 1 - 0.5) * 2, // 0 in der Zahnmitte, 1 in der Lücke
    tip = 1 - 0.5 * (1 - saw); // so weit nach innen reicht der Zahn hier
  if (q > tip && saw < 0.85) return { h: h + 0.6, c: q < tip + 0.12 ? HOWL_COL.tooth : HOWL_COL.toothDim };
  if (q > 0.86) return Pt(h, RAMP.howlGum, { t: 1 }); // Lippe aus Zahnfleisch
  if (q < 0.18) return { h: h - 1, c: HOWL_COL.throatHot };
  if (q < 0.36) return { h: h - 1, c: HOWL_COL.throat };
  return { h: h - 1.5, c: q < 0.5 ? '#5a1648' : HOWL_COL.throatDeep };
}

/**
 * Zugewachsenes Auge: wo ein Auge war, liegt eine dunkle, schmale Höhle unter einem Wulst aus Haut, quer darüber
 * ein paar Narbenstriche. (cx, cy) Mitte, r halbe Breite, h Höhe. Gibt ein Pixel zurück oder null.
 */
function howlScar(u, v, cx, cy, r, h) {
  const dx = (u - cx) / r,
    dy = (v - cy) / (r * 0.45);
  const q = dx * dx + dy * dy;
  if (q >= 1) return null;
  if (q < 0.35) return Math.abs(Math.sin(dx * 7)) < 0.3 ? { h: h + 0.2, c: HOWL_COL.stitch } : { h: h - 0.5, c: HOWL_COL.scar };
  return Pt(h + 0.4, RAMP.howlSkin, { t: dy < 0 ? 1 : -1 });
}

/**
 * Kristallnadel, die aus der Haut bricht: vom Fuß (x0, y0) zur Spitze (x1, y1), halbe Fußbreite w, Höhe hh.
 * Spitze fast weiß, Fuß Amethyst; um den Fuß ein dunkler Wundrand (wird von howlSkin über bruise gezeichnet).
 */
function howlNeedle(u, v, x0, y0, x1, y1, w, hh) {
  const h = sprSpike(u, v, x0, y0, x1, y1, w, hh);
  if (!h) return null;
  const t = Math.hypot(u - x1, v - y1) / Math.hypot(x1 - x0, y1 - y0); // 0 an der Spitze
  if (t < 0.25) return { h, c: HOWL_COL.tooth };
  // Grat in der Mitte hell, Flanken nach Licht von oben links
  return Pt(h, RAMP.amethyst, { t: t < 0.55 ? 1 : 0 });
}

/**
 * Lauschhaut: gerippte Membran wie ein Fledermausohr. Ein Fächer um (cx, cy) zwischen den Winkeln a0 und a1,
 * Radius r, mit k Rippen. Rippen bleich, Haut dazwischen dunkel und dünn. Gibt ein Pixel zurück oder null.
 */
function howlEar(u, v, cx, cy, a0, a1, r, k, h) {
  const d = Math.hypot(u - cx, v - cy);
  if (d > r) return null;
  let a = Math.atan2(v - cy, u - cx);
  // Winkel in den Fächer legen (a0 < a1, auch über ±PI hinweg)
  while (a < a0) a += TAU;
  if (a > a1) return null;
  const f = (a - a0) / (a1 - a0),
    edge = r * (0.75 + 0.25 * Math.abs(Math.sin(f * Math.PI * k))); // Zacken zwischen den Rippen
  if (d > edge) return null;
  const rib = Math.abs(((f * k) % 1) - 0.5) > 0.4;
  if (rib) return Pt(h + 0.5, RAMP.howlSkin, { t: 1 });
  return Pt(h, RAMP.howlGum, { t: d < r * 0.3 ? 1 : 0 });
}

/** Faltige Haut: dünne, dunkle Querfalten aus verbogenem Sinus (s verschiebt das Muster je Gegnerart). */
const howlFold = (u, v, s, k = 1) => Math.abs(Math.sin(v * 9 * k + vnoise(u * 3 + s, v * 3) * 5 + s)) < 0.12;
/** Dunkle Blutergüsse unter der bleichen Haut. */
const howlBlotch = (u, v, s) => vnoise(u * 3.4 + s * 2, v * 3.4 + s) > 0.74;

/**
 * Bleiche Haut an der Stelle (u, v) mit Höhe h: Falten, violette Flecken, sonst helles Fleisch.
 * s = Muster je Gegnerart, t = Grundton.
 */
function howlSkin(u, v, h, s, t = 0) {
  if (h <= 0) return null;
  if (howlFold(u, v, s)) return Pt(h - 0.2, RAMP.howlSkin, { t: t - 1 });
  if (howlBlotch(u, v, s)) return Pt(h, RAMP.howlGum, { t: t + 1 });
  return Pt(h, RAMP.howlSkin, { t });
}

/* ---------- 2. Sprites der Variante Y ---------- */

/** Erzeugt die Sprites der Schreier. Gleiche Bildgrößen wie Variante B bzw. die alten Grotten-Sprites. */
function buildHowlSprites() {
  // Schreispore: bleicher Fleischball, dessen ganze Vorderseite ein runder Schlund ist; rundum brechen Nadeln heraus
  SP.sporeY = mkSpr(12, 12, (u, v) => {
    const maw = howlMaw(u, v, 0, 0.05, 0.42, 0.42, 4.5, 7);
    if (maw) return maw;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU - 0.3,
        len = k % 2 ? 0.82 : 0.98,
        n = howlNeedle(u, v, Math.cos(a) * 0.45, Math.sin(a) * 0.45, Math.cos(a) * len, Math.sin(a) * len, 0.12, 5);
      if (n) return n;
    }
    return howlSkin(u, v, ell(u, v, 0, 0, 0.64, 0.64, 4.5), 1, 1);
  });

  // Schreiqualle: bleiche, faltige Glocke ohne Augen (zwei zugewachsene Höhlen), unten ein breiter Schlund mit
  // Glaszähnen, aus der Kuppel brechen drei Nadeln. Die Fangfäden zeichnet drawEnemy in bleich bis dunkel.
  SP.jellyY = mkSpr(18, 14, (u, v) => {
    if (v > 0.45) return null;
    for (const [x0, x1, y1] of [[0, 0, -0.98], [-0.35, -0.62, -0.86], [0.35, 0.62, -0.86]]) {
      const n = howlNeedle(u, v, x0, -0.55, x1, y1, 0.1, 8);
      if (n) return n;
    }
    const bell = ell(u, v, 0, 0.45, 0.98, 1.35, 7);
    if (bell <= 0) return null;
    // Schlund am Saum: halbes Oval mit Zahnreihe oben
    const maw = howlMaw(u, v, 0, 0.45, 0.62, 0.32, bell, 10, Math.PI / 10);
    if (maw) return maw;
    for (const s of [-1, 1]) {
      const sc = howlScar(u, v, s * 0.42, -0.15, 0.16, bell);
      if (sc) return sc;
    }
    if (Math.abs(Math.sin(u * 7)) > 0.97 && v < 0.1) return Pt(bell, RAMP.howlGum, { t: 0 }); // Rippen der Glocke
    return howlSkin(u, v, bell, 4, v < -0.6 ? 1 : 0);
  });

  // Schreipfeil (16 Drehungen, Kopf bei +u): bleicher Aal, vorn ein aufgerissenes Maul (Keil mit Zahnreihen und
  // glühendem Rachen), zwei gerippte Lauschhäute als Flossen, eine Nadel auf dem Rücken
  SP.dartY = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      // Maul: Keil nach vorn, der Spalt öffnet sich bis zur Schnauze
      if (u > 0.15 && u < 0.98 && Math.abs(v) < (u - 0.15) * 0.42) {
        const edge = (u - 0.15) * 0.42 - Math.abs(v);
        if (edge < 0.1 && Math.floor(u * 14) % 2 == 0) return { h: 4.5, c: HOWL_COL.tooth };
        return { h: 3, c: u < 0.45 ? HOWL_COL.throat : HOWL_COL.throatDeep };
      }
      const needle = howlNeedle(u, v, -0.1, 0, -0.55, 0, 0.12, 5.5);
      if (needle && Math.abs(v) < 0.08) return needle;
      const ear = s => howlEar(u, v, -0.15, s * 0.12, s > 0 ? 0.9 : -2.6, s > 0 ? 2.6 : -0.9, 0.62, 3, 2);
      const body = howlSkin(u, v, ell(u, v, 0.1, 0, 0.85, 0.24, 4), 5, v < -0.08 ? 1 : 0);
      return Un(body, ear(1), ear(-1));
    })
  );

  // Schreisack (Spalter): aufgedunsener, bleicher Sack; an den sechs Brutstellen sitzen kleine, schreiende Mäuler,
  // dazwischen brechen Nadeln heraus, in der Mitte eine große, zugewachsene Narbe
  SP.splitY = mkSpr(22, 22, (u, v) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4,
        m = howlMaw(u, v, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.2, 0.2, 9, 6, a);
      if (m) return m;
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4 + TAU / 12,
        n = howlNeedle(u, v, Math.cos(a) * 0.6, Math.sin(a) * 0.6, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.09, 8);
      if (n) return n;
    }
    const sc = howlScar(u, v, 0, 0, 0.26, 8);
    if (sc) return sc;
    return howlSkin(u, v, ell(u, v, 0, 0, 0.88, 0.88, 8), 6, 0);
  });

  // Brut (aus dem Schreisack): kleiner bleicher Klumpen, fast nur Maul, drei Nadeln
  SP.miniY = mkSpr(8, 8, (u, v) => {
    const maw = howlMaw(u, v, 0, 0.1, 0.5, 0.45, 4, 5);
    if (maw) return maw;
    for (const a of [-Math.PI / 2, -Math.PI / 2 - 2.1, -Math.PI / 2 + 2.1]) {
      const n = howlNeedle(u, v, Math.cos(a) * 0.45, Math.sin(a) * 0.45, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.18, 3.5);
      if (n) return n;
    }
    return howlSkin(u, v, ell(u, v, 0, 0, 0.75, 0.75, 4), 7, 1);
  });

  buildHowlGrotto();
  buildHowlWeaver();
}

/**
 * Grotten-Gegner (bisher Glas und Gestein, jetzt Schreier): Schallflatterer, Stimmgabelturm, Kristallschnecke,
 * Drusenauge. Maße wie die alten Sprites in js/echoart.js (Spielpixel, Mitte 0).
 */
function buildHowlGrotto() {
  // Schallflatterer: blinde Fledermaus, riesige gerippte Ohren nach oben, statt Augen ein Nasenblatt, darunter das
  // Maul mit Glaszähnen; Flügel aus dunkler Haut, Rippen bleich, Saum zerrissen
  SP.en_flutterY = echoArtPx(16, 12, (x, y) => {
    const ax = Math.abs(x);
    // Ohren: spitze Fächer schräg nach oben außen
    const ear = sprSpike(ax, y, 1.2, -1.5, 3.4, -6, 1.6, 4);
    if (ear) return ear > 2.4 ? Pt(ear + 2, RAMP.howlSkin, { t: 1 }) : Pt(ear + 2, RAMP.howlGum, { t: 1 });
    const body = ell(x, y, 0, 0, 2.4, 3.6, 5);
    if (body) {
      if (ax < 1.3 && y > 0.4 && y < 2.4) {
        if (y < 0.9 || (ax > 0.4 && ax < 0.9)) return { h: body + 0.5, c: HOWL_COL.tooth }; // Zahnreihe
        return { h: body, c: HOWL_COL.throat };
      }
      if (ax < 0.6 && y > -1.6 && y < 0.2) return Pt(body + 0.6, RAMP.howlSkin, { t: 1 }); // Nasenblatt
      return howlSkin(x / 3, y / 3, body, 8, 0);
    }
    // Flügel: oben gerade, unten ausgefranst; Rippen bleich, Haut dunkel und halb durchsichtig
    const top = -3 + ax * 0.15,
      bot = 2.5 - ax * 0.25 - Math.abs(Math.sin(ax * 1.2)) * 1.6;
    if (ax > 7.8 || y < top || y > bot) return null;
    const rib = Math.abs(((ax + 0.5) % 2.6) - 1.3) < 0.35;
    return rib ? Pt(3, RAMP.howlSkin, { t: 1 }) : { h: 2, m: RAMP.howlGum, t: 0, a: 220 };
  });

  // Schreisäule (Stimmgabelturm): Sockel aus bleichem Fleisch mit großem Schlund nach vorn, Stiel aus Knorpel,
  // statt der Glaszinken zwei lange, gekrümmte Fangzähne aus Amethyst; die Leuchtspitzen sitzen wie bisher oben
  SP.en_forkY = echoArtPx(16, 20, (x, y) => {
    const ax = Math.abs(x);
    // Zinken: leicht nach innen gebogen, mit Kerben an der Innenseite
    if (y <= -1.5 && y > -9.5) {
      const bend = (y + 1.5) * -0.05,
        cxp = 3.5 - bend; // Zinke biegt oben etwas nach innen
      if (Math.abs(ax - cxp) < 1.25 - (y < -7 ? (-7 - y) * 0.3 : 0)) {
        if (y < -8) return { h: 5, c: HOWL_COL.tooth };
        if (ax < cxp - 0.6 && Math.floor(-y * 1.5) % 2 == 0) return Pt(3.5, RAMP.amethyst, { t: 2 }); // Kerben
        return Pt(5 - Math.abs(ax - cxp) * 2, RAMP.amethyst, { t: x < 0 ? 1 : 0 });
      }
    }
    // U-Bogen aus Knorpel mit Rippen
    if (y > -1.5 && y < 1 && ax < 4.6) return Pt(4 - Math.abs(y + 0.2), RAMP.howlSkin, { t: Math.floor(ax * 1.6) % 2 });
    if (ax < 1.1 && y > 0 && y < 4) return Pt(4, RAMP.howlSkin, { t: 0 });
    const base = ell(x, y, 0, 6.5, 6.8, 3.6, 6);
    if (base) {
      const maw = howlMaw(x, y, 0, 6.8, 3.6, 1.9, base, 9);
      if (maw) return maw;
      return howlSkin(x / 7, y / 7, base, 9, 0);
    }
    return null;
  });

  // Schreischnecke: Gehäuse aus Amethyst (Windungen wie bisher), der Leib darunter bleich und faltig, vorn ein
  // breites Maul mit Glaszähnen statt der Fühlerspitzen. Weich: Gehäuse gesprungen, rosa Glut dringt heraus.
  const snail = soft => (x, y) => {
    const r = Math.hypot(x, y + 1),
      shell = ell(x, y, 0, -1, 8.2, 8.2, 9);
    if (shell) {
      const s = ((Math.atan2(y + 1, x) / TAU + 1) % 1) + r * 0.17,
        groove = Math.abs((s % 1) - 0.5) > 0.42;
      if (soft) {
        if (groove || Math.abs(Math.sin(Math.atan2(y + 1, x) * 3)) < 0.12) return { h: shell, c: r < 3 ? '#ffffff' : HOWL_COL.throat };
        return Pt(shell - 1, RAMP.howlSkin, { t: -1 });
      }
      // Kleine Nadeln wachsen aus den Windungen
      if (hash(Math.floor(x * 1.5 + 40), Math.floor(y * 1.5 + 40)) > 0.94) return { h: shell + 1, c: HOWL_COL.tooth };
      if (groove) return Pt(shell - 2, RAMP.howlGum, { t: 0 });
      if (r < 1.2) return { h: shell, c: HOWL_COL.scar };
      return Pt(shell, RAMP.amethyst, { t: Math.floor(s * 4) % 2 });
    }
    const foot = ell(x, y, 0, 6.5, 7.5, 3.2, 3);
    if (foot) {
      const maw = howlMaw(x, y, 0, 7.6, 4.2, 1.8, foot + 1, 10);
      if (maw && y > 6.2) return soft && maw.c == HOWL_COL.throat ? { h: maw.h, c: '#ffffff' } : maw; // weich: Kehle weißglühend
      return howlSkin(x / 8, y / 8, foot, 10, soft ? 1 : 0);
    }
    // Zwei Lauschfäden nach unten außen, ohne Leuchtspitzen
    for (const s of [-1, 1]) {
      const d = artSegD(x, y, s * 4, 7.5, s * 6.5, 9.8);
      if (d < 0.55) return Pt(2, RAMP.howlSkin, { t: 1 });
    }
    return null;
  };
  SP.en_snailY = echoArtPx(20, 20, snail(0));
  SP.en_snailSoftY = echoArtPx(20, 20, snail(1));

  // Schreiknolle (Drusenauge): bleiche Fleischbeule an der linken Wand (rechts gespiegelt), rechts der Schlund mit
  // einem Kranz aus Glaszähnen; das glühende "Auge" zeichnet js/echo.js weiter darüber (jetzt die Kehle)
  SP.en_geodeY = echoArtPx(20, 20, (x, y) => {
    const lump = ell(x, y, -3, 0, 10, 9.5, 9);
    if (!lump) return null;
    const maw = howlMaw(x, y, 3, 0, 5.2, 6.2, lump, 11);
    if (maw) return maw;
    // Nadeln brechen aus der Beule
    for (const [x0, y0, x1, y1] of [[-6, -5, -9, -9.5], [-2, -7, -1, -9.8], [-6, 5, -9.5, 8.5]]) {
      const n = howlNeedle(x, y, x0, y0, x1, y1, 1.2, 4);
      if (n) return { ...n, h: n.h + lump };
    }
    return howlSkin(x / 10, y / 10, lump, 11, x < -6 ? -1 : 0);
  });

  // Trümmer: bleiche Fleischbrocken mit einer Kante aus Amethyst
  SP.debrisY = [0, 1, 2, 3].map(f =>
    pfxChunk(f + 81, RAMP.howlSkin, RAMP.amethyst, (u, v, k) => (k % 2 == 0 && Math.hypot(u + 0.2, v + 0.2) < 0.16 ? HOWL_COL.tooth : null))
  );
}

/**
 * Kristallweber als Schreier (88 x 64, Mini-Boss): Aufbau wie bisher (acht Beine, Stachelkrone, Hinterleib,
 * Kopfbrust), aber bleicher, haariger und mit mehr Zähnen: die Kopfbrust trägt acht rosa Augen über einem
 * Schlund, zwei große, gezahnte Kieferklauen aus Glas, die Beine sind mit Borsten und Gelenkdornen besetzt, aus
 * den Graten des Hinterleibs brechen kleine Glasdornen. Offen: der Hinterleib klafft wie
 * bisher auf und das glühende Herz liegt frei (gleiche Trefferzone).
 */
function buildHowlWeaver() {
  const weaver = open => (x, y) => {
    let best = null;
    // Beine: je Seite vier, Knie hoch angewinkelt; Borsten an der Oberseite, Gelenkdornen am Knie
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const y0 = -9 + i * 7,
          knee = [s * (29 + i), y0 - 13 + i * 3],
          foot = [s * (40 + (i % 2) * 2), y0 + 9 + i * 4],
          leg = sprLimb(x, y, [[s * 12, y0], knee, foot], 2.8, 5, 0.4);
        if (leg) {
          // Gelenke bleich (Ringe an Hüfte und Knie), Glieder dunkel, Spitzen aus Glas
          const joint = Math.abs(leg.t - 0.5) < 0.05 || leg.t < 0.06;
          best = Un(
            best,
            leg.t > 0.88
              ? { h: leg.h + 2, c: leg.t > 0.95 ? HOWL_COL.tooth : '#c89aff' }
              : joint
                ? Pt(leg.h + 1.5, RAMP.howlSkin, { t: 1 })
                : Pt(leg.h + 1, RAMP.howlGum, { t: -1 })
          );
        }
        // Borsten: kurze, bleiche Haare schräg nach oben auf beiden Gliedern
        for (const [a, b] of [[[s * 12, y0], knee], [knee, foot]])
          for (let j = 1; j < 4; j++) {
            const bx = a[0] + (b[0] - a[0]) * j * 0.25,
              by = a[1] + (b[1] - a[1]) * j * 0.25,
              br = sprSpike(x, y, bx, by - 1, bx + s * 1.5, by - 4.5, 0.8, 2);
            if (br) best = Un(best, Pt(br + 5, RAMP.howlSkin, { t: 1 }));
          }
        const thorn = sprSpike(x, y, knee[0], knee[1], knee[0] + s * 3, knee[1] - 6, 1.4, 4);
        if (thorn) best = Un(best, thorn < 1.5 ? { h: thorn + 7, c: HOWL_COL.tooth } : Pt(thorn + 6, RAMP.amethyst, { t: 1 }));
      }
    // Stachelkrone: sieben Glasnadeln strahlen vom Hinterleib nach oben
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI * (0.14 + 0.12 * k),
        len = k % 2 ? 24 : 28,
        hh = sprSpike(x, y, Math.cos(a) * 13, -7 + Math.sin(a) * 11, Math.cos(a) * len, -7 + Math.sin(a) * (len - 2), 3.4, 11);
      if (hh) best = Un(best, hh < 3 ? { h: hh + 9, c: HOWL_COL.tooth } : Pt(hh + 8, RAMP.amethyst, { t: 1 }));
    }
    // Kieferklauen: groß, sichelförmig nach innen, Innenkante gezahnt
    for (const s of [-1, 1]) {
      const cl = sprLimb(x, y, [[s * 6, 18], [s * 10.5, 24], [s * 7, 30], [s * 2, 31.5]], 3.4, 6, 0.2);
      if (cl) {
        const inner = x * s < 7.5 && cl.h < 4 && Math.floor(y * 1.4) % 2 == 0;
        best = Un(best, inner ? { h: cl.h + 7, c: HOWL_COL.tooth } : Pt(cl.h + 6, RAMP.amethyst, { t: cl.t > 0.7 ? 2 : 0 }));
      }
    }
    // Kopfbrust: bleiches Fleisch mit acht Augen in zwei Reihen, darunter ein kleiner Schlund
    const th = ell(x, y, 0, 13, 11, 8.5, 10);
    if (th) {
      const maw = howlMaw(x, y, 0, 18.5, 4.2, 2.6, th + 2, 10);
      if (maw) return maw;
      for (const [ex, ey, er] of [
        [-3, 14.5, 1.6], [3, 14.5, 1.6], [-6.4, 12.8, 1.2], [6.4, 12.8, 1.2],
        [-1.8, 11, 1], [1.8, 11, 1], [-4.6, 10, 0.8], [4.6, 10, 0.8]
      ]) {
        const d = Math.hypot(x - ex, y - ey);
        if (d < er) return { h: th + 1, c: d < er * 0.45 ? '#ffffff' : HOWL_COL.throat };
        if (d < er + 0.5) return { h: th + 0.8, c: HOWL_COL.scar }; // dunkler Augenrand
      }
      // Kopfbrust aus dunklem, faltigem Fleisch (die Augen sollen leuchten), Falten bleich
      if (howlFold(x / 11, (y - 13) / 9, 12, 0.8)) best = Un(best, Pt(th + 3, RAMP.howlSkin, { t: 0 }));
      else best = Un(best, Pt(th + 3, RAMP.howlGum, { t: y < 10 ? 0 : -1 }));
    }
    // Hinterleib: facettierter Amethyst mit Glasdornen
    const ab = ell(x, y, 0, -6, 20, 16, 14);
    if (ab) {
      const f = artFacet(x / 20, (y + 6) / 16, 7, 1, 0.3),
        cell = artCell(x / 20, (y + 6) / 16, 0.45, 7),
        crack = cell.e < 0.05;
      if (open) {
        const r = Math.hypot(x / 9, (y + 6) / 8);
        if (r < 1) return { h: ab + 4, c: r < 0.4 ? '#ffffff' : r < 0.7 ? '#ffd8f8' : HOWL_COL.throat };
        if (crack) return { h: ab + 4, c: HOWL_COL.throat };
        return Un(best, Pt(ab + 3, RAMP.howlGum, { t: 1 }));
      }
      // Kleine Glasdornen brechen entlang der Facettengrate heraus
      if (cell.e < 0.09 && hash(Math.floor(x * 0.7 + 50), Math.floor(y * 0.7 + 50)) > 0.8) return { h: ab + 6, c: HOWL_COL.tooth };
      if (crack) return Un(best, Pt(ab + 2, RAMP.howlGum, { t: 1 }));
      return Un(best, Pt(ab + 3 + f * 3, RAMP.amethyst, { t: cell.id > 0.7 ? 0 : -1 }));
    }
    return best;
  };
  SP.en_weaverY = echoArtPx(88, 64, weaver(0));
  SP.en_weaverOpenY = echoArtPx(88, 64, weaver(1));
}

/**
 * Glockenwurm leicht angeglichen (ab v0.5.38): Die Wurmglieder zeigen zwischen Kristallplatte und Rückendorn
 * bleiches, faltiges Fleisch wie die Schreier, der Kopf ist augenlos (zugewachsene Höhle) und sein Maul trägt
 * Glaszähne vor einer glühenden Kehle. Überschreibt SP.bellSeg und SP.bellHead aus js/echoart.js; Größen, Lage und
 * Drehung bleiben gleich (die Trefferzonen des Bosses hängen ohnehin nur an der Glocke).
 */
function buildHowlBell() {
  // Wurmglied (in 16er-Maßen entworfen, auf 20 x 20 vergrößert)
  SP.bellSeg = echoArtPx(20, 20, (x0, y0) => {
    const x = x0 / 1.25,
      y = y0 / 1.25;
    const sp = sprSpike(x, y, 0, -4, 0, -8, 2.4, 4);
    if (sp) return sp < 1.4 ? { h: sp + 6, c: HOWL_COL.tooth } : Pt(sp + 6, RAMP.amethyst, { t: 1 });
    const b = ell(x, y, 0, 0.5, 7, 6.5, 7);
    if (!b) return null;
    const plate = echoArtGem(x, y, 0, -0.8, 3.6, 4);
    if (plate) return Pt(b + plate * 0.5, RAMP.amethyst, { t: plate > 2.5 ? 1 : 0 });
    // dunkle Fuge rund um die Platte, wo das Fleisch an den Kristall stößt
    if (echoArtGem(x, y, 0, -0.8, 4.4, 4)) return { h: b, c: HOWL_COL.scar };
    return howlSkin(x / 7, y / 7, b, 13, y > 3 ? -1 : 0);
  });

  // Kopf (blickt nach rechts, in 24er-Maßen entworfen, auf 32 x 32 vergrößert): Kristallhörner wie bisher,
  // bleicher, faltiger Schädel ohne Augen, Maul mit Glaszähnen und glühender Kehle
  SP.bellHead = echoArtPx(32, 32, (x0, y0) => {
    const x = x0 / 1.33,
      y = y0 / 1.33;
    let best = null;
    for (const [ax, ay, bx, by] of [
      [-3, -5, -11, -11],
      [1, -6, -4, -12],
      [-6, -3, -12, -5],
      [-2, 5, -9, 10]
    ]) {
      const hr = sprSpike(x, y, ax, ay, bx, by, 2.4, 5);
      if (hr) best = Un(best, hr < 1.6 ? { h: hr + 6, c: HOWL_COL.tooth } : Pt(hr + 5, RAMP.amethyst, { t: 1 }));
    }
    const skull = ell(x, y, -1, 0, 10.5, 7.5, 9);
    if (!skull) return best;
    // Maul: Keil nach rechts, Zahnreihen oben und unten, hinten glüht die Kehle
    if (x > 1 && Math.abs(y - 1) < (x - 1) * 0.6) {
      const edge = (x - 1) * 0.6 - Math.abs(y - 1);
      if (edge < 1.3 && Math.floor(x * 1.2) % 2 == 0) return { h: skull, c: HOWL_COL.tooth };
      if (x < 4.5) return { h: skull - 3, c: x < 3 ? HOWL_COL.throatHot : HOWL_COL.throat };
      return { h: skull - 3, c: HOWL_COL.throatDeep };
    }
    const sc = howlScar(x, y, -1, -3, 2.4, skull);
    if (sc) return sc;
    return Un(best, howlSkin(x / 10, y / 8, skull, 14, y < 0 ? 1 : 0));
  });
}

buildHowlSprites();
buildHowlBell();

/* ---------- 3. Bewegte Zusätze (nur Zeichnen, aus drawEnemy und js/echo.js) ---------- */

/** Wie weit der aktuelle Schlag der Grotte schon zurückliegt: 0 direkt auf dem Schlag, gegen 1 kurz vor dem nächsten. */
const howlBeatT = () => (typeof G != 'undefined' && G && G.ech && typeof ECHO_BEAT != 'undefined' ? (G.ech.clock % ECHO_BEAT) / ECHO_BEAT : (tt * 1.6) % 1);

/**
 * Kehle im Takt: Glühen am Maul (x, y) mit Radius r, auf dem Schlag hell und dann abklingend; dazu ein dünner
 * Schallring, der vom Maul wegläuft. s = Versatz je Gegner (nicht alle im Gleichtakt), ring = mit Schallring.
 */
function howlThroat(x, y, r, s, ring = true) {
  const p = (howlBeatT() + s * 0.25) % 1,
    k = 1 - p;
  gxGlow(x, y, r, HOWL_COL.throat, 0.18 + 0.4 * k * k);
  if (ring && p < 0.6) gxRing(x, y, 2 + p * r * 1.4, 2 + p * r * 1.4, HOWL_COL.ring, 0.35 * (1 - p / 0.6));
}

/**
 * Bewegtes zu einem Schreier in der Echogrotte: e = Gegner, x/y = Mitte in Spielpixeln.
 * Leuchten über gxGlow fällt bei "Klassisch" weg; die Ringe bleiben als feine Linie.
 */
function howlFx(e, x, y) {
  if (!howlOn()) return;
  const s = Math.floor(e.x * 0.013 + e.y * 0.007) % 2;
  switch (e.k) {
    case 'spore':
      howlThroat(x, y + 0.5, 7, s);
      break;
    case 'jelly':
      howlThroat(x, y + 3, 8, s);
      break;
    case 'dart':
      howlThroat(x + Math.cos(e.ang) * 3, y + Math.sin(e.ang) * 3, 5, s, false);
      break;
    case 'mini':
      howlThroat(x, y + 0.5, 4, s, false);
      break;
    case 'split':
      // Die sechs kleinen Mäuler schreien nacheinander
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU + 0.4;
        if (Math.sin(tt * 3 + j * 2.1 + s * 3) > 0.7) gxGlow(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4, HOWL_COL.throat, 0.6);
      }
      break;
    case 'fork':
      howlThroat(x, y + 3.5, 6, s);
      break;
    case 'snail':
      if (!(e.soft > 0)) howlThroat(x, y + 4, 6, s, false);
      break;
    case 'flutter':
      howlThroat(x, y + 1, 5, s, false);
      break;
  }
}

/* ---------- 4. Abschuss: der letzte Schrei ---------- */

/**
 * Ein Schreier stirbt mit einem letzten Schrei (ab v0.5.38, statt Feuerball): rosa-weißer Aufblitz, drei
 * Schallringe nacheinander (verschieden groß und lang), ein Schauer aus Amethystsplittern, bleiche Fleischbrocken
 * und ein violetter Staubschleier. n = Stärke wie bei pfxExplosion, big = großer Gegner.
 */
function pfxHowl(x, y, n, big) {
  pfxFlash(x, y, big ? 12 : 7, '#ffe4fa', 0.08);
  pfxRing(x, y, big ? 14 : 8, '#ffffff', 0.22);
  pfxRing(x, y, big ? 26 : 15, HOWL_COL.ring, 0.42);
  pfxRing(x, y, big ? 40 : 24, HOWL_COL.throat, 0.65);
  // Amethystsplitter: schnell, fallen schwer
  for (let i = pfxN(n * 0.8); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(40, big ? 250 : 160));
    pfxAdd(PK.DROP, x, y, vx, vy, R(0.35, big ? 0.9 : 0.6), {
      c: Math.random() < 0.3 ? HOWL_COL.tooth : Math.random() < 0.5 ? '#c89aff' : '#9070c8',
      g: PFX_CFG.sparkGrav,
      d: 1.6,
      s: Math.random() < (big ? 0.45 : 0.2) ? 2 : 1
    });
  }
  // Bleiche Fleischbrocken; frisch glühen sie rosa statt orange (hc)
  for (let i = pfxN(big ? 4 + n / 8 : 2); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(50, big ? 200 : 130));
    pfxAdd(PK.DEBRIS, x, y, vx, vy, R(0.6, 1) * (big ? 1.3 : 0.9), {
      c: 'debrisY',
      f: (Math.random() * 4) | 0,
      s: R(0.6, 1.1),
      d: 1.4,
      w: R(-9, 9),
      hc: HOWL_COL.throat,
      drift: PFX_CFG.scroll
    });
  }
  // Violetter Staub, der langsam stehen bleibt
  for (let i = pfxN(big ? 5 : 3); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(10, big ? 50 : 28));
    pfxAdd(PK.SMOKE, x + R(-5, 5), y + R(-5, 5), vx, vy, R(0.8, big ? 1.5 : 1.1), {
      c: Math.random() < 0.4 ? '#8a6aa8' : '#4e3a64',
      s: (big ? 1.3 : 0.85) * R(0.8, 1.2),
      d: 2,
      w: R(-0.4, 0.4),
      a: R(0.45, 0.7),
      drift: PFX_CFG.scroll
    });
  }
}

/* ---------- 5. Klänge der Grotte (Musik lv9 in js/echoart.js, ab v0.5.40) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.howlDrip = 0.16;
MIX.howlClick = 0.14;
MIX.howlCry = 0.2;
MIX.howlThroat = 0.2;

/**
 * Ein Tropfen fällt ins Wasser: kurzer Sinus, der nach oben schnalzt ("plink"), dazu zwei leisere Wiederholungen
 * im Hall, als käme das Geräusch von den Höhlenwänden zurück. t = Zeit, f = Grundton, vol = Lautstärke.
 */
function howlPlink(t, f, vol) {
  for (let k = 0; k < 3; k++) {
    const tk = t + k * 0.29,
      vk = vol * [1, 0.35, 0.14][k];
    tone(f, tk, 0.07, 'sine', vk, k ? bellG : drumG, f * 2.1, 0.002);
    tone(f * 3.1, tk, 0.03, 'sine', vk * 0.3, bellG, 0, 0.001);
  }
}

/** Ein Klick der blinden Jäger: winziger, harter Rauschknack mit einem hohen Glasoberton. */
function howlTick(t, vol, f) {
  noise(t, 0.008, vol * 1.4, 'highpass', 5200, drumG);
  tone(f, t, 0.02, 'sine', vol * 0.6, bellG, 0, 0.001);
}

/**
 * Ein Schrei aus der Ferne: Sägezahn mit Vibrato, der von hoch nach tief gleitet, durch zwei Formantfilter
 * ("Aaah"), schwillt an und verhallt. f0/f1 = Start- und Zieltonhöhe, len = Länge, vol = Lautstärke.
 */
function howlVoice(t, f0, f1, len, vol) {
  const o = AC.createOscillator(),
    vib = AC.createOscillator(),
    vg = AC.createGain(),
    g = AC.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + len);
  // Vibrato: zittert schneller, je länger der Schrei dauert
  vib.frequency.setValueAtTime(4.5, t);
  vib.frequency.linearRampToValueAtTime(7.5, t + len);
  vg.gain.value = f0 * 0.018;
  vib.connect(vg);
  vg.connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + len * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  for (const [fq, q, k] of [[780, 7, 1], [1220, 9, 0.6], [2600, 12, 0.25]]) {
    const f = AC.createBiquadFilter(),
      fg = AC.createGain();
    f.type = 'bandpass';
    f.frequency.value = fq;
    f.Q.value = q;
    fg.gain.value = k;
    o.connect(f);
    f.connect(fg);
    fg.connect(g);
  }
  g.connect(bellG); // fern: fast nur Hall
  g.connect(padF);
  o.start(t);
  vib.start(t);
  o.stop(t + len + 0.05);
  vib.stop(t + len + 0.05);
}

/**
 * Neue Instrumente der Echogrotte (über INSTR_EXT in playStep, je Sechzehntel):
 * howlDrip    Wasser tropft: ein bis zwei Tropfen je Takt an zufälligen Stellen, in Tönen der Tonart, mit Echo
 * howlClick   Klickfolgen der blinden Jäger: jeden zweiten Takt auf der Vier sechs bis neun Klicks, die immer
 *             dichter werden (wie eine Fledermaus kurz vor dem Zugriff), eine halbe Sekunde später kommt die Folge
 *             leiser und dumpfer als Echo zurück
 * howlThroat  ein Schlund knurrt: auf der Eins ein tiefes, raues Grollen, auf der Drei atmet er hörbar ein
 * howlCry     ferne Schreie ohne Worte: alle vier Takte heult eine Stimme lang abwärts, kurz danach antwortet eine
 *             zweite einen Halbton darüber (reibt sich am ersten Schrei)
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, root, MX } = c;

  if (on('howlDrip')) {
    // Stellen der Tropfen in diesem Takt: fest aus der Taktnummer, damit sich der Loop gleich anhört
    const a = Math.floor(hash(barNo, 201) * 16),
      b = Math.floor(hash(barNo, 202) * 16);
    if (st == a || (st == b && hash(barNo, 203) > 0.45)) {
      const steps = [0, 1, 4, 6, 7, 10]; // Cis, D, E, Fis, Gis, H (Phrygisch)
      howlPlink(t, mtof(root + 36 + steps[Math.floor(hash(barNo * 16 + st, 204) * steps.length)]), MX.howlDrip);
    }
  }

  if (on('howlClick') && barNo % 2 == 1 && st == 12) {
    const n = 6 + Math.floor(hash(barNo, 211) * 4),
      f = 3400 + hash(barNo, 212) * 900;
    let tt0 = t,
      gap = dur * 0.55;
    for (let i = 0; i < n; i++) {
      howlTick(tt0, MX.howlClick, f);
      howlTick(tt0 + barLen * 0.22, MX.howlClick * 0.3, f * 0.7); // Echo von der Höhlenwand
      tt0 += gap;
      gap *= 0.78; // Klicks rücken immer dichter
    }
  }

  if (on('howlThroat')) {
    if (st == 0) {
      // Grollen: zwei tiefe Sägezähne, leicht gegeneinander verstimmt, gedämpft; dazu raues Rauschen
      for (const f of [mtof(root - 24), mtof(root - 24) * 1.03])
        tone(f, t, barLen * 0.45, 'sawtooth', MX.howlThroat * 0.5, bassF, f * 0.85, 0.05);
      noise(t, barLen * 0.35, MX.howlThroat * 0.35, 'lowpass', 260, bassF);
    }
    if (st == 8) noise(t, barLen * 0.3, MX.howlThroat * 0.22, 'bandpass', 700, padF); // Einatmen
  }

  if (on('howlCry') && barNo % 4 == 1 && st == 4) {
    const len = barLen * 1.4;
    howlVoice(t, mtof(root + 19), mtof(root + 10), len, MX.howlCry);
    howlVoice(t + barLen * 0.5, mtof(root + 20), mtof(root + 12), len * 0.8, MX.howlCry * 0.7);
  }
});

/* ---------- Boss-Thema des Glockenwurms (ab v0.6.38, Teilwechsel in js/bell.js) ---------- */

// Lautstärke der neuen Klangfarbe (Abmischung wie die übrigen Instrumente in MIX)
MIX.howlKnell = 0.07;

/**
 * Instrument des Glockenwurm-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * howlKnell  Totenglocke im Grottentakt: Das Thema läuft mit 144 BPM, der Klöppel schwingt mit 96 BPM, also schlägt
 *            die Glocke alle sechs Sechzehntel (drei Glockenschläge auf zwei Takte-Viertel). Der Abstand passt erst
 *            nach drei Takten wieder auf die Eins, darum sind alle Teile des Themas ein Vielfaches von drei Takten
 *            lang. Abwechselnd ein voller und ein leiserer Schlag (Klöppel links und rechts), Grundton mit
 *            unharmonischen Obertönen; mit dem Doppel-Kick (Teil 3) klingt eine Oktave tiefer mit.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, barLen, barNo, root, MX } = c;
  const step = barNo * 16 + st;
  if (!on('howlKnell') || step % 6) return;
  const f = mtof(root + 12),
    k = (step / 6) % 2 ? 0.65 : 1, // Klöppel links/rechts
    v = MX.howlKnell * k;
  tone(f, t, barLen * 0.7, 'sine', v, bellG, 0, 0.003);
  tone(f * 2.02, t, barLen * 0.45, 'sine', v * 0.45, bellG, 0, 0.002);
  tone(f * 2.76, t, barLen * 0.3, 'sine', v * 0.3, bellG, 0, 0.002);
  tone(f * 4.07, t, barLen * 0.15, 'sine', v * 0.15, bellG, 0, 0.002);
  noise(t, 0.02, v * 0.6, 'bandpass', 2400, drumG); // Anschlag des Klöppels
  if (on('kick8')) tone(f / 2, t, barLen * 0.8, 'sine', v * 0.9, bellG, 0, 0.004); // Totenglocke, tiefer
});

/*
 * Boss-Thema Glockenwurm 'boss_bell': Cis-Phrygisch wie die Echogrotte (das D gibt die Beklemmung), durchgehend
 * 144 BPM, damit die Glocke im Grottentakt (96 BPM) bleibt; die Steigerung kommt aus der Dichte. Das Leitmotiv
 * C#–D–C# liegt auf den Glockenschlägen und läuft in Dreitaktbögen gegen den Takt. Teil 1 läutet (Glocke, Tropfen,
 * Klicken), Teil 2 ist der Kanon (Schlund, Kristallstäbe, Chor, Motiv höher), Teil 3 die Totenglocke: tiefer,
 * Doppel-Kick, Schreie, Blech.
 */
bossSongAdd('boss_bell', {
  lead: 'sawtooth',
  cut: 1900,
  stages: [
    { bpm: 144, order: [0, 1] },
    { bpm: 144, order: [2, 3] },
    { bpm: 144, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Läuten: das Motiv auf den Glockenschlägen
    {
      ch: 'C#m D C#m',
      play: 'kick bass howlKnell howlDrip hat lead',
      mel: 'C#5 - D5 - C#5 - G#4 - | - - . . C#5 - D5 - | E5 - D5 - C#5 - - -'
    },
    {
      ch: 'C#m D C#m A F#m G# C#m D C#m',
      play: 'kick snareHalf hat bass16 howlKnell howlDrip howlClick toll pad lead',
      mel:
        'C#5 - D5 - C#5 - G#4 - | - - . . C#5 - D5 - | E5 - D5 - C#5 - - - |' +
        'E5 - F#5 - E5 - C#5 - | - - . . A4 - B4 - | C5 - D#5 - G#5 - - - |' +
        'C#5 - D5 - C#5 - G#4 - | - - . . C#5 - D5 - | G#4 - - - C#5 - - -'
    },
    // Teil 2 · Kanon: Schlund, Kristallstäbe und Chor, das Motiv eine Oktave höher
    {
      ch: 'C#m D C#m A F#m G# C#m D C#m',
      play: 'kick snare hat16 bass16 howlKnell howlThroat howlClick crys choir arp16 lead',
      mel:
        'C#6 - D6 - C#6 - G#5 - | - - . . C#6 - D6 - | E6 - D6 - C#6 - - - |' +
        'E6 - F#6 - E6 - C#6 - | - - . . A5 - B5 - | C6 - D#6 - G#6 - - - |' +
        'C#6 - D6 - C#6 - G#5 - | - - . . C#6 - D6 - | G#5 - - - C#6 - - -'
    },
    {
      ch: 'A D G#',
      play: 'kick snare hat16 bass16 howlKnell howlCry choir riser lead',
      mel: 'C#6 - - - B5 - A5 - | D6 - - - - - A5 - | G#5 - - - C6 - D#6 -'
    },
    // Teil 3 · Totenglocke: tiefer Glockenschlag, Doppel-Kick, Schreie und Blech
    {
      ch: 'C#m D C#m A F#m G# C#m D G#',
      play: 'kick8 snare hat16 bass16 howlKnell howlThroat howlCry crys dist stab choir lead',
      mel:
        'C#6 - D6 - C#6 - G#5 - | C#6 - D6 C#6 C#6 - D6 - | E6 - D6 - C#6 - E6 - |' +
        'A6 - F#6 - E6 - C#6 - | F#6 - . . A5 - B5 - | C6 - D#6 - G#6 - - - |' +
        'C#6 - D6 - C#6 - G#5 - | D6 - . . F#6 - A6 - | G#6 - C7 - D#6 - G#6 -'
    },
    {
      ch: 'D G# C#m',
      play: 'kick8 snare hat16 bass16 howlKnell howlCry dist stab choir bell riser lead',
      mel: 'D6 - F#6 - A6 - D6 - | G#6 - - - D#6 - C6 - | C#6 - - - - - - -'
    }
  ]
});
