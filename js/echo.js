/* Biostorm · Sektor Echogrotte (ab v0.4.42): Flug durch einen hohlen Kristall-Asteroiden, in dem alles singt.

   Wahl auf Ebene 1 der Sternenkarte (LV[9], Thema 'echo', js/core.js), Konzept von Phil bestätigt (2026-12-11).
   Grundmechanik: Eigene Schüsse prallen an Kristall ab (Wände, Bildränder, Kristallsäulen, Spaltwand, Fäden des
   Kristallwebers), höchstens ECHO_BOUNCE.max-mal. Ein abgeprallter Schuss ist ein Bandenschuss und trifft etwas härter.
   Dazu senden beide Schiffe im Takt Sonarringe aus: Sie machen unsichtbare Gegner sichtbar, und wo sich die Ringe beider
   Schiffe treffen, entsteht Gleichklang (Koop-Manöver). Alles in der Grotte läuft im Takt der Musik (96 BPM, ECHO_BEAT).
   Inhalt wie bei den übrigen Sektoren:
   - vier eigene Gegner: Schallflatterer (nur sichtbar, wenn ein Sonarring sie streift), Stimmgabeltürme (Ringwellen,
     die im Takt laut und leise werden: im leisen Takt durchfliegen), Kristallschnecken (Panzer klingt nach einem Treffer
     nach und ist kurz weich), Drusenaugen (stecken in der Wand, nur über Bande zu treffen)
   - Ereignis Resonanzbeben: Kristalle an der Decke schwingen, Splitter regnen in Bahnen herab
   - zweites Ereignis Stille (über EV2 in js/events.js gestartet): Die Musik bricht ab, nur die Sonarringe zeigen die Grotte
   - Mini-Boss Kristallweber (ab v0.6.14 eigene Datei js/weaver.js): Spinne an klingenden Fäden, drei Phasen
     (Pendeln, Netz, Abseilen), Koop-Zug Stimmgabel. Seine Querfäden liegen hier in G.ech.threads (WEB).
   - Boss Glockenwurm "Der singende Abgrund" (ab v0.6.25 eigene Datei js/bell.js): Riesenwurm um eine Kristallglocke,
     drei Phasen (Läuten, Kanon, Totenglocke), Koop-Zug Klöppelschlag. Seine Ringwellen laufen hier über echoWaveAdd.
   - Koop-Manöver (js/coopfly.js, FLY_MECH.echo): Klangdruse (beide Sonarringe erreichen sie im selben Moment, sie
     zerspringt und reißt Gegner und Kugeln mit) und Echopaar (in der Stille markiert der Schnittpunkt beider Ringe
     Gegner, die dann mehr Schaden nehmen)
   - Bonus-Etappe Klangtunnel (BONUS_GAMES.tunnel)
   Keine Text-Hinweise im Kampf: Leuchten, Takt, Klänge.

   Anbindung: SEC_EXT (js/sector.js), BOSS_EXT (js/boss.js), EV2 (js/events.js), COOP_MINI/COOP_KINDS (js/coop.js),
   FLY_MECH/FLY_ALL (js/coopfly.js), BOSS_SHOW/MINI_SHOW (js/bossshow.js), BONUS_GAMES (js/bonus.js). Diese Datei lädt
   darum nach js/coopfly.js. Sprites, Hintergründe, Musik und Klänge stehen in js/echoart.js. Der Zustand der Grotte
   (Sonar, Ringwellen, Fäden, Druse) liegt in G.ech und geht mit jedem Schnappschuss an den Gast.
   Globale Namen beginnen mit echo/ECHO_ (Achtung: echoSide in js/game.js und echoBack/echoOut in js/audio.js sind
   etwas anderes); bell/BELL_ gehört js/bell.js (Glockenwurm), weaver/WEAVER_ js/weaver.js. */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  flutter: { r: 10, hp: 3, val: 9, pts: 260, drop: 0.04 },
  fork: { r: 14, hp: 8, val: 14, pts: 380, drop: 0.07 },
  snail: { r: 15, hp: 9, val: 14, pts: 380, drop: 0.07 },
  geode: { r: 13, hp: 6, val: 16, pts: 420, drop: 0.08 }
});
for (const k of ['flutter', 'fork', 'snail']) ELITE_OK.add(k);

/** Takt der Grotte in Sekunden (96 BPM wie die Musik lv9): Gegner feuern auf den Schlag, Ringwellen pulsieren darin. */
const ECHO_BEAT = 60 / 96;
/**
 * Abprall der eigenen Schüsse: max Abpraller je Schuss (danach zerspringt er), bank Schadensfaktor ab dem ersten
 * Abpraller (Bandenschuss), edge Mindestabstand der Kristallkante vom Bildrand (auch ohne Wände, z. B. im Bosskampf),
 * flash Dauer des Aufblitzens am Abprallpunkt.
 */
const ECHO_BOUNCE = { max: 3, bank: 1.25, edge: 4, flash: 0.14 };
/**
 * Sonar: gap Abstand der Pings (s), v Tempo der Ringe (px/s), r Reichweite, still Reichweite in der Stille zu zweit,
 * solo Reichweite in der Stille allein, vis so lange bleibt ein gestreifter Schallflatterer sichtbar, front halbe Breite
 * der Ringfront für das Streifen.
 */
const SONAR = { gap: 2.5, v: 320, r: 280, still: 340, solo: 420, vis: 1.4, front: 16 };
/** Stimmgabelturm: hold Verweildauer (s), warn Vorwarnung (s), gap Schläge zwischen zwei Wellen, Wellen-Tempo und Reichweite, Schaden, halbe Wellenbreite. */
const FORK = { hold: 11, warn: 0.6, gap: 5, v: 150, max: 440, dmg: 14, band: 8 };
/** Kristallschnecke: so lange ist der Panzer nach dem Anklingen weich (s), danach so lange taub (s). */
const SNAIL = { soft: 0.9, cool: 0.6 };
/** Resonanzbeben: Dauer, Takt der Bahnen (s), Vorwarnung, Regen je Bahn (s), Bahnbreite, Fallgeschwindigkeit, Schaden. */
const ECHO_QUAKE = { dur: 14, cycle: 1.7, warn: 0.9, rain: 0.6, lane: 70, fall: 430, dmg: 12 };
/** Stille: Dunkelheit (Deckkraft des Schleiers) und Licht um die Schiffe (px). */
const STILL = { dark: 0.9, ship: 40 };
/**
 * Klangdruse (Koop-Manöver 'chord'): times Wellenuhr-Zeiten (G.wt), r Radius, hp Energie (alter Weg: abschießen),
 * win so knapp (s) müssen die Ringe beider Schiffe sie erreichen, blast Reichweite des Zerspringens, dmg Schaden an
 * Gegnern darin, coins Münzen, vy Sinkgeschwindigkeit.
 */
const CHORD = { times: [22, 64], r: 24, hp: 40, win: 0.3, blast: 230, dmg: 14, coins: 6, vy: 26 };
/**
 * Echopaar in der Stille (Koop-Manöver 'pair'): win so knapp (s) müssen beide Ringe eines Pings einen Gegner streifen,
 * mark Markierung zu zweit (s), soloMark allein (jeder Ring markiert), dmgK Schadensfaktor markierter Gegner, feat
 * markierte Abschüsse für das Manöver.
 */
const PAIR = { win: 0.22, mark: 2.6, soloMark: 1.6, dmgK: 1.6, feat: 4 };
/** Kristallfäden des Webers: Vorwarnung (s), Lebensdauer (s), Lückenbreite (px), Schaden, Abstand (s), höchstens gleichzeitig. */
const WEB = { warn: 0.9, live: 2.2, gap: 150, dmg: 22, every: 8, max: 1 };
/* Koop-Manöver im Flug (js/coopfly.js): Klangdruse und Echopaar */
FLY_MECH.echo = ['chord', 'pair'];
FLY_ALL.push(...FLY_MECH.echo);

/* Farben und Material des Themas in den gemeinsamen Tabellen (Abschuss, Kapseln, Felsen, Partikel) */
KILL_COL.echo = '#d8b8ff';
CRATE_COL.echo = '#ff8af0';
ROCK_KEY.echo = 'E';
PFX_MAT.echo = { debris: 'debrisE', smoke: '#5a4a7a', spark: '#e8d8ff', drop: '#c89aff' };

/* ---------- Zustand und Takt ---------- */

