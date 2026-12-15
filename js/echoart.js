/* Biostorm · Grafik, Hintergründe, Musik und Klänge des Sektors Echogrotte (Thema 'echo', ab v0.4.42).

   Nur Aussehen und Klang, keine Spiellogik (die steht in js/echo.js). Lädt nach js/sectorart.js (braucht deren
   Form-Helfer artFacet, artShard, artJag, artCell) und vor js/echo.js. Sprites landen in SP und sind wie alle
   übrigen über assets/manifest.js als PNG austauschbar; Hintergründe/Wand hängen sich über BG_GEN, BG_FG_EXT und
   BG_WALL_EXT (js/backgrounds.js) ein, die Musik über SONGS/MIX/INSTR_EXT und die Klänge über SFX/SFX_TRIM/SFX_GAP
   (js/audio.js).

   Stimmung: hohler Kristall-Asteroid, dunkles Höhlengestein, Amethyst-Violett und eisblaues Glas, alles klingt.
   Licht von oben links wie überall. Größen in Spielpixeln, erzeugt in doppelter Pixeldichte (mkSpr, PXS).

   Sprite-Namen: en_flutter, en_fork, en_snail(+Soft), en_geode (Gegner), en_weaver(+Open) (Mini-Boss Kristallweber),
   bellBody, bellSeg, bellHead (Boss Glockenwurm), echoDruse (Klangdruse), echoShard (Splitter), rockE, rockXLE,
   crateecho, gateecho, debrisE, map_echo. Globale Namen beginnen mit echoArt/ECHO_ART bzw. den Funktionen echoFar,
   echoMid, fgEcho, wallEcho. */

/* ---------- Farben ---------- */

// Amethyst (violette Kristalle), Grottenglas (eisblau-violettes Glas) und dunkles Höhlengestein
RAMP.amethyst = ['#0c0618', '#1e1036', '#3a1f5e', '#5e3a8e', '#9070c8', '#d8c4ff'];
RAMP.echoGlass = ['#060c1c', '#122650', '#2a4c8a', '#5a86c8', '#9fc8f0', '#e8f6ff'];
RAMP.cavern = ['#07060c', '#141220', '#221e34', '#363050', '#504870', '#706890'];
for (const k of ['amethyst', 'echoGlass', 'cavern']) RGB[k] = RAMP[k].map(rgbOf);

// Leuchtfarben der Grotte für die Hintergründe: Flieder (Kristallglühen) und Eisblau (Sonar)
BG_LIT.lilac = rgbOf('#c89aff');
BG_LIT.lilacHot = rgbOf('#f4eaff');
BG_LIT.sonar = rgbOf('#9fe8ff');
BG_LIT.sonarHot = rgbOf('#effcff');
// Schlünde der Grotte (ab v0.5.38): glühende Kehle und dunkles Zahnfleisch um die Glaszähne
BG_LIT.throat = rgbOf('#ff8af0');
RAMP.echoGum = ['#0a040c', '#1e0a1e', '#361232', '#52204a', '#74326a', '#9a4c8c'];
RGB.echoGum = RAMP.echoGum.map(rgbOf);

/**
 * Schlund im Boden oder in der Wand (ab v0.5.38): q = Abstand zur Mitte im Verhältnis zum Radius (0 bis 1),
 * a = Winkel, n = Zahl der Glaszähne. Außen ein Kranz aus Glaszähnen, die nach innen zeigen, dahinter dunkles
 * Zahnfleisch, in der Mitte die glühende Kehle. x/y = Pixel (Raster). Liefert eine RGB-Farbe.
 */
function echoMawPx(q, a, n, x, y) {
  if (q < 0.1) return [...BG_LIT.lilacHot];
  if (q < 0.24) return [...BG_LIT.throat];
  const saw = Math.abs((((a / TAU) * n) % 1 + 1) % 1 - 0.5) * 2, // 0 in der Zahnmitte, 1 in der Lücke
    tip = 1 - 0.55 * (1 - saw);
  if (q > tip && saw < 0.8) {
    if (q < tip + 0.08) return [...BG_LIT.lilacHot]; // Zahnspitze
    // Zahnflanke: Licht von oben links (Seite des Zahns zur Lichtquelle heller)
    const lit = Math.cos(a + Math.PI * 0.25) < 0;
    return rampPick(RGB.amethyst, lit ? 0.75 : 0.45, x, y, 2, 5);
  }
  if (q > 0.9) return rampPick(RGB.echoGum, 0.55, x, y, 2, 4); // Lippe
  return rampPick(RGB.echoGum, 0.05 + (q - 0.24) * 0.6, x, y, 0, 3); // Rachen: zur Mitte hin schwarz, dann die Glut
}

/**
 * Sprite in Pixel-Koordinaten zeichnen: fn(x, y) bekommt die Lage in Spielpixeln relativ zur Bildmitte
 * (x von -w/2 bis w/2). Für große Sprites mit ungleichen Seiten bequemer als u/v von -1 bis 1.
 */
const echoArtPx = (w, h, fn, outline) => mkSpr(w, h, (u, v) => fn((u * w) / 2, (v * h) / 2), outline);

/** Kristall-Facette: Höhe einer sechseckigen Säule mit Grat bei (x, y) um (cx, cy), Radius r. */
const echoArtGem = (x, y, cx, cy, r, hh, a0 = 0) => {
  const f = artFacet((x - cx) / r, (y - cy) / r, 6, 1, a0);
  return f > 0 ? f * hh : 0;
};

/* ---------- Gegner ---------- */

