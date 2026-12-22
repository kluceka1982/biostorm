/* Biostorm · Ambossfürst (Endboss der Glutschmiede, LV 6), ab v0.6.21 "Härtebruch"

   Vorher kannte er nur ein Muster (Ventil zerschießen, er schwenkt in den Dampf, kühlt ab, Kern offen) und wurde
   nicht stärker. Jetzt kämpft er in drei Phasen nach seiner Energie:
   1. Esse (bis ANVIL.st2): Funkenring der Hammerarme, Lavabögen, Feuersäule über dem markierten Piloten.
   2. Hammerschläge (bis ANVIL.st3): Ein Hammerarm löst sich, zielt auf den markierten Piloten (Warnring folgt ihm
      und steht kurz vor dem Schlag still), schlägt ein: Schockring mit einer Lücke, an der Stelle bleibt eine
      Glutpfütze liegen. Dazu Lavabögen, Funkenring und Feuersäule.
   3. Weißglut: Gussrinnen. Flüssiges Eisen strömt in senkrechten Bahnen herab, eine Bahn bleibt frei (die Warnung
      zeigt vorher, wo), die Spalten unter den Ventilen auch. Zu zweit schlagen beide Hämmer zugleich, Glutregen
      fällt, die Weißglut des Panzers hält zu zweit kürzer.
   Koop-Zug Härtebruch (Pflicht): Glühendes Eisen, das man abschreckt, springt. Treffer auf den Panzer heizen ihn auf
   (ein Kranz aus Glutpunkten zeigt die Hitze), voll glüht er weiß. Nur wenn genau in der Weißglut ein Dampfventil
   an der Wand platzt, schreckt der Dampf ihn ab, der Panzer springt und der Kern liegt offen. Treffer füllen den
   Druck eines Ventils. Zu zweit pfeift es voll und bleibt eine Weile gespannt, dann sprengt es ein einzelner Schuss
   (kurz nach dem Spannen prallt noch alles ab, so platzt es nicht durch Schüsse, die schon unterwegs waren). Und zu
   zweit muss das Ventil ein anderer Pilot sprengen als der, der den Panzer weißglühend gemacht hat (Schmied und
   Löscher). Dampf ohne Weißglut kühlt den Panzer nur wieder ab.
   Allein (Ersatz, genauso Pflicht): Das Ventil platzt sofort, wenn sein Druck voll ist (es füllt sich schneller), die
   Weißglut hält länger, und macht ein Ladeschuss den Panzer weißglühend, hält sie lange (ANVIL.whiteCharge): genug
   Zeit, um selbst zum Ventil zu fliegen.
   Ohne den Zug splittert vom geschlossenen Panzer nur Schlacke ab (ANVIL.chip): sehr zäh. Hält die Weißglut, ohne
   abgeschreckt zu werden, entlädt sich die Hitze in einem Glutring und der Panzer kühlt halb ab.
   An jeder Phasenschwelle wird die Energie festgehalten: Er brüllt, schmiedet den Panzer neu (kalt, Kern zu) und
   beginnt die nächste Phase. So überspringt man keine Phase.

   Alles liegt in G.boss (geht mit jedem Snapshot an den Gast, nur der Gastgeber rechnet): st Phase, sg Restzeit des
   Brüllens, heat Hitze des Panzers 0..1, white Restzeit der Weißglut, wby Pilot, der sie entfacht hat, open Restzeit
   des offenen Kerns, vl Ventile [{ i, x, y, p Druck 0..1, arm gespannt, ag Schonfrist, by Pilot, blast Dampfstoß,
   re Sperre, fl }],
   ham Hammerarme, pools Glutpfützen, pour Gussrinnen, pillar Feuersäule.
   Globale Namen mit anvil/ANVIL_ (Sprites anvBody/anvArmor/anvArmorCool/anvCore/anvHammer/anvValve in
   js/sectorart.js, bewegte Teile drawAnvilForge und Funkenbögen forgeSpark in js/forge.js). Anbindung über
   BOSS_EXT.anvil (js/boss.js), Bot-Haken über SEC_EXT (botGoal, botFire, botDanger; tools/balance.mjs). */

/* ---------- Werte ---------- */

/**
 * Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * sway/swaySp Schwenken (Ausschlag, Tempo je Phase), hp Grundenergie (× Schwierigkeit, allein × soloHp),
 * st2/st3 Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt, surge so lange brüllt er an der Schwelle.
 * atk Pause zwischen zwei Angriffen je Phase.
 * Panzer: armorR halbe Größe der Trefferzone über dem Kern, heatFill so viel Schaden heizt ihn von kalt auf weiß,
 *   heatBase Hitze nach dem Neuschmieden (allein heatSolo, der Weg zum Ventil kostet schon Zeit), cool Abkühlung je Sekunde (je Phase), charge Faktor des Ladeschusses,
 *   white Dauer der Weißglut zu zweit, whiteSolo allein, whiteCharge allein nach einem Ladeschuss, whiteK3 Faktor in
 *   Phase 3 (nur zu zweit), over Glutring beim Verpuffen der Weißglut (Kugeln), overHeat Hitze danach.
 * Ventile: valveX Abstand vom Rand, valveR Trefferradius, valveFill so viel Schaden füllt den Druck (allein
 *   valveFillSolo, man muss erst zum Ventil fliegen), leak Druckverlust
 *   je Sekunde, arm so lange bleibt es zu zweit gespannt (danach entweicht der halbe Druck), armGrace so lange
 *   nach dem Spannen prallt noch alles ab, blast Dauer des Dampfstoßes, valveRe so lange ist das Ventil danach zu
 *   (allein × tw).
 * Kern: coreR, open offen zu zweit/allein, dmg Schadensfaktor offen, chip Anteil durch den geschlossenen Panzer.
 * pillar Feuersäule (w halbe Breite, warn, t Brenndauer, dmg). ham Hammerarme (sx/sy Schulter, aim Zielen, lock so
 *   lange steht der Ring vor dem Flug still, fly Flug, rest Liegen, back Rückflug, r Schlagradius, dmg, ring Kugeln im
 *   Schockring, gap halbe Lücke im Bogenmaß, pool Dauer der Glutpfütze, poolR Radius, poolDmg Schaden).
 * pour Gussrinnen (n Bahnen, w halbe Breite, edge Abstand der äußeren Bahnen von den Ventilspalten, warn, t Fließen,
 *   dmg).
 */
