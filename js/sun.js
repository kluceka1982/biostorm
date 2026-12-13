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
   - Mini-Boss Glutmotte: riesige Motte mit Sonnensegel-Flügeln, die Schüsse schlucken. Nur mit eingeklappten
     Flügeln liegt ihr Leib frei. Zu zweit klappt sie ein, wenn ein Pilot dicht unter ihr zwischen Motte und
     Licht fliegt (Koop-Zug "Schattenwurf" in js/coop.js), allein klappt sie regelmäßig von selbst ein.
   - Boss Heliarch, "Der Sonnentrinker": Kathedralen-Wesen, mit drei Saugrüsseln am Stern verankert. Die Rüssel
     glühen nur, solange er trinkt; ein zerschossener Rüssel lässt ihn würgen und das Sonnenherz liegt offen.
     Danach bündelt er das Licht zu einem kreisenden Brennstrahl. Spiegelflügel werfen Schüsse zurück. Zu zweit
     lockt einer den Strahl, der andere trifft die Glutspalte auf der abgewandten Seite; allein schwenkt der
     Strahl hin und her. In der Wut kommen Eruptionen dazu (Schatten hinter den Schildfelsen suchen).
     Keine Text-Hinweise: Glühen, Lichtpulse in den Rüsseln, Blinken und Klänge.
   - Bonus-Etappe Sonnenwind (BONUS_GAMES.solarwind)
   Koop-Manöver (Sonnenschirm, Schattenbrücke) stehen in js/coopfly.js, der Koop-Zug der Glutmotte in js/coop.js,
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
/**
 * Glutmotte: fold Zeit mit eingeklappten Flügeln beim regelmäßigen Einklappen (allein länger), every Abstand
 * dazwischen (s), swallow geschluckte Schüsse bis zum Glutstaub-Ausbruch, swoop Sturzflug-Tiefe.
 * Werte des Koop-Zugs stehen in COOP_MINI.moth (js/coop.js).
 */
const SUN_MOTH = { fold: 1.6, foldSolo: 2.6, every: 8, everySolo: 6, swallow: 16, swoopY: 380 };

/**
 * Heliarch: tubeX Ansatz der drei Saugrüssel (Versatz zur Mitte), tubeY Höhe der Rüsselknoten unter dem Leib,
 * drinkT/burnT Dauer von Trinken und Brennstrahl (s), chokeT offenes Sonnenherz nach einem zerschossenen Rüssel
 * (allein × soloChoke), tubeRespawn Nachwachsen eines Rüssels (× tw), coreR/coreY Sonnenherz, wingX/wingY/wingR
 * Spiegelflügel, ventX/ventY/ventR Glutspalten an den Flanken (ventK Schadensfaktor), beamW halbe Breite des
 * Brennstrahls, beamWarn Vorwarnung (s), turn Nachführen zu zweit (rad/s), sweep Schwenk allein (rad/s),
 * reflect Anteil der Schüsse, die ein Spiegelflügel zurückwirft, flareT Abstand der Eruptionen in der Wut (s).
 */
