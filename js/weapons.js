/* Biostorm · Waffen mit Charakter (Etappe 3 des Gameplay-Upgrades):
   drei Hauptwaffen zur Wahl, Aufladeschuss, Verbundschuss zu zweit, Module mit drei Steckplätzen,
   Waffenkapsel und die Sektor-Wertung mit Medaillen nach jedem Boss.
   Läuft beim Gastgeber (bzw. solo/lokal); der Gast zeichnet nur, was im Spielzustand G ankommt.
   Händler-Angebote und Preise stehen in js/shop.js, Schiffsbewegung und Schaden in js/player.js. */

/* ---------- Hauptwaffen ---------- */

/**
 * Die drei Hauptwaffen. Jeder Pilot wählt seine eigene (Phil, 2026-12-09) über die Waffenkapsel oder beim Händler.
 * n Name, s Kurzname für die Seitenleiste, c Erkennungsfarbe (Kapsel, Ladeschuss, Händler),
 * snd eigener Schussklang (fehlt er, klingt 'shot'),
 * d Beschreibung, cool Sekunden zwischen zwei Salven, rapid dasselbe mit Schnellfeuer-Pickup.
 * Die Power-Stufe (1–5) bleibt beim Wechsel erhalten; die Salven je Stufe stehen in fireMain().
 */
const WPN = {
  plasma: {
    n: 'Plasma',
    s: 'PLASMA',
    c: '#ff7ad9',
    d: 'Breiter Fächer, trifft viele Gegner auf einmal',
    cool: 0.13,
    rapid: 0.075
  },
  lance: {
    n: 'Lanze',
    s: 'LANZE',
    c: '#6dffb3',
    snd: 'shotLance',
    d: 'Schmaler Strahl, durchschlägt Gegner, stark gegen Bosse',
    cool: 0.2,
    rapid: 0.12
  },
  needle: {
    n: 'Schwarmnadeln',
    s: 'NADELN',
    c: '#8fb8ff',
    snd: 'shotNeedle',
    d: 'Viele schwache Nadeln, die leicht ihr Ziel suchen',
    cool: 0.1,
    rapid: 0.06
  }
};
/** Reihenfolge beim Durchschalten (Waffenkapsel und Händler). */
const WPN_ORDER = ['plasma', 'lance', 'needle'];
/** Nächste Waffe nach id in WPN_ORDER. */
const nextWpn = id => WPN_ORDER[(WPN_ORDER.indexOf(id) + 1) % WPN_ORDER.length];

/**
 * Legt einen Schuss von Pilot p an. a = Winkel zur Senkrechten (0 = gerade nach oben).
 * o: d Schaden, sp Tempo in px/s, k Art ('b' Plasma, 'l' Lanze, 'n' Nadel, 's' Drohne, 'C' Ladeschuss),
 * pierce = wie viele Gegner er zusätzlich durchschlägt, r Trefferradius, main = zählt für Verbund-Bonus und Wertung.
 */
function addShot(p, x, y, a, o = {}) {
  const sp = o.sp || 640,
    bonus = o.main && G.link ? LINK_BONUS : 1, // Verbundschuss: Hauptwaffen beider Piloten +25 %
    zap = o.main ? flyShotK(p) : 1, // Funkenladung neben einem Blitz (js/coopfly.js)
    b = { x, y, vx: Math.sin(a) * sp, vy: -Math.cos(a) * sp, d: (o.d || 1) * bonus * zap, o: p, k: o.k || 'b' };
  if (bonus > 1) b.lk = 1; // Verbundschuss: Hitze gegen Eisschranken (js/coopfly.js)
  if (o.pierce) b.pierce = o.pierce;
  if (o.r) b.r = o.r;
  if (o.main) {
    b.m = 1;
    statsFor().shots++;
  }
  G.pb.push(b);
  return b;
}

