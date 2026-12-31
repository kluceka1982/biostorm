/* Biostorm · Sektor Vorläufergruft (ab v0.4.42): uralte Gruft einer verschwundenen Rasse unter einem toten Mond.

   Wahl auf Ebene 2 der Sternenkarte (LV[10], Thema 'relic'), Konzept: Phil 2026-12-11 ("alle vier Themen").
   Grundmechanik: Runen-Rätsel im Flug.
   - Rundtore (G.rg): Eine Obsidianmauer mit runder Steintür schiebt sich durchs Bild und schluckt alle Schüsse.
     Davor liegen Druckrunen im Boden. Zu zweit: beide Runen GLEICHZEITIG halten sprengt die ganze Mauer
     (Koop-Manöver "Doppelrune", Münzen); der alte Weg bleibt offen, ist aber langsamer (jede Rune einzeln
     aufladen, sie glimmt dann ein paar Sekunden nach, und beide müssen zugleich glimmen, dann öffnet sich nur die
     Tür). Allein liegt eine Zeitrune in der Mitte. Bleibt die Tür zu, öffnet sie kurz vor dem unteren Rand
     einen schmalen Notspalt. Wer zwischen Mauer und Bildrand eingeklemmt wird, verliert ein Leben (wie bei den
     Schranken im Levelbau).
   - Wächterstatuen ('statue') stehen an den Wänden und haben Blickkegel: Wer darin fliegt, wird langsamer und
     gezielt beschossen. Nur während der Blick an einem Piloten haftet, ist ihr Auge offen und verwundbar.
     Zu zweit "Blickfang": Der Partner trifft das Auge viel stärker als der Gefangene selbst.
   Inhalt wie bei den übrigen Sektoren:
   - vier eigene Gegner: Runendrohnen (kreisen zu dritt), Obelisken (Runenlaser senkrecht nach unten),
     Wächtermasken (Augen öffnen sich nur zum Schuss), Grabkäfer (rollen gepanzert, stehen kurz offen)
   - Ereignis Einsturz: Säulen kippen in Bahnen durchs Bild, der Boden bricht zu bremsenden Senken ein
   - zweites Ereignis Fluch der Wächter (EV2): zwei große Statuen erwachen an den Wänden, ihre Blickkegel
     wandern übers ganze Feld (dort zählt das Koop-Manöver "Blickfang")
   - Mini-Boss Skarabäuswächter: ab v0.6.12 in eigener Datei js/scarab.js (drei Phasen, Obsidianspiegel).
   - Boss Obsidiankoloss "Der Schläfer unter dem Mond": ab v0.6.26 in eigener Datei js/obsid.js (drei Phasen,
     Koop-Zug Faustfalle). Hier bleiben nur Boss-Bühne (BOSS_SHOW.obsid, Aura) und Abzeichen. Tod: zerfällt zu
     Staub (Todesart 'crumble', js/bossshow.js), die Runen erlöschen nacheinander.
   - Bonus-Etappe Grabschacht (BONUS_GAMES.shaft): freier Fall, Runenmünzen sammeln, Stachelsternen ausweichen.
   Keine Text-Hinweise in Kämpfen: Leuchten, Linien, Blinken, Klänge und schmale Zeitbalken ohne Schrift.

   Anbindung: SEC_EXT (js/sector.js) und BOSS_EXT (js/boss.js) wie die anderen Sektordateien. Damit die vier
   parallel gebauten Sektoren sich möglichst wenig in die Quere kommen, trägt sich diese Datei selbst in die
   gemeinsamen Tabellen ein (Abschnitt "Eintragen" am Ende): WAVES, BAU, EV2, FLY_MECH, COOP_MINI, BOSS_SHOW,
   MINI_SHOW, BADGES, PAINTS, RUSH_ROUTE. Deshalb wird sie spät geladen (nach js/school.js). Grafik:
   js/relicart.js, Musik lv10 und Klänge rune/gaze/crumble: js/audio.js. Bot-Haken botGoal/botDanger/botFire
   nutzt tools/balance.mjs. Globale Namen beginnen mit relic/RELIC_ bzw. den Gegnernamen (statue, scarab, obsid). */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  rdrone: { r: 10, hp: 3, val: 10, pts: 220, drop: 0.03 },
  obelisk: { r: 15, hp: 9, val: 20, pts: 420, drop: 0.08 },
  mask: { r: 14, hp: 6, val: 18, pts: 360, drop: 0.07 },
  tomb: { r: 12, hp: 5, val: 15, pts: 300, drop: 0.05 },
  statue: { r: 16, hp: 12, val: 26, pts: 500, drop: 0.12 }
});
for (const k of ['obelisk', 'mask', 'tomb']) ELITE_OK.add(k);

/**
 * Blickkegel der Wächterstatuen: len Reichweite, half halber Öffnungswinkel (rad), sweep Schwenk, spin Tempo des
 * Schwenks, follow so schnell dreht der Blick einem gefangenen Piloten nach (rad/s, langsamer als ein Schiff
 * seitlich fliegt, also kann man ihm entkommen), eye so lange haftet der Blick, bis das Auge aufgeht (s),
 * slow Tempo im Kegel, fire Takt der Salven (s). Fluch (curse): größere, schnellere Kegel der Ereignis-Statuen.
 */
const GAZE = { len: 340, half: 0.22, sweep: 0.75, spin: 0.8, follow: 0.6, eye: 0.35, slow: 0.6, fire: 1.2 };
const GAZE_CURSE = { len: 620, half: 0.27, sweep: 1.05, spin: 1.15, hp: 30 };
/** Blickfang zu zweit: Schadensfaktor für den Gefangenen selbst und für den Partner (allein immer 1). */
const GAZE_SELF = 0.4,
  GAZE_MATE = 1.6;

/**
 * Rundtore: h Höhe der Mauer, door halbe Breite der Steintür, doorH halbe Höhe der Tür (Logik-Pixel), hole größte
 * halbe Öffnung, slit Notspalt (Anteil), slitY ab dieser Bildhöhe öffnet der Notspalt, dy Abstand der Druckrunen
 * unter der Mauer, r Fangradius einer Rune, charge Aufladen einer Rune allein gehalten (s), glow so lange glimmt
 * sie danach (zu zweit), sync so lange müssen beide Runen gleichzeitig gehalten werden, solo Zeitrune (s),
 * times Wellenuhr-Zeiten der Tore (G.wt, in Lücken des Bauplans).
 * easy überschreibt Werte nur auf der Stufe Solo (sealCfg): Allein fehlt der Partner, der den Rücken freihält,
 * während man auf der Rune steht. Bis v0.6.60 war das Einklemmen am unteren Rand dort die häufigste Todesursache
 * (Balance-Bot, "waves 10"). Deshalb öffnet die Tür weiter, der Notspalt früher und breiter, die Zeitrune lädt
 * schneller und behält ihre Ladung (keep). Eingeklemmt kostet weiterhin ein Leben.
 */
const SEAL = {
  h: 32,
  door: 52,
  doorH: 46,
  hole: 64,
  slit: 0.4,
  slitY: H - 230,
  dy: 150,
  r: 30,
  charge: 1.4,
  glow: 3.6,
  sync: 0.35,
  solo: 1.2,
  times: [24, 58, 100],
  easy: { hole: 100, slit: 0.6, slitY: H - 330, solo: 0.9, keep: true }
};
const SEAL_SOLO = { ...SEAL, ...SEAL.easy };
/** Werte der Rundtore für die laufende Stufe (js/diff.js): Solo leichter, Koop Normal und Koop Hart wie gehabt. */
const sealCfg = () => (G.diff == 'solo' ? SEAL_SOLO : SEAL);

/** Obelisk: Vorwarnung, Strahl, Pause (s), halbe Breite der Strahlspalte, Schaden, Schüsse, bevor er versinkt. */
const OBELISK = { warn: 1.0, fire: 0.7, rest: 1.6, half: 16, dmg: 26, shots: 3, glide: 70 };
/** Wächtermaske: Takt (s), ab wann im Takt die Augen offen sind. */
const MASK = { cyc: 3.4, open: 2.2 };
/** Grabkäfer: Rollen und Stehen (s). */
const TOMB = { roll: 1.6, stand: 1.0 };

/**
 * Einsturz: Dauer, Takt der kippenden Säulen, Vorwarnung, Tempo, Länge und Breite einer Säule, Schaden,
 * Takt der Senken, Radius, Bremsfaktor und Zug zur Mitte einer Senke.
 */
const QUAKE = { dur: 14, cycle: 1.5, warn: 1.1, v: 620, len: 170, w: 56, dmg: 24, holeT: 4, holeR: 72, holeSlow: 0.55, holePull: 40 };


/** Farben und Material des Themas in den gemeinsamen Tabellen (Abschuss, Kapseln, Partikel). */
KILL_COL.relic = RELIC_GLOW;
CRATE_COL.relic = RELIC_GLOW;
ROCK_KEY.relic = 'R';
PFX_MAT.relic = { debris: 'debrisR', smoke: '#5a6a70', spark: RELIC_GLOW, drop: null };

