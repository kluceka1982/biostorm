/* Biostorm · Schmiededämonen: Gegner der Glutschmiede (ab v0.5.22)
   In der Glutschmiede (forge) sehen die normalen Gegner aus wie Brut des Ambossfürsten: fast schwarzer Obsidian
   und angelaufenes Eisen in schroffen Platten, deren Fugen von innen glühen, dazu Hörner, Dornen mit glühenden
   Spitzen, Glutaugen und Mäuler voller Schmiedeglut. Nur Optik: Bildgrößen, Trefferradien und Werte bleiben wie
   bei der alten Variante, darum passen die Trefferzonen weiter zum Bild. Warnzeichen (Sichtfenster des
   Funkenwerfers, weißglühende Schlagfläche der Hammerdrohne) bleiben hell und eindeutig.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (Glutfuge, Horn, Glutauge)
   2. Sprites der Variante "F" für Grundgegner (segF, headF, jellyF, dartF, splitF, miniF) und Sektor-Gegner
      (en_slagF, en_sparkerF, en_magmaF, en_magmaSegF, en_hammerF), alle als austauschbare PNGs in assets/manifest.js
   3. Bewegte Zusätze (smeltFx): flackernde Mäuler, Glutspur der Pfeile, pochende Schlote im Schlackenei
   4. Klänge der Höllenschmiede (ab v0.5.23): Instrumente smeltHammer, smeltChug, smeltBellows für die Musik lv6
   Den Abschuss als Schlacke- und Funkenregen zeichnet pfxSlag (js/particles.js, Material 'slag' in explode).

   Haken: nestSpr() (js/nestart.js) wählt in der Glutschmiede die Variante F; drawEnemy (js/render.js) und die
   Zeichenfunktion der Glutschmiede (js/forge.js) rufen danach smeltFx(). Alle anderen Sektoren behalten ihre Gegner.
   Geladen nach js/abyssart.js (braucht mkSpr, Pt, Un, ell, rot, vnoise, hash, sprSpike aus js/sprites.js und
   artGlow, artCell, artJag aus js/sectorart.js). Globale Namen beginnen mit smelt/SMELT_ (forge* gehört
   js/forge.js). Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Obsidianhaut: fast schwarz mit warmem Stich; die hellen Stufen sind kräftig genug, dass die Gegner vor dem
// dunklen Boden mit seinen Lavaströmen als Umriss lesbar bleiben
RAMP.smeltHide = ['#070404', '#1a100b', '#321e15', '#4e3121', '#7a4e33', '#b07a52'];
RGB.smeltHide = RAMP.smeltHide.map(rgbOf);

/** Feste Farben: Glutaugen, Schlund, Hornspitzen, Schlacketropfen der Glutglocke. */
const SMELT_COL = {
  eye: '#ffb84a', // Glutauge
  eyeHot: '#fff1c4', // weißer Kern
  maw: '#ff7a26', // Schlund
  mawDeep: '#8a2412',
  tooth: '#d8c2a0', // Reißzähne aus angelaufenem Eisen
  tent: ['#ff7a26', '#b3401a', '#4a120a'] // Schlackefäden der Glutglocke: oben heiß, unten erkaltet
};

/** Ist gerade die Glutschmiede aktiv? */
const smeltOn = () => typeof PAL != 'undefined' && PAL.th == 'forge';

/**
 * Obsidianpanzer mit Glutfugen: Platten (Zellgröße s), Fugen glühen; heat 0..1 = wie heiß es innen ist.
 * h = Höhe der Haut. Liefert immer ein Pixel (Fuge glühend, sonst Panzerplatte mit Licht von oben links).
 */
function smeltPlate(u, v, h, s, seed, heat = 0.6) {
  const c = artCell(u, v, s, seed);
  if (c.e < 0.07) return { h: h - 0.4, c: artGlow(heat * (0.7 + c.id * 0.3)) };
  return Pt(h + c.e * 2, RAMP.smeltHide, { t: (v < -0.2 ? 1 : 0) + (c.id > 0.75 ? 1 : 0) - (u > 0.4 ? 1 : 0) });
}

