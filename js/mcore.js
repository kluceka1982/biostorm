/* Biostorm · Mutterkern (Endboss des Brutnests, LV 0) "Blickfang", ab v0.6.17

   Vorher kannte er nur ein Muster: vier Nährstränge kappen, dann war das Auge offen. Jetzt kämpft er in drei Phasen:
   1. Blick (über MCORE.st2 der Energie): Lid zu, Fächer auf die Piloten. Dann öffnet sich das Auge und der
      Laserblick jagt einen Piloten (den Köder).
   2. Brut (bis MCORE.st3): Doppelblick (direkt nach dem ersten Blick jagt ein zweiter den anderen Piloten, die Rollen
      tauschen), Laich: Gelege fliegen aufs Feld und schlüpfen zu Larven (Eier der Brutmutter, js/matron.js).
   3. Losgerissen: Er sinkt tiefer und pendelt weiter aus, Sporenregen, Ranken peitschen nach einer Warnspur
      senkrecht durchs Feld, der Blick brennt länger.
   An jeder Schwelle wird die Energie festgehalten und er kreischt kurz (Panzer zu): keine Phase wird übersprungen.

   Koop-Zug "Blickfang" (Köder und Schütze): Solange der Blick brennt, ist das Auge weit offen. Schüsse, die in den
   Strahl fliegen, verdampfen, und auch die Schüsse des Köders selbst verdampfen am Auge (es starrt ihn an). Nur der
   Partner trifft das Auge von der Seite mit vollem Schaden.
   Allein (Ersatz, genauso Pflicht): Die Nährstränge laufen vom Körper hinunter in den Boden. Wer sich so hinter einen
   pochenden Knoten stellt, dass der Blick ihn trifft, lässt den Strahl den Knoten durchbrennen (der Knoten schirmt
   dabei ab). Der Mutterkern krampft, das Lid reißt auf und das Auge nimmt von allen vollen Schaden (MCORE.cramp).
   Ohne Zug: Knoten mit Schüssen zerstören lässt ihn nur kurz zucken (MCORE.twitch) mit wenig Schaden: sehr zäh.

   Der ganze Zustand liegt in G.boss (läuft so als Snapshot zum Gast, nur der Gastgeber rechnet):
   ph Phase, surge Kreischen an der Schwelle, rest Zeit bis zum nächsten Blick, gz laufender Blick
   { who, tx, ty, ch, on, n }, cramp/twitch offenes Auge, wh Peitschen { x, t }, yy eigene Höhe, parts = Knoten.
   Globale Namen mit mcore/MCORE_ (Namen mit mother/Mother sind die Zeichen-Bausteine in js/render.js und js/sprites.js,
   matron* gehört der Brutmutter). Haken: BOSS_EXT.mother (js/boss.js), SEC_EXT (Bot-Ziel und -Gefahren für
   tools/balance.mjs), PFX_NET.mcoreSteam (Dampf, auch beim Gast). */

/* ---------- Werte ---------- */

/**
 * Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (0 bleibt frei).
 * rest: Lid zu zwischen zwei Blicken, charge/fire: Zielen und Brennen des Blicks, track: Nachführtempo beim Brennen.
 * vapor: Abstand zum Strahl, in dem Schüsse verdampfen (erst ab vaporFrom vom Auge, damit Schüsse von der Seite durchs
 * Auge gehen). knot: Knoten der Nährstränge (Trefferradius, Energie, Brennzeit unter dem Blick, Nachwachsen).
 * cramp: Lid nach durchgebranntem Knoten offen (allein crampSolo), twitch/twitchK: nach abgeschossenem Knoten kurz
 * offen mit wenig Schaden (alter Weg).
 */
