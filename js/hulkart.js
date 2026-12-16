/* Biostorm · Wiedergänger im Schiffsfriedhof (ab v0.5.28)
   Im Schiffsfriedhof (grave) sehen die normalen Gegner aus wie Maschinen der verlorenen Flotte, die nach Jahren im
   Dunkeln wieder angesprungen sind: rostzerfressene Rümpfe, aus deren Nieten und Brandlöchern Rostfahnen nach
   hinten laufen, aufgerissene Platten mit freiliegenden Spanten wie Rippen, gesprungene Cockpitscheiben, hinter
   denen noch der tote Pilot sitzt, und matte Bernsteinlichter, die flackern wie kurz vor dem Ausfall.
   Passend zum Totenadmiral (Brandlöcher, Spanten, zerrissene Sonnensegel).
   Nur Optik: Bildgrößen, Trefferradien und Werte bleiben wie bei der alten Variante, darum passen die
   Trefferzonen weiter zum Bild. Warnfarben (Suchscheinwerfer der Bergungsdrohne, rotes Auge des Geschützturms,
   Blinklicht der Treibmine, Warnlinie der Enterkapsel) bleiben hell.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (Rostfahne, Brandloch, toter Pilot hinter Glas, Spantenriss, Rumpfplatte)
   2. Sprites der Variante "W" (Wiedergänger): jellyW, dartW, splitW, miniW, en_turretW und die
      Schiffsfriedhof-Gegner en_salvW, en_dturretW/en_dturretOnW, en_dmineW, en_boarderW, der Abschleppkreuzer
      en_towW mit Haken en_towHookW (Mini-Boss) und die Trümmer debrisW, alle als PNG in assets/manifest.js
   2b. Hindernisse des Sektors (rockG, rockXLG, crategrave, gategrave): Rumpfstücke mit Rost, Brandloch und
      freien Spanten, Kälteschlafkapsel mit totem Schläfer, rostiger Gitterträger
   3. Bewegte Zusätze (hulkFx): flackernde Positionslichter, Funken aus abgerissenen Kabeln, entweichende Luft
   2c. Totenadmiral leicht angeglichen: Rostfahnen auf dem Rumpf (SP.admBody), flackernde Bernsteinlichter
   4. Abschuss: rostige Explosion (pfxRustBlast): Explosion des Sektors, dazu Rostplatten, Rostflocken, Rostwolke
   5. Klänge der toten Flotte für die Musik lv5 (ab v0.5.30): Rumpfschlag, Kettenrasseln, knarzender Stahl, Notruf
      (hulkHull, hulkChain, hulkCreak, hulkSignal über INSTR_EXT)

   Haken: nestSpr() (js/nestart.js) wählt im Schiffsfriedhof die Variante W; drawEnemy (js/render.js) und die
   Zeichnung der Schiffsfriedhof-Gegner (js/grave.js) rufen danach hulkFx(); killE (js/game.js) wählt das Material
   'rust' für pfxExplosion (js/particles.js). Alle anderen Sektoren behalten ihre Gegner.
   Geladen nach js/smeltart.js (braucht mkSpr, Pt, Un, ell, rot, vnoise, hash, sprSpike, sprLimb, sprGrow aus
   js/sprites.js und artBox, artSegD, artCell aus js/sectorart.js).
   Globale Namen beginnen mit hulk/HULK_ (grave/GRAVE_ gehört der Spiellogik in js/grave.js).
   Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Totes Rumpfmetall: kaltes Grau mit einem Stich Oliv, etwas heller als der Boden, damit die Gegner im Dunkeln
// als Umriss lesbar bleiben; dazu Rost in zwei Stufen (Fahnen und durchgefressene Stellen)
RAMP.hulk = ['#050607', '#111517', '#21282a', '#374140', '#58635f', '#8c978e'];
RAMP.hulkRust = ['#0c0604', '#21100a', '#3e1d10', '#663218', '#924d26', '#c0773e'];
for (const k of ['hulk', 'hulkRust']) RGB[k] = RAMP[k].map(rgbOf);

/** Feste Farben: Lichter der Flotte, Glas, Knochen, Brandlöcher. */
const HULK_COL = {
  lamp: '#ffc96a', // mattes Bernsteinlicht (Positionslichter, Fenster)
  lampDim: '#7a5420', // dasselbe Licht kurz vor dem Ausfall
  glass: '#10201f', // Cockpitscheibe, fast schwarz
  glassHi: '#3e5a56', // Spiegelung und Sprünge im Glas
  bone: '#d6ccb0', // Schädel des toten Piloten
  boneDark: '#6e664f', // Augenhöhlen, Schatten am Schädel
  hole: '#030202', // Inneres eines Brandlochs
  ember: '#ff8a3a', // letzte Glut am Rand frischer Löcher
  air: '#dfe6e8' // entweichende Luft aus Lecks (hulkVent)
};

/** Ist gerade der Schiffsfriedhof aktiv? */
const hulkOn = () => typeof PAL != 'undefined' && PAL.th == 'grave';

/**
 * Rostfahne: Unter Nieten und Löchern läuft Rost in schmalen Streifen nach unten (zur Kamera hin = nach hinten im
 * Flug). Spalten der Breite 1/k, jede zweite bis dritte hat eine Fahne mit eigenem Anfang und eigener Länge.
 * s verschiebt das Muster je Gegnerart. Liefert die Stärke 0 (kein Rost) bis 1 (frisch, kräftig).
 */
function hulkRustRun(u, v, s, k = 5) {
  const col = Math.floor((u + 1) * k + s * 3),
    f = (u + 1) * k + s * 3 - col; // Lage in der Spalte 0..1
  if (hash(col, s * 13 + 1) < 0.5) return 0;
  const top = -0.8 + hash(col, s * 13 + 2) * 1.1, // Anfang der Fahne
    len = 0.25 + hash(col, s * 13 + 3) * 0.7,
    w = 0.22 * (1 - (v - top) / len); // wird nach unten schmaler
  if (v < top || v > top + len || Math.abs(f - 0.5) > w) return 0;
  return 1 - (v - top) / len;
}

/**
 * Brandloch an (cx, cy) mit Radius r: schwarzes Inneres, ein dünner Glutrand (glow) und ein verkohlter Hof.
 * h = Höhe der Platte. Gibt ein Pixel zurück oder null.
 */
function hulkHole(u, v, cx, cy, r, h, glow = 0) {
  const d = Math.hypot((u - cx) * 1.1, v - cy) * (1 + 0.25 * vnoise(u * 9 + cx * 7, v * 9));
  if (d < r * 0.5) return { h: Math.max(0.5, h - 3), c: HULK_COL.hole };
  if (d < r * 0.62 && glow) return { h: h - 1, c: HULK_COL.ember };
  if (d < r) return Pt(h - 0.5, RAMP.scorch, { t: d < r * 0.75 ? -2 : -1 });
  return null;
}

