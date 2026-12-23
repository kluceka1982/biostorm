/* Biostorm · Levelbau: große Bauabschnitte, die mit dem Bild scrollen (Korridore, Schranken, Felsinseln).

   Bauteile (G.tr), alle aus derselben Textur wie die Seitenwände, damit sie wie echte Architektur wirken:
   - pinch   Engpass: beide Wände rücken zusammen, der Gang schlängelt sich (beide Piloten eng beieinander)
   - slalom  Wandzähne abwechselnd von links und rechts (Zickzackweg)
   - spine   Spaltwand: eine dritte Wand in der Mitte teilt das Feld in zwei Gänge, wahlweise mit Durchbruch
   Dazu Einzelteile in G.ob (gleiche Liste wie die übrigen Hindernisse aus js/sector.js):
   - gate    Schranke quer über den Gang oder eine Spur: muss aufgeschossen werden, schiebt die Schiffe sonst nach unten
   - rock    große Felsen, im Tiefenschlund als treibende Felsinseln (vx)

   Koordinaten: Wie bei den Wänden (wallL/wallR in js/game.js) zählt die Scrollstrecke d = SC - y. Ein Bauteil belegt
   die Strecke a … a + len; was weiter oben liegt, hat das größere d. So scrollen Bauteile ohne eigene Bewegung mit.

   Anbindung (kleine Haken, damit die Dateien getrennt bleiben):
   - game.js:   wallL/wallR nehmen terWall() dazu (Engpass und Slalom formen die Seitenwände)
   - player.js: terPlayer() schiebt Schiffe aus der Spaltwand
   - sector.js: sectorReset() ruft terReset(); Schüsse prallen über terBlocks() ab; Schranken über gatePush,
                gateShot, updGate und drawGate; Laserschranken werden an der Spaltwand unterbrochen (terSpine)
   - main.js:   updTerrain() nach sectorUpdate()
   - render.js: drawWalls() zeichnet die Spaltwand mit (terSpine)
   Alles liegt im Spielzustand G (G.tr, G.ob), der Gast bekommt es mit jedem Schnappschuss. */

/* ---------- Bauplan je Sektor ---------- */

/**
 * Ein Eintrag je Bauabschnitt, Zeit t in Sekunden auf der Wellenuhr (G.wt, steht beim Mini-Boss still).
 * Ein Abschnitt braucht (len + 640) / 60 Sekunden, bis er durchs Bild gezogen ist; die Zeiten sind so gelegt,
 * dass nichts in den Mini-Boss (~80 s), das Ereignis (~85–100 s) oder den Boss hineinragt.
 * Felder: k Art, len Länge in Logik-Pixeln, items Einzelteile an Stelle at (Strecke ab Anfang des Abschnitts).
 *   pinch:  gap Gangbreite, wig seitliches Schlängeln, turns Anzahl halber Windungen
 *   slalom: step Abstand der Zähne, depth Zahntiefe als Anteil der Feldbreite
 *   spine:  hw halbe Wandbreite, win [von, bis] Durchbruch
 *   gate:   einzelne Schranke über die ganze Breite (ohne Wände)
 *   coins:  Kette aus n Credits, hug 'wall'/'spine' = dicht an der Wand, auch in items (js/flight.js)
 *   isles:  n treibende Felsinseln (Tiefenschlund)
 * Schranken in Abschnitten: { at, k: 'gate', lane } mit lane 0 = linke Spur, 1 = rechte Spur, ohne = ganzer Gang.
 */
