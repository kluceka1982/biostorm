/* Biostorm · Säurespeier (Mini-Boss des Befallenen Kerns, LV 3), ab v0.6.4
   Vorher kannte er nur ein Muster (schwingen, einatmen, Fächer speien). Jetzt kämpft er in drei Stadien:
   1. Hunger (über ACID.st2 der Energie): schwingt oben hin und her, atmet ein (Sog), speit Fächer und Säurebatzen.
   2. Häutung (bis ACID.st3): wirft die Haut ab, krabbelt an eine Seitenwand und zieht von dort einen Säurestrahl
      quer übers Feld. Durch den Strahl führt eine Lücke in festem Abstand (zuvor als Bogen angezeigt). Danach kehrt
      er nach oben zurück, atmet ein und speit, dann geht es an die andere Wand.
   3. Raserei: oben, schneller, schwacher Dauersog, Säureregen im Bogen (Schattenmarken zeigen den Einschlag,
      Pfützen ätzen kurz) und Larven.
   Verwundbar ist er nur mit aufgebrochenem Maul. Dafür müssen beim Einatmen beide Kieferzangen geknackt werden:
   Jede Zange leuchtet und braucht etwas Schaden, geknackt bleibt sie kurz offen (weiß). Sind beide gleichzeitig
   geknackt, reißt das Maul auf (Phase 'gape') und er nimmt Schaden. Zu zweit müssen die Zangen von verschiedenen
   Piloten geknackt werden und das Fenster ist kürzer (Koop-Zug "Kiefersperre", Werte in COOP_MINI.maw, js/coop.js),
   allein muss man schnell von einer Zange zur anderen wechseln. Stadienwechsel unterbrechen das offene Maul:
   Die Energie fällt nie in einem Zug durch zwei Stadien.
   Alles liegt im Gegner-Datensatz e (läuft so über G.en auch beim Gast): st Stadium, ph Phase, pt Phasenzeit,
   jd/jc/jo Schaden, Knack-Zeit und Knacker je Zange, rot Drehung (an der Wand), Strahl bA/bA0/bA1/bG/bX/bY.
   Die Säurebatzen und Pfützen nutzen die Listen G.gl/G.pd des Sektors (mit Kennung a = Säure).
   Globale Namen mit acid/ACID_ (maw* gehört anderen Dateien). Haken: sector.js (Bewegung, Sog, Zeichnen,
   Batzen-Landung), coop.js (Treffer), tools/balance.mjs (Ziel und Gefahren des Bots). */

/* ---------- Werte ---------- */

/**
 * Stadien und Angriffe. Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640).
 * st2/st3: Anteil der Energie, ab dem Stadium 2 bzw. 3 beginnt. pull: Sog beim Einatmen je Stadium, pull3: Dauersog
 * in Stadium 3. move/suck/spit: Phasenlängen je Stadium (Index = Stadium). fan: Schüsse im Fächer je Stadium.
 * jawX/jawY/jawR: Lage und Trefferradius der Kieferzangen (relativ zur Mitte, ohne Drehung).
 */
const ACID = {
  st2: 0.6,
  st3: 0.25,
  pull: [0, 70, 85, 95],
  pull3: 30,
  move: [0, 2.6, 0, 1.8],
  suck: [0, 2.4, 2.6, 2.2],
  spit: 0.8,
  fan: [0, 5, 7, 5],
  jawX: 28,
  jawY: 38,
  jawR: 16,
  molt: 1.4, // Häutung/Raserei: Zucken, unverwundbar
  crawl: 1.3, // Weg zur Wand und zurück
  wallY: 250, // Höhe an der Wand
  wallIn: 70, // Abstand von der Wand
  beam: { warn: 1, sweep: 2.4, len: 1100, gap: 90, gapMin: 170, gapMax: 470, w: 10, a0: -0.55, a1: 1.3, dmg: 30 },
  rain: { every: 3.2, n: 4, T: 1.3, r: 34, dmg: 20 },
  pool: { r: 34, dps: 22 }, // Säurepfütze: Schaden je Sekunde, solange man darin steht
  globs: 2, // Säurebatzen beim Speien in Stadium 1
  larvaEvery: 6
};

/* ---------- Kleine Helfer ---------- */

