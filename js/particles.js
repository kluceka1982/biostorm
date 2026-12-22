/* Biostorm · Partikelsystem: Funken, Funkenregen, Rauch, Trümmer, Tropfen, Blitze und Druckringe

   Grundidee:
   - Alle Partikel liegen in einem eigenen Vorrat (PFX), nicht im Spielzustand G. Sie sind rein
     optisch, gehen online also nie über die Leitung und kosten keine Bandbreite.
   - Einmalige Ereignisse (Treffer, Explosion, Phasenwechsel) ruft der Gastgeber über pfxNet() auf:
     Die Wirkung entsteht bei ihm sofort und wird als kleines Ereignis an den Gast geschickt, der sie
     dann selbst erzeugt (siehe onData in js/net.js).
   - Dauerhafte Effekte (Triebwerke, Rauch aus beschädigten Bossen, Funken an der Wand) leitet
     pfxAmbient() Bild für Bild aus dem Zustand ab, den beide Seiten ohnehin kennen.
   - Grafik "Klassisch": weniger Partikel und keine Lichter (gxGlow schaltet sich dort selbst ab).
     Der Pixel-Look bleibt gleich, die Effekte müssen also auch ohne Licht gut aussehen.

   Koordinaten: wie die Spiellogik in 960 x 640, gezeichnet wird mit lx() in Spielpixeln.

   Grafiken: Rauchwolken (SP.smoke) und Trümmerstücke (SP.debrisB/M/H) werden hier erzeugt und lassen
   sich wie alle Sprites über assets/manifest.js durch eigene PNG-Dateien ersetzen. */

/* ---------- 1. Einstellungen ---------- */

/** Arten von Partikeln. Hinten = unter den Schüssen gezeichnet (Rauch, Trümmer), sonst vorne. */
const PK = {
  SPARK: 0, // Funke: schnell, glühend, zieht einen kurzen Schweif, fällt nach unten (Funkenregen)
  EMBER: 1, // Glutkorn: langsam, flackert, schwebt aus
  SMOKE: 2, // Rauchwolke: wächst, steigt auf, wird durchsichtig (hinten)
  DEBRIS: 3, // Trümmerstück: dreht sich, glüht anfangs, zieht Rauch hinter sich her (hinten)
  BLAST: 4, // Feuerball einer Explosion (Sprite SP.expl) mit Lichtblitz und Druckwelle
  FLASH: 5, // Kurzer weißer Aufblitz am Einschlag
  RING: 6, // Druckring aus Pixeln, läuft nach außen
  DROP: 7, // Tropfen (Bio-Schleim, Kühlmittel): wie ein Funke, aber ohne Glut
  LARVA: 8, // Larve aus einem getroffenen Brutsack: windet sich, bleibt auf dem Boden liegen und verschrumpelt
  SCORCH: 9, // Glühende Stelle am Boden nach einem großen Abschuss: scrollt mit und verlischt (hinten)
  FLARE: 10 // Lichtkreuz: lange, schmale Strahlen (f = 1: nur senkrecht, Einschlag der Lanze)
};

/** Feintuning des Partikelsystems. */
const PFX_CFG = {
  capModern: 1600, // höchstens so viele Partikel gleichzeitig bei Grafik "Modern"
  capClassic: 900, // ... und bei "Klassisch"
  classicK: 0.6, // Anteil der Partikel bei "Klassisch"
  scroll: 60, // Abdrift nach unten (Logik-Einheiten/s): Rauch und Trümmer bleiben in der scrollenden Welt "liegen"
  sparkGrav: 260, // Schwerkraft für Funken (nach unten = hinter das Schiff)
  dropGrav: 180 // Schwerkraft für Tropfen
};

/** Material je Sektor-Thema: Trümmer-Sprite, Rauchfarbe, Funkenfarbe, Tropfenfarbe. */
const PFX_MAT = {
  bio: { debris: 'debrisB', smoke: '#7f9172', spark: '#c6ff5e', drop: '#9cff6a' },
  deep: { debris: 'debrisB', smoke: '#6f6a9c', spark: '#8fe8ff', drop: '#b08aff' }, // Tiefenschlund: Wolkenwesen
  mech: { debris: 'debrisM', smoke: '#8a909c', spark: '#ffc24a', drop: null },
  hive: { debris: 'debrisH', smoke: '#977a72', spark: '#ff9a7a', drop: '#ff3b6b' },
  ice: { debris: 'debrisI', smoke: '#9fb8c8', spark: '#dff6ff', drop: '#bfefff' }, // Frostschweif: Eissplitter, Reif
  grave: { debris: 'debrisG', smoke: '#6e6a62', spark: '#ffcf6a', drop: null } // Schiffsfriedhof: Rost und Funken
};
/** Material des aktuellen Sektors (oder ein fest gewähltes: 'B' Bio, 'M' Metall, 'H' Kruste). */
function pfxMat(m) {
  if (m == 'M') return PFX_MAT.mech;
  if (m == 'B') return PFX_MAT.bio;
  if (m == 'H') return PFX_MAT.hive;
  const m0 = PFX_MAT[PAL.th] || PFX_MAT.mech;
  // Trümmer-Sprites der neuen Sektoren kommen aus js/sectorart.js; fehlen sie, nimm Metalltrümmer
  return SP[m0.debris] ? m0 : { ...m0, debris: 'debrisM' };
}

/* ---------- 2. Grafiken (austauschbar über assets/manifest.js) ---------- */

/** Neutrale Grauwerte für Rauch (dunkel bis hell). Eingefärbt wird beim Zeichnen. */
const PFX_SMOKE_RAMP = ['#25272b', '#3a3d43', '#55595f', '#767a82', '#9da1a8', '#c8cbd0'].map(rgbOf);

/**
 * Rauchwolke, Frame f von n (wächst und wird löchriger). 16 x 16 Spielpixel in PXS-facher Dichte.
 * Mehrere Beulen ergeben eine wolkige Form, Licht kommt von links oben, Löcher entstehen durch
 * geordnetes Dithering (Bayer-Matrix), damit es auch ohne Halbtransparenz nach SNES aussieht.
 */