function buildEchoEnemies() {
  // Schallflatterer: Fledermaus aus Glas, gespreizte Hautflügel mit Rippen, zwei helle Augen
  SP.en_flutter = echoArtPx(16, 12, (x, y) => {
    const ax = Math.abs(x),
      body = ell(x, y, 0, 0, 2.2, 3.6, 5);
    if (body) {
      if (ax > 0.5 && ax < 1.6 && Math.abs(y + 1) < 0.6) return { h: body, c: '#e8f6ff' };
      return Pt(body, RAMP.cavern, { t: 1 });
    }
    // Flügel: oben gerade, unten in Zacken ausgefranst; je Flügel drei Rippen
    const top = -3 + ax * 0.15,
      bot = 2.5 - ax * 0.25 - Math.abs(Math.sin(ax * 1.2)) * 1.6;
    if (ax > 7.8 || y < top || y > bot) return null;
    const rib = Math.abs(((ax + 0.5) % 2.6) - 1.3) < 0.35;
    return rib ? Pt(3, RAMP.echoGlass, { t: 1 }) : { h: 2, m: RAMP.amethyst, t: 1, a: 210 };
  });

  // Stimmgabelturm: Sockel aus Gestein, Stiel, zwei Zinken aus hellem Glas (oben), Fußring leuchtet
  SP.en_fork = echoArtPx(16, 20, (x, y) => {
    const base = ell(x, y, 0, 6.5, 6.5, 3.5, 6);
    if (base) return Math.abs(y - 6) < 0.5 && Math.abs(x) < 4 ? { h: base, c: '#c89aff' } : Pt(base, RAMP.cavern);
    // Stiel unter dem Bogen
    if (Math.abs(x) < 1.1 && y > 0 && y < 4) return Pt(4, RAMP.echoGlass);
    // U-Bogen und Zinken
    const ax = Math.abs(x);
    if (y > -1.5 && y < 1 && ax < 4.6) return Pt(4 - Math.abs(y + 0.2), RAMP.echoGlass, { t: 0 });
    if (y <= -1.5 && y > -9.5 && Math.abs(ax - 3.5) < 1.2) {
      if (y < -8) return { h: 5, c: '#e8f6ff' };
      return Pt(5 - Math.abs(ax - 3.5) * 2, RAMP.echoGlass, { t: x < 0 ? 1 : 0 });
    }
    return null;
  });

  // Kristallschnecke: Spiralgehäuse aus Amethyst, darunter der weiche Leib. Weich: Gehäuse gesprungen, Inneres glüht
  const snail = soft => (x, y) => {
    const foot = ell(x, y, 0, 6.5, 7, 3, 3);
    const r = Math.hypot(x, y + 1),
      shell = ell(x, y, 0, -1, 8.2, 8.2, 9);
    if (shell) {
      const s = ((Math.atan2(y + 1, x) / TAU + 1) % 1) + r * 0.17,
        groove = Math.abs((s % 1) - 0.5) > 0.42;
      if (soft) {
        // Sprünge entlang der Windungen: dahinter rosa Glut
        if (groove || Math.abs(Math.sin(Math.atan2(y + 1, x) * 3)) < 0.12)
          return { h: shell, c: r < 3 ? '#ffffff' : '#ff8af0' };
        return Pt(shell - 1, RAMP.amethyst, { t: -1 });
      }
      if (groove) return Pt(shell - 2, RAMP.cavern, { t: 1 });
      if (r < 1.2) return { h: shell, c: '#d8c4ff' };
      return Pt(shell, RAMP.amethyst, { t: Math.floor(s * 4) % 2 });
    }
    if (foot) return Pt(foot, soft ? RAMP.amethyst : RAMP.cavern, { t: 1 });
    // Fühler mit Leuchtspitzen nach unten
    for (const s of [-1, 1]) {
      const d = artSegD(x, y, s * 3, 7, s * 5, 9.5);
      if (d < 0.5) return Math.hypot(x - s * 5, y - 9.5) < 0.8 ? { h: 3, c: '#9fe8ff' } : Pt(2, RAMP.cavern, { t: 1 });
    }
    return null;
  };
  SP.en_snail = echoArtPx(20, 20, snail(0));
  SP.en_snailSoft = echoArtPx(20, 20, snail(1));

  // Drusenauge: Gesteinsbeule an der linken Wand (rechts gespiegelt), rechts die Kristallhöhle, in der das Auge sitzt
  SP.en_geode = echoArtPx(20, 20, (x, y) => {
    const rock = ell(x, y, -3, 0, 10, 9.5, 9);
    if (!rock) return null;
    const cav = Math.hypot((x - 3) / 5.2, y / 6.2);
    if (cav < 1) {
      // Zähne aus Kristall rund um die Höhle, innen tiefviolett
      const a = Math.atan2(y, x - 3),
        tooth = cav > 0.62 + 0.18 * Math.abs(Math.sin(a * 5));
      return tooth ? Pt(6 - cav * 2, RAMP.amethyst, { t: 1 }) : { h: 2, c: cav < 0.35 ? '#2a0f3a' : '#3a1f5e' };
    }
    // Kleine Kristallstoppeln auf dem Gestein
    if (hash(Math.floor(x * 2 + 40), Math.floor(y * 2 + 40)) > 0.93) return Pt(rock + 1, RAMP.amethyst, { t: 2 });
    return Pt(rock, RAMP.cavern, { t: vnoise(x * 0.6, y * 0.6) > 0.6 ? 1 : 0 });
  });
}

/* ---------- Mini-Boss Kristallweber ---------- */

/**
 * Kristallweber (88 x 64): Spinne mit facettiertem Amethyst-Hinterleib, Stachelkrone aus Glas, Kopfbrust aus Gestein
 * mit sechs Augen und zwei Kristallfängen, acht gelenkige Beine mit leuchtenden Glasspitzen. Offen: Der Hinterleib
 * ist entlang der Facetten aufgesprungen, das glühende Herz liegt frei. Die Stimmgabel zeichnet js/echo.js darüber.
 */
