/* Biostorm · Panzerzug, Mini-Boss der Station Kerberos (ab v0.6.2, Phil 2026-12-14: "viel zu leicht").
   Vorher fuhr der Zug nur oben hin und her und schoss alle ~0,75 s eine einzelne Kugel; die Kupplungen ließen sich
   jederzeit zerschießen. Jetzt hat er drei Bausteine (Phils Wahl "Komplettpaket"):

   A  Waffen je Wagen: Die Wagen feuern reihum, jeder mit eigener Waffe (Rolle = Platz j im Zug):
        j 0 Lok           Flammenpflug: dichter Feuerfächer aus dem Pflug auf den nächsten Piloten
        j 1 Mörserwagen   Mörser: Granate im Bogen, der Einschlag wird am Boden als Zielkreis markiert
        j 2 Geschützwagen Sperrfeuer: breiter Fächer senkrecht nach unten mit schmalen Lücken
        j 3 Schlusswagen  Minen: wirft blinkende Minen ab, die über das Feld rutschen
   B  Abkoppeln als Phasen: Fällt eine Kupplung, reißt der Wagen dahinter ab, stürzt brennend und sich drehend
      durchs Feld (Rammen tut weh) und explodiert unten. Der Restzug fährt schneller und feuert öfter. Fällt die
      letzte Kupplung, bleibt die Lok allein: Sie dreht den Pflug nach unten, zielt auf einen Piloten (Warnspur am
      Boden), rammt senkrecht durchs Feld, prallt zurück und liegt kurz offen (glühender Kessel = verwundbar).
   C  Stauchen ist Pflicht: Die Kupplungen sind gepanzert. Nur wenn der Zug gestaucht ist (Bremslichter an Lok und
      letztem Wagen kurz nacheinander treffen, zu zweit von beiden Piloten, js/coop.js), glüht die hinterste
      Kupplung weiß und nimmt Schaden. Allein gilt ein längeres Zeitfenster (COOP_MINI.train.winSolo).

   Zustand: G.train (geht mit dem Snapshot an den Gast) mit Fahrposition x/y/dir, Phase, Waffentakt, Mörsergranaten
   mo und, sobald die Lok allein ist, lok (Rammzyklus). Die Wagen (k 'train', j 0–3) und Kupplungen (k 'coupling',
   mini) sind normale Gegner in G.en; abgerissene Wagen tragen der = 1. Keine Text-Hinweise: Bremslichter, Glühen,
   Zielkreise, Warnspur und Klänge zeigen, was zu tun ist.

   Anbindung über SEC_EXT (js/sector.js): mini, upd, hit, draw, kill, update, below, above, botGoal, botDanger.
   Koop-Zug (Stauchen) und Bremslichter in js/coop.js, Sprites der Wagen in js/sector.js bzw. js/kerbart.js (Variante Z).
   Globale Namen mit train/TRAIN_. */

/* ---------- Werte ---------- */

/**
 * Stellschrauben des Panzerzugs. Listen mit drei Werten gelten je Phase (3, 2 bzw. 1 Kupplung übrig).
 * speed Fahrt (Logikpixel/s), cycle Pause zwischen zwei Waffen (s), y Fahrhöhe, gap Wagenabstand.
 * flame: n Kugeln, spread Abstand (rad), k Tempo relativ zu den Wellen-Kugeln.
 * mortar: n Granaten je Salve, fuse Flugzeit (s), r Explosionsradius, dmg Schaden, ring Kugeln danach, lift Bogenhöhe.
 * barrage: n Kugeln des Fächers, spread Abstand (rad). mines: n Minen, vy Anfangstempo nach unten.
 * derail: abgerissener Wagen; vx/vy Anfangstempo, g Schwerkraft, spin Drehung (rad/s), ring Kugeln beim Aufschlag.
 * ram: Lok allein; hp Energie (× Balance, zu zweit × COOP_HP), turn Pflug nach unten drehen (s), aim Zielen (s,
 * davon tel s mit fester Spur), follow Tempo beim Zielen, dive Sturz (px/s), floor tiefster Punkt (Abstand zum
 * unteren Rand), up Rückprall bis zu dieser Höhe, stun so lange offen (s), back Steigen (px/s), ring Feuerkranz beim
 * Aufrichten.
 */
