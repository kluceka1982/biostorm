/* Biostorm · Ladebildschirm und Vorladen (ab v0.6.1)

   Warum: Früher liefen alle Skripte beim Öffnen am Stück. Allein das Erzeugen der Sprites dauert auf einem
   schnellen Rechner über zwei Sekunden, in denen die Seite leer blieb. Danach kamen Bilder, Klänge und das
   erste Hochladen jeder Grafik auf die Grafikkarte noch während Intro und Titel nach und ließen das Bild haken.

   Ablauf (jeder Schritt füllt einen Teil des Balkens):
   1. Skripte: Die Spielskripte stehen in index.html in einem <template id="gameScripts"> (dort bleibt die feste
      Reihenfolge sichtbar). Dieser Lader hängt sie nacheinander als klassische <script>-Tags ein und lässt
      zwischen zwei Dateien ein Bild zeichnen. So bleiben Doppelklick (file://) und gemeinsamer globaler Scope
      erhalten, und der Balken bewegt sich, während die Art-Dateien ihre Sprites erzeugen. Alle Dateien werden
      vorab parallel angefordert (<link rel="preload">), damit online nicht jede Datei auf die vorige wartet.
      assets/packed.js (Grafiken als Data-URLs) braucht nur der Doppelklick und wird online übersprungen.
   2. Bilder: js/assets.js meldet jede angeforderte und fertige Grafik (loadWant/loadGot).
   3. Klänge: ebenso, aber höchstens LOAD_CFG.audioWait Sekunden lang (Handys laden Ton erst nach einem
      Fingertipp, online kann die Musik nebenbei weiterladen).
   4. Grafikkarte: fehlende Hintergründe einmal erzeugen, alle Sprites und die Brutnest-Kulisse hochladen
      und einmal die Titelszene unsichtbar rendern, damit die Shader (Mode 7, Bloom, Nachbearbeitung) fertig sind.
   Danach startet js/main.js die Hauptschleife (loadDone) und der Ladebildschirm blendet in das Intro über.

   Der Lader läuft vor allen Spielskripten und darf deshalb nichts aus ihnen benutzen (kein tr(), txt(), SP).
   Seine wenigen Texte stehen darum zweisprachig hier in LOAD_TXT statt in I18N (js/i18n.js).
   Globale Namen mit load/LOAD_. */

/** Einstellungen des Laders. */
const LOAD_CFG = {
  audioWait: 6, // so viele Sekunden nach den Bildern höchstens auf Klänge warten
  gpuBudget: 10, // Millisekunden je Bild für das Hochladen auf die Grafikkarte
  tipEvery: 5.5, // Sekunden je Spieltipp
  fadeOut: 0.6, // Sekunden für das Ausblenden am Ende
  // Anteil der Phasen am Balken (Summe 1)
  share: { scripts: 0.66, images: 0.16, audio: 0.06, gpu: 0.12 }
};

/**
 * Geschätzte Ladezeit schwerer Dateien in Millisekunden (auf einem schnellen Rechner gemessen, v0.6.0).
 * Sie gewichten den Balken, damit er gleichmäßig wächst. Nach dem ersten Start ersetzt die echte, gespeicherte
 * Zeit je Datei diese Schätzung (localStorage 'biostorm_loadms'). Ungenannte Dateien zählen LOAD_MS_DEFAULT.
 */
const LOAD_MS = {
  'js/sprites.js': 450,
  'js/sectorart.js': 780,
  'js/heartart.js': 420,
  'js/relicart.js': 240,
  'js/howlart.js': 230,
  'js/echoart.js': 140,
  'js/holoart.js': 120,
  'js/masqart.js': 120,
  'js/glareart.js': 90,
  'js/nestart.js': 90,
  'assets/packed.js': 400,
  'assets/packed-sfx.js': 90
};
const LOAD_MS_DEFAULT = 15;

