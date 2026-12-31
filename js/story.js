/* Biostorm · Story: Vorspann vor dem ersten Lauf und Epilog nach dem Sieg (vor dem Abspann, js/credits.js).
   Eine leichte 80er-SciFi-Geschichte in Bildtafeln (Phil, 2026-12-10): Pixel-Bilder mit wenig Bewegung,
   Kinobalken oben und unten, Text tippt sich wie auf einer Schreibmaschine ein, mit leisem Tippgeräusch.
   Vorspann: Kerberos-System 2186 → Erzfrachter bringt die Spore → System verstummt → Hangar mit den
   zwei Abfangjägern Wolf und Rabe → Start. Epilog: Herz zerbricht → Nester welken → Heimflug → Twist
   (eine letzte Spore treibt ins All, "ENDE?"). Der Twist läuft als eigene Folge erst nach den Credits
   (Phil, 2026-12-10): Sieg → Epilog → Abspann → Twist → Sieg-Bildschirm.

   Musik (Phil, 2026-12-10): Zwischen den Abschnitten liegen stille, schwarze Pausen (gap), damit die Stücke
   ausklingen können. Jedes Bild ist genau so lang wie seine Takte (bars) im zugehörigen Stück,
   damit Musik und Bilder zusammen laufen. Vorspann 'prolog' (bedrohlich), beim Start 'prologLaunch' als Anlauf
   ins Spiel; Epilog 'epilog' (feierlich, dann fröhlich); Twist 'epilogEnd' (düster, blendet aus).
   Ein Bild mit eigenem song wechselt das Stück, so bleibt es auch beim Weiterblättern passend.

   Wann: Der Vorspann läuft automatisch beim ersten normalen Lauf (META.story), danach über Extras → Story.
   Epilog und Twist laufen nach jedem Sieg, unter Extras (zusammen) erst nach dem ersten Sieg (Abzeichen 'win').
   Bedienung: Taste/Klick = Text sofort ganz zeigen bzw. nächstes Bild, Esc/Start = alles überspringen.

   Online: Der Gastgeber zählt die Zeit (STORY) und spiegelt sie in G.sto; der Gast zeichnet daraus und
   schickt seine Tasten als {t:'story', a:'next'|'skip'} (js/net.js), so darf jeder für beide weiterblättern.
   Seit v0.6.51 sind die Bilder neu gezeichnet: Station, Gasriese mit Ring, Frachter und Hangar in js/storyart.js,
   Himmel, Brocken, der Planet mit dem Auge und die großen Schiffe in js/titleart.js und js/titlescene.js.
   Seit v0.6.52 auch Epilog und Twist: Herzhöhle, Horizont, Sonne und Spore in js/endart.js. */

/* ---------- Inhalt ---------- */

/**
 * Bildtafeln des Vorspanns und des Epilogs. Texte deutsch, englisch in I18N (js/i18n.js).
 * scene = Name der Zeichenfunktion in STORY_SCENES, end = nach dem Text erscheint groß "ENDE?",
 * bars = Länge in Takten des laufenden Stücks (bestimmt die Dauer), song = mit diesem Bild beginnt ein anderes Stück.
 * gap = stille, schwarze Pause in Sekunden zwischen den Abschnitten (Phil: Übergänge brauchen Luft), song 'none' = Stille.
 */
const STORY_PRO = [
  { gap: 2, song: 'none' }, // Stille vor dem ersten Bild
  {
    scene: 'system',
    song: 'prolog',
    bars: 3,
    text: 'Jahr 2186. Am Rand der Kolonien liegt das Kerberos-System: Bergbau, Funkstille, ewige Nacht.'
  },
  { scene: 'freighter', bars: 3, text: 'Ein Erzfrachter bringt etwas aus der Tiefe mit. Es schläft nicht lange.' },
  { scene: 'fall', bars: 3, text: 'Nach vierzig Tagen verstummt das System. Der Schwarm wächst, und er hat Hunger.' },
  {
    scene: 'hangar',
    bars: 3,
    text: 'Die Flotte ist fort. Übrig sind zwei Abfangjäger der Grenzwache, Rufnamen Wolf und Rabe.'
  },
  { gap: 2.5, song: 'none' }, // Atem holen vor dem Start
  {
    scene: 'launch',
    song: 'prologLaunch',
    bars: 4,
    text: 'Ihr Ziel: das Schwarmherz im Kern. Zwei Piloten. Ein Schwarm. Das letzte Gefecht.'
  },
  { gap: 2, song: 'none' } // kurz Stille, dann beginnt der erste Sektor
];
const STORY_EPI = [
  { gap: 2.5, song: 'none' }, // nach dem Endboss erst einmal Ruhe
  { scene: 'heartdeath', song: 'epilog', bars: 3, text: 'Das Schwarmherz zerbricht. Der Schwarm verliert seine Stimme.' },
  { scene: 'wither', bars: 3, text: 'Im ganzen System welken die Nester. Auf Kerberos gehen die Lichter wieder an.' },
  { scene: 'home', bars: 4, text: '„Wolf an Rabe: Kurs nach Hause.“ – „Rabe hier. Die erste Runde geht auf mich.“' },
  { gap: 3, song: 'none' } // ausklingen lassen, dann die Credits
];
/** Der Twist nach den Credits: Stille, ein einziges Bild (vier Takte des düsteren Stücks), wieder Stille. */
const STORY_TWIST = [
  { gap: 3, song: 'none' },
  {
    scene: 'spore',
    song: 'epilogEnd',
    bars: 4,
    text: 'Doch weit draußen, zwischen den Sternen, treibt eine einzelne Spore durch die Dunkelheit ...',
    end: true
  },
  { gap: 2.5, song: 'none' }
];
/** Die Folgen (jede beginnt mit einer stillen Pause, die Stücke stehen an den Bildern). */
const STORY_SETS = {
  pro: { panels: STORY_PRO, song: 'none' },
  epi: { panels: STORY_EPI, song: 'none' },
  twist: { panels: STORY_TWIST, song: 'none' }
};

/* ---------- Zeitablauf ---------- */

/** Tippgeschwindigkeit in Zeichen pro Sekunde. */
const STORY_CPS = 32;
/** Sekunden, bis der Text eines Bilds zu tippen beginnt (erst blendet das Bild ein). */
const STORY_TEXT_AT = 0.8;
/** Sekunden, die ein Bild nach dem fertig getippten Text noch stehen bleibt. */
const STORY_HOLD = 2.8;
/** Zusatzzeit für das große "ENDE?" auf dem letzten Bild des Epilogs (falls der Text länger braucht als die Takte). */
const STORY_END_HOLD = 3;
/** Ein- und Ausblenden je Bild in Sekunden. */
const STORY_FADE = 0.6;
/** Eingaben erst nach dieser Zeit im Bild annehmen (ein letzter Schuss oder Menüdruck blättert nicht gleich weiter). */
const STORY_INPUT_AFTER = 0.35;
/** Kinobalken oben und unten in Spielpixeln (unten steht der Text). */
const STORY_BAR_TOP = 24,
  STORY_BAR_BOT = 64;

/**
 * Laufender Zustand (Gastgeber bzw. lokal): k = Folge ('pro'/'epi'), i = Bild, t = Sekunden im Bild,
 * then = was danach kommt ('level' erster Sektor, 'credits' Abspann, 'win' Sieg-Bildschirm, 'title' zurück zu
 * den Extras, 'twist' gleich anschließend der Twist und danach zurück zu den Extras).
 * Nur fürs Bild: vk/v0 glätten die Zeit beim Gast, tk/typed zählen getippte Zeichen für das Tippgeräusch,
 */
const STORY = { k: null, i: 0, t: 0, then: null, vk: '', v0: 0, tk: '', typed: 0 };

