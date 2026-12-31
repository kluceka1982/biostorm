/* Biostorm · Boss-Bühne: Anflug, Auftritt, Bedrohung im Kampf und Abgang für alle Endbosse

   Phil (2026-12-10): Bosse sollen bedrohlicher wirken, Auftritt und Abgang dramatischer sein, auch bei
   künftigen Bossen. Deshalb steckt alles, was nicht zur Taktik eines Bosses gehört, hier an einer Stelle.
   Ein neuer Boss bekommt den ganzen Ablauf automatisch; mit einem Eintrag in BOSS_SHOW wird er persönlich
   (Farbe, Beiname, Todesart, Aura, Teilchen).

   Ablauf:
   1. Anflug (Bosswarnung, G.phase 'warn'): Das Licht wird dunkler, der Bildrand pulsiert rot, und der
      riesige Schatten des Bosses zieht über die Piloten hinweg nach vorn.
   2. Auftritt (b.intro, BOSS_CFG.introTime): Dreh aus der Tiefe (js/mode7.js, M7_BOSS_T), dann die Landung
      mit Druckwelle und Staubring, danach erwacht der Boss (Schwachstellen glühen auf) und sein Name steht
      kurz groß im Bild (nur Name und Beiname, nie ein Taktik-Hinweis).
   3. Kampf: dunkler Bildrand, Schatten am Boden, Aura je Boss, Herzschlag-Leuchten; in der Wut-Phase
      färbt sich der Rand rot.
   4. Abgang (b.dying, BOSS_SHOW_CFG.dieTime): Der Boss zuckt, Risse brechen leuchtend auf, die Explosionen
      werden immer dichter, er glüht weiß auf (dazu je Boss: platzen, versinken, zerspringen, schmelzen,
      in sich zusammenfallen, Kernschmelze). Kurz vor dem Knall läuft alles in Zeitlupe, dann folgen
      Blitz, Druckwelle und Trümmer.

   Online: Logik (Landung, Zeitlupe, Abgang) rechnet nur der Gastgeber in G.boss (b.landed, b.slow, b.dieT),
   einmalige Effekte gehen über pfxNet() an den Gast, alles andere wird aus dem Zustand gezeichnet.

   Haken für Bosse mit eigenem Auftritt/Abgang (Schwarmherz, js/heart.js): BOSS_EXT[k].intro(b, dt) und
   BOSS_EXT[k].death(b, dt) in js/boss.js; liefern sie true, übernimmt der Boss das Bild selbst.
   Einzelne Bausteine (bossShowLand, bossShowFinale) dürfen sie trotzdem aufrufen. Der Namenszug startet,
   sobald b.cardAt gesetzt ist (Boss-Zeit b.t; bossShowLand setzt ihn), ein eigener Auftritt setzt ihn selbst.

   Abschnitt 6 enthält die kleine Bühne der Mini-Bosse (kurzer Auftritt, Schatten, Aura, Nachbild beim Abgang).

   Eingehängt in: boss.js (mkBoss, updBoss, updBossDeath, bossDie), render.js (drawWorld, reticle),
   ui.js (drawPlay: Namenszug), main.js (Zeitlupe), particles.js (pfxBossAmbient), feedback.js (Rumble).
   Globale Namen beginnen mit bossShow / BOSS_SHOW / BSHOW. */

/* ---------- 1. Einstellungen ---------- */

/** Zeiten und Stärken des allgemeinen Ablaufs (Sekunden, Deckkraft 0–1). */
const BOSS_SHOW_CFG = {
  flyT: 3, // so viele Sekunden vor Ende der Warnung zieht der Schatten über das Feld (längere Warnungen: nur am Schluss)
  flyScale: 2.6, // Größe des Schattens beim Überflug (er ist nah über den Piloten)
  flyAlpha: 0.5,
  warnDim: 0.32, // so dunkel wird die Welt während der Warnung
  vignette: 0.42, // dunkler Bildrand im Kampf
  card: true, // Namenszug beim Auftritt (Phil entscheidet)
  cardFrom: 0.15, // Sekunden nach der Landung erscheint der Name ...
  cardLen: 2.6, // ... und bleibt so lange (die letzte halbe Sekunde blendet er aus)
  shadowDx: 10, // Schatten am Boden: Versatz in Spielpixeln (Licht von oben links) ...
  shadowDy: 22,
  shadowScale: 0.86, // ... kleiner, weil der Boden weit unter dem Boss liegt
  shadowAlpha: 0.38,
  dieTime: 4.6, // Dauer des Abgangs (vorher 2,8 s)
  slowAt: 0.75, // so viele Sekunden (Spielzeit) vor dem Knall beginnt die Zeitlupe ...
  slowK: 0.35, // ... mit diesem Tempo (0,75 s Spielzeit dauern so gut 2 echte Sekunden)
  glowAt: 0.72 // ab diesem Anteil des Abgangs glüht der Boss weiß auf, die Explosionen werden ruhiger
};

/**
 * Persönlicher Auftritt je Boss (Schlüssel = bk aus LV). Fehlt ein Eintrag, gelten die Standardwerte
 * (Farbe des Sektors, Tod 'burst', keine Aura). Felder:
 *   sub     Beiname im Namenszug (deutsch, Übersetzung in I18N)
 *   col     Leitfarbe (Leuchten, Risse, Rand), hot heller Kern der Risse
 *   size    halbe Größe des Körpers in Logik-Pixeln (für Risse, Explosionen, Teilchen; sonst b.r)
 *   die     Todesart: 'burst' platzt, 'sink' versinkt kippend in der Tiefe, 'shatter' zerspringt,
 *           'melt' glüht und läuft aus, 'implode' fällt in sich zusammen, 'meltdown' Kernschmelze,
 *           'crumble' zerfällt zu Staub (ab v0.4.42, Vorläufergruft)
 *           'eclipse' Sonnenfinsternis (eine schwarze Scheibe schiebt sich vor ihn, das Bild wird dunkel,
 *           dann bricht die Korona als weißer Blitz hervor)
 *   aura    (b, x, y, s) zeichnet die Bedrohung hinter dem Boss (Spielpixel, s = Größe in Spielpixeln)
 *   amb     (b, chance) erzeugt laufende Teilchen um den Boss (Logik-Koordinaten, wie pfxBossAmbient)
 *   fly     false = kein Schatten-Überflug in der Warnung (Bosse mit eigener Anflugsequenz)
 */
