/* Biostorm · Sektor Singularität (ab v0.4.13): Flug am Rand eines Schwarzen Lochs.

   Dritte Wahl auf Ebene 2 der Sternenkarte neben Station Kerberos und Schiffsfriedhof (LV[7], Thema 'void').
   Besonderheit (Phil, 2026-12-10): Die Schwerkraft zieht ständig an den Schiffen und krümmt alle Schüsse, auch die
   eigenen. Das Loch steht oberhalb des Bildes und wandert langsam hin und her (im Bosskampf ist der Boss selbst das Loch).
   Inhalt wie bei den übrigen Sektoren:
   - vier eigene Gegner: Umkreiser (kreisen paarweise um einen gemeinsamen Punkt), Linsenaugen (lenken Schüsse um sich
     herum ab, nur aus der Nähe zu treffen), Riftlinge (springen durch Risse, Warnring zeigt den nächsten Ort),
     Kollapssterne (implodieren beim Abschuss: kurzer Sog, dann ein Ring aus Splittern)
   - Ereignis Gravitationswelle: Wellenfronten laufen quer durchs Bild und stoßen Schiffe und Kugeln zur Seite
   - zweites Ereignis Zeitblase (über EV2 in js/events.js gestartet): zwei treibende Blasen, in denen Schiffe und
     Kugeln zäh werden; Kugeln stauen sich darin und schießen am Rand wieder schnell heraus
   - Mini-Boss Ereigniswächter: fängt Schüsse in seiner Umlaufbahn und schleudert sie gesammelt zurück; nur danach,
     mit offener Hülle, verwundbar (ein Ladeschuss knackt die Hülle sofort)
   - Boss Horizontfresser: Eine Gravitationslinse lenkt alle Schüsse um ihn herum. Zwei Schwerkraftanker kreisen um ihn;
     nur wenn beide gleichzeitig zerstört sind, bricht die Linse und das Auge liegt offen. Zu zweit nimmt jeder einen
     Anker, allein wächst ein Anker langsamer nach. Keine Text-Hinweise: Leuchten, schmaler Zeitbalken, Klänge.
   - Bonus-Etappe Schleuderbahn (BONUS_GAMES.sling)
   Anbindung über SEC_EXT (js/sector.js) und BOSS_EXT (js/boss.js); Sprites kommen aus js/sectorart.js
   (Grafik-Thread), hier gibt es nur einfache Platzhalter, falls dort einer fehlt. */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  orbiter: { r: 11, hp: 4, val: 9, pts: 250, drop: 0.04 },
  lens: { r: 14, hp: 8, val: 14, pts: 380, drop: 0.07 },
  rift: { r: 11, hp: 5, val: 12, pts: 320, drop: 0.06 },
  collapsar: { r: 13, hp: 7, val: 12, pts: 320, drop: 0.06 },
  warden: { r: 44, hp: 60, val: 120, pts: 3000, drop: 1 }
});
for (const k of ['lens', 'rift', 'collapsar']) ELITE_OK.add(k);

/**
 * Schwerkraft des Lochs: ship Zug auf die Schiffe (px/s), shot Krümmung der eigenen Schüsse (px/s²),
 * eshot Krümmung der Gegnerkugeln (px/s²), y Höhe des Lochs über dem Bild, swing wie weit es seitlich wandert.
 * Die Schiffe fliegen etwa 260 px/s, der Zug ist also spürbar, aber leicht auszugleichen.
 */
const VOID_GRAV = { ship: 24, shot: 240, eshot: 110, y: -180, swing: 260, lance: 0.5, charge: 0.6 };
/** Linsenauge: Reichweite des Ablenkfelds (px) und Stärke (px/s²). */
const LENS_R = 80,
  LENS_PUSH = 1800;
/** Riftling: Vorwarnung (s), sichtbar (s), weg (s), Sprünge, bevor er verschwindet. */
const RIFT_WARN = 0.8,
  RIFT_ON = 1.8,
  RIFT_OUT = 0.4,
  RIFT_JUMPS = 3;
/** Kollaps eines Kollapssterns: Dauer des Sogs (s), Reichweite (px), Zug auf Schiffe (px/s). */
const COLLAPSE_T = 1,
  COLLAPSE_R = 170,
  COLLAPSE_PULL = 110;
/** Gravitationswelle: Dauer (s), Takt der Wellenfronten (s), Vorwarnung (s), Tempo der Front (px/s), Stoß (px/s). */
const GWAVE_DUR = 14,
  GWAVE_CYCLE = 3,
  GWAVE_WARN = 0.9,
  GWAVE_V = 460,
  GWAVE_KICK = 260;
/** Zeitblase: Radius (px), Faktor für Schiffe und Kugeln darin. */
const TBUB_R = 110,
  TBUB_SHIP = 0.45,
  TBUB_SHOT = 0.4;
/** Ereigniswächter: Fangradius (px), geschlossene Zeit (s), Vorwarnung (s), offene Zeit (s), höchstens so viele Rückwürfe. */
const WARDEN_CATCH = 110,
  WARDEN_SHUT = 4,
  WARDEN_WARN = 0.6,
  WARDEN_OPEN = 3,
  WARDEN_MAX = 16;
/** Abzeichen "Kurvenschütze": so stark (Bogenmaß) muss die Schwerkraft einen Schuss vor dem Treffer gedreht haben. */
const CURVE_BADGE_A = 0.9;

/**
 * Horizontfresser: anchorHp/anchorRespawn Schwerkraftanker (Nachwachsen solo × tw, das ist das Zeitfenster für den
 * zweiten Anker), openTime Sekunden mit offenem Auge (solo × tw), lensR Radius der Linse, orbitX/orbitY Ellipse der
 * Ankerbahn, spin Umlauf (rad/s), pull Grundzug auf die Schiffe, suck Zug beim Sog-Angriff (px/s).
 */
BOSS_CFG.horizon = {
  restY: 150,
  sway: 90,
  hp: 400,
  soloHp: 0.7,
  anchorHp: 22,
  anchorRespawn: 4.5,
  openTime: 6,
  lensR: 105,
  orbitX: 150,
  orbitY: 70,
  spin: 0.5,
  pull: 30,
  suck: 140,
  swirl: 170, // Drall der eigenen Kugeln (px/s², quer zur Richtung zum Loch), siehe horizonSwirlShot
  swirlR: 340, // bis zu diesem Abstand vom Loch wirkt der Drall, nach außen schwächer werdend
  bodyR: 64,
  coreR: 28,
  holeR: 14, // Trefferzone eines kleinen Lochs
  holeV: 58, // Tempo eines kleinen Lochs (px/s), so erreicht es die Piloten unten im Bild
  holeLife: 8, // Lebenszeit eines kleinen Lochs (s)
  aimWarn: 0.9, // Zielschuss: Vorwarnung mit leuchtender Bahn (s)
  aimN: 3, // Zielschuss: Kugeln je Salve
  aimGap: 0.14, // Zielschuss: Abstand der Kugeln (s)
  aimV: 0.8 // Zielschuss: Tempo als Anteil von ebs()
};

/* ---------- Platzhalter-Sprites (die richtigen kommen aus js/sectorart.js bzw. assets/) ---------- */

