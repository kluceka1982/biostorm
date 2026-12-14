/* Biostorm · Feuerwalze, Mini-Boss der Glutschmiede (LV 6), ab v0.6.12 in eigener Datei.
   Vorher kannte sie nur ein Muster (rollen, Feuersäule gießen, Naht öffnen), und die Bremsklötze halfen kaum: Der
   Bot brauchte ohne Koop-Zug genauso lange wie mit. Jetzt kämpft sie in drei Phasen (Phils Wahl "Durchgehende Walze"):
   1. Walzgang (über ROLLER.st2 der Energie): rollt oben quer, wirft Glutbrocken ab, hält an, gießt eine Feuersäule
      senkrecht nach unten und öffnet danach kurz die Naht.
   2. Doppelguss (bis ROLLER.st3): rollt tiefer und schneller. Im Wechsel mit der Feuersäule gießen beide Räder
      zugleich, während sie weiterrollt: Zwischen den zwei wandernden Säulen bleibt eine Gasse, außen ist es auch frei.
   3. Durchgehen: Sie reißt sich los. Eine glühende Warnspur zeigt die Bahn, dann walzt sie senkrecht durchs Feld bis
      fast an den unteren Rand und rollt zurück. Auf ihrer Bahn bleibt kurz eine Glutspur liegen. Nach zwei Durchgängen
      gießt sie wieder die Feuersäule.
   Koop-Zug Bremsklötze (Pflicht, Werte COOP_MINI.roller in js/coop.js): Der Panzer ist zu. Zu zweit leuchten beim
   Rollen (Phase 3: beim Zielen) die Bremsklötze an beiden Rädern im Takt; trifft jeder Pilot einen Klotz, blockiert
   sie, schrammt und liegt lange offen. Allein muss man im selben Leuchten selbst beide Klötze treffen, bis beide
   Räder weißglühend sind (Solo-Ersatz). Ein Treffer auf einen dunklen Klotz versiegelt ihn bis zum nächsten Leuchten.
   Ohne Zug öffnet sie nur nach der Feuersäule kurz die Naht und nimmt dabei wenig Schaden (Phil: "sehr zäh").
   An jeder Phasenschwelle wird die Energie festgehalten (Aufbäumen 'surge', unverwundbar), so überspringt man keine.
   Keine Text-Hinweise: Leuchten, Warnspuren, Funken und Klänge zeigen, was zu tun ist.

   Zustand liegt im Gegner-Datensatz e (geht mit dem Snapshot an den Gast): st Phase, ph Teilphase, pt Zeit darin,
   cyc Zähler für den Wechsel der Angriffe, lane/dive Bahn des Durchgehens, trail Glutspuren, bph/bhit/seal Takt der Bremsklötze
   (js/coop.js).
   Anbindung über SEC_EXT (js/sector.js): mini, upd, hit, draw, update, below, above, botDanger; Koop-Haken in
   js/coop.js (coopUpd/coopHit/coopDraw rufen rollerCoopUpd/rollerCoopHit/rollerCoopDraw), Bot-Ziel über
   rollerBotGoal/rollerBotFire (tools/balance.mjs). Sprite in js/sectorart.js (SP.en_roller/en_rollerOpen).
   Globale Namen mit roller/ROLLER_. */

/* ---------- Werte ---------- */

/**
 * Stellschrauben der Feuerwalze. Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640).
 * hpSolo/hpDuo: Faktor auf die Grundenergie (ENEMY.roller × Balance) allein bzw. zu zweit (statt COOP_HP).
 * st2/st3: Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt. surge: Aufbäumen an der Schwelle.
 * y/speed je Phase (Index = Phase), roll: Rollzeit vor einem Angriff, warn/pour: Vorwarnung und Feuersäule,
 * vent: Naht offen nach der Säule (alter Weg), oldSolo/oldDuo: Schadensfaktor allein bzw. zu zweit in diesem Fenster
 * (statt COOP_OLD: Ohne Zug soll sie sehr zäh sein, Phil 2026-12-14).
 * twin: Doppelguss der Räder in Phase 2 (warn, Dauer, Tempo-Faktor beim Gießen, halbe Breite einer Säule).
 * dive: Durchgehen in Phase 3 (aim Zielen mit Warnspur, v Tempo hinab, back Tempo zurück, floor Abstand zum unteren
 * Rand, grind Schleifen unten, n Durchgänge vor der nächsten Feuersäule).
 * trail: Glutspur (Dauer, halbe Breite, Schaden je Sekunde). embers: Abstand der Glutbrocken je Phase.
 */