function pfxSmokeFrame(f, n) {
  const S = 16 * PXS,
    p = f / (n - 1), // Fortschritt 0..1
    c = document.createElement('canvas');
  c.width = c.height = S;
  c._res = PXS;
  const g = c.getContext('2d'),
    id = g.createImageData(S, S),
    d = id.data;
  // Beulen der Wolke: Mittelpunkt (u, v) und Radius, wachsen mit dem Fortschritt
  const lobes = [
    [0, 0.08, 0.62],
    [-0.36, -0.1, 0.42],
    [0.34, -0.16, 0.4],
    [0.04, -0.4, 0.36],
    [-0.18, 0.36, 0.36],
    [0.28, 0.3, 0.32]
  ];
  const grow = 0.6 + p * 0.4;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = ((x + 0.5) / S) * 2 - 1,
        v = ((y + 0.5) / S) * 2 - 1;
      // Dichte: stärkste Beule an dieser Stelle (1 in der Mitte, 0 am Rand); außerhalb leer
      let dens = 0;
      for (const [cx, cy, r] of lobes) {
        const q = 1 - Math.hypot(u - cx * grow, v - cy * grow) / (r * grow);
        if (q > dens) dens = q;
      }
      if (dens <= 0) continue;
      // Ausgefranster Rand durch Rauschen
      dens += (vnoise(x * 0.18 + f * 3, y * 0.18) - 0.5) * 0.35;
      // Später im Leben löst sich die Wolke auf: Schwelle steigt, das Dithering frisst Löcher
      const bay = BAY[(y & 3) * 4 + (x & 3)],
        b01 = bay + 0.47; // 0 .. 0.94
      if (dens < 0.05 + p * 0.3 + b01 * (0.08 + p * 0.45)) continue;
      // Licht von links oben, dazu leichte Struktur
      const light = 0.45 - u * 0.25 - v * 0.35 + dens * 0.35 + (vnoise(x * 0.35, y * 0.35 + f) - 0.5) * 0.25;
      const k = clamp(Math.round(light * 5 + bay * 0.9 - p * 1.5), 0, 5),
        col = PFX_SMOKE_RAMP[k],
        o = (y * S + x) * 4;
      d[o] = col[0];
      d[o + 1] = col[1];
      d[o + 2] = col[2];
      d[o + 3] = 255;
    }
  g.putImageData(id, 0, 0);
  return c;
}

/**
 * Trümmerstück, Variante f, 8 x 8 Spielpixel. Die Form ist ein gezackter Splitter: Für jede Richtung
 * gibt ein fester Zufallswert den Radius vor. ramp = Farbrampe (Material), extra(u, v) = Zusatzdetail
 * wie Nieten oder Warnstreifen, liefert eine Pixelfarbe oder null.
 */
function pfxChunk(f, ramp, ramp2, extra) {
  const seg = 7; // Anzahl Zacken
  return mkSpr(8, 8, (u, v) => {
    const a = Math.atan2(v, u),
      r = Math.hypot(u, v),
      // Radius dieser Richtung: zwischen zwei Zacken weich verbunden
      t = ((a / TAU + 1) % 1) * seg,
      i = Math.floor(t),
      fr = t - i,
      r0 = 0.45 + 0.5 * hash(f * 17 + i, 3),
      r1 = 0.45 + 0.5 * hash(f * 17 + ((i + 1) % seg), 3),
      rr = (r0 + (r1 - r0) * fr) * 0.95;
    if (r > rr) return null;
    const ex = extra && extra(u, v, f);
    if (ex) return { h: 2, c: ex };
    // Höhe: in der Mitte erhaben, zum Rand abfallend (ergibt eine Kante im Licht)
    const h = 1 + (1 - r / rr) * 2.5;
    // Untere Hälfte mit zweitem Material (z. B. Fleisch unter dem Chitin)
    return { h, m: ramp2 && v > 0.2 + hash(f, 9) * 0.3 ? ramp2 : ramp };
  });
}

/** Erzeugt die eingebauten Partikel-Grafiken (wie buildSprites in js/sprites.js). */
function buildParticleSprites() {
  // Rauch: 6 Frames, vom dichten Ballen bis zum zerfasernden Rest (rohe Canvases, eingefärbt beim Zeichnen)
  SP.smoke = Array.from({ length: 6 }, (_, f) => fx(pfxSmokeFrame(f, 6)));
  // Trümmer je Thema: je 4 Formen
  const four = fn => [0, 1, 2, 3].map(fn);
  // Metall: Plattenstück, eins mit Warnstreifen, eins mit Niete
  SP.debrisM = four(f =>
    pfxChunk(f, RAMP.metal, null, (u, v, k) => {
      if (k == 1 && Math.abs(((u + v) * 3) % 1) < 0.35 && v < 0) return '#e8bf3a';
      if (k == 2 && Math.hypot(u + 0.2, v + 0.15) < 0.16) return '#c9d4e2';
      return null;
    })
  );
  // Bio: Chitin-Splitter mit Fleisch darunter
  SP.debrisB = four(f => pfxChunk(f + 8, RAMP.chitin, RAMP.flesh));
  // Befallener Kern: verkrustete Brocken mit Knochenanteil
  SP.debrisH = four(f => pfxChunk(f + 16, RAMP.crust, RAMP.bone));
}
buildParticleSprites();

/* ---------- 3. Vorrat und Erzeugen ---------- */

/** Zustand: aktive Partikel, freie (wiederverwendbare) Objekte, zuletzt gesehener Sektor. */
const PFX = { list: [], free: [], level: -1, ambT: 0, later: [] };

/** Höchstzahl gleichzeitiger Partikel je nach Grafik-Einstellung. */
const pfxCap = () => (GX.modern ? PFX_CFG.capModern : PFX_CFG.capClassic);
/** Rechnet eine gewünschte Anzahl auf die Grafik-Einstellung um ("Klassisch" = weniger). */
const pfxN = n => Math.max(1, Math.round(GX.modern ? n : n * PFX_CFG.classicK));

/**
 * Legt ein Partikel an (oder gibt null zurück, wenn der Vorrat voll ist).
 * k Art (PK), x/y Ort, vx/vy Geschwindigkeit, life Lebensdauer in s.
 * o (optional): s Größe, c Farbe, g Schwerkraft, d Luftwiderstand (je s), w Drehgeschwindigkeit,
 * f Variante (Sprite-Nummer), a Deckkraft, drift Abdrift nach unten mit der Welt.
 */
function pfxAdd(k, x, y, vx, vy, life, o) {
  if (PFX.list.length >= pfxCap()) return null;
  const q = PFX.free.pop() || {};
  q.k = k;
  q.x = x;
  q.y = y;
  q.vx = vx;
  q.vy = vy;
  q.l = q.m = life;
  q.s = o.s ?? 1;
  q.c = o.c ?? '#ffc24a';
  q.g = o.g ?? 0;
  q.d = o.d ?? 0;
  q.r = R(0, TAU);
  q.w = o.w ?? 0;
  q.f = o.f ?? 0;
  q.a = o.a ?? 1;
  q.drift = o.drift ?? 0;
  q.hc = o.hc; // eigene Glühfarbe frischer Trümmer (sonst orange)
  q.trail = 0; // Zeit bis zum nächsten Rauchwölkchen (Trümmer)
  PFX.list.push(q);
  return q;
}