function buildEchoWeaver() {
  const weaver = open => (x, y) => {
    let best = null;
    // Beine: je Seite vier, Knie hoch angewinkelt, Spitzen nach unten
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const y0 = -9 + i * 7,
          leg = sprLimb(
            x,
            y,
            [
              [s * 12, y0],
              [s * (29 + i), y0 - 13 + i * 3],
              [s * (40 + (i % 2) * 2), y0 + 9 + i * 4]
            ],
            2.6,
            5,
            0.45
          );
        if (leg)
          best = Un(
            best,
            leg.t > 0.86 ? { h: leg.h + 2, c: leg.t > 0.95 ? '#ffd8f8' : '#c89aff' } : Pt(leg.h + 1, RAMP.cavern, { t: 1 })
          );
      }
    // Stachelkrone auf dem Hinterleib: fünf Glasnadeln strahlen nach oben aus
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI * (0.18 + 0.16 * k),
        hh = sprSpike(x, y, Math.cos(a) * 13, -7 + Math.sin(a) * 11, Math.cos(a) * 26, -7 + Math.sin(a) * 24, 3.6, 11);
      if (hh) best = Un(best, hh < 3 ? { h: hh + 9, c: '#e8f6ff' } : Pt(hh + 8, RAMP.echoGlass, { t: 1 }));
    }
    // Kristallfänge unter dem Kopf
    for (const s of [-1, 1]) {
      const f = sprSpike(x, y, s * 4, 19, s * 2, 29, 2.6, 6);
      if (f) best = Un(best, Pt(f + 5, RAMP.amethyst, { t: 2 }));
    }
    // Kopfbrust: Gestein mit sechs Augen
    const th = ell(x, y, 0, 13, 11, 8.5, 10);
    if (th) {
      for (const [ex, ey, er] of [
        [-3, 16, 1.6],
        [3, 16, 1.6],
        [-6, 14, 1.1],
        [6, 14, 1.1],
        [-1.6, 12.5, 0.9],
        [1.6, 12.5, 0.9]
      ]) {
        const d = Math.hypot(x - ex, y - ey);
        if (d < er) return { h: th + 1, c: d < er * 0.45 ? '#ffffff' : '#ff8af0' };
      }
      best = Un(best, Pt(th + 3, RAMP.cavern, { t: vnoise(x * 0.5, y * 0.5) > 0.6 ? 1 : 0 }));
    }
    // Hinterleib: facettierte Kugel aus Amethyst, Grate hell
    const ab = ell(x, y, 0, -6, 20, 16, 14);
    if (ab) {
      const f = artFacet(x / 20, (y + 6) / 16, 7, 1, 0.3),
        cell = artCell(x / 20, (y + 6) / 16, 0.45, 7),
        crack = cell.e < 0.05;
      if (open) {
        const r = Math.hypot(x / 9, (y + 6) / 8);
        if (r < 1) return { h: ab + 4, c: r < 0.4 ? '#ffffff' : r < 0.7 ? '#ffd8f8' : '#ff8af0' };
        if (crack) return { h: ab + 4, c: '#ff8af0' };
        return Un(best, Pt(ab + 3, RAMP.amethyst, { t: -1 }));
      }
      if (crack) return Un(best, Pt(ab + 2, RAMP.amethyst, { t: 2 }));
      return Un(best, Pt(ab + 3 + f * 3, RAMP.amethyst, { t: cell.id > 0.7 ? 1 : 0 }));
    }
    return best;
  };
  SP.en_weaver = echoArtPx(88, 64, weaver(0));
  SP.en_weaverOpen = echoArtPx(88, 64, weaver(1));
}

/* ---------- Boss Glockenwurm ---------- */

/**
 * Glocke (86 x 92): Kristallglocke mit Krone, zwei Zierbändern und gewelltem Rand, Kristalldornen an den Schultern;
 * unten öffnet sich der Mund, darin hängt der glühende Klöppel. Die Risse zeichnet js/echo.js je nach Phase darüber.
 * Wurmglied (20 x 20) und Kopf (32 x 32, Maul nach rechts; js/echo.js spiegelt ihn) dazu.
 */
/**
 * Halbe Breite der Glocke in Entwurfsmaßen (Spielpixel vor der Vergrößerung ECHO_BELL_K) auf Höhe y (von -30 Krone bis
 * 31 Rand, 0 = Mitte); außerhalb 0. Runde Haube, leicht ausgestellte Flanke, weit ausgestellter Schlagring. Auch die
 * Trefferprüfung des Bosses (js/echo.js) rechnet damit, damit Form und Treffer übereinstimmen.
 */
const ECHO_BELL_K = 1.2;
function echoBellHalfW(y) {
  if (y <= -30 || y >= 31) return 0;
  if (y < -18) return 16 * Math.sqrt(Math.max(0, 1 - ((y + 18) / 12) ** 2)); // Haube
  if (y < 14) return 16 + (y + 18) * 0.16; // Flanke
  return 21 + ((y - 14) / 16) ** 2 * 13; // Schlagring
}

/**
 * Kristallwucherungen auf der Glocke in Entwurfsmaßen: [x, y, Winkel, Länge, halbe Breite]. Drusen an Haube und
 * Schlagring, nach unten hängende Zapfen am Rand. Abseits der drei Risse (BOSS_CFG.bell.cracks), damit die Ziele frei bleiben.
 */
const ECHO_BELL_GROWTH = [
  [-9, -25, -2.3, 14, 3.4],
  [-13, -23, -2.75, 10, 2.6],
  [-6, -28, -1.85, 8, 2],
  [-16, -19, -3.0, 6, 1.8],
  [11, -8, -0.35, 9, 2.4],
  [13, -5, 0.25, 6, 1.8],
  [-30, 25, 2.3, 10, 2.8],
  [-33, 24, 2.85, 7, 2],
  [30, 26, 0.7, 9, 2.6],
  [33, 24, 0.2, 6, 1.8],
  [-24, 30, 1.65, 8, 1.6],
  [-17, 31, 1.55, 7, 1.4],
  [-10, 31, 1.6, 5, 1.1],
  [15, 31, 1.6, 6, 1.3],
  [22, 31, 1.5, 8, 1.5]
];