/** Frischer Zustand der Grotte (G.ech): Uhr, Takt, Sonarringe, Ringwellen, Fäden, Klangdruse, Zähler. */
function echoFresh() {
  return { clock: 0, beat: 0, bt: 0, ping: 0.8, pn: 0, rings: [], waves: [], threads: [], dr: null, ti: 0, pairN: 0 };
}
/** Zustand der Grotte (beim Gast vor dem ersten Schnappschuss, in anderen Sektoren null). */
const echoState = () => (G && G.ech) || null;
/** Ist gerade der Takt-Schlag (nur in dem Bild, in dem ein neuer Schlag beginnt)? */
const echoBeat = () => !!(G.ech && G.ech.bt);
/** Laute Hälfte des Takts: Ringwellen schaden nur dann (im leisen Teil kann man hindurchfliegen). */
const echoLoud = () => !!G.ech && G.ech.clock % ECHO_BEAT < ECHO_BEAT * 0.5;
/** Laufen wir in der Echogrotte (auch Bossjagd mit dem Glockenwurm)? */
const echoOn = () => PAL.th == 'echo' && !!G.ech;
/** Kristallkante auf Seite s an Höhe y (Logik-Pixel vom Rand): Wand oder, ohne Wände, knapp innerhalb des Bildrands. */
const echoEdge = (s, y) => Math.max(ECHO_BOUNCE.edge, s ? wallR(y) : wallL(y));

/* ---------- Abprall der Schüsse ---------- */

/**
 * Prallt Schuss b an der Kristallwand ab, wenn er im nächsten Bild (nx, ny) in sie hineinfliegen würde. Die Wand ist
 * schräg: Gespiegelt wird an ihrer Normalen (aus der Steigung der Wandkante), damit Schüsse realistisch abprallen.
 * Gibt true zurück, wenn der Schuss abgeprallt ist.
 */
function echoWallBounce(b, nx, ny) {
  for (const s of [0, 1]) {
    const e = echoEdge(s, ny);
    if (s ? nx < W - e : nx > e) continue;
    // Steigung der Kante (Breitenänderung je Pixel nach unten) und Normale ins Feld hinein
    const ep = (echoEdge(s, ny + 6) - echoEdge(s, ny - 6)) / 12,
      nxr = s ? -1 : 1,
      nyr = -ep,
      l = Math.hypot(nxr, nyr),
      ux = nxr / l,
      uy = nyr / l,
      dot = b.vx * ux + b.vy * uy;
    if (dot >= 0) return false; // fliegt schon wieder aus der Wand heraus
    b.vx -= 2 * dot * ux;
    b.vy -= 2 * dot * uy;
    b.x = s ? W - e - 1 : e + 1;
    return true;
  }
  return false;
}

/** Abprall an der Spaltwand aus dem Levelbau (js/terrain.js): seitlich zurück, von unten gegen die Stirn nach unten. */
function echoSpineBounce(b, nx, ny) {
  const sp = G.tr && G.tr.length ? terSpineAt(ny) : null;
  if (!sp || nx <= sp[0] || nx >= sp[1]) return false;
  if (b.x <= sp[0]) {
    b.vx = -Math.abs(b.vx);
    b.x = sp[0] - 1;
  } else if (b.x >= sp[1]) {
    b.vx = Math.abs(b.vx);
    b.x = sp[1] + 1;
  } else b.vy = Math.abs(b.vy);
  return true;
}

/** Abprall an einer Kristallsäule (Hindernis 'rock'): gespiegelt an der Richtung von der Säulenmitte zum Schuss. */
function echoRockBounce(b, nx, ny) {
  for (const o of G.ob) {
    if (o.k != 'rock') continue;
    const dx = nx - o.x,
      dy = ny - o.y,
      d = Math.hypot(dx, dy);
    if (d >= o.r + 2 || d < 0.01) continue;
    const ux = dx / d,
      uy = dy / d,
      dot = b.vx * ux + b.vy * uy;
    if (dot >= 0) continue;
    b.vx -= 2 * dot * ux;
    b.vy -= 2 * dot * uy;
    // Knapp außerhalb absetzen, sonst würde obHitShot (js/sector.js) den Schuss trotzdem schlucken
    b.x = o.x + ux * (o.r + 3);
    b.y = o.y + uy * (o.r + 3);
    return true;
  }
  return false;
}

/** Abprall an einem gespannten Kristallfaden des Webers (außerhalb seiner Lücke): der Schuss fliegt zurück. */
function echoThreadBounce(b, ny) {
  for (const th of G.ech.threads) {
    if (th.t < WEB.warn) continue;
    if ((b.y - th.y) * (ny - th.y) > 0) continue; // kreuzt die Linie in diesem Bild nicht
    if (Math.abs(b.x - th.gx) < th.gw / 2) continue; // durch die Lücke
    b.vy = -b.vy;
    b.y = th.y + Math.sign(b.vy || 1) * 2;
    return true;
  }
  return false;
}

/**
 * Alle eigenen Schüsse vor ihrer Bewegung prüfen (aus update, also vor main.js): Abprall an Wand, Spaltwand, Säulen
 * und Fäden. Ab dem ersten Abpraller zählt er als Bandenschuss (mehr Schaden), nach ECHO_BOUNCE.max zerspringt er.
 * Gegnerkugeln mit ec (Abpraller übrig) prallen ebenfalls an den Wänden ab.
 */
function echoBounceShots(dt) {
  for (const b of G.pb) {
    if (b.dead) continue;
    if (b.bf > 0) b.bf = Math.max(0, b.bf - dt);
    const nx = b.x + b.vx * dt,
      ny = b.y + b.vy * dt;
    if (!(echoWallBounce(b, nx, ny) || echoSpineBounce(b, nx, ny) || echoRockBounce(b, nx, ny) || echoThreadBounce(b, ny)))
      continue;
    b.bn = (b.bn || 0) + 1;
    b.bf = ECHO_BOUNCE.flash;
    if (b.bn == 1) b.d *= ECHO_BOUNCE.bank;
    if (b.bn > ECHO_BOUNCE.max) b.dead = 1;
    sfx('chime');
  }
  for (const b of G.eb) {
    if (!(b.ec > 0)) continue;
    if (echoWallBounce(b, b.x + b.vx * dt, b.y + b.vy * dt)) b.ec--;
  }
}

/* ---------- Sonar ---------- */

/** Reichweite eines Sonarrings (in der Stille größer, allein noch größer als Ersatz für das Echopaar). */
function echoRingMax() {
  const ev = G.ev;
  if (!ev || ev.k != 'still') return SONAR.r;
  return flyTwo() ? SONAR.still : SONAR.solo;
}

/**
 * Sonar pro Bild: Alle SONAR.gap Sekunden senden alle Schiffe zugleich einen Ring aus (gleiche Nummer n). Die Ringfront
 * macht Schallflatterer sichtbar, markiert in der Stille Gegner (Echopaar) und weckt die Klangdruse.
 */
function echoSonar(dt) {
  const S = G.ech,
    ev = G.ev;
  if ((S.ping -= dt) <= 0) {
    S.ping = SONAR.gap;
    S.pn++;
    const max = echoRingMax();
    for (const p of G.players) if (alive(p)) S.rings.push({ x: p.x, y: p.y, r: 0, o: p.i, n: S.pn, max });
    if (ev && ev.k == 'still') sfx('echoPing'); // in der Stille ist der Ping der einzige Takt
  }
  for (const r of S.rings) {
    const r0 = r.r;
    r.r += SONAR.v * dt;
    echoRingTouch(r, r0);
  }
  S.rings = S.rings.filter(r => r.r < r.max);
}

/** Was die Front des Rings ring in diesem Bild (Radius r0 bis ring.r) überstreicht. */
function echoRingTouch(ring, r0) {
  const S = G.ech,
    still = G.ev && G.ev.k == 'still',
    duo = flyDuo();
  for (const e of G.en) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - ring.x, e.y - ring.y);
    if (d < r0 - e.r || d > ring.r + e.r) continue;
    if (e.k == 'flutter') e.vis = SONAR.vis;
    if (!still || e.mini) continue;
    // Echopaar: Zu zweit markiert nur der Schnittpunkt beider Ringe desselben Pings (fast gleichzeitig gestreift)
    if (!duo) {
      e.mark = Math.max(e.mark || 0, PAIR.soloMark);
      continue;
    }
    e.pg = e.pg && e.pg.n == ring.n ? e.pg : { n: ring.n, t: [-9, -9] };
    e.pg.t[ring.o] = S.clock;
    if (Math.abs(e.pg.t[0] - e.pg.t[1]) < PAIR.win) {
      e.mark = PAIR.mark;
      e.pair = 1;
      sfx('chime');
    }
  }
  // Klangdruse: Zeitpunkt merken, an dem der Ring dieses Piloten sie erreicht
  const D = S.dr;
  if (D) {
    const d = Math.hypot(D.x - ring.x, D.y - ring.y);
    if (d > r0 && d <= ring.r) {
      D.hit[ring.o] = S.clock;
      if (duo && Math.abs(D.hit[0] - D.hit[1]) < CHORD.win) echoChordBurst(D, null, true);
    }
  }
}

