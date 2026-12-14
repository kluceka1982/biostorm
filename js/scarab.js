/* Biostorm · Skarabäuswächter (Mini-Boss der Vorläufergruft, LV 10), ab v0.6.12 "Obsidianspiegel"
   Vorher kannte er nur ein Muster: Runenstrahl zur Seite locken, dann bäumte er sich auf. Der Koop-Zug entschied
   nichts (ohne ihn kaum langsamer). Jetzt kämpft er in drei Phasen nach seiner Energie:
   1. Runenstrahl (über SCARAB.st2): pendelt oben, Hörnersalven, dann lädt die Runenscheibe (flackernde Punktlinie)
      und ein Strahl folgt dem Gejagten, langsamer als ein Schiff fliegt. Ruft ab und zu Grabkäfer.
   2. Grabschacht (bis SCARAB.st3): Zwischen den Strahlen gräbt er sich ein. Ein Lichtriss jagt unter dem Boden
      einem Piloten nach, bleibt stehen (pulsierender roter Ring) und er bricht dort mit einem Splitterring hervor.
      Danach kriecht er zurück nach oben. Der Strahl dreht schneller.
   3. Sonnenflug: Flügeldecken auf, er schwebt tiefer, ein zweiter Strahl aus der Scheibe fegt quer übers Feld,
      während der erste den Gejagten verfolgt. Öfter Grabkäfer, kürzere Pausen, gelegentlich noch ein Grabschacht.
   Koop-Zug "Obsidianspiegel" (Werte in SCARAB_COOP, eingetragen als COOP_MINI.scarab): Links und rechts stehen zwei
   Obsidianspiegel, jeder mit einer Druckrune im Boden. Wer auf einer Rune steht, lädt ihren Spiegel (die Rune, die
   Leitung und die Spiegelfläche leuchten). Streicht der Strahl über einen geladenen Spiegel, prallt er zurück in
   die Runenscheibe: Der Käfer stürzt auf den Rücken und zeigt lange den weichen Bauch. Zu zweit hält der Partner
   die Rune, während der Gejagte den Strahl über den Spiegel lockt (der Spiegel leuchtet nur, solange jemand auf der
   Rune steht). Allein lädt man die Rune kurz an, sie hält die Ladung ein paar Sekunden (die Leitung erlischt
   Stück für Stück, ein Zeitbalken ohne Schrift), und lockt dann selbst. Ohne den Zug bäumt er sich nur nach jedem
   dritten Strahl kurz auf, und der Bauch nimmt dann wenig Schaden: sehr zäh.
   An jeder Phasenschwelle wird die Energie festgehalten: Er kreischt, die Runen gleißen (unverwundbar), dann
   beginnt die nächste Phase. So überspringt man keine Phase.
   Alles liegt im Gegner-Datensatz e (läuft so über G.en auch beim Gast): st Phase, ph Zustand, pt Zustandszeit,
   ba/sb Winkel von Jagd- und Fegestrahl, mr Ladung je Spiegel (Sekunden), mo wer auf welcher Rune steht (Bitmaske),
   hm getroffener Spiegel, cx/cy/sx/sy Kopf und Anfang des Lichtrisses, nx Zähler für den Wechsel Strahl/Grabschacht.
   Globale Namen mit scarab/SCARAB_ (Grafik in js/relicart.js: en_scarab, en_scarabRear, scarabDisc, scarabWing,
   scarabMirror(Lit), scarabPlate(Lit)). Anbindung über SEC_EXT (js/sector.js): mini, upd, hit, draw, below, above,
   botDanger; die Ziele des Koop-Zugs kennt der Bot aus tools/balance.mjs (miniGoal → scarabBotGoal). */

/* ---------- Werte ---------- */

/**
 * Phasen und Angriffe. Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * st2/st3: Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt; surge: so lange kreischt er beim Wechsel.
 * hp/duoHp: Faktor auf die Energie allein bzw. zu zweit (statt COOP_HP).
 * ty: Ruhehöhe, sway: Breite des Pendelns, walk: Pause zwischen den Angriffen, fire: Abstand der Hörnersalven,
 * salvo: Kugeln je Salve. aim: Vorwarnung des Strahls, beam: Strahldauer, turn: Drehtempo des Strahls (rad/s),
 * beamW: halbe Breite, beamDmg: Schaden. discY: Lage der Runenscheibe unter der Mitte.
 * sweep: Fegestrahl in Phase 3 (a größter Winkel, min kleinster als Anteil davon, sp Tempo). call: Abstand der Grabkäfer (0 = keine).
 * dig: Grabschacht (sink Eingraben, hunt Jagd des Risses, v Tempo des Risses, warn Vorwarnung, r Trefferkreis,
 *   dmg Schaden, shards Splitter im Ring, rise Rückweg nach oben). digEvery: jeder wievielte Angriff ein Grabschacht.
 * recoil: so lange prallt der Strahl sichtbar zurück, bevor er umfällt. rearOld: kurzes Aufbäumen ohne Spiegel
 *   (jeder oldEvery-te Strahl), oldSolo/oldDuo: Schadensfaktor dabei.
 */