/** Leert alle Partikel (neuer Sektor, Titel, Händler). */
function pfxClear() {
  for (const q of PFX.list) PFX.free.push(q);
  PFX.list.length = 0;
  PFX.later.length = 0;
}

/** Führt fn nach t Sekunden aus (Nachexplosionen). Läuft in der Teilchenzeit, hält also in Pause und Trefferstopp mit an. */
const pfxLater = (t, fn) => PFX.later.push({ t, fn });
/** Zählt die vorgemerkten Effekte herunter und löst fällige aus. */
function pfxLaterTick(dt) {
  const due = PFX.later.filter(l => (l.t -= dt) <= 0);
  if (!due.length) return;
  PFX.later = PFX.later.filter(l => l.t > 0);
  for (const l of due) l.fn();
}

/** Richtung a (Bogenmaß) mit Tempo s als Geschwindigkeit [vx, vy]. */
const pfxDir = (a, s) => [Math.cos(a) * s, Math.sin(a) * s];

/* ---------- 4. Bausteine ---------- */

/**
 * Funken: n Stück bei (x, y), Grundrichtung dir mit Streuung spread (Bogenmaß), Tempo s0..s1.
 * Ohne Richtung (dir == null) fliegen sie in alle Richtungen.
 */
function pfxSparks(x, y, n, c, dir, spread, s0, s1, life = 0.5) {
  for (let i = pfxN(n); i-- > 0; ) {
    const a = dir == null ? R(0, TAU) : dir + R(-spread, spread),
      [vx, vy] = pfxDir(a, R(s0, s1));
    pfxAdd(PK.SPARK, x, y, vx, vy, R(life * 0.5, life), {
      c,
      g: PFX_CFG.sparkGrav,
      d: 1.6,
      s: Math.random() < 0.3 ? 2 : 1
    });
  }
}

/** Glutkörner: langsam aufsteigend und flackernd. */
function pfxEmbers(x, y, n, c, r = 20) {
  for (let i = pfxN(n); i-- > 0; )
    pfxAdd(PK.EMBER, x + R(-r, r), y + R(-r, r), R(-30, 30), R(-60, -10), R(0.5, 1.2), { c, d: 1.2 });
}

/** Rauch: n Wolken um (x, y) mit Streuradius r, Farbe c, Größe s (1 = 16 Spielpixel), Lebensdauer life. */
function pfxSmoke(x, y, n, c, r = 10, s = 1, life = 1.2) {
  for (let i = pfxN(n); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(5, 40));
    pfxAdd(PK.SMOKE, x + R(-r, r), y + R(-r, r), vx, vy - 25, R(life * 0.6, life), {
      c,
      s: s * R(0.7, 1.15),
      d: 1.5,
      w: R(-0.6, 0.6),
      a: R(0.55, 0.85),
      drift: PFX_CFG.scroll
    });
  }
}

/** Trümmer: n Stücke aus Material mat (pfxMat), fliegen mit Tempo s0..s1 auseinander. */
function pfxDebris(x, y, n, mat, s0 = 60, s1 = 220, life = 1.2) {
  for (let i = pfxN(n); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(s0, s1));
    pfxAdd(PK.DEBRIS, x, y, vx, vy, R(life * 0.6, life), {
      c: mat.debris,
      f: (Math.random() * 4) | 0,
      s: R(0.6, 1.1),
      d: 1.4,
      w: R(-9, 9),
      drift: PFX_CFG.scroll
    });
  }
}

/** Tropfen (Schleim, Kühlmittel): fallen schwerer als Funken und glühen nicht. */
function pfxDrops(x, y, n, c, dir, spread, s0, s1) {
  for (let i = pfxN(n); i-- > 0; ) {
    const a = dir == null ? R(0, TAU) : dir + R(-spread, spread),
      [vx, vy] = pfxDir(a, R(s0, s1));
    pfxAdd(PK.DROP, x, y, vx, vy, R(0.35, 0.7), { c, g: PFX_CFG.dropGrav, d: 2, s: Math.random() < 0.4 ? 2 : 1 });
  }
}

/**
 * Larven, die aus einem getroffenen Brutsack der Brutmutter spritzen (Phil 2026-12-13). Rein optisch: Sie fliegen
 * in Richtung dir (± spread) heraus, bremsen ab, bleiben auf dem Boden liegen (scrollen mit ihm weg), winden sich
 * und verschrumpeln. Dazu Schleimtropfen in Eiterfarbe. n Anzahl, x/y in Logik-Einheiten.
 */
function pfxLarvae(x, y, n, dir, spread) {
  for (let i = pfxN(n); i-- > 0; ) {
    const [vx, vy] = pfxDir(dir + R(-spread, spread), R(90, 230));
    pfxAdd(PK.LARVA, x, y, vx, vy, R(1.3, 2.1), { c: '#e8dca0', d: 3.2, drift: PFX_CFG.scroll, f: Math.floor(R(0, 100)), w: R(-3, 3) });
  }
  pfxDrops(x, y, n * 3, '#c8d86a', dir, spread * 1.2, 60, 220);
}

/**
 * Treffer auf das offene Auge des Mutterkerns (v0.5.8): wie ein normaler Bosstreffer, dazu spritzt trüber Eiter
 * nach unten, ab und zu schießt eine Larve mit heraus (wie aus den Brutsäcken der Brutmutter). Rein optisch.
 */
function pfxEyePus(x, y) {
  pfxBossHit(x, y);
  pfxDrops(x, y, 5, Math.random() < 0.5 ? '#c8d86a' : '#d8c060', Math.PI / 2, 1.1, 70, 240);
  if (Math.random() < 0.18) pfxLarvae(x, y, 1, Math.PI / 2, 0.9);
}

/** Kurzer Aufblitz mit Radius r (Spielpixel). */
const pfxFlash = (x, y, r, c = '#ffffff', life = 0.08) => pfxAdd(PK.FLASH, x, y, 0, 0, life, { s: r, c });

/** Druckring: läuft bis Radius r (Spielpixel) nach außen. */
const pfxRing = (x, y, r, c, life = 0.45) => pfxAdd(PK.RING, x, y, 0, 0, life, { s: r, c });

