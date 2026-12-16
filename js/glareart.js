/* Biostorm · Geblendete: Gegner der Sonnenkorona (ab v0.5.39)
   In der Sonnenkorona (sun) sehen die normalen Gegner aus wie die Gemeinde des Heliarchen, des Sonnentrinkers:
   Wesen, die zu lange ins Licht des sterbenden Sterns gestarrt haben. Ihr Panzer ist zu Knochen ausgebleicht,
   rissig und porös, darüber Blattgold wie auf einem Reliquiar. Die Augen sind ausgebrannt, aus den schwarzen
   Höhlen laufen Tränen aus geschmolzenem Gold. Viele tragen einen Strahlenkranz aus Knochendornen, als wären sie
   Heilige einer Kathedrale, die die Sonne anbetet und sie dabei aussaugt.
   Bewusst hell gehalten (Knochen und Gold vor dem glühenden Boden), damit der Sektor nicht in Schwarz versinkt
   und sich klar von der Glutschmiede (schwarzer Obsidian mit Glutfugen) unterscheidet.
   Nur Optik: Bildgrößen, Trefferradien und Werte bleiben wie bei der alten Variante, darum passen die
   Trefferzonen weiter zum Bild. Warnzeichen bleiben hell und eindeutig: das glühende Maul des Kometenspeiers,
   der Kern der Plasmaqualle, der helle Rand der aufblühenden Fleckmine und die offene Brust der Glutmotte.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (Knochenhaut, Blattgold, Schädel mit Goldtränen, Strahlenkranz)
   2. Sprites der Variante "L" (Geblendete): jellyL, dartL, splitL, miniL und die Korona-Gegner en_pjellyL,
      en_pjellySL, en_sailL, en_sailBankL, en_spotL, en_spewerL, die Glutmotte en_mothL/en_mothFoldL (Mini-Boss)
      und die Trümmer debrisL, alle als PNG in assets/manifest.js
   2b. Hindernisse der Korona (rockS, rockXLS, cratesun, gatesun): Schildfelsen mit eingebackenen Gebeinen
      derer, die vor uns Schatten gesucht haben, Reliquienschrein, Plasmastrang zwischen Wirbelklammern
   3. Bewegte Zusätze (glareFx): Goldtränen tropfen, Strahlenkränze flimmern, Funken steigen auf
   4. Abschuss: Verglühen (pfxAsh): weißer Lichtblitz, ein goldener Ring, Knochensplitter, Blattgold steigt mit
      der Hitze nach oben, eine helle Aschewolke bleibt kurz stehen
   5. Klänge der Sonnenmesse für die Musik lv8 (ab v0.5.39): Kathedralenorgel, Chor-Brummen, Totenglocke,
      Prozessionspauke und das Brausen des Sterns (glareOrgan, glareChoir, glareKnell, glareDrum, glareRoar über
      INSTR_EXT; das Stück selbst steht in SONGS.lv8 in js/audio.js)

   Haken: nestSpr() (js/nestart.js) wählt in der Sonnenkorona die Variante L; drawEnemy (js/render.js) und die
   Zeichnung der Korona-Gegner (js/sun.js) rufen danach glareFx(); killE (js/game.js) wählt das Material 'ash'
   für explode (js/particles.js). Alle anderen Sektoren behalten ihre Gegner.
   Geladen nach js/kerbart.js (braucht mkSpr, Pt, Un, ell, rot, vnoise, hash, sprSpike, sprLimb aus
   js/sprites.js und artBox, artSegD, artCell, artJag, artSolar aus js/sectorart.js).
   Globale Namen beginnen mit glare/GLARE_ (sun/SUN_ gehört der Spiellogik in js/sun.js, helio* dem Heliarchen).
   Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Rampen RAMP.glareBone (ausgebleichter Knochen: warmes Elfenbein, die dunklen Stufen bräunlich verbrannt) und
// RAMP.glareGold (Blattgold, im Sternlicht fast weiß) stehen samt RGB-Fassung in js/sprites.js, weil auch der
// Heliarch (js/sectorart.js) sie braucht.

/** Feste Farben: Augenhöhlen, Goldtränen, Strahlenkranz, Rußflecken, Fangfäden der Schädelglocke. */
const GLARE_COL = {
  socket: '#0b0503', // ausgebrannte Augenhöhle
  tear: '#ffc83a', // Träne aus geschmolzenem Gold
  tearHot: '#fff6c4', // ihr heller Kern
  halo: '#fff0a8', // Strahlenkranz
  soot: '#2a170c', // Rußfleck, verbrannte Kante
  // Fangfäden der Schädelglocke (drawEnemy): oben Knochen, unten zu Gold geschmolzen, ganz unten verkohlt
  tent: ['#e4d4a6', '#d89c22', '#5c3208']
};

/** Ist gerade die Sonnenkorona aktiv? */
const glareOn = () => typeof PAL != 'undefined' && PAL.th == 'sun';

/**
 * Ausgebleichte Knochenhaut an (u, v) mit Höhe h: Haarrisse (Nähte wie an einem Schädel), feine Poren, einzelne
 * Rußflecken. Licht kommt im Sektor von unten, darum hellt t die untere Hälfte etwas auf. s = Muster je Gegnerart,
 * t = Grundton.
 */
function glareBoneSkin(u, v, h, s, t = 0) {
  if (h <= 0) return null;
  // Naht: eine durch Rauschen gezackte Linie
  if (Math.abs(vnoise(u * 4 + s * 3, v * 4 + s) - 0.5) < 0.035) return Pt(h - 0.4, RAMP.glareBone, { t: t - 3 });
  // Poren: winzige dunkle Punkte
  if (hash(Math.floor((u + 1) * 14 + s), Math.floor((v + 1) * 14)) > 0.93) return Pt(h - 0.3, RAMP.glareBone, { t: t - 2 });
  // Ruß: fleckig, eher oben (vom Licht abgewandt)
  if (v < 0 && vnoise(u * 3 + s * 5, v * 3 + 7) > 0.72) return { h, c: GLARE_COL.soot };
  return Pt(h, RAMP.glareBone, { t: t + (v > 0.45 ? 1 : 0) });
}

/**
 * Blattgold mit eingeprägter Ranke: Gold, darin eine feine, dunklere Wellenlinie (Filigran). h = Höhe, s = Muster.
 */
function glareGild(u, v, h, s = 0, t = 0) {
  if (h <= 0) return null;
  const vine = Math.abs(Math.sin(u * 11 + Math.sin(v * 9 + s) * 2.2 + s)) < 0.18;
  return Pt(h, RAMP.glareGold, { t: t + (vine ? -2 : 0) + (v > 0.4 ? 1 : 0) });
}

