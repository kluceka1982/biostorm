/* Biostorm · Wiederspielwert (Etappe 4): Bestenliste, Abzeichen, Lauf-Aufträge, Freischaltungen (Hangar),
   Speicherstand je Sektor, Continues und die Spielmodi Bossjagd und Bonus-Arcade.
   Alles Dauerhafte liegt im Browser (localStorage) unter META_KEY. Der laufende Spielzustand (Aufträge,
   Meldungen, Zähler) steht in G und geht damit online automatisch an den Gast. Abzeichen vergibt der
   Gastgeber und schickt sie als Ereignis mit, damit auch der Gast sie in seinem Browser bekommt. */

/* ---------- Dauerhafter Spielstand im Browser ---------- */

/** Schlüssel im localStorage für Bestenlisten, Abzeichen, Hangar und Kürzel. */
const META_KEY = 'biostorm-meta';
/** Schlüssel für den Speicherstand des laufenden Laufs (je Sektor). */
const SAVE_KEY = 'biostorm-save';

/** Leerer Spielstand: hs Bestenlisten je Modus, bonus Bestenliste je Minispiel, badges Abzeichen mit Datum,
    bosses besiegte Bossarten, secs gesäuberte Sektoren (Index in LV, Abzeichen Atlas), hangar Lackierung, Startwaffe und Schiffsform je Pilot, tag zuletzt eingegebenes Kürzel,
    tut Flugschule abgeschlossen. */
function metaDefault() {
  return {
    hs: { solo: [], coop: [], hard: [], rush: [], rushCoop: [], rushHard: [] }, // je Stufe (js/diff.js), ab v0.6.37
    coopHard: false, // gewählte Koop-Stufe im Titelmenü: false Koop Normal, true Koop Hart
    bonus: {},
    badges: {},
    bosses: {},
    secs: {},
    hangar: { paint: [0, 0], wpn: ['plasma', 'plasma'], form: [0, 0] },
    tag: 'AAA',
    tut: 0,
    fly: {}, // geschaffte Koop-Manöver im Flug (js/coopfly.js), für das Abzeichen "Eingespielt"
    story: 0, // Story-Vorspann schon einmal gesehen (js/story.js): danach nur noch über Extras
    minico: {}, // zu zweit mit Koop-Zug besiegte Mini-Bosse (js/coop.js), für das Abzeichen "Eingeschworen"
    reso: {} // Sektoren (Index in LV), in denen schon ein Gleichklang gelang (js/reso.js), für "Weltenklang"
  };
}
/** Lädt den Spielstand und ergänzt fehlende Felder (ältere Stände bleiben gültig). */
function metaLoad() {
  const d = metaDefault();
  try {
    const o = JSON.parse(localStorage.getItem(META_KEY) || '{}');
    return {
      ...d,
      ...o,
      hs: { ...d.hs, ...(o.hs || {}) },
      hangar: { ...d.hangar, ...(o.hangar || {}) }
    };
  } catch (e) {
    return d;
  }
}
let META = metaLoad();
/** Speichert den Spielstand (Fehler, z. B. im privaten Modus, werden still ignoriert). */
function metaSave() {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(META));
  } catch (e) {}
}
/** Heutiges Datum als JJJJ-MM-TT für Einträge in Bestenlisten. */
const todayStr = () => new Date().toISOString().slice(0, 10);

/* ---------- Bestenlisten ---------- */

/** Plätze je Lauf-Bestenliste und je Minispiel-Bestenliste. */
const HS_MAX = 10,
  BONUS_HS_MAX = 5;
/** Anzeigenamen der Lauf-Listen. */
const HS_NAME = {
  solo: 'Ein Pilot',
  coop: 'Koop Normal',
  hard: 'Koop Hart',
  rush: 'Bossjagd · Solo',
  rushCoop: 'Bossjagd · Koop Normal',
  rushHard: 'Bossjagd · Koop Hart'
};
/**
 * Welche Liste gilt für den laufenden Lauf? Je Schwierigkeitsstufe getrennt (js/diff.js, Phil 2026-12-15).
 * Die alte gemeinsame Bossjagd-Liste (bis v0.6.36 solo und zu zweit) läuft als "Bossjagd · Solo" weiter.
 */
function hsKey() {
  const d = G.diff || (G.n == 1 ? 'solo' : 'duo');
  if (G.mode == 'rush') return { solo: 'rush', duo: 'rushCoop', hard: 'rushHard' }[d];
  return { solo: 'solo', duo: 'coop', hard: 'hard' }[d];
}
/** Bester Wert aller Lauf-Listen (für die Zeile im Titelbild). */
const hsBest = () => Math.max(0, ...Object.values(META.hs).map(l => (l[0] ? l[0].s : 0)));

/**
 * Trägt einen Eintrag in eine absteigend sortierte Liste ein (höchstens max Plätze).
 * Gibt den Platz (0-basiert) zurück oder -1, wenn der Wert nicht reicht.
 */
function hsInsert(list, entry, max) {
  let at = list.findIndex(e => entry.s > e.s);
  if (at < 0) at = list.length;
  if (at >= max) return -1;
  list.splice(at, 0, entry);
  list.length = Math.min(list.length, max);
  return at;
}

/**
 * Kürzel-Eingabe nach einem Lauf, der es in die Bestenliste geschafft hat (nur Gastgeber oder lokal):
 * entry = der eingetragene Datensatz, ch = drei Zeichen, pos = gerade gewähltes Zeichen.
 */
let TAGIN = null;
/** Erlaubte Zeichen im Kürzel (hoch/runter blättert durch). */
const TAG_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * Lauf vorbei (Game Over oder Sieg): Punkte eintragen und, wenn es für die Liste reicht, die Kürzel-Eingabe öffnen.
 * Testläufe (noRank) und Flugschule zählen nicht. Beim Online-Gast entscheidet der Gastgeber.
 */
function metaRunEnd(win) {
  G.rank = -1;
  if (G.noRank || G.mode == 'school' || G.mode == 'arcade') return;
  if (win) {
    badgeGet('win');
    if (G.n == 1) badgeGet('solo');
    if (!G.contUsed) badgeGet('iron');
    // Koop Hart (js/diff.js): eigene Abzeichen für Sieg, Sieg ohne Continue und die Bossjagd
    if (diffHard()) {
      badgeGet(G.mode == 'rush' ? 'hard_rush' : 'hard_win');
      if (G.mode != 'rush' && !G.contUsed) badgeGet('hard_iron');
    }
  }
  if (!G.final) return;
  const key = hsKey(),
    entry = {
      s: G.final,
      n: META.tag,
      lv: Math.min(G.level, runStages() - 1) + 1,
      r: (G.route || []).slice(0, runStages()).join(''), // geflogener Weg (Sektor-Indizes), für die Bestenliste
      w: win ? 1 : 0,
      c: G.contUsed || 0,
      d: todayStr()
    },
    at = hsInsert(META.hs[key], entry, HS_MAX);
  metaSave();
  G.rank = at; // geht mit dem Zustand an den Gast (Anzeige "Platz N")
  if (at >= 0) TAGIN = { entry, ch: META.tag.split(''), pos: 0, typed: false };
}
/** Kürzel-Eingabe bedienen: hoch/runter Zeichen, links/rechts Stelle, Feuer weiter bzw. fertig. */
function tagLogic() {
  const T = TAGIN;
  if (T.typed) {
    // Buchstaben kamen von der Tastatur: WASD nicht zusätzlich als Menü-Richtung werten
    T.typed = false;
    if (pr(['Enter', 'NumpadEnter'])) tagDone();
    return;
  }
  const k = MI(),
    at = TAG_CHARS.indexOf(T.ch[T.pos]),
    step = d => {
      T.ch[T.pos] = TAG_CHARS[(at + d + TAG_CHARS.length) % TAG_CHARS.length];
      sfx('tick');
    };
  if (k.up) step(1);
  if (k.down) step(-1);
  if (k.left && T.pos > 0) (T.pos--, sfx('tick'));
  if (k.right && T.pos < 2) (T.pos++, sfx('tick'));
  if (k.ok || k.start) {
    if (T.pos < 2) {
      T.pos++;
      sfx('select');
    } else tagDone();
  }
}
/** Kürzel übernehmen, speichern und als Standard für das nächste Mal merken. */
function tagDone() {
  const tag = TAGIN.ch.join('');
  TAGIN.entry.n = tag;
  META.tag = tag;
  metaSave();
  TAGIN = null;
  sfx('ready');
}
/* Tastatur: Buchstaben und Ziffern direkt eintippen, Rücktaste geht eine Stelle zurück. */
addEventListener('keydown', e => {
  if (!TAGIN || e.repeat) return;
  if (/^[a-z0-9]$/i.test(e.key)) {
    TAGIN.ch[TAGIN.pos] = e.key.toUpperCase();
    TAGIN.pos = Math.min(2, TAGIN.pos + 1);
    TAGIN.typed = true;
    sfx('tick');
  } else if (e.key == 'Backspace') {
    TAGIN.pos = Math.max(0, TAGIN.pos - 1);
    TAGIN.typed = true;
  }
});
/** Kürzel-Eingabe zeichnen (über Game Over oder Sieg), mit Pfeilen zum Anklicken. */
function drawTagInput(y) {
  const T = TAGIN,
    x0 = W / 2 - 90;
  panel(W / 2 - 170, y - 34, 340, 136, '#ffd25e88');
  txt('NEUER EINTRAG · PLATZ ' + (G.rank + 1), W / 2, y - 8, 12, '#ffd25e');
  hot(W / 2 - 170, y - 34, 340, 136); // nichts darunter anklickbar
  for (let j = 0; j < 3; j++) {
    const cx = x0 + 30 + j * 60,
      sel = j == T.pos,
      c = sel ? '#ffd25e' : '#c9d4e2',
      blink = sel && ((tt * 3) | 0) % 2;
    txt(T.ch[j], cx, y + 50, 32, c);
    if (sel) {
      ctx.fillStyle = blink ? '#ffd25e' : '#ffd25e55';
      ctx.fillRect(cx - 16, y + 58, 32, 3);
    }
    // Pfeile über und unter jedem Zeichen: Klick blättert, Klick aufs Zeichen wählt die Stelle
    const turn = d => () => {
      T.pos = j;
      const at = TAG_CHARS.indexOf(T.ch[j]);
      T.ch[j] = TAG_CHARS[(at + d + TAG_CHARS.length) % TAG_CHARS.length];
      sfx('tick');
    };
    hot(cx - 20, y + 2, 40, 18, { click: turn(1) });
    hot(cx - 20, y + 64, 40, 18, { click: turn(-1) });
    hot(cx - 20, y + 20, 40, 40, { click: () => (T.pos = j) });
    txt('▲', cx, y + 16, 12, sel ? c : '#4a5a68');
    txt('▼', cx, y + 78, 12, sel ? c : '#4a5a68');
  }
  // OK-Knopf
  const ox = W / 2 + 110,
    oy = y + 26,
    over = mouseIn(ox - 26, oy, 52, 32);
  hot(ox - 26, oy, 52, 32, { click: tagDone });
  txt('OK', ox, oy + 23, 12, over ? '#ffd25e' : '#c9d4e2');
  txt('Tippen oder hoch/runter · Feuer weiter', W / 2, y + 96, 12, '#93a8b2', undefined, 500);
}