/** Text eines Bilds in der eingestellten Sprache. */
const storyText = p => tr(p.text);
/** Sekunde, ab der der Text eines Bilds ganz dasteht. */
const storyTextEnd = p => STORY_TEXT_AT + storyText(p).length / STORY_CPS;
/** Welches Stück zu Bild i der Folge k gehört: das letzte vorher genannte song, sonst das der Folge. */
function storySongAt(k, i) {
  let name = STORY_SETS[k].song;
  STORY_SETS[k].panels.forEach((p, j) => {
    if (j <= i && p.song) name = p.song;
  });
  return name;
}
/**
 * Gesamtdauer eines Bilds: seine Takte im zugehörigen Stück (ein Takt = 4 Viertel = 240 / BPM Sekunden).
 * Falls ein langer Text (z. B. in einer anderen Sprache) mehr Zeit braucht, bekommt er sie.
 */
function storyLen(p, k = STORY.k, i = STORY.i) {
  if (p.gap) return p.gap;
  const song = SONGS[storySongAt(k, i)],
    music = p.bars && song ? (p.bars * 240) / song.bpm : 0;
  return Math.max(music, storyTextEnd(p) + STORY_HOLD + (p.end ? STORY_END_HOLD : 0));
}

/**
 * Soll vor diesem Lauf der Vorspann kommen? Nur beim allerersten normalen Lauf (kein Modus wie Bossjagd
 * oder Flugschule); danach steht er unter Extras. Merkt sich die Antwort sofort im Spielstand.
 */
function storyFirst(mode) {
  if (mode || META.story) return false;
  META.story = 1;
  metaSave();
  return true;
}

/** Startet eine Folge ('pro' oder 'epi'); then sagt, wohin es danach geht. */
function startStory(k, then) {
  Object.assign(STORY, { k, i: 0, t: 0, then, vk: '', tk: '', typed: 0 });
  state = 'story';
  paused = false;
  setSong(storySongAt(k, 0));
  storyMirror();
}

/** Folge vorbei oder übersprungen: weiter zum ersten Sektor, zum Abspann oder zurück in die Extras. */
function storyEnd() {
  const then = STORY.then;
  STORY.k = null;
  if (G) G.sto = null;
  if (then == 'level') startLevel();
  else if (then == 'credits') startCredits();
  else if (then == 'twist') startStory('twist', 'title');
  else if (then == 'win') {
    state = 'win';
    setSong('win');
  } else {
    state = 'title';
    setSong('title');
  }
}

/** Zustand für den Gast in den Spielzustand spiegeln (geht mit dem nächsten Snapshot mit). */
function storyMirror() {
  if (G) G.sto = STORY.k ? { k: STORY.k, i: STORY.i, t: STORY.t } : null;
}

/**
 * Eine Eingabe ausführen (Gastgeber bzw. lokal): 'next' zeigt erst den ganzen Text und blättert beim
 * nächsten Mal weiter, 'skip' beendet die ganze Folge.
 */
function storyAct(a) {
  if (state != 'story' || !STORY.k || STORY.t < STORY_INPUT_AFTER) return;
  if (a == 'skip') return storyEnd();
  const p = STORY_SETS[STORY.k].panels[STORY.i];
  if (p.gap) storyNextPanel(); // Pause lässt sich wegdrücken
  else if (STORY.t < storyTextEnd(p)) STORY.t = storyTextEnd(p);
  else storyNextPanel();
}

/** Zum nächsten Bild (nach dem letzten endet die Folge). */
function storyNextPanel() {
  STORY.i++;
  STORY.t = 0;
  if (STORY.i >= STORY_SETS[STORY.k].panels.length) return storyEnd();
  // Bild mit eigenem Stück: Musik wechselt mit (auch beim Weiterblättern per Taste)
  setSong(storySongAt(STORY.k, STORY.i));
}

/** Eingabe von hier aus: der Gast schickt sie an den Gastgeber, sonst gleich ausführen. */
function storySend(a) {
  if (NET && NET.role == 'guest') {
    if (NET.conn && NET.conn.open) NET.conn.send(JSON.stringify({ t: 'story', a }));
  } else storyAct(a);
}

/** Ein Schritt (Gastgeber bzw. lokal): Zeit zählen, Tasten auswerten, nach Ablauf weiterblättern. */
function updStory(dt) {
  if (!STORY.k) return storyEnd();
  STORY.t += dt;
  SC += 20 * dt; // nur für Sterne, die anderswo vom Scrollweg abhängen
  const k = MI();
  if (k.back || k.start) storyAct('skip');
  else if (k.ok) storyAct('next');
  if (STORY.k) {
    const p = STORY_SETS[STORY.k].panels[STORY.i];
    if (STORY.t >= storyLen(p)) storyNextPanel();
  }
  storyMirror();
}

/** Gast: Tasten im Vorspann/Epilog an den Gastgeber schicken (Esc verlässt hier nicht das Spiel). */
function storyGuestKeys() {
  const k = MI();
  if (k.back || k.start) storySend('skip');
  else if (k.ok) storySend('next');
}

/* ---------- Zeichnen: Hilfen ---------- */

/** Feste Sterne für alle Bilder (Spielpixel, Tiefe z für die Parallaxe, Helligkeit b). Immer gleich verteilt. */
const STORY_STARS = Array.from({ length: 150 }, (_, j) => ({
  x: hash(j, 11) * LW,
  y: hash(j, 23) * LH,
  z: 0.2 + hash(j, 37) * 0.8,
  b: 0.3 + hash(j, 53) * 0.7
}));

/** Deckkraft des aktuellen Bilds (für Lichter, die nicht in der Bildgruppe liegen). */
let storyA = 1;
/** Weiches Licht, mit dem Ein- und Ausblenden des Bilds abgeschwächt (nur Grafik "Modern"). */
const stGlow = (x, y, r, col, a) => gxGlow(x, y, r, col, a * storyA);

/**
 * Sternenfeld: vx/vy = Wanderung in Spielpixeln pro Sekunde (vordere Sterne schneller),
 * streak > 0 zieht die Sterne zu Strichen in Flugrichtung, dim dunkelt alles ab.
 */
function storyStars(t, vx, vy, streak = 0, dim = 1) {
  for (const s of STORY_STARS) {
    const x = (((s.x + vx * t * s.z) % LW) + LW) % LW,
      y = (((s.y + vy * t * s.z) % LH) + LH) % LH,
      tw = 0.75 + 0.25 * Math.sin(t * 2 + s.x),
      a = s.b * tw * dim;
    if (streak > 0) gxLine(x, y, x - vx * streak * s.z, y - vy * streak * s.z, 1, '#cfe6ff', a * 0.8, true);
    else gxRect(snap(x), snap(y), s.z > 0.85 ? 2 : 1, s.z > 0.85 ? 2 : 1, '#cfe6ff', a);
  }
}

/** Sternennebel des Titelbilds als Hintergrund, leicht eingefärbt; danach noch wandernde Sterne davor. */
function storySky(t, tint, vx = -2, vy = 0, streak = 0) {
  gxImg(titleImg('titleSky'), 0, 0, { tint });
  storyStars(t, vx, vy, streak, 0.8);
}

/** Gasriese um (cx, cy) mit Trümmerring davor und dahinter; auf der Nachtseite zucken Gewitter. */
function storyGiant(cx, cy, t, tint) {
  const R0 = ST_GIANT / 2,
    dx = cx - ST_DISC.w / 2;
  gxImg(titleImg('stDisc0'), snap(dx), snap(cy - ST_DISC.h / 2), { tint });
  gxImg(titleImg('stGiant'), snap(cx - R0), snap(cy - R0), { tint });
  const n = Math.floor(t / 0.9),
    p = t / 0.9 - n;
  if (hash(n, 61) > 0.35 && p < 0.3) {
    const a = 2 + hash(n, 62) * 1.6, // linke, dunkle Seite
      r = R0 * (0.45 + hash(n, 63) * 0.35);
    stGlow(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 16, '#b8a0ff', (1 - p / 0.3) * 0.7);
  }
  gxImg(titleImg('stDisc1'), snap(dx), snap(cy), { tint });
}

