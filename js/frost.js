/* Biostorm · Sektor Frostschweif (ab v0.4.1): Flug durch den Eisschweif eines Kometen.

   Alternative zum Tiefenschlund auf Ebene 1 der Sternenkarte (LV[4], Thema 'ice', js/core.js).
   Inhalt wie bei den übrigen Sektoren:
   - vier eigene Gegner: Splitterdrohnen (stürzen nach kurzem Aufblitzen auf ein Ziel), Frostspinner (Netze
     machen ein Schiff zwei Sekunden lang träge), Spiegelkristalle (werfen Schüsse zurück, solange sie glänzen),
     Kometenbrocken (zerfallen beim Abschuss in drei Splitter)
   - Ereignis Eissturm: Schneetreiben nimmt Sicht, Eiszapfen stürzen nach kurzer Vorwarnung senkrecht herab
   - Mini-Boss Gletscherkrabbe (ab v0.6.2 in drei Akten): erst die Scheren brechen (Frostfächer, Zangenstoß), dann
     gräbt sie sich ein und jagt mit einem Riss, am Ende rast sie im Krabbengang; ihr Schlag lässt Eissäulen wachsen
   - Boss Kryokoloss: Ein Eispanzer schützt den Kern. Er taut nur unter Hitze: Verbundschuss beider Piloten
     (solo der Ladeschuss) heizt kräftig, normale Schüsse kaum. Zwei Frostdüsen kühlen nach und verkürzen das
     Zeitfenster; zerstört man sie, bleibt der Kern länger offen. Keine Text-Hinweise: Glühen, Tropfen, Klänge.
   - Bonus-Etappe Polarlicht-Ritt (BONUS_GAMES.aurora)
   Anbindung über SEC_EXT (js/sector.js) und BOSS_EXT (js/boss.js); Sprites kommen aus js/sectorart.js
   (Grafik-Thread), hier gibt es nur einfache Platzhalter, falls dort einer fehlt. */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  shard: { r: 9, hp: 2, val: 4, pts: 150, drop: 0.025 },
  spinner: { r: 14, hp: 7, val: 12, pts: 320, drop: 0.06 },
  mirror: { r: 13, hp: 6, val: 12, pts: 350, drop: 0.06 },
  comet: { r: 17, hp: 8, val: 10, pts: 300, drop: 0.06 },
  cbit: { r: 7, hp: 1.5, val: 2, pts: 60, drop: 0 },
  crab: { r: 46, hp: 65, val: 120, pts: 3000, drop: 1 }
});
for (const k of ['spinner', 'mirror', 'comet']) ELITE_OK.add(k);

/** Frostnetz: so lange (s) ist ein getroffenes Schiff träge, und so stark bremst es (Anteil der Bewegung). */
const FROST_SLOW_T = 2,
  FROST_SLOW_K = 0.5;
/** Spiegelkristall: Takt in Sekunden und davon die Zeit, in der er glänzt (wirft Schüsse zurück). */
const MIRROR_CYCLE = 3.6,
  MIRROR_SHINE = 2;
/** Eiszapfen (Eissturm und Kryokoloss): Vorwarnzeit, Fallgeschwindigkeit, halbe Breite der Trefferzone. */
const ICICLE_WARN = 0.9,
  ICICLE_FALL = 760,
  ICICLE_W = 13;

/**
 * Kryokoloss: heatMax Hitze bis zum Auftauen, heatDecay Abkühlung je Sekunde (mit Frostdüsen × ventCool),
 * thawTime Sekunden mit offenem Kern (mit Düsen × ventThaw), Hitze je Schadenspunkt: charge Ladeschuss,
 * link Verbundschuss, plain normale Schüsse. ventHp/ventRespawn Frostdüsen, coreR Trefferradius des Kerns.
 */
BOSS_CFG.cryo = {
  restY: 150,
  sway: 130,
  hp: 340,
  soloHp: 0.66, // allein so viel Energie wie vorher mit 300 (Koop taut mit dem Verbundschuss viel schneller)
  heatMax: 100,
  heatDecay: 12,
  ventCool: 1.5,
  ventThaw: 0.6,
  thawTime: 6,
  charge: 3.6,
  link: 2,
  plain: 0.5,
  soloHeat: 1.7, // allein heizt jeder Treffer stärker (kein Verbundschuss möglich)
  ventHp: 30,
  ventRespawn: 14,
  ventDx: 96,
  ventDy: 20,
  bodyR: 70,
  coreR: 26
};

/* ---------- Platzhalter-Sprites (die richtigen kommen aus js/sectorart.js bzw. assets/) ---------- */

/** Legt ein Sprite nur an, wenn es noch keins gibt (der Grafik-Thread oder eine PNG haben Vorrang). */
function frostSpr(key, w, h, fn) {
  if (!SP[key]) SP[key] = mkSpr(w, h, fn);
}
/** Platzhalter für alle Frostschweif-Sprites: einfache Eiskörper in Blau und Weiß. */
function buildFrostSprites() {
  const ice = RAMP.glass1,
    frost = RAMP.steel;
  frostSpr('en_shard', 12, 12, (u, v) => Pt((1 - Math.abs(u) - Math.abs(v)) * 6, ice, { t: 1 }));
  frostSpr('en_spinner', 16, 16, (u, v) =>
    Math.abs(Math.sin(Math.atan2(v, u) * 4)) < 0.25 && Math.hypot(u, v) < 0.95 ? Pt(2, frost) : Pt(ell(u, v, 0, 0, 0.5, 0.5, 6), ice)
  );
  frostSpr('en_mirror', 14, 18, (u, v) => Pt((1 - Math.abs(u) / 0.9 - Math.abs(v) / 0.95) * 8, ice, { t: u < 0 ? 1 : -1 }));
  frostSpr('en_comet', 20, 20, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.85, 8) * (0.7 + 0.5 * vnoise(u * 4 + 2, v * 4)), frost, { t: 1 }));
  const crab = (u, v, open) => {
    if (open && ell(u, v, 0, 0.05, 0.3, 0.25, 1)) return { h: 6, c: v < 0.05 ? '#ffd0a0' : '#ff7a4a' };
    if (Math.abs(u) > 0.62 && v > -0.1) return Pt(ell(Math.abs(u), v, 0.8, open ? 0.0 : 0.25, 0.2, 0.3, 6), frost);
    return Pt(ell(u, v, 0, 0, 0.64, 0.7, 10), Math.abs(u) < (open ? 0.18 : 0.05) ? RAMP.metal : ice);
  };
  frostSpr('en_crab', 48, 36, (u, v) => crab(u, v, 0));
  frostSpr('en_crabOpen', 48, 36, (u, v) => crab(u, v, 1));
  frostSpr('cryoBody', 120, 96, (u, v) => {
    if (Math.hypot(u, v + 0.02) < 0.34) return null; // Kuhle für Panzer und Kern
    return Pt(ell(u, v, 0, 0, 0.98, 0.9, 16) * (0.75 + 0.35 * vnoise(u * 5 + 1, v * 5)), vnoise(u * 3, v * 3) > 0.55 ? ice : frost);
  });
  frostSpr('cryoShell', 44, 40, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 9), ice, { t: 1 }));
  frostSpr('cryoShellThaw', 44, 40, (u, v) =>
    Math.hypot(u, v) < 0.55 ? null : Pt(ell(u, v, 0, 0, 0.95, 0.95, 7) * 0.7, ice, { t: -1 })
  );
  frostSpr('cryoCore', 24, 24, (u, v) => {
    const r = Math.hypot(u, v);
    return r < 0.9 ? { h: 6, c: r < 0.35 ? '#fff4c8' : r < 0.65 ? '#ffb46a' : '#d84a1a' } : null;
  });
  frostSpr('rockI', 24, 24, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 9) * (0.8 + 0.4 * vnoise(u * 4 + 5, v * 4)), ice));
  frostSpr('rockXLI', 48, 48, (u, v) => Pt(ell(u, v, 0, 0, 0.96, 0.94, 14) * (0.7 + 0.45 * vnoise(u * 5 + 5, v * 5)), ice));
  frostSpr('crateice', 16, 16, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 6), vnoise(u * 5, v * 5) > 0.5 ? ice : frost, { t: 1 }));
  frostSpr('gateice', 16, 16, (u, v) => {
    const h = (1 - Math.abs(u) * 0.8) * 8 - Math.abs(v) * 2;
    return h > 0 && Math.abs(v) < 0.9 ? Pt(h, ice, { t: Math.abs(u) < 0.15 ? 1 : 0 }) : null;
  });
}
buildFrostSprites();

/* ---------- Helfer ---------- */

/** Sind Pilot p und Punkt (x, y) in einer Eiszapfen-Spalte? (Eiszapfen bei x, Spitze auf Höhe y) */
const inIcicle = (p, x, y) => Math.abs(p.x - x) < ICICLE_W && Math.abs(p.y - y) < 20;