const MCORE = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.6,
  rest: [0, 2.4, 2.2, 1.9],
  charge: [0, 1.0, 0.85, 0.8],
  fire: [0, 2.6, 2.4, 3.0],
  track: [0, 75, 90, 105],
  twin: [0, 0, 1, 1], // Doppelblick ab Phase 2
  restY: [0, 150, 160, 215],
  sway: [0, 120, 130, 175],
  swayF: [0, 0.35, 0.4, 0.55],
  fan: [0, 5, 7, 5],
  fanEvery: [0, 1.6, 1.8, 1.9],
  beamW: 12,
  beamDps: 50,
  vapor: 14,
  vaporFrom: 52,
  knot: { r: 16, hp: 40, burn: 0.45, regrow: 9, at: 0.5 },
  cramp: 3.0,
  crampSolo: 5,
  twitch: 1.3,
  twitchK: 0.3,
  egg: { every: 7, n: 3 },
  rain: { every: 3.8, n: 9 },
  ring: { every: 1.6, n: 10 }, // Phase 3: Sporenring, solange der Blick brennt
  whip: { every: 3.4, warn: 0.95, w: 34, dmg: 26, strike: 0.35 }
};

/**
 * Die vier Nährstränge: Ansatz am Körper (dx, dy zur Mitte) und Verankerung unten im Nest (ax, ay).
 * Außen in den Seitenwänden, innen im Boden. Die Knoten sitzen auf halbem Weg (MCORE.knot.at).
 */
const MCORE_STRANDS = [
  { dx: -62, dy: 30, ax: -30, ay: 540 },
  { dx: -32, dy: 50, ax: 290, ay: H + 60 },
  { dx: 32, dy: 50, ax: 670, ay: H + 60 },
  { dx: 62, dy: 30, ax: W + 30, ay: 540 }
];

/* ---------- Kleine Helfer ---------- */

/** Wo Nährstrang v am Körper andockt (wird auch beim Zeichnen in js/render.js gebraucht). */
const veinEnd = (b, v) => ({ x: b.x + MCORE_STRANDS[v.i].dx, y: b.y + MCORE_STRANDS[v.i].dy });

/** Augenmitte in Logikpixeln. */
const mcoreEye = b => ({ x: b.x, y: b.y + BOSS_CFG.mother.eyeDy });

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function mcoreGate(b) {
  if (b.ph == 1) return b.max * MCORE.st2;
  if (b.ph == 2) return b.max * MCORE.st3;
  return 0;
}

/** Sind zwei Piloten im Kampf (dann zählt der Koop-Zug, sonst der Solo-Ersatz)? */
const mcoreDuo = () => G.players.filter(p => alive(p)).length > 1;

/** Brennt der Blick gerade (nicht mehr nur Zielen)? */
const mcoreFiring = b => b.gz && b.gz.ch <= 0 && !b.dying;

/**
 * Strahl des Blicks als Halbgerade vom Auge durch den Zielpunkt. Liefert Ursprung, Richtung (Einheitsvektor) und
 * die Länge bis zum ersten lebenden Knoten, der ihn abschirmt (sonst bis weit hinter den Bildrand), samt Knoten.
 */
function mcoreRay(b) {
  const o = mcoreEye(b),
    dx = b.gz.tx - o.x,
    dy = b.gz.ty - o.y,
    dl = Math.hypot(dx, dy) || 1,
    ux = dx / dl,
    uy = dy / dl;
  let len = 1400,
    knot = null;
  for (const v of b.parts) {
    if (!v.alive) continue;
    const s = (v.x - o.x) * ux + (v.y - o.y) * uy; // Projektion des Knotens auf den Strahl
    if (s <= 0 || s >= len) continue;
    const q = Math.hypot(v.x - o.x - ux * s, v.y - o.y - uy * s); // Abstand des Knotens zum Strahl
    if (q < MCORE.knot.r + MCORE.beamW / 2) {
      len = s;
      knot = v;
    }
  }
  return { ox: o.x, oy: o.y, ux, uy, len, knot };
}

/** Abstand des Punkts (x, y) zum Strahl r und seine Lage darauf (s), oder null hinter dem Ursprung/Ende. */
function mcoreRayDist(r, x, y) {
  const s = (x - r.ox) * r.ux + (y - r.oy) * r.uy;
  if (s <= 0 || s > r.len) return null;
  return { s, q: Math.hypot(x - r.ox - r.ux * s, y - r.oy - r.uy * s) };
}

/** Ist das Auge für Schütze o verwundbar, und mit welchem Faktor? 0 = nein. */
function mcoreEyeK(b, o) {
  if (b.surge > 0) return 0;
  if (b.cramp > 0) return 1; // Krampf: alle, voller Schaden (Solo-Ersatz)
  if (b.gz && mcoreDuo() && o && o.i != b.gz.who) return 1; // Blickfang: nur der Partner des Köders
  if (b.twitch > 0) return diffChip(MCORE.twitchK); // alter Weg: kurz und schwach, × Stufe (js/diff.js)
  return 0;
}

