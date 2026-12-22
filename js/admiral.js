/* Biostorm · Totenadmiral, Endboss des Schiffsfriedhofs (LV 5), ab v0.6.22 "Kreuzlicht" (Phils Wahl 2026-12-15)
   Vorher kannte er ein Muster: Ein Pilot trägt den Suchscheinwerfer (zu zweit Wechsel alle 15 s), zwei wandernde
   Schwachstellen nehmen nur im Licht Schaden, drei Geschütze und Breitseiten. Jetzt kämpft er in drei Phasen
   nach seiner Energie:
   1. Breitseite (über ADMIRAL.st2): Geschütze, Breitseite, Zielsalve und Bergungsdrohnen wie früher, etwas lockerer.
   2. Totenflotte (bis ADMIRAL.st3): Geisterschiffe gleiten quer durchs Feld und feuern nach unten. Ihre Bahn
      zeigt vorher eine Kette grüner Positionslichter. Dazu Treibminen.
   3. Untergang: Der Rumpf sinkt tiefer, das Licht bricht immer wieder kurz zusammen, Trümmer regnen (Schatten
      mit rotem Ring am Einschlag), Enterkapseln stürzen mit Warnlinie.
   An jeder Schwelle wird die Energie festgehalten: Das Nebelhorn dröhnt, das Herz schließt sich, die Geschütze
   bauen sich neu auf, kurz keine Angriffe.

   Koop-Zug "Kreuzlicht": Jeder Pilot trägt einen Suchscheinwerfer (der Kegel folgt dem Schiff träge). Im Rumpf
   wandert das Totenherz (grünes Glimmen) zwischen sechs Plätzen. Ein Kegel darauf macht es sichtbar, nimmt aber
   kaum Schaden (alter Weg, ADMIRAL.old). Liegen ZWEI Kegel gleichzeitig darauf, füllt sich ein weißer Ring; ist er
   voll, sprengt das Licht die Panzerklappen: Das Herz steht ADMIRAL.cross.open s offen und nimmt vollen Schaden.
   Allein (Solo-Ersatz, genauso Pflicht): Eine Leuchtboje treibt durchs Feld und blinkt rot. Ein paar Treffer
   zünden sie, dann richtet sie ihr Licht von selbst auf das Herz. Das eigene Licht dazu ergibt das Kreuzlicht.

   Zustand liegt im Boss b (geht mit dem Snapshot an den Gast): st Phase, surge Nebelhorn, yy/sw Höhe und Pendel,
   lamps Scheinwerfer je Pilot, hs/hx/hy/hT Platz des Herzens, lit Anzahl der Kegel darauf, fill Kreuzlicht-Ring,
   open Restzeit offen, buoy Leuchtboje (nur allein), fleet Geisterschiffe, deb Trümmer, blk Lichtausfall.
   Werte des Körpers in BOSS_CFG.admiral, Ablauf in ADMIRAL. Anbindung über BOSS_EXT.admiral (js/boss.js),
   Dunkelheit über SEC_EXT.above in js/grave.js (fragt admiralDark/admiralCones/admiralLights), Bot über SEC_EXT
   (botGoal/botDanger, tools/balance.mjs). Globale Namen mit admiral/ADMIRAL (adm- und ADM_-Namen gehören den Sprites in
   js/sectorart.js und js/hulkart.js). */

/* ---------- Werte ---------- */

/**
 * Körper (Logikpixel 960 × 640): restY Ruhehöhe (Phase 3 sinkt tiefer, ADMIRAL.restY), sway Pendelweite,
 * hp Energie (× Stufe, allein × soloHp), Geschütze (gunHp, gunRespawn s, gunT Abstand der Salven),
 * Scheinwerfer (beamHalf halber Öffnungswinkel, beamLen Länge, beamLag wie schnell der Kegel dem Schiff folgt),
 * heartR Trefferradius des Totenherzens, bodyRx/bodyRy Rumpf als Ellipse.
 * Lage der Geschütze und der Plätze des Herzens als Versatz zur Mitte (logische Pixel, passend zu SP.admBody).
 */
BOSS_CFG.admiral = {
  restY: 150,
  sway: 110,
  hp: 700,
  soloHp: 0.29, // allein dauert jedes Kreuzlicht länger (erst die Boje zünden); v0.6.37: allein × 0,8, Phil: Solo etwas zu schwer (vorher 0,36)
  gunHp: 34,
  gunRespawn: 16,
  gunT: 2.6,
  beamHalf: 0.2,
  beamLen: 620,
  beamLag: 1.6,
  heartR: 15,
  bodyRx: 116,
  bodyRy: 78,
  guns: [
    [-61, -43],
    [54, -48],
    [-64, 5]
  ],
  slots: [
    [0, 48],
    [-90, -18],
    [30, -14],
    [-28, -66],
    [26, -72],
    [-20, 22]
  ]
};

