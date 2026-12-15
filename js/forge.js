/* Biostorm · Sektor Glutschmiede (ab v0.4.13): Flug über einen Lavamond mit verlassenen Alien-Schmieden.

   Dritte Wahl auf Ebene 1 der Sternenkarte neben Tiefenschlund und Frostschweif (LV[6], Thema 'forge', js/core.js).
   Inhalt wie bei den übrigen Sektoren:
   - vier eigene Gegner: Schlackenkäfer (zäh, platzen in Glutbrocken), Funkenwerfer (Funkenfontänen, die im Bogen
     zurückfallen), Lavaschlangen (springen nach glühender Vorwarnung im Bogen aus dem Lavaboden), Hammerdrohnen
     (schweben über einem Piloten, blinken und stoßen senkrecht herab)
   - Ereignis Lavaflut: Lava steigt von unten ins Bild, bleibt brodelnd stehen und sinkt wieder
   - zweites Ereignis Ascheregen (über EV2 in js/events.js gestartet): Dunst nimmt die Sicht von oben, glühende
     Ascheklumpen fallen senkrecht
   - Mini-Boss Feuerwalze: ab v0.6.12 in js/roller.js (Walzgang, Doppelguss, Durchgehen; Bremsklötze als Pflicht)
   - Boss Ambossfürst: weißglühend und unverwundbar. An beiden Wänden sitzen Kühlventile; ein zerschossenes Ventil
     bläst einen Dampfstrahl quer über das Feld. Schwenkt der Fürst durch den Dampf, kühlt er ab, bis die Panzerung
     abgeschreckt aufreißt und der Kern offenliegt. Zu zweit nimmt jeder ein Ventil, allein bläst jeder Strahl länger.
     Keine Text-Hinweise: Glühen, Dampf, Zischen.
   - Bonus-Etappe Glutlauf (BONUS_GAMES.glowrun)
   Anbindung über SEC_EXT (js/sector.js) und BOSS_EXT (js/boss.js); Sprites kommen aus js/sectorart.js
   (Grafik-Thread), hier gibt es nur einfache Platzhalter, falls dort einer fehlt. */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  slag: { r: 15, hp: 9, val: 14, pts: 350, drop: 0.07 },
  ember: { r: 6, hp: 1, val: 1, pts: 30, drop: 0, fixedHp: true },
  sparker: { r: 13, hp: 6, val: 12, pts: 300, drop: 0.06 },
  magma: { r: 12, hp: 5, val: 12, pts: 300, drop: 0.05 },
  mseg: { r: 9, hp: 2, val: 2, pts: 60, drop: 0 },
  hammer: { r: 14, hp: 7, val: 14, pts: 350, drop: 0.07 },
  roller: { r: 48, hp: 52, val: 120, pts: 3000, drop: 1 }
});
for (const k of ['slag', 'sparker', 'hammer']) ELITE_OK.add(k);
/**
 * Halbe Länge (Logikpixel) der Trefferstrecke der Feuerwalze: Ihr Trefferkörper ist eine liegende Kapsel (enDist2 in
 * js/main.js) mit Radius r um die Strecke ±ROLLER_HX, damit Schüsse die Räder an den Enden der breiten Walze erreichen.
 */
const ROLLER_HX = 22;

/** Schwerkraft für Funken, Glutbrocken und Lavaschlangen (px/s²). */
const FORGE_G = 520;
/** Lavaschlange: Vorwarnzeit am Boden (s), Sprungtempo nach oben (px/s), Zahl der Körperglieder, Abstand in Sekunden. */
const MAGMA_WARN = 1,
  MAGMA_JUMP = 640,
  MAGMA_SEGS = 5,
  MAGMA_LAG = 0.07;
/** Hammerdrohne: Zeit über dem Ziel (s), Vorwarnung (s), Sturztempo (px/s). */
const HAMMER_TRACK = 2.2,
  HAMMER_WARN = 0.6,
  HAMMER_DIVE = 720;
/** Lavaflut: Dauer (s), höchster Stand über dem unteren Rand (px), Schaden je Sekunde in der Lava. */
const LAVA_DUR = 14,
  LAVA_TOP = 150,
  LAVA_DPS = 40;
/** Ascheregen: Takt der Ascheklumpen (s), Fallgeschwindigkeit (px/s), Schaden, wie weit der Dunst von oben reicht. */
const ASH_T = 0.42,
  ASH_FALL = 230,
  ASH_DMG = 14,
  ASH_HAZE = 0.62;

/* ---------- Platzhalter-Sprites (die richtigen kommen aus js/sectorart.js bzw. assets/) ---------- */

