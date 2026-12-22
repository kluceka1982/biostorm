/* Biostorm · Brutmutter (Mini-Boss des Brutnests, LV 0), ab v0.6.9 "Brutzyklus"
   Vorher kannte sie nur ein Muster (oben schwingen, Brutsäcke im Takt, Larven, Zielschuss). Jetzt kämpft sie in drei
   Phasen nach Energie:
   1. Brüten (über MATRON.st2 der Energie): wie bisher. Sie schwingt oben hin und her, die Brutsäcke sitzen dicht an
      ihren Flanken und leuchten im Takt, aus dem geschlossenen Maul speit sie Larven, dazu Zielschüsse.
   2. Netz (bis MATRON.st3): Sie schiebt die Brutsäcke an Fangarmen weit nach außen, die Säcke pendeln. Sie spinnt
      klebrige Netzfäden quer übers Feld (bremsen, die eigenen Schüsse brennen Löcher hinein) und wirft Eiergelege
      in die untere Feldhälfte, die nach kurzer Zeit zu Larven schlüpfen, wenn man sie nicht abschießt.
   3. Raserei: Die Säcke sitzen wieder am Leib, der Takt wird schneller. Sie duckt sich, ein roter Schatten markiert
      die Stelle unter dem Schiff, dann springt sie dorthin (Einschlag schadet), bleibt kurz im Boden stecken (die
      Säcke glühen sofort auf: der beste Moment für den Zangengriff) und klettert zurück.
   An jeder Schwelle wird die Energie festgehalten, sie kreischt (unverwundbar) und das offene Maul schließt sich:
   Man überspringt keine Phase.
   Koop-Zug bleibt der Zangengriff (js/coop.js): beide Brutsäcke im Leuchten treffen (zu zweit von verschiedenen
   Piloten) → Maul weit auf, nur dann nimmt sie vollen Schaden. Ohne den Zug splittert der Chitinpanzer nur langsam
   (MATRON.chip): Sie ist so schaffbar, aber sehr zäh. Allein leuchten die Säcke länger und die Arme greifen weniger weit.
   Alles liegt im Gegner-Datensatz e (läuft über G.en auch beim Gast): st Phase, sh Kreischen, arm Armlänge, sw
   Pendelwinkel, jp/jt Sprungzustand, jx/jy Ziel; Netzfäden in G.mweb. Eier sind eigene kleine Gegner ('matronegg').
   Globale Namen mit matron/MATRON_. Haken: SEC_EXT (unten), js/coop.js (Takt und Treffer der Brutsäcke über
   matronSac/matronHit/matronBeat), tools/balance.mjs (Ziel des Bots über matronBotGoal, Gefahren über botDanger). */

/* ---------- Werte ---------- */

/**
 * Phasen und Angriffe. Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen je Phase (Index = Phase 1–3).
 * st2/st3: Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt. shriek: Kreischen beim Wechsel (unverwundbar).
 * sway/swaySp: Schwingweite und -tempo oben. aimEvery/aimN: Zielschuss-Takt und Kugeln. beat: Dunkel- und
 * Anschwellzeit der Brutsäcke (Leuchtdauer aus COOP_MINI.mother). chip: Schadensanteil auf dem Chitinpanzer
 * (der zähe Weg ohne Koop-Zug).
 * arm: Fangarme der Phase 2 (Länge zu zweit/allein, Absenkung der Säcke, Pendelhub, Trefferradius eines Sacks).
 * egg: Gelege (Abstand, Eier je Wurf, Flugzeit, Zeit bis zum Schlüpfen, Larven je Ei).
 * web: Netzfäden (Abstand, höchstens gleichzeitig, Spinnzeit, Sinkgeschwindigkeit, halbe Dicke, Bremsfaktor,
 * halbe Breite eines Brandlochs).
 * jump: Sprung der Phase 3 (Abstand, Ducken, Flug, Steckenbleiben, Zurückklettern, Einschlagradius/-schaden,
 * erlaubte Höhe des Landepunkts).
 */
