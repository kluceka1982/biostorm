/* Biostorm · Sektor Trugbild-Bastion (ab v0.4.42): Festung einer abtrünnigen Maschinen-KI, vom Schwarm übernommen.

   Wahl auf Ebene 2 der Sternenkarte (LV[11], Thema 'holo', js/core.js). Leitfrage des Sektors: Was ist echt?
   Eine Regel gilt überall (Phil soll sie ohne Text lernen können): Nur Echtes wirft einen Schatten.
   Hologramme flimmern und haben keinen Schatten; echte Wände, Gegner und der echte Boss schon.
   Inhalt wie bei den übrigen Sektoren:
   - Holo-Wände (Bauplan-Teil 'holo', HOLO_WALL): Querriegel aus mehreren Platten. Holo-Platten kann man
     durchfliegen und durchschießen, echte Platten blockieren Schiffe und Schüsse.
   - vier eigene Gegner: Spiegelschiffe (spiegeln die Bewegung eines Piloten an der Bildmitte, Spiegelhülle, nur
     beim Feuern verwundbar), Glitch-Drohnen (springen mit flackernder Vorwarnung), Projektor-Türme (werfen
     Trugbilder anderer Gegner ins Feld, ein Lichtfaden verrät sie), Scanner (Suchkegel, wer darin hängt, wird
     beschossen). Trugbilder ('decoy') zerfallen beim ersten Treffer und geben nichts.
   - Ereignis Systemabsturz: Bildfehler, Gegnerkugeln frieren ein, Holo-Wände werden im Takt kurz massiv
   - zweites Ereignis Spiegelsaal (über EV2 in js/events.js gestartet): Die Bildmitte wird zum Spiegel, jeder
     Gegner bekommt ein Trugbild auf der anderen Seite
   - Mini-Boss Spiegelwächter: steht ab v0.6.14 in einer eigenen Datei (js/prism.js, drei Phasen, Koop-Zug
     "Kreuzfeuer" auf zwei Facettenlinsen)
   - Boss Der Vielgesichtige: steht ab v0.6.27 in einer eigenen Datei (js/mirage.js, drei Phasen, Koop-Zug
     "Schattenpeilung"); hier bleiben seine Optik (drawMirageExtras), die Boss-Bühne und die Peilstrahlen.
   - Koop-Manöver im Flug (FLY_MECH.holo): Kreuzpeilung entlarvt Trugbilder und Spiegelschiffe, im Spiegelsaal
     bricht spiegelbildliches Fliegen den Spiegel (allein: genau auf der Spiegelachse fliegen)
   - Bonus-Etappe Datenstrom (BONUS_GAMES.stream, ab v0.6.29 Datenautobahn): echte Paketzüge werfen Schatten mit
     Landemarke, Fälschungen zerfallen kurz vor der Ankunft, Prüfsumme als Leitung zwischen den Schiffen
   Anbindung über SEC_EXT (js/sector.js), BOSS_EXT (js/boss.js), TER_PARTS (js/terrain.js), BOSS_SHOW/MINI_SHOW
   (js/bossshow.js), COOP_MINI (js/coop.js) und FLY_MECH (js/coopfly.js); deshalb wird diese Datei nach
   js/coopfly.js geladen. Sprites, Hintergründe und Musik: js/holoart.js, js/backgrounds.js, js/audio.js.
   Globale Namen beginnen mit holo / HOLO_ (Boss: mirage). */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  mimic: { r: 13, hp: 5, val: 13, pts: 330, drop: 0.06 },
  blink: { r: 11, hp: 4, val: 11, pts: 280, drop: 0.05 },
  projector: { r: 16, hp: 9, val: 18, pts: 450, drop: 0.1 },
  scan: { r: 13, hp: 6, val: 14, pts: 380, drop: 0.07 },
  // Trugbild: zerfällt beim ersten Treffer, keine Belohnung (holoDissolve statt killE)
  decoy: { r: 12, hp: 1, val: 0, pts: 0, drop: 0, fixedHp: true }
  // Mini-Boss Spiegelwächter: eigene Datei js/prism.js (ab v0.6.14)
});
for (const k of ['mimic', 'projector', 'scan']) ELITE_OK.add(k);

/**
 * Holo-Wände: h Höhe eines Riegels (logische Pixel), gap Mindestbreite der Lücke bei Riegeln aus dem
 * Systemabsturz, scrape Schrammschaden je Sekunde, wenn eine echte Platte ein Schiff an den unteren Rand drückt.
 * easy überschreibt Werte nur auf der Stufe Solo (holoWallCfg): Allein fehlt die Kreuzpeilung, die echte Platten
 * entlarvt, und bis v0.6.61 kostete das Schrammen dort am meisten Schild (Balance-Bot, "waves 11"). single heißt:
 * nie zwei echte Platten nebeneinander, die Umwege bleiben also kurz.
 */
const HOLO_WALL = { h: 26, gap: 140, scrape: 45, easy: { gap: 200, scrape: 25, single: true } };
const HOLO_WALL_SOLO = { ...HOLO_WALL, ...HOLO_WALL.easy };
/** Werte der Holo-Wände für die laufende Stufe (js/diff.js): Solo leichter, Koop wie gehabt. */
const holoWallCfg = () => (G.diff == 'solo' ? HOLO_WALL_SOLO : HOLO_WALL);
/**
 * Systemabsturz: Dauer, Takt (ruhig, Vorwarnung, massiv), Abstand neuer Riegel (alles in Sekunden); rowSolo ist der
 * Abstand auf der Stufe Solo.
 */
const HOLO_CRASH = { dur: 13, calm: 1.4, warn: 0.8, down: 1.5, rowT: 2.6, rowSolo: 3.3 };
/**
 * Kreuzpeilung: tilt Neigung der Peilstrahlen zur Mitte (Bogenmaß), len Reichweite, r Fangradius am
 * Kreuzungspunkt, hold so lange muss er auf einem Ziel liegen (s), expose so lange bleibt ein Spiegelschiff
 * entlarvt (s), feat so viele Entlarvungen je Sektor für das Koop-Manöver.
 */
const HOLO_CROSS = { tilt: 0.42, len: 560, r: 26, hold: 0.35, expose: 3, feat: 4 };
/** Spiegelschiff: Seitentempo (px/s), Feuertakt (s), offen vor und nach dem Schuss (s), Schadensfaktor entlarvt. */
const HOLO_MIMIC = { v: 170, cycle: 2.4, pre: 0.55, post: 0.3, dmgK: 1.5 };
/** Glitch-Drohne: Sprungtakt (s), Vorwarnung (s), Sprünge, bevor sie abzieht. */
const HOLO_BLINK = { hop: 1.25, warn: 0.42, hops: 6 };
/** Projektor-Turm: Takt der Trugbilder (s), höchstens so viele gleichzeitig. */
const HOLO_PROJ = { every: 2.6, max: 3 };
/** Scanner: Länge und halber Winkel des Kegels, Zeit im Kegel bis zur Salve, Pause danach (s). */
const HOLO_SCAN = { len: 430, half: 0.2, lock: 0.3, cd: 1.6 };
/** Spiegelsaal: so lange (s) spiegelbildlich fliegen bricht den Spiegel; Credits je zerfallenem Trugbild. */
const HOLO_MIRROR = { hold: 1.2, coin: 5, tol: 42 };
// Der Vielgesichtige (Endboss, BOSS_CFG.mirage/MIRAGE) steht ab v0.6.27 in js/mirage.js ("Schattenpeilung").

/* Farben und Material des Themas in den gemeinsamen Tabellen (Abschuss, Kapseln, Felsen, Partikel) */
KILL_COL.holo = '#ff5ad8';
CRATE_COL.holo = '#78fff0';
ROCK_KEY.holo = 'T'; // zerbrochene Statuenköpfe der Maskenträger (js/masqart.js, ab v0.5.34)
PFX_MAT.holo = { debris: SP.debrisT ? 'debrisT' : 'debrisM', smoke: '#3a2448', spark: '#78fff0', drop: null };

/* ---------- Kleine Helfer ---------- */

/** Wirkt die Trugbild-Bastion gerade (Wellen und Bosskampf, nicht in der Bonus-Etappe)? */
const holoOn = () => G && PAL.th == 'holo' && G.phase != 'bonus' && G.phase != 'clear';
/** Fortlaufende Nummer für Bezüge zwischen Gegnern (Trugbild ↔ Vorbild, Projektor ↔ Trugbild). */
const holoId = () => (G.holoN = (G.holoN || 0) + 1);
/** Kürzester Winkelabstand a − b im Bereich −π … π. */
const holoAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** Dreht Winkel a höchstens um step auf want zu. */
const holoTurn = (a, want, step) => a + clamp(holoAng(want, a), -step, step);

/**
 * Trugbild e zerfällt: Bildfehler-Funken, leises Flirren, kein Lohn. Gastgeber; die Funken gehen übers Netz.
 */
function holoDissolve(e) {
  if (e.dead) return;
  e.dead = 1;
  pfxNet('holoPop', e.x, e.y, 1);
  sfx(sfxHas('holo') ? 'holo' : 'tick');
}

/**
 * Bildfehler-Funken (beide Seiten): kleine Quadrate in Cyan und Magenta, die waagerecht wegspringen.
 * k = Stärke (1 normal, Boss mehr).
 */
function holoPopFx(x, y, k = 1) {
  for (let i = 0; i < pfxN(12 * k); i++)
    pfxAdd(PK.SPARK, x + R(-14, 14) * k, y + R(-10, 10) * k, R(-160, 160) * k, R(-30, 30), R(0.2, 0.5), {
      c: pick(['#ff5ad8', '#78fff0', '#ffffff']),
      g: 0,
      d: 3,
      s: 2
    });
  pfxRing(x, y, 30 * k, '#78fff0', 0.3);
}
PFX_NET.holoPop = holoPopFx;

/**
 * Zeichnet ein Sprite flimmernd als Hologramm: ohne Schatten, mit Scanlinien-Versatz und Farbsaum.
 * a = Grunddeckkraft. Echte Dinge zeichnet man normal mit spr(..., { sh }).
 */
