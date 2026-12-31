/* Biostorm · Schwarmherz (Endboss des Befallenen Kerns, LV 3), ab v0.6.59 "Zerreißprobe"

   Vorher reichte in Phase 1 und 2 Dauerfeuer, erst Phase 3 hatte mit den Fangranken einen Koop-Moment. Jetzt
   trägt ein einziger Zug den ganzen Kampf: Die Fangranke packt einen Piloten. Wer vom Boss WEG zieht, spannt sie,
   bis der Panzer an ihrem Ansatz aufreißt (die Ranke wird weißglühend, der Kranz um das Schiff füllt sich). Wer
   sich treiben lässt, wird herangezogen.
   Ohne Worte erklärt: Wer noch keinen Panzer aufgerissen hat (b.got), für den hält das Spiel beim Zupacken inne
   (Zeitlupe b.ask, Feld dunkel, nur Schiff, Ranke und Ansatz leuchten). Sobald er wegzieht, läuft alles weiter:
   Er merkt, dass er selbst dran ist. Dazu reißt die Ranke das Schiff ein Stück zum Boss (Gegenhalten liegt dann
   nahe), ein Geisterschiff macht das Wegfliegen vor, solange niemand zieht, und mit jeder Stufe Spannung brechen
   am Panzer Risse auf, begleitet von steigenden Tönen.
   Zu zweit: Einer hält dagegen, die Wunde klafft, solange er zieht, nur der Partner trifft hinein.
   Allein:   Nach RIP.tearSolo Sekunden Ziehen reißt die Ranke ab, die Wunde bleibt RIP.openSolo Sekunden offen.
   Ohne den Zug kratzen Schüsse auf den Panzer nur Splitter ab (RIP.chip).

   Phase 1 · Reaktor        Die Ranke sitzt an einem der drei Ventile, Ziehen reißt es auf. Alle drei zerstört:
                            Überhitzung, der Reaktor zerbricht.
   Phase 2 · Zerrissen      Jede Hälfte greift nach einem Piloten. Zu zweit ziehen beide zugleich, bis der Lichtbogen
                            reißt und beide Hälften offen liegen; allein reißt man eine nach der anderen heraus, die
                            offene Hälfte klemmt so lange an der Wand fest. Lose Bogenenden peitschen, dazwischen
                            fegen beide Hälften mit dem Bogen übers Feld.
   Phase 3 · Nacktes Herz   Ziehen reißt die Kammer auf, jeder Herzschlag zerrt zurück. Rankenhiebe nach Warnspur.
                            An der Schwelle BOSS_CFG.heart.agonyAt wird die Energie festgehalten (surge), dann
                            Todeskampf: zwei Ranken zugleich, gekreuzte Hiebe, Spiralsalven.

   Alles liegt in G.boss (geht mit jedem Snapshot an den Gast, nur der Gastgeber rechnet):
   st Phase (= ph, für js/impact.js), vineT Zeit bis zur nächsten Ranke, vines Fangranken { s Ansatz (Ventil, Hälfte,
   Rankenloch), st 'warn' | 'out' | 'hold' | 'back', t Restzeit, x/y Spitze, tx/ty Ziel, p Pilot (Index), k Spannung
   0..1, sl Nachgeben zum Boss (px), on gerade gespannt,
   yk Restzeit des Rucks beim Zupacken, me > 0 der Pilot zieht selbst, ask Restzeit des Innehaltens, torn Panzer aufgerissen }, lash Rankenhiebe, sg Restzeit des
   Brüllens, spT Restzeit der Spiralsalve. Wunden stehen als Restzeit open am Ventil, an der Hälfte oder am Boss.
   Körper, Auftritt, Todeskampf und Sequenz: js/heart.js. Globale Namen mit rip/RIP. */

/* ---------- Werte ---------- */

/**
 * Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * hoseHp/halfHp/coreHp Energie je Ventil, je Hälfte, der Kammer (× Bossstärke hk). chip Anteil auf dem alten Weg.
 * Ranke: every Pause bis zur nächsten, miss Pause nach einem Fehlgriff, quick Pause, wenn die zweite Hälfte folgt,
 *   warn Glimmen vor dem Schuss, v Tempo der Spitze, grab Greifradius, drag Zug zum Boss (px/s), slow Anteil der
 *   eigenen Bewegung im Griff. yank Ruck beim Zupacken: time Dauer, v Tempo zum Boss, near näher heran nie.
 * ask Innehalten beim Zupacken: time höchstens so viele Spielsekunden, k Tempo dabei, dim Dunkelheit des Feldes.
 * ghost Geisterschiff als Vormacher: time Dauer eines Durchgangs, way Flugweg (Spielpixel).
 * Spannen: slack so viel Nachgeben gilt noch als gespannt, tear Zeit bis zum Aufreißen zu zweit / tearSolo allein,
 *   ease Verlust je Sekunde, wenn man nachgibt, keep unter dieser Spannung schließt sich die Wunde wieder,
 *   jerk Ruck je Herzschlag in Phase 3 (px), grip längster Griff ohne Aufreißen, spit Schaden beim Loslassen dann.
 * Wunde: hold so lange hält der Ziehende sie zu zweit höchstens offen, after Nachbluten danach, open beide Hälften
 *   nach dem Riss des Bogens, openSolo allein.
 * Angriffe: beat Herzschlag je Phase (Phase 3 von/bis), ringN/ringV/gap Sporenring mit Lücke zum Gejagten,
 *   atk1/atk2 Pausen der Salven, dip Feger der Hälften, arcDps Schaden je Sekunde im Lichtbogen, whip Länge der
 *   losen Bogenenden, lash Rankenhieb (w halbe Breite), surge Brüllen an der Schwelle, spiral Spiralsalve im Todeskampf.
 * squeeze so weit rücken die Fleischwände bis zum Ende je Seite ein, ein Gefesselter drückt sie auf squeezeHold zurück.
 */
const RIP = {
  hoseHp: 42,
  halfHp: 140,
  coreHp: 340,
  chip: 0.09,
  first: 1.6,
  every: [0, 3, 2.6, 3.2],
  miss: 1.3,
  quick: 0.5,
  warn: 0.8,
  v: 560,
  grab: 24,
  drag: 48,
  slow: 0.45,
  yank: { time: 0.28, v: 330, near: 230 },
  ask: { time: 0.8, k: 0.3, dim: 0.62 },
  ghost: { time: 1, way: 44 },
  slack: 14,
  tear: 1.1,
  tearSolo: 1.9,
  ease: 0.8,
  keep: 0.35,
  jerk: 9,
  grip: 5.5,
  spit: 10,
  hold: [0, 3.2, 0, 4],
  after: 0.8,
  open: 5.5,
  openSolo: [0, 4.2, 6.5, 5.2],
  beat: [0, 2.8, 0, 2.5],
  beatFast: 1.6,
  ringN: [0, 13, 0, 16],
  ringV: [0, 105, 0, 118],
  gap: 0.42,
  splitTime: 2.2,
  atk1: 1.7,
  atk2: 1.3,
  dip: { every: 7, warn: 1, time: 2.4, y: 330 },
  arcDps: 35,
  whip: 210,
  lash: { every: 4.4, agony: 3, warn: 0.95, time: 0.3, w: 20, dmg: 20 },
  surge: 1.8,
  spiral: 0.8,
  squeeze: 130,
  squeezeHold: 0.55
};

