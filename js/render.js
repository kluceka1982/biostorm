/* Biostorm · Zeichnen der Spielwelt in 480x320 Spielpixeln über die Grafik-Bühne (js/gfx.js):
   Hintergründe, Wände, Gegner, Bosse, Schüsse, Partikel, dazu Lichter und Hitzeflimmern. */
/* Die Ebenen und Wandtexturen selbst entstehen in js/backgrounds.js (layer, wallTex). */

/** Canvas-Muster der Wandtextur (wird nur bei Wechsel neu erstellt). */
function wallPat(th) {
  const src = wallTex(th);
  if (!WPAT[th] || WPAT[th].src !== src) {
    const p = WALLG.createPattern(src, 'repeat');
    WPAT[th] = { src, p, res: src._res || 1 };
  }
  return WPAT[th];
}
/**
 * Wände entstehen jedes Bild auf einer eigenen Leinwand in voller Pixeldichte (WALLC) und gehen
 * dann als Textur an die Grafikkarte. WC enthält nur die Lichtkante (eigene Pixel, daher
 * getImageData/putImageData erlaubt), WALLC das fertige Bild aus Textur und Licht.
 */
const WALL_W = LW * PXS,
  WALL_H = LH * PXS;
const WALLC = gxCanvas(WALL_W, WALL_H, () => {}),
  WALLG = WALLC.getContext('2d');
WALLC._res = PXS;
WALLG.imageSmoothingEnabled = false;
const WC = gxCanvas(WALL_W, WALL_H, () => {}),
  WG = WC.getContext('2d'),
  WD = WG.createImageData(WALL_W, WALL_H);
/** Zeichnet die Wände: Textur in Wandform, darüber Fase, Licht und leuchtende Kante. */
function drawWalls() {
  if (WK <= 0.01 && !bossWall()) return; // Bossarena ohne Wände, außer der Boss rückt eigene heran
  const d = WD.data,
    th = PAL.th,
    rim = rgbOf(PAL.rim).map(c => (c * 0.75) | 0),
    sl = Math.floor(SC / 2),
    ws = [[], []],
    sp = []; // Spaltwand aus dem Levelbau (js/terrain.js): je Zeile [links, rechts] in feinen Pixeln oder null
  d.fill(0);
  let anySpine = false;
  // Wandbreite je feiner Bildzeile (wallL/wallR rechnen in Logik-Koordinaten 960x640)
  for (let y = 0; y < WALL_H; y++) {
    const ly = (y * 2) / PXS,
      s = terSpineAt(ly);
    ws[0][y] = (wallL(ly) / 2) * PXS;
    ws[1][y] = (wallR(ly) / 2) * PXS;
    sp[y] = s && [(s[0] / 2) * PXS, (s[1] / 2) * PXS];
    if (s) anySpine = true;
  }
  // 1. Textur in Wandform: Umriss als Pfad, Muster hineinfüllen
  WALLG.setTransform(1, 0, 0, 1, 0, 0);
  WALLG.clearRect(0, 0, WALL_W, WALL_H);
  WALLG.save();
  WALLG.beginPath();
  for (const s of [0, 1]) {
    WALLG.moveTo(s ? WALL_W : 0, -1);
    for (let y = 0; y < WALL_H; y++) WALLG.lineTo(s ? WALL_W - ws[s][y] : ws[s][y], y);
    WALLG.lineTo(s ? WALL_W : 0, WALL_H + 1);
    WALLG.closePath();
  }
  // Spaltwand: eine Zeile je feinem Pixel als schmales Rechteck in denselben Umriss
  if (anySpine) for (let y = 0; y < WALL_H; y++) if (sp[y]) WALLG.rect(sp[y][0], y, sp[y][1] - sp[y][0], 1);
  WALLG.clip();
  const pat = wallPat(th),
    k = PXS / pat.res; // Kachel so vergrößern, dass ein Texturpixel ein Spielpixel deckt
  try {
    pat.p.setTransform(new DOMMatrix([k, 0, 0, k, 0, sl * PXS]));
  } catch (e) {}
  WALLG.fillStyle = pat.p;
  WALLG.fillRect(0, 0, WALL_W, WALL_H);
  WALLG.restore();
  // 2. Licht und Kante pro feinem Pixel: helle Fase oben links, Schatten in der Tiefe, leuchtende Kante
  const rimW = 1.5, // Dicke der Leuchtkante in feinen Pixeln
    bevW = 6 * PXS; // Breite der Fase
  /**
   * Schattiert ein feines Wandpixel (x, y). t = Abstand zur Kante in feinen Pixeln, s = Blickrichtung der Kante
   * (0: Kante zeigt nach rechts wie bei der linken Wand, 1: nach links), slope = Steigung der Kante (für das Licht).
   */
  const shade = (x, y, t, s, slope) => {
    const o = (y * WALL_W + x) * 4;
    if (t < rimW) {
      d[o] = rim[0];
      d[o + 1] = rim[1];
      d[o + 2] = rim[2];
      d[o + 3] = 255;
      return;
    }
    const bev = t < bevW ? 1 - t / bevW : 0,
      nx = (s ? -1 : 1) * bev,
      ny = -slope * 0.6,
      sh = (nx * -0.5 + ny * -0.62 + 0.6) / Math.hypot(nx, ny, 1) - 0.6 + BAY[(y & 3) * 4 + (x & 3)] * 0.08;
    if (sh > 0.04) {
      d[o] = d[o + 1] = d[o + 2] = 255;
      d[o + 3] = Math.min(150, sh * 260);
    } else {
      d[o] = d[o + 1] = d[o + 2] = 0;
      d[o + 3] = clamp(-sh * 200 + Math.min(t / PXS, 20) * 1.6, 0, 120);
    }
  };
  for (let y = 0; y < WALL_H; y++) {
    for (const s of [0, 1]) {
      const w = ws[s][y];
      if (w < 1) continue;
      // Steigung der Wand (für das Licht): Breitenänderung über zwei Spielpixel
      const back = y > 2 * PXS - 1 ? ws[s][y - 2 * PXS] : w,
        slope = ((w - back) / PXS) * 0.5;
      for (let i = 0; i < Math.ceil(w); i++) shade(s ? WALL_W - 1 - i : i, y, w - i, s, slope);
    }
    // Spaltwand: linke Hälfte schaut nach links (wie die rechte Wand), rechte Hälfte nach rechts
    const q = sp[y];
    if (!q) continue;
    const qb = (y > 2 * PXS - 1 && sp[y - 2 * PXS]) || q,
      slopeL = ((qb[0] - q[0]) / PXS) * 0.5,
      slopeR = ((q[1] - qb[1]) / PXS) * 0.5,
      mid = (q[0] + q[1]) / 2;
    for (let x = Math.max(0, Math.floor(q[0])); x < Math.min(WALL_W, Math.ceil(q[1])); x++)
      if (x + 0.5 < mid) shade(x, y, x + 1 - q[0], 1, slopeL);
      else shade(x, y, q[1] - x, 0, slopeR);
  }
  WG.putImageData(WD, 0, 0);
  WALLG.drawImage(WC, 0, 0);
  // 3. Als Textur auf die Bühne (wird jedes Bild neu hochgeladen)
  gxImg(WALLC, 0, 0, { dyn: true });
  // Die Leuchtkante strahlt ein wenig in den Gang (ein paar weiche Lichter entlang der Kante)
  if (GX.modern)
    for (let y = 8; y < LH; y += 40)
      for (const s of [0, 1]) {
        const w = ws[s][y * PXS] / PXS;
        if (w > 2) gxGlow(s ? LW - w : w, y, 26, PAL.rim, 0.07);
      }
  // Auch die Kanten der Spaltwand strahlen
  if (GX.modern && anySpine)
    for (let y = 8; y < LH; y += 40) {
      const q = sp[y * PXS];
      if (q) for (const e of q) gxGlow(e / PXS, y, 22, PAL.rim, 0.07);
    }
}