const ROLLER = {
  hpSolo: 1.2,
  hpDuo: 4.5,
  st2: 0.6,
  st3: 0.25,
  surge: 1.4,
  y: [0, 120, 175, 120],
  speed: [0, 140, 175, 0],
  roll: 3.4,
  warn: 0.8,
  pour: 1.2,
  vent: 2.0,
  oldSolo: 0.15,
  oldDuo: 0.15,
  pourW: 34,
  twin: { warn: 0.7, dur: 2.4, slow: 0.55, w: 16 },
  dive: { aim: 3.0, v: 560, back: 330, floor: 70, grind: 0.35, n: 2, lane: 150 },
  trail: { life: 2.2, w: 30, dps: 34 },
  embers: [0, 1.3, 0.8, 0.9],
  callEvery: [0, 10, 12, 0]
};

/* ---------- Kleine Helfer ---------- */

/** Neue Teilphase setzen. */
function rollerPhase(e, ph) {
  e.ph = ph;
  e.pt = 0;
}

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function rollerGate(e) {
  if (e.st == 1) return e.max * ROLLER.st2;
  if (e.st == 2) return e.max * ROLLER.st3;
  return 0;
}

/** Läuft gerade ein Takt der Bremsklötze (rollen bzw. zielen)? Länge der Teilphase in s, sonst 0. */
function rollerBeatLen(e) {
  if (e.ph == 'roll') return ROLLER.roll;
  if (e.ph == 'aim') return ROLLER.dive.aim;
  return 0;
}

/** Kann die Walze gerade blockiert werden (Bremsklötze bzw. Radglut)? Nicht offen, nicht beim Aufbäumen. */
const rollerCanBlock = e => !(e.open > 0) && e.ph != 'surge' && e.ph != 'vent' && e.ph != 'pour' && e.ph != 'grind';

/** x der beiden Räder (Säulen des Doppelgusses). */
const rollerWheelX = (e, s) => e.x + (s ? 1 : -1) * COOP_MINI.roller.hub;

/* ---------- Erzeugen (SEC_EXT.mini) ---------- */

/** Mini-Boss der Glutschmiede erzeugen; Energie allein bzw. zu zweit über ROLLER.hpSolo/hpDuo. */
function rollerSpawn() {
  const e = mkE('roller', { x: W / 2, y: -60, ty: ROLLER.y[1], hx: ROLLER_HX, t: 0, st: 1, ph: 'roll', pt: 0, dir: 1, open: 0, roll: 0, fireT: 1.2, pour: 0, cyc: 0, mini: 1 });
  e.hp *= G.players.length > 1 ? ROLLER.hpDuo : ROLLER.hpSolo;
  e.max = e.hp; // so rechnet sectorMini nicht noch einmal COOP_HP drauf
  e.trail = [];
  G.en.push(e);
}

/* ---------- Bewegung (SEC_EXT.upd) ---------- */