/**
 * Ablauf. Listen mit vier Einträgen gelten je Phase (Index 1–3, Index 0 ungenutzt).
 * st2/st3: Energieanteil, ab dem Phase 2 bzw. 3 beginnt; surge: so lange dröhnt das Nebelhorn (s).
 * restY Höhe, swayF Pendeltempo, cycle Pause zwischen zwei Angriffen (s), dark Deckkraft der Dunkelheit.
 * heart: move s bis das Herz umzieht, glim Abstand des Glimmens (von–bis s).
 * cross: Kreuzlicht (fill s mit zwei Kegeln bis die Klappen platzen, decay Abfall je s ohne, open s offen zu zweit,
 *   openSolo allein).
 * old: alter Weg (ein Kegel auf dem Herz): Schadensanteil allein dmgK, zu zweit dmgDuo.
 * buoy: Leuchtboje allein (y Höhe, amp Pendelweite, sp Tempo, hits Treffer bis sie zündet, lit s Licht, r Radius,
 *   half halber Öffnungswinkel ihres Kegels).
 * fleet: Geisterschiff (warn s Lichterkette, v Tempo px/s, fire s zwischen zwei Schüssen, y0/y1 Bahnhöhe, r Rammradius, dmg).
 * deb: Trümmerregen (warn s Schatten, r Radius, dmg Schaden, n Stücke je Regen, shots Splitter je Einschlag).
 * blk: Lichtausfall in Phase 3 (every s Abstand, dur s Dauer, alpha Deckkraft, light Lichtradius der Schiffe).
 */
const ADMIRAL = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.8,
  restY: [0, 150, 150, 190],
  swayF: [0, 0.25, 0.3, 0.36],
  cycle: [0, 2.7, 2.5, 2.3],
  dark: [0, 0.78, 0.82, 0.86],
  heart: { move: 8, glim: [2.5, 4] },
  cross: { fill: 0.6, decay: 1.2, open: 5, openSolo: 6 },
  old: { dmgK: 0.1, dmgDuo: 0.08 },
  buoy: { y: 390, amp: 330, sp: 0.32, hits: 4, lit: 5, r: 14, half: 0.11 },
  fleet: { warn: 1.3, v: 240, fire: 0.34, y0: 290, y1: 400, r: 34, dmg: 22 },
  deb: { warn: 1.1, r: 40, dmg: 24, n: 3, shots: 5 },
  blk: { every: 9, dur: 1.3, alpha: 0.93, light: 44 }
};

/* ---------- Kleine Helfer ---------- */

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function admiralGate(b) {
  if (b.st == 1) return b.max * ADMIRAL.st2;
  if (b.st == 2) return b.max * ADMIRAL.st3;
  return 0;
}

/** Zwei lebende Piloten? Dann gilt das Kreuzlicht zu zweit, sonst der Solo-Ersatz mit der Leuchtboje (js/coop.js). */
const admiralDuo = () => coopDuo();

/** Liegt das Herz im Kegel cone { x, y, a, half, len }? */
const admiralConeHits = (b, c) => inCone(b.hx, b.hy, c.x, c.y, c.a, c.half, c.len);

/** Alle Lichtkegel, die gerade leuchten: Scheinwerfer der Piloten und die gezündete Leuchtboje. */
function admiralBeams(b) {
  const C = BOSS_CFG.admiral,
    list = [];
  for (const L of b.lamps) if (L) list.push({ x: L.x, y: L.y, a: L.a, half: C.beamHalf, len: C.beamLen, i: L.i });
  const u = b.buoy;
  if (u && u.lit > 0) list.push({ x: u.x, y: u.y, a: Math.atan2(b.hy - u.y, b.hx - u.x), half: ADMIRAL.buoy.half, len: C.beamLen, i: -1 });
  return list;
}

/** Zieht das Herz auf einen neuen Platz um (nie derselbe wie vorher). */
function admiralMoveHeart(b) {
  const C = BOSS_CFG.admiral,
    free = C.slots.map((s, i) => i).filter(i => i != b.hs);
  b.hs = free[(Math.random() * free.length) | 0];
  b.hT = ADMIRAL.heart.move;
  b.fill = 0;
  admiralHeartPos(b);
}

/** Lage des Herzens aus seinem Platz und der Rumpfmitte. */
function admiralHeartPos(b) {
  const s = BOSS_CFG.admiral.slots[b.hs];
  b.hx = b.x + s[0];
  b.hy = b.y + s[1];
}

/* ---------- Erzeugen ---------- */

