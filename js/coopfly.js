/* Biostorm · Koop-Manöver im Flug (ab v0.4.16): zwei Mechaniken je Sektor, die zu zweit Zusammenspiel verlangen.

   Phil (2026-12-10): je Sektor eine starke Koop-Mechanik und eine zweite, die aus einem vorhandenen Ereignis
   entsteht. Zu zweit bleibt der alte Weg offen, ist aber langsamer oder riskanter; allein gibt es einen Ersatz.
   Gelungenes Zusammenspiel zählt für die Abzeichen "Seite an Seite" und "Eingespielt" (js/meta.js).
   Keine Text-Hinweise: alles zeigt sich über Leuchten, Lichtfäden, Blinken und Klänge.

   Sektor          stark                                   aus einem Ereignis
   Brutnest        Membranpaar: zwei Knoten einer Membran  Herzschlag: wer an einer Wand steht, stemmt sie auf
                   zugleich treffen, sie reißt ganz auf
   Tiefenschlund   Blitzpeitsche (Sturmfront): schlägt ein  Gasstrudel: von zwei Seiten am Auge ziehen, bis
                   Blitz durchs Energieband, lädt es sich    der Strudel zerreißt
                   auf und grillt Gegner und Kugeln
   Kerberos        Gekreuzte Schalter (Alarm): der Schalter Hüllenbruch: das Energieband hält beide Schiffe
                   an einer Wand öffnet das Schott drüben    gegen den Sog (Rettungsleine)
   Kern            Nervenpaar: beide Nervenkerne einer       Trümmerfeld: Wucherungen fesseln ein Schiff mit
                   Schranke zusammen, sonst wächst einer nach Ranken, der Partner schießt es frei
   Frostschweif    Eiswall: Eisschranken brechen unter Hitze Eissturm: die Schiffe vereisen, die Nähe des
                   (Verbundschuss, allein der Ladeschuss)    Partners taut auf (auch Frostnetze)
   Schiffsfriedhof Lampenträger (Stromausfall): nur ein     Magnetsturm: das Energieband ist ein Feld, das
                   Schiff trägt den Kegel; was er anstrahlt, Schrott und Kugeln abfängt (Polarität)
                   trifft der Partner härter
   Glutschmiede    Schmiedepresse: einer hält den Stempel   Lavaflut: zwei Schleusenventile zugleich
                   per Beschuss oben, der andere holt den    zerschießen, dann sinkt die Lava sofort
                   Glutbarren darunter
   Singularität    Gegengewicht: Sternenstaub treibt im Sog Zeitblase: wer in der Blase steht, hält die
                   am oberen Rand; das Band verankert das   Kugeln darin an, der Partner schießt sie ab
                   obere Schiff am unteren
   Sonnenkorona    Sonnenschirm: eine Schildplatte trägt    Schattenbrücke (Eruption): wer im Schatten
                   man zu zweit am Band; darüber ist es     steht, schützt den verbundenen Partner mit;
                   dunkel, die Welle lädt sie zur Lichtlanze der Schatten reicht über das Band

   Anbindung (kleine Haken, damit die Dateien getrennt bleiben):
   - js/sector.js:  SEC_EXT (update, post, reset, below, above), obHitShot() fragt zuerst flyShot()
   - js/terrain.js: addGate() → flyGateAdd(), gateShot() → flyGateShot() und flyCoreDown(), updGate() → flyGateUpd()
   - js/events.js:  evSqueeze(s) nimmt flyBrace(s) dazu (Herzschlag je Seite)
   - js/game.js:    wallL/wallR fragen evSqueeze(0)/evSqueeze(1)
   - js/weapons.js: addShot() markiert Verbundschüsse (lk) und nimmt flyShotK() (Blitzladung) dazu
   - js/grave.js:   Stromausfall fragt flyLampLight() nach Lampe und Kegel
   - tools/balance.mjs: danger() nimmt flyDanger() dazu (Presse, Sogzone)
   Der ganze Zustand liegt in G.fly, an den Schiffen (ice, zap) und an Hindernissen und Ereignissen (G.ob, G.ev);
   der Gast bekommt ihn mit jedem Schnappschuss und zeichnet nur. Bezüge stehen als Nummern darin, nie als Objekte. */

/* ---------- Werte ---------- */

/** Die beiden Koop-Manöver je Sektor-Thema (Kennungen für Abzeichen und Speicherstand META.fly). */
const FLY_MECH = {
  bio: ['membrane', 'brace'],
  deep: ['whip', 'tear'],
  mech: ['switch', 'leash'],
  hive: ['nerves', 'vine'],
  ice: ['heat', 'aura'],
  grave: ['lamp', 'polar'],
  forge: ['press', 'sluice'],
  void: ['anchor', 'bubble'],
  sun: ['parasol', 'umbra']
};
/** Alle Kennungen aller Sektoren (Abzeichen "Eingespielt"). */
const FLY_ALL = Object.values(FLY_MECH).flat();
/** Wellenuhr-Zeiten (G.wt), zu denen Schmiedepresse und Sternenstaub erscheinen (in Lücken des Bauplans BAU). */
const FLY_TIMES = { forge: [57, 70], void: [20, 66], sun: [24, 64] };
/** Wert einer Credit-Münze, die ein gelungenes Manöver ausschüttet. */
const FLY_COIN = 15;

/** Membranpaar: halbe Trefferbreite der Knoten, Abstand vom Rand der Membran, Zeitfenster zu zweit und allein (s). */
const KNOT = { r: 15, inset: 26, win: 1, solo: 3 };
/** Nervenpaar: so lange (s) nach dem ersten Kern muss der zweite fallen, sonst wächst der erste nach; Paar-Fenster. */
const CORE_REGROW = 2.5,
  CORE_PAIR = 1;
/** Eiswall: Hitze (Verbundschuss, Ladeschuss) macht so viel Schaden wie HEAT_K normale Treffer. */
const HEAT_K = 4;
/**
 * Wärmeaura: Reichweite (px), Vereisung je Sekunde im Eissturm zu zweit und allein, Obergrenze zu zweit und allein,
 * Auftauen je Sekunde in der Nähe des Partners, Bremswirkung bei voller Vereisung, Abtauen außerhalb des Sturms.
 */
const AURA = { r: 95, build: 1 / 7, solo: 1 / 12, cap: 0.8, soloCap: 0.5, melt: 1.4, slow: 0.55, fade: 0.6 };
/** Herzschlag: so nah (px) an der Wand stemmt ein Schiff sie auf, so viel vom Einzug hält es ab, so schnell greift es. */
const BRACE = { reach: 80, k: 0.85, rate: 4 };
/** Blitzpeitsche: Ladung (s), Schaden des geladenen Bandes je s, Abstand für die Funkenladung allein (px), deren Dauer und Schadensfaktor. */
const WHIP = { t: 4, dps: 36, near: 52, zapT: 3, zapK: 1.5 };
/** Gasstrudel zerreißen: nötige Zugzeit (s), Mindestabstand seitlich vom Auge (px), Beitrag eines Ladeschusses ins Auge (s). */
const TEAR = { need: 2.2, side: 40, charge: 1.1 };
/** Gekreuzte Schalter: Trefferradius (px), Verzögerung allein (s). */
const SWITCH = { r: 16, soloDelay: 0.5 };
/** Rettungsleine: Anteil des Sogs, den das Band aufhebt (zu zweit verbunden) bzw. den man allein weniger spürt; Haltezeit fürs Manöver. */
const LEASH = { duo: 0.85, solo: 0.25, feat: 4 };
/** Lampenträger: Wechsel (s), Licht der Lampe und Glimmen des Partners (px), Kegel (Länge, halber Winkel), Zusatzschaden des Partners. */
const LAMP = { swap: 7, r: 92, dim: 24, len: 300, half: 0.42, mark: 0.6, feat: 4 };
/** Polarität: Credits je abgefangenem Schrottstück, Anzahl fürs Manöver. */
const POLAR = { val: 5, feat: 3 };
/** Ranken: Reichweite einer Wucherung (px), Energie der Ranke, Selbstbefreiung zu zweit und allein (s), höchstens so viele zugleich. */
const VINE = { reach: 110, hp: 4, duo: 3.5, solo: 1.5, max: 2 };
/**
 * Schmiedepresse: Breite, halbe Höhe des Spalts, offen zu zweit und allein (s), Vorwarnung, Schlag, Heben (s),
 * Halten je Treffer (s), Zeit im Spalt für den Glutbarren (s), Schaden des Stempels.
 */
const PRESS = { w: 120, zh: 30, open: 0.9, soloOpen: 1.8, warn: 0.5, down: 0.35, up: 0.3, hold: 0.45, need: 1.2, dmg: 30 };
/** Lavaschleuse: Paar-Fenster (s), Absinken danach (s), mit einem Ventil zu zweit bzw. allein (s). */
const SLUICE = { pair: 1.5, fast: 3, slow: 6, solo: 4 };
/**
 * Gegengewicht: Höhe des Sternenstaubs, untere Grenze der Sogzone, stärkster Zug (px/s), Schaden am oberen Rand je s,
 * Lebensdauer (s), Zahl der Lichtkörner und ihr Wert, Höhe allein (ohne Sogzone), Körner fürs Manöver.
 */
