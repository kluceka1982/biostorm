/* Biostorm · Treffer-Feedback und Rumble (ab v0.4.21, Phil 2026-12-10)
   Spieler sollen deutlich spüren, wenn sie getroffen werden: Das Schiff blitzt mehrmals auf, ein Schildring
   platzt mit Funken, der Bildrand pulsiert kurz rot, der Schildbalken in der Seitenleiste flackert, und
   solange das Schiff unverwundbar ist, liegt eine dünne Schildblase darum. Dazu Rumble am Gamepad, gestaffelt
   nach Ereignis (Wand, Treffer, Schild knapp, Abschuss, Pulsbombe, Boss-Auftritt, Boss-Explosion).

   Wie es funktioniert: fbTick() vergleicht jedes Bild Schild, Leben und Bomben der Piloten mit dem letzten
   Bild und leitet daraus die Ereignisse ab. Weil der Gast den ganzen Spielzustand G bekommt, läuft das bei
   Gastgeber und Gast gleich, ohne neue Netz-Ereignisse, und erfasst auch Treffer, die nicht über hurt()
   laufen (Boss-Strahlen, Bonus-Etappen, Fangranken). Es ist rein optisch/haptisch und ändert G nie.

   Zuordnung der Gamepads: lokal gehört Gamepad i zu Pilot i (wie readPads in js/core.js), solo also das
   erste Gamepad zu Pilot 1. Online lenkt das erste Gamepad das eigene Schiff, also rumpelt es nur bei
   Ereignissen dieses Schiffs. Der rote Bildrand erscheint online nur für das eigene Schiff.

   Haken: fbTick in frame() (js/main.js), fbShipFlash/fbDrawShield in drawPlayer, fbDrawShieldArc in drawWorld (js/render.js),
   fbDrawVignette in drawPlay und fbCardClass in sidePilot (js/ui.js), Option "Rumble" in OPTION_ITEMS
   (js/main.js), Flacker-Stil .card.hit in css/style.css. Globale Namen beginnen mit fb/FB_. */

/* ---------- Einstellungen ---------- */

/** Schlüssel im localStorage für die Rumble-Option. */
const FB_RUMBLE_KEY = 'biostorm-rumble';
/** Stufen der Rumble-Option: Name im Menü und Stärkefaktor. */
const FB_RUMBLE_LEVELS = [
  { n: 'Aus', k: 0 },
  { n: 'Sanft', k: 0.5 },
  { n: 'Voll', k: 1 }
];
/** Gewählte Rumble-Stufe (Index in FB_RUMBLE_LEVELS), Standard "Voll". */
let FB_RUMBLE = (() => {
  try {
    const v = localStorage.getItem(FB_RUMBLE_KEY);
    return v == null ? 2 : clamp(+v || 0, 0, 2);
  } catch (e) {
    return 2;
  }
})();

/**
 * Rumble-Muster je Ereignis: strong = schwerer Motor (tiefes Brummen), weak = leichter Motor (feines
 * Surren), jeweils 0–1, ms = Dauer. Treffer werden zusätzlich nach Schaden skaliert (fbHit).
 */
const FB_RUMBLE_FX = {
  scrape: { strong: 0, weak: 0.22, ms: 70 }, // Schrammen an der Wand, Lava, Sog (laufender Schaden)
  hit: { strong: 0.35, weak: 0.55, ms: 150 }, // normaler Treffer (16 Schaden), stärker bei mehr Schaden
  low: { strong: 0.55, weak: 0.7, ms: 260 }, // Schild fällt unter 30 %
  death: { strong: 1, weak: 1, ms: 520 }, // Schiff zerstört
  bomb: { strong: 0.6, weak: 0.85, ms: 320 }, // eigene Pulsbombe
  bossIn: { strong: 0.3, weak: 0.15, ms: 700 }, // Boss taucht auf (Warnung)
  bossLand: { strong: 0.8, weak: 0.4, ms: 450 }, // Boss landet nach dem Dreh aus der Tiefe (js/bossshow.js)
  bossDie: { strong: 0.5, weak: 0.6, ms: 900 }, // Boss beginnt zu sterben (für beide)
  bossEnd: { strong: 1, weak: 1, ms: 1100 }, // Schlussknall des Bosses
  grip: { strong: 0.7, weak: 0.5, ms: 380 }, // Fangranke des Schwarmherzens packt zu (js/heartrip.js)
  roll: { strong: 0, weak: 0.4, ms: 110 }, // Ausweichrolle (js/flight.js)
  reso: { strong: 0.25, weak: 0.6, ms: 220 }, // eigene Resonanz gezündet (js/reso.js)
  resoSync: { strong: 0.5, weak: 0.8, ms: 420 } // Gleichklang: beide Piloten spüren ihn
};

