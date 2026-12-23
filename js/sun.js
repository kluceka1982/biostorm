/* Biostorm · Sektor Sonnenkorona (ab v0.4.44): Flug dicht über einem sterbenden Stern, den der Schwarm anzapft.

   Wahl auf Ebene 1 der Sternenkarte (LV[8], Thema 'sun', js/core.js), Konzept Phil 2026-12-11.
   Grundmechanik: Das Licht kommt von unten (vom Stern). Treibende Schildfelsen werfen lange Schatten nach oben;
   bei einer Eruption ist man nur im Schatten sicher. Weißgold unten, glühendes Rot oben.
   Inhalt wie bei den übrigen Sektoren:
   - vier eigene Gegner: Plasmaquallen (teilen sich beim Abschuss), Segelmotten (das Sonnensegel schluckt Schüsse
     von unten, nur in der Wende verwundbar; zu viele geschluckte Schüsse speit sie zurück), Fleckminen (dunkle
     Sonnenflecken, die im Licht aufblühen und platzen; im Schatten ruhen sie), Kometenspeier (spucken Kometen,
     die nach kurzer Zeit zerplatzen, wenn man sie nicht abschießt)
   - Ereignis Sonneneruption: Drei Schildfelsen treiben ins Bild und bleiben stehen. Der Stern glüht weiß auf
     (Vorwarnung), dann rast eine Strahlungswelle von unten nach oben über das Feld. Wer nicht im Schatten eines
     Felsens steht, wird getroffen; auch Gegner und Kugeln im Licht verbrennen.
   - zweites Ereignis Magnetschlinge (EV2.sun): Plasmaschleifen legen sich um die Schiffe und ziehen sich zu.
     Innen fliegt man zäh wie durch Sirup; wer beim Zuschnappen noch drin ist, bekommt einen Schlag.
   - Mini-Boss Glutmotte: riesige Motte mit Sonnensegel-Flügeln, die Schüsse schlucken. Ab v0.6.15 steht sie
     samt Koop-Zug "Schattenwurf" und Solo-Ersatz "Felsschatten" in drei Phasen in js/moth.js.
   - Boss Heliarch, "Der Sonnentrinker": Kathedralen-Wesen, mit drei Saugrüsseln am Stern verankert. Ab v0.6.24
     steht er mit drei Phasen und dem Koop-Zug "Spiegelbrand" in js/helio.js (Brennstrahl auf einen
     ausgerichteten Sonnenspiegel locken, der ihn ins Sonnenherz zurückwirft).
   - Bonus-Etappe Sonnenwind (BONUS_GAMES.solarwind, ab v0.6.32 Segel-Regatta durch Lichttore)
   Koop-Manöver (Sonnenschirm, Schattenbrücke) stehen in js/coopfly.js, die Glutmotte in js/moth.js, der Heliarch in js/helio.js,
   Auftritt/Abgang (Tod 'eclipse') in js/bossshow.js, Sprites in js/sectorart.js, Hintergründe in js/backgrounds.js,
   Musik lv8 und Klänge in js/audio.js. Anbindung über SEC_EXT (js/sector.js) und BOSS_EXT (js/boss.js).
   Globale Namen beginnen mit sun / SUN_. */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  pjelly: { r: 16, hp: 6, val: 14, pts: 350, drop: 0.07 },
  pjellyS: { r: 10, hp: 2, val: 4, pts: 100, drop: 0 },
  sail: { r: 14, hp: 5, val: 14, pts: 350, drop: 0.07 },
  spot: { r: 13, hp: 3, val: 10, pts: 250, drop: 0.04 },
  spewer: { r: 15, hp: 8, val: 16, pts: 400, drop: 0.08 },
  scomet: { r: 7, hp: 1, val: 1, pts: 40, drop: 0, fixedHp: true },
  moth: { r: 44, hp: 46, val: 120, pts: 3000, drop: 1 }
});
for (const k of ['pjelly', 'sail', 'spewer']) ELITE_OK.add(k);

/**
 * Schatten der Schildfelsen (Licht von unten, also nach oben): len Länge in Logik-Pixeln (allein länger, weil
 * niemand eine Schattenbrücke schlagen kann), k halbe Breite als Anteil des Felsradius, min Mindestbreite.
 */
const SUN_SHADE = { len: 240, soloLen: 320, k: 0.85, min: 24 };
/**
 * Sonneneruption: dur Dauer (s), at Zeitpunkte der Wellen, warn Vorwarnung (s), sweep Zeit der Welle von unten
 * nach oben (s), dmg Schaden an Schiffen im Licht, edmg an Gegnern (mal Balance-Faktor), rocks Schildfelsen.
 */
const SUN_FLARE = { dur: 16, at: [4.5, 9, 13.5], warn: 1.8, sweep: 0.75, dmg: 30, edmg: 5, rocks: 3 };
/**
 * Magnetschlinge: every Takt der neuen Schleifen (s), r Startradius, life Zeit bis zum Zuschnappen (s), slow
 * Tempo innen (Anteil), dmg Schlag beim Zuschnappen, max gleichzeitig.
 */
const SUN_NOOSE = { every: 2.4, r: 150, life: 4.2, slow: 0.45, dmg: 22, max: 3 };
/** Fleckmine: Zeit bis zum Aufblühen im Licht (s), Kugeln beim Platzen. */
const SUN_SPOT = { bloom: 2.8, shots: 8 };
/** Kometenspeier: Ladezeit (s), Kometentempo (px/s), Zündzeit des Kometen (s), Splitter beim Zerplatzen. */
const SUN_SPEW = { charge: 0.7, speed: 230, fuse: 1.1, shards: 5 };
/** Segelmotte: so viele geschluckte Schüsse speit sie als Fächer zurück. */
const SUN_SAIL_SWALLOW = 6;

/* Heliarch (Endboss): Werte, Ablauf, Spiegelbrand und Optik stehen ab v0.6.24 in js/helio.js. */
/* ---------- Wellenskript und Bauplan (eigene Einträge statt der geliehenen der Glutschmiede) ---------- */

/**
 * Wellenskript der Sonnenkorona (Format wie WAVES in js/game.js): Plasmaquallen, Segelmotten, Fleckminen und
 * Kometenspeier, dazu Schildfelsen (rocks), Sonnenkapseln (crates) und Plasmaschranken (laser). Die Lücken um
 * Sekunde 24 und 64 gehören dem Sonnenschirm (FLY_TIMES.sun, js/coopfly.js). Mini-Boss Glutmotte, danach Eruption.
 */
WAVES[8] = [
  '2 pjelly m', '5 darts twin', '8 rocks', '11 sail l', '14 spot', '17 spewer m', '20 pjelly twin',
  '28 sail r', '31 rocks', '34 spot big', '37 jelly m', '40 event2', '42 spewer twin', '46 sail twin', '50 pjelly m',
  '53 crates', '56 darts m big', '59 spot', '68 sail m', '71 laser', '74 spewer m',
  // Atempause, dann Mini-Boss
  '80 mini',
  '86 event', '90 pjelly twin', '93 sail m', '96 spot big', '99 spewer twin', '102 darts twin', '105 rocks big',
  '108 pjelly m big', '111 sail twin', '114 split m', '117 spewer m', '120 spot', '123 pjelly twin', '126 laser',
  '129 sail m big', '132 spewer twin'
];

/**
 * Bauplan der Sonnenkorona (Format wie BAU in js/terrain.js): Protuberanzen-Slalom, treibende Schildfelsen mit
 * Schattenbahnen, eine Plasmaschranke quer übers Feld und ein glühender Engpass vor dem Boss.
 */
BAU[8] = [
  { t: 4, k: 'slalom', len: 700, step: 300, depth: 0.46, items: [{ at: 40, k: 'coins', hug: 'wall', n: 5 }, { at: 340, k: 'coins', hug: 'wall', n: 5 }] },
  { t: 33, k: 'coins', n: 8 },
  { t: 44, k: 'isles', len: 0, n: 5 },
  { t: 53, k: 'coins', n: 8 },
  { t: 58, k: 'gate' },
  { t: 70, k: 'coins', n: 7 },
  { t: 102, k: 'pinch', len: 820, gap: 330, wig: 140, turns: 1.5, items: [{ at: 350, k: 'coins', hug: 'wall', n: 6 }, { at: 300, k: 'laser' }, { at: 600, k: 'gate' }] },
  { t: 122, k: 'coins', n: 8 }
];

/* ---------- Platzhalter-Sprites (die richtigen kommen aus js/sectorart.js bzw. assets/) ---------- */