/** Legt ein Sprite nur an, wenn es noch keins gibt (der Grafik-Thread oder eine PNG haben Vorrang). */
function voidSpr(key, w, h, fn) {
  if (!SP[key]) SP[key] = mkSpr(w, h, fn);
}
/** Platzhalter für alle Singularität-Sprites: fast schwarze Körper mit violettem und goldenem Licht. */
function voidFallbackSprites() {
  const dark = RAMP.purple,
    gold = RAMP.hazard,
    metal = RAMP.metal;
  voidSpr('en_orbiter', 14, 14, (u, v) => (Math.hypot(u, v) < 0.35 ? Pt(5, gold, { t: 1 }) : Pt(ell(u, v, 0, 0, 0.9, 0.9, 6), dark)));
  voidSpr('en_lens', 18, 18, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.3) return { h: 6, c: '#08040f' };
    return r < 0.55 ? Pt(6, gold, { t: 1 }) : Pt(ell(u, v, 0, 0, 0.95, 0.95, 7), dark);
  });
  voidSpr('en_rift', 16, 16, (u, v) => Pt((1 - Math.abs(u) / 0.5 - Math.abs(v) / 0.95) * 7, dark, { t: u < 0 ? 1 : -1 }));
  voidSpr('en_collapsar', 16, 16, (u, v) => {
    const r = Math.hypot(u, v);
    return r < 0.5 ? { h: 6, c: r < 0.25 ? '#fff4c8' : '#ffd25e' } : Pt(ell(u, v, 0, 0, 0.95, 0.95, 5) * (0.6 + 0.6 * vnoise(u * 6, v * 6)), dark);
  });
  const warden = open => (u, v) => {
    const r = Math.hypot(u, v);
    if (open && r < 0.45) return { h: 6, c: r < 0.2 ? '#fff4c8' : '#c8b0ff' };
    if (!open && r < 0.45) return Pt(9, metal);
    return Pt(ell(u, v, 0, 0, 0.95, 0.95, 10), Math.abs(Math.sin(Math.atan2(v, u) * 3)) < 0.2 ? gold : dark);
  };
  voidSpr('en_warden', 48, 48, warden(0));
  voidSpr('en_wardenOpen', 48, 48, warden(1));
  voidSpr('horBody', 128, 112, (u, v) => {
    const r = Math.hypot(u, v * 1.1);
    if (r < 0.3) return null; // das Loch in der Mitte
    // Tentakel-Scheibe: Arme einer Spirale, außen ausfransend
    const arm = Math.sin(Math.atan2(v, u) * 5 + r * 9) > 0.2;
    return arm || r < 0.6 ? Pt((1 - r) * 14 + 2, r < 0.45 ? gold : dark) : null;
  });
  voidSpr('horCore', 28, 28, (u, v) => {
    const r = Math.hypot(u, v);
    return r < 0.9 ? { h: 6, c: r < 0.3 ? '#ffffff' : r < 0.6 ? '#ffd25e' : '#8a6aff' } : null;
  });
  voidSpr('horAnchor', 20, 20, (u, v) =>
    Math.abs(u) + Math.abs(v) < 0.95 ? Pt((1 - Math.abs(u) - Math.abs(v)) * 9, Math.hypot(u, v) < 0.3 ? gold : metal, { t: 1 }) : null
  );
  voidSpr('rockV', 24, 24, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 9) * (0.8 + 0.4 * vnoise(u * 4 + 9, v * 4)), dark));
  voidSpr('rockXLV', 48, 48, (u, v) => Pt(ell(u, v, 0, 0, 0.96, 0.94, 14) * (0.7 + 0.45 * vnoise(u * 5 + 9, v * 5)), dark));
  voidSpr('cratevoid', 16, 16, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 6), Math.hypot(u, v) < 0.4 ? gold : dark, { t: 1 }));
  voidSpr('gatevoid', 16, 16, (u, v) => {
    const h = (1 - Math.abs(u) * 0.8) * 8 - Math.abs(v) * 2;
    return h > 0 && Math.abs(v) < 0.9 ? Pt(h, Math.abs(u) < 0.15 ? gold : dark) : null;
  });
}
voidFallbackSprites();

/* Farben und Material des Themas in den gemeinsamen Tabellen (Abschuss, Kapseln, Partikel) */
KILL_COL.void = '#c8b0ff';
CRATE_COL.void = '#ffd25e';
ROCK_KEY.void = 'V';
PFX_MAT.void = { debris: SP.debrisV ? 'debrisV' : 'debrisM', smoke: '#3a3050', spark: '#ffe07a', drop: null };

/* ---------- Schwerkraft ---------- */

/** Wirkt gerade die Schwerkraft des Lochs? (Wellen und Bosskampf der Singularität, nicht in der Bonus-Etappe) */
const voidActive = () => PAL.th == 'void' && G.phase != 'bonus' && G.phase != 'clear';
/** Wo steht das Loch? Im Bosskampf in der Mitte des Horizontfressers, sonst oberhalb des Bildes, langsam wandernd. */
function voidWell() {
  const b = G.boss;
  if (b && b.k == 'horizon' && !b.dying) return { x: b.x, y: b.y };
  return { x: W / 2 + VOID_GRAV.swing * Math.sin((G.wt || 0) * 0.11), y: VOID_GRAV.y };
}
/** Zieht Punkt-Objekt o (mit vx, vy) mit Beschleunigung acc zum Loch (x, y). */
function voidBend(o, x, y, acc, dt) {
  const dx = x - o.x,
    dy = y - o.y,
    d = Math.hypot(dx, dy) || 1;
  o.vx += (dx / d) * acc * dt;
  o.vy += (dy / d) * acc * dt;
}
/**
 * Schwerkraft auf die Schüsse (vor deren Bewegung in main.js): eigene Schüsse krümmen sich zum Loch, die Lanze
 * und der Ladeschuss etwas weniger, Gegnerkugeln schwächer. Die Startrichtung jedes Schusses wird gemerkt
 * (a0, für das Abzeichen "Kurvenschütze").
 */
function voidBendShots(dt) {
  const w = voidWell(),
    lens = G.boss && G.boss.k == 'horizon' && !G.boss.dying && !(G.boss.open > 0);
  for (const b of G.pb) {
    if (b.a0 === undefined) b.a0 = Math.atan2(b.vy, b.vx);
    // In der Linse des Horizontfressers übernimmt die Linse (siehe horizonLens)
    if (lens && Math.hypot(b.x - w.x, b.y - w.y) < BOSS_CFG.horizon.lensR) continue;
    const k = b.k == 'l' ? VOID_GRAV.lance : b.k == 'C' ? VOID_GRAV.charge : 1;
    voidBend(b, w.x, w.y, VOID_GRAV.shot * k, dt);
  }
  // Im Bosskampf säße das Loch genau im Schützen: Ein Zug nach innen holte jede Kugel des Horizontfressers zurück
  // (er wurde dadurch harmlos). Dort bekommen seine Kugeln stattdessen einen Drall wie eine Akkretionsscheibe.
  const swirl = G.boss && G.boss.k == 'horizon' && !G.boss.dying;
  for (const b of G.eb) {
    if (swirl) horizonSwirlShot(b, w, dt);
    else voidBend(b, w.x, w.y, VOID_GRAV.eshot, dt);
  }
}
/**
 * Drall einer Gegnerkugel im Bosskampf: Beschleunigung quer zur Richtung zum Loch (in Drehrichtung der Anker),
 * nahe am Loch voll, bei swirlR null. Ohne Anteil nach innen fliegt die Kugel weiter nach außen, aber auf einer
 * gekrümmten Bahn, so bleiben Spirale und Ring gefährlich und die Schwerkraft sichtbar.
 */
