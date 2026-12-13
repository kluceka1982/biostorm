/* Biostorm · Sektoren mit eigener Handschrift (Etappe 2 des Gameplay-Upgrades):
   je Sektor vier eigene Gegnerarten, Hindernisse (blockierend, zerstörbar, Laserschranken bzw. Blitzschranken),
   ein Level-Ereignis, ein Mini-Boss zur Sektormitte und seltene Elite-Gegner.

   Anbindung an den Rest des Spiels (kleine Haken, damit die Dateien getrennt bleiben):
   - game.js: spawnWave() ruft sectorSpawn() für neue Arten, updEnemies() ruft sectorUpdEnemy(), killE() ruft sectorKill()
   - main.js: sectorPre()/sectorPost() um updPlayers(), sectorUpdate() nach updEnemies(), sectorHit() bei Treffern
   - render.js: drawSectorBelow(), drawSectorEnemy(), drawSectorAbove()
   Alles, was der Gast sehen muss, liegt im Spielzustand G (G.ob Hindernisse, G.gl Schleimbatzen, G.pd Pfützen,
   G.wk Wracks, G.ink Tintenwolken, G.ev laufendes Ereignis). Bezüge zwischen Objekten stehen als Nummern darin, nie als Objekte. */

/* ---------- Erweiterungen: weitere Sektoren in eigenen Dateien ---------- */

/**
 * Sektoren ab v0.4.1 (Frostschweif in js/frost.js, Schiffsfriedhof in js/grave.js) stehen in eigenen Dateien,
 * damit diese hier nicht weiter wächst. Jede Datei hängt ein Objekt an SEC_EXT, alle Einträge sind freiwillig:
 *   spawn(k, o, side, big)  Welle der Art k erzeugen, true = erledigt
 *   upd(e, dt)              Gegner e bewegen, true = erledigt
 *   hit(e, bl)              Spielerschuss bl gegen e, true = Schuss verbraucht (abgeprallt oder verrechnet)
 *   draw(e)                 Gegner e zeichnen, true = erledigt
 *   kill(e, by)             Zusatzwirkung beim Abschuss
 *   startEvent(th)          Ereignis des Sektors starten, true = erledigt (G.ev.ext = 1, dann updEvent(ev, dt))
 *   mini(th)                Mini-Boss erzeugen, true = erledigt
 *   post(p, dt)             nach der Bewegung von Pilot p (z. B. bremsen)
 *   updEvent(ev, dt)        laufendes Ereignis mit ev.ext fortführen
 *   update(dt) reset() below() above()   wie sectorUpdate, sectorReset, drawSectorBelow, drawSectorAbove
 */
const SEC_EXT = [];
/** Ruft fn der Erweiterungen der Reihe nach auf, bis eine etwas zurückgibt (sonst false). */
function secExt(fn, ...a) {
  for (const m of SEC_EXT)
    if (m[fn]) {
      const r = m[fn](...a);
      if (r) return r;
    }
  return false;
}
/** Ruft fn bei allen Erweiterungen auf (für Haken ohne Ergebnis). */
function secAll(fn, ...a) {
  for (const m of SEC_EXT) if (m[fn]) m[fn](...a);
}

/* ---------- Werte der neuen Gegner ---------- */

/**
 * Grundwerte wie in ENEMY (js/game.js). armor: Treffer prallen unter Bedingungen ab (sectorHit).
 * Brutnest: brood larva spitter beetle · Tiefenschlund: ray bloat arc squid · Kerberos: turret miner mine adrone shieldm ·
 * Kern: host husk hybrid parasite nerve cell · Mini-Bosse: mother manta train coupling maw.
 */
Object.assign(ENEMY, {
  vine: { r: 9, hp: 4, val: 10, pts: 250, drop: 0.05 },
  brood: { r: 14, hp: 6, val: 12, pts: 250, drop: 0.05 },
  larva: { r: 7, hp: 1, val: 1, pts: 30, drop: 0, fixedHp: true },
  spitter: { r: 15, hp: 7, val: 12, pts: 300, drop: 0.08 },
  beetle: { r: 16, hp: 6, val: 15, pts: 350, drop: 0.08 },
  ray: { r: 13, hp: 3, val: 8, pts: 200, drop: 0.04 },
  bloat: { r: 15, hp: 2, val: 6, pts: 150, drop: 0.03 },
  arc: { r: 11, hp: 4, val: 10, pts: 250, drop: 0.05 },
  squid: { r: 15, hp: 7, val: 15, pts: 350, drop: 0.08 },
  turret: { r: 13, hp: 6, val: 12, pts: 250, drop: 0.05 },
  miner: { r: 16, hp: 8, val: 18, pts: 400, drop: 0.12 },
  mine: { r: 7, hp: 1, val: 1, pts: 40, drop: 0, fixedHp: true },
  adrone: { r: 14, hp: 5, val: 15, pts: 400, drop: 0.08 },
  shieldm: { r: 15, hp: 8, val: 20, pts: 450, drop: 0.12 },
  host: { r: 12, hp: 5, val: 12, pts: 300, drop: 0.05 },
  husk: { r: 11, hp: 4, val: 4, pts: 120, drop: 0 },
  hybrid: { r: 16, hp: 8, val: 18, pts: 400, drop: 0.08 },
  parasite: { r: 8, hp: 2, val: 6, pts: 200, drop: 0.03 },
  nerve: { r: 13, hp: 6, val: 30, pts: 600, drop: 0.3 },
  cell: { r: 9, hp: 3, val: 2, pts: 60, drop: 0 },
  // Mini-Bosse im Balance-Durchgang v0.3.9 zäher (zu zweit lagen sie im Bot-Test nach 7–9 s)
  mother: { r: 44, hp: 80, val: 120, pts: 3000, drop: 1 },
  manta: { r: 34, hp: 65, val: 120, pts: 3000, drop: 1 }, // Trefferkörper: Kapsel ±MANTA_HX, MANTA_HY tiefer (v0.5.14)
  // Panzerzug: Wagen-Radius 24 statt 30, Kupplung 12 statt 10. Vorher fingen die Wagen fast jeden Schuss ab
  // (die Kupplung war nur ein 8 px breiter Spalt bei 120 px/s Fahrt), jetzt ist die Lücke gut 20 px breit
  train: { r: 24, hp: 999, val: 0, pts: 0, drop: 0, fixedHp: true },
  coupling: { r: 12, hp: 14, val: 40, pts: 800, drop: 0.5 },
  maw: { r: 42, hp: 70, val: 120, pts: 3000, drop: 1 }
});

/** Chance, dass ein normaler Gegner als Elite (golden, dreifache Energie, sicheres Pickup) erscheint. */
/**
 * Trefferkörper des Leitrochens (ab v0.5.14, Phil: Trefferzone soll zum Leib passen): liegende Kapsel (enDist2 in
 * js/main.js) mit Radius r aus ENEMY um die Strecke ±MANTA_HX, deren Mitte MANTA_HY unter e.x/e.y liegt. Sie deckt
 * die breiten Schwingen bis an die Spitzen und das Maul, nicht aber Schwanz, Peitschenfäden und Hörner.
 * Werte in Logikpixeln (Leib 128 × 64, Mitte 10 unter der Bildmitte).
 */
const MANTA_HX = 28,
  MANTA_HY = 10;
const ELITE_CHANCE = 0.06;
/** Arten, die Elite werden können (keine Schwärme, keine Mini-Bosse). */
const ELITE_OK = new Set(['spore', 'jelly', 'barn', 'split', 'brood', 'spitter', 'beetle', 'squid', 'turret', 'miner', 'adrone', 'shieldm', 'host', 'hybrid']);

/** Macht frisch erzeugte Gegner ab Index i0 mit kleiner Chance zu Elite-Gegnern. */
function sectorElite(i0) {
  for (let i = i0; i < G.en.length; i++) {
    const e = G.en[i];
    if (!ELITE_OK.has(e.k) || Math.random() > ELITE_CHANCE * starXtraElite()) continue; // Extra Elite-Jagd (js/starmap.js)
    e.elite = 1;
    e.hp *= 3;
    e.val *= 3;
    e.pts *= 2;
  }
}

/* ---------- Spawnen ---------- */

/**
 * x-Position an der linken (s = 0) oder rechten (s = 1) Wand auf Höhe y.
 * Mindestens 16 px vom Bildrand, damit Wandgegner auch in Wandlücken sichtbar und treffbar bleiben.
 */
const wallX = (s, y) => (s ? W - Math.max(16, wallR(y) - 2) : Math.max(16, wallL(y) - 2));

/** Spawnt eine Welle einer neuen Art k (Optionen o wie in WAVES, js/game.js). Gibt false zurück, wenn k unbekannt ist. */
function sectorSpawn(k, o) {
  const side = o.has('r') ? 1 : o.has('l') ? 0 : Math.random() < 0.5 ? 0 : 1,
    big = o.has('big') ? 1 : 0;
  switch (k) {
    case 'brood':
      // Brutsäcke kleben an der Wand und platzen nach 6 s
      for (let i = 0; i < 1 + big; i++) G.en.push(mkE('brood', { side: i ? 1 - side : side, y: -20 - i * 90, x: 0, t: 0 }));
      return true;
    case 'spitter':
      for (let i = 0; i < 1 + big; i++)
        G.en.push(mkE('spitter', { x: wavePos(o), y: -30 - i * 50, ty: R(90, 170), t: 0, fireT: 2, tel: 0 }));
      return true;
    case 'vine':
      // Ranke: Wurzel an der Wand, wächst nach 1 s Vorwarnung quer übers Feld
      G.en.push(mkE('vine', { side, y: R(160, 260), x: 0, t: 0, len: 0 }));
      return true;
    case 'beetle':
      for (let i = 0; i < 1 + big; i++)
        G.en.push(mkE('beetle', { x: wavePos(o, 200, W - 200), y: -30 - i * 60, st: 0, t: 0, vx: 0, vy: 0 }));
      return true;
    case 'ray': {
      // Sturmrochen: drei (groß: vier) in gestaffelter Reihe von einer Seite, gleiten in Wellen quer übers Feld
      const dir = side ? -1 : 1,
        y0 = R(70, 150);
      for (let i = 0; i < formation(3 + big); i++)
        G.en.push(mkE('ray', { x: (dir > 0 ? -30 : W + 30) - dir * i * 64, y: y0, y0, dir, t: 0, fireT: R(0.4, 1.2) }));
      return true;
    }
    case 'bloat':
      // Gasblasen: treiben verstreut herab und platzen beim Abschuss in einer Feuerwolke (gasBurst)
      for (let i = 0; i < formation(3 + big * 2); i++)
        G.en.push(mkE('bloat', { x: R(150, W - 150), y: -30 - i * 70, t: R(0, 6) }));
      return true;
    case 'arc': {
      // Funkenquallen: immer zu zweit, zwischen ihnen springt im Takt ein Lichtbogen über
      const pid = Math.random(),
        cx = wavePos(o, 220, W - 220);
      for (const j of [0, 1]) G.en.push(mkE('arc', { x: cx, y: -30, cx, j, pid, t: 0 }));
      return true;
    }
    case 'squid':
      // Tintenfische: halten oben an und spritzen Tintenwolken, die die Sicht nehmen
      for (let i = 0; i < formation(1 + big); i++)
        G.en.push(mkE('squid', { x: wavePos(o), y: -30 - i * 50, ty: R(90, 170), t: 0, fireT: 2.2, tel: 0, shotT: 0 }));
      return true;
    case 'turret':
      // Geschütztürme stehen auf dem Boden und ziehen mit dem Bild nach unten
      for (let i = 0; i < 2 + big; i++)
        G.en.push(mkE('turret', { x: wavePos(o, 200, W - 200) + (i - 1) * 70, y: -20 - i * 30, ang: Math.PI / 2, fireT: R(1.5, 2.5), aim: 0 }));
      return true;
    case 'miner': {
      const dir = side ? -1 : 1;
      G.en.push(mkE('miner', { x: dir > 0 ? -30 : W + 30, y: R(100, 190), dir, drop: 0.6 }));
      return true;
    }
    case 'adrone':
      for (let i = 0; i < 1 + big; i++) G.en.push(mkE('adrone', { x: wavePos(o), y: -30, a: R(0, TAU), t: 0, open: 0, fireT: 2 }));
      return true;
    case 'shieldm':
      G.en.push(mkE('shieldm', { x: wavePos(o), y: -30, ty: R(80, 140), t: 0 }));
      return true;
    case 'host':
      for (let i = 0; i < 2 + big; i++) G.en.push(mkE('host', { x: wavePos(o) + (i - 0.5) * 60, y: -20 - i * 30, t: 0, eat: 0 }));
      return true;
    case 'hybrid':
      G.en.push(mkE('hybrid', { side, y: -30, x: 0, tis: 6 * bal().hp, fireT: 2 }));
      return true;
    case 'parasite':
      for (let i = 0; i < 3 + big; i++) G.en.push(mkE('parasite', { x: wavePos(o) + R(-60, 60), y: -20 - i * 40, st: 0, t: 0, att: -1 }));
      return true;
    case 'nerve': {
      const id = Math.random();
      G.en.push(mkE('nerve', { x: wavePos(o), y: -40, ty: R(110, 170), id }));
      // Sechs Wachzellen kreisen um den Knoten und fangen Schüsse ab
      for (let j = 0; j < 6; j++) G.en.push(mkE('cell', { x: -99, y: -99, a: (j / 6) * TAU, nid: id }));
      return true;
    }
    case 'rocks':
    case 'crates':
    case 'laser':
      spawnObstacles(k, o);
      return true;
    case 'event':
      startEvent();
      return true;
    case 'event2':
      startEvent2(); // zweites Ereignis des Sektors (js/events.js)
      return true;
    case 'mini':
      spawnMini();
      return true;
  }
  return secExt('spawn', k, o, side, big); // weitere Sektoren (js/frost.js, js/grave.js)
}

/* ---------- Hindernisse (G.ob): blockieren, sind zerstörbar oder schädlich ---------- */

/**
 * Hindernisarten:
 * rock  unzerstörbar, rund, schiebt Schiffe weg, schluckt Schüsse (Brutnest Gewebeknoten, Kern Trümmer)
 * block unzerstörbar, eckig (Kerberos Stahlträger und Kisten), sonst wie rock
 * crate zerstörbar, gibt Credits und manchmal ein Pickup frei
 * laser Laserschranke zwischen zwei Sendern an den Wänden: aus, Vorwarnung, an (schadet); Sender zerstörbar
 * door  Schott (Ereignis Alarm): fährt von der Seite ins Feld und wieder zurück
 * gate  Schranke quer über den Gang (Levelbau, js/terrain.js): muss aufgeschossen werden
 * Große Bauteile (Engpass, Spaltwand, Slalom) und der Bauplan je Sektor stehen in js/terrain.js.
 */
function spawnObstacles(k, o) {
  const th = PAL.th;
  if (k == 'laser') {
    G.ob.push({ k: 'laser', y: -10, t: R(0, 1), hp: [10, 10], ph: 'off' });
    return;
  }
  const n = o.has('big') ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const x = wavePos(o.has('l') || o.has('r') || o.has('m') ? o : new Set([pick(['l', 'm', 'r'])])) + R(-80, 80),
      y = -40 - i * R(70, 110);
    // Phil: Hindernisse waren zu klein und unbedeutend, darum Felsen und Träger deutlich größer (große mit eigenem Sprite)
    if (k == 'crates') G.ob.push({ k: 'crate', x, y, r: 16, hp: 6 * bal().hp, flash: 0, th });
    else if (th == 'mech') G.ob.push({ k: 'block', x, y, w: R(80, 150), h: R(34, 56), th });
    else G.ob.push({ k: 'rock', x, y, r: R(28, 50), th, sd: (Math.random() * 1000) | 0 }); // auch Eis und Rumpfplatten
  }
}