const TRAIN = {
  y: 110,
  gap: 76,
  speed: [105, 125, 150],
  cycle: [1.5, 1.2, 0.95],
  flame: { n: 5, spread: 0.13, k: 1.15 },
  mortar: { n: [1, 2, 2], fuse: 1.25, r: 38, dmg: 20, ring: 5, lift: 90 },
  barrage: { n: 9, spread: 0.17 },
  mines: { n: 3, vy: 140 },
  derail: { vx: 70, vy: 30, g: 320, spin: 2.6, ring: 8 },
  ram: { hp: 34, turn: 0.6, aim: 1.6, tel: 0.75, follow: 300, dive: 620, floor: 46, up: 300, stun: 2.1, back: 170, ring: 10 }
};

/* ---------- Kleine Helfer ---------- */

/** Noch angekoppelte Wagen des laufenden Zugs (Lok zuerst). */
function trainCars() {
  const T = G.train;
  if (!T) return [];
  return G.en.filter(e => e.k == 'train' && !e.dead && !e.der && e.tid == T.id).sort((a, b) => a.j - b.j);
}
/** Noch heile Kupplungen des laufenden Zugs (vorderste zuerst). */
function trainCouplings() {
  const T = G.train;
  if (!T) return [];
  return G.en.filter(e => e.k == 'coupling' && !e.dead && e.tid == T.id).sort((a, b) => a.j - b.j);
}
/** Lok-Gegner (j 0) des laufenden Zugs oder null. */
const trainLok = () => trainCars().find(e => e.j == 0) || null;

/**
 * Ende des Zugs, an dem Wagen e hängt: 0 = Lok, 1 = letzter angekoppelter Wagen, -1 = Mittelwagen
 * (oder Lok allein bzw. abgerissen). Nur die beiden Enden tragen Bremslichter für das Stauchen (js/coop.js).
 */
function trainEndSide(e) {
  const T = G.train;
  if (!T || T.lok || e.der) return -1;
  const cars = trainCars();
  if (cars.length < 2) return -1;
  if (e == cars[0]) return 0;
  if (e == cars[cars.length - 1]) return 1;
  return -1;
}

/** Die hinterste heile Kupplung (nur sie kann brechen), oder null. */
function trainRearCoupling() {
  const list = trainCouplings();
  return list.length ? list[list.length - 1] : null;
}

/** Kupplung e ist gerade verwundbar: Zug gestaucht und e ist die hinterste. */
function trainCouplingOpen(e) {
  const T = G.train;
  return !!(T && T.squeeze > 0 && e == trainRearCoupling());
}

/** Phase des angekoppelten Zugs: 0 (drei Kupplungen) bis 2 (eine Kupplung). */
const trainPhase = () => clamp(3 - trainCouplings().length, 0, 2);

/** Abprall eines Spielerschusses an der Panzerung. */
function trainBounce(bl) {
  clink(bl);
  return true;
}

/** Klang, falls vorhanden, sonst Ersatz. */
const trainSfx = (k, alt) => sfx(sfxHas(k) ? k : alt);

/* ---------- Auftritt ---------- */

/** Erzeugt den Zug: vier Wagen in Reihe, drei Kupplungen dazwischen; fährt von links ein. */
function trainSpawn() {
  const id = Math.random();
  G.train = { x: -200, dir: 1, y: TRAIN.y, id, fireT: 2, turn: 0, mo: [], mt: 0, ph: 0, lok: null };
  for (let j = 0; j < 4; j++) G.en.push(mkE('train', { x: -200 - j * TRAIN.gap, y: TRAIN.y, j, tid: id, rot: 0 }));
  for (let j = 0; j < 3; j++) G.en.push(mkE('coupling', { x: -200 - j * TRAIN.gap - TRAIN.gap / 2, y: TRAIN.y, j, tid: id, mini: 1 }));
}

/* ---------- Fahrt und Waffen (Gastgeber, einmal pro Bild) ---------- */

