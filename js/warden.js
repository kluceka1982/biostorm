/* Biostorm · Ereigniswächter (Mini-Boss der Singularität, LV 7), ab v0.6.11 "Überladung"
   Vorher kannte er nur ein Muster (Schüsse fangen, zurückwerfen, kurz offen) und öffnete sich von selbst; allein
   knackte ein Ladeschuss die Hülle sofort. Jetzt kämpft er in drei Phasen nach seiner Energie:
   1. Fangen (über WARDEN.st2): pendelt oben, fängt jeden Schuss im Fangfeld und wirft die Beute im Takt als Fächer
      zurück (je mehr gefangen, desto dichter). Alle paar Sekunden kommen zwei Umkreiser dazu.
   2. Gezeitensog (bis WARDEN.st3): zieht die Schiffe zu sich, die Trennlinie des Fangfelds kippt hin und her,
      die Beute fliegt als zweiarmige Spirale zurück.
   3. Kollaps: sinkt tiefer, zwei Glutarme der Akkretionsscheibe kreisen um ihn (Berührung kostet Schild), die
      Hälften laufen schneller aus, er wirft öfter zurück.
   Koop-Zug "Überladung" (Werte in COOP_MINI.warden, js/coop.js): Das Fangfeld hat zwei Hälften, getrennt durch eine
   Linie durch seine Mitte. Jeder gefangene Schuss füllt die Hälfte auf der Seite, auf der sein Schütze steht
   (wer auf der Naht steht, füllt nichts). Eine volle Hälfte glüht weiß und bleibt eine Weile voll, dann läuft sie
   aus. Sind beide Hälften voll, bevor er die Beute zurückwirft, platzt die Hülle (Überlast): Der Kern liegt lange
   offen. Zu zweit nimmt jeder eine Seite (eine volle Hälfte hält nur kurz), allein hält sie länger, so dass man
   hinüberfliegen kann. Ohne den Zug bleibt nur das kurze Ausatmen nach jedem Rückwurf (gedämpfter Schaden): sehr zäh.
   An jeder Phasenschwelle wird die Energie festgehalten: Er krampft (unverwundbar, Hälften leer) und beginnt die
   nächste Phase. So überspringt man keine Phase.
   Alles liegt im Gegner-Datensatz e (läuft so über G.en auch beim Gast): st Phase, ph Zustand, pt Zustandszeit,
   f/h/fi/fo Füllstand, Haltezeit, letzte Füllung und Füller je Hälfte, fl Aufblitzen je Hälfte (2 = Naht),
   da Neigung der Trennlinie, mt Uhr des Pendelns, cap gefangene Schüsse, arm Winkel der Glutarme.
   Globale Namen mit warden/WARDEN_ (void* gehört js/void.js, das Sprite steht in js/sectorart.js). Anbindung über
   SEC_EXT (js/sector.js): mini, upd, draw, update, post, above, botGoal, botDanger; Treffer über coopHit (js/coop.js).
   Das Ziel beim Füllen kennt der Bot aus tools/balance.mjs (miniGoal → wardenBotGoal). */

/* ---------- Werte ---------- */

/**
 * Phasen und Angriffe. Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640). Listen mit Index = Phase (1–3).
 * st2/st3: Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt; surge: so lange krampft er beim Wechsel.
 * hp: Faktor auf die Energie allein, duoHp zu zweit (statt COOP_HP).
 * catchR: Reichweite des Fangfelds. shut: so lange fängt er, bevor er zurückwirft; warn: Vorwarnung davor.
 * fanMin/fanMax: so viele Kugeln wirft er mindestens/höchstens zurück; spiral: Drehung je Kugel in der Spirale.
 * swing: Pendeln (ax Breite, sp Tempo, y Höhe); tilt: größte Neigung der Trennlinie und ihr Tempo.
 * leakK: Faktor auf das Auslaufen der Hälften. call: Abstand der Umkreiser (0 = keine).
 * pull: Gezeitensog auf die Schiffe (px/s). arm: Glutarme in Phase 3 (r0 innen, len Länge, n Glieder, sp Drehung,
 *   hitR Trefferweite, dmg Schaden).
 */