BOSS_CFG.helio = {
  restY: 130,
  sway: 120,
  hp: 300,
  soloHp: 0.7,
  tubeHp: 24,
  tubeRespawn: 10,
  tubeX: [-96, 0, 96],
  tubeY: 118,
  drinkT: 5,
  burnT: 6.5,
  chokeT: 5,
  soloChoke: 1.3,
  coreR: 24,
  coreY: 4,
  bodyR: 70,
  wingX: 120,
  wingY: -8,
  wingR: 52,
  ventX: 62,
  ventY: 36,
  ventR: 15,
  ventK: 0.6,
  beamW: 16,
  beamWarn: 1,
  beamDmg: 24,
  turn: 0.75,
  sweep: 0.62,
  reflect: 0.3,
  flareT: 10
};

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
  { t: 4, k: 'slalom', len: 700, step: 300, depth: 0.46 },
  { t: 44, k: 'isles', len: 0, n: 5 },
  { t: 58, k: 'gate' },
  { t: 102, k: 'pinch', len: 820, gap: 330, wig: 140, turns: 1.5, items: [{ at: 300, k: 'laser' }, { at: 600, k: 'gate' }] }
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
      case 'moth':
        updMoth(e, dt);
        return true;
    }
    return false;
  },

  /** Segelmotte und Glutmotte: Schüsse von unten schluckt das Sonnensegel. true = Schuss verbraucht. */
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
    if (e.k == 'moth' && e.ph != 'fold') {
      sunSwallow(e, bl);
      if (++e.sw >= SUN_MOTH.swallow) {
        e.sw = 0;
        sunMothDust(e, 9);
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
      case 'moth':
        drawMoth(e, x, y, fl);
        return true;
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

  /** Mini-Boss Glutmotte. */
  mini(th) {
    if (th != 'sun') return false;
    G.en.push(mkE('moth', { x: W / 2, y: -70, ty: 130, t: 0, ph: 'fly', pt: 0, sw: 0, fold: 0, foldT: SUN_MOTH.every, atk: 2, n: 0, callT: 10, mini: 1 }));
    return true;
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
    gxGradRect('v', 0, LH * 0.4, LW, LH * 0.6, [[0, 'rgba(255,200,80,0)'], [1, '#ffd25a']], 0.2 + warn * 0.45, true);
    for (const o of sunRocks()) drawSunShadow(o, 0.62);
    if (ev && ev.k == 'noose') drawNooseBelow(ev);
  },

  /** Über allem: Welle der Eruption, Schleifen, Brennstrahl-Vorwarnung der Glutmotte. */
  above() {
    if (!sunActive()) return;
    for (const e of G.en) if (e.k == 'moth' && !e.dead) drawMothAbove(e);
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

/* ---------- Mini-Boss Glutmotte ---------- */

/**
 * Glutmotte pro Bild: schwebt oben hin und her, die Sonnensegel-Flügel schlucken Schüsse. Angriffe: Glutstaub
 * (Fächer aus den Flügeln), Fühlerschüsse (Spitzen glühen vor), Sturzflug zum Licht. Regelmäßig klappt sie die
 * Flügel ein (allein länger und öfter): dann liegt der Leib frei. Alle 10 s ruft sie zwei Plasmaquallen.
 * Der Koop-Zug "Schattenwurf" (Flügel klappen im Schatten eines Piloten ein) steht in js/coop.js.
 */
function updMoth(e, dt) {
  const solo = !coopDuo();
  e.t += dt;
  e.pt += dt;
  if (e.ph == 'fold') {
    // Eingeklappt: hängt fast still, zittert, nach Ablauf breitet sie die Flügel mit einem Glutstoß wieder aus
    e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
    if ((e.fold -= dt) <= 0) {
      e.ph = 'fly';
      e.pt = 0;
      e.foldDuo = 0;
      e.foldT = solo ? SUN_MOTH.everySolo : SUN_MOTH.every;
      sfx(sfxHas('flutter') ? 'flutter' : 'open');
      sunMothDust(e, 7);
    }
    return;
  }
  if (e.ph == 'swoop') {
    // Sturzflug zum Licht und zurück (1,6 s); die Bahn ist eine halbe Sinuswelle
    const k = clamp(e.pt / 1.6, 0, 1);
    e.y = e.ty + Math.sin(k * Math.PI) * (SUN_MOTH.swoopY - e.ty);
    if (k >= 1) {
      e.ph = 'fly';
      e.pt = 0;
    }
    return;
  }
  // Flug: hin und her, leichtes Auf und Ab
  const sx = W / 2 + 220 * Math.sin(e.t * 0.45);
  e.x += (sx - e.x) * Math.min(1, dt * 1.5);
  e.y += (e.ty + 14 * Math.sin(e.t * 1.7) - e.y) * Math.min(1, dt * 1.2);
  // Regelmäßiges Einklappen (der alte Weg; zu zweit schadet er nur gedämpft, siehe COOP_OLD)
  if ((e.foldT -= dt) <= 0) {
    mothFold(e, solo ? SUN_MOTH.foldSolo : SUN_MOTH.fold, false, -1);
    return;
  }
  if ((e.callT -= dt) <= 0) {
    e.callT = 10;
    for (const s of [-1, 1]) G.en.push(mkE('pjelly', { x: W / 2 + s * 260, y: -20, t: R(0, 3), fireT: 2.5 }));
  }
  if (e.tip > 0) {
    // Fühler glühen vor: danach zwei gezielte Schüsse von den Spitzen
    if ((e.tip -= dt) <= 0) for (const s of [-1, 1]) aim({ x: e.x + s * 22, y: e.y - 40 }, 0);
    return;
  }
  if ((e.atk -= dt) > 0) return;
  e.atk = (2.2 / Math.min(1.6, bal().fire)) * 1.2 + 0.6;
  e.n++;
  if (e.n % 4 == 0) {
    e.ph = 'swoop';
    e.pt = 0;
    sfx(sfxHas('flutter') ? 'flutter' : 'charge');
  } else if (e.n % 2) sunMothDust(e, 7);
  else {
    e.tip = 0.55;
    sfx('charge');
  }
}

/** Flügel einklappen für t Sekunden. duo = durch den Koop-Zug (Schattenwurf), caster = Pilot im Schatten. */
function mothFold(e, t, duo, caster) {
  e.ph = 'fold';
  e.pt = 0;
  e.fold = t;
  e.foldMax = t;
  e.foldDuo = duo ? 1 : 0;
  e.caster = caster;
  e.sw = 0;
  sfx(sfxHas('flutter') ? 'flutter' : 'open');
  pfxNet('burst', e.x, e.y, 0.9, '#ffd25a');
}

/** Glutstaub: Fächer aus n langsamen Glutkugeln aus den Flügeln nach unten. */
function sunMothDust(e, n) {
  for (let j = 0; j < n; j++) eShot(e.x + (j - (n - 1) / 2) * 12, e.y + 16, Math.PI / 2 + (j - (n - 1) / 2) * 0.16, ebs() * 0.7);
}

/** Glutmotte zeichnen: Flügel offen (Segel glüht mit jedem geschluckten Schuss) oder eingeklappt mit glühendem Leib. */
function drawMoth(e, x, y, fl) {
  const fold = e.ph == 'fold';
  if (fold) {
    gxGlow(x, y, 24, '#fff2b0', 0.5 + 0.2 * Math.sin(tt * 10));
    const shake = e.fold > 0 ? Math.sin(tt * 40) * 0.6 : 0;
    spr(nestSpr('en_mothFold'), e.x + shake * 2, e.y, { sh: 8, fl });
    return;
  }
  const flap = Math.sin(e.t * 9) * 0.04;
  gxGlow(x, y, 40, '#ffb040', 0.2 + e.sw * 0.03);
  gxGroup({ x, y, px: x, py: y, scale: 1 + flap });
  spr(nestSpr('en_moth'), e.x, e.y, { sh: 8, fl });
  gxEndGroup();
  glareFx(e, x, y); // aufsteigende Funken über den Flügeln (js/glareart.js)
  // Fühlerspitzen: glimmen, vor dem Schuss hell
  for (const s of [-1, 1]) {
    const tx = x + s * 11,
      ty = y - 20;
    gxGlow(tx, ty, e.tip > 0 ? 9 : 5, e.tip > 0 ? '#ffffff' : '#ffc040', e.tip > 0 ? 0.9 : 0.5);
    gxRect(snap(tx) - 0.5, snap(ty) - 0.5, 1.5, 1.5, e.tip > 0 && ((tt * 16) | 0) % 2 ? '#ffffff' : '#ffe07a');
  }
}

/** Über allem: Sturzflug-Vorwarnung und Lichtsäule unter der Motte (dort wirft ein Schiff seinen Schatten). */
function drawMothAbove(e) {
  if (e.ph == 'swoop' && e.pt < 0.4 && ((tt * 12) | 0) % 2)
    for (let yy = lx(e.y) + 20; yy < LH; yy += 8) gxRect(lx(e.x) - 12, yy, 24, 1, '#ffd25a', 0.35);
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

/* ---------- Boss Heliarch ---------- */

/** Ist die Glutspalte i (0 links, 1 rechts) offen? Nur während der Strahl brennt und zur anderen Seite zeigt. */
function helioVentOpen(b, i) {
  const r = b.ray;
  if (b.ph != 'burn' || !r || r.t < BOSS_CFG.helio.beamWarn) return false;
  const c = Math.cos(r.a);
  return i ? c < -0.2 : c > 0.2;
}
/** Ursprung des Brennstrahls (Sonnenherz). */
const helioOrigin = b => ({ x: b.x, y: b.y + BOSS_CFG.helio.coreY + 14 });
/** Länge des Brennstrahls: bis zum Bildrand oder bis zum ersten Schildfelsen, der ihn aufhält. */
function helioBeamLen(b) {
  const o = helioOrigin(b),
    dx = Math.cos(b.ray.a),
    dy = Math.sin(b.ray.a);
  let len = 900;
  for (const r of sunRocks()) {
    const s = (r.x - o.x) * dx + (r.y - o.y) * dy,
      q = Math.abs((r.x - o.x) * dy - (r.y - o.y) * dx);
    if (s > 0 && q < r.r * 0.8) len = Math.min(len, s - r.r * 0.5);
  }
  return len;
}
/** Abstand von Punkt (x, y) zum Brennstrahl (oder Infinity, wenn er nicht brennt). */
function helioBeamDist(b, x, y) {
  if (!b.ray) return Infinity;
  const o = helioOrigin(b),
    dx = Math.cos(b.ray.a),
    dy = Math.sin(b.ray.a),
    s = (x - o.x) * dx + (y - o.y) * dy;
  if (s < 0 || s > helioBeamLen(b)) return Infinity;
  return Math.abs((x - o.x) * dy - (y - o.y) * dx);
}

BOSS_EXT.helio = {
  /** Anlegen: drei Saugrüssel als Bossteile, Phase Trinken. Keine Änderungen an G (auch für den Schatten-Überflug). */
  mk(b) {
    const C = BOSS_CFG.helio;
    b.hp = b.max = C.hp * b.hk;
    b.r = C.bodyR;
    b.ph = 'drink';
    b.pt = 0;
    b.ray = null;
    b.flr = null;
    b.flrT = C.flareT;
    b.choke = 0;
    b.wfl = [0, 0]; // Aufblitzen der Spiegelflügel
    b.vfl = [0, 0]; // Treffer an den Glutspalten
    b.parts = C.tubeX.map((tx, i) => ({ k: 'tube', i, tx, x: W / 2 + tx, y: 0, r: 16, hp: C.tubeHp * b.hk, max: C.tubeHp * b.hk, alive: 1, re: 0, shut: 0, flash: 0 }));
  },

  /** Pro Bild: Schweben, Phasen Trinken → Brennen (bzw. Würgen nach einem zerschossenen Rüssel), Rüssel wachsen nach. */
  upd(b, dt) {
    const C = BOSS_CFG.helio;
    if (!b.rocks) {
      // Zwei Schildfelsen schweben während des Kampfs im unteren Feld (Deckung vor Eruption und Brennstrahl)
      b.rocks = 1;
      sunShieldRock(W * 0.3, H * 0.74, 0, 'boss');
      sunShieldRock(W * 0.7, H * 0.7, 0.8, 'boss');
    }
    if (b.ph != 'choke') b.swT = (b.swT || 0) + dt;
    b.x = W / 2 + C.sway * Math.sin((b.swT || 0) * 0.3);
    b.pt += dt;
    b.wfl = b.wfl.map(v => Math.max(0, v - dt));
    b.vfl = b.vfl.map(v => Math.max(0, v - dt));
    for (const p of b.parts) {
      p.x = b.x + p.tx;
      p.y = b.y + C.tubeY + Math.sin(b.t * 1.6 + p.i * 2) * 4;
      // Nur beim Trinken greifbar: sonst fliegen Schüsse durch die dünnen Schläuche (r < 0 trifft nie)
      p.r = b.ph == 'drink' ? 16 : -10;
      if (!p.alive && (p.re -= dt) <= 0) {
        p.alive = 1;
        p.hp = p.max;
        sfx('regrow');
      }
    }
    if (b.ph == 'drink') {
      if (b.pt > C.drinkT * (b.rage ? 0.8 : 1)) helioBurn(b);
    } else if (b.ph == 'burn') {
      updHelioRay(b, dt);
      if (b.pt > C.burnT) {
        b.ph = 'drink';
        b.pt = 0;
        b.ray = null;
        sfx('regrow');
      }
    } else if (b.ph == 'choke') {
      b.choke -= dt;
      gauge(b, b.choke);
      if (b.choke <= 0) {
        sfx('shieldUp');
        helioBurn(b);
      }
    }
    checkRage(b);
    // Wut: Eruptionen vom Stern (Schatten der Schildfelsen suchen)
    if (b.rage && !b.flr && (b.flrT -= dt) <= 0) {
      b.flrT = C.flareT;
      b.flr = sunWaveNew(1.6);
    }
    if (b.flr && sunWaveUpd(b.flr, dt)) b.flr = null;

    b.atk -= dt;
    if (b.atk > 0 || b.ph == 'choke') return;
    b.atk = (b.ph == 'burn' ? 2.6 : 1.9 / Math.min(1.6, G.D)) * rageK(b);
    if (b.ph == 'drink') {
      if (Math.random() < 0.5) ring(b.x, b.y + 20, b.rage ? 14 : 11, ebs() * 0.75, b.t);
      // Die Rüsselspitzen spucken Sonnentropfen auf die Piloten
      else for (const p of b.parts) if (p.alive) aim(p, 0);
    } else {
      // Brennen: kleiner Fächer auf den Piloten, den der Strahl gerade nicht jagt
      const q = G.players.find((p, i) => i != b.lock && alive(p)) || target(b.x, b.y),
        a = Math.atan2(q.y - b.y, q.x - b.x);
      for (let j = -2; j <= 2; j++) eShot(b.x, b.y + 30, a + j * 0.14, ebs() * 0.9);
    }
  },

  /** Treffer: Sonnenherz (nur beim Würgen), Glutspalten (nur abgewandt vom Strahl), Spiegelflügel werfen zurück. */
  hit(b, bl) {
    const C = BOSS_CFG.helio,
      cx = b.x,
      cy = b.y + C.coreY,
      d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
    if (d2(cx, cy) < C.coreR ** 2) {
      if (b.ph == 'choke') return helioDamage(b, bl, 1);
      clink(bl);
      return 1;
    }
    if (b.ph == 'choke' && inShotLane(bl, cx, cy, C.coreR)) return 0; // Schusskanal zum offenen Herzen
    for (let i = 0; i < 2; i++) {
      const vx = b.x + (i ? C.ventX : -C.ventX),
        vy = b.y + C.ventY;
      if (d2(vx, vy) >= (C.ventR + 4) ** 2) continue;
      if (helioVentOpen(b, i)) {
        b.vfl[i] = 0.08;
        return helioDamage(b, bl, C.ventK);
      }
      clink(bl);
      return 1;
    }
    for (let i = 0; i < 2; i++) {
      const wx = b.x + (i ? C.wingX : -C.wingX),
        wy = b.y + C.wingY;
      if (d2(wx, wy) >= C.wingR ** 2) continue;
      // Spiegelflügel: ein Teil der Schüsse kommt als Glutkugel zurück, der Rest prallt ab
      b.wfl[i] = 0.12;
      if (Math.random() < C.reflect && G.eb.length < 40) {
        G.eb.push({ x: bl.x, y: bl.y + 6, vx: bl.vx * 0.4 + R(-50, 50), vy: Math.abs(bl.vy) * 0.5 + 60 });
        pfxNet('burst', bl.x, bl.y, 0.3, '#fff2b0');
        sfx('clink');
      } else clink(bl);
      return 1;
    }
    if (d2(b.x, b.y) < (b.r + 2) ** 2) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziele für Suchsporen und den Balance-Bot: offenes Herz und offene Glutspalten (die Rüssel sind Bossteile). */
  targets(b, t) {
    const C = BOSS_CFG.helio;
    if (b.ph == 'choke') t.push({ x: b.x, y: b.y + C.coreY });
    for (let i = 0; i < 2; i++) if (helioVentOpen(b, i)) t.push({ x: b.x + (i ? C.ventX : -C.ventX), y: b.y + C.ventY });
    // Rüssel nur beim Trinken (sonst fliegen Schüsse durch); bossTargets nimmt sonst alle lebenden Teile
    if (b.ph != 'drink') for (const p of b.parts) t.splice(t.indexOf(p), t.includes(p) ? 1 : 0);
  },

  /** Zerschossener Rüssel: er reißt ab, der Heliarch verschluckt sich und das Sonnenherz liegt offen. */
  partDown(b, p) {
    const C = BOSS_CFG.helio;
    p.re = C.tubeRespawn * b.tw;
    b.ph = 'choke';
    b.pt = 0;
    b.ray = null;
    b.choke = C.chokeT * (b.solo ? C.soloChoke : 1);
    addShake(4);
    sfx('open');
    pfxNet('burst', b.x, b.y + C.coreY, 1.4, '#fff2b0');
  },

  /** Körperkontakt: Leib und Flügel. */
  touch(b, p, hit) {
    const C = BOSS_CFG.helio;
    return hit(b.x, b.y, b.r - 10) || hit(b.x - C.wingX, b.y + C.wingY, C.wingR - 14) || hit(b.x + C.wingX, b.y + C.wingY, C.wingR - 14);
  },

  /** Zeichnen: Rüssel bis hinab zum Stern, Flügel, Leib, Sonnenherz, Glutspalten, Brennstrahl. Ändert keinen Zustand. */
  draw(b) {
    const C = BOSS_CFG.helio,
      fl = b.flash > 0 || rageBlink(b),
      x = lx(b.x),
      y = lx(b.y);
    for (const p of b.parts) drawHelioTube(b, p);
    // Flügel: links gespiegelt; Glanzlicht wandert über die Spiegelflächen, Aufblitzen bei Treffern
    for (let i = 0; i < 2; i++) {
      const S = SP.helWing,
        wx = lx(b.x + (i ? C.wingX : -C.wingX)),
        wy = lx(b.y + C.wingY);
      gxImg(S.img, wx - S.w / 2, wy - S.h / 2, { flip: i == 0 });
      if (fl) gxImg(S.wh, wx - S.w / 2, wy - S.h / 2, { flip: i == 0, a: 0.5 });
      const g = ((tt * 0.4 + i * 0.5) % 1) * S.h;
      gxRect(wx - S.w / 2 + 6, wy - S.h / 2 + g, S.w - 12, 1, '#fff6d8', 0.35);
      if (b.wfl[i] > 0) helioGlow(b, wx, wy, 30, '#fff2b0', b.wfl[i] * 6);
    }
    spr(SP.helBody, b.x, b.y, { sh: 12, fl });
    drawHelioFlames(b, x, y);
    // Sonnenherz: offen beim Würgen (pulsierend), sonst hinter der Rosette, die im Takt des Trinkens glimmt
    const cy = b.y + C.coreY;
    if (b.ph == 'choke' || b.dying) {
      helioGlow(b, x, lx(cy), 30, '#fff2b0', 0.6 + 0.25 * Math.sin(tt * 9));
      spr(SP.helCore, b.x, cy, { fl });
    } else {
      spr(SP.helCore, b.x, cy, {});
      spr(SP.helShut, b.x, cy, {});
      if (b.ph == 'drink') helioGlow(b, x, lx(cy), 14, '#ffc040', 0.3 + 0.2 * Math.sin(b.pt * 6));
    }
    // Glutspalten an den Flanken: offen glühen sie weiß und flackern, zu nur dunkelrot
    for (let i = 0; i < 2; i++) {
      const vx = b.x + (i ? C.ventX : -C.ventX),
        vy = b.y + C.ventY,
        open = helioVentOpen(b, i);
      spr(SP.helVent, vx, vy, { fl: b.vfl[i] > 0 });
      helioGlow(b, lx(vx), lx(vy), open ? 14 : 6, open ? '#fff2b0' : '#8a2412', open ? 0.7 + 0.2 * Math.sin(tt * 14) : 0.4);
    }
    if (b.ray && !b.dying) drawHelioRay(b);
  }
};

/* ---------- Optik des Heliarchen (ab v0.5.9, nur Zeichnen, ändert keinen Zustand) ---------- */

/** Spitzen der fünf Fialen auf dem Leib (Spielpixel ab Mitte), dort brennen Flammen. */
const HELIO_SPIRES = [
  [0, -47, 1.3],
  [-15, -40, 1],
  [15, -40, 1],
  [-28, -32, 0.8],
  [28, -32, 0.8]
];
/** Schlacke-Zapfen unter dem Leib (Spielpixel ab Mitte), von dort tropft Glut. */
const HELIO_DRIPS = [-28, -17, -7, 7, 17, 28];

/**
 * Flammen auf den Fialen, Glut in den Augenfenstern und Schmelztropfen unter dem Leib. Beim Trinken lodern die
 * Flammen höher, beim Würgen flackern sie, wütend werden sie weiß. Alles aus der Uhr, nichts gespeichert;
 * beim Abgang (Sonnenfinsternis) erlöschen die Flammen mit dem Licht.
 */
function drawHelioFlames(b, x, y) {
  const fade = b.dying ? clamp(1 - bossShowDieA(b) / 0.5, 0, 1) : 1,
    drink = b.ph == 'drink',
    choke = b.ph == 'choke';
  if (fade <= 0) return;
  // Maßwerk im Rosenfenster: acht Lichtspeichen drehen sich langsam um das Sonnenherz, beim Trinken heller
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * TAU + tt * 0.25,
      c = Math.cos(a),
      sn = Math.sin(a);
    gxLine(x + c * 15, y + 2 + sn * 13, x + c * 31, y + 2 + sn * 25, 1, '#ffb040', (drink ? 0.75 : 0.45) * fade);
    gxCircle(x + c * 31, y + 2 + sn * 25, 1.2, '#fff2b0', 0.8 * fade);
  }
  HELIO_SPIRES.forEach(([dx, dy, k], i) => {
    const fx = x + dx,
      fy = y + dy,
      hgt = (drink ? 9 : 6) * k * (choke ? 0.6 + 0.4 * Math.abs(Math.sin(tt * 17 + i)) : 1);
    // Flamme aus übereinanderliegenden Zungen, die einzeln flackern und seitlich wehen
    for (let j = 0; j < 5; j++) {
      const q = j / 5,
        fl = 0.6 + 0.4 * Math.sin(tt * (11 + j * 3) + i * 2.1 + j),
        wx = fx + Math.sin(tt * 5 + i + j * 0.8) * q * 2,
        wy = fy - q * hgt * fl,
        r = (2.2 - q * 1.6) * k,
        col = b.rage ? (q < 0.4 ? '#ffffff' : '#fff2b0') : q < 0.2 ? '#ffffff' : q < 0.5 ? '#fff2b0' : q < 0.8 ? '#ffb040' : '#ff6a1a';
      gxCircle(wx, wy, r, col, fade * (1 - q * 0.5));
    }
    helioGlow(b, fx, fy - 3, 10 * k, '#ffb040', (drink ? 0.55 : 0.35) * fade);
  });
  // Augenfenster: Glut pulsiert, beim Trinken heller, wütend fast weiß
  for (const s of [-1, 1]) helioGlow(b, x + s * 8.4, y - 18, 7, b.rage ? '#ffffff' : '#ffd25a', (0.35 + (drink ? 0.3 : 0) + 0.15 * Math.sin(tt * 4)) * fade);
  // Schmelztropfen: lösen sich von den Zapfen, fallen und verglühen
  HELIO_DRIPS.forEach((dx, i) => {
    const cyc = (tt * 0.7 + i * 0.29) % 1,
      dy = 51 + (cyc < 0.5 ? cyc * 2 : 1 + (cyc - 0.5) * 2 * 18), // erst wächst der Tropfen, dann fällt er
      r = cyc < 0.5 ? 0.6 + cyc * 1.2 : 1.2 * (1 - (cyc - 0.5) * 2);
    gxCircle(x + dx, y + dy, Math.max(0.4, r), cyc < 0.5 ? '#fff2b0' : '#ffb040', fade * (cyc < 0.5 ? 1 : 1 - (cyc - 0.5) * 1.6));
  });
}

/**
 * Licht am Heliarchen: wie gxGlow, aber bei der Sonnenfinsternis (Abgang) erlöschend. Lichter liegen über der Welt
 * und würden sonst die schwarze Scheibe überstrahlen (js/bossshow.js, bossShowEclipse).
 */
function helioGlow(b, x, y, r, col, a) {
  gxGlow(x, y, r, col, b.dying ? a * clamp(1 - bossShowDieA(b) / 0.5, 0, 1) : a);
}

/** Schaden am Heliarchen (Faktor k), mit Treffer-Funken; true = Schuss verbraucht. */
function helioDamage(b, bl, k) {
  b.hp -= bl.d * k;
  b.flash = 0.05;
  sfx('hit');
  pfxNet('bhit', bl.x, bl.y);
  if (b.hp <= 0) bossDie(b, bl.o);
  return 1;
}

/** Wechsel zum Brennstrahl: Zielpilot wechselt, der Strahl startet auf ihn zu (allein aus der Mitte) mit Vorwarnung. */
function helioBurn(b) {
  b.ph = 'burn';
  b.pt = 0;
  nextLock(b);
  const o = helioOrigin(b),
    t = lockTarget(b);
  b.ray = { a: b.solo ? Math.PI / 2 : Math.atan2(t.y - o.y, t.x - o.x), t: 0, s0: R(0, TAU) };
  sfx('charge');
}

/** Brennstrahl pro Bild: zu zweit folgt er dem Zielpiloten, allein schwenkt er hin und her; brennt alles im Strahl. */
function updHelioRay(b, dt) {
  const C = BOSS_CFG.helio,
    r = b.ray,
    before = r.t;
  r.t += dt;
  if (before < C.beamWarn && r.t >= C.beamWarn) sfx(sfxHas('beam') ? 'beam' : 'laser');
  if (b.solo) r.a = Math.PI / 2 + 1.0 * Math.sin(r.s0 + r.t * C.sweep * (b.rage ? 1.3 : 1));
  else {
    const o = helioOrigin(b),
      t = lockTarget(b),
      want = Math.atan2(t.y - o.y, t.x - o.x),
      d = Math.atan2(Math.sin(want - r.a), Math.cos(want - r.a)),
      sp = C.turn * (b.rage ? 1.3 : 1) * (r.t < C.beamWarn ? 2 : 1);
    r.a += clamp(d, -sp * dt, sp * dt);
  }
  r.a = clamp(r.a, 0.25, Math.PI - 0.25); // nie nach oben
  if (r.t < C.beamWarn) return;
  for (const p of G.players) if (alive(p) && helioBeamDist(b, p.x, p.y) < C.beamW) hurt(p, C.beamDmg);
}

/** Saugrüssel: Schlauch vom Leib hinab zum Stern, beim Trinken laufen Lichtpulse hinauf; abgerissen nur ein Stumpf. */
function drawHelioTube(b, p) {
  const C = BOSS_CFG.helio,
    x0 = lx(b.x + p.tx * 0.55),
    y0 = lx(b.y + 36),
    xb = lx(p.x),
    yb = lx(p.y),
    drink = b.ph == 'drink' && p.alive,
    n = 10;
  // Oberes Stück bis zum Knoten
  gxLine(x0, y0, xb, yb, 5, '#3a140a');
  gxLine(x0, y0, xb, yb, 2, drink ? '#ffb040' : '#6a2410', 0.9);
  if (!p.alive) {
    // Abgerissen: glühende Tropfen am Stumpf
    helioGlow(b, xb, yb, 8, '#ff7a18', 0.5);
    if (((tt * 4) | 0) % 2) gxRect(snap(xb), yb + 3 + ((tt * 30) % 10), 1, 2, '#ffc040');
    return;
  }
  // Unteres Stück: schlängelt sich bis unter den Bildrand zum Stern
  let px = xb,
    py = yb;
  for (let j = 1; j <= n; j++) {
    const k = j / n,
      nx = lx(p.x + p.tx * 0.5 * k + Math.sin(b.t * 1.3 + p.i * 2 + k * 5) * 16 * k),
      ny = yb + (LH + 10 - yb) * k;
    gxLine(px, py, nx, ny, 5 - k * 1.5, '#3a140a');
    gxLine(px, py, nx, ny, 2, drink ? '#ffc040' : '#5a200e', drink ? 0.9 : 0.7);
    px = nx;
    py = ny;
  }
  // Trinken: Lichtpulse steigen vom Stern zum Knoten
  if (drink)
    for (let j = 0; j < 3; j++) {
      const k = 1 - ((b.pt * 0.9 + j / 3) % 1),
        yy = yb + (LH - yb) * k,
        xx = lx(p.x + p.tx * 0.5 * k + Math.sin(b.t * 1.3 + p.i * 2 + k * 5) * 16 * k);
      gxCircle(xx, yy, 2, '#fff2b0', 0.9);
      helioGlow(b, xx, yy, 8, '#ffc040', 0.6);
    }
  spr(SP.helBulb, p.x, p.y, { fl: p.flash > 0 });
  helioGlow(b, xb, yb, drink ? 14 : 6, drink ? '#ffd25a' : '#8a2412', drink ? 0.6 + 0.2 * Math.sin(tt * 8 + p.i) : 0.3);
}

/** Brennstrahl: gestrichelte Zielspur in der Vorwarnung, dann ein weißglühender Strahl mit Hitzeflimmern. */
function drawHelioRay(b) {
  const C = BOSS_CFG.helio,
    r = b.ray,
    o = helioOrigin(b),
    len = helioBeamLen(b),
    ex = o.x + Math.cos(r.a) * len,
    ey = o.y + Math.sin(r.a) * len,
    X0 = lx(o.x),
    Y0 = lx(o.y),
    X1 = lx(ex),
    Y1 = lx(ey);
  if (r.t < C.beamWarn) {
    if (((tt * 12) | 0) % 2)
      for (let k = 0; k < 1; k += 0.05) {
        const xx = X0 + (X1 - X0) * k,
          yy = Y0 + (Y1 - Y0) * k;
        gxRect(snap(xx), snap(yy), 1.5, 1.5, '#fff2b0', 0.6);
      }
    gxGlow(X0, Y0, 12 + (r.t / C.beamWarn) * 10, '#fff2b0', 0.8);
    return;
  }
  const w = lx(C.beamW);
  gxLine(X0, Y0, X1, Y1, w * 2, '#ff9a3a', 0.55, true);
  gxLine(X0, Y0, X1, Y1, w, '#ffd25a', 0.9, true);
  gxLine(X0, Y0, X1, Y1, w * 0.4, '#ffffff', 1);
  gxGlowLine(X0, Y0, X1, Y1, w * 2, '#ffc040', 0.6);
  gxHeat((X0 + X1) / 2, (Y0 + Y1) / 2, 40, 1.5);
  gxGlow(X1, Y1, 16, '#fff2b0', 0.8); // Aufschlag am Fels oder Bildrand
}

/* ---------- Hilfen für den Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Gefahr an Punkt (x, y) in der Sonnenkorona, die keine Kugel ist: Welle ohne Schatten, Schleifen kurz vor dem
 * Zuschnappen, Brennstrahl, Sturzflug der Glutmotte, aufblühende Fleckminen.
 */
function sunDanger(x, y) {
  if (!G || !sunActive()) return 0;
  let d = 0;
  const w = sunCurWave();
  if (w && w.f > y - 30 && !sunShadeAt(x, y) && !flyParasolShade(x, y)) d += w.t > w.warn * 0.3 ? 4e5 : 1e5;
  const ev = G.ev;
  if (ev && ev.k == 'noose')
    for (const l of ev.lp || []) if (Math.hypot(x - l.x, y - l.y) < l.r + 20) d += l.t > SUN_NOOSE.life * 0.5 ? 3e5 : 4e4;
  const b = G.boss;
  if (b && b.k == 'helio' && b.ray && helioBeamDist(b, x, y) < BOSS_CFG.helio.beamW + 40) d += 4e5;
  for (const e of G.en) {
    if (e.dead) continue;
    if (e.k == 'moth' && (e.ph == 'swoop' || e.n % 4 == 3) && Math.abs(x - e.x) < 70 && y < SUN_MOTH.swoopY + 60) d += 2e5;
    if (e.k == 'spot' && e.bl > SUN_SPOT.bloom * 0.7 && Math.hypot(x - e.x, y - e.y) < 140) d += 5e4;
  }
  return d;
}

/**
 * Ziel des Bots in der Sonnenkorona (oder null): vor einer Welle in den nächsten Schatten (über einen Schildfelsen),
 * sonst zu zweit den Sonnenschirm tragen (js/coopfly.js). Im Bosskampf zu zweit: einer lockt den Strahl, der
 * andere steht unter der Glutspalte auf der abgewandten Seite.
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
  const b = G.boss;
  if (b && b.k == 'helio' && b.ph == 'burn' && coopDuo()) {
    const C = BOSS_CFG.helio;
    if (p.i == b.lock) return [b.lock ? W - 140 : 140, H - 110]; // Köder: zieht den Strahl zur eigenen Seite
    const bait = G.players[b.lock];
    return [b.x + (bait.x < b.x ? C.ventX : -C.ventX), H - 110];
  }
  return flyParasolGoal(p);
}

/* ---------- Bonus-Etappe Sonnenwind ---------- */

/**
 * Flug durch den Sonnenwind ohne Waffen: Der Wind treibt die Schiffe zur Seite und dreht alle paar Sekunden (helle
 * Schlieren zeigen die Richtung schon vorher). Aus der Tiefe kommen goldene Böen; wer beim Durchgang darin ist,
 * bekommt Credits, zu zweit in derselben Bö gibt es einen Zuschlag. Flares schießen aus der Tiefe herauf (glühender
 * Fleck am Landepunkt); wer getroffen wird, trudelt.
 */
const SOLW = {
  gust: 62, // Fangradius einer Bö (logische Pixel)
  fly: 2.9, // Flugzeit einer Bö aus der Tiefe (s, sinkt gegen Ende um 0,6)
  val: 8, // Credits je Bö und Pilot
  wind: 85, // stärkster Seitenwind (px/s)
  turn: [4, 6.5] // Abstand der Windwechsel (s)
};

BONUS_GAMES.solarwind = {
  name: 'Sonnenwind',
  hint1: 'Fang die goldenen Böen · Weiche den Flares aus',
  hint2: 'Fangt die goldenen Böen · Zusammen in einer Bö zählt mehr',
  fire: false,
  medal: [0.25, 0.5, 0.72], // Schwellen wie Glutlauf und Strömungsritt
  tilt: 0.55,
  start(bo) {
    bo.gustT = 1;
    bo.wind = 0;
    bo.windTo = SOLW.wind * pick([-1, 1]) * 0.6;
    bo.windT = SOLW.turn[0];
  },
  update(bo, dt) {
    const prog = bonusProgress(bo);
    // Wind: gleitet zum Zielwert, wechselt alle paar Sekunden (gegen Ende stärker)
    if ((bo.windT -= dt) <= 0) {
      bo.windT = R(SOLW.turn[0], SOLW.turn[1]);
      bo.windTo = SOLW.wind * (0.5 + prog * 0.5) * (bo.windTo > 0 ? -1 : 1) * R(0.7, 1);
    }
    bo.wind += (bo.windTo - bo.wind) * Math.min(1, dt * 0.9);
    for (const p of G.players) if (alive(p) && bonusSpawning(bo)) p.x = clamp(p.x + bo.wind * dt, 40, W - 40);
    // Böen: alle 1,5 s (gegen Ende 1,1 s)
    bo.gustT -= dt;
    if (bonusSpawning(bo) && bo.gustT <= 0) {
      bo.gustT = 1.5 - prog * 0.4;
      bo.it.push({ k: 'gust', x: R(130, W - 130), y: R(220, H - 70), z: BONUS_Z, v: BONUS_Z / (SOLW.fly - prog * 0.6) });
      bo.max += SOLW.val * G.n + (G.n > 1 ? 6 : 0);
    }
    // Flares aus der Tiefe, jedes zweite auf einen Piloten
    bo.spawn -= dt;
    if (bonusSpawning(bo) && bo.spawn <= 0) {
      bo.spawn = 1.25 - prog * 0.45;
      const live = G.players.filter(alive),
        aim = live.length && Math.random() < 0.5 ? pick(live) : null;
      bo.it.push({
        k: 'flare',
        x: aim ? aim.x + R(-30, 30) : R(60, W - 60),
        y: aim ? clamp(aim.y + R(-30, 30), 140, H - 40) : R(160, H - 40),
        z: BONUS_Z,
        v: BONUS_Z / (1.6 - prog * 0.3),
        size: R(30, 44)
      });
    }
    for (const o of bo.it) {
      o.z -= o.v * dt;
      if (o.z > 0) continue;
      o.dead = 1;
      if (o.k == 'gust') {
        const inside = G.players.filter(p => alive(p) && !(p.stun > 0) && Math.hypot(p.x - o.x, p.y - o.y) < SOLW.gust);
        for (const p of inside) bonusGain(SOLW.val, p.x, p.y - 20, '#ffd25a');
        if (inside.length == 2) bonusGain(6, o.x, o.y - 40, '#fff2b0');
        if (inside.length) sfx('coin');
      } else {
        explode(o.x, o.y, 14, '#fff2b0');
        sfx('boom');
        for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    // Windschlieren: helle Striche ziehen in Windrichtung über das Bild (zeigen auch den nächsten Wechsel)
    if (front) {
      const k = clamp(Math.abs(bo.wind) / SOLW.wind, 0, 1),
        dir = Math.sign(bo.wind || 1);
      for (let j = 0; j < 22; j++) {
        const y = hash(j, 41) * LH,
          x = (((hash(j, 43) * LW + tt * dir * (60 + k * 140)) % LW) + LW) % LW,
          l = 4 + k * 12;
        gxRect(snap(x), snap(y), l, 0.5, '#fff2b0', 0.12 + k * 0.25);
      }
    }
    for (const o of bo.it) {
      const near = 1 - o.z / BONUS_Z,
        P = bonusProj(o.x, o.y, o.z);
      if (o.k == 'gust') {
        // Bö: goldener Wirbel aus drei Ringen, die Zielmarke zeigt, wo sie ankommt
        if (!front) bonusGateMark(o.x, o.y, SOLW.gust, 1, '#ffd25a', near);
        if (front != o.z < 25) continue;
        const r = lx(SOLW.gust * P.s);
        for (let j = 0; j < 3; j++) {
          const rr = r * (0.6 + j * 0.2),
            a = 0.3 + near * 0.5 - j * 0.1;
          gxRing(lx(P.x), lx(P.y), rr, rr, j ? '#ffd25a' : '#fff2b0', a);
        }
        gxGlow(lx(P.x), lx(P.y), r * 1.3, '#ffc040', 0.15 + near * 0.25);
      } else {
        if (!front) {
          gxGlow(lx(o.x), lx(o.y), (o.size / 2) * (0.4 + near * 0.6), '#ffc040', 0.15 + near * 0.5);
          if (o.z < 30 && ((tt * 12) | 0) % 2) gxRing(lx(o.x), lx(o.y), lx(o.size * 0.4), lx(o.size * 0.28), '#fff2b0', 0.7);
        }
        if (front == o.z < 25) bonusImg(SP.en_scomet.img, o.x, o.y, o.z, o.size);
      }
    }
  }
};
