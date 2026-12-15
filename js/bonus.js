/* Biostorm · Bonus-Etappen: kurze Minispiele nach jedem Boss, zwischen Sturzflug und Händler.

   Ablauf: Boss besiegt → Bilanz und Sturzflug (Phase 'clear') → Bonus-Etappe (Phase 'bonus')
   → Händler. Die Etappe läuft im normalen Spielzustand 'play' weiter, mit denselben Schiffen
   und derselben Steuerung. Alles, was ein Minispiel braucht, steht in G.bo und geht damit
   automatisch im Schnappschuss an den Gast (js/net.js); Klänge und Explosionen ebenso.

   Neues Minispiel: einen Eintrag in BONUS_GAMES anlegen (start, update, draw, optional medal) und im Sektor
   (LV in js/core.js) mit bonus: '<name>' eintragen. Sektoren ohne Eintrag gehen direkt zum Händler.

   Gemeinsame Regeln aller Minispiele:
   - Kein Leben geht verloren. Ein Treffer lässt das Schiff kurz trudeln (BONUS_STUN) und kostet
     einen Teil der bisher gesammelten Bonus-Credits (BONUS_LOSS).
   - Credits werden erst am Ende in die gemeinsame Kasse gebucht, mit Medaille als Zuschlag.
   - Objekte fliegen aus der Tiefe heran: Jedes hat einen Punkt (x, y) auf der Spielebene und eine
     Tiefe z (BONUS_Z = ganz hinten am Fluchtpunkt, 0 = auf der Spielebene). bonusProj rechnet das um.
     z läuft bewusst von 100 bis 0 statt von 1 bis 0: Der Schnappschuss rundet Zahlen auf eine
     Nachkommastelle (js/net.js), bei 0 bis 1 würde der Gast die Objekte ruckartig wachsen sehen. */

/* ---------- Einstellungen ---------- */

/** Standard-Dauer einer Bonus-Etappe in Sekunden (ein Minispiel kann eine eigene dur setzen). */
const BONUS_DUR = 60;
/** Erst nach dieser Zeit erscheinen Objekte (Titel und Anleitung lesen), und so lange vor Schluss nicht mehr. */
const BONUS_LEAD = 2.5,
  BONUS_TAIL = 2.5;
/** Wie lange die Abrechnung am Ende steht (Sekunden). */
const BONUS_RESULT_T = 4;
/** Trudelzeit nach einem Treffer (Sekunden, Steuerung aus) und Anteil der Bonus-Credits, der dabei verloren geht. */
const BONUS_STUN = 1,
  BONUS_LOSS = 0.1; // v0.6.28: 0,2 → 0,1, ein Treffer kostete sonst zu viel der ganzen Kasse
/** Medaillen nach Anteil der erreichbaren Credits: Schwelle und Zuschlag in Credits. */
const BONUS_MEDAL = [
  { min: 0.3, add: 30 }, // Bronze
  { min: 0.55, add: 75 }, // Silber
  { min: 0.8, add: 150 } // Gold
];
/** Fluchtpunkt der Tiefe (logische Koordinaten) und wie stark Objekte mit der Tiefe schrumpfen. */
const BONUS_VP = { x: W / 2, y: 60 },
  BONUS_DEPTH = 7;
/** Tiefe, in der Objekte am Fluchtpunkt starten (siehe oben, warum 100). */
const BONUS_Z = 100;

/** Strömungsritt: Flugzeit eines Rings aus der Tiefe (s), Fangradius auf der Ebene (logische Pixel) und Stauchung der
 *  Ellipse. v0.4.32 (Phil: zu schwer): Flugzeit 1,9 → 2,8 s, Radius 46 → 60. RING_GAP ist seit v0.6.33 durch die
 *  Ketten (RIDE) ersetzt. */
const RING_FLY = 2.8,
  RING_R = 60,
  RING_SQ = 0.62,
  RING_BOLT_WARN = 1.15; // Vorwarnzeit einer Blitzsäule (s; v0.4.32: 0,9 → 1,15, Abstand 2,6 → 3 s)

/** Strömungsritt ab v0.6.33: Ringe kommen als Ketten entlang eines Strömungsbands, die Strömung schiebt die Schiffe. */
const RIDE = {
  medal: [0.4, 0.65, 0.9], // Medaillen (v0.6.33): Messbot Ø 85 % allein, 79 % zu zweit = Silber, gute Läufe Gold
  step: 0.75, // Abstand zweier Ringe einer Kette (s)
  stepEnd: 0.6, // ... gegen Ende der Etappe
  pause: 1.5, // Atempause zwischen zwei Ketten (s), dann dreht die Strömung
  len: [4, 6], // Ringe je Kette
  hop: 95, // größter Seitenversatz zweier Ringe einer Kette (logische Pixel): in step s sicher erreichbar
  drift: 0.75, // so stark folgt die Kette der Strömung (Anteil der Strecke, die die Strömung in step s schiebt)
  duoChance: 0.35, // Anteil der Doppelketten (zwei Bahnen nebeneinander)
  duoGap: 110, // halber Abstand der beiden Bahnen einer Doppelkette
  cur: [60, 95], // Stärke der Strömung (logische Pixel/s, Spanne je Kette)
  curEase: 1.2, // wie schnell die Strömung auf die neue Richtung umschwenkt (1/s)
  roll: 0.13, // Kamera neigt sich mit der Strömung (Bogenmaß bei voller Stärke)
  val: 5, // Credits je Ring und Pilot
  duoVal: [10, 20], // Credits je Ringpaar einer Doppelkette (allein, zu zweit)
  chainVal: [10, 16], // Zuschlag für eine ganz durchflogene Kette (allein, zu zweit)
  bolt: 3, // Abstand der Blitzsäulen (s, sinkt gegen Ende um 1; zu zweit × 1,4)
  col: '#7ff0e0', // Farbe einfacher Ringe
  duoCol: '#b08aff' // Farbe der Doppelketten
};

/** Schleusenflucht (ab v0.6.29): Korridorflug durch Schotts mit Lücke, manche mit zwei Schlössern. */
const LOCKS = {
  dur: 50, // Dauer der Etappe (s): der Takt der Schotts bleibt spannend, ohne zu ermüden
  medal: [0.25, 0.42, 0.66], // Medaillen (v0.6.31): Messbot Ø 46 % solo, 61 % zu zweit (Silber, gute Läufe Gold)
  tilt: 0.72, // steile Neigung: dicht über dem Boden
  boost: 340, // zusätzliches Bodentempo im Korridor (Bodenpixel/s)
  lean: 0.35, // wie stark sich die Kamera zur nächsten Lücke legt (Bogenmaß bei voller Auslenkung)
  fly: 2.2, // Flugzeit eines Schotts aus der Tiefe (s)
  gap: [2.6, 1.8], // Abstand zweier Schotts am Anfang und am Ende (s)
  hop: 250, // höchster Sprung der Lücke von Schott zu Schott (erreichbar: 190 px/s × (2,2 − 0,6) s ≈ 300)
  hopMin: 70, // kleinster Sprung, damit man sich bewegen muss
  lockedEdge: 290, // Schotts mit Schlössern: Lücke höchstens so nah am Rand (logische Pixel)
  gw: [150, 170], // Breite der Lücke solo / zu zweit
  locked: [0.4, 0.5], // Anteil der Schotts mit Schlössern solo / zu zweit
  lockDx: 170, // Abstand der Schlösser von der Mitte (auf der Ebene; nah an der Mitte, damit sie beim Heranrasen kaum wandern)
  lockY: H * 0.42, // Höhe der Schlösser auf der Ebene
  hp: [3, 4], // Treffer je Schloss, solo / zu zweit (solo muss man beide selbst brechen)
  shootZ: BONUS_Z, // Schlösser sind ab dem Erscheinen treffbar
  relatch: [3.5, 1.4], // so lange bleibt ein gebrochenes Schloss offen, solo / zu zweit (s)
  laneY: H * 0.34, // die Lichtbahn der Lücke reicht von hier bis zum unteren Rand
  pass: 5, // Credits je Pilot und sauberem Durchflug
  lock: 5, // Credits je Schloss (nur beim ersten Brechen)
  open: 15 // Credits, wenn das Schott ganz auffährt
};

/** Schießstand (ab v0.6.29): Formationen aus Zieldrohnen, Faktor als Lichtkette. */
const GALLERY = {
  dur: 45, // Dauer der Etappe (s): Schießspiele ermüden schneller
  medal: [0.3, 0.47, 0.7], // Medaillen (v0.6.31): Messbot Ø 52 % solo, 62 % zu zweit (Silber, gute Läufe Gold)
  tilt: 0.5,
  pan: 0.5, // Kameraschwenk zur Formation (Bogenmaß bei voller Auslenkung)
  rise: 1.2, // Flugzeit einer Drohne aus der Tiefe (s)
  step: 0.2, // Staffelung der Drohnen einer Formation (s)
  hold: [[2.9, 2.1], [2.4, 1.6]], // so lange schwebt eine Drohne treffbar, am Anfang und am Ende (s), solo / zu zweit
  out: 0.8, // Abtauchen (s)
  gap: [3.4, 2.5], // Abstand zweier Formationen am Anfang und am Ende (s)
  decoy: 0.45, // Wahrscheinlichkeit, dass eine Formation eine Attrappe enthält
  hp: 1, // Treffer je Drohne (ein sauberer Treffer genügt, Formationen verlangen Tempo)
  r: 16, // Trefferradius auf der Ebene
  hitZ: 15, // treffbar ab dieser Tiefe
  base: 2, // Credits je Drohne, mal Faktor
  multMax: 5, // längste Lichtkette (Faktor)
  full: 10 // Zuschlag für eine ganz abgeräumte Formation
};

/* ---------- Gemeinsame Hilfen ---------- */

/**
 * Wählt das Minispiel nach dem aktuellen Sektor aus dessen Liste (bonus in LV, js/core.js).
 * Bevorzugt eines, das in diesem Lauf noch nicht dran war, damit man über mehrere Läufe alle sieht.
 * null = der Sektor hat keine Bonus-Etappe (z. B. der letzte, danach kommt der Abspann).
 */
function pickBonus() {
  if (G.mode == 'rush') return null; // Bossjagd ohne Bonus-Etappen
  const list = (PAL.bonus || []).filter(id => BONUS_GAMES[id]);
  if (!list.length) return null;
  const used = G.bonusUsed || (G.bonusUsed = []),
    fresh = list.filter(id => !used.includes(id));
  return pick(fresh.length ? fresh : list);
}
/** Läuft gerade eine Bonus-Etappe? (auch beim Gast, aus dem Schnappschuss) */
const inBonus = () => !!(G && G.phase == 'bonus' && G.bo);
/** Dürfen die Schiffe in der Etappe schießen? Nur Minispiele mit fire: true. */
const bonusNoFire = () => inBonus() && !BONUS_GAMES[G.bo.id].fire;
/** Anteil der Etappe, der schon vorbei ist (0 bis 1), für steigendes Tempo. */
const bonusProgress = bo => clamp(bo.t / bo.dur, 0, 1);
/** Werden gerade neue Objekte erzeugt? (nicht in der Anleitung am Anfang und nicht kurz vor Schluss) */
const bonusSpawning = bo => bo.t > BONUS_LEAD && bo.t < bo.dur - BONUS_TAIL;

/**
 * Projektion aus der Tiefe: Punkt (x, y) auf der Spielebene in Tiefe z (0 bis 1).
 * Ergebnis: Bildposition in logischen Koordinaten und Maßstab s (1 = volle Größe auf der Spielebene).
 */
function bonusProj(x, y, z) {
  const s = 1 / (1 + (Math.max(0, z) / BONUS_Z) * BONUS_DEPTH);
  return { x: BONUS_VP.x + (x - BONUS_VP.x) * s, y: BONUS_VP.y + (y - BONUS_VP.y) * s, s };
}

/** Gutschrift auf das Bonus-Konto mit schwebender Zahl. */
function bonusGain(v, x, y, c = '#ffe9a8') {
  G.bo.cash += v;
  fText(x, y, '+' + v, c);
}

/**
 * Pilot p wird in der Bonus-Etappe getroffen: kein Schaden am Schild, aber er trudelt kurz
 * und ein Teil der bisher gesammelten Bonus-Credits geht verloren.
 */
function bonusHit(p) {
  if (!alive(p) || p.inv > 0 || p.stun > 0 || G.god) return;
  const bo = G.bo,
    loss = Math.round(bo.cash * BONUS_LOSS);
  bo.cash -= loss;
  bo.hits++;
  p.stun = BONUS_STUN;
  p.inv = BONUS_STUN + 0.8;
  p.hf = 0.15;
  // Das Schiff wird zur Seite geschleudert (Richtung zufällig, damit es nicht in die Wand fliegt: zur Mitte hin)
  p.svx = (p.x < W / 2 ? 1 : -1) * R(90, 160);
  p.svy = R(40, 90);
  sfx('hurt');
  pfxNet('hurt', p.x, p.y, p.c);
  if (loss > 0) fText(p.x, p.y - 24, '-' + loss, '#ff6b6b');
}

