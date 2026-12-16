/* Biostorm · Xenoarchiv (ab v0.6.39): Verzeichnis aller erlegten Gegner, Mini-Bosse und Endbosse.
   Unter Extras → Erfolge. Jede Akte zeigt das Bild, Namen, Fundort, Gefahr, Abschüsse, einen Bericht der Grenzwache
   (Schreibmaschine mit Tippgeräusch) und einen Funkspruch von Wolf oder Rabe. Grundgegner sammeln dazu ihre
   "Gestalten": je Sektor sieht derselbe Gegner anders aus (Variante N, A, K … über nestSpr in js/nestart.js).
   Spoilerfrei in drei Stufen: unbekannt (Rauschen, ???), gesichtet (schwarze Silhouette und Name), erlegt (alles).
   Endbosse zeigen bis zum ersten Sieg nichts, danach auch ihre Schwachstelle (Phil 2026-12-16). Sektoren ohne einen
   einzigen Fund erscheinen als Schatten. Abzeichen "Akte geschlossen" je Sektor, sobald alle Gegner, der Mini-Boss
   und der Endboss des Sektors erlegt sind. Ältere Spielstände schalten frei, was sie schon belegen (META.secs, META.bosses).
   Daten: Arten in XENO_FOES/XENO_MINI/XENO_BOSS (hier), Texte deutsch in XENO_TXT (js/xenotext.js), englisch in I18N.
   Speicher: META.xeno[id] = { n Abschüsse, s gesichtet, k erlegt (auch rückwirkend), f Gestalten { Spritename: 1 } }.
   Kennungen: Gegner = Art (e.k), Mini-Boss = 'm:' + Art, Endboss = 'b:' + LV[].bk.
   Haken: metaKill und metaBossDown (js/meta.js) rufen xenoKill/xenoBossDown, frame() (js/main.js) ruft xenoTick,
   der Gast bekommt Abschüsse als Netz-Ereignis ['z', id, Gestalt] (js/net.js), Extras-Menü, extrasLogic und drawView
   (js/meta.js) leiten die Übersicht XVIEW.kind 'xeno' hierher. Globale Namen beginnen mit xeno/XENO_. */

/* ---------- 1. Arten ---------- */

/**
 * Normale Gegner. sec: Sektor (LV-Index), -1 = Schwarm (Grundgegner, die in vielen Sektoren fliegen).
 * spr: Sprite-Schlüssel für nestSpr (bei base mit der Haut B/M aus skin(), js/render.js).
 * in: Sektoren, in denen die Art fliegt (für die Gestalten; gemessen mit einem Probelauf durch alle Wellenskripte).
 * d: Gefahr 1–5 (Totenköpfe). draw: eigenes Bild statt Sprite (die Ranke hat keins).
 */
const XENO_FOES = [
  { id: 'seg', sec: -1, spr: 'head', base: true, in: [0, 1, 2, 3, 4, 6], d: 1 },
  { id: 'spore', sec: -1, spr: 'spore', base: true, in: [0, 1, 2, 3, 4, 7, 9, 11], d: 1 },
  { id: 'jelly', sec: -1, spr: 'jelly', base: true, in: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11], d: 2 },
  { id: 'dart', sec: -1, spr: 'dart', base: true, in: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], d: 2 },
  { id: 'barn', sec: -1, spr: 'barn', base: true, in: [0, 2], d: 2 },
  { id: 'split', sec: -1, spr: 'split', base: true, in: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], d: 3 },
  // Brutnest
  { id: 'brood', sec: 0, spr: 'en_brood', d: 2 },
  { id: 'larva', sec: 0, spr: 'en_larva', d: 1 },
  { id: 'spitter', sec: 0, spr: 'en_spitter', d: 3 },
  { id: 'beetle', sec: 0, spr: 'en_beetle', d: 3 },
  { id: 'vine', sec: 0, draw: 'vine', d: 2 },
  // Tiefenschlund
  { id: 'ray', sec: 1, spr: 'en_ray', d: 2 },
  { id: 'bloat', sec: 1, spr: 'en_bloat', d: 2 },
  { id: 'arc', sec: 1, spr: 'en_arc', d: 3 },
  { id: 'squid', sec: 1, spr: 'en_squid', d: 3 },
  // Station Kerberos (der Geschützturm steht auch im Schiffsfriedhof)
  { id: 'turret', sec: 2, spr: 'en_turret', in: [2, 5], d: 2 },
  { id: 'miner', sec: 2, spr: 'en_miner', d: 3 },
  { id: 'adrone', sec: 2, spr: 'en_adrone', d: 3 },
  { id: 'shieldm', sec: 2, spr: 'en_shieldm', d: 3 },
  // Befallener Kern
  { id: 'host', sec: 3, spr: 'en_host', d: 3 },
  { id: 'husk', sec: 3, spr: 'en_husk', d: 2 },
  { id: 'hybrid', sec: 3, spr: 'en_hybrid', d: 4 },
  { id: 'parasite', sec: 3, spr: 'en_parasite', d: 3 },
  { id: 'nerve', sec: 3, spr: 'en_nerve', d: 4 },
  { id: 'cell', sec: 3, spr: 'en_cell', d: 1 },
  // Frostschweif
  { id: 'shard', sec: 4, spr: 'en_shard', d: 2 },
  { id: 'spinner', sec: 4, spr: 'en_spinner', d: 3 },
  { id: 'mirror', sec: 4, spr: 'en_mirror', d: 3 },
  { id: 'comet', sec: 4, spr: 'en_comet', d: 2 },
  // Schiffsfriedhof
  { id: 'salv', sec: 5, spr: 'en_salv', d: 2 },
  { id: 'dturret', sec: 5, spr: 'en_dturret', d: 3 },
  { id: 'boarder', sec: 5, spr: 'en_boarder', d: 3 },
  // Glutschmiede
  { id: 'slag', sec: 6, spr: 'en_slag', d: 3 },
  { id: 'sparker', sec: 6, spr: 'en_sparker', d: 3 },
  { id: 'magma', sec: 6, spr: 'en_magma', d: 3 },
  { id: 'hammer', sec: 6, spr: 'en_hammer', d: 3 },
  // Singularität
  { id: 'orbiter', sec: 7, spr: 'en_orbiter', d: 2 },
  { id: 'lens', sec: 7, spr: 'en_lens', d: 3 },
  { id: 'rift', sec: 7, spr: 'en_rift', d: 3 },
  { id: 'collapsar', sec: 7, spr: 'en_collapsar', d: 4 },
  // Sonnenkorona
  { id: 'pjelly', sec: 8, spr: 'en_pjelly', d: 3 },
  { id: 'sail', sec: 8, spr: 'en_sail', d: 3 },
  { id: 'spot', sec: 8, spr: 'en_spot', d: 2 },
  { id: 'spewer', sec: 8, spr: 'en_spewer', d: 3 },
  // Echogrotte
  { id: 'flutter', sec: 9, spr: 'en_flutter', d: 2 },
  { id: 'fork', sec: 9, spr: 'en_fork', d: 3 },
  { id: 'snail', sec: 9, spr: 'en_snail', d: 3 },
  { id: 'geode', sec: 9, spr: 'en_geode', d: 3 },
  // Vorläufergruft
  { id: 'rdrone', sec: 10, spr: 'en_rdrone', d: 2 },
  { id: 'obelisk', sec: 10, spr: 'en_obelisk', d: 3 },
  { id: 'mask', sec: 10, spr: 'en_mask', d: 3 },
  { id: 'tomb', sec: 10, spr: 'en_tomb', d: 3 },
  { id: 'statue', sec: 10, spr: 'en_statue', d: 4 },
  // Trugbild-Bastion
  { id: 'mimic', sec: 11, spr: 'en_mimic', d: 3 },
  { id: 'blink', sec: 11, spr: 'en_blink', d: 2 },
  { id: 'projector', sec: 11, spr: 'en_projector', d: 4 },
  { id: 'scan', sec: 11, spr: 'en_scan', d: 3 }
];
/** Teile und Junge einer Art zählen für die Art selbst (Wurmglieder, kleine Plasmaquallen). */
const XENO_ALIAS = { pjellyS: 'pjelly' };