/* ---------- Zeichenhelfer ---------- */
/** Logik-Koordinate (960x640) in Spielpixel (480x320), auf das feine Raster gerundet. */
const lx = v => Math.round((v / 2) * PXS) / PXS;
/** Rundet einen Spielpixel-Wert auf das feine Raster. */
const snap = v => Math.round(v * PXS) / PXS;
/** Zeichnet Sprite s bei (x, y) in Logik-Koordinaten. Optionen: sh Schattenabstand, fl Treffer-Blitz, flip spiegeln. */
function spr(s, x, y, o = {}) {
  const X = lx(x) - (s.w >> 1),
    Y = lx(y) - (s.h >> 1);
  if (o.sh) gxImg(s.sh, X + o.sh, Y + o.sh + 3);
  gxImg(s.img, X, Y, { flip: o.flip, tint: o.tint }); // tint = Lackierung der Spielerschiffe
  if (o.fl && ((tt * 30) | 0) % 2) gxImg(s.wh, X, Y, { a: 0.65, flip: o.flip });
}
/** Zeichnet eine Ebene endlos vertikal gekachelt mit Versatz off. */
function drawStrip(img, off) {
  const t = gxTex(img);
  if (!t) return;
  const h = t.height,
    o = snap(((off % h) + h) % h);
  // Waagerecht kacheln, falls die Ebene schmaler als die Welt ist (z. B. alte 240er-Dateien)
  for (let x = 0; x < LW; x += t.width) {
    gxImg(img, x, o - h);
    gxImg(img, x, o);
  }
}
/** Hintergrund: Farbverlauf, Sterne, Parallax-Ebenen mit Nebel dazwischen. */
function drawBG() {
  gxGradRect('v', 0, 0, LW, LH, [
    [0, PAL.space[1]],
    [1, PAL.space[0]]
  ]);
  for (const s of STARS) {
    const y = snap(((s.y + SC * s.z * 0.3) % (H + 10)) / 2),
      x = lx(s.x);
    // Nahe Sterne funkeln leicht
    const tw = s.z > 0.8 ? 0.75 + 0.25 * Math.sin(tt * 3 + s.x) : 1;
    gxRect(x, y, s.z > 0.8 ? 1 : 0.5, s.z > 0.8 ? 1 : 0.5, s.z > 0.8 ? '#c9d4e2' : s.z > 0.5 ? '#56647a' : '#232b38', tw);
    if (s.z > 0.9) gxGlow(x + 0.5, y + 0.5, 5, '#9fc8ff', 0.25 * tw);
  }
  // Ferne und mittlere Ebene liegen als gekippter Mode-7-Boden unter dem Level (js/mode7.js)
  m7UpdateCamera();
  m7Layer('far', 0.22);
  gxRect(0, 0, LW, LH, '#000', 0.45);
  m7Layer('mid', 0.5);
  m7Fog();
  gxRect(0, 0, LW, LH, '#000', 0.18);
}
/** Triebwerksflamme (fein, flackernd): weißer Kern, Farbe, dunkles Ende. x/y in Spielpixeln. */
function flame(x, y, c, n) {
  for (let j = 0; j < n; j++) {
    const l = 2 + ((Math.random() * 3) | 0),
      q = 1 / PXS; // ein feines Pixel
    gxRect(x, y, 1, 1, '#ffffff');
    gxRect(x, y + 1, 1, l, c);
    // Ende der Flamme schmaler und dunkler
    gxRect(x + q / 2, y + 1 + l, 1 - q, 1, shade(c, -0.5));
  }
}
/** Zeichnet Spielerschiff i, Neigung dx (-1..1) wählt den Frame. fl Blitz, rf Dauerfeuer (hellere Flammen). */
function drawShipAt(i, x, y, dx, fl, rf) {
  const f = clamp(Math.round((dx + 1) * 2), 0, 4),
    s = shipSprites(i)[f], // Schiffsform aus dem Hangar (js/meta.js), Werksform = SP.ship0/ship1
    paint = shipPaint(i), // Lackierung aus dem Hangar (js/meta.js)
    acc = paint.acc || (i ? '#ffb02e' : '#38e8ff'),
    eng = shipEngines(i), // Düsen der Form
    bx = lx(x),
    by = lx(y);
  for (const ox of eng.xs) {
    flame(bx + ox, by + eng.y, rf ? '#ffffff' : acc, 1);
    if (rf) flame(bx + ox, by + eng.y + 3, acc, 1);
    // Licht des Triebwerks, flackert mit
    gxGlow(bx + ox + 0.5, by + eng.y + 3, rf ? 11 : 8, acc, 0.5 + Math.random() * 0.25);
  }
  // Heiße Abgase lassen die Luft hinter dem Schiff flimmern
  gxHeat(bx, by + 18, 12, 0.5);
  spr(s, x, y, { sh: 6, fl, tint: paint.tint });
}
/**
 * Rettungskapsel eines ausgeschiedenen Piloten (nur zu zweit): pulsierender Kern in seiner Farbe
 * und ein Ring, der sich füllt, solange der Partner daneben fliegt (js/player.js, updCapsule).
 */
