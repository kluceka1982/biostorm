/* Biostorm · Koop-Züge der Mini-Bosse (ab v0.4.15, Phil 2026-12-10).
   Jeder der zwölf Mini-Bosse hat zu zweit einen Weg, der Zusammenspiel braucht und ihn deutlich schneller
   oder länger verwundbar macht. Der alte Weg (Zeitfenster, Haken abschießen, Ladeschuss …) bleibt offen,
   nur langsamer. Allein gibt es je einen Ersatz, damit jeder Mini-Boss solo schaffbar bleibt.
   Keine Text-Hinweise: Leuchten, Lichtfäden, Blitze und Klänge zeigen, was zu tun ist.

   - Brutmutter   Zangengriff: Die Brutsäcke an den Flanken leuchten im Takt kurz auf; nur dann zählen Treffer,
                  beide Seiten von je einem Piloten → Maul weit auf. Dunkel getroffen = Sack versiegelt.
   - Leitrochen   Blitzableiter: Eine knisternde Funkenhülle schützt ihn ganz (auch beim Aufbäumen). Ist er voll
                  geladen, tastet er mit Fühlerblitzen nach dem Energieband; gleitet er darüber, schlägt ein Blitz
                  ein, die Hülle fällt und er zeigt den Bauch. Zu zweit ist das der einzige Weg (Phil 2026-12-13).
                  Allein ist das eigene Schiff der Blitzableiter: dicht unter ihn fliegen, der Blitz zielt, ausweichen.
   - Gletscherkrabbe  Köder und Schütze: Fliegt ein Pilot zu zweit dicht unter sie (Eiskristall-Linie), packt
                  sie ihn mit der Schere statt zuzuschlagen; der Panzer klafft weit offen, der Partner hat freie Bahn.
   - Feuerwalze   Bremsklötze: Zu zweit leuchten die Klötze an beiden Enden im Takt des Rollens auf; beide
                  im Leuchten treffen blockiert sie (ohne Feuersäule). Allein reicht ein Rad mit mehr Treffern.
   - Panzerzug    Stauchen: Bremslichter an Lok und letztem Wagen kurz nacheinander treffen (zu zweit von beiden)
                  → der Zug staucht sich, steht und die hinterste Kupplung glüht weiß. Ab v0.6.2 Pflicht: Sonst sind
                  die Kupplungen gepanzert (Phil: "viel zu leicht"). Allein mit längerem Fenster. Rest in js/train.js.
   - Abschleppkreuzer  Tauziehen: Hängt ein Pilot am Haken und der Partner fliegt dicht an ihn heran, stemmen
                  sich beide gegen die Kette, bis die Winde überhitzt; der Kreuzer liegt lange lahm.
   - Ereigniswächter  Köder und Zustechen: Zu zweit fängt sein Feld rundum. Ein gefangener Ladeschuss lockt es
                  für ein paar Sekunden ganz auf die Seite des Schützen; durch die andere Hälfte trifft der
                  Partner die Hülle direkt.
   - Glutmotte    Schattenwurf: Fliegt ein Pilot zu zweit eine Weile dicht unter ihr (zwischen Motte und Stern),
                  fällt sein Schatten auf die Sonnensegel; sie klappt die Flügel ein und der Leib liegt frei.
                  Der Werfer selbst trifft sie dann nicht (er steht im eigenen Schatten), der Partner umso härter.
                  Allein klappt sie regelmäßig länger von selbst ein.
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
 * Takt (v0.4.34, Phil: Züge sollen bewusst sein): Brutsäcke und Bremsklötze sind dunkel (dark s), schwellen an
 * (swell s, Vorwarnung) und leuchten (lit s). Nur leuchtend zählen Treffer (need je Seite, von beiden Piloten);
 * wer eine dunkle Stelle trifft, versiegelt sie für das nächste Aufleuchten. Dauerfeuer bringt also nichts.
 * Nach dem Leuchten (bzw. zu Beginn des Rollens) folgt fade s Nachglühen: Schüsse, die noch unterwegs waren,
 * versiegeln dort nichts.
 * Brutmutter (v0.5.2, Phil: starb zu schnell, Zug griff nicht): Takt jetzt auch allein, Brutsäcke nur auf
 * sacW um ±sacX (sonst Panzer). Seit v0.5.7 (Phil: Kampf auf die Mechanik fokussieren) öffnet sie sich nur noch
 * durch den Takt, nie mehr von selbst; alle larvaEvery s speit sie stattdessen Larven, bleibt dabei aber zu. Allein
 * leuchten die Säcke litSolo s, und needSolo Treffer je Seite genügen. Der alte Weg macht allein nur oldSolo Schaden
 * (v0.5.3, Phil: allein weiter bremsen; zu zweit gilt COOP_OLD).
 * Feuerwalze: Ab wheelX (Logikpixel von der Mitte) trifft ein Schuss ein Rad, hub = Mitte der Achsnabe mit dem
 * Bremsklotz (an den Rädern der vergrößerten Walze; dazu die Trefferkapsel ROLLER_HX in js/forge.js).
 * Leitrochen (v0.5.14, Phil: Zustand muss erkennbar sein, zu zweit nur über das Band verwundbar, allein schwieriger):
 * Verwundbar nur nach einem Blitz (e.wide > 0), sonst schützt ihn die Funkenhülle, auch beim Aufbäumen. reach = so nah
 * muss das Band kommen, open/dmg = Öffnung zu zweit, cd = Nachladen danach, warn = so lange vor dem Schließen blinkt der
 * Bauch. Allein "Blitz locken": Bleibt der Pilot lureHold s im Feld unter ihm (lureX breit, lureY0 bis lureY tiefer),
 * zielt ein Blitz lock s lang auf ihn; die ersten (lock - track) s folgt das Fadenkreuz dem Schiff, dann steht es.
 * Wer danach noch innerhalb hitR steht, nimmt boltDmg Schaden und der Rochen bleibt zu; sonst schlägt der Blitz in
 * den Boden und er liegt openSolo s offen (cdSolo s Nachladen).
 * Abschleppkreuzer (v0.6.2 schwerer): strain = so lange muss der Partner den Gezogenen halten, bis die Winde
 * überhitzt; stun/dmg = danach lahm und verwundbar; drag = auch beim Stemmen zieht die Winde beide langsam heran.
 * Krabbe: reachY = so nah muss der Köder unter sie fliegen, free = so viel der Energie muss der Partner im Griff abschießen,
 * crush = Schaden, wenn er es nicht schafft, stagger = so lange taumelt sie offen nach gesprengtem Griff,
 * oldDuo = Schadensfaktor zu zweit außerhalb des Griffs (statt COOP_OLD). Glutmotte: reachX/reachY Schattenzone unter ihr,
 * hold so lange muss ein Pilot darin bleiben, open eingeklappt danach (s), dmg Schadensfaktor des Partners. Wächter: gapT = so lange bleibt die Lücke nach
 * einem gefangenen Ladeschuss offen.
 */
