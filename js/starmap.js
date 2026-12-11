/* Biostorm · Sternenkarte: Nach jedem Sektor wählen die Piloten den nächsten Sektor, so entsteht ihr Weg zum Kern */

/*
 * Aufbau (Phil, 2026-12-10): vier Ebenen. Ebene 0 ist immer das Brutnest, Ebene 3 immer der Befallene Kern,
 * auf Ebene 1 und 2 stehen je drei Sektoren (LV[k].layer, js/core.js; seit v0.4.7 je ein dritter Weg), ab v0.4.41
 * Platz für je fünf (Karte 1-5-5-1, Phil 2026-12-11; Sektoren im Bau bleiben über secOn verborgen). Ein Lauf
 * bleibt so vier Sektoren lang (~20 Min.). Die Schwierigkeit hängt an der Ebene (BAL je Ebene, step je Sektor gleich
 * für alle Sektoren einer Ebene), nicht an der Wahl.
 * Begrenzte Pfade (Phil, 2026-12-10): Die Karte zeigt alle Orte, aber nicht jeder ist von jedem aus erreichbar.
 * Bei drei Orten je Ebene fehlt jedem Ort der Ebene 1 genau eine Verbindung nach Ebene 2; bei mehr Orten behält jeder
 * Ort höchstens STAR_KEEP Wege nach oben, auch der Start (G.cut, starCuts).
 *
 * Ablauf: Boss → Bonus-Etappe → Sternenkarte → Händler → nächster Sektor. Die Wahl steht in G.route
 * (Sektor-Index je Ebene). Die Bossjagd fliegt ohne Karte sechs zufällige Sektoren (rushRoute, js/meta.js).
 *
 * Extras: Ein Knoten kann ein Extra tragen (mehr Elite, dichtere Wellen …). Dafür gibt es am Sektorende
 * 10 % der im Sektor verdienten Credits obendrauf (Phil: "nur 10 % mehr Credits").
 */

/* ---------- Weg und Ebenen ---------- */

/** Anzahl Ebenen dieses Laufs: normal STAGES, in der Bossjagd so viele, wie sie Sektoren hat. */
function runStages() {
  return G && G.mode == 'rush' && G.route ? G.route.length : STAGES;
}
/** Ebene (0 … runStages()-1) zu einer Sektornummer im Lauf; nach dem Sieg geht es wieder bei 0 los. */
function stageOf(level = G.level) {
  const n = runStages();
  return ((level % n) + n) % n;
}
/** Index in LV des Sektors, der auf dieser Lauf-Position liegt (ohne Wahl: der erste Sektor der Ebene). */
function secIdx(level = G.level) {
  const s = stageOf(level),
    k = G.route && G.route[s];
  return k != null && LV[k] ? k : Math.max(0, LV.findIndex(L => L.layer == s));
}
/** Daten (LV-Eintrag) des laufenden Sektors. */
const curSec = () => LV[secIdx()];
/** Ist der laufende Sektor der letzte des Laufs (danach Abspann statt Karte)? */
const lastStage = () => stageOf() == runStages() - 1;
/** Springt direkt in Sektor k (Testmodus, Bonus-Arcade, Balance-Werkzeug): Ebene und Weg passend setzen. */
function setSector(k) {
  G.level = LV[k].layer;
  G.route = G.route || [0];
  G.route[G.level] = k;
}

/* ---------- Begrenzte Pfade ---------- */

/** Sichtbare Sektoren einer Ebene (Indizes in LV, in Kartenreihenfolge von links nach rechts; ohne Sektoren im Bau). */
const layerRow = l => LV.map((L, k) => k).filter(k => LV[k].layer == l && secOn(k));
/** Höchstens so viele Wege führen von einem Ort zur nächsten Ebene, wenn diese mehr als drei Orte hat. */
const STAR_KEEP = 3;
/**
 * Wie viele Wege behält jeder Ort von lo Orten zu einer Ebene mit hi Orten?
 * - mehr als drei Orte oben: STAR_KEEP (bei 1-5-5-1 also drei von fünf, auch vom Brutnest aus)
 * - drei Orte unten und oben (alte Karte 1-3-3-1): jeder verliert genau einen Weg
 * - sonst (Start mit drei Orten darüber, Finale mit einem Ort): alle
 */