function drawCapsule(p) {
  const x = lx(p.cx),
    y = lx(p.cy),
    pulse = 0.6 + 0.4 * Math.sin(tt * 5);
  gxCircle(x, y, 5, shade(p.c, -0.5));
  gxCircle(x, y, 3, p.c, pulse);
  gxCircle(x - 1, y - 1, 1, '#ffffff', pulse);
  gxGlow(x, y, 20, p.c, 0.45 * pulse);
  // Fortschritt als Punkte auf einem Kreis (Radius = halbe Rettungsreichweite in Spielpixeln)
  const n = 24,
    r = REVIVE_DIST / 2,
    done = Math.floor((p.rev / REVIVE_TIME) * n);
  for (let j = 0; j < n; j++) {
    const a = (j / n) * TAU - Math.PI / 2;
    gxRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r), 1, 1, j < done ? p.c : '#2a3440', j < done ? 1 : 0.6);
  }
}
/** Pulsbomben-Druckwelle: heller Ring, der sich in 0,6 s bis zur Reichweite ausdehnt. */
function drawBombWave(f) {
  const k = f.t / 0.6,
    r = (BOMB_RANGE / 2) * (0.15 + 0.85 * k);
  gxRing(lx(f.x), lx(f.y), r, r, '#cdb8ff', 1 - k);
  gxRing(lx(f.x), lx(f.y), r * 0.8, r * 0.8, f.c, (1 - k) * 0.6);
  if (GX.modern) gxWave(lx(f.x), lx(f.y), f.t, 1.4);
}
/** Zeichnet Spieler p mit Drohnen; blinkt kurz nach dem Wiedereinstieg. */
function drawPlayer(p) {
  if (p.out && G.n > 1) return drawCapsule(p);
  if (!alive(p)) return;
  fbDrawShield(p); // Schildblase, solange unverwundbar (js/feedback.js), auch in den Blink-Lücken
  if (p.inv > 0.5 && ((tt * 16) | 0) % 2) return;
  for (let j = 0; j < p.drone; j++) {
    const a = p.da + j * Math.PI,
      ox = lx(p.x + Math.cos(a) * 30),
      oy = lx(p.y + Math.sin(a) * 16);
    gxRect(ox - 1, oy, 3, 1, shade(p.c, -0.45));
    gxRect(ox, oy - 1, 1, 3, shade(p.c, -0.45));
    gxRect(ox, oy, 1, 1, p.c);
    gxGlow(ox + 0.5, oy + 0.5, 6, p.c, 0.45);
  }
  // Trudeln in der Bonus-Etappe: das Schiff dreht sich um sich selbst (js/bonus.js)
  const spin = p.stun > 0;
  if (spin) gxGroup({ x: lx(p.x), y: lx(p.y), px: lx(p.x), py: lx(p.y), rot: p.stun * 14 });
  // Aufblitzen: kurzer Blitz vom Gastgeber (p.hf) plus mehrmaliges Blinken nach Treffern (js/feedback.js)
  drawShipAt(p.i, p.x, p.y, p.dx || 0, p.hf > 0 || fbShipFlash(p.i), p.rapid > 0);
  if (spin) gxEndGroup();
  // Trefferzone sichtbar machen, sobald eine Gegnerkugel nahe kommt (nur der Kern zählt, siehe HIT_CORE)
  let near = 1e9;
  for (const b of G.eb) near = Math.min(near, (b.x - p.x) ** 2 + (b.y - p.y) ** 2);
  if (near < 120 * 120) {
    const a = 1 - Math.sqrt(near) / 120;
    gxCircle(lx(p.x), lx(p.y), HIT_CORE / 2, '#ffffff', 0.5 + a * 0.5);
    gxGlow(lx(p.x), lx(p.y), 6, p.c, a * 0.6);
  }
}
/** Sprite-Variante je Thema: B Bio, M Mech. */
const skin = () => (PAL.th == 'mech' || PAL.th == 'grave' ? 'M' : 'B'); // Grundgegner: Metall im Wrackfeld
/** Zeichnet einen Gegner je nach Typ. */
function drawEnemy(e) {
  if (e.hid) return;
  const sk = skin(),
    fl = e.flash > 0;
  // Elite-Gegner: goldener Lichthof · unter Schild: blasse Blase (Schildträger, js/sector.js)
  if (e.elite) gxGlow(lx(e.x), lx(e.y), 16, '#ffd25e', 0.45 + 0.2 * Math.sin(tt * 6));
  if (e.shielded) gxCircle(lx(e.x), lx(e.y), e.r / 2 + 4, '#7fd8ff', 0.18);
  switch (e.k) {
    case 'seg':
      spr(nestSpr(e.head ? 'head' : 'seg', sk), e.x, e.y, { sh: 5, fl });
      nestFx(e, lx(e.x), lx(e.y)); // eklige Zusätze nur im Brutnest/Kern (js/nestart.js)
      abyssFx(e, lx(e.x), lx(e.y)); // Tiefsee-Zusätze nur im Tiefenschlund (js/abyssart.js)
      rimeFx(e, lx(e.x), lx(e.y)); // Reifatem der Erfrorenen nur im Frostschweif (js/rimeart.js)
      smeltFx(e, lx(e.x), lx(e.y)); // Glut der Schmiededämonen nur in der Glutschmiede (js/smeltart.js)
      kerbFx(e, lx(e.x), lx(e.y)); // Linsen der Kettenhunde nur in der Station Kerberos (js/kerbart.js)
      masqFx(e, lx(e.x), lx(e.y)); // glühende Augenschlitze der Maskenträger nur in der Trugbild-Bastion (js/masqart.js)
      break;
    case 'spore':
      spr(nestSpr('spore', sk), e.x, e.y, { sh: 5, fl });
      if (abyssOn()) abyssFx(e, lx(e.x), lx(e.y)); // türkises Glimmen statt des grünen Lichthofs
      else if (rimeOn()) rimeFx(e, lx(e.x), lx(e.y)); // kalter Reifschimmer
      else if (spagOn()) spagFx(e, lx(e.x), lx(e.y)); // Gezeitenfäden und glimmendes Auge (js/spagart.js)
      else if (kerbOn()) kerbFx(e, lx(e.x), lx(e.y)); // pulsierendes Linsentrio der Rotordrohne
      else if (masqOn()) masqFx(e, lx(e.x), lx(e.y)); // Augenglimmen und Bildfehler der Maskenträger
      else if (howlOn()) howlFx(e, lx(e.x), lx(e.y)); // Kehle der Schreispore glüht im Takt (js/howlart.js)
      else gxGlow(lx(e.x), lx(e.y), 8, sk == 'B' ? '#c6ff5e' : '#ff3b30', 0.3);
      break;
    case 'mini':
      spr(nestSpr('mini', sk), e.x, e.y, { sh: 4, fl });
      spagFx(e, lx(e.x), lx(e.y));
      cryptFx(e, lx(e.x), lx(e.y)); // Bindenrest der kleinen Gebundenen nur in der Vorläufergruft (js/cryptart.js)
      howlFx(e, lx(e.x), lx(e.y));
      break;
    case 'jelly': {
      if (sk == 'B' && !rimeOn()) {
        // Tentakel (im Frostschweif hängen stattdessen Eiszapfen, rimeFx): fein gestufte Pixelreihen, die sich wellen
        // Tiefsee: dunkler; Glutschmiede: Schlackefäden, oben heiß, unten erkaltet; Singularität: violett bis schwarz
        // Sonnenkorona: Knochenfäden, unten zu Gold geschmolzen
        const tc = abyssOn()
          ? ABYSS_COL.tent
          : smeltOn()
            ? SMELT_COL.tent
            : spagOn()
              ? SPAG_COL.tent
              : masqOn()
                ? MASQ_COL.tent // Kabelschleier der Maskenträger
                : howlOn()
                  ? HOWL_COL.tent // Echogrotte: bleiche Fangfäden der Schreiqualle (js/howlart.js)
                  : glareOn()
                    ? GLARE_COL.tent // Knochenfäden der Geblendeten
                    : ['#55367d', '#342052', '#1d1030'];
        for (let k = -2; k <= 2; k++)
          for (let j = 0; j < 18; j++) {
            const jj = j / 2,
              x = snap(lx(e.x) + k * 3 + Math.sin(e.t * 4 + k + jj * 0.5) * 1.5 * (jj / 4)),
              y = lx(e.y) + 1 + jj;
            gxRect(x, y, 0.5, 0.5, tc[j < 6 ? 0 : j < 12 ? 1 : 2]);
          }
        if (!abyssOn() && !smeltOn() && !spagOn() && !howlOn() && !glareOn()) gxGlow(lx(e.x), lx(e.y), 12, '#e7b8ff', 0.25); // dort leuchtet nur das Innere
      } else if (sk != 'B') {
        flame(lx(e.x) - 5, lx(e.y) - 8, '#ff4a2a', 1);
        flame(lx(e.x) + 4, lx(e.y) - 8, '#ff4a2a', 1);
        gxGlow(lx(e.x), lx(e.y) - 6, 10, '#ff4a2a', 0.4);
      }
      spr(nestSpr('jelly', sk), e.x, e.y, { sh: 7, fl });
      nestFx(e, lx(e.x), lx(e.y));
      abyssFx(e, lx(e.x), lx(e.y));
      rimeFx(e, lx(e.x), lx(e.y));
      smeltFx(e, lx(e.x), lx(e.y));
      hulkFx(e, lx(e.x), lx(e.y)); // Lichter, Lecks und Funken der Wiedergänger nur im Schiffsfriedhof (js/hulkart.js)
      spagFx(e, lx(e.x), lx(e.y));
      kerbFx(e, lx(e.x), lx(e.y));
      masqFx(e, lx(e.x), lx(e.y));
      howlFx(e, lx(e.x), lx(e.y)); // Kehlen und Schallringe der Schreier nur in der Echogrotte (js/howlart.js)
      glareFx(e, lx(e.x), lx(e.y)); // Goldtränen und Heiligenschein der Geblendeten nur in der Sonnenkorona (js/glareart.js)
      break;
    }
    case 'dart': {
      const k = ((Math.round((e.ang / TAU) * 16) % 16) + 16) % 16;
      if (sk == 'M') {
        const bx = lx(e.x) - Math.round(Math.cos(e.ang) * 6),
          by = lx(e.y) - Math.round(Math.sin(e.ang) * 6);
        gxRect(bx, by, 2, 2, '#ffc24a');
        gxGlow(bx + 1, by + 1, 9, '#ff9a3a', 0.6);
      }
      spr(nestSpr('dart', sk)[k], e.x, e.y, { sh: 6, fl });
      smeltFx(e, lx(e.x), lx(e.y));
      spagFx(e, lx(e.x), lx(e.y));
      cryptFx(e, lx(e.x), lx(e.y));
      howlFx(e, lx(e.x), lx(e.y));
      break;
    }
    case 'barn': {
      spr(nestSpr('barn', sk), e.x, e.y, { fl, flip: e.side == 1 });
      const p = target(e.x, e.y),
        a = Math.atan2(p.y - e.y, p.x - e.x),
        ex = lx(e.x) + (e.side ? -2 : 2),
        ey = lx(e.y);
      if (sk == 'M') {
        // Geschützrohr zeigt auf den nächsten Spieler
        gxLine(ex + 0.5, ey + 0.5, ex + 0.5 + Math.cos(a) * 7, ey + 0.5 + Math.sin(a) * 7, 2, '#9aaac0');
        gxRect(ex, ey, 1, 1, '#ff3b30');
        gxGlow(ex + 0.5, ey + 0.5, 5, '#ff3b30', 0.5);
      } else if (nestOn()) {
        nestBarnEye(ex, ey, a); // blutunterlaufenes Auge mit gelber Iris (js/nestart.js)
      } else {
        // Auge mit Pupille, die dem Spieler folgt
        gxRect(ex - 2, ey - 2, 4, 4, '#ddd0b0');
        gxRect(ex - 1 + Math.round(Math.cos(a)), ey - 1 + Math.round(Math.sin(a)), 2, 2, '#2a0505');
      }
      break;
    }
    case 'split':
      spr(nestSpr('split', sk), e.x, e.y, { sh: 8, fl });
      nestFx(e, lx(e.x), lx(e.y));
      abyssFx(e, lx(e.x), lx(e.y));
      rimeFx(e, lx(e.x), lx(e.y));
      smeltFx(e, lx(e.x), lx(e.y));
      hulkFx(e, lx(e.x), lx(e.y));
      spagFx(e, lx(e.x), lx(e.y));
      kerbFx(e, lx(e.x), lx(e.y));
      cryptFx(e, lx(e.x), lx(e.y)); // Bindenenden und Seelenfunken der Gebundenen (js/cryptart.js)
      masqFx(e, lx(e.x), lx(e.y));
      howlFx(e, lx(e.x), lx(e.y)); // Kehlen und Schallringe der Schreier nur in der Echogrotte (js/howlart.js)
      glareFx(e, lx(e.x), lx(e.y));
      break;
    default:
      drawSectorEnemy(e); // neue Arten der Sektoren
  }
}
/** Zeichnet einen Strang/Schlauch aus Segmenten (Nährstränge, Kühlschläuche). */
function chain(pts, s, dead, pulse) {
  const P = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const [a, b] = [pts[k], pts[k + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.ceil(l / 10));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  P.push(pts[pts.length - 1]);
  P.forEach(([x, y]) => {
    spr(s, x, y);
    if (dead) {
      // Abgestorben: zweimal abgedunkelt
      const X = lx(x) - (s.w >> 1),
        Y = lx(y) - (s.h >> 1);
      gxImg(s.sh, X, Y);
      gxImg(s.sh, X, Y);
    }
  });
  if (pulse && !dead) {
    // Leuchtender Impuls läuft den Strang entlang zum Boss
    const k = Math.floor(((tt * 1.2) % 1) * P.length),
      q = P[P.length - 1 - k];
    if (q) {
      gxRect(lx(q[0]) - 1, lx(q[1]) - 1, 3, 3, pulse);
      gxGlow(lx(q[0]), lx(q[1]), 10, pulse, 0.7);
    }
  }
}
/** Zielmarkierung um Spieler p (Bastion-7). */
function reticle(p, c) {
  if (BSHOW.pass) return; // Schatten und Leuchtüberzug des Bosses (js/bossshow.js) zeigen keine Zielmarken
  const x = lx(p.x),
    y = lx(p.y),
    r = 12 + (((tt * 8) | 0) % 2);
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ]) {
    gxRect(x + sx * r - (sx > 0 ? 2 : 0), y + sy * r, 3, 1, c);
    gxRect(x + sx * r, y + sy * r - (sy > 0 ? 2 : 0), 1, 3, c);
  }
  gxGlow(x, y, r + 6, c, 0.15);
}
/** Zeichnet den Boss: verteilt auf eine Funktion je Bosstyp, dazu Wut-Rauch für alle. */
function drawBoss(b) {
  if (b.k == 'mother') drawMother(b);
  else if (b.k == 'levi') drawLevi(b);
  else if (b.k == 'bastion') drawBastion(b);
  else if (BOSS_EXT[b.k]) BOSS_EXT[b.k].draw(b); // Schwarmherz (js/heart.js), Kryokoloss, Totenadmiral
  // Wut-Phase: die Luft flimmert (der rote Qualm kommt aus pfxBossAmbient in js/particles.js)
  if (b.rage && !b.dying) gxHeat(lx(b.x), lx(b.y) - 20, 70, 0.8);
}