const COOP_MINI = {
  mother: {
    open: 2.8, dmg: 1.6, openSolo: 2.4, dmgSolo: 1.3, rest: 1.5, restSolo: 1.5, sacX: 32, sacW: 18,
    fade: 0.8, dark: 1.8, swell: 0.7, lit: 1, need: 2, litSolo: 1.5, needSolo: 1, larvaEvery: 6, oldSolo: 0.5
  },
  manta: {
    reach: 90, open: 2.6, dmg: 1.2, cd: 3, warn: 0.6,
    lureX: 70, lureY0: 20, lureY: 170, lureHold: 0.35, lock: 0.85, track: 0.45, hitR: 26, boltDmg: 30,
    openSolo: 1.8, cdSolo: 3.5
  },
  crab: { reachX: 80, reachY: 240, grip: 3.2, dmg: 1.4, free: 0.07, crush: 60, stagger: 2.2, oldDuo: 0.55 },
  roller: { wheelX: 54, hub: 66, need: 2, fade: 0.6, heatSolo: 9, cool: 2.5, openDuo: 3.6, openSolo: 1.6, dmg: 1.6, swell: 0.5, lit: 1.1 },
  train: { win: 1, winSolo: 1.8, hold: 3.2, holdSolo: 2.8, dmg: 1, dmgSolo: 1 },
  tow: { strain: 1.6, stun: 5.5, dmg: 1.2, drag: 45 },
  warden: { turn: 6, gapT: 3, gap: 6, back: 1.3 },
  maw: { near: 120, choke: 3.5, dmg: 1.2, fan: 7 },
  moth: { reachX: 90, reachY: 190, hold: 0.45, open: 3.6, dmg: 2 }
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
/** Alle Mini-Bosse (Schlüssel wie in META.minico und COOP_MINI). */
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

/* ---------- Takt der Schwachstellen (zu zweit: Brutsäcke, Bremsklötze) ---------- */

/**
 * Nachlauf (s) nach dem Erlöschen, in dem Treffer noch so zählen, als leuchte die Stelle. Grund: Ein Schuss braucht
 * vom Schiff bis zur Brutmutter gut eine halbe Sekunde. Wer erst feuert, wenn die Säcke aufleuchten, traf vorher
 * fast nur noch das Nachglühen, und der Treffer verpuffte (Fehler: "leuchtend nicht treffbar"). So zählt praktisch
 * jeder Schuss, der abgefeuert wurde, solange die Stelle leuchtete. Kürzer als fade, damit danach nichts versiegelt.
 */
const COOP_BEAT_GRACE = 0.65;

/** true, solange Treffer an einer Takt-Stelle zählen: beim Leuchten und im kurzen Nachlauf danach. */
function coopBeatLive(e) {
  if (e.bph == 'lit') return true;
  return e.bph == 'fade' && e.litEnd != null && G.t - e.litEnd < COOP_BEAT_GRACE;
}

/**
 * Setzt die Taktphase e.bph ('fade', 'dark', 'swell', 'lit'). Beim Aufleuchten beginnt die Zählung neu, beim Erlöschen
 * fallen die Siegel weg (sie gelten genau für ein Aufleuchten).
 */
function coopBeatSet(e, ph) {
  if (e.bph == ph) return;
  if (ph == 'lit') {
    e.bhit = [0, 0];
    e.bby = [0, 0]; // je Seite: Bitmaske der Piloten, die diese Seite im Leuchten getroffen haben
    if (coopDuo() || e.k == 'mother') sfx(sfxHas('glow') ? 'glow' : 'ping'); // Brutmutter: Takt auch allein
  }
  if (e.bph == 'lit') {
    e.seal = [0, 0];
    // Natürliches Erlöschen: Nachlauf für Schüsse, die noch unterwegs sind (coopBeatLive)
    e.litEnd = ph == 'fade' ? G.t : null;
  }
  e.bph = ph;
}

/**
 * Treffer an einer Takt-Stelle (Seite side, Schütze by). Gibt true zurück, sobald beide Seiten im selben
 * Aufleuchten need-mal getroffen sind, und zwar von beiden Piloten (jede Seite von einem anderen).
 * Dunkel getroffen: Die Stelle bleibt beim nächsten Aufleuchten versiegelt.
 */
function coopBeatHit(e, side, by, need) {
  e.seal = e.seal || [0, 0];
  if (e.bph == 'dark' || !e.bph) {
    if (!e.seal[side]) coopSealFx(e, side);
    e.seal[side] = 1;
    return false;
  }
  // 'swell' und 'fade' (nach dem Nachlauf): weder zählen noch versiegeln
  if (!coopBeatLive(e) || e.seal[side] || !e.bhit) return false;
  e.bhit[side]++;
  if (by >= 0) e.bby[side] |= 1 << by;
  e.sacF = e.sacF || [0, 0];
  e.sacF[side] = 0.12;
  // Zu zweit: Es muss zwei verschiedene Schützen geben, einen je Seite (wer mit Streufeuer beide Seiten trifft,
  // blockiert den Partner nicht mehr, v0.5.2). Das gilt, sobald beide Masken zusammen zwei Piloten enthalten.
  const both = e.bby[0] | e.bby[1],
    twoPilots = e.bby[0] && e.bby[1] && both & (both - 1);
  if (e.bhit[0] < need || e.bhit[1] < need || (coopDuo() && !twoPilots)) return false;
  coopBeatSet(e, 'fade');
  e.litEnd = null; // geschafft: kein Nachlauf, der Zug zählt nur einmal
  return true;
}

/**
 * Rückmeldung, wenn eine dunkle Takt-Stelle getroffen und damit versiegelt wird. Die Brutmutter (v0.5.4, Phil:
 * stimmungsvoller Hinweis) quittiert es sichtbar und hörbar, ohne Text: Der Sack zieht sich zusammen, eine graue
 * Kruste wächst darüber (Zeichnen über e.sealT in coopSacDraw), dunkle Sporen stieben heraus, dazu ein
 * absterbendes Brummen. Andere Takt-Stellen (Feuerwalze) nur mit dem kurzen Abweis-Klang.
 */
function coopSealFx(e, side) {
  if (e.k != 'mother') return void sfx('no');
  e.sealT = e.sealT || [0, 0];
  e.sealT[side] = 0.7; // Dauer der Krusten-Animation (zählt in coopUpdMother herunter)
  const sx = e.x + (side ? 1 : -1) * COOP_MINI.mother.sacX;
  pfxNet('burst', sx, e.y + 6, 0.7, '#6a5a7a');
  sfx('powerdown');
}

/**
 * Zeichnet eine Takt-Stelle bei (x, y) (Bremsklotz der Feuerwalze): dunkel, anschwellend, leuchtend oder versiegelt.
 * Dazu die Treffer-Rückmeldung wie bei den Brutsäcken (coopBrakeGood): Aufzucken mit weißem Blitz und einem Ring,
 * der nach außen läuft; ist die Seite im Fenster voll getroffen, glüht der Klotz weiß mit Doppelring.
 */
function coopBeatDraw(e, side, x, y, col) {
  const ph = e.bph || 'dark',
    sealed = e.seal && e.seal[side];
  if (sealed) {
    // Versiegelt: dunkler Knoten mit kaltem Rand
    gxCircle(x, y, 3, '#2a1830', 1);
    gxRing(x, y, 3, 3, '#6a5a8a', 0.8);
    return;
  }
  // Treffer-Puls: 0..1 über COOP_SAC_POP, -1 = kein Puls; popK = Aufzucken (hin und zurück)
  const pop = e.sacP && e.sacP[side] > 0 ? 1 - e.sacP[side] / COOP_SAC_POP : -1,
    popK = pop >= 0 ? Math.sin(pop * Math.PI) : 0;
  // Seite schon voll getroffen (bis zum Ende des Nachlaufs): eingerastet, weißglühendes Metall mit Doppelring
  const done = coopBeatLive(e) && e.bhit && e.bhit[side] >= COOP_MINI.roller.need;
  if (done) {
    const pulse = 0.5 + 0.5 * Math.sin(tt * 18);
    gxGlow(x, y, 11, '#ffe0a0', 0.55);
    gxCircle(x, y, 4.5 + popK * 2, '#fff2c0', 1);
    gxCircle(x, y, 2.5, '#ffffff', 1);
    gxRing(x, y, 6.5, 6.5, '#ffffff', 0.9);
    gxRing(x, y, 9 + pulse, 9 + pulse, '#ffc24a', 0.6);
  } else if (ph == 'dark' || ph == 'fade') coopSpot(x, y, 2, '#5a3a3a', 0.5);
  else if (ph == 'swell') coopSpot(x, y, 2 + 2 * ((tt * 3) % 1), col, 0.5);
  else coopSpot(x, y, 4 + popK * 2, e.sacF && e.sacF[side] > 0 ? '#ffffff' : col, 0.9 + 0.1 * Math.sin(tt * 20));
  // Ring des Treffers: weiß außen, glutfarben innen, beide laufen nach außen und verblassen
  if (pop >= 0) {
    const rr = 5 + 2 * popK;
    gxRing(x, y, rr + pop * 12, rr + pop * 12, '#ffffff', 1 - pop);
    gxRing(x, y, rr + pop * 6, rr + pop * 6, '#ffb05a', 0.8 * (1 - pop));
    gxGlow(x, y, 8 + pop * 6, '#ffffff', 0.4 * (1 - pop));
  }
}

/** Doppelschlag eines ruhenden Brutsacks (0..1): zwei kurze Pochstöße je 1,2 s, dazwischen Ruhe. */
function coopSacThrob(t) {
  const c = (t / 1.2) % 1;
  return c < 0.25 ? Math.max(0, Math.sin(c * Math.PI * 8)) : 0;
}

/**
 * Brutsack der Brutmutter (v0.5.4, Phil: zu klein und schlecht zu sehen): ein praller Fleischbeutel mit dunklem
 * Rand, so groß wie seine Trefferzone (sacW um ±sacX). Dunkel ruht er und pocht, beim Anschwellen bläht er sich und
 * glüht auf, leuchtend strahlt er orange-gelb mit pulsierendem Ring; versiegelt liegt eine graue Kruste darüber.
 * Das eklige Fleisch (Adern, Eiter, Larven, Schleim) zeichnet coopSacFlesh.
 * Alles aus festen Pixelkreisen, damit es auch bei Grafik "Klassisch" deutlich zu sehen ist. x, y in Spielpixeln.
 */
function coopSacDraw(e, side, x, y) {
  const ph = e.bph || 'dark',
    sealed = e.seal && e.seal[side],
    flash = e.sacF && e.sacF[side] > 0,
    swellK = ph == 'swell' ? (tt * 3) % 1 : 0, // Anschwellen: wächst in kurzen Stößen
    popK = e.sacP && e.sacP[side] > 0 ? Math.sin((1 - e.sacP[side] / COOP_SAC_POP) * Math.PI) : 0, // Aufzucken beim Treffer
    r =
      (ph == 'lit' ? 8 + Math.sin(tt * 14) * 0.6 : 6.5 + swellK * 1.5 + coopSacThrob(tt + side * 0.4) * 0.7) + popK * 2.5;
  // Dunkler Rand unter allem (das Fleisch selbst zeichnet coopSacFlesh)
  gxCircle(x, y, r + 1, '#14040a', 1);
  // Gerade versiegelt: Der Beutel krampft, die Kruste wächst von der Mitte aus, ein grauer Ring läuft nach außen
  const sk = e.sealT && e.sealT[side] > 0 ? 1 - e.sealT[side] / 0.7 : 1;
  if (sealed && sk < 1) {
    const rr = r * (1 - 0.25 * Math.sin(sk * Math.PI)); // kurzes Zusammenziehen
    gxCircle(x, y, rr, '#7a2232', 1);
    gxCircle(x, y, rr * sk, '#4a4652', 1);
    gxRing(x, y, r + 2 + sk * 10, r + 2 + sk * 10, '#a49ac0', 0.9 * (1 - sk));
    gxGlow(x, y, 14, '#6a5a8a', 0.6 * (1 - sk));
    return;
  }
  if (sealed) {
    gxCircle(x, y, r, '#4a4652', 1);
    gxLine(x - r * 0.6, y - r * 0.6, x + r * 0.6, y + r * 0.6, 1, '#1e1a26', 1);
    gxLine(x - r * 0.6, y + r * 0.6, x + r * 0.6, y - r * 0.6, 1, '#1e1a26', 1);
    gxRing(x, y, r + 1, r + 1, '#8a84a8', 0.8);
    return;
  }
  // Seite im Fenster schon voll getroffen (bis zum Ende des Nachlaufs): eingerastet, weiß glühend mit Doppelring
  const C = COOP_MINI.mother,
    need = coopDuo() ? C.need : C.needSolo,
    done = coopBeatLive(e) && e.bhit && e.bhit[side] >= need;
  if (done) {
    const pulse = 0.5 + 0.5 * Math.sin(tt * 18);
    gxCircle(x, y, r + 0.5, '#ffe8b0', 1);
    gxCircle(x, y, r * 0.6, '#ffffff', 1);
    gxRing(x, y, r + 2, r + 2, '#ffffff', 0.9);
    gxRing(x, y, r + 4 + pulse, r + 4 + pulse, '#ffd08a', 0.6);
    gxGlow(x, y, 24, '#ffe0a0', 0.9);
  }
  // Treffer-Puls (coopSacGood): Aufzucken, ein heller Ring läuft nach außen
  const pop = e.sacP && e.sacP[side] > 0 ? 1 - e.sacP[side] / COOP_SAC_POP : -1;
  if (pop >= 0) {
    const rr = r + 3 * Math.sin(pop * Math.PI) + 2;
    gxRing(x, y, rr + pop * 12, rr + pop * 12, '#ffffff', 1 - pop);
    gxRing(x, y, rr + pop * 6, rr + pop * 6, '#ffb05a', 0.8 * (1 - pop));
    gxGlow(x, y, 18 + pop * 10, '#ffffff', 0.7 * (1 - pop));
  }
  if (done) return;
  coopSacFlesh(x, y, r, ph, flash, side, swellK);
}

/**
 * Fleisch eines Brutsacks (Phil 2026-12-13: "nicht eklig genug"): ein durchscheinender, nach unten hängender
 * Beutel aus Haut. Drinnen schwimmt trüber Eiter, in dem sich Larven winden; dunkle Adern ziehen sich vom
 * Ansatz oben über die Haut, am Rand sitzen gelbe Pusteln, unten zieht sich ein Schleimfaden, bis ein Tropfen
 * abreißt, und nasse Glanzpunkte lassen ihn feucht wirken. Ruhend pocht er matt im Doppelschlag, beim Anschwellen
 * füllen sich die Adern mit Glut, leuchtend kocht der Eiter orange-gelb. Nur feste Formen (Kreise, Linien), damit
 * es auch bei Grafik "Klassisch" trägt; Licht nur zusätzlich. Zeichnet nur, ändert keinen Zustand.
 * x, y Mitte in Spielpixeln, r Radius, ph Taktphase, flash weißer Treffer-Blitz, side 0/1 (Versatz der Animation).
 */
function coopSacFlesh(x, y, r, ph, flash, side, swellK) {
  const lit = ph == 'lit',
    swell = ph == 'swell',
    calm = !lit && !swell,
    seed = side * 2.3; // beide Säcke bewegen sich nicht im Gleichschritt
  // Farben je Phase: Haut, Schatten der Haut, Eiter, Adern
  const skin = flash ? '#ffffff' : lit ? '#e0703a' : swell ? '#b0403a' : '#6e2436',
    shade = lit ? '#8a2a1a' : swell ? '#5a1a22' : '#3a0e1c',
    pus = lit ? '#ffe070' : swell ? '#d8a040' : '#7a7a3a',
    vein = lit ? '#7a1408' : swell ? '#ff6a4a' : '#24040f';

  // Hängende Form: oben der Ansatz, unten sackt der Beutel durch (zweiter Kreis tiefer), dunkler Rand darum
  const sagY = y + r * 0.6,
    sagR = r * 0.78;
  gxCircle(x, y, r + 1, '#12030a', 1);
  gxCircle(x, sagY, sagR + 1, '#12030a', 1);
  gxCircle(x, y, r, shade, 1);
  gxCircle(x, sagY, sagR, shade, 1);
  gxCircle(x - r * 0.1, y - r * 0.05, r * 0.88, skin, 1);
  gxCircle(x - r * 0.05, sagY - r * 0.05, sagR * 0.85, skin, 1);

  // Fleckige Haut: dunkle Blutergüsse, damit er krank und nicht glatt wirkt
  gxCircle(x + r * 0.45, y - r * 0.2, r * 0.22, shade, 0.7);
  gxCircle(x - r * 0.5, sagY + r * 0.1, r * 0.18, shade, 0.6);

  // Trüber Eiter, durch die Haut zu sehen; leuchtend brodelt er
  const boil = lit ? Math.sin(tt * 16 + seed) * 0.6 : 0;
  gxCircle(x, y + r * 0.3, r * 0.58 + boil, pus, calm ? 0.55 : 0.85);
  gxCircle(x + r * 0.15, y + r * 0.45, r * 0.32, lit ? '#fff4b0' : pus, calm ? 0.5 : 0.9);

  // Larven im Eiter: kleine gekrümmte Schatten, die sich im Kreis winden
  for (let j = 0; j < 3; j++) {
    const a = tt * (1.1 + j * 0.35) + seed + j * 2.1,
      lx0 = x + Math.cos(a) * r * 0.35,
      ly0 = y + r * 0.3 + Math.sin(a * 1.3) * r * 0.25,
      bend = Math.sin(tt * 6 + j) * 0.8;
    gxCircle(lx0, ly0, 1.2, '#1a0a08', 0.8);
    gxCircle(lx0 + 1.2, ly0 + bend * 0.7, 1, '#1a0a08', 0.8);
    gxCircle(lx0 + 2.1, ly0 + bend * 1.3, 0.7, '#1a0a08', 0.8);
  }

  // Adern vom Ansatz oben über die Haut, mit Seitenästen; sie zucken leicht mit
  const topY = y - r * 0.9;
  for (let j = 0; j < 4; j++) {
    const ang = -0.9 + j * 0.6 + Math.sin(tt * 1.7 + j + seed) * 0.06,
      ex = x + Math.sin(ang) * r * 0.95,
      ey = y + Math.cos(ang) * r * 0.55,
      mx = (x + ex) / 2 + Math.sin(j * 3.1) * 1.2,
      my = (topY + ey) / 2;
    gxLine(x, topY, mx, my, 0.9, vein, 0.9);
    gxLine(mx, my, ex, ey, 0.7, vein, 0.8);
    gxLine(mx, my, mx + (j < 2 ? -2 : 2), my + 1.8, 0.5, vein, 0.7); // Seitenast
  }
  if (!calm) gxGlowLine(x, topY, x, y + r * 0.3, 1, vein, lit ? 0.7 : 0.35 + swellK * 0.4);

  // Gelbe Pusteln am Rand, die mal anschwellen
  for (let j = 0; j < 3; j++) {
    const a = 2.3 + j * 0.9 + seed * 0.4,
      px = x + Math.cos(a) * r * 0.82,
      py = y + Math.sin(a) * r * 0.82,
      pr = 0.9 + 0.35 * Math.max(0, Math.sin(tt * 1.3 + j * 2 + seed));
    gxCircle(px, py, pr + 0.4, shade, 1);
    gxCircle(px, py, pr, lit ? '#fff2a0' : '#c8b84a', 1);
  }

  // Schleimfaden unten: zieht sich lang, dann reißt ein Tropfen ab und fällt
  const cyc = (tt * 0.6 + side * 0.5) % 1,
    dripX = x + r * 0.2,
    dripTop = sagY + sagR - 0.5,
    slime = lit ? '#e8ff9a' : '#a8c060';
  if (cyc < 0.7) {
    const len = 1 + (cyc / 0.7) * 5;
    gxLine(dripX, dripTop, dripX, dripTop + len, 0.5, slime, 0.8);
    gxCircle(dripX, dripTop + len, 0.6 + cyc, slime, 0.9);
  } else {
    const fall = (cyc - 0.7) / 0.3;
    gxCircle(dripX, dripTop + 6 + fall * 14, 1, slime, 0.9 * (1 - fall));
  }

  // Nasse Glanzpunkte oben links
  gxCircle(x - r * 0.4, y - r * 0.45, Math.max(0.8, r * 0.18), '#ffe8e0', 0.75);
  gxCircle(x - r * 0.15, y - r * 0.6, 0.5, '#ffffff', 0.7);

  if (swell) gxRing(x, y, r + 3 - swellK * 2, r + 3 - swellK * 2, '#ff9a5a', 0.4 + swellK * 0.5);
  if (lit) {
    // Pulsierender Ring nach außen und Licht (bei "Modern")
    const k = (tt * 2.5) % 1;
    gxRing(x, y, r + 2 + k * 6, r + 2 + k * 6, '#ffd08a', 0.9 * (1 - k));
    gxGlow(x, y, 18, '#ff8a3a', 0.5);
  }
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
      // Gestauchter Zug: die hinterste Kupplung nimmt Schaden (Faktor sqK); sonst prallt alles ab (coopHit, ab v0.6.2)
      e.dmgK = G.train && G.train.squeeze > 0 ? G.train.sqK : 1;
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
    case 'moth':
      return coopUpdMoth(e, dt);
  }
  return false;
}