const BAU = [
  // Sektor 1 · Brutnest: Gewebeschlauch mit Membran, Spaltwand aus Knorpel, Zahnreihen aus Fleisch
  [
    { t: 14, k: 'pinch', len: 760, gap: 330, wig: 150, turns: 1.5, items: [{ at: 470, k: 'gate' }, { at: 130, k: 'coins', hug: 'wall', n: 7 }] },
    {
      t: 40,
      k: 'spine',
      len: 820,
      hw: 58,
      items: [{ at: 400, k: 'gate', lane: 0 }, { at: 400, k: 'gate', lane: 1 }, { at: 90, k: 'coins', hug: 'spine', n: 7 }]
    },
    { t: 57, k: 'coins', n: 8 },
    { t: 66, k: 'gate' },
    { t: 88, k: 'coins', n: 8 },
    {
      t: 104,
      k: 'slalom',
      len: 960,
      step: 320,
      depth: 0.5,
      // je eine Kette dicht an der Spitze der ersten drei Zähne
      items: [{ at: 40, k: 'coins', hug: 'wall', n: 5 }, { at: 360, k: 'coins', hug: 'wall', n: 5 }, { at: 680, k: 'coins', hug: 'wall', n: 5 }]
    }
  ],
  // Sektor 2 · Tiefenschlund: treibende Felsinseln, Kristallriff mit Kristallschranken, enger Wolkenschlund.
  // Nach dem Leitrochen (Wellenuhr ab 80 s) folgt Riff auf Riff ohne lange Leerlauf-Strecke (v0.5.20):
  //   81 s  Riffzähne im Sturm: flache Zähne, weil die Sturmfront (86–100 s) die Schiffe seitlich schiebt
  //   96 s  Wolkenschlund mit Blitzschranke und Schranke (erreicht die Schiffe erst nach der Sturmfront)
  //  109 s  Nadelriff: tiefere Zähne als Schlussprüfung; das letzte Stück verlässt das Bild bei ~133 s,
  //         also bevor die Warnung zum Leviathan beginnt (letzte Welle 133 s + 6 s)
  [
    { t: 8, k: 'isles', len: 0, n: 6 },
    { t: 20, k: 'coins', n: 8 },
    { t: 30, k: 'spine', len: 800, hw: 52, items: [{ at: 90, k: 'coins', hug: 'spine', n: 7 }, { at: 420, k: 'gate', lane: 0 }, { at: 420, k: 'gate', lane: 1 }] },
    { t: 58, k: 'gate' },
    { t: 63, k: 'coins', n: 8 },
    { t: 81, k: 'slalom', len: 780, step: 260, depth: 0.4 },
    { t: 96, k: 'pinch', len: 700, gap: 320, wig: 120, turns: 2, items: [{ at: 270, k: 'coins', hug: 'wall', n: 5 }, { at: 230, k: 'laser' }, { at: 500, k: 'gate' }] },
    { t: 109, k: 'slalom', len: 780, step: 260, depth: 0.48, items: [{ at: 34, k: 'coins', hug: 'wall', n: 4 }, { at: 294, k: 'coins', hug: 'wall', n: 4 }, { at: 554, k: 'coins', hug: 'wall', n: 4 }] }
  ],
  // Sektor 3 · Station Kerberos: Stahlzähne, Doppelgang mit Panzertoren, Schleuse mit Tor
  [
    { t: 8, k: 'slalom', len: 760, step: 300, depth: 0.46, items: [{ at: 40, k: 'coins', hug: 'wall', n: 5 }, { at: 340, k: 'coins', hug: 'wall', n: 5 }] },
    { t: 27, k: 'coins', n: 8 },
    { t: 36, k: 'spine', len: 820, hw: 60, items: [{ at: 90, k: 'coins', hug: 'spine', n: 7 }, { at: 400, k: 'gate', lane: 0 }, { at: 400, k: 'gate', lane: 1 }] },
    { t: 63, k: 'gate' },
    { t: 68, k: 'coins', n: 8 },
    { t: 100, k: 'pinch', len: 900, gap: 340, wig: 100, turns: 1, items: [{ at: 370, k: 'coins', hug: 'wall', n: 6 }, { at: 300, k: 'laser' }, { at: 650, k: 'gate' }] },
    { t: 121, k: 'coins', n: 8 }
  ],
  // Sektor 4 · Befallener Kern: Schlund mit Nervenschranke, Spaltwand mit Durchbruch, Wucherzähne
  [
    { t: 6, k: 'pinch', len: 760, gap: 330, wig: 140, turns: 1.5, items: [{ at: 130, k: 'coins', hug: 'wall', n: 7 }, { at: 480, k: 'gate' }] },
    { t: 25, k: 'coins', n: 8 },
    {
      t: 33,
      k: 'spine',
      len: 900,
      hw: 56,
      win: [430, 560],
      items: [{ at: 250, k: 'gate', lane: 0 }, { at: 250, k: 'gate', lane: 1 }, { at: 590, k: 'coins', hug: 'spine', n: 6 }]
    },
    { t: 62, k: 'gate' },
    { t: 67, k: 'coins', n: 8 },
    { t: 103, k: 'slalom', len: 900, step: 330, depth: 0.5, items: [{ at: 40, k: 'coins', hug: 'wall', n: 5 }, { at: 370, k: 'coins', hug: 'wall', n: 5 }] },
    { t: 124, k: 'coins', n: 7 }
  ],
  // Sektor 5 · Frostschweif: Eisschlucht mit Frostschranke, Eisbrocken-Inseln, Spaltwand aus Eis (Schranken frieren nach)
  [
    { t: 10, k: 'pinch', len: 780, gap: 320, wig: 140, turns: 1.5, items: [{ at: 130, k: 'coins', hug: 'wall', n: 7 }, { at: 460, k: 'gate' }] },
    { t: 27, k: 'coins', n: 8 },
    { t: 34, k: 'isles', len: 0, n: 5 },
    { t: 46, k: 'gate' }, // Eiswall quer über das Feld: bricht schnell unter Hitze (Verbundschuss, js/coopfly.js)
    { t: 58, k: 'spine', len: 820, hw: 54, items: [{ at: 90, k: 'coins', hug: 'spine', n: 7 }, { at: 400, k: 'gate', lane: 0 }, { at: 400, k: 'gate', lane: 1 }] },
    { t: 102, k: 'slalom', len: 900, step: 320, depth: 0.48, items: [{ at: 40, k: 'coins', hug: 'wall', n: 5 }, { at: 360, k: 'coins', hug: 'wall', n: 5 }] },
    { t: 123, k: 'coins', n: 8 }
  ],
  // Sektor 6 · Schiffsfriedhof: Zickzack durch Rumpfteile, Wrackgasse mit Gittertor, Doppelgang zwischen zwei Rümpfen
  [
    { t: 8, k: 'slalom', len: 800, step: 300, depth: 0.46, items: [{ at: 40, k: 'coins', hug: 'wall', n: 5 }, { at: 340, k: 'coins', hug: 'wall', n: 5 }] },
    { t: 25, k: 'coins', n: 8 },
    { t: 33, k: 'pinch', len: 820, gap: 330, wig: 110, turns: 1.5, items: [{ at: 350, k: 'coins', hug: 'wall', n: 6 }, { at: 300, k: 'laser' }, { at: 600, k: 'gate' }] },
    { t: 55, k: 'coins', n: 8 },
    { t: 62, k: 'gate' },
    { t: 100, k: 'spine', len: 840, hw: 58, items: [{ at: 90, k: 'coins', hug: 'spine', n: 7 }, { at: 420, k: 'gate', lane: 0 }, { at: 420, k: 'gate', lane: 1 }] },
    { t: 121, k: 'coins', n: 8 }
  ],
  // Sektor 7 · Glutschmiede: Basaltzähne, Schlackenschlucht mit Hitzeschranke und Tor, Doppelgang zwischen zwei Essen
  [
    { t: 10, k: 'slalom', len: 780, step: 300, depth: 0.46, items: [{ at: 40, k: 'coins', hug: 'wall', n: 5 }, { at: 340, k: 'coins', hug: 'wall', n: 5 }] },
    { t: 27, k: 'coins', n: 8 },
    { t: 34, k: 'pinch', len: 800, gap: 330, wig: 130, turns: 1.5, items: [{ at: 350, k: 'coins', hug: 'wall', n: 6 }, { at: 300, k: 'laser' }, { at: 600, k: 'gate' }] },
    { t: 62, k: 'gate' },
    { t: 66, k: 'coins', n: 8 },
    { t: 102, k: 'spine', len: 840, hw: 56, items: [{ at: 90, k: 'coins', hug: 'spine', n: 7 }, { at: 420, k: 'gate', lane: 0 }, { at: 420, k: 'gate', lane: 1 }] },
    { t: 123, k: 'coins', n: 8 }
  ],
  // Sektor 8 · Singularität: treibende Trümmer, zerrissene Spaltwand mit Durchbruch, gewundener Schlund zum Horizont
  [
    { t: 8, k: 'isles', len: 0, n: 5 },
    { t: 15, k: 'coins', n: 8 },
    {
      t: 32,
      k: 'spine',
      len: 880,
      hw: 54,
      win: [420, 540],
      items: [{ at: 240, k: 'gate', lane: 0 }, { at: 240, k: 'gate', lane: 1 }, { at: 570, k: 'coins', hug: 'spine', n: 7 }]
    },
    { t: 54, k: 'coins', n: 8 },
    { t: 60, k: 'gate' },
    { t: 101, k: 'pinch', len: 820, gap: 330, wig: 150, turns: 2, items: [{ at: 130, k: 'coins', hug: 'wall', n: 7 }, { at: 500, k: 'gate' }] },
    { t: 121, k: 'coins', n: 8 }
  ]
];