function horizonSwirlShot(b, w, dt) {
  const C = BOSS_CFG.horizon,
    dx = b.x - w.x,
    dy = b.y - w.y,
    d = Math.hypot(dx, dy) || 1,
    k = Math.max(0, 1 - d / C.swirlR); // Abfall nach außen
  // Senkrechte zum Radius (-dy, dx) entspricht der Drehrichtung der Anker (spin > 0)
  b.vx += (-dy / d) * C.swirl * k * dt;
  b.vy += (dx / d) * C.swirl * k * dt;
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Wellen der Singularität-Arten erzeugen (Einträge im Wellenskript WAVES[7], js/game.js). */
  spawn(k, o, side, big) {
    switch (k) {
      case 'orbiter':
        voidOrbiters(wavePos(o, 200, W - 200), formation(2 + big * 2));
        return true;
      case 'lens':
        for (let i = 0; i < 1 + big; i++) G.en.push(mkE('lens', { x: wavePos(o), y: -30 - i * 80, ty: R(90, 170), t: 0, fireT: 2 + i }));
        return true;
      case 'rift':
        for (let i = 0; i < 1 + big; i++) G.en.push(mkE('rift', { x: 0, y: -40, st: 'out', pt: RIFT_OUT - i * 0.7, jumps: 0, hid: 1 }));
        return true;
      case 'collapsar':
        for (let i = 0; i < formation(1 + big); i++)
          G.en.push(mkE('collapsar', { x: wavePos(o) + R(-60, 60), y: -30 - i * 90, t: R(0, 5) }));
        return true;
    }
    return false;
  },

  /** Verhalten pro Bild. */
  upd(e, dt) {
    const D = bal().fire;
    switch (e.k) {
      case 'orbiter':
        // Gemeinsamer Mittelpunkt sinkt, jeder Umkreiser läuft auf einer leicht flachen Bahn darum
        e.t += dt;
        e.cy += 55 * dt;
        e.a += 2.2 * e.dir * dt;
        e.x = e.cx + Math.cos(e.a) * 64;
        e.y = e.cy + Math.sin(e.a) * 50;
        if (Math.random() < dt * 0.22 * D) waveAim(e, 0);
        if (e.cy > H + 80) e.dead = 1;
        return true;
      case 'lens':
        e.t += dt;
        if (e.t > 12) e.y += 90 * dt;
        else e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
        e.x = clamp(e.x + Math.sin(e.t * 0.6) * 24 * dt, 80, W - 80);
        if ((e.fireT -= dt) <= 0 && e.t < 12) {
          e.fireT = 4.5 / D + 0.5;
          waveRing(e, 6);
        }
        if (e.y > H + 30) e.dead = 1;
        return true;
      case 'rift':
        updRift(e, dt, D);
        return true;
      case 'collapsar':
        e.t += dt;
        e.y += 50 * dt;
        e.x += Math.sin(e.t * 1.3) * 30 * dt;
        if (Math.random() < dt * 0.2 * D) waveAim(e, 0);
        if (e.y > H + 30) e.dead = 1;
        return true;
      case 'warden':
        updWarden(e, dt);
        return true;
    }
    return false;
  },

  /** Ereigniswächter: geschlossen prallt alles ab. Dazu das Abzeichen "Kurvenschütze" für stark gekrümmte Treffer. */
  hit(e, bl) {
    if (e.k == 'warden' && e.ph != 'open') {
      clink(bl);
      return true;
    }
    if (PAL.th == 'void' && bl.a0 !== undefined) {
      const turn = Math.abs(((Math.atan2(bl.vy, bl.vx) - bl.a0 + 3 * Math.PI) % TAU) - Math.PI);
      if (turn > CURVE_BADGE_A) badgeGet('curve');
    }
    return false;
  },

  /** Kollapsstern implodiert: kurzer Sog, danach ein Splitterring (siehe update). */
  kill(e) {
    if (e.k != 'collapsar') return;
    (G.vh || (G.vh = [])).push({ x: e.x, y: e.y, t: 0 });
    sfx(sfxHas('implode') ? 'implode' : 'powerdown');
  },

  /** Zeichnen der Singularität-Gegner. */
  draw(e) {
    const fl = e.flash > 0,
      x = lx(e.x),
      y = lx(e.y);
    switch (e.k) {
      case 'orbiter':
        gxGlow(x, y, 8, '#ffd25e', 0.3);
        spr(nestSpr('en_orbiter'), e.x, e.y, { sh: 5, fl }); // Verschlungene (js/spagart.js)
        spagFx(e, x, y);
        return true;
      case 'lens':
        // Ablenkfeld: feiner Ring mit wandernden Lichtpunkten (zeigt die Reichweite)
        gxRing(x, y, lx(LENS_R), lx(LENS_R), '#c8b0ff', 0.12 + 0.05 * Math.sin(tt * 3));
        for (let j = 0; j < 6; j++) {
          const a = -tt * 2 + (j / 6) * TAU;
          gxRect(snap(x + Math.cos(a) * lx(LENS_R)), snap(y + Math.sin(a) * lx(LENS_R)), 1, 1, '#e8dcff', 0.6);
        }
        gxWave(x, y, (tt * 0.6) % 1, lx(LENS_R), 0.3);
        spr(nestSpr('en_lens'), e.x, e.y, { sh: 6, fl });
        spagFx(e, x, y);
        return true;
      case 'rift':
        drawRift(e, x, y, fl);
        return true;
      case 'collapsar':
        gxGlow(x, y, 12, '#ffd25e', 0.4 + 0.2 * Math.sin(tt * 6 + e.t));
        spr(nestSpr('en_collapsar'), e.x, e.y, { sh: 6, fl });
        spagFx(e, x, y);
        return true;
      case 'warden':
        drawWarden(e, x, y, fl);
        return true;
    }
    return false;
  },

  /** Ereignis Gravitationswelle (Wellenskript-Eintrag "event"). */
  startEvent(th) {
    if (th != 'void') return false;
    G.ev = { k: 'gwave', ext: 1, t: 0, n: 0, next: 0.5, dur: GWAVE_DUR, fr: [] };
    fText(W / 2, H / 2 - 60, 'Gravitationswelle', '#c8b0ff');
    sfx(sfxHas('gravity') ? 'gravity' : 'warn');
    return true;
  },
  /** Gravitationswelle und Zeitblase pro Bild. */
  updEvent(ev, dt) {
    if (ev.k == 'gwave') {
      ev.t += dt;
      updGravWave(ev, dt);
      if (ev.t > ev.dur && !ev.fr.length) G.ev = null;
      return true;
    }
    if (ev.k == 'tbub') {
      ev.t += dt;
      updTimeBubbles(ev, dt);
      if (ev.t > ev.dur) G.ev = null;
      return true;
    }
    return false;
  },

  /** Mini-Boss Ereigniswächter. */
  mini(th) {
    if (th != 'void') return false;
    G.en.push(mkE('warden', { x: W / 2, y: -60, ty: 140, t: 0, ph: 'shut', pt: 0, cap: 0, callT: 9, mini: 1 }));
    return true;
  },

  /** Nach der Steuerung: Zug des Lochs, Stoß der Gravitationswelle, Zähigkeit in der Zeitblase, Sog. */
  post(p, dt) {
    if (!alive(p)) return;
    if (p.kx) {
      // Nachschwingen nach einem Stoß der Gravitationswelle
      p.x += p.kx * dt;
      p.kx *= Math.max(0, 1 - dt * 4);
      if (Math.abs(p.kx) < 5) p.kx = 0;
    }
    if (!voidActive()) return;
    const ev = G.ev;
    if (ev && ev.k == 'tbub' && ev.bub && ev.bub.some(c => Math.hypot(p.x - c.x, p.y - c.y) < TBUB_R)) {
      p.x = p.ox + (p.x - p.ox) * TBUB_SHIP;
      p.y = p.oy + (p.y - p.oy) * TBUB_SHIP;
    }
    const w = voidWell(),
      b = G.boss,
      suck = b && b.k == 'horizon' && b.suck > 0 ? BOSS_CFG.horizon.suck : 0,
      pull = b && b.k == 'horizon' ? BOSS_CFG.horizon.pull : VOID_GRAV.ship,
      dx = w.x - p.x,
      dy = w.y - p.y,
      d = Math.hypot(dx, dy) || 1;
    p.x += (dx / d) * (pull + suck) * dt;
    p.y += (dy / d) * (pull + suck) * dt;
    // Sog implodierender Kollapssterne und kleiner Löcher des Horizontfressers
    for (const h of voidSinks()) {
      const hx = h.x - p.x,
        hy = h.y - p.y,
        hd = Math.hypot(hx, hy) || 1;
      if (hd < h.r) {
        p.x += (hx / hd) * h.f * (1 - hd / h.r) * dt;
        p.y += (hy / hd) * h.f * (1 - hd / h.r) * dt;
      }
    }
    evKeepIn(p);
  },

  /** Schwerkraft auf die Schüsse, Implosionen, Ablenkung durch Linsenaugen, Fangfeld des Wächters. */
  update(dt) {
    if (!voidActive()) return;
    voidBendShots(dt);
    updCollapses(dt);
    for (const e of G.en) {
      if (e.dead) continue;
      if (e.k == 'lens') lensDeflect(e.x, e.y, LENS_R, LENS_PUSH, dt);
      if (e.k == 'warden') wardenCatch(e);
    }
  },
  reset() {
    G.vh = [];
  },

  /** Unter allem: das Loch über dem Bild (dunkler Hof, Lichtbogen der Akkretionsscheibe). */
  below() {
    if (PAL.th != 'void' || (G.boss && G.boss.k == 'horizon')) return;
    const w = voidWell(),
      x = lx(w.x);
    gxRadial(x, 0, 120, [[0, '#000000'], [0.5, 'rgba(20,10,40,0.6)'], [1, 'rgba(20,10,40,0)']], 0.9);
    gxGlowLine(x - 90, 2, x + 90, 2, 8, '#ffd25e', 0.25 + 0.1 * Math.sin(tt * 2));
    // Lichtfäden, die zum Loch hin gebogen sind (zeigen Richtung und Stärke des Zugs)
    for (let j = 0; j < 7; j++) {
      const ox = x + (j - 3) * 40,
        k = Math.abs(j - 3) / 3;
      gxBezier([ox, LH * 0.35], [ox, LH * 0.15], [x + (ox - x) * 0.3, 20], [x, 0], '#8a6aff', 0.1 + 0.08 * (1 - k));
    }
  },

  /** Über allem: Implosionen, Wellenfronten, Zeitblasen. */
  above() {
    for (const h of G.vh || []) drawCollapse(h);
    for (const e of G.en) if (e.k == 'rift' && e.st == 'warn') drawRiftWarn(e);
    const ev = G.ev;
    if (ev && ev.k == 'gwave') drawGravWave(ev);
    if (ev && ev.k == 'tbub') drawTimeBubbles(ev);
  }
});

/* Zweites Ereignis der Singularität (Start über startEvent2 in js/events.js) */
EV2.void = { k: 'tbub', name: 'Zeitblase', col: '#9fd8ff', sfx: 'tick' };

/* ---------- Gegner ---------- */

