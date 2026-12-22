/* Biostorm · Obsidiankoloss (Endboss der Vorläufergruft, LV 10), ab v0.6.26 "Faustfalle"

   Vorher kannte er nur ein Muster (vier Runensteine in gezeigter Folge treffen, dann war das Gesicht offen) und
   wurde nicht stärker. Jetzt kämpft er in drei Phasen nach seiner Energie:
   1. Wache (bis OBS.st2): Einzelne Faustschläge auf einen Piloten, Augensalven, Runenringe mit Lücke.
   2. Beben (bis OBS.st3): Doppelschlag (beide Fäuste kurz nacheinander), jeder Aufprall wirft zusätzlich einen
      Splitterring, dessen Lücke zum Gejagten zeigt (stehen bleiben, nicht fliehen).
   3. Zerfall: Er sinkt tiefer, Fegeschlag quer übers Feld nach einer blinkenden Warnlinie, gebannte Fäuste speien
      Splitter, die Ringe kommen dichter.
   Koop-Zug Faustfalle (Pflicht): Nach jedem Schlag steckt die Faust kurz im Boden, ihre Knöchelrune glüht. Treffer
   auf die Rune brechen sie, Grabbinden schnüren die Faust fest (gebannt). Sind beide Fäuste zugleich gebannt, reißt
   es ihn auf die Knie, die Maske bricht und der Kern liegt offen (voller Schaden).
   Zu zweit sind es Köder und Schütze: Die Faust jagt einen Piloten (b.hands[].by), nur der andere kann ihre Rune
   brechen (die Rune glüht in seiner Farbe). Gebannt hält sie nur kurz (OBS.bind), die zweite Faust jagt sofort den
   Schützen, die Rollen tauschen.
   Allein (Ersatz, genauso Pflicht) bricht man die Rune selbst, die gebannte Faust bleibt lange gefesselt
   (OBS.bindSolo), Zeit genug, die zweite Faust zu locken.
   Ohne den Zug kratzen Schüsse auf die geschlossene Maske nur Splitter ab (OBS.chip): sehr zäh.
   An jeder Phasenschwelle wird die Energie festgehalten: Er brüllt, die Fäuste reißen sich los, dann beginnt die
   nächste Phase. So überspringt man keine Phase.

   Alles liegt in G.boss (geht mit jedem Snapshot an den Gast, nur der Gastgeber rechnet): st Phase, sg Restzeit des
   Brüllens, open Restzeit des offenen Kerns, dy Absinken (Zerfall, Knien), hands die Fäuste { i Seite, st Zustand,
   x, y, t, tx/ty Ziel, by gejagter Pilot (Index, -1 = allein), cr Bruch der Rune 0..1, bt Restzeit gebannt, nf
   Fehlschuss-Blitzen, sp Takt der Splitter }, rg/rgT/rgA laufende Runenringe.
   Die Optik (Sprites obsBody/obsHand/obsFace/obsStone in js/relicart.js, Boss-Bühne BOSS_SHOW.obsid in
   js/relic.js) bleibt. Globale Namen mit obs/OBS_ (obsid ist der Boss-Schlüssel).
   Anbindung über BOSS_EXT.obsid (js/boss.js), Bot-Haken über SEC_EXT (botGoal, botDanger, botFire; tools/balance.mjs). */

/* ---------- Werte ---------- */

/**
 * Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * restY Ruhehöhe, low3 so viel tiefer schwebt er im Zerfall, knee so tief sinkt er auf die Knie (offen), sway/swaySp
 * Schwenken, hp Grundenergie (× Schwierigkeit, allein × soloHp), st2/st3 Anteil der Energie, ab dem Phase 2 bzw. 3
 * beginnt, surge so lange brüllt er an der Schwelle, atk Pause zwischen zwei Angriffen je Phase.
 * Leib und Kern: stones Lage der vier Runensteine (Schmuck, zeigen die gebannten Seiten), faceY/faceR Gesicht,
 * bodyW/bodyH halbe Größe des Rumpfs (Abpraller), hand Ruhelage der Fäuste, handR Trefferradius einer Faust,
 * open offen zu zweit / openSolo allein, dmg Schadensfaktor offen, chip Anteil für Schüsse auf die geschlossene Maske.
 * Faustschlag (slam): warn Vorwarnung (Faust folgt dem Ziel bis warn × follow, dann steht die Stelle), v Fallgeschw.,
 *   w halbe Breite der Fallspalte, r Radius des Aufpralls, dmg Schaden, top/bottom erlaubte Höhen der Aufprallstelle,
 *   quick Vorlauf, wenn eine Faust schon gebannt ist (die zweite jagt sofort), lag Versatz beim Doppelschlag.
 * Faustfalle: stuck so lange steckt die Faust je Phase (allein × stuckSolo), runeDy/runeR Lage und Radius der
 *   Knöchelrune (unten an der Faust, also von unten treffbar), crack so viel Schaden bricht sie (fest, ohne
 *   Schwierigkeitsstufe), bind gebannt zu zweit, bindSolo allein.
 * Angriffe: eyes Augensalve (n je Auge, fan Fächer), ring Runenringe (n Kugeln, gap halbe Lücke in rad, v × ebs,
 *   k Ringe je Folge, dt Abstand), quake Splitterring beim Aufprall ab Phase 2 (n, gap, v), sweep Fegeschlag
 *   (warn, v Tempo quer, w halbe Höhe des Bandes, dmg), spit Splitter aus gebannten Fäusten in Phase 3 (dt, n, v).
 */
const OBS = {
  restY: 170,
  low3: 40,
  knee: 34,
  sway: 110,
  swaySp: [0, 0.25, 0.28, 0.32],
  hp: 420,
  soloHp: 0.74,
  st2: 0.6,
  st3: 0.25,
  surge: 1.8,
  atk: [0, 2.3, 2.1, 1.9],
  stones: [
    [-96, -30],
    [-52, 34],
    [52, 34],
    [96, -30]
  ],
  faceY: -46,
  faceR: 24,
  bodyW: 104,
  bodyH: 74,
  hand: [150, 50],
  handR: 30,
  open: 5,
  openSolo: 6,
  dmg: 1,
  chip: 0.06,
  slam: { warn: 1.0, follow: 0.6, v: 900, w: 34, r: 62, dmg: 26, top: 300, bottom: 490, quick: 0.25, lag: 0.55 },
  stuck: [0, 3.4, 3.0, 2.6],
  stuckSolo: 1.3,
  runeDy: 16,
  runeR: 17,
  crack: 9,
  bind: 5,
  bindSolo: 7,
  eyes: { n: 3, fan: 0.16, v: 0.95 },
  ring: { n: 16, gap: 0.42, v: 0.7, k: 3, dt: 0.6 },
  quake: { n: 12, gap: 0.55, v: 0.6 },
  sweep: { warn: 1.1, v: 620, w: 30, dmg: 26 },
  spit: { dt: 1.5, n: 3, v: 0.75 }
};
// Energie, Höhe und Solo-Faktor liest mkBossBody (js/boss.js) wie bei allen Bossen aus BOSS_CFG
BOSS_CFG.obsid = OBS;