/**
 * Horn von (x0, y0) zur Spitze (x1, y1), halbe Breite wd am Fuß: Eisen mit hellem Grat, die Spitze glüht.
 * Liefert ein Pixel oder null.
 */
function smeltHorn(u, v, x0, y0, x1, y1, wd, hh) {
  const sp = sprSpike(u, v, x0, y0, x1, y1, wd, hh);
  if (!sp) return null;
  // Nähe zur Spitze: dort ist das Horn nur noch dünn (sp klein)
  const tip = Math.hypot(u - x1, v - y1) < Math.hypot(x1 - x0, y1 - y0) * 0.28;
  return tip ? { h: sp + 1, c: artGlow(0.85) } : Pt(sp + 1, RAMP.iron, { t: 1 });
}

/** Glutauge: heller Kern, oranger Ring. Gibt ein Pixel zurück oder null. */
function smeltEye(u, v, cx, cy, r, h) {
  const d = Math.hypot(u - cx, v - cy);
  if (d >= r) return null;
  return { h: h + 1, c: d < r * 0.45 ? SMELT_COL.eyeHot : SMELT_COL.eye };
}

/* ---------- 2. Sprites der Variante F ---------- */

/** Erzeugt die Sprites der Schmiededämonen. Gleiche Bildgrößen wie Variante B bzw. die alten Sektor-Sprites. */
function buildSmeltSprites() {
  // Glutwurm, Segment: Panzerring aus Obsidian mit glühender Quernaht, je Seite ein Dorn mit Glutspitze
  SP.segF = mkSpr(10, 10, (u, v) => {
    const au = Math.abs(u);
    const horn = smeltHorn(au, v, 0.55, -0.05, 0.98, -0.5, 0.16, 4);
    if (horn) return horn;
    const body = ell(u, v, 0, 0, 0.82, 0.9, 5);
    if (!body) return null;
    if (Math.abs(v - 0.15) < 0.09) return { h: body - 0.3, c: artGlow(0.55 + (1 - au) * 0.35) }; // Quernaht
    return Pt(body, RAMP.smeltHide, { t: v < -0.3 ? 1 : au > 0.55 ? -1 : 0 });
  });
  // Glutwurm, Kopf (Maul nach unten): Dämonenschädel mit zwei Hörnern, Glutaugen und einem Schlund voller Glut
  SP.headF = mkSpr(12, 12, (u, v) => {
    const au = Math.abs(u);
    const horn = smeltHorn(au, v, 0.42, -0.45, 0.95, -0.98, 0.2, 5);
    if (horn) return horn;
    const eye = smeltEye(au, v, 0.38, -0.1, 0.16, 6);
    if (eye) return eye;
    // Schlund: glühendes Loch, oben Reißzähne nach unten
    if (ell(u, v, 0, 0.52, 0.5, 0.32, 1) > 0) {
      if (v < 0.42 && Math.abs((((u + 1) * 4) % 1) - 0.5) < 0.22) return { h: 5, c: SMELT_COL.tooth };
      return { h: 2, c: v > 0.6 ? SMELT_COL.eyeHot : SMELT_COL.maw };
    }
    const skull = ell(u, v, 0, 0.05, 0.9, 0.92, 6);
    return skull ? smeltPlate(u, v, skull, 0.55, 3, 0.5) : null;
  });
  // Glutglocke (Qualle): gesprungene Obsidiankuppel wie ein Tiegeldeckel; durch die Risse leuchtet die Schmelze,
  // am Saum ein Kranz kurzer Dornen. Die herabhängenden Schlackefäden zeichnet drawEnemy (Farben SMELT_COL.tent).
  SP.jellyF = mkSpr(18, 14, (u, v) => {
    if (v > 0.45) return null;
    // Dornenkranz am Saum
    if (v > 0.25 && Math.abs((((u + 1) * 3.5) % 1) - 0.5) < 0.14 * (0.45 - v) * 6) return { h: 4, c: artGlow(0.75) };
    const bell = ell(u, v, 0, 0.45, 0.98, 1.35, 7);
    if (!bell) return null;
    if (Math.hypot(u, v + 0.05) < 0.17) return { h: 7.5, c: SMELT_COL.eyeHot }; // Kern
    // Risse strahlen vom Kern aus: hell nahe der Mitte, dunkelrot am Rand
    const a = Math.atan2(v + 0.05, u),
      r = Math.hypot(u, v + 0.05),
      crack = Math.abs(Math.sin(a * 3.5 + vnoise(u * 3, v * 3) * 2.5)) < 0.12 + (1 - r) * 0.06;
    if (crack) return { h: bell, c: artGlow(0.95 - r * 0.7) };
    return Pt(bell, RAMP.smeltHide, { t: v < -0.6 ? 1 : 0 });
  });
  // Glutpfeil (16 Drehungen, Spitze bei +u): Pfeilspitze aus Obsidian mit weißglühender Schneide, Glutauge,
  // nach hinten gezogene Hornflossen
  SP.dartF = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      const eye = smeltEye(u, v, 0.32, 0, 0.12, 5);
      if (eye) return eye;
      // Hornflossen nach hinten außen
      for (const s of [-1, 1]) {
        const horn = smeltHorn(u, v, -0.05, s * 0.2, -0.85, s * 0.78, 0.24, 3);
        if (horn) return horn;
      }
      // Klinge: Rhombus, vorne spitz; die vordere Schneide glüht
      const blade = 1 - Math.abs(v) / 0.4 - Math.max(0, u - 0.1) / 0.85 - Math.max(0, -u - 0.2) / 0.65;
      if (blade <= 0) return null;
      if (blade < 0.25 && u > 0.2) return { h: 3.5, c: artGlow(0.6 + u * 0.4) };
      return Pt(2 + blade * 4, RAMP.smeltHide, { t: v < 0 ? 1 : -1 });
    })
  );
  // Schlackenei (Spalter): gesprungene Kugel aus Schlacke, an den sechs alten Brennpunkten glühende Schlote mit
  // Zahnkranz, dazwischen Glutfugen
  SP.splitF = mkSpr(22, 22, (u, v) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4,
        d = Math.hypot(u - Math.cos(a) * 0.55, v - Math.sin(a) * 0.55);
      if (d < 0.08) return { h: 9.5, c: SMELT_COL.eyeHot };
      if (d < 0.13) return { h: 9.2, c: SMELT_COL.maw };
      if (d < 0.18) return Pt(10, RAMP.iron, { t: 1 }); // Zahnkranz um den Schlot
    }
    const body = ell(u, v, 0, 0, 0.92, 0.92, 10);
    return body ? smeltPlate(u, v, body, 0.42, 7, 0.55) : null;
  });
  // Glutkobold (aus dem Schlackenei): kleiner Klumpen mit zwei Hörnchen und einem Glutauge
  SP.miniF = mkSpr(8, 8, (u, v) => {
    const au = Math.abs(u);
    if (sprSpike(au, v, 0.35, -0.4, 0.8, -0.95, 0.2, 3)) return { h: 4, c: artGlow(0.7) };
    if (Math.hypot(u, v + 0.05) < 0.26) return { h: 4.5, c: Math.hypot(u, v + 0.05) < 0.12 ? SMELT_COL.eyeHot : SMELT_COL.eye };
    return Pt(ell(u, v, 0, 0.05, 0.85, 0.85, 4), RAMP.smeltHide, { t: v < 0 ? 1 : 0 });
  });

  // Schlackenkäfer: Panzer aus Obsidianplatten mit Glutfugen, Dornenreihe auf der Naht, zwei Hörner am Kopf,
  // glühende Zangen (unten)
  SP.en_slagF = mkSpr(18, 16, (u, v) => {
    const au = Math.abs(u);
    // Zangen: gebogene Haken vor dem Kopf, Spitzen glühen
    if (Math.abs(Math.hypot(au - 0.05, v - 0.62) - 0.3) < 0.07 && v > 0.62)
      return v > 0.85 ? { h: 4, c: artGlow(0.8) } : Pt(3, RAMP.iron, { t: 1 });
    // Beine: drei Paare, dornig
    for (const ly of [-0.4, 0, 0.35])
      if (artSegD(au, v, 0.6, ly, 0.98, ly + 0.18) < 0.07) return Pt(2, RAMP.iron, { t: 0 });
    const horn = smeltHorn(au, v, 0.12, 0.45, 0.42, 0.98, 0.1, 5);
    if (horn) return horn;
    const head = ell(u, v, 0, 0.55, 0.32, 0.25, 5),
      shell = ell(u, v, 0, -0.12, 0.72, 0.68, 8);
    if (head > shell) return v > 0.6 && au < 0.18 && au > 0.06 ? { h: head, c: SMELT_COL.eye } : Pt(head, RAMP.iron);
    if (!shell) return null;
    // Dornen auf der Mittelnaht, dazwischen die glühende Naht
    if (au < 0.06) return { h: shell, c: artGlow(0.6 + 0.35 * (1 - Math.abs(v + 0.1))) };
    if (au < 0.16 && Math.abs((((v + 1) * 3.5) % 1) - 0.5) < 0.18) return { h: shell + 1.5, c: artGlow(0.8) };
    return smeltPlate(u, v, shell, 0.38, 5, 0.5);
  });
  // Funkenwerfer: Kessel aus schwarzem Eisen mit Hörnern am Rand und Dornen auf den Kühlrippen; das Sichtfenster
  // auf die Glut im Kessel bleibt das Signal, die Düse unten weißglühend
  SP.en_sparkerF = mkSpr(16, 16, (u, v) => {
    const au = Math.abs(u);
    if (v > 0.35 && v < 0.98 && au < 0.18 + (v - 0.35) * 0.35) {
      if (v > 0.8 && au < 0.1 + (v - 0.35) * 0.3) return { h: 4, c: v > 0.9 ? SMELT_COL.eyeHot : SMELT_COL.eye };
      return Pt(5, RAMP.iron, { t: au > 0.25 ? -1 : 0 });
    }
    const horn = smeltHorn(au, v, 0.5, -0.55, 0.95, -0.98, 0.16, 5);
    if (horn) return horn;
    const body = ell(u, v, 0, -0.15, 0.8, 0.72, 7);
    if (!body) return null;
    const r = Math.hypot(u, v + 0.15);
    if (r < 0.22) return { h: body, c: r < 0.12 ? '#ffd27a' : '#d4481a' }; // Sichtfenster
    if (r < 0.28) return Pt(body + 1, RAMP.iron, { t: 2 }); // Ring ums Fenster
    const fin = Math.abs((((u + 1) * 4.5) % 1) - 0.5) < 0.12 && au > 0.3;
    if (fin && v < -0.3) return { h: body + 1, c: artGlow(0.6) }; // glühende Rippenspitzen oben
    return Pt(body + (fin ? 1 : 0), RAMP.smeltHide, { t: fin ? 1 : v > 0.2 ? -1 : 0 });
  });
  // Lavaschlange: gehörnter Schädel, Glutaugen, aufgerissenes Maul mit Reißzähnen (unten)
  SP.en_magmaF = mkSpr(14, 14, (u, v) => {
    const au = Math.abs(u);
    const horn = smeltHorn(au, v, 0.38, -0.45, 0.92, -0.95, 0.18, 6);
    if (horn) return horn;
    const head = ell(u, v, 0, 0.05, 0.85, 0.9, 7);
    if (!head) return null;
    const eye = smeltEye(au, v, 0.38, 0.1, 0.14, head);
    if (eye) return eye;
    if (v > 0.45 && au < 0.38 - (v - 0.45) * 0.4) {
      if (v < 0.58 && Math.abs((((u + 1) * 4) % 1) - 0.5) < 0.2) return { h: head + 0.5, c: SMELT_COL.tooth };
      return { h: head, c: artGlow(0.6 + v * 0.35) };
    }
    return smeltPlate(u, v, head, 0.5, 6, 0.55);
  });
  // Lavaschlange, Glied: Wirbel aus Obsidian mit glühendem Gürtel und zwei Dornen
  SP.en_magmaSegF = mkSpr(10, 10, (u, v) => {
    const horn = smeltHorn(Math.abs(u), v, 0.5, 0, 0.98, -0.3, 0.16, 4);
    if (horn) return horn;
    const h = ell(u, v, 0, 0, 0.82, 0.88, 6);
    if (!h) return null;
    if (Math.abs(v) < 0.12) return { h, c: artGlow(0.6 + (0.12 - Math.abs(v)) * 3) };
    return smeltPlate(u, v, h, 0.6, 2, 0.4);
  });
  // Hammerdrohne: Rotorring mit Dornen, Schaft, schwerer Hammerkopf mit Dornen an den Seiten; die Schlagfläche
  // unten bleibt weißglühend (Warnung)
  SP.en_hammerF = mkSpr(18, 18, (u, v) => {
    const au = Math.abs(u);
    const headH = artBox(u, v - 0.6, 0.6, 0.3, 7);
    if (headH) {
      if (v > 0.82) return { h: headH, c: v > 0.88 ? SMELT_COL.eyeHot : SMELT_COL.eye };
      if (Math.abs(v - 0.55) < 0.05) return { h: headH, c: artGlow(0.55) }; // glühende Fuge im Kopf
      return Pt(headH, RAMP.smeltHide, { t: au > 0.45 ? -1 : 1 });
    }
    const side = smeltHorn(au, v, 0.5, 0.42, 0.98, 0.12, 0.14, 5);
    if (side) return side;
    if (au < 0.1 && v > -0.4 && v < 0.35) return Pt(5, RAMP.iron, { t: au > 0.06 ? -1 : 0 });
    // Rotorring mit zwei Dornen nach außen oben und rotem Auge in der Nabe
    const r = Math.hypot(u, (v + 0.55) * 1.6);
    if (r < 0.14) return { h: 7, c: '#ff3b2a' };
    const spike = smeltHorn(au, v, 0.72, -0.55, 0.98, -0.85, 0.1, 4);
    if (spike) return spike;
    if (Math.abs(r - 0.78) < 0.08) return Pt(4, RAMP.iron, { t: 1 });
    if (r < 0.78 && v < -0.2 && Math.min(au, Math.abs(v + 0.55) * 1.6) < 0.05) return Pt(3, RAMP.iron);
    return r < 0.3 ? Pt(6, RAMP.smeltHide) : null;
  });
}
buildSmeltSprites();