/** Weißes Aufblitzen in der Wut-Phase: alle 0,8 s kurz. */
const rageBlink = b => b.rage && (tt * 1.25) % 1 < 0.08;

/**
 * Mutterkern: hängende Ranken, Nährstränge mit Knoten, pochender Körper mit Ekel-Teilen (drawMotherGore),
 * Lid oder offenes Auge mit Schleimfäden, Laserblick.
 */
function drawMother(b) {
  const C = BOSS_CFG.mother,
    fl = b.flash > 0 || rageBlink(b),
    ey = b.y + C.eyeDy;
  for (const v of b.parts) {
    const e = veinEnd(b, v);
    chain(
      [
        [v.ax, v.ay],
        [v.x, v.y],
        [e.x, e.y]
      ],
      SP.armB,
      !v.alive,
      '#c6ff5e'
    );
    if (v.alive) {
      spr(SP.nodeB, v.x, v.y + Math.sin(tt * 6 + v.i) * 1.5, { fl: v.flash > 0, sh: 5 });
      gxGlow(lx(v.x), lx(v.y), 14, '#c6ff5e', 0.35 + 0.15 * Math.sin(tt * 6 + v.i));
    }
  }
  // Körper pocht im Doppelschlag (wütend schneller) und wird dabei etwas breiter und höher
  const beat = motherThrob(b),
    bw = SP.bossB.w + beat * 3,
    bh = SP.bossB.h + beat * 2,
    X = lx(b.x),
    Y = lx(b.y);
  drawMotherTendrils(b, X, Y);
  gxImg(SP.bossB.sh, X - bw / 2 + 10, Y - bh / 2 + 13, { w: bw, h: bh });
  gxImg(SP.bossB.img, X - bw / 2, Y - bh / 2, { w: bw, h: bh });
  drawMotherGore(b, X, Y, beat);
  if (b.open > 0 || b.dying) {
    // Offenes Auge: Iris blickt zum Laserziel bzw. zum nächsten Spieler, Pupille als Schlitz
    spr(SP.sclera, b.x, ey, { fl });
    const t = b.beam ? { x: b.beam.tx, y: b.beam.ty } : target(b.x, b.y),
      a = Math.atan2(t.y - b.y, t.x - b.x),
      ix = b.x + Math.cos(a) * 10,
      iy = ey + Math.sin(a) * 6;
    spr(SP.iris, ix, iy);
    gxRect(lx(ix), lx(iy) - 3, 1, b.dying ? 2 : 7, '#120008');
    gxGlow(lx(ix), lx(iy), 16, '#ffe08a', 0.3); // schwächer, damit das blutunterlaufene Auge sichtbar bleibt
    drawMotherMucus(b, X, lx(ey));
  } else {
    spr(SP.shellB, b.x, ey, { fl });
    // Das Lid zuckt im Takt, aus der Naht quillt Schleim und tropft
    const seamY = lx(ey) + 0.5,
      cyc = (tt * 0.5) % 1;
    gxLine(X - 12, seamY, X + 12, seamY, 1, '#e8ff9a', 0.35 + beat * 0.5);
    if (cyc < 0.75) gxLine(X + 4, seamY, X + 4, seamY + 1 + cyc * 8, 0.6, '#c8e070', 0.85);
    gxCircle(X + 4, seamY + (cyc < 0.75 ? 1 + cyc * 8 : 7 + (cyc - 0.75) * 60), 0.9, '#c8e070', cyc < 0.75 ? 0.9 : 1 - (cyc - 0.75) * 4);
  }
  if (b.beam) drawMotherBeam(b, ey);
}

/** Doppelschlag des Mutterkerns (0..1): zwei kurze Pochstöße, dann Ruhe; wütend und offen schneller. */
function motherThrob(b) {
  const per = b.rage ? 0.7 : b.open > 0 ? 0.9 : 1.3,
    c = (tt / per) % 1;
  return c < 0.3 ? Math.max(0, Math.sin((c / 0.3) * Math.PI * 2)) : 0;
}

/**
 * Hängende Ranken unter dem Körper (vor dem Körper gezeichnet, er liegt darüber): weiche, sich windende
 * Fleischfäden mit dunklem Rand und hellen Saugnäpfen an der Spitze. X, Y Körpermitte in Spielpixeln.
 */
function drawMotherTendrils(b, X, Y) {
  MOTHER_GORE.tendril.forEach(([u, v, lean], i) => {
    let x = X + u * 58,
      y = Y + v * 48;
    const len = 9; // Glieder je Ranke
    for (let j = 0; j < len; j++) {
      const k = j / len,
        sway = Math.sin(tt * 2.2 + i * 1.7 + j * 0.6) * (1 + k * 3),
        nx = x + lean * 2.2 + sway * 0.6,
        ny = y + 2.6,
        w = 3.2 * (1 - k * 0.7);
      gxLine(x, y, nx, ny, w + 1.2, '#14040a', 1);
      gxLine(x, y, nx, ny, w, j % 3 == 1 ? '#5a2440' : '#83304a', 1);
      x = nx;
      y = ny;
    }
    gxCircle(x, y, 1.4, '#e29a9f', 0.9); // Saugnapf an der Spitze
  });
}

