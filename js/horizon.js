/* Biostorm · Horizontfresser (Endboss der Singularität, LV 7), ab v0.6.23 "Brennpunkt"

   Vorher kannte er nur ein Muster (zwei kreisende Anker gleichzeitig zerstören, Linse bricht) und wurde nicht
   stärker. Jetzt kämpft er in drei Phasen nach seiner Energie:
   1. Akkretion (bis HOR.st2): Doppelspirale, Ereignisring, gekrümmter Zielschuss mit leuchtender Bahn, kleine
      Löcher, die die Piloten jagen, Sogstöße mit Warnringen.
   2. Gezeitensog (bis HOR.st3): Gravitationswellen (Kugelringe mit einer Lücke, die von Welle zu Welle wandert),
      die Löcher jagen schneller, der Drall krümmt seine Kugeln stärker.
   3. Kollaps: Er sinkt tiefer, sein schwarzer Ereignishorizont wächst (Berührung schadet), Gezeitenfäden schießen
      nach einer Warnlinie vom Boden hinauf ins Loch, vierarmige Spirale, die Brennpunkte wandern.
   Koop-Zug Brennpunkt (Pflicht): Die Gravitationslinse lenkt jeden Schuss am Auge vorbei. Unter ihm leuchten zwei
   Brennpunkte am Boden. Wer in einem Brennpunkt steht und feuert, dessen Schüsse biegt die Linse in einem goldenen
   Bogen ins Auge: Die Linsenhälfte dieser Seite füllt sich und glüht, wenn sie voll ist, kurz nach. Glühen beide
   Hälften zugleich, bricht die Linse und das Auge liegt offen (voller Schaden).
   Zu zweit müssen die beiden Hälften von verschiedenen Piloten glühen (je einer pro Brennpunkt) und glühen nur kurz
   nach (HOR.hold). Allein (Ersatz, genauso Pflicht) glüht eine volle Hälfte lange nach (HOR.holdSolo): Zeit genug,
   zum anderen Brennpunkt zu fliegen, während Sog, Löcher und Kugeln dazwischenfunken.
   Ohne den Zug streifen Schüsse nur die Linse und kratzen ein wenig Energie ab (HOR.chip): sehr zäh.
   An jeder Phasenschwelle wird die Energie festgehalten: Er brüllt, die Linse schließt sich neu, dann beginnt die
   nächste Phase. So überspringt man keine Phase.

   Alles liegt in G.boss (geht mit jedem Snapshot an den Gast, nur der Gastgeber rechnet): st Phase, sg Restzeit des
   Brüllens, ln Linsenhälften [{ g Füllung 0..1, hot Nachglühen, by Pilot, fl Aufblitzen }], open Restzeit des
   offenen Auges, holes kleine Löcher, th Gezeitenfäden, eh Radius des Ereignishorizonts. Gebündelte Schüsse tragen
   fz (1 links, 2 rechts, 0 = normal) am Schuss selbst (G.pb).
   Die Schwerkraft des Sektors (Zug auf die Schiffe, Krümmung der Schüsse, Drall seiner Kugeln) bleibt in js/void.js;
   gebündelte Schüsse nimmt sie aus. Globale Namen mit hor/HOR_ (Sprites horBody/horCore in js/sectorart.js).
   Anbindung über BOSS_EXT.horizon (js/boss.js), Bot-Haken über SEC_EXT (botGoal, botDanger; tools/balance.mjs). */

/* ---------- Werte ---------- */

/**
 * Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * restY Ruhehöhe, low3 so viel tiefer schwebt er im Kollaps, sway/swaySp Schwenken (Ausschlag, Tempo je Phase),
 * hp Grundenergie (× Schwierigkeit, allein × soloHp), st2/st3 Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt,
 * surge so lange brüllt er an der Schwelle (unverwundbar), atk Pause zwischen zwei Angriffen je Phase.
 * Schwerkraft (liest js/void.js): pull Grundzug auf die Schiffe, suck Zug beim Sogstoß (px/s), swirl Drall seiner
 *   Kugeln (px/s², je Phase × swirlK), swirlR bis zu diesem Abstand wirkt der Drall.
 * Linse und Auge: bodyR Körper, coreR Auge, lensR Linse (lenkt Schüsse vorbei), chip Anteil Schaden für jeden Schuss,
 *   der die Linse nur streift, open offen zu zweit/openSolo allein, dmg Schadensfaktor offen.
 * Brennpunkte (foc): dx Abstand von der Mitte unter ihm, y Höhe, rx/ry halbe Größe (Ellipse am Boden), edge Abstand
 *   vom Rand, wob so weit wandern sie im Kollaps; turn wie scharf die Linse einen gebündelten Schuss ins Auge biegt,
 *   bend Startknick nach außen (rad, damit der Bogen sichtbar wird).
 * Linsenhälften: fill so viel Schaden füllt eine Hälfte, leak Verlust je Sekunde, hold Nachglühen zu zweit,
 *   holdSolo allein.
 * Angriffe: hole kleine Löcher (r Trefferzone, v Tempo je Phase, life, dmg), aim Zielschuss (warn Vorwarnung, n
 *   Kugeln, gap Abstand, v Tempo × ebs), wave Gravitationswelle (n Kugeln im Ring, gap halbe Lücke in rad, shift
 *   so weit wandert die Lücke je Welle, v Tempo × ebs, pause zwischen den Wellen einer Folge), th Gezeitenfäden
 *   (warn Warnlinie, t Dauer, w halbe Breite, dmg, spread Abstand des zweiten Fadens allein), eh Ereignishorizont
 *   (r Endradius, grow Wachstum px/s, dmg).
 */
const HOR = {
  restY: 150,
  low3: 50,
  sway: 90,
  swaySp: [0, 0.3, 0.34, 0.4],
  hp: 1130,
  soloHp: 0.29,
  st2: 0.6,
  st3: 0.25,
  surge: 1.8,
  atk: [0, 2.2, 2.0, 1.8],
  pull: 30,
  suck: 140,
  swirl: 170,
  swirlK: [0, 1, 1.35, 1.5],
  swirlR: 340,
  bodyR: 64,
  coreR: 28,
  lensR: 105,
  chip: 0.05,
  open: 4,
  openSolo: 5.5,
  dmg: 1,
  foc: { dx: 150, y: 548, rx: 48, ry: 30, edge: 70, wob: 55, turn: 5, bend: 0.5 },
  fill: 14,
  leak: 0.3,
  hold: 1.4,
  holdSolo: 3.6,
  hole: { r: 14, v: [0, 58, 64, 68], life: 7, dmg: 20 },
  aim: { warn: 0.9, n: 3, gap: 0.14, v: 0.8 },
  wave: { n: 26, gap: 0.36, shift: 0.7, v: 0.55, pause: 0.55 },
  th: { warn: 1.0, t: 0.45, w: 14, dmg: 22, spread: 150 },
  eh: { r: 145, grow: 20, dmg: 18 }
};
// Energie, Höhe und Solo-Faktor liest mkBossBody (js/boss.js) wie bei allen Bossen aus BOSS_CFG
BOSS_CFG.horizon = HOR;