/**
 * Toter Pilot hinter gesprungenem Glas: dunkle Scheibe (Ellipse um (cx, cy), Radien rx/ry), darin ein blasser
 * Schädel mit zwei Augenhöhlen, quer ein Sprung durchs Glas. h = Höhe der Scheibe.
 */
function hulkCockpit(u, v, cx, cy, rx, ry, h) {
  const q = ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2;
  if (q > 1) return null;
  const su = (u - cx) / rx,
    sv = (v - cy) / ry;
  // Sprung im Glas: eine geknickte Linie von oben links nach unten rechts
  const crack = Math.abs(sv - su * 0.8 - 0.15 * Math.sign(su)) < 0.09;
  if (q > 0.72) return { h: h + 0.3, c: crack ? HULK_COL.glassHi : '#2a3432' }; // Rahmen
  if (crack) return { h: h + 0.4, c: HULK_COL.glassHi };
  // Schädel: runde Kalotte, zwei dunkle Höhlen, schmaler Kiefer
  const skull = su * su * 1.6 + (sv + 0.1) ** 2 * 2.4 < 0.55 || (Math.abs(su) < 0.28 && sv > 0.2 && sv < 0.62);
  if (skull) {
    const socket = Math.hypot(Math.abs(su) - 0.26, sv + 0.05) < 0.17,
      nose = Math.abs(su) < 0.06 && sv > 0.18 && sv < 0.3;
    return { h: h + 0.2, c: socket || nose ? HULK_COL.boneDark : HULK_COL.bone };
  }
  // Spiegelung oben links
  if (su < -0.35 && sv < -0.3 && su + sv > -1.1) return { h: h + 0.4, c: HULK_COL.glassHi };
  return { h: h + 0.1, c: HULK_COL.glass };
}

/**
 * Spantenriss: wo die Beplankung fehlt (Rauschen über lim), liegen die Spanten frei wie Rippen über dem dunklen
 * Inneren. Liefert ein Pixel oder null (dann ist an der Stelle Beplankung). h = Höhe der Platte, s = Muster,
 * a = Richtung der Spanten (0 = quer).
 */
function hulkRibs(u, v, h, s, lim = 0.7, a = 0) {
  if (vnoise(u * 3.2 + s * 5, v * 3.2 + s) < lim) return null;
  const [p] = rot(u, v, a);
  if (Math.abs(((p * 6 + s) % 1 + 1) % 1 - 0.5) < 0.16) return Pt(h - 0.5, RAMP.hulk, { t: 1 }); // Spant
  return { h: Math.max(0.5, h - 2.5), c: '#080605' }; // dunkles Inneres
}

/**
 * Rumpfplatte der Wiedergänger an (u, v) mit Höhe h: Plattenfugen (Abstand 1/k), Nieten an den Fugen,
 * Rostfahnen, fleckige Verkohlung. s = Muster je Gegnerart, t = Grundton.
 */
function hulkPlate(u, v, h, s, t = 0, k = 3) {
  if (h <= 0) return null;
  const gu = (((u + 1) * k) % 1 + 1) % 1,
    gv = (((v + 1) * k * 0.8) % 1 + 1) % 1;
  if (gu < 0.06 || gv < 0.06) return Pt(h - 0.3, RAMP.hulk, { t: t - 2 }); // Fuge
  if (gv < 0.16 && Math.abs((gu * 4) % 1 - 0.5) < 0.18) return Pt(h + 0.4, RAMP.hulk, { t: t + 1 }); // Niete
  const rr = hulkRustRun(u, v, s);
  if (rr > 0) return Pt(h, RAMP.hulkRust, { t: rr > 0.6 ? 0 : -1 });
  if (vnoise(u * 4 + s * 7, v * 4 + s * 2) > 0.7) return Pt(h, RAMP.scorch, { t: -1 }); // verkohlt
  return Pt(h, RAMP.hulk, { t });
}

/* ---------- 2. Sprites der Variante W ---------- */