const BOSS_SHOW = {
  mother: {
    sub: 'Herrin der Brut',
    col: '#ff5c8a',
    hot: '#ffd0e0',
    size: 80,
    die: 'burst',
    aura: (b, x, y, s) => bossShowAuraFlesh(b, x, y, s, '#ff3b6b'),
    amb: (b, chance) => {
      // Schleim tropft vom Panzer
      if (chance(6)) pfxDrops(b.x + R(-60, 60), b.y + R(10, 50), 1, '#b85a6f', Math.PI / 2, 0.3, 20, 70);
      if (chance(3)) pfxSmoke(b.x + R(-70, 70), b.y + R(-30, 40), 1, '#5f7a4a', 6, 0.5, 1.2);
    }
  },
  levi: {
    sub: 'Herr der Tiefe',
    col: '#7fe3ff',
    hot: '#e8fbff',
    size: 90,
    die: 'sink',
    aura: (b, x, y, s) => bossShowAuraArcs(b, x, y, s, '#9cf0ff'),
    amb: (b, chance) => {
      if (chance(5)) pfxSmoke(b.x + R(-90, 90), b.y + R(-40, 50), 1, '#6f6a9c', 10, 0.6, 1.6);
    }
  },
  bastion: {
    sub: 'Wächterin von Kerberos',
    col: '#ff3b30',
    hot: '#ffe0a0',
    size: 100,
    die: 'meltdown',
    aura: (b, x, y, s) => bossShowAuraSearch(b, x, y, s),
    amb: (b, chance) => {
      // Dampf aus den Ventilen links und rechts am Rumpf
      if (chance(4)) pfxSmoke(b.x + pick([-95, 95]), b.y + R(-40, 40), 1, '#8a909c', 5, 0.5, 0.9);
    }
  },
  cryo: {
    sub: 'Der ewige Frost',
    col: '#9fe6ff',
    hot: '#ffffff',
    size: 85,
    die: 'shatter',
    aura: (b, x, y, s) => bossShowAuraFrost(b, x, y, s),
    amb: (b, chance) => {
      if (chance(7)) pfxSmoke(b.x + R(-90, 90), b.y + R(0, 60), 1, '#cfe8f4', 8, 0.5, 1.4);
      if (chance(6)) pfxEmbers(b.x + R(-80, 80), b.y + R(-40, 40), 1, '#e8fbff', 30);
    }
  },
  admiral: {
    sub: 'Kommandant der Toten',
    col: '#7affc0',
    hot: '#e0fff0',
    size: 95,
    die: 'sink',
    aura: (b, x, y, s) => bossShowAuraGhost(b, x, y, s),
    amb: (b, chance) => {
      if (chance(4)) pfxSparks(b.x + R(-80, 80), b.y + R(-50, 50), 2, '#ffcf6a', Math.PI / 2, 1.2, 40, 140, 0.4);
      if (chance(3)) pfxEmbers(b.x + R(-70, 70), b.y + R(-40, 40), 1, '#7affc0', 40);
    }
  },
  anvil: {
    sub: 'Herr der Glut',
    col: '#ff8a2a',
    hot: '#fff0b0',
    size: 90,
    die: 'melt',
    aura: (b, x, y, s) => bossShowAuraHeat(b, x, y, s),
    amb: (b, chance) => {
      if (chance(14)) pfxEmbers(b.x + R(-80, 80), b.y + R(-30, 50), 1, pick(['#ff8a2a', '#ffc24a', '#ff4a1a']), 60);
      if (chance(3)) pfxSmoke(b.x + R(-60, 60), b.y + R(-40, 0), 1, '#4a3a32', 8, 0.7, 1.5);
    }
  },
  horizon: {
    sub: 'Das Ende des Lichts',
    col: '#a57aff',
    hot: '#ffe8c0',
    size: 90,
    die: 'implode',
    aura: (b, x, y, s) => bossShowAuraVoid(b, x, y, s)
  },
  helio: {
    sub: 'Der Sonnentrinker',
    col: '#ffd25a',
    hot: '#fffbe0',
    size: 100,
    die: 'eclipse',
    aura: (b, x, y, s) => bossShowAuraCorona(b, x, y, s),
    amb: (b, chance) => {
      // Glut steigt vom Stern auf und umspielt ihn wie ein Flammenkranz
      if (chance(10)) pfxEmbers(b.x + R(-110, 110), b.y + R(-20, 70), 1, pick(['#ffd25a', '#fff2b0', '#ff9a3a']), 70);
      if (chance(2)) pfxSparks(b.x + R(-60, 60), b.y + R(40, 90), 1, '#fff2b0', -Math.PI / 2, 0.6, 40, 120, 0.5);
    }
  },
  // Schwarmherz (js/heart.js): eigene Anflugsequenz im Finale-Thread, deshalb kein Schatten-Überflug
  heart: { sub: 'Herz des Schwarms', col: '#ff3b6b', hot: '#ffd0a0', size: 110, die: 'burst', fly: false }
};

/** Eintrag des Bosses k (mit Standardwerten für Bosse ohne eigenen Eintrag). */
function bossShowOf(k) {
  const o = BOSS_SHOW[k] || {};
  return {
    sub: o.sub || '',
    col: o.col || PAL.rim || '#ff3b6b',
    hot: o.hot || '#ffffff',
    size: o.size || 0,
    die: o.die || 'burst',
    aura: o.aura || null,
    amb: o.amb || null,
    fly: o.fly !== false
  };
}

/** Rein lokaler Zustand für Effekte, die den Boss überdauern (Schlussblitz, Nachglühen). Nicht im Netz. */
const BSHOW = {
  pass: false, // true, solange ein Schatten oder Überzug gezeichnet wird (reticle() zeichnet dann nichts)
  ghost: null, // Boss-Modell für den Schatten-Überflug in der Warnung (nur zum Zeichnen)
  flash: 0, // weißer Schlussblitz über der Welt (klingt ab)
  wave: null, // große Druckwelle des Schlussknalls { x, y, t }
  glow: null, // Nachglühen an der Stelle des Bosses { x, y, t, c }
  filters: [], // Vorrat an Alpha-Filtern für flache Schatten
  fi: 0
};

/* ---------- 2. Logik (nur Gastgeber, aus js/boss.js aufgerufen) ---------- */

/** Größe des Bosses in Logik-Pixeln (halbe Breite des Körpers). */
const bossShowSize = b => bossShowOf(b.k).size || b.r || 60;

/**
 * Auftritt pro Bild, solange b.intro > 0: Nach dem Dreh aus der Tiefe landet der Boss (einmal b.landed).
 * Danach erwacht er bis zum Ende von b.intro (Zeichnen: bossShowAwake).
 */
function bossShowIntro(b, dt) {
  if (!b.landed && b.t >= M7_BOSS_T) {
    b.landed = 1;
    bossShowLand(b);
  }
}

/** Startet den Namenszug jetzt (für Bosse mit eigenem Auftritt, z. B. das Schwarmherz). */
function bossShowTitle(b) {
  b.cardAt = b.t;
}

/** Landung: Druckwelle, Staubring, Lichtblitz, tiefer Schlag. Auch für Bosse mit eigenem Auftritt nutzbar. */
function bossShowLand(b) {
  b.landed = 1;
  b.cardAt = b.t; // ab jetzt läuft der Namenszug (bossShowCard)
  addShake(5);
  sfx(sfxHas('bossLand') ? 'bossLand' : 'boom', 1);
  pfxNet('bossLand', b.x, b.y, b.k);
}

/**
 * Abgang pro Bild (b.dying): Kettenexplosionen werden dichter, Zeitlupe kurz vor dem Ende.
 * Liefert true, sobald der Schlussknall erfolgt ist (dann verteilt js/boss.js die Belohnung).
 */
function bossShowDeath(b, dt) {
  const C = BOSS_SHOW_CFG,
    S = bossShowOf(b.k),
    a = bossShowDieA(b),
    size = bossShowSize(b);
  b.dieT -= dt;
  b.beam = null;
  // Zeitlupe kurz vor dem Knall (wirkt über bossSlow() in js/main.js auf das ganze Spiel)
  b.slow = b.dieT < C.slowAt && !m7ReducedMotion() ? C.slowK : 1;
  // Explosionen am ganzen Körper: anfangs vereinzelt, dann immer dichter; vor dem Knall glüht er nur noch
  let rate = a < C.glowAt ? 4 + 26 * (a / C.glowAt) : 3;
  // Sonnenfinsternis: Sobald sich die Scheibe vorschiebt, wird es still und dunkel (kaum noch Explosionen)
  if (S.die == 'eclipse' && a > 0.4) rate *= 0.12;
  if (Math.random() < dt * rate) {
    const h = b.halves ? pick(b.halves) : b,
      ang = R(0, TAU),
      d = R(0.2, 0.95) * size;
    explode(h.x + Math.cos(ang) * d, h.y + Math.sin(ang) * d * 0.7, 14, pick([S.col, '#ffd25e', '#ffb02e', '#ffffff']), Math.random() < 0.3);
    sfx('boom', Math.random() < 0.3);
  }
  // Tod je Art: zusätzliche Teilchen (über das Netz, damit der Gast sie auch sieht)
  if (Math.random() < dt * 5) pfxNet('bossDying', b.x, b.y, b.k, Math.round(a * 100) / 100);
  if (a > 0.5) addShake(3);
  if (b.dieT > 0) return false;
  b.slow = 1;
  if (!b.boomed) bossShowFinale(b); // ein eigener Abgang kann den Knall schon früher ausgelöst haben
  return true;
}

/** Fortschritt des Abgangs von 0 (Beginn) bis 1 (Knall). */
const bossShowDieA = b => clamp(1 - b.dieT / (b.dieMax || BOSS_SHOW_CFG.dieTime), 0, 1);

/** Schlussknall: Blitz, große Druckwelle, Trümmer, je Todesart eigene Teilchen. Auch für eigene Abgänge nutzbar. */
function bossShowFinale(b) {
  const cx = b.halves ? W / 2 : b.x;
  b.boomed = 1;
  addShake(8);
  sfx(sfxHas('bossFinal') ? 'bossFinal' : 'boom', 1);
  explode(cx, b.y, 80, '#ffd25e', 1);
  pfxNet('bossEnd', cx, b.y, b.k);
}

/**
 * Tempo des Spiels: 1 normal, darunter Zeitlupe (Abgang eines Bosses, Innehalten im Kampf über b.ask). Gilt für Logik und Teilchen,
 * beim Gast über den Snapshot (b.slow).
 */
const bossSlow = () => (G && G.boss && (G.boss.dying ? G.boss.slow : G.boss.ask)) || 1;

/* ---------- 3. Einmalige Effekte (Gastgeber und Gast, über pfxNet) ---------- */

