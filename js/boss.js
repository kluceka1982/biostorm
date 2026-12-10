/* Biostorm · Endbosse mit Taktik-Phasen: Mutterkern, Leviathan, Bastion-7, Schwarmherz

   Grundidee: Kein Boss fällt durch reines Dauerfeuer. Jeder hat eine Schwachstelle, die erst durch
   eine Taktik frei wird (Nährstränge kappen, Kiemen zerstören, Pylone zerstören, Kühlschläuche kappen). Zu zweit lassen
   sich die Aufgaben aufteilen, solo gibt es weniger Trefferpunkte und längere Zeitfenster.

   Aufbau der Datei:
   1. Werte zum Feintuning (BOSS_CFG)
   2. Gemeinsame Helfer (Hinweise, Zielwahl, Bildschirmbeben, Wut-Phase, Schusskanal)
   3. Erzeugen und Steuern (mkBoss, updBoss)
   4. Je ein Abschnitt pro Boss
   5. Treffer der Spieler auf den Boss (bossHit, bossTouch)

   Alle Koordinaten in Logik-Einheiten (Spielfeld 960 × 640). Der gesamte Bosszustand liegt in G.boss
   und geht online mit jedem Snapshot an den Gast, deshalb nur einfache Zahlen und Objekte darin.

   Sound-Hooks: sfx('bossRoar') beim Auftritt, sfx('bossRage') beim Wechsel in die Wut-Phase.
   Die Klänge selbst liefert js/audio.js; fehlt einer, bleibt es still. */

/* ---------- 1. Werte zum Feintuning ---------- */
const BOSS_CFG = {
  // Belohnung beim Sieg: base + step je Schwierigkeitsstufe für jeden Piloten im Feld, dazu ein Zeitbonus von
  // fastPerSec Credits je Sekunde unter fastUnder (vorher 10 je Sekunde unter 150 s: das war über die Hälfte der Einnahmen)
  reward: { base: 200, step: 60, fastUnder: 120, fastPerSec: 4 },
  introTime: 2.6, // Sekunden Auftritt (passend zu M7_BOSS_T in mode7.js): Boss brüllt, schießt noch nicht
  rageAt: 0.5, // unter diesem Anteil Lebensenergie wird der Boss wütend (schneller, mehr Muster)
  rageSpeed: 0.7, // Faktor für die Angriffspausen in der Wut-Phase
  soloHp: 0.75, // Faktor für alle Trefferpunkte, wenn nur ein Pilot im Feld ist (je Boss überschreibbar)
  // Mutterkern solo mit 0,55: ein Pilot kappt alle vier Stränge an beiden Wänden allein und hat den Laserblick
  // immer auf sich (Bot-Test: solo dreimal so lang wie zu zweit, bei den anderen Bossen etwa 1,5-mal)
  mother: { restY: 150, sway: 120, hp: 180, veinHp: 22, soloHp: 0.55, openTime: 7, bodyR: 77, eyeR: 36, eyeDy: 8 },
  bastion: {
    restY: 160,
    sway: 170,
    hp: 340,
    pylonHp: 38,
    pylonRespawn: 12,
    downTime: 8,
    coreR: 40,
    ringIn: 100, // Innen- und Außenradius des Schildrings
    ringOut: 132,
    gap: 0.55, // halbe Lückenbreite im Schildring (Bogenmaß)
    gapDamage: 0.12, // Schaden durch die Lücke bei aktivem Schild (Anteil)
    hullW: 100, // halbe Rumpfbreite und -höhe (gepanzert)
    hullH: 76,
    railX: 70 // Abstand der Pylon-Schienen vom Rand
  },
  levi: {
    restY: 140,
    sway: 150,
    hp: 450,
    gillHp: 28, // Trefferpunkte je Kieme
    regrow: 6, // eine einzelne zerstörte Kieme wächst nach so vielen Sekunden nach (solo länger)
    swap: 3, // so lange bleibt eine Seite offen, dann atmet er über die andere (2,6 s war zu knapp)
    swapSolo: 1.25, // solo bleibt jede Seite um diesen Faktor länger offen (ein Pilot muss quer übers Feld)
    openTime: 7, // Maul offen (verwundbar), nachdem beide Kiemen zerstört sind
    bodyR: 82,
    mouthR: 30,
    mouthDy: 70, // Maul liegt so weit unter der Körpermitte
    gillDx: 112, // Kiemen links und rechts am Kopf
    gillDy: 6
  },
  heart: { restY: 170, sway: 100, hoseHp: 55, halfHp: 130, bodyR: 64, halfR: 40, splitTime: 2.2, window: 5 }
};

/**
 * Bosse weiterer Sektoren in eigenen Dateien (Kryokoloss in js/frost.js, Totenadmiral in js/grave.js).
 * BOSS_EXT[bk] = { mk(b), upd(b, dt), hit(b, bl), draw(b), targets(b, list)?, touch(b, p, hit)?, partDown(b, p)? };
 * ihre Werte stehen wie hier in BOSS_CFG[bk].
 */
const BOSS_EXT = {};

/* ---------- 2. Gemeinsame Helfer ---------- */

/**
 * Bosse erklären sich nie mit Text (Phil, 2026-12-10): Taktik nur über Leuchten, Blinken und Klänge.
 * Zeitfenster (Auge offen, Schild unten, Hälfte regeneriert) zeigt ein schmaler Balken oben ohne Schrift.
 * gauge(b, v) pro Frame mit der Restzeit v aufrufen; der größte Wert seit Beginn des Fensters ist 100 %.
 */
function gauge(b, v) {
  if (!(b.gT > 0) || v > b.gMax) b.gMax = v;
  b.gT = Math.max(0, v);
  b.gOn = 1;
}