/** Werte des Koop-Zugs je nach Besetzung: zu zweit strenger, allein großzügiger. */
function acidJawCfg() {
  const C = COOP_MINI.maw,
    duo = coopDuo();
  return { need: duo ? C.need : C.needSolo, crack: duo ? C.crack : C.crackSolo, gape: duo ? C.gape : C.gapeSolo };
}

/** Richtung, in die das Maul zeigt (Einheitsvektor), und die Querrichtung, aus der Drehung e.rot. */
function acidAxes(e) {
  const r = e.rot || 0;
  return { mx: -Math.sin(r), my: Math.cos(r), qx: Math.cos(r), qy: Math.sin(r) };
}

/** Lage der Kieferzange s (0 = links, 1 = rechts) in Logikpixeln. */
function acidJaw(e, s) {
  const A = acidAxes(e),
    side = s ? 1 : -1;
  return { x: e.x + A.qx * side * ACID.jawX + A.mx * ACID.jawY, y: e.y + A.qy * side * ACID.jawX + A.my * ACID.jawY };
}

/** Leuchten die Zangen gerade (nur beim Einatmen, aufrecht)? */
const acidJawsLit = e => e.ph == 'suck' && Math.abs(e.rot || 0) < 0.05;

/** Energie-Schwelle (absolut) des nächsten Stadiums, oder 0 im letzten. */
function acidGate(e) {
  if (e.st == 1) return e.max * ACID.st2;
  if (e.st == 2) return e.max * ACID.st3;
  return 0;
}

/** Neue Phase setzen. */
function acidPhase(e, ph) {
  e.ph = ph;
  e.pt = 0;
}

/** Fächer aus n Säureschüssen auf den nächsten Piloten (feuert auch aus der Nähe, anders als waveAim). */
function acidFan(e, n, spread) {
  const A = acidAxes(e),
    ox = e.x + A.mx * 20,
    oy = e.y + A.my * 20,
    p = target(ox, oy);
  if (!p) return;
  const a = Math.atan2(p.y - oy, p.x - ox);
  for (let j = 0; j < n; j++) eShot(ox, oy, a + (j - (n - 1) / 2) * spread, ebs());
}

/** Wirft einen Säurebatzen im Bogen nach (tx, ty); landet nach T s als ätzende Pfütze. */
function acidLob(e, tx, ty, T) {
  G.gl.push({ x0: e.x, y0: e.y + 16, tx: clamp(tx, 60, W - 60), ty: clamp(ty, 120, H - 30), t: 0, T, a: 1 });
}

/** Säureregen: je ein Batzen auf jeden Piloten (mit etwas Vorhalt), der Rest verstreut im unteren Feld. */
function acidRain(e) {
  const R0 = ACID.rain;
  let k = 0;
  for (const p of G.players)
    if (alive(p)) {
      acidLob(e, p.x + (p.x - p.ox) * 20 + R(-20, 20), p.y + R(-20, 20), R0.T + k * 0.15);
      k++;
    }
  for (; k < R0.n; k++) acidLob(e, R(90, W - 90), R(H * 0.45, H - 50), R0.T + k * 0.15);
  sfx('split');
}

/* ---------- Bewegung (aus updSectorEnemy, js/sector.js) ---------- */