/** Wie weit (Logik-Pixel) Engpass und Slalom an ihren Enden ein- und ausblenden. */
const TER_RAMP = 160;
/** Länge der Spitzen einer Spaltwand (oben und unten) und Breite des Übergangs am Durchbruch. */
const SPINE_TIP = 140,
  SPINE_WIN_EDGE = 60;
/** Höhe einer Schranke in Logik-Pixeln. Klemmt sie ein Schiff am unteren Rand ein, kostet das sofort ein Leben (Phil). */
const GATE_H = 32;
/**
 * Lebensenergie der Schranken: full = ganzer Gang, lane = eine Spur, core = je Nervenkern (Kern-Sektor),
 * solo = Faktor allein. Etwa 4–5 s Dauerfeuer allein mit der Grundkanone. Sie wächst mit der Wurzel aus bal().hp
 * (Kern ×1,5 statt ×2,3), weil die Gegnerleben in späteren Sektoren auch für mehr Gegner auf einmal stehen.
 */
const GATE_HP = { full: 50, lane: 32, core: 18, solo: 0.7 };
/** Membranen im Brutnest wachsen nach: so viele Sekunden ohne Treffer, dann so viel Anteil je Sekunde. */
const GATE_REGROW_WAIT = 1.4,
  GATE_REGROW_RATE = 0.12;

