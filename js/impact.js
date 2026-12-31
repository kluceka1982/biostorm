/* Biostorm · Trefferwucht (ab v0.6.40, Politur-Etappe "Wucht", Phil 2026-12-22: Kampf zu unspektakulär)

   Fünf Bausteine, damit Treffer und Abschüsse spürbar werden:
   1. Trefferstopp: Bei großen Ereignissen hält das Bild für einen Wimpernschlag fast an (impStop). Abschaltbar
      in den Optionen ("Trefferstopp").
   2. Abschüsse in drei Größen (impTier): Kleine platzen knapp in Schussrichtung, Große ziehen Nachexplosionen,
      Trümmer und eine glühende Stelle am Boden nach sich, Elite-Gegner vergehen in einem goldenen Lichtkreuz.
   3. Waffen: eigener Mündungsblitz (impDrawMuzzle) und eigener Einschlag (impShotFx) je Hauptwaffe.
   4. Kettenreaktion: Ein großer Gegner reißt kleine in der Nähe mit (IMP_CHAIN, impChainFrom).
   5. Schlusspunkt: Fällt eine Welle vollständig, endet sie mit einem Lichtkreuz und einem hellen Klang (impWave).

   Wer rechnet was: Kettenreaktion und Wellenzählung laufen nur beim Gastgeber (impUpdate, impKill), ihre Optik geht
   über pfxNet an den Gast. Gebrochene Schwachstellen, Phasenwechsel und der eigene Tod werden wie in js/feedback.js
   auf beiden Seiten aus dem Spielzustand G abgeleitet (impTick), ohne Netz-Ereignisse. Online bestimmt der
   Gastgeber, ob das Spiel kurz anhält, denn er rechnet; beim Gast hält die eigene Option nur die Teilchen an.

   Haken: impStep in update() und frame(), impTick in frame(), impUpdate in update() (js/main.js), impKill in killE()
   und impWave in spawnWave() (js/game.js), impDrawMuzzle in drawWeaponFx() (js/weapons.js), impShotFx in pfxHit()
   (js/particles.js), Option in OPTION_ITEMS (js/main.js). Globale Namen beginnen mit imp/IMP. */

/* ---------- 1. Trefferstopp ---------- */

/** Schlüssel im localStorage für die Option "Trefferstopp". */
const IMP_STOP_KEY = 'biostorm-hitstop';
/** Trefferstopp an? Standard an, außer das Betriebssystem verlangt weniger Bewegung (wie die Boss-Zeitlupe). */
let IMP_STOP_ON = (() => {
  try {
    const v = localStorage.getItem(IMP_STOP_KEY);
    if (v != null) return v == '1';
  } catch (e) {}
  return !m7ReducedMotion();
})();

/** Resttempo während des Stopps. Nicht 0, damit keine Rechnung mit dt = 0 arbeiten muss. */
const IMP_SLOW = 0.04;
/**
 * Dauer des Stopps je Ereignis in Sekunden (t) und Mindestabstand zum letzten Stopp (gap). Häufige Ereignisse
 * haben einen langen Abstand, damit das Spiel im Getümmel flüssig bleibt; seltene kommen immer durch.
 */
const IMP_STOPS = {
  big: { t: 0.045, gap: 1.2 }, // großer Gegner
  wave: { t: 0.055, gap: 0.8 }, // Welle vollständig ausgelöscht
  elite: { t: 0.08, gap: 0.5 }, // Elite-Gegner
  part: { t: 0.08, gap: 0.3 }, // Bossteil zerstört
  weak: { t: 0.11, gap: 0.3 }, // Schwachstelle liegt offen (Koop-Zug gelungen)
  phase: { t: 0.11, gap: 0.3 }, // Boss geht in die nächste Phase
  mini: { t: 0.13, gap: 0 }, // Mini-Boss besiegt
  death: { t: 0.16, gap: 0 } // ein Pilot wird abgeschossen
};

