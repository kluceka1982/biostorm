/* Biostorm · Intro bei jedem Start: erst ein Klick-Bildschirm (Browser geben Ton erst nach einer Eingabe frei),
   dann das Entwickler-Intro mit dem Pixel-Brot, um das ein Leuchten läuft und mit einem Ping endet. Danach Titel.
   Seit v0.6.50: Der Klick-Bildschirm ist ein Labor mit Brutzylinder, in dem ein Wesen schläft; der Klick weckt es
   (Auge auf, Glas springt). Das Entwickler-Intro spielt an einer Werkbank. Grafiken: js/titleart.js. */

/**
 * Zustand des Intros.
 * stage: 'click' (wartet auf Klick/Taste), 'wake' (Wesen erwacht) oder 'studio' (Entwickler-Intro),
 * t: Sekunden in der aktuellen Stufe, bubbles: aufsteigende Blasen im Zylinder,
 * glowed/pinged: Schimmern bzw. Ping schon gespielt, cracks: Zahl der Sprünge im Glas, fade: Einblenden des Titels (1 → 0).
 */
const INTRO = { stage: 'click', t: 0, bubbles: [], pinged: false, glowed: false, cracks: 0, fade: 0 };

/** Erwachen nach dem Klick: Zeitpunkte der Sprünge im Glas und Dauer in Sekunden. */
const WAKE = { cracks: [0.35, 0.65, 0.95], end: 1.5 };

/** Ablauf des Entwickler-Intros in Sekunden. */
const STUDIO = {
  glowStart: 0.9, // Leuchten beginnt seine Runde um das Brot
  glowLap: 1.7, // Dauer einer Runde, am Ende kommt der Ping
  textIn: 1.3, // "a bready game experiment" blendet ein
  logoIn: 1.9, // Logo blendet ein
  end: 5.2 // Übergang zum Titel
};

/** Mittelpunkt und Halbachsen der Leuchtbahn um das Brot (Weltpixel, 480x320). */
const BREAD_RING = { x: 240, y: 144, a: 70, b: 37 };

// Während des Intros keine Titelmusik
setSong('none');

/** Punkt auf der Leuchtbahn: Superellipse (n = 3), schmiegt sich enger an den kastenförmigen Laib als eine Ellipse. */
function ringPoint(a) {
  const c = Math.cos(a),
    s = Math.sin(a),
    k = 2 / 3;
  return [
    BREAD_RING.x + BREAD_RING.a * Math.sign(c) * Math.abs(c) ** k,
    BREAD_RING.y + BREAD_RING.b * Math.sign(s) * Math.abs(s) ** k
  ];
}

/** Irgendeine Taste oder ein Gamepad-Knopf in diesem Frame neu gedrückt? (Mausklicks laufen über hot()). */
function introKey() {
  return pressed.size > 0 || padStart || PADS.some(p => p.pf || p.pbk);
}

/** Nächste Intro-Stufe: Klick-Bildschirm → Erwachen → Entwickler-Intro → Titel. */
function introNext() {
  if (INTRO.stage == 'click') {
    audioInit(); // spätestens hier ist eine echte Eingabe passiert, der Ton darf starten
    sfx('wake');
    INTRO.stage = 'wake';
    INTRO.t = 0;
    return;
  }
  if (INTRO.stage == 'wake') {
    INTRO.stage = 'studio';
    INTRO.t = 0;
    return;
  }
  // Entwickler-Intro beendet oder übersprungen: Titel mit weichem Einblenden
  state = 'title';
  INTRO.fade = 1;
  setSong('title');
}