/** Mini-Bosse je Sektor (Art in ENEMY, Name und Farbe aus MINI_SHOW in js/bossshow.js). */
const XENO_MINI = [
  { k: 'mother', sec: 0, d: 4 },
  { k: 'manta', sec: 1, d: 4 },
  { k: 'train', sec: 2, d: 4 },
  { k: 'maw', sec: 3, d: 4 },
  { k: 'crab', sec: 4, d: 4 },
  { k: 'tow', sec: 5, d: 4 },
  { k: 'roller', sec: 6, d: 4 },
  { k: 'warden', sec: 7, d: 4 },
  { k: 'moth', sec: 8, d: 4 },
  { k: 'weaver', sec: 9, d: 4 },
  { k: 'scarab', sec: 10, d: 4 },
  { k: 'prism', sec: 11, d: 4 }
];

/**
 * Bild der Endbosse aus mehreren Sprites, weil die Bosse im Spiel aus Teilen zusammengesetzt werden:
 * [Sprite, Versatz x, Versatz y] in Pixeln des Sprites (doppelte Dichte), bezogen auf die Mitte des ersten Teils.
 */
const XENO_BOSS_ART = {
  mother: [['bossB', 0, 0], ['sclera', 0, 6], ['iris', 0, 6]],
  levi: [['leviBody', 0, 0], ['leviMaw', 0, 70]],
  bastion: [['bossM', 0, 0]],
  heart: [['heartBig', 0, 0]],
  cryo: [['cryoBody', 0, 0], ['cryoShell', 0, 10], ['cryoCore', 0, 10]],
  admiral: [['admBody', 0, 0]],
  anvil: [['anvBody', 0, 0], ['anvArmor', 0, 6]],
  horizon: [['horBody', 0, 0], ['horCore', 0, 0]],
  helio: [['helWing', -110, 10], ['helWing', 110, 10, true], ['helBody', 0, 0], ['helCore', 0, 6]],
  bell: [['bellBody', 0, 0], ['bellHead', 0, -100]],
  obsid: [['obsBody', 0, 0], ['obsFace', 0, -50]],
  mirage: [['mirBody', 0, 0], ['mirMask', 0, -10]]
};

/* ---------- 2. Speicher ---------- */

/** Archiv im Spielstand (legt es beim ersten Zugriff an und schaltet einmalig rückwirkend frei). */
function xenoData() {
  if (!META.xeno) {
    META.xeno = {};
    xenoRetro();
  }
  return META.xeno;
}
/** Eintrag einer Kennung (wird angelegt). */
function xenoRec(id) {
  const X = xenoData();
  return X[id] || (X[id] = { n: 0, s: 0, k: 0, f: {} });
}
/** Gegner-Eintrag nach Kennung. */
const XENO_FOE = Object.fromEntries(XENO_FOES.map(f => [f.id, f]));
/** Mini-Boss-Eintrag nach Art. */
const XENO_MINI_K = Object.fromEntries(XENO_MINI.map(m => [m.k, m]));

/**
 * Rückwirkend freischalten (Phil 2026-12-16): Wer einen Sektor schon gesäubert hat, hat dort alles erlegt,
 * was in seinem Wellenskript fliegt, samt Mini-Boss und Endboss. Bosse aus der Bossjagd stehen in META.bosses.
 * Abschüsse sind unbekannt (n bleibt 0, k markiert "erlegt").
 */
function xenoRetro() {
  const X = META.xeno,
    mark = (id, form) => {
      const r = X[id] || (X[id] = { n: 0, s: 0, k: 0, f: {} });
      r.s = r.k = 1;
      if (form) r.f[form] = 1;
    };
  for (const s of Object.keys(META.secs || {}).map(Number)) {
    if (!secOn(s)) continue;
    for (const f of XENO_FOES) if (f.sec == s || (f.in && f.in.includes(s))) mark(f.id, xenoFormAt(f, s));
    for (const m of XENO_MINI) if (m.sec == s) mark('m:' + m.k);
    mark('b:' + LV[s].bk);
  }
  for (const bk of Object.keys(META.bosses || {})) mark('b:' + bk);
}

/* ---------- 3. Gestalten (Sektor-Varianten) ---------- */

