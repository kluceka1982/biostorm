/* Biostorm · Eklige Grundgegner für die Fleisch-Sektoren (ab v0.5.9)
   Im Brutnest (bio) und im Befallenen Kern (hive) sehen die normalen Gegner krank und lebendig aus, im Stil der
   Brutsäcke der Brutmutter: durchhängende Haut mit Blutergüssen, dunkle Adern, trüber Eiter mit Larven, gelbe
   Pusteln, nasse Glanzpunkte und Schleimfäden mit Tropfen. Nur Optik: Größen, Trefferradien und Werte bleiben.

   Aufbau:
   1. Rampen und Form-Helfer (Bluterguss, Ader, Pustel, Haut)
   2. Sprites der Variante "N" (segN, headN, sporeN, jellyN, dartN, barnN, splitN, miniN, en_broodN,
      en_spitterN, en_beetleN, en_beetleBellyN, en_larvaN), dazu die Hindernisse des Brutnests (Gewebeknoten
      rockN/rockXLN über ROCK_KEY.bio, Wucherung cratebioN), alle als austauschbare PNGs in assets/manifest.js
   3. Bewegte Zusätze (nestFx): Sabber, Tropfen, wimmelnde Larven, pochende Furunkel; dazu die Ranke (nestVine)

   Haken: drawEnemy (js/render.js) wählt die Sprites über nestSpr(), drawSectorEnemy/drawVine (js/sector.js)
   ebenso; beide rufen danach nestFx(). Alle anderen Sektoren behalten ihre Gegner (Variante B/M).
   Geladen nach js/sectorart.js (braucht mkSpr, Pt, ell, rot, vnoise, hash aus js/sprites.js).
   Globale Namen beginnen mit nest/NEST_. Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen und Form-Helfer ---------- */

// Blutergüsse (dunkles Violettbraun), trüber Eiter (Gelbgrün) und kranke, bleiche Haut
RAMP.nestBruise = ['#0e0509', '#24091a', '#3d1028', '#5a1a36', '#7a2a48', '#a04a62'];
RAMP.nestPus = ['#141208', '#2e2a10', '#54501e', '#7a7a3a', '#a8a050', '#d8d080'];
RAMP.nestSick = ['#120a0c', '#2a171b', '#4a2a30', '#74464a', '#a07070', '#d0a8a0'];
for (const k of ['nestBruise', 'nestPus', 'nestSick']) RGB[k] = RAMP[k].map(rgbOf);

/** Feste Farben der Zusätze: Schleim, Eiter in Rissen, Pustelkern/-glanz/-hof, Glanzpunkt, Larvenschatten. */
const NEST_COL = {
  slime: '#a8c060',
  ooze: '#a8a040',
  pust: '#c8b84a',
  pustLit: '#fff2a0',
  pustRim: '#5a1a22',
  wet: '#ffe8e0',
  larva: '#2a1a08',
  eye: '#d8e05a',
  pupil: '#1a0a08'
};

/** Ist gerade ein Fleisch-Sektor aktiv (Brutnest oder Befallener Kern)? */
const nestOn = () => typeof PAL != 'undefined' && (PAL.th == 'bio' || PAL.th == 'hive');

/**
 * Sprite eines Grundgegners: in den Fleisch-Sektoren die eklige Variante N (falls vorhanden), im Tiefenschlund
 * die Tiefsee-Variante A (js/abyssart.js, ab v0.5.15), in der Glutschmiede die Schmiededämonen F
 * (js/smeltart.js, ab v0.5.22), sonst die übliche Variante sk (B oder M).
 * key ohne Endung, z. B. 'spore' oder 'en_brood' (dann sk leer).
 */
function nestSpr(key, sk = '') {
  return (
    (nestOn() && SP[key + 'N']) ||
    (typeof abyssOn == 'function' && abyssOn() && SP[key + 'A']) ||
    (typeof smeltOn == 'function' && smeltOn() && SP[key + 'F']) || // Schmiededämonen (js/smeltart.js, ab v0.5.22)
    SP[key + sk]
  );
}

