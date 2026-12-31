/* ============================================================================
   Biostorm · Ton: Musik und Soundeffekte

   Zwei Klangquellen:
   1. Dateien aus assets/ (Liste in assets/manifest.js, geladen von js/assets.js).
      Sind sie da, haben sie Vorrang. Effekte liegen fertig dekodiert im Speicher (AudioBuffer) und laufen
      durch Web Audio: jeder Schuss leicht anders, links/rechts nach Position, alles durch einen Limiter.
   2. Eingebauter Synthesizer (Web Audio). Springt ein, wenn eine Datei fehlt,
      und erzeugt über tools/export.mjs die Dateien in assets/.

   Für andere Skripte (z. B. die Bosse) gibt es die Schnittstelle SOUND weiter
   unten: SOUND.play('name'), SOUND.music('name'), SOUND.names().
   Die alten Kurzformen sfx(), setSong() und setVol() funktionieren weiter.
   ============================================================================ */

/* ---------------------------------------------------------------------------
   Zustand
   --------------------------------------------------------------------------- */

/** Der AudioContext (erst nach der ersten Taste, weil Browser vorher keinen Ton erlauben). */
let AC = null;
/** Summen-Regler für Musik und Effekte (dort greifen die Lautstärke-Regler). */
let musG, sfxG;
/** Instrument-Busse der Musik: Bass, Melodie/Arpeggio, Flächen, Glocken, Schlagzeug. */
let bassF, leadF, padF, bellG, drumG;
/** Hall-Eingänge: Musik und Effekte haben je einen eigenen Raum. */
let musRev, sfxRev;
/** Ausgang des Spiels: Hier treffen sich Synthesizer, Effekt- und Musikdateien vor dem gemeinsamen Limiter. */
let mixIn = null;
/** Summen-Regler der Effektdateien (Lautstärke-Regler "Effekte"). */
let fileSfxG = null;
/** Zeitpunkt (s), zu dem der AudioContext zuletzt gestartet oder geweckt wurde (siehe acReady). */
let acWakeT = 0;
/** Eine Sekunde weißes Rauschen, Grundstoff für Schlagzeug, Explosionen und Wind. */
let NB;
/** Musik an/aus (Taste M). */
let musicOn = true;
/** Sequencer: Zeitpunkt des nächsten Sechzehntels und dessen Nummer im laufenden Song. */
let nextT = 0,
  stepI = 0;
/** Name des laufenden Songs (Schlüssel in SONGS bzw. assets/manifest.js → music). */
let song = 'title';

/* ---------------------------------------------------------------------------
   Klangnetz
   --------------------------------------------------------------------------- */

/**
 * Baut das komplette Klangnetz auf. Wird auch vom Export-Werkzeug mit einem
 * OfflineAudioContext benutzt; fixed = true setzt dann feste Pegel (100 %).
 *
 *   Instrumente → Musik-Bus (musG) ─┐
 *   Effekte     → Effekt-Bus (sfxG) ┴→ Summe → Limiter → Lautsprecher
 *   Flächen, Glocken, Melodie schicken zusätzlich einen Anteil in den Hall.
 *
 * Im Spiel (fixed fehlt) sitzt dahinter noch der gemeinsame Ausgang aus buildOutput(), durch den auch die
 * Klangdateien laufen. Der Export geht daran vorbei, damit die Dateien ihren Pegel behalten.
 */
function buildGraph(ac, fixed) {
  AC = ac;

  // Limiter am Ende: fängt Spitzen ab, damit es bei vielen Explosionen nicht verzerrt
  const lim = AC.createDynamicsCompressor();
  lim.threshold.value = -8;
  lim.knee.value = 6;
  lim.ratio.value = 12;
  lim.attack.value = 0.003;
  lim.release.value = 0.2;
  lim.connect(fixed ? AC.destination : buildOutput());

  const sum = AC.createGain();
  sum.connect(lim);

  musG = AC.createGain();
  musG.connect(sum);
  sfxG = AC.createGain();
  sfxG.connect(sum);
  applyVol(fixed);

  // Hallräume: Musik groß und weich (Raumstation), Effekte kürzer
  musRev = makeReverb(3.2, 2.2, 0.55, musG);
  sfxRev = makeReverb(1.6, 3, 0.35, sfxG);

  // Bass: Tiefpass mit etwas Resonanz, trocken
  bassF = makeFilter('lowpass', 700, 6, musG);

  // Melodie und Arpeggio: Tiefpass gegen schrille Obertöne, dazu ein Echo und Hall
  leadF = makeFilter('lowpass', 2400, 1, musG);
  const echo = AC.createDelay(1),
    echoBack = AC.createGain(),
    echoOut = AC.createGain();
  echo.delayTime.value = 0.42;
  echoBack.gain.value = 0.32;
  echoOut.gain.value = 0.35;
  echo.connect(echoBack);
  echoBack.connect(echo);
  echo.connect(echoOut);
  echoOut.connect(musG);
  leadF.connect(echo);
  leadF.connect(musRev);

  // Flächen (Pads, Chor): dunkler Tiefpass, viel Hall
  padF = makeFilter('lowpass', 900, 2, musG);
  padF.connect(musRev);

  // Glocken: fast nur Hall, klingen dadurch weit entfernt
  bellG = AC.createGain();
  bellG.gain.value = 0.5;
  bellG.connect(musG);
  bellG.connect(musRev);

  // Schlagzeug: trocken, nur ein Hauch Hall
  drumG = AC.createGain();
  drumG.connect(musG);
  const drumSend = AC.createGain();
  drumSend.gain.value = 0.15;
  drumG.connect(drumSend);
  drumSend.connect(musRev);

  // Rauschvorrat
  NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = NB.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  nextT = AC.currentTime + 0.1;
}

/** Gemeinsamer Limiter: Schwelle in dB, ab der er zupackt. Knapp unter Vollpegel, damit er nur Spitzen fängt. */
const OUT_LIMIT = -4;

/**
 * Ausgang des Spiels: Effektdateien → fileSfxG ─┐
 *                    Musikdateien, Synthesizer ─┴→ mixIn → Limiter → Lautsprecher.
 * Der Limiter verhindert, dass viele gleichzeitige Explosionen verzerren. Gibt den Eingang (mixIn) zurück.
 */
function buildOutput() {
  const lim = AC.createDynamicsCompressor(),
    post = AC.createGain();
  lim.threshold.value = OUT_LIMIT;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.002;
  lim.release.value = 0.14;
  // Web Audio hebt nach dem Kompressor von selbst an: um 60 % dessen, was er bei Vollpegel wegnimmt (fest in
  // der Spezifikation). Das hier rechnet es wieder heraus, damit leise Stellen genau gleich laut bleiben.
  post.gain.value = 10 ** ((0.6 * OUT_LIMIT * (1 - 1 / 20)) / 20);
  lim.connect(post);
  post.connect(AC.destination);

  mixIn = AC.createGain();
  mixIn.connect(lim);
  fileSfxG = AC.createGain();
  fileSfxG.connect(mixIn);
  return mixIn;
}

/** Legt einen Filter an und verbindet ihn mit dem Ziel. */
function makeFilter(type, freq, q, dest) {
  const f = AC.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  f.connect(dest);
  return f;
}

/**
 * Künstlicher Hall: Faltung mit abklingendem Rauschen.
 * sec = Nachhallzeit, decay = wie schnell es leiser wird (größer = kürzer),
 * wet = Anteil, der im Ziel ankommt. Gibt den Eingang zurück.
 */
function makeReverb(sec, decay, wet, dest) {
  const len = Math.round(AC.sampleRate * sec),
    ir = AC.createBuffer(2, len, AC.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  const conv = AC.createConvolver(),
    out = AC.createGain();
  conv.buffer = ir;
  out.gain.value = wet;
  conv.connect(out);
  out.connect(dest);
  return conv;
}

/** Startet den Ton beim ersten Tastendruck (Browser erlauben Audio erst nach einer Nutzeraktion). */
function audioInit() {
  if (AC) {
    // 'suspended' nach dem Laden, 'interrupted' auf dem iPhone nach einem Anruf oder App-Wechsel
    if (AC.state !== 'running') {
      acWakeT = performance.now() / 1000;
      AC.resume();
    }
    return;
  }
  try {
    acWakeT = performance.now() / 1000;
    buildGraph(new (window.AudioContext || window.webkitAudioContext)());
  } catch (e) {
    AC = null;
  }
}

/**
 * Darf jetzt ein Effekt starten? Solange der AudioContext schläft, würden sich alle Effekte sammeln und beim
 * Wecken gleichzeitig losgehen. Direkt nach dem Wecken (0,5 s) sind sie erlaubt: Dann kommt er gleich in Gang.
 */
function acReady() {
  return !!AC && (AC.state === 'running' || performance.now() / 1000 - acWakeT < 0.5);
}

/* ---------------------------------------------------------------------------
   Klangbausteine
   --------------------------------------------------------------------------- */

/** MIDI-Notennummer in Frequenz (Hz) umrechnen, 69 = A4 = 440 Hz. */
const mtof = n => 440 * 2 ** ((n - 69) / 12);

/**
 * Ein Synth-Ton mit Hüllkurve: steigt in att Sekunden auf vol und klingt bis
 * t + d aus. glide = Zielfrequenz, zu der der Ton gleitet (0 = keine).
 */
function tone(f, t, d, type, vol, dest, glide, att = 0.006) {
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + d + 0.03);
}

/** Gefiltertes Rauschen (Snare, Hi-Hat, Explosionen). type/fq = Filterart und -frequenz. */
function noise(t, d, vol, type, fq, dest) {
  const s = AC.createBufferSource(),
    f = AC.createBiquadFilter(),
    g = AC.createGain();
  s.buffer = NB;
  s.loop = true;
  f.type = type;
  f.frequency.value = fq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f);
  f.connect(g);
  g.connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + d + 0.02);
}

/** Rauschen, dessen Filter von f0 nach f1 wandert: Wind, Anlauf vor einem neuen Teil, Zischen. */
function sweep(t, d, vol, f0, f1, dest) {
  const s = AC.createBufferSource(),
    f = AC.createBiquadFilter(),
    g = AC.createGain();
  s.buffer = NB;
  s.loop = true;
  f.type = 'bandpass';
  f.Q.value = 4;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + d);
  // Langsam anschwellen, am Ende kurz abfallen
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + d * 0.9);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f);
  f.connect(g);
  g.connect(dest);
  s.start(t);
  s.stop(t + d + 0.02);
}

/**
 * Glocke: Grundton plus ein unharmonischer Oberton (×2,76), lang ausklingend.
 * Klingt metallisch und kalt, passt zur verlassenen Station.
 */
function bell(f, t, d, vol, dest) {
  tone(f, t, d, 'sine', vol, dest, 0, 0.004);
  tone(f * 2.76, t, d * 0.4, 'sine', vol * 0.35, dest, 0, 0.002);
}

/** Zwei leicht verstimmte Oszillatoren: breiter, schwebender Klang für Flächen und Chor. */
/**
 * Gehaltener Ton für Stücke mit legato: schwillt über att Sekunden an, hält bis zum Ende seines Takts (d) und
 * verklingt über dieselbe Zeit. Der nächste Takt schwillt währenddessen an, die Summe bleibt gleich laut.
 */
function heldTone(f, t, d, type, vol, dest, att) {
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + att);
  g.gain.setValueAtTime(vol, t + d);
  g.gain.linearRampToValueAtTime(0, t + d + att);
  o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + d + att + 0.03);
}
function chorus(f, t, d, type, vol, dest, att) {
  tone(f * 1.004, t, d, type, vol, dest, 0, att);
  tone(f * 0.996, t, d, type, vol, dest, 0, att);
}

/* ---------------------------------------------------------------------------
   Noten und Akkorde lesbar schreiben
   --------------------------------------------------------------------------- */

/** Halbtonabstand der Notennamen von C. */
const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Notenname wie 'A4', 'C#5' oder 'Bb3' in MIDI-Nummer (A4 = 69). */
function noteNum(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error('Unbekannte Note: ' + name);
  const acc = m[2] == '#' ? 1 : m[2] == 'b' ? -1 : 0;
  return 12 * (+m[3] + 1) + PITCH[m[1]] + acc;
}

/** Akkordarten: Halbtonabstände vom Grundton. */
const CHORD_TYPES = { '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], sus: [0, 5, 7], 5: [0, 7, 12] };

/**
 * Akkordname wie 'Am', 'F', 'Bbm', 'G#dim' lesen.
 * root = Grundton in Oktave 3 (MIDI 48–59), bass = tiefer Basston (F1 bis E2,
 * so bleibt der Bass auch auf kleinen Lautsprechern hörbar), iv = Akkordtöne.
 */
function parseChord(name) {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name);
  if (!m || !(m[3] in CHORD_TYPES)) throw new Error('Unbekannter Akkord: ' + name);
  const pc = (PITCH[m[1]] + (m[2] == '#' ? 1 : m[2] == 'b' ? -1 : 0) + 12) % 12;
  return { root: 48 + pc, bass: 24 + pc + (pc < 5 ? 12 : 0), iv: CHORD_TYPES[m[3]] };
}

/**
 * Melodie lesen. Takte durch '|' getrennt, je Takt 8 Zeichen = 8 Achtel.
 * 'A4' = Note, '-' = vorige Note halten, '.' = Pause.
 * Ergebnis: je Takt ein Feld mit 16 Sechzehnteln, belegt mit { n: Note, len: Länge in Sechzehnteln }.
 */
function parseMelody(text) {
  return text.split('|').map(bar => {
    const tokens = bar.trim().split(/\s+/),
      steps = new Array(16).fill(null);
    let lastEv = null;
    tokens.forEach((tok, k) => {
      if (tok == '-') {
        if (lastEv) lastEv.len += 2;
      } else if (tok == '.') {
        lastEv = null;
      } else {
        lastEv = { n: noteNum(tok), len: 2 };
        steps[k * 2] = lastEv;
      }
    });
    return steps;
  });
}

/* ---------------------------------------------------------------------------
   Die Musikstücke

   Jeder Song besteht aus Teilen (parts). Ein Teil hat:
     ch   Akkorde, einer je Takt (ein Takt = 16 Sechzehntel)
     play welche Instrumente spielen (siehe INSTR unten)
     mel  optionale Melodie (Schreibweise siehe parseMelody)
   order legt die Reihenfolge der Teile fest; danach beginnt die Schleife von vorn.
   once: true = nur einmal spielen statt Schleife; fade: true an einem Teil = er blendet bis zur Stille aus.
   legato = Flächen (drone, pad, choir) gehen über den Taktstrich ineinander über, statt je Takt zu verklingen;
     die Zahl je Fläche ist ihr Lautstärke-Faktor (gehaltene Töne tragen mehr als anschwellende).
   blend / blendOut: { in, out } = eigene Überblendung in Sekunden beim Wechsel in dieses Stück bzw. aus ihm heraus.
   lead = Wellenform der Melodie, cut = Helligkeit der Melodie (Filter in Hz).
   --------------------------------------------------------------------------- */

