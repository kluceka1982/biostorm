/* Biostorm · Spiegelwächter (Mini-Boss der Trugbild-Bastion, LV 11), ab v0.6.14 "Kreuzfeuer"
   Vorher reichte es, am drehbaren Spiegelschild vorbei auf den Leib zu schießen: Der Koop-Zug entschied nichts.
   Jetzt ist der ganze Leib verspiegelt (jeder Schuss prallt ab und fliegt zurück), und er kämpft in drei Phasen
   nach seiner Energie:
   1. Schildschwenk (über PRISM.st2): pendelt oben, eine Spiegelplatte schwingt unter ihm hin und her und wirft
      Schüsse zurück, aus ihr kommen Prismenfächer auf den Gejagten. Ruft ab und zu Glitch-Drohnen.
   2. Lichtbrechung (bis PRISM.st3): Zusätzlich lädt er einen Strahl in die Platte (flackernde Punktlinien), dann
      fächern drei Spektralstrahlen auf. Die äußeren prallen an den Seitenwänden ab. Die Platte schwingt schneller.
   3. Scherbensturm: Die Platte birst zu kreisenden Scherben, die Schüsse abfangen und auf den Gejagten geschleudert
      werden (sie wachsen nach). Er springt per Bildfehler an eine neue Stelle: Nach der Regel der Bastion wirft nur
      Echtes einen Schatten, also zeigt sein Schatten schon vorher, wo er landet, während sein Bild flackert.
   Koop-Zug "Kreuzfeuer" (Werte in PRISM_COOP, eingetragen als COOP_MINI.prism): Links und rechts am Leib sitzen zwei
   Facettenlinsen. Im Takt blinken sie und öffnen sich kurz (gleißend weiß). Treffen beide Piloten je eine offene
   Linse fast gleichzeitig (pair), zerspringt der Spiegel: Er liegt lange offen und nimmt erhöhten Schaden. Allein
   bleibt eine getroffene Linse eine Weile angeknackst (Risse, schmaler Balken ohne Schrift), in der Zeit muss man
   auch die zweite treffen. Die schwingende Spiegelplatte deckt immer wieder eine Linse ab: Man passt den Moment ab.
   Ohne den Zug flackert sein Spiegel nur nach jedem PRISM.old.every-ten Linsentakt kurz (Bildfehler), und der Leib
   nimmt dann wenig Schaden: sehr zäh.
   An jeder Phasenschwelle wird die Energie festgehalten: Er kreischt, der Spiegel gleißt, Kugelring, dann beginnt
   die nächste Phase. So überspringt man keine Phase.
   Alles liegt im Gegner-Datensatz e (läuft so über G.en auch beim Gast): st Phase, ph Zustand (fight, surge, shat
   zersprungen, glitch alter Weg), pt Zustandszeit, lp/lt Linsentakt (rest, blink, open), lc angeknackste Linsen
   allein (Restzeit), lf/lo Treffer-Aufblitzen je Linse und Schütze, px Lage der Spiegelplatte, at/ra/rt Strahl der
   Lichtbrechung, sn/sf Scherben und ihr Wurftakt, jw/jx Bildfehler-Sprung (Vorwarnung, Ziel), bx Mitte des Pendelns.
   Globale Namen mit prism/PRISM_ (Grafik: en_prism bzw. Maskenträger-Variante en_prismT aus js/masqart.js über
   nestSpr, Spiegelplatte en_prismShield aus js/holoart.js). Anbindung über SEC_EXT (js/sector.js): mini, upd, hit,
   draw, below, above, botDanger; die Ziele des Koop-Zugs kennt der Bot aus tools/balance.mjs (miniGoal →
   prismBotGoal). */

/* ---------- Werte ---------- */

/**
 * Phasen und Angriffe. Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * st2/st3: Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt; surge: so lange kreischt er beim Wechsel.
 * hp/duoHp: Faktor auf die Energie allein bzw. zu zweit (statt COOP_HP).
 * ty: Ruhehöhe, sway: Breite des Pendelns, swayV: Tempo des Pendelns.
 * fan: Prismenfächer (every Abstand, n Kugeln, spread Abstand der Kugeln in rad, v Tempo als Anteil von ebs()).
 * call: Abstand der Glitch-Drohnen (0 = keine).
 * lens: Facettenlinsen (x/y Lage zur Mitte, r Fangradius, side so weit muss der Schütze auf der Seite der Linse
 *   stehen (von der Mitte des Leibs aus), rest Pause zwischen den Öffnungen, blink Vorwarnung).
 * plate: Spiegelplatte unter ihm (amp Ausschlag, back so schnell (s) schwenkt sie nach dem Fenster auf die Startseite,
 *   w halbe Breite der abgedeckten Spalte, y Lage). Sie läuft im Takt der Linsen: Zu Beginn eines offenen Fensters
 *   deckt sie eine Linse ab, gleitet durch die Mitte (dann sind beide frei) und deckt am Ende die andere ab.
 * refract: Lichtbrechung in Phase 2 (every Abstand, aim Vorwarnung, beam Dauer, spread Winkel der äußeren Strahlen,
 *   w halbe Breite, dmg Schaden, len Länge eines Strahls samt Abprall).
 * storm: Scherbensturm in Phase 3 (n Scherben, r Kreisbahn, spin Drehtempo, fling Wurftakt, regrow Nachwachsen,
 *   jump Abstand der Bildfehler-Sprünge, warn Vorwarnung, ring Kugeln beim Landen, catch Fangradius einer Scherbe).
 * old: alter Weg ohne Koop-Zug (every jeder wievielte Linsentakt, time Dauer, solo/duo Schadensfaktor).
 * ref: Abstand zwischen zwei zurückgeworfenen Schüssen (sonst macht Dauerfeuer eine Wand aus Kugeln).
 */
