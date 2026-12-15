/* Biostorm · Kristallweber (Mini-Boss der Echogrotte, LV 9), ab v0.6.14 "Netzfalle"
   Vorher kannte er nur ein Muster (pendeln, Querfaden, Splitterfächer) und öffnete sich beim Singen von selbst;
   allein lohnte die Stimmgabel nicht. Jetzt kämpft er in drei Phasen nach seiner Energie:
   1. Pendeln (über WEAVER.st2): hängt an zwei klingenden Fäden und pendelt, spannt Kristallfäden quer über das Feld
      (nur die Lücke ist frei, Schüsse prallen ab), spuckt im Takt Splitterfächer und ruft Schallflatterer.
   2. Netz (bis WEAVER.st3): Er webt ein Radnetz vor seinen Leib. Am unteren Rand des Netzes prallen alle Schüsse ab,
      nur durch eine Lücke (Maschen ohne Fäden), die im Takt unter die leuchtende Zinke pendelt, kommt man an die
      Stimmgabel. Dazu spannt er zwei Querfäden
      mit versetzten Lücken auf einmal und spuckt Klebeballen, die ein Schiff kurz einspinnen (bremsen).
   3. Abseilen: Ein Haltefaden reißt. Er huscht oben zum Piloten (eine Warnspur aus Leuchtpunkten zeigt die Fallinie),
      stürzt am letzten Faden ins Feld, hängt dort und schreit Ringe im Takt (im leisen Schlag durchfliegen), dann
      klettert er wieder hoch. Kokons an der Decke platzen nach kurzer Zeit zu Schallflatterern, wenn man sie nicht
      abschießt.
   Koop-Zug Stimmgabel (Pflicht, Werte in COOP_MINI.weaver): Die beiden Zinken auf seinem Rücken leuchten
   abwechselnd im Takt. Nur Treffer auf die leuchtende Zinke zählen, und zwar abwechselnd links und rechts (zu zweit
   vom jeweils anderen Piloten). need solche Treffer hintereinander sprengen den Panzer: Er liegt offen (zu zweit mit
   Schadenszuschlag, allein ohne). Ohne den Zug schluckt der Panzer fast alles (armor): sehr zäh.
   An jeder Phasenschwelle wird die Energie festgehalten: Er kreischt (unverwundbar, Zinken ruhen) und beginnt die
   nächste Phase. So überspringt man keine Phase.
   Alles liegt im Gegner-Datensatz e (läuft so über G.en auch beim Gast): st Phase, ph Zustand, pt Zustandszeit,
   sw Pendeluhr, nt Netz gewebt (0..1), gb Klebeballen, glue Einspinnzeit je Pilot, dx/dy Ziel des Sturzes,
   chain/last/lastBy Kette der Stimmgabel, lit/litAge leuchtende Zinke, prF Aufblitzen der Zinken.
   Kokons sind eigene Gegner (k 'wcoc'). Querfäden und Schrei-Ringe nutzen G.ech (js/echo.js).
   Globale Namen mit weaver/WEAVER_ (Sprites en_weaver/en_weaverOpen in js/echoart.js, Schreier-Variante in
   js/howlart.js). Anbindung über SEC_EXT (js/sector.js): mini, upd, hit, kill, draw, update, post, below, above,
   botDanger. Ziel und Feuer an der Stimmgabel kennt der Bot aus tools/balance.mjs (miniGoal → weaverBotGoal,
   miniFire → weaverBotFire). */

/* ---------- Werte ---------- */

/**
 * Phasen und Angriffe. Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * st2/st3: Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt; surge: so lange kreischt er beim Wechsel.
 * hp: Faktor auf die Energie allein, duoHp zu zweit (statt COOP_HP).
 * armor/armorDuo: Schadensanteil, der geschlossen durch den Panzer geht (allein / zu zweit).
 * swing: Pendeln (ax Breite, sp Tempo, y Höhe). fan: Splitterfächer alle fan Schläge (Zahl der Splitter fanN).
 * call: Abstand der Schallflatterer (0 = keine). web: Abstand der Querfäden (0 = keine), zu zweit gespannt in Phase 2.
 * net: Radnetz in Phase 2 (rx/ry Halbachsen des Randes, weave so lange webt er es, gap halbe Breite der Lücke im
 *   Winkel, sweep wie weit sie zur Seite pendelt; die Zinken liegen bei etwa ±0,18).
 * glue: Klebeballen in Phase 2 (every Abstand, v Tempo, r Radius, time Einspinnzeit, slow Restbewegung).
 * drop: Abseilen in Phase 3 (every Abstand, mark Warnspur, fall Sturz, hang Hängen, climb Hochklettern, yMin/yMax
 *   Sturztiefe, ring Schrei-Ring alle ring Schläge mit v Tempo, max Reichweite, dmg Schaden).
 * coc: Kokons in Phase 3 (every Abstand, hatch bis zum Schlüpfen, n Flatterer je Kokon).
 */
const WEAVER = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.5,
  hp: 1.9, // v0.6.37: allein × 0,85, Phil: Solo etwas zu schwer (vorher 2,2)
  duoHp: 4.2,
  armor: 0.05,
  armorDuo: 0.04,
  swing: { ax: [0, 120, 24, 130], sp: [0, 0.42, 0.5, 0.6], y: [0, 125, 135, 115] },
  fan: [0, 3, 4, 4],
  fanN: [0, 5, 5, 7],
  call: [0, 10, 14, 0],
  web: [0, 8, 11, 0],
  net: { rx: 210, ry: 118, weave: 1.0, gap: 0.2, sweep: 0.3 },
  glue: { every: 3.4, v: 150, r: 9, time: 1.4, slow: 0.4 },
  drop: { every: 5.5, mark: 1.1, fall: 0.35, hang: 2.6, climb: 1.2, yMin: 300, yMax: 420, ring: 2, v: 170, max: 430, dmg: 16 },
  coc: { every: 8, hatch: 4.5, n: 2 }
};

