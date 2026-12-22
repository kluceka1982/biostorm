/* Biostorm · Heliarch, Endboss der Sonnenkorona (LV 8), ab v0.6.24 "Spiegelbrand" (Phils Wahl 2026-12-15)
   Vorher kannte er ein Muster: einen der drei Saugrüssel zerschießen, dann lag das Sonnenherz offen, dazwischen ein
   Brennstrahl, der sich schneller drehte, als ein Schiff fliegen kann (in der Bossjagd zu zweit oft Game Over).
   Jetzt kämpft er in drei Phasen nach seiner Energie:
   1. Trinken (über HELIO.st2): Die Rüssel trinken Licht vom Stern (Kugelringe, Sonnentropfen aus den Rüsseln),
      danach bündelt er es zum Brennstrahl, der einen Piloten jagt.
   2. Korona (bis HELIO.st3): dazu Flammenbögen, die aus dem unteren Rand steigen (vorher glimmen Fußpunkte und
      Bahn), dichtere Ringe, schnellerer Strahl.
   3. Sonnensturm: Er sinkt tiefer, wird weißglühend (Wut-Optik), Eruptionen rasen von unten über das Feld (nur der
      Schatten der Schildfelsen schützt), Spiralsalven beim Trinken, zwei Flammenbögen zugleich.
   An jeder Schwelle wird die Energie festgehalten: Er bäumt sich auf (Herz zu, Strahl aus) und wechselt die Phase.

   Koop-Zug "Spiegelbrand": Zwei Sonnenspiegel schweben links und rechts im unteren Feld. Treffer drehen einen Spiegel
   Stück für Stück zum Sonnenherz; zeigt er genau darauf, glänzt er weiß und eine feine Lichtspur führt zum Herzen.
   Trifft der Brennstrahl einen ausgerichteten Spiegel, wirft der ihn zurück ins Herz: Sonnenstich, das Herz liegt
   offen und nimmt vollen Schaden. Trifft er einen schiefen Spiegel, verzieht er ihn (dreht ihn weg, Funken).
   Zu zweit: Der Sonnenwind dreht die Spiegel ständig weg, der Gejagte blendet (seine Schüsse prallen am Spiegel ab,
   solange der Strahl brennt). Einer richtet also aus und hält, der andere lockt den Strahl hinter den Spiegel.
   Allein (Solo-Ersatz, genauso Pflicht): Ein ausgerichteter Spiegel rastet ein paar Sekunden ein (HELIO.mir.holdSolo),
   dann selbst hinter den Spiegel fliegen und den Strahl hineinlocken.
   Ohne Zug (alter Weg): Nur die Glutspalte auf der vom Strahl abgewandten Seite nimmt etwas Schaden (HELIO.chip).

   Zustand liegt im Boss b (geht mit dem Snapshot an den Gast): st Phase, surge Aufbäumen, ph Takt ('drink', 'burn',
   'stun'), pt Zeit im Takt, ray Brennstrahl { a, t, ex, ey, mi }, stun Restzeit des Sonnenstichs, refl Rückstrahl (nur Optik),
   mir Spiegel { i, x, y, a, hold, since, fl, gl, ok, k }, arcs Flammenbögen { cx, span, h, t }, flr Eruption (sunWave),
   drop Absinken in Phase 3. Die Rüssel sind ab hier keine Bossteile mehr (b.tubes, nur Optik und Tropfen).
   Anbindung über BOSS_EXT.helio (js/boss.js), Bot über SEC_EXT (botGoal/botDanger, tools/balance.mjs).
   Sprites (helBody, helWing, helCore …) entstehen in js/sectorart.js, Auftritt/Abgang (Tod 'eclipse') in js/bossshow.js.
   Globale Namen mit helio/HELIO (sun/SUN_ gehört der Sektorlogik in js/sun.js). */

/* ---------- Werte ---------- */

/**
 * Körper (Logikpixel 960 × 640): restY Ruhehöhe, sway Pendelweite, hp Energie (× Stufe, allein × soloHp),
 * tubeX/tubeY Ansatz und Knoten der drei Saugrüssel, coreR/coreY Sonnenherz, bodyR Leib, wingX/wingY/wingR
 * Spiegelflügel (reflect Anteil der Schüsse, die als Glutkugel zurückkommen), ventX/ventY/ventR Glutspalten,
 * beamW halbe Breite des Brennstrahls, beamWarn Vorwarnung (s), beamDmg Schaden je Treffer (vorher 24).
 */
BOSS_CFG.helio = {
  restY: 130,
  sway: 120,
  hp: 280,
  soloHp: 0.75,
  tubeX: [-96, 0, 96],
  tubeY: 118,
  coreR: 24,
  coreY: 4,
  bodyR: 70,
  wingX: 120,
  wingY: -8,
  wingR: 52,
  ventX: 62,
  ventY: 36,
  ventR: 15,
  beamW: 16,
  beamWarn: 1,
  beamDmg: 16,
  reflect: 0.3
};

/**
 * Ablauf. Listen mit vier Einträgen gelten je Phase (Index 1–3, Index 0 ungenutzt).
 * st2/st3: Energieanteil, ab dem Phase 2 bzw. 3 beginnt; surge: so lange bäumt er sich beim Wechsel auf (s).
 * drinkT/burnT: Dauer von Trinken und Brennstrahl (s); drop: so tief sinkt er in Phase 3 (px).
 * beamV: Tempo des Strahls am Gejagten (px/s, ein Schiff fliegt 190–230), in der Vorwarnung × beamWarnK (er zielt
 *   dort noch, damit man aus der Spur kommt).
 * ring: Kugeln je Ring beim Trinken; atk: Pause zwischen Angriffen beim Trinken (s).
 * spiral: Spiralsalve in Phase 3 (dt Abstand der Schüsse, spin Drehung rad/s).
 * mir: Sonnenspiegel (x Anteil der Breite, y Höhe, r Trefferradius für Schüsse, rBeam für den Strahl, off
 *   Schieflage am Anfang und nach einem Sonnenstich, max größte Schieflage, step Drehung je Treffer zu zweit,
 *   stepSolo allein, tol Toleranz zu zweit, tolSolo allein, drift Wegdrehen durch den Sonnenwind zu zweit (rad/s)
 *   nach grace s ohne Treffer, holdSolo Einrasten allein (s), scorch Verziehen durch den Strahl (rad/s)).
 * open/openSolo: Sonnenstich (s); stunR: so viel größer ist das offene Herz dabei; chip: Schadensanteil an der Glutspalte (alter Weg).
 * arc: Flammenbögen (every Abstand s je Phase, warn s, life s, w halbe Breite, dmg, span/h Bereich der Größe).
 * flareT: Abstand der Eruptionen in Phase 3 (s).
 */
const HELIO = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.6,
  drinkT: [0, 5, 4.6, 4.2],
  burnT: [0, 6.5, 6.5, 7],
  drop: 40,
  beamV: [0, 110, 125, 140],
  beamWarnK: 0.6,
  ring: [0, 11, 13, 15],
  atk: [0, 1.9, 1.7, 1.6],
  spiral: { dt: 0.16, spin: 2.2 },
  mir: {
    x: [0.2, 0.8],
    y: 400,
    r: 40,
    rBeam: 34,
    off: 1.0,
    max: 1.1,
    step: 0.07,
    stepSolo: 0.09,
    tol: 0.13,
    tolSolo: 0.17,
    drift: 0.25,
    grace: 0.45,
    holdSolo: 4,
    scorch: 1.4
  },
  open: 6.5,
  openSolo: 7,
  stunR: 1.5,
  chip: 0.06,
  arc: { every: [0, 0, 4.6, 3.8], warn: 1.1, life: 1.4, w: 13, dmg: 20, span: [220, 320], h: [170, 250] },
  flareT: 9
};

