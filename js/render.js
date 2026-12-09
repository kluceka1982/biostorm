/* Biostorm · Zeichnen der Spielwelt in 480x320: Hintergründe, Wände, Gegner, Bosse */
/* Parallax-Ebenen je Thema, einmal gerendert */
function mkLayer(hgt, fn) {
  return mkLayerSized(LW, hgt, fn);
}
/** Erzeugt eine Hintergrund-Ebene der Größe LW x hgt; fn(x, y) liefert je Pixel eine Farbe. */
function mkLayerSized(LW, hgt, fn) {
  const c = document.createElement('canvas');
  c.width = LW;
  c.height = hgt;
  const g = c.getContext('2d'),
    id = g.createImageData(LW, hgt),
    d = id.data;
  for (let y = 0; y < hgt; y++)
    for (let x = 0; x < LW; x++) {
      const r = fn(x, y);
      if (!r) continue;
      const o = (y * LW + x) * 4;
      d[o] = r[0];
      d[o + 1] = r[1];
      d[o + 2] = r[2];
      d[o + 3] = r[3] ?? 255;
    }
  g.putImageData(id, 0, 0);
  return c;
}
/** Wählt eine Farbe aus einer Farbrampe mit Bayer-Dithering (SNES-Look). */
const rampPick = (rg, v, x, y, lo = 0, hi = 99) =>
  rg[clamp(Math.round(v * (rg.length - 1) + BAY[(y & 3) * 4 + (x & 3)]), lo, Math.min(hi, rg.length - 1))];
/** Hintergrund-Ebenen der Themen (far = weit hinten, mid = Mitte), prozedural erzeugt. */
function bioFar(x, y, hgt) {
  for (let i = 0; i < 4; i++) {
    const cx = [34, 96, 158, 214][i] + Math.sin((y / hgt) * TAU * 2 + i * 1.7) * 10,
      hw = [16, 12, 17, 13][i],
      t = (x - cx) / hw;
    if (Math.abs(t) < 1) {
      const rib = Math.abs(((y + i * 17) % 40) - 20) < 3 ? 0.2 : 0,
        v = (0.15 + 0.6 * Math.max(0, -t * 0.55 + Math.sqrt(1 - t * t) * 0.6) + rib) * 0.4;
      return rampPick(RGB.flesh, v, x, y, 0, 2);
    }
  }
  return null;
}
function mechFar(x, y, hgt) {
  const cols = [
    [8, 30],
    [70, 40],
    [150, 34],
    [208, 26]
  ];
  for (const [x0, w] of cols)
    if (x >= x0 && x < x0 + w) {
      const lx = x - x0,
        ly = y % 80;
      if (lx < 2) return rampPick(RGB.metal, 0.55, x, y, 0, 3);
      if (lx > w - 3) return RGB.metal[0];
      if (lx % 9 == 4 && ly % 7 == 3 && hash(x >> 2, y >> 3) > 0.55) {
        const c = hash(x, y >> 3) > 0.5 ? '#7fd8ff' : '#ffb02e';
        return [...rgbOf(c).map(v => v * 0.6), 255];
      }
      return rampPick(RGB.metal, (ly < 2 ? 0.4 : 0.22) + (lx % 9 == 0 ? -0.1 : 0), x, y, 0, 2);
    }
  if (y % 160 < 5) {
    const t = (x + y) % 10;
    return rampPick(RGB.metal, t < 2 ? 0.4 : 0.15, x, y, 0, 3);
  }
  return null;
}
function bioMid(x, y, hgt) {
  const n = vnoise(x * 0.035, y * 0.035 + (y > hgt - 60 ? 0 : 0));
  const m = vnoise(x * 0.035, (y - hgt) * 0.035);
  const w = y < 40 ? m + (n - m) * (y / 40) : n;
  if (w > 0.74) {
    const v = (w - 0.74) * 3;
    return [...rampPick(RGB.purple, v * 0.5, x, y, 0, 2), 210];
  }
  return null;
}
function mechMid(x, y, hgt) {
  for (const [y0, x0, x1] of [
    [60, 0, 150],
    [250, 90, 240],
    [420, 0, 110],
    [540, 140, 240]
  ])
    if (y >= y0 && y < y0 + 9 && x >= x0 && x < x1) {
      const t = (y - y0) / 8,
        flange = (x - x0) % 32 < 3;
      return rampPick(
        flange ? RGB.steel : RGB.metal,
        0.25 + 0.6 * Math.max(0, 1 - Math.abs(t - 0.3) * 1.8),
        x,
        y,
        0,
        4
      );
    }
  return null;
}
/** Vordergrund-Ebene (über den Sprites), z. B. Ranken oder Streben. */
function fgLayer(th, x, y, hgt) {
  const edge = x < 26 ? x : x > LW - 27 ? LW - 1 - x : 99;
  if (edge > 25) return null;
  const band = Math.floor(y / 240),
    yy = y % 240,
    on = hash(band, th == 'mech' ? 7 : 3) > 0.4;
  if (!on || yy < 70 || yy > 200) return null;
  const prof = th == 'mech' ? (yy < 90 || yy > 180 ? 18 : 12) : 12 + Math.sin(yy * 0.07) * 8;
  if (edge > prof) return null;
  return edge > prof - 1 ? [...rgbOf(th == 'mech' ? '#2a3a4a' : '#3a1626'), 255] : [4, 5, 8, 255];
}
/* Ebenen: Datei aus assets/backgrounds/ (LFILE) oder eingebaut erzeugt (LGEN) */
const LFILE = {},
  LGEN = {};
