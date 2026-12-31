/* Biostorm · Endboss Schwarmherz in drei Phasen (Sektor Befallener Kern, ab v0.4.10).

   Phil (2026-12-10): Das Finale soll imposanter, bedrohlicher und dreiphasig sein. Für Phase 3 wählte er
   "Herzschlag plus Ranken". Wie alle Bosse: keine Text-Hinweise, Taktik nur über Leuchten, Bewegung, Klänge.

   Der Kampf selbst (Koop-Zug "Zerreißprobe", Angriffe, Treffer, Bot-Haken) steht ab v0.6.58 in js/heartrip.js
   (Werte RIP). Diese Datei behält Körpermaße, Auftritt, Todeskampf, Zeichnen und die Sequenz vor dem Finale.

   Phase 1 · Reaktor        hängt überwuchert an Knochenklauen, drei gepanzerte Ventile an Kühlschläuchen
   Phase 2 · Zerrissen      zwei Hälften, dazwischen ein Lichtbogen
   Phase 3 · Nacktes Herz   füllt den oberen Bildschirm, Kammer hinter einer Membran, Fleischwände rücken heran

   Anbindung: BOSS_EXT.heart (js/boss.js) für Anlegen, Steuern, Treffer, Zeichnen, Ziele und Berührung;
   die Fleischwände laufen über bossWall (js/boss.js).
   Grafik in js/heartart.js (reactor, heartBig, heartBigOpen, heartVine, heartVineTip, Ventile/Schläuche aus
   js/sprites.js). Der ganze Zustand liegt in G.boss (einfache Zahlen und Objekte), damit er online mitgeht.
   Koordinaten wie überall in Logik-Einheiten (960 × 640). */

/* ---------- Werte zum Feintuning ---------- */

BOSS_CFG.heart = {
  restY: 140, // Ruhehöhe der Mitte (Reaktor und Herz hängen oben am Bildrand)
  sway: 70, // seitliches Pendeln in Phase 1

  // Phase 1: Reaktor
  bodyR: 104, // Radius der Metallkugel (Schüsse prallen ab)
  ballDy: 12, // Kugelmitte liegt so weit unter der Spritemitte

  // Phase 2: zwei Hälften
  halfR: 70, // Trefferradius einer Hälfte (auch für bossTouch und die Bossleiste)
  halfY: 170, // Ruhehöhe der Hälften

  // Phase 3: das nackte Herz
  emerge: 3.4, // Auftritt des Herzens (s), unverwundbar
  coreDy: 52, // Kammer liegt so weit unter der Herzmitte
  coreR: 46, // Trefferradius der offenen Kammer
  heartRx: 250, // Umriss des Herzens als Ellipse (Abprallen und Berührung)
  heartRy: 130,
  agonyAt: 0.25, // Todeskampf unter diesem Anteil (die Energie wird an der Schwelle festgehalten)

  // Auftritt, Phasenwechsel und Abgang (ab v0.4.33, Phil: dramatischer, nicht einfach auftauchen)
  introT: 5.2, // eigener Auftritt (s): der Reaktor rutscht in drei Rucken an seinen Klauen herab ...
  introY0: -330, // ... von hier (oberhalb des Bildschirms) ...
  introStops: [
    [0.4, -150], // [ab Sekunde, Zielhöhe]: erster Ruck, noch fast unsichtbar
    [1.6, -20], // zweiter Ruck, die Unterseite wird sichtbar
    [2.8, 140] // letzter Ruck auf die Ruhehöhe (restY), schwerer Aufschlag
  ],
  introFall: 1500, // Fallbeschleunigung eines Rucks (Logik-Pixel/s²)
  ignite: 3.5, // ab hier (s) zündet der Kern, eine Sekunde später brüllt er los
  dieT: 5.6, // Todeskampf nach dem letzten Treffer (s) ...
  flat: 1.6 // ... davon am Ende so lange Herzstillstand (kein Schlag mehr, nur noch Explosionen)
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
  ripMk(b); // Zustand des Koop-Zugs (js/heartrip.js)
  b.halves = null;
  b.pulse = 0; // 1 direkt nach einem Schlag, klingt ab (Zeichnen)
  // Eigener Auftritt (BOSS_EXT.heart.intro): startet weit oben, Kern noch dunkel
  b.y = C.introY0;
  b.intro = C.introT;
  b.vy = 0; // Fallgeschwindigkeit während eines Rucks
  b.ignite = 0; // 0 = Kern dunkel, 1 = gezündet (Zeichnen)
  b.waveT = 9; // Alter der letzten Druckwelle (s); groß = keine
  b.flashW = 0; // weißer Blitz über dem Bild (1 = voll), klingt ab
  b.parts = [0, 1, 2].map(i => ({
    k: 'hose',
    ax: W / 2 + (i - 1) * 300, // Aufhängung an der Decke (oberhalb des Bildschirms)
    ay: -20,
    x: W / 2,
    y: 0,
    r: 18,
    hp: RIP.hoseHp * b.hk,
    max: RIP.hoseHp * b.hk,
    alive: 1,
    shut: 1, // gepanzert, bis eine gespannte Ranke das Ventil aufreißt
    open: 0, // Restzeit der Wunde
    i,
    flash: 0
  }));
  b.hp = b.max = b.parts.reduce((a, p) => a + p.max, 0);
}