/** Landung: Lichtblitz, Staub- und Druckring, Funkenregen in der Bossfarbe. */
function bossShowLandFx(x, y, k) {
  const S = bossShowOf(k),
    M = pfxMat();
  pfxFlash(x, y, 30, '#ffffff', 0.15);
  pfxRing(x, y, 90, S.col, 0.6);
  pfxRing(x, y, 60, '#ffffff', 0.4);
  // Staubring am Boden: Rauch fliegt waagerecht nach außen
  for (let i = pfxN(16); i-- > 0; ) {
    const a = (i / 16) * TAU + R(-0.1, 0.1);
    pfxAdd(PK.SMOKE, x + Math.cos(a) * 50, y + Math.sin(a) * 32, Math.cos(a) * 190, Math.sin(a) * 110, R(0.6, 1.1), {
      c: M.smoke,
      s: R(0.6, 1),
      d: 1.6,
      a: R(0.35, 0.55),
      drift: PFX_CFG.scroll
    });
  }
  pfxEmbers(x, y, 14, S.col, 60);
  BSHOW.wave = { x: lx(x), y: lx(y), t: 0, size: 140, life: 0.7 };
}

/**
 * Laufende Teilchen beim Sterben je Todesart. a = Fortschritt 0–1.
 * burst: Fleisch und Schleim spritzt, sink: Gas und Rauch steigt auf, shatter: Eissplitter brechen ab,
 * melt: glühende Tropfen laufen herab, implode: Licht wird zur Mitte gesogen, meltdown: Funken und Dampf,
 * crumble: Steinbrocken bröckeln ab und Staub rieselt nach unten.
 */
function bossShowDyingFx(x, y, k, a) {
  const S = bossShowOf(k),
    M = pfxMat(),
    s = (S.size || 70) * 0.9,
    px = x + R(-s, s),
    py = y + R(-s * 0.6, s * 0.6);
  switch (S.die) {
    case 'burst':
      pfxDrops(px, py, 4, M.drop || S.col, null, 0, 60, 200);
      break;
    case 'sink':
      pfxSmoke(px, py, 2, M.smoke, 12, 0.8, 1.8);
      break;
    case 'shatter':
      pfxDebris(px, py, 2, M, 60, 220, 1.2);
      pfxSparks(px, py, 4, '#ffffff', null, 0, 60, 200, 0.4);
      break;
    case 'melt':
      pfxDrops(px, py, 3, '#ffb02e', Math.PI / 2, 0.4, 40, 120);
      pfxEmbers(px, py, 3, '#ff6a2a', 20);
      break;
    case 'implode':
      // Funken fliegen von außen zur Mitte
      for (let i = 0; i < 4; i++) {
        const ang = R(0, TAU),
          d = s * R(1.2, 2);
        pfxAdd(PK.SPARK, x + Math.cos(ang) * d, y + Math.sin(ang) * d, -Math.cos(ang) * d * 1.6, -Math.sin(ang) * d * 1.6, 0.6, {
          c: Math.random() < 0.4 ? '#ffffff' : S.col,
          g: 0,
          d: 1.5
        });
      }
      break;
    case 'meltdown':
      pfxSparks(px, py, 5, '#ffc24a', -Math.PI / 2, 1.0, 120, 320, 0.6);
      pfxSmoke(px, py, 1, '#8a909c', 8, 0.8, 1.2);
      break;
    case 'glitch':
      // Bildfehler: eckige Pixel in Magenta und Cyan springen waagerecht weg (Trugbild-Bastion)
      bossShowGlitchPix(px, py, 5, S, 180);
      break;
    case 'crumble':
      // Brocken fallen ab, grauer Staub rieselt, vereinzelt erlischt ein Runenfunke
      pfxDebris(px, py, 1, M, 20, 90, 1.4);
      pfxSmoke(px, py + 10, 2, '#7a868c', 10, 0.7, 1.6);
      if (Math.random() < 0.3) pfxEmbers(px, py, 1, S.col, 20);
      break;
    case 'eclipse':
      // Protuberanzen schießen am Rand der Scheibe hervor, solange noch Licht durchkommt
      if (a < 0.85) {
        const ang = R(0, TAU);
        pfxSparks(x + Math.cos(ang) * s, y + Math.sin(ang) * s * 0.8, 3, pick(['#fff2b0', '#ffd25a']), ang, 0.4, 60, 180, 0.5);
      }
      break;
  }
}

/** Eckige Bildfehler-Pixel (Todesart 'glitch'): n Stück, die mit bis zu v px/s waagerecht wegspringen. */
function bossShowGlitchPix(x, y, n, S, v) {
  for (let i = 0; i < pfxN(n); i++)
    pfxAdd(PK.SPARK, x + R(-8, 8), y + R(-6, 6), R(-v, v), R(-v, v) * 0.15, R(0.25, 0.7), {
      c: pick([S.col, '#78fff0', '#ffffff']),
      g: 0,
      d: 2.5,
      s: 2
    });
}

/** Schlussknall: Weißblitz, Druckwelle, Nachglühen, Trümmerkranz und Teilchen je Todesart. */
function bossShowEndFx(x, y, k) {
  const S = bossShowOf(k),
    M = pfxMat(),
    s = S.size || 70;
  BSHOW.flash = 1;
  BSHOW.wave = { x: lx(x), y: lx(y), t: 0, size: 300, life: 1.1 };
  BSHOW.glow = { x: lx(x), y: lx(y), t: 0, c: S.col };
  pfxBurst(x, y, 2, S.col);
  pfxRing(x, y, 200, '#ffffff', 0.8);
  pfxRing(x, y, 140, S.col, 1);
  pfxDebris(x, y, 14, M, 120, 380, 2);
  if (S.die == 'shatter') {
    for (let i = 0; i < 40; i++) {
      const [vx, vy] = pfxDir(R(0, TAU), R(120, 420));
      pfxAdd(PK.SPARK, x, y, vx, vy, R(0.6, 1.4), { c: pick(['#ffffff', '#bfefff', S.col]), g: 60, d: 1, s: 2 });
    }
    pfxDebris(x, y, 16, M, 160, 420, 2);
  } else if (S.die == 'burst' || S.die == 'melt') {
    pfxDrops(x, y, 40, S.die == 'melt' ? '#ffb02e' : M.drop || S.col, null, 0, 120, 380);
  } else if (S.die == 'implode') {
    pfxRing(x, y, 260, S.col, 1.4);
    pfxEmbers(x, y, 30, S.hot, 120);
  } else if (S.die == 'sink') {
    pfxSmoke(x, y, 14, M.smoke, s, 2, 2.6);
  } else if (S.die == 'meltdown') {
    pfxSparks(x, y, 60, '#ffc24a', -Math.PI / 2, 1.4, 200, 520, 1.4);
    pfxSmoke(x, y, 10, '#8a909c', s, 1.8, 2.2);
  } else if (S.die == 'glitch') {
    // Zerfällt in Bildpunkte: breite Streifen aus Pixeln quer übers Bild
    for (let j = 0; j < 6; j++) bossShowGlitchPix(x, y + (j - 2.5) * s * 0.3, 12, S, 520);
    pfxRing(x, y, 220, '#78fff0', 1);
  } else if (S.die == 'crumble') {
    // Zerfällt zu einer Staubwolke, Brocken poltern herab
    pfxSmoke(x, y, 22, '#7a868c', s * 1.2, 2.4, 3);
    pfxDebris(x, y, 20, M, 60, 260, 2.4);
    pfxEmbers(x, y, 20, S.col, 90);
  } else if (S.die == 'eclipse') {
    // Die Korona bricht hervor: Ring aus Licht, Glut in alle Richtungen
    pfxRing(x, y, 320, '#fff2b0', 1.6);
    pfxEmbers(x, y, 40, '#ffd25a', 160);
    for (let i = 0; i < 36; i++) {
      const [vx, vy] = pfxDir((i / 36) * TAU, R(220, 460));
      pfxAdd(PK.SPARK, x, y, vx, vy, R(0.6, 1.2), { c: pick(['#ffffff', '#fff2b0', S.col]), g: 0, d: 1.2, s: 2 });
    }
  }
}

// Effekte für das Netz anmelden (js/particles.js: pfxNet schickt Name und Zahlen an den Gast)
PFX_NET.bossLand = bossShowLandFx;
PFX_NET.bossDying = bossShowDyingFx;
PFX_NET.bossEnd = bossShowEndFx;

/** Laufende Teilchen um den lebenden Boss (aus pfxBossAmbient, js/particles.js). */
function bossShowAmbient(b, chance) {
  const S = bossShowOf(b.k);
  if (S.amb && b.landed) S.amb(b, chance);
}

/* ---------- 4. Zeichnen ---------- */