function holoSpr(s, x, y, a = 0.85, fl) {
  const X = lx(x) - (s.w >> 1),
    Y = lx(y) - (s.h >> 1),
    jit = ((tt * 13 + x * 0.01) | 0) % 7 == 0 ? 1.5 : 0; // ab und zu ein kurzer Versatz
  gxImg(s.img, X + jit, Y, { a });
  gxImg(s.wh, X - 1 + jit, Y, { a: 0.12, tint: '#ff5ad8', add: true });
  gxImg(s.wh, X + 1 + jit, Y, { a: 0.12, tint: '#78fff0', add: true });
  if (fl && ((tt * 30) | 0) % 2) gxImg(s.wh, X, Y, { a: 0.5 });
}

/* ---------- Holo-Wände (Bauplan-Teil 'holo', Ereignis Systemabsturz) ---------- */

/**
 * Riegel auf Bildhöhe y anlegen. Jede Platte: [x0, x1, echt]. Mindestens eine Holo-Platte, mindestens eine echte.
 * gap = eine echte Lücke (beim Systemabsturz, wenn alle Platten massiv werden können).
 */
function holoRowAdd(y, gap) {
  const C = holoWallCfg(),
    n = gap ? 3 : pick([3, 3, 4]),
    cuts = [0];
  for (let i = 1; i < n; i++) cuts.push((W * i) / n + R(-60, 60));
  cuts.push(W);
  const segs = [];
  let real = 0,
    fake = 0;
  for (let i = 0; i < n; i++) {
    const r = Math.random() < 0.5 ? 1 : 0;
    segs.push([Math.round(cuts[i]), Math.round(cuts[i + 1]), r]);
    real += r;
    fake += 1 - r;
  }
  // Ausgleich: beide Sorten kommen vor
  if (!fake) segs[(Math.random() * n) | 0][2] = 0;
  if (!real) segs[(Math.random() * n) | 0][2] = 1;
  // Solo: neben einer echten Platte steht nie eine zweite echte
  if (C.single) for (let i = 1; i < n; i++) if (segs[i - 1][2]) segs[i][2] = 0;
  if (gap) {
    // Eine Platte wird zur Lücke (nie ganz am Rand, damit man nicht in die Wand muss)
    const j = 1 + ((Math.random() * (n - 2)) | 0),
      s = segs[j],
      mid = (s[0] + s[1]) / 2;
    segs.splice(j, 1, [s[0], mid - C.gap / 2, s[2]], [mid + C.gap / 2, s[1], 1 - s[2]]);
  }
  G.hw.push({ y, segs, sd: (Math.random() * 1000) | 0, rv: 0 });
}

/** Bauplan-Teil 'holo' (js/terrain.js, TER_PARTS): n Riegel im Abstand step über dem Bild. */
TER_PARTS.holo = p => {
  for (let i = 0; i < p.n; i++) holoRowAdd(-30 - i * p.step, 0);
};

/** Ist Platte s gerade massiv? Echte immer, Holo-Platten im massiven Takt des Systemabsturzes. */
const holoSolid = s => s[2] || holoCrashDown();
/** Läuft gerade der massive Takt des Systemabsturzes? */
const holoCrashDown = () => !!(G.ev && G.ev.k == 'crash' && G.ev.ph == 'down');

/** Liegt Punkt (x, y) mit Radius r in einer massiven Platte? Liefert [Riegel, Platte] oder null. */
function holoWallAt(x, y, r) {
  for (const w of G.hw || []) {
    if (Math.abs(y - w.y) >= HOLO_WALL.h / 2 + r) continue;
    for (const s of w.segs) if (holoSolid(s) && x > s[0] - r && x < s[1] + r) return [w, s];
  }
  return null;
}

/** Riegel scrollen mit, vergangene entfernen. */
function holoWallsUpd(dt) {
  for (const w of G.hw) {
    w.y += G.sv * dt;
    w.rv = Math.max(0, w.rv - dt);
  }
  G.hw = G.hw.filter(w => w.y < H + 40);
}

/** Schüsse in massiven Platten verschwinden (eigene mit Funken, gegnerische einfach). Vor der Bewegung in main.js. */
function holoWallShots() {
  if (!G.hw.length) return;
  for (const b of G.pb)
    if (!b.dead && holoWallAt(b.x, b.y, 2)) {
      b.dead = 1;
      clink(b);
    }
  for (const b of G.eb) if (holoWallAt(b.x, b.y, 2)) b.dead = 1;
}

/**
 * Massive Platten schieben ein Schiff hinaus (wie Stahlträger: auf dem kürzesten Weg). Hält der untere Rand
 * das Schiff fest, schrammt es (Schaden je Sekunde, wie an den Wänden).
 */
function holoWallPush(p, dt) {
  const hit = holoWallAt(p.x, p.y, 10);
  if (!hit) return;
  const [w, s] = hit,
    hh = HOLO_WALL.h / 2 + 10,
    dx = Math.min(p.x - (s[0] - 10), s[1] + 10 - p.x),
    dy = p.y - w.y;
  if (dx < hh - Math.abs(dy)) p.x = p.x - (s[0] - 10) < s[1] + 10 - p.x ? s[0] - 10 : s[1] + 10;
  else p.y = w.y + (dy < 0 ? -hh : hh);
  p.x = clamp(p.x, 14, W - 14);
  p.y = clamp(p.y, 64, H - 24);
  if (holoWallAt(p.x, p.y, 8)) hurt(p, holoWallCfg().scrape * dt, 1);
}

/**
 * Riegel zeichnen. Echte Platten: dunkles Metall mit Neonkante und Schatten. Holo-Platten: dieselbe Farbe, aber
 * durchscheinend, mit wandernden Scanlinien, ab und zu ein Versatz, kein Schatten. Im Systemabsturz flackern
 * sie in der Vorwarnung und werden im massiven Takt deckend (aber weiter ohne Schatten).
 * Liegt der Kreuzungspunkt der Peilung darauf (w.rv), zeigt sich die Wahrheit deutlich.
 */
function holoDrawWalls() {
  const ev = G.ev,
    warn = ev && ev.k == 'crash' && ev.ph == 'warn',
    down = holoCrashDown();
  for (const w of G.hw) {
    const y = lx(w.y),
      h = HOLO_WALL.h / 2,
      S = SP.holoPlate,
      F = SP.holoPlateFake;
    for (const s of w.segs) {
      const x0 = Math.max(lx(s[0]), lx(wallL(w.y)) - 2),
        x1 = Math.min(lx(s[1]), LW - lx(wallR(w.y)) + 2),
        wd = x1 - x0;
      if (wd <= 1) continue;
      if (s[2]) {
        // Echt: Schatten, deckende Platte, helle Oberkante, Neonnaht
        gxRect(x0 + 4, y - h / 2 + 6, wd, h, '#000000', 0.45);
        if (S) gxImg(S.img, x0, y - h / 2, { w: wd, h });
        else gxRect(x0, y - h / 2, wd, h, '#2a1a36');
        gxRect(x0, y - h / 2, wd, 1, '#c8a0e0', 0.8);
        for (let x = x0 + 4; x < x1 - 6; x += 10) gxRect(x, y - 0.5, 5, 1, '#ff5ad8', 0.85);
        if (w.rv > 0) gxGlowLine(x0, y, x1, y, 6, '#ffffff', 0.3 * w.rv);
        continue;
      }
      // Holo: gleiche Farben, aber flimmernd und ohne Schatten
      const flick = warn ? (((tt * 16) | 0) % 2 ? 0.95 : 0.35) : down ? 1 : 0.62 + 0.18 * Math.sin(tt * 9 + w.sd);
      const shift = !down && ((tt * 7 + w.sd) | 0) % 9 == 0 ? 1 : 0;
      if (F) gxImg(F.img, x0 + shift, y - h / 2, { w: wd, h, a: flick });
      else gxRect(x0 + shift, y - h / 2, wd, h, '#2a1a36', flick);
      gxRect(x0 + shift, y - h / 2, wd, 1, '#c8a0e0', 0.7 * flick);
      for (let x = x0 + 4; x < x1 - 6; x += 10) gxRect(x + shift, y - 0.5, 5, 1, '#ff5ad8', 0.75 * flick);
      // Wandernde Scanlinie (nur Holo)
      const sy = y - h / 2 + ((tt * 18 + w.sd) % h);
      gxRect(x0, snap(sy), wd, 0.5, '#78fff0', 0.35 * flick);
      if (w.rv > 0) {
        // Entlarvt: die Platte wird zum Gitter
        gxRect(x0, y - h / 2, wd, h, '#000000', 0.45 * w.rv);
        for (let x = x0; x < x1; x += 4) gxRect(x, y - h / 2, 0.5, h, '#78fff0', 0.6 * w.rv);
      }
    }
  }
}

/* ---------- Kreuzpeilung (Koop: beide Peilstrahlen kreuzen sich) ---------- */

/**
 * Peilstrahlen: Jedes Schiff peilt schräg nach oben zum Partner hin (Neigung HOLO_CROSS.tilt). Liefert den
 * Kreuzungspunkt { x, y } oder null (nur zu zweit, beide steuerbar, Punkt im Bild und in Reichweite).
 * Je weiter die Schiffe auseinander fliegen, desto höher liegt der Punkt; er steht über ihrer Mitte.
 */
function holoCross() {
  if (!holoOn() || G.players.length < 2 || !G.players.every(alive)) return null;
  const [a, b] = G.players,
    T = HOLO_CROSS.tilt,
    sa = b.x >= a.x ? 1 : -1, // a neigt sich zu b hin, b zu a
    da = [Math.sin(T) * sa, -Math.cos(T)],
    db = [-Math.sin(T) * sa, -Math.cos(T)],
    det = da[0] * -db[1] + db[0] * da[1];
  if (Math.abs(det) < 1e-6) return null;
  // a + t·da = b + s·db  (Cramersche Regel)
  const rx = b.x - a.x,
    ry = b.y - a.y,
    t = (rx * -db[1] + db[0] * ry) / det,
    s = (da[0] * ry - da[1] * rx) / det;
  if (t < 30 || s < 30 || t > HOLO_CROSS.len || s > HOLO_CROSS.len) return null;
  const x = a.x + da[0] * t,
    y = a.y + da[1] * t;
  return y > 10 ? { x, y } : null;
}

/**
 * Pro Bild (Wellen): Was am Kreuzungspunkt liegt, wird nach hold Sekunden entlarvt. Trugbilder zerfallen,
 * Spiegelschiffe verlieren ihre Spiegelhülle, Holo-Platten zeigen sich als Gitter. Zählt für das Manöver.
 */