/** Pilot p feuert: Salve der Hauptwaffe, dazu jede zweite Salve die Module (Flanke, Heck, Drohnen). */
function fireP(p) {
  const w = WPN[p.wpn] || WPN.plasma;
  // Überladung der Resonanz (js/reso.js) verkürzt die Pause zwischen zwei Salven
  p.cool = (p.rapid > 0 ? w.rapid : w.cool) / (p.ro > 0 ? RESO.rate : 1);
  p.alt = !p.alt;
  fireMain(p);
  if (p.alt) fireModules(p);
  // Eigener Schussklang je Waffe, solange es ihn gibt (js/audio.js); Plasma behält 'shot'
  sfx(w.snd && sfxHas(w.snd) ? w.snd : 'shot', 0, false, p.x);
}

/** Salve der Hauptwaffe je Waffe und Power-Stufe (1–5). */
function fireMain(p) {
  const y = p.y - 16,
    L = Math.max(1, Math.min(5, p.power)),
    S = (dx, a, o) => addShot(p, p.x + dx, y, a, { main: 1, ...o });
  if (p.wpn == 'lance') {
    // Lanze: wenige, schnelle Strahlen nah an der Mitte, die durch Gegner hindurchgehen.
    // Schaden je Strahl so gewählt, dass die Lanze auf ein Ziel etwa so stark ist wie Plasma in der Breite.
    const beams = L == 1 ? [0] : L <= 3 ? [-3, 3] : [-5, 0, 5],
      d = [1.8, 1.6, 2.1, 2.0, 2.6][L - 1],
      pierce = L >= 3 ? 2 : 1;
    for (const dx of beams) S(dx, 0, { k: 'l', d, sp: 900, pierce });
    return;
  }
  if (p.wpn == 'needle') {
    // Schwarmnadeln: Stufe + 1 schwache Nadeln im Fächer, sie lenken leicht zum nächsten Gegner (steerShot)
    const n = L + 1;
    for (let j = 0; j < n; j++) S((j - (n - 1) / 2) * 3, (j - (n - 1) / 2) * 0.14, { k: 'n', d: 0.5, sp: 560 });
    return;
  }
  // Plasma: der breite Fächer wie bisher
  switch (L) {
    case 1:
      S(0, 0);
      break;
    case 2:
      S(-5, 0);
      S(5, 0);
      break;
    case 3:
      S(0, 0);
      S(-7, -0.08);
      S(7, 0.08);
      break;
    case 4:
      S(-4, 0);
      S(4, 0);
      S(-9, -0.12);
      S(9, 0.12);
      break;
    default:
      S(-4, 0, { d: 1.2 });
      S(4, 0, { d: 1.2 });
      S(-9, -0.1);
      S(9, 0.1);
      S(-12, -0.22);
      S(12, 0.22);
  }
}

/** Module, die mitschießen: Flankenwerfer, Heckstachel und Begleitdrohnen (schwächer als die Hauptwaffe). */
function fireModules(p) {
  const y = p.y - 16;
  if (p.side) {
    // Zusatzwaffen schwächer als die Hauptkanone (Schaden 0,5), damit Händler-Upgrades nicht alles erledigen
    addShot(p, p.x - 10, p.y, -1.3, { d: 0.5 });
    addShot(p, p.x + 10, p.y, 1.3, { d: 0.5 });
    if (p.side > 1) {
      addShot(p, p.x - 10, y, -0.7, { d: 0.5 });
      addShot(p, p.x + 10, y, 0.7, { d: 0.5 });
    }
  }
  if (p.rear) {
    addShot(p, p.x, p.y + 14, Math.PI, { d: 0.6 });
    addShot(p, p.x - 4, p.y + 14, Math.PI + 0.35, { d: 0.5 });
    addShot(p, p.x + 4, p.y + 14, Math.PI - 0.35, { d: 0.5 });
  }
  for (let j = 0; j < p.drone; j++) {
    const a = p.da + j * Math.PI;
    addShot(p, p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 16 - 4, 0, { d: 0.5, sp: 600, k: 's' });
  }
}

/**
 * Lenkt zielsuchende Schüsse (pro Bild, aus update() in js/main.js):
 * Suchsporen ('h') drehen scharf und werden schneller, Schwarmnadeln ('n') drehen nur sanft und nur nach vorn.
 */
