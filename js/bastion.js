/* Biostorm · Bastion-7, Endboss der Station Kerberos (LV 2), ab v0.6.20 "Kurzschluss" (Phils Wahl 2026-12-15)
   Vorher kannte sie ein Muster: zwei Pylone zerschießen, dann war der Schild 8 s unten, dazwischen Salven auf den
   markierten Piloten. Jetzt kämpft sie in drei Phasen nach ihrer Energie:
   1. Belagerung (über BAST.st2): Salven auf den markierten Piloten, ab und zu ein Kugelring, die Pylone schießen mit.
   2. Sperrfeuer (bis BAST.st3): Mörser mit roten Zielkreisen und ein Laserzaun von Schiene zu Schiene, der von oben
      herabwandert und nur eine Lücke zwischen zwei hellen Pfosten lässt.
   3. Entfesselt: Sie löst die Klammern, sinkt tiefer, alles läuft schneller (Wut-Optik), dazu ein Dauerstrahl aus der
      Linse, der nach einer Warnlinie einmal quer übers Feld schwenkt.
   An jeder Schwelle wird die Energie festgehalten: Sie bäumt sich auf (Schild ganz zu) und wechselt die Phase.

   Koop-Zug "Kurzschluss": Die Pylone sind gepanzert und speisen den Schild über einen Energiestrahl. Fliegt ein Pilot
   in einen Strahl, schlägt der Strom in sein Schiff (Blitz, kein Schaden) und der Pylon läuft weiß heiß an. Nur ein
   heißer Pylon nimmt Schaden. Zu zweit hält einer den Strahl, der andere zerschießt den Pylon von unten (der
   Stromleiter steht über dem Pylon und kommt nicht an ihn heran, die Glut hält zu zweit nur kurz nach). Dann läuft
   ein Rückschlag den Strahl hinauf und sprengt die Schildhälfte auf seiner Seite. Fallen beide Hälften kurz nacheinander (BAST.pair), schmilzt der Kern: Der Schild bricht ganz,
   die Linse liegt offen und nimmt vollen Schaden.
   Allein (Solo-Ersatz, genauso Pflicht): kurz in den Strahl, der Pylon glüht danach noch ein paar Sekunden nach, dann
   selbst darunter fliegen und ihn abschießen; das Fenster für die zweite Hälfte ist länger.
   Ohne Zug (alter Weg): Nur Schüsse durch die drehende Lücke im Schildring erreichen den Kern, und die mit sehr wenig
   Schaden (gapDamage). Sehr zäh.

   Zustand liegt im Boss b (geht mit dem Snapshot an den Gast): st Phase, surge Aufbäumen, drop Absinken in Phase 3,
   blow[i] Restzeit der gesprengten Schildhälfte, melt Kernschmelze, pulse Rückschläge (nur Optik), mor Mörser,
   fen Laserzaun, swp Dauerstrahl, sp Takt der Sonderangriffe. Pylone stehen in b.parts (k 'pylon', hot Glutzeit,
   tapT Stromzeit, tapBy Pilot im Strahl), damit Resonanz und Teilchen sie wie jedes Bossteil sehen.
   Anbindung über BOSS_EXT.bastion (js/boss.js), Bot über SEC_EXT (botGoal/botDanger, tools/balance.mjs).
   Den Rumpf zeichnet weiter drawBastionMech (js/render.js), die Sprites stehen in js/sprites.js.
   Globale Namen mit bast/BAST (bastion* und BASTION_MECH gehören js/sprites.js und js/render.js). */

/* ---------- Werte ---------- */

/**
 * Körper (Logikpixel 960 × 640): restY Ruhehöhe, sway Pendelweite, hp Energie (× Stufe, allein × soloHp),
 * pylonHp Energie eines heißen Pylons, coreR Kern, ringIn/ringOut Schildring, gap halbe Lücke (Bogenmaß),
 * gapDamage Schadensanteil durch die Lücke (alter Weg), hullW/hullH gepanzerter Rumpf, railX Schienen vom Rand.
 */
BOSS_CFG.bastion = {
  restY: 160,
  sway: 170,
  hp: 260,
  soloHp: 0.55, // v0.6.37: allein × 0,8, Phil: Solo etwas zu schwer (vorher 0,69)
  pylonHp: 30,
  coreR: 40,
  ringIn: 100,
  ringOut: 132,
  gap: 0.55,
  gapDamage: 0.05,
  hullW: 100,
  hullH: 76,
  railX: 170 // näher zur Mitte als früher (70): sonst muss man für jede Schildhälfte quer übers ganze Feld
};