/* ---------- Kleine Helfer ---------- */

/** Spielen gerade zwei lebende Piloten? Nur dann müssen die beiden Hälften von verschiedenen Piloten glühen. */
const horDuo = b => !b.solo && G.players.filter(alive).length > 1;

/** Waagerechte Lage des Bosses zur Schwenkzeit s (eigene Uhr b.swT, sie steht still, solange das Auge offen ist). */
const horSwayX = s => W / 2 + HOR.sway * Math.sin(s);

/**
 * Mitte des Brennpunkts s (0 links, 1 rechts): unter ihm am Boden, im Kollaps pendeln beide gegenläufig nach innen
 * und außen. Am Rand begrenzt, damit man immer hineinfliegen kann.
 */
function horFocus(b, s) {
  const F = HOR.foc,
    wob = b.st == 3 ? F.wob * Math.sin(b.t * 0.8) : 0,
    x = b.x + (s ? 1 : -1) * (F.dx + wob);
  return { x: clamp(x, F.edge, W - F.edge), y: F.y };
}

/** Steht Pilot p im Brennpunkt s? (Ellipse am Boden) */
function horInFocus(b, p, s) {
  const f = horFocus(b, s),
    F = HOR.foc;
  return ((p.x - f.x) / F.rx) ** 2 + ((p.y - f.y) / F.ry) ** 2 < 1;
}

/** Glüht die Linsenhälfte? */
const horHot = n => n.hot > 0;

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function horGate(b) {
  if (b.st == 1) return b.max * HOR.st2;
  if (b.st == 2) return b.max * HOR.st3;
  return 0;
}

/**
 * Schaden am Auge: hält die Energie an der Schwelle der nächsten Phase fest. Erreicht er sie, brüllt er, die Linse
 * schließt sich und die Phase wechselt. flash = 0 für Streifschüsse (sonst blinkt der ganze Körper bei jedem).
 */
function horDamage(b, amt, by, flash = 1) {
  const gate = horGate(b);
  b.hp = Math.max(gate, b.hp - amt);
  if (flash) b.flash = 0.05;
  if (b.hp <= 0) return bossDie(b, by);
  if (gate && b.hp <= gate) horSurge(b);
}

/** Linsenhälften wieder leer (nach dem Bruch und an jeder Schwelle). */
function horResetLens(b) {
  for (const n of b.ln) {
    n.g = 0;
    n.hot = 0;
    n.by = -1;
  }
}

/** Phasenwechsel: Brüllen, Linse schließt sich neu, laufende Angriffe brechen ab. */
function horSurge(b) {
  b.st++;
  bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
  b.sg = HOR.surge;
  b.mi = 0;
  b.open = 0;
  b.sp = 0;
  b.wv = 0;
  b.aimW = 0;
  b.aimN = 0;
  b.aimPath = [];
  b.th = [];
  horResetLens(b);
  addShake(4);
  sfx(b.st == 3 ? 'bossRage' : 'bossRoar');
  sfx(sfxHas('gravity') ? 'gravity' : 'gust');
  pfxNet('burst', b.x, b.y, 1.8, '#a57aff');
  if (b.st == 3) b.rage = 1; // rote Augen und Wut-Leuchten der Boss-Bühne
}

/* ---------- Anlegen und Ablauf ---------- */