function starKeep(lo, hi) {
  if (hi > 3) return STAR_KEEP;
  if (lo >= 3 && hi >= 3) return hi - 1;
  return hi;
}
/**
 * Fehlende Verbindungen für einen neuen Lauf. Die oberen Orte werden zufällig gemischt (Fisher-Yates); Ort i unten
 * behält die Wege zu perm[i], perm[i+1], … (keep Stück, im Kreis). Weil die Fenster nebeneinander liegen, hat jeder
 * obere Ort mindestens einen Weg hinein, sobald unten mindestens hi - keep + 1 Orte liegen (bei 5/5/3: jeder genau
 * drei). Vom einzelnen Start aus sind es keep zufällige Orte. Ergebnis: Liste von "a-b" (a unten, b oben).
 */
function starCuts() {
  const cut = [];
  for (let l = 0; l < STAGES - 1; l++) {
    const lo = layerRow(l),
      hi = layerRow(l + 1),
      keep = starKeep(lo.length, hi.length);
    if (keep >= hi.length) continue;
    const perm = hi.slice();
    for (let i = perm.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    lo.forEach((k, i) => {
      // Fenster ab Position i: diese keep Orte bleiben verbunden, der Rest fällt weg
      const kept = new Set();
      for (let j = 0; j < keep; j++) kept.add(perm[(i + j) % perm.length]);
      hi.forEach(b => kept.has(b) || cut.push(k + '-' + b));
    });
  }
  return cut;
}
/** Gibt es in diesem Lauf einen Weg von Sektor a zum Sektor b der nächsten Ebene? (alte Speicherstände: immer) */
const starLinked = (a, b) => !(G.cut || []).includes(a + '-' + b);
/** Wurde Sektor k je gesäubert? Sonst zeigt die Karte ihn als Schatten mit Fragezeichen (META.secs, js/meta.js). */
const starSeen = k => !!(META.secs && META.secs[k]) || k == 0;

/* ---------- Extras auf den Knoten ---------- */

/**
 * Extras, die ein Kartenknoten tragen kann. Jedes macht den Sektor etwas härter; dafür gibt es am Ende
 * STAR_XTRA_PAY der im Sektor verdienten Credits dazu. Die Werte wirken über bal() (js/game.js) und
 * ELITE_CHANCE (js/sector.js).
 * n Name, d Beschreibung (beide in I18N), c Farbe; count/fire/drop Faktoren auf BAL, elite Faktor Elite-Chance.
 */
const STAR_XTRA = {
  elite: { n: 'Elite-Jagd', d: 'Dreimal so viele Elite-Gegner', c: '#ffd25e', elite: 3 },
  swarm: { n: 'Schwarmzug', d: 'Dichtere Formationen', c: '#ff9a7a', count: 1.2 },
  fire: { n: 'Kreuzfeuer', d: 'Gegner schießen schneller', c: '#ff5a2a', fire: 1.15 },
  scarce: { n: 'Dürre', d: 'Weniger Kapseln', c: '#b99cff', drop: 0.6 }
};
/** Anteil der im Sektor verdienten Credits, den ein Extra am Ende zusätzlich bringt (Phil: 10 %). */
const STAR_XTRA_PAY = 0.1;
/** Chance, dass ein wählbarer Knoten ein Extra trägt. */
const STAR_XTRA_CHANCE = 0.5;

/** BAL-Werte des Sektors mit dem Extra des laufenden Sektors verrechnet (aus bal(), js/game.js). */
function starXtraBal(b) {
  const x = STAR_XTRA[G.xtra];
  if (!x) return b;
  return { ...b, count: b.count * (x.count || 1), fire: b.fire * (x.fire || 1), drop: b.drop * (x.drop || 1) };
}
/** Faktor für die Elite-Chance (js/sector.js). */
const starXtraElite = () => (STAR_XTRA[G && G.xtra] || {}).elite || 1;
/** Sektor-Wertung (aus rateSector, js/weapons.js): Extra-Prämie auszahlen. */
function starXtraPay() {
  if (!STAR_XTRA[G.xtra]) return;
  const v = Math.round((Math.max(0, G.cash - (G.cash0 || 0)) * STAR_XTRA_PAY) / 10) * 10;
  if (v <= 0) return;
  G.cash += v;
  note('Extra-Prämie +' + v + ' Credits', STAR_XTRA[G.xtra].c);
  sfx('coin');
}

/* ---------- Karte öffnen und bedienen ---------- */

/** Wartezeit nach der letzten Stimme, bevor die Karte zum Händler weitergeht (Sekunden). */
const STAR_GO_T = 1.2;

/**
 * Nach Boss und Bonus-Etappe: Karte für die nächste Ebene öffnen. Jeder wählbare Knoten bekommt
 * mit STAR_XTRA_CHANCE ein zufälliges Extra, das ihm beim Händler und im Sektor folgt.
 */
function openMap() {
  const next = stageOf(G.level + 1),
    from = next > 0 ? G.route[next - 1] : null,
    opts = layerRow(next).filter(k => from == null || starLinked(from, k)); // nur erreichbare Orte
  state = 'map';
  G.map = {
    stage: next,
    opts,
    xtra: opts.map(() => (opts.length > 1 && Math.random() < STAR_XTRA_CHANCE ? pick(Object.keys(STAR_XTRA)) : '')),
    cur: G.players.map((p, i) => (opts.length > 1 ? i % opts.length : 0)), // zu zweit startet jeder auf einer Seite
    vote: G.players.map(() => -1), // gewählter Knoten je Pilot (-1 = noch keine Stimme)
    go: 0, // läuft nach der letzten Stimme bis STAR_GO_T
    pick: -1, // Ergebnis der Abstimmung
    t: 0
  };
  // Ausgeschiedene Piloten (Rettungskapsel) stimmen nicht mit ab
  G.players.forEach((p, i) => {
    if (p.out && G.players.some(q => !q.out)) G.map.vote[i] = -2;
  });
  setSong(SONGS.map ? 'map' : 'shop'); // eigenes ruhiges Stück für die Karte (js/audio.js)
  sfx('shopOpen');
}
/** Pilot i stellt den Zeiger auf Knoten j. */
function mapMove(i, j) {
  const M = G.map;
  if (M.vote[i] >= 0 || M.go || M.cur[i] == j) return;
  M.cur[i] = j;
  sfx('mapSelect');
}
/** Pilot i gibt seine Stimme für den Knoten unter seinem Zeiger ab (oder nimmt sie zurück). */
function mapVote(i) {
  const M = G.map;
  if (M.go || M.vote[i] == -2) return;
  if (M.vote[i] >= 0) {
    M.vote[i] = -1;
    sfx('tick');
    return;
  }
  M.vote[i] = M.cur[i];
  sfx('mapConfirm');
}
/**
 * Karte pro Bild: Zeiger links/rechts, Feuer stimmt ab. Haben alle gestimmt, entscheidet bei
 * Gleichstand der Zufall; nach STAR_GO_T geht es zum Händler.
 */
function updMap(dt) {
  const M = G.map;
  M.t += dt;
  if (M.go) {
    if ((M.go += dt) >= STAR_GO_T) mapDone();
    return;
  }
  G.players.forEach((p, i) => {
    const c = IN[i],
      n = M.opts.length;
    if (M.t < 0.4) return; // kurz sperren, damit ein Feuerdruck vom Bonus-Ende nicht gleich wählt
    if (c.pl) mapMove(i, (M.cur[i] + n - 1) % n);
    if (c.pr) mapMove(i, (M.cur[i] + 1) % n);
    if (c.pf) mapVote(i);
  });
  const votes = M.vote.filter(v => v >= 0);
  if (votes.length && M.vote.every(v => v != -1)) {
    M.pick = pick(votes); // einig: dieser Knoten; uneinig: einer der beiden gewählten
    M.go = 0.001;
    sfx('mapRadio'); // Funkspruch beim Abflug (Phil: "Funkrauschen ja")
  }
}
/** Abstimmung entschieden: Sektor und Extra in den Weg eintragen und weiter zum Händler. */
function mapDone() {
  const M = G.map;
  G.route[M.stage] = M.opts[M.pick];
  G.xtraNext = M.xtra[M.pick];
  G.map = null;
  openShop(); // zählt G.level hoch; startLevel() übernimmt xtraNext
}
/**
 * Maus auf der Karte: Pilot i zeigt auf Knoten j (vote = geklickt).
 * Der Online-Gast rechnet nicht selbst und schickt die Aktion an den Gastgeber.
 */
function mapMouse(i, j, vote) {
  if (NET && NET.on && NET.role == 'guest') {
    if (G.map.cur[i] != j || vote) NET.conn.send(JSON.stringify({ t: 'map', j, v: vote ? 1 : 0 }));
    return;
  }
  if (state != 'map' || paused || !G.map) return;
  mapMove(i, j);
  if (vote && G.map.cur[i] == j) mapVote(i);
}
/** Welchen Zeiger darf die Maus bewegen? Lokal den von Pilot 1, online den eigenen. */
const mapMouseP = () => (NET && NET.on && NET.role == 'guest' ? 1 : 0);

/* ---------- Zeichnen ---------- */

/**
 * Abstand zweier Knoten einer Ebene (Logikpixel): bei drei Orten wie bisher 300, bei mehr enger, sodass die Reihe
 * höchstens MAP_ROW_W breit wird (fünf Orte: 190).
 */
const MAP_ROW_W = 760;
const mapGap = n => (n > 1 ? Math.min(300, MAP_ROW_W / (n - 1)) : 300);
/** Bildschirmposition des Knotens von Sektor k (Ebene 0 unten, Finale oben; Ebenen mit mehreren Sektoren gespreizt). */
function mapPos(k) {
  const L = LV[k],
    row = layerRow(L.layer),
    col = row.indexOf(k),
    x = W / 2 + (col - (row.length - 1) / 2) * mapGap(row.length),
    y = 536 - L.layer * 124;
  return [x, y];
}
/**
 * Kartenknoten: Sektor-Symbol aus js/sectorart.js (SP.map_<thema>, 32 x 32 Spielpixel) auf der Welt-Ebene,
 * blass für Sektoren, die nicht (mehr) zur Wahl stehen. Fehlt das Symbol, ein Planet auf der Text-Ebene.
 */
function drawMapPlanet(k, x, y, r, dim, mode) {
  const L = LV[k];
  // Kartengrafik aus js/mapart.js (Schein, Umlaufring, Symbol); mode: choice, here, past, dim, unknown
  if (mapArtNode(L, x, y, r, mode || (dim ? 'dim' : 'past'))) return;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, dim ? '#3a4450' : L.rim);
  g.addColorStop(0.55, dim ? '#1a2028' : L.space[1]);
  g.addColorStop(1, '#000');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dim ? '#2a3646' : L.acc;
  ctx.lineWidth = 2;
  ctx.stroke();
}
/** Linie zwischen zwei Knoten (js/mapart.js): state 'flown', 'chosen', 'option' oder 'dim'. */
function drawMapLink(a, b, state) {
  mapArtLane(mapPos(a), mapPos(b), state);
}
/** Zeichnet die Sternenkarte: geflogener Weg, Wahl der nächsten Ebene mit Extras, Zeiger und Stimmen. */
function drawMap() {
  const M = G.map;
  PAL = curSec();
  // Kulisse (js/mapart.js): Nebel, Verderbnis des Kerns (wächst mit jeder Ebene), Sterne, Holo-Raster
  const finalK = LV.findIndex(L => L.layer == runStages() - 1),
    hereK = M.stage > 0 ? G.route[M.stage - 1] : -1,
    here = hereK >= 0 ? mapPos(hereK) : null;
  mapArtBackdrop(mapPos(Math.max(0, finalK)), M.stage / Math.max(1, runStages() - 1), here);
  txt('STERNENKARTE', W / 2, 52, 24, '#e8f1f4');
  txt('Wählt euren Weg zum Kern', W / 2, 80, 13, '#93a8b2', undefined, 600);
  const stage = M.stage,
    flown = s => G.route[s];
  // Verbindungen: jede Ebene mit der nächsten, soweit es in diesem Lauf einen Weg gibt (begrenzte Pfade)
  for (let a = 0; a < LV.length; a++)
    for (let b = 0; b < LV.length; b++) {
      if (!secOn(a) || !secOn(b) || LV[b].layer != LV[a].layer + 1 || !starLinked(a, b)) continue;
      const done = LV[b].layer < stage && flown(LV[a].layer) == a && flown(LV[b].layer) == b,
        fromHere = LV[b].layer == stage && flown(LV[a].layer) == a,
        chosen = M.go && fromHere && M.opts[M.pick] == b,
        option = !M.go && fromHere && M.opts.includes(b);
      drawMapLink(a, b, done ? 'flown' : chosen ? 'chosen' : option ? 'option' : 'dim');
    }
  // Knoten
  LV.forEach((L, k) => {
    if (!secOn(k)) return; // Sektor im Bau: nicht auf der Karte
    const gap = mapGap(layerRow(L.layer).length), // Platz bis zum Nachbarn: Beschriftung und Klickfläche passen sich an
      [x, y] = mapPos(k),
      past = L.layer < stage,
      onWay = past && flown(L.layer) == k,
      oi = M.opts.indexOf(k),
      choice = oi >= 0,
      r = choice ? 30 : 24,
      pulse = choice && !M.go ? 1 + 0.06 * Math.sin(tt * 4) : 1;
    if (choice && M.go && M.pick != oi) ctx.globalAlpha = 0.35;
    // Nie gesäuberte Sektoren, die gerade nicht zur Wahl stehen, liegen als Schatten mit Fragezeichen da
    const seen = starSeen(k),
      mode = choice ? 'choice' : k == hereK ? 'here' : onWay ? 'past' : seen ? 'dim' : 'unknown';
    drawMapPlanet(k, x, y, r * pulse, mode == 'dim', mode);
    if (onWay) txt('✓', x, y + 7, 22, '#c6ff5e', undefined, 800); // Häkchen nicht in der Pixelschrift
    if (mode == 'unknown' || (choice && !seen)) txt('?', x, y + 8, 22, '#c8b0ff', undefined, 800);
    const named = choice || onWay;
    txt(L.name, x, y + r + 20, 12, named ? L.rim : '#5a6a78');
    // Den Boss eines unbekannten Sektors erfährt man erst, wenn man dort war
    if (named) txt('Boss: ' + (seen ? L.boss : '???'), x, y + r + 38, 12, '#a9bcc6', undefined, 600);
    // Extra des Knotens: Name, Wirkung und die Prämie
    if (choice && M.xtra[oi]) {
      const x0 = STAR_XTRA[M.xtra[oi]];
      txt(x0.n + ' · +10 % Credits', x, y + r + 56, 12, x0.c, undefined, 700, Math.min(260, gap - 14));
      txt(x0.d, x, y + r + 72, 12, '#93a8b2', undefined, 500, Math.min(260, gap - 14));
    }
    ctx.globalAlpha = 1;
    if (!choice) return;
    // Maus: überfahren stellt den eigenen Zeiger, Klick stimmt ab
    const mi = mapMouseP();
    const hw = Math.min(240, gap - 10);
    hot(x - hw / 2, y - r - 10, hw, r * 2 + 90, {
      hover: () => mapMouse(mi, oi, false),
      click: () => mapMouse(mi, oi, true)
    });
  });
  // Schiffe der Piloten: schweben am aktuellen Ort, fliegen nach der Wahl den Weg entlang (js/mapart.js)
  if (here) mapArtShips(G.players, here, M.go ? mapPos(M.opts[M.pick]) : null, M.go ? Math.min(1, M.go / STAR_GO_T) : 0);
  // Zeiger und Stimmen der Piloten: Klammern in Pilotenfarbe um den Knoten
  G.players.forEach((p, i) => {
    if (M.vote[i] == -2) return;
    const j = M.vote[i] >= 0 ? M.vote[i] : M.cur[i],
      [x, y] = mapPos(M.opts[j]),
      d = 44 + i * 8,
      voted = M.vote[i] >= 0;
    ctx.strokeStyle = p.c;
    ctx.lineWidth = voted ? 4 : 2;
    ctx.beginPath();
    ctx.arc(x, y, d, Math.PI * 0.75, Math.PI * 1.25);
    ctx.moveTo(x + d * Math.cos(-Math.PI * 0.25), y + d * Math.sin(-Math.PI * 0.25));
    ctx.arc(x, y, d, -Math.PI * 0.25, Math.PI * 0.25);
    ctx.stroke();
    if (G.n > 1) txt('P' + (i + 1) + (voted ? ' ✓' : ''), x + (i ? 1 : -1) * (d + 26), y + 5, 15, p.c, undefined, 800);
  });
  // Funkspruch beim Abflug: Zielname flackert wie ein gestörtes Signal
  if (M.go && M.pick >= 0) {
    const flick = 0.55 + 0.45 * Math.abs(Math.sin(tt * 37)) * (Math.random() > 0.1 ? 1 : 0);
    ctx.globalAlpha = flick;
    txt(LV[M.opts[M.pick]].name, W / 2, 106, 15, '#ffd25e', undefined, 700);
    ctx.globalAlpha = 1;
  }
  // Fußzeile
  const two = G.players.length > 1;
  txt(
    M.go
      ? 'Kurs gesetzt'
      : two
        ? 'Links/Rechts wählen · Feuer stimmt ab · uneinig: der Zufall entscheidet'
        : 'Links/Rechts oder Maus wählen · Feuer oder Klick bestätigt',
    W / 2,
    616,
    13,
    M.go ? '#ffd25e' : '#93a8b2',
    undefined,
    500
  );
}