const PRISM = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.5,
  hp: 1.45, // v0.6.37: allein × 0,85, Phil: Solo etwas zu schwer (vorher 1,7)
  duoHp: 4.2,
  ty: [0, 150, 150, 165],
  sway: [0, 170, 150, 110],
  swayV: 0.42,
  fan: { every: [0, 2.6, 3.0, 3.2], n: 5, spread: 0.17, v: 0.85 },
  call: [0, 12, 0, 14],
  lens: { x: 44, y: 20, r: 20, side: 42, rest: [0, 1.9, 1.7, 1.5], blink: 0.5 },
  plate: { amp: 50, back: 0.6, w: 24, y: 42 },
  refract: { every: 6, aim: 1.0, beam: 1.3, spread: 0.42, w: 11, dmg: 20, len: 760 },
  storm: { n: 8, r: 70, spin: 1.4, fling: 2.6, regrow: 3, jump: 7.5, warn: 0.9, ring: 10, catch: 10 },
  old: { every: 3, time: 1.8, solo: 0.45, duo: 0.3 },
  ref: 0.16
};

/**
 * Koop-Zug Kreuzfeuer (als COOP_MINI.prism, js/coop.js). open/openSolo: so lange stehen die Linsen offen
 * (allein länger, weil man nacheinander treffen muss). pair: Zeitfenster zu zweit für die zwei Treffer (beide
 * Piloten). hold: allein bleibt eine getroffene Linse so lange angeknackst. shat/shatSolo: so lange liegt er
 * zersprungen offen, dmg/dmgSolo: Schadensfaktor dabei.
 */
const PRISM_COOP = {
  open: 1.6,
  openSolo: 2.2,
  pair: 0.45,
  hold: 2.4,
  shat: 2.6,
  shatSolo: 3.4,
  dmg: 1.2,
  dmgSolo: 1
};

// Grundwerte wie in ENEMY (js/game.js); Leib gut 50 Spielpixel, mit Beinen und Platte bis gut 90
ENEMY.prism = { r: 46, hp: 70, val: 120, pts: 3000, drop: 1 };

/** Farben: Magenta der Bastion, Weiß der offenen Linse, Spektralfarben der Lichtbrechung. */
const PRISM_COL = { mag: '#ff5ad8', hot: '#ffffff', dim: '#6a3a8a', glass: '#e8d8ff', spec: ['#ff4060', '#40ffd0', '#b060ff'] };

/* ---------- Kleine Helfer ---------- */

/** Der erste lebende Spiegelwächter (oder null). */
const prismFind = () => G.en.find(e => e.k == 'prism' && !e.dead) || null;

/** Neuen Zustand setzen. */
function prismPhase(e, ph) {
  e.ph = ph;
  e.pt = 0;
}

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function prismGate(e) {
  if (e.st == 1) return e.max * PRISM.st2;
  if (e.st == 2) return e.max * PRISM.st3;
  return 0;
}

/** Ist sein Spiegel gerade offen (zersprungen oder kurz flackernd)? Dann zählt jeder Treffer auf den Leib. */
const prismOpen = e => e.ph == 'shat' || e.ph == 'glitch';

/** Lage der Facettenlinse i (0 links, 1 rechts) in Logikpixeln. */
const prismLens = (e, i) => [e.x + (i ? 1 : -1) * PRISM.lens.x, e.y + PRISM.lens.y];

/** Gibt es die Spiegelplatte (Phase 1 und 2, nicht zersprungen)? */
const prismHasPlate = e => e.st < 3 && e.ph != 'shat';

/** Mitte der Spiegelplatte in Logikpixeln. */
const prismPlate = e => [e.x + e.px, e.y + PRISM.plate.y];

/** Deckt die Spiegelplatte die Spalte bei x ab (x in Logikpixeln)? */
const prismCovers = (e, x) => prismHasPlate(e) && Math.abs(x - (e.x + e.px)) < PRISM.plate.w;

/** Ist Linse i gerade abgedeckt? */
const prismLensCovered = (e, i) => prismCovers(e, prismLens(e, i)[0]);

/** Lage der Scherbe j im Scherbensturm (Logikpixel), aus der Zeit berechnet (läuft so auch beim Gast gleich). */
function prismShard(e, j) {
  const S = PRISM.storm,
    a = e.t * S.spin + (j / S.n) * TAU;
  return [e.x + Math.cos(a) * S.r, e.y + 6 + Math.sin(a) * S.r * 0.8];
}