/**
 * Ekel-Teile auf dem Körper (ändert keinen Zustand): pochende Adern zum Auge, Larven, die sich unter den
 * durchscheinenden Häuten winden, gelbe Pusteln, die anschwellen, Schleimfäden mit Tropfen, nasse Glanzpunkte.
 * Alles aus festen Formen, damit es auch bei Grafik "Klassisch" trägt; Licht nur zusätzlich.
 */
function drawMotherGore(b, X, Y, beat) {
  const P = (u, v) => [X + u * 58, Y + v * 48],
    hot = b.open > 0; // offen: Adern glühen, Eiter wird heller
  // Adern pumpen: dunkle Stränge von außen zur Augenmulde, beim Pochen schwellen sie rot an
  for (let j = 0; j < 6; j++) {
    const a = 0.4 + j * 1.05,
      [x0, y0] = P(Math.cos(a) * 0.86, Math.sin(a) * 0.82),
      [x1, y1] = P(Math.cos(a) * 0.5, 0.05 + Math.sin(a) * 0.42),
      mx = (x0 + x1) / 2 + Math.sin(j * 2.7) * 3,
      my = (y0 + y1) / 2 + Math.cos(j * 1.9) * 2,
      w = 0.9 + beat * 0.8,
      col = hot ? '#c43a2a' : beat > 0.3 ? '#8a1a2a' : '#3a0814';
    gxLine(x0, y0, mx, my, w, col, 0.9);
    gxLine(mx, my, x1, y1, w * 0.8, col, 0.9);
    if (hot || beat > 0.5) gxGlowLine(x0, y0, x1, y1, 1, '#ff4a3a', 0.25 + beat * 0.3);
  }
  // Larvennester: trübe Häute, darunter winden sich Larven im Kreis
  MOTHER_GORE.pocket.forEach(([u, v, rr], i) => {
    const [cx, cy] = P(u, v),
      R = rr * 52;
    gxCircle(cx, cy, R * 0.8, hot ? '#c8b050' : '#8a8a3a', 0.35 + beat * 0.15);
    for (let j = 0; j < 3; j++) {
      const a = tt * (0.9 + j * 0.4) + i * 2 + j * 2.1,
        x = cx + Math.cos(a) * R * 0.45,
        y = cy + Math.sin(a * 1.3) * R * 0.35,
        bend = Math.sin(tt * 7 + j + i) * 0.9;
      gxCircle(x, y, 1.3, '#1a0a08', 0.85);
      gxCircle(x + 1.3, y + bend * 0.7, 1.05, '#1a0a08', 0.85);
      gxCircle(x + 2.3, y + bend * 1.4, 0.7, '#1a0a08', 0.85);
    }
    gxCircle(cx - R * 0.35, cy - R * 0.4, 0.8, '#fff4d0', 0.7); // Glanz auf der nassen Haut
  });
  // Pusteln: gelbe Eiterbläschen mit dunklem Hof, schwellen nacheinander an
  MOTHER_GORE.pus.forEach(([u, v, pr], i) => {
    const [x, y] = P(u, v),
      sw = Math.max(0, Math.sin(tt * 1.1 + i * 2.3)),
      r = pr * (1 + sw * 0.45);
    gxCircle(x, y, r + 0.8, '#3a0e1c', 1);
    gxCircle(x, y, r, hot ? '#fff2a0' : '#c8b84a', 1);
    gxCircle(x - r * 0.35, y - r * 0.35, Math.max(0.4, r * 0.35), '#fffbe0', 0.8);
  });
  // Schleimfäden: ziehen sich lang, bis ein Tropfen abreißt und fällt
  MOTHER_GORE.drip.forEach(([u, v], i) => {
    const [x, y] = P(u, v),
      cyc = (tt * 0.45 + i * 0.37) % 1,
      slime = hot ? '#e8ff9a' : '#a8c060';
    if (cyc < 0.7) {
      const len = 2 + (cyc / 0.7) * 9;
      gxLine(x, y, x + Math.sin(tt * 2 + i) * 0.6, y + len, 0.7, slime, 0.8);
      gxCircle(x, y + len, 0.8 + cyc, slime, 0.9);
    } else {
      const fall = (cyc - 0.7) / 0.3;
      gxCircle(x, y + 11 + fall * 26, 1.2, slime, 0.9 * (1 - fall));
    }
  });
  // Nasse Glanzpunkte oben links (Licht von links oben)
  for (const [u, v, r] of [
    [-0.5, -0.5, 1.6],
    [-0.62, -0.32, 0.9],
    [-0.28, -0.68, 1]
  ]) {
    const [x, y] = P(u, v);
    gxCircle(x, y, r, '#ffe8e0', 0.55);
  }
}

/**
 * Offenes Auge: zähe Schleimfäden spannen sich über die Öffnung, dehnen sich und reißen nacheinander,
 * wachsen dann neu. X, ey Augenmitte in Spielpixeln.
 */
function drawMotherMucus(b, X, ey) {
  for (let j = 0; j < 3; j++) {
    const cyc = (tt * 0.35 + j * 0.33) % 1,
      x = X - 13 + j * 12 + Math.sin(j * 4.1) * 2,
      top = ey - 10,
      bot = ey + 11;
    if (cyc < 0.65) {
      // Gespannter Faden: wird in der Mitte dünner und hängt durch
      const sag = cyc * 4,
        midY = (top + bot) / 2 + sag;
      gxLine(x, top, x + 1, midY, 0.8 - cyc * 0.4, '#d8f080', 0.75);
      gxLine(x + 1, midY, x, bot, 0.8 - cyc * 0.4, '#d8f080', 0.75);
      gxCircle(x + 1, midY, 0.8, '#d8f080', 0.8);
    } else {
      // Gerissen: zwei Enden schnellen zurück und hängen
      const k = (cyc - 0.65) / 0.35,
        l = 6 * (1 - k);
      gxLine(x, top, x, top + l, 0.6, '#d8f080', 0.7 * (1 - k));
      gxLine(x, bot, x, bot - l * 0.6, 0.6, '#d8f080', 0.7 * (1 - k));
    }
  }
}

/** Laserblick: beim Aufladen gestrichelte rote Linie und Zielmarkierung, dann grüner Strahl. */
function drawMotherBeam(b, ey) {
  const bm = b.beam,
    ox = lx(b.x),
    oy = lx(ey),
    dx = bm.tx - b.x,
    dy = bm.ty - ey,
    dl = Math.hypot(dx, dy) || 1,
    ux = dx / dl,
    uy = dy / dl,
    ex = ox + ux * 600, // Strahl bis über den Bildrand verlängern
    ey2 = oy + uy * 600;
  if (bm.ch > 0) {
    // Aufladen: gestrichelte Ziellinie (2 Pixel Strich, 3 Pixel Lücke), blinkend
    if (((tt * 16) | 0) % 2)
      for (let s = 0; s < 600; s += 5)
        gxLine(ox + 0.5 + ux * s, oy + 0.5 + uy * s, ox + 0.5 + ux * (s + 2), oy + 0.5 + uy * (s + 2), 1, '#ff3b30');
    gxGlow(ox, oy, 18, '#ff3b30', 0.5);
    reticle(lockTarget(b), '#ff3b30');
    return;
  }
  gxLine(ox, oy, ex, ey2, 7, '#c6ff5e', 0.6);
  gxLine(ox, oy, ex, ey2, 3, '#fff8c0');
  // Weiches Leuchten um den Strahl und heiße Luft an der Quelle
  gxGlowLine(ox, oy, ex, ey2, 16, '#c6ff5e', 0.7);
  gxGlow(ox, oy, 30, '#fff8c0', 0.7);
  gxHeat(ox, oy, 40, 1.2);
}