/**
 * Lokaler Zustand, nie in G.
 * stop: Restzeit des Stopps, since: Zeit seit dem Ende des letzten Stopps, k: Tempo des laufenden Bildes.
 * last: Vergleichswerte für impTick, chain: vorgemerkte Kettentreffer { t, e, by, x, y }.
 * waveOf: Gegner -> Welle { n, killed } (WeakMap, damit nichts davon in den Netz-Schnappschuss gerät).
 * mz/alt: Restzeit des Mündungsblitzes und zuletzt gesehener Salvenwechsel je Pilot.
 */
const IMP = {
  stop: 0,
  since: 9,
  k: 1,
  last: null,
  chain: [],
  waveOf: new WeakMap(),
  mz: [0, 0],
  alt: [null, null]
};

/** Löst einen Trefferstopp der Art kind aus. Ein längerer ersetzt einen kürzeren, sie addieren sich nie. */
function impStop(kind) {
  const S = IMP_STOPS[kind];
  // In der Zeitlupe eines Boss-Abgangs (js/bossshow.js) würde ein Stopp nur ruckeln
  if (!IMP_STOP_ON || !G || bossSlow() < 1 || (IMP.stop <= 0 && IMP.since < S.gap)) return;
  IMP.stop = Math.max(IMP.stop, S.t);
}

/**
 * Einmal je Bild im laufenden Flug: zählt den Stopp in echter Zeit herunter und liefert das Tempo dieses Bildes.
 * Auch die Animationsuhr tt hält mit an, sonst würden Lichter im stehenden Bild weiterflackern.
 */
function impStep(dt) {
  if (IMP.stop > 0) {
    IMP.stop -= dt;
    IMP.since = 0;
    IMP.k = IMP_SLOW;
    tt -= dt * (1 - IMP_SLOW);
  } else {
    IMP.since += dt;
    IMP.k = 1;
  }
  return IMP.k;
}

/** Option "Trefferstopp" umschalten und speichern. */
function toggleHitStop() {
  IMP_STOP_ON = !IMP_STOP_ON;
  IMP.stop = 0;
  try {
    localStorage.setItem(IMP_STOP_KEY, IMP_STOP_ON ? '1' : '0');
  } catch (e) {}
}
/** Anzeige der Option im Menü. */
const hitStopName = () => (IMP_STOP_ON ? 'An' : 'Aus');

/* ---------- 2. Große Ereignisse aus dem Spielzustand ableiten ---------- */

/**
 * Wann liegt die Schwachstelle eines Bosses (Schlüssel b.k) nach dem gelungenen Zug offen? Nur der volle Erfolg
 * zählt, nicht der alte Weg und kein Lid, das von selbst im Takt aufgeht. Fehlt ein Boss hier, gibt es für seine
 * Öffnung keinen Stopp (das Schwarmherz öffnet sich im Herzschlag von selbst). Ein neuer Boss trägt sich hier ein.
 */
const IMP_OPEN = {
  mother: b => b.cramp > 0,
  heart: b => ripWounds(b).some(w => w.open > 0),
  levi: b => b.choke > 0,
  cryo: b => b.open > 0,
  anvil: b => b.open > 0,
  bastion: b => b.melt > 0,
  admiral: b => b.open > 0,
  horizon: b => b.open > 0,
  helio: b => b.stun > 0,
  bell: b => b.open > 0,
  obsid: b => b.open > 0,
  mirage: b => b.rev > 0
};
/** Dasselbe für die Mini-Bosse (Schlüssel e.k aus ENEMY). */
const IMP_OPEN_MINI = {
  mother: e => e.open > 0,
  manta: e => e.wide > 0,
  maw: e => e.ph == 'gape',
  crab: e => e.open > 0,
  roller: e => e.blk > 0,
  tow: e => e.open > 0,
  warden: e => e.ph == 'over',
  scarab: e => e.ph == 'flip',
  weaver: e => e.open > 0,
  moth: e => e.ph == 'fold' && e.foldBy != 'lazy',
  prism: e => e.ph == 'shat'
};