/** Liefert die Hintergrund-Ebene th/n: aus assets/ geladen (LFILE), sonst einmal erzeugt (LGEN). */
function layer(th, n) {
  const k = th + '_' + n;
  if (LFILE[k]) return LFILE[k];
  if (!LGEN[k]) {
    const hg = n == 'fg' ? 960 : 640;
    LGEN[k] = mkLayer(
      hg,
      n == 'far'
        ? (x, y) => (th == 'bio' ? bioFar(x, y, hg) : mechFar(x, y, hg))
        : n == 'mid'
          ? (x, y) => (th == 'mech' ? mechMid(x, y, hg) : bioMid(x, y, hg))
          : (x, y) => fgLayer(th, x, y, hg)
    );
  }
  return LGEN[k];
}
/** Zeichnet eine Ebene endlos vertikal gekachelt mit Versatz off. */
function drawStrip(img, off) {
  const h = img.height,
    o = ((off % h) + h) % h;
  // Waagerecht kacheln, falls die Ebene schmaler als die Welt ist (z. B. alte 240er-Dateien)
  for (let x = 0; x < LW; x += img.width) {
    L.drawImage(img, x, Math.round(o) - h);
    L.drawImage(img, x, Math.round(o));
  }
}

/* Wände: Textur-Kachel (assets/textures/wall_*.png, nahtlos 64x96) + Licht/Kante pro Bildzeile */
const pn = (x, y, px, py) => {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    u = x - xi,
    v = y - yi,
    s = t => t * t * (3 - 2 * t),
    h = (a, b) => hash(((a % px) + px) % px, ((b % py) + py) % py);
  const a = h(xi, yi),
    b = h(xi + 1, yi),
    c = h(xi, yi + 1),
    d = h(xi + 1, yi + 1),
    su = s(u),
    sv = s(v);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
};
/** Erzeugt die kachelbare Wandtextur eines Themas (64x96). */
function genWallTex(th) {
  const TW = 64,
    TH = 96;
  return mkLayerSized(TW, TH, (x, y) => {
    const dit = BAY[(y & 3) * 4 + (x & 3)] * 0.9;
    const pick = (rg, v, t = 0) => rg[clamp(Math.round(v * (rg.length - 1) + dit + t), 0, rg.length - 1)];
    const bio = () => {
      const n = pn(x / 8, y / 8, 8, 12),
        vn = pn(x / 16 + 3, y / 16, 4, 6);
      if (hash(x >> 2, y >> 2) > 0.985 && (x & 3) == 1 && (y & 3) == 1) return rgbOf('#c6ff5e');
      return pick(
        n > 0.62 ? RGB.flesh : RGB.chitin,
        0.32 + (n - 0.5) * 0.4,
        Math.abs(vn - 0.5) < 0.035 ? -1.5 : 0
      );
    };
    if (th == 'bio') return bio();
    if (x % 32 == 24 && y % 48 >= 10 && y % 48 < 12) return [255, 59, 48];
    if (th == 'hive' && pn(x / 16, y / 16, 4, 6) > 0.55) return bio();
    const pv = hash(x >> 4, ((y / 24) | 0) % 4) - 0.5;
    return pick(
      RGB.metal,
      0.4 + pv * 0.2,
      x % 16 == 0 || y % 24 == 0 ? -2 : x % 16 == 3 && y % 24 == 3 ? 1.5 : 0
    );
  });
}
/** Wandtexturen: aus Dateien (WTEX) oder erzeugt (WGEN), dazu Canvas-Muster (WPAT). */
const WTEX = {},
  WGEN = {},
  WPAT = {};
