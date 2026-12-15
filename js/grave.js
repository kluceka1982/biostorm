/* Biostorm · Sektor Schiffsfriedhof (ab v0.4.4): Wrackfeld einer verlorenen Flotte, fast ohne Licht.

   Alternative zu Station Kerberos auf Ebene 2 der Sternenkarte (LV[5], Thema 'grave', js/core.js).
   Inhalt wie bei den übrigen Sektoren:
   - vier eigene Gegner: Bergungsdrohnen (Suchscheinwerfer; wer zu lange im Kegel bleibt, bekommt eine Salve),
     tote Geschütztürme (liegen dunkel auf den Wracks und fahren hoch, wenn ein Schiff nahe kommt),
     Treibminen (piepen und blinken, dann zünden sie), Enterkapseln (zielen mit einer Warnlinie, dann Sturzflug)
   - Ereignis Stromausfall: Das Bild wird dunkel, nur die Schiffe tragen ein kleines Licht; Bergungsdrohnen kommen
   - Mini-Boss Abschleppkreuzer: ab v0.6.10 in js/tow.js (Haken, Abrissbirne, Absturz; Tauziehen in js/coop.js)
   - Boss Totenadmiral: ab v0.6.22 in js/admiral.js (drei Phasen, Koop-Zug Kreuzlicht). Hier bleiben nur die
     Dunkelheit im Bosskampf (above) und das zustandslose Wrackleben (drawAdmiralCables, drawAdmiralWreck).
   - Bonus-Etappe Bergung (BONUS_GAMES.salvage, ab v0.6.36 "Zugseil"): Rettungskapseln an einem Seil zur Bergungsschleuse
     schleppen, Minen aus der Tiefe zerreißen das Seil; zu zweit schwere Kapseln an zwei Seilen
   Anbindung über SEC_EXT (js/sector.js) und BOSS_EXT (js/boss.js); Sprites kommen aus js/sectorart.js. */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  salv: { r: 12, hp: 4, val: 7, pts: 220, drop: 0.05 },
  dturret: { r: 14, hp: 9, val: 11, pts: 330, drop: 0.08 },
  dmine: { r: 10, hp: 2, val: 4, pts: 120, drop: 0.02 },
  boarder: { r: 11, hp: 5, val: 8, pts: 260, drop: 0.05 },
});
for (const k of ['salv', 'dturret', 'boarder']) ELITE_OK.add(k);

/** Bergungsdrohne: halber Öffnungswinkel und Länge des Lichtkegels, Zeit im Kegel bis zur Salve, Pause danach. */
const SALV_HALF = 0.22,
  SALV_LEN = 300,
  SALV_LOCK = 0.5,
  SALV_REST = 1.4;
/** Treibmine: Abstand, ab dem sie scharf wird, Zeit bis zur Zündung, Radius und Schaden der Explosion. */
const MINE_NEAR = 115,
  MINE_FUSE = 0.8,
  MINE_BLAST = 70,
  MINE_DMG = 22;
/** Enterkapsel: Vorwarnzeit (Warnlinie) und Tempo des Sturzflugs (+ je Feuerstufe der Balance). */
const BOARD_TEL = 0.8,
  BOARD_SPEED = 470;
/** Dunkelheit: Deckkraft beim Stromausfall und Radius des Lichts um jedes Schiff (logische Pixel). Im Bosskampf
    bestimmt der Totenadmiral die Deckkraft selbst (ADMIRAL.dark, js/admiral.js). */
const DARK_EVENT = 0.82,
  SHIP_LIGHT = 62;

/* ---------- Dunkelheit ---------- */

/**
 * Dunkler Schleier über der Welt mit Lichtlöchern. Gemalt wird in ein kleines Canvas (ein Viertel der logischen
 * Auflösung, weich vergrößert), das jedes Bild neu hochgeladen wird. Es enthält keine geladenen Bilder, darum
 * keine Probleme mit file://. lights: [{ x, y, r }] runde Lichter, cones: [{ x, y, a, half, len }] Lichtkegel.
 */
const DARK_K = 0.25;
let GRAVE_DARK = null;
function drawDark(alpha, lights, cones) {
  if (!GRAVE_DARK) GRAVE_DARK = gxCanvas(W * DARK_K, H * DARK_K, () => {}, true);
  const g = GRAVE_DARK.getContext('2d'),
    k = DARK_K;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, GRAVE_DARK.width, GRAVE_DARK.height);
  g.fillStyle = `rgba(3,4,6,${alpha.toFixed(3)})`;
  g.fillRect(0, 0, GRAVE_DARK.width, GRAVE_DARK.height);
  // Lichter stanzen den Schleier aus (weicher Rand)
  g.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const r = l.r * k,
      gr = g.createRadialGradient(l.x * k, l.y * k, 0, l.x * k, l.y * k, r);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(l.x * k - r, l.y * k - r, r * 2, r * 2);
  }
  for (const c of cones) {
    const len = c.len * k,
      gr = g.createRadialGradient(c.x * k, c.y * k, 4, c.x * k, c.y * k, len);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.8, 'rgba(0,0,0,0.9)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(c.x * k, c.y * k);
    g.arc(c.x * k, c.y * k, len, c.a - c.half, c.a + c.half);
    g.closePath();
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  gxImg(GRAVE_DARK, 0, 0, { w: LW, h: LH, dyn: true });
}

/** Lichtkegel als sichtbarer, leicht gelber Schein (über dem Schleier, additiv). */
function drawConeGlow(x, y, a, half, len, col, al) {
  const n = 7;
  for (let j = 0; j < n; j++) {
    const aa = a - half + (j / (n - 1)) * half * 2;
    gxLine(lx(x), lx(y), lx(x + Math.cos(aa) * len), lx(y + Math.sin(aa) * len), 3, col, al * (j % 3 ? 0.5 : 1), true);
  }
}

