/* Biostorm · Zweite Ereignisse je Sektor und Stimmung der alten Ereignisse (ab v0.4.5).

   Phil (2026-12-10): Jeder Sektor bekommt zwei spürbare Ereignisse wie den Eissturm, passend zum Sektor.
   Das erste Ereignis steht wie bisher als "event" im Wellenskript (js/sector.js, js/frost.js, js/grave.js),
   das zweite als "event2" (WAVES in js/game.js, etwa Sekunde 40, läuft parallel zu den Wellen):
   - Brutnest: Herzschlag. Die Wände ziehen sich im Takt zusammen (dumpfes Pochen, rotes Pulsieren und eine Linie
     bis zur Zielkante warnen vor). Ab v0.5.5 dreimal im Sektor, jedes Mal stärker (BEAT_LVL).
   - Tiefenschlund: Gasstrudel. Ein Wirbel treibt durchs Bild, zieht Schiffe und Kugeln an; im Auge tut es weh.
   - Kerberos: Hüllenbruch. Ein Leck an einer Seite saugt alles hin, Trümmer fliegen quer zum Loch.
   - Kern: Nervensturm. Leuchtende Impulsbänder laufen übers Bild, nur eine Lücke ist sicher; wer getroffen
     wird, ist kurz gelähmt (träge, kein Feuer).
   - Frostschweif: Glatteis. Die Schiffe rutschen nach und bremsen schwer, Eisnebel liegt über allem.
   - Schiffsfriedhof: Magnetsturm. Ein Pol wechselt die Seite, zieht Schiffe, Kugeln und Schrott an.
   Dazu bekommen Gewebefeld (Pfützen, Adern, grüner Dunst), Alarm (Drehlichter) und Trümmerfeld (Staub,
   Funkenregen) mehr Stimmung. Alles hängt über SEC_EXT (js/sector.js) ein; der Zustand liegt in G.ev und
   geht so auch an den Gast. Keine Texte außer dem Namen beim Start. */

/* ---------- Werte ---------- */

/** Dauer der zweiten Ereignisse in Sekunden. */
const EV2_DUR = 13;
/**
 * Herzschlag: Vorwarnung (s), wie lange die Wände zu sind (s) und Grundwerte für Takt (s) und Einzug je Seite (px).
 * v0.5.5 (Phil: "zu wenig bedrohlich, Spielfläche noch enger, nicht nur einmal"): Der Herzschlag kommt dreimal im
 * Brutnest (Wellenskript in js/game.js) und wird jedes Mal stärker (BEAT_LVL: tieferer Einzug, schnellerer Takt).
 * Innerhalb eines Ereignisses wachsen die Schläge von BEAT_RAMP auf den vollen Einzug an.
 */
const BEAT_CYCLE = 2.4,
  BEAT_WARN = 0.7,
  BEAT_HOLD = 0.7,
  BEAT_SQUEEZE = 150;
/** Stufe je Auftritt im Sektor (1., 2., 3. Herzschlag): Einzug je Seite (px) und Takt (s). Früher 100 px / 2,4 s. */
const BEAT_LVL = [
  { sq: 150, cyc: 2.4 },
  { sq: 175, cyc: 2.2 },
  { sq: 180, cyc: 2.1 }
];
/** Erster Schlag eines Ereignisses hat diesen Anteil des vollen Einzugs, danach wächst es bis 1. */
const BEAT_RAMP = 0.7;
/**
 * Sicherheitsabstand: Was der Herzschlag mindestens frei lässt (Logik-Pixel), damit es eng wird, aber nie zu.
 * Ohne Spaltwand die ganze Gangbreite, mit Spaltwand jeder der zwei Gänge. Das Schiff ist 22 px breit.
 */
const BEAT_MIN_GAP = 240,
  BEAT_MIN_LANE = 100;
/** Über so viele px Bauteil-Vorsprung wird der Einzug einer Seite am Slalom-Zahn weich ausgeblendet. */
const BEAT_TER_FADE = 40;
/** Gasstrudel: Reichweite des Sogs, stärkster Zug (px/s), Radius des Auges, Schaden im Auge je Sekunde. */
const VORTEX_R = 300,
  VORTEX_PULL = 150,
  VORTEX_EYE = 46,
  VORTEX_DPS = 30;
/** Hüllenbruch: Sog zur Seite (px/s, die Schiffe fliegen etwa 260 px/s), Takt und Tempo der Trümmer. */
const BREACH_PULL = 120,
  BREACH_DEBRIS_T = 0.7,
  BREACH_DEBRIS_V = 330;