/** Markierungen abklingen lassen; markierte Gegner nehmen mehr Schaden (e.dmgK, js/main.js). */
function echoMarks(dt) {
  for (const e of G.en) {
    if (!(e.mark > 0) || e.mini) continue;
    e.mark -= dt;
    e.dmgK = e.mark > 0 ? PAIR.dmgK : 1;
    if (e.mark <= 0) e.pair = 0;
  }
}

/* ---------- Ringwellen (Stimmgabeltürme, Glockenwurm) ---------- */

/**
 * Neue Ringwelle von (x, y): Tempo v, Reichweite max, Schaden dmg; trifft jedes Schiff höchstens einmal.
 * Wahlweise mit Lücke (ab v0.6.25, Glockenwurm): ga Winkel der Lückenmitte, gw halbe Breite der Lücke (rad).
 */
function echoWaveAdd(x, y, v, max, dmg, ga, gw) {
  const w = { x, y, r: 8, v, max, dmg, hit: [0, 0] };
  if (gw) Object.assign(w, { ga, gw });
  G.ech.waves.push(w);
  return w;
}

/** Liegt der Punkt (x, y) in der Lücke der Ringwelle w? (Wellen ohne Lücke: nie) */
function echoInGap(w, x, y) {
  if (!w.gw) return false;
  let d = Math.atan2(y - w.y, x - w.x) - w.ga;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return Math.abs(d) < w.gw;
}

/** Ringwellen wachsen; im lauten Teil des Takts trifft ihre Front jedes Schiff, das darin steht. */
function echoWaves(dt) {
  const S = G.ech,
    loud = echoLoud();
  for (const w of S.waves) {
    w.r += w.v * dt;
    if (!loud) continue;
    for (const p of G.players)
      if (alive(p) && !w.hit[p.i] && Math.abs(Math.hypot(p.x - w.x, p.y - w.y) - w.r) < FORK.band && !echoInGap(w, p.x, p.y)) {
        w.hit[p.i] = 1;
        hurt(p, w.dmg);
      }
  }
  S.waves = S.waves.filter(w => w.r < w.max);
}

/* ---------- Kristallfäden des Webers ---------- */

/** Fäden altern; gespannte Fäden schaden Schiffen, die sie außerhalb der Lücke berühren. */
function echoThreads(dt) {
  const S = G.ech;
  for (const th of S.threads) {
    const before = th.t;
    th.t += dt;
    if (before < WEB.warn && th.t >= WEB.warn) sfx('chime');
    if (th.t < WEB.warn) continue;
    for (const p of G.players)
      if (alive(p) && Math.abs(p.y - th.y) < 7 && Math.abs(p.x - th.gx) > th.gw / 2) hurt(p, WEB.dmg);
  }
  S.threads = S.threads.filter(th => th.t < WEB.warn + WEB.live);
}

/* ---------- Klangdruse (Koop-Manöver 'chord') ---------- */

/** Klangdruse zu den Zeiten CHORD.times in der Wellenphase erscheinen lassen, sinken lassen und beschießen. */
function echoDruse(dt) {
  const S = G.ech;
  if (G.phase == 'waves' && S.ti < CHORD.times.length && G.wt >= CHORD.times[S.ti]) {
    S.ti++;
    const x0 = R(W * 0.3, W * 0.7);
    S.dr = { x: x0, x0, y: -30, t: 0, hp: CHORD.hp * bal().hp, fl: 0, hit: [-9, -9] };
    sfx('chime');
  }
  const D = S.dr;
  if (!D) return;
  D.t += dt;
  D.y += CHORD.vy * dt;
  D.x = D.x0 + Math.sin(D.t * 0.7) * 40;
  D.fl = Math.max(0, D.fl - dt);
  // Alter Weg: abschießen. Allein zerspringt sie sofort an einem Ladeschuss (Ersatz für den Gleichklang).
  for (const b of G.pb) {
    if (b.dead || Math.hypot(b.x - D.x, b.y - D.y) > CHORD.r + 3) continue;
    b.dead = 1;
    if (b.k == 'C' && !flyTwo()) return echoChordBurst(D, b.o, false);
    D.hp -= b.d;
    D.fl = 0.06;
    sfx('hit');
    if (D.hp <= 0) return echoChordBurst(D, b.o, false);
  }
  if (D.y > H + 40) S.dr = null;
}

/**
 * Die Druse zerspringt: Schallstoß in CHORD.blast, der Gegner beschädigt und Kugeln auslöscht, dazu Münzen.
 * duo = durch den Gleichklang beider Sonarringe (zählt als Koop-Manöver).
 */