/** Gesteinsbrocken im Vorder- oder Hintergrund: n Stück ziehen mit Tempo v vorbei, near = groß und dunkel. */
function storyRocks(t, n, v, seed, near) {
  for (let j = 0; j < n; j++) {
    const art = vistaArt('titleShard' + (near ? j % 2 : 2 + (j % 3))),
      speed = v * (0.7 + hash(j, seed) * 0.6),
      span = LW + 120,
      x = ((((hash(j, seed + 1) * span + speed * t) % span) + span) % span) - 60,
      y = 30 + hash(j, seed + 2) * 215 + Math.sin(t * 0.4 + j) * 2;
    gxImg(art.img, snap(x), snap(y), { tint: near ? '#4a4450' : '#8a7c88' });
  }
}

/** Punkt auf dem Ring der Station (Winkel w), für Fenster; x/y = linke obere Ecke, k = Größe. */
function stationRingPt(x, y, w, k = 1) {
  return [
    x + (ST_STATION_W / 2 + Math.cos(w) * ST_RING.rx * (ST_STATION_W / 2)) * k,
    y + (ST_STATION_H / 2 + Math.sin(w) * ST_RING.ry * (ST_STATION_H / 2)) * k
  ];
}

/**
 * Station Kerberos mit Lichtern: Fenster am Ring (lit 0..1 = Anteil der brennenden Fenster), Positionslichter
 * an den Sonnensegeln (rot/grün) und ein Blitzlicht an der Antenne. k = Größe, tint = Einfärbung.
 */
function storyStation(x, y, t, lit, k = 1, tint) {
  const w = ST_STATION_W * k,
    h = ST_STATION_H * k;
  gxImg(titleImg('stStation'), snap(x), snap(y), { w, h, tint });
  // Fenster: Punkte am Ring und Reihen am Turm, gehen der Reihe nach an
  for (let j = 0; j < 44; j++) {
    if (j / 44 >= lit) continue;
    const [wx, wy] = stationRingPt(x, y, (j / 44) * TAU + 0.2, k),
      fl = 0.75 + 0.25 * Math.sin(t * 3 + j * 1.7);
    gxRect(snap(wx), snap(wy), hash(j, 4) > 0.6 ? 2 : 1, 1, hash(j, 7) > 0.85 ? '#9cf0ff' : '#ffd98a', fl, true);
  }
  for (let j = 0; j < 36; j++) {
    if (hash(j, 12) > lit * 0.75) continue;
    gxRect(snap(x + w / 2 + ((j % 4) - 1.5) * 4 * k), snap(y + h / 2 + (Math.floor(j / 4) * 6 - 28) * k), 1, 1, '#ffd98a', 0.8, true);
  }
  if (lit > 0.05) {
    // Positionslichter blinken abwechselnd, Antenne blitzt kurz
    const blink = Math.sin(t * 4) > 0;
    gxRect(x + 2 * k, y + h / 2 - 31 * k, 2, 2, '#ff3b30', blink ? 1 : 0.2, true);
    gxRect(x + w - 4 * k, y + h / 2 - 31 * k, 2, 2, '#5dff7a', blink ? 0.2 : 1, true);
    const strobe = t % 1.6 < 0.12 ? 1 : 0;
    gxRect(x + w / 2 + 3 * k - 1, y + 1, 2, 2, '#ffffff', strobe, true);
    if (strobe) stGlow(x + w / 2 + 3 * k, y + 2, 10, '#ffffff', 0.6);
    stGlow(x + w / 2, y + h / 2, 40 * k, '#ffd98a', 0.12 * lit);
  }
}

/** Funkwellen von der Antennenspitze (ax, ay): Ringe wachsen und verblassen; strength 0..1, col Farbe. */
function storyRadio(ax, ay, t, strength, col, from = 0) {
  for (let n = 0; n < 4; n++) {
    const age = (t - from - n * 1.1) % 4.4;
    if (t - from - n * 1.1 < 0 || age > 2.6) continue;
    const r = 4 + age * 24;
    gxRing(ax, ay, r, r * 0.55, col, (1 - age / 2.6) * 0.8 * strength);
  }
}

/**
 * Adern des Schwarms über der Station: Ranken wachsen vom Andockring aus über den Rumpf.
 * grow 0..1 = wie weit sie gewachsen sind, col Farbe, cx/cy Ursprung, k Größe der Station.
 */
function storyVeins(cx, cy, grow, k, col, t) {
  if (grow <= 0) return;
  for (let j = 0; j < 11; j++) {
    // Feste Richtung und Länge je Ranke, leicht geschwungen
    const ang = -Math.PI / 2 + (hash(j, 71) - 0.5) * 3.4,
      len = (30 + hash(j, 83) * 40) * k,
      bend = (hash(j, 97) - 0.5) * 1.4,
      steps = Math.ceil(16 * grow);
    let px = cx,
      py = cy;
    for (let s = 1; s <= steps; s++) {
      const u = s / 16,
        a = ang + bend * u,
        nx = cx + Math.cos(a) * len * u,
        ny = cy + Math.sin(a) * len * u * 0.7;
      gxLine(px, py, nx, ny, u < 0.5 ? 2 : 1, col, 0.9);
      px = nx;
      py = ny;
    }
    // Leuchtknoten an der Spitze pulsieren
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + j);
    gxRect(snap(px - 1), snap(py - 1), 2, 2, '#c6ff5e', grow * pulse, true);
  }
}

/* ---------- Zeichnen: die Bilder ---------- */