/** Steht das Lid gerade offen (für das Zeichnen des offenen Auges in drawMother)? */
const mcoreLidOpen = b => b.cramp > 0 || b.twitch > 0 || !!b.gz;

/** Dampfwölkchen, wenn ein Schuss im Blick verdampft (auch beim Gast über pfxNet). */
function mcoreSteam(x, y) {
  pfxSmoke(x, y, 2, '#e8ffd0', 4, 0.5, 0.5);
  pfxSparks(x, y, 2, '#fff8c0', -Math.PI / 2, 0.9, 40, 120, 0.3);
}
PFX_NET.mcoreSteam = mcoreSteam;

/* ---------- Anlegen ---------- */

/** Mutterkern anlegen: Lebensenergie, Phase 1, vier Nährstränge mit Knoten. */
function mcoreMk(b) {
  const C = BOSS_CFG.mother,
    K = MCORE.knot;
  b.hp = b.max = C.hp * b.hk;
  b.r = C.bodyR;
  b.ph = 1;
  b.surge = 0;
  b.rest = MCORE.rest[1] + 0.6;
  b.gz = null;
  b.cramp = 0;
  b.twitch = 0;
  b.open = 0;
  b.wh = [];
  b.fanT = 1.2;
  b.eggT = 2;
  b.rainT = 1.5;
  b.whipT = 1;
  b.lock = 1; // nextLock beginnt dann bei Pilot 0
  // Knoten ohne Solo-Abschlag: wer allein hinter einem Knoten lockt und dabei feuert, soll ihn nicht aus Versehen
  // selbst zerschießen (das gäbe nur das schwache Zucken), bevor der Blick ihn durchbrennt
  const kh = K.hp * (1 + lvStep() * 0.35);
  b.parts = MCORE_STRANDS.map((s, i) => ({
    k: 'vein',
    ax: s.ax, // Verankerung im Nest
    ay: s.ay,
    x: s.ax,
    y: s.ay,
    r: K.r,
    hp: kh,
    max: kh,
    alive: 1,
    burn: 0, // Zeit unter dem Blick
    re: 0, // Restzeit bis zum Nachwachsen
    i,
    flash: 0
  }));
}

/* ---------- Pro Bild ---------- */

/** Mutterkern pro Bild: Bewegung, Knoten, Schwelle, Blick, Angriffe je Phase. */
function mcoreUpd(b, dt) {
  const ph = b.ph;
  // Eigene Höhe und Pendel je Phase (updBoss schiebt b.y zu BOSS_CFG.mother.restY, das wird hier überschrieben)
  if (b.yy == null) b.yy = b.y;
  b.yy += (MCORE.restY[ph] - b.yy) * Math.min(1, dt * 1.2);
  b.y = b.yy;
  b.sw = (b.sw || 0) + dt * MCORE.swayF[ph];
  b.x = W / 2 + MCORE.sway[ph] * Math.sin(b.sw);
  mcoreKnots(b, dt);
  b.open = mcoreLidOpen(b) ? 1 : 0;

  // Kreischen an der Schwelle: Panzer zu, keine Angriffe
  if (b.surge > 0) {
    b.surge -= dt;
    return;
  }
  // Offenes Auge (Krampf oder Zucken) läuft ab, der Zeitbalken zeigt die Restzeit
  if (b.cramp > 0) {
    b.cramp -= dt;
    gauge(b, b.cramp);
  } else if (b.twitch > 0) {
    b.twitch -= dt;
    gauge(b, b.twitch);
  }
  mcoreGaze(b, dt);
  mcoreAttacks(b, dt);
  mcoreWhips(b, dt);
}

