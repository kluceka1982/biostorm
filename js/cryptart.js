/* Biostorm · Die Gebundenen der Vorläufergruft (ab v0.5.35)
   In der Vorläufergruft (relic) sind die normalen Gegner die Toten der verschwundenen Rasse, die der Fluch der
   Wächter wieder aufstehen lässt: Leiber aus rissigem Obsidian, umwickelt mit uralten, vergilbten Grabbinden, die
   an den Enden zerfasert flattern. Aus den Rissen dringt das türkise Runenlicht (wie beim Obsidiankoloss), die
   Augen sind schmale glimmende Schlitze, manche tragen eine kleine Splitterkrone. Die Binden sind bewusst hell
   (Leinen, Knochen), damit die Gegner auf dem dunklen Obsidianboden gut lesbar bleiben.
   Nur Optik: Bildgrößen, Trefferradien und Werte bleiben wie bei der alten Variante, darum passen die
   Trefferzonen weiter zum Bild. Warnfarben (rote Fluchaugen der offenen Wächtermaske) bleiben hell.

   Aufbau:
   1. Rampen, Farben und Form-Helfer (Grabbinde, Obsidian mit Lichtrissen, Augenschlitze, Splitter)
   2. Sprites der Variante "U" (Untote): dartU, splitU, miniU und die Gruft-Gegner en_rdroneU, en_obeliskU,
      en_maskU/en_maskOpenU, en_tombU/en_tombOpenU, en_statueU, dazu die Trümmer debrisU
   3. Bewegte Zusätze (cryptFx): flatternde Bindenenden, aufsteigende Seelenfunken, glimmende Augen
   4. Abschuss: Zerfall zu Staub (pfxCryptDust): Obsidiansplitter, Bindenfetzen, Grabstaub, eine Seele steigt auf

   Haken: nestSpr() (js/nestart.js) wählt in der Gruft die Variante U; drawEnemy (js/render.js) und die
   Zeichnung der Gruft-Gegner (js/relic.js) rufen danach cryptFx(); killE (js/game.js) wählt das Material 'dust'
   für pfxExplosion (js/particles.js). Alle anderen Sektoren behalten ihre Gegner.
   Geladen nach js/relicart.js (braucht RAMP.obsid, RAMP.rune, RELIC_GLOW, relicGlyph) und damit nach
   js/sprites.js und js/sectorart.js (mkSpr, Pt, Un, ell, rot, vnoise, hash, sprSpike, sprLimb, artVein).
   Globale Namen beginnen mit crypt/CRYPT_ (relic/RELIC_ gehört dem Sektor selbst).
   Zeichenfunktionen ändern keinen Spielzustand. */

/* ---------- 1. Rampen, Farben und Form-Helfer ---------- */

// Die Rampe der Grabbinden (RAMP.relicLinen) steht in js/relicart.js, weil auch Boden und Hindernisse sie nutzen.

/** Feste Farben der Gebundenen. */
const CRYPT_COL = {
  eye: RELIC_GLOW, // glimmende Augenschlitze
  eyeHot: RELIC_HOT, // heller Kern der Augen und Lichtrisse
  crack: '#18a58a', // Runenlicht in den Rissen (gedämpft)
  hole: '#020304', // leere Augenhöhlen, Nischen
  soul: '#9ffff0', // aufsteigende Seelenfunken
  dust: '#7d8a8c', // Grabstaub beim Zerfall
  linen: '#cdbb95' // lose Bindenfetzen
};

/** Ist gerade die Vorläufergruft aktiv? */
const cryptOn = () => typeof PAL != 'undefined' && PAL.th == 'relic';

/**
 * Grabbinde: schräge Wicklung aus Leinenstreifen. a = Neigung der Streifen, k = Streifen je Einheit,
 * s verschiebt das Muster je Gegnerart. Liefert 0 (keine Binde, darunter liegt Obsidian), 1 (Fläche der Binde)
 * oder 2 (Kante der Binde, dunkler). Zerfressene Stellen (Rauschen) lassen den Obsidian durchscheinen.
 */
function cryptBand(u, v, s, a = 0.55, k = 3) {
  const p = u * Math.cos(a) + v * Math.sin(a),
    f = (((p * k + s * 0.37) % 1) + 1) % 1; // Lage im Streifen 0..1
  if (f > 0.6) return 0; // Lücke zwischen zwei Wicklungen
  if (vnoise(u * 6 + s * 3, v * 6 - s) > 0.74) return 0; // zerfressen, Obsidian sichtbar
  return f < 0.09 || f > 0.5 ? 2 : 1;
}