/** Liegt Punkt (px, py) im Lichtkegel von (x, y) in Richtung a? */
function inCone(px, py, x, y, a, half, len) {
  const dx = px - x,
    dy = py - y,
    d = Math.hypot(dx, dy);
  if (d > len || d < 1) return d < 1;
  let da = Math.atan2(dy, dx) - a;
  da = Math.atan2(Math.sin(da), Math.cos(da)); // auf -π…π bringen
  return Math.abs(da) < half;
}

/** Gegnerische Kugeln leuchten im Dunkeln: nach dem Schleier noch einmal hell darüber zeichnen (fair bleiben). */
function drawShotsInDark() {
  for (const b of G.eb) {
    const s = ebul(PAL.eb)[((tt * 10) | 0) % 2];
    gxImg(s.img, lx(b.x) - 2.5, lx(b.y) - 2.5);
    gxCircle(lx(b.x), lx(b.y), 3, PAL.eb, 0.35, true);
  }
}

/** Lichter für den Schleier: jedes lebende Schiff, dazu Pickups ganz schwach. */
function shipLights(r = SHIP_LIGHT) {
  const l = [];
  for (const p of G.players) if (alive(p)) l.push({ x: p.x, y: p.y, r });
  for (const k of G.pk) l.push({ x: k.x, y: k.y, r: 22 });
  return l;
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Wellen der Schiffsfriedhof-Arten erzeugen (Einträge im Wellenskript WAVES[5], js/game.js). */
  spawn(k, o, side, big) {
    switch (k) {
      case 'salv':
        // Bergungsdrohnen schweben ein und schwenken ihre Scheinwerfer
        for (let i = 0; i < 2 + big; i++)
          G.en.push(
            mkE('salv', { x: wavePos(o) + (i - 0.5) * 120, y: -20 - i * 40, ty: R(70, 140), t: 0, lk: 0, ph: R(0, TAU), ang: Math.PI / 2 })
          );
        return true;
      case 'dturret':
        // Tote Geschütze liegen auf einem Wrack und ziehen mit dem Bild herab
        for (let i = 0; i < 2 + big; i++)
          G.en.push(mkE('dturret', { x: wavePos(o, 160, W - 160) + (i - 1) * 80, y: -20 - i * 40, on: 0, wake: 0, fireT: 1 }));
        return true;
      case 'dmine': {
        // Treibminen: lockere Reihe quer übers Feld
        const n = formation(3 + big);
        for (let i = 0; i < n; i++)
          G.en.push(mkE('dmine', { x: ((i + 0.5) / n) * (W - 200) + 100 + R(-30, 30), y: -20 - R(0, 80), t: R(0, 5), arm: 0 }));
        return true;
      }
      case 'boarder':
        for (let i = 0; i < formation(2 + big); i++)
          G.en.push(mkE('boarder', { x: wavePos(o) + (i - 0.5) * 90, y: -20 - i * 30, ty: R(80, 150), t: -i * 0.4, st: 0 }));
        return true;
    }
    return false;
  },

  /** Verhalten pro Bild. */
  upd(e, dt) {
    const D = bal().fire;
    switch (e.k) {
      case 'salv': {
        e.t += dt;
        if (e.t > 13) e.y += 90 * dt; // Abflug nach unten
        else e.y += (e.ty - e.y) * Math.min(1, dt * 1.5);
        e.x = clamp(e.x + Math.sin(e.t * 0.7 + e.ph) * 40 * dt, 60, W - 60);
        // Kegel schwenkt hin und her; wer darin bleibt, wird erfasst
        e.ang = Math.PI / 2 + Math.sin(e.t * 0.9 + e.ph) * 0.65;
        const seen = G.players.some(p => alive(p) && inCone(p.x, p.y, e.x, e.y, e.ang, SALV_HALF, SALV_LEN));
        if (e.lk < 0) e.lk += dt; // Pause nach einer Salve
        else if (seen) {
          if (e.lk == 0) sfx('searchlight');
          e.lk += dt;
          if (e.lk > SALV_LOCK) {
            waveAim(e, 0.12, D > 2 ? 3 : 2);
            e.lk = -SALV_REST;
          }
        } else e.lk = Math.max(0, e.lk - dt);
        if (e.y > H + 30) e.dead = 1;
        return true;
      }
      case 'dturret': {
        e.y += G.sv * dt;
        const p = target(e.x, e.y),
          near = Math.hypot(p.x - e.x, p.y - e.y) < 300;
        if (!e.on && near && e.y > 30) {
          // Fährt hoch: kurzes Flackern, dann feuert es
          e.on = 1;
          e.wake = 0.6;
          sfx('wake');
        }
        if (e.on) {
          if (e.wake > 0) e.wake -= dt;
          else if ((e.fireT -= dt) <= 0) {
            e.fireT = 1.9 / D + 0.6;
            waveAim(e, 0.14, 2);
          }
        }
        if (e.y > H + 30) e.dead = 1;
        return true;
      }
      case 'dmine': {
        e.t += dt;
        e.y += 38 * dt;
        e.x += Math.sin(e.t * 1.3) * 12 * dt;
        const p = target(e.x, e.y);
        if (!e.arm && Math.hypot(p.x - e.x, p.y - e.y) < MINE_NEAR && e.y > 0) {
          e.arm = MINE_FUSE;
          sfx('tick');
        }
        if (e.arm > 0 && (e.arm -= dt) <= 0) mineBlast(e);
        if (e.y > H + 30) e.dead = 1;
        return true;
      }
      case 'boarder': {
        e.t += dt;
        if (e.t < 0) return true;
        if (e.st == 0) {
          e.y += (e.ty - e.y) * Math.min(1, dt * 2);
          if (e.t > 1.1) {
            // Zielen: Richtung merken, Warnlinie zeigen
            const p = target(e.x, e.y);
            e.st = 1;
            e.tel = BOARD_TEL;
            e.a = Math.atan2(p.y - e.y, p.x - e.x);
            sfx('lock');
          }
        } else if (e.st == 1) {
          if ((e.tel -= dt) <= 0) {
            e.st = 2;
            sfx('charge');
          }
        } else {
          const sp = BOARD_SPEED + 30 * D;
          e.x += Math.cos(e.a) * sp * dt;
          e.y += Math.sin(e.a) * sp * dt;
        }
        if (e.y > H + 40 || e.x < -40 || e.x > W + 40 || e.y < -120) e.dead = 1;
        return true;
      }
    }
    return false;
  },

  /** Abgeschossen: Haken lähmt den Kreuzer, ein Kreuzer nimmt seinen Haken mit, Minen zünden (ohne Schaden). */
  kill(e) {
    if (e.k == 'dmine') pfxNet('burst', e.x, e.y, 0.6, '#ff7a4a');
  },

  /** Zeichnen der Schiffsfriedhof-Gegner (Lichter kommen in above über den Schleier). */
  draw(e) {
    const S = nestSpr('en_' + e.k), // Wiedergänger-Variante W (js/hulkart.js)
      fl = e.flash > 0,
      x = lx(e.x),
      y = lx(e.y);
    switch (e.k) {
      case 'salv':
        spr(S, e.x, e.y, { sh: 5, fl });
        hulkFx(e, x, y); // flackerndes Licht, Funken aus der Zange (js/hulkart.js)
        return true;
      case 'dturret':
        // Aus: dunkler Klotz; beim Hochfahren flackert das Auge, dann glüht es rot
        spr(e.on && !(e.wake > 0 && ((tt * 20) | 0) % 2) ? nestSpr('en_dturretOn') : S, e.x, e.y, { sh: 4, fl, tint: e.on ? null : '#8a8a8a' });
        return true;
      case 'dmine':
        spr(S, e.x, e.y, { sh: 4, fl });
        return true;
      case 'boarder':
        if (e.st == 1 && ((tt * 14) | 0) % 2) {
          // Warnlinie entlang des späteren Sturzflugs
          for (let j = 2; j < 26; j += 2)
            gxRect(snap(x + Math.cos(e.a) * j * 8), snap(y + Math.sin(e.a) * j * 8), 1, 1, '#ffcf6a', 0.8 - j * 0.02);
        }
        if (e.st == 2) gxLine(x, y, x - Math.cos(e.a) * 14, y - Math.sin(e.a) * 14, 2, '#ffb02e', 0.6);
        spr(S, e.x, e.y, { sh: 5, fl });
        hulkFx(e, x, y);
        return true;
    }
    return false;
  },

  /** Ereignis Stromausfall (Wellenskript-Eintrag "event"). */
  startEvent(th) {
    if (th != 'grave') return false;
    G.ev = { k: 'blackout', ext: 1, t: 0, dur: 14, next: 1.5 };
    fText(W / 2, H / 2 - 60, 'Stromausfall', '#ffcf6a');
    sfx('powerdown');
    return true;
  },
  /** Stromausfall pro Bild: alle 3 s zwei Bergungsdrohnen. */
  updEvent(ev, dt) {
    if (ev.k != 'blackout') return false;
    ev.t += dt;
    if (ev.t > ev.dur) {
      G.ev = null;
      sfx('wake');
      return true;
    }
    if ((ev.next -= dt) <= 0 && ev.t < ev.dur - 3) {
      ev.next = 3;
      secExt('spawn', 'salv', new Set(['m']), Math.random() < 0.5 ? 1 : 0, 0);
    }
    return true;
  },

  reset() {},

  /** Über allem: Dunkelheit (Stromausfall, Totenadmiral) und die Lichter der Gegner. */
  above() {
    const ev = G.ev,
      b = G.boss,
      boss = b && b.k == 'admiral' && !b.dying && !(b.intro > 1.5);
    let alpha = 0;
    if (ev && ev.k == 'blackout') {
      // Licht flackert erst zweimal aus, am Ende kommt es zurück
      const flick = ev.t < 1.2 ? (((ev.t * 6) | 0) % 2 ? 1 : 0.2) : 1;
      alpha = DARK_EVENT * flick * Math.min(1, Math.max(0, (ev.dur - ev.t) / 1.2));
    }
    if (boss) alpha = Math.max(alpha, admiralDark(b)); // je Phase dunkler, Lichtausfall in Phase 3 (js/admiral.js)
    const cones = [];
    for (const e of G.en) if (e.k == 'salv' && !e.dead) cones.push({ x: e.x, y: e.y, a: e.ang, half: SALV_HALF, len: SALV_LEN });
    if (boss) admiralCones(b, cones); // Scheinwerfer der Piloten und Leuchtboje (js/admiral.js)
    const lights = shipLights(boss ? admiralShipLight(b) : SHIP_LIGHT);
    if (ev && ev.k == 'blackout') flyLampLight(lights, cones); // Koop: nur ein Schiff trägt die Lampe (js/coopfly.js)
    if (alpha > 0.02) drawDark(alpha, lights, cones);

    // Lichter der Gegner bleiben im Dunkeln sichtbar
    for (const e of G.en) {
      const x = lx(e.x),
        y = lx(e.y);
      if (e.k == 'salv') {
        const lock = e.lk > 0;
        drawConeGlow(e.x, e.y, e.ang, SALV_HALF, SALV_LEN, lock ? '#ff6a4a' : '#ffe8a0', lock ? 0.09 + e.lk * 0.1 : 0.05);
        gxCircle(x, y + 2, 1.5, lock ? '#ff6a4a' : '#fffbe8');
      }
      if (e.k == 'dturret' && e.on) gxCircle(x, y, 1.5, '#ff3b48', ((tt * 4) | 0) % 2 ? 1 : 0.6);
      if (e.k == 'dmine') {
        const fast = e.arm > 0;
        if (((tt * (fast ? 16 : 2)) | 0) % 2) {
          gxCircle(x - 1, y - 1, 1.2, '#ff3b48');
          gxGlow(x, y, fast ? 14 : 6, '#ff3b48', fast ? 0.7 : 0.3);
        }
        if (fast) gxRing(x, y, lx(MINE_BLAST), lx(MINE_BLAST), '#ff3b48', 0.25 + 0.25 * Math.sin(tt * 30));
      }
      if (e.k == 'boarder') gxCircle(x, y - 6, 1.5, '#ffb02e', 0.9);
    }
    if (boss) admiralLights(b); // Kegel, Herz, Boje, Geisterschiffe, Trümmer (js/admiral.js)
    if (alpha > 0.02) drawShotsInDark();
  }
});

