/* Biostorm · Leviathan, Endboss des Tiefenschlunds (LV 1), ab v0.6.17 "Erstickung" (Phils Wahl 2026-12-15)
   Vorher kannte er ein Muster: Kiemen atmen im Wechsel, beide zerstört öffnen das Maul, unter 35 % Wut mit Sog.
   Jetzt kämpft er in drei Phasen nach seiner Energie:
   1. Atmen (über LEVI.st2): Kiemen im Wechsel wie früher, Blitze über einem Piloten, Blasenfächer aus dem Maul,
      ab und zu zwei Gasblasen neben dem Kopf.
   2. Gewitterwolke (bis LEVI.st3): Er schwingt schneller. Dazu ein Blitzvorhang über die ganze Breite mit einer
      einzigen Lücke (die Lücke markieren zwei helle Pfosten, solange der Vorhang flackert) und die Schwanzpeitsche:
      eine rote Warnspur quer durchs Feld, kurz danach fegt der Schwanz genau dort entlang.
   3. Mahlstrom: Ein Strudel um das Maul zieht die Schiffe an und biegt ALLE Kugeln in eine Spirale, dazu Spiralsalven
      aus dem Schlund. Vorhang und Peitsche bleiben.
   An jeder Schwelle wird die Energie festgehalten: Er bäumt sich auf (Maul zu, unverwundbar) und wechselt die Phase.

   Koop-Zug "Würgegriff": Alle paar Sekunden atmet er tief ein. Vorher saugen Ringe in beide Kiemen (Warnung), dann
   stehen BEIDE Kiemen kurz weit offen (weiße Ringe, schmaler Zeitbalken). Fallen beide in diesem Fenster, erstickt
   er: Das Maul steht lange weit offen und nimmt vollen Schaden. Zu zweit muss jeder Pilot eine Kieme brechen.
   Allein (Solo-Ersatz, genauso Pflicht): Beim Einatmen schwebt eine Gasblase unter der Kieme, die weiter vom Piloten
   weg ist. Man bricht die nahe Kieme und lässt die Blase platzen, ihre Feuerwolke reißt die ferne Kieme auf.
   Ohne Zug (alter Weg): Kiemen einzeln im Wechsel brechen öffnet das Maul nur kurz und gedämpft (LEVI.old), sehr zäh.

   Zustand liegt im Boss b (geht mit dem Snapshot an den Gast): st Phase, surge Aufbäumen, br/brT/brNext Atemzug,
   open/dmgK/choke Maul, curt Blitzvorhang, lash Schwanzpeitsche, spir Spiralsalve. Die Gasblase des Solo-Ersatzes
   ist ein normaler Gegner 'bloat' mit lev = Seite (0 links, 1 rechts), damit sie wie jede Gasblase platzt.
   Werte des Körpers in BOSS_CFG.levi, Ablauf in LEVI. Anbindung über BOSS_EXT.levi (js/boss.js), Bot über SEC_EXT
   (botGoal/botDanger, tools/balance.mjs). Der Körper selbst wird weiter von drawLevi (js/render.js) gezeichnet.
   Globale Namen mit levi/LEVI (leviBody*, leviSeg*, LEVI_SPINES/LEVI_BARNACLES/LEVI_ORGANS gehören js/sprites.js). */

/* ---------- Werte ---------- */

/**
 * Körper (Logikpixel 960 × 640): restY Ruhehöhe, sway Pendelweite, hp Energie (× Stufe, allein × soloHp),
 * gillHp Energie je Kieme außerhalb des Einatmens, regrow s bis eine einzelne Kieme nachwächst (allein × 1,6),
 * swap s je Atemseite (allein × swapSolo), bodyR Rumpfradius, mouthR/mouthDy Maul, gillDx/gillDy Lage der Kiemen.
 */
BOSS_CFG.levi = {
  restY: 140,
  sway: 150,
  hp: 350,
  soloHp: 0.48, // allein: Würgegriff mit Gasblase dauert länger als zu zweit
  gillHp: 28,
  regrow: 6,
  swap: 3,
  swapSolo: 1.25,
  bodyR: 82,
  mouthR: 30,
  mouthDy: 70,
  gillDx: 112,
  gillDy: 6
};

