/* Biostorm · Schwierigkeitsstufen (ab v0.6.37, Phil 2026-12-15): Solo, Koop Normal, Koop Hart.
 *
 * Bis v0.6.36 gab es nur eine Stufe, und jede Stelle zählte selbst, wie viele Piloten gerade leben. Jetzt wird die
 * Stufe beim Start eines Laufs fest gewählt (G.diff) und gilt bis zum Ende, auch wenn ein Pilot ausfällt (Phil:
 * "Stufe bleibt"). Die Mechanik schaltet weiter live um (Koop-Züge nutzen den Solo-Ersatz, solange einer in der
 * Rettungskapsel sitzt), aber Energie, Tempo und Regeln bleiben auf der gewählten Stufe.
 *
 *   solo  Ein Pilot. Etwas leichter als bis v0.6.36 (Phil: "Solo etwas zu schwer").
 *   duo   Zwei Piloten, Koop Normal. Wellen gleichen die doppelte Feuerkraft aus, Bosse wie bisher zu zweit.
 *   hard  Zwei Piloten, Koop Hart, für eingespielte Paare: stärkere Zahlen und strengere Regeln (gemeinsame Leben,
 *         eine Rettung je Sektor, ein Continue, teurere Händler, alter Weg ohne Koop-Zug fast nutzlos).
 *         Kein Friendly Fire (Phil).
 *
 * Gewählt wird die Koop-Stufe im Titelmenü (Eintrag unter "Zwei Piloten", gespeichert in META.coopHard); online
 * entscheidet der Gastgeber, der Gast bekommt G.diff mit dem Zustand. Flugschule fliegt immer solo bzw. duo.
 * Alle Faktoren stehen in DIFF; die übrigen Dateien fragen nur diffK(name) oder die Helfer unten.
 */

/**
 * Werte je Stufe.
 * Wellen-Gegner (nicht Mini-Bosse, nicht Bosse): waveHp Energie, fire Feuerrate, shot Kugeltempo, count Anzahl je Formation.
 *   fire und shot gelten über bal() auch für Mini-Bosse, die ihre Salven daran ausrichten.
 * Bosse: bossHp Faktor auf die Energie (allein zusätzlich zu soloHp des Bosses, BOSS_CFG), tw Faktor der Zeitfenster
 *   (Nachwachsen, Wiederkehr, Bedenkzeit; größer = mehr Luft), chip Schaden auf dem alten Weg ohne Koop-Zug
 *   (Boss-chip, Mini-Boss dmgK < 1).
 * Mini-Bosse: miniHp Faktor auf die Energie (zu zweit zusätzlich zu COOP_HP, js/coop.js).
 *   bossHp und miniHp stehen seit v0.6.53 in Solo und Koop Normal auf 0,75 (Phil 2026-12-31: Bosse und Mini-Bosse
 *   etwa ein Viertel leichter), Koop Hart blieb bewusst unverändert.
 * Lauf: lives Leben je Pilot zum Start (bei shared gemeinsamer Vorrat beider Piloten), conts Continues,
 *   price Händlerpreise, pickMax höchste Kanonenstufe aus Kapseln (vorher POWER_PICK_MAX), revives Rettungen
 *   aus der Kapsel je Sektor (Infinity = beliebig).
 */
const DIFF = {
  solo: {
    waveHp: 1,
    fire: 0.9,
    shot: 1,
    count: 1,
    bossHp: 0.75,
    tw: 1.6,
    chip: 1,
    miniHp: 0.75,
    lives: 4,
    shared: false,
    conts: 3,
    price: 1,
    pickMax: 2,
    revives: Infinity
  },
  duo: {
    waveHp: 1.3,
    fire: 1,
    shot: 1,
    count: 1.1,
    bossHp: 0.75,
    tw: 1,
    chip: 1,
    miniHp: 0.75,
    lives: 3,
    shared: false,
    conts: 3,
    price: 1,
    pickMax: 2,
    revives: Infinity
  },
  hard: {
    waveHp: 1.7,
    fire: 1.3,
    shot: 1.15,
    count: 1.25,
    bossHp: 1.45,
    tw: 0.8,
    chip: 0.5,
    miniHp: 1.25,
    lives: 5,
    shared: true,
    conts: 1,
    price: 1.25,
    pickMax: 1,
    revives: 1
  }
};
/** Anzeigenamen der Stufen (Übersetzung in I18N). */
const DIFF_NAME = { solo: 'Solo', duo: 'Koop Normal', hard: 'Koop Hart' };
/** Leitfarbe je Stufe (Seitenleiste, Titelmenü). */
const DIFF_COL = { solo: '#7fd8ff', duo: '#9cff6a', hard: '#ff5a4a' };
/** Gegnerarten, die nie als Wellen-Gegner zählen (Teile eines Mini-Bosses ohne eigenes mini-Flag beim Anlegen). */
const DIFF_NOWAVE = new Set(['train']);

