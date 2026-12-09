/* Biostorm · Spielwelt: Wände, Spielerzustand, Sektorstart, Gegnerwellen und Gegnerverhalten */
/* ---------- Welt ---------- */
/** SC Scrollstrecke, WK Wandstärke (0 = offen, 1 = voll), PAL aktueller Sektor, tt Laufzeit in s, best Bestwert. */
let SC = 0,
  WK = 1,
  PAL = LV[0],
  tt = 0,
  best = 0;
try {
  best = +localStorage.getItem('biostorm-best') || 0;
} catch (e) {}
/** Wandverlauf an Position y: Breite der linken und rechten Wand, je Thema anders geformt. */
const rawW = (d, s) => {
  const o = s * 913;
  return (
    30 +
    28 * Math.sin((d + o) * 0.0061) +
    22 * Math.sin((d + o) * 0.017 + s * 2) +
    14 * Math.sin((d + o) * 0.043 + s)
  );
};
/** Wandbreite mit Stufen und Fasen im Mech-Sektor, weich im Bio-Sektor. */
function wallF(d, s) {
  if (PAL.th != 'mech') return rawW(d, s);
  const sg = 120,
    b = Math.floor(d / sg),
    f = d - b * sg,
    q = x => Math.max(0, Math.round(rawW(x, s) / 12) * 12 + 6),
    v0 = q(b * sg),
    v1 = q((b + 1) * sg);
  return f < sg - 30 ? v0 : v0 + ((v1 - v0) * (f - (sg - 30))) / 30;
}
/** Linke und rechte Wandkante an Höhe y (in logischen Koordinaten). */
const wallL = y => WK * Math.max(0, wallF(SC - y, 0)),
  wallR = y => WK * Math.max(0, wallF(SC - y, 1));
/** Sterne im Hintergrund mit drei Tiefen. */
const STARS = Array.from({ length: 90 }, () => ({ x: R(0, W), y: R(0, H), z: R(0.15, 1) }));

/** Neuer Spieler i (0 oder 1). n = Anzahl Spieler, bestimmt die Startposition. */
function mkP(i, n) {
  return {
    i,
    x: n == 1 ? W / 2 : W / 2 + (i ? 50 : -50),
    y: H - 90,
    lives: 3,
    energy: 100,
    score: 0,
    cool: 0,
    hcool: 0,
    power: 1,
    side: 0,
    rear: 0,
    homing: 0,
    drone: 0,
    speed: 0,
    rapid: 0,
    inv: 2,
    dead: 0,
    out: false,
    hf: 0,
    dx: 0,
    da: 0,
    alt: false,
    c: i ? '#ffb02e' : '#38e8ff'
  };
}
/** Startet ein neues Spiel mit n Piloten (gemeinsame Kasse G.cash). */
function newGame(n) {
  G = { n, level: 0, cash: 0, players: [] };
  for (let i = 0; i < n; i++) G.players.push(mkP(i, n));
  startLevel();
}
/** Startet Sektor L: Thema, Musik, Wellen zurücksetzen. */
function startLevel() {
  const L = G.level;
  PAL = LV[L % LV.length];
  Object.assign(G, {
    t: 0,
    len: 55 + Math.min(L, 6) * 5,
    D: 1 + L * 0.3,
    en: [],
    pb: [],
    eb: [],
    pt: [],
    pk: [],
    ft: [],
    boss: null,
    phase: 'waves',
    spawnT: 2,
    banner: 3.5,
    clearT: 0,
    overT: 0,
    warnT: 0,
    sv: 60
  });
  SC = 0;
  WK = 1;
  G.players.forEach((p, k) => {
    p.x = G.n == 1 ? W / 2 : W / 2 + (k ? 50 : -50);
    p.y = H - 90;
    p.dead = 0;
    p.inv = 2;
    p.cool = 0;
    p.rapid = 0;
    if (!p.out) p.energy = Math.max(p.energy, 50);
  });
  state = 'play';
  paused = false;
  setSong('lv' + (L % 3));
  sfx('start');
}
/** Spieler ist im Spiel und nicht gerade zerstört. */
const alive = p => !p.out && p.dead <= 0;
/** Nächster lebender Spieler zu Punkt (x, y), Ziel für Gegner. */
function target(x, y) {
  let b = null,
    bd = 1e9;
  for (const p of G.players)
    if (alive(p)) {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        b = p;
      }
    }
  return b || { x: W / 2, y: H };
}
/** Nächster Gegner oder verwundbares Bossteil, Ziel für zielsuchende Raketen. */
function nearestEnemy(x, y) {
  let b = null,
    bd = 1e9;
  for (const e of G.en)
    if (!e.hid && !e.dead && e.y > 0) {
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) {
        bd = d;
        b = e;
      }
    }
  if (G.boss && !G.boss.dying)
    for (const t of bossTargets(G.boss)) {
      const d = (t.x - x) ** 2 + (t.y - y) ** 2;
      if (d < bd) {
        bd = d;
        b = t;
      }
    }
  return b;
}
/** Geschwindigkeit gegnerischer Schüsse, steigt mit jedem Sektor. */
const ebs = () => 150 + G.level * 12;
/** Feuert einen gegnerischen Schuss von (x, y) in Richtung a. */
const eShot = (x, y, a, s) => {
  G.eb.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s });
  sfx('eshot');
};
/** Gegner e schießt auf den nächsten Spieler, optional n Schüsse gefächert. */
function aim(e, spread, n = 1) {
  const p = target(e.x, e.y),
    a = Math.atan2(p.y - e.y, p.x - e.x);
  for (let j = 0; j < n; j++) eShot(e.x, e.y, a + (j - (n - 1) / 2) * spread, ebs());
}
/* ---------- Feuer der normalen Gegnerwellen (Bosse nutzen aim/ring/eShot direkt und bleiben unverändert) ---------- */