/** Merkmale des Spielzustands, deren Änderung einen Stopp auslöst. */
function impSnap() {
  const b = G.boss && !G.boss.dying ? G.boss : null,
    m = b ? null : G.en.find(e => e.mini && !e.dead && IMP_OPEN_MINI[e.k]);
  return {
    up: G.players.map(alive),
    boss: b ? b.k : m ? m.k : '',
    st: (b && b.st) || 0,
    parts: b ? (b.parts || []).filter(p => p.alive).length : 0,
    open: b ? !!(IMP_OPEN[b.k] && IMP_OPEN[b.k](b)) : m ? !!IMP_OPEN_MINI[m.k](m) : false
  };
}

/** Jedes Bild auf beiden Seiten (aus frame): Mündungsblitze altern lassen, Stopps für große Ereignisse auslösen. */
function impTick(dt) {
  if (!G || state != 'play') {
    IMP.last = null;
    IMP.stop = 0;
    return;
  }
  if (paused) return;
  impMuzzleTick(dt * IMP.k);
  const now = impSnap(),
    was = IMP.last;
  IMP.last = now;
  if (!was) return;
  if (now.up.some((up, i) => !up && was.up[i])) impStop('death');
  if (now.boss && now.boss == was.boss) {
    if (now.st > was.st) impStop('phase');
    if (now.open && !was.open) impStop('weak');
    if (now.parts < was.parts) impStop('part');
  }
}

/* ---------- 3. Abschüsse in drei Größen ---------- */

/**
 * Größe eines Abschusses: 1 klein, 2 groß (stämmiger Leib und mindestens 6 Grundenergie, etwa Qualle, Speier,
 * Käfer), 3 Elite. Mini-Bosse haben ihre eigene Bühne (js/bossshow.js) und zählen als 0.
 */
function impTier(e) {
  if (e.mini) return 0;
  if (e.elite) return 3;
  const base = ENEMY[e.k];
  return base.r >= 14 && base.hp >= 6 ? 2 : 1;
}

/** Klang k spielen, falls es ihn gibt (js/audio.js), sonst den Ersatz alt. x = Ort für links/rechts. */
function impSfx(k, alt, x) {
  if (sfxHas(k)) sfx(k, 0, false, x);
  else if (alt) sfx(alt, 0, false, x);
}

/**
 * Gegner e ist gefallen (aus killE, nur Gastgeber), by = Schütze (kann fehlen), mat = Material der
 * Sektor-Explosion (z. B. 'ink', kann fehlen): zusätzliche Optik je Größe,
 * Kettenreaktion und Schlusspunkt der Welle. Läuft vor den Folgen des Abschusses, also bevor etwa der Spalter
 * seine Jungen freisetzt; frisch geschlüpfte reißt die Kette deshalb nicht gleich mit.
 */
function impKill(e, by, mat) {
  if (e.mini) return impStop('mini');
  const tier = impTier(e),
    // Reste fliegen vom Schützen weg weiter, ohne Schützen nach oben
    dir = by && by.x != null ? Math.atan2(e.y - by.y, e.x - by.x) : -Math.PI / 2;
  pfxNet('kill', e.x, e.y, tier, dir, mat || '');
  if (tier == 3) impSfx('killElite', 'boomBig', e.x);
  if (tier >= 2 || ENEMY[e.k].hp >= IMP_CHAIN.ignite[LV[secIdx()].layer]) impChainFrom(e, by, 0);
  impWaveKill(e, by);
}

