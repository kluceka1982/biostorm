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
   - Mini-Boss Spiegelwächter: großer Wächter mit drehbarem Spiegelschild, der Schüsse zurückwirft. Koop-Zug
     "Kreuzfeuer": zwei Treffer von beiden Piloten aus zwei Winkeln zugleich zerspringen den Schild.
   - Boss Der Vielgesichtige: teilt sich in drei Körper, nur der echte wirft einen Schatten. Koop "Kreuzpeilung":
     Die Peilstrahlen beider Schiffe kreuzen sich; liegt der Kreuzungspunkt auf dem echten Körper, ist er entlarvt.
     Allein entlarvt ein Ladeschuss. Keine Text-Hinweise: Schatten, Flimmern, Leuchten, Klänge.
   - Koop-Manöver im Flug (FLY_MECH.holo): Kreuzpeilung entlarvt Trugbilder und Spiegelschiffe, im Spiegelsaal
     bricht spiegelbildliches Fliegen den Spiegel (allein: genau auf der Spiegelachse fliegen)
   - Bonus-Etappe Datenstrom (BONUS_GAMES.stream): echte Datenpakete werfen Schatten, Fälschungen nicht
   Anbindung über SEC_EXT (js/sector.js), BOSS_EXT (js/boss.js), TER_PARTS (js/terrain.js), BOSS_SHOW/MINI_SHOW
   (js/bossshow.js), COOP_MINI (js/coop.js) und FLY_MECH (js/coopfly.js); deshalb wird diese Datei nach
   js/coopfly.js geladen. Sprites, Hintergründe und Musik: js/holoart.js, js/backgrounds.js, js/audio.js.
   Globale Namen beginnen mit holo / HOLO_ (Boss: mirage, Mini-Boss: prism). */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  mimic: { r: 13, hp: 5, val: 13, pts: 330, drop: 0.06 },
  blink: { r: 11, hp: 4, val: 11, pts: 280, drop: 0.05 },
  projector: { r: 16, hp: 9, val: 18, pts: 450, drop: 0.1 },
  scan: { r: 13, hp: 6, val: 14, pts: 380, drop: 0.07 },
  // Trugbild: zerfällt beim ersten Treffer, keine Belohnung (holoDissolve statt killE)
  decoy: { r: 12, hp: 1, val: 0, pts: 0, drop: 0, fixedHp: true },
  // Mini-Boss Spiegelwächter: Leib gut 50 Spielpixel, mit Schild und Beinen bis gut 80
  prism: { r: 46, hp: 70, val: 120, pts: 3000, drop: 1 }
});
for (const k of ['mimic', 'projector', 'scan']) ELITE_OK.add(k);

/**
 * Holo-Wände: h Höhe eines Riegels (logische Pixel), gap Mindestbreite der Lücke bei Riegeln aus dem
 * Systemabsturz, scrape Schrammschaden je Sekunde, wenn eine echte Platte ein Schiff an den unteren Rand drückt.
 */
const HOLO_WALL = { h: 26, gap: 140, scrape: 45 };
/** Systemabsturz: Dauer, Takt (ruhig, Vorwarnung, massiv), Abstand neuer Riegel (alles in Sekunden). */
const HOLO_CRASH = { dur: 13, calm: 1.4, warn: 0.8, down: 1.5, rowT: 2.6 };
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

/**
 * Spiegelwächter (Mini-Boss): turn Schwenk des Schilds (rad/s, allein langsamer), arc halber Winkel des Schilds,
 * pair Zeitfenster für zwei Treffer aus zwei Winkeln (s), angle so weit müssen die Treffpunkte auseinander liegen
 * (Bogenmaß um den Leib), crack so lange bleibt der Schild nach dem Kreuzfeuer zersprungen, dmg Schadensfaktor
 * dann; crackSolo nach einem Ladeschuss allein (ohne Faktor). ref Abstand zwischen zwei zurückgeworfenen Schüssen.
 */
const COOP_PRISM = { turn: 1.7, turnSolo: 0.75, arc: 0.9, pair: 0.3, angle: 1.0, crack: 3, dmg: 1.4, crackSolo: 2.4, ref: 0.11, shieldR: 40 };
COOP_MINI.prism = COOP_PRISM; // Koop-Züge der Mini-Bosse (js/coop.js): Abzeichen "Eingeschworen" zählt ihn mit
COOP_KINDS.push('prism');

/**
 * Der Vielgesichtige: oneTime gesammelt (unverwundbar, greift an), splitTime geteilt (solo × tw), spread Abstand
 * der drei Körper, shuffle so oft tauschen sie die Plätze (Wut: shuffleRage), feed Treffer, bis eine Kopie
 * überlädt und einen Ring wirft, reveal/revealK entlarvt durch Kreuzpeilung (s, Schadensfaktor), revealSolo/
 * revealSoloK durch einen Ladeschuss, lock so lange muss der Kreuzungspunkt auf einem Körper liegen (s),
 * bars Scanbalken: Tempo, Lückenbreite, Schaden.
 */
