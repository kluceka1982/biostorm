// Biostorm · Starttest vor jedem Push: Startet das Spiel wie beim Spieler und meldet jeden Skriptfehler.
//
// Aufruf (braucht Node.js und Playwright mit Chromium, wie tools/balance.mjs):
//   node tools/starttest.mjs
//
// Geprüft werden beide Wege, auf denen das Spiel läuft:
//   1. per Doppelklick (file://index.html)
//   2. über http wie auf GitHub Pages (kleiner eingebauter Server auf einem freien Port)
// Je Weg: Seite laden, Intro mit Klick und Esc überspringen, ein paar Sekunden im Hauptmenü bleiben,
// einmal "Ein Pilot" starten und kurz fliegen. Jeder Fehler (pageerror, console.error) wird gesammelt.
// Ergebnis: Exit-Code 0 = alles sauber, 1 = Fehler gefunden (mit Stapelzeilen).
//
// Hintergrund: In v0.4.7 brach ein Zugriff auf den Spielzustand G im Titelbildschirm (G ist dort null)
// jedes Bild ab, man sah nur den leeren Hintergrund. Solche Fehler fängt dieser Test.
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
import url from 'url';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');

/** Dateiendung -> MIME-Typ für den kleinen Testserver. */
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.wav': 'audio/wav', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json'
};

/** Startet einen statischen Server auf root (wie GitHub Pages) und liefert ihn samt Port zurück. */
function startServer() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(root, rel == '/' ? 'index.html' : rel);
    // Nur Dateien im Spielordner ausliefern
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, () => resolve(server)));
}

/** Kurze Pause in Millisekunden. */
const wait = ms => new Promise(r => setTimeout(r, ms));

/** Spielt den Start auf einer Adresse durch und gibt die gesammelten Fehler zurück. */
async function check(browser, address) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + '\n    ' + (e.stack || '').split('\n').slice(1, 4).join('\n    ')));
  page.on('console', m => {
    // Online-Fehler ohne Netz (PeerJS) sind hier kein Startfehler
    if (m.type() == 'error' && !/peerjs|ERR_|net::/i.test(m.text())) errors.push(m.text());
  });
  await page.goto(address);
  // Ladebildschirm abwarten (js/loader.js): erst danach läuft das Spiel
  await page.waitForFunction(() => typeof LOAD != 'undefined' && LOAD.done, null, { timeout: 120000 });
  await wait(1000);
  // Intro überspringen: Klick weckt den Ton, Esc springt weiter
  await page.mouse.click(400, 300);
  await wait(1000);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape');
    await wait(1200);
  }
  const titleState = await page.evaluate(() => state);
  await wait(3000);
  // Hauptmenü: zweiter Eintrag "Ein Pilot", dann Bestätigungen bis ins Spiel
  await page.keyboard.press('ArrowDown');
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Enter');
    await wait(1200);
  }
  await wait(4000);
  // Beim allerersten Lauf kommt der Story-Vorspann (js/story.js): ihn mit Esc überspringen und dann kurz fliegen
  if ((await page.evaluate(() => state)) == 'story') {
    await page.keyboard.press('Escape');
    await wait(4000);
  }
  const playState = await page.evaluate(() => state);
  await page.close();
  if (titleState != 'title') errors.push('Hauptmenü nicht erreicht (Zustand "' + titleState + '")');
  return { errors, titleState, playState };
}

const server = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const targets = [
  ['Doppelklick (file://)', url.pathToFileURL(path.join(root, 'index.html')).href],
  ['Webseite (http)', 'http://localhost:' + server.address().port + '/index.html']
];
let failed = false;
for (const [name, address] of targets) {
  const { errors, titleState, playState } = await check(browser, address);
  const unique = [...new Set(errors)];
  console.log((unique.length ? 'FEHLER ' : 'OK     ') + name + '  (Titel: ' + titleState + ', danach: ' + playState + ')');
  for (const e of unique) console.log('  - ' + e);
  if (unique.length) failed = true;
}
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
