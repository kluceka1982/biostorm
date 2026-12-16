/* Biostorm · Der Vielgesichtige, Endboss der Trugbild-Bastion (LV 11), ab v0.6.27 "Schattenpeilung" (Phils Wahl 2026-12-15)
   Vorher stand er in js/holo.js: Er teilte sich in drei Körper, das Auge des echten nahm aber immer vollen Schaden,
   die Kreuzpeilung war nur eine Abkürzung (Bot ohne Zug gleich schnell). Jetzt gilt die Regel des Sektors ganz:
   Nur Echtes wirft einen Schatten, und nur Entlarvtes lässt sich verwunden.

   Drei Phasen nach Energie:
   1. Maskenspiel (über MIRAGE.st2): gesammelt (Gesichterfächer, Scanbalken mit Lücke, Pixelregen), dann geteilt in
      drei Körper, die immer wieder die Plätze tauschen und abwechselnd gezielt feuern.
   2. Spiegelsaal (bis MIRAGE.st3): vier Körper, Scanbalken kommen paarweise mit versetzter Lücke, auch im geteilten
      Zustand.
   3. Bildzerfall: Er sinkt tiefer (Wut-Optik), statt zu tauschen springen je zwei Körper per Bildfehler; die Ziele
      flackern vorher als Umriss, und der Schatten des Echten liegt schon am Ziel. Dazu der Querscan: eine senkrechte
      Linie fegt von einer Seite zur anderen, nur ein waagerechtes Band bleibt frei.
   An jeder Schwelle wird die Energie festgehalten: Die Körper fließen zusammen, er schreit (Ring) und wechselt die Phase.

   Koop-Zug "Schattenpeilung": Nur der echte Körper wirft einen langen Schatten schräg auf den Boden (Seite wechselt mit
   jedem Teilen, wie eine wandernde Lampe). Zu zweit: Die Peilstrahlen beider Schiffe kreuzen sich (holoCross,
   js/holo.js); liegt der Kreuzungspunkt MIRAGE.lock s auf dem echten Körper, fällt seine Maske: Kopien zerfallen, das
   Auge liegt offen und nimmt vollen Schaden. Kreuzung auf einer Kopie: Sie kreischt (Kugelring), die Peilung beginnt neu.
   Allein (Ersatz, genauso Pflicht): im Schattenfleck des Echten stehen bleiben (MIRAGE.anchor s), der Schatten wird
   festgenagelt und die Maske fällt. Der Fleck liegt seitlich, man kann dabei nicht aufs Auge zielen.
   Ohne Zug (alter Weg): Das geschlossene Auge nimmt nur MIRAGE.chip Schaden.

   Zustand liegt im Boss b (geht mit dem Snapshot an den Gast): st Phase, surge Aufbäumen, drop Absinken, ph Takt
   ('one' gesammelt, 'split' geteilt, 'merge' fließt zusammen), pt Zeit im Takt, cp Körper { s Platz, real, gone, feed,
   fl, x, y, jw Sprung-Vorwarnung, js Zielplatz }, ls Seite des Schattens, rev/revMax entlarvt, lk/lkJ Kreuzpeilung,
   an Schattenanker, fk Platztausch, sh/jt Takt von Tausch und Sprung, bars Scanbalken, qs Querscan.
   Anbindung über BOSS_EXT.mirage (js/boss.js), Bot über SEC_EXT (botGoal/botDanger, tools/balance.mjs).
   Sprites (mirBody, mirEye, mirMask) in js/holoart.js, Masken und Bildfehler (drawMirageExtras), Boss-Bühne
   (BOSS_SHOW.mirage, Todesart 'glitch') und Peilstrahlen (holoDrawCross) bleiben in js/holo.js.
   Globale Namen mit mirage/MIRAGE (holo/HOLO_ gehört dem Sektor). */

/* ---------- Werte ---------- */

/**
 * Körper (Logikpixel 960 × 640): restY Ruhehöhe, sway Pendelweite gesammelt, hp Energie (× Stufe, allein × soloHp),
 * bodyR Leib, eyeR Auge, lock so lange muss der Kreuzungspunkt auf einem Körper liegen (s, auch für holoDrawCross),
 * barV/barGap/barDmg/barWarn Scanbalken (Tempo px/s, Lückenbreite, Schaden, Vorwarnung s).
 */
BOSS_CFG.mirage = {
  restY: 150,
  sway: 140,
  hp: 300,
  soloHp: 0.56, // v0.6.37: allein × 0,8, Phil: Solo etwas zu schwer (vorher 0,7)
  bodyR: 50,
  eyeR: 26,
  lock: 0.4,
  barV: 150,
  barGap: 170,
  barDmg: 24,
  barWarn: 0.7
};

/**
 * Ablauf. Listen mit vier Einträgen gelten je Phase (Index 1–3, Index 0 ungenutzt).
 * st2/st3: Energieanteil, ab dem Phase 2 bzw. 3 beginnt; surge: Aufbäumen beim Wechsel (s); drop: Absinken in Phase 3.
 * n: Zahl der Körper; spread: Abstand der Plätze; oneTime/splitTime: gesammelt/geteilt (s, geteilt allein × tw).
 * shuffle: Takt des Platztauschs (Phase 1–2), flick: Dauer des Tauschs (nichts trifft); jump/jumpWarn: Sprungtakt und
 *   Vorwarnung in Phase 3.
 * fire: Takt der gezielten Schüsse im geteilten Zustand; atk: Takt der Angriffe gesammelt; splitBar: Takt der
 *   Scanbalken im geteilten Zustand (0 = keine); feed: Treffer auf eine Kopie, bis sie einen Ring wirft.
 * shadow: Schattenfleck (dx seitlicher Versatz zum echten Körper, y Höhe am Boden, rx/ry Größe des Flecks).
 * anchor: so lange allein im Fleck stehen (s); anchorDecay: so schnell verfliegt der Anker außerhalb (× dt).
 * open/openSolo: so lange liegt das Auge nach dem Entlarven offen (s); chip: Schadensanteil am geschlossenen Auge.
 * scream: Kugeln im Ring einer gekreuzten Kopie.
 * qs: Querscan in Phase 3 (every Takt s, warn Vorwarnung s, v Tempo px/s, gap halbe Höhe des freien Bands, dmg).
 */