/* Koop-Zug Stimmgabel (js/coop.js wertet nur META.minico aus): prongX/prongY Lage der Zinken zur Körpermitte, prongR
   Trefferradius, need abwechselnde Treffer je Phase, litBeats Schläge je Zinke je Phase, openDuo/openSolo Öffnung
   danach (s), dmg Schadensfaktor offen zu zweit, dmgSolo allein, rest Pause der Zinken nach der Öffnung,
   lapse: so lange (s) hält die Kette ohne zählenden Treffer, danach verklingt sie; grace: so lange nach dem Wechsel
   klirren Treffer auf die nun dunkle Zinke ohne Folgen (die Schüsse waren schon unterwegs), danach kostet so ein
   Treffer ein Glied der Kette (nur zu zweit); side: so weit (px) muss der Schütze zur Seite der leuchtenden Zinke
   stehen, damit sein Treffer zählt. */
COOP_MINI.weaver = {
  prongX: 38,
  prongY: -12,
  prongR: 19,
  need: [0, 3, 3, 3],
  litBeats: [0, 3, 4, 3],
  grace: 0.45,
  side: 10,
  openDuo: 3.6,
  openSolo: 3.6,
  dmg: 1.6,
  dmgSolo: 3.2,
  rest: 1.2,
  lapse: 5.5
};
COOP_KINDS.push('weaver');

// Grundwerte wie in ENEMY (js/game.js); die Energie wächst mit bal().hp und WEAVER.hp/duoHp
ENEMY.weaver = { r: 30, hp: 60, val: 120, pts: 3000, drop: 1 };
// Kokon an der Decke (Phase 3): schießt man ihn nicht ab, schlüpfen Schallflatterer
ENEMY.wcoc = { r: 12, hp: 5, val: 6, pts: 200, drop: 0 };

/* ---------- Kleine Helfer ---------- */

/** Der erste lebende Kristallweber (oder null). */
const weaverFind = () => G.en.find(e => e.k == 'weaver' && !e.dead) || null;

/** Neuen Zustand setzen. */
function weaverPhase(e, ph) {
  e.ph = ph;
  e.pt = 0;
}

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function weaverGate(e) {
  if (e.st == 1) return e.max * WEAVER.st2;
  if (e.st == 2) return e.max * WEAVER.st3;
  return 0;
}

/** Lage der Zinke s (0 links, 1 rechts) der Stimmgabel auf dem Rücken des Webers. */
const weaverProng = (e, s) => ({ x: e.x + (s ? 1 : -1) * COOP_MINI.weaver.prongX, y: e.y + COOP_MINI.weaver.prongY });

/** Steht das Radnetz (Phase 2, gewebt, nicht aufgerissen)? */
const weaverNetUp = e => e.st == 2 && e.nt > 0.5 && !(e.open > 0) && e.ph != 'surge';

/**
 * Mitte der Lücke im Radnetz zur Grottenuhr clock (Winkel am unteren Rand, π/2 = genau unter ihm). Die Lücke
 * pendelt im Takt der Stimmgabel: Während die linke Zinke leuchtet, schwingt sie unter die linke Zinke und zurück,
 * dann unter die rechte. So zeigt die Lücke den Weg, aber nur ein Schuss genau durch die Masche kommt an.
 */
function weaverGap(clock) {
  const lb = COOP_MINI.weaver.litBeats[2],
    ph = (clock / (ECHO_BEAT * lb * 2)) * Math.PI * 2;
  return Math.PI / 2 + WEAVER.net.sweep * Math.sin(ph);
}

/** Liegt der Winkel a (am unteren Netzrand) in der Lücke zur Grottenuhr clock? */
function weaverInGap(a, clock) {
  return Math.abs(a - weaverGap(clock)) < WEAVER.net.gap;
}

/** Winkel am Netzrand, unter dem ein senkrecht steigender Schuss bei x den Rand kreuzt (oder null, wenn er vorbeigeht). */
function weaverRimAng(e, x) {
  const u = (x - e.x) / WEAVER.net.rx;
  return Math.abs(u) < 1 ? Math.acos(u) : null;
}

/* ---------- Erscheinen ---------- */

/** Mini-Boss der Echogrotte erzeugen. Energie zu zweit über WEAVER.duoHp statt COOP_HP (e.max ist dann schon gesetzt). */
function weaverSpawn() {
  const e = mkE('weaver', { x: W / 2, y: -90, t: 0, mini: 1, st: 1, ph: 'move', pt: 0, sw: 0, open: 0 });
  Object.assign(e, { webT: 3, callT: WEAVER.call[1], beats: 3, nt: 0, gb: [], glue: [0, 0], glueT: 2, cocT: 3, drT: 3, ringB: 0 });
  Object.assign(e, { chain: 0, last: -1, lastBy: -1, lit: -1, litAge: 0, prF: [0, 0] });
  e.hp *= G.players.length > 1 ? WEAVER.duoHp : WEAVER.hp;
  e.max = e.hp;
  G.en.push(e);
}

/* ---------- Bewegung und Angriffe (aus sectorUpdEnemy über SEC_EXT.upd) ---------- */