/** Sprache wie in js/i18n.js (dort erst später geladen): gespeicherte Wahl, sonst Englisch. */
const LOAD_LANG = (() => {
  try {
    return localStorage.getItem('biostorm_lang') || 'en';
  } catch (e) {
    return 'en';
  }
})();

/** Texte des Ladebildschirms (deutsch → englisch). */
const LOAD_TXT = {
  'Systeme fahren hoch': 'Booting systems',
  'Die Brut wird gezüchtet': 'Breeding the brood',
  'Die Sektoren erwachen': 'The sectors awaken',
  'Höhlen nehmen Gestalt an': 'Caverns take shape',
  'Stimmen des Schwarms': 'Voices of the swarm',
  'Frachtraum wird entladen': 'Unloading the cargo hold',
  'Gewebeproben werden entpackt': 'Unpacking tissue samples',
  'Funkkanäle werden gestimmt': 'Tuning the comm channels',
  'Grafikkern glüht vor': 'Priming the graphics core',
  'Bereit': 'Ready',
  'TIPP': 'TIP',
  'Laden fehlgeschlagen': 'Loading failed'
};

/** Spieltipps, die während des Ladens wechseln (deutsch, englisch). */
const LOAD_TIPS = [
  ['Kapseln wechseln ihren Inhalt. Der Lichtkranz zeigt die Farbe, die als Nächstes kommt.', 'Capsules keep switching. The ring of light shows the color that comes next.'],
  ['Zündet ihr beide die Resonanz fast gleichzeitig, wird das Band zwischen euch zur Klinge.', 'Trigger Resonance almost together and the bond between you becomes a blade.'],
  ['Bosse fallen nur mit Taktik. Achtet auf das, was leuchtet, blinkt und sich öffnet.', 'Bosses only fall to tactics. Watch what glows, flashes and opens up.'],
  ['Während der Ausweichrolle seid ihr unverwundbar. Danach muss sie nachladen.', 'You are invulnerable during a dodge roll. Then it has to recharge.'],
  ['Zieht eine Kugel haarscharf vorbei, lädt das eure Resonanz.', 'Bullets that miss you by a hair charge your Resonance.'],
  ['Die Kasse ist gemeinsam. Sprecht euch beim Händler ab, wer was bekommt.', 'You share one purse. Agree at the trader on who gets what.'],
  ['Jeder Abschuss des eigenen Schiffs kostet eine Waffenstufe.', 'Every time your ship goes down, it loses a weapon level.'],
  ['Zu zweit entscheidet ein gemeinsamer Zug den Kampf gegen jeden Mini-Boss.', 'With two pilots, a joint move decides every mini-boss fight.'],
  ['Wer unter einer Schranke eingeklemmt wird, verliert sofort ein Leben.', 'Getting crushed under a barrier costs a life on the spot.'],
  ['In der Singularität krümmt die Schwerkraft auch eure eigenen Schüsse.', 'In the Singularity, gravity bends even your own shots.'],
  ['Auf der Sternenkarte wählt ihr den nächsten Sektor. Nicht jeder Weg bleibt offen.', 'On the star map you pick the next sector. Not every path stays open.'],
  ['Das Koop-Training unter Extras zeigt die Manöver, die zu zweit den Weg öffnen.', 'Co-op Training under Extras teaches the moves that open the way for two.'],
  ['Esc pausiert, F schaltet auf Vollbild, M schaltet die Musik.', 'Esc pauses, F toggles fullscreen, M toggles music.']
];

/** Übersetzt einen Ladetext in die gewählte Sprache. */
function loadTr(s) {
  return LOAD_LANG == 'de' ? s : LOAD_TXT[s] || s;
}