/* ---------- Kleine Helfer ---------- */

/** Spielen gerade zwei lebende Piloten? Dann gilt der Spiegelbrand zu zweit (js/coop.js). */
const helioDuo = () => coopDuo();

/** Winkelabstand a − b auf −π..π. */
const helioAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Ursprung des Brennstrahls (Sonnenherz). */
const helioOrigin = b => ({ x: b.x, y: b.y + BOSS_CFG.helio.coreY + 14 });

/** Richtung, in die Spiegel m zeigen muss, um den Strahl ins Sonnenherz zurückzuwerfen. */
function helioMirAim(b, m) {
  const o = helioOrigin(b);
  return Math.atan2(o.y - m.y, o.x - m.x);
}

/** Zeigt Spiegel m genau genug auf das Sonnenherz (allein großzügiger)? Eingerastet zählt immer. */
function helioMirOk(b, m) {
  if (m.hold > 0) return true;
  return Math.abs(helioAng(m.a, helioMirAim(b, m))) < (b.solo ? HELIO.mir.tolSolo : HELIO.mir.tol);
}

/** Wie nah ist Spiegel m an der Ausrichtung (0 ganz schief, 1 ausgerichtet)? Für Glanz und Klang. */
function helioMirK(b, m) {
  if (m.hold > 0) return 1;
  return clamp(1 - Math.abs(helioAng(m.a, helioMirAim(b, m))) / HELIO.mir.max, 0, 1);
}

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function helioGate(b) {
  if (b.st == 1) return b.max * HELIO.st2;
  if (b.st == 2) return b.max * HELIO.st3;
  return 0;
}

/**
 * Was hält den Brennstrahl auf? Erst ein Sonnenspiegel, sonst der erste Schildfels, sonst der Bildrand.
 * Liefert { len, mi } (mi = Index des Spiegels oder −1). Rechnet nur, ändert nichts (auch fürs Zeichnen).
 */
function helioBeamHit(b) {
  const o = helioOrigin(b),
    dx = Math.cos(b.ray.a),
    dy = Math.sin(b.ray.a),
    M = HELIO.mir;
  let len = 900,
    mi = -1;
  const block = (x, y, r) => {
    const s = (x - o.x) * dx + (y - o.y) * dy,
      q = Math.abs((x - o.x) * dy - (y - o.y) * dx);
    return s > 0 && q < r ? s : Infinity;
  };
  for (const m of b.mir || []) {
    const s = block(m.x, m.y, M.rBeam + BOSS_CFG.helio.beamW * 0.5);
    if (s < len) {
      len = s;
      mi = m.i;
    }
  }
  for (const r of sunRocks()) {
    const s = block(r.x, r.y, r.r * 0.8);
    if (s - r.r * 0.5 < len) {
      len = s - r.r * 0.5;
      mi = -1;
    }
  }
  return { len, mi };
}

/** Abstand von Punkt (x, y) zum Brennstrahl (oder Infinity, wenn er nicht brennt oder dort schon aufgehalten ist). */
function helioBeamDist(b, x, y) {
  if (!b.ray) return Infinity;
  const o = helioOrigin(b),
    dx = Math.cos(b.ray.a),
    dy = Math.sin(b.ray.a),
    s = (x - o.x) * dx + (y - o.y) * dy;
  if (s < 0 || s > helioBeamHit(b).len) return Infinity;
  return Math.abs((x - o.x) * dy - (y - o.y) * dx);
}

/** Ist die Glutspalte i (0 links, 1 rechts) offen? Nur während der Strahl brennt und zur anderen Seite zeigt. */
function helioVentOpen(b, i) {
  const r = b.ray;
  if (b.ph != 'burn' || !r || r.t < BOSS_CFG.helio.beamWarn) return false;
  const c = Math.cos(r.a);
  return i ? c < -0.2 : c > 0.2;
}

/** Punkt des Flammenbogens a beim Anteil u (0 linker Fuß, 1 rechter Fuß): Halbbogen vom unteren Rand nach oben. */
function helioArcAt(a, u) {
  return [a.cx + (u - 0.5) * a.span, H + 6 - a.h * Math.sin(Math.PI * u)];
}

/** Abstand von Punkt (x, y) zur Bahn des Flammenbogens a (über 24 Stützpunkte genähert). */
function helioArcDist(a, x, y) {
  let best = Infinity,
    [px, py] = helioArcAt(a, 0);
  for (let j = 1; j <= 24; j++) {
    const [qx, qy] = helioArcAt(a, j / 24),
      vx = qx - px,
      vy = qy - py,
      s = clamp(((x - px) * vx + (y - py) * vy) / (vx * vx + vy * vy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - px - vx * s, y - py - vy * s));
    px = qx;
    py = qy;
  }
  return best;
}

/* ---------- Erzeugen ---------- */

/**
 * Heliarch anlegen: Energie, Phase 1, Trinken, drei Rüssel (nur Optik), zwei schiefe Sonnenspiegel.
 * Keine Änderungen an G (auch für den Schatten-Überflug der Boss-Bühne).
 */
function helioMk(b) {
  const C = BOSS_CFG.helio,
    M = HELIO.mir;
  b.hp = b.max = C.hp * b.hk;
  b.r = C.bodyR;
  b.st = 1;
  b.surge = 0;
  b.drop = 0;
  b.swT = 0;
  b.ph = 'drink';
  b.pt = 0;
  b.ray = null;
  b.stun = 0;
  b.refl = null;
  b.flr = null;
  b.flrT = HELIO.flareT;
  b.arcs = [];
  b.arcT = 2;
  b.spi = 0; // Takt der Spiralsalve
  b.spA = 0; // Drehwinkel der Spiralsalve
  b.wfl = [0, 0]; // Aufblitzen der Spiegelflügel
  b.vfl = [0, 0]; // Treffer an den Glutspalten
  b.tubes = C.tubeX.map((tx, i) => ({ i, tx, x: W / 2 + tx, y: 0 }));
  // Spiegel zeigen anfangs um M.off vom Herzen weg nach außen (gerechnet mit der Ruhelage in der Bildmitte)
  b.mir = [0, 1].map(i => ({
    i,
    x: W * M.x[i],
    y: M.y,
    a: Math.atan2(C.restY + C.coreY + 14 - M.y, W / 2 - W * M.x[i]) + (i ? M.off : -M.off),
    hold: 0, // Restzeit des Einrastens (allein)
    since: 9, // Zeit seit dem letzten angenommenen Treffer (s)
    fl: 0, // Aufblitzen bei Treffern
    gl: 0 // Blendung: Schuss des Gejagten prallt ab (nur Optik)
  }));
}

/* ---------- Ablauf je Bild ---------- */

