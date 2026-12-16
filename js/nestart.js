/* Biostorm · Eklige Grundgegner für die Fleisch-Sektoren (ab v0.5.9)
   Im Brutnest (bio) und im Befallenen Kern (hive) sehen die normalen Gegner krank und lebendig aus, im Stil der
   Brutsäcke der Brutmutter: durchhängende Haut mit Blutergüssen, dunkle Adern, trüber Eiter mit Larven, gelbe
   Pusteln, nasse Glanzpunkte und Schleimfäden mit Tropfen. Nur Optik: Größen, Trefferradien und Werte bleiben.

   Aufbau:
   1. Rampen und Form-Helfer (Bluterguss, Ader, Pustel, Haut)
   2. Sprites der Variante "N" (segN, headN, sporeN, jellyN, dartN, barnN, splitN, miniN, en_broodN,
      en_spitterN, en_beetleN, en_beetleBellyN, en_larvaN), dazu die Hindernisse des Brutnests (Gewebeknoten
      rockN/rockXLN über ROCK_KEY.bio, Wucherung cratebioN), alle als austauschbare PNGs in assets/manifest.js
   2b. Eigene Gegner des Befallenen Kerns (ab v0.5.21): en_hostN, en_huskN, en_hybridN, en_parasiteN,
      en_nerveN, en_cellN (Zecke mit Eiterfenster, Wrack mit aufgeplatzten Fleischfugen, überwucherter Turm,
      Blutegel, Ganglion mit Hirnwindungen, Fresszelle)
   2c. Hindernisse des Befallenen Kerns (ab v0.5.24): Trümmerklumpen rockK/rockXLK über ROCK_KEY.hive,
      Wucherung cratehiveN, Schranken-Glied gatehiveN mit Nervenkern gateCoreN, Wrack wreckN
   3. Bewegte Zusätze (nestFx): Sabber, Tropfen, wimmelnde Larven, pochende Furunkel; dazu die Ranke (nestVine),
      im Kern Beinchen und Saugrüssel (nestUnder), Nervenbahnen (nestSynapses) und das Turmgewebe (nestHiveTissue)
   3b. Bewegtes an den Kern-Hindernissen: pochende Pusteln, Schleim und das Auge (nestRockFx, aus drawObstacle),
      Pusteln, Klammern und Tropfen an den Schranken (nestGateFx, aus drawGate)

   Haken: drawEnemy (js/render.js) wählt die Sprites über nestSpr(), drawSectorEnemy/drawVine (js/sector.js)
   ebenso; beide rufen danach nestFx(). Alle anderen Sektoren behalten ihre Gegner (Variante B/M).
   Geladen nach js/sectorart.js (braucht mkSpr, Pt, ell, rot, vnoise, hash aus js/sprites.js).
   Globale Namen beginnen mit nest/NEST_. Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen und Form-Helfer ---------- */

// Blutergüsse (dunkles Violettbraun), trüber Eiter (Gelbgrün) und kranke, bleiche Haut
RAMP.nestBruise = ['#0e0509', '#24091a', '#3d1028', '#5a1a36', '#7a2a48', '#a04a62'];
RAMP.nestPus = ['#141208', '#2e2a10', '#54501e', '#7a7a3a', '#a8a050', '#d8d080'];
RAMP.nestSick = ['#120a0c', '#2a171b', '#4a2a30', '#74464a', '#a07070', '#d0a8a0'];
// Gedämpftes Kern-Violett für die Kern-Hindernisse (ab v0.5.24): dunkler und matter als RAMP.purple,
// damit die Klumpen nicht heller leuchten als die Gegner
RAMP.nestHive = ['#0a0510', '#1a0b22', '#2e1438', '#46214f', '#643468', '#8c5488'];
for (const k of ['nestBruise', 'nestPus', 'nestSick', 'nestHive']) RGB[k] = RAMP[k].map(rgbOf);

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
 * (js/smeltart.js, ab v0.5.22), im Frostschweif die Erfrorenen K (js/rimeart.js, ab v0.5.25), in der Singularität
 * die Verschlungenen X (js/spagart.js, ab v0.5.26), im Schiffsfriedhof die Wiedergänger W (js/hulkart.js, ab
 * v0.5.29), in der Vorläufergruft die Gebundenen U (js/cryptart.js, ab v0.5.35), sonst die übliche Variante sk
 * (B oder M).
 * key ohne Endung, z. B. 'spore' oder 'en_brood' (dann sk leer).
 */
