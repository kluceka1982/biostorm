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
   - Mini-Boss Skarabäuswächter: Runenscheibe mit Strahl, der dem Ziel langsamer folgt, als es fliegen kann.
     Lockt der Gejagte den Strahl weit zur Seite, überdehnt sich der Käfer, bäumt sich lange auf und zeigt die
     weiche Unterseite (zu zweit trifft der Partner sie mit mehr Schaden). Sonst bäumt er sich nur selten kurz auf.
   - Boss Obsidiankoloss "Der Schläfer unter dem Mond": Vier Runensteine (Schultern, Hüften) leuchten in einer
     Folge auf. In derselben Folge getroffen öffnet sich das Gesicht. Zu zweit leuchten sie paarweise (links und
     rechts zugleich, je ein Pilot). Fäuste schlagen Spalten in den Boden, Runenringe, Augensalven. Tod: zerfällt
     zu Staub (Todesart 'crumble', js/bossshow.js), die Runen erlöschen nacheinander.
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
  statue: { r: 16, hp: 12, val: 26, pts: 500, drop: 0.12 },
  scarab: { r: 50, hp: 44, val: 120, pts: 3000, drop: 1 }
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
  times: [24, 58, 100]
};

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

/**
 * Skarabäuswächter: ty Ruhehöhe, sway Pendeln, walk Zeit zwischen den Strahlen, aim Vorwarnung, beam Strahldauer,
 * turn Drehtempo des Strahls (rad/s, ein Schiff ist schneller), over ab diesem Winkel überdehnt er sich,
 * rearOld kurzes Aufbäumen ohne Überdehnung (jeder zweite Strahl), discY Lage der Scheibe unter der Mitte,
 * lurch so weit kippt er überdehnt zur Seite des Strahls (Logik-Pixel),
 * beamW halbe Breite des Strahls, callT Takt der gerufenen Grabkäfer.
 */
const SCARAB = {
  ty: 150,
  sway: 170,
  walk: 2.2,
  aim: 0.9,
  beam: 2.2,
  turn: 0.3,
  over: 0.5,
  rearOld: 1.5,
  discY: 40,
  beamW: 12,
  callT: 10,
  lurch: 140
};
/** Koop-Zug des Skarabäus (wie COOP_MINI in js/coop.js): aufgebäumt nach Überdehnung zu zweit/allein (s), Schaden zu zweit. */
const SCARAB_COOP = { open: 3.0, openSolo: 3.2, dmg: 1.6 };

/**
 * Obsidiankoloss: hp, soloHp, stones Lage der Runensteine (Logik-Pixel ab Mitte: Schulter links, Hüfte links,
 * Hüfte rechts, Schulter rechts), stoneR Trefferradius, face Lage und Radius des Gesichts, body halbe Breite und
 * Höhe des Rumpfs (Abpraller), show/gap Aufleuchten eines Schritts der Folge, input Zeit für die Eingabe
 * (solo × tw), pair Fenster für ein Paar zu zweit, wrong so viel Fehltreffer-Hitze löst einen Fehler aus
 * (einzelne Streuschüsse zählen nicht), openTime Gesicht offen (s, solo × tw), hand Lage der Fäuste.
 */
