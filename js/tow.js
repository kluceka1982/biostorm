/* Biostorm · Abschleppkreuzer (Mini-Boss des Schiffsfriedhofs, LV 5), ab v0.6.10 in eigener Datei
   Vorher warf er nur seinen Haken (bis v0.6.7 in js/grave.js). Jetzt kämpft er in drei Phasen (Phil: Variante
   "Abrissbirne"):
   1. Haken (über TOW.st2 der Energie): pendelt oben über einem Piloten, zielt mit Vorhalt, wirft den Haken an der
      Kette, der im Flug nachlenkt. Ab TOW_CFG.twin der Energie zwei Haken zugleich (Doppelwurf).
   2. Abrissbirne (bis TOW.st3): Er hängt ein Wrack an die Kette und schwingt es in weiten Bögen übers Feld.
      Vorher zeigt ein gestrichelter Bogen am Boden die Bahn. Danach holt er das Wrack ein und wirft wieder Haken.
   3. Absturz (letztes Viertel): Er sackt tiefer, schwingt schneller und weiter, wirft dabei weiter Haken und ruft
      öfter Enterkapseln.
   Gepanzert ist er immer, bis die Winde aufspringt (grünes Glühen). Das passiert nur so:
   - Tauziehen (Koop-Zug, js/coop.js): Hält der Partner den Gezogenen fest, überhitzt die Winde (lange offen, mehr
     Schaden).
   - Klaue freischießen (Ersatz allein): Wer am Haken hängt, schießt die gepackte Klaue ab; die Kette schnalzt
     zurück und die Winde liegt offen. Zu zweit ist das der "alte Weg" (kurz offen, gedämpfter Schaden).
   Der Haken im Flug ist Stahl und lässt sich nicht abschießen: Erst wenn er zugepackt hat, wird die Klaue weich.
   An jeder Phasenschwelle wird die Energie festgehalten (Rage-Zucken, Winde schließt), keine Phase wird übersprungen.
   Alles liegt in den Gegner-Datensätzen (läuft so über G.en auch beim Gast): Kreuzer 'tow' (st Phase, ph Teilphase,
   pt Phasenzeit, open/openK Winde, sw Schwung), Haken 'thook', Wrack 'twreck'.
   Globale Namen mit tow/TOW_ (grave* gehört js/grave.js). Anbindung über SEC_EXT (js/sector.js): mini, upd, hit,
   draw, kill, post, above, botGoal, botDanger; Tauziehen in js/coop.js (coopUpdHook setzt t.open/t.over). */

/* ---------- Werte ---------- */

/** Grundwerte wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  tow: { r: 52, hp: 120, val: 120, pts: 3000, drop: 1 },
  thook: { r: 12, hp: 10, val: 0, pts: 200, drop: 0 },
  twreck: { r: 40, hp: 1e6, val: 0, pts: 0, drop: 0, fixedHp: true } // Abrissbirne: unzerstörbar, schluckt Schüsse
});

/** Haken: Tempo hinaus, Zug zurück, Schaden beim Ankommen. */
const TOW_THROW = 430,
  TOW_PULL = 175,
  TOW_DMG = 34;

/**
 * Haken-Rhythmus (v0.6.2–0.6.7): wait Sekunden pendeln, aim Sekunden zielen, dann Wurf; ab half der Energie kürzer
 * (waitHalf, aimHalf). Unter twin der Energie zwei Haken zugleich. lead: Vorhalt in Sekunden; home: Nachlenken (rad/s);
 * out: so lange fliegt er höchstens hinaus; grab: Fangradius; spread: Fächerwinkel des Doppelwurfs allein; arm:
 * Abstand der beiden Ausleger. grip/gripDuo: Schadensfaktor auf eine gepackte Klaue (allein / zu zweit, damit das
 * Tauziehen der bessere Weg bleibt). soloHp: Energiefaktor allein (zu zweit gilt COOP_HP aus js/coop.js).
 */
const TOW_CFG = {
  wait: 1.4,
  waitHalf: 0.9,
  aim: 0.75,
  aimHalf: 0.55,
  half: 0.5,
  twin: 0.8,
  lead: 0.45,
  home: 1.6,
  out: 1.3,
  grab: 23,
  spread: 0.3,
  arm: 16,
  grip: 1.5,
  gripDuo: 0.5,
  soloHp: 1.5
};