const MIRAGE = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.6,
  drop: 40,
  n: [0, 3, 4, 4],
  spread: [0, 290, 215, 215],
  oneTime: 3,
  splitTime: 9,
  shuffle: [0, 3.4, 3.2, 0],
  flick: 0.35,
  jump: 3.2,
  jumpWarn: 0.9,
  fire: [0, 0.85, 0.75, 0.65],
  atk: [0, 1.6, 1.5, 1.4],
  splitBar: [0, 0, 0, 0],
  feed: 6,
  shadow: { dx: 120, y: 530, rx: 50, ry: 34 },
  anchor: 1.1,
  anchorDecay: 0.6,
  open: 5.5,
  openSolo: 5.5,
  chip: 0.1,
  scream: 10,
  qs: { every: 8.5, warn: 0.9, v: 240, gap: 70, dmg: 22 }
};

/* ---------- Kleine Helfer ---------- */

/** Spielen gerade zwei lebende Piloten? Dann gilt die Kreuzpeilung (js/coop.js). */
const mirageDuo = () => coopDuo();

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function mirageGate(b) {
  if (b.st == 1) return b.max * MIRAGE.st2;
  if (b.st == 2) return b.max * MIRAGE.st3;
  return 0;
}

/** Waagerechte Lage von Platz s (0 … n−1) um die schwankende Mitte. */
function mirageSlotX(b, s) {
  const n = MIRAGE.n[b.st],
    sp = MIRAGE.spread[b.st],
    amp = Math.max(0, W / 2 - (sp * (n - 1)) / 2 - 150) * 0.6;
  return W / 2 + (s - (n - 1) / 2) * sp + Math.sin(b.t * 0.5) * amp;
}

/** Höhe von Platz s (Plätze leicht versetzt, damit es nicht wie eine Reihe aussieht). */
const mirageSlotY = (b, s) => BOSS_CFG.mirage.restY + b.drop + (s % 2 ? 14 : -10);

/** Körper c weich in seine Lage bringen (Teilen und Platztausch sind so als Flug sichtbar). */
function mirageMove(c, tx, ty, dt, k = 6) {
  c.x += (tx - c.x) * Math.min(1, dt * k);
  c.y += (ty - c.y) * Math.min(1, dt * k);
}

/** Der echte Körper (im geteilten Zustand), sonst null. */
const mirageReal = b => (b.cp ? b.cp.find(c => c.real) : null);

/**
 * Lage des Schattenflecks am Boden { x, y } oder null (nur geteilt, ohne Aufbäumen). In Phase 3 liegt er während der
 * Sprung-Vorwarnung schon am Ziel des echten Körpers. Rechnet nur (auch fürs Zeichnen).
 */
function mirageShadow(b) {
  const c = mirageReal(b);
  if (!c || b.ph != 'split' || b.surge > 0) return null;
  const S = MIRAGE.shadow,
    bx = c.jw > 0 ? mirageSlotX(b, c.js) : c.x;
  return { x: clamp(bx + b.ls * S.dx, 60, W - 60), y: S.y, bx, by: c.y };
}

/** Steht ein lebender Pilot im Schattenfleck sh? */
function mirageInShadow(sh) {
  const S = MIRAGE.shadow;
  return G.players.some(p => alive(p) && ((p.x - sh.x) / (S.rx + 6)) ** 2 + ((p.y - sh.y) / (S.ry + 26)) ** 2 < 1);
}

/* ---------- Ablauf ---------- */

/** Teilen: n Körper, der echte auf einem zufälligen Platz, der Schatten fällt auf eine zufällige Seite. */
function mirageSplit(b) {
  const n = MIRAGE.n[b.st],
    real = (Math.random() * n) | 0;
  b.cp = [];
  for (let j = 0; j < n; j++) b.cp.push({ s: j, real: j == real ? 1 : 0, gone: 0, feed: 0, fl: 0, jw: 0, js: j, x: b.x, y: b.y });
  b.ph = 'split';
  b.pt = MIRAGE.splitTime * b.tw;
  b.sh = MIRAGE.shuffle[b.st] * b.tw;
  b.jt = MIRAGE.jump * b.tw;
  b.ls = Math.random() < 0.5 ? -1 : 1;
  b.lk = 0;
  b.an = 0;
  b.sbT = MIRAGE.splitBar[b.st] * 0.5;
  sfx(sfxHas('glitch') ? 'glitch' : 'phase');
  pfxNet('holoPop', b.x, b.y, 2);
}

/** Platztausch (Phase 1–2): Alle flimmern kurz (nichts trifft), danach steht der echte woanders. */
function mirageShuffle(b) {
  const free = b.cp.map((c, j) => j).sort(() => Math.random() - 0.5);
  b.cp.forEach((c, j) => (c.s = free[j]));
  b.fk = MIRAGE.flick;
  b.lk = 0;
  b.an = 0;
  b.ls = -b.ls; // die Lampe wandert: der Schatten fällt jetzt auf die andere Seite
  sfx(sfxHas('glitch') ? 'glitch' : 'warp');
}