/** Ein Bild der Feuerwalze. Gibt immer true zurück (Bewegung ist erledigt). */
function rollerUpd(e, dt) {
  e.t += dt;
  e.pt += dt;
  if (e.open > 0) e.open -= dt;
  if (e.pour > 0) e.pour -= dt;
  rollerTrailTick(e, dt);

  // Phasenschwelle erreicht? Energie festhalten, Naht schließen, aufbäumen
  const gate = rollerGate(e);
  if (gate && e.hp <= gate && e.ph != 'surge') {
    e.hp = gate;
    e.open = 0;
    e.pour = 0;
    rollerPhase(e, 'surge');
    sfx(e.st == 1 ? 'bossRage' : 'bossRoar');
    pfxNet('burst', e.x, e.y, 1.5, '#ffb070');
    pfxNet('sparks', e.x, e.y + 10, 24, '#ffc24a', Math.PI / 2, 2.6, 120, 380, 0.8);
    addShake(4);
  }

  switch (e.ph) {
    case 'surge':
      // Aufbäumen: zuckt auf der Stelle, danach beginnt die nächste Phase mit dem Rollen bzw. Zielen
      e.dmgK = 0;
      if (e.pt > ROLLER.surge) {
        e.st++;
        e.cyc = 0;
        rollerPhase(e, e.st == 3 ? 'climb' : 'roll');
      }
      break;
    case 'roll':
      rollerRoll(e, dt, 1);
      if (e.pt > ROLLER.roll) {
        // Phase 2: im Wechsel Doppelguss der Räder und Feuersäule
        const twin = e.st == 2 && e.cyc % 2 == 0;
        e.cyc++;
        rollerPhase(e, twin ? 'twinWarn' : 'warn');
        sfx('charge');
      }
      break;
    case 'twinWarn':
      rollerRoll(e, dt, ROLLER.twin.slow);
      if (e.pt > ROLLER.twin.warn) {
        rollerPhase(e, 'twin');
        sfx(sfxHas('magma') ? 'magma' : 'laser');
      }
      break;
    case 'twin':
      rollerRoll(e, dt, ROLLER.twin.slow);
      if (e.pt > ROLLER.twin.dur) rollerPhase(e, 'roll');
      break;
    case 'warn':
      if (e.pt > ROLLER.warn) {
        rollerPhase(e, 'pour');
        e.pour = ROLLER.pour;
        sfx(sfxHas('magma') ? 'magma' : 'laser');
      }
      break;
    case 'pour':
      if (e.pt > ROLLER.pour) rollerOpen(e, ROLLER.vent, false, false);
      break;
    case 'vent':
      if (e.open <= 0) rollerPhase(e, e.st == 3 ? 'climb' : 'roll');
      break;
    case 'climb':
      // Phase 3: zurück nach oben auf die Fahrhöhe
      e.y = Math.max(ROLLER.y[3], e.y - ROLLER.dive.back * dt);
      e.roll -= ROLLER.dive.back * dt;
      if (e.y <= ROLLER.y[3] + 0.5) {
        if (e.cyc >= ROLLER.dive.n) {
          e.cyc = 0;
          rollerPhase(e, 'warn');
          sfx('charge');
        } else rollerAim(e);
      }
      break;
    case 'aim': {
      // Zielen: zur Bahn gleiten (die Bahn folgt dem Ziel bis kurz vor dem Losrollen), Warnspur glüht
      const D = ROLLER.dive;
      if (e.pt < D.aim - 0.6) {
        const p = target(e.x, H);
        if (p && p.i !== undefined) e.lane = clamp(p.x, D.lane, W - D.lane);
      }
      const k = e.slowK ?? 1;
      e.x += clamp(e.lane - e.x, -320 * dt * k, 320 * dt * k);
      if (e.pt > D.aim) {
        rollerPhase(e, 'dive');
        e.cyc++;
        e.trail.push({ x: e.x, y0: e.y, y1: e.y, t: 0 });
        sfx('scrape');
        addShake(3);
      }
      break;
    }
    case 'dive': {
      // Senkrecht durchs Feld: Glutspur wächst mit, unten kurz schleifen
      const D = ROLLER.dive,
        tr = e.trail[e.trail.length - 1];
      e.y = Math.min(H - D.floor, e.y + D.v * dt);
      e.roll += D.v * dt;
      if (tr) tr.y1 = e.y;
      if (e.y >= H - D.floor) {
        rollerPhase(e, 'grind');
        sfx('crack');
        pfxNet('sparks', e.x, e.y + 16, 18, '#ffc24a', -Math.PI / 2, 2.4, 120, 340, 0.6);
        // Glutbrocken spritzen beim Aufschlag nach oben
        for (let j = 0; j < 4; j++) G.en.push(mkE('ember', { x: e.x + (j - 1.5) * 26, y: e.y, vx: (j - 1.5) * 40, vy: R(-300, -220), t: 0 }));
      }
      break;
    }
    case 'grind':
      if (e.pt > ROLLER.dive.grind) rollerPhase(e, 'climb');
      break;
  }

  // Fahrhöhe der Phase (außer beim Durchgehen und Zurückrollen)
  if (e.st < 3 || e.ph == 'surge') {
    const ty = ROLLER.y[Math.min(e.st, 2)];
    e.y += (ty - e.y) * Math.min(1, dt * 1.2);
  }

  // Funkenwerfer als Begleiter (nur Phase 1 und 2)
  const call = ROLLER.callEvery[e.st];
  if (call && (e.callT = (e.callT ?? call) - dt) <= 0) {
    e.callT = call;
    for (const s of [-1, 1]) G.en.push(mkE('sparker', { x: W / 2 + s * 280, y: -20, ty: R(240, 280), t: 0, fireT: 1.5, tel: 0 }));
  }
  rollerDamageFactor(e);
  return true;
}