/** Umkreiser: n Stück auf einer gemeinsamen Bahn um den sinkenden Mittelpunkt (cx, -60). */
function voidOrbiters(cx, n, cy = -60) {
  const dir = Math.random() < 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) G.en.push(mkE('orbiter', { cx, cy, a: (i / n) * TAU, dir, t: 0, x: cx, y: cy }));
}

/** Schüsse in Reichweite r von (x, y) werden weggedrückt (Linsenauge, Linse des Bosses). Der Ladeschuss nicht. */
function lensDeflect(x, y, r, push, dt) {
  for (const b of G.pb) {
    if (b.k == 'C') continue;
    const dx = b.x - x,
      dy = b.y - y,
      d = Math.hypot(dx, dy);
    if (d > r || d < 1) continue;
    const f = push * (1 - d / r) * dt;
    b.vx += (dx / d) * f;
    b.vy += (dy / d) * f;
  }
}

/**
 * Riftling: 'warn' Riss öffnet sich am neuen Ort (unsichtbar, nicht treffbar), 'on' sichtbar, feuert nach 0,6 s
 * eine Dreiersalve, 'out' verschwindet. Nach RIFT_JUMPS Sprüngen kommt er nicht wieder.
 */
function updRift(e, dt, D) {
  e.pt += dt;
  if (e.st == 'warn' && e.pt > RIFT_WARN) {
    e.st = 'on';
    e.pt = 0;
    e.hid = 0;
    e.shot = 0;
    sfx(sfxHas('warp') ? 'warp' : 'tick');
  } else if (e.st == 'on') {
    if (!e.shot && e.pt > 0.6) {
      e.shot = 1;
      waveAim(e, 0.18, D > 1.1 ? 3 : 2);
    }
    if (e.pt > RIFT_ON) {
      e.st = 'out';
      e.pt = 0;
      e.hid = 1;
      e.jumps++;
    }
  } else if (e.st == 'out' && e.pt > RIFT_OUT) {
    if (e.jumps >= RIFT_JUMPS) {
      e.dead = 1;
      return;
    }
    // Neuer Ort in der oberen Hälfte, nicht direkt über einem Piloten
    const p = target(W / 2, H);
    let x = R(100, W - 100);
    if (Math.abs(x - p.x) < 90) x = clamp(p.x + (x < p.x ? -1 : 1) * 140, 100, W - 100);
    e.x = x;
    e.y = R(70, H * 0.45);
    e.st = 'warn';
    e.pt = 0;
  }
}
/** Riftling zeichnen (nur sichtbar; die Vorwarnung zeichnet drawRiftWarn, weil er dabei versteckt ist). */
function drawRift(e, x, y, fl) {
  gxGlow(x, y, 10, '#8a6aff', 0.45);
  spr(nestSpr('en_rift'), e.x, e.y, { sh: 5, fl }); // Verschlungene (js/spagart.js)
}

/** Vorwarnung des Riftlings: senkrechter, wachsender Riss mit hellem Ring am nächsten Ort. */
function drawRiftWarn(e) {
  const k = e.pt / RIFT_WARN,
    x = lx(e.x),
    y = lx(e.y);
  gxLine(x, y - 4 - k * 10, x, y + 4 + k * 10, 1 + k, '#c8b0ff', 0.4 + k * 0.5);
  gxRing(x, y, 4 + k * 8, 4 + k * 8, '#e8dcff', 0.5 * k);
}

/** Alles, was gerade saugt (Implosionen und kleine Löcher des Bosses): { x, y, r Reichweite, f Zug }. */
function voidSinks() {
  const list = [];
  for (const h of G.vh || []) if (h.t < COLLAPSE_T) list.push({ x: h.x, y: h.y, r: COLLAPSE_R, f: COLLAPSE_PULL });
  const b = G.boss;
  if (b && b.k == 'horizon' && b.holes) for (const h of b.holes) list.push({ x: h.x, y: h.y, r: 110, f: 70 });
  return list;
}
/** Implosionen fortschreiben: Sog auf Kugeln, nach COLLAPSE_T ein Ring aus acht Splittern. */
function updCollapses(dt) {
  if (!G.vh) return;
  for (const h of G.vh) {
    h.t += dt;
    for (const b of G.eb) {
      const d = Math.hypot(h.x - b.x, h.y - b.y);
      if (d < COLLAPSE_R && d > 1 && h.t < COLLAPSE_T) voidBend(b, h.x, h.y, 300 * (1 - d / COLLAPSE_R), dt);
    }
    if (h.t >= COLLAPSE_T && !h.done) {
      h.done = 1;
      pfxNet('burst', h.x, h.y, 0.8, '#ffd25e');
      if (G.eb.length + 8 <= waveShotCap()) ring(h.x, h.y, 8, waveShotSpeed(), R(0, 1));
    }
  }
  G.vh = G.vh.filter(h => h.t < COLLAPSE_T + 0.4);
}
/** Implosion: schrumpfender dunkler Kern mit goldenem Rand, danach ein kurzer heller Blitz. */
function drawCollapse(h) {
  const x = lx(h.x),
    y = lx(h.y);
  if (h.t < COLLAPSE_T) {
    const k = 1 - h.t / COLLAPSE_T;
    gxRadial(x, y, lx(COLLAPSE_R) * k + 6, [[0, '#000000'], [0.6, 'rgba(40,20,80,0.5)'], [1, 'rgba(40,20,80,0)']], 0.8);
    gxRing(x, y, 4 + k * 20, 4 + k * 20, '#ffd25e', 0.6);
  } else gxGlow(x, y, 26, '#ffffff', 1 - (h.t - COLLAPSE_T) / 0.4);
}

/* ---------- Ereignisse ---------- */

/**
 * Gravitationswelle: alle GWAVE_CYCLE Sekunden eine Wellenfront von einer Seite (abwechselnd). GWAVE_WARN Sekunden
 * leuchtet vorher der Rand, dann läuft die Front quer durchs Bild. Wen sie überholt, den stößt sie in ihre Richtung
 * (Schiffe mit Nachschwingen, Kugeln bekommen seitlichen Schwung).
 */
function updGravWave(ev, dt) {
  if ((ev.next -= dt) <= 0 && ev.t < ev.dur - 2) {
    ev.next = GWAVE_CYCLE;
    ev.n++;
    const side = ev.n % 2;
    ev.fr.push({ side, x: side ? W + 20 : -20, t: 0 });
  }
  for (const f of ev.fr) {
    f.t += dt;
    if (f.t < GWAVE_WARN) continue;
    const dir = f.side ? -1 : 1,
      x0 = f.x;
    f.x += dir * GWAVE_V * dt;
    if (!f.snd) {
      f.snd = 1;
      sfx(sfxHas('gravity') ? 'gravity' : 'gust');
    }
    const passed = x => (dir > 0 ? x0 <= x && x < f.x : f.x < x && x <= x0);
    for (const p of G.players) if (alive(p) && passed(p.x)) p.kx = dir * GWAVE_KICK;
    for (const b of G.eb) if (passed(b.x)) b.vx += dir * 120;
    if (f.x < -40 || f.x > W + 40) f.dead = 1;
  }
  ev.fr = ev.fr.filter(f => !f.dead);
}
/** Wellenfront zeichnen: Vorwarnung als pulsierender Rand, dann eine gewellte, violette Linie über die ganze Höhe. */
function drawGravWave(ev) {
  for (const f of ev.fr) {
    if (f.t < GWAVE_WARN) {
      const a = 0.25 + 0.35 * (((tt * 8) | 0) % 2);
      gxGradRect('h', f.side ? LW - 40 : 0, 0, 40, LH, f.side ? [[0, 'rgba(200,176,255,0)'], [1, '#c8b0ff']] : [[0, '#c8b0ff'], [1, 'rgba(200,176,255,0)']], a);
      continue;
    }
    const x = lx(f.x);
    for (let y = 0; y < LH; y += 6) {
      const off = Math.sin(y * 0.08 + f.t * 12) * 4;
      gxLine(x + off, y, x + Math.sin((y + 6) * 0.08 + f.t * 12) * 4, y + 6, 2, '#c8b0ff', 0.7);
    }
    gxGlowLine(x, 0, x, LH, 14, '#8a6aff', 0.35);
    gxWave(x, LH / 2, (f.t * 2) % 1, 40, 0.4);
  }
}

/**
 * Zeitblase: zwei Blasen treiben langsam durchs Bild und prallen an den Rändern ab. Darin sind Schiffe zäh
 * (siehe post) und Kugeln langsam: Die Bewegung in main.js wird vorab zum Teil zurückgenommen.
 */
