/* Biostorm · Händler Quoll zwischen den Sektoren */
/* ---------- Händler ---------- */
/**
 * Angebote des Händlers. cost = Preise je Stufe, grp: wpn Hauptwaffe, ship Schiff, mod Modul (belegt einen
 * der MOD_SLOTS Steckplätze und lässt sich für die Hälfte zurückverkaufen), sup Vorrat.
 * Preise etwa verdoppelt und Zusatzwaffen schwächer (Phil, 2026-12-09: Upgrades waren zu mächtig und zu billig),
 * in v0.3.13 nochmals rund 50 % teurer (Phil: man wird durch Händler und Upgrades zu schnell zu stark).
 * Schadenswerte stehen in js/weapons.js (Hauptwaffen, Module) und updPlayers() (Suchsporen, js/player.js).
 */
const ITEMS = [
  { id: 'wpn', grp: 'wpn', n: 'Hauptwaffe', d: 'Hauptwaffe wechseln. Erster Wechsel kostet, danach frei', cost: [300] },
  { id: 'power', grp: 'ship', n: 'Kanone', d: 'Hauptwaffe eine Stufe stärker', cost: [450, 1000, 1700, 2600] },
  { id: 'side', grp: 'mod', n: 'Flankenwerfer', d: 'Feuert zu beiden Seiten', cost: [700, 1400] },
  { id: 'rear', grp: 'mod', n: 'Heckstachel', d: 'Feuert nach hinten', cost: [600] },
  { id: 'homing', grp: 'mod', n: 'Suchsporen', d: 'Zielsuchende Raketen', cost: [1000, 2000] },
  { id: 'drone', grp: 'mod', n: 'Begleitdrohne', d: 'Kreist um dich, feuert mit', cost: [1200, 2400] },
  { id: 'regen', grp: 'mod', n: 'Schildgenerator', d: 'Lädt den Schild, wenn du 3 s nicht getroffen wirst', cost: [1300] },
  { id: 'magnet', grp: 'mod', n: 'Magnet', d: 'Zieht Credits und Kapseln aus doppelter Entfernung an', cost: [500] },
  { id: 'refl', grp: 'mod', n: 'Reflektor', d: 'Wirft alle 5 s eine Gegnerkugel zurück', cost: [1500] },
  { id: 'speed', grp: 'ship', n: 'Triebwerk', d: 'Schneller manövrieren', cost: [450, 950] },
  { id: 'bombs', grp: 'sup', n: 'Pulsbombe', d: '+1 Bombe, löscht alle Gegnerschüsse', cost: [350] },
  { id: 'energy', grp: 'sup', n: 'Schild laden', d: 'Energie auf 100', cost: [250] },
  { id: 'life', grp: 'sup', n: 'Ersatzschiff', d: '+1 Leben, holt dich zurück', cost: [1800] },
  { id: 'go', n: 'Weiter', d: 'Bereit für den nächsten Sektor' }
];
/** Sprüche des Händlers Quoll beim Betreten und nach einem Kauf. */
const HELLO = [
  'Willkommen, Piloten! Alles frisch aus dem Schwarm geerntet.',
  'Credits her, Waffen hin. So einfach ist Handel.',
  'Die Suchsporen beißen nicht. Meistens.',
  'Ihr riecht nach Sieg. Und nach Schleim.'
];
const THX = [
  'Gute Wahl!',
  'Damit wird es laut da draußen.',
  'Pfleglich behandeln, bitte.',
  'Ausgezeichnet. Wer ist der Nächste?'
];
/** Gekaufte Stufe eines Angebots mit mehreren Stufen (die Kanone beginnt bei Stufe 1). */
const itemLevel = (p, it) => p[it.id] - (it.id == 'power' ? 1 : 0);
/** Preis nach Medaillen-Rabatt der letzten Sektor-Wertung (js/weapons.js), auf 10 gerundet. */
const discounted = c => Math.round((c * diffK('price') * (1 - (G.disc || 0))) / 10) * 10; // × Stufe (js/diff.js)
/** Preis eines Angebots für Pilot p (null = ausverkauft), steigt mit jeder Stufe. */
function price(p, it) {
  if (!it.cost) return null;
  // Waffenwechsel: der erste je Händlerbesuch kostet, jeder weitere ist frei (zum Durchschalten)
  if (it.id == 'wpn') return G.shop && G.shop.paid[p.i] ? 0 : discounted(it.cost[0]);
  if (it.id == 'energy' || it.id == 'life') return discounted(it.cost[0]);
  // Bomben lassen sich bis BOMB_MAX nachkaufen
  if (it.id == 'bombs') return p.bombs < BOMB_MAX ? discounted(it.cost[0]) : null;
  const l = itemLevel(p, it);
  return l < it.cost.length ? discounted(it.cost[l]) : null;
}
/** Rückkaufpreis eines Moduls: die Hälfte der Listenpreise aller gekauften Stufen (ohne Rabatt). */
function sellValue(p, it) {
  if (it.grp != 'mod' || !(p[it.id] > 0)) return 0;
  return Math.floor(it.cost.slice(0, p[it.id]).reduce((a, b) => a + b, 0) / 2);
}
/** Öffnet den Händler zwischen zwei Sektoren. */
function openShop() {
  state = 'shop';
  G.level++;
  G.shop = {
    cur: G.players.map(() => 0),
    ready: G.players.map(() => false),
    paid: G.players.map(() => 0), // Waffenwechsel in diesem Besuch schon bezahlt?
    msg: pick(HELLO),
    mc: '#e8f1f4'
  };
  setSong('shop');
  sfx('shopOpen');
  saveRun(); // Speicherstand vor dem nächsten Sektor (js/meta.js)
}
/**
 * Händler bedienen: jeder Pilot wählt selbst, alle zahlen aus der gemeinsamen Kasse.
 * Feuer kauft, Bombe verkauft ein Modul. Weiter, wenn alle bereit sind.
 */