/** Ventile (Schlauchenden) folgen dem Reaktor mit leichtem Eigenwackeln. */
function heartHoses(b) {
  for (const h of b.parts) {
    const [ox, oy] = HEART_VALVES[h.i];
    h.x = b.x + ox + Math.sin(b.t * 2 + h.i) * 4;
    h.y = b.y + oy + Math.cos(b.t * 1.6 + h.i) * 4;
  }
}

/* ---------- Auftritt, Phasenwechsel, Abgang (ab v0.4.33) ---------- */

/**
 * Eigener Auftritt (Haken BOSS_EXT.heart.intro, aus updBoss): Der Reaktor rutscht in drei Rucken an seinen
 * Klauen herab, jeder Ruck endet mit einem Aufschlag (Knarzen, Staub von der Decke), der letzte schwer.
 * Danach zündet der Kern flackernd, ein Schlag, eine Druckwelle, Gebrüll. Gibt immer true zurück:
 * Bewegung und Restzeit des Auftritts steuert dieser Haken ganz selbst.
 */
function heartIntro(b, dt) {
  const C = BOSS_CFG.heart,
    t0 = C.introT - b.intro, // Sekunden seit Auftrittsbeginn vor diesem Bild ...
    t1 = t0 + dt, // ... und danach
    at = s => t0 < s && s <= t1; // fällt Zeitpunkt s in dieses Bild?
  b.intro -= dt;
  heartFxTick(b, dt);
  b.pulse = Math.max(0, (b.pulse || 0) - dt * 2.5);

  // Zielhöhe des laufenden Rucks; zu Beginn jedes Rucks knarzen die Klauen
  let ty = C.introY0;
  for (const [s, y] of C.introStops) {
    if (t1 >= s) ty = y;
    if (at(s)) sfx('creak');
  }
  // Fallen bis zur Zielhöhe, dort hart abbremsen mit kleinem Rückprall
  if (b.y < ty) {
    b.vy += C.introFall * dt;
    b.y += b.vy * dt;
  }
  if (b.y >= ty && b.vy > 0) {
    const last = ty == C.introStops[C.introStops.length - 1][1];
    b.y = ty;
    b.vy = b.vy > 300 ? -b.vy * 0.12 : 0; // Rückprall, beim zweiten Mal Ruhe
    if (b.vy < 0) heartThud(b, last);
  }
  b.x = W / 2 + C.sway * Math.sin(b.t * 0.45) * Math.min(1, t1 / C.introT); // Pendeln setzt langsam ein
  heartHoses(b);

  // Kern zündet: flackert hoch, dann Schlag, Druckwelle und Gebrüll
  b.ignite = clamp((t1 - C.ignite) / 1, 0, 1);
  if (at(C.ignite)) sfx('charge');
  if (at(C.ignite + 1)) {
    b.pulse = 1;
    b.waveT = 0;
    b.waveX = b.x;
    b.waveY = heartBall(b).y;
    addShake(3);
    sfx('heartbeat');
    sfx('bossRoar');
    // Namenszug im Kinostil wie bei allen Bossen (gemeinsamer Baustein in js/bossshow.js)
    if (typeof bossShowTitle == 'function') bossShowTitle(b);
    else b.cardAt = b.t;
  }
  if (b.intro <= 0) b.ignite = 1;
  return true;
}

/** Aufschlag am Ende eines Rucks: Staub von der Decke und unter dem Reaktor; der letzte ist schwer. */
function heartThud(b, last) {
  sfx(last ? 'boomBig' : 'anvil');
  if (last) addShake(4);
  for (let j = 0; j < (last ? 6 : 3); j++) {
    explode(R(60, W - 60), R(0, 30), 6, '#6b3a4a', 0); // Brocken lösen sich von der Decke
    if (last) explode(b.x + R(-90, 90), b.y + R(40, 90), 8, '#8a5a6a', 0);
  }
}

/** Druckwelle und weißer Blitz altern (Auftritt, Phasenwechsel, Abgang). */
function heartFxTick(b, dt) {
  b.waveT = (b.waveT ?? 9) + dt;
  b.flashW = Math.max(0, (b.flashW || 0) - dt * 2.2);
}

/** Phasenwechsel und Tod: weißer Blitz und Druckwelle ab (x, y). */
function heartBlast(b, x, y) {
  b.flashW = 1;
  b.waveT = 0;
  b.waveX = x;
  b.waveY = y;
}

/** Zeichnet Druckwelle (nur Grafik "Modern") und weißen Blitz über dem Boss. */
function heartFxDraw(b) {
  if (b.waveT < 0.9) gxWave(lx(b.waveX), lx(b.waveY), b.waveT / 0.9, 170, 1);
  if (b.flashW > 0) gxRect(0, 0, LW, LH, '#fff', b.flashW * 0.55);
}

/**
 * Todeskampf (Haken BOSS_EXT.heart.death, aus updBossDeath): Das Herz krampft in immer schnelleren,
 * unregelmäßigen Schlägen, Explosionen breiten sich über den ganzen Umriss aus, dann Stillstand,
 * Stille, und zum Schluss ein greller Blitz. Gibt false zurück: der allgemeine Ablauf (Kettenexplosionen,
 * Belohnung) läuft weiter, dieser Haken legt nur das Eigene obendrauf.
 */
