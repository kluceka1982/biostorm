/* Biostorm · Glockenwurm (Endboss der Echogrotte, LV 9), ab v0.6.25 "Klöppelschlag"

   Vorher kannte er ein Muster (Lied mit Ringwellen, in der Pause Risse treffen, Gleichklang zu zweit doppelt) und
   der Koop-Weg entschied nichts. Jetzt kämpft er in drei Phasen nach seiner Energie, alles im Takt der Grotte
   (ECHO_BEAT, 96 BPM):
   1. Läuten (bis BELL.st2): Lied und Pause im Wechsel, Ringwellen auf den Glockenton, Splitterfächer, Schallstrahl.
   2. Kanon (bis BELL.st3): Die Ringwellen haben eine Lücke und kommen kurz darauf als Echo von der Seitenwand
      zurück (mit der Lücke an derselben Stelle). Dazu fallen Kristallsplitter von der Decke; zwei Schläge vorher
      leuchtet ihre Bahn.
   3. Totenglocke: Die Glocke sinkt tiefer und pendelt weit, im Lied schlägt sie auf jeden Schlag, der Wurmkopf
      stößt nach einer Warnspur quer durchs Feld.
   Koop-Zug Klöppelschlag (Pflicht): Unter der Glocke hängt der Klöppel und schaukelt im Takt, auf jedem Schlag steht
   er außen, abwechselnd links und rechts. Solange er außen steht, leuchtet seine Außenseite: Ein Treffer dann gibt
   ihm Schwung (einmal je Schlag). Der Schwungbogen unter der Glocke zeigt, wie weit er schon ausschlägt. Voll schlägt
   er an die Glocke: ein gewaltiger Ton, Kugeln in der Nähe zerspringen, die Glocke springt auf und nimmt eine
   Weile vollen Schaden (BELL.open).
   Zu zweit zählen nur Anstöße im Wechsel der Piloten (der Partner auf der anderen Seite), dafür verliert der Klöppel
   schneller Schwung (BELL.clap.leak). Allein (Ersatz, genauso Pflicht) zählt jeder Anstoß, man kann also wie auf
   der Schaukel von einer Seite anstoßen; der Klöppel schwingt dafür länger nach (leakSolo).
   Ohne den Zug kratzen Treffer auf die leuchtenden Risse in der Liedpause nur ein wenig ab (BELL.chip): sehr zäh.
   An jeder Phasenschwelle wird die Energie festgehalten: Die Glocke dröhnt, der Klöppel hängt still, Schüsse prallen
   ab, dann beginnt die nächste Phase. So überspringt man keine Phase.

   Alles liegt in G.boss (geht mit jedem Snapshot an den Gast, nur der Gastgeber rechnet): st Phase, sg Restzeit des
   Dröhnens, ph Lied ('sing') oder Pause ('rest'), ka Schwung des Klöppels 0..1, kc Uhr der Grotte in ms (ganze Zahl,
   damit der Klöppel beim Gast nicht ruckelt), kn letzter Schlag mit Anstoß, kby Pilot des letzten Anstoßes, open
   Restzeit der offenen Glocke, fl fallende Splitter, ew ausstehende Echowellen, lg Stoß des Kopfes, sb Schallstrahl.
   Die Ringwellen selbst laufen in G.ech.waves (js/echo.js, echoWaveAdd mit Lücke).
   Globale Namen mit bell/BELL_. Sprites bellBody/bellSeg/bellHead in js/echoart.js (Variante Y in js/howlart.js).
   Anbindung über BOSS_EXT.bell (js/boss.js), BOSS_SHOW.bell (js/bossshow.js), Bot-Haken über SEC_EXT (botGoal,
   botDanger; tools/balance.mjs). Lädt nach js/weaver.js (braucht ECHO_BEAT, echoWaveAdd, echoArc aus js/echo.js). */

/* ---------- Werte ---------- */

/**
 * Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * restY Ruhehöhe, low3 so viel tiefer hängt die Glocke in Phase 3, sway/swaySp Pendeln der Glocke (Ausschlag, Tempo).
 * hp Grundenergie (× Schwierigkeit, allein × soloHp), st2/st3 Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt,
 * surge so lange dröhnt sie an der Schwelle (unverwundbar), atk Pause zwischen zwei Angriffen je Phase.
 * bodyR Glocke, singT/restT Lied und Pause (restT allein × tw), toll Schläge zwischen zwei Glockentönen je Phase.
 * wave Ringwellen (v Tempo, max Reichweite, dmg Schaden, gw halbe Lücke in rad ab Phase 2, echo Verzögerung des
 *   Echos von der Wand, wander so weit [min, max] liegt die sichere Stelle neben dem markierten Piloten).
 * Windungen des Wurms: coilRX/coilRY Halbachsen, coilSing/coilRest Lage unter der Glocke im Lied/in der Pause,
 *   coilN Zahl, coilSpan Anteil des Kreises, segR Trefferradius, spinSing/spinRest Drehung.
 * Risse: crackR Radius, cracks Lage, chip Anteil Schaden in der Liedpause (der Weg ohne Zug).
 * Klöppel (clap): piv Aufhängung unter der Glockenmitte, len Länge, r Trefferradius der Kugel, amax größter
 *   Ausschlag (rad), idle Grundschaukeln, win ab diesem |cos| steht er außen (Anstoß zählt), push Schwung je Anstoß
 *   zu zweit/pushSolo allein, leak Schwungverlust je Sekunde zu zweit/leakSolo allein, clear Radius, in dem beim
 *   Anschlag Kugeln zerspringen.
 * open offen zu zweit/openSolo allein, dmg Schadensfaktor offen.
 * beam Schallstrahl (warn, t, w halbe Breite, dmg), fall Deckensplitter (warn Vorwarnung, v Fallgeschwindigkeit,
 *   w halbe Breite, dmg, spread Abstand des zweiten Splitters allein), lunge Stoß des Kopfes (warn, out, back,
 *   reach, r, dmg).
 */
const BELL = {
  restY: 140,
  low3: 36,
  sway: [0, 60, 70, 115],
  swaySp: [0, 0.3, 0.34, 0.5],
  hp: 900,
  soloHp: 0.86,
  st2: 0.6,
  st3: 0.25,
  surge: 1.8,
  atk: [0, 2.4, 1.8, 1.7],
  bodyR: 66,
  singT: 3.8,
  restT: 3.8,
  toll: [0, 2, 2, 1],
  wave: { v: 140, max: 600, dmg: 12, gw: 0.42, echo: 0.55, wander: [110, 220] },
  coilRX: 108,
  coilRY: 34,
  coilSing: 40, // Windungen hängen im Lied tief vor der Glocke ...
  coilRest: -14, // ... und ziehen sich in der Pause (und offen) hinter die Glocke zurück
  coilN: 12,
  coilSpan: 0.72,
  segR: 13,
  spinSing: 1.6,
  spinRest: 0.5,
  crackR: 14,
  cracks: [
    [-46, -8],
    [0, 68],
    [46, -8]
  ],
  chip: 0.3,
  clap: { piv: 58, len: 62, r: 13, amax: 0.85, idle: 0.2, win: 0.55, push: 0.2, pushSolo: 0.26, leak: 0.12, leakSolo: 0.08, clear: 170 },
  open: 4.5,
  openSolo: 4.8,
  dmg: 1,
  beam: { warn: 0.85, t: 0.5, w: 16, dmg: 26 },
  fall: { warn: 2 * ECHO_BEAT, v: 820, w: 13, dmg: 18, spread: 130 },
  lunge: { warn: 0.9, out: 0.32, back: 0.55, reach: 400, r: 20, dmg: 24 }
};
// Energie, Höhe und Solo-Faktor liest mkBossBody (js/boss.js) wie bei allen Bossen aus BOSS_CFG
BOSS_CFG.bell = BELL;

