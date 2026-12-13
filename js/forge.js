/* Biostorm · Sektor Glutschmiede (ab v0.4.13): Flug über einen Lavamond mit verlassenen Alien-Schmieden.

   Dritte Wahl auf Ebene 1 der Sternenkarte neben Tiefenschlund und Frostschweif (LV[6], Thema 'forge', js/core.js).
   Inhalt wie bei den übrigen Sektoren:
   - vier eigene Gegner: Schlackenkäfer (zäh, platzen in Glutbrocken), Funkenwerfer (Funkenfontänen, die im Bogen
     zurückfallen), Lavaschlangen (springen nach glühender Vorwarnung im Bogen aus dem Lavaboden), Hammerdrohnen
     (schweben über einem Piloten, blinken und stoßen senkrecht herab)
   - Ereignis Lavaflut: Lava steigt von unten ins Bild, bleibt brodelnd stehen und sinkt wieder
   - zweites Ereignis Ascheregen (über EV2 in js/events.js gestartet): Dunst nimmt die Sicht von oben, glühende
     Ascheklumpen fallen senkrecht
   - Mini-Boss Feuerwalze: rollt gepanzert quer über das Feld, hält an, gießt eine Feuersäule nach unten und öffnet
     danach glühend ihre Naht (nur dann verwundbar)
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

/**
 * Ambossfürst: heatMax volle Glut, cool Abkühlung je Sekunde im Dampf, reheat Nachglühen je Sekunde außerhalb,
 * quenchTime Sekunden mit offenem Kern (solo × soloQuench), valveHp/valveRespawn Kühlventile, steamTime Dauer eines Dampfstrahls
 * (solo × tw), steamLen Reichweite des Strahls von der Wand (über die Mitte hinaus: der Boss steht etwa drei Viertel der Zeit
 * darin, zwei Strahlen erreichen ihn immer), steamH halbe Strahlhöhe, valveX Abstand der Ventile vom Rand.
 */