/** Farbe der gespannten Ranke: von fleischig rot (locker) bis weißglühend (reißt). */
const RIP_HEAT = ['#ff6a7a', '#ff8a4a', '#ffb02e', '#ffe08a', '#ffffff'];

/* ---------- Helfer ---------- */

/** Spielen gerade zwei lebende Piloten? Sonst gelten die Solo-Regeln. */
const ripDuo = () => coopDuo();

/** Faktor der Zeitfenster zu zweit (Koop Hart kürzer, js/diff.js); allein stehen eigene Werte in RIP. */
const ripTw = () => (ripDuo() ? diffK('tw') : 1);

/** Alle Stellen, die eine Ranke aufreißen kann: Ventile, Hälften oder das Herz selbst. */
const ripWounds = b => (b.ph == 1 ? b.parts : b.ph == 2 ? b.halves || [] : [b]);

/** Stelle, die an der Ranke v hängt. */
const ripWound = (b, v) => (b.ph == 3 ? b : ripWounds(b)[v.s]);

/** Ansatz der Ranke v (bzw. des Ansatzes s) in Logik-Koordinaten. */
function ripRoot(b, s) {
  if (b.ph == 1) return { x: b.parts[s].x, y: b.parts[s].y };
  if (b.ph == 2) return { x: b.halves[s].x + (s ? 20 : -20), y: b.halves[s].y + 64 };
  return heartSocket(b, s);
}

/** Mitte der Wunde (Ziel der Schüsse). */
const ripSpot = (b, w) => (b.ph == 3 ? heartCore(b) : { x: w.x, y: w.y });

/** Ranke, die Pilot i gerade festhält (oder undefined). */
const ripHeld = (b, i) => b.vines.find(v => v.st == 'hold' && v.p == i);

/** Steht der Lichtbogen? Nur solange beide Hälften leben und keine aufgerissen ist. */
const ripArcOn = b => b.halves && b.halves.every(h => h.alive && !(h.open > 0));

/** Alle Ranken am Ansatz s lösen (Ventil zerstört, Hälfte gefallen, Wunde vorbei); s fehlt = alle. */
function ripFree(b, s) {
  for (const v of b.vines) if (s === undefined || v.s == s) v.st = 'back';
}

/**
 * Darf dieser Schuss in die Wunde w? Wer sie selbst mit seiner Ranke aufhält, trifft sie nicht (der Partner schon);
 * halten beide je eine Ranke am Herzen, treffen beide.
 */
function ripMay(b, w, bl) {
  if (!(w.open > 0)) return false;
  const pull = b.vines.filter(v => v.st == 'hold' && v.torn && ripWound(b, v) == w),
    by = coopShooter(bl);
  return !pull.length || pull.some(v => v.p != by);
}

/** Zustand beim Anlegen (aus heartMk, js/heart.js). */
function ripMk(b) {
  b.st = 1;
  b.vines = [];
  b.vineT = RIP.first;
  b.beat = 1.2; // Zeit bis zum nächsten Herzschlag in Phase 1
  b.lash = [];
  b.lashT = RIP.lash.every;
  b.sg = 0;
  b.spT = 0;
  b.spN = 0;
  b.open = 0;
}

/**
 * Sporenring um (x, y) mit einer Lücke zum nächsten Ziel: Ein Gefesselter kann kaum ausweichen, darum zeigt die
 * Lücke immer zu einem gehaltenen Piloten, sonst zum nächsten.
 */
function ripRing(b, x, y, n, v) {
  const h = b.vines.find(w => w.st == 'hold'),
    p = h ? G.players[h.p] : target(x, y),
    a0 = Math.atan2(p.y - y, p.x - x);
  for (let j = 0; j < n; j++) {
    const a = a0 + ((j + 0.5) / n) * TAU,
      d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0));
    if (Math.abs(d) >= RIP.gap) eShot(x, y, a, v);
  }
}

/** Fächer aus n Kugeln von (x, y) auf den nächsten Piloten. */
function ripFan(x, y, dy, n, step) {
  const p = target(x, y),
    a = Math.atan2(p.y - y, p.x - x);
  for (let j = 0; j < n; j++) eShot(x, y + dy, a + (j - (n - 1) / 2) * step, ebs());
}

/* ---------- Ablauf ---------- */

/** Pro Bild (aus BOSS_EXT.heart.upd): Wunden schließen, dann die laufende Phase. */
function ripUpd(b, dt) {
  // Nach dem Ruck innehalten, solange ein Neuling im Griff noch nicht selbst zieht (bossSlow in js/bossshow.js)
  b.ask = b.vines.some(v => v.st == 'hold' && v.ask > 0 && !(v.yk > 0)) ? RIP.ask.k : 0;
  let left = 0; // längste offene Wunde für den Zeitbalken
  for (const w of ripWounds(b)) {
    if (!(w.open > 0)) continue;
    w.open = Math.max(0, w.open - dt);
    left = Math.max(left, w.open);
    if (w.open > 0) continue;
    if (b.ph == 1) w.shut = 1;
    sfx('lock', 0, 0, ripSpot(b, w).x);
  }
  const pull = b.vines.find(v => v.st == 'hold' && v.torn);
  if (pull) left = pull.t;
  if (left > 0) gauge(b, left);
  if (b.ph == 1) ripUpd1(b, dt);
  else if (b.ph == 2) ripUpd2(b, dt);
  else ripUpd3(b, dt);
}

/** Phase 1: pendeln, Herzschlag mit Sporenring, Salven; ohne Ventile überhitzen und zerbrechen. */
function ripUpd1(b, dt) {
  const C = BOSS_CFG.heart;
  b.x = W / 2 + C.sway * Math.sin(b.t * 0.45);
  heartHoses(b);
  // Eine gespannte Ranke zieht ihr Ventil sichtbar vom Reaktor weg
  for (const v of b.vines) {
    if (v.st != 'hold') continue;
    const h = b.parts[v.s],
      d = Math.hypot(v.x - h.x, v.y - h.y) || 1;
    h.x += ((v.x - h.x) / d) * v.k * 26;
    h.y += ((v.y - h.y) / d) * v.k * 14;
  }
  const al = b.parts.filter(h => h.alive).length;
  b.heat = 1 - al / 3;
  b.hp = b.parts.reduce((a, p) => a + (p.alive ? p.hp : 0), 0);

  // Überhitzung: Explosionen am Reaktor, dann zerbricht er in zwei Hälften
  if (b.split > 0) {
    b.split -= dt;
    if (Math.random() < dt * 10) {
      explode(b.x + R(-90, 90), b.y + R(-60, 80), 10, '#ff6a3d', 0);
      sfx('boom');
    }
    ripVines(b, dt);
    if (b.split <= 0) ripSplit(b);
    return;
  }
  if (al == 0) {
    b.split = RIP.splitTime;
    ripFree(b);
    sfx('overheat');
    return;
  }
  ripVines(b, dt);

  // Herzschlag: dumpfes Pochen und ein Sporenring aus dem Kernfenster, schneller mit jedem verlorenen Ventil
  const o = heartBall(b);
  b.beat -= dt;
  if (b.beat <= 0) {
    b.beat = RIP.beat[1] * (1 - b.heat * 0.35);
    b.pulse = 1;
    sfx('heartbeat');
    ripRing(b, o.x, o.y, RIP.ringN[1] + Math.round(lvStep() * 2), RIP.ringV[1]);
  }

  // Salven nur, solange niemand im Griff hängt (sonst könnte er nicht ausweichen)
  if (b.vines.some(v => v.st == 'hold')) return;
  b.atk -= dt;
  if (b.atk > 0) return;
  b.atk = RIP.atk1 / Math.min(1.5, G.D) / (1 + b.heat * 0.4);
  if (Math.random() < 0.65) return ripFan(o.x, o.y, 90, 4, 0.2);
  for (let j = 0; j < 3; j++)
    G.en.push(mkE('dart', { x: b.x + R(-80, 80), y: b.y + 120, ty: b.y + R(180, 260), t: -j * 0.2, st: 0, vx: 0, vy: 0, ang: Math.PI / 2 }));
}

