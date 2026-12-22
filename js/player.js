/* Biostorm · Spielerschiffe: Schaden, Abschuss, Pulsbombe, Rettungskapsel, Steuerung */
/* ---------- Spieler ---------- */
/* Schießen (Hauptwaffen, Module, Ladeschuss) steht in js/weapons.js: fireP(), fireMain(), fireModules(). */
/** Spieler p nimmt Schaden d (Schild zuerst). */
function hurt(p, a, wall) {
  if (p.inv > 0 || !alive(p) || G.god) return;
  p.calm = 0; // Schildgenerator wartet nach jedem Treffer neu (js/weapons.js)
  // Ein echter Treffer (nicht das Schrammen an der Wand) lässt die gemeinsame Kombo verfallen
  if (!wall) {
    comboBreak();
    statsFor().hurt++; // für die Sektor-Wertung (js/weapons.js)
    metaHurt(); // "ohne Treffer" im Bosskampf (js/meta.js)
    resoHurt(p); // Treffer halbiert die Resonanz-Leiste (js/reso.js)
  }
  const before = p.energy;
  p.energy -= a;
  // Warnton, sobald der Schild unter 30 % fällt
  if (before > 30 && p.energy > 0 && p.energy <= 30) sfx('alarm');
  p.hf = 0.15;
  if (wall) sfx('scrape');
  else {
    p.inv = 0.5;
    sfx('hurt', 0, false, p.x);
    pfxNet('hurt', p.x, p.y, p.c); // Funken aus der Hülle (Wandfunken kommen aus pfxAmbient)
  }
  if (p.energy <= 0) killP(p);
}
/** Spieler p zerstört: Leben abziehen, eine Kanonenstufe geht verloren und schwebt davon, Wiedereinstieg nach kurzer Zeit. */
function killP(p) {
  explode(p.x, p.y, 50, p.c, 1);
  sfx('down', 0, false, p.x);
  p.lives--;
  diffShareLoss(p); // Koop Hart: gemeinsamer Vorrat, der Partner verliert mit (js/diff.js)
  p.energy = 0;
  p.rapid = 0;
  // Abschuss kostet eine Kanonenstufe (Phil, 2026-12-09): Sie treibt als Pickup davon und kann zurückgeholt werden
  if (p.power > 1) {
    p.power--;
    G.pk.push({ k: 'P', own: 1, x: p.x, y: p.y, vy: 22, vx: R(-30, 30), t: 0 }); // own: zählt über POWER_PICK_MAX hinaus
    fText(p.x, p.y - 24, 'Kanone -1', p.c);
  }
  if (p.lives <= 0) {
    p.out = true;
    p.dead = 0;
    // Zu zweit bleibt eine Rettungskapsel zurück, die der Partner bergen kann
    p.cx = p.x;
    p.cy = p.y;
    p.rev = 0;
  } else p.dead = 2.2;
}

/* ---------- Pulsbombe (zweiter Knopf) ---------- */

/** Höchstzahl Pulsbomben je Pilot und Reichweite der Druckwelle (logische Pixel). */
const BOMB_MAX = 3,
  BOMB_RANGE = 280;
/**
 * Pilot p zündet eine Pulsbombe: löscht alle Gegnerkugeln, beschädigt Wellen-Gegner in Reichweite stark
 * und macht p kurz unverwundbar. Bosse nimmt sie bewusst nicht mit, deren Taktik bleibt Pflicht.
 */
function useBomb(p) {
  p.bombs--;
  if (G.ms) G.ms.bomb = (G.ms.bomb || 0) + 1; // Zahl der Bomben im Sektor: nicht mehr "ohne Pulsbombe" (js/meta.js)
  p.bombT = 1;
  p.inv = Math.max(p.inv, 1);
  for (const b of G.eb) b.dead = 1;
  for (const e of G.en)
    if (!e.dead && !e.hid && Math.hypot(e.x - p.x, e.y - p.y) < BOMB_RANGE) {
      e.hp -= 12;
      e.flash = 0.1;
      if (e.hp <= 0) killE(e, p);
    }
  G.bfx = { x: p.x, y: p.y, t: 0, c: p.c }; // Druckwelle zum Zeichnen (geht mit dem Spielzustand an den Gast)
  addShake(3);
  explode(p.x, p.y, 40, '#cdb8ff', 1);
  sfx('boomBig', 0, false, p.x);
  sfx('phase');
}

/* ---------- Rettungskapsel (nur zu zweit) ---------- */

/** Sekunden, die der Partner neben der Kapsel bleiben muss, und Abstand dafür (logische Pixel). */
const REVIVE_TIME = 2,
  REVIVE_DIST = 56;
/**
 * Kapsel eines ausgeschiedenen Piloten treibt langsam nach unten und pendelt.
 * Bleibt der Partner nah genug, füllt sich der Ring; voll = Pilot ist mit einem Leben und halbem Schild zurück.
 */
