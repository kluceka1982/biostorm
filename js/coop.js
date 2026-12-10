/* Biostorm · Koop-Züge der Mini-Bosse (ab v0.4.15, Phil 2026-12-10).
   Jeder der acht Mini-Bosse hat zu zweit einen Weg, der Zusammenspiel braucht und ihn deutlich schneller
   oder länger verwundbar macht. Der alte Weg (Zeitfenster, Haken abschießen, Ladeschuss …) bleibt offen,
   nur langsamer. Allein gibt es je einen Ersatz, damit jeder Mini-Boss solo schaffbar bleibt.
   Keine Text-Hinweise: Leuchten, Lichtfäden, Blitze und Klänge zeigen, was zu tun ist.

   - Brutmutter   Zangengriff: beide Brutsäcke an den Flanken kurz nacheinander treffen (zu zweit von beiden
                  Piloten) → Maul weit auf, länger offen und doppelt empfindlich.
   - Leitrochen   Blitzableiter: Gleitet er über das Energieband zwischen den Schiffen, schlägt ein Blitz ein,
                  er bäumt sich auf und zeigt länger den Bauch.
   - Gletscherkrabbe  Köder und Schütze: Zu zweit packt sie den Piloten unter sich mit der Schere statt
                  zuzuschlagen; der Panzer klafft dabei weit offen, der Partner hat freie Bahn.
   - Feuerwalze   Bremsklötze: Beide Räder an den Enden glühend schießen blockiert sie mitten im Rollen
                  (ohne Feuersäule). Allein reicht ein Rad mit mehr Treffern, sie steht dann kürzer.
   - Panzerzug    Stauchen: Lok und Schlusswagen kurz nacheinander treffen (zu zweit von beiden) → der Zug
                  staucht sich, steht und die Kupplungen glühen weiß (mehr Schaden). Allein mit längerem Fenster.
   - Abschleppkreuzer  Tauziehen: Hängt ein Pilot am Haken und der Partner fliegt dicht an ihn heran, stemmen
                  sich beide gegen die Kette, bis die Winde überhitzt; der Kreuzer liegt lange lahm.
   - Ereigniswächter  Füttern und Zustechen: Sein Fangfeld deckt nur die Hälfte (links oder rechts) zum
                  "Fütterer" (wer gerade am meisten hineinschießt). Schüsse durch die andere Hälfte treffen die
                  Hülle direkt: Ein Pilot füttert, der andere sticht von der anderen Seite zu.
   - Säurespeier  Würgen: Sind beim Einatmen beide Schiffe dicht vor dem Maul, verschluckt er sich und bleibt
                  lange offen; danach speit er einen breiteren Fächer. Allein löst ein Ladeschuss das Würgen aus.

   Anbindung: kleine Haken in js/sector.js (sectorUpdEnemy, sectorHit, sectorKill, updTrain), Zeichnen über SEC_EXT.above,
   js/void.js (Fangfeld des Wächters) und js/main.js (Schadensfaktor e.dmgK). Der Zustand liegt in den Gegnern
   und in G.train, geht also mit dem Snapshot an den Gast. Abzeichen 'mini_duo' und 'mini_all' (js/meta.js). */

/* ---------- Werte ---------- */

/**
 * Stellschrauben je Mini-Boss. win = Zeitfenster (s) für zwei Treffer nacheinander (zu zweit bzw. solo),
 * open = so lange bleibt er nach dem Koop-Zug verwundbar, dmg = Schadensfaktor in dieser Zeit,
 * openSolo = Öffnung beim Solo-Ersatz (ohne Schadensfaktor), rest = Pause der Brutsäcke nach dem Aufreißen.
 */