const SCARAB = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.5,
  hp: 0.82,
  duoHp: 2.6,
  ty: [0, 150, 150, 205],
  sway: 110,
  walk: [0, 2.2, 1.7, 1.3],
  fire: [0, 1.4, 1.2, 1.0],
  salvo: [0, 2, 3, 3],
  aim: 0.9,
  beam: 2.4,
  turn: [0, 0.36, 0.42, 0.42],
  beamW: 12,
  beamDmg: 22,
  discY: 40,
  sweep: { a: 1.0, min: 0.12, sp: 1.6 },
  call: [0, 10, 12, 8],
  dig: { sink: 0.6, hunt: 2.2, v: [0, 0, 210, 240], warn: 0.75, r: 64, dmg: 24, shards: 12, rise: 1.1 },
  digEvery: [0, 0, 2, 3],
  recoil: 0.45,
  rearOld: 2.0,
  oldEvery: 2,
  oldSolo: 0.75,
  oldDuo: 0.7
};

/**
 * Koop-Zug Obsidianspiegel (als COOP_MINI.scarab, js/coop.js). mirrors: Spiegel (x, y) und ihre Druckrunen (px, py).
 * Die Rune liegt außen hinter dem Spiegel: Der Strahl streicht von der Mitte nach außen und erreicht zuerst den
 * Spiegel. Geladen fängt der Spiegel ihn ab und schützt so auch den, der auf der Rune steht.
 * mirW: halbe Breite der Spiegelfläche für den Strahl, plateR/plateRy: Halbachsen der Rune.
 * hold: so lange bleibt der Spiegel zu zweit geladen, nachdem man die Rune verlassen hat (kurz, der Partner muss
 * stehen bleiben); fill/charge: allein muss man fill s auf der Rune stehen, dann hält sie charge s.
 * open/openSolo: so lange liegt er auf dem Rücken, dmg/dmgSolo: Schadensfaktor dabei.
 */
const SCARAB_COOP = {
  mirrors: [
    { x: 290, y: 420, px: 118, py: 585 },
    { x: 670, y: 420, px: 842, py: 585 }
  ],
  mirW: 24,
  plateR: 48,
  plateRy: 30,
  hold: 0.3,
  fill: 0.35,
  charge: 2.8,
  open: 3.0,
  openSolo: 3.4,
  dmg: 1.6,
  dmgSolo: 1
};

// Grundwerte wie in ENEMY (js/game.js); die Energie wächst mit bal().hp und SCARAB.hp/duoHp
ENEMY.scarab = { r: 50, hp: 44, val: 120, pts: 3000, drop: 1 };

/* ---------- Kleine Helfer ---------- */

/** Der erste lebende Skarabäuswächter (oder null). */
const scarabFind = () => G.en.find(e => e.k == 'scarab' && !e.dead) || null;

/** Neuen Zustand setzen. */
function scarabPhase(e, ph) {
  e.ph = ph;
  e.pt = 0;
}

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function scarabGate(e) {
  if (e.st == 1) return e.max * SCARAB.st2;
  if (e.st == 2) return e.max * SCARAB.st3;
  return 0;
}

/** Liegt er offen (auf dem Rücken nach dem Spiegel oder kurz aufgebäumt)? */
const scarabOpen = e => e.ph == 'flip' || e.ph == 'rear';
/** Ist er gerade unter der Erde (Grabschacht)? */
const scarabUnder = e => e.ph == 'sink' || e.ph == 'hunt' || e.ph == 'warn';
/** Ursprung der Strahlen: die Runenscheibe zwischen den Hörnern. */
const scarabDisc = e => [e.x, e.y + SCARAB.discY];

/** Richtung (Einheitsvektor) zum Winkel a; 0 = gerade nach unten, positiv = nach rechts. */
const scarabDir = a => [Math.sin(a), Math.cos(a)];

/** Winkel vom Ursprung (ox, oy) zum Punkt (x, y) im selben Maß wie e.ba. */
const scarabAngle = (ox, oy, x, y) => Math.atan2(x - ox, y - oy);

/** Steht Pilot p auf der Druckrune von Spiegel i? */
function scarabOnPlate(p, i) {
  const M = SCARAB_COOP.mirrors[i];
  return alive(p) && ((p.x - M.px) / SCARAB_COOP.plateR) ** 2 + ((p.y - M.py) / SCARAB_COOP.plateRy) ** 2 < 1;
}

/** Ist Spiegel i geladen? */
const scarabLit = (e, i) => e.mr && e.mr[i] > 0;

/**
 * Trifft der Jagdstrahl im Winkel a einen geladenen Spiegel? Gibt dessen Index und Abstand zurück (oder null).
 * So endet der Strahl am Spiegel, und hinter dem Spiegel ist man geschützt.
 */
function scarabMirrorHit(e, a) {
  const [ox, oy] = scarabDisc(e),
    [dx, dy] = scarabDir(a);
  let best = null;
  SCARAB_COOP.mirrors.forEach((M, i) => {
    if (!scarabLit(e, i)) return;
    const s = (M.x - ox) * dx + (M.y - oy) * dy;
    if (s > 0 && relicRayDist(M.x, M.y, ox, oy, dx, dy) < SCARAB_COOP.mirW && (!best || s < best.d)) best = { i, d: s };
  });
  return best;
}

/* ---------- Erscheinen ---------- */