const SONGS = {
  /* Titel: weit, kalt, geheimnisvoll. Langsam, viel Hall, Glocken über dunklen Flächen. */
  title: {
    bpm: 68,
    lead: 'triangle',
    cut: 1800,
    parts: [
      { ch: 'Am Am F F', play: 'drone pad bell wind' },
      {
        ch: 'Am F C G Am F Dm E',
        play: 'drone pad choir bell arpSlow lead',
        mel:
          'A4 - - - C5 - B4 - | A4 - - - - - . . | E5 - - - D5 - C5 - | D5 - - - - - . . |' +
          'C5 - - - B4 - A4 - | F4 - - - A4 - - - | F4 - A4 - D5 - - - | E5 - - - G#4 - - -'
      },
      { ch: 'Am F Dm E', play: 'drone pad bell heart' }
    ]
  },

  /* Sektor 1 · Brutnest: organisch und feucht. Herzschlag, Trommeln, blubberndes Arpeggio. */
  lv0: {
    bpm: 92,
    lead: 'sawtooth',
    cut: 1600,
    parts: [
      { ch: 'Dm Dm Bb A', play: 'drone heart pad wind' },
      {
        ch: 'Dm Bb Gm A Dm Bb C A',
        play: 'heart pad bass arp tom hatSoft lead',
        mel:
          'D5 - - - F5 - E5 - | D5 - - - - - . . | G5 - - - F5 - D5 - | E5 - - - - - C#5 - |' +
          'D5 - - - A5 - - - | F5 - - - D5 - - - | E5 - G5 - E5 - C5 - | C#5 - - - - - - -'
      },
      { ch: 'Gm Gm A A', play: 'heart pad choir bell tom riser' }
    ]
  },

  /* Sektor 2 · Tiefenschlund: schwerelos und weit, unter einem Sturm. Wal-artige Chöre, tiefe Halbzeit-Pauken,
     schwebendes Arpeggio und Wind. (Heißt lv3, weil lv1/lv2 schon Kerberos und Kern gehören.) */
  lv3: {
    bpm: 84,
    lead: 'triangle',
    cut: 1500,
    parts: [
      { ch: 'C#m C#m A A', play: 'drone pad choir wind bell' },
      {
        ch: 'C#m A F#m G#m C#m A B G#',
        play: 'kickHalf hatSoft bass pad arp wind lead',
        mel:
          'G#5 - - - E5 - C#5 - | B4 - - - - - . . | A4 - C#5 - E5 - - - | D#5 - - - - - . . |' +
          'E5 - - - G#5 - B5 - | A5 - - - E5 - - - | F#5 - - - D#5 - B4 - | G#4 - - - - - - -'
      },
      { ch: 'A B C#m C#m', play: 'drone pad choir bell tom riser' }
    ]
  },

  /* Sektor 3 · Station Kerberos (ab v0.5.31 bedrohlicher, passend zu den Kettenhunden): ein Zwinger aus Stahl in
     E-Moll mit verminderter Quinte (B-Dur gegen Bb), 132 BPM. Ketten rasseln über das Deck (kerbChain), der Rumpf
     ächzt und knarzt unter Last (kerbCreak), eine Hydraulikpresse stampft mit Dampfzischen auf 2 und 4 (kerbPress),
     dazu der Doppel-Kick und der treibende Sechzehntelbass. Im Mittelteil heult ein Klaxon (kerbKlaxon) über dem
     Chor, der Schlussteil marschiert ohne Lead weiter. Instrumente in js/kerbart.js. */
  lv1: {
    bpm: 132,
    lead: 'square',
    cut: 1500,
    order: [0, 1, 2, 1, 3],
    parts: [
      { ch: 'Em Em Bb Em', play: 'drone kerbCreak kerbChain kickHalf hat' },
      {
        ch: 'Em C Em Bb Em C Am B',
        play: 'kick8 kerbPress bass16 kerbChain kerbCreak clank hat lead',
        mel:
          'E5 - - - - - G5 - | F#5 - - - E5 - - - | B4 - - - E5 - G5 - | A#5 - - - - - . . |' +
          'B5 - - - A5 - G5 - | E5 - - - C5 - - - | A4 - C5 - E5 - G5 - | F#5 - - - D#5 - - -'
      },
      {
        ch: 'Am Bb Em Em Am Bb B B',
        play: 'kick kerbPress dist choir bass16 kerbKlaxon kerbChain kerbCreak stab lead',
        mel:
          'C6 - - - B5 - A5 - | A#5 - - - - - . . | G5 - - - - - E5 - | B4 - - - - - . . |' +
          'C6 - - - E6 - C6 - | A#5 - - - F5 - - - | D#5 - - - F#5 - B5 - | A#5 - - - B5 - - -'
      },
      { ch: 'Em Bb Em Bb', play: 'kick8 tom dist kerbPress kerbChain kerbCreak clank riser' }
    ]
  },

  /* Sektor 4 · Befallener Kern (ab v0.5.33 bedrohlicher, passend zur überwucherten Station): F-Phrygisch wie das
     Finale (das Ges ist die drohende kleine Sekunde), 92 BPM in schwerer Halbzeit, ein Loop von gut einer Minute.
     Der Schwarm lebt: ein nasser Herzschlag, der jeden vierten Takt stolpert, die Station atmet ein und aus, überall
     schmatzt und blubbert es. Darüber kriecht eine tiefe, lauernde Melodie in kleinen Sekunden und Tritoni, im
     dritten Teil hoch und klagend über dem Chor, zuletzt eine Oktave höher und härter.
     Instrumente nestHeart/nestBreath/nestSquelch in js/nestart.js. */
  lv2: {
    bpm: 92,
    lead: 'sawtooth',
    leadK: 1.5, // die Melodie soll tragen
    cut: 1300,
    parts: [
      {
        ch: 'Fm Fm Gb Fm',
        play: 'drone nestBreath nestHeart nestSquelch wind lead',
        mel: 'F4 - - - - - . . | Gb4 - - - F4 - - - | . . . . Gb4 - Bb4 - | F4 - - - - - . .'
      },
      {
        ch: 'Fm Db Gb C Fm Db Bbm C',
        play: 'kickHalf nestHeart nestSquelch bass dist pad lead',
        mel:
          'F4 - - - Gb4 - F4 - | Ab4 - - - G4 - F4 - | Gb4 - - - Bb4 - Db5 - | C5 - - - - - E4 - |' +
          'F4 - Ab4 - C5 - F5 - | E5 - - - Db5 - C5 - | Db5 - - - Bb4 - Gb4 - | G4 - - - E4 - . .'
      },
      {
        ch: 'Db Gb Bbm C',
        play: 'nestHeart nestBreath nestSquelch drone choir bell lead',
        mel: 'Db5 - - - - - C5 - | Bb4 - - - - - Gb4 - | F4 - - - Ab4 - Db5 - | C5 - - - - - - -'
      },
      {
        ch: 'Fm Db Gb C Fm Db Bbm C',
        play: 'kickHalf snareHalf hat nestHeart nestSquelch bass dist stab choir riser lead',
        mel:
          'F5 - - - Gb5 - F5 - | C5 - - - Db5 - C5 - | Gb5 - - - F5 - Db5 - | E5 - - - - - C5 - |' +
          'F5 - Gb5 - F5 - C5 - | Db5 - - - C5 - Ab4 - | Bb4 - Db5 - Gb5 - F5 - | E5 - - - - - . .'
      }
    ]
  },

  /* Gemeinsames Boss-Thema: schnell und treibend. Galopp-Bass, durchgehende Hi-Hats, zweiter Teil einen Halbton höher. */
  boss: {
    bpm: 150,
    lead: 'sawtooth',
    cut: 2600,
    order: [0, 1, 2, 1],
    parts: [
      { ch: 'Am Am Am Am', play: 'kick bass16 hat16 clank riser' },
      {
        ch: 'Am F G E Am F Dm E',
        play: 'kick snare hat16 bass16 arp16 pad lead',
        mel:
          'A5 - A5 C6 - B5 A5 - | F5 - A5 - C6 - A5 - | G5 - B5 - D6 - B5 - | G#5 - - - E5 - - - |' +
          'A5 - A5 C6 - B5 A5 - | F5 - A5 - C6 - D6 - | D6 - F6 - E6 - D6 - | B5 - - - G#5 - - -'
      },
      {
        ch: 'Bbm Gb Ab F',
        play: 'kick snare hat16 bass16 choir clank lead',
        mel: 'Bb5 - - - Db6 - C6 - | Bb5 - - - Gb5 - - - | Ab5 - C6 - Eb6 - C6 - | A5 - - - - - - -'
      }
    ]
  },

  /* Finale (Schwarmherz, ab v0.6.38 episch): eigenes Thema in drei Stücken, eines je Phase (js/heart.js wechselt
     beim Phasenwechsel, setSong blendet über). Ein Leitmotiv zieht sich durch alle drei: die kleine Sekunde nach
     oben, dann Quinte und Sexte (in F: F–Ges–C–Des, Antwort As–Ges–As–F). Der große Chor singt es (heartVox), in
     Phase 1 nur den Anfang, in Phase 2 die halbe Linie, in Phase 3 voll mit Blech und Lead. Darunter Pauken,
     Blechbläser-Schläge, Herzschlag und der verzerrte Bass-Drone. Jede Phase ist schneller und einen Halbton höher
     (F, Fis, G, alle phrygisch). Instrumente heartChoir/heartVox/heartBrass/heartTimp in js/heartart.js. */

  /* Phase 1, Kühlung: 152 BPM, F-Phrygisch, schwer und lauernd; der Chor singt nur den Anfang des Motivs. */
  final1: {
    bpm: 152,
    lead: 'sawtooth',
    cut: 1800,
    order: [0, 1, 2, 1],
    parts: [
      {
        ch: 'Fm Fm Gb Fm',
        play: 'kick heart dist heartChoir heartTimp riser heartVox',
        mel: 'F4 - - - Gb4 - - - | . . . . . . . . | F4 - - - Gb4 - - - | . . . . . . . .'
      },
      {
        ch: 'Fm Gb Fm C Fm Gb Db C',
        play: 'kick snare hat16 heart bass16 dist heartBrass heartChoir heartTimp heartVox',
        mel:
          'F5 - - - Gb5 - - - | . . . . . . . . | F5 - - - Gb5 - - - | . . . . E5 - - - |' +
          'F5 - - - Gb5 - - - | . . . . . . . . | F5 - - - Gb5 - - - | C5 - - - - - - -'
      },
      { ch: 'Db Bbm Gb C', play: 'kick snare hat16 heart bass16 heartBrass heartChoir heartTimp bell' }
    ]
  },

  /* Phase 2, Zerrissen: 164 BPM, Fis-Phrygisch, Doppel-Kick und Arpeggio; der Chor singt die halbe Linie. */
  final2: {
    bpm: 164,
    lead: 'sawtooth',
    cut: 2600,
    order: [0, 1, 1, 2],
    parts: [
      {
        ch: 'F#m F#m G F#m',
        play: 'kick8 heart bass16 dist heartBrass hat16 heartTimp riser heartVox',
        mel: 'F#5 - - - G5 - - - | C#6 - - - - - . . | F#5 - - - G5 - - - | C#6 - - - D6 - C#6 -'
      },
      {
        ch: 'F#m G F#m C# F#m G D C#',
        play: 'kick8 snare hat16 heart bass16 arp16 dist heartBrass heartChoir heartTimp heartVox',
        mel:
          'F#5 - - - G5 - - - | C#6 - - - D6 - C#6 - | . . . . . . . . | F5 - - - G#5 - - - |' +
          'F#5 - - - G5 - - - | C#6 - - - D6 - C#6 - | A5 - - - D6 - - - | C#6 - - - F5 - - -'
      },
      { ch: 'D C# D C#', play: 'kick8 snare hat16 bass16 dist heartChoir heartTimp heartBrass tom bell' }
    ]
  },

  /* Phase 3, das nackte Herz: 176 BPM, G-Phrygisch, alles auf einmal; das Leitmotiv voll mit Chor, Blech und Lead.
     Der Mittelteil fällt kurz in ein dunkles Loch aus Chor, Pauken und Glocken, bevor es wieder losrast. */
  final3: {
    bpm: 176,
    lead: 'sawtooth',
    cut: 3000,
    order: [0, 1, 2, 1],
    parts: [
      {
        ch: 'Gm Ab Gm Ab',
        play: 'kick8 snare hat16 heart bass16 dist heartBrass heartChoir heartTimp riser heartVox lead',
        mel: 'G5 - - - Ab5 - - - | D6 - - - Eb6 - D6 - | Bb5 - - - Ab5 - Bb5 - | G5 - - - - - - -'
      },
      {
        ch: 'Gm Ab Eb D Gm Ab Cm D',
        play: 'kick8 snare hat16 heart bass16 arp16 dist stab heartBrass heartChoir heartTimp heartVox lead',
        mel:
          'G5 - - - Ab5 - - - | D6 - - - Eb6 - D6 - | Bb5 - - - Ab5 - Bb5 - | A5 - - - F#5 - D5 - |' +
          'G5 - - - Ab5 - - - | D6 - - - Eb6 - D6 - | G6 - - - F6 - Eb6 - | D6 - - - - - - -'
      },
      {
        ch: 'Ab Ab Gm Gm',
        play: 'kick heart dist heartChoir heartTimp bell tom riser heartVox',
        mel: 'Eb6 - - - D6 - - - | Ab5 - - - G5 - - - | D6 - - - Eb6 - D6 - | G5 - - - - - - -'
      }
    ]
  },

  /* Bonus-Etappen (js/bonus.js): flott und verspielt wie eine Jagd nach Punkten, D-Dur. Treibende Sechzehntel,
     hüpfende Melodie, im Mittelteil Glocken und Chor; klar heller als das Boss-Thema, damit man sofort hört:
     jetzt gibt es etwas zu holen. */
  bonus: {
    bpm: 132,
    lead: 'square',
    cut: 2400,
    order: [0, 1, 2, 1],
    parts: [
      { ch: 'Bm G D A', play: 'kick hat16 bass16 arp16 riser' },
      {
        ch: 'D A Bm G D A G A',
        play: 'kick snare hat16 bass16 arp16 pad lead',
        mel:
          'F#5 - A5 - D6 - A5 - | E5 - - - C#6 - A5 - | F#5 - D5 - B5 - D6 - | B5 - - - G5 - . . |' +
          'F#5 - A5 - D6 - F#6 - | E6 - - - C#6 - A5 - | B5 - D6 - G5 - B5 - | A5 - - - - - . . '
      },
      {
        ch: 'G A F#m Bm',
        play: 'kickHalf snare hat bass16 bell choir lead',
        mel: 'D6 - B5 - G5 - B5 - | C#6 - - - E6 - - - | F#6 - E6 - C#6 - A5 - | B5 - - - - - - - '
      }
    ]
  },

  /* Sektor · Frostschweif: kalt, gläsern und weit. Gläserne Glockentöne im Dreierrhythmus gegen den Takt,
     Halbzeit-Trommeln, schwebende Flächen und ein klarer Dreieck-Lead in Fis-Moll. */
  lv4: {
    bpm: 100,
    lead: 'triangle',
    cut: 2200,
    parts: [
      { ch: 'F#m F#m D E', play: 'drone pad glass wind' },
      {
        ch: 'F#m D A E F#m D Bm C#',
        play: 'kickHalf hatSoft bass pad glass arp lead',
        mel:
          'C#6 - - - A5 - B5 - | C#6 - - - - - . . | D6 - - - C#6 - A5 - | B5 - - - G#5 - - - |' +
          'F#5 - A5 - C#6 - E6 - | D6 - - - A5 - - - | B5 - D6 - C#6 - B5 - | C#6 - - - G#5 - - -'
      },
      { ch: 'D E C#m F#m', play: 'drone pad choir glass bell tom riser' }
    ]
  },

  /* Sektor · Schiffsfriedhof (ab v0.5.30 bedrohlicher, passend zu den Wiedergängern): B-Phrygisch (das Ces klingt
     als H), 84 BPM, ein Loop von knapp einer Minute. Ein Totenmarsch aus Rumpfschlägen gegen riesigen Stahl,
     Ketten werden über Metall gezogen und fallen schwer, der Rumpf ächzt und knarzt, irgendwo piept ein
     Peilsender noch sein SOS. Über allem trägt eine hohle, klagende Melodie durch alle Teile, im Mittelteil
     hoch über Chor, Sonar und Notruf.
     Instrumente hulkHull/hulkChain/hulkCreak/hulkSignal in js/hulkart.js. */
  lv5: {
    bpm: 84,
    lead: 'triangle',
    leadK: 1.8, // die Melodie trägt das Stück, darum lauter als in den übrigen Sektoren
    cut: 1000,
    parts: [
      {
        ch: 'Bbm Bbm B Bbm',
        play: 'drone hulkCreak hulkSignal hulkChain wind lead',
        mel: 'Bb4 - - - Db5 - C5 - | Bb4 - - - - - . . | B4 - - - Db5 - Eb5 - | Db5 - - - C5 - - -'
      },
      {
        ch: 'Bbm B Bbm Gb Ebm B Bbm F',
        play: 'hulkHull hulkChain hulkCreak drone bass dist radio lead',
        mel:
          'F5 - - - Db5 - Bb4 - | F#5 - - - Eb5 - B4 - | F5 - - - Db5 - Bb4 - | Db5 - C5 - Bb4 - Ab4 - |' +
          'Bb4 - - - Eb5 - Gb5 - | F#5 - - - D#5 - B4 - | Db5 - - - F5 - Bb5 - | A5 - - - - - C5 -'
      },
      {
        ch: 'Gb B Bbm F',
        play: 'hulkHull hulkChain hulkCreak hulkSignal choir sonar lead',
        mel: 'Bb5 - - - - - Ab5 - | F#5 - - - - - D#5 - | F5 - - - Db5 - - - | C5 - - - - - . .'
      },
      {
        ch: 'Bbm B Bbm Bbm',
        play: 'hulkHull hulkChain hulkCreak drone dist riser lead',
        mel: 'Bb4 - Db5 - F5 - Db5 - | B4 - D#5 - F#5 - D#5 - | Bb4 - Db5 - F5 - Bb5 - | F5 - - - - - - -'
      }
    ]
  },

  lv6: {
    bpm: 126,
    lead: 'sawtooth',
    cut: 1700,
    order: [0, 1, 2, 1, 3],
    parts: [
      { ch: 'Em Em F Em', play: 'drone smeltBellows smeltHammer ember kickHalf' },
      {
        ch: 'Em F Em D Em F G F',
        play: 'kick8 snare smeltChug smeltHammer anvil ember lead',
        mel:
          'E5 - - - F5 - E5 - | D5 - - - - - . . | B4 - - - E5 - G5 - | F#5 - - - - - . . |' +
          'G5 - - - F5 - E5 - | F5 - - - A5 - - - | B5 - A5 - G5 - F5 - | E5 - - - - - - -'
      },
      {
        ch: 'C D Em Em C D F Em',
        play: 'kick snare dist choir smeltChug smeltHammer anvil stab lead',
        mel:
          'G5 - - - - - E5 - | A5 - - - F#5 - - - | B5 - - - - - . . | B5 - C6 - B5 - G5 - |' +
          'G5 - - - - - E5 - | A5 - - - F#5 - D5 - | F5 - - - - - E5 - | E5 - - - - - - -'
      },
      { ch: 'Em F Em F', play: 'kick8 tom dist smeltBellows smeltHammer smeltChug anvil riser' }
    ]
  },

  /* Sektor · Singularität (ab v0.5.27 bedrohlicher, passend zum Horizontfresser): G-Phrygisch, 72 BPM, ein Loop
     von gut einer Minute. Ein tiefer Drone wird alle zwei Takte ins Loch gesogen (schwillt an, rutscht nach unten,
     reißt ab), darunter schlägt ein verzerrter, stolpernder Herzschlag. Gezeitenrauschen stürzt nach innen, ein
     hoher Ton gleitet als Rotverschiebung nach unten. Der Lead bleibt tief und dunkel, der Mittelteil lässt das
     Herz fast allein unter dem Chor schlagen. Instrumente spagHeart/spagSuck/spagRush/spagShift in js/spagart.js. */
  lv7: {
    bpm: 72,
    lead: 'sawtooth',
    cut: 850,
    parts: [
      { ch: 'Gm Gm Ab Gm', play: 'spagSuck spagHeart spagShift wind' },
      {
        ch: 'Gm Ab Gm Eb Cm Ab Gm D',
        play: 'spagSuck spagHeart drone dist stretch spagRush spagShift lead',
        mel:
          'G4 - - - - - Ab4 - | G4 - - - - - . . | D5 - - - - - C5 - | Bb4 - - - - - . . |' +
          'C5 - - - Eb5 - D5 - | Ab4 - - - - - - - | G4 - - - Bb4 - A4 - | F#4 - - - - - - -'
      },
      { ch: 'Ab Gm Ab D', play: 'spagSuck spagHeart choir stretch spagRush spagShift' },
      { ch: 'Gm Ab Gm Gm', play: 'spagSuck spagHeart drone dist spagShift riser' }
    ]
  },

  /* Sektor · Trugbild-Bastion (ab v0.5.36 bedrohlicher, passend zu den Maskenträgern): C-Moll mit hartem H und
     phrygischem Des, 104 BPM, ein Loop von gut einer Minute. Ein Chor aus kalten, synthetischen Stimmen singt
     Vokale, die sich langsam verformen, und bricht immer wieder stotternd ab; darunter tickt ein Uhrwerk als
     Herzschlag der Maschine, und die Beats zerreißen in Bildfehlern (Wiederholer, Bandstopp). Der Mittelteil zeigt
     kurz ein schöneres Gesicht in As-Dur, bevor die Maske wieder fällt.
     Instrumente masqVox/masqTick/masqStutter in js/masqart.js. */
  lv11: {
    bpm: 104,
    lead: 'square',
    cut: 1500,
    order: [0, 1, 2, 1, 3],
    parts: [
      { ch: 'Cm Cm Ab G', play: 'masqTick masqVox drone wind' },
      {
        ch: 'Cm Ab Cm G Cm Fm Db G',
        play: 'kick snare masqStutter masqTick bass16 masqVox arp16 lead',
        mel:
          'G5 - - - Ab5 - G5 - | Eb5 - - - - - . . | C5 - D5 - Eb5 - G5 - | B4 - - - - - . . |' +
          'G5 - - - C6 - B5 - | Ab5 - - - F5 - - - | G5 - Ab5 - G5 - F5 - | Eb5 - D5 - B4 - - -'
      },
      {
        ch: 'Ab Eb Fm G',
        play: 'masqVox choir bell masqTick glitch kickHalf lead',
        mel: 'C6 - - - Bb5 - Ab5 - | G5 - - - - - Eb5 - | F5 - Ab5 - C6 - Db6 - | B5 - - - - - - -'
      },
      { ch: 'Cm Db Cm G', play: 'kick8 masqStutter masqTick dist masqVox riser' }
    ]
  },

  /* Sektor · Vorläufergruft (ab v0.5.37 neu): Ritual der Gebundenen. Langsam und feierlich, D-Phrygisch (Es über
     D), der Schlussteil mit A-Dur als dunkle Dominante. Steingongs auf der Eins, eine Totenglocke jeden zweiten
     Takt, ein flüsternder Chor aus den Wänden, eine Knochenrassel im Ritualrhythmus 3-3-2 und darüber eine
     klagende Melodie, die im letzten Teil zum Schlachtgesang wird. 76 BPM, 4 Teile 4+8+4+4 Takte, Schleife ~63 s.
     Instrumente cryptGong/cryptToll/cryptWhisper/cryptRattle in js/cryptart.js. */
  lv10: {
    bpm: 76,
    lead: 'triangle',
    leadK: 1.6, // die Melodie trägt das Stück
    cut: 1500,
    parts: [
      // Erwachen: nur Gong, Flüstern und Wind, die Glocke ruft
      { ch: 'Dm Eb Dm Dm', play: 'drone cryptGong cryptToll cryptWhisper wind' },
      // Prozession: Rassel und Trommeln setzen ein, Klage über dem Chor
      {
        ch: 'Dm Eb Dm Cm Bb Eb Dm Dm',
        play: 'drone cryptGong cryptRattle cryptWhisper tom choir lead',
        mel:
          'D5 - - - Eb5 - D5 - | C5 - - - - - . . | F5 - - - Eb5 - D5 - | Eb5 - - - C5 - . . |' +
          'D5 - - - F5 - Bb5 - | A5 - - - G5 - Eb5 - | F5 - Eb5 - D5 - C5 - | D5 - - - - - - -'
      },
      // Die Gruft: Glocke und gläserne Runen, die Melodie steigt in die Höhe
      {
        ch: 'Gm Eb Cm A',
        play: 'cryptToll cryptWhisper glass bell choir pad lead',
        mel: 'Bb5 - - - A5 - G5 - | Eb5 - - - - - G5 - | C6 - - - Bb5 - A5 - | C#5 - - - E5 - A5 -'
      },
      // Schlachtgesang: Gong auf jedem Schlag doppelt, Kick, Rassel, die Melodie wird hart und kurz
      {
        ch: 'Dm Eb Dm A',
        play: 'cryptGong cryptToll cryptRattle kickHalf tom bass choir riser lead',
        mel: 'D5 - D5 - F5 - Eb5 - | D5 - Bb4 - C5 - D5 - | F5 - A5 - G5 - F5 - | E5 - C#5 - A4 - - -'
      }
    ]
  },

  /* Sektor · Sonnenkorona (ab v0.5.39 bedrohlicher, passend zu den Geblendeten): die Sonnenmesse. E-Phrygisch mit
     großer Terz (E-Dur über F: gleißend und fremd zugleich, klar anders als das dunkle D-Phrygisch der Gruft),
     84 BPM, ein Loop von knapp einer Minute. Eine Kathedralenorgel in vollen Registern, ein brummender Chor auf
     "ah", jeden zweiten Takt die Totenglocke und eine schwere Prozessionspauke, darunter atmet der Stern mit tiefem
     Brausen. Die Melodie singt wie ein Choral, im dritten Teil hoch über Orgel und Chor.
     Instrumente glareOrgan/glareChoir/glareKnell/glareDrum/glareRoar in js/glareart.js. */
  lv8: {
    bpm: 84,
    lead: 'triangle',
    leadK: 1.6, // der Choral trägt das Stück
    cut: 1600,
    parts: [
      {
        ch: 'E F E Dm',
        play: 'glareRoar glareChoir glareKnell drone lead',
        mel: 'E5 - - - F5 - E5 - | D5 - - - E5 - - - | G#5 - - - F5 - E5 - | D5 - - - - - . .'
      },
      {
        ch: 'E F Dm E E Am G#dim E',
        play: 'glareOrgan glareDrum glareKnell glareChoir bass lead',
        mel:
          'B5 - - - A5 - G#5 - | A5 - - - F5 - - - | F5 - - - D5 - A4 - | G#4 - - - - - . . |' +
          'E5 - G#5 - B5 - - - | C6 - - - A5 - E5 - | D5 - - - F5 - G#5 - | E5 - - - - - - -'
      },
      {
        ch: 'C F Dm E',
        play: 'glareOrgan glareRoar glareChoir glareDrum glareKnell dist riser lead',
        mel: 'E6 - - - D6 - C6 - | C6 - - - A5 - - - | D6 - - - C6 - B5 - | G#5 - - - - - . .'
      },
      {
        ch: 'E F E E',
        play: 'glareOrgan glareKnell glareChoir glareRoar drone lead',
        mel: 'E5 - G#5 - F5 - E5 - | F5 - - - D5 - - - | E5 - - - B4 - D5 - | E5 - - - - - - -'
      }
    ]
  },

  /* Sternenkarte: Weite und Aufbruch, E-Dur. Ruhige Flächen, Glocken und langsames Arpeggio, dazu eine
     offene Melodie; der zweite Teil bringt Chor und gläserne Töne, ohne Schlagzeug, damit man in Ruhe wählt. */
  map: {
    bpm: 76,
    lead: 'triangle',
    cut: 1800,
    parts: [
      {
        ch: 'E B C#m A E B A B',
        play: 'drone pad bell arpSlow wind lead',
        mel:
          'B4 - - - E5 - F#5 - | G#5 - - - - - . . | E5 - - - C#5 - E5 - | F#5 - - - - - . . |' +
          'G#5 - - - B5 - - - | F#5 - - - D#5 - - - | E5 - C#5 - A4 - C#5 - | B4 - - - - - - -'
      },
      { ch: 'A B G#m C#m', play: 'drone pad choir glass bell' }
    ]
  },

  /* Händler Quoll: entspannt, ein wenig zwielichtig. Wandernder Bass, Glocken, leise Hi-Hats. */
  shop: {
    bpm: 90,
    lead: 'square',
    cut: 1400,
    parts: [
      {
        ch: 'C Am F G C Am Dm G',
        play: 'bassWalk hatSoft bell arpSlow lead',
        mel:
          'E5 - G5 - C6 - - - | C6 - B5 - A5 - - - | A5 - C6 - F5 - - - | G5 - - - - - . . |' +
          'E5 - G5 - C6 - E6 - | D6 - C6 - A5 - - - | F5 - A5 - D6 - C6 - | B5 - - - - - - -'
      },
      { ch: 'F G Em Am', play: 'bassWalk hatSoft pad bell' }
    ]
  },

  /* Sieg: hell und triumphal. Volles Schlagzeug, Fanfaren-Melodie, zum Schluss ein großer Anlauf. */
  win: {
    bpm: 116,
    lead: 'square',
    cut: 2600,
    parts: [
      {
        ch: 'C G Am F C G F G',
        play: 'kick snare hat pad bass arp lead',
        mel:
          'G5 - - - E5 - G5 - | D6 - - - B5 - - - | C6 - - - A5 - E5 - | F5 - A5 - C6 - - - |' +
          'G5 - - - E5 - G5 - | D6 - - - B5 - G5 - | A5 - C6 - F6 - - - | D6 - - - - - - -'
      },
      { ch: 'Am F C G', play: 'pad choir bell arp kick' },
      {
        ch: 'F G C C',
        play: 'kick snare hat pad bass arp lead riser',
        mel: 'A5 - C6 - F6 - - - | D6 - - - B5 - - - | C6 - - - - - - - | . . . . . . . .'
      }
    ]
  },

  /* Abspann: warm und ein wenig wehmütig, F-Dur. Ruhiger Beginn, dann Halbzeit-Schlagzeug, zum Schluss voller Refrain. */
  credits: {
    bpm: 96,
    lead: 'triangle',
    cut: 2000,
    parts: [
      { ch: 'F C Dm Bb', play: 'drone pad bell arpSlow wind' },
      {
        ch: 'F C Dm Bb F C Bb C',
        play: 'kickHalf hatSoft bass pad arp lead',
        mel:
          'A4 - C5 - F5 - - - | E5 - - - C5 - G4 - | A4 - - - D5 - F5 - | D5 - - - - - . . |' +
          'C5 - A4 - F5 - - - | G5 - - - E5 - C5 - | D5 - - - F5 - Bb5 - | A5 - - - G5 - - -'
      },
      {
        ch: 'Dm Bb F C Dm Bb Gm C',
        play: 'kick snare hat bass pad choir arp lead',
        mel:
          'F5 - - - E5 - D5 - | D5 - - - F5 - - - | C5 - - - A4 - C5 - | E5 - - - G5 - - - |' +
          'A5 - - - G5 - F5 - | F5 - - - D5 - Bb4 - | Bb4 - D5 - G5 - - - | E5 - - - - - . . '
      },
      {
        ch: 'Bb C F F',
        play: 'pad choir bell arpSlow lead riser',
        mel: 'D5 - F5 - Bb5 - - - | G5 - - - E5 - - - | F5 - - - - - - - | . . . . . . . .'
      }
    ]
  },

  /* Story-Vorspann (js/story.js), Bilder 1–4: bedrohlich, d-Phrygisch (Es-Dur-Akkord über d), 76 BPM.
     Je Bild genau drei Takte (die Bilder richten ihre Länge danach), der dritte Takt atmet jeweils aus
     (nur Dröhnen und Hall). Erst Wind und Funk, dann ein Herzschlag, beim Fall der Station Chor und eine
     dunkle Melodie, im Hangar baut sich alles bis zu einem Anlauf auf; danach folgt eine stille Pause. */
  prolog: {
    bpm: 76,
    lead: 'sawtooth',
    cut: 1100,
    legato: { drone: 0.6, pad: 0.6, choir: 0.6 }, // sonst fiele die Musik an jedem Bildwechsel in ein Loch
    blend: { in: 2.2, out: 2.8 },
    parts: [
      // Bild 1 · Kerberos-System: leer und kalt
      { ch: 'Dm Eb', play: 'drone wind radio sonar' },
      { ch: 'Dm', play: 'drone wind pad' },
      // Bild 2 · Frachter: unter der Stille beginnt etwas zu schlagen
      { ch: 'Dm Eb', play: 'drone pad heart radio glass' },
      { ch: 'Dm', play: 'drone heart pad' },
      // Bild 3 · Das System verstummt: Chor, schwere Schläge, fallende Melodie, dann vor allem der Chor
      {
        ch: 'Bb A',
        play: 'drone pad choir heart kickHalf bass lead',
        mel: 'F5 - - - E5 - D5 - | C#5 - - - - - . . '
      },
      { ch: 'A', play: 'drone choir heart' },
      // Bild 4 · Hangar: Spannung steigt, Sechzehntel-Bass, Wirbel und ein Anlauf, der direkt in den Start mündet
      { ch: 'Gm A A', play: 'pad choir kick snareHalf tom bass16 arp16 riser' }
    ]
  },

  /* Story-Vorspann, Bild 5 (Start): treibend wie ein Sektor, 136 BPM, vier Takte (gleich lang wie die anderen Bilder),
     spielt nur einmal und führt mit einem Anlauf direkt in die Musik des ersten Sektors. */
  prologLaunch: {
    bpm: 136,
    lead: 'square',
    cut: 2600,
    once: true,
    blend: { in: 0.1, out: 2 }, // setzt genau auf dem Schlag ein, der Hangar klingt darunter aus
    blendOut: { in: 0.12, out: 2.5 }, // der erste Sektor setzt auf dem Schlag ein, der Nachhall liegt darunter
    legato: { drone: 1, pad: 1.4, choir: 1 },
    parts: [
      {
        ch: 'Dm Bb C A',
        play: 'kick snare hat16 bass16 arp16 pad lead riser',
        mel: 'D5 - F5 - A5 - D6 - | D6 - - - C6 - Bb5 - | C6 - - - G5 - E5 - | A5 - - - - - - - '
      }
    ]
  },

  /* Story-Epilog (js/story.js), Bilder 1–3 (3 + 3 + 4 Takte): erst feierlich (d-Moll), dann warm und
     heimkehrend in F-Dur, 76 BPM; geht ohne Pause in die Credits über. */
  epilog: {
    bpm: 76,
    lead: 'triangle',
    cut: 1800,
    legato: { drone: 0.45, pad: 1, choir: 0.3 },
    blend: { in: 1.5, out: 2.5 },
    blendOut: { in: 1.2, out: 3 }, // weich in den Abspann
    parts: [
      { ch: 'Dm Bb F C', play: 'drone pad bell choir wind' },
      { ch: 'Dm', play: 'drone choir pad' }, // kurz Luft holen vor der Heimkehr-Melodie
      {
        ch: 'F C Dm Bb F C Bb C',
        play: 'kickHalf hatSoft bass pad arpSlow lead',
        mel:
          'C5 - F5 - A5 - - - | G5 - - - E5 - C5 - | D5 - F5 - A5 - - - | F5 - - - - - . . |' +
          'C5 - F5 - A5 - C6 - | Bb5 - - - G5 - E5 - | D5 - F5 - Bb5 - - - | A5 - - - G5 - - -'
      }
    ]
  },

  /* Story-Twist nach den Credits (die Spore): düster, 60 BPM, Herzschlag im Takt der pulsierenden Spore,
     vier Takte, spielt nur einmal und blendet in den letzten zwei Takten bis zur Stille aus. */
  epilogEnd: {
    bpm: 60,
    lead: 'sine',
    cut: 900,
    once: true,
    parts: [
      { ch: 'Dm Dm', play: 'drone pad heart glass sonar', mel: 'A4 - - - - - Bb4 - | A4 - - - - - - - ' },
      { ch: 'Bbdim A', play: 'drone pad heart glass wind lead', mel: 'A4 - - - - - - - | . . . . . . . . ', fade: true }
    ]
  },

  /* Game Over: langsam und traurig, fallende Melodie, kein Schlagzeug, nur Flächen, Glocken und Wind. */
  over: {
    bpm: 54,
    lead: 'triangle',
    cut: 1200,
    parts: [
      {
        ch: 'Am Em F C Dm Am F E',
        play: 'drone pad bell choir wind lead',
        mel:
          'E5 - - - - - D5 - | B4 - - - - - - - | C5 - - - A4 - - - | G4 - - - - - - - |' +
          'F4 - - - A4 - D5 - | C5 - - - - - - - | C5 - - - B4 - A4 - | G#4 - - - - - - -'
      }
    ]
  }
};