/** Zeichenfunktion je Szene: (t = Sekunden im Bild, len = Dauer des Bilds). */
const STORY_SCENES = {
  /** 1 · Kerberos-System: Gasriese mit Ring, davor die Station, Erzschlepper pendeln durch ein Trümmerfeld. */
  system(t) {
    storySky(t, '#c8b8d8', -3);
    const cx = 348 - t * 1.4;
    storyGiant(cx, 128, t);
    stGlow(cx + 60, 70, 120, '#ff9a5a', 0.16);
    storyRocks(t, 9, -5, 31, false);
    storyStation(28 + t * 2, 76 + Math.sin(t * 0.5), t, 1);
    // Drei Erzschlepper: Lichtpunkte mit Schweif zwischen Station und Ring
    for (let j = 0; j < 3; j++) {
      const u = (t * (0.07 + j * 0.02) + j * 0.37) % 1,
        dir = j % 2 ? -1 : 1,
        q = dir > 0 ? u : 1 - u,
        sx = 150 + q * 210,
        sy = 168 + j * 11 - Math.sin(u * Math.PI) * (22 + j * 8);
      gxLine(sx, sy, sx - dir * 12, sy + dir * 1.5, 1, '#ffb02e', 0.4, true);
      gxRect(snap(sx) - 1, snap(sy) - 1, 3, 1.5, '#8a99b0');
      gxRect(snap(sx), snap(sy), 1, 1, '#ffd98a', 1, true);
      stGlow(sx, sy, 8, '#ffb02e', 0.6);
    }
    storyRocks(t, 3, -15, 47, true);
  },

  /** 2 · Der Erzfrachter zieht vorbei; in der Luke pulsiert grünes Licht, zwei Augen gehen auf, Sporen rieseln heraus. */
  freighter(t) {
    storySky(t, '#a8b4c8', -14, 0, 0.2);
    storyRocks(t, 10, -14, 61, false);
    const fx = snap(46 + t * 7),
      fy = snap(92 + Math.sin(t * 0.8) * 2);
    // Triebwerksflammen am Heck, flackernd, mit weißem Kern
    for (const ey of ST_FREIGHTER_ENG) {
      const fl = 30 + Math.sin(t * 20 + ey) * 4 + Math.sin(t * 37 + ey) * 3;
      gxGradRect('h', fx + 3 - fl, fy + ey - 4, fl, 8, [[0, '#ff6a1400'], [1, '#ff9a3a']], 0.7, true);
      gxGradRect('h', fx + 3 - fl * 0.5, fy + ey - 1.5, fl * 0.5, 3, [[0, '#ffffff00'], [1, '#fff4c8']], 0.9, true);
      stGlow(fx, fy + ey, 22, '#ff9a3a', 0.6);
    }
    gxImg(titleImg('stFreighter'), fx, fy);
    // Positionslichter an Brücke und Kran
    if (t % 1.4 < 0.7) {
      gxRect(fx + 254, fy + 3, 1.5, 1.5, '#ff3b30', 1, true);
      stGlow(fx + 255, fy + 4, 9, '#ff3b30', 0.7);
    }
    stGlow(fx + 258, fy + 20, 20, '#9cf0ff', 0.25);
    // Grünes Pulsieren in der Ladeluke, wird mit der Zeit stärker
    const k = clamp(t / 2.5, 0, 1),
      pulse = 0.5 + 0.5 * Math.sin(t * 3.2) ** 2,
      hx = fx + ST_HATCH.x,
      hy = fy + ST_HATCH.y;
    gxGradRect('v', hx, hy, ST_HATCH.w, ST_HATCH.h, [[0, '#9cff6a10'], [1, '#9cff6a']], k * (0.25 + 0.45 * pulse), true);
    stGlow(hx + ST_HATCH.w / 2, hy + ST_HATCH.h / 2, 38, '#9cff6a', k * pulse * 0.8);
    // Es schläft nicht lange: zwei Augen im Dunkel, erst ein Spalt, dann offen, mit Blinzeln
    const eye = clamp((t - 4) / 0.8, 0, 1) * (t % 3.1 < 0.14 ? 0 : 1);
    if (eye > 0)
      for (const s of [-1, 1]) {
        const ex = hx + ST_HATCH.w / 2 + s * 6,
          h = Math.max(0.5, snap(eye * 3));
        gxRect(ex - 2, hy + 6 - h / 2, 4, h, '#ff6a24');
        gxRect(ex - 0.5, hy + 6 - h / 2, 1, h, '#1a0303');
        stGlow(ex, hy + 6, 9, '#ff3b1e', eye * 0.9);
      }
    // Sporen rieseln aus der Luke und bleiben hinter dem Schiff zurück
    for (let j = 0; j < 34; j++) {
      const ph = (t * (0.25 + hash(j, 6) * 0.2) + j / 34) % 1,
        sx = hx + hash(j, 5) * ST_HATCH.w - ph * 90,
        sy = hy + ST_HATCH.h - 2 + ph * (24 + hash(j, 8) * 46) + Math.sin(ph * 8 + j) * 3,
        size = j % 5 ? 1 : 2;
      gxRect(snap(sx), snap(sy), size, size, j % 3 ? '#c6ff5e' : '#7ab83a', k * (1 - ph), true);
      if (size > 1) stGlow(sx + 1, sy + 1, 6, '#9cff6a', k * (1 - ph) * 0.6);
    }
    storyRocks(t, 3, -46, 83, true);
  },

  /** 3 · Das System verstummt: Der Befall überwuchert die Station, Fenster gehen aus, der Funk reißt ab, der Schwarm kommt. */
  fall(t) {
    storySky(t, '#c89aa0', -1);
    gxImg(titleImg('stGiant'), 300, 44, { tint: '#6a4450' });
    stGlow(420, 90, 110, '#c4301c', 0.16);
    const k = 1.35,
      sw = ST_STATION_W * k,
      sh = ST_STATION_H * k,
      x = 240 - sw / 2,
      y = 140 - sh / 2 + Math.sin(t * 0.4) * 1.5,
      grow = clamp((t - 0.4) / 4.5, 0, 1);
    storyStation(x, y, t, clamp(1 - t / 3.2, 0, 1), k, '#a8a0a8');
    // Befall wächst von der Andockbucht aus nach oben: vom Bild wird immer mehr sichtbar, die Kante franst aus
    const sick = titleImg('stStationSick'),
      cols = 26,
      cw = sick.width / PXS / cols;
    for (let j = 0; j < cols; j++) {
      const rise = clamp(grow * 1.5 - Math.abs(j - cols / 2) * 0.03 - hash(j, 19) * 0.12, 0, 1),
        part = Math.round(rise * 20) / 20; // feste Stufen, damit nur wenige Ausschnitte entstehen
      if (part <= 0) continue;
      const h = ST_STATION_H * part;
      gxImg(sick, x + j * cw * k, y + (ST_STATION_H - h) * k, { frame: [j * cw, ST_STATION_H - h, cw, h], w: cw * k, h: h * k });
    }
    storyVeins(240, y + sh * 0.88, grow, 1.5, '#5a1a2a', t);
    // Eiterlichter glimmen auf, sobald der Befall sitzt
    for (let j = 0; j < 14; j++) {
      const a = clamp(grow * 2 - 0.6 - hash(j, 25), 0, 1) * (0.5 + 0.5 * Math.sin(t * 2.4 + j));
      stGlow(x + (0.12 + hash(j, 26) * 0.76) * sw, y + (0.25 + hash(j, 27) * 0.6) * sh, 11, j % 3 ? '#9cff6a' : '#ff5a3a', a * 0.7);
    }
    // Funk: Ringe werden schwächer und hören ganz auf
    storyRadio(240, y + 4, t, clamp(1 - t / 3.6, 0, 1), '#7fd8ff');
    // Roter Notschein, langsam pulsierend
    stGlow(240, 140, 150, '#ff3b30', 0.12 + 0.09 * Math.sin(t * 2));
    // Der Schwarm umkreist die Station: erst einzelne, dann Hunderte; nahe Tiere größer mit schlagenden Flügeln
    const n = Math.floor(clamp((t - 0.5) / 4, 0, 1) * 130);
    for (let j = 0; j < n; j++) {
      const a = t * (0.25 + hash(j, 3) * 0.5) + hash(j, 9) * TAU,
        r = 90 + hash(j, 13) * 130,
        bx = snap(240 + Math.cos(a) * r),
        by = snap(140 + Math.sin(a) * r * 0.42 + Math.sin(t * 3 + j) * 2),
        near = Math.sin(a) > 0.2 && j % 4 == 0;
      gxRect(bx, by, near ? 2 : 1, 1, near ? '#3a1420' : '#8a4650');
      if (!near) continue;
      const wing = Math.sin(t * 26 + j) > 0 ? -1 : 1;
      gxRect(bx - 1.5, by + wing * 0.5, 1.5, 0.5, '#a85060');
      gxRect(bx + 2, by + wing * 0.5, 1.5, 0.5, '#a85060');
      gxRect(bx + 0.5, by, 0.5, 0.5, '#ff5a3a');
    }
  },

  /** 4 · Hangar der Grenzwache: Lampen gehen nacheinander an, auf den Landefeldern stehen die zwei Abfangjäger. */
  hangar(t) {
    // Durch das Tor sieht man den Nebel und fern den befallenen Planeten glimmen
    gxImg(titleImg('titleSky'), 0, 0, { tint: '#b8a8c0' });
    gxCircle(274, 88, 14, '#6a1420'); // geschlossene Lider hinter dem Riss
    gxImg(titleImg('titlePlanet'), 252, 66, { w: 44, h: 44, tint: '#a08890' });
    stGlow(274, 88, 26, '#ff5a2a', 0.35 + 0.12 * Math.sin(t * 2));
    const lamps = [120, 240, 360].map((lx, j) => {
        const on = t - 0.5 - j * 0.5;
        return [lx, on < 0 ? 0 : on < 0.3 ? (Math.sin(on * 60) > 0 ? 1 : 0.2) : 1]; // kurzes Flackern beim Einschalten
      }),
      light = (lamps[0][1] + lamps[1][1] + lamps[2][1]) / 3,
      hall = titleImg('stHangar');
    gxImg(hall, 0, 0, { tint: '#303640' });
    gxImg(hall, 0, 0, { a: light });
    for (const [lx, a] of lamps) {
      gxRect(lx - 12, STORY_BAR_TOP + 1, 24, 3, '#eaf4ff', 0.25 + a * 0.75);
      if (a <= 0) continue;
      // Lichtkegel: Zeile für Zeile breiter und schwächer (weicher Trichter)
      for (let r = 0; r < 160; r += 2) {
        const half = 8 + r * 0.34;
        gxRect(lx - half, STORY_BAR_TOP + 4 + r, half * 2, 2, '#dcebff', a * 0.1 * (1 - r / 160), true);
      }
      stGlow(lx, STORY_BAR_TOP + 5, 34, '#dfeaff', a * 0.8);
    }
    // Die beiden Abfangjäger, dreifach so groß wie im Spiel, mit Schatten und langsam hochfahrenden Triebwerken
    ST_PADS.forEach(([sx, sy], i) => {
      const s = titleShip(i, 3),
        glow = clamp((t - 2) / 1, 0, 1) * (0.6 + 0.4 * Math.sin(t * 6 + i)),
        col = i ? '#ffb02e' : '#38e8ff';
      gxImg(s.sh, sx - s.w / 2 + 5, sy - s.h / 2 + 8, { a: 0.9 });
      gxImg(s.img, sx - s.w / 2, sy - s.h / 2, { tint: shade('#ffffff', -0.55 * (1 - light)) });
      for (const ex of shipEngines(i).xs) {
        gxRect(snap(sx + (ex + 0.5) * 3) - 1.5, sy + 25, 3, 2, col, glow, true);
        stGlow(sx + (ex + 0.5) * 3, sy + 27, 15, col, glow * 0.8);
      }
      // Landefeld blinkt in der Pilotenfarbe
      stGlow(sx, sy + 26, 46, col, 0.14 + glow * 0.12);
      // Dampf entweicht seitlich
      for (let j = 0; j < 10; j++) {
        const p = (t * 0.5 + j / 10 + i * 0.3) % 1,
          d = i ? 1 : -1;
        gxCircle(sx + d * (18 + p * 26), sy + 24 - p * 6 + Math.sin(j) * 2, 1.5 + p * 5, '#a8b8c8', 0.12 * Math.sin(p * Math.PI) * clamp(t - 1.5, 0, 1));
      }
    });
    // Funken eines Schweißers am linken Laufsteg
    const w = Math.floor(t / 1.7);
    if (t - w * 1.7 < 0.7) {
      stGlow(62, 108, 20, '#9cd8ff', 0.4 + 0.6 * hash(Math.floor(t * 30), 1));
      for (let j = 0; j < 10; j++) {
        const p = (t * 1.6 + j / 10) % 1;
        gxRect(snap(62 + (hash(j, w) - 0.5) * 34 * p), snap(108 + p * p * 44 - p * 8), 1, 1, j % 2 ? '#ffd98a' : '#ffffff', 1 - p, true);
      }
    }
  },

  /** 5 · Start: Die Kamera folgt den Schiffen durchs Hangartor; voraus wächst der Planet, sein Auge öffnet sich, Blitz. */
  launch(t, len) {
    const u = clamp(t / len, 0, 1),
      cx = 240,
      cy = 104,
      open = terSmooth(clamp((t - len * 0.52) / 1.1, 0, 1)), // Auge geht auf
      k = 0.22 + u * u * 0.86; // Größe des Planeten
    gxImg(titleImg('titleSky'), 0, 0, { tint: '#c8b0b8' });
    // Sterne stürzen vom Planeten weg nach außen, immer schneller
    for (let j = 0; j < 110; j++) {
      const p = (hash(j, 5) + t * (0.1 + u * 0.55) * (0.5 + hash(j, 6))) % 1,
        a = hash(j, 7) * TAU,
        r0 = 20 + p * p * 300,
        r1 = r0 + 2 + p * u * 46;
      gxLine(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, 1, '#cfe6ff', p * 0.8, true);
    }
    gxGroup({ x: cx, y: cy, scale: k });
    drawTitlePlanet(0, 0, open * 0.95, Math.sin(t * 0.9) * 0.25 * (1 - open), 0.6 * open, t, 0); // Lichter unten selbst, Gruppen skalieren sie nicht
    gxEndGroup();
    stGlow(cx, cy, 130 * k, '#c4301c', 0.25 + 0.1 * Math.sin(t * 3));
    stGlow(cx, cy, 60 * k, '#ff7a24', open * 0.8);
    stGlow(cx + 66 * k, cy - 66 * k, 70 * k, '#ff9a6a', 0.25);

    // Die Schiffe geben Schub und werden zum Planeten hin kleiner; kurz bevor das Auge aufgeht, schwanken sie
    [-1, 1].forEach((d, i) => {
      const q = clamp((t - 0.3) / (len - 0.8), 0, 1),
        z = 1 - terSmooth(q) * 0.72,
        [px, py] = ST_PADS[i],
        x = px + (cx + d * 16 - px) * terSmooth(q) + Math.sin(t * 1.4 + i * 2) * 4 * q,
        y = py + (176 - py) * q - Math.sin(q * Math.PI) * 14,
        s = titleShip(i, 3),
        col = shipPaint(i).acc || (i ? '#ffb02e' : '#38e8ff'),
        fl = (14 + Math.sin(t * 40 + i) * 3) * clamp(t * 2, 0, 1) * (1 + u) * z;
      for (const ex of shipEngines(i).xs) {
        const fx = x + (ex + 0.5) * 3 * z,
          fy = y + 23 * z;
        gxGradRect('v', fx - 2 * z, fy, 4 * z, fl * 1.6, [[0, col], [1, col + '00']], 1, true);
        gxGradRect('v', fx - z, fy, 2 * z, fl, [[0, '#ffffff'], [1, '#ffffff00']], 1, true);
        stGlow(fx, fy + 4, 26 * z, col, 0.8);
      }
      gxImg(s.img, x - (s.w * z) / 2, y - (s.h * z) / 2, { w: s.w * z, h: s.h * z, tint: shipPaint(i).tint });
    });

    // Hangar gleitet vorbei: wächst um das Tor herum aus dem Bild und verblasst
    const out = clamp((t - 0.2) / 1.7, 0, 1),
      zoom = 1 + out * out * 3.2;
    if (out < 1) {
      gxGroup({ x: 240, y: 112, px: 240, py: 112, scale: zoom, a: 1 - clamp((out - 0.75) * 4, 0, 1) });
      gxImg(titleImg('stHangar'), 0, 0);
      gxEndGroup();
    }
    // Heller Blitz zum Schluss, dann beginnt der Lauf
    const flash = clamp((t - (len - 1)) / 0.6, 0, 1);
    if (flash > 0) gxRect(0, 0, LW, LH, '#ffffff', flash * 0.8, true);
  },

  /** E1 · Das Schwarmherz zerbricht: Glutrisse fressen sich durchs Fleisch, der Herzschlag stolpert, die Höhle bricht ein. */
  heartdeath(t, len) {
    const end = clamp((t - (len - 2.4)) / 2, 0, 1),
      hurt = clamp((t - 0.6) / (len - 2.6), 0, 1), // wie weit die Risse schon sind
      period = 0.8 + t * 0.12, // der Takt wird immer langsamer
      beat = Math.max(0, Math.sin(((t % period) / period) * Math.PI)) ** 6,
      quake = hurt * 1.2,
      qx = snap(Math.sin(t * 31) * quake * 0.6),
      s = SP.heartBig,
      k = 1 + beat * 0.05 * (1 - end),
      w = s.w * k,
      h = s.h * k,
      x = 240 - w / 2 + qx,
      y = 140 - h / 2;
    gxImg(titleImg('stCavern'), qx * 0.5, 0, { tint: shade('#ffffff', -0.2 - 0.3 * hurt) });
    stGlow(240, 140, 150, '#ff3b6b', 0.1 + beat * 0.16 * (1 - hurt));
    // Lichtstrahlen brechen aus den Rissen, sobald sie das Herz durchziehen
    for (let j = 0; j < 9; j++) {
      const on = clamp(hurt * 9 - j, 0, 1);
      if (on <= 0) continue;
      const ray = gxImg(END_RAY, 240 + (hash(j, 51) - 0.5) * 120, 140 + (hash(j, 52) - 0.5) * 60, { w: 230, h: 18 + hash(j, 53) * 22, a: on * (0.2 + 0.1 * Math.sin(t * 7 + j)), add: true });
      ray.anchor.set(0, 0.5);
      ray.rotation = (j / 9) * TAU + hash(j, 54) * 0.5 + t * 0.03;
    }
    gxImg(s.img, x, y, { w, h, tint: shade('#ffffff', -0.45 * hurt) });
    gxImg(s.wh, x, y, { w, h, a: beat * 0.1 + end * 0.7 });
    // Erst reißen wenige große Sprünge auf, dann ein feines Netz
    const glim = 0.75 + 0.25 * Math.sin(t * 11);
    gxImg(titleImg('stHeartCrack0'), x, y, { w, h, a: clamp(hurt * 2.4, 0, 1) * glim, add: true });
    gxImg(titleImg('stHeartCrack1'), x, y, { w, h, a: clamp(hurt * 2 - 0.8, 0, 1) * glim, add: true });
    stGlow(240, 140, 90, '#ff7a24', hurt * (0.25 + beat * 0.3));
    // Explosionen an festen Stellen des Herzens, dazu Fleischfetzen in hohem Bogen
    for (let j = 0; j < 14; j++) {
      const at = 0.6 + j * ((len - 3) / 14),
        age = t - at;
      if (age < 0 || age > 1.6) continue;
      const ex = 240 + (hash(j, 41) - 0.5) * 180,
        ey = 140 + (hash(j, 43) - 0.5) * 90;
      if (age < 0.7) {
        const f = SP.expl[Math.min(6, Math.floor((age / 0.7) * 7))],
          size = 30 + hash(j, 44) * 26;
        gxImg(f.img || f, ex - size / 2, ey - size / 2, { w: size, h: size });
        stGlow(ex, ey, 34, '#ff9a3a', 1 - age / 0.7);
      }
      for (let q = 0; q < 12; q++) {
        const a = hash(j, q + 60) * TAU,
          v = 26 + hash(q, j + 60) * 50,
          size = 1 + Math.floor(hash(q, j) * 3);
        gxRect(snap(ex + Math.cos(a) * v * age), snap(ey + Math.sin(a) * v * age + 40 * age * age), size, size, q % 3 ? '#7a1a30' : '#ec7c84', 1 - age / 1.6);
      }
    }
    // Brocken lösen sich von der Decke, Staub rieselt
    for (let j = 0; j < 16; j++) {
      const p = t * (0.3 + hash(j, 71) * 0.25) - hash(j, 72) * 1.6;
      if (p < 0) continue;
      const f = p % 1,
        art = vistaArt('titleShard' + (2 + (j % 3)));
      gxImg(art.img, snap(hash(j, 73) * 460), snap(10 + f * f * 270), { tint: '#8a5a60', a: hurt > 0.15 ? 1 : 0 });
    }
    // Wolf und Rabe weichen zurück, das Licht des sterbenden Herzens auf dem Rumpf
    for (const i of [0, 1]) {
      const col = shipPaint(i).acc || (i ? '#ffb02e' : '#38e8ff');
      drawTitleShip(i, (i ? 300 : 180) + Math.sin(t * 0.9 + i * 2) * 4 + (i ? 1 : -1) * hurt * 26, 228 + Math.sin(t * 1.3 + i) * 2 + hurt * 6, 1.5, t, storyA);
      stGlow(i ? 300 : 180, 214, 22, col, 0.12);
    }
    if (end > 0) {
      gxRect(0, 0, LW, LH, '#ffffff', end * 0.9, true);
      gxRing(240, 140, 20 + end * 260, (20 + end * 260) * 0.6, '#ffffff', 1 - end);
    }
  },

  /** E2 · Die Nester welken: Ranken werden grau und bröckeln ab, der Schwarm fällt leblos, die Fenster gehen wieder an. */
  wither(t) {
    storySky(t, '#a8b8d0', -2);
    storyGiant(24, 150, t);
    storyRocks(t, 8, -4, 131, false);
    const k = 1.25,
      cx = 296,
      sw = ST_STATION_W * k,
      sh = ST_STATION_H * k,
      x = cx - sw / 2,
      y = 142 - sh / 2 + Math.sin(t * 0.4) * 1.5,
      lit = clamp((t - 1) / 3, 0, 1);
    storyStation(x, y, t, lit, k);
    // Der Befall vergilbt, dann zerfällt er spaltenweise von oben nach unten (Gegenstück zu Szene 3)
    const sick = titleImg('stStationSick'),
      cols = 26,
      cw = sick.width / PXS / cols,
      dry = clamp(t / 1.6, 0, 1);
    for (let j = 0; j < cols; j++) {
      const rest = clamp(1.25 - (t - 1) / 3.4 - hash(j, 19) * 0.25, 0, 1),
        part = Math.round(rest * 20) / 20; // feste Stufen, damit nur wenige Ausschnitte entstehen
      if (part <= 0) continue;
      const h = ST_STATION_H * part,
        top = ST_STATION_H - h;
      gxImg(sick, x + j * cw * k, y + top * k, { frame: [j * cw, top, cw, h], w: cw * k, h: h * k, tint: dry < 0.5 ? '#a8a8a0' : '#7a9a90' });
      // An der Bruchkante rieselt Asche
      if (part < 1)
        for (let q = 0; q < 2; q++) {
          const p = (t * 0.7 + hash(j, q + 5)) % 1;
          gxRect(snap(x + (j + hash(q, j)) * cw * k + p * 6), snap(y + top * k + p * 36), 1, 1, q ? '#6a5a48' : '#a8967a', 1 - p);
        }
    }
    // Schwarmtiere trudeln leblos davon
    for (let j = 0; j < 60; j++) {
      const a = hash(j, 9) * TAU,
        r = 70 + hash(j, 13) * 120 + t * 5,
        bx = cx + Math.cos(a) * r,
        by = 142 + Math.sin(a) * r * 0.45 + t * (3 + hash(j, 3) * 7),
        spin = Math.sin(t * 2 + j) > 0;
      gxRect(snap(bx), snap(by), spin ? 2 : 1, spin ? 1 : 2, '#4a3c38', clamp(1.2 - t / 8, 0, 1));
    }
    // Reparaturtrupps: Schweißfunken am Ring
    for (let j = 0; j < 4; j++) {
      const on = t - 2.6 - j * 0.6;
      if (on < 0 || (on * 0.9 + j) % 1 > 0.6) continue;
      const [wx, wy] = stationRingPt(x, y, 0.5 + j * 1.5, k);
      stGlow(wx, wy, 13, '#9cd8ff', 0.4 + 0.6 * hash(Math.floor(t * 30), j));
      for (let q = 0; q < 6; q++) {
        const p = (t * 1.7 + q / 6) % 1;
        gxRect(snap(wx + (hash(q, j) - 0.5) * 20 * p), snap(wy + p * p * 20), 1, 1, q % 2 ? '#ffd98a' : '#ffffff', 1 - p, true);
      }
    }
    // Zwei Versorger setzen zum Andocken an
    for (const j of [0, 1]) {
      const u = terSmooth(clamp((t - 2 - j * 0.8) / 5, 0, 1)),
        px = 500 + j * 40 - u * (150 - j * 20),
        py = 212 - j * 22 - u * 12;
      if (u <= 0) continue;
      const fr = vistaArt('stFreighter');
      gxImg(fr.img, snap(px), snap(py), { w: fr.w * 0.22, h: fr.h * 0.22, flip: true });
      stGlow(px + fr.w * 0.22, py + 12, 9, '#ff9a3a', 0.8 * (1 - u));
      if (t % 1.2 < 0.5) stGlow(px + 12, py + 2, 6, '#ff3b30', 0.8);
    }
    storyRadio(cx + 4, y + 5, t, clamp((t - 2.2) / 1, 0, 1), '#7fd8ff', 2.2);
    storyRocks(t, 2, -12, 147, true);
  },

  /** E3 · Heimflug: Hinter dem Horizont des Gasriesen geht die Sonne auf, die zwei Schiffe fliegen ihr entgegen. */
  home(t) {
    const rise = terSmooth(clamp(t / 9, 0, 1)),
      hy = 172, // Oberkante des Horizontbilds
      sx = ST_HORIZON.sun,
      sy = hy + 34 - rise * 58;
    gxImg(titleImg('titleSky'), 0, 0, { tint: shade('#ffd8c8', -0.3) });
    storyStars(t, 0, 2, 0, 1 - rise * 0.6);
    // Morgenrot, Strahlen und Sonnenscheibe
    gxRadial(sx, sy, 260, [[0, 'rgba(255,200,120,0.5)'], [0.25, 'rgba(255,140,70,0.28)'], [0.6, 'rgba(170,50,50,0.16)'], [1, 'rgba(90,20,60,0)']], 0.35 + rise * 0.65, true);
    for (let k = 0; k < 9; k++) {
      const ray = gxImg(END_RAY, sx, sy, { w: 260 + (k % 3) * 60, h: 20 + (k % 4) * 10, a: (0.16 + 0.06 * Math.sin(t * 0.8 + k * 2)) * rise, add: true });
      ray.anchor.set(0, 0.5);
      ray.rotation = Math.PI + (k / 8) * Math.PI + Math.sin(t * 0.1) * 0.05;
    }
    gxImg(titleImg('stSun'), snap(sx - 48), snap(sy - 48), { tint: '#ffd890' });
    stGlow(sx, sy, 90, '#ffb860', 0.12 + rise * 0.14);
    // Station Kerberos in der Ferne, alle Lichter brennen
    storyStation(44, 62 + Math.sin(t * 0.4), t, 1, 0.5, '#c8a8a0');
    // Der Gasriese als gewaltiger Horizont, sein Rand gleißt
    gxImg(titleImg('stHorizon'), 0, hy);
    for (let j = -60; j <= 60; j++) {
      const x = sx + j * 2.4,
        limb = ST_HORIZON.top + ST_HORIZON.r - Math.sqrt(ST_HORIZON.r ** 2 - (x - 240) ** 2);
      gxRect(snap(x), snap(hy + limb) - 0.5, 2.5, 1, '#fff4c8', (1 - Math.abs(j) / 61) ** 2 * rise, true);
    }
    stGlow(sx, hy + 14, 120, '#ffb060', 0.12 + rise * 0.14);
    // Letzte tote Nester treiben als schwarze Schatten vorbei
    storyRocks(t, 3, -9, 163, true);
    // Die Schiffe ziehen in weitem Bogen zur Sonne, mit Lichtspur
    for (const i of [1, 0]) {
      const at = q => {
          const u = clamp(q / 11, 0, 1);
          return [(i ? 246 : 176) + u * u * (i ? 26 : 62), 232 - u * (i ? 118 : 112) - Math.sin(u * Math.PI) * 10, 1 - u * 0.78];
        },
        [x, y, z] = at(t),
        s = titleShip(i, 3),
        paint = shipPaint(i),
        col = paint.acc || (i ? '#ffb02e' : '#38e8ff');
      for (let j = 1; j < 22; j++) {
        const [x0, y0, z0] = at(t - j * 0.09),
          [x1, y1] = at(t - (j - 1) * 0.09);
        gxLine(x0, y0 + 24 * z0, x1, y1 + 24 * z0, 2.4 * z0, col, 0.5 * (1 - j / 22), true);
      }
      for (const ex of shipEngines(i).xs) {
        const fx = x + (ex + 0.5) * 3 * z,
          fy = y + 23 * z,
          fl = (16 + Math.sin(t * 40 + i) * 3) * z;
        gxGradRect('v', fx - 2 * z, fy, 4 * z, fl * 1.5, [[0, col], [1, col + '00']], 1, true);
        gxGradRect('v', fx - z, fy, 2 * z, fl, [[0, '#ffffff'], [1, '#ffffff00']], 1, true);
        stGlow(fx, fy + 3, 22 * z, col, 0.7);
      }
      gxImg(s.img, x - (s.w * z) / 2, y - (s.h * z) / 2, { w: s.w * z, h: s.h * z, tint: paint.tint });
      gxImg(s.wh, x - (s.w * z) / 2, y - (s.h * z) / 2, { w: s.w * z, h: s.h * z, tint: '#ffb060', a: 0.16 * rise, add: true }); // Morgenlicht auf dem Rumpf
    }
  },

  /** E4 · Der Twist: Die letzte Spore treibt durchs dunkle All, etwas regt sich darin. Zum "ENDE?" öffnet sich ein Auge. */
  spore(t) {
    const wake = STORY_TEXT_AT + tr(STORY_TWIST[1].text).length / STORY_CPS + 0.8, // zugleich mit dem Schriftzug
      open = terSmooth(clamp((t - wake) / 0.9, 0, 1)) * (t - wake > 1.8 && (t - wake) % 2.7 < 0.14 ? 0.05 : 1),
      cx = 214 + t * 1.6,
      cy = 116 + Math.sin(t * 0.7) * 4,
      k = 0.62 + t * 0.028, // treibt langsam auf uns zu
      period = 2, // im Takt des Herzschlags im Stück 'epilogEnd' (60 BPM, zwei Schläge je Takt)
      ph = (t % period) / period,
      pulse = Math.max(0, 1 - ph * 3),
      s = vistaArt('stSpore');
    gxImg(titleImg('titleSky'), snap(-t * 0.6), 0, { w: LW + 16, h: LH + 11, tint: '#6a7888' });
    storyStars(t, -1.5, 0, 0, 0.6);
    // Weit weg die Sonne des Systems, das sich gerettet glaubt
    gxImg(titleImg('stSun'), 404, 48, { w: 9, h: 9 });
    stGlow(408.5, 52.5, 16, '#ffd98a', 0.6);
    storyRocks(t, 7, -4, 177, false);
    // Schleimfäden und Keime ziehen hinterher
    for (let j = 0; j < 30; j++) {
      const p = (t * (0.06 + hash(j, 81) * 0.06) + j / 30) % 1,
        gx = cx - 20 - p * 190,
        gy = cy + (hash(j, 82) - 0.5) * (30 + p * 60) + Math.sin(t + j) * 3,
        size = j % 4 ? 1 : 2;
      gxRect(snap(gx), snap(gy), size, size, j % 3 ? '#5f963a' : '#c6ff5e', (1 - p) * 0.8, true);
      if (size > 1) stGlow(gx + 1, gy + 1, 6, '#9cff6a', (1 - p) * 0.4);
    }
    stGlow(cx, cy, 50 + pulse * 40, '#9cff6a', 0.08 + pulse * 0.2);
    gxGroup({ x: cx, y: cy, px: s.w / 2, py: s.h / 2, rot: t * 0.12, scale: k * (1 + pulse * 0.03) });
    gxImg(s.img, 0, 0);
    gxImg(s.wh, 0, 0, { tint: '#9cff6a', a: pulse * 0.22, add: true });
    gxEndGroup();
    // Das Auge: erst nur ein Schatten, der sich unter der Haut windet, dann ein Spalt, dann weit offen
    const ew = 40 * k,
      eh = 26 * k * Math.max(0.06, open),
      lx = Math.sin(t * 0.9) * 2 * (1 - open);
    if (open > 0) {
      gxImg(titleImg('stSporeEye'), cx - ew / 2 + lx, cy - eh / 2, { w: ew, h: eh });
      stGlow(cx, cy, 30, '#ff7a24', open * 0.22);
    } else {
      const stir = clamp((t - 1.5) / 3, 0, 1);
      gxCircle(cx + lx * 3, cy + Math.cos(t * 1.3) * 3, 7 * k, '#0a1c13', 0.55 * stir);
      gxCircle(cx + lx * 3 + 6 * k, cy + Math.cos(t * 1.3) * 3 + 6 * k, 4 * k, '#0a1c13', 0.5 * stir);
    }
  }
};