/** Rückwärts-Tabelle Sprite → Schlüssel in SP (einmal aufgebaut, Sprites ändern sich nach dem Laden nicht mehr). */
let XENO_SPKEY = null;
/** Schlüssel eines Sprites (Objekt oder Bildfolge) in SP. */
function xenoSpKey(s) {
  if (!XENO_SPKEY) {
    XENO_SPKEY = new Map();
    for (const k in SP) XENO_SPKEY.set(SP[k], k);
  }
  return XENO_SPKEY.get(s) || '';
}
/**
 * Sprite, das ein Gegner im Sektor s trägt: nestSpr entscheidet nach dem Thema (PAL.th), deshalb wird PAL kurz
 * auf den Sektor gestellt. Bildfolgen (Pfeil) liefern ihr erstes Bild.
 */
function xenoSprAt(f, s) {
  if (!f.spr) return null;
  const keep = PAL;
  PAL = LV[s];
  let sp = null;
  try {
    sp = f.base ? nestSpr(f.spr, skin()) : nestSpr(f.spr);
  } finally {
    PAL = keep;
  }
  return sp;
}
/** Name der Gestalt eines Gegners im Sektor s (Spritename, '' ohne Sprite). */
function xenoFormAt(f, s) {
  const sp = xenoSprAt(f, s);
  return sp ? xenoSpKey(sp) : '';
}
/** Alle Gestalten einer Art (verschiedene Sprites über ihre Sektoren), in Reihenfolge der Sektoren. */
function xenoForms(f) {
  const list = [];
  for (const s of f.in || [f.sec]) {
    if (!secOn(s)) continue;
    const k = xenoFormAt(f, s);
    if (k && !list.some(e => e.key == k)) list.push({ key: k, sec: s });
  }
  return list;
}

/* ---------- 4. Zählen im Spiel ---------- */

/** Zählt dieser Lauf fürs Archiv? Testläufe, Flugschule und Bonus-Arcade nicht. */
const xenoCounts = () => G && !G.noRank && !G.god && G.mode != 'school' && G.mode != 'arcade';

/** Kennung eines Gegners im Archiv ('' = gehört nicht hinein, z. B. Minen, Trugbilder, Geschosse). Mini-Bosse
 *  und ihre Teile (Wagen, Kupplungen) zählen als der Mini-Boss des Sektors. */
function xenoIdOf(e) {
  if (e.mini || XENO_MINI_K[e.k]) {
    const m = XENO_MINI.find(o => o.sec == secIdx());
    return m ? 'm:' + m.k : '';
  }
  const k = XENO_ALIAS[e.k] || e.k;
  return XENO_FOE[k] ? k : '';
}
/**
 * Abschuss eintragen (aus metaKill, nur Gastgeber oder lokal). Gestalt = Sprite des Sektors, in dem er fiel.
 * Online geht der Abschuss als Ereignis an den Gast, damit beide Archive wachsen (Phil: Abschuss zählt für beide).
 * Mini-Bosse zählen erst, wenn sie ganz besiegt sind (xenoMiniDown), nicht bei jedem Teil.
 */
function xenoKill(e) {
  if (!xenoCounts() || e.mini || XENO_MINI_K[e.k]) return;
  const id = xenoIdOf(e);
  if (!id) return;
  xenoSend(id, xenoFormAt(XENO_FOE[id], secIdx()));
}
/** Mini-Boss des Sektors besiegt (aus miniDown, js/sector.js). */
function xenoMiniDown() {
  if (!xenoCounts()) return;
  const m = XENO_MINI.find(o => o.sec == secIdx());
  if (m) xenoSend('m:' + m.k, '');
}
/** Eintragen und online dem Gast schicken. */
function xenoSend(id, form) {
  if (NET && NET.on && NET.role == 'host') NET.ev.push(['z', id, form]);
  xenoAdd(id, form);
}
/** Endboss besiegt (aus metaBossDown, nur Gastgeber oder lokal). */
function xenoBossDown(b) {
  if (!xenoCounts()) return;
  xenoSend('b:' + b.k, '');
}
/** Netz-Ereignis beim Gast (js/net.js): Abschuss im eigenen Archiv eintragen. */
function xenoNet(ev) {
  if (G && (G.noRank || G.mode == 'school')) return;
  xenoAdd(ev[1], ev[2]);
}
/**
 * Abschuss im eigenen Browser eintragen. Gespeichert wird bei jedem neuen Fund und sonst alle 20 Abschüsse
 * (die übrigen Zähler nimmt das nächste metaSave mit), damit localStorage nicht bei jedem Treffer schreibt.
 */
function xenoAdd(id, form) {
  const r = xenoRec(id),
    first = !r.k,
    newForm = form && !r.f[form];
  r.n++;
  r.s = r.k = 1;
  if (form) r.f[form] = 1;
  if (first || newForm || r.n % 20 == 0) metaSave();
  if (first && G) note('Neue Akte: ' + xenoName(id), '#7ff0e0');
  if (first) xenoBadgeCheck(xenoSecOf(id));
}
/**
 * Gesichtete Gegner eintragen (jedes Bild aus frame(), bei Gastgeber und Gast gleich aus dem Zustand G).
 * Nur Arten, die noch nicht gesichtet sind, kosten mehr als einen Blick in die Tabelle.
 */
function xenoTick() {
  if (state != 'play' || !G || !G.en || !G.en.length) return;
  if (G.noRank || G.mode == 'school' || G.mode == 'arcade') return;
  const X = xenoData();
  for (const e of G.en) {
    if (e.dead || e.y < 0) continue;
    const id = xenoIdOf(e);
    if (!id || (X[id] && X[id].s)) continue;
    xenoRec(id).s = 1;
    metaSave();
  }
}

/* ---------- 5. Abzeichen "Akte geschlossen" je Sektor ---------- */

