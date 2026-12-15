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

/** Strömungsritt: Flugzeit eines Rings aus der Tiefe (s), Abstand zwischen zwei Ringen (s, sinkt gegen Ende
 *  um 0,5), Fangradius auf der Ebene (logische Pixel) und Stauchung der Ellipse. v0.4.32 (Phil: zu schwer):
 *  Flugzeit 1,9 → 2,8 s, Radius 46 → 60. */
const RING_FLY = 2.8,
  RING_GAP = 2.1,
  RING_R = 60,
  RING_SQ = 0.62,
  RING_BOLT_WARN = 1.15; // Vorwarnzeit einer Blitzsäule (s; v0.4.32: 0,9 → 1,15, Abstand 2,6 → 3 s)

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
                                         k = 'mark' (Landemarke) | 'gate' (Ring) | 'item' (schwebendes Ding),
                                         who = Pilot (Farbe) oder weglassen (gold)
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
      const col = g.who !== undefined ? bonusPilotCol(g.who) : BONUS_GOLD,
        near = clamp(u / Math.max(0.01, g.at), 0, 1);
      if (u >= g.at) {
        // Erreicht: kurzer Lichtring, der aufgeht
        const k = clamp((u - g.at) * 6, 0, 1),
          r = lx(g.r) * (1 + k);
        if (k < 1) gxRing(lx(g.x), lx(g.y), r, r * 0.6, '#ffffff', (1 - k) * fade);
        continue;
      }
      if (g.k == 'gate') bonusGateMark(g.x, g.y, g.r, 0.62, col, near);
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
  if (!bo.end && bo.mult > 1) txt('x' + bo.mult, W / 2 + 110, 40, 16, PAL.rim);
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
   cam(bo)                               optional: { rot, zoom } zusätzlich für die Mode-7-Kamera (z. B. Drehung)
   dur                                   optional: eigene Dauer in Sekunden (sonst BONUS_DUR)
   demo(two)                             optional: Vorführbild ohne Text (siehe Signal-System), sonst Grundmuster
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

  /* ---------- Strömungsritt (Tiefenschlund) ----------
     Werte (RING_*) stehen über BONUS_GAMES. Seit v0.4.32 langsamer, größer und mit Zielmarke auf der Ebene.
     Ringe aus Gas fliegen aus der Tiefe heran; wer im Moment des Durchflugs drin ist, kassiert.
     Doppelringe zählen zu zweit nur, wenn jeder Pilot durch einen der beiden fliegt.
     Blitzsäulen kündigen sich als flackernder Strich an und schlagen dann senkrecht ein. */
  rings: {
    name: 'Strömungsritt',
    fire: false,
    // Eigene Medaillenschwellen (v0.4.32, gemessen mit einem Bot mit Menschen-Reaktionszeit: ~60 % Anteil
    // bei ~3 Treffern, ohne Treffer ~87 %): normales Spiel = Silber, fast fehlerfrei = Gold
    medal: [0.25, 0.5, 0.72],
    tilt: 0.7,
    demo: two => bonusDemoSimple(two, { k: 'gate', r: RING_R, bad: 'bolt' }), // durch den Ring, Blitz meiden; zu zweit Doppelring
    start(bo) {
      bo.boltT = 6; // erster Blitz etwas später
    },
    update(bo, dt) {
      const prog = bonusProgress(bo);
      bo.spawn -= dt;
      if (bonusSpawning(bo) && bo.spawn <= 0) {
        bo.spawn = RING_GAP - prog * 0.5;
        const y = R(H * 0.5, H - 90);
        if (Math.random() < 0.35) {
          // Doppelring: zwei Ringe nebeneinander, gemeinsam gewertet
          const cx = R(220, W - 220),
            v = G.n > 1 ? 20 : 10;
          bo.max += v;
          bo.it.push({ k: 'ring', x: cx - 110, y, z: BONUS_Z, duo: 1, v, pair: bo.t });
          bo.it.push({ k: 'ring', x: cx + 110, y, z: BONUS_Z, duo: 1, v: 0, pair: bo.t });
        } else {
          const v = 5;
          bo.max += v * Math.max(1, G.players.filter(alive).length);
          bo.it.push({ k: 'ring', x: R(90, W - 90), y, z: BONUS_Z, v });
        }
      }
      // Blitzsäulen: RING_BOLT_WARN s Vorwarnung, dann 0,3 s Einschlag
      bo.boltT -= dt;
      if (bonusSpawning(bo) && bo.boltT <= 0) {
        // Zu zweit seltener: zwei Schiffe bieten doppelt so viel Ziel, und jeder Treffer kostet die gemeinsame Kasse
        bo.boltT = (3 - prog * 1) * (G.n > 1 ? 1.4 : 1);
        const live = G.players.filter(alive),
          aim = live.length ? pick(live) : null;
        bo.it.push({ k: 'bolt', x: aim ? clamp(aim.x + R(-30, 30), 40, W - 40) : R(40, W - 40), t: 0 });
        sfx('charge');
      }
      for (const o of bo.it) {
        if (o.k == 'ring') {
          o.z -= (BONUS_Z * dt) / RING_FLY;
          if (o.z > 0) continue;
          o.dead = 1;
          // Fangfeld: Ellipse wie die gezeichnete (Höhe = RING_SQ × Breite)
          const through = G.players.filter(p => alive(p) && Math.hypot(p.x - o.x, (p.y - o.y) / RING_SQ) < RING_R);
          o.hit = through.map(p => p.i);
          if (!o.duo) {
            for (const p of through) bonusGain(o.v, p.x, p.y - 20);
            if (through.length) sfx('coin');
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
      // Doppelringe: beide Hälften desselben Paars gerade abgeschlossen? Dann gemeinsam werten.
      for (const a of bo.it)
        if (a.k == 'ring' && a.duo && a.dead && a.v) {
          const b = bo.it.find(o => o != a && o.duo && o.pair == a.pair);
          const who = new Set([...(a.hit || []), ...((b && b.hit) || [])]),
            live = G.players.filter(alive).length;
          // Zu zweit: in jedem Ring ein anderer Pilot. Solo: einer der beiden Ringe genügt.
          const ok = live > 1 ? (a.hit || []).length && b && (b.hit || []).length && who.size >= 2 : who.size >= 1;
          if (ok) {
            bonusGain(a.v, (a.x + (b ? b.x : a.x)) / 2, a.y - 20, '#d6c2ff');
            sfx('pickShield');
          }
          a.v = 0;
        }
      bo.it = bo.it.filter(o => !o.dead);
    },
    draw(bo, front) {
      for (const o of bo.it) {
        if (o.k == 'ring') {
          // Zielmarke auf der Ebene, solange der Ring noch anfliegt (hinter den Schiffen)
          if (!front) bonusGateMark(o.x, o.y, RING_R, RING_SQ, o.duo ? '#b08aff' : '#7ff0e0', 1 - o.z / BONUS_Z);
          if (front != o.z < 20) continue;
          const q = bonusProj(o.x, o.y, o.z),
            rx = lx(RING_R) * q.s,
            col = o.duo ? '#b08aff' : '#7ff0e0',
            a = 0.35 + 0.65 * (1 - o.z / BONUS_Z);
          gxRing(lx(q.x), lx(q.y), rx, rx * RING_SQ, col, a);
          gxRing(lx(q.x), lx(q.y), rx + 1, rx * RING_SQ + 1, '#ffffff', a * 0.4);
          gxGlow(lx(q.x), lx(q.y), rx + 6, col, a * 0.4);
          // Doppelring: Lichtband zum Partner-Ring
          if (o.duo && o.v) {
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

  /* ---------- Schleusenflucht (Kerberos) ----------
     Schottwände rasen aus der Tiefe heran, jede mit einer Lücke. Wer beim Durchflug nicht in
     der Lücke ist, prallt ab. Manche Schotts tragen zwei Schlösser links und rechts: Werden beide
     zerschossen, bevor das Schott ankommt, fährt es ganz auf (zu zweit teilt man sich die Seiten). */
  locks: {
    name: 'Schleusenflucht',
    fire: true,
    tilt: 0.55,
    demo: two => bonusDemoSimple(two, { k: 'gate', r: 70, bad: null, fire: true, y: H - 140 }), // schießen, dann durch die Lücke
    start(bo) {},
    update(bo, dt) {
      const prog = bonusProgress(bo);
      bo.spawn -= dt;
      if (bonusSpawning(bo) && bo.spawn <= 0) {
        bo.spawn = 2.7 - prog * 0.9;
        const locked = Math.random() < (G.n > 1 ? 0.45 : 0.35);
        const wall = {
          k: 'wall',
          gx: R(150, W - 150), // Mitte der Lücke
          gw: G.n > 1 ? 170 : 150, // Breite der Lücke
          z: BONUS_Z,
          open: 0, // 0 bis 1: Schott fährt auf (beide Schlösser zerstört)
          locks: locked ? [{ x: W * 0.18, hp: 7 }, { x: W * 0.82, hp: 7 }] : null
        };
        // Jeder saubere Durchflug bringt 5, jedes Schloss 5 und das Öffnen 15 Credits
        bo.max += 5 * Math.max(1, G.players.filter(alive).length) + (locked ? 25 : 0);
        bo.it.push(wall);
      }
      const LOCK_Y = H * 0.42; // Höhe der Schlösser auf der Spielebene
      for (const o of bo.it) {
        o.z -= (BONUS_Z * dt) / 2.2; // Flugzeit 2,2 s
        if (o.locks && !o.open) {
          // Schüsse treffen die Schlösser an ihrer projizierten Position (erst, wenn sie näher als halb hinten sind)
          for (const l of o.locks) {
            if (l.hp <= 0 || o.z > 60) continue;
            const q = bonusProj(l.x, LOCK_Y, o.z),
              r = 26 * q.s + 6;
            for (const b of G.pb)
              if (!b.dead && Math.hypot(b.x - q.x, b.y - q.y) < r) {
                b.dead = 1;
                l.hp -= b.d;
                l.fl = 0.08;
                sfx('hit');
                if (l.hp <= 0) {
                  bonusGain(5, q.x, q.y);
                  explode(q.x, q.y, 10, '#ffb02e');
                  sfx('lock');
                }
              }
            l.fl = Math.max(0, (l.fl || 0) - dt);
          }
          if (o.locks.every(l => l.hp <= 0)) {
            o.open = 0.01;
            bonusGain(15, W / 2, H * 0.3, '#ffd25e');
            sfx('open');
          }
        }
        if (o.open) o.open = Math.min(1, o.open + dt * 2.5);
        if (o.z <= 0) {
          o.dead = 1;
          // Durchflug: in der Lücke (oder Schott offen) gibt es Credits, sonst Aufprall
          for (const p of G.players) {
            if (!alive(p)) continue;
            const inGap = o.open >= 1 || Math.abs(p.x - o.gx) < o.gw / 2 - 10;
            if (inGap) bonusGain(5, p.x, p.y - 20);
            else bonusHit(p);
          }
          sfx(o.open ? 'gust' : 'scrape');
        }
      }
      bo.it = bo.it.filter(o => !o.dead);
    },
    draw(bo, front) {
      // Fernste Schotts zuerst, damit nähere davor liegen
      const walls = bo.it.filter(o => o.k == 'wall' && front == o.z < 12).sort((a, b) => b.z - a.z);
      for (const o of walls) drawBulkhead(o);
    }
  },

  /* ---------- Schießstand (überall) ----------
     Zieldrohnen steigen aus der Tiefe auf die Spielebene, schweben dort kurz und tauchen wieder ab.
     Treffbar sind sie nur, solange sie fast auf der Ebene sind. Jeder Treffer erhöht den Faktor:
     zu zweit nur, wenn abwechselnd getroffen wird; eine verpasste Drohne setzt ihn zurück.
     Rote Stachel-Attrappen nicht treffen, sonst trudelt der Schütze. */
  gallery: {
    name: 'Schießstand',
    fire: true,
    tilt: 0.5,
    demo: two => bonusDemoSimple(two, { k: 'item', bad: null, fire: true, y: H - 110, dx: 140 }), // unter die Drohne, feuern
    start(bo) {
      bo.last = -1; // wer zuletzt getroffen hat (für den Wechsel zu zweit)
    },
    update(bo, dt) {
      const prog = bonusProgress(bo);
      bo.spawn -= dt;
      if (bonusSpawning(bo) && bo.spawn <= 0) {
        bo.spawn = 1.3 - prog * 0.5;
        const decoy = Math.random() < 0.2;
        if (!decoy) bo.max += 3 * 3; // im Mittel etwa Faktor 3 erreichbar
        bo.it.push({ k: 'drone', x: R(80, W - 80), y: R(110, H * 0.5), z: BONUS_Z, st: 'in', hold: 0, hp: 2, decoy, fl: 0 });
      }
      for (const o of bo.it) {
        o.fl = Math.max(0, o.fl - dt);
        if (o.st == 'in') {
          // Aufsteigen in 1,2 s, dann auf der Ebene verweilen (gegen Ende kürzer)
          o.z -= (BONUS_Z * dt) / 1.2;
          if (o.z <= 0) {
            o.z = 0;
            o.st = 'hold';
            o.hold = 1.8 - prog * 0.6;
          }
        } else if (o.st == 'hold') {
          o.hold -= dt;
          if (o.hold <= 0) o.st = 'out';
        } else {
          o.z += (BONUS_Z * dt) / 0.8;
          if (o.z >= BONUS_Z) {
            o.dead = 1;
            // Echte Drohne entwischt: Faktor zurück auf 1
            if (!o.decoy && bo.mult > 1) {
              bo.mult = 1;
              sfx('no');
            }
          }
        }
        // Treffer nur nah an der Ebene
        if (o.dead || o.z > 15) continue;
        const q = bonusProj(o.x, o.y, o.z),
          r = 16 * q.s + 6;
        for (const b of G.pb) {
          if (b.dead || Math.hypot(b.x - q.x, b.y - q.y) > r) continue;
          b.dead = 1;
          o.hp -= b.d;
          o.fl = 0.08;
          sfx('hit');
          if (o.hp > 0) continue;
          o.dead = 1;
          const shooter = b.o && b.o.i !== undefined ? G.players[b.o.i] : null;
          if (o.decoy) {
            // Attrappe getroffen: Schütze trudelt, Faktor weg
            explode(q.x, q.y, 12, '#ff3b30');
            bo.mult = 1;
            if (shooter) bonusHit(shooter);
          } else {
            // Faktor steigt: solo bei jedem Treffer, zu zweit nur beim Wechsel des Schützen
            const who = shooter ? shooter.i : 0;
            if (G.n == 1 || who != bo.last) bo.mult = Math.min(5, bo.mult + (bo.last < 0 && G.n > 1 ? 0 : 1));
            bo.last = who;
            bonusGain(3 * bo.mult, q.x, q.y - 16);
            explode(q.x, q.y, 10, '#7fd8ff');
            sfx('coin');
          }
          break;
        }
      }
      bo.it = bo.it.filter(o => !o.dead);
    },
    draw(bo, front) {
      for (const o of bo.it) {
        if (front != o.z < 15) continue;
        const q = bonusImg(SP.sporeM.img, o.x, o.y, o.z, 34, { tint: o.decoy ? '#ff6b5a' : undefined }),
          x = lx(q.x),
          y = lx(q.y),
          r = 17 * q.s;
        if (o.fl > 0) gxCircle(x, y, r * 0.8, '#ffffff', 0.7);
        if (o.decoy) {
          // Attrappe: rote Stacheln rundherum und unruhiges Blinken
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * TAU + tt * 2;
            gxLine(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2, 1, '#ff3b30', 0.9);
          }
          if (((tt * 6) | 0) % 2) gxGlow(x, y, r + 6, '#ff3b30', 0.5);
        } else if (o.z < 15) {
          // Treffbar: Zielring, der mit der verbleibenden Zeit schrumpft
          const left = o.st == 'hold' ? clamp(o.hold / 1.8, 0, 1) : o.st == 'in' ? 1 : 0;
          gxRing(x, y, r + 2 + left * 6, r + 2 + left * 6, '#7fd8ff', 0.7);
          gxGlow(x, y, r + 8, '#7fd8ff', 0.35);
        }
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

/**
 * Zeichnet ein Schott der Schleusenflucht in seiner Tiefe: zwei Wandhälften links und rechts der
 * Lücke (fahren beim Öffnen nach außen), Warnkanten an der Lücke und die Schlösser.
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
    y1 = lx(br.y);
  // Linke und rechte Wandhälfte
  gxRect(lx(tl.x), y0, Math.max(0, lx(gl.x) - lx(tl.x)), y1 - y0, '#1a2433', a);
  gxRect(lx(gr.x), y0, Math.max(0, lx(br.x) - lx(gr.x)), y1 - y0, '#1a2433', a);
  // Warnkanten an der Lücke (bernsteinfarben) und oberer/unterer Rahmen
  gxRect(lx(gl.x) - 1, y0, 2, y1 - y0, '#ffb02e', a + 0.2);
  gxRect(lx(gr.x) - 1, y0, 2, y1 - y0, '#ffb02e', a + 0.2);
  gxGlowLine(lx(gl.x), y0, lx(gl.x), y1, 6, '#ffb02e', a * 0.5);
  gxGlowLine(lx(gr.x), y0, lx(gr.x), y1, 6, '#ffb02e', a * 0.5);
  gxRect(lx(tl.x), y0, lx(br.x) - lx(tl.x), 2, '#7fd8ff', a * 0.6);
  gxRect(lx(tl.x), y1 - 2, lx(br.x) - lx(tl.x), 2, '#7fd8ff', a * 0.6);
  // Querstreben als Gerippe der Wand
  for (let k = 1; k < 4; k++) {
    const y = y0 + ((y1 - y0) * k) / 4;
    gxRect(lx(tl.x), y, Math.max(0, lx(gl.x) - lx(tl.x)), 1, '#2c3a4f', a);
    gxRect(lx(gr.x), y, Math.max(0, lx(br.x) - lx(gr.x)), 1, '#2c3a4f', a);
  }
  // Schlösser: rot leuchtend, solange intakt (blinken bei Treffern), dunkel wenn zerstört
  if (o.locks && !o.open)
    for (const l of o.locks) {
      const q = bonusProj(l.x, H * 0.42, o.z),
        r = 13 * q.s;
      if (l.hp > 0) {
        gxCircle(lx(q.x), lx(q.y), r, l.fl > 0 ? '#ffffff' : '#ff5a2a', a + 0.2);
        gxCircle(lx(q.x), lx(q.y), r * 0.45, '#ffe0c0', a + 0.2);
        gxGlow(lx(q.x), lx(q.y), r * 2 + 4, '#ff5a2a', 0.5 * near);
      } else gxCircle(lx(q.x), lx(q.y), r, '#3a2a22', a);
    }
}