const COOP_MINI = {
  mother: { win: 1, open: 2.6, dmg: 1.2, openSolo: 1.8, rest: 3, sacX: 28 },
  manta: { reach: 90, open: 2.6, dmg: 1.2, cd: 3 },
  crab: { reachX: 70, grip: 3.2, dmg: 1.6 },
  roller: { wheelX: 24, heatDuo: 4, heatSolo: 9, cool: 2.5, openDuo: 3.2, openSolo: 1.6, dmg: 1.2 },
  train: { win: 1, winSolo: 1.8, hold: 3.2, holdSolo: 1.6, dmg: 1.4, dmgSolo: 1.5 },
  tow: { strain: 1.1, stun: 6.5, dmg: 1.2 },
  warden: { turn: 2.5, feedFade: 0.6, gap: 6, back: 0.8 },
  maw: { near: 120, choke: 3.5, dmg: 1.2, fan: 7 }
};
/**
 * Zu zweit (Phil 2026-12-10, v0.4.30): Mini-Bosse haben COOP_HP-mal so viel Energie, und der alte Weg
 * (normales Öffnen, Haken abschießen, Ladeschuss …) richtet nur COOP_OLD des Schadens an. So entscheidet der
 * Koop-Zug den Kampf; ohne ihn bleibt er schaffbar, dauert aber deutlich länger. Allein gilt beides nicht.
 */
const COOP_HP = 3,
  COOP_OLD = 0.3;
/** Schadensfaktor außerhalb eines Koop-Zugs: zu zweit gedämpft, allein voll. */
const coopBase = () => (coopDuo() ? COOP_OLD : 1);
/** Die acht Mini-Bosse (Schlüssel wie in META.minico und COOP_MINI). */
const COOP_KINDS = Object.keys(COOP_MINI);

/* ---------- Kleine Helfer ---------- */

/** Fliegen gerade zwei lebende Piloten? Nur dann gelten die Koop-Regeln, sonst die Solo-Ersatzregeln. */
function coopDuo() {
  return G.players.length > 1 && G.players.every(alive);
}

/** Der andere Pilot zu p (oder null). */
const coopMate = p => G.players.find(q => q != p) || null;

/**
 * Paar-Treffer: Seite side (0/1) eines Ziels wurde von Pilot-Index by getroffen. Merkt sich die Zeit je Seite
 * in e.pair und gibt true zurück, sobald beide Seiten innerhalb von win Sekunden getroffen sind. Zu zweit
 * müssen die Treffer von beiden Piloten stammen (sonst schafft es einer mit breiter Streuung allein).
 */
function coopPairHit(e, side, by, win) {
  const P = e.pair || (e.pair = { t: [0, 0], o: [-1, -1] });
  P.t[side] = win;
  P.o[side] = by;
  if (P.t[1 - side] <= 0) return false;
  if (coopDuo() && P.o[0] == P.o[1]) return false;
  P.t[0] = P.t[1] = 0;
  return true;
}
/** Zeitfenster der Paar-Treffer herunterzählen. */
function coopPairTick(e, dt) {
  if (!e.pair) return;
  for (let j = 0; j < 2; j++) e.pair.t[j] = Math.max(0, e.pair.t[j] - dt);
}

/** Index des Schützen eines Spielerschusses (-1, falls unbekannt). */
const coopShooter = bl => (bl.o ? G.players.indexOf(bl.o) : -1);

/** Koop-Zug gelungen: zu zweit für die Abzeichen merken (Panzerzug: an allen Kupplungen). */
function coopMark(e) {
  if (!coopDuo()) return;
  if (e.k == 'train' || e.k == 'coupling') {
    if (G.train) G.train.coopUsed = 1;
  } else e.coopUsed = 1;
}

/* ---------- Pro Frame: Mini-Bosse (aus sectorUpdEnemy, vor deren eigener Bewegung) ---------- */