/** Ursprung der Fächer und Strahlen: die Platte (Phase 1–2) oder die Mitte des Leibs. */
const prismMuzzle = e => (prismHasPlate(e) ? prismPlate(e) : [e.x, e.y + 20]);

/**
 * Strahlstrecke ab (x, y) im Winkel a (0 = nach unten, positiv = nach rechts) mit Abprall an den Seitenwänden.
 * Gibt die Eckpunkte als Liste [[x, y], …] zurück (höchstens ein Abprall, Länge PRISM.refract.len).
 */
function prismRayPts(x, y, a) {
  let dx = Math.sin(a),
    dy = Math.cos(a),
    left = PRISM.refract.len;
  const pts = [[x, y]],
    lo = 40,
    hi = W - 40;
  for (let k = 0; k < 2 && left > 0; k++) {
    // Abstand bis zur Wand in Laufrichtung (oder bis zum Ende)
    let s = left;
    if (dx < -1e-3) s = Math.min(s, (lo - x) / dx);
    if (dx > 1e-3) s = Math.min(s, (hi - x) / dx);
    x += dx * s;
    y += dy * s;
    left -= s;
    pts.push([x, y]);
    dx = -dx; // Spiegelwand: waagerecht umkehren
  }
  return pts;
}

/** Abstand von Punkt (px, py) zur Strecke (x0, y0)–(x1, y1). */
function prismSegDist(px, py, x0, y0, x1, y1) {
  const vx = x1 - x0,
    vy = y1 - y0,
    k = clamp(((px - x0) * vx + (py - y0) * vy) / (vx * vx + vy * vy || 1), 0, 1);
  return Math.hypot(px - x0 - vx * k, py - y0 - vy * k);
}

/** Ursprung der Lichtbrechung: an der Stelle der Platte beim Laden, wandert mit dem Leib (e.ox Versatz). */
const prismRayOrigin = e => [e.x + (e.ox || 0), e.y + PRISM.plate.y];

/** Winkel der drei Spektralstrahlen (Mitte auf den Gejagten, aus e.ra). */
const prismRays = e => [e.ra - PRISM.refract.spread, e.ra, e.ra + PRISM.refract.spread];

/* ---------- Erscheinen ---------- */

/** Mini-Boss der Bastion erzeugen. Energie zu zweit über PRISM.duoHp statt COOP_HP (e.max ist dann schon gesetzt). */
function prismSpawn() {
  const e = mkE('prism', { x: W / 2, y: -70, t: 0, mini: 1, st: 1, ph: 'fight', pt: 0, lock: 0 });
  Object.assign(e, { bx: W / 2, px: -50, sd: 1, lw: 1, lp: 'rest', lt: 1.2, lc: [0, 0], lf: [0, 0], lo: [-1, -1], nc: 0, refT: 0 });
  Object.assign(e, { fanT: 2.2, callT: 8, at: '', ra: 0, rt: PRISM.refract.every, sn: PRISM.storm.n, sf: PRISM.storm.fling });
  Object.assign(e, { sg: 0, jw: 0, jx: W / 2, jt: PRISM.storm.jump, hitF: 0, shellF: 0 });
  e.hp *= G.players.length > 1 ? PRISM.duoHp : PRISM.hp;
  e.max = e.hp;
  G.en.push(e);
}

/* ---------- Ablauf (aus sectorUpdEnemy über SEC_EXT.upd) ---------- */

/** Ein Bild des Spiegelwächters. Gibt immer true zurück (Bewegung ist erledigt). */
function prismUpd(e, dt) {
  e.t += dt;
  e.pt += dt;
  if (e.hitF > 0) e.hitF -= dt;
  if (e.shellF > 0) e.shellF -= dt;
  e.refT = Math.max(0, e.refT - dt);
  for (let i = 0; i < 2; i++) {
    e.lf[i] = Math.max(0, e.lf[i] - dt);
    e.lc[i] = Math.max(0, e.lc[i] - dt);
  }
  coopPairTick(e, dt);

  // Phase vorbei? Energie auf der Schwelle festhalten, kreischen, dann die nächste Phase
  const gate = prismGate(e);
  if (gate && e.hp <= gate && e.ph != 'surge') {
    e.hp = gate;
    prismSurge(e);
  }

  const st = e.st;
  // Schweben und Pendeln um die Mitte bx (im Scherbensturm springt bx per Bildfehler)
  e.y += (PRISM.ty[st] - e.y) * Math.min(1, dt * 1.2);
  e.x += (e.bx + PRISM.sway[st] * Math.sin(e.t * PRISM.swayV) - e.x) * Math.min(1, dt * 2);
  e.x = clamp(e.x, 110, W - 110);
  // Spiegelplatte im Takt der Linsen (prismPlateX)
  if (st < 3) e.px = prismPlateX(e, dt);

  switch (e.ph) {
    case 'surge':
      e.x += Math.sin(e.t * 50) * 1.5;
      if (e.pt > PRISM.surge) {
        e.st = Math.min(3, e.st + 1);
        e.dmgK = 1;
        e.at = '';
        e.rt = PRISM.refract.every * 0.5; // die neue Phase zeigt sich bald
        e.jt = PRISM.storm.jump * 0.4;
        if (e.st == 3) prismBurst(e);
        prismPhase(e, 'fight');
        prismLensReset(e);
      }
      return true;
    case 'shat':
      // Zersprungen: keine Angriffe, die Linsen sind aus; danach wieder verspiegelt, der andere wird gejagt
      if (e.pt > e.openT) prismRestore(e);
      return true;
    case 'glitch':
      if (e.pt > PRISM.old.time) {
        prismPhase(e, 'fight');
        e.dmgK = 1;
      }
      break;
  }

  prismLensTick(e, dt);
  prismAttack(e, dt);
  return true;
}