/* ---------- 3. Bewegte Zusätze (nur Zeichnen, aus drawEnemy und der Zeichenfunktion in js/forge.js) ---------- */

/**
 * Bewegtes zu einem Gegner in der Glutschmiede: e = Gegner, x/y = Mitte in Spielpixeln.
 * Jeder Gegner bekommt über seine Lage einen eigenen Versatz, damit nicht alle im Gleichtakt flackern.
 * Leuchten über gxGlow fällt bei "Klassisch" weg; die festen Pixel (Glutspur, Tropfen) bleiben.
 */
function smeltFx(e, x, y) {
  if (!smeltOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1,
    flick = 0.5 + 0.5 * Math.sin(tt * 9 + s * TAU) * Math.sin(tt * 4.3 + s * 3);
  switch (e.k) {
    case 'seg':
      if (e.head) gxGlow(x, y + 3, 6, SMELT_COL.maw, 0.35 + flick * 0.35); // Glut im Schlund
      break;
    case 'jelly':
      gxGlow(x, y - 1, 9, SMELT_COL.maw, 0.2 + flick * 0.2);
      break;
    case 'dart': {
      // Glutspur hinter dem Pfeil: drei verlöschende Punkte gegen die Flugrichtung
      for (let j = 1; j <= 3; j++) {
        const px = x - Math.cos(e.ang) * (4 + j * 2),
          py = y - Math.sin(e.ang) * (4 + j * 2);
        gxRect(snap(px), snap(py), 0.5, 0.5, j == 1 ? SMELT_COL.eyeHot : j == 2 ? SMELT_COL.eye : SMELT_COL.maw, 1 - j * 0.25);
      }
      break;
    }
    case 'split':
      // Die Schlote pochen nacheinander
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU + 0.4,
          on = Math.sin(tt * 4 + j * 1.9 + s * 6) > 0.5;
        if (on) gxGlow(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4, SMELT_COL.maw, 0.7);
      }
      break;
    case 'magma':
      gxGlow(x, y + 4, 5, SMELT_COL.eye, 0.3 + flick * 0.4); // Maul
      break;
  }
}