/** Mini-Boss der Gruft erzeugen. Energie zu zweit über SCARAB.duoHp statt COOP_HP (e.max ist dann schon gesetzt). */
function scarabSpawn() {
  const e = mkE('scarab', { x: W / 2, y: -80, t: 0, mini: 1, st: 1, ph: 'walk', pt: 0 });
  Object.assign(e, { ba: 0, sb: 0, sb0: 1, lock: 0, n: 0, nx: 0, fireT: 1.5, callT: SCARAB.call[1], mr: [0, 0], mf: [0, 0], mo: 0, hm: -1 });
  Object.assign(e, { cx: 0, cy: 0, sx: 0, sy: 0, hitF: 0, shellF: 0 });
  e.hp *= G.players.length > 1 ? SCARAB.duoHp : SCARAB.hp;
  e.max = e.hp;
  G.en.push(e);
}

/* ---------- Ablauf (aus sectorUpdEnemy über SEC_EXT.upd) ---------- */

/** Ein Bild des Skarabäuswächters. Gibt immer true zurück (Bewegung ist erledigt). */
function scarabUpd(e, dt) {
  e.t += dt;
  e.pt += dt;
  if (e.hitF > 0) e.hitF -= dt;
  if (e.shellF > 0) e.shellF -= dt;

  // Phase vorbei? Energie auf der Schwelle festhalten, kreischen, dann die nächste Phase
  const gate = scarabGate(e);
  if (gate && e.hp <= gate && e.ph != 'surge') {
    e.hp = gate;
    scarabSurge(e);
  }

  scarabMirrors(e, dt); // Druckrunen laden die Spiegel (Koop-Zug)
  const st = e.st;
  // Über der Erde schwebt er auf seine Ruhehöhe zurück (nicht im Grabschacht und nicht beim Hervorbrechen)
  if (!scarabUnder(e) && e.ph != 'erupt' && e.ph != 'rise') e.y += (SCARAB.ty[st] - e.y) * Math.min(1, dt * 1.2);

  switch (e.ph) {
    case 'walk':
      scarabWalk(e, dt);
      break;
    case 'aim':
    case 'beam':
      scarabBeam(e, dt);
      break;
    case 'recoil':
      // Der Strahl prallt am Spiegel ab und schlägt in die eigene Scheibe: Zittern, dann umkippen
      e.x += Math.sin(e.t * 60) * 1.2;
      if (e.pt > SCARAB.recoil) scarabFlip(e);
      break;
    case 'flip':
    case 'rear':
      if (e.pt > e.rearT) scarabNext(e);
      break;
    case 'surge':
      e.x += Math.sin(e.t * 50) * 1.5;
      if (e.pt > SCARAB.surge) {
        e.st = Math.min(3, e.st + 1);
        e.dmgK = 1;
        // Die neue Phase zeigt sich gleich: in Phase 2 zuerst ein Grabschacht, in Phase 3 der Doppelstrahl
        e.nx = e.st == 2 ? SCARAB.digEvery[2] - 1 : 0;
        scarabPhase(e, 'walk');
        e.pt = SCARAB.walk[e.st] * 0.5;
      }
      break;
    case 'sink':
    case 'hunt':
    case 'warn':
    case 'erupt':
    case 'rise':
      scarabDig(e, dt);
      break;
  }

  // Grabkäfer rufen (nicht unter der Erde, nicht beim Kreischen)
  if (SCARAB.call[st] && !scarabUnder(e) && e.ph != 'surge' && (e.callT -= dt) <= 0) {
    e.callT = SCARAB.call[st];
    spawnWave('tomb', new Set([e.x < W / 2 ? 'r' : 'l']));
  }
  return true;
}

/**
 * Druckrunen: Wer auf einer Rune steht, lädt ihren Spiegel. Zu zweit leuchtet er nur, solange jemand darauf steht
 * (plus kurzer Nachlauf hold); allein muss man fill s stehen bleiben, dann hält die Rune charge s. e.mo merkt sich,
 * wer auf welcher Rune steht (Bit je Spiegel), e.mf das Anladen allein (0–1).
 */
function scarabMirrors(e, dt) {
  const C = SCARAB_COOP,
    duo = coopDuo();
  let mo = 0;
  for (let i = 0; i < C.mirrors.length; i++) {
    const on = G.players.some(p => scarabOnPlate(p, i)),
      was = e.mr[i] > 0;
    if (on) mo |= 1 << i;
    if (duo) {
      e.mr[i] = on ? C.hold : Math.max(0, e.mr[i] - dt);
      e.mf[i] = on ? 1 : 0;
    } else if (on) {
      // Allein: kurz anladen, dann ist der Spiegel voll und hält die Ladung, auch wenn man weiterfliegt
      e.mf[i] = Math.min(1, e.mf[i] + dt / C.fill);
      if (e.mf[i] >= 1) e.mr[i] = C.charge;
    } else {
      e.mf[i] = Math.max(0, e.mf[i] - dt * 2);
      e.mr[i] = Math.max(0, e.mr[i] - dt);
    }
    // Klänge nur beim Wechsel: Rune betreten, Spiegel leuchtet auf
    if (on && !(e.mo & (1 << i))) sfx('rune');
    if (!was && e.mr[i] > 0) sfx('glow');
  }
  e.mo = mo;
}