/** Anlegen: Energie, Phase 1, drei Geschütze als zerstörbare Teile, Scheinwerfer je Pilot, Herz auf einem Platz. */
function admiralMk(b) {
  const C = BOSS_CFG.admiral;
  b.hp = b.max = C.hp * b.hk;
  b.r = C.bodyRy;
  b.st = 1;
  b.surge = 0;
  b.sw = 0; // Pendelphase
  b.yy = null; // eigene Höhe (updBoss schiebt b.y sonst immer zu BOSS_CFG.admiral.restY)
  b.lamps = G.players.map(() => null); // Scheinwerfer je Pilot { i, ax, x, y, a }
  b.hs = 0;
  b.hT = ADMIRAL.heart.move;
  b.gl = 2; // Zeit bis zum nächsten Glimmen
  b.lit = 0;
  b.fill = 0;
  b.open = 0;
  b.hf = 0; // Aufblitzen des Herzens bei einem Treffer
  b.buoy = null;
  b.fleet = [];
  b.deb = [];
  b.blk = 0; // Restzeit des Lichtausfalls (Phase 3)
  b.blkT = ADMIRAL.blk.every;
  b.seq = 0;
  admiralHeartPos(b);
  b.parts = C.guns.map((g, i) => ({ k: 'gun', x: W / 2, y: 0, r: 15, hp: C.gunHp * b.hk, max: C.gunHp * b.hk, alive: 1, re: 0, i, ft: 1 + i * 0.9, flash: 0 }));
}

/* ---------- Ablauf je Bild ---------- */

/** Totenadmiral pro Bild: Bewegung, Geschütze, Scheinwerfer, Herz, Boje, Gefahren, Schwelle und Angriffe. */
function admiralUpd(b, dt) {
  const C = BOSS_CFG.admiral;
  if (b.yy == null) b.yy = b.y;
  b.yy += (ADMIRAL.restY[b.st] - b.yy) * Math.min(1, dt * 1.2);
  b.y = b.yy;
  b.sw += dt * ADMIRAL.swayF[b.st];
  b.x = W / 2 + C.sway * Math.sin(b.sw);
  b.rage = b.st == 3 ? 1 : 0; // Wut-Optik und schnellere Geschütze gehören zur letzten Phase
  b.hf = Math.max(0, b.hf - dt);
  admiralGuns(b, dt);
  admiralLamps(b, dt);
  admiralHeart(b, dt);
  admiralBuoy(b, dt);
  admiralFleetUpd(b, dt);
  admiralDebUpd(b, dt);
  if (b.st == 3) admiralBlackout(b, dt);

  // Nebelhorn an der Schwelle: Herz zu, keine neuen Angriffe
  if (b.surge > 0) {
    b.surge -= dt;
    if (b.surge <= 0) b.atk = 1.2;
    return;
  }
  admiralAttack(b, dt);
}

/** Geschütze reiten auf dem Rumpf und feuern Doppelschüsse, zerstörte bauen sich wieder auf. */
function admiralGuns(b, dt) {
  const C = BOSS_CFG.admiral;
  for (const p of b.parts) {
    p.x = b.x + C.guns[p.i][0];
    p.y = b.y + C.guns[p.i][1];
    if (!p.alive && (p.re -= dt) <= 0) {
      p.alive = 1;
      p.hp = p.max;
      sfx('wake');
    }
    if (p.alive && b.surge <= 0 && (p.ft -= dt) <= 0) {
      p.ft = (C.gunT / Math.min(1.6, G.D)) * rageK(b) + R(0, 0.6);
      const q = target(p.x, p.y),
        a = Math.atan2(q.y - p.y, q.x - p.x);
      for (const s of [-0.1, 0.1]) eShot(p.x, p.y + 8, a + s, ebs() * 0.95);
    }
  }
}

/** Scheinwerfer: jeder lebende Pilot trägt einen, der Kegel zielt träge auf die Höhe des Rumpfs über dem Schiff. */
function admiralLamps(b, dt) {
  const C = BOSS_CFG.admiral;
  if (b.lamps.length != G.players.length) b.lamps = G.players.map(() => null);
  G.players.forEach((p, i) => {
    if (!alive(p)) {
      b.lamps[i] = null;
      return;
    }
    const L = b.lamps[i] || { i, ax: p.x };
    L.ax += (p.x - L.ax) * Math.min(1, dt * C.beamLag);
    L.x = p.x;
    L.y = p.y - 8;
    L.a = Math.atan2(b.y - L.y, L.ax - p.x);
    b.lamps[i] = L;
  });
}

/**
 * Totenherz: wandert, glimmt ab und zu von selbst (Hinweis, wo es sich lohnt zu leuchten). Zwei Kegel füllen den
 * Kreuzlicht-Ring, voll platzen die Panzerklappen. Offen läuft der Zeitbalken, danach zieht es um.
 */
function admiralHeart(b, dt) {
  const K = ADMIRAL.cross;
  admiralHeartPos(b);
  if ((b.gl -= dt) <= 0) b.gl = R(ADMIRAL.heart.glim[0], ADMIRAL.heart.glim[1]);
  b.lit = b.surge > 0 ? 0 : admiralBeams(b).filter(c => admiralConeHits(b, c)).length;
  if (b.open > 0) {
    b.open -= dt;
    gauge(b, b.open);
    if (b.open <= 0) {
      sfx('shieldUp'); // Klappen schlagen zu
      admiralMoveHeart(b);
    }
    return;
  }
  if (b.surge > 0) {
    b.fill = 0;
    return;
  }
  if (b.lit >= 2) {
    const before = b.fill;
    b.fill = Math.min(1, b.fill + dt / K.fill);
    if (before == 0) sfx('glow');
    if (b.fill >= 1) admiralCross(b);
  } else b.fill = Math.max(0, b.fill - dt * K.decay);
  if ((b.hT -= dt) <= 0 && b.fill <= 0) {
    admiralMoveHeart(b);
    sfx('creak');
  }
}