/** Übergang zu Phase 2: zwei Hälften links und rechts, dazwischen der Lichtbogen. */
function ripSplit(b) {
  const H0 = RIP.halfHp * b.hk;
  b.ph = b.st = 2;
  b.vines = [];
  b.vineT = 2.2;
  b.halves = [0, 1].map(i => ({
    x: b.x + (i ? 88 : -88), // Mitte der Hälfte (das Sprite wird in der Mitte geteilt)
    y: b.y,
    tx: i ? W * 0.73 : W * 0.27, // Ziel links bzw. rechts
    hp: H0,
    max: H0,
    alive: 1,
    open: 0, // Restzeit der Wunde
    downT: 0, // Zeitpunkt (b.t), zu dem sie fiel (für "Hand in Hand")
    flash: 0,
    i
  }));
  b.hp = b.max = H0 * 2;
  b.dip = RIP.dip.every; // Zeit bis zum nächsten Feger
  b.dipT = 0; // läuft während eines Fegers hoch
  addShake(6);
  sfx('split');
  pfxNet('burst', b.x, b.y, 2, '#ff6a3d');
  heartBlast(b, b.x, b.y);
  setSong('final2'); // Phase 2: schnellerer, härterer Teil des Finale-Themas (js/audio.js)
}

/** Phase 2: Hälften schweben (gezogene geben nach, offene klemmen fest), Feger, Lichtbogen, Salven. */
function ripUpd2(b, dt) {
  const C = BOSS_CFG.heart,
    D = RIP.dip,
    hs = b.halves,
    calm = !b.vines.length && !hs.some(h => h.open > 0);
  b.hp = hs.reduce((a, h) => a + (h.alive ? h.hp : 0), 0);

  // Feger: nach der Vorwarnung tauchen beide Hälften ab und wieder auf (Sinusbogen), der Lichtbogen fegt mit.
  // Die Uhr läuft nur, solange keine Ranke greift und nichts offen liegt.
  if (b.dip <= 0) {
    b.dipT += dt;
    if (b.dipT >= D.time) {
      b.dipT = 0;
      b.dip = D.every;
    }
  } else if (calm && ripArcOn(b)) {
    if (b.dip > D.warn && b.dip - dt <= D.warn) sfx('charge');
    b.dip -= dt;
  }
  const depth = b.dip <= 0 ? Math.sin((b.dipT / D.time) * Math.PI) : 0;
  for (const h of hs) {
    h.flash = Math.max(0, h.flash - dt);
    if (!h.alive) continue;
    const v = b.vines.find(w => w.st == 'hold' && w.s == h.i),
      out = h.i ? 1 : -1,
      // Gezogen weicht sie nach außen, aufgerissen klemmt sie dort an der Wand fest
      pull = h.open > 0 ? 1.4 : v ? v.k : 0,
      sway = pull ? 0 : Math.sin(b.t * 0.7 + h.i * 2) * 60;
    h.x += (h.tx + sway + out * pull * 70 - h.x) * Math.min(1, dt * (pull ? 3 : 1.5));
    h.y = C.halfY + Math.sin(b.t * 0.9 + h.i) * (h.open > 0 ? 4 : 24) + depth * (D.y - C.halfY);
  }

  ripArc(b, dt);
  if (b.dip > D.warn) ripVines(b, dt); // kein neuer Griff während eines Fegers

  // Salven: Dreierfächer, die letzte Hälfte allein wirft schnelle Ringe
  if (b.vines.some(v => v.st == 'hold')) return;
  b.atk -= dt;
  if (b.atk > 0) return;
  const last = hs.some(h => !h.alive);
  b.atk = last ? 1.3 : RIP.atk2;
  for (const h of hs) {
    if (!h.alive || h.open > 0) continue;
    if (last) ripRing(b, h.x, h.y + 20, 13, 125);
    else ripFan(h.x, h.y, 60, 3, 0.18);
  }
}

/** Strecken, auf denen der Lichtbogen gerade liegt: gespannt eine, gerissen je Hälfte ein peitschendes Ende. */
function ripArcLines(b) {
  if (ripArcOn(b)) return [heartArc(b)];
  return b.halves
    .filter(h => h.alive)
    .map(h => {
      const s = h.i ? -1 : 1, // Bruchkante zeigt zur Feldmitte
        x = h.x + s * 80,
        y = h.y + BOSS_CFG.heart.ballDy,
        a = Math.PI / 2 - s * (0.55 + Math.sin(b.t * 2.4 + h.i * 2) * 0.55); // pendelt zwischen lotrecht und Mitte
      return [x, y, x + Math.cos(a) * RIP.whip, y + Math.sin(a) * RIP.whip];
    });
}

/** Lichtbogen und lose Enden: Schaden je Sekunde bei Berührung. */
function ripArc(b, dt) {
  const lines = ripArcLines(b);
  for (const p of G.players) {
    if (!alive(p) || p.inv > 0 || G.god) continue;
    if (!lines.some(l => heartSegD(p.x, p.y, ...l) < 12)) continue;
    p.energy -= RIP.arcDps * dt;
    p.hf = 0.1;
    sfx('scrape');
    if (p.energy <= 0) killP(p);
  }
}

/** Übergang zu Phase 3: Trümmer fliegen, das Herz senkt sich von oben herab. */
function ripEmerge(b) {
  const C = BOSS_CFG.heart;
  for (const h of b.halves) {
    explode(h.x, h.y, 50, '#ffb02e', 1);
    pfxNet('burst', h.x, h.y, 2, '#ff6a3d');
  }
  b.halves = null;
  b.parts = []; // Ventile sind mit dem Reaktor verschwunden
  b.ph = b.st = 3;
  b.emerge = C.emerge;
  b.x = W / 2;
  b.y = -170; // updBoss lässt es zur Ruhehöhe schweben
  b.r = C.heartRy;
  b.hp = b.max = RIP.coreHp * b.hk;
  b.bp = 0; // Stelle im Herzschlag-Takt (0 bis 1, 0 = Schlag)
  b.open = 0;
  b.vineT = RIP.first;
  b.vines = [];
  b.rage = 0;
  b.agony = 0;
  b.bh3 = G.ms ? G.ms.bh : 0; // Treffer bis hier (für "Herzstillstand": Phase 3 ohne Treffer)
  G.eb.length = 0;
  b.wall = 0; // Fleischwände links und rechts (bossWall in js/boss.js)
  addShake(6);
  sfx('bossRoar');
  heartBlast(b, W / 2, H * 0.3);
  setSong('final3'); // Phase 3: der schnellste, wildeste Teil
}