/**
 * Trudeln nach einem Treffer (aus updPlayers in js/player.js). Gibt true zurück, solange das Schiff
 * nicht steuerbar ist: Es treibt mit abklingendem Schwung und dreht sich (gezeichnet in drawPlayer).
 */
function bonusStun(p, dt) {
  if (!(p.stun > 0)) return bonusHold(p, dt);
  p.stun -= dt;
  p.x = clamp(p.x + p.svx * dt, 14, W - 14);
  p.y = clamp(p.y + p.svy * dt, 64, H - 24);
  p.svx *= 1 - dt * 2.5;
  p.svy *= 1 - dt * 2.5;
  return true;
}

/* ---------- Ablauf ---------- */

/** Startet das Minispiel id als Bonus-Etappe (nach dem Sturzflug, Auswahl mit pickBonus). */
function startBonus(id) {
  const game = BONUS_GAMES[id];
  G.bonusUsed = [...(G.bonusUsed || []), id];
  Object.assign(G, {
    phase: 'bonus',
    en: [],
    eb: [],
    pb: [],
    pk: [],
    boss: null,
    bo: {
      id,
      t: 0, // Zeit seit Beginn
      dur: game.dur || BONUS_DUR,
      cash: 0, // gesammelte Bonus-Credits (nach Abzügen)
      max: 0, // Credits, die bis jetzt höchstens erreichbar waren (für die Medaille)
      hits: 0, // Treffer insgesamt
      spawn: 0, // Zeit bis zum nächsten Objekt (jedes Minispiel nutzt sie selbst)
      it: [], // Objekte des Minispiels
      end: 0, // > 0: Abrechnung läuft
      medal: -1,
      mult: 1 // Kombo-Faktor (nur Schießstand)
    }
  });
  sectorReset(); // keine Hindernisse und Pfützen aus dem Sektor mitnehmen
  WK = 0; // freier Raum ohne Wände (nach dem Boss ohnehin 0, wichtig für den Testsprung)
  G.banner = 0;
  for (const p of G.players) {
    p.stun = 0;
    p.inv = Math.max(p.inv, 1.5);
    if (!p.out && p.dead <= 0) {
      p.x = G.n == 1 ? W / 2 : W / 2 + (p.i ? 60 : -60);
      p.y = H - 110;
    }
  }
  game.start(G.bo);
  setSong('bonus'); // eigenes Stück für alle Bonus-Etappen (js/audio.js)
  sfx('start');
}

/** Ein Bild der Bonus-Etappe (aus update() in js/main.js). Gibt true zurück, wenn es danach zum Händler geht. */
function updBonus(dt) {
  const bo = G.bo,
    game = BONUS_GAMES[bo.id];
  bo.t += dt;
  if (bo.end > 0) {
    bo.end -= dt;
    return bo.end <= 0;
  }
  game.update(bo, dt);
  if (bo.t >= bo.dur) finishBonus(bo);
  return false;
}

/** Zeit ist um: Medaille nach Anteil der erreichbaren Credits, Zuschlag, alles in die gemeinsame Kasse. */
function finishBonus(bo) {
  const share = bo.max ? bo.cash / bo.max : 0;
  bo.share = Math.round(share * 100);
  bo.medal = -1;
  // Ein Minispiel kann eigene Schwellen haben (medal: [Bronze, Silber, Gold] als Anteil), sonst gelten BONUS_MEDAL
  const mins = BONUS_GAMES[bo.id].medal || BONUS_MEDAL.map(m => m.min);
  mins.forEach((min, k) => {
    if (share >= min) bo.medal = k;
  });
  bo.add = bo.medal >= 0 ? BONUS_MEDAL[bo.medal].add : 0;
  bo.it = [];
  G.cash += bo.cash + bo.add;
  bo.end = BONUS_RESULT_T;
  sfx('clear');
  if (bo.medal >= 0) sfx(bo.medal == 2 ? 'ready' : 'select');
  metaBonusEnd(bo); // Bestenliste je Minispiel, Abzeichen (js/meta.js)
}

/** Nach der Bonus-Etappe (oder ohne eine): letzter Sektor → Abspann, sonst Sternenkarte (Bossjagd: Händler). */
function afterSector() {
  // Bonus-Arcade: nach dem Minispiel zurück in die Auswahl
  if (G.mode == 'arcade') {
    toTitle();
    openArcade();
    return;
  }
  if (lastStage() && !G.loop) return winGame();
  return G.mode == 'rush' ? openShop() : openMap(); // js/starmap.js
}

/**
 * Minispiele, die das Schiff selbst bewegen (z. B. Schleuderbahn: kreisen auf der Bahn, Schleuderflug), tragen
 * hold(bo, p, dt, c) ein; true = die normale Steuerung setzt in diesem Bild aus. Aus bonusStun (vor der Steuerung).
 */
function bonusHold(p, dt) {
  if (!inBonus() || G.bo.end > 0) return false;
  const game = BONUS_GAMES[G.bo.id];
  return !!(game.hold && game.hold(G.bo, p, dt, IN[p.i]));
}

/* ---------- Zeichnen (Welt) ---------- */

/** Objekte hinter den Schiffen (fern) oder davor (front = true, schon fast auf der Ebene). */
function drawBonusWorld(front) {
  if (!inBonus()) return;
  BONUS_GAMES[G.bo.id].draw(G.bo, front);
  drawBonusDemo(G.bo, front); // Vorführbild in den ersten Sekunden (Signal-System unten)
}

/**
 * Ein Bild aus der Tiefe zeichnen: Mitte (x, y) und Tiefe z, Bildgröße size Spielpixel auf der Ebene.
 * Weit hinten liegt Dunst darüber (a sinkt), damit nahe Objekte klar herausstechen.
 */
function bonusImg(img, x, y, z, size, o = {}) {
  const q = bonusProj(x, y, z),
    w = size * q.s;
  gxImg(img, lx(q.x) - w / 2, lx(q.y) - w / 2, { w, h: w, a: (o.a ?? 1) * (0.35 + 0.65 * (1 - z / BONUS_Z)), tint: o.tint });
  return q;
}

/**
 * Zielmarke auf der Spielebene für einen Ring aus der Tiefe (Phil, 2026-12-10: "deutlich vorher zeigen,
 * wo man durchfliegen kann"). Steht ab dem Erscheinen des Rings genau dort, wo er die Ebene erreicht:
 * Mitte (x, y) und Fangradius r in logischen Koordinaten, sq = Stauchung der Ellipse (1 = Kreis).
 * near (0 bis 1) = wie weit der Ring schon heran ist. Ein heller Anzeigering startet doppelt so groß und
 * zieht sich bis zum Durchflug auf den Fangkreis zusammen, so sieht man auch, WANN man drin sein muss.
 * Kurz vorher blinkt die Marke. Nur hinter den Schiffen zeichnen (front = false).
 */
function bonusGateMark(x, y, r, sq, col, near) {
  const X = lx(x),
    Y = lx(y),
    rr = lx(r),
    shrink = rr * (1 + (1 - near)); // Anzeigering: 2 × Fangradius → 1 × Fangradius
  // Feine Leitlinie vom anfliegenden Ring zur Marke, solange er noch weit weg ist (welcher Ring wohin gehört)
  if (near < 0.75) {
    const q = bonusProj(x, y, BONUS_Z * (1 - near));
    gxLine(lx(q.x), lx(q.y), X, Y, 1, col, 0.18 * (1 - near / 0.75));
  }
  // Schwacher Schein auf dem Boden und der Fangkreis in voller Größe
  gxGlow(X, Y, rr * 1.15, col, 0.1 + near * 0.2);
  gxRing(X, Y, rr, rr * sq, col, 0.45 + near * 0.45);
  // Kleines Fadenkreuz in der Mitte
  gxRect(X - 3, Y, 7, 1, col, 0.4 + near * 0.4);
  gxRect(X, Y - 2, 1, 5, col, 0.4 + near * 0.4);
  gxRing(X, Y, shrink, shrink * sq, '#ffffff', 0.2 + near * 0.35);
  // Kurz vor dem Durchflug: hell blinken
  if (near > 0.8 && ((tt * 10) | 0) % 2) gxRing(X, Y, rr - 1, (rr - 1) * sq, '#ffffff', 0.8);
}

/* ---------- Signal-System: gemeinsame Zielsprache aller Minispiele (ab v0.6.28) ----------
   Damit "hin" und "weg" in allen Bonus-Etappen gleich aussehen, ganz ohne Schrift:
   - Landemarke (bonusMark): gutes Ziel aus der Tiefe. Ring in Zielfarbe genau am Ankunftsort, ein heller
     Anzeigering zieht sich von doppelter auf Fanggröße zusammen, eine Scheibe füllt sich, zuletzt blinkt sie weiß.
   - Schatten (bonusShadow): Gefahr aus der Tiefe. Dunkle Scheibe mit Zackenrand in Warnrot, nie ein Ring,
     damit Gut und Böse schon an der Form unterscheidbar sind.
   - Fallfaden (bonusThread): Linie vom Objekt in der Tiefe zu seiner Marke (welches Objekt gehört wohin).
   - Kettenlinie (bonusChainLine): Ziele, die nacheinander kommen, verbindet eine schwache Linie in Reihenfolge.
   - Randpfeil (bonusEdgeArrow): Ziel kommt gleich von oben ins Bild.
   - Pilotenfarbe (bonusPilotCol): Koop-Ziele, die einem Piloten gehören, tragen seine Farbe.
   - Klang (bonusCue): kurzer Ton, wenn ein Ziel oder eine Gefahr erscheint.
   - Vorführbild (bonusDemo…): in den ersten Sekunden fliegt ein Geisterschiff die Kernhandlung vor.
   Alles ist reine Optik aus dem synchronisierten Zustand (G.bo) und läuft beim Gast genauso.
   In "Klassisch" bleiben Formen und Farben, nur das Glühen (gxGlow) fällt weg. */

/** Goldfarbe gemeinsamer Ziele, Warnrot der Gefahren und Weiß des Geisterschiffs. */
const BONUS_GOLD = '#ffd25e',
  BONUS_WARN = '#ff4a5a',
  BONUS_GHOST = '#c8ffff';
/** Ab welcher Nähe (0 bis 1) ein Fallfaden verschwindet und ab wann eine Marke blinkt. */
const BONUS_THREAD_END = 0.8,
  BONUS_BLINK = 0.85;

/** Farbe von Pilot i (Wolf Cyan, Rabe Bernstein), wie die Schiffe (mkP in js/game.js). */
const bonusPilotCol = i => (i ? '#ffb02e' : '#38e8ff');

/**
 * Landemarke für ein gutes Ziel auf der Spielebene: Mitte (x, y) und Fangradius r in logischen Koordinaten,
 * near (0 bis 1) = wie weit das Objekt schon heran ist, col = Zielfarbe, sq = Stauchung der Ellipse
 * (Boden ist gekippt, 0,6 wirkt wie ein liegender Kreis). Hinter den Schiffen zeichnen (front = false).
 */
function bonusMark(x, y, r, near, col = BONUS_GOLD, sq = 0.6) {
  const X = lx(x),
    Y = lx(y),
    rr = lx(r),
    show = lx(r) * (1 + (1 - near) * 1.4); // Anzeigering: 2,4 × Fangradius → 1 ×
  gxCircle(X, Y, rr * near, col, 0.1 + 0.25 * near); // gefüllte Scheibe wächst mit der Nähe
  gxRing(X, Y, rr, rr * sq, col, 0.35 + 0.5 * near); // Fangkreis
  gxRing(X, Y, show, show * sq, '#ffffff', 0.15 + 0.35 * near); // zieht sich zusammen: WANN man drin sein muss
  gxRect(X - 1, Y, 3, 1, '#ffffff', 0.3 + 0.5 * near); // kleiner Mittelpunkt
  gxGlow(X, Y, rr + 4, col, 0.1 + 0.3 * near);
  if (near > BONUS_BLINK && ((tt * 10) | 0) % 2) gxRing(X, Y, rr - 1, (rr - 1) * sq, '#ffffff', 0.9);
}

/**
 * Schatten einer Gefahr auf der Spielebene: Mitte (x, y), Trefferradius r (logisch), near (0 bis 1).
 * Dunkle Scheibe, die wächst, mit langsam drehendem Zackenrand in Warnrot; kurz vor dem Einschlag weiß blinkend.
 */
function bonusShadow(x, y, r, near, col = BONUS_WARN, sq = 0.6) {
  const X = lx(x),
    Y = lx(y),
    rr = lx(r),
    k = 0.4 + 0.6 * near; // Schatten wächst
  gxCircle(X, Y, rr * k, '#000000', 0.2 + 0.4 * near);
  // Zackenrand: kurze Striche nach außen, wie Stacheln
  for (let j = 0; j < 10; j++) {
    const a = (j / 10) * TAU + tt * 0.8,
      c = Math.cos(a),
      s = Math.sin(a);
    gxLine(X + c * rr * 0.8, Y + s * rr * 0.8 * sq, X + c * rr * 1.15, Y + s * rr * 1.15 * sq, 1, col, 0.3 + 0.6 * near);
  }
  if (near > BONUS_BLINK && ((tt * 12) | 0) % 2) gxRing(X, Y, rr + 2, (rr + 2) * sq, '#ffffff', 0.7);
}