function holoCrossUpd(dt) {
  const c = holoCross();
  for (const e of G.en) {
    if (e.dead || e.hid || (e.k != 'decoy' && e.k != 'mimic')) continue;
    const on = c && Math.hypot(e.x - c.x, e.y - c.y) < e.r + HOLO_CROSS.r && !(e.k == 'mimic' && e.ex > 0);
    e.pl = on ? (e.pl || 0) + dt : Math.max(0, (e.pl || 0) - dt);
    if (e.pl < HOLO_CROSS.hold) continue;
    e.pl = 0;
    if (e.k == 'decoy') holoDissolve(e);
    else holoExpose(e);
    holoCrossCount();
  }
  if (c)
    for (const w of G.hw)
      if (Math.abs(c.y - w.y) < HOLO_WALL.h) w.rv = Math.min(1, w.rv + dt * 4); // die Wahrheit zeigt sich
}

/** Eine Entlarvung durch Kreuzpeilung zählen; ab HOLO_CROSS.feat ist das Koop-Manöver geschafft. */
function holoCrossCount() {
  const F = flyState();
  if (!F) return;
  F.cross = (F.cross || 0) + 1;
  if (F.cross >= HOLO_CROSS.feat) flyFeat('cross');
}

/** Peilstrahlen und Kreuzungspunkt zeichnen (dünn und gepunktet in den Pilotenfarben, Punkt als Fadenkreuz). */
function holoDrawCross() {
  const c = holoCross();
  if (!c) return;
  for (const p of G.players) {
    const n = 24;
    for (let j = 1; j < n; j++) {
      const k = j / n;
      if ((j + ((tt * 10) | 0)) % 3) continue;
      gxRect(snap(lx(p.x + (c.x - p.x) * k)), snap(lx(p.y + (c.y - p.y) * k)), 1, 1, p.c, 0.35);
    }
  }
  // Lädt die Peilung gerade auf einem Ziel (Gegner oder Boss), zieht sich der Kreis zusammen
  const b = G.boss,
    lk = b && b.k == 'mirage' ? (b.lk || 0) / BOSS_CFG.mirage.lock : 0,
    pe = Math.max(lk, ...G.en.map(e => (e.pl || 0) / HOLO_CROSS.hold)),
    x = lx(c.x),
    y = lx(c.y),
    r = 9 - Math.min(1, pe) * 5;
  gxRing(x, y, r, r, '#ffffff', 0.45 + pe * 0.5);
  gxRect(x - 0.5, y - r - 3, 1, 3, '#ffffff', 0.6);
  gxRect(x - 0.5, y + r, 1, 3, '#ffffff', 0.6);
  gxRect(x - r - 3, y - 0.5, 3, 1, '#ffffff', 0.6);
  gxRect(x + r, y - 0.5, 3, 1, '#ffffff', 0.6);
  if (pe > 0) gxGlow(x, y, 10 + pe * 8, '#78fff0', 0.3 + pe * 0.4);
}

/* ---------- Gegner ---------- */

/** Spiegelschiff entlarvt (Kreuzpeilung oder Ladeschuss): Spiegelhülle fällt für HOLO_CROSS.expose Sekunden. */
function holoExpose(e) {
  e.ex = HOLO_CROSS.expose;
  sfx(sfxHas('glitch') ? 'glitch' : 'crack');
  pfxNet('holoPop', e.x, e.y, 0.6);
}

/**
 * Spiegelschiff: hält auf seiner Höhe und spiegelt die waagerechte Lage "seines" Piloten an der Bildmitte
 * (steht der Pilot links, fliegt es rechts). Kurz vor dem Schuss klappt die Spiegelhülle auf (verwundbar).
 */
function holoUpdMimic(e, dt, D) {
  const C = HOLO_MIMIC;
  e.t += dt;
  if (e.t > 14) e.y += 80 * dt;
  else e.y += (e.ty - e.y) * Math.min(1, dt * 1.4);
  const p = G.players[e.pi % G.players.length];
  const src = p && alive(p) ? p : target(e.x, e.y),
    want = clamp(W - src.x, 60, W - 60);
  e.x += clamp(want - e.x, -C.v * dt, C.v * dt);
  e.ft -= dt * D * 0.55;
  if (e.ft <= 0) {
    waveAim(e, 0.16, 2);
    e.ft = C.cycle;
    e.post = C.post;
  }
  e.post = Math.max(0, (e.post || 0) - dt);
  e.ex = Math.max(0, (e.ex || 0) - dt);
  // Offen: kurz vor und nach dem Schuss, oder entlarvt (dann mit Schadensfaktor)
  e.open = e.ft < C.pre || e.post > 0 || e.ex > 0 ? 1 : 0;
  e.dmgK = e.ex > 0 ? C.dmgK : 1;
  if (e.y > H + 30) e.dead = 1;
}

/** Glitch-Drohne: springt in kurzen Sätzen; die Vorwarnung flackert am Zielort, danach ein Zweierschuss. */
function holoUpdBlink(e, dt, D) {
  const C = HOLO_BLINK;
  e.t += dt;
  e.hop -= dt;
  if (e.hops >= C.hops) {
    e.y += 260 * dt;
    if (e.y > H + 30) e.dead = 1;
    return;
  }
  if (e.y < e.ty && !e.nx) e.y += 120 * dt; // Einflug
  if (e.hop <= C.warn && e.nx === undefined) {
    // Nächsten Ort wählen: oben, nicht direkt über einem Piloten
    const p = target(e.x, e.y);
    let x = clamp(e.x + R(-170, 170), 70, W - 70);
    if (Math.abs(x - p.x) < 70) x = clamp(p.x + (x < p.x ? -1 : 1) * 110, 70, W - 70);
    e.nx = x;
    e.ny = R(70, H * 0.45);
  }
  if (e.hop <= 0) {
    pfxNet('holoPop', e.x, e.y, 0.5);
    e.x = e.nx;
    e.y = e.ny;
    e.nx = e.ny = undefined;
    e.hops++;
    e.hop = C.hop / Math.min(1.6, D * 0.6);
    e.shot = 0.25;
    sfx(sfxHas('glitch') ? 'glitch' : 'warp');
  }
  if (e.shot > 0 && (e.shot -= dt) <= 0) waveAim(e, 0.14, D > 1.9 ? 2 : 1);
}

/**
 * Projektor-Turm: steht am Boden und zieht mit dem Bild. Wirft alle HOLO_PROJ.every Sekunden ein Trugbild
 * (Spiegelschiff oder Glitch-Drohne) ins Feld; ein feiner Lichtfaden verbindet es mit dem Projektor.
 */
function holoUpdProjector(e, dt, D) {
  e.t += dt;
  e.y += G.sv * dt;
  e.pt -= dt;
  const own = G.en.filter(o => o.k == 'decoy' && o.pid == e.id && !o.dead).length;
  if (e.pt <= 0 && e.y > 30 && e.y < H * 0.6) {
    e.pt = HOLO_PROJ.every;
    if (own < HOLO_PROJ.max) holoDecoy(pick(['mimic', 'blink']), clamp(e.x + R(-200, 200), 80, W - 80), R(80, 220), { pid: e.id });
  }
  e.ft -= dt * D * 0.4;
  if (e.ft <= 0) {
    e.ft = 3;
    waveAim(e, 0, 1);
  }
  e.ang = Math.atan2(target(e.x, e.y).y - e.y, target(e.x, e.y).x - e.x);
  if (e.y > H + 30) e.dead = 1;
}

/** Scanner: fliegt quer, schwenkt einen Suchkegel; wer zu lange darin hängt, wird beschossen. */
function holoUpdScan(e, dt, D) {
  const C = HOLO_SCAN;
  e.t += dt;
  e.x += e.vx * dt;
  e.y += (e.ty - e.y) * Math.min(1, dt * 2);
  e.sa = Math.PI / 2 + Math.sin(e.t * 1.3) * 0.62;
  e.cd = Math.max(0, (e.cd || 0) - dt);
  let seen = 0;
  for (const p of G.players) if (alive(p) && holoInCone(e, p.x, p.y)) seen = 1;
  e.lk = seen ? (e.lk || 0) + dt : 0;
  if (e.lk > C.lock && e.cd <= 0) {
    e.cd = C.cd / Math.min(1.4, D * 0.6);
    waveAim(e, 0.1, 3);
    sfx(sfxHas('scan') ? 'scan' : 'lock');
  }
  if ((e.vx > 0 && e.x > W + 40) || (e.vx < 0 && e.x < -40)) e.dead = 1;
}

/** Liegt (x, y) im Suchkegel des Scanners e? */
function holoInCone(e, x, y) {
  const d = Math.hypot(x - e.x, y - e.y);
  if (d > HOLO_SCAN.len || d < 8) return false;
  return Math.abs(holoAng(Math.atan2(y - e.y, x - e.x), e.sa)) < HOLO_SCAN.half;
}

/**
 * Legt ein Trugbild an: look = Art, die es nachahmt, extra = weitere Werte (pid Projektor, src Vorbild im
 * Spiegelsaal). Trugbilder schießen echte Kugeln, zerfallen aber beim ersten Treffer.
 */
function holoDecoy(look, x, y, extra = {}) {
  const e = mkE('decoy', { look, x, y, t: 0, id: holoId(), ...extra });
  if (look == 'mimic') Object.assign(e, { ty: y, ft: R(1, HOLO_MIMIC.cycle), pi: (Math.random() * 2) | 0 });
  if (look == 'blink') Object.assign(e, { ty: y, hop: R(0.6, 1.2), hops: 2 });
  if (look == 'scan') Object.assign(e, { ty: y, vx: extra.vx || 0, sa: Math.PI / 2 });
  G.en.push(e);
  pfxNet('holoPop', x, y, 0.5);
  return e;
}

/**
 * Trugbild pro Bild: Im Spiegelsaal folgt es spiegelbildlich seinem Vorbild (src), sonst verhält es sich wie
 * die nachgeahmte Art. Verschwindet sein Projektor oder Vorbild, zerfällt es.
 */