const MATRON = {
  st2: 0.6,
  st3: 0.25,
  shriek: 1.4,
  y: 150,
  sway: [0, 180, 150, 200],
  swaySp: [0, 0.4, 0.5, 0.65],
  aimEvery: [0, 2.4, 2.6, 1.9],
  aimN: [0, 3, 3, 5],
  larvaEvery: 6,
  beat: [null, { dark: 1.8, swell: 0.7 }, { dark: 1.5, swell: 0.7 }, { dark: 1.1, swell: 0.5 }],
  chip: 0.12,
  arm: { duo: 118, solo: 88, drop: 44, swing: 16, sacR: 17 },
  egg: { every: 5, n: 3, fly: 0.8, hatch: 3.6, larvae: 2 },
  web: { every: 7, max: 2, spin: 0.6, drift: 32, half: 9, slow: 0.35, hole: 24 },
  jump: { every: 4.2, crouch: 0.9, leap: 0.75, stuck: 1.8, climb: 1.1, r: 78, dmg: 28, yMin: 300, yMax: 500 }
};

// Ei der Brutmutter: kleiner Gegner ohne Belohnung, feste Energie (wird nicht mit der Balance skaliert)
ENEMY.matronegg = { r: 9, hp: 3, val: 1, pts: 40, drop: 0, fixedHp: true };

/* ---------- Kleine Helfer ---------- */

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function matronGate(e) {
  if (e.st == 1) return e.max * MATRON.st2;
  if (e.st == 2) return e.max * MATRON.st3;
  return 0;
}

/** Ziel-Armlänge der Phase 2 (zu zweit weiter auseinander als allein). */
const matronArmGoal = () => (coopDuo() ? MATRON.arm.duo : MATRON.arm.solo);

/** Ist sie gerade in der Luft (Sprung) oder beim Kreischen? Dann prallt alles ab. */
const matronShielded = e => e.sh > 0 || e.jp == 'leap';

/**
 * Lage des Brutsacks s (0 = links, 1 = rechts) in Logikpixeln. Phase 1 und 3: dicht an der Flanke (sacX aus
 * COOP_MINI.mother). Phase 2: am Ende eines Fangarms (e.arm), abgesenkt und pendelnd (Winkel e.sw).
 * Wird auch von js/coop.js (Treffer, Zeichnen, Schwarmnadeln) und vom Bot benutzt.
 */
function matronSac(e, s) {
  const side = s ? 1 : -1,
    base = COOP_MINI.mother.sacX,
    arm = e.arm || base,
    A = MATRON.arm,
    k = clamp((arm - base) / (A.solo - base), 0, 1); // 0 = am Leib, 1 = Arm ausgefahren
  const swing = Math.sin((e.sw || 0) + s * 1.7) * A.swing * k;
  return { x: e.x + side * arm + swing * 0.5, y: e.y + 6 + A.drop * k + swing };
}

/**
 * Taktzeiten der Brutsäcke für js/coop.js (coopUpdMother): Dunkel- und Anschwellzeit je Phase, der Rest aus
 * COOP_MINI.mother.
 */
function matronBeat(e) {
  const C = COOP_MINI.mother,
    B = MATRON.beat[e.st || 1];
  return { fade: C.fade, dark: B.dark, swell: B.swell };
}

/** Neue Sprungphase setzen. */
function matronJump(e, jp) {
  e.jp = jp;
  e.jt = 0;
}

/* ---------- Erscheinen ---------- */

/** Mini-Boss des Brutnests anlegen (aus spawnMini über SEC_EXT). */
function matronSpawn() {
  G.en.push(mkE('mother', { x: W / 2, y: -60, ty: MATRON.y, t: 0, open: 0, mini: 1, max: 0, st: 1, sh: 0, arm: 0, sw: 0, jp: 'top', jt: 0 }));
  G.mweb = [];
  return true;
}

/* ---------- Bewegung (aus sectorUpdEnemy über SEC_EXT.upd) ---------- */

