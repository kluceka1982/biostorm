/* Biostorm · Abspann nach dem Sieg: Die Credits laufen, im Hintergrund fliegen beide Spielerschiffe
   über den Mode-7-Boden und wechseln mehrmals im Sturzflug die Richtung (wie nach einem Boss).
   Bei jedem Richtungswechsel blitzt es kurz auf und der Boden wechselt den Sektor.
   Dazu ziehen alle Gegner der sechs Biome langsam an den Rändern vorbei (Gegner-Parade), und über der
   Kern-Kulisse schlägt das besiegte Schwarmherz ein letztes Mal.
   Reihenfolge: vier Credit-Zeilen, Phils persönlicher Text (Satz für Satz, mit viel Zeit zum Lesen),
   zum Schluss das BIOSTORM-Logo mit "Thanks for playing" und ein großer Sturzflug. Danach der Sieg-Bildschirm.

   Ablauf und Online: Der Gastgeber (oder das lokale Spiel) zählt G.credT hoch und entscheidet,
   wann der Abspann endet oder übersprungen wird. Das Bild selbst leitet sich nur aus der lokalen
   Zeit seit Beginn des Abspanns ab (screenAge), damit es auch beim Gast flüssig läuft, obwohl
   Snapshots nur ~30-mal pro Sekunde und gerundet ankommen. Es werden keine Extra-Daten übertragen. */

/**
 * Die Karten des Abspanns, nacheinander. Alle Texte wörtlich von Phil und in beiden Sprachen gleich
 * (stehen deshalb nicht in I18N). Jede Karte:
 *   kind  'line' = eine große Zeile, 'note' = Phils persönlicher Text, 'end' = Logo und Dank
 *   theme Sektor-Kulisse (Index in LV), len Dauer in Sekunden inklusive der Kurve an ihrem Ende,
 *   turn  Richtung und Stärke der Kurve danach (Bogenmaß; + = rechts herum, - = links herum),
 *         null = großer Sturzflug zum Schluss.
 *   sub   optional 'tech': darunter die Liste der verwendeten Technologien (CRED_TECH).
 */
const CRED_CARDS = [
  // Kulissen der Reihe nach: Brutnest, Tiefenschlund, Kerberos, Kern, Schiffsfriedhof (dunkel und ruhig für den
  // langen Text), zum Schluss zurück ins Brutnest. Der Frostschweif hat keine eigene Karte: seine Gegner ziehen
  // mit denen des Schiffsfriedhofs am langen Text vorbei (CRED_PARADE_ON).
  { kind: 'line', text: 'A game by chleb and claude', col: '#e8f1f4', theme: 0, len: 7.2, turn: 1.9 },
  { kind: 'line', text: 'Dedicated to my friends', col: '#ffd9a8', theme: 1, len: 7.2, turn: -2.6 },
  { kind: 'line', text: 'An experiment', col: '#bfe9ff', theme: 2, len: 10, turn: 2.2, sub: 'tech' },
  { kind: 'line', text: 'Glowishcoding 2026', col: '#c6ff5e', theme: 3, len: 7.2, turn: -1.7 },
  { kind: 'note', theme: 5, len: 32, turn: 2.0 },
  { kind: 'end', theme: 0, len: 9, turn: null }
];
/**
 * Phils persönlicher Abschlusstext, Satz für Satz (von Phil freigegeben am 2026-12-10).
 * Wie alle Texte im Code auf Deutsch; die englische Fassung steht in I18N (js/i18n.js) und
 * erscheint über tr() je nach eingestellter Sprache. Jeder Satz blendet einzeln ein und bleibt dann stehen.
 */
const CRED_NOTE = [
  'Spiele haben mir geholfen, die schwersten Zeiten meines Lebens zu überstehen.',
  'Wenn alles zu schwer wurde, wartete auf dem Bildschirm eine andere Welt auf mich.',
  'Als Kind in den 80ern saß ich vor einem flimmernden Monitor und träumte davon, eines Tages selbst so ein Spiel zu machen.',
  'Lange blieb dieser Traum ein Traum.',
  'Claude hat mir geholfen, meine Ideen Wirklichkeit werden zu lassen, und unterwegs habe ich gelernt, selbst etwas Kleines zu erschaffen.',
  'Jetzt ist es da. Ein kleines Spiel, mit Herz gemacht.',
  'Danke fürs Spielen und danke fürs Lesen.',
  '- Bread'
];
/**
 * Verwendete Technologien (unter "An experiment"), je Eintrag eine Zeile. Namen sind in beiden Sprachen gleich,
 * nur die Überschrift wird übersetzt. Stand: was das Spiel und seine Werkzeuge tatsächlich benutzen.
 */