BOSS_EXT.horizon = {
  /** Anlegen: Energie, Phase 1, Linse geschlossen, zwei leere Linsenhälften. */
  mk(b) {
    b.hp = b.max = HOR.hp * b.hk;
    b.r = HOR.bodyR;
    b.st = 1;
    b.sg = 0;
    b.mi = 0; // Zähler der Angriffe (Reihenfolge je Phase)
    b.swT = 0; // Schwenkzeit
    b.dy = 0; // wie weit er unter der Ruhehöhe schwebt (Kollaps)
    b.open = 0; // Restzeit mit offenem Auge
    b.ln = [0, 1].map(s => ({ s, g: 0, hot: 0, by: -1, fl: 0 }));
    b.suck = 0; // Restzeit des Sogstoßes
    b.suckW = 0; // Vorwarnung des Sogs
    b.sp = 0; // Restzeit der Spirale
    b.spT = 0;
    b.spN = 2; // Arme der Spirale
    b.wv = 0; // noch ausstehende Gravitationswellen der Folge
    b.wvT = 0;
    b.wg = 0; // Winkel der Lücke der nächsten Welle
    b.holes = []; // kleine Löcher { x, y, vx, vy, t }
    b.th = []; // Gezeitenfäden { x, t, hit }
    b.eh = 0; // Radius des Ereignishorizonts (0 = keiner)
    b.aimW = 0; // Vorwarnung des Zielschusses (Restzeit)
    b.aimN = 0; // noch zu feuernde Kugeln der Salve
    b.aimT = 0;
    b.aimA = 0; // Abschusswinkel, der den Drall schon einrechnet
    b.aimPath = []; // vorausberechnete Bahn als flache Liste [x, y, x, y, …] (fürs Leuchten)
  },

  /** Pro Bild: Schwenken, Linse und Brennpunkte, gebündelte Schüsse, Angriffe der Phase. */
  upd(b, dt) {
    // Schwenken; offen steht er still (das Fenster soll sich lohnen)
    if (!(b.open > 0)) b.swT += dt * HOR.swaySp[b.st];
    b.x = horSwayX(b.swT);
    // Im Kollaps sinkt er tiefer (updBoss in js/boss.js zieht ihn sonst zur Ruhehöhe zurück)
    b.dy += ((b.st == 3 ? HOR.low3 : 0) - b.dy) * Math.min(1, dt * 0.8);
    b.y = HOR.restY + b.dy;
    if (b.st == 3) b.eh = Math.min(HOR.eh.r, Math.max(b.eh, HOR.bodyR) + HOR.eh.grow * dt);

    horUpdLens(b, dt);
    horFocusShots(b, dt);
    if (!(b.open > 0)) horLensDeflect(b, dt);
    horUpdAttacks(b, dt);

    // Brüllen an der Schwelle: unverwundbar, keine neuen Angriffe
    if (b.sg > 0) {
      b.sg -= dt;
      return;
    }
    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = (HOR.atk[b.st] / Math.min(1.6, G.D)) * (b.open > 0 ? 1.4 : 1);
    horAttack(b);
  },

  /**
   * Treffer: Gebündelte Schüsse füllen am Auge ihre Linsenhälfte, sonst fliegen sie durch den Körper. Offen nimmt
   * das Auge vollen Schaden (Schusskanal von unten), sonst prallt alles am Panzer ab.
   */
  hit(b, bl) {
    const d = Math.hypot(bl.x - b.x, bl.y - b.y);
    if (b.sg > 0) {
      if (d < b.r + 2) {
        clink(bl);
        return 1;
      }
      return 0;
    }
    if (d < HOR.coreR + (bl.fz ? 6 : 0)) {
      if (b.open > 0) {
        sfx('hit', 0, 0, bl.x);
        pfxNet('bhit', bl.x, bl.y);
        horDamage(b, bl.d * HOR.dmg, bl.o);
        return 1;
      }
      if (bl.fz) {
        horFeed(b, bl);
        return 1;
      }
      clink(bl);
      return 1;
    }
    if (bl.fz) return 0; // auf dem Bogen ins Auge: durch Körper und Tentakel hindurch
    if (b.open > 0 && inShotLane(bl, b.x, b.y, HOR.coreR)) return 0; // offen: Schusskanal zum Auge
    if (d < b.r + 2) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziel für Suchsporen: nur das offene Auge. */
  targets(b, t) {
    if (b.open > 0) t.push({ x: b.x, y: b.y });
  },

  /** Körperkontakt: Leib bzw. im Kollaps der ganze Ereignishorizont. */
  touch(b, p, hit) {
    return hit(b.x, b.y, Math.max(b.r - 6, b.eh));
  },

  /** Zeichnen (ändert keinen Zustand, auch für Schatten und Leuchtüberzug der Boss-Bühne). */
  draw(b) {
    horDraw(b);
  }
};

/* ---------- Brennpunkt: Linse, Brennpunkte, gebündelte Schüsse ---------- */

/**
 * Linsenhälften fortschreiben: Nachglühen läuft ab, danach verliert die Hälfte langsam ihre Füllung. Glühen beide
 * (zu zweit von verschiedenen Piloten), bricht die Linse. Offen läuft das Fenster ab, dann schließt sie sich.
 */
function horUpdLens(b, dt) {
  for (const n of b.ln) {
    n.fl = Math.max(0, n.fl - dt);
    if (n.hot > 0) n.hot = Math.max(0, n.hot - dt);
    else n.g = Math.max(0, n.g - HOR.leak * dt);
  }
  if (b.open > 0) {
    b.open -= dt;
    gauge(b, b.open);
    if (b.open <= 0) {
      // Die Linse schließt sich wieder
      b.open = 0;
      sfx('lock');
      pfxNet('burst', b.x, b.y, 1.2, '#8a6aff');
    }
    return;
  }
  if (b.sg > 0) return;
  const [l, r] = b.ln;
  if (horHot(l) && horHot(r) && (!horDuo(b) || l.by != r.by)) {
    // Linsenbruch: beide Hälften glühen zugleich, das Auge liegt offen
    b.open = horDuo(b) ? HOR.open : HOR.openSolo;
    horResetLens(b);
    addShake(4);
    sfx('crack');
    sfx('open');
    pfxNet('burst', b.x, b.y, 1.8, '#ffd25e');
    return;
  }
  // Schmaler Zeitbalken: so lange glüht die volle Hälfte noch nach
  const hot = Math.max(l.hot, r.hot);
  if (hot > 0) gauge(b, hot);
}

/**
 * Gebündelte Schüsse: Ein neuer Schuss eines Piloten, der in einem Brennpunkt steht, wird markiert (fz), bekommt
 * einen Knick nach außen und wird danach Bild für Bild ins Auge gebogen (je näher, desto schärfer). So entsteht der
 * goldene Bogen. Die Schwerkraft des Sektors (voidBendShots) und die Linse lassen ihn in Ruhe.
 */
function horFocusShots(b, dt) {
  const F = HOR.foc,
    canFocus = !(b.open > 0) && !(b.sg > 0);
  for (const s of G.pb) {
    if (s.fz === undefined) {
      s.fz = 0;
      const p = s.o;
      // Nur frisch abgefeuerte Schüsse (dicht am Schiff), keine Suchsporen
      if (!canFocus || !p || s.k == 'h' || Math.abs(s.y - p.y) > 40) continue;
      for (const k of [0, 1]) {
        if (!horInFocus(b, p, k)) continue;
        s.fz = k + 1;
        // Knick nach außen: links gegen, rechts mit dem Uhrzeigersinn
        const a = Math.atan2(s.vy, s.vx) + (k ? F.bend : -F.bend),
          v = Math.hypot(s.vx, s.vy);
        s.vx = Math.cos(a) * v;
        s.vy = Math.sin(a) * v;
        break;
      }
    }
    if (!s.fz) continue;
    if (!canFocus) {
      s.fz = 0; // Linse offen oder er brüllt: der Bogen reißt ab, der Schuss fliegt normal weiter
      continue;
    }
    const dx = b.x - s.x,
      dy = b.y - s.y,
      d = Math.hypot(dx, dy) || 1,
      v = Math.hypot(s.vx, s.vy),
      a = Math.atan2(s.vy, s.vx);
    let err = Math.atan2(dy, dx) - a;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    // Je näher am Auge, desto schärfer biegt die Linse (unter 60 px fliegt er direkt hinein)
    const k = d < 60 ? 1 : Math.min(1, F.turn * (1 + 240 / d) * dt),
      na = a + err * k;
    s.vx = Math.cos(na) * v;
    s.vy = Math.sin(na) * v;
  }
}

/** Ein gebündelter Schuss trifft das Auge: Seine Linsenhälfte füllt sich, voll glüht sie (Nachglühen auffrischen). */
function horFeed(b, bl) {
  const n = b.ln[bl.fz - 1],
    hold = horDuo(b) ? HOR.hold : HOR.holdSolo,
    full = n.g >= 1;
  // Feste Füllmenge ohne Schwierigkeitsstufe: sonst schafft eine schwache Kanone die Hälfte nicht (Lehre Leviathan)
  n.g = Math.min(1, n.g + bl.d / HOR.fill);
  n.fl = 0.08;
  pfxNet('burst', bl.x, bl.y, 0.4, '#ffd25e');
  if (n.g >= 1) {
    n.hot = hold;
    n.by = bl.o ? bl.o.i : -1;
    if (!full) {
      sfx('node');
      pfxNet('burst', b.x + (n.s ? 40 : -40), b.y, 1, '#fff1c4');
    }
  } else sfx('tick');
}

/**
 * Linse: Normale Schüsse in lensR werden auf eine Kreisbahn gelenkt (quer zur Richtung zur Mitte) und leicht nach
 * außen gedrückt, so fliegen sie am Auge vorbei. Jeder Schuss, der die Linse so streift, kratzt einmal ein wenig
 * Energie ab (HOR.chip, der Weg ohne Zug). Der Ladeschuss wird nur schwach abgelenkt.
 */
function horLensDeflect(b, dt) {
  const R0 = HOR.lensR;
  for (const s of G.pb) {
    if (s.fz) continue;
    const dx = s.x - b.x,
      dy = s.y - b.y,
      d = Math.hypot(dx, dy);
    if (d > R0 || d < 1) continue;
    if (!s.lc && !(b.sg > 0)) {
      s.lc = 1;
      horDamage(b, s.d * diffChip(HOR.chip), s.o, 0); // alter Weg × Stufe (js/diff.js)
      if (b.dying) return;
    }
    const k = (1 - d / R0) * (s.k == 'C' ? 0.4 : 1),
      side = dx >= 0 ? 1 : -1; // links vorbei oder rechts vorbei, je nach Einflugseite
    s.vx += (dx / d) * 700 * k * dt + (-dy / d) * side * 2200 * k * dt;
    s.vy += (dy / d) * 700 * k * dt + (dx / d) * side * 2200 * k * dt;
  }
}

/**
 * Drall einer Gegnerkugel im Bosskampf (aufgerufen von voidBendShots, js/void.js): Beschleunigung quer zur Richtung
 * zum Loch, nahe am Loch voll, bei swirlR null, je Phase stärker. Ohne Anteil nach innen fliegt die Kugel weiter
 * nach außen, aber auf einer gekrümmten Bahn, so bleiben Spirale und Ring gefährlich und die Schwerkraft sichtbar.
 */
function horizonSwirlShot(b, w, dt) {
  const boss = G.boss,
    sw = HOR.swirl * HOR.swirlK[(boss && boss.st) || 1],
    dx = b.x - w.x,
    dy = b.y - w.y,
    d = Math.hypot(dx, dy) || 1,
    k = Math.max(0, 1 - d / HOR.swirlR); // Abfall nach außen
  // Senkrechte zum Radius (-dy, dx): Drehrichtung im Uhrzeigersinn auf dem Bildschirm
  b.vx += (-dy / d) * sw * k * dt;
  b.vy += (dx / d) * sw * k * dt;
}

/* ---------- Angriffe ---------- */

/** Reihenfolge der Angriffe je Phase (läuft im Kreis). */
const HOR_SEQ = [
  [],
  ['aim', 'spiral', 'holes', 'ring', 'suck', 'aim', 'spiral'],
  ['wave', 'aim', 'holes', 'wave', 'suck', 'spiral'],
  ['thread', 'spiral', 'wave', 'aim', 'thread', 'holes']
];

/** Startet den nächsten Angriff der Phase. */
function horAttack(b) {
  const seq = HOR_SEQ[b.st],
    m = seq[b.mi++ % seq.length];
  if (m == 'aim' && !(b.aimW > 0) && !(b.aimN > 0)) {
    // Zielschuss: abwechselnd auf jeden Piloten (zu zweit lenkt einer die Salve vom Brennpunkt des anderen weg)
    nextLock(b);
    b.aimW = HOR.aim.warn;
    sfx('lock');
  }
  if (m == 'spiral') {
    b.sp = [0, 2.2, 2.6, 3][b.st];
    b.spN = b.st == 3 ? 4 : 2;
    sfx('charge');
  }
  if (m == 'suck' && !(b.suck > 0)) {
    b.suckW = 1;
    sfx('charge');
  }
  if (m == 'holes' && b.holes.length < 3)
    for (const s of [-1, 1]) b.holes.push({ x: b.x + s * 60, y: b.y + 50, vx: s * 30, vy: 40, t: 0 });
  if (m == 'ring') ring(b.x, b.y, b.st == 1 ? 14 : 16, ebs() * 0.9, b.t);
  if (m == 'wave') {
    // Folge aus zwei (im Kollaps drei) Wellen, die Lücke wandert von Welle zu Welle
    b.wv = b.st == 3 ? 3 : 2;
    b.wvT = 0;
    b.wg = Math.atan2(lockTarget(b).y - b.y, lockTarget(b).x - b.x) + R(-0.6, 0.6);
    sfx(sfxHas('gravity') ? 'gravity' : 'gust');
  }
  if (m == 'thread') horThreads(b);
}

/** Gezeitenfäden: unter jedem Piloten eine Warnlinie, allein dazu eine zweite daneben (Ausweichen in eine Richtung). */
function horThreads(b) {
  const list = G.players.filter(alive);
  for (const p of list) b.th.push({ x: clamp(p.x, 40, W - 40), t: 0, hit: 0 });
  if (list.length == 1) {
    const p = list[0],
      side = p.x < W / 2 ? 1 : -1;
    b.th.push({ x: clamp(p.x + side * HOR.th.spread, 40, W - 40), t: -0.35, hit: 0 });
  }
  sfx('warn');
}

/** Laufende Angriffe fortschreiben: Spirale, Wellen, Zielschuss, Sog, kleine Löcher, Gezeitenfäden. */
function horUpdAttacks(b, dt) {
  // Laufende Spirale: zwei bzw. vier Arme
  if (b.sp > 0) {
    b.sp -= dt;
    if ((b.spT -= dt) <= 0) {
      b.spT = b.spN == 4 ? 0.17 : 0.12;
      for (let j = 0; j < b.spN; j++) eShot(b.x, b.y, b.t * 2.2 + (j / b.spN) * TAU, ebs() * 0.75);
    }
  }
  // Gravitationswellen: Ring mit Lücke, die nächste Welle mit verschobener Lücke
  if (b.wv > 0 && (b.wvT -= dt) <= 0) {
    const C = HOR.wave;
    b.wv--;
    b.wvT = C.pause;
    for (let j = 0; j < C.n; j++) {
      const a = b.wg + (j / C.n) * TAU;
      let off = a - b.wg;
      off = Math.atan2(Math.sin(off), Math.cos(off));
      if (Math.abs(off) < C.gap) continue;
      eShot(b.x, b.y, a, ebs() * C.v);
    }
    b.wg += HOR.wave.shift * (b.st == 3 ? -1 : 1);
  }
  updHorizonAim(b, dt);
  if (b.suckW > 0 && (b.suckW -= dt) <= 0) {
    b.suck = 1.6;
    sfx(sfxHas('gravity') ? 'gravity' : 'gust');
  }
  if (b.suck > 0) b.suck -= dt;
  // Kleine Löcher treiben auf die Piloten zu, saugen (siehe voidSinks in js/void.js) und treffen im Kern
  const H0 = HOR.hole;
  for (const h of b.holes) {
    h.t += dt;
    const p = target(h.x, h.y),
      a = Math.atan2(p.y - h.y, p.x - h.x),
      v = H0.v[b.st];
    h.vx += (Math.cos(a) * v - h.vx) * dt;
    h.vy += (Math.sin(a) * v - h.vy) * dt;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    for (const q of G.players)
      if (alive(q) && Math.hypot(q.x - h.x, q.y - h.y) < H0.r + 9) {
        hurt(q, H0.dmg);
        h.t = 99;
      }
  }
  b.holes = b.holes.filter(h => h.t < H0.life);
  // Gezeitenfäden: Warnlinie, dann schießt ein Strahl vom Boden hinauf ins Loch
  const T = HOR.th;
  for (const f of b.th) {
    const was = f.t;
    f.t += dt;
    if (was < T.warn && f.t >= T.warn) {
      sfx('laser');
      pfxNet('burst', f.x, H - 20, 0.8, '#c8b0ff');
    }
    if (f.t >= T.warn && !f.hit)
      for (const q of G.players)
        if (alive(q) && Math.abs(q.x - f.x) < T.w + 8 && q.y > b.y) {
          hurt(q, T.dmg);
          f.hit = 1;
        }
  }
  b.th = b.th.filter(f => f.t < T.warn + T.t);
}

/* ---------- Gekrümmter Zielschuss ---------- */

/**
 * Simuliert eine Kugel vom Loch aus mit Winkel a und Tempo v im Drall (wie horizonSwirlShot, mit dem Schwenk des
 * Bosses) und sucht den Abschusswinkel, dessen gekrümmte Bahn durch das Ziel (tx, ty) läuft: Die Bahn wird bis zum Abstand des Ziels
 * verfolgt, der Winkelfehler dort vom Abschusswinkel abgezogen (vier Runden reichen). Liefert { a, path }.
 */
function horizonAimSolve(b, tx, ty, v) {
  const goalA = Math.atan2(ty - b.y, tx - b.x),
    goalD = Math.hypot(tx - b.x, ty - b.y),
    step = 1 / 30;
  let a = goalA,
    path = [];
  for (let round = 0; round < 4; round++) {
    const o = { x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v };
    path = [];
    for (let t = 0; t < 4 && Math.hypot(o.x - b.x, o.y - b.y) < goalD; t += step) {
      // Das Loch schwenkt mit dem Boss weiter (wie in upd), also die künftige Mitte einrechnen
      horizonSwirlShot(o, { x: b.open > 0 ? b.x : horSwayX(b.swT + t * HOR.swaySp[b.st]), y: b.y }, step);
      o.x += o.vx * step;
      o.y += o.vy * step;
      path.push(Math.round(o.x), Math.round(o.y));
    }
    // Winkelfehler am Zielabstand, auf -π..π gefaltet
    let err = Math.atan2(o.y - b.y, o.x - b.x) - goalA;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    a -= err;
  }
  // Fürs Leuchten genügt jeder dritte Punkt (hält auch den Online-Schnappschuss klein)
  return { a, path: path.filter((_, j) => j % 6 < 2) };
}

/** Zielschuss: Während der Vorwarnung folgt die leuchtende Bahn dem Piloten, danach fliegt die Salve diese Bahn. */
function updHorizonAim(b, dt) {
  const C = HOR.aim,
    v = ebs() * C.v;
  if (b.aimW > 0) {
    const p = lockTarget(b),
      sol = horizonAimSolve(b, p.x, p.y, v);
    b.aimA = sol.a;
    b.aimPath = sol.path;
    if ((b.aimW -= dt) <= 0) {
      b.aimN = C.n + (b.st == 3 ? 1 : 0);
      b.aimT = 0;
      b.aimPath = [];
    }
  }
  if (b.aimN > 0 && (b.aimT -= dt) <= 0) {
    b.aimT = C.gap;
    b.aimN--;
    eShot(b.x, b.y, b.aimA, v);
  }
}

/* ---------- Optik des Horizontfressers (ab v0.5.9, nur Zeichnen, ändert keinen Zustand) ---------- */

/** Lage der Augen auf dem Panzerkranz: Winkel (rad) und Abstand von der Mitte (Spielpixel), Größe. */
const HOR_EYES = [
  [-2.6, 34, 1],
  [-1.9, 37, 0.8],
  [-1.15, 33, 1.15],
  [-0.4, 38, 0.85],
  [0.35, 34, 1],
  [1.2, 36, 0.75],
  [2.0, 33, 0.9],
  [2.75, 37, 0.8]
];

/**
 * Tentakel: sieben lange Fangarme ragen hinter dem Leib hervor und winden sich langsam (Winkel drehen mit der Zeit,
 * jedes Glied schwingt versetzt). Dunkler Schlauch mit hellem Rand, Saugnäpfe und glühende Spitze.
 * x, y Mitte in Spielpixeln.
 */
function drawHorizonTentacles(b, x, y) {
  const n = 7,
    rage = b.rage ? 1.6 : 1;
  for (let i = 0; i < n; i++) {
    let a = (i / n) * TAU + tt * 0.12 + 0.3,
      px = x + Math.cos(a) * 52,
      py = y + Math.sin(a) * 46;
    const segs = 11;
    for (let j = 0; j < segs; j++) {
      const k = j / segs,
        // Krümmung: das Ende rollt sich ein und peitscht, wütend schneller
        bend = Math.sin(tt * 1.6 * rage + i * 1.9 + j * 0.45) * (0.12 + k * 0.28) + 0.09,
        len = 4.6 - k * 1.6,
        w = 5.2 * (1 - k * 0.75);
      a += bend;
      const nx = px + Math.cos(a) * len,
        ny = py + Math.sin(a) * len * 0.9;
      gxLine(px, py, nx, ny, w + 1.4, '#05030c', 1);
      gxLine(px, py, nx, ny, w, j % 2 ? '#2a2154' : '#3a2d70', 1);
      // Saugnäpfe auf der Innenseite
      if (j % 2 == 0 && j < segs - 2) gxCircle(nx + Math.cos(a + 1.57) * w * 0.3, ny + Math.sin(a + 1.57) * w * 0.3, 0.8, '#a58ae6', 0.8);
      px = nx;
      py = ny;
    }
    gxCircle(px, py, 1.2, '#ffd25e', 0.95); // glühende Spitze
    gxGlow(px, py, 7, '#ffb84a', 0.35 + 0.2 * Math.sin(tt * 5 + i));
  }
}

/**
 * Akkretionsscheibe: schräg liegender Ring aus glühender Materie, der um das Loch kreist. Die hintere Hälfte
 * (front = false) liegt hinter dem Leib, die vordere läuft vor ihm vorbei; so wirkt sie räumlich.
 */
function drawHorizonDisc(b, x, y, front) {
  const n = 48,
    tilt = -0.16; // leicht gekippt
  // Drei Bänder: innen heiß und schnell, außen kühler und langsamer (wie echte Akkretionsscheiben)
  for (const [ring, sp, w, cA, cB] of [
    [70, 1.1, 2, '#fff1c4', '#ffb84a'],
    [78, 0.8, 2, '#ffb84a', '#d4481a'],
    [87, 0.55, 1, '#d4481a', '#8a2412']
  ]) {
    let lx0 = null,
      ly0 = 0;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU,
        s = Math.sin(a),
        ex = Math.cos(a) * ring,
        px = x + ex,
        py = y + s * ring * 0.24 + ex * tilt;
      if (lx0 != null && front == s > 0) {
        // Helle Klumpen laufen um: Helligkeit hängt vom Winkel minus Zeit ab
        const hot = 0.5 + 0.5 * Math.sin(a * 3 - tt * sp * 3),
          col = hot > 0.6 ? cA : cB;
        gxLine(lx0, ly0, px, py, w, col, (front ? 0.75 : 0.4) * (0.5 + hot * 0.5));
      }
      lx0 = px;
      ly0 = py;
    }
  }
  if (front) gxGlow(x, y + 10, 80, '#ff7a26', 0.12);
}