/**
 * Glutmotte: Bleibt zu zweit ein Pilot hold Sekunden in der Schattenzone unter ihr, wirft er seinen Schatten
 * auf die Segel und sie klappt ein (Schattenwurf). Schadensfaktor: Koop-Zug voll, sonst gedämpft.
 */
function coopUpdMoth(e, dt) {
  const C = COOP_MINI.moth;
  e.dmgK = e.ph == 'fold' && e.foldDuo ? C.dmg : coopBase();
  if (e.ph != 'fly' || !coopDuo()) {
    e.shade = 0;
    return false;
  }
  const p = G.players.find(q => alive(q) && Math.abs(q.x - e.x) < C.reachX && q.y > e.y && q.y - e.y < C.reachY);
  e.shade = p ? (e.shade || 0) + dt : Math.max(0, (e.shade || 0) - dt); // kurzes Ausweichen verzeiht sie
  e.shP = p ? p.i : -1;
  if (e.shade < C.hold) return false;
  e.shade = 0;
  mothFold(e, C.open, true, p.i);
  e.dmgK = C.dmg;
  coopMark(e);
  return false;
}

/**
 * Rückmeldung für einen Treffer im richtigen Moment an einem Brutsack (Phil: "es fehlt ein Effekt, der zeigt,
 * dass man richtig getroffen hat"). Jeder zählende Treffer: Der Sack zuckt auf, wird kurz weiß, ein heller Ring
 * läuft nach außen (Zeichnen über e.sacP in coopSacDraw), dazu Glutfunken, herausspritzende Larven mit Schleim
 * (pfxLarvae, js/particles.js) und ein nasses Platschen mit hellem Ton.
 * Hat die Seite genug Treffer (need), rastet sie hörbar ein und bleibt bis zum Ende des Fensters weiß glühend,
 * damit man sieht: diese Seite ist erledigt, jetzt die andere.
 */