/** Pilotenfarben (Rune zeigt zu zweit, wer sie brechen darf): Pilot 1 Cyan, Pilot 2 Bernstein wie im HUD.
 * Allein glüht die Rune orange (OBS_RUNE). */
const OBS_PCOL = ['#3ad0ff', '#ffb43a'],
  OBS_RUNE = '#ff8a3a';

/* ---------- Kleine Helfer ---------- */

/** Spielen gerade zwei lebende Piloten? Nur dann gilt Köder und Schütze, sonst die Solo-Regeln. */
const obsDuo = b => !b.solo && G.players.filter(alive).length > 1;

/** Bildposition des Runensteins i am Leib (Schmuck). */
const obsStone = (b, i) => [b.x + OBS.stones[i][0], b.y + OBS.stones[i][1]];

/** Ruhelage der Faust h neben dem Leib. */
const obsHome = (b, h) => [b.x + (h.i ? OBS.hand[0] : -OBS.hand[0]), b.y + OBS.hand[1]];

/** Lage der Knöchelrune einer Faust (an ihrer Unterseite). */
const obsRune = h => [h.x, h.y + OBS.runeDy];

/** Steckt die Faust im Boden (Rune offen) bzw. ist sie gebannt? */
const obsStuck = h => h.st == 'stuck';
const obsBound = h => h.st == 'bound';

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function obsGate(b) {
  if (b.st == 1) return b.max * OBS.st2;
  if (b.st == 2) return b.max * OBS.st3;
  return 0;
}

/**
 * Schaden am Kern: hält die Energie an der Schwelle der nächsten Phase fest. Erreicht er sie, brüllt er und die
 * Phase wechselt. flash = 0 für Splitter an der Maske (sonst blinkt der ganze Leib bei jedem Schuss).
 */
function obsDamage(b, amt, by, flash = 1) {
  const gate = obsGate(b);
  b.hp = Math.max(gate, b.hp - amt);
  if (flash) b.flash = 0.05;
  if (b.hp <= 0) return bossDie(b, by);
  if (gate && b.hp <= gate) obsSurge(b);
}

/** Faust h löst sich (aus dem Boden oder aus den Binden) und kehrt zurück. */
function obsFree(h) {
  Object.assign(h, { st: 'back', t: 0, cr: 0, bt: 0 });
}

/** Phasenwechsel: Brüllen, die Fäuste reißen sich los, der Kern schließt sich, laufende Angriffe brechen ab. */
function obsSurge(b) {
  b.st++;
  bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
  b.sg = OBS.surge;
  b.mi = 0;
  b.open = 0;
  b.rg = 0;
  for (const h of b.hands) if (h.st != 'idle') obsFree(h);
  addShake(4);
  sfx(b.st == 3 ? 'bossRage' : 'bossRoar');
  sfx('crumble');
  pfxNet('burst', b.x, b.y, 1.8, RELIC_GLOW);
  // Runenring als Schlag ins Leere: kündigt die neue Phase an
  obsRing(b, b.x, b.y - 10, OBS.ring.n + 4, OBS.ring.v * 0.8, Math.atan2(H - b.y, 0));
  if (b.st == 3) b.rage = 1; // rote Augen und Wut-Leuchten der Boss-Bühne
}

/**
 * Ring aus n Kugeln um (x, y) mit einer Lücke in Richtung gapA (halbe Breite OBS.ring.gap): durch die Lücke
 * kommt man, ohne auszuweichen. v Faktor auf ebs().
 */
function obsRing(b, x, y, n, v, gapA, gap = OBS.ring.gap) {
  for (let j = 0; j < n; j++) {
    const a = gapA + (j / n) * TAU;
    let d = Math.atan2(Math.sin(a - gapA), Math.cos(a - gapA));
    if (Math.abs(d) < gap) continue;
    eShot(x, y, a, ebs() * v);
  }
}

/* ---------- Anlegen und Ablauf ---------- */