/** Sektor einer Kennung (-1 für den Schwarm). */
function xenoSecOf(id) {
  if (id.startsWith('m:')) return XENO_MINI_K[id.slice(2)].sec;
  if (id.startsWith('b:')) return LV.findIndex(l => l.bk == id.slice(2));
  return XENO_FOE[id] ? XENO_FOE[id].sec : -1;
}
/** Alle Kennungen eines Sektors: seine eigenen Gegner, sein Mini-Boss und sein Endboss. */
function xenoSecIds(s) {
  return [
    ...XENO_FOES.filter(f => f.sec == s).map(f => f.id),
    ...XENO_MINI.filter(m => m.sec == s).map(m => 'm:' + m.k),
    'b:' + LV[s].bk
  ];
}
/** Abzeichen, sobald alle Akten des Sektors s erlegt sind. */
function xenoBadgeCheck(s) {
  if (s < 0 || !secOn(s)) return;
  const X = xenoData();
  if (xenoSecIds(s).every(id => X[id] && X[id].k)) {
    if (G && !G.noRank) badgeGet('xeno_' + s);
    else badgeLocal('xeno_' + s); // rückwirkend beim Öffnen des Archivs
  }
}
// Abzeichen eintragen: eines je Sektor, hinter den übrigen (Text über I18N, Muster wie "Unberührt: …")
for (let s = 0; s < LV.length; s++) {
  const b = { id: 'xeno_' + s, n: 'Akte geschlossen: ' + LV[s].name, d: 'Alle Lebensformen dieses Sektors im Xenoarchiv' };
  BADGES.push(b);
  BADGE[b.id] = b;
}

/* ---------- 6. Texte und Stufen ---------- */

/** Name eines Eintrags (deutsch; txt/wrap übersetzen). */
function xenoName(id) {
  if (id.startsWith('m:')) return (MINI_SHOW[id.slice(2)] || {}).name || '???';
  if (id.startsWith('b:')) {
    const s = xenoSecOf(id);
    return s >= 0 ? LV[s].boss : '???';
  }
  return (XENO_TXT[id] || {}).n || id;
}
/** Stufe eines Eintrags: 'kill' erlegt, 'seen' gesichtet, 'none' unbekannt (Dev-Freischaltung zeigt alles). */
function xenoStage(id) {
  if (devUnlocked()) return 'kill';
  const r = xenoData()[id];
  if (r && r.k) return 'kill';
  // Endbosse bleiben bis zum Sieg ganz verborgen
  if (r && r.s && !id.startsWith('b:')) return 'seen';
  return 'none';
}
/** Erlegte Einträge / alle Einträge (nur Sektoren, die es gibt). */
function xenoCount(list) {
  const ids = list || xenoAllIds();
  return { got: ids.filter(id => xenoStage(id) == 'kill').length, all: ids.length };
}
/** Alle Kennungen des Archivs. */
function xenoAllIds() {
  return [...xenoTabIds(0), ...xenoTabIds(1), ...xenoTabIds(2)];
}
/** Kennungen eines Reiters (0 Gegner, 1 Mini-Bosse, 2 Endbosse). */
function xenoTabIds(tab) {
  if (tab == 0) return XENO_FOES.filter(f => f.sec < 0 || secOn(f.sec)).map(f => f.id);
  if (tab == 1) return XENO_MINI.filter(m => secOn(m.sec)).map(m => 'm:' + m.k);
  return LV.map((l, s) => s)
    .filter(secOn)
    .map(s => 'b:' + LV[s].bk);
}

/* ---------- 7. Bilder (2D-Overlay, zwischengespeichert) ---------- */

/** Zwischenspeicher: Bild und Silhouette je Kennung. */
const XENO_IMG = {};
/** Leere Leinwand der Größe w × h. */
function xenoCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
/** Bildquelle eines Sprites (Objekt mit img oder Bildfolge). */
const xenoSrc = sp => (Array.isArray(sp) ? sp[0] : sp) && (Array.isArray(sp) ? sp[0] : sp).img;

/** Bild eines Eintrags (Gestalt form, sonst die Gestalt im eigenen Sektor bzw. die Grundform). */
function xenoPic(id, form) {
  const key = id + '|' + (form || '');
  if (XENO_IMG[key]) return XENO_IMG[key];
  let c = null;
  if (id.startsWith('b:')) c = xenoBossPic(id.slice(2));
  else if (id.startsWith('m:')) {
    const m = XENO_MINI_K[id.slice(2)],
      src = xenoSrc(xenoSprAt({ spr: 'en_' + m.k }, m.sec));
    c = src || null;
  } else {
    const f = XENO_FOE[id];
    if (f.draw == 'vine') c = xenoVinePic();
    else {
      const sp = form ? SP[form] : xenoSprAt(f, f.sec >= 0 ? f.sec : 0);
      c = xenoSrc(sp) || null;
    }
  }
  return (XENO_IMG[key] = c);
}
/** Schwarze Silhouette eines Bildes (ohne getImageData: zeichnen, dann mit source-in einfärben). */
function xenoSil(id) {
  const key = id + '|sil';
  if (XENO_IMG[key]) return XENO_IMG[key];
  const src = xenoPic(id);
  if (!src) return null;
  const c = xenoCanvas(src.width, src.height),
    g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  return (XENO_IMG[key] = c);
}
/** Endboss aus seinen Teilen zusammensetzen (XENO_BOSS_ART). */
function xenoBossPic(bk) {
  const parts = (XENO_BOSS_ART[bk] || []).filter(p => SP[p[0]] && SP[p[0]].img);
  if (!parts.length) return null;
  // Rahmen über alle Teile, Mitte des ersten Teils als Ursprung
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const [k, dx, dy] of parts) {
    const im = SP[k].img;
    x0 = Math.min(x0, dx - im.width / 2);
    x1 = Math.max(x1, dx + im.width / 2);
    y0 = Math.min(y0, dy - im.height / 2);
    y1 = Math.max(y1, dy + im.height / 2);
  }
  const c = xenoCanvas(x1 - x0, y1 - y0),
    g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (const [k, dx, dy, flip] of parts) {
    const im = SP[k].img,
      x = dx - im.width / 2 - x0,
      y = dy - im.height / 2 - y0;
    if (flip) {
      g.save();
      g.translate(x + im.width, y);
      g.scale(-1, 1);
      g.drawImage(im, 0, 0);
      g.restore();
    } else g.drawImage(im, x, y);
  }
  return c;
}
/** Bild der Ranke (im Spiel ein gezeichneter Strang ohne Sprite): Wurzelknoten, Strang, glühende Spitze. */
function xenoVinePic() {
  const c = xenoCanvas(96, 40),
    g = c.getContext('2d');
  g.fillStyle = '#4a1a2a';
  g.fillRect(0, 8, 12, 24);
  g.fillStyle = '#83304a';
  g.fillRect(4, 12, 10, 16);
  for (let i = 0; i < 74; i += 2) {
    const y = 20 + Math.round(Math.sin(i * 0.2) * 4);
    g.fillStyle = i % 14 < 4 ? '#e29a9f' : '#83304a';
    g.fillRect(12 + i, y - 2, 2, 5);
    if (i % 12 == 6) {
      g.fillStyle = '#c24a6a';
      g.fillRect(12 + i, y - 5, 2, 3); // Dorn
    }
  }
  const glow = g.createRadialGradient(88, 20, 1, 88, 20, 9);
  glow.addColorStop(0, '#ffd0dc');
  glow.addColorStop(0.4, '#ff3b6b');
  glow.addColorStop(1, '#ff3b6b00');
  g.fillStyle = glow;
  g.fillRect(78, 10, 18, 20);
  return c;
}
/** Bild c in den Kasten (x, y, w, h) einpassen, höchstens um up vergrößert, mittig, pixelscharf. */
function xenoFit(c, x, y, w, h, up = 2) {
  if (!c) return;
  const k = Math.min(w / c.width, h / c.height, up),
    dw = c.width * k,
    dh = c.height * k;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, Math.round(x + (w - dw) / 2), Math.round(y + (h - dh) / 2), dw, dh);
  ctx.restore();
}
/** Rauschen für unbekannte Einträge (wechselt langsam, damit es lebt). */
function xenoNoise(x, y, w, h, seed) {
  let s = (seed * 7919 + ((tt * 6) | 0) * 131) % 2147483647 || 1;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < w; i += 3)
    for (let j = 0; j < h; j += 3) {
      const v = (20 + rnd() * 36) | 0;
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      ctx.fillRect(x + i, y + j, Math.min(3, w - i), Math.min(3, h - j));
    }
}