function heartDeath(b, dt) {
  if (b.ph != 3) return false;
  const C = BOSS_CFG.heart,
    prog = 1 - clamp(b.dieT / (b.dieMax || C.dieT), 0, 1); // 0 = Beginn, 1 = Ende
  heartFxTick(b, dt);
  b.pulse = Math.max(0, (b.pulse || 0) - dt * 3);
  if (b.dieT > C.flat) {
    // Krampfende Schläge: immer schneller und unregelmäßiger
    b.dieBeat = (b.dieBeat ?? 0.4) - dt;
    if (b.dieBeat <= 0) {
      b.dieBeat = 0.6 - prog * 0.42 + R(0, 0.16) * prog;
      b.pulse = 1;
      sfx('heartbeat');
    }
  } else if (!b.flatS) {
    // Herzstillstand: letzter Seufzer, ab jetzt kein Schlag mehr
    b.flatS = 1;
    sfx('powerdown');
  }
  // Explosionen wandern über den ganzen Herzumriss (zusätzlich zu den allgemeinen nahe der Mitte)
  if (Math.random() < dt * (5 + prog * 14)) {
    const a = R(0, TAU),
      r = Math.sqrt(Math.random()) * 0.9; // gleichmäßig über die Fläche verteilt
    explode(b.x + Math.cos(a) * r * C.heartRx, b.y + Math.sin(a) * r * C.heartRy, 12, pick(['#ff5c8a', '#ffb02e', '#ff3b30']), 0);
  }
  // Kurz vor dem Ende: greller Blitz und Druckwelle, die große Explosion folgt im allgemeinen Ablauf
  if (b.dieT < 0.35 && !b.blastS) {
    b.blastS = 1;
    heartBlast(b, b.x, b.y);
    sfx('boomBig');
    if (typeof bossShowFinale == 'function') bossShowFinale(b); // gemeinsamer Schlussknall (js/bossshow.js)
  }
  return false;
}

/* ---------- Zeichnen ---------- */

/* ---------- Ekel-Teile (ab v0.5.9, nur Optik, ändern keinen Zustand) ----------
   Wie beim Mutterkern: Was sich bewegt, liegt über dem Sprite und wird aus tt und dem Bosszustand abgeleitet,
   damit Schatten und Leuchtüberzüge (js/bossshow.js) den Boss gefahrlos ein zweites Mal zeichnen können.
   Lagen in HEART_GORE (js/heartart.js), Koordinaten dort in Spielpixeln um die Spritemitte. */

/**
 * Ein Auge der Brut im Fleisch: dunkler Wulst, gelbgrüne Iris mit Schlitzpupille, die zum nächsten Piloten
 * blickt; blinzelt in eigenem Takt (ph). a = Deckkraft (beim Zünden und Sterben schwächer). k = Maßstab.
 */
function heartEye(x, y, r, ph, a, k = 1) {
  if (a <= 0.05) return;
  const tg = target(x * 2, y * 2), // Logik-Koordinaten des nächsten Piloten
    look = tg ? Math.atan2(tg.y / 2 - y, tg.x / 2 - x) : Math.PI / 2,
    lid = (tt * 0.28 + ph) % 1,
    open = lid < 0.06 ? Math.abs(lid - 0.03) / 0.03 : 1; // kurz zu, dann wieder auf
  r *= k;
  gxCircle(x, y, r + 1, '#2c0e18', a);
  if (open < 0.3) return gxLine(x - r, y, x + r, y, 0.8, '#12070b', a);
  gxRing(x, y, r + 0.5, (r + 0.5) * open, '#83304a', a);
  gxCircle(x, y, r * 0.85, '#d8e060', a);
  const px = x + Math.cos(look) * r * 0.35,
    py = y + Math.sin(look) * r * 0.35;
  gxLine(px, py - r * 0.7 * open, px, py + r * 0.7 * open, Math.max(0.5, r * 0.3), '#120008', a);
  gxCircle(x - r * 0.35, y - r * 0.4, Math.max(0.35, r * 0.18), '#ffffff', 0.7 * a);
  gxGlow(x, y, r * 3, '#c6ff5e', 0.18 * a);
}

/**
 * Fleischranken über die Kugel des Reaktors (nach dem Sprite gezeichnet): hängen, schwingen träge, an der Spitze bildet sich
 * ein Tropfen, der abreißt. side 0 = ganzer Reaktor, -1/1 = nur die linke/rechte Hälfte (Phase 2).
 */
function heartReactorDrips(b, X, Y, side) {
  HEART_GORE.reactorDrip.forEach(([u, v, len], i) => {
    if (side && Math.sign(u) != side) return;
    let x = X + u,
      y = Y + v;
    const n = Math.round(len / 2);
    for (let j = 0; j < n; j++) {
      const q = j / n,
        nx = x + Math.sin(tt * 1.4 + i * 2 + j * 0.5) * (0.3 + q * 0.8),
        ny = y + 2.2,
        w = 3 * (1 - q * 0.6);
      gxLine(x, y, nx, ny, w + 1, '#12070b', 1);
      gxLine(x, y, nx, ny, w, j % 3 == 1 ? '#521a2b' : '#83304a', 1);
      x = nx;
      y = ny;
    }
    const cyc = (tt * 0.5 + i * 0.29) % 1;
    if (cyc < 0.7) gxCircle(x, y + 0.5 + cyc * 2, 0.8 + cyc, '#b8203a', 0.9);
    else gxCircle(x, y + 3 + ((cyc - 0.7) / 0.3) * 30, 1.3, '#b8203a', 1 - (cyc - 0.7) / 0.3);
  });
}