/** Minispiel vorbei: Bestenliste des Minispiels, gesehene Spiele und Abzeichen (nur Gastgeber oder lokal). */
function metaBonusEnd(bo) {
  if (bo.medal >= 0) taskProgress('bmedal', 1);
  if (bo.medal == 2) badgeGet('bgold');
  if (G.noRank) return;
  // Liste anlegen, auch ohne Eintrag: das Minispiel gilt damit als gesehen (Bonus-Arcade, Abzeichen "Rundreise")
  const list = META.bonus[bo.id] || (META.bonus[bo.id] = []);
  bo.rank = bo.cash <= 0 ? -1 : hsInsert(list, { s: bo.cash, m: bo.medal, n: META.tag, p: G.n, h: diffHard() ? 1 : 0, d: todayStr() }, BONUS_HS_MAX);
  if (Object.keys(BONUS_GAMES).every(id => META.bonus[id])) badgeGet('ball');
  metaSave();
}

/* ---------- Abzeichen (dauerhafte Herausforderungen) ---------- */

/**
 * Alle Abzeichen: n Name, d Aufgabe. Freischaltungen im Hangar hängen daran (PAINTS, START_WPN, MODES).
 * Geprüft wird an kleinen Haken im Spiel (Boss besiegt, Sektor gewertet, Kombo, Rettung, Minispiel …).
 */
const BADGES = [
  { id: 'school', n: 'Flugschüler', d: 'Die Flugschule abschließen' },
  { id: 'combo8', n: 'Kettenreaktion', d: 'Kombo x8 erreichen' },
  { id: 'rich', n: 'Volle Kasse', d: '3000 Credits gleichzeitig in der Kasse' },
  { id: 'rescue', n: 'Bergungstrupp', d: 'Den Partner aus der Rettungskapsel holen' },
  { id: 'nobomb', n: 'Ohne Netz', d: 'Einen Sektor ohne Pulsbombe säubern' },
  { id: 'gold', n: 'Goldstandard', d: 'Eine Sektor-Wertung in Gold' },
  { id: 'gold4', n: 'Vergoldet', d: 'In einem Lauf alle vier Sektoren in Gold' },
  { id: 'lance', n: 'Lanzenreiter', d: 'Einen Sektor nur mit der Lanze säubern' },
  { id: 'needle', n: 'Nadelöhr', d: 'Einen Sektor nur mit Schwarmnadeln säubern' },
  { id: 'fast', n: 'Kurzer Prozess', d: 'Einen Boss in unter 30 Sekunden besiegen' },
  { id: 'nh_mother', n: 'Unberührt: Mutterkern', d: 'Den Mutterkern ohne Treffer besiegen' },
  { id: 'nh_levi', n: 'Unberührt: Leviathan', d: 'Den Leviathan ohne Treffer besiegen' },
  { id: 'nh_bastion', n: 'Unberührt: Bastion-7', d: 'Bastion-7 ohne Treffer besiegen' },
  { id: 'nh_heart', n: 'Unberührt: Schwarmherz', d: 'Das Schwarmherz ohne Treffer besiegen' },
  { id: 'nh_cryo', n: 'Unberührt: Kryokoloss', d: 'Den Kryokoloss ohne Treffer besiegen' },
  { id: 'nh_admiral', n: 'Unberührt: Totenadmiral', d: 'Den Totenadmiral ohne Treffer besiegen' },
  // Finale (js/heart.js, ab v0.4.10): Phase 3 ohne Treffer, beide Reaktorhälften fast gleichzeitig zerstören
  { id: 'heartstop', n: 'Herzstillstand', d: 'Das nackte Schwarmherz ohne Treffer zum Stillstand bringen' },
  { id: 'handinhand', n: 'Hand in Hand', d: 'Beide Reaktorhälften innerhalb einer Sekunde zerstören' },
  { id: 'nh_anvil', n: 'Unberührt: Ambossfürst', d: 'Den Ambossfürsten ohne Treffer besiegen' },
  { id: 'nh_horizon', n: 'Unberührt: Horizontfresser', d: 'Den Horizontfresser ohne Treffer besiegen' },
  { id: 'fireproof', n: 'Feuerfest', d: 'Eine Lavaflut ohne Treffer überstehen' },
  // Sonnenkorona (js/sun.js, ab v0.4.44)
  { id: 'nh_helio', n: 'Unberührt: Heliarch', d: 'Den Heliarchen ohne Treffer besiegen' },
  { id: 'shade', n: 'Schattenspringer', d: 'Eine Sonneneruption ohne Treffer überstehen' },
  { id: 'curve', n: 'Kurvenschütze', d: 'Einen Gegner mit einem Schuss treffen, den die Schwerkraft stark gekrümmt hat' },
  // Trugbild-Bastion (js/holo.js, ab v0.4.42)
  { id: 'nh_mirage', n: 'Unberührt: Der Vielgesichtige', d: 'Den Vielgesichtigen ohne Treffer besiegen' },
  { id: 'crosslock', n: 'Kreuzpeilung', d: 'Den echten Vielgesichtigen zu zweit mit gekreuzten Peilstrahlen entlarven' },
  // Echogrotte (js/echo.js, ab v0.4.42)
  { id: 'nh_bell', n: 'Unberührt: Glockenwurm', d: 'Den Glockenwurm ohne Treffer besiegen' },
  { id: 'bank', n: 'Über Bande', d: 'Einen Gegner mit einem Schuss erledigen, der zweimal abgeprallt ist' },
  { id: 'atlas', n: 'Sternenatlas', d: 'Jeden Sektor der Sternenkarte einmal säubern' },
  { id: 'dare', n: 'Wagemut', d: 'Einen Sektor mit Extra von der Sternenkarte in Gold säubern' },
  { id: 'bgold', n: 'Bonusjäger', d: 'Gold in einer Bonus-Etappe' },
  { id: 'ball', n: 'Rundreise', d: 'Jedes Bonus-Minispiel einmal spielen' },
  // Koop-Manöver im Flug (js/coopfly.js, ab v0.4.16): Zusammenspiel zu zweit
  { id: 'sidebyside', n: 'Seite an Seite', d: 'In einem Sektor beide Koop-Manöver zu zweit schaffen' },
  { id: 'flyall', n: 'Eingespielt', d: 'Jedes Koop-Manöver aller Sektoren einmal schaffen' },
  // Koop-Züge der Mini-Bosse (js/coop.js, ab v0.4.17)
  { id: 'mini_duo', n: 'Doppelschlag', d: 'Einen Mini-Boss zu zweit mit seinem Koop-Zug besiegen' },
  { id: 'mini_all', n: 'Eingeschworen', d: 'Alle Mini-Bosse zu zweit mit ihrem Koop-Zug besiegen' },
  // Resonanz (js/reso.js, ab v0.4.47): Gleichklang zu zweit, Boss in der Überladung, Gleichklang in jedem Sektor
  { id: 'reso_duo', n: 'Gleichklang', d: 'Die Resonanz zu zweit gleichzeitig zünden' },
  { id: 'reso_boss', n: 'Nachhall', d: 'Einen Boss während einer Überladung besiegen' },
  { id: 'reso_all', n: 'Weltenklang', d: 'In jedem Sektor der Sternenkarte einmal den Gleichklang zünden' },
  { id: 'win', n: 'Schwarmbrecher', d: 'Das Spiel durchspielen' },
  { id: 'solo', n: 'Einzelkämpfer', d: 'Das Spiel allein durchspielen' },
  { id: 'iron', n: 'Eiserner Wille', d: 'Das Spiel ohne Continue durchspielen' },
  // Koop Hart (js/diff.js, ab v0.6.37, Phil: eigene Hart-Abzeichen)
  { id: 'hard_win', n: 'Feuertaufe', d: 'Auf Koop Hart durchspielen' },
  { id: 'hard_iron', n: 'Unzertrennlich', d: 'Auf Koop Hart ohne Continue durchspielen' },
  { id: 'hard_rush', n: 'Blutsbund', d: 'Die Bossjagd auf Koop Hart überstehen' },
  { id: 'loop', n: 'Zweite Welle', d: 'Einen Sektor im zweiten Durchgang säubern' }
];
/** Abzeichen nach Kennung. */
const BADGE = Object.fromEntries(BADGES.map(b => [b.id, b]));
/** Hat dieser Browser das Abzeichen? */
const hasBadge = id => !!META.badges[id] || devUnlocked();
/** Anzahl erreichter Abzeichen. */
const badgeCount = () => BADGES.filter(b => META.badges[b.id]).length;