function updTimeBubbles(ev, dt) {
  if (!ev.bub) {
    ev.bub = [0, 1].map(i => ({ x: i ? W * 0.7 : W * 0.3, y: R(180, 360), vx: (i ? -1 : 1) * R(30, 50), vy: R(-20, 20), a: 0 }));
    sfx(sfxHas('timeslow') ? 'timeslow' : 'tick');
  }
  for (const c of ev.bub) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.a += dt * 0.6;
    if ((c.x < TBUB_R && c.vx < 0) || (c.x > W - TBUB_R && c.vx > 0)) c.vx = -c.vx;
    if ((c.y < 140 && c.vy < 0) || (c.y > H - 120 && c.vy > 0)) c.vy = -c.vy;
  }
  const k = evFade(ev),
    slow = (1 - TBUB_SHOT) * k;
  for (const list of [G.pb, G.eb])
    for (const b of list)
      if (ev.bub.some(c => Math.hypot(b.x - c.x, b.y - c.y) < TBUB_R)) {
        b.x -= b.vx * dt * slow;
        b.y -= b.vy * dt * slow;
      }
}
/** Zeitblase zeichnen: blauer Schleier, Rand mit Ziffernblatt-Strichen, ein langsamer Zeiger. */
function drawTimeBubbles(ev) {
  const k = evFade(ev);
  for (const c of ev.bub || []) {
    const x = lx(c.x),
      y = lx(c.y),
      r = lx(TBUB_R);
    gxRadial(x, y, r, [[0, 'rgba(120,180,255,0.05)'], [0.85, 'rgba(120,180,255,0.18)'], [1, 'rgba(160,210,255,0)']], k);
    gxRing(x, y, r, r, '#9fd8ff', 0.45 * k);
    for (let j = 0; j < 12; j++) {
      const a = (j / 12) * TAU,
        rr = j % 3 ? r - 2 : r - 4;
      gxLine(x + Math.cos(a) * rr, y + Math.sin(a) * rr, x + Math.cos(a) * r, y + Math.sin(a) * r, 1, '#e8f4ff', 0.6 * k);
    }
    gxLine(x, y, x + Math.cos(c.a) * r * 0.7, y + Math.sin(c.a) * r * 0.7, 1, '#e8f4ff', 0.35 * k);
  }
}

/* ---------- Mini-Boss Ereigniswächter ---------- */

/**
 * Schwebt pendelnd oben. Geschlossen ('shut', WARDEN_SHUT s) fängt er jeden Schuss in WARDEN_CATCH Reichweite
 * in seiner Umlaufbahn (zählt cap hoch). Dann blinkt er ('warn') und schleudert die gefangenen Schüsse als Fächer
 * zurück ('open', WARDEN_OPEN s): jetzt ist die Hülle offen und verwundbar. Ein Ladeschuss knackt die Hülle sofort.
 * Alle 9 s kommen zwei Umkreiser dazu.
 */
function updWarden(e, dt) {
  e.t += dt;
  e.pt += dt;
  e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
  e.x = W / 2 + 200 * Math.sin(e.t * 0.45);
  if (e.ph == 'shut' && e.pt > WARDEN_SHUT) wardenWarn(e);
  else if (e.ph == 'warn' && e.pt > WARDEN_WARN) {
    e.ph = 'open';
    e.pt = 0;
    // Gefangene Schüsse fliegen als Fächer zum nächsten Piloten zurück (mindestens sechs)
    const n = clamp(e.cap, 6, WARDEN_MAX),
      p = coopWardenFeeder(e) || target(e.x, e.y), // zurück an den Fütterer (js/coop.js)
      a = Math.atan2(p.y - e.y, p.x - e.x);
    for (let j = 0; j < n; j++) eShot(e.x, e.y + 10, a + (j - (n - 1) / 2) * 0.11, ebs() * 0.9);
    e.cap = 0;
    sfx(sfxHas('warp') ? 'warp' : 'laser');
    pfxNet('burst', e.x, e.y, 1, '#c8b0ff');
  } else if (e.ph == 'open' && e.pt > WARDEN_OPEN) {
    e.ph = 'shut';
    e.pt = 0;
    sfx('lock');
  }
  if ((e.callT -= dt) <= 0) {
    e.callT = 9;
    voidOrbiters(e.x < W / 2 ? W * 0.75 : W * 0.25, 2);
  }
}
/** Wächter geht in die Vorwarnung (Ende der geschlossenen Zeit oder Ladeschuss). */
function wardenWarn(e) {
  e.ph = 'warn';
  e.pt = 0;
  sfx('charge');
}
/** Fangfeld: eigene Schüsse in Reichweite verschwinden in der Umlaufbahn; der Ladeschuss knackt die Hülle. */
function wardenCatch(e) {
  if (e.ph == 'open') return;
  for (const b of G.pb) {
    if (b.dead || Math.hypot(b.x - e.x, b.y - e.y) > WARDEN_CATCH) continue;
    if (!coopWardenCatches(e, b)) continue; // Koop-Zug: offene Hälfte nach dem Köder (js/coop.js)
    b.dead = 1;
    if (b.k == 'C' && e.ph == 'shut' && !coopDuo()) { // zu zweit ist der Ladeschuss der Köder (js/coop.js)
      wardenWarn(e);
      pfxNet('burst', b.x, b.y, 0.6, '#ffffff');
    } else e.cap++;
  }
}
/** Ereigniswächter zeichnen: Fangfeld, kreisende gefangene Schüsse, offen ein heller Kern. */
function drawWarden(e, x, y, fl) {
  const open = e.ph == 'open';
  if (!open) gxRing(x, y, lx(WARDEN_CATCH), lx(WARDEN_CATCH), '#c8b0ff', 0.15 + 0.08 * Math.sin(tt * 4));
  if (e.ph == 'warn' && ((tt * 14) | 0) % 2) gxGlow(x, y, 34, '#ffffff', 0.6);
  if (open) gxGlow(x, y, 30, '#ffc08a', 0.55 + 0.2 * Math.sin(tt * 9)); // offener Kern glüht wie die Scheibe
  spr(open ? SP.en_wardenOpen : SP.en_warden, e.x, e.y, { sh: 8, fl });
  // Gefangene Schüsse: helle Punkte auf zwei Bahnen, je mehr, desto dichter
  const n = Math.min(24, e.cap);
  for (let j = 0; j < n; j++) {
    const a = tt * (j % 2 ? 3 : -2.4) + (j / Math.max(1, n)) * TAU,
      r = j % 2 ? 38 : 44; // außerhalb der Dornen (Sprite ab v0.4.36 größer)
    gxRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r * 0.85), 1.5, 1.5, '#ffffff', 0.9);
  }
}

/* ---------- Boss Horizontfresser ---------- */

/** Position eines Ankers: auf einer flachen Ellipse um den Boss. */
function anchorPos(b, p) {
  const C = BOSS_CFG.horizon;
  return [b.x + Math.cos(p.a) * C.orbitX, b.y + 20 + Math.sin(p.a) * C.orbitY];
}