/** Legt ein Sprite nur an, wenn es noch keins gibt (js/sectorart.js oder eine PNG haben Vorrang). */
function sunSpr(key, w, h, fn) {
  if (!SP[key]) SP[key] = mkSpr(w, h, fn);
}
/** Einfache Ersatzformen, falls js/sectorart.js ein Sprite nicht liefert (sollte nicht vorkommen). */
function sunFallbackSprites() {
  const glow = (c, r = 0.9) => (u, v) => (Math.hypot(u, v) < r ? { h: 4, c } : null);
  sunSpr('en_pjelly', 20, 20, glow('#ffc040'));
  sunSpr('en_pjellyS', 12, 12, glow('#ffd870'));
  sunSpr('en_sail', 22, 18, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.8, 5), RAMP.solar));
  sunSpr('en_sailBank', 12, 18, (u, v) => Pt(ell(u, v, 0, 0, 0.4, 0.9, 5), RAMP.solar));
  sunSpr('en_spot', 16, 16, glow('#2a0a04'));
  sunSpr('en_spewer', 20, 20, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 7), RAMP.umbra));
  sunSpr('en_scomet', 8, 8, glow('#fff2b0'));
  sunSpr('en_moth', 96, 60, (u, v) => Pt(ell(u, v, 0, 0, 0.98, 0.7, 8), RAMP.solar));
  sunSpr('en_mothFold', 60, 60, (u, v) => Pt(ell(u, v, 0, 0, 0.5, 0.9, 8), RAMP.umbra));
  sunSpr('helBody', 112, 96, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 14), RAMP.umbra));
  sunSpr('helWing', 64, 80, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.95, 6), RAMP.solar));
  sunSpr('helBulb', 18, 18, glow('#ffc040'));
  sunSpr('helCore', 28, 28, glow('#fff2b0'));
  sunSpr('helShut', 28, 28, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 5), RAMP.umbra));
  sunSpr('helVent', 14, 14, glow('#ff7a18'));
  sunSpr('sunPlate', 56, 14, (u, v) => Pt(ell(u, v, 0, 0, 0.98, 0.8, 4), RAMP.metal));
  sunSpr('rockS', 24, 24, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 9), RAMP.umbra));
  sunSpr('rockXLS', 48, 48, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 14), RAMP.umbra));
  sunSpr('cratesun', 16, 16, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 6), RAMP.solar, { t: 1 }));
  sunSpr('gatesun', 16, 16, (u, v) => (Math.abs(v) < 0.9 ? { h: 4, c: '#ffc040' } : null));
}
sunFallbackSprites();

/* Farben und Material des Themas in den gemeinsamen Tabellen (Abschuss, Kapseln, Felsen, Partikel) */
KILL_COL.sun = '#ffc040';
CRATE_COL.sun = '#ffd25a';
ROCK_KEY.sun = 'S';
PFX_MAT.sun = { debris: SP.debrisS ? 'debrisS' : 'debrisM', smoke: '#6a3a22', spark: '#ffe07a', drop: '#ffb040' };

/* ---------- Licht und Schatten ---------- */

/** Läuft gerade die Sonnenkorona (auch der Heliarch in der Bossjagd)? */
const sunActive = () => PAL.th == 'sun' || !!(G && G.boss && G.boss.k == 'helio');

/** Alle Felsen, die einen Schatten werfen: Schildfelsen der Korona (auch die Felsinseln des Bauplans). */
const sunRocks = () => (G && G.ob ? G.ob.filter(o => o.k == 'rock' && o.th == 'sun' && !o.dead) : []);

/** Länge der Schatten: allein länger (es gibt niemanden für die Schattenbrücke). */
const sunShadeLen = () => (G.players.filter(p => !p.out).length > 1 ? SUN_SHADE.len : SUN_SHADE.soloLen);

/**
 * Schatten eines Felsens o: Oberkante y0 (knapp über der Felsmitte), Ende y1 weiter oben, halbe Breite hw
 * am Fels und hw1 am Ende (das Licht fächert leicht auf).
 */
function sunShadowOf(o) {
  const hw = Math.max(SUN_SHADE.min, o.r * SUN_SHADE.k),
    y0 = o.y - o.r * 0.35;
  return { x: o.x, y0, y1: y0 - sunShadeLen(), hw, hw1: hw * 1.18 };
}

/** Liegt Punkt (x, y) im Schatten eines Schildfelsens? */
function sunShadeAt(x, y) {
  for (const o of sunRocks()) {
    const s = sunShadowOf(o);
    if (y > s.y0 || y < s.y1) continue;
    const f = (s.y0 - y) / (s.y0 - s.y1);
    if (Math.abs(x - s.x) < s.hw + (s.hw1 - s.hw) * f) return true;
  }
  return false;
}

/**
 * Ist Pilot p vor dem Licht geschützt? Schatten eines Felsens, der Sonnenschirm oder die Schattenbrücke
 * zum Partner (beides js/coopfly.js). w = laufende Welle (für das Manöver "Schattenbrücke").
 */
function sunSafe(p, w) {
  if (sunShadeAt(p.x, p.y) || flyParasolShade(p.x, p.y)) return true;
  if (flyUmbra(p)) {
    if (w) w.umbra = 1;
    return true;
  }
  return false;
}

/* ---------- Strahlungswelle (Eruption, Sonnenstoß des Sonnenschirms, Eruptionen des Heliarchen) ---------- */

/** Neue Welle: Vorwarnung warn Sekunden, dann rast die Front von unten nach oben. f = Höhe der Front. */
const sunWaveNew = (warn = SUN_FLARE.warn) => ({ t: 0, warn, f: H + 40, hurt: 0, umbra: 0 });

/** Stärke der Vorwarnung (0 bis 1, für Licht und Klang) einer Welle w. */
const sunWaveWarn = w => (w && w.t < w.warn ? clamp(w.t / w.warn, 0, 1) : 0);

/**
 * Welle w pro Bild. Was die Front überstreicht und nicht im Schatten liegt, verbrennt: Schiffe nehmen Schaden,
 * Gegner (außer Mini-Bossen) auch, gegnerische Kugeln verglühen. Liefert true, wenn die Welle oben hinaus ist.
 */
function sunWaveUpd(w, dt) {
  const was = w.t;
  w.t += dt;
  if (was == 0) sfx(sfxHas('flare') ? 'flare' : 'warn');
  if (w.t < w.warn) return false;
  if (was < w.warn) {
    addShake(3);
    pfxNet('burst', W / 2, H - 20, 1.4, '#fff2b0');
  }
  const prev = w.f;
  w.f = H + 40 - ((w.t - w.warn) / SUN_FLARE.sweep) * (H + 80);
  const crossed = y => y <= prev && y > w.f; // die Front ist in diesem Bild über y hinweggezogen
  for (const p of G.players) {
    if (!alive(p) || !crossed(p.y) || sunSafe(p, w)) continue;
    w.hurt = 1;
    hurt(p, SUN_FLARE.dmg);
  }
  for (const e of G.en) {
    if (e.dead || e.hid || e.mini || !crossed(e.y) || sunShadeAt(e.x, e.y)) continue;
    e.hp -= SUN_FLARE.edmg * bal().hp;
    e.flash = 0.1;
    if (e.hp <= 0) killE(e);
  }
  for (const b of G.eb) if (crossed(b.y) && !sunShadeAt(b.x, b.y)) b.dead = 1;
  if (w.f > -40) return false;
  if (w.umbra && !w.hurt) flyFeat('umbra'); // zu zweit über die Schattenbrücke gerettet (js/coopfly.js)
  return true;
}

