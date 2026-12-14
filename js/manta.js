/* Biostorm · Leitrochen (Mini-Boss des Tiefenschlunds, LV 1), ab v0.6.8 "Gewittersturm"
   Vorher kannte er nur ein Muster (in einer Acht gleiten, Funkenring, Sturmrochen rufen). Jetzt kämpft er in drei
   Phasen nach seiner Energie:
   1. Gleiten (über MANTA.st2): wie bisher in einer liegenden Acht, Funken aus den Flügelspitzen, beim Aufbäumen ein
      Funkenring, alle paar Sekunden zwei Sturmrochen als Begleitung.
   2. Sturzflug (bis MANTA.st3): Er hält kurz an, eine Warnspur aus Leuchtpunkten zeigt den Weg, dann stößt er schräg
      ins Feld bis dorthin, wo der Pilot stand. Entlang der Bahn schlagen Blitzsäulen ein (vorher als Kreis am Boden
      markiert). Danach steigt er wieder auf.
   3. Gewitter: schneller in der Acht, aus den Elektroorganen laufen Stromringe mit einer Lücke übers Feld (die Lücke
      zeigen zwei Leuchtmarken vorher an), und zwei Kettenrochen spannen einen Kettenblitz quer übers Feld, der langsam
      herabsinkt. Wer einen der beiden Kettenrochen abschießt, bricht den Zaun. Dazu ab und zu ein Sturzflug.
   Verwundbar ist er nur nach einem Blitz (Koop-Zug "Blitzableiter", Werte in COOP_MINI.manta, js/coop.js): Zu zweit
   entlädt er sich ins Energieband, allein muss man ihn locken (unter ihm bleiben, das Fadenkreuz folgt, erstarrt,
   ausweichen). Ab Phase 2 ist er doppelt geladen: Erst der zweite Blitz kurz nach dem ersten öffnet ihn
   (Doppelladung, linkes Organ, dann rechtes); verfällt das Fenster, beginnt er von vorn.
   An jeder Phasenschwelle wird die Energie festgehalten: Er bäumt sich auf (unverwundbar, Hülle zu) und beginnt die
   nächste Phase. So überspringt man keine Phase.
   Alles liegt im Gegner-Datensatz e (läuft so über G.en auch beim Gast): st Phase, ph Zustand, pt Zustandszeit,
   chg/chgT Doppelladung, dv Bahn des Sturzflugs, cols Blitzsäulen, rg Stromringe, fen Kettenblitz. Die Kettenrochen
   sind eigene Gegner (k 'rayc') mit Paarkennung pid.
   Globale Namen mit manta/MANTA_ (MANTA_HX/MANTA_HY, der Trefferkörper, stehen in js/sector.js, das Sprite in
   mantaBody/mantaExtra ebenda). Anbindung über SEC_EXT (js/sector.js): mini, upd, hit, draw, update, below, above,
   botGoal, botDanger. Die Ziele beim Locken und mit dem Band kennt der Bot aus tools/balance.mjs (miniGoal). */

/* ---------- Werte ---------- */

/**
 * Phasen und Angriffe. Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640).
 * st2/st3: Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt; surge: so lange bäumt er sich beim Wechsel auf.
 * hp: Faktor auf die Energie allein, duoHp: Faktor zu zweit (statt COOP_HP).
 * openK/cdK: Faktor auf Öffnungszeit und Nachladen je Phase (Index = Phase).
 * glide: Acht (sp Tempo, ax Breite), Funken (drop je Phase, Abstand in s), Aufbäumen (ring) nur in Phase 1, Begleiter (call).
 * dive: alle every s (Phase 2, Phase 3: every3), Warnspur mark s, Stoß time s, Aufstieg rise s, tiefster Punkt yMin..yMax;
 *   Blitzsäulen: Abstand off quer zur Bahn, Zünder colT s, Radius colR, Schaden colDmg; burst Funken am Tiefpunkt.
 * dbl: Doppelladung, gap = so schnell lädt das zweite Organ, win = so lange wartet die erste Ladung auf die zweite.
 * ring: Stromringe in Phase 3 (every s, warn s Vorlauf, v Tempo, w halbe Breite, gap Winkel der Lücke, dmg Schaden).
 * Stromringe und Kettenblitz zählen nur, solange er nachlädt (geladen schweigt das Gewitter, mantaStorm).
 * fence: Kettenblitz in Phase 3 (every s, first s nach Phasenbeginn, y0 Starthöhe, warn s, v Sinktempo, w halbe Breite, dmg).
 */
const MANTA = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.6,
  hp: 1.15,
  duoHp: 4,
  openK: [0, 1, 1.35, 1.2],
  cdK: [0, 1, 1, 1.3],
  glide: { sp: [0, 1, 1, 1.3], ax: 260, drop: [0, 1.1, 0.9, 0.8], ring: 4.5, call: 8 },
  dive: { every: 6.5, every3: 11, mark: 1.1, time: 0.9, rise: 1.4, yMin: 360, yMax: 480, off: 105, colT: 0.8, colR: 46, colDmg: 24, burst: 8 },
  dbl: { gap: 0.8, win: 3.2 },
  ring: { every: 1.9, warn: 0.6, v: 210, w: 10, gap: 0.7, dmg: 22 },
  fence: { every: 7, first: 1.5, y0: 110, warn: 1.3, v: 55, w: 8, dmg: 26, inset: 60 }
};

// Kettenrochen: wie ein Sturmrochen, aber eigene Art (sie halten an der Wand an und tragen den Kettenblitz)
ENEMY.rayc = { r: 14, hp: 4, val: 8, pts: 250, drop: 0.05 };

/* ---------- Kleine Helfer ---------- */

/** Ist der Leitrochen gerade verwundbar? Nur nach einem Blitz; sonst schützt ihn die Funkenhülle (auch beim Aufbäumen). */
const mantaOpen = e => e.wide > 0;

/** Neuen Zustand setzen. */
function mantaPhase(e, ph) {
  e.ph = ph;
  e.pt = 0;
}

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function mantaGate(e) {
  if (e.st == 1) return e.max * MANTA.st2;
  if (e.st == 2) return e.max * MANTA.st3;
  return 0;
}

/** Punkt der Acht zur Zeit e.t (Ziel des Gleitens). */
function mantaGlidePos(e) {
  const sp = MANTA.glide.sp[e.st || 1];
  return [W / 2 + Math.sin(e.t * 0.5 * sp) * MANTA.glide.ax, e.by + Math.sin(e.t * sp) * 60 * Math.min(1, e.t / 3)];
}