function holoUpdDecoy(e, dt, D) {
  if (e.src) {
    const s = G.en.find(o => o.id == e.src && !o.dead);
    if (!s || !(G.ev && G.ev.k == 'mirror')) return holoDissolve(e);
    e.x = W - s.x;
    e.y = s.y;
    e.open = s.open;
    e.sa = Math.PI - (s.sa || Math.PI / 2);
    e.nx = s.nx !== undefined ? W - s.nx : undefined;
    e.ny = s.ny;
    // Feuert selbst, im eigenen Takt (echte Kugeln)
    e.ft = (e.ft ?? R(1, 2.5)) - dt * D * 0.45;
    if (e.ft <= 0) {
      e.ft = 2.6;
      waveAim(e, 0, 1);
    }
    return;
  }
  if (e.pid && !G.en.some(o => o.id == e.pid && !o.dead)) return holoDissolve(e);
  if (e.look == 'mimic') holoUpdMimic(e, dt, D);
  else if (e.look == 'blink') holoUpdBlink(e, dt, D);
  else if (e.look == 'scan') holoUpdScan(e, dt, D);
  e.dmgK = 1;
}

/* ---------- Gegner zeichnen ---------- */

/** Zeichnet Art k für Gegner e; fake = Trugbild (ohne Schatten, flimmernd). */
function holoDrawKind(e, k, fake) {
  const fl = e.flash > 0,
    x = lx(e.x),
    y = lx(e.y),
    // Sprite der Maskenträger (Variante T, js/masqart.js) über nestSpr; Trugbilder flimmern ohne Schatten
    put = (s, sh) => {
      if (fake) holoSpr(s, e.x, e.y, 0.82, fl);
      else spr(s, e.x, e.y, { sh, fl });
      if (!fake) masqFx(e, x, y); // Bildfehler-Streifen nur am Echten
    };
  switch (k) {
    case 'mimic':
      put(nestSpr(e.open ? 'en_mimicOpen' : 'en_mimic'), 5);
      if (e.open) gxGlow(x, y + 3, 9, '#ff5ad8', 0.5);
      if (e.ex > 0) gxRing(x, y, 10, 10, '#ffffff', 0.4 + 0.3 * Math.sin(tt * 20));
      return;
    case 'blink':
      put(nestSpr('en_blink'), 4);
      gxGlow(x, y, 7, '#78fff0', 0.3);
      if (e.nx !== undefined && e.hops < HOLO_BLINK.hops) {
        // Vorwarnung: flackernde Pixel am Zielort
        const k2 = 1 - Math.max(0, e.hop) / HOLO_BLINK.warn;
        for (let j = 0; j < 6; j++)
          gxRect(snap(lx(e.nx) + R(-6, 6)), snap(lx(e.ny) + R(-6, 6)), 1.5, 1.5, j % 2 ? '#78fff0' : '#ff5ad8', 0.3 + k2 * 0.6);
        gxRing(lx(e.nx), lx(e.ny), 4 + k2 * 6, 4 + k2 * 6, '#78fff0', 0.3 + 0.4 * k2);
      }
      return;
    case 'projector':
      put(nestSpr('en_projector'), 4);
      gxGlow(x, y - 3, 8, '#78fff0', 0.4 + 0.2 * Math.sin(tt * 5));
      return;
    case 'scan': {
      // Suchkegel: blasse Fläche aus Linien, Kante heller; rot, sobald ein Pilot darin hängt
      const C = HOLO_SCAN,
        hot = (e.lk || 0) > 0,
        col = hot ? '#ff4a6a' : '#78fff0',
        L = lx(C.len);
      // Nur die beiden Kanten und eine wandernde Querlinie (sonst wird das Bild bei mehreren Scannern unruhig)
      for (const j of [-1, 1]) {
        const a = (e.sa || Math.PI / 2) + j * C.half;
        gxLine(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 0.5, col, hot ? 0.45 : 0.22);
      }
      const k = (tt * 0.8 + (e.id || 0) * 0.37) % 1,
        a0 = (e.sa || Math.PI / 2) - C.half,
        a1 = (e.sa || Math.PI / 2) + C.half;
      gxLine(x + Math.cos(a0) * L * k, y + Math.sin(a0) * L * k, x + Math.cos(a1) * L * k, y + Math.sin(a1) * L * k, 0.5, col, 0.3 * (1 - k));
      put(nestSpr('en_scan'), 5);
      return;
    }
  }
}

/* ---------- Ereignisse ---------- */

/**
 * Systemabsturz: Takt aus ruhig, Vorwarnung (Holo-Platten flackern, Rauschen) und massiv (Holo-Platten
 * blockieren, Gegnerkugeln frieren in der Luft ein). Alle HOLO_CRASH.rowT Sekunden ein Riegel mit echter Lücke.
 */
function holoUpdCrash(ev, dt) {
  const C = HOLO_CRASH,
    cyc = C.calm + C.warn + C.down,
    c = ev.t % cyc,
    was = ev.ph;
  ev.ph = ev.t > ev.dur - 1 ? 'calm' : c < C.calm ? 'calm' : c < C.calm + C.warn ? 'warn' : 'down';
  if (ev.ph != was) {
    if (ev.ph == 'warn') sfx(sfxHas('glitch') ? 'glitch' : 'warn');
    if (ev.ph == 'down') sfx('powerdown');
  }
  ev.rowT = (ev.rowT ?? 0.3) - dt;
  if (ev.rowT <= 0 && ev.t < ev.dur - 3) {
    ev.rowT = G.diff == 'solo' ? C.rowSolo : C.rowT;
    holoRowAdd(-20, 1);
  }
  // Eingefroren: Gegnerkugeln bewegen sich nicht (main.js bewegt sie danach, hier vorab zurück)
  if (ev.ph == 'down') for (const b of G.eb) ((b.x -= b.vx * dt), (b.y -= b.vy * dt));
}

/** Systemabsturz zeichnen: Bildfehler-Streifen, im massiven Takt eingefrorene Kugeln mit Rahmen. */
function holoDrawCrash(ev) {
  const k = evFade(ev),
    warn = ev.ph == 'warn',
    down = ev.ph == 'down';
  // Waagerechte Bildfehler: verschobene Farbbänder, je nach Takt häufiger
  const n = down ? 7 : warn ? 5 : 2;
  for (let j = 0; j < n; j++) {
    const yy = (hash(j, (tt * (down ? 3 : 8)) | 0) * LH) | 0,
      hh = 1 + hash(j + 5, (tt * 8) | 0) * 4;
    gxRect(0, yy, LW, hh, j % 2 ? '#ff5ad8' : '#78fff0', (down ? 0.12 : 0.08) * k);
  }
  if (warn && ((tt * 14) | 0) % 2) gxRect(0, 0, LW, LH, '#ffffff', 0.04 * k);
  if (down) {
    gxRect(0, 0, LW, LH, '#1a0a22', 0.18 * k);
    for (const b of G.eb) gxRing(lx(b.x), lx(b.y), 3, 3, '#78fff0', 0.5);
  }
}

/**
 * Spiegelsaal: Die Bildmitte wird zum Spiegel. Jeder Gegner der Sektorarten bekommt ein Trugbild auf der anderen
 * Seite (folgt ihm spiegelbildlich). Fliegen beide Piloten spiegelbildlich (allein: auf der Achse), bricht der
 * Spiegel: Alle Trugbilder zerfallen zu Credits, das Ereignis klingt aus.
 */
function holoUpdMirror(ev, dt) {
  const fade = evFade(ev);
  if (!ev.broke && fade > 0.5)
    for (const e of G.en) {
      if (e.dead || e.hid || e.mini || e.tw || !['mimic', 'blink', 'scan'].includes(e.k)) continue;
      if (Math.abs(e.x - W / 2) < 40 || e.y < -10) continue;
      e.id = e.id || holoId();
      e.tw = 1;
      holoDecoy(e.k, W - e.x, e.y, { src: e.id, vx: -(e.vx || 0) });
    }
  // Spiegelbildlich fliegen
  const ps = G.players.filter(alive);
  let sym = false;
  if (ps.length == 2) {
    const [a, b] = ps;
    sym = Math.abs(a.x - (W - b.x)) < HOLO_MIRROR.tol && Math.abs(a.y - b.y) < HOLO_MIRROR.tol && Math.abs(a.x - W / 2) > 60;
  } else if (ps.length == 1) sym = Math.abs(ps[0].x - W / 2) < 22;
  ev.sym = sym ? (ev.sym || 0) + dt : Math.max(0, (ev.sym || 0) - dt * 2);
  if (!ev.broke && ev.sym >= HOLO_MIRROR.hold) {
    ev.broke = 1;
    ev.t = Math.max(ev.t, ev.dur - 1.2); // klingt jetzt aus
    sfx('crack');
    pfxNet('burst', W / 2, H / 2, 1.2, '#ff5ad8');
    for (const e of G.en)
      if (e.k == 'decoy' && e.src && !e.dead) {
        G.pk.push({ k: 'c', v: HOLO_MIRROR.coin, x: e.x, y: e.y, vy: 40, vx: R(-20, 20), t: 0 });
        holoDissolve(e);
      }
    if (ps.length == 2) flyFeat('mirror');
  }
}