function nestSpr(key, sk = '') {
  return (
    (nestOn() && SP[key + 'N']) ||
    (typeof abyssOn == 'function' && abyssOn() && SP[key + 'A']) ||
    (typeof rimeOn == 'function' && rimeOn() && SP[key + 'K']) || // Erfrorene im Frostschweif (js/rimeart.js)
    (typeof smeltOn == 'function' && smeltOn() && SP[key + 'F']) || // Schmiededämonen (js/smeltart.js, ab v0.5.22)
    (typeof hulkOn == 'function' && hulkOn() && SP[key + 'W']) || // Wiedergänger im Schiffsfriedhof (js/hulkart.js)
    (typeof spagOn == 'function' && spagOn() && SP[key + 'X']) || // Verschlungene der Singularität (js/spagart.js, ab v0.5.26)
    (typeof kerbOn == 'function' && kerbOn() && SP[key + 'Z']) || // Kettenhunde der Station Kerberos (js/kerbart.js, ab v0.5.29)
    (typeof cryptOn == 'function' && cryptOn() && SP[key + 'U']) || // Gebundene der Vorläufergruft (js/cryptart.js, ab v0.5.35)
    (typeof masqOn == 'function' && masqOn() && SP[key + 'T']) || // Maskenträger der Trugbild-Bastion (js/masqart.js, ab v0.5.34)
    (typeof howlOn == 'function' && howlOn() && SP[key + 'Y']) || // Blinde Schreier der Echogrotte (js/howlart.js, ab v0.5.38)
    (typeof glareOn == 'function' && glareOn() && SP[key + 'L']) || // Geblendete der Sonnenkorona (js/glareart.js, ab v0.5.39)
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

/* ---------- 2b. Gegner des Befallenen Kerns (ab v0.5.21) ---------- */

/**
 * Sprites der Variante N für die eigenen Gegner des Befallenen Kerns (Wirt, Hülle, Hybrid-Turm, Parasit,
 * Nervenknoten, Wachzelle), gleiche Größen wie die alten in js/sector.js. Die Leitfarben bleiben zum
 * Wiedererkennen: Wirt und Parasit violett, Nervenknoten mit hellem Kern, Hybrid-Turm halb Metall.
 */
function buildNestHiveSprites() {
  // Wirt: aufgeblähte Zecke, hinten (oben) ein praller Hinterleib mit Eiterfenster und Larven, vorn (unten)
  // ein kleiner Chitinkopf mit Saugloch. Die Beinchen und den Saugrüssel zeichnet nestFx.
  SP.en_hostN = mkSpr(14, 12, (u, v) => {
    // Kopf vorn: Chitinschild mit dunklem Saugloch und zwei gelben Punktaugen
    const head = ell(u, v, 0, 0.62, 0.34, 0.3, 4);
    if (head) {
      if (Math.hypot(u, v - 0.78) < 0.1) return { h: 1, c: '#2a0306' };
      for (const s of [-1, 1]) if (Math.hypot(u - 0.16 * s, v - 0.52) < 0.06) return { h: head + 1, c: NEST_COL.eye };
      return Pt(head + 1, RAMP.chitin, { t: -1 });
    }
    const h = ell(u, v, 0, -0.1, 0.95, 0.82, 6) * (0.9 + 0.2 * vnoise(u * 4 + 1, v * 4));
    if (!h) return null;
    // Eiterfenster im Hinterleib, darin zwei Larvenringe
    const win = ((u + 0.1) / 0.42) ** 2 + ((v + 0.25) / 0.36) ** 2;
    if (win < 1) {
      for (const [lu, lv] of [[-0.22, -0.3], [0.05, -0.18]]) if (nestLarvaRing(u, v, lu, lv, 0.09)) return { h, c: NEST_COL.larva };
      return Pt(h, RAMP.nestPus, { t: win < 0.3 ? 1 : 0 });
    }
    const p = nestPust(u, v, h, [[0.6, -0.35, 0.17], [-0.62, 0.2, 0.15]]);
    if (p) return p;
    if (nestWet(u, v, -0.55, -0.55, 0.1)) return { h: h + 1, c: NEST_COL.wet };
    // Querfalten wie bei einem vollgesogenen Leib, dazwischen Blutergüsse und Adern
    const fold = Math.sin(v * 13 + u * 1.5) > 0.75;
    if (fold) return Pt(h, RAMP.flesh, { t: -1 });
    return Pt(h, nestBruise(u, v, 21) ? RAMP.nestBruise : RAMP.purple, { t: nestVein(u, v, 21) ? -2 : 0 });
  });

  // Hülle (aufgerichtetes Wrack): rostiger Metallkasten mit Nieten, aus den aufgeplatzten Fugen quillt
  // geädertes Fleisch, mittendrin ein einzelnes, krankes Auge; Pusteln am Rand
  SP.en_huskN = mkSpr(12, 12, (u, v) => {
    const h = secBox(u, v, 0.85, 0.85, 4);
    if (!h) return null;
    // Auge im Fleisch (Blick nach unten, zum Spieler)
    const de = Math.hypot(u + 0.05, v - 0.1);
    if (de < 0.08) return { h: h + 2.5, c: NEST_COL.pupil };
    if (de < 0.18) return { h: h + 2.2, c: NEST_COL.eye };
    if (de < 0.26) return Pt(h + 1.8, RAMP.red, { t: -1 });
    // Fugen als Kreuz mit Knick: dort ist das Blech aufgeplatzt und Fleisch wölbt sich heraus
    const seamX = Math.abs(u + 0.05 + 0.18 * Math.sin(v * 5)),
      seamY = Math.abs(v - 0.1 + 0.15 * Math.sin(u * 4));
    const seam = Math.min(seamX, seamY);
    if (seam < 0.17) {
      const p = nestPust(u, v, h + 1, [[0.45, 0.05, 0.13], [-0.1, -0.62, 0.12]]);
      if (p) return p;
      return Pt(h + 1.5 - seam * 4, nestBruise(u, v, 23) ? RAMP.nestBruise : RAMP.flesh, { t: nestVein(u, v, 23, 1.6) ? -2 : 0 });
    }
    // Nieten an den Ecken der Bleche, sonst Rost mit dunklen Schlieren
    for (const s of [-1, 1]) for (const r of [-1, 1]) if (Math.hypot(u - 0.62 * s, v - 0.62 * r) < 0.07) return Pt(h + 0.5, RAMP.metal, { t: 1 });
    return Pt(h, RAMP.rust, { t: vnoise(u * 6 + 3, v * 6) > 0.62 ? -2 : -1 });
  });

  // Hybrid-Turm (an der linken Wand, rechts gespiegelt): Metallgehäuse mit Rohr, von der Wand her
  // (links) wachsen Fleischwurzeln mit Adern über das Blech; Klammern halten das Fleisch fest.
  // Das verwundbare Gewebe zur Feldmitte zeichnet nestHiveTissue.
  SP.en_hybridN = mkSpr(14, 14, (u, v) => {
    const h = secBox(u, v, 0.85, 0.9, 5);
    if (!h) return null;
    // Rohr zur Feldmitte (rechts)
    if (u > 0.35 && Math.abs(v) < 0.16) return Pt(h + 1, RAMP.metal, { t: Math.abs(v) < 0.06 ? 1 : -1 });
    // Fleischwurzeln: von links, in Ranken auslaufend, die sich übers Metall legen
    const root = u < -0.35 || Math.abs(v - 0.35 * Math.sin(u * 4 + 1)) < 0.22 * (0.6 - u) || Math.abs(v + 0.5 - 0.2 * Math.sin(u * 6)) < 0.12 * (0.3 - u);
    if (root) {
      const p = nestPust(u, v, h + 1, [[-0.62, -0.55, 0.14], [-0.55, 0.6, 0.12]]);
      if (p) return p;
      if (nestWet(u, v, -0.7, -0.2, 0.08)) return { h: h + 2, c: NEST_COL.wet };
      return nestSkin(u, v, h + 1.2, 25, { vk: 1.3 });
    }
    // Metallklammern über dem Fleisch (dunkle Bänder quer)
    if (Math.abs(u - 0.05) < 0.06) return Pt(h + 0.5, RAMP.steel, { t: 1 });
    // Blech mit Rostflecken, in die dunkle Adern hineinkriechen
    if (nestVein(u, v, 25, 1.2) && u < 0.4) return Pt(h, RAMP.nestBruise, { t: -1 });
    return Pt(h, vnoise(u * 5 + 7, v * 5) > 0.6 ? RAMP.rust : RAMP.metal);
  });

  // Parasit: kleiner, praller Blutegel (violett), vorn (unten) ein Rundmaul mit Zahnkranz, zwei Perlaugen
  SP.en_parasiteN = mkSpr(9, 9, (u, v) => {
    const mq = Math.hypot(u, (v - 0.55) * 1.3);
    if (mq < 0.18) return { h: 1, c: '#2a0306' };
    if (mq < 0.32) return Pt(3, RAMP.bone, { t: Math.sin(Math.atan2(v - 0.55, u) * 8) > 0 ? 1 : -1 });
    for (const s of [-1, 1]) if (Math.hypot(u - 0.36 * s, v - 0.12) < 0.1) return { h: 4, c: '#ff3b30' };
    const h = ell(u, v, 0, -0.05, 0.9, 0.8, 3.5);
    if (!h) return null;
    if (nestWet(u, v, -0.35, -0.45, 0.13)) return { h: h + 1, c: '#f4e0ff' };
    return Pt(h, nestBruise(u, v, 27) ? RAMP.nestBruise : RAMP.purple, { t: Math.sin(v * 14) > 0.7 ? -1 : 1 });
  });

  // Nervenknoten: gefaltetes, hirnartiges Ganglion mit Nervenstümpfen am Rand; der helle Kern (das Ziel)
  // sitzt in einer durchscheinenden Blase in der Mitte
  SP.en_nerveN = mkSpr(14, 14, (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u);
    if (r < 0.22) return { h: 7, c: r < 0.12 ? '#ffffff' : '#fff4c8' };
    if (r < 0.32) return { h: 6.5, c: '#d8b8ff' };
    // Nervenstümpfe: acht kurze Fortsätze über den Rand
    const da = Math.abs((((((a * 8) / TAU) % 1) + 1.5) % 1) - 0.5);
    if (r > 0.78 && r < 0.98 && da < 0.1 * (1.05 - r) + 0.03) return Pt(2.5, RAMP.nestSick, { t: r > 0.9 ? 1 : 0 });
    const h = ell(u, v, 0, 0, 0.82, 0.82, 6) * (0.85 + 0.25 * vnoise(u * 4 + 2, v * 4));
    if (!h) return null;
    // Hirnwindungen: verbogene Ringfurchen
    const gyr = Math.sin(r * 22 + Math.sin(a * 5) * 2.2 + vnoise(u * 3, v * 3) * 3);
    if (gyr > 0.55) return Pt(h - 0.6, RAMP.nestBruise, { t: -1 });
    if (nestWet(u, v, -0.45, -0.45, 0.08)) return { h: h + 1, c: '#f4e0ff' };
    return Pt(h, RAMP.purple, { t: nestVein(u, v, 29, 1.4) ? -2 : 0 });
  });

  // Wachzelle: bleiche, durchscheinende Fresszelle mit gelapptem, dunklem Kern und Körnchen
  SP.en_cellN = mkSpr(8, 8, (u, v) => {
    const h = ell(u, v, 0, 0, 0.9, 0.9, 3) * (0.85 + 0.25 * vnoise(u * 3 + 5, v * 3));
    if (!h) return null;
    // Kern aus drei Lappen
    for (const [nu, nv] of [[-0.2, -0.05], [0.12, -0.18], [0.1, 0.2]]) if (Math.hypot(u - nu, v - nv) < 0.2) return Pt(h + 0.5, RAMP.nestBruise, { t: 1 });
    if (hash(Math.floor((u + 1) * 8), Math.floor((v + 1) * 8) + 31) > 0.93) return { h, c: NEST_COL.pust }; // Körnchen
    if (nestWet(u, v, -0.4, -0.45, 0.12)) return { h: h + 1, c: NEST_COL.wet };
    return Pt(h, RAMP.nestSick, { t: 1 });
  });
}
buildNestHiveSprites();

/* ---------- 2c. Hindernisse des Befallenen Kerns (ab v0.5.24) ---------- */

/**
 * Trümmerklumpen und Wucherung im Kern, passend zu den Kern-Gegnern: Rostbleche der Station, die ein Tumor
 * aus kranker Haut verschluckt hat. Das Fleisch quillt durch aufgerissene Fugen, verbogene Streben stechen
 * heraus, Pusteln und nasse Stellen glänzen; der große Klumpen trägt ein halb offenes Auge. Leitfarben des
 * Kerns bleiben (Rost + violettes Fleisch). Nur Optik: gleiche Bildgrößen wie rockH/rockXLH/cratehive,
 * die Trefferzone bleibt der Kreis aus G.ob.
 */
const NEST_ROCK = {
  // Pustelnester [u, v, r] im Bild der Kern-Klumpen; nestRockFx lässt dieselben Stellen pochen
  pust: [[-0.55, 0.5, 0.14], [0.55, 0.48, 0.12], [0.12, 0.55, 0.1], [-0.62, -0.1, 0.1]],
  // Auge des großen Klumpens: Mitte u, v und Radien rx, ry im Bild (−1…1)
  eye: [-0.28, 0.42, 0.22, 0.14]
};
function buildNestHiveRocks() {
  const P = NEST_ROCK.pust;
  /**
   * Formfunktion eines Klumpens: n = Größe in Spielpixeln, s = Musterversatz, eye = mit Auge (nur groß).
   * Aufbau von unten nach oben: Fleischbeulen (Grundmasse), darauf zwei verdrehte Rostbleche mit Nieten und
   * Rissen, durch die das Fleisch quillt; eine Strebe ragt schräg heraus.
   */
  const lump = (n, s, eye) => {
    const H = n * 0.36;
    // Beulen der Fleischmasse [u, v, rx, ry, Höhe]
    const lumps = [
      [0, 0.02, 0.92, 0.9, 0.85],
      [-0.42, 0.34, 0.46, 0.44, 0.95],
      [0.44, 0.32, 0.42, 0.42, 0.9],
      [0.32, -0.45, 0.4, 0.36, 0.8]
    ];
    // Rostbleche [Mitte u, v, Halbbreite, Halbhöhe, Drehwinkel]
    const plates = [
      [-0.22, -0.25, 0.55, 0.4, 0.3],
      [0.36, 0.1, 0.34, 0.3, -0.45]
    ];
    return (u, v) => {
      // Strebe: verbogener Metallträger, der oben rechts aus der Masse sticht (bleibt im Bildkreis)
      const [sd, st] = sprSegT(u, v, 0.05, -0.05, 0.62, -0.62);
      const strut = sd < 0.065 && st > 0.25 ? Pt(H * 0.9 + st * 2, RAMP.metal, { t: Math.floor(st * 8) % 2 ? 0 : -1 }) : null;

      let hf = 0;
      for (const [lu, lv, rx, ry, k] of lumps) hf = Math.max(hf, ell(u, v, lu, lv, rx, ry, H * k));
      hf *= 0.85 + 0.3 * vnoise(u * 4 + s, v * 4);
      if (!hf) return strut;

      // Auge (nur der große Klumpen): gelbe Iris mit Schlitzpupille unter einem schweren Lid, roter Hof
      if (eye) {
        const [eu, ev, erx, ery] = NEST_ROCK.eye,
          ex = (u - eu) / erx,
          ey = (v - ev) / ery,
          eq = ex * ex + ey * ey;
        if (eq < 1) {
          if (ey < -0.35) return Pt(hf + 1.5, RAMP.nestBruise, { t: 1 }); // Lid hängt über die obere Hälfte
          if (Math.abs(ex) < 0.12) return { h: hf + 2, c: NEST_COL.pupil };
          return { h: hf + 1.8, c: eq < 0.45 ? NEST_COL.eye : '#9aa030' };
        }
        if (eq < 1.7) return Pt(hf + 1.2, RAMP.red, { t: -1 });
      }

      // Rostbleche mit Nieten; ein gezackter Riss lässt Fleisch durchquellen
      for (let i = 0; i < plates.length; i++) {
        const [pu, pv, rx, ry, a] = plates[i];
        const [qu, qv] = rot(u - pu, v - pv, a);
        const hp = secBox(qu, qv, rx, ry, 2.2);
        if (!hp) continue;
        // ein gezackter Riss quer übers Blech, am Rand breiter aufgebogen: dort quillt das Fleisch heraus
        const zig = Math.abs(((qu * 5 + i) % 1 + 1) % 1 - 0.5) * 0.16;
        if (Math.abs(qv - 0.05 - zig) < 0.035 + 0.06 * Math.abs(qu / rx) ** 2) {
          if (Math.abs(qv - 0.05 - zig) < 0.02) return Pt(hf + 1.6, RAMP.nestBruise, { t: -1 }); // dunkle Tiefe im Spalt
          return nestSkin(u, v, hf + hp + 1, s, { vk: 1.5 });
        }
        if (Math.abs(Math.abs(qu) - rx * 0.78) < 0.05 && Math.abs(Math.abs(qv) - ry * 0.7) < 0.05) return Pt(hf + hp + 0.5, RAMP.metal, { t: 1 });
        const scab = nestVein(u, v, s + i, 1.1); // dunkle Adern kriechen übers Blech
        return Un(strut, Pt(hf * 0.6 + hp + 1.5, scab ? RAMP.nestBruise : RAMP.rust, { t: vnoise(u * 7 + s, v * 7) > 0.66 ? -2 : -1 }));
      }

      // Fleisch: Pustelnester, nasse Glanzpunkte, Poren, sonst kranke Haut mit Blutergüssen
      const p = nestPust(u, v, hf, P);
      if (p) return Un(strut, p);
      if (nestWet(u, v, 0.35, 0.22, 0.06) || nestWet(u, v, -0.42, 0.18, 0.05)) return Un(strut, { h: hf + 1, c: NEST_COL.wet });
      for (const [pu, pv] of [[0.05, 0.3], [0.5, -0.35], [-0.1, 0.72]]) if (Math.hypot(u - pu, v - pv) < 0.05) return Un(strut, { h: hf - 1, c: '#1a0508' });
      return Un(strut, nestSkin(u, v, hf * 0.8, s, { m: RAMP.nestHive, vk: 1.3 }));
    };
  };
  SP.rockK = mkSpr(24, 24, lump(24, 7, false));
  SP.rockXLK = mkSpr(48, 48, lump(48, 11, true));

  // Wucherung (zerschießbar, mit Beute): violette Zyste in einem geplatzten Metallring, durch die dünne Haut
  // leuchtet der grünliche Inhalt (Zeichen für Beute, wie im Brutnest), Adern spannen sich darüber
  SP.cratehiveN = mkSpr(16, 16, (u, v) => {
    const h = ell(u, v, 0, 0, 0.88, 0.88, 6);
    if (!h) return null;
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u);
    // Rostring um die Zyste, an zwei Stellen aufgesprengt
    if (r > 0.7 && Math.sin(a * 1 + 0.6) > -0.85 && Math.sin(a + 2.6) > -0.9)
      return Pt(h + 1, RAMP.rust, { t: Math.sin(a * 6) > 0.6 ? 1 : -1 });
    const p = nestPust(u, v, h, [[-0.5, 0.42, 0.14], [0.48, -0.45, 0.12]]);
    if (p) return p;
    if (nestWet(u, v, -0.32, -0.4, 0.1)) return { h: h + 1, c: '#f4e0ff' };
    if (r < 0.5) {
      if (nestVein(u, v, 6, 1.4)) return Pt(h, RAMP.purple, { t: -2 });
      return { h, c: r < 0.2 ? '#eaff9a' : r < 0.36 ? '#c6e060' : '#8aa040' };
    }
    return nestSkin(u, v, h, 6, { m: RAMP.nestHive });
  });

  // Schranke (Glied, 16 x 16, wird gekachelt): gedrehter Strang aus violetten Muskelfasern wie ein Tau,
  // dunkle Adern dazwischen, nasser Glanz oben. Die Fasern hängen nur von ganzen Vielfachen von πu ab,
  // darum gehen die Glieder ohne Naht ineinander über. Pusteln, Klammern und Tropfen setzt nestGateFx
  // je Glied unterschiedlich darüber, damit das Band nicht wie gestempelt aussieht.
  SP.gatehiveN = mkSpr(16, 16, (u, v) => {
    const edge = 0.74 + 0.1 * Math.cos(Math.PI * u * 2);
    if (Math.abs(v) > edge) return null;
    const h = (1 - (v / edge) ** 2) * 6;
    if (v < -edge * 0.45 && Math.abs(Math.sin(Math.PI * u * 2 + 1)) < 0.35) return { h: h + 1, c: '#c8a0d0' }; // nasser Glanz
    // Tau-Fasern: schräge Bänder, die über das ganze Glied laufen (2 Windungen je Glied)
    const tw = Math.sin(v * 9 - Math.PI * u * 4);
    if (tw > 0.75) return Pt(h - 0.5, RAMP.nestBruise, { t: -1 }); // Furche zwischen den Fasern
    if (Math.abs(Math.sin(v * 17 + Math.PI * u * 2) + 0.3 * Math.cos(Math.PI * u * 6)) < 0.1) return Pt(h, RAMP.red, { t: -2 }); // Ader
    return Pt(h, RAMP.nestHive, { t: tw < -0.5 ? 1 : 0 });
  });

  // Nervenkern der Schranke: der helle, pinke Kern bleibt das Ziel; drumherum ein wulstiges Lid aus
  // violettem Fleisch mit Wimpern aus Nervenfasern, wie ein Auge, das aus dem Strang starrt
  SP.gateCoreN = mkSpr(12, 12, (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u);
    if (r < 0.3) return { h: 7, c: r < 0.15 ? '#fff4c8' : '#ff6ad5' };
    if (r < 0.4) return Pt(6, RAMP.red, { t: 0 }); // blutiger Hof um den Kern
    const da = Math.abs((((((a * 10) / TAU) % 1) + 1.5) % 1) - 0.5);
    if (r > 0.82 && r < 0.98 && da < 0.08) return Pt(3, RAMP.nestSick, { t: 1 }); // Nervenfasern
    const h = ell(u, v, 0, 0, 0.85, 0.85, 6);
    if (!h) return null;
    if (nestWet(u, v, -0.42, -0.45, 0.1)) return { h: h + 1, c: '#f4e0ff' };
    return Pt(h, nestBruise(u, v, 33) ? RAMP.nestBruise : RAMP.nestHive, { t: nestVein(u, v, 33, 1.5) ? -2 : 0 });
  });

  // Wrack (Rest eines abgeschossenen Kern-Gegners, 14 x 10): verbogenes Rostblech, aus dem Fleisch
  // und ein Rest Sehne hängt, ein paar Pusteln
  SP.wreckN = mkSpr(14, 10, (u, v) => {
    const hb = secBox(u, v, 0.9, 0.7, 2) * (0.5 + vnoise(u * 6, v * 6));
    const flesh = ell(u, v, 0.2, 0.25, 0.5, 0.55, 2.6);
    if (flesh > hb) {
      const p = nestPust(u, v, flesh, [[0.35, 0.3, 0.2]]);
      if (p) return p;
      return nestSkin(u, v, flesh, 35, { m: RAMP.nestHive, vk: 1.6 });
    }
    return Pt(hb, nestVein(u, v, 35, 1.2) ? RAMP.nestBruise : RAMP.rust, { t: -1 });
  });
}
buildNestHiveRocks();
// Kern-Felsen: eigener Buchstabe K statt H, damit die alten Trümmer (rockH) als Datei erhalten bleiben
ROCK_KEY.hive = 'K';

