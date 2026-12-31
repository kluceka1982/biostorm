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
/** Wandbreite mit Stufen und Fasen im Mech-Sektor, weich im Bio-Sektor.
    Im Tiefenschlund sind die "Wände" Wolkenbänke: schmaler, damit das offene Wolkenmeer weit wirkt. */
function wallF(d, s) {
  if (PAL.th == 'deep') return rawW(d, s) * 0.7 - 4;
  if (PAL.th != 'mech' && PAL.th != 'grave') return rawW(d, s); // Wrackfeld gestuft wie die Station
  const sg = 120,
    b = Math.floor(d / sg),
    f = d - b * sg,
    q = x => Math.max(0, Math.round(rawW(x, s) / 12) * 12 + 6),
    v0 = q(b * sg),
    v1 = q((b + 1) * sg);
  return f < sg - 30 ? v0 : v0 + ((v1 - v0) * (f - (sg - 30))) / 30;
}
/** Linke und rechte Wandkante an Höhe y (in logischen Koordinaten). Engpässe und Slalom-Zähne aus js/terrain.js formen mit. */
const wallL = y => WK * (Math.max(0, wallF(SC - y, 0), terWall(SC - y, 0)) + evSqueeze(0, SC - y)) + bossWall(),
  wallR = y => WK * (Math.max(0, wallF(SC - y, 1), terWall(SC - y, 1)) + evSqueeze(1, SC - y)) + bossWall(); // evSqueeze: Herzschlag je Seite (js/events.js), bossWall: Fleischwände im Finale (js/boss.js)
/** Checkpoint vor dem Boss (nur beim Gastgeber, nicht im Spielzustand G, damit er nicht übers Netz geht). */
let CKPT = null;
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
    // Etappe 3 (js/weapons.js): Hauptwaffe, neue Module, Ladeschuss, Zeit seit dem letzten Treffer
    wpn: 'plasma',
    regen: 0,
    magnet: 0,
    refl: 0,
    reflT: 0,
    chg: 0,
    calm: 0,
    // Resonanz (js/reso.js): Leiste, Rest der Überladung, Zeitfenster für den Gleichklang
    rs: 0,
    ro: 0,
    rsw: 0,
    rapid: 0,
    inv: 2,
    dead: 0,
    out: false,
    hf: 0,
    dx: 0,
    // Fluggefühl (js/flight.js): Rest der Ausweichrolle, ihre Ladezeit und Richtung, geglättetes Tempo, Schub
    rl: 0,
    rcd: 0,
    rdx: 0,
    rdy: 0,
    fvx: 0,
    fvy: 0,
    thr: 0,
    da: 0,
    alt: false,
    bombs: 2, // Pulsbomben (zweiter Knopf), höchstens BOMB_MAX
    bombT: 0, // Sperrzeit nach einer Bombe
    cx: 0, // Rettungskapsel nach dem letzten Leben (nur zu zweit): Position und Rettungsfortschritt 0..REVIVE_TIME
    cy: 0,
    rev: 0,
    c: i ? '#ffb02e' : '#38e8ff'
  };
}
/**
 * Startet ein neues Spiel mit n Piloten (gemeinsame Kasse G.cash).
 * mode: leer = normaler Lauf, 'rush' Bossjagd, 'arcade' Bonus-Arcade, 'school' Flugschule (js/meta.js, js/school.js).
 * Jeder Lauf bekommt drei Aufträge und CONTINUES Continues; die Piloten starten mit ihrer Hangar-Wahl.
 */