BOSS_EXT.obsid = {
  /** Anlegen: Energie, Phase 1, zwei Fäuste in Ruhelage. */
  mk(b) {
    b.hp = b.max = OBS.hp * b.hk;
    b.r = 80;
    b.st = 1;
    b.sg = 0;
    b.mi = 0; // Zähler der Angriffe (Reihenfolge je Phase)
    b.swT = 0; // Schwenkzeit (steht still, solange er kniet)
    b.dy = 0; // Absinken unter die Ruhehöhe (Zerfall, Knien)
    b.open = 0; // Restzeit mit offenem Kern
    b.rg = 0; // noch ausstehende Runenringe der Folge
    b.rgT = 0;
    b.rgA = 0; // Winkel der Lücke des nächsten Rings
    b.hands = [0, 1].map(i => ({ i, st: 'idle', x: W / 2 + (i ? OBS.hand[0] : -OBS.hand[0]), y: 0, t: 0, tx: 0, ty: 0, by: -1, cr: 0, bt: 0, nf: 0, sp: 0, hit: 0 }));
  },

  /** Pro Bild: Schwenken, Fäuste, Falle und offener Kern, Angriffe der Phase. */
  upd(b, dt) {
    // Schwenken; auf den Knien steht er still (das Fenster soll sich lohnen)
    if (!(b.open > 0)) b.swT += dt * OBS.swaySp[b.st];
    b.x = W / 2 + OBS.sway * Math.sin(b.swT);
    // Absinken: im Zerfall tiefer, offen auf den Knien (updBoss zieht ihn sonst zur Ruhehöhe zurück)
    const want = (b.st == 3 ? OBS.low3 : 0) + (b.open > 0 ? OBS.knee : 0);
    b.dy += (want - b.dy) * Math.min(1, dt * (b.open > 0 ? 4 : 1.2));
    b.y = OBS.restY + b.dy;

    for (const h of b.hands) obsUpdHand(b, h, dt);
    obsUpdTrap(b, dt);
    obsUpdRings(b, dt);

    // Brüllen an der Schwelle: unverwundbar, keine neuen Angriffe
    if (b.sg > 0) {
      b.sg -= dt;
      return;
    }
    if (b.open > 0) return; // auf den Knien greift er nicht an (Zeit zum Treffen)
    // Ist eine Faust gebannt, jagt die andere sofort (zu zweit den Schützen: die Rollen tauschen)
    const bound = b.hands.find(obsBound),
      free = b.hands.find(h => h.st == 'idle' || h.st == 'back'); // auch auf dem Rückweg sofort wieder los
    if (bound && free && !b.hands.some(h => h.st == 'lift' || h.st == 'slam')) {
      const p = obsHunt(b, bound.by);
      if (p) obsSlam(b, free, p, -OBS.slam.quick);
    }
    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = OBS.atk[b.st] / Math.min(1.6, G.D);
    obsAttack(b);
  },

  /**
   * Treffer: Knöchelrunen steckender Fäuste (zu zweit nur vom Partner des Gejagten), schwebende Fäuste prallen ab, offen der
   * Kern (Schusskanal von unten), geschlossen splittert die Maske nur (chip), sonst prallt alles am Rumpf ab.
   */
  hit(b, bl) {
    for (const h of b.hands) {
      if (obsStuck(h) && !(b.sg > 0)) {
        const [rx, ry] = obsRune(h);
        if (Math.hypot(bl.x - rx, bl.y - ry) < OBS.runeR + 3) {
          obsRuneHit(b, h, bl);
          return 1;
        }
      }
      // Steckende und gebannte Fäuste liegen am Boden: Schüsse fliegen über sie hinweg (nur die Rune zählt)
      if (!obsStuck(h) && !obsBound(h) && Math.hypot(bl.x - h.x, bl.y - h.y) < OBS.handR) {
        clink(bl);
        return 1;
      }
    }
    const fy = b.y + OBS.faceY,
      df = Math.hypot(bl.x - b.x, bl.y - fy);
    if (!(b.sg > 0) && (df < OBS.faceR || inShotLane(bl, b.x, fy, OBS.faceR))) {
      if (df > OBS.faceR) return 0; // noch unterwegs durch den Schusskanal
      if (b.open > 0) {
        sfx('hit', 0, 0, bl.x);
        pfxNet('bhit', bl.x, bl.y);
        obsDamage(b, bl.d * OBS.dmg, bl.o);
        return 1;
      }
      // Geschlossene Maske: nur Splitter (der Weg ohne Zug)
      clink(bl);
      obsDamage(b, bl.d * diffChip(OBS.chip), bl.o, 0); // alter Weg × Stufe (js/diff.js)
      return 1;
    }
    if (Math.abs(bl.x - b.x) < OBS.bodyW && Math.abs(bl.y - b.y) < OBS.bodyH) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziele für Suchsporen: Runen steckender Fäuste, offen der Kern. */
  targets(b, t) {
    if (b.open > 0) t.push({ x: b.x, y: b.y + OBS.faceY });
    for (const h of b.hands)
      if (obsStuck(h)) {
        const [x, y] = obsRune(h);
        t.push({ x, y });
      }
  },

  /** Berührung: Rumpf und Fäuste (eine gebannte oder steckende Faust ist ein Hindernis, kein Schaden). */
  touch(b, p, hit) {
    if (b.hands.some(h => (h.st == 'idle' || h.st == 'back' || h.st == 'lift') && hit(h.x, h.y, 24))) return true;
    return Math.abs(p.x - b.x) < OBS.bodyW - 10 && Math.abs(p.y - b.y) < OBS.bodyH;
  },

  /** Zeichnen (ändert keinen Zustand, auch für Schatten und Leuchtüberzug der Boss-Bühne). */
  draw(b) {
    obsDraw(b);
  }
};

/* ---------- Faustfalle ---------- */

/**
 * Wen jagt die nächste Faust? Zu zweit den Piloten, der die gebannte Faust NICHT geködert hat (also deren Schützen),
 * sonst den nächsten im Wechsel; allein den einzigen.
 */
function obsHunt(b, notBy) {
  if (obsDuo(b) && notBy >= 0) {
    const p = G.players.find((q, i) => i != notBy && alive(q));
    if (p) return p;
  }
  nextLock(b);
  return lockTarget(b);
}

/** Faust h hebt sich über Pilot p (Vorwarnung), delay > 0 verzögert den Beginn, < 0 kürzt die Warnung. */
function obsSlam(b, h, p, delay = 0) {
  Object.assign(h, {
    st: 'lift',
    t: -Math.max(0, delay) + Math.max(0, -delay),
    tx: clamp(p.x, 60, W - 60),
    ty: clamp(p.y, OBS.slam.top, OBS.slam.bottom),
    by: obsDuo(b) ? G.players.indexOf(p) : -1,
    cr: 0,
    hit: 0
  });
}

/**
 * Knöchelrune getroffen: Zu zweit zählt nur der Partner des Gejagten (der Köder selbst prallt ab und die Rune
 * blitzt rot). Der Bruch wächst mit dem Schaden; voll bannen Grabbinden die Faust.
 */
function obsRuneHit(b, h, bl) {
  const by = coopShooter(bl);
  if (obsDuo(b) && h.by >= 0 && by == h.by) {
    h.nf = 0.15;
    clink(bl);
    return;
  }
  // Feste Bruchmenge ohne Schwierigkeitsstufe: sonst schafft eine schwache Kanone die Rune nicht rechtzeitig
  h.cr = Math.min(1, h.cr + bl.d / OBS.crack);
  pfxNet('burst', bl.x, bl.y, 0.35, RELIC_HOT);
  if (h.cr < 1) {
    sfx('tick');
    return;
  }
  // Gebannt: Grabbinden schnüren die Faust am Boden fest
  h.st = 'bound';
  h.t = 0;
  h.bt = obsDuo(b) ? OBS.bind : OBS.bindSolo;
  h.sp = OBS.spit.dt * 0.6;
  sfx('node');
  sfx('rune');
  pfxNet('burst', h.x, h.y, 1.1, RELIC_GLOW);
}

/**
 * Falle fortschreiben: Sind beide Fäuste gebannt, reißt es ihn auf die Knie und der Kern liegt offen (die Binden
 * halten, bis das Fenster vorbei ist). Danach reißen sich die Fäuste los. Der Zeitbalken zeigt offen die Restzeit,
 * sonst die kürzere Bannzeit.
 */
function obsUpdTrap(b, dt) {
  if (b.open > 0) {
    b.open -= dt;
    gauge(b, b.open);
    if (b.open <= 0) {
      b.open = 0;
      sfx('lock');
      pfxNet('burst', b.x, b.y + OBS.faceY, 1.2, RELIC_GLOW);
      for (const h of b.hands) obsFree(h);
      b.atk = Math.max(b.atk, 0.8);
    }
    return;
  }
  if (b.sg > 0) return;
  const [l, r] = b.hands;
  if (obsBound(l) && obsBound(r)) {
    b.open = obsDuo(b) ? OBS.open : OBS.openSolo;
    b.rg = 0;
    addShake(4);
    sfx('crack');
    sfx('open');
    pfxNet('burst', b.x, b.y + OBS.faceY, 1.8, RELIC_HOT);
    return;
  }
  const bt = Math.max(l.bt, r.bt);
  if (bt > 0) gauge(b, bt);
}

/**
 * Faust h: 'idle' schwebt neben dem Leib, 'lift' folgt dem Ziel über dessen Stelle (Vorwarnung), 'slam' rast hinab
 * (Schaden in der Fallspalte), beim Aufprall Schaden im Umkreis und Splitter, dann 'stuck' (Rune offen), 'bound'
 * (gebannt, Grabbinden), 'back' kehrt zurück. Im Zerfall: 'swarn' fährt an den Rand, 'sweep' fegt quer übers Feld.
 */
function obsUpdHand(b, h, dt) {
  const S = OBS.slam,
    [hx, hy] = obsHome(b, h);
  h.t += dt;
  h.nf = Math.max(0, h.nf - dt);
  if (h.st == 'idle' || h.st == 'back') {
    const k = Math.min(1, dt * (h.st == 'back' ? 3 : 6));
    h.x += (hx - h.x) * k;
    h.y += (hy + Math.sin(b.t * 2 + h.i * 2) * 6 - h.y) * k;
    if (h.st == 'back' && Math.hypot(h.x - hx, h.y - hy) < 8) h.st = 'idle';
  } else if (h.st == 'lift') {
    if (h.t < 0) return;
    // Bis follow × warn folgt die Stelle dem Gejagten, dann steht sie (Zeit zum Ausweichen)
    const p = h.by >= 0 ? G.players[h.by] : lockTarget(b);
    if (h.t < S.warn * S.follow && p && alive(p)) {
      h.tx += (clamp(p.x, 60, W - 60) - h.tx) * Math.min(1, dt * 4);
      h.ty += (clamp(p.y, S.top, S.bottom) - h.ty) * Math.min(1, dt * 4);
    }
    h.x += (h.tx - h.x) * Math.min(1, dt * 6);
    h.y += (b.y + 20 - h.y) * Math.min(1, dt * 5);
    if (h.t > S.warn) {
      Object.assign(h, { st: 'slam', t: 0, x: h.tx, hit: 0 });
      sfx('charge');
    }
  } else if (h.st == 'slam') {
    const y0 = h.y;
    h.y = Math.min(h.ty, h.y + S.v * dt);
    // Fallspalte: wer unter der fallenden Faust fliegt, wird getroffen
    for (const p of G.players)
      if (alive(p) && !(h.hit & (1 << p.i)) && Math.abs(p.x - h.x) < S.w && p.y > y0 - 30 && p.y < h.y + 30) {
        h.hit |= 1 << p.i;
        hurt(p, S.dmg);
      }
    if (h.y >= h.ty) obsImpact(b, h);
  } else if (h.st == 'stuck') {
    const T = OBS.stuck[b.st] * (obsDuo(b) ? 1 : OBS.stuckSolo);
    if (h.t > T) {
      // Nicht rechtzeitig gebrochen: die Faust reißt sich aus dem Boden
      obsFree(h);
      sfx('crumble');
      pfxNet('burst', h.x, h.y + 10, 0.8, '#5a6a70');
    }
  } else if (h.st == 'bound') {
    if (!(b.open > 0)) h.bt -= dt;
    // Im Zerfall speien gebannte Fäuste Splitter nach oben und zur Seite (nicht nach unten auf die Schützen)
    if (b.st == 3 && !(b.open > 0) && (h.sp -= dt) <= 0) {
      h.sp = OBS.spit.dt;
      const P = OBS.spit;
      for (let j = 0; j < P.n; j++) eShot(h.x, h.y - 10, -Math.PI / 2 + (j - (P.n - 1) / 2) * 0.7 + R(-0.1, 0.1), ebs() * P.v);
    }
    if (h.bt <= 0) {
      obsFree(h);
      sfx('lock');
    }
  } else if (h.st == 'swarn') {
    // Fegeschlag: an den Rand fahren, Band blinkt
    h.x += (h.tx - h.x) * Math.min(1, dt * 5);
    h.y += (h.ty - h.y) * Math.min(1, dt * 5);
    if (h.t > OBS.sweep.warn) {
      Object.assign(h, { st: 'sweep', t: 0, x: h.tx, y: h.ty, hit: 0 });
      sfx('charge');
    }
  } else if (h.st == 'sweep') {
    const dir = h.tx < W / 2 ? 1 : -1;
    h.x += dir * OBS.sweep.v * dt;
    for (const p of G.players)
      if (alive(p) && !(h.hit & (1 << p.i)) && Math.abs(p.y - h.y) < OBS.sweep.w + 10 && Math.abs(p.x - h.x) < 34) {
        h.hit |= 1 << p.i;
        hurt(p, OBS.sweep.dmg);
      }
    if (h.x < 30 || h.x > W - 30) {
      obsFree(h);
      sfx('boomBig');
      pfxNet('burst', h.x, h.y, 0.9, '#9aa8ae');
    }
  }
}

/**
 * Aufprall: Schaden im Umkreis, Splitter flach zur Seite und ein Fächer nach unten (wer direkt darunter wartet,
 * muss kurz ausweichen); ab Phase 2 zusätzlich ein Splitterring mit Lücke zum Gejagten. Danach steckt die Faust.
 */
function obsImpact(b, h) {
  const S = OBS.slam;
  for (const p of G.players)
    if (alive(p) && !(h.hit & (1 << p.i)) && Math.hypot(p.x - h.x, p.y - h.y) < S.r) {
      h.hit |= 1 << p.i;
      hurt(p, S.dmg);
    }
  Object.assign(h, { st: 'stuck', t: 0, cr: 0, y: h.ty });
  sfx('boomBig');
  addShake(3);
  pfxNet('burst', h.x, h.y + 10, 1, '#9aa8ae');
  if (G.eb.length > 70) return;
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) eShot(h.x, h.y + 8, (s < 0 ? Math.PI : 0) + s * -(0.1 + j * 0.15), ebs() * 0.85);
  for (let j = -1; j <= 1; j++) eShot(h.x, h.y + 10, Math.PI / 2 + j * 0.4, ebs() * 0.7);
  if (b.st >= 2) {
    const p = h.by >= 0 ? G.players[h.by] : lockTarget(b),
      a = p ? Math.atan2(p.y - h.y, p.x - h.x) : Math.PI / 2;
    obsRing(b, h.x, h.y, OBS.quake.n, OBS.quake.v, a, OBS.quake.gap);
  }
}