/**
 * Ablauf. Listen mit vier Einträgen gelten je Phase (Index 1–3, Index 0 ungenutzt).
 * st2/st3: Energieanteil, ab dem Phase 2 bzw. 3 beginnt; surge: so lange bäumt sie sich beim Wechsel auf (s).
 * swayK/spin/railK: Tempo von Pendeln, Schildring und Pylonen; drop: so tief sinkt sie in Phase 3 (px).
 * salvo: Salve auf den Markierten (every s Pause, allein × soloK, n Schüsse, dt Abstand, ring Chance auf Kugelring).
 * pylFire: Pause der Pylon-Schüsse (s, von–bis).
 * tap: Kurzschluss (near Abstand zum Strahl, from/to Strahlabschnitt ab dem Pylon, need s im Strahl, hot s Glut
 *   nach dem Verlassen zu zweit, hotSolo allein).
 * pair: Fenster für die zweite Schildhälfte (s, allein pairSolo); melt: Kernschmelze (s, allein × meltSolo).
 * cycle: Pause zwischen Sonderangriffen in Phase 2/3 (s).
 * mortar: Mörser (warn s Zielkreis, r Radius, dmg Schaden, spread Streuung um den Gejagten).
 * fence: Laserzaun (warn s Flackern oben, v px/s, gap halbe Lücke, reach Lücke so weit vom Gejagten, dmg, dy Start unter dem Boss).
 * sweep: Dauerstrahl (warn s Warnlinie, t s Schwenk, arc halber Schwenkwinkel, w halbe Breite, len Reichweite ab
 *   der Kernmitte: ganz unten bleibt ein sicherer Streifen, sonst könnte man dem Schwenk nicht ausweichen, dmg).
 */
const BAST = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.8,
  swayK: [0, 1, 1.15, 1.4],
  spin: [0, 1.15, 1.35, 1.7],
  railK: [0, 1, 1.1, 1.2],
  drop: 50,
  salvo: { every: [0, 1.7, 1.9, 1.6], soloK: 1.2, n: [0, 3, 3, 4], dt: 0.13, ring: [0, 0.3, 0.2, 0.3] },
  pylFire: [2.2, 3.2],
  tap: { near: 18, from: 0.15, to: 0.9, need: 0.35, hot: 3.5, hotSolo: 5 },
  pair: 10,
  pairSolo: 10,
  melt: 5.5,
  meltSolo: 1.25,
  cycle: [0, 3.4, 3.4, 3.0],
  mortar: { warn: 1.3, r: 42, dmg: 20, spread: 60 },
  fence: { warn: 0.9, v: 150, gap: 70, reach: 160, dmg: 25, dy: 110 },
  sweep: { warn: 1.1, t: 2.4, arc: 0.95, w: 16, len: 340, dmg: 30 }
};

/* ---------- Kleine Helfer ---------- */

/** Spielen gerade zwei lebende Piloten? Dann gilt der Kurzschluss zu zweit (js/coop.js). */
const bastDuo = () => coopDuo();

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function bastGate(b) {
  if (b.st == 1) return b.max * BAST.st2;
  if (b.st == 2) return b.max * BAST.st3;
  return 0;
}

/**
 * Lage eines Punkts zum Energiestrahl von Pylon p zur Bastion: s = Anteil entlang des Strahls (0 Pylon, 1 Boss),
 * d = Abstand quer dazu (Logikpixel).
 */