/** Fallfaden: Linie vom Objekt in Tiefe z zu seiner Marke (x, y), solange es noch weit weg ist. */
function bonusThread(x, y, z, col = BONUS_GOLD) {
  const near = 1 - z / BONUS_Z;
  if (near > BONUS_THREAD_END) return;
  const q = bonusProj(x, y, z);
  gxLine(lx(q.x), lx(q.y), lx(x), lx(y), 1, col, 0.4 * (1 - near / BONUS_THREAD_END));
}

/**
 * Kettenlinie: verbindet Ziele in der Reihenfolge ihrer Ankunft (list = Objekte mit x, y, z), damit man eine
 * Flugbahn liest statt einzelner Punkte. Weit auseinanderliegende Ziele (gap) gehören nicht zur selben Kette.
 */
function bonusChainLine(list, col = BONUS_GOLD, gap = 160) {
  const s = list.filter(o => o.z < BONUS_Z).sort((a, b) => a.z - b.z);
  for (let i = 0; i + 1 < s.length; i++) {
    const a = s[i],
      b = s[i + 1];
    if (Math.hypot(a.x - b.x, a.y - b.y) < gap) gxLine(lx(a.x), lx(a.y), lx(b.x), lx(b.y), 1, col, 0.3);
  }
}

/**
 * Randpfeil am oberen Bildrand bei x: ein Ziel kommt gleich von oben ins Bild. k (0 bis 1) = wie nah es schon ist.
 * Für Minispiele, deren Ziele von oben hereintreiben (Kapseln, Kugeln, Brunnen, Bänder).
 */
function bonusEdgeArrow(x, k, col = BONUS_GOLD) {
  const X = lx(clamp(x, 20, W - 20)),
    Y = 6 + (((tt * 4) | 0) % 2); // leichtes Zucken nach unten
  for (let j = 0; j < 4; j++) gxRect(X - 3 + j, Y + j, 7 - j * 2, 1, col, 0.4 + 0.5 * k);
  gxGlow(X, Y + 2, 6, col, 0.3 * k);
}

/** Klang beim Erscheinen: gutes Ziel (good = true) oder Gefahr. Gastgeber und Gast hören ihn über die Klang-Ereignisse. */
function bonusCue(good) {
  sfx(good ? 'chime' : 'tick');
}

/* ---------- Vorführbild ohne Text (ab v0.6.28) ----------
   In den ersten Sekunden (BONUS_LEAD, bevor Objekte erscheinen) fliegt ein halbdurchsichtiges Geisterschiff mit
   Nachbildern die Kernhandlung vor, auf einer gepunkteten Bahn: zu einem Ziel, an einer Gefahr vorbei, bei
   Waffen-Spielen mit Schüssen. Zu zweit fliegen zwei Geister in den Pilotenfarben den Koop-Kniff vor.
   Jedes Minispiel beschreibt sein Vorführbild mit demo(two):
     { paths: [[[x, y], …], …]  Bahn je Geist (Stützpunkte, logische Koordinaten, ein oder zwei Geister)
       good: [{ x, y, r, at, k, who }]  Ziele: at = Bahnfortschritt (0 bis 1), wann der Geist es erreicht,
                                         k = 'mark' (Landemarke) | 'gate' (Ring) | 'item' (schwebendes Ding)
                                         | 'lane' (Lichtbahn am Boden, r = halbe Breite, ab v0.6.29),
                                         who = Pilot (Farbe) oder weglassen (gold)
                                         col = eigene Farbe (optional, ab v0.6.34, Vorrang vor who)
       bad: [{ x, y, r, at, k }]          Gefahren: k = 'shadow' (aus der Tiefe) | 'bolt' (senkrechte Säule)
       fire: true                         Geister schießen (Waffen-Spiele) }
   Ohne demo zeigt bonusDemoSimple das Grundmuster "Ziel holen, Gefahr meiden". */

/** Zeitfenster des Vorführbilds in Sekunden (Etappenzeit bo.t). */
const BONUS_DEMO = { from: 0.15, to: BONUS_LEAD - 0.1 };

/**
 * Einfaches Vorführbild aus einer Vorlage, für Minispiele ohne eigenes: Ziel der Art k ('mark', 'gate', 'item')
 * bei (W/2 + dx, y), Gefahr der Art bad ('shadow', 'bolt' oder null) auf der anderen Seite, fire = Geister schießen.
 * Zu zweit: together = beide Geister zum selben Ziel (Koop-Kniff "gemeinsam"), sonst jeder zu seinem eigenen,
 * gespiegelten Ziel in seiner Farbe.
 */
function bonusDemoSimple(two, o) {
  const y0 = H - 110,
    k = o.k || 'mark',
    r = o.r || 32,
    dx = o.dx ?? 170,
    y = o.y ?? H * 0.55,
    bad = o.bad === null ? [] : [o.bad == 'bolt' ? { x: W / 2 - dx * 0.5, at: 0.55, k: 'bolt' } : { x: W / 2 - dx * 0.6, y: y0 - 70, r: 26, at: 0.55, k: 'shadow' }];
  if (!two) return { paths: [[[W / 2, y0], [W / 2 + dx * 0.4, y0 - 60], [W / 2 + dx, y]]], good: [{ x: W / 2 + dx, y, r, at: 1, k }], bad, fire: o.fire };
  if (o.together)
    return {
      paths: [
        [[W / 2 - 60, y0], [W / 2 + dx - 30, y + 30]],
        [[W / 2 + 60, y0], [W / 2 + dx + 30, y + 30]]
      ],
      good: [{ x: W / 2 + dx, y, r, at: 1, k }],
      bad,
      fire: o.fire
    };
  return {
    paths: [
      [[W / 2 - 60, y0], [W / 2 - dx, y]],
      [[W / 2 + 60, y0], [W / 2 + dx, y]]
    ],
    good: [
      { x: W / 2 - dx, y, r, at: 1, k, who: 0 },
      { x: W / 2 + dx, y, r, at: 1, k, who: 1 }
    ],
    bad: o.bad === null ? [] : [o.bad == 'bolt' ? { x: W / 2, at: 0.55, k: 'bolt' } : { x: W / 2, y: y0 - 80, r: 26, at: 0.55, k: 'shadow' }],
    fire: o.fire
  };
}

/** Punkt auf einer Bahn aus Stützpunkten bei Fortschritt u (0 bis 1), gleichmäßig nach Länge. */
function bonusPathAt(pts, u) {
  if (pts.length < 2) return { x: pts[0][0], y: pts[0][1] };
  const seg = [];
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(l);
    len += l;
  }
  let d = clamp(u, 0, 1) * len;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i == seg.length - 1) {
      const k = seg[i] ? clamp(d / seg[i], 0, 1) : 0;
      return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k };
    }
    d -= seg[i];
  }
}

/** Fortschritt des Vorführbilds (0 bis 1), oder -1, wenn es gerade nicht läuft. Weich anfahren und abbremsen. */
function bonusDemoU(bo) {
  if (bo.end || bo.t < BONUS_DEMO.from || bo.t > BONUS_DEMO.to) return -1;
  const u = (bo.t - BONUS_DEMO.from) / (BONUS_DEMO.to - BONUS_DEMO.from);
  return u * u * (3 - 2 * u);
}

/**
 * Zeichnet das Vorführbild (aus drawBonusWorld). Hinten (front = false): Bahn, Ziele und Gefahren am Boden.
 * Vorne: Geisterschiffe mit Nachbildern. Ziele verschwinden mit einem Lichtring, sobald der Geist sie erreicht hat.
 */
function drawBonusDemo(bo, front) {
  const u = bonusDemoU(bo);
  if (u < 0) return;
  const game = BONUS_GAMES[bo.id],
    two = G.n > 1,
    d = game.demo ? game.demo(two) : bonusDemoSimple(two, {}),
    fade = Math.min(1, (bo.t - BONUS_DEMO.from) * 4, (BONUS_DEMO.to - bo.t) * 4); // sanft ein- und ausblenden
  if (!front) {
    for (const g of d.good || []) {
      // Eigene Farbe g.col (z. B. eisblaues Kühlbecken im Glutlauf, ab v0.6.34) vor Pilotenfarbe und Gold
      const col = g.col || (g.who !== undefined ? bonusPilotCol(g.who) : BONUS_GOLD),
        near = clamp(u / Math.max(0.01, g.at), 0, 1);
      if (u >= g.at) {
        // Erreicht: kurzer Lichtring, der aufgeht
        const k = clamp((u - g.at) * 6, 0, 1),
          r = lx(g.r) * (1 + k);
        if (k < 1) gxRing(lx(g.x), lx(g.y), r, r * 0.6, '#ffffff', (1 - k) * fade);
        continue;
      }
      if (g.k == 'gate') bonusGateMark(g.x, g.y, g.r, 0.62, col, near);
      else if (g.k == 'lane') locksLane(g.x, g.r, near, col); // Lichtbahn einer Lücke (Schleusenflucht)
      else if (g.k == 'item') {
        gxCircle(lx(g.x), lx(g.y), 4, col, fade);
        gxGlow(lx(g.x), lx(g.y), 12, col, 0.5 * fade);
      } else bonusMark(g.x, g.y, g.r, near, col);
    }
    for (const b of d.bad || []) {
      const near = clamp(u / Math.max(0.01, b.at), 0, 1);
      if (b.k == 'bolt') {
        // Senkrechte Gefahr: flackernde Warnlinie, dann kurz die Säule
        if (u < b.at) {
          if (((tt * 10) | 0) % 2) gxLine(lx(b.x), 0, lx(b.x), LH, 1, '#ffe14a', (0.3 + near * 0.5) * fade);
        } else if (u < b.at + 0.12) gxRect(lx(b.x) - 3, 0, 6, LH, '#ffe14a', 0.6 * fade);
      } else if (u < b.at) bonusShadow(b.x, b.y, b.r, near);
      else if (u < b.at + 0.12) gxCircle(lx(b.x), lx(b.y), lx(b.r), BONUS_WARN, 0.5 * fade); // Einschlag ins Leere
    }
    // Gepunktete Bahn voraus
    for (const pts of d.paths)
      for (let k = 0; k <= 28; k++) {
        const v = k / 28;
        if (v < u) continue;
        const q = bonusPathAt(pts, v);
        gxRect(snap(lx(q.x)) - 1, snap(lx(q.y)) - 1, 2, 2, '#ffffff', 0.7 * fade);
      }
    return;
  }
  // Geisterschiffe: vier Nachbilder und das Schiff selbst, aufgehellt; zu zweit in Pilotenfarbe
  d.paths.forEach((pts, i) => {
    const s = shipSprites(two ? i : 0)[2],
      tint = two ? bonusPilotCol(i) : BONUS_GHOST;
    for (let j = 4; j >= 0; j--) {
      const q = bonusPathAt(pts, u - j * 0.06),
        a = (j ? 0.1 * (5 - j) / 5 : 0.55) * fade;
      gxImg(s.img, lx(q.x) - (s.w >> 1), lx(q.y) - (s.h >> 1), { a, tint });
    }
    const q = bonusPathAt(pts, u);
    gxGlow(lx(q.x), lx(q.y), 16, tint, 0.45 * fade);
    // Waffen-Spiele: kurze Schussstriche nach oben im Takt
    if (d.fire && ((tt * 8) | 0) % 2) gxRect(snap(lx(q.x)), lx(q.y) - 22, 1, 8, '#ffffff', 0.8 * fade);
  });
}

/* ---------- Zeichnen (Anzeige) ---------- */

/** Titel, Anleitung, Zeitbalken, Bonus-Konto und Abrechnung (2D-Ebene, aus drawPlay in js/ui.js). */
function drawBonusHUD() {
  if (!inBonus()) return;
  const bo = G.bo,
    game = BONUS_GAMES[bo.id];
  // Schmaler Zeitbalken oben
  const left = 1 - bonusProgress(bo);
  ctx.fillStyle = '#ffffff22';
  ctx.fillRect(W / 2 - 160, 14, 320, 4);
  ctx.fillStyle = left < 0.2 && ((tt * 4) | 0) % 2 ? '#ff6b6b' : PAL.acc;
  ctx.fillRect(W / 2 - 160, 14, 320 * left, 4);
  // Bonus-Konto
  if (!bo.end) txt('BONUS ◆ ' + bo.cash, W / 2, 40, 16, '#ffd25e');
  if (!bo.end && game.chain) drawGalleryChain(bo); // Faktor als Lichtkette (Schießstand)
  else if (!bo.end && bo.mult > 1) txt('x' + bo.mult, W / 2 + 110, 40, 16, PAL.rim);
  // Titel in den ersten Sekunden, oben, damit das Vorführbild darunter frei bleibt. Eine Anleitung in Worten
  // gibt es nicht mehr (v0.6.28): Was zu tun ist, zeigt das Geisterschiff (drawBonusDemo).
  if (bo.t < BONUS_LEAD + 0.8 && !bo.end) {
    ctx.globalAlpha = Math.min(1, (BONUS_LEAD + 0.8 - bo.t) * 1.5);
    txt('BONUS-ETAPPE', W / 2, H * 0.2 - 24, 18, PAL.rim);
    txt(game.name, W / 2, H * 0.2 + 10, 32, '#fff');
    ctx.globalAlpha = 1;
  }
  // Abrechnung
  if (bo.end > 0) {
    ctx.globalAlpha = Math.min(1, bo.end * 2, (BONUS_RESULT_T - bo.end) * 3);
    txt('BONUS-ETAPPE BEENDET', W / 2, H / 2 - 60, 24, PAL.acc);
    txt('Bonus-Credits ◆ ' + bo.cash, W / 2, H / 2 - 22, 16, '#ffe9a8');
    if (bo.medal >= 0) {
      const m = MEDAL[bo.medal]; // Farben und Namen wie bei der Sektor-Wertung (js/weapons.js)
      txt(m.n, W / 2, H / 2 + 14, 24, m.c);
      txt('Medaille +' + bo.add, W / 2, H / 2 + 42, 14, m.c, undefined, 600);
    } else txt('Keine Medaille', W / 2, H / 2 + 14, 16, '#9aa8b6', undefined, 600);
    ctx.globalAlpha = 1;
  }
}