/**
 * Zeichnet den Boss mit draw() in eine Gruppe und färbt danach jedes Teil ein: col '#000000' ergibt einen
 * flachen Schatten (alpha über einen Alpha-Filter, damit Überlappungen nicht dunkler werden), sonst einen
 * leuchtenden Überzug (add). Lichter, Verzerrungen und Zielmarken bleiben dabei aus.
 * o: x/y Position des Boss-Mittelpunkts in Spielpixeln, scale, rot, a, col, add.
 */
function bossShowCopy(b, draw, o) {
  const px = lx(b.x),
    py = lx(b.y),
    flat = !o.add;
  let f = null;
  if (flat && GX.modern && PIXI.AlphaFilter) {
    // Vorrat an Filtern, weil jeder Filter seine Deckkraft bis zum Rendern behält
    f = BSHOW.filters[BSHOW.fi % 6] || (BSHOW.filters[BSHOW.fi % 6] = new PIXI.AlphaFilter({ alpha: 1, resolution: PXS }));
    BSHOW.fi++;
    f.alpha = o.a;
  }
  const g = gxGroup({ x: o.x ?? px, y: o.y ?? py, px, py, rot: o.rot || 0, scale: o.scale ?? 1, a: f ? 1 : o.a, filters: f ? [f] : null });
  const mute = GX.mute;
  GX.mute = true;
  BSHOW.pass = true;
  draw();
  BSHOW.pass = false;
  GX.mute = mute;
  gxEndGroup();
  bossShowTint(g, gxColor(o.col).n, o.add, f ? 1 : null);
}

/**
 * Färbt alle Teile einer Gruppe (rekursiv) in Farbe n; add = leuchtend, keepA = Deckkraft je Teil auf 1.
 * Leuchtende Teile und weiche Verläufe (Lichthöfe um den Boss) fallen weg: Sie würden als großer Fleck
 * im Schatten oder als weiße Scheibe im Überzug erscheinen.
 */
function bossShowTint(c, n, add, keepA) {
  for (const ch of c.children) {
    if (ch.children && ch.children.length) bossShowTint(ch, n, add, keepA);
    if (ch.texture) {
      const src = ch.texture.source && ch.texture.source.resource;
      if (ch.blendMode == 'add' || (src && src._grad)) {
        ch.visible = false;
        continue;
      }
      ch.tint = n;
      ch.blendMode = add ? 'add' : 'normal';
      if (keepA != null && ch.alpha > 0.05) ch.alpha = keepA;
    }
  }
}

/** Boss-Modell nur zum Zeichnen (Schatten in der Warnung): ohne Stränge/Pylone, die quer übers Feld reichen. */
function bossShowGhost() {
  const k = PAL.bk;
  if (!BSHOW.ghost || BSHOW.ghost.k != k || BSHOW.ghost.lv != G.level) {
    try {
      BSHOW.ghost = mkBossBody();
      BSHOW.ghost.lv = G.level;
      BSHOW.ghost.y = BOSS_CFG[k].restY;
      BSHOW.ghost.intro = 0;
      BSHOW.ghost.t = 5;
    } catch (e) {
      BSHOW.ghost = { k, lv: G.level, fail: 1 };
    }
  }
  return BSHOW.ghost.fail ? null : BSHOW.ghost;
}

/**
 * Unter dem Boss (nach den Wänden, vor Gegnern und Boss): Schatten-Überflug in der Warnung, Schatten am
 * Boden und Aura im Kampf, Nachglühen nach dem Knall.
 */
function bossShowBelow() {
  if (!G) return;
  bossShowMiniBelow(); // Mini-Bosse: Schatten und Aura (Abschnitt 6)
  const C = BOSS_SHOW_CFG;
  // Anflug: der Schatten zieht von hinten (unten) nach vorn (oben) über das Feld
  if (G.phase == 'warn' && bossShowOf(PAL.bk).fly) {
    const p = clamp(1 - G.warnT / C.flyT, 0, 1),
      gh = p > 0 && p < 1 && bossShowGhost();
    if (gh) {
      const y = LH + 140 - p * (LH + 300),
        x = LW / 2 + Math.sin(p * 3) * 30;
      bossShowCopy(gh, () => drawBoss(gh), { x, y, scale: C.flyScale, rot: Math.sin(p * 2) * 0.12, a: C.flyAlpha * Math.sin(p * Math.PI), col: '#000000' });
    }
  }
  if (BSHOW.glow) {
    const g = BSHOW.glow,
      k = 1 - g.t / 2.2;
    if (k > 0) {
      gxRadial(g.x, g.y, 90, [[0, g.c + '90'], [0.4, g.c + '30'], [1, g.c + '00']], k, true);
      gxGlow(g.x, g.y, 120, g.c, 0.6 * k);
    }
  }
  const b = G.boss;
  if (!b) return;
  const S = bossShowOf(b.k),
    pose = bossShowPose(b),
    shown = b.landed || b.t >= M7_BOSS_T ? 1 : 0;
  if (!shown) return;
  const x = lx(b.x) + pose.dx,
    y = lx(b.y) + pose.dy,
    s = lx(bossShowSize(b));
  if (S.aura && !b.dying) S.aura(b, x, y, s);
  // Schatten am Boden: versetzt und kleiner, beim Versinken wandert er näher an den Boss
  const sink = S.die == 'sink' && b.dying ? bossShowDieA(b) : 0;
  bossShowCopy(b, () => drawBoss(b), {
    x: x + C.shadowDx * (1 - sink),
    y: y + C.shadowDy * (1 - sink),
    scale: C.shadowScale * pose.scale,
    rot: pose.rot,
    a: C.shadowAlpha,
    col: '#000000'
  });
}

/**
 * Haltung des Bosses beim Zeichnen: Zucken beim Sterben, Versinken, Zusammenfallen, Anschwellen.
 * Rein optisch (die Trefferzonen bleiben, der Boss ist dann ohnehin unverwundbar).
 */
function bossShowPose(b) {
  const pose = { dx: 0, dy: 0, rot: 0, scale: 1 };
  if (!b.dying) return pose;
  const S = bossShowOf(b.k),
    a = bossShowDieA(b),
    j = m7ReducedMotion() ? 0 : 0.5 + a * 2.5; // Zucken wird stärker
  pose.dx = Math.round(R(-j, j));
  pose.dy = Math.round(R(-j, j) * 0.6);
  if (S.die == 'sink') {
    // kippt zur Seite und fällt in die Tiefe (kleiner werden = weiter weg)
    const e = a * a;
    pose.rot = e * 0.5;
    pose.scale = 1 - e * 0.45;
    pose.dy += e * 14;
  } else if (S.die == 'implode') {
    // zieht sich ruckartig zusammen, am Ende bleibt fast nichts
    const e = Math.max(0, (a - 0.55) / 0.45);
    pose.scale = 1 - e * e * 0.85 + Math.sin(tt * 40) * 0.02 * a;
    pose.rot = e * e * 2.5;
  } else if (S.die == 'burst') {
    // schwillt im immer schnelleren Herzschlag an
    pose.scale = 1 + a * 0.12 + Math.max(0, Math.sin(tt * (6 + a * 20))) * 0.04 * a;
  } else if (S.die == 'melt') {
    pose.dy += a * 6;
    pose.scale = 1 - a * 0.06;
  } else if (S.die == 'glitch') {
    // springt ruckartig waagerecht (Bildfehler), immer öfter und weiter
    if ((tt * (4 + a * 16)) % 1 < 0.2 + a * 0.3) pose.dx += Math.round(R(-1, 1) * (3 + a * 12));
  } else if (S.die == 'crumble') {
    // sackt ruckweise in sich zusammen (Stufen statt gleitend, wie brechender Stein)
    const e = Math.floor(a * 6) / 6;
    pose.dy += e * 10;
    pose.scale = 1 - e * e * 0.18;
  }
  return pose;
}

/**
 * Zeichnet den Boss selbst (statt direkt drawBoss in drawWorld): Dreh aus der Tiefe, Erwachen nach der
 * Landung, Herzschlag-Leuchten, beim Sterben Haltung, Weißglut, Blinken und Risse.
 */