/** Harte Architektur (Stahl, Wrackplatten): gestufte Kanten und spitze Enden statt runder, organischer Formen. */
const terHard = () => PAL.th == 'mech' || PAL.th == 'grave';

/** Leere Listen für einen neuen Sektor (aus sectorReset). */
function terReset() {
  G.tr = [];
  G.bi = 0; // nächster Eintrag im Bauplan
}

/** Weiche Rampe 0 … 1 (smoothstep). */
const terSmooth = x => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};

/* ---------- Form der Bauteile ---------- */

/**
 * Wie weit ragt Bauteil t an Strecke d von Seite s (0 links, 1 rechts) ins Feld? (Logik-Pixel, 0 = gar nicht)
 * Nur Engpass und Slalom formen die Seitenwände; die Spaltwand steht frei (terSpine).
 */
function terPart(t, d, s) {
  const u = d - t.a;
  if (u < 0 || u > t.len) return 0;
  if (t.k == 'pinch') {
    // Mittellinie schlängelt sich, die Gangbreite bleibt gleich; an den Enden weich ein- und ausblenden
    const ramp = terSmooth(Math.min(u, t.len - u) / TER_RAMP),
      c = W / 2 + t.wig * Math.sin((u / t.len) * Math.PI * t.turns),
      edge = s ? W - (c + t.gap / 2) : c - t.gap / 2;
    return edge * ramp;
  }
  if (t.k == 'slalom') {
    // Zahn i belegt die ersten 70 % seines Abschnitts, abwechselnd links und rechts; nur ganze Zähne
    const i = Math.floor(u / t.step),
      f = (u - i * t.step) / t.step;
    if (i >= Math.floor(t.len / t.step) || (i + t.s0) % 2 != s || f > 0.7) return 0;
    // Stahl: Flanken als Rampe, dazwischen flaches Plateau; organisch: runde Zunge
    const k = terHard() ? terSmooth(Math.min(f, 0.7 - f) / 0.23) : Math.sin((Math.PI * f) / 0.7) ** 0.6;
    return t.depth * W * k;
  }
  return 0;
}

/**
 * Im Kerberos-Sektor sind die Bauteile wie die Stahlwände gestuft: Stufen alle 40 px, 16 px lange Fase.
 * fn(d) liefert den ungestuften Wert.
 */
function terStepped(fn, d) {
  if (!terHard()) return fn(d);
  const sg = 40,
    b = Math.floor(d / sg),
    f = d - b * sg,
    q = v => Math.round(v / 6) * 6,
    v0 = q(fn(b * sg)),
    v1 = q(fn((b + 1) * sg));
  return f < sg - 16 ? v0 : v0 + ((v1 - v0) * (f - (sg - 16))) / 16;
}

/** Größte Ausdehnung aller Bauteile an Strecke d auf Seite s (für wallL/wallR in js/game.js). */
function terWall(d, s) {
  if (typeof G == 'undefined' || !G || !G.tr || !G.tr.length) return 0;
  return terStepped(dd => {
    let m = 0;
    for (const t of G.tr) m = Math.max(m, terPart(t, dd, s));
    return m;
  }, d);
}

/** Halbe Breite einer Spaltwand t an Strecke d (0 außerhalb und im Durchbruch). Spitzen rund, im Kerberos spitz. */
function spineHalf(t, d) {
  const u = d - t.a;
  if (u < 0 || u > t.len) return 0;
  let k = Math.min(1, u / SPINE_TIP, (t.len - u) / SPINE_TIP);
  if (t.win) {
    if (u > t.win[0] && u < t.win[1]) return 0;
    k = Math.min(k, Math.abs(u - t.win[0]) / SPINE_WIN_EDGE, Math.abs(u - t.win[1]) / SPINE_WIN_EDGE);
  }
  // Wurzel macht die Spitzen rund (organisch), linear wirken sie wie abgeschrägter Stahl
  return t.hw * (terHard() ? k : Math.sqrt(Math.max(0, k)));
}