/**
 * Geblendeter Schädel um (cx, cy), Radien rx/ry, Höhe h: bleiche Kalotte, zwei ausgebrannte Augenhöhlen, aus denen
 * Tränen aus Gold nach unten laufen, Nasenloch und eine Zahnreihe. o.gold = Stirnband aus Blattgold.
 * Gibt ein Pixel zurück oder null.
 */
function glareSkull(u, v, cx, cy, rx, ry, h, o = {}) {
  const su = (u - cx) / rx,
    sv = (v - cy) / ry;
  // Goldtränen: unter jeder Höhle eine schmale Spur bis zum Kiefer, unten mit Tropfen
  for (const s of [-1, 1]) {
    const tu = su - s * 0.36;
    if (sv > 0.1 && sv < 0.85 && Math.abs(tu + Math.sin(sv * 7) * 0.03) < 0.07) return { h: h + 0.5, c: sv > 0.7 ? GLARE_COL.tearHot : GLARE_COL.tear };
  }
  const cran = su * su + (sv + 0.12) ** 2 * 1.35 < 0.82,
    jaw = Math.abs(su) < 0.5 - (sv - 0.35) * 0.5 && sv > 0.2 && sv < 0.95;
  if (!cran && !jaw) return null;
  // Augenhöhlen: groß und schwarz, leicht schräg (zornig)
  for (const s of [-1, 1]) if (Math.hypot(su - s * 0.36, (sv + 0.02 + s * su * 0.12) * 1.15) < 0.24) return { h: h - 1, c: GLARE_COL.socket };
  // Nasenloch (umgedrehtes Herz) und Zahnreihe
  if (Math.abs(su) < 0.09 - (sv - 0.28) * 0.2 && sv > 0.22 && sv < 0.42) return { h: h - 0.8, c: GLARE_COL.socket };
  if (sv > 0.62 && sv < 0.82 && Math.abs(su) < 0.4) return Math.abs((((su + 1) * 6) % 1) - 0.5) < 0.12 ? Pt(h - 0.5, RAMP.glareBone, { t: -3 }) : Pt(h, RAMP.glareBone, { t: 1 });
  if (o.gold && sv < -0.45 && sv > -0.62) return glareGild(u, v, h + 0.4, 3);
  return glareBoneSkin(u, v, h + (1 - su * su) * 0.5, 9 + cx * 5);
}

/**
 * Strahlenkranz: Knochendornen um (cx, cy) im Kreis vom Radius r0 nach außen bis r1, n Dornen, die Spitzen sind
 * vergoldet. from/to begrenzt den Bogen (Winkel), sonst rundum. Gibt ein Pixel zurück oder null.
 */
function glareRays(u, v, cx, cy, r0, r1, n, hh, from = -Math.PI, to = Math.PI) {
  const a = Math.atan2(v - cy, u - cx),
    r = Math.hypot(u - cx, v - cy);
  if (r < r0 || r > r1 || a < from || a > to) return null;
  const f = (((a - from) / TAU) * n) % 1,
    w = 0.32 * (1 - (r - r0) / (r1 - r0)); // Dorn wird nach außen schmaler
  if (Math.abs(f - 0.5) > w) return null;
  const tip = (r - r0) / (r1 - r0) > 0.6;
  return tip ? Pt(hh, RAMP.glareGold, { t: 1 }) : Pt(hh, RAMP.glareBone, { t: 0 });
}

/* ---------- 2. Sprites der Variante L ---------- */