BOSS_EXT.horizon = {
  /** Anlegen: Linse geschlossen, zwei Anker auf gegenüberliegenden Seiten der Bahn. */
  mk(b) {
    const C = BOSS_CFG.horizon;
    b.hp = b.max = C.hp * b.hk;
    b.r = C.bodyR;
    b.open = 0; // Restzeit mit offenem Auge
    b.suck = 0; // Restzeit des Sog-Angriffs
    b.suckW = 0; // Vorwarnung des Sogs
    b.sp = 0; // Restzeit der Akkretionsspirale
    b.spT = 0;
    b.holes = []; // kleine Löcher { x, y, vx, vy, t }
    b.aimW = 0; // Vorwarnung des Zielschusses (Restzeit)
    b.aimN = 0; // noch zu feuernde Kugeln der Salve
    b.aimT = 0; // Zeit bis zur nächsten Kugel der Salve
    b.aimA = 0; // Abschusswinkel, der den Drall schon einrechnet
    b.aimPath = []; // vorausberechnete Bahn als flache Liste [x, y, x, y, …] (fürs Leuchten)
    b.parts = [0, 1].map(i => ({ k: 'anchor', x: W / 2, y: 0, r: 13, a: i * Math.PI, hp: C.anchorHp * b.hk, max: C.anchorHp * b.hk, alive: 1, re: 0, i, flash: 0 }));
  },

  /** Pro Bild: Schwenken, Anker kreisen und wachsen nach, Linse bricht, Angriffe, kleine Löcher. */
  upd(b, dt) {
    const C = BOSS_CFG.horizon;
    b.x = W / 2 + C.sway * Math.sin(b.t * 0.3);
    for (const p of b.parts) {
      p.a += C.spin * (b.rage ? 1.5 : 1) * dt;
      [p.x, p.y] = anchorPos(b, p);
      if (!p.alive && b.open <= 0 && (p.re -= dt) <= 0) {
        p.alive = 1;
        p.hp = p.max;
        sfx(sfxHas('warp') ? 'warp' : 'lock');
      }
    }
    const down = b.parts.filter(p => !p.alive);
    if (b.open > 0) {
      b.open -= dt;
      gauge(b, b.open);
      if (b.open <= 0) {
        // Linse schließt sich, beide Anker kehren zurück
        for (const p of b.parts) p.re = 0.01;
        sfx('lock');
        pfxNet('burst', b.x, b.y, 1.2, '#8a6aff');
      }
    } else if (down.length == 2) {
      // Beide Anker gleichzeitig weg: die Linse bricht, das Auge liegt offen
      b.open = C.openTime * b.tw;
      addShake(4);
      sfx('crack');
      pfxNet('burst', b.x, b.y, 1.6, '#ffd25e');
    } else if (down.length == 1) gauge(b, down[0].re); // schmaler Balken: so lange bleibt Zeit für den zweiten Anker
    if (!(b.open > 0)) lensDeflectSwirl(b, dt);
    checkRage(b);
    updHorizonAttacks(b, dt);
  },

  /** Treffer: Auge nur bei gebrochener Linse verwundbar. */
  hit(b, bl) {
    const C = BOSS_CFG.horizon,
      d2 = (bl.x - b.x) ** 2 + (bl.y - b.y) ** 2;
    if (d2 < C.coreR ** 2) {
      if (b.open > 0) {
        b.hp -= bl.d;
        b.flash = 0.05;
        sfx('hit');
        pfxNet('bhit', bl.x, bl.y);
        if (b.hp <= 0) bossDie(b, bl.o);
        return 1;
      }
      clink(bl);
      return 1;
    }
    if (inShotLane(bl, b.x, b.y, C.coreR) && b.open > 0) return 0; // offen: Schusskanal zum Auge
    if (d2 < (b.r + 2) ** 2) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziel für Suchsporen und den Balance-Bot: das offene Auge (die Anker sind Bossteile). */
  targets(b, t) {
    if (b.open > 0) t.push({ x: b.x, y: b.y });
  },

  /** Zerstörter Anker wächst nach (solo langsamer); das ist das Zeitfenster für den zweiten. */
  partDown(b, p) {
    if (p.k == 'anchor') p.re = BOSS_CFG.horizon.anchorRespawn * b.tw;
  },

  /** Zeichnen: Linse, Haltefäden zu den Ankern, Körper, Auge, kleine Löcher, Sog-Warnung. */
  draw(b) {
    const C = BOSS_CFG.horizon,
      fl = b.flash > 0 || rageBlink(b),
      x = lx(b.x),
      y = lx(b.y),
      open = b.open > 0 || b.dying;
    // Dunkler Hof und Akkretionsglühen
    gxRadial(x, y, 90, [[0, '#000000'], [0.4, 'rgba(10,5,20,0.85)'], [1, 'rgba(10,5,20,0)']], 0.9);
    if (b.suckW > 0 || b.suck > 0) {
      // Sog: Ringe ziehen sich zur Mitte zusammen (Vorwarnung blinkt, danach dichter)
      for (let j = 0; j < 3; j++) {
        const r = lx(C.lensR) * 1.8 * (1 - ((tt * 1.2 + j / 3) % 1));
        gxRing(x, y, r, r * 0.8, '#ffd25e', b.suck > 0 ? 0.5 : ((tt * 8) | 0) % 2 ? 0.4 : 0.15);
      }
    }
    // Haltefäden zu den Ankern
    for (const p of b.parts) if (p.alive) gxLine(x, y, lx(p.x), lx(p.y), 0.6, '#c8b0ff', 0.35 + 0.15 * Math.sin(tt * 6 + p.i));
    // Hinter dem Leib: Tentakel, die sich in den Raum winden, und die hintere Hälfte der Akkretionsscheibe
    drawHorizonTentacles(b, x, y);
    drawHorizonDisc(b, x, y, false);
    spr(SP.horBody, b.x, b.y, { sh: 12, fl });
    // Auf dem Panzer: viele Augen, die den Piloten folgen; Materie stürzt in Fäden in den Schlund
    drawHorizonEyes(b, x, y, open);
    drawHorizonInfall(b, x, y);
    drawHorizonDisc(b, x, y, true);
    // Linse: flimmernder Ring, gebrochen nur noch ein Splitterkranz
    if (!open) {
      gxRing(x, y, lx(C.lensR), lx(C.lensR) * 0.9, '#e8dcff', 0.25 + 0.1 * Math.sin(tt * 5));
      gxWave(x, y, (tt * 0.8) % 1, lx(C.lensR), 0.5);
      spr(SP.horCore, b.x, b.y, { tint: '#6a5a8a' });
    } else {
      for (let j = 0; j < 10; j++) {
        const a = (j / 10) * TAU + tt * 0.3,
          r = lx(C.lensR) * (0.9 + 0.1 * Math.sin(j * 3));
        gxRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r * 0.9), 2, 1, '#e8dcff', 0.6);
      }
      gxGlow(x, y, 26, '#ffd25e', 0.6 + 0.2 * Math.sin(tt * 9));
      spr(SP.horCore, b.x, b.y, { fl });
    }
    for (const p of b.parts) {
      if (!p.alive) {
        // Zerstörter Anker: Riss im Raum, der sich langsam schließt
        gxRing(lx(p.x), lx(p.y), 5, 7, '#8a6aff', 0.5);
        continue;
      }
      gxGlow(lx(p.x), lx(p.y), 12, '#ffd25e', 0.4 + 0.2 * Math.sin(tt * 7 + p.i));
      spr(SP.horAnchor, p.x, p.y, { fl: p.flash > 0 });
    }
    for (const h of b.holes) {
      const hx = lx(h.x),
        hy = lx(h.y);
      gxRadial(hx, hy, 26, [[0, '#000000'], [0.5, 'rgba(30,15,60,0.7)'], [1, 'rgba(30,15,60,0)']], 0.9);
      gxRing(hx, hy, 8, 6, '#ffd25e', 0.7);
    }
    if (b.aimW > 0) {
      // Zielschuss: Die gekrümmte Bahn leuchtet als Punktkette auf, blinkt schneller kurz vor dem Schuss
      const fast = b.aimW < 0.35,
        a = ((tt * (fast ? 16 : 7)) | 0) % 2 ? 0.85 : 0.35;
      for (let j = 0; j < b.aimPath.length; j += 2)
        gxRect(snap(lx(b.aimPath[j])) - 0.5, snap(lx(b.aimPath[j + 1])) - 0.5, 1.5, 1.5, '#ffd25e', a);
      gxGlow(x, y, 18, '#ffd25e', 0.5 * a);
    }
  }
};

/* ---------- Optik des Horizontfressers (ab v0.5.9, nur Zeichnen, ändert keinen Zustand) ---------- */

/** Lage der Augen auf dem Panzerkranz: Winkel (rad) und Abstand von der Mitte (Spielpixel), Größe. */
const HOR_EYES = [
  [-2.6, 34, 1],
  [-1.9, 37, 0.8],
  [-1.15, 33, 1.15],
  [-0.4, 38, 0.85],
  [0.35, 34, 1],
  [1.2, 36, 0.75],
  [2.0, 33, 0.9],
  [2.75, 37, 0.8]
];

/**
 * Tentakel: sieben lange Fangarme ragen hinter dem Leib hervor und winden sich langsam (Winkel drehen mit der Zeit,
 * jedes Glied schwingt versetzt). Dunkler Schlauch mit hellem Rand, Saugnäpfe und glühende Spitze.
 * x, y Mitte in Spielpixeln.
 */
function drawHorizonTentacles(b, x, y) {
  const n = 7,
    rage = b.rage ? 1.6 : 1;
  for (let i = 0; i < n; i++) {
    let a = (i / n) * TAU + tt * 0.12 + 0.3,
      px = x + Math.cos(a) * 52,
      py = y + Math.sin(a) * 46;
    const segs = 11;
    for (let j = 0; j < segs; j++) {
      const k = j / segs,
        // Krümmung: das Ende rollt sich ein und peitscht, wütend schneller
        bend = Math.sin(tt * 1.6 * rage + i * 1.9 + j * 0.45) * (0.12 + k * 0.28) + 0.09,
        len = 4.6 - k * 1.6,
        w = 5.2 * (1 - k * 0.75);
      a += bend;
      const nx = px + Math.cos(a) * len,
        ny = py + Math.sin(a) * len * 0.9;
      gxLine(px, py, nx, ny, w + 1.4, '#05030c', 1);
      gxLine(px, py, nx, ny, w, j % 2 ? '#2a2154' : '#3a2d70', 1);
      // Saugnäpfe auf der Innenseite
      if (j % 2 == 0 && j < segs - 2) gxCircle(nx + Math.cos(a + 1.57) * w * 0.3, ny + Math.sin(a + 1.57) * w * 0.3, 0.8, '#a58ae6', 0.8);
      px = nx;
      py = ny;
    }
    gxCircle(px, py, 1.2, '#ffd25e', 0.95); // glühende Spitze
    gxGlow(px, py, 7, '#ffb84a', 0.35 + 0.2 * Math.sin(tt * 5 + i));
  }
}