/** Lage auf der Bahn des Sturzflugs bei Fortschritt k (0–1). */
function mantaDivePos(e, k) {
  const v = e.dv;
  return [v[0] + (v[2] - v[0]) * k, v[1] + (v[3] - v[1]) * k];
}

/** Kleinster Winkelabstand zwischen a und b (0..π). */
function mantaAngDiff(a, b) {
  const d = Math.abs((((a - b) % TAU) + TAU) % TAU);
  return Math.min(d, TAU - d);
}

/** Der erste lebende Leitrochen (oder null). */
const mantaFind = () => G.en.find(e => e.k == 'manta' && !e.dead) || null;

/* ---------- Erscheinen ---------- */

/** Mini-Boss des Tiefenschlunds erzeugen. Energie zu zweit über MANTA.duoHp statt COOP_HP (e.max ist dann schon gesetzt). */
function mantaSpawn() {
  const e = mkE('manta', { x: W / 2, y: -70, by: -70, hx: MANTA_HX, hy: MANTA_HY, t: 0, mini: 1, st: 1, ph: 'glide', pt: 0 });
  Object.assign(e, { cyc: 0, rear: 0, dropT: 1.5, callT: 6, diveT: 0, chg: 0, cols: [], rg: [], rgT: 0, fnT: 0 });
  e.hp *= G.players.length > 1 ? MANTA.duoHp : MANTA.hp;
  e.max = e.hp;
  G.en.push(e);
}

/* ---------- Bewegung und Angriffe (aus sectorUpdEnemy über SEC_EXT.upd) ---------- */

/** Ein Bild des Leitrochens. Gibt immer true zurück (Bewegung ist erledigt). */
function mantaUpd(e, dt) {
  e.t += dt;
  e.pt += dt;
  e.by += (150 - e.by) * Math.min(1, dt);
  if (e.hitF > 0) e.hitF -= dt;

  // Phase vorbei? Energie auf der Schwelle festhalten, Bauch schließen, aufbäumen
  const gate = mantaGate(e);
  if (gate && e.hp <= gate && e.ph != 'surge') {
    e.hp = gate;
    mantaSurge(e);
  }

  mantaCharge(e, dt); // Koop-Zug: Laden, Band, Locken (unten)
  const D = bal().fire;
  switch (e.ph) {
    case 'glide':
      mantaGlide(e, dt, D);
      break;
    case 'surge':
      // Aufbäumen beim Phasenwechsel: zittert auf der Stelle, die Organe gleißen (mantaDrawOrgans)
      e.x += Math.sin(e.t * 50) * 1.5;
      if (e.pt > MANTA.surge) {
        e.st = Math.min(3, e.st + 1);
        mantaPhase(e, 'glide');
        // Die neue Phase zeigt sich gleich: bald ein Sturzflug bzw. der erste Kettenblitz
        e.diveT = e.st == 2 ? MANTA.dive.every - 1.2 : 0;
        e.fnT = MANTA.fence.every - MANTA.fence.first;
        e.rgT = 0;
      }
      break;
    case 'mark': {
      // Warnspur steht, er zieht die Schwingen an (leichtes Zittern)
      e.x = e.dv[0] + Math.sin(e.t * 40) * 1;
      e.y = e.dv[1];
      if (e.pt > MANTA.dive.mark) {
        mantaPhase(e, 'dive');
        e.dk = 0;
        sfx('flutter');
      }
      break;
    }
    case 'dive': {
      // Stoß entlang der Bahn, immer schneller (k²); an drei Stellen fallen Blitzsäulen
      const k = Math.min(1, e.pt / MANTA.dive.time),
        q = k * k;
      [e.x, e.y] = mantaDivePos(e, q);
      for (const c of [0.3, 0.6, 0.9])
        if (e.dk < c && q >= c) {
          const dx = e.dv[2] - e.dv[0],
            dy = e.dv[3] - e.dv[1],
            L = Math.hypot(dx, dy) || 1,
            side = c == 0.6 ? 1 : -1; // abwechselnd links und rechts der Bahn
          e.cols.push({ x: clamp(e.x - (dy / L) * MANTA.dive.off * side, 60, W - 60), y: clamp(e.y + (dx / L) * MANTA.dive.off * side, 80, H - 40), t: 0 });
        }
      e.dk = q;
      if (k >= 1) {
        // Tiefpunkt: Funken spritzen nach allen Seiten (in Phase 3 mehr)
        const n = MANTA.dive.burst + (e.st == 3 ? 4 : 0);
        if (waveMayFire(e)) ring(e.x, e.y + 10, n, 120, e.t);
        addShake(3);
        mantaPhase(e, 'rise');
      }
      break;
    }
    case 'rise': {
      // Zurück in die Acht (weich, damit er nicht springt)
      const [gx, gy] = mantaGlidePos(e),
        k = Math.min(1, dt * 2.6);
      e.x += (gx - e.x) * k;
      e.y += (gy - e.y) * k;
      if (e.pt > MANTA.dive.rise) mantaPhase(e, 'glide');
      break;
    }
  }
  return true;
}

/** Phasenwechsel: Energie steht auf der Schwelle, alles Angefangene verfällt, er bäumt sich auf. */
function mantaSurge(e) {
  mantaPhase(e, 'surge');
  e.wide = 0;
  e.rear = 0;
  e.chg = 0;
  e.lockT = 0;
  e.ready = 0;
  e.zapCd = MANTA.surge + 0.6;
  e.cols = [];
  sfx(e.st == 1 ? 'bossRage' : 'bossRoar');
  pfxNet('burst', e.x, e.y, 1.4, '#bffcff');
  addShake(4);
}