/** Pixel einer Binde mit Höhe h: Fläche hell, Kante dunkel (b = Ergebnis von cryptBand). */
const cryptLinen = (h, b, t = 0) => Pt(h + 0.3, RAMP.relicLinen, { t: b == 2 ? t - 1.6 : t });

/**
 * Obsidian mit Lichtrissen an (u, v), Höhe h: die tiefsten Risse lassen Runenlicht durch (wie beim
 * Obsidiankoloss), flachere Risse sind nur dunkle Linien. s = Muster je Gegnerart, t = Grundton.
 */
function cryptStone(u, v, h, s, t = 0) {
  if (h <= 0) return null;
  const cr = artVein(u * 1.3 + s, v * 1.3 - s * 0.7, 3, 0.035, 11 + s);
  if (cr > 0.78) return { h: h - 0.5, c: CRYPT_COL.crack };
  if (cr > 0.5) return Pt(h - 0.6, RAMP.obsid, { t: -2 });
  return Pt(h, RAMP.obsid, { t });
}

/** Gewickelter Leib: wo eine Binde liegt Leinen, sonst rissiger Obsidian (Parameter wie oben). */
function cryptBody(u, v, h, s, t = 0, a = 0.55, k = 3) {
  if (h <= 0) return null;
  const b = cryptBand(u, v, s, a, k);
  return b ? cryptLinen(h, b, t) : cryptStone(u, v, h, s, t);
}

/**
 * Zwei Augenschlitze um (cx, cy) im Abstand ±dx, Halbachsen rw × rh. Liefert ein Pixel (glimmend, innen heller)
 * oder null. c = Augenfarbe (Fluch: rot), h = Höhe.
 */
function cryptEyes(u, v, cx, cy, dx, rw, rh, h, c = CRYPT_COL.eye) {
  for (const s of [-1, 1]) {
    const d = Math.hypot((u - cx - s * dx) / rw, (v - cy) / rh);
    if (d < 1) return { h, c: d < 0.45 ? CRYPT_COL.eyeHot : c };
  }
  return null;
}

/* ---------- 2. Sprites der Variante U ---------- */

