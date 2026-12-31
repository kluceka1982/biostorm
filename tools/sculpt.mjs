// Biostorm · erzeugt die Pixel-Remaster-Sprites aus den räumlichen Formen in tools/sculpt/ (Technik: core.mjs).
// Aufruf: node tools/sculpt.mjs [Teil des Namens] [--res 2] [--out assets/sprites]
//   --res  Pixel je Spielpixel (2 = heutige Pixeldichte, 4 = doppelt so fein); js/assets.js erkennt die Dichte selbst.
// Danach node tools/pack.mjs, damit der Doppelklick die neuen Bilder zeigt.
import path from 'path';
import url from 'url';
import fs from 'fs';
import { render, savePng, strip } from './sculpt/core.mjs';
import { FIGURES } from './sculpt/figures.mjs';

const args = process.argv.slice(2),
  opt = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d),
  root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..'),
  res = +opt('--res', 2),
  out = path.resolve(root, opt('--out', 'assets/sprites')),
  only = args[0] || '';
fs.mkdirSync(out, { recursive: true });
for (const [name, f] of Object.entries(FIGURES)) {
  if (!name.includes(only)) continue;
  const t = Date.now();
  // Drehstufen (frames = eine Form je Bild) liegen wie gewohnt als Streifen nebeneinander
  const shots = (f.frames || [f.scene]).map(scene => render({ ...f, scene, res }));
  savePng(path.join(out, name + '.png'), strip(shots));
  console.log(name, f.w * res + '×' + f.h * res, Date.now() - t + ' ms');
}