/** Ein Bild der Brutmutter. Takt und Maul rechnet vorher coopUpdMother (js/coop.js). */
function matronUpd(e, dt) {
  if (!e.st) Object.assign(e, { st: 1, sh: 0, arm: 0, sw: 0, jp: 'top', jt: 0 });
  if (!e.arm) e.arm = COOP_MINI.mother.sacX;
  e.t += dt;
  e.open = Math.max(0, e.open - dt);

  // Phasenschwelle erreicht (z. B. durch den Panzer)? Festhalten und kreischen
  const gate = matronGate(e);
  if (gate && e.hp <= gate && !(e.sh > 0)) matronShriek(e, gate);

  // Arme: in Phase 2 ausfahren, sonst einziehen
  const armGoal = e.st == 2 ? matronArmGoal() : COOP_MINI.mother.sacX;
  e.arm += (armGoal - e.arm) * Math.min(1, dt * 2.5);
  // Der Trefferkörper reicht bis zu den Säcken: liegende Kapsel ±hx, etwas tiefer (wie beim Leitrochen)
  const ext = e.arm - COOP_MINI.mother.sacX;
  e.hx = Math.max(0, ext - 4);
  e.hy = ext > 4 ? 18 : 0;
  // Pendeln der Säcke: erstarrt, solange sie anschwellen oder leuchten (das Zeichen, wie bisher das Innehalten)
  const still = e.bph == 'swell' || e.bph == 'lit';
  if (!still) e.sw += dt * 1.6;

  if (e.sh > 0) {
    // Kreischen: zittern, nichts sonst
    e.sh -= dt;
    e.x += Math.sin(e.t * 50) * 1.4;
    return true;
  }
  if (e.st == 3 && e.jp != 'top') return matronJumpUpd(e, dt), true;

  // Oben schwingen (beim Anschwellen und Leuchten hält sie inne)
  const st = e.st;
  e.y += (e.ty - e.y) * Math.min(1, dt * 1.5);
  if (!still) e.x += (W / 2 + Math.sin(e.t * MATRON.swaySp[st]) * MATRON.sway[st] - e.x) * Math.min(1, dt * 2);
  if (still || e.open > 0) return true;

  // Angriffe je Phase
  e.aimT = (e.aimT || 0) + dt;
  if (e.aimT >= MATRON.aimEvery[st]) {
    e.aimT = 0;
    waveAim(e, st == 3 ? 0.22 : 0.3, MATRON.aimN[st]);
  }
  if (st == 1) {
    // Larven aus dem geschlossenen Maul (wie bisher)
    e.larvaT = (e.larvaT || 0) + dt;
    if (e.larvaT >= MATRON.larvaEvery) {
      e.larvaT = 0;
      matronLarvae(e.x, e.y + 20, 3);
    }
  } else if (st == 2) {
    e.eggT = (e.eggT || 0) + dt;
    if (e.eggT >= MATRON.egg.every) {
      e.eggT = 0;
      matronLayEggs(e);
    }
    e.webT = (e.webT || 0) + dt;
    if (e.webT >= MATRON.web.every && G.mweb.length < MATRON.web.max) {
      e.webT = 0;
      matronSpin(e);
    }
  } else if (st == 3) {
    e.jumpT = (e.jumpT || 0) + dt;
    if (e.jumpT >= MATRON.jump.every) {
      e.jumpT = 0;
      matronCrouch(e);
    }
  }
  return true;
}

/** Phasenschwelle: Energie festhalten, Maul zu, kreischen; danach beginnt die nächste Phase. */
function matronShriek(e, gate) {
  e.hp = gate;
  e.st = Math.min(3, e.st + 1);
  e.sh = MATRON.shriek;
  e.open = e.wide = 0;
  e.sacRest = MATRON.shriek + 0.4; // Säcke bleiben dunkel, bis sie sich gefangen hat
  e.aimT = e.eggT = e.jumpT = 0;
  e.webT = MATRON.web.every - 1.5; // das erste Netz kommt bald
  matronJump(e, 'top');
  sfx(e.st == 2 ? 'bossRage' : 'bossRoar');
  pfxNet('burst', e.x, e.y, 1.4, e.st == 2 ? '#ffb05a' : '#ff3b30');
  pfxNet('larvae', e.x, e.y + 10, 6, Math.PI / 2, 1.4);
  addShake(4);
}

/** n Larven aus dem Maul bei (x, y). */
function matronLarvae(x, y, n) {
  sfx('split');
  for (let j = 0; j < n; j++) G.en.push(mkE('larva', { x, y, vx: R(-80, 80), vy: R(40, 90), t: 0 }));
}

/* ---------- Phase 2: Gelege und Netzfäden ---------- */

/** Wirft ein Gelege: ein Ei in die Nähe jedes Piloten, der Rest verstreut in der unteren Feldhälfte. */
function matronLayEggs(e) {
  const E = MATRON.egg;
  let k = 0;
  const throwAt = (tx, ty) =>
    G.en.push(
      mkE('matronegg', { x: e.x, y: e.y + 20, x0: e.x, y0: e.y + 20, tx: clamp(tx, 70, W - 70), ty: clamp(ty, H * 0.45, H - 60), t: 0, fly: E.fly + k++ * 0.1 })
    );
  for (const p of G.players) if (alive(p) && k < E.n) throwAt(p.x + R(-70, 70), p.y - R(60, 140));
  while (k < E.n) throwAt(R(120, W - 120), R(H * 0.5, H - 90));
  sfx('split');
  pfxNet('burst', e.x, e.y + 20, 0.6, '#e8d8a0');
}