/** Erzeugt die Sprites der Geblendeten. Gleiche Bildgrößen wie Variante B bzw. die alten Korona-Sprites. */
function buildGlareSprites() {
  // Schädelglocke (statt Qualle, Form wie jellyB): Glocke aus einem ausgebleichten Schädel, Stirnband aus
  // Blattgold, die Fangfäden darunter zeichnet drawEnemy (GLARE_COL.tent)
  SP.jellyL = mkSpr(18, 14, (u, v) => {
    if (v > 0.6) return null;
    // Saum: Kranz kurzer Knochenzähne nach unten
    if (v > 0.36 && Math.abs((((u + 1) * 4) % 1) - 0.5) < 0.16 * (0.6 - v) * 5 && Math.abs(u) < 0.92) return Pt(3, RAMP.glareBone, { t: 1 });
    const bell = ell(u, v, 0, 0.4, 0.96, 1.3, 7);
    if (!bell) return null;
    return glareSkull(u, v, 0, -0.05, 0.92, 0.95, bell, { gold: 1 }) || glareBoneSkin(u, v, bell, 1);
  });

  // Goldspeer (statt Pfeil, 16 Drehungen, Spitze bei +u): vergoldete Speerspitze mit weißglühender Schneide,
  // dahinter ein Wirbel aus Knochen und zwei Rippen, die wie Flossen nach hinten stehen
  SP.dartL = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      const blade = 1 - Math.abs(v) / 0.36 - Math.max(0, u - 0.15) / 0.8 - Math.max(0, 0.05 - u) / 0.5;
      if (blade > 0 && u > 0.05) return blade < 0.3 && u > 0.35 ? { h: 3.5, c: GLARE_COL.tearHot } : Pt(2 + blade * 3, RAMP.glareGold, { t: v < 0 ? 1 : 0 });
      // Rippen: zwei gebogene Knochen nach hinten außen
      for (const s of [-1, 1]) {
        const rib = sprLimb(u, v, [[0, s * 0.12], [-0.4, s * 0.5], [-0.85, s * 0.62]], 0.1, 2.5, 0.4);
        if (rib) return Pt(rib.h + 0.5, RAMP.glareBone, { t: rib.t > 0.7 ? -1 : 0 });
      }
      // Wirbelsäule: Knoten im Abstand
      if (u > -0.9 && u <= 0.1 && Math.abs(v) < 0.16) return Pt(2.5, RAMP.glareBone, { t: Math.abs(((u + 1) * 5) % 1 - 0.5) < 0.15 ? -2 : 1 });
      return null;
    })
  );

  // Reliquiar (statt Teiler): runde Monstranz aus Blattgold mit Strahlenkranz, in vier Fenstern je ein kleiner
  // geblendeter Schädel, in der Mitte ein schwarzes Sonnenauge. Beim Abschuss fliegen die Schädel heraus (miniL)
  SP.splitL = mkSpr(22, 22, (u, v) => {
    const r = Math.hypot(u, v);
    const ray = glareRays(u, v, 0, 0, 0.78, 1.0, 16, 4);
    if (ray) return ray;
    if (r > 0.8) return null;
    const h = 6 + Math.sqrt(Math.max(0, 1 - (r / 0.8) ** 2)) * 4;
    for (let k = 0; k < 4; k++) {
      const b = (k / 4) * TAU + Math.PI / 4,
        wx = Math.cos(b) * 0.46,
        wy = Math.sin(b) * 0.46,
        d = Math.hypot(u - wx, v - wy);
      if (d < 0.22) return glareSkull(u, v, wx, wy, 0.17, 0.17, h + 0.5) || { h: h - 1.5, c: GLARE_COL.socket }; // Fenster
      if (d < 0.27) return Pt(h + 0.6, RAMP.glareBone, { t: 1 }); // Knochenrahmen
    }
    // Sonnenauge: schwarze Pupille, goldene Iris mit Strahlen
    if (r < 0.12) return { h: h + 1, c: GLARE_COL.socket };
    if (r < 0.2) return { h: h + 0.8, c: Math.abs(Math.sin(Math.atan2(v, u) * 8)) < 0.4 ? GLARE_COL.tearHot : GLARE_COL.tear };
    if (r > 0.72) return Pt(h, RAMP.glareBone, { t: 0 }); // Knochenrand
    return glareGild(u, v, h, 2);
  });

  // Geblendeter Schädel (statt Mini, kommt aus dem Reliquiar): kleiner Schädel mit Goldrand
  SP.miniL = mkSpr(8, 8, (u, v) => {
    const h = ell(u, v, 0, 0, 0.92, 0.92, 4);
    if (!h) return null;
    if (Math.hypot(u, v) > 0.74) return Pt(h, RAMP.glareGold, { t: 1 });
    for (const s of [-1, 1]) if (Math.hypot(u - s * 0.28, v + 0.05) < 0.2) return { h, c: GLARE_COL.socket };
    if (v > 0.25 && Math.abs(u) < 0.08) return { h, c: GLARE_COL.tear };
    return Pt(h, RAMP.glareBone, { t: 1 });
  });

  // Plasmaqualle: durchscheinende Glocke aus Plasma wie bisher (hell, gut sichtbar), darin aber ein Schädel, der
  // im Plasma treibt; die Fangfäden wehen nach oben
  const pjelly = big => (u, v) => {
    const bell = ell(u, v, 0, 0.2, 0.82, 0.62, 6);
    if (bell) {
      const sk = glareSkull(u, v, 0, 0.2, big ? 0.42 : 0.5, big ? 0.42 : 0.5, bell + 0.5);
      if (sk) return sk;
      const r = Math.hypot(u, (v - 0.3) * 1.3);
      const rib = Math.abs(((Math.atan2(v - 0.75, u) / TAU) * (big ? 14 : 10) + 10) % 1 - 0.5) < 0.1;
      if (rib) return { h: bell, c: artSolar(0.85) };
      return { h: bell, c: artSolar(0.4 + (1 - r) * 0.35 + (v > 0.6 ? 0.2 : 0)), a: 215 };
    }
    // Fangfäden nach oben: Knochenperlen auf goldenen Fäden
    for (let i = 0; i < (big ? 5 : 3); i++) {
      const fx = (i - (big ? 2 : 1)) * 0.28 + Math.sin(v * 7 + i) * 0.07;
      if (v < -0.25 && v > -0.98 && Math.abs(u - fx) < 0.05) {
        const bead = Math.abs((((v + 1) * 6) % 1) - 0.5) < 0.18;
        return bead ? Pt(2.5, RAMP.glareBone, { t: 1 }) : { h: 2, c: artSolar(0.6 - (-0.25 - v) * 0.4), a: 210 };
      }
    }
    return null;
  };
  SP.en_pjellyL = mkSpr(20, 20, pjelly(1));
  SP.en_pjellySL = mkSpr(12, 12, pjelly(0));

  // Segelmotte: Leib als Knochenwirbel mit Schädel vorn (unten), das Sonnensegel ist Blattgold-Haut mit Brandlöchern,
  // auf jeder Seite ein starrendes Augenmuster und ein verkohlter Saum
  SP.en_sailL = mkSpr(22, 18, (u, v) => {
    const head = glareSkull(u, v, 0, 0.62, 0.2, 0.26, 7);
    if (head) return head;
    const body = ell(u, v, 0, 0.1, 0.13, 0.6, 6);
    if (body) return Pt(body, RAMP.glareBone, { t: Math.abs((((v + 1) * 6) % 1) - 0.5) < 0.15 ? -2 : 1 });
    const sail = ell(u, v, 0, 0.05, 0.98, 0.85, 3) && v < 0.45 - Math.abs(u) * 0.2;
    if (!sail) return null;
    // Brandlöcher: Segel fehlt (Rand verkohlt)
    const burn = vnoise(u * 5 + 3, v * 5 + 1);
    if (burn > 0.74) return null;
    if (burn > 0.68 || ell(u, v, 0, 0.05, 0.98, 0.85, 1) < 0.35) return { h: 2, c: GLARE_COL.soot };
    // Augenmuster: schwarze Pupille, goldene Iris, bleiches Weiß drumherum
    for (const s of [-1, 1]) {
      const d = Math.hypot((u - s * 0.55) * 1.1, v + 0.1);
      if (d < 0.08) return { h: 3, c: GLARE_COL.socket };
      if (d < 0.16) return { h: 3, c: GLARE_COL.tear };
      if (d < 0.22) return Pt(3, RAMP.glareBone, { t: 1 });
    }
    const vein = Math.abs((((Math.atan2(v - 0.3, u) / TAU) * 12 + 12) % 1) - 0.5) < 0.07;
    if (vein) return Pt(3, RAMP.glareBone, { t: -1 });
    return { h: 2, c: artSolar(0.62 + 0.3 * (1 - Math.hypot(u, v))), a: 235 };
  });
  // Gekippte Segelmotte: Segel von der Kante gesehen, Knochenleib und Schädel liegen frei
  SP.en_sailBankL = mkSpr(12, 18, (u, v) => {
    const head = glareSkull(u, v, 0, 0.62, 0.48, 0.26, 7);
    if (head) return head;
    const body = ell(u, v, 0, 0.1, 0.36, 0.62, 6);
    if (body) return Pt(body, RAMP.glareBone, { t: Math.abs((((v + 1) * 6) % 1) - 0.5) < 0.15 ? -2 : 1 });
    if (Math.abs(u + 0.6 - v * 0.2) < 0.12 && Math.abs(v) < 0.9) return Pt(2.5, RAMP.glareGold, { t: 1 });
    return null;
  });

  // Fleckmine: der Sonnenfleck wird zum Auge. Schwarze Schlitzpupille (Umbra), Iris aus dunklen Fasern
  // (Penumbra), ein Lid aus gezacktem Knochen. Im Licht blüht der Rand auf (drawSpot), die Warnung bleibt hell
  SP.en_spotL = mkSpr(16, 16, (u, v) => {
    const r = Math.hypot(u, v),
      a = Math.atan2(v, u),
      edge = 0.9 + 0.08 * Math.sin(a * 9);
    if (r > edge) return null;
    if (Math.abs(u) < 0.12 - Math.abs(v) * 0.05 && Math.abs(v) < 0.5) return { h: 2, c: GLARE_COL.socket }; // Schlitz
    if (r < 0.45) return Math.abs(Math.sin(a * 14 + r * 6)) < 0.3 ? { h: 3, c: GLARE_COL.tear } : Pt(4 - r * 3, RAMP.umbra, { t: 1 }); // Iris
    if (r > edge - 0.16) return Pt(4, RAMP.glareBone, { t: Math.sin(a * 9) > 0.5 ? 1 : 0 }); // Knochenlid mit Zacken
    const fib = Math.abs(Math.sin(a * 22 + r * 4)) < 0.35;
    return Pt(4 - r * 2, RAMP.umbra, { t: fib ? 1 : -1 });
  });

  // Kometenspeier: vergoldete Totenmaske mit zwei Knochenhörnern, das Maul vorn (unten) voller Glut (Warnung)
  SP.en_spewerL = mkSpr(20, 20, (u, v) => {
    for (const s of [-1, 1]) {
      const horn = sprSpike(u, v, s * 0.45, -0.35, s * 0.9, -0.98, 0.16, 6);
      if (horn) return horn < 2 ? Pt(horn + 1, RAMP.glareGold, { t: 1 }) : Pt(horn, RAMP.glareBone, { t: 0 });
    }
    const head = ell(u, v, 0, 0.05, 0.85, 0.82, 8);
    if (!head) return null;
    const mouth = Math.hypot(u * 1.4, v - 0.58);
    if (mouth < 0.26) return { h: head - 2, c: artSolar(1 - mouth * 2.2) };
    if (mouth < 0.32) return Math.abs((((u + 1) * 7) % 1) - 0.5) < 0.2 ? Pt(head, RAMP.glareBone, { t: 1 }) : { h: head - 1, c: GLARE_COL.socket }; // Zähne
    // Maske: obere Hälfte Gold, Augenschlitze schwarz mit Goldtränen, untere Hälfte Knochen
    for (const s of [-1, 1]) {
      const du = u - s * 0.34,
        dv = v + 0.12 + s * du * 0.5;
      if (Math.abs(du) < 0.18 && Math.abs(dv) < 0.07) return { h: head - 1, c: GLARE_COL.socket };
      if (Math.abs(du) < 0.04 && dv > 0.07 && dv < 0.4) return { h: head, c: GLARE_COL.tear };
    }
    if (v < 0.15) return glareGild(u, v, head, 4);
    return glareBoneSkin(u, v, head, 4);
  });

  // Glutmotte (Mini-Boss) als Totenkopfschwärmer: Brust mit bleichem Schädelmuster auf dunklem Pelz, Hinterleib in
  // Gold- und Rußringen, vier Flügel aus Blattgold-Haut mit verkohltem, zerfranstem Saum, Brandlöchern und je einem
  // starrenden Auge auf den Vorderflügeln, Knochendornen mit Goldspitzen am Flügelrand. Lage aller Teile wie bisher
  // (Fühler, Brust, Flügel), damit Trefferzonen und die Lichter aus js/sun.js passen.
  const mothBody = (u, v) => {
    // Kopf vorn (unten): Schädel mit Goldtränen statt Facettenaugen
    const head = ell(u, v, 0, 0.5, 0.1, 0.1, 7);
    if (head) return glareSkull(u, v, 0, 0.5, 0.1, 0.1, head) || Pt(head, RAMP.glareBone, { t: 1 });
    const thorax = ell(u, v, 0, 0.22, 0.14, 0.2, 9),
      abd = ell(u, v, 0, -0.32, 0.11, 0.42, 8);
    if (thorax >= abd && thorax) {
      // Totenkopf auf der Brust: bleicher Schädel auf dunklem Pelz
      const sk = glareSkull(u, v, 0, 0.2, 0.1, 0.14, thorax);
      if (sk) return sk;
      return Pt(thorax, RAMP.umbra, { t: vnoise(u * 30, v * 30) > 0.55 ? 1 : -1 });
    }
    if (abd) {
      const ring = Math.abs((((v + 1) * 9) % 1) - 0.5) < 0.16;
      return ring ? Pt(abd, RAMP.glareGold, { t: 0 }) : Pt(abd, RAMP.umbra, { t: 0 });
    }
    return null;
  };
  const mothWing = (u, v, s, upper) => {
    const cx = s * (upper ? 0.5 : 0.36),
      cy = upper ? 0.02 : 0.42,
      [p, q] = rot(u - cx, v - cy, s * (upper ? -0.35 : 0.45)),
      rx = upper ? 0.5 : 0.34,
      ry = upper ? 0.42 : 0.3,
      // Zerfranster Rand: Rauschen nagt am Umriss
      e = ((p / rx) ** 2 + (q / ry) ** 2) * (1 + 0.18 * vnoise(p * 7 + s * 4, q * 7 + (upper ? 0 : 5)));
    if (e > 1) return null;
    // Brandlöcher: Haut fehlt, ein Rußring drumherum
    const hole = vnoise(p * 6 + s * 9, q * 6 + (upper ? 3 : 8));
    if (e < 0.75 && hole > 0.76) return null;
    if (e < 0.75 && hole > 0.7) return { h: 3, c: GLARE_COL.soot };
    if (e > 0.78) return Pt(3, RAMP.umbra, { t: -1 }); // verkohlter Saum
    // Starrendes Auge: bleiches Weiß, goldene Iris, schwarze Schlitzpupille
    if (upper) {
      const du = p - s * 0.1,
        dq = q + 0.05,
        d = Math.hypot(du, dq * 1.3);
      if (d < 0.17) {
        if (Math.abs(du) < 0.025 && d < 0.1) return { h: 4, c: GLARE_COL.socket };
        if (d < 0.11) return { h: 4, c: d < 0.05 ? GLARE_COL.tearHot : GLARE_COL.tear };
        return Pt(4, RAMP.glareBone, { t: 1 });
      }
      if (d < 0.2) return { h: 3.5, c: GLARE_COL.socket }; // Lidrand
    }
    const ang = Math.atan2(v - 0.2, u - s * 0.08),
      vein = Math.abs(((ang / TAU) * 16 + 16) % 1 - 0.5) < 0.06;
    if (vein) return Pt(4, RAMP.glareBone, { t: 0 }); // Knochenrippen der Flügel
    const h = 2 + (1 - e) * 3 + vnoise(p * 9 + s * 3, q * 9) * 1.5;
    return Pt(h, RAMP.glareGold, { t: e < 0.25 ? -2 : e > 0.6 ? 1 : 0, a: 240 });
  };
  const mothExtra = open => (u, v) => {
    let best = null;
    // Fühler: Knochenglieder nach vorn (unten), an der Spitze ein Goldtropfen
    for (const s of [-1, 1]) {
      const f = sprLimb(u, v, [[s * 0.05, 0.56], [s * 0.14, 0.75], [s * 0.24, 0.84]], 0.018, 3, 0.7);
      if (f) best = Un(best, Pt(f.h + 4, RAMP.glareBone, { t: 0 }));
      if (Math.hypot(u - s * 0.25, v - 0.86) < 0.045) best = Un(best, { h: 8, c: GLARE_COL.tearHot });
    }
    // Beine: drei Paare aus Knochen mit dunklen Gelenken
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const y0 = 0.14 + i * 0.1,
          l = sprLimb(u, v, [[s * 0.1, y0], [s * 0.22, y0 + 0.12], [s * 0.27, y0 + 0.3]], 0.02, 3, 0.6);
        if (l) best = Un(best, Pt(l.h + 1, RAMP.glareBone, { t: Math.abs(l.t - 0.5) < 0.08 ? -3 : 0 }));
      }
    if (!open) return best;
    for (const s of [-1, 1]) {
      best = Un(best, mothWing(u, v, s, 1), mothWing(u, v, s, 0));
      // Knochendornen am Außenrand der Vorderflügel, Spitzen vergoldet und weißglühend
      for (let i = 0; i < 5; i++) {
        const a = -1.0 + i * 0.4,
          bx = s * (0.5 + Math.cos(a) * 0.46),
          by = 0.02 + Math.sin(a) * 0.36,
          sp = sprSpike(u, v, bx, by, bx + s * 0.12 * Math.cos(a), by + 0.14 * Math.sin(a), 0.035, 5);
        if (sp) best = Un(best, sp < 1.6 ? { h: sp + 3, c: GLARE_COL.tearHot } : Pt(sp + 2, RAMP.glareBone, { t: 1 }));
      }
    }
    return best;
  };
  SP.en_mothL = mkSpr(96, 60, (u, v) => Un(mothBody(u * 0.62, v), mothExtra(1)(u, v)));
  // Eingeklappt: Flügel als verkohlte Bündel am Hinterleib, die Brust glüht offen (Schwachstelle, bleibt hell)
  SP.en_mothFoldL = mkSpr(60, 60, (u, v) => {
    const k = 0.62 * 1.6,
      bu = u * k,
      core = Math.hypot(u * 2.4, (v - 0.33) * 2.2);
    if (core < 0.38) return { h: 12, c: artSolar(1.05 - core * 1.6) };
    let best = Un(mothBody(bu, v), mothExtra(0)(bu, v));
    for (const s of [-1, 1]) {
      const [p, q] = rot(u - s * 0.3, v + 0.08, s * 0.3),
        e = (p / 0.2) ** 2 + (q / 0.78) ** 2;
      if (e < 1) best = Un(best, e > 0.7 ? Pt(6, RAMP.glareGold, { t: 1 }) : Pt(7 - e * 3, RAMP.umbra, { t: Math.sin(q * 30) > 0.6 ? 1 : -1 }));
    }
    for (const s of [-1, 1]) {
      const sp = sprSpike(u, v, s * 0.28, 0.1, s * 0.62, -0.18, 0.05, 6);
      if (sp) best = Un(best, sp < 1.8 ? { h: sp + 3, c: GLARE_COL.tearHot } : Pt(sp + 3, RAMP.glareBone, { t: 1 }));
    }
    return best;
  });

  // Trümmer: Knochensplitter, einer mit Blattgold, einer mit Goldtropfen
  SP.debrisL = [0, 1, 2, 3].map(f =>
    pfxChunk(f + 71, RAMP.glareBone, RAMP.glareGold, (u, v, k) => {
      if (k == 1 && v < 0) return '#ffd452';
      if (k == 3 && Math.hypot(u - 0.2, v - 0.2) < 0.18) return GLARE_COL.tear;
      if (Math.abs(vnoise(u * 3 + f, v * 3) - 0.5) < 0.05) return '#3c2a1c';
      return null;
    })
  );
}
buildGlareSprites();