/** Heliarch pro Bild: Schweben, Spiegel, Takt Trinken → Brennen → (Sonnenstich), Phasen-Angriffe. */
function helioUpd(b, dt) {
  const C = BOSS_CFG.helio;
  if (!b.rocks) {
    // Zwei Schildfelsen schweben während des Kampfs im unteren Feld (Deckung vor Eruption und Brennstrahl)
    b.rocks = 1;
    // ganz außen, damit sie weder den Weg zum Herzen noch die Spiegel verstellen
    sunShieldRock(W * 0.09, H * 0.78, 0, 'boss');
    sunShieldRock(W * 0.91, H * 0.75, 0.8, 'boss');
  }
  b.rage = b.st == 3 ? 1 : 0; // Wut-Optik (weiße Flammen, Aufblitzen) gehört zur letzten Phase
  if (b.ph != 'stun') b.swT += dt;
  b.x = W / 2 + C.sway * Math.sin(b.swT * 0.3);
  // Phase 3: Er sinkt tiefer (updBoss zieht ihn zur Ruhehöhe, das Absinken kommt dazu)
  b.drop += ((b.st == 3 ? HELIO.drop : 0) - b.drop) * Math.min(1, dt * 0.8);
  b.y = C.restY + b.drop;
  b.wfl = b.wfl.map(v => Math.max(0, v - dt));
  b.vfl = b.vfl.map(v => Math.max(0, v - dt));
  for (const t of b.tubes) {
    t.x = b.x + t.tx;
    t.y = b.y + C.tubeY + Math.sin(b.t * 1.6 + t.i * 2) * 4;
  }
  if (b.refl && (b.refl.t -= dt) <= 0) b.refl = null;
  helioMirUpd(b, dt);
  helioArcsUpd(b, dt);
  // Eruptionen in Phase 3 (nur der Schatten der Schildfelsen schützt, js/sun.js): nur am Anfang des Trinkens,
  // damit Eruption und Brennstrahl nie zugleich kommen (Schatten liegt über dem Fels, Deckung vor dem Strahl darunter)
  if (b.st == 3) b.flrT -= dt;
  if (b.st == 3 && !b.flr && b.surge <= 0 && b.ph == 'drink' && b.pt < 0.3 && b.flrT <= 0) {
    b.flrT = HELIO.flareT;
    b.flr = sunWaveNew(1.6);
  }
  if (b.flr && sunWaveUpd(b.flr, dt)) b.flr = null;

  // Aufbäumen an der Phasenschwelle: Herz zu, Strahl aus, keine Angriffe
  if (b.surge > 0) {
    b.surge -= dt;
    if (b.surge <= 0) {
      ring(b.x, b.y + 20, HELIO.ring[b.st] + 4, ebs() * 0.7, b.t);
      b.atk = 1.4;
      b.arcT = 1.5;
    }
    return;
  }

  b.pt += dt;
  if (b.ph == 'drink') {
    if (b.pt > HELIO.drinkT[b.st] && !b.flr) helioBurn(b); // erst nach der Eruption
  } else if (b.ph == 'burn') {
    helioRayUpd(b, dt);
    if (b.ph == 'burn' && b.pt > HELIO.burnT[b.st]) helioDrink(b);
  } else if (b.ph == 'stun') {
    b.stun -= dt;
    gauge(b, b.stun);
    if (b.stun <= 0) {
      sfx('shieldUp');
      helioDrink(b);
    }
    return; // Sonnenstich: keine eigenen Angriffe
  }
  helioAttack(b, dt);
}

/** Zurück zum Trinken: Strahl aus, Rüssel leuchten wieder. */
function helioDrink(b) {
  b.ph = 'drink';
  b.pt = 0;
  b.ray = null;
  b.stun = 0;
  sfx('regrow');
}

/** Wechsel zum Brennstrahl: Zielpilot wechselt, der Strahl startet auf ihn zu, erst mit Vorwarnung. */
function helioBurn(b) {
  b.ph = 'burn';
  b.pt = 0;
  nextLock(b);
  const o = helioOrigin(b),
    t = lockTarget(b);
  b.ray = { a: clamp(Math.atan2(t.y - o.y, t.x - o.x), 0.25, Math.PI - 0.25), t: 0 };
  helioRayEnd(b, helioBeamHit(b));
  sfx('charge');
}

/**
 * Brennstrahl pro Bild: folgt dem Gejagten, aber am Schiff höchstens mit HELIO.beamV (langsamer als ein Schiff,
 * man kann ihm also davonfliegen). Ein Spiegel davor hält ihn auf: ausgerichtet = Sonnenstich, schief = verzogen.
 */
function helioRayUpd(b, dt) {
  const C = BOSS_CFG.helio,
    r = b.ray,
    before = r.t,
    o = helioOrigin(b),
    t = lockTarget(b);
  r.t += dt;
  if (before < C.beamWarn && r.t >= C.beamWarn) sfx(sfxHas('beam') ? 'beam' : 'laser');
  const want = Math.atan2(t.y - o.y, t.x - o.x),
    d = helioAng(want, r.a),
    dist = Math.max(120, Math.hypot(t.x - o.x, t.y - o.y)),
    sp = (HELIO.beamV[b.st] / dist) * (r.t < C.beamWarn ? HELIO.beamWarnK : 1);
  r.a = clamp(r.a + clamp(d, -sp * dt, sp * dt), 0.25, Math.PI - 0.25); // nie nach oben
  const hit = helioBeamHit(b);
  helioRayEnd(b, hit);
  if (r.t < C.beamWarn) return;
  if (hit.mi >= 0) {
    const m = b.mir[hit.mi];
    if (helioMirOk(b, m)) return helioStun(b, m);
    // Schiefer Spiegel: der Strahl verzieht ihn (dreht weg vom Herzen), Funken sprühen
    const aim = helioMirAim(b, m),
      away = helioAng(m.a, aim) >= 0 ? 1 : -1;
    m.a = aim + clamp(helioAng(m.a, aim) + away * HELIO.mir.scorch * dt, -HELIO.mir.max, HELIO.mir.max);
    m.hold = 0;
    if (Math.random() < 0.15) pfxNet('burst', m.x, m.y, 0.3, '#ffb040');
  }
  for (const p of G.players) if (alive(p) && helioBeamDist(b, p.x, p.y) < C.beamW) hurt(p, C.beamDmg);
}

/**
 * Endpunkt und Hindernis des Strahls im Zustand ablegen: Der Snapshot rundet Winkel auf 0,1, der Gast zeichnet
 * den Strahl deshalb bis zu diesem Punkt (ex, ey in Logikpixeln) statt aus dem Winkel.
 */
function helioRayEnd(b, hit) {
  const o = helioOrigin(b);
  b.ray.ex = o.x + Math.cos(b.ray.a) * hit.len;
  b.ray.ey = o.y + Math.sin(b.ray.a) * hit.len;
  b.ray.mi = hit.mi;
}

/** Sonnenstich: Der Spiegel wirft den Strahl ins Herz zurück. Herz offen (voller Schaden), Spiegel kippt weg. */
function helioStun(b, m) {
  b.ph = 'stun';
  b.pt = 0;
  b.ray = null;
  b.stun = b.solo ? HELIO.openSolo : HELIO.open;
  b.refl = { i: m.i, t: 0.9 };
  b.arcs = [];
  // Der Spiegel ist verbraucht und kippt zurück in die Schieflage
  const aim = helioMirAim(b, m);
  m.a = aim + (m.i ? HELIO.mir.off : -HELIO.mir.off);
  m.hold = 0;
  m.since = 9;
  addShake(4);
  sfx('open');
  sfx(sfxHas('flare') ? 'flare' : 'boom');
  pfxNet('burst', b.x, b.y + BOSS_CFG.helio.coreY, 1.6, '#ffffff');
  pfxNet('burst', m.x, m.y, 0.8, '#fff2b0');
}