/* ---------------------------------------------------------------------------
   Boss-Themen mit drei Teilen (ab v0.6.38)

   Jeder Endboss hat ein eigenes Thema (Name 'boss_<bk>', eingetragen als bossSong in LV, js/core.js). Ein Thema
   ist EIN Song mit drei Teilen, einer je Kampfphase, die sich steigern (lauernd, dichter, alles). stages legt je
   Teil fest, welche parts in welcher Reihenfolge schleifen und in welchem Tempo:
     stages: [{ bpm: 144, order: [0, 1] }, { bpm: 152, order: [2, 3] }, { bpm: 160, order: [4, 5] }]
   bossSongAdd() trägt daraus drei Einträge ein: 'boss_x' (Teil 1), 'boss_x_2' und 'boss_x_3'. Jeder Teil hat
   damit seine eigene Schleife (und seine eigene Musikdatei in assets/music), der Phasenwechsel blendet über
   (bossSongStage, gerufen von der Boss-Datei, wenn die Schwelle erreicht ist).
   Die Themen selbst stehen in den Art-Dateien der Sektoren neben ihren Instrumenten (z. B. js/abyssart.js).
   --------------------------------------------------------------------------- */

/** Trägt ein Boss-Thema mit seinen drei Teilen in SONGS ein (siehe oben). */
function bossSongAdd(name, def) {
  def.stages.forEach((sg, k) => {
    // Alle Teile teilen sich parts, lead und cut; nur Tempo und Reihenfolge unterscheiden sich
    SONGS[k ? name + '_' + (k + 1) : name] = Object.assign({}, def, { bpm: sg.bpm, order: sg.order, stage: k + 1 });
  });
}