/** Ein Bild des Säurespeiers. Gibt immer true zurück (Bewegung ist erledigt). */
function acidUpd(e, dt) {
  if (!e.st) Object.assign(e, { st: 1, rot: 0, jd: [0, 0], jc: [0, 0], jo: [-1, -1], side: Math.random() < 0.5 ? -1 : 1 });
  e.t += dt;
  e.pt += dt;
  for (let s = 0; s < 2; s++) e.jc[s] = Math.max(0, e.jc[s] - dt);
  e.dmgK = 1;

  // Stadium vorbei? Energie auf der Schwelle festhalten, offenes Maul schließen, häuten bzw. rasen
  const gate = acidGate(e);
  if (gate && e.hp <= gate && e.ph != 'molt') {
    e.hp = gate;
    acidPhase(e, 'molt');
    e.jd = [0, 0];
    e.jc = [0, 0];
    sfx(e.st == 1 ? 'bossRage' : 'bossRoar');
    pfxNet('burst', e.x, e.y, 1.4, e.st == 1 ? '#c07a9a' : '#9cff6a');
    addShake(4);
  }

  const st = e.st,
    jaws = acidJawCfg();
  switch (e.ph) {
    case 'move':
      // Oben hin und her schwingen; in der Raserei schneller und weiter
      e.y += (140 - e.y) * Math.min(1, dt * 2);
      e.x += (W / 2 + Math.sin(e.t * (st == 3 ? 0.95 : 0.6)) * (st == 3 ? 240 : 220) - e.x) * Math.min(1, dt * 3);
      if (st == 3) acidRage(e, dt);
      if (e.pt > ACID.move[st]) (acidPhase(e, 'suck'), sfx('wake'));
      break;
    case 'suck':
      // Einatmen: Sog (in sectorPost), Kieferzangen leuchten und lassen sich knacken (acidHit)
      if (st == 3) acidRage(e, dt);
      if (e.pt > ACID.suck[st]) {
        acidPhase(e, 'spit');
        e.jd = [0, 0];
        acidFan(e, ACID.fan[st], st == 2 ? 0.16 : 0.2);
        if (st == 1) for (let j = 0; j < ACID.globs; j++) acidLob(e, target(e.x, e.y).x + R(-90, 90), target(e.x, e.y).y + R(-50, 50), 1.1);
      }
      break;
    case 'gape':
      // Maul aufgebrochen: würgt, kein Sog, kein Feuer; Schaden zählt voll
      e.x += Math.sin(e.t * 40) * 0.6;
      if (e.pt > jaws.gape) {
        acidPhase(e, 'spit');
        acidFan(e, ACID.fan[st] + 2, 0.18); // wütender Fächer, sobald er sich wieder fängt
      }
      break;
    case 'spit':
      if (e.pt > ACID.spit) acidPhase(e, st == 2 ? 'crawl' : 'move');
      break;
    case 'molt':
      // Zucken, unverwundbar; danach nächstes Stadium
      e.x += Math.sin(e.t * 50) * 1.2;
      if (e.pt > ACID.molt) {
        e.st = Math.min(3, st + 1);
        acidPhase(e, e.st == 2 ? 'crawl' : 'home');
      }
      break;
    case 'crawl': {
      // Auf den Spinnenbeinen an die Seitenwand, Maul zur Feldmitte gedreht
      e.side = -(e.side || 1);
      e.ph = 'crawl2';
      break;
    }
    case 'crawl2': {
      const wx = e.side < 0 ? wallL(ACID.wallY) + ACID.wallIn : W - wallR(ACID.wallY) - ACID.wallIn,
        k = Math.min(1, dt * 3.2);
      e.x += (wx - e.x) * k;
      e.y += (ACID.wallY - e.y) * k;
      e.rot += ((e.side < 0 ? -Math.PI / 2 : Math.PI / 2) - e.rot) * k;
      if (e.pt > ACID.crawl) {
        acidPhase(e, 'warn');
        const B = ACID.beam;
        e.bG = R(B.gapMin, B.gapMax);
        sfx('warn');
      }
      break;
    }
    case 'warn':
      // Warnung: dünne Linie am Startwinkel und der Bogen der Lücke
      acidBeamPose(e, 0);
      if (e.pt > ACID.beam.warn) (acidPhase(e, 'beam'), sfx('laser'));
      break;
    case 'beam': {
      const k = e.pt / ACID.beam.sweep;
      acidBeamPose(e, k);
      acidBeamHurt(e);
      if (k >= 1) {
        e.bA = null;
        acidPhase(e, 'home');
      }
      break;
    }
    case 'home': {
      // Zurück nach oben in die Mitte, aufrecht
      const k = Math.min(1, dt * 3.2);
      e.x += (W / 2 - e.x) * k;
      e.y += (140 - e.y) * k;
      e.rot += (0 - e.rot) * k;
      if (e.pt > ACID.crawl) {
        e.rot = 0;
        if (e.st == 2) (acidPhase(e, 'suck'), sfx('wake'));
        else acidPhase(e, 'move');
      }
      break;
    }
  }
  return true;
}

/** Raserei (Stadium 3): Säureregen und Larven im eigenen Takt. */
function acidRage(e, dt) {
  e.rainT = (e.rainT || 0) + dt;
  if (e.rainT >= ACID.rain.every) {
    e.rainT = 0;
    acidRain(e);
  }
  e.larvaT = (e.larvaT || 0) + dt;
  if (e.larvaT >= ACID.larvaEvery) {
    e.larvaT = 0;
    sfx('split');
    for (let j = 0; j < 3; j++) G.en.push(mkE('larva', { x: e.x, y: e.y + 20, vx: R(-80, 80), vy: R(40, 90), t: 0 }));
  }
}