/** Erzeugt die Sprites der Wiedergänger. Gleiche Bildgrößen wie Variante M bzw. die alten Sektor-Sprites. */
function buildHulkSprites() {
  // Landekapsel (statt Qualle, Form wie jellyM): nach unten schmaler Rumpf, oben zwei Düsen (Flammen zeichnet
  // drawEnemy), in der Mitte das Cockpit mit totem Piloten, rechts ein Brandloch, links aufgerissene Spanten
  SP.jellyW = mkSpr(18, 14, (u, v) => {
    const wd = 0.32 + 0.62 * (1 - (v + 1) / 2);
    const can = Math.abs(Math.abs(u) - 0.52) < 0.1 && v > 0.1 ? Pt(4, RAMP.hulk, { t: 1 }) : null;
    if (Math.abs(u) >= wd || v <= -0.95 || v >= 0.85) return can;
    const h = 2 + Math.min(1, (wd - Math.abs(u)) * 6) * 2.5;
    const pit = hulkCockpit(u, v, 0, 0.02, 0.24, 0.32, h + 1);
    if (pit) return pit;
    const hole = hulkHole(u, v, 0.48, -0.3, 0.2, h, 1);
    if (hole) return hole;
    if (u < -0.3) {
      const rib = hulkRibs(u, v, h, 2, 0.55);
      if (rib) return rib;
    }
    // Düsenkranz oben: ausgeblichene Warnstreifen
    if (v < -0.6 && Math.floor((u + 1) * 6) % 2) return Pt(h, RAMP.hazard, { t: -2 });
    return Un(hulkPlate(u, v, h, 1), can);
  });

  // Rosttorpedo (statt Pfeil, 16 Drehungen wie dartM): Schaft mit Rostfahnen nach hinten, Sprengkopf vorn mit
  // dunkelroter Spitze (Warnfarbe), abgeknickte Leitwerke hinten, eins halb abgerissen
  SP.dartW = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      // Schaft: Rost läuft von vorn nach hinten (in Flugrichtung u)
      const shaft = u > -0.8 && u < 0.6 && Math.abs(v) < 0.2;
      const head = ell(u, v, 0.6, 0, 0.28, 0.2, 3.5);
      const fin = u < -0.5 && u > -0.85 && Math.abs(v) < 0.48 && !(v > 0.2 && u > -0.65); // ein Flügel abgerissen
      return Un(
        shaft ? Pt(3, Math.sin(u * 9 + k) > 0.4 ? RAMP.hulkRust : RAMP.hulk, { t: Math.abs(v) > 0.12 ? -1 : 0 }) : null,
        head ? Pt(head, u > 0.72 ? RAMP.red : RAMP.hulkRust, { t: u > 0.72 ? -1 : 0 }) : null,
        fin ? Pt(1.4, RAMP.hulk, { t: -1 }) : null
      );
    })
  );

  // Rettungsbootträger (statt Teiler): runder, verbrannter Rumpf mit vier Kapselluken, in jeder ein toter
  // Insasse; die Luken öffnen sich beim Abschuss (die Kapseln miniW fliegen heraus)
  SP.splitW = mkSpr(22, 22, (u, v) => {
    const r = Math.hypot(u, v);
    for (let k = 0; k < 4; k++) {
      const b = (k / 4) * TAU + 0.8,
        pit = hulkCockpit(u, v, Math.cos(b) * 0.45, Math.sin(b) * 0.45, 0.17, 0.17, 10);
      if (pit) return pit;
    }
    const h = ell(u, v, 0, 0, 0.8, 0.8, 10);
    if (!h) {
      // Zackiger Kranz aus abgerissenen Spanten rundum
      const a = Math.atan2(v, u);
      if (r < 0.98 && Math.abs((((a * 10) / TAU) % 1 + 1) % 1 - 0.5) < 0.12 && hash(Math.floor((a * 10) / TAU + 10), 4) > 0.35)
        return Pt(4, RAMP.hulk, { t: -1 });
      return null;
    }
    const hole = hulkHole(u, v, -0.1, 0.05, 0.22, h, 1);
    if (hole) return hole;
    if (Math.abs(u) < 0.05 || Math.abs(v) < 0.05) return Pt(h, RAMP.hulk, { t: -2 });
    return hulkPlate(u, v, h, 3, 0, 2.5);
  });

  // Rettungskapsel (statt Mini): kleine Kugel, vorn das Fenster mit dem Schädel
  SP.miniW = mkSpr(8, 8, (u, v) => {
    const h = ell(u, v, 0, 0, 0.9, 0.9, 4);
    if (!h) return null;
    const pit = hulkCockpit(u, v, 0, 0.1, 0.55, 0.55, 4);
    return pit || Pt(h, hulkRustRun(u, v, 4, 3) ? RAMP.hulkRust : RAMP.hulk);
  });

  // Wachgeschütz (Kerberos-Gegner, im Schiffsfriedhof einmal zu Gast): rostiger Kasten, aufgerissene Ecke
  SP.en_turretW = mkSpr(14, 14, (u, v) => {
    const h = artBox(u, v, 0.9, 0.9, 4);
    if (!h) return null;
    if (Math.hypot(u, v) < 0.4) return Pt(h + 0.5, RAMP.hulk, { t: 1 });
    if (u > 0.35 && v < -0.35) {
      const rib = hulkRibs(u, v, h, 5, 0.3, 0.8);
      if (rib) return rib;
    }
    return hulkPlate(u, v, h, 5);
  });

  // Bergungsdrohne: rostiger Kasten, Greifzangen abgeknickt, der Suchscheinwerfer bleibt hell (Warnung);
  // oben verblichene Warnstreifen, links ein Brandloch
  SP.en_salvW = mkSpr(14, 12, (u, v) => {
    if (Math.hypot(u, v - 0.3) < 0.16) return { h: 7, c: Math.hypot(u, v - 0.3) < 0.08 ? '#fffbe8' : '#ffe8a0' };
    for (const s of [-1, 1])
      if (artSegD(u, v, s * 0.35, 0.5, s * 0.2, 0.95) < 0.09 || artSegD(u, v, s * 0.2, 0.95, s * (s > 0 ? 0.32 : 0.05), s > 0 ? 1 : 0.85) < 0.07)
        return Pt(3, RAMP.hulkRust, { t: 1 });
    const body = artBox(u, v + 0.15, 0.9, 0.62, 5);
    if (!body) return null;
    const hole = hulkHole(u, v, -0.55, -0.05, 0.22, body, 0);
    if (hole) return hole;
    if (v < -0.45 && Math.floor((u + v + 2) * 4) % 2) return Pt(body, RAMP.hazard, { t: -2 });
    return hulkPlate(u, v, body, 6, Math.abs(u) > 0.7 ? -1 : 0, 2);
  });

  // Toter Geschützturm als Totenschädel: Kuppel aus verbranntem Metall, zwei leere Augenhöhlen, die Läufe als
  // Kiefer nach unten. Aus: Höhlen schwarz; an: in der rechten Höhle glüht das rote Auge (Warnfarbe bleibt)
  const turret = on => (u, v) => {
    const r = Math.hypot(u, v);
    for (const s of [-1, 1])
      if (Math.abs(u - s * 0.17) < 0.07 && v > 0.1 && v < 0.98) return Pt(6, RAMP.hulk, { t: v > 0.85 ? -2 : 0 });
    const base = ell(u, v, 0, 0, 0.92, 0.92, 6);
    if (!base) return null;
    for (const s of [-1, 1]) {
      const d = Math.hypot(u - s * 0.3, v + 0.12);
      if (d < 0.2) {
        if (on && s > 0) return { h: 8, c: d < 0.1 ? '#ffd0c8' : '#ff3b48' };
        if (on && s < 0) return { h: base - 2, c: '#3a0808' }; // linkes Auge erloschen
        return { h: base - 2, c: HULK_COL.hole };
      }
    }
    if (Math.abs(r - 0.6) < 0.05 && v > 0) return Pt(base, RAMP.hulk, { t: -2 });
    if (vnoise(u * 4 + 3, v * 4 + 8) > 0.55) return Pt(base, RAMP.scorch);
    return hulkPlate(u, v, base, 7, 0, 2);
  };
  SP.en_dturretW = mkSpr(16, 16, turret(0));
  SP.en_dturretOnW = mkSpr(16, 16, turret(1));

  // Treibmine: verkrustete Kugel mit Rostbeulen, die Stacheln teils abgebrochen; rotes Blinklicht bleibt
  SP.en_dmineW = mkSpr(10, 10, (u, v) => {
    if (Math.hypot(u + 0.15, v + 0.2) < 0.15) return { h: 6, c: '#ff3b48' };
    let spike = 0;
    for (let k = 0; k < 6; k++) spike = Math.max(spike, artShard(u, v, 0, 0, k * (TAU / 6) + 0.3, k % 3 == 1 ? 0.7 : 0.98, 0.16, 4));
    const body = ell(u, v, 0, 0, 0.62, 0.62, 5);
    const crust = vnoise(u * 5 + 2, v * 5) > 0.55;
    return Un(body ? Pt(body + (crust ? 0.6 : 0), crust ? RAMP.hulkRust : RAMP.hulk, { t: crust ? 0 : -1 }) : null, Pt(spike, RAMP.hulkRust, { t: -1 }));
  });

  // Enterkapsel: Bohrkopf vorn (unten) rostig, im Fenster presst sich ein Schädel ans Glas, Triebwerk hinten
  SP.en_boarderW = mkSpr(12, 16, (u, v) => {
    if (v > 0.55) {
      const half = 0.55 * (1 - (v - 0.55) / 0.45);
      if (Math.abs(u) > half) return null;
      return Pt(4 * (1 - Math.abs(u) / (half + 0.01)) + 1, Math.floor((u + v) * 8) % 2 ? RAMP.hulkRust : RAMP.hulk, { t: 0 });
    }
    if (v < -0.85 && Math.abs(u) < 0.3) return { h: 3, c: '#ffb02e' };
    const body = ell(u, v, 0, -0.1, 0.8, 0.75, 6);
    if (!body) return null;
    const pit = hulkCockpit(u, v, 0, -0.08, 0.42, 0.32, body);
    if (pit) return pit;
    if (Math.abs(v - 0.4) < 0.08) return Pt(body, RAMP.hazard, { t: -2 });
    return hulkPlate(u, v, body, 8, 0, 2);
  });

  // Abschleppkreuzer (Mini-Boss): gleicher Umriss wie en_tow, Rumpf aber rostzerfressen, mit Brandlöchern,
  // aufgerissenen Flanken (Spanten frei), toter Brücke (nur noch zwei Fenster flackern, hulkFx) und verblichenen
  // Warnstreifen. Scheinwerfer und Kranausleger bleiben, wo sie waren.
  const towBody = (u, v) => {
    for (const s of [-1, 1]) {
      if (Math.hypot((u - s * 0.84) * 1.7, v - 0.48) < 0.11) return { h: 9, c: '#fffbe8' };
      if (Math.abs(u - s * 0.55) < 0.14 && v < -0.78) return { h: 6, c: '#b07020' };
    }
    if (Math.abs(u) < 0.08 && v > 0.3) {
      const rail = Math.abs(Math.abs(u) - 0.06) < 0.025,
        brace = Math.abs(((v * 6) % 1) - 0.5) < 0.12;
      return rail || brace ? Pt(10, rail ? RAMP.hulkRust : RAMP.hazard, { t: -1 }) : null;
    }
    // Brücke: Fensterreihe fast ganz dunkel, in einem Fenster der Schatten des toten Kapitäns
    if (Math.abs(v + 0.15) < 0.06 && Math.abs(u) < 0.22 && Math.floor((u + 1) * 20) % 2) return { h: 11, c: HULK_COL.glass };
    const bridge = artBox(u, v + 0.15, 0.26, 0.28, 10),
      hull = artBox(u, v, 0.98, 0.62, 7),
      eng = Math.max(artBox(u - 0.55, v + 0.65, 0.18, 0.3, 6), artBox(u + 0.55, v + 0.65, 0.18, 0.3, 6));
    if (bridge > hull) return hulkPlate(u, v, bridge, 9, 1, 6);
    if (hull) {
      for (const [hx, hy, hr] of [[-0.42, 0.15, 0.1], [0.62, -0.2, 0.08], [0.3, 0.35, 0.06]]) {
        const hole = hulkHole(u, v, hx, hy, hr, hull, 1);
        if (hole) return hole;
      }
      if (Math.abs(u) > 0.62 && v < 0.2) {
        const rib = hulkRibs(u, v, hull, 9, 0.58);
        if (rib) return rib;
      }
      const edge = Math.abs(v) > 0.45 && Math.abs(u) < 0.9 && Math.floor((u * 2 + v + 4) * 5) % 2;
      if (edge) return Pt(hull, RAMP.hazard, { t: -2 });
      return Un(hulkPlate(u, v, hull, 9, 0, 5), Pt(eng, RAMP.hulk));
    }
    return Pt(eng, RAMP.hulk);
  };
  // Anbauten wie beim alten Kreuzer, nur verrostet: Kasematten, Antennen (eine abgeknickt), Rammsporne; dazu
  // hängen abgerissene Kabel aus den Flanken
  const towExtra = (u, v) => {
    let best = null;
    for (const s of [-1, 1]) {
      const cas = artBox(u - s * 0.86, v - 0.02, 0.13, 0.34, 8);
      if (cas) best = v > 0.26 ? Pt(cas, RAMP.hazard, { t: -2 }) : hulkPlate(u, v, cas, 10 + s, Math.abs(u - s * 0.86) > 0.09 ? -1 : 1, 6);
      for (const gx of [0.82, 0.9]) if (Math.abs(u - s * gx) < 0.022 && v > 0.2 && v < 0.82) best = Un(best, Pt(9, RAMP.hulkRust, { t: 1 }));
      // Antennenmast: rechts abgeknickt
      if (s < 0 && Math.abs(u - s * 0.3) < 0.015 && v < -0.6 && v > -0.95) best = Un(best, Pt(9, RAMP.hulk, { t: 1 }));
      if (s > 0 && Math.min(artSegD(u, v, 0.3, -0.6, 0.3, -0.78), artSegD(u, v, 0.3, -0.78, 0.48, -0.9)) < 0.016) best = Un(best, Pt(9, RAMP.hulk, { t: 1 }));
      best = Un(best, Pt(sprSpike(u, v, s * 0.66, 0.6, s * 0.76, 0.99, 0.07, 6), RAMP.hulkRust, { t: 0 }));
      // Abgerissene Kabel, die aus der Flanke nach unten hängen
      const cable = sprLimb(u, v, [[s * 0.78, 0.3], [s * 0.92, 0.55], [s * 0.86, 0.8]], 0.02, 5, 0.8);
      if (cable) best = Un(best, Pt(cable.h, RAMP.hulk, { t: -1 }));
    }
    return best;
  };
  SP.en_towW = mkSpr(72, 44, sprGrow(towBody, { kx: 0.78, ky: 0.74, oy: -0.05 }, towExtra));
  // Haken: rostiger Schaft, die Zinken mit Widerhaken
  SP.en_towHookW = mkSpr(12, 16, (u, v) => {
    if (Math.abs(Math.hypot(u, v + 0.8) - 0.15) < 0.07) return Pt(3, RAMP.hulkRust);
    if (Math.abs(u) < 0.12 && v > -0.65 && v < 0.3) return Pt(4, hulkRustRun(u, v, 11, 8) ? RAMP.hulkRust : RAMP.hulk, { t: Math.abs(u) > 0.07 ? -1 : 0 });
    for (const s of [-1, 0, 1]) {
      const cx = s * 0.4,
        d = Math.abs(Math.hypot(u - cx * 0.6, v - 0.35) - 0.45);
      if (d < 0.08 && v > 0.3 && (s == 0 ? Math.abs(u) < 0.1 : Math.sign(u) == s)) return Pt(4, RAMP.hulk, { t: 1 });
      // Widerhaken innen an jeder Zinke
      if (s != 0 && sprSpike(u, v, s * 0.62, 0.55, s * 0.42, 0.45, 0.06, 4)) return Pt(4, RAMP.hulkRust);
    }
    return null;
  });

  // Trümmer: verrostete Plattenstücke mit Nieten, eins mit Spant, eins mit Glutrand
  SP.debrisW = [0, 1, 2, 3].map(f =>
    pfxChunk(f + 51, RAMP.hulk, RAMP.hulkRust, (u, v, k) => {
      if (Math.abs(((v + 1) * 2.5) % 1 - 0.5) < 0.08 && Math.abs(((u + 1) * 3) % 1 - 0.5) < 0.15) return '#8c978e';
      if (k == 2 && Math.abs(u - 0.1) < 0.1) return '#58635f';
      if (k == 3 && Math.hypot(u + 0.3, v + 0.3) < 0.15) return HULK_COL.ember;
      return null;
    })
  );
}
buildHulkSprites();

