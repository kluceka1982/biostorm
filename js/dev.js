/* Biostorm · Dev-Modus (ab v0.4.54, Phil 2026-12-12)
   Werkzeug zum Testen: Sprung in jeden Sektor und an jede Stelle (Wellen, Mini-Boss, Ereignisse, Boss,
   Bonus-Etappe, Händler, Sternenkarte), Cheats, Trefferzonen und eine Info-Zeile, Story und Abspann,
   dazu Knöpfe, die den gespeicherten Fortschritt dauerhaft ändern (mit Sicherheitsabfrage).

   Aktivierung: index.html?dev oder index.html#dev, aber nur per Doppelklick (file://) oder auf einem lokalen
   Server (localhost, 127.x, LAN). Auf GitHub Pages bleibt der Dev-Modus aus (Phil).

   Regeln (Phil):
   - Läufe aus dem Dev-Menü und jeder Lauf mit eingeschaltetem Cheat zählen nicht (G.noRank = 1): keine
     Bestenliste, keine Abzeichen, keine Aufträge, kein Speicherstand.
   - Online wirken Cheats nur beim Gastgeber (er rechnet) und gelten damit für beide; der Gast sieht kein Dev-Menü.
   - Mit DEV sind auch die alten Testtasten aus #debug aktiv (debugTitleKeys/debugPlayKeys, js/main.js).

   Haken: TITLE_ITEMS und PAUSE_ITEMS/pauseLogic/setPause (js/main.js), drawPause (js/ui.js), drawExtras
   (Zeilenhöhe XMENU.rowH, js/meta.js), update() (devTick, devSpeed) und frame() (devDraw) in js/main.js,
   Freischaltungen über devUnlocked() (hasBadge, modeOpen, Bonus-Arcade in js/meta.js).
   Globale Namen beginnen mit dev/DEV. */

/* ---------- Aktivierung und Einstellungen ---------- */

/** Läuft die Seite lokal (Doppelklick oder eigener Rechner/LAN)? Nur dann darf der Dev-Modus an. */
const DEV_LOCAL =
  location.protocol == 'file:' || /^(localhost|127\.|\[::1\]$|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);

