/* Biostorm · Fluggefühl (ab v0.6.42, Phil 2026-12-22: "das Fliegen ist zu langweilig").

   Was hier steht
   1. Ausweichrolle: vierter Knopf (Aktion v in BIND, js/controls.js). Das Schiff schießt ein Stück in Flugrichtung,
      dreht sich dabei um die Längsachse und ist kurz unverwundbar. Danach lädt die Rolle nach.
   2. Trägheit: Das Schiff zieht weich an und gleitet einen Hauch aus. Drei Stufen im Optionsmenü (Aus/Leicht/Stark),
      online zählt für jedes Schiff die Einstellung seines Piloten (Eingabefeld tr).
   3. Sichtbarer Schub: lange Flamme beim Vorstoß, kurze beim Bremsen, Lichtfäden an den Flügeln bei schnellen Schwenks.
   4. Streifschüsse: Eine Gegnerkugel zischt knapp vorbei, das gibt Funken und etwas Resonanz.
   5. Tempo: Ein Sektor darf sein Scroll-Tempo über die Wellenuhr ändern (FLIGHT_PACE), dazu Fahrtwind im Bild.
   6. Credit-Ketten: Reihen von Credits an riskanten Stellen (Bauteil "coins" im Bauplan BAU, js/terrain.js).

   Zustand im Piloten (geht mit G an den Gast): rl Rest der Rolle, rcd Rest der Ladezeit, rdx/rdy Rollrichtung,
   fvx/fvy geglättete Fluggeschwindigkeit (Anteil des vollen Tempos), thr Schub (-1 bremst … 1 stößt vor).
   Reine Optik (Lichtfäden) leitet sich aus den Positionen ab und liegt nur lokal in FLIGHT_FX.

   Haken: updPlayers → flightSteer (js/player.js), update → flightPace, flightTick (js/main.js), frame → flightFx
   (js/main.js), drawPlayer → flightDrawTrail, flightRollOpen (js/render.js), drawWorld → flightDrawWind,
   magnetRange (js/weapons.js), collect → flightCoin (js/main.js). */

/* ---------- Werte (Balance an einer Stelle) ---------- */

/**
 * dur    Dauer der Rolle in Sekunden, so lange ist das Schiff auch unverwundbar
 * push   zusätzliches Tempo am Anfang der Rolle (logische Pixel je Sekunde), fällt bis zum Ende auf 0
 * steer  Anteil der Steuerung, der während der Rolle wirkt
 * cool   Sekunden vom Beginn einer Rolle bis zur nächsten
 */
const ROLL = { dur: 0.34, push: 480, steer: 0.35, cool: 1.6 };

/**
 * Streifschuss: Kugel näher als r (logische Pixel) am Schiffskern vorbei, ohne zu treffen.
 * reso = Gewinn auf der Resonanz-Leiste, gap = Mindestabstand zweier Klänge in Sekunden.
 */
const GRAZE = { r: 24, reso: 2, gap: 0.07 };

/** Credit-Ketten: Wert je Credit, Zuschlag für die ganze Kette, Resonanz dazu, Abstand zur Wand, kleiner Fangradius. */
const COINS = { v: 2, full: 15, reso: 6, wall: 30, gap: 38, magnet: 34 };

/** Scroll-Tempo (logische Pixel je Sekunde) in Wellen, Bonus-Etappe und sonst; ease = Angleichung je Sekunde. */
const PACE = { waves: 60, bonus: 110, rest: 40, ease: 2.5, windFrom: 68, windFull: 120 };

/**
 * Tempo-Verlauf je Sektor (Index in LV): Stützpunkte [Wellenuhr in Sekunden, Tempo], dazwischen gleichmäßig.
 * Ohne Eintrag gilt überall PACE.waves. Schranken müssen aufgeschossen werden, bevor sie das Schiff nach unten
 * drücken: Solange eine naht oder im Bild ist, bremst flightPace von selbst auf PACE.waves. Die Uhr steht beim
 * Mini-Boss still, das Tempo an dieser Stelle gilt also für den ganzen Kampf. Ereignisse (event, event2) und die
 * Rundtore der Gruft bleiben bei 60, weil ihre Mechanik darauf abgestimmt ist.
 */