/** Abzeichen im eigenen Browser eintragen (ohne Meldung). Gibt true zurück, wenn es neu war. */
function badgeLocal(id) {
  if (!BADGE[id] || META.badges[id]) return false;
  META.badges[id] = todayStr();
  metaSave();
  return true;
}
/**
 * Abzeichen vergeben (Gastgeber oder lokal): eintragen, oben einblenden und online auch dem Gast schicken.
 * Testläufe (noRank, Unverwundbarkeit aus dem Testmodus) vergeben keine Abzeichen; die Flugschule schon.
 */
function badgeGet(id) {
  if (!G || G.noRank || (G.god && G.mode != 'school')) return;
  if (NET && NET.on && NET.role == 'host') NET.ev.push(['b', id]);
  if (!badgeLocal(id)) return;
  note('Abzeichen: ' + BADGE[id].n, '#ffd25e');
  sfx('ready');
}

/* ---------- Meldungen oben im Bild (im Zustand G, damit der Gast sie auch sieht) ---------- */

/** Sekunden, die eine Meldung stehen bleibt. */
const NOTE_T = 3.2;
/** Neue Meldung (deutscher Text, wird beim Zeichnen übersetzt). Mehrere stehen untereinander. */
function note(s, c = '#e8f1f4') {
  (G.note || (G.note = [])).push({ s, c, t: NOTE_T });
}
/** Meldungen altern lassen (nur Gastgeber oder lokal). */
function updNotes(dt) {
  if (!G.note) return;
  for (const n of G.note) n.t -= dt;
  G.note = G.note.filter(n => n.t > 0).slice(-3);
}
/** Meldungen zeichnen: schmale Leisten unter dem oberen Rand, weich ein- und ausgeblendet. */
function drawNotes() {
  (G.note || []).forEach((n, j) => {
    const a = Math.min(1, n.t * 2, (NOTE_T - n.t) * 4),
      y = 104 + j * 34;
    ctx.globalAlpha = Math.max(0, a);
    const g = ctx.createLinearGradient(W / 2 - 220, 0, W / 2 + 220, 0);
    g.addColorStop(0, '#05070b00');
    g.addColorStop(0.5, '#05070bcc');
    g.addColorStop(1, '#05070b00');
    ctx.fillStyle = g;
    ctx.fillRect(W / 2 - 220, y - 20, 440, 28);
    txt(n.s, W / 2, y, 12, n.c);
  });
  ctx.globalAlpha = 1;
}

/* ---------- Lauf-Aufträge: je Lauf drei zufällige Aufgaben mit Credits als Belohnung ---------- */

/**
 * Auftrags-Pool: n Text, goal Zielwert, cash Belohnung in die gemeinsame Kasse.
 * Fortschritt kommt über taskProgress(id, wert) aus den Haken; "max"-Aufträge zählen den höchsten Wert,
 * die übrigen zählen auf.
 * v0.4.1 mit tools/balance.mjs abgestimmt: Ein Auftrag soll eine Herausforderung sein, nicht nebenbei im ersten
 * Sektor erfüllt werden. Vorher schaffte der Bot "1500 in der Kasse", "Sektor ohne Bombe" und "zwei Waffenkapseln"
 * in jedem Lauf schon nach 3–5 Minuten. Belohnungen passen zu den teureren Händlerpreisen (v0.3.13).
 * v0.4.52 (Schritt 6) nachgemessen: "Elite" und "Boss unter 45 s" schaffte der Bot schon nach 6–8 Minuten,
 * deshalb sechs Elite-Gegner und zwei schnelle Bosse.
 *
 * Bossjagd (v0.4.52): Ein Eintrag mit rush: { n, goal, cash } gilt dort mit eigenem Text und Ziel (sechs Bosse am
 * Stück sind etwas anderes als ein Lauf mit vier), only: 'rush' gibt es nur in der Bossjagd, RUSH_NO_TASKS nie dort.
 * Immer über taskDef(id) lesen, nie direkt aus TASKS.
 */
const TASKS = {
  kills: { n: '400 Gegner abschießen', goal: 400, cash: 300 },
  combo: { n: 'Kombo x5 erreichen', goal: 5, cash: 300, max: true },
  nobomb: {
    n: 'Zwei Sektoren ohne Pulsbombe',
    goal: 2,
    cash: 250,
    rush: { n: 'Drei Bosse ohne Pulsbombe', goal: 3, cash: 250 }
  },
  bossfast: {
    n: 'Zwei Bosse in unter 45 Sekunden',
    goal: 2,
    cash: 300,
    rush: { n: 'Zwei Bosse in unter 60 Sekunden', goal: 2, cash: 300 } // zählt über taskProgress('boss60')
  },
  silver: {
    n: 'Silber oder Gold in einer Sektor-Wertung',
    goal: 1,
    cash: 250,
    rush: { n: 'Gold in zwei Boss-Wertungen', goal: 2, cash: 300 } // zählt über taskProgress('gold')
  },
  bmedal: { n: 'Medaille in einer Bonus-Etappe', goal: 1, cash: 200 },
  wcap: { n: 'Drei Waffenkapseln einsammeln', goal: 3, cash: 200 },
  elite: { n: 'Sechs Elite-Gegner abschießen', goal: 6, cash: 250 },
  bank: { n: '3000 Credits gleichzeitig in der Kasse', goal: 3000, cash: 250, max: true },
  reso: {
    n: 'Resonanz 25-mal zünden', // ab v0.4.47 (js/reso.js); jeder Pilot zündet selbst, zu zweit also höheres Ziel
    goal: 25,
    cash: 250,
    duo: { n: 'Resonanz 40-mal zünden', goal: 40 },
    rush: { n: 'Resonanz 6-mal zünden', goal: 6, cash: 250, duo: { n: 'Resonanz 12-mal zünden', goal: 12 } }
  },
  // Nur Bossjagd: ein Boss ganz ohne Treffer (der Bot wird kaum getroffen und schafft es fast immer,
  // für Menschen ist es das schwerste Ziel der Liste)
  nohit: { n: 'Einen Boss ohne Treffer', goal: 1, cash: 250, only: 'rush' }
};
/** Aufträge, die es in der Bossjagd nicht gibt (dort gibt es keine Wellen, keine Kombo und keine Bonus-Etappen;
    die Kasse leert sich vor jedem Boss beim Händler). */
const RUSH_NO_TASKS = ['kills', 'combo', 'bmedal', 'wcap', 'elite', 'bank'];
/** Aufträge je Lauf. */
const TASK_N = 3;
/**
 * Gültige Werte von Auftrag id im laufenden Lauf: in der Bossjagd mit den rush-Werten überschrieben,
 * zu zweit zusätzlich mit duo (für Aufträge, die jeder Pilot für sich zählt, wie die Resonanz).
 */
function taskDef(id, mode = G && G.mode, n = G && G.n) {
  let T = TASKS[id];
  if (!T) return T;
  if (mode == 'rush' && T.rush) T = { ...T, ...T.rush };
  if (n == 2 && T.duo) T = { ...T, ...T.duo };
  return T;
}
/** Haken, die in der Bossjagd unter anderem Namen zählen: Gold statt Silber, Bosse unter 60 statt 45 Sekunden. */
const TASK_RUSH_ID = { silver: 'gold', bossfast: 'boss60' };
/** Steht Auftrag id im Modus mode zur Wahl? */
const taskOk = (id, mode) => (mode == 'rush' ? !RUSH_NO_TASKS.includes(id) : TASKS[id].only != 'rush');
/** Zieht die Aufträge für einen neuen Lauf (passend zum Modus). */
function pickTasks() {
  const ids = Object.keys(TASKS).filter(id => taskOk(id, G.mode));
  const out = [];
  while (out.length < TASK_N && ids.length) out.push(ids.splice((Math.random() * ids.length) | 0, 1)[0]);
  return out.map(id => ({ id, v: 0, done: 0 }));
}
/** Unter welchem Haken-Namen zählt Auftrag id gerade? (Bossjagd: TASK_RUSH_ID) */
const taskHook = id => (G.mode == 'rush' && TASK_RUSH_ID[id]) || id;
/** Fortschritt für Haken id melden. Erfüllt: Credits, Meldung, Klang. */
function taskProgress(id, v) {
  if (!G || !G.tasks || G.noRank) return; // Testläufe (Dev-Modus, Cheats) erfüllen keine Aufträge
  for (const t of G.tasks) {
    if (taskHook(t.id) != id || t.done) continue;
    const T = taskDef(t.id);
    t.v = T.max ? Math.max(t.v, v) : t.v + v;
    if (t.v < T.goal) continue;
    t.done = 1;
    G.cash += T.cash;
    note('Auftrag erfüllt: ' + T.n, '#c6ff5e');
    note('Kasse +' + T.cash, '#ffe9a8');
    sfx('buy');
  }
}
/** Zeichnet die Aufträge als kleine Liste (Pausenmenü und Händler). */
function drawTasks(x, y, w) {
  if (!G || !G.tasks) return;
  txt('AUFTRÄGE DIESES LAUFS', x, y, 8, '#6f8794', 'left');
  G.tasks.forEach((t, j) => {
    const T = taskDef(t.id),
      yy = y + 26 + j * 22,
      c = t.done ? '#c6ff5e' : '#c9d4e2';
    txt(t.done ? '✓' : '○', x, yy, 14, c, 'left', 600);
    txt(T.n, x + 22, yy, 14, c, 'left', 600, w - 110);
    txt(t.done ? '+' + T.cash : Math.min(t.v, T.goal) + '/' + T.goal, x + w, yy, 13, t.done ? '#ffe9a8' : '#93a8b2', 'right', 600);
  });
}