/** Sprung ankündigen (Phase 3): zwei Körper tauschen nach der Vorwarnung per Bildfehler die Plätze. */
function mirageJumpWarn(b) {
  const live = b.cp.filter(c => !c.gone);
  if (live.length < 2) return;
  // Bevorzugt den echten Körper mitnehmen, damit sein Schatten sichtbar vorauseilt
  const a = Math.random() < 0.4 ? mirageReal(b) : pick(live),
    o = pick(live.filter(c => c != a));
  a.js = o.s;
  o.js = a.s;
  a.jw = o.jw = MIRAGE.jumpWarn;
  sfx(sfxHas('scan') ? 'scan' : 'charge');
}

/** Sprünge fortschreiben: nach der Vorwarnung stehen die Körper sofort am Ziel (Bildfehler-Funken). */
function mirageJumps(b, dt) {
  for (const c of b.cp) {
    if (!(c.jw > 0)) continue;
    c.jw -= dt;
    if (c.jw > 0) continue;
    c.jw = 0;
    pfxNet('holoPop', c.x, c.y, 1);
    c.s = c.js;
    c.x = mirageSlotX(b, c.s);
    c.y = mirageSlotY(b, c.s);
    pfxNet('holoPop', c.x, c.y, 1);
    if (c.real) b.an = 0;
    sfx(sfxHas('glitch') ? 'glitch' : 'warp');
  }
}

/**
 * Entlarvt (coop = durch Kreuzpeilung, sonst Schattenanker): Kopien zerfallen, die Maske fällt, das Auge liegt offen.
 */
function mirageReveal(b, coop) {
  b.rev = b.revMax = coop ? MIRAGE.open : MIRAGE.openSolo;
  for (const c of b.cp) {
    c.jw = 0;
    if (!c.real && !c.gone) ((c.gone = 1), pfxNet('holoPop', c.x, c.y, 1.4));
  }
  b.pt = Math.max(b.pt, b.rev);
  b.lk = 0;
  b.an = 0;
  addShake(4);
  sfx('crack');
  sfx(sfxHas('glitch') ? 'glitch' : 'phase');
  pfxNet('burst', b.x, b.y + 6, 1.2, '#78fff0');
  if (coop) badgeGet('crosslock');
}

/** Gekreuzte Kopie kreischt: Kugelring, kurzes Flackern, die Peilung beginnt neu. */
function mirageScream(b, c) {
  c.fl = 0.3;
  ring(c.x, c.y + 10, MIRAGE.scream, ebs() * 0.75, R(0, 1));
  pfxNet('holoPop', c.x, c.y, 1);
  sfx(sfxHas('glitch') ? 'glitch' : 'laser');
}

/**
 * Kreuzpeilung auf den Körpern (zu zweit): Liegt der Kreuzungspunkt lock Sekunden auf demselben Körper, ist der echte
 * entlarvt bzw. die Kopie kreischt.
 */
function mirageCross(b, dt) {
  const c = holoCross();
  let j = -1;
  if (c && !(b.fk > 0) && !(b.rev > 0))
    j = b.cp.findIndex(q => !q.gone && !(q.jw > 0) && Math.hypot(q.x - c.x, q.y - c.y) < BOSS_CFG.mirage.bodyR + 6);
  if (j >= 0 && j == b.lkJ) b.lk += dt;
  else b.lk = 0;
  b.lkJ = j;
  if (j < 0 || b.lk < BOSS_CFG.mirage.lock) return;
  b.lk = 0;
  if (b.cp[j].real) mirageReveal(b, true);
  else mirageScream(b, b.cp[j]);
}

/**
 * Schattenanker (allein): im Schattenfleck des echten Körpers stehen, bis er festgenagelt ist. Ein leises Ticken
 * je Viertel, damit man ohne Text merkt, dass es wirkt. Unter BAL_NOCOOP (Messung ohne Zug) aus.
 */
function mirageAnchor(b, dt) {
  const sh = mirageShadow(b);
  if (!sh || window.BAL_NOCOOP || b.fk > 0 || b.rev > 0) return;
  const before = Math.floor((b.an / MIRAGE.anchor) * 4);
  if (mirageInShadow(sh)) b.an += dt;
  else b.an = Math.max(0, b.an - dt * MIRAGE.anchorDecay);
  if (Math.floor((b.an / MIRAGE.anchor) * 4) > before) sfx('tick');
  if (b.an >= MIRAGE.anchor) mirageReveal(b, false);
}

/**
 * Schaden am Vielgesichtigen (Faktor k) mit Phasenschwelle: Die Energie bleibt an der Schwelle stehen, die Körper
 * fließen zusammen, er bäumt sich auf. true = Schuss verbraucht.
 */
function mirageDamage(b, bl, k) {
  const gate = mirageGate(b);
  b.hp -= bl.d * k;
  b.flash = 0.05;
  sfx(k < 1 ? 'tick' : 'hit');
  pfxNet('bhit', bl.x, bl.y);
  if (gate && b.hp <= gate) {
    b.hp = gate;
    b.st++;
    bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
    b.surge = MIRAGE.surge;
    b.rev = 0;
    b.lk = 0;
    b.an = 0;
    b.ph = 'merge';
    b.pt = MIRAGE.surge;
    addShake(6);
    sfx('bossRage');
    pfxNet('burst', b.x, b.y, 2, b.st == 3 ? '#ffffff' : '#ff5ad8');
    return 1;
  }
  if (b.hp <= 0) bossDie(b, bl.o);
  return 1;
}

