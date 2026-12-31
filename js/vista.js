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
  // Der Brustkorb ist im Boden verwachsen: Er zieht mit ihm vorbei (Unterkante anfangs far Bodenpixel voraus)
  0: [{ t: 0, dur: 62, k: 'ribs', x: 240, far: 480, art: ['ribs', 'heart'] }],
  1: [{ t: 16, dur: 16, k: 'whale', x: 240, art: ['whale'] }],
  2: [{ t: 15, dur: 21, k: 'dock', x: 240, art: ['dock'] }],
  3: [{ t: 20, dur: 18, k: 'eye', x: 240, art: ['eyeSocket', 'eyeLid0', 'eyeLid1', 'eyeBall', 'eyeIris'] }],
  4: [{ t: 23, dur: 16, k: 'beast', x: 240, art: ['beast'] }],
  5: [{ t: 17, dur: 19, k: 'wreck', x: 240, art: ['wreck0', 'wreck1'] }],
  6: [{ t: 17, dur: 19, k: 'sword', x: 240, art: ['sword', 'hammer'] }],
  7: [{ t: 14, dur: 20, k: 'planet', x: 240, art: ['planet'] }],
  8: [{ t: 16, dur: 19, k: 'seraph', x: 240, art: ['seraph', 'halo'] }],
  9: [{ t: 20, dur: 18, k: 'crawler', x: 240, art: ['crawlSeg', 'crawlHead', 'crawlLeg'] }],
  10: [{ t: 15, dur: 20, k: 'tomb', x: 240, art: ['tomb', 'tombLid'] }],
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

  /** Auge: Lider öffnen sich in der Bildmitte, die Iris folgt den Schiffen, einmal blinzelt es. */
  eye(v, p, t) {
    const S = vistaArt('eyeSocket'),
      ball = vistaArt('eyeBall'),
      iris = vistaArt('eyeIris'),
      a = vistaFade(p),
      cy = -S.h / 2 + (LH + S.h) * p,
      blink = Math.max(0, 1 - Math.abs(p - 0.56) / 0.018),
      open = terSmooth((p - 0.26) / 0.1) * (1 - terSmooth((p - 0.8) / 0.08)) * (1 - blink),
      seen = G.players.filter(q => !q.dead && q.x != null),
      mean = f => (seen.length ? seen.reduce((s, q) => s + q[f], 0) / seen.length : 0),
      ix = v.x + clamp((lx(mean('x')) - v.x) * 0.22, -52, 52),
      iy = cy + clamp((lx(mean('y')) - cy) * 0.14, -16, 16),
      body = vistaTint('#c0b0c4');
    gxImg(S.sh, snap(v.x - S.w / 2 + 6), snap(cy - S.h / 2 + 10), { a });
    if (open > 0) {
      gxImg(ball.img, snap(v.x - ball.w / 2), snap(cy - ball.h / 2), { a, tint: vistaTint('#c8b0a8') });
      gxImg(iris.img, snap(ix - iris.w / 2), snap(iy - iris.h / 2), { a, tint: vistaTint('#d8a890') });
      vistaGlow(ix, iy, 74, '#ff7030', 0.4 * open * a);
    }
    for (const dir of [-1, 1]) {
      const lid = vistaArt(dir < 0 ? 'eyeLid0' : 'eyeLid1');
      gxImg(lid.img, snap(v.x - lid.w / 2), snap(dir < 0 ? cy - lid.h - 74 * open : cy + 74 * open), { a, tint: body });
    }
    gxImg(S.img, snap(v.x - S.w / 2), snap(cy - S.h / 2), { a, tint: body });
  },

  /** Ungeheuer im Eis: In der Mitte glimmen die Augen auf, dann springen Risse durchs Eis. */
  beast(v, p, t) {
    const S = vistaArt('beast'),
      a = vistaFade(p),
      y = -S.h + (LH + S.h) * p,
      wake = terSmooth((p - 0.42) / 0.1),
      crack = terSmooth((p - 0.5) / 0.12),
      at = (u, w) => [v.x + (u * S.w) / 2, y + ((w + 1) * S.h) / 2];
    gxImg(S.sh, snap(v.x - S.w / 2 + 5), snap(y + 10), { a });
    gxImg(S.img, snap(v.x - S.w / 2), snap(y), { a, tint: vistaTint('#a8c0d8') });
    if (wake > 0)
      for (const [u, w] of VISTA_BEAST_EYES)
        for (const s of [-1, 1]) {
          const [x, yy] = at(u * s, w),
            f = wake * (0.8 + 0.2 * Math.sin(t * 6 + u * 40));
          gxCircle(x, yy, 3.5 * f, '#8ae4ff', 0.9 * a);
          vistaGlow(x, yy, 30, '#5ac8ff', 0.8 * f * a);
        }
    // Risse laufen vom Schädel nach außen
    for (let i = 0; i < 9 && crack > 0; i++) {
      let [x, yy] = at(0, 0.1),
        d = (i / 9) * TAU + hash(i, 2);
      const n = Math.ceil(9 * crack);
      for (let j = 0; j < n; j++) {
        d += (hash(i, j + 5) - 0.5) * 1.1;
        const l = 13 + 12 * hash(j, i),
          nx = x + Math.cos(d) * l,
          ny = yy + Math.sin(d) * l;
        if (j > 1) gxLine(x, yy, nx, ny, j < 5 ? 1.5 : 1, '#9cd0ec', 0.5 * a);
        [x, yy] = [nx, ny];
      }
    }
  },

  /** Schwert auf dem Schmiedebett: Vier Hämmer schlagen reihum zu, jeder Schlag lässt die Klinge aufglühen. */
  sword(v, p, t) {
    const S = vistaArt('sword'),
      H1 = vistaArt('hammer'),
      a = vistaFade(p),
      y = -S.h + (LH + S.h) * p,
      beat = 0.8, // Sekunden zwischen zwei Schlägen
      heat = Math.exp(-((t % beat) / beat) * 2.2);
    gxImg(S.sh, snap(v.x - S.w / 2 + 8), snap(y + 12), { a });
    gxImg(S.img, snap(v.x - S.w / 2), snap(y), { a, tint: vistaTint('#c8b4a8') });
    // Glut in der Klinge: dasselbe Bild noch einmal leuchtend darüber, nur ab der Parierstange
    gxImg(S.img, snap(v.x - S.w / 2), snap(y + S.h * 0.2), { a: (0.35 + 0.35 * heat) * a, tint: vistaTint('#ff5a18'), add: true, frame: [0, S.h * 0.2, S.w, S.h * 0.8] });
    for (let i = 0; i < 4; i++) vistaGlow(v.x, y + S.h * (0.3 + i * 0.18), 62, '#ff5a18', (0.25 + 0.3 * heat) * a);
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1, // -1 kommt von links, 1 von rechts
        hy = y + S.h * [0.34, 0.5, 0.66, 0.82][i],
        c = (t / beat + 4 - i) % 4, // 0 = Schlag, danach langsam heben
        lift = c < 3.7 ? terSmooth(c / 1.6) : 1 - ((c - 3.7) / 0.3) ** 2,
        size = 0.62 + 0.14 * lift,
        x = v.x + side * (50 + 46 * lift);
      for (const pass of [0, 1]) {
        const g = gxGroup({ x: x + (pass ? 0 : 4 + 12 * lift), y: hy + (pass ? 0 : 6 + 20 * lift), px: H1.w / 2 + 86, py: H1.h / 2 });
        g.scale.set(-side * size, size); // Vorlage zeigt mit dem Kopf nach rechts, also für die linke Wand
        gxImg(pass ? H1.img : H1.sh, 0, 0, pass ? { a, tint: vistaTint('#b8a8a0') } : { a });
        gxEndGroup();
      }
      // Funkenkranz kurz nach dem Schlag
      if (c < 0.45) {
        const k = c / 0.45;
        vistaGlow(x, hy, 56, '#ffb050', (1 - k) * a);
        for (let j = 0; j < 14; j++) {
          const d = hash(j, i) * TAU,
            r = 34 + k * (22 + 30 * hash(i, j));
          gxLine(x + Math.cos(d) * r, hy + Math.sin(d) * r, x + Math.cos(d) * (r + 7), hy + Math.sin(d) * (r + 7), 1, '#ffb050', (1 - k) * 0.7 * a, true);
        }
      }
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

  /** Sarkophag: Runen zünden von den Füßen zum Kopf, dann rutscht der Deckel zur Seite, rote Augen gehen auf. */
  tomb(v, p, t) {
    const S = vistaArt('tomb'),
      L = vistaArt('tombLid'),
      a = vistaFade(p),
      y = -S.h + (LH + S.h) * p,
      lit = clamp((p - 0.16) / 0.26, 0, 1) * 1.05,
      slide = terSmooth((p - 0.45) / 0.3),
      shift = 128 * slide,
      quake = slide > 0 && slide < 1 ? Math.sin(t * 40) * 0.5 : 0,
      stone = vistaTint('#b8c4c8');
    gxImg(S.sh, snap(v.x - S.w / 2 + 8), snap(y + 12), { a });
    if (slide > 0) {
      gxImg(S.img, snap(v.x - S.w / 2), snap(y), { a, tint: stone });
      vistaGlow(v.x, y + S.h * 0.36, 90, '#2af0c8', 0.3 * slide * a);
      const wake = terSmooth((p - 0.62) / 0.06);
      for (const s of [-1, 1]) {
        gxCircle(v.x + s * 11.5, y + S.h * 0.195, 2.5 * wake, '#ff4a3a', a);
        vistaGlow(v.x + s * 11.5, y + S.h * 0.195, 20, '#ff3a2a', 0.8 * wake * a);
      }
    }
    gxGroup({ x: v.x + shift + quake, y: y + S.h / 2 + 14 * slide, px: L.w / 2, py: L.h / 2, rot: 0.13 * slide });
    if (slide > 0) gxImg(L.sh, 7, 12, { a });
    gxImg(L.img, 0, 0, { a, tint: stone });
    VISTA_RUNES.forEach(([u, w], i) => {
      const k = clamp(lit * 11 - (i >> 1), 0, 1);
      if (k) gxRect(snap(((u + 1) * L.w) / 2 - 1.5), snap(((w + 1) * L.h) / 2 - 3), 3, 6, '#2af0c8', 0.45 * k * a);
    });
    gxEndGroup();
    // Lichter liegen über allem, also außerhalb der Gruppe; sie folgen dem Deckel ohne dessen leichte Drehung
    VISTA_RUNES.forEach(([u, w], i) => {
      const k = clamp(lit * 11 - (i >> 1), 0, 1) * (1 - slide);
      if (k) vistaGlow(v.x + shift + (u * L.w) / 2, y + ((w + 1) * L.h) / 2, 14, '#2af0c8', 0.5 * k * a);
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
