/* Biostorm · Grafik der Vorläufergruft (Thema 'relic', ab v0.4.42): Sprites, Boden, schwebende Ebene,
   Vordergrund, Wandtextur und Sternenkarten-Symbol. Nur Grafik, keine Spiellogik (die steht in js/relic.js).

   Stimmung: uralte Gruft einer verschwundenen Rasse unter einem toten Mond. Schwarzer, glasiger Obsidian
   (Rampe obsid), türkise Runen (Rampe rune, Leuchtfarbe RELIC_GLOW), der Fluch der Wächter färbt sie rot
   (RELIC_CURSE). Alle Sprites entstehen wie in js/sectorart.js mit mkSpr in doppelter Pixeldichte und lassen
   sich als PNG austauschen (assets/manifest.js); Boden, Wand und Vordergrund hängen sich über BG_GEN,
   BG_WALL_EXT und BG_FG_EXT (js/backgrounds.js) ein.

   Geladen nach js/sectorart.js (in index.html und tools/export.html), damit der Export die Sprites findet. */

/* ---------- Farben ---------- */

/** Obsidian (fast schwarz mit kaltem Glanz) und Runenlicht (Türkis bis Weiß). */
RAMP.obsid = ['#030405', '#090d11', '#121a20', '#1e2b33', '#33505a', '#6a96a0'];
RAMP.rune = ['#021412', '#06302a', '#0d5a4c', '#18a58a', '#2af0c8', '#c8fff0'];
/** Grabbinden (ab v0.5.35): vergilbtes Leinen von fast schwarz (Falten) bis knochenhell (Licht auf der Wicklung). */
RAMP.relicLinen = ['#120e0a', '#2c2218', '#4d3f2e', '#76644b', '#a08b6a', '#cdbb95'];
RGB.obsid = RAMP.obsid.map(rgbOf);
RGB.rune = RAMP.rune.map(rgbOf);
RGB.relicLinen = RAMP.relicLinen.map(rgbOf);
/** Leuchtfarben: Runen, heller Kern, Fluch (rot) und das kalte Mondlicht. */
const RELIC_GLOW = '#2af0c8',
  RELIC_HOT = '#c8fff0',
  RELIC_CURSE = '#ff4a6a',
  RELIC_MOON = '#bfe8ff';
BG_LIT.rune = rgbOf(RELIC_GLOW);
BG_LIT.runeHot = rgbOf(RELIC_HOT);

/* ---------- Bausteine ---------- */

/**
 * Runenzeichen im Einheitsquadrat (u, v von -1 bis 1): eines von acht Zeichen aus Strichen und Bögen.
 * Liefert true, wenn (u, v) auf einem Strich liegt (Strichbreite w).
 */
function relicGlyph(u, v, id, w = 0.16) {
  const seg = (x0, y0, x1, y1) => sprSegT(u, v, x0, y0, x1, y1)[0] < w;
  const arc = (cx, cy, r) => Math.abs(Math.hypot(u - cx, v - cy) - r) < w * 0.8;
  switch (id % 8) {
    case 0: // Auge: Kreis mit Strich darunter
      return arc(0, -0.2, 0.42) || seg(0, 0.3, 0, 0.9);
    case 1: // Tor: zwei Pfeiler mit Sturz
      return seg(-0.6, -0.7, 0.6, -0.7) || seg(-0.45, -0.7, -0.45, 0.85) || seg(0.45, -0.7, 0.45, 0.85);
    case 2: // Mond: Sichel
      return arc(0, 0, 0.6) && u < 0.2;
    case 3: // Pfeil nach unten
      return seg(0, -0.85, 0, 0.8) || seg(-0.5, 0.25, 0, 0.8) || seg(0.5, 0.25, 0, 0.8);
    case 4: // Gabel
      return seg(0, 0.85, 0, -0.1) || seg(0, -0.1, -0.55, -0.8) || seg(0, -0.1, 0.55, -0.8);
    case 5: // Raute
      return seg(0, -0.85, 0.6, 0) || seg(0.6, 0, 0, 0.85) || seg(0, 0.85, -0.6, 0) || seg(-0.6, 0, 0, -0.85);
    case 6: // Stufen
      return seg(-0.7, 0.7, -0.2, 0.7) || seg(-0.2, 0.7, -0.2, 0) || seg(-0.2, 0, 0.3, 0) || seg(0.3, 0, 0.3, -0.7);
    default: // Sanduhr (Zeitrune)
      return seg(-0.55, -0.8, 0.55, -0.8) || seg(-0.55, 0.8, 0.55, 0.8) || seg(-0.55, -0.8, 0.55, 0.8) || seg(0.55, -0.8, -0.55, 0.8);
  }
}

/** Kegeltextur für die Blickkegel der Wächter (weiß, wird eingefärbt): Spitze links, nach rechts heller Rand. */
const RELIC_CONE = gxCanvas(
  128,
  64,
  g => {
    const gr = g.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0.75)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.32)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 32);
    g.lineTo(128, 0);
    g.lineTo(128, 64);
    g.closePath();
    g.fill();
  },
  true
);

/* ---------- Gegner ---------- */