/**
 * Ablauf. Listen mit vier Einträgen gelten je Phase (Index 1–3, Index 0 ungenutzt).
 * st2/st3: Energieanteil, ab dem Phase 2 bzw. 3 beginnt; surge: so lange bäumt er sich beim Wechsel auf (s).
 * swayK: Tempo des Pendelns; cycle: Pause zwischen zwei Angriffen (s).
 * breath: Atemzug (every s Abstand, first s bis zum ersten, warn s Ansaugen, win s offen zu zweit, winSolo allein
 *   (4 statt 3,4: allein entscheidet das Fenster über die Kampfdauer, nicht die Energie; Bot rund 100 s),
 *   hpK Energie der Kiemen im Fenster relativ zu gillHp (ohne Stufen-Faktor, damit auch eine schwache Kanone sie
 *   bricht), still Pendeltempo beim Atemzug, farK allein: Energie der Kieme über der Gasblase, so gering,
 *   dass die Feuerwolke sie sicher aufreißt; bubDx/bubDy Lage der Blase unter der Kieme, zur Mitte hin versetzt, aber außerhalb des Rumpfs, sonst fängt der Kopf die Schüsse).
 * choke: so lange steht das Maul nach dem Würgegriff offen (s), voller Schaden.
 * old: alter Weg (beide Kiemen einzeln gebrochen): open s offen (allein × 1,6), dmgK Schadensanteil allein, dmgDuo zu zweit.
 * curtain: Blitzvorhang (warn s Flackern, hit s Einschlag, gap halbe Lückenbreite, reach so weit vom gejagten Piloten
 *   darf die Lücke liegen, dmg Schaden, top Oberkante in Abstand unter dem Boss).
 * lash: Schwanzpeitsche (warn s Warnspur, hit s Hieb, w halbe Breite, dmg Schaden).
 * mael: Mahlstrom in Phase 3 (pull Sog px/s, pullOpen Sog bei offenem Maul, turn Drehung der Kugeln rad/s,
 *   R Reichweite, spirT Dauer der Spiralsalve, spirDt Abstand der Schüsse, spirV Tempo, spirW Drehtempo der Arme).
 */
const LEVI = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.8,
  swayK: [0, 1, 1.25, 1.45],
  cycle: [0, 2.2, 2.1, 2.0],
  breath: { every: [0, 6.5, 6, 5.5], first: 4, warn: 1.1, win: 2.2, winSolo: 4, hpK: 0.35, farK: 0.3, still: 0.15, bubDx: 45, bubDy: 70 },
  choke: 5.5,
  old: { open: 2.4, dmgK: 0.35, dmgDuo: 0.15 },
  curtain: { warn: 1.4, hit: 0.35, gap: 90, reach: 170, dmg: 30, top: 70 },
  lash: { warn: 1.1, hit: 0.3, w: 22, dmg: 30 },
  mael: { pull: 38, pullOpen: 18, turn: 0.55, R: 560, spirT: 2.4, spirDt: 0.12, spirV: 125, spirW: 2.2 }
};

/* ---------- Kleine Helfer ---------- */

/** Mitte des Mauls (Logikpixel). */
const leviMouth = b => [b.x, b.y + BOSS_CFG.levi.mouthDy];

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function leviGate(b) {
  if (b.st == 1) return b.max * LEVI.st2;
  if (b.st == 2) return b.max * LEVI.st3;
  return 0;
}

/** Spielen gerade zwei lebende Piloten? Dann gilt der Würgegriff zu zweit (js/coop.js). */
const leviDuo = () => coopDuo();

/** Gasblase des Solo-Ersatzes (oder null). */
const leviBubble = () => G.en.find(e => e.k == 'bloat' && e.lev !== undefined && !e.dead) || null;

/** Alle Kiemen wieder heil und mit voller Energie. */
function leviRegrow(b) {
  for (const g of b.parts) {
    g.alive = 1;
    g.hp = g.max;
    g.cut = 0;
  }
  sfx('regrow');
}

/* ---------- Erzeugen ---------- */

/** Leviathan anlegen: Energie, Phase 1, zwei Kiemen (links offen, rechts geschlossen), erster Atemzug kommt bald. */
function leviMk(b) {
  const C = BOSS_CFG.levi;
  b.hp = b.max = C.hp * b.hk;
  b.r = C.bodyR;
  b.st = 1;
  b.surge = 0;
  b.open = 0;
  b.dmgK = 1;
  b.choke = 0;
  b.side = 0; // offene Seite beim normalen Atmen: 0 links, 1 rechts
  b.swapT = C.swap * (b.tw > 1 ? C.swapSolo : 1);
  b.br = ''; // Atemzug: '' ruhig, 'warn' Ansaugen, 'in' beide Kiemen offen
  b.brT = 0;
  b.brNext = LEVI.breath.first;
  b.suck = 0; // Sog der alten Wut (bleibt für drawLevi; hier nur noch im Mahlstrom-Bild genutzt)
  b.bolts = []; // Blitzeinschläge { x, t } (updBolts in js/sector.js)
  b.curt = null; // Blitzvorhang { gx, t }
  b.lash = null; // Schwanzpeitsche { x0, y0, x1, y1, t }
  b.spir = 0; // Restzeit der Spiralsalve
  b.spirT = 0;
  b.spirA = 0;
  b.seq = 0; // Zähler für die Angriffsfolge
  // Kiemen ohne die Erleichterung bossHp < 1 (js/diff.js): Weichere Kiemen brächen schon vor dem Atemzug einzeln und lösten
  // den gedämpften alten Weg aus, der Würgegriff käme seltener und der Kampf dauerte allein sogar länger (Bot, v0.6.53)
  const gillHp = (C.gillHp * b.hk) / Math.min(1, diffK('bossHp'));
  b.parts = [0, 1].map(i => ({
    k: 'gill',
    x: W / 2,
    y: 0,
    r: 18,
    hp: gillHp,
    max: gillHp,
    alive: 1,
    shut: i, // geschlossen: Schüsse prallen ab
    re: 0, // Zeit bis zum Nachwachsen nach der Zerstörung
    cut: 0, // 1 = im Atemfenster gebrochen
    by: -1, // Pilot, der sie im Atemfenster gebrochen hat
    i,
    flash: 0
  }));
}

