/* Biostorm · Kryokoloss (Endboss des Frostschweifs, LV 4), ab v0.6.17 "Zangenhitze"

   Vorher kannte er nur ein Muster (Panzer heizen, Kern offen, schießen) und wurde nicht stärker. Jetzt kämpft er
   in drei Phasen nach seiner Energie:
   1. Eiswall (bis CRYO.st2): pendelt, lässt Eiszapfen über dem markierten Piloten stürzen, wirft Splitterfächer und
      schießt aus den Frostdüsen Netze, die ein Schiff träge machen.
   2. Gletscherfäuste (bis CRYO.st3): Aus seinen Pranken wachsen Eisfäuste. Eine Faust zielt (Warnring folgt dem
      Piloten, steht kurz vor dem Schlag still), fliegt und schlägt ein: Splitterring mit einer Lücke, danach bleibt
      der Eisblock kurz liegen und zerspringt.
   3. Nullpunkt: Eiswände wachsen von den Seiten herein (bossWall, das Feld wird enger), ein Frostatem fegt nach
      einer Warnlinie quer über das Feld, Eiszapfen fallen in ganzen Reihen mit einer Lücke, beide Fäuste schlagen.
      Die Schmelznähte kühlen hier schneller ab.
   Koop-Zug Zangenhitze (Pflicht): Der Eispanzer über dem Kern hat links und rechts eine Schmelznaht. Treffer heizen
   eine Naht auf (glüht immer heller), voll glüht sie kurz nach. Nur wenn BEIDE Nähte gleichzeitig glühen, platzt der
   Panzer und der Kern liegt offen. Zu zweit muss jede Naht von einem anderen Piloten glühen (je einer pro Seite).
   Allein (Ersatz, genauso Pflicht): Ein Ladeschuss bringt eine Naht sofort zum Glühen, und sie glüht lange nach
   (Restglut, CRYO.hotCharge), so bleibt Zeit, die andere Naht mit Dauerfeuer aufzuheizen.
   Ohne den Zug bleibt der Panzer zu, Schüsse auf den Kern splittern nur Eis ab (CRYO.chip): sehr zäh.
   An jeder Phasenschwelle wird die Energie festgehalten: Er brüllt, friert neu zu (Nähte kalt, Kern zu) und beginnt
   die nächste Phase. So überspringt man keine Phase.

   Alles liegt in G.boss (geht mit jedem Snapshot an den Gast, nur der Gastgeber rechnet): st Phase, sg Restzeit des
   Brüllens, sm Nähte [{ g Hitze 0..1, hot Restglut, by Pilot, fl Aufblitzen }], open Restzeit des offenen Kerns,
   ice Eiszapfen, fists Fäuste, br Frostatem, wall Eiswände.
   Globale Namen mit cryo/CRYO_ (Sprites cryoBody/cryoShell/cryoCore/cryoFist und CRYO_FROST in js/sectorart.js,
   Eiszapfen und Frostnetze in js/frost.js). Anbindung über BOSS_EXT.cryo (js/boss.js), Bot-Haken cryoBotGoal/
   cryoBotFire (tools/balance.mjs) und botDanger über SEC_EXT. */

/* ---------- Werte ---------- */

/**
 * Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * sway/swaySp Pendeln (Ausschlag, Tempo; die Nähte dürfen nicht zu schnell wandern, Schüsse brauchen ~0,6 s nach oben),
 * hp Grundenergie (× Schwierigkeit, allein × soloHp), st2/st3 Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt,
 * surge so lange brüllt er an der Schwelle (unverwundbar). atk Pause zwischen zwei Angriffen je Phase.
 * Nähte: seamDx/seamDy Lage zur Körpermitte, seamR halbe Breite der Trefferzone, side so weit (px)
 *   muss der Schütze auf der Seite der Naht fliegen, fill so viel Schaden heizt eine Naht
 *   ganz auf, charge Faktor für den Ladeschuss, cool Abkühlung je Sekunde (Anteil, je Phase), ventCool Faktor,
 *   solange eine Frostdüse lebt, hot Nachglühen nach dem Aufheizen (Treffer frischen es auf), hotCharge Restglut
 *   nach einem Ladeschuss allein.
 * Kern: coreR Trefferradius, open offen zu zweit/allein, dmg Schadensfaktor offen, chip Schadensanteil durch den
 *   geschlossenen Panzer (ohne Zug).
 * vent Frostdüsen (hp, re Nachwachsen, dx/dy Lage). fist Gletscherfäuste (hx/hy Lage der Pranken, aim Zielen,
 *   lock so lange vor dem Flug steht der Ring still, fly Flug, rest Liegen, r Schlagradius, dmg Schaden, ring
 *   Splitter im Ring, gap halbe Lücke im Bogenmaß). br Frostatem (warn Warnlinie, sweep Fegen, a Ausschlag am Start, a1 Ende auf der Gegenseite, w halbe
 *   Breite, len Länge, dmg Schaden, vy Lage des Sehschlitzes). wall Breite der Eiswände in Phase 3, wallV Tempo.
 */