/* ---------- Angriffe ---------- */

/** Neuer Scanbalken (wandert von oben nach unten, Lücke bei gx). */
function mirageBar(b, gx) {
  const C = BOSS_CFG.mirage;
  b.bars.push({ y: b.y + 40, gx: clamp(gx, C.barGap, W - C.barGap), t: 0, hit: [0, 0] });
}

/** Neuer Querscan (Phase 3): senkrechte Linie fegt quer übers Feld, frei bleibt nur das Band um gy. */
function mirageQscan(b) {
  const p = target(W / 2, H - 100),
    dir = p.x < W / 2 ? -1 : 1; // startet auf der Seite gegenüber dem Gejagten
  b.qs = { x: dir > 0 ? 0 : W, dir, gy: clamp(p.y + R(-90, 90), 300, H - 80), t: 0, hit: [0, 0] };
  sfx(sfxHas('scan') ? 'scan' : 'charge');
}

/**
 * Angriffe: Scanbalken und Querscan fortschreiben (Schaden außerhalb der Lücke), geteilt feuern alle Körper
 * abwechselnd gezielt (auch die Kopien, mit echten Kugeln), gesammelt Fächer, Balken und Pixelregen.
 */
function mirageAttacks(b, dt) {
  const C = BOSS_CFG.mirage,
    Q = MIRAGE.qs;
  for (const bar of b.bars) {
    bar.t += dt;
    if (bar.t < C.barWarn) continue;
    bar.y += C.barV * dt;
    G.players.forEach((p, i) => {
      if (!alive(p) || bar.hit[i] || Math.abs(p.y - bar.y) > 8 || Math.abs(p.x - bar.gx) < C.barGap / 2) return;
      bar.hit[i] = 1;
      hurt(p, C.barDmg);
    });
  }
  b.bars = b.bars.filter(bar => bar.y < H + 20);
  if (b.qs) {
    const q = b.qs;
    q.t += dt;
    if (q.t >= Q.warn) {
      q.x += q.dir * Q.v * dt;
      G.players.forEach((p, i) => {
        if (!alive(p) || q.hit[i] || Math.abs(p.x - q.x) > 8 || Math.abs(p.y - q.gy) < Q.gap) return;
        q.hit[i] = 1;
        hurt(p, Q.dmg);
      });
      if (q.x < -20 || q.x > W + 20) b.qs = null;
    }
  }
  if (b.surge > 0 || b.dying) return;
  // Phase 3: Querscan in festem Takt (in jedem Takt des Kampfs)
  if (b.st == 3 && (b.qsT -= dt) <= 0 && !b.qs) {
    b.qsT = Q.every;
    mirageQscan(b);
  }
  if (b.ph == 'split') {
    if (b.fk > 0) return;
    // Ab Phase 2 auch geteilt Scanbalken (paarweise mit versetzter Lücke)
    if (MIRAGE.splitBar[b.st] && (b.sbT -= dt) <= 0 && b.bars.length < 2) {
      b.sbT = MIRAGE.splitBar[b.st];
      const g = target(b.x, b.y).x + R(-160, 160);
      mirageBar(b, g);
      sfx(sfxHas('scan') ? 'scan' : 'charge');
    }
    b.fire -= dt;
    if (b.fire <= 0) {
      b.fire = MIRAGE.fire[b.st] / Math.min(1.6, G.D);
      const live = b.cp.filter(c => !c.gone && !(c.jw > 0));
      if (!live.length) return;
      const c = pick(live),
        p = target(c.x, c.y),
        a = Math.atan2(p.y - c.y, p.x - c.x);
      for (const s of [-0.12, 0.12]) eShot(c.x, c.y + 20, a + s, ebs() * 0.85);
    }
    return;
  }
  if (b.ph != 'one') return;
  b.atk -= dt;
  if (b.atk > 0) return;
  b.atk = (MIRAGE.atk[b.st] / Math.min(1.6, G.D)) * rageK(b);
  const m = pick(b.st >= 2 ? ['fan', 'bar', 'rain', 'bar'] : ['fan', 'bar', 'rain']);
  if (m == 'fan') {
    const p = target(b.x, b.y),
      a = Math.atan2(p.y - b.y, p.x - b.x);
    for (let j = -3; j <= 3; j++) eShot(b.x, b.y + 24, a + j * 0.16, ebs() * 0.9);
    sfx('laser');
  }
  if (m == 'bar' && b.bars.length < 2) {
    const p = target(b.x, b.y),
      g = p.x + R(-200, 200);
    mirageBar(b, g);
    // Spiegelsaal: ein zweiter Balken folgt, die Lücke auf der anderen Seite
    if (b.st >= 2) {
      mirageBar(b, g + (g < W / 2 ? 1 : -1) * R(160, 240));
      b.bars[b.bars.length - 1].t = -1.4;
    }
    sfx(sfxHas('scan') ? 'scan' : 'charge');
  }
  if (m == 'rain') {
    for (let j = 0; j < (b.st == 3 ? 8 : 6); j++) eShot(R(60, W - 60), -10, Math.PI / 2 + R(-0.15, 0.15), ebs() * R(0.6, 0.9));
    sfx(sfxHas('glitch') ? 'glitch' : 'tick');
  }
}

/* ---------- Anbindung an js/boss.js ---------- */