/** Ab so viel Schildverlust in einem Bild zählt es als Treffer; darunter ist es laufender Schaden (Wand). */
const FB_HIT_MIN = 8;
/** Schildwert, unter dem die Warnung "Schild knapp" rumpelt (wie der Alarmton in hurt()). */
const FB_LOW = 30;
/** Dauer der Effekte in Sekunden: Aufblitzen des Schiffs, Schildring, roter Rand, Flackern der Seitenleiste. */
/**
 * Warnpuls bei wenig Schild: Abstand der leisen Pulse in Sekunden (unter FB_LOW), schneller ab FB_CRIT,
 * und Stärke des roten Randschimmers, der mit jedem Puls kommt.
 */
const FB_LOW_BEAT = 1.15,
  FB_CRIT = 15,
  FB_CRIT_BEAT = 0.75,
  FB_LOW_VIG = 0.2;
const FB_FLASH_T = 0.32,
  FB_VIG_T = 0.45,
  FB_CARD_T = 0.4;

/* ---------- Zustand (nur lokal, nie in G) ---------- */

/**
 * last: Werte des letzten Bildes je Pilot (Schild, Leben, Bomben, aus/zerstört), null = neu einlesen.
 * flash/card: Restzeit des Aufblitzens und Seitenleisten-Flackerns je Pilot.
 * vig/vigK: Restzeit und Stärke des roten Bildrands.
 * pad: je Gamepad bis wann (ms) welches Rumble läuft, damit ein schwaches kein starkes abschneidet.
 * scrapeT: Sperrzeit fürs Wand-Rumble je Pilot. boss: letzter bekannter Boss-Zustand.
 */
const FB = {
  last: [null, null],
  flash: [0, 0],
  card: [0, 0],
  vig: 0,
  vigK: 0,
  pad: [
    { until: 0, k: 0 },
    { until: 0, k: 0 }
  ],
  scrapeT: [0, 0],
  lowT: 0, // Zeit bis zum nächsten Warnpuls bei wenig Schild
  boss: ''
};

/* ---------- Rumble ---------- */

/** Gamepads in derselben Reihenfolge wie readPads (js/core.js): nur belegte Plätze, höchstens zwei. */
function fbPads() {
  try {
    return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean).slice(0, 2);
  } catch (e) {
    return [];
  }
}

/**
 * Spielt ein Rumble auf Gamepad padIdx. Nutzt die Gamepad-API vibrationActuator ("dual-rumble", Chrome/Edge,
 * Xbox, PlayStation, Switch Pro) und als Ersatz hapticActuators[0].pulse (ältere Firefox-Versionen).
 * Ein schwächeres Rumble unterbricht kein stärkeres, das noch läuft.
 */
function fbRumblePad(padIdx, fx, scale = 1) {
  const lvl = FB_RUMBLE_LEVELS[FB_RUMBLE].k;
  if (!lvl || document.hidden) return;
  const gp = fbPads()[padIdx];
  if (!gp) return;
  const strong = clamp(fx.strong * scale * lvl, 0, 1),
    weak = clamp(fx.weak * scale * lvl, 0, 1),
    k = Math.max(strong, weak),
    now = performance.now(),
    slot = FB.pad[padIdx];
  if (now < slot.until && k < slot.k) return; // stärkeres Rumble läuft noch
  slot.until = now + fx.ms;
  slot.k = k;
  try {
    const va = gp.vibrationActuator;
    if (va && va.playEffect) {
      const pr = va.playEffect(va.effects && !va.effects.includes('dual-rumble') ? va.effects[0] : 'dual-rumble', {
        startDelay: 0,
        duration: fx.ms,
        strongMagnitude: strong,
        weakMagnitude: weak
      });
      if (pr && pr.catch) pr.catch(() => {}); // abgelehnte Effekte (z. B. ohne Fokus) still ignorieren
      return;
    }
    const ha = gp.hapticActuators && gp.hapticActuators[0];
    if (ha && ha.pulse) {
      const pr = ha.pulse(k, fx.ms);
      if (pr && pr.catch) pr.catch(() => {});
    }
  } catch (e) {}
}