/** Phase 3: Auftritt, Herzschlag mit Druckwelle und Ruck, Ranken, Rankenhiebe, Todeskampf, Wände. */
function ripUpd3(b, dt) {
  const C = BOSS_CFG.heart;
  b.x = W / 2 + Math.sin(b.t * 0.3) * 30;
  if (b.emerge > 0) {
    b.emerge -= dt;
    if (b.emerge <= C.emerge - 1 && b.emerge + dt > C.emerge - 1) sfx('heartbeat');
    return;
  }
  const frac = clamp(b.hp / b.max, 0, 1),
    held = b.vines.some(v => v.st == 'hold');

  // Fleischwände rücken mit sinkender Energie heran; ein Gefesselter, der dagegenhält, drückt sie zurück
  const want = RIP.squeeze * (1 - frac) * (held ? RIP.squeezeHold : 1);
  b.wall += (want - b.wall) * Math.min(1, dt * 1.5);

  // Brüllen an der Schwelle: unverwundbar, keine Angriffe
  if (b.sg > 0) {
    b.sg -= dt;
    ripVines(b, dt);
    return;
  }

  // Herzschlag: Druckwelle aus Kugeln, jede gespannte Ranke bekommt einen Ruck
  b.bp += dt / (RIP.beat[3] + (RIP.beatFast - RIP.beat[3]) * (1 - frac));
  if (b.bp >= 1) {
    b.bp -= 1;
    b.pulse = 1;
    sfx('heartbeat');
    const o = heartCore(b);
    ripRing(b, o.x, o.y, RIP.ringN[3] + Math.round(lvStep() * 2), RIP.ringV[3]);
    for (const v of b.vines) if (v.st == 'hold') v.jerk = RIP.jerk;
    if (b.agony && !held) b.spT = RIP.spiral;
    else if (!held && Math.random() < 0.6) ripFan(o.x, o.y, 30, 5, 0.16);
  }
  // Spiralsalve im Todeskampf: zwei gegenläufige Arme aus der Kammer
  if (b.spT > 0) {
    b.spT -= dt;
    b.spN += dt;
    if (b.spN >= 0.1) {
      b.spN = 0;
      b.spin = (b.spin || 0) + 0.36;
      const o = heartCore(b);
      for (const s of [0, Math.PI]) eShot(o.x, o.y, b.spin + s, 140);
    }
  }
  ripVines(b, dt);
  ripLashes(b, dt);
}

/** Schwelle des Todeskampfs erreicht: Ranken reißen los, Brüllen, danach greifen zwei Ranken zugleich an. */
function ripAgony(b) {
  b.agony = 1;
  b.rage = 1;
  b.sg = RIP.surge;
  b.open = 0;
  b.lash = [];
  ripFree(b);
  b.vineT = RIP.surge + 0.4;
  addShake(5);
  sfx('bossRage');
  heartBlast(b, b.x, b.y);
  pfxNet('burst', b.x, b.y, 2, '#ff3b30');
}

/* ---------- Fangranken ---------- */

/** Freie Ansätze für eine neue Ranke (lebende, geschlossene Stellen ohne Ranke). */
function ripSockets(b) {
  const busy = s => b.vines.some(v => v.s == s);
  if (b.ph == 3) return b.open > 0 ? [] : HEART_SOCKETS.map((_, s) => s).filter(s => !busy(s));
  return ripWounds(b)
    .map((w, s) => s)
    .filter(s => ripWounds(b)[s].alive && !(ripWounds(b)[s].open > 0) && !busy(s));
}

/** Neue Ranke: abwechselnd auf jeden Piloten, vom nächstgelegenen freien Ansatz aus. */
function ripLaunch(b) {
  const free = ripSockets(b),
    taken = i => b.vines.some(v => v.p == i),
    prey = G.players.filter((p, i) => alive(p) && !taken(i));
  if (!free.length || !prey.length) return false;
  nextLock(b);
  const p = prey.find(q => q.i == b.lock) || prey[0];
  free.sort((a, c) => Math.abs(ripRoot(b, a).x - p.x) - Math.abs(ripRoot(b, c).x - p.x));
  const s = free[0],
    o = ripRoot(b, s);
  b.vines.push({ s, st: 'warn', t: RIP.warn, x: o.x, y: o.y, tx: 0, ty: 0, p: p.i, k: 0, sl: 0, on: 0, yk: 0, me: 0, ask: 0, torn: 0, jerk: 0 });
  sfx('warn', 0, 0, o.x);
  return true;
}

/** Wie viele Ranken dürfen gleichzeitig greifen? Zu zweit in Phase 2 und im Todeskampf zwei, sonst eine. */
const ripMost = b => (ripDuo() && (b.ph == 2 || b.agony) ? 2 : 1);

/** Alle Ranken fortschreiben: glimmen, schießen, festhalten (Spannung in ripPost), zurückziehen. */
function ripVines(b, dt) {
  const calm = b.sg > 0 || b.split > 0;
  if (!calm && b.vines.length < ripMost(b)) {
    b.vineT -= dt;
    if (b.vineT <= 0) {
      const went = ripLaunch(b);
      // Zwei Ranken kommen kurz nacheinander
      b.vineT = went && b.vines.length < ripMost(b) ? RIP.quick : 0.2;
    }
  }
  for (const v of b.vines) {
    const o = ripRoot(b, v.s),
      p = G.players[v.p];
    if (v.st == 'warn') {
      // Ansatz glimmt; danach zielt die Ranke auf die Stelle, an der das Ziel gerade ist (ausweichbar)
      v.x = o.x;
      v.y = o.y;
      if ((v.t -= dt) > 0) continue;
      if (!p || !alive(p)) {
        v.st = 'back';
        continue;
      }
      const d = Math.hypot(p.x - o.x, p.y - o.y) || 1; // über das Ziel hinaus verlängern
      v.st = 'out';
      v.tx = o.x + ((p.x - o.x) / d) * (d + 120);
      v.ty = o.y + ((p.y - o.y) / d) * (d + 120);
      sfx('homing', 0, 0, o.x);
    } else if (v.st == 'out') ripReach(b, v, dt);
    else if (v.st == 'hold') ripGrip(b, v, p, dt);
    else {
      // Zurückziehen zum Ansatz
      const d = Math.hypot(o.x - v.x, o.y - v.y),
        step = RIP.v * 1.2 * dt;
      if (d <= step) v.gone = 1;
      else {
        v.x += ((o.x - v.x) / d) * step;
        v.y += ((o.y - v.y) / d) * step;
      }
    }
  }
  if (b.vines.some(v => v.gone)) {
    b.vines = b.vines.filter(v => !v.gone);
    // Nach einem Fehlgriff kommt die nächste schneller; fehlt nur noch die zweite Hälfte, sofort
    const torn = ripWounds(b).some(w => w.open > 0);
    b.vineT = Math.max(b.vineT, b.missed ? RIP.miss : b.ph == 2 && torn ? RIP.quick : RIP.every[b.ph]);
    b.missed = 0;
  }
}