const ANCHOR = { y: 96, zone: 180, pull: 190, dps: 30, life: 12, orbs: 6, val: 8, soloY: 210, feat: 4 };
/** Zeitblase: Credits je abgeschossener, angehaltener Kugel, Anzahl fürs Manöver. */
const BUBBLE = { val: 2, feat: 5 };
/**
 * Sonnenschirm: halbe Breite des Schattens zu zweit und allein, Schattenlänge nach oben, Griffweite über der Platte,
 * Schwebehöhe ohne Träger, Zeit bis zur eigenen Welle (s), Dauer der Lichtlanze (s) und ihr Schaden je s, Münzen,
 * Lebensdauer nach der Welle (s), Tempo mit nur einem Träger zu zweit (Anteil).
 */
const PSOL = { hw: 74, soloHw: 44, len: 170, grab: 70, hover: 230, waveAt: 7, lance: 1.4, dps: 60, coins: 3, after: 2.5, oneK: 0.3 };

/* ---------- Helfer ---------- */

/** Zu zweit unterwegs (kein Pilot endgültig ausgeschieden)? Entscheidet Koop-Fenster gegen Solo-Ersatz. */
const flyTwo = () => G.players.length > 1 && twoActive();
/** Beide Schiffe gerade im Bild und steuerbar (für Manöver, die beide brauchen)? */
const flyDuo = () => G.players.length > 1 && G.players.every(alive);
/** Partner von Pilot p (oder null). */
const flyMate = p => (G.players.length > 1 ? G.players[1 - p.i] : null);
/** Zustand der Manöver (beim Gast vor dem ersten Schnappschuss noch leer). */
const flyState = () => G && G.fly;

/** Neuer Zustand für einen Sektor. */
function flyReset() {
  G.fly = { done: {}, n: 0, ti: 0, whip: 0, press: [], dust: null, vines: [], lamp: 0, lampT: 0, lit: 0, br: [0, 0], leash: 0, polar: 0 };
}

/** Eine Münze an Stelle (x, y) fallen lassen. */
function flyCoin(x, y, v = FLY_COIN) {
  G.pk.push({ k: 'c', v, x, y, vy: 40, vx: R(-25, 25), t: 0 });
}

/**
 * Ein Manöver ist zu zweit gelungen: Klang und Funken, einmal je Sektor zählen, im Speicherstand merken und die
 * Abzeichen prüfen. Allein zählt nichts (der Solo-Ersatz ist kein Zusammenspiel).
 */
function flyFeat(id) {
  const F = flyState();
  if (!F || !flyDuo() || F.done[id]) return;
  F.done[id] = 1;
  sfx('ready');
  const [a, b] = G.players;
  pfxNet('burst', (a.x + b.x) / 2, (a.y + b.y) / 2, 0.6, '#9fe8ff');
  if (G.noRank || G.god) return; // Testläufe zählen nicht
  META.fly = META.fly || {};
  if (!META.fly[id]) {
    META.fly[id] = todayStr();
    metaSave();
  }
  const pair = FLY_MECH[PAL.th];
  if (pair && pair.every(k => F.done[k])) badgeGet('sidebyside');
  if (FLY_ALL.every(k => META.fly[k])) badgeGet('flyall');
}

/** Wand ohne Herzschlag-Einzug an Höhe y auf Seite s (Logik-Pixel ab dem Rand), für das Stemmen. */
const flyBaseWall = (y, s) => WK * Math.max(0, wallF(SC - y, s), terWall(SC - y, s));

/** Wie weit Seite s gerade gegen den Herzschlag gehalten wird (0 … BRACE.k); aus evSqueeze in js/events.js. */
function flyBrace(s) {
  const F = flyState();
  return F && F.br ? F.br[s] : 0;
}

/** Schadensfaktor der Hauptwaffe von Pilot p (Funkenladung neben einem Blitz); aus addShot in js/weapons.js. */
const flyShotK = p => (p && p.zap > 0 ? WHIP.zapK : 1);

/* ---------- Schranken (Haken aus js/terrain.js) ---------- */

/** Neue Schranke: Membranen über den ganzen Gang (Brutnest) bekommen zwei Nervenknoten an den Enden. */
function flyGateAdd(g) {
  if (g.th == 'bio' && g.lane < 0) g.kn = [0, 0]; // Restzeit des Leuchtens je Knoten (s)
}

/** Bildposition (x) des Knotens s einer Membran b. */
function knotX(b, s) {
  const [l, r] = gateSpan(b);
  return s ? r - KNOT.inset : l + KNOT.inset;
}

/**
 * Spielerschuss trifft Schranke b (vor dem normalen Schaden). true = Schuss verbraucht, Schranke nicht beschädigt.
 * Membran: Knoten leuchten nach einem Treffer kurz; leuchten beide zugleich, reißt die ganze Membran.
 * Eisschranke: Hitze (Verbundschuss, Ladeschuss) zählt mehrfach, normale Schüsse wie bisher.
 */
function flyGateShot(b, bl) {
  if (b.kn) {
    const s = [0, 1].find(i => Math.abs(bl.x - knotX(b, i)) < KNOT.r);
    if (s !== undefined) {
      b.kn[s] = flyTwo() ? KNOT.win : KNOT.solo;
      sfx('node');
      pfxNet('hit', bl.x, b.y);
      if (b.kn[0] > 0 && b.kn[1] > 0) {
        // Beide Knoten im Fenster: die Membran reißt ganz auf und gibt Bonus frei
        gateBreak(b, bl.o);
        const [l, r] = gateSpan(b);
        for (let i = 0; i < 3; i++) flyCoin(R(l + 60, r - 60), b.y);
        sfx('glow');
        flyFeat('membrane');
      }
      return true;
    }
  }
  if (b.th == 'ice' && (bl.lk || bl.k == 'C')) {
    // Hitze: drei Viertel des Zusatzschadens hier, den normalen Treffer zieht gateShot selbst ab
    b.heat = 0.6;
    b.hp -= bl.d * (HEAT_K - 1);
    sfx('sizzle');
    if (b.hp - bl.d <= 0 && bl.lk) flyFeat('heat');
  }
  return false;
}

/** Nervenkern c der Schranke b ist gerade gefallen (aus gateShot). Fallen beide fast zugleich: Bonus und Manöver. */
function flyCoreDown(b, c) {
  c.dt = G.t;
  const cs = b.cores;
  if (cs.length != 2 || !cs.every(k => k.hp <= 0) || !flyTwo()) return;
  if (Math.abs(cs[0].dt - cs[1].dt) > CORE_PAIR) return;
  for (let i = 0; i < 3; i++) flyCoin(gateCoreX(b, cs[i % 2]), b.y);
  sfx('glow');
  flyFeat('nerves');
}

/** Pro Frame je Schranke: Knotenleuchten und Hitze klingen ab, zu zweit wächst ein einzelner Nervenkern nach. */
function flyGateUpd(b, dt) {
  if (b.kn) b.kn = b.kn.map(t => Math.max(0, t - dt));
  if (b.heat) b.heat = Math.max(0, b.heat - dt);
  if (!b.cores || b.cores.length != 2 || !flyTwo()) return;
  for (const c of b.cores) {
    const other = b.cores[1 - b.cores.indexOf(c)];
    if (c.hp > 0 || other.hp <= 0 || c.dt === undefined || G.t - c.dt < CORE_REGROW) continue;
    c.hp = c.max;
    c.dt = undefined;
    sfx('regrow');
    pfxNet('burst', gateCoreX(b, c), b.y, 0.4, '#ff6ad5');
  }
}

/* ---------- Schüsse (Haken aus obHitShot in js/sector.js) ---------- */

/**
 * Spielerschuss bl gegen die Ziele der Manöver: Schalter, Ventile, Pressen, Ranken, angehaltene Kugeln, Auge des
 * Gasstrudels, angestrahlte Gegner. Gibt true zurück, wenn der Schuss verbraucht ist.
 */
function flyShot(bl) {
  const F = flyState();
  if (!F) return false;
  const ev = G.ev;
  if (flySwitchShot(bl) || flyPressShot(bl) || flyVineShot(bl)) return true;
  if (ev && ev.k == 'lava' && flyValveShot(ev, bl)) return true;
  if (ev && ev.k == 'tbub' && flyBubbleShot(ev, bl)) return true;
  if (ev && ev.k == 'vortex' && bl.k == 'C' && !bl.fv && Math.hypot(bl.x - ev.x, bl.y - ev.y) < VORTEX_EYE) {
    // Ladeschuss ins Auge stört den Strudel (Ersatz allein, zu zweit langsamer als das Ziehen)
    bl.fv = 1;
    ev.tear = (ev.tear || 0) + TEAR.charge;
    sfx('warp');
  }
  if (F.lit && !bl.fl) flyLitShot(bl);
  return false;
}