/**
 * Nervensturm: Takt der Impulsbänder (s), Vorwarnung (s), Tempo (px/s), Höhe des Bandes, Breite der Lücke, Lähmung (s).
 * Tempo v0.4.30 (Phil): 300 → 130 px/s, ein Band braucht jetzt knapp 5 s durchs Bild statt gut 2 s. Der Takt wächst mit,
 * damit die Bänder gut 440 px Abstand halten (3,4 s × 130 px/s) und man zwischen zwei Lücken in Ruhe umsteuern kann.
 */
const NERVE_CYCLE = 3.4,
  NERVE_WARN = 0.8,
  NERVE_V = 130,
  NERVE_H = 26,
  NERVE_GAP = 170,
  NERVE_STUN = 0.9;
/** Glatteis: wie schnell die Schiffe die gewünschte Geschwindigkeit annehmen (je Sekunde; klein = rutschig). */
const ICE_GRIP = 3.5;
/** Magnetsturm: Polwechsel (s), Vorwarnung (s), Zug auf Schiffe und Kugeln (px/s bzw. px/s²), Schrott-Takt. */
const MAG_CYCLE = 4.2,
  MAG_WARN = 0.9,
  MAG_PULL = 80,
  MAG_BEND = 160,
  MAG_SCRAP_T = 0.9;

/** Name und Farbe der zweiten Ereignisse je Thema (Text erscheint kurz beim Start). */
const EV2 = {
  bio: { k: 'beat', name: 'Herzschlag', col: '#ff6a7a', sfx: 'heartbeat' },
  deep: { k: 'vortex', name: 'Gasstrudel', col: '#b08aff', sfx: 'vortex' },
  mech: { k: 'breach', name: 'Hüllenbruch', col: '#ffb02e', sfx: 'breach' },
  hive: { k: 'nerves', name: 'Nervensturm', col: '#d27aff', sfx: 'nerve' },
  ice: { k: 'glaze', name: 'Glatteis', col: '#bfefff', sfx: 'freeze' },
  grave: { k: 'magnet', name: 'Magnetsturm', col: '#7fb8ff', sfx: 'magnet' }
};

/**
 * Wandeinzug des Herzschlags auf Seite s an Strecke d (wallL/wallR in js/game.js addieren ihn). Ein Schiff dicht
 * an der Wand stemmt sie auf (flyBrace, js/coopfly.js). Im Titel gibt es noch keinen Spielzustand G.
 */
const evSqueeze = (s, d) => (G && G.sq ? beatCap(G.sq, s, d) * (1 - flyBrace(s)) : 0);

/**
 * Einzug sq auf Seite s an Strecke d so weit kürzen, dass Engpass, Slalom oder Spaltwand aus dem Levelbau
 * (js/terrain.js) zusammen mit dem Herzschlag nie den ganzen Weg schließen (BEAT_MIN_GAP bzw. BEAT_MIN_LANE).
 */
function beatCap(sq, s, d) {
  if (d === undefined || !WK) return sq;
  const base = q => WK * Math.max(0, wallF(d, q), terWall(d, q)),
    bl = base(0),
    br = base(1),
    sp = terSpine(d);
  // Mit Spaltwand: nur der eigene Gang auf Seite s wird enger
  if (sp) return clamp(s ? W - br - sp[1] - BEAT_MIN_LANE : sp[0] - bl - BEAT_MIN_LANE, 0, sq);
  // Formt ein Bauteil (Slalom-Zahn, Engpass) die Wand auf einer Seite, bleibt diese Seite ruhig und nur die
  // Gegenseite pocht (sonst schieben Zahn und Herzschlag die Schiffe von beiden Seiten in die Zange).
  // Weich überblendet (BEAT_TER_FADE px), sonst entstehen an Zahnrändern Sprünge in der Wand. wallF kann
  // negativ sein (Wand ganz zurückgezogen), darum erst ab 0 vergleichen (sonst klaffen Lücken in der Wand).
  const ter = q => clamp((terWall(d, q) - Math.max(0, wallF(d, q))) / BEAT_TER_FADE, 0, 1),
    tl = ter(0),
    tr = ter(1),
    free = clamp((W - bl - br - BEAT_MIN_GAP) / (1 + 1 - Math.max(tl, tr)), 0, sq);
  return free * (1 - (s ? tr : tl));
}

/** Wievielter Herzschlag im Sektor gerade beginnt (0, 1, 2 …): zählt die schon gestarteten "event2"-Einträge. */
const beatNo = () => Math.max(0, (G.script || []).filter(w => w.k == 'event2' && w.t <= G.wt).length - 1);