/**
 * Phasen und Winde (ab v0.6.10). st2/st3: Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt. duoHp: Energie zu zweit
 * (statt COOP_HP). rage: Zucken an der
 * Schwelle (unverwundbar). ty: Höhe des Kreuzers je Phase (Phase 3 sackt ab).
 * Winde: claw/clawK = offen nach freigeschossener Klaue (allein; zu zweit clawDuo mit COOP_OLD). Das Tauziehen
 * steht in COOP_MINI.tow.
 * Abrissbirne: lower = Wrack herablassen (Bogen am Boden zeigt die Bahn), swings = ganze Schwünge, per = Dauer eines
 * Schwungs (Phase 2/3), amp = Ausschlag (rad), len = Kettenlänge (Phase 2/3), reel = Einholen, hooks = Würfe bis zum
 * nächsten Schwung (Phase 2). Phase 3 wirft auch während des Schwungs. call: Enterkapseln alle … s (Phase 1–3).
 */
const TOW = {
  st2: 0.6,
  st3: 0.25,
  duoHp: 2.2,
  rage: 1.4,
  ty: [0, 110, 110, 150],
  claw: 3.2,
  clawK: 1,
  clawDuo: 0.8,
  wreck: { lower: 1.1, swings: 2, per: [0, 3.2, 2.5], amp: 1.15, len: [0, 340, 390], reel: 0.9, hooks: 2 },
  call: [0, 7, 7, 4.5]
};

/* ---------- Kleine Helfer ---------- */

/** Kreuzer zu einem Haken oder Wrack (gleiche Kennung tid). */
const towOf = e => G.en.find(o => o.k == 'tow' && o.tid == e.tid && !o.dead);
/** Alle Haken eines Kreuzers. */
const towHooks = e => G.en.filter(h => h.k == 'thook' && h.tid == e.tid && !h.dead);
/** Ist die Winde offen (verwundbar)? */
const towOpen = e => e.open > 0 && e.ph != 'rage';
/** Ab half der Energie: kürzere Pausen zwischen den Würfen. */
const towLate = e => e.max > 0 && e.hp < e.max * TOW_CFG.half;
/** Unter TOW_CFG.twin der Energie: Doppelwurf. */
const towTwin = e => e.max > 0 && e.hp < e.max * TOW_CFG.twin;
/** Ankerpunkt der Kette unter dem Kreuzer (Winde). */
const towAnchor = e => ({ x: e.x, y: e.y + 30 });

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function towGate(e) {
  if (e.st == 1) return e.max * TOW.st2;
  if (e.st == 2) return e.max * TOW.st3;
  return 0;
}

/** Teilphase setzen. */
function towPhase(e, ph) {
  e.ph = ph;
  e.pt = 0;
}

/**
 * Winde aufspringen lassen: k Sekunden offen mit Schadensfaktor dmg. Ein längeres Fenster ersetzt ein kürzeres.
 * fx: Funken und Klang (nur beim Gastgeber, geht über pfxNet an den Gast).
 */
function towOpenUp(e, k, dmg, fx = true) {
  if (e.ph == 'rage') return;
  if (!(e.open > k)) {
    e.open = k;
    e.openK = dmg;
  }
  if (fx) {
    sfx('powerdown');
    pfxNet('sparks', e.x, e.y + 6, 12, '#7affc0', Math.PI / 2, 1.4, 80, 260, 0.5);
  }
}

/* ---------- Haken ---------- */

/**
 * Merkt sich die Flugrichtung jedes Piloten (Logikpixel je Sekunde, geglättet), damit der Haken vorhalten kann.
 * Steht nur im Spielzustand des Gastgebers; der Gast sieht ohnehin nur die fertigen Haken.
 */
function towTrack(dt) {
  for (const p of G.players) {
    if (p.towX != null && dt > 0) {
      const k = Math.min(1, dt * 6);
      p.towVx = (p.towVx || 0) + ((p.x - p.towX) / dt - (p.towVx || 0)) * k;
      p.towVy = (p.towVy || 0) + ((p.y - p.towY) / dt - (p.towVy || 0)) * k;
    }
    p.towX = p.x;
    p.towY = p.y;
  }
}

/**
 * Zielpunkte des nächsten Wurfs: {x, y, ox Ausleger-Versatz, i Pilot}. Vorhalt um TOW_CFG.lead Sekunden.
 * Ein Haken auf den nächsten Piloten; beim Doppelwurf zwei als Fächer auf denselben Piloten (einer auf den
 * Vorhaltepunkt, einer dorthin, wohin man ausweichen würde). Ab v0.6.10 auch zu zweit: Der Partner bleibt frei für
 * das Tauziehen.
 */