/* ---------- Ablauf je Bild ---------- */

/** Leviathan pro Frame: Pendeln, Phasen, Atemzug, Maul, Angriffe, Blitzvorhang, Peitsche und Mahlstrom. */
function leviUpd(b, dt) {
  const C = BOSS_CFG.levi;
  // Pendeln über eine eigene Uhr: Beim tiefen Atemzug hält er fast still, damit man die Kiemen treffen kann
  b.sw = (b.sw || 0) + dt * (b.br ? LEVI.breath.still : 1) * LEVI.swayK[b.st];
  b.x = W / 2 + C.sway * Math.sin(b.sw * 0.3);
  b.rage = b.st == 3 ? 1 : 0; // Wut-Optik (rote Leuchtorgane, Aufblitzen) gehört jetzt zur letzten Phase
  for (const g of b.parts) {
    g.x = b.x + (g.i ? 1 : -1) * C.gillDx;
    // Beim Einatmen blähen sich die Kiemen und zittern
    const swell = b.br ? 3 * Math.sin(b.t * 20) : 0;
    g.y = b.y + C.gillDy + Math.sin(b.t * 1.5 + g.i * 2) * 3 + swell;
  }
  updBolts(b.bolts, dt, b.y + 60);
  leviCurtainUpd(b, dt);
  leviLashUpd(b, dt);
  if (b.st == 3) leviMaelstrom(b, dt);

  // Aufbäumen an der Phasenschwelle: Maul zu, Kiemen zu, keine Angriffe
  if (b.surge > 0) {
    b.surge -= dt;
    for (const g of b.parts) g.shut = 1;
    if (b.surge <= 0) {
      ring(b.x, b.y + C.mouthDy, 12 + b.st * 2, 120, b.t);
      b.atk = 1.2;
    }
    return;
  }

  if (b.open > 0) leviOpenUpd(b, dt);
  else leviBreathUpd(b, dt);
  leviAttack(b, dt);
}

/** Maul offen (nach dem Würgegriff oder dem alten Weg): Zeitbalken, danach wächst alles nach. */
function leviOpenUpd(b, dt) {
  b.open -= dt;
  gauge(b, b.open);
  for (const g of b.parts) g.shut = 1;
  if (b.open > 0) return;
  b.choke = 0;
  b.dmgK = 1;
  leviRegrow(b);
  b.br = '';
  b.brNext = LEVI.breath.every[b.st] * 0.6; // nach dem Schließen kommt der nächste Atemzug etwas früher
}

/**
 * Atmen: normal im Wechsel über eine Kieme, alle breath.every s ein tiefer Atemzug (Ansaugen, dann beide offen;
 * eine gebrochene Kieme schwillt dafür wieder an, damit der alte Weg den Atemtakt nicht aufhält).
 * Bricht eine Kieme, wächst sie nach regrow s nach; sind beide gebrochen, öffnet sich das Maul (Würgegriff
 * oder alter Weg, siehe leviPartDown).
 */