/**
 * Über dem Reaktor: Augen der Brut öffnen sich im Fleisch (erst wenn der Kern zündet), Adern pumpen im Takt der
 * Schläge zur Kugel, aus den Kühlrippen zischt Dampf, sobald er heiß wird. ig = Zündung 0..1 (Auftritt).
 */
function heartReactorGore(b, X, Y, side, ig) {
  const pulse = b.pulse || 0,
    heat = b.heat || 0;
  // Pumpende Adern vom Fleisch zum Kernfenster
  for (let j = 0; j < 6; j++) {
    const a = -2.6 + j * 0.42,
      sx = Math.cos(a) * 64,
      sy = 6 + Math.sin(a) * 60;
    if (side && Math.sign(sx) != side) continue;
    const mx = Math.cos(a) * 40 + Math.sin(j * 2.1) * 4,
      my = 6 + Math.sin(a) * 38,
      col = pulse > 0.4 ? '#c43a2a' : '#4e1020',
      w = 1 + pulse * 0.9;
    gxLine(X + sx, Y + sy, X + mx, Y + my, w, col, 0.9);
    if (pulse > 0.3) gxGlowLine(X + sx, Y + sy, X + mx, Y + my, 4, '#ff3b30', pulse * 0.35 * ig);
  }
  HEART_GORE.reactorEyes.forEach(([u, v, r], i) => {
    if (side && Math.sign(u) != side) return;
    heartEye(X + u, Y + v, r, i * 0.17, clamp(ig * 2 - i * 0.15, 0, 1));
  });
  // Dampfstöße aus den Kühlrippen (heißer = öfter und dichter)
  if (heat > 0.2)
    for (let j = 0; j < 4; j++) {
      const cyc = (tt * (0.8 + heat) + j * 0.25) % 1,
        s = j % 2 ? 1 : -1;
      if (side && s != side) continue;
      const x = X + s * (46 + cyc * 16),
        y = Y + 22 - cyc * 6 + j * 4;
      gxCircle(x, y, 2 + cyc * 5, '#e8d8d8', (1 - cyc) * 0.35 * heat);
    }
}

/**
 * Phase 2: an der Bruchkante jeder Hälfte hängen zerrissene Fleischfetzen und Kabel, die im Lichtbogen zucken;
 * glühende Tropfen fallen aus der Wunde. X, Y Mitte des ganzen Reaktors, side -1 links, 1 rechts.
 */
function heartTornEdge(b, X, Y, side) {
  const ex = X + side * 2; // Bruchkante (die Naht liegt in der Spritemitte)
  for (let j = 0; j < 5; j++) {
    let x = ex,
      y = Y - 30 + j * 15;
    const len = 4 + (j % 3) * 2,
      cable = j % 2 == 0;
    for (let k = 0; k < len; k++) {
      const nx = x - side * (1.4 - k * 0.1) + Math.sin(tt * 6 + j + k) * (cable ? 0.8 : 0.4),
        ny = y + 1.6;
      gxLine(x, y, nx, ny, cable ? 1.4 : 2.4 - k * 0.2, cable ? '#141921' : '#521a2b', 1);
      if (!cable) gxLine(x, y, nx, ny, 1, '#b85a6f', 0.8);
      x = nx;
      y = ny;
    }
    if (cable && ((tt * 12 + j * 3) | 0) % 5 == 0) gxGlow(x, y, 6, '#ffe0a0', 0.8); // Funke am Kabelende
  }
  const cyc = (tt * 0.9 + (side > 0 ? 0.5 : 0)) % 1;
  gxCircle(ex - side * 2, Y + 10 + cyc * 40, 1.2, '#ff6a3d', 1 - cyc);
}

/**
 * Phase 3 über dem Herzen: Blutstöße steigen nach jedem Schlag die Schlagadern hinauf, Larven winden sich unter
 * durchscheinenden Stellen, Eiterbeulen schwellen, ein Dutzend Augen der Brut verfolgt die Piloten, unter dem
 * Herzen hängen Fleischfäden mit Tropfen. X, Y Herzmitte in Spielpixeln, k Maßstab (Pulsschlag), dieK 1 → 0
 * im Todeskampf (alles erlischt).
 */