/* ---------- 5. Effekte für Spielereignisse ---------- */

/**
 * Explosion (ersetzt die alten Funken von explode()): Feuerball, Blitz, Funken, Glut, Rauch und
 * bei großen Explosionen Trümmer. n = Stärke wie bisher, mat = Material ('M', 'B', 'H' oder Sektor).
 */
function pfxExplosion(x, y, n, c, big, mat) {
  if (mat == 'ink') return pfxInk(x, y, n, big); // Tiefsee-Gegner zerfließen statt zu explodieren
  if (mat == 'rime' && typeof pfxShatter == 'function') return pfxShatter(x, y, n, big); // Erfrorene zerspringen (js/rimeart.js)
  if (mat == 'slag') return pfxSlag(x, y, n, big); // Schmiededämonen zerbersten in Schlacke und Funken
  if (mat == 'rust' && typeof pfxRustBlast == 'function') return pfxRustBlast(x, y, n, c, big); // Wiedergänger: rostige Explosion (js/hulkart.js)
  if (mat == 'crush') return pfxCrush(x, y, n, big); // Verschlungene werden zum Loch hin zerrissen
  if (mat == 'short' && typeof pfxShort == 'function') return pfxShort(x, y, n, big); // Kettenhunde: Kurzschluss (js/kerbart.js)
  if (mat == 'dust' && typeof pfxCryptDust == 'function') return pfxCryptDust(x, y, n, big); // Gebundene: Zerfall zu Staub (js/cryptart.js)
  if (mat == 'derez' && typeof pfxDerez == 'function') return pfxDerez(x, y, n, big); // Maskenträger: Bildzerfall (js/masqart.js)
  if (mat == 'howl' && typeof pfxHowl == 'function') return pfxHowl(x, y, n, big); // Schreier: letzter Schrei (js/howlart.js)
  if (mat == 'ash' && typeof pfxAsh == 'function') return pfxAsh(x, y, n, big); // Geblendete: Verglühen (js/glareart.js)
  const M = pfxMat(mat);
  pfxAdd(PK.BLAST, x, y, 0, 0, 0.25, { s: big ? 2 : 1, c });
  pfxFlash(x, y, big ? 14 : 7);
  // Funken: Mischung aus Explosionsfarbe und weiß-heißen Splittern
  for (let i = pfxN(n * 0.8); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(30, big ? 300 : 190));
    pfxAdd(PK.SPARK, x, y, vx, vy, R(0.3, big ? 1.0 : 0.55), {
      c: Math.random() < 0.3 ? '#ffffff' : c,
      g: PFX_CFG.sparkGrav * 0.5,
      d: 1.8,
      s: Math.random() < (big ? 0.5 : 0.25) ? 2 : 1
    });
  }
  pfxEmbers(x, y, n * 0.25, c, big ? 24 : 12);
  pfxSmoke(x, y, big ? 3 + n / 10 : 1 + n / 14, M.smoke, big ? 18 : 8, big ? 1.5 : 0.9, big ? 1.6 : 1);
  if (big || n >= 14) pfxDebris(x, y, big ? 3 + n / 7 : 2, M, 60, big ? 240 : 150, big ? 1.4 : 0.9);
  if (M.drop && !big) pfxDrops(x, y, 4, M.drop, null, 0, 40, 140);
}

/**
 * Tintenwolke (ab v0.5.15, Abschuss der Tiefsee-Gegner im Tiefenschlund, js/abyssart.js): Statt Feuerball und
 * Funken quillt eine fast schwarze Wolke auf, in der ein paar türkise und magenta Leuchtfunken langsam treiben
 * und verlöschen, wie Photophoren eines sterbenden Tiefseewesens. Nur ein schwacher Aufblitz in Türkis.
 * n = Stärke wie bei pfxExplosion, big = großer Gegner.
 */
function pfxInk(x, y, n, big) {
  pfxFlash(x, y, big ? 9 : 5, '#7ff0e0', 0.06);
  // Tinte: mehrere dunkle Wolken, langsamer und länger als Rauch, damit sie sich ausbreitet und stehen bleibt
  for (let i = pfxN(big ? 5 : 3); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(10, big ? 60 : 35));
    pfxAdd(PK.SMOKE, x + R(-6, 6), y + R(-6, 6), vx, vy, R(1.1, big ? 2 : 1.5), {
      c: Math.random() < 0.3 ? '#4a3070' : '#2a2050', // dunkles Tintenviolett, vor dem schwarzen Himmel noch lesbar
      s: (big ? 1.4 : 0.9) * R(0.8, 1.2),
      d: 2.2,
      w: R(-0.4, 0.4),
      a: R(0.75, 0.95),
      drift: PFX_CFG.scroll
    });
  }
  // Leuchtfunken: wenige, langsam treibend und flackernd (Glutkörner ohne Aufstieg)
  for (let i = pfxN(n * 0.4); i-- > 0; ) {
    const [vx, vy] = pfxDir(R(0, TAU), R(8, big ? 70 : 45));
    pfxAdd(PK.EMBER, x + R(-4, 4), y + R(-4, 4), vx, vy, R(0.6, 1.4), { c: Math.random() < 0.25 ? '#ff6ad5' : '#7ff0e0', d: 2 });
  }
}

/**
 * Schlacke- und Funkenregen (ab v0.5.22, Abschuss der Schmiededämonen in der Glutschmiede, js/smeltart.js):
 * Statt eines runden Feuerballs birst der Panzer: ein kurzer orangefarbener Blitz, Funken spritzen steil nach
 * oben und regnen schwer zurück, dunkle Schlackebrocken fallen, ein paar Glutkörner steigen auf und nur wenig
 * schwarzer Rauch. n = Stärke wie bei pfxExplosion, big = großer Gegner.
 */