/** Pendeln, Hörnersalven, dann der nächste Angriff (Strahl oder Grabschacht). */
function scarabWalk(e, dt) {
  const st = e.st;
  e.x += (W / 2 + SCARAB.sway * Math.sin(e.t * 0.4) - e.x) * Math.min(1, dt * 2);
  if ((e.fireT -= dt) <= 0) {
    e.fireT = SCARAB.fire[st];
    const n = SCARAB.salvo[st];
    if (G.eb.length + n <= waveShotCap() + 6) aim({ x: e.x, y: e.y + 44 }, 0.22, n);
  }
  if (e.pt < SCARAB.walk[st]) return;
  const every = SCARAB.digEvery[st];
  e.nx++;
  if (every && e.nx % every == 0) {
    // Grabschacht: er versinkt, der Riss beginnt unter ihm
    scarabPhase(e, 'sink');
    Object.assign(e, { sx: e.x, sy: e.y + 30, cx: e.x, cy: e.y + 30 });
    sfx('crumble');
    pfxNet('burst', e.x, e.y + 30, 0.8, '#5a6a70');
    return;
  }
  scarabPhase(e, 'aim');
  // Der Strahl beginnt gerade nach unten und dreht sich erst dann zum Gejagten (wie früher)
  e.ba = 0;
  const p = lockTarget(e);
  e.sb0 = (p.x < e.x ? 1 : -1) * SCARAB.sweep.a; // Fegestrahl beginnt auf der Seite gegenüber dem Gejagten
  e.sb = e.sb0;
  sfx('charge');
}

/**
 * Vorwarnung und Strahl: Der Jagdstrahl dreht sich langsamer zum Ziel, als ein Schiff fliegt. Streicht er über
 * einen geladenen Spiegel, prallt er zurück (recoil). In Phase 3 fegt ein zweiter Strahl hin und her.
 */
function scarabBeam(e, dt) {
  const p = lockTarget(e),
    [ox, oy] = scarabDisc(e),
    want = scarabAngle(ox, oy, p.x, p.y),
    diff = Math.atan2(Math.sin(want - e.ba), Math.cos(want - e.ba)),
    turn = SCARAB.turn[e.st];
  e.ba += clamp(diff, -turn * dt, turn * dt);
  if (e.st == 3) e.sb = scarabSweepAngle(e);
  if (e.ph == 'aim') {
    if (e.pt > SCARAB.aim) {
      scarabPhase(e, 'beam');
      sfx('laser');
    }
    return;
  }
  // Spiegel getroffen? Dann endet der Strahl dort und schlägt zurück
  const hit = scarabMirrorHit(e, e.ba);
  if (hit) {
    e.hm = hit.i;
    e.mr[hit.i] = 0; // die Ladung ist verbraucht
    e.mf[hit.i] = 0;
    scarabPhase(e, 'recoil');
    sfx('crack');
    const M = SCARAB_COOP.mirrors[hit.i];
    pfxNet('burst', M.x, M.y, 1, RELIC_HOT);
    pfxNet('burst', ox, oy, 1.2, '#ffffff');
    addShake(3);
    return;
  }
  // Schaden entlang des Jagdstrahls und (Phase 3) des Fegestrahls
  const rays = [e.ba];
  if (e.st == 3) rays.push(e.sb);
  for (const a of rays) {
    const [dx, dy] = scarabDir(a);
    for (const q of G.players) if (alive(q) && relicRayDist(q.x, q.y, ox, oy, dx, dy) < SCARAB.beamW) hurt(q, SCARAB.beamDmg);
  }
  if (e.pt > SCARAB.beam) scarabBeamEnd(e);
}

/**
 * Winkel des Fegestrahls in Phase 3: fegt nur über die Hälfte gegenüber dem Gejagten, von außen zur Mitte und zurück
 * (aus der Zustandszeit, damit er gleichmäßig läuft). So bleibt dem Gejagten seine Seite zum Locken.
 */
function scarabSweepAngle(e) {
  const k = e.ph == 'aim' ? 0 : e.pt,
    S = SCARAB.sweep;
  return e.sb0 * (S.min + (1 - S.min) * (0.5 + 0.5 * Math.cos(k * S.sp)));
}

/**
 * Strahl zu Ende ohne Spiegel: Nur jeder oldEvery-te Strahl lässt ihn kurz aufbäumen (alter Weg, wenig Schaden),
 * sonst geht es gleich weiter.
 */
function scarabBeamEnd(e) {
  e.n++;
  if (e.n % SCARAB.oldEvery == 0) {
    scarabPhase(e, 'rear');
    e.rearT = SCARAB.rearOld;
    e.dmgK = coopDuo() ? SCARAB.oldDuo : SCARAB.oldSolo;
    sfx('open');
    return;
  }
  scarabNext(e);
}

/** Der Strahl hat den Spiegel getroffen: Er stürzt auf den Rücken und zeigt lange den Bauch (Koop-Zug). */
function scarabFlip(e) {
  const duo = coopDuo();
  scarabPhase(e, 'flip');
  e.rearT = duo ? SCARAB_COOP.open : SCARAB_COOP.openSolo;
  e.dmgK = duo ? SCARAB_COOP.dmg : SCARAB_COOP.dmgSolo;
  coopMark(e);
  sfx('shieldDown');
  pfxNet('burst', e.x, e.y, 1.3, RELIC_GLOW);
}