/** Schildfelsen für Eruption und Bosskampf: treibt ins Bild und bleibt auf Höhe ty stehen (hold), bis er losgelassen wird. */
function sunShieldRock(x, ty, delay, tag) {
  G.ob.push({ k: 'rock', x, y: -70 - delay * 60, r: R(46, 54), th: 'sun', sd: (Math.random() * 1000) | 0, hold: tag, ty });
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Wellen der Korona-Arten erzeugen (Einträge im Wellenskript WAVES[8], js/game.js). */
  spawn(k, o, side, big) {
    switch (k) {
      case 'pjelly':
        // Plasmaquallen: zwei bis drei in lockerer Reihe, sinken pulsierend
        for (let i = 0; i < 2 + big; i++)
          G.en.push(mkE('pjelly', { x: clamp(wavePos(o) + (i - 1) * 70, 80, W - 80), y: -30 - i * 50, t: R(0, 3), fireT: 2 + i }));
        return true;
      case 'sail': {
        // Segelmotten: kreuzen im S-Bogen herab, je eine von beiden Seiten
        for (let i = 0; i < 2 + big; i++) {
          const x0 = clamp(wavePos(o), 200, W - 200);
          G.en.push(mkE('sail', { x: x0, y: -30 - i * 90, x0, t: i * 0.7, sw: 0, A: R(110, 160), f: R(0.9, 1.2) }));
        }
        return true;
      }
      case 'spot':
        // Fleckminen: drei (groß: fünf) dunkle Flecken quer über das Feld
        for (let i = 0; i < 3 + big * 2; i++)
          G.en.push(mkE('spot', { x: W * (0.2 + (0.6 * i) / (2 + big * 2)) + R(-30, 30), y: -20 - R(0, 80), t: 0, bl: 0 }));
        sfx('warn');
        return true;
      case 'spewer':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('spewer', { x: wavePos(o), y: -30 - i * 60, ty: R(90, 150), t: 0, fireT: 1.4 + i, ch: 0 }));
        return true;
    }
    return false;
  },

  /** Verhalten pro Bild. */
  upd(e, dt) {
    const D = bal().fire;
    switch (e.k) {
      case 'pjelly':
        // Pulsieren: bei jedem Zusammenziehen ein kleiner Schub nach unten, dazwischen fast Stillstand
        e.t += dt;
        e.y += (25 + Math.max(0, Math.sin(e.t * 2.4)) * 70) * dt;
        e.x = clamp(e.x + Math.sin(e.t * 0.9) * 18 * dt, 60, W - 60);
        if ((e.fireT -= dt) <= 0) {
          e.fireT = 3.4 / D + 0.8;
          waveRing(e, 6);
        }
        if (e.y > H + 30) e.dead = 1;
        return true;
      case 'pjellyS':
        // Abgespaltene Hälfte: treibt schräg auseinander, schießt einmal gezielt
        e.t += dt;
        e.x += e.vx * dt;
        e.y += (e.vy + 40) * dt;
        e.vx *= 1 - dt * 0.8;
        e.vy *= 1 - dt * 0.8;
        if (!e.shot && e.t > 0.9) {
          e.shot = 1;
          waveAim(e, 0);
        }
        if (e.y > H + 30 || e.x < -30 || e.x > W + 30) e.dead = 1;
        return true;
      case 'sail':
        // S-Bogen: an den Wendepunkten (Sinus ganz außen) kippt das Segel und zeigt den Leib
        e.t += dt;
        e.x = clamp(e.x0 + Math.sin(e.t * e.f) * e.A, 50, W - 50);
        e.y += 75 * dt;
        e.bank = Math.abs(Math.cos(e.t * e.f)) < 0.38 ? 1 : 0;
        if (e.y > H + 30) e.dead = 1;
        return true;
      case 'spot': {
        // Dunkler Fleck treibt mit dem Bild; im Licht blüht er auf, im Schatten ruht er
        e.t += dt;
        e.y += (G.sv * 0.7 + 30) * dt;
        if (!sunShadeAt(e.x, e.y) && e.y > 30) e.bl += dt;
        if (e.bl >= SUN_SPOT.bloom) {
          e.dead = 1; // platzt ohne Belohnung
          pfxNet('burst', e.x, e.y, 0.8, '#ffc040');
          sfx('boom');
          waveRing(e, SUN_SPOT.shots);
        }
        if (e.y > H + 30) e.dead = 1;
        return true;
      }
      case 'spewer':
        updSpewer(e, dt, D);
        return true;
      case 'scomet':
        // Komet: fliegt gerade, zieht eine Glutspur und zerplatzt nach der Zündzeit in Splitter
        e.t += dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.t > SUN_SPEW.fuse) {
          e.dead = 1;
          pfxNet('burst', e.x, e.y, 0.6, '#fff2b0');
          const a = Math.atan2(e.vy, e.vx);
          if (G.eb.length + SUN_SPEW.shards <= waveShotCap())
            for (let j = 0; j < SUN_SPEW.shards; j++) eShot(e.x, e.y, a + (j - 2) * 0.35, waveShotSpeed());
        }
        if (e.y > H + 30 || e.y < -40 || e.x < -30 || e.x > W + 30) e.dead = 1;
        return true;
    }
    return false;
  },

  /** Segelmotte: Schüsse von unten schluckt das Sonnensegel. true = Schuss verbraucht. */
  hit(e, bl) {
    if (e.k == 'sail' && !e.bank && bl.vy < 0) {
      sunSwallow(e, bl);
      if (++e.sw >= SUN_SAIL_SWALLOW) {
        // Segel voll: speit einen Fächer aus drei Glutkugeln nach unten
        e.sw = 0;
        if (waveMayFire(e, 3)) for (let j = -1; j <= 1; j++) eShot(e.x, e.y + 8, Math.PI / 2 + j * 0.3, waveShotSpeed());
      }
      return true;
    }
    return false;
  },

  /** Plasmaqualle teilt sich in zwei kleine Hälften. */
  kill(e) {
    if (e.k != 'pjelly') return;
    sfx('split');
    for (const s of [-1, 1]) G.en.push(mkE('pjellyS', { x: e.x + s * 10, y: e.y, vx: s * R(90, 130), vy: R(-40, 0), t: 0 }));
  },

  /** Zeichnen der Korona-Gegner. */
  draw(e) {
    const fl = e.flash > 0,
      x = lx(e.x),
      y = lx(e.y);
    switch (e.k) {
      case 'pjelly':
      case 'pjellyS': {
        const big = e.k == 'pjelly',
          pulse = 0.5 + 0.5 * Math.sin((e.t || 0) * 2.4);
        gxGlow(x, y, big ? 16 : 10, '#ffc040', 0.35 + pulse * 0.25);
        spr(nestSpr(big ? 'en_pjelly' : 'en_pjellyS'), e.x, e.y, { sh: 5, fl });
        glareFx(e, x, y); // Geblendete (js/glareart.js)
        return true;
      }
      case 'sail':
        // Segel glüht mit jedem geschluckten Schuss heller; gekippt nur der schmale Leib
        if (!e.bank) gxGlow(x, y, 14, '#ffd25a', 0.2 + e.sw * 0.08);
        spr(nestSpr(e.bank ? 'en_sailBank' : 'en_sail'), e.x, e.y, { sh: 6, fl, flip: Math.cos(e.t * e.f) < 0 });
        glareFx(e, x, y);
        return true;
      case 'spot':
        drawSpot(e, x, y, fl);
        return true;
      case 'spewer':
        if (e.ch > 0) gxGlow(x, y + 5, 10 + (1 - e.ch / SUN_SPEW.charge) * 10, '#fff2b0', 0.8);
        spr(nestSpr('en_spewer'), e.x, e.y, { sh: 6, fl });
        glareFx(e, x, y);
        return true;
      case 'scomet': {
        // Glutspur gegen die Flugrichtung, Kern blinkt kurz vor dem Zerplatzen
        const d = Math.hypot(e.vx, e.vy) || 1;
        for (let j = 1; j <= 4; j++)
          gxCircle(lx(e.x - (e.vx / d) * j * 9), lx(e.y - (e.vy / d) * j * 9), 3 - j * 0.5, '#ff9a3a', 0.6 - j * 0.12);
        const late = e.t > SUN_SPEW.fuse - 0.35 && ((tt * 16) | 0) % 2;
        gxGlow(x, y, 9, late ? '#ffffff' : '#ffd25a', 0.8);
        spr(SP.en_scomet, e.x, e.y, { fl: fl || late });
        return true;
      }
    }
    return false;
  },

  /** Ereignis Sonneneruption (Wellenskript-Eintrag "event"). */
  startEvent(th) {
    if (th != 'sun') return false;
    G.ev = { k: 'flare', ext: 1, t: 0, dur: SUN_FLARE.dur, n: 0, w: null, hurt0: statsFor().hurt };
    // Drei Schildfelsen treiben ins Bild und bleiben im unteren Drittel stehen (hold), solange die Eruption dauert
    for (let i = 0; i < SUN_FLARE.rocks; i++)
      sunShieldRock(W * (0.22 + i * 0.28) + R(-30, 30), H * R(0.62, 0.78), i * 0.6, 'flare');
    fText(W / 2, H / 2 - 60, 'Sonneneruption', '#fff2b0');
    sfx(sfxHas('flare') ? 'flare' : 'warn');
    return true;
  },

  /** Sonneneruption und Magnetschlinge pro Bild. */
  updEvent(ev, dt) {
    if (ev.k == 'flare') {
      ev.t += dt;
      if (!ev.w && ev.n < SUN_FLARE.at.length && ev.t >= SUN_FLARE.at[ev.n]) {
        ev.n++;
        ev.w = sunWaveNew();
      }
      if (ev.w && sunWaveUpd(ev.w, dt)) ev.w = null;
      if (ev.t > ev.dur && !ev.w) {
        // Ohne Treffer überstanden: Abzeichen "Schattenspringer"
        if (statsFor().hurt == ev.hurt0 && G.players.some(alive)) badgeGet('shade');
        G.ev = null;
      }
      return true;
    }
    if (ev.k == 'noose') {
      updNoose(ev, dt);
      return true;
    }
    return false;
  },

  /* --- Haken nur für den Balance-Bot (tools/balance.mjs), Ziel und Gefahr stehen weiter unten --- */
  botGoal: p => sunGoal(p),
  botDanger: (x, y) => sunDanger(x, y),

  /** Schildfelsen halten ihre Höhe, solange Eruption oder Bosskampf läuft. */
  update(dt) {
    if (!sunActive()) return;
    const ev = G.ev;
    for (const o of G.ob) {
      if (!o.hold) continue;
      if (o.hold == 'moth') continue; // Schildfelsen des Glutmotten-Kampfs hält js/moth.js
      const keep = (o.hold == 'flare' && ev && ev.k == 'flare') || (o.hold == 'boss' && G.boss && !G.boss.dying);
      if (!keep) {
        o.hold = 0; // loslassen: treibt mit dem Bild davon
        continue;
      }
      o.y -= G.sv * dt; // das Scrollen aus updObstacles wieder aufheben
      o.y += (o.ty - o.y) * Math.min(1, dt * 0.9);
    }
  },

  /** In der Magnetschlinge fliegt man zäh. */
  post(p, dt) {
    const ev = G.ev;
    if (!ev || ev.k != 'noose' || !alive(p)) return;
    if ((ev.lp || []).some(l => Math.hypot(p.x - l.x, p.y - l.y) < l.r)) {
      p.x = p.ox + (p.x - p.ox) * SUN_NOOSE.slow;
      p.y = p.oy + (p.y - p.oy) * SUN_NOOSE.slow;
    }
  },

  /** Unter den Hindernissen: Licht von unten und die Schatten der Schildfelsen. */
  below() {
    if (!sunActive() || G.phase == 'bonus') return;
    const ev = G.ev,
      w = sunCurWave(),
      warn = sunWaveWarn(w);
    // Der Stern leuchtet von unten; vor einer Eruption immer heller
    gxGradRect('v', 0, LH * 0.4, LW, LH * 0.6, [[0, 'rgba(255,200,80,0)'], [1, '#ffd25a']], 0.12 + warn * 0.5, true);
    for (const o of sunRocks()) drawSunShadow(o, 0.62);
    if (ev && ev.k == 'noose') drawNooseBelow(ev);
  },

  /** Über allem: Welle der Eruption, Schleifen, Brennstrahl-Vorwarnung. */
  above() {
    if (!sunActive()) return;
    const ev = G.ev;
    if (ev && ev.k == 'noose') drawNoose(ev);
    const w = sunCurWave();
    if (w) drawSunWave(w);
  }
});