/** Startet das zweite Ereignis des Sektors (Wellenskript-Eintrag "event2"). Läuft schon eins, entfällt es. */
function startEvent2() {
  const e = EV2[PAL.th];
  if (!e || G.ev) return;
  G.ev = { k: e.k, ext: 1, t: 0, n: 0, next: 0.6, dur: EV2_DUR, fl: [] };
  if (e.k == 'vortex') Object.assign(G.ev, { x: R(W * 0.3, W * 0.7), y: 60, a: 0 });
  if (e.k == 'breach') Object.assign(G.ev, { side: Math.random() < 0.5 ? 0 : 1, y: R(200, 360) });
  if (e.k == 'magnet') G.ev.side = Math.random() < 0.5 ? 0 : 1;
  if (e.k == 'beat') {
    // Stufe nach Auftritt im Sektor: jeder weitere Herzschlag drückt tiefer und schlägt schneller
    const L = BEAT_LVL[Math.min(beatNo(), BEAT_LVL.length - 1)];
    Object.assign(G.ev, { sqMax: L.sq, cyc: L.cyc });
  }
  fText(W / 2, H / 2 - 60, e.name, e.col);
  sfx(e.sfx);
}

/* ---------- Helfer ---------- */

/** Anteil des Ereignisses, der gerade wirkt: blendet am Anfang und Ende je eine Sekunde weich ein und aus. */
const evFade = ev => clamp(Math.min(ev.t, ev.dur - ev.t), 0, 1);

/** Schiff an Wand und Bildrand halten (ohne Schaden), nachdem ein Ereignis es verschoben hat. */
function evKeepIn(p) {
  p.x = clamp(p.x, 14, W - 14);
  p.y = clamp(p.y, 64, H - 24);
  p.x = clamp(p.x, wallL(p.y) + 11, W - wallR(p.y) - 11);
}

/**
 * Fliegende Trümmer (Hüllenbruch, Magnetsturm): { x, y, vx, vy, r, a } fliegen geradeaus, treffen Schiffe
 * einmal (Schaden dmg) und verschwinden außerhalb des Bildes. Abschießen lassen sie sich nicht, aber man sieht
 * sie früh kommen (sie starten am Rand).
 */
function updFlyers(list, dt, dmg) {
  for (const f of list) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.a += dt * 4;
    for (const p of G.players)
      if (!f.hit && alive(p) && Math.hypot(p.x - f.x, p.y - f.y) < f.r + 9) {
        hurt(p, dmg);
        f.hit = 1;
        pfxNet('burst', f.x, f.y, 0.5, '#ffcf6a');
      }
    if (f.x < -80 || f.x > W + 80 || f.y > H + 80) f.dead = 1;
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].dead || list[i].hit) list.splice(i, 1);
}
/** Trümmerstück zeichnen: drehendes Blech aus dem Rock-Sprite des Sektors (mit Funkenschweif). */
function drawFlyer(f) {
  const s = SP['rock' + (ROCK_KEY[PAL.th] || 'B')] || SP.rockB;
  gxLine(lx(f.x), lx(f.y), lx(f.x - f.vx * 0.08), lx(f.y - f.vy * 0.08), 2, '#ffcf6a', 0.35);
  if (s) gxImg(s.img, lx(f.x) - f.r / 2, lx(f.y) - f.r / 2, { w: f.r, h: f.r });
}