/** Runendrohne, Obelisk, Wächtermaske, Grabkäfer und Wächterstatue. */
function buildRelicEnemySprites() {
  // Runendrohne: flaches Dreieck aus Obsidian, Spitze nach unten, ein Runenauge in der Mitte
  SP.en_rdrone = mkSpr(16, 16, (u, v) => {
    const tri = 1 - Math.abs(u) / (0.95 - (v + 1) * 0.42);
    if (v < -0.85 || v > 0.9 || tri <= 0) return null;
    if (Math.hypot(u, v + 0.15) < 0.2) return { h: 5, c: Math.hypot(u, v + 0.15) < 0.09 ? RELIC_HOT : RELIC_GLOW };
    if (Math.abs(u) < 0.05 && v > 0.1) return { h: 3, c: '#18a58a' };
    return Pt(2 + tri * 5, RAMP.obsid, { t: v < -0.5 ? 1 : 0 });
  });
  // Obelisk: schlanke, spitze Säule mit einer Runenspalte, unten breiter Fuß
  SP.en_obelisk = mkSpr(16, 34, (u, v) => {
    const half = v < -0.7 ? (v + 1) * 1.6 * 0.45 : 0.45 + (v > 0.75 ? 0.35 : 0) - (v + 0.7) * 0.05;
    if (Math.abs(u) > half || v > 0.98) return null;
    if (Math.abs(u) < 0.12 && v > -0.6 && v < 0.6 && relicGlyph(u / 0.12, ((v + 0.6) % 0.3) / 0.15 - 1, Math.floor((v + 0.6) / 0.3), 0.4))
      return { h: 6, c: RELIC_GLOW };
    return Pt(6 - Math.abs(u) * 6, RAMP.obsid, { t: u < 0 ? 1 : -1 });
  });
  // Wächtermaske: ovales Gesicht mit Stirnrune, Augenschlitze zu (dunkel) oder offen (glühend)
  const mask = open => (u, v) => {
    const h = ell(u, v, 0, 0, 0.82, 0.95, 8);
    if (!h) return null;
    for (const s of [-1, 1]) {
      const eye = Math.hypot((u - s * 0.36) / 0.24, (v + 0.05) / (open ? 0.16 : 0.05));
      if (eye < 1) return open ? { h, c: eye < 0.5 ? '#fff0f0' : RELIC_CURSE } : Pt(h - 3, RAMP.obsid);
    }
    if (relicGlyph(u / 0.22, (v + 0.6) / 0.22, 0, 0.3) && Math.abs(u) < 0.22 && v < -0.38) return { h, c: open ? RELIC_CURSE : RELIC_GLOW };
    if (Math.abs(u) < 0.06 && v > 0.15 && v < 0.55) return Pt(h + 1, RAMP.obsid, { t: 1 }); // Nasengrat
    if (v > 0.62 && Math.abs(u) < 0.3) return Pt(h - 1, RAMP.obsid, { t: -1 }); // Mund
    return Pt(h, RAMP.obsid, { t: 0.5 });
  };
  SP.en_mask = mkSpr(24, 26, mask(0));
  SP.en_maskOpen = mkSpr(24, 26, mask(1));
  // Grabkäfer: eingerollt eine gerippte Kugel, aufgeklappt ein Käfer mit Beinen und leuchtender Naht
  SP.en_tomb = mkSpr(20, 20, (u, v) => {
    const h = ell(u, v, 0, 0, 0.92, 0.92, 8);
    if (!h) return null;
    const ring = Math.abs(Math.sin(Math.atan2(v, u) * 4)) < 0.15;
    return Pt(h, ring ? RAMP.rune : RAMP.obsid, { t: ring ? -2 : 0 });
  });
  SP.en_tombOpen = mkSpr(24, 22, (u, v) => {
    let best = null;
    for (const s of [-1, 1])
      for (const k of [-0.4, 0.1, 0.55]) {
        const leg = sprLimb(
          u,
          v,
          [
            [s * 0.3, k],
            [s * 0.75, k - 0.1],
            [s * 0.95, k + 0.25]
          ],
          0.06,
          3,
          0.5
        );
        if (leg) best = Un(best, Pt(leg.h, RAMP.obsid, { t: 1 }));
      }
    const body = ell(u, v, 0, 0.05, 0.5, 0.75, 8);
    if (body) best = Un(best, Math.abs(u) < 0.05 ? { h: body, c: RELIC_GLOW } : Pt(body, RAMP.obsid));
    const head = ell(u, v, 0, 0.78, 0.26, 0.2, 5);
    if (head) best = Un(best, Pt(head, RAMP.obsid, { t: 1 }));
    return best;
  });
  // Wächterstatue: Monolith mit Kopf, die Augenhöhle dunkel (das Auge zeichnet js/relic.js je nach Blick)
  SP.en_statue = mkSpr(26, 34, (u, v) => {
    const head = ell(u, v, 0, -0.55, 0.5, 0.36, 8);
    if (head) {
      if (Math.hypot(u / 0.28, (v + 0.55) / 0.14) < 1) return { h: head - 3, c: '#020304' };
      return Pt(head, RAMP.obsid, { t: 1 });
    }
    if (v > -0.25 && Math.abs(u) < 0.75 - (v + 0.25) * 0.12) {
      // Rumpf mit Runenbändern (Schulter, Brust) und Sockel
      if (Math.abs(v - 0.1) < 0.05 || (Math.abs(v - 0.45) < 0.04 && Math.abs(u) < 0.5)) return { h: 6, c: '#18a58a' };
      if (v > 0.8) return Pt(8, RAMP.obsid, { t: -1 });
      return Pt(7 - Math.abs(u) * 3, RAMP.obsid);
    }
    return null;
  });
}

/* ---------- Mini-Boss Skarabäuswächter ---------- */

/**
 * Großer Käfer mit sechs Beinen, zwei Hörnern nach vorn (unten) und einer Runenscheibe zwischen den Hörnern.
 * rear = aufgebäumt: Die weiche Unterseite mit glühenden Segmenten liegt offen, die Beine greifen in die Luft.
 * Die Scheibe selbst und ihr Licht zeichnet js/relic.js darüber (dreht sich, lädt den Strahl).
 */
/**
 * Ekliger Totenschädel für den Rücken des Skarabäuswächters (ab v0.5.35). u, v im Bild des Leibs, h = Höhe der
 * Deckflügel an der Stelle. Langschädel nach oben (hinten), Gesicht nach unten (vorn). Liefert ein Pixel oder null.
 */
function relicScarabSkull(u, v, h) {
  const cran = ell(u, v, 0, -0.26, 0.26, 0.34, 3), // lang gezogener Hinterkopf
    face = ell(u, v, 0, 0.06, 0.2, 0.2, 3),
    jaw = Math.abs(u) < 0.13 - (v - 0.18) * 0.3 && v > 0.16 && v < 0.33;
  if (!cran && !face && !jaw) {
    // schwarzer Schleim, der unter dem Kiefer heraussickert (zwei Fäden)
    for (const s of [-1, 1]) if (Math.abs(u - s * 0.06) < 0.025 && v > 0.3 && v < 0.42 + (s > 0 ? 0.06 : 0)) return { h: h + 0.5, c: '#0b0d07' };
    return null;
  }
  const hh = h + Math.max(cran, face, jaw ? 1.5 : 0);
  // Augenhöhlen: tief und schwarz, darin ein glimmender Punkt; Schleimspur darunter
  for (const s of [-1, 1]) {
    const d = Math.hypot((u - s * 0.095) / 0.075, (v - 0.02) / 0.065);
    if (d < 0.35) return { h: hh, c: RELIC_HOT };
    if (d < 1) return { h: hh - 3, c: d < 0.6 ? '#0d5a4c' : '#020304' };
    if (Math.abs(u - s * 0.1) < 0.02 && v > 0.07 && v < 0.16 + (s > 0 ? 0.04 : 0)) return { h: hh - 0.5, c: '#141a0c' };
  }
  // Nasenloch (umgedrehtes Herz) und Zahnreihe
  if (Math.abs(u) < 0.04 - (v - 0.1) * 0.2 && v > 0.09 && v < 0.15) return { h: hh - 2, c: '#020304' };
  if (jaw && v > 0.19 && v < 0.27) return (((u + 1) * 26) % 1) < 0.28 ? { h: hh - 1.5, c: '#050403' } : Pt(hh, RAMP.bone, { t: 0.5 });
  // Fetzen einer alten Grabbinde quer über den Hinterkopf
  const band = v + u * 0.5 + 0.34;
  if (Math.abs(band) < 0.05 && vnoise(u * 12, v * 12) < 0.7) return Pt(hh + 0.4, RAMP.relicLinen, { t: Math.abs(band) > 0.035 ? -1.5 : 0 });
  // Sprünge im Knochen (einer mit Runenlicht) und Fäulnisflecken
  const cr = artVein(u * 2 + 5, v * 2, 3, 0.03, 31);
  if (cr > 0.8) return { h: hh - 0.5, c: '#18a58a' };
  if (cr > 0.5) return Pt(hh - 0.5, RAMP.bone, { t: -2.5 });
  const rot = vnoise(u * 7 + 3, v * 7 + 1);
  if (rot > 0.62) return { h: hh - 0.3, c: rot > 0.72 ? '#161a0a' : rot > 0.67 ? '#2e3414' : '#4a4a22' }; // Fäulnis, nass und grünlich
  if (rot > 0.55) return Pt(hh, RAMP.bone, { t: -2 });
  return Pt(hh, RAMP.bone, { t: u < 0 ? 0.3 : -0.3 });
}