/* ---------- Helfer ---------- */

/** Läuft gerade die Vorläufergruft (Wellen oder Boss, nicht Bonus/Abrechnung)? */
const relicActive = () => G && PAL.th == 'relic' && G.phase != 'bonus' && G.phase != 'clear';
/** Liegt der Fluch der Wächter gerade über der Gruft (färbt die Runen rot)? */
const relicCursed = () => !!(G && G.ev && G.ev.k == 'curse' && G.ev.t < G.ev.dur);
/** Runenfarbe: Türkis, im Fluch Rot. */
const relicRune = () => (relicCursed() ? RELIC_CURSE : RELIC_GLOW);
/** Abstand von Punkt (px, py) zum Strahl ab (ox, oy) in Richtung (dx, dy) (Einheitsvektor); hinter dem Ursprung unendlich. */
function relicRayDist(px, py, ox, oy, dx, dy) {
  const s = (px - ox) * dx + (py - oy) * dy;
  if (s < 0) return 1e9;
  return Math.abs((px - ox) * dy - (py - oy) * dx);
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Wellen der Gruft-Arten (Einträge im Wellenskript WAVES[10]). */
  spawn(k, o, side, big) {
    switch (k) {
      case 'rdrone': {
        const n = formation(3 + big * 2),
          cx = wavePos(o, 200, W - 200),
          ty = R(110, 180);
        for (let i = 0; i < n; i++)
          G.en.push(mkE('rdrone', { cx, cy: -60, ty, a: (i / n) * TAU, t: 0, fireT: 1.2 + i * 0.4, x: cx, y: -60 }));
        return true;
      }
      case 'obelisk':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('obelisk', { x: wavePos(o) + i * 160 - big * 80, y: -50 - i * 40, ty: R(90, 150), st: 'move', pt: 0, n: 0 }));
        return true;
      case 'mask':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('mask', { x: wavePos(o) + (i ? R(-120, 120) : 0), y: -30 - i * 60, ty: R(100, 210), t: R(0, 3), cyc: R(0, 1.5) }));
        return true;
      case 'tomb': {
        const dir = side ? -1 : 1;
        for (let i = 0; i < formation(2 + big); i++)
          G.en.push(
            mkE('tomb', { x: wavePos(o), y: -30 - i * 70, vx: (i % 2 ? -dir : dir) * R(140, 180), vy: 100, st: 'roll', pt: R(0, 0.6) })
          );
        return true;
      }
      case 'statue':
        // Wächterstatue an der Wand: Seite aus l/r, sonst zufällig (twin: eine je Seite)
        G.en.push(mkE('statue', { side, x: side ? W - 40 : 40, y: -40, t: R(0, 6), a: side ? Math.PI : 0, lock: -1, lockT: 0, fireT: 0 }));
        return true;
    }
    return false;
  },

  /** Verhalten pro Bild. */
  upd(e, dt) {
    const D = bal().fire;
    switch (e.k) {
      case 'rdrone':
        updRuneDrone(e, dt, D);
        return true;
      case 'obelisk':
        updObelisk(e, dt);
        return true;
      case 'mask':
        updMask(e, dt);
        return true;
      case 'tomb':
        updTomb(e, dt);
        return true;
      case 'statue':
        updStatue(e, dt, D);
        return true;
    }
    return false;
  },

  /** Panzer und Schwachstellen: Maske nur offen, Käfer nur stehend, Statue nur mit offenem Auge. */
  hit(e, bl) {
    switch (e.k) {
      case 'mask':
        if (maskOpen(e)) return false;
        clink(bl);
        return true;
      case 'tomb':
        if (e.st == 'stand') return false;
        clink(bl);
        return true;
      case 'statue':
        return statueHit(e, bl);
    }
    return false;
  },

  /** Abschuss: Statuen zerfallen; Blickfang zu zweit im Fluch zählt als Koop-Manöver. */
  kill(e) {
    if (e.k == 'statue') {
      pfxNet('burst', e.x, e.y, 0.9, relicRune());
      if (e.gz && e.curse) {
        for (let i = 0; i < 3; i++) flyCoin(e.x + R(-30, 30), e.y);
        sfx('glow');
        flyFeat('gaze');
      }
    }
  },

  /** Zeichnen der Gruft-Gegner. */
  draw(e) {
    const fl = e.flash > 0,
      x = lx(e.x),
      y = lx(e.y);
    switch (e.k) {
      case 'rdrone':
        gxGlow(x, y, 7, relicRune(), 0.35);
        spr(nestSpr('en_rdrone'), e.x, e.y, { sh: 5, fl }); // die Gebundenen (Variante U, js/cryptart.js)
        cryptFx(e, x, y);
        return true;
      case 'obelisk':
        drawObelisk(e, x, y, fl);
        return true;
      case 'mask': {
        const open = maskOpen(e);
        if (open) gxGlow(x, y, 14, RELIC_CURSE, 0.45);
        spr(nestSpr(open ? 'en_maskOpen' : 'en_mask'), e.x, e.y, { sh: 6, fl });
        cryptFx(e, x, y);
        return true;
      }
      case 'tomb':
        if (e.st == 'stand') {
          gxGlow(x, y, 10, relicRune(), 0.35);
          spr(nestSpr('en_tombOpen'), e.x, e.y, { sh: 4, fl });
          cryptFx(e, x, y);
        } else {
          // Rollend: das Kugelbild dreht sich mit der Bewegung
          gxGroup({ x, y, px: x, py: y, rot: (e.y + e.x) * 0.05 });
          spr(nestSpr('en_tomb'), e.x, e.y, { fl });
          gxEndGroup();
        }
        return true;
      case 'statue':
        drawStatue(e, x, y, fl);
        return true;
    }
    return false;
  },

  /** Ereignis Einsturz (Wellenskript-Eintrag "event"). */
  startEvent(th) {
    if (th != 'relic') return false;
    G.ev = { k: 'quake', ext: 1, t: 0, n: 0, next: 1, dur: QUAKE.dur, pl: [], holes: [], holeT: 1.5 };
    fText(W / 2, H / 2 - 60, 'Einsturz', '#c8d8dc');
    sfx('crumble');
    addShake(3);
    return true;
  },
  /** Einsturz und Fluch der Wächter pro Bild. */
  updEvent(ev, dt) {
    if (ev.k == 'quake') {
      ev.t += dt;
      updQuake(ev, dt);
      if (ev.t > ev.dur && !ev.pl.length) G.ev = null;
      return true;
    }
    if (ev.k == 'curse') {
      ev.t += dt;
      updCurse(ev);
      if (ev.t > ev.dur) {
        endCurse();
        G.ev = null;
      }
      return true;
    }
    return false;
  },

  /** Nach der Steuerung: Blickkegel bremsen, Senken bremsen und ziehen, Mauern der Rundtore schieben. */
  post(p, dt) {
    if (!alive(p) || !relicActive()) return;
    if (G.en.some(e => e.k == 'statue' && !e.dead && e.lock == p.i)) {
      p.x = p.ox + (p.x - p.ox) * GAZE.slow;
      p.y = p.oy + (p.y - p.oy) * GAZE.slow;
    }
    const ev = G.ev;
    if (ev && ev.k == 'quake')
      for (const h of ev.holes) {
        const d = Math.hypot(h.x - p.x, h.y - p.y);
        if (d > h.r) continue;
        p.x = p.ox + (p.x - p.ox) * QUAKE.holeSlow + ((h.x - p.x) / (d || 1)) * QUAKE.holePull * dt;
        p.y = p.oy + (p.y - p.oy) * QUAKE.holeSlow + ((h.y - p.y) / (d || 1)) * QUAKE.holePull * dt;
      }
    for (const s of G.rg || []) sealPush(s, p);
  },

  /** Rundtore anlegen und fortschreiben, Schüsse an den Mauern abfangen. */
  update(dt) {
    if (!relicActive()) return;
    if (!G.rg) G.rg = [];
    if (G.phase == 'waves' && !miniAlive()) {
      G.rgi = G.rgi || 0;
      if (G.rgi < SEAL.times.length && G.wt >= SEAL.times[G.rgi]) {
        // Nur pünktlich anlegen: Springt die Wellenuhr (Testmodus, Bot), fallen verpasste Tore weg
        if (G.wt - SEAL.times[G.rgi] < 2) sealAdd();
        G.rgi++;
      }
    }
    for (const s of G.rg) updSeal(s, dt);
    G.rg = G.rg.filter(s => !s.dead);
  },
  reset() {
    G.rg = [];
    G.rgi = 0;
  },

  /** Unter den Gegnern: Senken, Druckrunen, Mauern der Rundtore, Blickkegel. */
  below() {
    if (PAL.th != 'relic' || !G.rg) return;
    const ev = G.ev;
    if (ev && ev.k == 'quake') for (const h of ev.holes) drawSinkhole(h);
    for (const s of G.rg) drawSeal(s);
    for (const e of G.en) if (e.k == 'statue' && !e.dead) drawGaze(e);
  },

  /** Über allem: Säulen und Staub des Einsturzes, Stimmung des Fluchs. */
  above() {
    if (PAL.th != 'relic') return;
    const ev = G.ev;
    if (ev && ev.k == 'quake') drawQuake(ev);
    if (ev && ev.k == 'curse') drawCurse(ev);
  },

  /* --- Haken nur für den Balance-Bot (tools/balance.mjs) --- */

  /** Ziel des Bots: Druckrunen der Rundtore. Der Skarabäuswächter hat seine Ziele in js/scarab.js (miniGoal in
   * tools/balance.mjs), der Obsidiankoloss in js/obsid.js. */
  botGoal(p) {
    if (PAL.th != 'relic') return null;
    // Mauer kommt dem unteren Rand nahe: durch die offene Tür (oder den Notspalt) nach oben schlüpfen
    const low = (G.rg || []).find(q => q.mode != 'gone' && q.op > 0.2 && q.y > H - 300 && q.y < p.y + 20);
    if (low) return [W / 2, low.y - 70];
    const s = (G.rg || []).find(q => q.mode == 'shut' && q.y > -40 && q.y < H - 120);
    if (s) {
      const pl = s.plates.length > 1 ? s.plates[p.i % 2] : s.plates[0];
      if (s.plates.length > 1 || p.i == 0) return [pl.x, clamp(s.y + SEAL.dy, 80, H - 40)];
    }
    return null;
  },
  /** Gefahren für den Bot: Säulen, Strahlen, Fäuste, Kegel, Mauern. */
  botDanger(x, y) {
    return PAL.th == 'relic' ? relicDanger(x, y) : 0;
  }
});

