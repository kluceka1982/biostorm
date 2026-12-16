/* Biostorm · Verschlungene: Gegner der Singularität (ab v0.5.26)
   In der Singularität (void) sehen die normalen Gegner aus wie Brut des Horizontfressers, halb schon vom Loch
   verschlungen: Panzer aus schwarzviolettem Chitin mit hellem Grat, Schlitzaugen mit glühender Iris wie das Auge
   des Horizontfressers, Krallen mit glühenden Spitzen, Saugnäpfe, und an jedem Leib Fäden, die die Gezeitenkraft
   nach oben zum Loch zieht (Spaghettifizierung). Licht kommt nur aus der Akkretionsscheibe (Orange) und als
   violetter Linsenschimmer. Nur Optik: Bildgrößen, Trefferradien und Werte bleiben wie bei der alten Variante,
   darum passen die Trefferzonen weiter zum Bild. Warnzeichen (heller Ring des Kollapssterns, der vor dem Sog
   warnt; Pupille des Linsenauges) bleiben hell und eindeutig.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (Schlitzauge, Kralle, Gezeitenfaden)
   2. Sprites der Variante "X" für Grundgegner (sporeX, jellyX, dartX, splitX, miniX) und Sektor-Gegner
      (en_orbiterX, en_lensX, en_riftX, en_collapsarX), alle als austauschbare PNGs in assets/manifest.js
   3. Bewegte Zusätze (spagFx): Gezeitenfäden, die nach oben flattern, glimmende Augen
   4. Klänge des Lochs für die Musik lv7 (ab v0.5.27): saugender Drone, verzerrter Herzschlag, Gezeitenrauschen,
      Rotverschiebung (spagSuck, spagHeart, spagRush, spagShift über INSTR_EXT)
   Den Abschuss als Implosion mit Gezeitenfäden zeichnet pfxCrush (js/particles.js, Material 'crush' in explode).

   Haken: nestSpr() (js/nestart.js) wählt in der Singularität die Variante X; drawEnemy (js/render.js) und die
   Zeichenfunktion der Singularität (js/void.js) rufen danach spagFx(). Alle anderen Sektoren behalten ihre Gegner.
   Geladen nach js/smeltart.js (braucht mkSpr, Pt, Un, ell, rot, vnoise, hash, sprSpike aus js/sprites.js und
   artGlow, artCell, artFacet aus js/sectorart.js). Globale Namen beginnen mit spag/SPAG_ (void* gehört js/void.js,
   hor* dem Horizontfresser). Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Chitin der Verschlungenen: fast schwarz mit violettem Stich; die hellen Stufen bleiben kräftig genug, dass die
// Gegner vor dem schwarzen Boden als Umriss lesbar sind (Grat und Licht von oben links)
RAMP.spagHide = ['#030108', '#0a0619', '#160f30', '#261c4c', '#3e3170', '#6c5ca8'];
RGB.spagHide = RAMP.spagHide.map(rgbOf);

/** Feste Farben: Schlitzaugen (wie das Auge des Horizontfressers), Krallen, Saugnäpfe, Fäden der Qualle. */
const SPAG_COL = {
  iris: '#ffa858', // Iris außen
  irisHot: '#ffe07a', // Iris innen
  irisCore: '#fff4c8',
  lid: '#3c1426', // dunkelroter Lidrand
  pupil: '#05030c', // Schlitzpupille, schwarz wie der Ereignishorizont
  sucker: '#a58ae6', // Ring der Saugnäpfe
  thread: ['#e4d8ff', '#a58ae6', '#6e54c2', '#45318a'], // Gezeitenfäden: unten hell, nach oben verblassend
  tent: ['#6e54c2', '#2a1a4c', '#0e0822'] // Fangfäden der Qualle: oben violett, unten schwarz
};

/** Ist gerade die Singularität aktiv? */
const spagOn = () => typeof PAL != 'undefined' && PAL.th == 'void';

/**
 * Schlitzauge bei (cx, cy), Radius r, Höhe h: schwarze senkrechte Pupille, gelb-orange Iris, dunkelroter Lidrand.
 * Gibt ein Pixel zurück oder null.
 */