/* ---------- 2d. Mini-Boss Säurespeier im Kern-Stil (ab v0.5.33) ----------
   Der Säurespeier sieht jetzt aus wie ein Bewohner des Kerns: ein aufgeblähter Sack aus violetter, geäderter
   Haut mit Blutergüssen, in den rostige Panzerplatten der Station eingewachsen sind. Vorn sitzt ein rundes Maul mit
   zwei Reihen Nadelzähnen (offen: Schlund voll grüner Säure), darüber ein Nest aus fünf gelben Schlitzaugen.
   Anbauten: zwei rissige Knochenhörner, zwei Paar Spinnenbeine mit Klauen, Rostdornen auf dem Rücken und vier
   Fangarme mit Saugnäpfen, an deren Spitzen Säure hängt. Die Leitfarbe Säuregrün bleibt (Maul, Tropfen).
   Nur Optik: Trefferradius und Mechanik (Einatmen, Würgen) bleiben; das Bild ist größer (76 × 64 statt 60 × 50),
   der Leib selbst etwa so groß wie der Trefferkreis. Bewegtes (pochende Pusteln, Säurefäden, blinzelnde Augen)
   zeichnet nestMawFx. */

/** Lage der Augen auf dem Säurespeier-Sprite: [u, v, Radius] (u, v von -1 bis 1 über das ganze Bild). */
const NEST_MAW_EYES = [[0, -0.46, 0.075], [-0.2, -0.38, 0.065], [0.2, -0.38, 0.065], [-0.36, -0.22, 0.05], [0.36, -0.22, 0.05]];
/** Pusteln auf Schultern und Wangen des Säurespeiers: [u, v, Radius]. */
const NEST_MAW_PUST = [[-0.44, -0.42, 0.07], [0.47, -0.36, 0.06], [-0.5, 0.2, 0.06], [0.42, 0.34, 0.07], [0.12, -0.62, 0.05]];
/** Fangarme unter dem Maul: Ansatz u und Phase der Wellenform. */
const NEST_MAW_ARMS = [[-0.34, 0], [-0.13, 2], [0.13, 4], [0.34, 1]];

