/* Biostorm · Intro bei jedem Start: erst ein Klick-Bildschirm (Browser geben Ton erst nach einer Eingabe frei),
   dann das Entwickler-Intro mit dem Pixel-Brot, um das ein Leuchten läuft und mit einem Ping endet. Danach Titel. */

/**
 * Zustand des Intros.
 * stage: 'click' (wartet auf Klick/Taste) oder 'studio' (Entwickler-Intro), t: Sekunden in der aktuellen Stufe,
 * spores: aufsteigende Sporen auf dem Klick-Bildschirm, glowed/pinged: Schimmern bzw. Ping schon gespielt, fade: Einblenden des Titels (1 → 0).
 */
const INTRO = { stage: 'click', t: 0, spores: [], pinged: false, glowed: false, fade: 0 };

/** Ablauf des Entwickler-Intros in Sekunden. */
const STUDIO = {
  glowStart: 0.9, // Leuchten beginnt seine Runde um das Brot
  glowLap: 1.7, // Dauer einer Runde, am Ende kommt der Ping
  textIn: 1.3, // "a bready game experiment" blendet ein
  logoIn: 1.9, // Logo blendet ein
  end: 5.2 // Übergang zum Titel
};

/** Mittelpunkt und Halbachsen der Leuchtbahn um das Brot (Weltpixel, 480x320). */
const BREAD_RING = { x: 240, y: 117, a: 52, b: 28 };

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

/** Nächste Intro-Stufe: Klick-Bildschirm → Entwickler-Intro → Titel. */
function introNext() {
  if (INTRO.stage == 'click') {
    audioInit(); // spätestens hier ist eine echte Eingabe passiert, der Ton darf starten
    sfx('wake');
    INTRO.stage = 'studio';
    INTRO.t = 0;
    return;
  }
  // Entwickler-Intro beendet oder übersprungen: Titel mit weichem Einblenden
  state = 'title';
  INTRO.fade = 1;
  setSong('title');
}