/** Wandtextur des Themas: Datei, sonst erzeugt. */
function wallTex(th) {
  return WTEX[th] || WGEN[th] || (WGEN[th] = genWallTex(th));
}
/** Canvas-Muster der Wandtextur (wird nur bei Wechsel neu erstellt). */
function wallPat(th) {
  const src = wallTex(th);
  if (!WPAT[th] || WPAT[th].src !== src) WPAT[th] = { src, p: L.createPattern(src, 'repeat') };
  return WPAT[th].p;
}
/** Hilfs-Canvas für die Lichtkante der Wände (eigene Pixel, daher getImageData erlaubt). */
const WC = document.createElement('canvas');
WC.width = LW;
WC.height = LH;
const WG = WC.getContext('2d'),
  WD = WG.createImageData(LW, LH);
/** Zeichnet die Wände: Textur in Wandform, darüber Fase, Licht und leuchtende Kante. */
function drawWalls() {
  if (WK <= 0.01) return;
  const d = WD.data,
    th = PAL.th,
    rim = rgbOf(PAL.rim).map(c => (c * 0.75) | 0),
    sl = Math.floor(SC / 2),
    ws = [[], []];
  d.fill(0);
  for (let y = 0; y < LH; y++) {
    ws[0][y] = wallL(y * 2) / 2;
    ws[1][y] = wallR(y * 2) / 2;
  }
  L.save();
  L.beginPath();
  for (const s of [0, 1]) {
    L.moveTo(s ? LW : 0, -1);
    for (let y = 0; y < LH; y++) L.lineTo(s ? LW - ws[s][y] : ws[s][y], y);
    L.lineTo(s ? LW : 0, LH + 1);
    L.closePath();
  }
  L.clip();
  const p = wallPat(th);
  try {
    p.setTransform(new DOMMatrix([1, 0, 0, 1, 0, sl]));
  } catch (e) {}
  L.fillStyle = p;
  L.fillRect(0, 0, LW, LH);
  L.restore();
  for (let y = 0; y < LH; y++)
    for (const s of [0, 1]) {
      const w = ws[s][y];
      if (w < 1) continue;
      const slope = (w - (y > 1 ? ws[s][y - 2] : w)) * 0.5;
      for (let i = 0; i < Math.ceil(w); i++) {
        const x = s ? LW - 1 - i : i,
          t = w - i,
          o = (y * LW + x) * 4;
        if (t < 1.2) {
          d[o] = rim[0];
          d[o + 1] = rim[1];
          d[o + 2] = rim[2];
          d[o + 3] = 255;
          continue;
        }
        const bev = t < 6 ? 1 - t / 6 : 0,
          nx = (s ? -1 : 1) * bev,
          ny = -slope * 0.6,
          sh =
            (nx * -0.5 + ny * -0.62 + 0.6) / Math.hypot(nx, ny, 1) - 0.6 + BAY[(y & 3) * 4 + (x & 3)] * 0.08;
        if (sh > 0.04) {
          d[o] = d[o + 1] = d[o + 2] = 255;
          d[o + 3] = Math.min(150, sh * 260);
        } else {
          d[o] = d[o + 1] = d[o + 2] = 0;
          d[o + 3] = clamp(-sh * 200 + Math.min(t, 20) * 1.6, 0, 120);
        }
      }
    }
  WG.putImageData(WD, 0, 0);
  L.drawImage(WC, 0, 0);
}