/** Rollen zwischen den Wänden mit Glutbrocken; k bremst (Doppelguss), slowK bremst im Koop-Takt. */
function rollerRoll(e, dt, k) {
  const sp = (ROLLER.speed[e.st] + lvStep() * 20) * k * (e.slowK ?? 1);
  e.x += e.dir * sp * dt;
  e.roll += e.dir * sp * dt;
  if ((e.x < 150 && e.dir < 0) || (e.x > W - 150 && e.dir > 0)) e.dir = -e.dir;
  if ((e.fireT -= dt) <= 0) {
    e.fireT = ROLLER.embers[e.st] / bal().fire + 0.3;
    G.en.push(mkE('ember', { x: e.x + R(-30, 30), y: e.y + 16, vx: R(-60, 60), vy: R(-150, -70), t: 0 }));
  }
}

/** Phase 3: Bahn wählen und mit dem Zielen beginnen (Bahn = x des nächsten Piloten). */
function rollerAim(e) {
  const p = target(e.x, H);
  e.lane = clamp(p && p.i !== undefined ? p.x : W / 2, ROLLER.dive.lane, W - ROLLER.dive.lane);
  rollerPhase(e, 'aim');
  sfx('warn');
}

/**
 * Naht öffnen für len Sekunden. blocked = Koop-Zug bzw. Solo-Ersatz gelungen (voller Schaden, schrammt), duo = zu
 * zweit (Abzeichen). Ohne Zug (nach der Feuersäule) nur mit dem schwachen alten Schaden.
 */
function rollerOpen(e, len, blocked, duo) {
  rollerPhase(e, 'vent');
  e.open = len;
  e.blk = blocked ? len : 0;
  e.blkDuo = duo;
  e.pour = 0;
  coopBeatSet(e, 'fade');
  if (blocked) {
    sfx(sfxHas('scrape') ? 'scrape' : 'crack');
    pfxNet('burst', e.x, e.y + 10, 1.2, '#ffc24a');
    pfxNet('sparks', e.x, e.y + 16, 22, '#fff08a', Math.PI / 2, 2.8, 140, 380, 0.7);
    addShake(3);
    if (duo) coopMark(e);
  } else {
    sfx(sfxHas('sizzle') ? 'sizzle' : 'open');
    pfxNet('burst', e.x, e.y, 0.8, '#ffc24a');
  }
}

/** Schadensfaktor: voll nur nach gelungenem Zug, sonst schwach (ROLLER.oldDuo bzw. ROLLER.oldSolo). */
function rollerDamageFactor(e) {
  if (e.ph == 'surge') e.dmgK = 0;
  else if (e.blk > 0) e.dmgK = e.blkDuo ? COOP_MINI.roller.dmg : COOP_MINI.roller.dmgSolo;
  else e.dmgK = coopDuo() ? ROLLER.oldDuo : ROLLER.oldSolo;
}

/** Glutspuren altern lassen (nur die, über die die Walze schon hinweg ist). */
function rollerTrailTick(e, dt) {
  if (!e.trail || !e.trail.length) return;
  const live = e.ph == 'dive';
  e.trail.forEach((tr, j) => {
    if (!(live && j == e.trail.length - 1)) tr.t += dt;
  });
  e.trail = e.trail.filter(tr => tr.t < ROLLER.trail.life);
}

/* ---------- Koop-Zug und Solo-Ersatz (aus js/coop.js) ---------- */

/** Wie oft muss jeder Bremsklotz im Leuchten getroffen werden (zu zweit je Pilot ein Klotz, allein beide selbst)? */
const rollerNeed = () => (coopDuo() ? COOP_MINI.roller.need : COOP_MINI.roller.needSolo);