const FLIGHT_PACE = {
  // Brutnest: Sturz in den Gewebeschlauch, Anlauf zur Spaltwand, Stille vor der Brutmutter, Hetzjagd durch die Zahnreihen
  0: [
    [9, 60], [11.5, 120], [15.5, 120], [18.5, 60],
    [37, 60], [39, 112], [42, 112], [44.5, 60],
    [74, 60], [78, 36], [82, 36], [86, 60],
    [100, 60], [103, 98], [118, 98], [121, 60]
  ],
  // Tiefenschlund: Strömung reißt mit, Stille der Tiefe vor dem Leitrochen, Hetzjagd durch das Nadelriff
  1: [
    [18, 60], [20.5, 112], [27, 112], [29.5, 60],
    [70, 60], [73, 36], [77, 36], [79.5, 60],
    [110, 60], [113, 92], [124, 92], [128, 116], [134, 116]
  ],
  // Station Kerberos: Flucht durch die Stahlzähne, Sprint zum Doppelgang, neben dem rasenden Panzerzug her, Alarm
  2: [
    [7, 60], [9, 96], [18, 96], [20, 60],
    [27, 60], [29, 112], [33, 112], [35.5, 60],
    [75, 60], [77.5, 88], [80, 88], [83, 60],
    [117, 60], [120, 112], [134, 112]
  ],
  // Befallener Kern: Die Station pumpt, drei Stöße im Puls, dann Zucken vor dem Schwarmherz, das immer schneller zieht
  3: [
    [18, 60], [19, 100], [20.5, 100], [22, 56], [23, 108], [24.5, 108], [26, 56], [27, 116], [29, 116], [31, 60],
    [70, 60], [73, 38], [77, 38], [79.5, 60],
    [102, 60], [105, 94], [117, 94], [121, 70], [128, 122], [136, 122]
  ],
  // Frostschweif: Lawine nach der Eisschlucht, erstarrte Stille vor der Gletscherkrabbe, Schlittern durch die Eiszähne
  4: [
    [23, 60], [25.5, 120], [32, 120], [34.5, 60],
    [71, 60], [74, 34], [77, 34], [79.5, 60],
    [101, 60], [104, 96], [118, 96], [120, 112], [134, 112]
  ],
  // Schiffsfriedhof: Totenstille zwischen den Wracks, ein plötzlicher Ausbruch, am Ende Flucht aus der Trümmerspur
  5: [
    [20, 60], [23, 38], [28, 38], [31, 60],
    [53, 60], [55.5, 110], [60, 110], [62.5, 60],
    [118, 60], [121, 114], [133, 114]
  ],
  // Glutschmiede: Ritt über die Basaltzähne, Funkenflug vor der Schlackenschlucht, Endspurt aus der Esse
  6: [
    [9, 60], [11.5, 92], [22, 92], [24.5, 60],
    [26, 60], [28, 114], [32, 114], [34, 60],
    [72, 60], [74.5, 40], [77, 40], [79.5, 60],
    [120, 60], [123, 114], [134, 114]
  ],
  // Singularität: Das Loch zieht immer stärker an, dann dehnt sich die Zeit, zuletzt der Sturz zum Horizont
  7: [
    [8, 60], [18, 60], [30, 118], [32, 60],
    [52, 60], [54, 30], [58, 30], [60, 60],
    [112, 60], [132, 132]
  ],
  // Sonnenkorona: Sprung durch die Protuberanzen, Sonnenböe vor den Schildfelsen, Flucht vor dem Licht
  8: [
    [3, 60], [5.5, 94], [15, 94], [18, 60],
    [31, 60], [33.5, 112], [38, 112], [40, 60],
    [72, 60], [74.5, 40], [77, 40], [79.5, 60],
    [119, 60], [122, 112], [133, 112]
  ],
  // Echogrotte: Der Schlund atmet ein, in der Stille (event2) kriecht das Bild, dann der Sog zum Glockenwurm
  9: [
    [22, 60], [24.5, 112], [31, 112], [33.5, 60],
    [39, 60], [41, 42], [48, 42], [51, 60],
    [118, 60], [121, 112], [134, 112]
  ],
  // Vorläufergruft: Hast durch die Säulenhalle, ehrfürchtiges Schweigen vor dem Wächter, Flucht aus dem Grab
  10: [
    [5, 60], [7.5, 90], [17, 90], [20, 60],
    [73, 60], [75.5, 36], [78, 36], [80, 60],
    [123, 60], [126, 112], [136, 112]
  ],
  // Trugbild-Bastion: Datenrausch, dann stottert das Bild (Tempo springt), Maskenjagd durch die Zähne
  11: [
    [17, 60], [19, 110], [25, 110], [27.5, 60],
    [52.7, 60], [53.1, 116], [54.3, 116], [54.7, 44], [55.7, 44], [56.1, 120], [57.5, 120], [57.9, 44], [58.9, 44], [59.5, 60],
    [101, 60], [104, 94], [116, 94], [119, 60]
  ]
};