const CRED_TECH_TITLE = 'Erstellt mit';
const CRED_TECH = [
  'HTML5 · JavaScript · Canvas 2D · WebGL',
  'PixiJS 8 · PeerJS / WebRTC · Web Audio API · Gamepad API',
  'Google Fonts: Press Start 2P, Chakra Petch',
  'Node.js · Playwright · Git · GitHub Pages · Claude Code'
];

/** Abstand zwischen zwei Sätzen des persönlichen Texts (Sekunden), danach bleibt alles noch lange stehen. */
const CRED_NOTE_STEP = 2.8;

/**
 * Gegner-Parade: alle Gegner der sechs Biome ziehen während des Abspanns langsam an den Rändern vorbei
 * (rein dekorativ, keine Treffer). Je Biom die Sprite-Namen aus SP; worm = Wurm mit Segmenten dahinter,
 * frame = Bild aus einem Bildstreifen (Raketen/Pfeile: Bild 4 zeigt nach unten).
 * Jedes Biom zieht vorbei, während der Boden seinen Sektor zeigt (Karten mit passendem theme).
 */
const CRED_PARADE_KINDS = [
  // Brutnest
  [
    { k: 'headB', worm: 'segB' },
    { k: 'sporeB' },
    { k: 'jellyB' },
    { k: 'dartB', frame: 4 },
    { k: 'splitB' },
    { k: 'miniB' },
    { k: 'en_brood' },
    { k: 'en_larva' },
    { k: 'en_spitter' },
    { k: 'en_beetle' },
    { k: 'en_mother' }
  ],
  // Tiefenschlund
  [
    { k: 'en_ray' },
    { k: 'en_bloat' },
    { k: 'en_arc' },
    { k: 'en_squid' },
    { k: 'en_manta' }
  ],
  // Station Kerberos
  [
    { k: 'headM', worm: 'segM' },
    { k: 'sporeM' },
    { k: 'jellyM' },
    { k: 'dartM', frame: 4 },
    { k: 'splitM' },
    { k: 'miniM' },
    { k: 'en_turret' },
    { k: 'en_miner' },
    { k: 'en_mine' },
    { k: 'en_adrone' },
    { k: 'en_shieldm' },
    { k: 'en_train' }
  ],
  // Befallener Kern
  [
    { k: 'en_host' },
    { k: 'en_husk' },
    { k: 'en_hybrid' },
    { k: 'en_parasite' },
    { k: 'en_nerve' },
    { k: 'en_cell' },
    { k: 'en_maw' }
  ],
  // Frostschweif (läuft am langen Text mit, siehe CRED_PARADE_ON)
  [{ k: 'en_shard' }, { k: 'en_spinner' }, { k: 'en_mirror' }, { k: 'en_comet' }, { k: 'en_crab' }],
  // Schiffsfriedhof
  [{ k: 'en_salv' }, { k: 'en_dturretOn' }, { k: 'en_dmine' }, { k: 'en_boarder' }, { k: 'en_tow' }],
  // Glutschmiede (läuft am langen Text mit)
  [{ k: 'en_slag' }, { k: 'en_sparker' }, { k: 'en_magma' }, { k: 'en_hammer' }, { k: 'en_roller' }],
  // Singularität (läuft am langen Text mit)
  [{ k: 'en_orbiter' }, { k: 'en_lens' }, { k: 'en_rift' }, { k: 'en_collapsar' }, { k: 'en_warden' }],
  // Sonnenkorona (läuft am langen Text mit)
  [{ k: 'en_pjelly' }, { k: 'en_sail' }, { k: 'en_spot' }, { k: 'en_spewer' }, { k: 'en_moth' }]
];
// Trugbild-Bastion (LV 11, läuft auf der Karte von Station Kerberos mit: beide sind Maschinenfestungen).
// Eigene Zeile statt Literal-Eintrag, weil LV 8–10 dazwischen liegen (Lücken überspringt forEach).
CRED_PARADE_KINDS[11] = [{ k: 'en_mimicT' }, { k: 'en_blinkT' }, { k: 'en_projectorT' }, { k: 'en_scanT' }, { k: 'en_prismT' }]; // Maskenträger (js/masqart.js)
/** Biome ohne eigene Karte ziehen während der Karten eines anderen Bioms vorbei (Index in LV → Index in LV). */
const CRED_PARADE_ON = { 4: 5, 6: 5, 7: 5, 8: 5, 11: 2 };
// Vorläufergruft (LV 10, Gegner aus js/relicart.js) läuft ebenfalls am langen Text mit
CRED_PARADE_KINDS[10] = [{ k: 'en_rdrone' }, { k: 'en_obelisk' }, { k: 'en_maskOpen' }, { k: 'en_tombOpen' }, { k: 'en_statue' }, { k: 'en_scarab' }];
CRED_PARADE_ON[10] = 5;
// Echogrotte (ab v0.4.42): zieht mit den Gegnern des Tiefenschlunds vorbei (dessen Karte ist sonst nur mit einem Biom belegt)
CRED_PARADE_KINDS[9] = [{ k: 'en_flutter' }, { k: 'en_fork' }, { k: 'en_snail' }, { k: 'en_geode' }, { k: 'en_weaver' }];
CRED_PARADE_ON[9] = 1;
/** Größe der Gegner in der Parade (1 = Spielgröße); im Abspann etwas größer, damit man sie gut erkennt. */
const CRED_PARADE_SCALE = 1.7;
/** Wie lange ein Gegner von oben nach unten durchs Bild braucht (Sekunden). */
const CRED_PARADE_LIFE = 11;