function newGame(n, mode = '', start = true) {
  G = { n, mode, level: 0, cash: 0, players: [], conts: CONTINUES, contUsed: 0, note: [] };
  // Schwierigkeitsstufe des Laufs (js/diff.js): allein Solo, zu zweit die im Titel gewählte Koop-Stufe.
  // Flugschule fliegt nie auf Hart.
  G.diff = mode == 'school' ? (n < 2 ? 'solo' : 'duo') : diffPick(n);
  // Geflogener Weg (Sektor-Indizes je Ebene): normal ab Brutnest, die Sternenkarte trägt die Wahl ein;
  // die Bossjagd fliegt sechs zufällige Sektoren (rushRoute, js/meta.js)
  G.route = mode == 'rush' ? rushRoute() : [0];
  G.xtra = ''; // Extra des laufenden Sektors von der Sternenkarte (STAR_XTRA)
  G.cut = mode == 'rush' ? [] : starCuts(); // fehlende Verbindungen der Sternenkarte in diesem Lauf (js/starmap.js)
  for (let i = 0; i < n; i++) {
    const p = mkP(i, n);
    metaPilot(p);
    G.players.push(p);
  }
  diffSetup(); // Leben und Continues nach Stufe (js/diff.js)
  G.tasks = mode == 'school' || mode == 'arcade' ? [] : pickTasks();
  TAGIN = null;
  if (!start) return; // Bossjagd und Fortsetzen beginnen stattdessen beim Händler
  // Allererster normaler Lauf: erst der Story-Vorspann (js/story.js), danach der erste Sektor
  if (storyFirst(mode)) startStory('pro', 'level');
  else startLevel();
}
/** Startet Sektor L: Thema, Musik, Wellen zurücksetzen. */
function startLevel() {
  PAL = curSec();
  // Extra von der Sternenkarte übernehmen (js/starmap.js); ein Continue im selben Sektor behält es.
  // Kasse merken für die Extra-Prämie am Sektorende.
  if (G.xtraNext != null) {
    G.xtra = G.xtraNext;
    G.xtraNext = null;
  }
  G.cash0 = G.cash;
  Object.assign(G, {
    t: 0,
    revUsed: 0, // Rettungen aus der Kapsel in diesem Sektor (Koop Hart: nur eine, js/diff.js)
    D: 1 + lvStep() * 0.4, // nur noch für die Bosse (v0.3.13: 0,4 statt 0,3 je Stufe für eine spürbare Steigerung)
    script: waveScript(),
    wi: 0, // nächster Eintrag im Wellenskript
    wt: 0, // Zeit im Wellenskript
    later: [], // verspätete Spiegelwellen (solo)
    combo: 0,
    comboT: 0,
    en: [],
    pb: [],
    eb: [],
    pk: [],
    ft: [],
    boss: null,
    phase: 'waves',
    banner: 3.5,
    clearT: 0,
    clearSnd: 0,
    shake: 0, // Beben zurücksetzen: ein Rest vom letzten Boss ließ sonst den ganzen nächsten Sektor wackeln
    overT: 0,
    warnT: 0,
    sv: 60
  });
  sectorReset(); // Hindernisse, Pfützen, Wracks, Ereignis (js/sector.js)
  // Wellenphase endet 6 s nach der letzten Welle (Fortschrittsbalken in der Seitenleiste)
  G.len = G.script[G.script.length - 1].t + 6;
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
    // Rettungskapsel eines ausgeschiedenen Piloten treibt im neuen Sektor unten in der Mitte
    p.cx = W / 2;
    p.cy = H - 140;
    p.rev = 0;
  });
  state = 'play';
  paused = false;
  setSong(PAL.song);
  sfx('start');
  metaSectorStart(); // Zähler für Abzeichen und Aufträge (js/meta.js)
  CKPT = mkCheckpoint(0); // Continue nach einem Game Over in den Wellen: ab Sektorbeginn
  if (G.mode == 'rush') startWarn(); // Bossjagd: keine Wellen, gleich der Boss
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
const ebs = () => 150 + lvStep() * 20;
/** Feuert einen gegnerischen Schuss von (x, y) in Richtung a. */
const eShot = (x, y, a, s) => {
  G.eb.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s });
  sfx('eshot', 0, false, x);
};
/** Gegner e schießt auf den nächsten Spieler, optional n Schüsse gefächert. */
function aim(e, spread, n = 1) {
  const p = target(e.x, e.y),
    a = Math.atan2(p.y - e.y, p.x - e.x);
  for (let j = 0; j < n; j++) eShot(e.x, e.y, a + (j - (n - 1) / 2) * spread, ebs());
}
/* ---------- Feuer der normalen Gegnerwellen (Bosse nutzen aim/ring/eShot direkt und bleiben unverändert) ---------- */

/** Tempo der Wellen-Schüsse aus der Balance-Tabelle: langsamer als bei den Bossen, damit man ausweichen kann. */
const waveShotSpeed = () => bal().shot;
/** Höchstzahl gegnerischer Kugeln im Bild während der Wellen (Balance-Tabelle, Sektor 1: 14, 2: 20, 3: 26). */
const waveShotCap = () => bal().cap;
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
/**
 * Explosion bei (x, y): Stärke n, Farbe c, big = große Explosion, mat = Trümmer-Material
 * ('M' Metall, 'B' Bio, 'H' Kruste, sonst das des Sektors). Die Partikel kommen aus js/particles.js;
 * online geht ein kleines Ereignis an den Gast, der die Explosion selbst erzeugt.
 */
function explode(x, y, n, c, big, mat) {
  if (NET && NET.on && NET.role == 'host')
    NET.ev.push(['x', Math.round(x), Math.round(y), n, c, big ? 1 : 0, mat || '']);
  pfxExplosion(x, y, n, c, big, mat);
}
/** Schwebender Text (z. B. +50 Credits). */
const fText = (x, y, s, c) => G.ft.push({ x, y, s, c, t: 1.2 });

/* ---------- Gegner als Datensätze ---------- */

/**
 * Grundwerte aller Gegnerarten: r Trefferradius, hp Lebensenergie (wird mit der Balance-Tabelle multipliziert),
 * val Credits beim Abschuss, pts Punkte, drop Chance auf ein Pickup
 * (0.5.0 vorsichtig gesenkt: kleine Gegner 3,5 % → 2,5 %, große 30 % → 22 %).
 * Neue Gegnerarten: hier eintragen, Verhalten in updEnemies(), Aussehen in drawEnemy() (js/render.js).
 */