/** Ein Ei: fliegt im Bogen, liegt dann am Boden (scrollt mit) und schlüpft nach hatch s zu Larven. */
function matronEggUpd(e, dt) {
  const E = MATRON.egg;
  e.t += dt;
  if (e.t < e.fly) {
    const k = e.t / e.fly;
    e.x = e.x0 + (e.tx - e.x0) * k;
    e.y = e.y0 + (e.ty - e.y0) * k - Math.sin(k * Math.PI) * 60;
    return true;
  }
  if (!e.land) {
    e.land = 1;
    e.x = e.tx;
    e.y = e.ty;
    pfxNet('burst', e.x, e.y, 0.35, '#c8b880');
  }
  e.y += G.sv * dt;
  if (e.t >= e.fly + E.hatch) {
    // Schlüpfen: die Schale platzt, Larven kriechen heraus (ohne Belohnung)
    e.dead = 1;
    explode(e.x, e.y, 8, '#e8d8a0', 0);
    matronLarvae(e.x, e.y, E.larvae);
  }
  if (e.y > H + 30) e.dead = 1;
  return true;
}

/** Spinnt einen Netzfaden: von ihr aus wächst er in spin s zu beiden Wänden. */
function matronSpin(e) {
  G.mweb.push({ y: e.y + 70, cx: e.x, sp: 0, h: [] });
  sfx('flutter');
}

/** Liegt x in einem Brandloch des Fadens w? */
const matronInHole = (w, x, pad = 0) => w.h.some(([a, b]) => x > a - pad && x < b + pad);

/** Fäden wachsen, sinken und brennen dort durch, wo eigene Schüsse sie kreuzen (aus sectorUpdate über SEC_EXT). */
function matronUpdate(dt) {
  if (!G.mweb) return;
  const Wb = MATRON.web;
  for (const w of G.mweb) {
    w.sp = Math.min(1, w.sp + dt / Wb.spin);
    w.y += Wb.drift * dt;
    if (w.sp < 1) continue;
    for (const b of G.pb) {
      if (b.dead) continue;
      const py = b.y - b.vy * dt; // Lage im letzten Bild: hat der Schuss den Faden gerade gekreuzt?
      if ((py - w.y) * (b.y - w.y) > 0 || matronInHole(w, b.x)) continue;
      matronBurn(w, b.x);
    }
  }
  G.mweb = G.mweb.filter(w => w.y < H + 20);
}

/** Brennt ein Loch der Breite 2 × hole bei x in den Faden w (verschmilzt mit Nachbarlöchern). */
function matronBurn(w, x) {
  const hw = MATRON.web.hole;
  let a = x - hw,
    b = x + hw;
  w.h = w.h.filter(([p, q]) => {
    if (q < a || p > b) return true;
    a = Math.min(a, p);
    b = Math.max(b, q);
    return false;
  });
  w.h.push([a, b]);
  // Glimmende Fadenenden und ein Zischen (gedrosselt, Dauerfeuer brennt viele Löcher)
  pfxNet('sparks', x, w.y, 6, '#ffd08a', -Math.PI / 2, 1.4, 40, 120, 0.4);
  if (!(G.t < (G.mwebSnd || 0))) {
    G.mwebSnd = G.t + 0.15;
    sfx('sizzle');
  }
}

/** Netzfäden bremsen Piloten, die darin hängen (aus sectorPost über SEC_EXT.post). */
function matronPost(p) {
  if (!G.mweb) return;
  const Wb = MATRON.web;
  for (const w of G.mweb)
    if (w.sp >= 1 && Math.abs(p.y - w.y) < Wb.half && !matronInHole(w, p.x, -6)) {
      p.x = p.ox + (p.x - p.ox) * Wb.slow;
      p.y = p.oy + (p.y - p.oy) * Wb.slow;
    }
}

/* ---------- Phase 3: Sprung ---------- */

/** Ducken: Ziel unter dem nächsten Piloten festlegen (mit etwas Vorhalt), Säcke bleiben dunkel. */
function matronCrouch(e) {
  const J = MATRON.jump,
    p = target(e.x, e.y);
  e.jx = clamp(p.x + (p.x - (p.ox ?? p.x)) * 12, 90, W - 90);
  e.jy = clamp(p.y, J.yMin, J.yMax);
  e.j0x = e.x;
  e.j0y = e.y;
  e.sacRest = J.crouch + J.leap; // in der Luft leuchtet nichts
  matronJump(e, 'crouch');
  sfx('warn');
}