/** Nach dem Aufbäumen oder Liegen: wieder pendeln, der andere Pilot wird gejagt. */
function scarabNext(e) {
  scarabPhase(e, 'walk');
  e.dmgK = 1;
  e.hm = -1;
  nextLock(e);
}

/** Phasenschwelle: kreischen, Runen gleißen, Splitterring; unverwundbar bis zur nächsten Phase. */
function scarabSurge(e) {
  scarabPhase(e, 'surge');
  e.dmgK = 1;
  e.hm = -1;
  sfx('bossRage');
  addShake(4);
  pfxNet('burst', e.x, e.y, 1.4, RELIC_HOT);
  if (G.eb.length < waveShotCap() + 6) ring(e.x, e.y + 20, 14, ebs() * 0.8, R(0, 1));
}

/**
 * Grabschacht (Phase 2 und 3): 'sink' er versinkt, 'hunt' ein Lichtriss jagt unter dem Boden dem Gejagten nach,
 * 'warn' der Riss steht und ein roter Ring pulsiert, 'erupt' er bricht dort mit einem Splitterring hervor,
 * 'rise' er kriecht zurück auf seine Ruhehöhe. Unter der Erde ist er unsichtbar und unverwundbar (e.hid).
 */
function scarabDig(e, dt) {
  const D = SCARAB.dig;
  switch (e.ph) {
    case 'sink':
      if (e.pt > D.sink) {
        e.hid = 1;
        scarabPhase(e, 'hunt');
      }
      break;
    case 'hunt': {
      // Der Riss kriecht zum Gejagten (etwas langsamer als ein Schiff), bleibt aber im Feld
      const p = lockTarget(e),
        dx = p.x - e.cx,
        dy = p.y - e.cy,
        d = Math.hypot(dx, dy) || 1,
        v = D.v[e.st] * dt;
      e.cx += (dx / d) * Math.min(v, d);
      e.cy += (dy / d) * Math.min(v, d);
      e.cy = clamp(e.cy, 120, H - 40);
      if (((e.t * 8) | 0) != (((e.t - dt) * 8) | 0)) pfxSmoke(e.cx + R(-8, 8), e.cy, 1, '#5a6a70', 8, 0.4, 1.0);
      if (e.pt > D.hunt) {
        scarabPhase(e, 'warn');
        sfx('warn');
      }
      break;
    }
    case 'warn':
      if (e.pt > D.warn) {
        // Hervorbrechen: Trefferkreis, Splitterring, er steht kurz tief im Feld
        e.hid = 0;
        e.noRam = 1; // er bricht hervor, das Rammen übernimmt der Trefferkreis
        e.x = e.cx;
        e.y = e.cy;
        scarabPhase(e, 'erupt');
        for (const q of G.players) if (alive(q) && Math.hypot(q.x - e.cx, q.y - e.cy) < D.r) hurt(q, D.dmg);
        if (G.eb.length < waveShotCap() + 8) ring(e.cx, e.cy, D.shards, ebs() * 0.9, R(0, 1));
        sfx('crumble');
        addShake(3);
        pfxNet('burst', e.cx, e.cy, 1.4, RELIC_GLOW);
      }
      break;
    case 'erupt':
      if (e.pt > 0.35) scarabPhase(e, 'rise');
      break;
    case 'rise':
      // Zurück nach oben, dabei schon wieder Richtung Mitte
      e.y += (SCARAB.ty[e.st] - e.y) * Math.min(1, dt * 2.6);
      e.x += (W / 2 - e.x) * Math.min(1, dt * 1.2);
      if (e.pt > D.rise) {
        e.noRam = 0;
        scarabNext(e);
        e.lock = (e.lock + G.players.length - 1) % G.players.length; // nach dem Graben jagt der Strahl denselben weiter
        nextLock(e);
      }
      break;
  }
}

/* ---------- Treffer (aus sectorHit über SEC_EXT.hit) ---------- */

/**
 * Schuss bl trifft den Skarabäus. false = Schaden zählt (nur auf dem Rücken oder kurz aufgebäumt), true = Schuss
 * prallt am Panzer ab. Treffer auf den Bauch: Bauchschilde blitzen, Klang.
 */
function scarabHit(e, bl) {
  if (scarabOpen(e)) {
    if (!(e.hitF > 0)) sfx('sacHit');
    e.hitF = 0.12;
    return false;
  }
  clink(bl);
  e.shellF = 0.1;
  return true;
}

/* ---------- Zeichnen ---------- */

