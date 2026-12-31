/* Biostorm · Grafik für Epilog, Twist, Sieg und Game Over (seit v0.6.52, Präfix end/END_, Story-Bilder mit st).
   Nur Bilder, keine Logik; bewegt werden sie in js/story.js (Epilog, Twist) und js/endscene.js (Sieg, Game Over).
   - Epilog: Höhle des Schwarmherzens, Risse im Herzen, Horizont des Gasriesen, Sonne
   - Twist: die letzte Spore und das Auge in ihrem Inneren
   - Game Over: Ober- und Unterkiefer des Schlunds, überwucherter Monitor
   - Sieg: Landedeck der Station, sauberer Monitor
   Werkzeuge und Farbrampen stammen aus js/titleart.js; wie dort hängen sich alle Bilder in VISTA_MAKE ein
   (Dateien assets/title/, geholt mit titleImg). Maße in Spielpixeln. */

/* ---------- Epilog ---------- */

/** Stümpfe der drei Hauptschlagadern oben am Schwarmherz: [Mitte x, Radius, Rampe]. Die Höhle führt sie zur Decke weiter. */
const END_PIPES = [[184, 12, TITLE_RAMP.gore], [241, 15, RAMP.crust], [296, 12, TITLE_RAMP.gore]];
/** Höhle im Kern: Tunnel aus Rippen und rohem Fleisch, Adern laufen von allen Seiten auf das Herz in der Mitte zu. */
function endCavernArt() {
  const cx = 240,
    cy = 140,
    veins = titleVines(
      Array.from({ length: 12 }, (_, j) => {
        // Vom Bildrand zur Mitte, je Ader anders geschwungen
        const a = (j / 12) * TAU + 0.2 + hash(j, 3) * 0.3,
          at = (r, d) => [cx + Math.cos(a + d) * r * 1.5, cy + Math.sin(a + d) * r],
          s = (hash(j, 5) - 0.5) * 0.7;
        return { w: 3.5 + hash(j, 7) * 4, taper: 0.5, p: titleCurve([at(230, 0), at(170, s), at(120, -s * 0.6), at(76, s * 0.3)]) };
      })
    );
  return mkSpr(480, 320, (u, v) => {
    const x = (u + 1) * 240,
      y = (v + 1) * 160,
      dx = (x - cx) / 1.5,
      dy = y - cy,
      r = Math.hypot(dx, dy),
      an = Math.atan2(dy, dx),
      n = titleFbm(x * 0.03 + 4, y * 0.03 + 9, 5) - 0.5,
      depth = Math.log(r + 14) * 3.6 + n * 0.5, // Ringe rücken zur Tiefe hin zusammen
      ring = depth - Math.floor(depth),
      dim = clamp((r - 40) / 90, 0, 1) * 1.8 - 2.2 - Math.max(0, r - 170) * 0.012, // Mitte und Ecken dunkel
      parts = [veins(x, y, 14)];
    // Rippen: helle Knochenspangen mit Lücken, dazwischen faltiges Fleisch
    const rib = ring < 0.24 && Math.abs(Math.sin(an + Math.floor(depth) * 0.9)) > 0.14;
    if (rib) parts.push(Pt(7 + Math.sin((ring / 0.24) * Math.PI) * 9, RAMP.bone, { t: dim - 1.1 + n * 2.6 - (vnoise(x * 0.3, y * 0.3) > 0.8 ? 1.4 : 0) }));
    const fold = Math.sin(an * 26 + n * 14) * 0.5 + 0.5,
      pus = vnoise(x * 0.18 + 30, y * 0.18) > 0.95;
    parts.push(Pt(3 + fold * 2.4 + n * 4 + (pus ? 3 : 0), pus ? TITLE_RAMP.sick : TITLE_RAMP.gore, { t: dim - 0.9 + n * 2 - (fold < 0.2 ? 0.9 : 0) - (ring > 0.24 && ring < 0.5 ? 1 : 0) }));
    // Schlagadern hängen von der Decke bis hinter das Herz
    for (const [px, pr, m] of END_PIPES) {
      const w = titleTube(x - px - Math.sin(y * 0.09 + px) * 1.5 * clamp((60 - y) / 30, 0, 1), pr, 12);
      if (w && y < 84) parts.push(Pt(22 + w, m, { t: -0.8 + n * 2 - (Math.sin(y * 0.55 + n * 5) > 0.6 ? 1 : 0) }));
    }
    return Un(...parts);
  }, null);
}