/** Gleiten in der Acht mit Funken, Aufbäumen (Phase 1), Begleitern (Phase 1–2), Sturzflug (ab 2), Gewitter (3). */
function mantaGlide(e, dt, D) {
  const [gx, gy] = mantaGlidePos(e),
    k = Math.min(1, dt * 4);
  e.x += (gx - e.x) * k;
  e.y += (gy - e.y) * k;
  const st = e.st,
    busy = mantaOpen(e) || e.lockT > 0 || e.chg; // mitten im Koop-Zug kein Sturzflug
  e.cyc += dt;
  if (e.rear > 0) e.rear -= dt;
  else if (st == 1 && e.cyc > MANTA.glide.ring && !busy) {
    // Aufbäumen (nur Phase 1): ein Ring aus Funken
    e.cyc = 0;
    e.rear = 1.8;
    sfx('open');
    if (waveMayFire(e)) ring(e.x, e.y, 10 + Math.floor(lvStep() * 2), 110, e.t);
  } else if ((e.dropT -= dt) <= 0) {
    // Beim Gleiten fallen langsame Funken aus den Flügelspitzen
    e.dropT = MANTA.glide.drop[st] / D;
    const s = Math.random() < 0.5 ? -1 : 1;
    if (waveMayFire(e)) eShot(e.x + s * 60, e.y + 10, Math.PI / 2 + R(-0.2, 0.2), 100);
  }
  // Begleitung (Phase 1–2): alle paar Sekunden zwei Sturmrochen von den Seiten
  if (st < 3 && (e.callT -= dt) <= 0) {
    e.callT = MANTA.glide.call;
    const y0 = R(90, 140);
    G.en.push(mkE('ray', { x: -30, y: y0, y0, dir: 1, t: 0, fireT: 1 }));
    G.en.push(mkE('ray', { x: W + 30, y: y0 + 40, y0: y0 + 40, dir: -1, t: 0, fireT: 1 }));
  }
  // Sturzflug (ab Phase 2)
  if (st >= 2 && !busy) {
    e.diveT += dt;
    if (e.diveT >= (st == 3 ? MANTA.dive.every3 : MANTA.dive.every)) mantaMark(e);
  }
  if (st == 3) mantaStorm(e, dt);
}

/** Sturzflug ansagen: Ziel ist, wo der nächste Pilot gerade steht (seitlich begrenzt). */
function mantaMark(e) {
  e.diveT = 0;
  const p = target(e.x, e.y),
    x1 = clamp(p.x, 150, W - 150),
    y1 = clamp(p.y - 40, MANTA.dive.yMin, MANTA.dive.yMax);
  e.dv = [e.x, e.y, x1, y1];
  e.ready = 0; // während des Sturzflugs lädt er nicht
  e.zapCd = Math.max(e.zapCd || 0, MANTA.dive.mark + MANTA.dive.time + 0.6);
  mantaPhase(e, 'mark');
  sfx('warn');
}

/** Gewitter (Phase 3): Stromringe und Kettenblitz im eigenen Takt. */
function mantaStorm(e, dt) {
  const RG = MANTA.ring;
  // Stromringe nur, solange er nachlädt: Ist er geladen (oder halb entladen), schweigt das Gewitter, damit Band und
  // Locken möglich bleiben. So entsteht ein lesbarer Takt: Ringe ausweichen, dann zuschlagen.
  const charging = !e.ready && !e.chg && !mantaOpen(e) && !(e.lockT > 0);
  if (charging || e.rgA != null) e.rgT += dt;
  // Kurz vor dem Ring steht die Lücke schon fest (zwei Leuchtmarken an der Hülle, mantaDrawStorm)
  if (e.rgA == null && e.rgT > RG.every - RG.warn) {
    e.rgA = Math.PI / 2 + R(-0.75, 0.75);
    sfx('charge');
  }
  if (e.rgT >= RG.every) {
    e.rgT = 0;
    e.rg.push({ x: e.x, y: e.y + 10, r: 30, a: e.rgA });
    e.rgA = null;
    sfx('laser');
  }
  // Kettenblitz (ebenfalls nur beim Nachladen): zwei Kettenrochen fliegen an die Wände, dann spannt sich der Zaun
  if (!e.fen && charging && (e.fnT += dt) >= MANTA.fence.every) {
    e.fnT = 0;
    const pid = (Math.random() * 1e6) | 0,
      y = MANTA.fence.y0;
    for (const s of [0, 1]) G.en.push(mkE('rayc', { x: s ? W + 30 : -30, y, s, pid, t: 0, dir: s ? -1 : 1 }));
    e.fen = { pid, y, ph: 'warn', t: 0 };
    sfx('lock');
  }
}

/* ---------- Gefahren am Boden (über SEC_EXT.update, jedes Bild) ---------- */

/** Blitzsäulen, Stromringe und Kettenblitz aller Leitrochen bewegen und Schaden austeilen. */
function mantaUpdate(dt) {
  for (const e of G.en) {
    if (e.k != 'manta' || e.dead || !e.cols) continue;
    // Blitzsäulen: nach colT schlägt der Blitz ein, kurz danach verlöscht die Marke
    for (const c of e.cols) {
      const was = c.t;
      c.t += dt;
      if (was < MANTA.dive.colT && c.t >= MANTA.dive.colT) {
        for (const p of G.players) if (alive(p) && Math.hypot(p.x - c.x, p.y - c.y) < MANTA.dive.colR) hurt(p, MANTA.dive.colDmg);
        sfx(sfxHas('thunder') ? 'thunder' : 'laser');
        pfxNet('burst', c.x, c.y, 0.7, '#e8ffff');
      }
    }
    e.cols = e.cols.filter(c => c.t < MANTA.dive.colT + 0.35);
    // Stromringe: wachsen nach außen; wer vom Ring erfasst wird und nicht in der Lücke steht, nimmt Schaden
    const RG = MANTA.ring;
    for (const g of e.rg) {
      g.r += RG.v * dt;
      for (const p of G.players) {
        if (!alive(p)) continue;
        const d = Math.hypot(p.x - g.x, p.y - g.y);
        if (Math.abs(d - g.r) > RG.w + HIT_CORE) continue;
        if (mantaAngDiff(Math.atan2(p.y - g.y, p.x - g.x), g.a) > RG.gap / 2) hurt(p, RG.dmg);
      }
    }
    e.rg = e.rg.filter(g => g.r < 1150);
    mantaFence(e, dt);
  }
}

/** Kettenblitz zwischen zwei Kettenrochen: warnen, dann sinkt er; fällt ein Rochen, bricht er. */
function mantaFence(e, dt) {
  const F = e.fen;
  if (!F) return;
  const C = MANTA.fence,
    pair = G.en.filter(r => r.k == 'rayc' && r.pid == F.pid && !r.dead);
  F.t += dt;
  if (pair.length < 2 && F.t > 0.3) {
    // Ein Rochen ist abgeschossen: Zaun bricht, der andere flieht
    if (F.ph == 'on' || F.ph == 'warn') {
      sfx('shieldDown');
      for (let j = 1; j < 5; j++) pfxNet('burst', (W * j) / 5, F.y, 0.4, '#bffcff');
    }
    for (const r of pair) r.flee = 1;
    e.fen = null;
    return;
  }
  if (F.ph == 'warn' && F.t > C.warn) {
    F.ph = 'on';
    sfx('laser');
  }
  if (F.ph != 'on') return;
  F.y += C.v * dt;
  // Wer zwischen den Rochen auf Höhe des Blitzes fliegt, nimmt Schaden
  const [a, b] = pair[0].x < pair[1].x ? pair : [pair[1], pair[0]];
  for (const p of G.players)
    if (alive(p) && Math.abs(p.y - F.y) < C.w + HIT_CORE && p.x > a.x && p.x < b.x) hurt(p, C.dmg);
  if (F.y > H + 20) {
    // Unten angekommen: beide Rochen tauchen ohne Belohnung ab
    for (const r of pair) r.dead = 1;
    e.fen = null;
  }
}