/* Zeichenhelfer */
const lx = v => Math.round(v / 2);
/** Zeichnet Sprite s bei (x, y). Optionen: sh Schattenabstand, fl Treffer-Blitz, flip spiegeln. */
function spr(s, x, y, o = {}) {
  const im = s.img;
  if (o.sh) L.drawImage(s.sh, lx(x) - (s.w >> 1) + o.sh, lx(y) - (s.h >> 1) + o.sh + 3);
  if (o.flip) {
    L.save();
    L.translate(lx(x), lx(y));
    L.scale(-1, 1);
    L.drawImage(im, -(s.w >> 1), -(s.h >> 1));
    L.restore();
  } else L.drawImage(im, lx(x) - (s.w >> 1), lx(y) - (s.h >> 1));
  if (o.fl && !o.flip && ((tt * 30) | 0) % 2) {
    L.globalAlpha = 0.65;
    L.drawImage(s.wh, lx(x) - (s.w >> 1), lx(y) - (s.h >> 1));
    L.globalAlpha = 1;
  }
}
/** Hintergrund: Farbverlauf, Sterne, Parallax-Ebenen mit Nebel dazwischen. */
function drawBG() {
  const g = L.createLinearGradient(0, 0, 0, LH);
  g.addColorStop(0, PAL.space[1]);
  g.addColorStop(1, PAL.space[0]);
  L.fillStyle = g;
  L.fillRect(0, 0, LW, LH);
  for (const s of STARS) {
    const y = ((s.y + SC * s.z * 0.3) % (H + 10)) / 2;
    L.fillStyle = s.z > 0.8 ? '#c9d4e2' : s.z > 0.5 ? '#56647a' : '#232b38';
    L.fillRect(lx(s.x), y | 0, 1, 1);
  }
  // Ferne und mittlere Ebene liegen als gekippter Mode-7-Boden unter dem Level (js/mode7.js)
  m7UpdateCamera();
  m7Layer('far', 0.22);
  L.fillStyle = 'rgba(0,0,0,.45)';
  L.fillRect(0, 0, LW, LH);
  m7Layer('mid', 0.5);
  m7Fog();
  L.fillStyle = 'rgba(0,0,0,.18)';
  L.fillRect(0, 0, LW, LH);
}
/** Triebwerksflamme (pixelgenau, flackernd). */
function flame(x, y, c, n) {
  for (let j = 0; j < n; j++) {
    const l = 2 + ((Math.random() * 3) | 0);
    L.fillStyle = '#ffffff';
    L.fillRect(x, y, 1, 1);
    L.fillStyle = c;
    L.fillRect(x, y + 1, 1, l);
    L.fillStyle = shade(c, -0.5);
    L.fillRect(x, y + 1 + l, 1, 1);
  }
}
/** Zeichnet Spielerschiff i, Neigung dx (-1..1) wählt den Frame. fl Blitz, rf Dauerfeuer (hellere Flammen). */
function drawShipAt(i, x, y, dx, fl, rf) {
  const f = clamp(Math.round((dx + 1) * 2), 0, 4),
    s = SP['ship' + i][f],
    acc = i ? '#ffb02e' : '#38e8ff',
    bx = lx(x),
    by = lx(y);
  for (const ox of i ? [-5, 4] : [-4, 3])
    (flame(bx + ox, by + 8, rf ? '#ffffff' : acc, 1), rf && flame(bx + ox, by + 11, acc, 1));
  spr(s, x, y, { sh: 6, fl });
}
/** Zeichnet Spieler p mit Drohnen; blinkt kurz nach dem Wiedereinstieg. */
function drawPlayer(p) {
  if (!alive(p)) return;
  if (p.inv > 0.5 && ((tt * 16) | 0) % 2) return;
  for (let j = 0; j < p.drone; j++) {
    const a = p.da + j * Math.PI,
      x = p.x + Math.cos(a) * 30,
      y = p.y + Math.sin(a) * 16;
    const ox = lx(x),
      oy = lx(y);
    L.fillStyle = shade(p.c, -0.45);
    L.fillRect(ox - 1, oy, 3, 1);
    L.fillRect(ox, oy - 1, 1, 3);
    L.fillStyle = p.c;
    L.fillRect(ox, oy, 1, 1);
  }
  drawShipAt(p.i, p.x, p.y, p.dx || 0, p.hf > 0, p.rapid > 0);
}
/** Sprite-Variante je Thema: B Bio, M Mech. */
const skin = () => (PAL.th == 'mech' ? 'M' : 'B');
/** Zeichnet einen Gegner je nach Typ. */
function drawEnemy(e) {
  if (e.hid) return;
  const sk = skin(),
    fl = e.flash > 0;
  switch (e.k) {
    case 'seg':
      spr(SP[(e.head ? 'head' : 'seg') + sk], e.x, e.y, { sh: 5, fl });
      break;
    case 'spore':
      spr(SP['spore' + sk], e.x, e.y, { sh: 5, fl });
      break;
    case 'mini':
      spr(SP['mini' + sk], e.x, e.y, { sh: 4, fl });
      break;
    case 'jelly': {
      if (sk == 'B') {
        for (let k = -2; k <= 2; k++)
          for (let j = 0; j < 9; j++) {
            const x = lx(e.x) + k * 3 + Math.round(Math.sin(e.t * 4 + k + j * 0.5) * 1.5 * (j / 4)),
              y = lx(e.y) + 1 + j;
            L.fillStyle = j < 3 ? '#55367d' : j < 6 ? '#342052' : '#1d1030';
            L.fillRect(x, y, 1, 1);
          }
      } else {
        flame(lx(e.x) - 5, lx(e.y) - 8, '#ff4a2a', 1);
        flame(lx(e.x) + 4, lx(e.y) - 8, '#ff4a2a', 1);
      }
      spr(SP['jelly' + sk], e.x, e.y, { sh: 7, fl });
      break;
    }
    case 'dart': {
      const k = ((Math.round((e.ang / TAU) * 16) % 16) + 16) % 16;
      if (sk == 'M') {
        const bx = lx(e.x) - Math.round(Math.cos(e.ang) * 6),
          by = lx(e.y) - Math.round(Math.sin(e.ang) * 6);
        L.fillStyle = '#ffc24a';
        L.fillRect(bx, by, 2, 2);
      }
      spr(SP['dart' + sk][k], e.x, e.y, { sh: 6, fl });
      break;
    }
    case 'barn': {
      spr(SP['barn' + sk], e.x, e.y, { fl, flip: e.side == 1 });
      const p = target(e.x, e.y),
        a = Math.atan2(p.y - e.y, p.x - e.x),
        ex = lx(e.x) + (e.side ? -2 : 2),
        ey = lx(e.y);
      if (sk == 'M') {
        L.strokeStyle = '#9aaac0';
        L.lineWidth = 2;
        L.beginPath();
        L.moveTo(ex + 0.5, ey + 0.5);
        L.lineTo(ex + 0.5 + Math.cos(a) * 7, ey + 0.5 + Math.sin(a) * 7);
        L.stroke();
        L.fillStyle = '#ff3b30';
        L.fillRect(ex, ey, 1, 1);
      } else {
        L.fillStyle = '#ddd0b0';
        L.fillRect(ex - 2, ey - 2, 4, 4);
        L.fillStyle = '#2a0505';
        L.fillRect(ex - 1 + Math.round(Math.cos(a)), ey - 1 + Math.round(Math.sin(a)), 2, 2);
      }
      break;
    }
    case 'split':
      spr(SP['split' + sk], e.x, e.y, { sh: 8, fl });
      break;
  }
}
/** Zeichnet einen Strang/Schlauch aus Segmenten (Nährstränge, Kühlschläuche). */
function chain(pts, s, dead, pulse) {
  let acc = 0;
  const P = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const [a, b] = [pts[k], pts[k + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.ceil(l / 10));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  P.push(pts[pts.length - 1]);
  P.forEach(([x, y]) => {
    spr(s, x, y);
    if (dead) {
      L.drawImage(s.sh, lx(x) - (s.w >> 1), lx(y) - (s.h >> 1));
      L.drawImage(s.sh, lx(x) - (s.w >> 1), lx(y) - (s.h >> 1));
    }
  });
  if (pulse && !dead) {
    const k = Math.floor(((tt * 1.2) % 1) * P.length),
      q = P[P.length - 1 - k];
    if (q) {
      L.fillStyle = pulse;
      L.fillRect(lx(q[0]) - 1, lx(q[1]) - 1, 3, 3);
    }
  }
}
/** Zielmarkierung um Spieler p (Bastion-7). */
function reticle(p, c) {
  const x = lx(p.x),
    y = lx(p.y),
    r = 12 + (((tt * 8) | 0) % 2);
  L.fillStyle = c;
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ]) {
    L.fillRect(x + sx * r - (sx > 0 ? 2 : 0), y + sy * r, 3, 1);
    L.fillRect(x + sx * r, y + sy * r - (sy > 0 ? 2 : 0), 1, 3);
  }
}
/** Zeichnet den Boss: verteilt auf eine Funktion je Bosstyp, dazu Wut-Rauch für alle. */
function drawBoss(b) {
  if (b.k == 'mother') drawMother(b);
  else if (b.k == 'bastion') drawBastion(b);
  else drawHeart(b);
  // Wut-Phase: dunkelroter Rauch steigt vom Boss auf (wird auch beim Gast lokal erzeugt)
  if (b.rage && !b.dying && Math.random() < 0.5)
    G.pt.push({
      x: b.x + R(-60, 60),
      y: b.y + R(-30, 40),
      vx: R(-15, 15),
      vy: R(-60, -20),
      l: 0.7,
      m: 0.7,
      c: '#ff3b30',
      s: 3
    });
}