/** Zustand des Laders. */
const LOAD = {
  t: 0, // Sekunden seit Start
  phase: 'scripts', // scripts → images → audio → gpu → done
  shown: 0, // angezeigter Fortschritt (läuft dem echten weich hinterher)
  status: 'Systeme fahren hoch',
  files: [], // Skriptdateien in Reihenfolge
  fileIdx: 0,
  msDone: 0, // Summe der geschätzten Zeiten aller fertigen Skripte
  msAll: 1,
  msSaved: {}, // gemessene Zeiten je Datei vom letzten Start
  img: { want: 0, got: 0 },
  aud: { want: 0, got: 0 },
  audioT0: 0, // Zeitpunkt, ab dem auf Klänge gewartet wird
  gpu: { list: null, i: 0 },
  done: false, // alles geladen, Hauptschleife läuft
  fade: 0, // 1 → 0 beim Ausblenden
  onDone: null, // Startfunktion aus js/main.js
  failed: false,
  tip: Math.floor(Math.random() * LOAD_TIPS.length),
  spores: [],
  logo: null,
  cv: null,
  ctx: null
};

/* ---------- Meldungen aus js/assets.js ---------- */

/** Eine Datei der Art kind ('img' oder 'aud') wird angefordert. */
function loadWant(kind) {
  LOAD[kind].want++;
}
/** Eine Datei der Art kind ist fertig (geladen oder fehlgeschlagen). */
function loadGot(kind) {
  LOAD[kind].got++;
}

/* ---------- Fortschritt ---------- */

/** Echter Fortschritt 0..1 aus allen Phasen. */
function loadProgress() {
  const s = LOAD_CFG.share,
    part = (o, a) => (o.want ? Math.min(1, o.got / o.want) : a),
    order = ['scripts', 'images', 'audio', 'gpu', 'done'],
    at = order.indexOf(LOAD.phase);
  let p = s.scripts * Math.min(1, LOAD.msDone / LOAD.msAll);
  // Bilder und Klänge laden schon während der letzten Skripte; voll zählen sie erst in ihrer Phase
  p += s.images * (at > 1 ? 1 : at == 1 ? part(LOAD.img, 0) : 0);
  if (at > 2) p += s.audio;
  else if (at == 2) p += s.audio * Math.max(part(LOAD.aud, 1), Math.min(1, (LOAD.t - LOAD.audioT0) / LOAD_CFG.audioWait));
  if (at > 3) p += s.gpu;
  else if (at == 3 && LOAD.gpu.list) p += s.gpu * (LOAD.gpu.i / Math.max(1, LOAD.gpu.list.length));
  return Math.min(1, p);
}

/** Statuszeile passend zur gerade geladenen Skriptdatei. */
function loadFileStatus(f) {
  if (f == 'js/sprites.js' || f == 'js/particles.js') return 'Die Brut wird gezüchtet';
  if (f == 'js/backgrounds.js' || f == 'js/terrain.js') return 'Höhlen nehmen Gestalt an';
  if (f == 'js/audio.js') return 'Stimmen des Schwarms';
  if (f == 'assets/packed.js' || f == 'assets/packed-sfx.js') return 'Frachtraum wird entladen';
  if (/art\.js$/.test(f)) return 'Die Sektoren erwachen';
  return LOAD.fileIdx < 8 ? 'Systeme fahren hoch' : LOAD.status;
}

/* ---------- Phase 1: Skripte nacheinander einhängen ---------- */

/** Liest die Skriptliste aus <template id="gameScripts"> und startet das Laden. */
function loadStart() {
  const tpl = document.getElementById('gameScripts'),
    local = location.protocol == 'file:';
  try {
    LOAD.msSaved = JSON.parse(localStorage.getItem('biostorm_loadms') || '{}');
  } catch (e) {}
  for (const s of tpl.content.querySelectorAll('script[src]')) {
    // data-local: nur beim Doppelklick nötig (assets/packed.js)
    if (s.hasAttribute('data-local') && !local) continue;
    LOAD.files.push(s.getAttribute('src'));
  }
  const est = f => LOAD.msSaved[f] || LOAD_MS[f] || LOAD_MS_DEFAULT;
  LOAD.msAll = LOAD.files.reduce((a, f) => a + est(f), 0);
  // Online alle Dateien schon parallel anfordern; das Ausführen bleibt der Reihe nach
  if (!local)
    for (const f of LOAD.files) {
      const l = document.createElement('link');
      l.rel = 'preload';
      l.as = 'script';
      l.href = f;
      document.head.appendChild(l);
    }
  loadNextScript();
}