/* Zweites Ereignis der Gruft (Start über startEvent2 in js/events.js) */
EV2.relic = { k: 'curse', name: 'Fluch der Wächter', col: RELIC_CURSE, sfx: 'gaze' };

/* ---------- Gegner ---------- */

/** Runendrohnen: kreisen zu mehreren um einen gemeinsamen Punkt, sinken ein, feuern reihum, stoßen dann herab. */
function updRuneDrone(e, dt, D) {
  e.t += dt;
  if (e.t < 6) e.cy += (e.ty - e.cy) * Math.min(1, dt * 1.4);
  else e.cy += 150 * dt;
  e.a += 1.4 * dt;
  e.x = e.cx + Math.cos(e.a) * 34;
  e.y = e.cy + Math.sin(e.a) * 26;
  if ((e.fireT -= dt) <= 0) {
    e.fireT = 2.6 / D + 0.4;
    waveAim(e, 0);
  }
  if (e.cy > H + 60) e.dead = 1;
}

/**
 * Obelisk: gleitet herab und über den nächsten Piloten, dann Runenlaser senkrecht nach unten ('warn' Linie,
 * 'fire' Strahl), Pause, nach OBELISK.shots Strahlen versinkt er.
 */
function updObelisk(e, dt) {
  e.pt += dt;
  const glide = () => {
    const p = target(e.x, e.y);
    e.x += clamp(p.x - e.x, -OBELISK.glide * dt, OBELISK.glide * dt);
    e.x = clamp(e.x, wallL(e.y) + 30, W - wallR(e.y) - 30);
  };
  if (e.st == 'move') {
    e.y += (e.ty - e.y) * Math.min(1, dt * 1.5);
    glide();
    if (Math.abs(e.y - e.ty) < 4 && e.pt > 1) (Object.assign(e, { st: 'warn', pt: 0 }), sfx('charge'));
  } else if (e.st == 'warn' && e.pt > OBELISK.warn) {
    Object.assign(e, { st: 'fire', pt: 0 });
    sfx('laser');
  } else if (e.st == 'fire') {
    for (const p of G.players) if (alive(p) && Math.abs(p.x - e.x) < OBELISK.half && p.y > e.y) hurt(p, OBELISK.dmg);
    if (e.pt > OBELISK.fire) Object.assign(e, { st: ++e.n >= OBELISK.shots ? 'leave' : 'rest', pt: 0 });
  } else if (e.st == 'rest') {
    glide();
    if (e.pt > OBELISK.rest) (Object.assign(e, { st: 'warn', pt: 0 }), sfx('charge'));
  } else if (e.st == 'leave') {
    e.y += 120 * dt;
    if (e.y > H + 40) e.dead = 1;
  }
}

/** Obelisk zeichnen: Vorwarnung als flackernde Punktlinie, Strahl als heller Runenstrahl bis zum Boden. */
function drawObelisk(e, x, y, fl) {
  const col = relicRune();
  if (e.st == 'warn') {
    const a = ((tt * 12) | 0) % 2 ? 0.8 : 0.35;
    for (let yy = y + 18; yy < LH; yy += 6) gxRect(snap(x) - 0.5, snap(yy), 1, 3, col, a * (1 - e.pt / OBELISK.warn / 2));
    gxGlow(x, y - 6, 10, col, 0.6 * (e.pt / OBELISK.warn));
  }
  if (e.st == 'fire') {
    const k = Math.min(1, e.pt * 8, (OBELISK.fire - e.pt) * 8);
    gxRect(x - 4, y + 14, 8, LH - y, col, 0.55 * k);
    gxRect(x - 1.5, y + 14, 3, LH - y, '#ffffff', 0.85 * k);
    gxGlowLine(x, y + 14, x, LH, 12, col, 0.6 * k);
  }
  spr(nestSpr('en_obelisk'), e.x, e.y, { sh: 6, fl }); // Grabnische mit Gebundenem (js/cryptart.js)
  cryptFx(e, x, y);
}

/** Wächtermaske: sinkt auf ihre Höhe, pendelt, öffnet im Takt die Augen und feuert dann ein Paar. */
function updMask(e, dt) {
  e.t += dt;
  const was = e.cyc % MASK.cyc;
  e.cyc += dt;
  const c = e.cyc % MASK.cyc;
  if (e.t > 13) e.y += 90 * dt;
  else e.y += (e.ty - e.y) * Math.min(1, dt * 1.3);
  e.x = clamp(e.x + Math.sin(e.t * 0.7) * 30 * dt, 80, W - 80);
  if (was < MASK.open && c >= MASK.open) sfx('lock');
  if (was < MASK.open + 0.3 && c >= MASK.open + 0.3) waveAim(e, 0.16, 2);
  if (e.y > H + 30) e.dead = 1;
}
/** Sind die Augen der Maske gerade offen (verwundbar)? */
const maskOpen = e => e.cyc % MASK.cyc >= MASK.open;

/** Grabkäfer: rollt gepanzert schräg herab (prallt an den Wänden ab), steht dann kurz offen und feuert einen Ring. */
function updTomb(e, dt) {
  e.pt += dt;
  if (e.st == 'roll') {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if ((e.x < wallL(e.y) + 16 && e.vx < 0) || (e.x > W - wallR(e.y) - 16 && e.vx > 0)) e.vx = -e.vx;
    if (e.pt > TOMB.roll && e.y > 40) {
      Object.assign(e, { st: 'stand', pt: 0 });
      waveRing(e, 5);
    }
  } else {
    e.y += G.sv * 0.5 * dt;
    if (e.pt > TOMB.stand) Object.assign(e, { st: 'roll', pt: 0 });
  }
  if (e.y > H + 30) e.dead = 1;
}

/* ---------- Wächterstatuen und Blickkegel ---------- */

/** Werte des Blickkegels einer Statue (im Fluch größer). */
const gazeOf = e => (e.curse ? { ...GAZE, ...GAZE_CURSE } : GAZE);
/** Auge der Statue (Ursprung des Kegels). */
const statueEye = e => [e.x + (e.side ? -6 : 6), e.y - 18];
/** Ist das Auge offen (Blick haftet lange genug an einem Piloten)? Nur dann ist die Statue verwundbar. */
const statueOpen = e => e.lock >= 0 && e.lockT > GAZE.eye;

/**
 * Statue: steht an der Wand und scrollt mit dem Boden (Fluch-Statuen stehen fest). Der Blickkegel schwenkt;
 * fängt er einen Piloten, folgt er ihm langsamer, als das Schiff fliegen kann. Haftet er, öffnet sich das Auge
 * und die Statue feuert Dreiersalven auf den Gefangenen.
 */