/** Koop-Teil eines Mini-Bosses. Gibt true zurück, wenn die normale Bewegung in diesem Bild ausfallen soll. */
function coopUpd(e, dt) {
  switch (e.k) {
    case 'mother':
      return coopUpdMother(e, dt);
    case 'manta':
      return coopUpdManta(e, dt);
    case 'crab':
      return coopUpdCrab(e, dt);
    case 'roller':
      return coopUpdRoller(e, dt);
    case 'train':
      if (e.brk > 0) e.brk -= dt; // Aufblitzen des getroffenen Bremslichts
      return false;
    case 'coupling':
      // Gestauchter Zug: Kupplungen pressen zusammen und nehmen mehr Schaden
      e.dmgK = G.train && G.train.squeeze > 0 ? G.train.sqK : coopBase();
      return false;
    case 'tow':
      if (e.over > 0) e.over -= dt;
      e.strain = Math.max(0, (e.strain || 0) - dt * 0.5);
      e.dmgK = e.over > 0 ? COOP_MINI.tow.dmg : coopBase();
      return false;
    case 'thook':
      return coopUpdHook(e, dt);
    case 'warden':
      return coopUpdWarden(e, dt);
    case 'maw':
      return coopUpdMaw(e, dt);
  }
  return false;
}

/** Brutmutter: Fenster der Brutsäcke, weit aufgerissenes Maul. */
function coopUpdMother(e, dt) {
  coopPairTick(e, dt);
  if (e.sacF) for (let j = 0; j < 2; j++) e.sacF[j] = Math.max(0, e.sacF[j] - dt);
  if (e.wide > 0) e.wide -= dt;
  if (e.sacRest > 0) e.sacRest -= dt;
  e.dmgK = e.wide > 0 && e.wideDuo ? COOP_MINI.mother.dmg : coopBase();
  return false;
}

/** Leitrochen: Berührt er das Energieband, schlägt ein Blitz ein und er bäumt sich lange auf. */
function coopUpdManta(e, dt) {
  const C = COOP_MINI.manta;
  e.zapCd = Math.max(0, (e.zapCd || 0) - dt);
  if (e.zap > 0) e.zap -= dt;
  if (e.wide > 0) e.wide -= dt;
  e.dmgK = e.wide > 0 ? C.dmg : coopBase();
  if (!G.link || e.rear > 0 || e.zapCd > 0 || e.t < 2) return false;
  const [a, b] = G.players;
  if (distToBand(e.x, e.y, a, b) > C.reach) return false;
  // Blitz vom Rochen ins Band: Bauch auf, länger als beim normalen Aufbäumen, kein Funkenring
  e.rear = e.wide = C.open;
  e.cyc = 0;
  e.zap = 0.45;
  e.zapCd = C.open + C.cd;
  sfx(sfxHas('thunder') ? 'thunder' : 'laser');
  pfxNet('burst', e.x, e.y + 10, 1, '#7ff0e0');
  coopMark(e);
  return false;
}

/** Gletscherkrabbe: zu zweit packt sie den Piloten unter sich, statt zuzuschlagen. */
function coopUpdCrab(e, dt) {
  const C = COOP_MINI.crab;
  if (e.ph == 'grip') {
    e.pt += dt;
    e.open = Math.max(0, e.open - dt);
    const p = G.players[e.grip];
    // Griff endet nach der Zeit, oder wenn der Gepackte fällt
    if (e.pt > C.grip || !p || !alive(p)) {
      e.ph = 'move';
      e.pt = 0;
      e.grip = -1;
      e.open = 0;
      e.dmgK = coopBase();
      sfx(sfxHas('thaw') ? 'thaw' : 'open');
    }
    return true; // während des Griffs steht sie still und schießt nicht
  }
  e.dmgK = coopBase();
  // Kurz bevor die Scheren zuschlagen: Liegt ein Pilot darunter (und fliegen zwei), wird gepackt
  if (e.ph != 'raise' || e.pt + dt <= 0.7 || !coopDuo()) return false;
  const p = G.players.find(q => alive(q) && Math.abs(q.x - e.x) < C.reachX && q.y > e.y);
  if (!p) return false;
  e.ph = 'grip';
  e.pt = 0;
  e.grip = G.players.indexOf(p);
  e.gx = p.x;
  e.gy = p.y;
  e.open = C.grip;
  e.dmgK = C.dmg;
  sfx(sfxHas('freeze') ? 'freeze' : 'crack');
  pfxNet('burst', p.x, p.y, 0.6, '#bfefff');
  coopMark(e);
  return true;
}