/* ---------- Zeichnen: Rahmen, Text, Bedienung ---------- */

/**
 * Was gerade zu sehen ist: { k, i, t }. Beim Gastgeber direkt STORY; beim Gast aus G.sto, mit eigener,
 * fortlaufender Uhr, damit die Bewegung trotz ~30 gerundeter Snapshots pro Sekunde flüssig bleibt.
 */
function storyView() {
  let s = STORY;
  if (NET && NET.role == 'guest') {
    if (!G || !G.sto) return null;
    s = G.sto;
  }
  if (!s.k || !STORY_SETS[s.k]) return null;
  const key = s.k + s.i;
  // Neues Bild oder großer Sprung (Text vorgespult): Uhr neu ansetzen
  if (STORY.vk != key || Math.abs(tt - STORY.v0 - s.t) > 0.4) {
    STORY.vk = key;
    STORY.v0 = tt - s.t;
  }
  return { k: s.k, i: s.i, t: tt - STORY.v0 };
}

/**
 * Text unten im Kinobalken: erst nach dem ganzen Satz umbrechen (sonst springen Wörter beim Tippen in die
 * nächste Zeile), dann Zeichen für Zeichen zeigen, mit blinkendem Block als Schreibmarke und Tippgeräusch.
 */
function storyDrawText(p, t, a, key) {
  const full = storyText(p),
    n = clamp(Math.floor((t - STORY_TEXT_AT) * STORY_CPS), 0, full.length);
  // Tippgeräusch: bei jedem neuen sichtbaren Zeichen (Leerzeichen bleiben still), nur hier am Rechner
  if (STORY.tk != key) {
    STORY.tk = key;
    STORY.typed = 0;
  }
  if (n > STORY.typed) {
    if (n - STORY.typed < 4 && full[n - 1] != ' ') sfx('type', 0, true);
    STORY.typed = n;
  }
  const size = 22,
    lineH = 30,
    x0 = 72;
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  const lines = credWrapLines(full, W - x0 * 2);
  let left = n,
    y = (LH - STORY_BAR_BOT) * 2 + 40,
    cx = x0,
    cy = y;
  ctx.globalAlpha = a;
  ctx.fillStyle = '#e8f1f4';
  for (const line of lines) {
    if (left <= 0) break;
    const part = line.slice(0, left);
    ctx.fillText(part, x0, y);
    cx = x0 + ctx.measureText(part).width + 3;
    cy = y;
    left -= line.length + 1; // +1 für das Leerzeichen, an dem umgebrochen wurde
    y += lineH;
  }
  // Schreibmarke: grüner Block, blinkt nach dem Tippen weiter
  if (n < full.length || Math.sin(tt * 6) > 0) {
    ctx.fillStyle = '#c6ff5e';
    ctx.fillRect(cx, cy - 17, 10, 20);
  }
  ctx.globalAlpha = 1;
}