/**
 * Phasenwechsel eines Endbosses: springt im Boss-Thema des Sektors auf Teil n (1–3). Nur wenn gerade dieses Thema
 * läuft (nicht während Sequenzen oder Stille); ohne eigenes Thema (gemeinsames 'boss') passiert nichts.
 * Der Gast bekommt den neuen Namen über den Snapshot (mu in js/net.js).
 */
function bossSongStage(n) {
  const base = typeof PAL != 'undefined' && PAL && PAL.bossSong;
  if (!base || !SONGS[base] || !SONGS[base].stages) return;
  if (song != base && song.indexOf(base + '_') != 0) return; // gerade läuft etwas anderes
  const next = n > 1 ? base + '_' + n : base;
  if (SONGS[next]) setSong(next);
}

/** Bereits gelesene Songs (Akkorde und Melodien werden nur einmal ausgewertet). */
const SONG_CACHE = {};

/**
 * Wandelt einen Song aus SONGS in eine Liste von Takten um:
 * je Takt Akkord, Instrumente, Melodie und ob es der letzte Takt eines Teils ist.
 */
function compileSong(name) {
  if (SONG_CACHE[name]) return SONG_CACHE[name];
  const def = SONGS[name] || SONGS.title,
    bars = [];
  const order = def.order || def.parts.map((p, k) => k);
  for (const pi of order) {
    const part = def.parts[pi],
      chords = part.ch.trim().split(/\s+/),
      mel = part.mel ? parseMelody(part.mel) : [],
      play = new Set(part.play.trim().split(/\s+/));
    chords.forEach((c, b) => {
      // fade: Lautstärke fällt über den Teil gleichmäßig von 1 auf 0 (k0 am Taktanfang, k1 am Taktende)
      const k0 = part.fade ? 1 - b / chords.length : 1,
        k1 = part.fade ? 1 - (b + 1) / chords.length : 1;
      bars.push({ chord: parseChord(c), play, mel: mel[b] || null, last: b == chords.length - 1, k0, k1 });
    });
  }
  return (SONG_CACHE[name] = {
    def,
    bars,
    stepDur: 60 / def.bpm / 4, // Länge eines Sechzehntels in Sekunden
    steps: bars.length * 16 // Schleifenlänge in Sechzehnteln
  });
}

/** Lautstärke der einzelnen Instrumente (zum Abmischen hier drehen). */
const MIX = {
  drone: 0.14,
  pad: 0.024,
  choir: 0.03,
  bell: 0.06,
  arp: 0.035,
  arp16: 0.024,
  arpSlow: 0.05,
  bass: 0.12,
  bass16: 0.1,
  bassWalk: 0.17,
  heart: 0.5,
  kick: 0.7,
  snare: 0.3,
  hat: 0.08,
  tom: 0.35,
  clank: 0.1,
  wind: 0.05,
  riser: 0.1,
  lead: 0.045,
  glass: 0.03,
  creak: 0.05,
  radio: 0.035,
  sonar: 0.05,
  anvil: 0.07,
  ember: 0.05,
  gpulse: 0.45,
  stretch: 0.03,
  dist: 0.06,
  stab: 0.045,
  glitch: 0.03,
  shine: 0.03
};

/**
 * Zusätzliche Instrumente aus Sektordateien (ab v0.4.42): fn(on, c) wird in playStep je Sechzehntel gerufen,
 * on(name) sagt, ob das Instrument im Takt spielt, c = { t, st, dur, barLen, barNo, root, bass, iv, MX, ev }
 * (ev = Melodie-Ereignis auf diesem Sechzehntel, ab v0.6.38).
 * Lautstärken tragen die Dateien selbst in MIX ein.
 */
const INSTR_EXT = [];

/** MIX mit allen Lautstärken mal k (für Teile, die ausblenden). */
function mixScaled(k) {
  const out = {};
  for (const n in MIX) out[n] = MIX[n] * k;
  return out;
}

/**
 * Spielt ein Sechzehntel des Songs name zum Zeitpunkt t.
 * i = laufende Nummer des Sechzehntels seit Songbeginn.
 */
function playStep(name, i, t) {
  const S = compileSong(name),
    dur = S.stepDur,
    barLen = dur * 16,
    barNo = Math.floor(i / 16) % S.bars.length,
    bar = S.bars[barNo],
    st = i % 16, // Position im Takt (0–15)
    on = k => bar.play.has(k),
    { root, bass, iv } = bar.chord,
    // Ausblenden (Teil mit fade): alle Instrumente leiser, gleitend über den Takt (sonst gilt MIX unverändert)
    fadeK = bar.k0 + (bar.k1 - bar.k0) * (st / 16),
    MX = fadeK >= 1 ? MIX : mixScaled(fadeK);

  // Zu jedem Taktbeginn die Melodie-Helligkeit des Songs setzen (im Export teilen sich alle Songs die Filter)
  if (st == 0) leadF.frequency.setValueAtTime(S.def.cut || 2400, t);

  /* --- Flächen, einmal je Takt --- */
  if (st == 0 && S.def.legato) {
    const att = barLen * 0.35,
      K = S.def.legato;
    if (on('drone')) heldTone(mtof(bass), t, barLen, 'triangle', MX.drone * K.drone, bassF, att);
    for (const [k, up, type] of [['pad', 0, 'sawtooth'], ['choir', 12, 'triangle']])
      if (on(k))
        for (const n of iv)
          for (const det of [1.004, 0.996]) heldTone(mtof(root + up + n) * det, t, barLen, type, MX[k] * K[k], padF, att);
  } else if (st == 0) {
    if (on('drone')) tone(mtof(bass), t, barLen * 1.05, 'triangle', MX.drone, bassF, 0, barLen * 0.3);
    if (on('pad'))
      for (const n of iv) chorus(mtof(root + n), t, barLen * 1.05, 'sawtooth', MX.pad, padF, barLen * 0.35);
    if (on('choir'))
      for (const n of iv) chorus(mtof(root + 12 + n), t, barLen * 1.1, 'triangle', MX.choir, padF, barLen * 0.5);
  }
  if (st == 0) {
    if (on('wind')) sweep(t, barLen, MX.wind, 300 + (barNo % 3) * 150, 900 - (barNo % 2) * 300, padF);
    if (on('riser') && bar.last) sweep(t, barLen, MX.riser, 400, 5000, musG);
  }

  /* --- Glocken: zwei Schläge je Takt, wechselnde Akkordtöne --- */
  if (on('bell') && (st == 0 || st == 10))
    bell(mtof(root + 24 + iv[(barNo + st) % 3]), t, barLen * 0.9, MX.bell, bellG);

  /* --- Arpeggios --- */
  if (on('arp') && st % 2 == 0) {
    // Achtel aufwärts: Grundton, Terz, Quinte, Oktave
    const n = [iv[0], iv[1], iv[2], 12][(st / 2) % 4];
    tone(mtof(root + 12 + n), t, dur * 1.8, 'triangle', MX.arp, leadF);
  }
  if (on('arp16')) {
    // Sechzehntel auf und ab
    const n = [iv[0], iv[1], iv[2], 12, iv[2], iv[1]][st % 6];
    tone(mtof(root + 12 + n), t, dur * 0.9, 'square', MX.arp16, leadF);
  }
  if (on('arpSlow') && st % 4 == 0) {
    // Viertel, lang klingend, weich
    const n = [iv[0], iv[2], 12, iv[1]][st / 4];
    tone(mtof(root + 12 + n), t, dur * 6, 'triangle', MX.arpSlow, leadF, 0, 0.02);
  }

  /* --- Bass --- */
  if (on('bass') && st % 2 == 0) tone(mtof(bass + (st % 8 == 6 ? 12 : 0)), t, dur * 1.7, 'sawtooth', MX.bass, bassF);
  if (on('bass16')) {
    // Galopp: jede Sechzehntel, betonte Zählzeiten lauter, Oktavsprung am Ende jeder halben Note
    const acc = st % 4 == 0 ? 1.4 : 1;
    tone(mtof(bass + (st % 8 == 7 ? 12 : 0)), t, dur * 0.9, 'sawtooth', MX.bass16 * acc, bassF);
  }
  if (on('bassWalk') && st % 4 == 0)
    tone(mtof(bass + [0, 7, 12, 7][st / 4]), t, dur * 3.5, 'triangle', MX.bassWalk, bassF);

  /* --- Herzschlag: "bumm-bumm" zweimal je Takt --- */
  if (on('heart') && (st == 0 || st == 8)) tone(80, t, 0.14, 'sine', MX.heart, drumG, 35);
  if (on('heart') && (st == 2 || st == 10)) tone(62, t, 0.12, 'sine', MX.heart * 0.7, drumG, 30);

  /* --- Schlagzeug --- */
  const kick = () => tone(150, t, 0.16, 'sine', MX.kick, drumG, 40);
  const snare = () => {
    noise(t, 0.16, MX.snare, 'highpass', 1400, drumG);
    tone(190, t, 0.08, 'triangle', MX.snare * 0.5, drumG, 120);
  };
  if (on('kick') && st % 4 == 0) kick();
  if (on('kickHalf') && (st == 0 || st == 10)) kick();
  if (on('kick8') && (st % 2 == 0 || st == 15)) kick(); // Doppel-Kick: alle Achtel, Auftakt vor der Eins
  if (on('snare') && (st == 4 || st == 12)) snare();
  if (on('snareHalf') && st == 8) snare();
  if (on('hat') && st % 4 == 2) noise(t, 0.04, MX.hat, 'highpass', 7000, drumG);
  if (on('hatSoft') && st % 4 == 2) noise(t, 0.03, MX.hat * 0.5, 'highpass', 8000, drumG);
  if (on('hat16')) noise(t, 0.03, MX.hat * (st % 4 == 2 ? 1 : 0.5), 'highpass', 7000, drumG);
  if (on('tom') && barNo % 2 == 1 && (st == 12 || st == 14))
    tone(st == 12 ? 140 : 105, t, 0.25, 'sine', MX.tom, drumG, st == 12 ? 70 : 50);
  if (on('clank') && (st == 3 || st == 6 || st == 11)) {
    // Metallschlag: kurzes Rauschen plus zwei harte, unharmonische Töne
    noise(t, 0.05, MX.clank, 'bandpass', 2600, drumG);
    tone(1870, t, 0.06, 'square', MX.clank * 0.25, drumG, 1200);
    tone(311, t, 0.05, 'square', MX.clank * 0.3, drumG);
  }

  /* --- Klangfarben der neuen Sektoren --- */
  // Glas (Frostschweif): helle Glockentöne alle drei Sechzehntel, läuft dadurch gegen den Takt
  if (on('glass') && st % 3 == 0)
    bell(mtof(root + 24 + iv[(st / 3 + barNo) % 3] + (st > 8 ? 12 : 0)), t, dur * 5, MX.glass, bellG);
  // Knarzen (Schiffsfriedhof): tiefer Stahl, der sich langsam verbiegt, alle zwei Takte
  if (on('creak') && barNo % 2 == 0 && st == 6) {
    tone(mtof(bass + 12) * 1.03, t, barLen * 0.55, 'sawtooth', MX.creak, padF, mtof(bass + 10));
    tone(mtof(bass + 19), t + dur, barLen * 0.4, 'square', MX.creak * 0.3, padF, mtof(bass + 18));
  }
  // Funk: kurzes Rauschen und ein paar Morsepieper, je Takt ein anderes Muster
  if (on('radio')) {
    if (st == 13 && barNo % 2) noise(t, dur * 2, MX.radio * 2, 'bandpass', 1800, padF);
    if (hash(barNo, st) > 0.82 && st % 2 == 0)
      tone(1250, t, dur * (hash(st, barNo) > 0.5 ? 1.6 : 0.6), 'sine', MX.radio, bellG);
  }
  // Sonar: ein hoher, lang verhallender Ping zu Beginn jedes vierten Takts
  if (on('sonar') && st == 0 && barNo % 4 == 0) bell(mtof(root + 31), t, barLen * 1.5, MX.sonar, bellG);

  // Amboss (Glutschmiede): harter Hammerschlag auf 2 und 4, unharmonische Obertöne wie bei Schmiedeeisen
  if (on('anvil') && (st == 4 || st == 12)) {
    noise(t, 0.04, MX.anvil * 2, 'highpass', 3000, drumG);
    tone(mtof(root + 36), t, 0.5, 'sine', MX.anvil, bellG);
    tone(mtof(root + 36) * 2.41, t, 0.3, 'sine', MX.anvil * 0.5, bellG);
    tone(mtof(root + 36) * 3.86, t, 0.15, 'square', MX.anvil * 0.15, bellG);
  }
  // Glut: zufälliges Knistern (kurze, helle Rauschstöße), je Takt anderes Muster
  if (on('ember') && hash(barNo * 7, st) > 0.7)
    noise(t, 0.015, MX.ember, 'highpass', 5000 + hash(st, barNo) * 3000, padF);
  // Schwerkraft-Puls (Singularität): tiefer Sinus, der nach unten gezogen wird, auf 1 und 3, leiser Nachschlag
  if (on('gpulse') && (st == 0 || st == 8))
    tone(mtof(bass - 12) * 1.5, t, dur * 6, 'sine', MX.gpulse, drumG, mtof(bass - 12) * 0.7);
  if (on('gpulse') && st == 3)
    tone(mtof(bass - 12), t, dur * 3, 'sine', MX.gpulse * 0.35, drumG, mtof(bass - 12) * 0.8);
  // Gedehnte Fläche: Akkordtöne rutschen über den ganzen Takt einen Halbton nach unten
  if (on('stretch') && st == 0)
    for (const n of iv)
      tone(mtof(root + 12 + n), t, barLen * 1.05, 'sawtooth', MX.stretch, padF, mtof(root + 11 + n), barLen * 0.3);

  // Bildfehler (Trugbild-Bastion): ab und zu stottert ein hoher Akkordton dreimal schnell hintereinander,
  // manchmal mit einem kurzen Rauschknacken danach (wie ein hängendes Bild)
  if (on('glitch') && hash(barNo * 3 + 1, st) > 0.8) {
    const f = mtof(root + 24 + iv[(st + barNo) % 3]);
    for (let k = 0; k < 3; k++) tone(f * (k == 2 ? 2 : 1), t + (k * dur) / 3, dur / 4, 'square', MX.glitch, leadF);
    if (hash(st, barNo * 5) > 0.6) noise(t + dur, dur * 0.4, MX.glitch * 1.5, 'bandpass', 3200, padF);
  }

  // Finale: verzerrter Bass-Drone, zwei leicht verstimmte Sägezähne eine Oktave unter dem Bass,
  // die am Taktende ein Stück nach unten knurren
  if (on('dist') && st == 0) {
    const f = mtof(bass - 12);
    tone(f, t, barLen * 1.02, 'sawtooth', MX.dist, bassF, f * 0.94);
    tone(f * 1.012, t, barLen * 1.02, 'sawtooth', MX.dist * 0.8, bassF, f * 0.95);
  }
  // Blechbläser-Schläge: Quint-Oktav-Akkord, kurz und hart, synkopiert auf 1, 1+, 2+ und 3+
  if (on('stab') && (st == 0 || st == 3 || st == 6 || st == 10))
    for (const n of [0, 7, 12]) tone(mtof(root + n), t, dur * 1.3, 'sawtooth', MX.stab, padF, 0, 0.004);

  // Schimmer (Sonnenkorona): helle, kurze Glockentöne zwei Oktaven über dem Akkord, je Takt anderes Muster,
  // dazu auf jeder Eins ein leiser hoher Glanz, der langsam ausklingt
  if (on('shine') && st % 2 == 1 && hash(barNo * 5, st) > 0.55)
    bell(mtof(root + 36 + iv[(st + barNo) % 3]), t, dur * 3, MX.shine, bellG);
  if (on('shine') && st == 0) tone(mtof(root + 48), t, barLen * 0.8, 'sine', MX.shine * 0.4, bellG, 0, barLen * 0.2);
  /* --- Instrumente aus Sektordateien (INSTR_EXT, z. B. js/echoart.js) --- */
  if (INSTR_EXT.length) {
    // ev = Melodie-Ereignis auf diesem Sechzehntel ({ n, len } oder null), damit Instrumente die Melodie mitsingen können
    const ctx = { t, st, dur, barLen, barNo, root, bass, iv, MX, ev: (bar.mel && bar.mel[st]) || null };
    for (const fn of INSTR_EXT) fn(on, ctx);
  }

  /* --- Melodie --- */
  const ev = on('lead') && bar.mel && bar.mel[st];
  // leadK im Stück macht dessen Melodie lauter oder leiser (z. B. Schiffsfriedhof, lv5)
  if (ev) tone(mtof(ev.n), t, dur * ev.len * 0.95, S.def.lead || 'sawtooth', MX.lead * (S.def.leadK || 1), leadF, 0, 0.012);
}