/** Wie weit reicht ein Hindernis nach oben und unten (für das Aufräumen am Bildrand)? */
const obHalf = b => (b.k == 'block' || b.k == 'door' || b.k == 'gate' ? b.h / 2 : b.r || 10);

/** Liegt Punkt (x, y) mit Radius r in Hindernis b? Gibt den Schiebevektor zurück (oder null). */
function obPush(b, x, y, r) {
  if (b.k == 'gate') return gatePush(b, x, y, r); // js/terrain.js
  if (b.k == 'rock' || b.k == 'crate') {
    const dx = x - b.x,
      dy = y - b.y,
      d = Math.hypot(dx, dy),
      need = b.r + r;
    if (d >= need) return null;
    const k = d > 0.01 ? (need - d) / d : 1;
    return [dx * k, d > 0.01 ? dy * k : need];
  }
  if (b.k == 'block' || b.k == 'door') {
    const hw = b.w / 2 + r,
      hh = b.h / 2 + r,
      dx = x - b.x,
      dy = y - b.y;
    if (Math.abs(dx) >= hw || Math.abs(dy) >= hh) return null;
    // Auf dem kürzesten Weg hinausschieben
    const px = hw - Math.abs(dx),
      py = hh - Math.abs(dy);
    return px < py ? [Math.sign(dx || 1) * px, 0] : [0, Math.sign(dy || 1) * py];
  }
  return null;
}

/** Leuchtfarbe der zerstörbaren Kapseln je Sektor-Thema (Lichthof und Explosion). */
const CRATE_COL = { mech: '#ffb02e', deep: '#7ff0e0', bio: '#c6ff5e', hive: '#c6ff5e', ice: '#bfefff', grave: '#ffcf6a' };
/** Buchstabe der Felsen-Sprites je Thema (rockB, rockXLB …); weitere Sektordateien tragen sich hier ein. */
const ROCK_KEY = { hive: 'H', deep: 'D', ice: 'I', grave: 'G' };

/** Laserschranke: Höhe der beiden Sender und ob der Strahl gerade schadet. */
const laserOn = b => b.ph == 'on' && b.hp[0] > 0 && b.hp[1] > 0;

/** Hindernisse bewegen, Laser schalten, Schiffe wegschieben, Laser-Treffer. */
function updObstacles(dt) {
  for (const b of G.ob) {
    b.flash = Math.max(0, (b.flash || 0) - dt);
    if (b.k == 'door') {
      // Schott: fährt in 1 s ein, bleibt, fährt wieder heraus; die Lücke bleibt immer frei
      b.t += dt;
      const inK = clamp(b.t, 0, 1) * clamp(b.life - b.t, 0, 1);
      b.x = b.side ? W - b.w / 2 + (1 - inK) * b.w : b.w / 2 - (1 - inK) * b.w;
      b.y += G.sv * 0.5 * dt;
      if (b.t > b.life) b.dead = 1;
      continue;
    }
    b.y += G.sv * dt;
    if (b.k == 'gate') updGate(b, dt); // Nachwachsen der Membranen (js/terrain.js)
    if (b.vx) {
      // Treibende Felsinseln (Tiefenschlund): wenden vor den Wänden
      b.x += b.vx * dt;
      if ((b.x < 150 && b.vx < 0) || (b.x > W - 150 && b.vx > 0)) b.vx = -b.vx;
    }
    if (b.k == 'laser') {
      // Takt: 1,6 s aus, 0,6 s Vorwarnung, 1,2 s an
      b.t += dt;
      const c = b.t % 3.4;
      b.ph = c < 1.6 ? 'off' : c < 2.2 ? 'warn' : 'on';
      if (b.ph == 'warn' && c - dt < 1.6) sfx('charge');
    }
    if (b.y - obHalf(b) > H + 20) b.dead = 1;
  }
  for (const p of G.players) {
    if (!alive(p)) continue;
    for (const b of G.ob) {
      if (b.k == 'laser') {
        if (laserOn(b) && Math.abs(p.y - b.y) < 7) hurt(p, 30);
        continue;
      }
      // Blockierende Hindernisse schieben nur, sie schaden nicht
      const v = obPush(b, p.x, p.y, 10);
      if (!v) continue;
      p.x = clamp(p.x + v[0], 14, W - 14);
      p.y = clamp(p.y + v[1], 64, H - 24);
      // Hält der untere Bildrand das Schiff fest, ist es eingeklemmt: unter einer Schranke kostet das sofort
      // ein Leben (Phil), bei Felsen und Trägern schrammt es wie an der Wand
      if (obPush(b, p.x, p.y, 8)) hurt(p, b.k == 'gate' ? 999 : 45 * dt, b.k != 'gate');
    }
  }
  G.ob = G.ob.filter(b => !b.dead);
}

/** Spielerschuss gegen Hindernisse. Gibt true zurück, wenn der Schuss verbraucht ist. */
function obHitShot(bl) {
  // Ziele der Koop-Manöver: Schalter, Ventile, Pressen, Ranken, angehaltene Kugeln (js/coopfly.js)
  if (flyShot(bl)) return true;
  // Spaltwand und vorgeschobene Wände aus dem Levelbau schlucken Schüsse (js/terrain.js)
  if (terBlocks(bl.x, bl.y)) {
    clink(bl);
    return true;
  }
  for (const b of G.ob) {
    if (b.k == 'laser') {
      // Sender an den Wänden treffen
      for (const s of [0, 1]) {
        if (b.hp[s] <= 0) continue;
        if (Math.hypot(bl.x - wallX(s, b.y), bl.y - b.y) > 14) continue;
        b.hp[s] -= bl.d;
        sfx('hit');
        if (b.hp[s] <= 0) {
          explode(wallX(s, b.y), b.y, 18, '#ff5a2a', 0);
          sfx('boom');
          if (bl.o) bl.o.score += 300;
        }
        return true;
      }
      continue;
    }
    if (!obPush(b, bl.x, bl.y, 2)) continue;
    if (b.k == 'gate') gateShot(b, bl);
    else if (b.k == 'crate') {
      b.hp -= bl.d;
      b.flash = 0.06;
      sfx('hit');
      if (b.hp <= 0) {
        b.dead = 1;
        explode(b.x, b.y, 16, CRATE_COL[b.th] || '#b85a6f', 0);
        sfx('boom');
        if (bl.o) bl.o.score += 150;
        G.pk.push({ k: 'c', v: 15, x: b.x, y: b.y, vy: 40, vx: R(-20, 20), t: 0 });
        if (Math.random() < 0.25 * bal().drop) G.pk.push({ k: pick(['P', 'E', 'R', 'B']), x: b.x, y: b.y, vy: 50, vx: 0, t: 0 });
      }
    } else clink(bl); // Felsen, Träger und Schotten schlucken den Schuss
    return true;
  }
  return false;
}

/* ---------- Ereignisse (je Sektor eines, Eintrag "event" im Wellenskript) ---------- */

/**
 * Brutnest: Gewebefeld (viele Sporenkapseln zwischen Gewebeknoten, 12 s).
 * Kerberos: Alarm (rotes Licht, Schotten fahren abwechselnd von links und rechts ins Feld).
 * Tiefenschlund: Sturmfront (Böen schieben die Schiffe abwechselnd nach links und rechts, dazu Blitzeinschläge).
 * Kern: Trümmerfeld (treibende Trümmer, dazwischen zerstörbare Wucherungen).
 */
function startEvent() {
  if (secExt('startEvent', PAL.th)) return; // weitere Sektoren (js/frost.js, js/grave.js)
  const th = PAL.th,
    k = { mech: 'alarm', bio: 'field', deep: 'storm' }[th] || 'debris';
  G.ev = { k, t: 0, n: 0, next: 0, dur: 14, gust: 0, gw: 0, bolts: [] };
  fText(W / 2, H / 2 - 60, { alarm: 'ALARM!', field: 'Gewebefeld', debris: 'Trümmerfeld', storm: 'Sturmfront' }[k], '#ff6a5a');
  sfx(th == 'mech' ? 'alarm' : th == 'deep' ? 'gust' : 'warn');
}

/** Takt der Böen in der Sturmfront (Sekunden je Richtung) und davon die Vorwarnzeit ohne Schub. */
const STORM_CYCLE = 3.5,
  STORM_WARN = 0.9;
/** Seitlicher Schub einer Böe in px/s (die Schiffe fliegen selbst etwa 260 px/s, man kann also dagegenhalten). */
const STORM_PUSH = 115;

/**
 * Sturmfront pro Frame: Böen wechseln alle STORM_CYCLE Sekunden die Richtung. Zuerst kommen nur ein paar
 * Windstreifen (Vorwarnung, gw = Richtung), dann schiebt die Böe (gust = Richtung). Blitze: siehe updBolts.
 */
function updStorm(ev, dt) {
  const c = ev.t % STORM_CYCLE,
    dir = Math.floor(ev.t / STORM_CYCLE) % 2 ? 1 : -1,
    was = ev.gust;
  ev.gw = c < STORM_WARN ? dir : 0;
  ev.gust = c < STORM_WARN || ev.t > ev.dur - 0.5 ? 0 : dir;
  if (ev.gust && !was) sfx('gust');
  updBolts(ev.bolts, dt, 0);
}

/**
 * Blitzeinschläge (Sturmfront und Leviathan): jeder Eintrag { x, t } zeigt 0,85 s lang eine flackernde Warnlinie,
 * dann schlägt er 0,25 s lang als senkrechter Blitz über die ganze Höhe ein. Schaden nur, wer in der Spalte steht
 * (unterhalb von top, damit der Leviathan seine eigenen Blitze nicht im Körper hat).
 */
const BOLT_WARN = 0.85,
  BOLT_HIT = 0.25,
  BOLT_W = 16;
function updBolts(list, dt, top) {
  for (const b of list) {
    const before = b.t;
    b.t += dt;
    if (before < BOLT_WARN && b.t >= BOLT_WARN) {
      sfx('thunder');
      pfxNet('burst', b.x, H - 40, 0.6, '#bfefff');
    }
    if (b.t >= BOLT_WARN && b.t < BOLT_WARN + BOLT_HIT)
      for (const p of G.players) if (alive(p) && Math.abs(p.x - b.x) < BOLT_W && p.y > top) hurt(p, 28);
    if (b.t > BOLT_WARN + BOLT_HIT + 0.3) b.dead = 1;
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) list.splice(i, 1);
}

/** Laufendes Ereignis fortführen: in festen Abständen Hindernisse nachlegen. */
function updEvent(dt) {
  const ev = G.ev;
  if (!ev) return;
  if (ev.ext) return secExt('updEvent', ev, dt); // Ereignis eines weiteren Sektors
  ev.t += dt;
  ev.next -= dt;
  if (ev.k == 'storm') updStorm(ev, dt);
  if (ev.t > ev.dur && !(ev.bolts && ev.bolts.length)) {
    G.ev = null;
    return;
  }
  if (ev.next > 0 || ev.t > ev.dur) return;
  ev.n++;
  if (ev.k == 'alarm') {
    // Schott von abwechselnden Seiten, deckt 55 % der Breite ab
    ev.next = 2.6;
    G.ob.push({ k: 'door', side: ev.n % 2, x: 0, y: -30, w: W * 0.55, h: 34, t: 0, life: 4.5, th: 'mech' });
  } else if (ev.k == 'storm') {
    // Ein Blitz alle 1,7 s: abwechselnd über einem Piloten und an einer zufälligen Stelle, nie ganz am Rand
    ev.next = 1.7;
    const p = ev.n % 2 ? target(W / 2, H) : null,
      x = p && p.i !== undefined ? p.x : R(140, W - 140);
    ev.bolts.push({ x: clamp(x, 60, W - 60), t: 0 });
  } else if (ev.k == 'field') {
    ev.next = 1.6;
    G.ob.push({ k: 'rock', x: R(160, W - 160), y: -40, r: R(18, 30), th: 'bio', sd: (Math.random() * 1000) | 0 });
    G.ob.push({ k: 'crate', x: R(160, W - 160), y: -90, r: 16, hp: 5 * bal().hp, flash: 0, th: 'bio' });
  } else {
    ev.next = 1.3;
    const big = Math.random() < 0.5;
    G.ob.push({ k: big ? 'rock' : 'crate', x: R(140, W - 140), y: -40, r: big ? R(24, 36) : 16, hp: 5 * bal().hp, flash: 0, th: 'hive', sd: (Math.random() * 1000) | 0 });
  }
}

/* ---------- Mini-Bosse (Eintrag "mini", zur Sektormitte; das Wellenskript wartet, bis er besiegt ist) ---------- */

/**
 * Brutnest: Brutmutter. Gepanzert, öffnet alle 5 s für 1,8 s ihr Maul und spuckt Larven: nur dann verwundbar.
 * Tiefenschlund: Leitrochen. Gleitet in einer Acht, gepanzerter Rücken; alle 4,5 s bäumt er sich für 1,8 s auf
 *   (leuchtender Bauch = verwundbar) und stößt einen Ring aus. Ruft alle 8 s zwei Sturmrochen dazu.
 * Kerberos: Panzerzug. Vier Wagen fahren oben hin und her, nur die drei glühenden Kupplungen sind verwundbar.
 * Kern: Säurespeier. Saugt beim Einatmen die Schiffe an (Maul offen = verwundbar), dann speit er einen Fächer.
 */
function spawnMini() {
  const th = PAL.th;
  if (secExt('mini', th)) {
    // weitere Sektoren (js/frost.js, js/grave.js) haben ihren Mini-Boss schon erzeugt
  } else if (th == 'bio') G.en.push(mkE('mother', { x: W / 2, y: -60, ty: 150, t: 0, open: 0, mini: 1, max: 0 }));
  else if (th == 'deep') G.en.push(mkE('manta', { x: W / 2, y: -70, by: -70, hx: MANTA_HX, hy: MANTA_HY, t: 0, cyc: 0, rear: 0, dropT: 1.5, callT: 6, mini: 1 }));
  else if (th == 'mech') {
    const id = Math.random();
    // Zug: vier Wagen in Reihe, Kupplungen dazwischen; alle hängen an derselben Fahrposition (G.trainX)
    G.train = { x: -200, dir: 1, y: 110, id, fireT: 2 };
    for (let j = 0; j < 4; j++) G.en.push(mkE('train', { x: 0, y: 110, j, tid: id }));
    for (let j = 0; j < 3; j++) G.en.push(mkE('coupling', { x: 0, y: 110, j, tid: id, mini: 1 }));
  } else G.en.push(mkE('maw', { x: W / 2, y: -60, ty: 140, t: 0, ph: 'move', pt: 0, mini: 1 }));
  // Zu zweit mehr Energie: Der Koop-Zug soll den Kampf entscheiden (COOP_HP, js/coop.js)
  if (G.players.length > 1) for (const e of G.en) if (e.mini && !e.max) e.hp *= COOP_HP;
  for (const e of G.en) if (e.mini && !e.max) e.max = e.hp;
  setSong('boss');
  sfx('bossRoar');
  bossShowMiniSpawn(); // kleine Boss-Bühne: Randpuls, Landestoß, Namenszug (js/bossshow.js)
}

