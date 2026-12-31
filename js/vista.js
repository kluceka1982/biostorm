/* Biostorm · Große Kulissen: Riesiges zieht tief unter den Schiffen vorbei (Polier-Konzept G7).

   Reine Optik: Kulissen liegen zwischen dem Mode-7-Boden und den Wänden, machen keinen Schaden und nehmen keine
   Schüsse an. Damit Gegner und Kugeln klar davor stehen, sind sie dunkel getönt (VISTA_DIM), bewegen sich langsam
   und liegen im Dunst.

   Der Zustand steckt ganz in der Wellenuhr (G.wt): Gastgeber und Gast sehen dasselbe Bild, ohne dass etwas
   übertragen wird. Beim Mini-Boss steht die Uhr, deshalb liegen die Auftritte (VISTA_PLAN) davor.

   Aufbau: VISTA_PLAN nennt je Sektor (Index in LV) die Auftritte, VISTA_KINDS zeichnet sie. Die Grafiken stehen in
   js/vistaart.js (Dateien in assets/vistas/). Ein neuer Sektor bekommt eine Zeile in VISTA_PLAN, eine
   Zeichenfunktion und seine Grafiken in VISTA_MAKE und assets/manifest.js.

   Haken: drawBG → drawVista (js/render.js), Vorladen über vistaPrepare (js/loader.js).
   Globale Namen beginnen mit vista / VISTA. */

/**
 * Auftritte je Sektor: t Beginn und dur Dauer in Sekunden auf der Wellenuhr, k Art, x Mitte in Spielpixeln,
 * art = benutzte Grafiken (zum Vorladen).
 */
const VISTA_PLAN = {
  // Brustkorb, Auge, Ungeheuer, Schwert und Sarg stecken im Boden: Sie ziehen mit ihm vorbei (Unterkante anfangs far
  // Bodenpixel voraus), dauern also länger; dur ist nur die Obergrenze
  0: [{ t: 0, dur: 62, k: 'ribs', x: 240, far: 480, art: ['ribs', 'heart'] }],
  1: [{ t: 16, dur: 16, k: 'whale', x: 240, art: ['whale'] }],
  2: [{ t: 15, dur: 21, k: 'dock', x: 240, art: ['dock'] }],
  3: [{ t: 0, dur: 75, k: 'eye', x: 240, far: 480, art: ['eyeSocket', 'eyeLid0', 'eyeLid1', 'eyeBall', 'eyeIris'] }],
  4: [{ t: 0, dur: 75, k: 'beast', x: 240, far: 480, art: ['beast'] }],
  5: [{ t: 17, dur: 19, k: 'wreck', x: 240, art: ['wreck0', 'wreck1'] }],
  6: [{ t: 0, dur: 75, k: 'sword', x: 240, far: 420, art: ['sword', 'swordHot', 'hammer'] }],
  7: [{ t: 14, dur: 20, k: 'planet', x: 240, art: ['planet'] }],
  8: [{ t: 16, dur: 19, k: 'seraph', x: 240, art: ['seraph', 'halo'] }],
  9: [{ t: 20, dur: 18, k: 'crawler', x: 240, art: ['crawlSeg', 'crawlHead', 'crawlLeg'] }],
  10: [{ t: 0, dur: 75, k: 'tomb', x: 240, far: 400, art: ['tomb', 'tombLid'] }],
  11: [{ t: 14, dur: 17, k: 'mask', x: 240, art: ['mask0', 'mask1'] }]
};

/** Wie stark die Kulissen zurücktreten: tint dunkelt die Bilder ab (0 … 1), glow schwächt ihre Lichter. */
const VISTA_DIM = { tint: 0.4, glow: 0.5 };
/** Tönung c, abgedunkelt nach VISTA_DIM. */
const vistaTint = c => shade(c, -VISTA_DIM.tint);
/** Licht einer Kulisse, abgeschwächt nach VISTA_DIM (sonst wie gxGlow). */
const vistaGlow = (x, y, r, c, a) => gxGlow(x, y, r, c, a * VISTA_DIM.glow);

/** Weiches Ein- und Ausblenden über den Fortschritt p (0 … 1). */
const vistaFade = p => terSmooth(p / 0.12) * terSmooth((1 - p) / 0.12);