/**
 * Eiszapfen fortschreiben (Eissturm: G.ev.hail, Kryokoloss: b.ice). Jeder Eintrag { x, t, y0 } blinkt
 * ICICLE_WARN Sekunden als Warnlinie, dann stürzt er von y0 aus senkrecht herab und trifft, wer darunter ist.
 */
function updIcicles(list, dt) {
  for (const c of list) {
    const before = c.t;
    c.t += dt;
    if (before < ICICLE_WARN && c.t >= ICICLE_WARN) sfx('crack');
    if (c.t < ICICLE_WARN) continue;
    c.y = c.y0 + (c.t - ICICLE_WARN) * ICICLE_FALL;
    for (const p of G.players)
      if (!c.hit && alive(p) && inIcicle(p, c.x, c.y)) {
        hurt(p, 24);
        c.hit = 1;
      }
    if (c.y > H + 30) c.dead = 1;
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) list.splice(i, 1);
}
/** Eiszapfen zeichnen: Warnlinie mit Zielring am Boden, dann ein heller Zapfen mit kurzem Schweif. */
function drawIcicle(c) {
  const x = lx(c.x);
  if (c.t < ICICLE_WARN) {
    if (((tt * 14) | 0) % 2) for (let y = lx(c.y0); y < LH; y += 7) gxRect(snap(x), y, 0.5, 3, '#dff6ff', 0.55);
    gxRing(x, LH - 18, 7, 3, '#dff6ff', 0.35 + (c.t / ICICLE_WARN) * 0.5);
    return;
  }
  const y = lx(c.y);
  gxLine(x, y - 22, x, y - 4, 1, '#bfefff', 0.35); // Fallschweif
  gxLine(x - 2, y - 8, x, y + 4, 1.2, '#e6fbff', 0.95);
  gxLine(x + 2, y - 8, x, y + 4, 1.2, '#9cd6ff', 0.95);
  gxRect(x - 2, y - 10, 4, 3, '#ffffff', 0.9);
  gxGlow(x, y, 7, '#bfefff', 0.45);
}