/** Kettenrochen: fliegt an seine Wand, hält dort auf Höhe des Kettenblitzes; flieht, wenn der Partner fällt. */
function mantaUpdRayC(e, dt) {
  e.t += dt;
  if (e.flee || !mantaFind()) {
    e.y += 160 * dt;
    e.x += (e.s ? 1 : -1) * 60 * dt;
    if (e.y > H + 30) e.dead = 1;
    return true;
  }
  const m = mantaFind(),
    y = m.fen && m.fen.pid == e.pid ? m.fen.y : e.y,
    tx = e.s ? W - wallR(y) - MANTA.fence.inset : wallL(y) + MANTA.fence.inset;
  e.x += (tx - e.x) * Math.min(1, dt * 3);
  e.y = y + Math.sin(e.t * 5) * 2;
  return true;
}

/* ---------- Koop-Zug: Laden, Band, Locken (früher in js/coop.js) ---------- */

/**
 * Funkenhülle, Laden, Blitz. Zu zweit entlädt er sich nur ins Energieband, allein in den Boden neben dem Schiff, das
 * ihn gelockt hat (Blitz locken). Klänge melden jeden Wechsel: geladen (arcReady), Hülle fällt (shieldDown), Hülle
 * wieder da (shieldUp). Ab Phase 2 braucht es zwei Blitze kurz nacheinander (Doppelladung).
 */
function mantaCharge(e, dt) {
  const C = COOP_MINI.manta,
    duo = coopDuo(),
    wasOpen = mantaOpen(e);
  e.zapCd = Math.max(0, (e.zapCd || 0) - dt);
  if (e.zap > 0) e.zap -= dt;
  if (e.wide > 0) e.wide -= dt;
  if (e.shellF > 0) e.shellF -= dt; // Aufknistern der Hülle nach einem abgeprallten Schuss
  // Bauch schließt sich: die Hülle springt hörbar wieder an
  if (wasOpen && !mantaOpen(e)) {
    sfx('shieldUp');
    pfxNet('burst', e.x, e.y, 0.5, '#7ff0e0');
  }
  e.dmgK = mantaOpen(e) && e.wideDuo ? C.dmg : 1;
  // Erste Ladung der Doppelladung verfällt, wenn die zweite nicht rechtzeitig kommt
  if (e.chg && !(e.lockT > 0) && (e.chgT -= dt) <= 0) {
    e.chg = 0;
    e.ready = 0;
    e.zapCd = (duo ? C.cd : C.cdSolo) * MANTA.cdK[e.st];
    sfx('powerdown');
    pfxNet('burst', e.x - 20, e.y + 5, 0.4, '#3a6a70');
  }
  if (e.ph != 'glide') {
    e.lureH = 0;
    if (e.ph != 'surge' && e.lockT > 0) mantaLure(e, dt, C); // ein angefangenes Zielen läuft zu Ende
    return;
  }
  // Voll geladen: einmal hörbar melden (die Hülle leuchtet dann hell und die Fühlerblitze tasten, mantaDrawCharge)
  if (!e.ready && e.zapCd <= 0 && e.t >= 2 && !mantaOpen(e)) {
    e.ready = 1;
    sfx('arcReady');
  }
  if (duo) {
    e.lockT = 0; // ein angefangenes Zielen aus dem Solo-Teil verfällt, sobald zwei fliegen
    if (!G.link || !e.ready) return;
    const [a, b] = G.players;
    if (distToBand(e.x, e.y + (e.hy || 0), a, b) > C.reach) return;
    // Blitz vom Rochen ins Band
    mantaZap(e, (a.x + b.x) / 2, (a.y + b.y) / 2, 1);
    coopMark(e);
    return;
  }
  mantaLure(e, dt, C);
}

/**
 * Allein: Blitz locken. Fliegt der Pilot dicht unter den geladenen Rochen, zielt ein Blitz auf ihn (Fadenkreuz folgt
 * erst dem Schiff, dann steht es). Ausgewichen = der Blitz schlägt in den Boden, der Rochen entlädt sich;
 * getroffen = Schaden, und der Rochen lädt neu, ohne sich zu öffnen. Bei halber Doppelladung zielt er sofort wieder.
 */
function mantaLure(e, dt, C) {
  if (e.lockT > 0) {
    e.lockT -= dt;
    const p = G.players[e.lockP];
    // Solange das Fadenkreuz noch folgt, klebt es am Schiff; danach steht es, das ist der Moment zum Ausweichen
    if (p && alive(p) && e.lockT > C.lock - C.track) {
      e.lockX = p.x;
      e.lockY = p.y;
    } else if (!e.lockSet) {
      e.lockSet = 1;
      sfx('lock');
    }
    if (e.lockT <= 0) mantaStrike(e, C);
    return;
  }
  if (!e.ready || e.t < 2) return;
  // Lockfeld: dicht unter ihm, zwischen den Schwingen; dort fallen auch seine Funken
  const p = G.players.find(q => alive(q) && Math.abs(q.x - e.x) < C.lureX && q.y - e.y > C.lureY0 && q.y - e.y < C.lureY);
  e.lureH = p ? (e.lureH || 0) + dt : Math.max(0, (e.lureH || 0) - dt * 2);
  if (!p || e.lureH < (e.chg ? 0 : C.lureHold)) return; // zweite Ladung zielt sofort
  e.lureH = 0;
  e.lockT = C.lock;
  e.lockP = G.players.indexOf(p);
  e.lockSet = 0;
  e.lockX = p.x;
  e.lockY = p.y;
  sfx('charge'); // steigender Ton, so lang wie das Zielen
}

/** Allein: Der gezielte Blitz schlägt ein. Wer noch im Kreuz steht, nimmt Schaden; sonst entlädt sich der Rochen. */
function mantaStrike(e, C) {
  const hit = G.players.filter(p => alive(p) && Math.hypot(p.x - e.lockX, p.y - e.lockY) < C.hitR);
  if (hit.length) {
    // Getroffen: der Pilot war der Blitzableiter, die Ladung fließt durch ihn ab, die Hülle bleibt (auch die halbe Doppelladung verfällt)
    e.zap = 0.45;
    e.zx = e.lockX;
    e.zy = e.lockY;
    e.ready = 0;
    e.chg = 0;
    e.zapCd = C.cdSolo * MANTA.cdK[e.st];
    sfx(sfxHas('thunder') ? 'thunder' : 'laser');
    for (const p of hit) hurt(p, C.boltDmg);
    return;
  }
  mantaZap(e, e.lockX, e.lockY, 0);
  pfxNet('burst', e.lockX, e.lockY, 0.8, '#bffcff');
}