/** Wo ist das Impulsband gerade? Liefert y oder null (Vorwarnung oder schon durch). */
const nerveY = b => (b.t < NERVE_WARN ? null : -NERVE_H + (b.t - NERVE_WARN) * NERVE_V);

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Laufende zweite Ereignisse fortführen. */
  updEvent(ev, dt) {
    if (!EV2_KINDS.has(ev.k)) return false;
    ev.t += dt;
    const k = evFade(ev);
    if (ev.k == 'beat') updBeat(ev, dt);
    if (ev.k == 'vortex') updVortex(ev, dt, k);
    if (ev.k == 'breach') updBreach(ev, dt, k);
    if (ev.k == 'nerves') updNerves(ev, dt);
    if (ev.k == 'magnet') updMagnet(ev, dt, k);
    if (ev.k == 'glaze' && (ev.next -= dt) <= 0) {
      ev.next = 2.5; // Eis knackt ab und zu
      sfx('crack');
    }
    if (ev.t > ev.dur && !ev.fl.length && !(ev.bands && ev.bands.length)) {
      G.ev = null;
      G.sq = 0;
    }
    return true;
  },

  /** Wirkung auf die Schiffe (nach der normalen Steuerung): Sog, Rutschen, Lähmung. */
  post(p, dt) {
    const ev = G.ev;
    if (p.nv > 0) {
      // Gelähmt (Nervensturm): Bewegung stark gedämpft, Kanone stockt
      p.nv -= dt;
      p.x = p.ox + (p.x - p.ox) * 0.3;
      p.y = p.oy + (p.y - p.oy) * 0.3;
      p.cool = Math.max(p.cool, 0.05);
    }
    if (!ev || !alive(p)) {
      p.ivx = p.ivy = undefined;
      return;
    }
    const k = evFade(ev);
    if (ev.k == 'glaze') {
      // Glatteis: gewünschte Geschwindigkeit wird nur langsam erreicht, das Schiff rutscht nach
      const wantX = (p.x - p.ox) / dt,
        wantY = (p.y - p.oy) / dt,
        grip = Math.min(1, dt * (ICE_GRIP + (1 - k) * 30));
      if (!isFinite(wantX) || !isFinite(wantY)) return;
      if (p.ivx === undefined) [p.ivx, p.ivy] = [wantX, wantY];
      p.ivx += (wantX - p.ivx) * grip;
      p.ivy += (wantY - p.ivy) * grip;
      p.x = p.ox + p.ivx * dt;
      p.y = p.oy + p.ivy * dt;
    } else p.ivx = p.ivy = undefined;
    if (ev.k == 'vortex') {
      const d = Math.hypot(ev.x - p.x, ev.y - p.y);
      if (d < VORTEX_R && d > 1) {
        const f = VORTEX_PULL * (1 - d / VORTEX_R) * k;
        p.x += ((ev.x - p.x) / d) * f * dt;
        p.y += ((ev.y - p.y) / d) * f * dt;
      }
      if (d < VORTEX_EYE) hurt(p, VORTEX_DPS * dt * 2, 1);
    }
    if (ev.k == 'breach') p.x += (ev.side ? 1 : -1) * BREACH_PULL * k * dt;
    if (ev.k == 'magnet' && ev.t % MAG_CYCLE > MAG_WARN) p.x += (ev.side ? 1 : -1) * MAG_PULL * k * dt;
    evKeepIn(p);
  },

  reset() {
    G.sq = 0;
  },

  /** Balance-Bot: kommende Herzschlag-Wand meiden (tools/balance.mjs). */
  botDanger: (x, y) => beatBotDanger(x, y),

  /** Unter den Schiffen: Gewebefeld-Dunst, Strudel und Magnetpol (alles, was die Fläche betrifft). */
  below() {
    const ev = G.ev;
    if (!ev) return;
    if (ev.k == 'field') drawFieldMood(ev);
    if (ev.k == 'vortex') drawVortex(ev);
    if (ev.k == 'magnet') drawMagnet(ev);
  },

  /** Über allem: Dunst, Licht und Wetter der Ereignisse. */
  above() {
    const ev = G.ev;
    if (!ev) return;
    if (ev.k == 'beat') drawBeat(ev);
    if (ev.k == 'breach') drawBreach(ev);
    if (ev.k == 'nerves') drawNerves(ev);
    if (ev.k == 'glaze') drawGlaze(ev);
    if (ev.k == 'alarm') drawAlarmMood(ev);
    if (ev.k == 'debris') drawDebrisMood(ev);
    for (const f of ev.fl || []) drawFlyer(f);
  }
});

/** Arten der zweiten Ereignisse (für updEvent). */
const EV2_KINDS = new Set(Object.values(EV2).map(e => e.k));

/* ---------- Brutnest: Herzschlag ---------- */

/** Takt und voller Einzug des laufenden Herzschlags (ältere Spielstände ohne Stufe: Grundwerte). */
const beatCyc = ev => ev.cyc || BEAT_CYCLE,
  beatMax = ev => ev.sqMax || BEAT_SQUEEZE;

/**
 * Einzug des aktuellen Schlags (px je Seite): Die Schläge wachsen im Lauf des Ereignisses von BEAT_RAMP
 * auf den vollen Einzug an, damit der erste Schlag warnt und die letzten wirklich drücken.
 */
function beatDepth(ev) {
  const n = Math.floor(ev.t / beatCyc(ev)),
    last = Math.max(1, Math.floor((ev.dur - 0.6) / beatCyc(ev)) - 1);
  return beatMax(ev) * (BEAT_RAMP + (1 - BEAT_RAMP) * Math.min(1, n / last));
}

/** Wände ziehen sich im Takt zusammen: Vorwarnung (Pochen, rotes Pulsieren), Einziehen, Halten, Lösen. */
function updBeat(ev, dt) {
  const cyc = beatCyc(ev),
    c = ev.t % cyc,
    before = (ev.t - dt) % cyc;
  if (ev.t > ev.dur - 0.6) {
    G.sq = Math.max(0, (G.sq || 0) - dt * 300);
    return;
  }
  if (c < before) sfx('heartbeat'); // neuer Schlag: Warnung
  // Kurve: 0 bis zur Warnung, dann schnell zu, kurz halten, langsamer wieder auf
  const s = c - BEAT_WARN,
    up = 0.18,
    k = s < 0 ? 0 : s < up ? s / up : s < up + BEAT_HOLD ? 1 : Math.max(0, 1 - (s - up - BEAT_HOLD) / 0.5);
  G.sq = beatDepth(ev) * k * k * (3 - 2 * k);
  // Dezentes Beben nur beim kräftigsten Schlag (letztes Drittel), nicht bei jedem (kein Dauerwackeln)
  if (s >= 0 && s - dt < 0 && beatDepth(ev) > beatMax(ev) * 0.95) addShake(3);
}