/** Lässt die Welt kurz beben. Stärke a in Welt-Pixeln, klingt von selbst ab (siehe updBoss). */
function addShake(a) {
  // Zentrale Regel für alle Sektoren (Phil, 2026-12-09): nur große Ereignisse (Stärke ab SHAKE_MIN) lassen
  // das Bild wackeln, kleines Dauergrollen nicht. Die Obergrenze der Auslenkung setzt drawWorld() (js/render.js).
  if (a < SHAKE_MIN) return;
  G.shake = Math.max(G.shake || 0, a);
}
/** Kleinste Bebenstärke, die überhaupt wackelt (darunter: Boss-Einschweben, Überhitzung = kein Beben). */
const SHAKE_MIN = 3;

/** Wählt einen Spieler als Ziel (für Laserblick und Zielmarkierung); fällt auf den nächsten zurück. */
const lockTarget = b => {
  const p = G.players[b.lock];
  return p && alive(p) ? p : target(b.x, b.y);
};

/** Wechselt das Ziel zum nächsten lebenden Spieler (bei zwei Piloten also abwechselnd). */
function nextLock(b) {
  for (let j = 1; j <= G.players.length; j++) {
    const k = (b.lock + j) % G.players.length;
    if (alive(G.players[k])) {
      b.lock = k;
      return;
    }
  }
}

/** Faktor für Angriffspausen: in der Wut-Phase kürzer. */
const rageK = b => (b.rage ? BOSS_CFG.rageSpeed : 1);

/** Prüft den Wechsel in die Wut-Phase (einmalig, sobald die Energie unter rageAt fällt). */
function checkRage(b) {
  if (b.rage || b.hp > b.max * BOSS_CFG.rageAt) return;
  b.rage = 1;
  addShake(4);
  sfx('bossRage');
  pfxNet('burst', b.x, b.y, 1.5, '#ff3b30');
}

/** Schusskanal: Liegt der Schuss genau unterhalb einer Schwachstelle (cx, cy) mit Radius r?
    Dann fliegt er durch die Panzerung hindurch bis zur Schwachstelle, statt vorher abzuprallen.
    Ohne diese Ausnahme würde der äußere Panzer jeden Schuss abfangen, bevor er das Ziel erreicht. */
const inShotLane = (bl, cx, cy, r) => Math.abs(bl.x - cx) < r && bl.y > cy;

/** Liefert die gerade verwundbaren Bossteile (für zielsuchende Raketen). */
function bossTargets(b) {
  const t = b.parts.filter(p => p.alive && !p.shut);
  if (b.k == 'mother' && b.open > 0) t.push({ x: b.x, y: b.y + BOSS_CFG.mother.eyeDy });
  if (b.k == 'levi' && b.open > 0) t.push({ x: b.x, y: b.y + BOSS_CFG.levi.mouthDy });
  if (b.k == 'bastion' && !b.shield) t.push(b);
  if (b.halves) b.halves.forEach(h => h.alive && t.push(h));
  if (BOSS_EXT[b.k] && BOSS_EXT[b.k].targets) BOSS_EXT[b.k].targets(b, t);
  return t;
}

/* ---------- 3. Erzeugen und Steuern ---------- */

/** Erzeugt den Boss des aktuellen Sektors (bk in LV: Mutterkern, Leviathan, Bastion-7, Schwarmherz).
    Trefferpunkte wachsen mit der Schwierigkeitsstufe (lvStep, js/game.js).
    Solo: weniger Trefferpunkte (hk, Faktor soloHp: allgemein 0,75, je Boss überschreibbar) und 60 % längere Zeitfenster (tw). */
function mkBoss() {
  const k = PAL.bk,
    np = G.players.filter(p => !p.out).length,
    solo = np < 2,
    soloHp = BOSS_CFG[k].soloHp || BOSS_CFG.soloHp,
    hk = (1 + lvStep() * 0.35) * (solo ? soloHp : 1), // v0.3.13: 0,35 statt 0,3 je Stufe
    tw = solo ? 1.6 : 1;
  const b = {
    k,
    x: W / 2,
    y: -200,
    t: 0,
    r: 46,
    hp: 1,
    max: 1,
    atk: 2.5, // Zeit bis zum nächsten Angriffsmuster
    mt: 0, // Restzeit der Doppelspirale (Schwarmherz)
    st: 0, // Takt der Doppelspirale
    spin: 0,
    flash: 0,
    dying: false,
    dieT: 0,
    intro: BOSS_CFG.introTime,
    rage: 0,
    solo,
    tw,
    hk,
    parts: [],
    lock: 0,
    lockT: 0,
    beam: null,
    beamT: 1.5,
    burst: 0,
    bt: 0
  };
  if (k == 'mother') mkMother(b);
  if (k == 'levi') mkLevi(b);
  if (k == 'bastion') mkBastion(b);
  if (k == 'heart') mkHeart(b);
  if (BOSS_EXT[k]) BOSS_EXT[k].mk(b);
  addShake(5);
  sfx('bossRoar');
  return b;
}