/** Sprungablauf: ducken → fliegen → stecken → zurückklettern. */
function matronJumpUpd(e, dt) {
  const J = MATRON.jump;
  e.jt += dt;
  switch (e.jp) {
    case 'crouch':
      e.x += Math.sin(e.t * 60) * 0.8; // spannt die Beine
      if (e.jt > J.crouch) {
        matronJump(e, 'leap');
        sfx('flutter');
      }
      break;
    case 'leap': {
      const k = Math.min(1, e.jt / J.leap),
        s = k * k * (3 - 2 * k);
      e.x = e.j0x + (e.jx - e.j0x) * s;
      e.y = e.j0y + (e.jy - e.j0y) * s;
      if (k >= 1) matronLand(e);
      break;
    }
    case 'stuck':
      if (e.jt > J.stuck && !(e.open > 0)) {
        matronJump(e, 'climb');
        e.j0x = e.x;
        e.j0y = e.y;
      }
      break;
    case 'climb': {
      const k = Math.min(1, e.jt / J.climb),
        s = k * k * (3 - 2 * k);
      e.x = e.j0x + (W / 2 - e.j0x) * s;
      e.y = e.j0y + (e.ty - e.j0y) * s;
      if (k >= 1) {
        matronJump(e, 'top');
        e.t = 0; // Schwingen beginnt wieder in der Mitte
      }
      break;
    }
  }
}

/** Landung: Einschlag schadet, Larven spritzen; die Säcke schwellen sofort an (Fenster für den Zangengriff). */
function matronLand(e) {
  const J = MATRON.jump;
  matronJump(e, 'stuck');
  for (const p of G.players) if (alive(p) && Math.hypot(p.x - e.x, p.y - e.y) < J.r) hurt(p, J.dmg);
  sfx('bossLand');
  pfxNet('burst', e.x, e.y + 10, 1.2, '#b85a6f');
  pfxNet('larvae', e.x, e.y + 10, 6, -Math.PI / 2, 2.2);
  addShake(3);
  // Takt so stellen, dass die Säcke gleich anschwellen und leuchten, solange sie feststeckt
  const T = matronBeat(e);
  e.sacRest = 0;
  e.bt = T.fade + T.dark - 0.05;
  e.ldT = G.t; // Zeitpunkt der Landung (für den Staubring beim Zeichnen)
}

/* ---------- Treffer (aus coopHit, js/coop.js) ---------- */

/**
 * Schuss bl trifft die Brutmutter. Rückgabe wie coopHit: false = Schaden zählt normal (offenes Maul),
 * true = Schuss verbraucht (Panzer, Fangarm, Brutsack im Takt, in der Luft).
 * Die Phasenschwelle wird hier schon vor dem Schaden geprüft, damit ein Schuss nie durch zwei Phasen fällt.
 */
function matronHit(e, bl) {
  if (matronShielded(e)) return clink(bl), true;
  const gate = matronGate(e);
  if (e.open > 0) {
    const dmg = bl.d * (e.dmgK || 1);
    if (gate && e.hp - dmg <= gate) {
      countHit(bl);
      matronShriek(e, gate);
      return true;
    }
    return false;
  }
  // Brutsäcke: Takt und Zangengriff (js/coop.js). Schüsse kommen von unten: Alles in der Spalte unter einem Sack
  // (bis knapp darüber) trifft ihn, sonst finge der Leib die Schüsse ab, bevor sie den Sack erreichen.
  if (!(e.sacRest > 0))
    for (let s = 0; s < 2; s++) {
      const P = matronSac(e, s),
        reach = MATRON.arm.sacR + (bl.r || 4);
      if (Math.abs(bl.x - P.x) < reach && bl.y > P.y - reach) return coopSacHit(e, s, bl), true;
    }
  // Leib: Chitinpanzer splittert nur (zäher Weg ohne Koop-Zug)
  if (Math.abs(bl.x - e.x) < e.r * 0.8) {
    const dmg = bl.d * MATRON.chip * (coopDuo() ? COOP_OLD : 1);
    pfxNet('clink', bl.x, bl.y);
    if (!(G.t < (e.chipSnd || 0))) {
      e.chipSnd = G.t + 0.12;
      sfx('clink', 0, 0, bl.x);
    }
    countHit(bl);
    if (gate && e.hp - dmg <= gate) matronShriek(e, gate);
    else {
      e.hp -= dmg;
      if (e.hp <= 0) killE(e, bl.o);
    }
    return true;
  }
  // Fangarm oder Brutmembran zwischen Leib und Sack
  clink(bl);
  return true;
}

