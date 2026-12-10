/* Biostorm · Endboss Schwarmherz in drei Phasen (Sektor Befallener Kern, ab v0.4.10).

   Phil (2026-12-10): Das Finale soll imposanter, bedrohlicher und dreiphasig sein. Für Phase 3 wählte er
   "Herzschlag plus Ranken". Wie alle Bosse: keine Text-Hinweise, Taktik nur über Leuchten, Bewegung, Klänge.

   Phase 1 · Kühlung     Ein riesiger, überwucherter Reaktor hängt von der Decke, Knochenklauen halten ihn.
                         Drei Kühlschläuche kappen (Koop: aufteilen). Jeder Herzschlag stößt einen Sporenring aus;
                         je mehr Schläuche fehlen, desto schneller schlägt er. Alle drei gekappt: Überhitzung.
   Phase 2 · Zerrissen   Der Reaktor bricht in zwei Hälften, ein Lichtbogen verbindet sie (berühren tut weh).
                         Beide Hälften müssen innerhalb von 5 s (solo 8 s) fallen, sonst erholt sich die erste.
                         Alle paar Sekunden tauchen beide Hälften ab und fegen mit dem Bogen übers Feld
                         (Vorwarnung: Bogen flackert, Ladeklang).
   Phase 3 · Das nackte Herz
                         Aus den Trümmern senkt sich das Herz herab und füllt den oberen Bildschirm. Die Kammer
                         öffnet sich nur zwischen zwei Schlägen; der Takt wird schneller, je schwächer es ist.
                         Fangranken schießen nach kurzem Glimmen ihres Lochs auf einen Piloten und halten ihn fest
                         (träge, wird zum Herz gezogen). Der eigene Schuss trifft die eigene Ranke nicht: Der Partner
                         schießt ihn frei. Solo löst sich die Ranke nach 2 s von selbst. Unter 15 % beginnt der
                         Todeskampf: Doppelspirale bei jedem Schlag, Wände rücken heran, alles pulsiert rot.

   Anbindung: BOSS_EXT.heart (js/boss.js) für Anlegen, Steuern, Treffer, Zeichnen, Ziele und Berührung;
   ein Eintrag in SEC_EXT (js/sector.js) zieht gefesselte Piloten; die Fleischwände laufen über bossWall (js/boss.js).
   Grafik in js/heartart.js (reactor, heartBig, heartBigOpen, heartVine, heartVineTip, Ventile/Schläuche aus
   js/sprites.js). Der ganze Zustand liegt in G.boss (einfache Zahlen und Objekte), damit er online mitgeht.
   Koordinaten wie überall in Logik-Einheiten (960 × 640). */

/* ---------- Werte zum Feintuning ---------- */

BOSS_CFG.heart = {
  restY: 140, // Ruhehöhe der Mitte (Reaktor und Herz hängen oben am Bildrand)
  sway: 70, // seitliches Pendeln in Phase 1

  // Phase 1: Reaktor
  hoseHp: 70, // Trefferpunkte je Kühlschlauch (v0.4.10: 55 → 70, Finale länger)
  bodyR: 104, // Radius der Metallkugel (Schüsse prallen ab)
  ballDy: 12, // Kugelmitte liegt so weit unter der Spritemitte
  beat1: 2.6, // Herzschlag in Phase 1 (s); ohne Schläuche bis zu 35 % schneller
  ring1: 10, // Kugeln im Sporenring
  ringV: 105, // ihr Tempo
  splitTime: 2.2, // Überhitzen bis zum Zerbrechen (s)

  // Phase 2: zwei Hälften
  halfHp: 130,
  halfR: 70, // Trefferradius einer Hälfte (auch für bossTouch und die Bossleiste)
  window: 5, // so lange hat man nach der ersten Hälfte Zeit (solo × 1,6)
  halfY: 170, // Ruhehöhe der Hälften
  dipEvery: 7, // Abstand der Bogen-Feger (s)
  dipWarn: 1, // Vorwarnung davor (s)
  dipTime: 2.4, // Dauer eines Fegers (ab- und wieder auftauchen)
  dipY: 330, // so tief tauchen die Hälften ab
  arcDps: 35, // Schaden je Sekunde im Lichtbogen

  // Phase 3: das nackte Herz
  coreHp: 500, // Kammer (Bot: Phase 3 solo ~45 s, zu zweit ~30 s)
  emerge: 3.4, // Auftritt des Herzens (s), unverwundbar
  beatSlow: 2.5, // Takt bei voller Energie (s) ...
  beatFast: 1.35, // ... und kurz vor dem Tod
  soloBeat: 1.2, // solo schlägt es langsamer (längere Fenster)
  openFrom: 0.3, // Kammer offen in diesem Abschnitt des Takts (0 = Schlag)
  openTo: 0.86,
  coreDy: 52, // Kammer liegt so weit unter der Herzmitte
  coreR: 46, // Trefferradius der offenen Kammer
  heartRx: 250, // Umriss des Herzens als Ellipse (Abprallen und Berührung)
  heartRy: 130,
  ring3: 14, // Kugeln im Druckwellenring je Schlag
  vineEvery: 4.6, // Abstand der Fangranken (s), im Todeskampf 60 %
  vineWarn: 0.8, // Glimmen des Lochs vor dem Schuss
  vineV: 560, // Tempo der Rankenspitze
  vineHp: 10, // Trefferpunkte einer Ranke (× Bossstärke)
  vineHold: 4, // so lange hält eine Ranke zu zweit (Partner sollte schneller sein) ...
  vineHoldSolo: 2, // ... und solo (löst sich von selbst, Phil)
  vinePull: 48, // Zug zum Herz (px/s)
  vineSlow: 0.35, // gefesselt bleibt nur dieser Anteil der eigenen Bewegung
  agonyAt: 0.15, // Todeskampf unter diesem Anteil
  squeeze: 150 // so weit rücken die Fleischwände bis zum Ende je Seite ein (Logik-Pixel)
};