/**
 * Takt der Bremsklötze (aus coopUpd): dunkel, anschwellend, leuchtend während des Rollens bzw. Zielens; dabei bremst
 * sie (allein stärker). Wer einen dunklen oder anschwellenden Klotz trifft, versiegelt ihn bis zum nächsten Leuchten,
 * Dauerfeuer blockiert sie also kaum zufällig. Gibt false zurück (die Bewegung macht rollerUpd).
 */
function rollerCoopUpd(e, dt) {
  const C = COOP_MINI.roller;
  if (e.sacP) for (let j = 0; j < 2; j++) e.sacP[j] = Math.max(0, e.sacP[j] - dt);
  if (e.sacF) for (let j = 0; j < 2; j++) e.sacF[j] = Math.max(0, e.sacF[j] - dt);
  if (e.blk > 0) e.blk -= dt;
  // Nur in einer Teilphase, die nach der Ankunft oben begann (sonst gäbe es kein Dunkel davor)
  const L = e.t - e.pt >= 2 ? rollerBeatLen(e) : 0;
  const lit = coopDuo() ? C.lit : C.litSolo; // allein leuchten sie länger (man muss selbst von Klotz zu Klotz)
  let ph = 'fade';
  if (L) ph = e.pt < C.fade ? 'fade' : e.pt < L - lit - C.swell ? 'dark' : e.pt < L - lit ? 'swell' : 'lit';
  if (ph == 'lit' && e.bph != 'lit' && !coopDuo()) sfx(sfxHas('glow') ? 'glow' : 'ping'); // zu zweit klingt es in coopBeatSet
  coopBeatSet(e, ph);
  e.slowK = ph == 'swell' || ph == 'lit' ? (coopDuo() ? C.slow : C.slowSolo) : 1;
  return false;
}

/**
 * Treffer (aus coopHit). Offen: normale Regeln (undefined). Geschlossen: Mitte prallt ab, Räder: Bremsklotz im Takt.
 * Zu zweit muss jeder Pilot einen anderen Klotz treffen, allein beide selbst (dann glühen beide weiß: Solo-Ersatz).
 * true = Schuss verbraucht.
 */
function rollerCoopHit(e, bl) {
  if (e.open > 0 && e.ph != 'surge') return undefined;
  const C = COOP_MINI.roller;
  if (e.ph == 'surge' || Math.abs(bl.x - e.x) < C.wheelX) {
    clink(bl);
    return true;
  }
  // Nachlauf (COOP_BEAT_GRACE) nur für Schüsse, die noch im Leuchten abgefeuert wurden: Die Walze steht danach in der
  // Vorwarnung still, sonst zählte Dauerfeuer auf das stehende Rad noch mit. Flugstrecke ≈ Abstand zum Schützen.
  if (e.bph == 'fade' && e.litEnd != null && bl.o && bl.o.y - bl.y < (G.t - e.litEnd) * Math.abs(bl.vy)) {
    clink(bl);
    return true;
  }
  // Anschwellen zählt wie Dunkel: Wer jetzt trifft, hat im Dunkeln abgefeuert und versiegelt den Klotz
  if (e.bph == 'swell') {
    const sd = bl.x < e.x ? 0 : 1;
    e.seal = e.seal || [0, 0];
    if (!e.seal[sd]) coopSealFx(e, sd);
    e.seal[sd] = 1;
    clink(bl);
    return true;
  }
  const side = bl.x < e.x ? 0 : 1,
    need = rollerNeed(),
    live = coopBeatLive(e) && !(e.seal && e.seal[side]), // zählt dieser Treffer? (vor dem Verrechnen prüfen)
    go = coopBeatHit(e, side, coopShooter(bl), need);
  if (live) coopBrakeGood(e, side, need);
  else clink(bl);
  if (go && rollerCanBlock(e)) rollerOpen(e, coopDuo() ? C.openDuo : C.openSolo, true, coopDuo());
  return true;
}

/**
 * Bremsklötze zeichnen (aus coopDraw, über SEC_EXT.above von js/coop.js, auch bei "Klassisch"): dunkel,
 * anschwellend, leuchtend, versiegelt; voll getroffen weißglühend mit Doppelring (coopBeatDraw). Ist ein Klotz schon
 * getroffen, zieht ein glühender Faden zum anderen.
 */