function towAims(e, twin) {
  const C = TOW_CFG,
    lead = p => ({ x: clamp(p.x + (p.towVx || 0) * C.lead, 30, W - 30), y: clamp(p.y + (p.towVy || 0) * C.lead, 60, H - 30) }),
    live = G.players.filter(alive);
  if (!live.length) return [{ ...target(e.x, e.y), ox: 0, i: -1 }];
  const near = target(e.x, e.y);
  if (!twin) return [{ ...lead(near), ox: 0, i: near.i }];
  // Fächer um den Vorhaltepunkt
  const L = lead(near),
    a = Math.atan2(L.y - (e.y + 30), L.x - e.x),
    d = Math.hypot(L.x - e.x, L.y - (e.y + 30));
  return [-1, 1].map(s => ({ x: e.x + Math.cos(a + s * C.spread * 0.5) * d, y: e.y + 30 + Math.sin(a + s * C.spread * 0.5) * d, ox: s * C.arm, i: near.i }));
}

/**
 * Einen Haken zum Zielpunkt a werfen (vom Ausleger a.ox). noRam: Der Haken packt, statt zu rammen (js/main.js);
 * ein zweiter Haken fliegt an einem schon Gepackten vorbei.
 */
function towThrow(e, a) {
  const ang = Math.atan2(a.y - (e.y + 30), a.x - (e.x + a.ox));
  G.en.push(mkE('thook', { x: e.x + a.ox, y: e.y + 30, ox: a.ox, vx: Math.cos(ang) * TOW_THROW, vy: Math.sin(ang) * TOW_THROW, aim: a.i, tid: e.tid, st: 'out', t: 0, noRam: 1 }));
}

/**
 * Wurf-Rhythmus: pendeln (move) → zielen (aim, Linie folgt dem Piloten) → werfen. Gibt true zurück, wenn gerade
 * geworfen wurde (für den Zähler der Phase 2).
 */
function towHookCycle(e, dt) {
  const C = TOW_CFG,
    late = towLate(e),
    hooked = towHooks(e).length > 0;
  if (e.ph == 'move') {
    if (e.pt > (late ? C.waitHalf : C.wait) && !hooked) {
      towPhase(e, 'aim');
      e.aims = towAims(e, towTwin(e));
      sfx('lock');
    }
  } else if (e.ph == 'aim') {
    // Beim Zielen wandert die Linie mit dem Piloten mit (Vorhalt), erst kurz vor dem Wurf steht sie fest
    if (e.pt < (late ? C.aimHalf : C.aim) - 0.2) e.aims = towAims(e, towTwin(e));
    if (e.pt > (late ? C.aimHalf : C.aim)) {
      // Haken los: je Ziel einer, vom linken bzw. rechten Ausleger
      for (const a of e.aims) towThrow(e, a);
      sfx('creak');
      towPhase(e, 'move');
      return true;
    }
  }
  return false;
}

/**
 * Haken: fliegt hinaus und dreht dabei langsam auf seinen Piloten nach (TOW_CFG.home), packt einen Piloten
 * (cp = sein Index) oder kehrt um und wird eingeholt. Mit Pilot zieht die Winde langsam heran.
 */