/** Ganzer Zug pro Bild: Fahrt, Waffentakt, Mörser, abgerissene Wagen, Lok allein. */
function trainUpdate(dt) {
  const T = G.train;
  if (!T) return;
  // Phasenwechsel melden (Restzug wird schneller): kurzes Aufheulen
  const ph = trainPhase();
  if (ph != T.ph && !T.lok) {
    T.ph = ph;
    trainSfx('bossRage', 'alarm');
  }
  trainMortarTick(dt);
  for (const e of G.en) if (e.k == 'train' && e.der && !e.dead && e.tid == T.id) trainDerailTick(e, dt);
  if (T.lok) return trainLokTick(dt);

  // Gestaucht (Koop-Zug, js/coop.js): Der Zug steht still
  if (!coopTrainHold(T, dt)) T.x += T.dir * TRAIN.speed[ph] * dt;
  // Wendet, sobald die vorderste bzw. hinterste heile Kupplung nah an den Rand kommt (so bleiben sie erreichbar).
  // Der Zug fährt erst ein (T.x startet bei -200): gewendet wird nur in Fahrtrichtung.
  const cx = trainCouplings().map(e => T.x - e.j * TRAIN.gap - TRAIN.gap / 2);
  if (cx.length) {
    if (T.dir > 0 && Math.max(...cx) > W - 70) T.dir = -1;
    if (T.dir < 0 && Math.min(...cx) < 70) T.dir = 1;
  }
  // Waffen reihum: Jeder angekoppelte Wagen im Bild feuert der Reihe nach seine eigene Waffe
  T.fireT -= dt;
  if (T.fireT <= 0) {
    T.fireT = TRAIN.cycle[ph];
    const cars = trainCars().filter(e => e.x > 20 && e.x < W - 20);
    if (cars.length) {
      const car = cars[T.turn % cars.length];
      T.turn++;
      trainFire(car, ph);
    }
  }
}

/** Wagen car feuert die Waffe seines Platzes j (Phase ph bestimmt die Stärke). */
function trainFire(car, ph) {
  const cap = waveShotCap();
  switch (car.j) {
    case 0: {
      // Flammenpflug: dichter Fächer aus der Pflugspitze (rechts) auf den nächsten Piloten
      const C = TRAIN.flame,
        nx = car.x + 30,
        p = target(nx, car.y),
        a = Math.atan2(p.y - car.y, p.x - nx);
      if (G.eb.length + C.n > cap) return;
      for (let i = 0; i < C.n; i++) eShot(nx, car.y + 6, a + (i - (C.n - 1) / 2) * C.spread, waveShotSpeed() * C.k);
      pfxNet('burst', nx, car.y + 6, 0.7, '#ff8a2a');
      return;
    }
    case 1: {
      // Mörser: Granaten im Bogen; Ziel = Pilot (zu zweit abwechselnd), die zweite Granate etwas versetzt
      const C = TRAIN.mortar,
        T = G.train,
        live = G.players.filter(alive);
      if (!live.length) return;
      for (let i = 0; i < C.n[ph]; i++) {
        const p = live[(T.mt + i) % live.length],
          off = i && live.length < 2 ? R(-1, 1) * 80 : R(-12, 12);
        T.mo.push({ sx: car.x, sy: car.y, x: clamp(p.x + off, 30, W - 30), y: clamp(p.y + R(-10, 10), 60, H - 30), t: 0 });
      }
      T.mt++;
      trainSfx('lock', 'tick');
      pfxNet('burst', car.x, car.y - 8, 0.5, '#ffcf6a');
      return;
    }
    case 2: {
      // Sperrfeuer: breiter Fächer senkrecht nach unten, die Lücken sind schmal
      const C = TRAIN.barrage;
      if (G.eb.length + C.n > cap) return;
      const off = R(-0.5, 0.5) * C.spread; // Lücken wandern, damit man sich nicht an einer Stelle einrichtet
      for (let i = 0; i < C.n; i++) eShot(car.x, car.y + 12, Math.PI / 2 + off + (i - (C.n - 1) / 2) * C.spread, waveShotSpeed());
      return;
    }
    case 3: {
      // Minen: rutschen unterschiedlich weit ins Feld und zerfallen später in einen Ring (Mine in js/sector.js)
      const C = TRAIN.mines;
      for (let i = 0; i < C.n; i++) G.en.push(mkE('mine', { x: car.x + R(-24, 24), y: car.y + 16, t: R(0, 0.6), vy: C.vy * (0.6 + i * 0.45) }));
      trainSfx('open', 'tick');
    }
  }
}