function spagEye(u, v, cx, cy, r, h) {
  const du = u - cx,
    dv = v - cy,
    d = Math.hypot(du, dv);
  if (d >= r) return null;
  if (d > r * 0.8) return { h: h + 0.5, c: SPAG_COL.lid };
  if (Math.abs(du) < r * 0.16 * (1 - Math.abs(dv) / r) + r * 0.04) return { h: h + 1, c: SPAG_COL.pupil };
  return { h: h + 1, c: d < r * 0.35 ? SPAG_COL.irisCore : d < r * 0.6 ? SPAG_COL.irisHot : SPAG_COL.iris };
}

/** Kralle von (x0, y0) zur Spitze (x1, y1), halbe Breite wd: Chitin mit hellem Grat, die Spitze glüht orange. */
function spagClaw(u, v, x0, y0, x1, y1, wd, hh) {
  const sp = sprSpike(u, v, x0, y0, x1, y1, wd, hh);
  if (!sp) return null;
  const tip = Math.hypot(u - x1, v - y1) < Math.hypot(x1 - x0, y1 - y0) * 0.3;
  return tip ? { h: sp + 1, c: artGlow(0.8) } : Pt(sp + 1, RAMP.spagHide, { t: 1 });
}

/**
 * Gezeitenfaden: dünne Linie bei u = x, die von v0 nach oben bis v1 läuft (v1 < v0) und dabei verblasst.
 * Liefert ein Pixel oder null. Zeigt, dass das Loch (oben) an dem Wesen zerrt.
 */
function spagThread(u, v, x, v0, v1, wd = 0.07) {
  if (v > v0 || v < v1) return null;
  const k = (v0 - v) / (v0 - v1); // 0 am Leib, 1 am Ende
  if (Math.abs(u - x - k * k * 0.06) > wd * (1 - k * 0.5)) return null;
  return { h: 1, c: SPAG_COL.thread[Math.min(3, Math.floor(k * 4))] };
}

/** Chitinpanzer in Platten (Zellgröße s): Fugen dunkel, Platten mit Licht von oben links. */
function spagPlate(u, v, h, s, seed) {
  const c = artCell(u, v, s, seed);
  if (c.e < 0.06) return Pt(h - 0.4, RAMP.spagHide, { t: -2 });
  return Pt(h + c.e * 2, RAMP.spagHide, { t: (v < -0.2 ? 1 : 0) + (c.id > 0.75 ? 1 : 0) - (u > 0.4 ? 1 : 0) });
}

/* ---------- 2. Sprites der Variante X ---------- */

