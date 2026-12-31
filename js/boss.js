/* Biostorm · Endbosse: gemeinsamer Rahmen (Werte, Helfer, Erzeugen, Treffer); Mutterkern (js/mcore.js), Leviathan (js/levi.js), Bastion-7 (js/bastion.js) und weitere in eigenen Dateien

   Grundidee: Kein Boss fällt durch reines Dauerfeuer. Jeder hat eine Schwachstelle, die erst durch
   eine Taktik frei wird (Nährstränge kappen, Kiemen zerstören, Pylone zerstören, Fangranken spannen). Zu zweit lassen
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
  // Bastion-7: Werte in js/bastion.js (BOSS_CFG.bastion, ab v0.6.20)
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
  if (b.halves) b.halves.forEach(h => h.alive && t.push(h));
  if (BOSS_EXT[b.k] && BOSS_EXT[b.k].targets) BOSS_EXT[b.k].targets(b, t);
  return t;
}

/* ---------- 3. Erzeugen und Steuern ---------- */

/** Erzeugt den Boss des aktuellen Sektors (bk in LV: Mutterkern, Leviathan, Bastion-7, Schwarmherz).
    Trefferpunkte wachsen mit der Schwierigkeitsstufe (lvStep, js/game.js).
    Stufe (js/diff.js): Faktor bossHp auf alle Trefferpunkte (hk), Solo dazu soloHp (allgemein 0,75, je Boss
    überschreibbar) und 60 % längere Zeitfenster (tw), Koop Hart kürzere Fenster. */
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
    solo = np < 2, // Mechanik: wer gerade fliegt (Solo-Ersatz der Koop-Züge)
    soloHp = BOSS_CFG[k].soloHp || BOSS_CFG.soloHp,
    // Energie nach Schwierigkeitsstufe (js/diff.js), nicht nach den gerade lebenden Piloten (Phil: "Stufe bleibt")
    diffHp = diffK('bossHp') * (G.diff == 'solo' ? soloHp : 1),
    hk = (1 + lvStep() * 0.35) * diffHp, // v0.3.13: 0,35 statt 0,3 je Stufe
    tw = diffK('tw'); // Zeitfenster: Solo 1,6, Koop Normal 1, Koop Hart kürzer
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
  if (BOSS_EXT[b.k]) BOSS_EXT[b.k].upd(b, dt); // Mutterkern, Leviathan, Bastion-7, Schwarmherz, Kryokoloss, Totenadmiral …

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

/* ---------- 4c. Bastion-7: eigene Datei js/bastion.js (drei Phasen, ab v0.6.20) ---------- */

/* ---------- 4d. Schwarmherz: eigene Dateien js/heart.js und js/heartrip.js (drei Phasen, Koop-Zug Zerreißprobe ab v0.6.58) ---------- */

/* ---------- 5. Treffer der Spieler auf den Boss ---------- */

/** Treffer auf gepanzerte Stelle: Funken und Klirren, kein Schaden. */
function clink(bl) {
  pfxNet('clink', bl.x, bl.y);
  sfx('clink', 0, 0, bl.x);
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
      if (BOSS_EXT[b.k].shutHit) BOSS_EXT[b.k].shutHit(b, p, bl); // z. B. Splitter am Ventil (js/heartrip.js)
      return 1;
    }
    p.hp -= bl.d;
    p.flash = 0.06;
    sfx('hit', 0, 0, bl.x);
    pfxNet('bhit', bl.x, bl.y);
    if (p.hp <= 0) destroyPart(b, p, bl.o);
    return 1;
  }
  if (BOSS_EXT[b.k]) return BOSS_EXT[b.k].hit(b, bl);
  return 0;
}

/** Ein Bossteil wurde zerstört: Explosion, Beben, Klang und Punkte (kein Text). */
function destroyPart(b, p, by) {
  p.alive = 0;
  explode(p.x, p.y, 24, { vein: '#b85a6f', gill: '#b08aff' }[p.k] || '#ffb02e', 1);
  pfxNet('burst', p.x, p.y, 1);
  addShake(3);
  sfx('node', 0, 0, p.x);
  if (by) by.score += 500; // Gasblasen-Treffer haben nicht immer einen Schützen
  if (p.k == 'gill') p.re = BOSS_CFG.levi.regrow * b.tw;
  if (BOSS_EXT[b.k] && BOSS_EXT[b.k].partDown) BOSS_EXT[b.k].partDown(b, p, by);
}

/** Schaden, wenn ein Spieler den Boss berührt (Körper bzw. die beiden Hälften). */
function bossTouch(b, p) {
  const hit = (x, y, r) => (x - p.x) ** 2 + (y - p.y) ** 2 < (r + 9) ** 2;
  if (b.halves) return b.halves.some(h => h.alive && hit(h.x, h.y, BOSS_CFG.heart.halfR - 4));
  if (BOSS_EXT[b.k] && BOSS_EXT[b.k].touch) return BOSS_EXT[b.k].touch(b, p, hit);
  return hit(b.x, b.y, b.r - 6);
}