/** Ventile am Reaktor relativ zur Mitte: links, unten, rechts (alle von unten erreichbar). */
const HEART_VALVES = [
  [-112, 56],
  [0, 128],
  [112, 56]
];

/* ---------- Helfer ---------- */

/** Mitte der Metallkugel bzw. der Herzkammer. */
const heartBall = b => ({ x: b.x, y: b.y + BOSS_CFG.heart.ballDy });
const heartCore = b => ({ x: b.x, y: b.y + BOSS_CFG.heart.coreDy });

/** Lage eines Rankenlochs (Index s) in Logik-Koordinaten; HEART_SOCKETS steht in Spielpixeln (js/heartart.js). */
const heartSocket = (b, s) => ({ x: b.x + HEART_SOCKETS[s][0] * 2, y: b.y + HEART_SOCKETS[s][1] * 2 });

/** Liegt (x, y) im Umriss des Herzens (Ellipse)? */
const inHeart = (b, x, y, pad = 0) => {
  const C = BOSS_CFG.heart;
  return ((x - b.x) / (C.heartRx + pad)) ** 2 + ((y - b.y) / (C.heartRy + pad)) ** 2 < 1;
};

/** Abstand von (x, y) zur Strecke a–b. */
function heartSegD(x, y, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    s = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - ax - dx * s, y - ay - dy * s);
}

/** Endpunkte des Lichtbogens: an der Bruchkante jeder Hälfte, auf Höhe des Kernfensters. */
const heartArc = b => {
  const [a, c] = b.halves,
    dy = BOSS_CFG.heart.ballDy;
  return [a.x + 80, a.y + dy, c.x - 80, c.y + dy];
};

/* ---------- Phase 1: Reaktor ---------- */

/** Anlegen: drei Kühlschläuche mit Ventilen; die Lebensanzeige ist erst deren Summe. */
function heartMk(b) {
  const C = BOSS_CFG.heart;
  b.ph = 1; // aktuelle Phase (1–3); b.phN = 3 zeigt die Bossleiste als drei Punkte
  b.phN = 3;
  b.r = C.bodyR;
  b.heat = 0; // Anteil gekappter Schläuche
  b.split = 0; // Restzeit des Überhitzens
  b.halves = null;
  b.beat = 1.2; // Zeit bis zum nächsten Herzschlag (Phase 1)
  b.pulse = 0; // 1 direkt nach einem Schlag, klingt ab (Zeichnen)
  b.vines = [];
  b.parts = [0, 1, 2].map(i => ({
    k: 'hose',
    ax: W / 2 + (i - 1) * 300, // Aufhängung an der Decke (oberhalb des Bildschirms)
    ay: -20,
    x: W / 2,
    y: 0,
    r: 18,
    hp: C.hoseHp * b.hk,
    max: C.hoseHp * b.hk,
    alive: 1,
    i,
    flash: 0
  }));
  b.hp = b.max = b.parts.reduce((a, p) => a + p.max, 0);
}