const WARDEN = {
  st2: 0.6,
  st3: 0.25,
  surge: 1.5,
  hp: 2.7,
  duoHp: 5.6,
  catchR: 110,
  shut: [0, 5.2, 4.8, 4.2],
  warn: 0.7,
  fanMin: 5,
  fanMax: 18,
  spiral: 0.52,
  swing: { ax: [0, 200, 170, 140], sp: [0, 0.45, 0.55, 0.38], y: [0, 140, 150, 230] },
  tilt: { a: [0, 0, 0.7, 0.55], sp: [0, 0, 0.5, 0.7] },
  leakK: [0, 1, 1.15, 1.5],
  call: [0, 9, 12, 0],
  pull: [0, 0, 34, 24],
  arm: { r0: 70, len: 112, n: 26, sp: 0.95, hitR: 13, dmg: 18 }
};

// Grundwerte wie in ENEMY (js/game.js); die Energie wächst mit bal().hp und WARDEN.hp/duoHp
ENEMY.warden = { r: 44, hp: 60, val: 120, pts: 3000, drop: 1 };

/* ---------- Kleine Helfer ---------- */

/** Der erste lebende Ereigniswächter (oder null). */
const wardenFind = () => G.en.find(e => e.k == 'warden' && !e.dead) || null;

/** Neuen Zustand setzen. */
function wardenPhase(e, ph) {
  e.ph = ph;
  e.pt = 0;
}

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function wardenGate(e) {
  if (e.st == 1) return e.max * WARDEN.st2;
  if (e.st == 2) return e.max * WARDEN.st3;
  return 0;
}

/** Ist die Hülle offen (Überlast oder kurzes Ausatmen nach dem Rückwurf)? */
const wardenOpen = e => e.ph == 'over' || e.ph == 'vent';

/** Werte des Koop-Zugs je nach Besetzung: zu zweit hält eine volle Hälfte nur kurz, allein länger. */
function wardenCfg() {
  const C = COOP_MINI.warden,
    duo = coopDuo();
  return { hold: duo ? C.hold : C.holdSolo, open: duo ? C.open : C.openSolo, vent: duo ? C.ventDuo : C.ventK };
}

/**
 * Auf welcher Seite der Trennlinie liegt Punkt (x, y)? Rückgabe { side: 0 (links der Linie) oder 1, d: Abstand
 * zur Linie }. Die Linie läuft durch die Mitte des Wächters und ist um e.da geneigt (0 = senkrecht).
 */
function wardenSide(e, x, y) {
  const nx = Math.cos(e.da || 0),
    ny = -Math.sin(e.da || 0),
    d = (x - e.x) * nx + (y - e.y) * ny;
  return { side: d < 0 ? 0 : 1, d: Math.abs(d) };
}

/** Schwerpunkt-Winkel der Hälfte s (Bildwinkel, y nach unten): Hälfte 0 links der Linie, 1 rechts. */
const wardenHalfAng = (e, s) => Math.atan2(Math.sin(e.da || 0), -Math.cos(e.da || 0)) + (s ? Math.PI : 0);

/** Punkt j (0..n-1) des Glutarms k (0/1) in Logikpixeln. Die Arme drehen sich und krümmen sich nach außen. */
function wardenArmPt(e, k, j) {
  const A = WARDEN.arm,
    a = e.arm + k * Math.PI + j * 0.09,
    r = A.r0 + (j / (A.n - 1)) * A.len;
  return [e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.8];
}

/* ---------- Erscheinen ---------- */

/** Mini-Boss der Singularität erzeugen. Energie zu zweit über WARDEN.duoHp statt COOP_HP (e.max ist dann schon gesetzt). */
function wardenSpawn() {
  const e = mkE('warden', { x: W / 2, y: -60, t: 0, mt: 0, mini: 1, st: 1, ph: 'shut', pt: 0 });
  Object.assign(e, { cap: 0, callT: WARDEN.call[1], da: 0, arm: 0, f: [0, 0], h: [0, 0], fi: [9, 9], fo: [-1, -1], fl: [0, 0, 0], tickT: 0 });
  e.hp *= G.players.length > 1 ? WARDEN.duoHp : WARDEN.hp;
  e.max = e.hp;
  G.en.push(e);
}