function buildEchoBell() {
  // (in 72er-Maßen entworfen, auf 86 x 92 vergrößert, damit der Boss neben den anderen nicht klein wirkt)
  SP.bellBody = echoArtPx(86, 92, (x0, y0) => {
    const x = x0 / ECHO_BELL_K,
      y = y0 / ECHO_BELL_K;
    let best = null;
    // Schulterdornen
    for (const s of [-1, 1]) {
      const sp = sprSpike(x, y, s * 15, -16, s * 33, -33, 5, 10);
      if (sp) best = Un(best, sp < 3 ? { h: sp + 6, c: '#e8f6ff' } : Pt(sp + 5, RAMP.echoGlass, { t: 1 }));
      const sp2 = sprSpike(x, y, s * 22, 0, s * 35, -8, 3.5, 7);
      if (sp2) best = Un(best, Pt(sp2 + 4, RAMP.amethyst, { t: 1 }));
    }
    // Kristallwucherungen (ab v0.5.9): Drusen wachsen schief aus Haube und Schlagring, am Rand hängen Zapfen
    for (const [cx, cy, a, len, wd] of ECHO_BELL_GROWTH) {
      const g = artShard(x, y, cx, cy, a, len, wd, 7);
      if (g) return g < 1.6 ? { h: g + 18, c: '#f4eaff' } : Pt(g + 17, len > 7 ? RAMP.echoGlass : RAMP.amethyst, { t: 1 }); // liegt auf allem
    }
    // Krone (Aufhängung)
    const knob = ell(x, y, 0, -31, 7, 5, 10);
    if (knob) best = Un(best, Pt(knob + 6, RAMP.cavern, { t: 1 }));
    // Glockenprofil: runde Haube, leicht ausgestellte Flanke, weit ausgestellter Rand
    if (y > -30 && y < 31) {
      const w = echoBellHalfW(y),
        q = Math.abs(x) / Math.max(0.01, w);
      if (q < 1) {
        const h = Math.sqrt(1 - q * q) * 16 + 2;
        // Mund: unten ein dunkles Oval, darin der Klöppel
        const mouth = Math.hypot(x / (w * 0.82), (y - 29) / 4.5);
        if (mouth < 1 && y > 25) {
          const cl = Math.hypot(x / 3.2, (y - 28) / 3);
          if (cl < 1) return { h: h, c: cl < 0.5 ? '#ffffff' : '#ff8af0' };
          return { h: h - 4, c: mouth < 0.7 ? '#12061e' : '#2a0f3a' };
        }
        // Schlagring: dicker Wulst mit heller Oberkante
        if (y > 21) return Pt(h + 1, RAMP.amethyst, { t: Math.abs(y - 22.5) < 1 ? 2 : 0 });
        // Zierbänder mit eingelassenen Lichtern
        for (const by of [-14, 8])
          if (Math.abs(y - by) < 1.6) {
            if (Math.abs(((x + 60) % 8) - 4) < 0.9 && Math.abs(y - by) < 0.9) return { h: h + 1, c: '#ff8af0' };
            return Pt(h + 1, RAMP.cavern, { t: 2 });
          }
        // Glaskörper: senkrechte Facetten, abwechselnd Amethyst und Glas; feine Leuchtadern im Inneren
        const fx = (x / w) * 3 + 3,
          facet = Math.floor(fx),
          ridge = Math.abs((fx % 1) - 0.5) > 0.44;
        if (ridge) return Un(best, Pt(h, RAMP.amethyst, { t: 2 }));
        if (Math.abs(Math.sin(x * 0.7 + y * 0.35) + Math.sin(y * 0.5 - x * 0.2)) < 0.06 && h > 8)
          return Un(best, { h, c: '#c89aff' });
        return Un(best, Pt(h, facet % 2 ? RAMP.echoGlass : RAMP.amethyst, { t: facet % 2 ? -2 : -1 }));
      }
    }
    return best;
  });

  // Wurmglied: gepanzerter Ring aus Gestein, darauf eine Kristallplatte und ein kleiner Rückendorn
  // (in 16er-Maßen entworfen, auf 20 x 20 vergrößert)
  SP.bellSeg = echoArtPx(20, 20, (x0, y0) => {
    const x = x0 / 1.25,
      y = y0 / 1.25;
    const sp = sprSpike(x, y, 0, -4, 0, -8, 2.4, 4);
    if (sp) return Pt(sp + 6, RAMP.echoGlass, { t: 1 });
    const b = ell(x, y, 0, 0.5, 7, 6.5, 7);
    if (!b) return null;
    const plate = echoArtGem(x, y, 0, -0.5, 4.2, 4);
    if (plate) return Pt(b + plate * 0.5, RAMP.amethyst, { t: plate > 2.5 ? 1 : 0 });
    if (Math.abs(y - 4.5) < 0.6) return { h: b, c: '#5e3a8e' };
    return Pt(b, RAMP.cavern, { t: 0 });
  });

  // Kopf (blickt nach rechts): langer Schädel, Kristallhörner, leuchtendes Auge, aufgerissenes Maul mit Glaszähnen
  // (in 24er-Maßen entworfen, auf 32 x 32 vergrößert)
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
      if (hr) best = Un(best, hr < 1.6 ? { h: hr + 6, c: '#e8f6ff' } : Pt(hr + 5, RAMP.echoGlass, { t: 1 }));
    }
    const skull = ell(x, y, -1, 0, 10.5, 7.5, 9);
    if (!skull) return best;
    // Maul: Keil nach rechts, oben und unten Zähne
    if (x > 2 && Math.abs(y - 1) < (x - 2) * 0.55) {
      const edge = (x - 2) * 0.55 - Math.abs(y - 1);
      if (edge < 1.1 && Math.floor(x) % 2 == 0) return { h: skull, c: '#e8f6ff' };
      return { h: skull - 3, c: x > 7 ? '#ff8af0' : '#2a0f3a' };
    }
    const eye = Math.hypot(x + 1, y + 3);
    if (eye < 1.9) return { h: skull + 1, c: eye < 0.8 ? '#ffffff' : '#ff8af0' };
    return Un(best, Pt(skull, Math.abs(y - 4) < 0.8 ? RAMP.amethyst : RAMP.cavern, { t: y < 0 ? 1 : 0 }));
  });
}

