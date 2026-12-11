/* Biostorm · Resonanz: der dritte Knopf (ab v0.4.47, Phil 2026-12-11: "A Resonanz (Gleichklang)").

   Ablauf
   - Jeder Pilot hat eine Resonanz-Leiste (p.rs, 0 bis RESO.max). Sie füllt sich durch Abschüsse (mehr mit
     hoher Kombo) und durch Schaden an verwundbaren Bossteilen, im Bosskampf zusätzlich langsam von selbst.
     Ein echter Treffer halbiert sie. Zu zweit teilen sich die Piloten die Abschüsse, deshalb zählt dort jeder
     Abschuss mehr (allein RESO.soloK davon).
   - Knopf "Resonanz" (Aktion x in BIND, js/controls.js) bei voller Leiste: Überladung für RESO.dur Sekunden
     (p.ro): Hauptwaffe feuert RESO.rate-mal so schnell (fireP in js/weapons.js), der Ladeschuss ist sofort bereit.
   - Gleichklang: Zünden beide Piloten innerhalb von RESO.sync Sekunden, wird das Energieband zur Klinge
     (G.blade): Sie reicht bis RESO.bladeDist, schneidet Wellen-Gegner und löscht Gegnerkugeln, die sie kreuzen.
   - Bosse und Mini-Bosse: keine Sonderregel. Mehr Schaden gibt es nur über die schnellere Feuerrate, und die
     trifft nur, wo der Boss gerade verwundbar ist (Panzer prallt ab). Die Klinge schont Bosse und Mini-Bosse,
     deren Taktik bzw. Koop-Zug bleibt Pflicht (Phil).

   Zustand: p.rs Leiste, p.ro Rest der Überladung, p.rsw Zeitfenster für den Gleichklang nach dem eigenen Zünden,
   G.blade Rest der Klinge. Alles liegt in G und geht so per Snapshot an den Gast, der nur zeichnet.
   Haken: killE (js/game.js) → resoKill, hurt (js/player.js) → resoHurt, Treffer am Boss (js/main.js) → resoBoss,
   weaponTick (js/weapons.js) → resoTick, drawWeaponFx (js/weapons.js) → resoDraw, Seitenleiste (js/ui.js).
   Abzeichen reso_duo, reso_boss, reso_all (gespeichert in META.reso, je Sektor ein Eintrag). */

/* ---------- Werte (Balance an einer Stelle) ---------- */

/**
 * max     Größe der Leiste
 * kill    Gewinn je Abschuss, dazu comboK je Kombo-Stufe über x1 (x8 = +105 %)
 * boss    Gewinn je Schadenspunkt an einem verwundbaren Bossteil
 * idle    Gewinn je Sekunde im Bosskampf (damit auch Taktik-Phasen ohne Schaden die Leiste füllen)
 * hurtK   Anteil, der nach einem echten Treffer bleibt
 * soloK   Lade-Faktor allein: Zu zweit teilt man sich die Abschüsse, deshalb zählt jeder einzelne dort mehr
 *         (gemessen v0.4.47: allein etwa alle 35 s, zu zweit je Pilot etwa alle 45 s eine volle Leiste)
 * dur     Sekunden Überladung und Klinge
 * rate    Feuerrate-Faktor in der Überladung
 * sync    Zeitfenster in Sekunden, in dem der Partner auch zünden muss
 * bladeDist  größter Abstand der Schiffe, bei dem die Klinge steht (logische Pixel)
 * bladeDps   Schaden je Sekunde an Wellen-Gegnern, die die Klinge berühren
 * bladeR     Gegnerkugeln so nah an der Klinge verlöschen
 */
const RESO = {
  max: 100,
  kill: 11,
  comboK: 0.15,
  boss: 0.5,
  idle: 1.5,
  hurtK: 0.5,
  soloK: 0.7,
  dur: 4,
  rate: 1.5,
  sync: 0.6,
  bladeDist: 200,
  bladeDps: 30,
  bladeR: 5
};

/** Leitfarbe der Resonanz (Leiste, Ring am Schiff, Klinge). */
const RESO_COL = '#b8a0ff';

/* ---------- Leiste füllen ---------- */