function coopSacGood(e, side, need) {
  e.sacF = e.sacF || [0, 0];
  e.sacP = e.sacP || [0, 0];
  e.sacF[side] = 0.12;
  e.sacP[side] = COOP_SAC_POP;
  const sx = e.x + (side ? 1 : -1) * COOP_MINI.mother.sacX,
    sy = e.y + 6;
  // Larven spritzen nach außen und nach unten aus dem Sack (rein optisch, Phil 2026-12-13)
  const out = side ? 0.7 : Math.PI - 0.7; // schräg nach unten zur eigenen Seite
  if (e.bhit[side] == need) {
    // Seite gerade voll geworden: größerer Funkenstoß, ein ganzer Schwall Larven und das Einrasten
    sfx('sacFull');
    pfxNet('burst', sx, sy, 0.8, '#fff2c0');
    pfxNet('larvae', sx, sy + 4, 5, out, 0.9);
  } else {
    sfx('sacHit');
    pfxNet('burst', sx, sy, 0.45, '#ffb05a');
    pfxNet('larvae', sx, sy + 4, 2, out, 0.7);
  }
}

/**
 * Rückmeldung für einen Treffer im richtigen Moment an einem Bremsklotz der Feuerwalze (Phil: dieselbe Rückmeldung
 * wie an den Brutsäcken, aber mit Funken und Metallklang statt Larven). Der Klotz zuckt auf, blitzt weiß, ein Ring
 * läuft nach außen (Zeichnen über e.sacP in coopBeatDraw), Funken stieben zur Seite und nach unten, dazu brakeHit.
 * Ist die Seite voll (need), rastet sie mit brakeFull, einem Funkenregen und dem Doppelring ein.
 * Online: Klänge und Funken gehen als Ereignis an den Gast, e.sacP/e.sacF kommen mit dem Snapshot.
 */
function coopBrakeGood(e, side, need) {
  e.sacF = e.sacF || [0, 0];
  e.sacP = e.sacP || [0, 0];
  e.sacF[side] = 0.12;
  e.sacP[side] = COOP_SAC_POP;
  const s = side ? 1 : -1,
    sx = e.x + s * (COOP_MINI.roller.hub), // Mitte des Bremsklotzes (wie in coopDraw)
    sy = e.y,
    out = side ? 0 : Math.PI; // Richtung nach außen, zur eigenen Seite
  if (e.bhit[side] == need) {
    // Seite gerade voll geworden: Funkenregen und das Einrasten
    sfx('brakeFull');
    pfxNet('burst', sx, sy, 0.6, '#fff2c0');
    pfxNet('sparks', sx, sy, 14, '#ffffff', out, 0.8, 140, 360, 0.6);
  } else {
    // Funken: ein heller Fächer nach außen und glühende Späne, die nach unten fallen
    sfx('brakeHit');
    pfxNet('sparks', sx, sy, 10, '#fff08a', out, 0.7, 120, 320, 0.45);
    pfxNet('sparks', sx, sy + 3, 6, '#ff9a3a', Math.PI / 2, 0.6, 60, 180, 0.6);
  }
}

/** Dauer (s) des Treffer-Pulses an einem Brutsack oder Bremsklotz (Aufzucken und Ring, siehe coopSacGood). */
const COOP_SAC_POP = 0.4;

/** Brutmutter: Fenster der Brutsäcke, weit aufgerissenes Maul. */
function coopUpdMother(e, dt) {
  if (e.sealT) for (let j = 0; j < 2; j++) e.sealT[j] = Math.max(0, e.sealT[j] - dt);
  if (e.sacP) for (let j = 0; j < 2; j++) e.sacP[j] = Math.max(0, e.sacP[j] - dt);
  if (e.sacF) for (let j = 0; j < 2; j++) e.sacF[j] = Math.max(0, e.sacF[j] - dt);
  if (e.wide > 0) e.wide -= dt;
  if (e.sacRest > 0) e.sacRest -= dt;
  // Takt der Brutsäcke (allein und zu zweit; während die Säcke ruhen, bleiben sie dunkel)
  const C = COOP_MINI.mother;
  if (e.open > 0 || e.sacRest > 0) {
    coopBeatSet(e, 'fade');
    e.bt = 0;
  } else {
    e.bt = (e.bt || 0) + dt;
    // Ablauf: Nachglühen → dunkel → anschwellen → leuchten
    const lit = coopDuo() ? C.lit : C.litSolo,
      cyc = e.bt % (C.fade + C.dark + C.swell + lit),
      a = C.fade,
      b = a + C.dark,
      c = b + C.swell;
    coopBeatSet(e, cyc < a ? 'fade' : cyc < b ? 'dark' : cyc < c ? 'swell' : 'lit');
  }
  // Sie hält inne, solange die Säcke anschwellen und leuchten (kein Schuss, keine Larven): das Zeichen.
  // Seit v0.5.2 auch allein, dort ist der Takt ebenfalls der Weg zum Aufreißen.
  if (e.bph == 'swell' || e.bph == 'lit') {
    e.dmgK = coopDuo() ? COOP_OLD : C.oldSolo;
    return true;
  }
  e.dmgK = e.wide > 0 ? (e.wideDuo ? C.dmg : C.dmgSolo) : coopDuo() ? COOP_OLD : C.oldSolo;
  return false;
}