/** Formfunktion des Säurespeiers (open = Maul weit offen beim Einatmen). */
function nestMawShape(open) {
  const my = 0.2, // Mitte des Mauls
    mr = open ? 0.27 : 0.14; // Radius des Mauls
  return (u, v) => {
    let best = null;
    // Anbauten hinter und neben dem Leib (der Leib gewinnt, wo er höher ist)
    for (const s of [-1, 1]) {
      // Knochenhorn: gebogen, mit Querrissen, Spitze hell
      const horn = sprLimb(u, v, [[s * 0.26, -0.48], [s * 0.42, -0.78], [s * 0.66, -0.9], [s * 0.8, -0.99]], 0.07, 7, 0.12);
      if (horn) best = Un(best, Pt(horn.h, RAMP.bone, { t: horn.t > 0.75 ? 1 : Math.sin(horn.t * 34) > 0.7 ? -2 : 0 }));
      // Zwei Paar Spinnenbeine: Hüfte am Leib, Knie hoch außen, Klaue unten
      for (const [hy, ky, fy] of [[-0.12, -0.5, -0.02], [0.12, -0.18, 0.5]]) {
        const leg = sprLimb(u, v, [[s * 0.44, hy], [s * 0.82, ky], [s * 0.97, fy]], 0.055, 5, 0.5);
        if (leg) best = Un(best, Pt(leg.h, RAMP.nestHive, { t: Math.abs(leg.t - 0.5) < 0.05 ? 1 : Math.sin(leg.t * 40) > 0.8 ? -1 : 0 }));
        best = Un(best, Pt(sprSpike(u, v, s * 0.97, fy - 0.05, s * 0.9, fy + 0.18, 0.05, 4), RAMP.bone, { t: 1 }));
        // Knie: kleine Pustel
        if (Math.hypot(u - s * 0.82, v - ky) < 0.04) best = Un(best, { h: 6, c: NEST_COL.pust });
      }
      // Rostdornen an der Flanke
      for (let i = 0; i < 2; i++)
        best = Un(best, Pt(sprSpike(u, v, s * 0.5, -0.02 + i * 0.26, s * 0.7, -0.1 + i * 0.3, 0.06, 6), RAMP.rust, { t: 1 }));
    }
    // Rostdornen auf dem Rücken
    for (const du of [-0.12, 0, 0.12])
      best = Un(best, Pt(sprSpike(u, v, du, -0.5, du * 1.5, -0.78 - (du ? 0 : 0.08), 0.05, 7), RAMP.rust, { t: 1 }));
    // Fangarme mit Saugnäpfen unter dem Maul, an der Spitze grüne Säure
    if (v > 0.38)
      for (const [fx, ph] of NEST_MAW_ARMS) {
        const k = (v - 0.38) / 0.6, // 0 am Ansatz, 1 an der Spitze
          wob = fx + Math.sin(v * 9 + ph) * 0.06 + fx * k * 0.5,
          w = 0.065 * (1 - k * 0.75),
          d = Math.abs(u - wob);
        if (d >= w) continue;
        if (k > 0.88) best = Un(best, { h: 3, c: '#9cff6a' });
        else if (Math.sin(v * 46) > 0.55 && d < w * 0.55) best = Un(best, Pt(3.5, RAMP.nestBruise, { t: 2 }));
        else best = Un(best, Pt(3.5, RAMP.nestHive, { t: d < w * 0.4 ? 1 : 0 }));
      }
    // Leib: aufgeblähter Sack, leicht unregelmäßig
    const h = ell(u, v, 0, -0.02, 0.56, 0.6, 12) * (0.92 + 0.16 * vnoise(u * 3 + 9, v * 3));
    if (!h) return best;
    const body = (() => {
      // Maul: zwei Reihen Nadelzähne (ragen über den Rand in den Schlund), Schlund, wulstige Lippen
      const md = Math.hypot(u / mr, (v - my) / (mr * 0.95)),
        a = Math.atan2(v - my, u);
      for (const [r0, n, sh] of [[0.72, 14, 0], [1.12, 11, 0.5]]) {
        // Zahnreihe: dreieckige Nadeln, Spitze innen (k = 0), Fuß außen (k = 1)
        const f = ((a / TAU) * n + sh + 10) % 1,
          k = (md - r0) / 0.5;
        if (k > -0.02 && k < 1 && Math.abs(f - 0.5) < 0.2 * k + 0.025) return { h: h + 2, c: k < 0.45 ? '#f4ecd8' : '#bfae8a' };
      }
      if (md < 1) {
        if (!open) return { h: h - 4, c: md < 0.5 ? '#3a0a12' : '#1a0610' };
        const r = Math.hypot(u, v - my - 0.03);
        if (Math.hypot(u + 0.07, v - my + 0.01) < 0.035 || Math.hypot(u - 0.06, v - my - 0.07) < 0.025) return { h: h - 3, c: '#e8ffb0' }; // Blasen
        return { h: h - 4, c: r < mr * 0.5 ? '#9cff6a' : r < mr * 0.68 ? '#4a8a2a' : '#2a0306' };
      }
      if (md < 1.9) return Pt(h + 1.5 - (md - 1.5) * 2, nestBruise(u, v, 33) ? RAMP.flesh : RAMP.nestBruise, { t: md < 1.65 ? 1 : 0 });
      // Augennest
      for (const [eu, ev, er] of NEST_MAW_EYES) {
        const d = Math.hypot(u - eu, v - ev);
        if (d < er) {
          if (Math.abs(u - eu) < er * 0.2 && d < er * 0.8) return { h: h + 2, c: NEST_COL.pupil };
          if (d < er * 0.35 && u < eu && v < ev) return { h: h + 2, c: NEST_COL.pustLit };
          return { h: h + 2, c: NEST_COL.eye };
        }
        if (d < er * 1.45) return Pt(h + 1.5, RAMP.nestBruise, { t: 1 }); // geschwollenes Lid
      }
      const p = nestPust(u, v, h, NEST_MAW_PUST);
      if (p) return p;
      if (nestWet(u, v, -0.3, -0.5, 0.05) || nestWet(u, v, 0.28, -0.08, 0.04)) return { h: h + 1, c: NEST_COL.wet };
      // Eingewachsene Rostplatten an den Flanken, zwischen ihnen quillt Fleisch heraus
      const side = Math.abs(u);
      if (side > 0.3 && v > -0.34 && v < 0.3) {
        const row = Math.floor((v + 0.34) / 0.16),
          lv = (v + 0.34) / 0.16 - row;
        if (lv > 0.18 && lv < 0.88 && side < 0.52 - row * 0.02)
          return Pt(h + 1, RAMP.rust, { t: Math.abs(lv - 0.5) > 0.28 ? -1 : hash(row, u > 0 ? 3 : 4) > 0.6 ? 1 : 0 });
        return Pt(h + 0.5, RAMP.flesh, { t: -1 });
      }
      return nestSkin(u, v, h, 31, { m: RAMP.nestHive, crease: 9, vk: 1.2 });
    })();
    return Un(best, body);
  };
}