/* ---------- 2b. Hindernisse des Schiffsfriedhofs (ab v0.5.28, vorher in js/sectorart.js) ---------- */

/**
 * Rumpfstück (Felsen-Ersatz): Vieleck mit wenigen harten Ecken wie eine abgerissene Platte (Umriss wie früher,
 * damit Trefferzonen und Schatten gleich bleiben). Darauf: Platten mit Nieten und Rostfahnen, ein Spant quer, ein
 * Brandloch mit Glutrand, an einer Ecke ist die Beplankung weg und die Spanten liegen frei. Das große Stück trägt
 * eine Reihe Bullaugen, hinter einem sitzt noch ein Toter.
 * seed = Form, hh = Höhe, big = großes Stück.
 */
const hulkChunk = (seed, hh, big) => (u, v) => {
  const seg = big ? 7 : 5,
    t = ((Math.atan2(v, u) / TAU + 1) % 1) * seg,
    i = Math.floor(t),
    r0 = 0.72 + 0.24 * hash(seed * 31 + i, 5),
    r1 = 0.72 + 0.24 * hash(seed * 31 + ((i + 1) % seg), 5),
    // Gerade Kante zwischen zwei Ecken (statt weicher Sterne)
    a0 = (i / seg) * TAU,
    a1 = ((i + 1) / seg) * TAU,
    x0 = Math.cos(a0) * r0,
    y0 = Math.sin(a0) * r0,
    x1 = Math.cos(a1) * r1,
    y1 = Math.sin(a1) * r1,
    side = (x1 - x0) * (v - y0) - (y1 - y0) * (u - x0),
    inside = side / Math.hypot(x1 - x0, y1 - y0); // Abstand nach innen von der Kante
  if (inside <= 0) return null;
  const h = Math.min(inside * hh * 4, hh);
  if (inside < 0.07) return Pt(h, RAMP.scorch, { t: -1 }); // verbrannte Bruchkante
  // Brandloch mit Glutrand
  const hole = big ? hulkHole(u, v, 0.35, 0.3, 0.2, h, 1) : hulkHole(u, v, 0.25, 0.25, 0.26, h, 1);
  if (hole) return hole;
  // Ecke ohne Beplankung: Spanten wie Rippen über dem dunklen Inneren
  if (u < -0.2 && v < (big ? -0.1 : 0)) {
    const rib = hulkRibs(u, v, h, seed, 0.45, 0.4);
    if (rib) return rib;
  }
  // Großes Stück: Reihe Bullaugen, im mittleren ein Toter
  if (big)
    for (let k = -1; k <= 1; k++) {
      const pit = hulkCockpit(u, v, 0.05 + k * 0.28, -0.42, 0.1, 0.1, h + 0.5);
      if (pit) return k == 0 ? pit : Math.hypot(u - 0.05 - k * 0.28, v + 0.42) < 0.07 ? { h, c: HULK_COL.glass } : Pt(h + 0.5, RAMP.hulk, { t: 1 });
    }
  // Spant quer über die Platte
  if (Math.abs(v - 0.1 - u * 0.2) < 0.06) return Pt(h + 3, RAMP.hulk, { t: 1 });
  return hulkPlate(u, v, h, seed, -1, big ? 4 : 2.5);
};