/** Ein Bild des Kristallwebers. Gibt immer true zurück (Bewegung ist erledigt). */
function weaverUpd(e, dt) {
  const C = COOP_MINI.weaver,
    st = e.st;
  e.t += dt;
  e.pt += dt;
  for (let j = 0; j < 2; j++) {
    if (e.prF[j] > 0) e.prF[j] -= dt;
    if (e.glue[j] > 0) e.glue[j] -= dt;
  }

  // Phase vorbei? Energie auf der Schwelle festhalten, kreischen
  const gate = weaverGate(e);
  if (gate && e.hp <= gate && e.ph != 'surge') {
    e.hp = gate;
    weaverSurge(e);
  }

  // Offen nach der Stimmgabel: zählt herunter, danach schließt sich der Panzer wieder
  if (e.open > 0) {
    e.open -= dt;
    if (e.open <= 0) {
      e.open = 0;
      sfx('lock');
    }
  }

  // Bewegung je Zustand
  if (e.ph == 'surge') weaverSurgeTick(e, dt);
  else if (st == 3 && e.ph != 'move') weaverDropTick(e, dt);
  else weaverSwing(e, dt);

  weaverFork(e, dt); // Stimmgabel (Koop-Zug)

  // Schaden: offen nach der Stimmgabel voll (zu zweit mit Zuschlag), geschlossen nur durch den Panzer
  // (beim Kreischen prallt alles ab, siehe hit)
  const duo = coopDuo();
  e.dmgK = e.open > 0 ? (e.resDuo ? C.dmg : C.dmgSolo) : duo ? WEAVER.armorDuo : WEAVER.armor;

  if (e.ph == 'surge' || e.y < 60) return true;
  weaverAttacks(e, dt);
  return true;
}

/** Pendeln an den Fäden. Offen schwingt er kaum (man soll ihn treffen können), läuft die Kette, hält ihn die Schwingung fester. */
function weaverSwing(e, dt) {
  const S = WEAVER.swing,
    st = e.st;
  e.sw += dt * S.sp[st] * (e.open > 0 ? 0.25 : e.chain ? 0.55 : 1);
  const tx = W / 2 + Math.sin(e.sw) * S.ax[st];
  e.x += (tx - e.x) * Math.min(1, dt * 3);
  e.y += (S.y[st] - e.y) * Math.min(1, dt * 1.1);
  // Netz weben (Phase 2): wächst nach, sobald er wieder geschlossen ist
  if (st == 2 && !(e.open > 0)) e.nt = Math.min(1, e.nt + dt / WEAVER.net.weave);
}

/** Angriffe je Phase: Querfäden, Splitterfächer, Flatterer, Klebeballen, Abseilen, Kokons. */
function weaverAttacks(e, dt) {
  const st = e.st,
    S = G.ech,
    D = bal().fire;
  // Querfäden über den Piloten (Phase 1 einer, Phase 2 zwei mit versetzten Lücken)
  if (WEAVER.web[st] && S && (e.webT -= dt) <= 0 && !S.threads.length) {
    e.webT = WEAVER.web[st] / Math.min(1.4, D * 0.8);
    const p = target(e.x, e.y),
      y0 = clamp(p.y - 70, e.y + 150, H - 120),
      g0 = R(130, W - 130);
    S.threads.push({ y: y0, gx: g0, gw: WEB.gap, t: 0 });
    if (st == 2) {
      // Zweiter Faden höher, Lücke auf der anderen Seite (Slalom)
      const g1 = g0 < W / 2 ? R(W / 2 + 60, W - 130) : R(130, W / 2 - 60);
      S.threads.push({ y: y0 - 110, gx: g1, gw: WEB.gap, t: -0.3 });
    }
    sfx('charge');
  }
  // Splitterfächer im Takt (nicht offen, nicht beim Abseilen)
  if (echoBeat() && !(e.open > 0) && e.ph == 'move' && --e.beats <= 0) {
    e.beats = WEAVER.fan[st];
    if (G.eb.length < waveShotCap() + 10) {
      const p = target(e.x, e.y),
        a = Math.atan2(p.y - e.y, p.x - e.x),
        n = WEAVER.fanN[st];
      for (let j = 0; j < n; j++) eShot(e.x, e.y + 20, a + (j - (n - 1) / 2) * 0.2, ebs() * 0.85);
    }
  }
  // Schallflatterer von den Seiten
  if (WEAVER.call[st] && (e.callT -= dt) <= 0) {
    e.callT = WEAVER.call[st];
    for (const s of [-1, 1])
      G.en.push(mkE('flutter', { x: W / 2 + s * 260, x0: W / 2 + s * 260, y: -20, t: 0, ph: s, vy: 90, vis: 1, beats: 3 }));
  }
  // Klebeballen (Phase 2): langsam, gezielt, abschießbar
  if (st == 2 && !(e.open > 0) && (e.glueT -= dt) <= 0) {
    e.glueT = WEAVER.glue.every / Math.min(1.3, D * 0.75);
    const p = target(e.x, e.y),
      a = Math.atan2(p.y - e.y, p.x - e.x);
    e.gb.push({ x: e.x, y: e.y + 24, vx: Math.cos(a) * WEAVER.glue.v, vy: Math.sin(a) * WEAVER.glue.v, t: 0 });
    sfx('split');
  }
  weaverGlueTick(e, dt);
  // Phase 3: Abseilen und Kokons
  if (st == 3) {
    if (e.ph == 'move' && !(e.open > 0) && (e.drT -= dt) <= 0) weaverMark(e);
    if ((e.cocT -= dt) <= 0) {
      e.cocT = WEAVER.coc.every;
      for (const s of [-1, 1]) {
        const x = clamp(e.x + s * R(150, 260), 90, W - 90);
        G.en.push(mkE('wcoc', { x, y: -14, ty: R(110, 190), t: 0 }));
      }
      sfx('creak');
    }
  }
}