/* ======================================================================================
   Die Minispiele. Jedes hat:
   name                                  Titel (deutsch, Übersetzung in js/i18n.js); eine Anleitung in Worten gibt es
                                         seit v0.6.28 nicht mehr, sie zeigt das Vorführbild (demo, siehe Signal-System)
   fire                                  true = Schiffe schießen (sonst reines Fliegen)
   tilt                                  Neigung des Mode-7-Bodens während der Etappe (js/mode7.js)
   cam(bo)                               optional: { rot, zoom, boost } zusätzlich für die Mode-7-Kamera (Drehung,
                                         Zoom, Zusatztempo des Bodens; boost ab v0.6.29)
   dur                                   optional: eigene Dauer in Sekunden (sonst BONUS_DUR)
   demo(two)                             optional: Vorführbild ohne Text (siehe Signal-System), sonst Grundmuster
   noBand                                optional: true = Energieband zwischen den Schiffen nicht zeichnen (ab v0.6.34)
   hold(bo, p, dt, c)                    optional: bewegt Schiff p selbst, true = normale Steuerung setzt aus (bonusHold)
   start(bo), update(bo, dt), draw(bo, front)
   ====================================================================================== */

const BONUS_GAMES = {
  /* ---------- Sporenregen (Brutnest) ----------
     Sporenkapseln stürzen aus der Tiefe auf die Spielebene. Ein Ring am Boden zeigt vorher,
     wo sie aufschlagen. Leuchtkugeln treiben von oben herab: zu zweit zählen sie nur, wenn
     beide Schiffe gleichzeitig nah dran sind (Leine zwischen den Schiffen), solo reicht eines. */
  spores: {
    name: 'Sporenregen',
    fire: false,
    tilt: 0.6,
    demo: two => bonusDemoSimple(two, { k: 'item', y: H * 0.45, together: true }), // Leuchtkugel holen, zu zweit gemeinsam
    start(bo) {
      bo.orbT = 3; // Zeit bis zur nächsten Leuchtkugel
    },
    update(bo, dt) {
      const prog = bonusProgress(bo);
      // Sporen: zuerst etwa jede Sekunde, gegen Ende fast doppelt so oft
      bo.spawn -= dt;
      if (bonusSpawning(bo) && bo.spawn <= 0) {
        bo.spawn = 1.0 - prog * 0.5;
        // Jede zweite Spore zielt auf einen Piloten (mit Streuung), die anderen landen irgendwo
        const live = G.players.filter(alive),
          aim = live.length && Math.random() < 0.5 ? pick(live) : null;
        bo.it.push({
          k: 'spore',
          x: aim ? clamp(aim.x + R(-50, 50), 50, W - 50) : R(50, W - 50),
          y: aim ? clamp(aim.y + R(-40, 40), 120, H - 40) : R(140, H - 40),
          z: BONUS_Z,
          v: BONUS_Z / (1.7 - prog * 0.4) // Flugzeit 1,7 s, gegen Ende 1,3 s
        });
      }
      // Leuchtkugeln: alle 3,5 s eine, treibt langsam von oben herab
      bo.orbT -= dt;
      if (bonusSpawning(bo) && bo.orbT <= 0) {
        bo.orbT = 3.5;
        const v = G.n > 1 ? 30 : 20;
        bo.max += v;
        bo.it.push({ k: 'orb', x: R(120, W - 120), y: 40, z: 0, v, near: 0 });
      }
      for (const o of bo.it) {
        if (o.k == 'spore') {
          o.z -= o.v * dt;
          if (o.z <= 0) {
            // Aufschlag: alle Schiffe im Umkreis trudeln
            o.dead = 1;
            explode(o.x, o.y, 14, '#9cff6a');
            sfx('boom');
            for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < 44) bonusHit(p);
          }
        } else if (o.k == 'orb') {
          o.y += 38 * dt;
          o.x += Math.sin(bo.t * 1.3 + o.v) * 20 * dt;
          const live = G.players.filter(alive),
            close = live.filter(p => Math.hypot(p.x - o.x, p.y - o.y) < (G.n > 1 ? 80 : 34));
          // Wie viele Schiffe nötig sind: zu zweit beide (fällt einer aus, reicht der andere)
          const need = Math.max(1, live.length);
          o.near = close.length;
          if (close.length >= need) {
            o.dead = 1;
            bonusGain(o.v, o.x, o.y);
            sfx('pickPower');
            pfxNet('hit', o.x, o.y);
          }
          if (o.y > H + 20) o.dead = 1;
        }
      }
      bo.it = bo.it.filter(o => !o.dead);
    },
    draw(bo, front) {
      for (const o of bo.it) {
        if (o.k == 'spore') {
          const near = 1 - o.z / BONUS_Z;
          if (!front) {
            // Aufschlagring am Boden: wird kräftiger und enger, je näher die Spore kommt
            const r = 22 - near * 6,
              blink = o.z < 30 && ((tt * 14) | 0) % 2;
            gxRing(lx(o.x), lx(o.y), r, r * 0.55, blink ? '#ffffff' : '#9cff6a', 0.25 + near * 0.6);
            gxGlow(lx(o.x), lx(o.y), 10 + near * 8, '#9cff6a', near * 0.35);
            if (o.z > 25) bonusImg(SP.sporeB.img, o.x, o.y, o.z, 44);
          } else if (o.z <= 25) {
            const q = bonusImg(SP.sporeB.img, o.x, o.y, o.z, 44);
            gxGlow(lx(q.x), lx(q.y), 14, '#c6ff5e', 0.4);
          }
        } else if (o.k == 'orb' && !front) {
          const x = lx(o.x),
            y = lx(o.y),
            pulse = 0.5 + 0.5 * Math.sin(tt * 6 + o.x);
          gxGlow(x, y, 16 + pulse * 6, '#ffd25e', 0.5 + pulse * 0.3);
          gxCircle(x, y, 5, '#ffd25e');
          gxCircle(x - 1, y - 1, 2, '#ffffff');
          // Zu zweit: Leine zu jedem Schiff, das schon nah genug ist
          if (G.n > 1)
            for (const p of G.players)
              if (alive(p) && Math.hypot(p.x - o.x, p.y - o.y) < 80) gxLine(x, y, lx(p.x), lx(p.y), 1, p.c, 0.7);
          // Fangbereich andeuten
          gxRing(x, y, G.n > 1 ? 40 : 17, G.n > 1 ? 40 : 17, '#ffd25e', 0.2 + o.near * 0.25);
        }
      }
    }
  },

  /* ---------- Strömungsritt (Tiefenschlund, ab v0.6.33 als Strömungsband) ----------
     Werte in RIDE und RING_* (über BONUS_GAMES). Eine Strömung zieht quer durch den Schlund: Leuchtstreifen am Boden
     zeigen Richtung und Stärke, sie schiebt die Schiffe sichtbar zur Seite, und die Mode-7-Kamera neigt sich mit.
     Gasringe kommen als Ketten aus der Tiefe, jede Kette folgt der Strömung in einer weichen Kurve; eine Kettenlinie
     verbindet die Zielmarken, so liest man die Bahn schon Sekunden vorher. Wer die Strömung reitet, trifft fast von
     selbst; wer gegenhalten muss (Blitzsäule), verliert den Faden. Eine ganz durchflogene Kette gibt einen Zuschlag.
     Doppelketten (violett) laufen als zwei Bahnen nebeneinander: zu zweit zählt ein Paar nur, wenn jeder Pilot durch
     einen der beiden Ringe fliegt, allein genügt einer. Zwischen zwei Ketten dreht die Strömung.
     Blitzsäulen kündigen sich als flackernder Strich an; sie schlagen nie dort ein, wo gerade ein Ring ankommt. */
  rings: {
    name: 'Strömungsritt',
    fire: false,
    // Medaillen (v0.6.33, tools/balance.mjs bonus rings): siehe RIDE.medal
    medal: RIDE.medal,
    tilt: 0.7,
    /** Mode-7-Kamera: neigt sich mit der Strömung (bo.cur ist synchron, beim Gast rollt der Boden genauso). */
    cam(bo) {
      return { rot: -(bo.cur / RIDE.cur[1]) * RIDE.roll, boost: Math.abs(bo.cur) * 0.6 };
    },
    /**
     * Vorführbild: allein reitet der Geist eine Kette aus drei Ringen mit der Strömung nach rechts und lässt die
     * Blitzsäule links liegen; zu zweit nimmt jeder Geist eine Bahn der Doppelkette in seiner Farbe.
     */
    demo(two) {
      const y0 = H - 110,
        gate = (x, y, at, who) => ({ x, y, r: RING_R, at, k: 'gate', who }),
        bolt = [{ x: W / 2 - 150, at: 0.5, k: 'bolt' }];
      if (!two)
        return {
          paths: [[[W / 2, y0], [W / 2 + 60, H - 190], [W / 2 + 130, H - 230], [W / 2 + 200, H - 250]]],
          good: [gate(W / 2 + 60, H - 190, 0.42), gate(W / 2 + 130, H - 230, 0.72), gate(W / 2 + 200, H - 250, 1)],
          bad: bolt
        };
      const lane = (i, s) => [[W / 2 + s * 60, y0], [W / 2 + s * RIDE.duoGap + 40, H - 200], [W / 2 + s * RIDE.duoGap + 110, H - 240]];
      return {
        paths: [lane(0, -1), lane(1, 1)],
        good: [
          gate(W / 2 - RIDE.duoGap + 40, H - 200, 0.6, 0),
          gate(W / 2 - RIDE.duoGap + 110, H - 240, 1, 0),
          gate(W / 2 + RIDE.duoGap + 40, H - 200, 0.6, 1),
          gate(W / 2 + RIDE.duoGap + 110, H - 240, 1, 1)
        ],
        bad: []
      };
    },
    start(bo) {
      bo.boltT = 6; // erster Blitz etwas später
      bo.spawn = 0.4; // erste Kette gleich nach dem Vorführbild (bonusSpawning wartet BONUS_LEAD ab)
      bo.cur = bo.curT = RIDE.cur[0]; // Strömung: aktuell und Ziel (logische Pixel/s, + = nach rechts, wie im Vorführbild)
      bo.nextCur = bo.cur; // Strömung der nächsten Kette (gilt ab dem letzten Ring der laufenden)
      bo.cOk = 0; // laufende Kette bisher ohne Fehler?
      bo.cx = 0; // aufsummierter Versatz der Strömung (für die Leuchtstreifen am Boden)
      bo.ch = null; // laufende Kette: { id, left, x, y, duo }
      bo.cn = 0; // Zähler der Ketten (Kennung)
    },
    update(bo, dt) {
      const prog = bonusProgress(bo),
        two = G.players.filter(alive).length > 1;
      // Strömung schwenkt weich auf ihr Ziel und schiebt alle steuerbaren Schiffe
      bo.cur += (bo.curT - bo.cur) * Math.min(1, dt * RIDE.curEase);
      bo.cx += bo.cur * dt;
      for (const p of G.players) if (alive(p) && !(p.stun > 0)) p.x = clamp(p.x + bo.cur * dt, 14, W - 14);
      // Ketten: Ring für Ring entlang der Strömung, dazwischen eine Pause, in der die Strömung dreht
      bo.spawn -= dt;
      if (bonusSpawning(bo) && bo.spawn <= 0) rideSpawn(bo, prog, two);
      // Blitzsäulen: RING_BOLT_WARN s Vorwarnung, dann 0,3 s Einschlag
      bo.boltT -= dt;
      if (bonusSpawning(bo) && bo.boltT <= 0) {
        // Zu zweit seltener: zwei Schiffe bieten doppelt so viel Ziel, und jeder Treffer kostet die gemeinsame Kasse
        bo.boltT = (RIDE.bolt - prog) * (two ? 1.4 : 1);
        const x = rideBoltX(bo);
        if (x != null) {
          bo.it.push({ k: 'bolt', x, t: 0 });
          sfx('charge');
        }
      }
      for (const o of bo.it) {
        if (o.k == 'ring') {
          o.z -= o.v * dt;
          if (o.z > 0) continue;
          o.dead = 1;
          // Fangfeld: Ellipse wie die gezeichnete (Höhe = RING_SQ × Breite)
          const through = G.players.filter(p => alive(p) && Math.hypot(p.x - o.x, (p.y - o.y) / RING_SQ) < RING_R);
          o.hit = through.map(p => p.i);
          if (!o.duo) {
            for (const p of through) bonusGain(o.val, p.x, p.y - 20);
            if (through.length) sfx('coin');
            rideChainStep(bo, o, through.length > 0);
          }
        } else if (o.k == 'bolt') {
          o.t += dt;
          if (o.t >= RING_BOLT_WARN && !o.struck) {
            o.struck = 1;
            sfx('thunder');
            pfxNet('hit', o.x, H - 60);
          }
          if (o.t >= RING_BOLT_WARN && o.t < RING_BOLT_WARN + 0.3)
            for (const p of G.players) if (Math.abs(p.x - o.x) < 22) bonusHit(p);
          if (o.t >= RING_BOLT_WARN + 0.5) o.dead = 1;
        }
      }
      // Doppelketten: beide Ringe eines Paars gerade angekommen? Dann gemeinsam werten.
      for (const a of bo.it)
        if (a.k == 'ring' && a.duo && a.dead && a.val) {
          const b = bo.it.find(o => o != a && o.duo && o.pair == a.pair);
          const who = new Set([...(a.hit || []), ...((b && b.hit) || [])]);
          // Zu zweit: in jedem Ring ein anderer Pilot. Allein: einer der beiden Ringe genügt.
          const ok = two ? (a.hit || []).length && b && (b.hit || []).length && who.size >= 2 : who.size >= 1;
          if (ok) {
            bonusGain(a.val, (a.x + (b ? b.x : a.x)) / 2, a.y - 20, '#d6c2ff');
            sfx('pickShield');
          }
          rideChainStep(bo, a, !!ok);
          a.val = 0;
        }
      bo.it = bo.it.filter(o => !o.dead);
    },
    draw(bo, front) {
      if (!front) drawRideStream(bo);
      const rings = bo.it.filter(o => o.k == 'ring');
      if (!front) {
        // Kettenlinie je Kette (und je Bahn einer Doppelkette): die Bahn der Strömung, schon bevor die Ringe da sind
        const ids = [...new Set(rings.map(o => o.cid + '/' + (o.lane || 0)))];
        for (const id of ids) {
          const list = rings.filter(o => o.cid + '/' + (o.lane || 0) == id);
          bonusChainLine(list, list[0].duo ? RIDE.duoCol : RIDE.col, RIDE.hop * 2.2);
        }
      }
      for (const o of bo.it) {
        if (o.k == 'ring') {
          if (o.z >= BONUS_Z) continue; // gestaffelt: noch nicht erschienen
          const col = o.duo ? RIDE.duoCol : RIDE.col,
            // Zu zweit trägt jede Bahn einer Doppelkette die Farbe des Piloten, der sie nimmt (links Wolf, rechts Rabe)
            mark = o.duo && G.n > 1 ? bonusPilotCol(o.lane) : col;
          // Zielmarke auf der Ebene, solange der Ring noch anfliegt (hinter den Schiffen). Volle Marke nur für den
          // nächsten Ring jeder Bahn, die späteren als kleine Perlen auf der Kettenlinie (sonst überlagern sich die Kreise)
          if (!front) {
            const lane = o.cid + '/' + (o.lane || 0),
              next = !rings.some(r => r != o && r.cid + '/' + (r.lane || 0) == lane && r.z < o.z);
            if (next) bonusGateMark(o.x, o.y, RING_R, RING_SQ, mark, 1 - o.z / BONUS_Z);
            else {
              const rr = lx(RING_R) * 0.3;
              gxRing(lx(o.x), lx(o.y), rr, rr * RING_SQ, mark, 0.35 + 0.4 * (1 - o.z / BONUS_Z));
              gxRect(lx(o.x) - 1, lx(o.y), 3, 1, mark, 0.6);
            }
          }
          if (front != o.z < 20) continue;
          const q = bonusProj(o.x, o.y, o.z),
            rx = lx(RING_R) * q.s,
            a = 0.35 + 0.65 * (1 - o.z / BONUS_Z);
          gxRing(lx(q.x), lx(q.y), rx, rx * RING_SQ, col, a);
          gxRing(lx(q.x), lx(q.y), rx + 1, rx * RING_SQ + 1, '#ffffff', a * 0.4);
          gxGlow(lx(q.x), lx(q.y), rx + 6, col, a * 0.4);
          // Doppelkette: Lichtband zum Partner-Ring
          if (o.duo && o.val) {
            const b = bo.it.find(p => p != o && p.duo && p.pair == o.pair);
            if (b) {
              const r = bonusProj(b.x, b.y, b.z);
              gxLine(lx(q.x) + rx, lx(q.y), lx(r.x) - rx, lx(r.y), 1, col, a * 0.5);
            }
          }
        } else if (o.k == 'bolt' && front) {
          const x = lx(o.x);
          if (o.t < RING_BOLT_WARN) {
            // Vorwarnung: dünner, immer schneller flackernder Strich
            if (((tt * (8 + o.t * 20)) | 0) % 2) gxLine(x, 0, x, LH, 1, '#ffe14a', 0.3 + o.t * 0.5);
          } else if (o.t < RING_BOLT_WARN + 0.3) {
            // Einschlag: breite, zuckende Säule
            const w = 10 + Math.random() * 4;
            gxRect(x - w / 2, 0, w, LH, '#ffe14a', 0.55);
            gxRect(x - 2, 0, 4, LH, '#ffffff', 0.9);
            gxGlowLine(x, 0, x, LH, 18, '#ffe14a', 0.8);
          }
        }
      }
    }
  },

  /* ---------- Schleusenflucht (Kerberos, ab v0.6.29 neu) ----------
     Korridorflug dicht über dem Boden der Station: Schotts rasen aus der Tiefe heran, jedes mit einer Lücke.
     Die Lücke des nächsten Schotts leuchtet schon ab dem Erscheinen als Lichtbahn am Boden (Landemarke des
     Signal-Systems), und von Schott zu Schott springt sie höchstens LOCKS.hop weit: immer erreichbar.
     Manche Schotts tragen zwei Schlösser links und rechts. Sie glühen ab dem Erscheinen, ein feines Lot zeigt,
     von wo aus man sie trifft (Schüsse fliegen gerade nach oben). Sind beide gleichzeitig gebrochen, fährt das
     Schott ganz auf. Ein gebrochenes Schloss rastet nach einer Weile wieder ein (schrumpfender Ring):
     zu zweit hat jeder sein Schloss in seiner Farbe und nur kurz Zeit, solo hält es viel länger.
     Wer beim Durchflug weder in der Lücke ist noch das Schott offen hat, prallt ab (trudeln). */
  locks: {
    name: 'Schleusenflucht',
    fire: true,
    dur: LOCKS.dur,
    // Medaillen (v0.6.31, tools/balance.mjs bonus locks): siehe LOCKS.medal
    medal: LOCKS.medal,
    tilt: LOCKS.tilt,
    /** Mode-7-Kamera: rascher Korridorflug, die Kamera legt sich zur nächsten Lücke, jedes Schott gibt einen Ruck. */
    cam(bo) {
      const w = locksNext(bo),
        lean = w ? (-(w.gx - W / 2) / W) * LOCKS.lean * (1 - w.z / BONUS_Z) : 0,
        kick = Math.max(0, 1 - (bo.t - (bo.pass ?? -9)) * 4); // kurzer Ruck nach jedem Durchflug
      return { rot: lean, zoom: 1 + kick * 0.07, boost: LOCKS.boost };
    },
    /**
     * Vorführbild: Der Geist fliegt unter ein Schloss und schießt es auf, dann in die Lichtbahn der Lücke.
     * Zu zweit nimmt jeder Geist sein Schloss in seiner Farbe, dann fliegen beide durch die offene Lücke.
     */
    demo(two) {
      const y0 = H - 110,
        gapX = W / 2 + 40,
        lane = { x: gapX, y: H - 150, r: 64, at: 1, k: 'lane' },
        lk = s => ({ x: W / 2 + s * 150, y: LOCKS.lockY, r: 14, at: 0.45, k: 'item', who: two ? (s < 0 ? 0 : 1) : undefined });
      if (!two) return { paths: [[[W / 2, y0], [W / 2 - 150, y0 - 10], [W / 2 - 150, y0 - 20], [gapX, H - 150]]], good: [lk(-1), lane], fire: true };
      return {
        paths: [
          [[W / 2 - 60, y0], [W / 2 - 150, y0 - 10], [W / 2 - 150, y0 - 20], [gapX - 30, H - 150]],
          [[W / 2 + 60, y0], [W / 2 + 150, y0 - 10], [W / 2 + 150, y0 - 20], [gapX + 30, H - 150]]
        ],
        good: [lk(-1), lk(1), lane],
        fire: true
      };
    },
    start(bo) {
      bo.spawn = 0.4; // erstes Schott gleich nach dem Vorführbild
      bo.lgx = W / 2; // Lücke des letzten Schotts (die nächste springt höchstens LOCKS.hop davon weg)
      bo.nw = 0; // Zähler der Schotts (jedes zweite bis dritte trägt Schlösser)
    },
    update(bo, dt) {
      const prog = bonusProgress(bo),
        two = G.players.filter(alive).length > 1;
      bo.spawn -= dt;
      if (bonusSpawning(bo) && bo.spawn <= 0) {
        bo.spawn = locksLerp(LOCKS.gap, prog);
        locksWall(bo, two);
      }
      for (const o of bo.it) {
        o.z -= (BONUS_Z * dt) / LOCKS.fly;
        if (o.locks && !o.open) locksShots(bo, o, two, dt);
        if (o.open) o.open = Math.min(1, o.open + dt * 2.5);
        if (o.z > 0) continue;
        // Durchflug: in der Lücke (oder Schott offen) gibt es Credits, sonst Aufprall
        o.dead = 1;
        bo.pass = bo.t;
        for (const p of G.players) {
          if (!alive(p)) continue;
          if (o.open >= 1 || Math.abs(p.x - o.gx) < o.gw / 2 - 10) bonusGain(LOCKS.pass, p.x, p.y - 20);
          else bonusHit(p);
        }
        sfx(o.open ? 'gust' : 'scrape');
      }
      bo.it = bo.it.filter(o => !o.dead);
    },
    draw(bo, front) {
      if (!front) {
        drawLocksCorridor(bo);
        drawLocksSignals(bo);
      }
      // Fernste Schotts zuerst, damit nähere davor liegen
      const walls = bo.it.filter(o => o.k == 'wall' && o.z < BONUS_Z && front == o.z < 12).sort((a, b) => b.z - a.z);
      for (const o of walls) drawBulkhead(o);
    }
  },

  /* ---------- Schießstand (Tiefenschlund, Kerberos, ab v0.6.29 neu) ----------
     Zieldrohnen kommen in Formationen aus der Tiefe (Reihe, Bogen, Kreuz, Keil), gestaffelt nacheinander; jede
     zeigt ab dem Erscheinen ihre Marke, rote Stachel-Attrappen einen roten Zackenschatten (Signal-System).
     Treffbar sind sie nur, solange sie fast auf der Ebene schweben. Jeder Treffer verlängert die Lichtkette
     (Faktor bis GALLERY.multMax), eine entwischte Drohne oder eine getroffene Attrappe kostet ein Glied statt
     alles. Eine ganz abgeräumte Formation bringt einen Zuschlag. Die Kamera schwenkt mit der Formation.
     Zu zweit tragen die Drohnen abwechselnd die Pilotenfarben: Nur der Pilot in ihrer Farbe trifft sie,
     Schüsse des anderen prallen ab. Solo sind alle gold. */
  gallery: {
    name: 'Schießstand',
    fire: true,
    dur: GALLERY.dur,
    // Medaillen (v0.6.31, tools/balance.mjs bonus gallery): siehe GALLERY.medal
    medal: GALLERY.medal,
    chain: true, // Faktor als Lichtkette im HUD (drawBonusHUD)
    tilt: GALLERY.tilt,
    /** Mode-7-Kamera: schwenkt mit der Formation (bo.cx), eine abgeräumte Formation gibt einen Ruck nach vorn. */
    cam(bo) {
      const kick = Math.max(0, 1 - (bo.t - (bo.fullT ?? -9)) * 3);
      return { rot: (-((bo.cx ?? W / 2) - W / 2) / W) * GALLERY.pan, zoom: 1 + kick * 0.08 };
    },
    /** Vorführbild: Der Geist gleitet unter einer Reihe aus drei Drohnen entlang und schießt sie ab (zu zweit je seine Farbe). */
    demo(two) {
      const y0 = H - 110,
        row = [-1, 0, 1].map(j => [W / 2 + j * 110, H * 0.32]),
        bad = [{ x: W / 2 + 220, y: H * 0.32, r: 18, at: 0.95, k: 'shadow' }], // Attrappe am Ende der Reihe: nicht anfliegen
        good = row.map(([x, y], j) => ({ x, y, r: GALLERY.r + 4, at: two ? (j == 1 ? 0.7 : 0.4) : 0.3 + j * 0.25, k: 'mark', who: two ? j % 2 : undefined }));
      if (!two) return { paths: [[[W / 2 - 160, y0], [W / 2 - 110, y0 - 10], [W / 2 + 120, y0 - 10]]], good, bad, fire: true };
      return {
        paths: [
          [[W / 2 - 160, y0], [W / 2 - 110, y0 - 10], [W / 2 + 110, y0 - 10]],
          [[W / 2 + 160, y0], [W / 2 + 40, y0 - 10], [W / 2 + 0, y0 - 10]]
        ],
        good,
        bad,
        fire: true
      };
    },
    start(bo) {
      bo.spawn = 0.4; // erste Formation gleich nach dem Vorführbild
      bo.fid = 0;
      bo.fm = {}; // Stand je Formation: Drohnen, getroffen, verpasst
      bo.cx = W / 2; // Mitte der aktuellen Formation (geglättet, für den Kameraschwenk)
      bo.tx = W / 2;
      bo.cut = 0; // Zeit seit dem letzten verlorenen Glied (Aufblinken der Kette)
    },
    update(bo, dt) {
      const prog = bonusProgress(bo),
        two = G.players.filter(alive).length > 1;
      bo.spawn -= dt;
      if (bonusSpawning(bo) && bo.spawn <= 0) {
        bo.spawn = locksLerp(GALLERY.gap, prog);
        galleryFormation(bo, two);
      }
      bo.cx += (bo.tx - bo.cx) * Math.min(1, dt * 2); // Kamera folgt der Formation weich
      bo.cut = Math.max(0, bo.cut - dt);
      for (const o of bo.it) {
        o.fl = Math.max(0, o.fl - dt);
        if (o.st == 'in') {
          o.z -= (BONUS_Z * dt) / GALLERY.rise;
          if (o.z <= 0) {
            o.z = 0;
            o.st = 'hold';
            o.hold = o.hm = locksLerp(GALLERY.hold[two ? 1 : 0], prog);
          }
        } else if (o.st == 'hold') {
          if ((o.hold -= dt) <= 0) o.st = 'out';
        } else {
          o.z += (BONUS_Z * dt) / GALLERY.out;
          if (o.z >= BONUS_Z) {
            o.dead = 1;
            // Echte Drohne entwischt: ein Glied der Kette weg
            if (!o.decoy) {
              bo.fm[o.f].miss++;
              galleryCut(bo);
            }
          }
        }
        if (!o.dead && o.z <= GALLERY.hitZ) galleryShots(bo, o, two);
      }
      bo.it = bo.it.filter(o => !o.dead);
    },
    draw(bo, front) {
      if (!front) {
        // Signal-System: Formation als Kettenlinie, Marken für Drohnen, rote Zackenschatten für Attrappen
        for (const id of new Set(bo.it.map(o => o.f))) {
          const fl = bo.it.filter(o => o.f == id && !o.decoy && o.st == 'in' && o.z < BONUS_Z);
          bonusChainLine(fl, BONUS_GOLD, 200);
        }
        for (const o of bo.it) {
          if (o.st != 'in' || o.z >= BONUS_Z) continue;
          const near = 1 - o.z / BONUS_Z;
          if (o.decoy) bonusShadow(o.x, o.y, GALLERY.r + 2, near);
          else {
            bonusThread(o.x, o.y, o.z, galleryCol(o));
            bonusMark(o.x, o.y, GALLERY.r + 4, near, galleryCol(o));
          }
        }
      }
      for (const o of bo.it) {
        if (o.z >= BONUS_Z || front != o.z <= GALLERY.hitZ) continue;
        drawGalleryDrone(bo, o);
      }
    }
  },
  /* ---------- Trümmerfeld (überall) ----------
     Wrackteile des gerade besiegten Bosses stürzen aus der Tiefe auf die Ebene, manche treiben dabei
     seitwärts; ein dunkler Schatten zeigt, wo sie landen. Dazwischen treiben Credit-Splitter.
     Zu zweit spannt sich ein Bergungsnetz zwischen den Schiffen, das alle Splitter auf der Linie einfängt. */
  debris: {
    name: 'Trümmerfeld',
    fire: false,
    tilt: 0.65,
    demo: two => bonusDemoSimple(two, { k: 'item', y: H * 0.5 }), // Splitter holen, Trümmerschatten meiden
    start(bo) {
      bo.gemT = 2;
    },
    update(bo, dt) {
      const prog = bonusProgress(bo);
      bo.spawn -= dt;
      if (bonusSpawning(bo) && bo.spawn <= 0) {
        bo.spawn = 0.85 - prog * 0.4;
        const big = Math.random() < 0.2,
          live = G.players.filter(alive),
          aim = live.length && Math.random() < 0.4 ? pick(live) : null;
        bo.it.push({
          k: 'chunk',
          x: aim ? aim.x + R(-40, 40) : R(40, W - 40),
          y: aim ? clamp(aim.y + R(-40, 40), 120, H - 40) : R(140, H - 40),
          vx: Math.random() < 0.3 ? R(-70, 70) : 0, // manche treiben seitwärts (der Schatten wandert mit)
          z: BONUS_Z,
          v: BONUS_Z / (1.8 - prog * 0.4),
          size: big ? 74 : R(34, 50),
          f: (Math.random() * 4) | 0
        });
      }
      // Credit-Splitter in Ketten zu fünft, treiben von oben herab
      bo.gemT -= dt;
      if (bonusSpawning(bo) && bo.gemT <= 0) {
        bo.gemT = 2.5;
        const x0 = R(120, W - 120),
          tilt = R(-1, 1);
        for (let k = 0; k < 5; k++) bo.it.push({ k: 'gem', x: x0 + (k - 2) * 34, y: 30 + (k - 2) * 20 * tilt, v: 4 });
        bo.max += 20;
      }
      // Bergungsnetz zu zweit: Linie zwischen beiden Schiffen, wenn sie nicht zu weit auseinander sind
      const net = bonusNet();
      for (const o of bo.it) {
        if (o.k == 'chunk') {
          o.z -= o.v * dt;
          o.x = clamp(o.x + o.vx * dt, 30, W - 30);
          if (o.z <= 0) {
            o.dead = 1;
            explode(o.x, o.y, o.size > 60 ? 22 : 12, PAL.rim, o.size > 60 ? 1 : 0);
            sfx('boom', o.size > 60);
            // size ist die Bildgröße in Spielpixeln (halbe logische Pixel): Trefferradius etwas kleiner als das Bild
            for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
          }
        } else if (o.k == 'gem') {
          o.y += 60 * dt;
          let got = G.players.find(p => alive(p) && !(p.stun > 0) && Math.hypot(p.x - o.x, p.y - o.y) < 30);
          if (!got && net && segDist(o.x, o.y, net) < 14) got = G.players[0];
          if (got) {
            o.dead = 1;
            bonusGain(o.v, o.x, o.y);
            sfx('coin');
          }
          if (o.y > H + 20) o.dead = 1;
        }
      }
      bo.it = bo.it.filter(o => !o.dead);
    },
    draw(bo, front) {
      const set = SP[PAL.th == 'deep' ? 'debrisM' : pfxMat().debris]; // Trümmer im Material des Sektors (js/particles.js)
      if (!front) {
        // Bergungsnetz
        const net = bonusNet();
        if (net) {
          const pulse = 0.5 + 0.5 * Math.sin(tt * 8);
          gxLine(lx(net[0]), lx(net[1]), lx(net[2]), lx(net[3]), 1, '#ffd25e', 0.45 + pulse * 0.3);
          gxGlowLine(lx(net[0]), lx(net[1]), lx(net[2]), lx(net[3]), 6, '#ffd25e', 0.25);
        }
      }
      for (const o of bo.it) {
        if (o.k == 'chunk') {
          const near = 1 - o.z / BONUS_Z;
          if (!front) {
            // Schatten am Landepunkt: wächst und wird dunkler, je näher das Trümmerstück kommt
            const r = (o.size / 2) * (0.5 + 0.5 * near) * 0.85;
            gxCircle(lx(o.x), lx(o.y), r, '#000000', 0.15 + near * 0.35);
            if (o.z < 30 && ((tt * 12) | 0) % 2) gxRing(lx(o.x), lx(o.y), r + 2, (r + 2) * 0.7, PAL.eb, 0.6);
          }
          if (front == o.z < 25) {
            const s = set[(o.f + ((bo.t * 6) | 0)) % 4]; // Durchwechseln der Formen wirkt wie Taumeln
            bonusImg(s.img, o.x, o.y, o.z, o.size);
          }
        } else if (o.k == 'gem' && !front) {
          const s = SP.gem[((tt * 8 + o.x) | 0) % 4];
          spr(s, o.x, o.y);
          gxGlow(lx(o.x), lx(o.y), 7, '#ffd25e', 0.3);
        }
      }
    }
  }
};