/**
 * Augen auf dem Panzer: dunkle Höhle, gelbe Iris, Schlitzpupille, die zum nächsten Piloten blickt. Jedes Auge
 * blinzelt zu seiner eigenen Zeit (aus der Uhr, nicht gespeichert); wütend glühen sie rot, bei gebrochener Linse
 * reißen sie weit auf.
 */
function drawHorizonEyes(b, x, y, open) {
  // Nächster lebender Pilot als Blickziel (sonst nach unten)
  let tx = x,
    ty = y + 80,
    best = 1e9;
  for (const p of G.players) {
    if (!alive(p)) continue;
    const d = (p.x - b.x) ** 2 + (p.y - b.y) ** 2;
    if (d < best) ((best = d), (tx = lx(p.x)), (ty = lx(p.y)));
  }
  HOR_EYES.forEach(([a, r, sz], i) => {
    const ex = x + Math.cos(a) * r,
      ey = y + Math.sin(a) * r * 0.88,
      R = 3.4 * sz * (open ? 1.25 : 1),
      cyc = (tt * 0.23 + i * 0.37) % 1,
      shut = cyc < 0.045; // kurz geschlossen
    gxCircle(ex, ey, R + 1.2, '#05030c', 1); // Augenhöhle
    gxCircle(ex, ey - 0.6, R + 1.2, '#463a86', 0.5); // Lidwulst oben
    if (shut) {
      gxLine(ex - R, ey, ex + R, ey, 1, '#7b6cc0', 1);
      return;
    }
    // Iris: außen dunkler Ring, innen heller (so bleibt die Pupille im Licht erkennbar)
    gxCircle(ex, ey, R, b.rage ? '#8a1a12' : '#8a4a10', 1);
    gxCircle(ex, ey, R * 0.78, b.rage ? '#ff5a3a' : open ? '#fff1c4' : '#e8a030', 1);
    // Schlitzpupille, leicht zum Ziel verschoben
    const dx = tx - ex,
      dy = ty - ey,
      d = Math.hypot(dx, dy) || 1,
      ox = (dx / d) * R * 0.35,
      oy = (dy / d) * R * 0.35;
    gxRect(ex + ox - 0.75, ey + oy - R * 0.85, 1.5, R * 1.7, '#05030c', 1);
    gxRect(ex - R * 0.4, ey - R * 0.55, 1, 1, '#ffffff', 0.9); // Glanzpunkt
    gxGlow(ex, ey, 5 * sz, b.rage ? '#ff3a2a' : '#ffb84a', 0.15);
  });
}