function rollerCoopDraw(e, x, y) {
  if (e.open > 0 || e.ph == 'surge') return;
  const dx = lx(COOP_MINI.roller.hub);
  if (coopBeatLive(e) && e.bhit && (e.bhit[0] || e.bhit[1])) coopLine(x - dx, y, x + dx, y, 1, '#ffc24a', 0.6);
  for (let j = 0; j < 2; j++) coopBeatDraw(e, j, x + (j ? dx : -dx), y, '#ffc24a');
}

/* ---------- Gefahren je Bild (SEC_EXT.update) ---------- */

/** Feuersäule, Doppelguss und Glutspur verbrennen den Schild. */
function rollerHazards(dt) {
  for (const e of G.en) {
    if (e.k != 'roller' || e.dead) continue;
    for (const p of G.players) {
      if (!alive(p)) continue;
      if (e.pour > 0 && Math.abs(p.x - e.x) < ROLLER.pourW && p.y > e.y) hurt(p, 26);
      if (e.ph == 'twin') for (let s = 0; s < 2; s++) if (Math.abs(p.x - rollerWheelX(e, s)) < ROLLER.twin.w + 6 && p.y > e.y) hurt(p, 24);
      for (const tr of e.trail || [])
        if (Math.abs(p.x - tr.x) < ROLLER.trail.w && p.y > tr.y0 - 10 && p.y < tr.y1 - 20) hurt(p, ROLLER.trail.dps * dt * 2, 1);
    }
  }
}

/* ---------- Zeichnen ---------- */

/** Feuerwalze zeichnen: Glühen je Phase, Panzerringe drehen sich mit, Naht glüht offen, Funken beim Zielen. */
function rollerDraw(e, x, y, fl) {
  const S = e.open > 0 ? SP.en_rollerOpen : SP.en_roller,
    surge = e.ph == 'surge';
  // Grundglut wird mit jeder Phase heißer; beim Aufbäumen flackert sie weiß
  gxGlow(x, y + 4, 26 + e.st * 4, '#ff6a2a', 0.18 + e.st * 0.08 + (surge ? 0.3 * Math.abs(Math.sin(tt * 20)) : 0));
  if ((e.ph == 'warn' || e.ph == 'twinWarn') && ((tt * 14) | 0) % 2) gxGlow(x, y + 12, 22, '#ffc24a', 0.7);
  if (e.open > 0) gxGlow(x, y, 30, e.blk > 0 ? '#fff4c8' : '#ff9a3a', 0.55 + 0.2 * Math.sin(tt * 9));
  const jx = surge ? Math.sin(tt * 60) * 1.5 : 0;
  spr(S, e.x + jx, e.y, { sh: 8, fl: fl || (surge && ((tt * 16) | 0) % 2 == 0) });
  if (e.open > 0) return;
  if (e.ph == 'dive' || e.ph == 'climb' || e.ph == 'grind') {
    // Senkrecht rollend: helle Querstreifen wandern über die Walze nach unten
    for (let j = 0; j < 3; j++) {
      const v = ((((e.roll / 30 + j / 3) % 1) + 1) % 1) - 0.5;
      gxRect(x - 30, snap(y + v * 18), 60, 1, '#ffb070', 0.3);
    }
  } else
    for (let j = 0; j < 4; j++) {
      const u = ((((e.roll / 40 + j / 4) % 1) + 1) % 1) - 0.5;
      gxRect(snap(x + u * 60), y - 12, 1, 24, '#ffb070', 0.25);
    }
  // Zielen: Räder drehen durch, Funken stieben (Klassisch: helle Pixel an den Radkränzen)
  if (e.ph == 'aim')
    for (const s of [-1, 1]) {
      const wx = x + s * lx(COOP_MINI.roller.hub);
      gxGlow(wx, y + 8, 10, '#ffc24a', 0.5 + 0.3 * Math.sin(tt * 30));
      for (let k = 0; k < 3; k++) gxRect(snap(wx + (hash(k, (tt * 20) | 0) - 0.5) * 10), snap(y + 10 + hash(k + 5, (tt * 20) | 0) * 8), 1, 1, '#fff4c8');
    }
}