/** Erzeugt die Hindernisse des Schiffsfriedhofs (gleiche Bildgrößen wie zuvor). */
function buildHulkObstacles() {
  SP.rockG = mkSpr(24, 24, hulkChunk(3, 8, 0));
  SP.rockXLG = mkSpr(48, 48, hulkChunk(5, 14, 1));
  // Kälteschlafkapsel (statt Bergungscontainer): sargförmige Kapsel, im vereisten Fenster der Schädel des
  // Schläfers, unten ein Statuslicht in mattem Bernstein, an den Kanten verblichene Warnstreifen
  SP.crategrave = mkSpr(16, 16, (u, v) => {
    // Sargform: oben breiter als unten, Ecken abgeschrägt
    const half = 0.62 + 0.26 * (1 - Math.abs(v + 0.35) / 1.35);
    if (Math.abs(u) > half || Math.abs(v) > 0.95) return null;
    const edge = half - Math.abs(u),
      h = 4 + Math.min(1, edge * 6) * 2;
    if (Math.hypot(u, v - 0.72) < 0.1) return { h: h + 1, c: HULK_COL.lamp };
    // Fenster mit Reif am Rand und dem Schädel darin
    const pit = hulkCockpit(u, v, 0, -0.25, 0.4, 0.5, h + 0.5);
    if (pit) {
      const q = (u / 0.4) ** 2 + ((v + 0.25) / 0.5) ** 2;
      return q > 0.55 && q < 0.72 && vnoise(u * 9, v * 9) > 0.45 ? { h: h + 0.6, c: '#9fb8c0' } : pit;
    }
    if (edge < 0.12 && Math.floor((u - v + 4) * 4) % 2) return Pt(h, RAMP.hazard, { t: -2 });
    return hulkPlate(u, v, h, 13, 0, 2);
  });
  // Gitterträger: Gurte oben und unten, Diagonalstreben dazwischen; Periode 1 in u, kachelt nahtlos.
  // Ab v0.5.28 rostig, an den Gurten laufen Rostfahnen herab
  SP.gategrave = mkSpr(16, 16, (u, v) => {
    if (Math.abs(v) > 0.9) return null;
    if (Math.abs(v) > 0.58) {
      const rust = v > 0 && hash(Math.floor((((u + 1) % 1) + 1) % 1 * 8), 3) > 0.6;
      return Pt(5 - (Math.abs(v) - 0.58) * 6, rust ? RAMP.hulkRust : RAMP.hulk, { t: v > 0 ? -1 : 1 });
    }
    const p = (((u + 1) % 1) + 1) % 1,
      diag = Math.min(Math.abs(p - (v + 0.58) / 1.16), Math.abs(1 - p - (v + 0.58) / 1.16));
    if (diag < 0.07 || p < 0.06 || p > 0.94) return Pt(3.5, vnoise(u * 4, v * 4) > 0.5 ? RAMP.hulkRust : RAMP.hulk);
    return null;
  });
}
buildHulkObstacles();