function buildScarabSprites() {
  const body = rear => (u, v) => {
    if (rear) {
      // Unterseite: Bauchschilde quer, dazwischen Runenglut
      const h = ell(u, v, 0, -0.05, 0.5, 0.62, 10);
      if (!h) return null;
      const band = ((((v + 1) / 0.16) % 1) + 1) % 1;
      if (band < 0.22) return { h, c: band < 0.1 ? RELIC_HOT : RELIC_GLOW };
      return Pt(h, RAMP.rune, { t: -1.5 });
    }
    // Deckflügel: zwei Schalen mit Mittelnaht, Runenstriche darauf
    const h = ell(u, v, 0, -0.12, 0.52, 0.62, 11);
    if (h) {
      // Totenschädel auf dem Rücken (ab v0.5.35): der lang gezogene Schädel eines Vorläufers ist in die Naht der
      // Deckflügel gewachsen, Knochen fleckig vor Fäulnis, mit Fetzen alter Grabbinden; in den tiefen Augenhöhlen
      // glimmt das Runenlicht, aus den Höhlen und dem Kiefer sickert schwarzer Schleim
      const skull = relicScarabSkull(u, v, h);
      if (skull) return skull;
      if (Math.abs(u) < 0.03) return { h, c: '#0d5a4c' };
      const ru = (Math.abs(u) - 0.25) / 0.12,
        rv = ((v + 0.5) % 0.34) / 0.17 - 1;
      if (Math.abs(u) > 0.13 && Math.abs(u) < 0.37 && v < 0.3 && relicGlyph(ru, rv, Math.floor((v + 0.5) / 0.34) + (u < 0 ? 3 : 0), 0.3))
        return { h, c: '#18a58a' };
      // Sprünge im Panzer, aus den tiefsten dringt Runenlicht (wie beim Obsidiankoloss, ab v0.5.35)
      const cr = artVein(u * 1.5 + 3, v * 1.5, 3, 0.03, 23);
      if (cr > 0.75) return { h: h - 0.5, c: '#18a58a' };
      if (cr > 0.45) return Pt(h - 0.5, RAMP.obsid, { t: -2 });
      return Pt(h, RAMP.obsid, { t: u < 0 ? 0.8 : 0 });
    }
    // Halsschild und Kopf (unten)
    const neck = ell(u, v, 0, 0.5, 0.34, 0.16, 8);
    if (neck) return Pt(neck, RAMP.obsid, { t: 1 });
    const head = ell(u, v, 0, 0.66, 0.2, 0.14, 7);
    if (head) return Pt(head, RAMP.obsid, { t: -0.5 });
    return null;
  };
  // Anbauten: Beine (drei je Seite, aufgebäumt nach außen gespreizt), Hörner mit leuchtenden Spitzen, Dornen
  const extra = rear => (u, v) => {
    let best = null;
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const y0 = -0.35 + i * 0.28,
          knee = rear ? [s * 0.72, y0 - 0.25] : [s * 0.7, y0 - 0.05],
          foot = rear ? [s * 0.98, y0 - 0.45 + i * 0.1] : [s * 0.92, y0 + 0.25];
        const leg = sprLimb(u, v, [[s * 0.35, y0], knee, foot], 0.07, 5, 0.35);
        // Beine mit Grabbinden umwickelt (Oberschenkel), die Krallen glimmen
        if (leg)
          best = Un(
            best,
            leg.t > 0.92
              ? { h: leg.h + 1, c: '#18a58a' }
              : leg.t < 0.42 && (leg.t * 14) % 1 < 0.6
                ? Pt(leg.h + 0.3, RAMP.relicLinen, { t: 0.5 })
                : Pt(leg.h, RAMP.obsid, { t: leg.t > 0.5 ? 1 : 0 })
          );
        // Dorn am Kniegelenk
        const sp = sprSpike(u, v, knee[0], knee[1], knee[0] + s * 0.12, knee[1] - 0.12, 0.05, 4);
        if (sp) best = Un(best, Pt(sp, RAMP.obsid, { t: 1 }));
      }
    if (!rear)
      for (const s of [-1, 1]) {
        // Hörner: vom Kopf schräg nach vorn, Spitzen nach innen gebogen
        const horn = sprLimb(
          u,
          v,
          [
            [s * 0.12, 0.62],
            [s * 0.36, 0.8],
            [s * 0.26, 0.98]
          ],
          0.08,
          7,
          0.15
        );
        if (horn) best = Un(best, horn.t > 0.85 ? { h: horn.h + 2, c: RELIC_HOT } : Pt(horn.h + 1, RAMP.obsid, { t: 1 }));
      }
    // Kieferzangen neben den Hörnern (ab v0.5.35): gebogen, nach innen gekrümmt, Spitzen glimmen
    if (!rear)
      for (const s of [-1, 1]) {
        const mand = sprLimb(
          u,
          v,
          [
            [s * 0.2, 0.66],
            [s * 0.48, 0.74],
            [s * 0.42, 0.92]
          ],
          0.06,
          5,
          0.2
        );
        if (mand) best = Un(best, mand.t > 0.8 ? { h: mand.h + 1, c: RELIC_GLOW } : Pt(mand.h, RAMP.obsid, { t: 1 }));
      }
    // Rückendornen am oberen Rand: eine Splitterkrone wie beim Koloss (ab v0.5.35 fünf statt drei, länger)
    for (const s of [-2, -1, 0, 1, 2]) {
      const sp = sprSpike(u, v, s * 0.17, -0.6, s * 0.28, -0.99 + Math.abs(s) * 0.06, 0.07, 6);
      if (sp) best = Un(best, sp < 1.6 ? { h: sp + 1, c: RELIC_GLOW } : Pt(sp, RAMP.obsid, { t: 1 }));
    }
    return best;
  };
  SP.en_scarab = mkSpr(92, 92, sprGrow(body(0), { kx: 1, ky: 1, hk: 1 }, extra(0)));
  SP.en_scarabRear = mkSpr(92, 92, sprGrow(body(1), { kx: 1, ky: 1, hk: 1 }, extra(1)));
  // Runenscheibe: Ring mit Zeichen, das Licht in der Mitte kommt aus js/relic.js
  SP.scarabDisc = mkSpr(22, 22, (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.95) return null;
    if (r > 0.62) {
      const a = (Math.atan2(v, u) / TAU + 1) * 8;
      return a % 1 < 0.35 ? { h: 5, c: RELIC_GLOW } : Pt(6, RAMP.obsid, { t: 1 });
    }
    return r < 0.35 ? { h: 4, c: RELIC_HOT } : Pt(4, RAMP.rune, { t: -1 });
  });
  buildScarabMirrorSprites();
}