const ENEMY = {
  seg: { r: 10, hp: 1.5, val: 2, pts: 50, drop: 0.025 },
  spore: { r: 12, hp: 2, val: 5, pts: 100, drop: 0.025 },
  jelly: { r: 20, hp: 9, val: 20, pts: 400, drop: 0.22 },
  dart: { r: 10, hp: 1, val: 4, pts: 150, drop: 0.025 },
  barn: { r: 13, hp: 4, val: 10, pts: 200, drop: 0.025 },
  split: { r: 24, hp: 12, val: 15, pts: 500, drop: 0.22 },
  mini: { r: 8, hp: 1, val: 2, pts: 50, drop: 0, fixedHp: true }
};

/**
 * Energiefaktor der Schwierigkeitsstufe für Wellen-Gegner (js/diff.js): Mini-Bosse (mini-Flag beim Anlegen) und ihre
 * Teile bleiben außen vor, deren Energie regeln COOP_HP und miniHp in spawnMini (js/sector.js).
 */
const mkEWaveK = (k, extra) => (extra.mini || DIFF_NOWAVE.has(k) ? 1 : diffK('waveHp'));
/** Legt einen Gegner der Art k an; extra überschreibt oder ergänzt Werte (Position, Bewegung …). */
function mkE(k, extra = {}) {
  const d = ENEMY[k];
  return {
    k,
    r: d.r,
    hp: d.fixedHp ? d.hp : d.hp * bal().hp * mkEWaveK(k, extra),
    val: d.val,
    pts: d.pts,
    flash: 0,
    ...extra
  };
}

/* ---------- Balance je Sektor-Ebene an einer Stelle (die Schwierigkeitsstufen Solo/Koop Normal/Koop Hart stehen in js/diff.js) ---------- */

/**
 * Balance-Tabelle je Sektor (Phil: ein gut abgestimmter Grad, keine Auswahl).
 * hp Faktor Gegnerleben · fire Faktor Feuerrate der Wellen · shot Kugeltempo in px/s ·
 * cap höchstens so viele Gegnerkugeln gleichzeitig · drop Faktor Pickup-Chance ·
 * count Faktor für die Größe der Grund-Formationen (Würmer, Sporen, Pfeile, Quallen) ·
 * echo Chance, dass eine Welle 1,5 s später gespiegelt ein zweites Mal kommt (gilt für alle Gegnerarten).
 * v0.3.13 nach Phils Spieltest ("viel zu leicht, zu wenig Monster, keine Steigerung"): deutlich mehr Gegner,
 * schnelleres Feuer und eine steile Steigerung von Sektor zu Sektor.
 * Bosse nutzen weiter G.D und ebs() (js/boss.js), damit ihre Taktik-Abstimmung unverändert bleibt.
 */
const BAL = [
  { hp: 1.0, fire: 1.35, shot: 135, cap: 20, drop: 0.8, count: 1.0, echo: 0.2 }, // Ebene 0 · Brutnest
  { hp: 1.35, fire: 1.75, shot: 150, cap: 26, drop: 0.75, count: 1.15, echo: 0.4 }, // Ebene 1 · Tiefenschlund oder Frostschweif
  { hp: 1.75, fire: 2.15, shot: 165, cap: 32, drop: 0.7, count: 1.3, echo: 0.6 }, // Ebene 2 · Station Kerberos oder Schiffsfriedhof
  { hp: 2.3, fire: 2.6, shot: 180, cap: 40, drop: 0.7, count: 1.5, echo: 0.8 } // Ebene 3 · Befallener Kern
];
/** Wellenarten, die nie doppelt kommen: Mini-Boss, Ereignis und Hindernisse. */
const NO_ECHO = new Set(['mini', 'event', 'event2', 'rocks', 'crates', 'laser', 'vine']);
/**
 * Kanonen-Kapseln ('P') heben die Hauptwaffe höchstens bis zu dieser Stufe; Stufe 4 und 5 gibt es nur beim Händler
 * (Balance-Durchgang v0.3.9: im Bot-Test war man sonst schon nach Sektor 2 durch Kapseln auf Stufe 5 und die Bosse
 * lagen in 15 s). Eine beim Abschuss verlorene Stufe (Kapsel mit own) holt man immer zurück, auch über dieser Grenze.
 */
const POWER_PICK_MAX = 2; // v0.3.13: 2 statt 3, Phil fand den Machtzuwachs zu schnell
/** Anteile der Pickup-Arten beim Abschuss: P Kanone, E Schild, R Schnellfeuer, B Pulsbombe (Kanone seltener als früher). */
const DROP_POOL = ['P', 'E', 'E', 'E', 'R', 'R', 'B'];

/**
 * Schwierigkeitsstufe des laufenden Sektors (step aus LV, js/core.js): 0 Brutnest, 0,5 Tiefenschlund,
 * 1 Kerberos, 2 Kern. Nach dem Sieg (zweite Runde) kommen je Runde 3 Stufen dazu, wie vorher mit drei Sektoren.
 * Bosse (G.D, Trefferpunkte) und einige Wellenwerte rechnen damit statt mit der reinen Sektornummer.
 */