function pfxSlag(x, y, n, big) {
  pfxFlash(x, y, big ? 11 : 6, '#ffb84a', 0.07);
  // Funkenregen: nach oben geschleudert, die Schwerkraft holt sie schnell zurück
  for (let i = pfxN(n * 1.1); i-- > 0; ) {
    const [vx, vy] = pfxDir(-Math.PI / 2 + R(-1.3, 1.3), R(80, big ? 320 : 220));
    pfxAdd(PK.SPARK, x + R(-3, 3), y + R(-3, 3), vx, vy, R(0.45, big ? 1.2 : 0.8), {
      c: Math.random() < 0.25 ? '#fff1c4' : Math.random() < 0.5 ? '#ffb84a' : '#ff7a26',
      g: PFX_CFG.sparkGrav * 1.8,
      d: 0.9,
      s: Math.random() < (big ? 0.5 : 0.3) ? 2 : 1
    });
  }
  // Schlackebrocken: schwer, fallen mit dem Boden zurück (Trümmer-Sprites der Glutschmiede)
  pfxDebris(x, y, big ? 5 : 3, pfxMat(), 50, big ? 200 : 140, big ? 1.2 : 0.8);
  pfxDrops(x, y, big ? 6 : 3, '#ff6a2a', Math.PI / 2, 1.2, 40, 150); // flüssige Glut tropft ab
  pfxEmbers(x, y, n * 0.3, '#ffb070', big ? 16 : 8);
  pfxSmoke(x, y, big ? 2 : 1, '#2a2220', big ? 12 : 6, big ? 1.1 : 0.7, big ? 1.4 : 0.9);
}

/**
 * Spaghettifizierung (ab v0.5.26, Abschuss der Verschlungenen in der Singularität, js/spagart.js): Statt eines
 * Feuerballs stürzt der Leib in sich zusammen. Ein Kranz violetter Funken fällt nach innen auf einen Punkt, dort
 * blitzt ein oranger Photonenring auf, und die Reste werden in langen Fäden zum Loch (nach oben) gerissen: je
 * Faden eine Spalte von Funken mit gestaffeltem Tempo, die nach oben beschleunigt und sich so zu einer Linie zieht.
 * Dazu ein paar schwarze Splitter, die mitgerissen werden. n = Stärke wie bei pfxExplosion, big = großer Gegner.
 */
function pfxCrush(x, y, n, big) {
  const R0 = big ? 22 : 13; // Radius des einstürzenden Kranzes (Logik-Einheiten)
  // Kranz: startet außen und fliegt genau in der Lebenszeit zur Mitte
  for (let i = pfxN(big ? 18 : 10); i-- > 0; ) {
    const a = R(0, TAU),
      life = R(0.14, 0.2),
      sp = R0 / life;
    pfxAdd(PK.SPARK, x + Math.cos(a) * R0, y + Math.sin(a) * R0, -Math.cos(a) * sp, -Math.sin(a) * sp, life, {
      c: Math.random() < 0.3 ? '#e4d8ff' : '#a58ae6'
    });
  }
  pfxFlash(x, y, big ? 8 : 5, '#ffe0a8', 0.1);
  pfxRing(x, y, big ? 22 : 12, '#ffa858', 0.3); // Photonenring
  // Gezeitenfäden: Spalten aus Funken, die nach oben beschleunigen (negative Schwerkraft = Zug des Lochs)
  for (let f = pfxN(big ? 5 : 3); f-- > 0; ) {
    const fx = x + R(-1, 1) * (big ? 10 : 5),
      drift = R(-30, 30);
    for (let j = 0; j < 7; j++)
      pfxAdd(PK.SPARK, fx, y + R(-2, 2), drift, -40 - j * R(30, 45), R(0.5, big ? 1 : 0.8), {
        c: j < 2 ? '#fff0cc' : j < 4 ? '#ffa858' : '#6e54c2',
        g: -PFX_CFG.sparkGrav * 1.4,
        d: 0.2
      });
  }
  // Schwarze Splitter werden mit nach oben gerissen (Trümmer-Sprites der Singularität)
  for (let i = pfxN(big ? 4 : 2); i-- > 0; )
    pfxAdd(PK.DEBRIS, x + R(-4, 4), y + R(-4, 4), R(-40, 40), R(-120, -40), R(0.5, big ? 1 : 0.7), {
      c: pfxMat().debris,
      f: (Math.random() * 4) | 0,
      s: R(0.5, 0.9),
      g: -220,
      w: R(-9, 9)
    });
  pfxEmbers(x, y, n * 0.2, '#a58ae6', big ? 12 : 6);
}

/**
 * Schuss trifft einen Gegner: Funken (Metall) oder Schleimtropfen (Bio), zurück Richtung Schütze.
 * k = Schussart (b.k), dazu kommt dann der Einschlag der Waffe (impShotFx, js/impact.js).
 */
function pfxHit(x, y, k) {
  if (k) impShotFx(x, y, k);
  const M = pfxMat();
  pfxFlash(x, y, 3, '#ffffff', 0.05);
  // Der Schuss fliegt nach oben, die Splitter spritzen nach unten und zur Seite zurück
  if (M.drop) pfxDrops(x, y, 3, M.drop, Math.PI / 2, 1.1, 60, 170);
  pfxSparks(x, y, M.drop ? 1 : 4, M.spark, Math.PI / 2, 1.0, 90, 260, 0.35);
}

/** Schuss trifft eine verwundbare Stelle des Bosses: helle Funken, ab und zu ein Splitter oder Rauch. */
function pfxBossHit(x, y) {
  const M = pfxMat();
  pfxFlash(x, y, 4, '#fff4c8', 0.05);
  pfxSparks(x, y, 3, M.spark, Math.PI / 2, 1.2, 80, 280, 0.45);
  if (M.drop) pfxDrops(x, y, 2, M.drop, Math.PI / 2, 1.0, 60, 160);
  if (Math.random() < 0.08) pfxDebris(x, y, 1, M, 60, 160, 0.8);
  if (Math.random() < 0.12) pfxSmoke(x, y, 1, M.smoke, 4, 0.5, 0.7);
}

/** Schuss prallt an Panzerung ab: Fächer aus weiß-gelben Funken, keine Trümmer. */
function pfxClink(x, y) {
  pfxSparks(x, y, 5, '#fff08a', Math.PI / 2, 0.9, 140, 340, 0.3);
}

/** Spielerschiff nimmt Treffer: Funken in Schiffsfarbe und ein kleiner Splitter aus der Hülle. */
function pfxHurt(x, y, c) {
  pfxFlash(x, y, 6, c, 0.07);
  pfxSparks(x, y, 10, c, null, 0, 60, 240, 0.45);
  pfxDebris(x, y, 1, PFX_MAT.mech, 60, 140, 0.7);
}

/**
 * Großes Bossereignis (Phasenwechsel, Teil zerstört, Wut): Funkenregen nach oben, der zurückfällt,
 * ein Kranz aus Trümmern, Rauch, Druckring und Blitz. size 1 = normal, 2 = gewaltig.
 */