/**
 * Stufe für einen neuen Lauf mit n Piloten: allein immer Solo, zu zweit die im Titel gewählte Koop-Stufe.
 * Der Balance-Bot (tools/balance.mjs --diff) gibt sie über window.BAL_DIFF vor.
 */
function diffPick(n) {
  if (window.BAL_DIFF && DIFF[window.BAL_DIFF]) return window.BAL_DIFF;
  if (n < 2) return 'solo';
  return META.coopHard ? 'hard' : 'duo';
}
/** Werte der laufenden Stufe; ältere Spielstände ohne G.diff fallen auf Solo/Koop Normal nach Pilotenzahl zurück. */
function diffOf() {
  if (G && DIFF[G.diff]) return DIFF[G.diff];
  return DIFF[G && G.n > 1 ? 'duo' : 'solo'];
}
/** Ein Wert der laufenden Stufe, z. B. diffK('waveHp'). */
const diffK = k => diffOf()[k];
/** Läuft gerade Koop Hart? */
const diffHard = () => !!G && G.diff == 'hard';
/** Schaden auf dem alten Weg eines Bosses (chip-Wert des Bosses × Stufe). */
const diffChip = k => k * diffK('chip');
/** Schadensfaktor eines Mini-Bosses: Werte unter 1 sind der alte Weg ohne Koop-Zug und werden auf Hart noch kleiner. */
const diffDmgK = k => (k < 1 ? k * diffK('chip') : k);

/**
 * Stellt einen frisch angelegten Lauf auf seine Stufe ein (aus newGame, js/game.js): Leben je Pilot, Continues.
 */
function diffSetup() {
  const D = diffOf();
  G.conts = D.conts;
  G.revUsed = 0;
  for (const p of G.players) p.lives = D.lives;
}

/**
 * Gemeinsame Leben auf Koop Hart: Ein Abschuss kostet den Vorrat beider Piloten. Aufgerufen aus killP (js/player.js),
 * nachdem p sein Leben verloren hat; der Partner bekommt denselben Stand.
 */
function diffShareLoss(p) {
  if (!diffK('shared')) return;
  for (const q of G.players) if (q != p && !q.out) q.lives = p.lives;
}
/** Gemeinsame Leben: ein gekauftes Ersatzschiff gilt für beide Piloten (js/shop.js). */
function diffShareGain(p) {
  if (!diffK('shared')) return;
  for (const q of G.players) if (q != p && !q.out) q.lives = Math.max(q.lives, p.lives);
}
/** Darf die Rettungskapsel noch geborgen werden? Auf Koop Hart nur einmal je Sektor (G.revUsed, js/player.js). */
const diffMayRevive = () => (G.revUsed || 0) < diffK('revives');

/* ---------- Auswahl im Menü ---------- */

/** Koop-Stufe umschalten (Titelmenü und Extras), gespeichert für die nächsten Läufe. */
function diffToggle() {
  META.coopHard = !META.coopHard;
  metaSave();
  sfx('tick');
}
/**
 * Menüeintrag "Koop-Stufe" für die Gruppe grp (TITLE_ITEMS in js/main.js, EXTRA_ITEMS in js/meta.js).
 * Gilt für alle Läufe zu zweit: lokal, online (der Gastgeber wählt), Bossjagd und Bonus-Arcade.
 */
function diffMenuItem(grp) {
  return {
    grp,
    ic: 'skull',
    n: 'Koop-Stufe',
    val: () => tr(META.coopHard ? 'Hart' : 'Normal'),
    tag: META.coopHard ? DIFF_COL.hard : undefined,
    a: diffToggle
  };
}