/* ---------- 1. Trägheit (Option) ---------- */

/** Stufen der Trägheit: Zeitkonstanten in Sekunden fürs Anziehen (on) und Ausgleiten (off); 0 = sofort wie früher. */
const DRIFT_STEPS = [
  { n: 'Aus', on: 0, off: 0 },
  { n: 'Leicht', on: 0.045, off: 0.075 },
  { n: 'Stark', on: 0.1, off: 0.17 }
];
const DRIFT_KEY = 'biostorm-drift';
/** Gewählte Stufe (Index in DRIFT_STEPS), im Browser gespeichert, Standard "Leicht". */
let DRIFT_I = (() => {
  try {
    const v = localStorage.getItem(DRIFT_KEY);
    return v === null ? 1 : clamp(Math.round(+v) || 0, 0, DRIFT_STEPS.length - 1);
  } catch (e) {
    return 1;
  }
})();
/** Anzeigename der Stufe im Optionsmenü (deutsch, tr() übersetzt). */
const driftName = () => DRIFT_STEPS[DRIFT_I].n;

/** Optionsmenü: Stufe ändern und speichern. dir = -1/+1 (links/rechts), ohne Richtung reihum. */
function stepDrift(dir) {
  const n = DRIFT_STEPS.length;
  DRIFT_I = dir ? clamp(DRIFT_I + dir, 0, n - 1) : (DRIFT_I + 1) % n;
  try {
    localStorage.setItem(DRIFT_KEY, String(DRIFT_I));
  } catch (e) {}
  sfx('select');
}

/**
 * Lässt die Fluggeschwindigkeit von Pilot p weich zur gewünschten Richtung (dx, dy) wandern.
 * limit = größte erlaubte Länge (Maus: das Schiff soll am Ziel ankommen, nicht darüber hinausschießen).
 */
function flightDrift(p, step, dx, dy, dt, limit) {
  const S = DRIFT_STEPS[step] || DRIFT_STEPS[0],
    // Ausgleiten gilt, sobald weniger Tempo gewünscht ist, als das Schiff gerade hat
    tau = Math.hypot(dx, dy) < Math.hypot(p.fvx, p.fvy) ? S.off : S.on,
    k = tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
  p.fvx += (dx - p.fvx) * k;
  p.fvy += (dy - p.fvy) * k;
  const m = Math.hypot(p.fvx, p.fvy);
  if (m < 0.01) p.fvx = p.fvy = 0;
  else if (m > limit) {
    p.fvx *= limit / m;
    p.fvy *= limit / m;
  }
}

/* ---------- 2. Ausweichrolle ---------- */

/** Beginnt eine Rolle in Richtung (dx, dy); ohne Richtung zur Seite, zu der das Schiff zuletzt neigte bzw. zur Feldmitte. */
function flightRollStart(p, dx, dy) {
  const m = Math.hypot(dx, dy);
  if (m > 0.25) {
    p.rdx = dx / m;
    p.rdy = dy / m;
  } else {
    p.rdx = Math.abs(p.dx) > 0.1 ? Math.sign(p.dx) : p.x < W / 2 ? 1 : -1;
    p.rdy = 0;
  }
  p.rl = ROLL.dur;
  p.rcd = ROLL.cool;
  p.inv = Math.max(p.inv, ROLL.dur);
  sfx('roll', 0, false, p.x);
  if (G.sc && G.sc.rolled) G.sc.rolled[p.i] = 1; // Station Ausweichrolle der Flugschule (js/school.js)
}

/**
 * Aus updPlayers: macht aus der gewünschten Richtung (dx, dy, Länge höchstens 1) die Bewegung dieses Bildes,
 * wieder als Anteil des Tempos sp. Reihenfolge: Knopf, Trägheit, Schub der Rolle.
 */