/** Kreuzlicht gelungen: Die Panzerklappen platzen, das Herz steht offen (allein etwas länger). */
function admiralCross(b) {
  const K = ADMIRAL.cross;
  b.open = admiralDuo() ? K.open : K.openSolo;
  b.fill = 0;
  addShake(4);
  sfx('shieldDown');
  sfx('flare');
  pfxNet('burst', b.hx, b.hy, 1.6, '#ffffff');
  if (b.buoy) b.buoy.lit = Math.min(b.buoy.lit, 0.6); // die Boje hat ihre Arbeit getan und erlischt bald
}

/** Leuchtboje (nur allein): treibt quer durchs Feld; gezündet leuchtet sie lit s auf das Herz. */
function admiralBuoy(b, dt) {
  const U = ADMIRAL.buoy;
  // BAL_NOCOOP (tools/balance.mjs): Messung nur auf dem alten Weg, ohne Boje
  if (admiralDuo() || window.BAL_NOCOOP) {
    b.buoy = null;
    return;
  }
  if (!b.buoy) b.buoy = { x: W / 2, y: U.y, ph: Math.PI / 2, n: 0, lit: 0, fl: 0 };
  const u = b.buoy;
  u.ph += dt * U.sp;
  u.x = W / 2 + U.amp * Math.sin(u.ph);
  u.y = U.y + 10 * Math.sin(u.ph * 3.1);
  u.fl = Math.max(0, u.fl - dt);
  if (u.lit > 0 && (u.lit -= dt) <= 0) {
    u.lit = 0;
    u.n = 0;
    sfx('powerdown');
  }
}

/** Phase 3: Das Licht bricht immer wieder kurz zusammen (nur Optik; gezeichnet in admiralDark). */
function admiralBlackout(b, dt) {
  if (b.blk > 0) b.blk -= dt;
  if ((b.blkT -= dt) <= 0) {
    b.blkT = ADMIRAL.blk.every;
    b.blk = ADMIRAL.blk.dur;
    sfx('powerdown');
  }
}

/* ---------- Angriffe ---------- */

/** Wählt reihum den nächsten Angriff der Phase. Bei offenem Herzen nur Zielsalven (in Phase 3 auch Trümmer). */
function admiralAttack(b, dt) {
  b.atk -= dt;
  if (b.atk > 0) return;
  b.atk = ADMIRAL.cycle[b.st] / Math.min(1.6, G.D);
  const seqs = [
    null,
    ['broad', 'aim', 'drones', 'broad', 'aim'],
    ['fleet', 'broad', 'mines', 'aim', 'fleet', 'broad'],
    ['debris', 'broad', 'fleet', 'boarders', 'debris', 'aim', 'fleet']
  ];
  let m = seqs[b.st][b.seq++ % seqs[b.st].length];
  if (b.open > 0 && !(b.st == 3 && m == 'debris')) m = 'aim';
  if (m == 'broad') {
    // Breitseite: Reihe aus Schüssen entlang des Rumpfs, leicht gefächert nach unten
    const n = b.st == 3 ? 11 : 9;
    for (let j = 0; j < n; j++) {
      const x = b.x - 100 + (200 * j) / (n - 1);
      eShot(x, b.y + 20, Math.PI / 2 + (j - (n - 1) / 2) * 0.05, ebs() * 0.8);
    }
    addShake(3);
  }
  if (m == 'aim') {
    const q = target(b.x, b.y);
    for (let j = 0; j < 3; j++) eShot(b.x, b.y + 50, Math.atan2(q.y - b.y - 50, q.x - b.x) + (j - 1) * 0.12, ebs());
  }
  if (m == 'drones' && G.en.filter(e => e.k == 'salv').length < 2) secExt('spawn', 'salv', new Set(['m']), 0, 0);
  if (m == 'mines') for (let j = 0; j < 3; j++) G.en.push(mkE('dmine', { x: R(120, W - 120), y: b.y + 40, t: R(0, 5), arm: 0 }));
  if (m == 'boarders' && G.en.filter(e => e.k == 'boarder').length < 2)
    secExt('spawn', 'boarder', new Set(['m']), Math.random() < 0.5 ? 1 : 0, 0);
  if (m == 'fleet') {
    // Geisterschiff: Bahn quer durchs Feld, Richtung abwechselnd
    const F = ADMIRAL.fleet,
      d = b.seq % 2 ? 1 : -1;
    b.fleet.push({ y: R(F.y0, F.y1), d, x: d > 0 ? -60 : W + 60, t: 0, ft: 0 });
    sfx('searchlight');
  }
  if (m == 'debris') {
    // Trümmerregen: ein Stück auf den gejagten Piloten, die anderen daneben
    nextLock(b);
    const t = lockTarget(b),
      D = ADMIRAL.deb;
    for (let j = 0; j < D.n; j++) {
      const x = j == 0 ? t.x : clamp(t.x + R(-260, 260), 40, W - 40),
        y = j == 0 ? t.y : clamp(t.y + R(-120, 40), H * 0.45, H - 40);
      b.deb.push({ x, y, t: -j * 0.25, k: j % 4 });
    }
    sfx('crumble');
  }
}