/** Pro Frame: Auftritt, Tod, Bewegung und die Logik des jeweiligen Bosstyps. */
function updBoss(dt) {
  const b = G.boss;
  b.t += dt;
  b.flash = Math.max(0, b.flash - dt);
  b.gOn = 0; // Zeitbalken nur, solange ein Fenster läuft
  G.shake = Math.max(0, (G.shake || 0) - dt * 8);
  for (const p of b.parts) p.flash = Math.max(0, p.flash - dt);
  if (b.dying) return updBossDeath(b, dt);

  // Einschweben zur Ruheposition (jeder Boss hat seine eigene Höhe)
  b.y += (BOSS_CFG[b.k].restY - b.y) * Math.min(1, dt * 0.8);
  if (b.intro > 0) {
    b.intro -= dt;
    if (b.intro > 1.2) addShake(2); // Grollen beim Einschweben
    return;
  }
  if (b.k == 'mother') updMother(b, dt);
  else if (b.k == 'levi') updLevi(b, dt);
  else if (b.k == 'bastion') updBastion(b, dt);
  else if (BOSS_EXT[b.k]) BOSS_EXT[b.k].upd(b, dt);
  else updHeart(b, dt);

  // Doppelspirale aus der Mitte (wird vom Schwarmherz ausgelöst)
  if (b.mt > 0) {
    b.mt -= dt;
    b.spin2 = (b.spin2 || 0) + dt * 3.5;
    b.st -= dt;
    if (b.st <= 0) {
      b.st = 0.09;
      eShot(b.x, b.y, b.spin2, 140);
      eShot(b.x, b.y, b.spin2 + Math.PI, 140);
    }
  }
}

/** Todessequenz: Kettenexplosionen, dann große Explosion, Credits und Bonus. */
function updBossDeath(b, dt) {
  b.dieT -= dt;
  b.beam = null;
  addShake(3);
  if (Math.random() < dt * 14) {
    const h = b.halves ? pick(b.halves) : b;
    explode(h.x + R(-70, 70), h.y + R(-50, 50), 14, pick(['#ff5c8a', '#ffd25e', '#ffb02e']), 1);
    sfx('boom', 1);
  }
  if (b.dieT > 0) return;
  const cx = b.halves ? W / 2 : b.x;
  explode(cx, b.y, 80, '#ffd25e', 1);
  addShake(8);
  for (let j = 0; j < 24; j++)
    G.pk.push({
      k: 'c',
      v: 15,
      x: cx + R(-60, 60),
      y: b.y + R(-40, 40),
      vy: R(20, 80),
      vx: R(-60, 60),
      t: 0
    });
  const RW = BOSS_CFG.reward,
    bonus = G.players.filter(p => !p.out).length * (RW.base + Math.round(lvStep() * RW.step));
  G.cash += bonus;
  fText(W / 2, H / 2 + 60, '+' + bonus + ' Bonus', '#ffe9a8');
  // Zeitbonus: je gesparter Sekunde unter RW.fastUnder gibt es RW.fastPerSec Credits
  const fast = Math.max(0, Math.round(RW.fastUnder - (b.killT || RW.fastUnder)) * RW.fastPerSec);
  if (fast) {
    G.cash += fast;
    fText(W / 2, H / 2 + 84, 'Zeitbonus +' + fast, '#9cf0ff');
  }
  metaBossDown(b); // Abzeichen und Aufträge (js/meta.js)
  G.boss = null;
  G.phase = 'clear';
  G.clearT = 3.5;
}

/** Boss besiegt: Todessequenz starten, Gegnerschüsse löschen. */
function bossDie(b, by) {
  b.dying = true;
  b.dieT = 2.8;
  b.killT = b.t; // Kampfdauer für den Zeitbonus
  if (by) by.score += 5000;
  G.eb.length = 0;
  b.beam = null;
  sfx('bossDie');
}

/* ---------- 4a. Mutterkern (Sektor 1, Bio-Nest) ----------
   Vier pulsierende Nährstränge kommen aus den Wänden. Solange einer pumpt, bleibt der Chitinpanzer zu.
   Alle gekappt: Das Auge öffnet sich für 7 s (solo 11 s), dann wachsen die Stränge nach.
   Koop: Einer nimmt die linken, einer die rechten Stränge. Der Laserblick jagt abwechselnd einen Spieler. */

/** Mutterkern anlegen: Lebensenergie und vier Nährstränge (je zwei links und rechts an der Wand). */
function mkMother(b) {
  const C = BOSS_CFG.mother;
  b.hp = b.max = C.hp * b.hk;
  b.r = C.bodyR;
  b.open = 0;
  b.parts = [
    [0, 230],
    [0, 420],
    [W, 230],
    [W, 420]
  ].map(([ax, ay], i) => ({
    k: 'vein',
    ax, // Ansatzpunkt an der Wand
    ay,
    x: ax,
    y: ay,
    r: 15,
    hp: C.veinHp * b.hk,
    max: C.veinHp * b.hk,
    alive: 1,
    i,
    flash: 0
  }));
}

/** Wo ein Nährstrang am Körper andockt (links oder rechts unten am Panzer). */
const veinEnd = (b, v) => ({ x: b.x + (v.ax ? 60 : -60), y: b.y + 34 });