/* ---------- 8. Übersicht: Aufbau ---------- */

/** Lage der Übersicht im Overlay (960 × 640): Feld, Raster links, Akte rechts. */
const XENO_BOX = { x: 40, y: 20, w: 880, h: 558, gx: 70, gw: 400, tile: 58, gap: 6, cols: 6, ax: 516, aw: 374 };
/** Reiter der Übersicht. */
const XENO_TABS = ['Gegner', 'Mini-Bosse', 'Endbosse'];
/** Farben der Piloten im Funkspruch (Wolf = P1, Rabe = P2). */
const XENO_PILOT = { Wolf: '#6fd0ff', Rabe: '#ffb02e' };
/** Buchstaben je Sekunde der Schreibmaschine. */
const XENO_CPS = 70;

/** Sektoren in der Reihenfolge der Karte (Ebene, dann Nummer). */
function xenoSecOrder() {
  return LV.map((l, s) => s)
    .filter(secOn)
    .sort((a, b) => LV[a].layer - LV[b].layer || a - b);
}
/** Hat man in Sektor s schon etwas gefunden (sonst zeigt die Übersicht ihn als Schatten)? */
function xenoSecKnown(s) {
  if (devUnlocked() || (META.secs && META.secs[s])) return true;
  const X = xenoData();
  return xenoSecIds(s).some(id => X[id] && (X[id].s || X[id].k));
}
/**
 * Abschnitte des Reiters: { title, col, ids, shadow }. Gegner: Schwarm, dann je Sektor in Kartenreihenfolge.
 * Mini-Bosse und Endbosse: je Ebene der Karte eine Zeile.
 */
function xenoSections(tab) {
  if (tab == 0) {
    const out = [{ title: 'Schwarm', col: '#c9d4e2', ids: XENO_FOES.filter(f => f.sec < 0).map(f => f.id) }];
    for (const s of xenoSecOrder()) {
      const ids = XENO_FOES.filter(f => f.sec == s).map(f => f.id);
      if (!ids.length) continue;
      out.push(xenoSecKnown(s) ? { title: LV[s].name, col: LV[s].rim, ids } : { shadow: true, ids });
    }
    return out;
  }
  // Ebenen 0–3: eine Zeile je Ebene, Titel ist bei einem einzelnen Sektor dessen Name (wenn bekannt)
  const layers = [...new Set(xenoSecOrder().map(s => LV[s].layer))];
  return layers.map(L => {
    const secs = xenoSecOrder().filter(s => LV[s].layer == L),
      one = secs.length == 1 && xenoSecKnown(secs[0]);
    return {
      title: one ? LV[secs[0]].name : L == 0 ? 'Start' : 'Ebene ' + L,
      col: one ? LV[secs[0]].rim : ['#9cff6a', '#7ff0e0', '#c8b0ff', '#ff9a7a'][L] || '#c9d4e2',
      ids: secs.map(s => (tab == 1 ? 'm:' + XENO_MINI.find(m => m.sec == s).k : 'b:' + LV[s].bk))
    };
  });
}
/**
 * Lage aller Kacheln des Reiters (unabhängig vom Rollen): { id, x, y, sec } für Auswahl und Zeichnen,
 * dazu Abschnittsköpfe und die Gesamthöhe.
 */
function xenoLayout(tab) {
  const B = XENO_BOX,
    tiles = [],
    heads = [];
  let y = 0;
  for (const sec of xenoSections(tab)) {
    heads.push({ y, sec });
    y += 14; // Platz für den Abschnittskopf
    sec.ids.forEach((id, i) => {
      const x = B.gx + (i % B.cols) * (B.tile + B.gap),
        ty = y + Math.floor(i / B.cols) * (B.tile + B.gap);
      if (!sec.shadow) tiles.push({ id, x, y: ty, col: sec.col });
      else heads[heads.length - 1].blank = (heads[heads.length - 1].blank || []).concat([{ x, y: ty }]);
    });
    y += Math.ceil(sec.ids.length / B.cols) * (B.tile + B.gap) + 16;
  }
  return { tiles, heads, height: y };
}

/* ---------- 9. Übersicht: Bedienung ---------- */