/**
 * Leviathan: Schwanz aus den Wolken oben, Kopf mit Kiemen links und rechts, Maul unten, Sog und Blitze.
 * Offene Kieme: leuchtet und pulsiert (verwundbar). Geschlossen: dunkle Hautfalten. Zerstört: abgedunkelt.
 * Ab v0.5.9 bedrohlicher: Flossenstrahlen wogen (drawLeviFins), Leuchtorgane, Angel mit Köder, Barteln,
 * Fangzähne über der Maulnaht und Augen mit Schlitzpupillen (drawLeviGore). Alles zustandslos aus tt und b.
 */
function drawLevi(b) {
  const C = BOSS_CFG.levi,
    fl = b.flash > 0 || rageBlink(b),
    my = b.y + C.mouthDy;
  // Schwanz: drei Stützpunkte schwingen gegeneinander versetzt, oben weit außerhalb des Bildes
  chain(
    [
      [b.x + Math.sin(tt * 0.7) * 50, -160],
      [b.x + Math.sin(tt * 0.7 + 1.2) * 30, b.y - 120],
      [b.x, b.y - 60]
    ],
    SP.leviSeg,
    0,
    '#7ff0e0'
  );
  drawLeviFins(b, lx(b.x), lx(b.y));
  spr(SP.leviBody, b.x, b.y, { sh: 12, fl });
  drawLeviGore(b, lx(b.x), lx(b.y));
  for (const g of b.parts) {
    const open = g.alive && !g.shut;
    spr(open ? SP.leviGillOpen : SP.leviGill, g.x, g.y, { flip: g.i == 1, fl: g.flash > 0 });
    if (open) gxGlow(lx(g.x), lx(g.y), 16, '#ff6ad5', 0.45 + 0.25 * Math.sin(tt * 8));
    if (!g.alive) {
      // Zerstört: zweimal Schatten darüber, dazu tropft es violett (js/particles.js)
      const s = SP.leviGill,
        X = lx(g.x) - (s.w >> 1),
        Y = lx(g.y) - (s.h >> 1);
      gxImg(s.sh, X, Y, { flip: g.i == 1 });
      gxImg(s.sh, X, Y, { flip: g.i == 1 });
    }
  }
  if (b.open > 0 || b.dying) {
    // Offenes Maul mit glühendem Schlund
    spr(SP.leviMaw, b.x, my, { fl });
    gxGlow(lx(b.x), lx(my), 22, '#ffe14a', 0.55 + 0.2 * Math.sin(tt * 6));
  }
  if (b.suck > 0)
    for (let j = 0; j < 3; j++) {
      const r = 70 - ((tt * 60 + j * 23) % 70);
      gxRing(lx(b.x), lx(my), r, r * 0.6, '#bfefff', 0.4);
    }
  for (const bo of b.bolts) drawBolt(bo, b.y + 60);
  if (b.bolts.some(bo => bo.t < BOLT_WARN) && !b.dying) reticle(lockTarget(b), ((tt * 6) | 0) % 2 ? '#bfefff' : '#ffe14a');
}

/** Flossenstrahlen hinter dem Kopf: zwei Fächer an den Schultern, die langsam wogen (vor dem Körper gezeichnet). */
function drawLeviFins(b, X, Y) {
  for (const s of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const a = -Math.PI / 2 + s * (0.55 + j * 0.2) + Math.sin(tt * 1.6 + j * 0.5) * 0.08,
        x0 = X + s * 36,
        y0 = Y - 22,
        len = 22 + Math.sin(j * 1.9) * 4,
        x1 = x0 + Math.cos(a) * len,
        y1 = y0 + Math.sin(a) * len * 0.8;
      gxLine(x0, y0, x1, y1, 2.2, '#0b3a40', 0.85);
      gxLine(x0, y0, x1, y1, 0.8, '#7fe6d2', 0.55);
      gxCircle(x1, y1, 0.9, '#7ff0e0', 0.6 + 0.3 * Math.sin(tt * 3 + j));
    }
}

/**
 * Bedrohliche Teile des Leviathans über dem Körper (ändert keinen Zustand): Leuchtorgane, über die eine Welle
 * läuft (wütend rot und schneller), Augen mit Schlitzpupillen, die den nächsten Piloten verfolgen und einzeln
 * blinzeln, Barteln an den Maulwinkeln, die Angel mit Leuchtköder vor dem Maul und Fangzähne über der Naht,
 * solange das Maul zu ist. X, Y Körpermitte in Spielpixeln.
 */
function drawLeviGore(b, X, Y) {
  const rage = b.rage,
    lite = rage ? '#ff5a6a' : '#7ff0e0',
    gone = b.dying ? 0.4 : 1;
  // Leuchtorgane: zwei Bögen über den Augen, eine Lichtwelle läuft von der Mitte nach außen
  for (const s of [-1, 1])
    for (let j = 0; j < 9; j++) {
      const a = 0.25 + j * 0.2, // Winkel auf dem Bogen, von oben nach außen
        x = X + s * (6 + Math.sin(a) * 37),
        y = Y + 26 - Math.cos(a) * 30,
        wave = Math.max(0, Math.sin(tt * (rage ? 7 : 3.5) - j * 0.7));
      gxCircle(x, y, 0.9 + wave * 0.5, lite, (0.35 + wave * 0.6) * gone);
      if (wave > 0.6) gxGlow(x, y, 6, lite, 0.4 * wave * gone);
    }
  // Waben-Elektroorgane an den Schläfen (LEVI_ORGANS, js/sprites.js): glühen langsam auf und ab, beim
  // Aufladen der Blitze (b.bolts) schneller und heller, ein Funke springt über die Zellen
  const charge = b.bolts.length ? 1 : 0;
  for (const [ox, oy, rx, ry] of LEVI_ORGANS) {
    const pulse = 0.5 + 0.5 * Math.sin(tt * (charge ? 9 : 2.2) + ox * 0.05);
    gxGlow(X + ox, Y + oy, rx + 4, lite, (0.18 + pulse * (0.25 + charge * 0.3)) * gone);
    if (charge && ((tt * 14) | 0) % 3 == 0) {
      const a = tt * 5 + ox,
        sx = X + ox + Math.cos(a) * rx * 0.6,
        sy = Y + oy + Math.sin(a * 1.3) * ry * 0.6;
      gxLine(sx, sy, X + ox, Y + oy, 0.6, '#e6fbff', 0.7 * gone);
    }
  }
  // Augen: drei je Seite, gelb mit senkrechter Schlitzpupille, blicken zum nächsten Piloten
  const tgt = target(b.x, b.y + 60),
    look = tgt ? Math.atan2(tgt.y - b.y, tgt.x - b.x) : Math.PI / 2;
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      const ex = X + s * (22 + j * 7),
        ey = Y + 17 - j * 4,
        r = 2.4 - j * 0.4,
        blink = (tt * 0.35 + j * 0.13 + (s > 0 ? 0.5 : 0)) % 1 < 0.05;
      gxCircle(ex, ey, r + 0.8, '#07060f', 1);
      if (blink || b.dying) {
        gxLine(ex - r, ey, ex + r, ey, 0.8, '#3d3468', 1);
        continue;
      }
      gxCircle(ex, ey, r, rage ? '#ff8a3a' : '#ffe14a', 1);
      const px = ex + Math.cos(look) * r * 0.35,
        py = ey + Math.sin(look) * r * 0.35;
      gxLine(px, py - r * 0.8, px, py + r * 0.8, 0.7, '#120008', 1);
      gxGlow(ex, ey, 6, '#ffe14a', 0.35);
    }
  // Barteln: vier lange Fühler an den Maulwinkeln, schlängeln sich, Spitzen glimmen
  for (const [s, ox, oy, len, ph] of [
    [-1, 16, 32, 13, 0],
    [1, 16, 32, 13, 1.3],
    [-1, 11, 37, 10, 2.1],
    [1, 11, 37, 10, 3.4]
  ]) {
    let x = X + s * ox,
      y = Y + oy;
    for (let j = 0; j < len; j++) {
      const k = j / len,
        nx = x + s * (1.6 - k * 0.6) + Math.sin(tt * 2.4 + ph + j * 0.5) * (0.4 + k * 1.2),
        ny = y + 1.8;
      gxLine(x, y, nx, ny, 1.6 * (1 - k * 0.7), '#15112a', 1);
      gxLine(x, y, nx, ny, 0.7 * (1 - k * 0.6), '#61559a', 0.9);
      x = nx;
      y = ny;
    }
    gxCircle(x, y, 0.8, lite, 0.8 * gone);
  }
  // Angel: ein Stiel wächst aus der Stirn, biegt sich vor das Maul, am Ende pendelt der Leuchtköder
  const sw = Math.sin(tt * 1.3) * 6,
    pts = [];
  for (let j = 0; j <= 14; j++) {
    const t = j / 14,
      // quadratische Kurve: Stirn → Bogen seitlich über den Kopf → vor das Maul
      p0 = [X - 4, Y - 18],
      p1 = [X - 34 + sw * 0.5, Y + 4],
      p2 = [X - 10 + sw, Y + 58];
    pts.push([(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]]);
  }
  for (let j = 0; j < pts.length - 1; j++) {
    const [x0, y0] = pts[j],
      [x1, y1] = pts[j + 1],
      w = 2.2 - j * 0.1;
    gxLine(x0, y0, x1, y1, w + 0.8, '#07060f', 1);
    gxLine(x0, y0, x1, y1, w, j % 4 == 0 ? '#9c90d0' : '#3d3468', 1);
  }
  const [lx0, ly0] = pts[pts.length - 1],
    lp = 0.75 + 0.25 * Math.sin(tt * 4);
  gxCircle(lx0, ly0 + 1.5, 3.2, '#07060f', 1);
  gxCircle(lx0, ly0 + 1.5, 2.6, lite, 1);
  gxCircle(lx0 - 0.6, ly0 + 0.9, 1.1, '#ffffff', 0.9);
  gxGlow(lx0, ly0 + 1.5, 18 * lp, lite, 0.55 * gone);
  // Geschlossenes Maul: Fangzähne ragen über die Naht, an den Winkeln zwei lange Hauer, ein Speichelfaden
  if (b.open <= 0 && !b.dying) {
    const seam = x => Y + 48 * (0.7 + (x / 60) ** 2 * 0.8);
    for (let x = -15; x <= 15; x += 3.75) {
      const len = 2.2 + (Math.abs(x) % 7.5 < 1 ? 1.4 : 0),
        y = seam(x);
      gxLine(X + x, y - 0.5, X + x, y + len, 1.3, '#14120e', 1);
      gxLine(X + x, y - 0.5, X + x, y + len - 0.4, 0.7, '#ddd0b0', 1);
    }
    for (const s of [-1, 1]) {
      const x = X + s * 18,
        y = seam(s * 18);
      gxLine(x, y - 1, x - s * 1.5, y + 7, 1.8, '#14120e', 1);
      gxLine(x, y - 1, x - s * 1.5, y + 6.4, 1, '#ddd0b0', 1);
    }
    const cyc = (tt * 0.4) % 1;
    gxLine(X + 6, seam(6) + 1, X + 6 + Math.sin(tt * 2) * 0.8, seam(6) + 2 + cyc * 10, 0.6, '#9cf0ff', 0.6 * (1 - cyc));
  }
  // Offene Kieme: Bläschen quellen heraus und treiben seitlich weg
  for (const g of b.parts)
    if (g.alive && !g.shut)
      for (let j = 0; j < 5; j++) {
        const k = (tt * 0.8 + j / 5) % 1,
          s = g.i ? 1 : -1,
          x = lx(g.x) + s * (4 + k * 22) + Math.sin(tt * 3 + j * 2) * 2,
          y = lx(g.y) - 6 + j * 3 - k * 8;
        gxRing(x, y, 0.8 + k * 1.4, 0.8 + k * 1.4, '#ffd0f0', 0.6 * (1 - k));
      }
}