/* ---------- 2b. Hindernisse der Sonnenkorona (ab v0.5.39, vorher in js/sectorart.js) ---------- */

/**
 * Schildfelsen: dunkles Gestein, die Unterseite glüht im Licht des Sterns (Umriss wie bisher, damit Schatten und
 * Trefferzonen gleich bleiben). Oben, im eigenen Schatten, kleben die ausgebleichten Gebeine derer, die hier vor
 * uns Schutz gesucht haben: ein Schädel, beim großen Felsen dazu ein Brustkorb. Durch die Unterseite laufen
 * Goldadern.
 * seed = Form, hh = Höhe, big = großer Fels.
 */
const glareRock = (seed, hh, big) => (u, v) => {
  const r = Math.hypot(u, v) / artJag(u, v, seed, 9);
  if (r > 1) return null;
  const h = (1 - r * r) * hh * (0.75 + 0.4 * vnoise(u * 3 + seed, v * 3));
  // Glühende Unterseite (wie bisher), darin Goldadern
  if (v > 0.35 && r > 0.72) return { h, c: artSolar(0.4 + (v - 0.35) * 0.9 + (r - 0.72)) };
  if (v > 0.1 && artVein(u, v, 3, 0.05, seed) > 0) return { h: h - 0.5, c: artSolar(0.55 + v * 0.4) };
  // Gebeine im Schatten (oben): Schädel und beim großen Felsen ein Brustkorb daneben
  const sk = glareSkull(u, v, big ? -0.25 : -0.05, -0.32, big ? 0.2 : 0.3, big ? 0.2 : 0.3, h + 0.6);
  if (sk) return sk;
  if (big) {
    const [p, q] = rot(u - 0.22, v + 0.2, 0.3);
    if (Math.abs(p) < 0.03 && Math.abs(q) < 0.3) return Pt(h + 0.8, RAMP.glareBone, { t: 0 }); // Wirbelsäule
    if (Math.abs(q) < 0.28 && Math.abs(p) < 0.24 && Math.abs((((q + 1) * 5.5) % 1) - 0.5) < 0.15)
      return Pt(h + 0.6 - Math.abs(p) * 2, RAMP.glareBone, { t: Math.abs(p) > 0.18 ? -1 : 1 }); // Rippen
  }
  return Pt(h, RAMP.umbra, { t: v > 0.2 ? 1 : v < -0.4 ? -1 : 0 });
};