/** Knoten folgen dem Körper, pochen, wachsen nach; unter dem Blick brennen sie durch. */
function mcoreKnots(b, dt) {
  const K = MCORE.knot;
  for (const v of b.parts) {
    const e = veinEnd(b, v);
    v.x = e.x + (v.ax - e.x) * K.at + Math.sin(b.t * 2 + v.i) * 5;
    v.y = e.y + (v.ay - e.y) * K.at + Math.cos(b.t * 1.7 + v.i) * 5;
    v.burn = Math.max(0, v.burn - dt * 0.6); // kühlt ab, sobald der Blick weiterwandert
    if (!v.alive && v.re > 0) {
      v.re -= dt;
      if (v.re <= 0) {
        v.alive = 1;
        v.hp = v.max;
        v.burn = 0;
        sfx('regrow');
      }
    }
  }
}

/**
 * Laserblick: Nach der Ruhezeit öffnet sich das Lid, der Blick zielt auf den Köder (gestrichelt), brennt dann und
 * folgt ihm langsam. Knoten auf dem Strahl schirmen ab und brennen durch (Krampf). Ab Phase 2 folgt direkt ein zweiter
 * Blick auf den anderen Piloten.
 */
function mcoreGaze(b, dt) {
  const ph = b.ph;
  if (!b.gz) {
    if (b.cramp > 0) return; // im Krampf blickt er nicht
    b.rest -= dt;
    if (b.rest > 0) return;
    mcoreGazeStart(b, 0);
    return;
  }
  const gz = b.gz,
    t = G.players[gz.who] && alive(G.players[gz.who]) ? G.players[gz.who] : target(b.x, b.y),
    sp = gz.ch > 0 ? 170 : MCORE.track[ph],
    d = Math.hypot(t.x - gz.tx, t.y - gz.ty) || 1,
    m = Math.min(d, sp * dt);
  gz.tx += ((t.x - gz.tx) / d) * m;
  gz.ty += ((t.y - gz.ty) / d) * m;
  if (gz.ch > 0) {
    gz.ch -= dt;
    if (gz.ch <= 0) sfx('laser');
    return;
  }
  gz.on -= dt;
  const r = mcoreRay(b);
  // Knoten im Strahl: glüht auf und brennt nach MCORE.knot.burn s durch
  if (r.knot) {
    r.knot.burn += dt * 1.6; // netto +1 je Sekunde (Abkühlen in mcoreKnots)
    r.knot.flash = 0.05;
    if (Math.random() < dt * 10) pfxNet('mcoreSteam', r.knot.x, r.knot.y);
    if (r.knot.burn >= MCORE.knot.burn) {
      r.knot.burnt = 1;
      destroyPart(b, r.knot, null); // partDown löst den Krampf aus
      return;
    }
  }
  // Piloten im Strahl (vor dem abschirmenden Knoten) brennen
  for (const p of G.players) {
    if (!alive(p) || p.inv > 0) continue;
    const h = mcoreRayDist(r, p.x, p.y);
    if (h && h.q < MCORE.beamW) {
      p.energy -= MCORE.beamDps * dt;
      p.hf = 0.1;
      sfx('scrape');
      if (p.energy <= 0) killP(p);
    }
  }
  if (gz.on <= 0) {
    // Doppelblick ab Phase 2: sofort ein zweiter Blick auf den anderen Piloten (Rollen tauschen)
    if (MCORE.twin[ph] && gz.n == 0 && mcoreDuo()) mcoreGazeStart(b, 1);
    else mcoreGazeEnd(b);
  }
}

/** Startet einen Blick (n = 0 erster, 1 zweiter eines Doppelblicks). */
function mcoreGazeStart(b, n) {
  nextLock(b);
  const t = lockTarget(b),
    ph = b.ph;
  b.gz = { who: b.lock, tx: t.x, ty: t.y, ch: MCORE.charge[ph] * (n ? 0.7 : 1), on: MCORE.fire[ph], n };
  sfx(n ? 'charge' : sfxHas('gaze') ? 'gaze' : 'charge');
  if (!n) sfx('open');
}

/** Blick zu Ende: Lid schließt, Ruhezeit bis zum nächsten. */
function mcoreGazeEnd(b) {
  b.gz = null;
  b.rest = MCORE.rest[b.ph];
}