/** Die Spitze fliegt; sie packt den ersten Piloten, den sie berührt. */
function ripReach(b, v, dt) {
  const dx = v.tx - v.x,
    dy = v.ty - v.y,
    d = Math.hypot(dx, dy),
    step = RIP.v * dt;
  if (d <= step || v.y > H + 20) {
    v.st = 'back';
    b.missed = 1;
    return;
  }
  v.x += (dx / d) * step;
  v.y += (dy / d) * step;
  const p = G.players.find(q => alive(q) && !(q.inv > 0) && !ripHeld(b, q.i) && Math.hypot(q.x - v.x, q.y - v.y) < RIP.grab);
  if (!p) return;
  Object.assign(v, { st: 'hold', p: p.i, t: RIP.grip, k: 0, sl: 0, yk: RIP.yank.time, me: 0 });
  v.ask = (b.got || []).includes(p.i) ? 0 : RIP.ask.time;
  if (v.ask) sfx('timeslow', 0, 0, p.x);
  sfx('lock', 0, 0, p.x);
  pfxNet('hurt', p.x, p.y, '#ff6a7a');
}

/** Pilot p hängt an der Ranke v: volle Spannung reißt den Panzer auf, zu langes Nachgeben kostet Schild. */
function ripGrip(b, v, p, dt) {
  if (!p || !alive(p)) {
    v.st = 'back';
    return;
  }
  v.x = p.x;
  v.y = p.y;
  if (v.me > 0) v.ask = 0;
  else if (!(v.yk > 0)) v.ask = Math.max(0, v.ask - dt);
  const w = ripWound(b, v),
    duo = ripDuo();
  // Zu zweit zerreißt in Phase 2 erst der gemeinsame Zug den Bogen: Wer schon voll spannt, wartet auf den Partner
  const both = duo && b.ph == 2 && b.halves.every(h => h.alive);
  if (v.k >= 1 && !v.torn) {
    if (both) {
      const other = b.vines.find(u => u != v && u.st == 'hold');
      if (other && other.k >= 1) return ripSnapArc(b);
    } else ripTear(b, v, w, duo);
    if (v.st != 'hold') return;
  }
  if (v.torn) {
    // Der Partner schießt, solange der Gefesselte dagegenhält
    if (v.k < RIP.keep) v.torn = 0;
    else w.open = Math.max(w.open, RIP.after);
  }
  // Voll gespannt wartet die Ranke in Phase 2 auf die zweite
  if (!(both && v.k >= 1)) v.t -= dt;
  if (v.t > 0) return;
  v.st = 'back';
  if (!v.torn) hurt(p, RIP.spit);
  else sfx('node', 0, 0, p.x);
}

/** Pilot der Ranke v hat es einmal geschafft: Bei ihm hält das Spiel nicht mehr inne. */
function ripLearnt(b, v) {
  b.got = b.got || [];
  if (!b.got.includes(v.p)) b.got.push(v.p);
}

/** Der Panzer am Ansatz reißt auf. Allein reißt dabei die Ranke, zu zweit hält sie weiter. */
function ripTear(b, v, w, duo) {
  const o = ripSpot(b, w);
  ripLearnt(b, v);
  if (b.ph == 1) w.shut = 0;
  sfx('crack', 0, 0, o.x);
  sfx('open', 0, 0, o.x);
  addShake(3);
  pfxNet('burst', o.x, o.y, 1.4, '#ffb02e');
  if (duo) {
    // Gegen die letzte Hälfte gilt die Haltezeit von Phase 3
    v.torn = 1;
    v.t = (RIP.hold[b.ph] || RIP.hold[3]) * ripTw();
    w.open = RIP.after;
    return;
  }
  w.open = RIP.openSolo[b.ph];
  v.st = 'back';
  if (b.ph == 2) b.dip = Math.max(b.dip, RIP.dip.warn + 1.5);
}

/** Phase 2 zu zweit: Beide ziehen, der Lichtbogen reißt, beide Hälften liegen offen. */
function ripSnapArc(b) {
  for (const v of b.vines) if (v.st == 'hold') ripLearnt(b, v);
  for (const h of b.halves) {
    h.open = RIP.open * ripTw();
    pfxNet('burst', h.x, h.y, 1.5, '#ffb02e');
  }
  ripFree(b);
  b.dip = Math.max(b.dip, RIP.dip.warn + 1.5);
  addShake(5);
  sfx('split');
  sfx('open');
  const [ax, ay, cx, cy] = heartArc(b);
  pfxNet('burst', (ax + cx) / 2, (ay + cy) / 2, 2, '#fff4c8');
}

/* ---------- Rankenhiebe (Phase 3) ---------- */

/**
 * Hieb quer übers Feld: Warnspur vom Rankenloch durch die Stelle des Ziels bis zum Rand, nach warn Sekunden schlägt
 * die Ranke dort ein. Im Todeskampf zwei gekreuzte. Zielt nie auf einen Gefesselten.
 */
function ripLashes(b, dt) {
  const L = RIP.lash,
    prey = G.players.filter((p, i) => alive(p) && !ripHeld(b, i));
  if (prey.length && !b.lash.length) b.lashT -= dt;
  if (b.lashT <= 0) {
    b.lashT = b.agony ? L.agony : L.every;
    const p = pick(prey),
      far = p.x < b.x ? [3, 0] : [0, 3]; // vom gegenüberliegenden Loch: der Hieb läuft schräg durchs Feld
    for (const s of b.agony ? far : far.slice(0, 1)) {
      const o = heartSocket(b, s),
        d = Math.hypot(p.x - o.x, p.y - o.y) || 1,
        far2 = 900; // bis weit hinter den Bildrand
      b.lash.push({ s, x: o.x + ((p.x - o.x) / d) * far2, y: o.y + ((p.y - o.y) / d) * far2, t: 0, hit: 0 });
    }
    sfx('warn', 0, 0, p.x);
  }
  for (const l of b.lash) {
    const was = l.t;
    l.t += dt;
    if (was < L.warn && l.t >= L.warn) sfx('homing');
    if (l.t < L.warn) continue;
    const o = heartSocket(b, l.s);
    for (const p of prey)
      if (!(l.hit & (1 << p.i)) && heartSegD(p.x, p.y, o.x, o.y, l.x, l.y) < L.w) {
        l.hit |= 1 << p.i;
        hurt(p, L.dmg);
      }
  }
  b.lash = b.lash.filter(l => l.t < L.warn + L.time);
}

/* ---------- Treffer ---------- */

/** Splitter an einem gepanzerten Ventil (der alte Weg; das Klirren macht bossHit). */
function ripValveHit(b, h, bl) {
  h.hp -= bl.d * diffChip(RIP.chip);
  if (h.hp <= 0) destroyPart(b, h, bl.o);
}

/** Treffer auf den Körper: 1 = Schuss verbraucht. Offene Ventile prüft bossHit vorher selbst. */
function ripHit(b, bl) {
  if (b.ph == 1) return ripHit1(b, bl);
  if (b.ph == 2) return ripHit2(b, bl);
  return ripHit3(b, bl);
}

/** Phase 1: die Metallkugel ist gepanzert. */
function ripHit1(b, bl) {
  const o = heartBall(b);
  if (Math.hypot(bl.x - o.x, bl.y - o.y) >= BOSS_CFG.heart.bodyR + 2) return 0;
  clink(bl);
  return 1;
}