/* ---------- Bewegung und Ablauf (aus sectorUpdEnemy über SEC_EXT.upd) ---------- */

/** Ein Bild des Ereigniswächters. Gibt immer true zurück (Bewegung ist erledigt). */
function wardenUpd(e, dt) {
  const st = e.st,
    S = WARDEN.swing,
    C = COOP_MINI.warden,
    cfg = wardenCfg();
  e.t += dt;
  e.pt += dt;
  for (let j = 0; j < 3; j++) e.fl[j] = Math.max(0, e.fl[j] - dt);
  if (e.tickT > 0) e.tickT -= dt;

  // Pendeln: In der Überlast schwebt er fast still (eigene Uhr, damit er beim Weiterpendeln nicht springt)
  e.mt += dt * (e.ph == 'over' ? 0.25 : e.ph == 'surge' ? 0 : 1);
  const tx = W / 2 + S.ax[st] * Math.sin(e.mt * S.sp[st]);
  e.x += (tx - e.x) * Math.min(1, dt * 3);
  e.y += (S.y[st] - e.y) * Math.min(1, dt * 1.2);
  e.da = WARDEN.tilt.a[st] * Math.sin(e.t * WARDEN.tilt.sp[st]);
  if (st == 3) e.arm += WARDEN.arm.sp * dt;

  // Phase vorbei? Energie auf der Schwelle festhalten und krampfen
  const gate = wardenGate(e);
  if (gate && e.hp <= gate && e.ph != 'surge') {
    e.hp = gate;
    wardenSurge(e);
  }

  // Schadensfaktor: voll nur in der Überlast, beim Ausatmen gedämpft (alter Weg), sonst prallt alles ab (wardenHit)
  e.dmgK = e.ph == 'over' ? C.dmg : cfg.vent;

  // Hälften: voll halten, danach auslaufen, wenn eine Weile nichts nachkommt
  for (let s = 0; s < 2; s++) {
    e.fi[s] += dt;
    if (e.h[s] > 0) {
      e.h[s] -= dt;
      if (e.h[s] <= 0) e.f[s] = 0.999; // Haltezeit vorbei: ab jetzt läuft sie aus
    } else if (e.fi[s] > 0.5 && e.f[s] > 0) e.f[s] = Math.max(0, e.f[s] - C.leak * WARDEN.leakK[st] * dt);
  }

  switch (e.ph) {
    case 'shut':
      if (e.pt > WARDEN.shut[st]) {
        wardenPhase(e, 'warn');
        sfx('charge');
      }
      break;
    case 'warn':
      if (e.pt > WARDEN.warn) wardenThrow(e);
      break;
    case 'vent':
      if (e.pt > C.vent) wardenClose(e);
      break;
    case 'over':
      if (e.pt > cfg.open) wardenClose(e);
      break;
    case 'surge':
      // Krampf beim Phasenwechsel: zittert auf der Stelle, Fugen gleißen (wardenDraw)
      e.x += Math.sin(e.t * 50) * 1.5;
      if (e.pt > WARDEN.surge) {
        e.st = Math.min(3, st + 1);
        e.callT = WARDEN.call[e.st] * 0.5;
        wardenClose(e);
      }
      break;
  }

  // Begleiter: zwei Umkreiser auf der Seite, auf der er gerade nicht steht
  if (WARDEN.call[st] && e.ph != 'surge' && (e.callT -= dt) <= 0) {
    e.callT = WARDEN.call[st];
    voidOrbiters(e.x < W / 2 ? W * 0.75 : W * 0.25, 2);
  }
  // Glutarme (Phase 3): Berührung kostet Schild
  if (st == 3 && e.ph != 'surge') wardenArmHit(e);
  return true;
}

/** Fangfeld schließen: Hälften leer, neue Fangzeit. */
function wardenClose(e) {
  wardenPhase(e, 'shut');
  e.f = [0, 0];
  e.h = [0, 0];
  e.fo = [-1, -1];
  sfx('lock');
}