/** Skarabäus-Sprite (aus drawSectorEnemy über SEC_EXT.draw): Flügel, Körper, Runenscheibe, Bauchglühen. */
function scarabDraw(e) {
  const x = lx(e.x),
    y = lx(e.y),
    fl = e.flash > 0 || e.ph == 'surge', // Kreischen an der Schwelle: das Sprite blitzt weiß (auch "Klassisch")
    open = scarabOpen(e);
  if (e.hid) return true; // unter der Erde: nur der Riss (scarabBelow)
  // Versinken/Hervorbrechen: Staubwolken, das Sprite taucht ab bzw. auf (durchsichtig)
  let a = 1;
  if (e.ph == 'sink') a = 1 - e.pt / SCARAB.dig.sink;
  else if (e.ph == 'erupt') a = Math.min(1, 0.3 + e.pt * 3);
  // Phase 3: Flügeldecken gespreizt hinter dem Leib (zittern im Flug)
  if (e.st == 3 && !open && e.ph != 'sink') {
    const W2 = SP.scarabWing,
      flap = Math.sin(e.t * 14) * 1.5;
    gxImg(W2.img, x - 46 - W2.w / 2 + 14, y - 34 + flap, { a, flip: false });
    gxImg(W2.img, x + 46 - W2.w / 2 - 14, y - 34 - flap, { a, flip: true });
    // Glühende Kanten der Flügel, auch bei "Klassisch" sichtbar
    coopSpot(x - 52, y + 2 + flap, 1.5, RELIC_HOT, 0.7 * a);
    coopSpot(x + 52, y + 2 - flap, 1.5, RELIC_HOT, 0.7 * a);
  }
  if (open) {
    // Bauch offen: weißes (Spiegel) oder türkises (alter Weg) Glühen, Treffer blitzen auf
    const col = e.ph == 'flip' ? RELIC_HOT : RELIC_GLOW;
    gxGlow(x, y, 34, col, 0.18 + 0.08 * Math.sin(tt * 9) + (e.hitF > 0 ? 0.2 : 0));
  }
  const s = open ? SP.en_scarabRear : SP.en_scarab,
    dy = open ? -6 : 0;
  if (a >= 1) spr(s, e.x, e.y + dy * 2, { sh: 10, fl });
  else gxImg(s.img, x - (s.w >> 1), y - (s.h >> 1), { a });
  if (open) {
    // Auf dem Rücken: Beine zappeln (Striche), Bauchschilde blitzen bei Treffern (fest, auch "Klassisch")
    for (const sd of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const lx0 = x + sd * 26,
          ly0 = y - 18 + i * 14,
          k = Math.sin(e.t * 22 + i * 2 + sd) * 4;
        gxLine(lx0, ly0, lx0 + sd * 14, ly0 - 6 + k, 2, '#0e1a1c', 1);
      }
    if (e.hitF > 0) coopSpot(x, y, 6, '#ffffff', 0.9);
    // Rückenlage nach dem Spiegel: Lebenszeit als schmaler Balken ohne Schrift unter ihm
    if (e.ph == 'flip') {
      const k = Math.max(0, 1 - e.pt / e.rearT);
      gxRect(x - 20, y + 40, 40 * k, 2, '#ffffff', 0.8);
    }
    return true;
  }
  if (e.ph == 'sink' || e.ph == 'erupt') return true;
  // Runenscheibe zwischen den Hörnern: dreht sich, beim Laden schneller und heller
  const [ox, oy] = scarabDisc(e),
    dx = lx(ox),
    dyy = lx(oy),
    charge = e.ph == 'aim' ? e.pt / SCARAB.aim : e.ph == 'beam' || e.ph == 'recoil' ? 1 : e.ph == 'surge' ? 1 : 0.2;
  gxGroup({ x: dx, y: dyy, px: dx, py: dyy, rot: tt * (1 + charge * 6) });
  spr(SP.scarabDisc, ox, oy);
  gxEndGroup();
  gxGlow(dx, dyy, 8 + charge * 12, e.ph == 'recoil' ? '#ffffff' : RELIC_GLOW, 0.3 + charge * 0.5);
  if (charge > 0.6) coopSpot(dx, dyy, 2, RELIC_HOT, charge);
  // Panzer klirrt bei Treffern in der falschen Lage: kurzer heller Funke am Rand
  if (e.shellF > 0) coopSpot(x + R(-20, 20), y + R(-20, 10), 1.5, '#e0fff8', 0.8);
  // Kreischen an der Phasenschwelle: die Runen des Panzers gleißen
  if (e.ph == 'surge') gxGlow(x, y, 48, RELIC_HOT, 0.4 + 0.3 * Math.sin(tt * 30));
  return true;
}

/**
 * Unter den Gegnern: Druckrunen mit Leitung zum Spiegel, die Spiegel selbst, der Lichtriss des Grabschachts.
 * Geladene Runen und Spiegel nutzen eigene helle Sprites, damit sie auch bei "Klassisch" ohne Lichter klar sind.
 */
