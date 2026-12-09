/* Biostorm · Asset-Export: schreibt die eingebauten Grafiken und Klänge als Dateien (wird von tools/export.mjs gesteuert). */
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
const png = c => c.toDataURL('image/png').split(',')[1];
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
async function renderSfx(k) {
  const sr = 22050,
    ac = new OfflineAudioContext(1, sr * 3, sr);
  buildGraph(ac, true);
  for (const key in last) delete last[key];
  synthSfx(k == 'boomBig' ? 'boom' : k, k == 'boomBig', 0.01);
  const buf = await ac.startRendering(),
    d = buf.getChannelData(0);
  let e = d.length - 1;
  while (e > 0 && Math.abs(d[e]) < 2e-4) e--;
  const n = Math.min(d.length, e + Math.round(sr * 0.05)),
    out = new AudioBuffer({ length: Math.max(1, n), sampleRate: sr, numberOfChannels: 1 });
  out.copyToChannel(d.subarray(0, n), 0);
  return out;
}
async function renderSong(name) {
  const S = SONGS[name],
    dur = 60 / S.bpm / 4,
    sr = 22050,
    loop = 64 * dur,
    ac = new OfflineAudioContext(1, Math.ceil(sr * loop * 2), sr);
  buildGraph(ac, true);
  for (let i = 0; i < 128; i++) playStep(S, i, i * dur + 0.001, dur);
  const buf = await ac.startRendering(),
    st = Math.round(sr * loop),
    n = Math.round(sr * loop),
    out = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 });
  out.copyToChannel(buf.getChannelData(0).subarray(st, st + n), 0);
  return lvl(out, 0.14);
}
/* Pegel angleichen: Musik auf gleiche Lautheit (RMS), sanft begrenzt */
function lvl(b, rms) {
  const d = b.getChannelData(0);
  let q = 0;
  for (let i = 0; i < d.length; i++) q += d[i] * d[i];
  const g = rms / Math.sqrt(q / d.length || 1e-9);
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * g * 1.1) / 1.1;
  return b;
}
async function exportAll() {
  const M = window.BIOSTORM_ASSETS,
    out = {};
  for (const k in M.sprites) {
    const e = M.sprites[k],
      v = SP[k];
    const list = Array.isArray(v) ? v.map(x => x.img || x) : [v.img || v];
    out[e.file] = png(strip(list));
  }
  for (const k in M.backgrounds) {
    const [th, n] = k.split('_');
    out[M.backgrounds[k]] = png(layer(th, n));
  }
  for (const k in M.textures) out[M.textures[k]] = png(wallTex(k));
  for (const k in M.sfx) out[M.sfx[k]] = wav(await renderSfx(k));
  for (const k in M.music) out[M.music[k]] = wav(await renderSong(k));
  return out;
}