/** Hängt das nächste Skript ein; nach dem Ausführen darf erst ein Bild gezeichnet werden. */
function loadNextScript() {
  if (LOAD.fileIdx >= LOAD.files.length) return; // main.js ruft am Ende loadDone() auf
  const f = LOAD.files[LOAD.fileIdx],
    s = document.createElement('script'),
    est = LOAD.msSaved[f] || LOAD_MS[f] || LOAD_MS_DEFAULT;
  LOAD.status = loadFileStatus(f);
  let t0 = 0;
  // Zeit nur für das Ausführen messen (vom Einhängen bis onload, bei bereits geladener Datei ist das fast nur Rechenzeit)
  const next = ok => {
    const ms = performance.now() - t0;
    if (ok) LOAD.msSaved[f] = Math.round(Math.max(1, ms));
    LOAD.msDone += est;
    LOAD.fileIdx++;
    // Ein Bild zeichnen lassen, dann weiter (rAF vor dem Zeichnen, setTimeout danach)
    requestAnimationFrame(() => setTimeout(loadNextScript, 0));
  };
  s.src = f;
  s.async = false;
  s.onload = () => next(true);
  s.onerror = () => {
    console.error('Skript fehlt:', f);
    LOAD.failed = true;
    next(false);
  };
  t0 = performance.now();
  document.body.appendChild(s);
}

/**
 * Wird von js/main.js am Ende aufgerufen: alle Skripte sind da. start = Funktion, die die Hauptschleife startet.
 * Der Lader wartet jetzt auf Bilder, Klänge und die Grafikkarte und ruft start erst danach.
 */
function loadDone(start) {
  LOAD.onDone = start;
  LOAD.phase = 'images';
  LOAD.status = 'Gewebeproben werden entpackt';
  try {
    localStorage.setItem('biostorm_loadms', JSON.stringify(LOAD.msSaved));
  } catch (e) {}
}

/* ---------- Phasen 2 bis 4: warten und vorbereiten ---------- */

/** Ein Schritt der späten Phasen, jedes Bild aufgerufen. */
function loadTick() {
  if (LOAD.phase == 'images' && LOAD.img.got >= LOAD.img.want) {
    LOAD.phase = 'audio';
    LOAD.status = 'Funkkanäle werden gestimmt';
    LOAD.audioT0 = LOAD.t;
  }
  if (LOAD.phase == 'audio') {
    const allAudio = LOAD.aud.got >= LOAD.aud.want,
      late = LOAD.t - LOAD.audioT0 > LOAD_CFG.audioWait;
    // Die Grafikkarte muss bereit sein (startet in js/gfx.js asynchron) oder ausgefallen
    if ((allAudio || late) && (GX.ready || GX.failed)) {
      LOAD.phase = 'gpu';
      LOAD.status = 'Grafikkern glüht vor';
      loadPregen();
      LOAD.gpu.list = GX.ready ? loadGpuList() : [];
    }
  }
  if (LOAD.phase == 'gpu') {
    const end = performance.now() + LOAD_CFG.gpuBudget,
      g = LOAD.gpu;
    while (g.i < g.list.length && performance.now() < end) loadUpload(g.list[g.i++]);
    if (g.i >= g.list.length) loadFinish();
  }
}

/**
 * Hintergründe und Wände, deren Datei fehlt, jetzt einmal erzeugen. Sonst würde das erst beim Betreten des Sektors
 * passieren und ein bis zwei Sekunden stehen bleiben. Normalerweise kommen alle aus assets/ und hier passiert nichts.
 */