/** Optik eines Abschusses (Gastgeber und Gast), zusätzlich zur Explosion des Sektors (pfxExplosion). */
function impKillFx(x, y, tier, dir, mat) {
  const col = tier == 3 ? '#ffd25e' : pfxMat().spark;
  if (tier < 2) {
    // Klein: ein trockener Knall, Splitter fliegen in Schussrichtung weiter
    pfxFlash(x, y, 5, '#ffffff', 0.06);
    pfxSparks(x, y, 5, col, dir, 0.5, 160, 380, 0.32);
    return;
  }
  impStop(tier == 3 ? 'elite' : 'big');
  pfxAdd(PK.SCORCH, x, y, 0, PFX_CFG.scroll, tier == 3 ? 2.2 : 1.6, { s: tier == 3 ? 20 : 15, c: col, d: 1, drift: PFX_CFG.scroll });
  pfxSparks(x, y, 14, col, dir, 0.7, 180, 460, 0.6);
  pfxDebris(x + Math.cos(dir) * 8, y + Math.sin(dir) * 8, 4, pfxMat(), 90, 260, 1.5);
  // Nachexplosionen: der Leib zerreißt in mehreren kleinen Schlägen, im Stil des Sektors (Tinte, Schlacke, Asche …)
  for (let j = 1; j <= (tier == 3 ? 4 : 3); j++) {
    const a = R(0, TAU),
      d = R(8, 24);
    pfxLater(j * 0.085 + R(0, 0.03), () => {
      pfxExplosion(x + Math.cos(a) * d, y + Math.sin(a) * d, 6, col, 0, mat);
    });
  }
  if (tier < 3) return pfxRing(x, y, 30, col, 0.35);
  // Elite: goldenes Lichtkreuz, Doppelring und ein Goldregen
  pfxAdd(PK.FLARE, x, y, 0, 0, 0.4, { s: 78, c: col });
  pfxRing(x, y, 46, col, 0.5);
  pfxLater(0.1, () => pfxRing(x, y, 30, '#fff4c8', 0.4));
  pfxSparks(x, y, 26, col, -Math.PI / 2, 1.5, 140, 360, 1.1);
  pfxEmbers(x, y, 10, '#ffe9a8', 26);
}

/* ---------- 4. Kettenreaktion ---------- */

/**
 * ignite: ab dieser Grundenergie zündet ein Abschuss die Kette (dazu alle großen und Elite-Gegner), je Ebene der
 * Sternenkarte; auf den ersten beiden früher, weil dort weniger große Gegner unterwegs sind.
 * wide: Faktor auf alle Reichweiten je Ebene; im Brutnest fliegen die Gegner weit auseinander. hp: Grundenergie,
 * die ein Kettentreffer nimmt (wird wie die Energie der Gegner mit Sektor und Stufe skaliert), v: Tempo der
 * Druckwelle (px/s), lag: Verzögerung des ersten Treffers.
 * hops: ein Eintrag je Sprung. Der erste geht vom großen Gegner aus, jeder weitere vom zuletzt Mitgerissenen;
 * range: Reichweite über den Leib hinaus (Logikpixel), max: höchstens so viele Mitgerissene je Sprung.
 * total: so viele reißt eine Kette insgesamt höchstens mit, damit dichte Schwärme nicht von allein verschwinden.
 */
const IMP_CHAIN = {
  ignite: [4, 4, 5, 5],
  wide: [1.5, 1, 1, 1],
  hp: 4,
  v: 700,
  lag: 0.07,
  total: 7,
  hops: [
    { range: 190, max: 4 },
    { range: 110, max: 2 },
    { range: 90, max: 1 }
  ]
};
/**
 * Kleine Gegner, die mitgerissen werden. Bewusst eine Liste: Gepanzerte, Trugbilder, Nervenknoten, Gasblasen und
 * Teile von Mini-Bossen bleiben außen vor, weil bei ihnen die Taktik des Sektors zählt.
 */
const IMP_FRY = new Set([
  'seg', 'spore', 'dart', 'barn', 'mini', 'larva', 'ray', 'mine', 'husk', 'cell', 'parasite', 'shard', 'cbit', 'ember',
  'mseg', 'salv', 'dmine', 'boarder', 'orbiter', 'flutter', 'rdrone', 'pjellyS', 'scomet'
]);

/**
 * Gegner e zerplatzt: merkt die nächsten kleinen Gegner in Reichweite des Sprungs hop für die Druckwelle vor.
 * run zählt alle Mitgerissenen derselben Kette und wandert von Sprung zu Sprung mit.
 */