/** Glühende Risse im Schwarmherz, deckungsgleich mit SP.heartBig (Stufe 0 = wenige große, 1 = feines Netz). */
function endHeartCrackArt(k) {
  return titlePix(256, 144, (x, y) => {
    const s = k ? 0.075 : 0.034,
      wob = titleFbm(x * 0.05 + 7, y * 0.05, 3) * 1.6,
      edge = titleCell(x * s + wob + k * 9, y * s * 1.3 + wob)[1],
      wide = k ? 0.05 : 0.06;
    if (edge > wide || !hartHeart(x / 128 - 1, y / 72 - 1, 0)) return null; // nur auf dem Herzen selbst
    return { m: RAMP.fire, v: 5 - (edge / wide) * 3.4 };
  });
}

/**
 * Tote Fassung einer Titelgrafik (Planet, Lider): fast alle Farbe weicht aschgrauem Stein. Rechnet auf den
 * frisch erzeugten Bildern, nie auf geladenen Dateien (die wären beim Doppelklick gesperrt).
 */
function endDeadArt(key) {
  const art = VISTA_MAKE[key](),
    g = art.img.getContext('2d'),
    id = g.getImageData(0, 0, art.img.width, art.img.height),
    p = id.data;
  for (let i = 0; i < p.length; i += 4) {
    const lum = p[i] * 0.42 + p[i + 1] * 0.42 + p[i + 2] * 0.16;
    p[i] = p[i] * 0.2 + lum * 0.86;
    p[i + 1] = p[i + 1] * 0.2 + lum * 0.78;
    p[i + 2] = p[i + 2] * 0.2 + lum * 0.8;
  }
  g.putImageData(id, 0, 0);
  return art;
}

/** Maße des Horizonts: Bildhöhe, Kugelradius, Scheitel und die Stelle, über der die Sonne aufgeht. */
const ST_HORIZON = { h: 130, r: 460, top: 12, sun: 334 };
/** Gasriese ganz nah als gewölbter Horizont: Wolkenbänder im Gegenlicht, gleißender Saum unter der Sonne. */
function stHorizonArt() {
  const Z = ST_HORIZON;
  return titlePix(480, Z.h, (x, y) => {
    const dx = x - 240,
      limb = Z.top + Z.r - Math.sqrt(Z.r * Z.r - dx * dx), // Höhe des Randes an dieser Stelle
      d = y - limb;
    if (d < 0) return null;
    const near = Math.max(0, 1 - Math.abs(x - Z.sun) / 260), // Nähe zur Sonne
      persp = 26 / (d + 9), // Bänder liegen zum Horizont hin dichter
      w = titleFbm(x * 0.012 * (0.5 + persp) + 3, d * 0.05 + 8, 5) - 0.5,
      band = Math.sin(Math.log(d + 5) * 7.5 + w * 5),
      fine = titleFbm(x * 0.03 + w * 4, d * 0.22, 4) - 0.5,
      lum = 0.5 + near * near * 3.8 * Math.exp(-d / 46) + near * 0.8 + fine * 2.4 + band * 0.5 - d * 0.012;
    if (d < 1.4) return { m: RAMP.disk, v: 1.6 + near * 3.8 };
    if (d < 4) return { m: RAMP.crust, v: 1 + near * 4 };
    return { m: band > 0.15 ? RAMP.crust : band < -0.5 ? RAMP.storm : TITLE_RAMP.crust, v: Math.max(0, lum) };
  });
}
/** Sonne: weiße Scheibe mit brodelndem Rand und Protuberanzen. */
function stSunArt() {
  return titlePix(96, 96, (x, y) => {
    const dx = x - 48,
      dy = y - 48,
      r = Math.hypot(dx, dy),
      an = Math.atan2(dy, dx),
      lick = 31 + vnoise(an * 4 + 20, 3) * 5 + Math.max(0, vnoise(an * 7 + 50, 9) - 0.62) * 26; // Zungen am Rand
    if (r > lick) return null;
    const n = titleFbm(x * 0.12, y * 0.12, 4) - 0.5;
    return { m: RAMP.solar, v: r < 30 ? 5.4 - (r / 30) ** 3 * 1.4 + n * 2 : 3.4 - ((r - 30) / Math.max(1, lick - 30)) * 2.6 };
  });
}