/* ---------------------------------------------------------------------------
   Lautstärke
   --------------------------------------------------------------------------- */

/** Lautstärke 0..1 für Musik und Effekte, im Browser gespeichert. */
const VOL = (() => {
  const d = { mus: 0.8, sfx: 0.8 };
  try {
    return Object.assign(d, JSON.parse(localStorage.getItem('biostorm_vol') || '{}'));
  } catch (e) {
    return d;
  }
})();

/** Grundpegel des Synthesizers (der Limiter fängt Spitzen ab). */
const SYNTH_MUS = 1.6,
  SYNTH_SFX = 2.4;

/** Überträgt die Lautstärke auf den Synthesizer. fixed = feste Pegel für den Export. */
function applyVol(fixed) {
  const m = fixed ? 1 : VOL.mus,
    x = fixed ? 1 : VOL.sfx;
  if (musG) musG.gain.value = SYNTH_MUS * m;
  if (sfxG) sfxG.gain.value = SYNTH_SFX * x;
  if (fileSfxG) fileSfxG.gain.value = x;
}

/** Ändert die Lautstärke für 'mus' oder 'sfx' um d (Schritte von 10 %) und speichert sie. */
function setVol(k, d) {
  VOL[k] = Math.round(clamp(VOL[k] + d, 0, 1) * 10) / 10;
  applyVol();
  try {
    localStorage.setItem('biostorm_vol', JSON.stringify(VOL));
  } catch (e) {}
  if (k == 'sfx') sfx('tick');
}

/* ---------------------------------------------------------------------------
   Musik abspielen: Dateien mit Überblendung, sonst Synthesizer
   --------------------------------------------------------------------------- */

/** Geladene Audiodateien: sfx = AudioBuffer je Effekt, mus = <audio> je Musikstück (von js/assets.js befüllt). */
const AF = { sfx: {}, mus: {} };

/** Die Musikdatei, die gerade läuft oder eingeblendet wird. */
let curMus = null;
/** Lautstärke-Anteil (0..1) jeder Musikdatei während der Überblendung. */
const musFade = new Map();
/** Dauer einer Überblendung zwischen zwei Stücken in Sekunden. */
const MUS_FADE = 1.4;
/** Laufende eigene Überblendung ({ in, out } in Sekunden, aus blend/blendOut der Stücke) oder null = MUS_FADE. */
let musBlend = null;
/** Stück, dessen Datei zuletzt gewählt wurde (für blendOut). */
let musFrom = null;
/** Zeitpunkt des letzten musicTick (für die Überblendung). */
let musLastT = 0;
/** In der Pause wird die Musik auf diesen Anteil abgesenkt. */
const PAUSE_DUCK = 0.45;

/**
 * Musikdateien durch den gemeinsamen Limiter schicken? Beim Doppelklick (file://) verbietet der Browser das
 * (die Musik wäre stumm), dort spielt sie wie früher direkt aus dem <audio>-Element.
 */
const MUS_GRAPH = location.protocol != 'file:';
/** Regler je Musikdatei im Klangnetz (nur mit MUS_GRAPH): <audio>-Element → GainNode, null = Anschluss ging nicht. */
const musNode = new Map();

/** Stellt die Lautstärke v (0..1) der Musikdatei a, über ihren Regler im Klangnetz oder direkt am Element. */
function musVolume(a, v) {
  if (MUS_GRAPH && AC && !musNode.has(a)) {
    let g = null;
    try {
      const src = AC.createMediaElementSource(a);
      g = AC.createGain();
      g.gain.value = 0;
      src.connect(g);
      g.connect(mixIn);
      a.volume = 1;
    } catch (e) {
      console.warn('Musik läuft am Limiter vorbei:', e.message);
    }
    musNode.set(a, g);
  }
  const g = musNode.get(a);
  if (g) g.gain.setTargetAtTime(v, AC.currentTime, 0.015);
  else a.volume = v;
}

/* --- Zurückweichen: Bei großen Momenten macht die Musik kurz Platz --- */

/**
 * Welche Effekte die Musik zurückdrängen: to = auf diesen Anteil, hold = so viele Sekunden,
 * back = so lange dauert die Rückkehr. 'phase' gehört zur Pulsbombe und zum Phasenwechsel der Bosse.
 * Läuft über die Effektnamen und wirkt deshalb beim Gast online genauso.
 */
const MUS_DUCK = {
  down: { to: 0.2, hold: 0.7, back: 1.6 }, // eigenes Schiff verloren
  phase: { to: 0.35, hold: 0.45, back: 1 }, // Pulsbombe, Phasenwechsel
  bossRage: { to: 0.4, hold: 0.5, back: 1 },
  bossRoar: { to: 0.25, hold: 1.6, back: 1.4 }, // Auftritt
  bossLand: { to: 0.2, hold: 0.8, back: 1.4 }, // Landung
  bossFinal: { to: 0.15, hold: 1.4, back: 2 } // Schlussknall
};
/** Laufendes Zurückweichen: v = aktueller Anteil, to = Ziel, until = gehalten bis (s), back = Rückkehrdauer (s). */
const DUCK = { v: 1, to: 1, until: 0, back: 1 };

/** Lässt die Musik für Effekt k zurückweichen (falls er in MUS_DUCK steht). Der tiefere, längere Wert gewinnt. */
function musDuck(k) {
  const d = MUS_DUCK[k];
  if (!d) return;
  const now = performance.now() / 1000,
    busy = now < DUCK.until;
  DUCK.to = busy ? Math.min(DUCK.to, d.to) : d.to;
  DUCK.until = Math.max(busy ? DUCK.until : 0, now + d.hold);
  DUCK.back = d.back;
}

/** Jedes Bild: schnell absenken (etwa 60 ms), nach dem Halten gleichmäßig zurück auf 1. */
function musDuckTick(now, dt) {
  if (now < DUCK.until) DUCK.v += (Math.min(DUCK.v, DUCK.to) - DUCK.v) * Math.min(1, dt / 0.06);
  else DUCK.v = Math.min(1, DUCK.v + dt / DUCK.back);
  return DUCK.v;
}

/**
 * Wechselt den Song. Die Datei-Musik blendet weich über, der Synthesizer
 * beginnt den Song von vorn. 'none' blendet die Musik aus (Stille).
 */
function setSong(s) {
  if (song !== s) {
    song = s;
    stepI = 0;
  }
}

/**
 * Jedes Bild: Musikdatei passend zu song wählen und die Lautstärken überblenden.
 * Das neue Stück blendet ein, alle anderen blenden aus und halten danach an.
 */
function musicTick() {
  const now = performance.now() / 1000,
    dt = Math.min(0.1, now - musLastT);
  musLastT = now;

  const el = AF.mus[song],
    want = AC && musicOn && VOL.mus > 0 && el ? el : null;
  if (want !== curMus) {
    curMus = want;
    const from = SONGS[musFrom],
      to = SONGS[song];
    musBlend = (to && to.blend) || (from && from.blendOut) || null;
    musFrom = song;
    if (want && !musFade.has(want)) {
      want.currentTime = 0;
      musFade.set(want, 0);
      want.play().catch(() => {});
    }
  }

  const duck = (typeof paused != 'undefined' && paused ? PAUSE_DUCK : 1) * musDuckTick(now, dt);
  for (const [a, f] of musFade) {
    const step = dt / (musBlend ? (a === curMus ? musBlend.in : musBlend.out) : MUS_FADE),
      nf = a === curMus ? Math.min(1, f + step) : f - step;
    if (nf <= 0) {
      a.pause();
      musFade.delete(a);
      continue;
    }
    musFade.set(a, nf);
    // Sonst quadratisch; bei eigener Überblendung sinusförmig, damit in der Mitte kein Loch entsteht
    const k = musBlend ? Math.sin((nf * Math.PI) / 2) : nf * nf;
    musVolume(a, clamp(k * VOL.mus * duck, 0, 1));
  }
  // Synthesizer-Musik in der Pause ebenfalls absenken
  if (musG && AC) musG.gain.setTargetAtTime(SYNTH_MUS * VOL.mus * duck, AC.currentTime, 0.05);
}

/** Sequencer: plant die nächsten Sechzehntel des Synth-Songs knapp im Voraus (nur wenn keine Datei da ist). */
function seqTick() {
  musicTick();
  // 'none' oder unbekannter Name = Stille; mit Datei spielt der Synthesizer nicht
  if (!AC || AF.mus[song] || !SONGS[song]) return;
  if (nextT < AC.currentTime) nextT = AC.currentTime + 0.02;
  const S = compileSong(song);
  while (nextT < AC.currentTime + 0.12) {
    // Songs mit once spielen nur einmal durch und bleiben danach still (z. B. Story-Szenen, js/story.js)
    if (S.def.once && stepI >= S.steps) return;
    if (musicOn) playStep(song, stepI, nextT);
    nextT += S.stepDur;
    stepI = S.def.once ? stepI + 1 : (stepI + 1) % S.steps;
  }
}

/* ---------------------------------------------------------------------------
   Soundeffekte
   --------------------------------------------------------------------------- */

/** Zeitpunkt des letzten Abspielens je Effekt. */
const last = {};
/** Mindestabstand in Sekunden: so oft hintereinander darf ein Effekt höchstens starten. */
const SFX_GAP = {
  glitch: 0.12, // Trugbild-Bastion: Bildfehler und Hologramme nicht stapeln
  holo: 0.08,
  scan: 0.2,
  shot: 0.07,
  shotLance: 0.07,
  shotNeedle: 0.05,
  chain: 0.06,
  hit: 0.04,
  scrape: 0.15,
  eshot: 0.09,
  clink: 0.07, // Abpraller ist der häufigste Klang im Spiel (über 200-mal pro Minute)
  sizzle: 0.12,
  homing: 0.12,
  coin: 0.03,
  alarm: 1.5,
  type: 0.03 // Story-Tippgeräusch höchstens etwa 30-mal pro Sekunde
};
/** Unbekannte Effektnamen, die schon gemeldet wurden (Warnung nur einmal). */
const sfxWarned = new Set();

/**
 * Streuung häufiger Kampfklänge, damit sie nicht wie eine Schallplatte mit Sprung wirken:
 * st = Tonhöhe zufällig um ± so viele Halbtöne, db = bis zu so viele dB leiser.
 * Melodische Klänge (Münzen, Glocken, Menü, Klangtunnel) und Taktsignale der Bosse fehlen hier absichtlich:
 * Sie müssen immer gleich klingen.
 */