/**
 * Blitz nach (x, y). Ab Phase 2 ist der erste Blitz nur die halbe Doppelladung (linkes Organ leer, das rechte lädt
 * schnell nach); erst der zweite (oder in Phase 1 der einzige) lässt die Hülle fallen: Bauch offen, danach Nachladen.
 * duo = Öffnung mit Koop-Schadensfaktor und Koop-Zeiten.
 */
function mantaZap(e, x, y, duo) {
  const C = COOP_MINI.manta;
  e.zap = 0.45;
  e.zx = x;
  e.zy = y;
  e.ready = 0;
  sfx(sfxHas('thunder') ? 'thunder' : 'laser');
  if (e.st >= 2 && !e.chg) {
    e.chg = 1;
    e.chgT = MANTA.dbl.win;
    e.zapCd = MANTA.dbl.gap;
    pfxNet('burst', e.x - 20, e.y + 5, 0.6, '#e8ffff');
    return;
  }
  const open = (duo ? C.open : C.openSolo) * MANTA.openK[e.st],
    cd = (duo ? C.cd : C.cdSolo) * MANTA.cdK[e.st];
  e.chg = 0;
  e.rear = e.wide = open;
  e.wideDuo = duo;
  e.cyc = 0;
  e.zapCd = open + cd;
  e.diveT = Math.min(e.diveT || 0, 1); // nach dem Öffnen nicht gleich wegstoßen
  sfx('shieldDown');
  pfxNet('burst', e.x, e.y + 10, 1, '#7ff0e0');
}

/* ---------- Treffer (aus sectorHit über SEC_EXT.hit) ---------- */

/**
 * Schuss bl trifft den Leitrochen. false = Schaden zählt (nur offen), true = Schuss verbraucht (Funkenhülle).
 * Treffer auf den offenen Bauch: Organe blitzen, ein heller Funke an der Trefferstelle, Klang.
 */
function mantaHit(e, bl) {
  if (mantaOpen(e)) {
    e.hitF = 0.12;
    sfx('sacHit');
    return false;
  }
  clink(bl);
  e.shellF = 0.12; // die Hülle knistert dort kurz auf (mantaDrawShell)
  return true;
}

/* ---------- Zeichnen ---------- */

/** Leitrochen-Sprite (aus drawSectorEnemy über SEC_EXT.draw). x, y in Spielpixeln. */
function mantaDraw(e) {
  const x = lx(e.x),
    y = lx(e.y),
    fl = e.flash > 0,
    open = mantaOpen(e);
  // Offen: leuchtender Bauch; sonst dunkler Rücken. Hülle und Organe zeichnet mantaAbove
  if (open) gxGlow(x, y + 4, 30, '#7ff0e0', 0.6 + (e.hitF > 0 ? 0.3 : 0));
  // Im Sturzflug zieht er eine Funkenschleppe hinter sich her
  if (e.ph == 'dive')
    for (let j = 1; j < 6; j++) {
      const [px, py] = mantaDivePos(e, Math.max(0, e.dk - j * 0.06));
      coopSpot(lx(px), lx(py), 2.5 - j * 0.35, '#bffcff', 0.75 - j * 0.12);
    }
  spr(open ? SP.en_mantaOpen : nestSpr('en_manta'), e.x, e.y, { sh: e.ph == 'dive' ? 4 : 10, fl });
  // Knisternde Entladungen an den Schwingenspitzen (feste Pixel, auch bei "Klassisch" sichtbar)
  if (((tt * 9 + e.x * 0.01) | 0) % 3 == 0)
    for (const s of [-1, 1]) {
      const wx = x + s * 32,
        wy = y + 2;
      gxLine(wx, wy, wx + s * R(2, 7), wy + R(-6, 6), 1, '#bffcff', 0.8);
      gxGlow(wx, wy, 6, '#7ff0e0', 0.5);
    }
  return true;
}

/** Kettenrochen: Sturmrochen-Sprite, Kopf zur Feldmitte, glühendes Kettenglied am Bauch. */
function mantaDrawRayC(e) {
  const x = lx(e.x),
    y = lx(e.y);
  spr(nestSpr('en_ray'), e.x, e.y, { sh: 6, fl: e.flash > 0, flip: !!e.s });
  coopSpot(x, y + 3, 2, '#e8ffff', 0.7 + 0.3 * Math.sin(tt * 12 + e.s * 3));
  abyssFx({ k: 'ray', x: e.x, y: e.y }, x, y); // Leuchtköder am Schwanz (js/abyssart.js)
  return true;
}

/** Unter den Gegnern: Schatten und Warnspur des Sturzflugs, Zündmarken der Blitzsäulen. */
function mantaBelow() {
  for (const e of G.en) {
    if (e.k != 'manta' || e.dead || !e.cols) continue;
    if ((e.ph == 'mark' || e.ph == 'dive') && e.dv) {
      // Warnspur: Leuchtpunkte entlang der Bahn, die beim Ansagen von oben nach unten aufleuchten
      const n = 18,
        k = e.ph == 'mark' ? clamp(e.pt / (MANTA.dive.mark * 0.6), 0, 1) : 1,
        blink = e.ph == 'mark' && ((tt * 10) | 0) % 2;
      for (let j = 0; j <= n * k; j++) {
        const [px, py] = mantaDivePos(e, j / n);
        gxRect(snap(lx(px)) - 1, snap(lx(py)) - 1, 2, 2, blink ? '#ffffff' : '#7ff0e0', 0.85);
      }
      // Schatten am Ziel: wird dunkler, je näher er kommt
      const [ex, ey] = mantaDivePos(e, 1),
        q = e.ph == 'mark' ? 0.3 + 0.3 * (e.pt / MANTA.dive.mark) : 0.6 + 0.3 * e.dk;
      gxCircle(lx(ex), lx(ey) + 4, 26, '#000000', 0.35 * q);
      gxRing(lx(ex), lx(ey) + 4, 30, 12, '#7ff0e0', 0.6 * q);
    }
    for (const c of e.cols) {
      // Zündmarke: Ring schrumpft auf den Einschlag zu, kurz vorher blinkt er weiß
      const k = clamp(c.t / MANTA.dive.colT, 0, 1),
        r = lx(MANTA.dive.colR),
        x = lx(c.x),
        y = lx(c.y);
      if (c.t < MANTA.dive.colT) {
        gxCircle(x, y, r * (0.4 + 0.6 * k), '#02080c', 0.3 + 0.3 * k);
        gxRing(x, y, r, r * 0.8, k > 0.7 && ((tt * 16) | 0) % 2 ? '#ffffff' : '#7ff0e0', 0.5 + 0.4 * k);
      }
    }
  }
}