const ANVIL = {
  restY: 150,
  sway: 150,
  swaySp: [0, 0.5, 0.55, 0.62],
  hp: 240,
  soloHp: 0.31,
  st2: 0.6,
  st3: 0.25,
  surge: 1.6,
  atk: [0, 2.0, 1.85, 1.7],
  bodyR: 70,
  halfW: 64,
  armorR: 28,
  heatFill: 36,
  heatBase: 0.2,
  heatSolo: 0.45,
  cool: [0, 0.05, 0.06, 0.08],
  charge: 2,
  white: 2.6,
  whiteSolo: 3,
  whiteCharge: 6,
  whiteK3: 0.85,
  over: 14,
  overHeat: 0.45,
  valveX: 40,
  valveDy: 6,
  valveR: 14,
  valveFill: 24,
  valveFillSolo: 10,
  leak: 0.05,
  arm: 3,
  armGrace: 0.8,
  blast: 0.9,
  valveRe: 2.5,
  coreR: 26,
  open: 4,
  openSolo: 7,
  dmg: 1,
  chip: 0.05,
  pillar: { w: 22, warn: 1, t: 1.2, dmg: 28 },
  ham: { sx: 84, sy: 10, aim: 1.1, lock: 0.35, fly: 0.28, rest: 0.9, back: 0.5, r: 46, dmg: 26, ring: 12, gap: 0.7, pool: 5, poolR: 32, poolDmg: 14 },
  pour: { n: 5, w: 46, edge: 50, warn: 1.3, t: 2, dmg: 24 }
};
// Energie, Höhe und Solo-Faktor liest mkBossBody (js/boss.js) wie bei allen Bossen aus BOSS_CFG
BOSS_CFG.anvil = ANVIL;

/* ---------- Kleine Helfer ---------- */

/** Spielen gerade zwei lebende Piloten? Nur dann gilt die Rollenteilung Schmied/Löscher. */
const anvilDuo = b => !b.solo && G.players.filter(alive).length > 1;

/** Schulter des Hammerarms s (0 links, 1 rechts), an der der Hammer hängt. */
const anvilShoulder = (b, s) => ({ x: b.x + (s ? 1 : -1) * ANVIL.ham.sx, y: b.y + ANVIL.ham.sy });

/**
 * Mitte der Gussrinne k: gleichmäßig zwischen den beiden Ventilspalten verteilt (die Spalten unter den Ventilen
 * bleiben immer frei, sonst könnte in der Weißglut niemand löschen).
 */
const anvilLaneX = k => {
  const x0 = ANVIL.valveX + ANVIL.pour.edge,
    x1 = W - ANVIL.valveX - ANVIL.pour.edge;
  return x0 + ((x1 - x0) * (k + 0.5)) / ANVIL.pour.n;
};

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function anvilGate(b) {
  if (b.st == 1) return b.max * ANVIL.st2;
  if (b.st == 2) return b.max * ANVIL.st3;
  return 0;
}

/**
 * Schaden am Kern: hält die Energie an der Schwelle der nächsten Phase fest. Erreicht er sie, brüllt er, schmiedet
 * den Panzer neu und wechselt die Phase.
 */
function anvilDamage(b, amt, by) {
  const gate = anvilGate(b);
  b.hp = Math.max(gate, b.hp - amt);
  b.flash = 0.05;
  if (b.hp <= 0) return bossDie(b, by);
  if (gate && b.hp <= gate) anvilSurge(b);
}

/** Phasenwechsel: Brüllen, Panzer neu geschmiedet (kalt, Kern zu), laufende Angriffe brechen ab. */
function anvilSurge(b) {
  b.st++;
  bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
  b.sg = ANVIL.surge;
  b.mi = 0;
  b.open = 0;
  b.white = 0;
  b.heat = ANVIL.heatBase;
  b.pour = null;
  b.pillar = null;
  for (const h of b.ham) if (h.ph == 'aim') h.ph = 'idle';
  addShake(4);
  sfx(b.st == 3 ? 'bossRage' : 'bossRoar');
  sfx(sfxHas('anvil') ? 'anvil' : 'boomBig');
  pfxNet('burst', b.x, b.y, 1.8, '#ffb070');
  if (b.st == 3) b.rage = 1; // Wut-Leuchten der Boss-Bühne und höheres Feuer aus den Schloten
}

/* ---------- Anlegen und Ablauf ---------- */