/** Läuft gerade ein Mini-Boss? (Dann pausiert das Wellenskript.) */
const miniAlive = () => G.en.some(e => e.mini && !e.dead);

/** Mini-Boss besiegt: Sektormusik zurück, Zug-Wagen explodieren. */
function miniDown() {
  if (miniAlive()) return;
  setSong(PAL.song);
  sfx('clear');
  // Die Wagen des Panzerzugs zerbrechen nacheinander, von der Lok bis zum Schlusswagen (js/bossshow.js)
  for (const e of G.en)
    if (e.k == 'train' && !e.dead) {
      e.dead = 1;
      explode(e.x, e.y, 20, '#ffb02e', 0);
      bossShowMiniDie(e, e.j * 0.3);
    }
  G.train = null;
  addShake(4);
}

/* ---------- Helfer für die Gegner des Tiefenschlunds ---------- */

/** Die andere Funkenqualle desselben Paars (oder null, wenn sie schon zerstört ist). */
const arcMate = e => G.en.find(o => o.k == 'arc' && o.pid == e.pid && o != e && !o.dead) || null;

/** Takt des Lichtbogens einer Funkenqualle: 1,2 s aus, 0,5 s Vorwarnung (Flackern), 1,5 s an. */
function arcPhase(e) {
  const c = e.t % 3.2;
  return c < 1.2 ? 'off' : c < 1.7 ? 'warn' : 'on';
}

/** Abstand von Punkt (px, py) zur Strecke (ax, ay)–(bx, by). */
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    l2 = dx * dx + dy * dy || 1,
    s = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return Math.hypot(px - ax - dx * s, py - ay - dy * s);
}

/** Reichweite der Feuerwolke einer platzenden Gasblase (Gegner) und der kleinere Radius, der Piloten trifft. */
const GAS_R = 95,
  GAS_R_PILOT = 60;

/**
 * Gasblase geplatzt: Feuerwolke beschädigt alle Gegner in GAS_R (Kettenreaktion bei anderen Blasen möglich),
 * dazu Kiemen des Leviathans in Reichweite. Piloten zu nah dran bekommen Schaden: erst zielen, dann schießen.
 */
function gasBurst(e, by) {
  explode(e.x, e.y, 26, '#ffb46a', 1);
  pfxNet('burst', e.x, e.y, 1.3, '#ffb46a');
  sfx('boom', 1);
  for (const o of G.en) {
    if (o == e || o.dead || o.hid || o.mini || o.k == 'train') continue;
    if (Math.hypot(o.x - e.x, o.y - e.y) > GAS_R + o.r * 0.5) continue;
    o.hp -= 6;
    o.flash = 0.1;
    if (o.hp <= 0) killE(o, by);
  }
  const b = G.boss;
  if (b && !b.dying && b.intro <= 0)
    for (const p of b.parts) {
      if (!p.alive || Math.hypot(p.x - e.x, p.y - e.y) > GAS_R + p.r) continue;
      // Die Feuerwolke reißt auch geschlossene Kiemen auf (Taktik gegen den Leviathan)
      p.hp -= 12 * b.hk;
      p.flash = 0.1;
      if (p.hp <= 0) destroyPart(b, p, by);
    }
  for (const p of G.players) if (alive(p) && Math.hypot(p.x - e.x, p.y - e.y) < GAS_R_PILOT) hurt(p, 20);
}

/* ---------- Verhalten der neuen Gegner (pro Frame, aus updEnemies) ---------- */

/** Gegner e eines neuen Typs bewegen. Gibt true zurück, wenn e hier behandelt wurde. Betäubte Gegner stehen still. */
function sectorUpdEnemy(e, dt) {
  if (coopUpd(e, dt)) return true; // Koop-Züge der Mini-Bosse (js/coop.js)
  if (e.stun > 0) {
    e.stun -= dt;
    // Betäubt treiben sie langsam mit dem Bild (Würmer nicht: deren Lage folgt aus ihrer Zeit)
    if (e.k != 'seg') e.y += G.sv * 0.3 * dt;
    return true;
  }
  const D = bal().fire;
  switch (e.k) {
    case 'brood':
      e.t += dt;
      e.y += G.sv * dt;
      e.x = wallX(e.side, e.y);
      // Nach 6 s platzt der Sack und gibt fünf Larven frei (ohne Belohnung)
      if (e.t > 6 && e.y > 0) {
        e.dead = 1;
        explode(e.x, e.y, 16, '#b85a6f', 0);
        sfx('split');
        for (let j = 0; j < 5; j++) G.en.push(mkE('larva', { x: e.x + (e.side ? -10 : 10), y: e.y, vx: (e.side ? -1 : 1) * R(40, 120), vy: R(-40, 60), t: 0 }));
      }
      if (e.y > H + 30) e.dead = 1;
      return true;
    case 'larva': {
      e.t += dt;
      const p = target(e.x, e.y),
        a = Math.atan2(p.y - e.y, p.x - e.x);
      // Langsam lenken: Larven sind leicht abzuschießen, aber hartnäckig
      e.vx += (Math.cos(a) * 75 - e.vx) * Math.min(1, dt * 1.5);
      e.vy += (Math.sin(a) * 75 - e.vy) * Math.min(1, dt * 1.5);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.t > 12) e.dead = 1;
      return true;
    }
    case 'spitter': {
      e.t += dt;
      // Nach 14 s zieht er nach unten ab (vorher zog ihn das Halten immer wieder zurück, er blieb hängen)
      if (e.t > 14) e.y += 120 * dt;
      else e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
      e.x = clamp(e.x + Math.sin(e.t * 0.7) * 30 * dt, 60, W - 60);
      e.fireT -= dt;
      if (e.tel > 0) {
        // Vorwarnung: bläht sich auf, Zielbogen ist zu sehen
        e.tel -= dt;
        if (e.tel <= 0) {
          G.gl.push({ x0: e.x, y0: e.y + 10, tx: e.tx, ty: e.tyy, t: 0, T: 1.1 });
          sfx('eshot');
        }
      } else if (e.fireT <= 0 && e.t < 14 && e.y > 40) {
        e.fireT = 3.2 / D + 0.8;
        const p = target(e.x, e.y);
        e.tel = 0.7;
        e.tx = p.x;
        e.tyy = p.y;
      }
      if (e.y > H + 40) e.dead = 1;
      return true;
    }
    case 'vine': {
      // Ranke: 1 s Vorwarnung, 0,5 s wachsen, 1,6 s stehen, 0,6 s zurück, dann bleibt nur die Wurzel
      e.t += dt;
      e.y += G.sv * dt;
      e.x = wallX(e.side, e.y);
      const full = (W - wallL(e.y) - wallR(e.y)) * 0.62,
        t = e.t % 4.5;
      e.len = t < 1 ? 0 : t < 1.5 ? full * (t - 1) * 2 : t < 3.1 ? full : t < 3.7 ? full * (1 - (t - 3.1) / 0.6) : 0;
      e.warn = t < 1;
      if (t >= 1 && t - dt < 1) sfx('regrow');
      if (e.len > 4)
        for (const p of G.players) {
          if (!alive(p) || Math.abs(p.y - e.y) > 9) continue;
          const reach = e.side ? e.x - e.len : e.x + e.len;
          if (e.side ? p.x > reach : p.x < reach) hurt(p, 20);
        }
      if (e.y > H + 30) e.dead = 1;
      return true;
    }
    case 'beetle': {
      e.t += dt;
      if (e.st == 0) {
        // Anmarsch und Zielen: scharrt 0,8 s, sobald er tief genug ist
        e.y += 60 * dt;
        if (e.y > 120) ((e.st = 1), (e.t = 0));
      } else if (e.st == 1) {
        if (e.t > 0.8) {
          const p = target(e.x, e.y),
            a = Math.atan2(p.y - e.y, p.x - e.x);
          e.vx = Math.cos(a) * 330;
          e.vy = Math.sin(a) * 330;
          e.st = 2;
          e.t = 0;
          sfx('charge');
        }
      } else if (e.st == 2) {
        // Rammen in gerader Linie, bis Wand, Rand oder 0,9 s erreicht
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.t > 0.9 || e.x < wallL(e.y) + 20 || e.x > W - wallR(e.y) - 20 || e.y > H - 30) {
          e.st = 3;
          e.t = 0;
          sfx('scrape');
        }
      } else {
        // Auf dem Rücken: 2,2 s verwundbar, dann rappelt er sich auf und zielt erneut
        e.y += G.sv * 0.5 * dt;
        if (e.t > 2.2) ((e.st = 1), (e.t = 0));
      }
      if (e.y > H + 40) e.dead = 1;
      return true;
    }
    case 'ray': {
      // Gleitet in großen Wellen quer übers Feld und lässt Funken fallen, sobald ein Pilot genau darunter fliegt
      e.t += dt;
      e.x += e.dir * 170 * dt;
      e.y = e.y0 + e.t * 22 + 45 * Math.sin(e.t * 2.4);
      e.fireT -= dt;
      const p = target(e.x, e.y);
      if (e.fireT <= 0 && Math.abs(p.x - e.x) < 30 && p.y > e.y && waveMayFire(e)) {
        e.fireT = 1.6 / D + 0.4;
        eShot(e.x, e.y + 8, Math.PI / 2, bal().shot + 40);
      }
      // v0.3.13: schießt beim Gleiten ab und zu auch gezielt (vorher nur, wenn ein Pilot genau darunter war)
      if (Math.random() < dt * 0.2 * D) waveAim(e, 0);
      if (e.x < -80 || e.x > W + 80 || e.y > H + 40) e.dead = 1;
      return true;
    }
    case 'bloat':
      // Treibt langsam und schaukelnd herab, schießt nie (gefährlich ist nur die Feuerwolke beim Platzen).
      // v0.3.13: driftet leicht auf den nächsten Piloten zu, damit man sie nicht einfach vorbeiziehen lässt
      e.t += dt;
      e.y += 38 * dt;
      e.x += Math.sin(e.t * 1.3) * 20 * dt + Math.sign(target(e.x, e.y).x - e.x) * 14 * dt;
      if (e.y > H + 40) e.dead = 1;
      return true;
    case 'arc': {
      // Beide Quallen eines Paars teilen Mitte und Zeit: Abstand atmet zwischen 30 und 250 px, das Paar pendelt
      e.t += dt;
      const mate = arcMate(e);
      if (mate) {
        const half = 70 + 55 * Math.sin(e.t * 0.9);
        e.y += 40 * dt;
        e.x = e.cx + (e.j ? 1 : -1) * half + Math.sin(e.t * 0.6) * 40;
        // Den Lichtbogen prüft nur die erste Qualle des Paars, damit er nicht doppelt schadet
        if (!e.j && arcPhase(e) == 'on')
          for (const p of G.players) if (alive(p) && distToSeg(p.x, p.y, e.x, e.y, mate.x, mate.y) < 9) hurt(p, 25);
        // v0.3.13: auch im Paar feuert jede Qualle ab und zu gezielt
        if (Math.random() < dt * 0.15 * D) waveAim(e, 0);
      } else {
        // Allein: sinkt schneller und feuert ab und zu gezielt
        e.y += 70 * dt;
        if (Math.random() < dt * 0.35 * D) waveAim(e, 0);
      }
      if (e.y > H + 30) e.dead = 1;
      return true;
    }
    case 'squid': {
      e.t += dt;
      // Nach 15 s zieht er nach unten ab (ohne Rückzug zur Halteposition)
      if (e.t > 15) e.y += 110 * dt;
      else e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
      e.x = clamp(e.x + Math.sin(e.t * 0.8) * 35 * dt, 60, W - 60);
      e.fireT -= dt;
      if (e.tel > 0) {
        // Vorwarnung: zieht sich zusammen (Leuchten), dann spritzt er eine Tintenblase zum gemerkten Ziel
        e.tel -= dt;
        if (e.tel <= 0) {
          G.ink.push({ x0: e.x, y0: e.y + 10, tx: e.tx, ty: e.tyy, t: 0, T: 0.8, cloud: 0 });
          sfx('split');
          e.shotT = 1;
        }
      } else if (e.fireT <= 0 && e.t < 15 && e.y > 40) {
        e.fireT = 3.6 / D + 1;
        const p = target(e.x, e.y);
        e.tel = 0.5;
        e.tx = p.x;
        e.tyy = p.y;
      }
      // Eine Sekunde nach der Tinte ein gezielter Schuss (aus der Wolke heraus schwer zu sehen)
      if (e.shotT > 0 && (e.shotT -= dt) <= 0) waveAim(e, 0);
      if (e.y > H + 40) e.dead = 1;
      return true;
    }
    case 'manta': {
      // Leitrochen: gleitet in einer liegenden Acht; die Höhe schwingt erst nach dem Einflug voll mit
      e.t += dt;
      e.by += (150 - e.by) * Math.min(1, dt);
      e.x = W / 2 + Math.sin(e.t * 0.5) * 260;
      e.y = e.by + Math.sin(e.t) * 60 * Math.min(1, e.t / 3);
      e.cyc += dt;
      if (e.rear > 0) e.rear -= dt;
      else if (e.cyc > 4.5) {
        // Aufbäumen: ein Ring aus Funken. Verwundbar ist er dabei nicht mehr (ab v0.5.14 nur nach einem Blitz, js/coop.js)
        e.cyc = 0;
        e.rear = 1.8;
        sfx('open');
        ring(e.x, e.y, 10 + Math.floor(lvStep() * 2), 110, e.t);
      } else if ((e.dropT -= dt) <= 0) {
        // Beim Gleiten fallen langsame Funken aus den Flügelspitzen
        e.dropT = 1.1 / D;
        const s = Math.random() < 0.5 ? -1 : 1;
        if (waveMayFire(e)) eShot(e.x + s * 60, e.y + 10, Math.PI / 2 + R(-0.2, 0.2), 100);
      }
      // Begleitung: alle 8 s zwei Sturmrochen von den Seiten
      if ((e.callT -= dt) <= 0) {
        e.callT = 8;
        const y0 = R(90, 140);
        G.en.push(mkE('ray', { x: -30, y: y0, y0, dir: 1, t: 0, fireT: 1 }));
        G.en.push(mkE('ray', { x: W + 30, y: y0 + 40, y0: y0 + 40, dir: -1, t: 0, fireT: 1 }));
      }
      return true;
    }
    case 'turret': {
      e.y += G.sv * dt;
      const p = target(e.x, e.y);
      if (e.aim > 0) {
        // Zielstrahl steht still, 0,8 s später kommt der Schuss genau dorthin
        e.aim -= dt;
        if (e.aim <= 0 && waveMayFire(e)) eShot(e.x, e.y, e.ang, bal().shot + 90);
      } else {
        e.ang = Math.atan2(p.y - e.y, p.x - e.x);
        e.fireT -= dt;
        if (e.fireT <= 0 && e.y > 30 && e.y < H * 0.55) {
          e.fireT = 3 / D + 1;
          e.aim = 0.8;
          sfx('lock');
        }
      }
      if (e.y > H + 30) e.dead = 1;
      return true;
    }
    case 'miner':
      e.x += e.dir * 140 * dt;
      e.drop -= dt;
      if (e.drop <= 0 && e.x > 80 && e.x < W - 80) {
        e.drop = 0.55;
        G.en.push(mkE('mine', { x: e.x, y: e.y + 12, t: 0 }));
      }
      if (e.x < -60 || e.x > W + 60) e.dead = 1;
      return true;
    case 'mine':
      // Mine blinkt immer schneller und zerfällt nach 4 s in einen langsamen Ring
      e.t += dt;
      e.y += G.sv * 0.6 * dt;
      if (e.t > 4) {
        e.dead = 1;
        explode(e.x, e.y, 10, '#ff5a2a', 0);
        waveRing(e, 6);
      }
      if (e.y > H + 20) e.dead = 1;
      return true;
    case 'adrone': {
      // Kreist um den nächsten Piloten (Radius 170) und schaut ihn an; alle 4 s wechselt er offen die Seite
      e.t += dt;
      const p = target(e.x, e.y);
      if (e.open > 0) {
        e.open -= dt;
        e.a += 1.8 * dt;
      } else {
        e.a += 0.35 * dt;
        if (e.t > 4) ((e.t = 0), (e.open = 1.4), sfx('open'));
      }
      const tx = p.x + Math.cos(e.a) * 170,
        ty = Math.min(H * 0.55, p.y + Math.sin(e.a) * 170 * 0.6 - 60);
      const k = Math.min(1, dt * (e.open > 0 ? 3 : 1.5));
      e.vx = (tx - e.x) * k;
      e.vy = (ty - e.y) * k;
      e.x += e.vx;
      e.y += e.vy;
      // Blickrichtung: auf den Piloten, beim Seitenwechsel in Flugrichtung (Triebwerk zeigt dann zum Piloten)
      e.face = e.open > 0 ? Math.atan2(e.vy, e.vx) : Math.atan2(p.y - e.y, p.x - e.x);
      e.fireT -= dt;
      if (e.fireT <= 0 && !e.open) ((e.fireT = 2.6 / D + 0.6), waveAim(e, 0));
      // Nach 20 s zieht er ab
      e.life = (e.life || 0) + dt;
      if (e.life > 20) e.y += 200 * dt;
      if (e.y > H + 40) e.dead = 1;
      return true;
    }
    case 'shieldm':
      e.t += dt;
      e.y += (e.ty - e.y) * Math.min(1, dt);
      e.x = clamp(e.x + Math.sin(e.t * 0.5) * 40 * dt, 80, W - 80);
      if (e.t > 18) e.y += 100 * dt;
      if (e.y > H + 40) e.dead = 1;
      return true;
    case 'host': {
      // Wirt kriecht zum nächsten Wrack; 1,5 s daran = Wrack steht als Hülle wieder auf
      e.t += dt;
      let wk = null,
        bd = 1e9;
      for (const w of G.wk) {
        const d = (w.x - e.x) ** 2 + (w.y - e.y) ** 2;
        if (d < bd) ((bd = d), (wk = w));
      }
      if (wk) {
        const a = Math.atan2(wk.y - e.y, wk.x - e.x);
        e.x += Math.cos(a) * 70 * dt;
        e.y += Math.sin(a) * 70 * dt;
        e.tw = [wk.x, wk.y];
        if (bd < 400) {
          e.eat += dt;
          if (e.eat > 1.5) {
            wk.dead = 1;
            e.eat = 0;
            G.en.push(mkE('husk', { x: wk.x, y: wk.y, t: 0, fireT: 2 }));
            sfx('regrow');
          }
        }
      } else {
        e.tw = null;
        e.y += 50 * dt;
        e.x += Math.sin(e.t * 2) * 30 * dt;
      }
      if (e.y > H + 30 || e.t > 25) e.dead = 1;
      return true;
    }
    case 'husk':
      e.t += dt;
      e.y += 35 * dt;
      e.fireT -= dt;
      if (e.fireT <= 0) ((e.fireT = 3 / D + 1), waveAim(e, 0));
      if (e.y > H + 30) e.dead = 1;
      return true;
    case 'hybrid':
      e.y += G.sv * dt;
      e.x = wallX(e.side, e.y);
      // Gewebe heilt die Panzerung, solange es lebt
      if (e.tis > 0) {
        e.hp = Math.min(ENEMY.hybrid.hp * bal().hp * (e.elite ? 3 : 1), e.hp + dt * 0.8);
      }
      e.fireT -= dt;
      if (e.fireT <= 0 && e.y > 30 && e.y < H - 160) ((e.fireT = 3 / D + 1), waveAim(e, 0.22, 3));
      if (e.y > H + 30) e.dead = 1;
      return true;
    case 'parasite': {
      e.t += dt;
      if (e.att >= 0) {
        // Festgeklammert: sitzt unten am Schiff; schnelle Richtungswechsel schütteln ihn ab (sectorPost)
        const p = G.players[e.att];
        if (!p || !alive(p) || e.t > 8) {
          e.att = -1;
          e.st = 3;
          e.t = 0;
          return true;
        }
        e.x = p.x;
        e.y = p.y + 8;
        return true;
      }
      if (e.st == 0) {
        e.y += 60 * dt;
        const p = target(e.x, e.y);
        if (Math.hypot(p.x - e.x, p.y - e.y) < 160 && p.y > e.y) ((e.st = 1), (e.t = 0), (e.jx = p.x), (e.jy = p.y));
      } else if (e.st == 1) {
        // Duckt sich 0,6 s (Vorwarnung), dann Sprung auf die gemerkte Stelle
        if (e.t > 0.6) ((e.st = 2), (e.t = 0));
      } else if (e.st == 2) {
        const a = Math.atan2(e.jy - e.y, e.jx - e.x);
        e.x += Math.cos(a) * 380 * dt;
        e.y += Math.sin(a) * 380 * dt;
        for (const p of G.players)
          if (alive(p) && p.inv <= 0 && Math.hypot(p.x - e.x, p.y - e.y) < 18) {
            e.att = p.i;
            e.t = 0;
            fText(p.x, p.y - 24, 'Parasit!', '#cdb8ff');
            sfx('hurt');
          }
        if (e.att < 0 && (Math.hypot(e.jx - e.x, e.jy - e.y) < 10 || e.t > 0.8)) ((e.st = 3), (e.t = 0));
      } else {
        // Abgefallen oder daneben: treibt benommen nach unten
        e.y += 80 * dt;
      }
      if (e.y > H + 30) e.dead = 1;
      return true;
    }
    case 'nerve':
      e.y += (e.ty - e.y) * Math.min(1, dt * 0.8);
      e.life = (e.life || 0) + dt;
      if (e.life > 16) e.y += 120 * dt;
      if (e.y > H + 40) e.dead = 1;
      return true;
    case 'cell': {
      const n = G.en.find(o => o.k == 'nerve' && o.id == e.nid && !o.dead);
      if (!n) {
        e.y += 90 * dt;
        if (e.y > H + 20) e.dead = 1;
        return true;
      }
      e.a += 1.4 * dt;
      e.x = n.x + Math.cos(e.a) * 34;
      e.y = n.y + Math.sin(e.a) * 34;
      return true;
    }
    case 'mother':
      e.t += dt;
      e.y += (e.ty - e.y) * Math.min(1, dt);
      e.x = W / 2 + Math.sin(e.t * 0.4) * 180;
      e.open = Math.max(0, e.open - dt);
      // Sie öffnet sich nur noch durch den Takt der Brutsäcke (js/coop.js), nie von selbst (v0.5.7, Phil).
      // Alle larvaEvery s speit sie Larven aus dem geschlossenen Maul, damit der Kampf nicht leer wird.
      e.larvaT = (e.larvaT || 0) + dt;
      if (e.larvaT >= COOP_MINI.mother.larvaEvery) {
        e.larvaT = 0;
        sfx('split');
        for (let j = 0; j < 3; j++) G.en.push(mkE('larva', { x: e.x, y: e.y + 20, vx: R(-80, 80), vy: R(40, 90), t: 0 }));
      }
      if (e.t % 2.4 < dt && !e.open) waveAim(e, 0.3, 3);
      return true;
    case 'train': {
      const T = G.train;
      if (!T) return true;
      e.x = T.x - e.j * 76;
      e.y = T.y;
      return true;
    }
    case 'coupling': {
      const T = G.train;
      if (!T) return true;
      e.x = T.x - e.j * 76 - 38;
      e.y = T.y;
      return true;
    }
    case 'maw':
      e.t += dt;
      e.y += (e.ty - e.y) * Math.min(1, dt);
      e.pt += dt;
      if (e.ph == 'move') {
        e.x = W / 2 + Math.sin(e.t * 0.6) * 220;
        if (e.pt > 3) ((e.ph = 'suck'), (e.pt = 0), sfx('wake'));
      } else if (e.ph == 'suck') {
        // Einatmen (Maul offen, verwundbar): zieht die Schiffe an (in sectorPost)
        if (e.pt > 2) {
          e.ph = 'spit';
          e.pt = 0;
          waveAim(e, 0.2, 5);
        }
      } else if (e.pt > 0.8) ((e.ph = 'move'), (e.pt = 0));
      return true;
  }
  return secExt('upd', e, dt); // weitere Sektoren
}