function echoChordBurst(D, by, duo) {
  const S = G.ech;
  S.dr = null;
  explode(D.x, D.y, 26, '#e8d8ff', 1);
  pfxNet('burst', D.x, D.y, 1.6, '#c89aff');
  sfx('shatter');
  S.waves.push({ x: D.x, y: D.y, r: 8, v: 520, max: CHORD.blast, dmg: 0, hit: [1, 1] }); // nur sichtbar, schadet nicht
  for (const e of G.en) {
    if (e.dead || e.hid || e.mini || Math.hypot(e.x - D.x, e.y - D.y) > CHORD.blast) continue;
    e.hp -= CHORD.dmg;
    e.flash = 0.1;
    if (e.hp <= 0) killE(e, by);
  }
  G.eb = G.eb.filter(b => Math.hypot(b.x - D.x, b.y - D.y) > CHORD.blast);
  for (let j = 0; j < (duo ? CHORD.coins : 2); j++) flyCoin(D.x + R(-20, 20), D.y + R(-10, 10));
  if (duo) flyFeat('chord');
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /**
   * Gefahren der Grotte für den Balance-Bot, die keine Kugeln sind: Ringwellen (nur, wenn sie den Punkt im lauten
   * Halbtakt erreichen, der Bot hört den Takt), gespannte Kristallfäden außerhalb der Lücke, Bahnen des Resonanzbebens.
   * Die Gefahren des Glockenwurms bringt js/bell.js selbst mit.
   */
  botDanger(x, y) {
    const S = G.ech;
    if (!S || PAL.th != 'echo') return 0;
    let d = 0;
    for (const w of S.waves) {
      if (!w.dmg || echoInGap(w, x, y)) continue;
      const dist = Math.hypot(x - w.x, y - w.y);
      for (let t = 0; t <= 0.4; t += 0.05)
        if (Math.abs(dist - (w.r + w.v * t)) < FORK.band + 10 && (S.clock + t) % ECHO_BEAT < ECHO_BEAT * 0.5)
          d += 2e5 / (t + 0.2);
    }
    for (const th of S.threads)
      if (th.t > WEB.warn - 0.4 && Math.abs(y - th.y) < 22 && Math.abs(x - th.gx) > th.gw / 2 - 16) d += 4e5;
    const ev = G.ev;
    if (ev && ev.k == 'reso')
      for (const L of ev.lanes) if (L.t < ECHO_QUAKE.warn + 1 && Math.abs(x - L.x) < ECHO_QUAKE.lane / 2 + 16) d += 1e5;
    return d;
  },

  /** Wellen der Grotten-Arten erzeugen (Einträge im Wellenskript WAVES[9], am Ende dieser Datei). */
  spawn(k, o, side, big) {
    switch (k) {
      case 'flutter': {
        // Schallflatterer: kleiner Schwarm, der im Zickzack herabflattert (unsichtbar bis zum nächsten Ping)
        const n = formation(3) + big * 2,
          x0 = wavePos(o, 160, W - 160);
        for (let i = 0; i < n; i++)
          G.en.push(mkE('flutter', { x: x0, y: -30 - i * 42, x0, t: 0, ph: i * 0.7, vy: 95, vis: 0, beats: 2 + i }));
        return true;
      }
      case 'fork':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('fork', { x: wavePos(o), y: -30 - i * 60, ty: R(80, 150), t: 0, tel: 0, beats: 2 + i * 2 }));
        return true;
      case 'snail':
        for (let i = 0; i < 1 + big; i++)
          G.en.push(mkE('snail', { x: wavePos(o, 160, W - 160), y: -30 - i * 70, t: R(0, 3), soft: 0, cool: 0, beats: 3 + i }));
        return true;
      case 'geode':
        // Drusenaugen stecken in der Wand; ohne Wände (offenes Feld) gibt es keine
        if (WK < 0.5) return true;
        for (let i = 0; i < 1 + big; i++) G.en.push(mkE('geode', { side, x: 0, y: -20 - i * 110, t: 0, bc: i * 3 }));
        return true;
    }
    return false;
  },

  /** Verhalten pro Bild. */
  upd(e, dt) {
    switch (e.k) {
      case 'flutter':
        e.t += dt;
        e.y += e.vy * dt;
        e.x = clamp(e.x0 + Math.sin(e.t * 2.4 + e.ph) * 80, 40, W - 40);
        if (e.vis > 0) e.vis -= dt;
        // Schießt nur, solange er sichtbar ist (sonst wäre er unfair), dann auf den Schlag
        if (echoBeat() && --e.beats <= 0) {
          e.beats = 4;
          if (e.vis > 0) waveAim(e, 0);
        }
        if (e.y > H + 30) e.dead = 1;
        return true;
      case 'fork':
        e.t += dt;
        if (e.t > FORK.hold) e.y += 100 * dt;
        else e.y += (e.ty - e.y) * Math.min(1, dt * 1.4);
        if (e.tel > 0) {
          // Vorwarnung: die Zinken schwingen sichtbar, dann löst sich die Ringwelle
          if ((e.tel -= dt) <= 0 && e.y > 0 && e.y < H * 0.55 && G.ech.waves.length < 6) {
            echoWaveAdd(e.x, e.y, FORK.v, FORK.max, FORK.dmg);
            sfx('toll');
          }
        } else if (echoBeat() && e.t < FORK.hold && --e.beats <= 0) {
          e.beats = Math.max(3, Math.round(FORK.gap * (1.6 / bal().fire)));
          e.tel = FORK.warn;
        }
        if (e.y > H + 40) e.dead = 1;
        return true;
      case 'snail':
        e.t += dt;
        e.y += 34 * dt;
        e.x = clamp(e.x + Math.sin(e.t * 0.9) * 18 * dt, 70, W - 70);
        if (e.soft > 0) {
          e.soft -= dt;
          if (e.soft <= 0) e.cool = SNAIL.cool;
        } else if (e.cool > 0) e.cool -= dt;
        if (echoBeat() && --e.beats <= 0) {
          e.beats = Math.max(3, Math.round(6 / bal().fire));
          waveAim(e, 0.22, 3);
        }
        if (e.y > H + 30) e.dead = 1;
        return true;
      case 'geode':
        e.t += dt;
        e.y += G.sv * dt;
        e.x = echoGeodeX(e.side, e.y);
        // Auge im Takt: offen 2 von 6 Schlägen, beim Öffnen ein Fächer aus drei Splittern
        if (echoBeat()) {
          e.bc = (e.bc + 1) % 6;
          if (e.bc == 4 && e.y > 30) waveAim(e, 0.18, 3);
        }
        e.open = e.bc >= 4 ? 1 : 0;
        if (e.y > H + 30) e.dead = 1;
        return true;
    }
    return false;
  },

  /**
   * Treffer: Kristallschnecke klingt an (erst danach weich), Drusenauge nur über Bande.
   * Bandenschüsse, die mit dem zweiten Abpraller einen Gegner erledigen, zählen für das Abzeichen "Über Bande".
   * true = Schuss verbraucht (abgeprallt).
   */
  hit(e, bl) {
    if (e.k == 'snail' && !(e.soft > 0)) {
      if (!(e.cool > 0)) {
        e.soft = SNAIL.soft;
        sfx('chime');
      }
      pfxNet('clink', bl.x, bl.y);
      return true;
    }
    if (e.k == 'geode' && !(bl.bn > 0)) {
      clink(bl);
      return true;
    }
    if (PAL.th == 'echo' && bl.bn >= 2 && e.hp - bl.d * (e.dmgK || 1) <= 0) badgeGet('bank');
    return false;
  },

  /** Abschuss: Echopaar zählt markierte Gegner (die Fäden des Kristallwebers räumt js/weaver.js ab). */
  kill(e) {
    if (e.k == 'snail') sfx('shatter');
    if (e.pair && e.mark > 0 && G.ech && flyDuo() && ++G.ech.pairN >= PAIR.feat) flyFeat('pair');
  },

  /** Zeichnen der Grotten-Gegner. */
  draw(e) {
    const fl = e.flash > 0,
      x = lx(e.x),
      y = lx(e.y);
    switch (e.k) {
      case 'flutter':
        drawFlutter(e, x, y, fl);
        return true;
      case 'fork':
        if (e.tel > 0) for (const s of [-1, 1]) gxGlow(x + s * 4, y - 7, 8, '#ff8af0', 0.8 * (1 - e.tel / FORK.warn) + 0.2);
        spr(nestSpr('en_fork'), e.x + (e.tel > 0 ? Math.sin(tt * 90) * 0.6 : 0), e.y, { sh: 6, fl }); // Schreier: js/howlart.js
        howlFx(e, x, y);
        return true;
      case 'snail':
        if (e.soft > 0) {
          gxGlow(x, y, 16, '#ff8af0', 0.5 + 0.3 * Math.sin(tt * 30));
          gxRing(x, y, 10 + (1 - e.soft / SNAIL.soft) * 6, 10 + (1 - e.soft / SNAIL.soft) * 6, '#ffd8f8', 0.5 * (e.soft / SNAIL.soft));
        }
        spr(nestSpr(e.soft > 0 ? 'en_snailSoft' : 'en_snail'), e.x, e.y, { sh: 5, fl });
        howlFx(e, x, y);
        return true;
      case 'geode': {
        const S = nestSpr('en_geode');
        gxImg(S.img, x - S.w / 2, y - S.h / 2, { flip: e.side == 1 });
        if (fl) gxImg(S.wh, x - S.w / 2, y - S.h / 2, { a: 0.6, flip: e.side == 1 });
        const ex = x + (e.side ? -3 : 3);
        if (e.open) {
          gxCircle(ex, y, 2.5, '#ff8af0');
          gxCircle(ex, y, 1, '#ffffff');
          gxGlow(ex, y, 12, '#ff8af0', 0.7);
        } else gxRect(ex - 2, y, 4, 0.5, '#5a3a7a', 0.9); // geschlossenes Lid
        return true;
      }
    }
    return false;
  },

  /** Ereignis Resonanzbeben (Wellenskript-Eintrag "event"). */
  startEvent(th) {
    if (th != 'echo') return false;
    G.ev = { k: 'reso', ext: 1, t: 0, n: 0, next: 1, dur: ECHO_QUAKE.dur, lanes: [], fl: [] };
    fText(W / 2, H / 2 - 60, 'Resonanzbeben', '#ff8af0');
    sfx('toll');
    return true;
  },

  /** Resonanzbeben und Stille pro Bild. */
  updEvent(ev, dt) {
    if (ev.k == 'reso') {
      echoUpdQuake(ev, dt);
      return true;
    }
    if (ev.k == 'still') {
      updStill(ev, dt);
      return true;
    }
    return false;
  },

  /** Neuer Sektor: frischer Zustand (nur in der Grotte, sonst geht nichts Unnötiges über das Netz). */
  reset() {
    G.ech = PAL.th == 'echo' ? echoFresh() : null;
  },

  /** Pro Bild (nur Gastgeber, nach den Gegnern, vor der Bewegung der Schüsse). */
  update(dt) {
    if (!echoOn() || G.phase == 'bonus') return;
    const S = G.ech;
    S.clock += dt;
    const beat = Math.floor(S.clock / ECHO_BEAT);
    S.bt = beat != S.beat ? 1 : 0;
    S.beat = beat;
    echoBounceShots(dt);
    echoSonar(dt);
    echoWaves(dt);
    echoThreads(dt);
    echoDruse(dt);
    echoMarks(dt);
  },

  /** Unter den Gegnern: Sonarringe, Klangdruse. */
  below() {
    const S = echoState();
    if (!S || PAL.th != 'echo' || inBonus()) return;
    drawEchoRings(S);
    if (S.dr) drawDruse(S.dr, S);
  },

  /** Über allem: Ringwellen, Fäden, Abprall-Funken, Markierungen, Resonanzbeben und Stille. */
  above() {
    const S = echoState();
    if (!S || PAL.th != 'echo' || inBonus()) return;
    const ev = G.ev;
    if (ev && ev.k == 'reso') echoDrawQuake(ev);
    drawEchoWaves(S);
    drawThreads(S);
    for (const e of G.en) if (e.mark > 0 && !e.dead) drawMark(e);
    if (ev && ev.k == 'still') drawStill(ev, S);
    // Abprall-Funken aus dem Zustand (b.bf), damit auch der Gast sie sieht, ohne Netz-Ereignisse
    for (const b of G.pb)
      if (b.bf > 0) {
        const k = b.bf / ECHO_BOUNCE.flash;
        gxGlow(lx(b.x), lx(b.y), 7, '#e8d8ff', 0.8 * k);
        gxRect(lx(b.x) - 1, lx(b.y) - 1, 2, 2, '#ffffff', k);
      }
  }
});