function flightSteer(p, c, dx, dy, sp, dt) {
  p.rcd = Math.max(0, p.rcd - dt);
  if (c.pv && p.rcd <= 0 && !inBonus()) flightRollStart(p, dx, dy);
  const limit = c.mx != null ? Math.hypot(dx, dy) : 1;
  flightDrift(p, c.tr ?? DRIFT_I, dx, dy, dt, p.rl > 0 ? 1 : limit);
  // Schub für die Flamme: nach oben stößt vor, nach unten bremst
  p.thr += (clamp(-p.fvy, -1, 1) - p.thr) * Math.min(1, dt * 10);
  if (!(p.rl > 0)) return [p.fvx, p.fvy];
  const boost = 1 + (ROLL.push / sp) * (p.rl / ROLL.dur);
  p.rl = Math.max(0, p.rl - dt);
  // Am Ende der Rolle nimmt das Schiff den Schwung mit (mit Trägheit gleitet es aus)
  if (p.rl <= 0) {
    p.fvx = p.rdx;
    p.fvy = p.rdy;
  }
  return [p.rdx * boost + p.fvx * ROLL.steer, p.rdy * boost + p.fvy * ROLL.steer];
}

/* ---------- 3. Tempo des Sektors ---------- */

/** Naht eine Schranke, oder ist sie schon im Bild? Vorlauf (logische Pixel), damit das Tempo rechtzeitig sinkt. */
const PACE_GATE_AHEAD = 130;
const flightGateNear = () => G.ob.some(o => o.k == 'gate' && o.y > -PACE_GATE_AHEAD && o.y < H);

/** Gewünschtes Scroll-Tempo in diesem Augenblick; vor einer Schranke nie schneller als PACE.waves. */
function flightPaceWant() {
  const v = flightPaceCurve();
  return G.phase == 'waves' && v > PACE.waves && flightGateNear() ? PACE.waves : v;
}

/** Tempo laut Verlauf des Sektors (FLIGHT_PACE) zur Wellenuhr, ohne Rücksicht auf Schranken. */
function flightPaceCurve() {
  if (G.phase == 'bonus') return PACE.bonus;
  if (G.phase != 'waves') return PACE.rest;
  const P = window.BAL_NOPACE ? null : FLIGHT_PACE[secIdx()];
  if (!P || G.wt <= P[0][0]) return PACE.waves;
  for (let j = 1; j < P.length; j++)
    if (G.wt < P[j][0]) {
      const [t0, v0] = P[j - 1],
        [t1, v1] = P[j];
      return v0 + ((v1 - v0) * (G.wt - t0)) / (t1 - t0);
    }
  return P[P.length - 1][1];
}

/** Setzt G.sv (Scroll-Tempo) für dieses Bild. In die Bonus-Etappe hinein und heraus springt es wie bisher. */
function flightPace(dt) {
  const want = flightPaceWant(),
    was = G.sv;
  if (!was || want == PACE.bonus || was == PACE.bonus) G.sv = want;
  else G.sv += (want - G.sv) * Math.min(1, dt * PACE.ease);
  // Anlauf: Beim Beschleunigen rauscht einmal der Fahrtwind auf
  if (was && G.phase == 'waves' && was < PACE.windFrom && G.sv >= PACE.windFrom) sfx('rush');
}

/* ---------- 4. Streifschüsse ---------- */

/** Kugeln, die schon gestreift haben (jede zählt je Pilot nur einmal), und Uhr gegen Klang-Gewitter. */
const GRAZED = [new WeakSet(), new WeakSet()];
let grazeSnd = 0;

/** Gegnerkugeln, die knapp vorbeigezogen sind und sich schon wieder entfernen: Funken, Klang, etwas Resonanz. */
function flightGraze(p) {
  if (!alive(p) || p.inv > 0) return;
  for (const b of G.eb) {
    const dx = b.x - p.x,
      dy = b.y - p.y;
    if (b.dead || dx * dx + dy * dy > GRAZE.r ** 2 || dx * b.vx + dy * b.vy <= 0 || GRAZED[p.i].has(b)) continue;
    GRAZED[p.i].add(b);
    resoGain(p, GRAZE.reso);
    pfxNet('graze', p.x + dx * 0.6, p.y + dy * 0.6, p.c);
    if (tt - grazeSnd < GRAZE.gap && tt >= grazeSnd) continue;
    grazeSnd = tt;
    sfx('graze', 0, false, b.x);
  }
}