/* ---------- Grotte: Druse, Splitter, Hindernisse, Trümmer ---------- */

function buildEchoProps() {
  // Klangdruse: fünf Kristallnadeln wachsen fächerförmig aus einem Gesteinssockel
  SP.echoDruse = echoArtPx(24, 24, (x, y) => {
    let best = null;
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k - 2) * 0.42,
        len = k == 2 ? 17 : 12 - Math.abs(k - 2),
        hh = artShard(x, y, (k - 2) * 1.2, 6, a, len, 3.4, 9);
      if (hh) best = Un(best, hh < 2 ? { h: hh + 3, c: '#e8f6ff' } : Pt(hh + 2, k % 2 ? RAMP.amethyst : RAMP.echoGlass, { t: 1 }));
    }
    const base = ell(x, y, 0, 8, 9, 4, 5);
    if (base) best = Un(best, Pt(base, RAMP.cavern, { t: 1 }));
    return best;
  });

  // Splitter: fallende Kristallnadel, Spitze unten, oben glatter Bruch
  SP.echoShard = echoArtPx(6, 10, (x, y) => {
    const half = 2.7 * (1 - (y + 5) / 10);
    if (y < -4.5 || Math.abs(x) > half) return null;
    if (Math.abs(x) < 0.4) return { h: 4, c: '#f4eaff' };
    return Pt(3 - Math.abs(x), RAMP.amethyst, { t: x < 0 ? 2 : 1 });
  });

  // Hindernisse: Höhlengestein, aus dem Amethyst-Kristalle wachsen (klein und groß)
  const crystalRock = (seed, hh, n) => (u, v) => {
    let best = null;
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (hash(seed, k) - 0.5) * 2.4,
        cx = (hash(seed + 3, k) - 0.5) * 0.6,
        cy = (hash(seed + 5, k) - 0.5) * 0.5,
        h = artShard(u, v, cx, cy, a, 0.55 + hash(seed + 7, k) * 0.35, 0.18, hh * 0.9);
      if (h) best = Un(best, h < 1.5 ? { h: h + hh * 0.5, c: '#f4eaff' } : Pt(h + hh * 0.4, RAMP.amethyst, { t: 1 }));
    }
    const r = Math.hypot(u, v) / artJag(u, v, seed, 8);
    if (r < 1) {
      // Schlund im Brocken (ab v0.5.38): Zahnkranz aus Glas, glühende Kehle; liegt unter den Kristallen
      const q = Math.hypot(u + 0.12, v - 0.18) / 0.34;
      if (q < 1 && !best) {
        const c = echoMawPx(q, Math.atan2(v - 0.18, u + 0.12), 9, 0, 0);
        return { h: (1 - r * r) * hh - (q < 0.85 ? 2 : 0), c: '#' + c.map(n => n.toString(16).padStart(2, '0')).join('') };
      }
      best = Un(best, Pt((1 - r * r) * hh, RAMP.cavern, { t: vnoise(u * 5 + seed, v * 5) > 0.6 ? 1 : 0 }));
    }
    return best;
  };
  SP.rockE = mkSpr(24, 24, crystalRock(4, 10, 3));
  SP.rockXLE = mkSpr(48, 48, (u, v) =>
    Un(crystalRock(11, 15, 5)(u * 1.1 + 0.08, v * 1.1 + 0.1), crystalRock(13, 11, 2)((u + 0.45) * 2.1, (v - 0.45) * 2.1))
  );
  // Kiste: Frachtkapsel in einer Kristallkruste, gelb-schwarze Streifen schimmern durch
  SP.crateecho = mkSpr(16, 16, (u, v) => {
    const h = artBox(u, v, 0.92, 0.92, 6);
    if (!h) return null;
    if (Math.abs(u) < 0.34 && Math.abs(v) < 0.5) {
      const stripe = Math.floor((u + v + 2) * 4) % 2;
      return Pt(h - 1, stripe ? RAMP.hazard : RAMP.metal, { t: -1 });
    }
    return Pt(h, RAMP.amethyst, { t: Math.abs(u - v) < 0.12 ? 2 : 0 });
  });
  // Schrankenglied: Kristallsäulen mit leuchtender Mittelader, kachelt nahtlos (Periode 1 in u)
  SP.gateecho = mkSpr(16, 16, (u, v) => {
    const p = (((u + 1) % 1) + 1) % 1,
      col = 0.5 - Math.abs(p - 0.5);
    if (Math.abs(v) > 0.95 - (0.5 - col) * 0.6) return null;
    if (col > 0.45 && Math.abs(v) < 0.7) return { h: 9, c: '#e8c8ff' };
    return Pt(3 + col * 14 - Math.abs(v) * 3, Math.abs(v) > 0.6 ? RAMP.amethyst : RAMP.echoGlass, { t: col > 0.4 ? 1 : 0 });
  });
  // Trümmer: violette Kristallbrocken mit Glanzpunkt
  SP.debrisE = [0, 1, 2, 3].map(f =>
    pfxChunk(f + 72, RAMP.amethyst, RAMP.echoGlass, (u, v) => (Math.hypot(u + 0.25, v + 0.25) < 0.14 ? '#f4eaff' : null))
  );

  // Sternenkarte: hohler Asteroid, durch einen Riss sieht man die leuchtenden Kristalle im Inneren
  SP.map_echo = mkSpr(32, 32, (u, v) => {
    const r = Math.hypot(u, v) / (0.82 * (0.9 + 0.1 * artJag(u, v, 5, 9)));
    if (r > 1) return null;
    const h = Math.sqrt(1 - r * r) * 10;
    const gap = Math.hypot((u - 0.12) / 0.42, (v - 0.08) / 0.3);
    if (gap < 1) {
      const c = artCell(u, v, 0.18, 9);
      if (c.e < 0.03) return { h: h - 2, c: '#2a0f3a' };
      return { h: h - 1, c: gap < 0.5 ? '#f4eaff' : c.id > 0.5 ? '#c89aff' : '#9070c8' };
    }
    if (gap < 1.2) return Pt(h, RAMP.amethyst, { t: 1 });
    return Pt(h, RAMP.cavern, { t: vnoise(u * 5, v * 5) > 0.6 ? 1 : 0 });
  });
}