function updStatue(e, dt, D) {
  const C = gazeOf(e);
  e.t += dt;
  if (!e.curse) e.y += G.sv * dt;
  const inset = e.curse ? 52 : 24; // Fluch-Statuen sind größer und stehen weiter im Feld
  e.x = e.side ? W - wallR(Math.max(0, e.y)) - inset : wallL(Math.max(0, e.y)) + inset;
  e.x = clamp(e.x, 30, W - 30);
  const [ex, ey] = statueEye(e),
    base = e.side ? Math.PI - 0.35 : 0.35,
    spin = C.spin * (relicCursed() ? 1.4 : 1);
  // Wen sieht der Kegel? (nächster Pilot im Kegel)
  let seen = null,
    best = 1e9;
  for (const p of G.players) {
    if (!alive(p)) continue;
    const d = Math.hypot(p.x - ex, p.y - ey),
      da = Math.atan2(Math.sin(Math.atan2(p.y - ey, p.x - ex) - e.a), Math.cos(Math.atan2(p.y - ey, p.x - ex) - e.a));
    if (d < C.len && Math.abs(da) < C.half && d < best) {
      best = d;
      seen = p;
    }
  }
  if (seen && e.y > 0) {
    if (e.lock != seen.i) {
      if (e.lock < 0) sfx('gaze'); // Blick haftet: das steinerne Auge regt sich
      e.lockT = 0;
    }
    e.lock = seen.i;
    e.lockT += dt;
    // Blick folgt dem Gefangenen (langsamer als ein Schiff fliegt)
    const want = Math.atan2(seen.y - ey, seen.x - ex),
      diff = Math.atan2(Math.sin(want - e.a), Math.cos(want - e.a));
    e.a += clamp(diff, -C.follow * dt, C.follow * dt);
    e.sw = Math.asin(clamp(Math.atan2(Math.sin(e.a - base), Math.cos(e.a - base)) / C.sweep, -1, 1)); // Schwenk von hier fortsetzen
    if (statueOpen(e) && (e.fireT -= dt) <= 0) {
      e.fireT = GAZE.fire / Math.min(1.5, D);
      if (G.eb.length + 3 <= waveShotCap() + (e.curse ? 6 : 0)) {
        const a = Math.atan2(seen.y - ey, seen.x - ex);
        for (let j = -1; j <= 1; j++) eShot(ex, ey, a + j * 0.12, waveShotSpeed() * 1.1);
      }
    }
  } else {
    e.lock = -1;
    e.lockT = 0;
    e.fireT = 0.3;
    // Freier Schwenk: Phase sw läuft weiter, der Blick pendelt um die Grundrichtung
    e.sw = (e.sw || 0) + spin * dt * 0.6;
    e.a = base + Math.sin(e.sw) * C.sweep;
  }
  if (!e.curse && e.y > H + 50) e.dead = 1;
}

/**
 * Treffer auf eine Statue: geschlossenes Auge prallt ab. Offen zählt zu zweit der Treffer des Partners mehr
 * (Blickfang), der des Gefangenen weniger; allein voll. Merkt sich, dass der Partner getroffen hat (e.gz).
 */
function statueHit(e, bl) {
  if (!statueOpen(e)) {
    clink(bl);
    return true;
  }
  const by = coopShooter(bl);
  if (flyDuo() && by >= 0) {
    e.dmgK = by == e.lock ? GAZE_SELF : GAZE_MATE;
    if (by != e.lock) e.gz = 1;
  } else e.dmgK = 1;
  return false;
}

/** Statue zeichnen (Sprite und Auge; den Kegel zeichnet drawGaze darunter). */
function drawStatue(e, x, y, fl) {
  const open = statueOpen(e),
    col = e.curse || relicCursed() ? RELIC_CURSE : RELIC_GLOW,
    [ex, ey] = statueEye(e),
    big = e.curse ? 1.4 : 1;
  if (e.curse) gxGlow(x, y, 30, RELIC_CURSE, 0.25 + 0.1 * Math.sin(tt * 5));
  gxGroup({ x, y, px: x, py: y, scale: big, rot: 0 });
  spr(nestSpr('en_statue'), e.x, e.y, { sh: 6, fl, flip: !!e.side }); // als Gebundener (js/cryptart.js)
  gxEndGroup();
  cryptFx(e, x, y);
  // Auge: zu = schwacher Schimmer, haftet = glüht auf, offen = hell mit weißem Kern
  const X = lx(ex),
    Y = lx(e.y + (e.curse ? -25 : -18)),
    k = e.lock >= 0 ? clamp(e.lockT / GAZE.eye, 0, 1) : 0;
  gxRect(snap(X) - 2, snap(Y) - 0.5, 4, 1.5, col, 0.35 + k * 0.65);
  if (open) gxRect(snap(X) - 0.5, snap(Y) - 0.5, 1.5, 1.5, '#ffffff', 0.9);
  gxGlow(X, Y, 6 + k * 8, col, 0.2 + k * 0.5);
}

/** Blickkegel zeichnen: Fächer in Runenfarbe (gefangen: rot und dichter), am Rand feine Punkte. */
function drawGaze(e) {
  if (e.y < -20) return;
  const C = gazeOf(e),
    [ex, ey] = statueEye(e),
    held = e.lock >= 0,
    col = held || e.curse || relicCursed() ? RELIC_CURSE : RELIC_GLOW,
    X = lx(ex),
    Y = lx(ey),
    len = lx(C.len),
    wid = Math.tan(C.half) * len * 2;
  gxGroup({ x: X, y: Y, rot: e.a });
  gxImg(RELIC_CONE, 0, -wid / 2, { w: len, h: wid, tint: col, a: held ? 0.3 : 0.14 });
  gxEndGroup();
  // Ränder des Kegels als Punktlinien (auch bei "Klassisch" gut zu sehen)
  for (const s of [-1, 1]) {
    const a = e.a + s * C.half;
    for (let d = 8; d < len; d += 7)
      gxRect(snap(X + Math.cos(a) * d), snap(Y + Math.sin(a) * d), 1, 1, col, (held ? 0.55 : 0.3) * (1 - d / len));
  }
}

/* ---------- Rundtore und Druckrunen ---------- */

/** Legt ein Rundtor über dem Bild an: zu zweit zwei Druckrunen links und rechts, allein eine Zeitrune in der Mitte. */
function sealAdd() {
  const duo = twoActive(),
    plates = duo ? [W * 0.27, W * 0.73].map(x => ({ x, ch: 0, glow: 0, hold: -1 })) : [{ x: W / 2, ch: 0, glow: 0, hold: -1 }];
  G.rg.push({ y: -70, op: 0, mode: 'shut', plates, sync: 0, slit: 0, sd: (Math.random() * 1000) | 0 });
  sfx('rune');
}

/** Halbe Breite der Öffnung des Tors s in Logik-Pixeln. */
const sealHole = s => sealCfg().hole * s.op;

/**
 * Pro Bild: Mauer scrollt mit, Runen laden sich unter den Schiffen auf, Tür öffnet sich oder die Mauer
 * zerspringt (Doppelrune), Notspalt kurz vor dem Rand, Schüsse an der Mauer abfangen.
 */
function updSeal(s, dt) {
  s.y += G.sv * dt;
  if (s.y - SEAL.doorH > H + 20) s.dead = 1;
  if (s.mode == 'gone') return;
  const solo = s.plates.length == 1,
    C = sealCfg();
  // Wer steht auf welcher Rune? (Runen liegen SEAL.dy unter der Mauer)
  for (const pl of s.plates) {
    const q = G.players.find(p => alive(p) && Math.hypot(p.x - pl.x, p.y - (s.y + SEAL.dy)) < SEAL.r);
    pl.hold = q ? q.i : -1;
  }
  if (s.mode == 'shut') {
    if (solo) {
      const pl = s.plates[0];
      pl.ch = clamp(pl.ch + (pl.hold >= 0 ? dt / C.solo : C.keep ? 0 : -dt * 0.4), 0, 1);
      if (pl.ch >= 1) sealOpen(s);
    } else {
      const [a, b] = s.plates;
      // Doppelrune: beide gleichzeitig von zwei Piloten gehalten
      if (a.hold >= 0 && b.hold >= 0 && a.hold != b.hold) s.sync += dt;
      else s.sync = Math.max(0, s.sync - dt * 2);
      if (s.sync >= SEAL.sync) return sealBurst(s);
      // Alter Weg: jede Rune einzeln aufladen, sie glimmt danach eine Weile; glimmen beide, öffnet die Tür
      for (const pl of s.plates) {
        if (pl.hold >= 0) {
          pl.ch = Math.min(1, pl.ch + dt / SEAL.charge);
          if (pl.ch >= 1) {
            if (pl.glow <= 0) sfx('rune');
            pl.glow = SEAL.glow;
          }
        } else {
          pl.glow = Math.max(0, pl.glow - dt);
          if (pl.glow <= 0) pl.ch = Math.max(0, pl.ch - dt * 0.5);
        }
      }
      if (a.glow > 0 && b.glow > 0) sealOpen(s);
    }
    // Notspalt: Kurz vor dem unteren Rand gibt die Tür einen schmalen Spalt frei
    if (s.mode == 'shut' && s.y > C.slitY && !s.slit) {
      s.slit = 1;
      sfx('creak');
    }
  }
  const want = s.mode == 'open' ? 1 : s.slit ? C.slit : 0;
  s.op += clamp(want - s.op, -dt * 1.6, dt * 1.6);
  // Mauer und Tür schlucken Schüsse (beider Seiten)
  for (const list of [G.pb, G.eb])
    for (const b of list)
      if (!b.dead && sealBlocks(s, b.x, b.y, 2)) {
        b.dead = 1;
        if (list == G.pb) clink(b);
      }
}