/** Legt ein Sprite nur an, wenn es noch keins gibt (der Grafik-Thread oder eine PNG haben Vorrang). */
function forgeSpr(key, w, h, fn) {
  if (!SP[key]) SP[key] = mkSpr(w, h, fn);
}
/** Platzhalter für alle Glutschmiede-Sprites: dunkle Schlacke mit glühenden Adern. */
function forgeFallbackSprites() {
  const crust = RAMP.crust,
    fire = RAMP.fire,
    dark = RAMP.steel2,
    vein = (u, v, s) => Math.abs(vnoise(u * s + 3, v * s) - 0.5) < 0.06; // schmale Glutadern
  forgeSpr('en_slag', 18, 16, (u, v) =>
    Pt(ell(u, v, 0, 0.05, 0.95, 0.85, 9) * (0.8 + 0.3 * vnoise(u * 4, v * 4)), vein(u, v, 3) ? fire : dark)
  );
  forgeSpr('en_ember', 6, 6, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 4), fire, { t: 1 }));
  forgeSpr('en_sparker', 16, 16, (u, v) =>
    Math.hypot(u, v + 0.3) < 0.3 ? Pt(5, fire, { t: 1 }) : Pt(ell(u, v, 0, 0.1, 0.8, 0.75, 7), crust)
  );
  forgeSpr('en_magma', 14, 14, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.9, 7), v > 0.3 ? RAMP.red : fire));
  forgeSpr('en_magmaSeg', 10, 10, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 5), vein(u, v, 2) ? fire : RAMP.red));
  forgeSpr('en_hammer', 18, 18, (u, v) =>
    Math.abs(u) < 0.7 && v > 0.25 ? Pt(8 - Math.abs(u) * 4, RAMP.metal) : Pt(ell(u, v, 0, -0.2, 0.7, 0.55, 7), crust)
  );
  const roller = open => (u, v) => {
    if (Math.abs(v) > 0.85) return null;
    const ring = Math.abs(((u * 4 + 8) % 1) - 0.5) < 0.12; // Panzerringe quer zur Rollrichtung
    if (open && Math.abs(v) < 0.18) return { h: 6, c: Math.abs(v) < 0.08 ? '#fff4c8' : '#ff9a3a' };
    return Pt((1 - v * v) * 10, ring ? RAMP.metal : dark);
  };
  forgeSpr('en_roller', 64, 28, roller(0));
  forgeSpr('en_rollerOpen', 64, 28, roller(1));
  forgeSpr('anvBody', 128, 96, (u, v) => {
    if (Math.hypot(u, v + 0.02) < 0.32) return null; // Mulde für Panzer und Kern
    const h = ell(u, v, 0, 0, 0.98, 0.9, 16) * (0.75 + 0.35 * vnoise(u * 5 + 1, v * 5));
    return Pt(h, vein(u, v, 4) ? fire : v > 0.4 ? crust : dark);
  });
  forgeSpr('anvArmor', 48, 40, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 9), fire, { t: 1 }));
  forgeSpr('anvArmorCool', 48, 40, (u, v) =>
    Math.hypot(u, v) < 0.5 || vein(u, v, 5) ? null : Pt(ell(u, v, 0, 0, 0.95, 0.95, 7), dark)
  );
  forgeSpr('anvCore', 24, 24, (u, v) => {
    const r = Math.hypot(u, v);
    return r < 0.9 ? { h: 6, c: r < 0.35 ? '#e8fbff' : r < 0.65 ? '#7fe0ff' : '#2a6a9a' } : null;
  });
  forgeSpr('anvHammer', 40, 24, (u, v) =>
    u > 0.35 ? Pt(ell(u, v, 0.68, 0, 0.32, 0.95, 9), RAMP.metal) : Math.abs(v) < 0.25 ? Pt(4, dark) : null
  );
  const valve = open => (u, v) => {
    const r = Math.hypot(u, v);
    if (r > 0.95) return null;
    if (r < 0.4) return open ? { h: 3, c: '#f2faff' } : Pt(5, RAMP.metal);
    return Pt(6 - r * 3, Math.abs(Math.atan2(v, u) % 1.57) < 0.3 ? RAMP.hazard : RAMP.metal);
  };
  forgeSpr('anvValve', 16, 16, valve(0));
  forgeSpr('anvValveOpen', 16, 16, valve(1));
  forgeSpr('rockF', 24, 24, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 9) * (0.8 + 0.4 * vnoise(u * 4 + 5, v * 4)), vein(u, v, 3) ? fire : dark));
  forgeSpr('rockXLF', 48, 48, (u, v) =>
    Pt(ell(u, v, 0, 0, 0.96, 0.94, 14) * (0.7 + 0.45 * vnoise(u * 5 + 5, v * 5)), vein(u, v, 4) ? fire : dark)
  );
  forgeSpr('crateforge', 16, 16, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 6), Math.abs(u) < 0.2 || Math.abs(v) < 0.2 ? fire : crust, { t: 1 }));
  forgeSpr('gateforge', 16, 16, (u, v) => {
    const h = (1 - Math.abs(u) * 0.8) * 8 - Math.abs(v) * 2;
    return h > 0 && Math.abs(v) < 0.9 ? Pt(h, Math.abs(u) < 0.15 ? fire : dark) : null;
  });
}
forgeFallbackSprites();

/* Farben und Material des Themas in den gemeinsamen Tabellen (Abschuss, Kapseln, Partikel) */
KILL_COL.forge = '#ffb070';
CRATE_COL.forge = '#ff9a3a';
ROCK_KEY.forge = 'F';
PFX_MAT.forge = { debris: SP.debrisF ? 'debrisF' : 'debrisM', smoke: '#5a4a44', spark: '#ffc24a', drop: '#ff6a2a' };

/* ---------- Helfer ---------- */

/**
 * Funken und Glutbrocken mit Schwerkraft: gegnerische Kugeln mit Feld g fallen im Bogen
 * (die Bewegung selbst macht main.js, hier kommt nur die Beschleunigung dazu).
 */