/* Zweites Ereignis der Grotte (Start über startEvent2 in js/events.js) */
EV2.echo = { k: 'still', name: 'Stille', col: '#9fe8ff', sfx: 'echoPing' };

/* ---------- Gegner ---------- */

/** Lage eines Drusenauges: Mitte knapp hinter der Kristallkante, damit nur Abpraller es treffen. */
const echoGeodeX = (side, y) => (side ? W - Math.max(10, wallR(y)) + 4 : Math.max(10, wallL(y)) - 4);

/** Schallflatterer zeichnen: sichtbar nach dem Sonar, sonst nur ein Flimmern und zwei Augenpunkte. */
function drawFlutter(e, x, y, fl) {
  const S = nestSpr('en_flutter'),
    flap = Math.sin(e.t * 18) > 0,
    k = clamp((e.vis || 0) / 0.4, 0, 1),
    a = 0.08 + 0.92 * k;
  gxImg(S.img, x - S.w / 2, y - S.h / 2, { a, h: flap ? S.h : S.h * 0.75 });
  if (fl && k > 0.2) gxImg(S.wh, x - S.w / 2, y - S.h / 2, { a: 0.6 * k });
  if (k > 0) gxGlow(x, y, 10, '#9fe8ff', 0.35 * k);
  if (k > 0.5) howlFx(e, x, y); // Kehle des blinden Flatterers glüht, solange er sichtbar ist (js/howlart.js)
  else if (((tt * 3 + e.ph) | 0) % 3) {
    gxRect(x - 2, y + 1, 1, 1, '#9fe8ff', 0.6);
    gxRect(x + 1, y + 1, 1, 1, '#9fe8ff', 0.6);
  }
}

/* ---------- Ereignisse ---------- */

/**
 * Resonanzbeben: Alle ECHO_QUAKE.cycle Sekunden schwingen die Kristalle an der Decke über zwei Bahnen (Vorwarnung: die Bahn
 * leuchtet von oben herab und flirrt), dann regnen dort Splitter herab. Die Bahnen überdecken sich nie ganz.
 */
function echoUpdQuake(ev, dt) {
  ev.t += dt;
  if ((ev.next -= dt) <= 0 && ev.t < ev.dur - 1.5) {
    ev.next = ECHO_QUAKE.cycle;
    const lo = 90,
      hi = W - 90,
      a = R(lo, hi);
    let b = R(lo, hi);
    if (Math.abs(a - b) < ECHO_QUAKE.lane * 1.6) b = a < W / 2 ? clamp(a + ECHO_QUAKE.lane * 2.2, lo, hi) : clamp(a - ECHO_QUAKE.lane * 2.2, lo, hi);
    for (const x of [a, b]) ev.lanes.push({ x, t: 0, drop: 0 });
    sfx('charge');
  }
  for (const L of ev.lanes) {
    L.t += dt;
    if (L.t < ECHO_QUAKE.warn || L.t > ECHO_QUAKE.warn + ECHO_QUAKE.rain) continue;
    if ((L.drop -= dt) <= 0) {
      L.drop = 0.07;
      ev.fl.push({ x: L.x + R(-ECHO_QUAKE.lane / 2 + 6, ECHO_QUAKE.lane / 2 - 6), y: -12, vx: 0, vy: ECHO_QUAKE.fall * R(0.9, 1.1), r: 7, a: R(0, TAU) });
    }
  }
  ev.lanes = ev.lanes.filter(L => L.t < ECHO_QUAKE.warn + ECHO_QUAKE.rain);
  for (const f of ev.fl) {
    f.y += f.vy * dt;
    f.a += dt * 6;
    for (const p of G.players)
      if (!f.hit && alive(p) && Math.abs(p.x - f.x) < 10 && Math.abs(p.y - f.y) < 12) {
        hurt(p, ECHO_QUAKE.dmg);
        f.hit = 1;
        pfxNet('burst', f.x, f.y, 0.4, '#e8d8ff');
      }
    if (f.y > H + 20) f.dead = 1;
  }
  ev.fl = ev.fl.filter(f => !f.dead && !f.hit);
  if (ev.t > ev.dur && !ev.fl.length) G.ev = null;
}

/** Stille: Musik bricht ab und kehrt am Ende zurück; die Grotte ist dunkel, nur die Sonarringe zeigen sie. */
function updStill(ev, dt) {
  if (!ev.t) setSong('none');
  ev.t += dt;
  if (ev.t > ev.dur) {
    G.ev = null;
    setSong(miniAlive() ? 'boss' : PAL.song);
  }
}

/* ---------- Zeichnen ---------- */

/** Ring aus kurzen Linien um (x, y) mit Radius r (Spielpixel); dash = gestrichelt (leiser Teil der Welle), ga/gw Lücke. */
function echoArc(x, y, r, col, a, w = 1, dash, ga = 0, gw = 0) {
  const n = clamp(Math.round(r * 0.5), 20, 90);
  for (let k = 0; k < n; k++) {
    if (dash && k % 2) continue;
    const a0 = (k / n) * TAU,
      a1 = ((k + 1) / n) * TAU;
    // Lücke (Ringwellen des Glockenwurms): Stücke in der Lücke auslassen
    if (gw && Math.abs(Math.atan2(Math.sin((a0 + a1) / 2 - ga), Math.cos((a0 + a1) / 2 - ga))) < gw) continue;
    gxLine(x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r, w, col, a);
  }
}

/**
 * Sonarringe: dünne Ringe in der Farbe des Piloten, außen verblassend. Wo sich die Ringe beider Schiffe desselben
 * Pings schneiden, leuchten zwei helle Punkte: dort entsteht Gleichklang (Klangdruse, Echopaar).
 */
function drawEchoRings(S) {
  const still = G.ev && G.ev.k == 'still';
  for (const r of S.rings) {
    const p = G.players[r.o],
      k = 1 - r.r / r.max;
    echoArc(lx(r.x), lx(r.y), lx(r.r), (p && p.c) || '#9fe8ff', (still ? 0.7 : 0.32) * k);
  }
  // Schnittpunkte zweier Ringe desselben Pings
  for (let i = 0; i < S.rings.length; i++)
    for (let j = i + 1; j < S.rings.length; j++) {
      const A = S.rings[i],
        B = S.rings[j];
      if (A.n != B.n || A.o == B.o) continue;
      for (const q of echoCross(A, B)) {
        const k = 1 - A.r / A.max;
        gxGlow(lx(q[0]), lx(q[1]), 10, '#ffffff', 0.9 * k);
        gxRect(lx(q[0]) - 1, lx(q[1]) - 1, 2, 2, '#ffffff', k);
      }
    }
}

/** Schnittpunkte der Kreise A und B (Mitte x/y, Radius r); leere Liste, wenn sie sich nicht schneiden. */
function echoCross(A, B) {
  const dx = B.x - A.x,
    dy = B.y - A.y,
    d = Math.hypot(dx, dy);
  if (d < 1 || d > A.r + B.r || d < Math.abs(A.r - B.r)) return [];
  const a = (A.r * A.r - B.r * B.r + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, A.r * A.r - a * a)),
    mx = A.x + (dx * a) / d,
    my = A.y + (dy * a) / d;
  return [
    [mx + (h * dy) / d, my - (h * dx) / d],
    [mx - (h * dy) / d, my + (h * dx) / d]
  ];
}