/* ---------- Angriffe ---------- */

/** Reihenfolge der Angriffe je Phase (läuft im Kreis). */
const OBS_SEQ = [[], ['slam', 'eyes', 'slam', 'rings'], ['double', 'eyes', 'slam', 'rings'], ['double', 'sweep', 'eyes', 'slam', 'rings']];

/** Startet den nächsten Angriff der Phase (Faustangriffe nur mit freien Fäusten, sonst Augensalve). */
function obsAttack(b) {
  const seq = OBS_SEQ[b.st];
  let m = seq[b.mi++ % seq.length];
  const idle = b.hands.filter(h => h.st == 'idle');
  if ((m == 'slam' || m == 'sweep') && !idle.length) m = 'eyes';
  if (m == 'double' && idle.length < 2) m = idle.length ? 'slam' : 'eyes';
  if (m == 'slam') {
    const p = obsHunt(b, -1),
      h = idle.find(q => (p.x < b.x ? q.i == 0 : q.i == 1)) || idle[0];
    obsSlam(b, h, p);
  } else if (m == 'double') {
    // Zu zweit jede Faust auf einen Piloten (linke auf den linken), allein beide nacheinander auf denselben
    const ps = G.players.filter(alive).sort((a, c) => a.x - c.x);
    if (obsDuo(b) && ps.length > 1) {
      obsSlam(b, b.hands[0], ps[0]);
      obsSlam(b, b.hands[1], ps[1], OBS.slam.lag);
    } else {
      const p = lockTarget(b),
        first = p.x < b.x ? 0 : 1;
      obsSlam(b, b.hands[first], p);
      obsSlam(b, b.hands[1 - first], p, OBS.slam.lag * 1.6);
    }
  } else if (m == 'sweep') {
    // Fegeschlag in Höhe des Gejagten, von der Seite der freien Faust quer übers Feld
    const p = obsHunt(b, -1),
      h = idle[0],
      side = h.i ? W - 30 : 30;
    Object.assign(h, { st: 'swarn', t: 0, tx: side, ty: clamp(p.y, 300, H - 60), by: -1, hit: 0 });
    sfx('rune');
  } else if (m == 'rings') {
    b.rg = OBS.ring.k + (b.st == 3 ? 1 : 0);
    b.rgT = 0.2;
    const p = lockTarget(b);
    b.rgA = Math.atan2(p.y - b.y, p.x - b.x);
    sfx('charge');
  } else {
    nextLock(b);
    const p = lockTarget(b),
      fy = b.y + OBS.faceY,
      E = OBS.eyes,
      n = E.n + (b.st == 3 ? 2 : 0);
    for (const s of [-1, 1]) {
      const ex = b.x + s * 9,
        a = Math.atan2(p.y - fy, p.x - ex);
      for (let j = 0; j < n; j++) eShot(ex, fy, a + (j - (n - 1) / 2) * E.fan, ebs() * E.v);
    }
  }
}