const SFX_VARY = {
  shot: { st: 0.7, db: 2 },
  shotLance: { st: 0.6, db: 2 },
  shotNeedle: { st: 1.2, db: 3 },
  shotCharge: { st: 0.5, db: 1 },
  homing: { st: 1.5, db: 2 },
  hit: { st: 2, db: 3 },
  eshot: { st: 1.2, db: 3 },
  boom: { st: 3, db: 3 },
  boomBig: { st: 2, db: 1.5 },
  killElite: { st: 0.5, db: 1 },
  chain: { st: 2, db: 2 },
  hurt: { st: 0.8, db: 0 },
  scrape: { st: 2, db: 3 },
  clink: { st: 1.5, db: 3 },
  node: { st: 1, db: 1 },
  crack: { st: 1.5, db: 2 },
  crumble: { st: 1.5, db: 2 },
  shatter: { st: 1, db: 2 },
  thunder: { st: 1.5, db: 1.5 },
  sizzle: { st: 1, db: 2 },
  roll: { st: 1, db: 1 },
  graze: { st: 2, db: 3 },
  type: { st: 1, db: 2 }
};
/** Wie weit Effekte nach links/rechts wandern (0 = Mitte, 1 = ganz außen). Sanft, denn zu zweit sitzt man am selben Schirm. */
const SFX_PAN = 0.6;
/** Höchstens so viele Stimmen gleichzeitig: je Effekt und insgesamt. Die jeweils älteste macht Platz. */
const SFX_VOICES = { each: 4, all: 28 };
/** Gerade klingende Effektdateien, älteste zuerst: { k, src, g }. */
const voices = [];

/** Blendet Stimme v in wenigen Millisekunden aus (hartes Abschneiden würde knacken) und nimmt sie aus der Liste. */
function voiceCut(v) {
  voices.splice(voices.indexOf(v), 1);
  v.g.gain.setTargetAtTime(0, AC.currentTime, 0.008);
  v.src.stop(AC.currentTime + 0.05);
}

/**
 * Spielt die Effektdatei buf unter dem Namen k ab, mit Streuung (SFX_VARY) und Position.
 * x = logische Position 0..W; fehlt sie, kommt der Klang aus der Mitte.
 */
function playBuffer(k, buf, x) {
  const same = voices.filter(v => v.k == k);
  if (same.length >= SFX_VOICES.each) voiceCut(same[0]);
  else if (voices.length >= SFX_VOICES.all) voiceCut(voices[0]);

  const src = AC.createBufferSource(),
    g = AC.createGain(),
    vary = SFX_VARY[k];
  src.buffer = buf;
  let vol = 1;
  if (vary) {
    src.playbackRate.value = 2 ** (((Math.random() * 2 - 1) * vary.st) / 12);
    vol = 10 ** ((-Math.random() * vary.db) / 20);
  }
  src.connect(g);
  if (x != null && AC.createStereoPanner) {
    const pan = AC.createStereoPanner();
    pan.pan.value = clamp((x / W) * 2 - 1, -1, 1) * SFX_PAN;
    vol *= Math.SQRT2; // Der Panner teilt auf zwei Seiten auf (Mitte = je 71 %), das gleicht es aus
    g.connect(pan);
    pan.connect(fileSfxG);
  } else g.connect(fileSfxG);
  g.gain.value = vol;

  const v = { k, src, g };
  voices.push(v);
  src.onended = () => {
    const i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
  };
  src.start();
}

/**
 * Spielt Soundeffekt k (Datei aus assets/sfx, sonst Synthesizer). big = große
 * Variante (nur 'boom'). Online schickt der Gastgeber den Effekt an den Gast,
 * außer bei local = true (nur hier abspielen). x = logische Position 0..W im
 * Spielfeld für links/rechts; weglassen = Mitte.
 */
function sfx(k, big, local, x) {
  if (!SFX[k]) {
    if (!sfxWarned.has(k)) console.warn('Unbekannter Soundeffekt:', k, '· verfügbar:', SOUND.names().join(', '));
    sfxWarned.add(k);
    return;
  }
  const now = performance.now() / 1000;
  if (last[k] && now - last[k] < (SFX_GAP[k] || 0)) return;
  last[k] = now;

  // local = nur auf diesem Rechner (z. B. Warnton für das eigene Schiff, js/feedback.js), nicht an den Gast schicken
  if (!local && NET && NET.on && NET.role == 'host') {
    const ev = ['s', k, big ? 1 : 0];
    if (x != null) ev.push(Math.round(x)); // Position nur mitschicken, wenn es eine gibt
    NET.ev.push(ev);
  }

  musDuck(k);
  if (!acReady()) return;
  const key = k == 'boom' && big ? 'boomBig' : k,
    buf = AF.sfx[key];
  if (buf) playBuffer(key, buf, x);
  else synthSfx(key, AC.currentTime);
}

/**
 * Alle Soundeffekte als Synth-Rezept: Name → Funktion(t, out).
 * out ist ein eigener Regler je Effekt, rev der Effekt-Hall.
 * Neue Effekte hier eintragen, dann in assets/manifest.js aufnehmen und mit
 * node tools/export.mjs sfx/ als Datei erzeugen.
 */