function bossShowDrawBoss(b) {
  const draw = () => drawBoss(b);
  const S = bossShowOf(b.k),
    px = lx(b.x),
    py = lx(b.y),
    s = lx(bossShowSize(b));
  if (!b.dying) {
    // Bosse mit eigenem Auftritt (BOSS_EXT[k].ownIntro, z. B. Schwarmherz) drehen sich nicht aus der Tiefe
    if (BOSS_EXT[b.k] && BOSS_EXT[b.k].ownIntro) draw();
    else m7DrawBossIntro(b, draw);
    if (b.t < M7_BOSS_T) return;
    // Erwachen: die Leitfarbe flutet einmal über den Körper und zieht sich in einen Herzschlag zurück
    const own = BOSS_EXT[b.k] && BOSS_EXT[b.k].ownIntro, // eigener Auftritt: kein allgemeines Erwachen
      aw = b.intro > 0 && !own ? clamp(b.intro / Math.max(0.01, BOSS_CFG.introTime - M7_BOSS_T), 0, 1) : 0,
      beat = Math.pow(Math.max(0, Math.sin(tt * (b.rage ? 5.5 : 3.2))), 6);
    if (aw > 0) bossShowCopy(b, draw, { col: S.col, add: true, a: 0.55 * Math.sin(aw * Math.PI) });
    gxGlow(px, py, s * (1.3 + beat * 0.3), S.col, 0.12 + beat * 0.14 + aw * 0.4);
    return;
  }
  const C = BOSS_SHOW_CFG,
    a = bossShowDieA(b),
    pose = bossShowPose(b),
    x = px + pose.dx,
    y = py + pose.dy;
  gxGroup({ x, y, px, py, rot: pose.rot, scale: pose.scale });
  draw();
  gxEndGroup();
  const o = { x, y, rot: pose.rot, scale: pose.scale, add: true };
  // Blinken: immer schneller, zum Schluss Weißglut
  const blink = (tt * (3 + a * 14)) % 1 < 0.25;
  if (blink && a < C.glowAt) bossShowCopy(b, draw, { ...o, col: '#ffffff', a: 0.35 + a * 0.3 });
  const glow = S.die == 'eclipse' ? 0 : clamp((a - C.glowAt * 0.8) / (1 - C.glowAt * 0.8), 0, 1); // Finsternis: keine Weißglut
  if (glow > 0) bossShowCopy(b, draw, { ...o, col: glow > 0.6 ? '#ffffff' : S.hot, a: glow });
  if (S.die == 'melt') bossShowCopy(b, draw, { ...o, col: '#ff6a2a', a: a * 0.5 });
  if (S.die == 'meltdown' && (tt * 4) % 1 < 0.5) bossShowCopy(b, draw, { ...o, col: '#ff3b30', a: 0.3 + a * 0.3 });
  if (S.die == 'glitch') {
    // Farbkanäle laufen auseinander (Magenta links, Cyan rechts)
    const sp = 1 + a * 5;
    bossShowCopy(b, draw, { ...o, x: x - sp, col: S.col, a: 0.25 + a * 0.35 });
    bossShowCopy(b, draw, { ...o, x: x + sp, col: '#78fff0', a: 0.25 + a * 0.35 });
  }
  if (S.die == 'crumble') bossShowCopy(b, draw, { ...o, add: false, col: '#7a868c', a: a * 0.6 }); // vergraut zu Staub
  bossShowCracks(b, x, y, s * pose.scale, a, S);
  // Lichter liegen über allem; bei der Finsternis erlischt das Leuchten, sonst überstrahlt es die dunkle Scheibe
  const dim = S.die == 'eclipse' ? clamp(1 - a / 0.6, 0, 1) : 1;
  gxGlow(x, y, s * (1 + a * 0.5), S.col, (0.15 + a * 0.3) * dim);
  if (S.die == 'implode') gxHeat(x, y, s * 1.6, 1 + a * 3);
}

/**
 * Sonnenfinsternis (Tod 'eclipse'): Eine schwarze Scheibe schiebt sich von der Seite vor den Boss, bis nur noch
 * die Korona als Lichtkranz um ihren Rand leuchtet; das ganze Bild wird dunkler (bossShowAbove). x, y, s in
 * Spielpixeln, a = Fortschritt des Abgangs.
 */
function bossShowEclipse(x, y, s, a) {
  const k = clamp(a / 0.8, 0, 1),
    e = k * k * (3 - 2 * k), // weich hinein, weich ankommen
    r = s * 1.05,
    mx = x + (1 - e) * s * 2.6;
  // Kranz der Korona: Ringe und Strahlen (keine Lichter, die würden die Scheibe überstrahlen)
  for (let j = 0; j < 3; j++) gxRing(mx, y, r + 2 + j * 3, r + 2 + j * 3, j ? '#ffb040' : '#fff2b0', (0.6 - j * 0.18) * e);
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * TAU + tt * 0.3,
      len = r * (0.15 + 0.25 * (0.5 + 0.5 * Math.sin(tt * 5 + i * 1.7))) * e;
    gxLine(mx + Math.cos(ang) * r, y + Math.sin(ang) * r, mx + Math.cos(ang) * (r + len), y + Math.sin(ang) * (r + len), 1, '#fff2b0', 0.8 * e, true);
  }
  gxRing(mx, y, r + 1, r + 1, '#fffbe0', 0.4 + e * 0.6);
  gxCircle(mx, y, r, '#050100', 0.6 + e * 0.4);
}

/**
 * Leuchtende Risse vom Inneren nach außen: feste Richtungen je Boss (aus dem Namen abgeleitet), die mit
 * dem Abgang wachsen und flackern. Zackig aus drei Stücken, heller Kern und farbiger Rand.
 */