/** Erzeugt die beiden Sprites des Säurespeiers (assets.js legt danach die PNG-Dateien darüber). */
function buildNestMaw() {
  SP.en_maw = mkSpr(76, 64, nestMawShape(0));
  SP.en_mawOpen = mkSpr(76, 64, nestMawShape(1));
}
buildNestMaw();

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
    // Befallener Kern (ab v0.5.21)
    case 'host':
      nestDrip(x, y + 6, tt * 0.7 + s, 3, '#e05050'); // Blut sabbert aus dem Saugloch
      break;
    case 'husk':
      nestDrip(x - 1, y + 6, tt * 0.5 + s, 4, NEST_COL.slime); // Schleim aus der unteren Fuge
      break;
    case 'nerve':
      nestSynapses(e, x, y);
      break;
  }
}

/**
 * Bewegtes am Säurespeier (ab v0.5.33), aus drawSectorEnemy nach dem Sprite: die Pusteln pochen im
 * Doppelschlag, die Augen blinzeln einzeln, an den Fangarmspitzen hängen Säuretropfen, beim Einatmen läuft
 * Säure aus beiden Mundwinkeln. x/y = Mitte in Spielpixeln; ein Bildpunkt (u, v) liegt bei x + u * 38, y + v * 32.
 */
function nestMawFx(e, x, y) {
  const open = e.ph == 'suck',
    beat = Math.max(0, Math.sin(tt * 6)) * (Math.sin(tt * 3) > 0 ? 1 : 0.45);
  // Pochende Pusteln
  for (const [pu, pv, pr] of NEST_MAW_PUST) {
    const px = x + pu * 38,
      py = y + pv * 32;
    gxCircle(px, py, pr * 18 + beat * 0.6, NEST_COL.pustLit, 0.15 + beat * 0.35);
    gxGlow(px, py, 3 + beat * 1.5, NEST_COL.pust, 0.15 * beat);
  }
  // Blinzeln: jedes Auge schließt sich kurz zu seiner eigenen Zeit (Lid in Hautfarbe)
  NEST_MAW_EYES.forEach(([eu, ev, er], i) => {
    if (((tt * 0.45 + i * 0.37) % 1) < 0.06) gxCircle(x + eu * 38, y + ev * 32, er * 36, RAMP.nestHive[3], 1);
  });
  // Säure an den Fangarmspitzen
  NEST_MAW_ARMS.forEach(([fx, ph], i) => {
    const tip = fx + Math.sin(0.96 * 9 + ph) * 0.06 + fx * 0.5;
    nestDrip(x + tip * 38, y + 30, tt * 0.6 + i * 0.29, 3, '#9cff6a');
  });
  // Beim Einatmen: Säurefäden aus den Mundwinkeln
  if (open) for (const s of [-1, 1]) nestDrip(x + s * 8, y + 12, tt * 0.9 + (s > 0 ? 0.5 : 0), 5, '#9cff6a');
}