function towUpdHook(e, dt) {
  const t = towOf(e);
  if (!t) {
    e.dead = 1;
    return;
  }
  e.t += dt;
  if (e.sparkT > 0) e.sparkT -= dt;
  if (!e.hp0) e.hp0 = e.hp; // volle Energie merken (für die Risse in towDrawClaw)
  e.dmgK = e.st == 'pull' ? (coopDuo() ? TOW_CFG.gripDuo : TOW_CFG.grip) : 1; // gepackt: Klaue ist die Schwachstelle
  const ax = t.x + (e.ox || 0),
    ay = t.y + 30;
  if (e.st == 'out') {
    // Nachsteuern auf den anvisierten (noch freien) Piloten
    const q = G.players[e.aim];
    if (q && alive(q) && !G.en.some(h => h.k == 'thook' && h.cp === q.i && !h.dead)) {
      const sp = Math.hypot(e.vx, e.vy),
        cur = Math.atan2(e.vy, e.vx),
        want = Math.atan2(q.y - e.y, q.x - e.x),
        turn = clamp(Math.atan2(Math.sin(want - cur), Math.cos(want - cur)), -TOW_CFG.home * dt, TOW_CFG.home * dt);
      e.vx = Math.cos(cur + turn) * sp;
      e.vy = Math.sin(cur + turn) * sp;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    for (const p of G.players)
      if (alive(p) && !(p.inv > 0) && Math.hypot(p.x - e.x, p.y - e.y) < TOW_CFG.grab && !G.en.some(h => h.k == 'thook' && h.cp === p.i && !h.dead)) {
        e.st = 'pull';
        e.cp = p.i;
        sfx('clink');
        pfxNet('burst', p.x, p.y, 0.5, '#ffcf6a');
        break;
      }
    if (e.st == 'out' && (e.t > TOW_CFG.out || e.y > H - 20 || e.x < 20 || e.x > W - 20)) e.st = 'back';
  } else {
    // Einholen: mit Pilot langsam, leer schneller
    const sp = e.st == 'pull' ? TOW_PULL : 320,
      d = Math.hypot(ax - e.x, ay - e.y);
    e.x += ((ax - e.x) / (d || 1)) * Math.min(d, sp * dt);
    e.y += ((ay - e.y) / (d || 1)) * Math.min(d, sp * dt);
    if (d < 24) {
      const p = G.players[e.cp];
      if (e.st == 'pull' && p && alive(p)) {
        hurt(p, TOW_DMG);
        p.y = Math.min(H - 30, p.y + 90); // zurückgestoßen
      }
      e.dead = 1;
    }
  }
}

/* ---------- Abrissbirne ---------- */

/** Wrack des Kreuzers (oder undefined). */
const towWreckOf = e => G.en.find(o => o.k == 'twreck' && o.tid == e.tid && !o.dead);

/**
 * Lage des Wracks bei Schwungzeit s (Sekunden seit Schwungbeginn) und Kettenlänge L: Pendel um den Anker.
 * Ausschlag a = amp · sin(2π s / per), der erste Schwung beginnt in der Mitte und geht zur Seite e.sw.
 */
function towSwingPos(e, s, L) {
  const W0 = TOW.wreck,
    per = W0.per[e.st - 1] || W0.per[1],
    a = (e.sw || 1) * W0.amp * Math.sin((Math.PI * 2 * s) / per),
    A = towAnchor(e);
  return { x: A.x + Math.sin(a) * L, y: A.y + Math.cos(a) * L, a };
}

/** Kettenlänge des Wracks in der laufenden Teilphase (herablassen, schwingen, einholen). */
function towWreckLen(e) {
  const W0 = TOW.wreck,
    L = W0.len[e.st - 1] || W0.len[1];
  if (e.ph == 'lower') return 40 + (L - 40) * Math.min(1, e.pt / W0.lower);
  if (e.ph == 'reel') return L - (L - 40) * Math.min(1, e.pt / W0.reel);
  return L;
}

/** Wrack an die Kette hängen (Teilphase 'lower'). */
function towWreckStart(e) {
  towPhase(e, 'lower');
  e.sw = Math.random() < 0.5 ? -1 : 1;
  const A = towAnchor(e);
  G.en.push(mkE('twreck', { x: A.x, y: A.y + 40, tid: e.tid, t: 0 }));
  sfx('creak');
}

/** Wrack mitführen: Lage aus der Teilphase des Kreuzers. */
function towUpdWreck(e, dt) {
  const t = towOf(e);
  if (!t || (t.ph != 'lower' && t.ph != 'swing' && t.ph != 'reel')) {
    e.dead = 1;
    return;
  }
  e.t += dt;
  const L = towWreckLen(t),
    s = t.ph == 'swing' ? t.pt : 0,
    P = towSwingPos(t, s, L);
  e.x = P.x;
  e.y = P.y;
  e.a = P.a;
}

/* ---------- Kreuzer ---------- */

/** Abschleppkreuzer erzeugen (oben mittig, Phase 1). */
function towSpawn() {
  const e = mkE('tow', { x: W / 2, y: -60, ty: TOW.ty[1], t: 0, tid: (Math.random() * 1e9) | 0, st: 1, ph: 'move', pt: 0, fireT: 1.6, callT: 7, open: 0, mini: 1 });
  if (G.players.length == 1) e.hp *= TOW_CFG.soloHp; // allein zäher
  else {
    // Zu zweit nur duoHp-fache Energie statt COOP_HP (js/coop.js): Die Phasen tragen den Kampf schon
    e.hp *= TOW.duoHp;
    e.max = e.hp; // so rechnet sectorMini nicht noch einmal COOP_HP drauf
  }
  G.en.push(e);
}

/** Ein Bild des Kreuzers. */
function towUpd(e, dt) {
  e.t += dt;
  e.pt += dt;
  e.y += (TOW.ty[e.st] - e.y) * Math.min(1, dt * 1.2);
  towTrack(dt);
  if (e.open > 0) e.open -= dt;
  if (e.hitT > 0) e.hitT -= dt;
  // Schadensfaktor: offen je nach Art der Öffnung (Tauziehen setzt over, js/coop.js), sonst prallt ohnehin alles ab
  e.dmgK = e.over > 0 ? COOP_MINI.tow.dmg : e.openK || 1;

  // Phasenschwelle erreicht? Energie festhalten, Winde zu, Haken und Wrack einholen, zucken
  const gate = towGate(e);
  if (gate && e.hp <= gate && e.ph != 'rage') {
    e.hp = gate;
    e.open = e.over = 0;
    for (const h of towHooks(e)) h.st = h.st == 'pull' ? 'pull' : 'back';
    towPhase(e, 'rage');
    sfx(e.st == 1 ? 'bossRage' : 'bossRoar');
    pfxNet('burst', e.x, e.y + 10, 1.4, '#ffcf6a');
    addShake(4);
  }
  if (e.ph == 'rage') {
    if (e.pt > TOW.rage) {
      e.st++;
      e.hooksLeft = 0;
      towWreckStart(e); // jede neue Phase beginnt mit der Abrissbirne
    }
    return;
  }

  // Zur Mitte bzw. über den Piloten gleiten (beim Schwingen still in der Mitte, damit die Bahn stimmt)
  const swinging = e.ph == 'lower' || e.ph == 'swing' || e.ph == 'reel',
    p = target(e.x, e.y),
    goalX = swinging ? W / 2 : clamp(p.x, 140, W - 140);
  e.x += clamp(goalX - e.x, -120 * dt, 120 * dt);

  const W0 = TOW.wreck;
  if (e.ph == 'lower') {
    if (e.pt > W0.lower) {
      towPhase(e, 'swing');
      sfx('creak');
    }
  } else if (e.ph == 'swing') {
    const per = W0.per[e.st - 1];
    // Phase 3: Haken auch während des Schwungs (eigene Uhr hpt, weil pt die Schwungzeit ist)
    if (e.st == 3) {
      e.hpt = (e.hpt || 0) + dt;
      if (e.hpt > TOW_CFG.waitHalf + 0.6 && !towHooks(e).length) {
        e.hpt = 0;
        e.aims = towAims(e, true);
        for (const a of e.aims) towThrow(e, a);
        sfx('creak');
      }
    }
    // Pfeifen am tiefsten Punkt jedes halben Schwungs
    const half = per / 2,
      k = Math.floor(e.pt / half);
    if (k != e.swK) {
      e.swK = k;
      if (k > 0) sfx('creak'); // Kette ächzt am tiefsten Punkt
    }
    if (e.pt > per * W0.swings) towPhase(e, 'reel');
  } else if (e.ph == 'reel') {
    if (e.pt > W0.reel) {
      towPhase(e, 'move');
      e.hooksLeft = W0.hooks;
    }
  } else if (towHookCycle(e, dt) && e.st > 1 && --e.hooksLeft <= 0) {
    // Phase 2/3: nach den Würfen wieder die Abrissbirne (erst wenn die Haken zurück sind)
    e.wreckDue = 1;
  }
  if (e.wreckDue && e.ph == 'move' && !towHooks(e).length && e.pt > 0.6) {
    e.wreckDue = 0;
    towWreckStart(e);
  }

  // Fächerschüsse und Enterkapseln wie bisher (nicht während die Winde offen ist)
  if (!(e.open > 0) && (e.fireT -= dt) <= 0) {
    e.fireT = 1.8 / bal().fire + 0.7;
    waveAim(e, 0.2, 3);
  }
  if ((e.callT -= dt) <= 0) {
    e.callT = TOW.call[e.st];
    for (const s of [-1, 1]) G.en.push(mkE('boarder', { x: W / 2 + s * 280, y: -20, ty: R(90, 130), t: 0, st: 0 }));
  }
}

/* ---------- Zeichnen ---------- */

/** Kettenglieder von (x0, y0) nach (x1, y1) in Spielpixeln. */
function towChain(x0, y0, x1, y1, col = '#d8c89a') {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4));
  for (let j = 0; j <= n; j++) gxRect(snap(x0 + ((x1 - x0) * j) / n), snap(y0 + ((y1 - y0) * j) / n), 1, 1, j % 2 ? '#8a7a5a' : col);
}