/** Frostnetz auf Pilot p werfen: Schuss von (x, y) zum Ziel, fliegt langsam und lässt sich nicht abschießen. */
function frostWeb(x, y, p, sp = 170) {
  const a = Math.atan2(p.y - y, p.x - x);
  G.fz.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0 });
  sfx('freeze');
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Wellen der Frostschweif-Arten erzeugen (Einträge im Wellenskript WAVES[4], js/game.js). */
  spawn(k, o, side, big) {
    switch (k) {
      case 'shard': {
        // Splitterdrohnen: Keil von oben, halten kurz, blitzen auf und stürzen dann gerade auf ihr Ziel
        const n = formation(4 + big * 2),
          x0 = wavePos(o, 200, W - 200);
        for (let i = 0; i < n; i++) {
          const off = i - (n - 1) / 2;
          G.en.push(mkE('shard', { x: x0 + off * 36, y: -20 - Math.abs(off) * 24, ty: R(80, 140) + Math.abs(off) * 12, st: 0, t: -i * 0.15 }));
        }
        return true;
      }
      case 'spinner':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('spinner', { x: wavePos(o), y: -30 - i * 60, ty: R(90, 170), t: 0, fireT: 1.6 + i, tel: 0 }));
        return true;
      case 'mirror':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('mirror', { x: wavePos(o), y: -30 - i * 80, t: R(0, MIRROR_CYCLE), vx: R(25, 45) * pick([-1, 1]) }));
        return true;
      case 'comet':
        // Kometenbrocken: schräg aus einer oberen Ecke quer übers Feld
        for (let i = 0; i < formation(1 + big); i++) {
          const dir = side ? -1 : 1;
          G.en.push(
            mkE('comet', {
              x: side ? R(W * 0.6, W * 0.85) : R(W * 0.15, W * 0.4),
              y: -30 - i * 90,
              vx: dir * R(55, 95),
              vy: R(85, 115),
              t: 0
            })
          );
        }
        return true;
    }
    return false;
  },

  /** Verhalten pro Bild. */
  upd(e, dt) {
    const D = bal().fire;
    switch (e.k) {
      case 'shard': {
        e.t += dt;
        if (e.t < 0) return true; // gestaffelter Einflug
        if (e.st == 0) {
          e.y += (e.ty - e.y) * Math.min(1, dt * 2.5);
          if (e.t > 1.4) {
            // Aufblitzen: Ziel merken, 0,6 s später geht es los
            const p = target(e.x, e.y);
            e.st = 1;
            e.gl = 0.6;
            e.tx = p.x;
            e.tyy = p.y;
          }
        } else if (e.st == 1) {
          if ((e.gl -= dt) <= 0) {
            const a = Math.atan2(e.tyy - e.y, e.tx - e.x),
              sp = 300 + 30 * D;
            e.st = 2;
            e.vx = Math.cos(a) * sp;
            e.vy = Math.max(60, Math.sin(a) * sp); // nie zurück nach oben
          }
        } else {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        }
        if (e.y > H + 30 || e.x < -40 || e.x > W + 40) e.dead = 1;
        return true;
      }
      case 'spinner': {
        e.t += dt;
        if (e.t > 14) e.y += 110 * dt;
        else e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
        e.x = clamp(e.x + Math.sin(e.t * 0.9) * 30 * dt, 60, W - 60);
        e.fireT -= dt;
        if (e.tel > 0) {
          // Vorwarnung: dreht sich schneller und leuchtet, dann fliegt das Netz zum gemerkten Ziel
          if ((e.tel -= dt) <= 0) frostWeb(e.x, e.y + 8, { x: e.tx, y: e.tyy });
        } else if (e.fireT <= 0 && e.t < 14 && e.y > 40) {
          e.fireT = 3.4 / D + 1;
          const p = target(e.x, e.y);
          e.tel = 0.5;
          e.tx = p.x;
          e.tyy = p.y;
        }
        // Zwischendurch ein gezielter Eissplitter
        if (Math.random() < dt * 0.2 * D) waveAim(e, 0);
        if (e.y > H + 40) e.dead = 1;
        return true;
      }
      case 'mirror':
        // Treibt langsam herab und pendelt zwischen den Wänden; glänzt im Takt (siehe hit)
        e.t += dt;
        e.y += 34 * dt;
        e.x += e.vx * dt;
        if ((e.x < 110 && e.vx < 0) || (e.x > W - 110 && e.vx > 0)) e.vx = -e.vx;
        e.shine = e.t % MIRROR_CYCLE < MIRROR_SHINE ? 1 : 0;
        if (!e.shine && Math.random() < dt * 0.3 * D) waveAim(e, 0.18, 2);
        if (e.y > H + 30) e.dead = 1;
        return true;
      case 'comet':
        e.t += dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (Math.random() < dt * 0.25 * D) waveAim(e, 0);
        if (e.y > H + 40 || e.x < -60 || e.x > W + 60) e.dead = 1;
        return true;
      case 'cbit':
        e.t += dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vy += 40 * dt;
        if (e.t > 6 || e.y > H + 20) e.dead = 1;
        return true;
      case 'crab':
        updCrab(e, dt);
        return true;
    }
    return false;
  },

  /** Panzer und Spiegel: true = Schuss verbraucht. */
  hit(e, bl) {
    if (e.k == 'mirror' && e.shine && bl.k != 'C') {
      // Glänzende Fläche wirft den Schuss als Eissplitter zum Schützen zurück (der Ladeschuss zerschlägt sie)
      clink(bl);
      const p = bl.o && alive(bl.o) ? bl.o : target(e.x, e.y);
      if (G.eb.length < waveShotCap() + 6) eShot(e.x, e.y + 8, Math.atan2(p.y - e.y, p.x - e.x), waveShotSpeed() * 1.1);
      return true;
    }
    if (e.k == 'crab') return crabHit(e, bl); // Scheren und Panzer (unten bei der Gletscherkrabbe)
    return false;
  },

  /** Kometenbrocken zerfällt in drei Splitter. */
  kill(e) {
    if (e.k != 'comet') return;
    sfx('crack');
    for (let j = 0; j < 3; j++) {
      const a = Math.PI / 2 + (j - 1) * 0.9 + R(-0.2, 0.2);
      G.en.push(mkE('cbit', { x: e.x, y: e.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 90, t: 0 }));
    }
  },

  /** Zeichnen der Frostschweif-Gegner. */
  draw(e) {
    const S = nestSpr('en_' + e.k), // die Erfrorenen (Variante K, js/rimeart.js)
      fl = e.flash > 0,
      x = lx(e.x),
      y = lx(e.y);
    switch (e.k) {
      case 'shard':
        if (e.t < 0) return true;
        if (e.st == 1 && ((tt * 16) | 0) % 2) gxGlow(x, y, 12, '#ffffff', 0.8);
        if (e.st == 2) gxLine(x, y, x - e.vx * 0.06, y - e.vy * 0.06, 2, '#bfefff', 0.4);
        spr(S, e.x, e.y, { sh: 5, fl });
        return true;
      case 'spinner':
        if (e.tel > 0) gxGlow(x, y, 14, '#bfefff', 0.7);
        spr(S, e.x, e.y, { sh: 6, fl });
        rimeFx(e, x, y);
        return true;
      case 'mirror':
        // Glänzend: heller Schein und kreisende Lichtpunkte (Schüsse prallen zurück); matt: verwundbar
        if (e.shine) {
          gxGlow(x, y, 14, '#ffffff', 0.45 + 0.2 * Math.sin(tt * 10));
          for (let j = 0; j < 4; j++) {
            const a = tt * 4 + (j / 4) * TAU;
            gxRect(snap(x + Math.cos(a) * 9), snap(y + Math.sin(a) * 11), 1, 1, '#ffffff');
          }
        }
        spr(S, e.x, e.y, { sh: 6, fl, tint: e.shine ? null : '#7f9fb8' });
        return true;
      case 'comet':
        // Schweif aus Eisstaub entgegen der Flugrichtung
        for (let j = 1; j <= 6; j++)
          gxCircle(x - e.vx * 0.025 * j, y - e.vy * 0.025 * j, 6 - j * 0.7, '#bfefff', 0.28 - j * 0.04);
        spr(S, e.x, e.y, { sh: 6, fl });
        rimeFx(e, x, y);
        return true;
      case 'cbit':
        // Splitter: das Bild des Kometenbrockens halb so groß
        gxImg(nestSpr('en_comet').img, x - SP.en_comet.w / 4, y - SP.en_comet.h / 4, { w: SP.en_comet.w / 2, h: SP.en_comet.h / 2 });
        return true;
      case 'crab':
        crabDraw(e, x, y, S, fl);
        return true;
    }
    return false;
  },

  /** Ereignis Eissturm (Wellenskript-Eintrag "event"). */
  startEvent(th) {
    if (th != 'ice') return false;
    G.ev = { k: 'blizzard', ext: 1, t: 0, n: 0, next: 0.8, dur: 14, hail: [] };
    fText(W / 2, H / 2 - 60, 'Eissturm', '#bfefff');
    sfx('gust');
    return true;
  },
  /** Eissturm pro Bild: alle 0,5 s ein Eiszapfen, jeder zweite über einem Piloten. */
  updEvent(ev, dt) {
    if (ev.k != 'blizzard') return false;
    ev.t += dt;
    updIcicles(ev.hail, dt);
    if (ev.t > ev.dur && !ev.hail.length) {
      G.ev = null;
      return true;
    }
    if ((ev.next -= dt) <= 0 && ev.t < ev.dur) {
      ev.next = 0.5;
      ev.n++;
      const p = ev.n % 2 ? target(W / 2, H) : null,
        x = p && p.i !== undefined ? p.x + R(-20, 20) : R(120, W - 120);
      ev.hail.push({ x: clamp(x, 50, W - 50), t: 0, y0: -20 });
    }
    return true;
  },

  /** Mini-Boss Gletscherkrabbe. */
  mini(th) {
    if (th != 'ice') return false;
    // hx: Trefferkörper als liegende Kapsel, damit die abgesetzten Scheren (crabClawPos) mit drin liegen
    const e = mkE('crab', { x: W / 2, y: -60, ty: 140, t: 0, ph: 'move', pt: 0, tx: W / 2, open: 0, fireT: 1.5, callT: 8, mini: 1 });
    Object.assign(e, { act: 1, seq: 0, hx: 14 });
    // Zu zweit nur duoHp-fache Energie statt COOP_HP (js/coop.js): drei Akte mit Aktschwellen tragen den Kampf schon
    if (G.players.length > 1) {
      e.hp *= CRAB.duoHp;
      e.max = e.hp; // so rechnet sectorMini nicht noch einmal COOP_HP drauf
    }
    crabClawsInit(e);
    G.en.push(e);
    return true;
  },

  /** Frostnetz auf einem Schiff: Bewegung nur halb so weit (nach updPlayers). */
  post(p, dt) {
    if (!(p.frz > 0)) return;
    p.frz -= dt;
    p.x = p.ox + (p.x - p.ox) * FROST_SLOW_K;
    p.y = p.oy + (p.y - p.oy) * FROST_SLOW_K;
  },

  /** Frostnetze fliegen lassen und treffen. */
  update(dt) {
    if (!G.fz) G.fz = [];
    for (const w of G.fz) {
      w.t += dt;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      for (const p of G.players)
        if (alive(p) && !w.dead && Math.hypot(p.x - w.x, p.y - w.y) < 18 && !(p.inv > 0)) {
          w.dead = 1;
          p.frz = FROST_SLOW_T;
          pfxNet('burst', p.x, p.y, 0.5, '#bfefff');
          sfx('freeze');
        }
      if (w.t > 4 || w.y > H + 20 || w.x < -20 || w.x > W + 20) w.dead = 1;
    }
    G.fz = G.fz.filter(w => !w.dead);
  },
  reset() {
    G.fz = [];
  },

  /** Unter den Hindernissen: Riss der eingegrabenen Gletscherkrabbe im Eis. */
  below() {
    for (const e of G.en) if (e.k == 'crab' && !e.dead && e.ck) crabDrawCrack(e);
  },

  /** Bot-Gefahr (tools/balance.mjs): Hervorbrechen und Zangenstoß der Gletscherkrabbe. */
  botDanger(x, y) {
    return crabBotDanger(x, y);
  },

  /** Über allem: Frostnetze, vereiste Schiffe, Schneetreiben und Eiszapfen des Eissturms. */
  above() {
    for (const w of G.fz || []) {
      const x = lx(w.x),
        y = lx(w.y),
        a = w.t * 5;
      // Netz: sechs Fäden um einen hellen Knoten, dreht sich im Flug
      for (let j = 0; j < 6; j++) gxLine(x, y, x + Math.cos(a + j) * 6, y + Math.sin(a + j) * 6, 0.5, '#dff6ff', 0.8);
      gxRing(x, y, 4, 4, '#bfefff', 0.6);
      gxGlow(x, y, 8, '#bfefff', 0.35);
    }
    for (const p of G.players)
      if (p.frz > 0 && alive(p)) {
        // Vereist: Eiskristalle kreisen langsam um das Schiff
        const x = lx(p.x),
          y = lx(p.y);
        gxGlow(x, y, 14, '#bfefff', 0.35);
        for (let j = 0; j < 6; j++) {
          const a = tt * 1.5 + (j / 6) * TAU;
          gxRect(snap(x + Math.cos(a) * 11), snap(y + Math.sin(a) * 9), 1, 1, '#ffffff', 0.9);
        }
      }
    const ev = G.ev;
    if (!ev || ev.k != 'blizzard') return;
    // Schneetreiben: heller Schleier und schräge Flocken, ein- und ausgeblendet
    const k = Math.min(1, ev.t / 1.5, Math.max(0, (ev.dur - ev.t) / 1.5));
    gxRect(0, 0, LW, LH, '#dff0ff', 0.1 * k);
    for (let i = 0; i < 40; i++) {
      const sp = 60 + hash(i, 3) * 90,
        x = (hash(i, 5) * LW + tt * sp * 0.6) % LW,
        y = (hash(i, 7) * LH + tt * sp) % LH;
      gxRect(snap(x), snap(y), 1, 1, '#ffffff', 0.6 * k);
    }
    for (const c of ev.hail) drawIcicle(c);
  }
});

/* ---------- Mini-Boss Gletscherkrabbe (ab v0.6.2 in drei Akten) ----------

   Akt 1 "Scheren": Der Panzer bleibt zu. Die beiden Scheren sind eigene Ziele: die linke fegt einen Fächer aus
   Eissplittern übers Feld, die rechte stößt die ganze Krabbe auf einen Piloten herab (Zangenstoß). Bricht eine
   Schere, klafft der Panzer kurz auf (beide gebrochen: lange); verfehlt der Zangenstoß, stecken die Scheren im Eis
   und der Panzer steht ebenfalls offen. Gebrochene Scheren wachsen nach.
   Akt 2 "Eingraben" (ab CRAB.act2 der Energie): Sie taucht ins Eis, ein Riss jagt einen Piloten, kommt zur Ruhe,
   glüht auf, und die Krabbe bricht dort mit einem Splitterring hervor. Danach steckt sie offen fest.
   Akt 3 "Wut" (ab CRAB.act3): Krabbengang quer übers Feld, dabei regnen Eissplitter aus den Scheren; am Ende keucht
   sie mit offenem Panzer. Dazwischen weiter Eingraben und Schlag.
   In jedem Akt: Schlag mit erhobenen Scheren (Splitterring), aus dem Eissäulen wachsen. Die Säulen sind Felsen in
   G.ob (pil: 1), schlucken Schüsse, versperren den Weg und zerbrechen, wenn die Krabbe hindurchstürmt.
   Koop-Griff beim Schlag (zu zweit): js/coop.js, coopUpdCrab. Keine Texte: Leuchten, Risse, Klänge. */