/**
 * Zappelnde Beinchen und Saugrüssel, unter dem Sprite gezeichnet (aus drawSectorEnemy vor spr()).
 * Wirt: drei Beinpaare im Krabbeltakt, Rüssel zum Wrack mit Saftperlen, die zum Wirt wandern.
 * Parasit: zwei Beinpaare; geduckt zittern sie schnell, festgeklammert greifen sie nach innen.
 */
function nestUnder(e, x, y) {
  if (!nestOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1;
  if (e.k == 'host') {
    if (e.tw) {
      // Saugrüssel: dicker Fleischschlauch vom Kopf zum Wrack, darin Perlen, die zum Wirt fließen
      const wx = lx(e.tw[0]),
        wy = lx(e.tw[1]);
      gxLine(x, y + 4, wx, wy, 1.5, '#2c0e18', 0.9);
      gxLine(x, y + 4, wx, wy, 0.75, '#83304a', 0.9);
      for (let k = 0; k < 3; k++) {
        const f = (tt * 1.4 + k / 3 + s) % 1;
        gxCircle(wx + (x - wx) * f, wy + (y + 4 - wy) * f, 0.7, '#9cff6a', 0.8);
      }
    }
    for (let j = 0; j < 3; j++)
      for (const d of [-1, 1]) {
        // Gegenläufiger Takt links/rechts wie bei einem krabbelnden Insekt
        const step = Math.sin(tt * 14 + j * 2.1 + (d > 0 ? Math.PI : 0) + s * 6),
          bx = x + d * 4,
          by = y - 1.5 + j * 2,
          kx = x + d * 7,
          ky = by - 1 + step * 0.6;
        gxLine(bx, by, kx, ky, 0.75, '#74464a');
        gxLine(kx, ky, kx + d * 1.2, ky + 2 + step * 0.8, 0.5, '#a07070');
      }
  } else if (e.k == 'parasite') {
    const att = e.att >= 0,
      tw = e.st == 1 ? Math.sin(tt * 40) * 0.6 : Math.sin(tt * 12 + s * 6) * 0.5;
    for (let j = 0; j < 2; j++)
      for (const d of [-1, 1]) {
        const by = y - 0.5 + j * 2,
          kx = x + d * (att ? 3.5 : 5),
          ky = by + (att ? -1.5 : 0.5) + tw * d;
        gxLine(x + d * 2.5, by, kx, ky, 0.5, '#8461b0');
      }
  }
}

/**
 * Nervenbahnen vom Nervenknoten zu seinen Wachzellen: dünne Fäden, über die helle Reizfunken laufen,
 * dazu zuckende Nervenenden am Rand. Liest nur den Spielzustand.
 */
function nestSynapses(e, x, y) {
  let j = 0;
  for (const c of G.en) {
    if (c.k != 'cell' || c.nid != e.id || c.dead) continue;
    const cx = lx(c.x),
      cy = lx(c.y),
      f = (tt * 1.1 + j * 0.17) % 1;
    gxLine(x, y, cx, cy, 0.5, '#8461b0', 0.35);
    gxCircle(x + (cx - x) * f, y + (cy - y) * f, 0.7, '#fff4c8', 0.9);
    j++;
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.sin(tt * 9 + k * 1.7) * 0.12;
    gxLine(x + Math.cos(a) * 6.5, y + Math.sin(a) * 6.5, x + Math.cos(a) * 8.5, y + Math.sin(a) * 8.5, 0.5, '#a07070', 0.7);
  }
}

/**
 * Verwundbares Gewebe des Hybrid-Turms: pochende Geschwulst an einem Stiel, mit dunklem Rand, Adern,
 * einer Pustel und Schleim. Bleibt rosa mit rotem Leuchten, damit man das Ziel erkennt.
 * x/y = Turmmitte, tx = Mitte des Gewebes, dir = Richtung zur Feldmitte (+1/-1).
 */
function nestHiveTissue(x, y, tx, dir) {
  const r = 4 + Math.sin(tt * 5) * 0.7;
  gxLine(x + dir * 4, y, tx, y, 1.5, '#521a2b');
  gxCircle(tx, y, r + 0.6, '#2c0e18');
  gxCircle(tx, y, r, '#83304a');
  gxCircle(tx - 0.6, y - 0.6, r - 1.2, '#b85a6f');
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + 0.4;
    gxLine(tx, y, tx + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, 0.5, '#2c0e18', 0.8);
  }
  gxCircle(tx + dir * 1.5, y + 1.5, 1.1, NEST_COL.pustRim);
  gxCircle(tx + dir * 1.5, y + 1.5, 0.7, NEST_COL.pust);
  gxCircle(tx - 1.5, y - 2, 0.7, NEST_COL.wet, 0.7);
  gxGlow(tx, y, 8, '#ff3b6b', 0.4);
  nestDrip(tx, y + r, tt * 0.6 + y * 0.01, 3, NEST_COL.slime);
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

/* ---------- 3b. Bewegtes an den Kern-Hindernissen (ab v0.5.24, aus drawObstacle) ---------- */

/**
 * Kern-Klumpen leben: die Pusteln pochen im Doppelschlag, unten tropft Schleim, und der große Klumpen
 * blinzelt mit seinem Auge und schaut dem nächsten Schiff nach. b = Hindernis aus G.ob, x/y = Mitte und
 * d = gezeichnete Größe in Spielpixeln. Nur Zeichnen, ändert keinen Zustand.
 */
function nestRockFx(b, x, y, d) {
  const hr = d / 2, // Bildradius: (u, v) im Sprite = Versatz / hr
    s = (b.sd || 0) * 0.137; // eigener Takt je Klumpen
  // Pusteln: Doppelschlag (stark, schwach, Pause), etwas versetzt je Pustel
  NEST_ROCK.pust.forEach(([pu, pv, pr], j) => {
    const beat = Math.max(0, Math.sin(tt * 6 + s + j * 0.7)) * (Math.sin(tt * 3 + s) > 0 ? 1 : 0.4);
    gxCircle(x + pu * hr, y + pv * hr, pr * hr * (0.5 + 0.35 * beat), NEST_COL.pust, 0.25 + 0.5 * beat);
  });
  // Schleim tropft unten aus der Masse
  nestDrip(x - hr * 0.2, y + hr * 0.78, tt * 0.45 + s, hr > 15 ? 5 : 3, NEST_COL.slime);
  if (hr > 15) nestDrip(x + hr * 0.45, y + hr * 0.7, tt * 0.38 + s + 0.5, 4, '#b07ac0');
  if (b.r < 36) return; // nur der große Klumpen hat ein Auge
  // Auge: Iris schaut zum nächsten lebenden Schiff
  const [eu, ev, erx, ery] = NEST_ROCK.eye,
    ex = x + eu * hr,
    ey = y + ev * hr,
    rx = erx * hr,
    ry = ery * hr;
  let tx = ex,
    ty = ey + 20, // ohne Schiff: Blick nach unten
    best = 1e9;
  for (const p of G.players || []) {
    if (!alive(p)) continue;
    const dd = Math.hypot(lx(p.x) - ex, lx(p.y) - ey);
    if (dd < best) [best, tx, ty] = [dd, lx(p.x), lx(p.y)];
  }
  const a = Math.atan2(ty - ey, tx - ex),
    ox = Math.cos(a) * rx * 0.45,
    oy = Math.sin(a) * ry * 0.35;
  gxCircle(ex, ey, ry * 0.95, '#9aa030'); // Augapfel, gelblich trüb
  gxCircle(ex + ox, ey + oy, ry * 0.75, NEST_COL.eye);
  gxRect(snap(ex + ox - 0.5), snap(ey + oy - ry * 0.7), 1, ry * 1.4, NEST_COL.pupil); // Schlitzpupille
  // Blinzeln: alle paar Sekunden senkt sich das schwere Lid kurz über das ganze Auge
  const cyc = (tt * 0.3 + s) % 1,
    shut = cyc < 0.05 ? 1 - Math.abs(cyc - 0.025) / 0.025 : 0;
  const lid = 0.35 + 0.65 * shut; // Anteil des Auges, den das Lid bedeckt (offen hängt es halb)
  gxRect(ex - rx, ey - ry, rx * 2, ry * 2 * lid, '#3d1028');
  gxRect(ex - rx, ey - ry + ry * 2 * lid - 0.5, rx * 2, 0.5, '#7a2a48'); // Lidkante
}

/**
 * Bewegtes an einer Kern-Schranke: je Glied (fest über hash, also ohne Flackern) eine pochende Pustel,
 * eine Rostklammer oder ein Schleimfaden, der nach unten tropft. x0/x1 = Enden, y = Mitte, tw = Gliedbreite,
 * n = Zahl der Glieder, sd = Muster der Schranke. Nur Zeichnen.
 */
function nestGateFx(x0, y, tw, n, sd) {
  for (let i = 0; i < n; i++) {
    const kind = hash(i, sd + 41),
      cx = x0 + tw * (i + 0.25 + 0.5 * hash(i + 3, sd)),
      side = hash(i + 9, sd) > 0.5 ? 1 : -1;
    if (kind < 0.3) {
      // Pustel, pocht im Doppelschlag
      const beat = Math.max(0, Math.sin(tt * 6 + i)) * (Math.sin(tt * 3 + i * 0.5) > 0 ? 1 : 0.4);
      gxCircle(cx, y + side * 2.5, 2.6, NEST_COL.pustRim);
      gxCircle(cx, y + side * 2.5, 1.6 + beat * 0.6, NEST_COL.pust);
      gxCircle(cx - 0.5, y + side * 2.5 - 0.5, 0.5, NEST_COL.pustLit, 0.8);
    } else if (kind < 0.45) {
      // Rostklammer quer über den Strang
      gxRect(snap(cx - 1), y - 5, 2, 10, '#6a3d22');
      gxRect(snap(cx - 1), y - 5, 0.5, 10, '#9a6038');
      gxRect(snap(cx - 0.5), y - 0.5, 1, 1, '#9aaac0');
    } else if (kind < 0.7) {
      nestDrip(cx, y + 4.5, tt * 0.4 + hash(i + 5, sd), 4, i % 2 ? NEST_COL.slime : '#b07ac0');
    }
  }
}

/* ---------- 5. Klänge des Befallenen Kerns (Musik lv2 in js/audio.js, ab v0.5.33) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.nestHeart = 0.55;
MIX.nestBreath = 0.09;
MIX.nestSquelch = 0.16;

/**
 * Nasses Schmatzen: kurzes Rauschen durch einen engen Bandpass, dessen Frequenz schnell nach unten rutscht
 * (wie Lippen, die sich von Schleim lösen), dazu ein tiefes "Blubb" (Sinus, der absackt).
 * t = Zeit, vol = Lautstärke, f0 = Startfrequenz des Filters, d = Dauer.
 */
function nestSlurp(t, vol, f0, d, dest) {
  const s = AC.createBufferSource(),
    f = AC.createBiquadFilter(),
    g = AC.createGain();
  s.buffer = NB;
  s.loop = true;
  f.type = 'bandpass';
  f.Q.value = 9;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f0 * 0.25, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f);
  f.connect(g);
  g.connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + d + 0.02);
  tone(f0 * 0.18, t + d * 0.3, d * 0.8, 'sine', vol * 0.5, dest, f0 * 0.08, 0.004);
}