function lvStep() {
  return curSec().step + Math.floor(G.level / runStages()) * 3;
}
/** Balance-Werte des aktuellen Sektors; nach dem Sieg (zweite Runde) wird jede Runde etwas härter. */
function bal() {
  const b0 = starXtraBal(BAL[stageOf() % BAL.length]), // Extra von der Sternenkarte (js/starmap.js)
    round = Math.floor(G.level / runStages()),
    // Feuerrate und Kugeltempo nach Schwierigkeitsstufe (js/diff.js); die Energie regelt mkE nur für Wellen-Gegner
    b = { ...b0, fire: b0.fire * diffK('fire'), shot: b0.shot * diffK('shot') };
  if (!round) return b;
  return {
    hp: b.hp * (1 + 0.3 * round),
    fire: b.fire * (1 + 0.2 * round),
    shot: b.shot + 15 * round,
    cap: b.cap + 6 * round,
    drop: b.drop,
    count: b.count * (1 + 0.2 * round),
    echo: Math.min(1, b.echo + 0.2 * round)
  };
}

/* ---------- Wellenskripte: feste Abfolge je Sektor mit leichten Zufallsvarianten ---------- */

/**
 * Ein Eintrag je Welle: "Sekunde Art Optionen". Arten: worm spores jelly darts barn split,
 * dazu die Sektor-Arten, Hindernisse (rocks crates laser), event und mini aus js/sector.js.
 * Optionen: l / m / r = linke Seite, Mitte, rechte Seite (mit etwas Zufall), cross = Wurm quert das Feld,
 * twin = dieselbe Welle gespiegelt auf beiden Seiten (zu zweit gleichzeitig, solo 3 s versetzt),
 * big = eine Formation mehr als üblich.
 * Ablauf je Sektor: ruhiger Einstieg, Steigerung, kurze Atempause, Großwelle, Auslaufen, dann Boss.
 */