/* ---------- 4. Klänge der Höllenschmiede (Musik lv6 in js/audio.js, ab v0.5.23) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.smeltHammer = 0.11;
MIX.smeltChug = 0.05;
MIX.smeltBellows = 0.07;

/**
 * Neue Instrumente der Glutschmiede (über INSTR_EXT in playStep, je Sechzehntel):
 * smeltHammer   schwerer Schmiedehammer im 3-3-2-Takt (Sechzehntel 0, 3, 6, 8, 11, 14): dumpfer Schlag nach
 *               unten plus metallischer Nachklang mit unharmonischen Obertönen; jeder zweite Schlag nur halb so
 *               laut (der Hammer federt nach)
 * smeltChug     abgedämpftes, verzerrtes Riff: Grundton und Quinte tief, sehr kurz, im Muster der Achtel mit
 *               Doppelschlag vor der Drei; zwei verstimmte Sägezähne geben die Rauheit
 * smeltBellows  Blasebalg: alle zwei Takte ein langes Einatmen (Rauschen wandert nach oben) und ein kurzes
 *               Ausstoßen (nach unten)
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, root, bass, MX } = c;
  if (on('smeltHammer') && [0, 3, 6, 8, 11, 14].includes(st)) {
    const k = st == 0 || st == 8 ? 1 : 0.55, // Hauptschläge auf 1 und 3
      f = mtof(root + 31);
    tone(95, t, 0.18, 'sine', MX.smeltHammer * 2.2 * k, drumG, 45); // dumpfer Aufprall
    noise(t, 0.03, MX.smeltHammer * 1.4 * k, 'bandpass', 2400, drumG); // Anschlag
    tone(f, t, 0.35 * k, 'sine', MX.smeltHammer * 0.5 * k, bellG, 0, 0.002); // Klang des Eisens
    tone(f * 2.63, t, 0.18 * k, 'sine', MX.smeltHammer * 0.25 * k, bellG, 0, 0.002);
    tone(f * 4.12, t, 0.08, 'square', MX.smeltHammer * 0.06 * k, bellG);
  }
  if (on('smeltChug') && [0, 2, 4, 6, 7, 10, 12, 14].includes(st)) {
    const f = mtof(bass - 12),
      acc = st % 4 == 0 ? 1.3 : 1;
    for (const m of [1, 1.5]) {
      tone(f * m, t, dur * 0.7, 'sawtooth', MX.smeltChug * acc, bassF);
      tone(f * m * 1.008, t, dur * 0.7, 'sawtooth', MX.smeltChug * acc * 0.8, bassF);
    }
  }
  if (on('smeltBellows') && barNo % 2 == 0 && st == 0) {
    sweep(t, barLen * 1.4, MX.smeltBellows, 250, 1400, padF); // einatmen
    sweep(t + barLen * 1.45, barLen * 0.45, MX.smeltBellows * 1.3, 1600, 300, padF); // ausstoßen
  }
});

/* ---------- Boss-Thema des Ambossfürsten (ab v0.6.38, Teilwechsel in js/anvil.js) ---------- */