/** Intro rechnen: Zeit, Blasen, Sprünge im Glas, Leuchten und Ping, Tasten zum Weiterschalten. */
function updIntro(dt) {
  INTRO.t += dt;
  if (INTRO.stage != 'studio') {
    // Blasen steigen im Zylinder auf, beim Erwachen brodelt es
    const T = TITLE_TANK,
      wild = INTRO.stage == 'wake';
    if (Math.random() < dt * (wild ? 90 : 12)) INTRO.bubbles.push({ x: T.x + R(-T.rx + 6, T.rx - 6), y: T.y1 - 4, v: R(14, 30) * (wild ? 3 : 1), r: Math.random() < 0.25 ? 2 : 1 });
    for (const b of INTRO.bubbles) {
      b.y -= b.v * dt;
      b.x += Math.sin(tt * 3 + b.y * 0.12) * 5 * dt;
    }
    INTRO.bubbles = INTRO.bubbles.filter(b => b.y > T.y0 + 5);
    if (!wild) {
      if (introKey()) introNext();
      return;
    }
    // Glas springt in drei Stufen
    if (INTRO.cracks < 3 && INTRO.t >= WAKE.cracks[INTRO.cracks]) {
      INTRO.cracks++;
      sfx(INTRO.cracks < 3 ? 'crack' : 'shatter');
    }
    if (INTRO.t >= WAKE.end || (INTRO.t > 0.3 && introKey())) introNext();
    return;
  }
  // Entwickler-Intro: Schimmern zum Start der Runde, Ping am Ende
  const t = INTRO.t;
  if (!INTRO.glowed && t >= STUDIO.glowStart) {
    INTRO.glowed = true;
    sfx('glow');
  }
  if (!INTRO.pinged && t >= STUDIO.glowStart + STUDIO.glowLap) {
    INTRO.pinged = true;
    sfx('ping');
  }
  // Überspringen erst nach einem kurzen Moment, damit der Klick vom ersten Bildschirm nicht gleich mitzählt
  if (t >= STUDIO.end || (t > 0.4 && introKey())) introNext();
}

/** Weiches Licht auf der Welt-Ebene: radialer Verlauf um (x, y). */
function introHalo(x, y, r, col, alpha) {
  // Verlauf einmal mit voller Farbe erzeugen, die Stärke kommt über die Deckkraft
  gxRadial(
    x,
    y,
    r,
    [
      [0, col],
      [1, col + '00']
    ],
    alpha
  );
}

/** Leuchtende Kurven auf den vier Monitoren des Labors: Herzschlag, Balken, Hirnwellen, Rauschen. */
function drawIntroScreens(t, wild) {
  const col = wild ? '#ff3b30' : '#7dff8a';
  TITLE_LAB_SCREENS.forEach((s, n) => {
    gxGlow(s.x + s.w / 2, s.y + s.h / 2, s.w * 0.7, col, 0.12);
    for (let k = 2; k < s.w - 2; k++) {
      let y;
      if (n == 0) {
        // Herzschlag: läuft durch, beim Erwachen dreimal so schnell
        const p = ((k / s.w) * 2 - t * (wild ? 1.6 : 0.5)) % 1,
          q = p < 0 ? p + 1 : p;
        y = q > 0.4 && q < 0.46 ? -13 : q > 0.46 && q < 0.52 ? 8 : Math.sin(q * 40) * 0.6;
      } else if (n == 1) {
        // Balken eines Spektrums
        if (k % 5 > 2) continue;
        const h = 4 + (s.h - 12) * vnoise(k * 0.5, t * (wild ? 9 : 2));
        gxRect(s.x + k, s.y + s.h - 3 - snap(h), 1, snap(h), col, 0.55, true);
        continue;
      } else y = (vnoise(k * 0.2 + n * 30, t * (wild ? 14 : 3)) - 0.5) * (wild ? 24 : 12) + Math.sin(k * 0.4 + t * 5) * 2;
      gxRect(s.x + k, snap(s.y + s.h / 2 + y), 1, 1, col, 0.85, true);
    }
  });
}

/**
 * Klick-Bildschirm: Labor, im Brutzylinder treibt das schlafende Wesen. w = 0 beim Warten, 0 … 1 beim Erwachen
 * (Auge geht auf, Glas springt, Alarm, zum Schluss grüner Blitz).
 */