/* ---------- Zähler und Haken aus dem Spiel ---------- */

/** Zähler des laufenden Sektors: bomb Pulsbombe benutzt, ws Hauptwaffen im Einsatz, bh Treffer im Bosskampf. */
function metaSectorStart() {
  G.ms = { bomb: 0, ws: {}, bh: 0 };
}
/** Pro Bild (Gastgeber oder lokal): Meldungen, Kombo, Kasse, eingesetzte Waffen. */
function metaTick(dt) {
  updNotes(dt);
  if (!G.ms) metaSectorStart();
  const m = comboMult();
  if (m >= 8) badgeGet('combo8');
  taskProgress('combo', m);
  taskProgress('bank', G.cash);
  if (G.cash >= 3000) badgeGet('rich');
  for (const p of G.players) if (alive(p)) G.ms.ws[p.wpn] = 1;
}
/** Gegner abgeschossen (aus killE). */
function metaKill(e) {
  taskProgress('kills', 1);
  if (e.elite) taskProgress('elite', 1);
  xenoKill(e); // Xenoarchiv (js/xeno.js)
}
/** Pilot hat Schaden genommen (aus hurt): zählt für "ohne Treffer" im Bosskampf. */
function metaHurt() {
  if (G.ms && (G.phase == 'boss' || G.phase == 'warn')) G.ms.bh++;
}
/** Boss besiegt (aus js/boss.js, nach der Todessequenz). */
function metaBossDown(b) {
  META.bosses[b.k] = 1;
  xenoBossDown(b); // Xenoarchiv (js/xeno.js)
  metaSave();
  if (!G.ms.bh) badgeGet('nh_' + b.k);
  const t = b.killT || 999;
  if (t < 30) badgeGet('fast');
  // Nachhall: Ein Pilot war beim letzten Treffer in der Überladung der Resonanz (js/reso.js)
  if (G.players.some(p => p.ro > 0)) badgeGet('reso_boss');
  if (t < 45) taskProgress('bossfast', 1);
  if (t < 60) taskProgress('boss60', 1); // Bossjagd-Fassung von "bossfast" (TASK_RUSH_ID)
  if (!G.ms.bh) taskProgress('nohit', 1); // Auftrag nur in der Bossjagd
}
/* ---------- Resonanz (js/reso.js) ---------- */

/** Ein Pilot hat die Resonanz gezündet: Auftrag zählt mit, die Flugschule merkt es sich. */
function metaReso() {
  taskProgress('reso', 1);
  if (G.sc) G.sc.reso = 1;
}
/**
 * Gleichklang gelungen: Abzeichen, Sektor für "Weltenklang" merken (alle Sektoren der Sternenkarte zählen,
 * auch die vier neuen ab v0.4.42; Sektoren im Bau nicht), Flugschule merkt es sich.
 */
function metaResoSync() {
  if (G.sc) G.sc.sync = 1;
  badgeGet('reso_duo');
  if (G.mode == 'school' || G.noRank || G.god) return; // Flugschule und Testläufe zählen nicht für Sektoren
  META.reso = META.reso || {};
  const k = secIdx();
  if (!META.reso[k]) {
    META.reso[k] = todayStr();
    metaSave();
  }
  if (LV.every((L, j) => !secOn(j) || META.reso[j])) badgeGet('reso_all');
}
/** Sektor gewertet (aus rateSector): Medaillen, nur eine Waffe, ohne Bombe, zweiter Durchgang. */
function metaSectorRated(r) {
  // Sternenkarte (js/starmap.js): gesäuberte Sektoren für den Atlas, Gold mit Extra für Wagemut
  if (G.mode != 'rush') {
    META.secs = META.secs || {};
    META.secs[secIdx()] = 1;
    metaSave();
    if (LV.every((L, k) => !secOn(k) || META.secs[k])) badgeGet('atlas'); // Sektoren im Bau zählen nicht
    if (r.medal == 2 && G.xtra) badgeGet('dare');
  }
  if (r.medal >= 1) taskProgress('silver', 1);
  if (r.medal == 2) taskProgress('gold', 1); // Bossjagd-Fassung von "silver" (TASK_RUSH_ID)
  if (r.medal == 2) {
    badgeGet('gold');
    G.golds = (G.golds || 0) + 1;
    if (G.golds >= STAGES && G.mode != 'rush') badgeGet('gold4');
  }
  const ws = Object.keys(G.ms.ws);
  if (ws.length == 1 && ws[0] == 'lance') badgeGet('lance');
  if (ws.length == 1 && ws[0] == 'needle') badgeGet('needle');
  if (!G.ms.bomb) {
    badgeGet('nobomb');
    taskProgress('nobomb', 1);
  }
  if (G.loop) badgeGet('loop');
}

/* ---------- Hangar: Freischaltungen über Abzeichen, nur Aussehen und Startwaffe ---------- */

/**
 * Lackierungen: tint färbt den Rumpf ein (PixiJS, multiplikativ), acc ist die Triebwerksfarbe.
 * need = Abzeichen, das die Lackierung freischaltet (null = immer da). Standard nutzt die Pilotenfarbe.
 */
const PAINTS = [
  { n: 'Werksfarbe', tint: null, acc: null, need: null },
  { n: 'Sporengrün', tint: '#c8ffb0', acc: '#9cff6a', need: 'nh_mother' },
  { n: 'Tiefseeviolett', tint: '#d8c8ff', acc: '#b08aff', need: 'nh_levi' },
  { n: 'Kerberos-Stahl', tint: '#c8dcff', acc: '#7fd8ff', need: 'nh_bastion' },
  { n: 'Schwarmrot', tint: '#ffc0c0', acc: '#ff3b6b', need: 'nh_heart' },
  { n: 'Frostweiß', tint: '#e8f8ff', acc: '#bfefff', need: 'nh_cryo' },
  { n: 'Wrackrost', tint: '#e0c8a8', acc: '#ffcf6a', need: 'nh_admiral' },
  { n: 'Essenglut', tint: '#ffd0a8', acc: '#ff8a3a', need: 'nh_anvil' },
  { n: 'Ereignishorizont', tint: '#b8a8d8', acc: '#c8b0ff', need: 'nh_horizon' },
  { n: 'Neonphantom', tint: '#f0c8ff', acc: '#ff5ad8', need: 'nh_mirage' },
  { n: 'Korona', tint: '#fff0b8', acc: '#ffd25a', need: 'nh_helio' },
  { n: 'Sonnenfinsternis', tint: '#a89a90', acc: '#fff2b0', need: 'shade' },
  { n: 'Amethyst', tint: '#e4ccff', acc: '#ff8af0', need: 'nh_bell' },
  { n: 'Kartograph', tint: '#c8f0ff', acc: '#ffd25e', need: 'atlas' },
  { n: 'Glut', tint: '#ffd8b8', acc: '#ff6a3a', need: 'combo8' },
  { n: 'Schatten', tint: '#8a90a0', acc: '#e8f1f4', need: 'iron' },
  { n: 'Gold', tint: '#ffe8a0', acc: '#ffd25e', need: 'gold4' },
  // Finale (js/heart.js, Phil 2026-12-10: die neuen Abzeichen schalten Lackierungen frei)
  { n: 'Herzblut', tint: '#ff9aa0', acc: '#ff2846', need: 'heartstop' },
  { n: 'Lichtbogen', tint: '#ffe6f0', acc: '#fff4c8', need: 'handinhand' },
  // Koop-Manöver im Flug (js/coopfly.js): alle Manöver aller Sektoren einmal geschafft
  { n: 'Zwillingsstern', tint: '#d8f4ff', acc: '#9fe8ff', need: 'flyall' },
  // Koop Hart (js/diff.js): Sieg bzw. Bossjagd auf der harten Stufe
  { n: 'Glutpakt', tint: '#ffb8a8', acc: '#ff5a4a', need: 'hard_win' },
  { n: 'Blutmond', tint: '#d8a8b8', acc: '#ff2860', need: 'hard_rush' },
  { n: 'Gespann', tint: '#ffe0c8', acc: '#7ff0e0', need: 'mini_all' },
  // Resonanz (js/reso.js): Gleichklang in allen Sektoren
  { n: 'Resonanz', tint: '#e6dcff', acc: '#b8a0ff', need: 'reso_all' }
];
/**
 * Schiffsformen (ab v0.4.39, Phil 2026-12-10): rein optisch, Trefferzone und Werte bleiben gleich.
 * id = Schlüssel der Grafik (SHIP_FORM_ART in js/sprites.js, Sprite SP['ship' + Pilot + '_' + id]),
 * need = Abzeichen, das die Form freischaltet (null = immer da). Online sieht der Partner die Form mit.
 */