/** Erzeugt die Hindernisse der Sonnenkorona (gleiche Bildgrößen wie zuvor). */
function buildGlareObstacles() {
  SP.rockS = mkSpr(24, 24, glareRock(13, 10, 0));
  SP.rockXLS = mkSpr(48, 48, (u, v) =>
    Un(glareRock(17, 15, 1)(u * 1.1 - 0.08, v * 1.1 + 0.06), glareRock(19, 12, 0)((u + 0.42) * 2, (v - 0.4) * 2))
  );
  // Reliquienschrein (statt Hitzeschild-Kiste): Kasten aus Blattgold mit Knochenecken, vorn ein Sonnenauge,
  // die Unterseite glüht im Sternlicht
  SP.cratesun = mkSpr(16, 16, (u, v) => {
    const h = artBox(u, v, 0.92, 0.92, 6);
    if (!h) return null;
    if (v > 0.74) return { h, c: artSolar(0.5 + (v - 0.74) * 2) };
    if (Math.abs(u) > 0.62 && Math.abs(v) > 0.5) return Pt(h + 1, RAMP.glareBone, { t: 1 }); // Knochenecken
    const r = Math.hypot(u, v + 0.05);
    if (r < 0.14) return { h: h + 1, c: GLARE_COL.socket };
    if (r < 0.3) return { h: h + 0.8, c: Math.abs(Math.sin(Math.atan2(v + 0.05, u) * 8)) < 0.4 ? GLARE_COL.tearHot : GLARE_COL.tear };
    if (r < 0.36) return Pt(h + 0.6, RAMP.glareBone, { t: 0 });
    return glareGild(u, v, h, 6);
  });
  // Schrankenglied: Plasmastrang zwischen Klammern aus Wirbelknochen, kachelt nahtlos (Periode 1 in u)
  SP.gatesun = mkSpr(16, 16, (u, v) => {
    const p = (((u + 1) % 1) + 1) % 1;
    if (Math.abs(p - 0.5) > 0.4) {
      // Wirbel: Körper mit zwei Fortsätzen nach oben und unten
      if (Math.abs(v) < 0.42) return Pt(5, RAMP.glareBone, { t: Math.abs(v) < 0.12 ? 1 : 0 });
      if (Math.abs(v) < 0.82 && Math.abs(p - 0.5) > 0.45) return Pt(4, RAMP.glareBone, { t: -1 });
      return null;
    }
    const w = Math.abs(v + Math.sin(p * TAU) * 0.2);
    if (w > 0.55) return null;
    return { h: 3, c: artSolar(1 - w * 1.4) };
  });
}
buildGlareObstacles();