/** Weißes Aufblitzen in der Wut-Phase: alle 0,8 s kurz. */
const rageBlink = b => b.rage && (tt * 1.25) % 1 < 0.08;

/** Mutterkern: Nährstränge mit Knoten, Körper, Panzer oder offenes Auge, Laserblick. */
function drawMother(b) {
  const C = BOSS_CFG.mother,
    fl = b.flash > 0 || rageBlink(b),
    ey = b.y + C.eyeDy;
  for (const v of b.parts) {
    const e = veinEnd(b, v);
    chain(
      [
        [v.ax, v.ay],
        [v.x, v.y],
        [e.x, e.y]
      ],
      SP.armB,
      !v.alive,
      '#c6ff5e'
    );
    if (v.alive) spr(SP.nodeB, v.x, v.y + Math.sin(tt * 6 + v.i) * 1.5, { fl: v.flash > 0, sh: 5 });
  }
  spr(SP.bossB, b.x, b.y, { sh: 10 });
  if (b.open > 0 || b.dying) {
    // Offenes Auge: Iris blickt zum Laserziel bzw. zum nächsten Spieler, Pupille als Schlitz
    spr(SP.sclera, b.x, ey, { fl });
    const t = b.beam ? { x: b.beam.tx, y: b.beam.ty } : target(b.x, b.y),
      a = Math.atan2(t.y - b.y, t.x - b.x),
      ix = b.x + Math.cos(a) * 10,
      iy = ey + Math.sin(a) * 6;
    spr(SP.iris, ix, iy);
    L.fillStyle = '#120008';
    L.fillRect(lx(ix), lx(iy) - 3, 1, b.dying ? 2 : 7);
  } else spr(SP.shellB, b.x, ey, { fl });
  if (b.beam) drawMotherBeam(b, ey);
}