/* ---------- Strömungsritt: Hilfen (ab v0.6.33) ---------- */

/**
 * Nächster Ring der laufenden Kette (oder eine neue Kette beginnen). Die Kette folgt der Strömung: Jeder Ring liegt etwa
 * dort, wohin die Strömung ein Schiff bis zu seiner Ankunft schiebt, mit leichter Welle; nie mehr als RIDE.hop vom
 * vorigen entfernt, also sicher erreichbar. Eine Kette beginnt stromaufwärts, damit sie Platz zum Treiben hat.
 */
function rideSpawn(bo, prog, two) {
  if (!bo.ch) {
    const duo = Math.random() < RIDE.duoChance,
      edge = 90 + (duo ? RIDE.duoGap : 0),
      // Ab der zweiten Kette dreht die Strömung (sie schwenkt erst um, wenn der letzte Ring der vorigen Kette da ist)
      cur = bo.cn ? -Math.sign(bo.nextCur) * R(RIDE.cur[0], RIDE.cur[1]) : bo.nextCur,
      x = cur > 0 ? R(edge, W * 0.45) : R(W * 0.55, W - edge);
    bo.nextCur = cur;
    bo.ch = { id: ++bo.cn, left: Math.round(R(RIDE.len[0], RIDE.len[1] + 0.49)), x, y: R(H * 0.55, H - 110), duo, first: 1, edge, wave: R(0, TAU) };
    bo.max += RIDE.chainVal[two ? 1 : 0];
  } else {
    // Weiterwandern: mit der Strömung treiben, dazu eine sanfte Welle quer und ein wenig auf und ab
    const c = bo.ch,
      step = RIDE.step - (RIDE.step - RIDE.stepEnd) * prog;
    let dx = bo.nextCur * step * RIDE.drift + Math.sin(c.wave + c.left) * 22,
      dy = R(-35, 35);
    const k = RIDE.hop / Math.max(RIDE.hop, Math.hypot(dx, dy));
    dx *= k;
    dy *= k;
    if (c.x + dx < c.edge || c.x + dx > W - c.edge) dx = -dx; // am Rand zurückpendeln statt hinauszutreiben
    c.x = clamp(c.x + dx, c.edge, W - c.edge);
    c.y = clamp(c.y + dy, H * 0.5, H - 90);
  }
  const c = bo.ch,
    base = { k: 'ring', y: c.y, z: BONUS_Z, v: BONUS_Z / RING_FLY, cid: c.id, first: c.first, last: c.left == 1 ? 1 : 0 };
  if (c.duo) {
    // Doppelkette: zwei Ringe nebeneinander, gemeinsam gewertet (Wert trägt nur der linke)
    const pair = c.id * 100 + c.left,
      val = RIDE.duoVal[two ? 1 : 0];
    bo.max += val;
    bo.it.push({ ...base, x: c.x - RIDE.duoGap, duo: 1, lane: 0, pair, val });
    bo.it.push({ ...base, x: c.x + RIDE.duoGap, duo: 1, lane: 1, pair, val: 0 });
  } else {
    bo.max += RIDE.val * Math.max(1, G.players.filter(alive).length);
    bo.it.push({ ...base, x: c.x, val: RIDE.val });
  }
  c.first = 0;
  bonusCue(true);
  if (--c.left > 0) bo.spawn = RIDE.step - (RIDE.step - RIDE.stepEnd) * prog;
  else {
    bo.ch = null;
    bo.spawn = RIDE.pause;
  }
}

