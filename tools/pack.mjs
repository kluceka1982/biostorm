// Biostorm · packt alle Grafiken aus assets/ als Data-URLs in assets/packed.js.
// Grund: Beim Doppelklick auf index.html (file://) darf WebGL keine Bilddateien lesen, Data-URLs aber schon.
// Dazu alle Effekte (nicht die Musik) in assets/packed-sfx.js: Web Audio braucht die Rohdaten, und fetch ist dort verboten.
// Aufruf nach jedem Austausch einer PNG oder eines Effekts: node tools/pack.mjs   (braucht nur Node.js, keine Pakete)
import fs from 'fs';
import path from 'path';
import url from 'url';
import vm from 'vm';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'assets');

// manifest.js ausführen, um die Liste der Grafikdateien zu bekommen
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(assets, 'manifest.js'), 'utf8'), sandbox);
const M = sandbox.window.BIOSTORM_ASSETS;

// Alle Grafikdateien aus Sprites, Hintergründen, Texturen und großen Kulissen sammeln
const files = new Set();
for (const e of Object.values(M.sprites || {})) files.add(typeof e == 'string' ? e : e.file);
for (const f of Object.values(M.backgrounds || {})) files.add(f);
for (const f of Object.values(M.textures || {})) files.add(f);
for (const e of Object.values(M.vistas || {})) files.add(e.file || e);

const out = {};
let missing = 0;
for (const f of [...files].sort()) {
  const fp = path.join(assets, f);
  if (!fs.existsSync(fp)) {
    missing++;
    console.warn('fehlt (eingebaute Grafik wird genutzt):', f);
    continue;
  }
  const type = f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  out[f] = 'data:' + type + ';base64,' + fs.readFileSync(fp).toString('base64');
}

const body =
  '/* Biostorm · automatisch erzeugt von tools/pack.mjs, nicht von Hand bearbeiten.\n' +
  '   Alle Grafiken aus assets/ als Data-URLs, damit der Doppelklick (file://) mit WebGL funktioniert. */\n' +
  'window.BIOSTORM_PACKED = {\n' +
  Object.entries(out)
    .map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v))
    .join(',\n') +
  '\n};\n';
fs.writeFileSync(path.join(assets, 'packed.js'), body);
console.log(Object.keys(out).length + ' Grafiken nach assets/packed.js gepackt' + (missing ? ', ' + missing + ' fehlen' : '') + '.');

/* ---------- Effekte: eigene Datei, damit ein neuer Klang nicht das große Grafikpaket neu schreibt ---------- */

const sounds = {};
for (const f of [...new Set(Object.values(M.sfx || {}))].sort()) {
  const fp = path.join(assets, f);
  if (fs.existsSync(fp)) sounds[f] = fs.readFileSync(fp).toString('base64');
  else console.warn('fehlt (Synthesizer springt ein):', f);
}
fs.writeFileSync(
  path.join(assets, 'packed-sfx.js'),
  '/* Biostorm · automatisch erzeugt von tools/pack.mjs, nicht von Hand bearbeiten.\n' +
    '   Alle Effekte aus assets/sfx als Base64, damit sie beim Doppelklick (file://) durch Web Audio laufen können. */\n' +
    'window.BIOSTORM_PACKED_SFX = {\n' +
    Object.entries(sounds)
      .map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v))
      .join(',\n') +
    '\n};\n'
);
console.log(Object.keys(sounds).length + ' Effekte nach assets/packed-sfx.js gepackt.');