/** Klebeballen fliegen, platzen an Schüssen und spinnen getroffene Schiffe ein. */
function weaverGlueTick(e, dt) {
  const Gl = WEAVER.glue;
  for (const g of e.gb) {
    g.t += dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    for (const b of G.pb)
      if (!b.dead && Math.hypot(b.x - g.x, b.y - g.y) < Gl.r + 4) {
        b.dead = 1;
        g.dead = 1;
        pfxNet('clink', g.x, g.y);
        break;
      }
    if (g.dead) continue;
    for (const p of G.players)
      if (alive(p) && Math.hypot(p.x - g.x, p.y - g.y) < Gl.r + 8) {
        g.dead = 1;
        e.glue[p.i] = Gl.time;
        sfx('freeze');
        pfxNet('burst', p.x, p.y, 0.5, '#e8d8ff');
        break;
      }
    if (g.y > H + 20 || g.x < -20 || g.x > W + 20) g.dead = 1;
  }
  e.gb = e.gb.filter(g => !g.dead);
}

/** Phasenwechsel: Energie steht auf der Schwelle, alles Angefangene verfällt, er kreischt. */
function weaverSurge(e) {
  weaverPhase(e, 'surge');
  e.open = 0;
  e.chain = 0;
  e.last = -1;
  e.lastBy = -1;
  e.nt = 0;
  e.gb = [];
  if (G.ech) G.ech.threads = [];
  sfx(e.st == 1 ? 'bossRage' : 'bossRoar');
  pfxNet('burst', e.x, e.y, 1.4, '#ffd8f8');
  addShake(4);
}

/** Kreischen: zittert, steigt zur Höhe der neuen Phase, dann beginnt sie. */
function weaverSurgeTick(e, dt) {
  e.x += Math.sin(e.t * 50) * 1.5;
  e.y += (WEAVER.swing.y[Math.min(3, e.st + 1)] - e.y) * Math.min(1, dt * 2);
  if (e.pt > WEAVER.surge) {
    e.st = Math.min(3, e.st + 1);
    weaverPhase(e, 'move');
    // Die neue Phase zeigt sich gleich: Netz wird gewebt, bzw. der erste Sturz kommt bald
    e.webT = 1.2;
    e.glueT = 2;
    e.drT = 1.2;
    e.cocT = 2.5;
    e.beats = 2;
    if (e.st == 3) sfx('crack'); // ein Haltefaden reißt
  }
}

/* ---------- Phase 3: Abseilen ---------- */

/** Fallinie wählen: über dem nächsten Piloten, Sturztiefe knapp über ihm. */
function weaverMark(e) {
  const D = WEAVER.drop,
    p = target(e.x, e.y);
  e.dx = clamp(p.x, 110, W - 110);
  e.dy = clamp(p.y - 150, D.yMin, D.yMax);
  e.y0 = e.y;
  weaverPhase(e, 'mark');
  sfx('warn');
}

/** Ablauf des Abseilens: zur Fallinie huschen → stürzen → hängen und schreien → hochklettern. */
function weaverDropTick(e, dt) {
  const D = WEAVER.drop;
  switch (e.ph) {
    case 'mark':
      // Oben zur Fallinie huschen (die Warnspur steht schon)
      e.x += (e.dx - e.x) * Math.min(1, dt * 5);
      e.y += (WEAVER.swing.y[3] - e.y) * Math.min(1, dt * 3);
      if (e.pt > D.mark) {
        e.x = e.dx;
        e.y0 = e.y;
        weaverPhase(e, 'fall');
        sfx('flutter');
      }
      break;
    case 'fall': {
      // Am Faden hinab, immer schneller (k²)
      const k = Math.min(1, e.pt / D.fall);
      e.y = e.y0 + (e.dy - e.y0) * k * k;
      if (k >= 1) {
        addShake(3);
        pfxNet('burst', e.x, e.y + 20, 0.9, '#ff8af0');
        e.ringB = 0;
        weaverPhase(e, 'hang');
      }
      break;
    }
    case 'hang':
      // Hängt und schreit: Ringe im Takt (sie schaden nur im lauten Teil des Schlags, js/echo.js)
      e.x = e.dx + Math.sin(e.t * 3) * 6;
      if (echoBeat() && !(e.open > 0) && e.ringB-- <= 0 && G.ech) {
        e.ringB = D.ring - 1;
        G.ech.waves.push({ x: e.x, y: e.y + 18, r: 10, v: D.v, max: D.max, dmg: D.dmg, hit: [0, 0] });
        sfx('toll');
      }
      // Offen bleibt er hängen, bis der Panzer wieder zu ist
      if (e.pt > D.hang && !(e.open > 0)) weaverPhase(e, 'climb');
      break;
    case 'climb':
      e.y += (WEAVER.swing.y[3] - e.y) * Math.min(1, dt * 2.5);
      if (e.pt > D.climb) {
        // Pendeluhr so stellen, dass er ohne Sprung weiterpendelt
        e.sw = Math.asin(clamp((e.x - W / 2) / WEAVER.swing.ax[3], -1, 1));
        e.drT = D.every / Math.min(1.3, bal().fire * 0.75);
        weaverPhase(e, 'move');
      }
      break;
  }
}