/**
 * Neue Instrumente des Kerns (über INSTR_EXT in playStep, je Sechzehntel):
 * nestHeart    Herzschlag des Schwarms: nasses "Lub-Dub" auf 1 und 3 (tiefer Sinus, der absackt, dumpfer Anschlag
 *              und ein schmatzender Nachklang), jeder vierte Takt stolpert mit einem dritten, schwachen Schlag.
 * nestBreath   Atmen: alle zwei Takte ein langes Einatmen (Rauschen, dessen Filter steigt und anschwillt), dann ein
 *              tieferes, raues Ausatmen; klingt, als atme die ganze Station.
 * nestSquelch  Schmatzen und Blubbern: zwei bis vier nasse Laute je Takt an wechselnden Stellen (nestSlurp),
 *              manchmal ein schleimiges Gluckern aus drei schnellen Blasen.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, MX } = c;

  if (on('nestHeart') && (st == 0 || st == 3 || st == 8 || st == 11 || (barNo % 4 == 3 && st == 13))) {
    const k = st % 8 == 0 ? 1 : st == 13 ? 0.35 : 0.6,
      f = st % 8 == 0 ? 62 : 52;
    tone(f, t, 0.26, 'sine', MX.nestHeart * k, drumG, f * 0.5, 0.003);
    noise(t, 0.07, MX.nestHeart * 0.2 * k, 'lowpass', 240, drumG); // dumpfer Anschlag
    nestSlurp(t + 0.02, MX.nestHeart * 0.08 * k, 900, 0.14, drumG); // nasser Nachklang
  }

  if (on('nestBreath') && barNo % 2 == 0 && st == 0) {
    sweep(t, barLen * 1.1, MX.nestBreath, 260, 1400, padF); // Einatmen
    // Ausatmen: tiefer und rauer, fällt ab
    sweep(t + barLen * 1.15, barLen * 0.8, MX.nestBreath * 1.3, 900, 180, padF);
  }

  if (on('nestSquelch')) {
    // zwei bis vier Stellen je Takt, aus dem Takt abgeleitet (gleicher Takt klingt gleich)
    if (st % 2 == 1 && hash(barNo * 11, st) > 0.72)
      nestSlurp(t, MX.nestSquelch * (0.6 + hash(st, barNo) * 0.5), 1200 + hash(barNo, st * 3) * 1800, 0.09 + hash(st * 5, barNo) * 0.1, padF);
    // Gluckern: drei schnelle Blasen, jeden dritten Takt
    if (barNo % 3 == 1 && st == 6)
      for (let k = 0; k < 3; k++) tone(300 + k * 120, t + k * dur * 0.4, dur * 0.5, 'sine', MX.nestSquelch * 0.45, padF, 120 + k * 40, 0.003);
  }
});

/* ---------- 6. Boss-Thema des Mutterkerns (ab v0.6.38, Teilwechsel in js/mcore.js) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.nestGaze = 0.022;
MIX.nestRace = 0.4;

/**
 * Instrumente des Mutterkern-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * nestGaze  der Blick: alle zwei Takte ein hohes, dünnes Fiepen zwei Oktaven über dem Akkord, das langsam
 *           anschwillt und dabei einen Halbton nach oben gezogen wird, dann wie ein Lidschlag jäh abreißt.
 * nestRace  das rasende Herz (Phase 3): zusätzliche Schläge zwischen den Schlägen von 'heart', so schlägt das
 *           Herz doppelt so schnell; tiefer Sinus, der absackt, mit nassem Anschlag.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, barLen, barNo, root, MX } = c;

  if (on('nestGaze') && barNo % 2 == 0 && st == 0) {
    const f = mtof(root + 36),
      len = barLen * 1.9;
    tone(f, t, len, 'sine', MX.nestGaze, bellG, f * 1.06, len * 0.85); // schwillt an und steigt
    tone(f * 1.5, t, len, 'triangle', MX.nestGaze * 0.3, bellG, f * 1.59, len * 0.9); // fahle Quinte darüber
  }

  if (on('nestRace') && (st == 4 || st == 12 || st == 6 || st == 14)) {
    const lub = st == 4 || st == 12;
    tone(lub ? 78 : 60, t, lub ? 0.13 : 0.1, 'sine', MX.nestRace * (lub ? 1 : 0.65), drumG, lub ? 34 : 28);
    if (lub) noise(t, 0.04, MX.nestRace * 0.12, 'lowpass', 500, drumG); // nasser Anschlag
  }
});

/*
 * Boss-Thema Mutterkern 'boss_mother': D-Moll wie das Brutnest. Das Leitmotiv ist ein starrendes Drei-Ton-Motiv
 * D–F–E, das wie ein Lidschlag auf den Herzschlag fällt; darüber fiept der Blick. Teil 1 lauert (Kick, Herz,
 * Galopp-Bass), Teil 2 wird dichter (Arpeggio, Chor, Blech, Motiv eine Oktave höher), Teil 3 bringt das rasende
 * Herz, den Doppel-Kick und das phrygische Es (die kleine Sekunde über D) als letzte Drohung.
 */