/** Ist der Leitrochen gerade verwundbar? Nur nach einem Blitz; sonst schützt ihn die Funkenhülle (auch beim Aufbäumen). */
const coopMantaOpen = e => e.wide > 0;

/**
 * Leitrochen: Funkenhülle, Laden, Blitz. Zu zweit entlädt er sich nur ins Energieband, allein in den Boden neben dem
 * Schiff, das ihn gelockt hat (Blitz locken). Klänge melden jeden Wechsel: geladen (charge), Hülle fällt (shieldDown),
 * Hülle wieder da (shieldUp).
 */
function coopUpdManta(e, dt) {
  const C = COOP_MINI.manta,
    duo = coopDuo(),
    wasOpen = coopMantaOpen(e);
  e.zapCd = Math.max(0, (e.zapCd || 0) - dt);
  if (e.zap > 0) e.zap -= dt;
  if (e.wide > 0) e.wide -= dt;
  if (e.shellF > 0) e.shellF -= dt; // Aufknistern der Hülle nach einem abgeprallten Schuss
  // Bauch schließt sich: die Hülle springt hörbar wieder an
  if (wasOpen && !coopMantaOpen(e)) {
    sfx('shieldUp');
    pfxNet('burst', e.x, e.y, 0.5, '#7ff0e0');
  }
  e.dmgK = coopMantaOpen(e) && e.wideDuo ? C.dmg : 1;
  // Voll geladen: einmal hörbar melden (die Hülle leuchtet dann hell und die Fühlerblitze tasten, coopDrawManta)
  if (!e.ready && e.zapCd <= 0 && e.t >= 2 && !coopMantaOpen(e)) {
    e.ready = 1;
    sfx('arcReady');
  }
  if (duo) {
    e.lockT = 0; // ein angefangenes Zielen aus dem Solo-Teil verfällt, sobald zwei fliegen
    if (!G.link || !e.ready) return false;
    const [a, b] = G.players;
    if (distToBand(e.x, e.y + (e.hy || 0), a, b) > C.reach) return false;
    // Blitz vom Rochen ins Band: Hülle fällt, Bauch auf, länger und verwundbarer als allein
    coopMantaZap(e, (a.x + b.x) / 2, (a.y + b.y) / 2, C.open, C.open + C.cd, 1);
    coopMark(e);
    return false;
  }
  return coopMantaLure(e, dt, C);
}

/**
 * Allein: Blitz locken. Fliegt der Pilot dicht unter den geladenen Rochen, zielt ein Blitz auf ihn (Fadenkreuz folgt
 * erst dem Schiff, dann steht es). Ausgewichen = der Blitz schlägt in den Boden, der Rochen ist entladen und offen;
 * getroffen = Schaden, und der Rochen lädt neu, ohne sich zu öffnen.
 */
function coopMantaLure(e, dt, C) {
  if (e.lockT > 0) {
    e.lockT -= dt;
    const p = G.players[e.lockP];
    // Solange das Fadenkreuz noch folgt, klebt es am Schiff; danach steht es, das ist der Moment zum Ausweichen
    if (p && alive(p) && e.lockT > C.lock - C.track) {
      e.lockX = p.x;
      e.lockY = p.y;
    } else if (!e.lockSet) {
      e.lockSet = 1;
      sfx('lock');
    }
    if (e.lockT <= 0) coopMantaStrike(e, C);
    return false;
  }
  if (!e.ready || e.t < 2) return false;
  // Lockfeld: dicht unter ihm, zwischen den Schwingen; dort fallen auch seine Funken
  const p = G.players.find(q => alive(q) && Math.abs(q.x - e.x) < C.lureX && q.y - e.y > C.lureY0 && q.y - e.y < C.lureY);
  e.lureH = p ? (e.lureH || 0) + dt : Math.max(0, (e.lureH || 0) - dt * 2);
  if (!p || e.lureH < C.lureHold) return false;
  e.lureH = 0;
  e.lockT = C.lock;
  e.lockP = G.players.indexOf(p);
  e.lockSet = 0;
  e.lockX = p.x;
  e.lockY = p.y;
  sfx('charge'); // steigender Ton, so lang wie das Zielen
  return false;
}

/** Allein: Der gezielte Blitz schlägt ein. Wer noch im Kreuz steht, nimmt Schaden; sonst entlädt sich der Rochen. */
function coopMantaStrike(e, C) {
  const hit = G.players.filter(p => alive(p) && Math.hypot(p.x - e.lockX, p.y - e.lockY) < C.hitR);
  if (hit.length) {
    // Getroffen: der Pilot war der Blitzableiter, die Ladung fließt durch ihn ab, die Hülle bleibt
    e.zap = 0.45;
    e.zx = e.lockX;
    e.zy = e.lockY;
    e.ready = 0;
    e.zapCd = C.cdSolo;
    sfx(sfxHas('thunder') ? 'thunder' : 'laser');
    for (const p of hit) hurt(p, C.boltDmg);
    return;
  }
  coopMantaZap(e, e.lockX, e.lockY, C.openSolo, C.openSolo + C.cdSolo, 0);
  pfxNet('burst', e.lockX, e.lockY, 0.8, '#bffcff');
}

/** Blitz nach (x, y): Hülle fällt, Bauch auf für open s, danach cd s Nachladen. duo = Öffnung mit Koop-Schadensfaktor. */
function coopMantaZap(e, x, y, open, cd, duo) {
  e.rear = e.wide = open;
  e.wideDuo = duo;
  e.cyc = 0;
  e.zap = 0.45;
  e.zx = x;
  e.zy = y;
  e.ready = 0;
  e.zapCd = cd;
  sfx(sfxHas('thunder') ? 'thunder' : 'laser');
  sfx('shieldDown');
  pfxNet('burst', e.x, e.y + 10, 1, '#7ff0e0');
}

/**
 * Gletscherkrabbe: zu zweit packt sie den Piloten unter sich, statt zuzuschlagen (ab v0.6.2 ein Wettlauf): Der
 * Gepackte friert langsam ein und kann nicht feuern. Trifft der Partner in der Zeit das offene Herz hart genug
 * (free = Anteil der Energie), sprengt er den Griff und die Krabbe taumelt mit offenem Panzer (stagger, Schaden dmg).
 * Schafft er es nicht, zerdrückt sie das Eis um den Gepackten (crush Schaden).
 */
function coopUpdCrab(e, dt) {
  const C = COOP_MINI.crab;
  if (e.ph == 'grip') {
    e.pt += dt;
    e.open = Math.max(0, e.open - dt);
    const p = G.players[e.grip];
    if (!p || !alive(p)) {
      coopCrabRelease(e); // Gepackter ist weg: loslassen
      return true;
    }
    if (e.gripHp0 - e.hp >= C.free * e.max) {
      // Griff gesprengt: Eis splittert vom Gepackten, die Krabbe taumelt offen
      coopCrabRelease(e);
      e.ph = 'stun';
      e.open = C.stagger;
      e.dmgK = C.dmg;
      sfx('crack');
      sfx(sfxHas('thaw') ? 'thaw' : 'open');
      pfxNet('burst', p.x, p.y, 1, '#e8f8ff');
      return true;
    }
    if (e.pt > C.grip) {
      // Zu spät: das Eis wird zerdrückt
      coopCrabRelease(e);
      p.inv = 0;
      hurt(p, C.crush);
      sfx('crack');
      pfxNet('burst', p.x, p.y, 0.8, '#bfefff');
    }
    return true; // während des Griffs steht sie still und schießt nicht
  }
  // Zu zweit zählen die übrigen offenen Fenster (Scherenbruch, Fehlstoß, Festsitzen, Keuchen) mit oldDuo statt COOP_OLD:
  // der Kampf hat drei Akte, der Griff beschleunigt ihn, muss aber nicht jeden Akt tragen
  e.dmgK = e.ph == 'stun' ? C.dmg : coopDuo() ? C.oldDuo : 1;
  // Solange die Scheren erhoben sind: Gerät ein Pilot darunter (und fliegen zwei), wird gepackt statt geschlagen
  if (e.ph != 'raise' || !coopDuo()) return false;
  // Der Köder muss bewusst dicht unter sie fliegen (reachY), aus der Ferne schlägt sie normal zu
  const p = G.players.find(q => alive(q) && Math.abs(q.x - e.x) < C.reachX && q.y > e.y && q.y - e.y < C.reachY);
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
  return true;
}

/** Griff der Gletscherkrabbe lösen: zurück in die Grundphase, Panzer zu. */
function coopCrabRelease(e) {
  e.ph = 'move';
  e.pt = 0;
  e.grip = -1;
  e.open = 0;
  e.dmgK = coopDuo() ? COOP_MINI.crab.oldDuo : 1;
}