/** Bewegt den Panzerzug und lässt seine Wagen schießen (einmal pro Frame). */
function updTrain(dt) {
  const T = G.train;
  if (!T) return;
  // Gestaucht (Koop-Zug, js/coop.js): Der Zug steht still
  if (!coopTrainHold(T, dt)) T.x += T.dir * 105 * dt; // 105 statt 120 px/s: die Kupplungen sollen sich verfolgen lassen
  // Wendet, sobald die vorderste noch heile Kupplung nah an den Rand kommt. Vorher fuhr der ganze Zug aus dem
  // Bild, und der Mini-Boss dauerte im Bot-Test 50–150 s, weil die Kupplungen lange unerreichbar waren.
  // Der Zug fährt erst ein (T.x startet bei -200): gewendet wird nur in Fahrtrichtung.
  const cx = G.en.filter(e => e.k == 'coupling' && !e.dead && e.tid == T.id).map(e => e.x);
  if (cx.length) {
    if (T.dir > 0 && Math.max(...cx) > W - 70) T.dir = -1;
    if (T.dir < 0 && Math.min(...cx) < 70) T.dir = 1;
  }
  T.fireT -= dt;
  if (T.fireT <= 0) {
    T.fireT = 1.6 / bal().fire;
    const cars = G.en.filter(e => e.k == 'train' && !e.dead && e.x > 20 && e.x < W - 20);
    if (cars.length) waveAim(pick(cars), 0, 1);
  }
}

/* ---------- Treffer: Panzerung und Schilde (aus der Trefferschleife in main.js) ---------- */

/**
 * Prüft einen Spielerschuss bl gegen Gegner e, bevor normaler Schaden zählt.
 * Gibt true zurück, wenn der Schuss abprallt oder hier schon verrechnet wurde.
 */
function sectorHit(e, bl) {
  const bounce = () => {
    clink(bl);
    return true;
  };
  if (e.shielded) return bounce();
  const co = coopHit(e, bl); // Koop-Züge der Mini-Bosse (js/coop.js): undefined = normale Regeln
  if (co !== undefined) return co;
  switch (e.k) {
    case 'beetle':
      // Panzer vorn (unten): Schüsse von unten prallen ab, außer er liegt auf dem Rücken
      return e.st != 3 && bl.vy < 0 && bl.y > e.y - 4 ? bounce() : false;
    case 'adrone': {
      // Nur das Triebwerk hinten ist verwundbar: Schuss muss in Blickrichtung fliegen (von hinten kommen)
      const dot = Math.cos(e.face) * bl.vx + Math.sin(e.face) * bl.vy;
      return dot > 0 ? false : bounce();
    }
    case 'hybrid': {
      if (e.tis <= 0) return false;
      // Gewebe sitzt zur Feldmitte hin; erst wenn es zerstört ist, schadet man der Panzerung
      const tx = e.x + (e.side ? -14 : 14);
      if (Math.hypot(bl.x - tx, bl.y - e.y) < 12) {
        e.tis -= bl.d;
        e.flash = 0.06;
        sfx('hit');
        if (e.tis <= 0) {
          explode(tx, e.y, 12, '#b85a6f', 0);
          sfx('split');
        }
        return true;
      }
      return bounce();
    }
    case 'mother':
      return e.open > 0 ? false : bounce();
    case 'manta':
      return coopMantaOpen(e) ? false : bounce(); // eigentlich schon in coopHit entschieden
    case 'maw':
      return e.ph == 'suck' ? false : bounce();
    case 'train':
      return bounce();
    case 'nerve':
      return false;
  }
  return secExt('hit', e, bl); // weitere Sektoren (z. B. Spiegelkristalle werfen Schüsse zurück)
}

/* ---------- Abschüsse ---------- */

/** Zusatzwirkung beim Abschuss: Wracks für den Wirt, Lähmung durch den Nervenknoten, Feuerwolke der Gasblase,
    Elite-Belohnung, Mini-Boss. by = Pilot, der getroffen hat (kann fehlen). */
function sectorKill(e, by) {
  if (e.elite) G.pk.push({ k: pick(['P', 'E', 'R', 'B']), x: e.x, y: e.y, vy: 50, vx: 0, t: 0 });
  // Im befallenen Kern bleiben Wracks liegen, die ein Wirt wieder aufrichten kann
  if (PAL.th == 'hive' && ['dart', 'jelly', 'barn', 'split', 'spore', 'husk'].includes(e.k) && G.wk.length < 6)
    G.wk.push({ x: e.x, y: e.y, t: 0 });
  if (e.k == 'nerve') {
    for (const o of G.en) if (!o.mini && o.k != 'train') o.stun = 2;
    fText(e.x, e.y - 30, 'Gelähmt!', '#cdb8ff');
    sfx('phase');
  }
  if (e.k == 'parasite' && e.att >= 0) e.att = -1;
  if (e.k == 'bloat') gasBurst(e, by);
  secAll('kill', e, by); // weitere Sektoren
  if (e.mini) {
    bossShowMiniDie(e); // Nachbild mit Rissen und Schlussknall (js/bossshow.js)
    coopMiniDown(e); // Abzeichen für den Koop-Zug (js/coop.js)
    miniDown();
  }
}

/* ---------- Pro Frame: vor und nach der Spielerbewegung, Welt-Elemente ---------- */

/** Vor updPlayers: Positionen merken (für die Schleim-Bremse) und Richtungswechsel für den Parasiten. */
function sectorPre() {
  for (const p of G.players) {
    p.ox = p.x;
    p.oy = p.y;
  }
}

/** Nach updPlayers: Schleimpfützen bremsen, Parasit drosselt die Feuerrate, Böen schieben, Säurespeier saugt an. */
function sectorPost(dt) {
  bossShowMiniTick(); // Mini-Boss: Landestoß zur rechten Zeit (js/bossshow.js)
  for (const p of G.players) {
    if (!alive(p)) continue;
    if (G.pd.some(d => Math.hypot(d.x - p.x, d.y - p.y) < 38)) {
      p.x = p.ox + (p.x - p.ox) * 0.45;
      p.y = p.oy + (p.y - p.oy) * 0.45;
    }
    const par = G.en.find(e => e.k == 'parasite' && e.att == p.i && !e.dead);
    if (par) {
      // Feuer-Abklingzeit läuft nur noch mit 40 % (p.cool zählt in player.js herunter)
      p.cool += dt * 0.6;
      // Abschütteln: Wechsel der Flugrichtung zählen; fünf in kurzer Zeit werfen ihn ab
      const s = Math.sign(p.x - p.ox);
      if (s && s != par.ls) ((par.flips = (par.flips || 0) + 1), (par.ls = s));
      par.flips = Math.max(0, (par.flips || 0) - dt * 1.2);
      if (par.flips >= 5) {
        par.att = -1;
        par.st = 3;
        par.t = 0;
        fText(p.x, p.y - 24, 'Abgeschüttelt!', p.c);
      }
    }
    // Sturmfront: Böe schiebt seitlich (zwischen den Wänden gehalten wie bei der normalen Bewegung)
    if (G.ev && G.ev.gust) p.x = clamp(p.x + G.ev.gust * STORM_PUSH * dt, 14, W - 14);
    secAll('post', p, dt); // weitere Sektoren (Frostnetze bremsen …)
    for (const m of G.en)
      if (m.k == 'maw' && m.ph == 'suck' && !m.dead) {
        const a = Math.atan2(m.y - p.y, m.x - p.x);
        p.x += Math.cos(a) * 55 * dt;
        p.y += Math.sin(a) * 55 * dt;
      }
  }
}