/**
 * Rotes Pulsieren am Rand (stärker kurz vor dem Schlag), dunkle Ränder oben/unten, die mit dem Einzug zunehmen,
 * und in der Vorwarnung eine pochende Linie, bis wohin sich die Wand gleich schiebt (ohne Text, nur Licht).
 */
function drawBeat(ev) {
  const cyc = beatCyc(ev),
    c = ev.t % cyc,
    warn = c < BEAT_WARN ? c / BEAT_WARN : 0,
    k = evFade(ev),
    sqK = (G.sq || 0) / beatMax(ev);
  for (const s of [0, 1]) {
    gxGradRect('h', s ? LW - 90 : 0, 0, 90, LH, s ? [[0, 'rgba(255,40,70,0)'], [1, '#ff2846']] : [[0, '#ff2846'], [1, 'rgba(255,40,70,0)']], (0.16 + warn * 0.4 + sqK * 0.2) * k);
  }
  // Oben und unten wird es dunkel, als schließe sich das Gewebe um die Schiffe
  for (const s of [0, 1]) {
    gxGradRect('v', 0, s ? LH - 50 : 0, LW, 50, s ? [[0, 'rgba(30,0,8,0)'], [1, '#1e0008']] : [[0, '#1e0008'], [1, 'rgba(30,0,8,0)']], (0.25 + sqK * 0.45) * k);
  }
  gxRect(0, 0, LW, LH, '#ff2846', (0.04 + sqK * 0.09) * k);
  // Vorwarnung: Zielkante des kommenden Schlags je Seite als pochende rote Linie (folgt dem Wandverlauf)
  if (warn > 0 && ev.t < ev.dur - 0.6) {
    const depth = beatDepth(ev),
      a = (0.25 + 0.5 * warn) * (0.6 + 0.4 * Math.sin(tt * 30)) * k;
    for (const s of [0, 1])
      for (let y = 0; y < H; y += 16) {
        const x0 = beatEdge(s, y, depth),
          x1 = beatEdge(s, y + 16, depth);
        gxLine(lx(x0), lx(y), lx(x1), lx(y + 16), 2, '#ff5a6e', a);
      }
  }
}

/** Wo die Wand auf Seite s an Höhe y mit Einzug depth stünde (Logik-Pixel von links), für Warnlinie und Bot. */
function beatEdge(s, y, depth) {
  const d = SC - y,
    w = WK * Math.max(0, wallF(d, s), terWall(d, s)) + WK * beatCap(depth, s, d) * (1 - flyBrace(s));
  return s ? W - w : w;
}

/**
 * Für den Balance-Bot (tools/balance.mjs fragt SEC_EXT[].botDanger): Während des Herzschlags gilt die Wand schon
 * dort, wo sie beim nächsten Schlag steht, damit der Bot nicht an der Wand klebt, wenn sie zuschlägt.
 */
function beatBotDanger(x, y) {
  const ev = G.ev;
  if (!ev || ev.k != 'beat' || ev.t > ev.dur - 0.6) return 0;
  const depth = beatDepth(ev),
    l = beatEdge(0, y, depth),
    r = beatEdge(1, y, depth);
  let d = 0;
  if (x - 24 < l) d += (l - x + 24) * 400;
  if (x + 24 > r) d += (x + 24 - r) * 400;
  return d;
}

/* ---------- Tiefenschlund: Gasstrudel ---------- */