/**
 * Kreuzer: Ketten zu Haken und Wrack, Ziellinien, Rage, Winde. Grün glüht die Winde nur, wenn sie offen ist
 * (coopSpot: auch bei Grafik "Klassisch" sichtbar). Nur Zeichnen, ändert den Zustand nicht.
 */
function towDraw(e, x, y, fl) {
  for (const h of towHooks(e)) towChain(x + lx(h.ox || 0), y + 15, lx(h.x), lx(h.y) - 7);
  const wr = towWreckOf(e);
  if (wr) towChain(x, y + 15, lx(wr.x), lx(wr.y) - 14, '#e8d8a8');
  if (e.ph == 'aim' && ((tt * 14) | 0) % 2) {
    gxGlow(x, y + 14, 14, '#ffcf6a', 0.6);
    // Je Haken eine gestrichelte Ziellinie
    for (const a of e.aims || []) {
      const ox = x + lx(a.ox || 0);
      for (let j = 1; j < 14; j++) {
        const k = j / 14;
        gxRect(snap(ox + (lx(a.x) - ox) * k), snap(y + 15 + (lx(a.y) - y - 15) * k), 1, 1, '#ffcf6a', 0.6);
      }
    }
  }
  // Doppelwurf bereit: Ausleger glimmen rot
  if (towTwin(e) && !(e.open > 0)) for (const s of [-1, 1]) coopSpot(x + lx(s * TOW_CFG.arm), y + 15, 1.5, '#ff5a3a', 0.5 + 0.3 * Math.sin(tt * 10 + s));
  // Rage an der Phasenschwelle: Funken über den ganzen Rumpf, Flackern
  const rage = e.ph == 'rage';
  if (rage) for (let j = 0; j < 4; j++) gxRect(snap(x + R(-26, 26)), snap(y + R(-12, 12)), 1, 1, j % 2 ? '#ffcf6a' : '#fff4c8');
  spr(nestSpr('en_tow'), e.x, e.y, { sh: 8, fl: fl || (rage && ((tt * 16) | 0) % 2) });
  hulkFx(e, x, y); // flackernde Brücke, Funken aus den Flanken (js/hulkart.js)
  if (towOpen(e)) {
    // Winde offen = verwundbar: grüner Kern, Ring, Funken; der Ring schrumpft, während die Zeit abläuft
    const k = clamp(e.open / TOW.claw, 0, 1),
      hit = e.hitT > 0;
    coopSpot(x, y + 4, hit ? 5 : 4, hit ? '#ffffff' : '#7affc0', 0.75 + 0.2 * Math.sin(tt * 10));
    gxRing(x, y + 4, 6 + 8 * k, 6 + 8 * k, '#7affc0', 0.7);
    if (((tt * 10) | 0) % 2) gxRect(snap(x + R(-20, 20)), snap(y + R(-8, 8)), 1, 1, '#ffcf6a');
  }
}