const SHIP_FORMS = [
  { id: 'std', n: 'Werksform', need: null },
  { id: 'sichel', n: 'Sichel', need: 'fast' },
  { id: 'rochen', n: 'Rochen', need: 'rescue' },
  { id: 'amboss', n: 'Amboss', need: 'fireproof' },
  { id: 'segler', n: 'Horizontsegler', need: 'curve' },
  { id: 'wrack', n: 'Wrackläufer', need: 'loop' },
  { id: 'spore', n: 'Sporenjäger', need: 'win' }
];
/** Startwaffen und das Abzeichen, das sie freischaltet. */
const START_WPN = { plasma: null, lance: 'lance', needle: 'needle' };
/** Spielmodi aus dem Menü "Extras" und ihre Bedingung. */
const MODES = {
  rush: { need: () => Object.keys(BOSS_NEED).every(k => META.bosses[k]), hint: 'Alle sechs Bosse einmal besiegen' },
  arcade: { need: () => Object.keys(META.bonus).length > 0, hint: 'Erst eine Bonus-Etappe im Spiel erreichen' }
};
/** Bossarten, die man für die Bossjagd einmal besiegt haben muss (bleibt bei den ersten sechs, damit niemand die
    schon freigeschaltete Bossjagd verliert; gejagt werden je Lauf sechs zufällige Bosse aus RUSH_ROUTE, siehe rushRoute). */
const BOSS_NEED = { mother: 1, levi: 1, bastion: 1, heart: 1, cryo: 1, admiral: 1 };
const modeOpen = id => MODES[id].need() || devUnlocked();

/** Ist Lackierung j freigeschaltet? */
const paintOpen = j => !PAINTS[j].need || hasBadge(PAINTS[j].need);
/** Lackierung des Piloten i: im Spiel aus dem Zustand (online vom Gast gewählt), sonst aus dem Hangar. */
function shipPaint(i) {
  const p = G && G.players && G.players[i],
    j = p && p.paint != null ? p.paint : META.hangar.paint[i];
  return PAINTS[j] || PAINTS[0];
}
/** Ist Schiffsform j freigeschaltet? */
const formOpen = j => !SHIP_FORMS[j].need || hasBadge(SHIP_FORMS[j].need);
/** Schiffsform des Piloten i (Eintrag aus SHIP_FORMS): im Spiel aus dem Zustand, sonst aus dem Hangar. */
function shipForm(i) {
  const p = G && G.players && G.players[i],
    j = p && p.form != null ? p.form : META.hangar.form[i];
  return SHIP_FORMS[j] || SHIP_FORMS[0];
}
/** Die fünf Neigungs-Sprites für Pilot i in seiner Form (Werksform = SP.ship0/ship1). */
function shipSprites(i, id = shipForm(i).id) {
  return (id != 'std' && SP['ship' + i + '_' + id]) || SP['ship' + i];
}
/** Düsen der Form: waagerechter Versatz und Höhe unter der Schiffsmitte in Spielpixeln (Werksform wie bisher). */
function shipEngines(i, id = shipForm(i).id) {
  const art = SHIP_FORM_ART[id];
  return art ? { xs: art.eng, y: art.engY } : { xs: i ? [-5, 4] : [-4, 3], y: 8 };
}
/** Hangar-Wahl auf einen neuen Piloten anwenden (nur, was freigeschaltet ist). */
function metaPilot(p, h = { paint: META.hangar.paint[p.i], wpn: META.hangar.wpn[p.i], form: META.hangar.form[p.i] }) {
  p.paint = PAINTS[h.paint] && paintOpen(h.paint) ? h.paint : 0;
  p.form = SHIP_FORMS[h.form] && formOpen(h.form) ? h.form : 0;
  if (START_WPN[h.wpn] !== undefined && (!START_WPN[h.wpn] || hasBadge(START_WPN[h.wpn]))) p.wpn = h.wpn;
}
/** Nächste freigeschaltete Lackierung für Pilot i (d = +1 oder -1). */
function cyclePaint(i, d) {
  let j = META.hangar.paint[i];
  for (let k = 0; k < PAINTS.length; k++) {
    j = (j + d + PAINTS.length) % PAINTS.length;
    if (paintOpen(j)) break;
  }
  META.hangar.paint[i] = j;
  metaSave();
}
/** Nächste freigeschaltete Schiffsform für Pilot i (d = +1 oder -1). */
function cycleForm(i, d) {
  let j = META.hangar.form[i] || 0;
  for (let k = 0; k < SHIP_FORMS.length; k++) {
    j = (j + d + SHIP_FORMS.length) % SHIP_FORMS.length;
    if (formOpen(j)) break;
  }
  META.hangar.form[i] = j;
  metaSave();
}
/** Nächste freigeschaltete Startwaffe für Pilot i. */
function cycleWpn(i, d) {
  const ids = WPN_ORDER.filter(id => !START_WPN[id] || hasBadge(START_WPN[id]));
  const at = ids.indexOf(META.hangar.wpn[i]);
  META.hangar.wpn[i] = ids[(at + d + ids.length) % ids.length] || 'plasma';
  metaSave();
}

/* ---------- Speicherstand je Sektor und Continues ---------- */

/** Continues je Lauf (Phil, 2026-12-10). Ein Continue setzt die Punkte auf 0, der Lauf bleibt in der Bestenliste. */
const CONTINUES = 3;

/**
 * Speichert den Lauf beim Händler (also am Beginn des nächsten Sektors). Nur lokal und als Gastgeber,
 * nicht für Flugschule, Arcade oder Testläufe. Fortsetzen startet wieder beim Händler.
 */
function saveRun() {
  if (!G || G.noRank || (G.mode && G.mode != 'rush') || (NET && NET.role == 'guest')) return;
  const keep = ['n', 'mode', 'diff', 'cash', 'loop', 'tasks', 'conts', 'contUsed', 'golds', 'disc', 'bonusUsed', 'route', 'xtraNext']; // diff: Stufe bleibt (js/diff.js)
  const s = { v: VERSION, level: G.level - 1, players: G.players, d: todayStr() };
  for (const k of keep) s[k] = G[k];
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch (e) {}
}
/** Gespeicherter Lauf oder null. */
function savedRun() {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  } catch (e) {
    return null;
  }
}
/** Speicherstand löschen (Lauf endgültig vorbei). */
function dropSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {}
}
/** Gespeicherten Lauf fortsetzen: Piloten, Kasse und Aufträge zurück, dann zum Händler vor dem Sektor. */
function resumeRun() {
  const s = savedRun();
  if (!s) return;
  newGame(s.n, s.mode, false);
  const { v, d, players, ...rest } = s;
  Object.assign(G, rest);
  G.players = players.map(p => ({ ...p, dead: 0, inv: 2, stun: 0, x: W / 2, y: H - 90 }));
  openShop();
  sfx('respawn');
}
/** Nach einem Continue: übrige Continues auch im Speicherstand festhalten (sonst kämen sie beim Fortsetzen zurück). */
function saveConts() {
  const s = savedRun();
  if (!s) return;
  s.conts = G.conts;
  s.contUsed = G.contUsed;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch (e) {}
}
/** Schnappschuss für ein Continue: am Sektorbeginn (boss = 0) und bei der Bosswarnung (boss = 1). */
function mkCheckpoint(boss) {
  return { boss, players: JSON.stringify(G.players), cash: G.cash, level: G.level, loop: G.loop };
}

/* ---------- Spielmodi: Bossjagd und Bonus-Arcade ---------- */

/** Startkasse der Bossjagd: genug für zwei, drei Upgrades beim ersten Händler
    (v0.4.1: 2000 statt 1500, passend zu den teureren Händlerpreisen; der Bot stand sonst mit Kanone 2 vor dem Kern). */
const RUSH_CASH = 2000;
/** Bossjagd-Bosse je Wahl-Ebene (Phil, 2026-12-11: sechs zufällige statt aller zwölf, etwa so lang wie früher). */
const RUSH_PER_LAYER = 2;
/**
 * Weg einer Bossjagd: Brutnest, je RUSH_PER_LAYER zufällige Sektoren der Ebenen 1 und 2, Befallener Kern.
 * Innerhalb einer Ebene bleibt die Reihenfolge aus RUSH_ROUTE (leichtere Bosse zuerst, js/core.js).
 * Sektoren im Bau (wip) fehlen.
 */