/**
 * Lage der Spiegelplatte (Versatz zur Mitte). Im offenen Fenster gleitet sie von der Linse auf Seite -e.sd über die
 * Mitte zur Linse auf Seite e.sd (Kosinus, in der Mitte am schnellsten). In der Pause bleibt sie auf dieser Seite und
 * zittert leicht; das nächste Fenster läuft dann in die Gegenrichtung (e.sd kippt am Fensterende).
 */
function prismPlateX(e, dt) {
  const A = PRISM.plate.amp;
  if (e.lp == 'open') {
    const k = clamp(1 - e.lt / e.lw, 0, 1);
    return -e.sd * A * Math.cos(Math.PI * k);
  }
  const rest = -e.sd * A + Math.sin(e.t * 5) * 2;
  return e.px + (rest - e.px) * Math.min(1, dt / PRISM.plate.back);
}

/**
 * Takt der Facettenlinsen: rest (dunkel) → blink (Vorwarnung) → open (gleißend). Schließt sich ein Fenster ohne
 * Kreuzfeuer, zählt das für den alten Weg: jeder old.every-te Takt lässt den Spiegel kurz flackern.
 */
function prismLensTick(e, dt) {
  const L = PRISM.lens;
  e.lt -= dt;
  if (e.lt > 0) return;
  if (e.lp == 'rest') {
    e.lp = 'blink';
    e.lt = L.blink;
    sfx('scan');
  } else if (e.lp == 'blink') {
    e.lp = 'open';
    e.lt = e.lw = coopDuo() ? PRISM_COOP.open : PRISM_COOP.openSolo;
    sfx('glow');
  } else {
    e.lp = 'rest';
    e.lt = L.rest[e.st];
    e.sd = -e.sd; // nächstes Fenster läuft in die Gegenrichtung
    e.nc++;
    if (e.ph == 'fight' && e.nc % PRISM.old.every == 0) {
      // Alter Weg: der Spiegel flackert kurz und lässt Schaden durch (wenig)
      prismPhase(e, 'glitch');
      e.dmgK = coopDuo() ? PRISM.old.duo : PRISM.old.solo;
      sfx('glitch');
      pfxNet('holoPop', e.x, e.y, 1);
    }
  }
}

/** Linsen zurück auf Anfang (nach Schwelle und Zersprungen). */
function prismLensReset(e) {
  e.lp = 'rest';
  e.lt = PRISM.lens.rest[e.st];
  e.lc = [0, 0];
  e.lf = [0, 0];
  if (e.pair) e.pair.t = [0, 0];
}

/** Angriffe der jeweiligen Phase: Prismenfächer, Glitch-Drohnen, Lichtbrechung (2), Scherben und Sprünge (3). */
function prismAttack(e, dt) {
  const st = e.st,
    p = lockTarget(e);
  // Prismenfächer aus der Platte (bzw. aus dem Leib) auf den Gejagten
  if ((e.fanT -= dt) <= 0) {
    e.fanT = PRISM.fan.every[st];
    const [mx, my] = prismMuzzle(e),
      a = Math.atan2(p.y - my, p.x - mx),
      F = PRISM.fan;
    if (e.at != 'beam' && G.eb.length + F.n <= waveShotCap() + 6) {
      for (let j = 0; j < F.n; j++) eShot(mx, my, a + (j - (F.n - 1) / 2) * F.spread, ebs() * F.v);
      sfx('laser');
    }
  }
  // Glitch-Drohnen (wie früher)
  if (PRISM.call[st] && (e.callT -= dt) <= 0) {
    e.callT = PRISM.call[st];
    for (const s of [-1, 1]) G.en.push(mkE('blink', { x: W / 2 + s * 280, y: -30, ty: R(90, 160), t: 0, hop: 1.4, hops: 2 }));
  }
  if (st == 2) prismRefract(e, dt, p);
  if (st == 3) prismStorm(e, dt, p);
}

/**
 * Lichtbrechung (Phase 2): Vorwarnung mit drei flackernden Punktlinien (fest, die Mitte auf den Gejagten), dann
 * drei Spektralstrahlen; die äußeren prallen an den Seitenwänden ab. Schaden entlang aller Strecken.
 */