/**
 * Spiegel pro Bild: Aufblitzen klingt ab, allein hält das Einrasten, zu zweit dreht der Sonnenwind sie nach
 * einer kurzen Schonfrist ohne Treffer wieder weg vom Herzen.
 */
function helioMirUpd(b, dt) {
  const M = HELIO.mir;
  for (const m of b.mir) {
    m.fl = Math.max(0, m.fl - dt);
    m.gl = Math.max(0, m.gl - dt);
    m.since += dt;
    // Ausrichtung für das Zeichnen (auch beim Gast, dort sind Winkel gerundet)
    m.ok = helioMirOk(b, m) ? 1 : 0;
    m.k = helioMirK(b, m);
    const aim = helioMirAim(b, m);
    if (m.hold > 0) {
      // Eingerastet: folgt dem Herzen, solange er schwebt
      m.a = aim;
      if ((m.hold -= dt) <= 0) {
        m.hold = 0;
        sfx('powerdown');
      }
      continue;
    }
    if (b.solo || m.since < M.grace || b.ph == 'stun') continue;
    const off = helioAng(m.a, aim),
      away = off >= 0 ? 1 : -1;
    m.a = aim + clamp(off + away * M.drift * dt, -M.max, M.max);
  }
}

/**
 * Ein Spielerschuss trifft Spiegel m: dreht ihn ein Stück zum Herzen. Zu zweit blendet der Gejagte, solange der
 * Strahl brennt (sein Schuss prallt ab). Allein rastet der Spiegel ein, sobald er ausgerichtet ist.
 */
function helioMirShot(b, m, bl) {
  const M = HELIO.mir;
  // Messung ohne Koop-Zug (tools/balance.mjs, BAL_NOCOOP=1): Streuschüsse sollen keinen Spiegel zufällig ausrichten
  if (window.BAL_NOCOOP) {
    clink(bl);
    return;
  }
  if (helioDuo() && b.ph == 'burn' && bl.o == G.players[b.lock]) {
    m.gl = 0.15;
    clink(bl);
    return;
  }
  const aim = helioMirAim(b, m),
    was = helioMirOk(b, m),
    step = b.solo ? M.stepSolo : M.step;
  m.a = aim + clamp(helioAng(m.a, aim) - clamp(helioAng(m.a, aim), -step, step), -M.max, M.max);
  m.since = 0;
  m.fl = 0.06;
  pfxNet('bhit', bl.x, bl.y);
  if (!was && helioMirOk(b, m)) {
    // Ausgerichtet: heller Glanz und Klang; allein rastet er ein
    sfx('ping');
    pfxNet('burst', m.x, m.y, 0.5, '#ffffff');
    if (b.solo) m.hold = M.holdSolo;
  } else sfx('tick');
}

/** Angriffe beim Trinken (Ringe und Sonnentropfen, Phase 3 Spiralsalven) und beim Brennen (kleiner Fächer). */
function helioAttack(b, dt) {
  // Spiralsalve in Phase 3 beim Trinken
  if (b.st == 3 && b.ph == 'drink') {
    b.spA += dt * HELIO.spiral.spin;
    if ((b.spi -= dt) <= 0) {
      b.spi = HELIO.spiral.dt;
      eShot(b.x, b.y + 20, b.spA, ebs() * 0.7);
      eShot(b.x, b.y + 20, b.spA + Math.PI, ebs() * 0.7);
    }
  }
  b.atk -= dt;
  if (b.atk > 0) return;
  if (b.ph == 'drink') {
    b.atk = (HELIO.atk[b.st] / Math.min(1.6, G.D)) * rageK(b);
    if (Math.random() < 0.5) ring(b.x, b.y + 20, HELIO.ring[b.st], ebs() * 0.75, b.t);
    // Die Rüsselspitzen spucken Sonnentropfen auf die Piloten
    else for (const t of b.tubes) aim(t, 0);
  } else {
    // Brennen: kleiner Fächer auf den Piloten, den der Strahl gerade nicht jagt (allein auf den einzigen)
    b.atk = 2.6 * rageK(b);
    const q = G.players.find((p, i) => i != b.lock && alive(p)) || target(b.x, b.y),
      a = Math.atan2(q.y - b.y, q.x - b.x);
    for (let j = -1; j <= 1; j++) eShot(b.x, b.y + 30, a + j * 0.16, ebs() * 0.9);
  }
}

/** Flammenbögen (ab Phase 2): steigen nahe einem Piloten aus dem unteren Rand, glimmen erst, brennen dann kurz. */
function helioArcsUpd(b, dt) {
  const A = HELIO.arc;
  for (const a of b.arcs) {
    const was = a.t;
    a.t += dt;
    if (was < A.warn && a.t >= A.warn) {
      sfx(sfxHas('flare') ? 'flare' : 'boom');
      pfxNet('burst', a.cx - a.span / 2, H - 10, 0.6, '#ffb040');
      pfxNet('burst', a.cx + a.span / 2, H - 10, 0.6, '#ffb040');
    }
    if (a.t >= A.warn) for (const p of G.players) if (alive(p) && helioArcDist(a, p.x, p.y) < A.w) hurt(p, A.dmg);
  }
  b.arcs = b.arcs.filter(a => a.t < A.warn + A.life);
  if (b.st < 2 || b.surge > 0 || b.ph == 'stun' || b.flr) return;
  if ((b.arcT -= dt) > 0) return;
  b.arcT = A.every[b.st];
  const n = b.st == 3 ? 2 : 1,
    live = G.players.filter(alive);
  for (let k = 0; k < n && live.length; k++) {
    const p = live[k % live.length],
      span = R(A.span[0], A.span[1]);
    b.arcs.push({ cx: clamp(p.x + R(-90, 90), span / 2, W - span / 2), span, h: R(A.h[0], A.h[1]), t: -k * 0.5 });
  }
  sfx('warn');
}

/* ---------- Treffer ---------- */

/**
 * Treffer: zuerst die Sonnenspiegel, dann Sonnenherz (nur beim Sonnenstich), Glutspalten (alter Weg, nur abgewandt
 * vom Strahl), Spiegelflügel werfen zurück, der Leib ist gepanzert.
 */