/**
 * Bahn der Abrissbirne (aus above(), über Wänden und Dunkelheit): beim Herablassen und zu Beginn des Schwungs ein
 * blinkender Punktbogen in Warnfarbe über den ganzen Ausschlag. Nur Zeichnen.
 */
function towDrawArc(t) {
  if (!(t.ph == 'lower' || (t.ph == 'swing' && t.pt < 0.6))) return;
  const L = TOW.wreck.len[t.st - 1] || TOW.wreck.len[1],
    A = towAnchor(t),
    amp = TOW.wreck.amp,
    a0 = ((tt * 10) | 0) % 2 || t.ph == 'swing' ? 0.9 : 0.45;
  for (let j = 0; j <= 36; j++) {
    const a = -amp + (2 * amp * j) / 36;
    gxRect(snap(lx(A.x + Math.sin(a) * L)) - 1, snap(lx(A.y + Math.cos(a) * L)) - 1, 3, 3, j % 2 ? '#ff7a4a' : '#ffcf6a', a0);
  }
}

/**
 * Abrissbirne: beim Schwingen ein Schweif. Wrack-Sprite aus js/hulkart.js (Rumpfstück mit Rost).
 */
function towDrawWreck(e, x, y) {
  const t = towOf(e);
  if (!t) return;
  const L = TOW.wreck.len[t.st - 1] || TOW.wreck.len[1];
  if (t.ph == 'swing') {
    // Schweif: zwei Nachbilder entlang der Bahn
    for (let j = 1; j <= 2; j++) {
      const P = towSwingPos(t, Math.max(0, t.pt - j * 0.05), L);
      gxCircle(lx(P.x), lx(P.y), 18 - j * 4, '#ff7a4a', 0.18 / j);
    }
  }
  spr(SP.rockXLG, e.x, e.y, { sh: 6 });
  // Warnring um das Wrack, auch bei Grafik "Klassisch"
  gxRing(x, y + 6, 22, 22, '#ff7a4a', 0.35);
  gxCircle(x, y - 18, 1.5, '#ffcf6a', ((tt * 6) | 0) % 2 ? 0.9 : 0.4); // Warnlampe am Wrack
}