function prismRefract(e, dt, p) {
  const R2 = PRISM.refract;
  if (e.at == '') {
    if ((e.rt -= dt) > 0) return;
    const [mx, my] = prismMuzzle(e);
    e.at = 'aim';
    e.ra = Math.atan2(p.x - mx, p.y - my);
    // Ursprung als Versatz zum Leib merken: Die Linien wandern mit ihm, aber nicht mit der Platte
    e.ox = mx - e.x;
    e.rt = 0;
    sfx('charge');
    return;
  }
  e.rt += dt;
  if (e.at == 'aim') {
    if (e.rt > R2.aim) {
      e.at = 'beam';
      e.rt = 0;
      sfx('laser');
      addShake(3);
    }
    return;
  }
  // Strahlen brennen
  const [mx, my] = prismRayOrigin(e);
  for (const a of prismRays(e)) {
    const pts = prismRayPts(mx, my, a);
    for (const q of G.players) {
      if (!alive(q)) continue;
      for (let j = 1; j < pts.length; j++)
        if (prismSegDist(q.x, q.y, pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1]) < R2.w) {
          hurt(q, R2.dmg);
          break;
        }
    }
  }
  if (e.rt > R2.beam) {
    e.at = '';
    e.rt = R2.every;
  }
}

/**
 * Scherbensturm (Phase 3): Scherben kreisen und werden reihum auf den Gejagten geschleudert (wachsen nach);
 * Bildfehler-Sprung: sein Schatten erscheint am Ziel (Vorwarnung), dann springt er dorthin und landet mit Kugelring.
 */
function prismStorm(e, dt, p) {
  const S = PRISM.storm;
  // Nachwachsen
  if (e.sn < S.n && (e.sg += dt) > S.regrow) {
    e.sg = 0;
    e.sn++;
  }
  // Werfen: zwei Scherben auf den Gejagten
  if ((e.sf -= dt) <= 0) {
    e.sf = S.fling;
    for (let k = 0; k < 2 && e.sn > 0; k++) {
      e.sn--;
      const [sx, sy] = prismShard(e, e.sn);
      if (G.eb.length < waveShotCap() + 8) eShot(sx, sy, Math.atan2(p.y - sy, p.x - sx) + (k ? 0.12 : -0.12), ebs() * 1.15);
    }
    sfx('holo');
  }
  // Bildfehler-Sprung
  if (e.jw > 0) {
    e.jw -= dt;
    if (e.jw <= 0) {
      e.bx = e.jx;
      e.x = e.jx;
      e.t = 0; // Pendeln beginnt am Ziel in der Mitte
      sfx('glitch');
      pfxNet('holoPop', e.x, e.y, 1.4);
      if (G.eb.length < waveShotCap() + 8) ring(e.x, e.y + 10, S.ring, ebs() * 0.85, R(0, 1));
      addShake(3);
    }
  } else if ((e.jt -= dt) <= 0) {
    e.jt = S.jump;
    e.jw = S.warn;
    // Ziel: über dem Gejagten, aber weit genug weg, dass es ein echter Sprung ist
    let x = clamp(p.x, 160, W - 160);
    if (Math.abs(x - e.x) < 140) x = e.x < W / 2 ? clamp(x + 220, 160, W - 160) : clamp(x - 220, 160, W - 160);
    e.jx = x;
    sfx('warn');
  }
}

/** Scherben fangen Spielerschüsse ab (Phase 3): Schuss weg, Funke. Läuft nur beim Gastgeber (aus SEC_EXT.update). */
function prismCatchShots() {
  const e = prismFind();
  if (!e || e.st < 3 || e.ph == 'surge' || e.ph == 'shat' || !e.sn) return;
  const S = PRISM.storm;
  for (let j = 0; j < e.sn; j++) {
    const [sx, sy] = prismShard(e, j);
    for (const b of G.pb)
      if (!b.dead && (b.x - sx) ** 2 + (b.y - sy) ** 2 < S.catch ** 2) {
        b.dead = 1;
        pfxNet('clink', b.x, b.y);
      }
  }
}

/** Phasenschwelle: kreischen, Spiegel gleißt, Kugelring; unverwundbar bis zur nächsten Phase. */
function prismSurge(e) {
  prismPhase(e, 'surge');
  e.dmgK = 1;
  e.at = '';
  e.jw = 0;
  sfx('bossRage');
  addShake(4);
  pfxNet('burst', e.x, e.y, 1.4, PRISM_COL.mag);
  if (G.eb.length < waveShotCap() + 6) ring(e.x, e.y + 20, 14, ebs() * 0.8, R(0, 1));
}

/** Übergang in Phase 3: die Platte birst zu Scherben. */
function prismBurst(e) {
  e.sn = PRISM.storm.n;
  e.px = 0;
  sfx('crack');
  pfxNet('holoPop', e.x, e.y + PRISM.plate.y, 1.6);
}

/** Kreuzfeuer gelungen: Der Spiegel zerspringt, der Leib liegt offen (Koop-Zug bzw. Solo-Ersatz). */
function prismShatter(e) {
  const duo = coopDuo();
  prismPhase(e, 'shat');
  e.openT = duo ? PRISM_COOP.shat : PRISM_COOP.shatSolo;
  e.dmgK = duo ? PRISM_COOP.dmg : PRISM_COOP.dmgSolo;
  e.at = '';
  e.jw = 0;
  e.lc = [0, 0];
  coopMark(e);
  sfx('crack');
  sfx('shieldDown');
  addShake(3);
  pfxNet('holoPop', e.x, e.y, 1.8);
  pfxNet('burst', e.x, e.y, 1.2, PRISM_COL.mag);
}