/* Zweites Ereignis der Sonnenkorona (Start über startEvent2 in js/events.js) */
EV2.sun = { k: 'noose', name: 'Magnetschlinge', col: '#ffb04a', sfx: 'magnet' };

/** Welle, die gerade läuft: Eruption, Sonnenstoß des Sonnenschirms oder Eruption des Heliarchen (nur eine zugleich zeichnen). */
function sunCurWave() {
  if (G.ev && G.ev.k == 'flare' && G.ev.w) return G.ev.w;
  const ps = G.fly && G.fly.psol;
  if (ps && ps.w) return ps.w;
  if (G.boss && G.boss.k == 'helio' && G.boss.flr) return G.boss.flr;
  return null;
}

/* ---------- Gegner im Einzelnen ---------- */

/** Ein geschluckter Schuss: kein Klirren, nur ein heller Lichtfleck auf dem Segel. */
function sunSwallow(e, bl) {
  pfxNet('burst', bl.x, bl.y, 0.25, '#ffd25a');
  e.flash = 0.03;
}

/** Kometenspeier: schwebt ein, pendelt, lädt (Maul glüht) und spuckt einen Kometen auf den nächsten Piloten. */
function updSpewer(e, dt, D) {
  e.t += dt;
  if (e.t > 14) e.y -= 90 * dt;
  else e.y += (e.ty - e.y) * Math.min(1, dt * 1.4);
  e.x = clamp(e.x + Math.sin(e.t * 0.6) * 30 * dt, 70, W - 70);
  if (e.ch > 0) {
    if ((e.ch -= dt) <= 0 && waveMayFire(e, SUN_SPEW.shards)) {
      const p = target(e.x, e.y),
        a = Math.atan2(p.y - e.y, p.x - e.x);
      G.en.push(mkE('scomet', { x: e.x, y: e.y + 10, vx: Math.cos(a) * SUN_SPEW.speed, vy: Math.sin(a) * SUN_SPEW.speed, t: 0 }));
      sfx('eshot');
    }
  } else if ((e.fireT -= dt) <= 0 && e.t < 14 && e.y > 40) {
    e.fireT = 3 / D + 0.8;
    e.ch = SUN_SPEW.charge;
    sfx('charge');
  }
  if (e.y < -50 && e.t > 14) e.dead = 1;
}

/** Fleckmine: dunkler Fleck mit Halbschatten; beim Aufblühen wächst ein heller Rand und er blinkt. */
function drawSpot(e, x, y, fl) {
  const k = clamp(e.bl / SUN_SPOT.bloom, 0, 1);
  if (k > 0.05) gxGlow(x, y, 8 + k * 14, '#ffc040', 0.2 + k * 0.6);
  if (k > 0.7 && ((tt * 12) | 0) % 2) gxRing(x, y, 8 + k * 4, 8 + k * 4, '#fff2b0', 0.8);
  spr(nestSpr('en_spot'), e.x, e.y, { fl });
  if (k > 0.3) gxRing(x, y, 7, 7, '#ff9a3a', k);
}

/* ---------- Magnetschlinge (zweites Ereignis) ---------- */

/**
 * Magnetschlinge pro Bild: Alle SUN_NOOSE.every Sekunden legt sich eine Plasmaschleife, jede zweite um einen
 * Piloten. Sie zieht sich zu (Radius schrumpft) und schnappt nach life Sekunden zusammen.
 */
function updNoose(ev, dt) {
  ev.t += dt;
  ev.lp = ev.lp || [];
  if ((ev.next -= dt) <= 0 && ev.t < ev.dur - SUN_NOOSE.life && ev.lp.length < SUN_NOOSE.max) {
    ev.next = SUN_NOOSE.every;
    ev.n++;
    const live = G.players.filter(alive),
      p = ev.n % 2 && live.length ? live[ev.n % live.length] : null,
      x = p ? p.x + R(-40, 40) : R(180, W - 180),
      y = p ? p.y + R(-40, 20) : R(200, H - 140);
    ev.lp.push({ x: clamp(x, 120, W - 120), y: clamp(y, 140, H - 90), r: SUN_NOOSE.r, t: 0, a: R(0, TAU) });
    sfx('charge');
  }
  for (const l of ev.lp) {
    l.t += dt;
    const k = clamp(l.t / SUN_NOOSE.life, 0, 1);
    l.r = SUN_NOOSE.r * (1 - 0.85 * Math.pow(k, 1.4));
    if (l.t >= SUN_NOOSE.life) {
      // Zuschnappen: wer noch innen ist, bekommt einen Schlag
      l.dead = 1;
      pfxNet('burst', l.x, l.y, 0.8, '#ffb04a');
      sfx('crack');
      for (const p of G.players) if (alive(p) && Math.hypot(p.x - l.x, p.y - l.y) < l.r + 12) hurt(p, SUN_NOOSE.dmg);
    }
  }
  ev.lp = ev.lp.filter(l => !l.dead);
  if (ev.t > ev.dur && !ev.lp.length) G.ev = null;
}
/** Innen der Schleife: orangener Schimmer am Boden (zäh wie Sirup). */
function drawNooseBelow(ev) {
  for (const l of ev.lp || []) gxCircle(lx(l.x), lx(l.y), lx(l.r), '#ff8a2a', 0.1 + 0.05 * Math.sin(tt * 6));
}
/** Plasmaschleife: flackernder Ring aus Plasmaknoten, kurz vor dem Zuschnappen weiß blinkend. */
function drawNoose(ev) {
  const k = evFade(ev);
  for (const l of ev.lp || []) {
    const x = lx(l.x),
      y = lx(l.y),
      r = lx(l.r),
      late = l.t > SUN_NOOSE.life - 0.6 && ((tt * 14) | 0) % 2,
      col = late ? '#ffffff' : '#ffb04a',
      n = 28;
    for (let j = 0; j < n; j++) {
      const a = l.a + (j / n) * TAU + l.t * 0.8,
        wob = Math.sin(a * 5 + tt * 9) * 1.5;
      gxRect(snap(x + Math.cos(a) * (r + wob)), snap(y + Math.sin(a) * (r + wob)), 1.5, 1.5, j % 3 ? col : '#fff2b0', 0.9 * k);
    }
    gxRing(x, y, r, r, col, 0.5 * k);
    gxGlow(x, y, r + 6, '#ff8a2a', 0.25 * k);
  }
}

/* ---------- Sonnenkorona zeichnen: Schatten und Welle ---------- */