/** Mutterkern pro Frame: Stränge mitbewegen, Panzer öffnen/schließen, Laserblick, Angriffe. */
function updMother(b, dt) {
  const C = BOSS_CFG.mother;
  b.x = W / 2 + C.sway * Math.sin(b.t * 0.35);
  // Der Knoten jedes Strangs sitzt bei 42 % des Wegs von der Wand zum Körper und pulsiert leicht
  for (const v of b.parts) {
    const e = veinEnd(b, v);
    v.x = v.ax + (e.x - v.ax) * 0.42 + Math.sin(b.t * 2 + v.i) * 6;
    v.y = v.ay + (e.y - v.ay) * 0.42 + Math.cos(b.t * 1.7 + v.i) * 6;
  }
  const al = b.parts.filter(v => v.alive).length;
  if (b.open > 0) {
    b.open -= dt;
    gauge(b, b.open);
    updMotherBeam(b, dt);
    if (b.open <= 0) {
      b.parts.forEach(v => {
        v.alive = 1;
        v.hp = v.max;
      });
      b.beam = null;
      sfx('regrow');
    }
  } else {
    if (al == 0) {
      b.open = C.openTime * b.tw;
      b.beamT = 1.2;
      addShake(4);
      sfx('open');
      pfxNet('burst', b.x, b.y + BOSS_CFG.mother.eyeDy, 1.5);
    }
  }
  checkRage(b);

  b.atk -= dt;
  if (b.atk > 0) return;
  b.atk = (b.open > 0 ? 1.7 : 1.9 / Math.min(1.6, G.D)) * rageK(b);
  if (b.open > 0) {
    ring(b.x, b.y, b.rage ? 16 : 12, 115 + lvStep() * 10, b.t);
    return;
  }
  const m = pick(
    b.rage ? ['spread', 'veins', 'spawn', 'rain'] : ['spread', 'veins', 'spawn', 'spread', 'veins']
  );
  if (m == 'spread') {
    // Fächer aus 5 (wütend 7) Schüssen auf den nächsten Spieler
    const p = target(b.x, b.y),
      n = b.rage ? 7 : 5,
      a = Math.atan2(p.y - b.y - 60, p.x - b.x);
    for (let j = 0; j < n; j++) eShot(b.x, b.y + 60, a + (j - (n - 1) / 2) * 0.17, ebs());
  }
  if (m == 'veins') b.parts.forEach(v => v.alive && aim(v, 0));
  if (m == 'spawn')
    for (let j = 0; j < 3; j++) {
      const a = Math.PI / 2 + (j - 1) * 0.6;
      G.en.push({
        k: 'mini',
        x: b.x,
        y: b.y + 60,
        vx: Math.cos(a) * 90,
        vy: Math.sin(a) * 90,
        r: 8,
        hp: 1,
        val: 2,
        pts: 50,
        flash: 0
      });
    }
  if (m == 'rain')
    // Nur wütend: Sporenregen quer über das ganze Feld
    for (let j = 0; j < 9; j++)
      eShot(W * (0.1 + j * 0.1), b.y - 20, Math.PI / 2 + R(-0.15, 0.15), ebs() * 0.8);
}

/** Laserblick des offenen Auges: zielt (gestrichelt), feuert dann und folgt dem Ziel langsam. */
function updMotherBeam(b, dt) {
  if (!b.beam) {
    b.beamT -= dt;
    if (b.beamT > 0) return;
    nextLock(b);
    const t = lockTarget(b);
    b.beam = { tx: t.x, ty: t.y, ch: 0.9, on: 1.3, who: b.lock };
    sfx('charge');
    return;
  }
  // Zielpunkt wandert zum Ziel: beim Aufladen schnell, beim Feuern langsam (man kann ausweichen)
  const t = lockTarget(b),
    bm = b.beam,
    sp = bm.ch > 0 ? 170 : b.rage ? 95 : 75,
    d = Math.hypot(t.x - bm.tx, t.y - bm.ty) || 1,
    m = Math.min(d, sp * dt);
  bm.tx += ((t.x - bm.tx) / d) * m;
  bm.ty += ((t.y - bm.ty) / d) * m;
  if (bm.ch > 0) {
    bm.ch -= dt;
    if (bm.ch <= 0) sfx('laser');
    return;
  }
  bm.on -= dt;
  // Strahl als Halbgerade vom Auge durch den Zielpunkt: Abstand jedes Spielers zur Linie prüfen
  const ox = b.x,
    oy = b.y + BOSS_CFG.mother.eyeDy,
    dx = bm.tx - ox,
    dy = bm.ty - oy,
    dl = Math.hypot(dx, dy) || 1;
  for (const p of G.players) {
    if (!alive(p) || p.inv > 0) continue;
    const s = ((p.x - ox) * dx + (p.y - oy) * dy) / dl; // Projektion auf den Strahl
    if (s <= 0) continue;
    const px = ox + (dx / dl) * s,
      py = oy + (dy / dl) * s;
    if (Math.hypot(p.x - px, p.y - py) < 12) {
      p.energy -= 50 * dt;
      p.hf = 0.1;
      sfx('scrape');
      if (p.energy <= 0) killP(p);
    }
  }
  if (bm.on <= 0) {
    b.beam = null;
    b.beamT = b.rage ? 0.7 : 1.1;
  }
}

/** Treffer auf den Mutterkern: offenes Auge nimmt Schaden, sonst prallt der Schuss am Panzer ab. */
function hitMother(b, bl) {
  const C = BOSS_CFG.mother,
    ey = b.y + C.eyeDy,
    d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
  if (b.open > 0) {
    if (d2(b.x, ey) < C.eyeR ** 2) {
      b.hp -= bl.d;
      b.flash = 0.05;
      sfx('hit');
      pfxNet('bhit', bl.x, bl.y);
      if (b.hp <= 0) bossDie(b, bl.o);
      return 1;
    }
    if (inShotLane(bl, b.x, ey, C.eyeR)) return 0; // fliegt durch die Öffnung weiter zum Auge
  }
  if (d2(b.x, b.y) < (b.r + 2) ** 2) {
    clink(bl);
    return 1;
  }
  return 0;
}

/* ---------- 4b. Leviathan (Sektor 2, Tiefenschlund) ----------
   Ein riesiges Wolkenwesen hängt mit seinem Kopf ins Bild, der Schwanz verliert sich oben in den Wolken.
   Es atmet abwechselnd über die linke und die rechte Kieme: nur die offene (leuchtende) Kieme ist verwundbar.
   Beide zerstört: Es würgt und öffnet das Maul für 7 s (solo 11 s), dann wachsen die Kiemen nach. Eine
   einzelne zerstörte Kieme wächst nach 6 s (solo 9,6 s) nach; solange ist die andere dauerhaft offen.
   Platzende Gasblasen (js/sector.js) reißen auch geschlossene Kiemen auf.
   Koop: Je ein Pilot wartet an einer Seite auf seine Kieme. Die Blitze jagen abwechselnd einen Piloten,
   der andere hat Ruhe. Wütend: mehr Blitze und ein Sog, der die Schiffe zum Maul zieht. */