BOSS_EXT.anvil = {
  /** Anlegen: Energie, Phase 1, Panzer rotglühend, zwei Dampfventile an den Wänden, Hämmer an den Schultern. */
  mk(b) {
    b.hp = b.max = ANVIL.hp * b.hk;
    b.r = ANVIL.bodyR;
    b.st = 1;
    b.sg = 0;
    b.mi = 0; // Zähler der Angriffe (Reihenfolge je Phase)
    b.heat = ANVIL.heatBase;
    b.white = 0;
    b.wby = -1;
    b.wfl = 0; // Aufblitzen beim Erreichen der Weißglut
    b.open = 0;
    b.swT = 0;
    b.slam = 0; // Ausholen der Hammerarme beim Funkenring (Bildanimation)
    b.pillar = null;
    b.pour = null;
    b.pools = [];
    b.ham = [0, 1].map(s => ({ s, ph: 'idle', t: 0, x: 0, y: 0, tx: 0, ty: 0, o: 0 }));
    b.hamNext = 0;
    b.vl = [0, 1].map(i => ({ i, x: i ? W - ANVIL.valveX : ANVIL.valveX, y: 0, p: 0, arm: 0, ag: 0, by: -1, blast: 0, re: 0, fl: 0 }));
  },

  /** Pro Bild: Schwenken, Panzer, Ventile, Hämmer, Pfützen, Rinnen, Feuersäule und die Angriffe der Phase. */
  upd(b, dt) {
    // Schwenken; offen steht er erstarrt (das Fenster soll sich lohnen)
    if (!(b.open > 0)) b.swT += dt * ANVIL.swaySp[b.st];
    b.x = W / 2 + ANVIL.sway * Math.sin(b.swT);
    b.slam = Math.max(0, b.slam - dt * 2);
    anvilUpdArmor(b, dt);
    anvilUpdValves(b, dt);
    anvilUpdHammers(b, dt);
    anvilUpdPools(b, dt);
    anvilUpdPour(b, dt);
    anvilUpdPillar(b, dt);

    // Brüllen an der Schwelle: unverwundbar, keine Angriffe
    if (b.sg > 0) {
      b.sg -= dt;
      return;
    }
    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = (ANVIL.atk[b.st] / Math.min(1.6, G.D)) * (b.open > 0 ? 1.4 : 1);
    anvilAttack(b);
  },

  /**
   * Treffer: zuerst die Ventile (Druck), dann der Panzer über dem Kern (offen voller Schaden, sonst Hitze und ein
   * Hauch Schaden). Unter dem Kern liegt ein Schusskanal durch den Leib, sonst prallt alles an der Glut ab.
   */
  hit(b, bl) {
    for (const v of b.vl) {
      if ((bl.x - v.x) ** 2 + (bl.y - v.y) ** 2 >= (ANVIL.valveR + 4) ** 2) continue;
      anvilHitValve(b, v, bl);
      return 1;
    }
    const dx = Math.abs(bl.x - b.x),
      dy = Math.abs(bl.y - b.y),
      onArmor = dx < ANVIL.armorR && dy < ANVIL.armorR + 6;
    if (b.sg > 0) {
      if (Math.hypot(dx, dy) < b.r + 2) {
        clink(bl);
        return 1;
      }
      return 0;
    }
    if (onArmor) {
      if (b.open > 0) {
        sfx('hit', 0, 0, bl.x);
        pfxNet('bhit', bl.x, bl.y);
        anvilDamage(b, bl.d * ANVIL.dmg, bl.o);
      } else anvilHeat(b, bl);
      return 1;
    }
    if (inShotLane(bl, b.x, b.y, ANVIL.armorR)) return 0; // Schusskanal zum Panzer
    if (Math.hypot(dx, dy) < b.r + 2) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziele für Suchsporen: offen der Kern, sonst der Panzer und die Ventile, die Druck annehmen. */
  targets(b, t) {
    t.push({ x: b.x, y: b.y });
    if (!(b.open > 0)) for (const v of b.vl) if (!(v.re > 0)) t.push(v);
  },

  /**
   * Körperkontakt: Körper und Hammerarme an den Schultern. Ein geworfener Hammer trifft nur im Schlagradius am
   * Ziel (der Flug quer durchs Feld käme ohne Warnung und wäre unfair).
   */
  touch(b, p, hit) {
    if (hit(b.x, b.y, b.r - 8)) return true;
    return b.ham.some(h => {
      const q = anvilShoulder(b, h.s);
      return h.ph == 'idle' && hit(q.x, q.y, 16);
    });
  },

  /** Zeichnen (ändert keinen Zustand, auch für Schatten und Leuchtüberzug der Boss-Bühne). */
  draw(b) {
    anvilDraw(b);
  }
};

/* ---------- Härtebruch: Panzer und Ventile ---------- */

/**
 * Panzer fortschreiben: Die Weißglut läuft ab (verpufft sie ungelöscht, entlädt sie sich in einem Glutring und der
 * Panzer kühlt halb ab), sonst kühlt er langsam. Der offene Kern schließt sich nach seiner Zeit (glüht neu auf).
 */
function anvilUpdArmor(b, dt) {
  b.wfl = Math.max(0, b.wfl - dt);
  if (b.white > 0) {
    b.white -= dt;
    if (b.white <= 0) {
      b.white = 0;
      b.heat = ANVIL.overHeat;
      b.wby = -1;
      ring(b.x, b.y + 20, ANVIL.over, ebs() * 0.7, b.t);
      sfx('overheat');
      pfxNet('burst', b.x, b.y, 1.2, '#ffd27a');
    }
  } else if (!(b.open > 0)) b.heat = Math.max(0, b.heat - ANVIL.cool[b.st] * dt);
  if (b.open > 0) {
    b.open -= dt;
    gauge(b, b.open);
    if (b.open <= 0) {
      // Neu geschmiedet: Panzer schließt sich und glüht rot auf (hörbar, Funken)
      b.open = 0;
      b.heat = anvilDuo(b) ? ANVIL.heatBase : ANVIL.heatSolo;
      sfx('charge');
      pfxNet('burst', b.x, b.y, 1.2, '#ffb070');
    }
  }
}

/**
 * Treffer auf den geschlossenen Panzer: Hitze steigt (Ladeschuss stärker), ein Hauch Schaden splittert ab. Voll glüht
 * er weiß: zu zweit kurz, allein länger, allein nach einem Ladeschuss lange. Merkt sich, wer ihn entfacht hat.
 */
function anvilHeat(b, bl) {
  const big = bl.k == 'C';
  anvilDamage(b, bl.d * diffChip(ANVIL.chip), bl.o); // alter Weg × Stufe (js/diff.js)
  if (b.white > 0) {
    // Weißglühend: Funken sprühen, mehr Hitze geht nicht
    pfxNet('sparks', bl.x, bl.y, 2, '#fff4c8', -Math.PI / 2, 1.2, 50, 140, 0.3);
    sfx('clink', 0, 0, bl.x);
    return;
  }
  b.heat = Math.min(1, b.heat + (bl.d * (big ? ANVIL.charge : 1)) / ANVIL.heatFill);
  // Rückmeldung: Funken, je heißer desto heller
  pfxNet('sparks', bl.x, bl.y, big ? 10 : 2, b.heat > 0.7 ? '#ffd27a' : '#ff8a3a', -Math.PI / 2, 1.1, 40, 120, 0.35);
  sfx(big || b.heat > 0.5 ? 'hit' : 'clink', 0, 0, bl.x);
  if (b.heat < 1) return;
  // Weißglut
  const k3 = b.st == 3 && anvilDuo(b) ? ANVIL.whiteK3 : 1; // allein bleibt die Weißglut gleich lang
  b.white = (anvilDuo(b) ? ANVIL.white : big ? ANVIL.whiteCharge : ANVIL.whiteSolo) * k3;
  b.wby = bl.o ? bl.o.i : 0;
  b.wfl = 0.25;
  sfx('sizzle');
  pfxNet('burst', b.x, b.y, 1, '#fff4c8');
}

/**
 * Treffer auf Ventil v: Druck steigt (Ladeschuss doppelt), voll pfeift es und ist gespannt. Ein Treffer auf ein
 * gespanntes Ventil (nach der Schonfrist) sprengt es. Gesperrte Ventile (nach einem Dampfstoß und solange der Kern
 * offen ist) lassen Schüsse abprallen.
 */
function anvilHitValve(b, v, bl) {
  if (v.re > 0 || v.blast > 0 || b.open > 0 || b.sg > 0 || v.ag > 0) {
    clink(bl);
    return;
  }
  v.by = bl.o ? bl.o.i : 0;
  v.fl = 0.06;
  pfxNet('sparks', bl.x, bl.y, 2, '#dff6ff', -Math.PI / 2, 1, 30, 90, 0.3);
  if (v.arm > 0) return anvilBlast(b, v);
  v.p = Math.min(1, v.p + (bl.d * (bl.k == 'C' ? 2 : 1)) / (anvilDuo(b) ? ANVIL.valveFill : ANVIL.valveFillSolo));
  sfx(v.p > 0.7 ? 'tick' : 'clink', 0, 0, bl.x);
  if (v.p < 1) return;
  // Allein platzt das Ventil sofort (man fliegt in der Weißglut hin und hält drauf)
  if (!anvilDuo(b)) return anvilBlast(b, v);
  // Zu zweit gespannt: pfeift, hält eine Weile, kurze Schonfrist gegen Schüsse, die schon unterwegs waren
  v.arm = ANVIL.arm;
  v.ag = ANVIL.armGrace;
  sfx('charge');
}

/**
 * Ventil platzt: Ein Dampfstoß schießt quer zum Ambossfürsten. Glüht der Panzer weiß (zu zweit: entfacht von einem
 * anderen Piloten), schreckt der Dampf ihn ab und er springt (Härtebruch). Sonst kühlt er nur ab.
 */
function anvilBlast(b, v) {
  v.p = 0;
  v.arm = 0;
  v.blast = ANVIL.blast;
  v.re = ANVIL.valveRe * b.tw;
  sfx('sizzle');
  pfxNet('burst', v.x, v.y, 0.8, '#e8f4ff');
  if (b.white > 0 && (!anvilDuo(b) || v.by != b.wby)) anvilQuench(b);
  else {
    // Zu früh oder vom Schmied selbst: Der Dampf kühlt den Panzer nur ab
    b.white = 0;
    b.wby = -1;
    b.heat = 0;
    sfx('powerdown');
  }
}

/** Härtebruch: Der Panzer springt, der Kern liegt offen (allein länger). */
function anvilQuench(b) {
  b.white = 0;
  b.wby = -1;
  b.heat = 0;
  b.open = anvilDuo(b) ? ANVIL.open : ANVIL.openSolo;
  for (const v of b.vl) v.p = v.arm = 0; // die Ventile sind verriegelt, solange der Kern offen ist
  addShake(3);
  sfx('crack');
  sfx('thaw');
  pfxNet('burst', b.x, b.y, 1.5, '#dff6ff');
  pfxNet('sparks', b.x, b.y, 22, '#ffd27a', null, 0, 90, 240, 0.6); // abplatzende Panzerschuppen
}

/** Ventile: Dampfstoß klingt ab, Sperre läuft ab, gespannt hält eine Weile, sonst entweicht der Druck langsam. */
function anvilUpdValves(b, dt) {
  for (const v of b.vl) {
    v.y = b.y + ANVIL.valveDy;
    v.fl = Math.max(0, v.fl - dt);
    v.ag = Math.max(0, v.ag - dt);
    v.blast = Math.max(0, v.blast - dt);
    if (v.arm > 0) {
      v.arm -= dt;
      if (v.arm <= 0) {
        // Zu lange gewartet: Das Ventil bläst die Hälfte des Drucks ab
        v.arm = 0;
        v.p = 0.5;
        sfx('sizzle');
      }
      continue;
    }
    if (v.re > 0) {
      v.re -= dt;
      if (v.re <= 0) {
        v.re = 0;
        sfx('lock');
      }
    }
    v.p = Math.max(0, v.p - ANVIL.leak * dt);
  }
}

/* ---------- Angriffe ---------- */

/** Wählt den nächsten Angriff nach Phase (offen nur Lavabögen und Funkenring). */
function anvilAttack(b) {
  const live = G.players.filter(alive);
  if (!live.length) return;
  const list = [0, ['slam', 'spit', 'pillar', 'spit'], ['hammer', 'spit', 'slam', 'hammer', 'pillar'], ['pour', 'hammer', 'spit', 'hammer', 'embers', 'slam']][b.st],
    m = b.open > 0 ? (b.mi % 2 ? 'spit' : 'slam') : list[b.mi % list.length];
  b.mi++;
  if (m == 'slam') {
    // Hammerarme schlagen zusammen: Ring aus Funken (in Phase 3 zwei versetzte Ringe)
    b.slam = 1;
    sfx(sfxHas('anvil') ? 'anvil' : 'boomBig');
    ring(b.x, b.y + 30, 12, ebs() * 0.85, b.t);
    if (b.st == 3) ring(b.x, b.y + 30, 12, ebs() * 0.65, b.t + 0.26);
  }
  if (m == 'spit') {
    // Lavabögen: drei (ab Phase 2 vier, Phase 3 fünf) Brocken im hohen Bogen auf den Zielpiloten
    const p = target(b.x, b.y),
      n = 2 + b.st;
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
  if (m == 'hammer') {
    // Phase 2 abwechselnd ein Hammer, Phase 3 zu zweit beide (auf beide Piloten verteilt), allein weiter einer
    const n = b.st == 3 && anvilDuo(b) ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const s = b.hamNext++ % 2,
        h = b.ham[s];
      if (h.ph != 'idle') continue;
      h.ph = 'aim';
      h.t = 0;
      h.o = G.players.indexOf(live[(s + k) % live.length]);
      sfx('lock');
    }
  }
  if (m == 'pour' && !b.pour) {
    // Gussrinnen: eine Bahn bleibt frei (dazu immer die Spalten unter den Ventilen)
    b.pour = { t: 0, gap: (Math.random() * ANVIL.pour.n) | 0 };
    sfx('charge');
  }
  if (m == 'embers') for (let j = 0; j < 7; j++) G.en.push(mkE('ember', { x: R(80, W - 80), y: -10 - j * 20, vx: R(-20, 20), vy: R(20, 80), t: 0 }));
}

/**
 * Hammerarme: zielen (Ring folgt dem Piloten, steht zuletzt still), fliegen, schlagen ein (Schockring mit Lücke,
 * Glutpfütze), liegen kurz und fliegen an die Schulter zurück.
 */
function anvilUpdHammers(b, dt) {
  const A = ANVIL.ham;
  for (const h of b.ham) {
    if (h.ph == 'idle') continue;
    h.t += dt;
    const s = anvilShoulder(b, h.s);
    if (h.ph == 'aim') {
      h.x = s.x;
      h.y = s.y;
      const p = G.players[h.o];
      if (h.t < A.aim - A.lock && p && alive(p)) {
        // Nie in die Spalten unter den Ventilen: dort bliebe sonst eine Glutpfütze liegen und versperrte das Löschen
        const edge = ANVIL.valveX + ANVIL.ham.r + 24;
        h.tx = clamp(p.x, edge, W - edge);
        h.ty = clamp(p.y, 280, H - 40);
      }
      if (h.t >= A.aim) {
        h.ph = 'fly';
        h.t = 0;
      }
    } else if (h.ph == 'fly') {
      const k = Math.min(1, h.t / A.fly);
      h.x = s.x + (h.tx - s.x) * k;
      h.y = s.y + (h.ty - s.y) * k * k; // beschleunigt nach unten
      if (k >= 1) anvilHammerImpact(b, h);
    } else if (h.ph == 'rest') {
      if (h.t >= A.rest) {
        h.ph = 'back';
        h.t = 0;
      }
    } else if (h.ph == 'back') {
      const k = Math.min(1, h.t / A.back);
      h.x = h.tx + (s.x - h.tx) * k;
      h.y = h.ty + (s.y - h.ty) * k;
      if (k >= 1) h.ph = 'idle';
    }
  }
}

/** Einschlag eines Hammers: Schaden im Schlagradius, Schockring mit einer Lücke, Glutpfütze bleibt liegen. */
function anvilHammerImpact(b, h) {
  const A = ANVIL.ham;
  h.ph = 'rest';
  h.t = 0;
  h.x = h.tx;
  h.y = h.ty;
  for (const p of G.players) if (alive(p) && Math.hypot(p.x - h.x, p.y - h.y) < A.r) hurt(p, A.dmg);
  // Schockring: die Lücke zeigt zufällig in eine Richtung (man sieht sie, weil dort keine Funken fliegen)
  const gap = R(0, TAU);
  for (let j = 0; j < A.ring; j++) {
    const a = gap + A.gap + (j / A.ring) * (TAU - 2 * A.gap);
    eShot(h.x, h.y, a, ebs() * 0.65);
  }
  b.pools.push({ x: h.x, y: h.y, t: 0 });
  if (b.pools.length > 4) b.pools.shift();
  addShake(3);
  sfx(sfxHas('anvil') ? 'anvil' : 'boomBig');
  pfxNet('burst', h.x, h.y, 1.2, '#ff9a3a');
  pfxNet('sparks', h.x, h.y, 14, '#ffc24a', null, 0, 80, 220, 0.5);
}

/** Glutpfützen: brennen eine Weile und verletzen, wer darüber fliegt. */
function anvilUpdPools(b, dt) {
  const A = ANVIL.ham;
  for (const q of b.pools) {
    q.t += dt;
    for (const p of G.players) if (alive(p) && Math.hypot(p.x - q.x, p.y - q.y) < A.poolR) hurt(p, A.poolDmg);
  }
  b.pools = b.pools.filter(q => q.t < A.pool);
}

/** Gussrinnen: Warnung, dann fließt flüssiges Eisen in allen Bahnen außer der freien herab. */
function anvilUpdPour(b, dt) {
  const P = b.pour,
    C = ANVIL.pour;
  if (!P) return;
  const before = P.t;
  P.t += dt;
  if (before < C.warn && P.t >= C.warn) sfx(sfxHas('magma') ? 'magma' : 'laser');
  if (P.t >= C.warn)
    for (const p of G.players) {
      if (!alive(p) || p.y < b.y + 50) continue;
      for (let k = 0; k < C.n; k++) if (k != P.gap && Math.abs(p.x - anvilLaneX(k)) < C.w + 6) hurt(p, C.dmg);
    }
  if (P.t > C.warn + C.t) b.pour = null;
}

/** Feuersäule: Vorwarnung, dann Brennen an der gemerkten Stelle (trifft jeden darunter). */
function anvilUpdPillar(b, dt) {
  const C = ANVIL.pillar,
    P = b.pillar;
  if (!P) return;
  const before = P.t;
  P.t += dt;
  if (before < C.warn && P.t >= C.warn) sfx(sfxHas('magma') ? 'magma' : 'laser');
  if (P.t >= C.warn) for (const p of G.players) if (alive(p) && Math.abs(p.x - P.x) < C.w + 6 && p.y > b.y) hurt(p, C.dmg);
  if (P.t > C.warn + C.t) b.pillar = null;
}

/* ---------- Zeichnen (ändert keinen Zustand) ---------- */

/** Mischt zwei Farben '#rrggbb' im Verhältnis k (0 = a, 1 = c). */
function anvilMix(a, c, k) {
  const h = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16)),
    A = h(a),
    C = h(c);
  return '#' + A.map((v, i) => Math.round(v + (C[i] - v) * clamp(k, 0, 1)).toString(16).padStart(2, '0')).join('');
}