/** Fliegen gerade zwei Piloten (Partner nicht ausgeschieden)? Sonst lädt die Leiste schneller. */
const resoDuo = () => G.players.filter(p => !p.out).length > 1;

/** Füllt die Leiste von Pilot p um v (allein mit RESO.soloK). Während der eigenen Überladung lädt nichts nach. */
function resoGain(p, v) {
  if (!p || !alive(p) || p.ro > 0 || v <= 0) return;
  const was = p.rs || 0;
  p.rs = Math.min(RESO.max, was + v * (resoDuo() ? 1 : RESO.soloK));
  // Leiste gerade voll geworden: leiser Glockenton (nur auf dem Rechner, auf dem der Pilot fliegt, reicht nicht:
  // der Gastgeber spielt ihn, online hört ihn der Gast über das Ereignis mit)
  if (was < RESO.max && p.rs >= RESO.max) sfx('resoFull');
}

/** Abschuss eines Gegners durch Pilot by (aus killE): Grundwert plus Kombo-Zuschlag. */
function resoKill(by) {
  if (!by || by.i === undefined) return;
  resoGain(by, RESO.kill * (1 + (comboMult() - 1) * RESO.comboK));
}

/** Echter Treffer (aus hurt, nicht das Schrammen an der Wand): Leiste halbiert. */
function resoHurt(p) {
  if (p.rs) p.rs *= RESO.hurtK;
}

/** Summe der Lebenspunkte eines Bosses mit Teilen und Hälften (für den Schaden eines einzelnen Schusses). */
function resoBossHp(b) {
  let s = b.hp || 0;
  for (const p of b.parts || []) if (p.alive) s += p.hp || 0;
  for (const h of b.halves || []) if (h.alive) s += h.hp || 0;
  return s;
}

/** Schuss von Pilot by hat dem Boss d Lebenspunkte genommen (aus der Trefferschleife in js/main.js). */
function resoBoss(by, d) {
  if (d > 0 && d < 1e4) resoGain(by, d * RESO.boss);
}

/* ---------- Zünden, Gleichklang, Klinge ---------- */

/** Darf gerade gezündet werden? Nicht im Bonus, nicht in der Bilanz nach dem Boss. */
const resoOpen = () => G.phase != 'clear' && !inBonus();

/** Pilot p zündet die Überladung (Leiste voll). Zündet der Partner im Zeitfenster mit, entsteht der Gleichklang. */
function resoFire(p) {
  p.rs = 0;
  p.ro = RESO.dur;
  p.rsw = RESO.sync;
  p.chg = 1; // Ladeschuss sofort bereit
  sfx('reso');
  pfxNet('burst', p.x, p.y, 0.5, RESO_COL);
  metaReso(); // Auftrag/Flugschule zählen mit (js/meta.js)
  const q = G.players[1 - p.i];
  if (q && alive(q) && q.rsw > 0) resoSync(p, q);
}

/** Gleichklang: beide Überladungen frisch, die Klinge spannt sich zwischen den Schiffen. */
function resoSync(p, q) {
  p.ro = q.ro = RESO.dur;
  p.rsw = q.rsw = 0;
  G.blade = RESO.dur;
  sfx('resoSync');
  pfxNet('burst', (p.x + q.x) / 2, (p.y + q.y) / 2, 1, RESO_COL);
  metaResoSync();
}

/** Abstand der Schiffe passt für die Klinge? */
function bladeUp() {
  if (!(G.blade > 0) || G.players.length < 2) return false;
  const [a, b] = G.players;
  return alive(a) && alive(b) && Math.hypot(a.x - b.x, a.y - b.y) < RESO.bladeDist;
}

/** Die Klinge schneidet Wellen-Gegner (nicht Bosse, nicht Mini-Bosse) und löscht Gegnerkugeln, die sie kreuzt. */
function bladeCut(dt) {
  if (!bladeUp()) return;
  const [a, b] = G.players;
  for (const e of G.en) {
    if (e.dead || e.hid || e.mini || e.k == 'train' || distToBand(e.x, e.y, a, b) > e.r + 3) continue;
    e.hp -= RESO.bladeDps * dt;
    e.flash = 0.05;
    if (e.hp <= 0) killE(e, Math.hypot(e.x - a.x, e.y - a.y) < Math.hypot(e.x - b.x, e.y - b.y) ? a : b);
  }
  for (const s of G.eb) if (!s.dead && distToBand(s.x, s.y, a, b) < RESO.bladeR) s.dead = 1;
}