/* ---------- Kleine Helfer ---------- */

/** Spielen gerade zwei lebende Piloten? Nur dann müssen sich die Anstöße abwechseln. */
const bellDuo = b => !b.solo && G.players.filter(alive).length > 1;

/** Uhr der Grotte in Sekunden, wie sie im Bosszustand steht (beim Gast gleich wie beim Gastgeber). */
const bellClock = b => (b.kc || 0) / 1000;

/**
 * Lage des Klöppels: Aufhängung, Winkel, Kugel. cos > 0 = er steht links außen (gerade Schläge), < 0 rechts. Reine
 * Rechnung aus dem Zustand (darf beim Zeichnen laufen). Offen schwingt er wild nach, im Dröhnen hängt er still.
 */
function bellClapper(b) {
  const C = BELL.clap,
    px = b.x,
    py = b.y + C.piv,
    c = Math.cos((Math.PI * bellClock(b)) / ECHO_BEAT),
    amp = b.sg > 0 ? 0 : b.open > 0 ? 1 : Math.max(C.idle, b.ka || 0),
    a = -c * C.amax * amp; // links außen: negativer Winkel (Kugel links der Aufhängung)
  return { px, py, a, c, x: px + Math.sin(a) * C.len, y: py + Math.cos(a) * C.len, side: c > 0 ? -1 : 1 };
}

/** Steht der Klöppel gerade außen (Anstoß zählt)? Liefert den Schlag (ganze Zahl) oder -1. */
function bellClapWindow(b) {
  const t = bellClock(b),
    c = Math.cos((Math.PI * t) / ECHO_BEAT);
  if (b.open > 0 || b.sg > 0 || Math.abs(c) < BELL.clap.win) return -1;
  return Math.round(t / ECHO_BEAT);
}

/** Leuchtet der Klöppel gerade (außen und in diesem Schlag noch nicht angestoßen)? Für Zeichnen und Bot. */
const bellClapLit = b => {
  const n = bellClapWindow(b);
  return n >= 0 && n != b.kn;
};

/**
 * Liegt der Punkt (x, y) in der Glocke (Form aus echoBellHalfW, js/echoart.js)? pad verbreitert (Logik-Pixel). Die
 * Glocke ist oben schmal und unten weit, ein Kreis würde die Risse am Rand und im Mund verdecken.
 */
function bellInside(b, x, y, pad) {
  const k = 2 * ECHO_BELL_K, // Logik-Pixel je Entwurfspixel
    w = echoBellHalfW((y - b.y) / k);
  return w > 0 && Math.abs(x - b.x) < w * k + pad;
}

/** Lage von Riss j der Glocke (Logik-Koordinaten). */
const bellCrack = (b, j) => ({ x: b.x + BELL.cracks[j][0], y: b.y + BELL.cracks[j][1] });

/**
 * Windungen des Wurms um die Glocke: Liste { x, y, front, a } (front = vor der Glocke, blockt Schüsse und wird darüber
 * gezeichnet). Reine Rechnung aus dem Zustand, ändert nichts (darf auch beim Zeichnen laufen).
 */
function bellCoil(b) {
  const out = [];
  for (let j = 0; j < BELL.coilN; j++) {
    const a = (b.coilA || 0) + (j / BELL.coilN) * TAU * BELL.coilSpan,
      s = Math.sin(a);
    out.push({ x: b.x + Math.cos(a) * BELL.coilRX, y: b.y + (b.coilDy ?? BELL.coilSing) + s * BELL.coilRY, front: s > 0, a, j });
  }
  return out;
}

/** Ruhelage des Kopfes: am Ende der Windungen, etwas weiter außen. */
function bellHeadBase(b) {
  const a = (b.coilA || 0) + TAU * BELL.coilSpan + 0.25;
  return { x: b.x + Math.cos(a) * (BELL.coilRX + 10), y: b.y + (b.coilDy ?? BELL.coilSing) + Math.sin(a) * (BELL.coilRY + 6), a };
}

/** Wie weit der Kopf gerade aus der Ruhelage gestoßen ist (0 .. reach). */
function bellLungeDist(b) {
  const L = b.lg,
    C = BELL.lunge;
  if (!L || L.t < C.warn) return 0;
  const t = L.t - C.warn;
  if (t < C.out) return C.reach * (t / C.out);
  return C.reach * Math.max(0, 1 - (t - C.out) / C.back);
}

/** Kopf des Wurms: Ruhelage oder, beim Stoß, entlang der Warnspur vorgeschnellt (a = Blickwinkel). */
function bellHead(b) {
  const h = bellHeadBase(b),
    L = b.lg;
  if (!L) return h;
  const d = bellLungeDist(b);
  return { x: L.x + Math.cos(L.a) * d, y: L.y + Math.sin(L.a) * d, a: L.a, base: h };
}

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function bellGate(b) {
  if (b.st == 1) return b.max * BELL.st2;
  if (b.st == 2) return b.max * BELL.st3;
  return 0;
}

/**
 * Schaden an der Glocke: hält die Energie an der Schwelle der nächsten Phase fest. Erreicht sie sie, dröhnt sie und
 * die Phase wechselt. flash = 0 für Kratzer (sonst blinkt die ganze Glocke bei jedem).
 */
function bellDamage(b, amt, by, flash = 1) {
  const gate = bellGate(b);
  b.hp = Math.max(gate, b.hp - amt);
  if (flash) b.flash = 0.05;
  if (b.hp <= 0) return bossDie(b, by);
  if (gate && b.hp <= gate) bellSurge(b);
}

/** Phasenwechsel: Dröhnen, Klöppel hängt still, Glocke schließt sich, laufende Angriffe brechen ab. */
function bellSurge(b) {
  b.st++;
  bossSongStage(b.st); // Boss-Thema springt auf den nächsten Teil (js/audio.js)
  b.sg = BELL.surge;
  b.mi = 0;
  b.open = 0;
  b.ka = 0;
  b.kby = -1;
  b.sb = null;
  b.lg = null;
  b.ph = 'sing';
  b.pt = 0;
  b.toll = 0.35;
  addShake(4);
  sfx(b.st == 3 ? 'bossRage' : 'bossRoar');
  sfx('toll');
  pfxNet('burst', b.x, b.y + 20, 1.8, '#c89aff');
  if (G.ech) G.ech.waves.push({ x: b.x, y: b.y + 30, r: 8, v: 520, max: 260, dmg: 0, hit: [1, 1] }); // nur sichtbar
  if (b.st == 3) b.rage = 1; // rote Augen und Wut-Leuchten der Boss-Bühne
}