function helioHit(b, bl) {
  const C = BOSS_CFG.helio,
    d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
  for (const m of b.mir) {
    if (d2(m.x, m.y) >= HELIO.mir.r ** 2) continue;
    helioMirShot(b, m, bl);
    return 1;
  }
  const cx = b.x,
    cy = b.y + C.coreY,
    open = b.ph == 'stun' && b.surge <= 0,
    cr = open ? C.coreR * HELIO.stunR : C.coreR; // beim Sonnenstich bläht sich das Herz auf
  if (d2(cx, cy) < cr ** 2) {
    if (open) return helioDamage(b, bl, 1);
    clink(bl);
    return 1;
  }
  if (open && inShotLane(bl, cx, cy, cr)) return 0; // Schusskanal zum offenen Herzen
  for (let i = 0; i < 2; i++) {
    const vx = b.x + (i ? C.ventX : -C.ventX),
      vy = b.y + C.ventY;
    if (d2(vx, vy) >= (C.ventR + 4) ** 2) continue;
    if (helioVentOpen(b, i) && b.surge <= 0) {
      b.vfl[i] = 0.08;
      return helioDamage(b, bl, diffChip(HELIO.chip)); // alter Weg × Stufe (js/diff.js)
    }
    clink(bl);
    return 1;
  }
  for (let i = 0; i < 2; i++) {
    const wx = b.x + (i ? C.wingX : -C.wingX),
      wy = b.y + C.wingY;
    if (d2(wx, wy) >= C.wingR ** 2) continue;
    // Spiegelflügel: ein Teil der Schüsse kommt als Glutkugel zurück, der Rest prallt ab
    b.wfl[i] = 0.12;
    if (Math.random() < C.reflect && G.eb.length < 40) {
      G.eb.push({ x: bl.x, y: bl.y + 6, vx: bl.vx * 0.4 + R(-50, 50), vy: Math.abs(bl.vy) * 0.5 + 60 });
      pfxNet('burst', bl.x, bl.y, 0.3, '#fff2b0');
      sfx('clink', 0, 0, bl.x);
    } else clink(bl);
    return 1;
  }
  if (d2(b.x, b.y) < (b.r + 2) ** 2) {
    clink(bl);
    return 1;
  }
  return 0;
}

/**
 * Schaden am Heliarchen (Faktor k) mit Phasenschwelle: Die Energie bleibt an der Schwelle stehen, er bäumt sich
 * auf und wechselt die Phase. true = Schuss verbraucht.
 */
function helioDamage(b, bl, k) {
  const gate = helioGate(b);
  b.hp -= bl.d * k;
  b.flash = 0.05;
  sfx('hit', 0, 0, bl.x);
  pfxNet('bhit', bl.x, bl.y);
  if (gate && b.hp <= gate) {
    b.hp = gate;
    b.st++;
    bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
    b.surge = HELIO.surge;
    b.ph = 'drink';
    b.pt = 0;
    b.ray = null;
    b.stun = 0;
    b.arcs = [];
    addShake(6);
    sfx('bossRage');
    pfxNet('burst', b.x, b.y, 2, b.st == 3 ? '#ffffff' : '#ffd25a');
    return 1;
  }
  if (b.hp <= 0) bossDie(b, bl.o);
  return 1;
}

/* ---------- Zeichnen (ändert keinen Zustand) ---------- */

/** Rüssel, Flügel, Leib, Flammen, Sonnenherz, Glutspalten; außerhalb des Schattenlaufs Spiegel, Strahl, Bögen. */
function helioDraw(b) {
  const C = BOSS_CFG.helio,
    fl = b.flash > 0 || rageBlink(b),
    x = lx(b.x),
    y = lx(b.y),
    extra = !BSHOW.pass && !b.dying; // Schatten, Leuchtüberzug und Abgang zeigen nur den Körper
  for (const t of b.tubes) drawHelioTube(b, t);
  // Flügel: links gespiegelt; Glanzlicht wandert über die Spiegelflächen, Aufblitzen bei Treffern
  for (let i = 0; i < 2; i++) {
    const S = SP.helWing,
      wx = lx(b.x + (i ? C.wingX : -C.wingX)),
      wy = lx(b.y + C.wingY);
    gxImg(S.img, wx - S.w / 2, wy - S.h / 2, { flip: i == 0 });
    if (fl) gxImg(S.wh, wx - S.w / 2, wy - S.h / 2, { flip: i == 0, a: 0.5 });
    const g = ((tt * 0.4 + i * 0.5) % 1) * S.h;
    gxRect(wx - S.w / 2 + 6, wy - S.h / 2 + g, S.w - 12, 1, '#fff6d8', 0.35);
    if (b.wfl[i] > 0) helioGlow(b, wx, wy, 30, '#fff2b0', b.wfl[i] * 6);
  }
  spr(SP.helBody, b.x, b.y, { sh: 12, fl });
  drawHelioFlames(b, x, y);
  // Sonnenherz: beim Sonnenstich offen (pulsierend weiß), sonst hinter der Rosette, die beim Trinken glimmt
  const cy = b.y + C.coreY;
  if (b.ph == 'stun' || b.dying) {
    helioGlow(b, x, lx(cy), 30, '#fff2b0', 0.6 + 0.25 * Math.sin(tt * 9));
    spr(SP.helCore, b.x, cy, { fl });
    // Weißer Ring um das offene Herz: auch bei Grafik "Klassisch" ohne Leuchten klar zu sehen
    const rr = lx(C.coreR * HELIO.stunR) + Math.sin(tt * 12);
    if (!b.dying) gxRing(x, lx(cy), rr, rr, '#ffffff', 0.6 + 0.3 * Math.sin(tt * 12));
  } else {
    spr(SP.helCore, b.x, cy, {});
    spr(SP.helShut, b.x, cy, {});
    if (b.ph == 'drink') helioGlow(b, x, lx(cy), 14, '#ffc040', 0.3 + 0.2 * Math.sin(b.pt * 6));
    // Aufbäumen: das Herz glüht durch die Rosette, die Fenster blitzen
    if (b.surge > 0) helioGlow(b, x, lx(cy), 40, '#ffffff', 0.4 + 0.4 * Math.abs(Math.sin(tt * 16)));
  }
  // Glutspalten an den Flanken: offen glühen sie weiß und flackern, zu nur dunkelrot
  for (let i = 0; i < 2; i++) {
    const vx = b.x + (i ? C.ventX : -C.ventX),
      vy = b.y + C.ventY,
      open = helioVentOpen(b, i);
    spr(SP.helVent, vx, vy, { fl: b.vfl[i] > 0 });
    helioGlow(b, lx(vx), lx(vy), open ? 14 : 6, open ? '#fff2b0' : '#8a2412', open ? 0.7 + 0.2 * Math.sin(tt * 14) : 0.4);
  }
  if (!extra) return;
  for (const a of b.arcs) drawHelioArc(a);
  for (const m of b.mir) drawHelioMirror(b, m);
  if (b.ray) drawHelioRay(b);
  if (b.refl) drawHelioRefl(b);
}

/**
 * Sonnenspiegel: polierte Platte quer zur Blickrichtung m.a in einem Bronzerahmen mit Glutkappen an den Enden,
 * darunter ein kleines Sonnenrad als Gelenk. Je näher an der Ausrichtung, desto heller glänzt die Fläche (stumpfes
 * Messing → Gold → Weiß); ausgerichtet glänzt sie weiß, ein Glanzstern blitzt und eine Lichtspur aus wandernden
 * Punkten führt zum Sonnenherz (feste Pixel, auch bei "Klassisch"). Eingerastet (allein) laufen Lichtpunkte über
 * die Fläche. Blendung (Schuss des Gejagten) = kurzes rotes Zucken.
 */