/** Phase 1 pro Bild: pendeln, Herzschlag mit Sporenring, Angriffe; ohne Schläuche überhitzen und zerbrechen. */
function heartUpd1(b, dt) {
  const C = BOSS_CFG.heart;
  b.x = W / 2 + C.sway * Math.sin(b.t * 0.45);
  for (const h of b.parts) {
    const [ox, oy] = HEART_VALVES[h.i];
    h.x = b.x + ox + Math.sin(b.t * 2 + h.i) * 4;
    h.y = b.y + oy + Math.cos(b.t * 1.6 + h.i) * 4;
  }
  const al = b.parts.filter(h => h.alive).length;
  b.heat = 1 - al / 3;
  b.hp = b.parts.reduce((a, p) => a + (p.alive ? p.hp : 0), 0);

  // Überhitzung: Explosionen am Reaktor, dann zerbricht er in zwei Hälften
  if (b.split > 0) {
    b.split -= dt;
    if (Math.random() < dt * 10) {
      explode(b.x + R(-90, 90), b.y + R(-60, 80), 10, '#ff6a3d', 0);
      sfx('boom');
    }
    if (b.split <= 0) heartSplit(b);
    return;
  }
  if (al == 0) {
    b.split = C.splitTime;
    sfx('overheat');
    return;
  }

  // Herzschlag: dumpfes Pochen und ein Sporenring aus dem Kernfenster
  b.beat -= dt;
  if (b.beat <= 0) {
    b.beat = C.beat1 * (1 - b.heat * 0.35);
    b.pulse = 1;
    sfx('heartbeat');
    const o = heartBall(b);
    ring(o.x, o.y, C.ring1 + Math.round(lvStep() * 2), C.ringV, R(0, TAU));
  }

  // Weitere Angriffe: gezielter Fächer oder Pfeilschwarm; ab zwei gekappten Schläuchen auch die Doppelspirale
  b.atk -= dt;
  if (b.atk > 0) return;
  b.atk = 2 / Math.min(1.5, G.D) / (1 + b.heat * 0.5);
  const m = pick(b.heat > 0.5 ? ['spiral', 'spread', 'spawn'] : ['spread', 'spread', 'spawn']);
  if (m == 'spiral') b.mt = 1.4;
  if (m == 'spread') {
    const o = heartBall(b),
      p = target(o.x, o.y),
      a = Math.atan2(p.y - o.y, p.x - o.x);
    for (let j = 0; j < 4; j++) eShot(o.x, o.y + 90, a + (j - 1.5) * 0.2, ebs());
  }
  if (m == 'spawn')
    for (let j = 0; j < 3; j++)
      G.en.push(mkE('dart', { x: b.x + R(-80, 80), y: b.y + 120, ty: b.y + R(180, 260), t: -j * 0.2, st: 0, vx: 0, vy: 0, ang: Math.PI / 2 }));
}

/** Übergang zu Phase 2: zwei Hälften links und rechts, dazwischen der Lichtbogen. */
function heartSplit(b) {
  const C = BOSS_CFG.heart,
    H0 = C.halfHp * b.hk;
  b.ph = 2;
  b.halves = [0, 1].map(i => ({
    x: b.x + (i ? 88 : -88), // Mitte der Hälfte (das Sprite wird in der Mitte geteilt)
    y: b.y,
    tx: i ? W * 0.73 : W * 0.27, // Ziel links bzw. rechts
    hp: H0,
    max: H0,
    alive: 1,
    rev: 0, // Restzeit, bis sich eine zerstörte Hälfte erholt
    downT: 0, // Zeitpunkt (b.t), zu dem sie fiel (für "Hand in Hand")
    flash: 0,
    i
  }));
  b.max = H0 * 2;
  b.hp = b.max;
  b.dip = C.dipEvery; // Zeit bis zum nächsten Feger
  b.dipT = 0; // läuft während eines Fegers hoch
  addShake(6);
  sfx('split');
  pfxNet('burst', b.x, b.y, 2, '#ff6a3d');
}

/* ---------- Phase 2: zwei Hälften ---------- */

/** Phase 2 pro Bild: Hälften schweben, Feger mit dem Bogen, Wiederbelebungsfenster, Angriffe. */
function heartUpd2(b, dt) {
  const C = BOSS_CFG.heart,
    hs = b.halves;
  b.hp = hs.reduce((a, h) => a + (h.alive ? h.hp : 0), 0);

  // Feger: nach der Vorwarnung tauchen beide Hälften ab und wieder auf (Sinusbogen), der Lichtbogen fegt mit
  b.dip -= dt;
  if (b.dip <= C.dipWarn && b.dip + dt > C.dipWarn) sfx('charge');
  if (b.dip <= 0) {
    b.dipT += dt;
    if (b.dipT >= C.dipTime) {
      b.dipT = 0;
      b.dip = C.dipEvery * (b.solo ? 1.2 : 1);
    }
  }
  const depth = b.dip <= 0 ? Math.sin((b.dipT / C.dipTime) * Math.PI) : 0;
  hs.forEach(h => {
    h.flash = Math.max(0, h.flash - dt);
    if (!h.alive) return;
    h.x += (h.tx + Math.sin(b.t * 0.7 + h.i * 2) * 60 - h.x) * Math.min(1, dt * 1.5);
    h.y = C.halfY + Math.sin(b.t * 0.9 + h.i) * 24 + depth * (C.dipY - C.halfY);
  });

  // Eine Hälfte gefallen: Zeitfenster für die andere (schmaler Balken, kein Text)
  const dead = hs.filter(h => !h.alive);
  if (dead.length == 1) {
    const h = dead[0];
    h.rev -= dt;
    gauge(b, h.rev);
    if (h.rev <= 0) {
      h.alive = 1;
      h.hp = h.max * 0.5;
      sfx('revive');
    }
  }

  // Lichtbogen: Abstand jedes Piloten zur Verbindungsstrecke
  if (hs.every(h => h.alive)) {
    const [ax, ay, cx, cy] = heartArc(b);
    for (const p of G.players) {
      if (!alive(p) || p.inv > 0 || G.god) continue;
      if (heartSegD(p.x, p.y, ax, ay, cx, cy) < 12) {
        p.energy -= C.arcDps * dt;
        p.hf = 0.1;
        sfx('scrape');
        if (p.energy <= 0) killP(p);
      }
    }
  }

  // Angriffe: normal Dreierfächer, mit nur einer Hälfte übrig rasend schnelle Ringe
  b.atk -= dt;
  if (b.atk > 0) return;
  const rage = dead.length == 1;
  b.atk = rage ? 0.9 : 1.6;
  hs.forEach(h => {
    if (!h.alive) return;
    if (rage) ring(h.x, h.y + 20, 12, 130, b.t);
    else {
      const p = target(h.x, h.y),
        a = Math.atan2(p.y - h.y, p.x - h.x);
      for (let j = 0; j < 3; j++) eShot(h.x, h.y + 60, a + (j - 1) * 0.18, ebs());
    }
  });
}