/** Spiegelsaal zeichnen: flimmernde Spiegelachse, Spiegelbilder der Piloten, Fortschritt der Symmetrie. */
function holoDrawMirror(ev) {
  const k = evFade(ev),
    x = LW / 2,
    s = clamp((ev.sym || 0) / HOLO_MIRROR.hold, 0, 1);
  gxGradRect('h', x - 14, 0, 28, LH, [[0, 'rgba(255,90,216,0)'], [0.5, 'rgba(255,90,216,0.18)'], [1, 'rgba(255,90,216,0)']], k);
  for (let y = 0; y < LH; y += 4) gxRect(x - 0.5 + Math.sin(y * 0.2 + tt * 6) * 0.8, y, 1, 2, '#ffd0f4', (0.35 + s * 0.5) * k);
  if (s > 0) gxGlowLine(x, 0, x, LH, 10 + s * 10, '#ffffff', 0.25 * s * k);
  // Spiegelbilder der eigenen Schiffe (blass, damit man die Symmetrie findet)
  for (const p of G.players)
    if (alive(p)) {
      const mx = lx(W - p.x),
        my = lx(p.y);
      gxRing(mx, my, 7, 7, p.c, 0.25 * k);
      gxRect(mx - 0.5, my - 0.5, 1, 1, p.c, 0.5 * k);
    }
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Wellen der Trugbild-Arten erzeugen (Einträge im Wellenskript WAVES[11], unten). */
  spawn(k, o, side, big) {
    switch (k) {
      case 'mimic':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('mimic', { x: wavePos(o), y: -30 - i * 60, ty: R(110, 200), t: 0, ft: R(1.2, 2.2), pi: i, id: holoId() }));
        return true;
      case 'blink':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('blink', { x: wavePos(o), y: -30 - i * 40, ty: R(80, 180), t: 0, hop: R(1, 1.6), hops: 0, id: holoId() }));
        return true;
      case 'projector':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('projector', { x: wavePos(o, 160, W - 160) + i * 120 - big * 60, y: -24 - i * 60, t: 0, pt: 1, ft: 2, id: holoId() }));
        return true;
      case 'scan':
        for (let i = 0; i < 1 + big; i++) {
          const dir = (side + i) % 2 ? -1 : 1;
          G.en.push(mkE('scan', { x: dir > 0 ? -30 : W + 30, y: 40, ty: R(70, 150) + i * 50, vx: dir * 85, t: R(0, 3), id: holoId() }));
        }
        return true;
    }
    return false;
  },

  /** Verhalten pro Bild. */
  upd(e, dt) {
    const D = bal().fire;
    switch (e.k) {
      case 'mimic':
        holoUpdMimic(e, dt, D);
        return true;
      case 'blink':
        holoUpdBlink(e, dt, D);
        return true;
      case 'projector':
        holoUpdProjector(e, dt, D);
        return true;
      case 'scan':
        holoUpdScan(e, dt, D);
        return true;
      case 'decoy':
        holoUpdDecoy(e, dt, D);
        return true;
    }
    return false;
  },

  /** Trugbilder zerfallen, Spiegelhülle wirft Schüsse ab (Spiegelwächter: js/prism.js). */
  hit(e, bl) {
    switch (e.k) {
      case 'decoy':
        holoDissolve(e);
        return true;
      case 'mimic':
        if (e.open) return false;
        // Geschlossen: Spiegelhülle. Ein Ladeschuss entlarvt sie (allein und zu zweit).
        if (bl.k == 'C') {
          holoExpose(e);
          return false;
        }
        clink(bl);
        return true;
    }
    return false;
  },

  /** Projektor fällt: seine Trugbilder zerfallen mit ihm. */
  kill(e) {
    if (e.k == 'projector') for (const o of G.en) if (o.k == 'decoy' && o.pid == e.id) holoDissolve(o);
  },

  /** Zeichnen der Trugbild-Gegner. */
  draw(e) {
    switch (e.k) {
      case 'mimic':
      case 'blink':
      case 'projector':
      case 'scan':
        holoDrawKind(e, e.k, false);
        return true;
      case 'decoy':
        holoDrawKind(e, e.look, true);
        return true;
    }
    return false;
  },

  /** Ereignis Systemabsturz (Wellenskript-Eintrag "event"). */
  startEvent(th) {
    if (th != 'holo') return false;
    G.ev = { k: 'crash', ext: 1, t: 0, dur: HOLO_CRASH.dur, ph: 'calm' };
    fText(W / 2, H / 2 - 60, 'Systemabsturz', '#ff5ad8');
    sfx(sfxHas('glitch') ? 'glitch' : 'powerdown');
    return true;
  },
  /** Systemabsturz und Spiegelsaal pro Bild. */
  updEvent(ev, dt) {
    if (ev.k == 'crash') {
      ev.t += dt;
      holoUpdCrash(ev, dt);
      if (ev.t > ev.dur) G.ev = null;
      return true;
    }
    if (ev.k == 'mirror') {
      ev.t += dt;
      holoUpdMirror(ev, dt);
      if (ev.t > ev.dur) {
        for (const e of G.en) if (e.k == 'decoy' && e.src) holoDissolve(e);
        G.ev = null;
      }
      return true;
    }
    return false;
  },

  /** Nach der Steuerung: Holo-Wände schieben. */
  post(p, dt) {
    if (G.hw && G.hw.length && alive(p)) holoWallPush(p, dt);
  },

  /** Pro Bild (nur Gastgeber): Riegel, Schüsse in Riegeln, Kreuzpeilung. */
  update(dt) {
    if (!G.hw) G.hw = [];
    holoWallsUpd(dt);
    holoWallShots();
    if (PAL.th == 'holo' && G.phase == 'waves') holoCrossUpd(dt);
  },
  reset() {
    G.hw = [];
    G.holoN = 0;
  },

  /** Unter den Gegnern: Lichtfäden der Projektoren zu ihren Trugbildern, Holo-Wände. */
  below() {
    if (!G.hw) return;
    for (const e of G.en) {
      if (e.k != 'decoy' || !e.pid || e.dead) continue;
      const pr = G.en.find(o => o.id == e.pid && !o.dead);
      if (!pr) continue;
      // Gestrichelter, wandernder Lichtfaden: verrät, wo das Trugbild herkommt
      for (let j = 0; j < 14; j++) {
        const k = (j / 14 + tt * 0.6) % 1;
        gxRect(snap(lx(pr.x + (e.x - pr.x) * k)), snap(lx(pr.y + (e.y - pr.y) * k)), 1, 1, '#78fff0', 0.3);
      }
    }
    holoDrawWalls();
  },

  /** Über allem: Ereignisse, Peilstrahlen. */
  above() {
    const ev = G.ev;
    if (ev && ev.k == 'crash') holoDrawCrash(ev);
    if (ev && ev.k == 'mirror') holoDrawMirror(ev);
    if (PAL.th == 'holo' && G.players) holoDrawCross();
  }
});

/* Zweites Ereignis der Trugbild-Bastion (Start über startEvent2 in js/events.js) */
EV2.holo = { k: 'mirror', name: 'Spiegelsaal', col: '#ff5ad8', sfx: sfxHas('holo') ? 'holo' : 'tick' };

/* ---------- Koop-Manöver im Flug (js/coopfly.js) ---------- */

FLY_MECH.holo = ['cross', 'mirror'];
FLY_ALL.push('cross', 'mirror');


/* ---------- Optik des Vielgesichtigen (ab v0.5.9, nur Zeichnen, ändert keinen Zustand) ----------
   Alles hängt nur an der Uhr und am Bosszustand, nie am einzelnen Körper: Kopien und echter Körper sehen so
   immer gleich aus (sonst verriete die Optik den echten). Im Schattenlauf wird nichts davon gezeichnet. */

/**
 * Ausdrücke der schwebenden Masken: Augen (Höhe in Spielpixeln), Mund ('wail' klagender Bogen, 'scream' offenes
 * Loch, 'none' stumm) und tear = dunkle Tränenspuren unter den Augen.
 */
const MIRAGE_MOODS = [
  { eye: 1.4, mouth: 'wail', tear: 1 },
  { eye: 2.4, mouth: 'scream', tear: 0 },
  { eye: 2, mouth: 'none', tear: 1 }
];
/** Waagerechte Bänder des Leibs (Spielpixel ab Oberkante, Höhe), die bei einem Bildfehler verrutschen. */
const MIRAGE_SLICES = [
  [22, 6],
  [46, 4],
  [68, 8]
];

/**
 * Masken, Scanlinie und Bildfehler um einen Körper (x, y Mitte in Spielpixeln). open = Auge offen (verwundbar):
 * dann starren die Masken alle zum Gesicht und leuchten heller.
 */
function drawMirageExtras(b, x, y, open) {
  const S = SP.mirBody;
  // Bildfehler: etwa alle 1,6 s für einen Augenblick verrutschen Bänder des Leibs, mit Farbsaum
  const g = (tt * 0.62) % 1;
  if (g < 0.05 || (b.rage && g > 0.5 && g < 0.54)) {
    MIRAGE_SLICES.forEach(([sy, sh], i) => {
      const dx = (i % 2 ? 1 : -1) * (2 + i * 1.5);
      gxImg(S.img, x - S.w / 2 + dx, y - S.h / 2 + sy, { frame: [0, sy, S.w, sh], a: 0.9 });
      gxImg(S.wh, x - S.w / 2 + dx + 1.5, y - S.h / 2 + sy, { frame: [0, sy, S.w, sh], a: 0.35, tint: '#78fff0', add: true });
    });
  }
  // Scanlinie: ein heller Streifen läuft durch den Leib hinab, dahinter ein schwacher Nachzieher
  const sl = (tt * 0.7) % 1,
    sy = y - S.h / 2 + sl * S.h;
  gxRect(x - S.w * 0.32, sy, S.w * 0.64, 1, '#ffffff', 0.25);
  gxRect(x - S.w * 0.32, sy - 3, S.w * 0.64, 1, '#ff5ad8', 0.15);
  // Schwebende Masken: fünf Gesichter kreisen schräg über dem Kopf, wechseln stotternd den Ausdruck
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + tt * 0.5,
      mx = x + Math.cos(a) * 50,
      my = y - 40 + Math.sin(a) * 10,
      near = Math.sin(a) > 0, // vorne: größer und heller
      sz = near ? 1.15 : 0.85,
      flick = ((tt * 9 + i * 5) | 0) % 13 == 0, // kurzes Aussetzen
      mood = MIRAGE_MOODS[(Math.floor(tt * 0.8 + i * 0.6) + i) % 3];
    if (flick) continue;
    drawMirageMask(mx, my, sz, near ? 0.75 : 0.45, mood, open, x, y + 6);
  }
}

/**
 * Eine schwebende Holo-Maske bei (mx, my): ovales Gesicht mit leeren Augen und einem Mund je Ausdruck.
 * fx, fy = Blickziel, wenn das Auge offen liegt (die Masken starren dann alle darauf).
 */