/**
 * Ganzer Boss: Bodengefahren (nicht im Schatten), Dampf, Körper, Hammerarme, Panzer mit Glutkranz, Kern, Ventile,
 * fliegende Hämmer, Feuersäule und Zielmarke.
 */
function anvilDraw(b) {
  const fl = b.flash > 0 || rageBlink(b) || (b.sg > 0 && ((tt * 16) | 0) % 2),
    x = lx(b.x),
    y = lx(b.y),
    hk = b.white > 0 ? 1 : clamp(b.heat, 0, 1),
    open = b.open > 0 || b.dying;
  if (!BSHOW.pass) {
    for (const q of b.pools) anvilDrawPool(q);
    if (b.pour) anvilDrawPour(b);
  }
  for (const v of b.vl) anvilDrawSteam(b, v);
  // Glut-Hof: je heißer, desto größer und unruhiger (offen nur ein kalter Schimmer)
  if (open) gxGlow(x, y, 40, '#7fe0ff', 0.2);
  else gxGlow(x, y, 46 + hk * 20, b.white > 0 ? '#fff4c8' : '#ff6a2a', 0.15 + hk * 0.15 + 0.05 * Math.sin(tt * 7));
  spr(SP.anvBody, b.x, b.y, { sh: 12, fl });
  drawAnvilForge(b, x, y, hk);
  // Hammerarme an den Schultern: holen beim Funkenring aus (slam 1 → 0); ein geworfener Hammer fehlt hier
  const swing = Math.sin(b.slam * Math.PI) * 10,
    H2 = SP.anvHammer;
  for (const h of b.ham) {
    const sd = h.s ? 1 : -1;
    if (h.ph == 'idle') gxImg(H2.img, x + sd * (42 + swing) - H2.w / 2, y + 4 - swing * 0.6 - H2.h / 2, { flip: sd < 0 });
    else if (h.ph == 'aim') {
      // Zielt: Hammer zittert hochgerissen über der Schulter, Gelenk glüht
      const j = Math.sin(tt * 40) * 1;
      gxImg(H2.img, x + sd * 46 - H2.w / 2 + j, y - 8 - H2.h / 2, { flip: sd < 0 });
      gxGlow(x + sd * 42, y - 4, 10, '#ffb84a', 0.6);
    }
  }
  anvilDrawArmor(b, x, y, hk, open);
  for (const v of b.vl) anvilDrawValve(b, v);
  for (const h of b.ham) if (h.ph != 'idle' && h.ph != 'aim') anvilDrawHammer(b, h);
  if (!BSHOW.pass) for (const h of b.ham) if (h.ph == 'aim') anvilDrawAim(h);
  if (!BSHOW.pass) anvilDrawPillar(b);
  if (b.pillar && b.pillar.t < ANVIL.pillar.warn && !b.dying) reticle(lockTarget(b), ((tt * 6) | 0) % 2 ? '#ffc24a' : '#ff6a2a');
}