/** Feuerwalze: Hitze der Räder abklingen lassen; sind sie heiß genug, blockiert die Walze mitten im Rollen. */
function coopUpdRoller(e, dt) {
  const C = COOP_MINI.roller,
    h = e.heat || (e.heat = [0, 0]);
  for (let j = 0; j < 2; j++) h[j] = Math.max(0, h[j] - C.cool * dt);
  if (e.blk > 0) e.blk -= dt;
  e.dmgK = e.blk > 0 && e.blkDuo ? C.dmg : coopBase();
  if (e.ph != 'roll' || e.t < 2) return false;
  const duo = coopDuo(),
    both = h[0] >= C.heatDuo && h[1] >= C.heatDuo,
    one = !duo && Math.max(h[0], h[1]) >= C.heatSolo;
  if (!both && !one) return false;
  // Blockiert: sofort in die offene Phase ohne Feuersäule. Die Phase 'vent' dauert in updRoller 2,6 s;
  // pt wird so gesetzt, dass sie genau so lange dauert wie die Naht offen ist.
  const open = both ? C.openDuo : C.openSolo;
  e.ph = 'vent';
  e.pt = 2.6 - open;
  e.open = open;
  e.blk = open;
  e.blkDuo = both && duo;
  h[0] = h[1] = 0;
  sfx(sfxHas('scrape') ? 'scrape' : 'crack');
  pfxNet('burst', e.x, e.y + 10, 1, '#ffc24a');
  if (both) coopMark(e);
  return false;
}

/** Haken des Abschleppkreuzers: Hält der Partner den Gezogenen fest, steht der Haken und die Winde überhitzt. */
function coopUpdHook(e, dt) {
  e.tug = 0;
  if (e.st != 'pull' || !coopDuo()) return false;
  const p = G.players[e.cp],
    q = p && coopMate(p),
    t = G.en.find(o => o.k == 'tow' && o.tid == e.tid && !o.dead);
  if (!p || !q || !t || Math.hypot(p.x - q.x, p.y - q.y) > LINK_DIST) return false;
  e.tug = 1;
  t.strain = (t.strain || 0) + dt * 1.5; // in coopUpd('tow') klingt sie mit 0,5/s ab, netto +1/s
  if (t.strain < COOP_MINI.tow.strain) return true; // Haken steht, Kette spannt sich
  // Winde überhitzt: Haken reißt ab, der Kreuzer liegt lange lahm und nimmt mehr Schaden
  e.dead = 1;
  t.stun = t.over = COOP_MINI.tow.stun;
  t.strain = 0;
  sfx(sfxHas('overheat') ? 'overheat' : 'powerdown');
  pfxNet('burst', t.x, t.y + 20, 1, '#ff7a4a');
  coopMark(t);
  return true;
}

/**
 * Ereigniswächter: Fütterung abklingen lassen und das Fangfeld zur Seite des Fütterers schwenken.
 * e.face läuft von -1 (deckt die linke Hälfte) bis 1 (rechte Hälfte); um 0 deckt es noch beide.
 */
