/* Biostorm · Asset-Export: schreibt die eingebauten Grafiken und Klänge als Dateien (wird von tools/export.mjs gesteuert). */
/** Wandelt einen Audio-Puffer in eine WAV-Datei (16 Bit, mono) und gibt sie als Base64 zurück. */
function wav(buf) {
  const d = buf.getChannelData(0),
    n = d.length,
    b = new ArrayBuffer(44 + n * 2),
    v = new DataView(b),
    w = (o, s) => {
      for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
    };
  w(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, buf.sampleRate, true);
  v.setUint32(28, buf.sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  let s = '';
  const u = new Uint8Array(b);
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
  return btoa(s);
}
/** Canvas als PNG (Base64). */
const png = c => c.toDataURL('image/png').split(',')[1];
/** Legt mehrere Frames nebeneinander in einen Streifen (so erwartet js/assets.js die Sprites). */
function strip(list) {
  const w = list.reduce((a, c) => a + c.width, 0),
    h = Math.max(...list.map(c => c.height)),
    c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  let x = 0;
  for (const f of list) {
    g.drawImage(f, x, 0);
    x += f.width;
  }
  return c;
}
/**
 * Rendert Soundeffekt k mit dem Synthesizer in einen Puffer (max. 4 s) und
 * schneidet die Stille am Ende ab (alles unter -60 dB vom Spitzenwert).
 */
async function renderSfx(k) {
  // Die Spielschleife läuft im Hintergrund weiter und würde sonst Titelmusik mit in die Datei spielen
  musicOn = false;
  const sr = 22050,
    ac = new OfflineAudioContext(1, sr * 4, sr);
  buildGraph(ac, true);
  synthSfx(k, 0.01);
  const buf = await ac.startRendering(),
    d = buf.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  let e = d.length - 1;
  while (e > 0 && Math.abs(d[e]) < peak * 0.001) e--;
  const n = Math.min(d.length, e + Math.round(sr * 0.03)),
    out = new AudioBuffer({ length: Math.max(1, n), sampleRate: sr, numberOfChannels: 1 });
  out.copyToChannel(d.subarray(0, n), 0);
  // Ganz kurz ausblenden, damit am Schnitt kein Knacken entsteht
  const o = out.getChannelData(0),
    fade = Math.min(n, Math.round(sr * 0.01));
  for (let i = 0; i < fade; i++) o[n - 1 - i] *= i / fade;
  return out;
}

/**
 * Lautheit eines Effekts in dB: der lauteste 200-ms-Abschnitt (RMS), vorher nach dem Gehör gewichtet
 * (K-Filter wie bei LUFS: Tiefen unter 40 Hz weg, Höhen ab 1,5 kHz um 4 dB angehoben).
 * Damit wird SFX_TRIM in js/audio.js bestimmt (Ziele stehen dort, Messung mit measureSfx).
 */
async function loudness(buf) {
  const sr = buf.sampleRate,
    win = Math.round(sr * 0.2),
    ac = new OfflineAudioContext(1, buf.length + win, sr), // Stille am Ende, damit kurze Effekte ein volles Fenster haben
    src = ac.createBufferSource(),
    low = ac.createBiquadFilter(),
    high = ac.createBiquadFilter();
  src.buffer = buf;
  low.type = 'highpass';
  low.frequency.value = 38;
  low.Q.value = -6; // Güte 0,5 (Web Audio erwartet hier dB)
  high.type = 'highshelf';
  high.frequency.value = 1500;
  high.gain.value = 4;
  src.connect(low);
  low.connect(high);
  high.connect(ac.destination);
  src.start();
  const d = (await ac.startRendering()).getChannelData(0);
  let sum = 0,
    best = 0;
  for (let i = 0; i < d.length; i++) {
    sum += d[i] * d[i] - (i >= win ? d[i - win] * d[i - win] : 0);
    best = Math.max(best, sum);
  }
  return 10 * Math.log10(best / win + 1e-12);
}

/** Misst alle Effekte und gibt ihre Lautheit in dB zurück (Hilfe zum Abmischen von SFX_TRIM). */
async function measureSfx() {
  const out = {};
  for (const k of SOUND.names()) out[k] = Math.round((await loudness(await renderSfx(k))) * 10) / 10;
  return out;
}

/**
 * Rendert einen Song als nahtlose Schleife: Er wird zweimal gespielt und nur
 * der zweite Durchlauf behalten, damit Hall und Echo vom Ende schon am Anfang
 * mitklingen (sonst hört man beim Sprung zurück ein Loch).
 */
async function renderSong(name) {
  musicOn = false; // siehe renderSfx
  const S = compileSong(name),
    sr = 22050,
    loop = S.steps * S.stepDur,
    once = !!S.def.once, // einmalige Stücke: von vorn rendern, plus 2 s Nachhall statt einer zweiten Runde
    ac = new OfflineAudioContext(1, Math.ceil(sr * (once ? loop + 2 : loop * 2)), sr);
  buildGraph(ac, true);
  for (let i = 0; i < S.steps * (once ? 1 : 2); i++) playStep(name, i, i * S.stepDur + 0.001);
  const buf = await ac.startRendering(),
    n = Math.round(sr * loop),
    len = once ? buf.length : n,
    out = new AudioBuffer({ length: len, sampleRate: sr, numberOfChannels: 1 });
  out.copyToChannel(once ? buf.getChannelData(0) : buf.getChannelData(0).subarray(n, n * 2), 0);
  return lvl(out, 0.16);
}

/** Pegel angleichen: alle Musikstücke auf gleiche Lautheit (RMS), Spitzen sanft begrenzt. */
function lvl(b, rms) {
  const d = b.getChannelData(0);
  let q = 0;
  for (let i = 0; i < d.length; i++) q += d[i] * d[i];
  const g = rms / Math.sqrt(q / d.length || 1e-9);
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * g * 1.1) / 1.1;
  return b;
}

/** Erzeugt alle Dateien für assets/ als Base64 (Pfad → Inhalt). */
async function exportAll(only) {
  // only: nur Dateien, deren Pfad diesen Text enthält (spart Zeit, Musik braucht am längsten)
  const want = f => !only || f.includes(only);
  const M = window.BIOSTORM_ASSETS,
    out = {};
  for (const k in M.sprites) {
    const e = M.sprites[k],
      v = SP[k];
    const list = Array.isArray(v) ? v.map(x => x.img || x) : [v.img || v];
    if (want(e.file)) out[e.file] = png(strip(list));
  }
  for (const k in M.backgrounds) {
    const [th, n] = k.split('_');
    if (want(M.backgrounds[k])) out[M.backgrounds[k]] = png(layer(th, n));
  }
  for (const k in M.textures) if (want(M.textures[k])) out[M.textures[k]] = png(wallTex(k));
  for (const k in M.vistas) {
    // Große Kulissen: das eingebaute Bild erzeugen (dauert je Bild bis zu einigen Sekunden)
    const f = M.vistas[k].file || M.vistas[k];
    if (want(f)) out[f] = png(strip([VISTA_MAKE[k]()].flat().map(s => s.img)));
  }
  for (const k in M.sfx) if (want(M.sfx[k])) out[M.sfx[k]] = wav(await renderSfx(k));
  for (const k in M.music) if (want(M.music[k])) out[M.music[k]] = wav(await renderSong(k));
  return out;
}