/**
 * Einsturz: Fäden aus Licht, die spiralförmig in den Schlund stürzen und dabei heller werden (vor dem Leib).
 */
function drawHorizonInfall(b, x, y) {
  for (let i = 0; i < 5; i++) {
    const ph = (tt * 0.5 + i / 5) % 1; // 0 außen, 1 im Loch
    for (let j = 0; j < 6; j++) {
      const k = Math.min(1, ph + j * 0.03),
        r = 60 * (1 - k) + 12,
        a = i * 1.26 + k * 4.2,
        px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * r * 0.85;
      gxRect(Math.round(px), Math.round(py), 1, 1, k > 0.7 ? '#fff1c4' : '#ffb84a', (1 - j / 6) * (0.3 + k * 0.7));
    }
  }
}

/* ---------- Zeichnen (ändert keinen Zustand) ---------- */

/**
 * Ganzer Boss: Ereignishorizont, Sogwarnung, Tentakel, Scheibe, Körper, Augen, Linse mit ihren beiden Hälften bzw.
 * offenes Auge. Schatten und Leuchtüberzug der Boss-Bühne (BSHOW.pass) und der Abgang zeigen nur den Körper; die
 * Brennpunkte, gebündelten Schüsse, Löcher, Fäden und die Zielbahn kommen nur im normalen Bild dazu.
 */