BOSS_EXT.mirage = {
  /** Anlegen: gesammelt, ein Körper, Phase 1. Keine Änderungen an G (auch für den Schatten-Überflug). */
  mk(b) {
    const C = BOSS_CFG.mirage;
    b.hp = b.max = C.hp * b.hk;
    b.r = C.bodyR;
    b.st = 1;
    b.surge = 0;
    b.drop = 0;
    b.ph = 'one';
    b.pt = MIRAGE.oneTime;
    b.cp = null;
    b.ls = 1;
    b.rev = b.revMax = 0;
    b.fk = 0;
    b.lk = 0;
    b.lkJ = -1;
    b.an = 0;
    b.sh = 0;
    b.jt = 0;
    b.sbT = 0;
    b.qsT = 2;
    b.qs = null;
    b.bars = [];
    b.fire = 0;
  },

  /** Pro Bild: Aufbäumen, Takt (gesammelt, geteilt, zusammenfließen), Bewegung, Koop-Zug, Angriffe. */
  upd(b, dt) {
    const C = BOSS_CFG.mirage;
    b.rage = b.st == 3 ? 1 : 0; // Wut-Optik gehört zur letzten Phase
    b.drop += ((b.st == 3 ? MIRAGE.drop : 0) - b.drop) * Math.min(1, dt * 0.8);
    for (const c of b.cp || []) c.fl = Math.max(0, (c.fl || 0) - dt);
    b.pt -= dt;
    if (b.surge > 0) {
      // Aufbäumen: alles fließt zusammen, er schreit am Ende einen Ring
      b.surge -= dt;
      if (b.cp) for (const c of b.cp) mirageMove(c, b.x, b.y, dt, 7);
      if (b.surge <= 0) {
        ring(b.x, b.y + 20, 14 + b.st * 2, ebs() * 0.7, b.t);
        pfxNet('holoPop', b.x, b.y, 2.5);
        b.ph = 'one';
        b.pt = 1.2;
        b.cp = null;
      }
    } else if (b.ph == 'one') {
      b.x = W / 2 + C.sway * Math.sin(b.t * 0.45);
      b.y += (C.restY + b.drop - b.y) * Math.min(1, dt * 3);
      if (b.pt <= 0) mirageSplit(b);
    } else if (b.ph == 'split') {
      b.fk = Math.max(0, b.fk - dt);
      // Solange der Schatten gehalten wird (Anker oder Peilung), kann er weder tauschen noch springen
      const held = b.an > 0 || b.lk > 0;
      if (b.rev > 0) b.rev = Math.max(0, b.rev - dt);
      else if (held) {
        // nichts: festgenagelt
      } else if (b.st < 3 && (b.sh -= dt) <= 0) {
        b.sh = MIRAGE.shuffle[b.st] * b.tw;
        mirageShuffle(b);
      } else if (b.st == 3) {
        mirageJumps(b, dt);
        if ((b.jt -= dt) <= 0 && !b.cp.some(c => c.jw > 0)) {
          b.jt = MIRAGE.jump * b.tw;
          mirageJumpWarn(b);
        }
      }
      for (const c of b.cp) mirageMove(c, mirageSlotX(b, c.s), mirageSlotY(b, c.s), dt, b.fk > 0 ? 9 : 4);
      const real = mirageReal(b);
      b.x = real.x;
      b.y = real.y;
      if (mirageDuo()) {
        b.an = 0;
        if (!window.BAL_NOCOOP) mirageCross(b, dt);
      } else mirageAnchor(b, dt);
      if (b.pt <= 0 && !(b.rev > 0)) {
        b.ph = 'merge';
        b.pt = 0.7;
        sfx(sfxHas('glitch') ? 'glitch' : 'phase');
      }
    } else if (b.ph == 'merge') {
      for (const c of b.cp) mirageMove(c, b.x, b.y, dt, 7);
      if (b.pt <= 0) {
        b.ph = 'one';
        b.pt = MIRAGE.oneTime;
        b.cp = null;
        b.rev = 0;
      }
    }
    if (b.rev > 0) gauge(b, b.rev); // schmaler Balken: so lange liegt das Auge offen
    mirageAttacks(b, dt);
  },

  /**
   * Treffer: Nur das Auge des echten Körpers im geteilten Zustand nimmt Schaden, offen voll, geschlossen nur chip.
   * Gesammelt, beim Zusammenfließen, beim Platztausch und beim Aufbäumen prallt alles ab. Kopien schlucken und laden auf.
   */
  hit(b, bl) {
    const C = BOSS_CFG.mirage,
      d2 = c => (bl.x - c.x) ** 2 + (bl.y - c.y) ** 2;
    if (b.ph != 'split' || b.fk > 0 || b.surge > 0) {
      const list = b.ph == 'one' || !b.cp ? [b] : b.cp.filter(c => !c.gone);
      if (list.some(c => d2(c) < (C.bodyR + 2) ** 2)) {
        clink(bl);
        return 1;
      }
      return 0;
    }
    for (const c of b.cp) {
      if (c.gone) continue;
      if (c.real) {
        if ((bl.x - c.x) ** 2 + (bl.y - c.y - 6) ** 2 < C.eyeR ** 2) {
          if (b.rev > 0) return mirageDamage(b, bl, 1);
          c.fl = 0.06; // geschlossene Maske: nur Kratzer
          return mirageDamage(b, bl, diffChip(MIRAGE.chip)); // alter Weg × Stufe (js/diff.js)
        }
        if (inShotLane(bl, c.x, c.y + 6, C.eyeR)) return 0; // Schusskanal zum Auge
        if (d2(c) < (C.bodyR + 2) ** 2) {
          clink(bl);
          return 1;
        }
        continue;
      }
      if (d2(c) >= (C.bodyR + 2) ** 2) continue;
      // Kopie: lädt sich auf und wirft bei feed Treffern einen Ring
      c.feed++;
      c.fl = 0.08;
      pfxNet('holoPop', bl.x, bl.y, 0.3);
      if (c.feed >= MIRAGE.feed) {
        c.feed = 0;
        ring(c.x, c.y, b.rage ? 12 : 10, ebs() * 0.8, R(0, 1));
        sfx(sfxHas('glitch') ? 'glitch' : 'laser');
      }
      return 1;
    }
    return 0;
  },

  /** Ziel für Suchsporen: das Auge des echten Körpers (nur geteilt). */
  targets(b, t) {
    if (b.ph == 'split' && !(b.fk > 0) && !(b.surge > 0)) t.push({ x: b.x, y: b.y });
  },

  /** Berührung: jeder Körper ist massiv. */
  touch(b, p, hit) {
    const r = BOSS_CFG.mirage.bodyR - 8;
    if (b.ph == 'one' || !b.cp) return hit(b.x, b.y, r);
    return b.cp.some(c => !c.gone && hit(c.x, c.y, r));
  },

  /** Abgang: Kopien erlöschen sofort, der Ton stottert in Bildfehlern (Todesart 'glitch' in js/bossshow.js). */
  death(b, dt) {
    if (b.cp)
      for (const c of b.cp)
        if (!c.real && !c.gone) {
          c.gone = 1;
          pfxNet('holoPop', c.x, c.y, 1.4);
        }
    b.bars = [];
    b.qs = null;
    if (Math.random() < dt * (3 + bossShowDieA(b) * 10)) sfx(sfxHas('glitch') ? 'glitch' : 'tick');
    return false;
  },

  draw: b => mirageDraw(b)
};