function leviBreathUpd(b, dt) {
  const B = LEVI.breath,
    C = BOSS_CFG.levi;
  for (const g of b.parts)
    if (!g.alive && (g.re -= dt) <= 0) {
      g.alive = 1;
      g.hp = g.max;
      g.cut = 0;
      sfx('regrow');
    }
  const alive = b.parts.filter(g => g.alive);

  if (b.br == 'warn') {
    // Ansaugen: Ringe ziehen sich in beide Kiemen, die Kiemen sind noch zu
    b.brT -= dt;
    for (const g of b.parts) g.shut = 1;
    leviBubbleHold(b);
    if (b.brT <= 0) leviBreathOpen(b);
    return;
  }
  if (b.br == 'in') {
    // Tief eingeatmet: beide Kiemen weit offen, Zeitbalken; danach atmet er aus und es geht normal weiter
    b.brT -= dt;
    gauge(b, b.brT);
    for (const g of b.parts) g.shut = 0;
    leviBubbleHold(b);
    if (b.brT <= 0) leviBreathEnd(b);
    return;
  }

  // Ruhiges Atmen: eine Seite offen, Wechsel hörbar; lebt nur eine Kieme, bleibt sie offen (er japst)
  if ((b.swapT -= dt) <= 0) {
    b.swapT = C.swap * (b.tw > 1 ? C.swapSolo : 1);
    b.side = 1 - b.side;
    sfx('ping');
  }
  for (const g of b.parts) g.shut = alive.length == 1 ? (g.alive ? 0 : 1) : g.i == b.side ? 0 : 1;

  // Der tiefe Atemzug kommt im festen Takt: Eine gebrochene Kieme schwillt dafür sofort wieder an
  if ((b.brNext -= dt) <= 0) {
    for (const g of b.parts)
      if (!g.alive) {
        g.alive = 1;
        g.hp = g.max;
      }
    b.br = 'warn';
    b.brT = B.warn;
    sfx('wake');
    // Solo-Ersatz: Gasblase schräg unter der Kieme, die weiter vom Piloten weg ist
    if (!leviDuo()) {
      const p = target(b.x, b.y),
        far = p.x < b.x ? 1 : 0;
      G.en.push(mkE('bloat', { x: b.parts[far].x, y: b.parts[far].y + B.bubDy, t: 0, lev: far }));
      leviBubbleHold(b);
    }
  }
}

/** Atemfenster öffnen: beide Kiemen offen, mit der (etwas geringeren) Energie des Fensters. */
function leviBreathOpen(b) {
  const B = LEVI.breath;
  b.br = 'in';
  b.brT = leviDuo() ? B.win : B.winSolo;
  const bub = leviBubble();
  for (const g of b.parts) {
    // Feste Energie im Fenster (nicht mit der Stufe skaliert): später in der Bossjagd wäre sie sonst kaum zu brechen
    g.hp = BOSS_CFG.levi.gillHp * (bub && bub.lev == g.i ? B.farK : B.hpK);
    g.cut = 0;
    g.by = -1;
  }
  sfx('gust');
  pfxNet('burst', b.x, b.y, 0.8, '#ffd0f0');
}

/** Atemfenster vorbei, ohne dass er erstickt ist: ausatmen, Blase treibt davon, normal weiter. */
function leviBreathEnd(b) {
  b.br = '';
  b.brNext = LEVI.breath.every[b.st];
  for (const g of b.parts) {
    g.cut = 0;
    if (g.alive) g.hp = g.max;
  }
  const bub = leviBubble();
  if (bub) bub.lev = undefined; // treibt ab jetzt wie eine normale Gasblase
  ring(b.x, b.y + BOSS_CFG.levi.mouthDy, 8, 100, b.t); // Ausatmen: ein lockerer Blasenring
}

/** Hält die Gasblase des Solo-Ersatzes unter ihrer Kieme (sonst würde sie wie jede Blase abtreiben). */
function leviBubbleHold(b) {
  const bub = leviBubble();
  if (!bub) return;
  const g = b.parts[bub.lev],
    B = LEVI.breath;
  bub.x = g.x + (g.i ? -1 : 1) * B.bubDx; // zur Mitte hin, die Feuerwolke reicht trotzdem bis zur Kieme
  bub.y = g.y + B.bubDy;
}

/**
 * Eine Kieme ist gebrochen (Haken destroyPart in js/boss.js). Im Atemfenster zählt sie für den Würgegriff:
 * beide im Fenster gebrochen (zu zweit von verschiedenen Piloten) = er erstickt. Sonst alter Weg: Sind beide tot,
 * öffnet sich das Maul nur kurz und gedämpft.
 */
function leviPartDown(b, p, by) {
  if (p.k != 'gill') return;
  if (b.br == 'in') {
    p.cut = 1;
    p.by = by ? by.i : -1;
    sfx('sacHit');
    pfxNet('burst', p.x, p.y, 1, '#ffd0f0');
  }
  if (b.parts.some(g => g.alive)) return;
  const [a, c] = b.parts,
    pair = a.cut && c.cut && (!leviDuo() || (a.by >= 0 && c.by >= 0 && a.by != c.by));
  const bub = leviBubble();
  if (bub) bub.lev = undefined;
  b.br = '';
  if (pair) {
    // Würgegriff: Er erstickt, das Maul reißt weit auf
    b.open = LEVI.choke;
    b.dmgK = 1;
    b.choke = 1;
    addShake(5);
    sfx('sacFull');
    sfx('open');
    pfxNet('burst', b.x, b.y + BOSS_CFG.levi.mouthDy, 2, '#ffe14a');
  } else {
    // Alter Weg: Er japst nur kurz
    b.open = LEVI.old.open * b.tw;
    b.dmgK = diffChip(leviDuo() ? LEVI.old.dmgDuo : LEVI.old.dmgK); // alter Weg × Stufe (js/diff.js)
    b.choke = 0;
    sfx('open');
    pfxNet('burst', b.x, b.y + BOSS_CFG.levi.mouthDy, 1, '#7ff0e0');
  }
  b.atk = Math.max(b.atk, 1);
}