function rushRoute() {
  const route = RUSH_ROUTE.filter(secOn),
    pick = [];
  for (let l = 1; l <= 2; l++) {
    const row = route.filter(k => LV[k].layer == l);
    // zufällige Auswahl ziehen, danach wieder in die Reihenfolge der Schwierigkeit bringen
    const chosen = [];
    while (chosen.length < RUSH_PER_LAYER && row.length) chosen.push(row.splice((Math.random() * row.length) | 0, 1)[0]);
    pick.push(...chosen.sort((a, b) => route.indexOf(a) - route.indexOf(b)));
  }
  return [...route.filter(k => LV[k].layer == 0), ...pick, ...route.filter(k => LV[k].layer == 3)];
}
/** Bossjagd: sechs Bosse nacheinander (rushRoute), dazwischen der Händler, keine Wellen und keine Bonus-Etappen. */
function startRush(n) {
  newGame(n, 'rush', false);
  G.cash = RUSH_CASH;
  G.level = -1;
  openShop(); // zählt auf Sektor 0 hoch
}
/** Bonus-Arcade: ein Minispiel einzeln spielen, danach zurück ins Menü (Bestenliste je Minispiel). */
function startArcade(id, n) {
  newGame(n, 'arcade');
  setSector(Math.max(0, LV.findIndex(L => (L.bonus || []).includes(id)))); // js/starmap.js
  startLevel();
  startBonus(id);
}

/* ---------- Menü "Extras" und Übersichten (Bestenliste, Abzeichen, Hangar) ---------- */

/** Offenes Untermenü im Titel: { cur, items(), title } oder null. */
let XMENU = null;
/** Offene Übersicht: { kind: 'hs' | 'badges', tab, scroll } oder null. */
let XVIEW = null;
/** Pilotenzahl für Bossjagd, Bonus-Arcade, Flugschule und Koop-Training. */
let XPILOTS = 1;

/** Einträge des Menüs Extras. Gesperrte Modi zeigen ein Schloss und ihre Bedingung als Meldung. */
const EXTRA_ITEMS = () => [
  // grp/ic: Gruppen und Icons der gegliederten Liste (groupList, js/titlemenu.js)
  { grp: 'Spielmodi', ic: 'two', n: 'Piloten', val: () => String(XPILOTS), a: () => (XPILOTS = 3 - XPILOTS) },
  ...(XPILOTS > 1 ? [diffMenuItem('Spielmodi')] : []), // Koop-Stufe für Bossjagd und Bonus-Arcade (js/diff.js)
  { grp: 'Spielmodi', ic: 'star', n: 'Flugschule', a: () => startSchool(XPILOTS) },
  { grp: 'Spielmodi', ic: 'two', n: 'Koop-Training', a: () => startSchool(XPILOTS, 'coop') }, // js/school.js, allein mit Solo-Ersatz
  { grp: 'Spielmodi', ic: 'skull', n: 'Bossjagd', val: () => (modeOpen('rush') ? '' : '🔒'), a: () => lockedOr('rush', () => startRush(XPILOTS)) },
  { grp: 'Spielmodi', ic: 'coin', n: 'Bonus-Arcade', val: () => (modeOpen('arcade') ? '' : '🔒'), a: () => lockedOr('arcade', openArcade) },
  ...STORY_ITEMS(), // Vorspann und Epilog (js/story.js)
  { grp: 'Erfolge', ic: 'cup', n: 'Bestenliste', a: () => (XVIEW = { kind: 'hs', tab: 0, scroll: 0 }) },
  { grp: 'Erfolge', ic: 'eye', n: 'Xenoarchiv', val: () => xenoCount().got + '/' + xenoCount().all, a: xenoOpen }, // js/xeno.js
  { grp: 'Erfolge', ic: 'medal', n: 'Abzeichen', val: () => badgeCount() + '/' + BADGES.length, a: () => (XVIEW = { kind: 'badges', tab: 0, scroll: 0 }) },
  { grp: 'Erfolge', ic: 'wrench', n: 'Hangar', a: () => (XMENU = { cur: 0, items: HANGAR_ITEMS, title: 'HANGAR', back: openExtras }) },
  { ic: 'back', n: 'Zurück', a: () => (XMENU = null) }
];
/** Modus starten oder, wenn gesperrt, die Bedingung zeigen. */
function lockedOr(id, go) {
  if (modeOpen(id)) return go();
  TM.msg = 'Gesperrt: ' + MODES[id].hint;
  sfx('no');
}
/** Menü Extras öffnen. */
function openExtras() {
  XMENU = { cur: 0, items: EXTRA_ITEMS, title: 'EXTRAS', back: null };
}
/** Auswahl der Minispiele für die Bonus-Arcade (nur schon erreichte). */
function openArcade() {
  XMENU = {
    cur: 0,
    title: 'BONUS-ARCADE',
    back: openExtras,
    items: () => [
      ...Object.keys(BONUS_GAMES)
        .filter(id => META.bonus[id] || devUnlocked())
        .map(id => ({
          n: BONUS_GAMES[id].name,
          val: () => (META.bonus[id] && META.bonus[id][0] ? '◆ ' + META.bonus[id][0].s : ''),
          a: () => startArcade(id, XPILOTS)
        })),
      { n: 'Zurück', a: openExtras }
    ]
  };
}
/** Gruppen-Überschriften der Piloten im Hangar (Rufzeichen aus der Story). */
const HANGAR_GRP = ['P1 · Wolf', 'P2 · Rabe'];
/**
 * Einträge des Hangars: je Pilot eine Gruppe mit Form, Lackierung und Startwaffe
 * (links/rechts blättert durch Freigeschaltetes). Die Reihenfolge passt zu HANGAR_ROWS.
 */
const HANGAR_ITEMS = () => [
  ...[0, 1].flatMap(i => [
    {
      grp: HANGAR_GRP[i], // alle drei Zeilen tragen die Gruppe, sonst rückt groupList sie ab
      ic: 'ship',
      n: 'Form',
      val: () => shipForm(i).n,
      a: () => cycleForm(i, 1),
      lr: d => cycleForm(i, d)
    },
    {
      grp: HANGAR_GRP[i],
      ic: 'paint',
      n: 'Lackierung',
      val: () => PAINTS[META.hangar.paint[i]].n,
      a: () => cyclePaint(i, 1),
      lr: d => cyclePaint(i, d)
    },
    {
      grp: HANGAR_GRP[i],
      ic: 'shot',
      n: 'Startwaffe',
      val: () => WPN[META.hangar.wpn[i]].n,
      a: () => cycleWpn(i, 1),
      lr: d => cycleWpn(i, d)
    }
  ]),
  { n: 'Zurück', a: openExtras }
];
/** Zeilen je Pilot in HANGAR_ITEMS: daraus folgt, welcher Pilot und welcher Teil (Form/Lack/Waffe) gewählt ist. */
const HANGAR_ROWS = 3;

/**
 * Untermenü im Titel bedienen (statt Hauptmenü, solange XMENU offen ist). Esc geht eine Ebene zurück.
 * Übersichten (XVIEW) liegen darüber und werden mit links/rechts (Reiter) und hoch/runter (Rollen) bedient.
 */
function extrasLogic() {
  const k = MI();
  if (XVIEW) {
    if (XVIEW.kind == 'xeno') return xenoLogic(k); // Xenoarchiv bedient sich selbst (js/xeno.js)
    if (k.back || k.ok || k.start) {
      XVIEW = null;
      sfx('back');
      return;
    }
    const tabs = viewTabs().length;
    if (k.left || k.right) {
      XVIEW.tab = (XVIEW.tab + (k.left ? tabs - 1 : 1)) % tabs;
      XVIEW.scroll = 0;
      sfx('tick');
    }
    const steps = (k.down ? 1 : 0) - (k.up ? 1 : 0) + MOUSE.wheel;
    XVIEW.scroll = clamp(XVIEW.scroll + steps * 40, 0, XVIEW.max || 0);
    return;
  }
  const items = XMENU.items(),
    m = XMENU;
  if (k.back) {
    sfx('back');
    return m.back ? m.back() : (XMENU = null);
  }
  if (k.up) ((m.cur = (m.cur + items.length - 1) % items.length), sfx('uiMove'));
  if (k.down) ((m.cur = (m.cur + 1) % items.length), sfx('uiMove'));
  m.cur %= items.length;
  const it = items[m.cur];
  if ((k.left || k.right) && (it.lr || it.val)) {
    sfx('tick');
    return it.lr ? it.lr(k.left ? -1 : 1) : it.a();
  }
  if (k.ok) {
    sfx('select');
    it.a();
  }
}
/** Untermenü im Titel zeichnen (an der Stelle des Hauptmenüs), im Hangar mit Vorschau der Schiffe. */
function drawExtras(x, y) {
  const items = XMENU.items();
  // Lange Untermenüs (z. B. Extras) beginnen etwas höher, damit "Zurück" nicht in die Tastenhilfe rutscht
  if (!XMENU.rowH && groupListRowH(items, y) < ROW_H) y -= 12;
  // Überschrift des Untermenüs, darunter die gegliederte Liste (Einflug je Untermenü neu)
  txt(XMENU.title, x + 16, y - 34, 8, '#6f8794', 'left');
  // rowH: feste engere Zeilen (z. B. Dev-Cheats, js/dev.js), sonst so eng wie nötig
  const bottom = groupList(items, XMENU, 'x:' + XMENU.title, x, y, 380, MENU_ACCENT, XMENU.rowH || groupListRowH(items, y));
  if (XMENU.title == 'HANGAR') {
    txt(badgeCount() + '/' + BADGES.length + ' Abzeichen', x + 16, bottom + 26, 8, '#ffd25e', 'left');
    drawHangar();
  }
  if (XVIEW) drawView();
}
/* ---------- Hangar-Bühne (ab v0.4.39, Phil: übersichtlicher, Vorschau deckend und gut sichtbar) ----------
   Rechts neben der Liste liegt ein deckendes Feld mit einer Bühne je Pilot: das Schiff groß im 2D-Overlay
   (nicht in der abgedunkelten Spielwelt), darunter alle Formen als Leiste und alle Lackierungen als Farbfelder.
   Gesperrtes zeigt ein Schloss; unter dem Mauszeiger steht in der Fußzeile, welches Abzeichen fehlt. */