function drawMirageMask(mx, my, sz, a, mood, open, fx, fy) {
  const w = 5 * sz,
    h = 6.5 * sz,
    face = open ? '#f3ecfa' : '#cdc2de'; // Porzellan wie die Masken der Maskenträger (js/masqart.js)
  // Gesicht aus Kreisen (oval), mit dunkler Fuge und cyanfarbenem Saum
  gxCircle(mx, my, h + 0.8, '#2e1a48', a);
  gxCircle(mx, my - h * 0.2, w, face, a);
  gxCircle(mx, my + h * 0.25, w * 0.8, face, a);
  gxRect(mx - w, my - h * 0.2, 1, h * 0.5, '#78fff0', a * 0.7); // Saum links
  // Augen: leere, dunkle Höhlen, beim Schreien weit aufgerissen; offen blicken sie zur Mitte
  const look = open ? Math.sign(fx - mx) * 0.6 : 0,
    eh = mood.eye * sz;
  for (const s of [-1, 1]) {
    const ex = mx + s * w * 0.45 - 0.75 + look;
    gxRect(ex, my - h * 0.25 - eh / 2, 1.5, eh, '#0a0614', a);
    if (mood.tear) gxRect(ex + 0.25, my - h * 0.25 + eh / 2, 1, h * 0.45, '#4a2a6a', a); // Tränenspur
  }
  // Mund: klagend als Bogen nach unten, schreiend als offenes Loch, sonst stumm
  if (mood.mouth == 'scream') gxCircle(mx, my + h * 0.42, 1.4 * sz, '#0a0614', a);
  else if (mood.mouth == 'wail')
    for (let k = -1; k <= 1; k++) gxRect(mx + k * 1.2 - 0.5, my + h * 0.4 + (k == 0 ? 0 : 0.9), 1.2, 1, '#0a0614', a);
  gxGlow(mx, my, 8 * sz, open ? '#78fff0' : '#ff5ad8', 0.18 * a);
}

/* ---------- Boss-Bühne (js/bossshow.js) ---------- */

BOSS_SHOW.mirage = {
  sub: 'Das Echo der Maschine',
  col: '#ff5ad8',
  hot: '#e8fbff',
  size: 70,
  die: 'glitch',
  aura: (b, x, y, s) => holoAura(b, x, y, s),
  amb: (b, chance) => {
    // Bildfehler-Pixel springen von allen Körpern (nicht nur vom echten)
    const list = b.cp ? b.cp.filter(c => !c.gone) : [b];
    if (chance(6)) {
      const c = pick(list);
      pfxAdd(PK.SPARK, c.x + R(-60, 60), c.y + R(-40, 40), R(-120, 120), 0, 0.25, { c: pick(['#ff5ad8', '#78fff0']), g: 0, d: 3, s: 2 });
    }
  }
};

/**
 * Aura des Vielgesichtigen: Hologitter-Ringe, die nach außen laufen, und Scanlinien. Im geteilten Zustand
 * gleich stark um jeden Körper, damit sie den echten nicht verrät.
 */
function holoAura(b, x, y, s) {
  const list = b.ph == 'split' && b.cp ? b.cp.filter(c => !c.gone).map(c => [lx(c.x), lx(c.y)]) : [[x, y]];
  for (const [cx, cy] of list) {
    for (let i = 0; i < 3; i++) {
      const k = (tt * 0.5 + i / 3) % 1;
      gxRing(cx, cy, s * (0.8 + k * 0.9), s * (0.8 + k * 0.9) * 0.55, i % 2 ? '#78fff0' : '#ff5ad8', 0.25 * (1 - k));
    }
    const sy = cy - s + ((tt * 30) % (s * 2));
    gxRect(cx - s, snap(sy), s * 2, 0.5, '#78fff0', 0.25);
  }
}

/* ---------- Bonus-Etappe Datenstrom (ab v0.6.29 "Datenautobahn") ----------
   Datenpakete fliegen aus der Tiefe auf eine Datenautobahn mit fünf Fahrspuren. Echte Pakete kommen als kurze
   Paketzüge auf einer Spur und werfen einen großen, kräftigen Schatten mit Landemarke (Signal-System, js/bonus.js);
   Fälschungen werfen keinen Schatten, flimmern und zerfallen kurz vor der Ankunft sichtbar: Erst dann zeigt ein
   roter Zackenschatten, wo ihre Splitter einschlagen (Treffer = trudeln).
   Prüfsumme: Zwischen den Schiffen liegt eine Leitung aus zwei Hälften. Jedes gefangene Paket in der eigenen Farbe
   füllt die eigene Hälfte für STREAM.hold Sekunden; sind beide voll, schließt sich die Prüfsumme (Zuschlag). Zu zweit
   tragen die Paketzüge abwechselnd die Pilotenfarben, allein füllt man die Leitung mit zwei eigenen Paketen.
   Mode 7: Die Kamera rollt beim Spurwechsel mit (cam). Ohne Waffen. */

/** Werte des Datenstroms (Balance hier, Messung mit node tools/balance.mjs bonus stream). */
const STREAM = {
  dur: 50, // Dauer der Etappe (s)
  lanes: [160, 320, 480, 640, 800], // Mitten der fünf Fahrspuren (logisches x)
  fly: [2.4, 1.9], // Flugzeit eines Pakets aus der Tiefe am Anfang / am Ende (s)
  train: [3, 4], // Pakete je Zug (min, max)
  pause: [1.1, 0.8], // Pause zwischen dem letzten Paket eines Zugs und dem ersten des nächsten (s, Spurwechsel)
  step: 0.42, // zeitlicher Abstand der Pakete in einem Zug (s)
  dy: 62, // Abstand der Pakete eines Zugs auf der Spur (logische Pixel, der Zug läuft nach oben)
  reach: 200, // Spuren höchstens so weit seitlich vom Piloten; mit 100 nach vorn bleibt das erste Paket unter
  //             Tempo 190 × (kürzeste Flugzeit − 0,6 s) ≈ 247 logische Pixel (Regel: Ziele erreichbar)
  fakeT: [1.1, 0.6], // Abstand zwischen zwei Fälschungen am Anfang / am Ende (s)
  aim: 0.4, // Anteil der Fälschungen, die auf einen Piloten zielen
  cut: 0.35, // Anteil der Fälschungen, die neben die Spur eines kommenden Zugs fallen (zwischen zwei Paketen)
  decay: 0.74, // ab dieser Nähe (0 bis 1) zerfällt eine Fälschung sichtbar und zeigt ihren Zackenschatten
  catchR: 32, // Fangradius eines echten Pakets
  fakeR: 28, // Trefferradius der zerfallenden Fälschung
  clear: 70, // Fälschung landet nie so nah an einem echten Paket, das ungefähr gleichzeitig ankommt
  val: 6, // Credits je echtem Paket
  chk: 10, // Zuschlag je geschlossener Prüfsumme (zwei Pakete)
  hold: 3.2, // so lange bleibt eine gefüllte Hälfte der Leitung voll (s)
  roll: 0.09 // stärkste Rollbewegung der Kamera beim Spurwechsel (Bogenmaß)
};
/** Linear zwischen Anfangs- und Endwert eines Paars [a, b] nach Fortschritt k (0 bis 1). */
const streamLerp = (ab, k) => ab[0] + (ab[1] - ab[0]) * k;
/** Rollen der Kamera: nur Optik, je Rechner geglättet (nicht im Schnappschuss). */
const STREAM_CAM = { x: null, roll: 0, t: 0 };

/**
 * Neuer Paketzug für Pilot who (-1 = allein, gold): auf der Spur nahe dem Piloten oder einer Nachbarspur, das erste
 * Paket in Reichweite, die weiteren laufen die Spur hinauf. Gestaffelt über z > BONUS_Z (erscheinen nacheinander).
 */
function streamTrain(bo, v, who) {
  const live = G.players.filter(alive),
    me = Math.max(0, who),
    tail = bo.tail[me],
    // Ausgangspunkt: Ende des letzten Zugs dieses Piloten, wenn der noch läuft (dort ist er gleich), sonst das Schiff
    p = tail && tail.t > bo.t ? tail : (who >= 0 ? G.players[who] : null) || pick(live) || { x: W / 2, y: H - 110 },
    // Spuren in Reichweite, nicht die gleiche wie der letzte Zug dieses Piloten (Abwechslung)
    near = STREAM.lanes.map((x, i) => i).filter(i => Math.abs(STREAM.lanes[i] - p.x) < STREAM.reach && i != bo.lastLane[me]),
    lane = near.length ? pick(near) : STREAM.lanes.reduce((b, x, i) => (Math.abs(x - p.x) < Math.abs(STREAM.lanes[b] - p.x) ? i : b), 0),
    n = Math.round(R(STREAM.train[0], STREAM.train[1] + 0.49)),
    x = STREAM.lanes[lane],
    // Erstes Paket etwas vor dem Piloten, der Zug läuft von dort die Spur hinauf (braucht Platz nach oben)
    y0 = clamp(p.y - R(30, 100), 150 + (n - 1) * STREAM.dy, H - 50);
  bo.lastLane[me] = lane;
  // Wo und wann der Zug endet (Etappenzeit der Ankunft des letzten Pakets), Grundlage für den nächsten Zug
  bo.tail[me] = { x, y: y0 - (n - 1) * STREAM.dy, t: bo.t + BONUS_Z / v + (n - 1) * STREAM.step };
  for (let j = 0; j < n; j++) {
    bo.it.push({ k: 'real', x, y: y0 - j * STREAM.dy, z: BONUS_Z + v * STREAM.step * j, v, a: R(0, TAU), who, ln: lane });
    bo.max += STREAM.val + STREAM.chk / 2; // jedes Paket ist eine halbe Prüfsumme wert
  }
  bonusCue(true);
  return n;
}

/**
 * Neue Fälschung: oft auf einen Piloten gezielt, aber nie auf ein echtes Paket, das ungefähr gleichzeitig ankommt
 * (sonst müsste man zwischen Fang und Treffer wählen). Findet sich in sechs Versuchen kein Platz, fällt sie aus.
 */
function streamFake(bo, v) {
  const live = G.players.filter(alive),
    tLand = BONUS_Z / v;
  for (let k = 0; k < 6; k++) {
    const roll = Math.random(),
      aim = live.length && roll < STREAM.aim ? pick(live) : null,
      // Neben die Spur eines kommenden Zugs: zwingt zum genauen Fliegen zwischen zwei Paketen
      lane = roll >= STREAM.aim && roll < STREAM.aim + STREAM.cut ? pick(bo.it.filter(o => o.k == 'real')) : null,
      side = Math.random() < 0.5 ? -1 : 1,
      x = aim ? clamp(aim.x + R(-40, 40), 60, W - 60) : lane ? lane.x + side * R(36, 50) : pick(STREAM.lanes) + R(-30, 30),
      y = aim ? clamp(aim.y + R(-40, 30), 150, H - 40) : lane ? lane.y + R(-30, 30) : R(170, H - 40),
      blocked = bo.it.some(o => o.k == 'real' && Math.abs(o.z / o.v - tLand) < 0.8 && Math.hypot(o.x - x, o.y - y) < STREAM.clear);
    if (blocked) continue;
    bo.it.push({ k: 'fake', x, y, z: BONUS_Z, v, a: R(0, TAU) });
    return;
  }
}