/** Feuerwalze: Hitze der Räder abklingen lassen; sind sie heiß genug, blockiert die Walze mitten im Rollen. */
function coopUpdRoller(e, dt) {
  const C = COOP_MINI.roller,
    h = e.heat || (e.heat = [0, 0]);
  for (let j = 0; j < 2; j++) h[j] = Math.max(0, h[j] - C.cool * dt);
  // Treffer-Puls und Blitz der Bremsklötze bzw. Räder (coopBrakeGood, coopHit)
  if (e.sacP) for (let j = 0; j < 2; j++) e.sacP[j] = Math.max(0, e.sacP[j] - dt);
  if (e.sacF) for (let j = 0; j < 2; j++) e.sacF[j] = Math.max(0, e.sacF[j] - dt);
  if (e.blk > 0) e.blk -= dt;
  e.dmgK = e.blk > 0 && e.blkDuo ? C.dmg : coopBase();
  // Takt der Bremsklötze: nur während des Rollens, erst dunkel, dann anschwellend, dann leuchtend (zu zweit)
  const rolling = e.ph == 'roll' && e.t >= 2;
  const ph = !rolling || e.pt < C.fade ? 'fade' : e.pt < 2.6 - C.lit - C.swell ? 'dark' : e.pt < 2.6 - C.lit ? 'swell' : 'lit';
  coopBeatSet(e, ph);
  // Zu zweit bremst sie, während die Klötze anschwellen und leuchten (Bremsgeräusch kommt mit dem Aufleuchten)
  e.slowK = coopDuo() && (ph == 'swell' || ph == 'lit') ? 0.3 : 1;
  if (!rolling || coopDuo() || Math.max(h[0], h[1]) < C.heatSolo) return false;
  coopRollerBlock(e, false); // allein: ein Rad mit genug Treffern
  return false;
}
/**
 * Feuerwalze blockiert: sofort in die offene Phase ohne Feuersäule. Die Phase 'vent' dauert in updRoller 2,6 s;
 * pt wird so gesetzt, dass sie genau so lange dauert wie die Naht offen ist. duo = Koop-Zug (länger, mehr Schaden).
 */