/** Geisterschiffe: erst Lichterkette, dann gleiten sie durch und feuern nach unten; rammen, wer im Weg steht. */
function admiralFleetUpd(b, dt) {
  const F = ADMIRAL.fleet;
  for (const s of b.fleet) {
    s.t += dt;
    if (s.t < F.warn) continue;
    s.x += s.d * F.v * dt;
    if ((s.ft -= dt) <= 0 && s.x > 20 && s.x < W - 20) {
      s.ft = F.fire;
      for (const k of [-0.12, 0.12]) eShot(s.x, s.y + 14, Math.PI / 2 + k, ebs() * 0.75);
    }
    for (const p of G.players) if (alive(p) && Math.hypot(p.x - s.x, p.y - s.y) < F.r) hurt(p, F.dmg);
  }
  b.fleet = b.fleet.filter(s => s.t < F.warn || (s.x > -80 && s.x < W + 80));
}

/** Trümmer: Schatten mit Ring warn s, dann Einschlag mit Schaden im Umkreis und ein paar Splittern. */
function admiralDebUpd(b, dt) {
  const D = ADMIRAL.deb;
  for (const d of b.deb) {
    const before = d.t;
    d.t += dt;
    if (before < D.warn && d.t >= D.warn) {
      for (const p of G.players) if (alive(p) && Math.hypot(p.x - d.x, p.y - d.y) < D.r) hurt(p, D.dmg);
      pfxNet('burst', d.x, d.y, 1, '#ffb46a');
      sfx('boom');
      if (G.eb.length < 60) ring(d.x, d.y, D.shots, 95, R(0, 1));
    }
  }
  b.deb = b.deb.filter(d => d.t < D.warn + 0.3);
}

/* ---------- Treffer ---------- */

/**
 * Treffer: zuerst die Leuchtboje (allein), dann das Herz (offen voller Schaden, in einem Kegel nur ein Bruchteil,
 * dunkel prallt alles ab), sonst Panzerung. Ein Schuss auf ein beleuchtetes oder offenes Herz fliegt durch den
 * Rumpf davor hindurch (Schusskanal).
 */
function admiralHit(b, bl) {
  const C = BOSS_CFG.admiral,
    u = b.buoy,
    d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
  if (u && d2(u.x, u.y) < (ADMIRAL.buoy.r + 3) ** 2) {
    if (u.lit > 0) return 0; // brennt schon: Schüsse fliegen vorbei
    u.n++;
    u.fl = 0.08;
    sfx('tick');
    pfxNet('bhit', bl.x, bl.y);
    if (u.n >= ADMIRAL.buoy.hits) {
      u.lit = ADMIRAL.buoy.lit;
      sfx('flare');
      pfxNet('burst', u.x, u.y, 0.8, '#ffcf6a');
    }
    return 1;
  }
  const vis = b.open > 0 || b.lit > 0;
  if (b.surge <= 0 && d2(b.hx, b.hy) < (C.heartR + 3) ** 2) {
    if (!vis) {
      clink(bl);
      return 1;
    }
    const k = b.open > 0 ? 1 : diffChip(admiralDuo() ? ADMIRAL.old.dmgDuo : ADMIRAL.old.dmgK); // alter Weg × Stufe (js/diff.js)
    admiralDamage(b, bl.d * k, bl.o);
    b.flash = 0.05;
    b.hf = b.open > 0 ? 0.1 : 0.05;
    sfx('hit', 0, 0, bl.x);
    pfxNet('bhit', bl.x, bl.y);
    return 1;
  }
  if (b.surge <= 0 && vis && inShotLane(bl, b.hx, b.hy, C.heartR)) return 0;
  if (((bl.x - b.x) / C.bodyRx) ** 2 + ((bl.y - b.y) / C.bodyRy) ** 2 < 1) {
    clink(bl);
    return 1;
  }
  return 0;
}

/** Schaden mit Phasenschwelle: Die Energie bleibt an der Schwelle stehen, das Nebelhorn dröhnt, neue Phase. */
function admiralDamage(b, d, by) {
  const gate = admiralGate(b);
  b.hp -= d;
  if (gate && b.hp <= gate) {
    b.hp = gate;
    b.st++;
    bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
    b.surge = ADMIRAL.surge;
    b.open = 0;
    b.fill = 0;
    b.seq = 0;
    for (const p of b.parts) {
      p.alive = 1;
      p.hp = p.max;
    }
    admiralMoveHeart(b);
    addShake(6);
    sfx('toll');
    sfx('bossRage');
    pfxNet('burst', b.x, b.y, 2, b.st == 3 ? '#ff5a6a' : '#7affc0');
    return;
  }
  if (b.hp <= 0) bossDie(b, by);
}