/** Laserblick: beim Aufladen gestrichelte rote Linie und Zielmarkierung, dann grüner Strahl. */
function drawMotherBeam(b, ey) {
  const bm = b.beam,
    ox = lx(b.x),
    oy = lx(ey),
    dx = bm.tx - b.x,
    dy = bm.ty - ey,
    dl = Math.hypot(dx, dy) || 1,
    ex = ox + (dx / dl) * 600, // Strahl bis über den Bildrand verlängern
    ey2 = oy + (dy / dl) * 600;
  const line = () => {
    L.beginPath();
    L.moveTo(ox + 0.5, oy + 0.5);
    L.lineTo(ex, ey2);
    L.stroke();
  };
  if (bm.ch > 0) {
    if (((tt * 16) | 0) % 2) {
      L.strokeStyle = '#ff3b30';
      L.lineWidth = 1;
      L.setLineDash([2, 3]);
      line();
      L.setLineDash([]);
    }
    reticle(lockTarget(b), '#ff3b30');
    return;
  }
  L.lineCap = 'butt';
  L.strokeStyle = '#c6ff5e';
  L.lineWidth = 7;
  L.globalAlpha = 0.6;
  line();
  L.globalAlpha = 1;
  L.strokeStyle = '#fff8c0';
  L.lineWidth = 3;
  line();
}

/** Bastion-7: Schienen, Pylone mit Energiestrahl, Rumpf, Linse, Schildring, Zielmarkierung. */
function drawBastion(b) {
  const C = BOSS_CFG.bastion,
    fl = b.flash > 0 || rageBlink(b);
  // Schienen an beiden Rändern (y 180 bis 620)
  for (const s of [0, 1]) {
    const x = lx(s ? W - C.railX : C.railX);
    L.fillStyle = '#1d2430';
    L.fillRect(x - 3, lx(180), 7, lx(440));
    L.fillStyle = '#3d4859';
    for (let y = lx(180); y < lx(620); y += 6) L.fillRect(x - 3, y, 7, 1);
  }
  for (const p of b.parts) {
    if (p.alive) {
      // Flackernder Energiestrahl vom Pylon zum Schild, solange er speist
      if (b.shield && ((tt * 20) | 0) % 3) {
        L.strokeStyle = '#7fd8ff';
        L.globalAlpha = 0.45;
        L.lineWidth = 1;
        L.beginPath();
        L.moveTo(lx(p.x) + 0.5, lx(p.y) + 0.5);
        L.lineTo(lx(b.x) + 0.5, lx(b.y) + 0.5);
        L.stroke();
        L.globalAlpha = 1;
      }
      spr(SP.pylon, p.x, p.y, { fl: p.flash > 0, sh: 5 });
    } else {
      // Zerstörter Pylon: abgedunkelt, sprüht Funken
      const s = SP.pylon;
      spr(s, p.x, p.y);
      L.drawImage(s.sh, lx(p.x) - (s.w >> 1), lx(p.y) - (s.h >> 1));
      L.drawImage(s.sh, lx(p.x) - (s.w >> 1), lx(p.y) - (s.h >> 1));
      if (Math.random() < 0.3) {
        L.fillStyle = '#ffc24a';
        L.fillRect((lx(p.x) + R(-5, 5)) | 0, (lx(p.y) + R(-8, 8)) | 0, 1, 1);
      }
    }
  }
  spr(SP.bossM, b.x, b.y, { sh: 12, fl });
  spr(SP.lens, b.x, b.y);
  if (((tt * 6) | 0) % 3 == 0) {
    L.fillStyle = '#ffd0a0';
    L.fillRect(lx(b.x) - 1, lx(b.y) - 1, 3, 3);
  }
  drawBastionShield(b, (C.ringIn + C.ringOut) / 4); // Ringradius in Welt-Pixeln
  if (!b.dying) reticle(lockTarget(b), ((tt * 4) | 0) % 2 ? '#ff3b30' : '#ffb02e');
}