/** Mörsergranaten fliegen; am Ziel explodieren sie (Schaden im Radius, dazu ein kleiner Kugelring). */
function trainMortarTick(dt) {
  const T = G.train,
    C = TRAIN.mortar;
  for (const m of T.mo) {
    m.t += dt;
    if (m.t < C.fuse) continue;
    m.dead = 1;
    explode(m.x, m.y, 18, '#ff8a2a', 1, 'short');
    sfx('boom');
    for (const p of G.players) if (alive(p) && Math.hypot(p.x - m.x, p.y - m.y) < C.r) hurt(p, C.dmg);
    if (G.eb.length + C.ring <= waveShotCap()) ring(m.x, m.y, C.ring, waveShotSpeed() * 0.6, R(0, 1));
  }
  T.mo = T.mo.filter(m => !m.dead);
}

/* ---------- Abkoppeln (Baustein B) ---------- */

/** Kupplung e ist gebrochen: Alles dahinter reißt ab. Ist es die letzte, bleibt die Lok allein. */
function trainBreak(e) {
  const T = G.train;
  if (!T || e.tid != T.id) return;
  for (const o of G.en) {
    if (o.dead || o.tid != T.id) continue;
    // Wagen hinter der Bruchstelle stürzen ab
    if (o.k == 'train' && !o.der && o.j > e.j) {
      o.der = 1;
      o.vx = T.dir * TRAIN.derail.vx * R(0.6, 1.2);
      o.vy = TRAIN.derail.vy;
      o.spin = (Math.random() < 0.5 ? -1 : 1) * TRAIN.derail.spin;
    }
    // Kupplungen dahinter (nur möglich, wenn die Pulsbombe eine vordere traf) brechen mit
    if (o.k == 'coupling' && o.j > e.j) {
      o.dead = 1;
      explode(o.x, o.y, 10, '#ffb02e', 0, 'short');
    }
  }
  trainSfx('crack', 'boom');
  T.squeeze = 0;
  if (T.pair) T.pair.t[0] = T.pair.t[1] = 0;
  if (!trainCouplings().filter(o => o != e).length) trainLokStart();
}

/** Abgerissener Wagen: stürzt sich drehend nach unten und explodiert am unteren Rand. */
function trainDerailTick(e, dt) {
  const C = TRAIN.derail;
  e.vy += C.g * dt;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.rot = (e.rot || 0) + e.spin * dt;
  // brennt: ab und zu eine Feuerwolke (geht als Ereignis an den Gast)
  e.smk = (e.smk || 0) - dt;
  if (e.smk <= 0) {
    e.smk = 0.12;
    pfxNet('burst', e.x + R(-16, 16), e.y + R(-10, 10), 0.4, '#ff7a2a');
  }
  if (e.y > H - 30 || e.x < -60 || e.x > W + 60) {
    e.dead = 1;
    explode(e.x, Math.min(e.y, H - 30), 26, '#ffb02e', 1, 'short');
    sfx('boomBig');
    addShake(3);
    if (G.eb.length + C.ring <= waveShotCap()) ring(e.x, Math.min(e.y, H - 30), C.ring, waveShotSpeed() * 0.55, R(0, 1));
  }
}

/* ---------- Lok allein (Rammvorstoß) ---------- */