/** Stoppt das Rumble an allen Gamepads (Pause, Titel). */
function fbRumbleStop() {
  for (const gp of fbPads())
    try {
      const va = gp.vibrationActuator;
      if (va && va.reset) {
        const pr = va.reset();
        if (pr && pr.catch) pr.catch(() => {});
      }
    } catch (e) {}
  FB.pad.forEach(s => (s.until = s.k = 0));
}

/**
 * Welches Gamepad gehört zu Pilot i? Online nur das erste Gamepad, und nur für das eigene Schiff
 * (Gastgeber Pilot 1, Gast Pilot 2). Lokal Gamepad i für Pilot i. -1 = keins.
 */
function fbPadOf(i) {
  if (NET && NET.on) return i == (NET.role == 'guest' ? 1 : 0) ? 0 : -1;
  return i;
}

/** Rumble für das Gamepad von Pilot i. */
function fbRumble(i, fx, scale) {
  const pad = fbPadOf(i);
  if (pad >= 0) fbRumblePad(pad, fx, scale);
  mobBuzz(i, fx, scale); // Handy ohne Gamepad: vibrieren (js/mobile.js)
}

/** Rumble für alle Gamepads, die zu einem Piloten dieses Rechners gehören (große Ereignisse). */
function fbRumbleAll(fx, scale) {
  if (NET && NET.on) fbRumblePad(0, fx, scale);
  else for (let i = 0; i < 2; i++) fbRumblePad(i, fx, scale);
  mobBuzz(NET && NET.on && NET.role == 'guest' ? 1 : 0, fx, scale); // Handy ohne Gamepad: vibrieren (js/mobile.js)
}

/** Option "Rumble" weiterschalten (Aus → Sanft → Voll), speichern und mit einem kurzen Testpuls zeigen. */
function toggleRumble() {
  FB_RUMBLE = (FB_RUMBLE + 1) % FB_RUMBLE_LEVELS.length;
  try {
    localStorage.setItem(FB_RUMBLE_KEY, String(FB_RUMBLE));
  } catch (e) {}
  sfx('select');
  if (FB_RUMBLE) for (let i = 0; i < 2; i++) fbRumblePad(i, FB_RUMBLE_FX.hit);
}
/** Anzeige der Rumble-Option im Menü. */
const rumbleName = () => FB_RUMBLE_LEVELS[FB_RUMBLE].n;

/* ---------- Ereignisse aus dem Spielzustand ableiten ---------- */

/** Ist Pilot i das Schiff dieses Rechners? Lokal sind beide eigene Schiffe. */
const fbMine = i => !(NET && NET.on) || i == (NET.role == 'guest' ? 1 : 0);

/**
 * Pilot p hat dmg Schild verloren: Aufblitzen, Schildring, Seitenleiste, roter Rand, Rumble.
 * low = der Schild ist dabei unter 30 % gerutscht: dann ein längeres, kräftigeres Rumble als Warnung.
 */