const CRED_EMERGE = 2.2;
/** Dauer einer Kurve bzw. des Sturzflugs am Ende jeder Karte (Sekunden). */
const CRED_TURN = 2;
/** Startzeit jeder Karte (Sekunden seit Beginn des Abspanns), aus den Längen aufsummiert. */
const CRED_START = CRED_CARDS.reduce((list, c, i) => {
  list.push(i ? list[i - 1] + CRED_CARDS[i - 1].len : CRED_EMERGE);
  return list;
}, []);
/** Gesamtlänge: Auftauchen, alle Karten (die letzte endet im großen Sturzflug), kurzer Ausklang im Weiß. */
const CRED_END = CRED_START[CRED_CARDS.length - 1] + CRED_CARDS[CRED_CARDS.length - 1].len + 0.6;

/**
 * Fahrplan der Gegner-Parade, einmal beim Laden berechnet: Für jedes Biom werden die Zeitfenster
 * aller Karten mit diesem Sektor aneinandergereiht und seine Gegner gleichmäßig darauf verteilt.
 * Jeder Eintrag: Art, Startzeit t0, Seite (abwechselnd links/rechts, damit die Mitte für den Text frei bleibt)
 * und ein fester Zufallswert für Spur und Pendeln (hash, damit Gastgeber und Gast dasselbe sehen).
 */
const CRED_PARADE = (() => {
  const list = [];
  CRED_PARADE_KINDS.forEach((kinds, biome) => {
    // Zeitfenster dieses Bioms: jeweils von kurz nach Kartenbeginn bis zum Beginn der Kurve
    const theme = CRED_PARADE_ON[biome] ?? biome,
      spans = [];
    CRED_CARDS.forEach((card, i) => {
      if (card.theme == theme) spans.push([CRED_START[i] + 0.3, CRED_START[i] + card.len - CRED_TURN - 1]);
    });
    const total = spans.reduce((sum, [a, b]) => sum + (b - a), 0);
    // Teilen sich mehrere Biome dieselben Karten, wechseln sich ihre Gegner ab: Biom j von m in der Gruppe
    // (Karten-Biom zuerst) rückt um (j + 0,5) / m - 0,5 Lücken weiter (bei zwei Biomen -0,25 und +0,25)
    const group = [theme, ...Object.keys(CRED_PARADE_ON).map(Number).filter(b => CRED_PARADE_ON[b] == theme)],
      shift = group.length > 1 ? (group.indexOf(biome) + 0.5) / group.length - 0.5 : 0;
    kinds.forEach((kind, n) => {
      // Position n auf der aneinandergereihten Zeitachse in eine echte Startzeit umrechnen
      let at = ((n + 0.5 + shift) / kinds.length) * total,
        t0 = spans[0][0];
      for (const [a, b] of spans) {
        if (at <= b - a) {
          t0 = a + at;
          break;
        }
        at -= b - a;
      }
      list.push({ ...kind, t0, side: list.length % 2, seed: hash(list.length, 31) });
    });
  });
  return list;
})();
/** Ab wann sich der Abspann überspringen lässt (Sekunden), damit ein letzter Schuss ihn nicht sofort beendet. */
const CRED_SKIP_AFTER = 1;
/** Grundtempo über dem Boden in Bodenpixeln pro Sekunde. */
const CRED_SPEED = 70;