/** Runenringe einer Folge: die Lücke wandert von Ring zu Ring ein Stück weiter (man folgt ihr). */
function obsUpdRings(b, dt) {
  if (!(b.rg > 0) || b.sg > 0 || b.open > 0) return;
  if ((b.rgT -= dt) > 0) return;
  b.rgT = OBS.ring.dt * (b.st == 3 ? 0.8 : 1);
  b.rg--;
  obsRing(b, b.x, b.y - 10, OBS.ring.n + (b.st - 1) * 2, OBS.ring.v, b.rgA);
  b.rgA += (b.rg % 2 ? 0.35 : -0.35) * (b.st >= 2 ? 1.4 : 1);
}

/* ---------- Zeichnen (nur Zustand lesen) ---------- */

/** Stärke des Runenlichts am Leib: erlischt beim Abgang. */
const obsLight = (b, dieA) => (b.dying ? clamp(1 - dieA * 1.4, 0, 1) : 1);

/** Koloss zeichnen: Runenkreis, Splitter, Fäuste mit Falle und Warnungen, Leib, Steine, Maske oder Kern. */
function obsDraw(b) {
  const x = lx(b.x),
    y = lx(b.y),
    fl = b.flash > 0 || rageBlink(b),
    // Abgang: Runen erlöschen nacheinander (aus dem Fortschritt des Abgangs, nicht gespeichert)
    dieA = b.dying ? 1 - b.dieT / (b.dieMax || 1) : 0;
  obsDrawCircle(b, x, y, dieA);
  obsDrawShards(b, x, y, false, dieA);
  // Beim Zerfallen hängen die Fäuste reglos neben dem Leib (nur gezeichnet, der Zustand bleibt)
  const hands = b.dying ? b.hands.map(h0 => ({ ...h0, st: 'idle', x: obsHome(b, h0)[0], y: obsHome(b, h0)[1] })) : b.hands,
    // Gehobene, fallende und fegende Fäuste liegen vor dem Leib, die übrigen dahinter
    up = h => h.st == 'lift' || h.st == 'slam' || h.st == 'swarn' || h.st == 'sweep';
  for (const h of hands) obsDrawWarn(b, h);
  for (const h of hands) if (!up(h)) obsDrawHand(b, h, dieA);
  spr(SP.obsBody, b.x, b.y, { sh: 12, fl });
  for (const h of hands) if (up(h)) obsDrawHand(b, h, dieA);
  obsDrawVeins(b, x, y, dieA);
  obsDrawStones(b, dieA);
  // Gesicht: offen glüht der Kern hinter der geteilten Maske
  if (b.open > 0 || (b.dying && dieA < 0.85)) {
    spr(SP.obsFace, b.x, b.y + OBS.faceY, { fl: b.flash > 0 });
    gxGlow(x, lx(b.y + OBS.faceY), 22, RELIC_HOT, 0.5 + 0.2 * Math.sin(tt * 9));
    // Klassisch ohne Licht: heller Kernpunkt, damit die Stelle klar ist
    gxCircle(x, lx(b.y + OBS.faceY), 3.5, RELIC_HOT, 0.6 + 0.3 * Math.sin(tt * 9));
  } else if (!b.dying) {
    const surge = b.sg > 0;
    gxGlow(x - 4.5, lx(b.y + OBS.faceY) - 1, 4, surge ? RELIC_CURSE : RELIC_GLOW, 0.4);
    gxGlow(x + 4.5, lx(b.y + OBS.faceY) - 1, 4, surge ? RELIC_CURSE : RELIC_GLOW, 0.4);
  }
  obsDrawShards(b, x, y, true, dieA);
}