/**
 * Ein Ring (bzw. ein Paar) einer Kette ist angekommen, ok = getroffen. Beim ersten Ring beginnt die Wertung der Kette
 * neu; ist der letzte durch und keiner verpasst, gibt es den Zuschlag. Danach schwenkt die Strömung auf die neue Kette.
 */
function rideChainStep(bo, o, ok) {
  if (o.first) bo.cOk = 1;
  if (!ok) bo.cOk = 0;
  if (!o.last) return;
  if (bo.cOk) {
    bonusGain(RIDE.chainVal[G.players.filter(alive).length > 1 ? 1 : 0], o.x, o.y - 44, BONUS_GOLD);
    sfx('pickPower');
    pfxNet('hit', o.x, o.y);
  }
  bo.cOk = 0;
  bo.curT = bo.nextCur;
}

/**
 * Ort einer neuen Blitzsäule: nahe einem Piloten, aber nie dort, wo kurz vor oder nach dem Einschlag ein Ring ankommt
 * (sonst wäre der Ring nicht zu holen). null = gerade kein fairer Ort, dann fällt dieser Blitz aus.
 */
function rideBoltX(bo) {
  const live = G.players.filter(alive),
    aim = live.length ? pick(live) : null;
  for (let tryNo = 0; tryNo < 10; tryNo++) {
    const x = tryNo < 5 && aim ? clamp(aim.x + R(-40, 40), 40, W - 40) : R(40, W - 40),
      blocked = bo.it.some(o => o.k == 'ring' && Math.abs(o.z / o.v - RING_BOLT_WARN) < 0.4 && Math.abs(o.x - x) < RING_R + 20);
    if (!blocked) return x;
  }
  return null;
}