/** Bluterguss: weiche, fleckige Stellen aus Rauschen (s verschiebt das Muster je Gegnerart). */
const nestBruise = (u, v, s) => vnoise(u * 3.2 + s, v * 3.2 + s * 2) > 0.64;

/** Dunkle Ader: ein durch Rauschen verbogener Sinus ergibt dünne, verzweigt wirkende Linien. k = Dichte. */
const nestVein = (u, v, s, k = 1) => Math.abs(Math.sin(u * 6 * k + v * 3 + vnoise(u * 4 + s, v * 4) * 7 + s)) < 0.08;

/** Nasser Glanzpunkt: kleiner Kreis um (pu, pv) mit Radius r. */
const nestWet = (u, v, pu, pv, r) => Math.hypot(u - pu, v - pv) < r;

/**
 * Gelbe Pustel: heller Glanz oben links, gelber Kern, dunkler Hof. list = [[u, v, r], …], h = Höhe der Haut
 * darunter (die Pustel steht etwas heraus). Gibt null zurück, wenn (u, v) auf keiner Pustel liegt.
 */
function nestPust(u, v, h, list) {
  for (const [pu, pv, r] of list) {
    const d = Math.hypot(u - pu, v - pv);
    if (d < r * 0.35 && u < pu && v < pv) return { h: h + 2, c: NEST_COL.pustLit };
    if (d < r * 0.75) return { h: h + 1.5, c: NEST_COL.pust };
    if (d < r) return { h: h + 1, c: NEST_COL.pustRim };
  }
  return null;
}

/**
 * Kranke Haut: Fleisch (oder o.m) mit Blutergüssen und dunklen Adern, auf Wunsch mit Querfalten
 * (o.crease = Faltendichte). o.vk = Aderdichte.
 */
function nestSkin(u, v, h, s, o = {}) {
  const m = nestBruise(u, v, s) ? RAMP.nestBruise : o.m || RAMP.flesh;
  let t = 0;
  if (nestVein(u, v, s, o.vk || 1)) t = -2;
  else if (o.crease && Math.sin(v * o.crease) > 0.82) t = -1;
  return Pt(h, m, { t });
}

/** Ringförmige Larve im Eiter (gekrümmter Schatten um (lu, lv)), sonst null. */
const nestLarvaRing = (u, v, lu, lv, r = 0.085) => Math.abs(Math.hypot(u - lu, v - lv) - r) < 0.035 && v - lv > -0.03;

/* ---------- 2. Sprites (gleiche Größe wie die alten, damit Trefferzonen und Schatten passen) ---------- */