/* ---------- Säurestrahl (Stadium 2) ---------- */

/**
 * Lage des Strahls bei Fortschritt k (0–1): Drehpunkt am Maul (bX, bY), Winkel bA. Er schwenkt von schräg oben
 * (a0) nach fast senkrecht unten (a1), von der linken Wand aus nach rechts, von der rechten gespiegelt.
 */
function acidBeamPose(e, k) {
  const B = ACID.beam,
    A = acidAxes(e),
    ease = k * k * (3 - 2 * k),
    a = B.a0 + (B.a1 - B.a0) * ease;
  e.bX = e.x + A.mx * 22;
  e.bY = e.y + A.my * 22;
  e.bA = e.side < 0 ? a : Math.PI - a;
}

/** Liegt Punkt (x, y) im Strahl (außerhalb der Lücke)? r = zusätzlicher Spielraum. */
function acidInBeam(e, x, y, r) {
  if (e.bA == null) return false;
  const B = ACID.beam,
    dx = Math.cos(e.bA),
    dy = Math.sin(e.bA),
    s = (x - e.bX) * dx + (y - e.bY) * dy, // Abstand entlang des Strahls
    q = Math.abs((x - e.bX) * dy - (y - e.bY) * dx); // Abstand quer zum Strahl
  if (s < 10 || s > B.len || q > B.w + r) return false;
  return !(s > e.bG && s < e.bG + B.gap);
}

/** Strahl trifft Piloten außerhalb der Lücke. */
function acidBeamHurt(e) {
  for (const p of G.players) if (alive(p) && acidInBeam(e, p.x, p.y, HIT_CORE)) hurt(p, ACID.beam.dmg);
}

/* ---------- Treffer (aus coopHit, js/coop.js) ---------- */

/**
 * Schuss bl trifft den Säurespeier. Rückgabe wie coopHit: false = Schaden zählt (nur mit aufgebrochenem Maul),
 * true = Schuss verbraucht (Panzer oder Kieferzange, die den Schaden selbst verrechnet).
 */
function acidHit(e, bl) {
  if (e.ph == 'gape') return false;
  if (acidJawsLit(e)) {
    for (let s = 0; s < 2; s++) {
      const J = acidJaw(e, s);
      if (Math.hypot(bl.x - J.x, bl.y - J.y) > ACID.jawR + (bl.r || 4)) continue;
      acidJawHit(e, s, bl);
      return true;
    }
  }
  clink(bl);
  return true;
}

/** Treffer auf Kieferzange s: Schaden sammeln, bei genug knacken; beide geknackt = Maul bricht auf. */
function acidJawHit(e, s, bl) {
  const C = acidJawCfg(),
    by = coopShooter(bl);
  e.flash = 0.04;
  if (e.jc[s] > 0) {
    // Schon geknackt: hält sie offen, solange derselbe Pilot nachlegt (allein hilft das nicht beim Wechsel)
    return;
  }
  e.jd[s] += bl.d;
  sfx('sacHit');
  if (e.jd[s] < C.need) return;
  // Zange geknackt: bleibt C.crack s offen
  e.jd[s] = 0;
  e.jc[s] = C.crack;
  e.jo[s] = by;
  sfx('sacFull');
  const J = acidJaw(e, s);
  pfxNet('burst', J.x, J.y, 0.6, '#e8ffb0');
  const o = 1 - s;
  // Zu zweit muss die andere Zange ein anderer Pilot geknackt haben
  if (e.jc[o] > 0 && !(coopDuo() && e.jo[o] == by)) acidGape(e);
}

/** Beide Zangen geknackt: Das Maul reißt auf, der Säurespeier würgt und nimmt Schaden. */
function acidGape(e) {
  acidPhase(e, 'gape');
  e.jc = [0, 0];
  e.jd = [0, 0];
  coopMark(e); // Abzeichen "Doppelschlag" / "Eingeschworen" (js/coop.js)
  sfx('crack');
  pfxNet('burst', e.x, e.y + 16, 1, '#9cff6a');
}

/* ---------- Sog, Säure am Boden (aus sectorPost, js/sector.js) ---------- */