/** Bastion-7: Schienen, Pylone mit Energiestrahl, Rumpf, Linse, Schildring, Zielmarkierung. */
function drawBastion(b) {
  const C = BOSS_CFG.bastion,
    fl = b.flash > 0 || rageBlink(b);
  // Schienen an beiden Rändern (y 180 bis 620)
  for (const s of [0, 1]) {
    const x = lx(s ? W - C.railX : C.railX);
    gxRect(x - 3, lx(180), 7, lx(440), '#1d2430');
    for (let y = lx(180); y < lx(620); y += 6) gxRect(x - 3, y, 7, 1, '#3d4859');
  }
  for (const p of b.parts) {
    if (p.alive) {
      // Flackernder Energiestrahl vom Pylon zum Schild, solange er speist
      if (b.shield && ((tt * 20) | 0) % 3) {
        gxLine(lx(p.x) + 0.5, lx(p.y) + 0.5, lx(b.x) + 0.5, lx(b.y) + 0.5, 1, '#7fd8ff', 0.45);
        gxGlowLine(lx(p.x), lx(p.y), lx(b.x), lx(b.y), 6, '#7fd8ff', 0.35);
      }
      spr(SP.pylon, p.x, p.y, { fl: p.flash > 0, sh: 5 });
      gxGlow(lx(p.x), lx(p.y), 14, '#38e8ff', 0.45);
    } else {
      // Zerstörter Pylon: abgedunkelt, sprüht Funken
      const s = SP.pylon,
        X = lx(p.x) - (s.w >> 1),
        Y = lx(p.y) - (s.h >> 1);
      spr(s, p.x, p.y);
      gxImg(s.sh, X, Y);
      gxImg(s.sh, X, Y);
      if (Math.random() < 0.3) {
        const sx = snap(lx(p.x) + R(-5, 5)),
          sy = snap(lx(p.y) + R(-8, 8));
        gxRect(sx, sy, 1, 1, '#ffc24a');
        gxGlow(sx, sy, 6, '#ffc24a', 0.6);
      }
    }
  }
  spr(SP.bossM, b.x, b.y, { sh: 12, fl });
  drawBastionMech(b, lx(b.x), lx(b.y));
  spr(SP.lens, b.x, b.y);
  gxGlow(lx(b.x), lx(b.y), 20, '#ff3b30', 0.45 + 0.15 * Math.sin(tt * 5));
  if (((tt * 6) | 0) % 3 == 0) gxRect(lx(b.x) - 1, lx(b.y) - 1, 3, 3, '#ffd0a0');
  drawBastionShield(b, (C.ringIn + C.ringOut) / 4); // Ringradius in Welt-Pixeln
  if (!b.dying) reticle(lockTarget(b), ((tt * 4) | 0) % 2 ? '#ff3b30' : '#ffb02e');
}

/**
 * Bewegte Teile der Bastion (ab v0.5.9, ändert keinen Zustand): rote Glut in den Lüftungsgittern, die im
 * Takt der Maschinen atmet, eine Blende aus dunklen Lamellen, die sich um die Linse dreht, das Radar auf dem
 * Sensormast mit Funkfeuer und blinkende Warnlichter an den Krallen. Wütend läuft alles schneller und heller.
 * Formen tragen auch bei Grafik "Klassisch", die Lichter kommen nur dazu. X, Y Rumpfmitte in Spielpixeln.
 */