/** Erzeugt alle Sprites der Variante N (beim Laden; assets.js legt danach die PNG-Dateien darüber). */
function buildNestSprites() {
  // Wurmsegment: wulstige Haut mit Querfalten, darauf eine rissige Chitinplatte, eine Pustel an der Seite
  SP.segN = mkSpr(10, 10, (u, v) => {
    const h = ell(u, v, 0, 0.05, 0.95, 0.88, 5);
    if (!h) return null;
    const p = nestPust(u, v, h, [[0.45, 0.35, 0.24]]);
    if (p) return p;
    if (nestWet(u, v, -0.42, -0.4, 0.12)) return { h: h + 1, c: NEST_COL.wet };
    // Chitinplatte oben, ein geschwungener Riss lässt das Fleisch darunter sehen
    const plate = v < 0 && ell(u, v, 0, -0.15, 0.78, 0.62, 1) > 0 && Math.abs(u - 0.18 * Math.sin(v * 9)) > 0.09;
    if (plate) return Pt(h + 0.6, RAMP.chitin, { t: nestBruise(u, v, 3) ? -1 : 0 });
    return nestSkin(u, v, h, 1.3, { crease: 12 });
  });

  // Wurmkopf (Flugrichtung unten): rundes Maul mit Zahnkranz und rotem Schlund, drei kranke gelbe Augen
  SP.headN = mkSpr(12, 12, (u, v) => {
    for (const [eu, ev] of [[-0.38, -0.28], [0.38, -0.28], [0, -0.55]]) {
      const d = Math.hypot(u - eu, v - ev);
      if (d < 0.06) return { h: 7, c: NEST_COL.pupil };
      if (d < 0.15) return { h: 6.5, c: NEST_COL.eye };
    }
    // Maul als Ellipse: innen der Schlund, außen Zähne im Wechsel mit wulstigen Lippen
    const mq = (u / 0.58) ** 2 + ((v - 0.42) / 0.42) ** 2;
    if (mq < 0.3) return { h: 2, c: mq < 0.12 ? '#2a0306' : '#6a0a16' };
    if (mq < 1) {
      const a = Math.atan2(v - 0.42, u);
      if (mq > 0.45 && Math.sin(a * 9) > 0.2) return Pt(6 - mq * 2, RAMP.bone, { t: 1 });
      return Pt(4.5, RAMP.red, { t: -1 });
    }
    const h = ell(u, v, 0, 0, 0.95, 0.95, 6);
    if (!h) return null;
    if (nestWet(u, v, -0.55, -0.55, 0.1)) return { h: h + 1, c: NEST_COL.wet };
    if (v < -0.1 && Math.abs(u + 0.12 * Math.sin(v * 7)) > 0.07) return Pt(h + 0.6, RAMP.chitin);
    return nestSkin(u, v, h, 2.1, { crease: 10 });
  });

  // Spore: knolliger Sack aus bleicher Haut mit Poren und einer Pustel, der Kern leuchtet durch,
  // dünne Knochenstacheln mit blutigen Spitzen
  SP.sporeN = mkSpr(12, 12, (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u),
      R0 = 0.6 + 0.08 * Math.sin(a * 5 + 1), // knollige Kontur
      da = Math.abs((((((a * 8) / TAU) % 1) + 1.5) % 1) - 0.5); // Abstand zum nächsten der 8 Stachelstrahlen
    if (r < 0.15) return { h: 6, c: '#c6ff5e' };
    if (r < 0.24) return { h: 5.5, c: '#6a8a2a' };
    if (r < R0) {
      const h = Math.sqrt(1 - (r / R0) ** 2) * 4.5 + 0.5;
      for (let k = 0; k < 5; k++) {
        const pa = (k / 5) * TAU + 0.3;
        if (Math.hypot(u - Math.cos(pa) * 0.42, v - Math.sin(pa) * 0.42) < 0.075) return { h: h - 1, c: '#1a0508' };
      }
      const p = nestPust(u, v, h, [[-0.25, 0.35, 0.16]]);
      if (p) return p;
      if (nestWet(u, v, -0.3, -0.35, 0.08)) return { h: h + 1, c: NEST_COL.wet };
      return nestSkin(u, v, h, 4.2, { m: RAMP.nestSick });
    }
    if (r < 1 && da < 0.16 * (1 - r) + 0.03) return r > 0.84 ? { h: 2, c: '#a01020' } : Pt((1 - r) * 6, RAMP.bone);
    return null;
  });

  // Qualle: kranke, durchscheinende Glocke (bleibt violett zum Wiedererkennen), drin ein Eiterorgan mit
  // Larven, dunkle Adern strahlen vom Saum aus, der Saum ist zerfetzt
  SP.jellyN = mkSpr(18, 14, (u, v) => {
    if (v > 0.45) return null;
    if (v > 0.3 && hash(Math.floor((u + 1) * 9), 7) > 0.55) return null; // zerfetzter Saum
    const h = ell(u, v, 0, 0.45, 0.98, 1.35, 7);
    if (!h) return null;
    for (const [lu, lv] of [[-0.18, -0.05], [0.2, 0.08], [0.02, 0.2]])
      if (nestLarvaRing(u, v, lu, lv, 0.09)) return { h, c: NEST_COL.larva };
    if (Math.hypot(u, (v - 0.05) * 1.2) < 0.34) return { h, c: Math.hypot(u + 0.1, v + 0.05) < 0.1 ? '#e8e090' : '#9a9a40' };
    if (nestWet(u, v, -0.5, -0.45, 0.1)) return { h: h + 1, c: '#f4e0ff' };
    const ra = Math.atan2(v - 0.45, u),
      vein = Math.abs(Math.sin(ra * 9 + vnoise(u * 3, v * 3) * 2)) < 0.09;
    return Pt(h, nestBruise(u, v, 5) ? RAMP.nestBruise : RAMP.purple, { t: vein ? -2 : v > 0.25 ? -1 : 0 });
  });

  // Pfeil (16 Drehstufen): geripptes Knochenrückgrat, zwei Hautflügel mit dunklen Adern, rotes Auge vorn
  SP.dartN = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      if (Math.hypot(u - 0.62, v) < 0.13) return { h: 5, c: Math.hypot(u - 0.6, v + 0.04) < 0.05 ? '#ffd0a0' : '#ff3b30' };
      const b = ell(u, v, 0.05, 0, 0.78, 0.25, 4);
      if (b) return Pt(b, RAMP.bone, { t: Math.sin(u * 22) > 0.4 ? -1 : 0 }); // Rippen quer zum Rückgrat
      for (const s of [-1, 1]) {
        const w = ell(u, v, -0.25, 0.48 * s, 0.42, 0.32, 1.8);
        if (w) {
          // Flügeladern strahlen von der Wurzel am Rückgrat aus
          const a = Math.atan2((v - 0.1 * s) * s, u + 0.05);
          return Pt(w, RAMP.flesh, { t: Math.abs(Math.sin(a * 7)) < 0.2 ? -2 : -0.5 });
        }
      }
      return null;
    })
  );

  // Wandauge: Fleischwarze mit Faltenringen um die geschwollene, rote Augenhöhle, dazu Pusteln
  // (das bewegliche Auge selbst zeichnet drawEnemy)
  SP.barnN = mkSpr(12, 12, (u, v) => {
    const h = ell(u, v, -1, 0, 1.55, 0.95, 6);
    if (!h) return null;
    const de = Math.hypot(u - 0.33, v); // Abstand zur Augenmitte
    if (de < 0.5) return Pt(h + 0.5, RAMP.red, { t: de < 0.42 ? -2 : -1 });
    const p = nestPust(u, v, h, [[-0.2, -0.62, 0.2], [-0.35, 0.6, 0.16]]);
    if (p) return p;
    return Pt(h, nestBruise(u, v, 6) ? RAMP.nestBruise : RAMP.nestSick, {
      t: Math.sin(de * 16) > 0.6 ? -1 : nestVein(u, v, 6) ? -2 : 0
    });
  });

  // Spalter: aufgeblähter, unebener Sack; sechs Furunkel, Risse mit Eiter darin, Adern und Blutergüsse
  SP.splitN = mkSpr(22, 22, (u, v) => {
    const h = ell(u, v, 0, 0, 0.92, 0.92, 10) * (0.85 + 0.3 * vnoise(u * 3 + 2, v * 3));
    if (!h) return null;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4,
        d = Math.hypot(u - Math.cos(a) * 0.55, v - Math.sin(a) * 0.55);
      if (d < 0.05) return { h: h + 3, c: NEST_COL.pustLit };
      if (d < 0.11) return { h: h + 2, c: '#ffa040' };
      if (d < 0.16) return { h: h + 1, c: '#7a1a10' };
    }
    if (nestWet(u, v, -0.45, -0.5, 0.09)) return { h: h + 1, c: NEST_COL.wet };
    const cr = Math.abs(Math.sin(u * 7 + Math.sin(v * 5) * 2)); // gleiche Rissform wie die alte Variante
    if (cr < 0.05) return { h: h - 1, c: NEST_COL.ooze };
    if (cr < 0.15) return Pt(h, RAMP.nestBruise, { t: -2 });
    return nestSkin(u, v, h, 7.7, { vk: 1.4 });
  });

  // Junglarve (aus dem Spalter): bleiche Made mit Querringen, dunklem Kopf und glühendem Fleck
  SP.miniN = mkSpr(8, 8, (u, v) => {
    if (Math.hypot(u, v - 0.5) < 0.22) return { h: 4, c: '#3a0a10' };
    if (Math.hypot(u, v) < 0.16) return { h: 4, c: '#ff6a3d' };
    const h = ell(u, v, 0, 0, 0.75, 0.92, 4);
    return h ? Pt(h, RAMP.nestSick, { t: Math.sin(v * 12) > 0.6 ? -1 : 0 }) : null;
  });

  // Brutsack an der Wand (Stiel links zur Wand, rechts gespiegelt): hängender Hautbeutel, unten
  // durchgesackt, ein trübes Eiterfenster mit Larven, Adern und Pusteln
  SP.en_broodN = mkSpr(14, 16, (u, v) => {
    if (u < -0.62 && Math.abs(v + 0.25 + u * 0.1) < 0.12) return Pt(3, RAMP.flesh, { t: -1 }); // Stiel
    const h = Math.max(ell(u, v, 0, -0.15, 0.78, 0.7, 6), ell(u, v, 0.05, 0.35, 0.68, 0.6, 5.5));
    if (!h) return null;
    const win = ((u - 0.08) / 0.42) ** 2 + ((v - 0.25) / 0.42) ** 2;
    if (win < 1) {
      for (const [lu, lv] of [[-0.05, 0.12], [0.2, 0.32], [0.0, 0.45]])
        if (Math.abs(Math.hypot(u - lu, v - lv) - 0.08) < 0.035 && u > lu - 0.02) return { h, c: NEST_COL.larva };
      return Pt(h, RAMP.nestPus, { t: win < 0.35 ? 1 : 0 });
    }
    const p = nestPust(u, v, h, [[0.55, -0.35, 0.16], [-0.5, 0.45, 0.14]]);
    if (p) return p;
    if (nestWet(u, v, -0.35, -0.5, 0.1)) return { h: h + 1, c: NEST_COL.wet };
    return nestSkin(u, v, h, 9.1);
  });

  // Larve (aus dem Brutsack): bleiche Made mit Ringen und dunklem Kopf
  SP.en_larvaN = mkSpr(7, 7, (u, v) => {
    if (Math.hypot(u, v - 0.55) < 0.25) return { h: 3, c: '#3a0a10' };
    const h = ell(u, v, 0, 0, 0.75, 0.9, 3);
    return h ? Pt(h, RAMP.nestSick, { t: Math.sin(v * 11) > 0.5 ? -1 : 1 }) : null;
  });

  // Spucker: warziger Krötenrücken (Chitin mit Blutergüssen), geschwollener Kehlsack voller Eiter vorn,
  // dunkles Maul darunter, zwei gelbe Augen
  SP.en_spitterN = mkSpr(16, 14, (u, v) => {
    for (const s of [-1, 1]) {
      const d = Math.hypot(u - 0.5 * s, v + 0.05);
      if (d < 0.06) return { h: 8, c: NEST_COL.pupil };
      if (d < 0.13) return { h: 7.5, c: NEST_COL.eye };
    }
    if (ell(u, v, 0, 0.72, 0.32, 0.12, 1)) return { h: 1, c: '#2a0306' }; // Maul
    const sac = ell(u, v, 0, 0.42, 0.5, 0.32, 7);
    if (sac) return Pt(sac + 2, RAMP.nestPus, { t: nestVein(u, v, 2, 1.6) ? -2 : 1 });
    const h = ell(u, v, 0, -0.05, 0.95, 0.85, 6) * (0.85 + 0.3 * vnoise(u * 5, v * 5)); // warzig
    if (!h) return null;
    const p = nestPust(u, v, h, [[-0.45, -0.5, 0.15], [0.3, -0.6, 0.13], [0.7, 0.2, 0.12], [-0.72, 0.25, 0.12]]);
    if (p) return p;
    return Pt(h, nestBruise(u, v, 11) ? RAMP.nestBruise : RAMP.chitin, { t: nestVein(u, v, 11) ? -2 : 0 });
  });

  // Käfer: Panzer (bleibt grün) mit einem Riss, aus dem Eiter quillt, Parasitenblasen, blutige Mandibeln
  SP.en_beetleN = mkSpr(18, 20, (u, v) => {
    if (Math.abs(u) > 0.15 && Math.abs(u) < 0.45 && v > 0.65) return v > 0.85 ? { h: 3, c: '#8a1010' } : Pt(3, RAMP.bone);
    const h = ell(u, v, 0, -0.05, 0.85, 0.78, 7);
    if (!h) return null;
    const p = nestPust(u, v, h, [[-0.42, -0.35, 0.15], [0.5, 0.1, 0.13], [-0.25, 0.4, 0.11]]);
    if (p) return p;
    if (Math.abs(u) < 0.06) return Pt(h, RAMP.bone); // Naht zwischen den Flügeldecken
    const cr = Math.abs(u * 0.7 + Math.sin(v * 6) * 0.25 - 0.35); // Riss auf der rechten Decke
    if (cr < 0.025 && v < 0.5) return { h: h - 1, c: NEST_COL.ooze };
    if (cr < 0.07 && v < 0.5) return Pt(h, RAMP.chitin, { t: -2 });
    return Pt(h, nestBruise(u, v, 13) ? RAMP.nestBruise : RAMP.chitin, { t: v > 0.3 ? 1 : 0 });
  });

  // Käferbauch (verwundbar, wenn er sich aufbäumt): weiche Querbänder aus bleicher und blutunterlaufener Haut
  SP.en_beetleBellyN = mkSpr(18, 20, (u, v) => {
    const h = ell(u, v, 0, 0, 0.8, 0.75, 4);
    if (!h) return null;
    const p = nestPust(u, v, h, [[0.3, -0.3, 0.14], [-0.35, 0.25, 0.12]]);
    if (p) return p;
    const band = Math.floor((v + 1) * 4.5) % 2;
    return Pt(h - band * 0.8, band ? RAMP.nestBruise : RAMP.nestSick, { t: nestVein(u, v, 14) ? -2 : band ? 0 : 1 });
  });
  /* Hindernisse im Brutnest (eigener Felsen-Buchstabe N über ROCK_KEY.bio, siehe unten) */

  // Gewebeknoten: unförmige Geschwulst aus mehreren Beulen, Chitinschuppen dazwischen, dunkle Poren,
  // Pustelnester, Adern und Blutergüsse. n = Größe in Spielpixeln, s = Musterversatz.
  const knot = (n, s) => {
    // Beulen als Liste [u, v, rx, ry, Höhe]; die höchste gewinnt, so entsteht ein Klumpen
    const lumps = [
      [0, 0, 0.86, 0.82, 1],
      [-0.32, -0.3, 0.42, 0.4, 1.05],
      [0.36, -0.18, 0.4, 0.42, 1.1],
      [0.15, 0.4, 0.45, 0.4, 0.95],
      [-0.42, 0.25, 0.34, 0.36, 0.9]
    ];
    const H = n * 0.38;
    return (u, v) => {
      let h = 0;
      for (const [lu, lv, rx, ry, k] of lumps) h = Math.max(h, ell(u, v, lu, lv, rx, ry, H * k));
      if (!h) return null;
      h *= 0.85 + 0.3 * vnoise(u * 4 + s, v * 4);
      const p = nestPust(u, v, h, [[-0.45, -0.4, 0.12], [-0.3, -0.5, 0.09], [0.5, 0.42, 0.11], [0.15, -0.05, 0.08]]);
      if (p) return p;
      for (const [pu, pv] of [[0.1, 0.3], [-0.2, 0.15], [0.45, -0.2]])
        if (Math.hypot(u - pu, v - pv) < 0.06) return { h: h - 1, c: '#1a0508' }; // Poren
      if (nestWet(u, v, -0.25, -0.2, 0.07) || nestWet(u, v, 0.3, -0.48, 0.06)) return { h: h + 1, c: NEST_COL.wet };
      if (vnoise(u * 5 + s + 9, v * 5) > 0.7) return Pt(h + 0.5, RAMP.chitin, { t: nestVein(u, v, s) ? -1 : 0 });
      return nestSkin(u, v, h, s, { vk: 1.2 });
    };
  };
  SP.rockN = mkSpr(24, 24, knot(24, 3));
  SP.rockXLN = mkSpr(48, 48, knot(48, 5));

  // Wucherung (zerschießbare Kapsel mit Beute): pralle Eiterblase, durch die Haut leuchtet der grünlich-gelbe
  // Inhalt (Zeichen für Beute), Adern spannen sich darüber, unten ein Pustelkranz
  SP.cratebioN = mkSpr(16, 16, (u, v) => {
    const h = ell(u, v, 0, 0.05, 0.9, 0.85, 6);
    if (!h) return null;
    const r = Math.hypot(u, v + 0.05);
    const p = nestPust(u, v, h, [[-0.6, 0.45, 0.16], [0.62, 0.4, 0.15], [0, 0.72, 0.14]]);
    if (p) return p;
    if (nestWet(u, v, -0.35, -0.45, 0.11)) return { h: h + 1, c: NEST_COL.wet };
    if (r < 0.55) {
      if (nestVein(u, v, 4, 1.3)) return Pt(h, RAMP.flesh, { t: -2 });
      return { h, c: r < 0.25 ? '#eaff9a' : r < 0.42 ? '#c6e060' : '#8aa040' };
    }
    return nestSkin(u, v, h, 4);
  });
}
buildNestSprites();
// Brutnest-Felsen: eigener Buchstabe, damit andere Themen ohne Eintrag weiter rockB/rockXLB nutzen
ROCK_KEY.bio = 'N';