/** Eine Faust mit Kette, Krater, Fallspur, Rune (steckend) oder Grabbinden (gebannt). */
function obsDrawHand(b, h, dieA) {
  obsDrawChain(b, h, dieA);
  if (obsStuck(h) || obsBound(h)) obsDrawCrater(h);
  spr(SP.obsHand, h.x, h.y, { sh: obsStuck(h) || obsBound(h) ? 0 : 8, fl: false, flip: !h.i });
  if (h.st == 'slam') gxGlowLine(lx(h.x), lx(h.y) - 30, lx(h.x), lx(h.y), 10, '#c8d8dc', 0.3);
  if (h.st == 'sweep') gxGlowLine(lx(h.x) - (h.tx < W / 2 ? 30 : -30), lx(h.y), lx(h.x), lx(h.y), 10, '#c8d8dc', 0.35);
  if (obsStuck(h)) obsDrawRune(b, h);
  if (obsBound(h)) obsDrawBinds(b, h);
}

/**
 * Vorwarnungen einer Faust: Beim Heben blinken die Ränder der Fallspalte und ein roter Ring zieht sich an der
 * Aufprallstelle zusammen; beim Fegeschlag blinkt das Band quer übers Feld.
 */
function obsDrawWarn(b, h) {
  const blink = ((tt * 10) | 0) % 2 ? 0.6 : 0.25;
  if (h.st == 'lift' && h.t >= 0) {
    const S = OBS.slam,
      k = clamp(h.t / S.warn, 0, 1),
      hx = lx(h.tx),
      hy = lx(h.ty),
      w = lx(S.w),
      top = lx(h.y);
    gxRect(hx - w, top, w * 2, hy - top, RELIC_CURSE, 0.06 + 0.08 * k);
    gxRect(hx - w, top, 1, hy - top, RELIC_CURSE, blink);
    gxRect(hx + w - 1, top, 1, hy - top, RELIC_CURSE, blink);
    gxCircle(hx, hy, lx(S.r) * (0.5 + 0.5 * k), '#000000', 0.25);
    gxRing(hx, hy, lx(S.r) * (1.6 - 0.6 * k), lx(S.r) * (1.6 - 0.6 * k) * 0.7, RELIC_CURSE, 0.35 + 0.4 * k);
  }
  if (h.st == 'swarn') {
    const w = lx(OBS.sweep.w),
      Y = lx(h.ty);
    gxRect(0, Y - w, LW, w * 2, RELIC_CURSE, 0.05 + 0.08 * clamp(h.t / OBS.sweep.warn, 0, 1));
    gxRect(0, Y - w, LW, 1, RELIC_CURSE, blink);
    gxRect(0, Y + w - 1, LW, 1, RELIC_CURSE, blink);
  }
}

/** Krater unter einer steckenden oder gebannten Faust: dunkle Senke mit Sprüngen nach außen. */
function obsDrawCrater(h) {
  const X = lx(h.x),
    Y = lx(h.y) + 8;
  gxCircle(X, Y, 15, '#000000', 0.45);
  for (let j = 0; j < 7; j++) {
    const a = j * 0.9 + h.i,
      r = 16 + (j % 3) * 5;
    gxLine(X + Math.cos(a) * 10, Y + Math.sin(a) * 6, X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.6, 1, '#030405', 0.8);
    gxLine(X + Math.cos(a) * 10, Y + Math.sin(a) * 6 + 0.5, X + Math.cos(a) * r * 0.8, Y + Math.sin(a) * r * 0.5 + 0.5, 0.6, RELIC_GLOW, 0.35);
  }
}

/**
 * Knöchelrune einer steckenden Faust: glühender Punkt an der Unterseite, zu zweit in der Farbe dessen, der sie
 * brechen darf (allein orange). Ein Kranz aus zwölf Punkten zeigt den Bruch; gegen Ende blinkt die Rune,
 * ein Fehlschuss des Köders blitzt rot.
 */
function obsDrawRune(b, h) {
  const [rx, ry] = obsRune(h),
    X = lx(rx),
    Y = lx(ry),
    duo = h.by >= 0,
    col = h.nf > 0 ? RELIC_CURSE : duo ? OBS_PCOL[1 - h.by] || OBS_RUNE : OBS_RUNE,
    T = OBS.stuck[b.st] * (h.by >= 0 ? 1 : OBS.stuckSolo),
    late = T - h.t < 0.8 && ((tt * 8) | 0) % 2,
    pulse = 0.6 + 0.4 * Math.sin(tt * 10);
  gxGlow(X, Y, 16 + h.cr * 8, col, (late ? 0.3 : 0.8) * pulse);
  // Auch ohne Licht (Grafik "Klassisch") klar: dunkle Fassung, farbiger Kern, pulsierender Ring
  gxCircle(X, Y, 6, '#04090a', 1);
  gxCircle(X, Y, 4.5, col, late ? 0.45 : 1);
  gxCircle(X, Y, 2, '#ffffff', late ? 0.5 : 0.6 + 0.4 * pulse);
  const rr = 10 + 1.5 * pulse;
  gxRing(X, Y, rr, rr, col, late ? 0.25 : 0.75);
  // Kranz aus zwölf Punkten: so weit ist die Rune schon gebrochen
  for (let j = 0; j < 12; j++) {
    const a = -Math.PI / 2 + (j / 12) * TAU,
      on = j < Math.round(h.cr * 12);
    gxRect(snap(X + Math.cos(a) * 8) - (on ? 1 : 0), snap(Y + Math.sin(a) * 8) - (on ? 1 : 0), on ? 2 : 1, on ? 2 : 1, on ? '#ffffff' : col, on ? 1 : 0.5);
  }
}

