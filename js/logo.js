/* Biostorm · Spiel-Logo: Pixel-Schriftzug "BIOSTORM" als Sprite (SP.logo) plus lebendige Effekte.
   Idee: "BIO" ist schon befallen (grünes Chitin, rote Adern, leuchtende Knoten, Schleim tropft),
   im O sitzt ein Auge des Schwarms. "STORM" ist kalter Stationsstahl, in den die Adern gerade
   hineinkriechen. Das passt zu den beiden Welten des Spiels: Alien-Biomechanik und Militärstation.

   Benutzt wird das Logo im Titelbild (drawTitleLogo, js/ui.js), auf der Schlusskarte des Abspanns
   (js/credits.js) und klein in der Kopfzeile der Seite (#logoBar, index.html), dort mit eigener,
   sparsamer Animationsschleife.
   Austauschbar über assets/sprites/ui_logo.png (manifest.js). Jede Datei bekommt die Grundeffekte
   (Lichtstreifen, Farbversatz); Auge und Tropfen nur, wenn sie so groß ist wie das eingebaute Logo,
   weil nur dann deren Lage stimmt. */

/** Buchstaben im 3×3-Raster je Zelle; '#' = Fläche, '.' = leer. Senkrechte Striche 2 Zellen, waagrechte 1 Zelle dick. */
const LOGO_GLYPH = {
  B: ['######.', '##...##', '##...##', '##...##', '######.', '##...##', '##...##', '##...##', '######.'],
  I: ['####', '.##.', '.##.', '.##.', '.##.', '.##.', '.##.', '.##.', '####'],
  O: ['.#####.', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  S: ['.######', '##.....', '##.....', '##.....', '.#####.', '.....##', '.....##', '.....##', '######.'],
  T: ['######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..'],
  R: ['######.', '##...##', '##...##', '##...##', '######.', '##.##..', '##..##.', '##...##', '##...##'],
  M: ['##....##', '###..###', '########', '##.##.##', '##....##', '##....##', '##....##', '##....##', '##....##']
};
/** Maße des Logos in Spielpixeln: Zellgröße, Rand, Platz für die Tropfen unten. */
const LOGO_CELL = 3,
  LOGO_MX = 2,
  LOGO_MY = 2,
  LOGO_ROWS = 9,
  LOGO_DRIP = 10;

/**
 * Baut das Logo-Sprite: Buchstaben mit gefasten Ecken und Fase (Licht von oben links wie alle Sprites),
 * Adern, Leuchtknoten, Auge und Tropfen. Gibt das Sprite mit den Lagen von Auge und Tropfen zurück.
 */
function mkLogo() {
  const word = 'BIOSTORM',
    S = PXS,
    CF = LOGO_CELL * S; // Zellgröße in feinen Pixeln
  // 1. Wort als Zellraster zusammensetzen (1 leere Spalte zwischen Buchstaben), dazu Buchstabe je Spalte
  const cols = [],
    letterOf = [];
  [...word].forEach((ch, li) => {
    const gl = LOGO_GLYPH[ch];
    for (let x = 0; x < gl[0].length; x++) {
      cols.push(gl.map(row => row[x] == '#'));
      letterOf.push(li);
    }
    if (li < word.length - 1) {
      cols.push(new Array(LOGO_ROWS).fill(false));
      letterOf.push(-1);
    }
  });
  const wW = LOGO_MX * 2 + cols.length * LOGO_CELL, // Breite in Spielpixeln
    wH = LOGO_MY * 2 + LOGO_ROWS * LOGO_CELL + LOGO_DRIP,
    FW = wW * S,
    FH = wH * S,
    ox = LOGO_MX * S, // Ursprung des Rasters in feinen Pixeln
    oy = LOGO_MY * S;
  const cell = (cx, cy) => cx >= 0 && cy >= 0 && cx < cols.length && cy < LOGO_ROWS && cols[cx][cy];

  // 2. Fläche je feinem Pixel: Zelle gefüllt, außer in gefasten Außenecken (schräg abgeschnitten)
  const solid = new Uint8Array(FW * FH),
    letter = new Int8Array(FW * FH).fill(-1);
  for (let y = 0; y < FH; y++)
    for (let x = 0; x < FW; x++) {
      const cx = Math.floor((x - ox) / CF),
        cy = Math.floor((y - oy) / CF);
      if (x < ox || y < oy || !cell(cx, cy)) continue;
      // Lage im Feld 0…1; eine Ecke wird gefast, wenn beide angrenzenden Seiten frei sind
      const lx = ((x - ox) % CF + 0.5) / CF,
        ly = ((y - oy) % CF + 0.5) / CF,
        L = !cell(cx - 1, cy),
        R = !cell(cx + 1, cy),
        U = !cell(cx, cy - 1),
        D = !cell(cx, cy + 1);
      if ((L && U && lx + ly < 0.5) || (R && U && 1 - lx + ly < 0.5)) continue;
      if ((L && D && lx + 1 - ly < 0.5) || (R && D && 2 - lx - ly < 0.5)) continue;
      solid[y * FW + x] = 1;
      letter[y * FW + x] = letterOf[cx];
    }
  const at = (x, y) => (x < 0 || y < 0 || x >= FW || y >= FH ? 0 : solid[y * FW + x]);
  /** Abstand (in feinen Pixeln, höchstens 4) zum nächsten leeren Pixel: ergibt die Fase. */
  const edge = (x, y) => {
    for (let r = 1; r <= 4; r++)
      for (let k = -r; k <= r; k++)
        if (!at(x + k, y - r) || !at(x + k, y + r) || !at(x - r, y + k) || !at(x + r, y + k)) return r;
    return 5;
  };

  // 3. Adern: Zufallspfade (fest gesät), die in "BIO" starten und nach rechts in "STORM" auslaufen
  const vein = new Uint8Array(FW * FH),
    bioEnd = ox + 22 * CF; // Ende des O von BIO (B 7 + 1 + I 4 + 1 + O 7 = 20 Zellen, plus Luft)
  for (let n = 0; n < 7; n++) {
    let x = ox + 2 + hash(n, 1) * 16 * CF,
      y = oy + (1 + hash(n, 2) * 7) * CF,
      a = (hash(n, 3) - 0.5) * 1.2;
    const len = 60 + hash(n, 4) * 160;
    for (let s = 0; s < len; s++) {
      a += (hash(n * 97 + s, 5) - 0.5) * 0.7;
      a = clamp(a, -1.1, 1.1);
      x += Math.cos(a) * 1.2;
      y += Math.sin(a) * 1.2;
      // nach "BIO" werden die Adern dünner und brechen bald ab (der Befall kriecht erst hinein)
      if (x > bioEnd && hash(n * 31 + s, 6) < 0.025) break;
      const xi = Math.round(x),
        yi = Math.round(y);
      if (yi < 0 || yi >= FH) break;
      if (at(xi, yi)) vein[yi * FW + xi] = 1;
      if (x < bioEnd && at(xi, yi + 1)) vein[(yi + 1) * FW + xi] = 1;
    }
  }

  // 4. Tropfen unter "BIO" (und ein Ausreißer unter dem S): Spalte, Länge in feinen Pixeln
  const drips = [];
  for (let x = ox; x < ox + 27 * CF; x++) {
    const bottom = (() => {
      for (let y = FH - 1; y >= 0; y--) if (at(x, y)) return y;
      return -1;
    })();
    if (bottom < oy + (LOGO_ROWS - 1) * CF) continue; // nur an der Unterkante der Buchstaben
    if (hash(x, 7) < (x < bioEnd ? 0.06 : 0.02) && !drips.some(d => Math.abs(d.x - x) < 7))
      drips.push({ x, y: bottom, len: 5 + Math.floor(hash(x, 8) * (LOGO_DRIP * S - 9)) });
  }
  const drip = new Uint8Array(FW * FH);
  for (const d of drips)
    for (let k = 1; k <= d.len + 2; k++) {
      const y = d.y + k,
        // Faden 2 Pixel breit, am Ende ein dickerer Tropfen
        w = k > d.len - 1 ? 2 : k < 3 ? 2 : 1;
      for (let dx = -w + 1; dx <= w - (k > d.len - 1 ? 0 : 1); dx++)
        if (y < FH && d.x + dx >= 0 && d.x + dx < FW) drip[y * FW + d.x + dx] = 1;
    }

  // 5. Auge im O von BIO: Hohlraum Spalten 15–17, Zeilen 1–7 (feine Pixel), senkrechte Schlitzpupille
  const eye = {
    x: ox + 16.5 * CF,
    y: oy + 4.5 * CF,
    rx: 1.5 * CF - 1,
    ry: 3.5 * CF - 1
  };

  const spr = mkSpr(wW, wH, (u, v) => {
    const x = Math.floor(((u + 1) / 2) * FW),
      y = Math.floor(((v + 1) / 2) * FH),
      i = y * FW + x;
    // Auge: Kugel (gewölbt), Pupille als Schlitz, ein Glanzpunkt oben links
    const ex = (x + 0.5 - eye.x) / eye.rx,
      ey = (y + 0.5 - eye.y) / eye.ry,
      eq = 1 - ex * ex - ey * ey;
    if (eq > 0) {
      if (Math.abs(ex) < 0.22 * (1 - ey * ey) + 0.04) return { h: 2, c: '#0a0204' };
      if (Math.abs(ex + 0.45) < 0.12 && Math.abs(ey + 0.5) < 0.08) return { h: 6, c: '#fff0c8' };
      return Pt(2 + Math.sqrt(eq) * 5, RAMP.red, { t: 0.6 });
    }
    if (drip[i]) return Pt(3, RAMP.chitin, { t: 1.6 });
    if (!solid[i]) return null;
    const h = 2 + Math.min(edge(x, y), 4) * 1.3,
      bio = letter[i] <= 2;
    // Leuchtknoten auf den Adern in BIO
    if (vein[i] && bio && hash(x >> 2, y >> 2) < 0.05) return { h: h + 3, c: '#c6ff5e' };
    if (vein[i]) return Pt(h + 2, RAMP.flesh, { t: bio ? 0.8 : 0.3 });
    return Pt(h, bio ? RAMP.chitin : RAMP.steel, { t: bio ? 2 : 0.6 });
  });
  // Lage von Auge und Tropfenspitzen in feinen Pixeln für die Effekte beim Zeichnen
  spr.eye = eye;
  spr.drips = drips.map(d => ({ x: d.x, y: d.y + d.len + 2 }));
  return spr;
}
SP.logo = mkLogo();
/** Lage von Auge und Tropfen des eingebauten Logos. Eine ausgetauschte Datei (js/assets.js ersetzt SP.logo)
 *  in gleicher Größe behält diese Effekte, bei anderer Größe entfallen sie. */
const LOGO_META = { w: SP.logo.img.width, h: SP.logo.img.height, eye: SP.logo.eye, drips: SP.logo.drips };

/** Eingefärbte Silhouetten des Logos für den Farbversatz, je Bild einmal erzeugt (auch für ausgetauschte Dateien). */
let LOGO_TINT = null;
function logoTints() {
  const img = SP.logo.img;
  if (LOGO_TINT && LOGO_TINT.img == img) return LOGO_TINT;
  const tint = col => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  };
  LOGO_TINT = { img, red: tint('#ff3b6b'), cyan: tint('#38e8ff') };
  return LOGO_TINT;
}