/** Angriffe je Phase: Fächer (bei geschlossenem Lid), Gelege, Sporenregen, Peitschen. */
function mcoreAttacks(b, dt) {
  const ph = b.ph,
    shut = !b.gz && !(b.cramp > 0);
  b.fanT -= dt;
  if (b.fanT <= 0 && shut) {
    b.fanT = MCORE.fanEvery[ph] / Math.min(1.6, G.D);
    const p = target(b.x, b.y),
      n = MCORE.fan[ph],
      a = Math.atan2(p.y - b.y - 60, p.x - b.x);
    for (let j = 0; j < n; j++) eShot(b.x, b.y + 60, a + (j - (n - 1) / 2) * 0.17, ebs());
  }
  if (ph >= 2) {
    b.eggT -= dt;
    if (b.eggT <= 0) {
      b.eggT = MCORE.egg.every;
      mcoreLayEggs(b);
    }
  }
  if (ph >= 3) {
    b.rainT -= dt;
    if (b.rainT <= 0) {
      b.rainT = MCORE.rain.every;
      // Sporenregen quer über das Feld, eine zufällige Lücke bleibt frei
      const gap = (Math.random() * MCORE.rain.n) | 0;
      for (let j = 0; j < MCORE.rain.n; j++)
        if (j != gap) eShot(W * (0.1 + j * 0.1), b.y - 20, Math.PI / 2 + R(-0.12, 0.12), ebs() * 0.8);
    }
    // Solange der Blick brennt, pulsiert ein Sporenring aus dem Körper
    b.ringT = (b.ringT || 0) - dt;
    if (b.ringT <= 0 && mcoreFiring(b)) {
      b.ringT = MCORE.ring.every;
      ring(b.x, b.y, MCORE.ring.n, 110 + lvStep() * 10, b.t);
    }
    b.whipT -= dt;
    if (b.whipT <= 0) {
      b.whipT = MCORE.whip.every;
      const p = target(b.x, H);
      b.wh.push({ x: clamp(p.x, 40, W - 40), t: 0 });
      sfx('warn');
    }
  }
}

/** Ein Gelege: Eier der Brutmutter (js/matron.js) fliegen neben die Piloten und schlüpfen dort zu Larven. */
function mcoreLayEggs(b) {
  const E = MATRON.egg;
  let k = 0;
  const throwAt = (tx, ty) =>
    G.en.push(
      mkE('matronegg', { x: b.x, y: b.y + 40, x0: b.x, y0: b.y + 40, tx: clamp(tx, 70, W - 70), ty: clamp(ty, H * 0.45, H - 60), t: 0, fly: E.fly + k++ * 0.1 })
    );
  for (const p of G.players) if (alive(p) && k < MCORE.egg.n) throwAt(p.x + R(-110, 110), p.y - R(70, 150));
  while (k < MCORE.egg.n) throwAt(R(120, W - 120), R(H * 0.5, H - 90));
  sfx('split');
  pfxNet('burst', b.x, b.y + 40, 0.6, '#e8d8a0');
}

/** Peitschende Ranken: erst die Warnspur, dann schlägt die Ranke senkrecht durchs Feld. */
function mcoreWhips(b, dt) {
  const C = MCORE.whip;
  for (const w of b.wh) {
    const was = w.t;
    w.t += dt;
    if (was < C.warn && w.t >= C.warn) {
      addShake(3);
      sfx('crack');
      pfxNet('burst', w.x, H - 60, 0.5, '#b85a6f');
      for (const p of G.players)
        if (alive(p) && Math.abs(p.x - w.x) < C.w / 2 + 6 && p.y > b.y + 60) hurt(p, C.dmg);
    }
  }
  b.wh = b.wh.filter(w => w.t < C.warn + C.strike);
}

/* ---------- Treffer ---------- */

/** Ein Knoten ist zerstört: durch den Blick = Krampf (voller Schaden), durch Schüsse = kurzes Zucken (alter Weg). */
function mcorePartDown(b, v) {
  v.re = MCORE.knot.regrow;
  v.burn = 0;
  if (b.surge > 0) return;
  if (v.burnt) {
    v.burnt = 0;
    b.cramp = mcoreDuo() ? MCORE.cramp : MCORE.crampSolo;
    b.twitch = 0;
    b.gz = null;
    b.rest = MCORE.rest[b.ph];
    addShake(4);
    sfx('open');
    pfxNet('eyePus', b.x, b.y + BOSS_CFG.mother.eyeDy);
  } else if (!(b.cramp > 0)) b.twitch = MCORE.twitch;
}