/** Spaltwand an Strecke d: [linke Kante, rechte Kante] in Logik-Pixeln, oder null. */
function terSpine(d) {
  if (typeof G == 'undefined' || !G || !G.tr) return null;
  for (const t of G.tr) {
    if (t.k != 'spine') continue;
    const hw = terStepped(dd => spineHalf(t, dd), d);
    if (hw > 1) return [t.cx - hw * WK, t.cx + hw * WK];
  }
  return null;
}

/** Spaltwand auf Bildhöhe y (Kurzform). */
const terSpineAt = y => terSpine(SC - y);

/* ---------- Bauplan abarbeiten ---------- */

/** Pro Frame (nur Gastgeber, Wellenphase): Bauplan nach der Wellenuhr abarbeiten, vergangene Bauteile entfernen. */
function updTerrain() {
  if (!G.tr) terReset();
  if (G.phase == 'waves') {
    const plan = BAU[secIdx()] || BAU[curSec().lend] || []; // Sektoren im Bau leihen den Bauplan (LV[k].lend)
    while (G.bi < plan.length && plan[G.bi].t <= G.wt) buildPart(plan[G.bi++]);
  }
  // Ein Bauteil ist weg, wenn sein oberes Ende unten aus dem Bild ist
  G.tr = G.tr.filter(t => SC - (t.a + t.len) < H + 60);
}

/**
 * Bauteile, die weitere Sektoren in ihrer eigenen Datei anlegen: Schlüssel = k im Bauplan, Wert = Funktion(p),
 * die das Bauteil aus dem Eintrag p baut (z. B. TER_PARTS.holo für die Holo-Riegel der Trugbild-Bastion).
 */
const TER_PARTS = {};

/** Legt einen Bauabschnitt aus dem Bauplan an (oberer Bildrand ist Strecke SC, der Abschnitt beginnt knapp darüber). */
function buildPart(p) {
  const a = SC + 20;
  if (TER_PARTS[p.k]) return TER_PARTS[p.k](p); // Bauteile weiterer Sektoren (z. B. Holo-Riegel in js/holo.js)
  if (p.k == 'gate') return addGate(-GATE_H, -1);
  if (p.k == 'isles') return addIsles(p.n);
  const t = { k: p.k, a, len: p.len };
  if (p.k == 'pinch') Object.assign(t, { gap: p.gap, wig: p.wig * pick([-1, 1]), turns: p.turns });
  if (p.k == 'slalom') Object.assign(t, { step: p.step, depth: p.depth, s0: Math.random() < 0.5 ? 0 : 1 });
  if (p.k == 'spine') Object.assign(t, { hw: p.hw, cx: W / 2 + R(-30, 30), win: p.win || null });
  G.tr.push(t);
  // Einzelteile liegen ab jetzt im Bild-Koordinatensystem (y negativ = noch über dem Bild) und scrollen mit
  const solo = !twoActive(),
    soloLane = Math.random() < 0.5 ? 0 : 1;
  for (const it of p.items || []) {
    const y = -(a - SC + it.at);
    if (it.k == 'coins') flightCoins(y, it); // Credit-Kette (js/flight.js)
    else if (it.k == 'laser') G.ob.push({ k: 'laser', y, t: R(0, 1), hp: [10, 10], ph: 'off' });
    // Allein bleibt in der Spaltwand eine Spur offen (sonst müsste ein Pilot zwei Schranken schaffen)
    else if (it.k == 'gate' && !(solo && it.lane !== undefined && it.lane != soloLane)) addGate(y, it.lane ?? -1);
  }
}

/** Schranke auf Bildhöhe y anlegen: lane -1 = ganzer Gang, 0/1 = linke/rechte Spur der Spaltwand. */
function addGate(y, lane) {
  const th = PAL.th,
    solo = twoActive() ? 1 : GATE_HP.solo,
    hpK = Math.sqrt(bal().hp) * solo,
    hp = (lane < 0 ? GATE_HP.full : GATE_HP.lane) * hpK,
    g = { k: 'gate', y, h: GATE_H, lane, th, hp, max: hp, flash: 0, idle: 9, grow: 0, sd: (Math.random() * 1000) | 0 };
  // Kern-Sektor: der Körper ist gepanzert, nur die leuchtenden Nervenkerne (Anteil f der Breite) nehmen Schaden
  if (th == 'hive') {
    const fs = lane < 0 ? [0.3, 0.7] : [0.5],
      ch = GATE_HP.core * hpK;
    g.cores = fs.map(f => ({ f, hp: ch, max: ch, flash: 0 }));
  }
  flyGateAdd(g); // Brutnest: Nervenknoten an den Enden der Membran (js/coopfly.js)
  G.ob.push(g);
}