/** Unter allem: Glutspuren des Durchgehens und die Warnspur der nächsten Bahn. */
function rollerDrawBelow(e) {
  const T = ROLLER.trail;
  for (const tr of e.trail || []) {
    const k = clamp(1 - tr.t / T.life, 0, 1),
      x = lx(tr.x),
      y0 = lx(tr.y0) - 10,
      y1 = lx(tr.y1) - 10,
      w = lx(T.w);
    if (y1 <= y0) continue;
    gxGradRect('h', x - w, y0, 2 * w, y1 - y0, [[0, 'rgba(120,30,10,0)'], [0.3, '#c2401a'], [0.5, '#ffb070'], [0.7, '#c2401a'], [1, 'rgba(120,30,10,0)']], 0.85 * k);
    // Kruste bildet sich, je älter die Spur ist
    for (let yy = y0; yy < y1; yy += 6) {
      if (hash(tr.x | 0, yy | 0) < 0.35 + 0.5 * (1 - k)) gxRect(snap(x - w + hash(yy | 0, 3) * (2 * w - 6)), snap(yy), 6, 2, '#2a0d0a', 0.85);
    }
    gxGlow(x, (y0 + y1) / 2, w * 2, '#ff6a2a', 0.25 * k);
  }
  // Warnspur: glühende Leitplanken links und rechts der Bahn, blinken schneller, je näher das Losrollen ist
  if (e.ph == 'aim' && e.lane !== undefined) {
    const D = ROLLER.dive,
      left = D.aim - e.pt,
      on = ((tt * (left < 0.6 ? 16 : 8)) | 0) % 2,
      x = lx(e.lane),
      w = lx(46);
    for (let yy = lx(e.y) + 14; yy < LH; yy += 10) {
      gxRect(snap(x - w), yy, 2, 5, '#ffc24a', on ? 0.75 : 0.35);
      gxRect(snap(x + w) - 2, yy, 2, 5, '#ffc24a', on ? 0.75 : 0.35);
    }
    gxGradRect('h', x - w, lx(e.y), 2 * w, LH - lx(e.y), [[0, 'rgba(255,120,40,0)'], [0.5, '#ff7a2a'], [1, 'rgba(255,120,40,0)']], left < 0.6 ? 0.22 : 0.1);
  }
}

/** Über allem: Feuersäule und Doppelguss (Vorwarnung gestrichelt, dann flackernde Glutsäulen). */
function rollerDrawPour(e) {
  const y = lx(e.y) + 12;
  if (e.ph == 'warn' && ((tt * 12) | 0) % 2) for (let yy = y; yy < LH; yy += 8) gxRect(lx(e.x) - 8, yy, 16, 2, '#ffc24a', 0.3);
  if (e.pour > 0) rollerColumn(lx(e.x), y, lx(ROLLER.pourW) / 2 + 1, Math.min(1, e.pour * 3));
  if (e.ph == 'twinWarn' && ((tt * 12) | 0) % 2)
    for (let s = 0; s < 2; s++) for (let yy = y; yy < LH; yy += 8) gxRect(lx(rollerWheelX(e, s)) - 6, yy, 12, 2, '#ffc24a', 0.35);
  if (e.ph == 'twin') {
    const k = Math.min(1, e.pt * 4, (ROLLER.twin.dur - e.pt) * 4);
    for (let s = 0; s < 2; s++) rollerColumn(lx(rollerWheelX(e, s)), y, lx(ROLLER.twin.w), k);
  }
}

/** Eine flackernde Glutsäule bei x (Spielpixel) von y bis zum unteren Rand, halbe Breite w, Stärke k. */
function rollerColumn(x, y, w, k) {
  gxGradRect('h', x - w, y, 2 * w, LH - y, [[0, 'rgba(255,90,30,0)'], [0.5, '#ffb070'], [1, 'rgba(255,90,30,0)']], 0.85 * k, true);
  gxRect(x - 3, y, 6, LH - y, '#fff4c8', 0.8 * k);
  gxHeat(x, (y + LH) / 2, 30, k);
}

/* ---------- Bot (tools/balance.mjs) ---------- */

/**
 * Ziel für den Koop-Zug: zu zweit je ein Rad (mit Vorhalt fürs Rollen), allein unter das Rad, das noch nicht
 * weißglühend ist. Beim Durchgehen und wenn die Naht offen ist: kein Ziel (dann gilt die Gefahrenkarte).
 */