function updCapsule(p, dt) {
  if (G.n < 2 || G.phase == 'clear') return;
  // Koop Hart: nur eine Rettung je Sektor (js/diff.js); danach treibt die Kapsel nur noch
  const canRev = diffMayRevive();
  p.cy = Math.min(H - 70, p.cy + 14 * dt);
  p.cx = clamp(p.cx + Math.sin(tt * 0.8 + p.i) * 20 * dt, 40, W - 40);
  const mate = G.players[1 - p.i];
  const near = canRev && alive(mate) && Math.hypot(mate.x - p.cx, mate.y - p.cy) < REVIVE_DIST;
  p.rev = near ? p.rev + dt : Math.max(0, p.rev - dt * 0.5);
  if (p.rev < REVIVE_TIME) return;
  p.out = false;
  // Gemeinsame Leben (Koop Hart): zurück mit dem Vorrat des Partners, mindestens einem Leben
  p.lives = diffK('shared') ? Math.max(1, mate.lives) : 1;
  G.revUsed = (G.revUsed || 0) + 1;
  p.energy = 50;
  p.inv = 2.5;
  p.x = p.cx;
  p.y = p.cy;
  p.rev = 0;
  sfx('revive');
  fText(p.x, p.y - 24, 'Gerettet!', p.c);
  badgeGet('rescue');
}
/**
 * Richtung zum Mausziel (tx, ty) als Vektor mit Länge höchstens 1, also nie schneller als mit der Tastatur.
 * step = Strecke, die das Schiff in diesem Frame mit voller Geschwindigkeit fliegt: kurz vor dem Ziel wird
 * der Vektor so weit gekürzt, dass das Schiff genau ankommt statt hin und her zu zittern.
 */
function mouseDir(p, tx, ty, step) {
  const vx = tx - p.x,
    vy = ty - p.y,
    d = Math.hypot(vx, vy);
  if (d < 0.5) return [0, 0];
  const k = Math.min(1, d / Math.max(step, 0.001)) / d;
  return [vx * k, vy * k];
}
/** Bewegt die Spieler, Wandkollision, Waffen, Wiedereinstieg. */
function updPlayers(dt) {
  G.players.forEach((p, i) => {
    const c = IN[i];
    p.inv = Math.max(0, p.inv - dt);
    p.hf = Math.max(0, p.hf - dt);
    p.rapid = Math.max(0, p.rapid - dt);
    p.bombT = Math.max(0, p.bombT - dt);
    p.cool -= dt;
    p.da += dt * 3;
    if (p.dead > 0) {
      p.dead -= dt;
      if (p.dead <= 0) {
        p.energy = 100;
        p.inv = 2.5;
        p.x = W / 2;
        p.y = H - 80;
        sfx('respawn');
      }
      return;
    }
    if (p.out) return updCapsule(p, dt);
    // Bonus-Etappe: nach einem Treffer trudelt das Schiff kurz ohne Steuerung (js/bonus.js)
    if (bonusStun(p, dt)) return;
    const sp = 190 + p.speed * 40;
    let dx = c.r - c.l,
      dy = c.d - c.u;
    if (dx && dy) {
      dx *= 0.7071;
      dy *= 0.7071;
    }
    // Analoger Stick: leicht gekippt = langsam, voll gekippt = volles Tempo (Länge höchstens 1, js/controls.js)
    if (c.sx || c.sy) {
      dx = c.sx;
      dy = c.sy;
    }
    // Maussteuerung: Schiff fliegt mit normalem Tempo zum Zeiger (js/controls.js, mouseSteer)
    if (c.mx != null) [dx, dy] = mouseDir(p, c.mx, c.my, sp * dt);
    // Trägheit und Ausweichrolle (js/flight.js)
    [dx, dy] = flightSteer(p, c, dx, dy, sp, dt);
    p.dx += (clamp(dx, -1, 1) - p.dx) * Math.min(1, dt * 12);
    p.x = clamp(p.x + dx * sp * dt, 14, W - 14);
    p.y = clamp(p.y + dy * sp * dt, 64, H - 24);
    const wl = wallL(p.y),
      wr = W - wallR(p.y);
    if (p.x - 11 < wl) {
      p.x = wl + 11;
      hurt(p, 45 * dt, 1);
    }
    if (p.x + 11 > wr) {
      p.x = wr - 11;
      hurt(p, 45 * dt, 1);
    }
    terPlayer(p, dt); // Spaltwand in der Mitte (js/terrain.js)
    // In Bonus-Etappen ohne Waffen bleiben Kanone, Module und Bombe still
    const armed = !bonusNoFire();
    if (c.f && p.cool <= 0 && armed) fireP(p);
    if (c.pb && p.bombs > 0 && p.bombT <= 0 && !inBonus()) useBomb(p);
    if (c.f && p.homing && armed) {
      p.hcool -= dt;
      if (p.hcool <= 0) {
        // Suchsporen: seltener und schwächer als früher (0,9 s statt 0,6 s, Schaden 1,4 statt 2,2)
        p.hcool = 0.9 / p.homing;
        for (const s of [-1, 1])
          G.pb.push({ x: p.x + s * 12, y: p.y, vx: s * 140, vy: -160, d: 1.4, o: p, k: 'h', t: 0 });
        sfx('homing', 0, false, p.x);
      }
    }
  });
}
