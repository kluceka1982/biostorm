/* Biostorm · Endbosse mit Taktik-Phasen: Mutterkern, Bastion-7, Schwarmherz */
/* ---------- Bosse: Taktik statt Dauerfeuer. Teile (parts) sind einzeln treffbar ---------- */
function setHint(b, s) {
  b.hint = s;
  b.hintT = 4;
}
/** Erzeugt den Boss des aktuellen Sektors (Sektor 1 Mutterkern, 2 Bastion-7, 3 Schwarmherz). Solo: weniger Trefferpunkte, längere Zeitfenster. */
function mkBoss() {
  const k = ['mother', 'bastion', 'heart'][G.level % 3],
    np = G.players.filter(p => !p.out).length,
    solo = np < 2,
    hk = (1 + G.level * 0.3) * (solo ? 0.75 : 1),
    tw = solo ? 1.6 : 1;
  const b = {
    k,
    x: W / 2,
    y: -170,
    t: 0,
    r: 46,
    hp: 1,
    max: 1,
    atk: 2.5,
    mt: 0,
    st: 0,
    spin: 0,
    flash: 0,
    dying: false,
    dieT: 0,
    solo,
    tw,
    hk,
    parts: [],
    hint: '',
    hintT: 0,
    lock: 0,
    lockT: 0,
    beam: null,
    beamT: 1.5,
    status: '',
    burst: 0,
    bt: 0
  };
  if (k == 'mother') {
    b.hp = b.max = 150 * hk;
    b.r = 56;
    b.open = 0;
    b.parts = [
      [0, 210],
      [0, 380],
      [W, 210],
      [W, 380]
    ].map(([ax, ay], i) => ({
      k: 'vein',
      ax,
      ay,
      x: ax,
      y: ay,
      r: 15,
      hp: 22 * hk,
      max: 22 * hk,
      alive: 1,
      i,
      flash: 0
    }));
    setHint(b, 'Zerstört die Nährstränge an den Seiten!');
  }
  if (k == 'bastion') {
    b.hp = b.max = 170 * hk;
    b.r = 34;
    b.shield = 1;
    b.down = 0;
    b.parts = [0, 1].map(i => ({
      k: 'pylon',
      x: i ? W - 34 : 34,
      y: 300,
      r: 16,
      hp: 30 * hk,
      max: 30 * hk,
      alive: 1,
      i,
      ph: i * Math.PI,
      fire: R(1, 2),
      re: 0,
      flash: 0
    }));
    setHint(b, 'Schild aktiv: Reaktor-Pylone an den Schienen zerstören!');
  }
  if (k == 'heart') {
    b.r = 50;
    b.heat = 0;
    b.split = 0;
    b.halves = null;
    b.parts = [0.18, 0.5, 0.82].map((fx, i) => ({
      k: 'hose',
      ax: W * fx,
      ay: 46,
      x: W * fx,
      y: 90,
      r: 14,
      hp: 24 * hk,
      max: 24 * hk,
      alive: 1,
      i,
      flash: 0
    }));
    b.hp = b.max = b.parts.reduce((a, p) => a + p.max, 0);
    setHint(b, 'Kappt die Kühlschläuche!');
  }
  return b;
}
/** Wählt einen Spieler als Ziel (für Laserblick und Zielmarkierung); wechselt bei zwei Piloten ab. */
const lockTarget = b => {
  const p = G.players[b.lock];
  return p && alive(p) ? p : target(b.x, b.y);
};
/** Wechselt das Ziel zum anderen lebenden Spieler. */
function nextLock(b) {
  for (let j = 1; j <= G.players.length; j++) {
    const k = (b.lock + j) % G.players.length;
    if (alive(G.players[k])) {
      b.lock = k;
      return;
    }
  }
}
/** Liefert die gerade verwundbaren Bossteile (für zielsuchende Raketen). */
function bossTargets(b) {
  const t = b.parts.filter(p => p.alive);
  if (b.k == 'mother' && b.open > 0) t.push({ x: b.x, y: b.y + 6 });
  if (b.k == 'bastion' && !b.shield) t.push(b);
  if (b.halves) b.halves.forEach(h => h.alive && t.push(h));
  return t;
}
/** Bewegt den Boss, fährt ihn ein und ruft die Logik des jeweiligen Bosstyps auf. */
function updBoss(dt) {
  const b = G.boss;
  b.t += dt;
  b.flash = Math.max(0, b.flash - dt);
  b.hintT -= dt;
  for (const p of b.parts) p.flash = Math.max(0, p.flash - dt);
  if (b.dying) {
    b.dieT -= dt;
    b.beam = null;
    if (Math.random() < dt * 14) {
      const h = b.halves ? pick(b.halves) : b;
      explode(h.x + R(-50, 50), h.y + R(-40, 40), 14, pick(['#ff5c8a', '#ffd25e', '#ffb02e']), 1);
      sfx('boom', 1);
    }
    if (b.dieT <= 0) {
      const cx = b.halves ? W / 2 : b.x;
      explode(cx, b.y, 80, '#ffd25e', 1);
      for (let j = 0; j < 24; j++)
        G.pk.push({
          k: 'c',
          v: 15,
          x: cx + R(-60, 60),
          y: b.y + R(-40, 40),
          vy: R(20, 80),
          vx: R(-60, 60),
          t: 0
        });
      const bonus = G.players.filter(p => !p.out).length * (200 + G.level * 60);
      G.cash += bonus;
      fText(W / 2, H / 2 + 60, '+' + bonus + ' Bonus', '#ffe9a8');
      G.boss = null;
      G.phase = 'clear';
      G.clearT = 3.5;
    }
    return;
  }
  b.y += (140 - b.y) * Math.min(1, dt * 0.8);
  const on = b.y > 100;
  if (b.k == 'mother') updMother(b, dt, on);
  else if (b.k == 'bastion') updBastion(b, dt, on);
  else updHeart(b, dt, on);
  if (b.mt > 0) {
    b.mt -= dt;
    b.spin2 = (b.spin2 || 0) + dt * 3.5;
    b.st -= dt;
    if (b.st <= 0) {
      b.st = 0.09;
      eShot(b.x, b.y, b.spin2, 140);
      eShot(b.x, b.y, b.spin2 + Math.PI, 140);
    }
  }
}
/** Mutterkern: Nährstränge an den Wänden zerstören öffnet den Panzer, dann ist das Auge verwundbar. Laserblick verfolgt abwechselnd einen Spieler. Stränge wachsen nach. */
function updMother(b, dt, on) {
  b.x = W / 2 + 50 * Math.sin(b.t * 0.35);
  for (const v of b.parts) {
    const ex = b.x + (v.ax ? 44 : -44),
      ey = b.y + 24;
    v.x = v.ax + (ex - v.ax) * 0.42 + Math.sin(b.t * 2 + v.i) * 6;
    v.y = v.ay + (ey - v.ay) * 0.42 + Math.cos(b.t * 1.7 + v.i) * 6;
  }
  const al = b.parts.filter(v => v.alive).length;
  if (b.open > 0) {
    b.open -= dt;
    b.status = 'Auge offen: ' + Math.max(0, b.open).toFixed(1) + ' s';
    if (!b.beam) {
      b.beamT -= dt;
      if (b.beamT <= 0) {
        nextLock(b);
        const t = lockTarget(b);
        b.beam = { tx: t.x, ty: t.y, ch: 0.9, on: 1.3, who: b.lock };
        sfx('charge');
      }
    } else {
      const t = lockTarget(b),
        bm = b.beam,
        sp = bm.ch > 0 ? 170 : 75,
        d = Math.hypot(t.x - bm.tx, t.y - bm.ty) || 1,
        m = Math.min(d, sp * dt);
      bm.tx += ((t.x - bm.tx) / d) * m;
      bm.ty += ((t.y - bm.ty) / d) * m;
      if (bm.ch > 0) {
        bm.ch -= dt;
        if (bm.ch <= 0) sfx('laser');
      } else {
        bm.on -= dt;
        const ox = b.x,
          oy = b.y + 6,
          dx = bm.tx - ox,
          dy = bm.ty - oy,
          dl = Math.hypot(dx, dy) || 1;
        for (const p of G.players)
          if (alive(p) && p.inv <= 0) {
            const s = ((p.x - ox) * dx + (p.y - oy) * dy) / dl;
            if (s > 0) {
              const px = ox + (dx / dl) * s,
                py = oy + (dy / dl) * s;
              if (Math.hypot(p.x - px, p.y - py) < 12) {
                p.energy -= 50 * dt;
                p.hf = 0.1;
                sfx('scrape');
                if (p.energy <= 0) killP(p);
              }
            }
          }
        if (bm.on <= 0) {
          b.beam = null;
          b.beamT = 1.1;
        }
      }
    }
    if (b.open <= 0) {
      b.parts.forEach(v => {
        v.alive = 1;
        v.hp = v.max;
      });
      b.beam = null;
      sfx('regrow');
      setHint(b, 'Die Stränge wachsen nach. Noch einmal!');
    }
  } else {
    b.status = 'Nährstränge: ' + al + ' / 4';
    if (al == 0) {
      b.open = 7 * b.tw;
      b.beamT = 1.2;
      sfx('open');
      setHint(b, 'Der Panzer ist offen: aufs Auge! Der Blick jagt euch abwechselnd.');
    }
  }
  b.atk -= dt;
  if (b.atk <= 0 && on) {
    b.atk = b.open > 0 ? 1.7 : 1.9 / Math.min(1.6, G.D);
    if (b.open > 0) ring(b.x, b.y, 12, 115 + G.level * 10, b.t);
    else {
      const m = pick(['spread', 'veins', 'spawn', 'spread', 'veins']);
      if (m == 'spread') {
        const p = target(b.x, b.y),
          a = Math.atan2(p.y - b.y - 40, p.x - b.x);
        for (let j = 0; j < 5; j++) eShot(b.x, b.y + 40, a + (j - 2) * 0.17, ebs());
      }
      if (m == 'veins') b.parts.forEach(v => v.alive && aim(v, 0));
      if (m == 'spawn')
        for (let j = 0; j < 3; j++) {
          const a = Math.PI / 2 + (j - 1) * 0.6;
          G.en.push({
            k: 'mini',
            x: b.x,
            y: b.y + 40,
            vx: Math.cos(a) * 90,
            vy: Math.sin(a) * 90,
            r: 8,
            hp: 1,
            val: 2,
            pts: 50,
            flash: 0
          });
        }
    }
  }
}
/** Bastion-7: rotierender Schildring mit Lücke. Zwei Reaktor-Pylone auf Schienen zerstören senkt den Schild für kurze Zeit. Zielmarkierung mit Salve. */
function updBastion(b, dt, on) {
  b.x = W / 2 + 80 * Math.sin(b.t * 0.4);
  b.spin += dt * 1.15;
  for (const p of b.parts) {
    if (p.alive) {
      p.y = 380 + 190 * Math.sin(b.t * 0.55 + p.ph);
      p.fire -= dt;
      if (p.fire <= 0 && on) {
        p.fire = R(1.5, 2.5) / Math.min(1.6, G.D);
        aim(p, 0);
      }
    } else if (b.shield) {
      p.re -= dt;
      if (p.re <= 0) {
        p.alive = 1;
        p.hp = p.max;
        sfx('shieldUp');
        setHint(b, 'Pylon neu geladen. Beide müssen zugleich fallen!');
      }
    }
  }
  if (!b.shield) {
    b.down -= dt;
    b.status = 'Schild unten: ' + Math.max(0, b.down).toFixed(1) + ' s';
    if (b.down <= 0) {
      b.shield = 1;
      b.parts.forEach(p => {
        p.alive = 1;
        p.hp = p.max;
      });
      sfx('shieldUp');
      setHint(b, 'Schild wieder oben!');
    }
  } else {
    b.status = 'Schild aktiv · Pylone ' + b.parts.filter(p => p.alive).length + ' / 2';
    if (b.parts.every(p => !p.alive)) {
      b.shield = 0;
      b.down = 8 * b.tw;
      sfx('shieldDown');
      setHint(b, 'Schild unten: auf den Kern!');
    }
  }
  b.lockT -= dt;
  if (b.lockT <= 0) {
    b.lockT = 4;
    nextLock(b);
    sfx('lock');
  }
  b.atk -= dt;
  if (b.atk <= 0 && on) {
    b.atk = b.solo ? 1.6 : 1.15;
    b.burst = 3;
    b.bt = 0;
    if (b.shield && Math.random() < 0.35) ring(b.x, b.y, 10, 110, b.t);
  }
  if (b.burst > 0) {
    b.bt -= dt;
    if (b.bt <= 0) {
      b.bt = 0.13;
      b.burst--;
      const t = lockTarget(b);
      eShot(b.x, b.y + 26, Math.atan2(t.y - b.y - 26, t.x - b.x), ebs() + 80);
    }
  }
}
/** Schwarmherz: Kühlschläuche kappen, dann teilt es sich in zwei Hälften, die innerhalb von 5 s (solo länger) beide fallen müssen, sonst erholen sie sich. */
function updHeart(b, dt, on) {
  if (!b.halves) {
    b.x = W / 2 + 40 * Math.sin(b.t * 0.5);
    for (const h of b.parts) {
      h.x = h.ax + (b.x - h.ax) * 0.5 + Math.sin(b.t * 2 + h.i) * 5;
      h.y = (h.ay + b.y) * 0.5 + Math.cos(b.t * 1.6 + h.i) * 5;
    }
    const al = b.parts.filter(h => h.alive).length;
    b.heat = 1 - al / 3;
    b.hp = b.parts.reduce((a, p) => a + (p.alive ? p.hp : 0), 0) + (b.halves ? 0 : 0);
    if (b.split > 0) {
      b.split -= dt;
      b.status = 'Überhitzung!';
      if (Math.random() < dt * 10) {
        explode(b.x + R(-40, 40), b.y + R(-30, 30), 10, '#ff6a3d', 0);
        sfx('boom');
      }
      if (b.split <= 0) {
        const H0 = 95 * b.hk;
        b.halves = [0, 1].map(i => ({
          x: b.x + (i ? 20 : -20),
          y: b.y,
          tx: i ? W * 0.72 : W * 0.28,
          hp: H0,
          max: H0,
          alive: 1,
          rev: 0,
          flash: 0,
          i
        }));
        b.max = H0 * 2;
        sfx('split');
        setHint(b, 'Beide Hälften kurz nacheinander zerstören, sonst heilen sie sich!');
      }
      return;
    }
    b.status = 'Kühlschläuche: ' + al + ' / 3';
    if (al == 0) {
      b.split = 2.2;
      sfx('overheat');
      setHint(b, 'Der Reaktor überhitzt!');
      return;
    }
    b.atk -= dt;
    if (b.atk <= 0 && on) {
      b.atk = 1.8 / Math.min(1.5, G.D);
      const m = pick(['spiral', 'spread', 'spawn']);
      if (m == 'spiral') b.mt = 1.6;
      if (m == 'spread') {
        const p = target(b.x, b.y),
          a = Math.atan2(p.y - b.y, p.x - b.x);
        for (let j = 0; j < 4; j++) eShot(b.x, b.y + 30, a + (j - 1.5) * 0.2, ebs());
      }
      if (m == 'spawn')
        for (let j = 0; j < 3; j++)
          G.en.push({
            k: 'dart',
            x: b.x + R(-40, 40),
            y: b.y + 40,
            ty: b.y + R(60, 150),
            t: -j * 0.2,
            st: 0,
            vx: 0,
            vy: 0,
            r: 10,
            hp: 1 + G.level * 0.3,
            val: 4,
            pts: 150,
            flash: 0,
            ang: Math.PI / 2
          });
    }
    return;
  }
  const hs = b.halves;
  b.hp = hs.reduce((a, h) => a + (h.alive ? h.hp : 0), 0);
  hs.forEach(h => {
    h.flash = Math.max(0, h.flash - dt);
    if (h.alive) {
      h.x += (h.tx + Math.sin(b.t * 0.7 + h.i * 2) * 50 - h.x) * Math.min(1, dt * 1.5);
      h.y = 150 + Math.sin(b.t * 0.9 + h.i) * 40;
    }
  });
  const dead = hs.filter(h => !h.alive);
  if (dead.length == 1) {
    const h = dead[0];
    h.rev -= dt;
    b.status = 'Fenster: ' + Math.max(0, h.rev).toFixed(1) + ' s';
    if (h.rev <= 0) {
      h.alive = 1;
      h.hp = h.max * 0.5;
      sfx('revive');
      setHint(b, 'Die Hälfte hat sich regeneriert!');
    }
  } else b.status = 'Hälften: beide aktiv';
  if (hs.every(h => h.alive)) {
    const [a, c] = hs;
    for (const p of G.players)
      if (alive(p) && p.inv <= 0) {
        const dx = c.x - a.x,
          dy = c.y - a.y,
          l2 = dx * dx + dy * dy,
          s = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1);
        if (Math.hypot(p.x - a.x - dx * s, p.y - a.y - dy * s) < 10) {
          p.energy -= 35 * dt;
          p.hf = 0.1;
          sfx('scrape');
          if (p.energy <= 0) killP(p);
        }
      }
  }
  b.atk -= dt;
  if (b.atk <= 0 && on) {
    const rage = dead.length == 1;
    b.atk = rage ? 0.9 : 1.5;
    hs.forEach(h => {
      if (!h.alive) return;
      if (rage) ring(h.x, h.y, 12, 130, b.t);
      else {
        const p = target(h.x, h.y),
          a = Math.atan2(p.y - h.y, p.x - h.x);
        for (let j = 0; j < 3; j++) eShot(h.x, h.y + 20, a + (j - 1) * 0.18, ebs());
      }
    });
  }
}
/** Boss besiegt: große Explosionen, Credits, Sektor geschafft. */
function bossDie(b, by) {
  b.dying = true;
  b.dieT = 2.8;
  if (by) by.score += 5000;
  G.eb.length = 0;
  b.beam = null;
  sfx('bossDie');
}
/** Treffer auf gepanzerte Stelle: Funken und Klirren, kein Schaden. */
function clink(bl) {
  G.pt.push({ x: bl.x, y: bl.y, vx: R(-90, 90), vy: R(20, 120), l: 0.2, m: 0.2, c: '#c9d4e2', s: 2 });
  sfx('clink');
}
/** Prüft einen Spielerschuss gegen alle Bossteile. Gibt 1 zurück, wenn der Schuss verbraucht ist. */
function bossHit(b, bl) {
  const d2 = (x, y) => (bl.x - x) ** 2 + (bl.y - y) ** 2;
  for (const p of b.parts)
    if (p.alive && d2(p.x, p.y) < (p.r + 4) ** 2) {
      p.hp -= bl.d;
      p.flash = 0.06;
      sfx('hit');
      if (p.hp <= 0) {
        p.alive = 0;
        explode(p.x, p.y, 24, p.k == 'vein' ? '#b85a6f' : '#ffb02e', 1);
        sfx('node');
        bl.o.score += 500;
        if (p.k == 'pylon') p.re = 12 * b.tw;
        if (b.k == 'mother' && b.open <= 0 && b.parts.some(v => v.alive))
          setHint(b, 'Strang gekappt! Noch ' + b.parts.filter(v => v.alive).length + '.');
      }
      return 1;
    }
  if (b.k == 'mother') {
    if (b.open > 0 && d2(b.x, b.y + 6) < 26 ** 2) {
      b.hp -= bl.d;
      b.flash = 0.05;
      sfx('hit');
      if (b.hp <= 0) bossDie(b, bl.o);
      return 1;
    }
    if (d2(b.x, b.y) < (b.r + 2) ** 2) {
      clink(bl);
      return 1;
    }
  }
  if (b.k == 'bastion') {
    const d = Math.sqrt(d2(b.x, b.y));
    if (b.shield && d > 58 && d < 80) {
      let r = Math.atan2(bl.y - b.y, bl.x - b.x) - b.spin;
      r = Math.atan2(Math.sin(r), Math.cos(r));
      if (Math.abs(r) > 0.55) {
        clink(bl);
        return 1;
      }
    }
    if (d < b.r + 4) {
      b.hp -= bl.d;
      b.flash = 0.05;
      sfx('hit');
      if (b.hp <= 0) bossDie(b, bl.o);
      return 1;
    }
    if (d < 62 && d > b.r + 4 && Math.abs(bl.x - b.x) < 60 && Math.abs(bl.y - b.y) < 46) {
      clink(bl);
      return 1;
    }
  }
  if (b.k == 'heart') {
    if (b.halves) {
      for (const h of b.halves)
        if (h.alive && d2(h.x, h.y) < 30 ** 2) {
          h.hp -= bl.d;
          h.flash = 0.05;
          sfx('hit');
          if (h.hp <= 0) {
            h.alive = 0;
            h.rev = 5 * b.tw;
            explode(h.x, h.y, 30, '#ff6a3d', 1);
            sfx('node');
            bl.o.score += 1500;
            if (b.halves.every(x => !x.alive)) bossDie(b, bl.o);
            else setHint(b, 'Schnell, die andere Hälfte!');
          }
          return 1;
        }
    } else if (d2(b.x, b.y) < (b.r + 2) ** 2) {
      clink(bl);
      return 1;
    }
  }
  return 0;
}
/** Schaden, wenn ein Spieler den Boss berührt. */
function bossTouch(b, p) {
  const hit = (x, y, r) => (x - p.x) ** 2 + (y - p.y) ** 2 < (r + 9) ** 2;
  if (b.halves) return b.halves.some(h => h.alive && hit(h.x, h.y, 28));
  return hit(b.x, b.y, b.k == 'bastion' ? 44 : b.r - 6);
}