function drawBastionMech(b, X, Y) {
  const P = (u, v) => [X + u * 68, Y + v * 56], // Lage im ganzen Bild (136 × 112)
    sp = b.rage ? 1.8 : 1,
    heat = 0.45 + 0.35 * Math.sin(tt * 3 * sp); // Atem der Gitterglut
  // Gitterglut: jeder Schlitz glüht rot nach, oben dunkler als unten (Hitze sammelt sich am Bug)
  for (const [gu, gv, hw, hh] of BASTION_MECH.grille) {
    const [cx, cy] = P(gu, gv);
    for (let k = 0; k < 40; k++) {
      const vo = k * 0.075 - 1 + 0.035; // Schlitzmitte im alten Rumpfmaß (wie bastionHullPx)
      if (Math.abs(vo) >= 0.24) continue;
      const y = snap(Y + vo * 40);
      gxRect(cx - hw * 68 + 1, y, hw * 136 - 2, 1, '#ff3b30', heat * (0.6 + 0.4 * (vo + 0.24) / 0.48));
    }
    gxGlow(cx, cy, 10, '#ff3b30', heat * 0.35);
  }
  // Blende: acht Lamellen drehen sich langsam im Linsenschacht, dazwischen glimmt es rot
  gxCircle(X, Y, 15, '#2a0404', 0.9);
  gxGlow(X, Y, 16, '#ff3b30', 0.25 + 0.1 * Math.sin(tt * 5));
  for (let k = 0; k < 8; k++) {
    const a = tt * 0.6 * sp + (k * TAU) / 8;
    gxLine(X + Math.cos(a) * 9, Y + Math.sin(a) * 10, X + Math.cos(a + 0.5) * 16, Y + Math.sin(a + 0.5) * 17, 2.2, '#0c0f14');
    gxLine(X + Math.cos(a) * 9, Y + Math.sin(a) * 10, X + Math.cos(a + 0.5) * 16, Y + Math.sin(a + 0.5) * 17, 0.6, '#3d4859');
  }
  // Radar auf dem Sensormast: drehende Schüssel (verkürzt gezeichnet) und rotes Funkfeuer
  const [rx, ry] = P(BASTION_MECH.mast[0], BASTION_MECH.mast[1]),
    ra = tt * 2.2 * sp,
    dx = Math.cos(ra) * 7,
    dy = Math.sin(ra) * 2.5;
  gxLine(rx - dx, ry - 3 - dy, rx + dx, ry - 3 + dy, 2, '#62718a');
  gxLine(rx - dx, ry - 3.6 - dy, rx + dx, ry - 3.6 + dy, 0.8, '#9aaac0');
  if (((tt * 2 * sp) | 0) % 2 == 0) {
    gxRect(rx - 0.5, ry - 8, 1.5, 1.5, '#ff6a3a');
    gxGlow(rx, ry - 7.5, 8, '#ff3b30', 0.6);
  }
  // Warnlichter an den Krallen: blinken reihum
  BASTION_MECH.tip.forEach(([u, v], i) => {
    if (((tt * 3 * sp + i * 0.5) | 0) % 2) return;
    const [x, y] = P(u, v);
    gxRect(snap(x) - 0.5, snap(y) - 0.5, 1.5, 1.5, '#ffd0a0');
    gxGlow(x, y, 7, '#ff3b30', 0.55);
  });
  // Mündungen der Zwillingskanone glimmen
  for (const [u, v] of BASTION_MECH.gun) {
    const [x, y] = P(u, v);
    gxRect(snap(x) - 1, snap(y) - 1, 2, 1, '#ffb02e', 0.6 + 0.3 * Math.sin(tt * 4 + u * 20));
    gxGlow(x, y, 5, '#ff6a2a', 0.35);
  }
}

/** Schildring aus feinen Pixeln mit heller Kante an der Lücke; ohne Schild nur verstreute Reste. */
function drawBastionShield(b, rr) {
  const cx = lx(b.x),
    cy = lx(b.y),
    gap = BOSS_CFG.bastion.gap,
    q = 1 / PXS; // ein feines Pixel
  if (!b.shield) {
    for (let k = 0; k < 12; k++) {
      const a = R(0, TAU);
      gxRect(snap(cx + Math.cos(a) * rr), snap(cy + Math.sin(a) * rr), q, q, '#0f6680');
    }
    return;
  }
  for (let a = 0; a < TAU; a += 0.015) {
    let r = a - b.spin;
    r = Math.atan2(Math.sin(r), Math.cos(r));
    if (Math.abs(r) < gap) continue;
    const edge = Math.abs(r) < gap + 0.07;
    gxRect(
      snap(cx + Math.cos(a) * rr),
      snap(cy + Math.sin(a) * rr),
      2 * q,
      2 * q,
      edge ? '#ffffff' : ((a * 20 + tt * 12) | 0) % 3 ? '#2fb4d6' : '#9cf0ff'
    );
    if (!edge && ((a * 7) | 0) % 2 == 0)
      gxRect(snap(cx + Math.cos(a) * (rr - 2)), snap(cy + Math.sin(a) * (rr - 2)), q, q, '#0f668088');
  }
  // Schild leuchtet als Ganzes leicht, die Kanten der Lücke hell
  gxGlow(cx, cy, rr + 14, '#2fb4d6', 0.18);
  for (const s of [-1, 1]) {
    const a = b.spin + s * (gap + 0.03);
    gxGlow(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 9, '#e0fbff', 0.7);
  }
}

/** Zeichnet die komplette Welt in der richtigen Reihenfolge (Hintergrund, Wände, Figuren, Vordergrund). */
function drawWorld() {
  drawBG();
  // Bildschirmbeben (Boss-Auftritt, Explosionen): alles außer dem Hintergrund wackelt
  // Stärke gedämpft (Phil, 2026-12-09: war zu heftig): höchstens 2 Spielpixel, schwache Reste fallen ganz weg
  const shake = G.shake > 0.5 && !m7ReducedMotion() ? Math.min(2, G.shake * 0.4) : 0;
  gxGroup(shake ? { x: Math.round(R(-shake, shake)), y: Math.round(R(-shake, shake)) } : {});
  drawWalls();
  drawSectorBelow(); // Pfützen, Wracks, Hindernisse, Laserschranken, Ranken
  bossShowBelow(); // Schatten-Überflug in der Warnung, Bossschatten am Boden, Aura (js/bossshow.js)
  const sl = SC / 2;
  // Pickups: Credits funkeln, Kapseln leuchten in ihrer Farbe
  for (const k of G.pk) {
    if (k.k == 'c') {
      const s = SP.gem[((((tt * 8 + k.x) | 0) % 4) + 4) % 4]; // auch links vom Bildrand (x < 0) nie negativ
      spr(s, k.x, k.y, { sh: 4 });
      gxGlow(lx(k.x), lx(k.y), 7, '#ffd25e', 0.25);
      if (k.v >= 10 && ((tt * 6) | 0) % 2) gxRect(lx(k.x), lx(k.y) - 3, 1, 1, '#fff');
    } else {
      // Upgrade-Kapsel deutlich sichtbar: pulsierender Lichthof, kreisende Lichtpunkte in der Typfarbe
      const col = PICK_COL[capKey(k)] || '#fff', // Waffenkapsel wechselt die Farbe (js/weapons.js)
        bob = Math.sin(k.t * 6) * 2,
        x = lx(k.x),
        y = lx(k.y + bob),
        pulse = 0.5 + 0.5 * Math.sin(k.t * 8);
      gxGlow(x, y, 14 + pulse * 6, col, 0.45 + pulse * 0.3);
      gxCircle(x, y, 8, col, 0.12 + pulse * 0.1);
      for (let j = 0; j < 6; j++) {
        const a = k.t * 3 + (j / 6) * TAU;
        gxRect(snap(x + Math.cos(a) * 9), snap(y + Math.sin(a) * 9), 1, 1, j % 2 ? '#ffffff' : col);
      }
      spr(SP['cap' + capKey(k)], k.x, k.y + bob, { sh: 5 });
    }
  }
  G.en.forEach(drawEnemy);
  bossShowMiniGhosts(); // zerbrechende Mini-Bosse (js/bossshow.js)
  drawBonusWorld(false); // Minispiel: ferne Objekte, Ringe und Schatten am Boden (js/bonus.js)
  // Boss: Dreh aus der Tiefe (js/mode7.js), Erwachen, Herzschlag-Leuchten und Abgang (js/bossshow.js)
  if (G.boss) bossShowDrawBoss(G.boss);
  // Rauch und Trümmer liegen unter den Schüssen, damit die Kugeln lesbar bleiben
  pfxDraw(true);
  // Gegnerische Kugeln mit rotem Schein
  for (const b of G.eb) {
    const s = ebul(PAL.eb)[((tt * 10) | 0) % 2];
    gxImg(s.img, lx(b.x) - 2.5, lx(b.y) - 2.5);
    gxGlow(lx(b.x), lx(b.y), 9, PAL.eb, 0.55);
  }
  // Eigene Schüsse je Waffe, Energieband und Ladeanzeige (js/weapons.js)
  drawPlayerShots();
  drawWeaponFx();
  G.players.forEach(drawPlayer);
  drawBonusWorld(true); // Minispiel: Objekte, die gerade auf der Spielebene ankommen
  if (G.bfx) drawBombWave(G.bfx);
  // Partikel vorne: Funken, Glut, Tropfen, Feuerbälle mit Lichtblitz und Druckwelle (js/particles.js)
  pfxDraw(false);
  if (WK > 0.01) drawStrip(layer(PAL.th, 'fg'), sl * 1.6);
  drawSectorAbove(); // Alarmlicht
  gxEndGroup();
  bossShowAbove(); // Bildrand im Bosskampf, Druckwellen, Schlussblitz (wackelt nicht mit)
  m7DrawFlash();
}