/** Ein echtes Paket wurde von Pilot p gefangen: Credits, Leitung füllen, Prüfsumme schließen. */
function streamCatch(bo, o, p) {
  bonusGain(STREAM.val, o.x, o.y - 16, o.who >= 0 ? bonusPilotCol(o.who) : BONUS_GOLD);
  sfx('coin');
  pfxNet('holoPop', o.x, o.y, 0.35);
  const two = G.n > 1;
  if (two) {
    if (o.who != p.i) return; // Paket des Partners: nur Credits, die Leitung bleibt, wie sie ist
    bo.ln[p.i] = STREAM.hold;
  } else if (bo.ln[0] > 0) bo.ln[1] = STREAM.hold;
  else bo.ln[0] = STREAM.hold;
  if (bo.ln[0] > 0 && bo.ln[1] > 0) {
    // Prüfsumme geschlossen: Zuschlag in der Mitte der Leitung, Leitung leert sich mit einem Lichtstoß
    const ends = streamEnds(),
      mx = (ends[0].x + ends[1].x) / 2,
      my = (ends[0].y + ends[1].y) / 2;
    bonusGain(STREAM.chk, mx, my - 26, '#ffffff');
    sfx('glow');
    pfxNet('holoPop', mx, my, 0.8);
    bo.ln = [0, 0];
    bo.fl = 0.6;
  }
}

/**
 * Enden der Leitung in logischen Koordinaten: zu zweit die beiden Schiffe, allein zwei kurze Stummel links und rechts
 * vom eigenen Schiff (dann wirkt die Leitung wie ein Joch, das sich mit zwei Paketen füllt).
 */
function streamEnds() {
  const a = G.players[0],
    b = G.n > 1 ? G.players[1] : null;
  if (b && alive(a) && alive(b)) return [{ x: a.x, y: a.y + 6 }, { x: b.x, y: b.y + 6 }];
  const p = alive(a) ? a : b || a;
  return [{ x: p.x - 30, y: p.y + 14 }, { x: p.x + 30, y: p.y + 14 }];
}

/**
 * Zeichnet die Leitung der Prüfsumme (vorne, über den Schiffen): Grundlinie schwach, jede gefüllte Hälfte leuchtet
 * von ihrem Ende zur Mitte in der Farbe ihres Piloten und wird kürzer, je näher ihr Ablauf rückt. Beim Schließen
 * läuft ein weißer Lichtstoß über die ganze Leitung. Keine Kästen: nur Linien und Punkte.
 */
function streamDrawLink(bo, ends = streamEnds(), fill = bo.ln, flash = bo.fl || 0) {
  const [A, B] = ends,
    two = G.n > 1,
    col = i => (two ? bonusPilotCol(i) : BONUS_GOLD),
    ax = lx(A.x),
    ay = lx(A.y),
    bx = lx(B.x),
    by = lx(B.y),
    mx = (ax + bx) / 2,
    my = (ay + by) / 2;
  gxLine(ax, ay, bx, by, 1, '#78fff0', two ? 0.18 : 0.3);
  // Datenpunkte laufen über die leere Leitung zur Mitte (zeigt, dass beide Hälften zusammengehören)
  for (let j = 0; j < 4; j++) {
    const k = (tt * 0.8 + j / 4) % 1;
    gxRect(snap(ax + (mx - ax) * k), snap(ay + (my - ay) * k), 1, 1, col(0), 0.35);
    gxRect(snap(bx + (mx - bx) * k), snap(by + (my - by) * k), 1, 1, col(1), 0.35);
  }
  [[ax, ay], [bx, by]].forEach(([ex, ey], i) => {
    const f = clamp(fill[i] / STREAM.hold, 0, 1);
    if (f > 0) {
      const tx = ex + (mx - ex) * f,
        ty = ey + (my - ey) * f;
      gxLine(ex, ey, tx, ty, 2, col(i), 0.9);
      gxGlow(tx, ty, 6, col(i), 0.5);
    }
    gxCircle(ex, ey, 1.5, col(i), f > 0 ? 1 : 0.5); // Anschluss am Schiff
  });
  // Mitte: kleine Raute, die beim Schließen weiß aufblitzt
  const m = flash > 0 ? 1 : 0.5;
  for (let j = 0; j < 3; j++) gxRect(snap(mx) - j, snap(my) - 2 + j, 1 + j * 2, 1, flash > 0 ? '#ffffff' : '#78fff0', m);
  for (let j = 0; j < 2; j++) gxRect(snap(mx) - j, snap(my) + 2 - j, 1 + j * 2, 1, flash > 0 ? '#ffffff' : '#78fff0', m);
  if (flash > 0) {
    gxLine(ax, ay, bx, by, 2, '#ffffff', flash / 0.6);
    gxGlow(mx, my, 14 + (0.6 - flash) * 30, '#ffffff', flash);
  }
}

/**
 * Fahrspuren der Datenautobahn auf der Spielebene: zwischen den Spuren feine Leitlinien mit Datenstrichen, die nach
 * unten laufen (Fahrtwind), außen magentafarbene Randlinien. Oben schwächer, weil dort der Dunst der Tiefe liegt.
 */
function streamDrawLanes(bo) {
  const scroll = (bo.t * 220) % 40,
    top = 120;
  for (let i = 0; i <= STREAM.lanes.length; i++) {
    const outer = i == 0 || i == STREAM.lanes.length,
      X = snap(lx(i == 0 ? STREAM.lanes[0] - 80 : STREAM.lanes[i - 1] + 80)),
      col = outer ? '#ff5ad8' : '#78fff0';
    gxRect(X, lx(top), 1, lx(H - top), col, outer ? 0.3 : 0.16); // durchgehende Leitlinie
    for (let y = top - 40 + scroll; y < H; y += 40) {
      const k = clamp((y - top) / (H - top), 0, 1);
      if (y + 16 > top) gxRect(X, lx(Math.max(y, top)), 1, lx(16), outer ? '#ffffff' : col, (outer ? 0.35 : 0.55) * (0.3 + 0.7 * k));
    }
  }
  // Spuren mit anfliegendem echtem Paket glimmen schwach in seiner Farbe (wohin der Zug kommt)
  for (const o of bo.it) {
    if (o.k != 'real' || o.z >= BONUS_Z) continue;
    const near = 1 - o.z / BONUS_Z;
    gxRect(lx(o.x - 70), lx(130), lx(140), lx(H - 130), o.who >= 0 ? bonusPilotCol(o.who) : BONUS_GOLD, 0.025 * near);
  }
}