/** Letzte Kupplung gebrochen: Die Lok wird zum Mini-Boss mit eigener Energie und beginnt den Rammzyklus. */
function trainLokStart() {
  const T = G.train,
    e = trainLok();
  if (!e) return;
  const duo = G.players.length > 1 && G.players.every(alive);
  e.mini = 1;
  // Die Lok entsteht erst im Kampf, spawnMini (js/sector.js) verrechnet miniHp für sie nicht. Nur die Erleichterung gilt
  // auch hier, der Aufschlag von Koop Hart nicht (war dort nie dabei).
  e.hp = e.max = TRAIN.ram.hp * bal().hp * (duo ? COOP_HP : 1) * Math.min(1, diffK('miniHp'));
  e.dmgK = 1;
  T.lok = { st: 'turn', t: 0, tx: e.x, who: 0 };
  trainSfx('bossRage', 'alarm');
}

/** Ist die Lok gerade offen (Kessel glüht nach dem Rückprall)? */
const trainLokOpen = () => !!(G.train && G.train.lok && G.train.lok.st == 'stun');

/**
 * Rammzyklus der Lok: drehen (Pflug nach unten) → zielen (folgt einem Piloten, zuletzt feste Warnspur) → Sturz durchs
 * ganze Feld → Rückprall nach oben → offen liegen (verwundbar) → steigen mit Feuerkranz → wieder zielen.
 */
function trainLokTick(dt) {
  const T = G.train,
    L = T.lok,
    C = TRAIN.ram,
    e = trainLok();
  if (!e) return;
  L.t += dt;
  switch (L.st) {
    case 'turn':
      e.rot = (Math.PI / 2) * Math.min(1, L.t / C.turn);
      e.y += (TRAIN.y - e.y) * Math.min(1, dt * 3);
      if (L.t >= C.turn) trainLokAim(L);
      return;
    case 'aim': {
      // Folgt dem gewählten Piloten, bis die Spur feststeht
      const live = G.players.filter(alive),
        p = live.length ? live[L.who % live.length] : null;
      if (p && L.t < C.aim - C.tel) L.tx = clamp(p.x, 40, W - 40);
      if (L.t >= C.aim - C.tel && !L.locked) {
        L.locked = 1;
        trainSfx('lock', 'warn');
      }
      const dx = L.tx - e.x;
      e.x += Math.sign(dx) * Math.min(Math.abs(dx), C.follow * dt);
      if (L.t >= C.aim) {
        L.st = 'dive';
        L.t = 0;
        trainSfx('warp', 'boom');
      }
      return;
    }
    case 'dive':
      e.y += C.dive * dt;
      if (e.y >= H - C.floor) {
        e.y = H - C.floor;
        L.st = 'up';
        L.t = 0;
        explode(e.x, H - 20, 22, '#ffb02e', 1, 'short');
        sfx('boomBig');
        addShake(3);
      }
      return;
    case 'up':
      // Rückprall: schnell nach oben, dann liegt sie offen
      e.y += (C.up - e.y) * Math.min(1, dt * 6);
      if (L.t > 0.4) {
        L.st = 'stun';
        L.t = 0;
        trainSfx('shieldDown', 'open');
      }
      return;
    case 'stun':
      e.y += Math.sin(L.t * 9) * 8 * dt; // zittert
      if (L.t >= C.stun) {
        L.st = 'back';
        L.t = 0;
        trainSfx('shieldUp', 'close');
        if (G.eb.length + C.ring <= waveShotCap()) ring(e.x, e.y, C.ring, waveShotSpeed() * 0.7, R(0, 1));
      }
      return;
    case 'back':
      e.y -= C.back * dt;
      if (e.y <= TRAIN.y) {
        e.y = TRAIN.y;
        trainLokAim(L);
      }
  }
}

/** Neuer Zielvorgang: zu zweit abwechselnd auf den anderen Piloten. */
function trainLokAim(L) {
  L.st = 'aim';
  L.t = 0;
  L.locked = 0;
  L.who++;
}

/* ---------- Zeichnen ---------- */