/** Über allem: Funkenhülle, Organe, Blitze, Locken, Stromringe, Kettenblitz, einschlagende Säulen. */
function mantaAbove() {
  for (const e of G.en) {
    if (e.k != 'manta' || e.dead || e.hid || !e.cols) continue;
    const x = lx(e.x),
      y = lx(e.y);
    mantaDrawStorm(e, x, y);
    mantaDrawCharge(e, x, y);
    // Blitzsäulen im Einschlag: senkrechter Blitz von oben
    for (const c of e.cols)
      if (c.t >= MANTA.dive.colT) {
        const cx = lx(c.x),
          cy = lx(c.y),
          a = 1 - (c.t - MANTA.dive.colT) / 0.35;
        mantaBolt(cx + R(-4, 4), cy - 90, cx, cy, '#ffffff', a);
        coopSpot(cx, cy, 5, '#e8ffff', a);
      }
  }
}

/** Stromringe (mit Lücke), die Leuchtmarken der nächsten Lücke und der Kettenblitz. */
function mantaDrawStorm(e, x, y) {
  const RG = MANTA.ring;
  for (const g of e.rg) {
    // Ring aus kurzen Bögen; die Lücke bleibt dunkel, ihre Ränder glühen weiß
    const gx = lx(g.x),
      gy = lx(g.y),
      r = lx(g.r),
      n = Math.max(16, Math.round(r / 3));
    for (let j = 0; j < n; j++) {
      const a0 = (j / n) * TAU,
        a1 = ((j + 1) / n) * TAU;
      if (mantaAngDiff((a0 + a1) / 2, g.a) < RG.gap / 2) continue;
      const jit = ((j + ((tt * 20) | 0)) % 3) - 1; // knistert
      coopLine(gx + Math.cos(a0) * (r + jit), gy + Math.sin(a0) * (r + jit), gx + Math.cos(a1) * r, gy + Math.sin(a1) * r, 1.5, '#bffcff', 0.85);
    }
    for (const s of [-1, 1]) {
      const a = g.a + (s * RG.gap) / 2;
      coopSpot(gx + Math.cos(a) * r, gy + Math.sin(a) * r, 2, '#ffffff', 0.9);
    }
  }
  if (e.rgA != null) {
    // Ansage der Lücke: zwei helle Marken an der Hülle zeigen, wo der nächste Ring offen ist
    const k = clamp((e.rgT - (RG.every - RG.warn)) / RG.warn, 0, 1);
    for (const s of [-1, 1]) {
      const a = e.rgA + (s * RG.gap) / 2,
        r0 = 22,
        r1 = 22 + 10 * k;
      coopLine(x + Math.cos(a) * r0, y + 5 + Math.sin(a) * r0, x + Math.cos(a) * r1, y + 5 + Math.sin(a) * r1, 2, '#ffffff', 0.6 + 0.4 * k);
    }
  }
  const F = e.fen;
  if (F) {
    const pair = G.en.filter(r => r.k == 'rayc' && r.pid == F.pid && !r.dead);
    if (pair.length == 2) {
      const [a, b] = pair[0].x < pair[1].x ? pair : [pair[1], pair[0]],
        ax = lx(a.x),
        bx = lx(b.x),
        fy = lx(F.y);
      if (F.ph == 'warn') {
        // Warnung: gestrichelte Linie flackert zwischen den Rochen
        if (((tt * 12) | 0) % 2) for (let px = ax; px < bx; px += 8) gxLine(px, fy, Math.min(bx, px + 4), fy, 1, '#bffcff', 0.6);
      } else {
        mantaBolt(ax, fy, bx, fy, '#e8ffff', 0.9, 14);
        mantaBolt(ax, fy, bx, fy, '#7ff0e0', 0.5, 14);
      }
    }
  }
}

/**
 * Laden, Hülle und Locken über dem Sprite (x, y in Spielpixeln). Alles ohne Text, auch bei "Klassisch" sichtbar:
 * - geschützt: knisternde Funkenhülle um den Leib, je voller geladen, desto heller und dichter;
 * - geladen: Fühlerblitze tasten nach unten, zu zweit nach dem Energieband (bzw. nach beiden Schiffen, solange das Band
 *   aus ist: ein schwacher Geisterfaden zwischen ihnen zeigt, wo es entstehen würde); allein nach dem Schiff im Lockfeld;
 * - allein beim Zielen: Fadenkreuz auf dem Schiff, das sich zusammenzieht und beim Feststehen weiß wird;
 * - Doppelladung (ab Phase 2): das linke Organ ist nach dem ersten Blitz leer (dunkel mit Ring, der abläuft), das rechte lädt;
 * - offen: keine Hülle, der Bauch leuchtet; kurz vor dem Schließen flackert die Hülle schon auf.
 */