// Lautstärke der neuen Klangfarbe (Abmischung wie die übrigen Instrumente in MIX)
MIX.smeltStrike = 0.06;

/**
 * Instrument des Ambossfürsten-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * smeltStrike  Weißglut: zweiter Hammerschlag auf dem Amboss kurz nach 2 und 4 (Sechzehntel 6 und 14), heller als
 *              'anvil' und mit einem zischenden Funkenregen, so schlägt der Amboss doppelt.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, root, MX } = c;
  if (!on('smeltStrike') || (st != 6 && st != 14)) return;
  const f = mtof(root + 41);
  noise(t, 0.03, MX.smeltStrike * 2, 'highpass', 3600, drumG);
  tone(f, t, 0.35, 'sine', MX.smeltStrike, bellG, 0, 0.002);
  tone(f * 2.41, t, 0.2, 'sine', MX.smeltStrike * 0.45, bellG, 0, 0.002);
  noise(t + 0.03, 0.25, MX.smeltStrike * 0.5, 'highpass', 7000, drumG); // Funken
});

/*
 * Boss-Thema Ambossfürst 'boss_anvil': E-Phrygisch wie die Glutschmiede (das F über E). Das Leitmotiv ist ein
 * Metal-Riff E–E–F–E über dem verzerrten Riff des Sektors, der Amboss schlägt auf 2 und 4. Teil 1 ist die Esse
 * (Blasebalg, Riff), Teil 2 die Hammerschläge (Doppel-Kick, Hammer im 3-3-2, Blech, Riff höher), Teil 3 die
 * Weißglut: der Amboss schlägt doppelt, alles brennt.
 */