/** Schatten eines Schildfelsens: dunkle, nach oben auslaufende Säule, leicht auffächernd. a = Deckkraft. */
function drawSunShadow(o, a) {
  const s = sunShadowOf(o),
    y0 = lx(s.y0),
    y1 = lx(s.y1),
    n = 4; // vier Streifen für den Fächer
  for (let j = 0; j < n; j++) {
    const ya = y0 + ((y1 - y0) * j) / n,
      hw = lx(s.hw + ((s.hw1 - s.hw) * (j + 0.5)) / n),
      k = 1 - (j / n) * 0.45;
    gxRect(lx(s.x) - hw, ya + (y1 - y0) / n, hw * 2, (y0 - y1) / n, '#06030f', a * k);
    // Lichtsaum an beiden Seiten: dort streift das Sternlicht am Fels vorbei (zeigt die Grenze der Deckung)
    for (const sd of [-1, 1]) gxRect(lx(s.x) + sd * hw - (sd > 0 ? 1 : 0), ya + (y1 - y0) / n, 1, (y0 - y1) / n, '#ffd25a', 0.6 * a * k);
  }
}

/**
 * Strahlungswelle: Vorwarnung = der untere Rand glüht immer weißer, Lichtfinger zucken hoch. Danach die Front als
 * weißgoldenes Band mit Hitzeflimmern, darunter verblassendes Licht. Die Schatten werden darüber noch einmal
 * dunkel gezeichnet, damit man sieht, wer sicher ist (auch die Schiffe darin werden dunkler).
 */
function drawSunWave(w) {
  const warn = sunWaveWarn(w);
  if (w.t < w.warn) {
    const blink = ((tt * (6 + warn * 14)) | 0) % 2;
    gxGradRect('v', 0, LH * 0.55, LW, LH * 0.45, [[0, 'rgba(255,242,176,0)'], [1, '#fff2b0']], 0.15 + warn * 0.45, true);
    if (blink) gxRect(0, LH - 3, LW, 3, '#ffffff', 0.5 + warn * 0.5);
    for (let j = 0; j < 7; j++) {
      const x = (hash(j, ((tt * 4) | 0) + 3) * LW) | 0,
        h = 20 + warn * 60 * hash(j, 9);
      gxRect(x, LH - h, 1, h, '#fff2b0', 0.3 + warn * 0.4);
    }
  } else {
    // Hinter der Front verblasst das Licht, je höher sie steigt (am Ende bleibt das Bild nicht weiß)
    const fy = lx(w.f),
      left = clamp((w.f + 40) / (H + 80), 0, 1);
    gxGradRect('v', 0, fy, LW, Math.min(LH - fy, 90), [[0, '#ffffff'], [0.2, '#fff2b0'], [1, 'rgba(255,200,80,0)']], 0.6, true);
    gxGradRect('v', 0, fy, LW, LH - fy, [[0, '#fff2b0'], [1, 'rgba(255,200,80,0)']], 0.35 * left, true);
    gxRect(0, fy - 1, LW, 2, '#ffffff', 0.9);
    gxGlowLine(0, fy, LW, fy, 10, '#fff2b0', 0.7);
    for (let j = 0; j < 4; j++) gxHeat(LW * (0.125 + j * 0.25), fy + 8, 50, 1.5);
  }
  for (const o of sunRocks()) drawSunShadow(o, 0.35 + warn * 0.25);
}

/* ---------- Boss Heliarch: eigene Datei js/helio.js (drei Phasen, Koop-Zug Spiegelbrand) ---------- */

/* ---------- Hilfen für den Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Gefahr an Punkt (x, y) in der Sonnenkorona, die keine Kugel ist: Welle ohne Schatten, Schleifen kurz vor dem
 * Zuschnappen, aufblühende Fleckminen (Brennstrahl und Flammenbögen des Heliarchen: js/helio.js).
 */
function sunDanger(x, y) {
  if (!G || !sunActive()) return 0;
  let d = 0;
  const w = sunCurWave();
  if (w && w.f > y - 30 && !sunShadeAt(x, y) && !flyParasolShade(x, y)) d += w.t > w.warn * 0.3 ? 4e5 : 1e5;
  const ev = G.ev;
  if (ev && ev.k == 'noose')
    for (const l of ev.lp || []) if (Math.hypot(x - l.x, y - l.y) < l.r + 20) d += l.t > SUN_NOOSE.life * 0.5 ? 3e5 : 4e4;
  for (const e of G.en) {
    if (e.dead) continue;
    if (e.k == 'spot' && e.bl > SUN_SPOT.bloom * 0.7 && Math.hypot(x - e.x, y - e.y) < 140) d += 5e4;
  }
  return d;
}

/**
 * Ziel des Bots in der Sonnenkorona (oder null): vor einer Welle in den nächsten Schatten (über einen Schildfelsen),
 * sonst zu zweit den Sonnenschirm tragen (js/coopfly.js). Den Bosskampf steuert js/helio.js (helioBotGoal).
 */
function sunGoal(p) {
  if (!G || !sunActive()) return null;
  const w = sunCurWave();
  if (w && w.f > p.y - 40 && !sunSafe(p)) {
    let best = null,
      bd = 1e9;
    for (const o of sunRocks()) {
      const s = sunShadowOf(o),
        gy = clamp(p.y, s.y1 + 30, s.y0 - 40),
        d = Math.hypot(o.x - p.x, gy - p.y);
      if (d < bd) {
        bd = d;
        best = { o, at: [o.x, gy] };
      }
    }
    if (best) {
      // Noch unter dem Fels? Dann erst seitlich vorbei nach oben (der Fels schiebt das Schiff sonst zurück)
      const o = best.o;
      if (p.y > o.y - o.r * 0.5) {
        const side = p.x < o.x ? -1 : 1;
        return [o.x + side * (o.r + 30), o.y - o.r - 24];
      }
      return best.at;
    }
  }
  return flyParasolGoal(p);
}

/* ---------- Bonus-Etappe Sonnenwind (ab v0.6.32 "Sonnenregatta") ----------
   Segeln statt Ringe: Jedes Schiff spannt ein Sonnensegel. Seine Fahrt (bo.ft je Pilot, 0 bis 1) ist der Antrieb
   der Regatta: Goldene Böen aus der Tiefe (Landemarke, Signal-System in js/bonus.js) blähen das Segel, sonst flaut
   es langsam ab. Die Regattabahn besteht aus Lichttoren (zwei Bojen mit einem Lichtband dazwischen), die nacheinander
   aus der Tiefe kommen; eine Kurslinie verbindet sie in Reihenfolge. Wer beim Durchgang zwischen den Bojen ist,
   bekommt Credits mal Fahrt, ein verpasstes Tor nimmt Wind aus dem Segel.
   Der Seitenwind treibt die Schiffe und dreht alle paar Sekunden. Die Bahn kreuzt wie beim Segeln: gegen den Wind
   liegt das nächste Tor nah, mit dem Wind weit.
   Zu zweit Windschatten: Wer dicht hinter dem Partner fliegt, füllt sein Segel von selbst (ein Lichtkegel hinter dem
   vorderen Schiff zeigt die Zone, leuchtet auf, wenn jemand drin ist). Allein blähen Böen das Segel stärker.
   Protuberanzen schießen aus der Tiefe herauf (roter Zackenschatten am Einschlagsort), Treffer = trudeln.
   Mode 7: Die Kamera legt sich in den Wind, der Boden zieht umso schneller vorbei, je voller die Segel sind (cam).
   Ohne Waffen. Messung: node tools/balance.mjs bonus solarwind. */