/* ---------- 2c. Totenadmiral leicht angeglichen (ab v0.5.28) ---------- */

/**
 * Der Rumpf des Totenadmirals bekommt dieselben Rostfahnen wie die Wiedergänger: wo der alte Rumpf (admFullPx,
 * js/sectorart.js) Rumpfstahl zeigt, läuft Rost von oben nach unten. Form, Höhen und Größe bleiben gleich, damit
 * Schwachstellen, Geschütze und Trefferzonen weiter passen. Das grüne Glimmen der Schwachstellen bleibt das
 * einzige Grün am Boss.
 */
SP.admBody = mkSpr(164, 124, (u, v) => {
  const p = admFullPx(u, v);
  if (!p || p.m != RAMP.hull) return p;
  const rr = hulkRustRun(u, v, 21, 9);
  return rr > 0.15 ? Object.assign({}, p, { m: RAMP.hulkRust, t: rr > 0.6 ? -1 : -2 }) : p;
});

/** Lage der flackernden Bernsteinlichter am Rumpf des Admirals (u, v wie ADM_WRECK, Mitte 0, Rand ±1). */
const HULK_ADM_LAMPS = [
  [-0.7, -0.1],
  [-0.2, -0.55],
  [0.26, -0.5],
  [0.6, 0.1],
  [-0.05, 0.55]
];

/** Zeichnet die flackernden Bernsteinlichter des Totenadmirals (aus drawAdmiralWreck, js/grave.js). */
function hulkAdmiralLamps(X, Y) {
  HULK_ADM_LAMPS.forEach(([u, v], i) => hulkLamp(X + u * 82, Y + v * 62, i * 0.23, 5));
}

/* ---------- 3. Bewegte Zusätze (nur Zeichnen, aus drawEnemy und js/grave.js) ---------- */

/** Flackerndes Positionslicht: meist matt an, setzt manchmal kurz aus. s = Versatz je Gegner. */
function hulkLamp(x, y, s, r = 4) {
  const f = Math.sin(tt * 7 + s * 40) + Math.sin(tt * 23 + s * 13);
  if (f < -1.2) return; // kurzer Aussetzer
  gxRect(snap(x), snap(y), 0.5, 0.5, f > 1.4 ? '#ffffff' : HULK_COL.lamp);
  gxGlow(x, y, r, HULK_COL.lamp, f > 1.4 ? 0.55 : 0.28);
}

/** Funken aus einem abgerissenen Kabel bei (x, y): ab und zu ein kurzer Schauer, der nach unten fällt. */
function hulkSparks(x, y, s) {
  const p = (tt * 1.3 + s) % 1;
  if (p > 0.25) return; // nur in einem Viertel der Zeit
  for (let j = 0; j < 3; j++) {
    const q = (p * 4 + j * 0.31) % 1;
    gxRect(snap(x + Math.sin(j * 5 + s * 20) * q * 4), snap(y + q * q * 9), 0.5, 0.5, j ? HULK_COL.lamp : '#ffffff', 1 - q);
  }
}

/** Entweichende Luft: blasse Wölkchen, die aus einem Leck (x, y) zur Seite (dir -1/1) davonziehen. */
function hulkVent(x, y, s, dir) {
  for (let j = 0; j < 3; j++) {
    const p = (tt * 0.9 + s + j / 3) % 1;
    gxCircle(x + dir * p * 7, y + p * 3, 0.5 + p * 1.4, HULK_COL.air, 0.28 * (1 - p));
  }
}

/**
 * Bewegtes zu einem Wiedergänger im Schiffsfriedhof: e = Gegner, x/y = Mitte in Spielpixeln.
 * Jeder Gegner bekommt über seine Lage einen eigenen Versatz, damit nicht alle im Gleichtakt flackern.
 * Leuchten über gxGlow fällt bei "Klassisch" weg; die festen Pixel bleiben.
 */
function hulkFx(e, x, y) {
  if (!hulkOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1;
  switch (e.k) {
    case 'jelly':
      hulkVent(x + 4, y - 2, s, 1); // Luft aus dem Brandloch
      hulkLamp(x - 6, y + 1, s);
      break;
    case 'split':
      hulkSparks(x + 9, y + 3, s);
      hulkVent(x - 1, y + 1, s, -1);
      break;
    case 'salv':
      hulkLamp(x + 5, y - 3, s, 3);
      hulkSparks(x - 4, y + 5, s);
      break;
    case 'dmine':
      break; // Blinklicht zeichnet js/grave.js
    case 'boarder':
      hulkVent(x + 3, y - 2, s, 1);
      break;
    case 'turret':
      hulkSparks(x + 4, y - 4, s);
      break;
    case 'tow':
      // Zwei Fenster der Brücke flackern noch, aus den Flanken sprühen Funken
      hulkLamp(x - 3, y - 6, s, 4);
      hulkLamp(x + 5, y - 6, s + 0.37, 4);
      hulkSparks(x - 26, y + 7, s);
      hulkSparks(x + 26, y + 7, s + 0.5);
      hulkVent(x - 12, y + 2, s, -1);
      break;
  }
}

/* ---------- 4. Abschuss: rostige Explosion ---------- */

/**
 * Ein Wiedergänger explodiert (ab v0.5.28): die übliche Explosion des Sektors (Feuerball, Funken, Rauch), dazu
 * fliegen verrostete Plattenstücke davon, Rostflocken rieseln herab und eine braune Rostwolke bleibt kurz stehen.
 * n = Stärke wie bei pfxExplosion, c = Explosionsfarbe, big = großer Gegner.
 */
function pfxRustBlast(x, y, n, c, big) {
  pfxExplosion(x, y, n, c, big); // ohne Material: normale Explosion mit dem Material des Sektors
  pfxDebris(x, y, big ? 4 + n / 10 : 2, { debris: 'debrisW' }, 50, big ? 200 : 140, big ? 1.4 : 1);
  // Rostflocken: klein, schwer, fallen nach unten
  for (let i = pfxN(n * 0.5); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(30, big ? 180 : 120));
    pfxAdd(PK.DROP, x, y, vx, vy, R(0.4, big ? 0.9 : 0.6), {
      c: Math.random() < 0.5 ? RAMP.hulkRust[4] : RAMP.hulkRust[3],
      g: PFX_CFG.dropGrav,
      d: 1.6,
      s: 1
    });
  }
  // Rostwolke: braun, bleibt mit dem Boden zurück
  for (let i = pfxN(big ? 3 : 2); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(10, 40));
    pfxAdd(PK.SMOKE, x + R(-4, 4), y + R(-4, 4), vx, vy, R(0.9, 1.5), {
      c: Math.random() < 0.5 ? '#5a3a28' : '#6e4a30',
      s: (big ? 1.3 : 0.9) * R(0.8, 1.2),
      d: 2,
      w: R(-0.4, 0.4),
      a: 0.6,
      drift: PFX_CFG.scroll
    });
  }
}

