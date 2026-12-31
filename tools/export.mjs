// Biostorm · erzeugt alle Dateien in assets/ aus den eingebauten Grafiken und dem Synthesizer.
// Aufruf: node tools/export.mjs  (braucht Node.js und Playwright mit Chromium: npm i -D playwright && npx playwright install chromium)
// Achtung: überschreibt vorhandene Dateien in assets/. Eigene, ausgetauschte Dateien vorher sichern.
// Danach wird assets/packed.js automatisch neu gepackt (tools/pack.mjs).
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import url from 'url';
import { FIGURES } from './sculpt/figures.mjs';
const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const only = process.argv[2]; // optional: Teil des Dateinamens, z. B. "music/" oder "ship"
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const p = await b.newPage();
p.on('pageerror', e => console.error(e.message));
await p.goto(url.pathToFileURL(path.join(root, 'tools/export.html')).href);
await p.waitForTimeout(500);
const files = await p.evaluate(o => exportAll(o), only);
let n = 0;
for (const [f, b64] of Object.entries(files)) {
  if (only && !f.includes(only)) continue;
  // Räumlich geformte Sprites kommen aus tools/sculpt.mjs und werden hier nicht überschrieben
  if (FIGURES[path.basename(f, '.png')]) {
    console.log('übersprungen (node tools/sculpt.mjs):', f);
    continue;
  }
  const fp = path.join(root, 'assets', f);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, Buffer.from(b64, 'base64'));
  n++;
}
console.log(n + ' Dateien nach assets/ geschrieben.');
await b.close();
// Grafiken für den Doppelklick (file://) neu packen
await import('./pack.mjs');