function coopUpdWarden(e, dt) {
  const C = COOP_MINI.warden,
    f = e.feed || (e.feed = [0, 0]);
  for (let j = 0; j < 2; j++) f[j] *= Math.exp(-C.feedFade * dt);
  const p = coopWardenFeeder(e),
    want = p ? (p.x < e.x ? -1 : 1) : 0;
  e.face = (e.face || 0) + clamp(want - (e.face || 0), -C.turn * dt, C.turn * dt);
  // Geschlossen treffen nur Schüsse durch die Lücke (Koop-Zug, Faktor back); offen ist der alte Weg (zu zweit gedämpft)
  e.dmgK = e.ph == 'open' ? coopBase() : C.back;
  return false;
}
/** Kommt ein Schuss durch die ungedeckte Hälfte des Fangfelds? (Die Mitte bleibt auf gap Pixel gedeckt.) */
const coopWardenGap = (e, b) => (b.x - e.x) * (e.face || 0) < -COOP_MINI.warden.gap * (1 + Math.abs(e.face || 0));
/** Pilot, zu dem sich das Fangfeld dreht: wer zuletzt am meisten hineingeschossen hat (sonst der nächste). */
function coopWardenFeeder(e) {
  const f = e.feed || [0, 0],
    live = G.players.filter(alive);
  if (!live.length) return null;
  if (live.length == 1) return live[0];
  const i = f[1] > f[0] + 0.5 ? 1 : f[0] > f[1] + 0.5 ? 0 : -1;
  return i >= 0 && alive(G.players[i]) ? G.players[i] : target(e.x, e.y);
}
/** Fängt das Feld diesen Schuss? Nur auf der Hälfte zum Fütterer. Gefangene zählen als Fütterung. */
function coopWardenCatches(e, b) {
  if (coopWardenGap(e, b)) return false;
  const i = coopShooter(b);
  if (i >= 0 && e.feed) e.feed[i] += 1;
  return true;
}

/** Säurespeier: Würgen zu zweit (beide dicht vor dem Maul beim Einatmen), danach breiterer Fächer. */
function coopUpdMaw(e, dt) {
  const C = COOP_MINI.maw;
  if (e.ph == 'choke') {
    e.t += dt;
    e.pt += dt;
    e.dmgK = C.dmg;
    if (e.pt > C.choke) {
      // Ausgewürgt: breiter Säurefächer (das Risiko, so dicht davor zu stehen)
      e.ph = 'spit';
      e.pt = 0;
      e.dmgK = coopBase();
      waveAim(e, 0.18, C.fan);
    }
    return true;
  }
  e.dmgK = coopBase();
  if (e.ph == 'suck' && coopDuo() && G.players.every(p => Math.hypot(p.x - e.x, p.y - (e.y + 20)) < C.near)) {
    coopChoke(e);
    coopMark(e);
    return true;
  }
  return false;
}
/** Säurespeier beginnt zu würgen: Maul bleibt offen, kein Sog. */
function coopChoke(e) {
  e.ph = 'choke';
  e.pt = 0;
  sfx(sfxHas('split') ? 'split' : 'crack');
  pfxNet('burst', e.x, e.y + 16, 0.8, '#9cff6a');
}

/* ---------- Treffer (aus sectorHit, vor den Panzerregeln) ---------- */

/**
 * Koop-Treffer an Mini-Bossen. Rückgabe: undefined = keine Meinung (normale Regeln gelten),
 * true = Schuss verbraucht (Abpraller oder hier verrechnet), false = Schaden zählt normal.
 */