/* ---------- Anlegen und Ablauf ---------- */

BOSS_EXT.bell = {
  /** Anlegen: Phase 1, das Lied beginnt, Windungen tief vor der Glocke, Klöppel im Grundschaukeln. */
  mk(b) {
    b.hp = b.max = BELL.hp * b.hk;
    b.r = BELL.bodyR;
    b.st = 1;
    b.sg = 0;
    b.mi = 0; // Zähler der Angriffe (Reihenfolge je Phase)
    b.swT = 0; // Pendelzeit der Glocke
    b.dy = 0; // wie weit sie unter der Ruhehöhe hängt (Phase 3)
    b.ph = 'sing';
    b.pt = 0;
    b.coilA = 0;
    b.coilDy = BELL.coilSing;
    b.tb = 0; // Schläge seit dem letzten Glockenton
    b.toll = 0; // Nachschwingen des Glockentons (Bild)
    b.ka = 0; // Schwung des Klöppels
    b.kc = 0; // Uhr der Grotte in ms
    b.kn = -1; // Schlag des letzten Anstoßes
    b.kby = -1; // Pilot des letzten Anstoßes
    b.kf = 0; // Aufleuchten nach einem Anstoß
    b.open = 0; // Restzeit der offenen Glocke
    b.gx = W / 2; // sichere Stelle am Boden, auf die die Lücke der Ringwellen zeigt
    b.sb = null; // Schallstrahl { x, y, a, t, hit }
    b.lg = null; // Stoß des Kopfes { x, y, a, t, hit }
    b.fl = []; // Deckensplitter { x, t, hit }
    b.ew = []; // ausstehende Echowellen { t, x, y, ga }
  },

  /** Pro Bild: Pendeln, Lied und Pause, Klöppel, offene Glocke, Angriffe der Phase. */
  upd(b, dt) {
    const S = G.ech,
      clock = S ? S.clock : b.t;
    b.kc = Math.round(clock * 1000);
    // Pendeln; offen hängt sie still (das Fenster soll sich lohnen). In Phase 3 sinkt sie tiefer.
    if (!(b.open > 0)) b.swT += dt * BELL.swaySp[b.st];
    b.x = W / 2 + Math.sin(b.swT) * BELL.sway[b.st];
    b.dy += ((b.st == 3 ? BELL.low3 : 0) - b.dy) * Math.min(1, dt * 0.8);
    b.y = BELL.restY + b.dy; // updBoss (js/boss.js) zieht sonst zur Ruhehöhe zurück
    b.toll = Math.max(0, b.toll - dt);
    b.kf = Math.max(0, b.kf - dt);
    const sing = b.ph == 'sing';
    b.coilA += (sing ? BELL.spinSing * (b.st == 3 ? 1.3 : 1) : BELL.spinRest) * dt;
    b.coilDy += ((sing && !(b.open > 0) ? BELL.coilSing : BELL.coilRest) - b.coilDy) * Math.min(1, dt * 3);

    bellUpdClapper(b, dt);
    bellUpdAttacks(b, dt);

    // Dröhnen an der Schwelle: unverwundbar, kein Lied, keine neuen Angriffe
    if (b.sg > 0) {
      b.sg -= dt;
      return;
    }
    bellSong(b, dt);
    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = (BELL.atk[b.st] / Math.min(1.6, G.D)) * (b.open > 0 ? 1.4 : 1);
    bellAttack(b);
  },

  /**
   * Treffer: Zuerst der Klöppel (Anstoß, wenn er außen leuchtet), offen nimmt die ganze Glocke vollen Schaden, in der
   * Liedpause kratzen die Risse ein wenig ab. Windungen vor der Glocke und die geschlossene Glocke lassen alles abprallen.
   */
  hit(b, bl) {
    if (b.sg > 0) {
      if (bellInside(b, bl.x, bl.y, 2)) {
        clink(bl);
        return 1;
      }
      return 0;
    }
    // Klöppel: fängt Schüsse nur, solange er außen leuchtet (sonst fliegen sie an ihm vorbei zum Riss im Mund).
    // BAL_NOCOOP=1 (tools/balance.mjs) misst den Weg ohne Zug: dann stößt der Bot ihn nie an.
    const K = bellClapper(b);
    if (bellClapLit(b) && !window.BAL_NOCOOP && (bl.x - K.x) ** 2 + (bl.y - K.y) ** 2 < (BELL.clap.r + 3) ** 2) {
      bellPush(b, bl, K);
      return 1;
    }
    if (b.open > 0 && bellInside(b, bl.x, bl.y, 4)) {
      sfx('hit', 0, 0, bl.x);
      pfxNet('bhit', bl.x, bl.y);
      bellDamage(b, bl.d * BELL.dmg, bl.o);
      return 1;
    }
    if (b.ph == 'rest' && !(b.open > 0))
      for (let j = 0; j < 3; j++) {
        const c = bellCrack(b, j);
        if ((bl.x - c.x) ** 2 + (bl.y - c.y) ** 2 < BELL.crackR ** 2) {
          // Weg ohne Zug: nur ein Kratzer, kleiner Funke statt Blinken
          pfxNet('clink', bl.x, bl.y);
          sfx('tick');
          bellDamage(b, bl.d * diffChip(BELL.chip), bl.o, 0); // alter Weg × Stufe (js/diff.js)
          return 1;
        }
      }
    for (const s of bellCoil(b))
      if (s.front && (bl.x - s.x) ** 2 + (bl.y - s.y) ** 2 < (BELL.segR + 2) ** 2) {
        clink(bl);
        return 1;
      }
    if (bellInside(b, bl.x, bl.y, 2)) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziele für Suchsporen: offen die Glocke, sonst der leuchtende Klöppel. */
  targets(b, t) {
    if (b.sg > 0) return;
    if (b.open > 0) t.push({ x: b.x, y: b.y + 30 });
    else if (bellClapLit(b)) {
      const K = bellClapper(b);
      t.push({ x: K.x, y: K.y });
    }
  },

  /** Körperkontakt: Glocke, Windungen vor ihr und der Kopf (vor allem beim Stoß). */
  touch(b, p, hit) {
    const h = bellHead(b);
    return (
      bellInside(b, p.x, p.y, 2) ||
      bellCoil(b).some(s => s.front && hit(s.x, s.y, BELL.segR - 3)) ||
      (b.lg && hit(h.x, h.y, BELL.lunge.r - 6))
    );
  },

  /** Abgang: ein letzter, langer Glockenton, dann zerspringt die Glocke (Todesart 'shatter', js/bossshow.js). */
  death(b) {
    if (!b.lastToll) {
      b.lastToll = 1;
      sfx('toll');
    }
    return false;
  },

  /** Zeichnen (ändert keinen Zustand, auch für Schatten und Leuchtüberzug der Boss-Bühne). */
  draw(b) {
    bellDraw(b);
  }
};

/* ---------- Lied und Pause ---------- */

/**
 * Lied: Auf jeden toll-ten Schlag ein Glockenton mit Ringwelle aus der Mündung. Ab Phase 2 hat die Welle eine Lücke,
 * die auf eine sichere Stelle am Boden zeigt (wandert von Ton zu Ton), und kommt kurz darauf als Echo von der
 * Seitenwand zurück, mit der Lücke auf dieselbe Stelle. Pause: Risse leuchten (Kratzer ohne Zug), Zeitbalken.
 */
function bellSong(b, dt) {
  const S = G.ech,
    V = BELL.wave;
  b.pt += dt;
  if (b.ph == 'sing') {
    if (S && S.bt && ++b.tb >= BELL.toll[b.st]) {
      b.tb = 0;
      b.toll = 0.35;
      sfx('toll');
      const mx = b.x,
        my = b.y + 40;
      if (b.st == 1) echoWaveAdd(mx, my, V.v, V.max, V.dmg);
      else {
        // Sichere Stelle springt neben den markierten Piloten (wer stehen bleibt, wird getroffen), bleibt im Feld
        const p = lockTarget(b),
          off = (Math.random() < 0.5 ? -1 : 1) * R(V.wander[0], V.wander[1]);
        b.gx = clamp(p.x + off, 90, W - 90);
        if (Math.abs(b.gx - p.x) < V.wander[0]) b.gx = clamp(p.x - off, 90, W - 90); // am Rand: andere Seite
        const gy = H - 90;
        echoWaveAdd(mx, my, V.v, V.max, V.dmg, Math.atan2(gy - my, b.gx - mx), V.gw);
        // Echo von der Wand, die näher an der sicheren Stelle liegt
        const wx = b.gx < W / 2 ? 30 : W - 30,
          wy = H * 0.42;
        b.ew.push({ t: V.echo, x: wx, y: wy, ga: Math.atan2(gy - wy, b.gx - wx) });
      }
    }
    if (b.pt > BELL.singT * (b.st == 3 ? 1.3 : 1)) {
      b.ph = 'rest';
      b.pt = 0;
      sfx('open');
    }
  } else {
    const restT = BELL.restT * b.tw;
    if (!(b.open > 0)) gauge(b, restT - b.pt);
    if (b.pt > restT) {
      b.ph = 'sing';
      b.pt = 0;
      b.tb = BELL.toll[b.st] - 1; // gleich mit einem Ton einsetzen
      sfx('lock');
    }
  }
  // Ausstehende Echos
  for (const e of b.ew) {
    e.t -= dt;
    if (e.t <= 0) echoWaveAdd(e.x, e.y, V.v * 1.05, V.max + 200, V.dmg, e.ga, V.gw * 0.9);
  }
  b.ew = b.ew.filter(e => e.t > 0);
}

/* ---------- Klöppelschlag ---------- */

/** Klöppel fortschreiben: Schwung lässt nach, offen läuft das Fenster ab, voll schlägt er an. */
function bellUpdClapper(b, dt) {
  const C = BELL.clap,
    duo = bellDuo(b);
  if (b.open > 0) {
    b.open -= dt;
    gauge(b, b.open);
    if (b.open <= 0) {
      // Die Glocke schließt sich wieder, der Klöppel beruhigt sich
      b.open = 0;
      sfx('lock');
      pfxNet('burst', b.x, b.y + 30, 1.2, '#8a6aff');
    }
    return;
  }
  if (b.sg > 0) return;
  if (b.ka >= 1) return bellStrike(b); // voller Schwung (vom Anstoß im letzten Bild): Anschlag
  b.ka = Math.max(0, b.ka - (duo ? C.leak : C.leakSolo) * dt);
}

/**
 * Ein Schuss trifft die leuchtende Klöppelkugel (er steht außen und wurde in diesem Schlag noch nicht angestoßen): Der
 * Treffer gibt Schwung. Zu zweit nur im Wechsel der Piloten, sonst prallt der Schuss mit einem leisen Klang ab.
 */
function bellPush(b, bl, K) {
  const n = bellClapWindow(b),
    by = coopShooter(bl),
    duo = bellDuo(b);
  if (duo && by >= 0 && by == b.kby) {
    // Zu zweit derselbe Pilot noch einmal: der Anstoß zählt nicht (der Partner ist dran)
    pfxNet('clink', bl.x, bl.y);
    sfx('tick');
    return;
  }
  b.kn = n;
  b.kby = by;
  b.ka = Math.min(1, b.ka + (duo ? BELL.clap.push : BELL.clap.pushSolo));
  b.kf = 0.25;
  sfx('clapper');
  pfxNet('burst', K.x, K.y, 0.6, '#ff8af0');
}

/** Anschlag: Der Klöppel trifft die Glocke, gewaltiger Ton, Kugeln in der Nähe zerspringen, die Glocke springt auf. */
function bellStrike(b) {
  const C = BELL.clap,
    cx = b.x,
    cy = b.y + 40;
  b.open = bellDuo(b) ? BELL.open : BELL.openSolo;
  b.ka = 0;
  b.kby = -1;
  b.toll = 0.35;
  addShake(4);
  sfx('toll');
  sfx('crack');
  pfxNet('burst', cx, cy, 2, '#ffd8f8');
  G.eb = G.eb.filter(s => Math.hypot(s.x - cx, s.y - cy) > C.clear);
  if (G.ech) G.ech.waves.push({ x: cx, y: cy, r: 8, v: 560, max: C.clear + 60, dmg: 0, hit: [1, 1] }); // nur sichtbar
}

/* ---------- Angriffe ---------- */

/** Reihenfolge der Angriffe je Phase (läuft im Kreis). */
const BELL_SEQ = [
  [],
  ['beam', 'fan', 'fan', 'beam', 'fan'],
  ['fall', 'beam', 'fan', 'fall', 'fan'],
  ['lunge', 'fall', 'beam', 'lunge', 'fan', 'fall']
];

/** Startet den nächsten Angriff der Phase. */
function bellAttack(b) {
  const seq = BELL_SEQ[b.st],
    m = seq[b.mi++ % seq.length];
  if (m == 'beam' && !b.sb && !b.lg) {
    // Schallstrahl aus dem Maul auf den markierten Piloten (wechselt jedes Mal)
    nextLock(b);
    const h = bellHead(b),
      p = lockTarget(b);
    b.sb = { x: h.x, y: h.y, a: Math.atan2(p.y - h.y, p.x - h.x), t: 0, hit: [0, 0] };
    sfx('charge');
  }
  if (m == 'fan') {
    // Splitterfächer aus der Mündung (Phase 3: zwei Kugeln mehr); im Lied prallen sie an den Wänden ab
    const p = target(b.x, b.y),
      a = Math.atan2(p.y - b.y - 40, p.x - b.x),
      n = b.st == 3 ? 7 : 5;
    for (let j = 0; j < n; j++) {
      eShot(b.x, b.y + 40, a + (j - (n - 1) / 2) * 0.22, ebs() * 0.8);
      G.eb[G.eb.length - 1].ec = b.ph == 'sing' ? 1 : 0;
    }
  }
  if (m == 'fall') {
    // Deckensplitter über jedem Piloten, allein dazu einer daneben (in eine Richtung ausweichen)
    const list = G.players.filter(alive);
    for (const p of list) b.fl.push({ x: clamp(p.x, 30, W - 30), t: 0, hit: 0 });
    if (list.length == 1) {
      const p = list[0],
        side = p.x < W / 2 ? 1 : -1;
      b.fl.push({ x: clamp(p.x + side * BELL.fall.spread, 30, W - 30), t: -ECHO_BEAT * 0.5, hit: 0 });
    }
    sfx('warn');
  }
  if (m == 'lunge' && !b.lg && !b.sb) {
    // Stoß des Kopfes: Warnspur vom Kopf zum markierten Piloten, dann schnellt er hinaus und zurück
    nextLock(b);
    const h = bellHeadBase(b),
      p = lockTarget(b);
    b.lg = { x: h.x, y: h.y, a: Math.atan2(p.y - h.y, p.x - h.x), t: 0, hit: [0, 0] };
    sfx('charge');
  }
}

/** Laufende Angriffe fortschreiben: Schallstrahl, Deckensplitter, Stoß des Kopfes. */
function bellUpdAttacks(b, dt) {
  // Schallstrahl: Vorwarnung, dann trifft er jedes Schiff einmal, das nahe an seiner Linie steht
  const B = b.sb,
    CB = BELL.beam;
  if (B) {
    const before = B.t;
    B.t += dt;
    if (before < CB.warn && B.t >= CB.warn) sfx('laser');
    if (B.t >= CB.warn)
      for (const p of G.players) {
        if (!alive(p) || B.hit[p.i]) continue;
        const dx = p.x - B.x,
          dy = p.y - B.y,
          s = dx * Math.cos(B.a) + dy * Math.sin(B.a),
          q = Math.abs(-dx * Math.sin(B.a) + dy * Math.cos(B.a));
        if (s > 0 && q < CB.w) {
          B.hit[p.i] = 1;
          hurt(p, CB.dmg);
        }
      }
    if (B.t > CB.warn + CB.t) b.sb = null;
  }
  // Deckensplitter: leuchtende Bahn, dann fällt ein Kristall von der Decke
  const F = BELL.fall;
  for (const f of b.fl) {
    const was = f.t;
    f.t += dt;
    if (was < F.warn && f.t >= F.warn) sfx('shatter');
    if (f.t < F.warn || f.hit) continue;
    const y = -20 + (f.t - F.warn) * F.v;
    for (const p of G.players)
      if (alive(p) && Math.abs(p.x - f.x) < F.w + 6 && Math.abs(p.y - y) < 22) {
        hurt(p, F.dmg);
        f.hit = 1;
        pfxNet('burst', f.x, y, 0.8, '#d8c4ff');
      }
  }
  b.fl = b.fl.filter(f => f.t < F.warn + (H + 60) / F.v);
  // Stoß des Kopfes
  const L = b.lg,
    CL = BELL.lunge;
  if (L) {
    const before = L.t;
    L.t += dt;
    if (before < CL.warn && L.t >= CL.warn) sfx('laser');
    if (L.t >= CL.warn) {
      const h = bellHead(b);
      for (const p of G.players)
        if (alive(p) && !L.hit[p.i] && Math.hypot(p.x - h.x, p.y - h.y) < CL.r + 8) {
          L.hit[p.i] = 1;
          hurt(p, CL.dmg);
        }
    }
    if (L.t > CL.warn + CL.out + CL.back) b.lg = null;
  }
}

/* ---------- Zeichnen (ändert keinen Zustand) ---------- */

/** Ganzer Boss: hintere Windungen, Glocke, Risse, Klöppel, vordere Windungen, Kopf, Strahl, Splitter. */
function bellDraw(b) {
  const fl = b.flash > 0 || rageBlink(b),
    x = lx(b.x),
    y = lx(b.y),
    coil = bellCoil(b),
    head = bellHead(b),
    open = b.open > 0;
  const seg = s => {
    const S = SP.bellSeg,
      sx = lx(s.x),
      sy = lx(s.y),
      k = 0.82 + 0.18 * Math.sin(s.a);
    gxImg(S.img, sx - (S.w * k) / 2, sy - (S.h * k) / 2, { w: S.w * k, h: S.h * k });
    if (fl) gxImg(S.wh, sx - (S.w * k) / 2, sy - (S.h * k) / 2, { w: S.w * k, h: S.h * k, a: 0.5 });
  };
  // Glocke: schwingt beim Ton kurz nach, leuchtet von innen
  const sw = Math.sin(b.toll * 40) * b.toll * 3;
  drawBellChain(b, x + lx(sw), y);
  drawBellShards(b, x, y, false);
  drawBellSinew(coil, false);
  for (const s of coil) if (!s.front) seg(s);
  drawBellClapper(b, false); // Stange hinter der Glocke ansetzen
  gxGlow(x, y + 10, 52, '#c89aff', 0.1 + b.toll * 0.5);
  spr(SP.bellBody, b.x + sw, b.y, { sh: 12, fl });
  drawBellRunes(b, x + lx(sw), y);
  if (open) drawBellOpen(b, x, y);
  else if (b.ph == 'rest' || b.dying) for (let j = 0; j < 3; j++) drawBellCrack(b, j);
  drawBellSinew(coil, true);
  for (const s of coil) if (s.front) seg(s);
  drawBellShards(b, x, y, true);
  if (!b.dying) drawBellClapper(b, true);
  // Kopf am Ende der Windungen (beim Stoß vorgeschnellt), Maul glüht beim Laden
  const H2 = SP.bellHead,
    hx = lx(head.x),
    hy = lx(head.y),
    charging = (b.sb && b.sb.t < BELL.beam.warn) || (b.lg && b.lg.t < BELL.lunge.warn);
  if (head.base) {
    // Hals beim Stoß: Sehne von der Ruhelage bis zum Kopf
    const bx = lx(head.base.x),
      by = lx(head.base.y);
    gxLine(bx, by, hx, hy, 6, '#0c0618', 1);
    gxLine(bx, by, hx, hy, 2.5, '#3a1f5e', 1);
    gxGlowLine(bx, by, hx, hy, 6, '#ff8af0', 0.35);
  }
  if (charging) gxGlow(hx, hy + 6, 16, '#ff8af0', 0.5 + 0.5 * Math.sin(tt * 20) ** 2);
  drawBellJaws(b, hx, hy, Math.cos(head.a) < 0 ? -1 : 1, charging);
  gxImg(H2.img, hx - H2.w / 2, hy - H2.h / 2, { flip: Math.cos(head.a) < 0 });
  if (fl) gxImg(H2.wh, hx - H2.w / 2, hy - H2.h / 2, { a: 0.5, flip: Math.cos(head.a) < 0 });
  drawBellBeam(b);
  drawBellLunge(b);
  drawBellFalls(b);
  if (b.sb && b.sb.t < BELL.beam.warn && !b.dying) reticle(lockTarget(b), ((tt * 6) | 0) % 2 ? '#ff8af0' : '#c89aff');
}

/**
 * Klöppel: Stange von der Aufhängung im Glockenmund, schwere Kristallkugel. front = false zeichnet nur den Ansatz der
 * Stange (verschwindet hinter der Glocke), sonst Stange, Kugel und den Schwungbogen. Steht er außen und darf
 * angestoßen werden, glüht seine Außenseite hell und ein Ring pulst um die Kugel. Der Schwungbogen zeigt den
 * Ausschlag (blasser Bogen = voller Ausschlag, rosa Teil = Schwung jetzt).
 */
function drawBellClapper(b, front) {
  const C = BELL.clap,
    K = bellClapper(b),
    px = lx(K.px),
    py = lx(K.py),
    kx = lx(K.x),
    ky = lx(K.y),
    len = lx(C.len),
    r = lx(C.r);
  if (!front) {
    gxLine(px, py - 6, px, py, 3, '#0c0618', 1);
    return;
  }
  // Schwungbogen unter der Glocke: Punkte auf der Bahn der Kugel
  if (!(b.sg > 0)) {
    const ka = b.open > 0 ? 1 : b.ka || 0;
    for (let k = -12; k <= 12; k++) {
      const f = k / 12,
        a = f * C.amax,
        on = Math.abs(f) <= ka,
        qx = px + Math.sin(a) * (len + 8),
        qy = py + Math.cos(a) * (len + 8);
      gxRect(qx - 1, qy - 1, 2, 2, on ? '#ff8af0' : '#5a3a8a', on ? 0.95 : 0.5);
      if (on && ka > 0.7) gxGlow(qx, qy, 5, '#ff8af0', 0.4 * ka);
    }
  }
  // Stange und Aufhängung
  gxLine(px, py, kx, ky, 3.5, '#0c0618', 1);
  gxLine(px, py, kx, ky, 1.5, '#9070c8', 1);
  gxCircle(px, py, 2.5, '#1e1036', 1);
  gxCircle(px, py, 1.5, '#d8c4ff', 1);
  // Kugel: dunkler Kristall mit hellem Kern
  const lit = bellClapLit(b) && !b.dying;
  gxCircle(kx, ky, r + 1, '#0c0618', 1);
  gxCircle(kx, ky, r, '#3a1f5e', 1);
  gxCircle(kx - r * 0.25, ky - r * 0.3, r * 0.55, '#7a52b8', 1);
  gxCircle(kx - r * 0.35, ky - r * 0.4, r * 0.2, '#e8d8ff', 0.9);
  if (lit) {
    // Außenseite glüht (die Seite, auf der er gerade außen steht): hier gibt ein Treffer Schwung
    const ox = K.side * r * 0.45;
    gxCircle(kx + ox, ky, r * 0.6, '#ff8af0', 1);
    gxCircle(kx + ox, ky, r * 0.3, '#ffffff', 1);
    gxGlow(kx + ox, ky, 18, '#ff8af0', 0.8);
    // Ring um die Kugel: zu zweit in der Farbe des Piloten, der jetzt dran ist (der andere hat zuletzt angestoßen)
    const next = bellDuo(b) && b.kby >= 0 ? G.players[1 - b.kby] : null,
      rc = (next && next.c) || '#ffd8f8',
      rr = r + 3 + bellPulse() * 3;
    gxRing(kx, ky, rr, rr, rc, 0.9);
  }
  if (b.kf > 0) {
    // Anstoß gelungen: weißer Ring springt auf
    const k = b.kf / 0.25;
    gxRing(kx, ky, r + (1 - k) * 14, r + (1 - k) * 14, '#ffffff', k);
    gxGlow(kx, ky, 22, '#ffffff', 0.6 * k);
  }
  if (b.open > 0) gxGlow(kx, ky, 14, '#ffd8f8', 0.5);
}

/**
 * Offene Glocke nach dem Anschlag: Die Risse klaffen weit, weißes Licht bricht aus der ganzen Glocke und flackert im
 * Takt, ein heller Rand zeigt die verwundbare Fläche.
 */
function drawBellOpen(b, x, y) {
  const K = ECHO_BELL_K,
    pul = bellPulse();
  gxGlow(x, y + 12, 58, '#ffd8f8', 0.35 + pul * 0.25);
  for (let j = 0; j < 3; j++) {
    const c = bellCrack(b, j),
      cx = lx(c.x),
      cy = lx(c.y);
    gxGlow(cx, cy, 18, '#ffffff', 0.8);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + j,
        l = 6 + (k % 2) * 4;
      gxLine(cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l, 1.5, '#ffffff', 0.9);
    }
  }
  // Umriss der Glocke hell nachzeichnen (Klassisch ohne Leuchten trotzdem klar erkennbar)
  for (let by = -30; by <= 32; by += 2) {
    const w = echoBellHalfW(by) * K;
    if (w <= 0) continue;
    for (const s of [-1, 1]) gxRect(x + s * w - 1, y + by * K - 1, 2, 2, '#ffd8f8', 0.6 + pul * 0.4);
  }
}