/** Schildring aus Einzelpixeln mit heller Kante an der Lücke; ohne Schild nur verstreute Reste. */
function drawBastionShield(b, rr) {
  const cx = lx(b.x),
    cy = lx(b.y),
    gap = BOSS_CFG.bastion.gap;
  if (!b.shield) {
    for (let k = 0; k < 12; k++) {
      const a = R(0, TAU);
      L.fillStyle = '#0f6680';
      L.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1);
    }
    return;
  }
  for (let a = 0; a < TAU; a += 0.03) {
    let r = a - b.spin;
    r = Math.atan2(Math.sin(r), Math.cos(r));
    if (Math.abs(r) < gap) continue;
    const edge = Math.abs(r) < gap + 0.07;
    L.fillStyle = edge ? '#ffffff' : ((a * 20 + tt * 12) | 0) % 3 ? '#2fb4d6' : '#9cf0ff';
    L.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1);
    if (!edge && ((a * 7) | 0) % 2 == 0) {
      L.fillStyle = '#0f668088';
      L.fillRect(Math.round(cx + Math.cos(a) * (rr - 2)), Math.round(cy + Math.sin(a) * (rr - 2)), 1, 1);
    }
  }
}

/** Schwarmherz: Kühlschläuche von der Decke zu den Ventilen, Reaktor oder die zwei Hälften. */
function drawHeart(b) {
  // Schläuche zuerst, damit der mittlere hinter dem Reaktor verläuft
  for (const h of b.parts) {
    const top = [h.ax, h.ay - 40],
      mid = [(h.ax + h.x) / 2, (h.ay + h.y) / 2 - 10];
    chain([top, mid, [h.x, h.y]], SP.hoseSeg, !h.alive, '#7fd8ff');
  }
  if (!b.halves) drawHeartCore(b);
  else drawHeartHalves(b);
  for (const h of b.parts) {
    if (h.alive) spr(SP.valve, h.x, h.y, { fl: h.flash > 0, sh: 5 });
    else if (Math.random() < 0.4)
      // Gekappter Schlauch: Kühlmittel-Dampf
      G.pt.push({
        x: h.x + R(-4, 4),
        y: h.y,
        vx: R(-20, 20),
        vy: R(20, 60),
        l: 0.5,
        m: 0.5,
        c: '#9aaac0',
        s: 2
      });
  }
}

/** Ganzer Reaktor mit Hitze-Kern: blau, bei fehlenden Schläuchen orange und rot. */
function drawHeartCore(b) {
  const j = b.split > 0 ? R(-4, 4) : 0, // Zittern beim Überhitzen
    fl = b.flash > 0 || rageBlink(b);
  spr(SP.reactor, b.x + j, b.y, { sh: 12, fl });
  const hc = b.heat,
    r = 8 + hc * 4 + Math.sin(tt * 10) * 1;
  L.fillStyle = hc > 0.6 ? '#ff3b30' : hc > 0.3 ? '#ffb02e' : '#7fd8ff';
  L.beginPath();
  L.arc(lx(b.x + j), lx(b.y), r, 0, TAU);
  L.fill();
  L.fillStyle = '#fff';
  L.fillRect(lx(b.x + j) - 1, lx(b.y) - 1, 3, 3);
}