function coopHit(e, bl) {
  switch (e.k) {
    case 'mother': {
      if (e.open > 0 || e.sacRest > 0) return undefined;
      const C = COOP_MINI.mother;
      // Nur die Flanken: die Mitte bleibt Panzer
      if (Math.abs(bl.x - e.x) < C.sacX * 0.45) return undefined;
      const side = bl.x < e.x ? 0 : 1;
      e.sacF = e.sacF || [0, 0];
      e.sacF[side] = 0.12;
      sfx('hit');
      pfxNet('hit', bl.x, bl.y);
      if (coopPairHit(e, side, coopShooter(bl), C.win)) {
        // Zu zweit weit und lange auf, allein nur so weit wie beim normalen Öffnen
        e.wideDuo = coopDuo();
        e.open = e.wide = e.wideDuo ? C.open : C.openSolo;
        e.sacRest = e.open + C.rest;
        sfx('open');
        pfxNet('burst', e.x, e.y + 10, 0.9, '#ff6a5a');
        coopMark(e);
      }
      return true;
    }
    case 'train': {
      const T = G.train;
      if (!T || (e.j != 0 && e.j != 3)) return undefined;
      // Lok (j 0) und Schlusswagen (j 3) tragen Bremslichter: beide kurz nacheinander treffen staucht den Zug
      const C = COOP_MINI.train,
        duo = coopDuo();
      clink(bl);
      e.brk = 0.15;
      if (T.squeeze > 0) return true;
      if (coopPairHit(T, e.j ? 1 : 0, coopShooter(bl), duo ? C.win : C.winSolo)) {
        T.squeeze = duo ? C.hold : C.holdSolo;
        T.sqK = duo ? C.dmg : C.dmgSolo;
        sfx(sfxHas('scrape') ? 'scrape' : 'crack');
        pfxNet('burst', T.x - 114, T.y, 1, '#ffffff');
        coopMark(e);
      }
      return true;
    }
    case 'roller': {
      if (e.open > 0) return undefined;
      const C = COOP_MINI.roller;
      if (Math.abs(bl.x - e.x) < C.wheelX) return undefined;
      // Rad getroffen: es glüht auf (Hitze), der Schuss prallt trotzdem ab
      const h = e.heat || (e.heat = [0, 0]);
      h[bl.x < e.x ? 0 : 1] += bl.d;
      clink(bl);
      return true;
    }
    case 'thook':
      // Gespannte Kette beim Tauziehen: Der Haken steckt fest und lässt sich nicht mehr abschießen
      if (!e.tug) return undefined;
      clink(bl);
      return true;
    case 'warden':
      // Schüsse von der ungeschützten Seite (am Fangfeld vorbei) treffen die Hülle auch geschlossen
      if (e.ph == 'open') return undefined;
      if (!coopWardenGap(e, bl)) return undefined;
      coopMark(e);
      return false;
    case 'maw':
      if (e.ph == 'choke') return false;
      // Allein: ein Ladeschuss in den offenen Rachen löst das Würgen aus
      if (e.ph == 'suck' && bl.k == 'C' && !coopDuo()) {
        coopChoke(e);
        return false;
      }
      return undefined;
  }
  return undefined;
}

/** Panzerzug: steht er gestaucht? Dann fährt er in diesem Bild nicht (aus updTrain). */
function coopTrainHold(T, dt) {
  coopPairTick(T, dt);
  if (!(T.squeeze > 0)) return false;
  T.squeeze -= dt;
  return true;
}

/* ---------- Abschuss (aus sectorKill) ---------- */

/** Letzter Teil eines Mini-Bosses fällt: Abzeichen, wenn sein Koop-Zug zu zweit gelungen ist. */
function coopMiniDown(e) {
  if (!e.mini || miniAlive()) return;
  const kind = e.k == 'coupling' ? 'train' : e.k,
    used = e.k == 'coupling' ? G.train && G.train.coopUsed : e.coopUsed;
  if (!used || !COOP_MINI[kind] || G.players.length < 2) return;
  badgeGet('mini_duo');
  if (!G || G.noRank) return;
  META.minico = META.minico || {};
  if (!META.minico[kind]) {
    META.minico[kind] = 1;
    metaSave();
  }
  if (COOP_KINDS.every(k => META.minico[k])) badgeGet('mini_all');
}

/* ---------- Spieler (nach updPlayers, über SEC_EXT.post) ---------- */