/* ---------- Brutnest: Herzschlag stemmen ---------- */

/**
 * Wer dicht an einer Wand fliegt, stemmt sie gegen den Herzschlag auf (die Seite zieht sich kaum noch zusammen).
 * Allein hält man eine Seite, zu zweit beide: Dann gibt jeder voll gehaltene Schlag eine Münze.
 */
function flyBraceUpd(ev, dt) {
  const F = G.fly,
    beat = ev && ev.k == 'beat';
  for (const s of [0, 1]) {
    const held =
      beat &&
      G.players.some(p => {
        if (!alive(p)) return false;
        const wall = flyBaseWall(p.y, s);
        return s ? W - wall - p.x < BRACE.reach : p.x - wall < BRACE.reach;
      });
    F.br[s] += ((held ? BRACE.k : 0) - F.br[s]) * Math.min(1, dt * BRACE.rate);
  }
  if (!beat) return;
  // Höhepunkt eines Schlags mit beiden Seiten gestemmt: einmal je Schlag belohnen
  const n = Math.floor(ev.t / beatCyc(ev));
  if ((G.sq || 0) > beatMax(ev) * 0.6 && F.br[0] > 0.6 && F.br[1] > 0.6 && flyDuo() && ev.bk != n) {
    ev.bk = n;
    flyCoin(W / 2, H / 2);
    sfx('glow');
    flyFeat('brace');
  }
}

/* ---------- Tiefenschlund: Blitzpeitsche und Strudel zerreißen ---------- */

/**
 * Sturmfront: Schlägt ein Blitz durchs Energieband (seine Spalte liegt zwischen den Schiffen), lädt sich das Band
 * auf. Wer knapp neben einem Einschlag steht, bekommt eine Funkenladung für die eigene Kanone (auch allein).
 */
function flyWhip(ev) {
  for (const b of ev.bolts) {
    if (b.fz || b.t < BOLT_WARN) continue;
    b.fz = 1;
    for (const p of G.players)
      if (alive(p) && Math.abs(p.x - b.x) >= BOLT_W && Math.abs(p.x - b.x) < WHIP.near) {
        p.zap = WHIP.zapT;
        pfxNet('burst', p.x, p.y, 0.4, '#bfefff');
      }
    if (!G.link) continue;
    const [a, c] = G.players;
    if (b.x < Math.min(a.x, c.x) - 12 || b.x > Math.max(a.x, c.x) + 12) continue;
    G.fly.whip = WHIP.t;
    sfx('lock');
    pfxNet('burst', b.x, (a.y + c.y) / 2, 0.8, '#bfefff');
    flyFeat('whip');
  }
}

/** Geladenes Band: viel mehr Schaden an Gegnern (Bosse ausgenommen) und es verbrennt Gegnerkugeln. */
function flyWhipBand(dt) {
  const [a, b] = G.players;
  for (const e of G.en) {
    if (e.dead || e.hid || distToBand(e.x, e.y, a, b) > e.r + 6) continue;
    e.hp -= WHIP.dps * dt;
    e.flash = 0.05;
    if (e.hp <= 0) killE(e, a);
  }
  for (const s of G.eb)
    if (!s.dead && distToBand(s.x, s.y, a, b) < 8) {
      s.dead = 1;
      pfxNet('hit', s.x, s.y);
    }
}

/**
 * Gasstrudel: Stehen beide Schiffe an verschiedenen Seiten des Auges im Sog, ziehen sie ihn auseinander. Nach
 * TEAR.need Sekunden zerreißt er (Ereignis endet, Münzen). Ladeschüsse ins Auge helfen (Ersatz allein).
 */
function flyTear(ev, dt) {
  let pulling = false;
  if (flyDuo()) {
    const [a, b] = G.players,
      da = a.x - ev.x,
      db = b.x - ev.x;
    pulling =
      Math.hypot(da, a.y - ev.y) < VORTEX_R * 0.9 &&
      Math.hypot(db, b.y - ev.y) < VORTEX_R * 0.9 &&
      Math.sign(da) != Math.sign(db) &&
      Math.abs(da) > TEAR.side &&
      Math.abs(db) > TEAR.side;
  }
  ev.pull = pulling ? 1 : 0;
  ev.tear = Math.max(0, (ev.tear || 0) + (pulling ? dt : -dt * 0.5));
  if (ev.torn || ev.tear < TEAR.need) return;
  ev.torn = 1;
  ev.dur = Math.min(ev.dur, ev.t + 1.2); // klingt in gut einer Sekunde aus
  sfx('implode');
  explode(ev.x, ev.y, 24, '#b08aff', 0);
  for (let i = 0; i < 4; i++) flyCoin(ev.x + R(-40, 40), ev.y);
  if (pulling) flyFeat('tear');
}

/* ---------- Kerberos: gekreuzte Schalter und Rettungsleine ---------- */

/**
 * Schalter eines Schotts b: zu zweit an der gegenüberliegenden Wand (wer dort fliegt, öffnet den Weg für den
 * Partner), allein an der Spitze des Schotts. Gibt [x, y] oder null (kein Schalter, Schott noch nicht drin).
 */
function switchPos(b) {
  if (!b.sw || b.t < 0.4 || b.t > b.life - 1) return null;
  const x = b.swc ? (b.side ? wallL(b.y) + 18 : W - wallR(b.y) - 18) : b.side ? b.x - b.w / 2 - 16 : b.x + b.w / 2 + 16;
  return [x, b.y];
}

/** Schotten bekommen beim ersten Auftauchen ihren Schalter; ein betätigter Schalter fährt das Schott ein. */
function flySwitches(dt) {
  for (const b of G.ob) {
    if (b.k != 'door') continue;
    if (b.sw === undefined) {
      b.sw = 1;
      b.swc = flyTwo() ? 1 : 0; // gekreuzt nur zu zweit
    }
    if (b.swo > 0 && (b.swo -= dt) <= 0) b.life = Math.min(b.life, b.t + 1); // Schott fährt in 1 s heraus
  }
}

/** Schuss gegen einen Schalter: Schott öffnet (zu zweit sofort, allein etwas später). */
function flySwitchShot(bl) {
  for (const b of G.ob) {
    if (b.k != 'door') continue;
    const pos = switchPos(b);
    if (!pos || Math.hypot(bl.x - pos[0], bl.y - pos[1]) > SWITCH.r) continue;
    b.sw = 0;
    b.swo = b.swc ? 0.01 : SWITCH.soloDelay;
    sfx('open');
    pfxNet('burst', pos[0], pos[1], 0.4, '#ffb02e');
    flyCoin(pos[0], pos[1], 5);
    // Manöver: der Partner steckte unter genau diesem Schott fest
    const mate = bl.o && bl.o.i !== undefined ? flyMate(bl.o) : null;
    if (b.swc && mate && alive(mate) && mate.y > b.y && mate.y - b.y < 260 && (b.side ? mate.x > W - b.w : mate.x < b.w))
      flyFeat('switch');
    return true;
  }
  return false;
}

/** Hüllenbruch: verbunden hebt das Band den Sog fast auf, allein spürt man ihn etwas weniger (nach events.js post). */
function flyLeashPost(p, ev, dt) {
  const cancel = G.link ? LEASH.duo : !flyTwo() ? LEASH.solo : 0;
  if (!cancel) return;
  p.x -= (ev.side ? 1 : -1) * BREACH_PULL * evFade(ev) * cancel * dt;
  evKeepIn(p);
}

/* ---------- Kern: Ranken der Wucherungen ---------- */

/** Trümmerfeld: Wucherungen (Kapseln) peitschen eine Ranke nach einem nahen Schiff und halten es fest. */
function flyVineSpawn() {
  const F = G.fly;
  for (const b of G.ob) {
    if (F.vines.length >= VINE.max) return;
    if (b.k != 'crate' || b.th != 'hive' || b.vt || b.y < 30) continue;
    const p = G.players.find(q => alive(q) && Math.hypot(q.x - b.x, q.y - b.y) < VINE.reach && !F.vines.some(v => v.pi == q.i));
    if (!p) continue;
    b.vt = 1;
    b.fid = ++F.n;
    F.vines.push({ c: b.fid, pi: p.i, t: 0, hp: VINE.hp, x: b.x, y: b.y });
    sfx('creak');
  }
}

/** Ranken folgen ihrer Wucherung; sie lösen sich, wenn die Wucherung zerstört ist oder nach einer Weile von selbst. */
function flyVines(dt) {
  const F = G.fly;
  for (const v of F.vines) {
    const c = G.ob.find(b => b.fid == v.c && !b.dead),
      p = G.players[v.pi];
    v.t += dt;
    if (c) [v.x, v.y] = [c.x, c.y];
    if (!c || !p || !alive(p) || v.t > (flyTwo() ? VINE.duo : VINE.solo)) v.dead = 1;
  }
  F.vines = F.vines.filter(v => !v.dead);
}