function scarabBelow() {
  const e = scarabFind();
  if (!e || e.y < -40) return;
  const C = SCARAB_COOP,
    duo = coopDuo();
  C.mirrors.forEach((M, i) => {
    const lit = scarabLit(e, i),
      mx = lx(M.x),
      my = lx(M.y),
      px = lx(M.px),
      py = lx(M.py);
    // Druckrune: hell, solange sie lädt oder hält; allein zeigt ein Ring das Anladen
    spr(lit ? SP.scarabPlateLit : SP.scarabPlate, M.px, M.py);
    if (lit) gxGlow(px, py, 16, RELIC_GLOW, 0.45);
    if (!duo && e.mf[i] > 0 && e.mf[i] < 1) gxRing(px, py, 6 + e.mf[i] * 12, 3 + e.mf[i] * 7, RELIC_HOT, 0.9);
    // Leitung von der Rune zum Spiegel: Punkte im Boden; allein erlöschen sie von der Rune her (Restladung)
    const n = 14,
      left = duo ? (lit ? 1 : 0) : e.mr[i] / C.charge;
    for (let j = 0; j <= n; j++) {
      const k = j / n,
        on = k > 1 - left,
        qx = px + (mx - px) * k,
        qy = py + (my + 12 - py) * k;
      gxRect(snap(qx), snap(qy), 2, 2, on ? RELIC_HOT : '#0d5a4c', on ? 0.95 : 0.6);
    }
    // Spiegel mit Schatten; geladen leuchtet die Fläche
    spr(lit ? SP.scarabMirrorLit : SP.scarabMirror, M.x, M.y, { sh: 4 });
    if (lit) gxGlow(mx, my - 4, 22 + Math.sin(tt * 8) * 3, RELIC_GLOW, 0.5);
  });
  // Lichtriss des Grabschachts: von der Stelle, an der er versank, bis zum Kopf (zackig, fest, auch "Klassisch")
  if (e.ph == 'hunt' || e.ph == 'warn') {
    const pts = scarabCrackPts(e);
    for (let j = 1; j < pts.length; j++) {
      const [x0, y0] = pts[j - 1],
        [x1, y1] = pts[j];
      gxLine(lx(x0), lx(y0), lx(x1), lx(y1), 2, '#0c1214', 0.9);
      coopLine(lx(x0), lx(y0), lx(x1), lx(y1), 1, j > pts.length - 3 ? RELIC_HOT : RELIC_GLOW, 0.8);
    }
    const hx = lx(e.cx),
      hy = lx(e.cy);
    coopSpot(hx, hy, 2.5, RELIC_HOT, 0.9);
    if (e.ph == 'warn') {
      // Gleich bricht er hervor: roter, schneller werdender Ring in Größe des Trefferkreises
      const blink = ((tt * (8 + e.pt * 16)) | 0) % 2,
        r = lx(SCARAB.dig.r);
      for (const d of [0, 1, 2]) gxRing(hx, hy, r - d, r * 0.55 - d, RELIC_CURSE, blink ? 0.95 : 0.45);
      gxGlow(hx, hy, r, RELIC_CURSE, 0.25);
    }
  }
}

/** Punkte des Lichtrisses vom Anfang bis zum Kopf, leicht gezackt (fest aus der Lage berechnet, flackert nicht). */
function scarabCrackPts(e) {
  const pts = [],
    len = Math.hypot(e.cx - e.sx, e.cy - e.sy),
    n = Math.max(2, Math.ceil(len / 26)),
    nx = -(e.cy - e.sy) / (len || 1),
    ny = (e.cx - e.sx) / (len || 1);
  for (let j = 0; j <= n; j++) {
    const k = j / n,
      wob = j == 0 || j == n ? 0 : Math.sin(j * 2.7 + e.sx * 0.01) * 10;
    pts.push([e.sx + (e.cx - e.sx) * k + nx * wob, e.sy + (e.cy - e.sy) * k + ny * wob]);
  }
  return pts;
}

/**
 * Über allem: die Strahlen. Vorwarnung als flackernde Punktlinie, dann ein breiter Runenstrahl; am geladenen
 * Spiegel endet der Strahl, beim Rückprall läuft ein weißer Strahl vom Spiegel zurück in die Scheibe.
 */
function scarabAbove() {
  const e = scarabFind();
  if (!e || e.hid) return;
  const [ox, oy] = scarabDisc(e),
    X = lx(ox),
    Y = lx(oy),
    len = 420;
  if (e.ph == 'aim') {
    const a = ((tt * 14) | 0) % 2 ? 0.8 : 0.3;
    const lines = [e.ba];
    if (e.st == 3) lines.push(scarabSweepAngle(e));
    for (const ang of lines) {
      const [dx, dy] = scarabDir(ang);
      for (let d = 10; d < len; d += 6) gxRect(snap(X + dx * d), snap(Y + dy * d), 1, 1, RELIC_GLOW, a * (1 - d / len / 1.5));
    }
    return;
  }
  if (e.ph == 'beam') {
    const k = Math.min(1, e.pt * 6, (SCARAB.beam - e.pt) * 6);
    scarabDrawRay(X, Y, e.ba, len, RELIC_GLOW, k);
    if (e.st == 3) scarabDrawRay(X, Y, e.sb, len, RELIC_GLOW, k * 0.85);
    return;
  }
  if (e.ph == 'recoil' && e.hm >= 0) {
    // Rückprall: Strahl bis zum Spiegel, weißer Strahl zurück, Scheibe gleißt
    const M = SCARAB_COOP.mirrors[e.hm],
      d = Math.hypot(M.x - ox, M.y - oy) / 2,
      k = 1 - e.pt / SCARAB.recoil;
    scarabDrawRay(X, Y, e.ba, d, RELIC_GLOW, 1);
    coopLine(lx(M.x), lx(M.y), X, Y, 3, '#ffffff', 0.9 * k + 0.1);
    gxGlowLine(lx(M.x), lx(M.y), X, Y, 12, RELIC_HOT, 0.7 * k);
    gxGlow(X, Y, 30, '#ffffff', 0.8 * k);
  }
}