function bossShowCracks(b, x, y, s, a, S) {
  let seed = 0;
  for (const ch of b.k) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  const rnd = i => {
    const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const n = 7,
    len = s * (0.25 + a * 1.0);
  for (let i = 0; i < n; i++) {
    if (a < i / n / 1.6) continue; // Risse brechen nacheinander auf
    const ang = (i / n) * TAU + rnd(i) * 0.8;
    let cx = x,
      cy = y;
    const fl = 0.6 + 0.4 * Math.sin(tt * 30 + i * 2);
    for (let k = 1; k <= 3; k++) {
      const r = (len * k) / 3,
        wob = (rnd(i * 7 + k) - 0.5) * 0.7,
        nx = x + Math.cos(ang + wob) * r,
        ny = y + Math.sin(ang + wob) * r * 0.75;
      gxLine(cx, cy, nx, ny, 2, S.col, 0.8 * fl, true);
      gxLine(cx, cy, nx, ny, 1, S.hot, fl, true);
      gxGlowLine(cx, cy, nx, ny, 4, S.col, 0.35 * fl);
      cx = nx;
      cy = ny;
    }
  }
}

/**
 * Über allem in der Welt (nach dem Beben, vor dem Sturzflug-Blitz): Abdunkeln in der Warnung, dunkler und in
 * der Wut-Phase roter Bildrand, Druckwellen der Landung und des Knalls, Schlussblitz.
 */
function bossShowAbove() {
  if (!G) return;
  const C = BOSS_SHOW_CFG,
    b = G.boss,
    warn = G.phase == 'warn';
  let vig = 0,
    red = 0;
  if (warn) {
    const p = clamp(1 - G.warnT / C.flyT, 0, 1);
    gxRect(0, 0, LW, LH, '#000000', C.warnDim * Math.min(1, p * 2));
    vig = C.vignette * p;
    red = 0.35 * (0.5 + 0.5 * Math.sin(tt * 3 * Math.PI)); // pulsiert im Takt der Warnschrift
  } else if (b) {
    vig = C.vignette * (b.dying ? 1 - bossShowDieA(b) * 0.5 : Math.min(1, b.t / M7_BOSS_T));
    if (b.rage && !b.dying) red = 0.18 + 0.12 * Math.max(0, Math.sin(tt * 5.5));
  }
  // Sonnenfinsternis: das ganze Bild wird mit der Scheibe dunkel (bis zum Schlussblitz), die Scheibe liegt über
  // allen Explosionen und Teilchen der Welt
  if (b && b.dying && bossShowOf(b.k).die == 'eclipse') {
    const a = bossShowDieA(b);
    gxRect(0, 0, LW, LH, '#000000', 0.7 * clamp(a / 0.85, 0, 1));
    bossShowEclipse(lx(b.x), lx(b.y), lx(bossShowSize(b)), a);
  }
  if (vig > 0.01) bossShowVignette('#000000', vig);
  if (red > 0.01) bossShowVignette('#ff1a1a', red);
  if (BSHOW.wave) {
    const w = BSHOW.wave,
      age = w.t / w.life;
    if (age < 1) {
      gxWave(w.x, w.y, age, w.size, 1.4);
      // Klassisch ohne Verzerrung: heller Ring aus Pixeln
      if (!GX.modern) gxRing(w.x, w.y, w.size * age, w.size * age * 0.8, '#ffffff', 0.6 * (1 - age));
    }
  }
  bossShowMiniAbove(); // Mini-Bosse: Randpuls und dunklerer Rand (Abschnitt 6)
  if (BSHOW.flash > 0) gxRect(0, 0, LW, LH, '#ffffff', Math.min(1, BSHOW.flash) * 0.75);
}

/** Dunkler (oder farbiger) Rand um die Welt: ovaler Verlauf, die Mitte bleibt frei. */
function bossShowVignette(col, a) {
  gxGradRect('r', -LW * 0.2, -LH * 0.35, LW * 1.4, LH * 1.7, [[0, col + '00'], [0.55, col + '00'], [0.8, col + '80'], [1, col]], a);
}

/** Lokale Effekte altern lassen (aus frame() über pfxUpdate-Takt, js/main.js). */
function bossShowTick(dt) {
  BSHOW.flash = Math.max(0, BSHOW.flash - dt * 2.2);
  if (BSHOW.wave && (BSHOW.wave.t += dt) > BSHOW.wave.life) BSHOW.wave = null;
  if (BSHOW.glow && (BSHOW.glow.t += dt) > 2.2) BSHOW.glow = null;
  if (G && G.phase != 'warn' && !G.boss) BSHOW.ghost = null;
  bossShowMiniTickFx(dt); // Nachbilder der Mini-Bosse (Abschnitt 6)
}

/**
 * Namenszug beim Auftritt (Overlay-Leinwand #g, scharf): Name groß und gesperrt, Beiname darunter, zwei
 * Linien wachsen nach außen. Nur Name, nie ein Hinweis auf die Taktik (Phil).
 */
function bossShowCard() {
  const b = G && G.boss,
    C = BOSS_SHOW_CFG;
  if (!C.card || !b || b.dying || b.cardAt == null) return;
  const S = bossShowOf(b.k);
  bossShowCardDraw(PAL.boss, S.sub, S.col, b.t - b.cardAt - C.cardFrom, C.cardLen, 32, H * 0.62);
}

/**
 * Zeichnet einen Namenszug: name gesperrt in Größe size, darunter sub in Farbe col, zwei wachsende Linien.
 * t = Sekunden seit Beginn, len = Dauer (die letzte halbe Sekunde blendet er aus), y = Höhe der Namenszeile.
 */
function bossShowCardDraw(nameDe, sub, col, t, len, size, y) {
  if (t < 0 || t > len) return;
  const fade = Math.min(1, t * 4, (len - t) * 2),
    grow = m7Ease(Math.min(1, t * 1.5));
  ctx.save();
  ctx.globalAlpha = fade;
  // dunkles Band hinter der Schrift, damit sie über jedem Hintergrund lesbar bleibt
  const band = ctx.createLinearGradient(0, 0, W, 0);
  band.addColorStop(0, '#00000000');
  band.addColorStop(0.5, '#000000b0');
  band.addColorStop(1, '#00000000');
  ctx.fillStyle = band;
  ctx.fillRect(0, y - size * 1.45, W, size * 2.6);
  const name = tr(nameDe).toUpperCase().split('').join(' ');
  txt(name, W / 2, y, size, '#ffffff');
  const half = Math.min(W / 2 - 40, ctx.measureText(name).width / 2 + 16); // txt() hat die Schrift gesetzt
  if (sub) txt(sub, W / 2, y + size * 0.6 + 8, size >= 32 ? 16 : 12, col);
  // Zwei Linien wachsen links und rechts vom Namen nach außen
  ctx.fillStyle = col;
  const lw = Math.min(160, W / 2 - half - 16) * grow;
  ctx.fillRect(W / 2 - half - lw, y - size * 0.38, lw, 2);
  ctx.fillRect(W / 2 + half, y - size * 0.38, lw, 2);
  ctx.restore();
}

/* ---------- 5. Auren je Boss (Spielpixel; x, y Mitte, s halbe Größe) ---------- */

/** Mutterkern: pulsierendes, fleischiges Glühen hinter dem Körper. */
function bossShowAuraFlesh(b, x, y, s, col) {
  const beat = Math.pow(Math.max(0, Math.sin(tt * (b.rage ? 5.5 : 3.2))), 4);
  gxRadial(x, y + 4, s * (1.5 + beat * 0.2), [[0, col + '60'], [0.5, col + '20'], [1, col + '00']], 0.6 + beat * 0.4);
  gxGlow(x, y, s * 1.6, col, 0.1 + beat * 0.2);
}

/** Leviathan: zuckende Blitze um den Körper (immer zwei, wechseln mehrmals je Sekunde). */
function bossShowAuraArcs(b, x, y, s, col) {
  gxRadial(x, y, s * 1.6, [[0, '#3a2a6a40'], [1, '#3a2a6a00']], 1);
  const step = Math.floor(tt * 9);
  for (let i = 0; i < 2; i++) {
    const seed = step * 3 + i * 17,
      rnd = k => {
        const v = Math.sin(seed * 91.7 + k * 47.3) * 9973.1;
        return v - Math.floor(v);
      };
    if (rnd(0) < 0.35) continue; // nicht in jedem Takt
    let ang = rnd(1) * TAU,
      cx = x + Math.cos(ang) * s * 0.7,
      cy = y + Math.sin(ang) * s * 0.5;
    for (let k = 0; k < 5; k++) {
      ang += (rnd(k + 2) - 0.5) * 1.2;
      const nx = cx + Math.cos(ang) * s * 0.22,
        ny = cy + Math.sin(ang) * s * 0.22;
      gxLine(cx, cy, nx, ny, 1, k % 2 ? '#ffffff' : col, 0.9, true);
      gxGlowLine(cx, cy, nx, ny, 3, col, 0.4);
      cx = nx;
      cy = ny;
    }
  }
}

/** Bastion-7: zwei Suchscheinwerfer schwenken über das Feld, rote Warnleuchten am Rumpf drehen sich. */
function bossShowAuraSearch(b, x, y, s) {
  for (const side of [-1, 1]) {
    const ang = Math.PI / 2 + side * (0.35 + 0.3 * Math.sin(tt * 0.7 + side)),
      len = LH,
      ex = x + Math.cos(ang) * len,
      ey = y + Math.sin(ang) * len;
    // Lichtkegel als breiter, schwacher Streifen (auch bei "Klassisch") plus weiches Licht bei "Modern"
    for (let w = 0; w < 3; w++) gxLine(x + side * s * 0.6, y, ex + side * w * 10, ey, 6 + w * 8, '#fff2c0', 0.04, true);
    gxGlowLine(x + side * s * 0.6, y, ex, ey, 18, '#fff2c0', 0.12);
  }
  const rot = tt * 4;
  for (const [ox, oy] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]]) {
    const on = Math.cos(rot + ox * 2 + oy) > 0.3;
    if (!on) continue;
    gxRect(Math.round(x + ox * s) - 1, Math.round(y + oy * s * 0.75) - 1, 2, 2, '#ff3b30', 1, true);
    gxGlow(x + ox * s, y + oy * s * 0.75, 14, '#ff3b30', 0.5);
  }
}

/** Kryokoloss: kalter Dunst und kreisende Eiskristalle. */
function bossShowAuraFrost(b, x, y, s) {
  gxRadial(x, y + 6, s * 1.7, [[0, '#dff6ff40'], [0.6, '#9fe6ff18'], [1, '#9fe6ff00']], 1);
  for (let i = 0; i < 10; i++) {
    const a = tt * (0.5 + (i % 3) * 0.2) + (i / 10) * TAU,
      r = s * (1.1 + 0.25 * Math.sin(tt + i)),
      cx = Math.round(x + Math.cos(a) * r),
      cy = Math.round(y + Math.sin(a) * r * 0.6);
    gxRect(cx, cy, 1, 1, '#ffffff', 0.9);
    if (i % 2) {
      gxRect(cx - 1, cy, 3, 1, '#bfefff', 0.5);
      gxRect(cx, cy - 1, 1, 3, '#bfefff', 0.5);
    }
  }
  gxGlow(x, y, s * 1.4, '#9fe6ff', 0.12);
}

/** Totenadmiral: grünes Geisterlicht, das unruhig flackert wie ein sterbender Reaktor. */
function bossShowAuraGhost(b, x, y, s) {
  const fl = Math.sin(tt * 13) * Math.sin(tt * 7.3) > 0.2 ? 0.5 : 1;
  gxRadial(x, y, s * 1.6, [[0, '#7affc030'], [0.6, '#2a6a5010'], [1, '#2a6a5000']], fl);
  gxGlow(x, y, s * 1.5, '#7affc0', 0.12 * fl);
  for (let i = 0; i < 3; i++) {
    // Geisterschleier ziehen langsam nach oben
    const p = (tt * 0.25 + i / 3) % 1,
      wx = x + Math.sin(tt * 0.8 + i * 2) * s * 0.8,
      wy = y + s * 0.6 - p * s * 1.6;
    gxRadial(wx, wy, s * 0.35, [[0, '#7affc040'], [1, '#7affc000']], Math.sin(p * Math.PI) * fl, true);
  }
}