const CRYO = {
  restY: 150,
  sway: 110,
  swaySp: 0.2,
  hp: 750,
  soloHp: 0.15, // v0.6.37: allein × 0,8, Phil: Solo etwas zu schwer (vorher 0,19)
  st2: 0.6,
  st3: 0.2,
  surge: 1.6,
  atk: [0, 2.0, 1.9, 1.7],
  bodyR: 70,
  seamDx: 34,
  seamDy: 2,
  seamR: 22,
  side: 14,
  fill: 9,
  charge: 2.6,
  cool: [0, 0.3, 0.32, 0.34],
  ventCool: 1.4,
  hot: 0.9,
  hotCharge: 4.2,
  coreR: 24,
  open: 4,
  openSolo: 5,
  dmg: 1,
  chip: 0.07,
  vent: { hp: 30, re: 14, dx: 96, dy: 20 },
  fist: { hx: 91, hy: 58, aim: 1.1, lock: 0.35, fly: 0.3, rest: 1.4, r: 58, dmg: 26, ring: 14, gap: 0.42 },
  br: { warn: 1.25, sweep: 1.6, a: 0.85, a1: 0.1, w: 18, len: 720, dmg: 22, vy: 67 },
  wall: 64,
  wallV: 40
};
// Die Energie wird über BOSS_CFG wie bei allen Bossen verrechnet (mkBossBody in js/boss.js liest soloHp und restY)
BOSS_CFG.cryo = CRYO;

/* ---------- Kleine Helfer ---------- */

/** Lage der Naht s (0 links, 1 rechts) am Eispanzer. */
const cryoSeam = (b, s) => ({ x: b.x + (s ? 1 : -1) * CRYO.seamDx, y: b.y + CRYO.seamDy });

/** Lage der Pranke s, aus der die Faust wächst. */
const cryoHand = (b, s) => ({ x: b.x + (s ? 1 : -1) * CRYO.fist.hx, y: b.y + CRYO.fist.hy });

/** Glüht die Naht? */
const cryoHot = n => n.hot > 0;

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function cryoGate(b) {
  if (b.st == 1) return b.max * CRYO.st2;
  if (b.st == 2) return b.max * CRYO.st3;
  return 0;
}

/** Nähte wieder kalt (nach dem Öffnen und an jeder Schwelle). */
function cryoCoolSeams(b) {
  for (const n of b.sm) {
    n.g = 0;
    n.hot = 0;
    n.by = -1;
  }
}

/**
 * Schaden am Kern: hält die Energie an der Schwelle der nächsten Phase fest. Erreicht er sie, brüllt er, friert
 * neu zu und wechselt die Phase.
 */
function cryoDamage(b, amt, by) {
  const gate = cryoGate(b);
  b.hp = Math.max(gate, b.hp - amt);
  b.flash = 0.05;
  if (b.hp <= 0) return bossDie(b, by);
  if (gate && b.hp <= gate) cryoSurge(b);
}

/** Phasenwechsel: Brüllen, Kern friert zu, Fäuste und Atem brechen ab. */
function cryoSurge(b) {
  b.st++;
  bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
  b.sg = CRYO.surge;
  b.mi = 0;
  b.open = 0;
  b.br = null;
  for (const f of b.fists) f.ph = 'idle';
  cryoCoolSeams(b);
  addShake(4);
  sfx(b.st == 3 ? 'bossRage' : 'bossRoar');
  sfx('freeze');
  pfxNet('burst', b.x, b.y, 1.6, '#dff6ff');
  if (b.st == 3) b.rage = 1; // Wut-Leuchten von Sehschlitz und Boss-Bühne
}

/* ---------- Anlegen und Ablauf ---------- */