/** Schilde des Schildträgers verteilen (bis zu 3 Gegner in 220 px), Rest der Welt-Elemente bewegen. */
function sectorUpdate(dt) {
  for (const e of G.en) e.shielded = 0;
  for (const s of G.en) {
    if (s.k != 'shieldm' || s.dead) continue;
    s.links = [];
    const near = G.en
      .filter(o => o != s && !o.dead && !o.hid && !o.mini && o.k != 'shieldm' && Math.hypot(o.x - s.x, o.y - s.y) < 220)
      .slice(0, 3);
    for (const o of near) {
      o.shielded = 1;
      s.links.push([Math.round(o.x), Math.round(o.y)]);
    }
  }
  updTrain(dt);
  updObstacles(dt);
  // Feste Hindernisse sind auch Deckung: Gegnerkugeln bleiben daran hängen
  for (const b of G.eb) {
    if (terBlocks(b.x, b.y)) {
      b.dead = 1;
      continue;
    }
    for (const o of G.ob)
      if (o.k != 'laser' && o.k != 'crate' && obPush(o, b.x, b.y, 2)) {
        b.dead = 1;
        break;
      }
  }
  updEvent(dt);
  // Schleimbatzen fliegen im Bogen und werden am Ziel zur Pfütze (3 s)
  for (const g of G.gl) {
    g.t += dt;
    if (g.t >= g.T) {
      g.dead = 1;
      G.pd.push({ x: g.tx, y: g.ty, t: 0 });
      sfx('split');
    }
  }
  for (const d of G.pd) {
    d.t += dt;
    d.y += G.sv * dt;
    if (d.t > 3) d.dead = 1;
  }
  // Tintenblasen fliegen im Bogen und werden am Ziel zur Wolke (4,5 s), die mit dem Bild treibt
  for (const k of G.ink) {
    k.t += dt;
    if (!k.cloud && k.t >= k.T) {
      k.cloud = 1;
      k.t = 0;
      k.x = k.tx;
      k.y = k.ty;
    }
    if (k.cloud) {
      k.y += G.sv * 0.6 * dt;
      if (k.t > INK_LIFE) k.dead = 1;
    }
  }
  for (const w of G.wk) {
    w.t += dt;
    w.y += G.sv * dt;
    if (w.t > 7 || w.y > H + 20) w.dead = 1;
  }
  for (const k of ['gl', 'pd', 'wk', 'ink']) G[k] = G[k].filter(o => !o.dead);
  secAll('update', dt); // weitere Sektoren
}

/** Lebensdauer einer Tintenwolke in Sekunden und ihr Radius in Logik-Pixeln. */
const INK_LIFE = 4.5,
  INK_R = 58;
/**
 * Klebrige Tinte (ab v0.5.18): Wer durch eine Wolke fliegt, kommt nur mit INK_SLOW_K des Tempos voran und schleppt
 * die Tinte danach noch INK_STICK Sekunden mit (tropft vom Schiff). So trifft der gezielte Schuss danach leichter.
 */
const INK_SLOW_K = 0.5,
  INK_STICK = 0.6;

/** Aktueller Radius einer Wolke (wächst nach dem Aufplatzen kurz auf, wie in drawInk). 0 = noch im Flug. */
const inkRadius = k => (k.cloud ? INK_R * (0.6 + 0.4 * Math.min(1, k.t * 3)) : 0); // Logik-Pixel, wie r in drawInk

/** Liegt der Punkt (x, y) in einer Tintenwolke? Radius etwas kleiner als das Bild, damit der Rand verzeiht. */
const inkAt = (x, y) => (G.ink || []).some(k => k.cloud && Math.hypot(k.x - x, k.y - y) < inkRadius(k) * 0.75);

SEC_EXT.push({
  /** Nach updPlayers: Tinte bremst die Bewegung dieses Bilds (wie das Frostnetz über p.ox/p.oy). */
  post(p, dt) {
    if (inkAt(p.x, p.y)) {
      if (!(p.ink > 0)) sfx('split'); // klatscht beim Eintauchen
      p.ink = INK_STICK;
    } else if (p.ink > 0) p.ink -= dt;
    if (!(p.ink > 0)) return;
    p.x = p.ox + (p.x - p.ox) * INK_SLOW_K;
    p.y = p.oy + (p.y - p.oy) * INK_SLOW_K;
  },
  /** Balance-Bot (tools/balance.mjs): Wolken meiden wie ein Hindernis. */
  botDanger(x, y) {
    let d = 0;
    for (const k of G.ink || []) {
      if (!k.cloud) continue;
      const r = inkRadius(k) * 0.75 + 16,
        q = (k.x - x) ** 2 + (k.y - y) ** 2;
      if (q < r * r) d += (r * r - q) * 2;
    }
    return d;
  }
});

/** Leere Listen für einen neuen Sektor. */
function sectorReset() {
  Object.assign(G, { ob: [], gl: [], pd: [], wk: [], ink: [], ev: null, train: null });
  secAll('reset'); // weitere Sektoren legen hier ihre Listen an
  terReset(); // Bauteile des Levelbaus (js/terrain.js)
}

/** Wellenphase vorbei? Skript abgearbeitet, kein Mini-Boss mehr und 6 s Auslauf. */
function wavesDone() {
  return G.wi >= G.script.length && !miniAlive() && G.wt > G.len; // G.len: letzte Welle + 6 s (startLevel)
}

/* ---------- Zeichnen ---------- */

/** Unter den Gegnern: Pfützen, Wracks, Hindernisse, Laserschranken, Ranken. */
function drawSectorBelow() {
  if (!G.ob) return; // Gast vor dem ersten Schnappschuss
  for (const d of G.pd) {
    const a = Math.min(1, (3 - d.t) * 2);
    gxCircle(lx(d.x), lx(d.y), 19, '#6fae3a', 0.35 * a);
    gxCircle(lx(d.x) - 4, lx(d.y) - 2, 9, '#9cff6a', 0.25 * a);
  }
  for (const w of G.wk) {
    const a = Math.min(1, (7 - w.t) / 2);
    const s = nestSpr('wreck'); // im Kern mit Fleischresten (js/nestart.js)
    gxImg(s.img, lx(w.x) - s.w / 2, lx(w.y) - s.h / 2, { a });
  }
  secAll('below'); // weitere Sektoren (unter den Hindernissen)
  for (const b of G.ob) drawObstacle(b);
  for (const e of G.en) if (e.k == 'vine') drawVine(e);
  // Schleimbatzen im Bogen, Ziel als Punktkreis
  for (const g of G.gl) {
    const k = g.t / g.T,
      x = g.x0 + (g.tx - g.x0) * k,
      y = g.y0 + (g.ty - g.y0) * k - Math.sin(k * Math.PI) * 90;
    gxCircle(lx(x), lx(y), 3, '#9cff6a');
    gxGlow(lx(x), lx(y), 8, '#9cff6a', 0.5);
    gxRing(lx(g.tx), lx(g.ty), 19, 19, '#9cff6a', 0.5);
  }
}

/** Ein Hindernis zeichnen. */
function drawObstacle(b) {
  const x = lx(b.x),
    y = lx(b.y);
  if (b.k == 'laser') {
    const l = wallX(0, b.y) / 2,
      r = wallX(1, b.y) / 2,
      deep = PAL.th == 'deep' || PAL.th == 'ice' || PAL.th == 'echo', // Tiefenschlund, Frostschweif, Echogrotte: Blitzschranke zwischen Kristallen
      col = deep ? '#8fe8ff' : '#ff3b30';
    for (const s of [0, 1]) {
      const ex = s ? r : l;
      if (b.hp[s] <= 0) {
        gxRect(ex - 3, y - 3, 6, 6, '#2a1a14');
        continue;
      }
      gxRect(ex - 4, y - 5, 8, 10, deep ? '#272046' : '#3d4859');
      gxRect(ex - 2, y - 2, 4, 4, b.ph == 'off' ? (deep ? '#15625f' : '#5a1010') : col);
      gxGlow(ex, y, 8, col, b.ph == 'off' ? 0.15 : 0.6);
    }
    if (b.hp[0] <= 0 || b.hp[1] <= 0) return;
    // Steht eine Spaltwand im Weg (js/terrain.js), endet der Strahl an ihren Kanten: zwei Stücke statt einem
    const sp = terSpineAt(b.y),
      parts = sp ? [[l + 4, sp[0] / 2], [sp[1] / 2, r - 4]] : [[l + 4, r - 4]];
    for (const [a, e] of parts) {
      if (b.ph == 'warn') {
        // Vorwarnung: dünne, flackernde Linie
        if (((tt * 20) | 0) % 2) gxLine(a, y, e, y, 0.5, deep ? '#bfefff' : '#ff6a5a', 0.8);
      } else if (b.ph == 'on' && deep) {
        // Blitz: gezackte Linie, die zehnmal pro Sekunde neu springt
        drawZigzag(a, y, e, y, 7, '#8fe8ff');
      } else if (b.ph == 'on') {
        gxLine(a, y, e, y, 3, '#ff3b30', 0.9);
        gxLine(a, y, e, y, 1, '#ffffff', 1);
        gxGlowLine(a, y, e, y, 6, '#ff3b30', 0.6);
      }
    }
    return;
  }
  if (b.k == 'gate') return drawGate(b); // js/terrain.js
  if (b.k == 'block' || b.k == 'door') {
    const w = b.w / 2,
      h = b.h / 2;
    if (kerbOn()) return kerbBlock(x, y, w, h); // Station Kerberos: gezahnte Panzerträger (js/kerbart.js)
    gxRect(x - w / 2 + 3, y - h / 2 + 4, w, h, '#000000', 0.4); // Schatten
    gxRect(x - w / 2, y - h / 2, w, h, '#252d3a');
    gxRect(x - w / 2, y - h / 2, w, 1, '#62718a');
    gxRect(x - w / 2, y + h / 2 - 1, w, 1, '#141921');
    // Warnstreifen und Nieten
    for (let i = 2; i < w - 4; i += 6) gxRect(x - w / 2 + i, y - 1, 3, 2, '#b38a18');
    gxRect(x - w / 2 + 2, y - h / 2 + 2, 1, 1, '#9aaac0');
    gxRect(x + w / 2 - 3, y - h / 2 + 2, 1, 1, '#9aaac0');
    return;
  }
  // Große Felsen (ab Radius 36) haben eigene, feinere Sprites (js/terrain.js)
  const rk = ROCK_KEY[b.th] || 'B',
    s = b.k == 'crate' ? nestSpr('crate' + b.th) : SP[(b.r >= 36 ? 'rockXL' : 'rock') + rk], // Wucherung: js/nestart.js
    d = (b.r / 2) * 2.1;
  gxImg(s.sh, x - d / 2 + 3, y - d / 2 + 4, { w: d, h: d });
  gxImg(s.img, x - d / 2, y - d / 2, { w: d, h: d });
  if (b.flash > 0) gxImg(s.wh, x - d / 2, y - d / 2, { w: d, h: d, a: 0.65 });
  if (b.k == 'crate') gxGlow(x, y, 10, CRATE_COL[b.th] || '#c6ff5e', 0.25);
  else if (b.th == 'hive' && nestOn()) nestRockFx(b, x, y, d); // Kern-Klumpen: Pusteln, Schleim, Auge (js/nestart.js)
}

/** Ranke: Wurzel an der Wand, Vorwarnung als Leuchten, ausgewachsen als pulsierender Strang. */
function drawVine(e) {
  const x = lx(e.x),
    y = lx(e.y),
    dir = e.side ? -1 : 1;
  if (e.warn && ((tt * 10) | 0) % 2) gxGlowLine(x, y, x + dir * 40, y, 4, '#ff3b6b', 0.5);
  // Im Brutnest/Kern als dicker, dorniger Strang mit Eiterknolle (js/nestart.js)
  if (e.len > 4 && nestOn()) return nestVine(x, y, dir, e.len / 2);
  if (e.len > 4) {
    const L = e.len / 2;
    for (let i = 0; i < L; i += 1) {
      const wy = y + Math.sin(i * 0.4 + tt * 6) * 1.2;
      gxRect(snap(x + dir * i), snap(wy - 1), 1, 2.5, i % 7 < 2 ? '#e29a9f' : '#83304a');
    }
    gxGlow(x + dir * L, y, 6, '#ff3b6b', 0.5);
  }
}