function pfxBurst(x, y, size = 1, c) {
  const M = pfxMat(),
    col = c || M.spark;
  pfxFlash(x, y, 12 * size, '#ffffff', 0.1);
  pfxRing(x, y, 40 * size, col);
  // Funkenregen: steil nach oben geschleudert, die Schwerkraft holt sie zurück
  for (let i = pfxN(30 * size); i-- > 0; ) {
    const [vx, vy] = pfxDir(-Math.PI / 2 + R(-1.1, 1.1), R(160, 380));
    pfxAdd(PK.SPARK, x + R(-20, 20), y + R(-10, 10), vx, vy, R(0.7, 1.4), {
      c: Math.random() < 0.35 ? '#ffffff' : col,
      g: PFX_CFG.sparkGrav * 1.6,
      d: 0.8,
      s: Math.random() < 0.4 ? 2 : 1
    });
  }
  pfxDebris(x, y, 6 * size, M, 80, 260, 1.6);
  pfxSmoke(x, y, 5 * size, M.smoke, 30 * size, 1.6, 1.8);
  pfxEmbers(x, y, 10 * size, col, 40 * size);
}

/* ---------- 6. Online: Ereignisse an den Gast ---------- */

/** Effekte, die über das Netz ausgelöst werden dürfen (Name im Ereignis -> Funktion). */
const PFX_NET = {
  hit: pfxHit,
  bhit: pfxBossHit,
  clink: pfxClink,
  hurt: pfxHurt,
  burst: pfxBurst,
  larvae: pfxLarvae,
  eyePus: pfxEyePus,
  sparks: pfxSparks // freie Funken (Bremsklötze der Feuerwalze, js/coop.js)
};

/**
 * Löst Effekt name mit Argumenten aus und schickt ihn als Gastgeber an den Gast mit.
 * Zahlen werden gerundet, damit die Ereignisse klein bleiben.
 */
function pfxNet(name, ...args) {
  PFX_NET[name](...args);
  if (NET && NET.on && NET.role == 'host')
    NET.ev.push(['f', name, ...args.map(v => (typeof v == 'number' ? Math.round(v * 10) / 10 : v))]);
}
/** Gast: führt ein empfangenes Effekt-Ereignis ['f', name, ...args] aus (unbekannte Namen werden ignoriert). */
function pfxFromNet(e) {
  const fn = PFX_NET[e[1]];
  if (fn) fn(...e.slice(2));
}

/* ---------- 7. Dauerhafte Effekte aus dem Spielzustand ---------- */

/**
 * Erzeugt Partikel, die sich aus dem Zustand ergeben (läuft beim Gastgeber und beim Gast gleich):
 * Triebwerke, Funken beim Schrammen an der Wand, Rauch aus beschädigten Schiffen, Zielsuchraketen
 * und Raketen-Pfeile, Rauch und Funken aus beschädigten Bossen und zerstörten Bossteilen.
 * Raten sind "pro Sekunde": chance(r) ist in einem Bild mit Wahrscheinlichkeit r * dt wahr.
 */
function pfxAmbient(dt) {
  const chance = r => Math.random() < r * dt;
  const M = pfxMat();
  // Spielerschiffe
  for (const p of G.players) {
    if (!alive(p)) continue;
    // Triebwerke: feine Glutkörner aus den Düsen der Schiffsform (wie in drawShipAt, Spielpixel x 2)
    const eng = shipEngines(p.i);
    for (const ex of eng.xs)
      if (chance(p.rapid > 0 ? 40 : 22))
        pfxAdd(PK.EMBER, p.x + ex * 2 + 1 + R(-1, 1), p.y + eng.y * 2 + 8, R(-12, 12), R(160, 260), R(0.1, 0.22), {
          c: Math.random() < 0.3 ? '#ffffff' : p.c,
          d: 3
        });
    // Wand berührt: Funken spritzen von der Kontaktstelle
    const wl = wallL(p.y),
      wr = W - wallR(p.y);
    if (p.x - 12 <= wl && chance(40)) pfxSparks(wl, p.y + R(-8, 8), 1, '#fff08a', -0.4, 0.8, 80, 220, 0.35);
    if (p.x + 12 >= wr && chance(40)) pfxSparks(wr, p.y + R(-8, 8), 1, '#fff08a', Math.PI + 0.4, 0.8, 80, 220, 0.35);
    // Schild schwach: das Schiff qualmt und sprüht vereinzelt Funken
    if (p.energy < 30) {
      if (chance(6)) pfxSmoke(p.x, p.y + 6, 1, '#8a8e96', 4, 0.45, 0.8);
      if (chance(4)) pfxSparks(p.x + R(-8, 8), p.y, 1, p.c, null, 0, 40, 120, 0.3);
    }
  }
  // Zielsuchraketen: Rauchspur in Spielerfarbe
  for (const b of G.pb)
    if (b.k == 'h' && chance(30)) {
      const o = typeof b.o == 'object' ? b.o : G.players[b.o];
      pfxAdd(PK.EMBER, b.x, b.y, R(-20, 20), R(-20, 20), 0.3, { c: o ? o.c : '#ffffff', d: 2 });
    }
  // Raketen-Pfeile (Mech) und Bio-Pfeile im Sturzflug: Abgas bzw. Sporenstaub
  for (const e of G.en)
    if (e.k == 'dart' && e.st == 1 && chance(25)) {
      const bx = e.x - Math.cos(e.ang) * 12,
        by = e.y - Math.sin(e.ang) * 12;
      if (PAL.th == 'mech') pfxSmoke(bx, by, 1, '#9aa0aa', 2, 0.35, 0.5);
      else pfxAdd(PK.EMBER, bx, by, R(-15, 15), R(-15, 15), 0.4, { c: M.spark, d: 2 });
    }
  if (G.boss) pfxBossAmbient(G.boss, chance, M);
}

/** Feste "Wunden" am Boss (Versatz zur Mitte), aus denen es bei sinkender Energie raucht. */
const PFX_WOUNDS = [
  [-38, -18],
  [34, 12],
  [-8, 34],
  [22, -30]
];