/** Kokon: sinkt an seinem Faden herab, pulsiert und platzt nach coc.hatch Sekunden zu Schallflatterern. */
function weaverUpdCoc(e, dt) {
  e.t += dt;
  e.y += (e.ty - e.y) * Math.min(1, dt * 1.5);
  if (e.t > WEAVER.coc.hatch) {
    e.dead = 1;
    for (let j = 0; j < WEAVER.coc.n; j++) {
      const s = j ? 1 : -1;
      G.en.push(mkE('flutter', { x: e.x + s * 12, x0: e.x + s * 12, y: e.y, t: 0, ph: s, vy: 90, vis: 1, beats: 3 }));
    }
    sfx('crack');
    pfxNet('burst', e.x, e.y, 0.6, '#e8d8ff');
  }
  return true;
}

/* ---------- Koop-Zug Stimmgabel ---------- */

/**
 * Stimmgabel: Die Zinken leuchten abwechselnd je litBeats Schläge lang. Nur ein Treffer auf die leuchtende Zinke
 * zählt, und zwar nur, wenn er die Seite wechselt (links, rechts, links …) und zu zweit vom anderen Piloten kommt
 * als der vorige. need solche Treffer hintereinander sprengen den Panzer. Zu zweit kostet ein Treffer auf die dunkle
 * Zinke ein Glied der Kette (außer kurz nach dem Wechsel, grace); kommt lapse Sekunden lang kein zählender Treffer,
 * verklingt die Kette. Die Zinken prüft diese Funktion selbst (sie liegen außerhalb des Leibs, main.js sähe sie nicht).
 */
function weaverFork(e, dt) {
  const C = COOP_MINI.weaver,
    S = G.ech;
  if (!S) return;
  if (e.prRest > 0) e.prRest -= dt;
  const lb = C.litBeats[e.st],
    lit = Math.floor(S.beat / lb) % 2,
    quiet = e.open > 0 || e.prRest > 0 || e.y < 60 || e.ph == 'surge' || e.ph == 'fall';
  e.lit = quiet ? -1 : lit;
  e.litAge = S.clock % (ECHO_BEAT * lb);
  // Die Kette verklingt, wenn zu lange kein zählender Treffer kommt
  if (e.chain && (e.chainT = (e.chainT || 0) + dt) > C.lapse) {
    e.chain = 0;
    e.last = -1;
    e.lastBy = -1;
    sfx('no');
  }
  for (const b of G.pb) {
    if (b.dead) continue;
    for (const s of [0, 1]) {
      const P = weaverProng(e, s);
      if (Math.hypot(b.x - P.x, b.y - P.y) > C.prongR + 3) continue;
      b.dead = 1;
      e.prF[s] = 0.12;
      // Ruhende Zinke: der Schuss klirrt nur ab. Dunkle Zinke: zu zweit kostet er nach der Nachsicht ein Glied der
      // Kette (allein nicht: Streuschüsse der Kanone träfen sonst ständig die andere Zinke)
      if (quiet || s != lit) {
        if (!quiet && coopDuo() && e.chain > 0 && e.litAge > C.grace) {
          e.chain--;
          e.last = e.chain ? 1 - e.last : -1;
          sfx('no');
        }
        pfxNet('clink', b.x, b.y);
        break;
      }
      sfx('chime');
      pfxNet('burst', P.x, P.y, 0.4, '#ff8af0');
      // Zählt nur, wenn der Schütze auf der Seite der leuchtenden Zinke steht (Dauerfeuer aus der Mitte trifft
      // mit Streuschüssen beide Zinken und soll den Zug nicht nebenbei auslösen)
      if (b.o && (b.o.x - e.x) * (s ? 1 : -1) < C.side) break;
      // Zählt nur der erste Treffer je Seitenwechsel, zu zweit abwechselnd von beiden Piloten
      const by = coopShooter(b);
      if (s == e.last || (coopDuo() && by == e.lastBy)) break;
      e.chain++;
      e.chainT = 0;
      e.last = s;
      e.lastBy = by;
      e.prF[s] = 0.35; // zählender Treffer: Zinke gleißt länger
      if (e.chain >= C.need[e.st]) weaverResonate(e);
      break;
    }
  }
}

/** Die Schwingung sprengt den Panzer: offen, zu zweit mit Schadenszuschlag; das Netz reißt, die Zinken ruhen. */
function weaverResonate(e) {
  const C = COOP_MINI.weaver,
    duo = coopDuo();
  e.chain = 0;
  e.last = -1;
  e.lastBy = -1;
  e.open = duo ? C.openDuo : C.openSolo;
  e.resDuo = duo ? 1 : 0;
  e.prRest = e.open + C.rest;
  e.nt = 0; // das Radnetz zerreißt mit dem Panzer
  e.gb = [];
  sfx('shatter');
  addShake(3);
  pfxNet('burst', e.x, e.y, 1.4, '#ffd8f8');
  coopMark(e);
}

/* ---------- Pro Bild nach den Gegnern (SEC_EXT.update) ---------- */

/**
 * Abprall am unteren Rand des Radnetzes (Phase 2), vor der Bewegung der Schüsse wie die übrigen Abpraller der
 * Grotte (js/echo.js): Wer den Rand außerhalb einer Lücke kreuzt, prallt zurück (zählt als Abpraller).
 */