BOSS_EXT.cryo = {
  /** Anlegen: Energie, Phase 1, Nähte kalt, zwei Frostdüsen als zerstörbare Teile, Fäuste ruhen. */
  mk(b) {
    b.hp = b.max = CRYO.hp * b.hk;
    b.r = CRYO.bodyR;
    b.st = 1;
    b.sg = 0;
    b.open = 0;
    b.sm = [0, 1].map(() => ({ g: 0, hot: 0, by: -1, fl: 0 }));
    b.ice = [];
    b.fists = [0, 1].map(s => ({ s, ph: 'idle', t: 0, x: 0, y: 0, tx: 0, ty: 0 }));
    b.fistNext = 0;
    b.mi = 0; // Zähler der Angriffe (Reihenfolge je Phase)
    b.br = null;
    b.wall = 0;
    const V = CRYO.vent;
    b.parts = [0, 1].map(i => ({ k: 'vent', x: W / 2, y: 0, r: 15, hp: V.hp * b.hk, max: V.hp * b.hk, alive: 1, re: 0, i, flash: 0 }));
  },

  /** Pro Bild: Bewegung, Nähte, Kern, Düsen, Fäuste, Atem, Wände und die Angriffe der Phase. */
  upd(b, dt) {
    const V = CRYO.vent;
    b.x = W / 2 + CRYO.sway * (b.st == 3 ? 0.7 : 1) * Math.sin(b.t * CRYO.swaySp);
    for (const p of b.parts) {
      p.x = b.x + (p.i ? 1 : -1) * V.dx;
      p.y = b.y + V.dy;
      if (!p.alive && (p.re -= dt) <= 0) {
        p.alive = 1;
        p.hp = p.max;
        sfx('freeze');
      }
    }
    cryoUpdSeams(b, dt);
    updIcicles(b.ice, dt);
    cryoUpdFists(b, dt);
    cryoUpdBreath(b, dt);
    // Eiswände im Nullpunkt wachsen langsam herein
    const wallTo = b.st == 3 && !(b.sg > 0) ? CRYO.wall : 0;
    b.wall += clamp(wallTo - b.wall, -CRYO.wallV * 3 * dt, CRYO.wallV * dt);

    // Brüllen an der Schwelle: unverwundbar, keine Angriffe
    if (b.sg > 0) {
      b.sg -= dt;
      return;
    }
    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = (CRYO.atk[b.st] / Math.min(1.6, G.D)) * (b.open > 0 ? 1.4 : 1);
    cryoAttack(b);
  },

  /**
   * Treffer: Offen zählt der Kern voll. Geschlossen heizen Treffer auf eine Naht, der Kern splittert nur (chip).
   * Unter den Nähten und dem Kern liegt ein Schusskanal durch den Leib, sonst prallt alles am Eis ab.
   */
  hit(b, bl) {
    const dc = Math.hypot(bl.x - b.x, bl.y - b.y);
    if (b.sg > 0) {
      if (dc < b.r + 2) {
        clink(bl);
        return 1;
      }
      return 0;
    }
    if (b.open > 0 && dc < CRYO.coreR) {
      sfx('hit', 0, 0, bl.x);
      pfxNet('bhit', bl.x, bl.y);
      cryoDamage(b, bl.d * CRYO.dmg, bl.o);
      return 1;
    }
    if (!(b.open > 0))
      for (const s of [0, 1]) {
        const q = cryoSeam(b, s);
        if (Math.abs(bl.x - q.x) < CRYO.seamR && Math.abs(bl.y - q.y) < CRYO.seamR + 8) {
          // Eine Naht heizt nur, wer auf ihrer Seite fliegt: Aus der Mitte (breiter Fächer) prallt alles ab
          if (bl.o && (bl.o.x - b.x) * (s ? 1 : -1) < CRYO.side) {
            clink(bl);
            return 1;
          }
          cryoHeatSeam(b, s, bl);
          return 1;
        }
      }
    if (dc < CRYO.coreR) {
      // Geschlossener Panzer: Eis splittert, ein Hauch Schaden
      clink(bl);
      cryoDamage(b, bl.d * diffChip(CRYO.chip), bl.o); // alter Weg × Stufe (js/diff.js)
      return 1;
    }
    // Schusskanal unter Nähten und Kern
    if (Math.abs(bl.x - b.x) < CRYO.seamDx + CRYO.seamR && bl.y > b.y) return 0;
    if (dc < b.r + 2) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziele für Suchsporen: offen der Kern, sonst die beiden Nähte (Bot: siehe cryoBotGoal). */
  targets(b, t) {
    if (b.open > 0) t.push({ x: b.x, y: b.y });
    else for (const s of [0, 1]) t.push(cryoSeam(b, s));
  },

  /** Zerstörte Frostdüse wächst nach einer Weile nach (allein später). */
  partDown(b, p) {
    if (p.k == 'vent') p.re = CRYO.vent.re * b.tw;
  },

  /** Zeichnen (ändert keinen Zustand, auch für Schatten und Leuchtüberzug der Boss-Bühne). */
  draw(b) {
    cryoDraw(b);
  }
};

/**
 * Nähte fortschreiben: Restglut läuft ab (danach sinkt die Hitze zurück), sonst kühlt die Naht ab, mit lebenden
 * Frostdüsen schneller. Der offene Kern friert nach seiner Zeit wieder zu.
 */
function cryoUpdSeams(b, dt) {
  const vents = b.parts.some(p => p.alive),
    cool = CRYO.cool[b.st] * (vents ? CRYO.ventCool : 1);
  for (const n of b.sm) {
    n.fl = Math.max(0, n.fl - dt);
    if (n.hot > 0) {
      n.hot -= dt;
      if (n.hot <= 0) {
        n.hot = 0;
        n.g = 0.55; // Glut erlischt, die Naht ist noch warm
        n.by = -1;
        sfx('freeze');
      }
    } else n.g = Math.max(0, n.g - cool * dt);
  }
  if (b.open > 0) {
    b.open -= dt;
    gauge(b, b.open);
    if (b.open <= 0) {
      b.open = 0;
      cryoCoolSeams(b);
      sfx('freeze');
      pfxNet('burst', b.x, b.y, 1, '#bfefff');
    }
  }
}

/**
 * Treffer auf Naht s: Hitze steigt (Ladeschuss stark). Voll glüht die Naht nach (allein nach einem Ladeschuss lange).
 * Glühen beide und (zu zweit) von verschiedenen Piloten, platzt der Panzer.
 */
function cryoHeatSeam(b, s, bl) {
  const n = b.sm[s],
    big = bl.k == 'C';
  n.g = Math.min(1, n.g + (bl.d * (big ? CRYO.charge : 1)) / CRYO.fill);
  n.fl = 0.08;
  // Rückmeldung: glühende Funken am Riss, je heißer desto mehr; voll ein Zischen
  pfxNet('sparks', bl.x, bl.y, big ? 10 : 2, n.g > 0.7 ? '#ffd27a' : '#ff8a3a', -Math.PI / 2, 1.1, 40, 120, 0.35);
  if (n.g >= 1) {
    const by = bl.o ? bl.o.i : 0,
      hot = b.solo && big ? CRYO.hotCharge : CRYO.hot;
    if (!cryoHot(n)) sfx('sizzle');
    else sfx('hit', 0, 0, bl.x);
    // Ein Ladeschuss allein schenkt lange Restglut; Treffer auf eine glühende Naht frischen das Glühen nur auf
    if (!cryoHot(n) || hot > n.hot) n.hot = Math.max(n.hot, hot);
    n.by = by;
  } else sfx(big ? 'hit' : 'clink', 0, 0, bl.x);
  const [a, c] = b.sm;
  if (cryoHot(a) && cryoHot(c) && (b.solo || a.by != c.by)) cryoThaw(b);
}

/** Beide Nähte glühen: Der Panzer platzt, der Kern liegt offen. */
function cryoThaw(b) {
  b.open = b.solo ? CRYO.openSolo : CRYO.open;
  cryoCoolSeams(b);
  addShake(3);
  sfx('thaw');
  pfxNet('burst', b.x, b.y, 1.4, '#ffb46a');
  pfxNet('sparks', b.x, b.y, 18, '#dff6ff', null, 0, 80, 220, 0.6); // Eissplitter des Panzers
}

/* ---------- Angriffe ---------- */

/** Wählt den nächsten Angriff nach Phase. */
function cryoAttack(b) {
  const live = G.players.filter(alive);
  if (!live.length) return;
  const list = [0, ['ice', 'fan', 'web', 'fan', 'ice'], ['fist', 'ice', 'fan', 'fist', 'web', 'fan'], ['breath', 'fist', 'row', 'ring', 'fist', 'fan']][b.st],
    // Mit offenem Kern krümmt er sich: nur Fächer und Eiszapfen, keine Fäuste und kein Atem (das Fenster lohnt sich)
    m = b.open > 0 ? (b.mi % 2 ? 'fan' : 'ice') : list[b.mi % list.length];
  b.mi++;
  if (m == 'ice') {
    // Eiszapfen über dem markierten Piloten (wechselt jedes Mal) und einer zufällig
    nextLock(b);
    const t = lockTarget(b);
    for (const x of [t.x, R(100, W - 100)]) b.ice.push({ x: clamp(x, 40, W - 40), t: 0, y0: b.y + 50 });
    sfx('charge');
  }
  if (m == 'row') {
    // Ganze Reihe Eiszapfen mit einer Lücke (Phase 3): die Lücke liegt zufällig, aber nie ganz außen
    const gap = (R(1, 5) | 0) + 0.5;
    for (let k = 0; k < 7; k++) if (Math.abs(k - gap) > 0.6) b.ice.push({ x: 90 + k * 130, t: 0, y0: b.y + 50 });
    sfx('charge');
  }
  if (m == 'fan') {
    const p = target(b.x, b.y),
      n = [0, 5, 7, 9][b.st],
      y0 = b.y + 40,
      a = Math.atan2(p.y - y0, p.x - b.x);
    for (let j = 0; j < n; j++) eShot(b.x, y0, a + (j - (n - 1) / 2) * 0.15, ebs() * 0.9);
  }
  if (m == 'ring') {
    // Nullpunkt: Eissplitter-Ring aus dem Leib, dreht sich mit jedem Mal weiter
    ring(b.x, b.y + 20, 14, 115 + lvStep() * 10, b.t);
    sfx('crack');
  }
  if (m == 'web')
    // Aus jeder heilen Düse ein Frostnetz auf einen Piloten (zu zweit auf beide verteilt)
    b.parts
      .filter(p => p.alive)
      .forEach((p, j) => frostWeb(p.x, p.y + 10, live[j % live.length], 190));
  if (m == 'fist') {
    // Phase 2 abwechselnd eine Faust, Phase 3 beide (auf beide Piloten verteilt)
    const n = b.st == 3 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const s = b.fistNext++ % 2,
        f = b.fists[s];
      if (f.ph != 'idle') continue;
      f.ph = 'aim';
      f.t = 0;
      f.o = G.players.indexOf(live[(s + k) % live.length]);
      sfx('crack');
    }
  }
  if (m == 'breath' && !b.br) {
    // Frostatem: fegt von einer Seite zur anderen, Richtung abwechselnd
    // Er fegt von der Seite des markierten Piloten bis knapp über die Mitte: Die Gegenseite bleibt frei (das zeigt
    // der Bogen der Warnung), wer im Bogen steht, muss hinüber
    nextLock(b);
    const dir = lockTarget(b).x < b.x ? -1 : 1;
    b.br = { t: 0, a0: dir * CRYO.br.a, a1: -dir * CRYO.br.a1, hit: [0, 0] };
    sfx('gust');
  }
}