/** Treibmine zündet: Schaden im Umkreis, ein paar langsame Splitter, sie selbst ist weg (ohne Belohnung). */
function mineBlast(e) {
  e.dead = 1;
  explode(e.x, e.y, 20, '#ff7a4a', 1, 'M');
  sfx('boom');
  for (const p of G.players) if (alive(p) && Math.hypot(p.x - e.x, p.y - e.y) < MINE_BLAST) hurt(p, MINE_DMG);
  if (G.eb.length < waveShotCap()) ring(e.x, e.y, 6, 105, R(0, 1));
}

/* Mini-Boss Abschleppkreuzer: ab v0.6.10 in js/tow.js */

/* ---------- Boss Totenadmiral: Logik ab v0.6.22 in js/admiral.js, hier nur das zustandslose Wrackleben ---------- */

/**
 * Baumelnde Kabel (ab v0.5.9, ändert keinen Zustand): hängen von den Enden der Spanten und vom Antennenmast
 * herab, schwingen träge und sprühen ab und zu Funken an der abgerissenen Spitze. X, Y Rumpfmitte in Spielpixeln.
 */
function drawAdmiralCables(b, X, Y) {
  ADM_WRECK.cable.forEach(([u, v], i) => {
    let x = X + u * 82,
      y = Y + v * 62;
    for (let j = 0; j < 7; j++) {
      const sw = Math.sin(tt * 1.3 + i * 2.1 + j * 0.5) * (0.3 + j * 0.25),
        nx = x + sw,
        ny = y + 2.4;
      gxLine(x, y, nx, ny, 1.4, '#0b0e10');
      gxLine(x, y, nx, ny, 0.6, i % 2 ? '#4a5a5c' : '#5c3420');
      x = nx;
      y = ny;
    }
    // Kurzschluss: alle paar Sekunden ein kurzer Funkenregen an der Kabelspitze
    const c = (tt * 0.45 + hash(i, 7)) % 1;
    if (c < 0.08) {
      gxGlow(x, y, 6, '#ffcf6a', 0.7);
      for (let k = 0; k < 3; k++) gxRect(snap(x + Math.sin(k * 2.4 + tt * 30) * 3), snap(y + k + c * 40), 1, 1, '#fff2c8');
    }
  });
}