function drawIntroClick(w = 0) {
  const t = tt,
    T = TITLE_TANK,
    wild = w > 0,
    pulse = 0.5 + 0.5 * Math.sin(INTRO.t * 2.4),
    alarm = 0.5 + 0.5 * Math.sin(t * (wild ? 14 : 1.7)),
    shake = wild ? Math.round((hash(Math.floor(t * 24), 1) - 0.5) * 3 * w) : 0; // nur beim Erwachen, höchstens 1,5 Spielpixel
  gxRect(0, 0, LW, LH, '#000');
  gxGroup({ x: shake });
  gxImg(titleImg('introLab'), 0, 0);
  drawIntroScreens(t, wild);

  // Nährlösung glimmt, das Wesen treibt auf und ab
  introHalo(T.x, 140, 70, '#7dff5e', 0.12 + pulse * 0.07);
  const beast = vistaArt('introBeast'),
    bx = snap(T.x - beast.w / 2 + Math.sin(t * 0.7) * 1.5),
    by = snap(T.y0 + 8 + Math.sin(t * 1.1) * 2.5),
    twitch = !wild && t % 5.5 < 0.18 ? 1 : 0; // ab und zu ein Zucken
  gxImg(beast.img, bx + twitch, by, { tint: wild ? '#ffd8c0' : '#a8c8a0' });
  gxGlow(T.x, 140, 62, '#8aff6a', 0.22 + pulse * 0.14);
  // Auge: im Schlaf nur ein roter Spalt, beim Erwachen reißt es auf
  const ex = bx + twitch + TITLE_BEAST_EYE.x,
    ey = by + TITLE_BEAST_EYE.y,
    open = clamp(w * 5, 0, 1);
  if (open > 0) {
    const h = Math.round(open * 4);
    for (let j = -h; j <= h; j++) {
      const half = Math.sqrt(1 - (j / (h + 1)) ** 2) * 6.5;
      gxRect(snap(ex - half), ey + j, snap(half * 2), 1, Math.abs(j) == h ? '#ff6a24' : '#ffc24a');
    }
    gxRect(ex - 1, ey - h, 1.5, h * 2 + 1, '#120204');
    gxRect(ex - 4, ey - 2, 1, 1, '#ffffff');
    gxGlow(ex, ey, 20 + 26 * w, '#ff5a1e', 0.9 * open);
  } else gxGlow(ex, ey, 9, '#ff3b30', 0.25 + 0.2 * pulse);

  // Blasen, dann das Glas: Glanzstreifen links, schwacher rechts, Sprünge
  for (const b of INTRO.bubbles) {
    gxRect(snap(b.x), snap(b.y), b.r, b.r, '#c6ff9e', 0.55, true);
    if (b.r > 1) gxRect(snap(b.x), snap(b.y), 0.5, 0.5, '#ffffff', 0.9);
  }
  gxRect(T.x - T.rx + 5, T.y0 + 6, 3, T.y1 - T.y0 - 14, '#d8ffe0', 0.16, true);
  gxRect(T.x - T.rx + 10, T.y0 + 6, 1, T.y1 - T.y0 - 30, '#d8ffe0', 0.12, true);
  gxRect(T.x + T.rx - 7, T.y0 + 10, 1.5, T.y1 - T.y0 - 40, '#d8ffe0', 0.1, true);
  if (INTRO.cracks && wild) gxImg(titleImg('introCrack' + (INTRO.cracks - 1)), T.x - T.rx, T.y0);

  // Rotes Alarmlicht an den Seiten, Dunst über dem Gitterboden, dunkle Ränder
  for (const s of [-1, 1]) {
    gxGlow(240 + s * 214, 46, 80, '#ff2a1e', alarm * (wild ? 0.6 : 0.24));
    introHalo(240 + s * 214, 46, 110, '#ff2a1e', alarm * (wild ? 0.3 : 0.1));
  }
  for (let j = 0; j < 7; j++) {
    const fx = ((hash(j, 3) * 640 + t * (5 + j)) % 640) - 80;
    introHalo(fx, 250 + hash(j, 4) * 30, 70, '#5a8a6a', 0.05);
  }
  gxGradRect('h', 0, 0, 120, LH, [[0, '#000000e0'], [1, '#00000000']]);
  gxGradRect('h', 360, 0, 120, LH, [[0, '#00000000'], [1, '#000000e0']]);
  gxGradRect('v', 0, 226, LW, 94, [[0, '#00000000'], [0.6, '#000000c0'], [1, '#000000f0']]);
  gxEndGroup();

  // Schluss des Erwachens: grüner Blitz, dann schwarz
  const flash = clamp((w - 0.62) / 0.16, 0, 1),
    dark = clamp((w - 0.8) / 0.2, 0, 1);
  if (flash > 0) gxRect(0, 0, LW, LH, '#d8ffb0', flash * 0.9);
  if (dark > 0) gxRect(0, 0, LW, LH, '#000000', dark);

  // Überschrift oben und Aufforderung unten verschwinden beim Erwachen
  const a = clamp(1 - w * 5, 0, 1);
  if (a <= 0) return;
  ctx.globalAlpha = a;
  ctx.fillStyle = '#05070bb0';
  ctx.fillRect(0, 14, W, 42);
  const jit = Math.sin(t * 7) > 0.96 ? 3 : 1; // ab und zu springt der Farbversatz
  txt('DER SCHWARM ERWACHT', W / 2 - jit, 47, 24, '#ff3b6b88');
  txt('DER SCHWARM ERWACHT', W / 2 + jit, 47, 24, '#38e8ff88');
  txt('DER SCHWARM ERWACHT', W / 2, 47, 24, '#e8f1f4');
  ctx.globalAlpha = a * (0.6 + pulse * 0.4);
  txt('Klicken oder beliebige Taste drücken', W / 2, 562, 16, '#c6ff5e');
  ctx.globalAlpha = a;
  txt('Ton an · Kopfhörer empfohlen', W / 2, 594, 14, '#8496a3', undefined, 500);
  ctx.globalAlpha = 1;
  // Klick irgendwo startet
  hot(0, 0, W, H, { click: introNext });
}