/**
 * Werte der Gletscherkrabbe. Zeiten in s, Wege in Logikpixeln, Geschwindigkeiten in px/s.
 * duoHp: Energie zu zweit (statt COOP_HP). act2/act3: Anteil der Energie, ab dem der nächste Akt beginnt. clawHp: Energie einer Schere (zu zweit clawDuo-fach),
 * regrow: so lange bis eine gebrochene Schere nachwächst. openBreak/openBoth: Panzer offen nach einer bzw. beiden
 * gebrochenen Scheren. move: Zeit zwischen zwei Angriffen (je Akt). fan*: Frostfächer (Zahl, Dauer, Bogen).
 * lunge*: Zangenstoß (Warnung, Tempo, tiefster Punkt, offen nach Fehlstoß). crack*: Rissjagd (Tempo, längste Dauer,
 * Warnung am Ziel), stuck: offen nach dem Hervorbrechen. dash*: Krabbengang (Warnung, Tempo, Takt der Splitter),
 * pant: offen danach. pil*: Eissäulen (je Schlag, höchstens gleichzeitig, Radius, Wachsdauer).
 */
const CRAB = {
  duoHp: 2,
  act2: 0.62,
  act3: 0.28,
  clawHp: 11,
  clawDuo: 2,
  clawDx: 40,
  clawDy: 30,
  clawR: 17,
  regrow: 10,
  openBreak: 2.4,
  openBoth: 4.2,
  move: [2.0, 1.6, 1.2],
  raise: 0.7,
  slam: 1.2,
  fanWarn: 0.55,
  fanN: 11,
  fanT: 1.1,
  fanArc: 2.2,
  lungeWarn: 0.75,
  lungeV: 560,
  lungeLow: H - 190,
  lungeStuck: 1.7,
  lungeBack: 240,
  dig: 0.7,
  crackV: 250,
  crackT: 2.0,
  crackWarn: 0.8,
  stuck: 2.2,
  climb: 260,
  dashWarn: 0.6,
  dashV: 440,
  dashDrop: 0.11,
  pant: 1.6,
  pilN: 2,
  pilMax: 6,
  pilR: [20, 30],
  pilGrow: 0.45
};

/** Angriffsfolge je Akt (wird reihum gespielt; fehlt die nötige Schere, kommt stattdessen der Schlag). */
const CRAB_SEQ = [
  ['fan', 'slam', 'lunge', 'fan', 'lunge', 'slam'],
  ['dig', 'slam', 'fan', 'dig', 'slam', 'lunge'],
  ['dash', 'slam', 'dig', 'dash', 'slam', 'lunge']
];

/** Mitte einer Schere (s = 0 links, 1 rechts) in Logikpixeln, passend zur Pose der Krabbe. */
function crabClawPos(e, s) {
  const sg = s ? 1 : -1;
  let dx = CRAB.clawDx,
    dy = CRAB.clawDy;
  if (e.ph == 'raise') dy -= 14 * Math.min(1, e.pt / CRAB.raise); // Scheren heben sich
  else if (e.ph == 'slam' || e.ph == 'stuck' || e.ph == 'lstuck') dy += 8; // im Eis verkeilt
  else if (e.ph == 'fan' && !s) {
    // Frostfächer: die linke Schere schwenkt von außen nach innen mit
    const k = e.pt < 0 ? 0 : Math.min(1, e.pt / CRAB.fanT);
    dx += 10 * Math.cos(k * Math.PI);
    dy += 12 * Math.sin(k * Math.PI);
  } else if (e.ph == 'lwarn' || e.ph == 'lunge') {
    dx -= 10; // Zangen nach vorn zusammengezogen
    dy += 10;
  }
  return [e.x + sg * dx, e.y + dy];
}

/** Lebt die Schere s gerade? */
const crabClawOn = (e, s) => e.cl && e.cl[s] > 0;

/** Akt der Krabbe nach Energie (1–3). */
const crabAct = e => (!e.max || e.hp > e.max * CRAB.act2 ? 1 : e.hp > e.max * CRAB.act3 ? 2 : 3);

/** Beide Scheren mit voller Energie anlegen (zu zweit clawDuo-fach). */
function crabClawsInit(e) {
  const hp = CRAB.clawHp * (coopDuo() ? CRAB.clawDuo : 1);
  e.cl = [hp, hp];
  e.re = [0, 0];
  e.cf = [0, 0];
}

/** Nächsten Angriff wählen und beginnen (aus der Phase 'move'). */
function crabNext(e) {
  const seq = CRAB_SEQ[e.act - 1];
  let k = seq[e.seq++ % seq.length];
  // Ohne linke Schere kein Fächer, ohne rechte kein Zangenstoß: dann eben der Schlag
  if (k == 'fan' && !crabClawOn(e, 0)) k = 'slam';
  if (k == 'lunge' && !crabClawOn(e, 1)) k = 'slam';
  e.pt = 0;
  if (k == 'slam') {
    e.ph = 'raise';
    sfx('charge');
  } else if (k == 'fan') {
    e.ph = 'fan';
    e.pt = -CRAB.fanWarn; // negative Zeit = Warnung (Schere glüht)
    e.fanN = 0;
    sfx('charge');
  } else if (k == 'lunge') {
    // Ziel merken: dorthin stößt sie gleich, die Bahn glimmt vorher auf
    const p = target(e.x, e.y);
    e.ph = 'lwarn';
    e.lx = clamp(p.x, 110, W - 110);
    e.ly = clamp(p.y - 40, e.y + 60, CRAB.lungeLow);
    e.lhit = 0;
    sfx(sfxHas('scrape') ? 'scrape' : 'charge');
  } else if (k == 'dig') {
    e.ph = 'dig';
    sfx(sfxHas('crack') ? 'crack' : 'charge');
    pfxNet('burst', e.x, e.y + 10, 1, '#bfefff');
  } else {
    e.ph = 'dwarn';
    e.dir = e.x < W / 2 ? 1 : -1; // zur weiter entfernten Seite
    sfx(sfxHas('scrape') ? 'scrape' : 'charge');
  }
}

/** Eissäulen aus dem Boden wachsen lassen (beim Schlag und beim Hervorbrechen), nie direkt auf einem Piloten. */
function crabPillars(e, n) {
  let have = G.ob.filter(b => b.pil).length;
  for (let i = 0; i < n && have < CRAB.pilMax; i++) {
    for (let tries = 0; tries < 8; tries++) {
      const r = R(CRAB.pilR[0], CRAB.pilR[1]),
        x = clamp(e.x + R(-1, 1) * 230, 90, W - 90),
        y = R(Math.min(e.y + 110, H - 200), H - 130);
      const free =
        G.players.every(p => !alive(p) || Math.hypot(p.x - x, p.y - y) > r + 60) &&
        G.ob.every(b => !b.pil || Math.hypot(b.x - x, b.y - y) > b.r0 + r + 30);
      if (!free) continue;
      G.ob.push({ k: 'rock', x, y, r: 1, r0: r, gr: 0, pil: 1, th: 'ice', sd: (Math.random() * 1000) | 0 });
      pfxNet('burst', x, y, 0.5, '#bfefff');
      have++;
      break;
    }
  }
}

/** Säulen wachsen hoch; stürmt die Krabbe hindurch (Zangenstoß, Krabbengang, Hervorbrechen), zerbrechen sie. */
function crabPillarUpd(e, dt, smash) {
  for (const b of G.ob) {
    if (!b.pil || b.dead) continue;
    b.gr = Math.min(1, b.gr + dt / CRAB.pilGrow);
    b.r = Math.max(1, b.r0 * b.gr);
    if (smash && Math.abs(b.x - e.x) < b.r + 60 && Math.abs(b.y - e.y) < b.r + 40) {
      b.dead = 1;
      explode(b.x, b.y, 14, '#bfefff', 0, 'rime');
      sfx('crack');
    }
  }
}