/**
 * Lebenszeichen des Wracks (ab v0.5.9, ändert keinen Zustand): Schwelbrände glimmen in den Durchschüssen und
 * werfen Glut, aus den toten Triebwerken züngeln bleiche Geisterflammen nach hinten (oben), an den
 * Mastspitzen flackern sterbende Positionslichter. Bewusst nicht im Grün der Schwachstellen.
 */
function drawAdmiralWreck(b, X, Y) {
  const P = (u, v) => [X + u * 82, Y + v * 62];
  ADM_WRECK.fire.forEach(([u, v], i) => {
    const [x, y] = P(u, v),
      fk = 0.45 + 0.25 * Math.sin(tt * 7 + i * 3) + 0.15 * Math.sin(tt * 17 + i);
    gxCircle(x, y, 2.5, '#3a0e04', 0.9);
    gxCircle(x, y, 1.5, '#ff6a2a', fk);
    gxGlow(x, y, 9, '#ff7a2a', fk * 0.6);
    const c = (tt * 0.8 + i * 0.29) % 1; // aufsteigender Glutfunke
    gxRect(snap(x + Math.sin(c * 9 + i) * 2), snap(y - c * 10), 1, 1, '#ffcf6a', 1 - c);
  });
  ADM_WRECK.engine.forEach(([u, v], i) => {
    const [x, y] = P(u, v),
      L = 7 + 4 * Math.sin(tt * 9 + i * 2) + 2 * Math.sin(tt * 23 + i);
    gxLine(x, y, x + Math.sin(tt * 3 + i) * 1.5, y - L, 3, '#8ab8ff', 0.25);
    gxLine(x, y, x + Math.sin(tt * 3 + i) * 1, y - L * 0.6, 1.2, '#e8f2ff', 0.5);
    gxGlow(x, y - 3, 8, '#8ab8ff', 0.3);
  });
  ADM_WRECK.nav.forEach(([u, v], i) => {
    // Stottern: an, aus, kurz an, lange aus
    const c = (tt * 0.7 + i * 0.41) % 1;
    if (!(c < 0.12 || (c > 0.2 && c < 0.24))) return;
    const [x, y] = P(u, v),
      col = i == 0 ? '#ff3b48' : '#ffcf6a';
    gxRect(snap(x) - 0.5, snap(y) - 0.5, 1.5, 1.5, col);
    gxGlow(x, y, 7, col, 0.55);
  });
  hulkAdmiralLamps(X, Y); // flackernde Bernsteinlichter wie bei den Wiedergängern (js/hulkart.js)
}