/** Tür öffnet sich (alter Weg oder Zeitrune). */
function sealOpen(s) {
  s.mode = 'open';
  sfx('rune');
  pfxNet('burst', W / 2, s.y, 0.8, RELIC_GLOW);
}

/** Doppelrune: Die ganze Mauer zerspringt, Münzen fallen, das Koop-Manöver zählt. */
function sealBurst(s) {
  s.mode = 'gone';
  const l = wallL(s.y),
    r = W - wallR(s.y),
    n = Math.max(3, Math.round((r - l) / 110));
  for (let i = 0; i < n; i++) explode(l + ((i + 0.5) / n) * (r - l), s.y, 14, RELIC_GLOW, 0);
  for (let i = 0; i < 3; i++) flyCoin(R(l + 60, r - 60), s.y);
  sfx('boomBig');
  sfx('glow');
  addShake(3);
  flyFeat('rune');
}

/**
 * Liegt Punkt (x, y) mit Radius r in Mauer oder Tür des Tors s? Die Tür (rund, höher als die Mauer) belegt die
 * Mitte, ihre Hälften weichen beim Öffnen zur Seite; die Öffnung dazwischen ist frei.
 */
function sealBlocks(s, x, y, r) {
  if (s.mode == 'gone') return false;
  const dx = Math.abs(x - W / 2),
    dy = Math.abs(y - s.y),
    hole = sealHole(s);
  if (dx < hole - r) return false;
  if (dx < SEAL.door + hole) return dy < SEAL.doorH * 0.85 + r; // Türhälften (rund, etwas flacher gerechnet)
  if (x < wallL(s.y) - 6 || x > W - wallR(s.y) + 6) return false;
  return dy < SEAL.h / 2 + r;
}

/**
 * Schiebt Pilot p aus Mauer und Tür (immer senkrecht, wie die Schranken). Hält ihn der untere Rand fest,
 * ist er eingeklemmt: Das kostet sofort ein Leben (Phil, wie unter einer Schranke).
 */
function sealPush(s, p) {
  if (!sealBlocks(s, p.x, p.y, 10)) return;
  const inDoor = Math.abs(p.x - W / 2) < SEAL.door + sealHole(s),
    half = (inDoor ? SEAL.doorH * 0.85 : SEAL.h / 2) + 10;
  p.y = p.y < s.y ? s.y - half : s.y + half;
  p.y = clamp(p.y, 64, H - 24);
  if (sealBlocks(s, p.x, p.y, 8)) hurt(p, 999);
}

/** Rundtor zeichnen: Runen im Boden mit Leitspuren zur Tür, die Mauer aus Platten, die runde Steintür. */
function drawSeal(s) {
  const y = lx(s.y),
    col = relicRune(),
    hole = sealHole(s);
  // Druckrunen und Leitspuren (Punktlinie von der Rune zur Tür, füllt sich mit der Ladung)
  for (const pl of s.plates) {
    const px = lx(pl.x),
      py = lx(s.y + SEAL.dy),
      held = pl.hold >= 0,
      k = s.mode == 'shut' ? Math.max(pl.ch, pl.glow > 0 ? 1 : 0) : 1;
    if (s.mode != 'gone') {
      const n = 14;
      for (let j = 0; j < n; j++) {
        const f = j / n,
          lit = f < k;
        gxRect(snap(px + (lx(W / 2) - px) * f), snap(py + (y - py) * f), 1, 1, lit ? col : '#0d5a4c', lit ? 0.8 : 0.35);
      }
    }
    const S = s.plates.length == 1 ? SP.runeTime : SP.runePlate;
    gxImg(S.img, px - S.w / 2, py - S.h / 2);
    if (held || k > 0) gxGlow(px, py, 12 + k * 6, col, 0.25 + k * 0.45);
    if (held) gxRing(px, py, lx(SEAL.r), lx(SEAL.r), col, 0.5 + 0.3 * Math.sin(tt * 10));
    // Zeitrune: Ladekreis um die Platte
    if (s.plates.length == 1 && s.mode == 'shut')
      for (let j = 0; j < 24 * pl.ch; j++) {
        const a = -Math.PI / 2 + (j / 24) * TAU;
        gxRect(snap(px + Math.cos(a) * 15), snap(py + Math.sin(a) * 15), 1, 1, '#ffffff', 0.8);
      }
    if (pl.glow > 0 && s.mode == 'shut') gxRect(px - 8, py + 14, 16 * (pl.glow / SEAL.glow), 1, col, 0.8); // Nachglimmen als Balken
  }
  if (s.mode == 'gone') return;
  // Mauer: Platten von Wand zu Wand, die Tür in der Mitte ausgespart
  const S = SP.gaterelic,
    x0 = lx(wallL(s.y) - 6),
    x1 = lx(W - wallR(s.y) + 6),
    dl = lx(W / 2 - SEAL.door - hole),
    dr = lx(W / 2 + SEAL.door + hole);
  gxRect(x0 + 3, y - S.h / 2 + 4, x1 - x0, S.h, '#000000', 0.35);
  for (let tx = x0; tx < x1; tx += S.w) {
    if (tx + S.w > dl && tx < dr) continue;
    gxImg(S.img, tx, y - S.h / 2, { w: Math.min(S.w, x1 - tx), h: S.h });
  }
  // Mauer bis an die Tür auffüllen (Reststücke neben der Aussparung)
  const lastL = x0 + Math.floor((dl - x0) / S.w) * S.w;
  if (dl > lastL) gxImg(S.img, lastL, y - S.h / 2, { w: dl - lastL, h: S.h });
  const firstR = x0 + Math.ceil((dr - x0) / S.w) * S.w;
  if (firstR > dr) gxImg(S.img, dr, y - S.h / 2, { w: firstR - dr, h: S.h });
  // Steintür: zwei Hälften, beim Öffnen gleiten sie in die Mauer
  const L = SP.sealL,
    Rr = SP.sealR,
    off = lx(hole);
  gxImg(L.img, lx(W / 2) - off - L.w, y - L.h / 2);
  gxImg(Rr.img, lx(W / 2) + off, y - Rr.h / 2);
  if (s.mode == 'shut') gxGlow(lx(W / 2), y, 20, col, 0.15 + 0.1 * Math.sin(tt * 3));
  if (s.op > 0.05) gxGlowLine(lx(W / 2) - off, y, lx(W / 2) + off, y, 10, col, 0.25 * s.op);
}

/* ---------- Ereignisse ---------- */

/**
 * Einsturz: Alle QUAKE.cycle Sekunden kippt eine Säule in eine Bahn (abwechselnd über einem Piloten und
 * zufällig). Erst rieselt Staub und die Bahn glimmt (Vorwarnung), dann rast die Säule hinab. Dazu brechen
 * Senken in den Boden, die bremsen und leicht zur Mitte ziehen.
 */
function updQuake(ev, dt) {
  ev.next -= dt;
  if (ev.next <= 0 && ev.t < ev.dur - 2) {
    ev.next = QUAKE.cycle;
    ev.n++;
    const p = ev.n % 2 ? target(W / 2, H) : null,
      x = p && p.i !== undefined ? p.x : R(wallL(H / 2) + 60, W - wallR(H / 2) - 60);
    ev.pl.push({ x: clamp(x, 60, W - 60), y: -QUAKE.len, t: 0, hit: 0 });
  }
  for (const c of ev.pl) {
    c.t += dt;
    if (c.t < QUAKE.warn) continue;
    if (!c.snd) {
      c.snd = 1;
      sfx('crumble');
    }
    c.y += QUAKE.v * dt;
    for (const p of G.players)
      if (alive(p) && !(c.hit & (1 << p.i)) && Math.abs(p.x - c.x) < QUAKE.w / 2 + 8 && p.y > c.y && p.y < c.y + QUAKE.len) {
        c.hit |= 1 << p.i;
        hurt(p, QUAKE.dmg);
      }
    if (c.y > H + 10 && !c.done) {
      c.done = 1;
      pfxNet('burst', c.x, H - 20, 0.7, '#9aa8ae');
    }
  }
  ev.pl = ev.pl.filter(c => c.y < H + 40);
  // Senken: brechen über dem Bild ein und scrollen mit dem Boden
  if ((ev.holeT -= dt) <= 0 && ev.t < ev.dur - 3) {
    ev.holeT = QUAKE.holeT;
    ev.holes.push({ x: R(wallL(0) + 120, W - wallR(0) - 120), y: -60, r: QUAKE.holeR });
  }
  for (const h of ev.holes) h.y += G.sv * dt;
  ev.holes = ev.holes.filter(h => h.y < H + 90);
}