function rollerBotGoal(m, p, duo) {
  if (m.open > 0 || m.ph == 'surge' || m.ph == 'dive' || m.ph == 'grind' || m.ph == 'pour') return null;
  const low = H - 110,
    lead = m.ph == 'roll' ? m.dir * ROLLER.speed[m.st] * (m.slowK ?? 1) * 0.6 : 0,
    off = COOP_MINI.roller.hub - 6; // knapp innerhalb der Trefferkapsel
  if (duo) return [m.x + lead + off * (p.i ? 1 : -1), low];
  // Allein: erst den linken Klotz treffen, dann den rechten. Wechsel nach dem ersten Treffer oder spätestens nach
  // einem Drittel des Leuchtens (weitere Schüsse sind noch unterwegs)
  const C = COOP_MINI.roller,
    L = rollerBeatLen(m),
    litFor = L ? m.pt - (L - C.litSolo) : -1,
    right = m.bph == 'lit' && ((m.bhit && m.bhit[0] >= C.needSolo - 1) || litFor > C.litSolo / 2);
  return [m.x + lead + off * (right ? 1 : -1), low];
}

/**
 * Feuerkontrolle: im Dunkeln und zu Beginn des Anschwellens nicht schießen (sonst versiegeln die Klötze), die
 * Schüsse brauchen etwa eine halbe Sekunde. null = Dauerfeuer.
 */
function rollerBotFire(m) {
  const L = rollerBeatLen(m);
  if (m.open > 0 || !L) return null;
  const lit = coopDuo() ? COOP_MINI.roller.lit : COOP_MINI.roller.litSolo;
  return m.bph == 'lit' || (m.bph == 'swell' && m.pt > L - lit - 0.25);
}

/** Gefahren für den Bot: Säulen, Warnspur und Bahn beim Durchgehen, Glutspuren. */
function rollerBotDanger(x, y) {
  let d = 0;
  for (const e of G.en) {
    if (e.k != 'roller' || e.dead) continue;
    if ((e.ph == 'warn' || e.pour > 0) && Math.abs(x - e.x) < ROLLER.pourW + 16 && y > e.y) d += 4e5;
    if (e.ph == 'twinWarn' || e.ph == 'twin') for (let s = 0; s < 2; s++) if (Math.abs(x - rollerWheelX(e, s)) < ROLLER.twin.w + 24 && y > e.y) d += 4e5;
    if ((e.ph == 'aim' && e.pt > ROLLER.dive.aim - 0.8) || e.ph == 'dive') {
      const lx0 = e.ph == 'aim' ? e.lane : e.x;
      if (Math.abs(x - lx0) < 100 && y > e.y - 30) d += 6e5;
    }
    if (e.ph == 'grind' || e.ph == 'climb') if (Math.abs(x - e.x) < 100 && Math.abs(y - e.y) < 70) d += 4e5;
    for (const tr of e.trail || []) if (Math.abs(x - tr.x) < ROLLER.trail.w + 20 && y > tr.y0 - 20 && y < tr.y1) d += 3e5;
  }
  return d;
}

/* ---------- Anbindung ---------- */

SEC_EXT.push({
  /** Mini-Boss der Glutschmiede. */
  mini(th) {
    if (th != 'forge') return false;
    rollerSpawn();
    return true;
  },
  upd(e, dt) {
    return e.k == 'roller' ? rollerUpd(e, dt) : false;
  },
  /** Treffer entscheidet schon rollerCoopHit (über coopHit); hier nur zur Sicherheit: geschlossen prallt alles ab. */
  hit(e, bl) {
    if (e.k == 'roller' && !(e.open > 0)) {
      clink(bl);
      return true;
    }
    return false;
  },
  draw(e) {
    if (e.k != 'roller') return false;
    rollerDraw(e, lx(e.x), lx(e.y), e.flash > 0);
    return true;
  },
  update(dt) {
    rollerHazards(dt);
  },
  below() {
    for (const e of G.en) if (e.k == 'roller' && !e.dead) rollerDrawBelow(e);
  },
  above() {
    for (const e of G.en) if (e.k == 'roller' && !e.dead) rollerDrawPour(e);
  },
  botDanger: rollerBotDanger
});