function forgeGravity(dt) {
  for (const b of G.eb) if (b.g) b.vy += b.g * dt;
}
/** Funke als gegnerische Kugel mit Schwerkraft (fällt im Bogen zurück). */
function forgeSpark(x, y, vx, vy) {
  G.eb.push({ x, y, vx, vy, g: FORGE_G * 0.7 });
}
/** Höhe der Lavaflut (px über dem unteren Rand) an der Stelle x, mit brodelnden Wellen. */
function lavaLevel(ev, x) {
  const rise = clamp(ev.t / 3, 0, 1) * clamp((ev.dur - ev.t) / 3, 0, 1);
  return rise * (LAVA_TOP + 10 * Math.sin(x * 0.02 + ev.t * 2) + 6 * Math.sin(x * 0.053 - ev.t * 3));
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Wellen der Glutschmiede-Arten erzeugen (Einträge im Wellenskript WAVES[6], js/game.js). */
  spawn(k, o, side, big) {
    switch (k) {
      case 'slag':
        // Schlackenkäfer: einzeln oder zu zweit, schwer und langsam
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('slag', { x: wavePos(o), y: -30 - i * 70, t: R(0, 3), fireT: 1.5 + i }));
        return true;
      case 'sparker':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('sparker', { x: wavePos(o), y: -30 - i * 60, ty: R(80, 160), t: 0, fireT: 1.2 + i * 0.8, tel: 0 }));
        return true;
      case 'magma': {
        // Lavaschlange: glühende Stelle am Boden, dann Sprung im Bogen quer nach oben
        const n = 1 + big;
        for (let i = 0; i < n; i++) {
          const x0 = clamp(wavePos(o) + (i - (n - 1) / 2) * 160, 120, W - 120),
            vx = (x0 < W / 2 ? 1 : -1) * R(40, 80),
            id = Math.random();
          // Kopf und Glieder rechnen ihre Bahn aus denselben Werten (keine Verweise zwischen Objekten)
          for (let j = 0; j <= MAGMA_SEGS; j++)
            G.en.push(mkE(j ? 'mseg' : 'magma', { x: x0, y: H + 40, x0, vx, t: -MAGMA_WARN - i * 0.5 - j * MAGMA_LAG, j, id, hid: 1 }));
        }
        sfx('warn');
        return true;
      }
      case 'hammer':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('hammer', { x: wavePos(o), y: -30, t: -i * 1.2, st: 0, pt: 0, ty: R(60, 90), slams: 0 }));
        return true;
    }
    return false;
  },

  /** Verhalten pro Bild. */
  upd(e, dt) {
    const D = bal().fire;
    switch (e.k) {
      case 'slag':
        // Kriecht langsam herab, pendelt etwas und spuckt ab und zu einen Funkenbogen
        e.t += dt;
        e.y += 44 * dt;
        e.x = clamp(e.x + Math.sin(e.t * 0.8) * 22 * dt, 60, W - 60);
        if ((e.fireT -= dt) <= 0) {
          e.fireT = 2.8 / D + 0.6;
          if (waveMayFire(e, 2)) for (const s of [-1, 1]) forgeSpark(e.x, e.y + 6, s * R(50, 90), R(-180, -120));
        }
        if (e.y > H + 30) e.dead = 1;
        return true;
      case 'ember':
        e.t += dt;
        e.vy += FORGE_G * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.t > 5 || e.y > H + 20) e.dead = 1;
        return true;
      case 'sparker':
        e.t += dt;
        if (e.t > 13) e.y += 110 * dt;
        else e.y += (e.ty - e.y) * Math.min(1, dt * 1.3);
        e.x = clamp(e.x + Math.sin(e.t * 0.7) * 26 * dt, 70, W - 70);
        if (e.tel > 0) {
          // Vorwarnung: die Düse glüht auf, dann sprüht eine Fontäne aus fünf Funken, die im Bogen fallen
          if ((e.tel -= dt) <= 0 && waveMayFire(e, 5)) {
            for (let j = 0; j < 5; j++) forgeSpark(e.x, e.y - 6, (j - 2) * 55 + R(-10, 10), R(-260, -200));
            sfx('eshot');
          }
        } else if ((e.fireT -= dt) <= 0 && e.t < 13 && e.y > 40) {
          e.fireT = 3.2 / D + 0.8;
          e.tel = 0.5;
        }
        if (e.y > H + 40) e.dead = 1;
        return true;
      case 'magma':
      case 'mseg': {
        // Bahn im Bogen: Start am unteren Rand, Sprung nach oben, Schwerkraft zieht zurück
        e.t += dt;
        if (e.t < 0) return true; // Kopf: Vorwarnung, Glieder: warten auf ihren Platz in der Kette
        const t = e.t;
        e.hid = 0;
        e.x = e.x0 + e.vx * t;
        e.y = H + 30 - MAGMA_JUMP * t + 0.5 * FORGE_G * t * t;
        if (e.j == 0 && !e.spat && t > MAGMA_JUMP / FORGE_G) {
          // Am höchsten Punkt spuckt der Kopf einen Funken nach unten zum nächsten Piloten
          e.spat = 1;
          waveAim(e, 0);
        }
        if (t > 0.5 && e.y > H + 40) e.dead = 1;
        return true;
      }
      case 'hammer':
        updHammer(e, dt);
        return true;
    }
    return false;
  },

  /** Schlackenkäfer platzt in vier Glutbrocken, die nach oben spritzen und zurückfallen. */
  kill(e) {
    if (e.k == 'hammer') sfx('crack');
    if (e.k != 'slag') return;
    sfx('crack');
    for (let j = 0; j < 4; j++)
      G.en.push(mkE('ember', { x: e.x, y: e.y, vx: (j - 1.5) * 50 + R(-15, 15), vy: R(-260, -180), t: 0 }));
  },

  /** Zeichnen der Glutschmiede-Gegner. */
  draw(e) {
    const fl = e.flash > 0,
      x = lx(e.x),
      y = lx(e.y);
    switch (e.k) {
      case 'slag':
        gxGlow(x, y + 2, 12, '#ff6a2a', 0.3 + 0.15 * Math.sin(tt * 4 + e.x));
        spr(nestSpr('en_slag'), e.x, e.y, { sh: 6, fl }); // Schmiededämonen-Variante (js/smeltart.js)
        return true;
      case 'ember':
        gxGlow(x, y, 6, '#ffb070', 0.6);
        spr(SP.en_ember, e.x, e.y, { fl });
        return true;
      case 'sparker':
        if (e.tel > 0) gxGlow(x, y - 4, 14, '#ffc24a', 0.8);
        spr(nestSpr('en_sparker'), e.x, e.y, { sh: 6, fl });
        return true;
      case 'magma':
      case 'mseg':
        // (Die Vorwarnung zeichnet above(), solange die Schlange noch versteckt ist)
        gxGlow(x, y, e.k == 'magma' ? 12 : 8, '#ff6a2a', 0.45);
        spr(nestSpr(e.k == 'magma' ? 'en_magma' : 'en_magmaSeg'), e.x, e.y, { sh: 4, fl });
        smeltFx(e, x, y);
        return true;
      case 'hammer':
        if (e.st == 1 && ((tt * 14) | 0) % 2) gxGlow(x, y, 16, '#ffffff', 0.7);
        if (e.st == 1) for (let yy = y + 12; yy < LH; yy += 8) gxRect(snap(x), yy, 0.5, 3, '#ffc24a', 0.4);
        if (e.st == 2) gxLine(x, y - 14, x, y - 30, 3, '#ffb070', 0.35);
        spr(nestSpr('en_hammer'), e.x, e.y, { sh: 6, fl });
        return true;
    }
    return false;
  },

  /** Ereignis Lavaflut (Wellenskript-Eintrag "event"). */
  startEvent(th) {
    if (th != 'forge') return false;
    G.ev = { k: 'lava', ext: 1, t: 0, n: 0, next: 0.6, dur: LAVA_DUR, hurt0: statsFor().hurt };
    fText(W / 2, H / 2 - 60, 'Lavaflut', '#ff9a3a');
    sfx(sfxHas('magma') ? 'magma' : 'warn');
    return true;
  },
  /** Lavaflut und Ascheregen pro Bild. */
  updEvent(ev, dt) {
    if (ev.k == 'lava') {
      ev.t += dt;
      for (const p of G.players) {
        if (!alive(p)) continue;
        // In der Lava brennt der Schild weg (ohne Unverwundbarkeitspause, wie im Auge des Gasstrudels)
        if (p.y > H - lavaLevel(ev, p.x) - 4) hurt(p, LAVA_DPS * dt * 2, 1);
      }
      // Blasen platzen und werfen einzelne Funken
      if ((ev.next -= dt) <= 0) {
        ev.next = R(0.4, 0.8);
        const x = R(80, W - 80),
          top = H - lavaLevel(ev, x);
        if (lavaLevel(ev, x) > 40 && G.eb.length < waveShotCap()) forgeSpark(x, top, R(-40, 40), R(-280, -200));
      }
      if (ev.t > ev.dur) {
        // Ohne Treffer überstanden: Abzeichen "Feuerfest"
        if (statsFor().hurt == ev.hurt0 && G.players.some(alive)) badgeGet('fireproof');
        G.ev = null;
      }
      return true;
    }
    if (ev.k == 'ash') {
      ev.t += dt;
      if ((ev.next -= dt) <= 0 && ev.t < ev.dur - 1) {
        // Jeder zweite Klumpen fällt über einem Piloten, die übrigen irgendwo
        ev.next = ASH_T;
        ev.n++;
        const p = ev.n % 2 ? target(W / 2, H) : null,
          x = p && p.i !== undefined ? p.x + R(-30, 30) : R(80, W - 80);
        ev.fl.push({ x: clamp(x, 40, W - 40), y: -20, vx: R(-15, 15), vy: ASH_FALL, r: 8, a: R(0, TAU) }); // vy, r: für den Balance-Bot
      }
      for (const c of ev.fl) {
        c.y += c.vy * dt;
        c.x += c.vx * dt + Math.sin(ev.t * 2 + c.a) * 12 * dt;
        for (const p of G.players)
          if (!c.hit && alive(p) && Math.hypot(p.x - c.x, p.y - c.y) < 14) {
            hurt(p, ASH_DMG);
            c.hit = 1;
            pfxNet('burst', c.x, c.y, 0.4, '#ffb070');
          }
        if (c.y > H + 20) c.dead = 1;
      }
      ev.fl = ev.fl.filter(c => !c.dead && !c.hit);
      if (ev.t > ev.dur && !ev.fl.length) G.ev = null;
      return true;
    }
    return false;
  },

  /** Funkenbögen fallen (die Feuerwalze steht ab v0.6.12 in js/roller.js). */
  update(dt) {
    if (PAL.th != 'forge' && !(G.boss && G.boss.k == 'anvil')) return;
    forgeGravity(dt);
  },

  /** Unter allem: glühender Boden der Lavaflut. */
  below() {
    const ev = G.ev;
    if (!ev || ev.k != 'lava') return;
    // Hitzeschein am unteren Rand, schon bevor die Lava sichtbar steigt
    const k = clamp(Math.min(ev.t, ev.dur - ev.t) / 2, 0, 1);
    gxGradRect('v', 0, LH * 0.5, LW, LH * 0.5, [[0, 'rgba(255,90,30,0)'], [1, '#ff5a1e']], 0.25 * k);
  },

  /** Über allem: Lavaflut, Ascheregen und Feuersäulen. */
  above() {
    for (const e of G.en) if (e.k == 'magma' && e.t < 0 && e.t > -MAGMA_WARN) drawMagmaWarn(e);
    const ev = G.ev;
    if (ev && ev.k == 'lava') drawLava(ev);
    if (ev && ev.k == 'ash') drawAsh(ev);
  }
});