/* ---------- 5. Klänge der toten Flotte (Musik lv5 in js/audio.js, ab v0.5.30) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.hulkHull = 0.24;
MIX.hulkChain = 0.15;
MIX.hulkCreak = 0.45;
MIX.hulkSignal = 0.1;

/**
 * Ein Kettenglied schlägt an: kurzer heller Rauschknack und zwei unharmonische Metalltöne (Eisen klingt nicht
 * rein). t = Zeit, vol = Lautstärke (MX.hulkChain mal Stärke), s = Zufall je Glied (ändert die Tonhöhe).
 */
function hulkLink(t, vol, s) {
  noise(t, 0.018, vol * 1.6, 'highpass', 4200 + s * 2500, drumG);
  tone(2300 + s * 900, t, 0.06, 'triangle', vol, bellG);
  tone((2300 + s * 900) * 1.73, t, 0.035, 'square', vol * 0.25, bellG);
}

/**
 * Neue Instrumente des Schiffsfriedhofs (über INSTR_EXT in playStep, je Sechzehntel):
 * hulkHull    Rumpfschlag wie ein Totenmarsch: auf der Eins ein tiefer, dumpfer Schlag gegen einen riesigen
 *             Rumpf (Sinus, der nach unten sackt) mit unharmonischen Metallobertönen, die im Hall nachdröhnen;
 *             auf der Drei ein schwächerer Nachschlag.
 * hulkChain   Kettenrasseln: in den meisten Takten wird auf der Vier eine Kette über Stahl gezogen (sechs bis
 *             zehn Glieder in unregelmäßigem Abstand), jeden vierten Takt fällt zu Beginn eine schwere Kette
 *             (die Glieder schlagen erst dicht, dann immer langsamer auf).
 * hulkCreak   knarzender Stahl: alle zwei Takte ächzt der Rumpf. Ein sehr tiefer Sägezahn (seine einzelnen
 *             Schwingungen hört man als Knarren) läuft durch einen engen, wandernden Bandpass, schwillt an und
 *             verebbt; manchmal kreischt dazu hoch eine Metallkante.
 * hulkSignal  Notruf der toten Flotte: jeden vierten Takt piept irgendwo ein Peilsender noch sein SOS, dumpf
 *             und leise, mit leicht schwankender Tonhöhe.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, root, MX } = c;

  if (on('hulkHull') && (st == 0 || st == 8)) {
    const k = st == 0 ? 1 : 0.55;
    tone(58, t, 1.1, 'sine', MX.hulkHull * k, drumG, 34, 0.004);
    noise(t, 0.08, MX.hulkHull * 0.25 * k, 'lowpass', 300, drumG); // dumpfer Aufprall
    // Metallobertöne: unharmonisch gestreckt, laufen in den Hall (bellG) und dröhnen nach
    for (const [r, v] of [[1, 0.06], [1.47, 0.045], [2.09, 0.03], [2.76, 0.02]])
      tone(mtof(root + 12) * r, t, 1.6 * k, 'sine', MX.hulkHull * v * k, bellG);
  }

  if (on('hulkChain')) {
    if (barNo % 4 == 0 && st == 0) {
      // Schwere Kette fällt: zwölf Glieder, Abstand wächst, Anschlag wird schwächer
      let tt0 = t + 0.02;
      for (let i = 0; i < 12; i++) {
        hulkLink(tt0, MX.hulkChain * (1 - i * 0.06), hash(barNo * 13 + i, 5));
        tt0 += 0.03 + i * 0.012;
      }
      tone(mtof(root - 12), t, 0.4, 'triangle', MX.hulkChain * 1.5, drumG, mtof(root - 14)); // Aufschlag
    } else if (st == 12 && hash(barNo, 77) > 0.25) {
      // Kette wird gezogen: sechs bis zehn Glieder, unregelmäßig
      const n = 6 + Math.floor(hash(barNo, 78) * 5);
      let tt0 = t;
      for (let i = 0; i < n; i++) {
        hulkLink(tt0, MX.hulkChain * (0.55 + hash(barNo * 3 + i, 79) * 0.4), hash(barNo * 7 + i, 80));
        tt0 += dur * (0.25 + hash(barNo + i, 81) * 0.35);
      }
    }
  }

  if (on('hulkCreak') && barNo % 2 == 1 && st == (hash(barNo, 90) > 0.5 ? 2 : 6)) {
    const len = barLen * (0.9 + hash(barNo, 91) * 0.4),
      f = AC.createBiquadFilter(),
      g = AC.createGain(),
      fc = 380 + hash(barNo, 92) * 300;
    f.type = 'bandpass';
    f.Q.value = 11;
    f.frequency.setValueAtTime(fc, t);
    f.frequency.exponentialRampToValueAtTime(fc * (hash(barNo, 93) > 0.5 ? 1.9 : 0.6), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(MX.hulkCreak, t + len * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    f.connect(g);
    g.connect(padF);
    g.connect(musG); // etwas trocken dazu, damit das Knarren nah klingt
    // Zwei sehr tiefe Sägezähne: ihre Schwingungen sind so langsam, dass man sie als einzelnes Knarzen hört
    for (const [f0, f1] of [[31, 23], [37, 44]]) {
      const o = AC.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.linearRampToValueAtTime(f1, t + len);
      o.connect(f);
      o.start(t);
      o.stop(t + len + 0.03);
    }
    // Manchmal kreischt eine Metallkante hoch mit
    if (hash(barNo, 94) > 0.55) tone(1900, t + len * 0.2, len * 0.5, 'sine', MX.hulkCreak * 0.06, bellG, 1720, len * 0.2);
  }

  if (on('hulkSignal') && barNo % 4 == 2 && st == 0) {
    // SOS: drei kurz, drei lang, drei kurz; dumpf über padF, Tonhöhe schwankt leicht
    const unit = dur * 0.9;
    let tt0 = t;
    [1, 1, 1, 3, 3, 3, 1, 1, 1].forEach((d, i) => {
      tone(1320 + Math.sin(i * 1.7) * 14, tt0, unit * d, 'square', MX.hulkSignal, padF, 0, 0.004);
      tt0 += unit * (d + 1) + (i == 2 || i == 5 ? unit * 2 : 0);
    });
  }
});

/* ---------- 6. Boss-Thema des Totenadmirals (ab v0.6.38, Teilwechsel in js/admiral.js) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.hulkMorse = 0.11;
MIX.hulkHorn = 0.05;

/**
 * Instrumente des Admiral-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * hulkMorse  der Bass hämmert SOS: drei kurze Töne (Sechzehntel 0–2), drei lange (4, 6, 8), drei kurze (11–13),
 *            tiefer Sägezahn auf dem Basston, die langen Töne eine Oktave höher und betont.
 * hulkHorn   Nebelhorn: alle vier Takte auf der Eins ein tiefer, rauer Quartenklang (Grundton, Quarte, Septime),
 *            der langsam anschwillt und durch einen engen Filter heult wie das Horn eines Wracks im Nebel.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, bass, root, MX } = c;

  if (on('hulkMorse')) {
    const short = st <= 2 || (st >= 11 && st <= 13),
      long = st == 4 || st == 6 || st == 8;
    if (short) tone(mtof(bass), t, dur * 0.7, 'sawtooth', MX.hulkMorse, bassF, 0, 0.003);
    if (long) tone(mtof(bass + 12), t, dur * 1.7, 'sawtooth', MX.hulkMorse * 1.2, bassF, 0, 0.003);
  }

  if (on('hulkHorn') && barNo % 4 == 0 && st == 0) {
    const len = barLen * 1.6;
    for (const n of [0, 5, 10]) {
      const f = mtof(root - 12 + n);
      tone(f, t, len, 'sawtooth', MX.hulkHorn, padF, f * 0.985, len * 0.4);
      tone(f * 1.008, t, len, 'sawtooth', MX.hulkHorn * 0.7, padF, f * 0.99, len * 0.4);
    }
  }
});

/*
 * Boss-Thema Totenadmiral 'boss_admiral': B-Phrygisch wie der Schiffsfriedhof (Bbm mit dem Ces als H-Dur). Das
 * Leitmotiv ist eine Nebelhorn-Fanfare in Quarten (F–B–Es), darunter hämmert der Bass SOS. Teil 1 ist die Breitseite
 * (Rumpfschläge, Ketten, Morse), Teil 2 die Totenflotte (Chor, Knarzen, Arpeggio, Fanfare höher), Teil 3 der
 * Untergang: Doppel-Kick, Blech, Verzerrung, das Nebelhorn auf jeder vierten Eins.
 */