/** Wagen e zeichnen (normal, abgerissen oder als Lok allein mit gedrehtem Pflug). */
function trainDraw(e) {
  const fl = e.flash > 0,
    x = lx(e.x),
    y = lx(e.y),
    end = e.j == 0 || e.j == 3,
    S = nestSpr(end ? 'en_trainEnd' : 'en_train'); // Kerberos: Variante Z (js/kerbart.js)
  if (e.der || e.rot) {
    // Gedreht: abgerissener Wagen taumelt, die Lok zeigt mit dem Pflug nach unten
    gxGroup({ x, y, rot: e.rot || 0 });
    gxImg(S.img, -(S.w >> 1), -(S.h >> 1), { flip: e.j == 3 });
    if (fl && ((tt * 30) | 0) % 2) gxImg(S.wh, -(S.w >> 1), -(S.h >> 1), { a: 0.65, flip: e.j == 3 });
    gxEndGroup();
    if (e.der) gxGlow(x, y, 16, '#ff7a2a', 0.6 + 0.2 * Math.sin(tt * 20));
    else gxGlow(x, y - 2, 7, '#ffb02e', 0.3);
    // Lok offen: der Kessel glüht weiß (verwundbar), sonst nur dunkel-orange
    if (e.mini) {
      const open = trainLokOpen();
      coopSpot(x, y, open ? 5 : 3, open ? '#ffffff' : '#a8501a', open ? 0.75 + 0.25 * Math.sin(tt * 16) : 0.6);
    }
    return true;
  }
  spr(S, e.x, e.y, { sh: 6, flip: e.j == 3, fl });
  gxGlow(x, y - 2, 7, '#ffb02e', 0.3);
  return true;
}

/** Kupplung: gepanzerte Klammer. Die hinterste glimmt (nächstes Ziel), gestaucht glüht sie weiß (coopDraw). */
function trainDrawCoupling(e) {
  const x = lx(e.x),
    y = lx(e.y),
    rear = e == trainRearCoupling();
  gxRect(x - 6, y - 1, 12, 2, '#3d4859');
  gxRect(x - 3, y - 4, 6, 8, e.flash > 0 ? '#ffffff' : '#2a313d');
  gxCircle(x, y, 2, rear ? '#ffb02e' : '#6a3a14');
  if (rear) gxGlow(x, y, 8, '#ffb02e', 0.35 + 0.25 * Math.sin(tt * 6));
  return true;
}

/** Am Boden (unter den Gegnern): Zielkreise der Mörsergranaten und die Warnspur der Lok. */
function trainBelow() {
  const T = G.train;
  if (!T) return;
  const C = TRAIN.mortar;
  for (const m of T.mo || []) {
    // Zielkreis zieht sich zusammen, kurz vor dem Einschlag blinkt er
    const k = clamp(m.t / C.fuse, 0, 1),
      x = lx(m.x),
      y = lx(m.y),
      r = lx(C.r) * (1.6 - 0.6 * k),
      blink = k > 0.7 && ((tt * 14) | 0) % 2;
    gxCircle(x, y, lx(C.r), '#ff3b30', 0.1 + 0.12 * k);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + tt;
      gxRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r), 1, 1, blink ? '#ffffff' : '#ff5a3a', 0.9);
    }
    gxRect(x - 3, y, 7, 1, '#ff5a3a', 0.8);
    gxRect(x, y - 3, 1, 7, '#ff5a3a', 0.8);
  }
  const L = T.lok,
    e = L && trainLok();
  if (e && (L.st == 'aim' || L.st == 'dive')) {
    // Warnspur: zwei Schienen vom Pflug bis zum Boden, mit Warnstreifen; steht sie fest, blinkt sie hell
    const x = lx(e.x),
      y0 = lx(e.y) + 10,
      y1 = LH - 4,
      hard = L.locked || L.st == 'dive',
      a = hard ? (((tt * 12) | 0) % 2 ? 0.85 : 0.45) : 0.25 + 0.15 * Math.sin(tt * 8),
      col = hard ? '#ff3b30' : '#ffb02e';
    gxRect(x - 13, y0, 1, y1 - y0, col, a);
    gxRect(x + 12, y0, 1, y1 - y0, col, a);
    for (let yy = y0 + ((tt * 40) % 12); yy < y1; yy += 12) gxRect(x - 12, snap(yy), 24, 2, col, a * 0.35);
  }
}