/* ---------- Angriffe ---------- */

/** Wählt reihum den nächsten Angriff der Phase. Bei offenem Maul nur langsame Ringe aus dem Schlund. */
function leviAttack(b, dt) {
  b.atk -= dt;
  if (b.atk > 0) return;
  const C = BOSS_CFG.levi;
  if (b.open > 0) {
    b.atk = 1.9;
    ring(b.x, b.y + C.mouthDy, 8 + b.st * 2, 105 + lvStep() * 10, b.t);
    return;
  }
  b.atk = LEVI.cycle[b.st] / Math.min(1.6, G.D);
  const seqs = [
    null,
    ['bolt', 'spread', 'bloat', 'spread', 'bolt', 'spread'],
    ['curtain', 'spread', 'lash', 'bolt', 'curtain', 'lash', 'spread'],
    ['spiral', 'curtain', 'lash', 'spread', 'spiral', 'lash', 'bolt']
  ];
  let m = seqs[b.st][b.seq++ % seqs[b.st].length];
  // Im Atemfenster nichts, was die Piloten von den Kiemen wegtreibt (in Phase 3 bleibt es hart)
  if (b.br && b.st < 3 && (m == 'curtain' || m == 'lash')) m = 'spread';
  if ((m == 'curtain' && b.curt) || (m == 'lash' && b.lash)) m = 'spread';
  if (m == 'bolt') {
    // Blitz über dem markierten Piloten (wechselt jedes Mal), dazu einer irgendwo
    nextLock(b);
    const t = lockTarget(b);
    for (const x of [t.x, R(120, W - 120)]) b.bolts.push({ x: clamp(x, 40, W - 40), t: 0 });
    sfx('charge');
  }
  if (m == 'spread') {
    // Fächer aus dem Maul auf den nächsten Piloten
    const p = target(b.x, b.y),
      n = 3 + b.st * 2,
      y0 = b.y + C.mouthDy,
      a = Math.atan2(p.y - y0, p.x - b.x);
    for (let j = 0; j < n; j++) eShot(b.x, y0, a + (j - (n - 1) / 2) * 0.16, ebs() * 0.85);
  }
  if (m == 'bloat')
    // Zwei Gasblasen neben dem Kopf, die abtreiben
    for (const s of [-1, 1]) G.en.push(mkE('bloat', { x: b.x + s * 140, y: b.y + 60, t: R(0, 6) }));
  if (m == 'curtain') {
    // Lücke nicht zu weit vom gejagten Piloten, sonst wäre sie nicht erreichbar
    nextLock(b);
    const t = lockTarget(b),
      K = LEVI.curtain;
    b.curt = { gx: clamp(t.x + R(-K.reach, K.reach), K.gap + 30, W - K.gap - 30), t: 0 };
    sfx('charge');
  }
  if (m == 'lash') {
    // Schwanz fegt schräg durchs Feld, die Bahn geht durch den gejagten Piloten
    nextLock(b);
    const t = lockTarget(b),
      s = t.x < W / 2 ? 1 : -1, // von der Gegenseite her
      x0 = W / 2 + s * (W / 2 + 40),
      y0 = b.y + 40,
      dx = t.x - x0,
      dy = t.y - y0,
      k = (H + 60 - y0) / Math.max(1, dy);
    b.lash = { x0, y0, x1: x0 + dx * k, y1: H + 60, t: 0 };
    sfx('warn');
  }
  if (m == 'spiral') {
    b.spir = LEVI.mael.spirT;
    b.spirT = 0;
    sfx('vortex');
  }
}

/** Blitzvorhang: flackert warn s, schlägt dann über die ganze Breite unter dem Boss ein, nur die Lücke bleibt frei. */
function leviCurtainUpd(b, dt) {
  const c = b.curt,
    K = LEVI.curtain;
  if (!c) return;
  const before = c.t;
  c.t += dt;
  if (before < K.warn && c.t >= K.warn) {
    sfx('thunder');
    addShake(3);
    pfxNet('burst', c.gx, H - 40, 0.8, '#bfefff');
  }
  if (c.t >= K.warn && c.t < K.warn + K.hit)
    for (const p of G.players) if (alive(p) && p.y > b.y + K.top && Math.abs(p.x - c.gx) > K.gap) hurt(p, K.dmg);
  if (c.t > K.warn + K.hit + 0.2) b.curt = null;
}