function weaverUpdate(dt) {
  const e = weaverFind();
  if (!e || !weaverNetUp(e)) return;
  const N = WEAVER.net;
  for (const b of G.pb) {
    if (b.dead || !(b.vy < 0)) continue;
    const nx = b.x + b.vx * dt,
      ny = b.y + b.vy * dt,
      q0 = ((b.x - e.x) / N.rx) ** 2 + ((b.y - e.y) / N.ry) ** 2,
      q1 = ((nx - e.x) / N.rx) ** 2 + ((ny - e.y) / N.ry) ** 2;
    if (!(q0 > 1 && q1 <= 1 && ny > e.y)) continue; // kreuzt den unteren Rand in diesem Bild nicht
    const a = Math.atan2((ny - e.y) / N.ry, (nx - e.x) / N.rx);
    if (weaverInGap(a, G.ech.clock)) continue; // durch die Lücke
    b.vy = -b.vy;
    b.bn = (b.bn || 0) + 1;
    b.bf = ECHO_BOUNCE.flash;
    if (b.bn > ECHO_BOUNCE.max) b.dead = 1;
    if (Math.random() < 0.4) pfxNet('clink', b.x, b.y);
  }
}

/** Eingesponnene Schiffe kommen kaum vom Fleck (nach der Bewegung, wie das Netz der Brutmutter). */
function weaverPost(p) {
  const e = weaverFind();
  if (!e || !(e.glue[p.i] > 0)) return;
  const k = WEAVER.glue.slow;
  p.x = p.ox + (p.x - p.ox) * k;
  p.y = p.oy + (p.y - p.oy) * k;
}

/* ---------- Zeichnen ---------- */

/** Kristallweber zeichnen: Haltefäden, Radnetz, Leib (offen glühend), Stimmgabel mit leuchtender Zinke, Klebeballen. */
function weaverDraw(e) {
  const x = lx(e.x),
    y = lx(e.y),
    fl = e.flash > 0,
    open = e.open > 0;
  // Haltefäden zur Decke: zwei, in Phase 3 nur noch einer (beim Sturz gespannt und hell)
  const top = 0;
  if (e.st < 3)
    for (const s of [-1, 1]) {
      const bx = x + s * 10;
      gxLine(bx, y - 10, bx + s * 6, top, 1, '#e8d8ff', 0.55);
      gxGlowLine(bx, y - 10, bx + s * 6, top, 2, '#c89aff', 0.25);
    }
  else {
    const taut = e.ph == 'fall' || e.ph == 'hang';
    gxLine(x, y - 10, x, top, taut ? 1.4 : 1, taut ? '#ffd8f8' : '#e8d8ff', taut ? 0.9 : 0.6);
    gxGlowLine(x, y - 10, x, top, 3, '#ff8af0', taut ? 0.45 : 0.2);
    // Abgerissener zweiter Faden baumelt am Rücken
    gxLine(x + 8, y - 10, x + 12 + Math.sin(e.t * 2) * 3, y - 34, 0.8, '#e8d8ff', 0.4);
  }
  if (e.st == 2 && e.nt > 0) weaverDrawNet(e, x, y);
  // Kreischen: Leib flackert hell
  if (e.ph == 'surge' && ((tt * 16) | 0) % 2) gxGlow(x, y, 40, '#ffd8f8', 0.8);
  if (open) gxGlow(x, y, 34, e.resDuo ? '#ffffff' : '#ff8af0', 0.5 + 0.2 * Math.sin(tt * 9));
  spr(nestSpr(open ? 'en_weaverOpen' : 'en_weaver'), e.x, e.y, { sh: 8, fl }); // Schreier-Variante: js/howlart.js
  weaverDrawFork(e, x, y);
  // Klebeballen: bleicher Knäuel aus Kristallfäden
  for (const g of e.gb) {
    const gx = lx(g.x),
      gy = lx(g.y);
    gxGlow(gx, gy, 9, '#c89aff', 0.5);
    gxCircle(gx, gy, 4, '#e8d8ff', 0.95);
    for (let k = 0; k < 6; k++) {
      const a = k + g.t * 3;
      gxLine(gx, gy, gx + Math.cos(a) * 7, gy + Math.sin(a) * 7, 0.6, '#ffffff', 0.8);
    }
  }
  return true;
}

/**
 * Radnetz: Speichen vom Leib zum Rand, drei Ringe; in der Lücke fehlen alle Fäden, ihre Ränder tragen helle
 * Knoten (auch bei "Klassisch" sichtbar). Beim Weben wachsen die Fäden von innen nach außen.
 */
function weaverDrawNet(e, x, y) {
  const N = WEAVER.net,
    rx = lx(N.rx),
    ry = lx(N.ry),
    k = e.nt,
    S = echoState(),
    gap = S ? weaverGap(S.clock) : Math.PI / 2,
    inGap = a => Math.abs(a - gap) < N.gap,
    pt = (a, r) => [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r],
    // Netz nur in der unteren Hälfte dicht (dort prallen die Schüsse ab), oben ein paar Speichen zur Decke
    A0 = -0.15,
    A1 = Math.PI + 0.15;
  // Speichen
  for (let j = 0; j <= 14; j++) {
    const a = A0 + ((A1 - A0) * j) / 14;
    if (inGap(a)) continue;
    const [px, py] = pt(a, k);
    gxLine(x, y, px, py, 0.7, '#e8d8ff', 0.5);
  }
  // Ringe (der äußere ist die Abprallkante und leuchtet stärker)
  for (const r of [0.45, 0.75, 1]) {
    if (r > k + 0.01) continue;
    let prev = null;
    for (let j = 0; j <= 40; j++) {
      const a = A0 + ((A1 - A0) * j) / 40,
        p = pt(a, r);
      if (prev && !inGap(a) && !inGap(a - (A1 - A0) / 40)) {
        gxLine(prev[0], prev[1], p[0], p[1], r == 1 ? 1.1 : 0.7, r == 1 ? '#f2eaff' : '#e8d8ff', r == 1 ? 0.85 : 0.5);
        if (r == 1) gxGlowLine(prev[0], prev[1], p[0], p[1], 3, '#c89aff', 0.35);
      }
      prev = p;
    }
  }
  // Ränder der Lücke: helle Knoten am Netzrand, dazu eine gepunktete Spur durch die Masche bis zum Leib
  if (k > 0.5) {
    for (const s of [-1, 1]) {
      const [px, py] = pt(gap + s * N.gap, 1);
      coopSpot(px, py, 2.2, '#ffd8f8', 0.95);
    }
    for (let r = 0.35; r < 1; r += 0.12) {
      const [px, py] = pt(gap, r);
      gxRect(px - 0.5, py - 0.5, 1, 1, '#ffd8f8', 0.7);
    }
  }
}