const WAVES = [
  // Sektor 1 · Brutnest: Würmer und Sporen lehren das Ausweichen; Brutsäcke, Spucker, Ranken und Käfer bringen Druck,
  // Gewebeknoten (rocks) blockieren den Weg. Mini-Boss Brutmutter zur Mitte, danach Ereignis Gewebefeld.
  // Herzschlag (event2) dreimal, jedes Mal stärker (v0.5.5, Phil; Stufen in BEAT_LVL, js/events.js).
  [
    '2 spores m', '6 rocks', '9 worm l', '13 brood l', '16 worm r', '20 spores twin', '24 spitter m', '27 barn',
    '31 darts m', '34 rocks big', '37 beetle m', '40 event2', '41 worm cross', '44 vine', '47 jelly m', '51 crates', '53 darts twin',
    '57 brood r', '60 spitter l', '62 event2', '63 beetle twin', '68 spores twin', '72 split m',
    // Atempause, dann Mini-Boss (das Skript wartet, bis er besiegt ist)
    '80 mini',
    '86 worm twin', '89 event', '92 spores m', '96 darts twin', '99 vine', '102 jelly m', '105 spitter twin',
    '109 beetle m', '112 split l', '113 event2', '116 worm cross', '119 brood twin', '122 darts m big', '126 jelly twin',
    '129 spitter m', '133 split r'
  ],
  // Sektor 2 · Tiefenschlund: Sturmrochen, Gasblasen, Funkenquallen und Tintenfische in den Wolken eines Gasriesen;
  // Schwebefelsen (rocks), Leuchtkapseln (crates) und Blitzschranken (laser). Mini-Boss Leitrochen, danach Sturmfront.
  [
    '2 jelly m', '5 ray l', '9 bloat', '12 spores twin', '15 rocks', '18 arc m', '21 ray r', '24 darts m', '27 squid m',
    '30 bloat big', '33 worm cross', '36 laser', '39 arc twin', '40 event2', '42 jelly twin', '45 squid l', '48 ray twin', '51 crates',
    '54 split m', '57 bloat', '60 arc m', '63 darts twin', '67 squid r', '70 rocks big',
    // Atempause, dann Mini-Boss
    '80 mini',
    '86 event', '89 ray twin', '93 bloat big', '96 arc twin', '99 squid m', '102 jelly m', '105 laser', '108 darts m big',
    '111 ray l', '114 split twin', '117 squid twin', '120 bloat', '123 arc m', '126 worm cross', '129 ray twin',
    '133 jelly twin'
  ],
  // Sektor 3 · Station Kerberos: Raketen, Geschütztürme, Minenleger, Panzerdrohnen und Schildträger;
  // Stahlträger (rocks) und Laserschranken (laser). Mini-Boss Panzerzug, danach Ereignis Alarm mit Schotten.
  [
    '2 darts m', '5 rocks', '8 turret m', '12 barn', '15 darts l', '18 miner l', '22 spores twin', '25 laser',
    '29 turret twin', '33 shieldm m', '34 darts m', '38 crates', '40 event2', '40 jelly m', '44 adrone m', '48 miner r', '51 laser',
    '54 split m', '57 rocks big', '60 turret m', '63 shieldm l', '64 jelly r', '68 darts twin',
    // Atempause, dann Mini-Boss
    '78 mini',
    '84 event', '86 turret twin', '90 darts m big', '94 adrone twin', '98 laser', '101 miner l', '104 split r',
    '107 shieldm m', '108 darts twin', '112 worm cross', '115 turret twin', '118 adrone m', '121 jelly twin',
    '124 miner r', '127 laser', '129 split twin', '133 darts m'
  ],
  // Sektor 4 · Befallener Kern: Wirte, Hybrid-Türme, Parasiten und Nervenknoten zwischen allem Bekannten;
  // Trümmer (rocks) und Wucherungen (crates). Mini-Boss Säurespeier, danach Ereignis Trümmerfeld.
  [
    '2 worm twin', '5 rocks', '8 host m', '10 darts twin', '14 jelly m', '17 parasite m', '20 split l', '23 hybrid',
    '26 worm cross', '29 nerve m', '32 darts m big', '35 crates', '37 host twin', '40 event2', '40 laser', '43 jelly twin',
    '46 parasite twin', '50 hybrid', '53 split twin', '56 rocks big', '59 nerve l', '62 darts m big', '66 parasite m',
    '70 worm cross',
    // Atempause, dann Mini-Boss
    '80 mini',
    '86 event', '88 split twin', '92 host twin', '95 darts twin big', '99 hybrid', '101 nerve m', '104 parasite twin',
    '107 jelly twin', '110 laser', '113 worm cross', '116 host m', '118 split m', '121 parasite m', '124 darts twin',
    '127 nerve r', '130 split twin', '134 spores m'
  ],
  // Sektor 5 · Frostschweif (Wahl auf Ebene 1 statt Tiefenschlund): Splitterdrohnen stürzen, Frostspinner werfen
  // Netze, Spiegelkristalle werfen Schüsse zurück, Kometenbrocken zerfallen; Eisbrocken (rocks), Eiskapseln (crates),
  // Frostschranken (laser). Mini-Boss Gletscherkrabbe, danach Ereignis Eissturm.
  [
    '2 shard m', '5 spores twin', '8 rocks', '11 spinner l', '14 comet', '17 darts m', '20 shard twin', '23 mirror m',
    '26 worm cross', '29 crates', '32 spinner r', '35 comet big', '38 shard m', '40 event2', '41 laser', '44 mirror twin',
    '47 jelly m', '50 shard twin', '53 comet', '57 spinner m', '60 split m', '63 rocks big', '67 shard m big',
    // Atempause, dann Mini-Boss
    '80 mini',
    '86 event', '89 shard twin', '92 mirror m', '95 comet big', '98 spinner twin', '101 darts twin', '104 laser',
    '107 shard m big', '110 mirror l', '113 comet', '116 split twin', '119 spinner m', '122 shard twin', '125 comet big',
    '128 mirror r', '131 darts m big', '134 shard twin'
  ],
  // Sektor 6 · Schiffsfriedhof (Wahl auf Ebene 2 statt Kerberos): Bergungsdrohnen suchen mit Scheinwerfern, tote
  // Geschütze fahren hoch, Treibminen zünden, Enterkapseln stürzen; Rumpfstücke (rocks), Bergungscontainer (crates),
  // Laserschranken (laser). Mini-Boss Abschleppkreuzer, danach Ereignis Stromausfall.
  [
    '2 salv m', '5 darts twin', '8 rocks', '11 dturret m', '14 dmine', '17 boarder l', '20 salv twin', '23 jelly m',
    '26 laser', '29 dturret twin', '32 boarder r', '35 crates', '37 dmine big', '40 event2', '40 salv m', '43 split m',
    '46 boarder twin', '49 rocks big', '52 dturret m', '55 darts m big', '58 salv twin', '61 dmine', '64 boarder m',
    '68 turret m',
    // Atempause, dann Mini-Boss
    '78 mini',
    '84 event', '87 dturret twin', '90 boarder twin', '94 dmine big', '97 darts twin', '100 laser', '103 salv twin',
    '106 boarder m', '109 split twin', '112 dturret m', '115 dmine', '118 jelly twin', '121 boarder twin',
    '124 salv m', '127 dturret twin', '130 darts m big', '133 boarder r'
  ],
  // Sektor 7 · Glutschmiede (Wahl auf Ebene 1): Schlackenkäfer platzen in Glut, Funkenwerfer sprühen Bögen,
  // Lavaschlangen springen aus dem Boden, Hammerdrohnen stoßen herab; Schlackebrocken (rocks), Glutkapseln (crates),
  // Hitzeschranken (laser). Mini-Boss Feuerwalze, danach Ereignis Lavaflut.
  [
    '2 slag m', '5 darts twin', '8 rocks', '11 sparker l', '14 magma', '17 worm cross', '20 hammer m', '23 slag twin',
    '26 crates', '29 sparker r', '32 magma big', '35 jelly m', '38 hammer twin', '40 event2', '41 laser', '44 slag m big',
    '47 split m', '50 sparker twin', '53 magma', '57 hammer m', '60 darts m big', '63 rocks big', '67 slag twin',
    // Atempause, dann Mini-Boss
    '80 mini',
    '86 event', '89 sparker twin', '92 hammer m', '95 slag m big', '98 magma big', '101 darts twin', '104 laser',
    '107 sparker m', '110 hammer twin', '113 slag m', '116 split twin', '119 magma', '122 sparker l', '125 hammer m big',
    '128 slag twin', '131 darts m big', '134 magma big'
  ],
  // Sektor 8 · Singularität (Wahl auf Ebene 2): Umkreiser, Linsenaugen lenken Schüsse ab, Riftlinge springen,
  // Kollapssterne implodieren; alles unter dem Zug des Lochs. Trümmer (rocks), Sternkapseln (crates), Schranken (laser).
  // Mini-Boss Ereigniswächter, danach Ereignis Gravitationswelle.
  [
    '2 orbiter m', '5 spores twin', '8 rocks', '11 lens l', '14 rift', '17 collapsar m', '20 orbiter twin', '23 darts m',
    '26 laser', '29 lens r', '32 rift big', '35 crates', '37 collapsar big', '40 event2', '41 orbiter m', '44 split m',
    '47 rift', '50 lens twin', '53 jelly m', '56 collapsar m', '59 orbiter twin', '63 rocks big', '67 darts twin',
    // Atempause, dann Mini-Boss
    '78 mini',
    '84 event', '87 orbiter twin', '90 rift big', '93 lens m', '96 collapsar big', '99 darts twin', '102 laser',
    '105 orbiter m big', '108 rift', '111 split twin', '114 lens twin', '117 collapsar m', '120 orbiter twin',
    '123 rift big', '126 jelly twin', '129 lens m', '132 darts m big'
  ]
];