/** Einen Runenstrahl ab (X, Y) in Spielpixeln im Winkel a zeichnen, len lang, Stärke k (0–1). */
function scarabDrawRay(X, Y, a, len, col, k) {
  const [dx, dy] = scarabDir(a),
    x1 = X + dx * len,
    y1 = Y + dy * len;
  gxLine(X, Y, x1, y1, 8, col, 0.45 * k);
  gxLine(X, Y, x1, y1, 3, '#ffffff', 0.85 * k);
  gxGlowLine(X, Y, x1, y1, 14, col, 0.6 * k);
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/** Länge des Jagdstrahls bis zum Spiegel, an dem er gerade endet (sonst unendlich). */
function scarabBeamLen(e) {
  const hit = scarabMirrorHit(e, e.ba);
  return hit ? hit.d : 1e9;
}

/** Gefahr an (x, y) für den Bot: Strahlen (auch kurz vor dem Feuern), roter Ring des Grabschachts, Riss-Kopf. */
function scarabBotDanger(x, y) {
  const e = scarabFind();
  if (!e) return 0;
  const near = (d, r) => (d < r ? 3e5 * (1 - d / r) + 1e4 : 0);
  let d = 0;
  if (e.ph == 'aim' || e.ph == 'beam') {
    const [ox, oy] = scarabDisc(e),
      rays = [[e.ba, scarabBeamLen(e)]];
    if (e.st == 3) rays.push([e.ph == 'aim' ? scarabSweepAngle(e) : e.sb, 1e9]);
    for (const [a, l] of rays) {
      const [dx, dy] = scarabDir(a),
        s = (x - ox) * dx + (y - oy) * dy;
      if (s < l) d += near(relicRayDist(x, y, ox, oy, dx, dy), SCARAB.beamW + 50);
    }
  }
  if (e.ph == 'warn' || e.ph == 'hunt') d += near(Math.hypot(x - e.cx, y - e.cy), SCARAB.dig.r + (e.ph == 'warn' ? 40 : 10));
  return d;
}

/**
 * Ziel des Bots für den Koop-Zug (aus miniGoal). Gelockt wird über den Spiegel auf der Seite des Gejagten.
 * Zu zweit steht der Partner auf dessen Rune, der Gejagte wartet auf der Innenseite und lockt den Strahl dann
 * hinter den Spiegel. Allein erst die Rune anladen (spät im Pendeln oder in der Vorwarnung), dann locken.
 * Offen: unter ihn. Unter der Erde oder beim Kreischen null (dann weicht er nur aus). low = Flughöhe des Bots.
 */
function scarabBotGoal(e, p, duo, low) {
  if (scarabOpen(e)) return [e.x + (duo ? (p.i ? 24 : -24) : 0), low];
  if (scarabUnder(e) || e.ph == 'erupt' || e.ph == 'rise' || e.ph == 'surge' || e.ph == 'recoil') return null;
  const C = SCARAB_COOP,
    [ox, oy] = scarabDisc(e),
    ang = C.mirrors.map(M => scarabAngle(ox, oy, M.x, M.y)),
    hp = G.players[e.lock] || p,
    k = hp.x < e.x ? 0 : 1, // der Spiegel auf der Seite des Gejagten (durch die Warnlinie fliegt man nicht)
    M = C.mirrors[k],
    plate = [M.px, M.py],
    wait = [M.x, low],
    lure = () => {
      // Hinter dem Spiegel: ein gutes Stück weiter außen als der Spiegel, an der Seitenwand
      const a = ang[k] + Math.sign(ang[k]) * 0.3,
        x = M.px < W / 2 ? 90 : W - 90;
      return [x, clamp(oy + (x - ox) / Math.tan(a), 260, low)];
    };
  const hunted = p.i == e.lock,
    luring = e.ph == 'aim' || e.ph == 'beam';
  if (duo) {
    if (!hunted) return plate;
    return luring && scarabLit(e, k) ? lure() : wait;
  }
  // Allein: spät im Pendeln oder in der Vorwarnung anladen, dann gleich hinter den Spiegel locken
  const late = e.ph == 'aim' || (e.ph == 'walk' && e.pt > SCARAB.walk[e.st] - 0.9);
  if (!scarabLit(e, k)) return late ? plate : wait;
  return luring ? lure() : wait;
}

/* ---------- Anmeldung ---------- */

SEC_EXT.push({
  /** Mini-Boss der Gruft erzeugen. */
  mini: th => th == 'relic' && (scarabSpawn(), true),
  upd: (e, dt) => (e.k == 'scarab' ? scarabUpd(e, dt) : false),
  hit: (e, bl) => (e.k == 'scarab' ? scarabHit(e, bl) : false),
  draw: e => (e.k == 'scarab' ? scarabDraw(e) : false),
  below: scarabBelow,
  above: scarabAbove,
  botDanger: scarabBotDanger
});

/* Koop-Zug des Mini-Bosses (js/coop.js: Abzeichen mini_duo/mini_all) */
COOP_MINI.scarab = SCARAB_COOP;
COOP_KINDS.push('scarab');

/* Kleine Boss-Bühne (js/bossshow.js): Name, Farbe, Todesart */
MINI_SHOW.scarab = { name: 'Skarabäuswächter', col: '#2af0c8', die: 'crumble' };