/** Erzeugt alle Sprites dieser Datei (beim Laden, bevor js/assets.js die PNG-Dateien darüberlegt). */
function buildEchoSprites() {
  buildEchoEnemies();
  buildEchoWeaver();
  buildEchoBell();
  buildEchoProps();
}
buildEchoSprites();

/* ---------- Hintergründe (Mode-7-Boden und schwebende Ebene) ---------- */

/**
 * Boden der Echogrotte: dunkles Höhlengestein mit gewölbten Buckeln, dazwischen Drusen (aufgebrochene Hohlräume voller
 * Amethystspitzen, in der Mitte ein Glühen) und feine violette Klangadern. Kachelt nahtlos (periodisches Rauschen).
 */
function echoFar(u, v, x, y, W, H) {
  const c = bgCell(u, v, 40, W, H, 301),
    e = c.d2 - c.d1;
  // Schlund (ab v0.5.38, vorher Druse): ein Maul im Gestein, Kranz aus Glaszähnen, glühende Kehle. Um manche
  // Schlünde laufen Schallnarben: feine, ringförmige Risse, die der Schrei ins Gestein gesprengt hat.
  if (hash(c.id, 302) > 0.8) {
    const rr = 9 + hash(c.id, 303) * 7;
    if (c.d1 < rr) return echoMawPx(c.d1 / rr, Math.atan2(c.dy, c.dx), 11 + Math.floor(hash(c.id, 309) * 6), x, y);
    if (c.d1 < rr + 1.4) return rampPick(RGB.cavern, 0.05, x, y, 0, 1);
    if (hash(c.id, 308) > 0.35) {
      const ring = (c.d1 - rr) % 6;
      if (ring > 4.6 && ring < 5.4 && c.d1 < rr + 26 && vnoise(Math.atan2(c.dy, c.dx) * 3 + c.id, c.d1 * 0.1) > 0.35)
        return ring < 5 ? rampPick(RGB.cavern, 0.02, x, y, 0, 1) : rampPick(RGB.amethyst, 0.35, x, y, 1, 3);
    }
  }
  // Klangadern: dünne Grate im Rauschen, dunkles Violett mit seltenen hellen Stellen
  const vein = bgRidge(u, v, 80, 3, W, H, 306);
  if (vein > 0.975) return rampPick(RGB.amethyst, 0.35 + (vein - 0.975) * 12, x, y, 1, 4);
  // Gestein: Buckel (Zellwölbung) mit Licht von oben links, dazu feines Rauschen
  const cl = bgCell(u - 1.2, v - 1.2, 40, W, H, 301),
    light = bgBulge(e, 14) - bgBulge(cl.d2 - cl.d1, 14),
    n = bgFbm(u, v, 40, 3, W, H, 307);
  if (hash(Math.floor(u * 2) + 13, Math.floor(v * 2)) > 0.9975) return [...BG_LIT.sonar];
  return rampPick(RGB.cavern, 0.16 + bgBulge(e, 14) * 0.24 + light * 1.4 + (n - 0.5) * 0.25, x, y, 0, 4);
}

/**
 * Schwebende Ebene: frei treibende Kristallnadeln (schräg, mit hellem Grat und Schatten auf dem Boden) und ein feiner
 * violetter Staubschleier, sonst durchsichtig.
 */
function echoMid(u, v, x, y, W, H) {
  const c = bgCell(u, v, 80, W, H, 311);
  if (hash(c.id, 312) > 0.55) {
    const a = hash(c.id, 313) * Math.PI,
      len = 7 + hash(c.id, 314) * 9,
      wid = 1.8 + hash(c.id, 315) * 2.2,
      diamond = (dx, dy) => {
        const p = dx * Math.cos(a) + dy * Math.sin(a),
          q = -dx * Math.sin(a) + dy * Math.cos(a);
        return { k: Math.abs(p) / len + Math.abs(q) / wid, q };
      };
    const d = diamond(c.dx, c.dy);
    if (d.k < 1) {
      if (Math.abs(d.q) < 0.35) return [...BG_LIT.lilacHot, 255];
      const ramp = hash(c.id, 316) > 0.5 ? RGB.amethyst : RGB.echoGlass;
      return [...rampPick(ramp, d.q < 0 ? 0.7 : 0.35, x, y, 1, 5), 235];
    }
    // Schatten auf dem Boden: dieselbe Nadel nach rechts unten versetzt
    if (diamond(c.dx - 5, c.dy - 7).k < 1) return [0, 0, 0, 100];
  }
  const dust = bgFbm(u, v, 80, 3, W, H, 317);
  if (dust > 0.68) return [...rampPick(RGB.amethyst, (dust - 0.68) * 3, x, y, 1, 3), 45];
  return null;
}

/**
 * Vordergrund (ab v0.5.38): Die Grotte hat ein Gebiss. Vom Rand ragen gebogene Fangzähne aus Glas herein, je
 * Gruppe ein großer und zwei kleine, die Spitzen nach unten (zur Kamera) gekrümmt; sie sitzen auf einem Wulst aus
 * dunklem Zahnfleisch. Kante in Flieder, Spitze fast weiß. edge = Abstand zum Rand in Spielpixeln.
 */