/** Erzeugt die Sprites der Verschlungenen. Gleiche Bildgrößen wie Variante B bzw. die alten Sektor-Sprites. */
function buildSpagSprites() {
  // Spore: schwarze Chitinkugel mit einem Schlitzauge, oben reißen drei Gezeitenfäden zum Loch hinauf
  SP.sporeX = mkSpr(12, 12, (u, v) => {
    for (const x of [-0.32, 0, 0.32]) {
      const t = spagThread(u, v, x, -0.45, -0.98);
      if (t) return t;
    }
    // zwei Krallen unten
    for (const s of [-1, 1]) {
      const cl = spagClaw(u, v, s * 0.3, 0.45, s * 0.55, 0.95, 0.12, 3);
      if (cl) return cl;
    }
    const body = ell(u, v, 0, 0.12, 0.62, 0.62, 5);
    if (!body) return null;
    return spagEye(u, v, 0, 0.12, 0.34, body) || Pt(body, RAMP.spagHide, { t: v < -0.1 ? 1 : u > 0.3 ? -1 : 0 });
  });

  // Qualle: Glocke aus Chitinplatten; von unten blickt man in einen kleinen Ereignishorizont (schwarzer Kern mit
  // orangem Photonenring), am Saum hängen Krallen. Die Fangfäden zeichnet drawEnemy (Farben SPAG_COL.tent).
  SP.jellyX = mkSpr(18, 14, (u, v) => {
    if (v > 0.45) return null;
    // Krallenkranz am Saum
    if (v > 0.22 && Math.abs((((u + 1) * 3.5) % 1) - 0.5) < 0.12 * (0.45 - v) * 6) return { h: 4, c: v > 0.38 ? artGlow(0.75) : RAMP.spagHide[4] };
    const bell = ell(u, v, 0, 0.45, 0.98, 1.35, 7);
    if (!bell) return null;
    const r = Math.hypot(u, (v - 0.05) * 1.3);
    if (r < 0.16) return { h: bell, c: SPAG_COL.pupil }; // kleiner Schlund
    if (r < 0.26) return { h: bell + 0.5, c: r < 0.21 ? '#fff0cc' : SPAG_COL.iris }; // Photonenring
    if (r < 0.34) return { h: bell, c: '#45318a' }; // Linsenhof
    return spagPlate(u, v, bell, 0.5, 4);
  });

  // Pfeil (16 Drehungen, Spitze bei +u): Krallensplitter aus Chitin, vorn glühend, ein Schlitzauge, zwei
  // Widerhaken nach hinten, hinten ziehen zwei Gezeitenfäden aus
  SP.dartX = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      const eye = spagEye(u, v, 0.15, 0, 0.17, 5);
      if (eye) return eye;
      for (const s of [-1, 1]) {
        const barb = spagClaw(u, v, -0.1, s * 0.15, -0.75, s * 0.7, 0.18, 3);
        if (barb) return barb;
        // Gezeitenfäden nach hinten (gegen die Flugrichtung)
        if (u < -0.4 && u > -0.98 && Math.abs(v - s * 0.12) < 0.05) return { h: 1, c: SPAG_COL.thread[u < -0.75 ? 3 : 1] };
      }
      const blade = 1 - Math.abs(v) / 0.36 - Math.max(0, u - 0.1) / 0.85 - Math.max(0, -u - 0.25) / 0.5;
      if (blade <= 0) return null;
      if (u > 0.65) return { h: 3.5, c: artGlow(0.55 + u * 0.45) }; // glühende Spitze
      return Pt(2 + blade * 4, RAMP.spagHide, { t: v < 0 ? 1 : -1 });
    })
  );

  // Spalter: Kugel aus Chitinplatten, an sechs Stellen öffnet sich ein Schlitzauge (dort sitzen die Jungen),
  // dazwischen kurze Krallen
  SP.splitX = mkSpr(22, 22, (u, v) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4,
        eye = spagEye(u, v, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.17, 9);
      if (eye) return eye;
      const b = a + Math.PI / 6,
        cl = spagClaw(u, v, Math.cos(b) * 0.78, Math.sin(b) * 0.78, Math.cos(b - 0.2) * 1.0, Math.sin(b - 0.2) * 1.0, 0.09, 6);
      if (cl) return cl;
    }
    const body = ell(u, v, 0, 0, 0.88, 0.88, 10);
    return body ? spagPlate(u, v, body, 0.42, 7) : null;
  });

  // Junges (aus dem Spalter): kleiner Augapfel mit Schlitz und zwei Krällchen
  SP.miniX = mkSpr(8, 8, (u, v) => {
    const au = Math.abs(u);
    if (sprSpike(au, v, 0.35, 0.35, 0.8, 0.95, 0.2, 3)) return { h: 4, c: artGlow(0.7) };
    const body = ell(u, v, 0, -0.05, 0.85, 0.85, 4);
    if (!body) return null;
    return spagEye(u, v, 0, -0.1, 0.45, body) || Pt(body, RAMP.spagHide, { t: v < -0.3 ? 1 : 0 });
  });

  // Umkreiser: Chitinkugel mit Schlitzauge; statt des Planetenrings kreist eine schräge Akkretionsscheibe
  // (vorne über der Kugel, hinten dahinter), heiß im Kern, außen violett
  SP.en_orbiterX = mkSpr(14, 14, (u, v) => {
    const [p, q] = rot(u, v, 0.45),
      ring = Math.hypot(p, q * 3.2);
    const ball = ell(u, v, 0, 0, 0.55, 0.55, 6);
    if (Math.abs(ring - 0.8) < 0.14 && (q > 0 || !ball)) {
      const k = Math.abs(ring - 0.8);
      return { h: (ball || 2) + 2, c: k < 0.05 ? '#fff0cc' : k < 0.1 ? SPAG_COL.iris : '#7a2636' };
    }
    if (!ball) return null;
    return spagEye(u, v, 0, 0, 0.3, ball) || Pt(ball, RAMP.spagHide, { t: v < -0.2 ? 1 : 0 });
  });

  // Linsenauge: großes Auge des Horizontfressers in einer Fassung aus acht Krallen; um die Iris liegt ein Ring
  // aus verbogenem Licht (Linse). Die Schlitzpupille bleibt das Ziel, darum hell umrandet.
  SP.en_lensX = mkSpr(18, 18, (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u);
    // Krallen der Fassung: acht, leicht im Drehsinn gebogen, Spitzen glühen
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * TAU,
        cl = spagClaw(u, v, Math.cos(a0) * 0.72, Math.sin(a0) * 0.72, Math.cos(a0 - 0.3) * 0.99, Math.sin(a0 - 0.3) * 0.99, 0.13, 6);
      if (cl) return cl;
    }
    if (r > 0.8) return null;
    if (r > 0.68) return Pt(5, RAMP.spagHide, { t: v < 0 ? 1 : -1 }); // Lid
    if (Math.hypot(u + 0.25, v + 0.3) < 0.09) return { h: 8, c: '#ffffff' }; // Glanzlicht
    if (r > 0.5) {
      const band = Math.sin(r * 30 - a * 2) > 0.4; // verbogenes Licht
      return { h: 6, c: band ? '#a58ae6' : '#271a4c' };
    }
    return spagEye(u, v, 0, 0, 0.5, 6);
  });

  // Riftling: Rautensplitter, der als Maul aufklafft; im Spalt Sterne auf Schwarz, an den Rändern Zähne,
  // die Kanten glühen orange (Scheibenlicht) statt violett
  SP.en_riftX = mkSpr(16, 16, (u, v) => {
    const f = artFacet(u, v * 0.8, 4, 0.98, 0);
    if (f <= 0) return null;
    const mid = 0.18 * Math.sin(u * 9),
      gap = Math.abs(v - mid);
    if (gap < 0.2 && f > 0.1) {
      // Zähne: Dreiecke von oben und unten in den Spalt
      const tooth = Math.abs((((u + 1) * 5) % 1) - 0.5) < 0.25 * (1 - (gap / 0.2));
      if (tooth && gap > 0.06) return { h: f * 8 + 1, c: '#e8e0d0' };
      return { h: f * 8, c: hash(Math.floor(u * 30), Math.floor(v * 30)) > 0.92 ? '#e4d8ff' : SPAG_COL.pupil };
    }
    if (f < 0.1) return { h: f * 8 + 1, c: v > 0 ? SPAG_COL.iris : '#a58ae6' };
    return Pt(f * 9, RAMP.spagHide, { t: u + v < 0 ? 1 : -1 });
  });

  // Kollapsstern: schwerer schwarzer Kern, heller Ring (warnt vor dem Sog, bleibt hell), vier gebogene Krallen
  SP.en_collapsarX = mkSpr(16, 16, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.3) return { h: 6, c: r < 0.22 ? SPAG_COL.pupil : '#3c1426' };
    if (Math.abs(r - 0.42) < 0.1) return { h: 5, c: r < 0.4 ? '#fff0cc' : SPAG_COL.iris };
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * TAU + Math.PI / 4,
        cl = spagClaw(u, v, Math.cos(a0) * 0.48, Math.sin(a0) * 0.48, Math.cos(a0 + 0.55) * 0.98, Math.sin(a0 + 0.55) * 0.98, 0.16, 4);
      if (cl) return cl;
    }
    return null;
  });
}
buildSpagSprites();

