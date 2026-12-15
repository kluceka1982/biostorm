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
  // Sekunden Auftritt: 2,6 s Dreh aus der Tiefe (M7_BOSS_T in mode7.js), dann Landung und Erwachen mit Namenszug
  // (js/bossshow.js, v0.4.36). Solange schießt der Boss noch nicht.
  introTime: 4,
  rageAt: 0.5, // unter diesem Anteil Lebensenergie wird der Boss wütend (schneller, mehr Muster)
  rageSpeed: 0.7, // Faktor für die Angriffspausen in der Wut-Phase
  soloHp: 0.75, // Faktor für alle Trefferpunkte, wenn nur ein Pilot im Feld ist (je Boss überschreibbar)
  // Mutterkern (ab v0.6.17 in js/mcore.js, Phasen und Koop-Zug in MCORE): hier nur Körper, Auge und Energie.
  // Allein ist er immer der Köder und muss den Blick über die Knoten locken, deshalb weniger Energie (soloHp).
  mother: { restY: 150, hp: 360, soloHp: 0.43, bodyR: 77, eyeR: 36, eyeDy: 8 },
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
  // Leviathan: Werte in js/levi.js (BOSS_CFG.levi, ab v0.6.17)
  // Schwarmherz: Werte in js/heart.js (BOSS_CFG.heart)
};

/**
 * Bosse in eigenen Dateien (Schwarmherz in js/heart.js, Kryokoloss in js/cryo.js, Totenadmiral in js/grave.js).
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
/**
 * Wände, die ein Boss selbst heranrückt (Logik-Pixel je Seite, z. B. die Fleischwände im Finale, js/heart.js).
 * Wirkt auch in der Bossarena, in der die normalen Wände (WK) schon weggefahren sind.
 */
const bossWall = () => (G && G.boss && !G.boss.dying && G.boss.wall) || 0;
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
  const b = mkBossBody();
  // Bosse mit eigenem Auftritt (BOSS_EXT[k].ownIntro) brüllen und beben erst, wenn ihr Auftritt es will
  if (!(BOSS_EXT[b.k] && BOSS_EXT[b.k].ownIntro)) {
    addShake(5);
    sfx('bossRoar');
  }
  return b;
}

/**
 * Baut den Boss des aktuellen Sektors ohne Klang und Beben. Auch für den Schatten-Überflug in der
 * Bosswarnung (js/bossshow.js), deshalb hier keine Änderungen am Spielzustand G.
 */
function mkBossBody() {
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
  if (k == 'bastion') mkBastion(b);
  if (BOSS_EXT[k]) BOSS_EXT[k].mk(b);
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

  // Eigener Auftritt (Haken BOSS_EXT[k].intro, z. B. Schwarmherz in js/heart.js): true = der Boss steuert
  // Bewegung und Restzeit des Auftritts selbst, sonst der allgemeine Ablauf darunter
  const ext = BOSS_EXT[b.k];
  if (b.intro > 0 && ext && ext.intro && ext.intro(b, dt)) return;
  // Einschweben zur Ruheposition (jeder Boss hat seine eigene Höhe)
  b.y += (BOSS_CFG[b.k].restY - b.y) * Math.min(1, dt * 0.8);
  if (b.intro > 0) {
    b.intro -= dt;
    // Allgemeiner Auftritt (js/bossshow.js): Landung mit Druckwelle nach dem Dreh aus der Tiefe, danach
    // Erwachen und Namenszug. Bosse mit eigenem Auftritt (ownIntro) machen das selbst.
    if (!(ext && ext.ownIntro)) bossShowIntro(b, dt);
    return;
  }
  if (b.k == 'bastion') updBastion(b, dt);
  else if (BOSS_EXT[b.k]) BOSS_EXT[b.k].upd(b, dt); // Mutterkern, Leviathan, Schwarmherz, Kryokoloss, Totenadmiral …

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

/**
 * Todessequenz: Ein Boss mit eigenem Abgang (BOSS_EXT[k].death liefert true, solange er läuft) oder der
 * allgemeine aus js/bossshow.js (Zucken, Risse, immer dichtere Explosionen, Zeitlupe, Schlussknall).
 * Danach: Credits und Bonus.
 */
function updBossDeath(b, dt) {
  const ext = BOSS_EXT[b.k];
  if (ext && ext.death && ext.death(b, dt)) return;
  if (!bossShowDeath(b, dt)) return;
  const cx = b.halves ? W / 2 : b.x;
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
  b.dieT = b.dieMax = BOSS_SHOW_CFG.dieTime; // Dauer des Abgangs (js/bossshow.js)
  b.killT = b.t; // Kampfdauer für den Zeitbonus
  if (by) by.score += 5000;
  G.eb.length = 0;
  b.beam = null;
  sfx('bossDie');
  setSong('none'); // Musik bricht ab: der Abgang gehört den Explosionen
}

/* ---------- 4a. Mutterkern: eigene Datei js/mcore.js (drei Phasen, Koop-Zug Blickfang, ab v0.6.17) ---------- */

/* ---------- 4b. Leviathan: eigene Datei js/levi.js (drei Phasen und Würgegriff, ab v0.6.17) ---------- */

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

/* ---------- 4d. Schwarmherz: eigene Datei js/heart.js (drei Phasen, ab v0.4.10) ---------- */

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
  if (b.k == 'bastion') return hitBastion(b, bl);
  if (BOSS_EXT[b.k]) return BOSS_EXT[b.k].hit(b, bl);
  return 0;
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