/**
 * Zeichnet das Logo in den 2D-Kontext g: linke obere Ecke (x, y), k Zielpixel je feinem Logo-Pixel,
 * t = Zeit in Sekunden für die Effekte. Effekte: seltenes Zucken mit Farbversatz, wandernder
 * Lichtstreifen nur über den Buchstaben, pulsierendes Auge mit Lidschlag, fallende Schleimtropfen.
 */
function drawLogo(g, x, y, k, t) {
  const L = SP.logo,
    img = L.img,
    same = img.width == LOGO_META.w && img.height == LOGO_META.h,
    eyeAt = same ? LOGO_META.eye : null,
    dripsAt = same ? LOGO_META.drips : null,
    w = img.width * k,
    h = img.height * k,
    a0 = g.globalAlpha; // Grunddeckkraft des Aufrufers (z. B. Einblenden im Abspann)
  g.save();
  g.imageSmoothingEnabled = false;
  // Zucken: ab und zu (wie früher beim Schriftzug) rot/cyan versetzte Kopien dahinter
  if (Math.sin(t * 7) > 0.97 || Math.sin(t * 2.3) > 0.995) {
    const T = logoTints(),
      d = Math.max(2, Math.round(2 * k));
    g.globalAlpha = a0 * 0.45;
    g.drawImage(T.red, x - d, y, w, h);
    g.drawImage(T.cyan, x + d, y, w, h);
    g.globalAlpha = a0;
  }
  g.drawImage(img, x, y, w, h);
  // Lichtstreifen: weiße Silhouette, beschnitten auf ein schräges Band, das alle 5 s durchläuft
  const sw = ((t * 0.2) % 1) * (w + 200) - 100;
  g.save();
  g.beginPath();
  g.moveTo(x + sw, y);
  g.lineTo(x + sw + 18 * k, y);
  g.lineTo(x + sw + 18 * k - h * 0.5, y + h);
  g.lineTo(x + sw - h * 0.5, y + h);
  g.closePath();
  g.clip();
  g.globalAlpha = a0 * 0.35;
  g.drawImage(L.wh, x, y, w, h);
  g.restore();
  if (eyeAt) {
    const e = eyeAt,
      ex = x + e.x * k,
      ey = y + e.y * k;
    // Auge glüht im Herzschlag-Takt
    const pulse = 0.35 + 0.25 * Math.max(0, Math.sin(t * 2.6)) ** 4;
    g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(ex, ey, 0, ex, ey, e.ry * k * 1.6);
    gr.addColorStop(0, `rgba(255,80,60,${pulse})`);
    gr.addColorStop(1, 'rgba(255,40,40,0)');
    g.fillStyle = gr;
    g.fillRect(ex - e.ry * k * 1.6, ey - e.ry * k * 1.6, e.ry * k * 3.2, e.ry * k * 3.2);
    g.globalCompositeOperation = 'source-over';
    // Lidschlag etwa alle 7 s: Lid aus Chitin fährt von oben herunter und wieder hoch
    const bl = (t % 7) / 0.22;
    if (bl < 1) {
      const lid = Math.sin(bl * Math.PI) * e.ry * 2 * k,
        top = ey - e.ry * k - k;
      g.fillStyle = '#1d3a2a';
      g.fillRect(ex - e.rx * k - k, top, (e.rx * 2 + 2) * k, lid);
      g.fillStyle = '#5c8560';
      g.fillRect(ex - e.rx * k - k, top + lid - k, (e.rx * 2 + 2) * k, k);
    }
  }
  // Schleimtropfen lösen sich von den Fadenspitzen und fallen (gestaffelt, ein Tropfen je 3–5 s)
  if (dripsAt)
    dripsAt.forEach((d, i) => {
      const per = 3 + (i % 3),
        p = ((t + i * 1.7) % per) / 1.2; // 1,2 s Fallzeit, danach Pause
      if (p >= 1) return;
      g.globalAlpha = a0 * (1 - p);
      g.fillStyle = '#9cff6a';
      g.fillRect(x + (d.x - 1) * k, y + (d.y + p * p * 26) * k, 2 * k, 2 * k);
    });
  g.restore();
}

/* ---------- Kleines Logo in der Kopfzeile (Fenstermodus) ---------- */

/** Zeichnet das Logo in die Kopfzeile, etwa 12 Bilder pro Sekunde, nur wenn die Seite sichtbar ist. */
(function logoBarLoop() {
  const c = document.getElementById('logoBar');
  if (!c) return;
  const g = c.getContext('2d');
  let last = 0;
  const step = now => {
    requestAnimationFrame(step);
    if (now - last < 80 || document.hidden || document.fullscreenElement) return;
    last = now;
    const img = SP.logo.img;
    // Canvas in voller Logo-Auflösung; das CSS zeigt es halb so groß (= scharf auf hochauflösenden Displays)
    if (c.width != img.width || c.height != img.height) {
      c.width = img.width;
      c.height = img.height;
      c.style.width = img.width / 2 + 'px';
      c.style.height = img.height / 2 + 'px';
    }
    g.clearRect(0, 0, c.width, c.height);
    drawLogo(g, 0, 0, 1, now / 1000);
  };
  requestAnimationFrame(step);
})();