/** Stärke des Sogs (Logikpixel je Sekunde) am Säurespeier e. */
function acidPull(e) {
  if (e.ph == 'suck') return ACID.pull[e.st || 1];
  if (e.st == 3 && e.ph == 'move') return ACID.pull3;
  return 0;
}

/** Sog auf Pilot p und Schaden in Säurepfützen. */
function acidPost(p, dt) {
  for (const m of G.en) {
    if (m.k != 'maw' || m.dead) continue;
    const s = acidPull(m);
    if (!s) continue;
    const a = Math.atan2(m.y - p.y, m.x - p.x);
    p.x += Math.cos(a) * s * dt;
    p.y += Math.sin(a) * s * dt;
  }
  for (const d of G.pd) if (d.a && Math.hypot(d.x - p.x, d.y - p.y) < ACID.pool.r) hurt(p, ACID.pool.dps * dt, 1);
}

/** Ein Säurebatzen ist gelandet (aus sectorUpdate): Einschlag trifft, wer darunter steht. */
function acidSplash(g) {
  for (const p of G.players) if (alive(p) && Math.hypot(g.tx - p.x, g.ty - p.y) < ACID.rain.r) hurt(p, ACID.rain.dmg);
  pfxNet('burst', g.tx, g.ty, 0.5, '#9cff6a');
}

/* ---------- Zeichnen (aus drawSectorEnemy, js/sector.js) ---------- */

/** Säurespeier mit Sog, Kieferzangen, Strahl und Stadien-Optik. x, y = Mitte in Spielpixeln, fl = Treffer-Blitz. */
function acidDraw(e, x, y, fl) {
  const st = e.st || 1,
    open = e.ph == 'suck' || e.ph == 'gape',
    S = open ? SP.en_mawOpen : SP.en_maw,
    rot = e.rot || 0,
    A = acidAxes(e);
  // Strahl und Warnung liegen unter dem Leib
  acidDrawBeam(e);
  if (acidPull(e)) {
    // Sog sichtbar machen: Ringe ziehen sich zum Maul zusammen (Dauersog der Raserei schwächer)
    const k = e.ph == 'suck' ? 1 : 0.4;
    for (let j = 0; j < 3; j++) {
      const r = 60 - ((tt * 50 + j * 20) % 60);
      gxRing(x, y + 6, r, r * 0.6, '#9cff6a', 0.4 * k);
    }
    gxGlow(x, y + 6, 18, '#9cff6a', 0.6 * k);
  }
  // Ab der Häutung: rohes Fleisch glüht durch (pulsierender Schein unter dem Leib)
  if (st >= 2) gxGlow(x, y, 30 + Math.sin(tt * 7) * 4, st == 3 ? '#ff3b6b' : '#c07a9a', 0.45);
  if (Math.abs(rot) > 0.02) {
    // An der Wand: gedrehtes Sprite (ohne Fx, deren Lichter sich nicht mitdrehen)
    gxGroup({ x, y, rot });
    spr(S, 0, 0, { fl });
    gxEndGroup();
  } else {
    spr(S, e.x, e.y, { sh: 8, fl });
    nestMawFx(e, x, y); // pochende Pusteln, blinzelnde Augen, Säurefäden (js/nestart.js)
  }
  if (e.ph == 'molt') {
    // Häutung: Hautfetzen und Risse, Leib zuckt
    for (let j = 0; j < 6; j++) {
      const a = j * 1.05 + tt * 3;
      gxLine(x + Math.cos(a) * 10, y + Math.sin(a) * 9, x + Math.cos(a) * 20, y + Math.sin(a) * 17, 1, '#e8c0d0', 0.7);
    }
  }
  if (st == 3) {
    // Raserei: Augen glühen rot nach
    gxGlow(x, y - 12, 10, '#ff3b6b', 0.5 + Math.sin(tt * 12) * 0.2);
  }
  acidDrawJaws(e, x, y, A);
}