/** Leviathan anlegen: Lebensenergie, Maul zu, zwei Kiemen (links offen, rechts geschlossen). */
function mkLevi(b) {
  const C = BOSS_CFG.levi;
  b.hp = b.max = C.hp * b.hk;
  b.r = C.bodyR;
  b.open = 0;
  b.side = 0; // offene Seite: 0 links, 1 rechts
  b.swapT = C.swap * (b.tw > 1 ? C.swapSolo : 1);
  b.suck = 0; // Restzeit des Sogs
  b.bolts = []; // Blitzeinschläge { x, t } (updBolts in js/sector.js)
  b.parts = [0, 1].map(i => ({
    k: 'gill',
    x: W / 2,
    y: 0,
    r: 18,
    hp: C.gillHp * b.hk,
    max: C.gillHp * b.hk,
    alive: 1,
    shut: i, // geschlossen: Schüsse prallen ab
    re: 0, // Zeit bis zum Nachwachsen nach der Zerstörung
    i,
    flash: 0
  }));
}

/** Leviathan pro Frame: Kiemen atmen im Wechsel, Maul öffnen/schließen, Blitze, Sog und Angriffe. */
function updLevi(b, dt) {
  const C = BOSS_CFG.levi;
  b.x = W / 2 + C.sway * Math.sin(b.t * 0.3);
  for (const g of b.parts) {
    g.x = b.x + (g.i ? 1 : -1) * C.gillDx;
    g.y = b.y + C.gillDy + Math.sin(b.t * 1.5 + g.i * 2) * 3;
  }
  if (b.open > 0) {
    // Maul offen: Kiemen sind zerstört, nach Ablauf wächst alles nach
    b.open -= dt;
    gauge(b, b.open);
    if (b.open <= 0) {
      b.parts.forEach(g => {
        g.alive = 1;
        g.hp = g.max;
      });
      sfx('regrow');
    }
  } else {
    for (const g of b.parts)
      if (!g.alive && (g.re -= dt) <= 0) {
        g.alive = 1;
        g.hp = g.max;
        sfx('regrow');
      }
    const al = b.parts.filter(g => g.alive);
    if (!al.length) {
      b.open = C.openTime * b.tw;
      b.suck = 0;
      addShake(4);
      sfx('open');
      pfxNet('burst', b.x, b.y + C.mouthDy, 1.5, '#7ff0e0');
    } else if ((b.swapT -= dt) <= 0) {
      // Atemwechsel: die andere Seite öffnet sich (hörbar)
      b.swapT = C.swap * (b.tw > 1 ? C.swapSolo : 1);
      b.side = 1 - b.side;
      sfx('ping');
    }
    // Lebt nur noch eine Kieme, bleibt sie offen (er japst), bis die andere nachgewachsen ist
    for (const g of b.parts) g.shut = al.length == 1 ? (g.alive ? 0 : 1) : g.i == b.side ? 0 : 1;
  }
  if (b.open > 0) for (const g of b.parts) g.shut = 1;
  checkRage(b);
  updBolts(b.bolts, dt, b.y + 60);

  // Sog: zieht alle Piloten zum Maul (sichtbar an Ringen, die sich zusammenziehen)
  if (b.suck > 0) {
    b.suck -= dt;
    for (const p of G.players) {
      if (!alive(p)) continue;
      const a = Math.atan2(b.y + C.mouthDy - p.y, b.x - p.x);
      p.x += Math.cos(a) * 75 * dt;
      p.y += Math.sin(a) * 75 * dt;
    }
  }

  b.atk -= dt;
  if (b.atk > 0) return;
  if (b.open > 0) {
    // Maul offen: langsame Ringe aus dem Schlund
    b.atk = 1.8 * rageK(b);
    ring(b.x, b.y + C.mouthDy, b.rage ? 14 : 10, 110 + lvStep() * 10, b.t);
    return;
  }
  b.atk = (2 / Math.min(1.6, G.D)) * rageK(b);
  const m = pick(b.rage ? ['bolt', 'bolt', 'spread', 'bloat', 'suck'] : ['bolt', 'spread', 'bloat', 'spread', 'bolt']);
  if (m == 'bolt') {
    // Blitz über dem markierten Piloten (wechselt jedes Mal), wütend zwei weitere daneben
    nextLock(b);
    const t = lockTarget(b),
      xs = b.rage ? [t.x - 110, t.x, t.x + 110] : [t.x, R(120, W - 120)];
    for (const x of xs) b.bolts.push({ x: clamp(x, 40, W - 40), t: 0 });
    sfx('charge');
  }
  if (m == 'spread') {
    // Fächer aus dem Maul: 5 (wütend 7) langsame Blasen auf den nächsten Piloten
    const p = target(b.x, b.y),
      n = b.rage ? 7 : 5,
      y0 = b.y + C.mouthDy,
      a = Math.atan2(p.y - y0, p.x - b.x);
    for (let j = 0; j < n; j++) eShot(b.x, y0, a + (j - (n - 1) / 2) * 0.16, ebs() * 0.85);
  }
  if (m == 'bloat')
    // Zwei Gasblasen neben den Kiemen: wer sie gleich zerschießt, reißt damit die Kieme auf
    for (const s of [-1, 1]) G.en.push(mkE('bloat', { x: b.x + s * 140, y: b.y + 60, t: R(0, 6) }));
  if (m == 'suck') {
    b.suck = 2;
    sfx('wake');
  }
}