/* Zweites Ereignis der Glutschmiede (Start über startEvent2 in js/events.js) */
EV2.forge = { k: 'ash', name: 'Ascheregen', col: '#c8a890', sfx: 'gust' };

/** Ist ein Klang vorhanden? (neue SFX liefert der Grafik-Thread; bis dahin ein vorhandener Ersatz) */
function sfxHas(n) {
  return typeof SFX != 'undefined' && !!SFX[n];
}

/** Vorwarnung der Lavaschlange: glühender, wachsender Fleck am unteren Rand, wo sie gleich herausspringt. */
function drawMagmaWarn(e) {
  const k = 1 + e.t / MAGMA_WARN,
    x = lx(e.x0);
  gxGlow(x, LH - 4, 10 + k * 14, '#ff6a2a', 0.4 + k * 0.5);
  if (((tt * 12) | 0) % 2) gxRing(x, LH - 6, 6 + k * 6, 3, '#ffc24a', 0.8);
}

/* ---------- Gegner: Hammerdrohne ---------- */

/**
 * Hammerdrohne: fliegt ein, folgt HAMMER_TRACK Sekunden einem Piloten in sicherer Höhe, blinkt HAMMER_WARN Sekunden
 * mit Fallinie und stößt dann senkrecht bis zum unteren Rand. Unten ein kurzer Funkenring, dann steigt sie wieder auf.
 * Nach zwei Stößen fliegt sie nach oben davon.
 */
function updHammer(e, dt) {
  e.t += dt;
  if (e.t < 0) return;
  e.pt += dt;
  if (e.st == 0) {
    // Folgen: über dem Ziel schweben
    e.y += (e.ty - e.y) * Math.min(1, dt * 2);
    const p = target(e.x, e.y);
    e.x += clamp(p.x - e.x, -150 * dt, 150 * dt);
    if (e.pt > HAMMER_TRACK) {
      e.st = 1;
      e.pt = 0;
      sfx('charge');
    }
  } else if (e.st == 1) {
    if (e.pt > HAMMER_WARN) {
      e.st = 2;
      e.pt = 0;
    }
  } else if (e.st == 2) {
    e.y += HAMMER_DIVE * dt;
    if (e.y > H - 30) {
      e.y = H - 30;
      e.st = 3;
      e.pt = 0;
      e.slams++;
      sfx(sfxHas('anvil') ? 'anvil' : 'boom');
      pfxNet('burst', e.x, e.y, 0.8, '#ffb070');
      if (waveMayFire({ x: e.x, y: H * 0.5 }, 6)) for (let j = 0; j < 6; j++) eShot(e.x, e.y - 6, Math.PI + (j / 5) * Math.PI, waveShotSpeed() * 0.8);
    }
  } else {
    // Wieder aufsteigen; nach zwei Stößen davonfliegen
    e.y -= 200 * dt;
    if (e.slams >= 2) {
      if (e.y < -40) e.dead = 1;
    } else if (e.y <= e.ty) {
      e.st = 0;
      e.pt = 0;
    }
  }
}

/* Mini-Boss Feuerwalze: ab v0.6.12 in js/roller.js (drei Phasen, Bremsklötze als Pflicht). */

/* ---------- Ereignisse zeichnen ---------- */

/** Lavaflut: glühende Oberfläche mit Wellen, dunkle Krusten, darunter gelb-rote Glut. */
function drawLava(ev) {
  const step = 8;
  for (let x = 0; x < W; x += step) {
    const h = lavaLevel(ev, x + step / 2);
    if (h < 1) continue;
    const top = lx(H - h),
      xx = lx(x);
    gxGradRect('v', xx, top, lx(step) + 0.5, LH - top, [[0, '#ffc24a'], [0.15, '#ff6a2a'], [1, '#6b1d10']], 0.92);
    // Krusten treiben auf der Oberfläche
    if (hash(x / step, ((ev.t * 0.5) | 0) + 7) > 0.8) gxRect(xx, top + 2, lx(step) - 1, 2, '#2a0d0a', 0.8);
    gxRect(xx, top, lx(step) + 0.5, 1, '#fff4c8', 0.7);
  }
  gxGlow(LW / 2, LH - lx(lavaLevel(ev, W / 2)), 120, '#ff6a2a', 0.25);
}
/** Ascheregen: grauer Dunst von oben (nimmt Sicht), treibende Flocken und glühende Klumpen. */
function drawAsh(ev) {
  const k = evFade(ev);
  gxGradRect('v', 0, 0, LW, LH * ASH_HAZE, [[0, '#2a221e'], [0.75, 'rgba(42,34,30,0.6)'], [1, 'rgba(42,34,30,0)']], 0.85 * k);
  for (let i = 0; i < 50; i++) {
    const sp = 25 + hash(i, 11) * 40,
      x = (hash(i, 13) * LW + Math.sin(tt * 0.7 + i) * 8) % LW,
      y = (hash(i, 17) * LH + tt * sp) % LH;
    gxRect(snap(x), snap(y), 1, 1, '#9a8a80', 0.55 * k);
  }
  for (const c of ev.fl) {
    const x = lx(c.x),
      y = lx(c.y);
    gxLine(x, y - 10, x, y - 2, 1.5, '#ff6a2a', 0.4);
    gxCircle(x, y, 3, '#ffb070', 0.95);
    gxCircle(x, y, 1.5, '#fff4c8');
    gxGlow(x, y, 9, '#ff6a2a', 0.6);
  }
}

/* ---------- Boss Ambossfürst: Ablauf in js/anvil.js (ab v0.6.19), hier nur die bewegten Teile ---------- */

/**
 * Bewegte Teile des Ambossfürsten (ab v0.5.9, ändert keinen Zustand): Flammen züngeln aus den Schloten nach
 * hinten (oben), darüber steigt Rauch, die Lavaadern pochen mit der Hitze, aus dem Glutmaul tropft flüssiges
 * Eisen und die Hornspitzen glühen. Abgeschreckt (Kern offen) fallen die Flammen in sich zusammen. Wütend
 * schlägt das Feuer höher. X, Y Körpermitte in Spielpixeln, hk Hitze 0..1.
 */
