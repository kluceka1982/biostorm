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
   - Mini-Boss Ereigniswächter: ab v0.6.11 in eigener Datei js/warden.js (drei Phasen, Koop-Zug Überladung); hier nur
     noch die Platzhalter-Sprites
   - Boss Horizontfresser: ab v0.6.23 in eigener Datei js/horizon.js (drei Phasen, Koop-Zug Brennpunkt); hier bleibt
     nur die Schwerkraft, die auch im Bosskampf wirkt (Zug, Krümmung, Drall seiner Kugeln über horizonSwirlShot)
   - Bonus-Etappe Schleuderbahn (BONUS_GAMES.sling)
   Anbindung über SEC_EXT (js/sector.js) und BOSS_EXT (js/boss.js); Sprites kommen aus js/sectorart.js
   (Grafik-Thread), hier gibt es nur einfache Platzhalter, falls dort einer fehlt. */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  orbiter: { r: 11, hp: 4, val: 9, pts: 250, drop: 0.04 },
  lens: { r: 14, hp: 8, val: 14, pts: 380, drop: 0.07 },
  rift: { r: 11, hp: 5, val: 12, pts: 320, drop: 0.06 },
  collapsar: { r: 13, hp: 7, val: 12, pts: 320, drop: 0.06 }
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
/** Abzeichen "Kurvenschütze": so stark (Bogenmaß) muss die Schwerkraft einen Schuss vor dem Treffer gedreht haben. */
const CURVE_BADGE_A = 0.9;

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
    // Gebündelte Schüsse (Brennpunkt) und Schüsse in der Linse lenkt der Horizontfresser selbst (js/horizon.js)
    if (b.fz) continue;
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
    }
    return false;
  },

  /** Abzeichen "Kurvenschütze" für stark gekrümmte Treffer (der Ereigniswächter prüft seine Treffer in js/warden.js). */
  hit(e, bl) {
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

  /** Schwerkraft auf die Schüsse, Implosionen, Ablenkung durch Linsenaugen (Fangfeld des Wächters: js/warden.js). */
  update(dt) {
    if (!voidActive()) return;
    voidBendShots(dt);
    updCollapses(dt);
    for (const e of G.en) {
      if (e.dead) continue;
      if (e.k == 'lens') lensDeflect(e.x, e.y, LENS_R, LENS_PUSH, dt);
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

/* ---------- Boss Horizontfresser: eigene Datei js/horizon.js (drei Phasen, Koop-Zug Brennpunkt, ab v0.6.23) ---------- */

/* ---------- Bonus-Etappe Schleuderbahn (ab v0.6.30 neu) ----------
   Schwerkraftbrunnen treiben von oben durchs Bild. Um jeden liegt eine goldene Umlaufbahn: Wer sie berührt, rastet
   ein und kreist sicher mit, Sternsplitter auf der Bahn sammeln sich dabei von selbst ein. Steuert man nach außen,
   lässt die Bahn los und schleudert das Schiff entlang der Bahn weiter; eine gepunktete Linie in Pilotenfarbe zeigt
   vorher, wohin. Landet man so auf der Bahn eines anderen Brunnens, gibt es einen Sprung-Bonus.
   Der glühende Kern (roter Zackenrand) trifft nur, wenn man ohne Bahn hineinfliegt; Brocken aus der Tiefe werfen
   rote Schatten. Zu zweit gegenläufig auf derselben Bahn = jeder Splitter zählt mehr. Ohne Waffen.
   Mode 7: Der Boden senkt sich wie ein Trichter in jeden Brunnen (Gitterringe, Spiralarme), die Kamera zoomt
   heran, solange jemand kreist, und rollt mit der Drehrichtung.
   Zustand: Brunnen in bo.it (k 'well'), Bahn je Pilot in bo.orb[i] ({ w: Brunnen-Nummer, a: Winkel, dir: ±1 }),
   Schleuderflug je Pilot in bo.fl[i] ({ vx, vy, t, from }). Die Schiffe bewegt dabei das Minispiel selbst (hold). */

/** Alle Werte der Schleuderbahn an einer Stelle (logische Pixel, Sekunden). */
const SLING = {
  dur: 60,
  orbit: 84, // Radius der Umlaufbahn
  catchW: 15, // so nah an der Bahn rastet ein Schiff ein
  field: 175, // Reichweite des Sogs zur Bahn
  pull: 75, // stärkster Sog zur Bahn (px/s), nie zum Kern
  core: 22, // Kern (Treffer)
  orbV: 235, // Tempo auf der Bahn (etwas schneller als ein Schiff)
  orbK: 0.35, // Stick entlang der Bahn beschleunigt oder bremst um bis zu diesen Anteil
  release: 0.35, // ab diesem Anteil des Sticks nach außen lässt die Bahn los
  flingV: 430, // Tempo beim Abwurf
  flingT: 0.85, // so lange trägt der Schwung (klingt ab)
  regrab: 0.3, // so lange fängt die eigene Bahn das Schiff nach dem Abwurf nicht wieder
  aim: 0.55, // Länge der Zielvorschau als Anteil des Schleuderwegs
  stars: 6, // Sternsplitter je Brunnen, gleichmäßig auf der Bahn
  starA: 0.24, // Winkelabstand, in dem ein kreisendes Schiff einen Splitter einsammelt
  val: 4, // Credits je Splitter
  duo: 2, // zu zweit gegenläufig auf derselben Bahn: so viel mehr je Splitter
  jump: 10, // Sprung-Bonus: von einer Bahn auf die nächste geschleudert
  gap: 3.3, // Abstand zwischen zwei Brunnen (s), sinkt gegen Ende um gapEnd
  gapEnd: 0.7,
  vy: 48, // Sinkgeschwindigkeit der Brunnen (px/s), steigt gegen Ende um vyEnd
  vyEnd: 14,
  rock: 2.4, // Abstand zwischen zwei Brocken aus der Tiefe (s)
  rockFly: 1.9 // Flugzeit eines Brockens aus der Tiefe (s)
};
/** Farben: Violett des Sogs, Glut des Kerns. Gold und Warnrot kommen aus dem Signal-System (js/bonus.js). */
const SLING_VIOLET = '#8a6cff',
  SLING_EMBER = '#ffb05e';

/** Brunnen mit der Nummer id (oder undefined, wenn er schon weg ist). */
const slingWell = (bo, id) => bo.it.find(o => o.k == 'well' && o.id == id);

/**
 * Lenkwunsch von Pilot p wie in updPlayers (js/player.js): Tasten, Analogstick oder Maus; Länge höchstens 1.
 * Das Minispiel braucht ihn, weil es das Schiff auf der Bahn und im Schleuderflug selbst bewegt.
 */
function slingStick(p, c) {
  if (!c) return [0, 0];
  let dx = c.r - c.l,
    dy = c.d - c.u;
  if (dx && dy) {
    dx *= 0.7071;
    dy *= 0.7071;
  }
  if (c.sx || c.sy) {
    dx = c.sx;
    dy = c.sy;
  }
  if (c.mx != null) {
    // Maus: Richtung zum Zeiger, voll ab 60 px Abstand
    const vx = c.mx - p.x,
      vy = c.my - p.y,
      d = Math.hypot(vx, vy);
    if (d < 1) return [0, 0];
    const k = Math.min(1, d / 60) / d;
    [dx, dy] = [vx * k, vy * k];
  }
  return [dx, dy];
}

/**
 * Wohin ein Abwurf von der Bahn führt: Tangente in Drehrichtung plus etwas Stick (st), als Einheitsvektor.
 * a = Winkel auf der Bahn, dir = Drehrichtung (+1 = Winkel wächst).
 */
function slingFlingDir(a, dir, st) {
  const tx = -Math.sin(a) * dir + st[0] * 0.9,
    ty = Math.cos(a) * dir + st[1] * 0.9,
    l = Math.hypot(tx, ty) || 1;
  return [tx / l, ty / l];
}

/**
 * Trifft ein Abwurf aus (x, y) in Richtung (vx, vy) die Bahn eines anderen Brunnens (nicht skip) innerhalb des
 * Schleuderwegs? Gibt den Brunnen zurück oder null. Für die Zielvorschau und den Messbot.
 */
function slingAimWell(bo, x, y, vx, vy, skip) {
  const reach = SLING.flingV * SLING.flingT * 0.75; // Weg mit abklingendem Schwung (grob)
  let best = null,
    bt = 1e9;
  for (const w of bo.it) {
    if (w.k != 'well' || w.id == skip) continue;
    // Abstand der Brunnenmitte zum Strahl: Strahl schneidet den Bahnkreis, wenn er nah genug vorbeiführt
    const rx = w.x - x,
      ry = w.y - y,
      along = rx * vx + ry * vy,
      side = Math.abs(rx * vy - ry * vx);
    if (along <= 0 || side > SLING.orbit + SLING.catchW * 0.5) continue;
    const hit = along - Math.sqrt(Math.max(0, (SLING.orbit + SLING.catchW * 0.5) ** 2 - side * side)); // erster Schnitt
    if (hit > 0 && hit < reach && hit < bt) {
      bt = hit;
      best = w;
    }
  }
  return best;
}

/** Schiff p rastet auf der Bahn von Brunnen w ein; Drehrichtung aus der Bewegung (vx, vy), sonst aus dem Drall. */
function slingCatch(bo, p, w, vx, vy) {
  const a = Math.atan2(p.y - w.y, p.x - w.x),
    cross = Math.cos(a) * vy - Math.sin(a) * vx, // Bewegung entlang der Tangente (+ = Winkel wächst)
    dir = Math.abs(cross) > 20 ? Math.sign(cross) : w.spin,
    fl = bo.fl[p.i];
  bo.orb[p.i] = { w: w.id, a, dir };
  // Von einer anderen Bahn herübergeschleudert: Sprung-Bonus
  if (fl && fl.from != w.id) {
    bonusGain(SLING.jump, p.x, p.y - 20, bonusPilotCol(G.n > 1 ? p.i : 0));
    sfx('power');
    pfxNet('sparks', p.x, p.y, 14, BONUS_GOLD, null, 0, 60, 160);
  } else sfx('gravity');
  bo.fl[p.i] = 0;
}

/** Schiff p verlässt die Bahn und fliegt mit Schwung in Richtung d weiter. */
function slingRelease(bo, p, d) {
  const o = bo.orb[p.i];
  bo.fl[p.i] = { vx: d[0] * SLING.flingV, vy: d[1] * SLING.flingV, t: SLING.flingT, from: o ? o.w : -1 };
  bo.orb[p.i] = 0;
  sfx('warp');
}

/** Neuer Brunnen oben außerhalb des Bilds, abwechselnd links und rechts, damit sich Sprünge anbieten. */
function slingNewWell(bo, prog) {
  const left = bo.side > 0,
    x = left ? R(150, W / 2 - 50) : R(W / 2 + 50, W - 150),
    stars = [];
  bo.side = -bo.side;
  for (let j = 0; j < SLING.stars; j++) stars.push({ a: (j / SLING.stars) * TAU + R(-0.2, 0.2) });
  bo.it.push({ k: 'well', id: ++bo.wid, x, y: -SLING.orbit - 30, vy: SLING.vy + prog * SLING.vyEnd, spin: pick([-1, 1]), rot: 0, stars });
  // Erreichbar: alle Splitter plus ein Sprung hinein (der erste Brunnen bekommt keinen Sprung)
  bo.max += SLING.stars * (SLING.val + (G.n > 1 ? SLING.duo : 0)) + (bo.wid > 1 ? SLING.jump : 0);
  bonusCue(true);
}

/** Brocken aus der Tiefe: oft in die Nähe eines Piloten, mit rotem Schatten am Landeort. */
function slingNewRock(bo, prog) {
  const live = G.players.filter(alive),
    aim = live.length && Math.random() < 0.45 ? pick(live) : null;
  bo.it.push({
    k: 'rock',
    x: aim ? clamp(aim.x + R(-50, 50), 40, W - 40) : R(40, W - 40),
    y: aim ? clamp(aim.y + R(-50, 50), 140, H - 40) : R(160, H - 40),
    z: BONUS_Z,
    v: BONUS_Z / (SLING.rockFly - prog * 0.3),
    size: R(28, 40)
  });
  bonusCue(false);
}

/**
 * Vorführbild-Brunnen (fest, ohne Zustand): links A, rechts oben B. Der Geist rastet auf A ein, kreist,
 * schleudert hinüber zu B. Zu zweit kreisen beide gegenläufig auf A.
 */
const SLING_DEMO = [
  { x: W / 2 - 160, y: H * 0.52 },
  { x: W / 2 + 190, y: H * 0.36 }
];
/** Punkte auf einem Bogen um Brunnen w von Winkel a0 nach a1 (Bahnradius), für die Bahnen des Vorführbilds. */
function slingArc(w, a0, a1, n = 8) {
  const pts = [];
  for (let j = 0; j <= n; j++) {
    const a = a0 + ((a1 - a0) * j) / n;
    pts.push([w.x + Math.cos(a) * SLING.orbit, w.y + Math.sin(a) * SLING.orbit]);
  }
  return pts;
}

/* ---------- Zeichnen ---------- */

/**
 * Trichter im Boden um einen Brunnen (x, y): Gitterringe, die zum Kern hin enger und heller werden, dazu drehende
 * Spiralarme. k = Deckkraft. In "Klassisch" bleiben nur die Linien, ohne Schein.
 */
function slingFunnel(x, y, rot, k) {
  const X = lx(x),
    Y = lx(y),
    F = lx(SLING.field),
    C = lx(SLING.core);
  gxRadial(X, Y, F, [[0, 'rgba(30,12,60,0.75)'], [0.55, 'rgba(40,20,80,0.4)'], [1, 'rgba(40,20,80,0)']], k);
  // Ringe: Abstand nimmt zum Kern hin ab (wie ein Trichter, der steiler wird)
  for (let j = 1; j <= 6; j++) {
    const q = j / 6,
      r = C + (F - C) * q * q;
    gxRing(X, Y, r, r, SLING_VIOLET, (0.32 - q * 0.22) * k);
  }
  // Spiralarme: vom Rand zum Kern hineingedreht
  for (let arm = 0; arm < 6; arm++) {
    let px = 0,
      py = 0;
    for (let j = 0; j <= 8; j++) {
      const q = 1 - j / 8,
        r = C + (F - C) * q * q,
        a = rot + (arm / 6) * TAU + (1 - q) * 2.2,
        nx = X + Math.cos(a) * r,
        ny = Y + Math.sin(a) * r;
      if (j) gxLine(px, py, nx, ny, 1, SLING_VIOLET, (0.08 + (1 - q) * 0.2) * k);
      px = nx;
      py = ny;
    }
  }
}

/** Kern: schwarze Scheibe, Akkretionsring, roter Zackenrand (Gefahr im Signal-System), Glut nur in "Modern". */
function slingCore(x, y, rot, k) {
  const X = lx(x),
    Y = lx(y),
    C = lx(SLING.core);
  gxGlow(X, Y, C + 8, SLING_EMBER, (0.14 + 0.06 * Math.sin(tt * 5)) * k); // schwach, sonst überstrahlt die Glut das Schwarz
  gxRing(X, Y, C + 3, C + 3, '#c8b0ff', 0.6 * k);
  gxCircle(X, Y, C, '#06030c', 0.97 * k);
  for (let j = 0; j < 12; j++) {
    const a = (j / 12) * TAU - rot * 1.5,
      c = Math.cos(a),
      s = Math.sin(a);
    gxLine(X + c * (C + 5), Y + s * (C + 5), X + c * (C + 10), Y + s * (C + 10), 1, BONUS_WARN, 0.75 * k);
  }
}

/** Umlaufbahn (goldener Doppelring) mit Pfeilspitzen in Drehrichtung; col = Farbe der Pfeile, dir = Richtung. */
function slingOrbit(x, y, k, arrows) {
  const X = lx(x),
    Y = lx(y),
    O = lx(SLING.orbit);
  gxGlow(X, Y, O + 6, BONUS_GOLD, 0.08 * k);
  gxRing(X, Y, O, O, BONUS_GOLD, 0.8 * k);
  gxRing(X, Y, O + 0.5, O + 0.5, BONUS_GOLD, 0.5 * k); // doppelt, damit die Bahn als feste Linie liest
  gxRing(X, Y, O - 2, O - 2, BONUS_GOLD, 0.18 * k);
  // Pfeilspitzen wandern auf der Bahn: zeigen, wie herum man mitgerissen wird
  for (const [dir, col, ph] of arrows)
    for (let j = 0; j < 4; j++) {
      const a = ((j / 4) * TAU + tt * 1.6 * dir + ph) % TAU,
        cx = X + Math.cos(a) * O,
        cy = Y + Math.sin(a) * O,
        tx = -Math.sin(a) * dir,
        ty = Math.cos(a) * dir,
        nx = Math.cos(a),
        ny = Math.sin(a);
      gxLine(cx + tx * 2, cy + ty * 2, cx - tx * 2 + nx * 3, cy - ty * 2 + ny * 3, 1, col, 0.8 * k);
      gxLine(cx + tx * 2, cy + ty * 2, cx - tx * 2 - nx * 3, cy - ty * 2 - ny * 3, 1, col, 0.8 * k);
    }
}

/** Sternsplitter auf der Bahn bei Winkel a; gold, zu zweit gegenläufig heller. */
function slingStar(x, y, a, k, col = BONUS_GOLD) {
  const sx = snap(lx(x + Math.cos(a) * SLING.orbit)),
    sy = snap(lx(y + Math.sin(a) * SLING.orbit)),
    tw = (Math.sin(tt * 7 + a * 3) + 1) / 2; // funkeln
  gxRect(sx - 2, sy, 5, 1, '#fff6d0', k);
  gxRect(sx, sy - 2, 1, 5, '#fff6d0', k);
  gxRect(sx - 1, sy - 1, 3, 3, col, 0.8 * k);
  gxGlow(sx, sy, 7, col, (0.35 + tw * 0.3) * k);
}

/** Zielvorschau eines kreisenden Piloten: gepunktete Linie in seiner Farbe, hell auf ein Ziel, dazu Lichtkranz dort. */
function slingAimLine(bo, p, o, w) {
  const st = [Math.cos(o.a), Math.sin(o.a)], // so, als würde er jetzt nach außen lenken
    d = slingFlingDir(o.a, o.dir, st),
    target = slingAimWell(bo, p.x, p.y, d[0], d[1], w.id),
    col = bonusPilotCol(G.n > 1 ? p.i : 0),
    len = SLING.flingV * SLING.flingT * SLING.aim;
  for (let j = 2; j <= 14; j++) {
    const q = j / 14;
    gxRect(snap(lx(p.x + d[0] * len * q)) - 1, snap(lx(p.y + d[1] * len * q)) - 1, 2, 2, col, (target ? 1 : 0.6) * (1 - q * 0.5));
  }
  if (target) {
    const T = lx(SLING.orbit) + 3 + (((tt * 8) | 0) % 2);
    gxRing(lx(target.x), lx(target.y), T, T, col, 0.6);
  }
}

/* ---------- Das Minispiel ---------- */

BONUS_GAMES.sling = {
  name: 'Schleuderbahn',
  fire: false,
  dur: SLING.dur,
  // Medaillen (v0.6.30): Messbot (tools/balance.mjs bonus sling, 12 Läufe) Ø 66 % solo (56–73 %), 69 % zu zweit
  // (57–87 %), beide im Mittel Silber; Gold nur mit vielen Sprüngen
  medal: [0.3, 0.55, 0.78],
  tilt: 0.55,
  /** Mode-7-Kamera: zoomt heran, solange jemand kreist, und rollt mit dessen Drehrichtung (Trichter-Gefühl). */
  cam(bo) {
    return { rot: bo.camR || 0, zoom: 1 + (bo.camZ || 0) * 0.2 };
  },
  /** Vorführbild: einrasten, kreisen, Splitter holen, zur nächsten Bahn schleudern; zu zweit gegenläufig. */
  demo(two) {
    const [A, B] = SLING_DEMO,
      y0 = H - 110,
      O = SLING.orbit,
      star = (w, a, at, who) => ({ x: w.x + Math.cos(a) * O, y: w.y + Math.sin(a) * O, r: 10, at, k: 'item', who });
    if (!two) {
      // Rein von unten auf A, einmal halb herum gegen den Uhrzeigersinn, Abwurf oben nach rechts hinüber zu B
      const arc = slingArc(A, Math.PI / 2, -Math.PI / 2 - 0.3, 8),
        b0 = Math.atan2(A.y - O - B.y, A.x - B.x) - 0.1,
        arcB = slingArc(B, Math.PI - 0.5, Math.PI + 0.5, 3);
      return {
        paths: [[[W / 2, y0], ...arc, ...arcB]],
        good: [star(A, Math.PI * 0.95, 0.38), star(A, -Math.PI * 0.6, 0.6), { x: B.x - O, y: B.y, r: 22, at: 0.86, k: 'mark' }],
        bad: []
      };
    }
    // Zu zweit: beide von unten auf A, Wolf links herum, Rabe rechts herum, sie kreuzen sich oben
    return {
      paths: [slingArc(A, Math.PI / 2 + 0.3, -Math.PI / 2 - 0.6, 9), slingArc(A, Math.PI / 2 - 0.3, -Math.PI / 2 + 0.6, 9)].map((arc, i) => [
        [A.x + (i ? 70 : -70), y0],
        ...arc
      ]),
      good: [star(A, Math.PI, 0.5), star(A, 0, 0.5), star(A, -Math.PI / 2, 0.92)],
      bad: []
    };
  },
  start(bo) {
    bo.wellT = 0.2; // erster Brunnen gleich nach dem Vorführbild
    bo.wid = 0;
    bo.side = Math.random() < 0.5 ? 1 : -1;
    bo.spawn = 3;
    bo.orb = [0, 0];
    bo.fl = [0, 0];
    bo.camR = 0;
    bo.camZ = 0;
  },
  /**
   * Bewegt Schiff p selbst (aus bonusStun in js/bonus.js, vor der normalen Steuerung): auf der Bahn kreisend, im
   * Schleuderflug mit abklingendem Schwung. Gibt true zurück, wenn die normale Steuerung aussetzen soll.
   */
  hold(bo, p, dt, c) {
    const st = slingStick(p, c),
      o = bo.orb[p.i],
      fl = bo.fl[p.i];
    if (o) {
      const w = slingWell(bo, o.w);
      if (!w) {
        bo.orb[p.i] = 0;
        return false;
      }
      const nx = Math.cos(o.a),
        ny = Math.sin(o.a),
        out = st[0] * nx + st[1] * ny, // Stick nach außen
        along = (-st[0] * ny + st[1] * nx) * o.dir; // Stick in Drehrichtung
      if (out > SLING.release) {
        slingRelease(bo, p, slingFlingDir(o.a, o.dir, st));
        return true;
      }
      o.a += (o.dir * SLING.orbV * (1 + SLING.orbK * along) * dt) / SLING.orbit;
      p.x = w.x + Math.cos(o.a) * SLING.orbit;
      p.y = w.y + Math.sin(o.a) * SLING.orbit;
      p.dx += (-Math.sin(o.a) * o.dir - p.dx) * Math.min(1, dt * 12); // Schräglage in Flugrichtung
      // Die Bahn trägt das Schiff aus dem Bild: dann wirft sie es tangential ab
      if (p.x < 14 || p.x > W - 14 || p.y < 64 || p.y > H - 24) {
        slingRelease(bo, p, slingFlingDir(o.a, o.dir, [0, 0]));
        p.x = clamp(p.x, 14, W - 14);
        p.y = clamp(p.y, 64, H - 24);
      }
      return true;
    }
    if (fl) {
      const k = fl.t / SLING.flingT, // Schwung klingt ab, der Stick lenkt halb mit
        sp = 190 + p.speed * 40;
      p.x = clamp(p.x + (fl.vx * k + st[0] * sp * 0.5) * dt, 14, W - 14);
      p.y = clamp(p.y + (fl.vy * k + st[1] * sp * 0.5) * dt, 64, H - 24);
      p.dx += (Math.sign(fl.vx) * k - p.dx) * Math.min(1, dt * 12);
      fl.t -= dt;
      if (fl.t <= 0) bo.fl[p.i] = 0;
      return true;
    }
    return false;
  },
  update(bo, dt) {
    const prog = bonusProgress(bo);
    // Neue Brunnen und Brocken
    bo.wellT -= dt;
    if (bonusSpawning(bo) && bo.wellT <= 0) {
      bo.wellT = SLING.gap - prog * SLING.gapEnd;
      slingNewWell(bo, prog);
    }
    bo.spawn -= dt;
    if (bonusSpawning(bo) && bo.spawn <= 0) {
      bo.spawn = SLING.rock - prog * 0.5;
      slingNewRock(bo, prog);
    }
    // Brocken: schlagen ein, wer darunter ist (auch auf der Bahn), trudelt und fällt aus der Bahn
    for (const o of bo.it) {
      if (o.k != 'rock') continue;
      o.z -= o.v * dt;
      if (o.z > 0) continue;
      o.dead = 1;
      explode(o.x, o.y, 10, '#c8b0ff');
      for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
    }
    // Brunnen: sinken, drehen ihre Splitter langsam, ziehen freie Schiffe zur Bahn
    for (const w of bo.it) {
      if (w.k != 'well') continue;
      w.y += w.vy * dt;
      w.rot += w.spin * dt * 0.5;
      for (const p of G.players) {
        if (!alive(p) || p.stun > 0 || bo.orb[p.i]) continue;
        const dx = w.x - p.x,
          dy = w.y - p.y,
          d = Math.hypot(dx, dy) || 1,
          fl = bo.fl[p.i];
        // Direkt in den Kern geflogen
        if (d < SLING.core + 9) {
          bonusHit(p);
          continue;
        }
        if (d > SLING.field) continue;
        // Auf der Bahn: einrasten (nicht gleich wieder auf der eigenen, von der man gerade abgeworfen wurde)
        const fresh = fl && fl.from == w.id && fl.t > SLING.flingT - SLING.regrab;
        if (Math.abs(d - SLING.orbit) < SLING.catchW && !fresh) {
          const c = IN[p.i],
            st = slingStick(p, c),
            vx = fl ? fl.vx : st[0] * 200,
            vy = (fl ? fl.vy : st[1] * 200) - w.vy; // Bewegung gegenüber dem sinkenden Brunnen
          slingCatch(bo, p, w, vx, vy);
          continue;
        }
        // Außerhalb der Bahn zieht der Sog sanft zur Bahn hin (nie in den Kern)
        if (d > SLING.orbit && !fl) {
          const f = SLING.pull * (1 - (d - SLING.orbit) / (SLING.field - SLING.orbit));
          p.x = clamp(p.x + (dx / d) * f * dt, 14, W - 14);
          p.y = clamp(p.y + (dy / d) * f * dt, 64, H - 24);
        }
      }
      if (w.y > H + SLING.field) w.dead = 1;
    }
    // Kreisende Schiffe: Splitter einsammeln, wer getroffen wurde, fällt aus der Bahn
    let circling = 0,
      roll = 0;
    for (const p of G.players) {
      const o = bo.orb[p.i];
      if (!o) continue;
      const w = slingWell(bo, o.w);
      if (!w || p.stun > 0 || !alive(p)) {
        bo.orb[p.i] = 0;
        continue;
      }
      circling++;
      roll += o.dir;
      const mate = G.players.find(q => q != p && bo.orb[q.i] && bo.orb[q.i].w == w.id && bo.orb[q.i].dir != o.dir), // gegenläufig
        val = SLING.val + (mate ? SLING.duo : 0);
      for (const s of w.stars) {
        if (s.got) continue;
        let da = Math.abs(((o.a - s.a - w.rot) % TAU) + TAU) % TAU;
        if (da > Math.PI) da = TAU - da;
        if (da > SLING.starA) continue;
        s.got = 1;
        bonusGain(val, p.x, p.y - 16, mate ? '#fff2a0' : '#ffe9a8');
        sfx('coin');
      }
    }
    // Kamera weich nachführen (geht im Zustand an den Gast)
    const live = Math.max(1, G.players.filter(alive).length);
    bo.camZ += (circling / live - bo.camZ) * Math.min(1, dt * 2);
    bo.camR += ((roll / live) * 0.07 - bo.camR) * Math.min(1, dt * 1.5);
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    // Brocken aus der Tiefe: Schatten und Fallfaden hinten, Bild vorne, sobald er nah ist
    for (const o of bo.it) {
      if (o.k != 'rock') continue;
      const near = 1 - o.z / BONUS_Z;
      if (!front) {
        bonusShadow(o.x, o.y, o.size * 0.8, near);
        bonusThread(o.x, o.y, o.z, BONUS_WARN);
      }
      if (front == o.z < 25) bonusImg((SP.rockV || SP.rockB).img, o.x, o.y, o.z, o.size);
    }
    if (front) return;
    // Vorführbild: zwei feste Brunnen, solange der Geist fliegt
    const u = bonusDemoU(bo);
    if (u >= 0) {
      const fade = Math.min(1, (bo.t - BONUS_DEMO.from) * 4, (BONUS_DEMO.to - bo.t) * 4) * 0.8,
        two = G.n > 1;
      for (const w of SLING_DEMO) {
        slingFunnel(w.x, w.y, tt * 0.5, fade);
        slingOrbit(w.x, w.y, fade, two && w == SLING_DEMO[0] ? [[1, bonusPilotCol(1), 0], [-1, bonusPilotCol(0), 0.4]] : [[-1, BONUS_GOLD, 0]]);
        slingCore(w.x, w.y, tt * 0.5, fade);
      }
    }
    for (const w of bo.it) {
      if (w.k != 'well') continue;
      // Kommt gleich von oben: Pfeil am Rand
      if (w.y < -10) {
        bonusEdgeArrow(w.x, clamp(1 + (w.y + 10) / (SLING.orbit + 20), 0, 1));
        continue;
      }
      slingFunnel(w.x, w.y, w.rot, 1);
      // Pfeile in Drehrichtung: gold, solange niemand kreist, sonst je Pilot in seiner Farbe
      const riders = G.players.filter(p => bo.orb[p.i] && bo.orb[p.i].w == w.id),
        arrows = riders.length ? riders.map(p => [bo.orb[p.i].dir, bonusPilotCol(G.n > 1 ? p.i : 0), p.i * 0.4]) : [[w.spin, BONUS_GOLD, 0]];
      slingOrbit(w.x, w.y, 1, arrows);
      const duo = riders.length == 2 && bo.orb[riders[0].i].dir != bo.orb[riders[1].i].dir;
      for (const s of w.stars) if (!s.got) slingStar(w.x, w.y, s.a + w.rot, 1, duo ? '#fff2a0' : BONUS_GOLD);
      slingCore(w.x, w.y, w.rot, 1);
      for (const p of riders) slingAimLine(bo, p, bo.orb[p.i], w);
    }
    // Schleuderflug: kurze Lichtspur hinter dem Schiff
    for (const p of G.players) {
      const fl = bo.fl[p.i];
      if (!fl || !alive(p)) continue;
      const k = fl.t / SLING.flingT,
        col = bonusPilotCol(G.n > 1 ? p.i : 0);
      gxLine(lx(p.x), lx(p.y), lx(p.x - fl.vx * 0.08 * k), lx(p.y - fl.vy * 0.08 * k), 2, col, 0.6 * k);
      gxGlow(lx(p.x), lx(p.y), 10, col, 0.4 * k);
    }
  }
};