/** Programmzeilen auf dem Röhrenmonitor: bunte Blöcke statt lesbarer Schrift, tippen sich ein und rollen hoch. */
function drawIntroCode(t) {
  const C = TITLE_CRT,
    done = t * 5 + 6, // so viele Zeilen sind getippt
    cols = ['#7dff8a', '#38e8ff', '#ffd25e', '#c6ff5e'];
  for (let r = 0; r < 11; r++) {
    const line = Math.floor(done) - 10 + r,
      typed = r == 10 ? done % 1 : 1;
    let x = C.x + 9 + Math.floor(hash(line, 1) * 3) * 5; // Einrückung
    for (let k = 0; k < 4; k++) {
      const w = 4 + Math.floor(hash(line * 5 + k, 2) * 12);
      if (x + w > C.x + C.w - 8 || k / 4 > typed) break;
      gxRect(x, C.y + 6 + r * 4, w, 1.5, cols[Math.floor(hash(line * 5 + k, 3) * 4)], 0.7, true);
      x += w + 2;
    }
  }
  gxGlow(C.x + C.w / 2, C.y + C.h / 2, 56, '#5dff8a', 0.2 + 0.03 * Math.sin(t * 40));
}

/** Entwickler-Intro: Brot mit Controller, umlaufendes Leuchten mit Ping, Schriftzug und Logo. */
function drawIntroStudio() {
  const t = INTRO.t,
    fadeIn = clamp(t / 0.8, 0, 1),
    fadeOut = clamp((STUDIO.end - t) / 0.6, 0, 1),
    vis = Math.min(fadeIn, fadeOut),
    lapT = (t - STUDIO.glowStart) / STUDIO.glowLap, // 0..1 während der Runde
    afterPing = t - (STUDIO.glowStart + STUDIO.glowLap);
  const flick = 0.94 + 0.06 * vnoise(t * 9, 3); // die Lampe flackert kaum merklich
  gxRect(0, 0, LW, LH, '#000');
  // Alles Sichtbare liegt in einer Gruppe, die ein- und ausblendet
  gxGroup({ a: vis });
  gxImg(titleImg('introDesk'), 0, 0);
  drawIntroCode(t);
  // Lichtkegel der Lampe, warmer Schein hinter dem Brot, nach dem Ping kurz heller
  const flash = afterPing > 0 ? Math.max(0, 1 - afterPing / 0.9) : 0;
  introHalo(240, 140, 130, '#ffb868', (0.13 + flash * 0.1) * flick);
  gxGlow(240, 50, 34, '#ffe0a0', 0.8 * vis * flick);
  gxGlow(240, 140, 90, '#ffa050', (0.1 + flash * 0.1) * vis * flick);
  // Staub tanzt im Licht
  for (let j = 0; j < 26; j++) {
    const x = 240 + (hash(j, 1) - 0.5) * 170 + Math.sin(t * 0.5 + j) * 6,
      y = 60 + ((hash(j, 2) * 110 + t * (2 + hash(j, 3) * 3)) % 110);
    gxRect(snap(x), snap(y), 0.5, 0.5, '#ffe6b8', 0.25 + 0.35 * Math.sin(t + j * 2) ** 2, true);
  }
  const bread = vistaArt('introBread'),
    bx = 240 - bread.w / 2,
    by = 144 - bread.h / 2;
  gxImg(bread.sh, bx + 3, by + 6);
  gxImg(bread.img, bx, by);
  // Frisch aus dem Ofen: Dampf zieht in Schlangenlinien ab
  for (let j = 0; j < 30; j++) {
    const p = (t * 0.22 + j / 30) % 1,
      col = j % 3;
    gxCircle(214 + col * 26 + Math.sin(p * 7 + col * 2 + t) * 5, 116 - p * 52, 1 + p * 4, '#e8dcc8', 0.09 * Math.sin(p * Math.PI));
  }
  // Nach dem Ping: das Brot leuchtet kurz auf
  if (flash > 0) gxImg(bread.img, bx, by, { a: flash * 0.22, add: true });

  // Leuchten: ein Lichtpunkt mit Schweif läuft einmal um das Brot (additive Pixel mit weichem Schein)
  if (lapT > 0 && lapT < 1) {
    const head = -Math.PI / 2 + lapT * TAU;
    for (let k = 0; k < 80; k++) {
      const a = head - k * 0.0175;
      if (a < -Math.PI / 2) break;
      const [x, y] = ringPoint(a),
        fall = 1 - k / 80,
        s = k < 4 ? 2 : 1;
      gxRect(snap(x - s / 2), snap(y - s / 2), s, s, k < 6 ? '#ffffff' : '#c6ff5e', k < 6 ? fall : fall * 0.8, true);
      if (k % 6 == 0) gxGlow(x, y, 8, '#c6ff5e', fall * 0.5 * vis);
    }
  }
  // Ping: die ganze Bahn leuchtet einmal auf und verglimmt
  if (flash > 0) {
    for (let k = 0; k < 440; k++) {
      const [x, y] = ringPoint((k / 440) * TAU);
      gxRect(snap(x), snap(y), 1, 1, '#c6ff5e', flash * 0.7, true);
      if (k % 20 == 0) gxGlow(x, y, 12, '#c6ff5e', flash * 0.4 * vis);
    }
  }
  // Controller zuletzt: das Leuchten läuft hinter ihm durch
  const pad = vistaArt('introPad');
  gxImg(pad.sh, 240 - pad.w / 2 + 2, 170);
  gxImg(pad.img, 240 - pad.w / 2, 166);
  gxEndGroup();

  // Schriftzug und Logo (Overlay, scharf)
  const textA = clamp((t - STUDIO.textIn) / 0.6, 0, 1) * fadeOut,
    logoA = clamp((t - STUDIO.logoIn) / 0.6, 0, 1) * fadeOut;
  ctx.globalAlpha = textA;
  txt('a bready game experiment', W / 2, 486, 16, '#e3d2b4');
  ctx.globalAlpha = logoA;
  // Logo: Symbol aus der Sprite-Datei, daneben der Name mit leichtem Cyan-Schatten, als Gruppe mittig
  ctx.font = `16px ${PXF}`; // dieselbe Schrift, die txt() für Größe 24 nimmt
  const name = 'GlowishCoding',
    iconW = 60,
    gap = 18,
    groupW = iconW + gap + ctx.measureText(name).width,
    gx = W / 2 - groupW / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(SP.glowish.img, gx, 524, iconW, 36);
  txt(name, gx + iconW + gap + 3, 559, 24, '#38e8ff55', 'left');
  txt(name, gx + iconW + gap, 556, 24, '#e8f1f4', 'left');
  ctx.globalAlpha = 1;
  // Klick überspringt
  hot(0, 0, W, H, { click: () => INTRO.t > 0.4 && introNext() });
}

/** Zeichnet die aktuelle Intro-Stufe. */
function drawIntro() {
  if (INTRO.stage == 'click') drawIntroClick();
  else if (INTRO.stage == 'wake') drawIntroClick(clamp(INTRO.t / WAKE.end, 0.001, 1));
  else drawIntroStudio();
}

/** Nach dem Intro blendet der Titel aus Schwarz auf (über alles gezeichnet). */
function drawIntroFade(dt) {
  if (INTRO.fade <= 0) return;
  INTRO.fade = Math.max(0, INTRO.fade - dt * 1.5);
  ctx.fillStyle = `rgba(0,0,0,${INTRO.fade})`;
  ctx.fillRect(0, 0, W, H);
}