/** Treffer auf eine Hälfte; fallen beide im Fenster, beginnt Phase 3. */
function heartHit2(b, bl) {
  const C = BOSS_CFG.heart;
  for (const h of b.halves) {
    if (!h.alive || (bl.x - h.x) ** 2 + (bl.y - h.y) ** 2 >= C.halfR ** 2) continue;
    h.hp -= bl.d;
    h.flash = 0.05;
    sfx('hit');
    pfxNet('bhit', bl.x, bl.y);
    if (h.hp > 0) return 1;
    h.alive = 0;
    h.rev = C.window * b.tw;
    h.downT = b.t;
    explode(h.x, h.y, 30, '#ff6a3d', 1);
    pfxNet('burst', h.x, h.y, 1, '#ff6a3d');
    addShake(4);
    sfx('node');
    bl.o.score += 1500;
    if (b.halves.every(x => !x.alive)) {
      // Beide Hälften fast gleichzeitig (unter 1 s): Abzeichen "Hand in Hand"
      if (Math.abs(b.halves[0].downT - b.halves[1].downT) < 1) badgeGet('handinhand');
      heartEmerge(b);
    } else sfx('lock'); // Signal: jetzt schnell die andere Hälfte
    return 1;
  }
  return 0;
}

/* ---------- Phase 3: das nackte Herz ---------- */

/** Übergang zu Phase 3: Trümmer fliegen, das Herz senkt sich von oben herab. */
function heartEmerge(b) {
  const C = BOSS_CFG.heart;
  for (const h of b.halves) {
    explode(h.x, h.y, 50, '#ffb02e', 1);
    pfxNet('burst', h.x, h.y, 2, '#ff6a3d');
  }
  b.halves = null;
  b.parts = []; // Schläuche sind mit dem Reaktor verschwunden
  b.ph = 3;
  b.emerge = C.emerge;
  b.x = W / 2;
  b.y = -170; // updBoss lässt es zur Ruhehöhe schweben
  b.r = C.heartRy;
  b.hp = b.max = C.coreHp * b.hk;
  b.bp = 0; // Stelle im Herzschlag-Takt (0 bis 1, 0 = Schlag)
  b.open = 0;
  b.vineT = 2.5;
  b.vines = [];
  b.rage = 0;
  b.agony = 0;
  b.bh3 = G.ms ? G.ms.bh : 0; // Treffer bis hier (für "Herzstillstand": Phase 3 ohne Treffer)
  G.eb.length = 0;
  b.wall = 0; // Fleischwände links und rechts (bossWall in js/boss.js)
  addShake(6);
  sfx('bossRoar');
}