/* ---------- 3. Bewegte Zusätze (nur Zeichnen, aus drawEnemy/drawSectorEnemy) ---------- */

/**
 * Schleimfaden: wird aus (x, y) nach unten länger, bis ein Tropfen abreißt und fällt.
 * ph = laufende Phase (eine Einheit = ein Tropfen), len = größte Fadenlänge in Spielpixeln.
 */
function nestDrip(x, y, ph, len, col) {
  const cyc = ((ph % 1) + 1) % 1;
  if (cyc < 0.7) {
    const l = 1 + (cyc / 0.7) * len;
    gxLine(x, y, x, y + l, 0.5, col, 0.85);
    gxCircle(x, y + l, 0.5 + cyc * 0.8, col, 0.9);
  } else {
    const f = (cyc - 0.7) / 0.3; // 0..1 während des Falls
    gxCircle(x, y + len + 1 + f * 12, 0.9, col, 0.9 * (1 - f));
  }
}

/**
 * Bewegtes zu einem Gegner: e = Gegner, x/y = Mitte in Spielpixeln. Nur in den Fleisch-Sektoren.
 * Jeder Gegner bekommt über seine Lage einen eigenen Versatz, damit nicht alle im Gleichtakt tropfen.
 */
function nestFx(e, x, y) {
  if (!nestOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1;
  switch (e.k) {
    case 'seg':
      if (e.head) nestDrip(x, y + 5, tt * 0.8 + s, 3, '#e05050'); // Blut sabbert aus dem Maul
      break;
    case 'jelly':
      for (const dx of [-6, 0, 6]) nestDrip(x + dx, y + 10, tt * 0.5 + dx * 0.07 + s, 3, '#c0a8e0');
      break;
    case 'split': {
      // Furunkel pochen im Doppelschlag (stark, schwach, Pause)
      const beat = Math.max(0, Math.sin(tt * 7 + s * 6)) * (Math.sin(tt * 3.5 + s * 3) > 0 ? 1 : 0.4);
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * TAU + 0.4;
        gxCircle(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 1 + beat * 1.2, '#ffd060', 0.5 * beat + 0.2);
      }
      nestDrip(x + 3, y + 9, tt * 0.5 + s, 4, '#c8c060');
      break;
    }
    case 'brood': {
      // Larven winden sich im Eiterfenster (Fenster liegt zur Feldmitte hin, rechte Wand gespiegelt)
      const dir = e.side == 1 ? -1 : 1;
      for (let j = 0; j < 2; j++) {
        const a = tt * (1.3 + j * 0.5) + j * 2.4 + s * 6,
          px = x + dir * (1 + Math.cos(a) * 2.2),
          py = y + 2 + Math.sin(a * 1.3) * 2;
        gxCircle(px, py, 0.8, NEST_COL.pupil, 0.8);
        gxCircle(px + dir * 0.9, py + Math.sin(tt * 6 + j) * 0.6, 0.6, NEST_COL.pupil, 0.8);
      }
      nestDrip(x + dir, y + 7, tt * 0.6 + s, 4, NEST_COL.slime);
      break;
    }
    case 'spitter':
      // Sabber aus beiden Mundwinkeln, unterschiedlich schnell
      nestDrip(x - 2, y + 6, tt * 0.7 + s, 5, NEST_COL.slime);
      nestDrip(x + 2.5, y + 6, tt * 0.55 + s + 0.4, 3, NEST_COL.slime);
      break;
    case 'beetle':
      if (e.st != 3) nestDrip(x + 3, y + 4, tt * 0.45 + s, 3, '#c8c060'); // Eiter aus dem Panzerriss
      break;
  }
}

