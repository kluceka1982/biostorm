/* Biostorm · Grafik der Trugbild-Bastion (ab v0.4.42): Sprites für Gegner, Mini-Boss, Boss, Hindernisse,
   Holo-Riegel, Bonus-Etappe und das Symbol auf der Sternenkarte. Nur Sprites, keine Spiellogik (die steht in
   js/holo.js). Leitbild: dunkles Violett-Metall einer Maschinen-Festung mit Neonnähten in Magenta und Cyan.
   Eigene Rampen: neon (Festungsmetall), holo (Cyan-Licht). Wird nach js/heartart.js geladen; js/assets.js legt
   eingesetzte PNG-Dateien darüber (Schlüssel in assets/manifest.js). */

/* ---------- Farben ---------- */

// Festungsmetall (dunkles Violett mit hellem Lavendel-Glanz) und Hologramm-Licht (Cyan)
RAMP.neon = ['#0a0612', '#1a0e2a', '#2e1a48', '#4a2a6e', '#7a4aa0', '#c8a0e0'];
RAMP.holo = ['#041418', '#08303a', '#0f5a66', '#1f9aa6', '#4fd8e0', '#b8fff8'];
RGB.neon = RAMP.neon.map(rgbOf);
RGB.holo = RAMP.holo.map(rgbOf);

/** Neonnaht: Magenta, zur Mitte heller (k 0 … 1). */
const holoNeon = k => ['#5a1048', '#a01e80', '#ff5ad8', '#ffb0ee', '#ffffff'][clamp(Math.round(k * 4), 0, 4)];
/** Cyan-Licht (k 0 … 1). */
const holoCyan = k => ['#0f5a66', '#1f9aa6', '#78fff0', '#d0fffa', '#ffffff'][clamp(Math.round(k * 4), 0, 4)];

/* ---------- Gegner ---------- */