/** Intro rechnen: Zeit, Sporen, Leuchten und Ping, Tasten zum Weiterschalten. */
function updIntro(dt) {
  INTRO.t += dt;
  if (INTRO.stage == 'click') {
    // Sporen steigen aus der Kapsel auf
    if (Math.random() < dt * 14)
      INTRO.spores.push({
        x: 240 + R(-16, 16),
        y: 128 + R(-10, 20),
        vx: R(-4, 4),
        vy: R(-14, -6),
        l: R(2, 4)
      });
    for (const s of INTRO.spores) {
      s.x += (s.vx + Math.sin(tt * 2 + s.y * 0.1) * 3) * dt;
      s.y += s.vy * dt;
      s.l -= dt;
    }
    INTRO.spores = INTRO.spores.filter(s => s.l > 0);
    if (introKey()) introNext();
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
  const g = L.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(
    0,
    col +
      Math.round(alpha * 255)
        .toString(16)
        .padStart(2, '0')
  );
  g.addColorStop(1, col + '00');
  L.fillStyle = g;
  L.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Klick-Bildschirm: Bio-Kapsel in der Halterung, Scan-Ringe, Sporen, Aufforderung zum Klicken. */
function drawIntroClick() {
  const t = INTRO.t,
    pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
  L.fillStyle = '#000';
  L.fillRect(0, 0, LW, LH);
  introHalo(240, 128, 90, '#c6ff5e', 0.1 + pulse * 0.08);
  // Scan-Ringe laufen langsam von der Kapsel nach außen
  for (let k = 0; k < 3; k++) {
    const p = (t * 0.35 + k / 3) % 1;
    L.strokeStyle = `rgba(56,232,255,${(1 - p) * 0.25})`;
    L.lineWidth = 1;
    L.beginPath();
    L.ellipse(240, 150, 20 + p * 150, (20 + p * 150) * 0.28, 0, 0, TAU);
    L.stroke();
  }
  L.drawImage(SP.introPod.sh, 212, 100);
  L.drawImage(SP.introPod.img, 210, 96);
  // Sporen als einzelne Pixel, verblassen nach oben
  for (const s of INTRO.spores) {
    L.fillStyle = `rgba(198,255,94,${Math.min(1, s.l / 2)})`;
    L.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
  }
  // Überschrift mit leichtem Farbversatz wie das Titel-Logo
  const jit = Math.sin(t * 7) > 0.96 ? 3 : 1;
  txt('DER SCHWARM ERWACHT', W / 2 - jit, 150, 24, '#ff3b6b88');
  txt('DER SCHWARM ERWACHT', W / 2 + jit, 150, 24, '#38e8ff88');
  txt('DER SCHWARM ERWACHT', W / 2, 150, 24, '#e8f1f4');
  ctx.globalAlpha = 0.6 + pulse * 0.4;
  txt('Klicken oder beliebige Taste drücken', W / 2, 420, 16, '#c6ff5e');
  ctx.globalAlpha = 1;
  txt('Ton an · Kopfhörer empfohlen', W / 2, 458, 14, '#6f8794', undefined, 500);
  // Klick irgendwo startet
  hot(0, 0, W, H, { click: introNext });
}

/** Entwickler-Intro: Brot mit Controller, umlaufendes Leuchten mit Ping, Schriftzug und Logo. */
function drawIntroStudio() {
  const t = INTRO.t,
    fadeIn = clamp(t / 0.8, 0, 1),
    fadeOut = clamp((STUDIO.end - t) / 0.6, 0, 1),
    vis = Math.min(fadeIn, fadeOut),
    lapT = (t - STUDIO.glowStart) / STUDIO.glowLap, // 0..1 während der Runde
    afterPing = t - (STUDIO.glowStart + STUDIO.glowLap);
  L.fillStyle = '#000';
  L.fillRect(0, 0, LW, LH);
  L.globalAlpha = vis;
  // Warmer Schein hinter dem Brot, nach dem Ping kurz heller
  const flash = afterPing > 0 ? Math.max(0, 1 - afterPing / 0.9) : 0;
  introHalo(240, 120, 110, '#c2602a', 0.16 + flash * 0.2);
  // Kabel: vom Controller nach links in einer Schlaufe ins Dunkel
  L.strokeStyle = '#2a3440';
  L.lineWidth = 1;
  L.beginPath();
  L.moveTo(209, 143);
  L.bezierCurveTo(196, 140, 192, 156, 182, 150);
  L.bezierCurveTo(172, 144, 170, 156, 160, 152);
  L.stroke();
  L.drawImage(SP.bread.sh, 194, 96);
  L.drawImage(SP.bread.img, 192, 92);
  // Nach dem Ping: das Brot blitzt kurz weiß auf
  if (flash > 0) {
    L.globalAlpha = vis * flash * 0.35;
    L.drawImage(SP.bread.wh, 192, 92);
  }
  L.globalAlpha = 1;

  // Leuchten: ein Lichtpunkt mit Schweif läuft einmal um das Brot (Pixel auf der Welt-Ebene, additiv, mit weichem Schein)
  L.save();
  L.globalCompositeOperation = 'lighter';
  L.shadowColor = '#c6ff5e';
  L.shadowBlur = 6;
  if (lapT > 0 && lapT < 1) {
    const head = -Math.PI / 2 + lapT * TAU;
    for (let k = 0; k < 40; k++) {
      const a = head - k * 0.035;
      if (a < -Math.PI / 2) break;
      const [x, y] = ringPoint(a),
        fall = 1 - k / 40;
      L.fillStyle = k < 3 ? `rgba(255,255,255,${fall})` : `rgba(198,255,94,${fall * 0.8})`;
      const s = k < 2 ? 2 : 1;
      L.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
    }
  }
  // Ping: die ganze Bahn leuchtet einmal auf und verglimmt
  if (flash > 0) {
    L.fillStyle = `rgba(198,255,94,${flash * 0.7})`;
    for (let k = 0; k < 220; k++) {
      const [x, y] = ringPoint((k / 220) * TAU);
      L.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
  L.restore();
  // Controller zuletzt: das Leuchten läuft hinter ihm durch
  L.globalAlpha = vis;
  L.drawImage(SP.pad.sh, 210, 134);
  L.drawImage(SP.pad.img, 208, 130);
  L.globalAlpha = 1;

  // Schriftzug und Logo (Overlay, scharf)
  const textA = clamp((t - STUDIO.textIn) / 0.6, 0, 1) * fadeOut,
    logoA = clamp((t - STUDIO.logoIn) / 0.6, 0, 1) * fadeOut;
  ctx.globalAlpha = textA;
  txt('a bready game experiment', W / 2, 386, 16, '#e3d2b4');
  ctx.globalAlpha = logoA;
  // Logo: Symbol aus der Sprite-Datei, daneben der Name mit leichtem Cyan-Schatten, als Gruppe mittig
  ctx.font = `16px ${PXF}`; // dieselbe Schrift, die txt() für Größe 24 nimmt
  const name = 'GlowishCoding',
    iconW = 60,
    gap = 18,
    groupW = iconW + gap + ctx.measureText(name).width,
    gx = W / 2 - groupW / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(SP.glowish.img, gx, 440, iconW, 36);
  txt(name, gx + iconW + gap + 3, 475, 24, '#38e8ff55', 'left');
  txt(name, gx + iconW + gap, 472, 24, '#e8f1f4', 'left');
  ctx.globalAlpha = 1;
  // Klick überspringt
  hot(0, 0, W, H, { click: () => INTRO.t > 0.4 && introNext() });
}

/** Zeichnet die aktuelle Intro-Stufe. */
function drawIntro() {
  if (INTRO.stage == 'click') drawIntroClick();
  else drawIntroStudio();
}

/** Nach dem Intro blendet der Titel aus Schwarz auf (über alles gezeichnet). */
function drawIntroFade(dt) {
  if (INTRO.fade <= 0) return;
  INTRO.fade = Math.max(0, INTRO.fade - dt * 1.5);
  ctx.fillStyle = `rgba(0,0,0,${INTRO.fade})`;
  ctx.fillRect(0, 0, W, H);
}