/** Zeichnet einen Gegner der neuen Arten (aus drawEnemy). Gibt false zurück, wenn die Art unbekannt ist. */
function drawSectorEnemy(e) {
  const fl = e.flash > 0,
    S = nestSpr('en_' + e.k), // im Brutnest/Kern die eklige Variante (js/nestart.js), sonst die übliche
    x = lx(e.x),
    y = lx(e.y);
  switch (e.k) {
    case 'vine':
      // Wurzel als Knoten an der Wand (im Brutnest/Kern als eitrige Warze, js/nestart.js)
      if (nestOn()) return nestVineRoot(x, y, fl), true;
      gxCircle(x, y, 6, '#521a2b');
      gxCircle(x, y, 3, fl ? '#ffffff' : '#b85a6f');
      return true;
    case 'brood': {
      const k = clamp(e.t / 6, 0, 1);
      gxGlow(x, y, 10 + k * 8, k > 0.7 ? '#ff3b30' : '#b85a6f', 0.3 + k * 0.4 * (0.5 + 0.5 * Math.sin(tt * (4 + k * 16))));
      spr(S, e.x, e.y, { fl, flip: e.side == 1 });
      nestFx(e, x, y);
      return true;
    }
    case 'spitter':
      if (e.tel > 0) gxGlow(x, y + 4, 14, '#9cff6a', 0.7);
      spr(S, e.x, e.y, { sh: 6, fl });
      nestFx(e, x, y);
      return true;
    case 'beetle':
      if (e.st == 1 && ((tt * 16) | 0) % 2) gxGlow(x, y + 6, 10, '#ffd25e', 0.6);
      spr(e.st == 3 ? nestSpr('en_beetleBelly') : S, e.x, e.y, { sh: 6, fl });
      nestFx(e, x, y);
      return true;
    case 'ray':
      // Kopf zeigt in Flugrichtung (Sprite schaut nach rechts), blaue Leuchtstreifen am Rücken
      spr(S, e.x, e.y, { sh: 6, fl, flip: e.dir < 0 });
      gxGlow(x, y, 8, '#7ff0e0', 0.25);
      abyssFx(e, x, y); // Leuchtköder am Schwanz (js/abyssart.js)
      return true;
    case 'bloat': {
      // Gasblase: der orange Kern glüht im eigenen Takt, umso heller, je näher ein Pilot ist (Warnung)
      const p = target(e.x, e.y),
        near = clamp(1 - Math.hypot(p.x - e.x, p.y - e.y) / (GAS_R * 2), 0, 1);
      gxGlow(x, y, 12 + near * 8, '#ffb46a', 0.3 + 0.2 * Math.sin(tt * 4 + e.t) + near * 0.3);
      abyssFx(e, x, y); // Nesselfäden unter der Blase (js/abyssart.js)
      spr(S, e.x, e.y + Math.sin(e.t * 2) * 2, { sh: 8, fl });
      return true;
    }
    case 'arc': {
      // Lichtbogen zur Partnerin: aus (nichts), Vorwarnung (dünn, flackernd), an (gezackter Blitz)
      const mate = arcMate(e);
      if (mate && !e.j) {
        const ph = arcPhase(e),
          mx = lx(mate.x),
          my = lx(mate.y);
        if (ph == 'warn' && ((tt * 20) | 0) % 2) gxLine(x, y, mx, my, 0.5, '#bfefff', 0.7);
        if (ph == 'on') drawZigzag(x, y, mx, my, 6, '#8fe8ff');
      }
      gxGlow(x, y, 9, '#8fe8ff', 0.5 + 0.2 * Math.sin(tt * 6 + e.j * 3));
      spr(S, e.x, e.y + Math.sin(e.t * 3 + e.j) * 1.5, { sh: 6, fl });
      return true;
    }
    case 'squid':
      if (e.tel > 0) gxGlow(x, y + 6, 14, '#8461b0', 0.8);
      spr(S, e.x, e.y, { sh: 6, fl });
      abyssFx(e, x, y); // blinkende Armspitzen (js/abyssart.js)
      return true;
    case 'manta':
      // Offen nur nach einem Blitz (js/coop.js): leuchtender Bauch; sonst dunkler Rücken, die Funkenhülle zeichnet coopDrawManta
      if (coopMantaOpen(e)) gxGlow(x, y + 4, 30, '#7ff0e0', 0.6);
      spr(coopMantaOpen(e) ? SP.en_mantaOpen : S, e.x, e.y, { sh: 10, fl });
      // Knisternde Entladungen an den Schwingenspitzen (feste Pixel, auch bei "Klassisch" sichtbar)
      if (((tt * 9 + e.x * 0.01) | 0) % 3 == 0)
        for (const s of [-1, 1]) {
          const wx = x + s * 32,
            wy = y + 2;
          gxLine(wx, wy, wx + s * R(2, 7), wy + R(-6, 6), 1, '#bffcff', 0.8);
          gxGlow(wx, wy, 6, '#7ff0e0', 0.5);
        }
      return true;
    case 'turret': {
      spr(S, e.x, e.y, { fl });
      hulkFx(e, x, y); // Funken aus dem rostigen Kasten nur im Schiffsfriedhof (js/hulkart.js)
      const bx = x + Math.cos(e.ang) * 8,
        by = y + Math.sin(e.ang) * 8;
      gxLine(x, y, bx, by, 2, '#9aaac0');
      if (e.aim > 0) gxLine(bx, by, x + Math.cos(e.ang) * 400, y + Math.sin(e.ang) * 400, 0.5, '#ff3b30', 0.5 + 0.5 * Math.sin(tt * 30));
      gxGlow(x, y, 5, '#ff3b30', e.aim > 0 ? 0.8 : 0.3);
      return true;
    }
    case 'mine': {
      spr(S, e.x, e.y, { fl });
      const blink = ((tt * (2 + e.t * 3)) | 0) % 2;
      if (blink) gxGlow(x, y, 7, '#ff3b30', 0.8);
      return true;
    }
    case 'adrone': {
      spr(S, e.x, e.y, { sh: 6, fl });
      // Triebwerk hinten (gegen die Blickrichtung), leuchtet beim Seitenwechsel hell
      const rx = x - Math.cos(e.face || 0) * 7,
        ry = y - Math.sin(e.face || 0) * 7;
      gxCircle(rx, ry, 2, e.open > 0 ? '#ffffff' : '#ff9a3a');
      gxGlow(rx, ry, e.open > 0 ? 12 : 6, '#ff9a3a', e.open > 0 ? 0.9 : 0.4);
      gxRect(snap(x + Math.cos(e.face || 0) * 6), snap(y + Math.sin(e.face || 0) * 6), 1, 1, '#ff3b30');
      kerbFx(e, x, y); // Linsentrio der Panzerdrohne (js/kerbart.js)
      return true;
    }
    case 'shieldm':
      for (const [lx2, ly2] of e.links || []) gxLine(x, y, lx(lx2), lx(ly2), 0.5, '#7fd8ff', 0.5 + 0.3 * Math.sin(tt * 8));
      spr(S, e.x, e.y, { sh: 6, fl });
      gxGlow(x, y - 2, 10, '#7fd8ff', 0.5);
      return true;
    case 'host':
      // Im Kern krabbelt der Wirt auf Beinchen und saugt mit einem Rüssel (js/nestart.js)
      if (nestOn()) nestUnder(e, x, y);
      else if (e.tw) gxLine(x, y, lx(e.tw[0]), lx(e.tw[1]), 0.5, '#9cff6a', 0.5);
      spr(S, e.x, e.y, { sh: 4, fl });
      nestFx(e, x, y);
      return true;
    case 'hybrid': {
      spr(S, e.x, e.y, { fl, flip: e.side == 1 });
      if (e.tis > 0) {
        const dir = e.side ? -1 : 1,
          tx = x + dir * 7;
        if (nestOn()) nestHiveTissue(x, y, tx, dir);
        else {
          gxCircle(tx, y, 4 + Math.sin(tt * 5) * 0.7, '#b85a6f');
          gxGlow(tx, y, 8, '#ff3b6b', 0.4);
        }
      }
      return true;
    }
    case 'parasite':
      if (e.st == 1) gxGlow(x, y, 9, '#cdb8ff', 0.8);
      nestUnder(e, x, y);
      spr(S, e.x, e.y, { fl });
      return true;
    case 'nerve':
      gxGlow(x, y, 16, '#cdb8ff', 0.5 + 0.3 * Math.sin(tt * 4));
      nestFx(e, x, y); // Nervenbahnen zu den Wachzellen unter dem Knoten
      spr(S, e.x, e.y, { fl });
      return true;
    case 'mother':
      if (e.open > 0) gxGlow(x, y + 10, 22, '#ff3b30', 0.7);
      spr(e.open > 0 ? SP.en_motherOpen : S, e.x, e.y, { sh: 8, fl });
      return true;
    case 'train': {
      // Lok (j 0) und Schlusswagen (j 3) mit Rammpflug nach außen, der Schlusswagen gespiegelt
      const end = e.j == 0 || e.j == 3;
      spr(end ? nestSpr('en_trainEnd') : S, e.x, e.y, { sh: 6, flip: e.j == 3 }); // Kerberos: Variante Z (js/kerbart.js)
      gxGlow(x, y - 2, 7, '#ffb02e', 0.3);
      return true;
    }
    case 'coupling':
      gxRect(x - 6, y - 1, 12, 2, '#3d4859');
      gxCircle(x, y, 4, fl ? '#ffffff' : '#ffb02e');
      gxGlow(x, y, 9, '#ffb02e', 0.6 + 0.3 * Math.sin(tt * 6));
      return true;
    case 'maw':
      if (e.ph == 'suck') {
        // Sog sichtbar machen: Ringe ziehen sich zum Maul zusammen
        for (let j = 0; j < 3; j++) {
          const r = 60 - ((tt * 50 + j * 20) % 60);
          gxRing(x, y + 6, r, r * 0.6, '#9cff6a', 0.4);
        }
        gxGlow(x, y + 6, 18, '#9cff6a', 0.6);
      }
      spr(e.ph == 'suck' ? SP.en_mawOpen : S, e.x, e.y, { sh: 8, fl });
      return true;
  }
  if (secExt('draw', e)) return true; // weitere Sektoren
  if (S) {
    spr(S, e.x, e.y, { sh: 5, fl });
    nestFx(e, x, y); // z. B. Schleim der Hülle im Kern
    kerbFx(e, x, y); // Kühlschlitze des Minenlegers in der Station Kerberos (js/kerbart.js)
    return true;
  }
  return false;
}

/** Über allem: rotes Alarmlicht, Sturm (Windstreifen, Blitze) und Tintenwolken. */
function drawSectorAbove() {
  if (!G.ob) return; // Gast vor dem ersten Schnappschuss
  if (G.ev && G.ev.k == 'alarm') gxRect(0, 0, LW, LH, '#ff1a1a', 0.08 + 0.06 * Math.sin(tt * 6));
  if (G.ev && G.ev.k == 'storm') drawStorm(G.ev);
  drawInk();
  secAll('above'); // weitere Sektoren
}

/**
 * Gezackte Linie (Blitz) von (x0, y0) nach (x1, y1) in Spielpixeln, Ausschlag amp quer zur Richtung.
 * Die Zacken springen zehnmal pro Sekunde neu (hash statt Zufall, damit Gastgeber und Gast gleich flackern).
 */
function drawZigzag(x0, y0, x1, y1, amp, col) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7)),
    nx = -(y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1),
    ny = (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1),
    seed = (tt * 10) | 0;
  let px = x0,
    py = y0;
  for (let k = 1; k <= n; k++) {
    const t = k / n,
      off = k == n ? 0 : (hash(k + Math.round(x0 * 3), seed) - 0.5) * amp,
      qx = x0 + (x1 - x0) * t + nx * off,
      qy = y0 + (y1 - y0) * t + ny * off;
    gxLine(px, py, qx, qy, 2, col, 0.9);
    gxLine(px, py, qx, qy, 0.5, '#ffffff', 1);
    px = qx;
    py = qy;
  }
  gxGlowLine(x0, y0, x1, y1, 10, col, 0.5);
}

/**
 * Ein Blitzeinschlag (Sturmfront, Leviathan): erst flackernde, gestrichelte Warnlinie mit Zielring am Boden,
 * dann ein heller Blitz von top bis zum unteren Rand, kurz mit hellem Schleier über dem Bild.
 */
function drawBolt(b, top = 0) {
  const x = lx(b.x),
    y0 = lx(top);
  if (b.t < BOLT_WARN) {
    if (((tt * 14) | 0) % 2) for (let y = y0; y < LH; y += 6) gxRect(snap(x), y, 0.5, 3, '#bfefff', 0.7);
    gxRing(x, LH - 20, 9, 4, '#bfefff', 0.4 + (b.t / BOLT_WARN) * 0.5);
    return;
  }
  if (b.t > BOLT_WARN + BOLT_HIT) return;
  drawZigzag(x, y0, x, LH, 10, '#bfefff');
  gxGlow(x, LH - 16, 26, '#ffffff', 0.6);
  gxRect(0, 0, LW, LH, '#cfe8ff', 0.06);
}

/** Sturmfront: helle Windstreifen in Böenrichtung (bei der Vorwarnung nur wenige, dünne), dazu die Blitze. */
function drawStorm(ev) {
  const dir = ev.gust || ev.gw;
  if (dir) {
    const n = ev.gust ? 26 : 8;
    for (let i = 0; i < n; i++) {
      // Jeder Streifen hat eine feste Höhe und läuft mit eigener Geschwindigkeit durchs Bild
      const sp = 140 + hash(i, 5) * 160,
        y = hash(i, 9) * LH,
        len = ev.gust ? 14 + hash(i, 7) * 22 : 8,
        x = ((tt * sp + hash(i, 3) * LW) % (LW + 60)) - 30,
        xx = dir > 0 ? x : LW - x;
      gxLine(xx, y, xx - dir * len, y, 0.5, '#d8e6ff', ev.gust ? 0.35 : 0.2);
    }
  }
  for (const b of ev.bolts) drawBolt(b);
}

/**
 * Tintenwolken: fliegende Blase im Bogen, am Ziel eine dunkle, geditherte Wolke, die Kugeln und Schiffe darunter
 * fast verdeckt. Sie wächst kurz auf und löst sich am Ende auf.
 */
function drawInk() {
  for (const k of G.ink) {
    if (!k.cloud) {
      const q = k.t / k.T,
        x = k.x0 + (k.tx - k.x0) * q,
        y = k.y0 + (k.ty - k.y0) * q - Math.sin(q * Math.PI) * 70;
      gxCircle(lx(x), lx(y), 3, '#1a1030');
      gxRing(lx(k.tx), lx(k.ty), INK_R / 2, INK_R / 2, '#8461b0', 0.35);
      continue;
    }
    const grow = Math.min(1, k.t * 3),
      fade = Math.min(1, (INK_LIFE - k.t) / 1.2),
      r = (INK_R / 2) * (0.6 + 0.4 * grow),
      x = lx(k.x),
      y = lx(k.y);
    // Mehrere versetzte Kreise ergeben eine wolkige Form; außen heller und durchsichtiger
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * TAU + k.x,
        rr = r * (0.55 + 0.15 * Math.sin(tt * 1.5 + j));
      gxCircle(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.35, rr, '#1d1030', 0.55 * fade);
    }
    gxCircle(x, y, r * 0.7, '#0c0714', 0.75 * fade);
    gxGlow(x, y, r * 1.2, '#55367d', 0.25 * fade);
    // Rand: violett schimmernder Saum mit wandernden Leuchtpunkten, damit die Wolke vor dem dunklen Abyss
    // lesbar bleibt (auch bei "Klassisch", feste Pixel)
    gxRing(x, y, r * 0.8, r * 0.62, '#8461b0', 0.45 * fade);
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * TAU + tt * 0.6 + k.x;
      gxRect(snap(x + Math.cos(a) * r * 0.8), snap(y + Math.sin(a) * r * 0.62), 1, 1, '#bda2e0', 0.7 * fade);
    }
  }
  // Schiffe, an denen Tinte klebt: dunkler Fleck und Tropfen, die nach unten abreißen
  for (const p of G.players) {
    if (!(p.ink > 0) || !alive(p)) continue;
    const x = lx(p.x),
      y = lx(p.y);
    gxCircle(x, y, 7, '#0c0714', 0.45);
    for (let j = 0; j < 3; j++) {
      const ph = (tt * 1.6 + j * 0.37) % 1;
      gxCircle(x - 4 + j * 4, y + 4 + ph * 8, 1, '#1d1030', 0.9 * (1 - ph));
    }
  }
}

/** Text-Ebene: schmaler Lebensbalken des Mini-Bosses oben im Spielfeld (ohne Schrift, wie bei den Bossen). */
function drawSectorHUD() {
  const list = G.en.filter(e => e.mini && !e.dead);
  if (!list.length) return;
  const hp = list.reduce((a, e) => a + Math.max(0, e.hp), 0),
    max = list.reduce((a, e) => a + (e.max || e.hp), 0);
  ctx.fillStyle = '#04060acc';
  ctx.fillRect(W / 2 - 124, 12, 248, 10);
  ctx.fillStyle = '#ff3b6b';
  ctx.fillRect(W / 2 - 120, 15, 240 * clamp(hp / max, 0, 1), 4);
}

/* ---------- Sprites der neuen Gegner und Hindernisse (in assets/manifest.js als austauschbare PNGs) ---------- */

/** Abgerundetes Rechteck als Höhenform (wie box in js/sprites.js). */
const secBox = (u, v, rx, ry, hh) => {
  const q = 1 - Math.abs(u / rx) ** 4 - Math.abs(v / ry) ** 4;
  return q > 0 ? Math.min(1, q * 3) * hh : 0;
};

/**
 * Schwebefels des Tiefenschlunds (ab v0.5.16, passend zum Leitrochen): fast schwarzes, poröses Gestein mit
 * einem Flecken Waben-Elektroorgan, dessen einzelne Zellen türkis glimmen, einer Reihe Photophoren am Rand
 * und ein paar dünnen Nadelzähnen, die kaum über die runde Form hinausstehen (die Trefferzone ist ein Kreis).
 * hh = Höhe der Kuppel, seed = Lage des Organs. Gilt für rockD (24 px) und rockXLD (48 px, js/terrain.js).
 */