/* ---------- 3. Bewegte Zusätze ---------- */

/**
 * Eine Goldträne an (x, y) (Spielpixel): sammelt sich, löst sich und fällt ein Stück; s = Versatz je Gegner.
 * Ohne Licht ("Klassisch") bleibt nur der Tropfen.
 */
function glareTear(x, y, s) {
  const p = (tt * 0.8 + s) % 1;
  if (p < 0.6) gxRect(snap(x), snap(y), 0.5, 0.5 + p, GLARE_COL.tear);
  else gxRect(snap(x), snap(y + (p - 0.6) * 10), 0.5, 1, GLARE_COL.tearHot, 1 - (p - 0.6) * 2.5);
}

/** Funke, der mit der Hitze vom Stern nach oben steigt (zwei je Gegner, versetzt). */
function glareMote(x, y, s, w = 6) {
  for (let j = 0; j < 2; j++) {
    const p = (tt * 0.7 + s + j * 0.5) % 1;
    gxRect(snap(x + Math.sin(p * 9 + s * 20) * w * 0.5), snap(y - p * 12), 0.5, 0.5, GLARE_COL.halo, 1 - p);
  }
}

/**
 * Bewegtes zu einem Geblendeten in der Sonnenkorona: e = Gegner, x/y = Mitte in Spielpixeln. Jeder Gegner bekommt
 * über seine Lage einen eigenen Versatz, damit nicht alle im Gleichtakt tropfen. Leuchten über gxGlow fällt bei
 * "Klassisch" weg; die festen Pixel bleiben.
 */