/** Nach dem Zersprungen-Sein: wieder verspiegelt, Linsen von vorn, der andere Pilot wird gejagt. */
function prismRestore(e) {
  prismPhase(e, 'fight');
  e.dmgK = 1;
  prismLensReset(e);
  nextLock(e);
  sfx('lock');
  pfxNet('holoPop', e.x, e.y, 1);
}

/* ---------- Treffer (aus sectorHit über SEC_EXT.hit) ---------- */

/**
 * Schuss bl trifft den Spiegelwächter. false = Schaden zählt (zersprungen oder flackernd, Faktor e.dmgK), true =
 * Schuss verbraucht: Linsentreffer (Kreuzfeuer) oder Abprall am Spiegel, der zum Schützen zurückfliegt.
 */
function prismHit(e, bl) {
  if (e.ph == 'surge') {
    clink(bl);
    return true;
  }
  if (prismOpen(e)) {
    if (!(e.hitF > 0)) sfx('sacHit');
    e.hitF = 0.12;
    return false;
  }
  // Spiegelplatte deckt die Spalte ab: Abprall
  if (!(bl.y > e.y && prismCovers(e, bl.x))) {
    const i = bl.x < e.x ? 0 : 1,
      [lx0, ly0] = prismLens(e, i);
    // Eine Linse zählt nur von der Flanke aus (Schütze unter oder außerhalb der Linse, daher "Kreuzfeuer"): Ein
    // breiter Fächer aus der Mitte trifft so nicht beide auf einmal, und allein muss man wirklich hinüberfliegen
    const sh = bl.o && alive(bl.o) ? bl.o : null,
      fromSide = !sh || (sh.x - e.x) * (i ? 1 : -1) > PRISM.lens.side;
    if (e.lp == 'open' && fromSide && Math.hypot(bl.x - lx0, bl.y - ly0) < PRISM.lens.r) {
      prismLensHit(e, i, coopShooter(bl));
      return true;
    }
  }
  prismReflect(e, bl);
  return true;
}

/**
 * Treffer auf die offene Linse i durch Pilot by. Zu zweit: Paar-Treffer beider Piloten im Fenster pair (coopPairHit).
 * Allein: Die Linse bleibt hold s angeknackst; sind beide angeknackst, zerspringt der Spiegel.
 */
function prismLensHit(e, i, by) {
  const first = !(e.lf[i] > 0);
  e.lf[i] = 0.25;
  e.lo[i] = by;
  if (coopDuo()) {
    if (coopPairHit(e, i, by, PRISM_COOP.pair)) return prismShatter(e);
  } else {
    e.lc[i] = PRISM_COOP.hold;
    if (e.lc[1 - i] > 0) return prismShatter(e);
  }
  if (first) {
    sfx('rune');
    pfxNet('holoPop', ...prismLens(e, i), 0.6);
  }
}

/** Abprall am Spiegel: Funke und (mit kleiner Pause) ein Schuss zurück zum Schützen. */
function prismReflect(e, bl) {
  e.shellF = 0.1;
  if (e.refT <= 0 && G.eb.length < waveShotCap() + 8) {
    e.refT = PRISM.ref;
    const sh = bl.o && alive(bl.o) ? bl.o : target(bl.x, bl.y);
    eShot(bl.x, bl.y, Math.atan2(sh.y - bl.y, sh.x - bl.x) + R(-0.12, 0.12), ebs() * 0.8);
  }
  clink(bl);
}

/* ---------- Zeichnen ---------- */

/**
 * Spiegelwächter (aus drawSectorEnemy über SEC_EXT.draw): Sprite (Maskenträger in der Bastion), Spiegelplatte,
 * Facettenlinsen, Scherben. Beim Bildfehler-Sprung flackert sein Bild ohne Schatten (der Schatten liegt schon am
 * Ziel, siehe prismBelow). Ändert den Zustand nicht (die Boss-Bühne zeichnet ihn ein zweites Mal).
 */