/** Treffer auf den Leviathan: offenes Maul nimmt Schaden, sonst prallt der Schuss am Kopf ab. */
function hitLevi(b, bl) {
  const C = BOSS_CFG.levi,
    my = b.y + C.mouthDy,
    d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
  if (b.open > 0) {
    if (d2(b.x, my) < C.mouthR ** 2) {
      b.hp -= bl.d;
      b.flash = 0.05;
      sfx('hit');
      pfxNet('bhit', bl.x, bl.y);
      if (b.hp <= 0) bossDie(b, bl.o);
      return 1;
    }
    if (inShotLane(bl, b.x, my, C.mouthR)) return 0; // fliegt durch den Schlund weiter
  }
  if (d2(b.x, b.y) < (b.r + 2) ** 2) {
    clink(bl);
    return 1;
  }
  return 0;
}

/* ---------- 4c. Bastion-7 (Sektor 3, Militärstation) ----------
   Ein rotierender Schildring mit einer Lücke schützt den Kern. Zwei Reaktor-Pylone fahren auf Schienen
   an den Rändern und speisen den Schild. Beide zerstört: Schild 8 s (solo 13 s) aus. Ein einzelner
   zerstörter Pylon lädt sich nach 12 s neu, beide müssen also kurz nacheinander fallen.
   Koop: Bastion-7 markiert immer einen Spieler als Ziel und feuert Salven auf ihn, der andere hat Ruhe. */

/** Bastion-7 anlegen: Lebensenergie, Schild an, zwei Pylone auf den Schienen. */
function mkBastion(b) {
  const C = BOSS_CFG.bastion;
  b.hp = b.max = C.hp * b.hk;
  b.r = C.coreR;
  b.shield = 1;
  b.down = 0;
  b.parts = [0, 1].map(i => ({
    k: 'pylon',
    x: i ? W - C.railX : C.railX,
    y: 300,
    r: 22,
    hp: C.pylonHp * b.hk,
    max: C.pylonHp * b.hk,
    alive: 1,
    i,
    ph: i * Math.PI, // Gegenphase: ein Pylon oben, einer unten
    fire: R(1, 2),
    re: 0, // Zeit bis zum Neuladen nach der Zerstörung
    flash: 0
  }));
}

/** Bastion-7 pro Frame: Pylone fahren und schießen, Schild an/aus, Zielmarkierung, Salven. */
function updBastion(b, dt) {
  const C = BOSS_CFG.bastion;
  b.x = W / 2 + C.sway * Math.sin(b.t * 0.4);
  b.spin += dt * (b.rage ? 1.7 : 1.15);
  for (const p of b.parts) {
    if (p.alive) {
      p.y = 400 + 190 * Math.sin(b.t * 0.55 + p.ph); // fahren auf der Schiene zwischen y 210 und 590
      p.fire -= dt;
      if (p.fire <= 0) {
        p.fire = (R(1.5, 2.5) / Math.min(1.6, G.D)) * rageK(b);
        aim(p, 0);
      }
    } else if (b.shield) {
      p.re -= dt;
      if (p.re <= 0) {
        p.alive = 1;
        p.hp = p.max;
        sfx('shieldUp');
      }
    }
  }
  if (!b.shield) {
    b.down -= dt;
    gauge(b, b.down);
    if (b.down <= 0) {
      b.shield = 1;
      b.parts.forEach(p => {
        p.alive = 1;
        p.hp = p.max;
      });
      sfx('shieldUp');
    }
  } else {
    if (b.parts.every(p => !p.alive)) {
      b.shield = 0;
      b.down = C.downTime * b.tw;
      addShake(4);
      sfx('shieldDown');
      pfxNet('burst', b.x, b.y, 2, '#7fd8ff');
    }
  }
  checkRage(b);

  // Zielmarkierung wechselt alle 4 s zum anderen Spieler
  b.lockT -= dt;
  if (b.lockT <= 0) {
    b.lockT = 4;
    nextLock(b);
    sfx('lock');
  }
  b.atk -= dt;
  if (b.atk <= 0) {
    b.atk = (b.solo ? 1.6 : 1.15) * rageK(b);
    b.burst = b.rage ? 5 : 3;
    b.bt = 0;
    if (b.shield && Math.random() < 0.35) ring(b.x, b.y, b.rage ? 14 : 10, 110, b.t);
  }
  // Salve auf den markierten Spieler, Schuss für Schuss
  if (b.burst > 0) {
    b.bt -= dt;
    if (b.bt <= 0) {
      b.bt = 0.13;
      b.burst--;
      const t = lockTarget(b);
      eShot(b.x, b.y + 44, Math.atan2(t.y - b.y - 44, t.x - b.x), ebs() + 80);
    }
  }
}

/** Treffer auf Bastion-7: Schildring (Lücke lässt durch), gepanzerter Rumpf, Kern. */
function hitBastion(b, bl) {
  const C = BOSS_CFG.bastion,
    d = Math.hypot(bl.x - b.x, bl.y - b.y);
  // Schildring: nur durch die Lücke kommt man hindurch. Merken, ob der Schuss sie passiert hat.
  if (b.shield && d > C.ringIn && d < C.ringOut) {
    let r = Math.atan2(bl.y - b.y, bl.x - b.x) - b.spin;
    r = Math.atan2(Math.sin(r), Math.cos(r)); // Winkelabstand zur Lückenmitte, auf -π..π
    if (Math.abs(r) > C.gap) {
      clink(bl);
      return 1;
    }
    bl.gap = 1;
  }
  if (d < b.r + 4) {
    // Bei aktivem Schild nur Schüsse durch die Lücke, und die mit verringertem Schaden
    if (b.shield && !bl.gap) {
      clink(bl);
      return 1;
    }
    b.hp -= bl.d * (b.shield ? C.gapDamage : 1);
    b.flash = 0.05;
    sfx('hit');
    pfxNet('bhit', bl.x, bl.y);
    if (b.hp <= 0) bossDie(b, bl.o);
    return 1;
  }
  // Gepanzerter Rumpf, außer im Schusskanal direkt unter dem Kern
  const inHull = d < C.hullW + 4 && Math.abs(bl.x - b.x) < C.hullW && Math.abs(bl.y - b.y) < C.hullH;
  if (inHull && !inShotLane(bl, b.x, b.y, b.r)) {
    clink(bl);
    return 1;
  }
  return 0;
}