/** Phase 3 pro Bild: Auftritt, Herzschlag (Kammer auf/zu, Druckwelle), Ranken, Todeskampf, Wände. */
function heartUpd3(b, dt) {
  const C = BOSS_CFG.heart;
  b.x = W / 2 + Math.sin(b.t * 0.3) * 30;
  if (b.emerge > 0) {
    b.emerge -= dt;
    b.pulse = Math.max(0, b.pulse - dt * 2);
    if (b.emerge <= C.emerge - 1 && b.emerge + dt > C.emerge - 1) sfx('heartbeat');
    return;
  }
  const frac = clamp(b.hp / b.max, 0, 1),
    period = (C.beatSlow + (C.beatFast - C.beatSlow) * (1 - frac)) * (b.solo ? C.soloBeat : 1);

  // Todeskampf: einmalig unter agonyAt (Beben, Brüllen, rotes Pulsieren über rage)
  if (!b.agony && frac < C.agonyAt) {
    b.agony = 1;
    b.rage = 1;
    addShake(5);
    sfx('bossRage');
  }

  // Herzschlag: bei jedem Schlag schließt sich die Kammer und eine Druckwelle aus Kugeln läuft nach außen
  b.bp += dt / period;
  if (b.bp >= 1) {
    b.bp -= 1;
    b.pulse = 1;
    sfx('heartbeat');
    const o = heartCore(b);
    ring(o.x, o.y, C.ring3 + Math.round(lvStep() * 2), 120, R(0, TAU));
    if (b.agony) b.mt = 0.9; // Doppelspirale aus der Mitte (updBoss)
    else if (Math.random() < 0.35) {
      // ab und zu ein gezielter Fächer aus der Kammer
      const p = target(o.x, o.y),
        a = Math.atan2(p.y - o.y, p.x - o.x);
      for (let j = 0; j < 5; j++) eShot(o.x, o.y + 30, a + (j - 2) * 0.16, ebs());
    }
  }
  const wasOpen = b.open;
  b.open = b.bp > C.openFrom && b.bp < C.openTo ? 1 : 0;
  if (b.open && !wasOpen) sfx('open');

  // Fleischwände rücken mit sinkender Energie heran, bei jedem Schlag kurz ein Stück mehr (bossWall, js/boss.js)
  b.wall = C.squeeze * (1 - frac) + b.pulse * 10;

  heartVines(b, dt);
}

/** Fangranken: glimmen, schießen auf einen Piloten, halten fest oder ziehen sich zurück. */
function heartVines(b, dt) {
  const C = BOSS_CFG.heart;
  b.vineT -= dt;
  const most = b.agony ? 2 : 1;
  if (b.vineT <= 0 && b.vines.length < most && G.players.some(alive)) {
    b.vineT = C.vineEvery * (b.agony ? 0.6 : 1);
    nextLock(b);
    const p = lockTarget(b);
    // Loch, das dem Ziel am nächsten liegt (und gerade frei ist)
    let s = 0,
      best = 1e9;
    HEART_SOCKETS.forEach((_, k) => {
      const o = heartSocket(b, k),
        d = Math.abs(o.x - p.x);
      if (d < best && !b.vines.some(v => v.s == k)) {
        best = d;
        s = k;
      }
    });
    const o = heartSocket(b, s);
    b.vines.push({ s, st: 'warn', t: C.vineWarn, x: o.x, y: o.y, tx: 0, ty: 0, p: p.i, hp: C.vineHp * b.hk, flash: 0 });
    sfx('warn');
  }
  for (const v of b.vines) {
    const o = heartSocket(b, v.s);
    v.flash = Math.max(0, v.flash - dt);
    if (v.st == 'warn') {
      // Loch glimmt; danach zielt die Ranke auf die Stelle, an der das Ziel gerade ist (ausweichbar)
      v.x = o.x;
      v.y = o.y;
      if ((v.t -= dt) > 0) continue;
      const p = G.players[v.p];
      if (!p || !alive(p)) {
        v.st = 'back';
        continue;
      }
      v.st = 'out';
      v.tx = p.x;
      v.ty = p.y;
      const d = Math.hypot(v.tx - o.x, v.ty - o.y) || 1; // über das Ziel hinaus verlängern
      v.tx = o.x + ((v.tx - o.x) / d) * (d + 120);
      v.ty = o.y + ((v.ty - o.y) / d) * (d + 120);
      sfx('homing');
    } else if (v.st == 'out') {
      const dx = v.tx - v.x,
        dy = v.ty - v.y,
        d = Math.hypot(dx, dy),
        step = C.vineV * dt;
      if (d <= step || v.y > H + 20) v.st = 'back';
      else {
        v.x += (dx / d) * step;
        v.y += (dy / d) * step;
      }
      // Packt den ersten Piloten, den die Spitze berührt
      for (const p of G.players) {
        if (!alive(p) || p.inv > 0 || Math.hypot(p.x - v.x, p.y - v.y) > 22) continue;
        if (b.vines.some(w => w.st == 'hold' && w.p == p.i)) continue;
        v.st = 'hold';
        v.p = p.i;
        v.t = b.solo ? C.vineHoldSolo : C.vineHold;
        sfx('lock');
        pfxNet('hurt', p.x, p.y, '#ff6a7a');
        break;
      }
    } else if (v.st == 'hold') {
      const p = G.players[v.p];
      v.t -= dt;
      if (!p || !alive(p) || v.t <= 0) v.st = 'back';
      else {
        v.x = p.x;
        v.y = p.y;
      }
    } else {
      // Zurückziehen zum Loch
      const dx = o.x - v.x,
        dy = o.y - v.y,
        d = Math.hypot(dx, dy),
        step = C.vineV * 0.8 * dt;
      if (d <= step) v.gone = 1;
      else {
        v.x += (dx / d) * step;
        v.y += (dy / d) * step;
      }
    }
  }
  b.vines = b.vines.filter(v => !v.gone);
}