/* ---------- Twist ---------- */

/** Die letzte Spore: gepanzerte Kapsel mit Stacheln, durch deren Haut im Inneren etwas glimmt. */
function stSporeArt() {
  const spikes = Array.from({ length: 17 }, (_, j) => ({ a: (j / 17) * TAU + hash(j, 2) * 0.22, l: 38 + hash(j, 3) * 24, w: 3.4 + hash(j, 4) * 2.4 }));
  return mkSpr(136, 136, (u, v) => {
    const x = u * 68,
      y = v * 68,
      r = Math.hypot(x, y),
      an = Math.atan2(y, x),
      edge = 33 + vnoise(an * 3 + 9, 5) * 5,
      parts = [];
    for (const s of spikes) {
      const [p, q] = rot(x, y, s.a), // p längs, q quer zum Stachel
        k = (p - 24) / (s.l - 24 + 4);
      if (k < 0 || k > 1) continue;
      const half = s.w * (1 - k) ** 0.8,
        bent = q - Math.sin(k * 2) * 2.5;
      if (Math.abs(bent) < half) parts.push(Pt(4 + Math.sqrt(1 - (bent / half) ** 2) * half * 1.4, k > 0.55 ? RAMP.bone : RAMP.chitin, { t: (Math.sin(k * 26) > 0.7 ? -1 : 0) - (k > 0.55 ? 0.6 : 0.2) }));
    }
    if (r < edge) {
      const [cd, ce, id] = titleCell(x * 0.095 + 11, y * 0.095 + 4),
        n = titleFbm(x * 0.12 + 2, y * 0.12, 4) - 0.5,
        h = Math.sqrt(1 - (r / edge) ** 2) * 30,
        core = 1 - r / 22; // Haut wird zur Mitte hin durchscheinend
      if (core > 0 && ce > 0.08) return { h: 6 + h, m: TITLE_RAMP.sick, t: 0.2 + core * 1.8 + n * 2 };
      parts.push(ce < 0.1 ? Pt(4 + h, TITLE_RAMP.sick, { t: 0.8 - r * 0.02 }) : Pt(8 + h - cd * 5, id > 0.8 ? TITLE_RAMP.gore : RAMP.chitin, { t: n * 3 - 0.4 }));
    }
    return Un(...parts);
  });
}
/** Auge in der Spore, weit offen (js/story.js drückt es zum Spalt zusammen). */
function stSporeEyeArt() {
  return titlePix(40, 26, (x, y) => {
    const u = (x - 20) / 20,
      v = (y - 13) / 13,
      q = Math.abs(v) - (1 - u * u) * 0.98;
    if (q > 0) return null;
    if (q > -0.16) return { m: TITLE_RAMP.gore, v: 1 };
    const r = Math.hypot((x - 20) / 10, (y - 13) / 10.5),
      an = Math.atan2(y - 13, x - 20);
    if (Math.abs(x - 20) < 1.7 * Math.sqrt(Math.max(0, 1 - ((y - 13) / 9.5) ** 2))) return { c: '#050104' };
    if (r < 1) return { m: RAMP.fire, v: 4.6 - r * 2.6 + (vnoise(an * 9 + 30, r * 3) - 0.5) * 2.6 };
    return { m: RAMP.bone, v: 3.6 - Math.abs(u) * 2.4 - (vnoise(x * 0.5, y * 0.5) > 0.8 ? 1.4 : 0) };
  });
}