function mantaDrawCharge(e, x, y) {
  const C = COOP_MINI.manta;
  // Der Blitz selbst (ins Band, in den Boden oder in das Schiff)
  if (e.zap > 0 && e.zx != null) mantaBolt(x, y + 6, lx(e.zx), lx(e.zy), '#e8ffff', e.zap / 0.45);
  mantaDrawOrgans(e, x, y);
  if (mantaOpen(e)) {
    // Gleich ist er wieder zu: die Hülle flackert in schnellem Takt an
    if (e.wide < C.warn && ((tt * 16) | 0) % 2) mantaDrawShell(x, y, 0.45, 0.5);
    return;
  }
  // Ladung 0..1: nach einem Blitz wächst die Hülle wieder an
  const full = e.wideDuo ? C.open + C.cd : C.openSolo + C.cdSolo,
    q = e.ready ? 1 : clamp(1 - (e.zapCd || 0) / full, 0.25, 0.9),
    a = e.ready ? 0.75 + 0.25 * Math.sin(tt * 10) : 0.35 + 0.3 * q;
  const surge = e.ph == 'surge';
  mantaDrawShell(x, y, e.shellF > 0 || surge ? 1 : q, e.shellF > 0 || surge ? 1 : a); // abgeprallter Schuss: kurz voll auf
  if (!e.ready || e.ph != 'glide') {
    if (e.lockT > 0) mantaDrawLock(e, x, y + 10, C);
    return;
  }
  const by = y + 10; // Bauch (Ausgang der Fühlerblitze)
  if (coopDuo()) {
    const [p, o] = G.players,
      ax = lx(p.x),
      ay = lx(p.y),
      bx = lx(o.x),
      byy = lx(o.y);
    if (G.link) {
      // Das Band summt im Takt der Ladung: helle Funken laufen darauf hin und her, ein Fühler tastet zur Mitte
      const mx = (ax + bx) / 2,
        my = (ay + byy) / 2,
        k = 0.35 + 0.15 * Math.sin(tt * 7);
      for (let j = 0; j < 3; j++) {
        const u = (tt * 0.9 + j / 3) % 1;
        coopSpot(ax + (bx - ax) * u, ay + (byy - ay) * u, 1, '#e8ffff', 0.8);
      }
      if (((tt * 12) | 0) % 3 != 0) mantaBolt(x, by, x + (mx - x) * k, by + (my - by) * k, '#bffcff', 0.55);
    } else {
      // Band aus: Fühler tasten nach beiden Schiffen, ein Geisterfaden zeigt das Band, das ihn erden würde
      for (const [px, py] of [[ax, ay], [bx, byy]])
        if (((tt * 10 + px) | 0) % 3 == 0) mantaBolt(x, by, x + (px - x) * 0.22, by + (py - by) * 0.22, '#bffcff', 0.45);
      const n = 9;
      for (let j = 0; j < n; j++) {
        if ((j + ((tt * 6) | 0)) % 3 == 0) continue; // gestrichelt, die Lücken wandern
        const u0 = j / n,
          u1 = (j + 0.5) / n;
        gxLine(ax + (bx - ax) * u0, ay + (byy - ay) * u0, ax + (bx - ax) * u1, ay + (byy - ay) * u1, 1, '#7ff0e0', 0.25);
      }
    }
    return;
  }
  // Allein: Lockfeld unter ihm als Funkenregen, Fühler zum Schiff, wenn es nah ist, beim Zielen das Fadenkreuz
  for (let j = 0; j < 4; j++) {
    const u = (tt * 0.8 + j / 4) % 1,
      sx = x + Math.sin(tt * 3 + j * 2.1) * lx(C.lureX) * 0.7,
      sy = y + lx(C.lureY0) + u * lx(C.lureY - C.lureY0);
    gxRect(sx, sy, 1, 2, '#bffcff', 0.5 * (1 - u));
  }
  if (e.lockT > 0) return mantaDrawLock(e, x, by, C);
  const p = G.players.find(alive);
  if (p && Math.abs(p.x - e.x) < C.lureX * 1.6 && p.y > e.y && ((tt * 10) | 0) % 3 == 0) {
    const px = lx(p.x),
      py = lx(p.y);
    mantaBolt(x, by, x + (px - x) * 0.3, by + (py - by) * 0.3, '#bffcff', 0.5);
  }
}

/** Fadenkreuz beim Locken: folgt dem Schiff (türkis), steht (weiß) und zieht sich zusammen. by = Bauch in Spielpixeln. */
function mantaDrawLock(e, x, by, C) {
  const tx = lx(e.lockX),
    ty = lx(e.lockY),
    set = e.lockT <= C.lock - C.track,
    r = lx(C.hitR) * (0.6 + 0.8 * (e.lockT / C.lock)),
    col = set ? '#ffffff' : '#7ff0e0';
  gxRing(tx, ty, r, r, col, set ? 0.9 : 0.6);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) gxLine(tx + dx * r, ty + dy * r, tx + dx * (r + 4), ty + dy * (r + 4), 1, col, 0.9);
  mantaBolt(x, by, x + (tx - x) * 0.3, by + (ty - by) * 0.3, '#e8ffff', set ? 0.9 : 0.5);
}

/**
 * Lebende Teile des Leitrochen-Sprites (Lagen in Spielpixeln zur Mitte, passend zu mantaBody/mantaExtra in js/sector.js):
 * Die beiden Elektroorgane auf dem Rücken glühen mit der Ladung auf (voll geladen pulsierend), zwischen den Spitzen
 * der Kopfhörner springen Funken, und die Leuchtköder an den Peitschenfäden schimmern. Offen glühen die Organe weiß.
 * Doppelladung: Nach dem ersten Blitz ist das linke Organ leer (dunkel, ein Ring läuft mit dem Fenster ab), das rechte
 * lädt hell nach. Beim Aufbäumen (Phasenwechsel) gleißen beide weiß.
 */
function mantaDrawOrgans(e, x, y) {
  const C = COOP_MINI.manta,
    open = mantaOpen(e),
    surge = e.ph == 'surge',
    full = e.wideDuo ? C.open + C.cd : C.openSolo + C.cdSolo,
    q = open || surge ? 1 : e.ready ? 0.75 + 0.25 * Math.sin(tt * 10) : clamp(1 - (e.zapCd || 0) / full, 0, 0.6);
  for (const s of [-1, 1]) {
    const ox = x + s * 10,
      oy = y + 5,
      spent = e.chg && s < 0;
    if (spent) {
      // Leer: dunkles Organ, Ring läuft mit dem verbleibenden Fenster ab
      const k = clamp(e.chgT / MANTA.dbl.win, 0, 1);
      gxCircle(ox, oy, 4, '#0a1a20', 0.95);
      gxRing(ox, oy, 4 + 6 * k, 4 + 6 * k, '#ffffff', 0.9);
      gxRing(ox, oy, 5 + 6 * k, 5 + 6 * k, '#7ff0e0', 0.6);
    } else if (e.chg) {
      // Das zweite Organ lädt: fester, pulsierender Punkt, der wächst, bis die zweite Ladung bereit ist
      const k = e.ready ? 1 : clamp(1 - (e.zapCd || 0) / MANTA.dbl.gap, 0, 1);
      coopSpot(ox, oy, 2 + 2.5 * k, k >= 1 ? '#ffffff' : '#bffcff', 0.6 + 0.4 * Math.sin(tt * 16));
    } else gxGlow(ox, oy, 7 + q * 5, open || surge || e.hitF > 0 ? '#e6fbff' : '#7ff0e0', 0.25 + q * 0.5);
    // Ab Phase 2 trägt jedes Organ eine feste Marke (auch bei "Klassisch"): hell = geladen
    if (e.st >= 2 && !open && !e.chg) coopSpot(ox, oy, 1.5, q > 0.7 ? '#ffffff' : '#5fa8b0', 0.9);
    gxGlow(x + s * 44, y - 19, 4, '#bffcff', 0.4 + 0.3 * Math.sin(tt * 3 + s));
  }
  // Treffer auf den offenen Bauch: heller Blitz zwischen den Organen
  if (open && e.hitF > 0) coopLine(x - 10, y + 5, x + 10, y + 5, 1.5, '#ffffff', 0.9);
  // Funken zwischen den Hornspitzen: geladen fast immer, beim Laden nur ab und zu
  if (((tt * 14) | 0) % (e.ready ? 2 : 5) == 0) mantaBolt(x - 5, y + 30, x + 5, y + 30, '#e8ffff', 0.5 + q * 0.4);
  if (surge) mantaDrawShell(x, y, 1, 0.6 + 0.4 * Math.sin(tt * 30));
}