/** Treffer in Phase 3: Ranken (nicht vom Gefesselten selbst), offene Kammer, sonst prallt alles ab. */
function heartHit3(b, bl) {
  const C = BOSS_CFG.heart;
  for (const v of b.vines) {
    if (v.st != 'out' && v.st != 'hold') continue;
    if (v.st == 'hold' && bl.o && bl.o.i == v.p) continue; // die eigene Fessel kann man nicht treffen
    const o = heartSocket(b, v.s);
    if (heartSegD(bl.x, bl.y, o.x, o.y, v.x, v.y) > 14 || inHeart(b, bl.x, bl.y)) continue;
    v.hp -= bl.d;
    v.flash = 0.06;
    sfx('hit');
    pfxNet('bhit', bl.x, bl.y);
    if (v.hp <= 0) {
      // Ranke gekappt: zuckt zurück, der Gefesselte ist frei
      v.st = 'back';
      explode(bl.x, bl.y, 14, '#ff6a7a', 0, 'B');
      sfx('node');
      if (bl.o) bl.o.score += 400;
    }
    return 1;
  }
  if (b.emerge > 0) {
    if (inHeart(b, bl.x, bl.y)) {
      clink(bl);
      return 1;
    }
    return 0;
  }
  const o = heartCore(b);
  if (b.open && (bl.x - o.x) ** 2 + (bl.y - o.y) ** 2 < C.coreR ** 2) {
    b.hp -= bl.d;
    b.flash = 0.05;
    sfx('hit');
    pfxNet('bhit', bl.x, bl.y);
    if (b.hp <= 0) {
      b.hp = 0;
      // Phase 3 ohne einen einzigen Treffer: Abzeichen "Herzstillstand"
      if (G.ms && G.ms.bh == b.bh3) badgeGet('heartstop');
      b.vines = [];
      bossDie(b, bl.o);
    }
    return 1;
  }
  // Offene Kammer: Schüsse von unten fliegen durch das Fleisch darunter bis zur Kammer (Schusskanal)
  if (b.open && inShotLane(bl, o.x, o.y, C.coreR)) return 0;
  if (inHeart(b, bl.x, bl.y)) {
    clink(bl);
    return 1;
  }
  return 0;
}

/* ---------- Zeichnen ---------- */

/** Phase 1: Schläuche von der Decke, Reaktor mit glühendem Kernfenster, Ventile. */
function heartDraw1(b) {
  for (const h of b.parts) {
    const top = [h.ax, h.ay - 40],
      mid = [(h.ax + h.x) / 2, (h.ay + h.y) / 2 - 10];
    chain([top, mid, [h.x, h.y]], SP.hoseSeg, !h.alive, '#7fd8ff');
  }
  const j = b.split > 0 ? R(-4, 4) : 0, // Zittern beim Überhitzen
    fl = b.flash > 0;
  spr(SP.reactor, b.x + j, b.y, { sh: 14, fl });
  const o = heartBall(b),
    hc = b.heat,
    cx = lx(o.x + j),
    cy = lx(o.y),
    col = hc > 0.6 ? '#ff3b30' : hc > 0.3 ? '#ffb02e' : '#7fd8ff';
  gxCircle(cx, cy, 9 + hc * 4 + b.pulse * 2 + Math.sin(tt * 10), col);
  gxRect(cx - 1, cy - 1, 3, 3, '#fff');
  // Der Kern strahlt bei jedem Schlag auf; je heißer, desto stärker flimmert die Luft darüber
  gxGlow(cx, cy, 36 + hc * 30 + b.pulse * 16, col, 0.5 + hc * 0.3 + b.pulse * 0.25);
  gxGlow(cx, cy - 20, 80, '#ff3b6b', 0.08 + b.pulse * 0.12); // Fleisch glimmt im Takt
  if (hc > 0.05) gxHeat(cx, cy - 10, 50 + hc * 40, 0.4 + hc * 1.6);
  for (const h of b.parts)
    if (h.alive) {
      spr(SP.valve, h.x, h.y, { fl: h.flash > 0, sh: 5 });
      gxGlow(lx(h.x), lx(h.y), 10, '#ff3b30', 0.4 + b.pulse * 0.3);
    }
}