/* ---------- Bonus-Etappe Bergung (ab v0.6.36 "Zugseil") ----------
   Rettungskapseln treiben durchs Wrackfeld nach unten (Randpfeil, bevor sie oben ins Bild kommen). Wer eine Kapsel
   berührt, hängt sie an ein Zugseil; sie schleift hinter dem Schiff her und muss in die Bergungsschleuse am unteren
   Rand gebracht werden (goldene Landemarke im Rumpf des Bergungsschiffs, die Schleuse gleitet langsam hin und her).
   Minen fallen aus der Tiefe (roter Zackenschatten), bevorzugt auf gespannte Seile: Ein Einschlag am Seil zerreißt
   es, die Kapsel treibt wieder frei und kann neu angehängt werden. Ein Treffer am Schiff lässt es trudeln und reißt
   das Seil ebenfalls. Die Mode-7-Kamera kreist langsam über dem Wrackfeld.
   Zu zweit kommen dazu schwere Kapseln (Doppelring in beiden Pilotenfarben): An einem Seil allein rührt sich eine
   schwere Kapsel kaum und hält das Schiff an der kurzen Leine fest, erst mit zwei Seilen folgt sie. Allein gibt es
   nur leichte Kapseln, dafür öfter. Ohne Waffen.
   Alles Gezeichnete leitet sich aus G.bo ab (Kapseln, Seile über die Pilotennummer, Schleuse aus der Zeit) und läuft
   beim Gast genauso. */

/** Werte der Bergung: [Anfang, Ende] werden über die Etappe gemischt (locksLerp in js/bonus.js). */
const RESCUE = {
  dur: 60, // Dauer der Etappe (s): Schleppen braucht Wege, das trägt eine volle Minute
  medal: [0.35, 0.6, 0.76], // Medaillen (v0.6.36): Messbot Ø 68 % allein, 73 % zu zweit (Silber, gute Läufe Gold)
  tilt: 0.62, // Neigung des Bodens
  spin: 0.32, // Kamera kreist: größter Drehwinkel (Bogenmaß) ...
  spinW: 0.19, // ... und Kreisfrequenz der langsamen Drehung (rad/s)
  rope: 46, // Länge eines Zugseils (logische Pixel)
  hook: 28, // so nah muss ein Schiff an eine Kapsel, damit das Seil greift
  drift: 38, // Kapseln am Seil schleifen mit diesem Tempo nach unten (hängen hinter dem Schiff)
  damp: 3.2, // Dämpfung des Pendelns am Seil (je Sekunde)
  bay: { y: H - 44, rx: 52, ry: 24, sway: 150, w: 0.27 }, // Schleuse: Mitte, Halbachsen, Ausschlag, Kreisfrequenz
  pod: { gap: [[2.7, 2.2], [3.0, 2.4]], vy: [30, 46], val: 30, lead: 1 }, // leichte Kapsel: Abstand solo/zu zweit, Tempo, Credits, Vorlauf (s)
  heavy: { gap: [9, 7], vy: 24, val: 80, slack: 1.25, drag: 0.1 }, // schwere Kapsel (nur zu zweit): an einem Seil nur drag, Leine höchstens slack × rope
  mine: { fly: [1.7, 1.3], gap: [1.5, 1.0], size: [30, 42], rope: 0.6, aim: 0.55 } // Minen: Flugzeit, Abstand, Größe, Anteil auf Seile/Schiffe
};

/** Mitte der Bergungsschleuse (gleitet ab dem Ende des Vorführbilds hin und her). */
const rescueBayX = bo => W / 2 + RESCUE.bay.sway * Math.sin(RESCUE.bay.w * Math.max(0, bo.t - BONUS_LEAD));
/** Liegt der Punkt (x, y) in der Schleuse? */
function rescueInBay(bo, x, y) {
  const dx = (x - rescueBayX(bo)) / RESCUE.bay.rx,
    dy = (y - RESCUE.bay.y) / RESCUE.bay.ry;
  return dx * dx + dy * dy < 1;
}
/** Die Kapsel, die Pilot i gerade am Seil hat (oder undefined). */
const rescueTowOf = (bo, i) => bo.it.find(o => o.k == 'pod' && o.who.includes(i));

/** Seil von Pilot i an Kapsel o reißt: Kapsel treibt frei weiter, mit kleinem Ruck zur Seite. */
function rescueSnap(o, i) {
  o.who = o.who.filter(w => w != i);
  o.vx += R(-60, 60);
  o.vy -= 20;
  sfx('crack');
}

/**
 * Eine Kapsel am Seil: Sie schleift nach unten und pendelt; jedes Seil hält sie höchstens RESCUE.rope vom Schiff.
 * Schwere Kapsel an nur einem Seil: Sie folgt kaum (drag), dafür hält sie das Schiff an der kurzen Leine fest.
 */
function rescueTow(bo, o, dt) {
  const ropes = o.who.map(i => G.players[i]).filter(p => p && alive(p));
  o.vx *= 1 - Math.min(1, RESCUE.damp * dt);
  o.vy += (RESCUE.drift - o.vy) * Math.min(1, RESCUE.damp * dt);
  const ox = o.x,
    oy = o.y;
  o.x += o.vx * dt;
  o.y += o.vy * dt;
  const stuck = o.hv && ropes.length < 2, // schwere Kapsel an nur einem Seil
    k = stuck ? RESCUE.heavy.drag : 1;
  if (stuck) {
    // Allein am schweren Ende: kaum Schleifen, fast an Ort und Stelle
    o.x = ox + (o.x - ox) * 0.2;
    o.y = oy + (o.y - oy) * 0.2;
  }
  for (const p of ropes) {
    const dx = o.x - p.x,
      dy = o.y - p.y,
      d = Math.hypot(dx, dy) || 1;
    if (d > RESCUE.rope) {
      // Kapsel aufs Seilende ziehen (schwer an einem Seil nur ein kleiner Teil davon)
      const c = (d - RESCUE.rope) * k;
      o.x -= (dx / d) * c;
      o.y -= (dy / d) * c;
    }
    if (stuck) {
      // Kurze Leine: das Schiff kommt nicht weiter als slack × Seillänge von der Kapsel weg
      const e = Math.hypot(p.x - o.x, p.y - o.y) || 1,
        max = RESCUE.rope * RESCUE.heavy.slack;
      if (e > max) {
        p.x = o.x + ((p.x - o.x) / e) * max;
        p.y = o.y + ((p.y - o.y) / e) * max;
      }
    }
  }
  // Geschwindigkeit aus der tatsächlichen Bewegung (so pendelt die Kapsel nach, wenn das Schiff abbremst)
  o.vx = (o.x - ox) / dt;
  o.vy = (o.y - oy) / dt;
  o.x = clamp(o.x, 16, W - 16);
  o.y = Math.min(o.y, H - 10);
}