/**
 * Teile des neuen Skarabäus-Kampfs (ab v0.6.12, Logik in js/scarab.js):
 * - scarabWing: linke Flügeldecke für den Sonnenflug (Phase 3), die rechte zeichnet js/scarab.js gespiegelt.
 *   Gewölbte Obsidianschale mit Runenadern und glühender Vorderkante.
 * - scarabMirror / scarabMirrorLit: Obsidianspiegel auf einem Sockel, dunkel bzw. geladen (die Spiegelfläche glüht,
 *   damit man den geladenen Spiegel auch bei Grafik "Klassisch" ohne Lichter erkennt).
 * - scarabPlate / scarabPlateLit: Druckrune am Boden, die den Spiegel lädt (Ring mit Zeichen, geladen hell).
 */
function buildScarabMirrorSprites() {
  // Flügeldecke: lang gezogene Schale, oben am Gelenk schmal, außen eine leuchtende Kante
  SP.scarabWing = mkSpr(40, 64, (u, v) => {
    const h = ell(u, v, 0.05, 0.05, 0.8, 0.92, 9);
    if (!h) return null;
    // Kante am Außenrand glüht (wie die Hornspitzen)
    if (h < 2.2 && u < -0.2) return { h: h + 0.5, c: v > 0.4 ? RELIC_HOT : RELIC_GLOW };
    // Runenadern quer über die Schale
    const vein = artVein(u * 2 + 1, v * 2, 3, 0.04, 41);
    if (vein > 0.78) return { h: h - 0.3, c: '#18a58a' };
    // Längsrippen
    if (((u + 1) * 5) % 1 < 0.12) return Pt(h - 0.4, RAMP.obsid, { t: -1.5 });
    return Pt(h, RAMP.obsid, { t: u < 0 ? 0.6 : -0.2 });
  });
  // Obsidianspiegel: hohe, geschliffene Platte auf einem Sockel; geladen glüht die Fläche türkis-weiß
  const mirror = lit => (u, v) => {
    // Sockel unten
    if (v > 0.72) return Math.abs(u) < 0.95 ? Pt(4, RAMP.obsid, { t: v > 0.86 ? -1 : 0.5 }) : null;
    // Platte: oben spitz zulaufend (wie ein Obelisk), Rahmen und Fläche
    const half = 0.78 - Math.max(0, -0.55 - v) * 1.4;
    if (Math.abs(u) > half || v < -0.98) return null;
    const rim = half - Math.abs(u) < 0.2 || v < -0.9;
    if (rim) {
      // Rahmen mit Runenkerben
      if (((v + 1) * 6) % 1 < 0.2) return { h: 6, c: lit ? RELIC_HOT : '#18a58a' };
      return Pt(6, RAMP.obsid, { t: u < 0 ? 1 : -0.5 });
    }
    // Spiegelfläche: ein schräger Glanzstreifen, geladen in Runenlicht
    const shine = Math.abs(u * 0.9 + v * 0.6 + 0.15) < 0.1;
    if (lit) return { h: 4, c: shine ? '#ffffff' : v > 0.3 ? RELIC_GLOW : RELIC_HOT };
    return shine ? Pt(4, RAMP.obsid, { t: 1.5 }) : Pt(4, RAMP.obsid, { t: -2 });
  };
  SP.scarabMirror = mkSpr(26, 44, mirror(0));
  SP.scarabMirrorLit = mkSpr(26, 44, mirror(1));
  // Druckrune: flacher Ring mit acht Zeichen, in der Mitte eine Raute
  const plate = lit => (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.96) return null;
    if (r > 0.74) {
      const a = (Math.atan2(v, u) / TAU + 1) * 8;
      if (a % 1 < 0.3) return { h: 2, c: lit ? RELIC_HOT : '#18a58a' };
      return Pt(2, RAMP.obsid, { t: 0.5 });
    }
    if (Math.abs(u) + Math.abs(v) < 0.34) return { h: 2, c: lit ? '#ffffff' : '#0d5a4c' };
    return lit ? { h: 1, c: r < 0.55 ? RELIC_GLOW : '#18a58a' } : Pt(1, RAMP.obsid, { t: 1.5 });
  };
  SP.scarabPlate = mkSpr(40, 24, plate(0));
  SP.scarabPlateLit = mkSpr(40, 24, plate(1));
}

/* ---------- Boss Obsidiankoloss ---------- */

/**
 * Ein riesiger Torso aus Obsidian mit gesenktem Kopf. Vier Fassungen für die Runensteine (Schultern und
 * Hüften, die Steine selbst zeichnet js/relic.js mit ihrem Leuchten), das Gesicht ist eine geschlossene
 * Maske (obsFace offen = glühender Kern). Dazu zwei schwebende Fäuste (obsHand).
 * Lage der Fassungen (Spielpixel ab Mitte): Schultern ±48/-15, Hüften ±26/+17, Gesicht 0/-23.
 * Ab v0.5.9 bedrohlicher (Bild größer, Lage aller Teile gleich): Krone aus Obsidiansplittern hinter dem Kopf,
 * eingravierte Runen auf Schultern und Rumpf, Risse, aus denen Runenlicht dringt, und ein Behang aus
 * Splittern unter dem Rumpf. Schwebende Splitter, Runenkreis und Ketten zeichnet js/relic.js (bewegt).
 */