function heartGore3(b, X, Y, k, dieK) {
  const pulse = b.pulse || 0,
    P = (u, v) => [X + u * k, Y + v * k];
  // Blutstöße in den drei Schlagadern (vom Herzen nach oben aus dem Bild)
  const rise = 1 - pulse;
  for (const ax of [-58, 0, 58]) {
    const v = -32 - rise * 44,
      u = ax + Math.sin(v * 0.06 + ax) * 4,
      [x, y] = P(u, v);
    gxCircle(x, y, (ax ? 6 : 8) * (0.6 + pulse * 0.5), '#d42a1a', 0.35 * pulse * dieK);
    gxGlow(x, y, 16, '#ff3b30', 0.4 * pulse * dieK);
  }
  // Larven unter durchscheinender Haut
  HEART_GORE.heartLarva.forEach(([u, v, rr], i) => {
    const [cx, cy] = P(u, v);
    gxCircle(cx, cy, rr * k, '#8a8a3a', 0.28);
    for (let j = 0; j < 4; j++) {
      const a = tt * (0.8 + j * 0.3) + i * 2 + j * 1.6,
        x = cx + Math.cos(a) * rr * 0.5 * k,
        y = cy + Math.sin(a * 1.2) * rr * 0.4 * k,
        bend = Math.sin(tt * 7 + j + i);
      gxCircle(x, y, 1.4, '#1a0a08', 0.8);
      gxCircle(x + 1.3, y + bend * 0.7, 1.1, '#1a0a08', 0.8);
      gxCircle(x + 2.4, y + bend * 1.4, 0.7, '#1a0a08', 0.8);
    }
    gxCircle(cx - rr * 0.4 * k, cy - rr * 0.45 * k, 1, '#fff4d0', 0.6);
  });
  // Eiterbeulen: schwellen nacheinander an
  HEART_GORE.heartPus.forEach(([u, v, pr], i) => {
    const [x, y] = P(u, v),
      r = pr * (1 + Math.max(0, Math.sin(tt * 1.3 + i * 2.1)) * 0.5);
    gxCircle(x, y, r + 0.8, '#3a0e1c', 1);
    gxCircle(x, y, r, '#c8b84a', 1);
    gxCircle(x - r * 0.35, y - r * 0.35, Math.max(0.4, r * 0.35), '#fffbe0', 0.8);
  });
  // Augen der Brut
  HEART_GORE.heartEyes.forEach(([u, v, r], i) => {
    const [x, y] = P(u, v);
    heartEye(x, y, r, i * 0.13, b.emerge > 0 ? clamp(1 - b.emerge / 2, 0, 1) : dieK, k);
  });
  // Fleischfäden unter dem Herzen, zwischen den Dornen; im Todeskampf erschlaffen sie
  for (let j = 0; j < 6; j++) {
    const u = -66 + j * 26 + (j > 2 ? 2 : -2);
    if (Math.abs(u) < 28) continue; // die Kammer bleibt frei
    let [x, y] = P(u, 40 + Math.abs(Math.cos(u / 60)) * 10);
    const n = 6 + (j % 3) * 2;
    for (let q = 0; q < n; q++) {
      const nx = x + Math.sin(tt * 1.8 + j * 1.3 + q * 0.6) * (0.3 + q * 0.12) * dieK,
        ny = y + 2.2;
      gxLine(x, y, nx, ny, 2.4 - q * 0.2, '#12070b', 1);
      gxLine(x, y, nx, ny, 1.6 - q * 0.15, '#83304a', 1);
      x = nx;
      y = ny;
    }
    const cyc = (tt * 0.6 + j * 0.31) % 1;
    gxCircle(x, y + cyc * 24, 1.1, '#b8203a', 1 - cyc);
  }
}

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
  heartReactorDrips(b, lx(b.x + j), lx(b.y), 0);
  heartReactorGore(b, lx(b.x + j), lx(b.y), 0, b.ignite ?? 1);
  const o = heartBall(b),
    hc = b.heat,
    cx = lx(o.x + j),
    cy = lx(o.y),
    col = hc > 0.6 ? '#ff3b30' : hc > 0.3 ? '#ffb02e' : '#7fd8ff',
    // Beim Auftritt zündet der Kern flackernd (b.ignite 0 → 1): bis dahin nur ein dunkles Fenster
    ig = b.ignite ?? 1,
    on = ig >= 1 || Math.random() < ig * ig;
  if (on) {
    gxCircle(cx, cy, 9 + hc * 4 + b.pulse * 2 + Math.sin(tt * 10), col);
    gxRect(cx - 1, cy - 1, 3, 3, '#fff');
    // Der Kern strahlt bei jedem Schlag auf; je heißer, desto stärker flimmert die Luft darüber
    gxGlow(cx, cy, 36 + hc * 30 + b.pulse * 16, col, (0.5 + hc * 0.3 + b.pulse * 0.25) * Math.max(0.4, ig));
  } else gxCircle(cx, cy, 9, '#2a0a14');
  gxGlow(cx, cy - 20, 80, '#ff3b6b', (0.08 + b.pulse * 0.12) * ig); // Fleisch glimmt im Takt
  if (hc > 0.05) gxHeat(cx, cy - 10, 50 + hc * 40, 0.4 + hc * 1.6);
  for (const h of b.parts)
    if (h.alive) {
      spr(SP.valve, h.x, h.y, { fl: h.flash > 0, sh: 5 });
      gxGlow(lx(h.x), lx(h.y), 10, '#ff3b30', 0.4 + b.pulse * 0.3);
    }
}

/** Phase 2: Lichtbogen (flackert vor einem Feger) und die zwei Hälften des Reaktor-Sprites. */
function heartDraw2(b) {
  const C = BOSS_CFG.heart;
  if (ripArcOn(b)) {
    const [ax, ay, cx, cy] = heartArc(b).map(lx),
      warn = b.dip > 0 && b.dip < RIP.dip.warn,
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
    const fcx = h.i ? dx : dx + hw, // Mitte des ganzen Reaktors, zu dem diese Hälfte gehört
      fcy = lx(h.y),
      side = h.i ? 1 : -1;
    gxImg(im.sh, dx + 12, dy + 15, { frame });
    gxImg(h.flash > 0 && ((tt * 30) | 0) % 2 ? im.wh : im.img, dx, dy, { frame });
    if (h.alive) {
      heartReactorDrips(b, fcx, fcy, side);
      heartReactorGore(b, fcx, fcy, side, 1);
      heartTornEdge(b, fcx, fcy, side);
    }
    const ex = lx(h.x) + (h.i ? -hw / 2 + 3 : hw / 2 - 4), // offene Bruchkante am Kernfenster
      ey = lx(h.y + C.ballDy);
    if (h.alive) {
      gxRect(ex - 1, ey - 5, 3, 11, '#ff3b30');
      gxGlow(ex, ey, 18, '#ff3b30', 0.6);
    } else gxImg(im.sh, dx, dy, { frame }); // zerstört: abgedunkelt (Qualm aus js/particles.js)
  }
}