const SFX = {
  /* --- Spieler --- */
  // Die drei Hauptwaffen (js/weapons.js) sind am Klang zu unterscheiden. Sie laufen im Dauerfeuer, darum alle kurz,
  // leise und dunkel (Phil, 2026-12-23): Ein Tiefpass je Schuss nimmt die hellen Obertöne weg, die auf Dauer nerven.
  shot: (t, o) => {
    // Plasma: runder, weicher "Pju" mit etwas Bauch
    const dark = makeFilter('lowpass', 1800, 0.5, o);
    tone(740, t, 0.065, 'square', 0.03, dark, 300);
    tone(330, t, 0.075, 'sine', 0.08, dark, 130, 0.003);
  },
  shotLance: (t, o) => {
    // Lanze: gedämpfter Riss mit einem fallenden, surrenden Schweif
    const dark = makeFilter('lowpass', 2300, 0.5, o);
    noise(t, 0.022, 0.07, 'bandpass', 2000, dark);
    tone(1500, t, 0.13, 'sawtooth', 0.03, dark, 300, 0.002);
    tone(1525, t, 0.13, 'sawtooth', 0.02, dark, 312, 0.002);
    tone(160, t, 0.07, 'sine', 0.09, dark, 75, 0.002);
  },
  shotNeedle: (t, o) => {
    // Schwarmnadeln: trockenes, insektenhaftes Schnippen aus zwei winzigen, dumpfen Klicks
    const dark = makeFilter('lowpass', 2400, 0.5, o);
    tone(1250, t, 0.024, 'triangle', 0.09, dark, 1800, 0.002);
    tone(1550, t + 0.02, 0.024, 'triangle', 0.06, dark, 1000, 0.002);
    noise(t, 0.015, 0.05, 'bandpass', 2200, dark);
  },
  shotCharge: (t, o, rev) => {
    // Ladeschuss: satter Abschuss mit tiefem Rückstoß, darüber ein breiter, wegziehender Strahl
    const dark = makeFilter('lowpass', 1900, 0.5, o),
      darkRev = makeFilter('lowpass', 1600, 0.5, rev);
    noise(t, 0.05, 0.3, 'bandpass', 1300, dark);
    tone(160, t, 0.32, 'sine', 0.5, dark, 42, 0.003);
    chorus(400, t, 0.3, 'sawtooth', 0.07, dark, 0.004);
    tone(1000, t, 0.35, 'square', 0.04, darkRev, 180);
  },
  homing: (t, o) => sweep(t, 0.18, 0.25, 900, 2600, o),
  hurt: (t, o) => {
    // Schildtreffer (v0.4.22, knackiger): heller Knacks, metallisches Klingen des Schilds, kurzer Schlag im Rumpf
    noise(t, 0.045, 0.7, 'highpass', 2600, o); // Knacks
    tone(1700, t, 0.09, 'square', 0.1, o, 760); // Schild klirrt und fällt ab
    tone(2550, t + 0.005, 0.06, 'triangle', 0.08, o, 1900); // Oberton
    tone(190, t, 0.15, 'sine', 0.55, o, 55, 0.002); // Schlag im Rumpf
    tone(240, t + 0.01, 0.11, 'sawtooth', 0.09, o, 90); // kurzes Knurren, damit er rau bleibt
  },
  shieldLow: (t, o) => {
    // Schild knapp (v0.4.22): leiser, dumpfer Doppelpuls mit einem feinen Summen des flackernden Schilds;
    // spielt nur lokal (js/feedback.js), höher und weicher als der Herzschlag des Brutnests
    tone(96, t, 0.16, 'sine', 0.4, o, 70, 0.01);
    tone(88, t + 0.19, 0.2, 'sine', 0.3, o, 64, 0.01);
    tone(1320, t, 0.32, 'sine', 0.025, o, 1240, 0.04);
    noise(t, 0.05, 0.06, 'lowpass', 300, o);
  },
  scrape: (t, o) => noise(t, 0.12, 0.4, 'bandpass', 500, o),
  alarm: (t, o) => {
    // Schild kritisch: zwei schnelle, hohe Warntöne
    tone(1046, t, 0.09, 'square', 0.07, o);
    tone(1046, t + 0.14, 0.09, 'square', 0.07, o);
  },
  down: (t, o, rev) => {
    // Schiff verloren: fallender Ton und dumpfer Knall mit Hall
    tone(660, t, 0.6, 'sawtooth', 0.12, o, 80);
    noise(t + 0.05, 0.8, 0.5, 'lowpass', 700, o);
    noise(t + 0.05, 0.8, 0.3, 'lowpass', 900, rev);
  },
  respawn: (t, o) => [440, 660, 880].forEach((f, j) => tone(f, t + j * 0.07, 0.1, 'triangle', 0.14, o)),
  revive: (t, o) => tone(220, t, 0.6, 'triangle', 0.15, o, 660),

  /* --- Gegner und Treffer --- */
  hit: (t, o) => tone(320, t, 0.04, 'square', 0.1, o, 180),
  eshot: (t, o) => tone(520, t, 0.07, 'triangle', 0.12, o, 300),
  boom: (t, o) => {
    noise(t, 0.3, 0.35, 'lowpass', 1200, o);
    tone(140, t, 0.25, 'sawtooth', 0.15, o, 30);
  },
  boomBig: (t, o, rev) => {
    noise(t, 0.7, 0.6, 'lowpass', 600, o);
    tone(90, t, 0.6, 'sawtooth', 0.15, o, 30);
    noise(t, 0.7, 0.3, 'lowpass', 800, rev);
  },

  killElite: (t, o, rev) => {
    // Elite-Gegner zerlegt: schwerer Knall, darüber ein goldener, klirrender Glockenakkord
    noise(t, 0.05, 0.7, 'highpass', 2400, o);
    noise(t, 0.6, 0.55, 'lowpass', 750, o);
    tone(120, t, 0.5, 'sine', 0.5, o, 32, 0.002);
    [79, 86, 91].forEach((n, j) => bell(mtof(n), t + 0.03 + j * 0.045, 0.9, 0.07, rev));
  },
  chain: (t, o, rev) => {
    // Kettenreaktion: kurzer, knisternder Überschlag, der nach oben springt
    noise(t, 0.05, 0.4, 'bandpass', 3000, o);
    tone(300, t, 0.09, 'sawtooth', 0.1, o, 1500, 0.002);
    noise(t + 0.06, 0.12, 0.25, 'lowpass', 1500, o);
    tone(1500, t + 0.05, 0.08, 'triangle', 0.04, rev, 2200);
  },
  waveEnd: (t, o, rev) => {
    // Schlusspunkt einer Welle: dumpfer Schlag, dann ein heller, offener Zweiklang, der lange nachhallt
    tone(98, t, 0.35, 'sine', 0.3, o, 49, 0.003);
    bell(mtof(74), t + 0.02, 0.9, 0.09, rev);
    bell(mtof(81), t + 0.1, 1.2, 0.09, rev);
    sweep(t, 0.4, 0.07, 1500, 5000, rev);
  },

  /* --- Pickups und Kasse --- */
  coin: (t, o) => tone(880, t, 0.07, 'sine', 0.12, o, 1760),
  power: (t, o) => [523, 659, 784, 1046].forEach((f, j) => tone(f, t + j * 0.06, 0.12, 'triangle', 0.15, o)),
  pickPower: (t, o) => [392, 523, 659, 784, 1046].forEach((f, j) => tone(f, t + j * 0.05, 0.14, 'square', 0.07, o)),
  pickShield: (t, o) => {
    // Schild: weiches Aufladen nach oben
    tone(330, t, 0.35, 'sine', 0.2, o, 990);
    tone(495, t + 0.05, 0.3, 'triangle', 0.1, o, 1320);
  },
  pickRapid: (t, o) => {
    for (let j = 0; j < 6; j++) tone(1200 + j * 120, t + j * 0.035, 0.04, 'square', 0.06, o);
  },

  /* --- Menü, Händler, Ablauf --- */
  tick: (t, o) => tone(1500, t, 0.03, 'sine', 0.14, o),
  type: (t, o) => {
    // Schreibmaschine der Story (js/story.js): trockenes Klicken mit einem Hauch Ton, sehr kurz und leise
    noise(t, 0.018, 0.5, 'highpass', 3200, o);
    tone(1900 + Math.random() * 300, t, 0.012, 'square', 0.05, o);
  },
  uiMove: (t, o) => {
    // Auswahl im Menü bewegt: weicher, kurzer Doppel-Blip (Quinte nach oben)
    tone(1320, t, 0.035, 'triangle', 0.1, o);
    tone(1980, t + 0.025, 0.04, 'sine', 0.06, o);
  },
  uiIn: (t, o) => {
    // Menüpunkte fliegen ein: luftiges Rauschen mit leicht steigendem Ton darunter
    sweep(t, 0.24, 0.16, 900, 3200, o);
    tone(392, t, 0.2, 'sine', 0.05, o, 784);
  },
  select: (t, o) => {
    tone(784, t, 0.07, 'triangle', 0.16, o);
    tone(1175, t + 0.06, 0.12, 'triangle', 0.16, o);
  },
  back: (t, o) => {
    tone(880, t, 0.06, 'triangle', 0.14, o);
    tone(587, t + 0.06, 0.1, 'triangle', 0.14, o);
  },
  pause: (t, o) => tone(660, t, 0.08, 'sine', 0.12, o, 440),
  buy: (t, o) => {
    tone(660, t, 0.1, 'triangle', 0.18, o);
    tone(990, t + 0.08, 0.16, 'triangle', 0.18, o);
  },
  no: (t, o) => tone(120, t, 0.15, 'square', 0.1, o),
  ready: (t, o) => {
    tone(880, t, 0.08, 'triangle', 0.15, o);
    tone(1320, t + 0.08, 0.14, 'triangle', 0.15, o);
  },
  shopOpen: (t, o, rev) => {
    // Schleuse des Händlers: Zischen, dann ein freundlicher Zweiklang
    sweep(t, 0.5, 0.3, 3000, 400, o);
    bell(mtof(72), t + 0.45, 0.8, 0.12, rev);
    bell(mtof(79), t + 0.6, 0.9, 0.12, rev);
  },
  wake: (t, o, rev) => {
    // Intro bestätigt: tiefer Puls, der Schwarm erwacht, darüber ein aufsteigender Ton
    tone(55, t, 1.2, 'sawtooth', 0.12, o, 40);
    noise(t, 0.9, 0.3, 'lowpass', 400, rev);
    tone(mtof(76), t + 0.05, 0.6, 'triangle', 0.06, rev, mtof(88));
  },
  glow: (t, o, rev) => {
    // Entwickler-Intro: das Leuchten läuft um das Brot, leises aufsteigendes Schimmern
    sweep(t, 1.6, 0.12, 600, 5000, rev);
    tone(mtof(64), t, 1.7, 'sine', 0.05, o, mtof(76), 0.6);
  },
  ping: (t, o, rev) => {
    // Ende des Leuchtens: heller, klarer Glockenton mit Hall
    bell(mtof(88), t, 1.6, 0.16, rev);
    bell(mtof(95), t + 0.01, 1.2, 0.08, rev);
    tone(mtof(100), t, 0.08, 'triangle', 0.05, o);
  },
  start: (t, o) => [220, 330, 440, 660].forEach((f, j) => tone(f, t + j * 0.05, 0.4, 'sawtooth', 0.05, o)),
  clear: (t, o, rev) => {
    // Sektor gesäubert: aufsteigender Dur-Akkord mit Glocke
    [60, 64, 67, 72].forEach((n, j) => tone(mtof(n + 12), t + j * 0.09, 0.5, 'square', 0.06, o));
    bell(mtof(84), t + 0.36, 1.4, 0.14, rev);
  },
  victory: (t, o, rev) => {
    // Sieg-Fanfare
    [67, 72, 76, 79].forEach((n, j) => tone(mtof(n), t + j * 0.12, 0.3, 'square', 0.08, o));
    for (const n of [72, 76, 79, 84]) chorus(mtof(n), t + 0.5, 1.6, 'sawtooth', 0.04, rev, 0.05);
  },
  gameOver: (t, o, rev) => {
    // Game Over: tiefer, fallender Moll-Akkord mit langem Hall
    for (const n of [45, 48, 52]) chorus(mtof(n), t, 2.2, 'sawtooth', 0.06, rev, 0.02);
    tone(110, t, 2.2, 'sawtooth', 0.12, o, 55);
    noise(t, 1.5, 0.25, 'lowpass', 400, rev);
  },
  connect: (t, o) => [523, 784, 1046].forEach((f, j) => tone(f, t + j * 0.08, 0.12, 'sine', 0.16, o)),
  disconnect: (t, o) => [1046, 784, 523].forEach((f, j) => tone(f, t + j * 0.08, 0.12, 'sine', 0.16, o)),
  warn: (t, o) => {
    for (let j = 0; j < 4; j++) tone(440, t + j * 0.4, 0.25, 'square', 0.08, o, 330);
  },
  thunder: (t, o, rev) => {
    // Blitzeinschlag (Tiefenschlund): heller Knall, danach langes, tiefes Grollen mit Hall
    noise(t, 0.08, 0.9, 'highpass', 2000, o);
    noise(t + 0.02, 1.6, 0.7, 'lowpass', 300, o);
    noise(t + 0.02, 1.6, 0.4, 'lowpass', 500, rev);
    tone(55, t, 1.2, 'sawtooth', 0.15, o, 30);
  },
  gust: (t, o) => {
    // Sturmböe: anschwellendes Pfeifen und Rauschen
    sweep(t, 0.9, 0.3, 300, 1400, o);
    noise(t, 0.9, 0.25, 'bandpass', 800, o);
  },

  /* --- Frostschweif und Schiffsfriedhof --- */
  freeze: (t, o, rev) => {
    // Etwas gefriert: Zischen, darüber schnell aufsteigende Kristalltöne
    noise(t, 0.45, 0.22, 'highpass', 5000, o);
    for (let j = 0; j < 6; j++) tone(1800 + j * 420, t + j * 0.045, 0.12, 'triangle', 0.05, rev);
  },
  thaw: (t, o, rev) => {
    // Eis taut: brutzelndes Zischen, fallender Ton, zwei Tropfen
    noise(t, 0.7, 0.28, 'bandpass', 3000, o);
    tone(1400, t, 0.6, 'sine', 0.06, o, 300);
    tone(900, t + 0.35, 0.06, 'sine', 0.1, rev, 1500);
    tone(1100, t + 0.52, 0.06, 'sine', 0.08, rev, 1700);
  },
  crack: (t, o, rev) => {
    // Eis bricht: harter Knacks, hoher Splitterton, kurzer Nachhall
    noise(t, 0.05, 0.9, 'highpass', 3000, o);
    tone(3200, t, 0.12, 'square', 0.05, o, 800);
    noise(t + 0.02, 0.35, 0.3, 'bandpass', 1200, rev);
  },
  searchlight: (t, o, rev) => {
    // Suchscheinwerfer an: Schalterklick, dann tiefes Brummen und ein feiner, heller Ton
    noise(t, 0.02, 0.6, 'highpass', 4000, o);
    tone(100, t + 0.02, 0.7, 'sawtooth', 0.08, o, 120);
    tone(2400, t + 0.02, 0.5, 'sine', 0.03, rev, 3000);
  },
  powerdown: (t, o) => {
    // Stromausfall: alles fährt herunter, ein fallendes Heulen und ein dumpfes Ausklingen
    tone(800, t, 1, 'sawtooth', 0.1, o, 40);
    tone(400, t, 0.8, 'square', 0.04, o, 30);
    noise(t, 0.3, 0.2, 'lowpass', 500, o);
  },
  creak: (t, o, rev) => {
    // Stahl ächzt: tiefes, gleitendes Knarren mit metallischem Oberton
    tone(70, t, 0.9, 'sawtooth', 0.12, o, 55);
    tone(140, t, 0.9, 'square', 0.04, o, 95);
    noise(t, 0.9, 0.15, 'bandpass', 400, rev);
  },
  // v0.4.5: Klänge der neuen Ereignisse
  heartbeat: (t, o) => {
    // Herzschlag (Brutnest): zwei dumpfe Schläge kurz hintereinander, tief und weich
    tone(55, t, 0.22, 'sine', 0.5, o, 38);
    noise(t, 0.08, 0.25, 'lowpass', 180, o);
    tone(50, t + 0.24, 0.3, 'sine', 0.42, o, 34);
  },
  vortex: (t, o, rev) => {
    // Gasstrudel (Tiefenschlund): anschwellendes Rauschen mit kreisendem, fallendem Heulen
    noise(t, 1.2, 0.35, 'bandpass', 600, o);
    tone(420, t, 1.2, 'triangle', 0.06, rev, 140);
    tone(300, t + 0.2, 1, 'sine', 0.05, rev, 90);
  },
  breach: (t, o, rev) => {
    // Hüllenbruch (Kerberos): harter Riss, dann zischender Sog
    noise(t, 0.08, 1, 'highpass', 1500, o);
    tone(90, t, 0.3, 'sawtooth', 0.15, o, 40);
    noise(t + 0.05, 1.3, 0.45, 'highpass', 2500, rev);
  },
  nerve: (t, o, rev) => {
    // Nervensturm (Kern): elektrisches Knistern mit hohem Zirpen
    noise(t, 0.25, 0.5, 'bandpass', 3500, o);
    tone(1800, t, 0.2, 'square', 0.04, o, 2600);
    tone(900, t + 0.1, 0.3, 'sawtooth', 0.04, rev, 400);
  },
  magnet: (t, o, rev) => {
    // Magnetsturm (Schiffsfriedhof): tiefes Summen, das anschwillt, mit metallischem Klirren
    tone(60, t, 0.9, 'square', 0.08, o, 75);
    tone(120, t, 0.9, 'sine', 0.06, o, 150);
    noise(t + 0.4, 0.2, 0.25, 'bandpass', 2200, rev);
  },
  mapSelect: (t, o, rev) => {
    // Knoten auf der Sternenkarte angewählt: leiser Klick mit kurzem Glockenschimmer
    tone(1320, t, 0.05, 'sine', 0.12, o);
    bell(mtof(88), t + 0.02, 0.4, 0.06, rev);
  },
  mapRadio: (t, o, rev) => {
    // Abflug auf der Karte: Funkspruch mit Rauschen, knackendem Einsatz, gefilterten "Silben" und Sprungklang
    noise(t, 0.04, 0.6, 'highpass', 3000, o);
    noise(t, 1.1, 0.16, 'bandpass', 1800, o);
    for (let j = 0; j < 5; j++)
      tone(380 + hash(j, 9) * 260, t + 0.12 + j * 0.13, 0.09, 'square', 0.035, o, 300 + hash(j, 8) * 200);
    tone(1250, t + 0.82, 0.07, 'sine', 0.06, rev);
    tone(1250, t + 0.95, 0.07, 'sine', 0.06, rev);
    sweep(t + 0.5, 0.9, 0.2, 300, 3500, rev);
  },
  mapConfirm: (t, o, rev) => {
    // Kurs gesetzt: aufsteigender Dur-Akkord und ein Rauschen wie beim Sprung
    [64, 68, 71, 76].forEach((n, j) => tone(mtof(n + 12), t + j * 0.07, 0.4, 'triangle', 0.08, o));
    sweep(t + 0.2, 0.6, 0.2, 400, 4000, rev);
    bell(mtof(88), t + 0.3, 1.2, 0.1, rev);
  },

  // v0.4.8: Glutschmiede und Singularität
  sizzle: (t, o, rev) => {
    // Abschrecken: lautes Zischen von Dampf, der Ton des heißen Eisens fällt
    noise(t, 0.9, 0.4, 'highpass', 3500, o);
    noise(t + 0.1, 0.8, 0.2, 'bandpass', 1500, rev);
    tone(900, t, 0.7, 'sine', 0.05, o, 200);
  },
  anvil: (t, o, rev) => {
    // Hammerschlag: harter Anschlag, klirrende Obertöne, dumpfer Nachdruck
    noise(t, 0.05, 0.9, 'highpass', 2500, o);
    tone(880, t, 0.6, 'sine', 0.1, rev);
    tone(880 * 2.41, t, 0.4, 'sine', 0.05, rev);
    tone(90, t, 0.25, 'sine', 0.4, o, 45);
  },
  magma: (t, o) => {
    // Lava brodelt: tiefe, unregelmäßige Blasen
    for (let j = 0; j < 4; j++) tone(70 + hash(j, 3) * 50, t + j * 0.13, 0.12, 'sine', 0.25, o, 140 + hash(j, 4) * 60);
    noise(t, 0.6, 0.18, 'lowpass', 400, o);
  },
  gravity: (t, o, rev) => {
    // Schwerkraftwelle: sehr tiefes, anschwellendes Wummern mit pumpendem Unterton
    tone(38, t, 1.4, 'sine', 0.5, o, 28, 0.4);
    tone(76, t, 1.2, 'triangle', 0.12, o, 50, 0.3);
    noise(t + 0.3, 1, 0.2, 'lowpass', 200, rev);
  },
  warp: (t, o, rev) => {
    // Riftling springt: Riss im Raum, ein Ton zieht nach oben weg, kurzes Flirren
    noise(t, 0.06, 0.5, 'highpass', 4000, o);
    tone(200, t, 0.35, 'square', 0.06, o, 2400);
    tone(2400, t + 0.3, 0.3, 'sine', 0.05, rev, 1800);
  },
  implode: (t, o, rev) => {
    // Kollaps: Sog nach innen (fallendes Rauschen), Stille, dann ein harter Ringschlag
    sweep(t, 0.5, 0.35, 4000, 200, o);
    tone(400, t, 0.5, 'sawtooth', 0.08, o, 40);
    noise(t + 0.55, 0.06, 0.9, 'lowpass', 900, o);
    tone(60, t + 0.55, 0.6, 'sine', 0.4, o, 30);
    bell(mtof(79), t + 0.55, 1, 0.06, rev);
  },
  timeslow: (t, o, rev) => {
    // Zeitblase: ein Akkord, der langsam nach unten wegsackt, darüber verwaschenes Rauschen
    [55, 58, 62].forEach(n => tone(mtof(n + 12), t, 1.2, 'triangle', 0.06, o, mtof(n)));
    sweep(t, 1.2, 0.15, 2000, 300, rev);
  },
  // Trugbild-Bastion (v0.4.42)
  glitch: (t, o) => {
    // Bildfehler: drei abgehackte Rechteck-Pieper auf springenden Tönen, dazwischen hartes Knacken
    [1320, 660, 1980].forEach((f, j) => tone(f, t + j * 0.045, 0.03, 'square', 0.08, o));
    noise(t + 0.02, 0.03, 0.4, 'bandpass', 3500, o);
    noise(t + 0.11, 0.02, 0.3, 'highpass', 6000, o);
  },
  holo: (t, o, rev) => {
    // Hologramm erscheint oder zerfällt: heller Gleitton nach oben mit Flirren, leise verhallend
    tone(500, t, 0.25, 'triangle', 0.1, o, 1800);
    tone(1500, t + 0.05, 0.2, 'sine', 0.05, rev, 2600);
    noise(t, 0.2, 0.12, 'highpass', 5000, o);
  },
  scan: (t, o, rev) => {
    // Scanner hat etwas erfasst: zwei kurze, hohe Pieptöne, dann ein fallender Ton
    tone(1760, t, 0.06, 'square', 0.06, o);
    tone(1760, t + 0.1, 0.06, 'square', 0.06, o);
    tone(1400, t + 0.2, 0.25, 'sine', 0.06, rev, 700);
  },

  rune: (t, o, rev) => {
    // Rune leuchtet auf (Vorläufergruft): kalter Glockenton mit Quinte, leises Flirren darüber
    bell(mtof(74), t, 0.9, 0.08, rev);
    bell(mtof(81), t + 0.04, 0.7, 0.05, rev);
    tone(1480, t, 0.25, 'sine', 0.03, o, 1760);
  },
  gaze: (t, o, rev) => {
    // Blick einer Wächterstatue: tiefes, steinernes Brummen, das sich öffnet, dazu ein heller Seufzer
    tone(70, t, 0.9, 'sawtooth', 0.12, o, 90, 0.2);
    sweep(t + 0.1, 0.8, 0.12, 400, 1600, rev);
    tone(620, t + 0.2, 0.6, 'triangle', 0.04, rev, 520);
  },
  crumble: (t, o, rev) => {
    // Stein bricht: Krachen, rieselnde Brocken, dumpfes Poltern
    noise(t, 0.08, 0.8, 'lowpass', 1800, o);
    tone(80, t, 0.5, 'sine', 0.4, o, 40, 0.005);
    for (let i = 0; i < 5; i++) noise(t + 0.12 + i * 0.09, 0.05, 0.25, 'bandpass', 900 + i * 300, rev);
    noise(t + 0.1, 0.9, 0.15, 'highpass', 2500, rev);
  },

  // v0.4.44: Sonnenkorona
  flare: (t, o, rev) => {
    // Eruption: tiefes Anschwellen aus dem Stern, dann ein greller, aufsteigender Gleißton mit Rauschen
    tone(60, t, 1.2, 'sawtooth', 0.12, o, 110, 0.8);
    sweep(t, 1.4, 0.3, 300, 6000, o);
    tone(880, t + 0.9, 0.8, 'square', 0.05, rev, 2600);
    noise(t + 1.1, 0.7, 0.3, 'highpass', 2500, rev);
  },
  beam: (t, o, rev) => {
    // Brennstrahl: summendes, brennendes Sirren mit leichter Schwebung
    tone(220, t, 1.4, 'sawtooth', 0.08, o, 200, 0.05);
    tone(223, t, 1.4, 'sawtooth', 0.08, o, 203, 0.05);
    noise(t, 1.4, 0.2, 'bandpass', 2400, o);
    tone(1760, t, 0.6, 'sine', 0.04, rev, 1500);
  },
  flutter: (t, o) => {
    // Mottenflügel: schnelle, weiche Luftstöße, die schwächer werden
    for (let j = 0; j < 6; j++) noise(t + j * 0.07, 0.05, 0.35 * (1 - j / 7), 'bandpass', 700 + j * 60, o);
    tone(140, t, 0.4, 'triangle', 0.08, o, 90);
  },

  /* --- Bosse (gemeinsam für alle drei) --- */
  phase: (t, o, rev) => {
    // Boss wechselt die Phase: dumpfes Dröhnen, darüber ein schriller Gleitton
    tone(55, t, 1.2, 'sawtooth', 0.22, o, 40);
    tone(300, t, 0.9, 'square', 0.05, rev, 1200);
    noise(t, 1, 0.25, 'lowpass', 500, o);
  },
  bossRoar: (t, o, rev) => {
    // Auftritt aus der Tiefe (ca. 2,6 s): tiefes, anschwellendes Grollen mit Beben
    chorus(42, t, 2.6, 'sawtooth', 0.16, o, 1.6);
    tone(30, t, 2.6, 'sine', 0.4, o, 55, 1.2);
    sweep(t, 2.5, 0.3, 120, 900, rev);
    noise(t + 1.6, 1, 0.35, 'lowpass', 300, o);
  },
  bossRage: (t, o, rev) => {
    // Wut-Phase: schriller, aufsteigender Schrei über einem dumpfen Schlag
    chorus(180, t, 0.9, 'sawtooth', 0.09, rev, 0.05);
    tone(220, t, 0.9, 'square', 0.06, o, 880);
    tone(60, t, 0.6, 'sawtooth', 0.25, o, 30);
    noise(t, 0.5, 0.35, 'bandpass', 1500, o);
  },
  clink: (t, o) => {
    tone(2200, t, 0.04, 'square', 0.09, o, 3000);
    noise(t, 0.04, 0.2, 'highpass', 6000, o);
  },
  node: (t, o) => {
    noise(t, 0.5, 0.5, 'lowpass', 700, o);
    tone(80, t, 0.5, 'sawtooth', 0.2, o, 30);
  },
  open: (t, o) => {
    tone(110, t, 0.9, 'sawtooth', 0.15, o, 50);
    noise(t, 0.9, 0.2, 'bandpass', 300, o);
  },
  regrow: (t, o) => tone(55, t, 0.7, 'sawtooth', 0.16, o, 130),

  /* --- Brutsäcke der Brutmutter (js/coop.js): Rückmeldung für einen Treffer im richtigen Moment --- */
  sacHit: (t, o, rev) => {
    // Treffer im Leuchten: nasses Platschen (kurzes Bandrauschen, tiefer Plopp) und ein heller, steigender Ton
    noise(t, 0.08, 0.5, 'bandpass', 900, o);
    tone(240, t, 0.12, 'sine', 0.4, o, 90, 0.002);
    tone(mtof(76), t + 0.02, 0.14, 'triangle', 0.09, o, mtof(83));
    bell(mtof(88), t + 0.03, 0.35, 0.04, rev);
  },
  sacFull: (t, o, rev) => {
    // Seite geschafft (genug Treffer im Leuchten): satter Puls und zwei Glockentöne nach oben, klingt "eingerastet"
    tone(150, t, 0.25, 'sine', 0.45, o, 75, 0.003);
    noise(t, 0.12, 0.4, 'bandpass', 700, o);
    bell(mtof(81), t + 0.02, 0.6, 0.07, rev);
    bell(mtof(88), t + 0.1, 0.7, 0.07, rev);
  },

  /* --- Bremsklötze der Feuerwalze (js/coop.js): Rückmeldung für einen Treffer im richtigen Moment --- */
  brakeHit: (t, o, rev) => {
    // Treffer im Leuchten: harter Metallschlag (Knack, unharmonische Obertöne wie ein Amboss) und ein heller,
    // steigender Ton wie beim Brutsack, damit man das "richtig getroffen" wiedererkennt
    noise(t, 0.05, 0.45, 'highpass', 3500, o);
    tone(180, t, 0.1, 'square', 0.12, o, 120, 0.002);
    bell(mtof(79), t, 0.3, 0.06, o);
    tone(mtof(91) * 1.41, t, 0.18, 'triangle', 0.03, rev);
    tone(mtof(76), t + 0.02, 0.14, 'triangle', 0.08, o, mtof(83));
  },
  brakeFull: (t, o, rev) => {
    // Seite geschafft: Der Bremsklotz rastet ein (schwerer Klonk mit Kreischen), dann zwei Glockentöne nach oben
    tone(95, t, 0.28, 'square', 0.18, o, 55, 0.002);
    noise(t, 0.1, 0.5, 'bandpass', 1800, o);
    sweep(t + 0.02, 0.3, 0.06, 2600, 1900, rev);
    bell(mtof(81), t + 0.03, 0.7, 0.08, rev);
    bell(mtof(88), t + 0.11, 0.8, 0.08, rev);
  },

  /* --- Leitrochen (js/coop.js, ab v0.5.14): voll geladen, sucht einen Blitzableiter --- */
  arcReady: (t, o, rev) => {
    // Knisternde Entladungen (kurze, helle Rauschstöße in unregelmäßigem Abstand) über einem anschwellenden
    // Summen, am Ende ein heller Funkenton: "jetzt ist er geladen". Feste Abstände, damit der Export gleich bleibt.
    [0, 0.07, 0.11, 0.2, 0.26, 0.31, 0.4].forEach((d, j) => noise(t + d, 0.03, 0.35 + j * 0.04, 'highpass', 4200, o));
    tone(70, t, 0.5, 'sawtooth', 0.1, o, 140);
    tone(140, t + 0.02, 0.48, 'square', 0.04, o, 280);
    bell(mtof(93), t + 0.42, 0.5, 0.05, rev);
  },

  /* --- Resonanz (js/reso.js, ab v0.4.47) --- */
  resoFull: (t, o, rev) => {
    // Leiste voll: zwei leise, helle Glockentöne im Quintabstand, wie eine angeschlagene Stimmgabel
    bell(mtof(81), t, 0.6, 0.05, rev);
    bell(mtof(88), t + 0.07, 0.5, 0.035, rev);
  },
  reso: (t, o, rev) => {
    // Überladung zünden: schnell ansteigender, schwingender Ton mit tiefem Anstoß und hallendem Glockenkranz
    tone(110, t, 0.25, 'sine', 0.35, o, 55, 0.003);
    sweep(t, 0.35, 0.18, 300, 2400, o);
    chorus(mtof(69), t + 0.05, 0.7, 'sawtooth', 0.05, rev, 0.02);
    bell(mtof(81), t + 0.12, 0.9, 0.06, rev);
  },
  /* --- Fluggefühl (js/flight.js, ab v0.6.42) --- */
  roll: (t, o) => {
    // Ausweichrolle: Luft reißt auf und fällt wieder ab, darunter ein kurzer Triebwerksstoß
    sweep(t, 0.16, 0.3, 500, 3200, o);
    sweep(t + 0.13, 0.2, 0.2, 2800, 500, o);
    tone(150, t, 0.22, 'sawtooth', 0.09, o, 60, 0.004);
  },
  graze: (t, o) => {
    // Streifschuss: heller, sehr kurzer Zischer mit Funkenton
    noise(t, 0.05, 0.3, 'highpass', 5200, o);
    tone(2600, t, 0.07, 'triangle', 0.06, o, 3900, 0.002);
  },
  rush: (t, o, rev) => {
    // Der Sektor beschleunigt: lang anschwellender Fahrtwind über einem tiefen Grollen
    sweep(t, 1.1, 0.22, 200, 2600, o);
    sweep(t + 0.9, 0.9, 0.16, 2400, 350, rev);
    tone(48, t, 1.5, 'sawtooth', 0.12, o, 84, 0.4);
  },
  coinRow: (t, o, rev) => {
    // Ganze Credit-Kette: drei schnelle, steigende Münztöne
    [81, 86, 93].forEach((m, j) => bell(mtof(m), t + j * 0.06, 0.4, 0.07, rev));
  },
  resoSync: (t, o, rev) => {
    // Gleichklang: zwei Stimmen treffen sich zum Dreiklang, darüber ein heller, singender Strahl
    tone(82, t, 0.5, 'sine', 0.45, o, 41, 0.003);
    chorus(mtof(57), t, 1.2, 'sawtooth', 0.06, rev, 0.03);
    chorus(mtof(64), t + 0.04, 1.2, 'sawtooth', 0.05, rev, 0.03);
    chorus(mtof(69), t + 0.08, 1.2, 'sawtooth', 0.05, rev, 0.03);
    bell(mtof(93), t + 0.15, 1.4, 0.06, rev);
    sweep(t + 0.05, 0.6, 0.12, 800, 4200, rev);
  },
  charge: (t, o) => tone(200, t, 0.9, 'sawtooth', 0.07, o, 1400),
  laser: (t, o) => {
    noise(t, 1.3, 0.22, 'bandpass', 1800, o);
    tone(95, t, 1.3, 'square', 0.08, o);
  },
  shieldDown: (t, o) => tone(900, t, 0.7, 'square', 0.1, o, 90),
  shieldUp: (t, o) => tone(110, t, 0.5, 'square', 0.1, o, 900),
  lock: (t, o) => {
    tone(1320, t, 0.06, 'square', 0.06, o);
    tone(1320, t + 0.1, 0.06, 'square', 0.06, o);
  },
  overheat: (t, o) => {
    for (let j = 0; j < 4; j++) tone(600, t + j * 0.3, 0.25, 'sawtooth', 0.08, o, 950);
  },
  split: (t, o) => {
    noise(t, 1, 0.6, 'lowpass', 500, o);
    tone(50, t, 1, 'sawtooth', 0.25, o, 25);
  },
  bossDie: (t, o, rev) => {
    noise(t, 2.4, 0.7, 'lowpass', 380, o);
    tone(60, t, 2.4, 'sawtooth', 0.25, o, 20);
    noise(t, 2.4, 0.35, 'lowpass', 600, rev);
  },
  bossLand: (t, o, rev) => {
    // Landung nach dem Dreh aus der Tiefe (js/bossshow.js): harter, tiefer Aufschlag, dann ein kurzes Brüllen
    tone(90, t, 0.9, 'sine', 0.6, o, 24, 0.002);
    noise(t, 0.5, 0.8, 'lowpass', 900, o);
    noise(t, 1.4, 0.3, 'lowpass', 250, rev);
    chorus(48, t + 0.25, 1.1, 'sawtooth', 0.14, o, 0.15);
    tone(140, t + 0.25, 1.1, 'square', 0.04, rev, 70, 0.2);
  },
  bossFinal: (t, o, rev) => {
    // Schlussknall eines Bosses: Knall mit langem Nachgrollen, darüber ein fallendes Zischen
    tone(70, t, 2.8, 'sine', 0.7, o, 16, 0.002);
    noise(t, 0.6, 0.9, 'lowpass', 2200, o);
    noise(t, 3.2, 0.5, 'lowpass', 300, o);
    noise(t, 3.4, 0.35, 'lowpass', 700, rev);
    sweep(t, 1.6, 0.18, 3000, 200, rev);
    tone(45, t + 0.1, 2.6, 'sawtooth', 0.18, o, 20);
  }
};