/** Zwei Reaktorhälften (linke und rechte Bildhälfte des Sprites) mit Lichtbogen dazwischen. */
function drawHeartHalves(b) {
  const [a, c] = b.halves;
  if (a.alive && c.alive) {
    L.fillStyle = ((tt * 20) | 0) % 2 ? '#ff3b6b' : '#fff4c8';
    const n = 50;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      L.fillRect(
        Math.round(lx(a.x) + (lx(c.x) - lx(a.x)) * t),
        Math.round(lx(a.y) + (lx(c.y) - lx(a.y)) * t + R(-1.5, 1.5)),
        1,
        1
      );
    }
  }
  const im = SP.reactor,
    hw = im.w >> 1;
  for (const h of b.halves) {
    const sx = h.i ? hw : 0, // Ausschnitt im Sprite: linke oder rechte Hälfte
      dx = lx(h.x) - (h.i ? 0 : hw),
      dy = lx(h.y) - (im.h >> 1);
    L.drawImage(im.sh, sx, 0, hw, im.h, dx + 10, dy + 13, hw, im.h);
    L.drawImage(h.flash > 0 && ((tt * 30) | 0) % 2 ? im.wh : im.img, sx, 0, hw, im.h, dx, dy, hw, im.h);
    if (h.alive) {
      L.fillStyle = '#ff3b30';
      L.fillRect(lx(h.x) + (h.i ? 2 : -5), lx(h.y) - 3, 3, 7);
    } else {
      L.drawImage(im.sh, sx, 0, hw, im.h, dx, dy, hw, im.h);
      if (Math.random() < 0.4)
        G.pt.push({
          x: h.x + R(-30, 30),
          y: h.y,
          vx: R(-10, 10),
          vy: R(-40, -10),
          l: 0.6,
          m: 0.6,
          c: '#62718a',
          s: 3
        });
    }
  }
}
/** Zeichnet die komplette Welt in der richtigen Reihenfolge (Hintergrund, Wände, Figuren, Vordergrund). */
function drawWorld() {
  drawBG();
  // Bildschirmbeben (Boss-Auftritt, Explosionen): alles außer dem Hintergrund wackelt
  const shake = G.shake > 0 && !m7ReducedMotion() ? Math.min(4, G.shake) : 0;
  L.save();
  if (shake) L.translate(Math.round(R(-shake, shake)), Math.round(R(-shake, shake)));
  drawWalls();
  const sl = SC / 2;
  for (const k of G.pk) {
    if (k.k == 'c') {
      const s = SP.gem[((tt * 8 + k.x) | 0) % 4];
      spr(s, k.x, k.y, { sh: 4 });
      if (k.v >= 10 && ((tt * 6) | 0) % 2) {
        L.fillStyle = '#fff';
        L.fillRect(lx(k.x), lx(k.y) - 3, 1, 1);
      }
    } else spr(SP['cap' + k.k], k.x, k.y + Math.sin(k.t * 6) * 2, { sh: 5 });
  }
  G.en.forEach(drawEnemy);
  // Boss erscheint zu Beginn drehend aus der Tiefe (js/mode7.js)
  if (G.boss) m7DrawBossIntro(G.boss, () => drawBoss(G.boss));
  for (const b of G.eb) {
    const s = ebul(PAL.eb)[((tt * 10) | 0) % 2];
    L.drawImage(s.img, lx(b.x) - 2, lx(b.y) - 2);
  }
  for (const b of G.pb) {
    const x = lx(b.x),
      y = lx(b.y),
      c = b.o.c;
    if (b.k == 'h') {
      L.fillStyle = c;
      L.fillRect(x - 1, y - 1, 3, 3);
      L.fillStyle = '#fff';
      L.fillRect(x, y, 1, 1);
    } else {
      const vx = b.vx / 640,
        vy = b.vy / 640,
        l = b.k == 's' ? 2 : 4;
      L.fillStyle = c;
      for (let j = 0; j <= l; j++) L.fillRect(Math.round(x - vx * j), Math.round(y - vy * j), j ? 1 : 2, 1);
      L.fillStyle = '#fff';
      L.fillRect(x, y, 1, 1);
    }
  }
  G.players.forEach(drawPlayer);
  for (const q of G.pt) {
    const a = q.l / q.m;
    if (q.ring) {
      const f = clamp(Math.floor((1 - a) * 7), 0, 6),
        sc = q.s > 40 ? 2 : 1,
        im = SP.expl[f];
      L.drawImage(im, lx(q.x) - 12 * sc, lx(q.y) - 12 * sc, 24 * sc, 24 * sc);
    } else {
      L.fillStyle =
        a > 0.75
          ? '#fff4c8'
          : a > 0.5
            ? q.c || '#ffc24a'
            : a > 0.25
              ? shade(q.c || '#f07a24', -0.35)
              : '#3a1a14';
      const z = q.s > 3 ? 2 : 1;
      L.fillRect(lx(q.x), lx(q.y), z, z);
    }
  }
  if (WK > 0.01) drawStrip(layer(PAL.th, 'fg'), sl * 1.6);
  L.restore();
  m7DrawFlash();
}