/** Ringwellen: im lauten Teil des Takts hell und durchgezogen, im leisen gestrichelt und blass. */
function drawEchoWaves(S) {
  const loud = (S.clock % ECHO_BEAT) < ECHO_BEAT * 0.5;
  for (const w of S.waves) {
    const k = Math.min(1, (w.max - w.r) / 80),
      x = lx(w.x),
      y = lx(w.y),
      r = lx(w.r);
    if (!w.dmg) {
      // Schallstoß der Druse: nur ein heller, schneller Ring
      echoArc(x, y, r, '#ffffff', 0.8 * k, 1.5);
      continue;
    }
    const ga = w.ga || 0,
      gw = w.gw || 0;
    if (loud) {
      echoArc(x, y, r, '#ff8af0', 0.9 * k, 2, false, ga, gw);
      echoArc(x, y, r - 1.5, '#ffd8f8', 0.5 * k, 1, false, ga, gw);
    } else echoArc(x, y, r, '#c89aff', 0.35 * k, 1, true, ga, gw);
  }
}

/** Kristallfäden: Vorwarnung gepunktet mit blinkender Lücke, gespannt hell mit Knoten an den Lückenrändern. */
function drawThreads(S) {
  for (const th of S.threads) {
    const y = lx(th.y),
      g0 = lx(th.gx - th.gw / 2),
      g1 = lx(th.gx + th.gw / 2),
      L = lx(echoEdge(0, th.y)),
      Rr = lx(W - echoEdge(1, th.y));
    if (th.t < WEB.warn) {
      if (((tt * 12) | 0) % 2)
        for (let x = L; x < Rr; x += 6) if (x < g0 || x > g1) gxRect(x, y, 3, 0.5, '#e8d8ff', 0.5);
      continue;
    }
    const k = Math.min(1, (WEB.warn + WEB.live - th.t) * 3);
    for (const [a, b] of [
      [L, g0],
      [g1, Rr]
    ]) {
      gxLine(a, y, b, y, 1, '#f2eaff', 0.9 * k);
      gxGlowLine(a, y, b, y, 3, '#c89aff', 0.45 * k);
    }
    for (const gx of [g0, g1]) {
      gxCircle(gx, y, 1.5, '#ffffff', k);
      gxGlow(gx, y, 6, '#ff8af0', 0.6 * k);
    }
  }
}

/** Klangdruse: Kristallbündel mit zwei Bögen in den Pilotenfarben, die aufleuchten, wenn deren Ring sie erreicht;
 *  dünne Fäden zu den Schiffen werden hell, je gleicher beide Abstände sind (dann treffen sich die Ringe dort). */
function drawDruse(D, S) {
  const x = lx(D.x),
    y = lx(D.y);
  if (flyDuo()) {
    const [a, b] = G.players,
      da = Math.hypot(a.x - D.x, a.y - D.y),
      db = Math.hypot(b.x - D.x, b.y - D.y),
      same = clamp(1 - Math.abs(da - db) / 160, 0, 1);
    for (const p of [a, b]) gxLine(lx(p.x), lx(p.y), x, y, 0.5, p.c, 0.08 + 0.3 * same);
  }
  gxGlow(x, y, 26, '#c89aff', 0.35 + 0.15 * Math.sin(tt * 4));
  spr(SP.echoDruse, D.x, D.y, { sh: 5, fl: D.fl > 0 });
  G.players.forEach((p, i) => {
    const age = S.clock - D.hit[i];
    if (age < 0.5) echoArc(x, y, 15 + i * 2, p.c, 0.9 * (1 - age / 0.5), 1.5);
  });
}

/** Markierter Gegner (Echopaar): heller Ring mit vier Zacken. */
function drawMark(e) {
  const x = lx(e.x),
    y = lx(e.y),
    r = e.r / 2 + 4 + Math.sin(tt * 10);
  echoArc(x, y, r, '#ffffff', 0.7, 1, true);
  gxGlow(x, y, r + 4, e.pair ? '#ffffff' : '#9fe8ff', 0.4);
}

/** Resonanzbeben: violetter Schimmer, flirrende Bahnen in der Vorwarnung, fallende Kristallsplitter. */
function echoDrawQuake(ev) {
  const k = evFade(ev);
  gxGradRect('v', 0, 0, LW, LH * 0.35, [[0, '#ff8af0'], [1, 'rgba(255,138,240,0)']], 0.12 * k * (0.7 + 0.3 * Math.sin(tt * 20)), true);
  for (const L of ev.lanes) {
    const x = lx(L.x),
      w = lx(ECHO_QUAKE.lane);
    if (L.t < ECHO_QUAKE.warn) {
      const p = L.t / ECHO_QUAKE.warn;
      gxGradRect('v', x - w / 2, 0, w, LH * (0.3 + 0.7 * p), [[0, '#ff8af0'], [1, 'rgba(255,138,240,0)']], 0.18 + 0.2 * p, true);
      // Kristallzapfen an der Decke zittern
      for (let j = -2; j <= 2; j++) gxLine(x + j * 6 + Math.sin(tt * 60 + j) * 0.8, 0, x + j * 6, 8 + (j & 1) * 4, 1.5, '#ffd8f8', 0.8);
    }
  }
  for (const f of ev.fl) {
    const x = lx(f.x),
      y = lx(f.y);
    gxLine(x, y - 8, x, y, 1.5, '#c89aff', 0.5);
    gxImg(SP.echoShard.img, x - SP.echoShard.w / 2, y - SP.echoShard.h / 2);
    gxGlow(x, y, 7, '#ff8af0', 0.5);
  }
}

/** Stille: dunkler Schleier (wie der Stromausfall, js/grave.js) mit Licht nur in den Sonarringen und um die Schiffe. */
function drawStill(ev, S) {
  const k = clamp(Math.min(ev.t * 1.5, (ev.dur - ev.t) * 1.2), 0, 1),
    lights = shipLights(STILL.ship);
  for (const r of S.rings) lights.push({ x: r.x, y: r.y, r: r.r * (1.15 - 0.4 * (r.r / r.max)) });
  if (S.dr) lights.push({ x: S.dr.x, y: S.dr.y, r: 40 });
  drawDark(STILL.dark * k, lights, []);
  drawShotsInDark();
  // Die Ringe selbst leuchten über dem Schleier
  drawEchoRings(S);
  for (const e of G.en) if (e.mark > 0 && !e.dead) drawMark(e);
}

/* ---------- Bonus-Etappe Klangtunnel (ab v0.6.33 als Rhythmusspiel) ---------- */

/**
 * Flug durch einen singenden Kristalltunnel, ganz im Takt der Bonus-Musik (Takt aus SONGS.bonus, js/audio.js; das Stück
 * beginnt mit der Etappe, darum liegen die Schläge auf bo.t). Klangringe kommen nur AUF dem Schlag an: Ihre Zielmarke
 * pulsiert im Takt und zieht sich bis zum Schlag zusammen, an dem man drin sein muss. Jeder getroffene Ring spielt den
 * nächsten Ton einer kleinen Melodie (TUN_MEL), ein verpasster Ring beginnt sie von vorn (und setzt den Faktor zurück).
 * Allein kommt alle zwei Schläge ein Ring, ab der Hälfte auf jeden Schlag (Doppeltempo); am Ende jeder Phrase
 * (TUN.phrase Treffer) erklingt ein Akkord mit Zuschlag.
 * Zu zweit kommt auf jeden Schlag ein Ring, abwechselnd für Wolf und Rabe in ihrer Farbe (zählt nur für seinen
 * Piloten): Trifft jeder seinen Ring direkt nacheinander, klingt ein Akkord. Der Tunnel (Mode-7-Boden) dreht sich im
 * Takt um die Flugachse, jeder Schlag gibt einen kleinen Ruck nach vorn. Kristallsplitter schlagen zwischen den
 * Schlägen ein (auf dem "und"), mit rotem Zackenschatten, nie auf einem Ring, der gerade fällig ist. Ohne Waffen.
 */