/** Phasenwechsel: Energie steht auf der Schwelle, Beute und Füllung verfallen, er krampft. */
function wardenSurge(e) {
  wardenPhase(e, 'surge');
  e.cap = 0;
  e.f = [0, 0];
  e.h = [0, 0];
  sfx(e.st == 1 ? 'bossRage' : 'bossRoar');
  sfx(sfxHas('gravity') ? 'gravity' : 'warn');
  pfxNet('burst', e.x, e.y, 1.4, '#c8b0ff');
  addShake(4);
}

/**
 * Rückwurf: Die gefangenen Schüsse fliegen zurück (mindestens fanMin). Phase 1 als Fächer auf den nächsten Piloten,
 * ab Phase 2 als zweiarmige Spirale, deren Kugeln nach außen immer schneller werden. Danach atmet er kurz aus.
 */
function wardenThrow(e) {
  const n = clamp(e.cap, WARDEN.fanMin, WARDEN.fanMax) + (e.st == 3 ? 4 : 0),
    p = target(e.x, e.y),
    a = Math.atan2(p.y - e.y, p.x - e.x),
    sp = ebs();
  if (e.st == 1) for (let j = 0; j < n; j++) eShot(e.x, e.y + 10, a + (j - (n - 1) / 2) * 0.11, sp * 0.9);
  else
    for (let j = 0; j < n; j++) {
      const arm = j % 2 ? Math.PI : 0,
        k = (j >> 1) / Math.max(1, n >> 1);
      eShot(e.x, e.y, a + arm + (j >> 1) * WARDEN.spiral, sp * (0.55 + 0.5 * k));
    }
  e.cap = 0;
  e.f = [0, 0];
  e.h = [0, 0];
  e.fo = [-1, -1];
  wardenPhase(e, 'vent');
  sfx(sfxHas('warp') ? 'warp' : 'laser');
  pfxNet('burst', e.x, e.y, 1, '#c8b0ff');
}

/** Überlast: beide Hälften voll. Die Platten springen auf, die Beute verglüht im Kern. */
function wardenOverload(e) {
  if (coopDuo() && e.fo[0] >= 0 && e.fo[1] >= 0 && e.fo[0] != e.fo[1]) coopMark(e); // Abzeichen Doppelschlag
  wardenPhase(e, 'over');
  e.cap = 0;
  e.f = [1, 1];
  e.h = [0, 0];
  sfx('shieldDown');
  sfx(sfxHas('implode') ? 'implode' : 'boomBig');
  pfxNet('burst', e.x, e.y, 1.6, '#ffffff');
  pfxNet('burst', e.x, e.y, 1, '#ffc08a');
  addShake(3);
}

/**
 * Fangfeld: Eigene Schüsse in Reichweite verschwinden in der Umlaufbahn (aus SEC_EXT.update, nach den Gegnern).
 * Jeder gefangene Schuss füllt die Hälfte auf der Seite seines Schützen, gemessen an dessen Schaden (Ladeschuss viel).
 */
function wardenCatch(e) {
  if (wardenOpen(e)) return;
  const C = COOP_MINI.warden,
    need = C.need * bal().hp,
    cfg = wardenCfg();
  for (const b of G.pb) {
    if (b.dead || Math.hypot(b.x - e.x, b.y - e.y) > WARDEN.catchR) continue;
    b.dead = 1;
    e.cap++;
    if (e.ph == 'surge') continue; // im Krampf schluckt er alles, ohne dass es zählt
    // Seite nach dem Schützen (bei unbekanntem Schützen nach dem Schuss selbst)
    const o = b.o && alive(b.o) ? b.o : b,
      { side, d } = wardenSide(e, o.x, o.y);
    if (d < C.seam) {
      e.fl[2] = 0.2; // Naht: Trennlinie flackert, nichts füllt sich
      continue;
    }
    e.fl[side] = 0.15;
    if (e.h[side] > 0) continue; // schon voll
    e.fi[side] = 0;
    e.fo[side] = coopShooter(b);
    e.f[side] = Math.min(1, e.f[side] + b.d / need);
    if (e.tickT <= 0) {
      sfx('tick');
      e.tickT = 0.09;
    }
    if (e.f[side] >= 1) {
      // Hälfte voll: weiß, hält eine Weile
      e.h[side] = cfg.hold;
      sfx('lock');
      const a = wardenHalfAng(e, side);
      pfxNet('burst', e.x + Math.cos(a) * WARDEN.catchR * 0.7, e.y + Math.sin(a) * WARDEN.catchR * 0.7, 0.6, '#e8dcff');
      if (e.h[1 - side] > 0) {
        wardenOverload(e);
        return;
      }
    }
  }
}