/** Vorführbild: Bahnen der Geister. Allein: Kapsel anhängen, nach unten in die Schleuse. Zu zweit: schwere Kapsel. */
function rescueDemo(two) {
  const y0 = H - 110,
    pod = { x: W / 2 + 140, y: H * 0.42, r: RESCUE.hook, at: 0.45, k: 'mark', col: '#7affc0' },
    bay = { x: W / 2, y: RESCUE.bay.y, r: RESCUE.bay.rx - 8, at: 1, k: 'mark' },
    mine = { x: W / 2 + 40, y: H * 0.6, r: 24, at: 0.75, k: 'shadow' };
  if (!two) return { paths: [[[W / 2, y0], [pod.x, pod.y + 10], [W / 2 + 30, H - 150], [W / 2, RESCUE.bay.y - RESCUE.rope]]], good: [pod, bay], bad: [mine] };
  // Zu zweit: beide Geister greifen die schwere Kapsel von links und rechts und ziehen sie gemeinsam hinunter
  return {
    paths: [
      [[W / 2 - 60, y0], [pod.x - 26, pod.y + 6], [W / 2 - 26, H - 150], [W / 2 - 26, RESCUE.bay.y - RESCUE.rope]],
      [[W / 2 + 60, y0], [pod.x + 26, pod.y + 6], [W / 2 + 26, H - 150], [W / 2 + 26, RESCUE.bay.y - RESCUE.rope]]
    ],
    good: [
      { ...pod, col: bonusPilotCol(0) },
      { ...pod, r: pod.r + 4, col: bonusPilotCol(1) },
      bay
    ],
    bad: [mine]
  };
}