function glareFx(e, x, y) {
  if (!glareOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1;
  switch (e.k) {
    case 'jelly':
      glareTear(x - 3, y + 1, s);
      glareTear(x + 3, y + 1, s + 0.5);
      gxRing(x, y - 7, 5, 1.5, GLARE_COL.halo, 0.35 + 0.15 * Math.sin(tt * 3 + s * 9)); // Heiligenschein
      break;
    case 'split':
      gxGlow(x, y, 6, GLARE_COL.tear, 0.3 + 0.15 * Math.sin(tt * 4 + s * 9)); // Sonnenauge pocht
      glareMote(x, y - 6, s, 14);
      break;
    case 'pjelly':
    case 'pjellyS':
      glareMote(x, y - 4, s);
      break;
    case 'sail':
      if (!e.bank) glareMote(x, y - 2, s, 14);
      break;
    case 'spewer':
      glareTear(x - 3, y, s);
      glareTear(x + 3, y, s + 0.4);
      break;
    case 'moth':
      glareMote(x - 14, y - 6, s, 20);
      glareMote(x + 14, y - 6, s + 0.3, 20);
      break;
  }
}

/* ---------- 4. Abschuss: Verglühen ---------- */

/**
 * Ein Geblendeter verglüht (ab v0.5.39): weißer Lichtblitz und ein goldener Ring wie ein kurzer Heiligenschein,
 * dann fliegen Knochensplitter davon, Blattgold steigt flackernd mit der Hitze nach oben (vom Stern weg) und eine
 * helle Aschewolke bleibt kurz stehen. n = Stärke wie bei pfxExplosion, big = großer Gegner.
 */
function pfxAsh(x, y, n, big) {
  pfxFlash(x, y, big ? 13 : 7, '#fffbe8', 0.09);
  pfxRing(x, y, big ? 24 : 13, GLARE_COL.halo, 0.35);
  pfxDebris(x, y, big ? 4 + n / 8 : 2, { debris: 'debrisL' }, 50, big ? 200 : 140, big ? 1.3 : 0.9);
  // Blattgold: langsam, flackernd, steigt nach oben (negative y)
  for (let i = pfxN(n * 0.8); i-- > 0; ) {
    pfxAdd(PK.EMBER, x + R(-5, 5), y + R(-5, 5), R(-40, 40), R(-120, -30), R(0.6, big ? 1.5 : 1.1), {
      c: Math.random() < 0.3 ? GLARE_COL.tearHot : GLARE_COL.tear,
      d: 1.4
    });
  }
  // Ein paar schnelle Funken für den Knall
  pfxSparks(x, y, pfxN(big ? 10 : 5), '#ffe7a0', -Math.PI / 2, Math.PI, 60, big ? 220 : 150, 0.4);
  // Asche: hell, steigt ein wenig, bleibt mit dem Boden zurück
  for (let i = pfxN(big ? 4 : 2); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(10, 40));
    pfxAdd(PK.SMOKE, x + R(-4, 4), y + R(-4, 4), vx, vy - 20, R(0.9, big ? 1.6 : 1.2), {
      c: Math.random() < 0.5 ? '#d8ccb4' : '#a89880',
      s: (big ? 1.3 : 0.9) * R(0.8, 1.2),
      d: 2,
      w: R(-0.4, 0.4),
      a: R(0.5, 0.7),
      drift: PFX_CFG.scroll
    });
  }
}

/* ---------- 5. Klänge der Sonnenmesse (Musik lv8 in js/audio.js, ab v0.5.39) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.glareOrgan = 0.035;
MIX.glareChoir = 0.05;
MIX.glareKnell = 0.09;
MIX.glareDrum = 0.5;
MIX.glareRoar = 0.06;

/**
 * Ein Ton mit gehaltener Hüllkurve (Orgel, Chor): steigt in att Sekunden auf vol, hält und fällt in den letzten
 * rel Sekunden auf null. tone() in js/audio.js klingt dagegen sofort wieder aus. Liefert den Oszillator, damit
 * der Aufrufer ihn z. B. durch Filter schicken kann (dest = Ziel des Verstärkers).
 */
function glareHold(f, t, d, type, vol, dest, att = 0.08, rel = 0.3) {
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + att);
  g.gain.setValueAtTime(vol, t + Math.max(att, d - rel));
  g.gain.linearRampToValueAtTime(0, t + d);
  o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + d + 0.03);
  return o;
}

/**
 * Orgelpfeife zum Ton f: Fußlagen wie bei einer Kirchenorgel (Grundton, Oktave, Quinte darüber, Doppeloktave),
 * jede Lage ein eigener Oszillator; ein Teil geht trocken, ein Teil in den Hall der Glocken (großer Raum).
 */
function glarePipe(f, t, d, vol) {
  for (const [r, k, type] of [[1, 1, 'triangle'], [2, 0.55, 'triangle'], [3, 0.22, 'sine'], [4, 0.18, 'sine'], [0.5, 0.5, 'sine']]) {
    glareHold(f * r, t, d, type, vol * k, musG, 0.12, 0.35);
    glareHold(f * r * 1.002, t, d, type, vol * k * 0.8, bellG, 0.12, 0.35);
  }
}

/**
 * Neue Instrumente der Sonnenkorona (über INSTR_EXT in playStep, je Sechzehntel):
 * glareOrgan  Kathedralenorgel: der Akkord des Takts in vollen Fußlagen, mit Sechzehn-Fuß-Bass darunter, über
 *             den ganzen Takt gehalten; auf der Drei kommt in jedem zweiten Takt eine schwebende None dazu, die
 *             nicht ganz auflöst.
 * glareChoir  Chor-Brummen: tiefe Stimmen auf "ah". Zwei verstimmte Sägezähne je Akkordton laufen durch zwei
 *             Formantfilter (Vokal A), schwellen langsam an und füllen den Raum.
 * glareKnell  Totenglocke: jeden zweiten Takt auf der Eins ein tiefer Glockenschlag mit den unharmonischen
 *             Teiltönen einer großen Kirchenglocke (Unterton, kleine Terz, Quinte, Oktave), lang verhallend.
 * glareDrum   Prozessionspauke: auf der Eins ein schwerer Schlag, auf der Drei ein leiserer mit Vorschlag,
 *             gestimmt auf den Bass des Akkords.
 * glareRoar   Brausen des Sterns: tiefes Grollen und ein Rauschen, das über den Takt anschwillt, als atme der
 *             Stern unter einem.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, root, bass, iv, MX } = c;

  if (on('glareOrgan') && st == 0) {
    for (const n of iv) glarePipe(mtof(root + n), t, barLen * 1.02, MX.glareOrgan);
    glarePipe(mtof(root - 12), t, barLen * 1.02, MX.glareOrgan * 0.8); // Sechzehn-Fuß-Bass
  }
  if (on('glareOrgan') && st == 8 && barNo % 2 == 1) glarePipe(mtof(root + 14), t, barLen * 0.5, MX.glareOrgan * 0.6);

  if (on('glareChoir') && st == 0) {
    const fA = AC.createBiquadFilter(),
      fB = AC.createBiquadFilter(),
      g = AC.createGain();
    fA.type = fB.type = 'bandpass';
    fA.frequency.value = 650; // erster Formant des Vokals A
    fB.frequency.value = 1080; // zweiter Formant
    fA.Q.value = 5;
    fB.Q.value = 6;
    g.gain.value = 1;
    fA.connect(g);
    fB.connect(g);
    g.connect(padF);
    g.connect(bellG);
    for (const n of iv)
      for (const det of [0.997, 1.003]) {
        const o = glareHold(mtof(root + n) * det, t, barLen * 1.1, 'sawtooth', MX.glareChoir, fA, barLen * 0.4, barLen * 0.3);
        // derselbe Ton auch in den zweiten Formanten: Oszillator zusätzlich über einen eigenen Verstärker
        const g2 = AC.createGain();
        g2.gain.value = MX.glareChoir * 0.6;
        o.connect(g2);
        g2.connect(fB);
      }
  }

  if (on('glareKnell') && st == 0 && barNo % 2 == 0) {
    const f = mtof(root - 12);
    noise(t, 0.03, MX.glareKnell * 0.8, 'bandpass', 2400, bellG); // Anschlag des Klöppels
    for (const [r, v, d] of [[0.5, 0.5, 6], [1, 1, 4.5], [1.19, 0.55, 3.5], [1.5, 0.35, 3], [2, 0.45, 2.6], [2.66, 0.2, 1.6], [3.01, 0.15, 1.2]])
      tone(f * r, t, d, 'sine', MX.glareKnell * v, bellG, 0, 0.003);
  }

  if (on('glareDrum')) {
    const hit = k => {
      tone(mtof(bass) * 1.0, t, 0.9, 'sine', MX.glareDrum * k, drumG, mtof(bass) * 0.8, 0.004);
      noise(t, 0.12, MX.glareDrum * 0.12 * k, 'lowpass', 500, drumG);
    };
    if (st == 0) hit(1);
    if (st == 7) hit(0.3); // Vorschlag
    if (st == 8) hit(0.6);
  }

  if (on('glareRoar') && st == 0) {
    sweep(t, barLen * 1.05, MX.glareRoar, 160 + (barNo % 2) * 60, 520, padF);
    tone(mtof(bass - 12), t, barLen * 1.05, 'sawtooth', MX.glareRoar * 0.5, bassF, mtof(bass - 12) * 0.97, barLen * 0.5);
  }
});

/* ---------- Boss-Thema des Heliarchen (ab v0.6.38, Teilwechsel in js/helio.js) ---------- */