/** Schuss des Partners gegen eine Ranke (eigene Schüsse treffen die eigene Fessel nicht). */
function flyVineShot(bl) {
  for (const v of G.fly.vines) {
    const p = G.players[v.pi];
    if (!p || bl.o == p || distToSeg(bl.x, bl.y, p.x, p.y, v.x, v.y) > 10) continue;
    v.hp -= bl.d;
    sfx('hit', 0, 0, bl.x);
    if (v.hp <= 0) {
      v.dead = 1;
      G.fly.vines = G.fly.vines.filter(w => !w.dead);
      sfx('crack');
      pfxNet('burst', (p.x + v.x) / 2, (p.y + v.y) / 2, 0.5, '#c6ff5e');
      flyFeat('vine');
    }
    return true;
  }
  return false;
}

/* ---------- Frostschweif: Wärmeaura ---------- */

/**
 * Eissturm: Die Schiffe vereisen langsam und werden träge; in der Nähe des Partners taut es schnell ab.
 * Frostnetze schmelzen sofort, wenn der Partner heranfliegt. Allein vereist man langsamer und nicht so stark.
 */
function flyAuraPost(p, dt) {
  const ev = G.ev,
    mate = flyMate(p),
    near = flyDuo() && Math.hypot(mate.x - p.x, mate.y - p.y) < AURA.r;
  if (p.frz > 0 && near) {
    p.frz = 0;
    sfx('thaw');
    pfxNet('burst', p.x, p.y, 0.5, '#ffb070');
    flyFeat('aura');
  }
  const storm = ev && ev.k == 'blizzard' && ev.t < ev.dur,
    two = flyTwo();
  let ice = p.ice || 0;
  if (storm) ice = Math.min(two ? AURA.cap : AURA.soloCap, ice + (two ? AURA.build : AURA.solo) * dt);
  else ice = Math.max(0, ice - AURA.fade * dt);
  if (near && ice > 0) {
    if (ice > 0.4) flyFeat('aura');
    ice = Math.max(0, ice - AURA.melt * dt);
  }
  p.ice = ice;
  if (ice > 0) {
    const k = 1 - AURA.slow * ice;
    p.x = p.ox + (p.x - p.ox) * k;
    p.y = p.oy + (p.y - p.oy) * k;
  }
}

/* ---------- Schiffsfriedhof: Lampenträger und Polarität ---------- */

/** Wer trägt die Lampe? Zu zweit wechselt sie alle LAMP.swap Sekunden; ist der Träger weg, nimmt sie der andere. */
function flyLamp(ev, dt) {
  const F = G.fly;
  if ((F.lampT += dt) > LAMP.swap && flyDuo()) {
    F.lampT = 0;
    F.lamp = 1 - F.lamp;
    sfx('searchlight');
  }
  if (!alive(G.players[F.lamp] || {})) F.lamp = G.players.findIndex(alive);
  // Gegner im Kegel sind angestrahlt (Partner trifft sie härter)
  const p = G.players[F.lamp];
  F.lit = 0;
  for (const e of G.en) {
    e.lit = 0;
    if (!p || e.dead || e.hid || !flyTwo()) continue;
    const dx = e.x - p.x,
      dy = e.y - p.y,
      d = Math.hypot(dx, dy),
      ang = Math.abs(Math.atan2(dx, -dy)); // 0 = gerade nach oben
    if (d < LAMP.len && ang < LAMP.half + 0.08) e.lit = F.lit = 1;
  }
}

/** Schuss des Partners gegen einen angestrahlten Gegner: Zusatzschaden (der normale Treffer folgt in main.js). */
function flyLitShot(bl) {
  if (!bl.o || bl.o.i === G.fly.lamp) return;
  for (const e of G.en) {
    if (!e.lit || e.dead || (bl.x - e.x) ** 2 + (bl.y - e.y) ** 2 > (e.r + 4) ** 2) continue;
    bl.fl = 1;
    e.hp -= bl.d * LAMP.mark;
    if (e.hp - bl.d <= 0 && (G.fly.lk = (G.fly.lk || 0) + 1) >= LAMP.feat) flyFeat('lamp');
    return;
  }
}

/**
 * Stromausfall (aus js/grave.js, vor dem Zeichnen der Dunkelheit): Lichter der Schiffe und Kegel der Lampe.
 * Zu zweit leuchtet nur der Träger hell mit Kegel, der Partner glimmt; allein trägt man den Kegel selbst.
 */
function flyLampLight(lights, cones) {
  const F = flyState();
  if (!F) return;
  const holder = G.players.length > 1 && G.players.some(p => !alive(p)) ? G.players.find(alive) : G.players[F.lamp];
  for (const p of G.players) {
    if (!alive(p)) continue;
    const l = lights.find(q => q.x == p.x && q.y == p.y);
    if (!l) continue;
    if (p == holder || G.players.length < 2) {
      l.r = LAMP.r;
      cones.push({ x: p.x, y: p.y - 10, a: -Math.PI / 2, half: LAMP.half, len: LAMP.len });
    } else l.r = LAMP.dim;
  }
}

/** Magnetsturm: Das verbundene Band ist ein Feld, das Schrottstücke und Gegnerkugeln abfängt. */
function flyPolar(ev) {
  if (!G.link) return;
  const [a, b] = G.players;
  for (const s of G.eb)
    if (!s.dead && distToBand(s.x, s.y, a, b) < 9) {
      s.dead = 1;
      pfxNet('hit', s.x, s.y);
    }
  for (const f of ev.fl || []) {
    if (f.hit || distToBand(f.x, f.y, a, b) > f.r + 4) continue;
    f.hit = 1; // updFlyers räumt es weg, ohne zu schaden
    sfx('clink');
    pfxNet('burst', f.x, f.y, 0.5, '#7fb8ff');
    flyCoin(f.x, f.y, POLAR.val);
    if (++G.fly.polar >= POLAR.feat) flyFeat('polar');
  }
}

/* ---------- Glutschmiede: Schmiedepresse und Lavaschleuse ---------- */

/** Stempel-Unterkante einer Presse (0 = oben im Gehäuse, 1 = unten auf dem Amboss) je Phase. */
function pressDrop(pr) {
  if (pr.st == 'down') return clamp(pr.t / 0.12, 0, 1);
  if (pr.st == 'up') return 1 - clamp(pr.t / PRESS.up, 0, 1);
  return 0;
}
/** Steht Schiff p im Spalt der Presse pr? */
const inPress = (pr, p) => Math.abs(p.x - pr.x) < PRESS.w / 2 - 4 && Math.abs(p.y - pr.y) < PRESS.zh;

/** Neue Presse über dem Bild (Glutschmiede, zu den FLY_TIMES), abwechselnd links und rechts. */
function flyPressAdd() {
  const side = G.fly.press.length % 2 ? 0.7 : 0.3;
  G.fly.press.push({ x: W * side + R(-30, 30), y: -80, st: 'open', t: 0, hold: 0, prog: 0, got: 0 });
}

/**
 * Presse pro Frame: scrollt mit, schlägt im Takt (offen → Vorwarnung → Schlag → Heben). Beschuss des Gehäuses
 * hält sie offen. Wer lange genug im Spalt bleibt, holt den Glutbarren (Credits, vielleicht eine Kapsel).
 */
function flyPress(dt) {
  const two = flyTwo();
  for (const pr of G.fly.press) {
    pr.y += G.sv * dt;
    if (pr.hold > 0) pr.hold -= dt;
    else pr.t += dt;
    const open = two ? PRESS.open : PRESS.soloOpen;
    if (pr.st == 'open' && pr.t > open) [pr.st, pr.t] = ['warn', 0];
    else if (pr.st == 'warn' && pr.t > PRESS.warn) {
      [pr.st, pr.t] = ['down', 0];
      sfx('anvil');
      pfxNet('burst', pr.x, pr.y + PRESS.zh, 0.6, '#ffc24a');
    } else if (pr.st == 'down' && pr.t > PRESS.down) [pr.st, pr.t] = ['up', 0];
    else if (pr.st == 'up' && pr.t > PRESS.up) [pr.st, pr.t] = ['open', 0];
    // Schlag: wer im Spalt steht, wird getroffen und unter den Amboss gedrückt
    if (pr.st == 'down')
      for (const p of G.players)
        if (alive(p) && inPress(pr, p)) {
          hurt(p, PRESS.dmg);
          p.y = Math.min(H - 24, pr.y + PRESS.zh + 34);
        }
    // Glutbarren: Fortschritt nur, solange der Stempel oben ist
    if (!pr.got) {
      const inside = G.players.some(p => alive(p) && inPress(pr, p));
      pr.prog = inside && (pr.st == 'open' || pr.st == 'warn') ? pr.prog + dt : Math.max(0, pr.prog - dt * 0.3);
      if (pr.prog >= PRESS.need) {
        pr.got = 1;
        for (let i = 0; i < 4; i++) flyCoin(pr.x + R(-30, 30), pr.y);
        if (Math.random() < 0.3) G.pk.push({ k: pick(['P', 'E', 'R']), x: pr.x, y: pr.y, vy: 50, vx: 0, t: 0 });
        sfx('buy');
        if (pr.hold > 0) flyFeat('press');
      }
    }
  }
  G.fly.press = G.fly.press.filter(pr => pr.y - 80 < H + 20);
}