BONUS_GAMES.salvage = {
  name: 'Bergung',
  fire: false,
  noBand: true, // kein Energieband: zwischen den Schiffen hängen zu zweit schon die Seile
  dur: RESCUE.dur,
  medal: RESCUE.medal,
  tilt: RESCUE.tilt,
  /** Mode-7-Kamera kreist langsam über dem Wrackfeld; beim Bergen ein kurzer Ruck heran. */
  cam(bo) {
    const bump = Math.max(0, 1 - (bo.t - (bo.dlv ?? -9)) * 3);
    return { rot: RESCUE.spin * Math.sin(bo.t * RESCUE.spinW), zoom: 1 + bump * 0.06 };
  },
  demo: rescueDemo,
  start(bo) {
    bo.podT = 0.2; // erste Kapsel gleich nach dem Vorführbild
    bo.heavyT = 5; // erste schwere Kapsel (zu zweit)
    bo.spawn = 1.2; // erste Mine
    bo.nid = 0;
  },
  update(bo, dt) {
    const prog = bonusProgress(bo),
      live = G.players.filter(alive),
      two = G.n > 1,
      on = bonusSpawning(bo);
    // Kapseln: über dem oberen Rand erzeugt, damit der Randpfeil sie ankündigt; nicht mehr kurz vor Schluss
    const late = bo.t > bo.dur - BONUS_TAIL - 5; // danach reicht die Zeit nicht mehr bis zur Schleuse
    bo.podT -= dt;
    if (on && !late && bo.podT <= 0) {
      bo.podT = locksLerp(RESCUE.pod.gap[two ? 1 : 0], prog);
      const vy = R(RESCUE.pod.vy[0], RESCUE.pod.vy[1]);
      bo.it.push({ k: 'pod', id: bo.nid++, hv: 0, x: R(60, W - 60), y: -16 - vy * RESCUE.pod.lead, vx: 0, vy, sw: R(0, TAU), who: [] });
      bo.max += RESCUE.pod.val;
      bonusCue(true);
    }
    bo.heavyT -= dt;
    if (two && on && !late && bo.heavyT <= 0) {
      bo.heavyT = locksLerp(RESCUE.heavy.gap, prog);
      const vy = RESCUE.heavy.vy;
      bo.it.push({ k: 'pod', id: bo.nid++, hv: 1, x: R(110, W - 110), y: -20 - vy * RESCUE.pod.lead, vx: 0, vy, sw: R(0, TAU), who: [] });
      bo.max += RESCUE.heavy.val;
      bonusCue(true);
    }
    // Minen aus der Tiefe: bevorzugt auf die Mitte eines gespannten Seils, sonst auf ein Schiff oder irgendwohin
    bo.spawn -= dt;
    if (on && bo.spawn <= 0) {
      bo.spawn = locksLerp(RESCUE.mine.gap, prog);
      const ropes = [];
      for (const o of bo.it) if (o.k == 'pod') for (const i of o.who) if (G.players[i]) ropes.push([G.players[i], o]);
      let x = R(40, W - 40),
        y = R(120, H - 80);
      if (ropes.length && Math.random() < RESCUE.mine.rope) {
        const [p, o] = pick(ropes);
        x = (p.x + o.x) / 2 + R(-14, 14);
        y = (p.y + o.y) / 2 + R(-10, 10);
      } else if (live.length && Math.random() < RESCUE.mine.aim) {
        const p = pick(live);
        x = p.x + R(-30, 30);
        y = p.y + R(-30, 30);
      }
      const fly = locksLerp(RESCUE.mine.fly, prog);
      bo.it.push({ k: 'mine', x: clamp(x, 30, W - 30), y: clamp(y, 100, H - 70), z: BONUS_Z, v: BONUS_Z / fly, size: R(RESCUE.mine.size[0], RESCUE.mine.size[1]) });
    }
    // Seile greifen: Schiff ohne Kapsel berührt eine Kapsel, an der es noch nicht hängt
    for (const p of live) {
      if (p.stun > 0) {
        // Trudeln reißt das Seil
        const o = rescueTowOf(bo, p.i);
        if (o) rescueSnap(o, p.i);
        continue;
      }
      if (rescueTowOf(bo, p.i)) continue;
      const o = bo.it.find(q => q.k == 'pod' && q.y > 30 && q.who.length < (q.hv ? 2 : 1) && Math.hypot(p.x - q.x, p.y - q.y) < RESCUE.hook * (q.hv ? 1.3 : 1));
      if (o) {
        o.who.push(p.i);
        sfx('clink');
      }
    }
    for (const o of bo.it) {
      if (o.k == 'pod') {
        o.sw += dt;
        if (o.who.length) rescueTow(bo, o, dt);
        else {
          // Frei: treibt nach unten, schaukelt leicht, Restschwung vom gerissenen Seil klingt ab
          o.vx *= 1 - Math.min(1, dt * 2);
          o.vy += ((o.hv ? RESCUE.heavy.vy : 38) - o.vy) * Math.min(1, dt * 1.5);
          o.x = clamp(o.x + (o.vx + Math.sin(o.sw * 1.3) * 16) * dt, 30, W - 30);
          o.y += o.vy * dt;
          // Unten unter den Rumpf des Bergungsschiffs getrieben: verloren
          if (o.y > H - 30) o.dead = 1;
        }
        // In der Schleuse geborgen (nur am Seil, schwere Kapsel nur an zwei Seilen)
        if (o.who.length >= (o.hv ? 2 : 1) && rescueInBay(bo, o.x, o.y)) {
          o.dead = 1;
          const val = o.hv ? RESCUE.heavy.val : RESCUE.pod.val;
          bonusGain(val, o.x, o.y - 18, '#7affc0');
          bo.dlv = bo.t;
          sfx('coin');
          sfx('lock');
          pfxNet('burst', o.x, o.y, o.hv ? 1 : 0.6, '#7affc0');
        }
      } else if (o.k == 'mine') {
        o.z -= o.v * dt;
        if (o.z > 0) continue;
        o.dead = 1;
        explode(o.x, o.y, 14, '#ff7a4a', 0, 'M');
        sfx('boom');
        const rr = o.size * 0.8;
        for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < rr) bonusHit(p);
        // Seile im Explosionsradius reißen
        for (const q of bo.it)
          if (q.k == 'pod')
            for (const i of [...q.who]) {
              const p = G.players[i];
              if (p && segDist(o.x, o.y, [p.x, p.y, q.x, q.y]) < o.size * 0.55) rescueSnap(q, i);
            }
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    if (!front) {
      drawRescueBay(bo);
      // Kapseln mit Seilen und Marken
      for (const o of bo.it) if (o.k == 'pod') drawRescuePod(bo, o);
      drawRescueDemoPod(bo);
    }
    for (const o of bo.it) {
      if (o.k != 'mine') continue;
      const near = 1 - o.z / BONUS_Z;
      // Gefahr nach dem Signal-System: roter Zackenschatten, Fallfaden aus der Tiefe
      if (!front) {
        bonusShadow(o.x, o.y, o.size * 0.8, near);
        bonusThread(o.x, o.y, o.z, BONUS_WARN);
      }
      if (front == o.z < 25) bonusImg(SP.en_dmine.img, o.x, o.y, o.z, o.size);
    }
  }
};

/**
 * Bergungsschiff am unteren Rand: dunkler Rumpf über die ganze Breite mit Bernstein-Positionslichtern, darin die
 * offene Schleuse (gleitet hin und her) mit goldener Landemarke. Hängt eine Kapsel am Seil, zieht sich die Marke
 * zusammen und Leitstrahlen steigen auf (wohin man sie bringen muss).
 */
function drawRescueBay(bo) {
  const bx = rescueBayX(bo),
    by = RESCUE.bay.y,
    top = H - 30,
    towing = bo.it.some(o => o.k == 'pod' && o.who.length >= (o.hv ? 2 : 1));
  // Rumpf: Platten mit Fugen und Nieten, Oberkante hell
  gxRect(0, lx(top), LW, lx(H - top), '#0b0f12', 0.92);
  gxRect(0, lx(top), LW, 1, '#4a5a52', 0.9);
  for (let x = 0; x < W; x += 48) {
    gxRect(lx(x), lx(top) + 2, 1, lx(H - top) - 2, '#1c2428', 0.9);
    gxRect(lx(x + 24), lx(top) + 3, 1, 1, '#3a4a40', 0.8);
  }
  // Positionslichter blinken der Reihe nach zur Schleuse hin
  for (let j = 0; j < 10; j++) {
    const x = (j + 0.5) * (W / 10),
      on = ((tt * 6 - Math.abs(x - bx) / 60) | 0) % 4 == 0;
    gxRect(lx(x), lx(top) - 1, 2, 1, on ? '#ffcf6a' : '#5a4420', on ? 1 : 0.6);
    if (on) gxGlow(lx(x), lx(top), 6, '#ffb02e', 0.4);
  }
  // Offene Schleuse: dunkler Schacht, Rand aus Warnstreifen, Landemarke darauf
  gxCircle(lx(bx), lx(by), lx(RESCUE.bay.rx), '#020405', 0.85);
  for (let j = 0; j < 16; j++) {
    const a = (j / 16) * TAU;
    gxRect(snap(lx(bx + Math.cos(a) * RESCUE.bay.rx)), snap(lx(by + Math.sin(a) * RESCUE.bay.ry)), 2, 1, j % 2 ? '#ffcf6a' : '#1a1a10', 0.9);
  }
  const near = towing ? 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(tt * 6)) : 0.35;
  bonusMark(bx, by, RESCUE.bay.rx - 8, near, BONUS_GOLD, RESCUE.bay.ry / RESCUE.bay.rx);
  if (towing)
    // Leitstrahlen: drei Lichtstriche steigen aus der Schleuse auf
    for (let j = 0; j < 3; j++) {
      const c = (tt * 1.2 + j / 3) % 1;
      gxRect(lx(bx) - 10 + j * 10, lx(by - 20 - c * 90), 1, 6, BONUS_GOLD, 0.6 * (1 - c));
    }
}