/** Dev-Modus an? Parameter "dev" in der Adresse (?dev, ?dev=1, #dev) und lokale Seite. */
const DEV = DEV_LOCAL && /(^|[?&#])dev(\b|=)/i.test(location.search + location.hash);

/** Schlüssel im localStorage: Einstellungen des Dev-Menüs bleiben über ein Neuladen erhalten. */
const DEV_KEY = 'biostorm-dev';

/** Einstiegspunkte für den Sprung: id (Wellenskript-Eintrag oder Bildschirm) und angezeigter Name. */
const DEV_ENTRIES = [
  { id: 'waves', n: 'Wellen' },
  { id: 'mini', n: 'Mini-Boss' },
  { id: 'event', n: 'Ereignis 1' },
  { id: 'event2', n: 'Ereignis 2' },
  { id: 'boss', n: 'Boss' },
  { id: 'bonus', n: 'Bonus-Etappe' },
  { id: 'shop', n: 'Händler' },
  { id: 'map', n: 'Sternenkarte' }
];
/** Wählbare Startkasse und Spieltempo (Faktor auf die Spielzeit, 1 = normal). */
const DEV_CASH = [0, 1000, 5000, 20000, 99999];
const DEV_SPEED = [0.25, 0.5, 1, 1.5, 2];

/**
 * Einstellungen des Dev-Menüs. Indizes in die Listen oben bzw. 0/1 für Schalter.
 * n Piloten, sec Sektor (Index in devSecs()), entry Einstieg, bonus Minispiel, wpn Startwaffe (0 = Hangar),
 * god/power/bombs/reso Cheats, cash Startkasse, speed Spieltempo, hit Trefferzonen, info Info-Zeile,
 * unlock alles freigeschaltet zeigen (nur solange der Dev-Modus an ist, ändert den Speicherstand nicht).
 */
const DEV_OPT = Object.assign(
  { n: 1, sec: 0, entry: 0, bonus: 0, wpn: 0, god: 0, power: 0, bombs: 0, reso: 0, cash: 0, speed: 2, hit: 0, info: 0, unlock: 0 },
  devLoad()
);
/** Gespeicherte Dev-Einstellungen lesen (fehlerhafte oder fehlende Daten = Standard). */
function devLoad() {
  try {
    return JSON.parse(localStorage.getItem(DEV_KEY) || '{}');
  } catch (e) {
    return {};
  }
}
/** Dev-Einstellungen speichern (Fehler, z. B. im privaten Modus, still ignorieren). */
function devSave() {
  try {
    localStorage.setItem(DEV_KEY, JSON.stringify(DEV_OPT));
  } catch (e) {}
}

/** Sichtbare Sektoren (Index in LV) für den Sprung; Sektoren im Bau nur mit #wip (secOn). */
const devSecs = () => LV.map((L, k) => k).filter(k => secOn(k));
/** Alle Minispiele der Bonus-Etappen. */
const devGames = () => Object.keys(BONUS_GAMES);
/** Startwaffen: '' = Hangar-Wahl, sonst Schlüssel aus WPN (js/weapons.js). */
const devWpns = () => ['', ...Object.keys(WPN)];

/** Gewählter Sektor (Index in LV) und gewählter Einstieg. */
const devSec = () => devSecs()[DEV_OPT.sec % devSecs().length];
const devEntry = () => DEV_ENTRIES[DEV_OPT.entry % DEV_ENTRIES.length].id;

/** Ein Wert in DEV_OPT im Kreis weiterschalten (d = +1/-1) über n Stufen und speichern. */
function devStep(key, n, d = 1) {
  DEV_OPT[key] = (((DEV_OPT[key] + d) % n) + n) % n;
  devSave();
}
/** Schalter umlegen; wirkt sofort auch auf einen laufenden Lauf (Unverwundbarkeit). */
function devToggle(key) {
  DEV_OPT[key] = DEV_OPT[key] ? 0 : 1;
  devSave();
  if (key == 'god' && G && state != 'title') G.god = DEV_OPT.god;
}
/** Anzeige eines Schalters. */
const devOnOff = key => (DEV_OPT[key] ? 'An' : 'Aus');
/** Freischaltungen anzeigen wie mit #debug-unlock oder dem Dev-Schalter (nur Anzeige, nichts wird gespeichert). */
const devUnlocked = () => (DEBUG && /unlock/i.test(location.hash)) || (DEV && !!DEV_OPT.unlock);
/** Ist gerade ein Cheat an? Dann zählt der Lauf nicht (Bestenliste, Abzeichen, Aufträge). */
const devCheating = () => DEV && !!(DEV_OPT.god || DEV_OPT.power || DEV_OPT.bombs || DEV_OPT.reso || DEV_SPEED[DEV_OPT.speed] != 1);

/* ---------- Menü im Titel (Unterpunkt "Dev" unter "Mehr") ---------- */

/** Dev-Menü öffnen (nutzt das Untermenü der Extras, XMENU in js/meta.js). */
function openDev() {
  XMENU = { cur: 0, items: DEV_ITEMS, title: 'DEV', back: null };
}
/** Einträge des Dev-Hauptmenüs: Sprung mit Auswahl, darunter die Untermenüs. */
const DEV_ITEMS = () => [
  { grp: 'Sprung', ic: 'two', n: 'Piloten', val: () => String(DEV_OPT.n), a: () => ((DEV_OPT.n = 3 - DEV_OPT.n), devSave()) },
  {
    grp: 'Sprung',
    ic: 'globe',
    n: 'Sektor',
    val: () => devSec() + 1 + ' · ' + tr(LV[devSec()].name),
    a: () => devStep('sec', devSecs().length),
    lr: d => devStep('sec', devSecs().length, d)
  },
  {
    grp: 'Sprung',
    ic: 'cross',
    n: 'Einstieg',
    val: () => DEV_ENTRIES[DEV_OPT.entry % DEV_ENTRIES.length].n,
    a: () => devStep('entry', DEV_ENTRIES.length),
    lr: d => devStep('entry', DEV_ENTRIES.length, d)
  },
  // Minispiel nur, wenn der Sprung in eine Bonus-Etappe geht
  ...(devEntry() == 'bonus'
    ? [
        {
          grp: 'Sprung',
          ic: 'coin',
          n: 'Minispiel',
          val: () => BONUS_GAMES[devGames()[DEV_OPT.bonus % devGames().length]].name,
          a: () => devStep('bonus', devGames().length),
          lr: d => devStep('bonus', devGames().length, d)
        }
      ]
    : []),
  { grp: 'Sprung', ic: 'play', n: 'Los', a: devStart },
  { grp: 'Werkzeuge', ic: 'skull', n: 'Cheats und Anzeige', val: devCheatCount, a: openDevCheats },
  { grp: 'Werkzeuge', ic: 'screen', n: 'Story und Abspann', a: openDevStory },
  { grp: 'Werkzeuge', ic: 'medal', n: 'Fortschritt', a: openDevProgress },
  { ic: 'back', n: 'Zurück', a: () => (XMENU = null) }
];
/** Wie viele Cheats sind an? (Anzeige rechts im Dev-Menü, leer = keiner) */
function devCheatCount() {
  const n = ['god', 'power', 'bombs', 'reso'].filter(k => DEV_OPT[k]).length + (DEV_SPEED[DEV_OPT.speed] != 1 ? 1 : 0);
  return n ? n + ' an' : '';
}

/**
 * Einträge der Cheats (gelten für jeden Lauf, solange der Dev-Modus an ist) und der Anzeige-Hilfen.
 * Startkasse und Startwaffe wirken nur bei Läufen aus dem Dev-Menü.
 */
const DEV_CHEAT_ITEMS = () => [
  { grp: 'Cheats', ic: 'star', n: 'Unverwundbar', val: () => devOnOff('god'), a: () => devToggle('god') },
  { grp: 'Cheats', ic: 'shot', n: 'Volle Kanone', val: () => devOnOff('power'), a: () => devToggle('power') },
  { grp: 'Cheats', ic: 'skull', n: 'Unendlich Bomben', val: () => devOnOff('bombs'), a: () => devToggle('bombs') },
  { grp: 'Cheats', ic: 'note', n: 'Resonanz immer voll', val: () => devOnOff('reso'), a: () => devToggle('reso') },
  {
    grp: 'Cheats',
    ic: 'play',
    n: 'Spieltempo',
    val: () => DEV_SPEED[DEV_OPT.speed] + 'x',
    a: () => devStep('speed', DEV_SPEED.length),
    lr: d => devStep('speed', DEV_SPEED.length, d)
  },
  {
    grp: 'Cheats',
    ic: 'coin',
    n: 'Startkasse',
    val: () => String(DEV_CASH[DEV_OPT.cash]),
    a: () => devStep('cash', DEV_CASH.length),
    lr: d => devStep('cash', DEV_CASH.length, d)
  },
  {
    grp: 'Cheats',
    ic: 'ship',
    n: 'Startwaffe',
    val: () => {
      const id = devWpns()[DEV_OPT.wpn % devWpns().length];
      return id ? WPN[id].n : 'Hangar';
    },
    a: () => devStep('wpn', devWpns().length),
    lr: d => devStep('wpn', devWpns().length, d)
  },
  { grp: 'Anzeige', ic: 'cross', n: 'Trefferzonen', val: () => devOnOff('hit'), a: () => devToggle('hit') },
  { grp: 'Anzeige', ic: 'pixel', n: 'Info-Zeile', val: () => devOnOff('info'), a: () => devToggle('info') },
  { ic: 'back', n: 'Zurück', a: openDev }
];
/** Untermenü Cheats und Anzeige öffnen (engere Zeilen, damit alles passt). */
function openDevCheats() {
  XMENU = { cur: 0, items: DEV_CHEAT_ITEMS, title: 'DEV · CHEATS', back: openDev, rowH: 25 };
}

/** Einträge Story und Abspann: alles ohne Freischaltung und ohne Wertung. */
const DEV_STORY_ITEMS = () => [
  { grp: 'Story', ic: 'screen', n: 'Vorspann', a: () => startStory('pro', 'title') },
  { grp: 'Story', ic: 'star', n: 'Epilog und Twist', a: () => startStory('epi', 'twist') },
  { grp: 'Ende', ic: 'cup', n: 'Sieg mit Abspann', a: () => devRun(2, winGame) },
  { grp: 'Ende', ic: 'note', n: 'Nur Abspann', a: () => devRun(2, startCredits) },
  { ic: 'back', n: 'Zurück', a: openDev }
];
/** Untermenü Story und Abspann öffnen. */
function openDevStory() {
  XMENU = { cur: 0, items: DEV_STORY_ITEMS, title: 'DEV · STORY', back: openDev };
}

/** Sicherheitsabfrage der dauerhaften Knöpfe: welcher Knopf ist scharf und bis wann (Sekunden seit Start, tt). */
const DEV_ARM = { id: '', until: 0 };
/** Wie lange ein scharfer Knopf auf den zweiten Druck wartet (Sekunden). */
const DEV_ARM_T = 3;
/**
 * Dauerhafter Knopf: erster Druck macht ihn scharf (Anzeige "Nochmal drücken!"), erst der zweite innerhalb
 * DEV_ARM_T Sekunden führt go aus.
 */
function devArmed(id, go) {
  if (DEV_ARM.id == id && tt < DEV_ARM.until) {
    DEV_ARM.id = '';
    go();
    sfx('ready');
    return;
  }
  DEV_ARM.id = id;
  DEV_ARM.until = tt + DEV_ARM_T;
  sfx('warn');
}
/** Anzeige rechts neben einem dauerhaften Knopf. */
const devArmVal = id => (DEV_ARM.id == id && tt < DEV_ARM.until ? 'Nochmal drücken!' : 'dauerhaft');

/** Einträge Fortschritt: Anzeige-Schalter (harmlos) und zwei dauerhafte Knöpfe (Phil: ja, mit Abfrage). */
const DEV_PROGRESS_ITEMS = () => [
  { grp: 'Nur Anzeige', ic: 'box', n: 'Alles freigeschaltet zeigen', val: () => devOnOff('unlock'), a: () => devToggle('unlock') },
  {
    grp: 'Speicherstand',
    ic: 'medal',
    n: 'Alles freischalten',
    val: () => devArmVal('all'),
    tag: '#ffd25e',
    a: () => devArmed('all', devUnlockAll)
  },
  {
    grp: 'Speicherstand',
    ic: 'skull',
    n: 'Fortschritt zurücksetzen',
    val: () => devArmVal('reset'),
    tag: '#ff6b5e',
    a: () => devArmed('reset', devResetAll)
  },
  { ic: 'back', n: 'Zurück', a: openDev }
];
/** Untermenü Fortschritt öffnen. */
function openDevProgress() {
  DEV_ARM.id = '';
  XMENU = { cur: 0, items: DEV_PROGRESS_ITEMS, title: 'DEV · FORTSCHRITT', back: openDev };
}

/**
 * Dauerhaft alles freischalten: alle Abzeichen (mit heutigem Datum), Flugschule und Vorspann als gesehen,
 * alle Bosse besiegt, alle Sektoren gesäubert (Karte ohne Schatten), alle Minispiele erreicht (Bonus-Arcade).
 * Bestehende Bestenlisten bleiben.
 */
function devUnlockAll() {
  for (const b of BADGES) META.badges[b.id] = META.badges[b.id] || todayStr();
  META.tut = 1;
  META.story = 1;
  for (const L of LV) if (L.bk) META.bosses[L.bk] = 1;
  META.secs = META.secs || {};
  for (const k of devSecs()) META.secs[k] = 1;
  for (const id of devGames()) META.bonus[id] = META.bonus[id] || [];
  metaSave();
  TM.msg = 'Alles freigeschaltet.';
}
/**
 * Dauerhaft alles zurücksetzen: Abzeichen, Bestenlisten, Hangar, Story, Speicherstand des Laufs und Bestwert.
 * Optionen (Tastenbelegung, Lautstärke, Sprache, Grafik) und die Dev-Einstellungen bleiben.
 */
function devResetAll() {
  META = metaDefault();
  metaSave();
  dropSave();
  best = 0;
  try {
    localStorage.removeItem('biostorm-best');
  } catch (e) {}
  TM.msg = 'Fortschritt zurückgesetzt.';
}

/* ---------- Sprung ---------- */

/** Neuen Lauf ohne Wertung anlegen (n Piloten) und then() starten (Abspann, Sieg). */
function devRun(n, then) {
  newGame(n, '', false);
  G.noRank = 1;
  XMENU = null;
  then();
}
/** Startausrüstung eines Dev-Laufs: Startkasse, Startwaffe, Unverwundbarkeit. */
function devKit() {
  G.cash = DEV_CASH[DEV_OPT.cash];
  const w = devWpns()[DEV_OPT.wpn % devWpns().length];
  if (w) for (const p of G.players) p.wpn = w;
  G.god = DEV_OPT.god;
}
/**
 * Sprung ausführen: neuer Lauf ohne Wertung im gewählten Sektor, dann an den gewählten Einstieg.
 * Händler = Händler vor dem Sektor (danach startet er), Sternenkarte = Karte nach dem Sektor (im letzten
 * Sektor gibt es keine Karte, dann starten die Wellen).
 */
function devStart() {
  const k = devSec(),
    id = devEntry();
  newGame(DEV_OPT.n, '', false); // false: ohne Story-Vorspann, Start erst hier
  G.noRank = 1;
  XMENU = null;
  devKit();
  setSector(k); // Ebene und Weg passend setzen (js/starmap.js)
  if (id == 'shop') {
    G.level--; // openShop zählt die Ebene wieder hoch
    PAL = LV[k];
    return openShop();
  }
  if (id == 'map' && stageOf() < runStages() - 1) {
    PAL = LV[k];
    return openMap();
  }
  startLevel();
  if (id == 'boss') devToBoss();
  else if (id == 'mini' || id == 'event' || id == 'event2') devSkipTo(id);
  else if (id == 'bonus') startBonus(devGames()[DEV_OPT.bonus % devGames().length]);
}
/** Gegner und Kugeln weg und direkt in die Bosswarnung (wie die Testtaste 7). */
function devToBoss() {
  if (G.phase != 'waves') return;
  G.en = [];
  G.eb = [];
  startWarn();
}
/**
 * Wellenuhr vorspulen bis kurz vor den ersten Eintrag kind im Wellenskript ('mini', 'event', 'event2').
 * Übersprungene Wellen, Bauteile und zeitgesteuerte Sektor-Objekte (Presse, Druse …) fallen weg.
 */
function devSkipTo(kind) {
  if (G.phase != 'waves') return;
  const i = G.script.findIndex((w, j) => j >= G.wi && w.k == kind);
  if (i < 0) return;
  const t = Math.max(G.wt, G.script[i].t - 0.3);
  G.wi = i;
  G.wt = t;
  G.later = [];
  // Bauplan (js/terrain.js): alles vor dem Ziel überspringen
  const plan = BAU[secIdx()] || BAU[curSec().lend] || [];
  while (G.bi < plan.length && plan[G.bi].t <= t) G.bi++;
  // Zeitgesteuerte Objekte der Koop-Manöver (js/coopfly.js) und der Echogrotte (js/echo.js) nicht nachholen
  const skip = (o, times) => {
    if (o && times) while (o.ti < times.length && times[o.ti] <= t) o.ti++;
  };
  if (typeof FLY_TIMES != 'undefined') skip(G.fly, FLY_TIMES[PAL.th]);
  if (typeof CHORD != 'undefined') skip(G.ech, CHORD.times);
}

/* ---------- Pausenmenü im Spiel ---------- */

/** Dev-Untermenü im Pausenmenü offen? (setPause schließt es wieder) */
let DEVP = false;
/** Eintrag "Dev" im Pausenmenü: nur lokal oder als Gastgeber (der Gast rechnet nicht selbst). */
const devPauseEntry = () =>
  DEV && G && state == 'play' && !(NET && NET.role == 'guest') ? [{ ic: 'wrench', n: 'Dev', a: () => ((DEVP = true), (PM.cur = 0)) }] : [];
/** Nach einer Sprung-Aktion weiterspielen: Pause und Dev-Untermenü zu. */
function devGo(fn) {
  fn();
  setPause(false);
}
/** Einträge des Dev-Untermenüs in der Pause: Sprünge im laufenden Sektor, Cheats und Anzeige. */
const DEV_PAUSE_ITEMS = () => {
  const waves = G.phase == 'waves';
  return [
    ...(waves
      ? [
          { grp: 'Sprung', ic: 'skull', n: 'Mini-Boss', a: () => devGo(() => devSkipTo('mini')) },
          { grp: 'Sprung', ic: 'globe', n: 'Ereignis 1', a: () => devGo(() => devSkipTo('event')) },
          { grp: 'Sprung', ic: 'globe', n: 'Ereignis 2', a: () => devGo(() => devSkipTo('event2')) },
          { grp: 'Sprung', ic: 'skull', n: 'Boss', a: () => devGo(devToBoss) }
        ]
      : []),
    { grp: 'Sprung', ic: 'play', n: 'Sektor beenden', a: () => devGo(devClearSector) },
    { grp: 'Sprung', ic: 'coin', n: 'Bonus-Etappe', a: () => devGo(devNextBonus) },
    { grp: 'Cheats', ic: 'star', n: 'Unverwundbar', val: () => devOnOff('god'), a: () => devToggle('god') },
    { grp: 'Cheats', ic: 'shot', n: 'Volle Kanone', val: () => devOnOff('power'), a: () => devToggle('power') },
    { grp: 'Cheats', ic: 'skull', n: 'Unendlich Bomben', val: () => devOnOff('bombs'), a: () => devToggle('bombs') },
    { grp: 'Cheats', ic: 'note', n: 'Resonanz immer voll', val: () => devOnOff('reso'), a: () => devToggle('reso') },
    {
      grp: 'Cheats',
      ic: 'play',
      n: 'Spieltempo',
      val: () => DEV_SPEED[DEV_OPT.speed] + 'x',
      a: () => devStep('speed', DEV_SPEED.length),
      lr: d => devStep('speed', DEV_SPEED.length, d)
    },
    { grp: 'Cheats', ic: 'coin', n: 'Kasse +5000', a: () => ((G.cash += 5000), (G.noRank = 1), sfx('buy')) },
    { grp: 'Anzeige', ic: 'cross', n: 'Trefferzonen', val: () => devOnOff('hit'), a: () => devToggle('hit') },
    { grp: 'Anzeige', ic: 'pixel', n: 'Info-Zeile', val: () => devOnOff('info'), a: () => devToggle('info') },
    { ic: 'back', n: 'Zurück', a: () => ((DEVP = false), (PM.cur = 0)) }
  ];
};
/** Sektor sofort als geschafft werten (wie die Testtaste 8): Boss weg, Abrechnung läuft. */
function devClearSector() {
  G.noRank = 1;
  G.boss = null;
  G.en = [];
  G.eb = [];
  G.phase = 'clear';
  G.clearT = 1;
}
/** Nächstes Minispiel als Bonus-Etappe starten (wie die Testtaste B). */
function devNextBonus() {
  G.noRank = 1;
  const ids = devGames(),
    cur = G.bo && G.phase == 'bonus' ? ids.indexOf(G.bo.id) : -1;
  startBonus(ids[(cur + 1) % ids.length]);
}

/* ---------- Cheats im Spiel (jedes Bild, nur Gastgeber oder lokal) ---------- */

/** Faktor auf die Spielzeit (Zeitlupe/Zeitraffer), ohne Dev-Modus immer 1. */
const devSpeed = () => (DEV ? DEV_SPEED[DEV_OPT.speed] || 1 : 1);

/** Cheats anwenden: Unverwundbarkeit, volle Kanone (Stufe 5), volle Bomben, volle Resonanz-Leiste. */
function devTick() {
  if (!DEV || !G) return;
  if (devCheating()) G.noRank = 1; // Lauf mit Cheats zählt nicht (Phil)
  if (DEV_OPT.god) G.god = 1;
  for (const p of G.players) {
    if (p.out) continue;
    if (DEV_OPT.power) p.power = Math.max(p.power, 5);
    if (DEV_OPT.bombs) p.bombs = BOMB_MAX;
    if (DEV_OPT.reso && !(p.ro > 0)) p.rs = RESO.max;
  }
}

/* ---------- Anzeige: Trefferzonen und Info-Zeile (2D-Overlay, logische Koordinaten 960 x 640) ---------- */

/** Geglättete Bildrate für die Info-Zeile und Zeitpunkt des letzten Bilds. */
const DEV_FPS = { v: 60, last: 0 };

/** Kreis als Umriss ins Overlay zeichnen. */
function devRing(x, y, r, c) {
  ctx.strokeStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
  ctx.stroke();
}
/**
 * Dev-Anzeigen zeichnen (jedes Bild aus frame(), auch beim Gast, rein optisch):
 * Trefferzonen (Schiffskern grün, Gegner rot, Bossteile gelb, eigene Schüsse blau, Gegnerkugeln als Punkt)
 * und oben eine Info-Zeile mit Bildrate, Phase, Wellenuhr und Anzahl der Objekte.
 */
function devDraw() {
  if (!DEV) return;
  const now = performance.now();
  if (DEV_FPS.last) DEV_FPS.v += (1000 / Math.max(1, now - DEV_FPS.last) - DEV_FPS.v) * 0.05;
  DEV_FPS.last = now;
  if (!G || state != 'play') return;
  if (DEV_OPT.hit) {
    ctx.save();
    ctx.lineWidth = 1;
    for (const e of G.en) {
      if (e.dead || e.hid) continue;
      devRing(e.x, e.y + (e.hy || 0), e.r, '#ff4d4d');
      // Liegende Kapsel (e.hx, siehe enDist2): Kreise auch an beiden Enden der Strecke
      if (e.hx) for (const s of [-1, 1]) devRing(e.x + s * e.hx, e.y + (e.hy || 0), e.r, '#ff4d4d');
    }
    if (G.boss && G.boss.parts) for (const q of G.boss.parts) if (q.alive) devRing(q.x, q.y, q.r, '#ffd25e');
    for (const b of G.pb) if (!b.dead) devRing(b.x, b.y, b.r || 4, '#5ec8ff');
    ctx.fillStyle = '#ff9d4d';
    for (const b of G.eb) if (!b.dead) ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3);
    for (const p of G.players) if (alive(p)) devRing(p.x, p.y, HIT_CORE, '#5eff8a');
    ctx.restore();
  }
  if (DEV_OPT.info) {
    const wt = G.phase == 'waves' ? ' · ' + G.wt.toFixed(1) + '/' + Math.round(G.len) + ' s' : '';
    const s =
      Math.round(DEV_FPS.v) + ' FPS · ' + G.phase + wt + ' · en ' + G.en.length + ' · eb ' + G.eb.length + ' · pb ' + G.pb.length +
      (G.god ? ' · GOD' : '') + (devSpeed() != 1 ? ' · ' + devSpeed() + 'x' : '');
    ctx.fillStyle = '#000000aa';
    ctx.fillRect(W / 2 - 230, 4, 460, 18);
    txt(s, W / 2, 17, 11, '#9dff9d', 'center', 500);
  }
}