/** Archiv öffnen (aus dem Extras-Menü). Prüft dabei rückwirkend die Abzeichen. */
function xenoOpen() {
  xenoData();
  for (let s = 0; s < LV.length; s++) xenoBadgeCheck(s);
  XVIEW = { kind: 'xeno', tab: 0, cur: 0, scroll: 0, top: false, t0: tt, typed: 0 };
}
/** Auswahl wechseln: Schreibmaschine beginnt von vorn, Rasterausschnitt folgt der Auswahl. */
function xenoSelect(i) {
  const L = xenoLayout(XVIEW.tab);
  if (!L.tiles.length) return;
  XVIEW.cur = clamp(i, 0, L.tiles.length - 1);
  XVIEW.t0 = tt;
  XVIEW.typed = 0;
  const t = L.tiles[XVIEW.cur],
    viewH = XENO_BOX.h - 150;
  if (t.y - XVIEW.scroll < 0) XVIEW.scroll = Math.max(0, t.y - 20);
  if (t.y + XENO_BOX.tile - XVIEW.scroll > viewH) XVIEW.scroll = t.y + XENO_BOX.tile - viewH + 10;
}
/** Reiter wechseln. */
function xenoTab(t) {
  XVIEW.tab = (t + XENO_TABS.length) % XENO_TABS.length;
  XVIEW.scroll = 0;
  xenoSelect(0);
  sfx('tick');
}
/**
 * Tasten in der Übersicht (aus extrasLogic): Pfeile wandern durchs Raster, hoch aus der ersten Zeile springt auf
 * die Reiterleiste (dort links/rechts = Reiter), Esc schließt. Mausrad rollt das Raster.
 */
function xenoLogic(k) {
  if (k.back || k.start) {
    XVIEW = null;
    sfx('back');
    return;
  }
  if (XVIEW.top) {
    if (k.left || k.right) xenoTab(XVIEW.tab + (k.left ? -1 : 1));
    if (k.down || k.ok) {
      XVIEW.top = false;
      sfx('uiMove');
    }
    return;
  }
  const L = xenoLayout(XVIEW.tab),
    cur = L.tiles[XVIEW.cur];
  if (MOUSE.wheel) XVIEW.scroll = clamp(XVIEW.scroll + MOUSE.wheel * 40, 0, Math.max(0, L.height - (XENO_BOX.h - 150)));
  if (!cur) {
    if (k.up) XVIEW.top = true;
    return;
  }
  if (k.left || k.right) {
    xenoSelect(XVIEW.cur + (k.left ? -1 : 1));
    sfx('uiMove');
  }
  if (k.up || k.down) {
    // Nächste Zeile darüber/darunter, dort die Kachel mit dem nächsten x
    const dir = k.down ? 1 : -1,
      rows = L.tiles.filter(t => (dir > 0 ? t.y > cur.y : t.y < cur.y));
    if (!rows.length) {
      if (dir < 0) XVIEW.top = true;
      sfx('uiMove');
      return;
    }
    const ry = dir > 0 ? Math.min(...rows.map(t => t.y)) : Math.max(...rows.map(t => t.y)),
      row = rows.filter(t => t.y == ry),
      best = row.reduce((a, t) => (Math.abs(t.x - cur.x) < Math.abs(a.x - cur.x) ? t : a));
    xenoSelect(L.tiles.indexOf(best));
    sfx('uiMove');
  }
}

/* ---------- 10. Übersicht: Zeichnen ---------- */

/** Ganze Übersicht zeichnen (aus drawView, js/meta.js). */
function drawXeno() {
  const B = XENO_BOX,
    close = () => {
      XVIEW = null;
      sfx('back');
    };
  ctx.fillStyle = 'rgba(2,3,6,.94)';
  ctx.fillRect(0, 0, W, H);
  hot(0, 0, W, H, { click: close });
  hot(B.x, B.y, B.w, B.h);
  panel(B.x, B.y, B.w, B.h, '#ffd25e55');
  const all = xenoCount();
  txt(tr('Xenoarchiv').toUpperCase() + '  ' + all.got + '/' + all.all, W / 2, B.y + 34, 16, '#ffd25e');
  // Reiter mit Zählern; die Leiste ist auch per Tastatur erreichbar (XVIEW.top)
  XENO_TABS.forEach((name, i) => {
    const tx = B.x + 40 + i * 200,
      ty = B.y + 52,
      on = i == XVIEW.tab,
      c = xenoCount(xenoTabIds(i));
    ctx.fillStyle = on ? '#ffd25e22' : '#ffffff08';
    ctx.fillRect(tx, ty, 186, 30);
    if (on) {
      ctx.fillStyle = XVIEW.top ? '#ffffff' : '#ffd25e';
      ctx.fillRect(tx, ty + 28, 186, 2);
    }
    txt(tr(name).toUpperCase() + ' ' + c.got + '/' + c.all, tx + 93, ty + 20, 8, on ? '#ffe9a8' : '#6f8794');
    hot(tx, ty, 186, 30, { click: () => i != XVIEW.tab && xenoTab(i) });
  });
  drawXenoGrid();
  ctx.fillStyle = '#2a3646';
  ctx.fillRect(B.x + 452, B.y + 96, 2, B.h - 130);
  const L = xenoLayout(XVIEW.tab),
    t = L.tiles[XVIEW.cur];
  if (t) drawXenoFile(t.id, XVIEW.tab);
  txt('Pfeile wählen · hoch zu den Reitern · Esc schließt', W / 2, B.y + B.h - 12, 12, '#6f8794', 'center', 500);
}