/**
 * Gepackte Klaue (aus above(), also über dem Schiff und auch im Stromausfall sichtbar): Sie ist die Schwachstelle.
 * Pulsierendes Grün wie die offene Winde, ein Lichtring, der sich zusammenzieht, und Risse, die mit dem Schaden
 * wachsen; kurz vor dem Bruch glüht sie hell. coopSpot bleibt auch bei Grafik "Klassisch" sichtbar.
 */
function towDrawClaw(e, x, y) {
  const dmg = e.hp0 ? clamp(1 - e.hp / e.hp0, 0, 1) : 0;
  coopSpot(x, y + 2, 2.5 + Math.sin(tt * 12), dmg > 0.7 ? '#fff4c8' : '#7affc0', 0.55 + 0.2 * Math.sin(tt * 12));
  spr(nestSpr('en_towHook'), e.x, e.y, { fl: e.flash > 0 });
  // Risse: feste Zickzack-Linien vom Klauenkern nach außen, je mehr Schaden, desto mehr und länger
  const CRACKS = [[-0.9, 4], [2.3, 4], [0.6, 3], [-2.4, 3], [1.5, 3], [-0.2, 4]],
    n = Math.ceil(dmg * CRACKS.length);
  for (let j = 0; j < n; j++) {
    const [a, len] = CRACKS[j],
      l = Math.max(1, Math.round(len * Math.min(1, dmg * 1.5)));
    for (let k = 1; k <= l; k++) {
      const wob = k % 2 ? 0.35 : -0.35; // Zickzack
      gxRect(snap(x + Math.cos(a + wob * 0.5) * k * 1.4), snap(y + 2 + Math.sin(a + wob * 0.5) * k * 1.4), 1, 1, '#fff4c8', 0.85);
    }
  }
  // Ring aus vier Lichtpunkten zieht sich zusammen: "hier hinschießen"
  const r = 12 - 5 * ((tt * 2) % 1);
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2 + tt;
    gxRect(snap(x + Math.cos(a) * r) - 1, snap(y + 2 + Math.sin(a) * r) - 1, 2, 2, '#7affc0', 0.95);
  }
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Ziel des Bots: Allein (und zu zweit der Anvisierte) fliegt er in einen Haken, der auf ihn zielt (Ersatz-Zug:
 * packen lassen, Klaue freischießen). Ist die Winde offen, unter den Kreuzer. Den Partner beim Tauziehen lenkt
 * miniGoal in tools/balance.mjs (damit BAL_NOCOOP=1 ihn abschaltet).
 */
function towBotGoal(p) {
  const m = G.en.find(e => e.k == 'tow' && !e.dead && e.y > 0);
  if (!m || m.ph == 'rage') return null;
  if (G.en.some(h => h.k == 'thook' && h.cp === p.i && !h.dead)) return null; // hängt schon: feuern genügt
  if (towOpen(m)) return [m.x, H - 120];
  const h = G.en.find(o => o.k == 'thook' && o.tid == m.tid && o.st == 'out' && o.aim === p.i && !o.dead);
  if (h) return [h.x + h.vx * 0.15, h.y + h.vy * 0.15];
  return null;
}

/**
 * Gefahr für den Bot: Bahn der Abrissbirne in der nächsten halben Sekunde. Ein Haken, der auf einen Piloten zielt,
 * zieht ihn dagegen an (negative Gefahr), sonst wiche er jedem Haken aus und nähme den Ersatz-Zug nie.
 */