/**
 * Leuchtstreifen der Strömung am Boden: Zeilen kurzer Striche mit Pfeilspitze, die mit der Strömung treiben (bo.cx ist
 * synchron). Länge und Helligkeit zeigen die Stärke, ferne Zeilen sind kürzer und blasser. Ohne Glühen, damit
 * "Klassisch" genauso lesbar ist.
 */
function drawRideStream(bo) {
  const dir = Math.sign(bo.cur) || 1,
    power = clamp(Math.abs(bo.cur) / RIDE.cur[1], 0, 1);
  for (let row = 0; row < 12; row++) {
    const y = 110 + row * ((H - 130) / 11),
      depth = 0.45 + 0.55 * (y / H), // fern = kleiner
      speed = 0.7 + ((row * 37) % 10) / 16, // jede Zeile etwas anders schnell, wirkt wie Wasser
      len = (8 + 34 * power) * depth;
    for (let j = 0; j < 3; j++) {
      const span = W + 160,
        x = ((((row * 173 + j * 331 + bo.cx * speed) % span) + span) % span) - 80,
        X = lx(x),
        Y = lx(y),
        a = (0.12 + 0.25 * power) * depth;
      gxLine(X - dir * lx(len), Y, X, Y, 1, RIDE.col, a);
      // Pfeilspitze in Strömungsrichtung
      gxLine(X, Y, X - dir * 3, Y - 2, 1, RIDE.col, a * 1.4);
      gxLine(X, Y, X - dir * 3, Y + 2, 1, RIDE.col, a * 1.4);
    }
  }
}

/** Bergungsnetz im Trümmerfeld: [x0, y0, x1, y1] zwischen beiden Schiffen, oder null (solo, zu weit, einer trudelt). */
function bonusNet() {
  if (G.n < 2) return null;
  const [a, b] = G.players;
  if (!alive(a) || !alive(b) || a.stun > 0 || b.stun > 0) return null;
  return Math.hypot(a.x - b.x, a.y - b.y) < 260 ? [a.x, a.y, b.x, b.y] : null;
}

/** Abstand von Punkt (x, y) zur Strecke s = [x0, y0, x1, y1]. */
function segDist(x, y, s) {
  const [x0, y0, x1, y1] = s,
    dx = x1 - x0,
    dy = y1 - y0,
    t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - (x0 + dx * t), y - (y0 + dy * t));
}

/* ---------- Schleusenflucht: Hilfen ---------- */

/** Wert zwischen Anfang a[0] und Ende a[1] der Etappe nach Fortschritt prog (Schleusenflucht und Schießstand). */
const locksLerp = (a, prog) => a[0] + (a[1] - a[0]) * prog;

/** Das nächste sichtbare Schott (kleinste Tiefe), oder null. */
function locksNext(bo) {
  let best = null;
  for (const o of bo.it) if (o.k == 'wall' && o.z < BONUS_Z && (!best || o.z < best.z)) best = o;
  return best;
}

/**
 * Neues Schott: Die Lücke springt LOCKS.hopMin bis LOCKS.hop von der letzten weg (zur Feldmitte hin, wenn sie am
 * Rand liegt), so bleibt sie immer erreichbar. Ab dem zweiten Schott tragen manche zwei Schlösser:
 * zu zweit gehört das linke Wolf, das rechte Rabe (who), solo gehören beide dem einen Piloten (who = -1).
 */
function locksWall(bo, two) {
  const locked = ++bo.nw > 1 && Math.random() < LOCKS.locked[two ? 1 : 0],
    toMid = bo.lgx < W / 2 ? 1 : -1,
    dir = Math.random() < 0.65 ? toMid : -toMid,
    // Mit Schlössern liegt die Lücke näher an der Mitte: Wer unter den Schlössern war, schafft es noch hinein
    edge = locked ? LOCKS.lockedEdge : 150,
    gx = clamp(bo.lgx + dir * R(LOCKS.hopMin, LOCKS.hop), edge, W - edge),
    live = Math.max(1, G.players.filter(alive).length);
  bo.lgx = gx;
  bo.it.push({
    k: 'wall',
    gx, // Mitte der Lücke
    gw: LOCKS.gw[two ? 1 : 0], // Breite der Lücke
    z: BONUS_Z,
    open: 0, // 0 bis 1: Schott fährt auf (beide Schlösser gleichzeitig gebrochen)
    locks: locked ? [-1, 1].map((s, i) => ({ x: W / 2 + s * LOCKS.lockDx, hp: LOCKS.hp[two ? 1 : 0], who: two ? i : -1, rt: 0, fl: 0, no: 0 })) : null
  });
  bo.max += LOCKS.pass * live + (locked ? 2 * LOCKS.lock + LOCKS.open : 0);
  bonusCue(true);
}

/**
 * Schüsse gegen die Schlösser eines Schotts (an ihrer projizierten Position, erst ab LOCKS.shootZ).
 * Zu zweit zählt nur der Pilot in der Farbe des Schlosses, Schüsse des anderen prallen ab (fällt einer aus,
 * zählt jeder). Ein gebrochenes Schloss rastet nach LOCKS.relatch wieder ein; sind beide gleichzeitig offen,
 * fährt das Schott auf.
 */
function locksShots(bo, o, two, dt) {
  for (const l of o.locks) {
    l.fl = Math.max(0, l.fl - dt);
    l.no = Math.max(0, l.no - dt);
    if (l.hp <= 0) {
      // Gebrochen: Ring schrumpft, dann rastet es wieder ein
      if ((l.rt -= dt) <= 0) {
        l.hp = LOCKS.hp[l.who >= 0 ? 1 : 0];
        sfx('lock');
      }
      continue;
    }
    if (o.z > LOCKS.shootZ) continue;
    // Ein Schuss trifft, wenn er auf der Höhe des Schlosses ankommt und beim Abfeuern auf dessen Lot lag
    // (gezeichnet in drawLocksSignals). Das Schloss wandert, während der Schuss fliegt; deshalb zählt die Lage
    // des Schlosses zum Zeitpunkt des Schusses: Flugzeit aus der Strecke vom Schiff und dem Tempo des Schusses.
    const q = bonusProj(l.x, LOCKS.lockY, o.z);
    for (const b of G.pb) {
      if (b.dead || b.y > q.y + 4 || b.y < q.y - 40) continue; // nur Schüsse, die gerade auf Höhe des Schlosses sind
      const age = Math.max(0, ((b.o ? b.o.y - 20 : H - 130) - b.y) / Math.max(200, -b.vy || 640)),
        xf = b.x - (b.vx || 0) * age, // wo der Schuss abgefeuert wurde (Fächerschüsse fliegen schräg)
        qf = bonusProj(l.x, LOCKS.lockY, o.z + (age * BONUS_Z) / LOCKS.fly),
        r = 26 * qf.s + 10;
      if (Math.abs(xf - qf.x) > r) continue;
      b.dead = 1;
      const shooter = b.o && b.o.i !== undefined ? b.o.i : -1;
      if (two && l.who >= 0 && shooter >= 0 && shooter != l.who) {
        l.no = 0.12; // falsche Farbe: prallt ab
        continue;
      }
      l.hp -= b.d;
      l.fl = 0.08;
      sfx('hit');
      if (l.hp > 0) continue;
      l.rt = LOCKS.relatch[two ? 1 : 0];
      explode(q.x, q.y, 10, l.who >= 0 ? bonusPilotCol(l.who) : BONUS_GOLD);
      sfx('lock');
      if (!l.paid) {
        l.paid = 1;
        bonusGain(LOCKS.lock, q.x, q.y);
      }
      break;
    }
  }
  if (o.locks.every(l => l.hp <= 0)) {
    o.open = 0.01;
    bonusGain(LOCKS.open, W / 2, H * 0.3, BONUS_GOLD);
    sfx('open');
  }
}

/**
 * Lichtbahn der Lücke auf dem Boden (Landemarke der Schleusenflucht): Mitte x, halbe Breite hw (logisch),
 * near (0 bis 1) = wie nah das Schott schon ist, col = Farbe, a = Deckkraft (schwächer für das übernächste Schott).
 * Zwei Leitkanten, eine Füllung, die mit der Nähe kräftiger wird, und ein heller Anzeigerahmen, der sich von
 * doppelter Breite auf die Lücke zusammenzieht (WANN man drin sein muss). Kurz vorher blinkt sie weiß.
 */
function locksLane(x, hw, near, col = BONUS_GOLD, a = 1) {
  const y0 = lx(LOCKS.laneY),
    y1 = LH,
    X0 = lx(x - hw),
    X1 = lx(x + hw),
    show = lx(hw) * (1 + (1 - near) * 1.2);
  gxRect(X0, y0, X1 - X0, y1 - y0, col, (0.05 + 0.15 * near) * a);
  gxRect(X0, y0, 1, y1 - y0, col, (0.35 + 0.5 * near) * a);
  gxRect(X1 - 1, y0, 1, y1 - y0, col, (0.35 + 0.5 * near) * a);
  gxRect(lx(x) - show, y0, 1, y1 - y0, '#ffffff', (0.12 + 0.3 * near) * a);
  gxRect(lx(x) + show - 1, y0, 1, y1 - y0, '#ffffff', (0.12 + 0.3 * near) * a);
  // Pfeilspitzen in der Mitte, die nach oben laufen: hier geht es durch
  for (let k = 0; k < 3; k++) {
    const yy = y0 + ((((tt * 0.9 + k / 3) % 1) * (y1 - y0)) | 0);
    gxLine(lx(x) - 4, yy + 3, lx(x), yy, 1, col, 0.4 * near * a);
    gxLine(lx(x), yy, lx(x) + 4, yy + 3, 1, col, 0.4 * near * a);
  }
  gxGlowLine(lx(x), y0, lx(x), y1, lx(hw), col, 0.12 * near * a);
  if (near > BONUS_BLINK && ((tt * 10) | 0) % 2) {
    gxRect(X0 + 1, y0, 1, y1 - y0, '#ffffff', 0.9 * a);
    gxRect(X1 - 2, y0, 1, y1 - y0, '#ffffff', 0.9 * a);
  }
}

/**
 * Signal-System der Schleusenflucht (hinter den Schiffen): Lichtbahn der nächsten Lücke, das übernächste
 * Schott schwach dahinter mit Kettenlinie, und für jedes treffbare Schloss ein Lot bis zum unteren Rand
 * mit kleiner Marke: Wer darauf steht, trifft das Schloss.
 */
function drawLocksSignals(bo) {
  const walls = bo.it.filter(o => o.k == 'wall' && o.z < BONUS_Z).sort((a, b) => a.z - b.z),
    [w1, w2] = walls;
  if (w1) {
    const near = 1 - w1.z / BONUS_Z;
    if (w1.open) locksLane(W / 2, W / 2 - 10, near, BONUS_GOLD, 0.5); // offen: das ganze Feld ist frei
    else locksLane(w1.gx, w1.gw / 2 - 10, near);
  }
  if (w2 && !w2.open) {
    locksLane(w2.gx, w2.gw / 2 - 10, 0.3 * (1 - w2.z / BONUS_Z), BONUS_GOLD, 0.45);
    if (w1 && !w1.open) gxLine(lx(w1.gx), lx(LOCKS.laneY), lx(w2.gx), lx(LOCKS.laneY) - 8, 1, BONUS_GOLD, 0.3);
  }
  // Lote unter den Schlössern
  for (const o of walls) {
    if (!o.locks || o.open || o.z > LOCKS.shootZ + 15) continue;
    for (const l of o.locks) {
      if (l.hp <= 0) continue;
      const q = bonusProj(l.x, LOCKS.lockY, o.z),
        col = l.who >= 0 ? bonusPilotCol(l.who) : BONUS_GOLD,
        k = clamp((LOCKS.shootZ + 15 - o.z) / 30, 0, 1),
        X = snap(lx(q.x));
      for (let y = lx(q.y) + 8; y < LH - 4; y += 6) gxRect(X, y, 1, 3, col, 0.45 * k);
      bonusMark(q.x, H - 110, 18, k, col);
    }
  }
}

/**
 * Korridor der Station: Spanten (Pfosten links/rechts und Deckenträger) laufen aus der Tiefe heran, unten an
 * jedem Pfosten eine rote Notleuchte, dazu Bodenschienen zum Fluchtpunkt. Läuft schneller als die Schotts.
 */