/** Über allem: Mörsergranaten im Bogen (dunkler Kern, glühender Zünder). */
function trainAbove() {
  const T = G.train;
  if (!T) return;
  const C = TRAIN.mortar;
  for (const m of T.mo || []) {
    const k = clamp(m.t / C.fuse, 0, 1),
      x = lx(m.sx + (m.x - m.sx) * k),
      y = lx(m.sy + (m.y - m.sy) * k - Math.sin(Math.PI * k) * C.lift);
    gxCircle(x, y, 3, '#2a2420');
    gxCircle(x, y - 1, 1, '#ffcf6a');
    gxGlow(x, y, 8, '#ff8a2a', 0.6);
  }
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Ziel des Bots: angekoppelt erst die Bremslichter (zu zweit je ein Ende, allein erst Lok, dann letzter Wagen),
 * gestaucht unter die offene Kupplung; Lok allein: neben der Spur warten, offen darunter.
 */
function trainBotGoal(p) {
  const T = G.train;
  if (!T || (G.miniIn && G.t - G.miniIn.t0 < 1)) return null;
  const low = H - 110,
    side = p.i ? 1 : -1;
  if (T.lok) {
    const e = trainLok();
    if (!e) return null;
    if (T.lok.st == 'stun' || T.lok.st == 'up') return [e.x + side * 26, low];
    // seitlich der Spur halten
    const away = p.x < e.x ? -1 : 1;
    return [clamp(e.x + away * 130, 60, W - 60), low];
  }
  const cars = trainCars();
  if (cars.length < 2) return null;
  const lead = T.squeeze > 0 ? 0 : T.dir * TRAIN.speed[trainPhase()] * 0.45;
  if (T.squeeze > 0) {
    const c = trainRearCoupling();
    return c ? [c.x + side * 8, low] : null;
  }
  const duo = coopDuo(),
    first = T.pair && T.pair.t[0] > 0,
    end = duo ? (p.i ? cars[cars.length - 1] : cars[0]) : first ? cars[cars.length - 1] : cars[0];
  return [end.x + lead, low];
}

/** Gefahr für den Bot: Zielkreise der Mörser und die Spur der Lok. */
function trainBotDanger(x, y) {
  const T = G.train;
  if (!T) return 0;
  let d = 0;
  for (const m of T.mo || []) if (Math.hypot(m.x - x, m.y - y) < TRAIN.mortar.r + 20 && m.t > TRAIN.mortar.fuse * 0.4) d += 4e5;
  const L = T.lok,
    e = L && trainLok();
  if (e && ((L.st == 'aim' && L.locked) || L.st == 'dive') && Math.abs(x - e.x) < 54 && y > e.y) d += 4e5;
  return d;
}

/* ---------- Anmeldung im Sektor-System ---------- */

SEC_EXT.push({
  /** Mini-Boss der Station Kerberos erzeugen. */
  mini: th => th == 'mech' && (trainSpawn(), true),
  /** Wagen und Kupplungen folgen der Fahrposition; Abgerissene und die Lok allein bewegt trainUpdate. */
  upd(e) {
    if (e.k != 'train' && e.k != 'coupling') return false;
    const T = G.train;
    if (!T || e.der || T.lok) return true;
    e.x = T.x - e.j * TRAIN.gap - (e.k == 'coupling' ? TRAIN.gap / 2 : 0);
    e.y = T.y;
    return true;
  },
  /** Panzerung: Wagen prallen ab (Bremslichter verrechnet js/coop.js vorher), die Lok allein nur offen verwundbar. */
  hit(e, bl) {
    if (e.k == 'train') return e.mini && trainLokOpen() ? false : trainBounce(bl);
    return false;
  },
  draw(e) {
    if (e.k == 'train') return trainDraw(e);
    if (e.k == 'coupling') return trainDrawCoupling(e);
    return false;
  },
  kill(e) {
    if (e.k == 'coupling') trainBreak(e);
  },
  update: trainUpdate,
  below: trainBelow,
  above: trainAbove,
  botGoal: trainBotGoal,
  botDanger: trainBotDanger
});

// Die Lok allein ist selbst Mini-Boss: gleicher Namenszug und Abgang wie der ganze Zug (js/bossshow.js)
MINI_SHOW.train = MINI_SHOW.coupling;