/** Glutarme in Phase 3: Wer ein Glied berührt, verliert Schild (hurt hat eigene Unverwundbarkeit danach). */
function wardenArmHit(e) {
  const A = WARDEN.arm;
  for (const p of G.players) {
    if (!alive(p)) continue;
    for (let k = 0; k < 2; k++)
      for (let j = 0; j < A.n; j += 2) {
        const [x, y] = wardenArmPt(e, k, j);
        if (Math.hypot(p.x - x, p.y - y) < A.hitR) {
          hurt(p, A.dmg);
          k = 2;
          break;
        }
      }
  }
}

/**
 * Treffer (aus coopHit, js/coop.js): offen zählen die normalen Regeln (undefined), sonst prallt der Schuss ab.
 * Meist erreicht ein Schuss die Hülle gar nicht, weil das Fangfeld ihn vorher schluckt.
 */
function wardenHit(e, bl) {
  if (wardenOpen(e)) return undefined;
  clink(bl);
  return true;
}

/** Gezeitensog ab Phase 2 (aus SEC_EXT.post nach der Steuerung): zieht jedes Schiff zur Mitte des Wächters. */
function wardenPost(p, dt) {
  const e = wardenFind();
  if (!e || !alive(p) || e.y < 0) return;
  const pull = WARDEN.pull[e.st];
  if (!pull || e.ph == 'over' || e.ph == 'surge') return;
  const dx = e.x - p.x,
    dy = e.y - p.y,
    d = Math.hypot(dx, dy) || 1;
  p.x += (dx / d) * pull * dt;
  p.y += (dy / d) * pull * dt;
  evKeepIn(p);
}

/* ---------- Zeichnen ---------- */

/**
 * Ereigniswächter zeichnen: Glutarme, Fangfeld mit zwei Hälften und Trennlinie, kreisende Beute, Leib.
 * Alles Wichtige aus festen Pixeln (auch bei Grafik "Klassisch" lesbar), Licht nur zusätzlich. Ändert keinen Zustand.
 */
function wardenDraw(e) {
  const x = lx(e.x),
    y = lx(e.y),
    open = wardenOpen(e),
    fl = e.flash > 0;
  if (e.st == 3) wardenDrawArms(e);
  if (!open) wardenDrawField(e, x, y);
  // Vorwarnung: Hülle blitzt weiß; Krampf: Fugen gleißen violett
  if (e.ph == 'warn' && ((tt * 14) | 0) % 2) gxGlow(x, y, 34, '#ffffff', 0.6);
  if (e.ph == 'surge') {
    gxGlow(x, y, 40, '#c8b0ff', 0.5 + 0.3 * Math.sin(tt * 30));
    gxRing(x, y, 30 + ((tt * 40) % 12), 30 + ((tt * 40) % 12), '#e8dcff', 0.7);
  }
  // Offen: Kern glüht (Überlast hell und flackernd, Ausatmen nur schwach)
  if (e.ph == 'over') {
    gxGlow(x, y, 38, '#ffc08a', 0.7 + 0.2 * Math.sin(tt * 9));
    for (let j = 0; j < 6; j++) {
      // Entladungen zwischen den aufgesprungenen Platten (feste Pixel)
      const a = tt * 5 + (j / 6) * TAU,
        r = 16 + 6 * Math.sin(tt * 23 + j);
      gxLine(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a + 0.3) * r, y + Math.sin(a + 0.3) * r, 1, '#fff4c8', 0.9);
    }
  } else if (e.ph == 'vent') gxGlow(x, y, 20, '#ffa858', 0.35);
  spr(open ? SP.en_wardenOpen : SP.en_warden, e.x, e.y, { sh: 8, fl });
  // Gefangene Schüsse: helle Punkte auf zwei Bahnen, je mehr, desto dichter
  const n = Math.min(24, e.cap);
  for (let j = 0; j < n; j++) {
    const a = tt * (j % 2 ? 3 : -2.4) + (j / Math.max(1, n)) * TAU,
      r = j % 2 ? 38 : 44;
    gxRect(snap(x + Math.cos(a) * r), snap(y + Math.sin(a) * r * 0.85), 1.5, 1.5, '#ffffff', 0.9);
  }
  return true;
}