function fbHit(p, dmg, low) {
  const i = p.i;
  FB.flash[i] = FB_FLASH_T;
  FB.card[i] = FB_CARD_T;
  // Schildring in Pilotenfarbe und ein weißer Aufprallring (rein optisch, bei beiden Rechnern gleich)
  pfxRing(p.x, p.y, 26, p.c, 0.3);
  pfxRing(p.x, p.y, 14, '#ffffff', 0.18);
  pfxSparks(p.x, p.y, 5, '#ffffff', null, 0, 80, 200, 0.3);
  // Stärke 0,6 (kleiner Treffer) bis 1,6 (Rammstoß, Boss), Bezug: ein Kugeltreffer mit 16 Schaden
  const k = clamp(dmg / 16, 0.6, 1.6);
  if (fbMine(i)) fbVignette(0.55 * k);
  if (low) {
    // Treffer und Warnung in einem Stoß, sonst würde das kürzere Treffer-Rumble die Warnung verschlucken
    const h = FB_RUMBLE_FX.hit,
      w = FB_RUMBLE_FX.low;
    fbRumble(i, { strong: Math.max(h.strong * k, w.strong), weak: Math.max(h.weak * k, w.weak), ms: w.ms });
  } else fbRumble(i, FB_RUMBLE_FX.hit, k);
}

/** Roter Bildrand: der stärkere Puls gewinnt, wenn zwei kurz nacheinander kommen. */
function fbVignette(k) {
  if (FB.vig > 0 && FB.vigK * (FB.vig / FB_VIG_T) > k) return;
  FB.vig = FB_VIG_T;
  FB.vigK = Math.min(1, k);
}

/** Hängt Pilot i in einer Fangranke des Schwarmherzens? */
const fbGripped = i => !!(G.boss && G.boss.k == 'heart' && G.boss.vines.some(v => v.st == 'hold' && v.p == i));
/** Liest die Werte von Pilot p, die fbTick vergleicht. */
/** Merkmale eines Piloten für den Vergleich mit dem letzten Bild; g = im Griff einer Fangranke, o = Rest der Resonanz-Überladung (js/reso.js), r = Ausweichrolle läuft. */
const fbSnap = p => ({ e: p.energy, l: p.lives, b: p.bombs, a: alive(p), s: p.stun > 0, o: p.ro || 0, r: p.rl > 0, g: fbGripped(p.i) });

/**
 * Jedes Bild: Effekte abklingen lassen und Änderungen am Spielzustand in Feedback übersetzen.
 * Außerhalb des Flugs und in der Pause wird nur zurückgesetzt bzw. angehalten.
 */
function fbTick(dt) {
  FB.flash = FB.flash.map(t => Math.max(0, t - dt));
  FB.card = FB.card.map(t => Math.max(0, t - dt));
  FB.vig = Math.max(0, FB.vig - dt);
  FB.scrapeT = FB.scrapeT.map(t => Math.max(0, t - dt));
  if (!G || state != 'play') {
    FB.last = [null, null];
    FB.boss = '';
    return;
  }
  if (paused) return;
  for (const p of G.players) {
    const now = fbSnap(p),
      was = FB.last[p.i];
    FB.last[p.i] = now;
    if (!was) continue;
    const drop = was.e - now.e;
    if (now.l < was.l || (was.a && !now.a)) {
      // Abschuss: stärkstes Rumble, kräftiger roter Rand
      FB.card[p.i] = FB_CARD_T * 2;
      if (fbMine(p.i)) fbVignette(1);
      fbRumble(p.i, FB_RUMBLE_FX.death);
    } else if (now.a && drop >= FB_HIT_MIN) {
      fbHit(p, drop, was.e > FB_LOW && now.e <= FB_LOW);
    } else if (now.a && now.s && !was.s) {
      // Bonus-Etappe: Treffer kosten keinen Schild, das Schiff trudelt (js/bonus.js); fühlt sich wie ein Treffer an
      fbHit(p, 16);
    } else if (now.a && drop > 0.2 && !FB.scrapeT[p.i]) {
      // Laufender Schaden (Wand, Lava, Sog, Boss-Strahl): leises Surren und ein schwacher roter Rand, gedrosselt
      FB.scrapeT[p.i] = 0.12;
      FB.card[p.i] = Math.max(FB.card[p.i], 0.15);
      if (fbMine(p.i)) fbVignette(0.25);
      fbRumble(p.i, FB_RUMBLE_FX.scrape);
    }
    if (now.b < was.b) fbRumble(p.i, FB_RUMBLE_FX.bomb);
    if (now.g && !was.g) fbRumble(p.i, FB_RUMBLE_FX.grip);
    if (now.r && !was.r) fbRumble(p.i, FB_RUMBLE_FX.roll);
    // Resonanz gezündet: Überladung springt hoch (im Gleichklang stärker, siehe G.blade)
    if (now.o > was.o + 0.5) fbRumble(p.i, G.blade > RESO.dur - 0.5 ? FB_RUMBLE_FX.resoSync : FB_RUMBLE_FX.reso);
  }
  fbLowShield(dt);
  // Boss: leichtes Grollen in der Warnung, Stoß bei der Landung, Zittern beim Sterben, voller Stoß beim Knall
  const b = G.boss,
    bs = b ? (b.dying ? 'dying' : b.landed || b.intro <= 0 ? 'on' : 'intro') : G.phase == 'warn' ? 'warn' : '';
  if (bs != FB.boss) {
    if (bs == 'warn') fbRumbleAll(FB_RUMBLE_FX.bossIn);
    if (bs == 'on' && FB.boss == 'intro') fbRumbleAll(FB_RUMBLE_FX.bossLand);
    if (bs == 'dying') fbRumbleAll(FB_RUMBLE_FX.bossDie);
    if (!b && FB.boss == 'dying') fbRumbleAll(FB_RUMBLE_FX.bossEnd);
    FB.boss = bs;
  }
}