function buildObsidSprites() {
  const W = 160,
    H = 146,
    // Spielpixel ab Bildmitte in u/v umrechnen
    pu = px => px / (W / 2),
    pv = py => py / (H / 2);
  SP.obsBody = mkSpr(W, H, (u, v) => {
    let best = null;
    // Fassungen der vier Runensteine (Ring), werden vor dem Rest geprüft
    for (const [sx, sy] of [
      [-48, -15],
      [-26, 17],
      [26, 17],
      [48, -15]
    ]) {
      const d = Math.hypot((u - pu(sx)) * (W / 2), (v - pv(sy)) * (H / 2));
      if (d < 8) return d < 6 ? { h: 4, c: '#020304' } : Pt(9, RAMP.obsid, { t: 2 });
    }
    // Gesicht: geschlossene Maske, Stirnband aus Runen
    const fd = Math.hypot(((u - 0) * (W / 2)) / 13, ((v - pv(-23)) * (H / 2)) / 15);
    if (fd < 1) {
      if (fd > 0.85) return Pt(9, RAMP.obsid, { t: 2 });
      const fy = (v - pv(-23)) * (H / 2);
      if (Math.abs(fy + 2) < 1.2 && Math.abs(u * (W / 2)) > 3) return { h: 8, c: '#06302a' }; // Augenschlitz
      return Pt(10 - fd * 3, RAMP.obsid, { t: 0.5 });
    }
    // Splitterkrone hinter dem Kopf: sieben gezackte Obsidiandornen, die Spitzen glühen im Runenlicht
    for (let j = -3; j <= 3; j++) {
      const a = -Math.PI / 2 + j * 0.36,
        len = 46 - Math.abs(j) * 3 + (j % 2 ? -6 : 0),
        sp = sprSpike(u, v, pu(Math.cos(a) * 12), pv(-26 + Math.sin(a) * 12), pu(Math.cos(a) * len), pv(-26 + Math.sin(a) * len), pu(6.5), 14);
      if (sp) best = Un(best, sp < 1.6 ? { h: sp + 1, c: RELIC_GLOW } : Pt(sp + 1, RAMP.obsid, { t: j < 0 ? 1 : 0 }));
    }
    // Kopf (Helm mit Kamm) über dem Gesicht
    const head = ell(u, v, 0, pv(-26), pu(19), pv(22), 12);
    if (head) best = Un(best, Math.abs(u) < pu(1.5) && v < pv(-36) ? { h: head + 1, c: '#18a58a' } : Pt(head, RAMP.obsid, { t: 1 }));
    // Schulterpanzer, weit ausladend
    for (const s of [-1, 1]) {
      const sh = ell(u, v, s * pu(48), pv(-14), pu(24), pv(17), 11);
      if (sh) best = Un(best, Pt(sh, RAMP.obsid, { t: s < 0 ? 1 : 0 }));
      // Hörner der Schulter
      const sp = sprSpike(u, v, s * pu(56), pv(-26), s * pu(72), pv(-52), pu(5), 7);
      if (sp) best = Un(best, sp < 2 ? { h: sp + 2, c: RELIC_GLOW } : Pt(sp + 2, RAMP.obsid, { t: 1 }));
    }
    // Rumpf: nach unten schmaler, gerippt, eine Runenlinie in der Mitte
    const torso = ell(u, v, 0, pv(10), pu(38) - Math.max(0, v) * pu(10), pv(42), 10);
    if (torso) {
      const rib = Math.abs(Math.sin((v * H) / 7)) < 0.18 && Math.abs(u) > pu(6);
      best = Un(
        best,
        Math.abs(u) < pu(1.2) && v > pv(0) ? { h: torso, c: '#0d5a4c' } : Pt(torso - (rib ? 1.5 : 0), RAMP.obsid, { t: rib ? -1 : 0 })
      );
    }
    // Schärpe aus Grabbinden quer über die Brust (ab v0.5.35, wie die Gebundenen): von der linken Schulter zur
    // rechten Hüfte, am Rand zerfranst
    if (torso) {
      const sd = (v - pv(-2) - (u + pu(30)) * 0.62 * (pv(1) / pu(1))) * (H / 2);
      if (Math.abs(sd) < 4.5 && Math.abs(u) < pu(30) && vnoise(u * 9, v * 9) < 0.78)
        best = Pt(torso + 1, RAMP.relicLinen, { t: Math.abs(sd) > 3.4 ? -1.5 : ((u * W) / 3) % 2 < 1 ? 0.5 : 0 });
    }
    // Behang aus Splittern unter dem Rumpf: hängende Obsidianzacken, die Spitzen glimmen
    for (const [cx, len] of [[-22, 12], [-14, 17], [-6, 13], [6, 15], [14, 18], [22, 11]]) {
      const sp = sprSpike(u, v, pu(cx), pv(40), pu(cx * 1.1), pv(46 + len), pu(3.5), 7);
      if (sp) best = Un(best, sp < 1.4 ? { h: sp + 1, c: '#18a58a' } : Pt(sp + 1, RAMP.obsid, { t: cx < 0 ? 1 : 0 }));
    }
    // Eingravierte Runen auf den Schultern und dem Rumpf (glimmen schwach, das Pulsieren kommt aus js/relic.js)
    if (best && !best.c)
      for (const [gx, gy, gs, id] of [[-62, -6, 6, 0], [62, -6, 6, 2], [-15, 30, 6, 5], [15, 30, 6, 6], [0, 46, 5, 3]]) {
        const gu = (u - pu(gx)) / pu(gs),
          gv = (v - pv(gy)) / pv(gs);
        if (Math.abs(gu) < 1 && Math.abs(gv) < 1 && relicGlyph(gu, gv, id, 0.2)) return { h: best.h - 1, c: '#18a58a' };
      }
    // Risse über allem (uraltes Gestein); die tiefsten lassen Runenlicht durch
    if (best && !best.c) {
      const crack = artVein(u * 1.4, v * 1.4, 3, 0.03, 9);
      if (crack > 0.75) best = { h: best.h - 1, c: '#0d5a4c' };
      else if (crack > 0.5) best = Pt(best.h - 1, RAMP.obsid, { t: -2 });
    }
    return best;
  });
  // Offenes Gesicht: Die Maske ist geteilt, dahinter glüht der Kern
  SP.obsFace = mkSpr(30, 34, (u, v) => {
    const r = Math.hypot(u, v * 0.9);
    if (r > 0.95) return null;
    if (r < 0.32) return { h: 8, c: '#ffffff' };
    if (r < 0.58) return { h: 7, c: RELIC_HOT };
    if (Math.abs(u) > 0.55) return Pt(7, RAMP.obsid, { t: 1 }); // die aufgeklappten Maskenhälften
    return { h: 6, c: RELIC_GLOW };
  });
  // Faust: kantiger Block mit Fingerknöcheln unten und einer Rune auf dem Handrücken
  SP.obsHand = mkSpr(40, 38, (u, v) => {
    if (Math.abs(u) > 0.88 || v < -0.9 || v > 0.92) return null;
    const knuckle = v > 0.5 ? ell(((u + 1) % 0.44) / 0.22 - 1, (v - 0.7) / 0.25, 0, 0, 1, 1, 3) : 0;
    if (v > 0.5 && !knuckle) return null;
    if (Math.abs(u) < 0.3 && Math.abs(v + 0.15) < 0.3 && relicGlyph(u / 0.3, (v + 0.15) / 0.3, 1, 0.25)) return { h: 9, c: RELIC_GLOW };
    // Handgelenk mit Grabbinden umwickelt wie die Gebundenen (ab v0.5.35)
    if (v < -0.45 || (v > 0.28 && v < 0.5)) {
      const f = ((((v + u * 0.35) * 5) % 1) + 1) % 1;
      if (f < 0.62) return Pt(8.3 - Math.abs(u) * 2, RAMP.relicLinen, { t: f < 0.1 || f > 0.52 ? -1.5 : u < 0 ? 0.5 : 0 });
    }
    return Pt(8 + knuckle - Math.abs(u) * 2, RAMP.obsid, { t: u < 0 ? 1 : 0 });
  });
  // Runenstein: geschliffener Kristall, Grundfarbe dunkel; das Aufleuchten kommt aus js/relic.js
  SP.obsStone = mkSpr(14, 14, (u, v) => {
    const h = 1 - Math.abs(u) - Math.abs(v) * 0.8;
    if (h <= 0) return null;
    return relicGlyph(u / 0.55, v / 0.55, 4, 0.3) ? { h: 5, c: '#18a58a' } : Pt(2 + h * 6, RAMP.rune, { t: -2 });
  });
}

/* ---------- Hindernisse, Rundtor, Druckrunen ---------- */