/**
 * Fangfeld: zwei Halbkreise aus Pixeln. Jede Hälfte füllt sich von unten (Seite der Piloten) nach oben violett;
 * voll glüht sie weiß, und die weißen Punkte schwinden mit der Haltezeit von oben. Die Trennlinie ist gestrichelt.
 */
function wardenDrawField(e, x, y) {
  const r = lx(WARDEN.catchR),
    N = 28,
    hold = wardenCfg().hold;
  for (let s = 0; s < 2; s++) {
    const c = wardenHalfAng(e, s),
      dir = s ? -1 : 1, // Hälfte 0 läuft gegen, Hälfte 1 mit dem Uhrzeigersinn von unten nach oben
      a0 = c - (dir * Math.PI) / 2,
      full = e.h[s] > 0,
      hk = full ? clamp(e.h[s] / hold, 0, 1) : 0,
      flash = e.fl[s] > 0;
    if (full) gxGlow(x + Math.cos(c) * r * 0.6, y + Math.sin(c) * r * 0.6, 26, '#e8dcff', 0.35 + 0.15 * Math.sin(tt * 10));
    else if (e.f[s] > 0) gxGlow(x + Math.cos(c) * r * 0.6, y + Math.sin(c) * r * 0.6, 10 + 14 * e.f[s], '#a57aff', 0.25 * e.f[s] + (flash ? 0.2 : 0));
    for (let j = 0; j <= N; j++) {
      const k = j / N,
        a = a0 + dir * Math.PI * k;
      // leer: gedämpftes Violett, aber auch auf dunklem Boden noch klar als Halbkreis zu sehen
      let col = '#8a64d0',
        al = 0.6,
        sz = 2;
      if (full) {
        const lit = k <= hk;
        col = lit ? '#ffffff' : '#c8a0ff';
        al = lit ? 0.75 + 0.25 * Math.sin(tt * 12 + j) : 0.8;
        sz = 3;
      } else if (k <= e.f[s]) {
        col = flash ? '#f0e4ff' : '#b48cff';
        al = 1;
        sz = 3;
      }
      gxRect(snap(x + Math.cos(a) * r) - sz / 2, snap(y + Math.sin(a) * r) - sz / 2, sz, sz, col, al);
    }
  }
  // Trennlinie (gestrichelt): flackert, wenn Schüsse von der Naht kommen
  const ux = Math.sin(e.da || 0),
    uy = Math.cos(e.da || 0),
    seam = e.fl[2] > 0;
  for (let j = -8; j <= 8; j++) {
    if (j % 2) continue;
    const q = (j / 8) * (r + 6);
    gxRect(snap(x + ux * q) - 1, snap(y + uy * q) - 1, 2, 2, seam ? '#ffd25e' : '#e8dcff', seam ? 0.95 : 0.6);
  }
}

/** Glutarme der Akkretionsscheibe (Phase 3): Glieder aus Glut, innen weißglühend. */
function wardenDrawArms(e) {
  const A = WARDEN.arm,
    dim = e.ph == 'surge' ? 0.4 : 1;
  for (let k = 0; k < 2; k++)
    for (let j = 0; j < A.n; j++) {
      const [px, py] = wardenArmPt(e, k, j),
        x = lx(px),
        y = lx(py),
        s = j < 6 ? 4 : 3;
      gxRect(snap(x) - s / 2, snap(y) - s / 2, s, s, j < 6 ? '#fff0cc' : j % 3 ? '#ff8a3a' : '#ffd25e', 0.95 * dim);
      if (j % 3 == 0) gxGlow(x, y, 8, '#ffa858', 0.45 * dim);
    }
}