/** Senke zeichnen: dunkler Trichter, gesplitterter Rand, eine glimmende Rune ganz unten. */
function drawSinkhole(h) {
  const x = lx(h.x),
    y = lx(h.y),
    r = lx(h.r);
  gxRadial(
    x,
    y,
    r,
    [
      [0, 'rgba(0,0,0,0.95)'],
      [0.6, 'rgba(3,6,8,0.7)'],
      [1, 'rgba(3,6,8,0)']
    ],
    1
  );
  for (let j = 0; j < 10; j++) {
    const a = (j / 10) * TAU + h.x;
    gxLine(
      x + Math.cos(a) * r * 0.55,
      y + Math.sin(a) * r * 0.55,
      x + Math.cos(a + 0.2) * r * 0.85,
      y + Math.sin(a + 0.2) * r * 0.85,
      1,
      '#33505a',
      0.6
    );
  }
  gxGlow(x, y, 8, relicRune(), 0.3);
}

/** Säulen und Stimmung des Einsturzes: rieselnder Staub, glimmende Bahn, die Säule selbst. */
function drawQuake(ev) {
  const fade = evFade(ev);
  gxRect(0, 0, LW, LH, '#000000', 0.12 * fade);
  // Staub rieselt von oben (fest nach Zeit, gleich bei Gastgeber und Gast)
  for (let i = 0; i < 40; i++) {
    const x = (hash(i, 41) * LW + Math.sin(tt + i) * 3) % LW,
      y = (hash(i, 42) * LH + tt * (30 + hash(i, 43) * 40)) % LH;
    gxRect(snap(x), snap(y), 1, 1, '#9aa8ae', 0.4 * fade);
  }
  for (const c of ev.pl) {
    const x = lx(c.x),
      w = lx(QUAKE.w);
    if (c.t < QUAKE.warn) {
      // Vorwarnung: Bahn glimmt, Staub fällt dichter, Ränder blinken
      const a = ((tt * 10) | 0) % 2 ? 0.5 : 0.25;
      gxRect(x - w / 2, 0, w, LH, '#c8d8dc', 0.06 + 0.06 * (c.t / QUAKE.warn));
      gxRect(x - w / 2, 0, 1, LH, '#c8d8dc', a);
      gxRect(x + w / 2 - 1, 0, 1, LH, '#c8d8dc', a);
      for (let j = 0; j < 6; j++)
        gxRect(snap(x + (hash(j, c.x | 0) - 0.5) * w), snap(((tt * 90 + j * 40) % 120) * (c.t / QUAKE.warn)), 1, 2, '#c8d8dc', 0.7);
      continue;
    }
    // Säule: Obsidianschaft mit Runenring, gekippt in Fallrichtung
    const y0 = lx(c.y),
      len = lx(QUAKE.len),
      S = SP.gaterelic;
    gxRect(x - w / 2 + 3, y0 + 4, w, len, '#000000', 0.35);
    for (let yy = 0; yy < len; yy += S.h) gxImg(S.img, x - w / 2, y0 + yy, { w, h: Math.min(S.h, len - yy) });
    gxRect(x - w / 2, y0 + len * 0.3, w, 2, relicRune(), 0.8);
    gxGlowLine(x, y0, x, y0 + len, 8, '#c8d8dc', 0.2);
  }
}

/**
 * Fluch der Wächter: Beim Start erwachen zwei große Statuen an den Wänden (links höher, rechts tiefer).
 * Ihre Kegel reichen übers ganze Feld; alle Statuen schwenken schneller. Am Ende zerfallen die Fluch-Statuen.
 */
function updCurse(ev) {
  if (ev.sp) return;
  ev.sp = 1;
  for (const [side, y] of [
    [0, H * 0.3],
    [1, H * 0.55]
  ]) {
    const e = mkE('statue', { side, x: side ? W - 40 : 40, y, t: R(0, 6), a: side ? Math.PI : 0, lock: -1, lockT: 0, fireT: 0, curse: 1 });
    e.hp = e.max = GAZE_CURSE.hp * bal().hp * (twoActive() ? 1.4 : 1);
    G.en.push(e);
    pfxNet('burst', e.x, e.y, 1, RELIC_CURSE);
  }
}
/** Fluch vorbei: Die Fluch-Statuen zerfallen (ohne Belohnung). */
function endCurse() {
  for (const e of G.en)
    if (e.k == 'statue' && e.curse && !e.dead) {
      e.dead = 1;
      explode(e.x, e.y, 16, RELIC_CURSE, 0);
    }
}
/** Stimmung des Fluchs: Bild dunkler, roter Rand, der pulsiert wie ein Herzschlag. */
function drawCurse(ev) {
  const k = evFade(ev),
    beat = Math.pow(Math.max(0, Math.sin(tt * 3)), 6);
  gxRect(0, 0, LW, LH, '#000000', 0.2 * k);
  gxGradRect(
    'h',
    0,
    0,
    40,
    LH,
    [
      [0, 'rgba(255,74,106,0.35)'],
      [1, 'rgba(255,74,106,0)']
    ],
    k * (0.5 + beat * 0.5)
  );
  gxGradRect(
    'h',
    LW - 40,
    0,
    40,
    LH,
    [
      [0, 'rgba(255,74,106,0)'],
      [1, 'rgba(255,74,106,0.35)']
    ],
    k * (0.5 + beat * 0.5)
  );
}

/* ---------- Bonus-Etappe Grabschacht ---------- */

/**
 * Freier Fall durch einen senkrechten Schacht, der sich langsam um die Flugachse dreht (ab v0.6.28 neu).
 * Runenmünzen kommen als Ketten aus der Tiefe: sechs Münzen nacheinander auf einer leicht gebogenen Linie.
 * Jede Münze zeigt von Anfang an ihre Landemarke am Boden, dazu Fallfaden und Kettenlinie (Signal-System,
 * js/bonus.js); die nächste Kette beginnt nahe dem Ende der letzten, so liest man eine Flugbahn.
 * Wer eine ganze Kette ohne Lücke fängt, bekommt einen Zuschlag. Zu zweit sind die Münzen einer Kette
 * abwechselnd in den Pilotenfarben: Fängt jeder seine Farbe, zählt sie mehr. Stachelsterne fallen mit rotem
 * Zackenschatten, nie auf eine Münze, die gleichzeitig ankommt. Ohne Waffen, 45 s (der freie Fall trägt nicht
 * länger, die Ketten verdichten das Spiel).
 */
const SHAFT = {
  dur: 45, // Dauer der Etappe (s)
  fly: 1.9, // Flugzeit einer Münze aus der Tiefe (s, gegen Ende 0,4 s weniger)
  n: 6, // Münzen je Kette
  step: 0.26, // Abstand zweier Münzen einer Kette (s)
  len: [185, 275], // Länge einer Kette auf der Ebene (logische Pixel)
  bend: 50, // höchste Biegung einer Kette quer zur Linie
  hop: 220, // höchster Abstand vom Ende der letzten Kette zum Anfang der nächsten
  gap: [2.45, 1.8], // Abstand der Ketten am Anfang und am Ende (s)
  spikeT: [1.4, 0.9], // Abstand der Stachelsterne am Anfang und am Ende (s)
  clear: 80, // so weit bleiben Stachelsterne von Münzen weg, die ungefähr gleichzeitig ankommen
  coin: 4, // Credits je Münze
  own: 2, // Zuschlag zu zweit, wenn ein Pilot eine Münze seiner Farbe fängt
  full: 10, // Zuschlag für eine ganze Kette ohne Lücke
  catchR: 32, // Fangradius auf der Ebene
  spin: 0.35, // größte Drehung des Schachts (Bogenmaß)
  dive: 3 // in den letzten Sekunden stürzt die Kamera tiefer (Zoom)
};

/** Drehung des Schachts zur Etappenzeit t (Bogenmaß): langsames Hin- und Herrollen. */
const shaftSpin = t => Math.sin(t * 0.45) * SHAFT.spin;

/** Wert zwischen Anfang a[0] und Ende a[1] der Etappe nach Fortschritt prog. */
const shaftLerp = (a, prog) => a[0] + (a[1] - a[0]) * prog;

/**
 * Neue Kette: beginnt höchstens SHAFT.hop vom Ende der letzten (bo.lx, bo.ly), läuft in eine zufällige Richtung
 * und biegt sich leicht. Die Münzen starten gestaffelt hinter dem Fluchtpunkt (z > BONUS_Z) und erscheinen
 * so im Abstand SHAFT.step nacheinander.
 */
