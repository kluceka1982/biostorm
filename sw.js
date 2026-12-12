/* Biostorm · Service Worker für die Handy-App (PWA, ab v0.4.55, eingehängt von js/mobile.js nur über http(s)).
   Strategie "erst Netz, dann Speicher": Online kommt immer die neueste Fassung von GitHub Pages (kein
   Versions-Pflegen nötig), jede geladene Datei wird nebenbei gespeichert. Ohne Netz liefert der Speicher die
   zuletzt geladene Fassung, das Spiel läuft also offline weiter (online spielen braucht natürlich Netz).
   Gespeichert werden nur Dateien der eigenen Seite (keine Schriften von Google, kein PeerJS-Server). */

/** Name des Speichers; nur ändern, wenn sich das Speicherformat grundlegend ändert. */
const SW_CACHE = 'biostorm-v1';

/** Startdateien, die schon beim Installieren in den Speicher kommen (der Rest beim ersten Laden). */
const SW_START = ['./', './index.html', './css/style.css', './manifest.webmanifest', './icons/icon-192.png'];

// Installieren: Startdateien speichern und sofort übernehmen
self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(SW_CACHE)
      .then(c => c.addAll(SW_START))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

// Aktivieren: alte Speicher anderer Namen löschen und offene Seiten gleich übernehmen
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k != SW_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Laden: erst das Netz fragen, Antwort speichern; scheitert das Netz, aus dem Speicher liefern
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method != 'GET' || new URL(req.url).origin != self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok && res.type == 'basic') {
          const copy = res.clone();
          caches.open(SW_CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