/** Deckensplitter: zwei Schläge vorher eine gepunktete Bahn mit pulsender Marke am Boden, dann der fallende Kristall. */
function drawBellFalls(b) {
  const F = BELL.fall;
  for (const f of b.fl) {
    const x = lx(f.x);
    if (f.t < F.warn) {
      if (f.t < 0) continue;
      const k = f.t / F.warn,
        on = ((tt * 10) | 0) % 2;
      for (let yy = 4; yy < lx(H); yy += 7) gxRect(x - 0.5, yy, 1, 3, '#d8c4ff', on ? 0.25 + k * 0.35 : 0.15);
      const gy = lx(H - 90);
      gxRing(x, gy, 4 + k * 6, 2 + k * 3, '#ff8af0', 0.5 + k * 0.5);
      gxGlow(x, gy, 10, '#ff8af0', 0.3 + k * 0.4);
      continue;
    }
    if (f.hit) continue;
    const y = lx(-20 + (f.t - F.warn) * F.v),
      w = lx(F.w);
    // Kristallsplitter mit Spitze nach unten und Lichtschweif
    gxGlowLine(x, y - 30, x, y, 4, '#c89aff', 0.5);
    gxLine(x - w * 0.6, y - 14, x, y + 8, 3, '#0c0618', 1);
    gxLine(x + w * 0.6, y - 14, x, y + 8, 3, '#0c0618', 1);
    gxLine(x - w * 0.6, y - 14, x + w * 0.6, y - 14, 3, '#0c0618', 1);
    gxLine(x - w * 0.45, y - 12, x, y + 6, 1.5, '#d8c4ff', 1);
    gxLine(x + w * 0.45, y - 12, x, y + 6, 1.5, '#9fc8f0', 1);
    gxLine(x, y - 13, x, y + 4, 1, '#ffffff', 0.9);
  }
}