const TUN = {
  fly: 6, // Flugzeit eines Rings aus der Tiefe in Schlägen
  r: 48, // Fangradius (logische Pixel)
  val: 6, // Credits je Ring (× Faktor)
  multMax: 4, // höchster Faktor
  step: 3, // Treffer je Faktorstufe
  phrase: 4, // allein: Akkord nach so vielen Treffern in Folge
  chord: 8, // Zuschlag für einen Akkord
  hop: [75, 170], // größter Versatz zum vorigen Ring desselben Piloten bei 1 bzw. 2 Schlägen Abstand (Schiff fliegt 190 px/s)
  double: 0.5, // allein ab diesem Anteil der Etappe ein Ring auf JEDEN Schlag (Doppeltempo, der Höhepunkt)
  shard: 3, // Splitter alle so viele Schläge (sinkt gegen Ende auf 2)
  onLine: 0.6, // Anteil der Splitter, die auf der Linie zwischen zwei Ringen einschlagen
  shardFly: 3.5, // Flugzeit eines Splitters in Schlägen (halbe Zahl: landet auf dem "und")
  roll: 0.11, // Drehung des Tunnels im Takt (Bogenmaß, eine volle Schwingung über vier Schläge)
  kick: 0.035, // Zoom-Ruck auf jedem Schlag
  medal: [0.4, 0.65, 0.88], // Medaillen (v0.6.33): Messbot Ø 85 % allein, 73 % zu zweit = Silber, gute Läufe Gold
  col: '#c89aff' // Farbe der Ringe allein (zu zweit Pilotenfarbe)
};
/** Melodie der Kombo: Töne echoTone0–4 (D-Dur-Pentatonik, js/echoart.js), eine Phrase je vier Treffer. */
const TUN_MEL = [2, 3, 4, 3, 1, 2, 0, 1, 2, 3, 4, 4, 3, 1, 2, 0];
/** Länge eines Schlags im Klangtunnel (s): Takt der Bonus-Musik. */
const tunBeat = () => 60 / SONGS.bonus.bpm;

/** Faktor bei der aktuellen Trefferserie. */
const tunMult = bo => Math.min(TUN.multMax, 1 + Math.floor(Math.max(0, bo.streak - 1) / TUN.step));

/**
 * Neuer Ring für Pilot who (-1 = allein), der auf Schlag beat ankommt. Er liegt höchstens TUN.hop vom vorigen Ring
 * desselben Piloten, auf einer ruhigen Schlangenlinie; zu zweit hat jeder seine Hälfte des Tunnels (leicht überlappend).
 */
function tunRing(bo, beat, who, two) {
  const last = bo.last[Math.max(0, who)],
    hop = TUN.hop[beat - last.at > 1 ? 1 : 0], // nach Abstand zum vorigen eigenen Ring (ein oder zwei Schläge)
    lo = who == 1 ? W / 2 - 40 : 110,
    hi = who == 0 ? W / 2 + 40 : W - 110,
    n = ++bo.rn;
  // Wunschort auf der Schlangenlinie, dann auf hop um den vorigen Ring begrenzen
  let x = (lo + hi) / 2 + Math.sin(n * 0.7 + (who == 1 ? 2 : 0)) * (hi - lo) * 0.5,
    y = H / 2 + 50 + Math.cos(n * 0.45 + who) * 140;
  const dx = x - last.x,
    dy = y - last.y,
    k = hop / Math.max(hop, Math.hypot(dx, dy));
  x = clamp(last.x + dx * k, lo, hi);
  y = clamp(last.y + dy * k, 200, H - 70);
  bo.last[Math.max(0, who)] = { x, y, at: beat };
  bo.it.push({ k: 'ring', x, y, z: BONUS_Z, v: BONUS_Z / (TUN.fly * tunBeat()), at: beat, who });
  // Erreichbar: Ring × höchster Faktor, dazu der Anteil am Akkord (zu zweit je Paar, allein je Phrase)
  bo.max += TUN.val * TUN.multMax + TUN.chord / (two ? 2 : TUN.phrase);
}

/** Ein Ring ist auf seinem Schlag angekommen: werten, Ton der Melodie spielen, Akkord prüfen. */
function tunResolve(bo, o, two) {
  // Zählt für den Piloten, dem er gehört (zu zweit), allein für jeden; wer trudelt, ist nicht dabei
  const inside = G.players.filter(p => alive(p) && !(p.stun > 0) && (o.who < 0 || p.i == o.who) && Math.hypot(p.x - o.x, p.y - o.y) < TUN.r);
  if (!inside.length) {
    if (bo.streak) sfx('no');
    bo.streak = 0;
    bo.note = 0; // die Melodie beginnt von vorn
    bo.pair = -1;
    return;
  }
  bo.streak++;
  const mult = tunMult(bo);
  for (const p of inside) bonusGain(TUN.val * mult, p.x, p.y - 20, mult > 2 ? '#ffd8f8' : '#c89aff');
  // Akkord: zu zweit der Ring direkt nach dem des Partners, allein das Ende einer Phrase
  const chord = two ? bo.pair == o.at - 1 && o.who >= 0 : bo.streak % TUN.phrase == 0;
  bo.pair = o.at;
  if (chord) {
    bonusGain(TUN.chord, o.x, o.y - 44, BONUS_GOLD);
    sfx('echoChord');
    bo.chordT = 0.4; // kurzes Aufleuchten des Tunnels (Kamera und Marken)
    if (two) bo.pair = -1; // ein Akkord je Paar
  } else sfx('echoTone' + TUN_MEL[bo.note % TUN_MEL.length]);
  bo.note++;
  pfxNet('hit', o.x, o.y);
}