/**
 * Spielerschuss bl gegen den Mutterkern. 1 = Schuss verbraucht.
 * Reihenfolge: Kreischen (alles prallt ab), Strahl (verdampft), Auge (Schaden je nach Zustand), Panzer.
 */
function mcoreHit(b, bl) {
  const C = BOSS_CFG.mother,
    e = mcoreEye(b),
    d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
  // Schüsse, die in den brennenden Blick fliegen, verdampfen
  if (mcoreFiring(b)) {
    const h = mcoreRayDist(mcoreRay(b), bl.x, bl.y);
    if (h && h.s > MCORE.vaporFrom && h.q < MCORE.vapor) {
      pfxNet('mcoreSteam', bl.x, bl.y);
      if (Math.random() < 0.3) sfx('sizzle');
      return 1;
    }
  }
  if (d2(e.x, e.y) < C.eyeR ** 2 && mcoreLidOpen(b) && !(b.surge > 0)) {
    const k = mcoreEyeK(b, bl.o);
    if (!k) {
      // Das Auge starrt den Köder an: seine Schüsse verdampfen auf der Hornhaut
      pfxNet('mcoreSteam', bl.x, bl.y);
      if (Math.random() < 0.3) sfx('sizzle');
      return 1;
    }
    mcoreDamage(b, bl.d * k, bl.o);
    sfx('hit', 0, 0, bl.x);
    pfxNet('eyePus', bl.x, bl.y); // Eiter und hin und wieder eine Larve (js/particles.js)
    return 1;
  }
  // Offenes Auge: Schüsse fliegen durch die Öffnung im Panzer weiter
  if (mcoreLidOpen(b) && !(b.surge > 0) && inShotLane(bl, e.x, e.y, C.eyeR)) return 0;
  if (d2(b.x, b.y) < (b.r + 2) ** 2) {
    clink(bl);
    return 1;
  }
  return 0;
}

/** Schaden am Auge: an der Phasenschwelle wird die Energie festgehalten und er kreischt. */
function mcoreDamage(b, dmg, by) {
  const gate = mcoreGate(b);
  b.hp -= dmg;
  b.flash = 0.05;
  if (gate && b.hp <= gate) {
    b.hp = gate;
    mcoreSurge(b);
    return;
  }
  if (b.hp <= 0) bossDie(b, by);
}

/** Phasenwechsel: Lid zu, Blick abgebrochen, Kreischen, Beben; ab Phase 3 wütend. */
function mcoreSurge(b) {
  b.ph++;
  bossSongStage(b.ph); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
  b.surge = MCORE.surge;
  b.gz = null;
  b.cramp = 0;
  b.twitch = 0;
  b.rest = MCORE.rest[b.ph] + 0.4;
  b.eggT = 1.2;
  b.rainT = 1.5;
  b.whipT = 1.8;
  if (b.ph >= 3) b.rage = 1;
  addShake(4);
  sfx('bossRage');
  pfxNet('burst', b.x, b.y, 1.5, '#ff3b6b');
}

/** Verwundbare Stellen für zielsuchende Raketen und den Bot: Knoten und das Auge, wenn es offen ist. */
function mcoreTargets(b, t) {
  if (b.cramp > 0 || b.twitch > 0 || (b.gz && mcoreDuo())) t.push(mcoreEye(b));
}

/* ---------- Zeichnen (ändert keinen Zustand: Schatten und Leuchtüberzüge rufen es mehrfach auf) ---------- */