/* ---------- 3. Bewegte Zusätze (nur Zeichnen, aus drawEnemy und der Zeichenfunktion in js/void.js) ---------- */

/**
 * Bewegtes zu einem Gegner in der Singularität: e = Gegner, x/y = Mitte in Spielpixeln.
 * Über jedem Leib flattern zwei, drei Gezeitenfäden nach oben (zum Loch), ihre Länge pulsiert; die Augen der
 * Spalter glimmen nacheinander. Jeder Gegner bekommt über seine Lage einen eigenen Versatz. Leuchten über gxGlow
 * fällt bei "Klassisch" weg; die festen Pixel der Fäden bleiben.
 */
function spagFx(e, x, y) {
  if (!spagOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1,
    half = Math.max(3, (e.r || 10) / 2) * 0.8; // halbe Leibhöhe in Spielpixeln
  // Gezeitenfäden: drei Punkte-Spalten, die nach oben auseinanderlaufen und verblassen
  const n = e.k == 'split' ? 3 : 2;
  for (let f = 0; f < n; f++) {
    const fx = x + (f - (n - 1) / 2) * 3,
      len = 3 + 2.5 * (1 + Math.sin(tt * 3 + s * TAU + f * 2));
    for (let j = 0; j < len; j++) {
      const sway = Math.sin(tt * 5 + j * 0.7 + f + s * 9) * (j / len) * 0.8;
      gxRect(snap(fx + sway), snap(y - half - 1 - j * 1.5), 0.5, 1, SPAG_COL.thread[Math.min(3, (j / 1.5) | 0)], 1 - j / (len + 1));
    }
  }
  switch (e.k) {
    case 'split':
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU + 0.4,
          on = Math.sin(tt * 4 + j * 1.9 + s * 6) > 0.5;
        if (on) gxGlow(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4, SPAG_COL.iris, 0.6);
      }
      break;
    case 'jelly':
      gxGlow(x, y, 8, SPAG_COL.iris, 0.25 + 0.15 * Math.sin(tt * 6 + s * TAU));
      break;
    case 'spore':
    case 'orbiter':
    case 'lens':
      gxGlow(x, y, 5, SPAG_COL.irisHot, 0.25 + 0.15 * Math.sin(tt * 4 + s * TAU));
      break;
  }
}