function deepRock(u, v, hh, seed) {
  const r = Math.hypot(u / 0.96, v / 0.92),
    h = ell(u, v, 0, 0, 0.96, 0.92, hh) * (0.72 + 0.45 * vnoise(u * 5 + seed, v * 5));
  // Nadelzähne: sechs dünne Spitzen vom Rand nach außen
  let needle = 0;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + seed * 0.7,
      cs = Math.cos(a),
      sn = Math.sin(a);
    needle = Math.max(needle, sprSpike(u, v, cs * 0.78, sn * 0.74, cs * 0.99, sn * 0.98, 0.07, hh * 0.5));
  }
  if (!h) return needle ? Pt(needle, RAMP.bone, { t: 1 }) : null;
  // Waben-Organ auf der Oberseite: Rand der Zellen dunkel, einige Zellen geladen
  const organ = vnoise(u * 2.2 + seed, v * 2.2 + 3);
  if (organ > 0.56 && r < 0.8) {
    const comb = deepComb((u + 1) * 7, (v + 1) * 7);
    if (comb.wall) return Pt(h, RAMP.abyss, { t: -3 });
    if (hash(comb.id, seed) > 0.7) return { h: h + 0.3, c: comb.d < 0.2 ? '#e6fbff' : '#7fe6d2' };
    return Pt(h + 0.3, RAMP.teal, { t: 0 });
  }
  // Photophoren: Reihe kleiner Lichter auf einem Bogen kurz vor dem Rand
  const ang = Math.atan2(v, u);
  if (Math.abs(r - 0.74) < 0.04 && ang > 0.5 && ang < 2.2 && ((ang / TAU) * 18) % 1 < 0.3) return { h: h + 0.5, c: '#7fe6d2' };
  // Poren im Gestein
  if (vnoise(u * 9 + seed, v * 9 + 7) > 0.8) return Pt(h, RAMP.abyss, { t: -2 });
  return Pt(h, RAMP.abyss, { t: -1 });
}