BONUS_GAMES.stream = {
  name: 'Datenstrom',
  fire: false,
  dur: STREAM.dur,
  // Medaillen (v0.6.29): Messbot (tools/balance.mjs bonus stream) Ø 77 % solo und zu zweit (je 75–79 %) = Silber
  medal: [0.45, 0.68, 0.86],
  tilt: 0.55,
  /** Mode-7-Kamera: rollt beim Spurwechsel in die Flugrichtung (Mittel der Schiffe, geglättet, nur Optik). */
  cam(bo) {
    const live = G.players.filter(alive),
      x = live.length ? live.reduce((s, p) => s + p.x, 0) / live.length : W / 2,
      dt = clamp(tt - STREAM_CAM.t, 0, 0.1);
    if (STREAM_CAM.x == null || dt <= 0) STREAM_CAM.x = x;
    const vx = dt > 0 ? (x - STREAM_CAM.x) / dt : 0,
      target = clamp(-vx / 190, -1, 1) * STREAM.roll;
    STREAM_CAM.roll += (target - STREAM_CAM.roll) * Math.min(1, dt * 4);
    STREAM_CAM.x = x;
    STREAM_CAM.t = tt;
    return { rot: STREAM_CAM.roll, zoom: 1 + (bo.fl || 0) * 0.06 }; // Prüfsumme: kurzer Ruck nach vorn
  },
  /**
   * Vorführbild: allein fliegt der Geist einen Paketzug die Spur hinauf und lässt die Fälschung mit Zackenschatten
   * links liegen; zu zweit nimmt jeder Geist das Paket seiner Farbe, gleichzeitig (Prüfsumme).
   */
  demo(two) {
    const y0 = H - 110,
      fake = { x: STREAM.lanes[2], y: H - 200, r: STREAM.fakeR, at: 0.5, k: 'shadow' };
    if (!two) {
      const L = STREAM.lanes[3];
      return {
        paths: [[[W / 2, y0], [L, H - 190], [L, H - 252]]],
        good: [
          { x: L, y: H - 190, r: STREAM.catchR, at: 0.72, k: 'mark' },
          { x: L, y: H - 252, r: STREAM.catchR, at: 1, k: 'mark' }
        ],
        bad: [fake]
      };
    }
    return {
      paths: [
        [[W / 2 - 60, y0], [STREAM.lanes[1], H - 220]],
        [[W / 2 + 60, y0], [STREAM.lanes[3], H - 220]]
      ],
      good: [
        { x: STREAM.lanes[1], y: H - 220, r: STREAM.catchR, at: 1, k: 'mark', who: 0 },
        { x: STREAM.lanes[3], y: H - 220, r: STREAM.catchR, at: 1, k: 'mark', who: 1 }
      ],
      bad: [fake]
    };
  },
  start(bo) {
    bo.trT = 0.2; // erster Zug gleich nach dem Vorführbild
    bo.tail = [null, null]; // Ende des letzten Zugs je Pilot (x, y, Ankunftszeit), nur beim Gastgeber gebraucht
    bo.fkT = 1.2;
    bo.turn = 0; // zu zweit: wessen Farbe der nächste Zug trägt
    bo.lastLane = [-1, -1];
    bo.ln = [0, 0]; // Restzeit der beiden Hälften der Leitung (Prüfsumme)
    bo.fl = 0; // Lichtstoß beim Schließen der Prüfsumme
  },
  update(bo, dt) {
    const prog = bonusProgress(bo),
      v = BONUS_Z / streamLerp(STREAM.fly, prog),
      two = G.n > 1;
    bo.fl = Math.max(0, bo.fl - dt);
    bo.ln = bo.ln.map(h => Math.max(0, h - dt));
    if (bonusSpawning(bo)) {
      if ((bo.trT -= dt) <= 0) {
        // Zu zweit kommen die Züge im Wechsel der Pilotenfarben, so lässt sich die Prüfsumme planen. Der nächste
        // Zug folgt, wenn der letzte durch ist, plus Pause für den Spurwechsel (zu zweit hat jeder doppelt so lange)
        let who = -1;
        if (two) {
          who = bo.turn;
          bo.turn = 1 - bo.turn;
          if (!alive(G.players[who])) who = 1 - who;
        }
        const n = streamTrain(bo, v, who);
        bo.trT = ((n - 1) * STREAM.step + streamLerp(STREAM.pause, prog)) * (two ? 0.55 : 1);
      }
      if ((bo.fkT -= dt) <= 0) {
        bo.fkT = streamLerp(STREAM.fakeT, prog);
        streamFake(bo, v);
      }
    }
    for (const o of bo.it) {
      o.z -= o.v * dt;
      o.a += dt * 3;
      if (o.k == 'fake' && !o.cue && 1 - o.z / BONUS_Z > STREAM.decay) {
        o.cue = 1; // Zerfall beginnt: Warnton, ab jetzt steht der Zackenschatten
        bonusCue(false);
      }
      if (o.z > 4) continue;
      o.dead = 1;
      if (o.k == 'fake') {
        // Die Splitter der Fälschung schlagen ein
        pfxNet('holoPop', o.x, o.y, 0.6);
        for (const p of G.players) if (alive(p) && !(p.stun > 0) && Math.hypot(p.x - o.x, p.y - o.y) < STREAM.fakeR) bonusHit(p);
        continue;
      }
      // Echtes Paket: wer in der Landemarke steht, fängt es (bei zwei Schiffen bevorzugt der Besitzer, sonst der Nächste)
      const inside = G.players.filter(q => alive(q) && !(q.stun > 0) && Math.hypot(q.x - o.x, q.y - o.y) < STREAM.catchR);
      if (!inside.length) continue;
      const p = inside.find(q => q.i == o.who) || inside.sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y))[0];
      streamCatch(bo, o, p);
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    if (!front) {
      // Datentunnel: Rahmen laufen aus der Tiefe auf die Ebene zu
      for (let i = 0; i < 6; i++) {
        const z = BONUS_Z * (1 - ((bo.t * 0.6 + i / 6) % 1)),
          a = bonusProj(40, 80, z),
          c = bonusProj(W - 40, H - 10, z),
          k = 1 - z / BONUS_Z;
        gxRing(lx((a.x + c.x) / 2), lx((a.y + c.y) / 2), lx((c.x - a.x) / 2), lx((c.y - a.y) / 2), i % 2 ? '#ff5ad8' : '#78fff0', 0.08 + k * 0.2);
      }
      streamDrawLanes(bo);
      // Signal-System: Kettenlinie je Paketzug, Fallfaden, kräftiger Schatten und Landemarke nur bei echten Paketen
      const reals = bo.it.filter(o => o.k == 'real');
      for (const ln of new Set(reals.map(o => o.ln))) bonusChainLine(reals.filter(o => o.ln == ln), '#78fff0', STREAM.dy * 1.5);
      for (const o of bo.it) {
        if (o.z >= BONUS_Z) continue; // noch nicht erschienen (gestaffelter Zug)
        const near = 1 - o.z / BONUS_Z;
        if (o.k == 'real') {
          const col = o.who >= 0 ? bonusPilotCol(o.who) : BONUS_GOLD;
          // Sektorregel: Nur Echtes wirft einen Schatten, hier groß und kräftig
          gxCircle(lx(o.x), lx(o.y), lx(STREAM.catchR) * (0.45 + 0.55 * near), '#000000', 0.3 + 0.45 * near);
          bonusThread(o.x, o.y, o.z, col);
          bonusMark(o.x, o.y, STREAM.catchR, near, col);
        } else if (near > STREAM.decay) {
          // Fälschung im Zerfall: roter Zackenschatten, wo ihre Splitter einschlagen
          bonusShadow(o.x, o.y, STREAM.fakeR, (near - STREAM.decay) / (1 - STREAM.decay));
        }
      }
      // Vorführbild zu zweit: die Leitung zwischen den Geistern füllt sich, wenn beide ihr Paket haben
      const u = bonusDemoU(bo);
      if (u >= 0 && G.n > 1) {
        const d = BONUS_GAMES.stream.demo(true),
          q = d.paths.map(pts => bonusPathAt(pts, u)),
          f = clamp((u - 0.8) / 0.15, 0, 1) * STREAM.hold; // beide Hälften füllen sich, wenn die Geister ankommen
        streamDrawLink(bo, q, [f, f], u > 0.95 ? 0.6 : 0);
      }
    } else if (!bo.end && bonusDemoU(bo) < 0) streamDrawLink(bo);
    for (const o of bo.it) {
      if (o.z >= BONUS_Z || front != o.z < 25) continue;
      const near = 1 - o.z / BONUS_Z,
        S = o.k == 'real' ? SP.holoPacket : SP.holoPacketFake,
        pr = bonusProj(o.x, o.y, o.z),
        size = 34 * pr.s;
      if (!S) continue;
      const X = lx(pr.x),
        Y = lx(pr.y);
      if (o.k == 'real') {
        gxImg(S.img, X - size / 2, Y - size / 2, { w: size, h: size });
        continue;
      }
      // Fälschung: flimmert; im Zerfall bricht sie in vier Splitter, die auseinandertreiben und verblassen
      if (near <= STREAM.decay) {
        const a = 0.55 + 0.3 * Math.sin(tt * 20 + o.a);
        gxImg(S.img, X - size / 2 + (((tt * 9) | 0) % 5 == 0 ? 1.5 : 0), Y - size / 2, { w: size, h: size, a });
        continue;
      }
      const k = (near - STREAM.decay) / (1 - STREAM.decay),
        h = size / 2;
      for (let j = 0; j < 4; j++) {
        const ang = o.a + (j * TAU) / 4,
          off = k * size * 0.6;
        gxImg(S.img, X - h / 2 + Math.cos(ang) * off, Y - h / 2 + Math.sin(ang) * off, { w: h, h, a: 0.8 - k * 0.4, tint: j % 2 ? '#ff5ad8' : '#ff4a5a' });
      }
      if (((tt * 14) | 0) % 2) gxRect(X - size / 2, snap(Y + R(-h, h)), size, 0.5, '#ff5ad8', 0.7); // Bildfehler-Zeile
    }
  }
};

/* ---------- Wellenskript und Bauplan der Trugbild-Bastion (LV 11) ---------- */

// Sektor 12 · Trugbild-Bastion (Wahl auf Ebene 2): Spiegelschiffe, Glitch-Drohnen, Projektor-Türme werfen Trugbilder,
// Scanner suchen mit Kegeln. Neontrümmer (rocks), Datenkapseln (crates), Laserschranken (laser). Spiegelsaal bei
// Sekunde 40, Mini-Boss Spiegelwächter, danach Ereignis Systemabsturz.
WAVES[11] = [
  '2 mimic m', '5 spores twin', '8 rocks', '11 blink l', '14 projector', '17 scan', '20 mimic twin', '23 darts m',
  '26 laser', '29 blink r', '32 projector', '35 crates', '37 scan big', '40 event2', '41 mimic m', '44 blink twin',
  '47 scan', '50 mimic twin', '53 jelly m', '56 projector big', '59 blink twin', '63 rocks big', '67 darts twin',
  // Atempause, dann Mini-Boss
  '78 mini',
  '84 event', '87 blink twin', '90 mimic m big', '93 projector', '96 scan twin', '99 darts twin', '102 laser',
  '105 mimic twin', '108 blink m big', '111 split twin', '114 projector big', '117 scan', '120 mimic m',
  '123 blink twin', '126 jelly twin', '129 projector', '132 darts m big'
];
/**
 * Allein kleinere Wellen in der zweiten Hälfte. Die Laserschranke bei 102 entfällt: Sie lag im Slalom, und wer dort
 * hinter einem Zahn wartete, konnte ihr allein kaum ausweichen.
 */
WAVES_SOLO[11] = {
  '99 darts twin': '99 darts m',
  '102 laser': null,
  '105 mimic twin': '105 mimic m',
  '108 blink m big': '108 blink m',
  '111 split twin': '111 split m',
  '132 darts m big': '132 darts m'
};
// Bauplan: Holo-Riegel gleich zu Beginn, Doppelgang mit Schranken, ein langer Holo-Parcours, zum Schluss Zähne
BAU[11] = [
  { t: 6, k: 'holo', n: 4, step: 230 },
  { t: 19, k: 'coins', n: 8 },
  { t: 28, k: 'spine', len: 820, hw: 56, items: [{ at: 90, k: 'coins', hug: 'spine', n: 7 }, { at: 400, k: 'gate', lane: 0 }, { at: 400, k: 'gate', lane: 1 }] },
  { t: 50, k: 'coins', n: 8 },
  { t: 58, k: 'holo', n: 5, step: 200 },
  { t: 102, k: 'slalom', len: 860, step: 310, depth: 0.46, items: [{ at: 40, k: 'coins', hug: 'wall', n: 5 }, { at: 350, k: 'coins', hug: 'wall', n: 5 }] },
  { t: 119, k: 'coins', n: 7 },
  { t: 122, k: 'holo', n: 3, step: 240 }
];

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Gefahr für den Bot an (x, y): echte Holo-Platten (im Systemabsturz auch die Holo-Platten), Suchkegel der
 * Scanner (Gefahren des Vielgesichtigen meldet js/mirage.js selbst). Der Bot kennt die Wahrheit; Menschen lernen sie am Schatten.
 */
function holoBotDanger(x, y) {
  if (!G || PAL.th != 'holo') return 0;
  let d = 0;
  const ev = G.ev,
    crash = ev && ev.k == 'crash' && ev.ph != 'calm';
  for (const w of G.hw || []) {
    const ahead = w.y + G.sv * 0.4; // wo der Riegel gleich ist
    if (y < w.y - HOLO_WALL.h - 20 || y > ahead + HOLO_WALL.h + 20) continue;
    for (const s of w.segs) if ((s[2] || crash) && x > s[0] - 22 && x < s[1] + 22) d += 4e5;
  }
  for (const e of G.en) if (e.k == 'scan' && !e.dead && holoInCone(e, x, y)) d += 2e4;
  return d;
}