/** Stoß des Kopfes: Vorwarnung als gepunktete blaue Spur zum Ziel (blinkt schneller, je näher der Stoß). */
function drawBellLunge(b) {
  const L = b.lg,
    C = BELL.lunge;
  if (!L || L.t >= C.warn || b.dying) return;
  const x0 = lx(L.x),
    y0 = lx(L.y),
    k = L.t / C.warn,
    on = ((tt * (8 + k * 14)) | 0) % 2;
  for (let d = 12; d < lx(C.reach); d += 7)
    gxRect(x0 + Math.cos(L.a) * d - 1, y0 + Math.sin(L.a) * d - 1, 2, 2, '#9fe8ff', on ? 0.4 + k * 0.5 : 0.2);
  const ex = x0 + Math.cos(L.a) * lx(C.reach),
    ey = y0 + Math.sin(L.a) * lx(C.reach);
  gxRing(ex, ey, lx(C.r), lx(C.r), '#9fe8ff', 0.3 + k * 0.5);
}

/** Schallstrahl: gepunktete Linie als Warnung, dann ein flirrender Strahl mit Ringen. */
function drawBellBeam(b) {
  const C = BELL.beam,
    B = b.sb;
  if (!B) return;
  const x0 = lx(B.x),
    y0 = lx(B.y),
    L = 700,
    x1 = x0 + Math.cos(B.a) * L,
    y1 = y0 + Math.sin(B.a) * L;
  if (B.t < C.warn) {
    if (((tt * 12) | 0) % 2)
      for (let d = 10; d < L; d += 8) gxRect(x0 + Math.cos(B.a) * d, y0 + Math.sin(B.a) * d, 1.5, 1.5, '#ff8af0', 0.5);
    return;
  }
  const k = clamp((C.warn + C.t - B.t) * 4, 0, 1),
    w = lx(C.w);
  gxLine(x0, y0, x1, y1, w * 1.2, '#c89aff', 0.35 * k, true);
  gxLine(x0, y0, x1, y1, w * 0.35, '#ffffff', 0.9 * k);
  gxGlowLine(x0, y0, x1, y1, w, '#ff8af0', 0.6 * k);
  for (let d = (tt * 400) % 30; d < L; d += 30) {
    const px = x0 + Math.cos(B.a) * d,
      py = y0 + Math.sin(B.a) * d;
    gxRing(px, py, w * 0.6, w * 0.6, '#ffd8f8', 0.4 * k);
  }
}