/** Kieferzangen: dunkel (zu), leuchtend grün beim Einatmen (füllt sich mit Treffern), weiß geknackt, weit offen beim Würgen. */
function acidDrawJaws(e, x, y, A) {
  const lit = acidJawsLit(e),
    C = acidJawCfg(),
    gape = e.ph == 'gape';
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1,
      // Punkt (u quer, v Richtung Maul) in Spielpixeln um die Mitte, gedreht
      P = (u, v) => [x + A.qx * u + A.mx * v, y + A.qy * u + A.my * v],
      spread = gape ? 5 + Math.sin(tt * 30) : 0,
      root = P(side * 9, 6),
      knee = P(side * (20 + spread), 12),
      tip = P(side * (14 + spread * 1.4), 20 + spread * 0.4),
      hook = P(side * (10 + spread), 21);
    // Knochenzange mit dunkler Kante: vom Mundwinkel nach außen, Spitze krümmt sich nach innen
    gxLine(root[0], root[1], knee[0], knee[1], 4, '#2a1018');
    gxLine(knee[0], knee[1], tip[0], tip[1], 3.5, '#2a1018');
    gxLine(tip[0], tip[1], hook[0], hook[1], 2.5, '#2a1018');
    gxLine(root[0], root[1], knee[0], knee[1], 2.5, '#bfae8a');
    gxLine(knee[0], knee[1], tip[0], tip[1], 2, '#d8c8a2');
    gxLine(tip[0], tip[1], hook[0], hook[1], 1, '#f4ecd8');
    const J = acidJaw(e, s),
      jx = lx(J.x),
      jy = lx(J.y);
    if (e.jc && e.jc[s] > 0) {
      // Geknackt: weiß, ein Ring schrumpft mit der verbleibenden Zeit
      const k = e.jc[s] / C.crack;
      coopSpot(jx, jy, 4, '#ffffff', 0.95);
      gxRing(jx, jy, 5 + k * 7, 5 + k * 7, '#ffffff', 0.85);
    } else if (lit) {
      // Leuchtet: je mehr Schaden gesammelt, desto größer und heller
      const k = clamp((e.jd ? e.jd[s] : 0) / C.need, 0, 1);
      coopSpot(jx, jy, 3 + k * 2.5, k > 0.5 ? '#e8ffb0' : '#9cff6a', 0.6 + 0.3 * Math.sin(tt * 14) + k * 0.3);
      gxRing(jx, jy, 7, 7, '#9cff6a', 0.35 + 0.25 * Math.sin(tt * 14));
    } else gxCircle(jx, jy, 2, '#5a4a3a');
  }
  if (gape) coopSpot(x + Math.sin(tt * 40) * 1.5, y + 6, 7, '#e8ff6a', 0.8); // aufgerissener Schlund glüht
}

/** Säurestrahl: Warnlinie mit Bogen der Lücke, dann der Strahl selbst mit Tropfen in der Lücke. */
function acidDrawBeam(e) {
  if (e.ph != 'warn' && e.ph != 'beam') return;
  const B = ACID.beam,
    ox = lx(e.bX),
    oy = lx(e.bY),
    dx = Math.cos(e.bA),
    dy = Math.sin(e.bA),
    g0 = lx(e.bG),
    g1 = lx(e.bG + B.gap),
    L = lx(B.len);
  // Bogen der Lücke über den ganzen Schwenk (Innen- und Außenrand, dazwischen ein Schimmer): dort ist man sicher
  const warn = e.ph == 'warn',
    ba = warn ? 0.6 + 0.3 * Math.sin(tt * 10) : 0.3,
    N = 20;
  for (let j = 0; j < N; j++) {
    const ang = i => {
      const a0 = B.a0 + ((B.a1 - B.a0) * i) / N;
      return e.side < 0 ? a0 : Math.PI - a0;
    };
    const a = ang(j),
      b = ang(j + 1);
    for (const r of [g0, g1]) gxLine(ox + Math.cos(a) * r, oy + Math.sin(a) * r, ox + Math.cos(b) * r, oy + Math.sin(b) * r, 1, '#e8ffb0', ba);
    if (j % 2 == 0) gxCircle(ox + Math.cos(a) * (g0 + g1) / 2, oy + Math.sin(a) * (g0 + g1) / 2, 1, '#9cff6a', ba * 0.6);
  }
  if (warn) {
    // Warnlinie am Startwinkel, flackernd
    if (((tt * 12) | 0) % 2) gxLine(ox, oy, ox + dx * L, oy + dy * L, 0.5, '#9cff6a', 0.6);
    return;
  }
  // Strahl: vom Maul bis zur Lücke und hinter der Lücke weiter
  const w = lx(B.w) * 2;
  for (const [a, b] of [[0, g0], [g1, L]]) {
    coopLine(ox + dx * a, oy + dy * a, ox + dx * b, oy + dy * b, w, '#9cff6a', 0.85);
    gxLine(ox + dx * a, oy + dy * a, ox + dx * b, oy + dy * b, w * 0.4, '#e8ffb0', 0.9);
  }
  // In der Lücke nur ein paar Tropfen
  for (let j = 0; j < 3; j++) {
    const f = (tt * 2 + j / 3) % 1,
      r = g0 + (g1 - g0) * f;
    gxCircle(ox + dx * r, oy + dy * r + f * 3, 1, '#9cff6a', 0.7);
  }
}

