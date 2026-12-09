/* Biostorm · Händler Quoll zwischen den Sektoren */
/* ---------- Händler ---------- */
const ITEMS = [
  { id: 'power', n: 'Plasmakanone', d: 'Mehr und breitere Hauptschüsse', cost: [150, 300, 500, 800] },
  { id: 'side', n: 'Flankenwerfer', d: 'Feuert zu beiden Seiten', cost: [200, 450] },
  { id: 'rear', n: 'Heckstachel', d: 'Feuert nach hinten', cost: [180] },
  { id: 'homing', n: 'Suchsporen', d: 'Zielsuchende Raketen', cost: [300, 600] },
  { id: 'drone', n: 'Begleitdrohne', d: 'Kreist um dich, feuert mit', cost: [350, 700] },
  { id: 'speed', n: 'Triebwerk', d: 'Schneller manövrieren', cost: [150, 300] },
  { id: 'energy', n: 'Schild laden', d: 'Energie auf 100', cost: [80] },
  { id: 'life', n: 'Ersatzschiff', d: '+1 Leben, holt dich zurück', cost: [600] },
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
      if (c.pf || c.pu || c.pd) {
        S.ready[i] = false;
        sfx('tick');
      }
      return;
    }
    if (c.pu) {
      S.cur[i] = (S.cur[i] + ITEMS.length - 1) % ITEMS.length;
      sfx('tick');
    }
    if (c.pd) {
      S.cur[i] = (S.cur[i] + 1) % ITEMS.length;
      sfx('tick');
    }
    if (c.pf) {
      const it = ITEMS[S.cur[i]];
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
  });
  if (S.ready.every(Boolean)) startLevel();
}