/** Körper, Stränge und Auge kommen aus drawMother (js/render.js); hier Blick, Knoten-Glut, Peitschen, Fenster. */
function mcoreDraw(b) {
  drawMother(b);
  if (b.dying) return;
  // Knoten unter dem Blick: weißglühend, je länger desto heller
  for (const v of b.parts)
    if (v.alive && v.burn > 0) {
      const k = Math.min(1, v.burn / MCORE.knot.burn);
      gxCircle(lx(v.x), lx(v.y), 4 + k * 4, '#fff2a0', 0.5 + k * 0.4);
      gxGlow(lx(v.x), lx(v.y), 16 + k * 10, '#ffb02e', 0.5 + k * 0.4);
    }
  if (b.gz) mcoreDrawGaze(b);
  // Auge für den Partner offen (Blickfang) oder im Krampf: blinkender Ring um das Auge, auch bei "Klassisch"
  const e = mcoreEye(b),
    weak = b.cramp > 0 || (b.gz && mcoreDuo());
  if (weak && !(b.surge > 0)) {
    const on = ((tt * 6) | 0) % 2,
      R0 = lx(BOSS_CFG.mother.eyeR) + 3;
    const col = b.cramp > 0 ? '#fff2a0' : '#7fffd0';
    gxRing(lx(e.x), lx(e.y), R0 + on, R0 + on, col, 0.95);
    gxRing(lx(e.x), lx(e.y), R0 + 1 + on, R0 + 1 + on, col, 0.7);
    // vier Zacken zeigen nach innen aufs Auge (Ziel), auch ohne Licht deutlich
    for (let j = 0; j < 4; j++) {
      const a = j * (TAU / 4) + tt * 0.8,
        r0 = R0 + 3 + on * 2;
      gxLine(lx(e.x) + Math.cos(a) * r0, lx(e.y) + Math.sin(a) * r0, lx(e.x) + Math.cos(a) * (r0 + 5), lx(e.y) + Math.sin(a) * (r0 + 5), 1.5, col, 0.95);
    }
    gxGlow(lx(e.x), lx(e.y), R0 + 10, b.cramp > 0 ? '#fff2a0' : '#7fffd0', 0.35);
  }
  for (const w of b.wh) mcoreDrawWhip(b, w);
}

/** Blick: beim Zielen gestrichelte rote Linie mit Zielmarke am Köder, dann der grüne Strahl bis zum Schirmknoten. */
function mcoreDrawGaze(b) {
  const r = mcoreRay(b),
    ox = lx(r.ox),
    oy = lx(r.oy),
    L = lx(Math.min(r.len, 1400)),
    ex = ox + r.ux * L,
    ey = oy + r.uy * L;
  if (b.gz.ch > 0) {
    if (((tt * 16) | 0) % 2)
      for (let s = 0; s < L; s += 5)
        gxLine(ox + 0.5 + r.ux * s, oy + 0.5 + r.uy * s, ox + 0.5 + r.ux * (s + 2), oy + 0.5 + r.uy * (s + 2), 1, '#ff3b30');
    gxGlow(ox, oy, 18, '#ff3b30', 0.5);
    const p = G.players[b.gz.who];
    if (p && alive(p)) reticle(p, '#ff3b30');
    return;
  }
  gxLine(ox, oy, ex, ey, 7, '#c6ff5e', 0.6);
  gxLine(ox, oy, ex, ey, 3, '#fff8c0');
  gxGlowLine(ox, oy, ex, ey, 16, '#c6ff5e', 0.7);
  gxGlow(ox, oy, 30, '#fff8c0', 0.7);
  gxHeat(ox, oy, 40, 1.2);
  // Am Schirmknoten spritzt Glut zur Seite
  if (r.knot) {
    gxCircle(ex, ey, 5 + Math.sin(tt * 40), '#fff8c0', 0.9);
    gxGlow(ex, ey, 26, '#ffb02e', 0.8);
  }
}

/** Peitsche: rote Warnspur (blinkend, wird enger), dann ein Fleischstrang, der durchs Feld schlägt. */
function mcoreDrawWhip(b, w) {
  const C = MCORE.whip,
    x = lx(w.x),
    top = lx(b.y + 50),
    bot = lx(H),
    half = lx(C.w / 2);
  if (w.t < C.warn) {
    const k = w.t / C.warn,
      a = ((tt * 12) | 0) % 2 ? 0.55 : 0.3;
    gxRect(x - half, top, half * 2, bot - top, '#ff3b30', a * 0.5);
    gxRect(x - half, top, 1, bot - top, '#ff3b30', 0.8);
    gxRect(x + half - 1, top, 1, bot - top, '#ff3b30', 0.8);
    gxRect(x - 1, top, 2, (bot - top) * k, '#ff8a70', 0.8);
    return;
  }
  // Schlag: dicker Fleischstrang mit dunklem Rand, wackelt aus
  // Die Ranke kommt seitlich unten aus dem Körper (nicht aus dem Auge, damit man sie nicht mit dem Blick verwechselt)
  const k = (w.t - C.warn) / C.strike,
    sway = Math.sin(k * 20) * 3 * (1 - k),
    rx = lx(b.x + (w.x < b.x ? -40 : 40)),
    ry = top + 4,
    mx = (rx + x) / 2 + sway * 2,
    my = ry + (bot - ry) * 0.25;
  for (const [w0, col, a0] of [[9, '#14040a', 1], [6, '#83304a', 1], [2, '#e29a9f', 0.8]]) {
    gxLine(rx, ry, mx, my, w0, col, a0 - k * 0.5);
    gxLine(mx, my, x + sway, bot, w0, col, a0 - k * 0.5);
  }
  gxGlow(x, bot - 10, 24, '#ff5c8a', 0.6 * (1 - k));
}