/** Phase 3: Dunkelheit am Rand, Herz mit Pulsschlag, glühende Kammer (Ranken: ripDraw in js/heartrip.js). */
function heartDraw3(b) {
  const C = BOSS_CFG.heart,
    im = b.open > 0 ? SP.heartBigOpen : SP.heartBig,
    // Systole: das Herz zieht sich beim Schlag kurz zusammen und dehnt sich danach wieder
    // Todeskampf: dieK fällt von 1 auf 0; das Herz zuckt, schrumpft zusammen und wird dunkel
    dieK = b.dying ? clamp(b.dieT / (b.dieMax || C.dieT), 0, 1) : 1,
    jit = b.dying ? (1.3 - dieK) * 3 : 0,
    k = (1 - b.pulse * 0.035) * (0.72 + 0.28 * dieK),
    w = im.w * k,
    h = im.h * k,
    X = lx(b.x) - w / 2 + R(-jit, jit),
    Y = lx(b.y) - h / 2 + R(-jit, jit),
    red = b.agony ? 0.08 + b.pulse * 0.1 : b.pulse * 0.05;
  // Rotes Pulsieren über dem ganzen Bild (im Todeskampf stärker), darunter dunkle Ränder
  if (red > 0.005) gxRect(0, 0, LW, LH, '#ff2846', red);
  // Grundton dunkel und bedrohlich; bei jedem Schlag schießt kurz Blut hinein und es leuchtet auf
  const lit = Math.round((150 + b.pulse * 105) * (0.4 + 0.6 * dieK)),
    tint = 'rgb(' + lit + ',' + Math.round(lit * 0.82) + ',' + Math.round(lit * 0.86) + ')';
  gxImg(im.sh, X + 14, Y + 16, { w, h });
  gxImg(im.img, X, Y, { w, h, tint });
  if (b.flash > 0 && ((tt * 30) | 0) % 2) gxImg(im.wh, X, Y, { w, h, a: 0.5 });
  heartGore3(b, X + w / 2, Y + h / 2, k, dieK);
  const o = heartCore(b),
    cx = lx(o.x),
    cy = lx(o.y);
  if (b.open > 0) {
    // Aufgerissene Kammer glüht; kurz vor dem Schließen flackert sie rot
    const closing = b.open < 0.7,
      col = closing && ((tt * 16) | 0) % 2 ? '#ff3b30' : '#ffb02e';
    gxGlow(cx, cy, 40, col, 0.75 * dieK);
    gxHeat(cx, cy - 6, 40, 1.2 * dieK);
  } else gxGlow(cx, cy, 22, '#ff3b6b', 0.25 + b.pulse * 0.4); // Licht sickert durch die Membran
  // Leuchtpusteln und Adern glimmen im Takt (nur über Glühen, das Sprite bleibt gleich)
  gxGlow(lx(b.x), lx(b.y) - 10, 150, '#ff3b6b', b.pulse * 0.08);
}

/* ---------- Anbindung an js/boss.js ---------- */

BOSS_EXT.heart = {
  mk: heartMk,
  ownIntro: 1, // eigener Auftritt: kein allgemeines Einschweben, Gebrüll und Mode-7-Drehung (js/boss.js, render.js)
  intro: heartIntro,
  death: heartDeath,

  /** Pro Bild: Puls abklingen lassen und an die Phase weitergeben. */
  upd(b, dt) {
    heartFxTick(b, dt);
    b.pulse = Math.max(0, (b.pulse || 0) - dt * 2.5);
    ripUpd(b, dt); // Kampf der laufenden Phase (js/heartrip.js)
  },

  hit: (b, bl) => ripHit(b, bl),
  shutHit: (b, p, bl) => ripValveHit(b, p, bl),
  partDown: (b, p) => ripFree(b, b.parts.indexOf(p)),
  targets: (b, list) => ripTargets(b, list),

  draw(b) {
    if (b.ph == 1) heartDraw1(b);
    else if (b.ph == 2) heartDraw2(b);
    else heartDraw3(b);
    ripDraw(b); // Ranken, Wunden, Rankenhiebe, lose Bogenenden
    heartFxDraw(b);
  },

  /** Berührung: Metallkugel in Phase 1, das ganze Herz in Phase 3 (Phase 2 prüft bossTouch selbst). */
  touch(b, p, hit) {
    if (b.ph == 3) return inHeart(b, p.x, p.y, 6);
    const o = heartBall(b);
    return hit(o.x, o.y, BOSS_CFG.heart.bodyR - 6);
  }
};

/* ---------- Anflug: der Kern hat einen Puls ---------- */

/**
 * Stimmung im Kern vor dem Finale (ab v0.4.10): Ab 60 % der Wellen pulsiert der Bildrand rot im Herzschlag,
 * der schneller und stärker wird, je näher das Schwarmherz ist. Das Bild leitet sich aus synchronem Zustand
 * (G.wt, G.phase) ab, daher bei Gastgeber und Gast gleich; den Klang spielt nur der Gastgeber (update-Haken),
 * sein sfx geht als Ereignis an den Gast.
 */