function drawHelioMirror(b, m) {
  const k = m.k ?? helioMirK(b, m),
    ok = m.ok ?? helioMirOk(b, m),
    x = lx(m.x),
    y = lx(m.y),
    hw = lx(HELIO.mir.r),
    pa = m.a + Math.PI / 2,
    ux = Math.cos(pa) * hw,
    uy = Math.sin(pa) * hw,
    nx = Math.cos(m.a),
    ny = Math.sin(m.a);
  // Gelenk: Strebe, Sonnenrad mit vier Zacken (dreht sich langsam)
  gxLine(x, y, x, y + 9, 2, '#3a1a0e');
  for (let j = 0; j < 4; j++) {
    const a = (j / 4) * TAU + tt * 0.6;
    gxLine(x, y + 9, x + Math.cos(a) * 5, y + 9 + Math.sin(a) * 5, 1, '#8a4a1a');
  }
  gxCircle(x, y + 9, 2.5, ok ? '#fff2b0' : '#ff7a18');
  // Rahmen: dunkle Rückseite, Bronzekante
  gxLine(x - ux * 1.06 - nx * 2, y - uy * 1.06 - ny * 2, x + ux * 1.06 - nx * 2, y + uy * 1.06 - ny * 2, 4, '#2a140c');
  gxLine(x - ux * 1.06, y - uy * 1.06, x + ux * 1.06, y + uy * 1.06, 6, '#7a3c14');
  // Spiegelfläche: von stumpfem Messing (schief) zu weißem Glanz (ausgerichtet)
  const col = ok ? '#ffffff' : k > 0.75 ? '#fff2b0' : k > 0.5 ? '#ffd070' : k > 0.25 ? '#c89a58' : '#8a7058';
  gxLine(x - ux, y - uy, x + ux, y + uy, 4, col);
  // Glanzlicht wandert über die Fläche
  const g = ((tt * 0.7) % 1) * 2 - 1;
  gxLine(x + ux * g - ux * 0.15 + nx, y + uy * g - uy * 0.15 + ny, x + ux * g + ux * 0.15 + nx, y + uy * g + uy * 0.15 + ny, 1, '#ffffff', 0.5 + k * 0.5);
  // Glutkappen an den Enden
  for (const s of [-1, 1]) gxCircle(x + ux * 1.1 * s, y + uy * 1.1 * s, 2, ok ? '#fff2b0' : '#ffb040');
  if (m.fl > 0) gxLine(x - ux, y - uy, x + ux, y + uy, 6, '#ffffff', 0.8);
  if (m.gl > 0) gxLine(x - ux, y - uy, x + ux, y + uy, 6, '#ff3b30', 0.85);
  gxGlow(x + nx * 4, y + ny * 4, 16 + k * 14, ok ? '#ffffff' : '#ffc040', 0.15 + k * 0.4);
  if (!ok) return;
  // Ausgerichtet: Lichtspur zum Herzen (wandernde Punkte) und Glanzstern
  const o = helioOrigin(b),
    X1 = lx(o.x),
    Y1 = lx(o.y);
  for (let j = 1; j < 16; j++) {
    const q = (j + ((tt * 3) % 1)) / 16;
    gxRect(snap(x + (X1 - x) * q), snap(y + (Y1 - y) * q), 2, 2, '#fff6d8', 0.9);
  }
  const s = 6 + 2 * Math.sin(tt * 10);
  gxLine(x - s, y, x + s, y, 1, '#ffffff');
  gxLine(x, y - s, x, y + s, 1, '#ffffff');
  if (m.hold > 0)
    for (let j = 0; j < 3; j++) {
      const q = (tt * 0.8 + j / 3) % 1;
      gxRect(snap(x - ux + ux * 2 * q), snap(y - uy + uy * 2 * q) - 1, 1.5, 1.5, '#ffb040');
    }
}

/** Rückstrahl beim Sonnenstich: weißer Strahl vom Spiegel ins Herz, verblasst. */
function drawHelioRefl(b) {
  const m = b.mir[b.refl.i],
    o = helioOrigin(b),
    k = clamp(b.refl.t / 0.9, 0, 1),
    X0 = lx(m.x),
    Y0 = lx(m.y),
    X1 = lx(o.x),
    Y1 = lx(o.y),
    w = lx(BOSS_CFG.helio.beamW);
  gxLine(X0, Y0, X1, Y1, w * 1.4 * k, '#fff2b0', 0.8 * k, true);
  gxLine(X0, Y0, X1, Y1, Math.max(1, w * 0.5 * k), '#ffffff', k);
  gxGlowLine(X0, Y0, X1, Y1, w * 2, '#ffffff', 0.6 * k);
  gxGlow(X1, Y1, 30, '#ffffff', k);
}

/**
 * Flammenbogen: In der Vorwarnung glimmen beide Fußpunkte und die Bahn blinkt als Punktlinie, dann steht der Bogen
 * als Flammenband (dick, weißer Kern) und erlischt von den Füßen her.
 */
function drawHelioArc(a) {
  const A = HELIO.arc,
    n = 22;
  if (a.t < 0) return;
  if (a.t < A.warn) {
    const k = a.t / A.warn;
    for (const u of [0, 1]) {
      const [fx] = helioArcAt(a, u);
      gxGlow(lx(fx), LH - 2, 8 + k * 10, '#ff9a3a', 0.4 + k * 0.5);
      gxRect(lx(fx) - 3, LH - 3, 6, 3, '#ffd25a', 0.6 + k * 0.4);
    }
    if (((tt * (6 + k * 10)) | 0) % 2)
      for (let j = 0; j <= n; j++) {
        const [px, py] = helioArcAt(a, j / n);
        gxRect(snap(lx(px)), snap(lx(py)), 1.5, 1.5, '#ffd25a', 0.35 + k * 0.5);
      }
    return;
  }
  const life = (a.t - A.warn) / A.life,
    fade = life > 0.7 ? 1 - (life - 0.7) / 0.3 : 1,
    w = lx(A.w);
  let [px, py] = helioArcAt(a, 0);
  for (let j = 1; j <= n; j++) {
    const [qx, qy] = helioArcAt(a, j / n),
      fl = 0.8 + 0.2 * Math.sin(tt * 20 + j);
    gxLine(lx(px), lx(py), lx(qx), lx(qy), w * 2 * fl, '#ff7a18', 0.7 * fade, true);
    gxLine(lx(px), lx(py), lx(qx), lx(qy), w * fl, '#ffd25a', 0.9 * fade);
    gxLine(lx(px), lx(py), lx(qx), lx(qy), Math.max(1, w * 0.35), '#ffffff', fade);
    px = qx;
    py = qy;
  }
  const [mx, my] = helioArcAt(a, 0.5);
  gxGlow(lx(mx), lx(my), 30, '#ffc040', 0.5 * fade);
  gxHeat(lx(mx), lx(my) + 20, 50, 1.5);
}