/**
 * Eine Rettungskapsel: Seile zu den Schiffen (in Pilotenfarbe, mit leichtem Durchhang), Notlicht und Ring.
 * Frei: grüne Landemarke um die Kapsel (hier hin!), schwere Kapsel mit zwei Halbringen in beiden Pilotenfarben.
 * Schwere Kapsel an nur einem Seil: Seil gespannt und rot blinkend (der Partner fehlt). Oben: Randpfeil.
 */
function drawRescuePod(bo, o) {
  if (o.y < 4) {
    bonusEdgeArrow(o.x, clamp(1 + o.y / ((o.hv ? RESCUE.heavy.vy : 40) * RESCUE.pod.lead), 0, 1), '#7affc0');
    return;
  }
  const X = lx(o.x),
    Y = lx(o.y),
    stuck = o.hv && o.who.length == 1;
  // Seile: Durchhang zur Seite, je straffer desto gerader
  for (const i of o.who) {
    const p = G.players[i];
    if (!p) continue;
    const d = Math.hypot(o.x - p.x, o.y - p.y),
      sag = Math.max(0, RESCUE.rope - d) * 0.5 + 3,
      mx = (o.x + p.x) / 2 + sag,
      my = (o.y + p.y) / 2 + sag * 0.3,
      col = stuck && ((tt * 8) | 0) % 2 ? BONUS_WARN : bonusPilotCol(i);
    // Seil als kräftige Linie aus acht Stücken (quadratische Kurve über den Durchhangpunkt)
    let px = lx(p.x),
      py = lx(p.y) + 4;
    for (let k = 1; k <= 8; k++) {
      const t = k / 8,
        u = 1 - t,
        qx = u * u * lx(p.x) + 2 * u * t * lx(mx) + t * t * X,
        qy = u * u * (lx(p.y) + 4) + 2 * u * t * lx(my) + t * t * Y;
      gxLine(px, py, qx, qy, 2, '#05080a', 0.6); // dunkle Kante, damit das Seil auf dem Wrackboden lesbar bleibt
      gxLine(px, py, qx, qy, 1, col, 0.95);
      px = qx;
      py = qy;
    }
    gxGlowLine(lx(p.x), lx(p.y), X, Y, 4, col, 0.25);
  }
  // Notlicht und heller Hof (auch bei "Klassisch" gut zu sehen)
  gxGlow(X, Y, o.hv ? 22 : 16, '#7affc0', 0.4 + 0.2 * Math.sin(tt * 5 + o.sw));
  gxCircle(X, Y, o.hv ? 14 : 10, '#7affc0', 0.12);
  if (o.hv) {
    // Schwere Kapsel: zwei Kisten nebeneinander, mit Stahlband verbunden
    spr(SP.crategrave, o.x - 7, o.y, { sh: 4 });
    spr(SP.crategrave, o.x + 7, o.y, { sh: 4 });
    gxRect(X - 9, Y - 1, 18, 2, '#8a9a90', 0.9);
  } else spr(SP.crategrave, o.x, o.y, { sh: 4 });
  if (((tt * 3 + o.sw) | 0) % 2) gxCircle(X, Y - 6, 1.2, '#7affc0');
  if (!o.who.length || stuck) {
    // Hier hin: Landemarke um die Kapsel, pulsiert
    const near = 0.55 + 0.35 * Math.sin(tt * 4 + o.sw),
      r = RESCUE.hook * (o.hv ? 1.3 : 1);
    if (!o.hv) bonusMark(o.x, o.y, r, near, '#7affc0');
    else {
      // Zwei Halbringe in den Pilotenfarben: links Wolf, rechts Rabe (beide gebraucht)
      for (const [i, a0] of [[0, Math.PI / 2], [1, -Math.PI / 2]]) {
        const held = o.who.includes(i);
        for (let j = 0; j <= 14; j++) {
          const a = a0 + (j / 14) * Math.PI;
          gxRect(snap(lx(o.x + Math.cos(a) * r)), snap(lx(o.y + Math.sin(a) * r * 0.6)), held ? 2 : 1, 1, bonusPilotCol(i), held ? 1 : 0.5 + 0.4 * near);
        }
      }
      gxGlow(X, Y, lx(r) + 4, BONUS_GOLD, 0.15 + 0.2 * near);
    }
  }
}

/** Im Vorführbild: Kapsel am Seil hinter dem Geist, sobald er sie erreicht hat (allein eine, zu zweit die schwere). */
function drawRescueDemoPod(bo) {
  const u = bonusDemoU(bo);
  if (u < 0.45) return;
  const two = G.n > 1,
    d = rescueDemo(two),
    qs = d.paths.map(pts => bonusPathAt(pts, u)),
    cx = qs.reduce((a, q) => a + q.x, 0) / qs.length,
    cy = qs.reduce((a, q) => a + q.y, 0) / qs.length + RESCUE.rope * 0.8;
  qs.forEach((q, i) => gxLine(lx(q.x), lx(q.y) + 4, lx(cx), lx(cy), 1, two ? bonusPilotCol(i) : BONUS_GHOST, 0.7));
  gxCircle(lx(cx), lx(cy), two ? 9 : 6, '#7affc0', 0.6);
  gxGlow(lx(cx), lx(cy), 14, '#7affc0', 0.4);
}