BOSS_CFG.anvil = {
  restY: 150,
  sway: 150,
  hp: 280,
  soloHp: 0.7,
  heatMax: 100,
  cool: 55,
  reheat: 6,
  quenchTime: 7,
  soloQuench: 1.25, // allein bleibt der Kern nur etwas länger offen (die Dampfstrahlen dauern dafür × tw)
  valveHp: 20,
  valveRespawn: 8,
  steamTime: 5,
  steamLen: 470,
  steamH: 26,
  valveX: 26,
  bodyR: 70,
  halfW: 64, // halbe Körperbreite: so weit muss der Dampf an die Mitte heranreichen
  coreR: 26,
  pillarW: 22, // halbe Breite der Feuersäule
  pillarWarn: 1, // Vorwarnung der Feuersäule (s)
  pillarT: 1.2 // Brenndauer der Feuersäule (s)
};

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
      case 'roller':
        updRoller(e, dt);
        return true;
    }
    return false;
  },

  /** Feuerwalze: geschlossen prallen Schüsse ab. true = Schuss verbraucht. */
  hit(e, bl) {
    if (e.k == 'roller' && !(e.open > 0)) {
      clink(bl);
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
      case 'roller':
        drawRoller(e, x, y, fl);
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

  /** Mini-Boss Feuerwalze. */
  mini(th) {
    if (th != 'forge') return false;
    G.en.push(mkE('roller', { x: W / 2, y: -60, ty: 120, hx: ROLLER_HX, t: 0, ph: 'roll', pt: 0, dir: 1, open: 0, roll: 0, fireT: 1.2, pour: 0, mini: 1 }));
    return true;
  },

  /** Funkenbögen fallen, Feuersäule der Walze brennt. */
  update(dt) {
    if (PAL.th != 'forge' && !(G.boss && G.boss.k == 'anvil')) return;
    forgeGravity(dt);
    for (const e of G.en)
      if (e.k == 'roller' && e.pour > 0)
        for (const p of G.players) if (alive(p) && Math.abs(p.x - e.x) < 34 && p.y > e.y) hurt(p, 26);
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
    for (const e of G.en) {
      if (e.k == 'roller') drawRollerPour(e);
      if (e.k == 'magma' && e.t < 0 && e.t > -MAGMA_WARN) drawMagmaWarn(e);
    }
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

/* ---------- Mini-Boss Feuerwalze ---------- */

/**
 * Rollt gepanzert zwischen den Wänden hin und her (2,6 s, Glutbrocken fallen ab), hält an, glüht 0,8 s an der
 * Unterseite (Vorwarnung) und gießt 1,2 s lang eine Feuersäule senkrecht nach unten. Danach ist die Naht
 * 2,6 s offen und glüht: nur dann verwundbar. Alle 9 s kommen zwei Funkenwerfer dazu.
 */
function updRoller(e, dt) {
  e.t += dt;
  e.pt += dt;
  e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
  if (e.open > 0) e.open -= dt;
  if (e.pour > 0) e.pour -= dt;
  if (e.ph == 'roll') {
    const sp = (130 + lvStep() * 20) * (e.slowK ?? 1); // slowK: bremst im Koop-Takt (js/coop.js)
    e.x += e.dir * sp * dt;
    e.roll += e.dir * sp * dt;
    if ((e.x < 150 && e.dir < 0) || (e.x > W - 150 && e.dir > 0)) e.dir = -e.dir;
    if ((e.fireT -= dt) <= 0) {
      e.fireT = 0.9 / bal().fire + 0.4;
      G.en.push(mkE('ember', { x: e.x + R(-30, 30), y: e.y + 16, vx: R(-40, 40), vy: R(-120, -60), t: 0 }));
    }
    if (e.pt > 2.6) {
      e.ph = 'warn';
      e.pt = 0;
      sfx('charge');
    }
  } else if (e.ph == 'warn') {
    if (e.pt > 0.8) {
      e.ph = 'pour';
      e.pt = 0;
      e.pour = 1.2;
      sfx(sfxHas('magma') ? 'magma' : 'laser');
    }
  } else if (e.ph == 'pour') {
    if (e.pt > 1.2) {
      e.ph = 'vent';
      e.pt = 0;
      e.open = 2.6;
      sfx(sfxHas('sizzle') ? 'sizzle' : 'open');
      pfxNet('burst', e.x, e.y, 1, '#ffc24a');
    }
  } else if (e.pt > 2.6) {
    e.ph = 'roll';
    e.pt = 0;
  }
  if ((e.callT = (e.callT ?? 9) - dt) <= 0) {
    e.callT = 9;
    for (const s of [-1, 1]) G.en.push(mkE('sparker', { x: W / 2 + s * 280, y: -20, ty: R(170, 210), t: 0, fireT: 1.5, tel: 0 }));
  }
}
/** Feuerwalze zeichnen: Panzerringe drehen sich mit (Bildversatz), Naht glüht offen, Vorwarnung an der Unterseite. */
function drawRoller(e, x, y, fl) {
  const S = e.open > 0 ? SP.en_rollerOpen : SP.en_roller;
  if (e.ph == 'warn' && ((tt * 14) | 0) % 2) gxGlow(x, y + 12, 22, '#ffc24a', 0.7);
  if (e.open > 0) gxGlow(x, y, 30, '#ff9a3a', 0.55 + 0.2 * Math.sin(tt * 9));
  spr(S, e.x, e.y, { sh: 8, fl });
  // Rollbewegung: helle Querstreifen wandern über die Walze
  if (!(e.open > 0))
    for (let j = 0; j < 4; j++) {
      const u = ((((e.roll / 40 + j / 4) % 1) + 1) % 1) - 0.5;
      gxRect(snap(x + u * 60), y - 12, 1, 24, '#ffb070', 0.25);
    }
}
/** Feuersäule unter der Walze: Vorwarnung als gestrichelte Linie, dann eine flackernde Glutsäule. */
function drawRollerPour(e) {
  const x = lx(e.x),
    y = lx(e.y) + 12;
  if (e.ph == 'warn' && ((tt * 12) | 0) % 2) for (let yy = y; yy < LH; yy += 8) gxRect(x - 8, yy, 16, 2, '#ffc24a', 0.3);
  if (!(e.pour > 0)) return;
  const k = Math.min(1, e.pour * 3);
  gxGradRect('h', x - 18, y, 36, LH - y, [[0, 'rgba(255,90,30,0)'], [0.5, '#ffb070'], [1, 'rgba(255,90,30,0)']], 0.85 * k, true);
  gxRect(x - 3, y, 6, LH - y, '#fff4c8', 0.8 * k);
  gxHeat(x, (y + LH) / 2, 30, k);
}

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

/* ---------- Boss Ambossfürst ---------- */

/** Höhe des Dampfstrahls von Ventil p (an der Wand, auf Höhe des Bosses). */
const anvilSteamY = b => b.y + 6;
/** Reicht der Dampfstrahl von Ventil p bis an den Körper des Bosses? */
function anvilInSteam(b, p) {
  const C = BOSS_CFG.anvil,
    reach = p.i ? W - C.valveX - C.steamLen : C.valveX + C.steamLen;
  return p.i ? b.x + C.halfW > reach : b.x - C.halfW < reach;
}

BOSS_EXT.anvil = {
  /** Anlegen: volle Glut, Kern zu, zwei Kühlventile an den Wänden als zerstörbare Teile. */
  mk(b) {
    const C = BOSS_CFG.anvil;
    b.hp = b.max = C.hp * b.hk;
    b.r = C.bodyR;
    b.heat = C.heatMax;
    b.quench = 0; // Restzeit mit offenem Kern
    b.pillar = null; // Feuersäule { x, t }
    b.slam = 0; // Ausholen der Hammerarme (Bildanimation)
    b.parts = [0, 1].map(i => ({ k: 'valve', x: i ? W - C.valveX : C.valveX, y: 0, r: 14, hp: C.valveHp * b.hk, max: C.valveHp * b.hk, alive: 1, re: 0, jet: 0, i, flash: 0 }));
  },

  /** Pro Bild: Schwenken, Dampf kühlt, Glut kehrt zurück, Kern auf/zu, Ventile wachsen nach, Angriffe. */
  upd(b, dt) {
    const C = BOSS_CFG.anvil;
    // Schwenken, schnell genug, dass er in jeden Dampfstrahl gerät; abgeschreckt steht er still (erstarrt)
    if (!(b.quench > 0)) b.swT = (b.swT || 0) + dt * (b.rage ? 0.7 : 0.55);
    b.x = W / 2 + C.sway * Math.sin(b.swT || 0);
    b.slam = Math.max(0, b.slam - dt * 2);
    let steaming = false;
    for (const p of b.parts) {
      p.y = anvilSteamY(b);
      // Solange der Kern offen ist, sind die Ventile verriegelt (Schüsse prallen ab, kein Dampf wird verschwendet)
      p.shut = b.quench > 0 ? 1 : 0;
      if (p.alive) continue;
      if (p.jet > 0) {
        p.jet -= dt;
        if (anvilInSteam(b, p)) steaming = true;
        if (p.jet <= 0) sfx('tick');
      }
      if ((p.re -= dt) <= 0) {
        p.alive = 1;
        p.hp = p.max;
        p.jet = 0;
        sfx('lock');
      }
    }
    if (b.quench > 0) {
      b.quench -= dt;
      gauge(b, b.quench);
      if (b.quench <= 0) {
        // Glüht wieder auf (hörbar, Funkenregen)
        b.heat = C.heatMax;
        sfx('charge');
        pfxNet('burst', b.x, b.y, 1.2, '#ffb070');
      }
    } else {
      if (steaming) {
        b.heat -= C.cool * dt;
        if (Math.random() < dt * 6) sfx(sfxHas('sizzle') ? 'sizzle' : 'tick');
      } else b.heat = Math.min(C.heatMax, b.heat + C.reheat * dt);
      if (b.heat <= 0) {
        // Abgeschreckt: Panzer reißt, Kern liegt offen
        b.heat = 0;
        b.quench = C.quenchTime * (b.solo ? C.soloQuench : 1);
        addShake(3);
        sfx('crack');
        pfxNet('burst', b.x, b.y, 1.4, '#dff6ff');
      }
    }
    checkRage(b);
    updAnvilPillar(b, dt);

    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = (2 / Math.min(1.6, G.D)) * rageK(b);
    const m = pick(b.rage ? ['slam', 'spit', 'pillar', 'embers', 'spit'] : ['slam', 'spit', 'pillar', 'spit']);
    if (m == 'slam') {
      // Hammerarme schlagen zusammen: Ring aus Funken (in der Wut zwei versetzte Ringe)
      b.slam = 1;
      sfx(sfxHas('anvil') ? 'anvil' : 'boomBig');
      ring(b.x, b.y + 30, 12, ebs() * 0.85, b.t);
      if (b.rage) ring(b.x, b.y + 30, 12, ebs() * 0.65, b.t + 0.26);
    }
    if (m == 'spit') {
      // Lavabögen: drei (Wut: fünf) Brocken im hohen Bogen auf den Zielpiloten
      const p = target(b.x, b.y),
        n = b.rage ? 5 : 3;
      for (let j = 0; j < n; j++) {
        const fly = 1.1 + j * 0.12,
          vx = (p.x + (j - (n - 1) / 2) * 50 - b.x) / fly,
          vy = (p.y - (b.y + 40)) / fly - 0.5 * FORGE_G * 0.7 * fly;
        forgeSpark(b.x, b.y + 40, vx, vy);
      }
      sfx('eshot');
    }
    if (m == 'pillar' && !b.pillar) {
      // Feuersäule über dem markierten Piloten (wechselt jedes Mal)
      nextLock(b);
      b.pillar = { x: lockTarget(b).x, t: 0 };
      sfx('charge');
    }
    if (m == 'embers')
      for (let j = 0; j < 7; j++) G.en.push(mkE('ember', { x: R(80, W - 80), y: -10 - j * 20, vx: R(-20, 20), vy: R(20, 80), t: 0 }));
  },

  /** Treffer: Kern nur abgeschreckt verwundbar, sonst prallt alles an der Glut ab. */
  hit(b, bl) {
    const C = BOSS_CFG.anvil,
      d2 = (bl.x - b.x) ** 2 + (bl.y - b.y) ** 2;
    if (d2 < C.coreR ** 2) {
      if (b.quench > 0) {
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
    if (inShotLane(bl, b.x, b.y, C.coreR)) return 0; // Schusskanal zum Kern
    if (d2 < (b.r + 2) ** 2) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziel für Suchsporen und den Balance-Bot: offener Kern (die Ventile sind ohnehin Bossteile). */
  targets(b, t) {
    if (b.quench > 0) t.push({ x: b.x, y: b.y });
  },

  /** Zerschossenes Ventil bläst Dampf und schließt sich nach einer Weile wieder (solo länger). */
  partDown(b, p) {
    if (p.k != 'valve') return;
    const C = BOSS_CFG.anvil;
    p.jet = C.steamTime * b.tw;
    p.re = C.valveRespawn * b.tw;
    sfx(sfxHas('sizzle') ? 'sizzle' : 'open');
  },

  /** Körperkontakt: Körper und Hammerarme. */
  touch(b, p, hit) {
    return hit(b.x, b.y, b.r - 8) || hit(b.x - 84, b.y + 10, 16) || hit(b.x + 84, b.y + 10, 16);
  },

  /** Zeichnen: Dampfstrahlen, Körper, Hammerarme, Panzer je nach Glut, Kern, Ventile, Feuersäule, Zielmarke. */
  draw(b) {
    const C = BOSS_CFG.anvil,
      fl = b.flash > 0 || rageBlink(b),
      x = lx(b.x),
      y = lx(b.y),
      hk = clamp(b.heat / C.heatMax, 0, 1);
    for (const p of b.parts) drawAnvilSteam(b, p);
    // Glut-Hof: je heißer, desto größer und unruhiger (abgeschreckt nur ein kalter Schimmer)
    if (b.quench > 0) gxGlow(x, y, 50, '#7fe0ff', 0.25);
    else gxGlow(x, y, 50 + hk * 30, '#ff6a2a', 0.25 + hk * 0.3 + 0.08 * Math.sin(tt * 7));
    spr(SP.anvBody, b.x, b.y, { sh: 12, fl });
    drawAnvilForge(b, x, y, hk);
    // Hammerarme: holen beim Schlag aus (slam 1 → 0)
    const swing = Math.sin(b.slam * Math.PI) * 10;
    for (const s of [-1, 1]) {
      const H2 = SP.anvHammer;
      gxImg(H2.img, x + s * (42 + swing) - H2.w / 2, y + 4 - swing * 0.6 - H2.h / 2, { flip: s < 0 });
    }
    if (b.quench > 0 || b.dying) {
      gxGlow(x, y, 22, '#7fe0ff', 0.55 + 0.2 * Math.sin(tt * 8));
      spr(SP.anvCore, b.x, b.y, { fl });
      spr(SP.anvArmorCool, b.x, b.y, {});
    } else {
      spr(SP.anvCore, b.x, b.y, {});
      gxImg(SP.anvArmor.img, x - SP.anvArmor.w / 2, y - SP.anvArmor.h / 2, { a: 0.6 + hk * 0.4 });
      // Weißglut flackert; beim Abkühlen wird der Panzer dunkler und zeigt Risse (Kern schimmert durch)
      if (hk > 0.5) gxGlow(x, y, 14 + hk * 10, '#fff4c8', (hk - 0.5) * (0.8 + 0.2 * Math.sin(tt * 20)));
      if (hk < 0.5 && ((tt * 6) | 0) % 2) gxRect(x - 1, y - 6, 2, 12, '#7fe0ff', 0.6 * (1 - hk * 2));
      gxHeat(x, y - 30, 40, hk);
    }
    for (const p of b.parts) {
      const S = p.alive ? SP.anvValve : SP.anvValveOpen;
      gxImg(S.img, lx(p.x) - S.w / 2, lx(p.y) - S.h / 2, { flip: p.i == 1 });
      if (p.flash > 0) gxGlow(lx(p.x), lx(p.y), 10, '#ffffff', 0.7);
      // Heiles Ventil: Warnlicht blinkt langsam (zeigt, dass man es zerschießen kann)
      if (p.alive && ((tt * 2) | 0) % 2) gxGlow(lx(p.x), lx(p.y), 8, '#ffe14a', 0.35);
    }
    drawAnvilPillar(b);
    if (b.pillar && b.pillar.t < C.pillarWarn && !b.dying) reticle(lockTarget(b), ((tt * 6) | 0) % 2 ? '#ffc24a' : '#ff6a2a');
  }
};

/**
 * Bewegte Teile des Ambossfürsten (ab v0.5.9, ändert keinen Zustand): Flammen züngeln aus den Schloten nach
 * hinten (oben), darüber steigt Rauch, die Lavaadern pochen mit der Hitze, aus dem Glutmaul tropft flüssiges
 * Eisen und die Hornspitzen glühen. Abgeschreckt (Kern offen) fallen die Flammen in sich zusammen. Wütend
 * schlägt das Feuer höher. X, Y Körpermitte in Spielpixeln, hk Hitze 0..1.
 */
function drawAnvilForge(b, X, Y, hk) {
  const P = (u, v) => [X + u * 80, Y + v * 62], // Lage im ganzen Bild (160 × 124)
    cold = b.quench > 0,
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

/** Feuersäule des Ambossfürsten: Vorwarnung, dann Brennen an der gemerkten Stelle (trifft jeden darunter). */
function updAnvilPillar(b, dt) {
  const C = BOSS_CFG.anvil,
    P = b.pillar;
  if (!P) return;
  const before = P.t;
  P.t += dt;
  if (before < C.pillarWarn && P.t >= C.pillarWarn) sfx(sfxHas('magma') ? 'magma' : 'laser');
  if (P.t >= C.pillarWarn) for (const p of G.players) if (alive(p) && Math.abs(p.x - P.x) < C.pillarW + 6 && p.y > b.y) hurt(p, 28);
  if (P.t > C.pillarWarn + C.pillarT) b.pillar = null;
}
/** Feuersäule zeichnen: gestrichelte Linie als Warnung, dann eine flackernde Säule bis zum Boden. */
function drawAnvilPillar(b) {
  const C = BOSS_CFG.anvil,
    P = b.pillar;
  if (!P) return;
  const x = lx(P.x),
    y0 = lx(b.y + 40),
    w = lx(C.pillarW);
  if (P.t < C.pillarWarn) {
    if (((tt * 12) | 0) % 2) for (let yy = y0; yy < LH; yy += 8) gxRect(x - w, yy, w * 2, 1.5, '#ffc24a', 0.4);
    return;
  }
  const k = clamp((C.pillarWarn + C.pillarT - P.t) * 4, 0, 1);
  gxGradRect('h', x - w * 1.6, y0, w * 3.2, LH - y0, [[0, 'rgba(255,90,30,0)'], [0.5, '#ff9a3a'], [1, 'rgba(255,90,30,0)']], 0.85 * k, true);
  gxRect(x - w * 0.3, y0, w * 0.6, LH - y0, '#fff4c8', 0.85 * k);
  gxHeat(x, (y0 + LH) / 2, 40, k);
}
/** Dampfstrahl eines offenen Ventils: weiße Schwaden quer zur Mitte, die am Ende ausfransen. */
function drawAnvilSteam(b, p) {
  if (p.alive || !(p.jet > 0)) return;
  const C = BOSS_CFG.anvil,
    dir = p.i ? -1 : 1,
    k = Math.min(1, p.jet * 2),
    y = lx(p.y);
  for (let j = 0; j < 18; j++) {
    const f = ((j / 18 + tt * 1.6) % 1) * C.steamLen,
      xx = lx(p.x + dir * f),
      r = 4 + (f / C.steamLen) * lx(C.steamH),
      wob = Math.sin(tt * 9 + j) * 2;
    gxCircle(xx, y + wob, r, '#e8f4ff', (0.35 - (f / C.steamLen) * 0.25) * k);
  }
  gxGlowLine(lx(p.x), y, lx(p.x + dir * C.steamLen), y, 10, '#dff6ff', 0.25 * k);
}

/* ---------- Bonus-Etappe Glutlauf ---------- */

/**
 * Flug durch einen Hitzetunnel: Jedes Schiff heizt sich langsam auf (Balken am Schiff). Kühlringe kommen aus der
 * Tiefe; wer beim Durchgang im Ring ist, bekommt Credits und kühlt ab, zu zweit im selben Ring gibt es einen
 * Zuschlag. Lavafontänen schießen aus der Tiefe hoch (glühender Fleck am Landepunkt). Überhitzt ein Schiff,
 * trudelt es wie bei einem Treffer. Ohne Waffen.
 */
const GLOW_HEAT = 0.075, // Aufheizen je Sekunde (Anteil)
  GLOW_COOL = 0.45, // Abkühlung je durchflogenem Ring
  GLOW_RING = 58, // Innenradius eines Rings (logische Pixel; v0.4.32: 46 → 58)
  GLOW_FLY = 3, // Flugzeit eines Rings aus der Tiefe (s, sinkt gegen Ende um 0,6; v0.4.32: 2,2 → 3)
  GLOW_VAL = 8; // Credits je Ring und Pilot

BONUS_GAMES.glowrun = {
  name: 'Glutlauf',
  hint1: 'Fliege durch die Kühlringe · Nicht überhitzen',
  hint2: 'Fliegt durch die Kühlringe · Zusammen im selben Ring zählt mehr',
  fire: false,
  medal: [0.25, 0.5, 0.72], // eigene Medaillenschwellen wie Strömungsritt (v0.4.32, js/bonus.js)
  tilt: 0.5,
  start(bo) {
    bo.ringT = 1;
    bo.heat = G.players.map(() => 0);
  },
  update(bo, dt) {
    const prog = bonusProgress(bo);
    // Kühlringe: alle 1,6 s (gegen Ende 1,1 s), mal mittig, mal am Rand
    bo.ringT -= dt;
    if (bonusSpawning(bo) && bo.ringT <= 0) {
      bo.ringT = 1.6 - prog * 0.5;
      bo.it.push({ k: 'ring', x: R(130, W - 130), y: R(220, H - 70), z: BONUS_Z, v: BONUS_Z / (GLOW_FLY - prog * 0.6) });
      bo.max += GLOW_VAL * G.n + (G.n > 1 ? 6 : 0);
    }
    // Lavafontänen aus der Tiefe, jede zweite auf einen Piloten
    bo.spawn -= dt;
    if (bonusSpawning(bo) && bo.spawn <= 0) {
      bo.spawn = 1.3 - prog * 0.5;
      const live = G.players.filter(alive),
        aim = live.length && Math.random() < 0.5 ? pick(live) : null;
      bo.it.push({
        k: 'jet',
        x: aim ? aim.x + R(-30, 30) : R(60, W - 60),
        y: aim ? clamp(aim.y + R(-30, 30), 140, H - 40) : R(160, H - 40),
        z: BONUS_Z,
        v: BONUS_Z / (1.6 - prog * 0.3),
        size: R(30, 44)
      });
    }
    // Hitze steigt; Überhitzung lässt trudeln und setzt auf die Hälfte zurück
    G.players.forEach((p, i) => {
      if (!alive(p) || p.stun > 0 || !bonusSpawning(bo)) return;
      bo.heat[i] = Math.min(1, bo.heat[i] + GLOW_HEAT * dt);
      if (bo.heat[i] >= 1) {
        bonusHit(p);
        bo.heat[i] = 0.5;
        sfx(sfxHas('sizzle') ? 'sizzle' : 'overheat');
      }
    });
    for (const o of bo.it) {
      o.z -= o.v * dt;
      if (o.z > 0) continue;
      o.dead = 1;
      if (o.k == 'ring') {
        // Durchgang: wer im Ring ist, kühlt ab und kassiert; zu zweit im selben Ring +6
        const inside = G.players.filter(p => alive(p) && !(p.stun > 0) && Math.hypot(p.x - o.x, p.y - o.y) < GLOW_RING);
        for (const p of inside) {
          bo.heat[p.i] = Math.max(0, bo.heat[p.i] - GLOW_COOL);
          bonusGain(GLOW_VAL, p.x, p.y - 20, '#7fe0ff');
        }
        if (inside.length == 2) bonusGain(6, o.x, o.y - 40, '#ffd25e');
        if (inside.length) sfx('coin');
      } else {
        explode(o.x, o.y, 14, '#ff9a3a');
        sfx('boom');
        for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    for (const o of bo.it) {
      const near = 1 - o.z / BONUS_Z,
        P = bonusProj(o.x, o.y, o.z);
      if (o.k == 'ring') {
        // Kühlring: kalter blauer Reif, der aus der Tiefe auf die Ebene zufliegt; die Zielmarke
        // auf der Ebene zeigt von Anfang an, wo er ankommt (js/bonus.js)
        if (!front) bonusGateMark(o.x, o.y, GLOW_RING, 1, '#7fe0ff', near);
        if (front != o.z < 25) continue;
        const r = lx(GLOW_RING * P.s);
        gxRing(lx(P.x), lx(P.y), r, r, '#7fe0ff', 0.4 + near * 0.5);
        gxRing(lx(P.x), lx(P.y), r - 1.5, r - 1.5, '#e8fbff', 0.25 + near * 0.4);
        gxGlow(lx(P.x), lx(P.y), r * 1.3, '#7fe0ff', 0.15 + near * 0.2);
      } else {
        if (!front) {
          // Landepunkt glüht immer stärker
          gxGlow(lx(o.x), lx(o.y), (o.size / 2) * (0.4 + near * 0.6), '#ff6a2a', 0.15 + near * 0.5);
          if (o.z < 30 && ((tt * 12) | 0) % 2) gxRing(lx(o.x), lx(o.y), lx(o.size * 0.4), lx(o.size * 0.28), '#ffc24a', 0.7);
        }
        if (front == o.z < 25) bonusImg(SP.en_magma.img, o.x, o.y, o.z, o.size);
      }
    }
    // Hitzebalken unter jedem Schiff (schmal, ohne Schrift), rot kurz vor dem Überhitzen
    if (front)
      G.players.forEach((p, i) => {
        if (!alive(p)) return;
        const h = bo.heat[i] || 0,
          x = lx(p.x) - 8,
          y = lx(p.y) + 12;
        gxRect(x, y, 16, 1.5, '#2a0d0a', 0.7);
        gxRect(x, y, 16 * h, 1.5, h > 0.8 && ((tt * 8) | 0) % 2 ? '#ffffff' : h > 0.6 ? '#ff6a2a' : '#ffc24a', 0.95);
      });
  }
};