function horDraw(b) {
  const fl = b.flash > 0 || rageBlink(b),
    x = lx(b.x),
    y = lx(b.y),
    open = b.open > 0 || b.dying,
    extra = !BSHOW.pass && !b.dying;
  // Dunkler Hof, im Kollaps der wachsende Ereignishorizont mit glühendem Rand
  gxRadial(x, y, 90, [[0, '#000000'], [0.4, 'rgba(10,5,20,0.85)'], [1, 'rgba(10,5,20,0)']], 0.9);
  if (extra && b.eh > 0) horDrawHorizon(b, x, y);
  if (extra && (b.suckW > 0 || b.suck > 0)) {
    // Sog: Ringe ziehen sich zur Mitte zusammen (Vorwarnung blinkt, danach dichter)
    for (let j = 0; j < 3; j++) {
      const r = lx(HOR.lensR) * 1.8 * (1 - ((tt * 1.2 + j / 3) % 1));
      gxRing(x, y, r, r * 0.8, '#ffd25e', b.suck > 0 ? 0.5 : ((tt * 8) | 0) % 2 ? 0.4 : 0.15);
    }
  }
  // Hinter dem Leib: Tentakel und die hintere Hälfte der Akkretionsscheibe
  drawHorizonTentacles(b, x, y);
  drawHorizonDisc(b, x, y, false);
  spr(SP.horBody, b.x, b.y, { sh: 12, fl });
  // Auf dem Panzer: Augen, die den Piloten folgen; Materie stürzt in Fäden in den Schlund
  drawHorizonEyes(b, x, y, open);
  drawHorizonInfall(b, x, y);
  drawHorizonDisc(b, x, y, true);
  if (!open) {
    // Geschlossene Linse: flimmernder Ring, darauf die beiden Hälften, die sich von unten mit Gold füllen
    gxRing(x, y, lx(HOR.lensR), lx(HOR.lensR) * 0.9, '#e8dcff', 0.2 + 0.08 * Math.sin(tt * 5));
    gxWave(x, y, (tt * 0.8) % 1, lx(HOR.lensR), 0.5);
    spr(SP.horCore, b.x, b.y, { tint: '#6a5a8a' });
    if (extra) for (const n of b.ln) horDrawHalf(b, n, x, y);
  } else {
    // Gebrochene Linse: nur noch ein Splitterkranz, das Auge glüht offen
    for (let j = 0; j < 10; j++) {
      const a = (j / 10) * TAU + tt * 0.3,
        r = lx(HOR.lensR) * (0.9 + 0.1 * Math.sin(j * 3));
      gxRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r * 0.9), 2, 1, '#e8dcff', 0.6);
    }
    gxGlow(x, y, 26, '#ffd25e', 0.6 + 0.2 * Math.sin(tt * 9));
    spr(SP.horCore, b.x, b.y, { fl });
  }
  if (!extra) return;
  for (const s of [0, 1]) horDrawFocus(b, s);
  horDrawFocusShots();
  for (const h of b.holes) {
    const hx = lx(h.x),
      hy = lx(h.y);
    gxRadial(hx, hy, 26, [[0, '#000000'], [0.5, 'rgba(30,15,60,0.7)'], [1, 'rgba(30,15,60,0)']], 0.9);
    gxRing(hx, hy, 8, 6, '#ffd25e', 0.7);
  }
  for (const f of b.th) horDrawThread(b, f);
  if (b.aimW > 0) {
    // Zielschuss: Die gekrümmte Bahn leuchtet als Punktkette auf, blinkt schneller kurz vor dem Schuss
    const fast = b.aimW < 0.35,
      a = ((tt * (fast ? 16 : 7)) | 0) % 2 ? 0.85 : 0.35;
    for (let j = 0; j < b.aimPath.length; j += 2)
      gxRect(snap(lx(b.aimPath[j])) - 0.5, snap(lx(b.aimPath[j + 1])) - 0.5, 1.5, 1.5, '#ffd25e', a);
    gxGlow(x, y, 18, '#ffd25e', 0.5 * a);
  }
}