function prismDraw(e) {
  const x = lx(e.x),
    y = lx(e.y),
    C = PRISM_COL,
    open = prismOpen(e),
    fl = e.flash > 0 || e.ph == 'surge',
    S = nestSpr('en_prism'); // Maskenträger-Variante T (js/masqart.js)
  // Zersprungen/flackernd: Glühen hinter dem Leib (Treffer blitzen)
  if (open) gxGlow(x, y, 34, e.ph == 'shat' ? C.hot : C.mag, 0.2 + 0.08 * Math.sin(tt * 9) + (e.hitF > 0 ? 0.25 : 0));
  if (e.jw > 0) {
    // Sprung kündigt sich an: das Bild flackert und reißt, ohne Schatten (nur Echtes wirft einen)
    const k = ((tt * 24) | 0) % 2 ? 0.85 : 0.35;
    gxImg(S.img, x - (S.w >> 1) + (((tt * 40) | 0) % 3) - 1, y - (S.h >> 1), { a: k });
  } else spr(S, e.x, e.y, { sh: 8, fl });
  // Bildfehler des alten Wegs: waagerechte Risslinien über dem Leib
  if (e.ph == 'glitch')
    for (let j = 0; j < 5; j++) {
      const yy = snap(y - 20 + ((j * 11 + ((tt * 30) | 0) * 7) % 44));
      gxRect(x - 26 + (j % 2) * 4, yy, 48, 1, j % 2 ? C.mag : '#78fff0', 0.7);
    }
  if (e.ph == 'shat') {
    // Scherben treiben um den Leib, Restzeit als schmaler Balken ohne Schrift
    for (let j = 0; j < 10; j++) {
      const a = (j / 10) * TAU + tt * 0.8,
        r = 26 + Math.sin(tt * 3 + j * 2) * 4;
      gxRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r * 0.9), 2, 2, j % 2 ? C.glass : C.mag, 0.8);
    }
    if (e.hitF > 0) coopSpot(x, y, 6, C.hot, 0.9);
    const k = Math.max(0, 1 - e.pt / e.openT);
    gxRect(x - 20, y + 40, 40 * k, 2, C.hot, 0.85);
    return true;
  }
  // Kreischen an der Schwelle: der Spiegel gleißt
  if (e.ph == 'surge') gxGlow(x, y, 48, C.mag, 0.4 + 0.3 * Math.sin(tt * 30));
  // Klirren bei Abprallern: heller Funke am Rand
  if (e.shellF > 0) coopSpot(x + R(-18, 18), y + R(-16, 16), 1.5, C.glass, 0.8);
  prismDrawLenses(e, x, y);
  if (prismHasPlate(e)) prismDrawPlate(e);
  if (e.st == 3 && e.ph != 'surge') prismDrawShards(e);
  return true;
}

/**
 * Facettenlinsen: dunkel in der Pause, flackernd in der Vorwarnung, gleißend offen (weiß mit Magenta-Ring, auch bei
 * "Klassisch" als fester Punkt). Abgedeckte Linsen bleiben gedämpft. Allein zeigt eine angeknackste Linse Risse und
 * einen schmalen Balken (Restzeit), zu zweit blitzt ein Treffer in der Farbe des Schützen auf.
 */
function prismDrawLenses(e, x, y) {
  const C = PRISM_COL,
    L = PRISM.lens;
  for (let i = 0; i < 2; i++) {
    const X = x + (i ? 1 : -1) * lx(L.x),
      Y = y + lx(L.y),
      cov = prismLensCovered(e, i);
    if (e.ph == 'surge') {
      coopSpot(X, Y, 3, C.hot, 0.9);
      continue;
    }
    if (e.lp == 'open' && !cov) {
      coopSpot(X, Y, 3.5, C.hot, 1);
      gxRing(X, Y, 6 + Math.sin(tt * 14) * 0.8, 6 + Math.sin(tt * 14) * 0.8, C.mag, 0.95);
    } else if (e.lp == 'open') coopSpot(X, Y, 2.5, C.mag, 0.45);
    else if (e.lp == 'blink') coopSpot(X, Y, 2.5, ((tt * 16) | 0) % 2 ? C.hot : C.mag, 0.8);
    else coopSpot(X, Y, 2, C.dim, 0.6);
    // Treffer-Aufblitzen in der Farbe des Schützen
    if (e.lf[i] > 0) {
      const q = G.players[e.lo[i]];
      gxRing(X, Y, 9, 9, q ? q.c : C.hot, Math.min(1, e.lf[i] * 5));
    }
    // Allein angeknackst: Risse und Restzeit
    if (e.lc[i] > 0) {
      for (let j = 0; j < 4; j++) {
        const a = j * 1.6 + 0.5;
        gxLine(X, Y, X + Math.cos(a) * 7, Y + Math.sin(a) * 7, 1, C.hot, 0.9);
      }
      gxRect(X - 8, Y + 10, 16 * (e.lc[i] / PRISM_COOP.hold), 2, C.hot, 0.85);
    }
  }
}

/** Spiegelplatte (Sprite en_prismShield) mit wanderndem Glanz; beim Laden der Lichtbrechung glüht sie auf. */
function prismDrawPlate(e) {
  const [px, py] = prismPlate(e),
    X = lx(px),
    Y = lx(py),
    P = SP.en_prismShield;
  if (P) gxImg(P.img, X - P.w / 2, Y - P.h / 2);
  else gxRect(X - 20, Y - 3, 40, 6, PRISM_COL.glass, 0.9);
  const g = Math.sin(tt * 2.2) * 14;
  gxGlow(X + g, Y, 6, '#ffffff', 0.35);
  if (e.at == 'aim') coopSpot(X, Y, 2 + (e.rt / PRISM.refract.aim) * 3, PRISM_COL.hot, 0.6 + 0.4 * (e.rt / PRISM.refract.aim));
}

/** Kreisende Scherben im Scherbensturm (fest gezeichnet, auch bei "Klassisch" gut sichtbar). */
function prismDrawShards(e) {
  for (let j = 0; j < e.sn; j++) {
    const [sx, sy] = prismShard(e, j),
      X = lx(sx),
      Y = lx(sy);
    gxRect(snap(X - 1.5), snap(Y - 3), 3, 6, PRISM_COL.glass, 0.95);
    coopSpot(X, Y, 1, PRISM_COL.mag, 0.6);
  }
}