/**
 * Fäuste: zielen (Ring folgt dem Piloten, steht zuletzt still), fliegen, schlagen ein (Splitterring mit Lücke),
 * liegen kurz und zerspringen.
 */
function cryoUpdFists(b, dt) {
  const F = CRYO.fist;
  for (const f of b.fists) {
    if (f.ph == 'idle') continue;
    f.t += dt;
    const h = cryoHand(b, f.s);
    if (f.ph == 'aim') {
      f.x = h.x;
      f.y = h.y;
      const p = G.players[f.o];
      if (f.t < F.aim - F.lock && p && alive(p)) {
        f.tx = clamp(p.x, 60, W - 60);
        f.ty = clamp(p.y, 260, H - 50);
      }
      if (f.t >= F.aim) {
        f.ph = 'fly';
        f.t = 0;
      }
    } else if (f.ph == 'fly') {
      const k = Math.min(1, f.t / F.fly);
      f.x = h.x + (f.tx - h.x) * k;
      f.y = h.y + (f.ty - h.y) * k * k; // beschleunigt nach unten
      if (k >= 1) cryoSlam(b, f);
    } else if (f.ph == 'rest' && f.t >= F.rest) {
      // Eisblock zerspringt in ein paar langsame Splitter
      for (let j = 0; j < 6; j++) eShot(f.x, f.y, (j / 6) * TAU + 0.3, ebs() * 0.55);
      pfxNet('burst', f.x, f.y, 0.8, '#dff6ff');
      sfx('crack');
      f.ph = 'idle';
    }
  }
}