/* ---------- Zeichnen (aus drawSectorEnemy über SEC_EXT.draw) ---------- */

/** Brutmutter mit Fangarmen, Phasen-Optik und Sprung. */
function matronDraw(e) {
  const x = lx(e.x),
    y = lx(e.y),
    fl = e.flash > 0,
    st = e.st || 1,
    open = e.open > 0,
    S = nestSpr(open ? 'en_motherOpen' : 'en_mother');
  if (open) gxGlow(x, y + 10, 22, '#ff3b30', 0.7);
  // Phase 3: rohes Fleisch glüht unter dem rissigen Panzer
  if (st == 3) gxGlow(x, y, 30 + Math.sin(tt * 8) * 4, '#ff3b30', 0.4);
  matronDrawArms(e, x, y);
  // Sprung: in der Luft größer, mit Schatten am Boden unter ihr
  let k = 1;
  if (e.jp == 'leap') k = 1 + Math.sin(Math.min(1, e.jt / MATRON.jump.leap) * Math.PI) * 0.35;
  if (e.jp == 'crouch') k = 1 - 0.06 * Math.min(1, e.jt / 0.3);
  if (k != 1) {
    const w = S.w * k,
      h = S.h * k * (e.jp == 'crouch' ? 0.94 : 1);
    gxImg(S.img, x - w / 2, y - h / 2 + (e.jp == 'crouch' ? 3 : 0), { w, h });
    if (fl && ((tt * 30) | 0) % 2) gxImg(S.wh, x - w / 2, y - h / 2, { w, h, a: 0.65 });
  } else spr(S, e.x, e.y, { sh: 8, fl });
  if (e.sh > 0) {
    // Kreischen: Schallringe und abplatzende Chitinsplitter
    const f = 1 - e.sh / MATRON.shriek;
    for (let j = 0; j < 3; j++) {
      const r = 20 + ((f * 3 + j / 3) % 1) * 40;
      gxRing(x, y + 8, r, r * 0.7, '#ffd0c0', 0.5 * (1 - ((f * 3 + j / 3) % 1)));
    }
  }
  if (st == 3) matronDrawCracks(x, y);
  if (e.jp == 'stuck') {
    // Feststecken: Beine im Boden, Staubring der Landung
    const f = clamp((G.t - (e.ldT || 0)) / 0.6, 0, 1);
    if (f < 1) gxRing(x, y + 14, 20 + f * 50, (20 + f * 50) * 0.5, '#e0b0a0', 0.8 * (1 - f));
  }
  return true;
}

/** Risse im Chitinpanzer der Phase 3: glühende Fugen, die im Herzschlag pulsieren. Ändert keinen Zustand. */
function matronDrawCracks(x, y) {
  const a = 0.6 + 0.3 * Math.sin(tt * 8);
  const lines = [
    [-14, -12, -6, -4, -9, 4],
    [12, -14, 7, -6, 11, 2],
    [-2, -18, 1, -10, -3, -3]
  ];
  for (const L of lines)
    for (let j = 0; j < L.length - 2; j += 2) {
      gxLine(x + L[j], y + L[j + 1], x + L[j + 2], y + L[j + 3], 1.5, '#ffb05a', a);
      gxGlowLine(x + L[j], y + L[j + 1], x + L[j + 2], y + L[j + 3], 2, '#ff3b30', a * 0.5);
    }
}

/**
 * Fangarme der Phase 2: fleischige Stränge mit dunklem Rand vom Leib zu den Brutsäcken, dazwischen eine dünne,
 * feuchte Brutmembran (sie fängt Schüsse ab). Nur feste Linien, damit es auch bei Grafik "Klassisch" trägt.
 */