/** Phase 2: offene Hälften nehmen vollen Schaden, geschlossene nur Splitter. Fallen beide, beginnt Phase 3. */
function ripHit2(b, bl) {
  for (const h of b.halves) {
    if (!h.alive || Math.hypot(bl.x - h.x, bl.y - h.y) >= BOSS_CFG.heart.halfR) continue;
    if (ripMay(b, h, bl)) {
      h.hp -= bl.d;
      h.flash = 0.05;
      sfx('hit', 0, 0, bl.x);
      pfxNet('bhit', bl.x, bl.y);
    } else {
      h.hp -= bl.d * diffChip(RIP.chip);
      clink(bl);
    }
    if (h.hp > 0) return 1;
    h.alive = 0;
    h.open = 0;
    h.downT = b.t;
    ripFree(b, h.i);
    explode(h.x, h.y, 30, '#ff6a3d', 1);
    pfxNet('burst', h.x, h.y, 1, '#ff6a3d');
    addShake(4);
    sfx('node', 0, 0, h.x);
    if (bl.o) bl.o.score += 1500;
    if (b.halves.every(x => !x.alive)) {
      // Beide Hälften fast gleichzeitig (unter 1 s): Abzeichen "Hand in Hand"
      if (Math.abs(b.halves[0].downT - b.halves[1].downT) < 1) badgeGet('handinhand');
      ripEmerge(b);
    }
    return 1;
  }
  return 0;
}

/** Phase 3: aufgerissene Kammer voller Schaden, die Membran nur Splitter, sonst prallt alles am Fleisch ab. */
function ripHit3(b, bl) {
  const C = BOSS_CFG.heart,
    o = heartCore(b),
    may = ripMay(b, b, bl);
  if (b.emerge > 0 || b.sg > 0) {
    if (!inHeart(b, bl.x, bl.y)) return 0;
    clink(bl);
    return 1;
  }
  if (Math.hypot(bl.x - o.x, bl.y - o.y) < C.coreR) {
    if (may) {
      b.flash = 0.05;
      sfx('hit', 0, 0, bl.x);
      pfxNet('bhit', bl.x, bl.y);
    } else clink(bl);
    ripDamage(b, may ? bl.d : bl.d * diffChip(RIP.chip), bl.o);
    return 1;
  }
  // Schüsse von unten fliegen durch das Fleisch darunter bis zur Kammer (Schusskanal)
  if (inShotLane(bl, o.x, o.y, C.coreR)) return 0;
  if (!inHeart(b, bl.x, bl.y)) return 0;
  clink(bl);
  return 1;
}

/** Schaden am Herzen: hält die Energie an der Schwelle des Todeskampfs fest, löst Todeskampf und Tod aus. */
function ripDamage(b, amt, by) {
  const C = BOSS_CFG.heart,
    gate = b.agony ? 0 : b.max * C.agonyAt;
  b.hp = Math.max(gate, b.hp - amt);
  if (gate && b.hp <= gate) return ripAgony(b);
  if (b.hp > 0) return;
  // Phase 3 ohne einen einzigen Treffer: Abzeichen "Herzstillstand"
  if (G.ms && G.ms.bh == b.bh3) badgeGet('heartstop');
  b.vines = [];
  b.lash = [];
  b.open = 1; // die Kammer bleibt im Todeskampf offen liegen
  bossDie(b, by);
  // Längerer, eigener Todeskampf (heartDeath, js/heart.js); die Musik verstummt, nur noch das sterbende Herz
  b.dieT = b.dieMax = C.dieT;
  setSong('none');
}

/** Ziele für Suchsporen: offene Wunden (Ventile und Hälften meldet bossTargets selbst). */
function ripTargets(b, list) {
  if (b.ph == 3 && b.open > 0 && !(b.sg > 0)) list.push(heartCore(b));
}

/* ---------- Gefesselte Piloten und Bot-Haken (js/sector.js, tools/balance.mjs) ---------- */

/** Läuft gerade der Kampf (kein Auftritt, kein Tod)? Gibt den Boss oder null. */
function ripBoss() {
  const b = G && G.boss;
  return b && b.k == 'heart' && !b.dying && !(b.intro > 0) ? b : null;
}

/**
 * Pilot p im Griff einer Ranke: nur ein Teil der eigenen Bewegung, dazu der Zug zum Ansatz. Gespannt ist die Ranke,
 * wenn er selbst wegsteuert (me) und sich trotz des Zuges entfernt oder kaum nachgegeben hat (auch am Bildrand,
 * wo er nicht weiter wegkommt).
 */
function ripPost(p, dt) {
  const b = ripBoss(),
    v = b && ripHeld(b, p.i);
  if (!v) return;
  const o = ripRoot(b, v.s),
    d = Math.hypot(p.x - o.x, p.y - o.y) || 1,
    ux = (p.x - o.x) / d, // Richtung vom Boss weg
    uy = (p.y - o.y) / d,
    yank = v.yk > 0 && d > RIP.yank.near, // frisch gepackt: Ruck zum Boss, zählt nicht als Nachgeben
    pull = (yank ? RIP.yank.v : RIP.drag) * dt + v.jerk;
  // Eigener Anteil weg vom Boss: klingt kurz nach, damit ein einzelnes Bild ohne Weg nicht zählt
  if ((p.x - p.ox) * ux + (p.y - p.oy) * uy > 6 * dt) v.me = 0.12;
  else v.me = Math.max(0, v.me - dt);
  v.jerk = 0;
  v.yk = Math.max(0, v.yk - dt);
  p.x = p.ox + (p.x - p.ox) * RIP.slow - ux * pull;
  p.y = p.oy + (p.y - p.oy) * RIP.slow - uy * pull;
  if (yank) {
    v.on = 0;
    return;
  }
  const out = (p.x - p.ox) * ux + (p.y - p.oy) * uy; // was in diesem Bild vom Boss weg gelang
  v.sl = clamp(v.sl - out, 0, 90);
  v.on = v.me > 0 && (out > 0 || v.sl < RIP.slack) ? 1 : 0;
  if (window.BAL_NOCOOP) v.on = 0; // Messung ohne Zug (tools/balance.mjs)
  const k0 = v.k;
  v.k = clamp(v.k + (v.on ? dt / (ripDuo() ? RIP.tear : RIP.tearSolo) : -RIP.ease * dt), 0, 1);
  // Vier Stufen beim Spannen: Knarzen und ein steigender Ton, man hört, dass es etwas bringt
  const step = Math.floor(v.k * 4);
  if (v.k > k0 && step > Math.floor(k0 * 4)) {
    sfx('creak', 0, 0, p.x);
    sfx('echoTone' + step, 0, 0, p.x);
  }
}