/**
 * Blutunterlaufenes Wandauge (statt des schlichten Auges in drawEnemy): gelbe Iris, rote Äderchen.
 * ex/ey = Augenmitte (linke obere Ecke wie im alten Auge: ex - 2, ey - 2), a = Blickwinkel zum Spieler.
 */
function nestBarnEye(ex, ey, a) {
  gxRect(ex - 2, ey - 2, 4, 4, '#ddd0b0');
  gxRect(ex - 2, ey - 1, 1, 0.5, '#c02020');
  gxRect(ex + 1.5, ey + 0.5, 0.5, 1, '#c02020');
  gxRect(ex - 1, ey + 1.5, 1, 0.5, '#c02020');
  const px = ex - 1 + Math.round(Math.cos(a)),
    py = ey - 1 + Math.round(Math.sin(a));
  gxRect(px, py, 2, 2, NEST_COL.eye);
  gxRect(px + 0.5, py + 0.5, 1, 1, NEST_COL.pupil);
}

/**
 * Ranke (statt der schlichten Linie in drawVine): dicker, geäderter Strang mit Dornen und Pusteln,
 * an der Spitze eine pochende Eiterknolle, von der Schleim tropft. x/y = Wurzel, dir = Wuchsrichtung,
 * L = Länge in Spielpixeln. Die Wurzel selbst zeichnet nestVineRoot.
 */