/** Von der Gletscherkrabbe gepackt: Schiff steckt fest, kann nicht feuern und ist so lange geschützt. */
function coopPost(p) {
  const i = G.players.indexOf(p),
    c = G.en.find(e => e.k == 'crab' && e.ph == 'grip' && e.grip == i && !e.dead);
  if (!c) return;
  p.x = c.gx;
  p.y = c.gy;
  p.cool = Math.max(p.cool, 0.05);
  p.inv = Math.max(p.inv, 0.1);
}

/* ---------- Zeichnen ---------- */

/**
 * Leuchtpunkt, der auch bei Grafik "Klassisch" sichtbar ist: fester Pixelkreis, bei "Modern" dazu ein Licht.
 * x, y, r in Spielpixeln, a = Deckkraft.
 */
function coopSpot(x, y, r, col, a) {
  gxCircle(x, y, r, col, Math.min(1, a));
  gxGlow(x, y, r * 2.4, col, a * 0.7);
}
/** Linie, die auch bei "Klassisch" sichtbar ist (bei "Modern" mit Licht). */
function coopLine(x0, y0, x1, y1, w, col, a) {
  gxLine(x0, y0, x1, y1, w, col, Math.min(1, a));
  gxGlowLine(x0, y0, x1, y1, w + 1, col, a * 0.6);
}

/** Über dem Sprite eines Mini-Bosses (aus coopAbove): Schwachstellen und Zustände. x, y in Spielpixeln. */
function coopDraw(e, x, y) {
  switch (e.k) {
    case 'mother': {
      if (e.open > 0 || e.sacRest > 0) return;
      // Zwei Brutsäcke pulsieren im Gleichtakt; ein getroffener leuchtet nach und zieht einen Lichtfaden zum anderen
      const dx = lx(COOP_MINI.mother.sacX),
        P = e.pair ? e.pair.t : [0, 0],
        F = e.sacF || [0, 0];
      for (let j = 0; j < 2; j++) {
        const sx = x + (j ? dx : -dx),
          lit = P[j] > 0 ? 0.35 : 0;
        coopSpot(sx, y + 3, 3, F[j] > 0 ? '#ffffff' : '#ff9a5a', 0.55 + lit + 0.2 * Math.sin(tt * 5));
      }
      if (P[0] > 0 || P[1] > 0) coopLine(x - dx, y + 3, x + dx, y + 3, 1, '#ffb08a', 0.35 + 0.4 * Math.max(P[0], P[1]));
      return;
    }
    case 'manta': {
      // Blitz ins Band: gezackte Linie zur Bandmitte
      if (!(e.zap > 0) || G.players.length < 2) return;
      const [a, b] = G.players,
        mx = lx((a.x + b.x) / 2),
        my = lx((a.y + b.y) / 2);
      coopBolt(x, y + 6, mx, my, '#bffcff', e.zap / 0.45);
      return;
    }
    case 'train':
      // Bremslichter an Lok und Schlusswagen
      if (e.j == 0 || e.j == 3) {
        const T = G.train || {},
          lit = T.pair && T.pair.t[e.j ? 1 : 0] > 0;
        coopSpot(x + (e.j ? -10 : 10), y + 4, 2, lit || e.brk > 0 ? '#ffffff' : '#ff3b30', lit ? 1 : 0.6 + 0.25 * Math.sin(tt * 6));
      }
      return;
    case 'coupling':
      if (G.train && G.train.squeeze > 0) coopSpot(x, y, 5, '#ffffff', 0.6 + 0.3 * Math.sin(tt * 18));
      return;
    case 'roller': {
      if (e.open > 0) return;
      // Räder glühen mit ihrer Hitze auf (je heißer, desto weißer)
      const h = e.heat || [0, 0],
        dx = lx(COOP_MINI.roller.wheelX + 12);
      for (let j = 0; j < 2; j++) {
        const k = clamp(h[j] / COOP_MINI.roller.heatDuo, 0, 1);
        coopSpot(x + (j ? dx : -dx), y, 3 + 2 * k, k > 0.95 ? '#fff4c8' : '#ff8a3a', 0.3 + 0.7 * k);
      }
      return;
    }
    case 'tow':
      if (e.over > 0 && ((tt * 12) | 0) % 2) coopSpot(x, y + 6, 6, '#ff7a4a', 0.7);
      return;
    case 'thook': {
      // Gespannte Kette glüht mit der Last: rot bis weiß kurz vor dem Überhitzen
      if (!e.tug) return;
      const t = G.en.find(o => o.k == 'tow' && o.tid == e.tid && !o.dead),
        k = t ? clamp((t.strain || 0) / COOP_MINI.tow.strain, 0, 1) : 0;
      coopSpot(x, y, 3 + 3 * k, k > 0.7 ? '#fff4c8' : '#ff7a4a', 0.5 + 0.5 * k);
      if (t) coopLine(lx(t.x), lx(t.y) + 15, x, y - 7, 1, '#ff7a4a', 0.4 + 0.6 * k);
      return;
    }
    case 'warden': {
      if (e.ph == 'open') return;
      // Fangfeld nur auf der Hälfte zum Fütterer: heller Halbbogen (je entschiedener, desto heller)
      const r = lx(WARDEN_CATCH),
        f = e.face || 0,
        s = f < 0 ? -1 : 1;
      for (let j = 0; j <= 12; j++) {
        const a = (s > 0 ? -Math.PI / 2 : Math.PI / 2) + (Math.PI * j) / 12; // Halbkreis auf Seite s
        gxRect(snap(x + Math.cos(a) * r) - 1, snap(y + Math.sin(a) * r) - 1, 2, 2, '#e8dcff', 0.4 + 0.6 * Math.abs(f));
      }
      // Offene Hälfte: schwacher Lichtpunkt an der Hülle, wo Schüsse durchkommen
      coopSpot(x - s * 10, y + 8, 2, '#ffffff', (0.4 + 0.2 * Math.sin(tt * 6)) * Math.abs(f));
      return;
    }
    case 'maw':
      if (e.ph == 'choke') coopSpot(x + Math.sin(tt * 40) * 1.5, y + 6, 7, '#e8ff6a', 0.8);
      return;
  }
}