/** Erzeugt alle Sprites der Trugbild-Bastion. */
function buildHoloSprites() {
  // Spiegelschiff: flacher Pfeilrumpf mit zwei Spiegelflügeln. Zu: Flügel decken die Kanzel (glänzend, prallen
  // Schüsse ab). Offen: Flügel gespreizt, darunter glüht die magentafarbene Kanzel.
  const mimic = open => (u, v) => {
    const au = Math.abs(u);
    // Rumpf: Rautenpfeil mit Spitze nach unten (Gegner fliegen auf die Piloten zu)
    const hull = 1 - au / 0.42 - Math.abs(v - 0.05) / 0.95;
    // Spiegelflügel: zu = dicht am Rumpf, offen = weit gespreizt und nach oben geklappt
    const wx = open ? 0.72 : 0.5,
      wy = open ? -0.35 : 0,
      wing = 1 - Math.abs(au - wx) / 0.3 - Math.abs(v - wy) / 0.5;
    let best = null;
    if (wing > 0) {
      const glint = Math.abs(u * 0.7 + v - (open ? -0.6 : -0.1)) < 0.08;
      best = glint ? { h: 4 + wing * 3, c: '#ffffff' } : Pt(3 + wing * 4, RAMP.holo, { t: 1 + (v < wy ? 1 : 0) });
    }
    if (hull > 0) {
      const cab = Math.hypot(u, (v - 0.1) * 1.4) < 0.2;
      if (cab) best = Un(best, { h: 6 + hull * 2, c: open ? holoNeon(0.9 - Math.hypot(u, v - 0.1) * 2) : '#3a2448' });
      else best = Un(best, Pt(3 + hull * 6, RAMP.neon, { t: au < 0.05 ? 1 : 0 }));
    }
    // Zu: Flügel liegen über der Kanzel (spiegelnde Platte in der Mitte)
    if (!open && au < 0.26 && Math.abs(v - 0.1) < 0.32) best = Un(best, { h: 9, c: au < 0.04 ? '#ffffff' : '#9ae8f0' });
    return best;
  };
  SP.en_mimic = mkSpr(20, 18, mimic(0));
  SP.en_mimicOpen = mkSpr(20, 18, mimic(1));

  // Glitch-Drohne: kleiner Würfel aus versetzten Pixelschichten, ein Cyan-Auge, Ränder wie zerrissen
  SP.en_blink = mkSpr(14, 14, (u, v, x, y) => {
    const shift = hash(y, 3) > 0.7 ? 0.18 * (hash(y, 4) > 0.5 ? 1 : -1) : 0, // zerrissene Zeilen
      uu = u + shift,
      h = artBox(uu, v, 0.72, 0.72, 6);
    if (!h) return null;
    if (Math.hypot(uu, v) < 0.24) return { h: 7, c: Math.hypot(uu, v) < 0.1 ? '#ffffff' : '#78fff0' };
    if (shift) return { h, c: shift > 0 ? '#ff5ad8' : '#78fff0' };
    return Pt(h, RAMP.neon, { t: Math.abs(uu) > 0.55 || Math.abs(v) > 0.55 ? 1 : -1 });
  });

  // Projektor-Turm: achteckiger Sockel mit Linsenkopf, drei Streben, oben die leuchtende Projektionslinse
  SP.en_projector = mkSpr(24, 24, (u, v) => {
    const base = artFacet(u, v, 8, 0.95, Math.PI / 8);
    if (base <= 0) return null;
    const r = Math.hypot(u, v + 0.1);
    if (r < 0.22) return { h: 10, c: holoCyan(1 - r * 4) };
    if (r < 0.34) return Pt(9, RAMP.neon, { t: 1 });
    // Drei Streben zum Linsenkopf
    const a = Math.atan2(v + 0.1, u),
      strut = Math.abs(((((a / TAU + 1) * 3) % 1) + 1) % 1 - 0.5) > 0.42;
    if (strut && r < 0.7) return Pt(7, RAMP.neon, { t: 0 });
    const seam = base < 0.12;
    if (seam) return { h: 4, c: '#a01e80' };
    return Pt(3 + base * 4, RAMP.neon, { t: -1 });
  });

  // Scanner: flacher Kasten mit einer langen Linsenleiste unten (von dort fällt der Suchkegel), Antennen
  SP.en_scan = mkSpr(20, 16, (u, v) => {
    const body = artBox(u, v + 0.1, 0.85, 0.55, 6);
    const ant = (Math.abs(u - 0.55) < 0.06 || Math.abs(u + 0.55) < 0.06) && v < -0.5 && v > -0.95;
    if (ant) return { h: 5, c: v < -0.85 ? '#ff5ad8' : '#4a2a6e' };
    if (!body) return null;
    if (v > 0.25 && v < 0.42 && Math.abs(u) < 0.7) return { h: 7, c: holoCyan(1 - Math.abs(u)) };
    return Pt(body, RAMP.neon, { t: v < -0.3 ? 1 : 0 });
  });

  /* ---------- Mini-Boss Spiegelwächter ---------- */

  // Leib: gepanzerter Wächter mit Kopfkamm, glühendem Augenkranz und Brustplatten
  const prismBody = (u, v) => {
    const h = ell(u, v, 0, 0, 0.86, 0.8, 14);
    if (!h) return null;
    const r = Math.hypot(u, v + 0.05);
    if (r < 0.2) return { h: h + 1, c: r < 0.09 ? '#ffffff' : '#ff5ad8' };
    if (Math.abs(r - 0.3) < 0.05) return { h: h + 0.5, c: '#a01e80' };
    // Brustplatten: Facetten mit hellen Kanten
    const f = artFacet(u, v, 6, 0.95, 0);
    if (f < 0.07) return Pt(h, RAMP.neon, { t: 2 });
    return Pt(h, RAMP.neon, { t: v < -0.3 ? 1 : 0 });
  };
  // Anbauten: vier Spinnenbeine, zwei Hörner, Stacheln am Kopfkamm mit leuchtenden Spitzen
  const prismExtra = (u, v) => {
    let best = null;
    for (const s of [-1, 1]) {
      for (const [ky, kx] of [
        [-0.1, 1],
        [0.35, 0.92]
      ]) {
        const leg = sprLimb(
          u,
          v,
          [
            [s * 0.6, ky],
            [s * 0.86 * kx, ky - 0.35],
            [s * 0.98 * kx, ky + 0.45]
          ],
          0.075,
          6
        );
        if (leg) best = Un(best, leg.t > 0.94 ? { h: leg.h + 1, c: '#ff5ad8' } : Pt(leg.h + 2, RAMP.neon, { t: leg.t < 0.5 ? 0 : -1 }));
      }
      // Hörner nach oben-außen
      const horn = sprSpike(u, v, s * 0.32, -0.55, s * 0.62, -0.98, 0.1, 8);
      if (horn) best = Un(best, horn < 2 ? { h: horn + 1, c: '#78fff0' } : Pt(horn + 3, RAMP.neon, { t: 1 }));
    }
    // Kopfkamm: fünf kleine Stacheln
    for (let j = -2; j <= 2; j++) {
      const sp = sprSpike(u, v, j * 0.1, -0.62, j * 0.13, -0.86, 0.05, 6);
      if (sp) best = Un(best, sp < 1.5 ? { h: sp + 1, c: '#ffb0ee' } : Pt(sp + 2, RAMP.neon, { t: 1 }));
    }
    return best;
  };
  SP.en_prism = mkSpr(88, 80, sprGrow(prismBody, { kx: 0.62, ky: 0.66, oy: 0.04 }, prismExtra));
  // Spiegelschild: flache Sichel, Wölbung nach unten (das Spiel dreht ihn in Blickrichtung)
  SP.en_prismShield = mkSpr(40, 12, (u, v) => {
    const arc = v - (0.6 - u * u * 1.2);
    if (Math.abs(arc) > 0.42 || Math.abs(u) > 0.96) return null;
    const k = 1 - Math.abs(arc) / 0.42;
    if (Math.abs(arc + 0.1) < 0.08) return { h: 5, c: '#ffffff' };
    return { h: 3 + k * 3, c: k > 0.6 ? '#b8fff8' : u < 0 ? '#4fd8e0' : '#ffb0ee' };
  });

  /* ---------- Boss Der Vielgesichtige ---------- */

  // Leib: schwebender Kopf aus Facettenplatten, Hörnerkrone, vier Kabelarme, unten ein Gesichtsfenster.
  // In der Mitte unten sitzt das Gesicht (mirEye offen / mirMask geschlossen, eigene Sprites).
  // Ab v0.5.9 bedrohlicher: vier kleine Nebengesichter in den Facetten (starr, mit leeren Augen), dazu zwei
  // lange Hinterbeine mit Klauen. Schwebende Masken, Scanlinien und Bildfehler zeichnet js/holo.js (bewegt).
  const mirHead = (u, v) => {
    let best = null;
    // Kopf: oben breit, unten spitz
    const head = 1 - Math.abs(u) / (0.62 - v * 0.14) - Math.abs(v - 0.02) / 0.72;
    if (head > 0) {
      // Nebengesichter: ovale Masken mit Augenschlitzen und schmalem Mund, je zwei links und rechts
      for (const [fx, fy, fs] of [[-0.3, -0.3, 1], [0.3, -0.3, 1], [-0.4, 0.0, 0.8], [0.4, 0.0, 0.8]]) {
        const du = (u - fx) / (0.14 * fs),
          dv = (v - fy) / (0.17 * fs),
          r = Math.hypot(du, dv);
        if (r < 1) {
          if (r > 0.8) return { h: 7 + head * 12, c: '#ff5ad8' }; // Leuchtfuge um die Maske
          // Augen: Mandelschlitze, außen höher als innen (böser Blick wie bei den Maskenträgern, ab v0.5.33)
          const ex = Math.abs(du) - 0.38,
            eye = Math.abs(dv + 0.2 + ex * 0.4) < 0.14 - Math.abs(ex) * 0.2 && Math.abs(ex) < 0.24,
            mouth = Math.abs(dv - 0.42) < 0.08 && Math.abs(du) < 0.3;
          if (eye || mouth) return { h: 6 + head * 12, c: '#0a0614' }; // leere Augen, stummer Mund
          // Porzellanton der Maskenträger (RAMP.masq in js/masqart.js), Licht von links
          return { h: 9 + head * 12 - r * 2, c: du < -0.3 ? '#cdc2de' : du < 0.3 ? '#9686b0' : '#5e4e78' };
        }
      }
      const f = artFacet(u * 1.1, v * 1.1, 10, 1.2, 0.2),
        seam = f < 0.05 || Math.abs(u) < 0.012;
      best = seam ? { h: 6 + head * 10, c: holoNeon(0.5 + head) } : Pt(6 + head * 12, RAMP.neon, { t: v < -0.2 ? 1 : u < 0 ? 0 : -1 });
    }
    // Hörnerkrone: sieben Spitzen, die mittlere am höchsten
    for (let j = -3; j <= 3; j++) {
      const top = -0.98 + Math.abs(j) * 0.08,
        sp = sprSpike(u, v, j * 0.13, -0.55, j * 0.2, top, 0.08, 8);
      if (sp) best = Un(best, sp < 1.6 ? { h: sp + 3, c: j % 2 ? '#78fff0' : '#ff5ad8' } : Pt(sp + 5, RAMP.neon, { t: 1 }));
    }
    // Kabelarme: hängen seitlich herab, Enden mit Lichtspitzen
    for (const s of [-1, 1])
      for (const k of [0, 1]) {
        const arm = sprLimb(
          u,
          v,
          [
            [s * 0.45, -0.1 + k * 0.25],
            [s * (0.8 - k * 0.05), 0.05 + k * 0.25],
            [s * (0.9 - k * 0.12), 0.6 + k * 0.25]
          ],
          0.06,
          6
        );
        if (arm) best = Un(best, arm.t > 0.92 ? { h: arm.h + 1, c: '#78fff0' } : Pt(arm.h + 2, RAMP.neon, { t: Math.round(arm.t * 2) % 2 }));
      }
    return best;
  };
  // Hinterbeine im vergrößerten Bild: lang, dreigliedrig, nach außen gespreizt, mit zweizinkiger Klaue
  const mirLegs = (u, v) => {
    let best = null;
    for (const s of [-1, 1]) {
      const leg = sprLimb(
        u,
        v,
        [
          [s * 0.3, -0.2],
          [s * 0.7, -0.55],
          [s * 0.97, -0.15],
          [s * 0.9, 0.55]
        ],
        0.05,
        5,
        0.5
      );
      if (leg) best = Un(best, leg.t > 0.3 && leg.t < 0.36 ? { h: leg.h + 1, c: '#ff5ad8' } : Pt(leg.h + 1, RAMP.neon, { t: leg.t < 0.5 ? 1 : 0 }));
      // Klaue: zwei Zinken, Spitzen leuchten
      for (const d of [-1, 1]) {
        const sp = sprSpike(u, v, s * 0.9, 0.53, s * (0.9 + d * 0.07), 0.72, 0.03, 4);
        if (sp) best = Un(best, sp < 1.2 ? { h: sp + 1, c: '#78fff0' } : Pt(sp + 1, RAMP.neon, { t: 1 }));
      }
    }
    return best;
  };
  SP.mirBody = mkSpr(132, 112, sprGrow(mirHead, { kx: 116 / 132, ky: 100 / 112, hk: 1 }, mirLegs));
  // Gesicht offen: Auge aus konzentrischen Bildringen (verwundbar)
  SP.mirEye = mkSpr(28, 22, (u, v) => {
    const r = Math.hypot(u, v * 1.1);
    if (r > 0.98) return null;
    if (r > 0.8) return Pt(5, RAMP.neon, { t: 1 });
    if (r < 0.18) return { h: 8, c: '#ffffff' };
    if (r < 0.3) return { h: 7, c: '#ff5ad8' };
    return { h: 6, c: Math.sin(r * 26) > 0.3 ? '#78fff0' : '#2e1a48' };
  });
  // Gesicht geschlossen: glatte Maske mit Schlitzen (spiegelnd)
  SP.mirMask = mkSpr(28, 22, (u, v) => {
    const r = Math.hypot(u, v * 1.1);
    if (r > 0.98) return null;
    if (Math.abs(v + 0.05) < 0.08 && Math.abs(u) > 0.18 && Math.abs(u) < 0.7) return { h: 5, c: '#ff5ad8' };
    if (Math.abs(u * 0.6 + v + 0.3) < 0.07) return { h: 7, c: '#ffffff' };
    return { h: 6 - r * 2, c: r < 0.5 ? '#c8a0e0' : '#7a4aa0' };
  });

  /* ---------- Holo-Riegel und Hindernisse ---------- */

  // Platte eines Riegels (gestreckt gezeichnet): Panzerplatte mit Nieten. Die Holo-Variante ist dieselbe Form in
  // leicht kälterem Ton; das Spiel zeichnet sie flimmernd und ohne Schatten.
  const plate = fake => (u, v, x) => {
    const h = artBox(u, v, 0.98, 0.9, 5);
    if (!h) return null;
    if (Math.abs(v) < 0.12 && x % 4 == 1) return { h, c: '#3a2448' };
    if ((x % 8 == 2 || x % 8 == 5) && Math.abs(Math.abs(v) - 0.6) < 0.15) return { h: h + 1, c: fake ? '#7ae0e8' : '#c8a0e0' };
    return Pt(h, fake ? RAMP.holo : RAMP.neon, { t: v < -0.5 ? 1 : 0 });
  };
  SP.holoPlate = mkSpr(32, 13, plate(0));
  SP.holoPlateFake = mkSpr(32, 13, plate(1));

  // Neontrümmer: kantige Gehäusebrocken mit Leuchtnaht
  const chunk = (seed, hh) => (u, v) => {
    const f = artFacet(u + 0.06 * vnoise(v * 5 + seed, 1), v, 5, 0.9, seed);
    if (f <= 0) return null;
    if (artVein(u, v, 2.2, 0.05, seed)) return { h: f * hh, c: holoNeon(0.5 + f) };
    return Pt(f * hh, RAMP.neon, { t: f < 0.1 ? 1 : 0 });
  };
  SP.rockQ = mkSpr(24, 24, chunk(3, 10));
  SP.rockXLQ = mkSpr(48, 48, (u, v) => Un(chunk(7, 15)(u * 1.05, v * 1.05), chunk(11, 10)((u + 0.5) * 2, (v - 0.45) * 2)));
  // Datenkapsel: dunkler Rahmen mit cyanfarbenem Kern und Pixelmuster
  SP.crateholo = mkSpr(16, 16, (u, v, x, y) => {
    const h = artBox(u, v, 0.92, 0.92, 6);
    if (!h) return null;
    if (Math.abs(u) < 0.45 && Math.abs(v) < 0.45) return { h, c: hash(x, y) > 0.5 ? '#78fff0' : '#1f9aa6' };
    return Pt(h, RAMP.neon, { t: Math.abs(u) > 0.75 || Math.abs(v) > 0.75 ? 1 : -1 });
  });
  // Schrankenglied: Lichtpfosten mit waagerechten Scanlinien dazwischen, kachelt nahtlos
  SP.gateholo = mkSpr(16, 16, (u, v) => {
    const p = (((u + 1) % 1) + 1) % 1,
      post = 0.5 - Math.abs(p - 0.5);
    if (post > 0.36) return Math.abs(v) < 0.9 ? Pt(4 + (post - 0.36) * 30, RAMP.neon, { t: Math.abs(v) < 0.15 ? 2 : 0 }) : null;
    return Math.abs(((v * 3 + 3) % 1) - 0.5) < 0.1 ? { h: 2, c: '#ff5ad8' } : null;
  });
  // Trümmer: violette Splitter mit Magenta-Glanz
  SP.debrisQ = [0, 1, 2, 3].map(f => pfxChunk(f + 70, RAMP.neon, null, (u, v) => (Math.hypot(u + 0.2, v + 0.2) < 0.13 ? '#ff5ad8' : null)));

  /* ---------- Bonus-Etappe Datenstrom ---------- */

  // Datenpaket: drehender Würfel aus Licht (echt: fest und hell). Fälschung: gleiche Form, aber hohl und rauschend.
  const packet = fake => (u, v, x, y) => {
    const f = artFacet(u, v, 6, 0.95, Math.PI / 6);
    if (f <= 0) return null;
    if (fake && f > 0.18 && hash(x * 3 + y, 9) > 0.35) return null; // hohl, verrauscht
    const top = v < -0.1 && Math.abs(u) < 0.8 - Math.abs(v + 0.1),
      side = u < 0;
    if (f < 0.1) return { h: 6, c: '#ffffff' };
    return { h: 5 + f * 3, c: top ? '#d0fffa' : side ? '#78fff0' : '#1f9aa6' };
  };
  SP.holoPacket = mkSpr(24, 24, packet(0));
  SP.holoPacketFake = mkSpr(24, 24, packet(1));
}

/** Sternenkarte: Trugbild-Bastion als Festung aus Licht: halbe Kugel, halb Gitter, Magenta-Ring. */
function buildHoloMapSprite() {
  SP.map_holo = mkSpr(32, 32, (u, v, x, y) => {
    const r = Math.hypot(u, v),
      [p, q] = rot(u, v, 0.3),
      ring = Math.hypot(p, q * 3.2);
    if (Math.abs(ring - 0.9) < 0.06 && (q > 0 || r > 0.78)) return { h: 4, c: '#ff5ad8' };
    const h = ell(u, v, 0, 0, 0.78, 0.78, 10);
    if (!h) return null;
    // Rechte Hälfte nur Gitterlinien (Hologramm), linke Hälfte massiv
    if (u > 0.05) return x % 3 == 0 || y % 3 == 0 ? { h, c: '#78fff0' } : null;
    return Pt(h, RAMP.neon, { t: Math.abs(v * 4) % 1 < 0.15 ? 2 : 0 });
  });
}

buildHoloSprites();
buildHoloMapSprite();