function loadPregen() {
  const themes = new Set(LV.map(l => l.th));
  for (const th of themes) {
    for (const n of ['far', 'mid', 'fg']) if (!LFILE[th + '_' + n]) layer(th, n);
    wallTex(th);
  }
  for (const n of ['far', 'mid']) if (BG_GEN.map[n] && !LFILE['map_' + n]) layer('map', n);
}

/**
 * Liste aller Bildquellen, die auf die Grafikkarte sollen: alle Sprites (klein, werden ständig gebraucht) und die
 * Kulisse von Titel und erstem Sektor (Brutnest) samt Sternenkarte. Die übrigen großen Hintergründe kommen erst
 * mit ihrem Sektor, damit Handys nicht unnötig Grafikspeicher füllen.
 */
function loadGpuList() {
  const out = new Set(),
    isSrc = o => (typeof HTMLCanvasElement != 'undefined' && o instanceof HTMLCanvasElement) || (typeof HTMLImageElement != 'undefined' && o instanceof HTMLImageElement);
  // Sprites liegen als Canvas, Liste von Canvases oder Objekt mit Canvases ({ img, sh, ... }) in SP
  const walk = (o, depth) => {
    if (!o || depth > 3) return;
    if (isSrc(o)) out.add(o);
    else if (Array.isArray(o)) o.forEach(x => walk(x, depth + 1));
    else if (typeof o == 'object' && !(o instanceof PIXI.Texture)) for (const k in o) walk(o[k], depth + 1);
  };
  for (const k in SP) walk(SP[k], 0);
  for (const n of ['far', 'mid', 'fg']) out.add(layer(LV[0].th, n));
  out.add(wallTex(LV[0].th));
  for (const job of vistaPrepare(0)) job().forEach(src => out.add(src)); // große Kulisse des Brutnests (js/vista.js)
  for (const key of TITLE_ART()) out.add(titleImg(key)); // Titelbild, Intro und Story (js/titleart.js)
  LOAD_AHEAD.add(LV[0].th); // muss im Spiel nicht noch einmal vorgeladen werden (loadAheadTick)
  for (const n of ['far', 'mid']) if (LFILE['map_' + n] || BG_GEN.map[n]) out.add(layer('map', n));
  return [...out];
}

/** Lädt eine Bildquelle als Textur auf die Grafikkarte (wie es sonst beim ersten Zeichnen passiert). */
function loadUpload(src) {
  try {
    const t = gxTex(src);
    if (t && GX.renderer.texture && GX.renderer.texture.initSource) GX.renderer.texture.initSource(t.source);
  } catch (e) {
    console.warn('Vorladen auf die Grafikkarte übersprungen:', e);
  }
}

/** Einmal die Titelszene unsichtbar rendern (hinter dem Ladebildschirm): Shader werden dabei übersetzt. */
function loadWarmShaders() {
  if (!GX.ready) return;
  const modern = GX.modern;
  GX.modern = true; // auch die Shader von "Modern" vorbereiten, falls später umgeschaltet wird
  try {
    gxBegin();
    drawTitleScene(true);
    gxGlow(LW / 2, LH / 2, 20, '#c6ff5e', 0.5);
    gxEnd(0);
  } catch (e) {
    console.warn('Shader-Vorlauf übersprungen:', e);
  }
  GX.modern = modern;
}

/** Alles fertig: Shader vorwärmen, Hauptschleife starten, Ladebildschirm ausblenden. */
function loadFinish() {
  loadWarmShaders();
  LOAD.phase = 'done';
  LOAD.status = 'Bereit';
  LOAD.done = true;
  LOAD.fade = 1;
  // Eingaben während des Ladens nicht ins Intro mitnehmen (der Klick-Bildschirm soll erscheinen)
  if (typeof pressed != 'undefined') pressed.clear();
  if (LOAD.onDone) LOAD.onDone();
}