BONUS_GAMES.tunnel = {
  name: 'Klangtunnel',
  fire: false,
  // Medaillen (v0.6.33, tools/balance.mjs bonus tunnel): siehe TUN.medal
  medal: TUN.medal,
  tilt: 0.5,
  /** Mode-7-Kamera: der Tunnel schwingt im Takt um die Flugachse (vier Schläge hin und her), jeder Schlag ein Ruck. */
  cam(bo) {
    const B = tunBeat(),
      f = (bo.t % B) / B;
    return { rot: Math.sin((bo.t / (4 * B)) * TAU) * TUN.roll, zoom: 1 + TUN.kick * (1 - f) ** 3 + (bo.chordT || 0) * 0.08 };
  },
  /**
   * Vorführbild: allein folgt der Geist einer Linie aus drei Klangringen und weicht dem Splitter aus; zu zweit holen die
   * Geister abwechselnd ihre Ringe in ihrer Farbe.
   */
  demo(two) {
    const y0 = H - 110,
      gate = (x, y, at, who) => ({ x, y, r: TUN.r, at, k: 'gate', who });
    if (!two)
      return {
        paths: [[[W / 2, y0], [W / 2 - 80, H - 170], [W / 2 + 10, H - 230], [W / 2 + 100, H - 260]]],
        good: [gate(W / 2 - 80, H - 170, 0.33), gate(W / 2 + 10, H - 230, 0.66), gate(W / 2 + 100, H - 260, 1)],
        bad: [{ x: W / 2 + 150, y: H - 170, r: 26, at: 0.55, k: 'shadow' }]
      };
    return {
      paths: [
        [[W / 2 - 60, y0], [W / 2 - 150, H - 180], [W / 2 - 90, H - 250]],
        [[W / 2 + 60, y0], [W / 2 + 120, H - 200], [W / 2 + 160, H - 260]]
      ],
      good: [gate(W / 2 - 150, H - 180, 0.5, 0), gate(W / 2 + 120, H - 200, 0.62, 1), gate(W / 2 - 90, H - 250, 0.88, 0), gate(W / 2 + 160, H - 260, 1, 1)],
      bad: []
    };
  },
  start(bo) {
    bo.beat = 0; // letzter erreichter Schlag
    bo.streak = 0;
    bo.note = 0; // Stelle in der Melodie
    bo.pair = -1; // Schlag des zuletzt getroffenen Rings (für den Akkord zu zweit)
    bo.rn = 0; // Zähler der Ringe (Schlangenlinie)
    bo.chordT = 0;
    // Startpunkte der Schlangenlinien: dort, wo die Schiffe stehen
    bo.last = G.players.map(p => ({ x: p.x, y: H / 2 + 50, at: 0 }));
    if (!bo.last[1]) bo.last[1] = { x: W / 2 + 60, y: H / 2 + 50, at: 0 };
  },
  update(bo, dt) {
    const B = tunBeat(),
      prog = bonusProgress(bo),
      live = G.players.filter(alive),
      two = live.length > 1;
    bo.chordT = Math.max(0, bo.chordT - dt);
    // Neuer Schlag erreicht: Ring für den Schlag in TUN.fly Schlägen anlegen (allein nur auf jeden zweiten)
    const now = Math.floor(bo.t / B);
    while (bo.beat < now) {
      bo.beat++;
      const at = bo.beat + TUN.fly,
        // Ankunft muss in die Spielzeit fallen (bonusSpawning prüft den Anfang, das Ende hier über at)
        ok = bonusSpawning(bo) && at * B < bo.dur - 0.5;
      if (ok && (two || at % 2 == 0 || at * B > bo.dur * TUN.double)) tunRing(bo, at, two ? at % 2 : -1, two);
      // Splitter auf dem "und" zwischen zwei Schlägen
      if (ok && bo.beat % Math.max(2, Math.round(TUN.shard - prog)) == 0) tunShard(bo, B, live);
    }
    for (const o of bo.it) {
      if (o.k == 'ring') {
        o.z = (BONUS_Z * (o.at * B - bo.t)) / (TUN.fly * B); // genau auf dem Schlag bei 0
        if (o.z > 0) continue;
        o.dead = 1;
        tunResolve(bo, o, two);
      } else {
        o.z -= o.v * dt;
        if (o.z > 0) continue;
        o.dead = 1;
        explode(o.x, o.y, 12, '#e8d8ff');
        sfx('shatter');
        for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    const B = tunBeat(),
      f = (bo.t % B) / B,
      pulse = (1 - f) ** 2; // auf dem Schlag hell, klingt bis zum nächsten ab
    for (const o of bo.it) {
      const near = 1 - o.z / BONUS_Z,
        P = bonusProj(o.x, o.y, o.z);
      if (o.k == 'ring') {
        const col = o.who >= 0 ? bonusPilotCol(o.who) : TUN.col,
          left = o.at - bo.t / B; // Schläge bis zur Ankunft
        if (!front) {
          // Zielmarke, dazu auf jedem Schlag eine Welle, die von der Marke ausgeht (hört man und sieht man)
          bonusGateMark(o.x, o.y, TUN.r, 1, col, near);
          const w = lx(TUN.r) * (1 + f * 0.6);
          gxRing(lx(o.x), lx(o.y), w, w, col, 0.5 * pulse * near);
          // Letzte Schläge vor der Ankunft als Punkte um die Marke (3 · 2 · 1), ohne Schrift
          if (left <= 3)
            for (let j = 0; j < Math.ceil(left); j++) gxRect(lx(o.x) - 4 + j * 4, lx(o.y) + lx(TUN.r) + 3, 2, 2, col, 0.9);
        }
        if (front != o.z < 25) continue;
        const r = lx(TUN.r * P.s),
          beat = 0.6 + 0.4 * pulse;
        echoArc(lx(P.x), lx(P.y), r, TUN.col, (0.4 + near * 0.5) * beat, 1.5);
        echoArc(lx(P.x), lx(P.y), r - 2, o.who >= 0 ? col : '#ffd8f8', (0.25 + near * 0.5) * beat, 1);
        gxGlow(lx(P.x), lx(P.y), r * 1.3, o.who >= 0 ? col : '#ff8af0', (0.1 + near * 0.2) * beat);
      } else {
        // Splitter: roter Zackenschatten am Landepunkt (Signal-System), das Kristallbild fliegt heran
        if (!front) bonusShadow(o.x, o.y, o.size * 0.8, near);
        if (front == o.z < 25) bonusImg(SP.echoShard.img, o.x, o.y, o.z, o.size);
      }
    }
    if (!front) {
      // Ringe eines Piloten in Reihenfolge verbinden: man liest die Linie, die man im Takt abfliegt
      for (const who of G.n > 1 ? [0, 1] : [-1]) bonusChainLine(bo.it.filter(o => o.k == 'ring' && o.who == who), who >= 0 ? bonusPilotCol(who) : TUN.col, 260);
    }
    // Faktor als Lichtpunkte unter den Schiffen (ohne Schrift)
    if (front && bo.streak)
      for (const p of G.players) {
        if (!alive(p)) continue;
        const mult = tunMult(bo);
        for (let j = 0; j < mult; j++) gxRect(lx(p.x) - mult * 1.5 + j * 3, lx(p.y) + 12, 2, 2, '#ffd8f8', 0.95);
      }
  }
};

/**
 * Kristallsplitter, der auf dem "und" nach dem aktuellen Schlag plus Flugzeit einschlägt. Meist liegt er auf der Linie
 * zwischen zwei Ringen eines Piloten (man muss die Kurve anders nehmen), sonst nahe einem Piloten; nie in der Fangzone
 * eines Rings, der um diese Zeit fällig ist.
 */
function tunShard(bo, B, live) {
  const hitT = bo.t + TUN.shardFly * B, // Einschlag (Etappenzeit): Aufruf auf dem Schlag + 3,5 Schläge = auf dem "und"
    size = R(28, 40),
    // Ringe, zwischen denen der Splitter einschlägt (je Pilot der davor und der danach fällige)
    lines = [];
  for (const who of new Set(bo.it.filter(o => o.k == 'ring').map(o => o.who))) {
    const own = bo.it.filter(o => o.k == 'ring' && o.who == who),
      a = own.filter(o => o.at * B <= hitT).sort((p, q) => q.at - p.at)[0],
      b = own.filter(o => o.at * B > hitT).sort((p, q) => p.at - q.at)[0];
    if (a && b) lines.push([a, b]);
  }
  for (let tryNo = 0; tryNo < 8; tryNo++) {
    let x, y;
    if (tryNo < 4 && lines.length && Math.random() < TUN.onLine) {
      // Auf der Linie zwischen zwei Ringen, etwas zur Seite versetzt
      const [a, b] = pick(lines),
        k = R(0.35, 0.65);
      x = a.x + (b.x - a.x) * k + R(-18, 18);
      y = a.y + (b.y - a.y) * k + R(-14, 14);
    } else {
      const aim = tryNo < 4 && live.length ? pick(live) : null;
      x = aim ? aim.x + R(-30, 30) : R(60, W - 60);
      y = aim ? aim.y + R(-30, 30) : R(160, H - 40);
    }
    x = clamp(x, 60, W - 60);
    y = clamp(y, 140, H - 40);
    const blocked = bo.it.some(o => o.k == 'ring' && Math.abs(o.at * B - hitT) < 1.2 * B && Math.hypot(o.x - x, o.y - y) < TUN.r + size * 0.5);
    if (blocked) continue;
    bo.it.push({ k: 'shard', x, y, z: BONUS_Z, v: BONUS_Z / (TUN.shardFly * B), size });
    return;
  }
}

/* ---------- Wellenskript und Bauplan (WAVES, js/game.js; BAU, js/terrain.js) ---------- */

// Sektor 10 · Echogrotte (Wahl auf Ebene 1): Schallflatterer zeigen sich nur im
// Sonar, Stimmgabeltürme senden Ringwellen im Takt, Kristallschnecken klingen nach einem Treffer weich, Drusenaugen in
// der Wand trifft nur ein Bandenschuss; Kristallbrocken (rocks), Kristallkapseln (crates), Klangschranken (laser).
// Ereignis Stille (event2) zur Mitte der ersten Hälfte, Mini-Boss Kristallweber, danach Ereignis Resonanzbeben.
WAVES[9] = [
  '2 flutter m', '5 darts twin', '8 rocks', '10 geode', '12 fork l', '15 snail', '18 flutter twin', '21 spores m',
  '24 fork r', '27 crates', '30 snail big', '33 geode big', '36 jelly m', '40 event2', '41 flutter m', '44 laser',
  '47 fork twin', '50 snail m', '53 darts m big', '56 geode', '59 flutter twin', '63 rocks big', '67 split m',
  // Atempause, dann Mini-Boss
  '79 mini',
  '85 event', '88 flutter twin', '91 fork m', '94 snail big', '97 geode big', '100 darts twin', '103 laser',
  '106 flutter m big', '109 fork twin', '112 snail m', '115 split twin', '118 geode', '121 fork l', '124 flutter twin',
  '127 snail twin', '130 darts m big', '133 fork m big'
];

// Sektor 10 · Echogrotte (ab v0.4.42): Kristallschlucht mit Klangschranke (Wände werfen Schüsse zurück), Kristallsäulen
// als Inseln (Banden mitten im Feld), Spaltwand aus Kristall, an der beide Spuren über Bande schießen
BAU[9] = [
  { t: 9, k: 'pinch', len: 780, gap: 340, wig: 110, turns: 1, items: [{ at: 130, k: 'coins', hug: 'wall', n: 7 }, { at: 420, k: 'gate' }] },
  { t: 26, k: 'coins', n: 8 },
  { t: 34, k: 'isles', len: 0, n: 5 },
  { t: 53, k: 'coins', n: 8 },
  { t: 62, k: 'gate' },
  { t: 68, k: 'coins', n: 7 },
  {
    t: 100,
    k: 'spine',
    len: 840,
    hw: 54,
    items: [
      { at: 90, k: 'coins', hug: 'spine', n: 7 },
      { at: 420, k: 'gate', lane: 0 },
      { at: 420, k: 'gate', lane: 1 }
    ]
  },
  { t: 121, k: 'coins', n: 8 }
];