/** Gletscherkrabbe pro Bild (nach dem Koop-Teil, der den Griff übernimmt). */
function updCrab(e, dt) {
  e.t += dt;
  e.pt += dt;
  if (e.open > 0) e.open -= dt;
  if (!e.cl) crabClawsInit(e);
  for (let s = 0; s < 2; s++) e.cf[s] = Math.max(0, e.cf[s] - dt);
  // Gebrochene Scheren wachsen nach (in Akt 2 und 3 sofort: Wut)
  for (let s = 0; s < 2; s++) {
    if (e.cl[s] > 0) continue;
    if ((e.re[s] -= dt) <= 0 || e.act > 1) {
      e.cl[s] = CRAB.clawHp * (coopDuo() ? CRAB.clawDuo : 1);
      sfx(sfxHas('regrow') ? 'regrow' : 'freeze');
      const [cx, cy] = crabClawPos(e, s);
      pfxNet('burst', cx, cy, 0.5, '#bfefff');
    }
  }
  // Aktwechsel sofort, auch mitten im Angriff: Aufbrüllen, Splitterring, Panzer zu. Ein einzelnes offenes Fenster
  // überspringt nie einen ganzen Akt (Energie bleibt knapp unter der Schwelle des nächsten Akts stehen).
  if (crabAct(e) > e.act) {
    e.hp = Math.max(e.hp, e.max * (e.act == 1 ? CRAB.act2 : CRAB.act3) * 0.98);
    e.act++;
    crabToMove(e);
    e.seq = 0;
    e.open = 0;
    sfx('bossRoar');
    addShake(4);
    pfxNet('burst', e.x, e.y, 1.4, '#e8f8ff');
    ring(e.x, e.y + 10, 12 + e.act * 2, waveShotSpeed() * 0.9, R(0, 1));
  }
  const smash = e.ph == 'lunge' || e.ph == 'dash' || e.ph == 'burst';
  crabPillarUpd(e, dt, smash);
  const shotV = waveShotSpeed();

  switch (e.ph) {
    case 'move': {
      // Folgt dem nächsten Piloten oben im Feld, Dreierschuss aus den Scheren
      e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
      if (e.pt < 0.1) e.tx = clamp(target(e.x, e.y).x, 120, W - 120);
      e.x += clamp(e.tx - e.x, -170 * dt, 170 * dt);
      if ((e.fireT -= dt) <= 0) {
        e.fireT = (1.4 / bal().fire + 0.6) / (1 + 0.25 * (e.act - 1));
        waveAim(e, 0.22, 3);
      }
      if (e.pt > CRAB.move[e.act - 1] && e.y > e.ty - 20) crabNext(e);
      break;
    }
    case 'raise':
      if (e.pt > CRAB.raise) {
        e.ph = 'slam';
        e.pt = 0;
        sfx('crack');
        pfxNet('burst', e.x, e.y + 20, 1, '#bfefff');
        ring(e.x, e.y + 20, 10 + Math.floor(lvStep() * 2) + e.act * 2, 115, e.t);
        crabPillars(e, CRAB.pilN);
      }
      break;
    case 'slam':
      if (e.pt > CRAB.slam) crabToMove(e);
      break;
    case 'fan':
      // Frostfächer: nach der Warnung fegt die linke Schere einen Bogen aus Splittern von außen nach innen
      if (e.pt >= 0 && crabClawOn(e, 0)) {
        const want = Math.min(CRAB.fanN, Math.floor((e.pt / CRAB.fanT) * CRAB.fanN) + 1);
        const [cx, cy] = crabClawPos(e, 0);
        while (e.fanN < want) {
          const k = e.fanN / (CRAB.fanN - 1),
            a = Math.PI / 2 + CRAB.fanArc / 2 - k * CRAB.fanArc; // links unten nach rechts unten
          eShot(cx, cy, a, shotV * 1.05);
          eShot(cx, cy, a + 0.08, shotV * 0.8);
          e.fanN++;
        }
      }
      if (e.pt > CRAB.fanT + 0.3 || (e.pt >= 0 && !crabClawOn(e, 0))) crabToMove(e);
      break;
    case 'lwarn':
      // Zangenstoß angekündigt: sie richtet sich über dem Ziel aus, die Bahn glimmt (Zeichnen)
      e.x += clamp(e.lx - e.x, -260 * dt, 260 * dt);
      if (e.pt > CRAB.lungeWarn) {
        e.ph = 'lunge';
        e.pt = 0;
        sfx(sfxHas('dash') ? 'dash' : 'crack');
      }
      break;
    case 'lunge': {
      // Herabstoßen; wer getroffen wird, merkt sich die Krabbe (dann kein Fehlstoß)
      e.y = Math.min(e.ly, e.y + CRAB.lungeV * dt);
      for (const p of G.players) if (alive(p) && enDist2(e, p.x, p.y) < (e.r + 14) ** 2) e.lhit = 1;
      if (e.y >= e.ly) {
        e.pt = 0;
        sfx('crack');
        pfxNet('burst', e.x, e.y + 24, 1, '#bfefff');
        if (e.lhit) {
          e.ph = 'back'; // getroffen: sofort zurück
        } else {
          // Fehlstoß: Scheren stecken im Eis, Panzer klafft auf
          e.ph = 'lstuck';
          e.open = CRAB.lungeStuck;
          sfx('open');
        }
      }
      break;
    }
    case 'lstuck':
      if (e.pt > CRAB.lungeStuck) {
        e.ph = 'back';
        e.pt = 0;
      }
      break;
    case 'back':
    case 'climb':
      // Zurück nach oben (nach Zangenstoß bzw. Hervorbrechen)
      e.y -= (e.ph == 'back' ? CRAB.lungeBack : CRAB.climb) * dt;
      if (e.y <= e.ty) {
        e.y = e.ty;
        crabToMove(e);
      }
      break;
    case 'dig':
      // Taucht ins Eis (Zeichnen: sinkt und verblasst), dann läuft der Riss los
      if (e.pt > CRAB.dig) {
        e.ph = 'crack';
        e.pt = 0;
        e.hid = 1;
        e.ck = [[e.x, e.y]];
        e.cx = e.x;
        e.cy = e.y;
      }
      break;
    case 'crack': {
      // Rissjagd: die Spitze folgt dem nächsten Piloten mit begrenzter Wendigkeit
      const p = target(e.cx, e.cy),
        ty = clamp(p.y, 140, H - 150),
        a = Math.atan2(ty - e.cy, p.x - e.cx);
      const turn = Math.atan2(Math.sin(a - e.ca), Math.cos(a - e.ca)); // kürzester Winkel zum Ziel
      e.ca = e.ca == null ? a : e.ca + clamp(turn, -3 * dt, 3 * dt);
      const d = Math.hypot(p.x - e.cx, ty - e.cy);
      if (d > 8) {
        e.cx = clamp(e.cx + Math.cos(e.ca) * CRAB.crackV * dt, 90, W - 90);
        e.cy = clamp(e.cy + Math.sin(e.ca) * CRAB.crackV * dt, 120, H - 150);
      }
      const last = e.ck[e.ck.length - 1];
      if (Math.hypot(last[0] - e.cx, last[1] - e.cy) > 14) {
        e.ck.push([e.cx, e.cy]);
        if (e.ck.length > 40) e.ck.shift();
      }
      if (e.pt > CRAB.crackT || d < 20) {
        e.ph = 'cwarn';
        e.pt = 0;
        sfx('charge');
      }
      break;
    }
    case 'cwarn':
      // Der Riss steht still und glüht auf: gleich bricht sie hervor
      if (e.pt > CRAB.crackWarn) {
        e.ph = 'burst';
        e.pt = 0;
        e.hid = 0;
        e.x = e.cx;
        e.y = e.cy;
        e.ck = null;
        sfx('crack');
        sfx('boom');
        addShake(3);
        pfxNet('burst', e.x, e.y, 1.3, '#e8f8ff');
        ring(e.x, e.y, 10 + e.act * 2, shotV * 0.85, R(0, 1));
        crabPillars(e, 1);
      }
      break;
    case 'burst':
      // Kurz nach dem Hervorbrechen: Panzer klafft, sie steckt fest
      if (e.pt > 0.25) {
        e.ph = 'stuck';
        e.pt = 0;
        e.open = CRAB.stuck;
        sfx('open');
      }
      break;
    case 'stuck':
      if (e.pt > CRAB.stuck) {
        e.ph = 'climb';
        e.pt = 0;
      }
      break;
    case 'dwarn':
      // Krabbengang angekündigt: Beine scharren, sie duckt sich
      if (e.pt > CRAB.dashWarn) {
        e.ph = 'dash';
        e.pt = 0;
        e.dropT = 0;
        sfx(sfxHas('dash') ? 'dash' : 'crack');
      }
      break;
    case 'dash': {
      // Quer übers Feld; aus beiden Scheren rieseln Eissplitter nach unten
      e.x += e.dir * CRAB.dashV * dt;
      if ((e.dropT -= dt) <= 0) {
        e.dropT = CRAB.dashDrop;
        for (let s = 0; s < 2; s++) {
          const [cx, cy] = crabClawPos(e, s);
          if (G.eb.length < waveShotCap() + 10) eShot(cx, cy, Math.PI / 2 + R(-0.12, 0.12), shotV * 0.75);
        }
      }
      if ((e.dir > 0 && e.x > W - 100) || (e.dir < 0 && e.x < 100)) {
        e.x = clamp(e.x, 100, W - 100);
        e.ph = 'pant';
        e.pt = 0;
        e.open = CRAB.pant;
        sfx('open');
        pfxNet('burst', e.x, e.y + 10, 0.7, '#bfefff');
      }
      break;
    }
    case 'pant':
      if (e.pt > CRAB.pant) crabToMove(e);
      break;
    case 'stun':
      // Nach dem gesprengten Koop-Griff (js/coop.js): taumelt mit offenem Panzer
      if (e.pt > COOP_MINI.crab.stagger) crabToMove(e);
      break;
    default:
      crabToMove(e);
  }
  // Begleitung: alle 8 s zwei Splitterdrohnen (nicht, solange sie im Eis steckt)
  if ((e.callT -= dt) <= 0 && !e.hid) {
    e.callT = 8;
    for (const s of [-1, 1]) G.en.push(mkE('shard', { x: W / 2 + s * 260, y: -20, ty: R(90, 120), st: 0, t: 0 }));
  }
}

