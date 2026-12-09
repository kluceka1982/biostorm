/* Biostorm · Ton: Musik und Soundeffekte (Dateien aus assets/, sonst eingebauter Synthesizer) */
/* ---------- Ton: eigener Synth-Sequencer ---------- */
let AC = null,
  musG,
  sfxG,
  bassF,
  leadF,
  padF,
  NB,
  musicOn = true,
  nextT = 0,
  stepI = 0,
  song = 'title';
/* Klangnetz aufbauen (auch für das Export-Werkzeug mit OfflineAudioContext) */
function buildGraph(ac, fixed) {
  AC = ac;
  const lim = AC.createDynamicsCompressor();
  lim.threshold.value = -8;
  lim.knee.value = 6;
  lim.ratio.value = 12;
  lim.attack.value = 0.003;
  lim.release.value = 0.2;
  lim.connect(AC.destination);
  const m = AC.createGain();
  m.gain.value = 1;
  m.connect(lim);
  musG = AC.createGain();
  musG.connect(m);
  sfxG = AC.createGain();
  sfxG.connect(m);
  applyVol(fixed);
  bassF = AC.createBiquadFilter();
  bassF.type = 'lowpass';
  bassF.frequency.value = 700;
  bassF.Q.value = 6;
  bassF.connect(musG);
  leadF = AC.createBiquadFilter();
  leadF.type = 'lowpass';
  leadF.frequency.value = 2400;
  leadF.connect(musG);
  padF = AC.createBiquadFilter();
  padF.type = 'lowpass';
  padF.frequency.value = 900;
  padF.Q.value = 2;
  padF.connect(musG);
  const dl = AC.createDelay(1),
    fb = AC.createGain(),
    wet = AC.createGain();
  dl.delayTime.value = 0.42;
  fb.gain.value = 0.38;
  wet.gain.value = 0.45;
  dl.connect(fb);
  fb.connect(dl);
  dl.connect(wet);
  wet.connect(musG);
  leadF.connect(dl);
  padF.connect(dl);
  NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
  const d = NB.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  nextT = AC.currentTime + 0.1;
}
/** Startet den Ton beim ersten Tastendruck (Browser erlauben Audio erst nach einer Nutzeraktion). */
function audioInit() {
  if (AC) {
    if (AC.state === 'suspended') AC.resume();
    return;
  }
  try {
    buildGraph(new (window.AudioContext || window.webkitAudioContext)());
  } catch (e) {
    AC = null;
  }
}
/** MIDI-Notennummer in Frequenz (Hz) umrechnen, 69 = A4 = 440 Hz. */
const mtof = n => 440 * 2 ** ((n - 69) / 12);
/** Spielt einen Synth-Ton: Frequenz f, Start t, Dauer d, Wellenform, Lautstärke, Ziel-Knoten, optionales Gleiten zur Frequenz glide, Anschlagzeit att. */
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
/** Spielt gefiltertes Rauschen (für Explosionen, Snare, Hi-Hat usw.). */
function noise(t, d, vol, type, fq, dest) {
  const s = AC.createBufferSource(),
    f = AC.createBiquadFilter(),
    g = AC.createGain();
  s.buffer = NB;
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
/** Akkordbausteine in Halbtönen (Moll-Dreiklang usw.) für die Songs. */
const m3 = [0, 3, 7],
  M3 = [0, 4, 7],
  dim = [0, 3, 6];
/** Alle Songs des Synth-Sequencers. Felder: bpm Tempo, root Grundton, prog Akkordfolge, dr Schlagzeug-Stufe, hb Herzschlag, ind Industrie-Klicks, pad/arp/lead Instrumente. */
const SONGS = {
  title: { bpm: 66, roots: [45, 41, 38, 40], ch: [m3, M3, m3, M3], dr: 0, pad: 1, arp: 4, lead: 0 },
  over: { bpm: 56, roots: [45, 44, 43, 40], ch: [m3, dim, M3, M3], dr: 0, pad: 1, arp: 8, lead: 0 },
  win: { bpm: 118, roots: [48, 43, 45, 41], ch: [M3, M3, m3, M3], dr: 2, pad: 1, arp: 1, lead: 2 },
  play: { bpm: 132, roots: [45, 41, 38, 40], ch: [m3, M3, m3, M3], dr: 2, lead: 1 },
  boss: { bpm: 152, roots: [45, 45, 46, 44], ch: [m3, m3, M3, dim], dr: 3, lead: 3 },
  lv0: { bpm: 100, roots: [45, 41, 38, 40], ch: [m3, M3, m3, M3], dr: 1, pad: 1, arp: 2, lead: 1, hb: 1 },
  lv1: { bpm: 124, roots: [40, 36, 38, 35], ch: [m3, M3, M3, M3], dr: 2, arp: 1, lead: 0, ind: 1 },
  lv2: { bpm: 112, roots: [41, 40, 38, 37], ch: [M3, m3, m3, dim], dr: 2, pad: 1, arp: 2, lead: 1 },
  shop: { bpm: 96, roots: [48, 45, 41, 43], ch: [M3, m3, M3, M3], dr: 0, lead: 0 }
};
/** Melodie des Sieg-Bildschirms (Notenversatz je Sechzehntel, null = Pause). */
const MELW = [
  { 0: 79, 4: 76, 6: 79, 8: 84, 12: 83 },
  { 0: 83, 4: 79, 8: 74, 12: 79 },
  { 0: 81, 4: 76, 6: 81, 8: 84, 12: 88 },
  { 0: 84, 4: 81, 8: 77, 12: 84, 14: 86 }
];
/** Melodie des gemeinsamen Boss-Themas. */
const MELB = [
  { 0: 69, 2: 69, 3: 72, 6: 71, 8: 69, 10: 76, 12: 74, 14: 72 },
  { 0: 69, 2: 69, 3: 72, 6: 71, 8: 76, 10: 79, 12: 77, 14: 76 },
  { 0: 70, 2: 70, 3: 74, 6: 72, 8: 70, 10: 77, 12: 76, 14: 74 },
  { 0: 68, 3: 71, 6: 74, 8: 77, 10: 76, 12: 74, 14: 71 }
];
/** Melodien der drei Sektoren. */
const MEL = [
  { 0: 76, 3: 74, 6: 72, 8: 69, 12: 72, 14: 74 },
  { 0: 72, 3: 69, 6: 65, 8: 69, 10: 72, 12: 77 },
  { 0: 74, 3: 77, 6: 81, 8: 79, 10: 77, 12: 74 },
  { 0: 76, 4: 71, 6: 68, 8: 71, 12: 76, 14: 80 }
];
/** Wechselt den laufenden Song (Synth und Musikdatei) und startet ihn von vorn. */
const setSong = s => {
  if (song !== s) {
    song = s;
    stepI = 0;
  }
};
/* Dateien aus assets/ (siehe assets/manifest.js). Sind sie da, spielen sie statt des Synthesizers. */
/** Geladene Audiodateien (sfx: Pool je Effekt, mus: Musikstücke) und das gerade laufende Musikstück. */
const AF = { sfx: {}, mus: {} };
let curMus = null;
/* Lautstärke 0..1, im Browser gespeichert. Synth-Grundpegel: Musik 1.6, Effekte 2.4 (der Limiter fängt Spitzen ab). */
const VOL = (() => {
  const d = { mus: 0.8, sfx: 0.8 };
  try {
    return Object.assign(d, JSON.parse(localStorage.getItem('biostorm_vol') || '{}'));
  } catch (e) {
    return d;
  }
})();
/** Überträgt die Lautstärke-Einstellung auf Synth und Musikdatei. fixed = feste Pegel für den Export. */
function applyVol(fixed) {
  const m = fixed ? 1 : VOL.mus,
    x = fixed ? 1 : VOL.sfx;
  if (musG) musG.gain.value = 1.6 * m;
  if (sfxG) sfxG.gain.value = 2.4 * x;
  if (curMus) curMus.volume = VOL.mus;
}
/** Ändert die Lautstärke für mus oder sfx um d (Schritte von 10 %) und speichert sie im Browser. */
function setVol(k, d) {
  VOL[k] = Math.round(clamp(VOL[k] + d, 0, 1) * 10) / 10;
  applyVol();
  try {
    localStorage.setItem('biostorm_vol', JSON.stringify(VOL));
  } catch (e) {}
  if (k == 'sfx') sfx('tick');
}
/** Spielt die passende Musikdatei ab, falls vorhanden; sonst bleibt der Synth zuständig. */
function musicTick() {
  const el = AF.mus[song];
  const want = AC && musicOn && VOL.mus > 0 && el ? el : null;
  if (curMus !== want) {
    if (curMus) curMus.pause();
    curMus = want;
    if (want) {
      want.currentTime = 0;
      want.volume = VOL.mus;
      want.play().catch(() => {});
    }
  }
}
/** Sequencer: plant die nächsten Sechzehntel des Synth-Songs knapp im Voraus. */
function seqTick() {
  musicTick();
  if (!AC || AF.mus[song]) return;
  if (nextT < AC.currentTime) nextT = AC.currentTime + 0.02;
  while (nextT < AC.currentTime + 0.12) {
    const S = SONGS[song],
      dur = 60 / S.bpm / 4;
    if (musicOn) playStep(S, stepI, nextT, dur);
    nextT += dur;
    stepI++;
  }
}
/** Spielt einen Sechzehntel-Schritt eines Songs: Bass, Schlagzeug, Pad, Arpeggio, Melodie. */
function playStep(S, i, t, dur) {
  const st = i % 16,
    bar = (i >> 4) % 4,
    root = S.roots[bar],
    ch = S.ch[bar];
  if (S.dr) {
    if (st % 4 == 0) tone(150, t, 0.16, 'sine', 0.7, musG, 40);
    if (S.dr > 1 && (st == 4 || st == 12)) noise(t, 0.14, 0.35, 'highpass', 1400, musG);
    if (st % 2 == 1 || S.dr > 2) noise(t, 0.035, st % 4 == 2 ? 0.12 : 0.06, 'highpass', 7000, musG);
  }
  if (S.pad) {
    if (st == 0) {
      for (const n of ch) tone(mtof(root + 12 + n), t, dur * 16, 'sawtooth', 0.028, padF, 0, dur * 6);
      tone(mtof(root - 12), t, dur * 16, 'triangle', 0.16, bassF, 0, dur * 3);
    }
  }
  if (S.dr && (st % 2 == 0 || S.dr > 2))
    tone(mtof(root - 12 + (st % 8 == 6 ? 12 : 0)), t, dur * 1.7, 'sawtooth', 0.13, bassF);
  const ae = S.arp || 1;
  if (st % ae == 0)
    tone(
      mtof(root + 12 + ch[((st / ae) | 0) % 3] + (((st / ae) | 0) % 6 >= 3 ? 12 : 0)),
      t,
      S.pad && !S.dr ? dur * 3 : dur * 0.9,
      S.dr ? 'square' : 'triangle',
      S.dr ? 0.03 : 0.07,
      leadF
    );
  if (S.hb && (st == 0 || st == 2 || st == 8 || st == 10))
    tone(st % 8 ? 60 : 80, t, 0.12, 'sine', 0.5, musG, 30);
  if (S.ind && st % 4 == 2) noise(t, 0.06, 0.12, 'bandpass', 3200, musG);
  if (S.lead) {
    const m = (S.lead == 2 ? MELW : S.lead == 3 ? MELB : MEL)[bar][st];
    if (m)
      tone(
        mtof(m),
        t,
        dur * (S.lead == 3 ? 1.8 : 2.6),
        S.lead == 1 ? 'sawtooth' : 'square',
        S.lead == 3 ? 0.05 : 0.045,
        leadF
      );
  }
}
/** Zeitpunkt des letzten Abspielens je Effekt, damit gleiche Effekte sich nicht überlagern. */
const last = {};
/** Spielt Soundeffekt k (Datei aus assets/sfx, sonst Synth). big = große Variante. */
function sfx(k, big) {
  const t = performance.now() / 1000;
  if (
    last[k] &&
    t - last[k] <
      ({ shot: 0.07, hit: 0.04, scrape: 0.15, eshot: 0.09, clink: 0.05, homing: 0.12, coin: 0.03 }[k] || 0)
  )
    return;
  last[k] = t;
  if (NET && NET.on && NET.role == 'host') NET.ev.push(['s', k, big ? 1 : 0]);
  const key = k == 'boom' && big ? 'boomBig' : k,
    f = AF.sfx[key];
  if (f) {
    const e = f.pool[f.i++ % f.pool.length];
    try {
      e.currentTime = 0;
      e.volume = VOL.sfx;
      e.play().catch(() => {});
    } catch (x) {}
    return;
  }
  if (AC) synthSfx(k, big, AC.currentTime);
}
/** Eingebaute Synth-Version jedes Soundeffekts. Wird auch zum Erzeugen der WAV-Dateien benutzt. */
function synthSfx(k, big, t) {
  switch (k) {
    case 'shot':
      tone(1100, t, 0.05, 'square', 0.035, sfxG, 500);
      break;
    case 'hit':
      tone(320, t, 0.04, 'square', 0.1, sfxG, 180);
      break;
    case 'boom':
      noise(t, big ? 0.7 : 0.3, big ? 0.6 : 0.35, 'lowpass', big ? 600 : 1200, sfxG);
      tone(big ? 90 : 140, t, big ? 0.6 : 0.25, 'sawtooth', 0.15, sfxG, 30);
      break;
    case 'coin':
      tone(880, t, 0.07, 'sine', 0.12, sfxG, 1760);
      break;
    case 'power':
      [523, 659, 784, 1046].forEach((f, j) => tone(f, t + j * 0.06, 0.12, 'triangle', 0.15, sfxG));
      break;
    case 'hurt':
      tone(220, t, 0.18, 'sawtooth', 0.18, sfxG, 70);
      break;
    case 'scrape':
      noise(t, 0.12, 0.4, 'bandpass', 500, sfxG);
      break;
    case 'buy':
      tone(660, t, 0.1, 'triangle', 0.18, sfxG);
      tone(990, t + 0.08, 0.16, 'triangle', 0.18, sfxG);
      break;
    case 'no':
      tone(120, t, 0.15, 'square', 0.1, sfxG);
      break;
    case 'tick':
      tone(1500, t, 0.03, 'sine', 0.14, sfxG);
      break;
    case 'clink':
      tone(2200, t, 0.04, 'square', 0.09, sfxG, 3000);
      noise(t, 0.04, 0.2, 'highpass', 6000, sfxG);
      break;
    case 'node':
      noise(t, 0.5, 0.5, 'lowpass', 700, sfxG);
      tone(80, t, 0.5, 'sawtooth', 0.2, sfxG, 30);
      break;
    case 'open':
      tone(110, t, 0.9, 'sawtooth', 0.15, sfxG, 50);
      noise(t, 0.9, 0.2, 'bandpass', 300, sfxG);
      break;
    case 'regrow':
      tone(55, t, 0.7, 'sawtooth', 0.16, sfxG, 130);
      break;
    case 'charge':
      tone(200, t, 0.9, 'sawtooth', 0.07, sfxG, 1400);
      break;
    case 'laser':
      noise(t, 1.3, 0.22, 'bandpass', 1800, sfxG);
      tone(95, t, 1.3, 'square', 0.08, sfxG);
      break;
    case 'shieldDown':
      tone(900, t, 0.7, 'square', 0.1, sfxG, 90);
      break;
    case 'shieldUp':
      tone(110, t, 0.5, 'square', 0.1, sfxG, 900);
      break;
    case 'lock':
      tone(1320, t, 0.06, 'square', 0.06, sfxG);
      tone(1320, t + 0.1, 0.06, 'square', 0.06, sfxG);
      break;
    case 'overheat':
      for (let j = 0; j < 4; j++) tone(600, t + j * 0.3, 0.25, 'sawtooth', 0.08, sfxG, 950);
      break;
    case 'split':
      noise(t, 1, 0.6, 'lowpass', 500, sfxG);
      tone(50, t, 1, 'sawtooth', 0.25, sfxG, 25);
      break;
    case 'revive':
      tone(220, t, 0.6, 'triangle', 0.15, sfxG, 660);
      break;
    case 'bossDie':
      noise(t, 2.4, 0.7, 'lowpass', 380, sfxG);
      tone(60, t, 2.4, 'sawtooth', 0.25, sfxG, 20);
      break;
    case 'respawn':
      [440, 660, 880].forEach((f, j) => tone(f, t + j * 0.07, 0.1, 'triangle', 0.14, sfxG));
      break;
    case 'homing':
      noise(t, 0.15, 0.2, 'bandpass', 1500, sfxG);
      break;
    case 'eshot':
      tone(520, t, 0.06, 'triangle', 0.07, sfxG, 300);
      break;
    case 'ready':
      tone(880, t, 0.08, 'triangle', 0.15, sfxG);
      tone(1320, t + 0.08, 0.14, 'triangle', 0.15, sfxG);
      break;
    case 'pause':
      tone(660, t, 0.08, 'sine', 0.12, sfxG, 440);
      break;
    case 'start':
      [220, 330, 440, 660].forEach((f, j) => tone(f, t + j * 0.05, 0.4, 'sawtooth', 0.05, sfxG));
      break;
    case 'warn':
      for (let j = 0; j < 4; j++) tone(440, t + j * 0.4, 0.25, 'square', 0.08, sfxG, 330);
      break;
  }
}