/* ---------- Game Over: der Schlund ---------- */

/** Größe der beiden Kiefer in Spielpixeln. */
const END_MAW = { w: 480, top: 190, bot: 170 };
/** Fleischkante des Oberkiefers (y von oben) bzw. des Unterkiefers (y von unten): in der Mitte flach, seitlich tief. */
const endGum = (x, up) => {
  const q = Math.abs(x - 240) / 240;
  return (up ? 13 : 12) + q ** 2.6 * (up ? 128 : 112) + (vnoise(x * 0.05 + (up ? 3 : 40), 6) - 0.5) * 12;
};
/** Zahnreihe eines Kiefers: { x Wurzel, l Länge, w halbe Breite, b Biegung zur Mitte, z Reihe (0 hinten, 1 vorn) }. */
const endTeeth = up =>
  Array.from({ length: 34 }, (_, j) => {
    const back = j % 2,
      x = (j + 0.5 + (hash(j, up ? 5 : 6) - 0.5) * 0.5) * (480 / 34),
      q = Math.abs(x - 240) / 240;
    return { x, l: (13 + q * 34) * (0.75 + hash(j, up ? 7 : 8) * 0.55) * (back ? 0.72 : 1), w: 3 + q * 4.4 + hash(j, 9) * 1.4, b: (240 - x) * 0.05, z: back ? 0 : 1 };
  });
/** Ober- (up) oder Unterkiefer: wulstiges Zahnfleisch mit Adern und Pusteln, zwei Reihen gebogener Fangzähne. */
function endMawArt(up) {
  const H = up ? END_MAW.top : END_MAW.bot,
    teeth = endTeeth(up);
  return mkSpr(480, H, (u, v) => {
    const x = (u + 1) * 240,
      py = (v + 1) * (H / 2),
      y = up ? py : H - py, // immer von der Bildkante aus gemessen
      gum = endGum(x, up),
      parts = [];
    for (const t of teeth) {
      if (Math.abs(x - t.x) > t.w + Math.abs(t.b) + 1) continue;
      const root = endGum(t.x, up) - 6,
        k = (y - root) / (t.l + 6);
      if (k < 0 || k > 1) continue;
      const half = t.w * (1 - k) ** 0.75,
        q = x - t.x - t.b * k * k;
      if (Math.abs(q) >= half) continue;
      const stain = titleFbm(x * 0.25, y * 0.12 + 5, 3) - 0.5,
        ridge = Math.abs(((q / t.w) * 3 + 9) % 1) < 0.16;
      parts.push(Pt(6 + t.z * 9 + Math.sqrt(1 - (q / half) ** 2) * half * 1.3, k < 0.2 ? RAMP.scorch : RAMP.bone, { t: -1 + t.z * 0.7 + stain * 2.6 + k * 0.7 - (ridge ? 0.7 : 0) }));
    }
    if (y < gum) {
      const n = titleFbm(x * 0.045 + 8, y * 0.06 + (up ? 0 : 30), 5) - 0.5,
        deep = gum - y, // Abstand zur Zahnfleischkante
        fold = Math.sin(deep * 0.42 + n * 9 + Math.sin(x * 0.05) * 2),
        vein = Math.abs(vnoise(x * 0.07 + 9, y * 0.09) - 0.5) < 0.03,
        pus = vnoise(x * 0.22 + 60, y * 0.22) > 0.91;
      parts.push(Pt(13 + Math.min(6, deep * 0.9) + fold * 1.6 + n * 5 + (pus ? 3 : 0), pus ? TITLE_RAMP.sick : TITLE_RAMP.gore, { t: -0.5 + fold * 0.7 + n * 2 + (vein ? 1 : 0) - Math.min(2.6, deep * 0.035) }));
    }
    return Un(...parts);
  });
}