/**
 * Grabbinden um eine gebannte Faust: drei vergilbte Streifen schräg über die Faust, an Pflöcken im Boden verankert,
 * mit türkisen Runen darauf. Kurz vor dem Losreißen flattern sie.
 */
function obsDrawBinds(b, h) {
  const X = lx(h.x),
    Y = lx(h.y),
    shake = h.bt < 1 && !(b.open > 0) ? Math.sin(tt * 40) * 1.2 : 0,
    L = RAMP.relicLinen;
  for (const [ax, ay, bx, by] of [
    [-22, -12, 22, 14],
    [22, -12, -22, 14],
    [-24, 2, 24, 4]
  ]) {
    const x0 = X + ax,
      y0 = Y + ay + shake,
      x1 = X + bx,
      y1 = Y + by - shake;
    gxLine(x0, y0, x1, y1, 4, L[0], 0.9);
    gxLine(x0, y0, x1, y1, 3, L[4], 1);
    gxLine(x0, y0 - 0.7, x1, y1 - 0.7, 1, L[5], 0.8);
    for (const [px, py] of [
      [x0, y0],
      [x1, y1]
    ]) {
      gxRect(snap(px) - 1, snap(py) - 1, 3, 3, '#030405', 1);
      gxRect(snap(px), snap(py), 1, 1, RELIC_GLOW, 0.9);
    }
    // Runen auf der Binde
    for (const t of [0.3, 0.7]) gxRect(snap(x0 + (x1 - x0) * t), snap(y0 + (y1 - y0) * t) - 1, 1, 2, RELIC_GLOW, 0.9);
  }
  gxGlow(X, Y, 26, RELIC_GLOW, 0.35);
}

/**
 * Runensteine am Leib (Schmuck mit Bedeutung): die Steine einer Seite leuchten, solange deren Faust gebannt ist,
 * offen leuchten alle hell, beim Brüllen flackern sie rot, beim Abgang erlöschen sie nacheinander.
 */
function obsDrawStones(b, dieA) {
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = obsStone(b, i),
      X = lx(sx),
      Y = lx(sy),
      h = b.hands[i < 2 ? 0 : 1];
    let k = 0.15,
      col = RELIC_GLOW;
    if (b.dying) k = dieA < 0.2 + i * 0.18 ? 0.9 : 0;
    else if (b.open > 0) k = 0.95;
    else if (b.sg > 0) ((col = RELIC_CURSE), (k = ((tt * 8) | 0) % 2 ? 0.6 : 0.2));
    else if (obsBound(h)) k = 0.85;
    else if (obsStuck(h)) k = 0.4;
    spr(SP.obsStone, sx, sy, { fl: false });
    if (k > 0) {
      gxGlow(X, Y, 8 + k * 12, col, k * 0.8);
      gxRect(snap(X) - 1, snap(Y) - 1, 2, 2, k > 0.8 ? '#ffffff' : col, k);
    }
  }
}

/**
 * Runenkreis am Boden unter dem Koloss: zwei Ringe, dazwischen Zeichen, die sich langsam drehen. Offen (Kern
 * frei) glüht er heller, beim Brüllen rot. x, y Mitte in Spielpixeln.
 */
function obsDrawCircle(b, x, y, dieA) {
  const k = obsLight(b, dieA),
    col = b.sg > 0 ? RELIC_CURSE : RELIC_GLOW,
    a0 = b.open > 0 ? 0.45 : 0.22,
    cy = y + 30;
  if (k <= 0) return;
  gxRing(x, cy, 78, 26, col, a0 * k);
  gxRing(x, cy, 66, 21, col, a0 * 0.6 * k);
  // Zeichen zwischen den Ringen: kurze Striche in wechselnder Richtung, wandern im Kreis
  for (let j = 0; j < 16; j++) {
    const a = (j / 16) * TAU + tt * 0.15,
      px = x + Math.cos(a) * 72,
      py = cy + Math.sin(a) * 23.5;
    if (j % 2) gxRect(Math.round(px), Math.round(py) - 1, 1, 3, col, a0 * 1.4 * k);
    else gxRect(Math.round(px) - 1, Math.round(py), 3, 1, col, a0 * 1.4 * k);
  }
  gxGlow(x, cy, 70, col, 0.12 * k);
}

/**
 * Schwebende Splitter: neun Obsidianscherben kreisen schräg um den Koloss (wie ein gebrochener Ring). Die hintere
 * Hälfte (front = false) liegt hinter dem Leib, die vordere zieht vor ihm vorbei. Jede Scherbe dreht sich und
 * trägt einen glimmenden Runenpunkt. Beim Abgang fallen sie nach unten weg.
 */
function obsDrawShards(b, x, y, front, dieA) {
  const k = obsLight(b, dieA),
    n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + tt * 0.35,
      sn = Math.sin(a);
    if (front != sn > 0) continue;
    const r = 92 + 8 * Math.sin(i * 2.7),
      bob = Math.sin(tt * 1.7 + i) * 2,
      fall = b.dying ? dieA * dieA * 60 : 0, // beim Abgang verlieren sie den Halt
      px = x + Math.cos(a) * r,
      py = y - 4 + sn * 20 + bob + fall,
      spin = tt * (1 + (i % 3) * 0.4) + i,
      len = 5 + (i % 3) * 1.5,
      dx = Math.cos(spin) * len,
      dy = Math.sin(spin) * len * 0.6;
    // Scherbe: dunkler Keil mit hellem Grat, vorne etwas größer
    const w = front ? 3.4 : 2.6;
    gxLine(px - dx, py - dy, px + dx, py + dy, w + 1, '#030405', 1);
    gxLine(px - dx, py - dy, px + dx, py + dy, w, '#1e2b33', 1);
    gxLine(px - dx * 0.8, py - dy * 0.8 - 0.8, px + dx * 0.8, py + dy * 0.8 - 0.8, 0.8, '#6a96a0', 0.9);
    if (k > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(tt * 3 + i * 1.3);
      gxRect(Math.round(px), Math.round(py), 1, 1, RELIC_GLOW, (0.5 + pulse * 0.5) * k);
      gxGlow(px, py, 6, RELIC_GLOW, 0.25 * pulse * k);
    }
  }
}