BOSS_CFG.mirage = {
  restY: 150,
  sway: 140,
  hp: 300,
  soloHp: 0.7,
  bodyR: 50,
  eyeR: 26,
  oneTime: 3.5,
  splitTime: 8,
  spread: 290,
  shuffle: 2.8,
  shuffleRage: 2,
  flick: 0.35, // Dauer des Platztauschs (alle Körper flimmern, nichts trifft)
  feed: 6,
  reveal: 4.5,
  revealK: 1.8,
  revealSolo: 3,
  revealSoloK: 1.25,
  lock: 0.5,
  barV: 150,
  barGap: 170,
  barDmg: 24,
  barWarn: 0.7
};

/* Farben und Material des Themas in den gemeinsamen Tabellen (Abschuss, Kapseln, Felsen, Partikel) */
KILL_COL.holo = '#ff5ad8';
CRATE_COL.holo = '#78fff0';
ROCK_KEY.holo = 'T'; // zerbrochene Statuenköpfe der Maskenträger (js/masqart.js, ab v0.5.33)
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
  const n = gap ? 3 : pick([3, 3, 4]),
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
  if (gap) {
    // Eine Platte wird zur Lücke (nie ganz am Rand, damit man nicht in die Wand muss)
    const j = 1 + ((Math.random() * (n - 2)) | 0),
      s = segs[j],
      mid = (s[0] + s[1]) / 2;
    segs.splice(j, 1, [s[0], mid - HOLO_WALL.gap / 2, s[2]], [mid + HOLO_WALL.gap / 2, s[1], 1 - s[2]]);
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
  if (holoWallAt(p.x, p.y, 8)) hurt(p, HOLO_WALL.scrape * dt, 1);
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
    ev.rowT = C.rowT;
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

/* ---------- Mini-Boss Spiegelwächter ---------- */

/** Mitte des Schilds (logische Koordinaten) vor dem Leib, in Blickrichtung fa. */
const prismShield = e => [e.x + Math.cos(e.fa) * COOP_PRISM.shieldR, e.y + Math.sin(e.fa) * COOP_PRISM.shieldR];

/**
 * Spiegelwächter: pendelt oben, sein Spiegelschild schwenkt zu seinem Ziel (wechselt alle 4,5 s den Piloten).
 * Was den Schild trifft, fliegt zurück. Treffer am Leib (am Schild vorbei) zählen zu zweit nur gedämpft (COOP_OLD).
 * Zersprungen (e.crack) liegt der Leib offen. Alle 2,8 s ein Prismenfächer, alle 10 s zwei Glitch-Drohnen.
 */
function holoUpdPrism(e, dt) {
  const C = COOP_PRISM,
    duo = coopDuo();
  e.t += dt;
  e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
  e.x = W / 2 + 190 * Math.sin(e.t * 0.42);
  if ((e.lockT -= dt) <= 0) {
    e.lockT = 4.5;
    e.lock = ((e.lock || 0) + 1) % G.players.length;
  }
  const p = G.players[e.lock || 0] && alive(G.players[e.lock || 0]) ? G.players[e.lock || 0] : target(e.x, e.y);
  if (!(e.crack > 0)) e.fa = holoTurn(e.fa, Math.atan2(p.y - e.y, p.x - e.x), (duo ? C.turn : C.turnSolo) * dt);
  e.refT = Math.max(0, (e.refT || 0) - dt);
  e.hits = e.hits || [
    [0, 0],
    [0, 0]
  ];
  for (const h of e.hits) h[0] = Math.max(0, h[0] - dt);
  if (e.crack > 0) {
    e.crack -= dt;
    if (e.crack <= 0) {
      sfx('lock');
      pfxNet('holoPop', ...prismShield(e), 1);
    }
  }
  // Schaden: zersprungen nach Kreuzfeuer stark, nach Ladeschuss normal, sonst am Schild vorbei (zu zweit gedämpft)
  e.dmgK = e.crack > 0 ? (e.ccoop ? C.dmg : 1) : coopBase();
  if ((e.fanT -= dt) <= 0) {
    e.fanT = 2.8 / Math.min(1.5, bal().fire * 0.6);
    if (!(e.crack > 0)) {
      const [sx, sy] = prismShield(e);
      if (G.eb.length + 5 <= waveShotCap() + 6) for (let j = -2; j <= 2; j++) eShot(sx, sy, e.fa + j * 0.17, ebs() * 0.85);
      sfx('laser');
    }
  }
  if ((e.callT -= dt) <= 0) {
    e.callT = 10;
    for (const s of [-1, 1]) G.en.push(mkE('blink', { x: W / 2 + s * 280, y: -30, ty: R(90, 160), t: 0, hop: 1.4, hops: 2 }));
  }
}

/**
 * Treffer am Spiegelwächter. Rückgabe wie SEC_EXT.hit: true = Schuss verbraucht (zurückgeworfen), false = Schaden.
 * Der Trefferpunkt auf dem Leib bestimmt den Winkel; Treffer beider Piloten innerhalb von pair Sekunden, deren
 * Winkel mindestens angle auseinander liegen, sprengen den Schild ("Kreuzfeuer", Koop-Zug).
 */
function holoHitPrism(e, bl) {
  const C = COOP_PRISM;
  if (e.crack > 0) return false;
  const a = Math.atan2(bl.y - e.y, bl.x - e.x),
    by = coopShooter(bl),
    onShield = Math.abs(holoAng(a, e.fa)) < C.arc;
  // Treffpunkt merken und Kreuzfeuer prüfen (beide Piloten, zwei Winkel, kurz nacheinander)
  if (by >= 0 && by < 2) {
    e.hits[by] = [C.pair, a];
    const o = e.hits[1 - by];
    if (coopDuo() && o[0] > 0 && Math.abs(holoAng(a, o[1])) > C.angle) {
      e.crack = C.crack;
      e.ccoop = 1;
      o[0] = e.hits[by][0] = 0;
      coopMark(e);
      sfx('crack');
      pfxNet('holoPop', ...prismShield(e), 1.6);
      pfxNet('burst', e.x, e.y, 1, '#ff5ad8');
      return onShield ? true : false;
    }
  }
  if (!onShield) return false; // am Schild vorbei: Leib getroffen (Faktor e.dmgK)
  // Allein: ein Ladeschuss lässt den Schild zerspringen (ohne Schadensfaktor)
  if (bl.k == 'C' && !coopDuo()) {
    e.crack = C.crackSolo;
    e.ccoop = 0;
    sfx('crack');
    pfxNet('holoPop', ...prismShield(e), 1.2);
    return true;
  }
  // Spiegel: zurück zum Schützen (gestreut, mit kleiner Pause, damit Dauerfeuer keine Wand aus Kugeln macht)
  if (e.refT <= 0 && G.eb.length < waveShotCap() + 8) {
    e.refT = C.ref;
    const sh = bl.o && alive(bl.o) ? bl.o : target(bl.x, bl.y);
    eShot(bl.x, bl.y, Math.atan2(sh.y - bl.y, sh.x - bl.x) + R(-0.12, 0.12), ebs() * 0.8);
  }
  pfxNet('clink', bl.x, bl.y);
  return true;
}

/** Spiegelwächter zeichnen: Leib, Schild (gedreht in Blickrichtung) oder Scherben, Kreuzfeuer-Zeichen. */
function holoDrawPrism(e) {
  const C = COOP_PRISM,
    fl = e.flash > 0,
    x = lx(e.x),
    y = lx(e.y);
  spr(nestSpr('en_prism'), e.x, e.y, { sh: 8, fl }); // Maskenträger-Variante T (js/masqart.js)
  // Augenkranz: glüht stärker, wenn der Schild offen ist
  gxGlow(x, y - 2, 14, '#ff5ad8', e.crack > 0 ? 0.7 + 0.2 * Math.sin(tt * 12) : 0.3);
  const [sx, sy] = prismShield(e),
    X = lx(sx),
    Y = lx(sy),
    S = SP.en_prismShield;
  if (e.crack > 0) {
    // Zersprungen: Scherben treiben um den Leib
    for (let j = 0; j < 8; j++) {
      const a = e.fa + (j - 3.5) * 0.3 + Math.sin(tt * 2 + j) * 0.1,
        r = 21 + Math.sin(tt * 3 + j * 2) * 3;
      gxRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r), 2, 2, j % 2 ? '#e8d8ff' : '#ff5ad8', 0.6);
    }
    return;
  }
  if (S) {
    gxGroup({ x: X, y: Y, px: X, py: Y, rot: e.fa - Math.PI / 2 });
    gxImg(S.img, X - S.w / 2, Y - S.h / 2);
    gxEndGroup();
  }
  // Glanz wandert über den Schild; zu zweit zeigt ein Bogen, wie weit der Schild reicht
  const g = Math.sin(tt * 2.2) * 0.8;
  gxGlow(X + Math.cos(e.fa + Math.PI / 2) * g * 10, Y + Math.sin(e.fa + Math.PI / 2) * g * 10, 6, '#ffffff', 0.35);
  // Treffer eines Piloten wartet auf den Partner: kurzer Lichtbogen am Trefferpunkt
  for (let i = 0; i < 2; i++) {
    const h = e.hits && e.hits[i];
    if (!h || !(h[0] > 0)) continue;
    const k = h[0] / C.pair,
      r = lx(e.r) - 1;
    for (let j = -2; j <= 2; j++) {
      const a = h[1] + j * 0.08;
      gxRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r), 1.5, 1.5, G.players[i] ? G.players[i].c : '#ffffff', k);
    }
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
      case 'prism':
        holoUpdPrism(e, dt);
        return true;
    }
    return false;
  },

  /** Trugbilder zerfallen, Spiegelhülle wirft Schüsse ab, Spiegelwächter. */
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
      case 'prism':
        return holoHitPrism(e, bl);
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
      case 'prism':
        holoDrawPrism(e);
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

  /** Mini-Boss Spiegelwächter. */
  mini(th) {
    if (th != 'holo') return false;
    G.en.push(mkE('prism', { x: W / 2, y: -70, ty: 150, t: 0, fa: Math.PI / 2, lock: 0, lockT: 4.5, fanT: 2.5, callT: 8, mini: 1 }));
    return true;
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


/* ---------- Boss Der Vielgesichtige ---------- */

/**
 * Lage der drei Körper: Plätze links, Mitte, rechts um die schwankende Mitte. b.cp[j] = { s Platz, real,
 * gone (zerstörte Kopie), feed (Treffer), x, y }. Der echte Körper bestimmt b.x/b.y (Schatten, Bühne).
 */
function mirageSlotX(b, s) {
  const C = BOSS_CFG.mirage;
  return W / 2 + (s - 1) * C.spread + Math.sin(b.t * 0.5) * (W / 2 - C.spread - 90) * 0.6;
}

/** Körper j in seine Lage bringen (weich, damit Teilen und Platztausch als Flug sichtbar sind). */
function mirageMove(b, c, tx, ty, dt, k = 6) {
  c.x += (tx - c.x) * Math.min(1, dt * k);
  c.y += (ty - c.y) * Math.min(1, dt * k);
}

/** Teilen: drei Körper, der echte auf einem zufälligen Platz, die Plätze gemischt. */
function mirageSplit(b) {
  const real = (Math.random() * 3) | 0;
  b.cp = [0, 1, 2].map(j => ({ s: j, real: j == real ? 1 : 0, gone: 0, feed: 0, x: b.x, y: b.y }));
  b.ph = 'split';
  b.pt = BOSS_CFG.mirage.splitTime * b.tw;
  b.sh = BOSS_CFG.mirage.shuffle;
  b.lk = 0;
  sfx(sfxHas('glitch') ? 'glitch' : 'phase');
  pfxNet('holoPop', b.x, b.y, 2);
}

/** Platztausch: Alle flimmern kurz (nichts trifft), danach steht der echte woanders. */
function mirageShuffle(b) {
  const free = [0, 1, 2].sort(() => Math.random() - 0.5);
  b.cp.forEach((c, j) => (c.s = free[j]));
  b.fk = BOSS_CFG.mirage.flick;
  b.lk = 0;
  sfx(sfxHas('glitch') ? 'glitch' : 'warp');
}

/** Entlarvt: Kopien zerfallen, der echte steht still und nimmt mehr Schaden. coop = durch Kreuzpeilung. */
function mirageReveal(b, coop) {
  const C = BOSS_CFG.mirage;
  b.rev = coop ? C.reveal : C.revealSolo * b.tw;
  b.revK = coop ? C.revealK : C.revealSoloK;
  for (const c of b.cp) if (!c.real && !c.gone) ((c.gone = 1), pfxNet('holoPop', c.x, c.y, 1.4));
  b.pt = Math.max(b.pt, b.rev);
  addShake(4);
  sfx('crack');
  pfxNet('burst', b.x, b.y, 1.2, '#78fff0');
  if (coop) badgeGet('crosslock');
}

BOSS_EXT.mirage = {
  /** Anlegen: gesammelt, ein Körper. */
  mk(b) {
    const C = BOSS_CFG.mirage;
    b.hp = b.max = C.hp * b.hk;
    b.r = C.bodyR;
    b.ph = 'one'; // 'one' gesammelt, 'split' geteilt, 'merge' fließt zusammen
    b.pt = C.oneTime;
    b.cp = null;
    b.rev = 0; // Restzeit entlarvt
    b.revK = 1;
    b.fk = 0; // Restzeit des Platztauschs
    b.lk = 0; // Kreuzpeilung auf einem Körper (s)
    b.lkJ = -1;
    b.bars = []; // Scanbalken { y, gx, t, hit: [0, 0] }
    b.fire = 0; // Takt der Schüsse im geteilten Zustand
  },

  /** Pro Bild: Phasenwechsel, Bewegung der Körper, Kreuzpeilung, Angriffe. */
  upd(b, dt) {
    const C = BOSS_CFG.mirage;
    b.pt -= dt;
    if (b.ph == 'one') {
      b.x = W / 2 + C.sway * Math.sin(b.t * 0.45);
      if (b.pt <= 0) mirageSplit(b);
    } else if (b.ph == 'split') {
      b.fk = Math.max(0, b.fk - dt);
      if (b.rev > 0) b.rev -= dt;
      else if ((b.sh -= dt) <= 0) {
        b.sh = b.rage ? C.shuffleRage : C.shuffle;
        mirageShuffle(b);
      }
      for (const c of b.cp) mirageMove(b, c, mirageSlotX(b, c.s), C.restY + (c.s == 1 ? -10 : 14), dt, b.fk > 0 ? 9 : 4);
      const real = b.cp.find(c => c.real);
      b.x = real.x;
      b.y = real.y;
      mirageCross(b, dt);
      if (b.pt <= 0 && !(b.rev > 0)) {
        b.ph = 'merge';
        b.pt = 0.7;
        sfx(sfxHas('glitch') ? 'glitch' : 'phase');
      }
    } else if (b.ph == 'merge') {
      // Kopien fließen in den echten Körper zurück
      for (const c of b.cp) mirageMove(b, c, b.x, b.y, dt, 7);
      if (b.pt <= 0) {
        b.ph = 'one';
        b.pt = C.oneTime;
        b.cp = null;
        b.rev = 0;
      }
    }
    checkRage(b);
    if (b.rev > 0) gauge(b, b.rev); // schmaler Balken: so lange liegt er offen
    else if (b.ph == 'split') gauge(b, Math.max(0, b.pt));
    mirageAttacks(b, dt);
  },

  /** Treffer: Nur der echte Körper im geteilten Zustand, und dort nur das Auge. Kopien schlucken und laden auf. */
  hit(b, bl) {
    const C = BOSS_CFG.mirage;
    if (b.ph != 'split' || b.fk > 0) {
      // Gesammelt, beim Zusammenfließen und beim Platztausch: Gesichtsplatten sind zu
      const list = b.ph == 'one' ? [b] : b.cp.filter(c => !c.gone);
      if (list.some(c => (bl.x - c.x) ** 2 + (bl.y - c.y) ** 2 < (C.bodyR + 2) ** 2)) {
        clink(bl);
        return 1;
      }
      return 0;
    }
    for (const c of b.cp) {
      if (c.gone) continue;
      const d2 = (bl.x - c.x) ** 2 + (bl.y - c.y) ** 2;
      if (c.real) {
        if ((bl.x - c.x) ** 2 + (bl.y - c.y - 6) ** 2 < C.eyeR ** 2) {
          if (bl.k == 'C' && !(b.rev > 0)) mirageReveal(b, false);
          b.hp -= bl.d * (b.rev > 0 ? b.revK : 1);
          b.flash = 0.05;
          sfx('hit');
          pfxNet('bhit', bl.x, bl.y);
          if (b.hp <= 0) bossDie(b, bl.o);
          return 1;
        }
        if (inShotLane(bl, c.x, c.y + 6, C.eyeR)) return 0; // Schusskanal zum Auge
        if (d2 < (C.bodyR + 2) ** 2) {
          if (bl.k == 'C' && !(b.rev > 0)) mirageReveal(b, false);
          clink(bl);
          return 1;
        }
        continue;
      }
      if (d2 >= (C.bodyR + 2) ** 2) continue;
      // Kopie: Der Ladeschuss zerschlägt sie, sonst lädt sie sich auf und wirft bei feed einen Ring
      if (bl.k == 'C') {
        c.gone = 1;
        pfxNet('holoPop', c.x, c.y, 1.4);
        sfx('crack');
        return 1;
      }
      c.feed++;
      c.fl = 0.08;
      pfxNet('holoPop', bl.x, bl.y, 0.3);
      if (c.feed >= C.feed) {
        c.feed = 0;
        ring(c.x, c.y, b.rage ? 12 : 10, ebs() * 0.8, R(0, 1));
        sfx(sfxHas('glitch') ? 'glitch' : 'laser');
      }
      return 1;
    }
    return 0;
  },

  /** Ziel für Suchsporen und den Balance-Bot: das Auge des echten Körpers, solange es offen ist. */
  targets(b, t) {
    if (b.ph == 'split' && !(b.fk > 0)) t.push({ x: b.x, y: b.y });
  },

  /** Berührung: jeder Körper ist massiv (auch Kopien sind Licht, aber ihr Kern brennt). */
  touch(b, p, hit) {
    if (b.ph == 'one' || !b.cp) return hit(b.x, b.y, BOSS_CFG.mirage.bodyR - 8);
    return b.cp.some(c => !c.gone && hit(c.x, c.y, BOSS_CFG.mirage.bodyR - 8));
  },

  /** Abgang: Ton stottert in Bildfehlern (die Bildfehler selbst zeichnet js/bossshow.js, Todesart 'glitch'). */
  death(b, dt) {
    // Die Kopien erlöschen sofort; nur der echte Körper zerfällt in Bildfehler
    if (b.cp)
      for (const c of b.cp)
        if (!c.real && !c.gone) {
          c.gone = 1;
          pfxNet('holoPop', c.x, c.y, 1.4);
        }
    b.bars = [];
    if (Math.random() < dt * (3 + bossShowDieA(b) * 10)) sfx(sfxHas('glitch') ? 'glitch' : 'tick');
    return false;
  },

  /** Zeichnen: alle Körper gleich (auch das Leuchten), nur im Schattenlauf der Boss-Bühne allein der echte. */
  draw(b) {
    const C = BOSS_CFG.mirage,
      fl = b.flash > 0 || rageBlink(b),
      shadow = BSHOW.pass, // Schattenlauf der Boss-Bühne: Nur das Echte wirft einen Schatten
      open = b.ph == 'split' && !(b.fk > 0),
      list = b.ph == 'one' || !b.cp ? [{ x: b.x, y: b.y, real: 1 }] : b.cp.filter(c => !c.gone);
    for (const c of list) {
      if (shadow && !c.real) continue;
      const x = lx(c.x),
        y = lx(c.y),
        jit = b.fk > 0 ? Math.round(R(-6, 6)) * 2 : 0; // Platztausch: Bild springt waagerecht
      if (!shadow && !c.real) {
        // Kopien bekommen dasselbe Leuchten, das die Boss-Bühne dem echten gibt (siehe bossShowDrawBoss)
        const beat = Math.pow(Math.max(0, Math.sin(tt * (b.rage ? 5.5 : 3.2))), 6);
        gxGlow(x, y, lx(70) * (1.3 + beat * 0.3), '#ff5ad8', 0.12 + beat * 0.14);
        if (b.rage) gxHeat(x, y - 10, 70, 0.8);
      }
      if (b.fk > 0 && !shadow) {
        // Farbsaum beim Platztausch
        const S = SP.mirBody;
        gxImg(S.wh, x - S.w / 2 - 3 + lx(jit), y - S.h / 2, { a: 0.3, tint: '#ff5ad8', add: true });
        gxImg(S.wh, x - S.w / 2 + 3 + lx(jit), y - S.h / 2, { a: 0.3, tint: '#78fff0', add: true });
      }
      spr(SP.mirBody, c.x + jit, c.y, { fl: fl || c.fl > 0 });
      spr(open ? SP.mirEye : SP.mirMask, c.x + jit, c.y + 6, { fl });
      if (shadow) continue;
      drawMirageExtras(b, x + lx(jit), y, open);
      if (c.feed > 0) gxGlow(x, y + 3, 10 + c.feed * 3, '#ff5ad8', 0.15 + c.feed * 0.08);
      if (c.real && b.rev > 0) {
        // Entlarvt: weißer Umriss und kaltes Leuchten am Auge
        gxRing(x, y, lx(C.bodyR) + 2, lx(C.bodyR) + 2, '#ffffff', 0.5 + 0.3 * Math.sin(tt * 14));
        gxGlow(x, y + 3, 18, '#78fff0', 0.6);
      }
    }
    if (shadow) return;
    // Kopien beim Zusammenfließen: Lichtfäden zur Mitte
    if (b.ph == 'merge' && b.cp) for (const c of b.cp) gxGlowLine(lx(c.x), lx(c.y), lx(b.x), lx(b.y), 3, '#ff5ad8', 0.4);
    for (const bar of b.bars) mirageDrawBar(bar);
  }
};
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

// Kopien flackern nach einem Treffer kurz (c.fl): Zeit läuft hier ab, nicht im Zeichnen
SEC_EXT.push({
  update(dt) {
    const b = G.boss;
    if (b && b.k == 'mirage' && b.cp) for (const c of b.cp) c.fl = Math.max(0, (c.fl || 0) - dt);
  }
});

/**
 * Kreuzpeilung auf den Körpern: Liegt der Kreuzungspunkt lock Sekunden auf demselben Körper, ist der echte
 * entlarvt bzw. eine Kopie zerfällt.
 */
function mirageCross(b, dt) {
  const C = BOSS_CFG.mirage,
    c = holoCross();
  let j = -1;
  if (c && !(b.fk > 0) && !(b.rev > 0))
    j = b.cp.findIndex(q => !q.gone && Math.hypot(q.x - c.x, q.y - c.y) < C.bodyR + 6);
  if (j >= 0 && j == b.lkJ) b.lk += dt;
  else b.lk = 0;
  b.lkJ = j;
  if (j < 0 || b.lk < C.lock) return;
  b.lk = 0;
  const q = b.cp[j];
  if (q.real) mirageReveal(b, true);
  else {
    q.gone = 1;
    pfxNet('holoPop', q.x, q.y, 1.4);
    sfx('crack');
  }
}

/**
 * Angriffe: gesammelt Gesichterfächer, Scanbalken (waagerechte Linie mit Lücke, wandert nach unten) und
 * Pixelregen; geteilt feuern alle Körper abwechselnd gezielt (auch die Kopien, mit echten Kugeln).
 */
function mirageAttacks(b, dt) {
  const C = BOSS_CFG.mirage;
  // Scanbalken fortschreiben: erst Vorwarnung, dann Abstieg; wer außerhalb der Lücke darin hängt, wird getroffen
  for (const bar of b.bars) {
    bar.t += dt;
    if (bar.t < C.barWarn) continue;
    bar.y += C.barV * dt;
    G.players.forEach((p, i) => {
      if (!alive(p) || bar.hit[i] || Math.abs(p.y - bar.y) > 8 || Math.abs(p.x - bar.gx) < C.barGap / 2) return;
      bar.hit[i] = 1;
      hurt(p, C.barDmg);
    });
  }
  b.bars = b.bars.filter(bar => bar.y < H + 20);
  if (b.ph == 'split') {
    if (b.fk > 0) return;
    b.fire -= dt;
    if (b.fire <= 0) {
      b.fire = (b.rage ? 0.6 : 0.85) / Math.min(1.6, G.D);
      const live = b.cp.filter(c => !c.gone),
        c = pick(live),
        p = target(c.x, c.y),
        a = Math.atan2(p.y - c.y, p.x - c.x);
      for (const s of [-0.12, 0.12]) eShot(c.x, c.y + 20, a + s, ebs() * 0.85);
    }
    return;
  }
  if (b.ph != 'one') return;
  b.atk -= dt;
  if (b.atk > 0) return;
  b.atk = (1.6 / Math.min(1.6, G.D)) * rageK(b);
  const m = pick(b.rage ? ['fan', 'bar', 'rain', 'bar'] : ['fan', 'bar', 'rain']);
  if (m == 'fan') {
    const p = target(b.x, b.y),
      a = Math.atan2(p.y - b.y, p.x - b.x);
    for (let j = -3; j <= 3; j++) eShot(b.x, b.y + 24, a + j * 0.16, ebs() * 0.9);
    sfx('laser');
  }
  if (m == 'bar' && b.bars.length < 2) {
    const p = target(b.x, b.y);
    b.bars.push({ y: b.y + 40, gx: clamp(p.x + R(-200, 200), C.barGap, W - C.barGap), t: 0, hit: [0, 0] });
    sfx(sfxHas('scan') ? 'scan' : 'charge');
  }
  if (m == 'rain') {
    for (let j = 0; j < (b.rage ? 8 : 6); j++) {
      const x = R(60, W - 60);
      eShot(x, -10, Math.PI / 2 + R(-0.15, 0.15), ebs() * R(0.6, 0.9));
    }
    sfx(sfxHas('glitch') ? 'glitch' : 'tick');
  }
}

/** Scanbalken zeichnen: gepunktete Vorwarnung, dann grelle Linie mit Lücke und Funken an den Kanten. */
function mirageDrawBar(bar) {
  const C = BOSS_CFG.mirage,
    y = lx(bar.y),
    g0 = lx(bar.gx - C.barGap / 2),
    g1 = lx(bar.gx + C.barGap / 2);
  if (bar.t < C.barWarn) {
    const a = ((tt * 14) | 0) % 2 ? 0.7 : 0.3;
    for (let x = 0; x < LW; x += 4) if (x < g0 || x > g1) gxRect(x, y, 2, 0.5, '#ff5ad8', a);
    gxRing(lx(bar.gx), y, (g1 - g0) / 2, 3, '#78fff0', 0.5);
    return;
  }
  for (const [x0, x1] of [
    [0, g0],
    [g1, LW]
  ]) {
    gxLine(x0, y, x1, y, 2, '#ff5ad8', 0.9);
    gxLine(x0, y, x1, y, 0.5, '#ffffff', 1);
    gxGlowLine(x0, y, x1, y, 8, '#ff5ad8', 0.5);
  }
  gxGlow(g0, y, 6, '#ffffff', 0.6);
  gxGlow(g1, y, 6, '#ffffff', 0.6);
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
MINI_SHOW.prism = { name: 'Spiegelwächter', col: '#ff5ad8', die: 'glitch' };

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

/* ---------- Bonus-Etappe Datenstrom ---------- */

/**
 * Datenpakete fliegen durch einen Tunnel aus der Tiefe heran. Echte Pakete werfen einen Schatten auf die Ebene
 * und bringen Credits; Fälschungen (ohne Schatten, flimmernd) lassen trudeln. Zu zweit: Fängt der Partner kurz
 * danach auch ein echtes Paket, zählt jedes mehr (Prüfsumme). Ohne Waffen.
 */
const STREAM_VAL = 6, // Credits je echtem Paket
  STREAM_PAIR = 1.2, // Zeitfenster der Prüfsumme (s)
  STREAM_BONUS = 3, // Zuschlag je Paket mit Prüfsumme
  STREAM_R = 30; // Fangradius auf der Ebene

BONUS_GAMES.stream = {
  name: 'Datenstrom',
  hint1: 'Fang die echten Pakete · Fälschungen werfen keinen Schatten',
  hint2: 'Fangt die echten Pakete · Fälschungen werfen keinen Schatten',
  fire: false,
  tilt: 0.5,
  start(bo) {
    bo.pkT = 0.4;
    bo.last = [-9, -9]; // Zeit des letzten echten Pakets je Pilot (Prüfsumme)
  },
  update(bo, dt) {
    const prog = bonusProgress(bo);
    bo.pkT -= dt;
    if (bonusSpawning(bo) && bo.pkT <= 0) {
      bo.pkT = 0.75 - prog * 0.25;
      // Pakete in Bahnen über dem Boden, manchmal gezielt auf einen Piloten
      const live = G.players.filter(alive),
        aim = live.length && Math.random() < 0.35 ? pick(live) : null,
        fake = Math.random() < 0.3 + prog * 0.2;
      bo.it.push({
        k: fake ? 'fake' : 'real',
        x: aim ? clamp(aim.x + R(-50, 50), 60, W - 60) : R(60, W - 60),
        y: aim ? clamp(aim.y + R(-40, 40), 160, H - 40) : R(170, H - 40),
        z: BONUS_Z,
        v: BONUS_Z / (2.2 - prog * 0.5),
        a: R(0, TAU)
      });
      if (!fake) bo.max += STREAM_VAL + (G.n > 1 ? STREAM_BONUS : 0);
    }
    for (const o of bo.it) {
      o.z -= o.v * dt;
      o.a += dt * 3;
      if (o.z > 4) continue;
      o.dead = 1;
      for (const p of G.players) {
        if (!alive(p) || p.stun > 0 || Math.hypot(p.x - o.x, p.y - o.y) > STREAM_R) continue;
        if (o.k == 'fake') {
          bonusHit(p);
          pfxNet('holoPop', o.x, o.y, 0.6);
          break;
        }
        const mate = G.players[1 - p.i],
          pair = G.n > 1 && mate && bo.t - bo.last[1 - p.i] < STREAM_PAIR;
        bo.last[p.i] = bo.t;
        bonusGain(STREAM_VAL + (pair ? STREAM_BONUS : 0), o.x, o.y - 18, pair ? '#78fff0' : '#ffe9a8');
        sfx('coin');
        break;
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    // Datentunnel: Rahmen laufen aus der Tiefe auf die Ebene zu
    if (!front)
      for (let i = 0; i < 6; i++) {
        const z = BONUS_Z * (1 - ((bo.t * 0.6 + i / 6) % 1)),
          a = bonusProj(40, 80, z),
          c = bonusProj(W - 40, H - 10, z),
          k = 1 - z / BONUS_Z;
        gxRing(lx((a.x + c.x) / 2), lx((a.y + c.y) / 2), lx((c.x - a.x) / 2), lx((c.y - a.y) / 2), i % 2 ? '#ff5ad8' : '#78fff0', 0.08 + k * 0.2);
      }
    for (const o of bo.it) {
      const near = 1 - o.z / BONUS_Z;
      if (!front && o.k == 'real') {
        // Schatten auf der Ebene: wächst und wird dunkler, je näher das Paket kommt (nur echte!)
        gxCircle(lx(o.x), lx(o.y), 4 + near * 9, '#000000', 0.15 + near * 0.4);
      }
      if (!front && o.k == 'real' && near > 0.55) gxRing(lx(o.x), lx(o.y), 13, 9, '#ffffff', (near - 0.55) * 0.8);
      if (front != o.z < 25) continue;
      const S = o.k == 'real' ? SP.holoPacket : SP.holoPacketFake,
        pr = bonusProj(o.x, o.y, o.z),
        size = 34 * pr.s;
      if (!S) continue;
      const a = o.k == 'fake' ? 0.55 + 0.3 * Math.sin(tt * 20 + o.a) : 1;
      gxImg(S.img, lx(pr.x) - size / 2 + (o.k == 'fake' && ((tt * 9) | 0) % 5 == 0 ? 1.5 : 0), lx(pr.y) - size / 2, { w: size, h: size, a });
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
// Bauplan: Holo-Riegel gleich zu Beginn, Doppelgang mit Schranken, ein langer Holo-Parcours, zum Schluss Zähne
BAU[11] = [
  { t: 6, k: 'holo', n: 4, step: 230 },
  { t: 28, k: 'spine', len: 820, hw: 56, items: [{ at: 400, k: 'gate', lane: 0 }, { at: 400, k: 'gate', lane: 1 }] },
  { t: 58, k: 'holo', n: 5, step: 200 },
  { t: 102, k: 'slalom', len: 860, step: 310, depth: 0.46 },
  { t: 122, k: 'holo', n: 3, step: 240 }
];

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Gefahr für den Bot an (x, y): echte Holo-Platten (im Systemabsturz auch die Holo-Platten), Suchkegel der
 * Scanner, Scanbalken des Bosses außerhalb der Lücke. Der Bot kennt die Wahrheit; Menschen lernen sie am Schatten.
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
  const b = G.boss;
  if (b && b.k == 'mirage')
    for (const bar of b.bars) {
      const ahead = bar.y + BOSS_CFG.mirage.barV * 0.5;
      if (bar.t > BOSS_CFG.mirage.barWarn * 0.5 && y > bar.y - 20 && y < ahead + 20 && Math.abs(x - bar.gx) > BOSS_CFG.mirage.barGap / 2 - 24)
        d += 4e5;
    }
  return d;
}

/**
 * Wohin will Pilot p im Kampf gegen den Vielgesichtigen? Allein unter den echten Körper. Zu zweit so weit
 * auseinander, dass sich die Peilstrahlen auf dem echten Körper kreuzen (Kreuzpeilung), sonst darunter.
 */
function holoBotBossX(b, p, low) {
  if (b.ph != 'split') return b.x + (p.i ? 120 : -120);
  if (!coopDuo() || b.rev > 0) return b.x + (coopDuo() ? (p.i ? 18 : -18) : 0);
  const half = (low - b.y) * Math.tan(HOLO_CROSS.tilt);
  return b.x + (p.i ? half : -half);
}

/** Koop-Zug des Spiegelwächters für den Bot: zu zweit an beide Kanten des Leibs (zwei Winkel), allein an eine. */
function holoBotPrism(m, p, low) {
  if (m.crack > 0) return [m.x, low];
  // Allein: mittig darunter, der Ladeschuss (holoBotCharge) sprengt den Schild
  return coopDuo() ? [m.x + (p.i ? 36 : -36), low] : [m.x, low];
}

/**
 * Feuert der Bot allein gerade in Stößen für einen Ladeschuss (true/false), oder null = Dauerfeuer?
 * Allein ist der Ladeschuss der Ersatz für die Koop-Züge: Er sprengt den Spiegelschild des Spiegelwächters und
 * entlarvt den echten Vielgesichtigen. frame = Bildzähler des Bots (Stoß: 66 Bilder laden, 4 Bilder loslassen).
 */
function holoBotCharge(frame) {
  if (!G || PAL.th != 'holo' || twoActive()) return null;
  const m = G.en.find(e => e.k == 'prism' && !e.dead && e.y > 0),
    b = G.boss;
  if (m && !(m.crack > 0)) return frame % 70 >= 66;
  if (b && b.k == 'mirage' && !b.dying && b.ph == 'split' && !(b.rev > 0)) return frame % 70 >= 66;
  return null;
}