/** Felsen, Grabkapseln (Urnen), Schranken-Glieder, Rundtor-Hälften, Druckrunen, Trümmer. */
function buildRelicObstacleSprites() {
  // Obsidianbrocken: scharfkantig, mit Glanzflächen. Ab v0.5.35 wie die Splitter des Kolosses: Sprünge, aus
  // denen Runenlicht dringt, oben ein paar abstehende Splitterspitzen; im großen Brocken ist ein Gebundener
  // eingeschlossen, der als dunkler Umriss mit glimmenden Augen durch das Glas schimmert
  const shard = (seed, big) => (u, v) => {
    let best = null;
    for (let j = 0; j < (big ? 3 : 2); j++) {
      const x0 = (hash(seed, j + 40) - 0.5) * 0.9,
        sp = sprSpike(u, v, x0, -0.4, x0 * 1.3 + (hash(seed, j + 50) - 0.5) * 0.3, -0.98, 0.16, 9);
      if (sp) best = Un(best, sp < 1.5 ? { h: sp + 3, c: '#18a58a' } : Pt(sp + 3, RAMP.obsid, { t: 1 }));
    }
    const r = Math.hypot(u, v) / artJag(u, v, seed, 6);
    if (r > 0.95) return best;
    const h = (1 - r) * 10 + 2,
      a = Math.floor(((Math.atan2(v, u) / TAU + 1) * 6) % 6),
      t = [1, 0.5, 0, -0.5, -1, 0][a];
    if (big) {
      // eingeschlossener Toter (quer im Glas)
      const m = relicMummy(v * 24 + 1, -u * 24, 26);
      if (m == 3) return Un(best, { h, c: RELIC_GLOW });
      if (m) return Un(best, Pt(h, m == 2 ? RAMP.obsid : RAMP.relicLinen, { t: m == 2 ? -2 : -1.5 }));
    }
    const cr = artVein(u * 1.6 + seed, v * 1.6, 4, 0.022, seed);
    if (cr > 0.7) return Un(best, { h: h - 0.5, c: '#18a58a' });
    if (cr > 0.45) return Un(best, Pt(h - 0.5, RAMP.obsid, { t: -2 }));
    return Un(best, Pt(h, RAMP.obsid, { t }));
  };
  SP.rockR = mkSpr(24, 24, shard(31));
  SP.rockXLR = mkSpr(48, 48, shard(37, 1));
  // Grabkapsel: Kanopenkrug mit Totenkopf-Deckel (zwei glimmende Augen), Runengürtel und einer Grabbinde
  SP.craterelic = mkSpr(16, 18, (u, v) => {
    const lid = ell(u, v, 0, -0.62, 0.42, 0.3, 6);
    if (lid) {
      if (Math.abs(v + 0.6) < 0.06 && Math.abs(Math.abs(u) - 0.17) < 0.1) return { h: lid, c: RELIC_GLOW };
      return Pt(lid, RAMP.relicLinen, { t: v < -0.7 ? 1 : 0 });
    }
    const h = ell(u, v, 0, 0.1, 0.75, 0.82, 7);
    if (!h) return null;
    if (Math.abs(v - 0.05) < 0.12) return { h, c: RELIC_GLOW };
    if (Math.abs(v - 0.4 - u * 0.4) < 0.09) return Pt(h + 0.3, RAMP.relicLinen, { t: Math.abs(v - 0.4 - u * 0.4) > 0.06 ? -1.5 : 0 });
    return Pt(h, RAMP.obsid);
  });
  // Schranken-Glied (Levelbau): Obsidianplatte mit Runenfuge
  SP.gaterelic = mkSpr(16, 16, (u, v) => {
    if (Math.abs(v) > 0.88) return null;
    if (Math.abs(v) < 0.08) return { h: 4, c: '#18a58a' };
    return Pt(secBox(u, v, 0.97, 0.86, 6), RAMP.obsid, { t: v < 0 ? 1 : 0 });
  });
  // Rundtor: zwei Hälften einer runden Steintür (je 26 x 52), werden zum Öffnen auseinandergeschoben
  const half = side => (u, v) => {
    // u von -1 (innen) bis 1 (außen) bei der rechten Hälfte, gespiegelt bei der linken
    const uu = side ? u : -u,
      x = (uu + 1) / 2, // 0 an der Naht, 1 außen
      r = Math.hypot(x, v);
    if (r > 0.98) return null;
    if (x < 0.06) return { h: 6, c: '#0d5a4c' }; // Naht
    if (Math.abs(r - 0.72) < 0.05) return { h: 7, c: '#18a58a' }; // Runenring
    if (r < 0.6 && relicGlyph((x - 0.3) / 0.22, v / 0.22, side ? 5 : 1, 0.3)) return { h: 7, c: RELIC_GLOW };
    return Pt(9 - r * 4, RAMP.obsid, { t: side ? 0 : 1 });
  };
  SP.sealL = mkSpr(26, 52, half(0));
  SP.sealR = mkSpr(26, 52, half(1));
  // Druckrune: Steinplatte im Boden mit Zeichen (Zeitrune: Sanduhr)
  const plate = id => (u, v) => {
    const r = Math.max(Math.abs(u), Math.abs(v));
    if (r > 0.95) return null;
    if (r > 0.8) return Pt(3, RAMP.obsid, { t: 1 });
    if (relicGlyph(u / 0.62, v / 0.62, id, 0.22)) return { h: 2, c: '#18a58a' };
    return Pt(2, RAMP.obsid, { t: -1 });
  };
  SP.runePlate = mkSpr(24, 24, plate(5));
  SP.runeTime = mkSpr(24, 24, plate(7));
  // Trümmer: Obsidiansplitter mit Runenfunken
  SP.debrisR = [0, 1, 2, 3].map(f => pfxChunk(f + 71, RAMP.obsid, null, (u, v) => (f % 2 && Math.hypot(u, v) < 0.14 ? RELIC_GLOW : null)));
  // Grabschacht (Bonus): Runenmünze und Stachelstern
  SP.runeCoin = mkSpr(14, 14, (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.95) return null;
    if (r > 0.75) return Pt(4, RAMP.hazard, { t: 1 });
    return relicGlyph(u / 0.6, v / 0.6, 2, 0.28) ? { h: 4, c: RELIC_HOT } : Pt(3, RAMP.hazard);
  });
  SP.shaftSpike = mkSpr(32, 32, (u, v) => {
    let best = null;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU,
        sp = sprSpike(u, v, 0, 0, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.3, 9);
      if (sp) best = Un(best, sp < 2 ? { h: sp + 1, c: RELIC_CURSE } : Pt(sp, RAMP.obsid, { t: 1 }));
    }
    const core = ell(u, v, 0, 0, 0.3, 0.3, 8);
    if (core) best = Un(best, { h: core + 1, c: Math.hypot(u, v) < 0.14 ? '#fff0f0' : RELIC_CURSE });
    return best;
  });
}

/* ---------- Sternenkarte ---------- */

/** Symbol der Vorläufergruft: toter, grauer Mond mit einem türkisen Runenring und einem Monolithen. */
function buildRelicMapSprite() {
  SP.map_relic = mkSpr(32, 32, (u, v) => {
    // Monolith vor dem Mond (schwarz mit Leuchtstrich)
    if (Math.abs(u - 0.18) < 0.09 && v > -0.15 && v < 0.62)
      return Math.abs(u - 0.18) < 0.025 ? { h: 9, c: RELIC_GLOW } : Pt(9, RAMP.obsid, { t: 1 });
    const h = ell(u, v, 0, 0, 0.78, 0.78, 10);
    if (h) {
      if (Math.abs(Math.hypot(u, v) - 0.5) < 0.05) return { h, c: '#18a58a' }; // Runenring im Staub
      const crater = vnoise(u * 5 + 13, v * 5 + 2);
      return Pt(h - (crater > 0.7 ? 2 : 0), crater > 0.55 ? RAMP.obsid : RAMP.frost, { t: crater > 0.7 ? -1 : -1.5 });
    }
    return null;
  });
}