/** Erzeugt die Sprites der Gebundenen. Gleiche Bildgrößen wie die alte Variante B bzw. die alten Gruft-Sprites. */
function buildCryptSprites() {
  // Seelendorn (statt Pfeil, 16 Drehungen wie dartB): ein Obsidiansplitter, hinten umwickelt, vorn eine
  // glimmende Spitze; zwei zerfaserte Bindenenden ziehen hinterher
  SP.dartU = Array.from({ length: 16 }, (_, k) =>
    mkSpr(12, 12, (u0, v0) => {
      const [u, v] = rot(u0, v0, (k / 16) * TAU);
      if (Math.hypot(u - 0.72, v) < 0.14) return { h: 6, c: Math.hypot(u - 0.72, v) < 0.07 ? '#ffffff' : CRYPT_COL.eyeHot }; // glimmende Spitze
      // Splitter vorn: blanker Obsidian mit Grat und einem Lichtriss
      const shard = sprSpike(u, v, 0.05, 0, 0.98, 0, 0.34, 5.5);
      if (shard) return Math.abs(v) < 0.04 && u > 0.25 ? { h: shard, c: CRYPT_COL.crack } : Pt(shard, RAMP.obsid, { t: v < 0 ? 1.5 : -0.5 });
      // gewickelter Schaft hinten (Querstreifen der Binde, dazwischen dunkler Spalt)
      const body = ell(u, v, -0.25, 0, 0.42, 0.24, 4);
      if (body) return ((((u + 1) * 6) % 1) + 1) % 1 < 0.7 ? Pt(body + 0.4, RAMP.relicLinen, { t: 0.5 }) : Pt(body, RAMP.obsid, { t: -1 });
      // Bindenenden: zwei gewellte Streifen nach hinten, am Ende ausgefranst
      for (const s of [-1, 1]) {
        const w = v - s * 0.12 - Math.sin(u * 7 + s + k) * 0.08;
        if (u < -0.55 && u > -1 + hash(k, s + 3) * 0.12 && Math.abs(w) < 0.075 * (1 + (u + 0.55) * 0.5))
          return Pt(1.5, RAMP.relicLinen, { t: 0.5 });
      }
      return null;
    })
  );

  // Grabbündel (statt Teiler): ein runder Sarkophagdeckel, kreuzweise verschnürt; an den Stellen, aus denen beim
  // Abschuss die kleinen Gebundenen (miniU) brechen, liegen sechs Runensiegel; in der Mitte eine Totenmaske
  SP.splitU = mkSpr(22, 22, (u, v) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.4,
        d = Math.hypot(u - Math.cos(a) * 0.55, v - Math.sin(a) * 0.55);
      if (d < 0.13) return { h: 9, c: d < 0.06 ? CRYPT_COL.eyeHot : CRYPT_COL.eye }; // Siegel
      if (d < 0.17) return Pt(9, RAMP.obsid, { t: 2 }); // Fassung des Siegels
    }
    const h = ell(u, v, 0, 0, 0.92, 0.92, 10);
    if (!h) return null;
    // Totenmaske in der Mitte: Oval mit zwei Augenschlitzen
    const mask = ell(u, v, 0, 0.02, 0.26, 0.32, 2);
    if (mask) return cryptEyes(u, v, 0, -0.04, 0.11, 0.08, 0.035, h + 2) || Pt(h + mask, RAMP.obsid, { t: 1 });
    // Kreuzweise Verschnürung (zwei breite Binden) über dem rissigen Deckel
    if (Math.abs(u + v * 0.3) < 0.1 || Math.abs(v - u * 0.3) < 0.1) return cryptLinen(h, Math.abs(u + v * 0.3) < 0.03 || Math.abs(v - u * 0.3) < 0.03 ? 2 : 1);
    if (Math.abs(Math.hypot(u, v) - 0.82) < 0.05) return Pt(h, RAMP.obsid, { t: 1.5 }); // Deckelrand
    return cryptBody(u, v, h, 3, 0, -0.4, 2.2);
  });

  // Kleiner Gebundener (statt Mini): ein umwickelter Kopf mit einem glimmenden Augenschlitz
  SP.miniU = mkSpr(8, 8, (u, v) => {
    const h = ell(u, v, 0, 0, 0.9, 0.9, 4);
    if (!h) return null;
    if (Math.abs(u) < 0.5 && Math.abs(v + 0.05) < 0.14) return { h: h + 0.5, c: Math.abs(u) < 0.2 ? CRYPT_COL.eyeHot : CRYPT_COL.eye };
    return cryptLinen(h, (((v + 1) * 2.2) % 1) < 0.25 ? 2 : 1);
  });

  // Runendrohne: gleiches Dreieck, aber aus rissigem Obsidian, quer umwickelt; zwei kleine Splitterhörner oben,
  // das Runenauge in der Mitte, unten hängt ein zerfaserter Bindenrest
  SP.en_rdroneU = mkSpr(16, 16, (u, v) => {
    let best = null;
    for (const s of [-1, 1]) {
      const sp = sprSpike(u, v, s * 0.6, -0.7, s * 0.82, -1, 0.12, 3);
      if (sp) best = Un(best, sp < 1 ? { h: sp + 1, c: CRYPT_COL.crack } : Pt(sp + 1, RAMP.obsid, { t: 1 }));
    }
    const tri = 1 - Math.abs(u) / (0.95 - (v + 1) * 0.42);
    if (v < -0.85 || v > 0.9 || tri <= 0) {
      // Bindenrest unter der Spitze
      if (v > 0.75 && Math.abs(u - Math.sin(v * 9) * 0.08) < 0.06) return Pt(1.5, RAMP.relicLinen);
      return best;
    }
    const h = 2 + tri * 5;
    if (Math.hypot(u, v + 0.15) < 0.2) return { h: 5, c: Math.hypot(u, v + 0.15) < 0.09 ? RELIC_HOT : RELIC_GLOW };
    if (Math.hypot(u, v + 0.15) < 0.27) return Pt(h + 0.5, RAMP.obsid, { t: 2 }); // Augenrand
    if (Math.abs(v - 0.28) < 0.11 || Math.abs(v + 0.55) < 0.08) return cryptLinen(h, Math.abs(v - 0.28) > 0.07 && Math.abs(v + 0.55) > 0.04 ? 2 : 1);
    return Un(best, cryptStone(u, v, h, 1, v < -0.5 ? 1 : 0));
  });

  // Obelisk: gleiche Säule, statt der Runenspalte eine Grabnische, in der ein Gebundener aufrecht steht (Kopf mit
  // glimmenden Augen, gewickelter Leib); Spitze mit Runenlicht, Risse im Stein
  SP.en_obeliskU = mkSpr(16, 34, (u, v) => {
    const half = v < -0.7 ? (v + 1) * 1.6 * 0.45 : 0.45 + (v > 0.75 ? 0.35 : 0) - (v + 0.7) * 0.05;
    if (Math.abs(u) > half || v > 0.98) return null;
    if (v < -0.86) return { h: 7, c: v < -0.93 ? RELIC_HOT : RELIC_GLOW }; // glimmende Spitze
    // Grabnische mit dem stehenden Toten
    if (Math.abs(u) < 0.3 && v > -0.6 && v < 0.66) {
      const head = ell(u, v, 0, -0.44, 0.2, 0.1, 3);
      if (head) return cryptEyes(u, v, 0, -0.44, 0.09, 0.07, 0.03, 4) || cryptLinen(2 + head, (((v + 1) * 18) % 1) < 0.3 ? 2 : 1);
      const bodyW = 0.22 - Math.max(0, v - 0.1) * 0.12;
      if (v > -0.33 && v < 0.6 && Math.abs(u) < bodyW) {
        // Arme vor der Brust gekreuzt
        if (Math.abs(v + 0.05 - Math.abs(u) * 0.5) < 0.04) return cryptLinen(4, 2);
        return cryptLinen(3 + (bodyW - Math.abs(u)) * 6, (((v + 1) * 14 + u * 4) % 1) < 0.25 ? 2 : 1);
      }
      if (Math.abs(u) > 0.24) return Pt(5, RAMP.obsid, { t: 2 }); // Rand der Nische
      return { h: 1, c: CRYPT_COL.hole };
    }
    return cryptStone(u, v, 6 - Math.abs(u) * 6, 2, u < 0 ? 1 : -1);
  });

  // Wächtermaske: gleiches Oval, rissig, Stirnrune bleibt; das Kinn ist mit Binden umwickelt, aus den Augen laufen
  // Lichtspuren nach unten (zu: matt türkis; offen: rot, die Warnfarbe bleibt hell)
  const mask = open => (u, v) => {
    const h = ell(u, v, 0, 0, 0.82, 0.95, 8);
    if (!h) return null;
    for (const s of [-1, 1]) {
      const eu = u - s * 0.36,
        eye = Math.hypot(eu / 0.24, (v + 0.05) / (open ? 0.16 : 0.05));
      if (eye < 1) return open ? { h, c: eye < 0.5 ? '#fff0f0' : RELIC_CURSE } : { h: h - 2, c: eye < 0.5 ? CRYPT_COL.crack : CRYPT_COL.hole };
      // Lichtspur unter dem Auge (Tränenspur)
      if (Math.abs(eu + Math.sin(v * 8) * 0.02) < 0.035 && v > 0.05 && v < 0.5) return { h: h - 0.5, c: open ? '#a0203a' : '#0d5a4c' };
    }
    if (relicGlyph(u / 0.22, (v + 0.6) / 0.22, 0, 0.3) && Math.abs(u) < 0.22 && v < -0.38) return { h, c: open ? RELIC_CURSE : RELIC_GLOW };
    if (Math.abs(u) < 0.06 && v > 0.15 && v < 0.5) return Pt(h + 1, RAMP.obsid, { t: 1 }); // Nasengrat
    // Kinnbinde: untere Gesichtshälfte schräg umwickelt
    if (v > 0.52) {
      const b = cryptBand(u, v, 4, 0.2, 4.5);
      if (b) return cryptLinen(h, b);
      return Pt(h - 1, RAMP.obsid, { t: -1 });
    }
    return cryptStone(u, v, h, 4, 0.5);
  };
  SP.en_maskU = mkSpr(24, 26, mask(0));
  SP.en_maskOpenU = mkSpr(24, 26, mask(1));

  // Grabkäfer: eingerollt eine gewickelte Kugel, zwischen den Wicklungen glimmt die Naht; aufgeklappt ein
  // mumifizierter Käfer mit Obsidianbeinen, gewickeltem Leib und zwei glimmenden Augen
  SP.en_tombU = mkSpr(20, 20, (u, v) => {
    const h = ell(u, v, 0, 0, 0.92, 0.92, 8);
    if (!h) return null;
    const ring = Math.abs(Math.sin(Math.atan2(v, u) * 4)) < 0.12;
    if (ring) return { h: h - 0.5, c: Math.hypot(u, v) < 0.35 ? CRYPT_COL.eye : CRYPT_COL.crack };
    return cryptBody(u, v, h, 5, 0, 1.2, 3.5);
  });
  SP.en_tombOpenU = mkSpr(24, 22, (u, v) => {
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
        if (leg) best = Un(best, leg.t > 0.9 ? { h: leg.h, c: CRYPT_COL.crack } : Pt(leg.h, RAMP.obsid, { t: 1 }));
      }
    const body = ell(u, v, 0, 0.05, 0.5, 0.75, 8);
    if (body) best = Un(best, Math.abs(u) < 0.05 ? { h: body, c: RELIC_GLOW } : cryptBody(u, v, body, 6, 0, 0, 4));
    const head = ell(u, v, 0, 0.78, 0.26, 0.2, 5);
    if (head) best = Un(best, cryptEyes(u, v, 0, 0.8, 0.12, 0.07, 0.06, head + 1) || Pt(head, RAMP.obsid, { t: 1 }));
    return best;
  });

  // Wächterstatue: gleicher Monolith, aber als Gebundener: Arme vor der Brust gekreuzt (Binden), kleine
  // Splitterkrone auf dem Kopf, Risse mit Runenlicht. Die Augenhöhle bleibt dunkel (das Auge zeichnet js/relic.js)
  SP.en_statueU = mkSpr(26, 34, (u, v) => {
    let best = null;
    for (const j of [-1, 0, 1]) {
      const sp = sprSpike(u, v, j * 0.22, -0.78, j * 0.32, -1, 0.09, 4);
      if (sp) best = Un(best, sp < 1.2 ? { h: sp + 7, c: CRYPT_COL.crack } : Pt(sp + 7, RAMP.obsid, { t: 1 }));
    }
    const head = ell(u, v, 0, -0.55, 0.5, 0.36, 8);
    if (head) {
      if (Math.hypot(u / 0.28, (v + 0.55) / 0.14) < 1) return { h: head - 3, c: '#020304' };
      return Un(best, cryptStone(u, v, head, 7, 1));
    }
    if (v > -0.25 && Math.abs(u) < 0.75 - (v + 0.25) * 0.12) {
      // Runenbänder an Schulter und Sockel bleiben (Lesbarkeit wie bisher)
      if (Math.abs(v - 0.1) < 0.05 && Math.abs(u) > 0.45) return { h: 6, c: CRYPT_COL.crack };
      if (v > 0.8) return Pt(8, RAMP.obsid, { t: -1 });
      // Gekreuzte Arme: zwei breite Binden von den Schultern zur Brustmitte
      for (const s of [-1, 1]) {
        const d = Math.abs(v - 0.05 - (s * u + 0.55) * 0.45);
        if (d < 0.07 && Math.abs(u) < 0.6 && v < 0.5) return cryptLinen(8, d > 0.045 ? 2 : 1);
      }
      return cryptBody(u, v, 7 - Math.abs(u) * 3, 8, 0, 0.15, 3.2);
    }
    return best;
  });

  // Trümmer: Obsidiansplitter mit Bindenfetzen (unten) und manchmal einem Runenfunken
  SP.debrisU = [0, 1, 2, 3].map(f => pfxChunk(f + 91, RAMP.obsid, RAMP.relicLinen, (u, v) => (f == 3 && Math.hypot(u, v) < 0.14 ? RELIC_GLOW : null)));
}
buildCryptSprites();