/** Tiefenschlund, Frostschweif, Singularität, Sonnenkorona: n große Felsinseln bzw. Eisbrocken, gestaffelt über dem Bild, treiben seitwärts. */
function addIsles(n) {
  for (let i = 0; i < n; i++)
    G.ob.push({
      k: 'rock',
      x: R(180, W - 180),
      y: -60 - i * R(110, 150),
      r: R(40, 56),
      vx: R(18, 34) * pick([-1, 1]),
      th: ['ice', 'void', 'sun', 'echo'].includes(PAL.th) ? PAL.th : 'deep', // Eisbrocken, Trümmer, Schildfelsen der Korona, Kristallbrocken der Echogrotte
      sd: (Math.random() * 1000) | 0
    });
}

/* ---------- Spieler, Schüsse ---------- */

/** Schiebt Pilot p seitlich aus der Spaltwand (wie an den Seitenwänden mit Schrammschaden). Aus updPlayers. */
function terPlayer(p, dt) {
  const sp = terSpineAt(p.y);
  if (!sp || p.x + 11 <= sp[0] || p.x - 11 >= sp[1]) return;
  // Zur näheren Kante hinaus
  p.x = p.x < (sp[0] + sp[1]) / 2 ? sp[0] - 11 : sp[1] + 11;
  hurt(p, 45 * dt, 1);
}

/** Steckt Punkt (x, y) in einem Bauteil (Spaltwand oder vorgeschobene Seitenwand)? Dann prallt ein Schuss ab. */
function terBlocks(x, y) {
  if (!G.tr || !G.tr.length) return false;
  const d = SC - y,
    sp = terSpine(d);
  if (sp && x > sp[0] + 2 && x < sp[1] - 2) return true;
  return x < WK * terWall(d, 0) - 4 || x > W - WK * terWall(d, 1) + 4;
}

/* ---------- Schranken ---------- */

/** Linke und rechte Kante einer Schranke (bis in die Wände hinein, damit keine Lücke bleibt). */
function gateSpan(b) {
  let l = wallL(b.y) - 6,
    r = W - wallR(b.y) + 6;
  const sp = b.lane >= 0 ? terSpineAt(b.y) : null;
  if (sp) {
    if (b.lane == 0) r = sp[0] + 6;
    else l = sp[1] - 6;
  }
  return [Math.max(0, l), Math.min(W, r)];
}

/**
 * Liegt Punkt (x, y) mit Radius r in Schranke b? Schiebt immer senkrecht hinaus (nach unten, wer darunter ist).
 * Wer dann noch drinsteckt, weil der untere Bildrand ihn hält, ist eingeklemmt (updObstacles in js/sector.js).
 */
function gatePush(b, x, y, r) {
  const [l, rr] = gateSpan(b),
    hh = b.h / 2 + r,
    dy = y - b.y;
  if (x < l - r || x > rr + r || Math.abs(dy) >= hh) return null;
  return [0, (dy < 0 ? -1 : 1) * (hh - Math.abs(dy))];
}

/** Bildposition des Nervenkerns c einer Schranke b. */
const gateCoreX = (b, c) => {
  const [l, r] = gateSpan(b);
  return l + (r - l) * c.f;
};

/** Pro Frame: Treffer-Blitz abklingen lassen, Membranen (Brutnest) wachsen nach längerer Ruhe nach. */
function updGate(b, dt) {
  b.idle += dt;
  for (const c of b.cores || []) c.flash = Math.max(0, c.flash - dt);
  flyGateUpd(b, dt); // Koop: Knotenleuchten, Hitze, nachwachsende Nervenkerne (js/coopfly.js)
  const was = b.grow;
  // Frostschweif: Eisschranken frieren genauso wieder zu
  b.grow = (b.th == 'bio' || b.th == 'ice') && b.idle > GATE_REGROW_WAIT && b.hp < b.max ? 1 : 0;
  if (b.grow) {
    b.hp = Math.min(b.max, b.hp + b.max * GATE_REGROW_RATE * dt);
    if (!was) sfx(b.th == 'ice' ? 'freeze' : 'regrow');
  }
}