bossSongAdd('boss_anvil', {
  lead: 'sawtooth',
  cut: 2300,
  stages: [
    { bpm: 148, order: [0, 1] },
    { bpm: 156, order: [2, 3] },
    { bpm: 164, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Esse: Blasebalg und Riff
    {
      ch: 'Em Em F Em',
      play: 'kick smeltChug smeltBellows anvil hat lead',
      mel: 'E5 E5 F5 E5 . . . . | E5 E5 F5 E5 . G5 F5 - | F5 F5 G5 F5 . . . . | E5 - - - - - . .'
    },
    {
      ch: 'Em F Em D Em F G F',
      play: 'kick snare smeltChug smeltHammer anvil hat lead',
      mel:
        'E5 E5 F5 E5 . G5 F5 E5 | F5 - - - A5 - C6 - | E5 E5 F5 E5 . B5 A5 G5 | F#5 - - - D5 - - - |' +
        'E5 E5 F5 E5 . G5 F5 E5 | A5 - C6 - F6 - E6 - | D6 - B5 - G5 - B5 - | C6 - - - A5 - F5 -'
    },
    // Teil 2 · Hammerschläge: Doppel-Kick, Blech und Chor, das Riff eine Oktave höher
    {
      ch: 'Em F Em D Em F G F',
      play: 'kick8 snare hat16 smeltChug smeltHammer anvil ember choir stab lead',
      mel:
        'E6 E6 F6 E6 . G6 F6 E6 | F6 - E6 - C6 - A5 - | E6 E6 F6 E6 . B6 A6 G6 | F#6 - - - A6 - D6 - |' +
        'E6 E6 F6 E6 . G6 F6 E6 | C7 - A6 - F6 - C6 - | B5 - D6 - G6 - B6 - | A6 - - - F6 - - -'
    },
    { ch: 'C D Em Em', play: 'kick8 snare smeltChug smeltBellows anvil dist choir riser' },
    // Teil 3 · Weißglut: der Amboss schlägt doppelt
    {
      ch: 'Em F Em D C D F Em',
      play: 'kick8 snare hat16 smeltChug smeltHammer anvil smeltStrike ember dist stab choir lead',
      mel:
        'E6 E6 F6 E6 . G6 F6 E6 | A6 - G6 - F6 - C6 - | E6 E6 F6 E6 . B6 A6 G6 | F#6 - - - D6 - A5 - |' +
        'G6 - E6 - C6 - G6 - | A6 - F#6 - D6 - A6 - | C7 - A6 - F6 - C6 - | B5 - - - E6 - - -'
    },
    {
      ch: 'Em F Em F',
      play: 'kick8 snare hat16 smeltChug smeltHammer anvil smeltStrike dist stab tom lead',
      mel: 'E6 E6 F6 E6 E6 F6 E6 . | F6 - - - - - . . | E6 E6 F6 E6 E6 F6 E6 . | F6 - E6 - F6 - G6 -'
    }
  ]
});