function drawAnvilForge(b, X, Y, hk) {
  const P = (u, v) => [X + u * 80, Y + v * 62], // Lage im ganzen Bild (160 × 124)
    cold = b.open > 0,
    k = cold ? 0.25 : (0.65 + hk * 0.35) * (b.rage ? 1.3 : 1);
  ANV_FORGE.stack.forEach(([u, v], i) => {
    const [sx, sy] = P(u, v);
    // Rauch: drei Schwaden steigen auf, werden größer und blasser
    for (let j = 0; j < 3; j++) {
      const c = (tt * 0.5 + j / 3 + i * 0.21) % 1;
      gxCircle(sx + Math.sin(c * 4 + i) * 3, sy - 4 - c * 22, 1.5 + c * 4, '#2a201c', 0.5 * (1 - c));
    }
    // Flamme: flackernde Zunge in zwei Farben, darunter Glut
    const L = (5 + 3 * Math.sin(tt * 11 + i * 2) + 2 * Math.sin(tt * 27 + i)) * k,
      w = Math.sin(tt * 6 + i) * 1.2;
    gxLine(sx, sy, sx + w, sy - L, 3, '#ff6a2a', 0.8);
    gxLine(sx, sy, sx + w * 0.6, sy - L * 0.6, 1.4, '#fff1c4', 0.9);
    gxGlow(sx, sy - 2, 7 + k * 4, '#ff8a2a', 0.45 * k);
  });
  // Lavaadern: pochen mit der Hitze (abgeschreckt nur ein dunkles Glimmen)
  ANV_FORGE.vein.forEach(([u, v], i) => {
    const [vx, vy] = P(u, v);
    gxGlow(vx, vy, 11, cold ? '#8a2412' : '#ff6a2a', (0.2 + 0.2 * Math.sin(tt * 3 + i * 1.6)) * (cold ? 0.5 : 0.6 + hk * 0.6));
  });
  // Glutmaul: flackernde Glut hinter dem Rost, flüssiges Eisen tropft heraus und glüht im Fallen aus
  const [mx, my] = P(ANV_FORGE.maw[0], ANV_FORGE.maw[1]);
  gxGlow(mx, my, 10, '#ffb84a', (cold ? 0.15 : 0.45) + 0.15 * Math.sin(tt * 13));
  ANV_FORGE.drip.forEach(([u, v], i) => {
    const [dx, dy] = P(u, v),
      c = (tt * 0.6 + i * 0.37) % 1;
    if (cold && i) return; // abgeschreckt tropft es kaum
    if (c < 0.4) {
      // Tropfen schwillt an der Kante an
      gxRect(snap(dx), snap(dy), 1, 1 + c * 4, '#ffb84a');
    } else {
      // Tropfen fällt und kühlt vom Weißgelb zum dunklen Rot ab
      const f = (c - 0.4) / 0.6;
      gxRect(snap(dx), snap(dy + 2 + f * f * 30), 1, 2, f < 0.4 ? '#fff1c4' : f < 0.75 ? '#ff7a26' : '#8a2412', 1 - f * 0.6);
    }
  });
  // Hornspitzen glühen nach
  for (const [u, v] of ANV_FORGE.horn) {
    const [hx, hy] = P(u, v);
    gxGlow(hx, hy + 3, 8, '#ffb84a', (cold ? 0.15 : 0.4) + 0.15 * Math.sin(tt * 4 + u));
  }
}

/* ---------- Bonus-Etappe Glutlauf (ab v0.6.32 "Lavakanal") ----------
   Ein glühender Lavastrom windet sich über den Obsidianboden und fließt den Schiffen entgegen. Nur über dem Strom
   sammelt man Glut (Credits laufen, solange man darüber fliegt), aber dort heizt sich das Schiff auf (Balken am
   Schiff); überhitzt es, trudelt es wie bei einem Treffer. Am Ufer treiben Kühlbecken heran (eisblaue Landemarke,
   Randpfeil, bevor sie oben ins Bild kommen): kurz eintauchen kühlt ab. Lavafontänen schießen aus der Tiefe in den
   Strom (roter Zackenschatten am Einschlagort). Die Mode-7-Kamera rollt in jede Kurve des Stroms.
   Zu zweit wirft das vordere Schiff einen kühlen Schatten nach hinten (Kegel in seiner Pilotenfarbe): Wer darin
   fliegt, kühlt sogar über der Lava langsam ab, also wechseln sich die Piloten vorne ab. Allein sind die Kühlbecken
   länger. Ohne Waffen.
   Der Strom ist eine feste Kurve über der Strecke s (Bodenpixel); Zeile y der Spielebene liegt bei s = bo.s + (H − y).
   Alles Gezeichnete leitet sich aus bo (Strecke, Phasen, Becken, Fontänen) ab und läuft beim Gast genauso. */

/** Werte des Glutlaufs: [Anfang, Ende] werden über die Etappe gemischt (locksLerp in js/bonus.js). */
const GLOW = {
  dur: 50, // Dauer der Etappe (s): Konzept "50 s", die Hitze trägt den Druck, länger ermüdet es
  medal: [0.3, 0.5, 0.68], // Medaillen (v0.6.32): Messbot Ø 58 % solo, 63–69 % zu zweit (Silber, gute Läufe Gold)
  tilt: 0.56, // Neigung des Bodens
  speed: [130, 165], // Fließtempo des Stroms auf der Spielebene (logische Pixel/s)
  boost: 1.4, // Zusatztempo des Mode-7-Bodens je Pixel Fließtempo (damit der Boden mitzieht)
  roll: 0.42, // wie stark die Kamera in die Kurve rollt (Bogenmaß je Einheit Steigung)
  width: [150, 112], // Breite des Stroms (logische Pixel), wird enger
  amp: [[150, 40], [175, 52]], // Ausschlag der zwei Wellen der Stromkurve (Anfang/Ende); erste Kurven nach `calm`
  freq: [0.0036, 0.0093], // Wellenzahl der zwei Wellen (je Bodenpixel); Querlauf höchstens ≈ 1 × Fließtempo
  calm: 700, // so lange (Bodenpixel) läuft der Strom am Anfang gerade in der Mitte (Vorführbild, Einflug)
  heat: 0.24, // Aufheizen über der Lava je Sekunde (nach gut 4 s überhitzt)
  shade: -0.35, // im Schatten des Partners: Anteil von heat, negativ = der Schatten kühlt sogar über der Lava
  cool: 0.05, // Abkühlen über dem Fels je Sekunde
  dip: 1.1, // Abkühlen im Kühlbecken je Sekunde
  after: 0.5, // Hitze nach dem Überhitzen (Trudeln setzt nicht ganz zurück)
  rate: 6, // Credits je Sekunde und Pilot über der Lava
  dipVal: 3, // Credits beim Eintauchen in ein Kühlbecken (je Becken und Pilot einmal)
  pool: { rx: 38, len: [150, 92], gap: [4.4, 3.7], lead: 1 }, // Kühlbecken: Halbbreite, Länge solo/zu zweit, Abstand (s), Vorlauf über dem Rand (s)
  jet: { fly: [1.6, 1.3], gap: [1.6, 1.05], size: [30, 44], aim: 0.5 }, // Lavafontänen: Flugzeit, Abstand, Größe, Anteil auf einen Piloten
  shadeW: 30, // halbe Breite des Schattenkegels
  shadeL: [18, 120] // Schattenkegel: Abstand hinter dem Schiff, von bis (logische Pixel)
};