/* ---------- Während des Spiels: Kulisse des nächsten Sektors vorladen ---------- */

/** Themen, deren Kulisse schon auf die Grafikkarte geschickt wurde, und Warteschlange (je Eintrag eine Bildquelle). */
const LOAD_AHEAD = new Set(),
  loadAheadQ = [];

/**
 * Jedes Bild aus frame() (js/main.js): Sobald auf der Sternenkarte ein Sektor gewählt ist (G.route), wandern seine
 * Hintergründe und seine Wand nach und nach auf die Grafikkarte, eine Bildquelle je Bild, meist noch im Händler.
 * So hakt der Sektorstart nicht mehr. Läuft bei Gastgeber und Gast gleich, weil G.route im Snapshot steckt.
 */
function loadAheadTick() {
  if (!LOAD.done || !GX.ready || !G || !G.route) return;
  for (const s in G.route) {
    const L = LV[G.route[s]];
    if (!L || LOAD_AHEAD.has(L.th)) continue;
    LOAD_AHEAD.add(L.th);
    for (const n of ['far', 'mid', 'fg']) loadAheadQ.push(() => layer(L.th, n));
    loadAheadQ.push(() => wallTex(L.th), ...vistaPrepare(G.route[s])); // zuletzt die große Kulisse (js/vista.js)
  }
  if (loadAheadQ.length) [loadAheadQ.shift()()].flat().forEach(loadUpload);
}

/* ---------- Zeichnen ---------- */

/** Ladebildschirm-Canvas über das Spielfeld legen und das Logo laden. */
function loadSetup() {
  const scr = document.getElementById('scr'),
    c = document.createElement('canvas');
  c.id = 'load';
  c.setAttribute('aria-label', 'Biostorm lädt');
  scr.appendChild(c);
  LOAD.cv = c;
  LOAD.ctx = c.getContext('2d');
  // Logo als Bild: nur in diesem eigenen Canvas gezeichnet, nie ausgelesen (file:// ist hier egal)
  const img = new Image();
  img.src = 'assets/sprites/ui_logo.png';
  LOAD.logo = img;
  // Sternennebel des Titelbilds als Hintergrund, blendet ein, sobald er da ist
  const sky = new Image();
  sky.src = 'assets/title/sky.png';
  LOAD.sky = sky;
  LOAD.skyA = 0;
}

/** Text in Pixelschrift zeichnen (Mitte = x). */
function loadText(s, x, y, size, col, font, align = 'center') {
  const g = LOAD.ctx;
  g.font = (font || '600 ' + size + 'px "Chakra Petch", system-ui, sans-serif').replace('SIZE', size);
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = col;
  g.fillText(s, x, y);
}