function matronDrawArms(e, x, y) {
  const ext = (e.arm || 0) - COOP_MINI.mother.sacX;
  if (ext < 4) return;
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1,
      P = matronSac(e, s),
      sx = lx(P.x),
      sy = lx(P.y),
      rx = x + side * 10,
      ry = y + 6,
      // Knie des Arms: etwas höher als die Verbindungslinie, damit er wie ein Gelenkarm hängt
      kx = (rx + sx) / 2 + Math.sin(tt * 2 + s) * 1.5,
      ky = Math.min(ry, sy) - 4;
    // Membran: drei dünne Fäden vom Leib zum Arm
    for (let j = 1; j <= 3; j++) {
      const f = j / 4;
      gxLine(x + side * 6, y + 12 + j * 3, kx + (sx - kx) * f, ky + (sy - ky) * f, 0.6, '#d8a0a8', 0.45);
    }
    gxLine(rx, ry, kx, ky, 4, '#14040a');
    gxLine(kx, ky, sx, sy, 3.5, '#14040a');
    gxLine(rx, ry, kx, ky, 2.5, '#8a2a3a');
    gxLine(kx, ky, sx, sy, 2, '#a83a4a');
    gxLine(rx, ry - 0.5, kx, ky - 0.5, 0.6, '#e08890', 0.8); // nasser Glanz
    gxCircle(kx, ky, 2, '#5a1a2a');
  }
}

/** Unter allem (aus drawSectorBelow): Netzfäden und der Schatten des Sprungziels. */
function matronBelow() {
  if (G.mweb) for (const w of G.mweb) matronDrawWeb(w);
  for (const e of G.en) {
    if (e.k != 'mother' || e.dead || (e.jp != 'crouch' && e.jp != 'leap')) continue;
    // Landepunkt: dunkler Schatten wächst, roter Ring blinkt (auch bei "Klassisch" klar zu sehen)
    const J = MATRON.jump,
      k = e.jp == 'crouch' ? e.jt / (J.crouch + J.leap) : (J.crouch + e.jt) / (J.crouch + J.leap),
      x = lx(e.jx),
      y = lx(e.jy),
      r = lx(J.r);
    gxCircle(x, y, r * (0.35 + 0.65 * k), '#0a0206', 0.35 + 0.45 * k);
    const blink = ((tt * (6 + k * 10)) | 0) % 2;
    // Doppelter Außenring (dick genug für Grafik "Klassisch"), innen ein Ring, der sich mit dem Flug zusammenzieht
    gxRing(x, y, r, r * 0.85, '#ff3b30', blink ? 1 : 0.55);
    gxRing(x, y, r - 1, r * 0.85 - 1, '#ff3b30', blink ? 0.8 : 0.4);
    gxRing(x, y, r * (1 - 0.6 * k), r * 0.85 * (1 - 0.6 * k), '#ffb0a0', 0.5 + 0.4 * k);
    gxGlow(x, y, r * 0.8, '#ff3b30', 0.25 * k);
  }
}

/** Ein Netzfaden: wächst von der Brutmutter zu den Wänden, mit Tautropfen; Brandlöcher haben glimmende Enden. */
function matronDrawWeb(w) {
  const y = lx(w.y),
    x0 = lx(Math.max(0, w.cx - w.cx * w.sp)),
    x1 = lx(Math.min(W, w.cx + (W - w.cx) * w.sp)),
    step = 6;
  // Faden in kurzen Stücken (leicht durchhängend), Löcher auslassen
  for (let x = x0; x < x1; x += step) {
    const a = x,
      b = Math.min(x1, x + step),
      la = a * 2,
      lb = b * 2; // Logikpixel
    if (matronInHole(w, la) || matronInHole(w, lb)) continue;
    const sag = q => Math.sin((q / LW) * Math.PI) * 4 + Math.sin(q * 0.15 + tt * 2) * 0.6;
    // Zwei Stränge mit Querfäden im Zickzack: ein klebriges Band, das man gut sieht
    gxLine(a, y + sag(a) - 1.5, b, y + sag(b) - 1.5, 1, '#e4ecd4', 0.9);
    gxLine(a, y + sag(a) + 1.5, b, y + sag(b) + 1.5, 1, '#c8d4b8', 0.8);
    gxLine(a, y + sag(a) - 1.5, b, y + sag(b) + 1.5, 0.5, '#b8c4a8', 0.6);
    if (((a * 7) | 0) % 5 == 0) gxCircle(a, y + sag(a) + 2, 1, '#f4fff0', 0.9); // Tautropfen
  }
  // Glimmende Enden der Löcher
  for (const [a, b] of w.h)
    for (const q of [a, b]) {
      const qx = lx(q);
      if (qx < x0 || qx > x1) continue;
      gxCircle(qx, y + Math.sin((qx / LW) * Math.PI) * 4, 1.2, '#ffb05a', 0.9);
      gxGlow(qx, y + Math.sin((qx / LW) * Math.PI) * 4, 5, '#ff8a3a', 0.5);
    }
}