function shaftChain(bo, v) {
  const fit = (x, y) => [clamp(x, 110, W - 110), clamp(y, 190, H - 60)];
  const a0 = R(0, TAU),
    hop = R(60, SHAFT.hop),
    [sx, sy] = fit(bo.lx + Math.cos(a0) * hop, bo.ly + Math.sin(a0) * hop * 0.6);
  // Richtung der Kette: eher waagerecht (auf dem gekippten Boden lägen senkrechte Ketten zu dicht, die Marken
  // überlappten) und zur Feldmitte hin, damit sie nicht am Rand klebt
  const len = R(SHAFT.len[0], SHAFT.len[1]),
    side = sx < W / 2 ? 0 : Math.PI, // nach rechts, wenn die Kette links beginnt, sonst nach links
    a = side + R(-0.7, 0.7),
    [ex, ey] = fit(sx + Math.cos(a) * len, sy + Math.sin(a) * len),
    bend = R(-1, 1) * SHAFT.bend,
    dl = Math.hypot(ex - sx, ey - sy) || 1,
    nx = -(ey - sy) / dl, // Querrichtung für die Biegung
    ny = (ex - sx) / dl;
  const id = ++bo.cid;
  bo.chains[id] = { got: 0, miss: 0 };
  for (let j = 0; j < SHAFT.n; j++) {
    const t = j / (SHAFT.n - 1),
      b = Math.sin(t * Math.PI) * bend;
    bo.it.push({
      k: 'coin',
      x: sx + (ex - sx) * t + nx * b,
      y: sy + (ey - sy) * t + ny * b,
      z: BONUS_Z + j * SHAFT.step * v, // gestaffelt: erscheint erst, wenn z unter BONUS_Z sinkt
      v,
      ch: id,
      who: G.n > 1 ? j % 2 : -1 // zu zweit abwechselnd die Pilotenfarben
    });
    bo.max += SHAFT.coin + (G.n > 1 ? SHAFT.own : 0);
  }
  bo.max += SHAFT.full;
  bo.lx = ex;
  bo.ly = ey;
  bonusCue(true);
}

/**
 * Neuer Stachelstern: oft in die Nähe eines Piloten, aber nie auf eine Münze, die ungefähr gleichzeitig ankommt
 * (sonst müsste man zwischen Münze und Treffer wählen). Findet sich in sechs Versuchen kein Platz, fällt er aus.
 */
function shaftSpike(bo, v) {
  const live = G.players.filter(alive),
    tLand = BONUS_Z / v;
  for (let k = 0; k < 6; k++) {
    const aim = live.length && Math.random() < 0.4 ? pick(live) : null,
      x = aim ? clamp(aim.x + R(-50, 50), 60, W - 60) : R(80, W - 80),
      y = aim ? clamp(aim.y + R(-50, 50), 140, H - 40) : R(160, H - 40),
      blocked = bo.it.some(o => o.k == 'coin' && Math.abs(o.z / o.v - tLand) < 0.8 && Math.hypot(o.x - x, o.y - y) < SHAFT.clear);
    if (blocked) continue;
    bo.it.push({ k: 'spike', x, y, z: BONUS_Z, v, size: R(34, 46) });
    bonusCue(false);
    return;
  }
}

BONUS_GAMES.shaft = {
  name: 'Grabschacht',
  fire: false,
  dur: SHAFT.dur,
  // Medaillen (v0.6.28): Messbot (tools/balance.mjs bonus shaft) Ø 71 % solo (Silber), 85 % zu zweit (Silber bis Gold)
  medal: [0.35, 0.6, 0.85],
  tilt: 0.2,
  /** Mode-7-Kamera: der Schacht rollt langsam, in den letzten Sekunden stürzt sie in die Tiefe. */
  cam(bo) {
    const dive = clamp((bo.t - (bo.dur - SHAFT.dive)) / SHAFT.dive, 0, 1);
    return { rot: shaftSpin(bo.t), zoom: 1 + dive * dive * 0.6 };
  },
  /** Vorführbild: ein Geist fliegt eine Kette ab und lässt einen Stachelstern links liegen (zu zweit im Wechsel). */
  demo(two) {
    const y0 = H - 110,
      m = [0, 1, 2, 3].map(j => [W / 2 - 60 + j * 70, H - 210 - j * 20]), // vier Landemarken einer Kette
      spike = { x: W / 2 - 170, y: H - 200, r: 24, at: 0.55, k: 'shadow' };
    if (!two)
      return {
        paths: [[[W / 2, y0], ...m]],
        good: m.map(([x, y], j) => ({ x, y, r: SHAFT.catchR, at: 0.4 + j * 0.2, k: 'mark' })),
        bad: [spike]
      };
    return {
      paths: [
        [[W / 2 - 60, y0], m[0], m[2]],
        [[W / 2 + 60, y0], m[1], m[3]]
      ],
      good: m.map(([x, y], j) => ({ x, y, r: SHAFT.catchR, at: j < 2 ? 0.55 : 1, k: 'mark', who: j % 2 })),
      bad: [spike]
    };
  },
  start(bo) {
    bo.chainT = 0.3; // erste Kette gleich nach dem Vorführbild
    bo.cid = 0;
    bo.chains = {}; // Stand je Kette: gefangen, verpasst
    bo.lx = W / 2; // Ende der letzten Kette (die erste beginnt nahe der Startposition)
    bo.ly = H - 160;
    bo.spawn = 1.5;
  },
  update(bo, dt) {
    const prog = bonusProgress(bo),
      v = BONUS_Z / (SHAFT.fly - prog * 0.4);
    if (bonusSpawning(bo)) {
      if ((bo.chainT -= dt) <= 0) {
        bo.chainT = shaftLerp(SHAFT.gap, prog);
        shaftChain(bo, v);
      }
      if ((bo.spawn -= dt) <= 0) {
        bo.spawn = shaftLerp(SHAFT.spikeT, prog);
        shaftSpike(bo, v);
      }
    }
    for (const o of bo.it) {
      o.z -= o.v * dt;
      if (o.z > 4) continue;
      o.dead = 1;
      if (o.k == 'spike') {
        explode(o.x, o.y, 8, RELIC_CURSE);
        for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.55) bonusHit(p);
        continue;
      }
      // Münze erreicht die Ebene: wer in der Landemarke steht, fängt sie (bei zwei Schiffen der Nächste)
      const c = bo.chains[o.ch],
        live = G.players.filter(q => alive(q) && !(q.stun > 0) && Math.hypot(q.x - o.x, q.y - o.y) < SHAFT.catchR),
        p = live.sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y))[0];
      if (!p) {
        c.miss++;
        continue;
      }
      c.got++;
      const own = o.who >= 0 && o.who == p.i;
      bonusGain(SHAFT.coin + (own ? SHAFT.own : 0), o.x, o.y - 16, own ? bonusPilotCol(p.i) : BONUS_GOLD);
      sfx('coin');
      // Ganze Kette ohne Lücke: Zuschlag mit eigenem Klang
      if (c.got == SHAFT.n) {
        bonusGain(SHAFT.full, o.x, o.y - 36, '#ffffff');
        sfx('glow');
        pfxNet('burst', o.x, o.y, 0.6, BONUS_GOLD);
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    if (!front) {
      drawShaftWalls(bo);
      // Signal-System (js/bonus.js): Kettenlinien je Kette, dann Fallfäden, Landemarken und Schatten
      const coins = bo.it.filter(o => o.k == 'coin');
      for (const id of new Set(coins.map(o => o.ch))) bonusChainLine(coins.filter(o => o.ch == id));
      for (const o of bo.it) {
        if (o.z >= BONUS_Z) continue; // noch nicht erschienen (gestaffelte Kette)
        const near = 1 - o.z / BONUS_Z;
        if (o.k == 'spike') bonusShadow(o.x, o.y, o.size * 0.55, near, RELIC_CURSE);
        else {
          const col = o.who >= 0 ? bonusPilotCol(o.who) : BONUS_GOLD;
          bonusThread(o.x, o.y, o.z, col);
          bonusMark(o.x, o.y, SHAFT.catchR, near, col);
        }
      }
    }
    // Münzen und Stachelsterne selbst: fern hinter, nah vor den Schiffen
    for (const o of bo.it) {
      if (o.z >= BONUS_Z || front != o.z < 25) continue;
      const S = o.k == 'coin' ? SP.runeCoin : SP.shaftSpike,
        q = bonusImg(S.img, o.x, o.y, o.z, o.k == 'coin' ? 26 : o.size);
      if (o.k == 'coin') gxGlow(lx(q.x), lx(q.y), 8 * q.s + 2, o.who >= 0 ? bonusPilotCol(o.who) : BONUS_GOLD, 0.45);
    }
  }
};

/**
 * Schachtwände: Rahmen laufen aus der Tiefe auf die Ebene zu und drehen sich mit dem Schacht (shaftSpin),
 * dazu die Kanten zum Fluchtpunkt.
 */