/** Werte des Sonnenwinds (Balance hier). Paare [a, b] = Anfang / Ende der Etappe bzw. solo / zu zweit. */
const SOLW = {
  dur: 50, // Dauer der Etappe (s): eine Regatta mit gut 25 Toren
  fly: [2.7, 2.2], // Flugzeit eines Tors aus der Tiefe am Anfang / am Ende (s)
  gateT: [1.9, 1.5], // Abstand zweier Tore am Anfang / am Ende (s)
  gw: [62, 78], // halbe Torbreite (Abstand Mitte bis Boje), solo / zu zweit
  gy: 95, // ein Tor zählt bis so weit über und unter seiner Torlinie (zu zweit passt ein Gespann hintereinander durch)
  gyMin: 300, // Torlinien liegen zwischen dieser Höhe und gyMax (logisches y)
  gyMax: 500, // (zu zweit fliegt das hintere Schiff im Windschatten noch bis 120 tiefer)
  // Kurs: seitlicher Versatz zum nächsten Tor. Mit dem Wind weit, gegen den Wind kurz (Kreuzen). Erreichbar:
  // Tempo 190 ± Wind 60 über den kürzesten Torabstand 1,5 s: mit dem Wind 375 px > 240, gegen den Wind 195 px > 130
  down: [120, 240],
  up: [60, 130],
  wind: 60, // stärkster Seitenwind (px/s)
  turn: [5, 7.5], // Abstand der Windwechsel (s)
  gust: 44, // Fangradius einer Bö (logische Pixel)
  gustSide: [50, 95], // eine Bö liegt so weit neben der Kurslinie (ein kleiner Umweg)
  kick: [0.5, 0.4], // Fahrt je Bö, solo / zu zweit (allein blähen Böen stärker)
  decay: 0.11, // Abflauen der Fahrt je Sekunde
  miss: 0.3, // Fahrt-Verlust bei verpasstem Tor
  ft0: 0.3, // Fahrt am Anfang
  draft: 0.34, // Windschatten: Fahrt je Sekunde für das hintere Schiff
  draftDx: 46, // Windschatten-Zone: seitlich höchstens so weit vom vorderen Schiff …
  draftY: [24, 120], // … und so weit dahinter (unterhalb)
  val: 4, // Credits je Tor und Pilot bei schlaffem Segel; volle Fahrt zählt das Dreifache
  gustVal: 2, // Credits je Bö und Pilot
  flareT: [1.9, 1.2], // Abstand zweier Protuberanzen am Anfang / am Ende (s)
  flareFly: [1.7, 1.4], // ihre Flugzeit aus der Tiefe (s)
  flareAim: 0.5, // Anteil, der auf einen Piloten zielt
  clear: 80, // Protuberanzen landen nie so nah an einem Tor oder einer Bö, die ungefähr gleichzeitig ankommt
  roll: 0.16, // Neigung der Kamera bei vollem Seitenwind (Bogenmaß)
  boost: 380 // Zusatztempo des Bodens bei vollen Segeln (Bodenpixel/s)
};
/** Linear zwischen Anfangs- und Endwert eines Paars [a, b] nach Fortschritt k (0 bis 1). */
const solwLerp = (ab, k) => ab[0] + (ab[1] - ab[0]) * k;
/** Credits für einen Durchgang bei Fahrt ft (0 bis 1): einfach bei schlaffem, dreifach bei vollem Segel. */
const solwGateVal = ft => Math.round(SOLW.val * (1 + 2 * clamp(ft, 0, 1)));
/** Halbe Torbreite für die aktuelle Besatzung. */
const solwGw = () => SOLW.gw[G.n > 1 ? 1 : 0];

/**
 * Liegt Schiff q im Windschatten von Schiff p? Dicht hinter (unterhalb) und fast genau in seiner Spur.
 * Gilt nur zu zweit; das vordere Schiff muss steuerbar sein (ein trudelndes Schiff gibt keinen Schatten).
 */
function solwInDraft(p, q) {
  if (!p || !q || p == q || !alive(p) || !alive(q) || p.stun > 0) return false;
  const dy = q.y - p.y;
  return Math.abs(q.x - p.x) < SOLW.draftDx && dy > SOLW.draftY[0] && dy < SOLW.draftY[1];
}

/**
 * Nächstes Tor der Regattabahn: seitlich versetzt vom letzten, mit dem Wind weit, gegen den Wind kurz.
 * Am Rand dreht der Kurs um. Jede zweite Torlücke bekommt eine Bö etwas neben der Kurslinie (halbe Strecke).
 */
function solwNextGate(bo, prog) {
  const v = BONUS_Z / solwLerp(SOLW.fly, prog),
    last = bo.course,
    windDir = Math.sign(bo.windTo || 1),
    gw = solwGw();
  // Richtung: meist mit dem Wind (weit), jedes dritte Tor dagegen (kurz); am Rand immer zur Mitte
  let dir = bo.gateN % 3 == 2 ? -windDir : windDir;
  if (last.x + dir * SOLW.down[0] > W - 60 - gw) dir = -1;
  if (last.x + dir * SOLW.down[0] < 60 + gw) dir = 1;
  const span = dir == windDir ? SOLW.down : SOLW.up,
    x = clamp(last.x + dir * R(span[0], span[1]), 60 + gw, W - 60 - gw),
    y = clamp(last.y + R(-70, 70), SOLW.gyMin, SOLW.gyMax);
  bo.it.push({ k: 'gate', x, y, z: BONUS_Z, v, n: bo.gateN });
  bo.max += solwGateVal(1) * G.n;
  // Bö auf halber Strecke, quer zur Kurslinie versetzt (wer sie holt, fliegt einen kleinen Umweg)
  if (bo.gateN % 2 == 1) {
    const mx = (last.x + x) / 2,
      my = (last.y + y) / 2,
      side = (Math.random() < 0.5 ? -1 : 1) * R(SOLW.gustSide[0], SOLW.gustSide[1]),
      // Ankunft auf halbem Weg zwischen letztem und diesem Tor: fliegt etwas schneller als das Tor
      tFly = BONUS_Z / v - solwLerp(SOLW.gateT, prog) / 2;
    bo.it.push({ k: 'gust', x: clamp(mx + side, 60, W - 60), y: clamp(my + R(-30, 30), 200, H - 60), z: BONUS_Z, v: BONUS_Z / tFly, a: R(0, TAU) });
    bo.max += SOLW.gustVal * G.n;
  }
  bo.course = { x, y };
  bo.gateN++;
  bonusCue(true);
}

/**
 * Neue Protuberanz: oft auf einen Piloten gezielt, aber nie auf ein Tor oder eine Bö, die ungefähr gleichzeitig
 * ankommt (sonst müsste man zwischen Ziel und Treffer wählen). Ohne Platz nach sechs Versuchen fällt sie aus.
 */
function solwFlare(bo, prog) {
  const v = BONUS_Z / solwLerp(SOLW.flareFly, prog),
    tLand = BONUS_Z / v,
    live = G.players.filter(alive),
    gw = solwGw();
  for (let k = 0; k < 6; k++) {
    const aim = live.length && Math.random() < SOLW.flareAim ? pick(live) : null,
      x = aim ? clamp(aim.x + R(-30, 30), 60, W - 60) : R(60, W - 60),
      y = aim ? clamp(aim.y + R(-30, 30), 160, H - 40) : R(180, H - 40),
      blocked = bo.it.some(o => {
        if (o.k == 'flare' || Math.abs(o.z / o.v - tLand) > 0.7) return false;
        if (o.k == 'gate') return Math.abs(x - o.x) < gw + SOLW.clear * 0.5 && Math.abs(y - o.y) < SOLW.gy;
        return Math.hypot(x - o.x, y - o.y) < SOLW.clear;
      });
    if (blocked) continue;
    bo.it.push({ k: 'flare', x, y, z: BONUS_Z, v, size: R(30, 40) });
    bonusCue(false);
    return;
  }
}

/** Ein Lichttor kommt auf der Ebene an: wer zwischen den Bojen ist, zählt mit seiner Fahrt, wer daneben fliegt, verliert Wind. */
function solwGatePass(bo, o) {
  const gw = solwGw();
  let missed = false;
  for (const p of G.players) {
    if (!alive(p) || p.stun > 0) continue;
    if (Math.abs(p.x - o.x) < gw && Math.abs(p.y - o.y) < SOLW.gy) {
      bonusGain(solwGateVal(bo.ft[p.i]), p.x, p.y - 22, G.n > 1 ? bonusPilotCol(p.i) : BONUS_GOLD);
      pfxNet('burst', p.x, p.y - 10, 0.35, '#fff2b0');
    } else {
      bo.ft[p.i] = Math.max(0, bo.ft[p.i] - SOLW.miss);
      missed = true;
    }
  }
  sfx(missed ? 'no' : 'coin');
  bo.gl = 0.5; // Lichtband des Tors blitzt kurz über die ganze Breite
  bo.gx = o.x;
  bo.gyl = o.y;
}

/** Eine Bö kommt an: Segel blähen sich (allein stärker), kleine Gutschrift. */
function solwGustPass(bo, o) {
  const inside = G.players.filter(p => alive(p) && !(p.stun > 0) && Math.hypot(p.x - o.x, p.y - o.y) < SOLW.gust);
  for (const p of inside) {
    bo.ft[p.i] = Math.min(1, bo.ft[p.i] + SOLW.kick[G.n > 1 ? 1 : 0]);
    bonusGain(SOLW.gustVal, p.x, p.y - 22, '#ffd25a');
    pfxNet('burst', p.x, p.y, 0.5, '#ffd25a');
  }
  if (inside.length) sfx('gust');
}

/* ---------- Zeichnen ---------- */

/**
 * Landemarke eines Lichttors auf der Spielebene: zwei Bojen bei x ± gw (kleine Lichtsäulen), ein kräftiges Lichtband
 * dazwischen auf dunklem Grund (hebt sich vom glühenden Boden ab), zwei Klammern, die sich von außen auf die Bojen
 * zuziehen (WANN man drin sein muss), und schwache Seitenlinien (wie weit vor und hinter dem Band es noch zählt).
 * Kurz vorher blinkt das Band weiß.
 */