const HEART_AMB = { t: 0, last: 0, heard: 0 };

/** Stärke der Anflug-Stimmung (0 bis 1); während der Warnphase übernimmt die Sequenz (unten). */
function heartApproach() {
  if (!G || PAL.th != 'hive' || G.mode == 'school') return 0;
  if (G.phase == 'warn') return 1;
  if (G.phase != 'waves' || !G.len) return 0;
  return clamp((G.wt / G.len - 0.6) / 0.4, 0, 1);
}

/* ---------- Sequenz vor dem Endboss (ab v0.4.33) ----------
   Phil: "Vor dem letzten Boss sollte es eine kurze Sequenz geben, damit er nicht einfach so auftaucht."
   Die Warnphase im Kern dauert LV.warnT (9 s) statt 3 s, die Musik schweigt. Es wird dunkel, ein Herzschlag
   wird lauter und schneller, Adern wachsen von oben ins Bild und pumpen Licht, hinter allem schiebt sich der
   riesige Schatten des Herzens heran. Gebrüll aus der Tiefe, dann der Name. Danach der Auftritt (heartIntro).
   Alles leitet sich aus der Restzeit G.warnT ab (synchron), Klänge spielt nur der Gastgeber. */

const HEART_SEQ = {
  roar: 4.2, // erstes Gebrüll aus der Tiefe (s seit Beginn)
  creak: 5.6, // Metall ächzt: der Reaktor hängt schon über dem Bild
  rage: 7.6, // zweites, wütendes Gebrüll
  last: -1, // Gastgeber: Sequenzzeit beim letzten update (zum Erkennen überschrittener Zeitpunkte)
  beats: [] // Zeitpunkte der Herzschläge, siehe heartSeqBeats()
};

/** Herzschläge der Sequenz: zuerst langsam (1,3 s), jeder folgende 12 % schneller, bis 0,42 s. */
function heartSeqBeats() {
  const out = [];
  for (let t = 0.3, gap = 1.3; t < (LV[3].warnT || 9) - 0.2; t += gap, gap = Math.max(0.42, gap * 0.88)) out.push(t);
  return out;
}
HEART_SEQ.beats = heartSeqBeats();

/** Sekunden seit Beginn der Sequenz, oder -1, wenn gerade keine läuft. */
function heartSeqT() {
  if (!G || G.phase != 'warn' || !PAL.warnT || PAL.bk != 'heart') return -1;
  return PAL.warnT - G.warnT;
}

/** Stärke des Herzschlags zur Sequenzzeit T (1 direkt beim Schlag, mit schwächerem Nachschlag). */
function heartSeqPulse(T) {
  let p = 0;
  for (const bt of HEART_SEQ.beats) {
    if (bt > T) break;
    const d = T - bt;
    p = Math.max(Math.exp(-d * 7), d > 0.2 ? 0.55 * Math.exp(-(d - 0.2) * 9) : 0);
  }
  return p;
}

/** Zeitpunkt des letzten Herzschlags vor T (für die Lichtwelle in den Adern), -9 wenn noch keiner. */
function heartSeqLastBeat(T) {
  let last = -9;
  for (const bt of HEART_SEQ.beats) if (bt <= T) last = bt;
  return last;
}

/** Gastgeber pro Bild: Klänge der Sequenz und des Anflug-Pulses auslösen. */
function heartSeqSound(dt) {
  // Anflug: der gezeichnete Puls (above) hat einen Takt beendet → Schlag hörbar machen
  if (HEART_AMB.t < HEART_AMB.heard && G.phase == 'waves' && heartApproach() > 0.6) sfx('heartbeat');
  HEART_AMB.heard = HEART_AMB.t;

  const T = heartSeqT();
  if (T < 0) {
    HEART_SEQ.last = -1;
    return;
  }
  // Seit dem letzten Bild überschrittene Zeitpunkte (beim Neustart der Warnphase, z. B. Continue, von vorn)
  const T0 = HEART_SEQ.last < 0 || HEART_SEQ.last > T ? T - dt : HEART_SEQ.last,
    crossed = s => T0 < s && s <= T;
  HEART_SEQ.last = T;
  for (const bt of HEART_SEQ.beats) if (crossed(bt)) sfx('heartbeat');
  if (crossed(HEART_SEQ.creak)) sfx('creak');
  if (crossed(HEART_SEQ.roar) || crossed(HEART_SEQ.rage)) {
    sfx(crossed(HEART_SEQ.rage) ? 'bossRage' : 'bossRoar');
    addShake(3);
  }
}