/** Aufgaben zum Vorladen der Kulissen von Sektor k: Jede liefert Bildquellen für die Grafikkarte (js/loader.js). */
const vistaPrepare = k =>
  (VISTA_PLAN[k] || []).flatMap(v => v.art.map(key => () => [vistaArt(key)].flat().flatMap(s => [s.img, s.sh])));

/** Laufende Kulisse zeichnen (aus drawBG, über dem Boden, unter Dunst und Wänden). */
function drawVista() {
  if (!G || G.phase != 'waves') return;
  for (const v of VISTA_PLAN[secIdx()] || []) {
    const p = (G.wt - v.t) / v.dur;
    // Mitschwingende Kamera (js/mode7.js): Kulissen liegen über dem Boden, gleiten also etwas weiter zur Seite
    if (p > 0 && p < 1) VISTA_KINDS[v.k]({ ...v, x: v.x - M7.side * 1.3 }, p, G.wt - v.t);
  }
}

/**
 * Zeichnet Sprite s in waagerechten Streifen, jeder um off(j) Spielpixel seitlich versetzt (null = Streifen fehlt):
 * So schlängelt sich ein Leib, ohne dass es viele Einzelbilder braucht. x = Mitte, y = Oberkante.
 */
function vistaWave(s, x, y, off, o = {}) {
  const step = 3;
  for (let j = 0; j < s.h; j += step) {
    const yy = y + j,
      dx = off(j);
    if (dx == null || yy < -step || yy > LH) continue;
    gxImg(s.img, snap(x - s.w / 2 + dx), snap(yy), { ...o, frame: [0, j, s.w, Math.min(step, s.h - j)] });
  }
}

/**
 * Lage einer Kulisse, die im Boden steckt: top = Oberkante für m7Decal, q = Weg des Bildpunkts mid (ab der Oberkante)
 * durchs Bild, 0 am oberen und 1 am unteren Bildrand. q steuert, wann etwas erwacht: So passiert es immer am selben
 * Ort im Bild, egal wie schnell der Sektor gerade scrollt. null = schon ganz vorbei.
 */
function vistaGround(v, h, mid) {
  const top = m7Travel() - v.far - h,
    z0 = LH - gxHorizon(M7_TILT * 0.85),
    view = (z0 * LH) / (z0 - LH); // so viele Bodenpixel sind vom unteren bis zum oberen Bildrand zu sehen
  return top > 0 ? null : { top, q: 1 + (top + mid) / view };
}

/* ---------- Zeichnen ---------- */