/* ---------- Gletscherkrabbe zeichnen (ändert keinen Zustand: Schatten und Boss-Bühne zeichnen sie mehrfach) ---------- */

/**
 * Krabbe mit abgesetzten Scheren: Leib ohne Scheren, darüber Arme und Scheren (rechte gespiegelt), dazu die
 * Warnungen der Angriffe als feste Pixel (auch bei "Klassisch") und bei "Modern" mit Licht.
 * x, y in Spielpixeln, S = altes Bild mit Scheren (Rückfall, falls die Teilbilder fehlen).
 */
function crabDraw(e, x, y, S, fl) {
  const open = e.open > 0,
    body = nestSpr(open ? 'en_crabBodyOpen' : 'en_crabBody');
  if (!body || !e.cl) {
    // Rückfall: altes Bild in einem Stück
    if (open) gxGlow(x, y + 2, 20, '#ff7a4a', 0.55 + 0.2 * Math.sin(tt * 8));
    spr(open ? nestSpr('en_crabOpen') : S, e.x, e.y, { sh: 8, fl });
    return;
  }
  const blink = ((tt * 14) | 0) % 2;
  // Eingraben: sinkt ein und verblasst
  const sinkK = e.ph == 'dig' ? clamp(e.pt / CRAB.dig, 0, 1) : 0,
    a = 1 - sinkK,
    sy = sinkK * 8;
  // Zangenstoß angekündigt: Bahn aus Eiskristallen bis zum Einschlag
  if (e.ph == 'lwarn') {
    const y1 = lx(e.ly) + 16;
    for (let yy = y + 20; yy < y1; yy += 6) {
      gxRect(snap(x - 14) - 1, snap(yy), 2, 2, '#e8f8ff', blink ? 0.9 : 0.5);
      gxRect(snap(x + 14) - 1, snap(yy), 2, 2, '#e8f8ff', blink ? 0.9 : 0.5);
    }
    gxRing(x, y1, 16, 7, '#e8f8ff', 0.6 + 0.3 * blink);
  }
  // Krabbengang angekündigt: Beine glühen auf
  if (e.ph == 'dwarn' && blink) for (const s of [-1, 1]) gxRing(x + s * 30, y + 2, 6, 4, '#ffffff', 0.8);
  if (e.ph == 'raise' && blink) gxGlow(x, y + 10, 22, '#ffffff', 0.5);
  if (open) gxGlow(x, y + 2, 20, '#ff7a4a', 0.55 + 0.2 * Math.sin(tt * 8));
  // Leib
  if (a < 1) gxImg(body.img, x - (body.w >> 1), y - (body.h >> 1) + sy, { a });
  else spr(body, e.x, e.y, { sh: 8, fl });
  // Arme und Scheren
  const spread = e.ph == 'raise' || e.ph == 'lwarn' || e.ph == 'dwarn' || (e.ph == 'fan' && e.pt < 0);
  for (let s = 0; s < 2; s++) {
    const sg = s ? 1 : -1,
      ax = x + sg * 11,
      ay = y + 7 + sy;
    if (!crabClawOn(e, s)) {
      // Stumpf; das nachwachsende Eis glimmt immer heller
      const k = e.re ? 1 - clamp(e.re[s] / CRAB.regrow, 0, 1) : 0;
      gxCircle(ax + sg * 3, ay + 3, 2.5, '#3a4a5e', a);
      gxCircle(ax + sg * 4, ay + 4, 1 + 3 * k, '#bfefff', (0.3 + 0.5 * k) * a);
      continue;
    }
    const [cxL, cyL] = crabClawPos(e, s),
      cx = lx(cxL),
      cy = lx(cyL) + sy,
      C = nestSpr(spread ? 'en_crabClawOpen' : 'en_crabClaw');
    gxLine(ax, ay, cx, cy - 4, 3, '#2c3a4c', a); // Arm aus erfrorenem Fleisch
    gxLine(ax, ay - 1, cx, cy - 5, 1, '#6f87a3', a * 0.8);
    // Warnung des Frostfächers an der linken Schere
    if (!s && e.ph == 'fan' && e.pt < 0) {
      gxRing(cx, cy, 10, 9, '#e8f8ff', blink ? 0.9 : 0.4);
      gxGlow(cx, cy, 16, '#bfefff', 0.6);
    }
    if (e.ph == 'lwarn') gxGlow(cx, cy, 12, '#ffffff', 0.5 * blink);
    if (a >= 1) gxImg(C.sh, cx - (C.w >> 1) + 5, cy - (C.h >> 1) + 8, { flip: !!s });
    gxImg(C.img, cx - (C.w >> 1), cy - (C.h >> 1), { flip: !!s, a });
    if ((e.cf && e.cf[s] > 0) || fl) gxImg(C.wh, cx - (C.w >> 1), cy - (C.h >> 1), { flip: !!s, a: 0.65 * a });
  }
}

/** Riss im Eis, der einen Piloten jagt; steht er still, glüht die Stelle des Hervorbrechens auf. */
function crabDrawCrack(e) {
  const pts = e.ck;
  for (let i = 1; i < pts.length; i++) {
    const k = i / pts.length,
      x0 = lx(pts[i - 1][0]),
      y0 = lx(pts[i - 1][1]),
      x1 = lx(pts[i][0]),
      y1 = lx(pts[i][1]);
    gxLine(x0, y0, x1, y1, 2, '#0e1622', 0.8); // dunkle Spalte
    gxLine(x0, y0 - 1, x1, y1 - 1, 1, '#bfefff', 0.25 + 0.55 * k); // Reif an der Kante, zur Spitze heller
  }
  const x = lx(e.cx),
    y = lx(e.cy);
  if (e.ph == 'cwarn') {
    // Gleich bricht sie hervor: Ring zieht sich zusammen, Eisbrocken heben sich
    const k = clamp(e.pt / CRAB.crackWarn, 0, 1),
      blink = ((tt * 16) | 0) % 2;
    gxRing(x, y, 34 - 18 * k, 22 - 12 * k, '#e8f8ff', 0.5 + 0.4 * blink);
    gxRing(x, y, 36, 24, '#bfefff', 0.3);
    for (let j = 0; j < 6; j++) {
      const an = (j / 6) * TAU + j;
      gxRect(snap(x + Math.cos(an) * 20) - 1, snap(y + Math.sin(an) * 13 - 3 * k) - 1, 2, 2, '#e8f8ff', 0.8);
    }
    gxGlow(x, y, 30, '#bfefff', 0.4 + 0.4 * k);
  } else {
    gxRect(snap(x) - 1, snap(y) - 1, 3, 3, '#e8f8ff', 0.9);
    gxGlow(x, y, 10, '#bfefff', 0.5);
  }
}

/** Zurück in die Grundphase. */
function crabToMove(e) {
  e.ph = 'move';
  e.pt = 0;
  e.hid = 0;
}

/**
 * Treffer an der Krabbe: Scheren nehmen Schaden (nur in Akt 1, danach ist ihr Eis zu dick), der Leib nur bei
 * offenem Panzer. true = Schuss verbraucht.
 */
function crabHit(e, bl) {
  if (!e.cl) return false;
  for (let s = 0; s < 2; s++) {
    if (!crabClawOn(e, s)) continue;
    const [cx, cy] = crabClawPos(e, s);
    if (Math.hypot(bl.x - cx, bl.y - cy) > CRAB.clawR + (bl.r || 4)) continue;
    if (e.act > 1) {
      clink(bl);
      return true;
    }
    e.cl[s] -= bl.d;
    e.cf[s] = 0.08; // Aufblitzen der getroffenen Schere
    sfx('hit');
    pfxNet('hit', bl.x, bl.y);
    if (e.cl[s] <= 0) crabClawBreak(e, s);
    return true;
  }
  if (e.open > 0) return false;
  clink(bl);
  return true;
}