/** Zeichnet das aktuelle Bild mit Kinobalken, Text, Namen der Piloten, "ENDE?" und Bedienhilfe. */
function drawStory() {
  gxRect(0, 0, LW, LH, '#000');
  const v = storyView();
  if (!v) return;
  const set = STORY_SETS[v.k],
    p = set.panels[Math.min(v.i, set.panels.length - 1)],
    len = storyLen(p, v.k, v.i),
    t = v.t;
  // Stille Pause: nur Schwarz (Klick blättert trotzdem weiter)
  if (p.gap) {
    hot(0, 0, W, H, { click: () => storySend('next') });
    return;
  }
  // Bild ein- und ausblenden
  storyA = Math.min(clamp(t / STORY_FADE, 0, 1), clamp((len - t) / STORY_FADE, 0, 1));
  gxGroup({ a: storyA });
  STORY_SCENES[p.scene](t, len);
  gxEndGroup();
  // Kinobalken über allem
  gxRect(0, 0, LW, STORY_BAR_TOP, '#000');
  gxRect(0, LH - STORY_BAR_BOT, LW, STORY_BAR_BOT, '#000');

  // Namen unter den Schiffen im Hangar
  if (p.scene == 'hangar') {
    ctx.globalAlpha = storyA * fadeIn(t, 2.2, 0.8);
    txt('WOLF', ST_PADS[0][0] * 2, 470, 12, '#38e8ff');
    txt('RABE', ST_PADS[1][0] * 2, 470, 12, '#ffb02e');
    ctx.globalAlpha = 1;
  }
  storyDrawText(p, t, storyA, v.k + v.i);
  // Der Twist: groß "ENDE?" mitten im Bild, das Fragezeichen flackert grün
  if (p.end) {
    const e = fadeIn(t, storyTextEnd(p) + 0.8, 1.2) * storyA;
    if (e > 0) {
      ctx.globalAlpha = e;
      txt('ENDE?', W / 2, 430, 40, Math.sin(tt * 9) > 0.7 ? '#c6ff5e' : '#e8f1f4');
      ctx.globalAlpha = 1;
    }
  }
  // Oben: Bild x von y als Punkte links, Bedienhilfe rechts
  // Pausen zählen nicht als Bild
  let dot = 0;
  set.panels.forEach((q, j) => {
    if (q.gap) return;
    ctx.fillStyle = j == v.i ? '#c6ff5e' : j < v.i ? '#56647a' : '#1d2430';
    ctx.fillRect(24 + dot++ * 16, 20, 10, 10);
  });
  txt('Taste: weiter · Esc: überspringen', W - 24, 30, 12, '#56647a', 'right', 500);
  // Klick blättert weiter (beim Gast über den Gastgeber)
  hot(0, 0, W, H, { click: () => storySend('next') });
}

/* ---------- Extras ---------- */

/** Einträge im Extras-Menü (js/meta.js): Vorspann jederzeit, Epilog (mit Twist) erst nach dem ersten Sieg. */
const STORY_ITEMS = () => [
  { grp: 'Story', ic: 'screen', n: 'Vorspann', a: () => startStory('pro', 'title') },
  {
    grp: 'Story',
    ic: 'star',
    n: 'Epilog',
    val: () => (hasBadge('win') ? '' : '🔒'),
    a: () => {
      if (hasBadge('win')) return startStory('epi', 'twist');
      TM.msg = 'Gesperrt: ' + BADGE.win.d;
      sfx('no');
    }
  }
];