/** Ambossfürst: Glut von unten, flimmernde Luft. */
function bossShowAuraHeat(b, x, y, s) {
  const beat = 0.5 + 0.5 * Math.sin(tt * 2.4);
  gxRadial(x, y + s * 0.3, s * 1.6, [[0, '#ff8a2a50'], [0.5, '#ff4a1a20'], [1, '#ff4a1a00']], 0.7 + beat * 0.3);
  gxGlow(x, y + s * 0.4, s * 1.5, '#ff6a2a', 0.18 + beat * 0.12);
  gxHeat(x, y - s * 0.6, s * 1.2, 1.2);
}

/** Horizontfresser: ein dunkler Hof schluckt das Licht, Lichtpunkte stürzen spiralförmig hinein. */
function bossShowAuraVoid(b, x, y, s) {
  gxRadial(x, y, s * 2, [[0, '#00000000'], [0.35, '#000000a0'], [0.7, '#05001040'], [1, '#05001000']], 1);
  for (let i = 0; i < 14; i++) {
    const p = (tt * 0.35 + i / 14) % 1, // 0 außen, 1 im Loch
      a = i * 2.4 + p * 5,
      r = s * 2 * (1 - p),
      cx = x + Math.cos(a) * r,
      cy = y + Math.sin(a) * r * 0.7;
    gxRect(Math.round(cx), Math.round(cy), 1, 1, i % 3 ? '#ffe8c0' : '#a57aff', 0.3 + p * 0.7);
  }
}

/** Heliarch: Flammenkranz der Korona hinter ihm, Protuberanzen-Bögen, Licht von unten. */
function bossShowAuraCorona(b, x, y, s) {
  const beat = 0.5 + 0.5 * Math.sin(tt * 2);
  gxRadial(x, y, s * 1.9, [[0, '#fff2b060'], [0.45, '#ffb04030'], [1, '#ff6a1a00']], 0.8 + beat * 0.2, true);
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * TAU + Math.sin(tt * 0.5 + i) * 0.1,
      fl = 0.5 + 0.5 * Math.sin(tt * 4 + i * 2.3),
      r0 = s * 1.05,
      r1 = s * (1.25 + 0.3 * fl);
    gxLine(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0 * 0.8, x + Math.cos(ang) * r1, y + Math.sin(ang) * r1 * 0.8, 2, i % 2 ? '#ffd25a' : '#ff9a3a', 0.25 + fl * 0.3, true);
  }
  // Zwei Protuberanzen-Bögen links und rechts, die langsam auf- und absteigen
  for (const sd of [-1, 1]) {
    const h = s * (0.5 + 0.15 * Math.sin(tt * 0.8 + sd));
    for (let j = 0; j <= 10; j++) {
      const u = j / 10,
        px = x + sd * s * (0.9 + u * 0.7),
        py = y + s * 0.5 - Math.sin(u * Math.PI) * h;
      gxCircle(px, py, 1.5, '#ffb040', 0.5);
    }
  }
  gxGlow(x, y + s * 0.6, s * 1.4, '#ffd25a', 0.15 + beat * 0.1);
}

/* ---------- 6. Mini-Bosse: die kleine Bühne (Phil, 2026-12-10) ----------
   Kürzer und dezenter als bei den Endbossen: roter Randpuls beim Erscheinen, Landestoß, kleiner Namenszug,
   Bodenschatten und Aura im Kampf, und ein kurzer eigener Abgang. Mini-Bosse sind Gegner in G.en und
   verschwinden beim Abschuss sofort; ihr Abgang läuft deshalb als rein optisches "Nachbild" (BSHOW.minis),
   das Gastgeber und Gast über pfxNet('miniEnd') selbst abspielen.
   Zustand des Auftritts: G.miniIn = { t0, k, landed } (Spielzeit beim Erscheinen, Art des Mini-Bosses).
   Haken: sector.js (spawnMini, miniDown, sectorKill, sectorPost), render.js (drawWorld), ui.js (Namenszug). */

/** Zeiten und Stärken der kleinen Bühne (Sekunden, Deckkraft). */
const MINI_SHOW_CFG = {
  pulse: 1.2, // so lange pulsiert der Bildrand rot, wenn der Mini-Boss erscheint
  landAt: 1.3, // nach so vielen Sekunden ist er angekommen: Landestoß
  cardFrom: 0.15, // Namenszug kurz nach der Landung ...
  cardLen: 2.2, // ... und so lange
  vignette: 0.24, // dunkler Bildrand im Kampf (Endbosse: 0,42)
  shadowDx: 6, // Bodenschatten (Spielpixel), kleiner als bei den Endbossen
  shadowDy: 13,
  shadowScale: 0.9,
  shadowAlpha: 0.32,
  dieLen: 1.3, // Dauer des Abgangs (Kupplungen des Panzerzugs: dieLenSmall)
  dieLenSmall: 0.45
};

/**
 * Persönliche Werte je Mini-Boss (Schlüssel = Gegnerart k des Teils mit e.mini). name = Name im Namenszug
 * (deutsch, Übersetzung in I18N), col = Leitfarbe, die = Todesart wie bei den Endbossen.
 * Fehlt ein Eintrag (künftiger Mini-Boss), gelten Name "Mini-Boss", Sektorfarbe und 'burst'.
 */
const MINI_SHOW = {
  mother: { name: 'Brutmutter', col: '#ff5c8a', die: 'burst' },
  manta: { name: 'Leitrochen', col: '#9cf0ff', die: 'sink' },
  coupling: { name: 'Panzerzug', col: '#ffb02e', die: 'meltdown' },
  maw: { name: 'Säurespeier', col: '#9cff6a', die: 'burst' },
  crab: { name: 'Gletscherkrabbe', col: '#bfefff', die: 'shatter' },
  tow: { name: 'Abschleppkreuzer', col: '#7affc0', die: 'sink' },
  roller: { name: 'Feuerwalze', col: '#ff8a2a', die: 'melt' },
  warden: { name: 'Ereigniswächter', col: '#a57aff', die: 'implode' },
  moth: { name: 'Glutmotte', col: '#ffb040', die: 'burst' }
};

/** Eintrag der Mini-Boss-Art k mit Standardwerten. */
function miniShowOf(k) {
  const o = MINI_SHOW[k] || {};
  return { name: o.name || 'Mini-Boss', col: o.col || PAL.rim || '#ff6a5a', die: o.die || 'burst' };
}

/** Teile, die zum Mini-Boss gehören (sein Körper, beim Panzerzug auch die Wagen). */
const miniParts = () => G.en.filter(e => !e.dead && !e.hid && (e.mini || e.k == 'train'));

/** Mitte des Mini-Bosses (beim Panzerzug die Zugmitte), oder null. */
function miniCenter() {
  const list = G.en.filter(e => !e.dead && (e.k == 'train' || e.mini));
  const body = list.filter(e => e.k == 'train');
  const use = body.length ? body : list;
  if (!use.length) return null;
  return { x: use.reduce((a, e) => a + e.x, 0) / use.length, y: use.reduce((a, e) => a + e.y, 0) / use.length };
}

/** Gastgeber: Mini-Boss ist gerade erschienen (aus spawnMini). */
function bossShowMiniSpawn() {
  const main = G.en.find(e => e.mini && !e.dead);
  G.miniIn = { t0: G.t, k: main ? main.k : '', landed: 0 };
}

/** Gastgeber pro Bild (aus sectorPost): Landestoß zur rechten Zeit, Zustand aufräumen. */
function bossShowMiniTick() {
  const M = G.miniIn,
    C = MINI_SHOW_CFG;
  if (!M) return;
  if (!M.landed && G.t - M.t0 >= C.landAt) {
    M.landed = 1;
    const c = miniCenter();
    if (c) {
      sfx('bossLand');
      pfxNet('miniLand', c.x, c.y, M.k);
    }
  }
  if (M.landed && !G.en.some(e => e.mini && !e.dead)) G.miniIn = null;
}

/** Landestoß (beide Seiten): Ring, Blitz, ein Kranz aus Staub, kleine Druckwelle. */
function bossShowMiniLandFx(x, y, k) {
  const S = miniShowOf(k),
    M = pfxMat();
  pfxFlash(x, y, 18, '#ffffff', 0.12);
  pfxRing(x, y, 56, S.col, 0.5);
  for (let i = pfxN(10); i-- > 0; ) {
    const a = (i / 10) * TAU + R(-0.1, 0.1);
    pfxAdd(PK.SMOKE, x + Math.cos(a) * 36, y + Math.sin(a) * 22, Math.cos(a) * 150, Math.sin(a) * 90, R(0.5, 0.9), {
      c: M.smoke,
      s: R(0.5, 0.8),
      d: 1.6,
      a: R(0.3, 0.5),
      drift: PFX_CFG.scroll
    });
  }
  pfxEmbers(x, y, 8, S.col, 40);
  BSHOW.wave = { x: lx(x), y: lx(y), t: 0, size: 80, life: 0.55 };
}