/** Lage des Hangar-Felds im Overlay (960 x 640) und Vergrößerung der Schiffsvorschau. */
const HANGAR_BOX = { x: 470, y: 96, w: 462, h: 500, zoom: 5 };
/** Zwischenspeicher getönter Vorschaubilder: Schlüssel Sprite + Neigung + Farbe. */
const HANGAR_TINT = {};

/**
 * Getöntes Bild für die Vorschau im 2D-Overlay: multipliziert wie die Lackierung in PixiJS (gxImg tint)
 * und schneidet danach wieder auf die Form des Sprites zu. Arbeitet nur mit Zeichenbefehlen (kein getImageData).
 */
function hangarTint(img, key, tint) {
  if (!tint) return img;
  const k = key + tint;
  if (HANGAR_TINT[k]) return HANGAR_TINT[k];
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = tint;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(img, 0, 0);
  return (HANGAR_TINT[k] = c);
}

/** Kleines Pixel-Schloss für gesperrte Felder (Mitte x, y). */
function hangarLock(x, y, c) {
  ctx.fillStyle = c;
  ctx.fillRect(x - 4, y - 1, 9, 7); // Körper
  ctx.fillRect(x - 3, y - 6, 2, 5); // Bügel links
  ctx.fillRect(x + 2, y - 6, 2, 5); // Bügel rechts
  ctx.fillRect(x - 3, y - 7, 7, 2); // Bügel oben
  ctx.fillStyle = '#05080d';
  ctx.fillRect(x, y + 1, 1, 3); // Schlüsselloch
}

/** Zeichnet das Hangar-Feld mit beiden Piloten; markiert den Teil, den die Liste gerade gewählt hat. */
function drawHangar() {
  const B = HANGAR_BOX,
    cur = XMENU.cur,
    pilot = cur < HANGAR_ROWS * 2 ? (cur / HANGAR_ROWS) | 0 : -1, // -1 = "Zurück" gewählt
    part = cur % HANGAR_ROWS; // 0 Form, 1 Lackierung, 2 Startwaffe
  let tip = null; // Text für die Fußzeile (Feld unter dem Mauszeiger)
  // Deckender Grund, damit Planet und Spielwelt dahinter nicht durchscheinen
  hot(B.x, B.y, B.w, B.h);
  ctx.fillStyle = '#05080d';
  ctx.fillRect(B.x, B.y, B.w, B.h);
  ctx.strokeStyle = '#2a3646';
  ctx.lineWidth = 2;
  ctx.strokeRect(B.x + 1, B.y + 1, B.w - 2, B.h - 2);
  for (let i = 0; i < 2; i++) {
    const bx = B.x + 10 + i * 226,
      bw = 216,
      col = i ? '#ffb02e' : '#38e8ff',
      act = pilot == i,
      /** Wählt Zeile r dieses Piloten in der Liste (Maus auf der Bühne). */
      pick = r => () => {
        if (XMENU.cur != i * HANGAR_ROWS + r) sfx('uiMove');
        XMENU.cur = i * HANGAR_ROWS + r;
      };
    txt(i ? 'P2 · RABE' : 'P1 · WOLF', bx + bw / 2, B.y + 26, 8, act ? col : shade(col, -0.35));
    const by = drawHangarStage(i, bx, B.y + 40, bw, col);
    tip = drawHangarForms(i, bx, by + 14, col, act && part == 0, pick(0)) || tip;
    tip = drawHangarPaints(i, bx, by + 76, bw, col, act && part == 1, pick(1)) || tip;
  }
  // Fußzeile: Hinweis zum Feld unter der Maus, sonst eine kurze Bedienhilfe
  const fy = B.y + B.h - 26;
  ctx.fillStyle = '#0d141c';
  ctx.fillRect(B.x + 10, fy - 16, B.w - 20, 24);
  txt(tip || tr('Links/rechts wechselt · Gesperrtes zeigt beim Überfahren sein Abzeichen'), B.x + 18, fy, 12, tip ? '#c9d4e2' : '#6f8794', 'left', 500, B.w - 36);
}

/**
 * Bühne eines Piloten: dunkler Boden mit Gitter, Lichtkegel in der Pilotenfarbe, Landefeld und das Schiff
 * deckend in HANGAR_BOX.zoom-facher Größe mit Triebwerksflammen. Liefert die Unterkante der Bühne.
 */
function drawHangarStage(i, x, y, w, col) {
  const h = 200,
    cx = x + w / 2,
    padY = y + 168, // Mitte des Landefelds
    form = SHIP_FORMS[META.hangar.form[i]] || SHIP_FORMS[0],
    paint = PAINTS[META.hangar.paint[i]] || PAINTS[0],
    acc = paint.acc || col;
  const floor = ctx.createLinearGradient(0, y, 0, y + h);
  floor.addColorStop(0, '#0a1018');
  floor.addColorStop(1, '#101a24');
  ctx.fillStyle = floor;
  ctx.fillRect(x, y, w, h);
  const cone = ctx.createRadialGradient(cx, y + 110, 10, cx, y + 110, 110);
  cone.addColorStop(0, col + '30');
  cone.addColorStop(1, col + '00');
  ctx.fillStyle = cone;
  ctx.fillRect(x, y, w, h);
  // Bodengitter im unteren Drittel
  ctx.fillStyle = '#ffffff0a';
  for (let gx = 0; gx < w; gx += 18) ctx.fillRect(x + gx, y + 150, 1, 50);
  for (let gy = 150; gy < h; gy += 12) ctx.fillRect(x, y + gy, w, 1);
  // Landefeld und Schatten des Schiffs
  ctx.strokeStyle = col + '55';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, padY, 64, 14, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#00000059';
  ctx.beginPath();
  ctx.ellipse(cx, padY, 40, 8, 0, 0, TAU);
  ctx.fill();
  // Schiff: schwebt leicht und legt sich ab und zu sanft in die Kurve (Neigungs-Frame 1..3)
  const frames = shipSprites(i, form.id),
    bank = Math.sin(tt * 0.7 + i * 2),
    f = clamp(Math.round(2 + bank * 0.8), 1, 3),
    s = frames[f],
    Z = HANGAR_BOX.zoom,
    hover = Math.round(Math.sin(tt * 2 + i) * 3),
    top = y + 52 + hover,
    eng = shipEngines(i, form.id);
  // Triebwerksflammen unter dem Schiff (in Spielpixeln des Sprites, also mit Z vergrößert)
  for (const ox of eng.xs) {
    const fx = cx + ox * Z,
      fy = top + (s.h / 2 + eng.y - 1) * Z,
      len = 34 + Math.random() * 10, // ragt wie im Spiel ein paar Spielpixel unter dem Rumpf hervor
      fl = ctx.createLinearGradient(0, fy, 0, fy + len);
    fl.addColorStop(0, '#ffffff');
    fl.addColorStop(0.3, acc);
    fl.addColorStop(1, acc + '00');
    ctx.fillStyle = fl;
    ctx.fillRect(fx, fy, Z, len);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(hangarTint(s.img, form.id + i + f, paint.tint), cx - (s.w * Z) / 2, top, s.w * Z, s.h * Z);
  txt(form.n.toUpperCase(), cx, y + h - 8, 8, '#e8f1f4');
  return y + h;
}

/** Leiste aller Schiffsformen eines Piloten (gesperrte dunkel mit Schloss). Liefert den Hinweis unter der Maus. */
function drawHangarForms(i, x, y, col, active, pick) {
  let tip = null;
  txt('FORM', x + 4, y + 4, 8, active ? col : '#5d7584', 'left');
  y += 12;
  SHIP_FORMS.forEach((f, j) => {
    const sx = x + 4 + j * 30,
      open = formOpen(j),
      on = (META.hangar.form[i] || 0) == j,
      s = shipSprites(i, f.id)[2];
    ctx.fillStyle = on ? '#1a2a38' : '#0b1118';
    ctx.fillRect(sx, y, 28, 32);
    ctx.imageSmoothingEnabled = false;
    // Gesperrt: nur der dunkle Umriss der Form, darüber ein Schloss
    ctx.drawImage(open ? s.img : hangarTint(s.img, 'lock' + f.id + i, '#2a3440'), sx + 5, y + 6, 18, 20);
    if (!open) hangarLock(sx + 14, y + 18, '#6f8794');
    if (on) {
      ctx.strokeStyle = active ? col : '#93a8b2';
      ctx.strokeRect(sx + 0.5, y + 0.5, 27, 31);
    }
    hot(sx, y, 28, 32, {
      hover: pick,
      click: () => {
        pick();
        if (!open) return sfx('back');
        META.hangar.form[i] = j;
        metaSave();
        sfx('tick');
      }
    });
    if (mouseIn(sx, y, 28, 32)) tip = hangarTip(f.n, f.need, open);
  });
  return tip;
}

/** Farbfelder aller Lackierungen (6 je Reihe): oben Rumpffarbe, unten Schattenseite und Triebwerksfarbe. */
function drawHangarPaints(i, x, y, w, col, active, pick) {
  let tip = null;
  const sel = META.hangar.paint[i];
  txt('LACKIERUNG', x + 4, y, 8, active ? col : '#5d7584', 'left');
  txt(PAINTS[sel].n, x + w - 4, y, 12, '#c9d4e2', 'right', 600);
  y += 8;
  PAINTS.forEach((p, j) => {
    const sx = x + 4 + (j % 6) * 35,
      sy = y + ((j / 6) | 0) * 30,
      open = paintOpen(j),
      on = sel == j;
    // Werksfarbe zeigt den ungetönten Rumpf des Piloten
    ctx.fillStyle = open ? p.tint || (i ? '#d5c2ab' : '#c9d4e2') : '#151b22';
    ctx.fillRect(sx + 2, sy + 2, 29, 24);
    if (open) {
      ctx.fillStyle = '#00000055';
      ctx.fillRect(sx + 2, sy + 16, 29, 10);
      ctx.fillStyle = p.acc || col;
      ctx.fillRect(sx + 22, sy + 18, 6, 5);
    } else hangarLock(sx + 16, sy + 15, '#4a5a68');
    if (on) {
      ctx.strokeStyle = active ? col : '#e8f1f4';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, 31, 26);
      ctx.lineWidth = 1;
    }
    hot(sx, sy, 33, 28, {
      hover: pick,
      click: () => {
        pick();
        if (!open) return sfx('back');
        META.hangar.paint[i] = j;
        metaSave();
        sfx('tick');
      }
    });
    if (mouseIn(sx, sy, 33, 28)) tip = hangarTip(p.n, p.need, open);
  });
  return tip;
}