/* ---------- 4. Klänge des Lochs (Musik lv7 in js/audio.js, ab v0.5.27) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.spagHeart = 0.42;
MIX.spagSuck = 0.05;
MIX.spagRush = 0.09;
MIX.spagShift = 0.018;

/** Verzerrer für den Herzschlag: weiche Sättigung, je Audio-Kontext einmal angelegt (der Export baut eigene). */
let spagDistNode = null;

/** Gibt den Verzerrer des aktuellen Audio-Kontexts zurück, hängt ihn bei Bedarf neu an drumG. */
function spagDist() {
  if (spagDistNode && spagDistNode.context === AC) return spagDistNode;
  const ws = AC.createWaveShaper(),
    n = 1024,
    curve = new Float32Array(n);
  // tanh-Kurve mit starkem Antrieb: der dumpfe Schlag wird rau und knurrend, die Spitzen bleiben begrenzt
  for (let i = 0; i < n; i++) curve[i] = Math.tanh(((i / (n - 1)) * 2 - 1) * 6);
  ws.curve = curve;
  ws.oversample = '2x';
  ws.connect(drumG);
  return (spagDistNode = ws);
}

/**
 * Neue Instrumente der Singularität (über INSTR_EXT in playStep, je Sechzehntel):
 * spagHeart  verzerrter Herzschlag: zwei Schläge je Takt (Lub auf 1 und 3, das schwächere Dub ein Achtel
 *            später), tiefer Sinus, der nach unten gezogen wird, durch den Verzerrer. In manchen Takten
 *            stolpert das Herz: das zweite Lub kommt ein Sechzehntel zu spät (die Zeit dehnt sich am Loch)
 *            oder ein schwacher Extraschlag folgt.
 * spagSuck   saugender Drone über zwei Takte: zwei verstimmte Sägezähne auf Grundton und Quinte, deren Filter
 *            sich langsam öffnet, während die Lautstärke anschwillt und der Ton um einen Halbton nach unten
 *            rutscht; am Ende reißt er abrupt ab, als würde der Klang ins Loch gesogen.
 * spagRush   Gezeitenrauschen: jeden vierten Takt ein langer Rauschschwall, der von hell nach dunkel fällt
 *            (alles stürzt nach innen) und an der Eins abreißt.
 * spagShift  Rotverschiebung: ein hoher, dünner Ton zu Beginn jedes vierten Takts, der über drei Takte langsam
 *            nach unten gleitet wie Licht, das dem Horizont nicht mehr entkommt.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, root, bass, MX } = c;

  if (on('spagHeart')) {
    // Stolpern: in etwa jedem dritten Takt ist der zweite Schlag verschoben oder es folgt ein Extraschlag
    const trip = hash(barNo * 11 + 3, 7),
      late = trip > 0.66,
      extra = trip < 0.22,
      lub = st == 0 || st == (late ? 9 : 8),
      dub = st == 2 || st == (late ? 11 : 10);
    if (lub) {
      tone(72, t, 0.32, 'sine', MX.spagHeart, spagDist(), 30);
      noise(t, 0.06, MX.spagHeart * 0.25, 'lowpass', 400, drumG); // dumpfer Anschlag
    }
    if (dub) tone(58, t, 0.24, 'sine', MX.spagHeart * 0.6, spagDist(), 26);
    if (extra && st == 13) tone(50, t, 0.2, 'sine', MX.spagHeart * 0.35, spagDist(), 24);
  }

  if (on('spagSuck') && barNo % 2 == 0 && st == 0) {
    const len = barLen * 2,
      f = AC.createBiquadFilter(),
      g = AC.createGain();
    f.type = 'lowpass';
    f.Q.value = 6;
    f.frequency.setValueAtTime(110, t);
    f.frequency.exponentialRampToValueAtTime(1100, t + len * 0.95); // öffnet sich langsam
    // Rückwärts-Hüllkurve: anschwellen, ganz am Ende abreißen
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(MX.spagSuck, t + len * 0.94);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    f.connect(g);
    g.connect(bassF);
    for (const [n, det] of [
      [0, 1],
      [0, 1.011],
      [7, 0.994]
    ]) {
      const o = AC.createOscillator(),
        fr = mtof(bass + 12 + n) * det;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(fr, t);
      o.frequency.exponentialRampToValueAtTime(fr * 0.944, t + len); // einen Halbton nach unten gezogen
      o.connect(f);
      o.start(t);
      o.stop(t + len + 0.03);
    }
  }

  if (on('spagRush') && barNo % 4 == 3 && st == 0) sweep(t, barLen, MX.spagRush, 4200, 160, padF);

  if (on('spagShift') && barNo % 4 == 0 && st == 0)
    tone(mtof(root + 43), t, barLen * 3, 'sine', MX.spagShift, bellG, mtof(root + 31), barLen * 0.5);
});

/* ---------- Boss-Thema des Horizontfressers (ab v0.6.38, Teilwechsel in js/horizon.js) ---------- */