/** Wohin will Bot p? Gefesselt vom Ansatz weg, sonst unter die offene Wunde; [x, y] oder null. */
function ripBotGoal(p) {
  const b = ripBoss();
  if (!b) return null;
  const duo = ripDuo(),
    side = p.i ? 1 : -1,
    v = ripHeld(b, p.i),
    low = H - 90;
  if (v && !window.BAL_NOCOOP) {
    const o = ripRoot(b, v.s),
      d = Math.hypot(p.x - o.x, p.y - o.y) || 1;
    return [clamp(p.x + ((p.x - o.x) / d) * 200, 40, W - 40), clamp(p.y + ((p.y - o.y) / d) * 200, 80, H - 30)];
  }
  // Offene Wunde, sonst (zu zweit) schon unter die Stelle, an der der Partner gerade zieht
  const open = ripWounds(b).filter(w => w.alive !== 0 && w.open > 0);
  if (open.length) {
    const w = open.length > 1 ? open[p.i % open.length] : open[0];
    return [ripSpot(b, w).x, low];
  }
  const mate = duo && b.vines.find(u => u.st == 'hold' && u.p != p.i);
  if (mate && b.ph != 2) return [ripSpot(b, ripWound(b, mate)).x, low];
  const aimed = b.vines.find(u => (u.st == 'warn' || u.st == 'out') && u.p == p.i);
  if (aimed && !window.BAL_NOCOOP) return [p.x, p.y]; // greifen lassen
  if (b.ph == 1) {
    const h = b.parts.filter(q => q.alive).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))[0];
    return [h ? h.x : b.x, low];
  }
  if (b.ph == 2) {
    const al = b.halves.filter(h => h.alive),
      h = al[duo ? p.i % al.length : 0] || al[0];
    return [h ? h.x : W / 2, low];
  }
  return [b.x + (duo ? side * 90 : 0), low];
}

/** Gefahren für den Bot: Rankenhiebe, lose Bogenenden (den gespannten Bogen kennt tools/balance.mjs). */
function ripBotDanger(x, y) {
  const b = ripBoss();
  if (!b) return 0;
  const near = (q, r) => (q < r ? 4e5 * (1.2 - q / r) : 0);
  let d = 0;
  for (const l of b.lash) {
    const o = heartSocket(b, l.s);
    d += near(heartSegD(x, y, o.x, o.y, l.x, l.y), RIP.lash.w + 24);
  }
  if (b.halves && !ripArcOn(b)) for (const l of ripArcLines(b)) d += near(heartSegD(x, y, ...l), 36);
  return d;
}

SEC_EXT.push({ post: ripPost, botGoal: ripBotGoal, botDanger: ripBotDanger });

/* ---------- Zeichnen (liest nur, ändert keinen Zustand) ---------- */

/** Farbe zur Spannung k (0..1). */
const ripHeat = k => RIP_HEAT[Math.min(RIP_HEAT.length - 1, Math.floor(k * RIP_HEAT.length))];

/** Alles, was über dem Körper liegt (aus BOSS_EXT.heart.draw). */
function ripDraw(b) {
  if (b.dying) return;
  // Innehalten: Boss und Feld treten zurück, davor leuchten Ranke, Ansatz und Schiff. Schatten- und
  // Leuchtlauf der Boss-Bühne (BSHOW.pass) zeigen nur den Körper
  if (b.ask && !BSHOW.pass) gxRect(-20, -20, W / 2 + 40, H / 2 + 40, '#05020a', RIP.ask.dim);
  if (b.ph == 2) ripDrawWhips(b);
  if (b.ph < 3) for (const w of ripWounds(b)) if (w.alive && w.open > 0) ripDrawWound(b, w);
  if (b.ph == 3) for (const l of b.lash) ripDrawLash(b, l);
  for (const v of b.vines) ripDrawVine(b, v);
}

/** Aufgerissene Stelle: glühendes Loch mit gezackten Lappen, pulsierender Ring; flackert rot vor dem Schließen. */
function ripDrawWound(b, w) {
  const X = lx(w.x) + (b.ph == 2 ? (w.i ? -16 : 16) : 0),
    Y = lx(w.y) + (b.ph == 2 ? 6 : 0),
    R0 = b.ph == 2 ? 17 : 8,
    late = w.open < 0.7 && !b.vines.some(v => v.torn) && ((tt * 16) | 0) % 2,
    col = late ? '#ff3b30' : '#ffb02e',
    beat = 0.5 + 0.5 * Math.sin(tt * 9);
  gxGlow(X, Y, R0 * 2.4, col, 0.75);
  gxHeat(X, Y - 4, R0 * 1.6, 1);
  gxCircle(X, Y, R0, '#2a0610', 1);
  gxCircle(X, Y, R0 * 0.78, '#d43a1a', 1);
  gxCircle(X, Y, R0 * (0.5 + beat * 0.08), col, 1);
  gxCircle(X, Y, R0 * 0.24, '#fff4d0', 1);
  // Zerfetzte Lappen rundherum
  for (let j = 0; j < 9; j++) {
    const a = (j / 9) * TAU + 0.2,
      r1 = R0 * (1.35 + 0.25 * Math.sin(j * 2.3) + 0.06 * Math.sin(tt * 7 + j));
    gxLine(X + Math.cos(a) * R0 * 0.8, Y + Math.sin(a) * R0 * 0.8, X + Math.cos(a) * r1, Y + Math.sin(a) * r1, 2.4, '#521a2b', 1);
    gxLine(X + Math.cos(a) * R0 * 0.8, Y + Math.sin(a) * R0 * 0.8, X + Math.cos(a) * r1, Y + Math.sin(a) * r1, 1, '#b85a6f', 0.9);
  }
  gxRing(X, Y, R0 * 1.7 + beat * 2, R0 * 1.7 + beat * 2, col, 0.8);
}

/** Eine Fangranke: glimmender Ansatz, Strang bis zur Klaue, im Griff Spannung, Kranz und Zugpfeile. */
function ripDrawVine(b, v) {
  const o = ripRoot(b, v.s),
    ox = lx(o.x),
    oy = lx(o.y);
  if (v.st == 'warn') {
    const blink = ((tt * 12) | 0) % 2,
      k = 1 - v.t / RIP.warn;
    gxCircle(ox, oy, 3 + k * 2, blink ? '#ffd0a0' : '#ff6a3d', 1); // auch ohne Licht (Klassisch) sichtbar
    gxGlow(ox, oy, 14 + k * 10, '#ff6a3d', blink ? 0.9 : 0.5);
    return;
  }
  const hold = v.st == 'hold',
    // Kurz vor dem Reißen zittert der Strang
    jit = hold && v.on ? v.k * 3 * Math.sin(tt * 70) : 0,
    mx = (o.x + v.x) / 2 + jit,
    my = (o.y + v.y) / 2 + (hold ? (1 - v.k) * 26 : 0); // locker hängt sie durch, gespannt ist sie gerade
  chain([[o.x, o.y], [mx, my], [v.x, v.y]], SP.heartVine, 0);
  if (!hold) return spr(SP.heartVineTip, v.x, v.y, { sh: 4 });
  const col = ripHeat(v.k),
    X = lx(v.x),
    Y = lx(v.y);
  // Glut kriecht mit der Spannung vom Piloten zum Ansatz
  const ex = X + (ox - X) * v.k,
    ey = Y + (oy - Y) * v.k;
  gxLine(X, Y, ex, ey, 2 + v.k * 2, col, 0.4 + v.k * 0.5);
  gxGlowLine(X, Y, ex, ey, 6 + v.k * 6, col, 0.3 + v.k * 0.5);
  spr(SP.heartVineTip, v.x, v.y, { sh: 4 });
  // Kranz aus zwölf Punkten: so weit ist der Panzer schon aufgerissen
  const n = Math.round(v.k * 12);
  for (let j = 0; j < 12; j++) {
    const a = -Math.PI / 2 + (j / 12) * TAU,
      on = j < n,
      s = on ? 3 : 1.5;
    gxRect(snap(X + Math.cos(a) * 19) - s / 2, snap(Y + Math.sin(a) * 19) - s / 2, s, s, on ? col : '#ff6a7a', on ? 1 : 0.6);
  }
  if (v.k >= 1) gxRing(X, Y, 20 + Math.sin(tt * 14), 20 + Math.sin(tt * 14), '#ffffff', 0.8);
  ripDrawStrain(b, v);
  if (v.k < 1 && !v.torn) ripDrawPull(v, X, Y, ox, oy);
}