function bastBeamPos(b, p, x, y) {
  const dx = b.x - p.x,
    dy = b.y - p.y,
    s = clamp(((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return { s, d: Math.hypot(x - p.x - dx * s, y - p.y - dy * s) };
}

/** Punkt auf dem Strahl von Pylon p beim Anteil s. */
const bastBeamAt = (b, p, s) => [p.x + (b.x - p.x) * s, p.y + (b.y - p.y) * s];

/** Ist die Schildhälfte i (0 links, 1 rechts) gerade gesprengt? */
const bastBlown = (b, i) => b.blow[i] > 0;

/** Pylon i wieder einsetzen: lebt, volle Energie, gepanzert, kalt. */
function bastPylonUp(b, p) {
  p.alive = 1;
  p.hp = p.max;
  p.shut = 1;
  p.hot = 0;
  p.tapT = 0;
  p.tapBy = -1;
}

/* ---------- Erzeugen ---------- */

/** Bastion-7 anlegen: Energie, Phase 1, Schild an, zwei gepanzerte Pylone auf den Schienen. */
function bastMk(b) {
  const C = BOSS_CFG.bastion;
  b.hp = b.max = C.hp * b.hk;
  b.r = C.coreR;
  b.st = 1;
  b.surge = 0;
  b.drop = 0;
  b.swayP = 0; // Pendel-Phase (läuft mit dem Phasentempo, springt so nie)
  b.railP = 0; // Schienen-Phase der Pylone
  b.shield = 1;
  b.blow = [0, 0];
  b.melt = 0;
  b.pulse = []; // Rückschläge { i, t } den Strahl hinauf (nur Optik)
  b.mor = []; // Mörser { x, y, t }
  b.fen = null; // Laserzaun { y, gx, t, hit: [0, 0] }
  b.swp = null; // Dauerstrahl { a0, a1, t, hit: [0, 0] }
  b.sp = 2.5; // Takt der Sonderangriffe
  b.seq = 0;
  b.parts = [0, 1].map(i => ({
    k: 'pylon',
    x: i ? W - C.railX : C.railX,
    y: 300,
    r: 22,
    hp: C.pylonHp * b.hk,
    max: C.pylonHp * b.hk,
    alive: 1,
    shut: 1, // gepanzert, solange er nicht glüht
    hot: 0, // Restzeit der Glut nach dem Kurzschluss
    tapT: 0, // so lange steckt gerade ein Pilot im Strahl
    tapBy: -1, // Pilot, der gerade im Strahl steckt
    i,
    ph: i * Math.PI, // Gegenphase: ein Pylon oben, einer unten
    fire: R(1, 2),
    re: 0,
    flash: 0
  }));
}

/* ---------- Ablauf je Bild ---------- */

/** Bastion-7 pro Frame: Bewegung, Pylone, Kurzschluss, Schildhälften, Kernschmelze, Angriffe. */
function bastUpd(b, dt) {
  const C = BOSS_CFG.bastion;
  b.rage = b.st == 3 ? 1 : 0; // Wut-Optik (Aufblitzen, Hitzeflimmern, schnellere Mechanik) gehört zur letzten Phase
  b.swayP += dt * 0.4 * BAST.swayK[b.st];
  b.x = W / 2 + C.sway * Math.sin(b.swayP);
  // Phase 3: Sie löst die Klammern und sinkt tiefer (updBoss zieht sie zur Ruhehöhe, das Absinken kommt dazu)
  b.drop += ((b.st == 3 ? BAST.drop : 0) - b.drop) * Math.min(1, dt * 0.8);
  b.y = C.restY + b.drop;
  b.spin += dt * BAST.spin[b.st];
  b.railP += dt * 0.55 * BAST.railK[b.st];
  for (const p of b.parts) p.y = 400 + 190 * Math.sin(b.railP + p.ph); // Schiene zwischen y 210 und 590
  for (const q of b.pulse) q.t += dt;
  b.pulse = b.pulse.filter(q => q.t < 0.6);
  bastSpecialsUpd(b, dt);

  // Aufbäumen an der Phasenschwelle: Schild ganz zu, Pylone kalt und gepanzert, keine Angriffe
  if (b.surge > 0) {
    b.surge -= dt;
    if (b.surge <= 0) {
      ring(b.x, b.y, 10 + b.st * 2, 115, b.t);
      b.atk = 1.2;
      b.sp = 2;
    }
    return;
  }

  bastPylonsUpd(b, dt);
  bastShieldUpd(b, dt);

  // Zielmarkierung wechselt alle 4 s zum anderen Piloten
  b.lockT -= dt;
  if (b.lockT <= 0) {
    b.lockT = 4;
    nextLock(b);
    sfx('lock');
  }
  bastAttack(b, dt);
}

/**
 * Pylone: schießen, solange sie kalt sind; Pilot im Strahl löst den Kurzschluss aus (Glut, Panzer offen);
 * ohne Pilot im Strahl kühlt die Glut ab, dann ist der Pylon wieder heil und gepanzert.
 */
function bastPylonsUpd(b, dt) {
  const T = BAST.tap;
  for (const p of b.parts) {
    if (!p.alive) continue;
    // Strahl nur, solange der Schild steht und die eigene Hälfte heil ist
    const live = b.shield && !bastBlown(b, p.i);
    let tapper = -1;
    if (live)
      G.players.forEach((q, k) => {
        if (tapper >= 0 || !alive(q)) return;
        const o = bastBeamPos(b, p, q.x, q.y);
        if (o.d < T.near && o.s > T.from && o.s < T.to) tapper = k;
      });
    if (tapper >= 0) {
      p.tapT += dt;
      if (p.tapT >= T.need) {
        if (!(p.hot > 0)) {
          sfx('overheat');
          pfxNet('burst', p.x, p.y, 0.8, '#ffffff');
        }
        p.hot = bastDuo() ? T.hot : T.hotSolo;
        p.tapBy = tapper; // wer gerade im Strahl steckt (für die Blitze beim Zeichnen)
      }
    } else {
      p.tapT = Math.max(0, p.tapT - dt * 2);
      if (p.hot > 0) {
        p.hot -= dt;
        if (p.hot <= 0) {
          // Abgekühlt: Panzer zu, Schaden heilt aus
          p.hot = 0;
          p.hp = p.max;
          p.tapBy = -1;
          sfx('shieldUp');
        }
      }
    }
    p.shut = p.hot > 0 ? 0 : 1;
    // Kalte Pylone schießen auf den nächsten Piloten, heiße sind überlastet und schweigen
    p.fire -= dt;
    if (p.fire <= 0) {
      p.fire = (R(BAST.pylFire[0], BAST.pylFire[1]) / Math.min(1.6, G.D)) * rageK(b);
      if (!(p.hot > 0) && b.melt <= 0) aim(p, 0);
    }
  }
}

/** Schildhälften und Kernschmelze: Zeitbalken, Wiederaufbau, Pylone kehren zurück. */
function bastShieldUpd(b, dt) {
  if (b.melt > 0) {
    b.melt -= dt;
    gauge(b, b.melt);
    if (b.melt <= 0) {
      b.melt = 0;
      b.shield = 1;
      for (const p of b.parts) bastPylonUp(b, p);
      sfx('shieldUp');
      ring(b.x, b.y, 10, 105, b.t); // Schild baut sich mit einem Ring wieder auf
    }
    return;
  }
  let open = 0;
  for (const p of b.parts) {
    if (b.blow[p.i] <= 0) {
      // Pylon ohne gesprengte Hälfte (z. B. zu zweit vom eigenen Stromleiter zerschossen) kehrt bald zurück
      if (!p.alive && (p.re -= dt) <= 0) bastPylonUp(b, p);
      continue;
    }
    b.blow[p.i] -= dt;
    open = Math.max(open, b.blow[p.i]);
    if (b.blow[p.i] <= 0) {
      // Die Hälfte schließt sich wieder, ihr Pylon fährt neu hoch
      b.blow[p.i] = 0;
      bastPylonUp(b, p);
      sfx('shieldUp');
    }
  }
  if (open > 0) gauge(b, open);
}

/**
 * Ein Pylon ist zerstört (Haken destroyPart in js/boss.js; nur heiße Pylone nehmen Schaden): Der Rückschlag sprengt
 * die Schildhälfte auf seiner Seite; sind beide Hälften offen, schmilzt der Kern.
 */
function bastPartDown(b, p, by) {
  if (p.k != 'pylon') return;
  p.hot = 0;
  p.shut = 1;
  b.blow[p.i] = bastDuo() ? BAST.pair : BAST.pairSolo;
  b.pulse.push({ i: p.i, t: 0 });
  sfx('shieldDown');
  addShake(3);
  pfxNet('burst', p.x + (b.x - p.x) * 0.5, p.y + (b.y - p.y) * 0.5, 1, '#ffe14a');
  if (b.blow[0] > 0 && b.blow[1] > 0) bastMelt(b);
}

/** Kernschmelze: Schild bricht ganz, Linse offen, voller Schaden. */
function bastMelt(b) {
  b.melt = BAST.melt * (bastDuo() ? 1 : BAST.meltSolo);
  b.blow = [0, 0];
  b.shield = 0;
  for (const p of b.parts) {
    p.alive = 0;
    p.hot = 0;
    p.tapT = 0;
    p.shut = 1;
  }
  addShake(5);
  sfx('open');
  sfx('shieldDown');
  pfxNet('burst', b.x, b.y, 2, '#ffe14a');
  b.atk = Math.max(b.atk, 1.2);
}

/* ---------- Angriffe ---------- */

/** Salven auf den Markierten (Schuss für Schuss), dazu reihum die Sonderangriffe der Phase. */
function bastAttack(b, dt) {
  const S = BAST.salvo;
  b.atk -= dt;
  if (b.atk <= 0) {
    b.atk = S.every[b.st] * (b.solo ? S.soloK : 1) * (b.melt > 0 ? 1.4 : 1);
    b.burst = S.n[b.st];
    b.bt = 0;
    if (b.shield && Math.random() < S.ring[b.st]) ring(b.x, b.y, b.st == 3 ? 14 : 10, 110, b.t);
  }
  if (b.burst > 0) {
    b.bt -= dt;
    if (b.bt <= 0) {
      b.bt = S.dt;
      b.burst--;
      const t = lockTarget(b);
      eShot(b.x, b.y + 44, Math.atan2(t.y - b.y - 44, t.x - b.x), ebs() + 80);
    }
  }
  // Sonderangriffe erst ab Phase 2, nicht während der Kernschmelze (dann soll man in Ruhe auf die Linse schießen)
  if (b.st < 2 || b.melt > 0) return;
  b.sp -= dt;
  if (b.sp > 0) return;
  b.sp = BAST.cycle[b.st] / Math.min(1.6, G.D);
  const seqs = [null, null, ['mortar', 'fence', 'mortar', 'mortar'], ['sweep', 'mortar', 'fence', 'mortar', 'mortar']];
  let m = seqs[b.st][b.seq++ % seqs[b.st].length];
  if ((m == 'fence' && b.fen) || (m == 'sweep' && b.swp)) m = 'mortar';
  // Ist schon eine Schildhälfte gesprengt, nichts, was die Piloten quer übers Feld treibt: das Fenster soll fair bleiben
  if (b.blow[0] > 0 || b.blow[1] > 0) m = 'mortar';
  nextLock(b);
  const t = lockTarget(b);
  if (m == 'mortar') {
    // Ein Einschlag nah am Gejagten (Phase 3: zwei), einer irgendwo im unteren Feld
    const M = BAST.mortar;
    for (let j = 0; j < (b.st == 3 ? 2 : 1); j++)
      b.mor.push({ x: clamp(t.x + R(-M.spread, M.spread), 40, W - 40), y: clamp(t.y + R(-M.spread, M.spread), 260, H - 30), t: 0 });
    b.mor.push({ x: R(80, W - 80), y: R(330, H - 40), t: 0 });
    sfx('warn');
  }
  if (m == 'fence') {
    const F = BAST.fence;
    b.fen = { y: b.y + F.dy, gx: clamp(t.x + R(-F.reach, F.reach), F.gap + 90, W - F.gap - 90), t: 0, hit: [0, 0] };
    sfx('charge');
  }
  if (m == 'sweep') {
    // Schwenk von der einen Seite zur anderen, der Gejagte liegt etwa in der Mitte der Bahn
    const K = BAST.sweep,
      mid = clamp(Math.atan2(t.y - b.y, t.x - b.x), Math.PI / 2 - 0.5, Math.PI / 2 + 0.5),
      s = t.x < b.x ? -1 : 1;
    b.swp = { a0: mid - s * K.arc, a1: mid + s * K.arc, t: 0, hit: [0, 0] };
    sfx('charge');
  }
}

/** Aktueller Winkel des Dauerstrahls (vor dem Schwenk steht er am Anfang). */
function bastSweepAng(w, t = w.t) {
  const K = BAST.sweep,
    k = clamp((t - K.warn) / K.t, 0, 1),
    e = k * k * (3 - 2 * k); // weich an- und auslaufen
  return w.a0 + (w.a1 - w.a0) * e;
}

/** Abstand eines Punkts zum Dauerstrahl (nur zwischen Schildring und Reichweite len), sonst unendlich. */
function bastSweepDist(b, a, x, y) {
  const dx = Math.cos(a),
    dy = Math.sin(a),
    s = (x - b.x) * dx + (y - b.y) * dy;
  if (s < BOSS_CFG.bastion.ringOut || s > BAST.sweep.len) return 1e9;
  return Math.abs((x - b.x) * dy - (y - b.y) * dx);
}

/** Mörser, Laserzaun und Dauerstrahl: Zeit, Einschlag, Schaden (läuft auch beim Aufbäumen weiter, bis sie vorbei sind). */
function bastSpecialsUpd(b, dt) {
  const M = BAST.mortar;
  for (const m of b.mor) {
    const before = m.t;
    m.t += dt;
    if (before < M.warn && m.t >= M.warn) {
      sfx('boom');
      pfxNet('burst', m.x, m.y, 1, '#ff6a3a');
      for (const p of G.players) if (alive(p) && Math.hypot(p.x - m.x, p.y - m.y) < M.r) hurt(p, M.dmg);
    }
  }
  b.mor = b.mor.filter(m => m.t < M.warn + 0.35);

  const f = b.fen,
    F = BAST.fence;
  if (f) {
    f.t += dt;
    if (f.t > F.warn) {
      if (f.t - dt <= F.warn) sfx('laser');
      f.y += F.v * dt;
      G.players.forEach((p, i) => {
        if (!f.hit[i] && alive(p) && Math.abs(p.y - f.y) < 9 && Math.abs(p.x - f.gx) > F.gap) {
          f.hit[i] = 1;
          hurt(p, F.dmg);
        }
      });
      if (f.y > H + 20) b.fen = null;
    }
  }

  const w = b.swp,
    K = BAST.sweep;
  if (w) {
    w.t += dt;
    if (w.t > K.warn) {
      if (w.t - dt <= K.warn) {
        sfx('laser');
        addShake(3);
      }
      const a = bastSweepAng(w);
      G.players.forEach((p, i) => {
        if (!w.hit[i] && alive(p) && bastSweepDist(b, a, p.x, p.y) < K.w + 8) {
          w.hit[i] = 1;
          hurt(p, K.dmg);
        }
      });
    }
    if (w.t > K.warn + K.t + 0.2) b.swp = null;
  }
}

/* ---------- Treffer ---------- */

/**
 * Treffer auf Bastion-7 (Pylone behandelt vorher bossHit in js/boss.js über b.parts):
 * Schildring (Lücke und gesprengte Hälften lassen durch), Kern (Kernschmelze voll, sonst nur durch die Lücke
 * und gedämpft), gepanzerter Rumpf.
 */
function bastHit(b, bl) {
  const C = BOSS_CFG.bastion,
    d = Math.hypot(bl.x - b.x, bl.y - b.y);
  if (b.shield && d > C.ringIn && d < C.ringOut) {
    const a = Math.atan2(bl.y - b.y, bl.x - b.x),
      side = Math.cos(a) < 0 ? 0 : 1;
    let r = a - b.spin;
    r = Math.atan2(Math.sin(r), Math.cos(r)); // Winkelabstand zur Lückenmitte, auf -π..π
    if (Math.abs(r) > C.gap && !bastBlown(b, side)) {
      clink(bl);
      return 1;
    }
    bl.gap = 1;
  }
  if (d < b.r + 4) {
    if (b.surge > 0 || (b.shield && !bl.gap)) {
      clink(bl);
      return 1;
    }
    bastDamage(b, bl.d * (b.melt > 0 ? 1 : diffChip(C.gapDamage)), bl.o); // alter Weg × Stufe (js/diff.js)
    b.flash = 0.05;
    sfx('hit', 0, 0, bl.x);
    pfxNet('bhit', bl.x, bl.y);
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

/** Schaden mit Phasenschwelle: Die Energie bleibt an der Schwelle stehen, sie bäumt sich auf und wechselt die Phase. */
function bastDamage(b, d, by) {
  const gate = bastGate(b);
  b.hp -= d;
  if (gate && b.hp <= gate) {
    b.hp = gate;
    b.st++;
    bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
    b.surge = BAST.surge;
    b.melt = 0;
    b.blow = [0, 0];
    b.shield = 1;
    b.seq = 0;
    for (const p of b.parts) bastPylonUp(b, p);
    addShake(6);
    sfx('bossRage');
    pfxNet('burst', b.x, b.y, 2, b.st == 3 ? '#ff3b30' : '#ffb02e');
    return;
  }
  if (b.hp <= 0) bossDie(b, by);
}

/* ---------- Zeichnen (ändert keinen Zustand) ---------- */

/** Schienen, Strahlen, Pylone, Rumpf, Linse, Schildring, Rückschläge, Sonderangriffe, Zielmarkierung. */
function bastDraw(b) {
  const C = BOSS_CFG.bastion,
    fl = b.flash > 0 || rageBlink(b),
    extra = !BSHOW.pass && !b.dying; // Schatten, Leuchtüberzug und Abgang zeigen nur den Rumpf
  if (extra) bastDrawRig(b);
  spr(SP.bossM, b.x, b.y, { sh: 12, fl });
  drawBastionMech(b, lx(b.x), lx(b.y));
  spr(SP.lens, b.x, b.y);
  if (!extra) return;
  const X = lx(b.x),
    Y = lx(b.y);
  if (b.melt > 0) {
    // Kernschmelze: Linse weißgelb, Ringe pulsen aus dem Kern (Formen tragen auch bei "Klassisch")
    const r = 12 + ((tt * 30) % 16);
    gxCircle(X, Y, 11, '#ffe14a', 0.85);
    gxCircle(X, Y, 6, '#ffffff', 0.95);
    gxRing(X, Y, r, r, '#ffe14a', 0.85);
    gxGlow(X, Y, 34, '#ffe14a', 0.55);
  } else {
    gxGlow(X, Y, 20, '#ff3b30', 0.45 + 0.15 * Math.sin(tt * 5));
    if (((tt * 6) | 0) % 3 == 0) gxRect(X - 1, Y - 1, 3, 3, '#ffd0a0');
  }
  bastDrawShield(b, (C.ringIn + C.ringOut) / 4);
  if (b.surge > 0) {
    const r = 40 + (1 - b.surge / BAST.surge) * 50;
    gxRing(X, Y, r, r * 0.85, b.st == 3 ? '#ff3b30' : '#ffb02e', b.surge / BAST.surge);
  }
  bastDrawSpecials(b);
  reticle(lockTarget(b), ((tt * 4) | 0) % 2 ? '#ff3b30' : '#ffb02e');
}

/**
 * Schienen, Energiestrahlen und Pylone. Kalter Strahl: dünn und cyan. Pilot im Strahl: weiße Blitze in sein Schiff.
 * Heißer Pylon: weiß glühend mit gelbem Ring, der mit der Glutzeit schrumpft. Rückschlag: gelbe Kugel den Strahl hinauf.
 */
function bastDrawRig(b) {
  const C = BOSS_CFG.bastion;
  for (const s of [0, 1]) {
    const x = lx(s ? W - C.railX : C.railX);
    gxRect(x - 3, lx(180), 7, lx(440), '#1d2430');
    for (let y = lx(180); y < lx(620); y += 6) gxRect(x - 3, y, 7, 1, '#3d4859');
  }
  for (const p of b.parts) {
    const X = lx(p.x),
      Y = lx(p.y),
      bx = lx(b.x),
      by = lx(b.y);
    if (p.alive) {
      const live = b.shield && !bastBlown(b, p.i);
      if (live) {
        if (p.tapT > 0) {
          // Kurzschluss: Strahl weiß, Blitze springen in das Schiff im Strahl
          gxLine(X, Y, bx, by, 1.5, '#ffffff', 0.9);
          gxGlowLine(X, Y, bx, by, 8, '#bfefff', 0.5);
          for (const k of G.players)
            if (alive(k)) {
              const o = bastBeamPos(b, p, k.x, k.y);
              if (o.d < BAST.tap.near && o.s > BAST.tap.from && o.s < BAST.tap.to) {
                const [ax, ay] = bastBeamAt(b, p, o.s);
                drawZigzag(lx(ax), lx(ay), lx(k.x), lx(k.y), 5, '#bfefff');
                gxRing(lx(k.x), lx(k.y), 9, 9, '#ffffff', 0.7);
              }
            }
        } else if (p.hot > 0) {
          gxLine(X, Y, bx, by, 1, '#ffe8a0', 0.8);
          gxGlowLine(X, Y, bx, by, 6, '#ffe14a', 0.35);
        } else if (((tt * 20) | 0) % 3) {
          gxLine(X + 0.5, Y + 0.5, bx + 0.5, by + 0.5, 1, '#7fd8ff', 0.45);
          gxGlowLine(X, Y, bx, by, 6, '#7fd8ff', 0.35);
        }
      }
      spr(SP.pylon, p.x, p.y, { fl: p.flash > 0 || (p.hot > 0 && ((tt * 10) | 0) % 2), sh: 5 });
      if (p.hot > 0) {
        // Glut: weißer Kern, gelber Ring schrumpft mit der Restzeit (ohne Licht gut erkennbar)
        const T = bastDuo() ? BAST.tap.hot : BAST.tap.hotSolo,
          k = clamp(p.hot / T, 0, 1);
        gxRect(X - 3, Y - 5, 6, 10, '#ffffff', 0.85);
        gxRing(X, Y, 10 + 8 * k, 10 + 8 * k, '#ffe14a', 0.95);
        gxRing(X, Y, 9 + 8 * k, 9 + 8 * k, '#ffffff', 0.5);
        gxGlow(X, Y, 24, '#ffe14a', 0.6);
      } else gxGlow(X, Y, 14, '#38e8ff', 0.45);
    } else {
      // Zerstörter Pylon: abgedunkelt, sprüht Funken (Funken und Rauch kommen aus js/particles.js)
      const s = SP.pylon,
        sx = X - (s.w >> 1),
        sy = Y - (s.h >> 1);
      spr(s, p.x, p.y);
      gxImg(s.sh, sx, sy);
      gxImg(s.sh, sx, sy);
    }
  }
  // Rückschlag: gelbe Kugel saust den (alten) Strahl hinauf zur Bastion
  for (const q of b.pulse) {
    const p = b.parts[q.i],
      k = clamp(q.t / 0.4, 0, 1),
      [x, y] = bastBeamAt(b, p, k);
    gxLine(lx(p.x), lx(p.y), lx(x), lx(y), 2, '#ffe14a', 0.8 * (1 - q.t / 0.6));
    gxCircle(lx(x), lx(y), 4, '#ffffff', 0.95);
    gxGlow(lx(x), lx(y), 16, '#ffe14a', 0.8);
  }
}

/** Schildring aus feinen Pixeln mit heller Kante an der Lücke; gesprengte Hälfte nur als Funkenreste. */
function bastDrawShield(b, rr) {
  const cx = lx(b.x),
    cy = lx(b.y),
    gap = BOSS_CFG.bastion.gap,
    q = 1 / PXS; // ein feines Pixel
  if (!b.shield) {
    for (let k = 0; k < 12; k++) {
      const a = R(0, TAU);
      gxRect(snap(cx + Math.cos(a) * rr), snap(cy + Math.sin(a) * rr), q, q, '#0f6680');
    }
    return;
  }
  for (let a = 0; a < TAU; a += 0.015) {
    const side = Math.cos(a) < 0 ? 0 : 1;
    if (bastBlown(b, side)) {
      // Gesprengte Hälfte: vereinzelte gelbe Reste
      if (hash((a * 100) | 0, (tt * 8) | 0) < 0.06)
        gxRect(snap(cx + Math.cos(a) * rr), snap(cy + Math.sin(a) * rr), 2 * q, 2 * q, '#ffe14a');
      continue;
    }
    let r = a - b.spin;
    r = Math.atan2(Math.sin(r), Math.cos(r));
    if (Math.abs(r) < gap) continue;
    const edge = Math.abs(r) < gap + 0.07;
    gxRect(
      snap(cx + Math.cos(a) * rr),
      snap(cy + Math.sin(a) * rr),
      2 * q,
      2 * q,
      edge ? '#ffffff' : ((a * 20 + tt * 12) | 0) % 3 ? '#2fb4d6' : '#9cf0ff'
    );
    if (!edge && ((a * 7) | 0) % 2 == 0)
      gxRect(snap(cx + Math.cos(a) * (rr - 2)), snap(cy + Math.sin(a) * (rr - 2)), q, q, '#0f668088');
  }
  gxGlow(cx, cy, rr + 14, '#2fb4d6', 0.18);
  for (const s of [-1, 1]) {
    const a = b.spin + s * (gap + 0.03);
    if (bastBlown(b, Math.cos(a) < 0 ? 0 : 1)) continue;
    gxGlow(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 9, '#e0fbff', 0.7);
  }
}

/** Mörser-Zielkreise, Laserzaun mit Pfosten an der Lücke, Warnlinie und Dauerstrahl. */
function bastDrawSpecials(b) {
  const M = BAST.mortar;
  for (const m of b.mor) {
    const X = lx(m.x),
      Y = lx(m.y),
      r = lx(M.r);
    if (m.t < M.warn) {
      // Roter Zielkreis, innen ein schrumpfender Ring bis zum Einschlag
      const k = m.t / M.warn;
      gxRing(X, Y, r, r * 0.8, '#ff3b30', 0.5 + 0.4 * k);
      gxRing(X, Y, r * (1 - k), r * 0.8 * (1 - k), '#ffb02e', 0.9);
      gxRect(X - 3, Y, 7, 1, '#ff3b30', 0.9);
      gxRect(X, Y - 3, 1, 7, '#ff3b30', 0.9);
    } else {
      const k = (m.t - M.warn) / 0.35;
      gxCircle(X, Y, r * (0.6 + 0.4 * k), '#ffb02e', 0.5 * (1 - k));
      gxGlow(X, Y, r * 1.4, '#ff6a3a', 0.7 * (1 - k));
    }
  }
  const f = b.fen,
    F = BAST.fence;
  if (f) {
    const x0 = 0,
      x1 = LW, // über die ganze Breite: außen herum gibt es keinen Weg
      gl = lx(f.gx - F.gap),
      gr = lx(f.gx + F.gap),
      y = lx(f.y),
      warn = f.t < F.warn,
      on = ((tt * 14) | 0) % 2;
    for (const [a, c] of [
      [x0, gl],
      [gr, x1]
    ]) {
      if (warn) {
        for (let x = a; x < c; x += 6) if ((x / 6 + on) % 2 < 1) gxRect(x, y, 3, 1, '#ff3b30', 0.7);
      } else {
        gxRect(a, y - 1, c - a, 2, '#ff3b30', 0.95);
        gxRect(a, y, c - a, 1, '#ffd0c0', 0.95);
        gxGlowLine(a, y, c, y, 6, '#ff3b30', 0.45);
      }
    }
    // Pfosten an der Lücke: hell und durchgehend sichtbar
    for (const x of [gl, gr]) {
      gxRect(x - 1, y - 4, 2, 9, '#ffffff', 0.95);
      gxGlow(x, y, 8, '#ffffff', 0.5);
    }
  }
  const w = b.swp,
    K = BAST.sweep;
  if (w) {
    const X = lx(b.x),
      Y = lx(b.y),
      len = lx(K.len);
    if (w.t < K.warn) {
      // Warnung: gestrichelte Linie am Startwinkel und ein Bogen, der die Schwenkbahn zeigt
      const k = w.t / K.warn;
      for (let s = lx(BOSS_CFG.bastion.ringOut); s < len; s += 8)
        if ((s / 8 + ((tt * 10) | 0)) % 2 < 1) gxRect(X + Math.cos(w.a0) * s - 1, Y + Math.sin(w.a0) * s - 1, 2, 2, '#ff3b30', 0.5 + k * 0.5);
      for (let j = 0; j <= 16; j++) {
        const a = w.a0 + ((w.a1 - w.a0) * j) / 16;
        gxRect(X + Math.cos(a) * 90 - 0.5, Y + Math.sin(a) * 90 - 0.5, 1.5, 1.5, '#ffb02e', 0.6);
      }
    } else if (w.t < K.warn + K.t) {
      const a = bastSweepAng(w),
        s0 = lx(BOSS_CFG.bastion.ringOut),
        ex = X + Math.cos(a) * len,
        ey = Y + Math.sin(a) * len,
        sx = X + Math.cos(a) * s0,
        sy = Y + Math.sin(a) * s0,
        wd = lx(K.w) * 2;
      gxLine(sx, sy, ex, ey, wd, '#5a0808', 0.85);
      gxLine(sx, sy, ex, ey, wd * 0.45, '#ffd0c0', 0.95);
      gxGlowLine(sx, sy, ex, ey, wd * 1.5, '#ff3b30', 0.6);
      gxGlow(sx, sy, 14, '#ffffff', 0.7);
    }
  }
}

/* ---------- Anbindung ---------- */

BOSS_EXT.bastion = {
  mk: bastMk,
  upd: bastUpd,
  hit: bastHit,
  draw: bastDraw,
  partDown: bastPartDown,
  /** Verwundbare Stellen für Suchsporen und Bot: heiße Pylone kommen aus parts, dazu der offene Kern. */
  targets(b, t) {
    if (b.melt > 0 && b.surge <= 0) t.push(b);
  },
  /** Rammen: der Rumpf mit den Klammerbeinen. */
  touch: (b, p, hit) => hit(b.x, b.y, 72)
};

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Ziel des Bots im Kampf gegen Bastion-7, oder null. Kernschmelze: unter den Kern. Sonst Kurzschluss am Pylon,
 * dessen Hälfte noch steht (der tiefere zuerst): zu zweit Pilot 0 in den Strahl, Pilot 1 unter den Pylon;
 * allein erst in den Strahl, dann, solange er glüht, darunter. BAL_NOCOOP=1 (window.BAST_BOT_OLD): nur alter Weg.
 */
function bastBotGoal(p) {
  const b = G.boss;
  if (!b || b.k != 'bastion' || b.dying || b.intro > 0) return null;
  const low = H - 90,
    duo = bastDuo(),
    off = duo ? (p.i ? 26 : -26) : 0;
  // Laserzaun über dem Piloten: in die Lücke
  const f = b.fen;
  if (f && f.y < p.y + 20) return [f.gx + off * 0.6, p.y];
  // Dauerstrahl: nach ganz unten, außer Reichweite
  if (b.swp && Math.hypot(p.x - b.x, p.y - b.y) < BAST.sweep.len + 60) return [p.x, H - 25];
  if (b.surge > 0) return [b.x + (p.i ? 160 : -160), low];
  if (b.melt > 0 || window.BAST_BOT_OLD) return [b.x + off, low];
  const free = b.parts.filter(q => q.alive && !bastBlown(b, q.i));
  if (!free.length) return [b.x + off, low];
  // Der Bot bleibt bei einem Pylon, bis dessen Hälfte gesprengt ist (sonst pendelt er zwischen den Seiten hin und
  // her, weil die Pylone gegenläufig fahren). Neu gewählt wird der Pylon, der dem Schützen am nächsten ist.
  const shooter = duo ? G.players[1] : p,
    hot = free.find(q => q.hot > 0);
  let py = hot || free.find(q => q.i === window.BAST_BOT_PICK);
  if (!py) py = free.slice().sort((a, c) => Math.abs(a.x - shooter.x) - Math.abs(c.x - shooter.x))[0];
  window.BAST_BOT_PICK = py.i;
  const under = [py.x + (py.i ? -4 : 4), Math.min(H - 40, py.y + 120)],
    // Nächster Punkt im erlaubten Strahlabschnitt (nicht zu nah am Rumpf, sonst rammt der Bot die Bastion)
    beam = bastBeamAt(b, py, clamp(bastBeamPos(b, py, p.x, p.y).s, BAST.tap.from + 0.08, 0.72));
  if (duo) return p.i == 0 ? beam : under;
  return py.hot > 0 ? under : beam;
}

/** Gefahren für den Bot: Mörserkreise, Laserzaun außerhalb der Lücke, Bahn des Dauerstrahls. */
function bastBotDanger(x, y) {
  const b = G.boss;
  if (!b || b.k != 'bastion' || b.dying) return 0;
  let d = 0;
  const M = BAST.mortar;
  for (const m of b.mor) if (m.t > M.warn * 0.3 && m.t < M.warn + 0.1 && Math.hypot(x - m.x, y - m.y) < M.r + 22) d += 4e5;
  const f = b.fen,
    F = BAST.fence;
  if (f && f.t > F.warn * 0.4 && y > f.y - 14 && y < f.y + 70 && Math.abs(x - f.gx) > F.gap - 22) d += 4e5;
  const w = b.swp;
  if (w && w.t > BAST.sweep.warn * 0.4)
    for (const dt of [0, 0.25, 0.5])
      if (bastSweepDist(b, bastSweepAng(w, w.t + dt), x, y) < BAST.sweep.w + 30) d += 4e5;
  return d;
}

SEC_EXT.push({ botGoal: bastBotGoal, botDanger: bastBotDanger });