/** Gezackter Blitz von (x0, y0) nach (x1, y1) in Spielpixeln, a = Deckkraft. */
function coopBolt(x0, y0, x1, y1, col, a) {
  let px = x0,
    py = y0;
  const n = 7;
  for (let j = 1; j <= n; j++) {
    const k = j / n,
      nx = x0 + (x1 - x0) * k + (j < n ? R(-5, 5) : 0),
      ny = y0 + (y1 - y0) * k + (j < n ? R(-3, 3) : 0);
    coopLine(px, py, nx, ny, 1, col, a);
    px = nx;
    py = ny;
  }
}

/**
 * Über allem: Schwachstellen und Zustände der Mini-Bosse (über den Sprites, damit die festen Pixelpunkte auch bei
 * "Klassisch" sichtbar sind), dazu der Eisgriff der Gletscherkrabbe (Eisstrang zur Schere, Eisschale ums Schiff).
 */
function coopAbove() {
  for (const e of G.en) if (!e.dead && !e.hid && (e.mini || e.k == 'train' || e.k == 'thook')) coopDraw(e, lx(e.x), lx(e.y));
  for (const c of G.en) {
    if (c.k != 'crab' || c.ph != 'grip' || c.dead) continue;
    const p = G.players[c.grip];
    if (!p) continue;
    const x = lx(p.x),
      y = lx(p.y);
    coopLine(lx(c.x), lx(c.y) + 12, x, y - 6, 2, '#bfefff', 0.8);
    gxRing(x, y, 11, 11, '#e8f8ff', 0.7);
    gxGlow(x, y, 14, '#bfefff', 0.35);
  }
}

/* ---------- Anbindung ---------- */

SEC_EXT.push({
  post: coopPost,
  above: coopAbove
});