/** Boss: Rauch aus Wunden je nach Schaden, Wut-Qualm, Effekte an zerstörten Teilen. */
function pfxBossAmbient(b, chance, M) {
  if (b.intro > 0 || b.dying) return;
  // Wunden: je weniger Energie, desto mehr qualmende Stellen (Hälften des Schwarmherz einzeln)
  const bodies = b.halves ? b.halves.filter(h => h.alive) : [b];
  for (const o of bodies) {
    const frac = o.max ? o.hp / o.max : 1,
      n = frac < 0.2 ? 4 : frac < 0.4 ? 3 : frac < 0.6 ? 2 : frac < 0.8 ? 1 : 0,
      k = b.halves ? 0.5 : 1; // Hälften sind kleiner
    for (let i = 0; i < n; i++) {
      const x = o.x + PFX_WOUNDS[i][0] * k,
        y = o.y + PFX_WOUNDS[i][1] * k;
      if (chance(5)) pfxSmoke(x, y, 1, M.smoke, 4, 0.7, 1.3);
      if (chance(3)) pfxSparks(x, y, 2, M.spark, -Math.PI / 2, 1.2, 60, 200, 0.5);
    }
  }
  bossShowAmbient(b, chance); // Teilchen je Boss: Schleim, Eisnebel, Glut, Funken (js/bossshow.js)
  // Wut-Phase: dunkelroter Qualm und Glut steigen auf
  if (b.rage) {
    if (chance(14)) pfxSmoke(b.x + R(-60, 60), b.y + R(-30, 40), 1, '#ff7a6a', 6, 0.8, 1.1);
    if (chance(10)) pfxEmbers(b.x, b.y, 1, '#ff3b30', 60);
  }
  // Zerstörte Teile: Strang tropft, Pylon funkt und qualmt, Schlauch dampft
  for (const p of b.parts) {
    if (p.alive) continue;
    if (p.k == 'vein' && chance(8)) pfxDrops(p.x, p.y, 1, '#b85a6f', Math.PI / 2, 0.6, 20, 80);
    if (p.k == 'gill' && chance(10)) pfxDrops(p.x, p.y, 1, '#b08aff', Math.PI / 2, 0.6, 20, 80);
    if (p.k == 'pylon') {
      if (chance(6)) pfxSparks(p.x, p.y, 2, '#fff08a', -Math.PI / 2, 1.4, 60, 200, 0.5);
      if (chance(5)) pfxSmoke(p.x, p.y, 1, M.smoke, 6, 0.6, 1.0);
    }
    if (p.k == 'hose' && chance(14)) pfxSmoke(p.x, p.y + 4, 1, '#d0e4f0', 3, 0.4, 0.6);
  }
  // Zerstörte Reaktorhälfte: schwarzer Qualm, bis sie sich erholt
  if (b.halves)
    for (const h of b.halves) if (!h.alive && chance(12)) pfxSmoke(h.x + R(-30, 30), h.y, 1, '#62718a', 6, 0.8, 1.2);
}

/* ---------- 8. Bewegen ---------- */

/**
 * Bewegt alle Partikel um dt Sekunden und entfernt abgelaufene. Läuft beim Gastgeber und beim Gast.
 * Neuer Sektor oder Spiel vorbei: Vorrat leeren.
 */
function pfxUpdate(dt) {
  if (!G || state != 'play') {
    if (PFX.list.length) pfxClear();
    return;
  }
  if (G.level != PFX.level) {
    PFX.level = G.level;
    pfxClear();
  }
  pfxAmbient(dt);
  pfxLaterTick(dt);
  const L = PFX.list;
  for (let i = L.length - 1; i >= 0; i--) {
    const q = L[i];
    q.l -= dt;
    if (q.l <= 0) {
      // Austauschen statt herausschneiden: kein Verschieben des ganzen Arrays
      PFX.free.push(q);
      L[i] = L[L.length - 1];
      L.pop();
      continue;
    }
    // Luftwiderstand (exponentiell, unabhängig von der Bildrate) bremst auf die Abdrift der Welt
    // herunter: Rauch und Trümmer kommen zur Ruhe und scrollen dann mit dem Boden nach unten weg.
    const drag = Math.exp(-q.d * dt);
    q.vx *= drag;
    q.vy = (q.vy - q.drift) * drag + q.drift + q.g * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.r += q.w * dt;
    // Glühende Trümmer ziehen eine dünne Rauchspur hinter sich her
    if (q.k == PK.DEBRIS && q.l > q.m * 0.35) {
      q.trail -= dt;
      if (q.trail <= 0) {
        q.trail = GX.modern ? 0.05 : 0.12;
        pfxAdd(PK.SMOKE, q.x, q.y, 0, -10, 0.45, { c: '#6a6e76', s: 0.3, d: 2, a: 0.6, drift: PFX_CFG.scroll });
      }
    }
  }
}

/* ---------- 9. Zeichnen ---------- */

/** Farbe eines glühenden Funkens nach Restleben a (1 = frisch): weiß-heiß, Farbe, dunkler, Asche. */
function pfxHot(c, a) {
  if (a > 0.72) return '#fff4c8';
  if (a > 0.42) return c;
  if (a > 0.18) return shade(c, -0.4);
  return '#3a1a14';
}

/**
 * Zeichnet eine Ebene: back = true für Rauch und Trümmer (unter den Schüssen),
 * sonst Funken, Glut, Tropfen, Feuerbälle, Blitze und Ringe (über allem außer dem Vordergrund).
 */