/**
 * Warnpuls bei wenig Schild (v0.4.22, Phil): Solange ein eigenes Schiff 30 Schild oder weniger hat, kommt
 * regelmäßig ein leiser, dumpfer Doppelpuls (sfx shieldLow, nur auf diesem Rechner) mit einem schwachen roten
 * Randschimmer; unter 15 Schild schneller. Online zählt nur das eigene Schiff, lokal beide (der knappere zählt).
 */
function fbLowShield(dt) {
  let low = 1e9;
  for (const p of G.players) if (fbMine(p.i) && alive(p) && p.energy > 0) low = Math.min(low, p.energy);
  if (low > FB_LOW || G.phase == 'clear') {
    FB.lowT = 0.35; // erster Puls kommt kurz nach dem Absinken, nicht zugleich mit dem Treffer
    return;
  }
  FB.lowT -= dt;
  if (FB.lowT > 0) return;
  FB.lowT = low <= FB_CRIT ? FB_CRIT_BEAT : FB_LOW_BEAT;
  sfx('shieldLow', 0, true);
  fbVignette(FB_LOW_VIG);
}

/* ---------- Zeichnen ---------- */

/** Blitzt das Schiff von Pilot i gerade auf? Mehrmaliges Blinken (alle 0,05 s an/aus) statt eines Frames. */
const fbShipFlash = i => FB.flash[i] > 0 && ((FB.flash[i] * 20) | 0) % 2 == 0;

/**
 * Schildblase um Pilot p, solange er unverwundbar ist (nach Treffer, Wiedereinstieg, Bombe): dünner Ring
 * in Pilotenfarbe, der mit der Restzeit verblasst und leicht pulsiert. Kurz nach dem Treffer heller.
 */
function fbDrawShield(p) {
  if (!(p.inv > 0)) return;
  const x = lx(p.x),
    y = lx(p.y),
    fade = Math.min(1, p.inv / 0.4), // die letzten 0,4 s blendet die Blase aus
    pulse = 0.75 + 0.25 * Math.sin(tt * 18),
    hit = FB.flash[p.i] / FB_FLASH_T, // 1 direkt nach dem Treffer, dann 0
    r = 12 + hit * 3;
  gxRing(x, y, r, r * 0.92, p.c, (0.35 + 0.4 * hit) * fade * pulse);
  gxRing(x, y, r - 1.5, (r - 1.5) * 0.92, '#ffffff', (0.12 + 0.5 * hit) * fade);
  if (GX.modern) gxGlow(x, y, r + 4, p.c, 0.18 * fade * pulse);
}