function drawShaftWalls(bo) {
  const n = 7,
    hw = W * 0.62,
    hh = H * 0.62,
    spd = 2.2, // Ringe je Sekunde
    rot = m7ReducedMotion() ? 0 : shaftSpin(bo.t),
    cs = Math.cos(rot),
    sn = Math.sin(rot);
  for (let j = 0; j < n; j++) {
    const z = BONUS_Z * (1 - (((bo.t * spd) / n + j / n) % 1)),
      mid = bonusProj(W / 2, H / 2, z),
      a = bonusProj(W / 2 - hw, H / 2 - hh, z),
      c = bonusProj(W / 2 + hw, H / 2 + hh, z),
      cx = lx(mid.x),
      cy = lx(mid.y),
      rx = (lx(c.x) - lx(a.x)) / 2,
      ry = (lx(c.y) - lx(a.y)) / 2,
      k = 1 - z / BONUS_Z,
      col = j % 2 ? '#33505a' : RELIC_GLOW;
    // Ecken um die Mitte des Rahmens gedreht
    const P = [
      [-rx, -ry],
      [rx, -ry],
      [rx, ry],
      [-rx, ry]
    ].map(([x, y]) => [cx + x * cs - y * sn, cy + x * sn + y * cs]);
    for (let e = 0; e < 4; e++) {
      const [x0, y0] = P[e],
        [x1, y1] = P[(e + 1) % 4];
      gxLine(x0, y0, x1, y1, 1 + k * 2, col, 0.15 + k * 0.5);
    }
  }
  // Kanten des Schachts zum Fluchtpunkt (mitgedreht)
  const vp = bonusProj(W / 2, H / 2, BONUS_Z);
  for (const [ux, uy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ]) {
    const x = ux * W,
      y = uy * H;
    gxLine(lx(vp.x), lx(vp.y), lx(W / 2 + x * cs - y * sn), lx(H / 2 + x * sn + y * cs), 1, '#33505a', 0.35);
  }
}

/* ---------- Gefahren für den Balance-Bot ---------- */

/** Wie gefährlich ist Punkt (x, y) in der Gruft? (Säulen, Senken, Obelisk-Strahlen, Kegel, Strahl, Fäuste, Mauern) */
function relicDanger(x, y) {
  let d = 0;
  // Abgestuft: Je näher an der Mitte einer Gefahr, desto schlimmer (sonst findet der Bot nicht heraus)
  const near = (dist, r) => (dist < r ? 4e5 * (1.2 - dist / r) : 0);
  const ev = G.ev;
  if (ev && ev.k == 'quake') {
    for (const c of ev.pl) if (y > c.y - 60) d += near(Math.abs(x - c.x), QUAKE.w / 2 + 30);
    for (const h of ev.holes) if (Math.hypot(x - h.x, y - h.y) < h.r) d += 2e4;
  }
  for (const e of G.en) {
    if (e.dead) continue;
    if (e.k == 'obelisk' && (e.st == 'warn' || e.st == 'fire') && y > e.y) d += near(Math.abs(x - e.x), OBELISK.half + 30);
    if (e.k == 'statue' && e.y > 0) {
      const C = gazeOf(e),
        [ex, ey] = statueEye(e),
        da = Math.atan2(Math.sin(Math.atan2(y - ey, x - ex) - e.a), Math.cos(Math.atan2(y - ey, x - ex) - e.a));
      if (Math.hypot(x - ex, y - ey) < C.len && Math.abs(da) < C.half + 0.1) d += 3e4;
    }
  }
  for (const s of G.rg || []) if (sealBlocks(s, x, y, 30)) d += 3e5;
  return d;
}

/* ---------- Eintragen in die gemeinsamen Tabellen ---------- */

/**
 * Wellenskript (Sektor 11 · Vorläufergruft, LV 10): Runendrohnen, Obelisken, Masken, Grabkäfer und Statuen,
 * dazu Obsidianbrocken (rocks), Grabkapseln (crates), Schranken (laser). Rundtore nach SEAL.times. Fluch der
 * Wächter bei Sekunde 40, Mini-Boss Skarabäuswächter, danach Einsturz.
 */
WAVES[10] = [
  '2 rdrone m',
  '5 darts twin',
  '8 statue l',
  '11 mask m',
  '14 tomb',
  '17 rdrone twin',
  '20 obelisk m',
  '27 rocks',
  '31 statue r',
  '33 mask twin',
  '36 crates',
  '38 tomb big',
  '40 event2',
  '44 rdrone m',
  '47 obelisk l',
  '50 split m',
  '53 mask m',
  '63 tomb twin',
  '66 statue twin',
  '69 darts m big',
  '72 obelisk r',
  // Atempause, dann Mini-Boss
  '80 mini',
  '86 event',
  '89 rdrone twin',
  '92 mask m big',
  '95 obelisk m',
  '98 tomb big',
  '102 darts twin',
  '108 statue l',
  '110 laser',
  '113 mask twin',
  '116 rdrone m big',
  '119 obelisk twin',
  '122 split twin',
  '125 tomb twin',
  '128 statue r',
  '131 mask m',
  '134 rdrone twin'
];

/**
 * Allein kleinere Wellen in der zweiten Hälfte: Am dritten Rundtor (Sekunde 100) und im engen Gang danach schluckt die
 * Mauer die eigenen Schüsse, während sich davor Käfer und Pfeile stauen; ohne Partner war das kaum zu räumen.
 */
WAVES_SOLO[10] = {
  '98 tomb big': '98 tomb',
  '102 darts twin': '102 darts m',
  '116 rdrone m big': '116 rdrone m',
  '119 obelisk twin': '119 obelisk m', // zwei Strahlen drängten im engen Gang an die Wand
  '125 tomb twin': '125 tomb'
};

/**
 * Bauplan der Gruft (läuft parallel zu den Wellen): Säulenhalle als Slalom, Grabkammer als Spaltwand mit
 * Schranken, enger Gang zum Schluss. Die Rundtore (SEAL.times 24, 58, 100) liegen in den Lücken dazwischen.
 */
BAU[10] = [
  { t: 6, k: 'slalom', len: 760, step: 300, depth: 0.44, items: [{ at: 40, k: 'coins', hug: 'wall', n: 5 }, { at: 340, k: 'coins', hug: 'wall', n: 5 }] },
  {
    t: 36,
    k: 'spine',
    len: 820,
    hw: 56,
    items: [
      { at: 90, k: 'coins', hug: 'spine', n: 7 },
      { at: 400, k: 'gate', lane: 0 },
      { at: 400, k: 'gate', lane: 1 }
    ]
  },
  { t: 63, k: 'coins', n: 8 },
  { t: 68, k: 'gate' },
  { t: 110, k: 'pinch', len: 800, gap: 330, wig: 120, turns: 1.5, items: [{ at: 130, k: 'coins', hug: 'wall', n: 7 }, { at: 500, k: 'gate' }] },
  { t: 126, k: 'coins', n: 8 }
];

/* Zweites Koop-Manöver der Gruft und das Rätsel der Tore (js/coopfly.js: flyFeat, Abzeichen sidebyside/flyall) */
FLY_MECH.relic = ['rune', 'gaze'];
FLY_ALL.push('rune', 'gaze');


/* Boss-Bühne (js/bossshow.js): Leitfarbe, Beiname, Todesart, Aura, Teilchen */
BOSS_SHOW.obsid = {
  sub: 'Der Schläfer unter dem Mond',
  col: '#2af0c8',
  hot: '#e0fff8',
  size: 100,
  die: 'crumble',
  aura: (b, x, y, s) => relicAura(b, x, y, s),
  amb: (b, chance) => {
    // Mondstaub rieselt vom Leib, Runenfunken steigen auf
    if (chance(5)) pfxSmoke(b.x + R(-90, 90), b.y + R(0, 60), 1, '#5a6a70', 8, 0.6, 1.4);
    if (chance(6)) pfxEmbers(b.x + R(-80, 80), b.y + R(-40, 40), 1, RELIC_GLOW, 40);
  }
};

/**
 * Aura des Kolosses: ein langsam drehender Kreis aus Runenzeichen hinter dem Leib, dazu ein kalter Mondschein.
 * (b, x, y, s) wie die übrigen Auren in js/bossshow.js; liest nur den Zustand.
 */
function relicAura(b, x, y, s) {
  const r = s * 1.15,
    n = 16;
  gxRadial(
    x,
    y - 6,
    r * 1.2,
    [
      [0, 'rgba(191,232,255,0.10)'],
      [1, 'rgba(191,232,255,0)']
    ],
    1
  );
  for (let j = 0; j < n; j++) {
    const a = (j / n) * TAU + tt * 0.15,
      px = x + Math.cos(a) * r,
      py = y + Math.sin(a) * r * 0.62,
      lit = (j + Math.floor(tt * 3)) % 4 == 0;
    gxRect(snap(px) - 1, snap(py) - 1, 2, 2, lit ? RELIC_HOT : RELIC_GLOW, lit ? 0.8 : 0.35);
  }
}

/* Abspann, Bossjagd, Abzeichen und Lackierung */
// vor dem Finale, nach den übrigen Bossen der Ebene 2 (seit v0.4.52 steht die Gruft schon in RUSH_ROUTE, js/core.js)
if (!RUSH_ROUTE.includes(10)) RUSH_ROUTE.splice(RUSH_ROUTE.indexOf(3), 0, 10);
BADGES.splice(
  BADGES.findIndex(b => b.id == 'fireproof'),
  0,
  { id: 'nh_obsid', n: 'Unberührt: Obsidiankoloss', d: 'Den Obsidiankoloss ohne Treffer besiegen' }
);
BADGE.nh_obsid = BADGES.find(b => b.id == 'nh_obsid');
PAINTS.push({ n: 'Runenglut', tint: '#b8f0e0', acc: '#2af0c8', need: 'nh_obsid' });