/** Linke Spalte: Abschnitte mit Kacheln, geclippt und gerollt. */
function drawXenoGrid() {
  const B = XENO_BOX,
    top = B.y + 100,
    viewH = B.h - 150,
    L = xenoLayout(XVIEW.tab),
    oy = top + 8 - XVIEW.scroll,
    sz = B.tile;
  XVIEW.max = Math.max(0, L.height - viewH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(B.gx - 8, top, B.gw + 24, viewH);
  ctx.clip();
  for (const h of L.heads) {
    const y = oy + h.y;
    if (h.sec.shadow) {
      ctx.fillStyle = '#2a3646';
      ctx.fillRect(B.gx, y, 6, 6);
      txt('??? · ' + tr('Unbekannter Sektor').toUpperCase(), B.gx + 14, y + 7, 8, '#4a5a68', 'left');
      for (const b of h.blank || []) {
        ctx.fillStyle = '#0a0d12';
        ctx.fillRect(b.x, oy + b.y + 4, sz, sz);
        ctx.strokeStyle = '#1a222c';
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x + 0.5, oy + b.y + 4.5, sz - 1, sz - 1);
      }
      continue;
    }
    const c = xenoCount(h.sec.ids);
    ctx.fillStyle = h.sec.col;
    ctx.fillRect(B.gx, y, 6, 6);
    txt(tr(h.sec.title).toUpperCase(), B.gx + 14, y + 7, 8, h.sec.col, 'left');
    txt(c.got + '/' + c.all, B.gx + B.gw - 10, y + 7, 8, '#6f8794', 'right');
  }
  L.tiles.forEach((t, i) => {
    const x = t.x,
      y = oy + t.y + 4;
    if (y > top + viewH || y + sz < top) return;
    const st = xenoStage(t.id),
      sel = i == XVIEW.cur;
    ctx.fillStyle = st == 'kill' ? '#0d151d' : st == 'seen' ? '#1b2633' : '#0a0d12';
    ctx.fillRect(x, y, sz, sz);
    if (st == 'none') {
      xenoNoise(x + 2, y + 2, sz - 4, sz - 4, i + 1);
      txt('???', x + sz / 2, y + sz / 2 + 4, 8, '#4a5a68');
    } else xenoFit(st == 'kill' ? xenoPic(t.id, xenoMainForm(t.id)) : xenoSil(t.id), x + 4, y + 4, sz - 8, sz - 8, 2);
    ctx.strokeStyle = sel ? (XVIEW.top ? '#ffd25e88' : '#ffd25e') : st == 'kill' ? t.col + '88' : '#2a3646';
    ctx.lineWidth = sel ? 3 : 1.5;
    ctx.strokeRect(x + 1, y + 1, sz - 2, sz - 2);
    if (sel && !XVIEW.top) {
      ctx.fillStyle = '#ffd25e';
      ctx.beginPath();
      ctx.moveTo(x + sz + 2, y + sz / 2 - 6);
      ctx.lineTo(x + sz + 7, y + sz / 2);
      ctx.lineTo(x + sz + 2, y + sz / 2 + 6);
      ctx.fill();
    }
    if (y >= top && y + sz <= top + viewH)
      hot(x, y, sz, sz, {
        hover: () => {
          // nur echte Mausbewegung wählt aus, sonst stiehlt ein ruhender Zeiger der Tastatur die Auswahl
          if (MOUSE.moved && (XVIEW.cur != i || XVIEW.top)) {
            XVIEW.top = false;
            xenoSelect(i);
          }
        }
      });
  });
  ctx.restore();
  // Rollbalken, wenn das Raster länger ist als das Feld
  if (XVIEW.max > 0) {
    const bh = Math.max(30, (viewH * viewH) / L.height),
      by = top + (viewH - bh) * (XVIEW.scroll / XVIEW.max);
    ctx.fillStyle = '#ffffff14';
    ctx.fillRect(B.gx + B.gw + 16, top, 3, viewH);
    ctx.fillStyle = '#ffd25e88';
    ctx.fillRect(B.gx + B.gw + 16, by, 3, bh);
  }
}
/** Gestalt, die eine Kachel zeigt: die zuletzt gesammelte des eigenen Sektors bzw. die erste gesammelte. */
function xenoMainForm(id) {
  const f = XENO_FOE[id];
  if (!f || !f.spr) return '';
  const r = xenoData()[id],
    own = f.sec >= 0 ? xenoFormAt(f, f.sec) : '';
  if (own && (devUnlocked() || (r && r.f[own]))) return own;
  const got = r ? Object.keys(r.f).filter(k => SP[k]) : [];
  return got[0] || own || xenoFormAt(f, f.in ? f.in[0] : 0);
}