/* ---------- Glockenwurm: bewegte Zierde (ab v0.5.9, nur Optik, ändert keinen Zustand) ---------- */

/** Schlag im Takt der Grotte (0..1, 1 genau auf dem Schlag, klingt schnell ab), aus der Spielzeit tt abgeleitet. */
const bellPulse = () => Math.max(0, 1 - ((tt / ECHO_BEAT) % 1) * 3);

/**
 * Aufhängung: eine Kette aus Kristallgliedern hängt von der Grottendecke an der Krone und schwingt beim Glockenton
 * mit. Abwechselnd liegende und stehende Glieder, an jedem dritten ein funkelnder Splitter.
 */
function drawBellChain(b, x, y) {
  const top = y - 37 * ECHO_BELL_K; // Oberkante der Krone
  for (let k = 0, yy = top; yy > -12; k++, yy -= 5) {
    const sx = x + Math.sin(b.toll * 40 + k * 0.4) * b.toll * (1 + k * 0.4),
      flat = k % 2 == 0;
    gxRing(sx, yy, flat ? 2.6 : 1.3, flat ? 1.3 : 2.6, '#1e1036', 1);
    gxRing(sx, yy, flat ? 2 : 0.8, flat ? 0.8 : 2, '#9070c8', 0.9);
    if (k % 3 == 1) gxCircle(sx + 2, yy, 0.7, '#e8f6ff', 0.4 + bellPulse() * 0.6);
  }
}