/** Einschlag einer Faust: Schaden im Umkreis, Splitterring mit Lücke (zeigt weg vom Boss). */
function cryoSlam(b, f) {
  const F = CRYO.fist;
  f.ph = 'rest';
  f.t = 0;
  for (const p of G.players) if (alive(p) && Math.hypot(p.x - f.x, p.y - f.y) < F.r) hurt(p, F.dmg);
  const gapA = Math.atan2(f.y - b.y, f.x - b.x) + R(-0.6, 0.6);
  for (let j = 0; j < F.ring; j++) {
    const a = gapA + ((j + 0.5) / F.ring) * TAU;
    const d = Math.atan2(Math.sin(a - gapA), Math.cos(a - gapA));
    if (Math.abs(d) > F.gap) eShot(f.x, f.y, a, ebs() * 0.85);
  }
  sfx('boom');
  pfxNet('burst', f.x, f.y, 1.2, '#bfefff');
}

/** Winkel des Frostatems (0 = senkrecht nach unten), oder null während der Warnung. */
function cryoBreathAng(br) {
  const B = CRYO.br;
  if (br.t < B.warn) return null;
  const k = clamp((br.t - B.warn) / B.sweep, 0, 1);
  return br.a0 + (br.a1 - br.a0) * (0.5 - 0.5 * Math.cos(k * Math.PI));
}

/** Liegt (x, y) im Frostatem mit Winkel a, der bei (ox, oy) beginnt? */
function cryoInBreath(ox, oy, a, x, y, pad = 0) {
  const dx = Math.sin(a),
    dy = Math.cos(a),
    rx = x - ox,
    ry = y - oy,
    along = rx * dx + ry * dy,
    side = Math.abs(rx * dy - ry * dx);
  return along > 0 && along < CRYO.br.len && side < CRYO.br.w + pad;
}

/** Frostatem fortschreiben: Warnung, dann fegen; wer im Strahl ist, wird getroffen und kurz träge. */
function cryoUpdBreath(b, dt) {
  const br = b.br;
  if (!br) return;
  br.t += dt;
  const a = cryoBreathAng(br);
  if (a !== null)
    G.players.forEach((p, i) => {
      if (br.hit[i] || !alive(p) || !cryoInBreath(b.x, b.y + CRYO.br.vy, a, p.x, p.y, 8)) return;
      br.hit[i] = 1;
      hurt(p, CRYO.br.dmg);
      if (!(p.inv > 0)) p.frz = FROST_SLOW_T;
      pfxNet('burst', p.x, p.y, 0.6, '#dff6ff');
    });
  if (br.t > CRYO.br.warn + CRYO.br.sweep) b.br = null;
}

/* ---------- Zeichnen ---------- */