/* ---------- 3. Bewegte Zusätze ---------- */

/**
 * Flatterndes Bindenende ab (x, y): ein paar Pixel, die sich wie ein Stoffstreifen nach hinten (unten) wellen.
 * s = eigener Versatz, len = Länge in Spielpixeln, dir = seitliche Neigung.
 */
function cryptRag(x, y, s, len = 6, dir = 0) {
  for (let j = 0; j < len; j++) {
    const px = x + dir * j * 0.4 + Math.sin(tt * 5 + s * 9 + j * 0.7) * j * 0.18;
    gxRect(snap(px), y + j * 0.5, 0.5, 0.5, j < len - 2 ? RAMP.relicLinen[4] : RAMP.relicLinen[3]);
  }
}

/** Seelenfunke: ein einzelner türkiser Punkt, der über dem Gegner aufsteigt und verlischt (Takt je s). */
function cryptSoul(x, y, s) {
  const p = (tt * 0.6 + s) % 1;
  gxRect(snap(x + Math.sin(p * 6 + s * 9) * 1.5), y - p * 9, 0.5, 0.5, CRYPT_COL.soul, (1 - p) * 0.8);
}

/**
 * Bewegtes zu einem Gebundenen in der Gruft: e = Gegner, x/y = Mitte in Spielpixeln.
 * Jeder Gegner bekommt über seine Lage einen eigenen Versatz, damit nicht alle im Gleichtakt flattern.
 * Leuchten über gxGlow fällt bei "Klassisch" weg; die festen Pixel bleiben.
 */