/** Mittellinie des Stroms bei Strecke s (logische x-Koordinate). */
function glowC(bo, s) {
  const k = clamp((s - GLOW.calm) / 900, 0, 1), // Kurven wachsen nach der ruhigen Einflugstrecke an
    u = clamp(s / (GLOW.speed[1] * GLOW.dur), 0, 1),
    a1 = locksLerp([GLOW.amp[0][0], GLOW.amp[1][0]], u),
    a2 = locksLerp([GLOW.amp[0][1], GLOW.amp[1][1]], u),
    x = W / 2 + k * (a1 * Math.sin(s * GLOW.freq[0] + bo.p1) + a2 * Math.sin(s * GLOW.freq[1] + bo.p2) - a1 * Math.sin(bo.p1) - a2 * Math.sin(bo.p2));
  return clamp(x, 150, W - 150);
}
/** Halbe Breite des Stroms bei Strecke s (wird zum Ende hin enger). */
const glowHW = (bo, s) => locksLerp(GLOW.width, clamp(s / (GLOW.speed[1] * GLOW.dur), 0, 1)) / 2;
/** Strecke unter Zeile y der Spielebene. */
const glowS = (bo, y) => bo.s + (H - y);
/** Liegt der Punkt (x, y) über der Lava? */
const glowOnLava = (bo, x, y) => Math.abs(x - glowC(bo, glowS(bo, y))) < glowHW(bo, glowS(bo, y));
/** Bildzeile eines Kühlbeckens (Mitte) aus seiner Strecke. */
const glowPoolY = (bo, o) => H - (o.s - bo.s);
/** Ist (x, y) im Kühlbecken o? (Ellipse mit Halbachsen rx, len/2) */
function glowInPool(bo, o, x, y) {
  const dx = (x - o.x) / GLOW.pool.rx,
    dy = (y - glowPoolY(bo, o)) / (o.len / 2);
  return dx * dx + dy * dy < 1;
}

/**
 * Schattenkegel zu zweit: Wirft Pilot f (vorne) seinen Schatten auf Pilot r (hinten)? Der Kegel liegt hinter dem
 * Schiff (zum unteren Rand hin), GLOW.shadeL weit und 2 × GLOW.shadeW breit.
 */
function glowShades(f, r) {
  if (!f || !r || f == r || !alive(f) || !alive(r) || f.stun > 0) return false;
  const dy = r.y - f.y;
  return dy > GLOW.shadeL[0] && dy < GLOW.shadeL[1] && Math.abs(r.x - f.x) < GLOW.shadeW;
}
/** Steht Pilot p im Schatten eines anderen Piloten? */
const glowInShade = p => G.players.some(f => glowShades(f, p));

/** Vorführbild: Bahnen der Geister (auch für den Schattenkegel im Vorführbild, drawGlowDemo). */
function glowDemo(two) {
  const y0 = H - 110,
    pool = { x: W / 2 + 118, y: y0 - 95, r: 30, at: 1, k: 'mark', col: '#7fe0ff' }, // Kühlbecken am rechten Ufer
    jet = { x: W / 2 - 18, y: y0 - 190, r: 20, at: 0.55, k: 'shadow' }; // Fontäne im Strom: ausweichen
  if (!two) return { paths: [[[W / 2, y0], [W / 2 - 10, y0 - 50], [W / 2 + 40, y0 - 80], [pool.x, pool.y]]], good: [pool], bad: [jet] };
  // Zu zweit: Wolf fliegt vorne den Strom hinauf, Rabe schert in seinen Schatten (Kegel in Wolfs Farbe)
  return {
    paths: [
      [[W / 2 - 50, y0], [W / 2, y0 - 70], [W / 2 + 10, y0 - 150]],
      [[W / 2 + 70, y0], [W / 2 + 40, y0 - 20], [W / 2 + 10, y0 - 70]]
    ],
    good: [{ x: W / 2 + 10, y: y0 - 70, r: 22, at: 1, k: 'mark', col: bonusPilotCol(0) }],
    bad: []
  };
}