/**
 * Ei der Brutmutter: im Flug größer, am Boden ein bleiches, geädertes Ei, das immer schneller pocht, je näher das
 * Schlüpfen ist; kurz davor zeigt sich ein roter Spalt. Feste Formen, damit es auch bei "Klassisch" trägt.
 */
function matronEggDraw(e) {
  const x = lx(e.x),
    y = lx(e.y),
    E = MATRON.egg,
    fly = e.t < e.fly,
    k = fly ? 0 : clamp((e.t - e.fly) / E.hatch, 0, 1),
    beat = Math.max(0, Math.sin(tt * (4 + k * 16))) * k,
    sc = fly ? 1 + Math.sin((e.t / e.fly) * Math.PI) * 0.5 : 1,
    r = (5.2 + beat * 1) * sc;
  if (!fly) gxCircle(x + 1, y + 2, r, '#0a0206', 0.5); // Schatten am Boden
  gxCircle(x, y, r + 0.8, '#2a1a10');
  gxCircle(x, y, r, e.flash > 0 ? '#ffffff' : '#d8c890');
  gxCircle(x - r * 0.3, y - r * 0.3, r * 0.4, '#f4ecd0', 0.8);
  // Adern
  gxLine(x - r * 0.6, y + r * 0.2, x + r * 0.1, y - r * 0.5, 0.5, '#8a3a3a', 0.8);
  gxLine(x + r * 0.5, y + r * 0.4, x, y - r * 0.1, 0.5, '#8a3a3a', 0.8);
  if (k > 0.6) {
    // Kurz vor dem Schlüpfen: roter Spalt und Glühen
    gxLine(x - r * 0.5, y, x + r * 0.5, y + r * 0.2, 0.8, '#ff3b30', 0.9);
    gxGlow(x, y, 7, '#ff3b30', 0.4 * beat + 0.2);
  }
  return true;
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/** Gefahr an (x, y) für den Bot: Landepunkt des Sprungs, Netzfäden (leicht, er soll Löcher nutzen). */
function matronBotDanger(x, y) {
  let d = 0;
  for (const e of G.en)
    if (e.k == 'mother' && !e.dead && (e.jp == 'crouch' || e.jp == 'leap') && Math.hypot(x - e.jx, y - e.jy) < MATRON.jump.r + 26) d += 4e5;
  if (G.mweb) for (const w of G.mweb) if (w.sp >= 1 && Math.abs(y - w.y) < MATRON.web.half + 14 && !matronInHole(w, x)) d += 3e4;
  return d;
}

/** Ziel des Bots: unter einen Brutsack (zu zweit je einer, allein erst links, nach dem Treffer im Leuchten rechts). */
function matronBotGoal(m, p, duo, low) {
  if (m.open > 0) return [m.x + (duo ? (p.i ? 18 : -18) : 0), m.jp == 'stuck' ? Math.min(low, m.y + 120) : low]; // ins offene Maul
  if (m.sacRest > 0 || matronShielded(m) || m.jp == 'crouch') return null;
  const C = COOP_MINI.mother,
    need = duo ? C.need : C.needSolo,
    s = duo ? p.i : m.bph == 'lit' && m.bhit && m.bhit[0] >= need ? 1 : 0,
    P = matronSac(m, s);
  // Steckt sie unten fest, nicht in sie hineinfliegen: knapp unterhalb ihres Leibs bleiben
  return [P.x, m.jp == 'stuck' ? Math.min(low, m.y + 120) : low];
}

/* ---------- Anmeldung im Sektor-System ---------- */

SEC_EXT.push({
  /** Mini-Boss des Brutnests erzeugen. */
  mini: th => th == 'bio' && matronSpawn(),
  upd(e, dt) {
    if (e.k == 'mother') return matronUpd(e, dt);
    if (e.k == 'matronegg') return matronEggUpd(e, dt);
    return false;
  },
  draw(e) {
    if (e.k == 'mother') return matronDraw(e);
    if (e.k == 'matronegg') return matronEggDraw(e);
    return false;
  },
  update: matronUpdate,
  post: matronPost,
  below: matronBelow,
  reset: () => (G.mweb = []),
  botDanger: matronBotDanger
});