/** Funken eines Streifschusses: kurzer weißer Blitz an der Hülle, Splitter in der Pilotenfarbe. */
function flightGrazeFx(x, y, c) {
  pfxFlash(x, y, 5, '#ffffff', 0.07);
  pfxSparks(x, y, 4, c, Math.PI / 2, 0.9, 90, 260, 0.28);
}
PFX_NET.graze = flightGrazeFx;

/* ---------- 5. Credit-Ketten ---------- */

/** Eingesammelte Credits je Kette (Nummer → Anzahl), nur beim Gastgeber; laufende Nummer der Ketten. */
const COIN_GOT = new Map();
let coinRow = 0;

/**
 * Legt eine Kette aus n Credits an, der unterste auf Bildhöhe y (negativ = noch über dem Bild).
 * hug: 'wall' dicht an der Wand, die dort am weitesten vorsteht, 'spine' an einer Seite der Spaltwand,
 * sonst ein geschwungener Bogen durchs freie Feld.
 */
function flightCoins(y, { n = 8, hug } = {}) {
  const id = ++coinRow,
    mid = y - ((n - 1) * COINS.gap) / 2,
    left = wallL(mid) >= wallR(mid), // welche Wand ragt in der Mitte der Kette weiter vor?
    side = pick([-1, 1]),
    cx = R(W * 0.36, W * 0.64);
  for (let j = 0; j < n; j++) {
    const yy = y - j * COINS.gap,
      sp = hug == 'spine' ? terSpineAt(yy) : null;
    let x = cx + side * Math.sin((j / (n - 1)) * Math.PI * 1.5) * 130;
    if (hug == 'wall') x = left ? wallL(yy) + COINS.wall : W - wallR(yy) - COINS.wall;
    if (sp) x = side < 0 ? sp[0] - COINS.wall : sp[1] + COINS.wall;
    G.pk.push({ k: 'c', v: COINS.v, x, y: yy, vx: 0, vy: 0, t: 0, ch: id, cn: n });
  }
}
// Eigenständige Kette im Bauplan: { t, k: 'coins', n } (js/terrain.js)
TER_PARTS.coins = p => flightCoins(-20, p);

/** Ein Credit einer Kette ist eingesammelt (aus collect): Der letzte bringt den Zuschlag. */
function flightCoin(p, k) {
  const got = (COIN_GOT.get(k.ch) || 0) + 1;
  COIN_GOT.set(k.ch, got);
  if (got < k.cn) return;
  COIN_GOT.delete(k.ch);
  G.cash += COINS.full;
  resoGain(p, COINS.reso);
  fText(k.x, k.y - 10, 'Kette +' + COINS.full, '#ffe9a8');
  pfxNet('burst', k.x, k.y, 0.4, '#ffd25e');
  sfx('coinRow', 0, false, k.x);
}

/** Pro Bild im Flug (aus update, nach den Treffern): Streifschüsse, Ketten scrollen mit der Strecke. */
function flightTick() {
  G.players.forEach(flightGraze);
  for (const k of G.pk) {
    if (!k.ch) continue;
    k.vy = G.sv;
    // Der Herzschlag des Brutnests schiebt die Wände vor: Credits bleiben davor liegen statt darin zu verschwinden
    if (k.y > 0) k.x = clamp(k.x, wallL(k.y) + COINS.wall * 0.7, W - wallR(k.y) - COINS.wall * 0.7);
  }
}

/* ---------- 6. Optik (läuft beim Gastgeber und beim Gast) ---------- */

/** Lichtfäden je Pilot: Punkte { x, y, t } der Flügelmitte, x0 = letzte Position, rcd0 = letzte Ladezeit, ready = Aufblitzen. */
const FLIGHT_FX = [0, 1].map(() => ({ pts: [], x0: null, k: 0, rcd0: 0, ready: 0 }));
/** Lebensdauer der Fäden in Sekunden, Fahrtwind darauf, Schwenktempo für volle Helligkeit (logische Pixel je Sekunde). */
const TRAIL = { life: 0.26, wind: 300, from: 110, full: 240 };