/** Wirbel treibt langsam von oben durchs Bild und biegt gegnerische Kugeln zu sich; Gegner im Auge zerreißt es. */
function updVortex(ev, dt, k) {
  ev.a += dt * 2.5;
  ev.y += (ev.t < ev.dur - 2 ? 34 : 120) * dt;
  ev.x += Math.sin(ev.t * 0.5) * 30 * dt;
  for (const b of G.eb) {
    const d = Math.hypot(ev.x - b.x, ev.y - b.y);
    if (d < VORTEX_R && d > 1) {
      const f = 220 * (1 - d / VORTEX_R) * k;
      b.vx += ((ev.x - b.x) / d) * f * dt;
      b.vy += ((ev.y - b.y) / d) * f * dt;
    }
    if (d < VORTEX_EYE * 0.6) b.dead = 1; // verschluckt
  }
  G.eb = G.eb.filter(b => !b.dead);
  for (const e of G.en)
    if (!e.mini && !e.dead && e.y > 0 && Math.hypot(ev.x - e.x, ev.y - e.y) < VORTEX_EYE) {
      e.hp -= 12 * dt;
      e.flash = 0.05;
      if (e.hp <= 0) killE(e, null);
    }
  if ((ev.next -= dt) <= 0) {
    ev.next = 1.4;
    sfx('gust');
  }
}
/** Strudel: kreisende Gasbänder (Ellipsen) um ein dunkles Auge, außen violetter Schimmer. */
function drawVortex(ev) {
  const x = lx(ev.x),
    y = lx(ev.y),
    k = evFade(ev);
  // Sogbereich: dunkler, violetter Hof (zeigt, wie weit der Zug reicht)
  gxRadial(x, y, lx(VORTEX_R), [[0, '#2a1450'], [0.6, 'rgba(60,30,110,0.35)'], [1, 'rgba(60,30,110,0)']], 0.8 * k);
  // Gasarme: Spiralen aus Punkten, innen schneller als außen
  for (let arm = 0; arm < 3; arm++)
    for (let q = 0; q < 40; q++) {
      const r = 8 + q * 3.4,
        b = ev.a * (2.2 - q * 0.03) + (arm / 3) * TAU + q * 0.22;
      gxRect(snap(x + Math.cos(b) * r), snap(y + Math.sin(b) * r * 0.8), 2, 2, q % 3 ? '#b08aff' : '#7ff0e0', (0.85 - q * 0.018) * k);
    }
  gxCircle(x, y, lx(VORTEX_EYE), '#08040f', 0.85 * k);
  gxRing(x, y, lx(VORTEX_EYE) + 1, lx(VORTEX_EYE) * 0.8 + 1, '#d8c0ff', (0.5 + 0.3 * Math.sin(tt * 8)) * k);
  gxGlow(x, y, 50, '#b08aff', 0.5 * k);
}

/* ---------- Kerberos: Hüllenbruch ---------- */

/** Leck an einer Seite: saugt Schiffe hin, Trümmer fliegen quer durchs Bild zum Loch; am Ende schließen Schotten. */
function updBreach(ev, dt, k) {
  updFlyers(ev.fl, dt, 18);
  // Gegnerische Kugeln treiben mit zum Leck
  for (const b of G.eb) b.vx += (ev.side ? 1 : -1) * 90 * k * dt;
  if ((ev.next -= dt) <= 0 && ev.t < ev.dur - 1.5) {
    ev.next = BREACH_DEBRIS_T;
    const dir = ev.side ? 1 : -1;
    ev.fl.push({ x: ev.side ? -30 : W + 30, y: R(90, H - 60), vx: dir * BREACH_DEBRIS_V * R(0.8, 1.2), vy: R(-30, 30), r: R(8, 13), a: 0 });
  }
  if (ev.t > ev.dur - 1.5 && !ev.shut) {
    ev.shut = 1;
    sfx('alarm');
  }
}
/** Leck: gezackter, glühender Riss in der Wand mit Sogschlieren dorthin. */
function drawBreach(ev) {
  const k = evFade(ev),
    x = ev.side ? LW - 4 : 4,
    y = lx(ev.y),
    dir = ev.side ? 1 : -1;
  gxGlow(x, y, 60, '#ffb02e', 0.5 * k);
  gxRadial(x, y, 50, [[0, '#000000'], [0.5, 'rgba(0,0,0,0.6)'], [1, 'rgba(0,0,0,0)']], k);
  // Riss: gezackte, glühende Kante in der Wand
  for (let j = -6; j <= 6; j++) {
    const yy = y + j * 5,
      w = (7 - Math.abs(j)) * 3 + hash(j, 5) * 6;
    gxRect(ev.side ? LW - w : 0, yy, w, 5, '#000000', 0.9 * k);
    gxRect(ev.side ? LW - w - 1 : w, yy, 1, 5, '#ffb02e', 0.9 * k);
  }
  for (let j = 0; j < 40; j++) {
    // Schlieren: ziehen in Richtung Leck, je näher, desto schneller
    const u = (hash(j, 9) + tt * (0.6 + hash(j, 4))) % 1,
      sx = ev.side ? u * LW : LW - u * LW,
      sy = hash(j, 13) * LH;
    gxLine(sx, sy, sx + dir * (8 + u * 22), sy + (y - sy) * 0.06, 1, '#dfe8ee', 0.45 * k * u);
  }
  if (ev.shut && ((tt * 8) | 0) % 2) gxRect(ev.side ? LW - 14 : 0, y - 30, 14, 60, '#ffb02e', 0.6);
}

/* ---------- Kern: Nervensturm ---------- */

/**
 * Impulsbänder laufen von oben nach unten übers ganze Bild. Jedes hat eine Lücke (heller Rand, wandert nicht);
 * zuerst flackert oben die Vorwarnung mit der Lücke. Wer vom Band erwischt wird, ist NERVE_STUN Sekunden gelähmt.
 */