/** Lokaler Zustand nur für das Bild (wird nicht übers Netz geschickt). */
const CRED = {
  dist: 0, // zurückgelegter Weg über dem Boden (Bodenpixel), wird Bild für Bild aufsummiert
  lastAge: 0 // Zeit des letzten Bilds, um die Bildzeit zu messen
};

/** Weiches Ein- und Ausschwingen (0..1 → 0..1, waagerecht an beiden Enden). */
const credSmooth = u => {
  const k = clamp(u, 0, 1);
  return k * k * (3 - 2 * k);
};

/* ---------- Ablauf (Gastgeber bzw. lokal) ---------- */

/** Startet den Abspann (statt sofort des Sieg-Bildschirms) mit eigener Musik. */
function startCredits() {
  state = 'credits';
  G.credT = 0;
  setSong('credits');
}

/** Ein Schritt im Abspann: Zeit zählen, bei Ende oder Tastendruck weiter zum Sieg-Bildschirm. */
function updCredits(dt) {
  G.credT += dt;
  SC += 30 * dt; // nur für die Sterne im Hintergrund
  const k = MI();
  const skip = G.credT > CRED_SKIP_AFTER && (k.ok || k.back || k.start || padStart);
  if (skip || G.credT >= CRED_END) endCredits();
}

/** Abspann vorbei oder übersprungen: erst der Story-Twist (js/story.js), danach der Sieg-Bildschirm mit Punkten und Siegmusik. */
function endCredits() {
  startStory('twist', 'win');
}

/* ---------- Kamera und Flugbahn (rein aus der Zeit berechnet) ---------- */

/**
 * In welcher Kurve steckt der Abspann zur Zeit t?
 * Liefert { i: Nummer der Karte, u: Fortschritt 0..1, dive: großer Sturzflug? } oder null beim Geradeausflug.
 * Die Kurve einer Karte liegt in ihren letzten CRED_TURN Sekunden.
 */
function credTurnAt(t) {
  for (let i = 0; i < CRED_CARDS.length; i++) {
    const start = CRED_START[i] + CRED_CARDS[i].len - CRED_TURN;
    if (t >= start && t < start + CRED_TURN)
      return { i, u: (t - start) / CRED_TURN, dive: CRED_CARDS[i].turn == null };
  }
  return null;
}

/** Blickrichtung über dem Boden zur Zeit t: Summe aller bereits geflogenen Kurven (Bogenmaß). */
function credHeading(t) {
  let h = 0;
  CRED_CARDS.forEach((card, i) => {
    if (card.turn == null) return;
    const start = CRED_START[i] + card.len - CRED_TURN;
    // Die Kamera dreht etwas verzögert mit (erst ab 15 % der Kurve), die Schiffe ziehen vorweg
    h += card.turn * credSmooth(((t - start) / CRED_TURN) * 1.15 - 0.15);
  });
  return h;
}

/** Welche Karte (und damit welcher Text und welcher Sektor) gilt zur Zeit t? Wechsel mitten in der Kurve. */
function credCardAt(t) {
  let i = 0;
  while (i + 1 < CRED_CARDS.length && t >= CRED_START[i + 1] - CRED_TURN / 2) i++;
  return i;
}

/**
 * Kamera des Bodens zur Zeit t, angelehnt an den Sturzflug nach einem Boss (js/mode7.js):
 * In jeder Kurve kippt der Boden steil, die Kamera zoomt hinein und das Tempo steigt.
 * Liefert tilt, rot, zoom, boost (Extra-Tempo) und flash (weißer Blitz 0..1).
 */
function credCamera(t) {
  let tilt = M7_TILT,
    zoom = 1,
    boost = 0,
    flash = 0,
    rot = credHeading(t);

  // Auftauchen: steil und schnell, dann flacht alles ab (wie beim Sektorstart)
  if (t < CRED_EMERGE) {
    const b = m7Ease(t / CRED_EMERGE);
    tilt = 0.85 + (M7_TILT - 0.85) * b;
    boost = 600 * (1 - b);
    rot -= (1 - b) * 1.2;
    zoom = 1 + (1 - b) * 1.2;
  }

  const turn = credTurnAt(t);
  if (turn && !turn.dive) {
    // Kurve: Glockenkurve 0 → 1 → 0, Höhepunkt in der Mitte, dort wechselt auch der Sektor
    const bell = Math.sin(Math.PI * turn.u);
    tilt = M7_TILT + (0.85 - M7_TILT) * bell;
    zoom = 1 + 0.9 * bell;
    boost = 750 * bell * bell;
    flash = Math.max(0, 1 - Math.abs(turn.u - 0.5) / 0.1) * 0.75;
  } else if (turn) {
    // Letzter, großer Sturzflug wie am Ende eines Sektors: Boden kippt, Kamera schraubt sich hinein
    const a = m7Ease(turn.u);
    tilt = M7_TILT + (0.85 - M7_TILT) * a;
    boost = 900 * a * a;
    rot += a * a * 2.2;
    zoom = 1 + a * 1.5;
    flash = clamp((turn.u - 0.8) / 0.2, 0, 1);
  } else if (t >= CRED_END - 0.6) {
    flash = 1; // Ausklang: bleibt weiß, der Sieg-Bildschirm blendet aus dem Weiß heraus ein
  }
  return { tilt, rot, zoom, boost, flash };
}