function steerShot(b, dt) {
  const tg = nearestEnemy(b.x, b.y);
  if (b.k == 'h') {
    b.t += dt;
    if (!tg) return void (b.vy -= 400 * dt);
    turnShot(b, tg, 6 * dt, Math.min(520, Math.hypot(b.vx, b.vy) + 500 * dt));
  } else if (b.k == 'n' && tg && tg.y < b.y) {
    // Bei Mini-Bossen mit seitlichen Schwachstellen lenken die Nadeln dorthin statt auf den Panzer (js/coop.js)
    turnShot(b, coopAimPoint(tg, b) || tg, 2.4 * dt, Math.hypot(b.vx, b.vy));
  }
}
/** Dreht Schuss b höchstens um maxTurn (Bogenmaß) Richtung Ziel tg und setzt Tempo sp. */
function turnShot(b, tg, maxTurn, sp) {
  const want = Math.atan2(tg.y - b.y, tg.x - b.x),
    cur = Math.atan2(b.vy, b.vx),
    diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur)),
    na = cur + clamp(diff, -maxTurn, maxTurn);
  b.vx = Math.cos(na) * sp;
  b.vy = Math.sin(na) * sp;
}

/**
 * Welche Gegner ein durchschlagender Schuss schon getroffen hat. Liegt bewusst außerhalb von G,
 * damit es nicht im Netz-Schnappschuss landet (der Gast rechnet keine Treffer).
 */
const PIERCED = new WeakMap();
/**
 * Schuss b trifft Gegner e (aus der Treffer-Schleife in js/main.js). Gibt false zurück, wenn ein
 * durchschlagender Schuss diesen Gegner schon getroffen hat. Normale Schüsse vergehen, Lanze und Ladeschuss
 * fliegen weiter, bis ihr Durchschlag verbraucht ist.
 */
function shotStrikes(b, e) {
  countHit(b);
  if (!b.pierce) {
    b.dead = 1;
    return true;
  }
  let hit = PIERCED.get(b);
  if (!hit) PIERCED.set(b, (hit = new Set()));
  if (hit.has(e)) return false;
  hit.add(e);
  b.pierce--;
  if (b.pierce < 0) b.dead = 1;
  return true;
}
/** Zählt einen Treffer der Hauptwaffe für die Trefferquote (jeder Schuss höchstens einmal). */
function countHit(b) {
  if (!b.m || b.hc) return;
  b.hc = 1;
  statsFor().hits++;
}

/* ---------- Aufladeschuss (W2) ---------- */

/** Sekunden ohne Feuern, bis der Ladeschuss bereit ist. */
const CHARGE_TIME = 1;
/**
 * Großer, durchschlagender Schuss: entsteht, wenn man das Feuer mindestens CHARGE_TIME losgelassen hat
 * und wieder drückt. Belohnt Timing statt Dauerfeuer. Schaden wächst mit der Power-Stufe (6,5 bis 12,5).
 */
function chargeShot(p) {
  addShot(p, p.x, p.y - 20, 0, { main: 1, k: 'C', d: 5 + 1.5 * p.power, sp: 520, pierce: 3, r: 12 });
  sfx(sfxHas('shotCharge') ? 'shotCharge' : 'charge', 0, false, p.x);
  pfxNet('shotHit', p.x, p.y - 26, 'C'); // Mündungsknall (js/impact.js)
}

/* ---------- Verbundschuss zu zweit (K2) ---------- */

/** Höchstabstand der beiden Schiffe (logische Pixel), Schadensbonus der Hauptwaffen und Schaden des Bandes pro s. */
const LINK_DIST = 110,
  LINK_BONUS = 1.25,
  LINK_DPS = 6;