/** Gehäuse (oben) und Amboss (unten) einer Presse halten Schiffe auf (schieben ohne Schaden). */
function flyPressPost(p) {
  for (const pr of G.fly.press) {
    if (Math.abs(p.x - pr.x) > PRESS.w / 2 + 10) continue;
    const top = pr.y - PRESS.zh, // Unterkante Gehäuse
      bot = pr.y + PRESS.zh; // Oberkante Amboss
    if (p.y > top - 40 && p.y < top + 2) p.y = p.oy >= top ? top + 2 : top - 40;
    else if (p.y > bot - 2 && p.y < bot + 30) p.y = p.oy <= bot ? bot - 2 : bot + 30;
  }
}

/** Schuss gegen das Gehäuse einer Presse: hält den Stempel oben, wenn der Schütze nicht selbst im Spalt steht. */
function flyPressShot(bl) {
  for (const pr of G.fly.press) {
    if (Math.abs(bl.x - pr.x) > PRESS.w / 2 || bl.y < pr.y - PRESS.zh - 40 || bl.y > pr.y - PRESS.zh) continue;
    const shooter = bl.o && bl.o.i !== undefined ? bl.o : null;
    if (shooter && !inPress(pr, shooter) && (pr.st == 'open' || pr.st == 'warn')) {
      pr.hold = PRESS.hold;
      if (pr.st == 'warn') [pr.st, pr.t] = ['open', (flyTwo() ? PRESS.open : PRESS.soloOpen) * 0.5];
    }
    clink(bl);
    return true;
  }
  return false;
}

/** Lavaflut: Ventile an beiden Wänden, knapp über der Lava (Position je Frame, damit der Gast sie zeichnen kann). */
function flySluice(ev) {
  if (!ev.vl && ev.t > 2.5 && ev.t < ev.dur - 4) {
    const hp = 7 * Math.sqrt(bal().hp);
    ev.vl = [0, 1].map(s => ({ s, hp, max: hp, dt: -1, x: 0, y: 0, flash: 0 }));
  }
  for (const v of ev.vl || []) {
    v.flash = Math.max(0, v.flash - 1 / 60);
    v.y = H - lavaLevel(ev, v.s ? W - 60 : 60) - 20;
    v.x = v.s ? W - wallR(v.y) - 20 : wallL(v.y) + 20;
  }
}

/** Schuss gegen ein Schleusenventil. Beide zugleich: Lava sinkt sofort; eines: langsamer (allein reicht eines). */
function flyValveShot(ev, bl) {
  const v = (ev.vl || []).find(q => q.hp > 0 && Math.hypot(bl.x - q.x, bl.y - q.y) < 16);
  if (!v) return false;
  v.hp -= bl.d;
  v.flash = 0.06;
  sfx('hit', 0, 0, bl.x);
  if (v.hp > 0) return true;
  v.dt = ev.t;
  explode(v.x, v.y, 16, '#ff8a3a', 0);
  sfx('sizzle');
  const down = ev.vl.filter(q => q.hp <= 0);
  if (down.length == 2) {
    ev.dur = Math.min(ev.dur, ev.t + SLUICE.fast);
    if (flyTwo() && Math.abs(down[0].dt - down[1].dt) <= SLUICE.pair) {
      for (let i = 0; i < 4; i++) flyCoin(R(160, W - 160), H / 2);
      sfx('glow');
      flyFeat('sluice');
    }
  } else ev.dur = Math.min(ev.dur, ev.t + (flyTwo() ? SLUICE.slow : SLUICE.solo));
  return true;
}

/* ---------- Singularität: Gegengewicht und Zeitblase ---------- */

/** Sternenstaub: Lichtkörner treiben dicht unter dem Loch (zu zweit in einer Sogzone, allein tiefer und ohne Sog). */
function flyDustAdd() {
  const two = flyTwo();
  G.fly.dust = { x: R(220, W - 220), y: two ? ANCHOR.y : ANCHOR.soloY, t: 0, zone: two ? 1 : 0, got: Array(ANCHOR.orbs).fill(0), lk: 0 };
  sfx('warp');
}

/** Position des Lichtkorns i (kreisen langsam um die Mitte des Sternenstaubs). */
function dustOrb(d, i) {
  const a = d.t * 0.8 + (i / ANCHOR.orbs) * TAU;
  return [d.x + Math.cos(a) * 30, d.y + Math.sin(a) * 14];
}

/** Sternenstaub pro Frame: Lichtkörner einsammeln, nach ANCHOR.life Sekunden verschwindet er im Loch. */
function flyDust(dt) {
  const d = G.fly.dust;
  if (!d) return;
  d.t += dt;
  for (let i = 0; i < ANCHOR.orbs; i++) {
    if (d.got[i]) continue;
    const [x, y] = dustOrb(d, i),
      p = G.players.find(q => alive(q) && Math.hypot(q.x - x, q.y - y) < 18);
    if (!p) continue;
    d.got[i] = 1;
    collect(p, { k: 'c', v: ANCHOR.val, x, y });
    if (G.link && ++d.lk >= ANCHOR.feat) flyFeat('anchor');
  }
  if (d.t > ANCHOR.life || d.got.every(g => g)) G.fly.dust = null;
}

/**
 * Sogzone am oberen Rand: zieht Schiffe zum Loch, am Rand brennt der Schild. Verbunden mit einem Partner weiter
 * unten hängt das obere Schiff am Band und spürt den Sog kaum (der untere hält etwas dagegen).
 */
function flyDustPost(p, dt) {
  const d = G.fly.dust;
  if (!d || !d.zone || p.y > ANCHOR.zone) return;
  const mate = flyMate(p),
    anchored = G.link && mate && mate.y > p.y + 50,
    k = 1 - (p.y - 64) / (ANCHOR.zone - 64);
  p.y -= ANCHOR.pull * k * (anchored ? 0.1 : 1) * dt;
  if (anchored) mate.y -= ANCHOR.pull * 0.25 * k * dt; // das Gegengewicht spürt einen Teil des Zugs
  p.y = Math.max(64, p.y);
  if (p.y < 70) hurt(p, ANCHOR.dps * dt, 1);
}

/** Zeitblase: Steht ein Schiff in einer Blase, hält es die Kugeln darin ganz an; sie lassen sich abschießen. */
function flyBubble(ev, dt) {
  const k = evFade(ev);
  for (const c of ev.bub || []) {
    const h = G.players.find(p => alive(p) && Math.hypot(p.x - c.x, p.y - c.y) < TBUB_R);
    c.hold = h ? h.i + 1 : 0;
  }
  for (const b of G.eb) {
    const c = (ev.bub || []).find(q => q.hold && Math.hypot(b.x - q.x, b.y - q.y) < TBUB_R);
    b.frz = c ? 1 : 0;
    // updTimeBubbles bremst schon auf 40 %, hier kommt der Rest dazu (main.js bewegt die Kugeln danach)
    if (c) {
      b.x -= b.vx * dt * TBUB_SHOT * k;
      b.y -= b.vy * dt * TBUB_SHOT * k;
    }
  }
}

/** Schuss gegen eine angehaltene Kugel: sie zerplatzt und gibt einen Credit. Zählt fürs Manöver, wenn der Partner hält. */
function flyBubbleShot(ev, bl) {
  const s = G.eb.find(b => b.frz && !b.dead && Math.hypot(bl.x - b.x, bl.y - b.y) < 9);
  if (!s) return false;
  s.dead = 1;
  G.cash += BUBBLE.val;
  sfx('clink', 0, 0, bl.x);
  pfxNet('burst', s.x, s.y, 0.3, '#9fd8ff');
  const c = (ev.bub || []).find(q => Math.hypot(s.x - q.x, s.y - q.y) < TBUB_R);
  if (c && bl.o && bl.o.i !== undefined && c.hold - 1 != bl.o.i && (ev.pop = (ev.pop || 0) + 1) >= BUBBLE.feat) flyFeat('bubble');
  return true;
}

/* ---------- Sonnenkorona: Sonnenschirm und Schattenbrücke ---------- */