/** Spielerschuss bl trifft Schranke b (der Schuss ist danach verbraucht). */
function gateShot(b, bl) {
  b.idle = 0;
  if (flyGateShot(b, bl)) return; // Koop: Knoten der Membran, Hitze gegen Eis (js/coopfly.js)
  if (b.cores) {
    // Nur die Nervenkerne nehmen Schaden, der Panzer dazwischen lässt Schüsse abprallen
    const c = b.cores.find(c => c.hp > 0 && Math.abs(bl.x - gateCoreX(b, c)) < 16);
    if (!c) return clink(bl);
    c.hp -= bl.d;
    c.flash = 0.06;
    sfx('hit', 0, 0, bl.x);
    if (c.hp <= 0) {
      explode(gateCoreX(b, c), b.y, 14, '#ff6ad5', 0);
      sfx('node');
      flyCoreDown(b, c); // Koop: Nervenpaar (js/coopfly.js)
    }
    if (b.cores.every(c => c.hp <= 0)) gateBreak(b, bl.o);
    return;
  }
  b.hp -= bl.d;
  b.flash = 0.06;
  sfx('hit', 0, 0, bl.x);
  if (b.hp <= 0) gateBreak(b, bl.o);
}

/** Schranke bricht: Explosionen über die ganze Breite, Punkte und ein paar Credits. */
function gateBreak(b, o) {
  b.dead = 1;
  const [l, r] = gateSpan(b),
    col = { bio: '#b85a6f', deep: '#7ff0e0', mech: '#ffb02e', ice: '#bfefff', grave: '#ffcf6a' }[b.th] || CRATE_COL[b.th] || '#bda2e0', // neue Sektoren: Farbe ihrer Kapseln
    n = Math.max(2, Math.round((r - l) / 120));
  for (let i = 0; i < n; i++) explode(l + ((i + 0.5) / n) * (r - l), b.y, 14, col, 0);
  sfx('boomBig');
  if (o) o.score += b.lane < 0 ? 500 : 300;
  for (let i = 0; i < (b.lane < 0 ? 3 : 2); i++)
    G.pk.push({ k: 'c', v: 15, x: R(l + 40, r - 40), y: b.y, vy: 40, vx: R(-20, 20), t: 0 });
}

/** Schranke zeichnen: Glieder aus dem Kachel-Sprite über die ganze Breite, Risse je nach Schaden. */
function drawGate(b) {
  const [l, r] = gateSpan(b),
    S = nestSpr('gate' + b.th) || SP.gatemech, // Kern: Muskelstrang (js/nestart.js)
    x0 = lx(l),
    x1 = lx(r),
    y = lx(b.y) - S.h / 2,
    n = Math.max(1, Math.round((x1 - x0) / S.w)),
    tw = (x1 - x0) / n, // Glieder leicht gestreckt, damit sie genau passen
    dmg = b.cores ? 1 - b.cores.reduce((a, c) => a + Math.max(0, c.hp) / c.max, 0) / b.cores.length : 1 - b.hp / b.max;
  gxRect(x0 + 3, y + 4, x1 - x0, S.h, '#000000', 0.35); // Schatten
  for (let i = 0; i < n; i++) {
    const tx = x0 + i * tw;
    gxImg(S.img, tx, y, { w: tw, h: S.h });
    if (b.flash > 0) gxImg(S.wh, tx, y, { w: tw, h: S.h, a: 0.6 });
    // Risse: je mehr Schaden, desto mehr Glieder bekommen dunkle Sprünge (fest je Glied, kein Flackern)
    if (hash(i, b.sd) < dmg * 1.4) {
      const cx = tx + tw * (0.3 + 0.4 * hash(i + 7, b.sd)),
        cy = y + S.h * 0.5;
      gxLine(cx - 3, cy - 4, cx, cy, 1, '#06070a', 0.9);
      gxLine(cx, cy, cx + 2, cy + 5, 1, '#06070a', 0.9);
      if (dmg > 0.6) gxLine(cx, cy, cx + 4, cy - 2, 1, '#06070a', 0.9);
    }
  }
  if (b.th == 'hive' && nestOn()) nestGateFx(x0, lx(b.y), tw, n, b.sd); // Kern: Pusteln, Klammern, Schleim (js/nestart.js)
  // Brutnest: Membran glüht grün, solange sie nachwächst (Frostschweif: Eis glimmt hellblau beim Zufrieren)
  if (b.grow) gxGlowLine(x0, lx(b.y), x1, lx(b.y), 6, b.th == 'ice' ? '#bfefff' : '#9cff6a', 0.25 + 0.15 * Math.sin(tt * 8));
  // Kern: Nervenkerne pulsieren hell (Schwachstelle zeigt sich durch Leuchten, nicht durch Text)
  for (const c of b.cores || []) {
    if (c.hp <= 0) continue;
    const cx = lx(gateCoreX(b, c)),
      cy = lx(b.y);
    gxGlow(cx, cy, 12, '#ff6ad5', 0.45 + 0.25 * Math.sin(tt * 6 + c.f * 9));
    spr(nestSpr('gateCore'), gateCoreX(b, c), b.y, { fl: c.flash > 0 });
  }
}