function nestVine(x, y, dir, L) {
  for (let i = 0; i < L; i++) {
    const wy = y + Math.sin(i * 0.4 + tt * 6) * 1.2, // gleiche Welle wie die alte Ranke
      px = snap(x + dir * i);
    gxRect(px, snap(wy - 1.5), 1, 3, i % 6 < 2 ? '#521a2b' : '#83304a');
    gxRect(px, snap(wy - 1.5), 1, 0.5, '#e29a9f', 0.55); // nasser Glanz oben
    if (Math.sin(i * 0.9) > 0.6) gxRect(px, snap(wy - 0.25), 1, 0.5, '#24040f'); // Ader in der Mitte
    if (i % 7 == 3) gxRect(px, snap(wy + (i % 14 < 7 ? -3 : 1.5)), 1, 1.5, '#ddd0b0'); // Dorn, abwechselnd oben/unten
    if (i % 11 == 5) gxCircle(px, wy, 1, NEST_COL.pust);
  }
  const tx = x + dir * L,
    ty = y + Math.sin(L * 0.4 + tt * 6) * 1.2,
    pulse = 0.5 + 0.5 * Math.sin(tt * 8);
  gxCircle(tx, ty, 2.8, '#3a0e1c');
  gxCircle(tx, ty, 2.2, '#83304a');
  gxCircle(tx + dir * 0.4, ty, 1.1 + pulse * 0.4, '#ffd060');
  nestDrip(tx, ty + 2, tt * 0.6 + y * 0.01, 3, NEST_COL.slime);
}

/** Wurzel der Ranke als Warze an der Wand mit dunklem Loch, Pusteln und Glanz. fl = Treffer-Blitz. */
function nestVineRoot(x, y, fl) {
  gxCircle(x, y, 6.5, '#12030a');
  gxCircle(x, y, 6, '#521a2b');
  gxCircle(x - 0.5, y - 0.5, 4.5, fl ? '#ffffff' : '#83304a');
  gxCircle(x + 2.5, y - 2, 1.3, NEST_COL.pustRim);
  gxCircle(x + 2.5, y - 2, 0.9, NEST_COL.pust);
  gxCircle(x - 2, y + 2.5, 1, NEST_COL.pust);
  gxCircle(x, y, 2.2 + Math.sin(tt * 5) * 0.4, '#2a0306');
  gxCircle(x - 2, y - 2.5, 0.8, NEST_COL.wet, 0.7);
}