/**
 * Pegelausgleich je Effekt in dB, damit alle Effekte im Spiel richtig zueinander stehen.
 *
 * Ab v0.6.41 abgeglichen nach dem, was in ganzen Bot-Läufen (solo und zu zweit) wirklich zu hören ist. Gemessen wird
 * das lauteste 200-ms-Stück der fertigen WAV, nach dem Gehör gewichtet (K-Filter wie bei Lautheit in LUFS).
 * Ziele, je seltener und wichtiger, desto lauter:
 *   Dauerfeuer und Abpraller (shot…, clink)  etwa -24 bis -29 dB   mehrmals pro Sekunde, nur Untergrund
 *   Treffer, Gegnerschuss (hit, eshot)       etwa -21 bis -23 dB
 *   Münzen, Menü, kleine Rückmeldung         etwa -18 bis -22 dB
 *   Abschuss (boom)                          etwa -15 dB           hebt sich klar vom Dauerfeuer ab
 *   Große Explosion, Elite, Boss, Schiff weg etwa -10 bis -12 dB   (Schlussknall bossFinal: -7 dB)
 * Häufige Effekte neu gemessen einordnen, wenn sie dazukommen; kurze brauchen dafür mehr dB als lange.
 */
const SFX_TRIM = {
  shot: 10.3,
  shotLance: 11.0,
  shotNeedle: 10.2,
  shotCharge: -2.5,
  // Abschüsse und Wellenende (ab v0.6.41)
  killElite: 1.0,
  chain: 8.5,
  waveEnd: -0.6,
  homing: 9.0,
  hurt: 5.2, // v0.4.22 neu: etwas lauter als der alte Treffer, damit er heraussticht
  shieldLow: -10.4, // v0.4.22: bewusst leise (etwa 10 dB unter dem Treffer), er wiederholt sich
  scrape: 18.0,
  alarm: 8.7,
  down: 7.5,
  respawn: 8.1,
  revive: 9.2,
  hit: 15.7,
  eshot: 17.1,
  boom: 13.4,
  boomBig: 9.6,
  coin: 14.1,
  power: 7.7,
  pickPower: 6.9,
  pickShield: 6.1,
  pickRapid: 12.2,
  tick: 18.2,
  type: 8, // v0.4.23: Tippgeräusch der Story, bewusst leise (spielt sehr oft)
  uiMove: 14,
  uiIn: 10,
  select: 6.1,
  back: 9.2,
  pause: 16.7,
  buy: 2.8,
  no: 12.9,
  ready: 4.9,
  shopOpen: -0.1,
  start: 12.5,
  clear: -0.4,
  victory: 6.8,
  gameOver: 3.9,
  connect: 6.9,
  disconnect: 6.6,
  warn: 5.9,
  thunder: 0.5,
  gust: 7.5,
  phase: 6.4,
  bossRoar: -6.9,
  bossRage: 6.4,
  clink: 11.8,
  node: 6.8,
  open: 8.8,
  regrow: 8.4,
  charge: 15.3,
  laser: 6.8,
  shieldDown: 6.2,
  shieldUp: 7.3,
  lock: 13.6,
  overheat: 12.7,
  split: 5.3,
  bossDie: 0.7,
  bossLand: 0, // v0.4.36 gemessen: -9 dB, so laut wie bossDie (-10 dB)
  bossFinal: 0, // -6,6 dB: bewusst der lauteste Boss-Klang (Schlussknall)
  wake: 2.2,
  glow: 1.0, // leiser Untergrund, der Ping soll herausstechen
  ping: 1.0,
  // Frostschweif, Schiffsfriedhof, Sternenkarte (gemessen wie oben)
  freeze: 10.5,
  thaw: 6.0,
  crack: 8.6,
  searchlight: 8.1,
  powerdown: 5.8,
  creak: 4.7,
  mapSelect: 8.0, // Menüklick, etwas leiser
  mapConfirm: 0.8,
  mapRadio: 3.1,
  // Ereignisse (v0.4.5, vorläufig nach Gehör gesetzt)
  heartbeat: 6,
  vortex: 6,
  breach: -8.7,
  nerve: 7,
  magnet: 6,
  // Glutschmiede und Singularität (v0.4.8, gemessen wie oben; Schwerkraft und Kollaps sind tief und laut)
  sizzle: -4.9,
  anvil: 0.7,
  magma: -1.4,
  gravity: -15.0,
  warp: 8.6,
  implode: -7.9,
  timeslow: 4.9,
  // Trugbild-Bastion (v0.4.42, gemessen wie oben; Bildfehler und Hologramme kommen oft, daher etwa -16 dB)
  glitch: 6.4,
  holo: 8.2,
  scan: 6.7,
  rune: 4.3, // v0.4.42 Vorläufergruft
  gaze: 1.2,
  crumble: -1.5,
  // Sonnenkorona (v0.4.44, gemessen wie oben: Eruption und Strahl etwa -15 dB, das häufige Flattern leiser)
  flare: 0.7,
  beam: 4,
  flutter: 8,
  // Resonanz (v0.4.47, gemessen wie oben): Zünden etwa wie der Ladeschuss, die volle Leiste leise
  resoFull: 4.4,
  // Fluggefühl (v0.6.42, gemessen wie oben): Rolle etwa -18 dB, der häufige Streifschuss wie ein Treffer
  roll: 8.5,
  graze: 9.5,
  rush: 1,
  coinRow: 0,
  reso: 3.4,
  // Brutsäcke (gemessen wie oben): Treffer etwa so laut wie ein normaler Treffer, die volle Seite etwas lauter
  sacHit: 0,
  sacFull: -1.5,
  // Bremsklötze der Feuerwalze: wie die Brutsäcke
  brakeHit: 3.5,
  brakeFull: -1.5,
  arcReady: 0, // Leitrochen geladen (v0.5.14)
  resoSync: 0
};

/** Synth-Version von Effekt k zum Zeitpunkt t spielen (auch für den Export der WAV-Dateien). */
function synthSfx(k, t) {
  const recipe = SFX[k];
  if (!recipe) return;
  const trim = 10 ** ((SFX_TRIM[k] || 0) / 20),
    out = AC.createGain(), // trockener Weg, mit Pegelausgleich
    wet = AC.createGain(), // Weg in den Hall, mit demselben Pegelausgleich
    rev = AC.createGain(); // Eingang für "mit Hall": geht trocken und in den Hall
  out.gain.value = trim;
  wet.gain.value = trim;
  out.connect(sfxG);
  wet.connect(sfxRev);
  rev.connect(out);
  rev.connect(wet);
  recipe(t, out, rev);
}

/* ---------------------------------------------------------------------------
   Öffentliche Schnittstelle für andere Skripte
   --------------------------------------------------------------------------- */

/**
 * SOUND: so lösen andere Skripte Klänge aus.
 *   SOUND.play('phase')     Effekt abspielen (online automatisch auch beim Gast)
 *   SOUND.play('boom', 1)   große Variante (nur boom)
 *   SOUND.music('boss')     Musik wechseln, mit Überblendung ('none' = Stille)
 *   SOUND.play('hit', 0, x) mit Position 0..W: klingt links oder rechts
 *   SOUND.names()           Liste aller Effektnamen
 * Für Bosse gedacht: bossRoar (Auftritt), bossRage (Wut-Phase), phase, charge, laser, lock, shieldUp, shieldDown, open,
 * regrow, node, clink, overheat, split, warn, bossDie, bossLand (Landung), bossFinal (Schlussknall).
 */
const SOUND = {
  play: (name, big, x) => sfx(name, big, false, x),
  music: name => setSong(name),
  names: () => Object.keys(SFX)
};