// Lautstärke der neuen Klangfarbe (Abmischung wie die übrigen Instrumente in MIX)
MIX.spagDrop = 0.03;

/**
 * Instrument des Horizontfresser-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * spagDrop  Kollaps: am Ende jedes zweiten Takts (letztes Viertel) kippt der Akkord weg, drei Sägezähne stürzen
 *           in einem Viertel eine Oktave nach unten, als würde der Klang hinter den Horizont gerissen.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barNo, root, iv, MX } = c;
  if (!on('spagDrop') || barNo % 2 != 1 || st != 12) return;
  for (const n of iv) {
    const f = mtof(root + 12 + n);
    tone(f, t, dur * 4, 'sawtooth', MX.spagDrop, padF, f * 0.5, 0.005);
  }
});

/*
 * Boss-Thema Horizontfresser 'boss_horizon': G-Phrygisch wie die Singularität. Das Leitmotiv ist eine chromatisch
 * fallende Linie G–F#–F–Es, die ins Loch rutscht, darunter saugt der Drone und stolpert das Herz. Teil 1 ist die
 * Akkretion, Teil 2 der Gezeitensog (Rauschen, Arpeggio, Chor, Motiv höher), Teil 3 der Kollaps: das Motiv in
 * Achteln, und am Ende jedes zweiten Takts stürzt der Akkord eine Oktave weg.
 */
