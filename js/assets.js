/* Biostorm · Asset-Lader: liest assets/manifest.js und ersetzt eingebaute Grafiken und Klänge durch die Dateien.
   Funktioniert auch per Doppelklick (file://), weil nur <img> und <audio> benutzt werden. Fehlt eine Datei, bleibt die eingebaute Version. */
(function () {
  const M = window.BIOSTORM_ASSETS;
  if (!M || window.BIOSTORM_NO_FILES) return;
  const dir = 'assets/';
  const img = (f, cb) => {
    const i = new Image();
    i.onload = () => cb(i);
    i.onerror = () => console.warn('Grafik fehlt, nutze eingebaute:', f);
    i.src = dir + f;
  };
  for (const k in M.sprites || {}) {
    const e = M.sprites[k],
      f = typeof e == 'string' ? e : e.file,
      n = e.frames || 1;
    img(f, i => {
      const fw = Math.floor(i.width / n),
        fr = [];
      for (let j = 0; j < n; j++) {
        const c = document.createElement('canvas');
        c.width = fw;
        c.height = i.height;
        c.getContext('2d').drawImage(i, j * fw, 0, fw, i.height, 0, 0, fw, i.height);
        fr.push(k == 'expl' ? c : fx(c));
      }
      SP[k] = n > 1 || k == 'expl' ? fr : fr[0];
    });
  }
  for (const k in M.backgrounds || {})
    img(M.backgrounds[k], i => {
      LFILE[k] = i;
    });
  for (const k in M.textures || {})
    img(M.textures[k], i => {
      WTEX[k] = i;
    });
  const aud = (f, cb) => {
    const a = new Audio();
    a.preload = 'auto';
    a.addEventListener('canplaythrough', () => cb(a), { once: true });
    a.addEventListener('error', () => console.warn('Klang fehlt, nutze Synthesizer:', f), { once: true });
    a.src = dir + f;
    a.load();
  };
  for (const k in M.sfx || {})
    aud(M.sfx[k], a => {
      AF.sfx[k] = { pool: [a, a.cloneNode(), a.cloneNode(), a.cloneNode()], i: 0 };
    });
  for (const k in M.music || {})
    aud(M.music[k], a => {
      a.loop = true;
      AF.mus[k] = a;
    });
})();