/** Unter den Gegnern: Schatten am Ziel des Bildfehler-Sprungs (pulsierender Ring in Größe des Leibs). */
function prismBelow() {
  const e = prismFind();
  if (!e || !(e.jw > 0)) return;
  const X = lx(e.jx),
    Y = lx(e.y) + 10,
    k = 1 - e.jw / PRISM.storm.warn,
    blink = ((tt * (8 + k * 14)) | 0) % 2;
  gxCircle(X, Y, 18 + k * 8, '#000000', 0.35 + k * 0.3);
  for (const d of [0, 1]) gxRing(X, Y, 30 - d, 13 - d, PRISM_COL.mag, blink ? 0.9 : 0.4);
}

/**
 * Über allem: Lichtbrechung. Vorwarnung als flackernde Punktlinien (mit Abprall), dann drei Spektralstrahlen.
 */
function prismAbove() {
  const e = prismFind();
  if (!e || e.st != 2 || (e.at != 'aim' && e.at != 'beam')) return;
  const [mx, my] = prismRayOrigin(e),
    rays = prismRays(e);
  rays.forEach((a, i) => {
    const pts = prismRayPts(mx, my, a),
      col = PRISM_COL.spec[i];
    for (let j = 1; j < pts.length; j++) {
      const X0 = lx(pts[j - 1][0]),
        Y0 = lx(pts[j - 1][1]),
        X1 = lx(pts[j][0]),
        Y1 = lx(pts[j][1]);
      if (e.at == 'aim') {
        const a2 = ((tt * 14) | 0) % 2 ? 0.85 : 0.3,
          n = Math.hypot(X1 - X0, Y1 - Y0) / 4;
        for (let d = 0; d < n; d++) gxRect(snap(X0 + ((X1 - X0) * d) / n), snap(Y0 + ((Y1 - Y0) * d) / n), 1, 1, col, a2);
      } else {
        const k = Math.min(1, e.rt * 6, (PRISM.refract.beam - e.rt) * 6);
        gxLine(X0, Y0, X1, Y1, 7, col, 0.45 * k);
        gxLine(X0, Y0, X1, Y1, 2, '#ffffff', 0.85 * k);
        gxGlowLine(X0, Y0, X1, Y1, 12, col, 0.6 * k);
      }
    }
  });
  if (e.at == 'beam') gxGlow(lx(mx), lx(my), 18, '#ffffff', 0.8);
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/** Gefahr an (x, y) für den Bot: Spektralstrahlen (auch in der Vorwarnung) und die Landestelle des Sprungs. */
function prismBotDanger(x, y) {
  const e = prismFind();
  if (!e) return 0;
  const near = (d, r) => (d < r ? 3e5 * (1 - d / r) + 1e4 : 0);
  let d = 0;
  if (e.st == 2 && (e.at == 'aim' || e.at == 'beam')) {
    const [mx, my] = prismRayOrigin(e);
    for (const a of prismRays(e)) {
      const pts = prismRayPts(mx, my, a);
      for (let j = 1; j < pts.length; j++) d += near(prismSegDist(x, y, pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1]), PRISM.refract.w + 40);
    }
  }
  if (e.jw > 0) d += near(Math.hypot(x - e.jx, y - e.y), 90);
  return d;
}

/**
 * Ziel des Bots für den Koop-Zug (aus miniGoal). Zu zweit je eine Linse (Pilot 1 links, Pilot 2 rechts). Allein
 * erst die Linse, die die Platte gerade nicht abdeckt, dann die andere, solange die erste angeknackst ist.
 * Offen: unter ihn. Beim Kreischen null (dann weicht er nur aus). low = Flughöhe des Bots.
 */
function prismBotGoal(e, p, duo, low) {
  if (prismOpen(e)) return [e.x + (duo ? (p.i ? 24 : -24) : 0), low];
  if (e.ph == 'surge') return null;
  const lensX = i => prismLens(e, i)[0] + (i ? 10 : -10);
  if (duo) return [lensX(p.i), low];
  if (e.lc[0] > 0) return [lensX(1), low];
  if (e.lc[1] > 0) return [lensX(0), low];
  // Die Linse weiter weg von der Platte
  return [lensX(e.px > 0 ? 0 : 1), low];
}

/* ---------- Anmeldung ---------- */

SEC_EXT.push({
  /** Mini-Boss der Bastion erzeugen. */
  mini: th => th == 'holo' && (prismSpawn(), true),
  upd: (e, dt) => (e.k == 'prism' ? prismUpd(e, dt) : false),
  hit: (e, bl) => (e.k == 'prism' ? prismHit(e, bl) : false),
  draw: e => (e.k == 'prism' ? prismDraw(e) : false),
  update: prismCatchShots,
  below: prismBelow,
  above: prismAbove,
  botDanger: prismBotDanger
});

/* Koop-Zug des Mini-Bosses (js/coop.js: Abzeichen mini_duo/mini_all) */
COOP_MINI.prism = PRISM_COOP;
COOP_KINDS.push('prism');

/* Kleine Boss-Bühne (js/bossshow.js): Name, Farbe, Todesart */
MINI_SHOW.prism = { name: 'Spiegelwächter', col: '#ff5ad8', die: 'glitch' };