function cryptFx(e, x, y) {
  if (!cryptOn()) return;
  const s = (e.x * 0.013 + e.y * 0.007) % 1;
  switch (e.k) {
    case 'split':
      cryptRag(x - 6, y + 7, s, 6, -1);
      cryptRag(x + 6, y + 7, s + 0.4, 5, 1);
      cryptSoul(x, y - 3, s);
      break;
    case 'mini':
      cryptRag(x, y + 2, s, 4);
      break;
    case 'dart':
      cryptSoul(x, y, s);
      break;
    case 'rdrone':
      cryptRag(x + 1, y + 7, s, 5);
      cryptSoul(x, y - 3, s);
      break;
    case 'obelisk':
      gxGlow(x, y - 3, 6, CRYPT_COL.eye, 0.25 + 0.15 * Math.sin(tt * 3 + s * 6)); // Augen des Toten in der Nische
      cryptSoul(x, y - 14, s);
      break;
    case 'mask':
      cryptRag(x - 5, y + 10, s, 6, -0.5);
      cryptRag(x + 4, y + 10, s + 0.3, 7, 0.5);
      break;
    case 'tomb':
      cryptRag(x - 4, y + 7, s, 4, -1);
      break;
    case 'statue':
      cryptSoul(x - 3, y - 12, s);
      cryptSoul(x + 4, y - 10, s + 0.5);
      break;
  }
}