/** Fliegen beide Piloten nah beieinander? Dann spannt sich ein Energieband zwischen ihnen. */
function linkActive() {
  if (G.players.length < 2 || G.phase == 'clear') return false;
  const [a, b] = G.players;
  return alive(a) && alive(b) && Math.hypot(a.x - b.x, a.y - b.y) < LINK_DIST;
}
/** Abstand von Punkt (x, y) zur Strecke zwischen den Schiffen a und b. */
function distToBand(x, y, a, b) {
  const vx = b.x - a.x,
    vy = b.y - a.y,
    k = clamp(((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
  return Math.hypot(x - (a.x + vx * k), y - (a.y + vy * k));
}
/** Band aktualisieren: an/aus mit Ton, Schaden an Gegnern, die es berühren (Bosse und Mini-Bosse nicht, deren Taktik bleibt Pflicht). */
function updLink(dt) {
  const was = G.link;
  G.link = linkActive() ? 1 : 0;
  G.linkCd = Math.max(0, (G.linkCd || 0) - dt);
  if (G.link && !was && G.linkCd <= 0) {
    sfx('lock');
    G.linkCd = 2; // Ton höchstens alle 2 s, sonst klickt es beim Hin- und Herfliegen
  }
  if (!G.link) return;
  const [a, b] = G.players;
  for (const e of G.en) {
    // Mini-Bosse nimmt das Band nicht mit: Bei ihnen zählt der Koop-Zug (js/coop.js)
    if (e.dead || e.hid || e.mini || distToBand(e.x, e.y, a, b) > e.r + 3) continue;
    e.hp -= LINK_DPS * dt;
    e.flash = 0.05;
    if (e.hp <= 0) killE(e, Math.hypot(e.x - a.x, e.y - a.y) < Math.hypot(e.x - b.x, e.y - b.y) ? a : b);
  }
}

/* ---------- Module (W4) ---------- */

/** Steckplätze je Schiff. Flanke, Heck, Suchsporen, Drohne, Schildgenerator, Magnet und Reflektor teilen sie sich. */
const MOD_SLOTS = 3;
/** Kennungen der Module (gleich den Feldern am Piloten und den ids in ITEMS, js/shop.js) mit Kurznamen. */
const MODS = {
  side: 'FLANKE',
  rear: 'HECK',
  homing: 'SPOREN',
  drone: 'DROHNE',
  regen: 'SCHILD',
  magnet: 'MAGNET',
  refl: 'REFLEKT'
};
/** Belegte Steckplätze von Pilot p (ein Modul belegt einen Platz, egal welche Stufe). */
const modSlots = p => Object.keys(MODS).filter(k => p[k] > 0).length;

/** Schildgenerator: Wartezeit nach dem letzten Treffer (s) und Ladung pro Sekunde. */
const REGEN_DELAY = 3,
  REGEN_RATE = 3;
/** Reflektor: Sekunden zwischen zwei zurückgeworfenen Kugeln und Fangradius (logische Pixel). */
const REFL_TIME = 5,
  REFL_RANGE = 30;
/** Fangradius für Credits und Kapseln ohne bzw. mit Magnet (logische Pixel). */
function magnetRange(p, k) {
  // Credit-Ketten liegen absichtlich an riskanten Stellen: man muss fast hindurchfliegen (js/flight.js)
  const base = k.ch ? COINS.magnet : k.k == 'c' ? 110 : 60;
  return p.magnet ? base * 2 : base;
}

/** Reflektor bereit: die nächste Gegnerkugel in Reichweite fliegt als eigener Schuss nach oben zurück. */
function reflect(p) {
  for (const b of G.eb) {
    if (b.dead || Math.hypot(b.x - p.x, b.y - p.y) > REFL_RANGE) continue;
    b.dead = 1;
    addShot(p, b.x, b.y, R(-0.15, 0.15), { d: 2, sp: 560 });
    p.reflT = REFL_TIME;
    sfx('clink');
    pfxNet('clink', b.x, b.y);
    return;
  }
}

/* ---------- Waffenkapsel (W1) ---------- */

/** Sekunden je Farbe der Waffenkapsel: wer sie einsammelt, bekommt die gerade angezeigte Waffe. */
const WPN_CYCLE = 1.2;
/** Index der Waffe, die Kapsel k gerade anzeigt (0 Plasma, 1 Lanze, 2 Nadeln). */
const wpnCycle = k => Math.floor((k.t || 0) / WPN_CYCLE) % WPN_ORDER.length;
/** Sprite- und Farbschlüssel eines Pickups (Waffenkapsel je nach Farbe W0, W1, W2). */
const capKey = k => (k.k == 'W' ? 'W' + wpnCycle(k) : k.k);
/** Pilot p sammelt eine Waffenkapsel: wechselt zur angezeigten Waffe, dieselbe Waffe gibt 50 Credits. */
function pickWeapon(p, k) {
  const id = WPN_ORDER[wpnCycle(k)];
  sfx('pickPower');
  taskProgress('wcap', 1); // Auftrag "Waffenkapseln" (js/meta.js)
  if (p.wpn == id) {
    G.cash += 50;
    fText(k.x, k.y, '+50', p.c);
    return;
  }
  p.wpn = id;
  fText(k.x, k.y, WPN[id].n, WPN[id].c);
}
/** Sekunde im Sektor, zu der einmal eine Waffenkapsel von oben kommt (zusätzlich zum Händler). */
const WPN_DROP_T = 25;

/* ---------- Sektor-Wertung (R4) ---------- */

/** Statistik des laufenden Sektors (wird bei jedem neuen Sektor frisch angelegt). */
function statsFor() {
  if (!G.st || G.st.lv != G.level) G.st = { lv: G.level, shots: 0, hits: 0, hurt: 0, combo: 1, bt: 0, wdrop: 0 };
  return G.st;
}
/**
 * Ziele der Wertung, an einer Stelle einstellbar: Trefferquote der Hauptwaffe (Anteil),
 * kassierte Treffer je Pilot, höchste Kombo, Sekunden für den Boss.
 * Bossjagd (ab v0.4.52): Ohne Wellen gibt es keine Kombo, Gold war dort also unerreichbar. Das dritte Ziel heißt
 * dort "ohne Pulsbombe" (Zähler G.ms.bomb aus js/meta.js).
 */
const RATE = { acc: 0.4, hurt: 3, combo: 4, boss: 90 };
/** Medaillen nach erfüllten Zielen (2 Bronze, 3 Silber, 4 Gold) und ihr Rabatt beim nächsten Händler. */
const MEDAL = [
  { n: 'BRONZE', c: '#d9905a', disc: 0 },
  { n: 'SILBER', c: '#d6e2ea', disc: 0.05 },
  { n: 'GOLD', c: '#ffd25e', disc: 0.1 }
];
/**
 * Wie viele Sekunden die Bilanz die Pause nach dem Boss verlängert. Die Bilanz blendet vor dem
 * Sturzflug (M7_DIVE_T, js/mode7.js) aus, damit der Sturzflug frei bleibt; lesbar ist sie also
 * etwa RATE_SHOW + 3,5 − M7_DIVE_T − RATE_FADE Sekunden.
 */
const RATE_SHOW = 4;
/** Ausblenden von Bilanz und Überschrift kurz vor dem Sturzflug (Sekunden). */
const RATE_FADE = 0.5;
/**
 * Boss besiegt: Bilanz des Sektors ziehen (für die Anzeige in drawPlay, js/ui.js) und den Rabatt
 * für den nächsten Händler setzen. Verlängert die Pause nach dem Boss, damit man die Bilanz lesen kann.
 */
function rateSector() {
  const s = statsFor(),
    n = G.players.length,
    acc = s.shots ? s.hits / s.shots : 0,
    rush = G.mode == 'rush',
    third = rush ? !(G.ms && G.ms.bomb) : s.combo >= RATE.combo, // Kombo bzw. in der Bossjagd ohne Pulsbombe
    ok = [acc >= RATE.acc, s.hurt <= RATE.hurt * n, third, s.bt <= RATE.boss],
    pts = ok.filter(Boolean).length,
    medal = pts - 2; // -1 / -2 = keine Medaille
  G.rate = {
    acc: Math.round(acc * 100),
    hurt: s.hurt,
    combo: s.combo,
    bt: Math.round(s.bt),
    rush: rush ? 1 : 0, // Anzeige (drawRating) zeigt dann die Bomben-Zeile statt der Kombo
    bomb: rush && G.ms ? G.ms.bomb : 0,
    ok: ok.map(v => (v ? 1 : 0)),
    medal: Math.max(-1, medal)
  };
  G.disc = medal >= 0 ? MEDAL[medal].disc : 0;
  G.clearT += RATE_SHOW;
  starXtraPay(); // Extra von der Sternenkarte: 10 % der im Sektor verdienten Credits (js/starmap.js)
  metaSectorRated(G.rate); // Abzeichen und Aufträge (js/meta.js)
  if (medal >= 0) sfx(medal == 2 ? 'ready' : 'select');
}

/* ---------- Pro Bild ---------- */

/**
 * Waffen-Logik pro Bild (aus update() in js/main.js, nach updPlayers):
 * Aufladeschuss, Schildgenerator, Reflektor, Verbundschuss, Waffenkapsel und Statistik.
 */
function weaponTick(dt) {
  const s = statsFor();
  s.combo = Math.max(s.combo, comboMult());
  if (G.phase == 'boss') s.bt += dt;
  // Einmal je Sektor schwebt eine Waffenkapsel von oben herein
  if (!s.wdrop && G.phase == 'waves' && G.t > WPN_DROP_T) {
    s.wdrop = 1;
    G.pk.push({ k: 'W', x: R(W * 0.3, W * 0.7), y: -12, vy: 45, vx: 0, t: 0 });
  }
  G.players.forEach((p, i) => {
    if (!alive(p)) {
      p.chg = 0;
      return;
    }
    const c = IN[i];
    // Bonus-Etappe ohne Waffen: kein Aufladeschuss (js/bonus.js)
    if (bonusNoFire()) p.chg = 0;
    // Aufladeschuss: lädt, solange das Feuer losgelassen ist, und löst beim nächsten Druck aus
    else if (!c.f) {
      const was = p.chg || 0;
      p.chg = Math.min(1, was + dt / CHARGE_TIME);
      if (was < 1 && p.chg >= 1) sfx('lock');
    } else {
      if (p.chg >= 1) chargeShot(p);
      p.chg = 0;
    }
    // Schildgenerator lädt nach REGEN_DELAY Sekunden ohne Treffer (calm setzt hurt() zurück)
    p.calm = (p.calm || 0) + dt;
    if (p.regen && p.calm > REGEN_DELAY && p.energy < 100) p.energy = Math.min(100, p.energy + REGEN_RATE * dt);
    // Reflektor
    if (p.refl) {
      p.reflT = Math.max(0, (p.reflT || 0) - dt);
      if (p.reflT <= 0) reflect(p);
    }
  });
  updLink(dt);
  resoTick(dt); // Resonanz: Knopf, Überladung, Gleichklang-Klinge (js/reso.js)
}

/* ---------- Zeichnen (läuft auch beim Gast, nur aus dem Spielzustand) ---------- */

/** Eigene Schüsse: Plasma als Leuchtspur, Lanze als langer Strahl, Nadeln als Funken, Ladeschuss als Kugel. */
function drawPlayerShots() {
  for (const b of G.pb) {
    const x = lx(b.x),
      y = lx(b.y),
      c = b.o ? b.o.c : '#ffffff';
    if (b.k == 'h') {
      // Suchspore: Punkt mit hellem Kern
      gxRect(x - 1, y - 1, 3, 3, c);
      gxRect(x, y, 1, 1, '#fff');
      gxGlow(x + 0.5, y + 0.5, 9, c, 0.6);
    } else if (b.k == 'C') {
      // Ladeschuss: pulsierende Kugel in der Waffenfarbe des Piloten
      const wc = (WPN[b.o && b.o.wpn] || WPN.plasma).c,
        pulse = 0.5 + 0.5 * Math.sin(tt * 30);
      gxCircle(x, y, 3.5 + pulse * 0.5, wc, 0.9);
      gxCircle(x, y, 1.8, '#ffffff');
      gxGlow(x, y, 18 + pulse * 4, wc, 0.8);
    } else if (b.k == 'l') {
      // Lanze: langer, gerader Strahl mit weißem Kern
      gxLine(x, y, x, y + 8, 1.5, c, 0.85);
      gxLine(x, y, x, y + 6, 0.6, '#ffffff');
      gxGlowLine(x, y, x, y + 8, 3, c, 0.55);
    } else if (b.k == 'n') {
      // Schwarmnadel: kurzer heller Funke mit Schweif entlang der Flugrichtung
      const sp = Math.hypot(b.vx, b.vy) || 1,
        ux = b.vx / sp,
        uy = b.vy / sp;
      gxLine(x - ux * 3, y - uy * 3, x, y, 0.8, c, 0.8);
      gxRect(x - 0.5, y - 0.5, 1, 1, '#ffffff');
      gxGlow(x, y, 5, c, 0.4);
    } else {
      // Plasma, Module, Drohnen: Leuchtspur mit hellem Kopf
      const vx = b.vx / 640,
        vy = b.vy / 640,
        l = b.k == 's' ? 2 : 4;
      for (let j = 0; j <= l * PXS; j++) {
        const jj = j / PXS;
        gxRect(snap(x - vx * jj), snap(y - vy * jj), jj ? 1 / PXS + 0.5 : 2, 1 / PXS + 0.5, c, 1 - (jj / l) * 0.5);
      }
      gxRect(x, y, 1, 1, '#fff');
      gxGlow(x + 0.5, y + 1, 7, c, 0.5);
    }
  }
}

/** Effekte an den Schiffen: Energieband des Verbundschusses, Ladeanzeige an der Nase, bereiter Reflektor, Resonanz. */
function drawWeaponFx() {
  // Minispiele mit noBand (Glutlauf: Schiffe fliegen hintereinander) zeichnen das Band nicht, es würde das vordere Schiff überstrahlen
  if (G.link && G.players.length > 1 && !(inBonus() && BONUS_GAMES[G.bo.id].noBand)) {
    const [a, b] = G.players,
      ax = lx(a.x),
      ay = lx(a.y),
      bx = lx(b.x),
      by = lx(b.y),
      flick = 0.6 + 0.4 * Math.sin(tt * 40);
    // Zwei verdrillte Linien in den Pilotenfarben, dazu wandernde Lichtpunkte
    gxLine(ax, ay - 0.5, bx, by - 0.5, 1, a.c, 0.5 * flick, true);
    gxLine(ax, ay + 0.5, bx, by + 0.5, 1, b.c, 0.5 * flick, true);
    gxLine(ax, ay, bx, by, 0.5, '#ffffff', 0.7);
    gxGlowLine(ax, ay, bx, by, 4, '#e8fbff', 0.35 * flick);
    for (let j = 0; j < 3; j++) {
      const k = (tt * 1.5 + j / 3) % 1;
      gxRect(snap(ax + (bx - ax) * k), snap(ay + (by - ay) * k), 1, 1, '#ffffff');
    }
  }
  for (const p of G.players) {
    if (!alive(p)) continue;
    impDrawMuzzle(p); // Mündungsblitz je Waffe (js/impact.js)
    const wc = (WPN[p.wpn] || WPN.plasma).c,
      nx = lx(p.x),
      ny = lx(p.y - 20);
    // Ladeanzeige erst ab einem Viertel, damit kurzes Loslassen nicht flackert; voll = pulsierender weißer Kern
    if (p.chg > 0.25) {
      const full = p.chg >= 1,
        r = 0.6 + p.chg * 1.6 + (full ? 0.4 * Math.sin(tt * 20) : 0);
      gxCircle(nx, ny, r, wc, 0.85);
      if (full) gxCircle(nx, ny, r * 0.5, '#ffffff');
      gxGlow(nx, ny, 5 + p.chg * 9, wc, 0.3 + p.chg * 0.4);
    }
    // Reflektor bereit: feiner Lichtbogen vor dem Bug (kein Rahmen ums Schiff)
    if (p.refl && p.reflT <= 0) {
      for (let j = -3; j <= 3; j++) {
        const ang = -Math.PI / 2 + j * 0.22;
        gxRect(snap(lx(p.x) + Math.cos(ang) * 13), snap(lx(p.y) + Math.sin(ang) * 13), 1, 1, '#cdeeff', 0.55);
      }
    }
  }  resoDraw(); // Resonanz: Ring am Schiff, Überladung, Gleichklang-Klinge (js/reso.js)
}