function updNerves(ev, dt) {
  ev.bands = ev.bands || [];
  if ((ev.next -= dt) <= 0 && ev.t < ev.dur - 2) {
    ev.next = NERVE_CYCLE;
    const live = G.players.filter(alive),
      // Lücke nicht genau dort, wo gerade ein Pilot ist: man muss sich bewegen
      avoid = live.length ? pick(live).x : W / 2;
    let gx = R(160, W - 160);
    if (Math.abs(gx - avoid) < NERVE_GAP) gx = clamp(avoid + (gx < avoid ? -1 : 1) * NERVE_GAP * 1.4, 140, W - 140);
    ev.bands.push({ t: 0, gx });
    sfx('nerve');
  }
  for (const b of ev.bands) {
    b.t += dt;
    const y = nerveY(b);
    if (y == null) continue;
    for (const p of G.players)
      if (alive(p) && !(p.inv > 0) && !(p.nv > 0) && Math.abs(p.y - y) < NERVE_H / 2 + 8 && Math.abs(p.x - b.gx) > NERVE_GAP / 2) {
        p.nv = NERVE_STUN;
        hurt(p, 8);
        pfxNet('burst', p.x, p.y, 0.5, '#d27aff');
      }
    if (y > H + 30) b.dead = 1;
  }
  ev.bands = ev.bands.filter(b => !b.dead);
}
/** Bänder: violett glühende Zickzacklinie über die ganze Breite, Lücke mit hellen Rändern; gelähmte Schiffe knistern. */
function drawNerves(ev) {
  for (const b of ev.bands || []) {
    const y = nerveY(b),
      g0 = lx(b.gx - NERVE_GAP / 2),
      g1 = lx(b.gx + NERVE_GAP / 2);
    if (y == null) {
      // Vorwarnung oben: Band flackert schwach, die Lücke leuchtet hell
      if (((tt * 12) | 0) % 2) {
        gxRect(0, 2, g0, 2, '#d27aff', 0.6);
        gxRect(g1, 2, LW - g1, 2, '#d27aff', 0.6);
      }
      gxRect(g0, 1, g1 - g0, 4, '#ffffff', 0.25);
      continue;
    }
    const ly = lx(y);
    for (const [a, c] of [
      [0, g0],
      [g1, LW]
    ]) {
      gxRect(a, ly - 3, c - a, 6, '#8a3ad2', 0.35);
      for (let x = a; x < c - 4; x += 6) gxLine(x, ly + (hash(x, (tt * 10) | 0) - 0.5) * 6, x + 6, ly + (hash(x + 6, (tt * 10) | 0) - 0.5) * 6, 1, '#f2d8ff', 0.9);
      gxGlowLine(a, ly, c, ly, 12, '#d27aff', 0.5);
    }
    gxRect(g0 - 1, ly - 6, 1, 12, '#ffffff', 0.9);
    gxRect(g1, ly - 6, 1, 12, '#ffffff', 0.9);
  }
  for (const p of G.players)
    if (p.nv > 0 && alive(p))
      for (let j = 0; j < 3; j++) gxRect(snap(lx(p.x) + R(-9, 9)), snap(lx(p.y) + R(-9, 9)), 1, 1, '#f2d8ff');
}

/* ---------- Frostschweif: Glatteis ---------- */

/** Eisnebel und Glitzern; rutschende Schiffe ziehen eine helle Spur. */
function drawGlaze(ev) {
  const k = evFade(ev);
  gxGradRect('v', 0, 0, LW, LH, [[0, 'rgba(220,240,255,0)'], [1, '#dff0ff']], 0.16 * k);
  for (let i = 0; i < 30; i++) {
    const x = (hash(i, 21) * LW + tt * 6) % LW,
      y = (hash(i, 22) * LH + tt * 14) % LH;
    if ((((tt * 3 + i) | 0) % 4) == 0) gxRect(snap(x), snap(y), 1, 1, '#ffffff', 0.8 * k);
  }
  for (const p of G.players)
    if (alive(p) && p.ivx !== undefined && Math.hypot(p.ivx, p.ivy) > 60) {
      const x = lx(p.x),
        y = lx(p.y);
      gxLine(x, y + 6, x - p.ivx * 0.05, y + 6 - p.ivy * 0.05, 2, '#dff6ff', 0.5 * k);
    }
}

/* ---------- Schiffsfriedhof: Magnetsturm ---------- */