BONUS_GAMES.glowrun = {
  name: 'Glutlauf',
  fire: false,
  noBand: true, // kein Energieband zwischen den Schiffen zeichnen (js/weapons.js): hintereinander überstrahlt es das vordere Schiff
  dur: GLOW.dur,
  // Medaillen (tools/balance.mjs bonus glowrun): siehe GLOW.medal
  medal: GLOW.medal,
  tilt: GLOW.tilt,
  /** Mode-7-Kamera: rollt in die Kurve des Stroms (Steigung bei den Schiffen), der Boden zieht mit dem Strom. */
  cam(bo) {
    const live = G.players.filter(alive),
      y = live.length ? live.reduce((a, p) => a + p.y, 0) / live.length : H - 110,
      s = glowS(bo, y) + 80, // etwas voraus schauen: die Kamera legt sich, bevor die Kurve da ist
      slope = (glowC(bo, s + 30) - glowC(bo, s - 30)) / 60,
      dip = Math.max(0, 1 - (bo.t - (bo.dipT ?? -9)) * 3); // kurzer Ruck beim Eintauchen ins Kühlbecken
    return { rot: clamp(-slope * GLOW.roll, -0.34, 0.34), zoom: 1 + dip * 0.05, boost: (bo.v || GLOW.speed[0]) * GLOW.boost };
  },
  demo: glowDemo,
  start(bo) {
    // Phasen der Stromkurve auf eine Nachkommastelle, damit der Gast nach dem Runden im Schnappschuss (snapPack)
    // dieselbe Kurve zeichnet
    bo.p1 = Math.round(R(0, TAU) * 10) / 10;
    bo.p2 = Math.round(R(0, TAU) * 10) / 10;
    bo.s = 0; // Strecke, die der Strom schon geflossen ist
    bo.v = GLOW.speed[0];
    bo.heat = G.players.map(() => 0);
    bo.acc = G.players.map(() => 0); // angesammelte Glut, die noch nicht als Credits gezeigt wurde
    bo.lava = G.players.map(() => 0); // 1 = Pilot ist gerade über der Lava (für Funken und Klang)
    bo.sh = G.players.map(() => 0); // 1 = Pilot steht im Schatten des Partners
    bo.spawn = 0.6; // erste Fontäne
    bo.poolT = 0.2; // erstes Kühlbecken gleich nach dem Vorführbild
    bo.side = Math.random() < 0.5 ? -1 : 1;
  },
  update(bo, dt) {
    const prog = bonusProgress(bo),
      live = G.players.filter(alive),
      two = live.length > 1,
      on = bonusSpawning(bo);
    bo.v = locksLerp(GLOW.speed, prog);
    bo.s += bo.v * dt;
    // Kühlbecken: abwechselnd am linken und rechten Ufer, oben noch außerhalb des Bilds (Randpfeil zeigt sie an)
    bo.poolT -= dt;
    if (on && bo.poolT <= 0 && bo.t < bo.dur - BONUS_TAIL - 2) {
      bo.poolT = locksLerp(GLOW.pool.gap, prog);
      if (Math.random() < 0.7) bo.side = -bo.side;
      const len = GLOW.pool.len[two ? 1 : 0],
        s = bo.s + (H - 56) + len / 2 + bo.v * GLOW.pool.lead,
        hw = glowHW(bo, s),
        x = clamp(glowC(bo, s) + bo.side * (hw + GLOW.pool.rx * 0.45), 50, W - 50);
      bo.it.push({ k: 'pool', s: Math.round(s), x: Math.round(x), len, got: [] });
      bo.max += GLOW.dipVal * G.n;
      bonusCue(true);
    }
    // Lavafontänen: aus der Tiefe in den Strom, jede zweite auf einen Piloten
    bo.spawn -= dt;
    if (on && bo.spawn <= 0) {
      bo.spawn = locksLerp(GLOW.jet.gap, prog);
      const fly = locksLerp(GLOW.jet.fly, prog),
        aim = live.length && Math.random() < GLOW.jet.aim ? pick(live) : null,
        y = aim ? clamp(aim.y + R(-50, 10), 150, H - 40) : R(150, H - 60),
        // Einschlag dort, wo der Strom bei der Landung unter Zeile y fließt (ein Stück neben der Mitte)
        sLand = bo.s + bo.v * fly + (H - y),
        x = aim && Math.random() < 0.5 ? aim.x : glowC(bo, sLand) + R(-0.5, 0.5) * glowHW(bo, sLand);
      bo.it.push({ k: 'jet', x, y, z: BONUS_Z, v: BONUS_Z / fly, size: R(GLOW.jet.size[0], GLOW.jet.size[1]) });
    }
    // Hitze, Glut und Schatten je Pilot
    if (on) bo.max += GLOW.rate * G.n * dt;
    G.players.forEach((p, i) => {
      bo.lava[i] = bo.sh[i] = 0;
      if (!alive(p) || p.stun > 0 || !on) return;
      const lava = glowOnLava(bo, p.x, p.y),
        pool = bo.it.find(o => o.k == 'pool' && glowInPool(bo, o, p.x, p.y)),
        shade = two && glowInShade(p);
      bo.sh[i] = shade ? 1 : 0;
      if (pool) {
        // Eintauchen: kühlt schnell, beim ersten Mal je Becken ein paar Credits und ein Zischen
        bo.heat[i] = Math.max(0, bo.heat[i] - GLOW.dip * dt);
        if (!pool.got.includes(i)) {
          pool.got.push(i);
          bo.dipT = bo.t;
          bonusGain(GLOW.dipVal, p.x, p.y - 22, '#7fe0ff');
          sfx('sizzle');
        }
      } else if (lava) {
        bo.lava[i] = 1;
        bo.heat[i] = clamp(bo.heat[i] + GLOW.heat * (shade ? GLOW.shade : 1) * dt, 0, 1);
        bo.acc[i] += GLOW.rate * dt;
        // Glut als Credits in Dreierschritten zeigen, damit nicht jede Sekunde Zahlen flattern
        if (bo.acc[i] >= 3) {
          bo.acc[i] -= 3;
          bonusGain(3, p.x + R(-8, 8), p.y - 18, '#ffb84a');
        }
      } else bo.heat[i] = Math.max(0, bo.heat[i] - GLOW.cool * dt);
      if (bo.heat[i] >= 1) {
        // Überhitzt: trudeln wie bei einem Treffer
        bonusHit(p);
        bo.heat[i] = GLOW.after;
        sfx('sizzle');
      }
    });
    // Fontänen schlagen ein, Becken treiben unten aus dem Bild
    for (const o of bo.it) {
      if (o.k == 'pool') {
        if (glowPoolY(bo, o) - o.len / 2 > H + 10) o.dead = 1;
        continue;
      }
      o.z -= o.v * dt;
      if (o.z > 0) continue;
      o.dead = 1;
      explode(o.x, o.y, 14, '#ff9a3a');
      sfx('boom');
      for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    if (!front) {
      drawGlowRiver(bo);
      for (const o of bo.it) if (o.k == 'pool') drawGlowPool(bo, o);
      drawGlowShade(bo);
      drawGlowDemoShade(bo);
      // Dunkler Schatten unter jedem Schiff, damit es sich vom glühenden Strom abhebt
      for (const p of G.players) if (alive(p)) gxCircle(lx(p.x), lx(p.y) + 3, 9, '#000000', 0.4);
    }
    for (const o of bo.it) {
      if (o.k != 'jet') continue;
      const near = 1 - o.z / BONUS_Z;
      // Gefahr nach dem Signal-System: roter Zackenschatten am Einschlagort, Fallfaden aus der Tiefe
      if (!front) {
        bonusShadow(o.x, o.y, o.size * 0.8, near);
        bonusThread(o.x, o.y, o.z, BONUS_WARN);
      }
      if (front == o.z < 25) bonusImg(SP.en_magma.img, o.x, o.y, o.z, o.size);
    }
    if (front) drawGlowShips(bo);
  }
};

/**
 * Lavastrom auf der Spielebene: Zeile für Zeile ein Band mit dunkler Kruste am Ufer, glühender Lava und hellem Kern,
 * dazu Schlieren, die schneller als der Boden heranfließen. Oben blendet der Strom in den Dunst über dem Horizont.
 * In "Klassisch" bleiben Kruste, Lava und Schlieren, nur Glühen und Hitzeflimmern fallen weg.
 */
function drawGlowRiver(bo) {
  const top = 56,
    step = 4, // Zeilenhöhe in logischen Pixeln
    // Zeilen mit Schiffen (auch den Geistern des Vorführbilds): dort kein Glühen, siehe unten
    busy = G.players.filter(alive).map(p => p.y),
    u = bonusDemoU(bo);
  if (u >= 0) for (const pts of glowDemo(G.n > 1).paths) busy.push(bonusPathAt(pts, u).y);
  for (let y = top; y < H; y += step) {
    const s = glowS(bo, y),
      c = glowC(bo, s),
      hw = glowHW(bo, s),
      fade = clamp((y - top) / 90, 0, 1), // oben im Dunst
      X0 = lx(c - hw),
      X1 = lx(c + hw),
      Y = lx(y),
      h = step / 2,
      pulse = 0.08 * Math.sin(s * 0.05 - tt * 3);
    gxRect(X0 - 3, Y, 3, h, '#140605', 0.85 * fade); // Kruste links
    gxRect(X1, Y, 3, h, '#140605', 0.85 * fade); // Kruste rechts
    gxRect(X0, Y, X1 - X0, h, '#8a2414', (0.85 + pulse) * fade); // Lava (dunkel genug, dass die Schiffe darauf lesbar bleiben)
    gxRect(X0 + 3, Y, X1 - X0 - 6, h, '#d8461e', (0.5 + pulse) * fade);
    gxRect(lx(c - hw * 0.3), Y, lx(hw * 0.6), h, '#ff9a3a', (0.35 + pulse * 2) * fade); // heller Kern
    gxRect(X0, Y, 1, h, '#ffe9a8', 0.5 * fade); // glühende Uferkante
    gxRect(X1 - 1, Y, 1, h, '#ffe9a8', 0.5 * fade);
    // Glühen nur, wo kein Schiff fliegt: Lichter liegen über allem und würden die Schiffe überstrahlen
    if (y % 24 == 0 && !busy.some(sy => Math.abs(sy - y) < 50)) {
      gxGlow(lx(c), Y, lx(hw) + 6, '#ff6a2a', 0.1 * fade);
      if (y % 96 == 0) gxHeat(lx(c), Y, lx(hw), 0.5 * fade);
    }
  }
  // Schlieren: helle Striche, die mit dem Strom (etwas schneller als der Boden) herabfließen
  const flow = bo.s * 1.35 + bo.t * 30,
    gap = 34;
  for (let j = 0; j < 20; j++) {
    const sk = Math.floor(flow / gap) * gap + j * gap, // Strecke des Strichs im Fließbild
      y = H - (sk - flow),
      hash = Math.sin(sk * 12.9898) * 43758.5453,
      f = hash - Math.floor(hash); // fester Zufall je Strich: Lage quer im Strom
    if (y < 60 || y > H) continue;
    const s = glowS(bo, y),
      x = glowC(bo, s) + (f - 0.5) * 1.5 * glowHW(bo, s),
      fade = clamp((y - 56) / 90, 0, 1);
    gxRect(snap(lx(x)), lx(y), 1, 3 + ((f * 4) | 0), f > 0.5 ? '#fff1c4' : '#ffd25e', 0.6 * fade);
  }
}

/**
 * Kühlbecken am Ufer: eisblaues Wasser mit Eisrand und aufsteigendem Dampf, darauf die Landemarke des Signal-Systems
 * in Eisblau. Solange das Becken noch über dem oberen Rand liegt, zeigt ein Randpfeil, wo es hereinkommt.
 */
function drawGlowPool(bo, o) {
  const y = glowPoolY(bo, o),
    ry = o.len / 2,
    rx = GLOW.pool.rx,
    col = '#7fe0ff';
  if (y + ry < 60) {
    bonusEdgeArrow(o.x, clamp(1 - (60 - (y + ry)) / (bo.v * GLOW.pool.lead), 0, 1), col);
    return;
  }
  // Wasser: Zeilen einer Ellipse, oben im Dunst blasser
  const fade = clamp((y - 40) / 90, 0, 1);
  for (let dy = -ry; dy < ry; dy += 4) {
    const w = rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)),
      Y = lx(y + dy);
    if (y + dy < 56) continue;
    gxRect(lx(o.x - w), Y, lx(2 * w), 2, '#0d3448', 0.85 * fade);
    gxRect(lx(o.x - w * 0.7), Y, lx(1.4 * w), 2, '#1e6a8c', 0.6 * fade);
  }
  gxRing(lx(o.x), lx(y), lx(rx), lx(ry), '#c8f4ff', 0.75 * fade); // Eisrand
  gxGlow(lx(o.x), lx(y), lx(rx) + 6, col, 0.35 * fade);
  // Landemarke: zieht sich zusammen, je näher das Becken der Flughöhe der Schiffe kommt
  const near = clamp(1 - (H - 120 - y) / 380, 0, 1);
  bonusMark(o.x, y, rx - 4, near, col, ry / rx);
  // Dampf steigt auf (zustandslos aus der Zeit)
  for (let j = 0; j < 4; j++) {
    const c = (tt * 0.7 + j / 4 + o.x * 0.01) % 1;
    gxCircle(lx(o.x + Math.sin(c * 5 + j) * rx * 0.5), lx(y - ry * 0.3 - c * 30), 1.5 + c * 4, '#e8fbff', 0.35 * (1 - c) * fade);
  }
}