/** Schildplatte schwebt von oben herein (Sonnenschirm); nach PSOL.waveAt Sekunden kommt eine eigene Strahlungswelle. */
function flyParasolAdd() {
  G.fly.psol = { x: R(240, W - 240), y: -30, t: 0, car: [0, 0], w: null, lance: 0, waved: 0, end: 0 };
  sfx('lock');
}

/** Halbe Breite des Schattens über der Platte (allein schmaler: ein Schiff trägt sie nur an einer Kante). */
const psolHw = () => (flyTwo() ? PSOL.hw : PSOL.soloHw);

/** Liegt Punkt (x, y) im Schatten des Sonnenschirms (über der Platte, das Licht kommt von unten)? */
function flyParasolShade(x, y) {
  const F = flyState(),
    ps = F && F.psol;
  if (!ps) return false;
  return Math.abs(x - ps.x) < psolHw() && y < ps.y && y > ps.y - PSOL.len;
}

/**
 * Schattenbrücke: Steht der verbundene Partner im Schatten (Fels oder Schirm), reicht sein Schatten über das
 * Energieband bis zu Pilot p. Nur zu zweit (allein sind dafür die Schatten der Felsen länger, js/sun.js).
 */
function flyUmbra(p) {
  const m = flyMate(p);
  if (!G.link || !m || !alive(m) || !flyDuo()) return false;
  return sunShadeAt(m.x, m.y) || flyParasolShade(m.x, m.y);
}

/**
 * Sonnenschirm pro Frame: Wer dicht über der Platte fliegt, hält einen Griff. Zu zweit folgt sie nur, wenn beide
 * halten und das Band steht (mit einem Träger kriecht sie), allein trägt einer sie. Die eigene Welle lädt die
 * getragene Platte auf: Eine Lichtlanze schießt nach oben, Münzen fallen; zu zweit ohne Treffer zählt das Manöver.
 */
function flyParasol(dt) {
  const ps = G.fly.psol;
  if (!ps) return;
  ps.t += dt;
  const two = flyTwo(),
    hw = psolHw();
  ps.car = G.players.map(p => (alive(p) && Math.abs(p.x - ps.x) < hw + 10 && ps.y - p.y > 8 && ps.y - p.y < PSOL.grab ? 1 : 0));
  const carriers = G.players.filter((p, i) => ps.car[i]),
    full = two ? carriers.length == 2 && G.link : carriers.length > 0;
  if (carriers.length) {
    // Die Platte hängt unter den Trägern; mit nur einem Träger (zu zweit) folgt sie träge
    const k = full ? 1 : PSOL.oneK,
      tx = carriers.reduce((a, p) => a + p.x, 0) / carriers.length,
      ty = Math.max(...carriers.map(p => p.y)) + 34;
    ps.x += (tx - ps.x) * Math.min(1, dt * 6 * k);
    ps.y += (ty - ps.y) * Math.min(1, dt * 6 * k);
  } else {
    // Ohne Träger schwebt sie auf ihre Höhe und pendelt sacht
    ps.y += (PSOL.hover - ps.y) * Math.min(1, dt * 1.2);
    ps.x += Math.sin(ps.t * 0.7) * 12 * dt;
  }
  ps.x = clamp(ps.x, 60, W - 60);
  ps.y = clamp(ps.y, -40, H - 30);
  ps.full = full ? 1 : 0;
  // Eigene Strahlungswelle (nicht, wenn die Eruption gerade eine schickt)
  if (!ps.waved && ps.t > PSOL.waveAt && !(G.ev && G.ev.k == 'flare')) {
    ps.waved = 1;
    ps.w = sunWaveNew();
  }
  if (ps.w) {
    const before = ps.w.f;
    if (sunWaveUpd(ps.w, dt)) {
      if (ps.hit && !ps.w.hurt) flyFeat('parasol');
      ps.w = null;
      ps.end = PSOL.after;
    } else if (before >= ps.y && ps.w.f < ps.y && full) {
      // Die Front trifft die getragene Platte: sie sammelt das Licht und gibt es nach oben ab
      ps.lance = PSOL.lance;
      ps.hit = two ? 1 : 0;
      sfx('glow');
      for (let i = 0; i < PSOL.coins; i++) flyCoin(ps.x + R(-30, 30), ps.y - 20);
    }
  }
  if (ps.lance > 0) {
    ps.lance -= dt;
    // Mini-Bosse schont der Lichtspeer (ab v0.6.15): Die Glutmotte schluckt Licht mit ihren Segeln, und ihre Phasen
    // dürfen nicht übersprungen werden (vorher fraß der Speer sie mitten im Kampf weg)
    for (const e of G.en)
      if (!e.dead && !e.hid && !e.mini && Math.abs(e.x - ps.x) < hw && e.y < ps.y) {
        e.hp -= PSOL.dps * dt;
        e.flash = 0.05;
        if (e.hp <= 0) killE(e);
      }
  }
  if (ps.end && (ps.end -= dt) <= 0) G.fly.psol = null;
}

/** Ziel des Bots für den Sonnenschirm (oder null): zu zweit je ein Griff, allein mittig über der Platte. */
function flyParasolGoal(p) {
  const F = flyState(),
    ps = F && F.psol;
  if (!ps || ps.end || ps.y < 60) return null;
  if (!flyTwo()) return [ps.x, ps.y - 34];
  return [ps.x + (p.i ? 28 : -28), ps.y - 34];
}

/** Sonnenschirm zeichnen: dunkler Schatten nach oben, Platte mit Griffen, Lichtfäden zu den Trägern, Lichtlanze. */
function flyDrawParasol(ps) {
  const x = lx(ps.x),
    y = lx(ps.y),
    hw = lx(psolHw()),
    len = lx(PSOL.len),
    fade = ps.end ? clamp(ps.end / PSOL.after, 0, 1) : 1;
  // Schatten: nach oben auslaufend
  for (let j = 0; j < 4; j++) {
    const k = (1 - j * 0.15) * fade,
      yy = y - (len * (j + 1)) / 4;
    gxRect(x - hw, yy, hw * 2, len / 4, '#06030f', 0.7 * k);
    // Lichtsaum an den Seiten (Grenze der Deckung)
    for (const sd of [-1, 1]) gxRect(x + sd * hw - (sd > 0 ? 1 : 0), yy, 1, len / 4, '#ffd25a', 0.6 * k);
  }
  if (ps.lance > 0) {
    const k = ps.lance / PSOL.lance;
    gxRect(x - hw * 0.6, 0, hw * 1.2, y, '#fff2b0', 0.5 * k, true);
    gxGlowLine(x, y, x, 0, hw, '#ffd25a', 0.6 * k);
  }
  spr(SP.sunPlate, ps.x, ps.y, { sh: 4 });
  // Griffe: glimmen, wenn ein Schiff sie hält; Lichtfaden zum Träger
  for (let i = 0; i < 2; i++) {
    const gx = x + (i ? 1 : -1) * (SP.sunPlate.w / 2 - 4),
      held = G.players.some((p, k) => ps.car[k] && (flyTwo() ? k == i : true));
    gxGlow(gx, y - 3, held ? 7 : 4, held ? '#ffe07a' : '#8a5a2a', held ? 0.8 : 0.5);
    const p = flyTwo() ? G.players[i] : G.players.find((q, k) => ps.car[k]);
    if (held && p && i < G.players.length) gxLine(gx, y - 3, lx(p.x), lx(p.y) + 4, 1, '#ffe07a', 0.7);
  }
  // Vor der eigenen Welle: Platte blinkt, damit man sie holt
  if (!ps.waved && ps.t > PSOL.waveAt - 3 && ((tt * 6) | 0) % 2) gxRing(x, y, hw * 0.5, 5, '#fff2b0', 0.6);
}

/* ---------- Gefahren für den Balance-Bot (tools/balance.mjs) ---------- */

/** Gefahr an Punkt (x, y) durch die Manöver: Spalt einer Presse kurz vor dem Schlag, oberer Rand der Sogzone. */
function flyDanger(x, y) {
  const F = flyState();
  if (!F) return 0;
  let d = 0;
  for (const pr of F.press)
    if (pr.st != 'open' && Math.abs(x - pr.x) < PRESS.w / 2 + 16 && Math.abs(y - pr.y) < PRESS.zh + 20) d += 4e5;
  if (F.dust && F.dust.zone && y < 110) d += (110 - y) * 4000;
  return d;
}

/* ---------- Zeichnen ---------- */