/* ---------- 4d. Schwarmherz (Sektor 4, überwucherte Station) ----------
   Ein überwucherter Reaktor hängt an drei Kühlschläuchen von der Decke. Alle drei gekappt: Er überhitzt
   und zerbricht in zwei Hälften, die durch einen Lichtbogen verbunden sind (berühren tut weh).
   Beide Hälften müssen innerhalb von 5 s (solo 8 s) fallen, sonst regeneriert sich die erste.
   Koop: Jeder nimmt eine Hälfte und sie zählen gemeinsam herunter. */

/** Schwarmherz anlegen: drei Kühlschläuche mit Ventilen; die Lebensanzeige ist erst deren Summe. */
function mkHeart(b) {
  const C = BOSS_CFG.heart;
  b.r = C.bodyR;
  b.heat = 0;
  b.split = 0;
  b.halves = null;
  b.parts = [0, 1, 2].map(i => ({
    k: 'hose',
    ax: W / 2 + (i - 1) * 260, // Aufhängung an der Decke (oberhalb des Bildschirms)
    ay: -20,
    x: W / 2,
    y: 0,
    r: 16,
    hp: C.hoseHp * b.hk,
    max: C.hoseHp * b.hk,
    alive: 1,
    i,
    flash: 0
  }));
  b.hp = b.max = b.parts.reduce((a, p) => a + p.max, 0);
}

/** Lage der Ventile am Reaktor: links, unten, rechts. Alle drei sind von unten erreichbar. */
const VALVE_POS = [
  [-120, 40],
  [0, 118],
  [120, 40]
];

/** Schwarmherz pro Frame: erst Schläuche, dann Überhitzung, dann die zwei Hälften. */
function updHeart(b, dt) {
  const C = BOSS_CFG.heart;
  if (b.halves) return updHeartHalves(b, dt);
  b.x = W / 2 + C.sway * Math.sin(b.t * 0.5);
  for (const h of b.parts) {
    const [ox, oy] = VALVE_POS[h.i];
    h.x = b.x + ox + Math.sin(b.t * 2 + h.i) * 4;
    h.y = b.y + oy + Math.cos(b.t * 1.6 + h.i) * 4;
  }
  const al = b.parts.filter(h => h.alive).length;
  b.heat = 1 - al / 3;
  b.hp = b.parts.reduce((a, p) => a + (p.alive ? p.hp : 0), 0);

  // Überhitzung: kurzes Beben und Explosionen, dann zerbricht der Reaktor
  if (b.split > 0) {
    b.split -= dt;
    addShake(2);
    if (Math.random() < dt * 10) {
      explode(b.x + R(-60, 60), b.y + R(-50, 50), 10, '#ff6a3d', 0);
      sfx('boom');
    }
    if (b.split <= 0) {
      const H0 = C.halfHp * b.hk;
      b.halves = [0, 1].map(i => ({
        x: b.x + (i ? 30 : -30),
        y: b.y,
        tx: i ? W * 0.7 : W * 0.3, // Zielposition links bzw. rechts
        hp: H0,
        max: H0,
        alive: 1,
        rev: 0, // Restzeit, bis sich eine zerstörte Hälfte erholt
        flash: 0,
        i
      }));
      b.max = H0 * 2;
      b.hp = b.max;
      addShake(6);
      sfx('split');
      pfxNet('burst', b.x, b.y, 2, '#ff6a3d');
    }
    return;
  }
  if (al == 0) {
    b.split = C.splitTime;
    sfx('overheat');
    return;
  }
  b.atk -= dt;
  if (b.atk > 0) return;
  // Je mehr Schläuche fehlen, desto heißer und schneller wird er
  b.atk = 1.8 / Math.min(1.5, G.D) / (1 + b.heat * 0.5);
  const m = pick(['spiral', 'spread', 'spawn']);
  if (m == 'spiral') b.mt = 1.6;
  if (m == 'spread') {
    const p = target(b.x, b.y),
      a = Math.atan2(p.y - b.y, p.x - b.x);
    for (let j = 0; j < 4; j++) eShot(b.x, b.y + 50, a + (j - 1.5) * 0.2, ebs());
  }
  if (m == 'spawn')
    for (let j = 0; j < 3; j++)
      G.en.push({
        k: 'dart',
        x: b.x + R(-60, 60),
        y: b.y + 60,
        ty: b.y + R(80, 180),
        t: -j * 0.2,
        st: 0,
        vx: 0,
        vy: 0,
        r: 10,
        hp: 1 + lvStep() * 0.3,
        val: 4,
        pts: 150,
        flash: 0,
        ang: Math.PI / 2
      });
}