/**
 * Schildanzeige am Schiff (ab v0.6.45, kräftiger ab v0.6.48, Phil): Lichtbogen aus zehn Segmenten unter dem Heck,
 * kein Rahmen. r = Radius in Spielpixeln, from/to = Winkel des Bogens (0 = rechts, PI/2 = unten), fill = links voll
 * nach rechts, gap = Lücke zwischen den Segmenten (Anteil eines Segments), w = Strichstärke, edge = dunkler Rand.
 */
const FB_ARC = { n: 10, r: 18, from: Math.PI * 0.92, to: Math.PI * 0.08, gap: 0.2, w: 3, edge: 1 };
/**
 * Zeichnet den Schildbogen von Pilot p: volle Segmente in Pilotenfarbe mit hellem Kern, das angebrochene
 * schwächer, verlorene dunkel. Nach einem Treffer blitzt der Rest weiß auf, unter FB_LOW ist er rot und pulsiert.
 * Der dunkle Rand hält ihn auf hellem Boden und zwischen Kugeln lesbar, bei Grafik "Modern" leuchtet er zusätzlich.
 * In Bonus-Etappen fehlt er, dort kosten Treffer keinen Schild.
 */
function fbDrawShieldArc(p) {
  if (!alive(p) || inBonus()) return;
  const x = lx(p.x),
    y = lx(p.y),
    A = FB_ARC,
    step = (A.to - A.from) / A.n,
    left = clamp(p.energy / 100, 0, 1) * A.n, // gefüllte Segmente, mit Bruchteil
    low = p.energy <= FB_LOW,
    col = fbShipFlash(p.i) ? '#ffffff' : low ? '#ff3030' : p.c,
    a = low ? 0.8 + 0.2 * Math.sin(tt * (p.energy <= FB_CRIT ? 16 : 10)) : 1;
  /** Strich von Segment j, w breit, an beiden Enden um ext Spielpixel verlängert. */
  const seg = (j, w, c, al, ext = 0) => {
    const e = ext / A.r,
      a0 = A.from + step * (j + A.gap / 2) + e, // der Bogen läuft von links nach rechts, also mit fallendem Winkel
      a1 = A.from + step * (j + 1 - A.gap / 2) - e;
    gxLine(x + Math.cos(a0) * A.r, y + Math.sin(a0) * A.r, x + Math.cos(a1) * A.r, y + Math.sin(a1) * A.r, w, c, al);
  };
  // Erst der ganze dunkle Grund, damit sein Rand keine Nachbarsegmente überdeckt
  for (let j = 0; j < A.n; j++) seg(j, A.w + 2 * A.edge, '#04060a', 0.85, A.edge);
  for (let j = 0; j < A.n; j++) {
    const k = clamp(left - j, 0, 1); // Füllung dieses Segments
    seg(j, A.w, '#3a4656', 0.7);
    if (!(k > 0)) continue;
    const al = a * (0.35 + 0.65 * k);
    seg(j, A.w, col, al);
    if (!low) seg(j, A.w / 3, '#ffffff', al * 0.6); // heller Kern, nicht bei Rot, sonst wirkt es rosa
    const m = A.from + step * (j + 0.5);
    if (GX.modern) gxGlow(x + Math.cos(m) * A.r, y + Math.sin(m) * A.r, 5, col, 0.3 * al);
  }
}

/**
 * Roter Rand um das Spielfeld nach einem Treffer (2D-Overlay, auch bei Grafik "Klassisch"): zieht sich
 * von außen herein und verblasst. Die Mitte bleibt frei, damit man weiter sieht, wo man fliegt.
 */
function fbDrawVignette() {
  if (FB.vig <= 0) return;
  const k = FB.vig / FB_VIG_T,
    a = FB.vigK * k * 0.7,
    g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62);
  g.addColorStop(0, 'rgba(255,40,50,0)');
  g.addColorStop(0.7, `rgba(255,40,50,${(a * 0.5).toFixed(3)})`);
  g.addColorStop(1, `rgba(255,30,40,${a.toFixed(3)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Zusatzklasse für die Pilotenkarte in der Seitenleiste: lässt den Schildbalken flackern (css .card.hit). */
const fbCardClass = i => (FB.card[i] > 0 ? ' hit' : '');