/** Unter den Hindernissen (Welt): Adern, die von oben ins Bild wachsen und im Takt Licht pumpen. */
function heartSeqBelow(T) {
  const p = heartSeqPulse(T),
    beatAge = T - heartSeqLastBeat(T);

  // Adern: sieben Stränge von oben, versetzt startend; eine Lichtwelle läuft nach jedem Schlag hinab
  for (let i = 0; i < 7; i++) {
    const start = 0.4 + ((i * 3) % 7) * 0.35,
      grow = clamp((T - start) / 3.5, 0, 1),
      len = grow * (90 + ((i * 37) % 5) * 28),
      x0 = (LW * (i + 0.5)) / 7 + Math.sin(i * 2.1) * 14;
    if (len < 2) continue;
    const N = 12,
      pt = j => [x0 + Math.sin(j * 0.7 + i + tt * 1.3) * 7 * (j / N), (len * j) / N];
    for (let j = 0; j < N; j++) {
      const [ax, ay] = pt(j),
        [bx, by] = pt(j + 1);
      gxLine(ax, ay, bx, by, 3.2 - (j / N) * 1.8, '#3a0a18', 0.95);
      gxLine(ax, ay, bx, by, 1, '#ff3b6b', 0.25 + p * 0.5);
    }
    // Lichtwelle: wandert in 0,6 s vom Ansatz zur Spitze
    const wave = beatAge / 0.6;
    if (wave < 1) {
      const [wx, wy] = pt(wave * N);
      gxGlow(wx, wy, 10, '#ff6a7a', 0.8 * (1 - wave));
    }
    const [tx, ty] = pt(N);
    gxGlow(tx, ty, 6 + p * 5, '#ff3b6b', 0.35 + p * 0.4); // Spitze glimmt
  }
}

/**
 * Über allem: Dunkelheit (oben dichter, die Piloten unten bleiben gut sichtbar), darin der riesige Schatten
 * des Herzens (liegt über der Dunkelheit, sonst verschluckt sie ihn), und rotes Pochen.
 */
function heartSeqAbove(T) {
  const p = heartSeqPulse(T),
    dark = clamp(T / 2.5, 0, 1),
    rise = 0.4 + 0.6 * (T / PAL.warnT); // das Pochen wird zum Ende stärker
  heartDarkness(dark);
  // Schatten: riesig, fast schwarz, schiebt sich langsam herab; am Ende weicht er dem Auftritt
  const sil = SP.heartBig,
    sa = clamp((T - 3.2) / 2.2, 0, 1) * (1 - clamp((T - 8.2) / 0.8, 0, 1));
  if (sa > 0) {
    const sc = 1.75 + p * 0.03,
      w = sil.w * sc,
      h = sil.h * sc,
      cy = 5 + T * 6, // Mitte in Spielpixeln, rutscht über die ganze Sequenz etwa 50 px herab
      // dunkel getönt; bei jedem Schlag schießt kurz Blut hinein und der Umriss wird deutlicher
      v = Math.round(70 + p * 70),
      lit = 'rgb(' + v + ',' + Math.round(v * 0.3) + ',' + Math.round(v * 0.4) + ')';
    gxImg(sil.img, LW / 2 - w / 2, cy - h / 2, { w, h, tint: lit, a: sa * 0.8 });
    // Die Kammer schimmert im Takt durch die Dunkelheit
    gxGlow(LW / 2, cy + BOSS_CFG.heart.coreDy * 0.5 * sc, 40 + p * 20, '#ff3b6b', sa * (0.15 + p * 0.45));
  }
  if (p > 0.01) {
    gxRect(0, 0, LW, LH, '#ff2846', p * 0.09 * rise);
    const a = p * 0.3 * rise;
    for (const s of [0, 1])
      gxGradRect('h', s ? LW - 90 : 0, 0, 90, LH, s ? [[0, 'rgba(255,40,70,0)'], [1, '#ff2846']] : [[0, '#ff2846'], [1, 'rgba(255,40,70,0)']], a);
  }
}

/** Dunkler Verlauf über dem Bild mit Stärke k (0 bis 1): oben fast schwarz, unten nur leicht abgedunkelt. */
function heartDarkness(k) {
  if (k > 0.01) gxGradRect('v', 0, 0, LW, LH, [[0, 'rgba(0,0,0,0.78)'], [0.6, 'rgba(0,0,0,0.4)'], [1, 'rgba(0,0,0,0.15)']], k);
}

/**
 * Text der Sequenz (2D-Ebene, aus drawHUD in js/ui.js): anfangs blinkt WARNUNG, sonst nur Stimmung.
 * Den Namenszug im Kinostil (Phil) zeigt der gemeinsame Baustein bossShowTitle (js/bossshow.js) nach dem
 * Gebrüll im Auftritt, siehe heartIntro.
 */
function heartSeqHud() {
  const T = heartSeqT();
  if (T >= 0 && T < 2.6 && ((tt * 3) | 0) % 2 == 0) txt('WARNUNG', W / 2, H / 2 - 10, 30, '#ff3b30');
}

SEC_EXT.push({
  /** Gastgeber pro Bild: Klänge von Anflug und Sequenz. */
  update(dt) {
    if (PAL.th == 'hive') heartSeqSound(dt);
  },

  /** Unter den Hindernissen: Schatten und Adern der Sequenz. */
  below() {
    const T = heartSeqT();
    if (T >= 0) heartSeqBelow(T);
  },

  /** Über allem: Sequenz, dann die abklingende Dunkelheit des Auftritts, sonst der Anflug-Puls am Rand. */
  above() {
    const T = heartSeqT();
    if (T >= 0) return heartSeqAbove(T);
    const b = G && G.boss;
    if (b && b.k == 'heart' && b.intro > 0) return heartDarkness(clamp(b.intro / BOSS_CFG.heart.introT - 0.3, 0, 1) * 1.5);
    const k = heartApproach();
    if (k <= 0) return;
    const period = 2.2 - k * 1.1,
      now = tt;
    HEART_AMB.t += Math.min(0.1, now - HEART_AMB.last || 0) / period;
    HEART_AMB.last = now;
    if (HEART_AMB.t >= 1) HEART_AMB.t %= 1; // Takt beendet: den Schlag spielt heartSeqSound (Gastgeber)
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