function fgEcho(edge, right, u, v, x, y) {
  const gum = 3 + Math.sin(v * 0.09) * 1.2;
  if (edge < gum) return [...rampPick(edge < gum - 1.2 ? RGB.cavern : RGB.echoGum, 0.45, x, y, 0, 4), 255];
  const k = Math.floor(v / 30);
  if (hash(k, right ? 321 : 322) < 0.3) return null;
  const len0 = 12 + hash(k, right ? 323 : 324) * 14;
  for (let j = -1; j <= 1; j++) {
    const len = len0 * (j ? 0.55 : 1),
      t = (edge - gum) / len; // 0 am Zahnfleisch, 1 an der Spitze
    if (t < 0 || t > 1) continue;
    // Zahnmitte wandert zur Spitze hin nach unten (Krümmung), Breite nimmt zur Spitze ab
    const y0 = k * 30 + 15 + j * 7 + t * t * len * 0.45,
      half = (j ? 2.2 : 3.4) * (1 - t * 0.92),
      dy = v - y0;
    if (Math.abs(dy) > half) continue;
    if (t > 0.82) return [...BG_LIT.lilacHot, 255];
    if (Math.abs(dy) > half - 0.6) return [...BG_LIT.lilac.map(c => c * 0.75), 255];
    if (dy < -half * 0.2) return [...rampPick(RGB.amethyst, 0.8, x, y, 3, 5), 255];
    return [...rampPick(RGB.amethyst, 0.4 + t * 0.2, x, y, 1, 4), 255];
  }
  return null;
}

/**
 * Wand: Amethyst-Kristalle mit schrägen Facetten und heller Lichtkante (wie beim Frostschweif), dazwischen einzelne
 * dunkle Gesteinsbrocken und eisblaue Glaszellen; hier und da ein klingendes Glimmen in den Kristallen. In manchen
 * Gesteinszellen sitzt ein kleiner Schlund mit Glaszähnen (ab v0.5.38).
 */
function wallEcho(u, v, x, y) {
  const W = WALL_TW,
    H = WALL_TH,
    c = bgCell(u, v, 16, W, H, 332),
    cl = bgCell(u - 0.8, v - 0.8, 16, W, H, 332),
    e = c.d2 - c.d1,
    kind = hash(c.id, 335), // Art der Zelle: Gestein, Glas oder Amethyst
    ramp = kind < 0.18 ? RGB.cavern : kind > 0.84 ? RGB.echoGlass : RGB.amethyst;
  if (e < 0.75) return rampPick(RGB.cavern, 0.05, x, y, 0, 1);
  // Schlund in der Wand (ab v0.5.38): manche Gesteinszellen tragen ein kleines Maul mit Glaszähnen
  if (kind < 0.3 && hash(c.id, 337) > 0.45 && c.d1 < 6) return echoMawPx(c.d1 / 6, Math.atan2(c.dy, c.dx), 9, x, y);
  // Lichtkante: hier wechselt beim Schritt nach oben links die Zelle
  if (cl.id != c.id && e < 2) return rampPick(ramp, 0.85, x, y, 2, 5);
  if (kind > 0.3 && hash(c.id, 333) > 0.9 && c.d1 < 1) return c.d1 < 0.5 ? BG_LIT.lilacHot : BG_LIT.lilac;
  // Facette: Neigung je Zelle in eine zufällige Richtung, daraus der Helligkeitsverlauf
  const a = hash(c.id, 334) * TAU,
    g = (c.dx * Math.cos(a) + c.dy * Math.sin(a)) / 16;
  return rampPick(ramp, 0.2 + hash(c.id, 336) * 0.32 + g * 0.5, x, y, 0, 4);
}

BG_GEN.echo = { far: echoFar, mid: echoMid };
BG_FG_EXT.echo = fgEcho;
BG_WALL_EXT.echo = wallEcho;

/* ---------- Musik lv9 ---------- */

/* Sektor · Echogrotte (ab v0.5.40 bedrohlicher, passend zu den Blinden Schreiern): Cis-Phrygisch (das D gibt die
   Beklemmung), 96 BPM (ECHO_BEAT in js/echo.js richtet die Grotte danach aus, darum bleibt das Tempo), Loop von gut
   einer Minute. Wasser tropft und hallt durch die Höhle, Klickfolgen der blinden Jäger tasten das Dunkel ab und
   kommen als Echo zurück, aus der Tiefe knurrt und atmet ein Schlund, fern heulen Stimmen ohne Worte. Die tiefe
   Glocke auf der Eins verbindet das Stück mit dem Glockenwurm; eine hohle Melodie trägt durch alle Teile.
   Instrumente howlDrip/howlClick/howlCry/howlThroat in js/howlart.js, toll/crys weiter unten. */
SONGS.lv9 = {
  bpm: 96,
  lead: 'triangle',
  leadK: 1.5, // die Melodie soll über Tropfen und Klicken tragen
  cut: 1500,
  order: [0, 1, 2, 1, 3],
  parts: [
    {
      ch: 'C#m C#m D C#m',
      play: 'drone howlDrip howlClick howlCry wind lead',
      mel: 'C#5 - - - - - D5 - | C#5 - - - - - . . | E5 - - - D5 - - - | C#5 - - - - - . .'
    },
    {
      ch: 'C#m D C#m A F#m D C#m G#',
      play: 'kickHalf howlThroat howlClick howlDrip toll bass pad lead',
      mel:
        'G#5 - - - A5 - G#5 - | F#5 - - - D5 - - - | E5 - - - C#5 - - - | E5 - F#5 - A5 - - - |' +
        'F#5 - - - E5 - D5 - | D5 - - - - - . . | C#5 - E5 - G#5 - B5 - | G#5 - - - - - - -'
    },
    {
      ch: 'A D C#m C#m',
      play: 'choir howlCry howlDrip crys sonar lead',
      mel: 'C#6 - - - B5 - A5 - | D6 - - - - - A5 - | G#5 - - - E5 - D5 - | C#5 - - - - - . .'
    },
    {
      ch: 'C#m D C#m D',
      play: 'kickHalf howlThroat howlClick howlCry toll drone riser lead',
      mel: 'C#5 - E5 - G#5 - E5 - | D5 - F#5 - A5 - F#5 - | C#5 - E5 - G#5 - C#6 - | D6 - - - - - - -'
    }
  ]
};

