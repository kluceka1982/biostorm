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
   Grafik der Station, des Gasriesen und des Frachters: js/storyart.js. */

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
  gxImg(SP.stStation.img, x, y, { w, h, tint });
  // Fenster: 16 Punkte am Ring, gehen der Reihe nach an
  for (let j = 0; j < 16; j++) {
    if (j / 16 >= lit) continue;
    const [wx, wy] = stationRingPt(x, y, (j / 16) * TAU + 0.2, k),
      fl = 0.75 + 0.25 * Math.sin(t * 3 + j * 1.7);
    gxRect(snap(wx), snap(wy), k > 1.3 ? 2 : 1, 1, '#ffd98a', fl, true);
  }
  if (lit > 0.05) {
    // Positionslichter blinken abwechselnd, Antenne blitzt kurz
    const blink = Math.sin(t * 4) > 0;
    gxRect(x + 3 * k, y + h / 2 - 1, 2, 2, '#ff3b30', blink ? 1 : 0.2, true);
    gxRect(x + w - 5 * k, y + h / 2 - 1, 2, 2, '#5dff7a', blink ? 0.2 : 1, true);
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
  /** 1 · Kerberos-System: Gasriese, davor die Station, die ruhig ihre Lichter blinken lässt. */
  system(t) {
    storyStars(t, -3, 0);
    const gx0 = 270 - t * 1.2;
    gxImg(SP.stGiant.img, gx0, 36);
    stGlow(gx0 + 100, 136, 130, '#ff9a5a', 0.14);
    storyStation(60 + t * 2, 104, t, 1);
    // Ein Erzschlepper pendelt als Lichtpunkt zwischen Station und Gasriese
    const u = (t * 0.08) % 1,
      sx = 190 + u * 120,
      sy = 140 + Math.sin(u * Math.PI) * -14;
    gxRect(snap(sx), snap(sy), 1, 1, '#ffb02e', 0.9, true);
    stGlow(sx, sy, 6, '#ffb02e', 0.5);
  },

  /** 2 · Der Erzfrachter zieht vorbei, in seiner Ladeluke pulsiert grünes Licht, Sporen rieseln heraus. */
  freighter(t) {
    storyStars(t, -16, 0, 0.25);
    gxImg(SP.stGiant.img, 360, 30, { w: 70, h: 70, a: 0.5 });
    const fx = 40 + t * 7,
      fy = 104 + Math.sin(t * 0.8) * 2;
    // Triebwerksflammen am Heck (zum Bildrand hin), flackernd
    for (const ey of [15, 24, 33]) {
      const fl = 6 + Math.sin(t * 20 + ey) * 2;
      gxLine(fx + 4, fy + ey, fx + 4 - fl, fy + ey, 2, '#ffb02e', 0.8, true);
      stGlow(fx + 2, fy + ey, 10, '#ff9a3a', 0.5);
    }
    gxImg(SP.stFreighter.sh, fx + 2, fy + 3);
    gxImg(SP.stFreighter.img, fx, fy);
    // Grünes Pulsieren in der Ladeluke, wird mit der Zeit stärker
    const k = clamp(t / 2.5, 0, 1),
      pulse = 0.5 + 0.5 * Math.sin(t * 3.2) ** 2,
      hx = fx + ST_HATCH.x,
      hy = fy + ST_HATCH.y;
    gxRect(hx + 1, hy + 1, ST_HATCH.w - 2, ST_HATCH.h - 2, '#9cff6a', k * (0.3 + 0.6 * pulse), true);
    stGlow(hx + ST_HATCH.w / 2, hy + ST_HATCH.h / 2, 26, '#9cff6a', k * pulse * 0.8);
    // Sporen rieseln aus der Luke und bleiben hinter dem Schiff zurück
    for (let j = 0; j < 10; j++) {
      const ph = (t * 0.5 + j / 10) % 1,
        sx = hx + hash(j, 5) * ST_HATCH.w - ph * 30,
        sy = hy + ST_HATCH.h + ph * 26 + Math.sin(ph * 6 + j) * 2;
      gxRect(snap(sx), snap(sy), 1, 1, '#c6ff5e', k * (1 - ph), true);
    }
  },

  /** 3 · Das System verstummt: Adern überwuchern die Station, Fenster gehen aus, der Funk wird schwächer und reißt ab. */
  fall(t) {
    storyStars(t, -1, 0, 0, 0.7);
    gxImg(SP.stGiant.img, 330, 70, { w: 160, h: 160, tint: '#8a6a7a', a: 0.7 });
    const k = 1.7 + t * 0.02,
      x = 240 - (ST_STATION_W * k) / 2,
      y = 140 - (ST_STATION_H * k) / 2;
    storyStation(x, y, t, clamp(1 - t / 3.2, 0, 1), k, '#a8b8a8');
    storyVeins(240, y + ST_STATION_H * k * 0.82, clamp((t - 0.4) / 4.5, 0, 1), k, '#5c8a3a', t);
    // Funk: Ringe werden schwächer und hören ganz auf
    storyRadio(240 + 3 * k, y + 2, t, clamp(1 - t / 3.6, 0, 1), '#7fd8ff');
    // Roter Notschein, langsam pulsierend
    stGlow(240, 140, 120, '#ff3b30', 0.1 + 0.08 * Math.sin(t * 2));
    // Der Schwarm umkreist die Station: dunkle Punkte, die immer mehr werden
    const n = Math.floor(clamp(t / 4, 0, 1) * 40);
    for (let j = 0; j < n; j++) {
      const a = t * (0.3 + hash(j, 3) * 0.5) + hash(j, 9) * TAU,
        r = 70 + hash(j, 13) * 50;
      gxRect(snap(240 + Math.cos(a) * r), snap(140 + Math.sin(a) * r * 0.45), 1, 1, '#9cbf8f', 0.8);
    }
  },

  /** 4 · Hangar der Grenzwache: Lampen gehen nacheinander an, darunter die zwei Abfangjäger. */
  hangar(t) {
    gxGradRect('v', 0, 0, LW, LH, [
      [0, '#06080c'],
      [1, '#121822']
    ]);
    // Rückwand: Plattenfugen und ein Tor mit Warnstreifen, durch dessen Spalt Sterne zu sehen sind
    for (let x = 0; x < LW; x += 40) gxRect(x, STORY_BAR_TOP, 1, 160, '#1d2430');
    gxRect(0, 70, LW, 2, '#252d3a');
    gxRect(180, 40, 120, 130, '#020306');
    for (let j = 0; j < 12; j++) gxRect(184 + j * 10, 172, 5, 4, j % 2 ? '#e8bf3a' : '#151004');
    for (const s of STORY_STARS.slice(0, 20)) gxRect(snap(184 + (s.x / LW) * 112), snap(44 + (s.y / LH) * 120), 1, 1, '#cfe6ff', s.b * 0.6);
    // Boden mit Fluchtlinien
    gxRect(0, 186, LW, 70, '#0e1219');
    for (let j = -6; j <= 6; j++) gxLine(240 + j * 14, 186, 240 + j * 80, 260, 1, '#1d2430');
    // Drei Deckenlampen schalten nacheinander ein (mit kurzem Flackern), Lichtkegel nach unten
    [120, 240, 360].forEach((lx, j) => {
      const on = t - 0.5 - j * 0.5,
        a = on < 0 ? 0 : on < 0.3 ? (Math.sin(on * 60) > 0 ? 1 : 0.2) : 1;
      gxRect(lx - 8, STORY_BAR_TOP + 2, 16, 2, '#c9d4e2', 0.3 + a * 0.7, true);
      if (a > 0) {
        // Lichtkegel: Zeile für Zeile breiter und schwächer (kein Kasten, sondern ein weicher Trichter)
        for (let r = 0; r < 160; r += 2) {
          const half = 6 + r * 0.32;
          gxRect(lx - half, STORY_BAR_TOP + 4 + r, half * 2, 2, '#dcebff', a * 0.16 * (1 - r / 160), true);
        }
        stGlow(lx, STORY_BAR_TOP + 6, 24, '#dfeaff', a * 0.7);
      }
    });
    // Die beiden Abfangjäger, dreifach vergrößert, mit Schatten und leise glimmenden Triebwerken
    [
      [170, 0],
      [256, 1]
    ].forEach(([sx, i]) => {
      const s = SP['ship' + i][2],
        sy = 132;
      gxImg(s.sh, sx + 6, sy + 10, { w: s.w * 3, h: s.h * 3, a: 0.6 });
      gxImg(s.img, sx, sy, { w: s.w * 3, h: s.h * 3 });
      const glow = clamp((t - 2) / 1, 0, 1) * (0.6 + 0.4 * Math.sin(t * 6 + i));
      stGlow(sx + s.w * 1.5, sy + s.h * 3, 12, i ? '#ffb02e' : '#38e8ff', glow);
      gxRect(sx + s.w * 1.5 - 2, sy + s.h * 3 - 2, 4, 2, i ? '#ffb02e' : '#38e8ff', glow, true);
    });
  },

  /** 5 · Start: Die beiden Schiffe steigen aus dem Hangar ins All, Sterne rasen vorbei, am Ende ein heller Blitz. */
  launch(t, len) {
    const speed = 30 + t * 40;
    storyStars(t * (1 + t * 0.6), 0, 60, 0.05 + t * 0.03);
    // Hangarboden fällt nach unten weg
    const fy = 190 + t * t * 18;
    if (fy < LH) {
      gxRect(0, fy, LW, LH - fy, '#0e1219');
      for (let j = 0; j < 24; j++) gxRect(j * 20, fy, 10, 3, j % 2 ? '#e8bf3a' : '#151004');
    }
    // Schiffe: steigen beschleunigt und werden kleiner
    [
      [-34, 0],
      [34, 1]
    ].forEach(([dx, i]) => {
      const s = SP['ship' + i][2],
        k = 3 - clamp(t / len, 0, 1) * 1.6,
        x = 240 + dx * (1 - t * 0.05) - (s.w * k) / 2,
        y = 200 - t * t * 3 - t * 6 - (s.h * k) / 2,
        col = i ? '#ffb02e' : '#38e8ff';
      // Triebwerksflamme: flackernd, länger mit dem Tempo
      const fl = (5 + speed * 0.06) * k * (0.85 + Math.random() * 0.15);
      gxLine(x + (s.w * k) / 2, y + s.h * k, x + (s.w * k) / 2, y + s.h * k + fl, 3, col, 0.9, true);
      gxLine(x + (s.w * k) / 2, y + s.h * k, x + (s.w * k) / 2, y + s.h * k + fl * 0.6, 1, '#ffffff', 0.9, true);
      stGlow(x + (s.w * k) / 2, y + s.h * k + 4, 18, col, 0.9);
      gxImg(s.img, x, y, { w: s.w * k, h: s.h * k });
    });
    // Heller Blitz zum Schluss, dann beginnt der Lauf
    const flash = clamp((t - (len - 1)) / 0.6, 0, 1);
    if (flash > 0) gxRect(0, 0, LW, LH, '#ffffff', flash * 0.8, true);
  },

  /** E1 · Das Schwarmherz zerbricht: langsamer werdender Herzschlag, Explosionen, zum Schluss ein weißer Blitz. */
  heartdeath(t, len) {
    gxRadial(240, 140, 260, [
      [0, '#3a0a12'],
      [1, '#06020a']
    ]);
    const end = clamp((t - (len - 2.4)) / 2, 0, 1),
      period = 0.8 + t * 0.12, // der Takt wird immer langsamer
      beat = Math.max(0, Math.sin(((t % period) / period) * Math.PI)) ** 6,
      s = SP.heartBig,
      k = 1 + beat * 0.05 * (1 - end),
      w = s.w * k,
      h = s.h * k,
      x = 240 - w / 2,
      y = 140 - h / 2;
    gxImg(s.img, x, y, { w, h, a: 1 - end, tint: end > 0 ? '#c89090' : undefined });
    gxImg(s.wh, x, y, { w, h, a: beat * 0.12 + end * 0.6 });
    stGlow(240, 140, 90, '#ff3b6b', 0.2 + beat * 0.3);
    // Explosionen an festen Stellen des Herzens, eine nach der anderen
    for (let j = 0; j < 14; j++) {
      const at = 0.6 + j * 0.38,
        age = t - at;
      if (age < 0 || age > 0.7) continue;
      const ex = 240 + (hash(j, 41) - 0.5) * 180,
        ey = 140 + (hash(j, 43) - 0.5) * 90,
        r = 3 + age * 22;
      gxCircle(ex, ey, r, '#ffc24a', (1 - age / 0.7) * 0.8, true);
      gxCircle(ex, ey, r * 0.5, '#ffffff', 1 - age / 0.7, true);
      stGlow(ex, ey, r * 2, '#ff9a3a', (1 - age / 0.7) * 0.6);
    }
    if (end > 0) {
      gxRect(0, 0, LW, LH, '#ffffff', end * 0.9, true);
      gxRing(240, 140, 20 + end * 260, (20 + end * 260) * 0.6, '#ffffff', 1 - end);
    }
  },

  /** E2 · Die Nester welken: Adern ziehen sich zurück, die Fenster gehen wieder an, Funk meldet sich zurück. */
  wither(t) {
    storyStars(t, -2, 0);
    gxImg(SP.stGiant.img, -40, 40, { w: 180, h: 180, a: 0.8 });
    const k = 1.5,
      x = 280 - (ST_STATION_W * k) / 2,
      y = 140 - (ST_STATION_H * k) / 2;
    storyStation(x, y, t, clamp((t - 1) / 3, 0, 1), k);
    // Adern welken: werden kürzer und braun
    storyVeins(280, y + ST_STATION_H * k * 0.82, clamp(1 - t / 3.5, 0, 1), k, '#5a4a32', t);
    // Funk wieder da, in kühlem Blau
    storyRadio(280 + 3 * k, y + 2, t, clamp((t - 2.2) / 1, 0, 1), '#7fd8ff', 2.2);
  },

  /** E3 · Heimflug: Über dem Horizont des Gasriesen geht die Sonne auf, die zwei Schiffe fliegen ihr entgegen. */
  home(t) {
    const rise = clamp(t / 10, 0, 1);
    storyStars(t, 0, 2, 0, 1 - rise * 0.7);
    // Sonne steigt hinter dem Horizont auf
    gxRadial(300, 210 - rise * 40, 140, [
      [0, 'rgba(255,240,200,0.9)'],
      [0.25, 'rgba(255,190,110,0.45)'],
      [1, 'rgba(255,120,60,0)']
    ], 0.4 + rise * 0.6, true);
    stGlow(300, 210 - rise * 40, 80, '#ffd98a', 0.5 + rise * 0.5);
    // Gasriese als großer Horizont unten
    gxImg(SP.stGiant.img, -60, 200, { w: 600, h: 600 });
    gxGradRect('v', 0, 196, LW, 12, [
      [0, 'rgba(255,170,100,0)'],
      [1, 'rgba(255,170,100,0.5)']
    ], 1, true);
    // Die Schiffe fliegen klein in Richtung Sonne, mit Lichtspur
    [
      [-12, 0],
      [12, 1]
    ].forEach(([dx, i]) => {
      const u = clamp(t / 12, 0, 1),
        k = 1 - u * 0.6,
        s = SP['ship' + i][2],
        x = 230 + dx * k + u * 70 - (s.w * k) / 2,
        y = 236 - u * 70 - (s.h * k) / 2,
        col = i ? '#ffb02e' : '#38e8ff';
      gxLine(x + (s.w * k) / 2, y + s.h * k, x + (s.w * k) / 2 - 8 * k, y + s.h * k + 20 * k, 1, col, 0.7, true);
      stGlow(x + (s.w * k) / 2, y + s.h * k, 8, col, 0.8);
      gxImg(s.img, x, y, { w: s.w * k, h: s.h * k });
    });
  },

  /** E4 · Der Twist: Eine einzelne Spore treibt durch das dunkle All, dreht sich und pulsiert grün. */
  spore(t) {
    storyStars(t, -1.5, 0, 0, 0.8);
    const s = SP.sporeB,
      k = 3 + t * 0.12, // treibt langsam auf uns zu
      cx = 150 + t * 7,
      cy = 132 + Math.sin(t * 0.7) * 4,
      period = 2, // im Takt des Herzschlags im Stück 'epilogEnd' (60 BPM, zwei Schläge je Takt)
      ph = (t % period) / period,
      pulse = Math.max(0, 1 - ph * 3);
    stGlow(cx, cy, 30 + pulse * 30, '#9cff6a', 0.3 + pulse * 0.7);
    gxGroup({ x: cx, y: cy, px: s.w / 2, py: s.h / 2, rot: t * 0.25, scale: k, a: storyA });
    gxImg(s.img, 0, 0);
    gxImg(s.wh, 0, 0, { tint: '#9cff6a', a: pulse * 0.6, add: true });
    gxEndGroup();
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
    txt('WOLF', (170 + 27) * 2, 410, 12, '#38e8ff');
    txt('RABE', (256 + 27) * 2, 410, 12, '#ffb02e');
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