/** Schere s bricht ab: Splitter, Panzer klafft auf (beide ab: lange). */
function crabClawBreak(e, s) {
  const [cx, cy] = crabClawPos(e, s);
  e.cl[s] = 0;
  e.re[s] = CRAB.regrow;
  explode(cx, cy, 18, '#bfefff', 0, 'rime');
  sfx('crack');
  sfx('open');
  const both = !crabClawOn(e, 1 - s);
  e.open = Math.max(e.open || 0, both ? CRAB.openBoth : CRAB.openBreak);
  // Ein laufender Angriff dieser Schere bricht ab
  if ((s == 0 && e.ph == 'fan') || (s == 1 && e.ph == 'lwarn')) crabToMove(e);
}

/**
 * Bot-Gefahr (tools/balance.mjs): die Stelle, an der die Krabbe gleich hervorbricht, und die Bahn des Zangenstoßes.
 */
function crabBotDanger(x, y) {
  let d = 0;
  for (const e of G.en) {
    if (e.k != 'crab' || e.dead) continue;
    if (e.ph == 'crack' || e.ph == 'cwarn') {
      const q = Math.hypot(x - e.cx, y - e.cy);
      if (q < 90) d += (90 - q) * 3000;
    }
    if ((e.ph == 'lwarn' || e.ph == 'lunge') && Math.abs(x - e.x) < 80 && y > e.y && y < e.ly + 50) d += 2e5;
  }
  return d;
}

/* ---------- Boss Kryokoloss ---------- */