function drawLocksCorridor(bo) {
  const n = 8,
    spd = 3.2, // Spanten je Sekunde
    hw = W * 0.58,
    top = -H * 0.25;
  for (let j = 0; j < n; j++) {
    const z = BONUS_Z * (1 - (((bo.t * spd) / n + j / n) % 1)),
      k = 1 - z / BONUS_Z,
      l = bonusProj(W / 2 - hw, top, z),
      r = bonusProj(W / 2 + hw, H, z),
      a = 0.12 + k * 0.45,
      w = 1 + ((k * 3) | 0);
    gxRect(lx(l.x), lx(l.y), w, lx(r.y) - lx(l.y), '#3a4658', a);
    gxRect(lx(r.x) - w, lx(l.y), w, lx(r.y) - lx(l.y), '#3a4658', a);
    gxRect(lx(l.x), lx(l.y), lx(r.x) - lx(l.x), w, '#2c3a4f', a);
    // Notleuchten unten an den Pfosten
    gxRect(lx(l.x) + w, lx(r.y) - 3, 2, 2, '#ff3b30', a + 0.2);
    gxRect(lx(r.x) - w - 2, lx(r.y) - 3, 2, 2, '#ff3b30', a + 0.2);
    gxGlow(lx(l.x) + w, lx(r.y) - 3, 6 + k * 8, '#ff3b30', 0.3 * k);
    gxGlow(lx(r.x) - w - 2, lx(r.y) - 3, 6 + k * 8, '#ff3b30', 0.3 * k);
  }
  // Bodenschienen zum Fluchtpunkt
  const vp = bonusProj(W / 2, H, BONUS_Z);
  for (const dx of [-0.42, 0.42]) gxLine(lx(vp.x), lx(vp.y), lx(W / 2 + dx * W * 1.4), LH, 1, '#3a4658', 0.4);
}

/**
 * Zeichnet ein Schott der Schleusenflucht in seiner Tiefe: zwei Wandhälften links und rechts der Lücke
 * (fahren beim Öffnen nach außen) mit Plattenfugen, Warnstreifen an den Kanten der Lücke, Rahmen und die
 * Schlösser in ihrer Farbe (gebrochen: dunkel mit schrumpfendem Ring bis zum Wiedereinrasten).
 */
function drawBulkhead(o) {
  const near = 1 - o.z / BONUS_Z,
    // Ganz nah wird das Schott durchsichtig, damit man die Schiffe im Durchflug noch sieht
    a = (0.25 + 0.6 * near) * (o.z < 12 ? o.z / 12 : 1),
    slide = o.open * 400, // Wandhälften fahren beim Öffnen auseinander
    tl = bonusProj(0, 0, o.z),
    br = bonusProj(W, H, o.z),
    gl = bonusProj(o.gx - o.gw / 2 - slide, 0, o.z),
    gr = bonusProj(o.gx + o.gw / 2 + slide, 0, o.z),
    y0 = lx(tl.y),
    y1 = lx(br.y),
    L = lx(tl.x),
    Rt = lx(br.x),
    GL = lx(gl.x),
    GR = lx(gr.x);
  // Linke und rechte Wandhälfte
  gxRect(L, y0, Math.max(0, GL - L), y1 - y0, '#1a2433', a);
  gxRect(GR, y0, Math.max(0, Rt - GR), y1 - y0, '#1a2433', a);
  // Plattenfugen als Gerippe der Wand
  for (let k = 1; k < 4; k++) {
    const y = y0 + ((y1 - y0) * k) / 4;
    gxRect(L, y, Math.max(0, GL - L), 1, '#2c3a4f', a);
    gxRect(GR, y, Math.max(0, Rt - GR), 1, '#2c3a4f', a);
  }
  // Warnstreifen an den Kanten der Lücke: abwechselnd Bernstein und dunkel
  const sw = Math.max(2, (y1 - y0) / 14),
    ew = Math.max(2, ((br.s * 6) | 0) + 1);
  for (let y = y0, k = 0; y < y1; y += sw, k++) {
    const c = k % 2 ? '#ffb02e' : '#2a1d0a',
      h = Math.min(sw, y1 - y);
    gxRect(GL - ew, y, ew, h, c, a + 0.2);
    gxRect(GR, y, ew, h, c, a + 0.2);
  }
  gxGlowLine(GL, y0, GL, y1, 6, '#ffb02e', a * 0.5);
  gxGlowLine(GR, y0, GR, y1, 6, '#ffb02e', a * 0.5);
  // Rahmen oben und unten
  gxRect(L, y0, Rt - L, 2, '#7fd8ff', a * 0.6);
  gxRect(L, y1 - 2, Rt - L, 2, '#7fd8ff', a * 0.6);
  if (!o.locks || o.open >= 1) return;
  // Schlösser: glühen ab dem Erscheinen in ihrer Farbe, blinken bei Treffern
  for (const l of o.locks) {
    const q = bonusProj(l.x, LOCKS.lockY, o.z),
      X = lx(q.x),
      Y = lx(q.y),
      r = Math.max(2, 13 * q.s),
      col = l.who >= 0 ? bonusPilotCol(l.who) : BONUS_GOLD;
    if (l.hp > 0) {
      gxCircle(X, Y, r, l.fl > 0 ? '#ffffff' : l.no > 0 ? '#8090a0' : col, a + 0.25);
      gxCircle(X, Y, r * 0.45, '#2a1d0a', a + 0.2); // Schlüsselloch
      gxRect(X - 1, Y, 2, Math.max(1, r * 0.6), '#2a1d0a', a + 0.2);
      gxRing(X, Y, r + 2, r + 2, col, (0.4 + 0.5 * near) * (o.z < LOCKS.shootZ ? 1 : 0.5));
      gxGlow(X, Y, r * 2 + 4, col, 0.25 + 0.35 * near);
    } else {
      // Gebrochen: dunkle Fassung, der Ring schrumpft bis zum Wiedereinrasten
      const left = clamp(l.rt / LOCKS.relatch[l.who >= 0 ? 1 : 0], 0, 1);
      gxCircle(X, Y, r, '#3a2a22', a);
      gxRing(X, Y, r * (0.6 + left * 1.4), r * (0.6 + left * 1.4), col, 0.8);
    }
  }
}

/* ---------- Schießstand: Hilfen ---------- */

/** Farbe einer Drohne: Pilotenfarbe zu zweit, sonst gold. */
const galleryCol = o => (o.who >= 0 ? bonusPilotCol(o.who) : BONUS_GOLD);

/**
 * Neue Formation aus fünf Drohnen: Reihe, Bogen, Kreuz oder Keil um eine Mitte im oberen Feld. Die Drohnen
 * kommen gestaffelt von links nach rechts (GALLERY.step), manchmal ist eine davon eine Attrappe.
 * Zu zweit wechseln die Pilotenfarben von links nach rechts ab.
 */
function galleryFormation(bo, two) {
  const cx = R(230, W - 230),
    cy = R(135, H * 0.4),
    shapes = {
      row: [-2, -1, 0, 1, 2].map(j => [j * 62, 0]),
      arc: [-2, -1, 0, 1, 2].map(j => [j * 58, Math.abs(j) * Math.abs(j) * 12 - 20]),
      cross: [[-80, 0], [0, -48], [0, 0], [0, 48], [80, 0]],
      wedge: [-2, -1, 0, 1, 2].map(j => [j * 56, -Math.abs(j) * 26 + 26])
    },
    pts = pick(Object.values(shapes))
      .map(([dx, dy]) => [clamp(cx + dx, 60, W - 60), cy + dy])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    dj = Math.random() < GALLERY.decoy ? 1 + ((Math.random() * 4) | 0) : -1,
    id = ++bo.fid,
    v = BONUS_Z / GALLERY.rise;
  bo.fm[id] = { n: 0, got: 0, miss: 0 };
  let owner = 0;
  pts.forEach(([x, y], j) => {
    const decoy = j == dj;
    bo.it.push({ k: 'drone', f: id, x, y, z: BONUS_Z + j * GALLERY.step * v, st: 'in', hold: 0, hm: 1, hp: GALLERY.hp, decoy, fl: 0, no: 0, who: two && !decoy ? owner++ % 2 : -1 });
    if (decoy) return;
    bo.fm[id].n++;
    bo.max += GALLERY.base * GALLERY.multMax;
  });
  bo.max += GALLERY.full;
  bo.tx = cx;
  bonusCue(true);
}

/** Eine echte Drohne entwischt oder eine Attrappe wird getroffen: ein Glied der Lichtkette erlischt. */
function galleryCut(bo) {
  if (bo.mult <= 1) return;
  bo.mult--;
  bo.cut = 0.5;
  sfx('no');
}

/**
 * Schüsse gegen eine Drohne nahe der Ebene. Zu zweit prallen Schüsse des Piloten in der falschen Farbe ab
 * (fällt einer aus, zählt jeder). Echte Drohne: Faktor +1, Credits base × Faktor, ganze Formation = Zuschlag.
 * Attrappe: Schütze trudelt, ein Glied weg.
 */
function galleryShots(bo, o, two) {
  const q = bonusProj(o.x, o.y, o.z),
    r = GALLERY.r * q.s + 6;
  for (const b of G.pb) {
    if (b.dead || Math.hypot(b.x - q.x, b.y - q.y) > r) continue;
    b.dead = 1;
    const shooter = b.o && b.o.i !== undefined ? G.players[b.o.i] : null;
    if (two && o.who >= 0 && shooter && shooter.i != o.who && alive(G.players[o.who])) {
      o.no = 0.12; // falsche Farbe: prallt ab
      continue;
    }
    o.hp -= b.d;
    o.fl = 0.08;
    sfx('hit');
    if (o.hp > 0) continue;
    o.dead = 1;
    if (o.decoy) {
      explode(q.x, q.y, 12, '#ff3b30');
      galleryCut(bo);
      if (shooter) bonusHit(shooter);
      return;
    }
    bo.mult = Math.min(GALLERY.multMax, bo.mult + 1);
    bonusGain(GALLERY.base * bo.mult, q.x, q.y - 16, galleryCol(o));
    explode(q.x, q.y, 10, galleryCol(o));
    sfx('coin');
    const f = bo.fm[o.f];
    if (++f.got == f.n && !f.miss) {
      // Ganze Formation abgeräumt: Zuschlag, Klang und Kameraruck
      bonusGain(GALLERY.full, q.x, q.y - 36, '#ffffff');
      sfx('glow');
      pfxNet('burst', q.x, q.y, 0.6, BONUS_GOLD);
      bo.fullT = bo.t;
    }
    return;
  }
}

/**
 * Zeichnet eine Drohne in ihrer Tiefe: Sprite mit Kern in ihrer Farbe; treffbar ein Zielring, der mit der
 * verbleibenden Schwebezeit schrumpft. Attrappe: rote Stacheln und unruhiges Blinken.
 */
function drawGalleryDrone(bo, o) {
  const q = bonusImg(SP.sporeM.img, o.x, o.y, o.z, 34, { tint: o.decoy ? '#ff6b5a' : undefined }),
    x = lx(q.x),
    y = lx(q.y),
    r = 17 * q.s,
    col = galleryCol(o);
  if (o.fl > 0) gxCircle(x, y, r * 0.8, '#ffffff', 0.7);
  if (o.decoy) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + tt * 2;
      gxLine(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2, 1, '#ff3b30', 0.9);
    }
    if (((tt * 6) | 0) % 2) gxGlow(x, y, r + 6, '#ff3b30', 0.5);
    return;
  }
  gxCircle(x, y, Math.max(1, r * 0.3), col, 0.9); // Kern in der Zielfarbe
  if (o.no > 0) gxRing(x, y, r + 3, r + 3, '#8090a0', 0.9); // falscher Schütze: grauer Abprall
  if (o.z <= GALLERY.hitZ) {
    const left = o.st == 'hold' ? clamp(o.hold / o.hm, 0, 1) : o.st == 'in' ? 1 : 0;
    gxRing(x, y, r + 2 + left * 6, r + 2 + left * 6, col, 0.8);
    gxGlow(x, y, r + 8, col, 0.35);
  }
}

/**
 * Lichtkette des Schießstands im HUD (2D-Ebene): GALLERY.multMax Rauten neben dem Bonus-Konto, so viele hell
 * wie der Faktor; ein gerade verlorenes Glied blinkt rot.
 */
function drawGalleryChain(bo) {
  const x0 = W / 2 + 96,
    y = 34;
  for (let k = 0; k < GALLERY.multMax; k++) {
    const x = x0 + k * 14,
      lit = k < bo.mult,
      lost = bo.cut > 0 && k == bo.mult && ((tt * 10) | 0) % 2;
    ctx.fillStyle = lost ? '#ff4a5a' : lit ? BONUS_GOLD : '#ffffff22';
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + 5, y);
    ctx.lineTo(x, y + 5);
    ctx.lineTo(x - 5, y);
    ctx.fill();
    if (k + 1 < GALLERY.multMax) {
      ctx.fillStyle = k + 1 < bo.mult ? BONUS_GOLD : '#ffffff22';
      ctx.fillRect(x + 5, y - 0.5, 4, 1);
    }
  }
}