/* ---------- Zeichnen (ändert keinen Zustand) ---------- */

/**
 * Alle Körper gleich (auch das Leuchten), nur im Schattenlauf der Boss-Bühne allein der echte. Außerhalb des
 * Schattenlaufs: Schattenfleck, Sprungziele, Maske im Fall, Scanbalken und Querscan.
 */
function mirageDraw(b) {
  const C = BOSS_CFG.mirage,
    fl = b.flash > 0 || rageBlink(b),
    shadow = BSHOW.pass, // Schattenlauf der Boss-Bühne: Nur das Echte wirft einen Schatten
    open = b.ph == 'split' && !(b.fk > 0) && b.rev > 0,
    list = b.ph == 'one' || !b.cp ? [{ x: b.x, y: b.y, real: 1 }] : b.cp.filter(c => !c.gone);
  if (!shadow) mirageDrawShadow(b);
  for (const c of list) {
    if (shadow && !c.real) continue;
    const x = lx(c.x),
      y = lx(c.y),
      jit = b.fk > 0 || c.jw > 0.6 ? Math.round(R(-6, 6)) * 2 : 0; // Platztausch und Sprungbeginn: Bild springt
    if (!shadow && !c.real) {
      // Kopien bekommen dasselbe Leuchten, das die Boss-Bühne dem echten gibt (siehe bossShowDrawBoss)
      const beat = Math.pow(Math.max(0, Math.sin(tt * (b.rage ? 5.5 : 3.2))), 6);
      gxGlow(x, y, lx(70) * (1.3 + beat * 0.3), '#ff5ad8', 0.12 + beat * 0.14);
      if (b.rage) gxHeat(x, y - 10, 70, 0.8);
    }
    if ((b.fk > 0 || b.surge > 0) && !shadow) {
      // Farbsaum beim Platztausch und Aufbäumen
      const S = SP.mirBody;
      gxImg(S.wh, x - S.w / 2 - 3 + lx(jit), y - S.h / 2, { a: 0.3, tint: '#ff5ad8', add: true });
      gxImg(S.wh, x - S.w / 2 + 3 + lx(jit), y - S.h / 2, { a: 0.3, tint: '#78fff0', add: true });
    }
    spr(SP.mirBody, c.x + jit, c.y, { fl: fl || c.fl > 0 });
    // Auge: offen nur entlarvt; die gefallene Maske rutscht noch kurz nach unten weg
    if (open && c.real) {
      spr(SP.mirEye, c.x, c.y + 6, { fl });
      const k = (b.revMax - b.rev) / 0.6;
      if (!shadow && k < 1) {
        const M = SP.mirMask;
        gxImg(M.img, lx(c.x + k * 10) - (M.w >> 1), lx(c.y + 6 + k * 40) - (M.h >> 1), { a: 1 - k });
      }
    } else spr(SP.mirMask, c.x + jit, c.y + 6, { fl });
    if (shadow) continue;
    drawMirageExtras(b, x + lx(jit), y, open);
    if (c.feed > 0) gxGlow(x, y + 3, 10 + c.feed * 3, '#ff5ad8', 0.15 + c.feed * 0.08);
    if (c.real && open) {
      // Entlarvt: weißer Umriss und kaltes Leuchten am Auge
      gxRing(x, y, lx(C.bodyR) + 2, lx(C.bodyR) + 2, '#ffffff', 0.5 + 0.3 * Math.sin(tt * 14));
      gxGlow(x, y + 3, 18, '#78fff0', 0.6);
    }
    if (c.real && !open && b.an > 0) {
      // Schattenanker greift: Risse im Maskenglanz, wachsend mit dem Anker
      const k = Math.min(1, b.an / MIRAGE.anchor);
      gxGlow(x, y + 3, 8 + k * 12, '#78fff0', 0.2 + k * 0.5);
    }
  }
  if (shadow) return;
  // Sprungziele (Phase 3): flackernder Umriss am Zielplatz
  if (b.ph == 'split' && b.cp)
    for (const c of b.cp) {
      if (!(c.jw > 0) || c.gone) continue;
      const tx = lx(mirageSlotX(b, c.js)),
        ty = lx(mirageSlotY(b, c.js)),
        a = ((tt * 16) | 0) % 2 ? 0.7 : 0.3;
      gxRing(tx, ty, lx(C.bodyR), lx(C.bodyR) * 0.8, '#ff5ad8', a);
      gxRing(tx, ty, lx(C.bodyR) * 0.6, lx(C.bodyR) * 0.5, '#78fff0', a * 0.7);
    }
  // Zusammenfließen und Aufbäumen: Lichtfäden zur Mitte
  if ((b.ph == 'merge' || b.surge > 0) && b.cp)
    for (const c of b.cp) gxGlowLine(lx(c.x), lx(c.y), lx(b.x), lx(b.y), 3, '#ff5ad8', 0.4);
  for (const bar of b.bars) mirageDrawBar(bar);
  if (b.qs) mirageDrawQscan(b.qs);
}