/* ---------- Dunkelheit (aus SEC_EXT.above in js/grave.js, ändert keinen Zustand) ---------- */

/** Deckkraft der Dunkelheit: steigt beim Auftritt an, in Phase 3 beim Lichtausfall fast schwarz. */
function admiralDark(b) {
  const base = ADMIRAL.dark[b.st || 1] * Math.min(1, b.t / 3);
  if (b.blk > 0) {
    // Flackern beim Ausfall: zweimal kurz zurück, dann ganz dunkel, zum Ende wieder heller
    const k = b.blk > ADMIRAL.blk.dur - 0.3 ? (((tt * 14) | 0) % 2 ? 1 : 0) : 1;
    return Math.max(base, ADMIRAL.blk.alpha * k);
  }
  return base;
}

/** Lichtradius der Schiffe: beim Lichtausfall kleiner. */
const admiralShipLight = b => (b.blk > 0 ? ADMIRAL.blk.light : SHIP_LIGHT);

/** Kegel für den Schleier (Scheinwerfer der Piloten und Leuchtboje); beim Lichtausfall bleiben sie, nur schwächer. */
function admiralCones(b, cones) {
  for (const c of admiralBeams(b)) cones.push({ x: c.x, y: c.y, a: c.a, half: c.half, len: b.blk > 0 ? c.len * 0.55 : c.len });
}

/* ---------- Zeichnen (ändert keinen Zustand) ---------- */

/** Körper: Kabel, Rumpf, Wrackleben, Brücke, Geschütze; dazu das Herz (nur sichtbar, wenn Licht darauf liegt). */
function admiralDraw(b) {
  const fl = b.flash > 0 || rageBlink(b);
  drawAdmiralCables(b, lx(b.x), lx(b.y)); // Kabel hängen unter dem Rumpf hervor (js/grave.js)
  spr(SP.admBody, b.x, b.y, { sh: 12, fl });
  drawAdmiralWreck(b, lx(b.x), lx(b.y));
  spr(SP.admBridge, b.x, b.y - 48, { sh: 6 });
  for (const p of b.parts) {
    if (!p.alive) {
      gxCircle(lx(p.x), lx(p.y), 5, '#1a1612', 0.9);
      if (((tt * 6 + p.i) | 0) % 3 == 0) gxRect(snap(lx(p.x) + R(-3, 3)), snap(lx(p.y) + R(-3, 3)), 1, 1, '#ffcf6a');
      continue;
    }
    spr(SP.admTurret, p.x, p.y, { sh: 4, fl: p.flash > 0 });
  }
  if (BSHOW.pass) return; // Schatten und Leuchtüberzug zeichnen nur den Körper
  // Herz: Panzerklappen (dunkle Platten) oder offen, beleuchtet sichtbar
  const x = lx(b.hx),
    y = lx(b.hy),
    S = SP.admWeak;
  if (b.open > 0 || b.dying) {
    gxImg(S.img, x - S.w / 2, y - S.h / 2);
  } else if (b.lit > 0) {
    gxImg(S.img, x - S.w / 2, y - S.h / 2, { a: 0.75 });
    // halb geschlossene Klappen oben und unten
    gxRect(x - 7, y - 7, 14, 4, '#20262a', 0.9);
    gxRect(x - 7, y + 3, 14, 4, '#20262a', 0.9);
  }
}

/** Über dem Schleier: Kegel, Geschützaugen, Brückenfenster, Herz, Boje, Geisterschiffe, Trümmer, Nebelhorn. */
function admiralLights(b) {
  const C = BOSS_CFG.admiral;
  for (const c of admiralBeams(b)) {
    const on = admiralConeHits(b, c) && b.surge <= 0,
      col = c.i < 0 ? '#ffcf6a' : on ? '#e8fff4' : '#fff2c8';
    drawConeGlow(c.x, c.y, c.a, c.half, c.len * 0.7, col, on ? 0.09 : 0.05);
  }
  for (const p of b.parts)
    if (p.alive) {
      gxCircle(lx(p.x), lx(p.y) + 3, 1.5, '#ff3b48', p.ft < 0.4 && ((tt * 16) | 0) % 2 ? 1 : 0.6);
      if (p.ft < 0.4) gxGlow(lx(p.x), lx(p.y) + 4, 10, '#ff3b48', 0.6);
    }
  // Brückenfenster schimmern geisterhaft grün durch die Dunkelheit
  gxRect(lx(b.x) - 8, lx(b.y - 48) + 5, 16, 1, '#7fffd0', 0.35 + 0.15 * Math.sin(tt * 2));
  admiralDrawHeart(b);
  if (b.buoy) admiralDrawBuoy(b, b.buoy);
  for (const s of b.fleet) admiralDrawShip(s);
  for (const d of b.deb) admiralDrawDeb(d);
  // Nebelhorn an der Schwelle: Schallringe um den Rumpf
  if (b.surge > 0) {
    const r = 50 + (1 - b.surge / ADMIRAL.surge) * 60;
    gxRing(lx(b.x), lx(b.y), r, r * 0.75, b.st == 3 ? '#ff5a6a' : '#7affc0', b.surge / ADMIRAL.surge);
  }
}