/** Pol wechselt alle MAG_CYCLE Sekunden die Seite (vorher Warnung); zieht Schiffe, biegt Kugeln, schleudert Schrott. */
function updMagnet(ev, dt, k) {
  const c = ev.t % MAG_CYCLE,
    before = (ev.t - dt) % MAG_CYCLE;
  if (c < before) {
    ev.side = 1 - ev.side; // Polwechsel: kurze Warnphase ohne Zug
    sfx('magnet');
  }
  const on = c > MAG_WARN,
    dir = ev.side ? 1 : -1;
  if (on) for (const b of G.eb) b.vx += dir * MAG_BEND * k * dt;
  updFlyers(ev.fl, dt, 16);
  if (on && (ev.next -= dt) <= 0 && ev.t < ev.dur - 1.5) {
    ev.next = MAG_SCRAP_T;
    ev.fl.push({ x: ev.side ? -30 : W + 30, y: R(80, H - 80), vx: dir * R(240, 320), vy: R(-20, 40), r: R(7, 11), a: 0 });
  }
}
/** Pol: blaues Leuchten an einer Seite mit gebogenen Feldlinien; in der Warnphase flackert die neue Seite. */
function drawMagnet(ev) {
  const k = evFade(ev),
    c = ev.t % MAG_CYCLE,
    warn = c < MAG_WARN,
    x = ev.side ? LW : 0;
  if (warn && ((tt * 10) | 0) % 2) return;
  gxGlow(x, LH / 2, 90, '#7fb8ff', 0.55 * k);
  gxGradRect('h', ev.side ? LW - 80 : 0, 0, 80, LH, ev.side ? [[0, 'rgba(127,184,255,0)'], [1, '#7fb8ff']] : [[0, '#7fb8ff'], [1, 'rgba(127,184,255,0)']], 0.35 * k);
  // Feldlinien: Bögen vom Pol ins Feld, wandern langsam
  for (let j = 0; j < 7; j++) {
    const r = 40 + ((j * 30 + tt * 25) % 210);
    for (let q = -8; q <= 8; q++) {
      const a = (q / 8) * 1.2,
        px = x + (ev.side ? -1 : 1) * Math.cos(a) * r,
        py = LH / 2 + Math.sin(a) * r * 1.3;
      gxRect(snap(px), snap(py), 2, 1, '#bfe0ff', (0.9 - r / 300) * k);
    }
  }
}

/* ---------- Mehr Stimmung für die alten Ereignisse ---------- */

/** Gewebefeld (Brutnest): grüner Dunst, pulsierende Adern am Rand; dazu legt es Schleimpfützen (siehe unten). */
function drawFieldMood(ev) {
  const k = clamp(Math.min(ev.t, ev.dur - ev.t), 0, 1);
  gxRect(0, 0, LW, LH, '#6a9a2a', (0.05 + 0.03 * Math.sin(tt * 3)) * k);
  for (let j = 0; j < 6; j++) {
    const s = j % 2,
      y0 = hash(j, 3) * LH,
      x0 = s ? LW - 6 : 6;
    for (let q = 0; q < 12; q++) {
      const y = y0 + q * 6,
        x = x0 + (s ? -1 : 1) * (q * 3 + Math.sin(q + tt * 2) * 3);
      gxRect(snap(x), snap(y % LH), 2, 2, '#b85a6f', (0.4 + 0.3 * Math.sin(tt * 4 + j)) * k);
    }
  }
}
/** Alarm (Kerberos): zwei rote Drehlichter an den Wänden, deren Kegel übers Bild streichen. */
function drawAlarmMood(ev) {
  for (const s of [0, 1]) {
    const x = s ? LW - 10 : 10,
      y = 40,
      a = tt * 3 + s * Math.PI,
      ex = x + Math.cos(a) * 260,
      ey = y + Math.abs(Math.sin(a)) * 260;
    gxGlowLine(x, y, ex, ey, 26, '#ff1a1a', 0.35);
    gxCircle(x, y, 3, '#ff6a5a', 0.9);
  }
}
/** Trümmerfeld (Kern): Staubschleier und herabrieselnde Funken. */
function drawDebrisMood(ev) {
  const k = clamp(Math.min(ev.t, ev.dur - ev.t), 0, 1);
  gxRect(0, 0, LW, LH, '#5a4a6a', 0.08 * k);
  for (let i = 0; i < 26; i++) {
    const x = (hash(i, 31) * LW + Math.sin(tt + i) * 6) % LW,
      y = (hash(i, 32) * LH + tt * (40 + hash(i, 33) * 60)) % LH;
    gxRect(snap(x), snap(y), 1, 2, i % 3 ? '#c6ff5e' : '#ffcf6a', 0.6 * k);
  }
}

/** Gewebefeld legt zusätzlich alle 1,6 s eine Schleimpfütze in den Weg (bremst wie die der Spucker). */
SEC_EXT.push({
  update(dt) {
    const ev = G.ev;
    if (!ev || ev.k != 'field' || ev.t > ev.dur) return;
    ev.pdT = (ev.pdT ?? 0.8) - dt;
    if (ev.pdT <= 0) {
      ev.pdT = 1.6;
      G.pd.push({ x: R(160, W - 160), y: R(60, 260), t: 0 });
      sfx('split');
    }
  }
});