/** Zeichenfunktionen je Art: (v Auftritt, p Fortschritt 0 … 1, t Sekunden seit Beginn). */
const VISTA_KINDS = {
  /**
   * Brustkorb, halb im Boden versunken: liegt in der Perspektive des Bodens und zieht genau mit ihm vorbei.
   * In der Höhlung darunter schlägt das Herz in zwei Stößen, sein Licht pulst durch die Rippen.
   */
  ribs(v, p, t) {
    const S = vistaArt('ribs'),
      H1 = vistaArt('heart'),
      top = m7Travel() - v.far - S.h;
    if (top > 0) return; // ganz vorbei
    const c = (t * 0.9) % 1, // Herzschlag: kurz-kurz-Pause
      beat = Math.max(0, 1 - Math.abs(c - 0.08) / 0.09) + 0.7 * Math.max(0, 1 - Math.abs(c - 0.3) / 0.1),
      at = m7Point(VISTA_RIBS.heart.x, top + VISTA_RIBS.heart.y),
      k = 0.8 + 0.06 * beat;
    // Höhlung und Herz liegen unter den Knochen, ebenfalls perspektivisch gestaucht
    const g = gxGroup({ x: at.x, y: at.y, px: 0, py: 0, rot: M7.cam.rot });
    g.scale.set(at.sx, at.sy);
    gxImg(GX_DISC, -VISTA_RIBS.pit.x, -VISTA_RIBS.pit.y, { w: VISTA_RIBS.pit.x * 2, h: VISTA_RIBS.pit.y * 2, tint: '#0a0306' });
    gxImg(H1.img, (-H1.w * k) / 2, (-H1.h * k) / 2, { w: H1.w * k, h: H1.h * k, tint: vistaTint(beat > 0.5 ? '#c88478' : '#8a5a54') });
    gxEndGroup();
    m7Decal(S.img, top);
    vistaGlow(at.x, at.y, (80 + 25 * beat) * at.sx, '#ff3a2a', 0.12 + 0.3 * beat);
  },

  /** Schlundwal überholt die Schiffe von unten, der Leib schlängelt sich, Leuchtpunkte laufen als Welle nach hinten. */
  whale(v, p, t) {
    const S = vistaArt('whale'),
      a = vistaFade(p),
      y = LH + 20 - (LH + S.h + 40) * p,
      cx = v.x + 46 * Math.sin(p * 4.2 - 1),
      off = j => (2 + 20 * (j / S.h) ** 1.6) * Math.sin(t * 1.5 - j * 0.013);
    vistaWave({ ...S, img: S.sh }, cx + 8, y + 12, off, { a }); // Schatten auf dem Grund
    vistaWave(S, cx, y, off, { a, tint: vistaTint('#b4ccd8') });
    for (const [u, w, big] of VISTA_WHALE_DOTS) {
      const j = ((w + 1) / 2) * S.h,
        run = Math.max(0, Math.sin(t * 2.6 - w * 7)) ** 3;
      if (big || run > 0.3) vistaGlow(cx + (u * S.w) / 2 + off(j), y + j, big ? 11 : 6, '#7fe6d2', (0.12 + 0.5 * run) * a);
    }
  },

  /** Kreuzer: Bug und Heck treiben auseinander, im Bruch entlädt sich der Reaktor, Fenster flackern und erlöschen. */
  wreck(v, p, t) {
    const S = [0, 1].map(h => vistaArt('wreck' + h)),
      a = vistaFade(p),
      y = -S[0].h + (LH + S[0].h) * p,
      part = terSmooth((p - 0.3) / 0.6), // Bruch öffnet sich, sobald er im Bild ist
      cy = y + S[0].h * 0.485;
    const flick = Math.max(0, Math.sin(t * 7) * Math.sin(t * 17.3)) * part;
    vistaGlow(v.x, cy, 60 + 60 * part, '#ff8a3a', (0.12 + 0.35 * part * (0.6 + 0.4 * Math.sin(t * 9))) * a);
    S.forEach((s, h) => {
      const dir = h ? 1 : -1;
      gxGroup({ x: v.x + dir * 10 * part, y: cy + dir * 24 * part, px: s.w / 2, py: s.h * 0.485, rot: dir * 0.1 * part + 0.06 });
      gxImg(s.sh, 6, 10, { a: 0.7 * a });
      gxImg(s.img, 0, 0, { a, tint: vistaTint('#868c8e') });
      VISTA_WINDOWS.forEach(([u, w], i) => {
        if (w > -0.03 != !!h || Math.abs(u) > vistaHullHalf(w) - 0.05) return;
        const alive = hash(i, 9) > part * 0.9 && ((t * 5 + hash(i, 3) * 40) | 0) % 9 != 0;
        if (alive) gxRect(snap(((u + 1) * s.w) / 2), snap(((w + 1) * s.h) / 2), 1.5, 1, '#ffc46a', 0.85 * a);
      });
      gxEndGroup();
    });
    // Überschläge zwischen den Bruchkanten
    if (flick > 0.15)
      for (let i = 0; i < 3; i++) {
        const x0 = v.x + (hash(i, (t * 9) | 0) - 0.5) * 110;
        let x = x0,
          yy = cy - 26 * part;
        for (let j = 0; j < 5; j++) {
          const nx = x + (hash(i * 7 + j, (t * 14) | 0) - 0.5) * 18,
            ny = yy + (52 * part) / 5;
          gxLine(x, yy, nx, ny, 1, '#ffe0b0', a, true);
          [x, yy] = [nx, ny];
        }
        vistaGlow(x0, cy, 26, '#ffb060', 0.5 * a);
      }
  },

  /** Planet: Scherben lösen sich, die oberen zuerst, und werden nach oben zum Loch gezogen; Glutfäden folgen. */
  planet(v, p, t) {
    const S = vistaArt('planet'),
      R0 = VISTA_PLANET.size / 2,
      a = vistaFade(p),
      cx = v.x,
      cy = -R0 + (LH * 0.56 + R0) * terSmooth(p * 2.6),
      core = terSmooth((p - 0.32) / 0.55);
    // dunkle Scheibe dahinter: Der Boden mit seinen Glutströmen tritt zurück
    gxCircle(cx, cy, R0 * (1.02 + 0.3 * core), '#040208', 0.6 * a);
    vistaGlow(cx, cy, R0 * 0.95, '#c8481c', (0.06 + 0.2 * core) * a);
    vistaGlow(cx, cy, 34 + 8 * Math.sin(t * 5), '#ff9a50', core * 0.5 * a);
    gxCircle(cx, cy, 30 * (1 - 0.6 * core), vistaTint('#d87830'), 0.8 * a);
    S.forEach((s, i) => {
      const [u, w] = VISTA_PLANET.shards[i],
        // Scherben am oberen Rand spüren den Zug zuerst
        k = clamp((p - 0.42 - (w + 1) * 0.12) / 0.34, 0, 1),
        pull = k * k,
        x = cx + u * R0 * (1 + 0.35 * core) * (1 - 0.75 * pull),
        y = cy + w * R0 * (1 + 0.35 * core) - pull * (cy + R0 * 1.6),
        g = gxGroup({ x, y, px: s.w / 2, py: s.h / 2, rot: (hash(i, 4) - 0.5) * (0.5 * core + 1.6 * pull) });
      // Gezeiten: je näher am Loch, desto schmaler und länger
      g.scale.set(1 - 0.55 * pull, 1 + 0.9 * pull);
      gxImg(s.img, 0, 0, { a, tint: vistaTint('#c4bcd0') });
      gxEndGroup();
      if (pull > 0.02)
        for (let j = 0; j < 4; j++) {
          const lxx = x + (hash(i, j) - 0.5) * 50 * (1 - 0.6 * pull);
          gxLine(lxx, y + 20 + j * 7, cx + (lxx - cx) * 0.9, y - 60 - 90 * pull, 0.5, '#ff9a50', 0.45 * a * Math.min(1, pull * 4), true);
        }
    });
  },

  /** Dockring dreht sich langsam, rote Lichter laufen um, an zwei Schiffen wird geschweißt. */
  dock(v, p, t) {
    const S = vistaArt('dock'),
      a = vistaFade(p),
      R = S.w / 2,
      cy = -R + (LH + S.h) * p,
      turn = t * 0.16;
    for (const [img, dx, dy, o] of [[S.sh, 9, 14, { a }], [S.img, 0, 0, { a, tint: vistaTint('#b4bcc8') }]]) {
      gxGroup({ x: v.x + dx, y: cy + dy, px: R, py: R, rot: turn });
      gxImg(img, 0, 0, o);
      gxEndGroup();
    }
    const at = (ang, r) => [v.x + Math.cos(ang + turn) * r * R, cy + Math.sin(ang + turn) * r * R];
    for (let i = 0; i < 24; i++) {
      const [x, y] = at((i / 24) * TAU, 0.86),
        on = (i - Math.floor(t * 8)) % 8 == 0;
      gxRect(snap(x - 1), snap(y - 1), 2, 2, on ? '#ff5a3a' : '#5a1410', a);
      if (on) vistaGlow(x, y, 16, '#ff3a22', 0.6 * a);
    }
    vistaGlow(v.x, cy, 46 + 8 * Math.sin(t * 2), '#ff3a22', 0.4 * a);
    // Schweißfunken in unregelmäßigen Stößen
    for (const ang of [0.62, 3.05]) {
      const step = (t * 14) | 0;
      if (hash((t * 1.3) | 0, ang * 10) < 0.45 || hash(step, ang * 7) < 0.3) continue;
      const [x, y] = at(ang, 0.66);
      vistaGlow(x, y, 26, '#a8d8ff', 0.8 * a);
      for (let j = 0; j < 5; j++) {
        const d = hash(step, j) * TAU,
          l = 4 + 9 * hash(j, step);
        gxLine(x, y, x + Math.cos(d) * l, y + Math.sin(d) * l, 0.5, '#cfe8ff', 0.7 * a, true);
      }
    }
  },

  /** Auge, im Fleisch des Bodens verwachsen: Lider öffnen sich, die Iris folgt den Schiffen, zweimal blinzelt es. */
  eye(v, p, t) {
    const S = vistaArt('eyeSocket'),
      ball = vistaArt('eyeBall'),
      iris = vistaArt('eyeIris'),
      pos = vistaGround(v, S.h, VISTA_SOCKET.cy);
    if (!pos) return;
    const { top, q } = pos,
      blink = Math.max(0, 1 - Math.abs(q - 0.56) / 0.008, 1 - Math.abs(q - 0.74) / 0.008),
      open = 0.95 * terSmooth((q - 0.36) / 0.07) * (1 - terSmooth((q - 0.9) / 0.06)) * (1 - blink),
      at = m7Point(0, top + VISTA_SOCKET.cy),
      seen = G.players.filter(o => !o.dead && o.x != null),
      mean = f => (seen.length ? seen.reduce((s, o) => s + o[f], 0) / seen.length : 0),
      ix = clamp((lx(mean('x')) - at.x) * 0.22, -52, 52),
      iy = clamp((lx(mean('y')) - at.y) * 0.14, -16, 16);
    // Augapfel und Lider liegen unter der Höhle, perspektivisch gestaucht; deren Rand verdeckt die Kanten
    const g = gxGroup({ x: at.x, y: at.y, rot: M7.cam.rot });
    g.scale.set(at.sx, at.sy);
    if (open > 0) {
      gxImg(ball.img, -ball.w / 2, -ball.h / 2, { tint: vistaTint('#b8a098') });
      gxImg(iris.img, ix - iris.w / 2, iy - iris.h / 2, { tint: vistaTint('#d8a890') });
    }
    // Lider spaltenweise: Jede Spalte zieht sich von der Mittellinie bis zum Rand des Spalts zusammen
    const step = 3;
    for (const dir of [-1, 1]) {
      const lid = vistaArt(dir < 0 ? 'eyeLid0' : 'eyeLid1');
      for (let i = 0; i < lid.w; i += step) {
        const x = i + step / 2 - lid.w / 2,
          edge = vistaSlit(x) * open,
          hh = lid.h * (1 - open);
        gxImg(lid.img, x - step / 2, dir < 0 ? -edge - hh : edge, { w: step, h: hh, tint: vistaTint('#c0b0c4'), frame: [i, 0, step, lid.h] });
      }
    }
    gxEndGroup();
    m7Decal(S.img, top);
    if (open > 0) vistaGlow(at.x + ix * at.sx, at.y + iy * at.sy, 74 * at.sx, '#ff7030', 0.4 * open);
  },

  /** Ungeheuer im Eis: In der Mitte glimmen die Augen auf, dann springen Risse durchs Eis. */
  beast(v, p, t) {
    const S = vistaArt('beast'),
      { cy, bw, bh } = VISTA_BEAST,
      pos = vistaGround(v, S.h, cy);
    if (!pos) return;
    const { top, q } = pos,
      wake = terSmooth((q - 0.46) / 0.08),
      crack = terSmooth((q - 0.56) / 0.12);
    m7Decal(S.img, top);
    if (wake > 0)
      for (const [u, w] of VISTA_BEAST_EYES)
        for (const s of [-1, 1]) {
          const o = m7Point((u * s * bw) / 2, top + cy + (w * bh) / 2),
            f = wake * (0.8 + 0.2 * Math.sin(t * 6 + u * 40));
          gxCircle(o.x, o.y, 3.2 * f * o.sx, '#8ae4ff', 0.75);
          vistaGlow(o.x, o.y, 30 * o.sx, '#5ac8ff', 0.8 * f);
        }
    // Risse laufen vom Schädel nach außen durch die Eisdecke
    for (let i = 0; i < 9 && crack > 0; i++) {
      let x = 0,
        y = top + cy + bh * 0.05,
        from = null,
        d = (i / 9) * TAU + hash(i, 2);
      const n = Math.ceil(9 * crack);
      for (let j = 0; j < n; j++) {
        d += (hash(i, j + 5) - 0.5) * 1.1;
        const l = 13 + 12 * hash(j, i);
        x += Math.cos(d) * l;
        y += Math.sin(d) * l;
        const to = m7Point(x, y);
        if (j > 1) gxLine(from.x, from.y, to.x, to.y, j < 5 ? 1.5 : 1, '#9cd0ec', 0.4 * (1 - j / 11));
        from = to;
      }
    }
  },

  /** Schwert, im Schmiedebett eingesunken: Vier Hämmer schlagen reihum zu, jeder Schlag lässt die Klinge aufglühen. */
  sword(v, p, t) {
    const S = vistaArt('sword'),
      H1 = vistaArt('hammer'),
      { cy } = VISTA_SWORD,
      pos = vistaGround(v, S.h, cy);
    if (!pos) return;
    const { top } = pos,
      beat = 0.8, // Sekunden zwischen zwei Schlägen
      heat = Math.exp(-((t % beat) / beat) * 2.2);
    m7Decal(S.img, top);
    m7Decal(vistaArt('swordHot').img, top, 0.12 + 0.5 * heat);
    for (let i = 0; i < 4; i++) {
      const o = m7Point(0, top + cy - 130 + i * 90);
      vistaGlow(o.x, o.y, 62 * o.sx, '#ff5a18', 0.2 + 0.3 * heat);
    }
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1, // -1 kommt von links, 1 von rechts
        c = (t / beat + 4 - i) % 4, // 0 = Schlag, danach langsam heben
        lift = c < 3.7 ? terSmooth(c / 1.6) : 1 - ((c - 3.7) / 0.3) ** 2,
        size = 0.62 + 0.14 * lift,
        x = side * (50 + 46 * lift),
        o = m7Point(0, top + cy - 125 + i * 82); // Schlagstelle auf der Klinge
      if (o.y < -60 || o.y > LH + 60) continue;
      // Hammer und Funken in der Perspektive des Bodens, damit der Schlag die Klinge auch trifft
      const outer = gxGroup({ x: o.x, y: o.y, rot: M7.cam.rot });
      outer.scale.set(o.sx, o.sy);
      for (const pass of [0, 1]) {
        const g = gxGroup({ x: x + (pass ? 0 : 4 + 12 * lift), y: pass ? 0 : 6 + 20 * lift, px: H1.w / 2 + 86, py: H1.h / 2 }),
          img = pass ? H1.img : H1.sh,
          look = pass ? { tint: vistaTint('#b8a8a0') } : {};
        g.scale.set(-side * size, size); // Vorlage zeigt mit dem Kopf nach rechts, also für die linke Wand
        gxImg(img, 0, 0, look);
        // Stiel bis in die Wand verlängern: fünf Ringe (170 Pixel) des Stiels wiederholen sich nahtlos
        for (const n of [1, 2]) gxImg(img, -170 * n, 0, { ...look, frame: [0, 0, 170, H1.h] });
        gxEndGroup();
      }
      // Funkenkranz kurz nach dem Schlag
      if (c < 0.45) {
        const k = c / 0.45;
        for (let j = 0; j < 14; j++) {
          const d = hash(j, i) * TAU,
            r = 34 + k * (22 + 30 * hash(i, j));
          gxLine(x + Math.cos(d) * r, Math.sin(d) * r, x + Math.cos(d) * (r + 7), Math.sin(d) * (r + 7), 1, '#ffb050', (1 - k) * 0.7, true);
        }
        vistaGlow(o.x + x * o.sx, o.y, 56 * o.sx, '#ffb050', 1 - k);
      }
      gxEndGroup();
    }
  },

  /** Seraph: Kranz dreht sich, Flügel heben und senken sich, vom Fuß her zerfällt er zu Asche. */
  seraph(v, p, t) {
    const S = vistaArt('seraph'),
      halo = vistaArt('halo'),
      a = vistaFade(p),
      y = -S.h + (LH + S.h) * p,
      hy = y + S.h * 0.22,
      k = 1 + 0.035 * Math.sin(t * 1.4), // Flügelschlag: Breite atmet
      gone = terSmooth((p - 0.45) / 0.5) * 1.1; // Anteil, der von unten her verbrannt ist
    gxGroup({ x: v.x, y: hy, px: halo.w / 2, py: halo.h / 2, rot: t * 0.12 });
    gxImg(halo.img, 0, 0, { a, tint: vistaTint('#c8a878') });
    gxEndGroup();
    vistaGlow(v.x, hy, 80, '#ffb040', (0.22 + 0.08 * Math.sin(t * 2)) * a);
    const w = S.w * k,
      step = 4;
    for (let j = 0; j < S.h; j += step) {
      const yy = y + j;
      if (yy < -20 || yy > LH + 20) continue;
      const burn = clamp((j / S.h - (1 - gone)) / 0.16, 0, 1), // 0 heil … 1 verbrannt
        drift = burn * (hash(j, 3) - 0.5) * 60;
      if (burn >= 1) continue;
      const o = { w, h: Math.min(step, S.h - j), frame: [0, j, S.w, Math.min(step, S.h - j)] };
      gxImg(S.sh, snap(v.x - w / 2 + 6 + drift), snap(yy + 10), { ...o, a: a * (1 - burn) });
      gxImg(S.img, snap(v.x - w / 2 + drift), snap(yy + burn * 8), { ...o, a: a * (1 - burn), tint: vistaTint(burn > 0.05 ? '#ff9a50' : '#b8a080') });
    }
    for (const s of [-1, 1]) vistaGlow(v.x + s * 9, y + S.h * 0.225, 12, '#ffcf60', 0.7 * a);
    // Aschefunken steigen aus der Brandkante
    if (gone > 0)
      for (let i = 0; i < 40; i++) {
        const c = (t * 0.5 + hash(i, 6)) % 1,
          x = v.x + (hash(i, 7) - 0.5) * w * 0.9 + 12 * Math.sin(t * 2 + i),
          yy = y + S.h * (1 - gone) + 40 - c * 110;
        gxRect(snap(x), snap(yy), 1.5, 1.5, i % 3 ? '#c86a28' : '#e8b860', (1 - c) * 0.7 * a);
      }
  },

  /** Höhlenläufer: kriecht in Schlangenlinien von oben nach unten durchs Bild, Beine und Kehle im Takt der Grotte. */
  crawler(v, p, t) {
    const seg = vistaArt('crawlSeg'),
      head = vistaArt('crawlHead'),
      leg = vistaArt('crawlLeg'),
      a = vistaFade(p),
      n = 26,
      gap = 27,
      len = n * gap,
      s0 = -60 + (LH + len + 160) * p, // Weg des Kopfs
      at = s => [v.x + 120 * Math.sin(s * 0.0125 + 0.6), s],
      beat = Math.exp(-((t % ECHO_BEAT) / ECHO_BEAT) * 3),
      skin = vistaTint('#f0e4ff');
    // vom Schwanz zum Kopf, damit jede Platte auf der hinteren liegt
    for (let i = n; i >= 0; i--) {
      const s = s0 - i * gap,
        [x, y] = at(s);
      if (y < -70 || y > LH + 70) continue;
      const [x2, y2] = at(s + 4),
        rot = Math.atan2(y2 - y, x2 - x) - Math.PI / 2,
        k = i > n - 8 ? 0.45 + (0.55 * (n - i)) / 8 : 1; // Schwanz wird schmaler
      if (i)
        for (const side of [-1, 1]) {
          const g = gxGroup({ x, y, px: 4, py: 26, rot: rot + side * (0.42 * Math.sin((t * Math.PI) / ECHO_BEAT + i * 0.9 + (side > 0 ? Math.PI : 0))) });
          g.scale.set(side * k, k);
          gxImg(leg.sh, 26, 9, { a });
          gxImg(leg.img, 22, 0, { a, tint: skin });
          gxEndGroup();
        }
      const S = i ? seg : head,
        g = gxGroup({ x, y, px: S.w / 2, py: i ? S.h / 2 : 30, rot });
      g.scale.set(k);
      gxImg(S.sh, 5, 9, { a });
      gxImg(S.img, 0, 0, { a, tint: skin });
      gxEndGroup();
      if (i % 4 == 2) vistaGlow(x, y - 8, 18, '#b48aff', (0.15 + 0.5 * beat) * a);
    }
    const [hx, hy] = at(s0 + 48);
    vistaGlow(hx, hy, 34, '#ff7ad0', (0.15 + 0.6 * beat) * a);
  },

  /**
   * Sarkophag, im Boden versunken: Runen zünden von den Füßen her, dann rutscht die obere Hälfte des zerbrochenen
   * Deckels knirschend zur Seite, rote Augen gehen auf.
   */
  tomb(v, p, t) {
    const S = vistaArt('tomb'),
      L = vistaArt('tombLid'),
      { y0, skull } = VISTA_TOMB,
      pos = vistaGround(v, S.h, y0 + 250);
    if (!pos) return;
    const { top, q } = pos,
      lit = clamp((q - 0.26) / 0.24, 0, 1) * 1.05,
      slide = terSmooth((q - 0.52) / 0.16),
      quake = slide > 0 && slide < 1 ? Math.sin(t * 40) * 0.5 : 0,
      at = (u, w) => m7Point(u * 115, top + y0 + (w + 1) * 250);
    m7Decal(S.img, top);
    if (slide > 0) {
      const chest = at(0, -0.28);
      vistaGlow(chest.x, chest.y, 90 * chest.sx, '#2af0c8', 0.3 * slide);
    }
    // Lose Deckelhälfte: gleitet über Rand und Schutt hinweg nach rechts
    m7Decal(L.img, top + y0 + 7 * slide, 1, 104 * slide + quake);
    const wake = terSmooth((q - 0.63) / 0.03);
    if (wake > 0)
      for (const s of [-1, 1]) {
        const o = at(s * 0.1, skull * 2 - 1);
        gxCircle(o.x, o.y, 2.5 * wake * o.sx, '#ff4a3a', 0.9);
        vistaGlow(o.x, o.y, 20 * o.sx, '#ff3a2a', 0.8 * wake);
      }
    VISTA_RUNES.forEach(([u, w], i) => {
      const k = clamp(lit * 9 - (i >> 1), 0, 1);
      if (!k) return;
      const o = at(u, w);
      gxRect(o.x - 1.5 * o.sx, o.y - 3 * o.sy, 3 * o.sx, 6 * o.sy, '#2af0c8', 0.4 * k);
      vistaGlow(o.x, o.y, 14 * o.sx, '#2af0c8', 0.5 * k);
    });
  },

  /** Maske: ein Trugbild, also ohne Schatten (Regel des Sektors). Bildfehler zerreißen sie, kurz zeigt sie die Fratze. */
  mask(v, p, t) {
    const a = vistaFade(p),
      c = (t % 3.1) / 3.1, // alle 3,1 s ein Bildfehler
      glitch = c > 0.72 ? Math.sin(((c - 0.72) / 0.28) * Math.PI) : 0,
      gone = terSmooth((p - 0.68) / 0.26), // am Ende zerfällt das Bild zeilenweise
      S = vistaArt(glitch > 0.45 || p > 0.62 ? 'mask1' : 'mask0'),
      y = -S.h + (LH + S.h) * p,
      tick = (t * 16) | 0,
      off = j => {
        const row = Math.floor(j / 12);
        if (hash(row, 21) < gone) return null; // Zeile schon zerfallen
        const jump = hash(row, tick) < 0.5 * glitch + 0.5 * gone ? (hash(tick, row) - 0.5) * 70 : 0;
        return jump * Math.max(glitch, gone) + 1.5 * Math.sin(t * 2 + j * 0.05);
      },
      split = 2 + 9 * glitch + 6 * gone;
    vistaWave(S, v.x - split, y, off, { a: 0.4 * a, tint: vistaTint('#c020a0'), add: true });
    vistaWave(S, v.x + split, y, off, { a: 0.4 * a, tint: vistaTint('#109ab0'), add: true });
    vistaWave(S, v.x, y, off, { a: (0.82 - 0.4 * gone) * a, tint: vistaTint('#8c7c9c') });
    // Abtastzeilen: Es ist nur ein Bild
    for (let j = 0; j < S.h; j += 6) if (y + j > -2 && y + j < LH) gxRect(v.x - S.w / 2, snap(y + j), S.w, 0.5, '#0a0412', 0.5 * a);
    const scan = y + ((t * 0.35) % 1) * S.h;
    gxRect(v.x - S.w * 0.4, snap(scan), S.w * 0.8, 1, '#ff5ad8', 0.35 * a, true);
    for (const s of [-1, 1]) vistaGlow(v.x + s * S.w * 0.15, y + S.h * 0.44, 34, '#ff4ad0', (0.25 + 0.5 * glitch) * (1 - gone) * a);
  }
};
