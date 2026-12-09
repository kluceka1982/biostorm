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
      S(-10, -1.3, 0.8, 'b', p.y);
      S(10, 1.3, 0.8, 'b', p.y);
      if (p.side > 1) {
        S(-10, -0.7, 0.8);
        S(10, 0.7, 0.8);
      }
    }
    if (p.rear) {
      S(0, Math.PI, 1, 'b', p.y + 14);
      S(-4, Math.PI + 0.35, 0.8, 'b', p.y + 14);
      S(4, Math.PI - 0.35, 0.8, 'b', p.y + 14);
    }
    for (let j = 0; j < p.drone; j++) {
      const a = p.da + j * Math.PI;
      G.pb.push({
        x: p.x + Math.cos(a) * 30,
        y: p.y + Math.sin(a) * 16 - 4,
        vx: 0,
        vy: -600,
        d: 0.8,
        o: p,
        k: 's'
      });
    }
  }
  sfx('shot');
}
/** Spieler p nimmt Schaden d (Schild zuerst). */
function hurt(p, a, wall) {
  if (p.inv > 0 || !alive(p)) return;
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
/** Spieler p zerstört: Leben abziehen, Wiedereinstieg nach kurzer Zeit. */
function killP(p) {
  explode(p.x, p.y, 50, p.c, 1, 'M'); // Schiffswrack: Metalltrümmer
  sfx('down');
  p.lives--;
  p.energy = 0;
  if (p.lives <= 0) {
    p.out = true;
    p.dead = 0;
  } else p.dead = 2.2;
}
/** Bewegt die Spieler, Wandkollision, Waffen, Wiedereinstieg. */
function updPlayers(dt) {
  G.players.forEach((p, i) => {
    const c = IN[i];
    p.inv = Math.max(0, p.inv - dt);
    p.hf = Math.max(0, p.hf - dt);
    p.rapid = Math.max(0, p.rapid - dt);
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
    if (p.out) return;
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
    if (c.f && p.homing) {
      p.hcool -= dt;
      if (p.hcool <= 0) {
        p.hcool = 0.6 / p.homing;
        for (const s of [-1, 1])
          G.pb.push({ x: p.x + s * 12, y: p.y, vx: s * 140, vy: -160, d: 2.2, o: p, k: 'h', t: 0 });
        sfx('homing');
      }
    }
  });
}