/** Unter den Hindernissen: Pressen und die Sogzone des Sternenstaubs. */
function flyDrawBelow() {
  const F = G.fly;
  for (const pr of F.press) flyDrawPress(pr);
  const d = F.dust;
  if (d) {
    const fade = clamp((ANCHOR.life - d.t) / 1.5, 0, 1);
    if (d.zone) {
      // Sogzone: violetter Schleier nach oben dichter, Lichtfäden zum Loch
      gxGradRect('v', 0, 0, LW, lx(ANCHOR.zone), [[0, 'rgba(60,20,110,0.55)'], [1, 'rgba(60,20,110,0)']], fade);
      for (let j = 0; j < 6; j++) {
        const x = lx(d.x) + (j - 2.5) * 22,
          y0 = lx(ANCHOR.zone) - ((tt * 40 + j * 13) % lx(ANCHOR.zone - 64));
        gxLine(x, y0, x, y0 - 6, 1, '#c8b0ff', 0.4 * fade);
      }
    }
    for (let i = 0; i < ANCHOR.orbs; i++) {
      if (d.got[i]) continue;
      const [x, y] = dustOrb(d, i);
      gxGlow(lx(x), lx(y), 7, '#ffe07a', 0.55 * fade);
      gxCircle(lx(x), lx(y), 1.5, '#fff4c8', fade);
    }
  }
  if (F.psol) flyDrawParasol(F.psol);
}

/** Presse: Gehäuse mit Kolben, Stempel (glüht in der Vorwarnung), Amboss, Glutbarren mit Fortschrittsring. */
function flyDrawPress(pr) {
  const x = lx(pr.x),
    w = lx(PRESS.w),
    top = lx(pr.y - PRESS.zh),
    bot = lx(pr.y + PRESS.zh),
    shake = pr.st == 'warn' ? Math.sin(tt * 60) * 0.6 : 0,
    sy = top + (bot - top) * pressDrop(pr), // Unterkante des Stempels
    hot = pr.st == 'warn' ? 0.5 + 0.5 * Math.sin(tt * 30) : pr.st == 'down' ? 1 : 0;
  // Kolben und Gehäuse
  gxRect(x - 4, top - 34, 8, sy - top + 20, '#4a3c36');
  gxRect(x - w / 2, top - 20, w, 20, '#3a302c');
  gxRect(x - w / 2, top - 20, w, 2, '#6a5a50');
  for (let i = -2; i <= 2; i++) gxRect(x + i * (w / 5) - 1, top - 16, 2, 2, '#8a7a6a');
  // Gehalten: Kolbenring leuchtet weiß (Beschuss hält den Stempel)
  if (pr.hold > 0) gxGlowLine(x - w / 2, top - 10, x + w / 2, top - 10, 4, '#fff4c8', 0.5);
  // Stempel
  gxRect(x - w / 2 + 3 + shake, sy - 10, w - 6, 10, hot ? '#c8502a' : '#5a4a44');
  if (hot) gxGlowLine(x - w / 2 + 4, sy - 1, x + w / 2 - 4, sy - 1, 5, '#ff8a3a', 0.4 + 0.4 * hot);
  // Amboss
  gxRect(x - w / 2 + 6, bot, w - 12, 10, '#3a302c');
  gxRect(x - w / 2 + 6, bot, w - 12, 2, '#7a6a5a');
  // Glutbarren mit Fortschritt (Punkte im Kreis)
  if (!pr.got) {
    const cx = x,
      cy = lx(pr.y) + 4,
      k = pr.prog / PRESS.need;
    gxGlow(cx, cy, 10, '#ffc24a', 0.45 + 0.2 * Math.sin(tt * 5));
    gxRect(cx - 6, cy - 2, 12, 4, '#ffd25e');
    gxRect(cx - 6, cy - 2, 12, 1, '#fff4c8');
    for (let j = 0; j < 12; j++) {
      if (j / 12 >= k) break;
      const a = -Math.PI / 2 + (j / 12) * TAU;
      gxRect(snap(cx + Math.cos(a) * 12), snap(cy + Math.sin(a) * 9), 1, 1, '#fff4c8');
    }
  }
}

/** Über allem: Zeichen der Manöver (Knoten, Kerne, Hitze, Schalter, Ranken, Ventile, Bänder, Eis, Stemmen, Blasen). */
function flyDrawAbove() {
  const F = G.fly,
    ev = G.ev;
  for (const b of G.ob) {
    if (b.k == 'gate') flyDrawGate(b);
    if (b.k == 'door') flyDrawSwitch(b);
  }
  for (const v of F.vines) flyDrawVine(v);
  if (ev && ev.k == 'lava') for (const v of ev.vl || []) flyDrawValve(v, ev);
  if (ev && ev.k == 'vortex') flyDrawTear(ev);
  if (ev && ev.k == 'beat') flyDrawBrace();
  if (ev && ev.k == 'tbub') for (const b of G.eb) if (b.frz) gxRing(lx(b.x), lx(b.y), 4, 4, '#9fd8ff', 0.8);
  if (ev && ev.k == 'blackout') flyDrawLamp();
  flyDrawBand(ev);
  flyDrawShips();
}

/** Schranken: leuchtende Knoten mit Lichtfaden (Membran), Faden zwischen den Kernen (Kern), Glut (Eis). */
function flyDrawGate(b) {
  const y = lx(b.y);
  if (b.kn) {
    for (const s of [0, 1]) {
      const x = lx(knotX(b, s)),
        on = b.kn[s] > 0;
      gxGlow(x, y, on ? 16 : 11, on ? '#fff4c8' : '#9cff6a', on ? 0.85 : 0.45 + 0.2 * Math.sin(tt * 4 + s * Math.PI));
      gxRing(x, y, 5, 5, on ? '#ffffff' : '#c6ff5e', 0.9);
      gxCircle(x, y, 2.5, on ? '#ffffff' : '#c6ff5e');
    }
    // Ein Knoten leuchtet: ein Lichtfaden läuft zum anderen und zeigt das Zeitfenster (wird kürzer)
    const s = b.kn.findIndex(t => t > 0);
    if (s >= 0 && !(b.kn[0] > 0 && b.kn[1] > 0)) {
      const x0 = lx(knotX(b, s)),
        x1 = lx(knotX(b, 1 - s)),
        k = b.kn[s] / (flyTwo() ? KNOT.win : KNOT.solo);
      gxGlowLine(x0, y, x0 + (x1 - x0) * k, y, 3, '#e8ffd0', 0.6);
    }
  }
  if (b.cores && b.cores.length == 2) {
    // Ein Kern ist gefallen: Faden zum anderen, er wird dünner, bis der Kern nachwächst
    const down = b.cores.find(c => c.hp <= 0 && c.dt !== undefined),
      up = b.cores.find(c => c.hp > 0);
    if (down && up && flyTwo()) {
      const k = 1 - clamp((G.t - down.dt) / CORE_REGROW, 0, 1);
      gxGlowLine(lx(gateCoreX(b, down)), y, lx(gateCoreX(b, up)), y, 1 + 3 * k, '#ff6ad5', 0.3 + 0.4 * k);
    }
  }
  if (b.heat > 0) {
    const [l, r] = gateSpan(b);
    gxGlowLine(lx(l), y, lx(r), y, 7, '#ff8a3a', b.heat);
  }
}

/** Schalter eines Schotts: Lampe an der Wand, zu zweit mit einem Lichtfaden quer zum Schott (gekreuzt). */
function flyDrawSwitch(b) {
  const pos = switchPos(b);
  if (!pos) return;
  const x = lx(pos[0]),
    y = lx(pos[1]),
    blink = 0.5 + 0.5 * Math.sin(tt * 8);
  gxRect(x - 4, y - 4, 8, 8, '#2a2e36');
  gxCircle(x, y, 2.5, '#ffb02e', 0.6 + 0.4 * blink);
  gxGlow(x, y, 10, '#ffb02e', 0.3 + 0.3 * blink);
  if (b.swc) {
    // Gestrichelte Signallinie zur Spitze des Schotts: dieser Schalter gehört zu dem Schott drüben
    const tip = lx(b.side ? b.x - b.w / 2 : b.x + b.w / 2);
    for (let j = 0; j < 10; j++) {
      const k = (j / 10 + tt * 0.8) % 1;
      gxRect(snap(x + (tip - x) * k), snap(y), 2, 1, '#ffb02e', 0.5);
    }
  }
}

/** Ranke: gewundene Linie von der Wucherung zum gefesselten Schiff mit Dornen, hell, wenn sie Schaden nimmt. */
function flyDrawVine(v) {
  const p = G.players[v.pi];
  if (!p) return;
  const x0 = lx(v.x),
    y0 = lx(v.y),
    x1 = lx(p.x),
    y1 = lx(p.y),
    n = 10,
    len = Math.hypot(x1 - x0, y1 - y0) || 1,
    nx = -(y1 - y0) / len,
    ny = (x1 - x0) / len;
  let px = x0,
    py = y0;
  for (let j = 1; j <= n; j++) {
    const k = j / n,
      w = Math.sin(k * Math.PI * 3 + tt * 6) * 3 * Math.sin(k * Math.PI),
      x = x0 + (x1 - x0) * k + nx * w,
      y = y0 + (y1 - y0) * k + ny * w;
    gxLine(px, py, x, y, 2, '#5a2a6a');
    gxLine(px, py, x, y, 1, j % 2 ? '#c6ff5e' : '#a05ac0', 0.8);
    px = x;
    py = y;
  }
  gxGlow(x1, y1, 10, '#c6ff5e', 0.35 + 0.2 * Math.sin(tt * 10));
}