/**
 * Linsenhälfte n am Ring: Leer ein dunkler Bogen, die Füllung steigt von unten an der Seite hinauf bis oben
 * (Gold), voll glüht sie weißgolden und pulsiert, solange sie nachglüht. Pixelpunkte, damit sie auch bei Grafik
 * "Klassisch" klar zu sehen ist.
 */
function horDrawHalf(b, n, x, y) {
  const R0 = lx(HOR.lensR),
    side = n.s ? -1 : 1, // links läuft der Winkel von unten (π/2) über π nach oben, rechts über 0
    steps = 24,
    hot = horHot(n),
    pulse = hot ? 0.75 + 0.25 * Math.sin(tt * 14) : 1,
    pt = k => {
      const a = Math.PI / 2 + side * k * Math.PI;
      return [x + Math.cos(a) * R0, y + Math.sin(a) * R0 * 0.9];
    };
  for (let j = 0; j < steps; j++) {
    const k0 = j / steps,
      k1 = (j + 1) / steps,
      [x0, y0] = pt(k0),
      [x1, y1] = pt(k1);
    if (k1 > n.g + 1e-6) {
      // Noch leer: dunkler Bogen mit hellen Lücken (zeigt, wohin die Füllung steigt)
      gxLine(x0, y0, x1, y1, 1.5, j % 2 ? '#4a3a8a' : '#8a7ad0', 0.8);
      continue;
    }
    const c = hot ? (j % 2 ? '#ffffff' : '#fff1c4') : '#ffc24a';
    gxLine(x0, y0, x1, y1, hot ? 3.5 : 2.5, '#1a0a02', 0.9 * pulse); // dunkler Saum, auch bei "Klassisch" klar
    gxLine(x0, y0, x1, y1, hot ? 2.5 : 1.5, c, pulse);
  }
  if (n.g > 0) gxGlow(x + (n.s ? 1 : -1) * R0 * 0.85, y, hot ? 30 : 16, hot ? '#fff1c4' : '#ffb84a', (hot ? 0.6 : 0.3) * pulse);
  if (n.fl > 0) gxGlow(x + (n.s ? 1 : -1) * R0 * 0.7, y + R0 * 0.4, 16, '#ffffff', 0.7);
}

/**
 * Brennpunkt s am Boden: goldene Ellipse mit umlaufenden Lichtpunkten und eine schwache Lichtbahn hinauf ins Auge.
 * Steht ein Pilot darin, leuchtet alles hell auf. Offen oder beim Brüllen nur ganz schwach (gerade nutzlos).
 */