function towBotDanger(x, y) {
  let d = 0;
  for (const m of G.en) {
    if (m.k != 'tow' || m.dead) continue;
    if (m.ph == 'lower' || m.ph == 'swing') {
      const L = TOW.wreck.len[m.st - 1] || TOW.wreck.len[1];
      for (let s = 0; s <= 0.6; s += 0.1) {
        const P = towSwingPos(m, (m.ph == 'swing' ? m.pt : 0) + s, L);
        if (Math.hypot(P.x - x, P.y - y) < ENEMY.twreck.r + 30) {
          d += 4e5;
          break;
        }
      }
    }
    for (const h of G.en)
      if (h.k == 'thook' && h.tid == m.tid && h.st == 'out' && !h.dead && Math.hypot(h.x - x, h.y - y) < 60) d -= 3e5;
  }
  return d;
}

/* ---------- Anmeldung im Sektor-System ---------- */

SEC_EXT.push({
  /** Mini-Boss des Schiffsfriedhofs. */
  mini: th => th == 'grave' && (towSpawn(), true),
  upd(e, dt) {
    if (e.k == 'tow') return towUpd(e, dt), true;
    if (e.k == 'thook') return towUpdHook(e, dt), true;
    if (e.k == 'twreck') return towUpdWreck(e, dt), true;
    return false;
  },
  /** Kreuzer gepanzert außer bei offener Winde, Wrack schluckt Schüsse. true = Schuss verbraucht. */
  hit(e, bl) {
    if (e.k == 'twreck') {
      clink(bl);
      return true;
    }
    if (e.k == 'tow') {
      if (!towOpen(e)) {
        clink(bl);
        return true;
      }
      // Treffer auf die offene Winde: weißes Aufblitzen, Funken (höchstens alle 0,1 s)
      if (!(e.hitT > 0)) {
        e.hitT = 0.1;
        sfx('brakeHit');
        pfxNet('sparks', e.x, e.y + 8, 4, '#7affc0', Math.PI / 2, 1.2, 60, 180, 0.3);
      }
      return false;
    }
    // Haken im Flug oder beim Einholen: Stahl, prallt ab
    if (e.k == 'thook' && e.st != 'pull') {
      clink(bl);
      return true;
    }
    // Gepackte Klaue: jeder Treffer sprüht Funken (höchstens alle 0,08 s, damit das Netz nicht überläuft)
    if (e.k == 'thook' && !(e.sparkT > 0)) {
      e.sparkT = 0.08;
      pfxNet('sparks', e.x, e.y + 4, 5, '#fff08a', -Math.PI / 2, 1.2, 80, 220, 0.35);
    }
    return false;
  },
  draw(e) {
    const x = lx(e.x),
      y = lx(e.y);
    if (e.k == 'tow') return towDraw(e, x, y, e.flash > 0), true;
    if (e.k == 'twreck') return towDrawWreck(e, x, y), true;
    if (e.k == 'thook') {
      // Gepackt zeichnet ihn above() über dem Schiff (sonst verdeckt es die Klaue), hier nur die freie Klaue
      if (e.st != 'pull' || e.tug) spr(nestSpr('en_towHook'), e.x, e.y, { sh: 4, fl: e.flash > 0 });
      return true;
    }
    return false;
  },
  /** Abgeschossen: Die freigeschossene Klaue öffnet die Winde; ein toter Kreuzer nimmt Haken und Wrack mit. */
  kill(e) {
    if (e.k == 'thook') {
      const t = towOf(e);
      if (!t) return;
      const duo = coopDuo();
      towOpenUp(t, duo ? TOW.clawDuo : TOW.claw, duo ? COOP_OLD : TOW.clawK);
    }
    if (e.k == 'tow') for (const h of G.en) if ((h.k == 'thook' || h.k == 'twreck') && h.tid == e.tid) h.dead = 1;
  },
  /** Am Haken: Das Schiff hängt etwas unter der Klaue und wird mitgezogen (nach updPlayers). */
  post(p) {
    const h = G.en.find(e => e.k == 'thook' && e.cp === p.i && !e.dead);
    if (!h) return;
    p.x = h.x;
    p.y = h.y + 22;
  },
  /** Über allem (auch über dem Stromausfall): gepackte Klauen und Lichter von Kreuzer und Haken. */
  above() {
    for (const e of G.en) {
      if (e.dead) continue;
      const x = lx(e.x),
        y = lx(e.y);
      if (e.k == 'thook' && e.st == 'pull' && !e.tug) towDrawClaw(e, x, y);
      if (e.k == 'tow') towDrawArc(e);
      if (e.k == 'tow' || e.k == 'thook') gxCircle(x, y + (e.k == 'tow' ? 10 : 0), 1.5, '#fffbe8', 0.8);
    }
  },
  botGoal: towBotGoal,
  botDanger: towBotDanger
});