/* ---------- Monitor mit den Punkten ---------- */

/** Größe des Monitors auf den Endbildschirmen in Spielpixeln. */
const END_FRAME = { w: 184, h: 80 };
/** Monitor: Stahlrahmen mit Warnecken und dunklem Schirm; sick = von Ranken überwuchert und gesprungen. */
function endFrameArt(sick) {
  const { w, h } = END_FRAME,
    vines = titleVines([
      { w: 4.5, p: titleCurve([[-4, 62], [8, 72], [30, 75], [52, 70], [70, 78], [92, 84]]) },
      { w: 3.6, p: titleCurve([[188, 14], [178, 24], [180, 44], [174, 60], [180, 84]]) },
      { w: 3, p: titleCurve([[-4, 20], [6, 12], [4, -4]]) },
      { w: 2.6, p: titleCurve([[120, -4], [134, 4], [150, 3], [166, 8], [186, 4]]) }
    ]);
  return mkSpr(w, h, (u, v) => {
    const x = ((u + 1) / 2) * w,
      y = ((v + 1) / 2) * h,
      cut = 6, // abgeschrägte Ecken
      cx = Math.min(x, w - x),
      cy = Math.min(y, h - y);
    const vine = sick ? vines(x, y, 14) : null;
    if (cx + cy < cut) return vine;
    const d = Math.min(cx, cy, (cx + cy - cut) * 0.7),
      n = titleFbm(x * 0.1 + (sick ? 40 : 0), y * 0.1, 4) - 0.5,
      parts = [vine];
    if (d > 7) {
      // Schirm: fast schwarz mit feinem Raster, bei Befall mit Sprüngen
      const crack = sick && titleCell(x * 0.03 + 2, y * 0.045 + 3)[1] < 0.014;
      parts.push({ h: 1, c: crack ? '#4a1a22' : Math.floor(x * 2) % 12 == 0 || Math.floor(y * 2) % 12 == 0 ? (sick ? '#14060a' : '#07131a') : sick ? '#0b0306' : '#040a0e' });
    } else {
      const corner = cx < 26 && cy < 5 && d > 1.2,
        bolt = titleBolt(x, y, x < w / 2 ? 34 : w - 34, y < h / 2 ? 3.6 : h - 3.6, 1.5);
      parts.push(bolt, Pt(d < 5.6 ? 5 + Math.min(3, d) : 9 - d, corner ? RAMP.hazard : sick ? RAMP.rust : TITLE_RAMP.gun, { t: (corner ? (Math.floor((x + y) / 4) % 2 ? -3.4 : -1.2) : sick ? -0.8 : 1.3) + n * 2.6 }));
    }
    return Un(...parts);
  });
}

/* ---------- Sieg: Landedeck ---------- */

