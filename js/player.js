/* Biostorm · Spielerschiffe: Waffen, Schaden, Steuerung */
/* ---------- Spieler ---------- */
/** Spieler p schießt: Hauptwaffe je Power-Stufe, Seiten- und Heckkanonen, zielsuchende Raketen. */
function fireP(p) {
  p.cool = p.rapid > 0 ? 0.075 : 0.13;
  p.alt = !p.alt;
  const x = p.x,
    y = p.y - 16;
  const S = (dx, a, d = 1, k = 'b', yy = y) =>
    G.pb.push({ x: x + dx, y: yy, vx: Math.sin(a) * 640, vy: -Math.cos(a) * 640, d, o: p, k });
  switch (p.power) {
    case 1:
      S(0, 0);
      break;
    case 2:
      S(-5, 0);
      S(5, 0);
      break;
    case 3:
      S(0, 0);
      S(-7, -0.08);
      S(7, 0.08);
      break;
    case 4:
      S(-4, 0);
      S(4, 0);
      S(-9, -0.12);
      S(9, 0.12);
      break;
    default:
      S(-4, 0, 1.2);
      S(4, 0, 1.2);
      S(-9, -0.1);
      S(9, 0.1);
      S(-12, -0.22);
      S(12, 0.22);
  }
  if (p.alt) {
    if (p.side) {
      // Zusatzwaffen schwächer als die Hauptkanone (Schaden 0,5), damit Händler-Upgrades nicht alles erledigen
      S(-10, -1.3, 0.5, 'b', p.y);
      S(10, 1.3, 0.5, 'b', p.y);
      if (p.side > 1) {
        S(-10, -0.7, 0.5);
        S(10, 0.7, 0.5);
      }
    }
    if (p.rear) {
      S(0, Math.PI, 0.6, 'b', p.y + 14);
      S(-4, Math.PI + 0.35, 0.5, 'b', p.y + 14);
      S(4, Math.PI - 0.35, 0.5, 'b', p.y + 14);
    }
    for (let j = 0; j < p.drone; j++) {
      const a = p.da + j * Math.PI;
      G.pb.push({
        x: p.x + Math.cos(a) * 30,
        y: p.y + Math.sin(a) * 16 - 4,
        vx: 0,
        vy: -600,
        d: 0.5,
        o: p,
        k: 's'
      });
    }
  }
  sfx('shot');
}
/** Spieler p nimmt Schaden d (Schild zuerst). */
function hurt(p, a, wall) {
  if (p.inv > 0 || !alive(p) || G.god) return;
  // Ein echter Treffer (nicht das Schrammen an der Wand) lässt die gemeinsame Kombo verfallen
  if (!wall) comboBreak();
  const before = p.energy;
  p.energy -= a;
  // Warnton, sobald der Schild unter 30 % fällt
  if (before > 30 && p.energy > 0 && p.energy <= 30) sfx('alarm');
  p.hf = 0.15;
  if (wall) sfx('scrape');
  else {
    p.inv = 0.5;
    sfx('hurt');
    pfxNet('hurt', p.x, p.y, p.c); // Funken aus der Hülle (Wandfunken kommen aus pfxAmbient)
  }
  if (p.energy <= 0) killP(p);
}
/** Spieler p zerstört: Leben abziehen, eine Kanonenstufe geht verloren und schwebt davon, Wiedereinstieg nach kurzer Zeit. */
function killP(p) {
  explode(p.x, p.y, 50, p.c, 1);
  sfx('down');
  p.lives--;
  p.energy = 0;
  p.rapid = 0;
  // Abschuss kostet eine Kanonenstufe (Phil, 2026-12-09): Sie treibt als Pickup davon und kann zurückgeholt werden
  if (p.power > 1) {
    p.power--;
    G.pk.push({ k: 'P', x: p.x, y: p.y, vy: 22, vx: R(-30, 30), t: 0 });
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
  sfx('boomBig');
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
  p.cy = Math.min(H - 70, p.cy + 14 * dt);
  p.cx = clamp(p.cx + Math.sin(tt * 0.8 + p.i) * 20 * dt, 40, W - 40);
  const mate = G.players[1 - p.i];
  const near = alive(mate) && Math.hypot(mate.x - p.cx, mate.y - p.cy) < REVIVE_DIST;
  p.rev = near ? p.rev + dt : Math.max(0, p.rev - dt * 0.5);
  if (p.rev < REVIVE_TIME) return;
  p.out = false;
  p.lives = 1;
  p.energy = 50;
  p.inv = 2.5;
  p.x = p.cx;
  p.y = p.cy;
  p.rev = 0;
  sfx('revive');
  fText(p.x, p.y - 24, 'Gerettet!', p.c);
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
    const sp = 190 + p.speed * 40;
    let dx = c.r - c.l,
      dy = c.d - c.u;
    if (dx && dy) {
      dx *= 0.7071;
      dy *= 0.7071;
    }
    p.dx += (dx - p.dx) * Math.min(1, dt * 12);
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
    if (c.f && p.cool <= 0) fireP(p);
    if (c.pb && p.bombs > 0 && p.bombT <= 0) useBomb(p);
    if (c.f && p.homing) {
      p.hcool -= dt;
      if (p.hcool <= 0) {
        // Suchsporen: seltener und schwächer als früher (0,9 s statt 0,6 s, Schaden 1,4 statt 2,2)
        p.hcool = 0.9 / p.homing;
        for (const s of [-1, 1])
          G.pb.push({ x: p.x + s * 12, y: p.y, vx: s * 140, vy: -160, d: 1.4, o: p, k: 'h', t: 0 });
        sfx('homing');
      }
    }
  });
}