/** Pro Bild (aus weaponTick): Knopf abfragen, Zeiten herunterzählen, im Bosskampf langsam laden, Klinge. */
function resoTick(dt) {
  G.players.forEach((p, i) => {
    p.ro = Math.max(0, (p.ro || 0) - dt);
    p.rsw = Math.max(0, (p.rsw || 0) - dt);
    if (!alive(p)) {
      p.ro = 0; // Abschuss beendet die Überladung, die Leiste bleibt
      return;
    }
    if (G.phase == 'boss' && G.boss && !G.boss.dying && !(G.boss.intro > 0)) resoGain(p, RESO.idle * dt);
    if (IN[i].px && (p.rs || 0) >= RESO.max && !(p.ro > 0) && resoOpen()) resoFire(p);
  });
  G.blade = Math.max(0, (G.blade || 0) - dt);
  bladeCut(dt);
}

/* ---------- Zeichnen (läuft auch beim Gast, nur aus dem Spielzustand) ---------- */

/**
 * Ring um das Schiff: volle Leiste = pulsierender Ring (bereit), Überladung = schneller Kranz mit Funken,
 * dazu die Klinge im Gleichklang (aus drawWeaponFx, nach dem Energieband).
 */
function resoDraw() {
  for (const p of G.players) {
    if (!alive(p)) continue;
    const x = lx(p.x),
      y = lx(p.y);
    if (p.ro > 0) {
      // Überladung: drei kreisende Lichtpunkte und ein heller Schein, der in der letzten Sekunde flackert
      const fade = p.ro < 1 ? 0.5 + 0.5 * Math.sin(tt * 40) : 1;
      for (let j = 0; j < 3; j++) {
        const a = tt * 9 + (j * TAU) / 3;
        gxRect(snap(x + Math.cos(a) * 10) - 0.5, snap(y + Math.sin(a) * 10) - 0.5, 1, 1, '#ffffff', fade);
      }
      gxRing(x, y, 10, 10, RESO_COL, 0.6 * fade);
      gxGlow(x, y, 20, RESO_COL, 0.55 * fade);
    } else if ((p.rs || 0) >= RESO.max) {
      // Bereit: ruhig atmender Ring in der Resonanzfarbe
      const pulse = 0.5 + 0.5 * Math.sin(tt * 6);
      gxRing(x, y, 9 + pulse, 9 + pulse, RESO_COL, 0.35 + 0.3 * pulse);
      gxGlow(x, y, 12, RESO_COL, 0.25 + 0.2 * pulse);
    }
  }
  if (!bladeUp()) return;
  // Klinge: breiter, flirrender Strahl mit weißem Kern, an den Enden ein Lichtknoten an jedem Schiff
  const [a, b] = G.players,
    ax = lx(a.x),
    ay = lx(a.y),
    bx = lx(b.x),
    by = lx(b.y),
    fade = G.blade < 1 ? 0.5 + 0.5 * Math.sin(tt * 40) : 1,
    flick = 0.75 + 0.25 * Math.sin(tt * 55);
  gxGlowLine(ax, ay, bx, by, 6, RESO_COL, 0.7 * fade);
  gxLine(ax, ay, bx, by, 2.5, RESO_COL, 0.8 * flick * fade, true);
  gxLine(ax, ay, bx, by, 1, '#ffffff', 0.95 * fade, true);
  // Wandernde Wellenknoten zeigen den Gleichklang
  for (let j = 0; j < 4; j++) {
    const k = (tt * 1.6 + j / 4) % 1;
    gxGlow(ax + (bx - ax) * k, ay + (by - ay) * k, 6, '#ffffff', 0.6 * fade);
  }
  gxGlow(ax, ay, 10, RESO_COL, 0.7 * fade);
  gxGlow(bx, by, 10, RESO_COL, 0.7 * fade);
}