function coopRollerBlock(e, duo) {
  const C = COOP_MINI.roller,
    open = duo ? C.openDuo : C.openSolo;
  e.ph = 'vent';
  e.pt = 2.6 - open;
  e.open = open;
  e.blk = open;
  e.blkDuo = duo;
  e.heat = [0, 0];
  coopBeatSet(e, 'fade');
  sfx(sfxHas('scrape') ? 'scrape' : 'crack');
  pfxNet('burst', e.x, e.y + 10, 1, '#ffc24a');
  if (duo) coopMark(e);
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
  if (t.strain < COOP_MINI.tow.strain) {
    // Kette spannt sich: Die Winde zieht beide Schiffe trotzdem langsam heran (drag), der Partner muss mitgehen
    const ax = t.x + (e.ox || 0),
      ay = t.y + 30,
      d = Math.hypot(ax - e.x, ay - e.y);
    if (d > 40) {
      e.x += ((ax - e.x) / d) * COOP_MINI.tow.drag * dt;
      e.y += ((ay - e.y) / d) * COOP_MINI.tow.drag * dt;
    }
    return true;
  }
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
 * Ereigniswächter: Zu zweit deckt das Fangfeld rundum. Fängt es einen Ladeschuss (Köder), schwenkt es für gapT
 * Sekunden ganz zur Seite des Schützen und lässt die andere Hälfte offen. e.face: -1 deckt links, 1 rechts, 0 rundum.
 * Allein folgt das Feld wie bisher dem Piloten (dort knackt der Ladeschuss die Hülle).
 */
function coopUpdWarden(e, dt) {
  const C = COOP_MINI.warden;
  if (e.gapT > 0) e.gapT -= dt;
  const want = coopDuo() && e.gapT > 0 && e.ph != 'open' ? e.gapSide : 0;
  e.face = (e.face || 0) + clamp(want - (e.face || 0), -C.turn * dt, C.turn * dt);
  // Geschlossen treffen nur Schüsse durch die Lücke (Koop-Zug, Faktor back); offen ist der alte Weg (zu zweit gedämpft)
  e.dmgK = e.ph == 'open' ? coopBase() : C.back;
  return false;
}
/**
 * Kommt ein Schuss durch die offene Hälfte des Fangfelds? Nur, wenn es weit genug geschwenkt ist
 * (die Mitte bleibt auf gap Pixel gedeckt).
 */
const coopWardenGap = (e, b) =>
  Math.abs(e.face || 0) > 0.6 && (b.x - e.x) * (e.face || 0) < -COOP_MINI.warden.gap * (1 + Math.abs(e.face || 0));
/** Pilot, an den der Wächter seine gefangenen Schüsse zurückschleudert: der letzte Köder, sonst der nächste. */
function coopWardenFeeder(e) {
  const p = e.feeder >= 0 ? G.players[e.feeder] : null;
  return p && alive(p) ? p : target(e.x, e.y);
}
/**
 * Fängt das Feld diesen Schuss? Nicht in der offenen Hälfte. Zu zweit ist ein gefangener Ladeschuss der Köder:
 * Das Feld schwenkt zum Schützen und öffnet die andere Hälfte (statt die Hülle sofort zu knacken wie allein).
 */
function coopWardenCatches(e, b) {
  if (coopWardenGap(e, b)) return false;
  if (b.k == 'C' && e.ph == 'shut' && coopDuo()) {
    e.gapT = COOP_MINI.warden.gapT;
    e.gapSide = b.x < e.x ? -1 : 1;
    e.feeder = coopShooter(b);
    sfx(sfxHas('warp') ? 'warp' : 'phase');
    pfxNet('burst', b.x, b.y, 0.6, '#ffffff');
  }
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

/* ---------- Zielpunkt für lenkende Schüsse ---------- */

/**
 * Zielpunkt für Schwarmnadeln (steerShot in js/weapons.js): Bei Mini-Bossen, deren Schwachstellen seitlich
 * sitzen, lenken die Nadeln zur näheren Schwachstelle statt zur Mitte (sonst prallten sie dort immer ab, und der
 * Zug wäre mit Nadeln kaum machbar, v0.5.2). Gibt {x, y} oder null (dann zielt die Nadel wie bisher).
 */
function coopAimPoint(e, b) {
  const s = b.x < e.x ? -1 : 1;
  if (e.k == 'mother' && !(e.open > 0) && !(e.sacRest > 0)) return { x: e.x + s * COOP_MINI.mother.sacX, y: e.y + 6 };
  if (e.k == 'roller' && !(e.open > 0)) return { x: e.x + s * (COOP_MINI.roller.hub), y: e.y };
  return null;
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
      // Nur die beiden Brutsäcke (Streifen sacW um ±sacX): Mitte und Außenrand bleiben Panzer
      if (Math.abs(Math.abs(bl.x - e.x) - C.sacX) > C.sacW) return undefined;
      const side = bl.x < e.x ? 0 : 1,
        duo = coopDuo();
      // Im Takt (dunkel getroffen = versiegelt); zu zweit muss jede Seite ein anderer Pilot treffen
      const live = coopBeatLive(e) && !(e.seal && e.seal[side]), // zählt dieser Treffer? (vor dem Verrechnen prüfen)
        go = coopBeatHit(e, side, coopShooter(bl), duo ? C.need : C.needSolo);
      if (live) coopSacGood(e, side, duo ? C.need : C.needSolo);
      else clink(bl);
      if (go) {
        // Zu zweit weit und lange auf, allein nur so weit wie beim normalen Öffnen
        e.wideDuo = coopDuo();
        e.open = e.wide = e.wideDuo ? C.open : C.openSolo;
        e.sacRest = e.open + (e.wideDuo ? C.rest : C.restSolo);
        sfx('open');
        pfxNet('burst', e.x, e.y + 10, 0.9, '#ff6a5a');
        coopMark(e);
      }
      return true;
    }
    case 'manta':
      // Leitrochen: nur nach einem Blitz verwundbar, sonst prallt alles an der Funkenhülle ab (auch beim Aufbäumen)
      if (coopMantaOpen(e)) return false;
      clink(bl);
      e.shellF = 0.12; // die Hülle knistert dort kurz auf (coopMantaShell)
      return true;
    case 'moth':
      // Schattenwurf: der Werfer steht im eigenen Schatten und trifft nicht, nur der Partner
      if (e.ph == 'fold' && e.foldDuo && coopShooter(bl) == e.caster) {
        clink(bl);
        return true;
      }
      return undefined;
    case 'train': {
      // Lok und letzter angekoppelter Wagen tragen Bremslichter: beide kurz nacheinander treffen staucht den Zug
      // (Mittelwagen, abgerissene Wagen und die Lok allein regelt js/train.js)
      const T = G.train,
        side = trainEndSide(e);
      if (!T || side < 0) return undefined;
      const C = COOP_MINI.train,
        duo = coopDuo();
      clink(bl);
      e.brk = 0.15;
      if (T.squeeze > 0) return true;
      if (coopPairHit(T, side, coopShooter(bl), duo ? C.win : C.winSolo)) {
        T.squeeze = duo ? C.hold : C.holdSolo;
        T.sqK = duo ? C.dmg : C.dmgSolo;
        sfx(sfxHas('scrape') ? 'scrape' : 'crack');
        pfxNet('burst', T.x - ((trainCars().length - 1) * TRAIN.gap) / 2, T.y, 1, '#ffffff');
        coopMark(e);
      }
      return true;
    }
    case 'coupling':
      // Gepanzert (ab v0.6.2): nur die hinterste Kupplung eines gestauchten Zugs nimmt Schaden (js/train.js)
      if (trainCouplingOpen(e)) return undefined;
      clink(bl);
      return true;
    case 'roller': {
      if (e.open > 0) return undefined;
      const C = COOP_MINI.roller;
      if (Math.abs(bl.x - e.x) < C.wheelX) return undefined;
      // Rad getroffen: Der Schuss prallt ab. Zu zweit zählt er nur im Takt (Bremsklötze leuchten, dazu der
      // Nachlauf COOP_BEAT_GRACE, auch wenn die Walze schon zur Feuersäule ansetzt), allein heizt jeder Treffer das Rad auf
      const side = bl.x < e.x ? 0 : 1;
      if (coopDuo()) {
        const live = coopBeatLive(e) && !(e.seal && e.seal[side]), // zählt dieser Treffer? (vor dem Verrechnen prüfen)
          go = coopBeatHit(e, side, coopShooter(bl), C.need);
        if (live) coopBrakeGood(e, side, C.need);
        else clink(bl);
        if (go) coopRollerBlock(e, true);
      } else {
        const h = e.heat || (e.heat = [0, 0]);
        h[side] += bl.d;
        // Allein: Das Rad zuckt mit jedem Treffer kurz auf (Glühen in coopDraw), der Abprall bleibt hörbar
        e.sacP = e.sacP || [0, 0];
        e.sacP[side] = COOP_SAC_POP * 0.5;
        clink(bl);
      }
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
  // Panzerzug: Kupplungen und zuletzt die Lok allein gehören zum selben Mini-Boss, der Zug merkt sich den Koop-Zug
  const isTrain = e.k == 'coupling' || e.k == 'train',
    kind = isTrain ? 'train' : e.k,
    used = isTrain ? G.train && G.train.coopUsed : e.coopUsed;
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
      // Brutsäcke im Takt (allein und zu zweit); ist eine Seite schon getroffen, zieht ein Lichtfaden zur anderen
      const dx = lx(COOP_MINI.mother.sacX);
      for (let j = 0; j < 2; j++) coopSacDraw(e, j, x + (j ? dx : -dx), y + 3);
      if (coopBeatLive(e) && e.bhit && (e.bhit[0] || e.bhit[1])) coopLine(x - dx, y + 3, x + dx, y + 3, 1, '#ffb08a', 0.7);
      return;
    }
    case 'manta':
      coopDrawManta(e, x, y);
      return;
    case 'train':
      // Bremslichter an Lok und letztem angekoppeltem Wagen (außen, js/train.js)
      {
        const side = trainEndSide(e);
        if (side < 0) return;
        const T = G.train || {},
          lit = T.pair && T.pair.t[side] > 0;
        coopSpot(x + (side ? -12 : 12), y + 4, 2, lit || e.brk > 0 ? '#ffffff' : '#ff3b30', lit ? 1 : 0.6 + 0.25 * Math.sin(tt * 6));
      }
      return;
    case 'coupling':
      if (trainCouplingOpen(e)) coopSpot(x, y, 5, '#ffffff', 0.6 + 0.3 * Math.sin(tt * 18));
      return;
    case 'roller': {
      if (e.open > 0) return;
      const h = e.heat || [0, 0],
        dx = lx(COOP_MINI.roller.hub);
      // Zu zweit: Bremsklötze im Takt
      if (coopDuo()) {
        // Ist eine Seite schon getroffen, zieht ein glühender Faden zur anderen (wie bei der Brutmutter)
        if (coopBeatLive(e) && e.bhit && (e.bhit[0] || e.bhit[1])) coopLine(x - dx, y, x + dx, y, 1, '#ffc24a', 0.6);
        for (let j = 0; j < 2; j++) coopBeatDraw(e, j, x + (j ? dx : -dx), y, '#ffc24a');
        return;
      }
      // Allein: Räder glühen mit ihrer Hitze auf (je heißer, desto weißer) und zucken bei jedem Treffer
      for (let j = 0; j < 2; j++) {
        const k = clamp(h[j] / COOP_MINI.roller.heatSolo, 0, 1),
          popK = e.sacP && e.sacP[j] > 0 ? e.sacP[j] / (COOP_SAC_POP * 0.5) : 0;
        coopSpot(x + (j ? dx : -dx), y, 3 + 2 * k + popK, k > 0.95 || popK > 0.6 ? '#fff4c8' : '#ff8a3a', Math.min(1, 0.3 + 0.7 * k + 0.3 * popK));
      }
      return;
    }
    case 'crab': {
      // Zu zweit: Eiskristalle markieren, wie dicht der Köder unter sie fliegen muss
      if (!coopDuo() || e.ph == 'grip') return;
      const C = COOP_MINI.crab,
        yy = y + lx(C.reachY);
      for (let j = -3; j <= 3; j++) gxRect(snap(x + j * lx(C.reachX / 3)) - 1, snap(yy) - 1, 2, 2, '#bfefff', 0.45 + 0.2 * Math.sin(tt * 4 + j));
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
      if (t) coopLine(lx(t.x + (e.ox || 0)), lx(t.y) + 15, x, y - 7, 1, '#ff7a4a', 0.4 + 0.6 * k);
      return;
    }
    case 'warden': {
      if (e.ph == 'open') return;
      // Ohne Köder deckt das Feld rundum (Ring aus drawWarden); danach ein heller Halbbogen auf der Seite des Köders
      const r = lx(WARDEN_CATCH),
        f = e.face || 0,
        s = f < 0 ? -1 : 1;
      if (Math.abs(f) < 0.05) return;
      for (let j = 0; j <= 12; j++) {
        const a = (s > 0 ? -Math.PI / 2 : Math.PI / 2) + (Math.PI * j) / 12; // Halbkreis auf Seite s
        gxRect(snap(x + Math.cos(a) * r) - 1, snap(y + Math.sin(a) * r) - 1, 2, 2, '#e8dcff', 0.4 + 0.6 * Math.abs(f));
      }
      // Offene Hälfte: schwacher Lichtpunkt an der Hülle, wo Schüsse durchkommen
      coopSpot(x - s * 10, y + 8, 2, '#ffffff', (0.4 + 0.2 * Math.sin(tt * 6)) * Math.abs(f));
      return;
    }
    case 'moth': {
      if (!coopDuo()) return;
      const C = COOP_MINI.moth;
      if (e.ph == 'fold' && e.foldDuo) {
        // Eingeklappt durch den Schattenwurf: Lichtfaden vom Werfer zum Leib (er hält den Schatten)
        const p = G.players[e.caster];
        if (p && alive(p)) coopLine(lx(p.x), lx(p.y) - 6, x, y + 10, 1, '#5a2410', 0.7);
        return;
      }
      if (e.ph != 'fly') return;
      // Lichtsäule unter ihr: Glutpunkte markieren, wie tief die Schattenzone reicht
      const yy = y + lx(C.reachY);
      for (let j = -2; j <= 2; j++) gxRect(snap(x + j * lx(C.reachX / 2)) - 1, snap(yy) - 1, 2, 2, '#ffd25a', 0.45 + 0.2 * Math.sin(tt * 4 + j));
      // Schatten eines Piloten wächst auf den Segeln (dunkle Silhouette), bis sie einklappt
      const k = clamp((e.shade || 0) / C.hold, 0, 1),
        p = G.players[e.shP];
      if (k > 0 && p) {
        const sx = x + (lx(p.x) - x) * 0.3;
        gxCircle(sx, y + 2, 4 + k * 10, '#1a0603', 0.35 + k * 0.45);
        gxRect(sx - 9 - k * 8, y, 18 + k * 16, 2, '#1a0603', 0.3 + k * 0.4);
      }
      return;
    }
    case 'maw':
      if (e.ph == 'choke') coopSpot(x + Math.sin(tt * 40) * 1.5, y + 6, 7, '#e8ff6a', 0.8);
      return;
  }
}

/**
 * Leitrochen über dem Sprite (x, y in Spielpixeln). Alles ohne Text, auch bei "Klassisch" sichtbar:
 * - geschützt: knisternde Funkenhülle um den Leib, je voller geladen, desto heller und dichter;
 * - geladen: Fühlerblitze tasten nach unten, zu zweit nach dem Energieband (bzw. nach beiden Schiffen, solange das Band
 *   aus ist: ein schwacher Geisterfaden zwischen ihnen zeigt, wo es entstehen würde); allein nach dem Schiff im Lockfeld;
 * - allein beim Zielen: Fadenkreuz auf dem Schiff, das sich zusammenzieht und beim Feststehen weiß wird;
 * - offen: keine Hülle, der Bauch leuchtet (js/sector.js); kurz vor dem Schließen flackert die Hülle schon auf.
 */