function pfxDraw(back) {
  for (const q of PFX.list) {
    const isBack = q.k == PK.SMOKE || q.k == PK.DEBRIS || q.k == PK.SCORCH;
    if (isBack != back) continue;
    const a = q.l / q.m, // Restleben 1 -> 0
      x = lx(q.x),
      y = lx(q.y);
    switch (q.k) {
      case PK.SPARK: {
        const col = pfxHot(q.c, a),
          z = q.s > 1 ? 1 : 1 / PXS;
        // Kopf plus zwei Schweifpixel entgegen der Flugrichtung (Länge wächst mit dem Tempo)
        const tx = -q.vx / 900,
          ty = -q.vy / 900;
        gxRect(snap(x), snap(y), z, z, col);
        gxRect(snap(x + tx), snap(y + ty), 1 / PXS, 1 / PXS, col, 0.8);
        gxRect(snap(x + tx * 2), snap(y + ty * 2), 1 / PXS, 1 / PXS, shade(q.c, -0.35), 0.6);
        if (a > 0.5) gxGlow(x, y, q.s > 1 ? 6 : 4, q.c, (a - 0.5) * 0.7);
        break;
      }
      case PK.EMBER: {
        // Flackern: einzelne Bilder fast unsichtbar
        if (Math.random() < 0.15) break;
        gxRect(snap(x), snap(y), 1 / PXS, 1 / PXS, pfxHot(q.c, a * 0.9 + 0.1));
        if (a > 0.6) gxGlow(x, y, 3, q.c, 0.25);
        break;
      }
      case PK.DROP: {
        const z = q.s > 1 ? 1 : 1 / PXS;
        gxRect(snap(x), snap(y), z, z, a > 0.5 ? q.c : shade(q.c, -0.45));
        gxRect(snap(x), snap(y - 1 / PXS), 1 / PXS, 1 / PXS, '#ffffff', a * 0.6); // Glanzpunkt
        break;
      }
      case PK.LARVA: {
        // Made aus drei Gliedern entlang der Flugrichtung (liegt sie, dreht sie sich langsam), die Glieder
        // schlängeln versetzt; dunkler Kopf vorn, am Ende wird sie dunkel und schrumpelig
        const sp = Math.hypot(q.vx, q.vy - q.drift),
          ang = sp > 25 ? Math.atan2(q.vy - q.drift, q.vx) : q.r,
          wig = Math.sin(tt * 14 + q.f) * (a > 0.25 ? 0.9 : 0.2),
          cx = Math.cos(ang),
          sy = Math.sin(ang),
          body = a > 0.25 ? q.c : '#8a7a5a',
          fade = Math.min(1, a * 4);
        const seg = [];
        for (let j = 0; j < 3; j++) {
          const back = (1 - j) * 1.6, // Glied 0 vorn, 2 hinten
            side = (j == 1 ? wig : -wig * 0.7) * 1.1;
          seg.push([x + cx * back - sy * side, y + sy * back + cx * side, j == 1 ? 1.5 : 1.2]);
        }
        // Erst ein dunkler Rand um alle Glieder, dann die bleichen Glieder darüber: hebt sich von jedem Boden ab
        for (const [px, py, r] of seg) gxCircle(px, py, r + 0.6, '#1a0c06', fade);
        seg.forEach(([px, py, r], j) => gxCircle(px, py, r, j == 0 ? '#4a2a14' : body, fade));
        gxCircle(x - sy * 0.4, y + cx * 0.4 - 0.5, 0.5, '#ffffff', 0.6 * fade); // nasser Glanz
        break;
      }
      case PK.SMOKE: {
        const frames = SP.smoke,
          f = clamp(Math.floor((1 - a) * frames.length), 0, frames.length - 1),
          s = frames[f],
          img = s.img || s,
          size = 16 * q.s * (0.75 + (1 - a) * 0.6), // wächst beim Aufsteigen
          spr = gxImg(img, x, y, { w: size, h: size, tint: q.c });
        if (!spr) break;
        spr.anchor.set(0.5);
        spr.position.set(x, y);
        spr.rotation = Math.round(q.r / (Math.PI / 2)) * (Math.PI / 2); // nur Vierteldrehungen: bleibt pixelig
        spr.alpha = q.a * Math.min(1, a * 1.6);
        break;
      }
      case PK.DEBRIS: {
        const set = SP[q.c] || SP.debrisM,
          s = set[q.f % set.length],
          img = s.img || s,
          size = 8 * q.s,
          hot = 1 - a < 0.25; // frisch: glüht noch (q.hc = eigene Glühfarbe, z. B. kalt-blau beim Kurzschluss)
        const spr = gxImg(img, x, y, { w: size, h: size, tint: hot ? (q.hc ? '#cfefff' : '#ffb48a') : undefined });
        if (!spr) break;
        spr.anchor.set(0.5);
        spr.position.set(snap(x), snap(y));
        spr.rotation = q.r;
        spr.alpha = Math.min(1, a * 3); // erst am Ende ausblenden
        if (hot) gxGlow(x, y, 6, q.hc || '#ff9a3a', 0.35);
        break;
      }
      case PK.BLAST: {
        // Feuerball aus dem Explosions-Sprite, dazu Lichtblitz und bei großen eine Druckwelle.
        // Die letzten Frames füllen das Quadrat bis zum Rand aus und wirken dann eckig: Deshalb
        // nur die ersten fünf zeigen und gegen Ende ausblenden (Rauch und Funken übernehmen).
        const n = Math.min(5, SP.expl.length),
          f = clamp(Math.floor((1 - a) * n), 0, n - 1),
          sc = q.s,
          im = SP.expl[f];
        gxImg(im, x - 12 * sc, y - 12 * sc, { w: 24 * sc, h: 24 * sc, a: Math.min(1, a * 3) });
        gxGlow(x, y, 26 * sc, '#ffb04a', a * 0.9);
        if (sc > 1) gxWave(x, y, 1 - a, 70, 1);
        break;
      }
      case PK.FLASH:
        gxCircle(x, y, q.s * (0.6 + a * 0.4), q.c, a);
        gxGlow(x, y, q.s * 3, q.c, a * 0.8);
        break;
      case PK.SCORCH: {
        // Glut am Boden: flackernde Glutpixel an festen Stellen (q.r als Zufallskeim), bei "Modern" dazu ein Lichthof
        const n = Math.round(q.s * 0.9);
        for (let j = 0; j < n; j++) {
          const ang = q.r * 7 + j * 2.4, // goldener Winkel: gleichmäßig gestreut
            d = q.s * 0.5 * Math.sqrt((j + 0.5) / n),
            life = a - (j % 5) * 0.09; // manche Körner verlöschen früher
          if (life <= 0 || Math.sin(tt * 14 + j * 1.7) < -0.6) continue;
          const z = j % 3 ? 1 / PXS : 1;
          gxRect(snap(x + Math.cos(ang) * d), snap(y + Math.sin(ang) * d * 0.7), z, z, pfxHot(q.c, life), 0.9);
        }
        gxGlow(x, y, q.s * 1.6, q.c, a * a * (0.42 + 0.06 * Math.sin(tt * 20 + q.r)));
        break;
      }
      case PK.FLARE: {
        // Lichtkreuz: schießt auf volle Länge und wird dann dünner; nur die lange Achse trägt den weißen Kern
        const len = q.s * (1 - a * a * 0.6),
          w = 2.4 * a;
        if (q.f != 1) {
          gxLine(x - len, y, x + len, y, w, q.c, 0.75 * a, true);
          gxLine(x - len * 0.7, y, x + len * 0.7, y, w * 0.4, '#ffffff', a);
          gxGlowLine(x - len, y, x + len, y, 6, q.c, 0.5 * a);
        }
        const up = q.f == 1 ? len : len * 0.45;
        gxLine(x, y - up, x, y + up, w, q.c, 0.75 * a, true);
        gxLine(x, y - up * 0.7, x, y + up * 0.7, w * 0.4, '#ffffff', a);
        break;
      }
      case PK.RING: {
        const r = q.s * (1 - a * a); // schnell raus, dann langsamer
        gxRing(x, y, r, r * 0.8, q.c, a);
        if (a > 0.5) gxWave(x, y, 1 - a, q.s * 1.5, 0.6);
        break;
      }
    }
  }
}