// Lautstärken der beiden neuen Klangfarben
MIX.toll = 0.08;
MIX.crys = 0.035;

/**
 * Neue Instrumente der Echogrotte (über INSTR_EXT in playStep):
 * toll  tiefe Kristallglocke auf jeder Eins, Grundton plus unharmonische Obertöne, lang ausklingend
 * crys  gläsernes Schlagwerk: kurze, sehr helle Klangstäbe auf 1, 1e+, 2+, 3, 3+, 4e (schief gegen den Takt)
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, root, bass, iv, MX } = c;
  if (on('toll') && st == 0) {
    const f = mtof(bass + 24);
    tone(f, t, barLen * 1.4, 'sine', MX.toll, bellG, 0, 0.004);
    tone(f * 2.02, t, barLen * 0.7, 'sine', MX.toll * 0.45, bellG, 0, 0.003);
    tone(f * 2.76, t, barLen * 0.35, 'sine', MX.toll * 0.3, bellG, 0, 0.002);
    tone(f * 0.5, t, barLen * 0.9, 'sine', MX.toll * 0.6, bassF, 0, 0.02); // Brummton darunter
  }
  if (on('crys') && [0, 3, 6, 8, 10, 13].includes(st)) {
    const n = iv[(st + barNo) % 3] + (st > 7 ? 12 : 0);
    bell(mtof(root + 36 + n), t, dur * 2.5, MX.crys * (st % 8 == 0 ? 1.3 : 1), bellG);
    noise(t, 0.012, MX.crys * 0.6, 'highpass', 9000, drumG);
  }
});

/* ---------- Klänge ---------- */

Object.assign(SFX, {
  /** Abpraller am Kristall: kurzer, heller Glockenton mit Hall. */
  chime: (t, o, rev) => {
    bell(2349, t, 0.35, 0.1, rev);
    tone(3520, t, 0.05, 'triangle', 0.03, o);
  },
  /** Tiefer Glockenschlag (Glockenwurm, Beben): Anschlag, Grundton, unharmonische Obertöne, langer Hall. */
  toll: (t, o, rev) => {
    noise(t, 0.05, 0.25, 'lowpass', 1800, o);
    tone(98, t, 2.6, 'sine', 0.45, rev, 0, 0.004);
    tone(196 * 1.01, t, 1.6, 'sine', 0.2, rev, 0, 0.003);
    tone(98 * 2.76, t, 0.9, 'sine', 0.12, rev, 0, 0.002);
    tone(98 * 5.4, t, 0.4, 'sine', 0.05, o, 0, 0.002);
  },
  /**
   * Anstoß des Klöppels (Glockenwurm, ab v0.6.25): dumpfer Holzschlag auf Kristall, dazu ein aufsteigender
   * Zweiklang, deutlich anders als der helle Abpraller (chime).
   */
  clapper: (t, o, rev) => {
    noise(t, 0.04, 0.3, 'bandpass', 900, o);
    tone(392, t, 0.5, 'sine', 0.22, rev, 0, 0.003);
    tone(587, t + 0.06, 0.6, 'sine', 0.16, rev, 0, 0.003);
    bell(1175, t + 0.06, 0.4, 0.06, rev);
  },
  /** Sonar-Ping in der Stille: hoher, lang verhallender Ton mit leisem Echo. */
  echoPing: (t, o, rev) => {
    tone(1568, t, 0.9, 'sine', 0.16, rev, 0, 0.003);
    tone(1568 * 2.01, t, 0.25, 'sine', 0.04, o, 0, 0.002);
    tone(1568, t + 0.28, 0.6, 'sine', 0.05, rev, 0, 0.003);
  },
  /** Kristall zerspringt: Glasrauschen und eine Kaskade heller Splittertöne. */
  shatter: (t, o, rev) => {
    noise(t, 0.3, 0.45, 'highpass', 3200, o);
    noise(t, 0.6, 0.15, 'bandpass', 6000, rev);
    [3136, 4186, 3729, 4699, 5274].forEach((f, j) => bell(f, t + j * 0.035, 0.25, 0.06, rev));
  }
});
// Fünf Töne des Klangtunnels, weich mit Glockenoberton. Ab v0.6.32 D-Dur-Pentatonik (D, E, Fis, A, H), weil der Tunnel
// jetzt im Takt der Bonus-Musik (D-Dur, js/audio.js) läuft und seine Melodie dazu passen soll; vorher Cis-Moll.
['D5', 'E5', 'F#5', 'A5', 'B5'].forEach((n, j) => {
  SFX['echoTone' + j] = (t, o, rev) => {
    bell(mtof(noteNum(n)), t, 0.8, 0.14, rev);
    tone(mtof(noteNum(n)) * 2, t, 0.2, 'triangle', 0.03, o);
  };
});
// Pegel gemessen wie in js/audio.js (lautestes 50-ms-Stück, Ziel etwa -14,5 dB)
/** Akkord des Klangtunnels (D-Dur: D, Fis, A, dazu die Oktave): zu zweit im Wechsel getroffen, allein am Ende einer Phrase. */
SFX.echoChord = (t, o, rev) => {
  ['D5', 'F#5', 'A5', 'D6'].forEach((n, j) => bell(mtof(noteNum(n)), t + j * 0.018, 1.1, 0.09, rev));
  tone(mtof(noteNum('D4')), t, 0.5, 'triangle', 0.05, o);
};
Object.assign(SFX_TRIM, {
  chime: 6, // häufig (jeder Abpraller), darum etwas leiser als die übrigen (~-16 dB)
  clapper: 0,
  toll: -7.5, // tiefer Boss-Glockenschlag, darf etwas lauter bleiben (~-12 dB)
  echoPing: 2.5,
  shatter: 4,
  echoTone0: 5,
  echoTone1: 5,
  echoTone2: 5,
  echoTone3: 5,
  echoTone4: 5,
  echoChord: 3
});
SFX_GAP.chime = 0.08;