/** Zweite Phase des Schwarmherz: zwei Hälften, Lichtbogen dazwischen, Wiederbelebungs-Fenster. */
function updHeartHalves(b, dt) {
  const hs = b.halves;
  b.hp = hs.reduce((a, h) => a + (h.alive ? h.hp : 0), 0);
  hs.forEach(h => {
    h.flash = Math.max(0, h.flash - dt);
    if (h.alive) {
      h.x += (h.tx + Math.sin(b.t * 0.7 + h.i * 2) * 90 - h.x) * Math.min(1, dt * 1.5);
      h.y = 190 + Math.sin(b.t * 0.9 + h.i) * 40;
    }
  });
  const dead = hs.filter(h => !h.alive);
  if (dead.length == 1) {
    const h = dead[0];
    h.rev -= dt;
    gauge(b, h.rev);
    if (h.rev <= 0) {
      h.alive = 1;
      h.hp = h.max * 0.5;
      sfx('revive');
    }
  }

  // Lichtbogen zwischen den Hälften: Abstand jedes Spielers zur Verbindungsstrecke
  if (hs.every(h => h.alive)) {
    const [a, c] = hs,
      dx = c.x - a.x,
      dy = c.y - a.y,
      l2 = dx * dx + dy * dy || 1;
    for (const p of G.players) {
      if (!alive(p) || p.inv > 0) continue;
      const s = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1);
      if (Math.hypot(p.x - a.x - dx * s, p.y - a.y - dy * s) < 10) {
        p.energy -= 35 * dt;
        p.hf = 0.1;
        sfx('scrape');
        if (p.energy <= 0) killP(p);
      }
    }
  }
  // Angriffe: normal Dreierfächer, mit nur einer Hälfte übrig rasend schnelle Ringe
  b.atk -= dt;
  if (b.atk > 0) return;
  const rage = dead.length == 1;
  b.atk = rage ? 0.9 : 1.5;
  hs.forEach(h => {
    if (!h.alive) return;
    if (rage) ring(h.x, h.y, 12, 130, b.t);
    else {
      const p = target(h.x, h.y),
        a = Math.atan2(p.y - h.y, p.x - h.x);
      for (let j = 0; j < 3; j++) eShot(h.x, h.y + 30, a + (j - 1) * 0.18, ebs());
    }
  });
}

/** Treffer auf den Schwarmherz: in Phase 2 die Hälften, in Phase 1 prallt alles am Reaktor ab. */
function hitHeart(b, bl) {
  const C = BOSS_CFG.heart,
    d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
  if (!b.halves) {
    if (d2(b.x, b.y) < (b.r + 2) ** 2) {
      clink(bl);
      return 1;
    }
    return 0;
  }
  for (const h of b.halves) {
    if (!h.alive || d2(h.x, h.y) >= C.halfR ** 2) continue;
    h.hp -= bl.d;
    h.flash = 0.05;
    sfx('hit');
    pfxNet('bhit', bl.x, bl.y);
    if (h.hp <= 0) {
      h.alive = 0;
      h.rev = C.window * b.tw;
      explode(h.x, h.y, 30, '#ff6a3d', 1);
      pfxNet('burst', h.x, h.y, 1, '#ff6a3d');
      addShake(4);
      sfx('node');
      bl.o.score += 1500;
      if (b.halves.every(x => !x.alive)) bossDie(b, bl.o);
      else sfx('lock'); // Signal: jetzt schnell die andere Hälfte
    }
    return 1;
  }
  return 0;
}

/* ---------- 5. Treffer der Spieler auf den Boss ---------- */

/** Treffer auf gepanzerte Stelle: Funken und Klirren, kein Schaden. */
function clink(bl) {
  pfxNet('clink', bl.x, bl.y);
  sfx('clink');
}

/** Prüft einen Spielerschuss gegen Bossteile und Boss. Gibt 1 zurück, wenn der Schuss verbraucht ist. */
function bossHit(b, bl) {
  if (b.intro > 0) return 0; // während des Auftritts fliegen Schüsse durch
  // Zuerst die einzeln zerstörbaren Teile (Stränge, Pylone, Ventile)
  for (const p of b.parts) {
    if (!p.alive || (bl.x - p.x) ** 2 + (bl.y - p.y) ** 2 >= (p.r + 4) ** 2) continue;
    // Geschlossene Teile (Kiemen des Leviathans) lassen Schüsse abprallen
    if (p.shut) {
      clink(bl);
      return 1;
    }
    p.hp -= bl.d;
    p.flash = 0.06;
    sfx('hit');
    pfxNet('bhit', bl.x, bl.y);
    if (p.hp <= 0) destroyPart(b, p, bl.o);
    return 1;
  }
  if (b.k == 'mother') return hitMother(b, bl);
  if (b.k == 'levi') return hitLevi(b, bl);
  if (b.k == 'bastion') return hitBastion(b, bl);
  if (BOSS_EXT[b.k]) return BOSS_EXT[b.k].hit(b, bl);
  return hitHeart(b, bl);
}

/** Ein Bossteil wurde zerstört: Explosion, Beben, Klang und Punkte (kein Text). */
function destroyPart(b, p, by) {
  p.alive = 0;
  explode(p.x, p.y, 24, { vein: '#b85a6f', gill: '#b08aff' }[p.k] || '#ffb02e', 1);
  pfxNet('burst', p.x, p.y, 1);
  addShake(3);
  sfx('node');
  if (by) by.score += 500; // Gasblasen-Treffer haben nicht immer einen Schützen
  if (p.k == 'pylon') p.re = BOSS_CFG.bastion.pylonRespawn * b.tw;
  if (p.k == 'gill') p.re = BOSS_CFG.levi.regrow * b.tw;
  if (BOSS_EXT[b.k] && BOSS_EXT[b.k].partDown) BOSS_EXT[b.k].partDown(b, p, by);
}

/** Schaden, wenn ein Spieler den Boss berührt (Körper bzw. die beiden Hälften). */
function bossTouch(b, p) {
  const hit = (x, y, r) => (x - p.x) ** 2 + (y - p.y) ** 2 < (r + 9) ** 2;
  if (b.halves) return b.halves.some(h => h.alive && hit(h.x, h.y, BOSS_CFG.heart.halfR - 4));
  if (BOSS_EXT[b.k] && BOSS_EXT[b.k].touch) return BOSS_EXT[b.k].touch(b, p, hit);
  return hit(b.x, b.y, b.k == 'bastion' ? 72 : b.r - 6);
}