/**
 * Akkretionsscheibe: schräg liegender Ring aus glühender Materie, der um das Loch kreist. Die hintere Hälfte
 * (front = false) liegt hinter dem Leib, die vordere läuft vor ihm vorbei; so wirkt sie räumlich.
 */
function drawHorizonDisc(b, x, y, front) {
  const n = 48,
    tilt = -0.16; // leicht gekippt
  // Drei Bänder: innen heiß und schnell, außen kühler und langsamer (wie echte Akkretionsscheiben)
  for (const [ring, sp, w, cA, cB] of [
    [70, 1.1, 2, '#fff1c4', '#ffb84a'],
    [78, 0.8, 2, '#ffb84a', '#d4481a'],
    [87, 0.55, 1, '#d4481a', '#8a2412']
  ]) {
    let lx0 = null,
      ly0 = 0;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU,
        s = Math.sin(a),
        ex = Math.cos(a) * ring,
        px = x + ex,
        py = y + s * ring * 0.24 + ex * tilt;
      if (lx0 != null && front == s > 0) {
        // Helle Klumpen laufen um: Helligkeit hängt vom Winkel minus Zeit ab
        const hot = 0.5 + 0.5 * Math.sin(a * 3 - tt * sp * 3),
          col = hot > 0.6 ? cA : cB;
        gxLine(lx0, ly0, px, py, w, col, (front ? 0.75 : 0.4) * (0.5 + hot * 0.5));
      }
      lx0 = px;
      ly0 = py;
    }
  }
  if (front) gxGlow(x, y + 10, 80, '#ff7a26', 0.12);
}

/**
 * Augen auf dem Panzer: dunkle Höhle, gelbe Iris, Schlitzpupille, die zum nächsten Piloten blickt. Jedes Auge
 * blinzelt zu seiner eigenen Zeit (aus der Uhr, nicht gespeichert); wütend glühen sie rot, bei gebrochener Linse
 * reißen sie weit auf.
 */
function drawHorizonEyes(b, x, y, open) {
  // Nächster lebender Pilot als Blickziel (sonst nach unten)
  let tx = x,
    ty = y + 80,
    best = 1e9;
  for (const p of G.players) {
    if (!alive(p)) continue;
    const d = (p.x - b.x) ** 2 + (p.y - b.y) ** 2;
    if (d < best) ((best = d), (tx = lx(p.x)), (ty = lx(p.y)));
  }
  HOR_EYES.forEach(([a, r, sz], i) => {
    const ex = x + Math.cos(a) * r,
      ey = y + Math.sin(a) * r * 0.88,
      R = 3.4 * sz * (open ? 1.25 : 1),
      cyc = (tt * 0.23 + i * 0.37) % 1,
      shut = cyc < 0.045; // kurz geschlossen
    gxCircle(ex, ey, R + 1.2, '#05030c', 1); // Augenhöhle
    gxCircle(ex, ey - 0.6, R + 1.2, '#463a86', 0.5); // Lidwulst oben
    if (shut) {
      gxLine(ex - R, ey, ex + R, ey, 1, '#7b6cc0', 1);
      return;
    }
    // Iris: außen dunkler Ring, innen heller (so bleibt die Pupille im Licht erkennbar)
    gxCircle(ex, ey, R, b.rage ? '#8a1a12' : '#8a4a10', 1);
    gxCircle(ex, ey, R * 0.78, b.rage ? '#ff5a3a' : open ? '#fff1c4' : '#e8a030', 1);
    // Schlitzpupille, leicht zum Ziel verschoben
    const dx = tx - ex,
      dy = ty - ey,
      d = Math.hypot(dx, dy) || 1,
      ox = (dx / d) * R * 0.35,
      oy = (dy / d) * R * 0.35;
    gxRect(ex + ox - 0.75, ey + oy - R * 0.85, 1.5, R * 1.7, '#05030c', 1);
    gxRect(ex - R * 0.4, ey - R * 0.55, 1, 1, '#ffffff', 0.9); // Glanzpunkt
    gxGlow(ex, ey, 5 * sz, b.rage ? '#ff3a2a' : '#ffb84a', 0.15);
  });
}

/**
 * Einsturz: Fäden aus Licht, die spiralförmig in den Schlund stürzen und dabei heller werden (vor dem Leib).
 */
function drawHorizonInfall(b, x, y) {
  for (let i = 0; i < 5; i++) {
    const ph = (tt * 0.5 + i / 5) % 1; // 0 außen, 1 im Loch
    for (let j = 0; j < 6; j++) {
      const k = Math.min(1, ph + j * 0.03),
        r = 60 * (1 - k) + 12,
        a = i * 1.26 + k * 4.2,
        px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * r * 0.85;
      gxRect(Math.round(px), Math.round(py), 1, 1, k > 0.7 ? '#fff1c4' : '#ffb84a', (1 - j / 6) * (0.3 + k * 0.7));
    }
  }
}

/**
 * Linse des Horizontfressers: Schüsse in lensR werden auf eine Kreisbahn gelenkt (quer zur Richtung zur Mitte)
 * und leicht nach außen gedrückt, so fliegen sie am Auge vorbei. Der Ladeschuss wird nur schwach abgelenkt.
 */
function lensDeflectSwirl(b, dt) {
  const C = BOSS_CFG.horizon;
  for (const s of G.pb) {
    const dx = s.x - b.x,
      dy = s.y - b.y,
      d = Math.hypot(dx, dy);
    if (d > C.lensR || d < 1) continue;
    const k = (1 - d / C.lensR) * (s.k == 'C' ? 0.4 : 1),
      side = dx >= 0 ? 1 : -1; // links vorbei oder rechts vorbei, je nach Einflugseite
    s.vx += (dx / d) * 700 * k * dt + (-dy / d) * side * 2200 * k * dt;
    s.vy += (dy / d) * 700 * k * dt + (dx / d) * side * 2200 * k * dt;
  }
}

/**
 * Simuliert eine Kugel vom Loch aus mit Winkel a und Tempo v im Drall (wie horizonSwirlShot, mit dem Schwenk des
 * Bosses) und sucht den
 * Abschusswinkel, dessen gekrümmte Bahn durch das Ziel (tx, ty) läuft: Die Bahn wird bis zum Abstand des Ziels
 * verfolgt, der Winkelfehler dort vom Abschusswinkel abgezogen (vier Runden reichen). Liefert { a, path }.
 */
function horizonAimSolve(b, tx, ty, v) {
  const C = BOSS_CFG.horizon,
    goalA = Math.atan2(ty - b.y, tx - b.x),
    goalD = Math.hypot(tx - b.x, ty - b.y),
    step = 1 / 30;
  let a = goalA,
    path = [];
  for (let round = 0; round < 4; round++) {
    const o = { x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v };
    path = [];
    for (let t = 0; t < 4 && Math.hypot(o.x - b.x, o.y - b.y) < goalD; t += step) {
      // Das Loch schwenkt mit dem Boss weiter (wie in upd), also die künftige Mitte einrechnen
      horizonSwirlShot(o, { x: W / 2 + C.sway * Math.sin((b.t + t) * 0.3), y: b.y }, step);
      o.x += o.vx * step;
      o.y += o.vy * step;
      path.push(Math.round(o.x), Math.round(o.y));
    }
    // Winkelfehler am Zielabstand, auf -π..π gefaltet
    let err = Math.atan2(o.y - b.y, o.x - b.x) - goalA;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    a -= err;
  }
  // Fürs Leuchten genügt jeder dritte Punkt (hält auch den Online-Schnappschuss klein)
  return { a, path: path.filter((_, j) => j % 6 < 2) };
}

/** Zielschuss: Während der Vorwarnung folgt die leuchtende Bahn dem Piloten, danach fliegt die Salve diese Bahn. */
function updHorizonAim(b, dt) {
  const C = BOSS_CFG.horizon,
    v = ebs() * C.aimV;
  if (b.aimW > 0) {
    const p = lockTarget(b),
      sol = horizonAimSolve(b, p.x, p.y, v);
    b.aimA = sol.a;
    b.aimPath = sol.path;
    if ((b.aimW -= dt) <= 0) {
      b.aimN = C.aimN + (b.rage ? 1 : 0);
      b.aimT = 0;
      b.aimPath = [];
    }
  }
  if (b.aimN > 0 && (b.aimT -= dt) <= 0) {
    b.aimT = C.aimGap;
    b.aimN--;
    eShot(b.x, b.y, b.aimA, v);
  }
}