/**
 * Lage von Schiff k (0 = P1, 1 = P2) zur Zeit t in Logik-Koordinaten (960×640):
 * x, y, Neigungs-Frame dx (-1..1), Drehung yaw (Bogenmaß, + = im Uhrzeigersinn) und Größe scale.
 */
function credShip(k, t) {
  const side = k ? 1 : -1;
  // Grundformation unten in der Mitte, leicht versetzt, mit ruhigem Auf und Ab
  let x = W / 2 + side * 80 + Math.sin(t * 0.7 + k * 2.1) * 16,
    y = 450 + k * 22 + Math.sin(t * 1.1 + k * 1.3) * 8,
    dx = Math.cos(t * 0.7 + k * 2.1) * 0.25,
    yaw = 0,
    scale = 1;

  // Einflug: von unten heran
  if (t < CRED_EMERGE) y += (1 - m7Ease(t / CRED_EMERGE)) * 260;

  // Während Phils Text fliegen die Schiffe etwas tiefer, damit der Text frei steht (weich hin und zurück)
  const ni = CRED_CARDS.findIndex(c => c.kind == 'note'),
    noteEnd = CRED_START[ni] + CRED_CARDS[ni].len;
  y += 40 * fadeIn(t - CRED_START[ni], 0, 1.5) * (1 - fadeIn(t, noteEnd - CRED_TURN, CRED_TURN));

  const turn = credTurnAt(t);
  if (turn && !turn.dive) {
    const dir = Math.sign(CRED_CARDS[turn.i].turn);
    // P2 fliegt die Kurve ein Stück später als P1 (wie in einer Formation hintereinander)
    const u = clamp(turn.u - k * 0.1, 0, 1),
      bell = Math.sin(Math.PI * u);
    // Die Schiffe ziehen in die Kurve vorweg, die Kamera folgt: zur Seite, gedreht, kurz tiefer im Sturzflug
    x += dir * 150 * bell;
    y += 30 * bell;
    yaw = dir * 0.75 * bell;
    dx = dir * bell;
    scale = 1 - 0.22 * bell;
    // Im Sturz kreuzen sich die Bahnen: das äußere Schiff schneidet nach innen
    x -= side * dir * 60 * Math.sin(Math.PI * credSmooth(u));
  } else if (turn) {
    // Großer Sturzflug am Ende: beide schießen in die Tiefe Richtung Horizont und werden klein
    const a = m7Ease(turn.u);
    y -= a * 360;
    x += -side * a * 50;
    scale = 1 - 0.8 * a;
    yaw = side * a * 0.4;
  }
  return { x, y, dx, yaw, scale };
}

/* ---------- Zeichnen ---------- */

/**
 * Hintergrund wie drawBG (js/render.js), aber mit der Kamera des Abspanns statt der Spielkamera.
 * cam aus credCamera, theme = Index in LV.
 */
function credDrawFloor(cam, theme) {
  PAL = LV[theme];
  WK = 0; // keine Höhlenwände: freier Flug
  gxGradRect('v', 0, 0, LW, LH, [
    [0, PAL.space[1]],
    [1, PAL.space[0]]
  ]);
  // Sterne ziehen mit dem Tempo des Fluges nach unten
  for (const s of STARS) {
    const y = snap(((s.y + (SC + CRED.dist * 2) * s.z * 0.3) % (H + 10)) / 2),
      x = lx(s.x);
    gxRect(x, y, s.z > 0.8 ? 1 : 0.5, s.z > 0.8 ? 1 : 0.5, s.z > 0.8 ? '#c9d4e2' : '#56647a');
  }
  // Boden: Kamera dieses Bilds setzen, dann ferne und mittlere Ebene wie im Spiel zeichnen
  M7.cam = { tilt: cam.tilt, rot: cam.rot, zoom: cam.zoom };
  M7.extra = CRED.dist;
  m7Layer('far', 0.22);
  gxRect(0, 0, LW, LH, '#000', 0.3); // etwas heller als im Spiel: hier gibt es nichts auszuweichen
  m7Layer('mid', 0.5);
  m7Fog();
  gxRect(0, 0, LW, LH, '#000', 0.18);
}

