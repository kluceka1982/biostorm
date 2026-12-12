// Biostorm · App-Symbole für die Handy-App (PWA, js/mobile.js, manifest.webmanifest) erzeugen.
//
// Aufruf (braucht Node.js und Playwright mit Chromium, wie tools/starttest.mjs):
//   node tools/icons.mjs
//
// Lädt das Spiel per Doppelklick-Adresse, nimmt das Schiff von Pilot 1 (SP.ship0, js/sprites.js) und malt es
// pixelscharf auf einen dunklen Grund mit grünem Bio-Schein. Schreibt icons/icon-180.png (Apple),
// icon-192.png und icon-512.png. Das Schiff steht mittig im inneren Kreis (60 %), damit Android das
// 512er-Symbol als "maskable" rund oder eckig zuschneiden kann, ohne etwas abzuschneiden.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import url from 'url';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto(url.pathToFileURL(path.join(root, 'index.html')).href);
await page.waitForFunction(() => typeof SP != 'undefined' && SP.ship0 && SP.ship0[2] && SP.ship0[2].img, null, { timeout: 30000 });
fs.mkdirSync(path.join(root, 'icons'), { recursive: true });
for (const size of [180, 192, 512]) {
  // Per Doppelklick kann das Sprite aus assets/packed.js stammen (Data-URL, nicht "tainted"), toDataURL geht
  const data = await page.evaluate(n => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d'),
      s = SP.ship0[2].img, // Sprite-Objekt: img = Canvas oder Bild in doppelter Pixeldichte
      bg = g.createRadialGradient(n / 2, n * 0.55, 0, n / 2, n / 2, n * 0.7);
    bg.addColorStop(0, '#16301c');
    bg.addColorStop(0.55, '#07140f');
    bg.addColorStop(1, '#020504');
    g.fillStyle = bg;
    g.fillRect(0, 0, n, n);
    // Grüner Bio-Ring hinter dem Schiff
    g.strokeStyle = '#9cff6a55';
    g.lineWidth = n * 0.02;
    g.beginPath();
    g.arc(n / 2, n / 2, n * 0.3, 0, Math.PI * 2);
    g.stroke();
    // Schiff pixelscharf auf etwa die Hälfte der Kantenlänge vergrößern
    const k = (n * 0.46) / Math.max(s.width, s.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(s, n / 2 - (s.width * k) / 2, n / 2 - (s.height * k) / 2, s.width * k, s.height * k);
    return c.toDataURL('image/png');
  }, size);
  fs.writeFileSync(path.join(root, 'icons', 'icon-' + size + '.png'), Buffer.from(data.split(',')[1], 'base64'));
  console.log('icons/icon-' + size + '.png');
}
await browser.close();