/**
 * Gastgeber: Teil e des Mini-Bosses ist zerstört (aus sectorKill und miniDown). Schickt ein Nachbild an
 * beide Seiten; delay verzögert den Abgang (Wagen des Panzerzugs nacheinander).
 */
function bossShowMiniDie(e, delay = 0) {
  // Flache Kopie ohne Verweise auf Piloten (o) und ohne Funktionen, damit sie übers Netz passt
  const ghost = JSON.parse(JSON.stringify(e, (key, v) => (key == 'o' ? undefined : v)));
  const k = G.miniIn ? G.miniIn.k : e.k;
  pfxNet('miniEnd', ghost, k, Math.round(delay * 100) / 100);
}

/** Beide Seiten: Nachbild anlegen. k = Art des Mini-Bosses (Farbe, Todesart). */
function bossShowMiniEndFx(ghost, k, delay) {
  const C = MINI_SHOW_CFG,
    small = (ghost.r || 20) < 30;
  ghost.dead = 0;
  ghost.flash = 0;
  BSHOW.minis.push({ e: ghost, k, t: -(delay || 0), life: small ? C.dieLenSmall : C.dieLen, small });
}

PFX_NET.miniLand = bossShowMiniLandFx;
PFX_NET.miniEnd = bossShowMiniEndFx;
BSHOW.minis = [];

/** Nachbilder altern lassen (aus bossShowTick): Explosionen werden dichter, am Ende der Knall. */
function bossShowMiniTickFx(dt) {
  for (const g of BSHOW.minis) {
    g.t += dt;
    if (g.t < 0) continue;
    const S = miniShowOf(g.k),
      a = g.t / g.life,
      s = g.e.r || 20;
    if (!g.small && Math.random() < dt * (4 + a * 16))
      pfxExplosion(g.e.x + R(-s, s) * 0.8, g.e.y + R(-s, s) * 0.6, 10, pick([S.col, '#ffd25e', '#ffffff']), false);
    if (g.t >= g.life && !g.done) {
      g.done = 1;
      bossShowMiniPop(g, S);
    }
  }
  BSHOW.minis = BSHOW.minis.filter(g => !g.done);
}

/** Schlussknall eines Mini-Boss-Teils: je nach Todesart Splitter, Tropfen, Rauch oder Funken. */
function bossShowMiniPop(g, S) {
  const x = g.e.x,
    y = g.e.y,
    M = pfxMat(),
    k = g.small ? 0.5 : 1;
  pfxExplosion(x, y, g.small ? 20 : 45, S.col, true);
  pfxFlash(x, y, 22 * k, '#ffffff', 0.12);
  pfxRing(x, y, 90 * k, S.col, 0.6);
  sfx('boom', true, true); // nur lokal: der Gast spielt sein eigenes Nachbild ab
  if (g.small) return;
  BSHOW.wave = { x: lx(x), y: lx(y), t: 0, size: 110, life: 0.6 };
  if (S.die == 'shatter') pfxDebris(x, y, 10, M, 120, 320, 1.4);
  else if (S.die == 'burst' || S.die == 'melt') pfxDrops(x, y, 24, S.die == 'melt' ? '#ffb02e' : M.drop || S.col, null, 0, 100, 300);
  else if (S.die == 'implode') pfxEmbers(x, y, 18, '#ffe8c0', 80);
  else if (S.die == 'sink') pfxSmoke(x, y, 8, M.smoke, 30, 1.4, 2);
  else if (S.die == 'glitch') for (let j = 0; j < 4; j++) bossShowGlitchPix(x, y + (j - 1.5) * 12, 10, S, 380);
  else if (S.die == 'crumble') {
    pfxSmoke(x, y, 12, '#7a868c', 40, 1.6, 2.4);
    pfxDebris(x, y, 10, M, 60, 220, 1.8);
  } else pfxSparks(x, y, 30, '#ffc24a', -Math.PI / 2, 1.3, 150, 400, 1);
}

/** Unter den Gegnern: Bodenschatten und Aura der lebenden Mini-Boss-Teile. */
function bossShowMiniBelow() {
  if (!G || !G.miniIn) return;
  const C = MINI_SHOW_CFG,
    S = miniShowOf(G.miniIn.k),
    arrive = clamp((G.t - G.miniIn.t0) / C.landAt, 0, 1);
  const c = miniCenter();
  if (c && arrive >= 1) {
    const beat = Math.pow(Math.max(0, Math.sin(tt * 3.4)), 4);
    gxRadial(lx(c.x), lx(c.y), 50, [[0, S.col + '40'], [0.6, S.col + '12'], [1, S.col + '00']], 0.6 + beat * 0.4);
    gxGlow(lx(c.x), lx(c.y), 50, S.col, 0.08 + beat * 0.12);
  }
  for (const e of miniParts()) {
    if (e.k == 'coupling') continue; // die kleinen Kupplungen werfen keinen eigenen Schatten
    bossShowCopy(e, () => drawEnemy(e), {
      x: lx(e.x) + C.shadowDx,
      y: lx(e.y) + C.shadowDy,
      scale: C.shadowScale,
      a: C.shadowAlpha * arrive,
      col: '#000000'
    });
  }
}

/** Über der Welt: roter Randpuls beim Erscheinen und leicht dunklerer Rand, solange der Mini-Boss lebt. */
function bossShowMiniAbove() {
  if (!G || !G.miniIn || G.boss) return;
  const C = MINI_SHOW_CFG,
    t = G.t - G.miniIn.t0;
  bossShowVignette('#000000', C.vignette * clamp(t / C.landAt, 0, 1));
  if (t < C.pulse) bossShowVignette('#ff1a1a', 0.35 * Math.max(0, Math.sin((t / C.pulse) * Math.PI * 3)));
}

/** Nachbilder der Mini-Boss-Teile zeichnen: zucken, weiß aufblinken, Risse, zum Schluss Weißglut. */
function bossShowMiniGhosts() {
  for (const g of BSHOW.minis) {
    if (g.t < 0) continue;
    const e = g.e,
      S = miniShowOf(g.k),
      a = clamp(g.t / g.life, 0, 1),
      j = g.small ? 0.5 : 0.5 + a * 1.5,
      px = lx(e.x),
      py = lx(e.y),
      x = px + Math.round(R(-j, j)),
      y = py + Math.round(R(-j, j) * 0.6);
    let scale = 1,
      rot = 0;
    if (S.die == 'sink') {
      scale = 1 - a * a * 0.35;
      rot = a * a * 0.4;
    } else if (S.die == 'implode') scale = 1 - a * a * 0.8;
    else if (S.die == 'burst') scale = 1 + a * 0.12;
    else if (S.die == 'crumble') scale = 1 - Math.floor(a * 5) * 0.03;
    const glitch = S.die == 'glitch' && (tt * (5 + a * 14)) % 1 < 0.25 ? Math.round(R(-1, 1) * (2 + a * 8)) : 0;
    const draw = () => drawEnemy(e);
    gxGroup({ x: x + glitch, y, px, py, rot, scale });
    draw();
    gxEndGroup();
    const o = { x: x + glitch, y, rot, scale, add: true };
    if (S.die == 'glitch') {
      // Farbsaum wie beim großen Bildfehler-Abgang
      bossShowCopy(e, draw, { ...o, x: o.x - 1 - a * 3, col: S.col, a: 0.3 + a * 0.3 });
      bossShowCopy(e, draw, { ...o, x: o.x + 1 + a * 3, col: '#78fff0', a: 0.3 + a * 0.3 });
    }
    if ((tt * (4 + a * 12)) % 1 < 0.3) bossShowCopy(e, draw, { ...o, col: '#ffffff', a: 0.35 + a * 0.3 });
    if (a > 0.6) bossShowCopy(e, draw, { ...o, col: '#ffffff', a: (a - 0.6) / 0.4 });
    const s = lx(e.r || 20) * scale;
    if (!g.small) bossShowCracks(e, x, y, s, a, { col: S.col, hot: '#ffffff' });
    gxGlow(x, y, s * (1 + a), S.col, 0.2 + a * 0.4);
  }
}

/** Kleiner Namenszug des Mini-Bosses (Overlay), kurz nach der Landung. */
function bossShowMiniCard() {
  const M = G && G.miniIn,
    C = MINI_SHOW_CFG;
  if (!BOSS_SHOW_CFG.card || !M || !M.landed || G.boss) return;
  const S = miniShowOf(M.k);
  bossShowCardDraw(S.name, 'Mini-Boss', S.col, G.t - M.t0 - C.landAt - C.cardFrom, C.cardLen, 24, H * 0.62);
}