/* ---------- Hintergründe (über BG_GEN, BG_WALL_EXT, BG_FG_EXT in js/backgrounds.js) ---------- */

/**
 * Gewickelter Toter von oben (ab v0.5.35), Mitte bei (0, 0) in Spielpixeln, Kopf oben bei -L * 0.42, Länge L:
 * Kopf, Schultern, nach unten schmaler werdender Leib, die Wicklung als schräge Streifen. Liefert 0 (außerhalb),
 * 1 (Binde hell), 2 (Bindenkante dunkel), 3 (glimmender Augenschlitz). Für Grabnischen im Boden und in der Wand.
 */
function relicMummy(px, py, L) {
  const hy = -L * 0.38, // Mitte des Kopfs
    hr = L * 0.13;
  if (Math.hypot(px / (hr * 0.85), (py - hy) / hr) < 1) {
    if (Math.abs(py - hy + hr * 0.1) < 0.7 && Math.abs(Math.abs(px) - hr * 0.38) < hr * 0.26) return 3;
    return ((py - hy + 9) % 2.2) < 0.7 ? 2 : 1;
  }
  const t = (py - hy - hr) / (L * 0.82); // 0 an den Schultern, 1 an den Füßen
  if (t < 0 || t > 1) return 0;
  const half = L * (0.17 - t * 0.1) + (t < 0.12 ? L * 0.03 : 0);
  if (Math.abs(px) > half) return 0;
  // Arme vor der Brust gekreuzt, sonst schräge Wicklung
  if (t > 0.18 && t < 0.42 && Math.abs(py - hy - hr - L * 0.24 - Math.abs(px) * 0.6) < 0.8) return 2;
  return (((py + px * 0.45 + 40) % 2.6) + 2.6) % 2.6 < 0.8 ? 2 : 1;
}

/**
 * Boden der Gruft: große Obsidianplatten (40 × 40 Spielpixel, nahtlos über 480 × 640) mit gebrochenen Kanten,
 * Licht von oben links, dazwischen Fugen, in denen Runenkanäle leise türkis glimmen. Manche Platten tragen ein
 * eingraviertes Zeichen. Ab v0.5.35 bedrohlicher (Stil des Obsidiankolosses): lange Lichtrisse ziehen quer über
 * die Platten, manche Platten sind offene Gräber, in denen ein Gebundener liegt (helle Binden, glimmende Augen),
 * im Mondstaub liegen Langschädel der Vorläufer. Staubfelder (Mondstaub, kalt grau) halten das Bild hell genug.
 */
function relicFar(u, v, x, y, W, H) {
  const S = 40,
    cx = Math.floor(u / S),
    cy = Math.floor(v / S),
    lu = u - cx * S,
    lv = v - cy * S,
    gw = W / S,
    gh = H / S,
    id = (((cx % gw) + gw) % gw) + (((cy % gh) + gh) % gh) * gw,
    dust = bgFbm(u, v, 160, 3, W, H, 301),
    edge = Math.min(lu, lv, S - lu, S - lv);
  // Lichtriss: schmale, verzweigte Spalte quer über die Platten, aus der Tiefe dringt Runenlicht
  // (nur in einem Teil der Fläche, damit nicht der ganze Boden zerrissen wirkt)
  if (bgFbm(u, v, 200, 2, W, H, 313) > 0.56) {
    // Sprungnetz wie in Glas: Kanten eines Zellrauschens, leicht verwackelt, damit sie gezackt wirken
    const c = bgCell(u + (pn(u / 5, v / 5, W / 5, H / 5) - 0.5) * 4, v, 52, W, H, 309),
      e = c.d2 - c.d1;
    if (e < 0.55) return rampPick(RGB.rune, 0.9, x, y, 3, 5);
    if (e < 1.4) return rampPick(RGB.rune, 0.1, x, y, 0, 2);
  }
  // Fuge mit Runenkanal (nur entlang mancher Kanten leuchtend)
  if (edge < 1.6) {
    const lit = bgRidge(u, v, 80, 2, W, H, 302) > 0.8;
    return lit && edge < 0.8
      ? rampPick(RGB.rune, 0.45 + (pn(u / 6, v / 6, W / 6, H / 6) - 0.5) * 0.4, x, y, 1, 4)
      : rampPick(RGB.obsid, 0, x, y, 0, 0);
  }
  // Fase: oben/links hell (Licht), unten/rechts dunkel
  if (edge < 3.2) return rampPick(RGB.obsid, lu < 3.2 || lv < 3.2 ? 0.6 : 0.12, x, y, 0, 4);
  // Offenes Grab: dunkle Grube mit hellem Rand, darin ein Gebundener
  if (hash(id, 310) > 0.965) {
    const pu = lu - S / 2,
      pv = lv - S / 2;
    if (Math.abs(pu) < 10 && Math.abs(pv) < 16) {
      if (Math.abs(pu) > 8.8 || Math.abs(pv) > 14.8) return rampPick(RGB.obsid, pu < -8.8 || pv < -14.8 ? 0.15 : 0.7, x, y, 0, 5);
      const m = relicMummy(pu, pv + 1, 26);
      if (m == 3) return BG_LIT.rune;
      if (m) return rampPick(RGB.relicLinen, m == 2 ? 0.25 : 0.62 - pv * 0.008, x, y, 1, 5);
      return rampPick(RGB.obsid, 0, x, y, 0, 1);
    }
  }
  // Eingraviertes Zeichen in der Plattenmitte
  if (hash(id, 303) > 0.7 && relicGlyph((lu - S / 2) / 10, (lv - S / 2) / 10, Math.floor(hash(id, 304) * 8), 0.14))
    return rampPick(RGB.rune, hash(id, 305) > 0.5 ? 0.4 : 0.18, x, y, 0, 3);
  // Langschädel der Vorläufer im Staub
  if (dust > 0.55) {
    const c = bgCell(u, v, 56, W, H, 308);
    if (hash(c.id, 311) > 0.72) {
      const [p, q] = rot(c.dx, c.dy, hash(c.id, 312) * TAU),
        sk = (p / 3.2) ** 2 + ((q + 1.5) / 5.5) ** 2; // nach hinten lang gezogener Hinterkopf
      if (sk < 1) {
        if (Math.hypot(Math.abs(p) - 1.3, q - 2) < 0.95) return rampPick(RGB.obsid, 0, x, y, 0, 0); // Augenhöhlen
        return rampPick(RGB.relicLinen, 0.85 - sk * 0.3 - (p > 0 ? 0.15 : 0), x, y, 2, 5);
      }
      if (Math.abs(p) < 1.6 && q > 3 && q < 4.6) return rampPick(RGB.relicLinen, 0.4, x, y, 1, 4); // Kiefer
    }
  }
  // Glasiger Glanz: schräge Streifen, je Platte anders geneigt
  const gl = Math.sin((lu * 0.7 + lv) * 0.25 + hash(id, 306) * 6) * 0.5 + 0.5,
    val = 0.18 + hash(id, 307) * 0.12 + gl * 0.12 - (lv / S) * 0.06;
  return rampPick(dust > 0.6 ? RGB.frost : RGB.obsid, dust > 0.6 ? 0.06 + (dust - 0.6) * 0.6 : val, x, y, 0, dust > 0.6 ? 2 : 4);
}