/**
 * Herz: dunkel kurz grünes Glimmen (Hinweis), in einem Kegel grüner Ring, in zwei Kegeln füllt sich ein weißer
 * Ring (Punkte im Kreis, auch bei "Klassisch" gut zu sehen), offen weiß-grünes Pulsieren. Treffer blitzen auf.
 */
function admiralDrawHeart(b) {
  const x = lx(b.hx),
    y = lx(b.hy);
  if (b.open > 0) {
    const r = 10 + ((tt * 24) % 10);
    gxRing(x, y, r, r, '#ffffff', 0.85);
    gxRing(x, y, 9, 9, '#7fffd0', 1);
    gxGlow(x, y, 26, '#c8fff0', 0.6);
    for (let k = 0; k < 4; k++) {
      // aufgesprengte Klappen als Strahlen
      const a = k * (Math.PI / 2) + Math.PI / 4;
      gxLine(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a) * 15, y + Math.sin(a) * 15, 1, '#ffffff', 0.8);
    }
  } else if (b.lit > 0 && !(b.surge > 0)) {
    gxRing(x, y, 11, 11, '#7fffd0', 0.9);
    gxGlow(x, y, 16, '#7fffd0', 0.5 + 0.2 * Math.sin(tt * 9));
    if (b.lit >= 2 || b.fill > 0) {
      // Kreuzlicht-Ring: weiße Punkte füllen sich im Uhrzeigersinn
      const n = 16;
      for (let k = 0; k < n; k++) {
        const a = -Math.PI / 2 + (k / n) * TAU,
          on = k / n < b.fill;
        gxRect(x + Math.cos(a) * 15 - 0.5, y + Math.sin(a) * 15 - 0.5, 1.5, 1.5, on ? '#ffffff' : '#3a5a50', on ? 1 : 0.7);
      }
      gxGlow(x, y, 20 + b.fill * 10, '#ffffff', 0.3 + b.fill * 0.4);
    }
  } else if (b.gl < 0.35 && !(b.surge > 0)) {
    gxCircle(x, y, 2, '#7fffd0', 0.7);
    gxGlow(x, y, 9, '#7fffd0', 0.5);
  }
  if (b.hf > 0) gxRing(x, y, 8, 8, '#ffffff', 1);
}

/** Leuchtboje: dunkel blinkt sie rot, getroffen zuckt sie, gezündet strahlt sie golden. */
function admiralDrawBuoy(b, u) {
  const x = lx(u.x),
    y = lx(u.y),
    U = ADMIRAL.buoy;
  gxCircle(x, y, 5, '#2a2e32');
  gxRing(x, y, 5, 5, '#6a6458', 1);
  gxRect(x - 0.5, y - 9, 1, 4, '#6a6458'); // Antenne
  if (u.lit > 0) {
    gxCircle(x, y - 9, 2, '#fff2c8');
    gxGlow(x, y, 18, '#ffcf6a', 0.7);
    gxRing(x, y, 8, 8, '#ffcf6a', 0.6 + 0.3 * Math.sin(tt * 12));
    return;
  }
  const blink = ((tt * 3) | 0) % 2;
  if (blink) {
    gxCircle(x, y - 9, 1.5, '#ff5a4a');
    gxGlow(x, y - 9, 10, '#ff5a4a', 0.6);
  }
  // Ladung: Punkte um die Boje zeigen, wie viele Treffer noch fehlen
  for (let k = 0; k < U.hits; k++) {
    const a = -Math.PI / 2 + (k / U.hits) * TAU;
    gxRect(x + Math.cos(a) * 9 - 0.5, y + Math.sin(a) * 9 - 0.5, 1.5, 1.5, k < u.n ? '#ffcf6a' : '#5a3a30');
  }
  if (u.fl > 0) gxRing(x, y, 7, 7, '#ffffff', 1);
}