/** Schleusenventil: Rohrstutzen mit glühendem Handrad, zerstört nur noch zischender Dampf. */
function flyDrawValve(v, ev) {
  const x = lx(v.x),
    y = lx(v.y);
  if (v.hp <= 0) {
    for (let j = 0; j < 3; j++) gxCircle(x + R(-3, 3), y - 4 - j * 4, 2 + j, '#e8e0d8', 0.25);
    return;
  }
  gxRect(x - 5, y - 3, 10, 9, '#4a3c36');
  gxRing(x, y, 5, 5, v.flash > 0 ? '#ffffff' : '#ff8a3a', 1);
  gxGlow(x, y, 10, '#ff8a3a', 0.35 + 0.2 * Math.sin(tt * 6 + v.s * Math.PI));
  // Das andere Ventil ist schon offen: Lichtfaden entlang der Lava zeigt, dass jetzt dieses dran ist
  const o = ev.vl.find(q => q != v && q.hp <= 0);
  if (o && ev.t - o.dt < SLUICE.pair) gxGlowLine(lx(o.x), lx(o.y), x, y, 3, '#ffd25e', 0.6 * (1 - (ev.t - o.dt) / SLUICE.pair));
}

/** Gasstrudel: Zugleinen von beiden Schiffen zum Auge, umso heller, je weiter es reißt. */
function flyDrawTear(ev) {
  const k = clamp((ev.tear || 0) / TEAR.need, 0, 1);
  if (k <= 0) return;
  if (ev.pull)
    for (const p of G.players) gxGlowLine(lx(p.x), lx(p.y), lx(ev.x), lx(ev.y), 1 + 3 * k, '#d8c8ff', 0.3 + 0.5 * k);
  gxRing(lx(ev.x), lx(ev.y), lx(VORTEX_EYE) * (1 + k * 0.4), lx(VORTEX_EYE) * (1 - k * 0.3), '#ffffff', 0.3 + 0.5 * k);
}

/** Herzschlag: Streben vom Schiff zur Wand, solange es sie aufstemmt. */
function flyDrawBrace() {
  const F = G.fly;
  for (const p of G.players) {
    if (!alive(p)) continue;
    for (const s of [0, 1]) {
      const wall = s ? W - wallR(p.y) : wallL(p.y);
      if (F.br[s] < 0.2 || Math.abs(p.x - wall) > BRACE.reach + 40) continue;
      gxGlowLine(lx(p.x), lx(p.y), lx(wall), lx(p.y), 3, '#ff9aa0', 0.6 * F.br[s]);
      gxGlow(lx(wall), lx(p.y), 9, '#ff6a7a', 0.5 * F.br[s]);
    }
  }
}

/** Stromausfall: sichtbarer Schein im Lampenkegel und angestrahlte Gegner (glimmen golden). */
function flyDrawLamp() {
  const F = G.fly,
    p = G.players.length > 1 && G.players.some(q => !alive(q)) ? G.players.find(alive) : G.players[F.lamp];
  if (p && alive(p)) drawConeGlow(p.x, p.y - 10, -Math.PI / 2, LAMP.half, LAMP.len, '#fff0b0', 0.08);
  for (const e of G.en) if (e.lit && !e.dead) gxGlow(lx(e.x), lx(e.y), e.r * 0.8, '#ffd25e', 0.35);
}

/** Energieband in besonderen Lagen: Blitzpeitsche (Zickzack), Rettungsleine (Bernstein), Magnetfeld (blauer Saum). */
function flyDrawBand(ev) {
  if (!G.link || G.players.length < 2) return;
  const [a, b] = G.players,
    ax = lx(a.x),
    ay = lx(a.y),
    bx = lx(b.x),
    by = lx(b.y);
  if (G.fly.whip > 0) {
    drawZigzag(ax, ay, bx, by, 4, '#bfefff');
    gxGlowLine(ax, ay, bx, by, 6, '#7fd8ff', 0.4 + 0.2 * Math.sin(tt * 30));
  }
  if (ev && ev.k == 'breach') gxGlowLine(ax, ay, bx, by, 5, '#ffb02e', 0.45);
  if (ev && ev.k == 'magnet') {
    gxGlowLine(ax, ay, bx, by, 9, '#7fb8ff', 0.3 + 0.1 * Math.sin(tt * 6));
    gxGlowLine(ax, ay, bx, by, 3, '#e8f4ff', 0.4);
  }
}

/** An den Schiffen: Vereisung (weiß-blauer Reif), Wärmeaura zum Partner, Funkenladung neben einem Blitz. */
function flyDrawShips() {
  for (const p of G.players) {
    if (!alive(p)) continue;
    const x = lx(p.x),
      y = lx(p.y);
    if (p.ice > 0.05) {
      gxGlow(x, y, 10 + p.ice * 6, '#e8f8ff', 0.25 + p.ice * 0.4);
      for (let j = 0; j < 4; j++) {
        const a = j * 1.6 + p.i;
        if (p.ice * 4 > j) gxRect(snap(x + Math.cos(a) * 7), snap(y + Math.sin(a) * 5), 1, 1, '#ffffff');
      }
      const m = flyMate(p);
      // Partner in Reichweite: warmer Schein zwischen beiden (die Aura taut)
      if (m && alive(m) && Math.hypot(m.x - p.x, m.y - p.y) < AURA.r)
        gxGlowLine(x, y, lx(m.x), lx(m.y), 4, '#ffb070', 0.35);
    }
    if (p.zap > 0) {
      const a = tt * 20 + p.i;
      gxLine(x + Math.cos(a) * 6, y + Math.sin(a) * 6, x + Math.cos(a + 2) * 6, y + Math.sin(a + 2) * 6, 1, '#bfefff', 0.8);
      gxGlow(x, y, 9, '#7fd8ff', 0.3);
    }
  }
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Neuer Sektor: Zustand der Manöver leeren. */
  reset() {
    flyReset();
  },

  /** Pro Frame (nur Gastgeber, nach dem Ereignis): alle Manöver des aktuellen Sektors fortführen. */
  update(dt) {
    if (!G.fly) flyReset();
    const F = G.fly,
      th = PAL.th,
      ev = G.ev;
    // Presse und Sternenstaub nach der Wellenuhr
    const times = FLY_TIMES[th] || [];
    if (G.phase == 'waves' && F.ti < times.length && G.wt >= times[F.ti]) {
      F.ti++;
      if (th == 'forge') flyPressAdd();
      if (th == 'void') flyDustAdd();
      if (th == 'sun') flyParasolAdd();
    }
    F.whip = Math.max(0, F.whip - dt);
    for (const p of G.players) p.zap = Math.max(0, (p.zap || 0) - dt);
    flyBraceUpd(ev, dt);
    if (ev) {
      if (ev.k == 'storm') flyWhip(ev);
      if (ev.k == 'vortex') flyTear(ev, dt);
      if (ev.k == 'blackout') flyLamp(ev, dt);
      else if (F.lit) for (const e of G.en) e.lit = F.lit = 0;
      if (ev.k == 'magnet') flyPolar(ev);
      if (ev.k == 'debris') flyVineSpawn();
      if (ev.k == 'lava') flySluice(ev);
      if (ev.k == 'tbub') flyBubble(ev, dt);
      if (ev.k == 'breach' && G.link && evFade(ev) > 0.5 && (F.leash += dt) >= LEASH.feat) flyFeat('leash');
    }
    if (F.whip > 0 && G.link) flyWhipBand(dt);
    flySwitches(dt);
    flyVines(dt);
    flyPress(dt);
    flyDust(dt);
    flyParasol(dt);
  },

  /** Nach der Steuerung (und nach den Ereignissen): Ranken halten fest, Eis bremst, Leine hält, Presse und Sog. */
  post(p, dt) {
    const F = G.fly,
      ev = G.ev;
    if (!F || !alive(p)) return;
    const v = F.vines.find(q => q.pi == p.i);
    if (v) {
      // Gefesselt: kaum Bewegung, die Ranke zieht langsam zur Wucherung (feuern geht weiter)
      const d = Math.hypot(v.x - p.x, v.y - p.y) || 1;
      p.x = p.ox + (p.x - p.ox) * 0.1 + ((v.x - p.x) / d) * 20 * dt;
      p.y = p.oy + (p.y - p.oy) * 0.1 + ((v.y - p.y) / d) * 20 * dt;
    }
    if (PAL.th == 'ice') flyAuraPost(p, dt);
    if (ev && ev.k == 'breach') flyLeashPost(p, ev, dt);
    if (F.press.length) flyPressPost(p);
    flyDustPost(p, dt);
  },

  below() {
    if (flyState()) flyDrawBelow();
  },

  above() {
    if (flyState()) flyDrawAbove();
  }
});