/** Angriffe des Horizontfressers: Akkretionsspirale, Sog, kleine Löcher, Ereignisring, gekrümmter Zielschuss. */
function updHorizonAttacks(b, dt) {
  const C = BOSS_CFG.horizon;
  // Laufende Spirale: zwei Arme, alle 0,12 s ein Schuss je Arm
  if (b.sp > 0) {
    b.sp -= dt;
    if ((b.spT -= dt) <= 0) {
      b.spT = 0.12;
      for (const s of [0, Math.PI]) eShot(b.x, b.y, b.t * 2.2 + s, ebs() * 0.75);
    }
  }
  updHorizonAim(b, dt);
  if (b.suckW > 0 && (b.suckW -= dt) <= 0) {
    b.suck = 1.6;
    sfx(sfxHas('gravity') ? 'gravity' : 'gust');
  }
  if (b.suck > 0) b.suck -= dt;
  // Kleine Löcher treiben langsam auf die Piloten zu, saugen (siehe voidSinks) und treffen im Kern
  for (const h of b.holes) {
    h.t += dt;
    const p = target(h.x, h.y),
      a = Math.atan2(p.y - h.y, p.x - h.x);
    h.vx += (Math.cos(a) * C.holeV - h.vx) * dt;
    h.vy += (Math.sin(a) * C.holeV - h.vy) * dt;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    for (const q of G.players)
      if (alive(q) && Math.hypot(q.x - h.x, q.y - h.y) < C.holeR + 9) {
        hurt(q, 20);
        h.t = 99;
      }
  }
  b.holes = b.holes.filter(h => h.t < C.holeLife);

  b.atk -= dt;
  if (b.atk > 0) return;
  b.atk = (2.2 / Math.min(1.6, G.D)) * rageK(b);
  const m = pick(b.rage ? ['spiral', 'suck', 'holes', 'ring', 'spiral', 'aim', 'aim'] : ['spiral', 'suck', 'ring', 'holes', 'aim']);
  if (m == 'aim' && !(b.aimW > 0) && !(b.aimN > 0)) {
    // Zielschuss: abwechselnd auf jeden Piloten (zu zweit lenkt einer die Salve von der Ankerjagd des anderen weg)
    nextLock(b);
    b.aimW = C.aimWarn;
    sfx('lock');
  }
  if (m == 'spiral') {
    b.sp = b.rage ? 3 : 2.2;
    sfx('charge');
  }
  if (m == 'suck' && !(b.suck > 0)) {
    b.suckW = 1;
    sfx('charge');
  }
  if (m == 'holes' && b.holes.length < 3)
    for (const s of [-1, 1]) b.holes.push({ x: b.x + s * 60, y: b.y + 50, vx: s * 30, vy: 40, t: 0 });
  if (m == 'ring') ring(b.x, b.y, b.rage ? 18 : 14, ebs() * 0.9, b.t);
}

/* ---------- Bonus-Etappe Schleuderbahn ---------- */

/**
 * Schwerkraftbrunnen treiben von oben durchs Bild und ziehen die Schiffe an. Um jeden kreisen Sternsplitter,
 * die man einsammelt, indem man sich auf der Bahn mitreißen lässt; zu zweit im Feld desselben Brunnens bringt
 * jeder Splitter etwas mehr. Der glühende Kern eines Brunnens und Brocken aus der Tiefe lassen trudeln. Ohne Waffen.
 */
const SLING_FIELD = 170, // Reichweite eines Brunnens (logische Pixel)
  SLING_PULL = 130, // stärkster Zug (px/s)
  SLING_CORE = 22, // Kern eines Brunnens (Treffer)
  SLING_STARS = 6, // Sternsplitter je Brunnen
  SLING_VAL = 5; // Credits je Splitter

BONUS_GAMES.sling = {
  name: 'Schleuderbahn',
  hint1: 'Lass dich um die Brunnen schleudern · Sammle die Sterne',
  hint2: 'Lasst euch um die Brunnen schleudern · Zusammen im selben Feld zählt mehr',
  fire: false,
  tilt: 0.55,
  start(bo) {
    bo.wellT = 0.5;
  },
  update(bo, dt) {
    const prog = bonusProgress(bo);
    bo.wellT -= dt;
    if (bonusSpawning(bo) && bo.wellT <= 0) {
      bo.wellT = 3.4 - prog * 0.8;
      const stars = [];
      for (let j = 0; j < SLING_STARS; j++) stars.push({ a: (j / SLING_STARS) * TAU, r: R(60, 100) });
      bo.it.push({ k: 'well', x: R(180, W - 180), y: -80, vy: 60 + prog * 25, spin: pick([-1, 1]) * R(1, 1.5), stars });
      bo.max += SLING_STARS * (SLING_VAL + (G.n > 1 ? 2 : 0));
    }
    // Brocken aus der Tiefe
    bo.spawn -= dt;
    if (bonusSpawning(bo) && bo.spawn <= 0) {
      bo.spawn = 1.6 - prog * 0.5;
      const live = G.players.filter(alive),
        aim = live.length && Math.random() < 0.4 ? pick(live) : null;
      bo.it.push({
        k: 'rock',
        x: aim ? aim.x + R(-40, 40) : R(40, W - 40),
        y: aim ? clamp(aim.y + R(-40, 40), 140, H - 40) : R(160, H - 40),
        z: BONUS_Z,
        v: BONUS_Z / (1.8 - prog * 0.35),
        size: R(28, 40)
      });
    }
    for (const o of bo.it) {
      if (o.k == 'rock') {
        o.z -= o.v * dt;
        if (o.z <= 0) {
          o.dead = 1;
          explode(o.x, o.y, 10, '#c8b0ff');
          for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
        }
        continue;
      }
      o.y += o.vy * dt;
      const inField = [];
      for (const p of G.players) {
        if (!alive(p) || p.stun > 0) continue;
        const dx = o.x - p.x,
          dy = o.y - p.y,
          d = Math.hypot(dx, dy) || 1;
        if (d > SLING_FIELD) continue;
        inField.push(p);
        // Zug zum Brunnen, dazu etwas Schwung quer (so schleudert es die Schiffe um den Kern)
        const f = SLING_PULL * (1 - d / SLING_FIELD);
        p.x = clamp(p.x + ((dx / d) * f + (-dy / d) * o.spin * f * 0.8) * dt, 14, W - 14);
        p.y = clamp(p.y + ((dy / d) * f + (dx / d) * o.spin * f * 0.8) * dt, 64, H - 24);
        if (d < SLING_CORE + 9) bonusHit(p);
      }
      for (const s of o.stars) {
        if (s.got) continue;
        s.a += o.spin * dt;
        const sx = o.x + Math.cos(s.a) * s.r,
          sy = o.y + Math.sin(s.a) * s.r;
        const p = inField.find(q => Math.hypot(q.x - sx, q.y - sy) < 24);
        if (!p) continue;
        s.got = 1;
        bonusGain(SLING_VAL + (inField.length == 2 ? 2 : 0), sx, sy - 16, inField.length == 2 ? '#ffd25e' : '#ffe9a8');
        sfx('coin');
      }
      if (o.y > H + SLING_FIELD) o.dead = 1;
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    for (const o of bo.it) {
      if (o.k == 'rock') {
        const near = 1 - o.z / BONUS_Z;
        if (!front) gxCircle(lx(o.x), lx(o.y), (o.size / 2) * (0.5 + 0.5 * near) * 0.85, '#000000', 0.15 + near * 0.35);
        if (front == o.z < 25) bonusImg((SP.rockV || SP.rockB).img, o.x, o.y, o.z, o.size);
        continue;
      }
      if (front) continue;
      const x = lx(o.x),
        y = lx(o.y);
      // Feld, Akkretionsring, glühender Kern
      gxRadial(x, y, lx(SLING_FIELD), [[0, 'rgba(40,20,80,0.45)'], [1, 'rgba(40,20,80,0)']], 0.9);
      gxRing(x, y, lx(SLING_CORE) + 6, lx(SLING_CORE) + 3, '#c8b0ff', 0.6);
      gxCircle(x, y, lx(SLING_CORE), '#08040f', 0.95);
      gxGlow(x, y, 20, '#ffd25e', 0.35 + 0.15 * Math.sin(tt * 5));
      for (const s of o.stars) {
        if (s.got) continue;
        const sx = lx(o.x + Math.cos(s.a) * s.r),
          sy = lx(o.y + Math.sin(s.a) * s.r);
        gxRect(snap(sx) - 1, snap(sy), 3, 1, '#ffe9a8');
        gxRect(snap(sx), snap(sy) - 1, 1, 3, '#ffe9a8');
        gxGlow(sx, sy, 6, '#ffd25e', 0.5);
      }
    }
  }
};