/**
 * Panzer über dem Kern. Geschlossen: dunkle Schlacke, darüber das glühende Blech je nach Hitze; ein Kranz aus zwölf
 * Glutpunkten zeigt die Hitze als Anzeige (feste Pixel, auch bei "Klassisch" klar). Weißglut: Kranz und Panzer
 * blinken weiß (das Zeichen für den Löscher). Offen: Kern schimmert kalt, der Panzer hängt gesprungen darum.
 */
function anvilDrawArmor(b, x, y, hk, open) {
  const AR = SP.anvArmor,
    AC = SP.anvArmorCool;
  if (open) {
    gxGlow(x, y, 18, '#7fe0ff', 0.35 + 0.15 * Math.sin(tt * 8));
    spr(SP.anvCore, b.x, b.y, { fl: b.flash > 0 });
    // Gesprungener Panzer: vier Schollen leicht nach außen gerückt, Sprünge leuchten kalt
    for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]])
      gxImg(AC.img, x - AC.w / 2 + dx, y - AC.h / 2 + dy, { a: 0.28 });
    for (const [ax, ay, bx, by] of [[-12, -14, -2, 0], [12, -14, 2, 0], [-14, 12, -2, 0], [14, 12, 2, 0]])
      gxLine(x + ax, y + ay, x + bx, y + by, 1.5, '#bff4ff', 0.9);
    return;
  }
  spr(SP.anvCore, b.x, b.y, {});
  gxImg(AC.img, x - AC.w / 2, y - AC.h / 2, {});
  gxImg(AR.img, x - AR.w / 2, y - AR.h / 2, { a: 0.25 + hk * 0.75 });
  const white = b.white > 0,
    blink = white && (((tt * 10) | 0) % 2 || b.white > 1.2);
  if (white) {
    // Weißglut: Blech leuchtet weiß (additiv, auch bei "Klassisch"), kurz vor dem Verpuffen schneller Blinken
    gxImg(AR.img, x - AR.w / 2, y - AR.h / 2, { add: true, tint: '#ffffff', a: blink ? 0.9 : 0.45 });
    gxCircle(x, y, 6, '#fff8e0', blink ? 1 : 0.6);
    gxGlow(x, y, 20, '#fff4c8', 0.35 + 0.15 * Math.sin(tt * 20));
  }
  if (b.wfl > 0) gxCircle(x, y, 22 * (1 - b.wfl * 2) + 6, '#ffffff', b.wfl * 3);
  // Glutkranz: zwölf Punkte, so viele leuchten, wie der Panzer heiß ist (rot → gelb → weiß)
  const n = 12,
    lit = white ? n : Math.floor(hk * n + 0.001);
  for (let j = 0; j < n; j++) {
    const a = -Math.PI / 2 + (j / n) * TAU,
      px = snap(x + Math.cos(a) * 31),
      py = snap(y + Math.sin(a) * 27);
    const c = j >= lit ? '#2a1410' : white ? (blink ? '#ffffff' : '#ffe6a0') : anvilMix('#c8321a', '#ffd25e', j / n);
    gxRect(px - 1, py - 1, 4, 4, '#0e0806', 0.95);
    gxRect(px, py, 2, 2, c);
    if (j < lit) gxGlow(px + 1, py + 1, 4, c, 0.5);
  }
  if (!white && hk > 0.5) gxGlow(x, y, 12 + hk * 8, '#fff4c8', (hk - 0.5) * (0.5 + 0.15 * Math.sin(tt * 20)));
  gxHeat(x, y - 30, 40, hk);
}