/**
 * Schwebende Ebene: zerbrochene Monolithen und Säulenstümpfe, die über dem Boden treiben (mit Schatten),
 * dazu feiner Mondstaub. Manche Bruchstücke tragen eine leuchtende Rune. Ab v0.5.35 sind ein Teil davon
 * Obsidiansplitter wie aus der Krone des Kolosses: spitz, mit glimmender Spitze.
 */
function relicMid(u, v, x, y, W, H) {
  const piece = (uu, vv) => {
    const c = bgCell(uu, vv, 64, W, H, 311);
    if (hash(c.id, 312) < 0.7) return null;
    const a = (hash(c.id, 313) - 0.5) * 1.2,
      [p, q] = rot(c.dx, c.dy, a),
      w = 3 + hash(c.id, 314) * 3,
      h = 8 + hash(c.id, 315) * 10,
      spike = hash(c.id, 319) > 0.5; // Splitter statt Säulenstumpf
    if (Math.abs(q) > h) return null;
    if (spike) {
      if (Math.abs(p) > w * Math.min(1, (q + h) / (h * 1.2))) return null; // läuft nach oben spitz zu
    } else if (Math.abs(p) > w || q < -h + 3 * hash(Math.floor(p * 2) + c.id, 316)) return null; // Bruchkante oben gezackt
    return { p, q, w, h, id: c.id, spike };
  };
  const k = piece(u, v);
  if (k) {
    if (k.spike && k.q < -k.h * 0.75) return [...BG_LIT.rune, 255]; // glimmende Spitze
    if (Math.abs(k.p) < 0.7 && hash(k.id, 317) > 0.5 && Math.abs(k.q) < k.h * 0.6) return [...BG_LIT.rune, 255];
    return [...rampPick(RGB.obsid, k.p < -k.w * 0.4 ? 0.65 : 0.22 - k.q * 0.01, x, y, 0, 5), 255];
  }
  if (piece(u - 5, v - 7)) return [0, 0, 0, 110];
  const st = bgFbm(u + v * 0.15, v, 80, 3, W, H, 318);
  if (st > 0.66) return [...rampPick(RGB.frost, (st - 0.66) * 1.5, x, y, 0, 2), Math.round(40 + (st - 0.66) * 220)];
  if (hash(Math.floor(u), Math.floor(v) + 3100) > 0.9985) return [...BG_LIT.rune, 200];
  return null;
}

/**
 * Wand der Gruft: Quadermauerwerk aus Obsidian (Steine 16 × 12, versetzt), Fugen dunkel, Kanten zum Licht hell,
 * in manchen Steinen eine eingelegte Rune, die glimmt.
 */
function wallRelic(u, v, x, y) {
  const row = Math.floor(v / 12),
    off = row % 2 ? 8 : 0,
    col = Math.floor((u + off) / 16),
    lu = u + off - col * 16,
    lv = v - row * 12,
    id = col * 31 + row * 7;
  if (lu < 0.7 || lv < 0.7) return rampPick(RGB.obsid, 0, x, y, 0, 0);
  if (lu < 1.6 || lv < 1.6) return rampPick(RGB.obsid, 0.6, x, y, 2, 5);
  if (lu > 15 || lv > 11) return rampPick(RGB.obsid, 0.05, x, y, 0, 2);
  // Grabnische (ab v0.5.35): ein Stein fehlt, darin liegt quer ein Gebundener mit glimmenden Augen
  if (hash(id, 324) > 0.86) {
    const m = relicMummy(lv - 6, 8 - lu, 15); // quer liegend, Kopf rechts
    if (m == 3) return BG_LIT.rune;
    if (m) return rampPick(RGB.relicLinen, m == 2 ? 0.2 : 0.55, x, y, 1, 5);
    return rampPick(RGB.obsid, 0, x, y, 0, 1);
  }
  if (hash(id, 321) > 0.85 && relicGlyph((lu - 8) / 4.5, (lv - 6) / 4.5, id, 0.18))
    return hash(id, 322) > 0.4 ? BG_LIT.rune : rampPick(RGB.rune, 0.4, x, y, 1, 3);
  return rampPick(RGB.obsid, 0.18 + hash(id, 323) * 0.18 + (pn(u / 4, v / 4, 16, 24) - 0.5) * 0.12 - lv * 0.008, x, y, 0, 4);
}

/**
 * Vordergrund der Gruft: Pfeiler am Rand (wie im Mockup), dunkel mit einer gestrichelten Runenlinie, die
 * zur Feldmitte hin leuchtet; zwischen den Pfeilern ragen nur kurze Mauerkanten herein. Ab v0.5.35 wachsen aus
 * den Pfeilern Obsidiansplitter zur Feldmitte (glimmende Spitzen), dazwischen hängen zerfetzte Grabbinden.
 */
function fgRelic(edge, right, u, v, x, y) {
  const k = Math.floor(v / 160),
    yy = v - k * 160,
    on = hash(k, right ? 331 : 332) > 0.35,
    len = on && yy > 30 && yy < 130 ? 16 : 4 + (hash(Math.floor(v / 12), right ? 333 : 334) > 0.6 ? 3 : 0);
  if (edge > len) {
    // Splitterzähne an der Innenkante der Pfeiler: Dreiecke, die schräg nach unten zur Mitte zeigen
    if (on && yy > 40 && yy < 124) {
      const ty = (yy - 40) % 28,
        tl = 9 * (1 - ty / 14);
      if (ty < 14 && edge - len < tl) return edge - len > tl - 2 ? [...BG_LIT.rune, 255] : [...rampPick(RGB.obsid, ty < 3 ? 0.65 : 0.18, x, y, 0, 5), 255];
    }
    // Grabbinden: hängen an den kurzen Mauerkanten, wellen sich leicht
    const r = Math.floor(v / 40),
      rv = v - r * 40;
    if (!on || yy < 24 || yy > 136)
      if (hash(r, right ? 335 : 336) > 0.55 && Math.abs(edge - len - 3 - Math.sin(rv * 0.25 + r) * 1.5) < 1 && rv < 10 + hash(r, 337) * 26)
        return [...rampPick(RGB.relicLinen, 0.6, x, y, 2, 5), 255];
    return null;
  }
  // Runenlinie: gestrichelt an der Innenkante des Pfeilers
  if (len > 10 && edge > len - 2.5 && edge < len - 1 && yy % 12 < 7) return [...BG_LIT.rune, 255];
  if (edge > len - 0.6) return [...rampPick(RGB.obsid, 0.7, x, y, 3, 5), 255];
  return [...rampPick(RGB.obsid, 0.1 + (edge / len) * 0.15, x, y, 0, 3), 255];
}

BG_GEN.relic = { far: relicFar, mid: relicMid };
BG_WALL_EXT.relic = wallRelic;
BG_FG_EXT.relic = fgRelic;

/** Erzeugt alle Sprites dieser Datei (beim Laden, bevor js/assets.js die PNG-Dateien darüberlegt). */
function buildRelicSprites() {
  buildRelicEnemySprites();
  buildScarabSprites();
  buildObsidSprites();
  buildRelicObstacleSprites();
  buildRelicMapSprite();
}
buildRelicSprites();