bossSongAdd('boss_admiral', {
  lead: 'sawtooth',
  cut: 2100,
  stages: [
    { bpm: 144, order: [0, 1] },
    { bpm: 152, order: [2, 3] },
    { bpm: 160, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Breitseite: Morse, Rumpf und das ferne Horn
    {
      ch: 'Bbm Bbm B Bbm',
      play: 'kick hulkHull hulkMorse hulkHorn hulkChain hat lead',
      mel: 'F5 - Bb5 - - - Eb6 - | Db6 - - - . . . . | F#5 - B5 - - - D#6 - | Db6 - - - C6 - - -'
    },
    {
      ch: 'Bbm B Bbm Gb Ebm B Bbm F',
      play: 'kick snareHalf hat hulkHull hulkMorse hulkChain hulkSignal pad lead',
      mel:
        'F5 - Bb5 - - - Eb6 - | D#6 - - - B5 - F#5 - | F5 - Bb5 - Db6 - F6 - | Eb6 - Db6 - Bb5 - - - |' +
        'Eb5 - Gb5 - Bb5 - Eb6 - | D#6 - - - F#6 - D#6 - | Db6 - Bb5 - F5 - Bb5 - | A5 - - - C6 - - -'
    },
    // Teil 2 · Totenflotte: Chor, knarzender Stahl, die Fanfare eine Oktave höher
    {
      ch: 'Bbm B Bbm Gb Ebm B Bbm F',
      play: 'kick snare hat16 hulkHull hulkMorse hulkHorn hulkChain hulkCreak choir dist arp16 lead',
      mel:
        'Bb5 - Eb6 - - - Ab6 - | F#6 - - - D#6 - B5 - | Bb5 - Db6 - F6 - Bb6 - | Ab6 - F6 - Db6 - Bb5 - |' +
        'Gb6 - F6 - Eb6 - Bb5 - | B5 - D#6 - F#6 - B6 - | Bb6 - F6 - Db6 - F6 - | E6 - - - C6 - A5 -'
    },
    {
      ch: 'Gb B Bbm F',
      play: 'kick snare hat16 hulkHull hulkMorse hulkSignal choir tom riser lead',
      mel: 'Bb5 - - - Ab5 - Gb5 - | F#5 - - - D#5 - B4 - | F5 - - - Db5 - Bb4 - | C5 - - - - - - -'
    },
    // Teil 3 · Untergang: alles, Doppel-Kick, das Horn heult über dem Blech
    {
      ch: 'Bbm B Bbm Gb Ebm B Bbm F',
      play: 'kick8 snare hat16 hulkHull hulkMorse hulkHorn hulkChain hulkCreak dist stab choir lead',
      mel:
        'Bb5 - Eb6 - Ab6 - Db6 - | B5 - - - F#5 - D#6 - | Bb5 - F6 - Db6 - Bb5 - | Gb5 - - - Db6 - Bb5 - |' +
        'Eb6 - Gb6 - Bb6 - Eb6 - | D#6 - - - B5 - F#6 - | Db6 - Bb5 - F5 - Db6 - | C6 - F6 - A5 - C6 -'
    },
    {
      ch: 'Gb B F F',
      play: 'kick8 snare hat16 hulkHull hulkMorse hulkHorn dist stab choir bell riser lead',
      mel: 'Db6 - - - Bb5 - Gb5 - | D#6 - - - B5 - F#5 - | F6 - - - C6 - A5 - | F5 - - - - - - -'
    }
  ]
});