/* ---------- Anmelden ---------- */

BOSS_EXT.mother = {
  mk: mcoreMk,
  upd: mcoreUpd,
  hit: mcoreHit,
  draw: mcoreDraw,
  targets: mcoreTargets,
  partDown: mcorePartDown
};

/* ---------- Balance-Bot (tools/balance.mjs fragt SEC_EXT[].botGoal und .botDanger) ---------- */

/**
 * Wo kann Pilot p stehen, damit Knoten v zwischen ihm und dem Auge liegt? Punkt auf der Verlängerung Auge → Knoten,
 * mindestens 60 px hinter dem Knoten und im Feld; sonst null.
 */
function mcoreLurePoint(b, v) {
  const e = mcoreEye(b),
    dx = v.x - e.x,
    dy = v.y - e.y;
  if (dy <= 10) return null;
  for (const y of [H - 90, H - 140, H - 190, v.y + 70]) {
    if (y < v.y + 50) continue;
    const x = e.x + (dx * (y - e.y)) / dy;
    if (x > 50 && x < W - 50) return [x, y];
  }
  return null;
}

SEC_EXT.push({
  /** Bot-Ziel im Mutterkern-Kampf: Krampf = unters Auge; Köder lockt den Blick über einen Knoten, Partner flankt. */
  botGoal(p) {
    const b = G.boss;
    if (!b || b.k != 'mother' || b.dying || b.intro > 0) return null;
    const duo = mcoreDuo(),
      e = mcoreEye(b),
      side = p.i ? 1 : -1;
    if (b.cramp > 0 || b.twitch > 0) return [e.x + (duo ? side * 18 : 0), H - 90];
    // Messung ohne Koop-Zug (BAL_NOCOOP=1): nur der alte Weg, also unter den nächsten Knoten und ihn abschießen
    if (window.BAL_NOCOOP) {
      const v = b.parts.filter(q => q.alive).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))[0];
      return v ? [v.x, Math.min(H - 60, v.y + 140)] : [e.x + side * 150, H - 90];
    }
    const bait = b.gz ? b.gz.who == p.i : !duo || p.i == 0;
    if (duo && !bait) {
      // Schütze: unters Auge, aber auf der anderen Seite als der Köder
      const q = G.players[b.gz ? b.gz.who : 0],
        off = q && q.x < e.x ? 22 : -22;
      return [e.x + off, H - 90];
    }
    // Köder (und allein immer): hinter den nächsten lebenden Knoten, dessen Lockpunkt im Feld liegt
    let best = null,
      bd = 1e9;
    for (const v of b.parts) {
      if (!v.alive) continue;
      const lp = mcoreLurePoint(b, v);
      if (!lp) continue;
      const d = Math.abs(lp[0] - p.x) + Math.abs(lp[1] - p.y);
      if (d < bd) {
        bd = d;
        best = lp;
      }
    }
    return best || [e.x + side * 150, H - 90];
  },
  /** Gefahren: Strahl (auch schon beim Zielen) bis zum Schirmknoten, Peitschen-Warnspuren. */
  botDanger(x, y) {
    const b = G.boss;
    if (!b || b.k != 'mother' || b.dying) return 0;
    let d = 0;
    if (b.gz && b.gz.ch <= 0) {
      const h = mcoreRayDist(mcoreRay(b), x, y);
      if (h && h.q < 26) d += (26 - h.q) * 2000;
    }
    for (const w of b.wh) if (Math.abs(x - w.x) < MCORE.whip.w / 2 + 16 && y > b.y + 60) d += 3e5;
    return d;
  }
});