function horDrawFocus(b, s) {
  const f = horFocus(b, s),
    F = HOR.foc,
    fx = lx(f.x),
    fy = lx(f.y),
    rx = lx(F.rx),
    ry = lx(F.ry),
    idle = b.open > 0 || b.sg > 0,
    on = !idle && G.players.some(p => alive(p) && horInFocus(b, p, s)),
    hot = horHot(b.ln[s]),
    a = idle ? 0.15 : on ? 0.95 : 0.5 + 0.2 * Math.sin(tt * 4 + s * 3),
    col = hot ? '#fff1c4' : '#ffd25e';
  gxRadial(fx, fy, rx * 1.2, [[0, on ? 'rgba(255,210,94,0.35)' : 'rgba(255,210,94,0.12)'], [1, 'rgba(255,210,94,0)']], idle ? 0.3 : 1);
  gxRing(fx, fy, rx, ry, col, a);
  // Lichtpunkte laufen um (zeigen: hier ist etwas aktiv)
  for (let j = 0; j < 8; j++) {
    const t = (j / 8) * TAU + tt * (on ? 3 : 1.2) * (s ? -1 : 1);
    gxRect(snap(fx + Math.cos(t) * rx) - 0.5, snap(fy + Math.sin(t) * ry) - 0.5, 1.5, 1.5, col, a);
  }
  if (idle) return;
  // Lichtbahn: gebogen nach außen, wie die gebündelten Schüsse fliegen
  const ex = lx(b.x),
    ey = lx(b.y),
    out = (s ? 1 : -1) * 50;
  gxBezier([fx, fy - ry], [fx + out, fy - 60], [ex + out * 1.4, ey + 50], [ex, ey + 10], col, on ? 0.35 : 0.12);
  if (on) gxGlow(fx, fy, rx * 1.4, '#ffd25e', 0.35);
}

/** Gebündelte Schüsse: goldener Lichtpunkt mit kurzem Schweif über der normalen Schussgrafik. */
function horDrawFocusShots() {
  for (const s of G.pb) {
    if (!s.fz) continue;
    const x = lx(s.x),
      y = lx(s.y),
      v = Math.hypot(s.vx, s.vy) || 1;
    gxLine(x - (s.vx / v) * 8, y - (s.vy / v) * 8, x, y, 2, '#ffb84a', 0.85);
    gxRect(snap(x) - 1.5, snap(y) - 1.5, 3, 3, '#fff1c4');
    gxGlow(x, y, 8, '#ffd25e', 0.55);
  }
}

/** Ereignishorizont im Kollaps: schwarze Scheibe mit glühendem Rand, an dem Lichtfäden kreisen. */
function horDrawHorizon(b, x, y) {
  const r = lx(b.eh);
  gxRadial(x, y, r * 1.15, [[0, '#000000'], [0.85, '#000000'], [1, 'rgba(0,0,0,0)']], 0.95);
  gxRing(x, y, r, r * 0.9, '#ff9a3a', 0.55 + 0.2 * Math.sin(tt * 6));
  for (let j = 0; j < 14; j++) {
    const a = (j / 14) * TAU - tt * 0.9;
    gxRect(snap(x + Math.cos(a) * r) - 0.5, snap(y + Math.sin(a) * r * 0.9) - 0.5, 1.5, 1.5, '#fff1c4', 0.8);
  }
}

/** Gezeitenfaden: blinkende Warnlinie vom Boden bis zum Loch, dann ein greller Strahl nach oben. */
function horDrawThread(b, f) {
  const T = HOR.th,
    x = lx(f.x),
    y0 = lx(b.y + 40),
    w = lx(T.w);
  if (f.t < T.warn) {
    if (f.t < 0) return;
    const k = f.t / T.warn,
      on = ((tt * (k > 0.7 ? 16 : 8)) | 0) % 2;
    for (let yy = LH - 4; yy > y0; yy -= 8) gxRect(x - w, yy, w * 2, 1.5, '#c8b0ff', on ? 0.35 + 0.4 * k : 0.15);
    gxRect(x - 0.5, y0, 1, LH - y0, '#e8dcff', 0.2 + 0.3 * k);
    return;
  }
  const k = clamp((T.warn + T.t - f.t) * 5, 0, 1);
  gxGlowLine(x, LH, x, y0, w * 1.6, '#8a6aff', 0.7 * k);
  gxRect(x - w * 0.5, y0, w, LH - y0, '#c8b0ff', 0.8 * k);
  gxRect(x - w * 0.15, y0, w * 0.3, LH - y0, '#ffffff', 0.9 * k);
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Wohin will Pilot p im Kampf gegen den Horizontfresser? Offen unter das Auge. Zu zweit nimmt jeder seinen
 * Brennpunkt (Pilot 1 links, Pilot 2 rechts). Allein füllt er die Hälfte, die schon Füllung hat, und fliegt zum
 * anderen Brennpunkt, sobald sie glüht. window.BAL_NOCOOP (BAL_NOCOOP=1): nur unter ihn (ohne Zug).
 * Gibt [x, y] oder null.
 */
function horBotGoal(p) {
  const b = G.boss;
  if (!b || b.k != 'horizon' || b.dying || b.intro > 0) return null;
  const duo = horDuo(b);
  if (window.BAL_NOCOOP || b.open > 0 || b.sg > 0) return [b.x + (duo ? (p.i ? 22 : -22) : 0), H - 90];
  let s;
  if (duo) s = p.i ? 1 : 0;
  else {
    const [l, r] = b.ln;
    if (horHot(l) != horHot(r)) s = horHot(l) ? 1 : 0;
    else if (l.g > 0 || r.g > 0) s = l.g >= r.g ? 0 : 1;
    else s = Math.abs(p.x - horFocus(b, 0).x) < Math.abs(p.x - horFocus(b, 1).x) ? 0 : 1;
  }
  const f = horFocus(b, s);
  return [f.x, f.y];
}

/** Gefahren für den Bot: Gezeitenfäden (schon kurz vor dem Strahl) und der Ereignishorizont. */
function horBotDanger(x, y) {
  const b = G.boss;
  if (!b || b.k != 'horizon' || b.dying) return 0;
  let d = 0;
  const T = HOR.th;
  for (const f of b.th) {
    if (f.t < T.warn - 0.55) continue;
    // Gefälle zum Rand des Bandes hin, sonst findet der Bot nicht hinaus
    const q = T.w + 24 - Math.abs(x - f.x);
    if (q > 0 && y > b.y) d += 4e5 + q * 8000;
  }
  if (b.eh > 0 && Math.hypot(x - b.x, y - b.y) < b.eh + 24) d += 4e5;
  // Kleine Löcher: weiter Abstand mit Gefälle (sie jagen, ein knappes Ausweichen reicht nicht)
  for (const h of b.holes) {
    const q = 90 - Math.hypot(x - h.x, y - h.y);
    if (q > 0) d += q * 5000;
  }
  return d;
}

SEC_EXT.push({ botGoal: horBotGoal, botDanger: horBotDanger });