function impChainFrom(e, by, hop, run = { n: 0 }) {
  const reach = IMP_CHAIN.hops[hop];
  if (!reach) return;
  const range = reach.range * IMP_CHAIN.wide[LV[secIdx()].layer];
  // Im Bosskampf und beim Mini-Boss bleibt es beim gezielten Schießen
  if (G.boss || miniAlive()) return;
  const near = [];
  for (const o of G.en) {
    if (o == e || o.dead || o.hid || o.mini || o.elite || o.shielded || o.tut || !IMP_FRY.has(o.k)) continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y) - e.r;
    if (d < range && !IMP.chain.some(c => c.e == o)) near.push({ d, o });
  }
  near.sort((a, b) => a.d - b.d);
  for (const { d, o } of near.slice(0, Math.min(reach.max, IMP_CHAIN.total - run.n))) {
    run.n++;
    IMP.chain.push({ t: IMP_CHAIN.lag + Math.max(0, d) / IMP_CHAIN.v, e: o, by, x: e.x, y: e.y, hop, run });
  }
}

/** Je Spielschritt (nur Gastgeber, aus update): fällige Kettentreffer ausführen. */
function impUpdate(dt) {
  if (!IMP.chain.length) return;
  const due = [];
  for (const c of IMP.chain) if ((c.t -= dt) <= 0) due.push(c);
  if (!due.length) return;
  IMP.chain = IMP.chain.filter(c => c.t > 0);
  for (const { e, by, x, y, hop, run } of due) {
    // Inzwischen anders gefallen, verschwunden oder aus einem früheren Sektor
    if (e.dead || !G.en.includes(e)) continue;
    e.hp -= IMP_CHAIN.hp * bal().hp * diffK('waveHp');
    e.flash = 0.1;
    pfxNet('chain', x, y, e.x, e.y);
    impSfx('chain', '', e.x);
    if (e.hp > 0) continue;
    killE(e, by);
    // Wer mitgerissen wird, reißt selbst weiter
    impChainFrom(e, by, hop + 1, run);
  }
}

/** Optik eines Kettentreffers: eine Spur aus Glut springt vom großen Gegner (x0, y0) zum kleinen (x1, y1). */
function impChainFx(x0, y0, x1, y1) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 9)),
    dir = Math.atan2(y1 - y0, x1 - x0),
    col = pfxMat().spark;
  for (let j = 1; j <= n; j++) {
    const k = j / n;
    pfxAdd(PK.EMBER, x0 + (x1 - x0) * k + R(-3, 3), y0 + (y1 - y0) * k + R(-3, 3), 0, 0, 0.12 + k * 0.22, { c: j % 2 ? '#fff4c8' : col });
  }
  pfxSparks(x1, y1, 6, col, dir, 0.6, 140, 320, 0.35);
}

/* ---------- 5. Schlusspunkt einer Welle ---------- */

/** Ab so vielen Gegnern zählt eine Formation als Welle mit Schlusspunkt. */
const IMP_WAVE_MIN = 4;

/** Alle Gegner ab Index i0 in G.en gehören zu einer neuen Welle (aus spawnWave, nur Gastgeber). */
function impWave(i0) {
  const list = G.en.slice(i0).filter(e => !e.mini);
  if (list.length < IMP_WAVE_MIN) return;
  const wave = { n: list.length, killed: 0 };
  for (const e of list) IMP.waveOf.set(e, wave);
}

/** Zählt den Abschuss von e; ist damit die ganze Welle abgeschossen (keiner entkommen), folgt der Schlusspunkt. */
function impWaveKill(e, by) {
  const wave = IMP.waveOf.get(e);
  if (!wave || ++wave.killed < wave.n) return;
  pfxNet('waveEnd', e.x, e.y, (by && by.c) || '#ffffff');
  impSfx('waveEnd', 'ready', e.x);
}

/** Optik des Schlusspunkts: Lichtkreuz und Ring in der Farbe des Piloten, der den Letzten erwischt hat. */
function impWaveEndFx(x, y, c) {
  impStop('wave');
  pfxAdd(PK.FLARE, x, y, 0, 0, 0.55, { s: 120, c });
  pfxFlash(x, y, 12, '#ffffff', 0.12);
  pfxRing(x, y, 54, c, 0.55);
  pfxEmbers(x, y, 16, c, 30);
}

/* ---------- 6. Waffen: Mündungsblitz und Einschlag ---------- */

/** Dauer des Mündungsblitzes in Sekunden. */
const IMP_MUZZLE_T = 0.055;