/**
 * Splitter, die langsam um die Glocke kreisen (hinten dunkler, vorn hell). front = nur die vorderen zeichnen.
 * Auf jedem Schlag blitzen sie auf; im Lied kreisen sie schneller.
 */
function drawBellShards(b, x, y, front) {
  const sp = b.ph == 'sing' ? 0.7 : 0.3,
    pul = bellPulse();
  for (let j = 0; j < 7; j++) {
    const a = tt * sp + (j / 7) * TAU,
      s = Math.sin(a);
    if (s > 0 != front) continue;
    const px = x + Math.cos(a) * 62,
      py = y + 14 + s * 16 + Math.sin(j * 2.3) * 4,
      tilt = a * 2 + j,
      len = 3 + (j % 3),
      dx = Math.cos(tilt) * len,
      dy = Math.sin(tilt) * len,
      k = front ? 1 : 0.45;
    gxLine(px - dx, py - dy, px + dx, py + dy, 2, '#1e1036', k);
    gxLine(px - dx, py - dy, px + dx, py + dy, 1, j % 2 ? '#9fc8f0' : '#d8c4ff', k);
    if (front && pul > 0.3) gxGlow(px, py, 8, '#e8f6ff', pul * 0.6);
  }
}

/**
 * Sehnen zwischen den Wurmgliedern: ein dunkler Strang mit violettem Kern, über den auf jedem Schlag ein Lichtpuls
 * vom Schwanz zum Kopf läuft. front = Abschnitte vor der Glocke (sonst die dahinter).
 */
function drawBellSinew(coil, front) {
  const pos = ((tt / ECHO_BEAT) % 1) * coil.length;
  for (let j = 0; j < coil.length - 1; j++) {
    const a = coil[j],
      c = coil[j + 1];
    if (a.front != front) continue;
    const x0 = lx(a.x),
      y0 = lx(a.y),
      x1 = lx(c.x),
      y1 = lx(c.y);
    gxLine(x0, y0, x1, y1, 5, '#0c0618', 1);
    gxLine(x0, y0, x1, y1, 2, '#3a1f5e', 1);
    const hit = Math.max(0, 1 - Math.abs(pos - j) * 1.2);
    if (hit > 0) gxGlowLine(x0, y0, x1, y1, 6, '#ff8af0', hit * 0.7);
  }
}

/**
 * Runen in den Zierbändern der Glocke: die eingelassenen Lichter leuchten im Takt der Reihe nach auf, im Lied
 * kräftig rosa, in der Pause (Risse frei) nur noch schwach. Wird ein Ton geschlagen, glühen alle auf.
 */
function drawBellRunes(b, x, y) {
  const K = ECHO_BELL_K,
    step = Math.floor(tt / ECHO_BEAT),
    sing = b.ph == 'sing' && !b.dying;
  for (const by of [-14, 8])
    for (let i = -4; i <= 4; i++) {
      const dx = i * 8 * K,
        w = echoBellHalfW(by) * K;
      if (Math.abs(dx) > w - 2) continue;
      const lit = (((i + step) % 4) + 4) % 4 == 0 || b.toll > 0.15,
        a = lit ? (sing ? 0.9 : 0.4) : 0.15;
      gxRect(x + dx - 1, y + by * K - 1, 2, 2, lit ? '#ffd8f8' : '#ff8af0', a);
      if (lit && sing) gxGlow(x + dx, y + by * K, 6, '#ff8af0', 0.5);
    }
  // Im dunklen Mund der Glocke lauern Augen (die Brut des Wurms): sie blinzeln einzeln und folgen dem Ziel
  const tg = target(b.x, b.y + 200),
    lk = tg ? clamp((tg.x - b.x) / 300, -1, 1) : 0,
    my = y + 29 * K;
  for (const [ex, ey, r, ph] of [
    [-14, 0.6, 1.3, 0],
    [-8, -0.8, 1, 0.37],
    [8, -0.6, 1.1, 0.71],
    [15, 0.8, 1.4, 0.18],
    [-19, 1.6, 0.8, 0.55]
  ]) {
    if ((tt * 0.3 + ph) % 1 < 0.06 || b.dying) continue; // Lidschlag
    const px = x + ex * K,
      py = my + ey;
    gxCircle(px, py, r + 0.5, '#12061e', 1);
    gxCircle(px, py, r, sing ? '#ff8af0' : '#c89aff', 1);
    gxRect(px + lk * r * 0.4 - 0.25, py - r * 0.8, 0.5, r * 1.6, '#12061e', 1);
    gxGlow(px, py, 5, '#ff8af0', 0.35);
  }
  // Nachschwingen: der Umriss der Glocke flirrt beim Ton seitlich nach (zwei blasse Abbilder)
  if (b.toll > 0.05) {
    const S = SP.bellBody,
      o = b.toll * 5;
    for (const s of [-1, 1]) gxImg(S.img, x - S.w / 2 + s * o, y - S.h / 2, { a: b.toll * 0.35 });
  }
}