/** Funkenhülle: gezackte Bögen auf einer Ellipse um den Leib. q = Ladung (0..1, mehr und hellere Bögen), a = Deckkraft. */
function mantaDrawShell(x, y, q, a) {
  const rx = 38,
    ry = 20,
    n = 12,
    on = Math.round(4 + q * 6); // so viele Bögen brennen gerade
  const pt = j => {
    const w = (j / n) * Math.PI * 2 + tt * 0.6;
    return [x + Math.cos(w) * rx, y + 2 + Math.sin(w) * ry];
  };
  const step = (tt * 8) | 0;
  for (let j = 0; j < n; j++) {
    if ((j * 7 + step) % n >= on) continue; // wechselnde Bögen aus und an: Knistern
    const [x0, y0] = pt(j),
      [x1, y1] = pt(j + 1),
      mx = (x0 + x1) / 2 + R(-2, 2),
      my = (y0 + y1) / 2 + R(-2, 2);
    gxLine(x0, y0, mx, my, 1, '#bffcff', a);
    gxLine(mx, my, x1, y1, 1, '#bffcff', a);
  }
  gxGlow(x, y + 2, 34, '#7ff0e0', 0.25 * a * (0.5 + q));
}

/** Gezackter Blitz von (x0, y0) nach (x1, y1) in Spielpixeln, a = Deckkraft, n = Zacken. */
function mantaBolt(x0, y0, x1, y1, col, a, n = 7) {
  let px = x0,
    py = y0;
  for (let j = 1; j <= n; j++) {
    const k = j / n,
      nx = x0 + (x1 - x0) * k + (j < n ? R(-5, 5) : 0),
      ny = y0 + (y1 - y0) * k + (j < n ? R(-3, 3) : 0);
    coopLine(px, py, nx, ny, 1, col, a);
    px = nx;
    py = ny;
  }
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/**
 * Gefahr an (x, y) für den Bot: Bahn des Sturzflugs, Blitzsäulen, Stromringe (mit Vorlauf, außer in der Lücke)
 * und der Kettenblitz (darunter, solange er sinkt).
 */
function mantaBotDanger(x, y) {
  const e = mantaFind();
  if (!e || !e.cols) return 0;
  let d = 0;
  if ((e.ph == 'mark' || e.ph == 'dive') && e.dv) {
    // Abstand zur Strecke der Bahn
    const [x0, y0, x1, y1] = e.dv,
      dx = x1 - x0,
      dy = y1 - y0,
      k = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    if (Math.hypot(x - x0 - dx * k, y - y0 - dy * k) < 105) d += 4e5;
  }
  for (const c of e.cols) if (c.t < MANTA.dive.colT && Math.hypot(x - c.x, y - c.y) < MANTA.dive.colR + 24) d += 4e5;
  const RG = MANTA.ring;
  for (const g of e.rg) {
    const r = Math.hypot(x - g.x, y - g.y),
      ahead = r - g.r; // so weit ist der Punkt noch vor dem Ring
    if (ahead > -RG.w - 10 && ahead < 80 && mantaAngDiff(Math.atan2(y - g.y, x - g.x), g.a) > RG.gap / 2 - 0.08) d += 3e5;
  }
  const F = e.fen;
  if (F && F.ph == 'on' && y - F.y > -20 && y - F.y < 70) d += 2e5;
  return d;
}

/**
 * Ziel des Bots am Leitrochen (vor dem Koop-Zug aus miniGoal): weg von der Bahn des Sturzflugs, in die Lücke eines
 * nahenden Stromrings, unter einen Kettenrochen, solange der Kettenblitz steht. Sonst null.
 */
function mantaBotGoal(p) {
  const e = mantaFind();
  if (!e || !e.cols || e.y < 0) return null;
  const low = H - 110;
  if ((e.ph == 'mark' || e.ph == 'dive') && e.dv) {
    // Die Ecke unten, die am weitesten von der Bahn liegt
    const [x0, y0, x1, y1] = e.dv,
      far = ([cx, cy]) => {
        const dx = x1 - x0,
          dy = y1 - y0,
          k = clamp(((cx - x0) * dx + (cy - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        return Math.hypot(cx - x0 - dx * k, cy - y0 - dy * k);
      };
    return [[150, low], [W / 2, low], [W - 150, low]].sort((a, b) => far(b) - far(a))[0];
  }
  const g = e.rg.find(g => Math.hypot(p.x - g.x, p.y - g.y) > g.r);
  if (g && Math.hypot(p.x - g.x, p.y - g.y) - g.r < 260) {
    const r = clamp(Math.hypot(p.x - g.x, p.y - g.y), 200, H - g.y - 60);
    return [g.x + Math.cos(g.a) * r, g.y + Math.sin(g.a) * r];
  }
  if (e.fen && p.y - e.fen.y < 260) {
    const pair = G.en.filter(r => r.k == 'rayc' && r.pid == e.fen.pid && !r.dead);
    if (pair.length) {
      const r = pair.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      return [r.x, Math.max(r.y + 140, low)];
    }
  }
  return null;
}

/* ---------- Anmeldung im Sektor-System ---------- */

SEC_EXT.push({
  /** Mini-Boss des Tiefenschlunds erzeugen. */
  mini: th => th == 'deep' && (mantaSpawn(), true),
  upd(e, dt) {
    if (e.k == 'manta') return mantaUpd(e, dt);
    if (e.k == 'rayc') return mantaUpdRayC(e, dt);
    return false;
  },
  hit: (e, bl) => (e.k == 'manta' ? mantaHit(e, bl) : false),
  draw(e) {
    if (e.k == 'manta') return mantaDraw(e);
    if (e.k == 'rayc') return mantaDrawRayC(e);
    return false;
  },
  update: mantaUpdate,
  below: mantaBelow,
  above: mantaAbove,
  botGoal: mantaBotGoal,
  botDanger: mantaBotDanger
});