/** Saugrüssel: Schlauch vom Leib hinab zum Stern, beim Trinken laufen Lichtpulse hinauf. */
function drawHelioTube(b, p) {
  const x0 = lx(b.x + p.tx * 0.55),
    y0 = lx(b.y + 36),
    xb = lx(p.x),
    yb = lx(p.y),
    drink = b.ph == 'drink' && !(b.surge > 0),
    n = 10;
  // Oberes Stück bis zum Knoten
  gxLine(x0, y0, xb, yb, 5, '#3a140a');
  gxLine(x0, y0, xb, yb, 2, drink ? '#ffb040' : '#6a2410', 0.9);
  // Unteres Stück: schlängelt sich bis unter den Bildrand zum Stern
  let px = xb,
    py = yb;
  for (let j = 1; j <= n; j++) {
    const k = j / n,
      nx = lx(p.x + p.tx * 0.5 * k + Math.sin(b.t * 1.3 + p.i * 2 + k * 5) * 16 * k),
      ny = yb + (LH + 10 - yb) * k;
    gxLine(px, py, nx, ny, 5 - k * 1.5, '#3a140a');
    gxLine(px, py, nx, ny, 2, drink ? '#ffc040' : '#5a200e', drink ? 0.9 : 0.7);
    px = nx;
    py = ny;
  }
  // Trinken: Lichtpulse steigen vom Stern zum Knoten
  if (drink)
    for (let j = 0; j < 3; j++) {
      const k = 1 - ((b.pt * 0.9 + j / 3) % 1),
        yy = yb + (LH - yb) * k,
        xx = lx(p.x + p.tx * 0.5 * k + Math.sin(b.t * 1.3 + p.i * 2 + k * 5) * 16 * k);
      gxCircle(xx, yy, 2, '#fff2b0', 0.9);
      helioGlow(b, xx, yy, 8, '#ffc040', 0.6);
    }
  spr(SP.helBulb, p.x, p.y, {});
  helioGlow(b, xb, yb, drink ? 14 : 6, drink ? '#ffd25a' : '#8a2412', drink ? 0.6 + 0.2 * Math.sin(tt * 8 + p.i) : 0.3);
}

/** Brennstrahl: gestrichelte Zielspur in der Vorwarnung, dann ein weißglühender Strahl mit Hitzeflimmern. */
function drawHelioRay(b) {
  const C = BOSS_CFG.helio,
    r = b.ray,
    o = helioOrigin(b),
    ex = r.ex,
    ey = r.ey,
    X0 = lx(o.x),
    Y0 = lx(o.y),
    X1 = lx(ex),
    Y1 = lx(ey);
  if (r.t < C.beamWarn) {
    if (((tt * 12) | 0) % 2)
      for (let k = 0; k < 1; k += 0.05) gxRect(snap(X0 + (X1 - X0) * k), snap(Y0 + (Y1 - Y0) * k), 1.5, 1.5, '#fff2b0', 0.6);
    gxGlow(X0, Y0, 12 + (r.t / C.beamWarn) * 10, '#fff2b0', 0.8);
    return;
  }
  const w = lx(C.beamW);
  gxLine(X0, Y0, X1, Y1, w * 2, '#ff9a3a', 0.55, true);
  gxLine(X0, Y0, X1, Y1, w, '#ffd25a', 0.9, true);
  gxLine(X0, Y0, X1, Y1, w * 0.4, '#ffffff', 1);
  gxGlowLine(X0, Y0, X1, Y1, w * 2, '#ffc040', 0.6);
  gxHeat((X0 + X1) / 2, (Y0 + Y1) / 2, 40, 1.5);
  gxGlow(X1, Y1, 16, '#fff2b0', 0.8); // Aufschlag an Spiegel, Fels oder Bildrand
  // Auf einem schiefen Spiegel: Funken spritzen seitlich ab (aus der Uhr, kein Zustand)
  if (r.mi >= 0)
    for (let j = 0; j < 4; j++) {
      const a = Math.atan2(Y0 - Y1, X0 - X1) + (hash(j, (tt * 20) | 0) - 0.5) * 2.4,
        l = 4 + hash(j, 7 + ((tt * 20) | 0)) * 8;
      gxLine(X1, Y1, X1 + Math.cos(a) * l, Y1 + Math.sin(a) * l, 1, '#ffd25a', 0.9);
    }
}

/* ---------- Optik des Heliarchen (ab v0.5.9, nur Zeichnen, ändert keinen Zustand) ---------- */

/** Spitzen der fünf Fialen auf dem Leib (Spielpixel ab Mitte), dort brennen Flammen. */
const HELIO_SPIRES = [
  [0, -47, 1.3],
  [-15, -40, 1],
  [15, -40, 1],
  [-28, -32, 0.8],
  [28, -32, 0.8]
];
/** Schlacke-Zapfen unter dem Leib (Spielpixel ab Mitte), von dort tropft Glut. */
const HELIO_DRIPS = [-28, -17, -7, 7, 17, 28];

/**
 * Flammen auf den Fialen, Glut in den Augenfenstern und Schmelztropfen unter dem Leib. Beim Trinken lodern die
 * Flammen höher, beim Sonnenstich flackern sie, in Phase 3 werden sie weiß. Alles aus der Uhr, nichts gespeichert;
 * beim Abgang (Sonnenfinsternis) erlöschen die Flammen mit dem Licht.
 */
function drawHelioFlames(b, x, y) {
  const fade = b.dying ? clamp(1 - bossShowDieA(b) / 0.5, 0, 1) : 1,
    drink = b.ph == 'drink',
    stun = b.ph == 'stun';
  if (fade <= 0) return;
  // Maßwerk im Rosenfenster: acht Lichtspeichen drehen sich langsam um das Sonnenherz, beim Trinken heller
  for (let j = 0; j < 8; j++) {
    const a = (j / 8) * TAU + tt * 0.25,
      c = Math.cos(a),
      sn = Math.sin(a);
    gxLine(x + c * 15, y + 2 + sn * 13, x + c * 31, y + 2 + sn * 25, 1, '#ffb040', (drink ? 0.75 : 0.45) * fade);
    gxCircle(x + c * 31, y + 2 + sn * 25, 1.2, '#fff2b0', 0.8 * fade);
  }
  HELIO_SPIRES.forEach(([dx, dy, k], i) => {
    const fx = x + dx,
      fy = y + dy,
      hgt = (drink ? 9 : 6) * k * (stun ? 0.6 + 0.4 * Math.abs(Math.sin(tt * 17 + i)) : 1);
    // Flamme aus übereinanderliegenden Zungen, die einzeln flackern und seitlich wehen
    for (let j = 0; j < 5; j++) {
      const q = j / 5,
        fl = 0.6 + 0.4 * Math.sin(tt * (11 + j * 3) + i * 2.1 + j),
        wx = fx + Math.sin(tt * 5 + i + j * 0.8) * q * 2,
        wy = fy - q * hgt * fl,
        r = (2.2 - q * 1.6) * k,
        col = b.rage ? (q < 0.4 ? '#ffffff' : '#fff2b0') : q < 0.2 ? '#ffffff' : q < 0.5 ? '#fff2b0' : q < 0.8 ? '#ffb040' : '#ff6a1a';
      gxCircle(wx, wy, r, col, fade * (1 - q * 0.5));
    }
    helioGlow(b, fx, fy - 3, 10 * k, '#ffb040', (drink ? 0.55 : 0.35) * fade);
  });
  // Augenfenster: Glut pulsiert, beim Trinken heller, in Phase 3 fast weiß
  for (const s of [-1, 1]) helioGlow(b, x + s * 8.4, y - 18, 7, b.rage ? '#ffffff' : '#ffd25a', (0.35 + (drink ? 0.3 : 0) + 0.15 * Math.sin(tt * 4)) * fade);
  // Schmelztropfen: lösen sich von den Zapfen, fallen und verglühen
  HELIO_DRIPS.forEach((dx, i) => {
    const cyc = (tt * 0.7 + i * 0.29) % 1,
      dy = 51 + (cyc < 0.5 ? cyc * 2 : 1 + (cyc - 0.5) * 2 * 18), // erst wächst der Tropfen, dann fällt er
      r = cyc < 0.5 ? 0.6 + cyc * 1.2 : 1.2 * (1 - (cyc - 0.5) * 2);
    gxCircle(x + dx, y + dy, Math.max(0.4, r), cyc < 0.5 ? '#fff2b0' : '#ffb040', fade * (cyc < 0.5 ? 1 : 1 - (cyc - 0.5) * 1.6));
  });
}