/**
 * Kleinere Wellen nur für die Stufe Solo (js/diff.js), je Sektor: Eintrag aus WAVES[k] -> Ersatz, null = entfällt.
 * Sektordateien tragen sich selbst ein (z. B. js/relic.js); Koop Normal und Koop Hart fliegen immer das volle Skript.
 */
const WAVES_SOLO = {};

/** Zerlegt einen Skript-Eintrag in Zeit, Art und Optionen. */
function parseWave(line) {
  const [t, k, ...o] = line.split(' ');
  return { t: +t, k, o: new Set(o) };
}

/** Skript des aktuellen Sektors, nach Zeit sortiert. */
function waveScript() {
  // Sektoren im Bau (LV[k].wip) leihen sich das Wellenskript eines fertigen Sektors (LV[k].lend)
  const k = secIdx();
  const swap = (G.diff == 'solo' && WAVES_SOLO[k]) || {};
  return (WAVES[k] || WAVES[LV[k].lend] || WAVES[0])
    .filter(line => swap[line] !== null)
    .map(line => parseWave(swap[line] || line))
    .sort((a, b) => a.t - b.t);
}

/** Waagerechte Position für Option l / m / r (mit etwas Zufall), sonst frei zufällig zwischen lo und hi. */
function wavePos(o, lo = 140, hi = W - 140) {
  if (o.has('l')) return R(W * 0.2, W * 0.32);
  if (o.has('r')) return R(W * 0.68, W * 0.8);
  if (o.has('m')) return R(W * 0.42, W * 0.58);
  return R(lo, hi);
}

/** Sind gerade zwei Piloten im Feld? Dann kommen gespiegelte Wellen gleichzeitig, sonst nacheinander. */
const twoActive = () => G.players.filter(p => !p.out).length > 1;

/** Arbeitet das Wellenskript ab (pro Frame in der Wellenphase) und spawnt verspätete Spiegelwellen. */
function updWaves(dt) {
  // Solange ein Mini-Boss lebt, wartet das Skript (js/sector.js)
  if (miniAlive()) return;
  G.wt += dt;
  while (G.wi < G.script.length && G.script[G.wi].t <= G.wt) {
    const w = G.script[G.wi++];
    if (w.o.has('twin')) {
      spawnWave(w.k, new Set([...w.o, 'l']));
      const mirror = new Set([...w.o, 'r']);
      // Solo kommt die Spiegelwelle 3 s später, damit ein einzelner Pilot beide Seiten schaffen kann
      if (twoActive()) spawnWave(w.k, mirror);
      else G.later.push({ t: G.wt + 3, k: w.k, o: mirror });
    } else spawnWave(w.k, w.o);
    // Echo: dieselbe Welle kommt 1,5 s später von der Gegenseite noch einmal (mehr Gegner in späteren Sektoren)
    if (!NO_ECHO.has(w.k) && Math.random() < bal().echo) G.later.push({ t: G.wt + 1.5, k: w.k, o: echoSide(w.o) });
  }
  for (const l of G.later) if (l.t <= G.wt) ((l.done = 1), spawnWave(l.k, l.o));
  G.later = G.later.filter(l => !l.done);
}