/** Über allem: Fäden des Gezeitensogs von jedem Schiff zum Wächter (Phase 2–3), zeigen Richtung und Stärke. */
function wardenAbove() {
  const e = wardenFind();
  if (!e || e.y < 0 || !WARDEN.pull[e.st] || e.ph == 'over' || e.ph == 'surge') return;
  const x = lx(e.x),
    y = lx(e.y);
  for (const p of G.players) {
    if (!alive(p)) continue;
    const px = lx(p.x),
      py = lx(p.y);
    for (let k = -1; k <= 1; k++) {
      const w = ((tt * 0.8 + k * 0.33) % 1 + 1) % 1; // wandernder Lichtpunkt auf dem Faden
      gxBezier([px + k * 4, py - 8], [px + k * 6, py - 50], [x + k * 16, y + 60], [x, y + 30], '#a57aff', 0.22);
      gxRect(snap(px + (x - px) * w + k * 4), snap(py - 8 + (y + 30 - py + 8) * w), 1, 1, '#e8dcff', 0.7);
    }
  }
}

/* ---------- Balance-Bot (tools/balance.mjs) ---------- */

/** Gefahr an (x, y) für den Bot: die Glutarme in Phase 3 (auch ein Stück voraus, weil sie sich drehen). */
function wardenBotDanger(x, y) {
  const e = wardenFind();
  if (!e || e.st != 3 || !e.f) return 0;
  const A = WARDEN.arm,
    arm0 = e.arm;
  let d = 0;
  for (const ahead of [0, 0.25, 0.5]) {
    e.arm = arm0 + A.sp * ahead;
    for (let k = 0; k < 2; k++)
      for (let j = 0; j < A.n; j += 2) {
        const [px, py] = wardenArmPt(e, k, j);
        if (Math.hypot(x - px, y - py) < A.hitR + 22) d += 3e5;
      }
  }
  e.arm = arm0;
  return d;
}

/**
 * Ziel des Bots für den Koop-Zug (aus miniGoal): Zu zweit füllt jeder seine Hälfte (Pilot 1 links, Pilot 2 rechts
 * der Trennlinie), allein erst die vollere Hälfte fertig, dann hinüber zur anderen. Offen oder im Krampf null
 * (dann gilt das übliche Ziel: unter ihn). low = Flughöhe des Bots.
 */
function wardenBotGoal(e, p, duo, low) {
  if (!e.f || e.ph == 'over' || e.ph == 'vent' || e.ph == 'surge') return null;
  let s;
  if (duo) s = p.i;
  else if (e.h[0] > 0 || e.h[1] > 0) s = e.h[0] > 0 ? 1 : 0;
  else if (e.f[0] > 0.05 || e.f[1] > 0.05) s = e.f[0] >= e.f[1] ? 0 : 1;
  else s = wardenSide(e, p.x, p.y).side; // beide leer: die Hälfte, auf deren Seite man schon steht
  // Trennlinie auf Höhe des Bots, dann ein gutes Stück daneben (Naht meiden); Vorhalt fürs Pendeln
  const lineX = e.x + (low - e.y) * Math.tan(e.da || 0),
    off = (COOP_MINI.warden.seam + 30) * (s ? 1 : -1);
  return [clamp(lineX + off, 70, W - 70), low];
}

/* ---------- Anmeldung im Sektor-System ---------- */

SEC_EXT.push({
  /** Mini-Boss der Singularität erzeugen. */
  mini: th => th == 'void' && (wardenSpawn(), true),
  upd: (e, dt) => (e.k == 'warden' ? wardenUpd(e, dt) : false),
  draw: e => (e.k == 'warden' ? wardenDraw(e) : false),
  /** Fangfeld nach der Bewegung der Schüsse. */
  update() {
    for (const e of G.en) if (e.k == 'warden' && !e.dead) wardenCatch(e);
  },
  post: wardenPost,
  above: wardenAbove,
  botDanger: wardenBotDanger
});