bossSongAdd('boss_mother', {
  lead: 'sawtooth',
  cut: 2200,
  stages: [
    { bpm: 144, order: [0, 1] },
    { bpm: 152, order: [2, 3] },
    { bpm: 160, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Blick: Herz und Bass lauern, das Motiv tastet sich heran
    {
      ch: 'Dm Dm Bb A',
      play: 'kick heart bass16 nestGaze drone hat lead',
      mel: 'D5 - F5 - E5 - - - | . . . . . . . . | D5 - F5 - E5 - - - | C#5 - - - - - . .'
    },
    {
      ch: 'Dm Bb Gm A Dm Bb C A',
      play: 'kick snareHalf hat heart bass16 nestGaze pad lead',
      mel:
        'D5 - F5 - E5 - - - | D5 - - - A4 - - - | G4 - Bb4 - A4 - - - | E5 - - - C#5 - - - |' +
        'D5 - F5 - E5 - - - | F5 - - - D5 - Bb4 - | C5 - E5 - G5 - E5 - | C#5 - - - - - - -'
    },
    // Teil 2 · Doppelblick: Motiv eine Oktave höher, Arpeggio, Chor und Blech
    {
      ch: 'Dm Bb Gm A Dm Bb Gm A',
      play: 'kick snare hat16 heart bass16 arp16 nestGaze choir stab lead',
      mel:
        'D6 - F6 - E6 - D6 - | Bb5 - - - F5 - D5 - | G5 - Bb5 - D6 - Bb5 - | A5 - C#6 - E6 - - - |' +
        'D6 - F6 - E6 - - - | F6 - E6 - D6 - Bb5 - | G5 - Bb5 - A5 - G5 - | A5 - - - C#6 - - -'
    },
    {
      ch: 'Gm Gm A A',
      play: 'kick snare hat16 heart bass16 nestGaze choir dist riser lead',
      mel: 'G5 - - - Bb5 - A5 - | G5 - - - D5 - - - | E5 - - - F5 - E5 - | C#5 - - - - - - -'
    },
    // Teil 3 · Raserei: das Herz rast, Doppel-Kick, das Motiv voll und mit dem drohenden Es
    {
      ch: 'Dm Bb Gm A Dm Bb Eb A',
      play: 'kick8 snare hat16 heart nestRace bass16 arp16 dist stab choir nestGaze lead',
      mel:
        'D6 - F6 E6 - D6 F6 - | A6 - - - F6 - D6 - | G6 - F6 - E6 - D6 - | C#6 - E6 - A6 - - - |' +
        'D6 - F6 E6 - D6 F6 - | Bb6 - A6 - F6 - D6 - | G6 - - - Eb6 - Bb5 - | A5 - C#6 - E6 - A6 -'
    },
    {
      ch: 'Bb Eb A A',
      play: 'kick8 snare hat16 heart nestRace bass16 dist stab choir bell riser lead',
      mel: 'F6 - - - D6 - Bb5 - | G6 - - - Eb6 - Bb5 - | A6 - - - - - E6 - | C#6 - - - - - - -'
    }
  ]
});