/**
 * Schattenkegel zu zweit: Hinter jedem Schiff liegt ein dunkler Kegel mit Rand in seiner Pilotenfarbe (wohin der
 * Partner fliegen kann). Steht der Partner darin, wird der Kegel kräftiger und kühler.
 */
function drawGlowShade(bo) {
  if (G.players.filter(alive).length < 2) return;
  for (const f of G.players) {
    if (!alive(f) || f.stun > 0) continue;
    const active = G.players.some(r => glowShades(f, r));
    glowShadeCone(f.x, f.y, bonusPilotCol(f.i), active ? 1 : 0.4);
  }
}
/** Zeichnet einen Schattenkegel hinter (x, y) in Farbe col, k = Stärke (0 bis 1). */
function glowShadeCone(x, y, col, k) {
  const y0 = y + GLOW.shadeL[0],
    y1 = y + GLOW.shadeL[1],
    w0 = 12,
    w1 = GLOW.shadeW;
  for (let yy = y0; yy < y1; yy += 4) {
    const w = w0 + ((yy - y0) / (y1 - y0)) * (w1 - w0);
    gxRect(lx(x - w), lx(yy), lx(2 * w), 2, '#05080c', 0.32 * k);
  }
  gxLine(lx(x - w0), lx(y0), lx(x - w1), lx(y1), 1, col, 0.55 * k);
  gxLine(lx(x + w0), lx(y0), lx(x + w1), lx(y1), 1, col, 0.55 * k);
}
/** Im Vorführbild zu zweit: Schattenkegel hinter dem vorderen Geist (Wolf), damit man den Koop-Kniff sieht. */
function drawGlowDemoShade(bo) {
  const u = bonusDemoU(bo);
  if (u < 0 || G.n < 2) return;
  const q = bonusPathAt(glowDemo(true).paths[0], u);
  glowShadeCone(q.x, q.y, bonusPilotCol(0), 0.4 + 0.6 * u);
}

/**
 * Über den Schiffen: Hitzebalken (schmal, ohne Schrift; rot und blinkend kurz vor dem Überhitzen, eisblau im
 * Schatten), Funken unter dem Schiff über der Lava und Hitzeflimmern, wenn es heiß wird.
 */
function drawGlowShips(bo) {
  G.players.forEach((p, i) => {
    if (!alive(p)) return;
    const h = bo.heat[i] || 0,
      x = lx(p.x) - 8,
      y = lx(p.y) + 12;
    gxRect(x, y, 16, 1.5, '#2a0d0a', 0.7);
    gxRect(x, y, 16 * h, 1.5, h > 0.8 && ((tt * 8) | 0) % 2 ? '#ffffff' : bo.sh[i] ? '#7fe0ff' : h > 0.6 ? '#ff6a2a' : '#ffc24a', 0.95);
    if (bo.lava[i]) {
      // Funken stieben unter dem Schiff (zustandslos), heißer = mehr
      for (let j = 0; j < 3; j++) {
        const c = (tt * 2.2 + j / 3 + i * 0.5) % 1;
        gxRect(snap(lx(p.x) + Math.sin(c * 9 + j * 2) * 6), lx(p.y) + 8 + c * 10, 1, 1, '#ffd25e', (1 - c) * (0.4 + h * 0.6));
      }
    }
    if (h > 0.6) {
      // Heiß: glühender Ring ums Schiff (kein Licht, das würde das Schiff weiß überstrahlen) und Hitzeflimmern
      gxRing(lx(p.x), lx(p.y), 11, 11, '#ff6a2a', (h - 0.6) * 2 * (h > 0.8 && ((tt * 8) | 0) % 2 ? 1 : 0.6));
      gxHeat(lx(p.x), lx(p.y) - 6, 10, h);
    }
  });
}