// Lautstärke der neuen Klangfarbe (Abmischung wie die übrigen Instrumente in MIX)
MIX.glareTutti = 0.03;

/**
 * Instrument des Heliarchen-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * glareTutti  Orgeltutti im Sonnensturm: der volle Akkord in drei Fußlagen als kurze, harte Schläge auf 1, 1+, 2+
 *             und 3+ (wie die Blech-Schläge, aber mit Orgel-Obertönen aus Dreieck und Sinus).
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, root, iv, MX } = c;
  if (!on('glareTutti') || (st != 0 && st != 3 && st != 6 && st != 10)) return;
  for (const n of iv)
    for (const [r, k, type] of [
      [1, 1, 'triangle'],
      [2, 0.6, 'triangle'],
      [4, 0.25, 'sine']
    ])
      tone(mtof(root + 12 + n) * r, t, dur * 1.4, type, MX.glareTutti * k, padF, 0, 0.004);
});

/*
 * Boss-Thema Heliarch 'boss_helio': E-Phrygisch-Dur wie die Sonnenkorona (E-Dur über F). Das Leitmotiv ist eine
 * Choral-Fanfare E–G#–F–E, getragen von der Kathedralenorgel, auf jeder zweiten Eins schlägt die Totenglocke.
 * Teil 1 trinkt und brennt (Orgel, Glocke, Brausen), Teil 2 ist die Korona (Pauke, Chor, Arpeggio, Fanfare höher,
 * im Zwischenteil der Choral der Sonnenmesse), Teil 3 der Sonnensturm: Orgeltutti, Doppel-Kick, alle Chöre.
 */
bossSongAdd('boss_helio', {
  lead: 'sawtooth',
  cut: 2200,
  stages: [
    { bpm: 140, order: [0, 1] },
    { bpm: 148, order: [2, 3] },
    { bpm: 156, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Trinken und Brennen: Orgel, Glocke, die Fanfare erklingt
    {
      ch: 'E F E Dm',
      play: 'kick bass glareOrgan glareKnell glareRoar hat lead',
      mel: 'E5 - - - G#5 - - - | F5 - - - E5 - - - | E5 - G#5 - B5 - G#5 - | F5 - - - D5 - - -'
    },
    {
      ch: 'E F Dm E E Am G#dim E',
      play: 'kick snareHalf hat bass16 glareOrgan glareKnell glareDrum glareChoir lead',
      mel:
        'E5 - G#5 - F5 - E5 - | A5 - - - F5 - C5 - | D5 - F5 - A5 - F5 - | G#5 - - - E5 - - - |' +
        'E5 - G#5 - F5 - E5 - | C6 - - - A5 - E5 - | D5 - F5 - G#5 - B5 - | G#5 - - - - - . .'
    },
    // Teil 2 · Korona: Pauke, Chor, Arpeggio, die Fanfare eine Oktave höher
    {
      ch: 'E F Dm E E Am G#dim E',
      play: 'kick snare hat16 bass16 glareOrgan glareKnell glareDrum glareChoir arp16 stab lead',
      mel:
        'E6 - G#6 - F6 - E6 - | F6 - A6 - C7 - A6 - | D6 - F6 - A6 - D7 - | B6 - G#6 - E6 - - - |' +
        'E6 - G#6 - F6 - E6 - | A6 - E6 - C6 - A5 - | B5 - D6 - F6 - G#6 - | E6 - - - - - - -'
    },
    {
      ch: 'C F Dm E',
      play: 'kick snare hat16 bass16 glareOrgan glareRoar glareChoir glareKnell dist riser lead',
      mel: 'E6 - - - D6 - C6 - | C6 - - - A5 - - - | D6 - - - C6 - B5 - | G#5 - - - - - - -'
    },
    // Teil 3 · Sonnensturm: Orgeltutti, Doppel-Kick, alle Chöre brüllen
    {
      ch: 'E F E Dm C F G#dim E',
      play: 'kick8 snare hat16 bass16 glareOrgan glareTutti glareKnell glareDrum glareChoir glareRoar choir dist lead',
      mel:
        'E6 - G#6 - F6 - E6 - | A6 - - - F6 - C6 - | E6 - G#6 - B6 - G#6 - | F6 - - - D6 - A5 - |' +
        'E6 - G6 - C7 - G6 - | A6 - F6 - C6 - F6 - | G#6 - F6 - D6 - B5 - | E6 - - - G#6 - - -'
    },
    {
      ch: 'F Dm E E',
      play: 'kick8 snare hat16 bass16 glareOrgan glareTutti glareKnell glareChoir glareRoar choir stab riser lead',
      mel: 'F6 - - - A6 - F6 - | D6 - - - F6 - A6 - | G#6 - - - - - E6 - | E6 - - - - - - -'
    }
  ]
});