/**
 * Kiefer des Wurmkopfs: zwei Kristallzangen vor dem Maul, die im Lied schnappen und beim Laden des Schallstrahls
 * weit aufklaffen; dazu Fühlerfäden, die nach hinten wehen. dir = Blickrichtung (1 rechts, -1 links).
 */
function drawBellJaws(b, hx, hy, dir, charging) {
  const open = charging ? 0.9 : 0.25 + Math.max(0, Math.sin(tt * 9)) * 0.35;
  for (const s of [-1, 1]) {
    const bx = hx + dir * 9,
      by = hy + 1 + s * 2,
      a = s * open,
      mx = bx + dir * Math.cos(a) * 6,
      my = by + Math.sin(a) * 6,
      ex = mx + dir * 4,
      ey = my - s * 2.5;
    gxLine(bx, by, mx, my, 2.4, '#0c0618', 1);
    gxLine(mx, my, ex, ey, 1.8, '#0c0618', 1);
    gxLine(bx, by, mx, my, 1.2, '#9fc8f0', 1);
    gxLine(mx, my, ex, ey, 0.9, '#e8f6ff', 1);
  }
  for (let j = 0; j < 3; j++) {
    let x = hx - dir * 6,
      y = hy - 4 + j * 2;
    for (let k = 0; k < 6; k++) {
      const nx = x - dir * 2,
        ny = y + Math.sin(tt * 5 + j * 1.7 + k * 0.8) * 0.9;
      gxLine(x, y, nx, ny, 0.6, '#d8c4ff', 0.7 - k * 0.1);
      x = nx;
      y = ny;
    }
  }
}

/** Risstreffer: Schulterrisse doppelt; trifft der andere Pilot binnen gleichWin, ist es Gleichklang (noch einmal doppelt). */

function drawBellCrack(b, j) {
  const c = bellCrack(b, j),
    x = lx(c.x),
    y = lx(c.y),
    pulse = 0.6 + 0.4 * Math.sin(tt * 10 + j),
    col = j == 1 ? '#ff8af0' : '#ffd8f8';
  gxGlow(x, y, 12, col, 0.7 * pulse);
  let px = x - 4,
    py = y - 3;
  for (let k = 1; k <= 4; k++) {
    const nx = x - 4 + k * 2,
      ny = y - 3 + k * 1.5 + (k % 2 ? -1.5 : 1.5);
    gxLine(px, py, nx, ny, 1, '#ffffff', 0.9);
    px = nx;
    py = ny;
  }
}

/* ---------- Boss-Bühne (js/bossshow.js) ---------- */

/** Aura des Glockenwurms: Schallringe, die langsam von der Glocke wegwandern, dazu ein kalter Lichthof. */
function bossShowAuraEcho(b, x, y, s) {
  gxGlow(x, y, s * 1.3, '#6a3ac0', 0.12);
  for (let k = 0; k < 4; k++) {
    const f = (tt * 0.35 + k / 4) % 1;
    echoArc(x, y + 6, s * (0.7 + f * 1.1), k % 2 ? '#c89aff' : '#ff8af0', 0.35 * (1 - f), 1, k % 2 == 1);
  }
}

BOSS_SHOW.bell = {
  sub: 'Der singende Abgrund',
  col: '#c89aff',
  hot: '#f0d8ff',
  size: 92,
  die: 'shatter',
  aura: (b, x, y, s) => bossShowAuraEcho(b, x, y, s),
  amb: (b, chance) => {
    if (chance(8)) pfxEmbers(b.x + R(-90, 90), b.y + R(-50, 60), 1, pick(['#e8d8ff', '#ff8af0', '#9fe8ff']), 40);
    if (chance(2)) pfxSmoke(b.x + R(-70, 70), b.y + R(10, 60), 1, '#3a2a5a', 8, 0.5, 1.4);
  }
};

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Wohin will Pilot p im Kampf gegen den Glockenwurm? Offen (und beim Dröhnen) unter die Glocke. Sonst unter die
 * äußere Lage des Klöppels: zu zweit Pilot 1 links, Pilot 2 rechts (das ergibt den Wechsel von selbst), allein links
 * (wie auf der Schaukel von einer Seite). window.BAL_NOCOOP (BAL_NOCOOP=1): unter die Glocke auf den Riss im Mund
 * (nur der Weg ohne Zug). Gibt [x, y] oder null.
 */
function bellBotGoal(p) {
  const b = G.boss;
  if (PAL.th != 'echo' || !b || b.k != 'bell' || b.dying || b.intro > 0) return null;
  const duo = bellDuo(b);
  if (window.BAL_NOCOOP || b.open > 0 || b.sg > 0) return [b.x + (duo ? (p.i ? 18 : -18) : 0), H - 90];
  const C = BELL.clap,
    side = duo ? (p.i ? 1 : -1) : -1,
    reach = Math.sin(C.amax * Math.max(C.idle, b.ka || 0)) * C.len;
  return [b.x + side * reach, H - 90];
}

/** Gefahren für den Bot: Schallstrahl, Bahnen der Deckensplitter (schon in der Vorwarnung), Spur des Kopfstoßes. */
function bellBotDanger(x, y) {
  const b = G.boss;
  if (PAL.th != 'echo' || !b || b.k != 'bell' || b.dying) return 0;
  let d = 0;
  if (b.sb) {
    const dx = Math.cos(b.sb.a),
      dy = Math.sin(b.sb.a),
      s = (x - b.sb.x) * dx + (y - b.sb.y) * dy;
    if (s > 0 && Math.abs((x - b.sb.x) * dy - (y - b.sb.y) * dx) < BELL.beam.w + 30) d += 4e5;
  }
  const F = BELL.fall;
  for (const f of b.fl) {
    if (f.hit || f.t < F.warn - 0.6) continue;
    // Gefälle zum Rand der Bahn hin, sonst findet der Bot nicht hinaus
    const q = F.w + 26 - Math.abs(x - f.x);
    if (q > 0) d += 3e5 + q * 8000;
  }
  const L = b.lg;
  if (L) {
    const C = BELL.lunge,
      dx = Math.cos(L.a),
      dy = Math.sin(L.a),
      s = (x - L.x) * dx + (y - L.y) * dy,
      q = Math.abs((x - L.x) * dy - (y - L.y) * dx);
    if (s > -20 && s < C.reach + 30 && q < C.r + 30) d += 4e5;
  }
  return d;
}

SEC_EXT.push({ botGoal: bellBotGoal, botDanger: bellBotDanger });