/**
 * Zeichnet die Gegner-Parade zur Zeit t: jeder Gegner zieht in seiner Spur langsam von oben nach unten,
 * pendelt leicht und wird in den Kurven zur Seite getragen (gegen die Richtung der Schiffe).
 * Während Phils Text sind die Gegner etwas blasser, damit der Text im Vordergrund bleibt.
 */
function credDrawParade(t) {
  const turn = credTurnAt(t);
  let drift = 0;
  if (turn && !turn.dive) drift = -Math.sign(CRED_CARDS[turn.i].turn) * 160 * Math.sin(Math.PI * turn.u);
  const card = CRED_CARDS[credCardAt(t)],
    alpha = card.kind == 'note' ? 0.55 : 0.9;

  for (const p of CRED_PARADE) {
    const age = t - p.t0;
    if (age < 0 || age > CRED_PARADE_LIFE) continue;
    const S = p.frame != null ? SP[p.k] && SP[p.k][p.frame] : SP[p.k];
    if (!S) continue; // Sprite fehlt (z. B. älterer Stand): einfach auslassen
    // Spur: links zwischen 80 und 230, rechts zwischen 730 und 880 (Logik-Koordinaten), dazu leichtes Pendeln
    const lane = p.side ? W - 80 - p.seed * 150 : 80 + p.seed * 150,
      x = lane + Math.sin(age * 0.7 + p.seed * 6) * 22 + drift,
      y = -80 + (age / CRED_PARADE_LIFE) * (H + 160); // startet und endet wegen der Größe weiter außerhalb
    // Gruppe um den Gegner herum vergrößern (Drehpunkt = Gegnermitte in Spielpixeln)
    const px = lx(x),
      py = lx(y);
    gxGroup({ x: px, y: py, px, py, scale: CRED_PARADE_SCALE, a: alpha });
    // Wurm: drei Segmente hängen versetzt hinter (über) dem Kopf
    if (p.worm && SP[p.worm])
      for (let j = 3; j >= 1; j--) spr(SP[p.worm], x + Math.sin(age * 2 - j * 0.8) * 8, y - j * 16, { sh: 5 });
    spr(S, x, y, { sh: 6 });
    gxEndGroup();
  }
}

/**
 * Der Endboss im Abspann (Phil, 2026-12-10): Auf der Karte über der Kern-Kulisse senkt sich das besiegte
 * Schwarmherz (js/heartart.js) oben ins Bild, schlägt noch ein paar Mal schwach und immer dunkler, und zieht
 * sich vor der Kurve wieder nach oben zurück. Rein aus der Abspann-Zeit abgeleitet (beim Gast genauso).
 */
const CRED_HEART_CARD = CRED_CARDS.findIndex(c => c.theme == 3);
function credDrawHeart(t) {
  const im = SP.heartBig;
  if (CRED_HEART_CARD < 0 || !im) return;
  const card = CRED_CARDS[CRED_HEART_CARD],
    age = t - CRED_START[CRED_HEART_CARD];
  if (age < 0 || age > card.len) return;
  // Herab (erste 2 s), stehen, vor der Kurve wieder hinauf (letzte 2,5 s)
  const down = credSmooth(clamp(age / 2, 0, 1)),
    up = credSmooth(clamp((age - (card.len - 2.5)) / 2.5, 0, 1)),
    y = -170 + (down - up) * 250,
    // Herzschlag wird langsamer und schwächer, je länger die Karte läuft (es stirbt)
    life = clamp(1 - age / card.len, 0, 1),
    beat = (age * (0.9 + life * 0.5)) % 1,
    pulse = Math.max(0, 1 - beat * 5) * life,
    k = 0.8 * (1 - pulse * 0.03), // Abspann: etwas kleiner, damit der Text frei bleibt
    w = im.w * k,
    h = im.h * k,
    X = lx(W / 2) - w / 2,
    Y = lx(y) - h / 2,
    lit = Math.round(70 + life * 50 + pulse * 60),
    tint = 'rgb(' + lit + ',' + Math.round(lit * 0.8) + ',' + Math.round(lit * 0.85) + ')';
  gxImg(im.sh, X + 10, Y + 12, { w, h });
  gxImg(im.img, X, Y, { w, h, tint });
  // Die Kammer glimmt nur noch schwach im Takt nach
  gxGlow(lx(W / 2), lx(y + 42), 18 + pulse * 10, '#ff3b6b', 0.15 + pulse * 0.35);
}