/**
 * Erkennt neue Salven am Wechsel von p.alt (fireP, js/weapons.js schaltet ihn bei jeder Salve um). Das Feld steckt
 * im Netz-Schnappschuss, der Gast sieht die Blitze also ohne eigenes Ereignis.
 */
function impMuzzleTick(dt) {
  G.players.forEach((p, i) => {
    IMP.mz[i] = Math.max(0, IMP.mz[i] - dt);
    if (IMP.alt[i] != null && IMP.alt[i] != p.alt) IMP.mz[i] = IMP_MUZZLE_T;
    IMP.alt[i] = p.alt;
  });
}

/** Mündungsblitz von Pilot p in der Farbe seiner Waffe: Plasma breit, Lanze lang und schmal, Nadeln seitlich im Wechsel. */
function impDrawMuzzle(p) {
  const a = IMP.mz[p.i] / IMP_MUZZLE_T;
  if (a <= 0) return;
  const c = (WPN[p.wpn] || WPN.plasma).c,
    x = lx(p.x),
    y = lx(p.y - 19),
    s = 1 + (Math.min(5, p.power) - 1) * 0.12; // stärkere Kanone, größerer Blitz
  if (p.wpn == 'lance') {
    gxLine(x, y + 2, x, y - 15 * s, 2.5 * a, c, 0.7, true);
    gxLine(x, y + 2, x, y - 11 * s, 1, '#ffffff', 0.9);
    gxLine(x - 4 * s, y, x + 4 * s, y, 1, c, 0.8 * a, true);
    gxGlowLine(x, y + 2, x, y - 15 * s, 5, c, 0.5 * a);
  } else if (p.wpn == 'needle') {
    const side = p.alt ? 1 : -1;
    for (const [sd, k] of [[side, 1], [-side, 0.5]]) {
      const nx = x + sd * 4;
      gxLine(nx, y + 1, nx + sd * 2.5 * s, y - 4 * s, 0.8, c, 0.9 * k, true);
      gxRect(snap(nx), snap(y), 1, 1, '#ffffff', k);
    }
    gxGlow(x + side * 4, y, 8 * s, c, 0.45 * a);
  } else {
    gxCircle(x, y, 2.8 * s * (0.6 + 0.4 * a), c, 0.7);
    gxCircle(x, y, 1.3 * s, '#ffffff', 0.9);
    for (const sd of [-1, 1]) gxLine(x, y, x + sd * 6 * s, y - 3.5 * s, 1.2 * a, c, 0.8, true);
    gxGlow(x, y - 1, 10 * s, c, 0.4 * a);
  }
}

/**
 * Einschlag je Schussart k (b.k aus js/weapons.js), zusätzlich zum Material des Getroffenen (pfxHit):
 * Plasma spritzt zur Seite, die Lanze schlägt oben wieder heraus, Nadeln prickeln, der Ladeschuss birst.
 */
function impShotFx(x, y, k) {
  if (k == 'l') {
    pfxSparks(x, y, 4, WPN.lance.c, -Math.PI / 2, 0.22, 240, 480, 0.28);
    pfxAdd(PK.FLARE, x, y, 0, 0, 0.09, { s: 13, c: WPN.lance.c, f: 1 });
  } else if (k == 'n') pfxSparks(x, y, 2, WPN.needle.c, null, 0, 60, 150, 0.2);
  else if (k == 'C') {
    pfxAdd(PK.BLAST, x, y, 0, 0, 0.22, { s: 1.1, c: '#ffffff' });
    pfxRing(x, y, 24, '#ffffff', 0.28);
    pfxSparks(x, y, 14, '#fff4c8', null, 0, 140, 340, 0.45);
  } else if (k == 'b') {
    for (const dir of [0, Math.PI]) pfxSparks(x, y, 2, WPN.plasma.c, dir, 0.45, 110, 260, 0.22);
    pfxFlash(x, y, 4, WPN.plasma.c, 0.07);
  }
}

// Optik, die der Gastgeber über pfxNet auch beim Gast auslöst (js/particles.js)
Object.assign(PFX_NET, { kill: impKillFx, chain: impChainFx, waveEnd: impWaveEndFx, shotHit: impShotFx });