/** Stimmgabel: Stiel und zwei Zinken; die leuchtende Zinke schwingt sichtbar, die Kette als Lichtpunkte am Stiel. */
function weaverDrawFork(e, x, y) {
  const C = COOP_MINI.weaver;
  for (const s of [0, 1]) {
    const P = weaverProng(e, s),
      px = lx(P.x),
      py = lx(P.y),
      on = e.lit == s,
      hitF = e.prF[s] > 0,
      wob = on ? Math.sin(tt * 70) * 0.7 : 0;
    // Stiel und Zinke: ein kräftiger Kristallstab mit Spitze, dunkel in Ruhe, gleißend, wenn er leuchtet
    gxLine(x + (s ? 6 : -6), y - 8, px + wob, py + 4, 1.5, '#8a6ac0', 0.9);
    gxRect(px - 1.5 + wob, py - 8, 3, 12, on ? '#ffd8f8' : '#4a3a6a', 1);
    gxCircle(px + wob, py - 8, 2, on ? '#ffffff' : '#6a4a9a', 1);
    // Leuchtende Zinke: fester Ring plus ein Ring, der im Takt pulsiert, und drei Lichtpunkte darunter, die auf die
    // Zinke zeigen (alles feste Pixel, auch bei "Klassisch" sichtbar); der Lichthof wächst mit der Kette
    if (on) {
      const beatK = echoState() ? 1 - (echoState().clock % ECHO_BEAT) / ECHO_BEAT : 0;
      coopSpot(px, py - 3, 2.4 + e.chain * 0.5, '#ff8af0', 0.6);
      gxRing(px, py - 3, 8, 8, '#ffd8f8', 0.95);
      gxRing(px, py - 3, 10 + beatK * 3, 10 + beatK * 3, '#ff8af0', 0.4 + 0.5 * beatK);
      for (let j = 1; j <= 3; j++) gxRect(px - 1, py + 8 + j * 5, 2, 2, '#ff8af0', 1 - j * 0.2);
    }
    // Treffer: weißer Blitz an der Zinke; ein zählender Treffer (längeres prF) zieht zusätzlich einen weiten Ring auf
    if (hitF) {
      const good = e.prF[s] > 0.15;
      gxCircle(px, py - 3, good ? 4 : 2.5, '#ffffff', 0.9);
      gxGlow(px, py, 10 + (good ? 6 : 0), '#ffffff', 0.9);
      if (good) gxRing(px, py - 3, 6 + (0.35 - e.prF[s]) * 40, 6 + (0.35 - e.prF[s]) * 40, '#ffffff', 0.9);
    }
  }
  // Kette der Treffer: Lichtpunkte am Stiel, dunkle Punkte für die noch fehlenden
  const need = C.need[e.st] || 3;
  for (let j = 0; j < need; j++) gxRect(x - need * 1.25 + j * 2.5, y - 14, 1.5, 1.5, j < e.chain ? '#ffd8f8' : '#4a3a6a', 0.95);
}

/** Kokon zeichnen: Faden zur Decke, bleicher Knäuel, der immer schneller pulsiert, je näher das Schlüpfen ist. */
function weaverDrawCoc(e) {
  const x = lx(e.x),
    y = lx(e.y),
    k = e.t / WEAVER.coc.hatch,
    pulse = 0.5 + 0.5 * Math.sin(tt * (6 + k * 20));
  gxLine(x, 0, x, y - 6, 0.8, '#e8d8ff', 0.5);
  gxGlow(x, y, 10 + k * 6, '#ff8af0', 0.25 + 0.4 * k * pulse);
  gxCircle(x, y, 6, e.flash > 0 ? '#ffffff' : '#9b8ea6', 1);
  gxCircle(x - 1, y - 1, 4, '#d9cfe4', 0.9);
  // Fäden um den Kokon und die glühende Brut darin
  for (let j = -2; j <= 2; j++) gxLine(x - 5, y + j * 2, x + 5, y + j * 2 + 1, 0.5, '#f2eaff', 0.6);
  gxCircle(x, y + 1, 1.5 + k * 1.5, '#ff8af0', 0.5 + 0.5 * pulse);
  return true;
}

/** Unter den Gegnern: Warnspur des Sturzes (Leuchtpunkte von oben bis zur Sturztiefe, Ziel als Ring). */
function weaverBelow() {
  const e = weaverFind();
  if (!e || e.st != 3 || e.ph != 'mark') return;
  const x = lx(e.dx),
    k = Math.min(1, e.pt / WEAVER.drop.mark),
    blink = ((tt * 10) | 0) % 2;
  for (let yy = lx(e.y) + 12; yy < lx(e.dy) + 14; yy += 7) gxRect(x - 0.75, yy, 1.5, 3, '#ff8af0', blink ? 0.95 : 0.5);
  coopSpot(x, lx(e.dy + 20), 3 + k * 3, '#ff8af0', 0.5 + 0.4 * k);
  gxRing(x, lx(e.dy + 20), 14 - k * 6, 8 - k * 3, '#ffd8f8', 0.7);
}