BOSS_EXT.cryo = {
  /** Anlegen: Energie, Hitze 0, Kern zu, zwei Frostdüsen links und rechts als zerstörbare Teile. */
  mk(b) {
    const C = BOSS_CFG.cryo;
    b.hp = b.max = C.hp * b.hk;
    b.r = C.bodyR;
    b.heat = 0;
    b.thaw = 0; // Restzeit mit offenem Kern
    b.ice = []; // Eiszapfen { x, t, y0 }
    b.parts = [0, 1].map(i => ({ k: 'vent', x: W / 2, y: 0, r: 15, hp: C.ventHp * b.hk, max: C.ventHp * b.hk, alive: 1, re: 0, i, flash: 0 }));
  },

  /** Pro Bild: Bewegung, Hitze und Abkühlung, Kern auf/zu, Düsen nachwachsen lassen, Angriffe. */
  upd(b, dt) {
    const C = BOSS_CFG.cryo,
      vents = b.parts.filter(p => p.alive).length;
    b.x = W / 2 + C.sway * Math.sin(b.t * 0.32);
    for (const p of b.parts) {
      p.x = b.x + (p.i ? 1 : -1) * C.ventDx;
      p.y = b.y + C.ventDy;
      if (!p.alive && (p.re -= dt) <= 0) {
        p.alive = 1;
        p.hp = p.max;
        sfx('freeze');
      }
    }
    if (b.thaw > 0) {
      b.thaw -= dt;
      gauge(b, b.thaw);
      if (b.thaw <= 0) {
        // Friert wieder zu (hörbar, Frostwolke aus den Düsen)
        b.heat = 0;
        sfx('freeze');
        pfxNet('burst', b.x, b.y, 1, '#bfefff');
      }
    } else b.heat = Math.max(0, b.heat - C.heatDecay * (vents ? C.ventCool : 1) * dt);
    checkRage(b);
    updIcicles(b.ice, dt);

    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = (2.1 / Math.min(1.6, G.D)) * rageK(b);
    const m = pick(b.rage ? ['ice', 'ice', 'fan', 'web', 'ring'] : ['ice', 'fan', 'web', 'fan', 'ice']);
    if (m == 'ice') {
      // Eiszapfen über dem markierten Piloten (wechselt jedes Mal), dazu zufällige; wütend eine ganze Reihe
      nextLock(b);
      const t = lockTarget(b),
        xs = b.rage ? [t.x - 90, t.x, t.x + 90, R(100, W - 100)] : [t.x, R(100, W - 100)];
      for (const x of xs) b.ice.push({ x: clamp(x, 40, W - 40), t: 0, y0: b.y + 50 });
      sfx('charge');
    }
    if (m == 'fan') {
      const p = target(b.x, b.y),
        n = b.rage ? 7 : 5,
        y0 = b.y + 40,
        a = Math.atan2(p.y - y0, p.x - b.x);
      for (let j = 0; j < n; j++) eShot(b.x, y0, a + (j - (n - 1) / 2) * 0.15, ebs() * 0.9);
    }
    if (m == 'web')
      // Aus jeder heilen Düse ein Frostnetz auf einen Piloten (zu zweit auf beide verteilt)
      b.parts
        .filter(p => p.alive)
        .forEach((p, j) => {
          const q = G.players.filter(alive)[j % Math.max(1, G.players.filter(alive).length)];
          if (q) frostWeb(p.x, p.y + 10, q, 190);
        });
    if (m == 'ring') ring(b.x, b.y, 12, 110 + lvStep() * 10, b.t);
  },

  /**
   * Treffer: Bei offenem Kern zählt Schaden. Sonst heizt jeder Treffer auf den Panzer (Ladeschuss und
   * Verbundschuss stark, normale Schüsse schwach); ist er heiß genug, taut er auf. Der Körper selbst ist Eis.
   */
  hit(b, bl) {
    const C = BOSS_CFG.cryo,
      d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
    if (d2(b.x, b.y) < C.coreR ** 2) {
      if (b.thaw > 0) {
        b.hp -= bl.d;
        b.flash = 0.05;
        sfx('hit');
        pfxNet('bhit', bl.x, bl.y);
        if (b.hp <= 0) bossDie(b, bl.o);
        return 1;
      }
      const k = bl.k == 'C' ? C.charge : G.link && bl.m ? C.link : C.plain;
      b.heat += bl.d * k * (b.solo ? C.soloHeat : 1);
      pfxNet('clink', bl.x, bl.y);
      sfx(k > C.plain ? 'hit' : 'clink');
      if (b.heat >= C.heatMax) {
        const vents = b.parts.some(p => p.alive);
        b.thaw = C.thawTime * b.tw * (vents ? C.ventThaw : 1);
        b.heat = C.heatMax;
        addShake(3);
        sfx('thaw');
        pfxNet('burst', b.x, b.y, 1.4, '#ffb46a');
      }
      return 1;
    }
    if (Math.abs(bl.x - b.x) < C.coreR && bl.y > b.y) return 0; // Schusskanal zum Kern
    if (d2(b.x, b.y) < (b.r + 2) ** 2) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziel für Suchsporen und den Balance-Bot: immer der Kern (zu: Panzer heizen, offen: Schaden). */
  targets(b, t) {
    t.push({ x: b.x, y: b.y });
  },

  /** Zerstörte Frostdüse wächst nach einer Weile nach (solo später). */
  partDown(b, p) {
    if (p.k == 'vent') p.re = BOSS_CFG.cryo.ventRespawn * b.tw;
  },

  /** Zeichnen: Körper, Düsen mit Frostnebel, Kern unter dem Panzer, Hitzeglühen, Eiszapfen, Zielmarke. */
  draw(b) {
    const C = BOSS_CFG.cryo,
      fl = b.flash > 0 || rageBlink(b),
      x = lx(b.x),
      y = lx(b.y),
      hk = clamp(b.heat / C.heatMax, 0, 1);
    spr(SP.cryoBody, b.x, b.y, { sh: 12, fl });
    drawCryoFrost(b, x, y, hk);
    for (const p of b.parts) {
      const px = lx(p.x),
        py = lx(p.y);
      if (!p.alive) {
        gxCircle(px, py, 6, '#0b1824', 0.9);
        continue;
      }
      // Düse: dunkler Schlund mit weißem Frostnebel, pulsiert beim Nachkühlen
      gxCircle(px, py, 7, p.flash > 0 ? '#ffffff' : '#1d4a66');
      gxCircle(px, py, 4, '#dff6ff', 0.6 + 0.3 * Math.sin(tt * 5 + p.i));
      gxGlow(px, py + 4, 12, '#bfefff', 0.4);
    }
    // Kern: glüht rot-orange; offen voll sichtbar, sonst schimmert er durch den Panzer
    if (b.thaw > 0 || b.dying) {
      gxGlow(x, y, 26, '#ff7a4a', 0.6 + 0.2 * Math.sin(tt * 7));
      spr(SP.cryoCore, b.x, b.y, { fl });
      spr(SP.cryoShellThaw, b.x, b.y, {});
    } else {
      spr(SP.cryoCore, b.x, b.y, {});
      gxImg(SP.cryoShell.img, x - SP.cryoShell.w / 2, y - SP.cryoShell.h / 2, { a: 0.92 - hk * 0.35 });
      // Hitze: der Panzer glüht von innen, je heißer, desto stärker und schneller
      if (hk > 0.05) gxGlow(x, y, 14 + hk * 14, '#ffb46a', hk * (0.5 + 0.2 * Math.sin(tt * (6 + hk * 10))));
      if (hk > 0.6 && ((tt * 8) | 0) % 2) gxRect(x - 1, y + 10, 1, 2, '#bfefff', 0.9); // Tropfen
    }
    for (const c of b.ice) drawIcicle(c);
    if (b.ice.some(c => c.t < ICICLE_WARN) && !b.dying) reticle(lockTarget(b), ((tt * 6) | 0) % 2 ? '#dff6ff' : '#7fc8ff');
  }
};

/**
 * Bewegte Teile des Kryokolosses (ab v0.5.9, ändert keinen Zustand): eingefrorene Runen pulsieren kalt blau
 * (heizt man den Panzer auf, flackern sie unruhig), Glitzern wandert über die Spitzen der Eisnadeln, aus dem
 * Sehschlitz sinkt Frostatem in Schwaden nach vorn. Wütend glüht der Sehschlitz heller und atmet schneller.
 * X, Y Körpermitte in Spielpixeln, hk Hitze des Panzers 0..1.
 */
function drawCryoFrost(b, X, Y, hk) {
  const P = (u, v) => [X + u * 76, Y + v * 62], // Lage im ganzen Bild (152 × 124)
    sp = b.rage ? 1.7 : 1;
  // Runen: kalter Puls, bei Hitze flackernd
  CRYO_FROST.rune.forEach(([u, v], i) => {
    const [rx, ry] = P(u, v),
      a = 0.25 + 0.2 * Math.sin(tt * 1.6 * sp + i * 1.7) + (hk > 0.3 && ((tt * 14 + i) | 0) % 3 == 0 ? 0.2 : 0);
    gxGlow(rx, ry, 12, '#4fc8ff', a);
  });
  // Glitzern: ein kleiner Lichtstern springt reihum über die Nadelspitzen
  CRYO_FROST.tip.forEach(([u, v], i) => {
    const c = (tt * 0.9 + i * 0.37) % 1;
    if (c > 0.18) return;
    const [gx, gy] = P(u, v),
      k = Math.sin((c / 0.18) * Math.PI), // auf und ab
      L = 1 + k * 2;
    gxRect(snap(gx - L), snap(gy), L * 2 + 1, 1, '#ffffff', k);
    gxRect(snap(gx), snap(gy - L), 1, L * 2 + 1, '#ffffff', k);
    gxGlow(gx, gy, 6, '#dff6ff', 0.6 * k);
  });
  // Sehschlitz glüht (wütend heller) und atmet Frost: Schwaden sinken nach vorn und werden größer und blasser
  const [vx, vy] = P(CRYO_FROST.visor[0], CRYO_FROST.visor[1]);
  gxGlow(vx, vy, 9, b.rage ? '#ffffff' : '#8fe8ff', 0.45 + 0.15 * Math.sin(tt * 4 * sp));
  for (let j = 0; j < 6; j++) {
    const c = (tt * 0.55 * sp + j / 6) % 1,
      px = vx + Math.sin(j * 2.3 + c * 3) * (3 + c * 10),
      py = vy + 3 + c * 26;
    gxGlow(px, py, 4 + c * 9, '#dff6ff', 0.4 * (1 - c));
    gxRect(snap(px), snap(py), 1, 1, '#ffffff', 0.7 * (1 - c)); // Eiskristall im Atem
  }
}

/* ---------- Bonus-Etappe Polarlicht-Ritt ---------- */

/**
 * Bänder aus Polarlicht ziehen gewellt über die Ebene. Wer darin fliegt, sammelt laufend Credits; zu zweit
 * gibt es einen Zuschlag, solange beide im selben Band sind. Dazwischen stürzen Kometensplitter aus der Tiefe
 * (dunkler Schatten am Landepunkt). Ohne Waffen.
 */
const AURORA_TICK = 0.25, // Sekunden je Gutschrift
  AURORA_W = 70; // Dicke eines Bandes (logische Pixel)
/** Mitte eines Bandes o an der Stelle x (Wellenlinie, zieht nach unten). */
const auroraY = (o, x) => o.y + o.amp * Math.sin(x * o.f + o.ph);

BONUS_GAMES.aurora = {
  name: 'Polarlicht-Ritt',
  hint1: 'Fliege im Polarlicht · Weiche den Splittern aus',
  hint2: 'Fliegt im Polarlicht · Zusammen im selben Band zählt doppelt',
  fire: false,
  tilt: 0.6,
  start(bo) {
    bo.bandT = 1; // Zeit bis zum nächsten Band
    bo.tick = 0;
  },
  update(bo, dt) {
    const prog = bonusProgress(bo);
    // Bänder: alle 4,5 s eines, gegen Ende etwas schmaler und schneller
    bo.bandT -= dt;
    if (bonusSpawning(bo) && bo.bandT <= 0) {
      bo.bandT = 4.5 - prog * 1.2;
      bo.it.push({ k: 'band', y: -60, amp: R(40, 110), f: R(0.005, 0.011), ph: R(0, TAU), vy: 70 + prog * 40, hue: R(0, 1) });
    }
    // Kometensplitter aus der Tiefe
    bo.spawn -= dt;
    if (bonusSpawning(bo) && bo.spawn <= 0) {
      bo.spawn = 1.1 - prog * 0.45;
      const live = G.players.filter(alive),
        aim = live.length && Math.random() < 0.45 ? pick(live) : null;
      bo.it.push({
        k: 'chunk',
        x: aim ? aim.x + R(-40, 40) : R(40, W - 40),
        y: aim ? clamp(aim.y + R(-40, 40), 120, H - 40) : R(140, H - 40),
        z: BONUS_Z,
        v: BONUS_Z / (1.7 - prog * 0.35),
        size: R(30, 46)
      });
    }
    // Gutschrift alle AURORA_TICK Sekunden: solo 3 im Band, zu zweit je 2 und +2, wenn beide im selben Band sind
    bo.tick += dt;
    const bands = bo.it.filter(o => o.k == 'band' && o.y > 0 && o.y < H);
    if (bo.tick >= AURORA_TICK) {
      bo.tick -= AURORA_TICK;
      if (bands.length) bo.max += G.n > 1 ? 6 : 3;
      const live = G.players.filter(p => alive(p) && !(p.stun > 0)),
        inBand = p => bands.find(o => Math.abs(p.y - auroraY(o, p.x)) < AURORA_W / 2);
      let gain = 0;
      for (const p of live) if (inBand(p)) gain += G.n > 1 ? 2 : 3;
      if (live.length == 2 && inBand(live[0]) && inBand(live[0]) == inBand(live[1])) gain += 2;
      if (gain) {
        bo.cash += gain;
        if (Math.random() < 0.25) sfx('coin');
      }
    }
    for (const o of bo.it) {
      if (o.k == 'band') {
        o.y += o.vy * dt;
        if (o.y - o.amp > H + 60) o.dead = 1;
      } else {
        o.z -= o.v * dt;
        if (o.z <= 0) {
          o.dead = 1;
          explode(o.x, o.y, 12, '#bfefff');
          sfx('crack');
          for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
        }
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    for (const o of bo.it) {
      if (o.k == 'band' && !front) {
        // Band aus senkrechten Lichtfäden in Grün, Türkis und Violett, die sanft flackern
        const c1 = o.hue < 0.5 ? '#7affc0' : '#9fd8ff',
          c2 = o.hue < 0.5 ? '#b08aff' : '#7affc0';
        for (let x = 0; x <= W; x += 12) {
          const yc = auroraY(o, x),
            sh = 0.5 + 0.5 * Math.sin(tt * 3 + x * 0.05 + o.ph),
            top = lx(yc - AURORA_W / 2),
            bot = lx(yc + AURORA_W / 2);
          gxLine(lx(x), top, lx(x), bot, 3, x % 24 ? c1 : c2, 0.12 + sh * 0.14, true);
        }
        for (let x = 0; x < W; x += 24) gxGlowLine(lx(x), lx(auroraY(o, x)), lx(x + 24), lx(auroraY(o, x + 24)), 10, c1, 0.18);
      } else if (o.k == 'chunk') {
        const near = 1 - o.z / BONUS_Z;
        if (!front) {
          const r = (o.size / 2) * (0.5 + 0.5 * near) * 0.85;
          gxCircle(lx(o.x), lx(o.y), r, '#000000', 0.15 + near * 0.35);
          if (o.z < 30 && ((tt * 12) | 0) % 2) gxRing(lx(o.x), lx(o.y), r + 2, (r + 2) * 0.7, '#dff6ff', 0.6);
        }
        if (front == o.z < 25) bonusImg(SP.en_comet.img, o.x, o.y, o.z, o.size);
      }
    }
    // Schiffe im Band funkeln
    if (!front)
      for (const p of G.players)
        if (alive(p) && bo.it.some(o => o.k == 'band' && Math.abs(p.y - auroraY(o, p.x)) < AURORA_W / 2))
          gxGlow(lx(p.x), lx(p.y), 14, '#7affc0', 0.3 + 0.15 * Math.sin(tt * 10));
  }
};