/** Tempo der Wellen-Schüsse: langsamer als bei den Bossen, damit man sie lesen und ausweichen kann. */
const waveShotSpeed = () => 120 + G.level * 10;
/** Höchstzahl gegnerischer Kugeln im Bild während der Wellen (Sektor 1: 14, 2: 20, 3: 26). */
const waveShotCap = () => 14 + G.level * 6;
/**
 * Darf Gegner e jetzt schießen? Nicht, wenn schon zu viele Kugeln fliegen (need = geplante Schüsse),
 * nicht aus dem unteren Bilddrittel und nicht aus nächster Nähe zu einem Piloten (unfaire Treffer ohne Reaktionszeit).
 */
function waveMayFire(e, need = 1) {
  if (G.eb.length + need > waveShotCap()) return false;
  if (e.y < 0 || e.y > H * 0.6) return false;
  const p = target(e.x, e.y);
  return Math.hypot(p.x - e.x, p.y - e.y) > 140;
}
/** Wellen-Gegner e schießt auf den nächsten Piloten, optional n Schüsse gefächert. */
function waveAim(e, spread, n = 1) {
  if (!waveMayFire(e, n)) return;
  const p = target(e.x, e.y),
    a = Math.atan2(p.y - e.y, p.x - e.x);
  for (let j = 0; j < n; j++) eShot(e.x, e.y, a + (j - (n - 1) / 2) * spread, waveShotSpeed());
}
/** Wellen-Gegner e feuert einen Ring aus n Schüssen, aber nur ganz (halbe Ringe sähen nach Fehler aus). */
function waveRing(e, n) {
  if (!waveMayFire(e, n)) return;
  ring(e.x, e.y, n, waveShotSpeed(), R(0, 1));
}
/** Ring aus n Schüssen rund um (x, y). */
function ring(x, y, n, s, off) {
  for (let j = 0; j < n; j++) eShot(x, y, off + (j / n) * TAU, s);
}
/** Explosion mit Partikeln, Ton und (online) Ereignis an den Gast. */
function explode(x, y, n, c, big) {
  if (NET && NET.on && NET.role == 'host')
    NET.ev.push(['x', Math.round(x), Math.round(y), n, c, big ? 1 : 0]);
  for (let i = 0; i < n; i++) {
    const a = R(0, TAU),
      s = R(30, big ? 260 : 170);
    G.pt.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      l: R(0.3, big ? 1.1 : 0.6),
      m: 1,
      c: Math.random() < 0.3 ? '#ffffff' : c,
      s: R(1.5, big ? 5 : 3.5)
    });
  }
  G.pt.push({ x, y, vx: 0, vy: 0, l: 0.25, m: 0.25, c, s: big ? 60 : 24, ring: 1 });
}
/** Schwebender Text (z. B. +50 Credits). */
const fText = (x, y, s, c) => G.ft.push({ x, y, s, c, t: 1.2 });