/** Optionen einer Echo-Welle: links und rechts getauscht, Mitte wird zufällig zu einer Seite. */
function echoSide(o) {
  const e = new Set([...o].filter(x => x != 'l' && x != 'r' && x != 'm' && x != 'twin'));
  e.add(o.has('l') ? 'r' : o.has('r') ? 'l' : Math.random() < 0.5 ? 'l' : 'r');
  return e;
}

/** Größe einer Grund-Formation: n Gegner, mit dem Faktor count aus der Balance-Tabelle gerundet. */
const formation = n => Math.round(n * bal().count * diffK('count')); // Anzahl auch nach Stufe (js/diff.js)

/** Spawnt eine Welle der Art k mit Optionen o (siehe WAVES) und merkt sie für den Schlusspunkt vor (js/impact.js). */
function spawnWave(k, o = new Set()) {
  const i0 = G.en.length;
  spawnFoes(k, o);
  impWave(i0);
}
/** Erzeugt die Gegner einer Welle (nur aus spawnWave). */
function spawnFoes(k, o) {
  const big = o.has('big') ? 1 : 0,
    i0 = G.en.length; // ab hier neu erzeugte Gegner können Elite werden
  // Neue Arten, Hindernisse, Ereignis und Mini-Boss stehen in js/sector.js
  if (sectorSpawn(k, o)) return sectorElite(i0);
  if (k == 'worm') {
    // Wurm: schlängelt von oben herab oder quert das breite Feld schräg von einer Seite zur anderen
    const n = formation(6 + ((Math.random() * 3) | 0) + big * 2),
      cross = o.has('cross'),
      dir = o.has('r') ? -1 : o.has('l') ? 1 : Math.random() < 0.5 ? 1 : -1,
      x0 = cross ? (dir > 0 ? 60 : W - 60) : wavePos(o, 180, W - 180),
      A = cross ? R(40, 70) : R(60, 160),
      f = R(1.3, 2.2),
      sp = R(110, 150),
      ph = R(0, TAU);
    for (let i = 0; i < n; i++)
      G.en.push(
        mkE('seg', {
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
          head: !i,
          // Das letzte Glied trägt die Belohnung für den ganzen Wurm
          val: i == n - 1 ? 25 : 2,
          pts: i == n - 1 ? 300 : 50,
          hid: 1
        })
      );
  } else if (k == 'spores') {
    // Sporen-Säule aus fünf (groß: sieben) Sporen
    const x0 = wavePos(o),
      vy = R(70, 95);
    for (let i = 0; i < formation(5 + big * 2); i++)
      G.en.push(mkE('spore', { x: x0, y: -30 - i * 38, x0, t: i * 0.4, vy }));
  } else if (k == 'jelly') {
    // Quallen: schweben ein, bleiben eine Weile stehen und feuern Ringe
    for (let i = 0; i < formation(1 + (lvStep() >= 1 ? 1 : 0) + big); i++)
      G.en.push(mkE('jelly', { x: wavePos(o), y: -40 - i * 40, ty: R(110, 230), t: 0, fireT: 1.5 }));
  } else if (k == 'darts') {
    // Pfeile: V-Formation (Spitze vorn), dann stürzen sie sich einzeln auf die Piloten
    const n = formation(5 + (lvStep() > 0 ? 1 : 0) + big * 2),
      cx = o.has('l') ? R(220, 300) : o.has('r') ? R(W - 300, W - 220) : R(W / 2 - 60, W / 2 + 60);
    for (let i = 0; i < n; i++) {
      const off = i - (n - 1) / 2;
      G.en.push(
        mkE('dart', {
          x: cx + off * 48,
          y: -20 - Math.abs(off) * 34,
          ty: R(80, 180),
          t: -i * 0.15,
          st: 0,
          vx: 0,
          vy: 0,
          ang: Math.PI / 2
        })
      );
    }
  } else if (k == 'barn') {
    // Wandkletterer links und rechts (nur, wenn gerade Wände da sind)
    for (const s of [0, 1])
      if (WK > 0.5) G.en.push(mkE('barn', { side: s, y: -20 - s * 140, x: 0, fireT: R(0.8, 1.6) }));
  } else if (k == 'split') {
    G.en.push(mkE('split', { x: wavePos(o, 130, W - 130), y: -40, t: 0 }));
  }
  sectorElite(i0);
}
/** Bewegt alle Gegner nach ihrem Muster und lässt sie schießen. */
function updEnemies(dt) {
  const D = bal().fire; // Feuerrate der Wellen aus der Balance-Tabelle
  for (const e of G.en) {
    e.flash = Math.max(0, e.flash - dt);
    // Neue Arten und betäubte Gegner (Nervenknoten) behandelt js/sector.js
    if (e.tut ? schoolEnemy(e, dt) : sectorUpdEnemy(e, dt)) continue; // Flugschul-Ziele: js/school.js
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
          waveRing(e, 6 + Math.floor(lvStep()));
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
/* ---------- Kombo: schnelle Abschüsse erhöhen den gemeinsamen Multiplikator ---------- */

/** Sekunden, die zwischen zwei Abschüssen höchstens vergehen dürfen, sonst verfällt die Kombo. */
const COMBO_TIME = 3;
/** Abschüsse je Stufe und höchste Stufe des Multiplikators. */
const COMBO_STEP = 10,
  COMBO_MAX = 8;
/** Aktueller Multiplikator (x1 bis x8), im Koop gemeinsam. */
const comboMult = () => Math.min(COMBO_MAX, 1 + Math.floor(G.combo / COMBO_STEP));
/** Kombo zählt einen Abschuss; beim Aufstieg einer Stufe gibt es Text und Ton. */
function comboHit(x, y) {
  const before = comboMult();
  G.combo++;
  G.comboT = COMBO_TIME;
  if (comboMult() > before) {
    fText(x, y - 20, 'Kombo x' + comboMult(), '#ffd25e');
    sfx('power');
  }
}
/** Kombo verfällt (Treffer kassiert oder zu lange nichts abgeschossen). */
function comboBreak() {
  if (G.combo >= COMBO_STEP) sfx('no');
  G.combo = 0;
  G.comboT = 0;
}

/** Farbe der Abschuss-Explosion je Sektor-Thema (sonst organisches Rot). */
const KILL_COL = { mech: '#ffb02e', deep: '#9a7aff', ice: '#bfefff', grave: '#ffcf6a' };
/**
 * Gegner zerstört: Punkte und Credits (mit Kombo), Explosion, eventuell ein Pickup.
 * Punkte zählen voll mit dem Multiplikator, Credits mit einem Viertel davon (x8 = 2,75-fach), damit die Kasse nicht explodiert.
 */
function killE(e, by) {
  e.dead = 1;
  // Große und Elite-Gegner bekommen die große Explosion (Einteilung in js/impact.js)
  const big = e.r > 18 || impTier(e) > 1;
  // Im Tiefenschlund zerfließen die Tiefsee-Gegner in einer Tintenwolke (pfxInk, js/particles.js), in der
  // Glutschmiede bersten die Schmiededämonen in Schlacke und Funken (pfxSlag), im Frostschweif zerspringen die
  // Erfrorenen in Eissplitter und Reifstaub (pfxShatter, js/rimeart.js), in der Singularität stürzen die
  // Verschlungenen in sich zusammen und werden zum Loch hin zerrissen (pfxCrush, js/spagart.js), im Schiffsfriedhof
  // explodieren die Wiedergänger mit Rostplatten und Rostwolke (pfxRustBlast, js/hulkart.js), in der Station
  // Kerberos sterben die Kettenhunde im Kurzschluss (pfxShort, js/kerbart.js), in der Vorläufergruft zerfallen die
  // Gebundenen zu Staub, ihre Seele steigt auf (pfxCryptDust, js/cryptart.js), in der Echogrotte stoßen die
  // Schreier einen letzten Schrei aus (pfxHowl, js/howlart.js), in der Sonnenkorona verglühen die Geblendeten zu
  // Asche und Blattgold (pfxAsh, js/glareart.js), sonst Explosion
  const mat = e.mini
    ? undefined
    : abyssOn()
      ? 'ink'
      : smeltOn()
        ? 'slag'
        : rimeOn()
          ? 'rime'
          : spagOn()
            ? 'crush'
            : hulkOn()
              ? 'rust'
              : kerbOn()
                ? 'short'
                : cryptOn()
                  ? 'dust'
                  : masqOn()
                    ? 'derez'
                    : howlOn()
                      ? 'howl'
                      : glareOn()
                        ? 'ash'
                        : undefined;
  explode(e.x, e.y, big ? 30 : 14, KILL_COL[PAL.th] || '#b85a6f', big, mat);
  sfx('boom', big, false, e.x);
  impKill(e, by, mat); // Wucht je Größe, Kettenreaktion, Schlusspunkt der Welle (js/impact.js)
  comboHit(e.x, e.y);
  const m = comboMult();
  if (by) by.score += e.pts * m;
  G.pk.push({ k: 'c', v: Math.round(e.val * (1 + (m - 1) * 0.25)), x: e.x, y: e.y, vy: 40, vx: R(-20, 20), t: 0 });
  // Pickups: Power, Schild, Schnellfeuer, selten eine Pulsbombe
  if (Math.random() < ENEMY[e.k].drop * bal().drop)
    G.pk.push({ k: pick(DROP_POOL), x: e.x, y: e.y, vy: 50, vx: 0, t: 0 });
  if (e.k == 'split')
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * TAU + 0.3;
      G.en.push(mkE('mini', { x: e.x, y: e.y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110 }));
    }
  resoKill(by); // Resonanz-Leiste des Schützen (js/reso.js)
  metaKill(e); // Aufträge (js/meta.js)
  sectorKill(e, by); // Elite-Belohnung, Wracks, Lähmung, Gasblase, Mini-Boss (js/sector.js)
}