/* ---------- 4. Abschuss: Zerfall zu Staub ---------- */

/**
 * Ein Gebundener zerfällt (ab v0.5.35): kein Feuerball, sondern ein kurzer türkiser Aufblitz, der Leib zerbricht
 * in Obsidiansplitter, Bindenfetzen trudeln langsam nach unten, eine Wolke aus grauem Grabstaub bleibt stehen
 * und die gebundene Seele steigt als Funkenschweif nach oben (vom Schiff weg) und verlischt.
 * n = Stärke wie bei pfxExplosion, big = großer Gegner.
 */
function pfxCryptDust(x, y, n, big) {
  pfxFlash(x, y, big ? 11 : 6, CRYPT_COL.eyeHot, 0.08);
  pfxRing(x, y, big ? 16 : 9, CRYPT_COL.eye, 0.3);
  // Obsidiansplitter mit Bindenresten
  pfxDebris(x, y, big ? 4 + n / 9 : 2, { debris: 'debrisU' }, 50, big ? 210 : 140, big ? 1.3 : 0.9);
  // Bindenfetzen: hell, leicht, trudeln langsam (kaum Schwerkraft, viel Luftwiderstand)
  for (let i = pfxN(big ? 8 : 4); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(30, big ? 130 : 90));
    pfxAdd(PK.DROP, x, y, vx, vy, R(0.5, big ? 1.1 : 0.8), { c: Math.random() < 0.6 ? CRYPT_COL.linen : RAMP.relicLinen[3], g: 40, d: 2.6, s: 1 });
  }
  // Grabstaub: graue Wolke, bleibt mit dem Boden zurück
  pfxSmoke(x, y, big ? 4 : 2, CRYPT_COL.dust, big ? 14 : 7, big ? 1.4 : 0.9, big ? 1.6 : 1.1);
  // Die Seele steigt auf: türkise Funken nach oben (negatives y), ohne Schwerkraft
  for (let i = pfxN(n * 0.5); i-- > 0; ) {
    pfxAdd(PK.EMBER, x + R(-4, 4), y + R(-3, 3), R(-15, 15), -R(40, big ? 140 : 100), R(0.5, big ? 1.1 : 0.8), {
      c: Math.random() < 0.4 ? CRYPT_COL.soul : CRYPT_COL.eye,
      g: 0,
      d: 1.2,
      s: 1
    });
  }
}

/* ---------- 5. Klänge der Gruft für die Musik lv10 (ab v0.5.37) ---------- */

// Lautstärken der neuen Klangfarben (Abmischung wie die übrigen Instrumente in MIX)
MIX.cryptGong = 0.2;
MIX.cryptToll = 0.07;
MIX.cryptWhisper = 0.05;
MIX.cryptRattle = 0.05;