/** Mischt zwei Farben '#rrggbb' im Verhältnis k (0 = a, 1 = c). */
function cryoMix(a, c, k) {
  const A = parseInt(a.slice(1), 16),
    C = parseInt(c.slice(1), 16),
    ch = s => Math.round(((A >> s) & 255) + (((C >> s) & 255) - ((A >> s) & 255)) * k);
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

/** Ganzer Boss: Leib, Frost, Düsen, Panzer mit Nähten oder offener Kern, Fäuste, Atem, Eiszapfen, Zielmarke. */
function cryoDraw(b) {
  const fl = b.flash > 0 || rageBlink(b) || (b.sg > 0 && ((tt * 16) | 0) % 2),
    x = lx(b.x),
    y = lx(b.y),
    heat = Math.max(b.sm[0].g, b.sm[1].g);
  spr(SP.cryoBody, b.x, b.y, { sh: 12, fl });
  drawCryoFrost(b, x, y, heat);
  for (const p of b.parts) {
    const px = lx(p.x),
      py = lx(p.y);
    if (!p.alive) {
      gxCircle(px, py, 6, '#0b1824', 0.9);
      continue;
    }
    // Düse: dunkler Schlund mit weißem Frostnebel (kühlt die Nähte nach, abschießen lohnt)
    gxCircle(px, py, 7, p.flash > 0 ? '#ffffff' : '#1d4a66');
    gxCircle(px, py, 4, '#dff6ff', 0.6 + 0.3 * Math.sin(tt * 5 + p.i));
    gxGlow(px, py + 4, 12, '#bfefff', 0.4);
  }
  if (b.open > 0 || b.dying) {
    // Offener Kern: glüht rot-orange, der Panzer hängt angetaut darum
    gxGlow(x, y, 26, '#ff7a4a', 0.6 + 0.2 * Math.sin(tt * 7));
    spr(SP.cryoCore, b.x, b.y, { fl: b.flash > 0 });
    spr(SP.cryoShellThaw, b.x, b.y, {});
  } else {
    spr(SP.cryoCore, b.x, b.y, {});
    gxImg(SP.cryoShell.img, x - SP.cryoShell.w / 2, y - SP.cryoShell.h / 2, { a: 0.95 - heat * 0.2 });
    for (const s of [0, 1]) cryoDrawSeam(b, s);
  }
  for (const f of b.fists) if (f.ph != 'idle') cryoDrawFist(b, f);
  if (b.br) cryoDrawBreath(b);
  for (const c of b.ice) drawIcicle(c);
  if (b.ice.some(c => c.t < ICICLE_WARN) && !b.dying) reticle(lockTarget(b), ((tt * 6) | 0) % 2 ? '#dff6ff' : '#7fc8ff');
}

/**
 * Schmelznaht s als breiter, gezackter Riss über die ganze Höhe des Panzers, in festen Pixeln mit dunklem Rand
 * (auch bei "Klassisch" klar zu sehen). Die Hitze füllt den Riss von unten nach oben wie eine Anzeige: kalt
 * dunkelblau, die gefüllte Strecke glüht rot bis gelb. Voll glüht die ganze Naht weiß-gelb und pulsiert; geht die
 * Restglut zu Ende, blinkt sie. Zu zweit zeigt ein Punkt in der Pilotenfarbe, wer sie glühen lässt.
 */
function cryoDrawSeam(b, s) {
  const n = b.sm[s],
    q = cryoSeam(b, s),
    X = lx(q.x),
    Y = lx(q.y),
    sd = s ? 1 : -1,
    hot = cryoHot(n),
    // Zickzack von oben (-16) nach unten (+16), leicht nach außen gebogen wie der Rand der Kuppel
    pts = [
      [0, -16],
      [sd * 3, -10],
      [-sd, -4],
      [sd * 3, 2],
      [0, 8],
      [sd * 2, 16]
    ],
    blink = hot && n.hot < 0.8 && ((tt * 12) | 0) % 2,
    fill = hot ? 1 : n.g, // Anteil von unten, der glüht
    hotCol = blink ? '#ff5a1a' : ((tt * 10) | 0) % 2 ? '#ffc23a' : '#ffa21a',
    warm = cryoMix('#ff3a10', '#ffd27a', n.g);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i],
      [cx, cy] = pts[i + 1],
      lit = 1 - (i + 0.5) / (pts.length - 1) < fill; // Glied liegt im gefüllten (unteren) Teil
    gxLine(X + ax, Y + ay, X + cx, Y + cy, 5, '#06101a', 0.9); // dunkler Rand
    gxLine(X + ax, Y + ay, X + cx, Y + cy, 3, n.fl > 0 ? '#ffffff' : hot ? hotCol : lit ? warm : '#2f6c96', 1);
    if (hot || (lit && n.g > 0.6)) gxLine(X + ax, Y + ay, X + cx, Y + cy, 1, '#fff4c8', 0.85);
  }
  // Licht nur bei "Modern" (gxGlow), die Pixel tragen die Aussage auch ohne
  if (hot) gxGlow(X, Y, 13 + 3 * Math.sin(tt * 14), '#ff9a3a', 0.55);
  else if (n.g > 0.05) gxGlow(X, Y + 16 - fill * 16, 8 + n.g * 8, '#ff7a3a', n.g * 0.6);
  // Tropfen unter einer heißen Naht
  if ((hot || n.g > 0.6) && ((tt * 8 + s * 3) | 0) % 3 == 0) gxRect(snap(X + sd * 2), Y + 18 + (((tt * 20) | 0) % 5), 1, 2, '#bfefff', 0.9);
  if (hot && !b.solo && n.by >= 0) gxRect(snap(X) - 1, Y - 21, 3, 3, n.by ? '#ffb43a' : '#3ad0ff', 1);
}

/** Eisfaust: beim Zielen wächst sie an der Pranke und ein Warnring folgt dem Ziel, dann Flug und Eisblock. */
function cryoDrawFist(b, f) {
  const S = SP.cryoFist,
    F = CRYO.fist;
  if (f.ph == 'aim') {
    const k = f.t / F.aim,
      lockd = f.t >= F.aim - F.lock,
      blink = ((tt * (lockd ? 18 : 8)) | 0) % 2;
    // Warnring am Ziel: folgt dem Piloten, steht zuletzt still und blinkt schnell
    const rx = lx(F.r),
      cx = lx(f.tx),
      cy = lx(f.ty);
    if (!BSHOW.pass) {
      gxRing(cx, cy, rx, rx * 0.55, blink ? '#ffffff' : '#7fc8ff', 0.5 + 0.4 * k);
      gxRing(cx, cy, rx * k, rx * k * 0.55, '#ff6a5a', 0.6);
    }
    // Faust wächst aus der Pranke (wird größer und heller)
    const h = cryoHand(b, f.s),
      sc = 0.5 + 0.5 * k;
    gxImg(S.img, lx(h.x) - (S.w * sc) / 2, lx(h.y) - (S.h * sc) / 2 + 4, { a: 0.6 + 0.4 * k, w: S.w * sc, h: S.h * sc });
    gxGlow(lx(h.x), lx(h.y) + 4, 10 + 10 * k, '#bfefff', 0.3 + 0.4 * k);
    return;
  }
  const X = lx(f.x),
    Y = lx(f.y);
  if (f.ph == 'fly') {
    gxLine(X, Y - 18, X, Y - 4, 3, '#dff6ff', 0.5); // Eisschweif
    gxImg(S.img, X - S.w / 2, Y - S.h / 2, {});
  } else {
    // Eisblock liegt im Boden, Risse kündigen das Zerspringen an
    const k = f.t / F.rest;
    gxImg(S.sh, X - S.w / 2 + 2, Y - S.h / 2 + 5, { a: 0.6 });
    gxImg(S.img, X - S.w / 2, Y - S.h / 2, {});
    if (k > 0.6 && ((tt * 14) | 0) % 2) gxImg(S.wh, X - S.w / 2, Y - S.h / 2, { a: 0.5 });
    if (f.t < 0.25) gxRing(X, Y, lx(F.r) * (0.5 + f.t * 3), lx(F.r) * (0.3 + f.t * 2), '#dff6ff', 0.8 - f.t * 3);
  }
}