bossSongAdd('boss_horizon', {
  lead: 'sawtooth',
  cut: 1900,
  stages: [
    { bpm: 144, order: [0, 1] },
    { bpm: 152, order: [2, 3] },
    { bpm: 160, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Akkretion: Sog und Herz, die Linie rutscht
    {
      ch: 'Gm Gm Ab Gm',
      play: 'kick bass16 spagSuck spagHeart hat lead',
      mel: 'G5 - F#5 - F5 - Eb5 - | D5 - - - - - . . | G5 - F#5 - F5 - Eb5 - | D5 - - - C5 - D5 -'
    },
    {
      ch: 'Gm Ab Gm Eb Cm Ab Gm D',
      play: 'kick snareHalf hat bass16 spagSuck spagHeart spagShift pad lead',
      mel:
        'G5 - F#5 - F5 - Eb5 - | C5 - - - Ab4 - - - | G5 - F#5 - F5 - Eb5 - | Bb4 - - - G4 - - - |' +
        'C5 - Eb5 - G5 - C6 - | Ab5 - - - Eb5 - C5 - | D5 - G5 - Bb5 - G5 - | F#5 - - - A5 - - -'
    },
    // Teil 2 · Gezeitensog: Rauschen stürzt nach innen, Arpeggio, Chor, Motiv eine Oktave höher
    {
      ch: 'Gm Ab Gm Eb Cm Ab Gm D',
      play: 'kick snare hat16 bass16 spagSuck spagHeart spagRush arp16 choir dist lead',
      mel:
        'G6 - F#6 - F6 - Eb6 - | Ab6 - G6 - Eb6 - C6 - | G6 - F#6 - F6 - Eb6 - | Bb5 - Eb6 - G6 - Bb6 - |' +
        'C6 - Eb6 - G6 - C7 - | Ab6 - G6 - Eb6 - C6 - | D6 - G6 - Bb6 - D7 - | F#6 - - - D6 - A5 -'
    },
    {
      ch: 'Ab Gm Ab D',
      play: 'kick snare hat16 bass16 spagSuck spagHeart spagShift choir stretch riser lead',
      mel: 'Eb6 - D6 - Db6 - C6 - | Bb5 - - - G5 - - - | C6 - B5 - Bb5 - Ab5 - | F#5 - - - - - - -'
    },
    // Teil 3 · Kollaps: das Motiv in Achteln, der Akkord stürzt weg
    {
      ch: 'Gm Ab Gm Eb Cm Ab Eb D',
      play: 'kick8 snare hat16 bass16 spagSuck spagHeart spagRush spagDrop arp16 dist stab choir lead',
      mel:
        'G6 F#6 F6 Eb6 D6 - G6 - | Ab6 G6 F#6 F6 Eb6 - C6 - | G6 F#6 F6 Eb6 D6 - Bb6 - | G6 - Eb6 - Bb5 - G5 - |' +
        'C6 - Eb6 - G6 - C7 - | Ab6 - Eb6 - C6 - Ab5 - | G6 - - - Eb6 - Bb5 - | A5 - D6 - F#6 - A6 -'
    },
    {
      ch: 'Ab Ab D D',
      play: 'kick8 snare hat16 bass16 spagSuck spagHeart spagDrop dist stab choir bell riser lead',
      mel: 'C7 - B6 - Bb6 - Ab6 - | G6 - F#6 - F6 - Eb6 - | D6 - - - A5 - F#5 - | D5 - - - - - - -'
    }
  ]
});