/** Über allem: eingesponnene Schiffe (Fäden um den Rumpf). */
function weaverAbove() {
  const e = weaverFind();
  if (!e) return;
  for (const p of G.players) {
    const t = e.glue[p.i];
    if (!(t > 0) || !alive(p)) continue;
    const x = lx(p.x),
      y = lx(p.y),
      a = Math.min(1, t / 0.4);
    for (let j = 0; j < 5; j++) {
      const r = 7 + j,
        b = j * 1.3 + tt * 0.6;
      gxLine(x + Math.cos(b) * r, y + Math.sin(b) * r * 0.7, x - Math.cos(b) * r, y - Math.sin(b) * r * 0.7, 0.6, '#f2eaff', 0.7 * a);
    }
    gxGlow(x, y, 14, '#c89aff', 0.3 * a);
  }
}

/* ---------- Bot (tools/balance.mjs) ---------- */

/**
 * Ziel an der Stimmgabel: zu zweit je eine Zinke, allein immer unter die leuchtende; Vorhalt fürs Pendeln, weil die
 * Schüsse eine halbe Sekunde brauchen. Beim Abseilen bleibt er unter der Zinke, aber außerhalb der Fallinie (danger).
 */
function weaverBotGoal(m, p, duo, low) {
  if (m.open > 0 || m.lit < 0) return null;
  const P = weaverProng(m, duo ? p.i : m.lit),
    // Vorhalt = Pendeltempo × Flugzeit der Schüsse (gut eine halbe Sekunde)
    lead = m.ph == 'move' ? Math.cos(m.sw) * WEAVER.swing.ax[m.st] * WEAVER.swing.sp[m.st] * 0.5 : 0;
  return [P.x + lead, low];
}

/**
 * Feuer an der Stimmgabel: nur auf die leuchtende Zinke, rechtzeitig aufhören, bevor sie dunkel wird; mit Netz nur,
 * wenn der Schuss bei Ankunft am Rand eine Lücke findet. null = Bot entscheidet wie sonst.
 */
function weaverBotFire(m, p) {
  if (m.open > 0 || m.lit < 0) return null;
  const C = COOP_MINI.weaver,
    mine = coopDuo() ? p.i : m.lit,
    P = weaverProng(m, mine);
  if (m.lit != mine || m.litAge > ECHO_BEAT * C.litBeats[m.st] - 0.55) return false;
  // Mit Netz genauer zielen: ein Schuss neben der Zinke kreuzt den Rand an einer anderen Stelle als berechnet
  if (Math.abs(p.x - P.x) > (weaverNetUp(m) ? 14 : 34)) return false;
  if (!weaverNetUp(m)) return true;
  const a = weaverRimAng(m, p.x),
    tau = Math.max(0, (p.y - (m.y + WEAVER.net.ry * 0.8)) / 640);
  return a !== null && weaverInGap(a, G.ech.clock + tau);
}

/** Gefahren für den Bot: Fallinie des Sturzes, Leib beim Hängen, Klebeballen. */
function weaverBotDanger(x, y) {
  const e = weaverFind();
  if (!e) return 0;
  let d = 0;
  if (e.st == 3 && (e.ph == 'mark' || e.ph == 'fall') && Math.abs(x - e.dx) < 70 && y < e.dy + 90) d += 5e5;
  if (e.st == 3 && e.ph == 'hang' && Math.hypot(x - e.x, y - e.y) < 90) d += 3e5;
  for (const g of e.gb)
    for (let t = 0; t <= 0.6; t += 0.1) if (Math.hypot(x - (g.x + g.vx * t), y - (g.y + g.vy * t)) < 34) d += 2e5 / (t + 0.2);
  return d;
}

/* ---------- Anmeldung ---------- */

MINI_SHOW.weaver = { name: 'Kristallweber', col: '#c89aff', die: 'shatter' };

SEC_EXT.push({
  /** Mini-Boss der Echogrotte erzeugen. */
  mini: th => th == 'echo' && (weaverSpawn(), true),
  upd(e, dt) {
    if (e.k == 'weaver') return weaverUpd(e, dt);
    if (e.k == 'wcoc') return weaverUpdCoc(e, dt);
    return false;
  },
  /**
   * Beim Kreischen prallt alles ab (Schuss verbraucht; e.dmgK = 0 ginge nicht, main.js liest dmgK || 1).
   * Geschlossen schluckt der Panzer den Großteil (über e.dmgK), Funken zeigen es.
   */
  hit(e, bl) {
    if (e.k != 'weaver') return false;
    if (e.ph == 'surge') {
      pfxNet('clink', bl.x, bl.y);
      return true;
    }
    if (!(e.open > 0) && Math.random() < 0.3) pfxNet('clink', bl.x, bl.y);
    return false;
  },
  /** Abschuss: Fäden, Kokons und Klebeballen verschwinden mit ihm. */
  kill(e) {
    if (e.k != 'weaver') return;
    if (G.ech) G.ech.threads = [];
    for (const c of G.en) if (c.k == 'wcoc') c.dead = 1;
  },
  draw(e) {
    if (e.k == 'weaver') return weaverDraw(e);
    if (e.k == 'wcoc') return weaverDrawCoc(e);
    return false;
  },
  update: weaverUpdate,
  post: weaverPost,
  below: weaverBelow,
  above: weaverAbove,
  botDanger: weaverBotDanger
});