/** Geisterschiff: vorher Kette grüner Positionslichter auf der Bahn, dann ein bleiches Wrack mit Geisterschein. */
function admiralDrawShip(s) {
  const F = ADMIRAL.fleet,
    y = lx(s.y);
  if (s.t < F.warn) {
    const k = s.t / F.warn,
      run = ((tt * 8) | 0) % 2;
    for (let x = 6; x < LW; x += 12) {
      if ((x / 12 + run) % 2 < 1) continue;
      gxRect(x - 1, y - 1, 2, 2, '#7affc0', 0.35 + k * 0.6);
    }
    gxGlowLine(0, y, LW, y, 8, '#7affc0', 0.15 + k * 0.25);
    // Pfeil am Einflugrand zeigt die Richtung
    const ex = s.d > 0 ? 6 : LW - 6;
    gxLine(ex, y, ex + s.d * 8, y, 2, '#ffffff', 0.9);
    return;
  }
  const S = SP.en_towW;
  gxGlow(lx(s.x), y, 34, '#7affc0', 0.35);
  gxImg(S.img, lx(s.x) - S.w / 2, y - S.h / 2, { a: 0.8, tint: '#9affd8', flip: s.d < 0 });
  gxCircle(lx(s.x) + s.d * 18, y, 1.5, '#7affc0', ((tt * 6) | 0) % 2 ? 1 : 0.4);
}

/** Trümmer: wachsender Schatten mit rotem Ring, darüber fällt das Stück; Einschlag als heller Ring. */
function admiralDrawDeb(d) {
  const D = ADMIRAL.deb,
    x = lx(d.x),
    y = lx(d.y),
    r = lx(D.r);
  if (d.t < 0) return;
  if (d.t < D.warn) {
    const k = d.t / D.warn;
    gxCircle(x, y, r * (0.4 + 0.6 * k), '#000000', 0.35);
    gxRing(x, y, r, r * 0.8, '#ff5a4a', 0.4 + k * 0.5);
    const S = SP.debrisW[d.k];
    if (S) gxImg(S.img, x - 10, y - 10 - (1 - k) * 120, { w: 20, h: 20 });
    return;
  }
  const k = (d.t - D.warn) / 0.3;
  gxRing(x, y, r * (1 + k * 0.4), r * 0.8 * (1 + k * 0.4), '#ffcf6a', 1 - k);
}

/* ---------- Anbindung ---------- */

BOSS_EXT.admiral = {
  mk: admiralMk,
  upd: admiralUpd,
  hit: admiralHit,
  draw: admiralDraw,
  /** Ziele für Suchsporen und Bot: Herz, wenn sichtbar; allein die dunkle Leuchtboje. */
  targets(b, t) {
    if (b.surge <= 0 && (b.open > 0 || b.lit > 0)) t.push({ x: b.hx, y: b.hy });
    if (b.buoy && !(b.buoy.lit > 0)) t.push({ x: b.buoy.x, y: b.buoy.y });
  },
  /** Zerstörtes Geschütz baut sich nach einer Weile wieder auf (allein später). */
  partDown(b, p) {
    if (p.k == 'gun') p.re = BOSS_CFG.admiral.gunRespawn * b.tw;
  },
  /** Berührung: Rumpf als Ellipse. */
  touch(b, p) {
    const C = BOSS_CFG.admiral;
    return ((p.x - b.x) / (C.bodyRx - 8)) ** 2 + ((p.y - b.y) / (C.bodyRy - 8)) ** 2 < 1;
  }
};

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Ziel des Bots, oder null. Nebelhorn: zur Seite. Zu zweit beide dicht unter das Herz (zwei Kegel). Allein erst
 * die dunkle Boje zünden, dann unter das Herz. BAL_NOCOOP=1: nur alter Weg (allein ohne Boje, zu zweit leuchtet
 * nur einer, der andere bleibt seitlich).
 */
function admiralBotGoal(p) {
  const b = G.boss;
  if (!b || b.k != 'admiral' || b.dying || b.intro > 0) return null;
  const low = H - 90,
    duo = admiralDuo();
  if (b.surge > 0) return [b.x + (p.i ? 160 : -160), low];
  if (window.BAL_NOCOOP) {
    if (duo && p.i == 1) return [b.hx + (b.hx < W / 2 ? 180 : -180), low];
    return [b.hx, low];
  }
  if (b.open > 0) return [b.hx + (duo ? (p.i ? 18 : -18) : 0), low];
  const u = b.buoy;
  if (!duo && u && !(u.lit > 0)) return [u.x, low];
  return [b.hx + (duo ? (p.i ? 22 : -22) : 0), low];
}

/** Gefahren für den Bot: Einschlagstellen der Trümmer und die Bahn der Geisterschiffe. */
function admiralBotDanger(x, y) {
  const b = G.boss;
  if (!b || b.k != 'admiral' || b.dying) return 0;
  let d = 0;
  const D = ADMIRAL.deb;
  for (const o of b.deb) if (o.t > -0.3 && o.t < D.warn + 0.1 && Math.hypot(x - o.x, y - o.y) < D.r + 24) d += 4e5;
  for (const s of b.fleet) if (Math.abs(y - s.y) < ADMIRAL.fleet.r + 20 && (s.t < ADMIRAL.fleet.warn || (x - s.x) * s.d > -40)) d += 2e5;
  return d;
}

SEC_EXT.push({ botGoal: admiralBotGoal, botDanger: admiralBotDanger });