/** Abstand eines Punkts zur Bahn der Schwanzpeitsche (Logikpixel). */
function leviLashDist(L, x, y) {
  const dx = L.x1 - L.x0,
    dy = L.y1 - L.y0,
    s = clamp(((x - L.x0) * dx + (y - L.y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - L.x0 - dx * s, y - L.y0 - dy * s);
}

/** Schwanzpeitsche: Warnspur warn s, dann ein Hieb entlang der Bahn. */
function leviLashUpd(b, dt) {
  const L = b.lash,
    K = LEVI.lash;
  if (!L) return;
  const before = L.t;
  L.t += dt;
  if (before < K.warn && L.t >= K.warn) {
    sfx('gust');
    addShake(4);
  }
  if (L.t >= K.warn && L.t < K.warn + K.hit)
    for (const p of G.players) if (alive(p) && leviLashDist(L, p.x, p.y) < K.w + 8) hurt(p, K.dmg);
  if (L.t > K.warn + K.hit + 0.25) b.lash = null;
}

/** Mahlstrom (Phase 3): Sog zum Maul, alle Kugeln biegen in eine Spirale, Spiralsalven aus dem Schlund. */
function leviMaelstrom(b, dt) {
  const M = LEVI.mael,
    [mx, my] = leviMouth(b);
  if (b.surge > 0) return;
  const pull = b.open > 0 ? M.pullOpen : M.pull;
  for (const p of G.players) {
    if (!alive(p)) continue;
    const a = Math.atan2(my - p.y, mx - p.x);
    p.x += Math.cos(a) * pull * dt;
    p.y += Math.sin(a) * pull * dt;
  }
  // Kugeln im Strudel drehen ihre Flugrichtung (Drehung um turn rad/s, nach außen schwächer)
  for (const s of G.eb) {
    const d = Math.hypot(s.x - mx, s.y - my);
    if (d > M.R) continue;
    const w = M.turn * dt * (1 - d / M.R),
      c = Math.cos(w),
      sn = Math.sin(w),
      vx = s.vx;
    s.vx = vx * c - s.vy * sn;
    s.vy = vx * sn + s.vy * c;
  }
  if (b.spir > 0) {
    b.spir -= dt;
    b.spirA += M.spirW * dt;
    if ((b.spirT -= dt) <= 0) {
      b.spirT = M.spirDt;
      eShot(mx, my, b.spirA, M.spirV);
      eShot(mx, my, b.spirA + Math.PI, M.spirV);
    }
  }
}

/* ---------- Treffer ---------- */

/** Treffer auf den Leviathan: offenes Maul nimmt Schaden (dmgK), sonst prallt der Schuss am Kopf ab. */
function leviHit(b, bl) {
  const C = BOSS_CFG.levi,
    my = b.y + C.mouthDy,
    d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
  if (b.open > 0 && b.surge <= 0) {
    if (d2(b.x, my) < C.mouthR ** 2) {
      leviDamage(b, bl.d * b.dmgK, bl.o);
      b.flash = 0.05;
      sfx('hit', 0, 0, bl.x);
      pfxNet('bhit', bl.x, bl.y);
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

/** Schaden mit Phasenschwelle: Die Energie bleibt an der Schwelle stehen, er bäumt sich auf und wechselt die Phase. */
function leviDamage(b, d, by) {
  const gate = leviGate(b);
  b.hp -= d;
  if (gate && b.hp <= gate) {
    b.hp = gate;
    b.st++;
    bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
    b.surge = LEVI.surge;
    b.open = 0;
    b.choke = 0;
    b.dmgK = 1;
    b.br = '';
    b.brNext = LEVI.breath.first;
    b.seq = 0;
    leviRegrow(b);
    addShake(6);
    sfx('bossRage');
    pfxNet('burst', b.x, b.y, 2, b.st == 3 ? '#ff5a6a' : '#bfefff');
    return;
  }
  if (b.hp <= 0) bossDie(b, by);
}

/* ---------- Zeichnen (ändert keinen Zustand) ---------- */

/** Körper (drawLevi, js/render.js), danach Atemzug, Würgen, Vorhang, Peitsche und Strudel. */
function leviDraw(b) {
  drawLevi(b);
  if (BSHOW.pass || b.dying) return; // Schatten und Leuchtüberzug zeichnen nur den Körper
  const [mx, my] = leviMouth(b);
  // Ansaugen: Ringe ziehen sich in beide Kiemen, Fäden laufen hinein
  if (b.br == 'warn')
    for (const g of b.parts)
      for (let j = 0; j < 3; j++) {
        const r = 6 + ((1 - ((tt * 1.6 + j / 3) % 1)) * 26),
          X = lx(g.x),
          Y = lx(g.y);
        gxRing(X, Y, r, r, '#ffd0f0', 0.75);
        gxGlow(X, Y, 14, '#ff6ad5', 0.3);
      }
  // Atemfenster: weiße Doppelringe um die offenen Kiemen, gebrochene Kieme mit Kreuz
  if (b.br == 'in')
    for (const g of b.parts) {
      const X = lx(g.x),
        Y = lx(g.y),
        p = 1 + 0.15 * Math.sin(tt * 14);
      if (g.alive) {
        gxRing(X, Y, 14 * p, 14 * p, '#ffffff', 0.95);
        gxRing(X, Y, 18 * p, 18 * p, '#ffd0f0', 0.7);
        gxGlow(X, Y, 22, '#ffffff', 0.5);
      } else {
        gxLine(X - 6, Y - 6, X + 6, Y + 6, 2, '#ffe14a');
        gxLine(X - 6, Y + 6, X + 6, Y - 6, 2, '#ffe14a');
      }
    }
  // Gasblase des Solo-Ersatzes: pulsierender Ring und Faden hoch zur Kieme
  const bub = leviBubble();
  if (bub && b.br) {
    const X = lx(bub.x),
      Y = lx(bub.y),
      r = 11 + 2 * Math.sin(tt * 10);
    gxRing(X, Y, r, r, '#ffb46a', 0.9);
    const g = b.parts[bub.lev],
      gx = lx(g.x),
      gy = lx(g.y) + 8;
    for (let f = 0.15; f < 0.85; f += 0.1) gxRect(X + (gx - X) * f, Y + (gy - Y) * f, 1, 1, '#ffb46a', 0.7);
  }
  // Erstickt: Maul glüht golden, Ringe pulsen aus dem Schlund (beim alten Weg nur matt)
  if (b.open > 0) {
    const X = lx(mx),
      Y = lx(my);
    if (b.choke) {
      const r = 14 + ((tt * 30) % 14);
      gxRing(X, Y, r, r * 0.7, '#ffe14a', 0.8);
      gxGlow(X, Y, 30, '#ffe14a', 0.5);
    } else gxRing(X, Y, 12, 8, '#7ff0e0', 0.45);
  }
  // Aufbäumen an der Schwelle: Schockringe um den Kopf
  if (b.surge > 0) {
    const r = 40 + (1 - b.surge / LEVI.surge) * 50;
    gxRing(lx(b.x), lx(b.y), r, r * 0.8, b.st == 3 ? '#ff5a6a' : '#bfefff', b.surge / LEVI.surge);
  }
  if (b.st == 3) leviDrawMaelstrom(b, mx, my);
  if (b.curt) leviDrawCurtain(b, b.curt);
  if (b.lash) leviDrawLash(b.lash);
}

/** Blitzvorhang: flackernde Fäden über die ganze Breite, die Lücke zwischen zwei hellen Pfosten; dann der Einschlag. */
function leviDrawCurtain(b, c) {
  const K = LEVI.curtain,
    top = lx(b.y + K.top),
    gl = lx(c.gx - K.gap),
    gr = lx(c.gx + K.gap);
  if (c.t < K.warn) {
    const on = ((tt * 14) | 0) % 2,
      a = 0.25 + (c.t / K.warn) * 0.5;
    for (let x = 4; x < LW; x += 10) {
      if (x > gl && x < gr) continue;
      if ((x / 10 + on) % 2 < 1) for (let y = top; y < LH; y += 7) gxRect(x, y, 0.5, 3, '#bfefff', a);
    }
    // Pfosten an den Rändern der Lücke: hell und durchgehend, auch bei Grafik "Klassisch" gut sichtbar
    for (const x of [gl, gr]) {
      gxRect(x - 1, top, 2, LH - top, '#ffffff', 0.8);
      gxGlow(x, LH - 30, 14, '#bfefff', 0.4);
    }
    return;
  }
  if (c.t > K.warn + K.hit) return;
  for (let x = 6; x < LW; x += 18) {
    if (x > gl - 4 && x < gr + 4) continue;
    drawZigzag(x, top, x, LH, 6, '#bfefff');
  }
  gxRect(0, top, gl, LH - top, '#cfe8ff', 0.12);
  gxRect(gr, top, LW - gr, LH - top, '#cfe8ff', 0.12);
}

/** Schwanzpeitsche: rote Warnspur aus Punkten, die dichter wird; dann ein heller Hieb entlang der Bahn. */
function leviDrawLash(L) {
  const K = LEVI.lash,
    x0 = lx(L.x0),
    y0 = lx(L.y0),
    x1 = lx(L.x1),
    y1 = lx(L.y1),
    len = Math.hypot(x1 - x0, y1 - y0);
  if (L.t < K.warn) {
    const k = L.t / K.warn;
    for (let s = 0; s < len; s += 9) {
      const f = s / len;
      if ((s / 9 + ((tt * 10) | 0)) % 2 < 1) continue;
      gxRect(x0 + (x1 - x0) * f - 1.5, y0 + (y1 - y0) * f - 1.5, 3, 3, '#ff5a6a', 0.6 + k * 0.4);
    }
    // Dünne Bahnlinie, die gegen Ende kräftiger wird (auch bei Grafik "Klassisch" gut zu sehen)
    gxLine(x0, y0, x1, y1, 1, '#ff5a6a', 0.25 + k * 0.45);
    gxGlowLine(x0, y0, x1, y1, 6, '#ff5a6a', 0.2 + k * 0.3);
    return;
  }
  if (L.t > K.warn + K.hit) return;
  const w = lx(K.w) * 2;
  gxLine(x0, y0, x1, y1, w, '#0b3a40', 0.9);
  gxLine(x0, y0, x1, y1, w * 0.4, '#bfefff', 0.95);
  gxGlowLine(x0, y0, x1, y1, w, '#7ff0e0', 0.6);
}

/** Mahlstrom: Punktspirale aus zwei Armen, die sich ins Maul dreht (Klassisch ohne Licht gut sichtbar). */
function leviDrawMaelstrom(b, mx, my) {
  const X = lx(mx),
    Y = lx(my);
  for (let arm = 0; arm < 2; arm++)
    for (let i = 0; i < 28; i++) {
      const r = 10 + i * 6,
        a = -tt * 1.4 + i * 0.32 + arm * Math.PI;
      gxRect(X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.75, 1, 1, '#9cf0ff', 0.55 - i * 0.015);
    }
}

/* ---------- Anbindung ---------- */

BOSS_EXT.levi = {
  mk: leviMk,
  upd: leviUpd,
  hit: leviHit,
  draw: leviDraw,
  partDown: leviPartDown,
  /** Verwundbare Stellen für Suchsporen und Bot: offene Kiemen kommen aus parts, dazu das offene Maul. */
  targets(b, t) {
    if (b.open > 0 && b.surge <= 0) t.push({ x: b.x, y: b.y + BOSS_CFG.levi.mouthDy });
  }
};

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Ziel des Bots im Leviathan-Kampf, oder null. Vorhang: in die Lücke. Atemzug: zu zweit je eine Kieme, allein
 * erst die nahe Kieme, dann unter die Blase. Maul offen: darunter. Sonst unter die offene Kieme.
 * BAL_NOCOOP=1 (window.LEVI_BOT_OLD) lässt den Bot den Atemzug übergehen und nur den alten Weg spielen.
 */
function leviBotGoal(p) {
  const b = G.boss;
  if (!b || b.k != 'levi' || b.dying || b.intro > 0) return null;
  const low = H - 90,
    duo = leviDuo(),
    off = duo ? (p.i ? 26 : -26) : 0;
  if (b.curt && b.curt.t < LEVI.curtain.warn + LEVI.curtain.hit) return [b.curt.gx + off, p.y];
  if (b.surge > 0) return [b.x + (p.i ? 160 : -160), low];
  if (b.open > 0) return [b.x + off, low];
  // Nur alter Weg (BAL_NOCOOP): den Atemzug aussitzen, sonst bräche der Bot dabei zufällig beide Kiemen
  if (b.br && window.LEVI_BOT_OLD) return [clamp(b.x + (p.i ? 270 : -270), 40, W - 40), low];
  if (b.br) {
    if (duo) {
      const g = b.parts[p.i];
      return [g.alive ? g.x : b.parts[1 - p.i].x, low];
    }
    const bub = leviBubble(),
      near = b.parts[bub ? 1 - bub.lev : 0];
    if (near.alive || !bub) return [near.alive ? near.x : b.parts[1 - near.i].x, low];
    return b.br == 'in' ? [bub.x, low] : [near.x, low];
  }
  const open = b.parts.filter(g => g.alive && !g.shut);
  if (open.length) {
    const g = duo && open.length == 2 ? open[p.i] : open.sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))[0];
    return [g.x, low];
  }
  return [b.x + (p.i ? 120 : -120), low];
}

/** Gefahren für den Bot: Blitze, Bahn der Schwanzpeitsche und der Blitzvorhang außerhalb der Lücke. */
function leviBotDanger(x, y) {
  const b = G.boss;
  if (!b || b.k != 'levi' || b.dying) return 0;
  let d = 0;
  // Blitze über dem Piloten (updBolts, js/sector.js)
  for (const bo of b.bolts) if (bo.t < BOLT_WARN + BOLT_HIT && Math.abs(x - bo.x) < BOLT_W + 22 && y > b.y + 60) d += 3e5;
  if (b.lash && b.lash.t < LEVI.lash.warn + LEVI.lash.hit && leviLashDist(b.lash, x, y) < LEVI.lash.w + 30) d += 4e5;
  const c = b.curt;
  if (c && c.t > LEVI.curtain.warn * 0.4 && c.t < LEVI.curtain.warn + LEVI.curtain.hit && y > b.y + LEVI.curtain.top)
    if (Math.abs(x - c.gx) > LEVI.curtain.gap - 20) d += 4e5;
  return d;
}

SEC_EXT.push({ botGoal: leviBotGoal, botDanger: leviBotDanger });
