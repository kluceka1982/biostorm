/* Biostorm · Asset-Lader: liest assets/manifest.js und ersetzt eingebaute Grafiken und Klänge durch die Dateien.
   Fehlt eine Datei, bleibt die eingebaute Version.

   Grafiken und Doppelklick (file://): Dort darf die Grafikkarte (WebGL) keine Bilder aus Dateien lesen.
   Darum kommen Grafiken beim Doppelklick aus assets/packed.js (alle PNGs als Data-URL, erzeugt mit
   node tools/pack.mjs). Auf einer Webseite (http/https) werden die PNG-Dateien direkt geladen.
   Klänge laufen über <audio> und gehen in beiden Fällen direkt aus den Dateien.

   Feinere Grafiken: Ist eine PNG doppelt so groß wie das eingebaute Sprite, wird sie mit doppelter
   Pixeldichte angezeigt (gleiche Größe im Spiel, mehr Details).

   Ladebildschirm (js/loader.js): Jede angeforderte Datei meldet sich mit loadWant, jede fertige (geladen oder
   fehlgeschlagen) mit loadGot. So wartet der Lader, bis alle Grafiken da sind, bevor das Spiel startet. */
(function () {
  const M = window.BIOSTORM_ASSETS;
  if (!M || window.BIOSTORM_NO_FILES) return;
  const dir = 'assets/',
    packed = window.BIOSTORM_PACKED || {},
    local = location.protocol == 'file:',
    // Meldungen an den Ladebildschirm (fehlt er, z. B. in tools/export.html, passiert nichts)
    want = kind => typeof loadWant == 'function' && loadWant(kind),
    got = kind => typeof loadGot == 'function' && loadGot(kind);
  /** Lädt Grafik f (Pfad relativ zu assets/) und ruft cb(bild) auf. */
  const img = (f, cb) => {
    const src = local ? packed[f] : dir + f;
    if (!src) {
      console.warn('Grafik nicht in assets/packed.js, nutze eingebaute:', f);
      return;
    }
    const i = new Image();
    want('img');
    i.onload = () => {
      cb(i);
      got('img');
    };
    i.onerror = () => {
      console.warn('Grafik fehlt, nutze eingebaute:', f);
      got('img');
    };
    i.src = src;
  };
  /** Breite eines eingebauten Sprites in Spielpixeln (für die Pixeldichte geladener Dateien). */
  const builtinW = k => {
    const s = Array.isArray(SP[k]) ? SP[k][0] : SP[k];
    if (!s) return 0;
    return s.w || s.width / (s._res || 1);
  };
  for (const k in M.sprites || {}) {
    const e = M.sprites[k],
      f = typeof e == 'string' ? e : e.file,
      n = e.frames || 1;
    img(f, i => {
      const fw = Math.floor(i.width / n),
        ref = builtinW(k),
        // Pixeldichte: Datei so breit wie das eingebaute Sprite = 1, doppelt so breit = 2
        res = ref ? Math.max(1, Math.round(fw / ref)) : 1,
        fr = [];
      for (let j = 0; j < n; j++) {
        const c = document.createElement('canvas');
        c.width = fw;
        c.height = i.height;
        c._res = res;
        c.getContext('2d').drawImage(i, j * fw, 0, fw, i.height, 0, 0, fw, i.height);
        fr.push(k == 'expl' ? c : fx(c));
      }
      SP[k] = n > 1 || k == 'expl' ? fr : fr[0];
    });
  }
  for (const k in M.backgrounds || {})
    img(M.backgrounds[k], i => {
      // Ebenen sind 480 Spielpixel breit (ältere Dateien 240); 960 breit = doppelte Pixeldichte
      i._res = Math.max(1, Math.floor(i.naturalWidth / LW));
      LFILE[k] = i;
    });
  for (const k in M.textures || {})
    img(M.textures[k], i => {
      // Wandkacheln sind 64 Spielpixel breit; 128 breit = doppelte Pixeldichte
      i._res = Math.max(1, Math.floor(i.naturalWidth / 64));
      WTEX[k] = i;
    });
  const aud = (f, cb) => {
    const a = new Audio();
    a.preload = 'auto';
    want('aud');
    a.addEventListener(
      'canplaythrough',
      () => {
        cb(a);
        got('aud');
      },
      { once: true }
    );
    a.addEventListener(
      'error',
      () => {
        console.warn('Klang fehlt, nutze Synthesizer:', f);
        got('aud');
      },
      { once: true }
    );
    a.src = dir + f;
    a.load();
  };
  for (const k in M.sfx || {})
    aud(M.sfx[k], a => {
      AF.sfx[k] = { pool: [a, a.cloneNode(), a.cloneNode(), a.cloneNode()], i: 0 };
    });
  for (const k in M.music || {})
    aud(M.music[k], a => {
      a.loop = !(SONGS[k] && SONGS[k].once); // Story-Stücke mit once laufen nur einmal
      AF.mus[k] = a;
    });
})();