/**
 * Neue Instrumente der Vorläufergruft (über INSTR_EXT in playStep, je Sechzehntel):
 * cryptGong     Steingong: auf der Eins ein tiefer, dumpfer Schlag auf eine riesige Steinplatte (Sinus, der
 *               nach unten sackt, dazu ein trockener Aufprall), darüber unharmonische Teiltöne, die lange im
 *               Hall nachschwingen; jeden zweiten Takt auf der Drei ein leiserer Nachschlag.
 * cryptToll     Totenglocke: jeden zweiten Takt schlägt eine schwere Glocke den Grundton, mit den Teiltönen einer
 *               echten Kirchenglocke (Unterton, kleine Terz, Quinte), die in die Dissonanz hinein verklingen.
 * cryptWhisper  flüsternder Chor: gefiltertes Rauschen durch zwei wandernde Formantfilter (klingt wie gehauchte
 *               Vokale), schwillt über den Takt an und ab, als würden die Gebundenen in den Wänden murmeln.
 * cryptRattle   Knochenrassel: trockene, kurze Rauschstöße im Ritualrhythmus 3-3-2 (Sechzehntel 0, 3, 6),
 *               die Betonung wandert je Takt.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, dur, barLen, barNo, root, bass, MX } = c;

  if (on('cryptGong') && (st == 0 || (st == 8 && barNo % 2 == 1))) {
    const k = st == 0 ? 1 : 0.45,
      f = mtof(bass - 12);
    tone(f * 1.5, t, 1.4 * k, 'sine', MX.cryptGong * k, drumG, f * 0.9, 0.003);
    noise(t, 0.06, MX.cryptGong * 0.3 * k, 'lowpass', 420, drumG); // Stein auf Stein
    // Teiltöne einer schweren Platte: gestreckt, verklingen im Hall (bellG)
    for (const [r, v] of [[2.0, 0.09], [2.92, 0.06], [4.15, 0.035], [5.43, 0.02]])
      tone(f * r, t, barLen * 0.9 * k, 'sine', MX.cryptGong * v * k, bellG, f * r * 0.985, 0.004);
  }

  if (on('cryptToll') && barNo % 2 == 0 && st == 0) {
    const f = mtof(root + 12);
    // Teiltöne einer Glocke: Unterton, Grundton, kleine Terz, Quinte, Oktave (der Schlagton klingt kurz)
    for (const [r, v, d] of [[0.5, 0.7, 1.4], [1, 1, 1], [1.19, 0.6, 0.8], [1.5, 0.35, 0.6], [2, 0.4, 0.4], [2.67, 0.2, 0.15]])
      tone(f * r, t, barLen * d, 'sine', MX.cryptToll * v, bellG, 0, 0.002);
  }

  if (on('cryptWhisper') && st == 0) {
    // Zwei Formanten wie gehauchte Vokale ("o" nach "a"), je Takt eine andere Wanderung
    for (const [f0, f1] of [[480 + hash(barNo, 3) * 200, 820], [1100, 1300 + hash(barNo, 4) * 500]]) {
      const s = AC.createBufferSource(),
        f = AC.createBiquadFilter(),
        g = AC.createGain();
      s.buffer = NB;
      s.loop = true;
      f.type = 'bandpass';
      f.Q.value = 9;
      f.frequency.setValueAtTime(f0, t);
      f.frequency.linearRampToValueAtTime(f1, t + barLen);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(MX.cryptWhisper, t + barLen * 0.5);
      g.gain.linearRampToValueAtTime(0.0001, t + barLen * 1.05);
      s.connect(f);
      f.connect(g);
      g.connect(padF);
      s.start(t);
      s.stop(t + barLen * 1.1);
    }
  }

  if (on('cryptRattle') && (st % 8) % 3 == 0) {
    // 3-3-2: Sechzehntel 0, 3, 6 je halbem Takt; betont ist der Schlag, auf den die Taktnummer zeigt
    const acc = (st >> 3) == barNo % 2 && st % 8 == 0 ? 1.5 : 1;
    noise(t, 0.035, MX.cryptRattle * acc, 'bandpass', 3800 + hash(barNo, st) * 1500, drumG);
    noise(t + 0.02, 0.025, MX.cryptRattle * 0.5 * acc, 'highpass', 6000, drumG);
  }
});

/* ---------- Boss-Thema des Obsidiankolosses (ab v0.6.38, Teilwechsel in js/obsid.js) ---------- */

// Lautstärke der neuen Klangfarbe (Abmischung wie die übrigen Instrumente in MIX)
MIX.cryptFist = 0.5;

/**
 * Instrument des Obsidiankoloss-Themas (über INSTR_EXT in playStep, je Sechzehntel):
 * cryptFist  Faustschlag: auf der Eins und der Drei+ (Sechzehntel 0 und 10) ein schwerer, tiefer Aufprall
 *            (Sinus, der absackt), dazu splitternder Stein (kurzes, gefiltertes Rauschen) und ein Nachrieseln.
 */