/** Zeichnet beide Spielerschiffe (bei einem Spieler trotzdem beide: der Abspann gehört beiden Schiffen). */
function credDrawShips(t) {
  for (let k = 0; k < 2; k++) {
    const s = credShip(k, t);
    if (s.scale < 0.05) continue;
    if (Math.abs(s.yaw) < 0.02 && Math.abs(s.scale - 1) < 0.01) {
      drawShipAt(k, s.x, s.y, s.dx, 0);
      continue;
    }
    // Gedreht oder verkleinert: in einer Gruppe um die Schiffsmitte. Lichter bleiben dabei aus,
    // weil sie die Drehung nicht mitmachen würden (wie beim Boss-Auftritt in js/mode7.js).
    const px = lx(s.x),
      py = lx(s.y);
    gxGroup({ x: px, y: py, px, py, rot: s.yaw, scale: s.scale });
    GX.mute = true;
    drawShipAt(k, s.x, s.y, s.dx, 0);
    GX.mute = false;
    gxEndGroup();
  }
}

/**
 * Eine Zeile des Abspanns: groß, mittig, mit leichtem Farbversatz in den Schiffsfarben (Cyan/Orange)
 * und einer dünnen Linie darunter, die sich beim Einblenden von der Mitte aus öffnet.
 */
function credDrawLine(s, col, a, rise) {
  if (a <= 0) return;
  const y = 230 - rise;
  ctx.globalAlpha = a * 0.55;
  txt(s, W / 2 - 2, y, 32, '#38e8ff');
  txt(s, W / 2 + 2, y, 32, '#ffb02e');
  ctx.globalAlpha = a;
  txt(s, W / 2, y, 32, col);
  const half = 170 * a;
  ctx.fillStyle = col;
  ctx.globalAlpha = a * 0.5;
  ctx.fillRect(W / 2 - half, y + 22, half * 2, 2);
  ctx.globalAlpha = 1;
}

/**
 * Technologie-Liste unter einer Zeile: kleine Überschrift, darunter die Einträge nacheinander eingeblendet.
 * age = Sekunden seit Beginn der Karte, a = Deckkraft der ganzen Karte.
 */
function credDrawTech(age, a) {
  if (a <= 0) return;
  ctx.globalAlpha = a * fadeIn(age, 1.4, 0.8);
  txt(CRED_TECH_TITLE, W / 2, 284, 12, '#93a8b2');
  CRED_TECH.forEach((line, k) => {
    ctx.globalAlpha = a * fadeIn(age, 1.8 + k * 0.5, 0.8);
    txt(line, W / 2, 312 + k * 24, 16, '#cfe7f2', 'center', 600);
  });
  ctx.globalAlpha = 1;
}

/**
 * Text zentriert umbrechen: zerlegt s an Leerzeichen in Zeilen, die höchstens mw breit sind.
 * Schrift muss vorher in ctx.font gesetzt sein. Liefert die Zeilen als Liste.
 */
function credWrapLines(s, mw) {
  const lines = [];
  let line = '';
  for (const word of s.split(' ')) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > mw && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  lines.push(line);
  return lines;
}

/**
 * Phils persönlicher Text: Satz für Satz einblenden, ruhig und gut lesbar in einer klaren Schrift
 * (nicht der Pixel-Schrift). Dahinter ein weicher dunkler Schleier über die ganze Breite.
 * age = Sekunden seit Beginn der Karte, a = Deckkraft der ganzen Karte.
 */