/** Frostatem: erst eine blinkende Warnlinie in Startrichtung, dann ein breiter, heller Strahl, der quer fegt. */
function cryoDrawBreath(b) {
  if (BSHOW.pass) return;
  const br = b.br,
    B = CRYO.br,
    ox = lx(b.x),
    oy = lx(b.y + B.vy),
    a = cryoBreathAng(br),
    L = lx(B.len);
  if (a === null) {
    // Warnung: gestrichelte Linie entlang der Startrichtung und ein Bogen, wie weit er fegen wird
    if (((tt * 12) | 0) % 2)
      for (let d = 10; d < L; d += 9) gxRect(snap(ox + Math.sin(br.a0) * d), snap(oy + Math.cos(br.a0) * d), 2, 2, '#dff6ff', 0.75);
    for (let k = 0; k <= 12; k++) {
      const aa = br.a0 + ((br.a1 - br.a0) * k) / 12;
      gxRect(snap(ox + Math.sin(aa) * 60), snap(oy + Math.cos(aa) * 60), 1, 1, '#7fc8ff', 0.8);
    }
    gxGlow(ox, oy, 10 + br.t * 12, '#dff6ff', 0.5);
    return;
  }
  const ex = ox + Math.sin(a) * L,
    ey = oy + Math.cos(a) * L,
    w = lx(B.w) * 2;
  gxLine(ox, oy, ex, ey, w, '#7fc8ff', 0.35);
  gxLine(ox, oy, ex, ey, w * 0.55, '#bfefff', 0.6);
  gxLine(ox, oy, ex, ey, 2, '#ffffff', 0.9);
  gxGlowLine(ox, oy, ex, ey, w * 1.4, '#9fe6ff', 0.4);
  // Eiskristalle wirbeln im Strahl
  for (let j = 0; j < 10; j++) {
    const d = ((tt * 220 + j * 37) % L) | 0,
      s = Math.sin(j * 2.1 + tt * 9) * w * 0.4;
    gxRect(snap(ox + Math.sin(a) * d + Math.cos(a) * s), snap(oy + Math.cos(a) * d - Math.sin(a) * s), 1, 1, '#ffffff', 0.9);
  }
}

/**
 * Bewegte Teile des Kryokolosses (ab v0.5.9, ändert keinen Zustand): eingefrorene Runen pulsieren kalt blau
 * (heizt man die Nähte auf, flackern sie unruhig), Glitzern wandert über die Spitzen der Eisnadeln, aus dem
 * Sehschlitz sinkt Frostatem in Schwaden nach vorn. Wütend glüht der Sehschlitz heller und atmet schneller.
 * X, Y Körpermitte in Spielpixeln, hk Hitze der Nähte 0..1.
 */