/** Rechte Spalte: die Akte des gewählten Eintrags. */
function drawXenoFile(id, tab) {
  const B = XENO_BOX,
    ax = B.ax,
    aw = B.aw,
    st = xenoStage(id),
    T = XENO_TXT[id] || {},
    r = xenoData()[id] || { n: 0, f: {} },
    sec = xenoSecOf(id),
    boss = id.startsWith('b:'),
    mini = id.startsWith('m:'),
    col = boss ? (BOSS_SHOW[id.slice(2)] || {}).col : mini ? (MINI_SHOW[id.slice(2)] || {}).col : sec >= 0 ? LV[sec].rim : '#c9d4e2';
  let y = B.y + 100;
  // Bildfenster wie ein Scanner: Raster, Ecken, leichtes Schweben des Bildes
  const ph = 118;
  ctx.fillStyle = '#0a1016';
  ctx.fillRect(ax, y, aw, ph);
  if (st != 'none') {
    const g = ctx.createRadialGradient(ax + aw / 2, y + ph / 2, 8, ax + aw / 2, y + ph / 2, 150);
    g.addColorStop(0, (col || '#7ff0e0') + '30');
    g.addColorStop(1, '#0000');
    ctx.fillStyle = g;
    ctx.fillRect(ax, y, aw, ph);
    const bob = Math.round(Math.sin(tt * 1.6) * 2);
    if (st == 'kill') xenoFit(xenoPic(id, xenoMainForm(id)), ax + 10, y + 8 + bob, aw - 20, ph - 16, boss ? 1.4 : 2.6);
    else xenoFit(xenoSil(id), ax + 10, y + 8 + bob, aw - 20, ph - 16, 2.6);
  } else xenoNoise(ax + 2, y + 2, aw - 4, ph - 4, 99);
  ctx.fillStyle = '#ffffff06';
  for (let i = 0; i < ph; i += 4) ctx.fillRect(ax, y + i, aw, 1);
  // Abtastlinie wandert langsam von oben nach unten
  ctx.fillStyle = (col || '#7ff0e0') + '22';
  ctx.fillRect(ax, y + ((tt * 40) % ph), aw, 2);
  ctx.strokeStyle = (col || '#7ff0e0') + '55';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ax + 1, y + 1, aw - 2, ph - 2);
  ctx.fillStyle = col || '#7ff0e0';
  for (const [dx, dy] of [[0, 0], [aw - 10, 0], [0, ph - 2], [aw - 10, ph - 2]]) ctx.fillRect(ax + dx, y + dy, 10, 2);
  const num = xenoAllIds().indexOf(id) + 1;
  txt(tr('Akte').toUpperCase() + ' GW-' + String(num).padStart(4, '0'), ax + 8, y + ph - 8, 8, '#ffffff55', 'left');
  y += ph + 22;
  if (st == 'none') {
    txt('???', ax, y, 16, '#4a5a68', 'left');
    wrap('Keine Daten. Kontakt herstellen.', ax, y + 30, aw, 16, 14, '#6f8794');
    return;
  }
  txt(tr(xenoName(id)).toUpperCase(), ax, y, 16, '#e8f1f4', 'left', 700, aw);
  const sub = boss ? (BOSS_SHOW[id.slice(2)] || {}).sub : '';
  if (sub && st == 'kill') {
    y += 20;
    txt(tr(sub).toUpperCase(), ax, y, 8, col, 'left');
  }
  y += 22;
  // Fundort: Sektor (bei Grundgegnern alle bekannten Sektoren der gesammelten Gestalten)
  const where = sec >= 0 ? tr(LV[sec].name) + (mini ? ' · ' + tr('Mini-Boss') : boss ? ' · ' + tr('Endboss') : '') : tr('Viele Sektoren');
  txt(tr('Fundort') + ': ' + where, ax, y, 13, '#93a8b2', 'left', 500, aw - 90);
  if (st == 'kill' && r.n > 0) txt(tr('Erlegt') + ': ' + r.n + '×', ax + aw, y, 13, '#93a8b2', 'right', 500);
  y += 18;
  const danger = boss ? 5 : mini ? XENO_MINI_K[id.slice(2)].d : XENO_FOE[id].d;
  txt(tr('Gefahr'), ax, y, 13, '#93a8b2', 'left', 500);
  for (let i = 0; i < 5; i++) txt('☠', ax + 58 + i * 18, y + 1, 15, i < danger ? '#ff5a5a' : '#2a3646', 'left', 500);
  y += 12;
  ctx.fillStyle = '#2a3646';
  ctx.fillRect(ax, y, aw, 1);
  y += 20;
  if (st == 'seen') {
    wrap('Nur gesichtet. Für eine vollständige Akte ist ein Abschuss erforderlich.', ax, y, aw, 16, 14, '#93a8b2');
    return;
  }
  // Bericht und Funkspruch erscheinen nacheinander wie auf der Schreibmaschine (Tippgeräusch wie in der Story)
  const rep = tr(T.t || 'Akte in Auswertung.'),
    radio = T.r ? tr(T.r[1]) : '',
    n = Math.floor((tt - XVIEW.t0) * XENO_CPS),
    show = rep.slice(0, n);
  if (n < rep.length + radio.length && n > XVIEW.typed + 2) {
    XVIEW.typed = n;
    sfx('type', 0, true);
  }
  y = wrap(show, ax, y, aw, 15, 14, '#c9d4e2');
  y += 24;
  if (T.r && n > rep.length) {
    const pc = XENO_PILOT[T.r[0]] || '#e8f1f4',
      said = radio.slice(0, n - rep.length);
    // Höhe des Kastens aus der Zeilenzahl des ganzen Funkspruchs (vorab gemessen)
    ctx.font = `italic 500 13px ${FONT}`;
    const [qa, qb] = LANG == 'de' ? ['„', '“'] : ['“', '”'], // Anführungszeichen je Sprache
      lines = xenoLines(qa + radio + qb, aw - 18);
    ctx.fillStyle = pc + '18';
    ctx.fillRect(ax, y - 14, aw, 26 + lines * 15);
    ctx.fillStyle = pc;
    ctx.fillRect(ax, y - 14, 3, 26 + lines * 15);
    txt('◉ ' + tr(T.r[0]).toUpperCase(), ax + 10, y, 8, pc, 'left');
    xenoItalic(qa + said + (said.length >= radio.length ? qb : ''), ax + 10, y + 18, aw - 18, 15, '#e8f1f4');
    y += 30 + lines * 15;
  }
  if (n < rep.length + radio.length) return;
  // Gestalten der Grundgegner (und aller Arten mit mehreren Sprites über ihre Sektoren)
  const f = XENO_FOE[id],
    forms = f && f.spr ? xenoForms(f) : [];
  if (forms.length > 1) {
    const got = forms.filter(e => devUnlocked() || r.f[e.key]).length;
    txt(tr('Gestalten').toUpperCase() + ' ' + got + '/' + forms.length, ax, y + 4, 8, '#ffd25e', 'left');
    y += 12;
    const fw = Math.min(54, (aw - (forms.length - 1) * 6) / forms.length);
    forms.forEach((e, i) => {
      const fx = ax + i * (fw + 6),
        have = devUnlocked() || r.f[e.key];
      ctx.fillStyle = have ? '#0d151d' : '#0a0d12';
      ctx.fillRect(fx, y, fw, 44);
      if (have) xenoFit(xenoPic(id, e.key), fx + 3, y + 3, fw - 6, 38, 1);
      else txt('?', fx + fw / 2, y + 27, 8, '#2a3646');
      ctx.strokeStyle = have ? LV[e.sec].rim + '88' : '#1a222c';
      ctx.lineWidth = 1;
      ctx.strokeRect(fx + 0.5, y + 0.5, fw - 1, 43);
    });
    y += 60;
  }
  // Schwachstelle der Bosse und Mini-Bosse erst nach dem ersten Sieg (Phil 2026-12-16)
  if ((boss || mini) && T.tip) {
    txt(tr('Schwachstelle').toUpperCase(), ax, y + 4, 8, '#9cff6a', 'left');
    y = wrap(T.tip, ax, y + 20, aw, 14, 13, '#c9d4e2');
  }
  XVIEW.fileEnd = y; // unterer Rand der Akte (Prüfwerkzeug: darf das Feld nicht verlassen)
}
/** Zeilenzahl eines Textes bei Breite mw in der aktuell gesetzten Schrift. */
function xenoLines(s, mw) {
  let line = '',
    n = 1;
  for (const w of s.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > mw && line) {
      n++;
      line = w;
    } else line = t;
  }
  return n;
}
/** Kursiver Fließtext (Funkspruch) mit Zeilenumbruch; s ist schon übersetzt. */
function xenoItalic(s, x, y, mw, lh, c) {
  ctx.font = `italic 500 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = c;
  let line = '';
  for (const w of s.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > mw && line) {
      ctx.fillText(line, x, y);
      y += lh;
      line = w;
    } else line = t;
  }
  ctx.fillText(line, x, y);
}

/* ---------- 11. Menü ---------- */

/** Pixel-Icon des Archivs: ein Auge im Rahmen (Bausteine wie MENU_ICONS in js/titlemenu.js). */
MENU_ICONS.eye = ['0000000', '0111110', '1100011', '1011101', '1100011', '0111110', '0000000'];