INSTR_EXT.push((on, c) => {
  const { t, st, MX } = c;
  if (!on('cryptFist') || (st != 0 && st != 10)) return;
  tone(64, t, 0.35, 'sine', MX.cryptFist, drumG, 28);
  noise(t, 0.06, MX.cryptFist * 0.25, 'bandpass', 900, drumG); // splitternder Stein
  noise(t + 0.05, 0.3, MX.cryptFist * 0.06, 'highpass', 3000, drumG); // Nachrieseln
});

/*
 * Boss-Thema Obsidiankoloss 'boss_obsid': D-Phrygisch wie die Vorläufergruft (Es über D, A-Dur als dunkle
 * Dominante). Das Leitmotiv ist der Schlachtgesang der Gruft D–D–F–Es, jetzt als Kampfruf; der Steingong liegt
 * auf der Eins, die Knochenrassel im 3-3-2. Teil 1 ist die Wache, Teil 2 das Beben (Faustschläge, Totenglocke,
 * Chor, Ruf höher, im Zwischenteil die Gruftmelodie), Teil 3 der Zerfall: Doppel-Kick, Blech, alles bricht.
 */
bossSongAdd('boss_obsid', {
  lead: 'sawtooth',
  cut: 2000,
  stages: [
    { bpm: 152, order: [0, 1] },
    { bpm: 160, order: [2, 3] },
    { bpm: 168, order: [4, 5] }
  ],
  parts: [
    // Teil 1 · Wache: Gong und Rassel, der Ruf hallt
    {
      ch: 'Dm Eb Dm A',
      play: 'kick cryptGong cryptRattle bass hat lead',
      mel: 'D5 - D5 - F5 - Eb5 - | D5 - - - . . . . | D5 - D5 - F5 - Eb5 - | C#5 - - - A4 - - -'
    },
    {
      ch: 'Dm Eb Dm Cm Bb Eb Dm A',
      play: 'kick snareHalf hat bass16 cryptGong cryptRattle cryptWhisper lead',
      mel:
        'D5 - D5 - F5 - Eb5 - | D5 - Bb4 - C5 - D5 - | F5 - A5 - G5 - F5 - | Eb5 - - - C5 - G4 - |' +
        'F5 - D5 - Bb4 - D5 - | G5 - - - Eb5 - Bb4 - | D5 - F5 - A5 - D6 - | C#6 - - - A5 - E5 -'
    },
    // Teil 2 · Beben: Faustschläge, Totenglocke, Chor, der Ruf eine Oktave höher
    {
      ch: 'Dm Eb Dm Cm Bb Eb Dm A',
      play: 'kick snare hat16 bass16 cryptGong cryptRattle cryptToll cryptFist choir stab lead',
      mel:
        'D6 - D6 - F6 - Eb6 - | D6 - Bb5 - C6 - D6 - | F6 - A6 - G6 - F6 - | Eb6 - G6 - C7 - G6 - |' +
        'F6 - D6 - Bb5 - F6 - | G6 - Eb6 - Bb5 - G6 - | F6 - - - D6 - A5 - | C#6 - E6 - A6 - - -'
    },
    {
      ch: 'Gm Eb Cm A',
      play: 'kick snare hat16 bass16 cryptToll cryptWhisper glass choir riser lead',
      mel: 'Bb5 - - - A5 - G5 - | Eb5 - - - - - G5 - | C6 - - - Bb5 - A5 - | C#5 - E5 - A5 - - -'
    },
    // Teil 3 · Zerfall: Doppel-Kick, Blech, der Ruf wird zum Schrei
    {
      ch: 'Dm Eb Dm Cm Bb Eb Gm A',
      play: 'kick8 snare hat16 bass16 cryptGong cryptRattle cryptToll cryptFist dist stab choir lead',
      mel:
        'D6 D6 . D6 F6 - Eb6 - | D6 - Bb5 - C6 - D6 - | F6 F6 . F6 A6 - G6 - | Eb6 - - - G6 - C6 - |' +
        'D6 - F6 - Bb6 - F6 - | Eb6 - G6 - Bb6 - G6 - | G6 - Bb6 - D7 - Bb6 - | A6 - - - C#6 - E6 -'
    },
    {
      ch: 'Dm Eb Dm A',
      play: 'kick8 snare hat16 cryptGong cryptToll cryptFist bass16 dist stab choir bell riser lead',
      mel: 'D6 - D6 - F6 - Eb6 - | D6 - Bb5 - G5 - Eb6 - | D6 - A5 - F5 - D6 - | C#6 - - - - - - -'
    }
  ]
});