/** Erzeugt alle Sprites dieser Datei (beim Laden, bevor assets.js die Dateien darüberlegt). */
function buildSectorSprites() {
  const vein = (u, v) => Math.abs(Math.sin(u * 9 + v * 4)) < 0.12;
  // Brutnest
  SP.en_brood = mkSpr(14, 16, (u, v) =>
    Pt(ell(u, v, 0, 0.05, 0.9, 0.95, 6), vein(u, v) ? RAMP.red : RAMP.flesh, { t: v > 0.5 ? -1 : 0 })
  );
  SP.en_larva = mkSpr(7, 7, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.8, 3), RAMP.flesh, { t: 1 }));
  SP.en_spitter = mkSpr(16, 14, (u, v) => {
    if (ell(u, v, 0, 0.45, 0.35, 0.25, 1)) return { h: 1, c: '#1d3a2a' };
    return Un(Pt(ell(u, v, 0, -0.05, 0.95, 0.85, 6), RAMP.chitin), Pt(ell(u, v, 0, -0.35, 0.4, 0.3, 8), RAMP.flesh));
  });
  SP.en_beetle = mkSpr(18, 20, (u, v) => {
    // Panzer nach unten gerichtet, Mandibeln vorn (unten)
    if (Math.abs(u) > 0.15 && Math.abs(u) < 0.45 && v > 0.65) return Pt(3, RAMP.bone);
    return Pt(ell(u, v, 0, -0.05, 0.85, 0.78, 7), Math.abs(u) < 0.06 ? RAMP.bone : RAMP.chitin, { t: v > 0.3 ? 1 : 0 });
  });
  SP.en_beetleBelly = mkSpr(18, 20, (u, v) =>
    Pt(ell(u, v, 0, 0, 0.8, 0.75, 4), Math.floor((v + 1) * 4) % 2 ? RAMP.flesh : RAMP.bone, { t: 1 })
  );
  // Tiefenschlund: Wesen aus den Wolken eines Gasriesen, violett mit türkisen Leuchtorganen
  // Sturmrochen von oben, Kopf nach rechts (Flugrichtung), Schwanz als dünne Linie nach links
  SP.en_ray = mkSpr(18, 12, (u, v) => {
    if (Math.hypot(u - 0.55, Math.abs(v) - 0.22) < 0.09) return { h: 4, c: '#7ff0e0' };
    if (u < -0.45 && Math.abs(v) < 0.07) return Pt(1.5, RAMP.storm);
    const d = Math.abs(v) / 0.98 + ((u - 0.12) / 0.8) ** 2;
    if (d >= 1) return null;
    return Pt((1 - d) * 5 + 1, Math.abs(v) < 0.12 ? RAMP.teal : RAMP.storm, { t: Math.abs(v) > 0.6 ? -1 : 0 });
  });
  // Gasblase: durchscheinende Hülle mit Adern, darin ein glühender Gaskern
  SP.en_bloat = mkSpr(16, 16, (u, v) => {
    const r = Math.hypot(u, v);
    if (r < 0.32) return { h: 7, c: r < 0.15 ? '#fff0c8' : '#ffb46a' };
    if (r < 0.42) return { h: 6, c: '#b3401a' };
    return Pt(ell(u, v, 0, 0, 0.95, 0.95, 7), RAMP.storm, { t: Math.abs(Math.sin(Math.atan2(v, u) * 5)) < 0.15 ? 1 : 0 });
  });
  // Funkenqualle: kleine Glocke mit hellem Kern und kurzen Fäden
  SP.en_arc = mkSpr(11, 11, (u, v) => {
    if (Math.hypot(u, v + 0.1) < 0.25) return { h: 5, c: '#e6fbff' };
    if (v > 0.35) return Math.abs(Math.sin(u * 9)) < 0.3 ? Pt(1.5, RAMP.teal) : null;
    return Pt(ell(u, v, 0, 0.35, 0.95, 1.2, 5), RAMP.teal);
  });
  // Tintenfisch: Mantel oben, gelbe Augen, Fangarme nach unten
  SP.en_squid = mkSpr(14, 18, (u, v) => {
    if (Math.hypot(Math.abs(u) - 0.35, v - 0.15) < 0.12) return { h: 6, c: '#ffe14a' };
    if (v > 0.35) return Math.abs(Math.sin(u * 7 + v * 2)) < 0.35 && Math.abs(u) < 0.8 ? Pt(2.5 - v, RAMP.storm, { t: 1 }) : null;
    return Pt(ell(u, v, 0, -0.15, 0.85, 0.85, 7), RAMP.storm, { t: Math.abs(Math.sin(u * 10)) < 0.2 ? -1 : 0 });
  });
  // Kerberos
  SP.en_turret = mkSpr(14, 14, (u, v) => Pt(secBox(u, v, 0.9, 0.9, 4), Math.hypot(u, v) < 0.4 ? RAMP.steel : RAMP.metal));
  SP.en_miner = mkSpr(20, 12, (u, v) =>
    Pt(secBox(u, v, 0.95, 0.8, 5), Math.abs(v) < 0.2 ? RAMP.hazard : RAMP.metal, { t: Math.abs(v) < 0.2 && Math.floor((u + 1) * 5) % 2 ? -2 : 0 })
  );
  SP.en_mine = mkSpr(8, 8, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 3), RAMP.metal));
  SP.en_adrone = mkSpr(16, 16, (u, v) => Un(Pt(ell(u, v, 0, 0, 0.92, 0.92, 4), RAMP.steel), Pt(ell(u, v, 0, 0, 0.45, 0.45, 7), RAMP.metal)));
  SP.en_shieldm = mkSpr(16, 16, (u, v) =>
    Un(Pt(secBox(u, v, 0.9, 0.7, 4), RAMP.metal), Pt(ell(u, v, 0, -0.2, 0.5, 0.45, 7), RAMP.glass1))
  );
  // Befallener Kern
  SP.en_host = mkSpr(14, 12, (u, v) =>
    Pt(ell(u, v, 0, 0, 0.95, 0.8, 4), Math.abs(Math.sin(u * 12)) < 0.25 ? RAMP.flesh : RAMP.purple)
  );
  SP.en_husk = mkSpr(12, 12, (u, v) =>
    Pt(secBox(u, v, 0.85, 0.85, 4), vein(u, v) ? RAMP.flesh : RAMP.rust, { t: -1 })
  );
  SP.en_hybrid = mkSpr(14, 14, (u, v) => Pt(secBox(u, v, 0.85, 0.9, 5), u < 0 ? RAMP.rust : RAMP.metal));
  SP.en_parasite = mkSpr(9, 9, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.75, 3), RAMP.purple, { t: 1 }));
  SP.en_nerve = mkSpr(14, 14, (u, v) => {
    if (Math.hypot(u, v) < 0.3) return { h: 6, c: '#fff4c8' };
    return Pt(ell(u, v, 0, 0, 0.9, 0.9, 5), RAMP.purple);
  });
  SP.en_cell = mkSpr(8, 8, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 3), RAMP.flesh));
  // Mini-Bosse
  // Brutmutter: fleischiger Leib unter einem Kranz aus Chitinplatten, drei Augen, Maul unten (offen: glühender Schlund)
  const motherBody = (u, v, open) => {
    if (open && ell(u, v, 0, 0.42, 0.38, 0.26, 1)) return { h: 1, c: v > 0.48 ? '#ff6a3a' : '#2a0505' };
    // Augentrauben: fünf kleine Augen ungleichmäßig verteilt (wirkt fremdartig, nicht wie ein Gesicht)
    for (const [ex, ey, er] of [[-0.42, 0.12, 0.08], [-0.25, 0.22, 0.06], [0.38, 0.1, 0.09], [0.22, 0.24, 0.05], [0.5, 0.25, 0.05]])
      if (ell(u, v, ex, ey, er, er, 1)) return { h: 9, c: Math.hypot(u - ex, v - ey) < er * 0.4 ? '#fff4c8' : '#ff3b30' };
    // Chitinkranz: breite Platten mit Fugen über der oberen Hälfte
    const ang = Math.atan2(v + 0.2, u),
      plate = v < 0.05 && Math.cos(ang * 9) > -0.55 ? Pt(ell(u, v, 0, -0.15, 0.98, 0.82, 15) - 2, RAMP.chitin) : null;
    return Un(plate, Pt(ell(u, v, 0, 0.05, 0.92, 0.88, 11), vein(u, v) ? RAMP.red : RAMP.flesh, { t: v > 0.6 ? -1 : 0 }));
  };
  // Anbauten der Brutmutter (ab v0.4.36): vier gelenkige Chitinbeine je Seite mit roten Klauen, ein Kranz aus
  // Knochenstacheln oben und Fangfäden, die unter dem Maul herabhängen und an den Spitzen glühen
  const motherExtra = (u, v) => {
    let best = null;
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const ly = -0.42 + i * 0.27,
          leg = sprLimb(u, v, [[s * 0.55, ly], [s * 0.9, ly - 0.2], [s * 0.99, ly + 0.16 + i * 0.03]], 0.055, 5, 0.45);
        if (leg) best = Un(best, leg.t > 0.82 ? Pt(leg.h + 1, RAMP.red, { t: 1 }) : Pt(leg.h, RAMP.chitin, { t: leg.t > 0.48 && leg.t < 0.55 ? 1 : 0 }));
      }
    // Knochenkranz: fünf Stacheln, die vom Rücken nach oben und außen ragen
    for (let i = -2; i <= 2; i++) best = Un(best, Pt(sprSpike(u, v, i * 0.2, -0.62, i * 0.3, -0.99 + Math.abs(i) * 0.08, 0.07, 9), RAMP.bone));
    // Fangfäden: wellig, nach unten dünner, Spitzen glühen rot
    for (const fx of [-0.42, -0.18, 0.18, 0.42]) {
      if (v < 0.5) continue;
      const wob = fx + Math.sin(v * 11 + fx * 9) * 0.05,
        w = 0.05 * (1 - (v - 0.5) / 0.55);
      if (Math.abs(u - wob) < w) best = Un(best, v > 0.9 ? { h: 3, c: '#ff3b30' } : Pt(3, RAMP.flesh, { t: Math.abs(u - wob) < w * 0.4 ? 1 : 0 }));
    }
    return best;
  };
  const motherBig = open => sprGrow((u, v) => motherBody(u, v, open), { kx: 0.78, ky: 0.74, oy: -0.04 }, motherExtra);
  SP.en_mother = mkSpr(60, 54, motherBig(0));
  SP.en_motherOpen = mkSpr(60, 54, motherBig(1));
  // Leitrochen (ab v0.5.14 abgründiger, Phil): ein Zitterrochen aus der Tiefe, der Sturmladung sammelt. Breite
  // Schwingen mit zerfranster Hinterkante, Kopf nach unten. Rücken fast schwarz mit Knorpelstrahlen und Reihen von
  // Leuchtpunkten, ein Grat aus Knochenhöckern über dem Rückgrat, zwei Elektroorgane aus Waben (glühen beim Laden auf,
  // Zeichnen in drawMantaCharge) und ein Maul voller Nadelzähne zwischen den Kopflappen; Augenreihen wie Perlen.
  // Aufgebäumt (offen): bleicher Bauch, glühende Kiemenspalten, aufgerissenes Maul, die Organe liegen weißglühend frei.
  // Der Leib bleibt so groß wie vor v0.5.14 (64 × 32 Spielpixel); ihn deckt die Trefferkapsel (r, hx in ENEMY).
  const mantaBody = (u, v, open) => {
    const au = Math.abs(u);
    // Hinterkante (oben) zerfranst: kleine Zacken, nur am Rand der Schwingen, damit die Trefferform gleich bleibt
    const fray = v < -0.05 ? 0.06 * Math.max(0, Math.sin(au * 38 + 1)) * Math.min(1, au * 1.5) : 0;
    const wing = au / 0.98 + ((v + 0.1) / 0.75) ** 2 * (0.4 + au * 0.6) + fray;
    if (wing >= 1) {
      // Kopflappen vorn (unten) links und rechts
      if (Math.hypot(au - 0.16, v - 0.72) < 0.13) return Pt(3, RAMP.storm, { t: -1 });
      return null;
    }
    const h = (1 - wing) * 12 + 2;
    // Maul zwischen den Kopflappen: Reihe nach vorn gerichteter Nadelzähne (auch geschlossen sichtbar)
    if (v > 0.5 && au < 0.13) {
      const tooth = Math.abs(((u * 40) % 2 + 2) % 2 - 1); // 0 an jeder Zahnspitze
      if (v > 0.62 && tooth < 0.45 - (v - 0.62) * 3) return { h: h + 1, c: '#d8ecea' };
      if (v > 0.58) return Pt(h, open ? RAMP.flesh : RAMP.storm, { t: open ? 0 : -2 });
    }
    // Augen: je Seite drei blasse Perlen in einer Reihe hinter dem Maul
    for (let k = 0; k < 3; k++) if (Math.hypot(au - 0.14 - k * 0.07, v - 0.48 + k * 0.05) < 0.035) return { h: h + 1, c: k ? '#bffcff' : '#ffffff' };
    if (open) {
      // Bauch: Elektroorgane liegen weißglühend frei, Kiemenspalten als glühende Bögen, sonst bleiche Haut
      const org = Math.hypot((au - 0.32) / 0.12, (v - 0.02) / 0.26);
      if (org < 1) {
        // Waben glühen hell, die Wände dazwischen türkis
        const cx = au * 14,
          cy = v * 9 + (Math.floor(au * 14) % 2) * 0.5,
          wall = Math.min(Math.abs(cx - Math.round(cx)), Math.abs(cy - Math.round(cy)));
        return { h: h + 1, c: wall < 0.16 ? '#2a9a8c' : org < 0.5 ? '#ffffff' : '#bffcff' };
      }
      // Kiemenspalten: fünf glühende Bögen je Seite zwischen Organ und Maul
      for (let k = 0; k < 5; k++) {
        const gv = 0.42 - k * 0.075;
        if (Math.abs(v - gv - (au - 0.1) ** 2 * 1.2) < 0.02 && au > 0.1 && au < 0.22) return { h, c: '#ff6ad5' };
      }
      if (au < 0.08 && Math.abs(v - 0.15) < 0.3) return { h: h + 1, c: Math.abs(v - 0.15) < 0.1 ? '#e6fbff' : '#7ff0e0' };
      // Bleiche Haut mit fleckigen, dunkleren Stellen zum Rand hin
      const blot = hash(Math.floor(u * 18 + 40), Math.floor(v * 12 + 40)) > 0.8 && au > 0.4;
      return Pt(h, RAMP.bone, { t: blot ? -1 : au > 0.6 ? 0 : 1 });
    }
    // Rücken: Elektroorgane als dunkle Waben mit türkisem Kern in jeder Zelle
    const org = Math.hypot((au - 0.32) / 0.12, (v - 0.02) / 0.26);
    if (org < 1) {
      const cx = au * 14,
        cy = v * 9 + (Math.floor(au * 14) % 2) * 0.5, // versetzte Reihen = Waben
        wall = Math.min(Math.abs(cx - Math.round(cx)), Math.abs(cy - Math.round(cy)));
      return wall < 0.16 ? Pt(h + 1, RAMP.storm, { t: 1 }) : { h: h + 0.5, c: org < 0.55 ? '#2a9a8c' : '#15625f' };
    }
    // Grat aus Knochenhöckern über dem Rückgrat
    if (au < 0.05 && v < 0.45) return Pt(h + (Math.sin(v * 40) > 0 ? 2 : 1), RAMP.bone, { t: -1 });
    // Knorpelstrahlen: feine Rippen vom Rückgrat strahlenförmig zu den Schwingenspitzen
    const ang = Math.atan2(v - 0.25, au),
      rib = Math.abs(((ang * 9) % 1 + 1) % 1 - 0.5);
    if (rib < 0.08 && au > 0.12) {
      // Leuchtpunkte reihen sich auf den Rippen, nach außen dichter (Leuchtorgane wie bei Tiefseefischen)
      const dot = Math.abs(((Math.hypot(au, v - 0.25) * 22) % 1) - 0.5) < 0.16 && au > 0.42;
      return dot ? { h: h + 0.5, c: '#7ff0e0' } : Pt(h + 0.5, RAMP.storm, { t: 0 });
    }
    // Haut: fast schwarz, zur Mitte hin ein Schimmer Türkis
    return Pt(h, au < 0.18 ? RAMP.teal : RAMP.storm, { t: au > 0.55 ? -2 : -1 });
  };
  // Anbauten (Bild 92 × 64 statt 76 × 52, Leib gleich groß): langer, gegliederter Stachelschwanz nach hinten (oben)
  // mit Widerhaken und gegabelter, glühender Spitze, Peitschenfäden von den Schwingenspitzen mit Leuchtködern,
  // Hakendornen an der Vorderkante und gekrümmte Kopfhörner wie Elektroden (zwischen ihnen knistert es, drawMantaCharge).
  const mantaExtra = (u, v) => {
    let best = null;
    // Schwanz: geschwungen, nach hinten dünner, mit Gliederringen
    const tail = sprLimb(u, v, [[0, -0.12], [0.04, -0.45], [-0.03, -0.7], [0.01, -0.86]], 0.07, 5, 0.35);
    if (tail) best = Pt(tail.h, Math.sin(tail.t * 40) > 0.6 ? RAMP.bone : RAMP.storm, { t: tail.t > 0.5 ? 0 : -1 });
    for (let i = 0; i < 4; i++) {
      const ty = -0.36 - i * 0.12;
      for (const s of [-1, 1]) best = Un(best, Pt(sprSpike(u, v, 0, ty, s * 0.13, ty + 0.1, 0.045, 6), RAMP.bone));
    }
    // Gegabelte Giftspitze
    for (const s of [-1, 1]) {
      const sting = sprSpike(u, v, 0, -0.84, s * 0.06, -0.99, 0.05, 5);
      if (sting) best = Un(best, { h: sting + 1, c: '#7ff0e0' });
    }
    for (const s of [-1, 1]) {
      // Peitschenfäden von den Schwingenspitzen nach hinten, an der Spitze ein kleiner Leuchtköder
      const whip = sprLimb(u, v, [[s * 0.66, 0.08], [s * 0.8, -0.04], [s * 0.86, -0.24], [s * 0.94, -0.36], [s * 0.96, -0.56]], 0.018, 3, 0.5);
      if (whip) best = Un(best, Pt(whip.h, RAMP.storm, { t: whip.t > 0.5 ? 1 : 0 }));
      if (Math.hypot(u - s * 0.96, v + 0.58) < 0.03) best = Un(best, { h: 4, c: '#bffcff' });
      // Hakendornen an der Vorderkante, nach hinten gebogen
      best = Un(best, Pt(sprSpike(u, v, s * 0.66, 0.12, s * 0.82, -0.08, 0.05, 5), RAMP.storm, { t: 1 }));
      best = Un(best, Pt(sprSpike(u, v, s * 0.52, 0.2, s * 0.62, -0.02, 0.045, 4), RAMP.storm, { t: 1 }));
      best = Un(best, Pt(sprSpike(u, v, s * 0.38, 0.28, s * 0.44, 0.1, 0.04, 4), RAMP.bone, { t: 0 }));
      // Kopfhörner: nach vorn und zur Mitte gekrümmt (Elektroden), Spitzen glühen
      const horn = sprLimb(u, v, [[s * 0.14, 0.52], [s * 0.22, 0.72], [s * 0.2, 0.88], [s * 0.1, 0.96]], 0.05, 6, 0.3);
      if (horn) best = Un(best, horn.t > 0.8 ? { h: horn.h + 1, c: '#7ff0e0' } : Pt(horn.h, RAMP.storm, { t: horn.t > 0.4 ? 1 : 0 }));
    }
    return best;
  };
  // Leib wie bisher 64 × 32 Spielpixel, 5 Pixel unter der Bildmitte (kx = 64/92, ky = 32/64, oy = 5/32)
  const mantaBig = open => sprGrow((u, v) => mantaBody(u, v, open), { kx: 64 / 92, ky: 0.5, oy: 5 / 32 }, mantaExtra);
  SP.en_manta = mkSpr(92, 64, mantaBig(0));
  SP.en_mantaOpen = mkSpr(92, 64, mantaBig(1));
  // Panzerzug (ab v0.4.36 größer): Panzerwagen mit Geschützkuppel, Kettenschürzen oben und unten, Warnstreifen.
  // Die beiden Endwagen (Lok und Schlusswagen) tragen dazu einen Rammpflug nach außen (rechts; der Schlusswagen
  // wird gespiegelt gezeichnet) und eine schwere Doppelkanone.
  const trainCar = end => (u, v) => {
    // Rammpflug: Keil nach rechts mit Warnstreifen
    if (end && u > 0.62) {
      const half = 0.85 * (1 - (u - 0.62) / 0.38);
      if (Math.abs(v) > half) return null;
      return Pt(4 + 4 * (1 - Math.abs(v) / (half + 0.01)), Math.floor((u * 3 + v) * 5) % 2 ? RAMP.hazard : RAMP.steel, { t: 1 });
    }
    const bx = end ? u + 0.18 : u, // Wagenkasten beim Endwagen nach links gerückt
      rx = end ? 0.8 : 0.95;
    // Kettenschürzen oben und unten: dunkle Glieder
    if (Math.abs(v) > 0.72 && Math.abs(bx) < rx * 0.96) return Pt(4, RAMP.metal, { t: Math.floor((u + 1) * 14) % 2 ? -1 : 0 });
    // Geschützkuppel mit Rohr(en) nach vorn (unten)
    const dome = ell(bx, v, 0, -0.05, 0.34, 0.5, 9);
    for (const gx of end ? [-0.07, 0.07] : [0]) if (Math.abs(bx - gx) < 0.045 && v > 0 && v < 0.75) return Pt(10, RAMP.steel, { t: 1 });
    if (dome) return Math.hypot(bx * 2.4, v + 0.15) < 0.16 ? { h: dome + 1, c: '#ffb02e' } : Pt(dome + 6, RAMP.steel);
    // Wagenkasten: Bernstein-Schlitze, Warnstreifen an den Enden, Nieten
    if (Math.abs(v - 0.1) < 0.1 && Math.abs(bx) > 0.42 && Math.abs(bx) < rx * 0.85 && Math.floor((u + 1) * 7) % 2) return { h: 6, c: '#ffb02e' };
    const box = secBox(bx, v * 1.1, rx, 0.78, 6);
    if (!box) return null;
    const stripe = Math.abs(bx) > rx * 0.86 && Math.floor((v + 1) * 6) % 2,
      rivet = Math.abs(Math.abs(v) - 0.55) < 0.06 && Math.floor((u + 1) * 8) % 2 && Math.abs(((u + 1) * 8) % 1 - 0.5) < 0.2;
    return Pt(box + (rivet ? 1 : 0), stripe ? RAMP.hazard : Math.abs(v) > 0.5 ? RAMP.steel : RAMP.metal, { t: rivet ? 2 : 0 });
  };
  SP.en_train = mkSpr(34, 26, trainCar(0));
  SP.en_trainEnd = mkSpr(36, 26, trainCar(1));
  // Säurespeier: violetter Schlauchleib mit Rostplatten, Zahnkranz um das Maul (offen: grüne Säure)
  const mawBody = (u, v, open) => {
    const mr = open ? 0.42 : 0.2,
      md = Math.hypot(u / mr, (v - 0.25) / (mr * 0.8));
    if (md < 1) return { h: 1, c: open ? (v > 0.3 ? '#9cff6a' : '#0c1a06') : '#1a0a1e' };
    if (md < 1.35 && Math.cos(Math.atan2(v - 0.25, u) * 10) > 0.3) return Pt(6, RAMP.bone);
    const plates = Math.floor((v + 1) * 3.5) % 2 && Math.abs(u) > 0.45;
    return Pt(ell(u, v, 0, 0, 0.95, 0.9, 10), plates ? RAMP.rust : RAMP.purple, { t: plates ? 0 : Math.sin(u * 14) > 0.7 ? 1 : 0 });
  };
  // Anbauten des Säurespeiers (ab v0.4.36): zwei geschwungene Knochenhörner oben, Rostdornen an den Flanken und
  // vier Fangarme unter dem Maul, an deren Spitzen Säure tropft
  const mawExtra = (u, v) => {
    let best = null;
    for (const s of [-1, 1]) {
      const horn = sprLimb(u, v, [[s * 0.42, -0.5], [s * 0.66, -0.78], [s * 0.94, -0.84], [s * 0.99, -0.99]], 0.09, 7, 0.15);
      if (horn) best = Un(best, Pt(horn.h, RAMP.bone, { t: horn.t > 0.6 ? 1 : 0 }));
      for (let i = 0; i < 3; i++) best = Un(best, Pt(sprSpike(u, v, s * 0.72, -0.3 + i * 0.3, s * 0.99, -0.42 + i * 0.32, 0.07, 6), RAMP.rust, { t: 1 }));
    }
    for (const [fx, ph] of [[-0.5, 0], [-0.22, 2], [0.22, 4], [0.5, 1]]) {
      if (v < 0.5) continue;
      const wob = fx + Math.sin(v * 9 + ph) * 0.07 + fx * (v - 0.5) * 0.4,
        w = 0.07 * (1 - (v - 0.5) / 0.6),
        d = Math.abs(u - wob);
      if (d >= w) continue;
      if (v > 0.9) best = Un(best, { h: 3, c: '#9cff6a' });
      else best = Un(best, Pt(3.5, Math.sin(v * 40) > 0.6 && d < w * 0.5 ? RAMP.flesh : RAMP.purple, { t: d < w * 0.4 ? 1 : 0 }));
    }
    return best;
  };
  const mawBig = open => sprGrow((u, v) => mawBody(u, v, open), { kx: 0.76, ky: 0.72 }, mawExtra);
  SP.en_maw = mkSpr(60, 50, mawBig(0));
  SP.en_mawOpen = mkSpr(60, 50, mawBig(1));
  // Hindernisse und Wracks
  SP.rockB = mkSpr(24, 24, (u, v) => Pt(ell(u, v, 0, 0, 0.95, 0.95, 9) * (0.8 + 0.4 * vnoise(u * 4 + 3, v * 4)), RAMP.chitin));
  SP.rockH = mkSpr(24, 24, (u, v) =>
    Pt(ell(u, v, 0, 0, 0.95, 0.95, 9) * (0.8 + 0.4 * vnoise(u * 4 + 7, v * 4)), vnoise(u * 3, v * 3 + 5) > 0.6 ? RAMP.flesh : RAMP.rust)
  );
  // Schwebefels im Tiefenschlund (ab v0.5.16): fast schwarzes Riffgestein mit Waben-Elektroorgan (deepRock)
  SP.rockD = mkSpr(24, 24, (u, v) => deepRock(u, v, 9, 11));
  // Kapsel im Tiefenschlund: Leuchtei mit dunkler, gerippter Schale; durch einen Spalt glimmt der türkise Kern
  SP.cratedeep = mkSpr(16, 16, (u, v) => {
    const h = ell(u, v, 0, 0, 0.82, 0.92, 6);
    if (!h) return null;
    const core = Math.hypot(u * 1.6, v);
    if (Math.abs(u) < 0.1 + 0.06 * (1 - Math.abs(v) / 0.6) && Math.abs(v) < 0.6)
      return { h: h + 0.5, c: core < 0.25 ? '#e6fbff' : '#7fe6d2' }; // Spalt mit Kern, in der Mitte am breitesten
    if (Math.abs(u) < 0.26 && Math.abs(v) < 0.7) return Pt(h, RAMP.teal, { t: 0 }); // Lichthof am Spalt
    const rib = Math.abs(Math.sin(v * 7)) < 0.18; // Querrippen der Schale
    return Pt(h, RAMP.abyss, { t: rib ? -2 : -1 });
  });
  SP.cratebio = mkSpr(16, 16, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 6), vein(u, v) ? RAMP.hazard : RAMP.chitin, { t: 1 }));
  SP.cratemech = mkSpr(16, 16, (u, v) =>
    Pt(secBox(u, v, 0.92, 0.92, 5), Math.abs(u) < 0.1 || Math.abs(v) < 0.1 ? RAMP.hazard : RAMP.steel2)
  );
  SP.cratehive = mkSpr(16, 16, (u, v) => Pt(ell(u, v, 0, 0, 0.9, 0.9, 6), vnoise(u * 5, v * 5) > 0.5 ? RAMP.flesh : RAMP.purple));
  SP.wreck = mkSpr(14, 10, (u, v) => Pt(secBox(u, v, 0.9, 0.7, 2) * (0.5 + vnoise(u * 6, v * 6)), RAMP.rust, { t: -1 }));
}
buildSectorSprites();