function solwGateMark(x, y, gw, near, col = BONUS_GOLD) {
  const X = lx(x),
    Y = lx(y),
    hw = lx(gw),
    gy = lx(SOLW.gy),
    span = hw * (1 + (1 - near) * 0.9), // Klammern: 1,9 × halbe Breite → 1 ×
    a = 0.35 + 0.65 * near;
  gxRect(X - hw, Y - 2, hw * 2, 5, '#000000', 0.35 + 0.25 * near); // dunkler Grund unter dem Band
  gxGlow(X, Y, hw * 0.9, col, 0.1 + 0.25 * near);
  gxRect(X - hw, Y - 1, hw * 2, 3, col, 0.3 + 0.5 * near); // Lichtband
  gxRect(X - hw, Y, hw * 2, 1, '#fff2b0', a); // heller Kern
  // Seitenlinien: gestrichelt nach vorn und hinten (so weit zählt das Tor)
  for (const s of [-1, 1])
    for (let d = -gy * 0.5; d < gy * 0.5; d += 4) gxRect(snap(X + s * hw), snap(Y + d), 1, 2, col, (0.1 + 0.3 * near) * (1 - Math.abs(d) / (gy * 0.5)));
  for (const s of [-1, 1]) {
    const bx = X + s * hw;
    gxRect(snap(bx) - 1, Y - 8, 3, 8, '#ffc040', a); // Boje als kleine Lichtsäule
    gxCircle(bx, Y - 8, 2, '#ffffff', a);
    gxGlow(bx, Y - 6, 6 + near * 6, '#ffd25a', 0.2 + 0.5 * near);
    // Klammer zieht sich zur Boje
    const kx = snap(X + s * span);
    gxRect(kx, Y - 5, 1, 11, '#ffffff', 0.3 + 0.6 * near);
    gxRect(kx - (s > 0 ? 3 : 0), Y - 5, 4, 1, '#ffffff', 0.3 + 0.6 * near);
    gxRect(kx - (s > 0 ? 3 : 0), Y + 5, 4, 1, '#ffffff', 0.3 + 0.6 * near);
  }
  if (near > BONUS_BLINK && ((tt * 10) | 0) % 2) gxRect(X - hw, Y - 1, hw * 2, 3, '#ffffff', 0.8);
}

/**
 * Kurslinie der Regattabahn: verbindet die Torlinien in der Reihenfolge ihrer Ankunft mit einer gepunkteten
 * Goldlinie (von der Mitte des einen Tors zur Mitte des nächsten); die Punkte laufen in Flugrichtung.
 */
function solwDrawCourse(gates) {
  const s = gates.filter(o => o.z < BONUS_Z).sort((a, b) => a.z / a.v - b.z / b.v);
  for (let i = 0; i + 1 < s.length; i++) {
    const A = s[i],
      B = s[i + 1],
      len = Math.hypot(B.x - A.x, B.y - A.y),
      n = Math.max(2, Math.floor(len / 18)),
      fade = 1 - i * 0.25; // fernere Abschnitte schwächer
    for (let j = 0; j < n; j++) {
      const u = (j + ((tt * 2) % 1)) / n;
      gxRect(snap(lx(A.x + (B.x - A.x) * u)), snap(lx(A.y + (B.y - A.y) * u)), 2, 1, '#ffe9a8', 0.75 * fade);
    }
  }
}

/**
 * Ein Lichttor im Flug: zwei Bojen (Lichtsäulen aus Sonnenkristall) mit einem flimmernden Lichtband dazwischen,
 * projiziert aus der Tiefe. Die Säulen ragen über der Ebene auf, damit man das Tor schon von weitem erkennt.
 */
function solwDrawGate(o, gw) {
  const near = 1 - o.z / BONUS_Z,
    L = bonusProj(o.x - gw, o.y, o.z),
    Rr = bonusProj(o.x + gw, o.y, o.z),
    h = lx(70 * L.s),
    a = 0.35 + 0.65 * near;
  for (const q of [L, Rr]) {
    const X = lx(q.x),
      Y = lx(q.y);
    gxRect(snap(X) - 1, Y - h, 2, h, '#ffc040', a);
    gxRect(snap(X), Y - h, 1, h, '#fff2b0', a);
    gxGlow(X, Y - h, 5 + near * 6, '#ffd25a', 0.3 + 0.4 * near);
    gxCircle(X, Y - h, 1.5 + near, '#ffffff', a);
  }
  // Lichtband: drei Fäden, die zwischen den Bojen wehen (Wellen laufen in Windrichtung)
  const X0 = lx(L.x),
    X1 = lx(Rr.x),
    Y = lx(L.y);
  for (let j = 0; j < 3; j++) {
    const yy = Y - h * (0.35 + j * 0.25),
      seg = 8;
    for (let i = 0; i < seg; i++) {
      const u0 = i / seg,
        u1 = (i + 1) / seg,
        w0 = Math.sin(u0 * 6 + tt * 5 + j) * 1.5 * L.s,
        w1 = Math.sin(u1 * 6 + tt * 5 + j) * 1.5 * L.s;
      gxLine(X0 + (X1 - X0) * u0, yy + w0, X0 + (X1 - X0) * u1, yy + w1, 1, j == 1 ? '#fff2b0' : '#ffd25a', a * (0.4 + 0.2 * j));
    }
  }
}

/** Eine Bö im Flug: goldener Wirbel aus drei Ringen mit Windfäden, die sich drehen. */
function solwDrawGust(o) {
  const near = 1 - o.z / BONUS_Z,
    P = bonusProj(o.x, o.y, o.z),
    r = lx(SOLW.gust * P.s),
    X = lx(P.x),
    Y = lx(P.y);
  for (let j = 0; j < 3; j++) {
    const rr = r * (0.5 + j * 0.25);
    gxRing(X, Y, rr, rr * 0.6, j ? '#ffd25a' : '#fff2b0', 0.3 + near * 0.5 - j * 0.1);
  }
  for (let j = 0; j < 5; j++) {
    const a = o.a + tt * 4 + (j / 5) * TAU;
    gxLine(X + Math.cos(a) * r * 0.4, Y + Math.sin(a) * r * 0.25, X + Math.cos(a + 0.8) * r, Y + Math.sin(a + 0.8) * r * 0.6, 1, '#fff2b0', 0.3 + near * 0.4);
  }
  gxGlow(X, Y, r * 1.3, '#ffc040', 0.15 + near * 0.25);
}

/**
 * Sonnensegel über dem Schiff bei (x, y): ein Bogen aus Lichtfäden vor dem Bug, der sich mit der Fahrt ft (0 bis 1)
 * bläht und vom Wind zur Seite gedrückt wird (wind −1 bis 1). Volle Segel glühen. Zeigt die Fahrt ohne Zahl.
 */
function solwDrawSail(x, y, ft, wind, col = '#ffd25a', a = 1) {
  const X = lx(x),
    Y = lx(y) - 9,
    half = 8 + ft * 3,
    bulge = 2 + ft * 6,
    lean = wind * (2 + ft * 3),
    seg = 8;
  let px = X - half,
    py = Y;
  for (let i = 1; i <= seg; i++) {
    const u = i / seg,
      b = Math.sin(u * Math.PI),
      nx = X - half + half * 2 * u + lean * b,
      ny = Y - bulge * b;
    gxLine(px, py, nx, ny, 1, i % 2 ? col : '#fff2b0', (0.35 + 0.6 * ft) * a);
    px = nx;
    py = ny;
  }
  // Leinen vom Segel zum Bug
  gxLine(X - half, Y, X, Y + 5, 1, col, 0.25 * a);
  gxLine(X + half, Y, X, Y + 5, 1, col, 0.25 * a);
  if (ft > 0.05) gxGlow(X + lean * 0.6, Y - bulge * 0.6, 6 + ft * 10, col, 0.15 + 0.45 * ft * a);
}

/**
 * Windschatten hinter dem vorderen Schiff p: ein schmaler Lichtkegel nach unten (die Zone), leuchtet auf, wenn der
 * Partner drin ist. Zu zweit, nur hinter den Schiffen.
 */
function solwDrawDraft(p, lit, col, a = 1) {
  const X = lx(p.x),
    Y0 = lx(p.y + SOLW.draftY[0]),
    Y1 = lx(p.y + SOLW.draftY[1]),
    w = lx(SOLW.draftDx),
    k = (lit ? 0.5 : 0.18) * a;
  gxLine(X - 4, Y0, X - w, Y1, 1, col, k);
  gxLine(X + 4, Y0, X + w, Y1, 1, col, k);
  // Strömungsstriche im Kegel laufen nach unten (der Wind, den das vordere Segel abhält)
  for (let j = 0; j < 4; j++) {
    const u = (tt * 1.2 + j / 4) % 1,
      y = Y0 + (Y1 - Y0) * u,
      hw = 4 + (w - 4) * u;
    gxRect(snap(X - hw * 0.5), snap(y), Math.max(1, hw), 1, col, k * (1 - u) * 1.2);
  }
  if (lit) gxGlow(X, (Y0 + Y1) / 2, w, col, 0.15 * a);
}

/** Vorführbild-Bahnen (logische Koordinaten), gemeinsam für demo und die Zusatzbilder in draw. */
const SOLW_DEMO = {
  gust: { x: W / 2 + 110, y: H - 210 },
  gate: { x: W / 2 + 150, y: H - 300 },
  flare: { x: W / 2 - 60, y: H - 230 }
};