BOSS_CFG.obsid = {
  restY: 170,
  sway: 110,
  hp: 380,
  soloHp: 0.55,
  stones: [
    [-96, -30],
    [-52, 34],
    [52, 34],
    [96, -30]
  ],
  stoneR: 15,
  faceY: -46,
  faceR: 24,
  bodyW: 104,
  bodyH: 74,
  show: 0.7,
  gap: 0.28,
  input: 8,
  pair: 1.0,
  wrong: 7,
  openTime: 6,
  hand: [150, 50],
  slamWarn: 1.0,
  slamV: 900,
  slamW: 34
};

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
      case 'scarab':
        updScarab(e, dt);
        return true;
    }
    return false;
  },

  /** Panzer und Schwachstellen: Maske nur offen, Käfer nur stehend, Statue nur mit offenem Auge, Skarabäus aufgebäumt. */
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
      case 'scarab':
        if (e.ph == 'rear') return false;
        clink(bl);
        return true;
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
      case 'scarab':
        drawScarab(e, x, y, fl);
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

  /** Mini-Boss Skarabäuswächter. */
  mini(th) {
    if (th != 'relic') return false;
    G.en.push(mkE('scarab', { x: W / 2, y: -80, t: 0, ph: 'walk', pt: 0, n: 0, ba: 0, lock: 0, fireT: 1.5, callT: SCARAB.callT, mini: 1 }));
    return true;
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

  /** Über allem: Säulen und Staub des Einsturzes, Stimmung des Fluchs, Strahl des Skarabäus. */
  above() {
    if (PAL.th != 'relic') return;
    const ev = G.ev;
    if (ev && ev.k == 'quake') drawQuake(ev);
    if (ev && ev.k == 'curse') drawCurse(ev);
    for (const e of G.en) if (e.k == 'scarab' && !e.dead) drawScarabBeam(e);
  },

  /* --- Haken nur für den Balance-Bot (tools/balance.mjs) --- */

  /** Ziel des Bots: Druckrunen, Runensteine des Kolosses zu zweit je eine Seite, Skarabäus weglocken. */
  botGoal(p) {
    if (PAL.th != 'relic') return null;
    const b = G.boss;
    if (b && b.k == 'obsid' && !b.dying && coopDuo() && b.ph == 'input') {
      const C = BOSS_CFG.obsid,
        step = b.seq[b.si] || [],
        i = step.find(j => !b.lit[j] && (p.i ? j >= 2 : j < 2));
      if (i !== undefined) return [b.x + C.stones[i][0], H - 90];
    }
    // Mauer kommt dem unteren Rand nahe: durch die offene Tür (oder den Notspalt) nach oben schlüpfen
    const low = (G.rg || []).find(q => q.mode != 'gone' && q.op > 0.2 && q.y > H - 300 && q.y < p.y + 20);
    if (low) return [W / 2, low.y - 70];
    const s = (G.rg || []).find(q => q.mode == 'shut' && q.y > -40 && q.y < H - 120);
    if (s) {
      const pl = s.plates.length > 1 ? s.plates[p.i % 2] : s.plates[0];
      if (s.plates.length > 1 || p.i == 0) return [pl.x, clamp(s.y + SEAL.dy, 80, H - 40)];
    }
    const m = G.en.find(e => e.k == 'scarab' && !e.dead);
    if (m) {
      // Der Gejagte lockt den Strahl zur Seite, der Partner wartet unter dem Käfer
      if (m.ph == 'rear') return [m.x + (coopDuo() ? (p.i ? 20 : -20) : 0), H - 110];
      if ((m.ph == 'aim' || m.ph == 'beam') && p.i == m.lock) {
        // Vom Strahl weg zur Seite, auf der man schon ist (nicht durch den Strahl hindurch)
        const bx = m.x + Math.tan(m.ba) * (p.y - m.y - SCARAB.discY),
          side = p.x > bx ? 1 : -1;
        return [clamp(p.x + side * 220, 60, W - 60), H - 110];
      }
      if (coopDuo()) return [m.x, H - 110];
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
const sealHole = s => SEAL.hole * s.op;

/**
 * Pro Bild: Mauer scrollt mit, Runen laden sich unter den Schiffen auf, Tür öffnet sich oder die Mauer
 * zerspringt (Doppelrune), Notspalt kurz vor dem Rand, Schüsse an der Mauer abfangen.
 */
function updSeal(s, dt) {
  s.y += G.sv * dt;
  if (s.y - SEAL.doorH > H + 20) s.dead = 1;
  if (s.mode == 'gone') return;
  const solo = s.plates.length == 1;
  // Wer steht auf welcher Rune? (Runen liegen SEAL.dy unter der Mauer)
  for (const pl of s.plates) {
    const q = G.players.find(p => alive(p) && Math.hypot(p.x - pl.x, p.y - (s.y + SEAL.dy)) < SEAL.r);
    pl.hold = q ? q.i : -1;
  }
  if (s.mode == 'shut') {
    if (solo) {
      const pl = s.plates[0];
      pl.ch = clamp(pl.ch + (pl.hold >= 0 ? dt / SEAL.solo : -dt * 0.4), 0, 1);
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
    if (s.mode == 'shut' && s.y > SEAL.slitY && !s.slit) {
      s.slit = 1;
      sfx('creak');
    }
  }
  const want = s.mode == 'open' ? 1 : s.slit ? SEAL.slit : 0;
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

/* ---------- Mini-Boss Skarabäuswächter ---------- */

/**
 * Ablauf: 'walk' (pendelt, Hörnersalven) → 'aim' (die Scheibe lädt, eine flackernde Linie zeigt die Richtung)
 * → 'beam' (Strahl folgt dem Ziel mit SCARAB.turn rad/s) → bei Überdehnung (Strahlwinkel > SCARAB.over) lang
 * 'rear' mit mehr Schaden (Koop-Zug), sonst jeden zweiten Strahl kurz 'rear' (alter Weg), dann wieder 'walk'.
 * Nur aufgebäumt verwundbar. Ruft alle SCARAB.callT Sekunden zwei Grabkäfer.
 */
function updScarab(e, dt) {
  const C = SCARAB;
  e.t += dt;
  e.pt += dt;
  e.y += (C.ty - e.y) * Math.min(1, dt * 1.2);
  if (e.ph == 'walk') {
    e.x += (W / 2 + C.sway * Math.sin(e.t * 0.4) - e.x) * Math.min(1, dt * 2);
    if ((e.fireT -= dt) <= 0) {
      e.fireT = 1.4;
      if (G.eb.length + 2 <= waveShotCap() + 6) aim({ x: e.x, y: e.y + 44 }, 0.22, 2);
    }
    if (e.pt > C.walk) {
      Object.assign(e, { ph: 'aim', pt: 0, ba: 0 });
      sfx('charge');
    }
  }
  if (e.ph == 'aim' || e.ph == 'beam') {
    // Strahl dreht sich zum Ziel, aber langsamer, als ein Schiff fliegt
    const p = lockTarget(e),
      ox = e.x,
      oy = e.y + C.discY,
      want = Math.atan2(p.x - ox, p.y - oy),
      diff = Math.atan2(Math.sin(want - e.ba), Math.cos(want - e.ba));
    e.ba += clamp(diff, -C.turn * dt, C.turn * dt);
    if (e.ph == 'aim' && e.pt > C.aim) {
      Object.assign(e, { ph: 'beam', pt: 0 });
      sfx('laser');
    }
    if (e.ph == 'beam') {
      const dx = Math.sin(e.ba),
        dy = Math.cos(e.ba);
      for (const q of G.players) if (alive(q) && relicRayDist(q.x, q.y, ox, oy, dx, dy) < C.beamW) hurt(q, 22);
      if (e.pt > C.beam) scarabBeamEnd(e);
    }
  }
  if (e.ph == 'rear') {
    if (e.over) e.x += (e.tx - e.x) * Math.min(1, dt * 3);
    if (e.pt > e.rearT) {
      Object.assign(e, { ph: 'walk', pt: 0, dmgK: 1 });
      nextLock(e);
    }
  }
  if ((e.callT -= dt) <= 0) {
    e.callT = C.callT;
    spawnWave('tomb', new Set([e.x < W / 2 ? 'r' : 'l']));
  }
}

/**
 * Strahl zu Ende: Weit zur Seite gelockt (Überdehnung) bäumt sich der Käfer lange auf (zu zweit mit
 * Schadensfaktor, Koop-Zug); sonst bäumt er sich nur jeden zweiten Strahl kurz auf (alter Weg, zu zweit gedämpft).
 */
function scarabBeamEnd(e) {
  e.n++;
  const duo = coopDuo();
  if (Math.abs(e.ba) > SCARAB.over) {
    // Überdehnt kippt er ein Stück in Richtung des Strahls (dorthin, wo der Gejagte ist)
    const tx = clamp(e.x + Math.sign(e.ba) * SCARAB.lurch, 140, W - 140);
    Object.assign(e, { ph: 'rear', pt: 0, rearT: duo ? SCARAB_COOP.open : SCARAB_COOP.openSolo, over: 1, tx });
    e.dmgK = duo ? SCARAB_COOP.dmg : 1;
    coopMark(e);
    sfx('crack');
    pfxNet('burst', e.x, e.y + 20, 1, RELIC_GLOW);
  } else if (e.n % 2 == 0) {
    Object.assign(e, { ph: 'rear', pt: 0, rearT: SCARAB.rearOld * (duo ? 1 : 1.4), over: 0 });
    e.dmgK = coopBase();
    sfx('open');
  } else {
    Object.assign(e, { ph: 'walk', pt: 0 });
    nextLock(e);
  }
}

/** Skarabäus zeichnen: Körper (aufgebäumt: Unterseite), drehende Runenscheibe, Leuchten beim Laden. */
function drawScarab(e, x, y, fl) {
  const rear = e.ph == 'rear',
    col = RELIC_GLOW,
    dy = rear ? -6 : 0;
  if (rear) gxGlow(x, y, 34, e.over ? '#ffffff' : col, 0.35 + 0.15 * Math.sin(tt * 9));
  spr(rear ? SP.en_scarabRear : SP.en_scarab, e.x, e.y + dy * 2, { sh: 10, fl });
  if (rear) return;
  // Runenscheibe zwischen den Hörnern, dreht sich; beim Laden schneller und heller
  const dx = lx(e.x),
    dyy = lx(e.y + SCARAB.discY),
    charge = e.ph == 'aim' ? e.pt / SCARAB.aim : e.ph == 'beam' ? 1 : 0.2;
  gxGroup({ x: dx, y: dyy, px: dx, py: dyy, rot: tt * (1 + charge * 6) });
  spr(SP.scarabDisc, e.x, e.y + SCARAB.discY);
  gxEndGroup();
  gxGlow(dx, dyy, 8 + charge * 12, col, 0.3 + charge * 0.5);
}

/** Strahl des Skarabäus: in der Vorwarnung eine flackernde Punktlinie, dann ein breiter Runenstrahl. */
function drawScarabBeam(e) {
  if (e.ph != 'aim' && e.ph != 'beam') return;
  const ox = lx(e.x),
    oy = lx(e.y + SCARAB.discY),
    dx = Math.sin(e.ba),
    dy = Math.cos(e.ba),
    len = 420,
    col = RELIC_GLOW;
  if (e.ph == 'aim') {
    const a = ((tt * 14) | 0) % 2 ? 0.8 : 0.3;
    for (let d = 10; d < len; d += 6) gxRect(snap(ox + dx * d), snap(oy + dy * d), 1, 1, col, a * (1 - d / len / 1.5));
    return;
  }
  const k = Math.min(1, e.pt * 6, (SCARAB.beam - e.pt) * 6);
  gxLine(ox, oy, ox + dx * len, oy + dy * len, 8, col, 0.45 * k);
  gxLine(ox, oy, ox + dx * len, oy + dy * len, 3, '#ffffff', 0.85 * k);
  gxGlowLine(ox, oy, ox + dx * len, oy + dy * len, 14, col, 0.6 * k);
  // Überdehnung kündigt sich an: Ab dem Grenzwinkel knistert die Scheibe weiß
  if (Math.abs(e.ba) > SCARAB.over && ((tt * 20) | 0) % 2) gxGlow(ox, oy, 16, '#ffffff', 0.7);
}

/* ---------- Boss Obsidiankoloss ---------- */

/** Bildposition des Runensteins i. */
const obsStone = (b, i) => [b.x + BOSS_CFG.obsid.stones[i][0], b.y + BOSS_CFG.obsid.stones[i][1]];

/**
 * Neue Folge der Runensteine: zu zweit zwei Paare (je ein Stein links, einer rechts), allein vier einzelne
 * Steine in zufälliger Reihenfolge. Danach zeigt der Koloss die Folge ('show').
 */
function obsidNewSeq(b) {
  const duo = coopDuo();
  if (duo) {
    const l = Math.random() < 0.5 ? [0, 1] : [1, 0],
      r = Math.random() < 0.5 ? [2, 3] : [3, 2];
    b.seq = [
      [l[0], r[0]],
      [l[1], r[1]]
    ];
  } else {
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [order[i], order[j]] = [order[j], order[i]];
    }
    b.seq = order.map(i => [i]);
  }
  b.duo = duo ? 1 : 0;
  b.ph = 'show';
  b.pt = 0;
  b.si = 0;
  b.lit = [0, 0, 0, 0];
  b.wrong = [0, 0, 0, 0];
  b.pair = { t: [0, 0], by: [-1, -1] }; // Fenster und Schütze je Seite (by statt o: o wäre im Netz ein Pilotenverweis)
}

/** Welcher Schritt wird in der Zeigephase gerade gezeigt (Index oder -1 in der Pause)? */
function obsidShowStep(b) {
  const C = BOSS_CFG.obsid,
    per = C.show + C.gap,
    k = Math.floor(b.pt / per);
  return k < b.seq.length && b.pt - k * per < C.show ? k : -1;
}

BOSS_EXT.obsid = {
  /** Anlegen: Energie, Fäuste, erste Folge. */
  mk(b) {
    const C = BOSS_CFG.obsid;
    b.hp = b.max = C.hp * b.hk;
    b.r = 80;
    b.open = 0;
    b.hands = [0, 1].map(i => ({ i, x: W / 2 + (i ? C.hand[0] : -C.hand[0]), y: 0, st: 'idle', t: 0, tx: 0 }));
    b.rings = 0; // Restzeit des Runenring-Angriffs
    b.ringT = 0;
    obsidNewSeq(b);
  },

  /** Pro Bild: Schwenken, Folge zeigen und abfragen, Gesicht offen, Angriffe. */
  upd(b, dt) {
    const C = BOSS_CFG.obsid;
    b.x = W / 2 + C.sway * Math.sin(b.t * 0.25);
    b.pt += dt;
    for (let i = 0; i < 4; i++) b.wrong[i] = Math.max(0, b.wrong[i] - dt * 3);
    for (let j = 0; j < 2; j++) b.pair.t[j] = Math.max(0, b.pair.t[j] - dt);
    if (b.ph == 'show') {
      // Neuer Schritt leuchtet auf: kurzer Ton je Schritt
      const k = obsidShowStep(b);
      if (k >= 0 && k != b.shown) sfx('rune');
      b.shown = k;
      if (b.pt > b.seq.length * (C.show + C.gap) + 0.3) Object.assign(b, { ph: 'input', pt: 0, shown: -1 });
    } else if (b.ph == 'input') {
      const left = C.input * b.tw - b.pt;
      gauge(b, left);
      if (left <= 0) obsidFail(b);
      // Zu zweit: ein halbes Paar erlischt, wenn der Partnerstein nicht rechtzeitig folgt
      if (b.duo) for (const i of b.seq[b.si]) if (b.lit[i] == 1 && b.pair.t[i < 2 ? 0 : 1] <= 0) b.lit[i] = 0;
    } else if (b.ph == 'open') {
      b.open -= dt;
      gauge(b, b.open);
      if (b.open <= 0) {
        sfx('lock');
        obsidNewSeq(b);
      }
    } else if (b.ph == 'fail' && b.pt > 1.2) obsidNewSeq(b);
    checkRage(b);
    updObsidAttacks(b, dt);
  },

  /** Treffer: Runensteine (Folge), Gesicht (offen), Fäuste und Rumpf prallen ab. */
  hit(b, bl) {
    const C = BOSS_CFG.obsid;
    for (const h of b.hands)
      if (Math.hypot(bl.x - h.x, bl.y - h.y) < 30) {
        clink(bl);
        return 1;
      }
    // Gesicht: offen verwundbar (mit Schusskanal durch den Rumpf), zu abprallend
    const fy = b.y + C.faceY;
    if (b.ph == 'open' && (Math.hypot(bl.x - b.x, bl.y - fy) < C.faceR || inShotLane(bl, b.x, fy, C.faceR))) {
      if (Math.hypot(bl.x - b.x, bl.y - fy) > C.faceR) return 0; // noch unterwegs durch den Kanal
      b.hp -= bl.d;
      b.flash = 0.05;
      sfx('hit');
      pfxNet('bhit', bl.x, bl.y);
      if (b.hp <= 0) bossDie(b, bl.o);
      return 1;
    }
    // Runensteine: Schusskanal von unten, damit der Rumpf sie nicht verdeckt
    for (let i = 0; i < 4; i++) {
      const [sx, sy] = obsStone(b, i),
        d = Math.hypot(bl.x - sx, bl.y - sy);
      if (d < C.stoneR + 3) {
        obsidStoneHit(b, i, bl);
        return 1;
      }
      if (inShotLane(bl, sx, sy, C.stoneR)) return 0;
    }
    if (Math.abs(bl.x - b.x) < C.bodyW && Math.abs(bl.y - b.y) < C.bodyH) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziele für Suchsporen und Bot: die als Nächstes zu treffenden Steine, offen das Gesicht. */
  targets(b, t) {
    const C = BOSS_CFG.obsid;
    if (b.ph == 'open') t.push({ x: b.x, y: b.y + C.faceY });
    if (b.ph == 'input')
      for (const i of b.seq[b.si] || []) {
        if (b.lit[i] == 2) continue;
        const [x, y] = obsStone(b, i);
        t.push({ x, y });
      }
  },

  /** Berührung: Rumpf und Fäuste. */
  touch(b, p, hit) {
    if (b.hands.some(h => hit(h.x, h.y, 24))) return true;
    return Math.abs(p.x - b.x) < BOSS_CFG.obsid.bodyW - 10 && Math.abs(p.y - b.y) < BOSS_CFG.obsid.bodyH;
  },

  /** Zeichnen: Fäuste, Leib, Runensteine je nach Phase, Gesicht offen oder zu (Zustand wird nur gelesen). */
  draw(b) {
    drawObsid(b);
  }
};

/**
 * Stein i getroffen. In der Eingabe: richtiger Stein leuchtet (zu zweit erst halb, bis der Partnerstein des Paars
 * vom anderen Piloten im Fenster folgt), falscher sammelt Fehlerhitze (einzelne Streuschüsse zählen nicht).
 */
function obsidStoneHit(b, i, bl) {
  const C = BOSS_CFG.obsid;
  if (b.ph != 'input') {
    clink(bl);
    return;
  }
  const step = b.seq[b.si];
  if (!step.includes(i)) {
    if (b.lit[i] == 2) return clink(bl); // schon fertig: harmlos
    b.wrong[i] += 1;
    clink(bl);
    if (b.wrong[i] >= C.wrong) obsidFail(b);
    return;
  }
  if (b.lit[i] == 2) return clink(bl);
  sfx('node');
  pfxNet('hit', bl.x, bl.y);
  if (!b.duo) {
    b.lit[i] = 2;
  } else {
    // Paar: Seite 0 = linker Stein, 1 = rechter; zwei Piloten im Fenster C.pair
    const side = i < 2 ? 0 : 1,
      by = coopShooter(bl);
    b.lit[i] = Math.max(b.lit[i], 1);
    b.pair.t[side] = C.pair;
    b.pair.by[side] = by;
    const other = step.find(j => j != i);
    if (b.pair.t[1 - side] > 0 && b.pair.by[0] != b.pair.by[1] && b.lit[other] >= 1) {
      b.lit[i] = b.lit[other] = 2;
      b.pair.t = [0, 0];
    } else return;
  }
  // Schritt fertig?
  if (step.every(j => b.lit[j] == 2)) {
    b.si++;
    b.pt = Math.min(b.pt, C.input * b.tw * 0.4); // nach jedem Schritt wieder etwas Zeit
    if (b.si >= b.seq.length) obsidOpen(b);
    else sfx('rune');
  }
}

/** Folge geschafft: Die Maske bricht auf, das Gesicht ist offen. */
function obsidOpen(b) {
  const C = BOSS_CFG.obsid;
  b.ph = 'open';
  b.pt = 0;
  b.open = C.openTime * b.tw;
  addShake(4);
  sfx('crack');
  pfxNet('burst', b.x, b.y + C.faceY, 1.4, RELIC_HOT);
}

/** Fehler oder Zeit um: Alle Steine erlöschen, ein Runenring als Strafe, kurz darauf eine neue Folge. */
function obsidFail(b) {
  b.ph = 'fail';
  b.pt = 0;
  b.lit = [0, 0, 0, 0];
  sfx('no');
  ring(b.x, b.y, b.rage ? 16 : 12, ebs() * 0.8, b.t);
}

/**
 * Angriffe: Faustschlag in die Spalte eines Piloten (Schatten und Linien warnen vor, beim Aufprall fliegen
 * Splitter flach zur Seite), Runenringe in Wellen, Augensalve aus der geschlossenen Maske. Offen und beim
 * Fehler greift er nicht an (Zeit zum Treffen).
 */
function updObsidAttacks(b, dt) {
  const C = BOSS_CFG.obsid;
  for (const h of b.hands) updObsidHand(b, h, dt);
  if (b.rings > 0) {
    b.rings -= dt;
    if ((b.ringT -= dt) <= 0) {
      b.ringT = 0.55;
      ring(b.x, b.y - 10, b.rage ? 14 : 11, ebs() * 0.7, b.t * 0.7);
    }
  }
  if (b.ph == 'open' || b.ph == 'fail') return;
  b.atk -= dt;
  if (b.atk > 0) return;
  b.atk = (2.4 / Math.min(1.6, G.D)) * rageK(b);
  const m = pick(b.rage ? ['slam', 'slam', 'rings', 'eyes', 'eyes'] : ['slam', 'rings', 'eyes']);
  if (m == 'slam') {
    nextLock(b);
    const p = lockTarget(b),
      h = b.hands.find(q => q.st == 'idle' && (p.x < b.x ? q.i == 0 : q.i == 1)) || b.hands.find(q => q.st == 'idle');
    if (h) Object.assign(h, { st: 'lift', t: 0, tx: clamp(p.x, 60, W - 60) });
    if (b.rage) {
      const o = b.hands.find(q => q.st == 'idle');
      if (o) Object.assign(o, { st: 'lift', t: -0.6, tx: clamp(W - p.x, 60, W - 60) });
    }
  }
  if (m == 'rings' && !(b.rings > 0)) {
    b.rings = 1.7;
    b.ringT = 0;
    sfx('charge');
  }
  if (m == 'eyes') {
    nextLock(b);
    const p = lockTarget(b),
      fy = b.y + C.faceY;
    for (const s of [-1, 1]) {
      const ex = b.x + s * 9,
        a = Math.atan2(p.y - fy, p.x - ex);
      for (let j = -1; j <= 1; j++) eShot(ex, fy, a + j * 0.16, ebs() * 0.95);
    }
  }
}

/**
 * Faust: 'idle' schwebt neben dem Leib, 'lift' fährt über die Zielspalte und hebt sich (Vorwarnung),
 * 'slam' rast senkrecht hinab (Schaden in der Spalte), 'back' kehrt zurück.
 */
function updObsidHand(b, h, dt) {
  const C = BOSS_CFG.obsid,
    homeX = b.x + (h.i ? C.hand[0] : -C.hand[0]),
    homeY = b.y + C.hand[1];
  h.t += dt;
  if (h.st == 'idle' || h.st == 'back') {
    h.x += (homeX - h.x) * Math.min(1, dt * (h.st == 'back' ? 3 : 6));
    h.y += (homeY + Math.sin(b.t * 2 + h.i * 2) * 6 - h.y) * Math.min(1, dt * (h.st == 'back' ? 3 : 6));
    if (h.st == 'back' && Math.hypot(h.x - homeX, h.y - homeY) < 8) h.st = 'idle';
  } else if (h.st == 'lift') {
    if (h.t < 0) return;
    h.x += (h.tx - h.x) * Math.min(1, dt * 5);
    h.y += (b.y + 20 - h.y) * Math.min(1, dt * 5);
    if (h.t > C.slamWarn) {
      Object.assign(h, { st: 'slam', t: 0, x: h.tx, hit: 0 });
      sfx('charge');
    }
  } else if (h.st == 'slam') {
    h.y += C.slamV * dt;
    for (const p of G.players)
      if (alive(p) && !(h.hit & (1 << p.i)) && Math.abs(p.x - h.x) < C.slamW && Math.abs(p.y - h.y) < 30) {
        h.hit |= 1 << p.i;
        hurt(p, 26);
      }
    if (h.y >= H - 40) {
      h.y = H - 40;
      Object.assign(h, { st: 'back', t: 0 });
      sfx('boomBig');
      addShake(3);
      pfxNet('burst', h.x, H - 30, 1, '#9aa8ae');
      // Splitter flach zur Seite (über dem Boden, man springt darüber hinweg nach oben)
      if (G.eb.length < 60)
        for (const s of [-1, 1])
          for (let j = 0; j < 3; j++) eShot(h.x, H - 50, (s < 0 ? Math.PI : 0) + s * -(0.12 + j * 0.16), ebs() * 0.85);
    }
  }
}

/** Koloss zeichnen. Liest nur den Zustand (Schatten und Leuchtüberzüge der Boss-Bühne zeichnen ihn mehrfach). */
function drawObsid(b) {
  const C = BOSS_CFG.obsid,
    x = lx(b.x),
    y = lx(b.y),
    fl = b.flash > 0 || rageBlink(b),
    // Abgang: Runen erlöschen nacheinander (aus dem Fortschritt des Abgangs, nicht gespeichert)
    dieA = b.dying ? 1 - b.dieT / (b.dieMax || 1) : 0,
    showK = b.ph == 'show' ? obsidShowStep(b) : -1;
  // Unter dem Koloss: Runenkreis am Boden, hinter ihm die hintere Hälfte der schwebenden Splitter
  drawObsidCircle(b, x, y, dieA);
  drawObsidShards(b, x, y, false, dieA);
  // Fäuste mit Schatten und Vorwarnung der Spalte
  for (const h0 of b.hands) {
    // Beim Zerfallen hängen die Fäuste reglos neben dem Leib (nur gezeichnet, der Zustand bleibt)
    const h = b.dying ? { ...h0, st: 'idle', x: b.x + (h0.i ? C.hand[0] : -C.hand[0]), y: b.y + C.hand[1] } : h0;
    if (h.st == 'lift' && h.t >= 0) {
      const a = ((tt * 10) | 0) % 2 ? 0.55 : 0.25,
        hx = lx(h.tx),
        w = lx(C.slamW);
      gxRect(hx - w, lx(h.y), w * 2, LH - lx(h.y), RELIC_CURSE, 0.08 + 0.08 * (h.t / C.slamWarn));
      gxRect(hx - w, lx(h.y), 1, LH, RELIC_CURSE, a);
      gxRect(hx + w - 1, lx(h.y), 1, LH, RELIC_CURSE, a);
      gxCircle(hx, LH - 20, 14 + (h.t / C.slamWarn) * 10, '#000000', 0.3);
    }
    drawObsidChain(b, h, dieA);
    spr(SP.obsHand, h.x, h.y, { sh: 8, fl: false, flip: !h.i });
    if (h.st == 'slam') gxGlowLine(lx(h.x), lx(h.y) - 30, lx(h.x), lx(h.y), 10, '#c8d8dc', 0.3);
  }
  spr(SP.obsBody, b.x, b.y, { sh: 12, fl });
  drawObsidVeins(b, x, y, dieA);
  // Runensteine
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = obsStone(b, i),
      X = lx(sx),
      Y = lx(sy);
    let k = 0.15,
      col = RELIC_GLOW;
    if (b.dying)
      k = dieA < 0.2 + i * 0.18 ? 0.9 : 0; // erlöschen nacheinander
    else if (b.ph == 'show' && showK >= 0 && b.seq[showK].includes(i)) k = 1;
    else if (b.ph == 'input') {
      k = b.lit[i] == 2 ? 0.9 : b.lit[i] == 1 ? 0.55 : 0.15;
      // Leises Erinnern: der nächste Schritt glimmt alle 1,5 s kurz auf
      if (!b.lit[i] && (b.seq[b.si] || []).includes(i) && tt % 1.5 < 0.15) k = 0.45;
      if (b.wrong[i] > 0.5) col = RELIC_CURSE;
    } else if (b.ph == 'open') k = 0.9;
    else if (b.ph == 'fail') ((col = RELIC_CURSE), (k = ((tt * 8) | 0) % 2 ? 0.6 : 0.2));
    spr(SP.obsStone, sx, sy, { fl: false });
    if (k > 0) {
      gxGlow(X, Y, 8 + k * 12, col, k * 0.8);
      gxRect(snap(X) - 1, snap(Y) - 1, 2, 2, k > 0.8 ? '#ffffff' : col, k);
    }
  }
  // Gesicht: offen glüht der Kern hinter der geteilten Maske
  if (b.ph == 'open' || (b.dying && dieA < 0.85)) {
    spr(SP.obsFace, b.x, b.y + C.faceY, { fl: b.flash > 0 });
    gxGlow(x, lx(b.y + C.faceY), 22, RELIC_HOT, 0.5 + 0.2 * Math.sin(tt * 9));
  } else if (!b.dying) {
    // Augenschlitze glimmen, vor einer Augensalve heller
    gxGlow(x - 4.5, lx(b.y + C.faceY) - 1, 4, RELIC_GLOW, 0.4);
    gxGlow(x + 4.5, lx(b.y + C.faceY) - 1, 4, RELIC_GLOW, 0.4);
  }
  if (b.rings > 0) gxRing(x, y - 5, 40 + ((tt * 60) % 30), 30 + ((tt * 45) % 22), RELIC_GLOW, 0.4);
  drawObsidShards(b, x, y, true, dieA);
}

/* ---------- Optik des Obsidiankolosses (ab v0.5.9, nur Zeichnen, ändert keinen Zustand) ---------- */

/** Stärke des Runenlichts am Leib: erlischt beim Abgang, im Fluch (falsche Folge) flackert es rot. */
const obsidLight = (b, dieA) => (b.dying ? clamp(1 - dieA * 1.4, 0, 1) : 1);

/**
 * Runenkreis am Boden unter dem Koloss: zwei Ringe, dazwischen Zeichen, die sich langsam drehen. Offen (Kern
 * frei) glüht er heller, im Fluch rot. x, y Mitte in Spielpixeln.
 */
function drawObsidCircle(b, x, y, dieA) {
  const k = obsidLight(b, dieA),
    curse = b.ph == 'fail',
    col = curse ? RELIC_CURSE : RELIC_GLOW,
    a0 = b.ph == 'open' ? 0.45 : 0.22,
    cy = y + 30;
  if (k <= 0) return;
  gxRing(x, cy, 78, 26, col, a0 * k);
  gxRing(x, cy, 66, 21, col, a0 * 0.6 * k);
  // Zeichen zwischen den Ringen: kurze Striche in wechselnder Richtung, wandern im Kreis
  for (let j = 0; j < 16; j++) {
    const a = (j / 16) * TAU + tt * 0.15,
      px = x + Math.cos(a) * 72,
      py = cy + Math.sin(a) * 23.5;
    if (j % 2) gxRect(Math.round(px), Math.round(py) - 1, 1, 3, col, a0 * 1.4 * k);
    else gxRect(Math.round(px) - 1, Math.round(py), 3, 1, col, a0 * 1.4 * k);
  }
  gxGlow(x, cy, 70, col, 0.12 * k);
}

/**
 * Schwebende Splitter: neun Obsidianscherben kreisen schräg um den Koloss (wie ein gebrochener Ring). Die hintere
 * Hälfte (front = false) liegt hinter dem Leib, die vordere zieht vor ihm vorbei. Jede Scherbe dreht sich und
 * trägt einen glimmenden Runenpunkt. Beim Abgang fallen sie nach unten weg.
 */
function drawObsidShards(b, x, y, front, dieA) {
  const k = obsidLight(b, dieA),
    n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + tt * 0.35,
      sn = Math.sin(a);
    if (front != sn > 0) continue;
    const r = 92 + 8 * Math.sin(i * 2.7),
      bob = Math.sin(tt * 1.7 + i) * 2,
      fall = b.dying ? dieA * dieA * 60 : 0, // beim Abgang verlieren sie den Halt
      px = x + Math.cos(a) * r,
      py = y - 4 + sn * 20 + bob + fall,
      spin = tt * (1 + (i % 3) * 0.4) + i,
      len = 5 + (i % 3) * 1.5,
      dx = Math.cos(spin) * len,
      dy = Math.sin(spin) * len * 0.6;
    // Scherbe: dunkler Keil mit hellem Grat, vorne etwas größer
    const w = front ? 3.4 : 2.6;
    gxLine(px - dx, py - dy, px + dx, py + dy, w + 1, '#030405', 1);
    gxLine(px - dx, py - dy, px + dx, py + dy, w, '#1e2b33', 1);
    gxLine(px - dx * 0.8, py - dy * 0.8 - 0.8, px + dx * 0.8, py + dy * 0.8 - 0.8, 0.8, '#6a96a0', 0.9);
    if (k > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(tt * 3 + i * 1.3);
      gxRect(Math.round(px), Math.round(py), 1, 1, RELIC_GLOW, (0.5 + pulse * 0.5) * k);
      gxGlow(px, py, 6, RELIC_GLOW, 0.25 * pulse * k);
    }
  }
}

/**
 * Kette aus Runenlicht von der Schulter zur Faust: hängt im Bogen durch, die Glieder glimmen nacheinander auf.
 * Saust die Faust herab, spannt sich die Kette straff. h = Faust (nur gelesen).
 */
function drawObsidChain(b, h, dieA) {
  const k = obsidLight(b, dieA);
  if (k <= 0) return;
  const s = h.i ? 1 : -1,
    x0 = lx(b.x) + s * 40,
    y0 = lx(b.y) - 4,
    x1 = lx(h.x) - s * 6,
    y1 = lx(h.y) - 4,
    taut = h.st == 'slam' || h.st == 'lift',
    sag = taut ? 2 : 14,
    n = 14;
  for (let j = 0; j <= n; j++) {
    const t = j / n,
      px = x0 + (x1 - x0) * t,
      py = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag,
      lit = 0.5 + 0.5 * Math.sin(tt * 6 - j * 0.7);
    gxRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2, '#06302a', 0.9 * k);
    gxRect(Math.round(px), Math.round(py), 1, 1, lit > 0.7 ? RELIC_HOT : RELIC_GLOW, (0.35 + lit * 0.5) * k);
  }
}

/**
 * Runenlicht im Leib: Ein Lichtpuls läuft die Mittelrune vom Kopf hinab, die eingravierten Zeichen und die
 * Spitzen der Krone glimmen im selben Atem (Lage wie in js/relicart.js, buildObsidSprites).
 */
function drawObsidVeins(b, x, y, dieA) {
  const k = obsidLight(b, dieA),
    breath = 0.5 + 0.5 * Math.sin(tt * 2.2),
    col = b.ph == 'fail' ? RELIC_CURSE : RELIC_GLOW;
  if (k <= 0) return;
  // Puls die Mittellinie hinab (vom Hals bis unter den Rumpf)
  const p = (tt * 0.8) % 1,
    py = y - 6 + p * 56;
  gxRect(x - 0.5, py - 3, 1, 6, RELIC_HOT, 0.8 * k * (1 - p * 0.5));
  gxGlow(x, py, 10, col, 0.4 * k);
  for (const [gx, gy] of [[-62, -6], [62, -6], [-15, 30], [15, 30], [0, 46]]) gxGlow(x + gx, y + gy, 8, col, (0.15 + breath * 0.25) * k);
  // Kronenspitzen
  for (let j = -3; j <= 3; j++) {
    const a = -Math.PI / 2 + j * 0.36,
      len = 46 - Math.abs(j) * 3 + (j % 2 ? -6 : 0);
    gxGlow(x + Math.cos(a) * len, y - 26 + Math.sin(a) * len, 5, col, (0.2 + breath * 0.3) * k);
  }
}

/* ---------- Bonus-Etappe Grabschacht ---------- */

/**
 * Freier Fall durch einen senkrechten Schacht: Runenmünzen und Stachelsterne kommen aus der Tiefe. Münzen
 * sammelt man, wenn sie die Spielebene erreichen und das Schiff dort ist; Stachelsterne lassen trudeln.
 * Zu zweit kommen auch Münzpaare (gespiegelt links und rechts): Nimmt jeder Pilot eine, zählt das Paar mehr.
 * Ohne Waffen.
 */
const SHAFT = { coinT: 0.6, pairT: 2.6, spikeT: 1.1, fly: 1.9, coin: 4, pair: 3, catchR: 28 };

BONUS_GAMES.shaft = {
  name: 'Grabschacht',
  hint1: 'Fall durch den Schacht · Sammle die Runenmünzen · Weiche den Stacheln aus',
  hint2: 'Fallt durch den Schacht · Münzpaare zählen mehr, wenn jeder eine nimmt',
  fire: false,
  tilt: 0.2,
  start(bo) {
    bo.coinT = 0.5;
    bo.pairT = 2;
    bo.pid = 0;
  },
  update(bo, dt) {
    const prog = bonusProgress(bo),
      v = BONUS_Z / (SHAFT.fly - prog * 0.5),
      live = G.players.filter(alive);
    const add = (k, x, y, o = {}) => bo.it.push({ k, x, y, z: BONUS_Z, v, ...o });
    if (bonusSpawning(bo)) {
      if ((bo.coinT -= dt) <= 0) {
        bo.coinT = SHAFT.coinT - prog * 0.15;
        add('coin', R(150, W - 150), R(160, H - 80));
        bo.max += SHAFT.coin;
      }
      if (G.n > 1 && (bo.pairT -= dt) <= 0) {
        bo.pairT = SHAFT.pairT;
        const x = R(170, W / 2 - 80),
          y = R(200, H - 100),
          id = ++bo.pid;
        add('coin', x, y, { pid: id });
        add('coin', W - x, y, { pid: id });
        bo.max += SHAFT.coin * 2 + SHAFT.pair * 2;
      }
      if ((bo.spawn -= dt) <= 0) {
        bo.spawn = SHAFT.spikeT - prog * 0.35;
        const aimAt = live.length && Math.random() < 0.45 ? pick(live) : null;
        add(
          'spike',
          aimAt ? clamp(aimAt.x + R(-40, 40), 60, W - 60) : R(80, W - 80),
          aimAt ? clamp(aimAt.y + R(-40, 40), 140, H - 40) : R(160, H - 40),
          {
            size: R(34, 46)
          }
        );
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
      const p = G.players.find(q => alive(q) && !(q.stun > 0) && Math.hypot(q.x - o.x, q.y - o.y) < SHAFT.catchR);
      if (!p) continue;
      bonusGain(SHAFT.coin, o.x, o.y - 16);
      sfx('coin');
      if (o.pid) {
        // Münzpaar: hat der Partner die andere Hälfte schon genommen?
        bo.pairs = bo.pairs || {};
        const first = bo.pairs[o.pid];
        if (first === undefined) bo.pairs[o.pid] = p.i;
        else if (first != p.i) {
          bonusGain(SHAFT.pair * 2, W / 2, o.y - 30, '#ffd25e');
          sfx('glow');
        }
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    if (!front) drawShaftWalls(bo);
    for (const o of bo.it) {
      if (front != o.z < 25) continue;
      const S = o.k == 'coin' ? SP.runeCoin : SP.shaftSpike,
        size = o.k == 'coin' ? 26 : o.size;
      if (!front) {
        // Ziel auf der Ebene: Münzen als goldener Punkt, Stacheln als roter Ring
        const near = 1 - o.z / BONUS_Z;
        if (o.k == 'spike') gxRing(lx(o.x), lx(o.y), lx(o.size * 0.55), lx(o.size * 0.55), RELIC_CURSE, 0.2 + near * 0.5);
        else gxRect(snap(lx(o.x)) - 1, snap(lx(o.y)) - 1, 2, 2, '#ffd25e', 0.3 + near * 0.6);
      }
      const q = bonusImg(S.img, o.x, o.y, o.z, size);
      if (o.k == 'coin') gxGlow(lx(q.x), lx(q.y), 8 * q.s + 2, '#ffd25e', 0.4);
    }
  }
};

/** Schachtwände: Ringe aus Obsidian mit Runenbändern rasen aus der Tiefe auf die Kamera zu. */
function drawShaftWalls(bo) {
  const n = 7,
    hw = W * 0.62,
    hh = H * 0.62,
    spd = 2.2; // Ringe je Sekunde
  for (let j = 0; j < n; j++) {
    const z = BONUS_Z * (1 - (((bo.t * spd) / n + j / n) % 1)),
      a = bonusProj(W / 2 - hw, H / 2 - hh, z),
      c = bonusProj(W / 2 + hw, H / 2 + hh, z),
      x0 = lx(a.x),
      y0 = lx(a.y),
      x1 = lx(c.x),
      y1 = lx(c.y),
      k = 1 - z / BONUS_Z,
      col = j % 2 ? '#33505a' : RELIC_GLOW;
    gxLine(x0, y0, x1, y0, 1 + k * 2, col, 0.15 + k * 0.5);
    gxLine(x0, y1, x1, y1, 1 + k * 2, col, 0.15 + k * 0.5);
    gxLine(x0, y0, x0, y1, 1 + k * 2, col, 0.15 + k * 0.5);
    gxLine(x1, y0, x1, y1, 1 + k * 2, col, 0.15 + k * 0.5);
  }
  // Kanten des Schachts zum Fluchtpunkt
  const vp = bonusProj(W / 2, H / 2, BONUS_Z);
  for (const [cx, cy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ])
    gxLine(lx(vp.x), lx(vp.y), lx(W / 2 + cx * W), lx(H / 2 + cy * H), 1, '#33505a', 0.35);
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
    if (e.k == 'scarab' && (e.ph == 'aim' || e.ph == 'beam')) {
      const ox = e.x,
        oy = e.y + SCARAB.discY;
      d += near(relicRayDist(x, y, ox, oy, Math.sin(e.ba), Math.cos(e.ba)), SCARAB.beamW + 50);
    }
  }
  const b = G.boss;
  if (b && b.k == 'obsid' && !b.dying)
    for (const h of b.hands)
      if (h.st == 'lift' || h.st == 'slam') d += near(Math.abs(x - (h.st == 'lift' ? h.tx : h.x)), BOSS_CFG.obsid.slamW + 34);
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
 * Bauplan der Gruft (läuft parallel zu den Wellen): Säulenhalle als Slalom, Grabkammer als Spaltwand mit
 * Schranken, enger Gang zum Schluss. Die Rundtore (SEAL.times 24, 58, 100) liegen in den Lücken dazwischen.
 */
BAU[10] = [
  { t: 6, k: 'slalom', len: 760, step: 300, depth: 0.44 },
  {
    t: 36,
    k: 'spine',
    len: 820,
    hw: 56,
    items: [
      { at: 400, k: 'gate', lane: 0 },
      { at: 400, k: 'gate', lane: 1 }
    ]
  },
  { t: 68, k: 'gate' },
  { t: 110, k: 'pinch', len: 800, gap: 330, wig: 120, turns: 1.5, items: [{ at: 500, k: 'gate' }] }
];

/* Zweites Koop-Manöver der Gruft und das Rätsel der Tore (js/coopfly.js: flyFeat, Abzeichen sidebyside/flyall) */
FLY_MECH.relic = ['rune', 'gaze'];
FLY_ALL.push('rune', 'gaze');

/* Koop-Zug des Mini-Bosses (js/coop.js: Abzeichen mini_duo/mini_all) */
COOP_MINI.scarab = SCARAB_COOP;
COOP_KINDS.push('scarab');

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
MINI_SHOW.scarab = { name: 'Skarabäuswächter', col: '#2af0c8', die: 'crumble' };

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