/**
 * Dampfventil an der Wand: Druck als schmaler Balken neben dem Rad (fest gezeichnet), Rad blinkt cyan, sobald der
 * Panzer weiß glüht (jetzt sprengen!). Gesperrt dunkel mit Dampfresten.
 */
function anvilDrawValve(b, v) {
  const S = v.re > 0 || v.blast > 0 ? SP.anvValveOpen : SP.anvValve,
    X = lx(v.x),
    Y = lx(v.y),
    sd = v.i ? -1 : 1;
  gxImg(S.img, X - S.w / 2, Y - S.h / 2, { flip: v.i == 1 });
  if (v.fl > 0) gxCircle(X, Y, 7, '#ffffff', 0.7);
  if (v.re > 0 || b.open > 0) return;
  // Druckbalken (unten nach oben); gespannt voll weiß, das Rad zittert und Dampf zischt aus der Kappe
  const bx = X + sd * 10,
    h = 14,
    armed = v.arm > 0,
    f = armed ? h : Math.round(v.p * h);
  gxRect(bx - 1, Y - h / 2 - 1, 3, h + 2, '#0e0806', 0.9);
  gxRect(bx, Y + h / 2 - f, 1, f, armed ? '#ffffff' : '#7fe0ff');
  if (armed) {
    for (let j = 0; j < 3; j++) {
      const c = (tt * 3 + j / 3) % 1;
      gxCircle(X + Math.sin(tt * 30 + j) * 1, Y - 8 - c * 10, 1.5 + c * 2.5, '#e8f4ff', 0.6 * (1 - c));
    }
    gxRing(X, Y, 8, 8, '#ffffff', 0.5 + 0.3 * Math.sin(tt * 18));
  }
  // Weißglut: Rad blinkt kalt (das Zeichen, das Ventil jetzt zu sprengen)
  if (b.white > 0 && ((tt * 8) | 0) % 2) {
    gxCircle(X, Y, 9, '#bff4ff', 0.55);
    gxGlow(X, Y, 16, '#7fe0ff', 0.8);
  } else if (((tt * 2) | 0) % 2) gxGlow(X, Y, 8, '#ffe14a', 0.3);
}