/** Hinweis zu einer Form oder Lackierung: Name, bei Gesperrtem dazu Abzeichen und Aufgabe. */
function hangarTip(name, need, open) {
  const b = need && BADGES.find(e => e.id == need);
  if (open || !b) return tr(name) + (b ? ' · ' + tr('Abzeichen: ' + b.n) : '');
  return tr(name) + ' · ' + tr('Gesperrt') + ' · ' + tr('Abzeichen: ' + b.n) + ' – ' + tr(b.d);
}

/** Reiter der offenen Übersicht. */
function viewTabs() {
  if (XVIEW.kind == 'badges') return ['Abzeichen'];
  return [...Object.keys(HS_NAME), ...Object.keys(BONUS_GAMES)];
}
/** Übersicht zeichnen: Bestenliste mit Reitern (Läufe und Minispiele) oder Abzeichen mit Freischaltungen. */
function drawView() {
  if (XVIEW.kind == 'xeno') return drawXeno(); // Xenoarchiv (js/xeno.js)
  const px = W / 2 - 320,
    py = 60,
    pw = 640,
    ph = 520,
    close = () => {
      XVIEW = null;
      sfx('back');
    };
  ctx.fillStyle = 'rgba(0,0,0,.8)';
  ctx.fillRect(0, 0, W, H);
  hot(0, 0, W, H, { click: close });
  hot(px, py, pw, ph);
  panel(px, py, pw, ph, '#ffd25e55');
  const tabs = viewTabs(),
    tab = tabs[XVIEW.tab];
  if (XVIEW.kind == 'hs') {
    // Reiter-Zeile: Pfeile zum Blättern, Name des Reiters in der Mitte
    const name = HS_NAME[tab] || BONUS_GAMES[tab].name,
      turn = d => () => {
        XVIEW.tab = (XVIEW.tab + d + tabs.length) % tabs.length;
        sfx('tick');
      };
    txt('BESTENLISTE', W / 2, py + 34, 12, '#ffd25e');
    hot(px + 20, py + 46, 60, 34, { click: turn(-1) });
    hot(px + pw - 80, py + 46, 60, 34, { click: turn(1) });
    txt('◀', px + 50, py + 70, 12, '#c9d4e2');
    txt('▶', px + pw - 50, py + 70, 12, '#c9d4e2');
    txt(name.toUpperCase(), W / 2, py + 70, 12, '#e8f1f4');
    txt(XVIEW.tab + 1 + '/' + tabs.length, W / 2, py + 92, 8, '#6f8794');
    const list = HS_NAME[tab] ? META.hs[tab] : META.bonus[tab] || [];
    if (!list.length) txt('Noch keine Einträge', W / 2, py + 200, 14, '#93a8b2', undefined, 600);
    list.forEach((e, j) => {
      const y = py + 130 + j * 34,
        c = j == 0 ? '#ffd25e' : '#e8f1f4';
      txt(String(j + 1).padStart(2, '0'), px + 50, y, 12, j < 3 ? '#ffd25e' : '#6f8794', 'left');
      txt(e.n, px + 110, y, 12, c, 'left');
      txt(String(e.s), px + 360, y, 12, c, 'right');
      // Lauf: erreichter Sektor, Sieg, Continues · Minispiel: Medaille und Pilotenzahl
      const info = HS_NAME[tab]
        ? (e.w ? '★ ' : '') + tr('Sektor') + ' ' + e.lv + (e.c ? ' · ' + e.c + ' ' + tr('Continues') : '')
        : (e.m >= 0 ? tr(MEDAL[e.m].n) + ' · ' : '') + e.p + 'P' + (e.h ? ' ' + tr('Hart') : '');
      txt(info, px + 390, y, 13, '#93a8b2', 'left', 600);
      // Geflogener Weg über die Sternenkarte: ein Punkt je Sektor in dessen Farbe (ab v0.4.1)
      String(e.r || '')
        .split('')
        .forEach((k, q) => {
          ctx.fillStyle = (LV[+k] || LV[0]).rim;
          ctx.fillRect(px + 110 + q * 9, y + 5, 6, 4);
        });
      txt(e.d, px + pw - 40, y, 12, '#4a5a68', 'right', 500);
    });
    txt('Links/rechts wechselt die Liste · Esc schließt', W / 2, py + ph - 18, 12, '#6f8794', undefined, 500);
    return;
  }
  // Abzeichen: zwei Spalten, erreichte hell mit Datum, offene gedimmt mit Aufgabe
  txt('ABZEICHEN ' + badgeCount() + '/' + BADGES.length, W / 2, py + 34, 12, '#ffd25e');
  const top = py + 56,
    viewH = ph - 90;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px + 8, top, pw - 16, viewH);
  ctx.clip();
  let y = top + 26 - XVIEW.scroll;
  BADGES.forEach((b, j) => {
    const got = META.badges[b.id],
      col = j % 2,
      yy = y + Math.floor(j / 2) * 56,
      x = px + 30 + col * 300,
      unl = [
        ...PAINTS.filter(p => p.need == b.id).map(p => p.n),
        ...Object.keys(START_WPN)
          .filter(w => START_WPN[w] == b.id)
          .map(w => WPN[w].n)
      ];
    txt(got ? '★' : '☆', x, yy, 16, got ? '#ffd25e' : '#4a5a68', 'left', 600);
    txt(b.n, x + 24, yy, 15, got ? '#ffe9a8' : '#93a8b2', 'left', 700, 260);
    txt(tr(b.d) + (unl.length ? ' → ' + unl.map(tr).join(', ') : ''), x + 24, yy + 20, 12, got ? '#c9d4e2' : '#6f8794', 'left', 500, 262);
  });
  ctx.restore();
  XVIEW.max = Math.max(0, Math.ceil(BADGES.length / 2) * 56 + 40 - viewH);
  txt('Hoch/runter oder Mausrad rollt · Esc schließt', W / 2, py + ph - 18, 12, '#6f8794', undefined, 500);
}

/* ---------- Pilot 2 steigt mitten im Lauf ein (lokal und online) ---------- */

/**
 * Pilot 2 kommt in einen laufenden Solo-Lauf dazu: mit drei Leben, eine Kanonenstufe unter Pilot 1
 * und einer Bombe. Ab jetzt zählt der Lauf für die Koop-Bestenliste.
 */
function joinPilot2(h) {
  if (!G || G.n != 1) return;
  const p0 = G.players[0],
    p = mkP(1, 2);
  metaPilot(p, h);
  p.power = Math.max(1, p0.power - 1);
  p.bombs = 1;
  p.x = clamp(p0.x + 60, 40, W - 40);
  p.y = H - 90;
  p.inv = 3;
  G.n = 2;
  G.diff = 'duo'; // aus einem Solo-Lauf wird Koop Normal (js/diff.js); Hart nur, wenn zu zweit gestartet
  G.players.push(p);
  if (G.shop) {
    // Beim Händler bekommt der Neue eine eigene Spalte
    G.shop.cur.push(0);
    G.shop.ready.push(false);
    G.shop.paid.push(0);
  }
  note('Pilot 2 steigt ein', '#ffb02e');
  sfx('respawn');
}
/** Lokal: drückt Pilot 2 im Solo-Lauf Feuer, fliegt er mit (nicht in Flugschule und Bonus-Arcade). */
function dropInCheck() {
  if (NET || G.n != 1 || G.mode == 'school' || G.mode == 'arcade') return;
  if (IN[1].pf || (PADS[1] && PADS[1].pf)) joinPilot2();
}
