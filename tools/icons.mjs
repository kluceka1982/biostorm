// Biostorm · App-Symbole für die Handy-App (PWA, js/mobile.js, manifest.webmanifest) erzeugen.
//
// Aufruf (braucht Node.js und Playwright mit Chromium, wie tools/starttest.mjs):
//   node tools/icons.mjs
//
// Lädt das Spiel per Doppelklick-Adresse, nimmt das Schiff von Pilot 1 (SP.ship0, js/sprites.js) und malt es
// pixelscharf auf einen dunklen Grund mit grünem Bio-Schein. Schreibt icons/icon-180.png (Apple),
// icon-192.png und icon-512.png, dazu zwei Windows-Symbole: icons/favicon.ico (16, 32, 48 px, Browser-Tab,
// eingebunden in index.html) und icons/biostorm.ico (16 bis 256 px, z. B. für eine Verknüpfung auf dem Desktop). Das Schiff steht mittig im inneren Kreis (60 %), damit Android das
// 512er-Symbol als "maskable" rund oder eckig zuschneiden kann, ohne etwas abzuschneiden.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import url from 'url';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto(url.pathToFileURL(path.join(root, 'index.html')).href);
await page.waitForFunction(() => typeof LOAD != 'undefined' && LOAD.done, null, { timeout: 120000 }); // Ladebildschirm abwarten (js/loader.js)
await page.waitForFunction(() => typeof SP != 'undefined' && SP.ship0 && SP.ship0[2] && SP.ship0[2].img, null, { timeout: 30000 });
fs.mkdirSync(path.join(root, 'icons'), { recursive: true });
/**
 * Malt das Symbol in Kantenlänge n und gibt es als PNG-Puffer zurück. Kleine Größen (bis 48 px) lassen den
 * Ring weg und zeigen das Schiff größer, sonst wäre es im Browser-Tab nur ein grauer Fleck.
 */
async function render(n) {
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
    const small = n <= 48;
    // Grüner Bio-Ring hinter dem Schiff (nur große Symbole)
    if (!small) {
      g.strokeStyle = '#9cff6a55';
      g.lineWidth = n * 0.02;
      g.beginPath();
      g.arc(n / 2, n / 2, n * 0.3, 0, Math.PI * 2);
      g.stroke();
    }
    // Schiff auf etwa die Hälfte der Kantenlänge (klein: fast die ganze Fläche)
    const k = (n * (small ? 0.92 : 0.46)) / Math.max(s.width, s.height);
    // Vergrößern pixelscharf, beim Verkleinern (16–32 px) geglättet, sonst fallen Pixel zufällig weg
    g.imageSmoothingEnabled = k < 1;
    g.drawImage(s, n / 2 - (s.width * k) / 2, n / 2 - (s.height * k) / 2, s.width * k, s.height * k);
    return c.toDataURL('image/png');
  }, n);
  return Buffer.from(data.split(',')[1], 'base64');
}

/**
 * Packt PNG-Bilder in eine .ico-Datei (seit Windows Vista dürfen ICO-Einträge PNG enthalten).
 * Aufbau: 6 Byte Kopf, je Bild 16 Byte Verzeichniseintrag, danach die PNG-Daten hintereinander.
 * Breite/Höhe 0 im Eintrag bedeutet 256 px.
 */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0); // reserviert
  head.writeUInt16LE(1, 2); // Typ 1 = Symbol
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(([n, png], i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(n >= 256 ? 0 : n, e); // Breite
    head.writeUInt8(n >= 256 ? 0 : n, e + 1); // Höhe
    head.writeUInt8(0, e + 2); // keine Farbpalette
    head.writeUInt8(0, e + 3); // reserviert
    head.writeUInt16LE(1, e + 4); // Farbebenen
    head.writeUInt16LE(32, e + 6); // Bit je Pixel
    head.writeUInt32LE(png.length, e + 8); // Größe der Bilddaten
    head.writeUInt32LE(offset, e + 12); // Lage der Bilddaten in der Datei
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map(([, png]) => png)]);
}

// App-Symbole (PNG) für Manifest und Apple
for (const size of [180, 192, 512]) {
  fs.writeFileSync(path.join(root, 'icons', 'icon-' + size + '.png'), await render(size));
  console.log('icons/icon-' + size + '.png');
}
// Windows-Symbole (ICO): klein für den Browser-Tab, groß für Verknüpfungen
const sizes = [16, 24, 32, 48, 64, 128, 256],
  png = {};
for (const n of sizes) png[n] = await render(n);
fs.writeFileSync(path.join(root, 'icons', 'favicon.ico'), ico([16, 32, 48].map(n => [n, png[n]])));
console.log('icons/favicon.ico');
fs.writeFileSync(path.join(root, 'icons', 'biostorm.ico'), ico(sizes.map(n => [n, png[n]])));
console.log('icons/biostorm.ico');
await browser.close();