function credDrawNote(age, a) {
  if (a <= 0) return;
  const size = 20,
    lineH = 28,
    gap = 9;
  ctx.font = `600 ${size}px ${FONT}`;
  // Zeilen aller Sätze vorab berechnen, um den Block senkrecht zu zentrieren
  const blocks = CRED_NOTE.map(s => credWrapLines(tr(s), 680)); // erst übersetzen, dann umbrechen
  const total = blocks.reduce((h, b) => h + b.length * lineH, 0) + gap * (blocks.length - 1);
  let y = 245 - total / 2 + lineH * 0.7;

  // Weicher Schleier hinter dem Text (waagerechtes Band, oben und unten ausgeblendet)
  const top = y - lineH * 1.6,
    bottom = y + total + lineH * 0.4,
    veil = ctx.createLinearGradient(0, top, 0, bottom);
  veil.addColorStop(0, 'rgba(5,7,11,0)');
  veil.addColorStop(0.2, 'rgba(5,7,11,0.6)');
  veil.addColorStop(0.8, 'rgba(5,7,11,0.6)');
  veil.addColorStop(1, 'rgba(5,7,11,0)');
  ctx.globalAlpha = a;
  ctx.fillStyle = veil;
  ctx.fillRect(0, top, W, bottom - top);

  ctx.textAlign = 'center';
  blocks.forEach((lines, k) => {
    // Jeder Satz blendet einzeln ein und gleitet dabei ein kleines Stück nach oben
    const show = fadeIn(age, 0.8 + k * CRED_NOTE_STEP, 1.2),
      last = k == blocks.length - 1;
    ctx.globalAlpha = a * show;
    ctx.fillStyle = last ? '#c6ff5e' : '#e8f1f4'; // die Unterschrift im Glowishcoding-Grün
    lines.forEach(line => {
      ctx.fillText(line, W / 2, y + (1 - show) * 8);
      y += lineH;
    });
    y += gap;
  });
  ctx.globalAlpha = 1;
}

/** Schlusskarte: Pixel-Logo wie im Titel (js/logo.js, eineinhalbfach) und darunter "Thanks for playing". */
function credDrawEnd(age, a) {
  if (a <= 0) return;
  const k = 1.5,
    lw = SP.logo.img.width * k,
    lh = SP.logo.img.height * k;
  ctx.globalAlpha = a * fadeIn(age, 0.4, 1.2);
  drawLogo(ctx, W / 2 - lw / 2, 236 - lh * 0.75, k, tt);
  ctx.globalAlpha = a * fadeIn(age, 1.8, 1.2);
  txt('Thanks for playing', W / 2, 296, 24, '#e8f1f4');
  ctx.globalAlpha = 1;
}

/** Abspann zeichnen (Gastgeber und Gast gleich). */
function drawCredits() {
  const t = screenAge();
  const dt = clamp(t - CRED.lastAge, 0, 0.05);
  if (t < 0.05) CRED.dist = 0; // neuer Abspann: Weg von vorn zählen
  CRED.lastAge = t;

  const cam = credCamera(t),
    ci = credCardAt(t),
    card = CRED_CARDS[ci];
  CRED.dist += (CRED_SPEED + cam.boost) * dt;

  // Welt: Boden des aktuellen Sektors, darüber die beiden Schiffe und der Blitz der Kurven
  credDrawFloor(cam, card.theme);
  credDrawParade(t);
  credDrawHeart(t); // besiegter Endboss über der Kern-Kulisse
  credDrawShips(t);
  if (cam.flash > 0) gxRect(0, 0, LW, LH, '#ffffff', Math.min(1, cam.flash));

  // Text: jede Karte blendet nach der vorigen Kurve ein und vor ihrer eigenen Kurve wieder aus.
  // Die Schlusskarte bleibt bis in den Sturzflug hinein stehen.
  const age = t - CRED_START[ci],
    fadeOutAt = card.kind == 'end' ? card.len - 0.6 : card.len - CRED_TURN - 0.2,
    out = fadeIn(age, fadeOutAt - 0.6, 0.6),
    a = Math.min(fadeIn(age, 0.5, 1), 1 - out);
  if (card.kind == 'line') {
    const rise = (1 - fadeIn(age, 0.5, 1)) * -14 + out * 14;
    credDrawLine(card.text, card.col, a, rise);
    if (card.sub == 'tech') credDrawTech(age, a);
  } else if (card.kind == 'note') credDrawNote(age, a);
  else credDrawEnd(age, a);

  // Hinweis zum Überspringen (nicht beim Gast: dort entscheidet der Gastgeber)
  const host = !(NET && NET.role == 'guest');
  ctx.globalAlpha = fadeIn(t, 1.5, 1) * 0.7;
  txt(host ? 'Feuer: überspringen' : 'Warte auf den Gastgeber', W / 2, H - 30, 12, '#93a8b2', 'center', 600);
  ctx.globalAlpha = 1;
  if (host && t > CRED_SKIP_AFTER) hot(0, 0, W, H, { click: endCredits });

  // Anfang: aus dem Weiß des Boss-Sturzflugs heraus einblenden
  const white = 1 - fadeIn(t, 0, 1);
  if (white > 0) {
    ctx.fillStyle = `rgba(255,255,255,${white})`;
    ctx.fillRect(0, 0, W, H);
  }
}
