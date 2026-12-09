/* Biostorm · Händler Quoll zwischen den Sektoren */
/* ---------- Händler ---------- */
/**
 * Angebote des Händlers. cost = Preise je Stufe.
 * Preise etwa verdoppelt und Zusatzwaffen schwächer (Phil, 2026-12-09: Upgrades waren zu mächtig und zu billig).
 * Schadenswerte der Zusatzwaffen stehen in fireP() und updPlayers() (js/player.js).
 */
const ITEMS = [
  { id: 'power', n: 'Plasmakanone', d: 'Mehr und breitere Hauptschüsse', cost: [300, 650, 1100, 1700] },
  { id: 'side', n: 'Flankenwerfer', d: 'Feuert zu beiden Seiten', cost: [450, 950] },
  { id: 'rear', n: 'Heckstachel', d: 'Feuert nach hinten', cost: [400] },
  { id: 'homing', n: 'Suchsporen', d: 'Zielsuchende Raketen', cost: [700, 1400] },
  { id: 'drone', n: 'Begleitdrohne', d: 'Kreist um dich, feuert mit', cost: [800, 1600] },
  { id: 'speed', n: 'Triebwerk', d: 'Schneller manövrieren', cost: [300, 650] },
  { id: 'bombs', n: 'Pulsbombe', d: '+1 Bombe, löscht alle Gegnerschüsse', cost: [250] },
  { id: 'energy', n: 'Schild laden', d: 'Energie auf 100', cost: [150] },
  { id: 'life', n: 'Ersatzschiff', d: '+1 Leben, holt dich zurück', cost: [1200] },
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
/** Preis eines Angebots, steigt mit jedem Kauf. */
function price(p, it) {
  if (!it.cost) return null;
  if (it.id == 'energy' || it.id == 'life') return it.cost[0];
  // Bomben lassen sich bis BOMB_MAX nachkaufen
  if (it.id == 'bombs') return p.bombs < BOMB_MAX ? it.cost[0] : null;
  const l = p[it.id] - (it.id == 'power' ? 1 : 0);
  return l < it.cost.length ? it.cost[l] : null;
}
/** Öffnet den Händler zwischen zwei Sektoren. */
function openShop() {
  state = 'shop';
  G.level++;
  G.shop = {
    cur: G.players.map(() => 0),
    ready: G.players.map(() => false),
    msg: pick(HELLO),
    mc: '#e8f1f4'
  };
  setSong('shop');
  sfx('shopOpen');
}
/** Händler bedienen: jeder Pilot wählt selbst, alle zahlen aus der gemeinsamen Kasse. Weiter, wenn alle bereit sind. */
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
/** Pilot i bestätigt sein gewähltes Angebot: kaufen oder bei "Weiter" bereit melden. */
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
    no = m => {
      S.msg = m;
      S.mc = p.c;
      sfx('no');
    };
  if (cost == null) return no('Mehr geht nicht. Das Ding ist schon am Anschlag.');
  if (it.id == 'energy' && (p.out || p.energy >= 100))
    return no(p.out ? 'Erst ein Schiff kaufen, dann laden.' : 'Dein Schild ist schon voll.');
  if (G.cash < cost) return no('Zu wenig in der gemeinsamen Kasse.');
  G.cash -= cost;
  if (it.id == 'energy') p.energy = 100;
  else if (it.id == 'life') {
    p.lives++;
    if (p.out) {
      p.out = false;
      p.energy = 100;
    }
  } else p[it.id]++;
  S.msg = pick(THX);
  S.mc = p.c;
  sfx('buy');
}
/**
 * Maus im Händler: Pilot i zeigt auf Angebot j (buy = geklickt).
 * Der Online-Gast rechnet nicht selbst und schickt die Aktion an den Gastgeber.
 */
function shopMouse(i, j, buy) {
  if (NET && NET.on && NET.role == 'guest') {
    if (G.shop.cur[i] != j || buy) NET.conn.send(JSON.stringify({ t: 'shop', j, b: buy ? 1 : 0 }));
    return;
  }
  if (state != 'shop' || paused) return;
  shopMove(i, j);
  if (buy) shopConfirm(i); // sind danach alle bereit, startet updShop() den nächsten Sektor
}
/** Welche Händler-Spalte darf die Maus bedienen? Lokal alle, online nur die eigene. */
function shopMouseOk(i) {
  if (!NET || !NET.on) return true;
  return i == (NET.role == 'host' ? 0 : 1);
}