function updShop() {
  const S = G.shop;
  G.players.forEach((p, i) => {
    const c = IN[i];
    if (S.ready[i]) {
      // Bereit gemeldet: jede Taste nimmt das zurück
      if (c.pf || c.pu || c.pd) shopUnready(i);
      return;
    }
    if (c.pu) shopMove(i, (S.cur[i] + ITEMS.length - 1) % ITEMS.length);
    if (c.pd) shopMove(i, (S.cur[i] + 1) % ITEMS.length);
    if (c.pf) shopConfirm(i);
    else if (c.pb) shopSell(i);
  });
  if (S.ready.every(Boolean)) startLevel();
}
/** Pilot i nimmt seine Bereitschaft zurück und kann weiter einkaufen. */
function shopUnready(i) {
  G.shop.ready[i] = false;
  sfx('tick');
}
/** Setzt die Auswahl von Pilot i auf Angebot j (nicht, solange er bereit ist). */
function shopMove(i, j) {
  const S = G.shop;
  if (S.ready[i] || S.cur[i] == j) return;
  S.cur[i] = j;
  sfx('tick');
}
/** Händler antwortet Pilot p mit Spruch m in dessen Farbe; bad = Ablehnung mit Fehlerton. */
function shopSay(p, m, bad) {
  G.shop.msg = m;
  G.shop.mc = p.c;
  sfx(bad ? 'no' : 'buy');
}
/** Pilot i bestätigt sein gewähltes Angebot: kaufen, Waffe wechseln oder bei "Weiter" bereit melden. */
function shopConfirm(i) {
  const S = G.shop,
    p = G.players[i],
    it = ITEMS[S.cur[i]];
  if (S.ready[i]) return shopUnready(i);
  if (it.id == 'go') {
    S.ready[i] = true;
    sfx('ready');
    return;
  }
  const cost = price(p, it),
    no = m => shopSay(p, m, true);
  if (cost == null) return no('Mehr geht nicht. Das Ding ist schon am Anschlag.');
  if (it.id == 'energy' && (p.out || p.energy >= 100))
    return no(p.out ? 'Erst ein Schiff kaufen, dann laden.' : 'Dein Schild ist schon voll.');
  // Ein neues Modul braucht einen freien Steckplatz, Stufen eines vorhandenen nicht
  if (it.grp == 'mod' && !p[it.id] && modSlots(p) >= MOD_SLOTS)
    return no('Alle Steckplätze belegt. Verkauf mir erst ein Modul (Bombe).');
  if (G.cash < cost) return no('Zu wenig in der gemeinsamen Kasse.');
  G.cash -= cost;
  if (it.id == 'wpn') {
    S.paid[i] = 1;
    p.wpn = nextWpn(p.wpn);
    return shopSay(p, WPN[p.wpn].n + ': ' + WPN[p.wpn].d + '.');
  }
  if (it.id == 'energy') p.energy = 100;
  else if (it.id == 'life') {
    p.lives++;
    diffShareGain(p); // Koop Hart: das Ersatzschiff gilt für den gemeinsamen Vorrat (js/diff.js)
    if (p.out) {
      p.out = false;
      p.energy = 100;
    }
  } else p[it.id]++;
  shopSay(p, pick(THX));
}
/** Pilot i verkauft das gewählte Modul für die Hälfte zurück und gibt damit den Steckplatz frei. */
function shopSell(i) {
  const S = G.shop,
    p = G.players[i],
    it = ITEMS[S.cur[i]],
    v = sellValue(p, it);
  if (S.ready[i]) return;
  if (!v) return shopSay(p, it.grp == 'mod' ? 'Das hast du gar nicht eingebaut.' : 'Kaufe ich nicht zurück. Nur Module.', true);
  p[it.id] = 0;
  G.cash += v;
  shopSay(p, 'Abgekauft für ' + v + ' Credits.');
  sfx('coin');
}
/**
 * Maus im Händler: Pilot i zeigt auf Angebot j (buy = geklickt, sell = Verkaufen geklickt).
 * Der Online-Gast rechnet nicht selbst und schickt die Aktion an den Gastgeber.
 */
function shopMouse(i, j, buy, sell) {
  if (NET && NET.on && NET.role == 'guest') {
    if (G.shop.cur[i] != j || buy || sell)
      NET.conn.send(JSON.stringify({ t: 'shop', j, b: buy ? 1 : 0, s: sell ? 1 : 0 }));
    return;
  }
  if (state != 'shop' || paused) return;
  shopMove(i, j);
  if (buy) shopConfirm(i); // sind danach alle bereit, startet updShop() den nächsten Sektor
  if (sell) shopSell(i);
}
/** Welche Händler-Spalte darf die Maus bedienen? Lokal alle, online nur die eigene. */
function shopMouseOk(i) {
  if (!NET || !NET.on) return true;
  return i == (NET.role == 'host' ? 0 : 1);
}