/**
 * Langer Schatten des echten Körpers: dunkle, gepunktete Bahn schräg vom Leib zum Fleck am Boden, der Fleck selbst als
 * dunkles Oval mit hellem Saum. Der Anker füllt einen inneren Ring (zieht sich zusammen wie die Peilung).
 */
function mirageDrawShadow(b) {
  const sh = mirageShadow(b);
  if (!sh || b.rev > 0) return; // entlarvt: der Schatten hat seine Arbeit getan
  const S = MIRAGE.shadow,
    x = lx(sh.x),
    y = lx(sh.y),
    rx = lx(S.rx),
    ry = lx(S.ry),
    k = Math.min(1, b.an / MIRAGE.anchor),
    on = !mirageDuo() && mirageInShadow(sh);
  // Bahn: dunkles Band schräg vom Leib zum Fleck, unten breiter (wie ein langer Schatten auf dem Boden)
  const x0 = lx(sh.bx),
    y0 = lx(sh.by + 40);
  for (let j = 0; j < 4; j++) gxLine(x0, y0, x, y, 2 + j * 3, '#05020a', 0.14);
  // helle Ränder als Striche, die zum Fleck hinunterwandern (sonst verschwindet das dunkle Band im dunklen Boden)
  const n = 12,
    run = (tt * 1.5) % 1;
  for (const sd of [-1, 1])
    for (let j = 0; j < n; j++) {
      const q0 = (j + run) / n,
        q1 = q0 + 0.45 / n,
        ex = q => x0 + (x - x0) * q + sd * (2 + q * rx * 0.85),
        ey = q => y0 + (y - y0) * q;
      if (q1 > 1) continue;
      gxLine(ex(q0), ey(q0), ex(q1), ey(q1), 1.5, '#e8d8ff', 0.5 + 0.4 * q0);
    }
  // Heller Hof um den Fleck (auch bei Grafik "Klassisch"), damit der Schatten auf dem dunklen Boden lesbar bleibt
  for (let j = -ry - 4; j <= ry + 4; j++) {
    const hw = (rx + 10) * Math.sqrt(Math.max(0, 1 - (j / (ry + 5)) ** 2));
    gxRect(snap(x - hw), snap(y + j), hw * 2, 1, '#4a2c6e', 0.35);
  }
  // Fleck: flach gedrückter Umriss des echten Leibs, fast schwarz
  const B = SP.mirBody,
    w = rx * 2.2,
    h = ry * 2.1;
  gxImg(B.wh, x - w / 2, y - h / 2, { w, h, tint: '#0a0414', a: 0.78 });
  const pulse = 0.45 + 0.25 * Math.sin(tt * 5);
  gxRing(x, y, rx + 1, ry + 1, on ? '#78fff0' : '#d8b8ff', on ? 0.9 : pulse);
  gxRing(x, y, rx + 3, ry + 3, '#ff5ad8', pulse * 0.5);
  if (k > 0) {
    const r = 1 - k;
    gxRing(x, y, rx * (0.2 + r * 0.8), ry * (0.2 + r * 0.8), '#ffffff', 0.4 + k * 0.5);
    gxGlow(x, y, 10 + k * 16, '#78fff0', 0.2 + k * 0.4);
  }
}

/** Scanbalken zeichnen: gepunktete Vorwarnung, dann grelle Linie mit Lücke und Funken an den Kanten. */
function mirageDrawBar(bar) {
  const C = BOSS_CFG.mirage,
    y = lx(bar.y),
    g0 = lx(bar.gx - C.barGap / 2),
    g1 = lx(bar.gx + C.barGap / 2);
  if (bar.t < C.barWarn) {
    if (bar.t < 0) return; // zweiter Balken im Spiegelsaal: noch nicht angekündigt
    const a = ((tt * 14) | 0) % 2 ? 0.7 : 0.3;
    for (let x = 0; x < LW; x += 4) if (x < g0 || x > g1) gxRect(x, y, 2, 0.5, '#ff5ad8', a);
    gxRing(lx(bar.gx), y, (g1 - g0) / 2, 3, '#78fff0', 0.5);
    return;
  }
  for (const [x0, x1] of [
    [0, g0],
    [g1, LW]
  ]) {
    gxLine(x0, y, x1, y, 2, '#ff5ad8', 0.9);
    gxLine(x0, y, x1, y, 0.5, '#ffffff', 1);
    gxGlowLine(x0, y, x1, y, 8, '#ff5ad8', 0.5);
  }
  gxGlow(g0, y, 6, '#ffffff', 0.6);
  gxGlow(g1, y, 6, '#ffffff', 0.6);
}

