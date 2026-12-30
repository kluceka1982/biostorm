/* Biostorm · Asset-Lader: liest assets/manifest.js und ersetzt eingebaute Grafiken und Klänge durch die Dateien.
   Fehlt eine Datei, bleibt die eingebaute Version.

   Grafiken und Doppelklick (file://): Dort darf die Grafikkarte (WebGL) keine Bilder aus Dateien lesen.
   Darum kommen Grafiken beim Doppelklick aus assets/packed.js (alle PNGs als Data-URL, erzeugt mit
   node tools/pack.mjs). Auf einer Webseite (http/https) werden die PNG-Dateien direkt geladen.
   Musik läuft über <audio> und geht in beiden Fällen direkt aus den Dateien.

   Effekte werden einmal geladen und als AudioBuffer dekodiert (js/audio.js spielt sie über Web Audio ab). Auf einer
   Webseite holt sie fetch; beim Doppelklick ist fetch verboten, dort stecken sie in assets/packed-sfx.js
   (ebenfalls von tools/pack.mjs erzeugt). Wer eine WAV austauscht, lässt danach also node tools/pack.mjs laufen.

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
  // Große Kulissen: nur ablegen, das Sprite baut vistaArt (js/vistaart.js) beim Vorladen des Sektors
  for (const k in M.vistas || {}) {
    const e = M.vistas[k];
    img(e.file || e, i => (VISTA_FILE[k] = { img: i, frames: e.frames || 1 }));
  }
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

  /* --- Effekte: einmal laden, dekodieren, im Speicher behalten --- */
  const packedSfx = window.BIOSTORM_PACKED_SFX || {};
  /** Rohdaten der Klangdatei f als ArrayBuffer (Promise): aus packed-sfx.js oder per fetch. */
  const sfxBytes = async f => {
    if (local) {
      if (!packedSfx[f]) throw new Error('nicht in assets/packed-sfx.js');
      const bin = atob(packedSfx[f]),
        out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out.buffer;
    }
    const res = await fetch(dir + f);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.arrayBuffer();
  };
  // Dekodieren braucht einen Audio-Kontext. Ein Offline-Kontext darf das schon vor der ersten Taste.
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext,
    decoder = Offline && new Offline(1, 1, 44100);
  /** Lädt Effekt k aus Datei f; scheitert das, spielt später der Synthesizer. */
  const loadSfx = async (k, f) => {
    want('aud');
    try {
      const bytes = await sfxBytes(f);
      // Rückruf-Form statt Promise, weil ältere Safari-Versionen nur sie kennen
      AF.sfx[k] = await new Promise((ok, fail) => decoder.decodeAudioData(bytes, ok, fail));
    } catch (e) {
      console.warn('Klang fehlt, nutze Synthesizer:', f, e && e.message);
    }
    got('aud');
  };
  for (const k in M.sfx || {}) loadSfx(k, M.sfx[k]);
  // Der gepackte Text wird nach dem Dekodieren nicht mehr gebraucht
  window.BIOSTORM_PACKED_SFX = null;

  /* --- Musik: <audio>-Elemente --- */
  for (const k in M.music || {})
    aud(M.music[k], a => {
      a.loop = !(SONGS[k] && SONGS[k].once); // Story-Stücke mit once laufen nur einmal
      AF.mus[k] = a;
    });
})();