/**
 * Licht am Heliarchen: wie gxGlow, aber bei der Sonnenfinsternis (Abgang) erlöschend. Lichter liegen über der Welt
 * und würden sonst die schwarze Scheibe überstrahlen (js/bossshow.js, bossShowEclipse).
 */
function helioGlow(b, x, y, r, col, a) {
  gxGlow(x, y, r, col, b.dying ? a * clamp(1 - bossShowDieA(b) / 0.5, 0, 1) : a);
}

/* ---------- Anbindung ---------- */

BOSS_EXT.helio = {
  mk: helioMk,
  upd: helioUpd,
  hit: helioHit,
  draw: helioDraw,
  /** Verwundbare Stellen für Suchsporen und Bot: offenes Herz beim Sonnenstich, offene Glutspalten (alter Weg). */
  targets(b, t) {
    const C = BOSS_CFG.helio;
    if (b.surge > 0) return;
    if (b.ph == 'stun') t.push({ x: b.x, y: b.y + C.coreY });
    for (let i = 0; i < 2; i++) if (helioVentOpen(b, i)) t.push({ x: b.x + (i ? C.ventX : -C.ventX), y: b.y + C.ventY });
  },
  /** Körperkontakt: Leib und Flügel. */
  touch(b, p, hit) {
    const C = BOSS_CFG.helio;
    return hit(b.x, b.y, b.r - 10) || hit(b.x - C.wingX, b.y + C.wingY, C.wingR - 14) || hit(b.x + C.wingX, b.y + C.wingY, C.wingR - 14);
  }
};

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/** Wer wird beim nächsten (oder laufenden) Brennstrahl gejagt? Beim Trinken der Nächste nach nextLock. */
function helioHunted(b) {
  if (b.ph == 'burn' || G.players.length < 2) return b.lock;
  return (b.lock + 1) % G.players.length;
}

/**
 * Ziel des Bots im Kampf gegen den Heliarchen, oder null. Aufbäumen: auseinander. Sonnenstich: unter das Herz.
 * Sonst Spiegelbrand am gewählten Spiegel: zu zweit richtet der Nicht-Gejagte aus (direkt darunter), der Gejagte
 * wartet auf der anderen Seite und schlüpft hinter den Spiegel, sobald er ausgerichtet ist; allein erst darunter
 * ausrichten (rastet ein), dann dahinter. BAL_NOCOOP: nur die Glutspalte auf der abgewandten Seite.
 */
function helioBotGoal(p) {
  const b = G.boss;
  if (!b || b.k != 'helio' || b.dying || b.intro > 0) return null;
  const low = H - 90,
    duo = helioDuo();
  if (b.surge > 0) return [b.x + (p.i ? 150 : -150), low];
  if (b.ph == 'stun') return [b.x + (duo ? (p.i ? 22 : -22) : 0), low];
  if (window.BAL_NOCOOP) {
    const C = BOSS_CFG.helio;
    for (let i = 0; i < 2; i++) if (helioVentOpen(b, i)) return [b.x + (i ? C.ventX : -C.ventX), low];
    return [b.x + (p.i ? 110 : -110), low];
  }
  // Gewählten Spiegel behalten, bis ein Sonnenstich gelingt (dann den anderen nehmen)
  if (b.refl) window.HELIO_BOT_PICK = 1 - b.refl.i;
  if (window.HELIO_BOT_PICK === undefined) window.HELIO_BOT_PICK = 0;
  const m = b.mir[window.HELIO_BOT_PICK],
    o = helioOrigin(b),
    d = Math.hypot(m.x - o.x, m.y - o.y),
    behind = [m.x + ((m.x - o.x) / d) * 50, m.y + ((m.y - o.y) / d) * 50],
    under = [m.x, m.y + 110],
    ok = helioMirOk(b, m);
  // Gejagt: ausgerichteter Spiegel = dahinter; sonst seitlich weg vom Strahl (er ist langsamer als ein Schiff)
  if (ok && p.i == b.lock && b.ray) return behind;
  const flee = helioBotFlee(b, p);
  if (flee) return flee;
  if (!duo) return ok ? behind : under;
  if (p.i != helioHunted(b)) return under;
  const near = Math.abs(helioAng(m.a, helioMirAim(b, m))) < HELIO.mir.tol * 2.5;
  if (ok || (b.ph == 'drink' && near)) return behind;
  // Noch nicht bereit: Deckung hinter dem Schildfels auf der anderen Seite (er hält den Strahl auf)
  const rock = sunRocks().filter(r => r.hold == 'boss' && Math.sign(r.x - W / 2) != Math.sign(m.x - W / 2))[0];
  if (rock) {
    const rd = Math.hypot(rock.x - o.x, rock.y - o.y);
    return [rock.x + ((rock.x - o.x) / rd) * (rock.r + 40), Math.min(H - 30, rock.y + ((rock.y - o.y) / rd) * (rock.r + 40))];
  }
  return [W - m.x, low];
}

/**
 * Fluchtziel für den gejagten Piloten p, solange der Strahl ihn ungedeckt erreicht (sonst null): waagerecht weg
 * vom Strahl auf der Seite, auf der das Schiff schon ist, bis hinter den Schildfels am Rand dieser Seite.
 */
function helioBotFlee(b, p) {
  if (!b.ray || p.i != b.lock) return null;
  const o = helioOrigin(b),
    dx = Math.cos(b.ray.a),
    dy = Math.sin(b.ray.a),
    s = (p.x - o.x) * dx + (p.y - o.y) * dy;
  if (s > helioBeamHit(b).len) return null; // gedeckt (Spiegel oder Fels davor)
  const bx = o.x + (dx / Math.max(0.05, dy)) * (p.y - o.y), // Strahl auf Höhe des Schiffs
    side = p.x >= bx ? 1 : -1;
  if (Math.abs(p.x - bx) > 150) return null;
  const rock = sunRocks().find(r => r.hold == 'boss' && Math.sign(r.x - W / 2) == side);
  if (rock) {
    const rd = Math.hypot(rock.x - o.x, rock.y - o.y);
    return [rock.x + ((rock.x - o.x) / rd) * (rock.r + 40), Math.min(H - 30, rock.y + ((rock.y - o.y) / rd) * (rock.r + 40))];
  }
  return [side > 0 ? W - 40 : 40, Math.max(p.y, H - 120)];
}

/** Gefahren für den Bot: Brennstrahl (bis zum Hindernis), Flammenbögen in der späten Vorwarnung und beim Brennen. */
function helioBotDanger(x, y) {
  const b = G.boss;
  if (!b || b.k != 'helio' || b.dying) return 0;
  let d = 0;
  if (b.ray && helioBeamDist(b, x, y) < BOSS_CFG.helio.beamW + 26) d += 4e5;
  const A = HELIO.arc;
  for (const a of b.arcs) if (a.t > A.warn * 0.4 && helioArcDist(a, x, y) < A.w + 26) d += 4e5;
  return d;
}

SEC_EXT.push({ botGoal: helioBotGoal, botDanger: helioBotDanger });