/** Landedeck: Bildhöhe und Oberkante der beiden seitlichen Plattformen (darauf steht die Besatzung). */
const END_DECK = { h: 130, y: 44, left: 142, right: 338 };
/** Landedeck der befreiten Station: zwei Plattformen mit Geländer, Masten und Kisten, vertrocknete Ranken am Rumpf. */
function endDeckArt() {
  const D = END_DECK,
    H = D.h,
    vines = titleVines([
      { w: 5, m: RAMP.scorch, p: titleCurve([[-6, 120], [20, 96], [44, 104], [66, 84], [92, 90], [118, 72]]) },
      { w: 4, m: RAMP.scorch, p: titleCurve([[486, 104], [452, 92], [440, 72], [414, 78], [388, 62], [366, 70]]) },
      { w: 3, m: RAMP.scorch, p: titleCurve([[60, 134], [70, 112], [96, 108], [110, 120], [134, 112]]) }
    ]),
    masts = [[22, 2, 3], [34, 14, 2], [452, 0, 3], [466, 16, 2], [118, 24, 2]];
  return mkSpr(480, H, (u, v) => {
    const x = (u + 1) * 240,
      y = (v + 1) * (H / 2),
      side = x < D.left || x > D.right,
      slope = Math.max(0, Math.min(Math.abs(x - D.left), Math.abs(x - D.right))) * (side ? 0 : 0.9), // zur Mitte hin fällt der Rumpf ab
      top = side ? D.y : Math.min(D.y + 6 + slope, 96),
      n = titleFbm(x * 0.05 + 3, y * 0.07, 4) - 0.5,
      parts = [vines(x, y, 20)];
    if (y > top) {
      const d = y - top,
        row = Math.floor(d / 15),
        cut = (x + hash(row, 4) * 50) % (34 + hash(row, 6) * 18),
        seam = d % 15 < 0.6 || cut < 0.6,
        lip = side && d < 5,
        port = row > 0 && row < 5 && d % 15 > 5 && d % 15 < 9 && cut > 8 && cut < 24 && cut % 5 < 3.4;
      if (port && !parts[0]) return { h: 9, c: hash(Math.floor(x / 5), row) > 0.42 ? (hash(row, Math.floor(x / 9)) > 0.75 ? '#9cf0ff' : '#ffd98a') : '#0a0d13' };
      parts.push(lip ? Pt(16, d > 1.6 ? RAMP.hazard : RAMP.steel, { t: d > 1.6 ? (Math.floor((x + y) / 5) % 2 ? -3.4 : -1) : 1 }) : Pt(11 - (seam ? 1.6 : 0) + (cut > 26 && cut < 30 ? 2 : 0), TITLE_RAMP.gun, { t: 1.4 + n * 3 - (seam ? 1.4 : 0) - d * 0.018 }));
    }
    if (side && y > D.y - 9 && y <= D.y) {
      // Geländer: zwei Holme und Pfosten
      if (Math.abs(y - D.y + 8) < 0.6 || Math.abs(y - D.y + 4) < 0.35 || x % 12 < 0.8) parts.push(Pt(4, RAMP.steel, { t: -1 }));
    }
    for (const [mx, my, mw] of masts) if (Math.abs(x - mx) < mw / 2 && y > my && y < D.y + 1) parts.push(Pt(5, RAMP.metal, { t: Math.floor(y) % 6 < 1 ? 1 : -0.4 }));
    const dish = ell(x, y, 456, 15, 11, 6, 7);
    if (dish) parts.push(Pt(dish + 3, RAMP.steel, { t: dish > 4.8 ? -2 : -0.3 }));
    for (const [bx, bw, bh, m] of [[2, 18, 15, RAMP.rust], [372, 20, 12, RAMP.steel2], [394, 15, 18, RAMP.metal]]) {
      const b = titleBox(x, y, bx, D.y - bh, bx + bw, D.y + 1, 7, 2);
      if (b) parts.push(Pt(b + 5, m, { t: -0.8 + n * 2 - (Math.abs((x - bx) % 6) < 0.6 ? 1 : 0) }));
    }
    return Un(...parts);
  });
}

Object.assign(VISTA_MAKE, {
  stCavern: endCavernArt,
  stHeartCrack0: () => endHeartCrackArt(0),
  stHeartCrack1: () => endHeartCrackArt(1),
  stHorizon: stHorizonArt,
  stSun: stSunArt,
  stSpore: stSporeArt,
  stSporeEye: stSporeEyeArt,
  endMawTop: () => endMawArt(true),
  endMawBottom: () => endMawArt(false),
  endFrame: () => endFrameArt(false),
  endFrameSick: () => endFrameArt(true),
  endDeck: endDeckArt,
  endPlanet: () => endDeadArt('titlePlanet'),
  endLid0: () => endDeadArt('titleLid0'),
  endLid1: () => endDeadArt('titleLid1')
});