/**
 * Zugpfeile vom Boss weg. Zieht gerade niemand, sind sie groß und ein Geisterschiff in der Pilotenfarbe macht das
 * Wegfliegen vor, an seinem Bug die straffe Ranke. X/Y Schiff, ox/oy Ansatz (Spielpixel).
 */
function ripDrawPull(v, X, Y, ox, oy) {
  const d = Math.hypot(X - ox, Y - oy) || 1,
    ux = (X - ox) / d, // Richtung vom Boss weg
    uy = (Y - oy) / d,
    c = RIP_PCOL[v.p] || '#ffffff',
    size = v.on ? 1 : 1.4,
    from = v.on ? 26 : RIP.ghost.way + 16; // sonst vor dem Geisterschiff, damit beide lesbar bleiben
  for (let j = 0; j < 3; j++) {
    const q = (tt * 1.6 + j / 3) % 1,
      px = X + ux * (from + q * 26),
      py = Y + uy * (from + q * 26),
      a = (v.on ? 0.5 : 1) * Math.sin(q * Math.PI);
    for (const s of [-1, 1]) {
      const qx = px - (ux * 6 + uy * 7 * s) * size,
        qy = py - (uy * 6 - ux * 7 * s) * size;
      gxLine(px, py, qx, qy, 4 * size, '#05070c', a * 0.8); // dunkler Rand: hebt sich auch vom hellen Boden ab
      gxLine(px, py, qx, qy, 2.4 * size, c, a);
    }
  }
  if (v.on) return;
  const s = shipSprites(v.p)[2],
    q = (tt / RIP.ghost.time) % 1,
    way = RIP.ghost.way * (1 - (1 - q) ** 2), // schnell los, sanft auslaufen
    fade = Math.min(1, (1 - q) * 3);
  gxLine(X, Y, X + ux * way, Y + uy * way, 1.5, '#ffe08a', 0.5 * fade);
  // Zwei Silhouetten als Nachbilder, dann das Geisterschiff selbst (echtes Schiff, leicht durchsichtig)
  for (const [back, a] of [[0.45, 0.16], [0.72, 0.28], [1, 0.95]]) {
    const gx = X + ux * way * back,
      gy = Y + uy * way * back;
    gxImg(back < 1 ? s.wh : s.img, snap(gx) - (s.w >> 1), snap(gy) - (s.h >> 1), { a: a * fade, tint: back < 1 ? c : '#d8f4ff' });
  }
  gxGlow(X + ux * way, Y + uy * way, 16, c, 0.35 * fade);
}

/** Der Panzer an der Stelle, die gerade aufgezogen wird: Risse wachsen mit der Spannung, dahinter dringt Glut heraus. */
function ripDrawStrain(b, v) {
  const w = ripWound(b, v);
  if (v.k < 0.05 || v.torn || w.open > 0) return;
  const s = ripSpot(b, w),
    X = lx(s.x),
    Y = lx(s.y),
    R = (b.ph == 1 ? 13 : 24) * (0.35 + 0.65 * v.k),
    col = ripHeat(v.k),
    jit = v.on ? Math.sin(tt * 60) * v.k : 0;
  gxGlow(X, Y, R * 2, col, 0.3 + 0.6 * v.k);
  for (let j = 0; j < 7; j++) {
    // Zackiger Riss aus zwei Stücken, je Strahl eigene Länge und eigener Knick
    const a = (j / 7) * TAU + 0.4,
      r = R * (0.75 + 0.25 * Math.sin(j * 2.7)),
      kx = X + Math.cos(a + 0.35) * r * 0.55 + jit,
      ky = Y + Math.sin(a + 0.35) * r * 0.55,
      ex = X + Math.cos(a) * r,
      ey = Y + Math.sin(a) * r;
    for (const [wide, c] of [[3, '#2a0610'], [1.5, col]]) {
      gxLine(X + jit, Y, kx, ky, wide, c, 1);
      gxLine(kx, ky, ex, ey, wide * 0.8, c, 1);
    }
  }
}

/** Pilotenfarben der Zugpfeile: Pilot 1 Cyan, Pilot 2 Bernstein wie im HUD. */
const RIP_PCOL = ['#3ad0ff', '#ffb43a'];

/** Rankenhieb: blinkende Warnspur mit wanderndem Licht, dann der einschlagende Strang. */
function ripDrawLash(b, l) {
  const L = RIP.lash,
    o = heartSocket(b, l.s),
    x0 = lx(o.x),
    y0 = lx(o.y),
    x1 = lx(l.x),
    y1 = lx(l.y);
  if (l.t < L.warn) {
    const k = l.t / L.warn,
      blink = ((tt * (6 + k * 12)) | 0) % 2;
    // Gestrichelte Spur in voller Trefferbreite
    const d = Math.hypot(x1 - x0, y1 - y0) || 1,
      nx = (-(y1 - y0) / d) * (L.w / 2),
      ny = ((x1 - x0) / d) * (L.w / 2);
    for (let j = 0; j < 30; j++) {
      const a = j / 30,
        c = (j + 0.5) / 30;
      for (const s of [-1, 1])
        gxLine(x0 + (x1 - x0) * a + nx * s, y0 + (y1 - y0) * a + ny * s, x0 + (x1 - x0) * c + nx * s, y0 + (y1 - y0) * c + ny * s, 2, '#ff3b30', blink ? 1 : 0.5);
    }
    gxGlow(x0, y0, 12 + k * 12, '#ff3b30', 0.8);
    return;
  }
  const q = Math.min(1, (l.t - L.warn) / 0.08); // schießt in 0,08 s durchs Feld
  chain([[o.x, o.y], [o.x + (l.x - o.x) * q, o.y + (l.y - o.y) * q]], SP.heartVine, 0);
  gxGlowLine(x0, y0, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 14, '#ff3b30', 0.6);
}

/** Lose Enden des gerissenen Lichtbogens: gezackte Blitze, die von den Bruchkanten herabpeitschen. */
function ripDrawWhips(b) {
  if (ripArcOn(b)) return;
  for (const line of ripArcLines(b)) {
    const [ax, ay, cx, cy] = line.map(lx),
      n = 11;
    let px = ax,
      py = ay;
    for (let j = 1; j <= n; j++) {
      const t = j / n,
        x = ax + (cx - ax) * t + Math.sin(tt * 50 + j * 2.7) * 4 * t,
        y = ay + (cy - ay) * t + Math.cos(tt * 43 + j * 1.9) * 3 * t;
      gxLine(px, py, x, y, 2.2, '#ff3b6b', 0.9);
      gxLine(px, py, x, y, 1, '#fff4c8', 1);
      px = x;
      py = y;
    }
    gxGlowLine(ax, ay, cx, cy, 12, '#ff3b6b', 0.6);
    gxGlow(cx, cy, 9, '#fff4c8', 0.8);
  }
}