BONUS_GAMES.solarwind = {
  name: 'Sonnenwind',
  fire: false,
  dur: SOLW.dur,
  // Medaillen: Messbot (tools/balance.mjs bonus solarwind, 12 Läufe) Ø 79 % solo (76–80 %), 73 % zu zweit
  // (69–75 %) = Silber, sehr gute Läufe Gold
  medal: [0.45, 0.63, 0.81],
  tilt: 0.55,
  /** Mode-7-Kamera: legt sich in den Seitenwind, der Boden zieht mit vollen Segeln schneller vorbei. */
  cam(bo) {
    const live = G.players.filter(alive),
      ft = live.length ? live.reduce((s, p) => s + (bo.ft ? bo.ft[p.i] : 0), 0) / live.length : 0;
    return { rot: -(bo.wind / SOLW.wind) * SOLW.roll, boost: ft * SOLW.boost };
  },
  /**
   * Vorführbild: allein holt der Geist eine Bö (das Segel bläht sich) und segelt durch das Lichttor, die
   * Protuberanz mit Zackenschatten bleibt links liegen. Zu zweit fliegt der zweite Geist im Windschatten dahinter
   * (das Tor und den Kegel zeichnet draw dazu).
   */
  demo(two) {
    const y0 = H - 110,
      g = SOLW_DEMO,
      bad = [{ x: g.flare.x, y: g.flare.y, r: 30, at: 0.5, k: 'shadow' }];
    if (!two)
      return {
        paths: [[[W / 2, y0], [g.gust.x, g.gust.y], [g.gate.x, g.gate.y]]],
        good: [{ x: g.gust.x, y: g.gust.y, r: SOLW.gust, at: 0.55, k: 'mark' }],
        bad
      };
    return {
      paths: [
        [[W / 2 - 20, y0], [g.gust.x, g.gust.y], [g.gate.x, g.gate.y - 30]],
        [[W / 2 - 20, y0 + 70], [g.gust.x, g.gust.y + 70], [g.gate.x, g.gate.y + 40]]
      ],
      good: [{ x: g.gust.x, y: g.gust.y, r: SOLW.gust, at: 0.55, k: 'mark', who: 0 }],
      bad
    };
  },
  start(bo) {
    bo.wind = 0;
    bo.windTo = SOLW.wind * pick([-1, 1]) * 0.6;
    bo.windT = SOLW.turn[0];
    bo.ft = [SOLW.ft0, SOLW.ft0]; // Fahrt je Pilot (Segel)
    bo.dr = [0, 0]; // 1 = Pilot fliegt gerade im Windschatten (für die Anzeige beim Gast)
    bo.course = { x: W / 2, y: H - 140 }; // letztes Tor der Bahn (nur Gastgeber)
    bo.gateN = 0;
    bo.gateT = 0.2;
    bo.flT = 1.6;
    bo.gl = 0; // Lichtblitz des zuletzt durchflogenen Tors
  },
  update(bo, dt) {
    const prog = bonusProgress(bo),
      two = G.n > 1;
    // Wind: gleitet zum Zielwert, wechselt alle paar Sekunden (gegen Ende stärker)
    if ((bo.windT -= dt) <= 0) {
      bo.windT = R(SOLW.turn[0], SOLW.turn[1]);
      bo.windTo = SOLW.wind * (0.6 + prog * 0.4) * (bo.windTo > 0 ? -1 : 1) * R(0.8, 1);
    }
    bo.wind += (bo.windTo - bo.wind) * Math.min(1, dt * 0.9);
    bo.gl = Math.max(0, bo.gl - dt);
    if (bonusSpawning(bo)) {
      for (const p of G.players) if (alive(p)) p.x = clamp(p.x + bo.wind * dt, 40, W - 40);
      // Segel: flauen ab; zu zweit füllt der Windschatten das hintere Segel
      for (const p of G.players) {
        const q = two ? G.players[1 - p.i] : null,
          draft = two && solwInDraft(q, p);
        bo.dr[p.i] = draft ? 1 : 0;
        bo.ft[p.i] = clamp(bo.ft[p.i] + (draft ? SOLW.draft : -SOLW.decay) * dt, 0, 1);
      }
      if ((bo.gateT -= dt) <= 0) {
        bo.gateT = solwLerp(SOLW.gateT, prog);
        solwNextGate(bo, prog);
      }
      if ((bo.flT -= dt) <= 0) {
        bo.flT = solwLerp(SOLW.flareT, prog);
        solwFlare(bo, prog);
      }
    }
    for (const o of bo.it) {
      o.z -= o.v * dt;
      if (o.z > 0) continue;
      o.dead = 1;
      if (o.k == 'gate') solwGatePass(bo, o);
      else if (o.k == 'gust') solwGustPass(bo, o);
      else {
        pfxNet('burst', o.x, o.y, 0.7, '#fff2b0');
        sfx('boom');
        for (const p of G.players) if (alive(p) && Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    const gw = solwGw(),
      two = G.n > 1,
      u = bonusDemoU(bo),
      windK = bo.wind / SOLW.wind;
    if (front) {
      // Windschlieren: helle Striche ziehen in Windrichtung über das Bild
      const k = clamp(Math.abs(windK), 0, 1),
        dir = Math.sign(bo.wind || 1);
      for (let j = 0; j < 22; j++) {
        const y = hash(j, 41) * LH,
          x = (((hash(j, 43) * LW + tt * dir * (60 + k * 140)) % LW) + LW) % LW,
          l = 4 + k * 12;
        gxRect(snap(x), snap(y), l, 0.5, '#fff2b0', 0.1 + k * 0.2);
      }
      // Segel über den Schiffen (zeigen die Fahrt), zu zweit in Pilotenfarbe
      if (!bo.end && u < 0)
        for (const p of G.players) if (alive(p)) solwDrawSail(p.x, p.y, bo.ft[p.i], windK, two ? bonusPilotCol(p.i) : '#ffd25a');
    } else {
      // Kurslinie der Regattabahn: verbindet die Tore in der Reihenfolge ihrer Ankunft
      solwDrawCourse(bo.it.filter(o => o.k == 'gate'));
      // Windschatten-Kegel hinter jedem Schiff, zu zweit
      if (two && !bo.end && u < 0)
        for (const p of G.players) if (alive(p) && !(p.stun > 0)) solwDrawDraft(p, bo.dr[1 - p.i], bonusPilotCol(p.i));
      // Lichtblitz des zuletzt durchflogenen Tors
      if (bo.gl > 0) gxRect(lx(bo.gx - gw), lx(bo.gyl) - 1, lx(gw * 2), 3, '#ffffff', bo.gl * 1.6);
      for (const o of bo.it) {
        if (o.z >= BONUS_Z) continue; // gestaffelte Bö: noch nicht erschienen
        const near = 1 - o.z / BONUS_Z;
        if (o.k == 'gate') {
          bonusThread(o.x, o.y, o.z);
          solwGateMark(o.x, o.y, gw, near);
        }
        else if (o.k == 'gust') {
          bonusThread(o.x, o.y, o.z, '#ffd25a');
          bonusMark(o.x, o.y, SOLW.gust, near, '#ffd25a');
        } else bonusShadow(o.x, o.y, o.size * 0.8, near);
      }
      // Vorführbild: Tor, Segel der Geister und (zu zweit) der Windschatten-Kegel
      if (u >= 0) {
        const d = BONUS_GAMES.solarwind.demo(two),
          g = SOLW_DEMO.gate,
          q = d.paths.map(pts => bonusPathAt(pts, u)),
          ft = u < 0.55 ? 0.15 : 0.15 + clamp((u - 0.55) * 6, 0, 0.85), // Segel bläht sich nach der Bö
          fade = Math.min(1, (bo.t - BONUS_DEMO.from) * 4, (BONUS_DEMO.to - bo.t) * 4);
        if (u < 0.97) solwGateMark(g.x, g.y, gw, clamp(u / 0.97, 0, 1));
        else gxRect(lx(g.x - gw), lx(g.y) - 1, lx(gw * 2), 3, '#ffffff', fade);
        if (two) solwDrawDraft(q[0], u > 0.15, bonusPilotCol(0), fade);
        q.forEach((p, i) => solwDrawSail(p.x, p.y, two && i ? clamp(u * 1.2, 0.15, 1) : ft, 0.5, two ? bonusPilotCol(i) : '#ffd25a', fade));
      }
    }
    // Objekte im Flug (hinten, bis sie fast auf der Ebene sind, dann vorne)
    for (const o of bo.it) {
      if (o.z >= BONUS_Z || front != o.z < 25) continue;
      if (o.k == 'gate') solwDrawGate(o, gw);
      else if (o.k == 'gust') solwDrawGust(o);
      else bonusImg(SP.en_scomet.img, o.x, o.y, o.z, o.size);
    }
  }
};