/** Phase 2: Lichtbogen (flackert vor einem Feger) und die zwei Hälften des Reaktor-Sprites. */
function heartDraw2(b) {
  const C = BOSS_CFG.heart,
    [a, c] = b.halves;
  if (a.alive && c.alive) {
    const [ax, ay, cx, cy] = heartArc(b).map(lx),
      warn = b.dip > 0 && b.dip < C.dipWarn,
      sweep = b.dip <= 0,
      col = ((tt * (warn ? 40 : 20)) | 0) % 2 ? '#ff3b6b' : '#fff4c8',
      n = 110,
      jit = warn || sweep ? 3 : 1.5;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      gxRect(snap(ax + (cx - ax) * t), snap(ay + (cy - ay) * t + R(-jit, jit)), 1, 1, col);
    }
    gxGlowLine(ax, ay, cx, cy, warn || sweep ? 18 : 12, '#ff3b6b', warn ? 0.9 : 0.6);
  }
  const im = SP.reactor,
    hw = im.w >> 1;
  for (const h of b.halves) {
    const sx = h.i ? hw : 0, // Ausschnitt im Sprite: linke oder rechte Hälfte
      dx = lx(h.x) - (hw >> 1),
      dy = lx(h.y) - (im.h >> 1),
      frame = [sx, 0, hw, im.h];
    gxImg(im.sh, dx + 12, dy + 15, { frame });
    gxImg(h.flash > 0 && ((tt * 30) | 0) % 2 ? im.wh : im.img, dx, dy, { frame });
    const ex = lx(h.x) + (h.i ? -hw / 2 + 3 : hw / 2 - 4), // offene Bruchkante am Kernfenster
      ey = lx(h.y + C.ballDy);
    if (h.alive) {
      gxRect(ex - 1, ey - 5, 3, 11, '#ff3b30');
      gxGlow(ex, ey, 18, '#ff3b30', 0.6);
    } else gxImg(im.sh, dx, dy, { frame }); // zerstört: abgedunkelt (Qualm aus js/particles.js)
  }
}

/** Phase 3: Dunkelheit am Rand, Herz mit Pulsschlag, glühende Kammer, Rankenlöcher, Ranken. */
function heartDraw3(b) {
  const C = BOSS_CFG.heart,
    im = b.open ? SP.heartBigOpen : SP.heartBig,
    // Systole: das Herz zieht sich beim Schlag kurz zusammen und dehnt sich danach wieder
    k = 1 - b.pulse * 0.035,
    w = im.w * k,
    h = im.h * k,
    X = lx(b.x) - w / 2,
    Y = lx(b.y) - h / 2,
    red = b.agony ? 0.08 + b.pulse * 0.1 : b.pulse * 0.05;
  // Rotes Pulsieren über dem ganzen Bild (im Todeskampf stärker), darunter dunkle Ränder
  if (red > 0.005) gxRect(0, 0, LW, LH, '#ff2846', red);
  // Grundton dunkel und bedrohlich; bei jedem Schlag schießt kurz Blut hinein und es leuchtet auf
  const lit = Math.round(150 + b.pulse * 105),
    tint = 'rgb(' + lit + ',' + Math.round(lit * 0.82) + ',' + Math.round(lit * 0.86) + ')';
  gxImg(im.sh, X + 14, Y + 16, { w, h });
  gxImg(im.img, X, Y, { w, h, tint });
  if (b.flash > 0 && ((tt * 30) | 0) % 2) gxImg(im.wh, X, Y, { w, h, a: 0.5 });
  const o = heartCore(b),
    cx = lx(o.x),
    cy = lx(o.y);
  if (b.open) {
    // Offene Kammer glüht; kurz vor dem Schließen flackert sie rot
    const closing = b.bp > C.openTo - 0.14,
      col = closing && ((tt * 16) | 0) % 2 ? '#ff3b30' : '#ffb02e';
    gxGlow(cx, cy, 40, col, 0.75);
    gxHeat(cx, cy - 6, 40, 1.2);
  } else gxGlow(cx, cy, 22, '#ff3b6b', 0.25 + b.pulse * 0.4); // Licht sickert durch die Membran
  // Leuchtpusteln und Adern glimmen im Takt (nur über Glühen, das Sprite bleibt gleich)
  gxGlow(lx(b.x), lx(b.y) - 10, 150, '#ff3b6b', b.pulse * 0.08);

  // Ranken: Löcher glimmen vor dem Schuss, Glieder vom Loch bis zur Klaue
  for (const v of b.vines) {
    const s = heartSocket(b, v.s);
    if (v.st == 'warn') {
      const blink = ((tt * 12) | 0) % 2;
      gxGlow(lx(s.x), lx(s.y), 14 + (1 - v.t / C.vineWarn) * 10, '#ff6a3d', blink ? 0.9 : 0.5);
      continue;
    }
    chain([[s.x, s.y], [v.x, v.y]], SP.heartVine, 0);
    spr(SP.heartVineTip, v.x, v.y, { fl: v.flash > 0, sh: 4 });
    if (v.st == 'hold') {
      // Fessel: pulsierender Ring um den Gefangenen, Ranke glimmt (der Partner soll sie sehen)
      const r = 14 + Math.sin(tt * 12) * 2;
      gxRing(lx(v.x), lx(v.y), r, r, '#ff6a7a', 0.8);
      gxGlowLine(lx(s.x), lx(s.y), lx(v.x), lx(v.y), 8, '#ff6a7a', 0.35);
    }
  }
}

/* ---------- Anbindung an js/boss.js ---------- */