/* ---------- Gegnerwellen ---------- */
function spawnWave() {
  const L = G.level,
    hk = 1 + L * 0.3,
    pool = ['worm', 'spores', 'darts', 'worm', 'jelly', 'barn', 'spores'];
  if (L >= 1 || G.t > 20) pool.push('split', 'jelly');
  if (L >= 2) pool.push('darts', 'split');
  const k = pick(pool);
  if (k == 'worm') {
    // Wurm: schlängelt von oben herab; jeder dritte kreuzt das breite Feld schräg von einer Seite zur anderen
    const n = 6 + ((Math.random() * 4) | 0),
      cross = Math.random() < 0.35,
      dir = Math.random() < 0.5 ? 1 : -1,
      x0 = cross ? (dir > 0 ? 60 : W - 60) : R(180, W - 180),
      A = cross ? R(40, 70) : R(60, 200),
      f = R(1.3, 2.2),
      sp = R(110, 150),
      ph = R(0, TAU);
    for (let i = 0; i < n; i++)
      G.en.push({
        k: 'seg',
        x: -99,
        y: -99,
        x0,
        A,
        f,
        sp,
        ph,
        dir: cross ? dir : 0,
        t: -i * 0.13,
        r: i ? 10 : 13,
        hp: 1.5 * hk,
        head: !i,
        val: i == n - 1 ? 25 : 2,
        pts: i == n - 1 ? 300 : 50,
        flash: 0,
        hid: 1
      });
  } else if (k == 'spores') {
    // Sporen-Säule; auf dem breiten Feld oft spiegelbildlich als zwei Säulen
    const xa = R(140, W / 2 - 60),
      cols = Math.random() < 0.6 ? [xa, W - xa] : [R(140, W - 140)],
      vy = R(70, 95);
    for (const x0 of cols)
      for (let i = 0; i < 5; i++)
        G.en.push({
          k: 'spore',
          x: x0,
          y: -30 - i * 38,
          x0,
          t: i * 0.4,
          r: 12,
          hp: 2 * hk,
          val: 5,
          pts: 100,
          flash: 0,
          vy
        });
  } else if (k == 'jelly') {
    for (let i = 0; i < (L >= 1 ? 3 : 2); i++)
      G.en.push({
        k: 'jelly',
        x: R(140, W - 140),
        y: -40 - i * 40,
        ty: R(110, 230),
        t: 0,
        r: 20,
        hp: 9 * hk,
        val: 20,
        pts: 400,
        fireT: 1.5,
        flash: 0
      });
  } else if (k == 'darts') {
    // Pfeile: fliegen als V-Formation ein (Spitze vorn), dann stürzen sie sich einzeln auf die Piloten
    const n = 5 + (L > 0 ? 2 : 0),
      cx = R(260, W - 260);
    for (let i = 0; i < n; i++) {
      const o = i - (n - 1) / 2;
      G.en.push({
        k: 'dart',
        x: cx + o * 56,
        y: -20 - Math.abs(o) * 34,
        ty: R(80, 180),
        t: -i * 0.15,
        st: 0,
        vx: 0,
        vy: 0,
        r: 10,
        hp: hk,
        val: 4,
        pts: 150,
        flash: 0,
        ang: Math.PI / 2
      });
    }
  } else if (k == 'barn') {
    for (const s of [0, 1])
      if (WK > 0.5)
        G.en.push({
          k: 'barn',
          side: s,
          y: -20 - s * 140,
          x: 0,
          r: 13,
          hp: 4 * hk,
          val: 10,
          pts: 200,
          fireT: R(0.8, 1.6),
          flash: 0
        });
  } else
    G.en.push({
      k: 'split',
      x: R(130, W - 130),
      y: -40,
      t: 0,
      r: 24,
      hp: 12 * hk,
      val: 15,
      pts: 500,
      flash: 0
    });
}
/** Bewegt alle Gegner nach ihrem Muster und lässt sie schießen. */
function updEnemies(dt) {
  const D = G.D;
  for (const e of G.en) {
    e.flash = Math.max(0, e.flash - dt);
    switch (e.k) {
      case 'seg':
        e.t += dt;
        if (e.t < 0) {
          e.hid = 1;
          break;
        }
        e.hid = 0;
        if (e.dir) {
          // Querflug: waagerecht übers Feld, dabei langsam nach unten und auf und ab
          e.x = e.x0 + e.dir * e.t * e.sp * 1.6;
          e.y = -30 + e.t * e.sp * 0.55 + e.A * Math.sin(e.t * e.f + e.ph);
          if (e.x < -60 || e.x > W + 60 || e.y > H + 40) e.dead = 1;
        } else {
          e.y = -30 + e.t * e.sp;
          e.x = e.x0 + e.A * Math.sin(e.t * e.f + e.ph);
          if (e.y > H + 40) e.dead = 1;
        }
        break;
      case 'spore':
        e.t += dt;
        e.y += e.vy * dt;
        e.x = e.x0 + 45 * Math.sin(e.t * 2.2);
        if (Math.random() < dt * 0.16 * D) waveAim(e, 0);
        if (e.y > H + 40) e.dead = 1;
        break;
      case 'jelly':
        e.t += dt;
        if (e.t < 7) e.y += (e.ty - e.y) * Math.min(1, dt * 1.5);
        else e.y += 90 * dt;
        e.x = clamp(e.x + Math.sin(e.t * 0.9) * 25 * dt, 30, W - 30);
        e.fireT -= dt;
        if (e.fireT <= 0 && e.t < 7) {
          e.fireT = 3.4 / D + 1;
          waveRing(e, 6 + G.level);
        }
        if (e.y > H + 50) e.dead = 1;
        break;
      case 'dart':
        e.t += dt;
        if (e.t < 0) break;
        if (e.st == 0) {
          e.y += (e.ty - e.y) * Math.min(1, dt * 3);
          const p = target(e.x, e.y);
          e.ang = Math.atan2(p.y - e.y, p.x - e.x);
          if (e.t > 1.1) {
            e.vx = Math.cos(e.ang) * 360;
            e.vy = Math.sin(e.ang) * 360;
            e.st = 1;
          }
        } else {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        }
        if (e.y > H + 40 || e.x < -40 || e.x > W + 40) e.dead = 1;
        break;
      case 'barn':
        e.y += G.sv * dt;
        e.x = e.side ? W - wallR(e.y) + 3 : wallL(e.y) - 3;
        e.fireT -= dt;
        if (e.fireT <= 0 && e.y > 20 && e.y < H - 140) {
          e.fireT = 2.8 / D + 1;
          waveAim(e, 0);
        }
        if (e.y > H + 30) e.dead = 1;
        break;
      case 'split':
        e.t += dt;
        e.y += 45 * dt;
        e.x += Math.sin(e.t * 1.3) * 30 * dt;
        if (Math.random() < dt * 0.22 * D) waveAim(e, 0.25, 3);
        if (e.y > H + 50) e.dead = 1;
        break;
      case 'mini':
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vy += 30 * dt;
        if (e.y > H + 30 || e.y < -60 || e.x < -30 || e.x > W + 30) e.dead = 1;
        break;
    }
  }
}
/** Gegner zerstört: Punkte, Explosion, eventuell Credits oder Pickup. */
function killE(e, by) {
  e.dead = 1;
  const big = e.r > 18;
  explode(e.x, e.y, big ? 30 : 14, PAL.th == 'mech' ? '#ffb02e' : '#b85a6f', big);
  sfx('boom', big);
  if (by) {
    by.score += e.pts;
  }
  G.pk.push({ k: 'c', v: e.val, x: e.x, y: e.y, vy: 40, vx: R(-20, 20), t: 0 });
  if (Math.random() < (e.k == 'split' || e.k == 'jelly' ? 0.3 : 0.035))
    G.pk.push({ k: pick(['P', 'P', 'E', 'E', 'R']), x: e.x, y: e.y, vy: 50, vx: 0, t: 0 });
  if (e.k == 'split')
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * TAU + 0.3;
      G.en.push({
        k: 'mini',
        x: e.x,
        y: e.y,
        vx: Math.cos(a) * 110,
        vy: Math.sin(a) * 110,
        r: 8,
        hp: 1,
        val: 2,
        pts: 50,
        flash: 0
      });
    }
}