/** Bricht Text s auf Breite w um (Zeilen als Liste). */
function loadWrap(s, w) {
  const g = LOAD.ctx,
    out = [];
  let line = '';
  for (const word of s.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (g.measureText(t).width > w && line) {
      out.push(line);
      line = word;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/** Zeichnet den Ladebildschirm (logische Größe 960x640 wie das Spiel). */
function loadDraw(dt) {
  const c = LOAD.cv,
    g = LOAD.ctx,
    W = 960,
    H = 640,
    dpr = Math.min(2, window.devicePixelRatio || 1),
    cw = Math.max(1, Math.round(c.clientWidth * dpr)),
    ch = Math.max(1, Math.round(c.clientHeight * dpr));
  if (c.width != cw || c.height != ch) {
    c.width = cw;
    c.height = ch;
  }
  g.setTransform(cw / W, 0, 0, ch / H, 0, 0);
  g.imageSmoothingEnabled = false;
  const t = LOAD.t,
    pulse = 0.5 + 0.5 * Math.sin(t * 2.4);

  // Grund: fast schwarz, grüner Lichthof hinter dem Logo
  g.fillStyle = '#05070b';
  g.fillRect(0, 0, W, H);
  if (LOAD.sky && LOAD.sky.complete && LOAD.sky.naturalWidth) {
    LOAD.skyA = Math.min(1, LOAD.skyA + dt * 1.5);
    g.globalAlpha = LOAD.skyA * 0.75;
    g.drawImage(LOAD.sky, 0, 0, W, H);
    g.globalAlpha = 1;
  }
  const halo = g.createRadialGradient(W / 2, 230, 10, W / 2, 230, 360);
  halo.addColorStop(0, 'rgba(198,255,94,' + (0.08 + pulse * 0.04) + ')');
  halo.addColorStop(1, 'rgba(198,255,94,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, W, H);

  // Sporen steigen von unten auf (Pixel in Spielpixel-Größe, wie im Klick-Bildschirm des Intros)
  if (Math.random() < dt * 22) LOAD.spores.push({ x: Math.random() * W, y: H + 4, vy: 18 + Math.random() * 30, l: 6 + Math.random() * 6 });
  for (const s of LOAD.spores) {
    s.y -= s.vy * dt;
    s.x += Math.sin(t * 1.7 + s.y * 0.02) * 10 * dt;
    s.l -= dt;
    g.fillStyle = 'rgba(198,255,94,' + Math.min(0.55, s.l / 8) + ')';
    g.fillRect(Math.round(s.x / 2) * 2, Math.round(s.y / 2) * 2, 2, 2);
  }
  LOAD.spores = LOAD.spores.filter(s => s.l > 0 && s.y > -4);

  // Logo, mit gelegentlichem Farbversatz wie die Überschrift des Intros
  const L = LOAD.logo;
  if (L && L.complete && L.naturalWidth) {
    // Größe an die Datei anpassen: so groß wie möglich, aber mit Rand und Abstand zum Balken
    const k = Math.min(1.5, (W - 100) / L.naturalWidth, 210 / L.naturalHeight),
      lw = Math.round(L.naturalWidth * k),
      lh = Math.round(L.naturalHeight * k),
      lx = Math.round(W / 2 - lw / 2),
      ly = Math.round(206 - lh / 2);
    if (Math.sin(t * 7) > 0.97) {
      g.globalAlpha = 0.5;
      g.drawImage(L, lx - 3, ly, lw, lh);
      g.drawImage(L, lx + 3, ly, lw, lh);
      g.globalAlpha = 1;
    }
    g.drawImage(L, lx, ly, lw, lh);
    // Auge im O glüht im Herzschlag (Lage als Anteil der Logo-Größe, passend zu mkLogo in js/logo.js)
    const ex = lx + lw * 0.277,
      ey = ly + lh * 0.456,
      er = lh * 0.42,
      eye = g.createRadialGradient(ex, ey, 0, ex, ey, er);
    eye.addColorStop(0, 'rgba(255,90,50,' + (0.25 + 0.4 * Math.max(0, Math.sin(t * 2.6)) ** 4) + ')');
    eye.addColorStop(1, 'rgba(255,40,30,0)');
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = eye;
    g.fillRect(ex - er, ey - er, er * 2, er * 2);
    g.globalCompositeOperation = 'source-over';
  } else loadText('BIOSTORM', W / 2, 210, 48, '#e8f1f4', '700 SIZEpx "Press Start 2P", monospace');

  // Fortschrittsbalken aus Segmenten; das vorderste Segment glimmt
  LOAD.shown += (loadProgress() - LOAD.shown) * Math.min(1, dt * 6);
  const seg = 40,
    sw = 11,
    gap = 3,
    bw = seg * (sw + gap) - gap,
    bx = Math.round(W / 2 - bw / 2),
    by = 352,
    filled = LOAD.shown * seg;
  g.fillStyle = '#0c141b';
  g.fillRect(bx - 6, by - 6, bw + 12, 26);
  g.fillStyle = '#1b2733';
  g.fillRect(bx - 6, by - 6, bw + 12, 2);
  g.fillRect(bx - 6, by + 18, bw + 12, 2);
  for (let i = 0; i < seg; i++) {
    const x = bx + i * (sw + gap),
      f = Math.max(0, Math.min(1, filled - i));
    g.fillStyle = '#16222c';
    g.fillRect(x, by, sw, 14);
    if (f > 0) {
      g.globalAlpha = f < 1 ? 0.45 + pulse * 0.5 : 1;
      g.fillStyle = i % 2 ? '#a8e84e' : '#c6ff5e';
      g.fillRect(x, by, sw, 14);
      g.fillStyle = '#f2ffd8';
      g.fillRect(x, by, sw, 2); // Glanzkante
      g.globalAlpha = 1;
    }
  }
  // Statuszeile links, Prozent rechts
  const dots = '.'.repeat(1 + (Math.floor(t * 3) % 3));
  loadText(loadTr(LOAD.status) + (LOAD.done ? '' : dots), bx, by + 44, 18, '#c6ff5e', null, 'left');
  loadText(Math.floor(LOAD.shown * 100) + ' %', bx + bw, by + 44, 12, '#6f8794', '400 SIZEpx "Press Start 2P", monospace', 'right');

  // Spieltipp unten, blendet zwischen den Tipps weich über
  const k = Math.floor(t / LOAD_CFG.tipEvery),
    tip = LOAD_TIPS[(LOAD.tip + k) % LOAD_TIPS.length],
    tt = t - k * LOAD_CFG.tipEvery,
    ta = Math.min(1, tt * 2, (LOAD_CFG.tipEvery - tt) * 2);
  g.globalAlpha = Math.max(0, ta);
  loadText(loadTr('TIPP'), W / 2, 480, 11, '#38e8ff', '400 SIZEpx "Press Start 2P", monospace');
  g.font = '500 17px "Chakra Petch", system-ui, sans-serif';
  loadWrap(tip[LOAD_LANG == 'de' ? 0 : 1], 620).forEach((line, i) => loadText(line, W / 2, 510 + i * 24, 17, '#a9bcc6', '500 SIZEpx "Chakra Petch", system-ui, sans-serif'));
  g.globalAlpha = 1;
  if (LOAD.failed) loadText(loadTr('Laden fehlgeschlagen'), W / 2, 600, 14, '#ff3b6b');

  // Scanlines wie im Spiel
  g.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2);
}

/** Wert zwischen lo und hi halten (eigene Hilfe, weil clamp aus js/core.js hier noch nicht geladen ist). */
function clampLoad(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Eigene Bildschleife des Laders: zeichnen, späte Phasen voranbringen, am Ende ausblenden und sich entfernen. */
let loadLastT = performance.now();
function loadLoop(now) {
  // Der Zeitstempel des ersten Bilds kann vor performance.now() beim Laden liegen: nie negativ rechnen
  // (sonst wird LOAD.t negativ und der Tipp-Index läuft ins Leere)
  const dt = clampLoad((now - loadLastT) / 1000, 0, 0.1);
  loadLastT = now;
  LOAD.t += dt;
  try {
    if (!LOAD.done && LOAD.phase != 'scripts') loadTick();
  } catch (e) {
    // Ein Fehler beim Vorbereiten darf den Start nie blockieren
    console.error(e);
    loadFinish();
  }
  if (LOAD.done) {
    LOAD.fade -= dt / LOAD_CFG.fadeOut;
    LOAD.cv.style.opacity = Math.max(0, LOAD.fade);
    if (LOAD.fade <= 0) {
      LOAD.cv.remove();
      return;
    }
  }
  loadDraw(dt);
  requestAnimationFrame(loadLoop);
}

loadSetup();
requestAnimationFrame(loadLoop);
loadStart();