/** Querscan zeichnen: gepunktete Vorwarnung am Startrand mit Markierung des freien Bands, dann die fegende Linie. */
function mirageDrawQscan(q) {
  const Q = MIRAGE.qs,
    x = lx(q.x),
    g0 = lx(q.gy - Q.gap),
    g1 = lx(q.gy + Q.gap);
  if (q.t < Q.warn) {
    const a = ((tt * 14) | 0) % 2 ? 0.7 : 0.3,
      wx = q.dir > 0 ? 3 : LW - 3;
    for (let y = 0; y < LH; y += 4) if (y < g0 || y > g1) gxRect(wx - 0.25, y, 0.5, 2, '#ff5ad8', a);
    // freies Band: zwei cyane Striche über die ganze Breite, kurz angedeutet
    for (let xx = 0; xx < LW; xx += 8) {
      gxRect(xx, g0, 3, 0.5, '#78fff0', a * 0.6);
      gxRect(xx, g1, 3, 0.5, '#78fff0', a * 0.6);
    }
    return;
  }
  for (const [y0, y1] of [
    [0, g0],
    [g1, LH]
  ]) {
    gxLine(x, y0, x, y1, 2, '#ff5ad8', 0.9);
    gxLine(x, y0, x, y1, 0.5, '#ffffff', 1);
    gxGlowLine(x, y0, x, y1, 8, '#ff5ad8', 0.5);
  }
  gxGlow(x, g0, 6, '#ffffff', 0.6);
  gxGlow(x, g1, 6, '#ffffff', 0.6);
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Ziel des Bots im Kampf gegen den Vielgesichtigen, oder null: Grundziel (mirageBotBase), angepasst an Scanbalken
 * und Querscan.
 */
function mirageBotGoal(p) {
  const b = G.boss;
  if (!b || b.k != 'mirage' || b.dying || b.intro > 0) return null;
  const C = BOSS_CFG.mirage;
  let [x, y] = mirageBotBase(b, p);
  // Ein Scanbalken kommt von oben: rechtzeitig in seine Lücke (ein Mensch sieht sie ja kommen); kommt danach noch einer,
  // schon an den Rand der Lücke, der näher an seiner Lücke liegt
  const bars = b.bars.filter(q => q.t > -1 && q.y < p.y - 6 && p.y - q.y < (b.rev > 0 ? 300 : 520)).sort((q, r) => r.y - q.y);
  if (bars.length) {
    const g = bars[0].gx;
    x = clamp(bars[1] ? bars[1].gx : x, g - C.barGap / 2 + 34, g + C.barGap / 2 - 34);
    y = p.y;
  }
  // Querscan: ins freie Band
  if (b.qs) y = b.qs.gy;
  return [x, y];
}

/**
 * Grundziel ohne Balken: gesammelt, Aufbäumen, Platztausch auseinander; entlarvt unter das Auge; zu zweit so, dass sich
 * die Peilstrahlen auf dem echten Körper kreuzen (am Rand höher fliegen, dann kreuzen sie früher); allein in den
 * Schattenfleck. BAL_NOCOOP: unter den echten Körper (nur Kratzer).
 */
function mirageBotBase(b, p) {
  const low = H - 90,
    duo = mirageDuo();
  if (b.ph != 'split' || b.surge > 0) return [b.x + (p.i ? 120 : -120), low];
  if (b.rev > 0 || window.BAL_NOCOOP) return [b.x + (duo ? (p.i ? 18 : -18) : 0), low];
  if (duo) {
    const tan = Math.tan(HOLO_CROSS.tilt),
      half = Math.max(40, Math.min((low - b.y) * tan, Math.min(b.x, W - b.x) - 36));
    return [b.x + (p.i ? half : -half), b.y + half / tan];
  }
  const sh = mirageShadow(b);
  return sh ? [sh.x, sh.y] : [b.x, low];
}

/** Gefahren für den Bot: Scanbalken und Querscan außerhalb ihrer Lücke, kurz bevor und während sie treffen. */
function mirageBotDanger(x, y) {
  const b = G.boss;
  if (!b || b.k != 'mirage') return 0;
  const C = BOSS_CFG.mirage,
    Q = MIRAGE.qs;
  let d = 0;
  for (const bar of b.bars) {
    if (bar.t < 0 || Math.abs(x - bar.gx) <= C.barGap / 2 - 24 || y < bar.y - 10) continue; // schon vorbei
    const ahead = bar.y + C.barV * 0.5;
    if (bar.t > C.barWarn * 0.5 && y < ahead + 20) d += 4e5;
  }
  const q = b.qs;
  if (q && q.t > Q.warn * 0.4) {
    const ahead = q.x + q.dir * Q.v * 0.5;
    if (x > Math.min(q.x, ahead) - 24 && x < Math.max(q.x, ahead) + 24 && Math.abs(y - q.gy) > Q.gap - 22) d += 4e5;
  }
  return d;
}

SEC_EXT.push({ botGoal: mirageBotGoal, botDanger: mirageBotDanger });