function coopDrawManta(e, x, y) {
  const C = COOP_MINI.manta;
  // Der Blitz selbst (ins Band, in den Boden oder in das Schiff)
  if (e.zap > 0 && e.zx != null) coopBolt(x, y + 6, lx(e.zx), lx(e.zy), '#e8ffff', e.zap / 0.45);
  coopMantaOrgans(e, x, y);
  if (coopMantaOpen(e)) {
    // Gleich ist er wieder zu: die Hülle flackert in schnellem Takt an
    if (e.wide < C.warn && ((tt * 16) | 0) % 2) coopMantaShell(x, y, 0.45, 0.5);
    return;
  }
  // Ladung 0..1: nach einem Blitz wächst die Hülle wieder an
  const full = e.wideDuo ? C.open + C.cd : C.openSolo + C.cdSolo,
    q = e.ready ? 1 : clamp(1 - (e.zapCd || 0) / full, 0.25, 0.9);
  const a = e.ready ? 0.75 + 0.25 * Math.sin(tt * 10) : 0.35 + 0.3 * q;
  coopMantaShell(x, y, e.shellF > 0 ? 1 : q, e.shellF > 0 ? 1 : a); // abgeprallter Schuss: kurz voll auf
  if (!e.ready) return;
  const by = y + 10; // Bauch (Ausgang der Fühlerblitze)
  if (coopDuo()) {
    const [a, b] = G.players,
      ax = lx(a.x),
      ay = lx(a.y),
      bx = lx(b.x),
      byy = lx(b.y);
    if (G.link) {
      // Das Band summt im Takt der Ladung: helle Funken laufen darauf hin und her, ein Fühler tastet zur Mitte
      const mx = (ax + bx) / 2,
        my = (ay + byy) / 2,
        k = 0.35 + 0.15 * Math.sin(tt * 7);
      for (let j = 0; j < 3; j++) {
        const u = (tt * 0.9 + j / 3) % 1;
        coopSpot(ax + (bx - ax) * u, ay + (byy - ay) * u, 1, '#e8ffff', 0.8);
      }
      if (((tt * 12) | 0) % 3 != 0) coopBolt(x, by, x + (mx - x) * k, by + (my - by) * k, '#bffcff', 0.55);
    } else {
      // Band aus: Fühler tasten nach beiden Schiffen, ein Geisterfaden zeigt das Band, das ihn erden würde
      for (const [px, py] of [[ax, ay], [bx, byy]])
        if (((tt * 10 + px) | 0) % 3 == 0) coopBolt(x, by, x + (px - x) * 0.22, by + (py - by) * 0.22, '#bffcff', 0.45);
      const n = 9;
      for (let j = 0; j < n; j++) {
        if ((j + ((tt * 6) | 0)) % 3 == 0) continue; // gestrichelt, die Lücken wandern
        const u0 = j / n,
          u1 = (j + 0.5) / n;
        gxLine(ax + (bx - ax) * u0, ay + (byy - ay) * u0, ax + (bx - ax) * u1, ay + (byy - ay) * u1, 1, '#7ff0e0', 0.25);
      }
    }
    return;
  }
  // Allein: Lockfeld unter ihm als Funkenregen, Fühler zum Schiff, wenn es nah ist, beim Zielen das Fadenkreuz
  for (let j = 0; j < 4; j++) {
    const u = (tt * 0.8 + j / 4) % 1,
      sx = x + Math.sin(tt * 3 + j * 2.1) * lx(C.lureX) * 0.7,
      sy = y + lx(C.lureY0) + u * lx(C.lureY - C.lureY0);
    gxRect(sx, sy, 1, 2, '#bffcff', 0.5 * (1 - u));
  }
  if (e.lockT > 0) {
    const tx = lx(e.lockX),
      ty = lx(e.lockY),
      set = e.lockT <= C.lock - C.track,
      r = lx(C.hitR) * (0.6 + 0.8 * (e.lockT / C.lock)),
      col = set ? '#ffffff' : '#7ff0e0';
    gxRing(tx, ty, r, r, col, set ? 0.9 : 0.6);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) gxLine(tx + dx * r, ty + dy * r, tx + dx * (r + 4), ty + dy * (r + 4), 1, col, 0.9);
    coopBolt(x, by, x + (tx - x) * 0.3, by + (ty - by) * 0.3, '#e8ffff', set ? 0.9 : 0.5);
    return;
  }
  const p = G.players.find(alive);
  if (p && Math.abs(p.x - e.x) < C.lureX * 1.6 && p.y > e.y && ((tt * 10) | 0) % 3 == 0) {
    const px = lx(p.x),
      py = lx(p.y);
    coopBolt(x, by, x + (px - x) * 0.3, by + (py - by) * 0.3, '#bffcff', 0.5);
  }
}

/**
 * Lebende Teile des Leitrochen-Sprites (Lagen in Spielpixeln zur Mitte, passend zu mantaBody/mantaExtra in js/sector.js):
 * Die beiden Elektroorgane auf dem Rücken glühen mit der Ladung auf (voll geladen pulsierend), zwischen den Spitzen
 * der Kopfhörner springen Funken, und die Leuchtköder an den Peitschenfäden schimmern. Offen glühen die Organe weiß.
 */
function coopMantaOrgans(e, x, y) {
  const C = COOP_MINI.manta,
    open = coopMantaOpen(e),
    full = e.wideDuo ? C.open + C.cd : C.openSolo + C.cdSolo,
    q = open ? 1 : e.ready ? 0.75 + 0.25 * Math.sin(tt * 10) : clamp(1 - (e.zapCd || 0) / full, 0, 0.6);
  for (const s of [-1, 1]) {
    gxGlow(x + s * 10, y + 5, 7 + q * 5, open ? '#e6fbff' : '#7ff0e0', 0.25 + q * 0.5);
    gxGlow(x + s * 44, y - 19, 4, '#bffcff', 0.4 + 0.3 * Math.sin(tt * 3 + s));
  }
  // Funken zwischen den Hornspitzen: geladen fast immer, beim Laden nur ab und zu
  if (((tt * 14) | 0) % (e.ready ? 2 : 5) == 0) coopBolt(x - 5, y + 30, x + 5, y + 30, '#e8ffff', 0.5 + q * 0.4);
}

/**
 * Funkenhülle des Leitrochens: gezackte Bögen auf einer Ellipse um den Leib. q = Ladung (0..1, mehr und hellere
 * Bögen), a = Deckkraft.
 */
function coopMantaShell(x, y, q, a) {
  const rx = 38,
    ry = 20,
    n = 12,
    on = Math.round(4 + q * 6); // so viele Bögen brennen gerade
  const pt = j => {
    const w = (j / n) * Math.PI * 2 + tt * 0.6;
    return [x + Math.cos(w) * rx, y + 2 + Math.sin(w) * ry];
  };
  const step = (tt * 8) | 0;
  for (let j = 0; j < n; j++) {
    if ((j * 7 + step) % n >= on) continue; // wechselnde Bögen aus und an: Knistern
    const [x0, y0] = pt(j),
      [x1, y1] = pt(j + 1),
      mx = (x0 + x1) / 2 + R(-2, 2),
      my = (y0 + y1) / 2 + R(-2, 2);
    gxLine(x0, y0, mx, my, 1, '#bffcff', a);
    gxLine(mx, my, x1, y1, 1, '#bffcff', a);
  }
  gxGlow(x, y + 2, 34, '#7ff0e0', 0.25 * a * (0.5 + q));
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
    // Eisschale wird dicker, je länger der Griff dauert (Zeitfenster ohne Schrift)
    const k = clamp(c.pt / COOP_MINI.crab.grip, 0, 1);
    coopLine(lx(c.x), lx(c.y) + 12, x, y - 6, 2, '#bfefff', 0.8);
    gxRing(x, y, 11, 11, '#e8f8ff', 0.5 + 0.4 * k);
    gxRing(x, y, 13 - 3 * k, 13 - 3 * k, '#bfefff', 0.3 + 0.5 * k);
    const n = 3 + Math.floor(k * 9); // Eiskristalle wachsen um das Schiff
    for (let j = 0; j < n; j++) {
      const a = (j / 12) * TAU + 0.4;
      gxRect(snap(x + Math.cos(a) * 9) - 1, snap(y + Math.sin(a) * 9) - 1, 2, 2, '#ffffff', 0.9);
    }
    if (k > 0.75 && ((tt * 14) | 0) % 2) gxRing(x, y, 15, 15, '#ffffff', 0.7); // gleich bricht es
    gxGlow(x, y, 14, '#bfefff', 0.35 + 0.3 * k);
  }
}

/* ---------- Anbindung ---------- */

SEC_EXT.push({
  post: coopPost,
  above: coopAbove
});