/** Dampfstoß eines geplatzten Ventils: weiße Schwaden quer bis an den Leib des Ambossfürsten. */
function anvilDrawSteam(b, v) {
  if (!(v.blast > 0)) return;
  const dir = v.i ? -1 : 1,
    len = Math.max(40, Math.abs(b.x - v.x) - ANVIL.halfW + 20),
    k = Math.min(1, v.blast * 3),
    y = lx(v.y);
  for (let j = 0; j < 16; j++) {
    const f = ((j / 16 + tt * 2) % 1) * len,
      r = 4 + (f / len) * 12,
      wob = Math.sin(tt * 9 + j) * 2;
    gxCircle(lx(v.x + dir * f), y + wob, r, '#e8f4ff', (0.5 - (f / len) * 0.25) * k);
  }
  gxGlowLine(lx(v.x), y, lx(v.x + dir * len), y, 10, '#dff6ff', 0.35 * k);
}

/** Fliegender, liegender oder zurückkehrender Hammer mit Kette zur Schulter. */
function anvilDrawHammer(b, h) {
  const s = anvilShoulder(b, h.s),
    H2 = SP.anvHammer,
    X = lx(h.x),
    Y = lx(h.y),
    sx = lx(s.x),
    sy = lx(s.y);
  // Kette: Glieder entlang der Strecke Schulter → Hammer
  const n = Math.max(2, Math.round(Math.hypot(X - sx, Y - sy) / 6));
  for (let j = 1; j < n; j++) {
    const k = j / n;
    gxRect(snap(sx + (X - sx) * k) - 1, snap(sy + (Y - sy) * k) - 1, 3, 3, j % 2 ? '#5a4a44' : '#3a2e2a');
  }
  gxImg(H2.img, X - H2.w / 2, Y - H2.h / 2, { flip: h.s == 0 });
  if (h.ph == 'rest') gxGlow(X, Y + 4, 18, '#ff8a2a', 0.6 * (1 - h.t / ANVIL.ham.rest));
  if (h.ph == 'fly') gxGlow(X, Y, 14, '#ffb84a', 0.6);
}

/** Warnring des zielenden Hammers: folgt dem Piloten, steht zuletzt still und blinkt schnell (feste Ringe). */
function anvilDrawAim(h) {
  const A = ANVIL.ham,
    locked = h.t >= A.aim - A.lock,
    X = lx(h.tx),
    Y = lx(h.ty),
    r = lx(A.r),
    on = ((tt * (locked ? 14 : 5)) | 0) % 2;
  const c = locked ? '#ff3b20' : '#ffb84a';
  gxRing(X, Y, r, r * 0.7, c, on ? 1 : 0.55);
  gxRing(X, Y, r - 1, r * 0.7 - 1, c, on ? 0.8 : 0.4);
  gxRing(X, Y, r * 0.45, r * 0.32, c, 0.7);
  // Fadenkreuz: vier kurze Striche nach innen
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
    gxLine(X + dx * r, Y + dy * r * 0.7, X + dx * r * 0.6, Y + dy * r * 0.42, 1.5, c, on ? 1 : 0.6);
  if (locked) gxGlow(X, Y, r, '#ff5a1e', 0.35);
}

/** Glutpfütze: Kruste mit flüssigem Kern, erlischt zum Ende hin (blinkt kurz vor dem Erlöschen). */
function anvilDrawPool(q) {
  const A = ANVIL.ham,
    X = lx(q.x),
    Y = lx(q.y),
    r = lx(A.poolR),
    left = A.pool - q.t,
    k = left < 1 ? (((tt * 10) | 0) % 2 ? 0.4 : 0.8) : 1;
  gxCircle(X, Y, r, '#2a1410', 0.85 * k);
  gxCircle(X, Y, r * 0.8, '#c8321a', 0.9 * k);
  gxCircle(X + Math.sin(tt * 2) * 2, Y, r * 0.5, '#ff8a2a', k);
  gxCircle(X - 2, Y - 1, r * 0.22, '#ffe6a0', k);
  gxGlow(X, Y, r * 1.6, '#ff6a2a', 0.5 * k);
}

/**
 * Gussrinnen: in der Warnung glühen die Ausgüsse am Leib und gestrichelte Bahnen blinken (die freie Bahn bleibt
 * dunkel), dann fließt flüssiges Eisen bis zum Boden.
 */