BOSS_EXT.heart = {
  mk: heartMk,

  /** Pro Bild: Puls abklingen lassen und an die Phase weitergeben. */
  upd(b, dt) {
    b.pulse = Math.max(0, (b.pulse || 0) - dt * 2.5);
    if (b.ph == 1) heartUpd1(b, dt);
    else if (b.ph == 2) heartUpd2(b, dt);
    else heartUpd3(b, dt);
  },

  /** Treffer auf den Körper (Schläuche prüft bossHit vorher selbst). */
  hit(b, bl) {
    if (b.ph == 2) return heartHit2(b, bl);
    if (b.ph == 3) return heartHit3(b, bl);
    const o = heartBall(b);
    if ((bl.x - o.x) ** 2 + (bl.y - o.y) ** 2 < (BOSS_CFG.heart.bodyR + 2) ** 2) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  draw(b) {
    if (b.ph == 1) heartDraw1(b);
    else if (b.ph == 2) heartDraw2(b);
    else heartDraw3(b);
  },

  /** Ziele für Raketen und den Balance-Bot: in Phase 3 Kammer und Ranken, die einen Partner halten. */
  targets(b, list) {
    if (b.ph != 3 || b.emerge > 0) return;
    list.push(heartCore(b));
    for (const v of b.vines) if (v.st == 'hold') list.push({ x: v.x, y: v.y - 40 });
  },

  /** Berührung: Metallkugel in Phase 1, das ganze Herz in Phase 3 (Phase 2 prüft bossTouch selbst). */
  touch(b, p, hit) {
    if (b.ph == 3) return inHeart(b, p.x, p.y, 6);
    const o = heartBall(b);
    return hit(o.x, o.y, BOSS_CFG.heart.bodyR - 6);
  }
};

/* ---------- Anbindung an js/sector.js: Fesseln ---------- */

SEC_EXT.push({
  /** Gefesselte Piloten: nur ein Teil der eigenen Bewegung, dazu Zug zum Rankenloch. */
  post(p, dt) {
    const b = G.boss;
    if (!b || b.k != 'heart' || b.ph != 3 || b.dying) return;
    const v = b.vines.find(w => w.st == 'hold' && w.p == p.i);
    if (!v) return;
    const C = BOSS_CFG.heart,
      s = heartSocket(b, v.s),
      d = Math.hypot(s.x - p.x, s.y - p.y) || 1;
    p.x = p.ox + (p.x - p.ox) * C.vineSlow + ((s.x - p.x) / d) * C.vinePull * dt;
    p.y = p.oy + (p.y - p.oy) * C.vineSlow + ((s.y - p.y) / d) * C.vinePull * dt;
  }
});

/* ---------- Anflug: der Kern hat einen Puls ---------- */

/**
 * Stimmung im Kern vor dem Finale (ab v0.4.10): Ab 60 % der Wellen pulsiert der Bildrand rot im Herzschlag,
 * der schneller und stärker wird, je näher das Schwarmherz ist. In der Bosswarnung pocht es hörbar.
 * Reine Darstellung aus synchronem Zustand (G.wt, G.phase), daher bei Gastgeber und Gast gleich.
 */
const HEART_AMB = { t: 0, last: 0 };

/** Stärke der Anflug-Stimmung (0 bis 1). */
function heartApproach() {
  if (!G || PAL.th != 'hive' || G.mode == 'school') return 0;
  if (G.phase == 'warn') return 1;
  if (G.phase != 'waves' || !G.len) return 0;
  return clamp((G.wt / G.len - 0.6) / 0.4, 0, 1);
}

SEC_EXT.push({
  /** Über allem: roter Puls an den Rändern im Takt eines Herzens, das schneller schlägt. */
  above() {
    const k = heartApproach();
    if (k <= 0) return;
    const period = 2.2 - k * 1.1,
      now = tt;
    HEART_AMB.t += Math.min(0.1, now - HEART_AMB.last || 0) / period;
    HEART_AMB.last = now;
    if (HEART_AMB.t >= 1) {
      HEART_AMB.t %= 1;
      if (G.phase == 'warn' || k > 0.6) sfx('heartbeat');
    }
    // Doppelschlag: kräftiger Puls und kurz danach ein schwächerer
    const c = HEART_AMB.t,
      beat = Math.max(0, 1 - c * 6) + Math.max(0, 0.6 - Math.abs(c - 0.22) * 6);
    const a = (0.04 + k * 0.16) * Math.min(1, beat);
    if (a < 0.005) return;
    for (const s of [0, 1])
      gxGradRect('h', s ? LW - 90 : 0, 0, 90, LH, s ? [[0, 'rgba(255,40,70,0)'], [1, '#ff2846']] : [[0, '#ff2846'], [1, 'rgba(255,40,70,0)']], a);
    gxGradRect('v', 0, 0, LW, 70, [[0, '#ff2846'], [1, 'rgba(255,40,70,0)']], a * 0.8);
  }
});