/* ---------- Sprites ---------- */

/** Erzeugt die Sprites dieser Datei (Glieder der Schranken, Nervenkern, große Felsen). Als PNG austauschbar. */
function buildTerrainSprites() {
  const vein = (u, v) => Math.abs(Math.sin(u * 9 + v * 4)) < 0.12;
  // Glieder der Schranken, 16 x 16 Spielpixel, werden nebeneinander gekachelt (Platten und Kristalle mit Fugen)
  // Membran (Brutnest): durchgehendes, gewelltes Band; cos(πu) passt an beiden Rändern zusammen, darum keine Naht
  SP.gatebio = mkSpr(16, 16, (u, v) => {
    const edge = 0.78 + 0.1 * Math.cos(Math.PI * u * 2);
    if (Math.abs(v) > edge) return null;
    const h = (1 - (v / edge) ** 2) * 6 + Math.cos(Math.PI * u) * 0.8;
    return Pt(h, vein(u * 0.5, v) ? RAMP.red : RAMP.flesh, { t: Math.abs(v) > edge * 0.7 ? -1 : 0 });
  });
  SP.gatedeep = mkSpr(16, 16, (u, v) => {
    // Nadelzahn-Riegel (ab v0.5.16): dunkles Band aus Riffgestein, darauf je Glied ein Photophor,
    // oben und unten ragen helle Nadelzähne heraus (oben mittig, unten versetzt, damit sie wie ein Gebiss greifen)
    const au = Math.abs(u);
    if (Math.abs(v) < 0.1 && au < 0.14) return { h: 7, c: au < 0.07 ? '#e6fbff' : '#7fe6d2' };
    const band = Math.abs(v) < 0.52 ? (1 - (v / 0.52) ** 2) * 6 + Math.cos(Math.PI * u) * 0.6 : 0,
      top = sprSpike(u, v, 0, -0.4, 0, -0.96, 0.32, 4),
      bot = Math.max(sprSpike(u, v, -1, 0.4, -1, 0.96, 0.32, 4), sprSpike(u, v, 1, 0.4, 1, 0.96, 0.32, 4));
    return Un(Pt(band, RAMP.abyss, { t: Math.abs(v) > 0.4 ? 0 : -1 }), Pt(Math.max(top, bot), RAMP.bone, { t: 1 }));
  });
  SP.gatemech = mkSpr(16, 16, (u, v) => {
    // Panzerplatte mit schrägen Warnstreifen in der Mitte und Nieten in den Ecken
    if (Math.hypot(Math.abs(u) - 0.7, Math.abs(v) - 0.65) < 0.1) return Pt(6, RAMP.steel);
    const stripe = Math.abs(v) < 0.32 && Math.floor((u + v + 2) * 3) % 2;
    return Pt(secBox(u, v, 0.98, 0.9, 5), stripe ? RAMP.hazard : RAMP.metal);
  });
  SP.gatehive = mkSpr(16, 16, (u, v) =>
    Pt(secBox(u, v, 0.96, 0.88, 5) * (0.8 + 0.3 * vnoise(u * 4 + 5, v * 4)), vein(u, v) ? RAMP.purple : RAMP.bone, { t: -1 })
  );
  // Nervenkern: hell glühendes Auge in einem violetten Wulst
  SP.gateCore = mkSpr(12, 12, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.3) return { h: 7, c: r < 0.15 ? '#fff4c8' : '#ff6ad5' };
    return Pt(ell(u, v, 0, 0, 0.95, 0.95, 6), RAMP.purple);
  });
  // Große Felsen (Radius ab 36): eigene, feinere Sprites statt hochskalierter kleiner
  SP.rockXLB = mkSpr(48, 48, (u, v) =>
    Pt(ell(u, v, 0, 0, 0.96, 0.94, 14) * (0.7 + 0.45 * vnoise(u * 5 + 3, v * 5)), vein(u * 0.6, v * 0.6) ? RAMP.flesh : RAMP.chitin)
  );
  SP.rockXLH = mkSpr(48, 48, (u, v) =>
    Pt(ell(u, v, 0, 0, 0.96, 0.94, 14) * (0.7 + 0.45 * vnoise(u * 5 + 7, v * 5)), vnoise(u * 4, v * 4 + 5) > 0.6 ? RAMP.flesh : RAMP.rust)
  );
  // Tiefenschlund: dasselbe Riffgestein wie rockD in feiner (js/sector.js, deepRock)
  SP.rockXLD = mkSpr(48, 48, (u, v) => deepRock(u, v, 14, 11));
}
buildTerrainSprites();