/** Jedes Bild im Flug: Lichtfäden fortschreiben, "Rolle bereit" erkennen. */
function flightFx(dt) {
  if (!(dt > 0)) return;
  for (const p of G.players) {
    const f = FLIGHT_FX[p.i],
      vx = f.x0 === null ? 0 : (p.x - f.x0) / dt;
    f.x0 = p.x;
    // Ein Sprung über mehr als ein Rollentempo ist ein Wiedereinstieg, kein Schwenk
    const want = Math.abs(vx) > 1500 ? 0 : clamp((Math.abs(vx) - TRAIL.from) / (TRAIL.full - TRAIL.from), 0, 1);
    f.k += (want - f.k) * Math.min(1, dt * 9);
    for (const q of f.pts) {
      q.t += dt;
      q.y += TRAIL.wind * dt;
    }
    f.pts = f.pts.filter(q => q.t < TRAIL.life);
    if (alive(p) && (f.k > 0.12 || p.rl > 0)) f.pts.push({ x: p.x, y: p.y, t: 0, k: Math.max(f.k, p.rl > 0 ? 0.9 : 0) });
    if (f.rcd0 > 0 && p.rcd <= 0 && alive(p)) f.ready = 0.25;
    f.rcd0 = p.rcd;
    f.ready = Math.max(0, f.ready - dt);
  }
}

/** Zeichnet Lichtfäden an den Flügelspitzen, Nachbilder der Rolle und das Aufblitzen "Rolle bereit" (unter dem Schiff). */
function flightDrawTrail(p) {
  const f = FLIGHT_FX[p.i],
    P = f.pts;
  for (let j = 1; j < P.length; j++) {
    const a = P[j - 1],
      b = P[j];
    if (Math.abs(a.x - b.x) > 60) continue; // Lücke zwischen zwei Schwenks
    const alpha = (1 - a.t / TRAIL.life) * a.k * 0.8;
    for (const s of [-15, 15]) gxLine(lx(a.x + s), lx(a.y + 4), lx(b.x + s), lx(b.y + 4), 1, p.c, alpha, true);
  }
  if (p.rl > 0) {
    // Nachbilder: Silhouetten in Pilotenfarbe auf der Spur der letzten Bilder
    const s = shipSprites(p.i)[2];
    for (const back of [3, 6, 9]) {
      const q = P[P.length - 1 - back];
      if (q) gxImg(s.wh, lx(q.x) - (s.w >> 1), lx(q.y - TRAIL.wind * q.t) - (s.h >> 1), { tint: p.c, a: 0.42 - back * 0.035 });
    }
    gxGlow(lx(p.x), lx(p.y), 18, p.c, 0.5);
  }
  if (f.ready > 0) {
    const k = f.ready / 0.25;
    for (const s of [-8, 8]) gxGlow(lx(p.x) + s, lx(p.y) + 2, 5, '#ffffff', k * 0.8);
  }
}

/** Öffnet während der Rolle eine Gruppe, die das Schiff um seine Längsachse dreht; true = mit gxEndGroup schließen. */
function flightRollOpen(p) {
  if (!(p.rl > 0)) return false;
  const x = lx(p.x),
    y = lx(p.y),
    // weich anlaufen und auslaufen: eine volle Umdrehung
    a = terSmooth(1 - p.rl / ROLL.dur) * TAU,
    c = Math.cos(a),
    g = gxGroup({ x, y, px: x, py: y });
  g.scale.x = Math.abs(c) < 0.16 ? 0.16 * (Math.sign(c) || 1) : c; // hochkant bleibt eine schmale Kante sichtbar
  return true;
}

/** Fahrtwind: feine helle Striche, die bei hohem Scroll-Tempo nach unten ziehen (über Boden und Wänden). */
function flightDrawWind() {
  if (G.phase != 'waves' || !(G.sv > PACE.windFrom) || m7ReducedMotion()) return;
  const k = clamp((G.sv - PACE.windFrom) / (PACE.windFull - PACE.windFrom), 0, 1),
    n = 30;
  for (let j = 0; j < n; j++) {
    // Feste Bahn je Strich (goldener Schnitt verteilt gleichmäßig), Lage aus der Scrollstrecke: bei beiden Spielern gleich
    const z = 0.6 + 0.4 * ((j * 0.382) % 1),
      len = 14 + 26 * z * k,
      x = snap(((j * 0.618) % 1) * LW),
      y = snap(((j * 97.3 + SC * 2.4 * z) % (LH + 60)) - 50);
    gxRect(x, y, z > 0.85 ? 1 : 0.5, len, PAL.rim, 0.42 * k * z);
    gxRect(x, y + len - 6, z > 0.85 ? 1 : 0.5, 6, '#ffffff', 0.5 * k * z);
  }
}