/**
 * Kette aus Runenlicht von der Schulter zur Faust: hängt im Bogen durch, die Glieder glimmen nacheinander auf.
 * Saust die Faust herab oder steckt sie, spannt sich die Kette straff. h = Faust (nur gelesen).
 */
function obsDrawChain(b, h, dieA) {
  const k = obsLight(b, dieA);
  if (k <= 0) return;
  const s = h.i ? 1 : -1,
    x0 = lx(b.x) + s * 40,
    y0 = lx(b.y) - 4,
    x1 = lx(h.x) - s * 6,
    y1 = lx(h.y) - 4,
    taut = h.st != 'idle' && h.st != 'back',
    sag = taut ? 2 : 14,
    n = 14;
  for (let j = 0; j <= n; j++) {
    const t = j / n,
      px = x0 + (x1 - x0) * t,
      py = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag,
      lit = 0.5 + 0.5 * Math.sin(tt * 6 - j * 0.7);
    gxRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2, '#06302a', 0.9 * k);
    gxRect(Math.round(px), Math.round(py), 1, 1, lit > 0.7 ? RELIC_HOT : RELIC_GLOW, (0.35 + lit * 0.5) * k);
  }
}

/**
 * Runenlicht im Leib: Ein Lichtpuls läuft die Mittelrune vom Kopf hinab, die eingravierten Zeichen und die
 * Spitzen der Krone glimmen im selben Atem (Lage wie in js/relicart.js, buildObsidSprites). Beim Brüllen rot.
 */
function obsDrawVeins(b, x, y, dieA) {
  const k = obsLight(b, dieA),
    breath = 0.5 + 0.5 * Math.sin(tt * 2.2),
    col = b.sg > 0 ? RELIC_CURSE : RELIC_GLOW;
  if (k <= 0) return;
  // Puls die Mittellinie hinab (vom Hals bis unter den Rumpf)
  const p = (tt * 0.8) % 1,
    py = y - 6 + p * 56;
  gxRect(x - 0.5, py - 3, 1, 6, RELIC_HOT, 0.8 * k * (1 - p * 0.5));
  gxGlow(x, py, 10, col, 0.4 * k);
  for (const [gx, gy] of [[-62, -6], [62, -6], [-15, 30], [15, 30], [0, 46]]) gxGlow(x + gx, y + gy, 8, col, (0.15 + breath * 0.25) * k);
  // Kronenspitzen
  for (let j = -3; j <= 3; j++) {
    const a = -Math.PI / 2 + j * 0.36,
      len = 46 - Math.abs(j) * 3 + (j % 2 ? -6 : 0);
    gxGlow(x + Math.cos(a) * len, y - 26 + Math.sin(a) * len, 5, col, (0.2 + breath * 0.3) * k);
  }
}

/* ---------- Bot-Haken (tools/balance.mjs) ---------- */

/**
 * Wohin will Pilot p im Kampf gegen den Obsidiankoloss? Offen unter den Kern. Steckt eine Faust: zu zweit geht der
 * Schütze (nicht der Gejagte) unter ihre Rune, der Köder zur Seite; allein unter die Rune. Sonst locken: unter den
 * Koloss (zu zweit seitlich versetzt). window.BAL_NOCOOP (BAL_NOCOOP=1): nur unter die Maske (ohne Zug).
 * Gibt [x, y] oder null.
 */
function obsBotGoal(p) {
  const b = G.boss;
  if (!b || b.k != 'obsid' || b.dying || b.intro > 0) return null;
  const duo = obsDuo(b),
    i = G.players.indexOf(p);
  if (window.BAL_NOCOOP || b.open > 0 || b.sg > 0) return [b.x + (duo ? (i ? 22 : -22) : 0), H - 90];
  const stuck = b.hands.filter(h => obsStuck(h) && (!duo || h.by != i));
  if (stuck.length) {
    stuck.sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x));
    return [stuck[0].x, Math.min(H - 70, stuck[0].ty + 90)];
  }
  // Zu zweit: der Gejagte einer steckenden Faust weicht zur Feldmitte aus (aus dem Schussweg des Partners)
  const mine = b.hands.find(h => obsStuck(h) && h.by == i);
  if (mine) return [clamp(mine.x + (mine.x < W / 2 ? 170 : -170), 60, W - 60), H - 100];
  return [b.x + (duo ? (i ? 130 : -130) : 60), H - 100];
}

/** Gefahren für den Bot: Fallspalte und Aufprall einer gehobenen Faust, Band des Fegeschlags. */
function obsBotDanger(x, y) {
  const b = G.boss;
  if (!b || b.k != 'obsid' || b.dying) return 0;
  let d = 0;
  // Abgestuft: je näher an der Mitte, desto schlimmer (sonst findet der Bot nicht heraus)
  const near = (dist, r) => (dist < r ? 4e5 * (1.2 - dist / r) : 0);
  for (const h of b.hands) {
    if ((h.st == 'lift' && h.t >= 0) || h.st == 'slam') {
      const S = OBS.slam;
      if (y < h.ty + 20) d += near(Math.abs(x - h.tx), S.w + 30);
      d += near(Math.hypot(x - h.tx, y - h.ty), S.r + 30);
    }
    if (h.st == 'swarn' || h.st == 'sweep') d += near(Math.abs(y - h.ty), OBS.sweep.w + 30);
  }
  return d;
}

/**
 * Feuer des Bots: Nur bei BAL_NOCOOP=1 (Messung ohne Zug) hält er das Feuer, solange er unter der Rune einer
 * steckenden Faust steht, damit er die Falle nicht zufällig auslöst. Sonst null (der Bot feuert wie immer).
 */
function obsBotFire(p) {
  const b = G.boss;
  if (!window.BAL_NOCOOP || !b || b.k != 'obsid' || b.dying) return null;
  return b.hands.some(h => obsStuck(h) && p.y > h.y && Math.abs(p.x - h.x) < OBS.runeR + 6) ? false : null;
}

SEC_EXT.push({ botGoal: obsBotGoal, botDanger: obsBotDanger, botFire: obsBotFire });