function drawCryoFrost(b, X, Y, hk) {
  const P = (u, v) => [X + u * 76, Y + v * 62], // Lage im ganzen Bild (152 × 124)
    sp = b.rage ? 1.7 : 1;
  // Runen: kalter Puls, bei Hitze flackernd
  CRYO_FROST.rune.forEach(([u, v], i) => {
    const [rx, ry] = P(u, v),
      a = 0.25 + 0.2 * Math.sin(tt * 1.6 * sp + i * 1.7) + (hk > 0.3 && ((tt * 14 + i) | 0) % 3 == 0 ? 0.2 : 0);
    gxGlow(rx, ry, 12, '#4fc8ff', a);
  });
  // Glitzern: ein kleiner Lichtstern springt reihum über die Nadelspitzen
  CRYO_FROST.tip.forEach(([u, v], i) => {
    const c = (tt * 0.9 + i * 0.37) % 1;
    if (c > 0.18) return;
    const [gx, gy] = P(u, v),
      k = Math.sin((c / 0.18) * Math.PI), // auf und ab
      L = 1 + k * 2;
    gxRect(snap(gx - L), snap(gy), L * 2 + 1, 1, '#ffffff', k);
    gxRect(snap(gx), snap(gy - L), 1, L * 2 + 1, '#ffffff', k);
    gxGlow(gx, gy, 6, '#dff6ff', 0.6 * k);
  });
  // Sehschlitz glüht (wütend heller) und atmet Frost: Schwaden sinken nach vorn und werden größer und blasser
  const [vx, vy] = P(CRYO_FROST.visor[0], CRYO_FROST.visor[1]);
  gxGlow(vx, vy, 9, b.rage ? '#ffffff' : '#8fe8ff', 0.45 + 0.15 * Math.sin(tt * 4 * sp));
  for (let j = 0; j < 6; j++) {
    const c = (tt * 0.55 * sp + j / 6) % 1,
      px = vx + Math.sin(j * 2.3 + c * 3) * (3 + c * 10),
      py = vy + 3 + c * 26;
    gxGlow(px, py, 4 + c * 9, '#dff6ff', 0.4 * (1 - c));
    gxRect(snap(px), snap(py), 1, 1, '#ffffff', 0.7 * (1 - c)); // Eiskristall im Atem
  }
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Wohin will Pilot p im Kampf gegen den Kryokoloss? Offen unter den Kern, sonst unter eine Naht: zu zweit fest je
 * eine (Pilot 1 links, Pilot 2 rechts), allein zuerst die nächste kalte Naht (Ladeschuss), dann die andere.
 * nocoop (BAL_NOCOOP=1): nur unter den Kern (alter Weg ohne Zug). Gibt [x, y] oder null.
 */
/** Wo liegt die Naht s in lead Sekunden (der Bot hält vor, weil seine Schüsse etwa 0,7 s nach oben brauchen)? */
function cryoSeamAhead(b, s, lead) {
  const k = b.st == 3 ? 0.7 : 1;
  return W / 2 + CRYO.sway * k * Math.sin((b.t + lead) * CRYO.swaySp) + (s ? 1 : -1) * CRYO.seamDx;
}

function cryoBotGoal(p, nocoop) {
  const b = G.boss;
  if (!b || b.k != 'cryo' || b.dying) return null;
  const low = H - 90,
    duo = G.players.filter(alive).length > 1;
  if (nocoop) return [b.x, low]; // ohne Zug: beide mittig unter den Kern
  if (b.open > 0) return [b.x + (duo ? (p.i ? 22 : -22) : 0), low];
  if (duo) return [cryoSeamAhead(b, p.i, 0.7), low];
  const hot = [0, 1].find(s => cryoHot(b.sm[s]));
  if (hot !== undefined) return [cryoSeamAhead(b, 1 - hot, 0.7), low];
  const s = Math.abs(cryoSeam(b, 0).x - p.x) < Math.abs(cryoSeam(b, 1).x - p.x) ? 0 : 1;
  return [cryoSeamAhead(b, s, 0.8), low];
}

/**
 * Feuer des Bots allein: Ist keine Naht am Glühen, wartet er auf den Ladeschuss (kurz loslassen, dann drücken),
 * sonst Dauerfeuer. Gibt true/false oder null (= wie immer feuern).
 */
function cryoBotFire(p, frame, nocoop) {
  const b = G.boss;
  if (!b || b.k != 'cryo' || b.dying || nocoop || b.open > 0 || G.players.filter(alive).length > 1) return null;
  if (b.sm.some(cryoHot)) return true;
  // Nur abdrücken, wenn er unter einer Naht steht, sonst Ladung halten
  const under = [0, 1].some(s => Math.abs(cryoSeamAhead(b, s, 0.8) - p.x) < CRYO.seamR - 6);
  return p.chg >= 1 && under ? true : false;
}

SEC_EXT.push({
  /** Gefahren für den Bot: Warnring und Flug der Fäuste, Frostatem (Warnung und Strahl), Eiswände. */
  botDanger(x, y) {
    const b = G.boss;
    if (!b || b.k != 'cryo' || b.dying) return 0;
    let d = 0;
    for (const f of b.fists) {
      if ((f.ph == 'aim' && f.t > CRYO.fist.aim - CRYO.fist.lock - 0.15) || f.ph == 'fly') {
        const q = Math.hypot(x - f.tx, y - f.ty);
        if (q < CRYO.fist.r + 24) d += (CRYO.fist.r + 24 - q) * 6000;
      }
    }
    if (b.br) {
      // Der ganze Bogen, den der Atem noch fegen wird (vom jetzigen Winkel bis zum Ende), ist gefährlich
      const a = cryoBreathAng(b.br),
        from = a === null ? b.br.a0 : a,
        lo = Math.min(from, b.br.a1),
        hi = Math.max(from, b.br.a1),
        ang = Math.atan2(x - b.x, y - b.y - CRYO.br.vy);
      // Gefälle zur freien Seite hin (hinter dem Ende des Bogens), sonst fände der Bot keinen Ausweg
      const s = Math.sign(b.br.a1 - b.br.a0),
        m = (b.br.a1 + s * 0.14 - ang) * s;
      if (y > b.y + CRYO.br.vy && ang > lo - 0.12 && ang < hi + 0.12) d += 3e5 + Math.max(0, m) * 6e5;
    }
    // Eiszapfen: Spalte unter einem warnenden oder fallenden Zapfen meiden
    for (const c of b.ice) if (Math.abs(x - c.x) < ICICLE_W + 22 && (c.y || c.y0) < y + 20) d += 2e5;
    if (b.wall > 1 && (x < b.wall + 30 || x > W - b.wall - 30)) d += 1e5;
    return d;
  }
});