function anvilDrawPour(b) {
  const C = ANVIL.pour,
    P = b.pour,
    y0 = lx(b.y + 50),
    w = lx(C.w);
  for (let k = 0; k < C.n; k++) {
    if (k == P.gap) continue;
    const x = lx(anvilLaneX(k));
    if (P.t < C.warn) {
      const f = P.t / C.warn;
      gxGlow(x, y0, 10 + f * 10, '#ff8a2a', 0.4 + f * 0.4);
      if (((tt * 10) | 0) % 2) for (let yy = y0; yy < LH; yy += 8) gxRect(x - w, yy, w * 2, 1.5, '#ff8a2a', 0.25 + f * 0.35);
      continue;
    }
    const k2 = clamp((C.warn + C.t - P.t) * 4, 0, 1),
      grow = clamp((P.t - C.warn) * 5, 0, 1); // die Front schießt in 0,2 s nach unten
    const yEnd = y0 + (LH - y0) * grow;
    gxGradRect('h', x - w, y0, w * 2, yEnd - y0, [[0, 'rgba(200,50,26,0)'], [0.3, '#c8321a'], [0.5, '#ff9a3a'], [0.7, '#c8321a'], [1, 'rgba(200,50,26,0)']], 0.85 * k2);
    gxRect(x - w * 0.18, y0, w * 0.36, yEnd - y0, '#ffe6a0', 0.8 * k2);
    gxGlow(x, (y0 + yEnd) / 2, w * 1.4, '#ff6a2a', 0.35 * k2);
    gxHeat(x, (y0 + yEnd) / 2, 40, k2);
  }
}

/** Feuersäule: gestrichelte Linie als Warnung, dann eine flackernde Säule bis zum Boden. */
function anvilDrawPillar(b) {
  const C = ANVIL.pillar,
    P = b.pillar;
  if (!P) return;
  const x = lx(P.x),
    y0 = lx(b.y + 40),
    w = lx(C.w);
  if (P.t < C.warn) {
    if (((tt * 12) | 0) % 2) for (let yy = y0; yy < LH; yy += 8) gxRect(x - w, yy, w * 2, 1.5, '#ffc24a', 0.4);
    return;
  }
  const k = clamp((C.warn + C.t - P.t) * 4, 0, 1);
  gxGradRect('h', x - w * 1.6, y0, w * 3.2, LH - y0, [[0, 'rgba(255,90,30,0)'], [0.5, '#ff9a3a'], [1, 'rgba(255,90,30,0)']], 0.85 * k, true);
  gxRect(x - w * 0.3, y0, w * 0.6, LH - y0, '#fff4c8', 0.85 * k);
  gxHeat(x, (y0 + LH) / 2, 40, k);
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/** Wo steht der Panzer in lead Sekunden (der Bot hält vor, seine Schüsse brauchen etwa 0,6 s nach oben)? */
function anvilAhead(b, lead) {
  if (b.open > 0) return b.x;
  return W / 2 + ANVIL.sway * Math.sin(b.swT + lead * ANVIL.swaySp[b.st]);
}

/**
 * Wohin will Pilot p im Kampf gegen den Ambossfürsten? Offen unter den Kern. Zu zweit ist Pilot 1 der Schmied (unter
 * dem Panzer), Pilot 2 der Löscher (unter dem rechten Ventil). Allein heizt er unter dem Panzer und fliegt in der
 * Weißglut unter das nähere Ventil. window.BAL_NOCOOP (BAL_NOCOOP=1): nur unter den Panzer (ohne Zug). Gibt [x, y] oder null.
 */
function anvilBotGoal(p) {
  const b = G.boss;
  if (!b || b.k != 'anvil' || b.dying || b.intro > 0) return null;
  const low = H - 90,
    duo = anvilDuo(b);
  if (window.BAL_NOCOOP || b.open > 0) return [anvilAhead(b, 0.6) + (duo ? (p.i ? 22 : -22) : 0), low];
  if (duo) return p.i ? [W - ANVIL.valveX, low] : [anvilAhead(b, 0.6), low];
  if (b.white > 0) return [p.x < W / 2 ? ANVIL.valveX : W - ANVIL.valveX, low];
  return [anvilAhead(b, 0.6), low];
}

/**
 * Feuer des Bots: Der Löscher spannt das Ventil, hört dann auf und sprengt es erst in der Weißglut. Allein
 * heizt der Bot mit Dauerfeuer vor und macht den Panzer mit einem Ladeschuss weißglühend (lange Weißglut).
 * Gibt true/false oder null (= wie immer feuern).
 */
function anvilBotFire(p, frame) {
  const b = G.boss;
  if (!b || b.k != 'anvil' || b.dying || window.BAL_NOCOOP || b.open > 0 || b.sg > 0) return null;
  if (anvilDuo(b)) {
    if (!p.i) return null;
    const v = b.vl[1];
    return v.arm > 0 ? b.white > 0 && !(v.ag > 0) : true;
  }
  if (b.white > 0) return true;
  if (b.heat < 0.55) return true; // vorheizen
  // Ladung halten, bis sie voll ist und der Bot unter dem Panzer steht
  return p.chg >= 1 && Math.abs(anvilAhead(b, 0.6) - p.x) < ANVIL.armorR;
}

SEC_EXT.push({
  botGoal: anvilBotGoal,
  botFire: anvilBotFire,
  /** Gefahren für den Bot: Warnring und Flug der Hämmer, Glutpfützen, Gussrinnen, Feuersäule. */
  botDanger(x, y) {
    const b = G.boss;
    if (!b || b.k != 'anvil' || b.dying) return 0;
    let d = 0;
    const A = ANVIL.ham;
    for (const h of b.ham) {
      if ((h.ph == 'aim' && h.t > A.aim - A.lock - 0.15) || h.ph == 'fly') {
        const q = Math.hypot(x - h.tx, y - h.ty);
        if (q < A.r + 24) d += (A.r + 24 - q) * 6000;
      }
    }
    for (const q of b.pools) if (Math.hypot(x - q.x, y - q.y) < A.poolR + 18) d += 2e5;
    // Bahnen mit Gefälle zum Rand hin (sonst ist jede Nachbarstelle gleich gefährlich und der Bot findet nicht hinaus)
    const band = (cx, w) => {
      const q = w - Math.abs(x - cx);
      return q > 0 ? 4e5 + q * 8000 : 0;
    };
    if (b.pour) for (let k = 0; k < ANVIL.pour.n; k++) if (k != b.pour.gap) d += band(anvilLaneX(k), ANVIL.pour.w + 22);
    if (b.pillar) d += band(b.pillar.x, ANVIL.pillar.w + 30);
    return d;
  }
});