/** Säurebatzen im Bogen (aus drawSectorBelow): wachsender Schatten am Einschlagsort. */
function acidDrawGlob(g) {
  const k = g.t / g.T,
    tx = lx(g.tx),
    ty = lx(g.ty),
    r = lx(ACID.rain.r);
  gxCircle(tx, ty, r * (0.3 + 0.7 * k), '#0a0206', 0.25 + 0.35 * k);
  gxRing(tx, ty, r, r * 0.9, '#9cff6a', 0.4 + 0.4 * k);
}

/** Säurepfütze: grell, mit Blasen (aus drawSectorBelow, statt der Schleimpfütze). */
function acidDrawPool(d) {
  const a = Math.min(1, (3 - d.t) * 2),
    x = lx(d.x),
    y = lx(d.y);
  gxCircle(x, y, lx(ACID.pool.r), '#4a8a2a', 0.45 * a);
  gxCircle(x - 3, y - 2, lx(ACID.pool.r) * 0.55, '#9cff6a', 0.4 * a);
  for (let j = 0; j < 3; j++) {
    const f = (tt * 1.5 + j * 0.37 + d.x * 0.01) % 1;
    gxCircle(x + Math.sin(j * 2.3 + d.y) * 8, y + Math.cos(j * 1.7) * 5, 0.6 + f * 1.4, '#e8ffb0', 0.7 * (1 - f) * a);
  }
  gxGlow(x, y, 14, '#9cff6a', 0.3 * a);
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/** Gefahr an (x, y) für den Bot: Strahl (mit Vorlauf), Einschlagsorte der Batzen, Säurepfützen. */
function acidBotDanger(x, y) {
  let d = 0;
  for (const e of G.en) {
    if (e.k != 'maw' || e.dead || (e.ph != 'warn' && e.ph != 'beam')) continue;
    // Den Rest des Schwenks prüfen: Wer jetzt außerhalb der Lücke im überstrichenen Bereich steht, wird getroffen
    const save = [e.bA, e.bX, e.bY];
    for (let k = e.ph == 'warn' ? 0 : e.pt / ACID.beam.sweep; k <= 1; k += 0.1) {
      acidBeamPose(e, k);
      if (acidInBeam(e, x, y, 26)) {
        d += 4e5;
        break;
      }
    }
    [e.bA, e.bX, e.bY] = save;
  }
  for (const g of G.gl) if (g.a && Math.hypot(g.tx - x, g.ty - y) < ACID.rain.r + 24) d += 2e5;
  for (const p of G.pd) if (p.a && Math.hypot(p.x - x, p.y - y) < ACID.pool.r + 20) d += 2e5;
  return d;
}

/** Ziel des Bots am Säurespeier: beim Einatmen unter eine Kieferzange (zu zweit je eine, allein erst die ungeknackte). */
function acidBotGoal(m, p, duo) {
  if (m.ph == 'warn' || m.ph == 'beam') {
    // In die Lücke: Punkt in der Mitte der Lücke am Ende des Schwenks
    const save = [m.bA, m.bX, m.bY];
    acidBeamPose(m, 1);
    const r = m.bG + ACID.beam.gap / 2,
      goal = [m.bX + Math.cos(m.bA) * r, m.bY + Math.sin(m.bA) * r];
    [m.bA, m.bX, m.bY] = save;
    return goal;
  }
  const soon = m.ph == 'suck' || (m.ph == 'move' && m.pt > ACID.move[m.st || 1] - 1) || (m.ph == 'home' && m.st == 2);
  if (!soon) return null;
  const s = duo ? p.i : m.jc && m.jc[0] > 0 ? 1 : 0,
    J = acidJaw(m, s);
  return [J.x, J.y + 150];
}
