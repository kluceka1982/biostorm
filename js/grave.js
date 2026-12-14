/* Biostorm · Sektor Schiffsfriedhof (ab v0.4.4): Wrackfeld einer verlorenen Flotte, fast ohne Licht.

   Alternative zu Station Kerberos auf Ebene 2 der Sternenkarte (LV[5], Thema 'grave', js/core.js).
   Inhalt wie bei den übrigen Sektoren:
   - vier eigene Gegner: Bergungsdrohnen (Suchscheinwerfer; wer zu lange im Kegel bleibt, bekommt eine Salve),
     tote Geschütztürme (liegen dunkel auf den Wracks und fahren hoch, wenn ein Schiff nahe kommt),
     Treibminen (piepen und blinken, dann zünden sie), Enterkapseln (zielen mit einer Warnlinie, dann Sturzflug)
   - Ereignis Stromausfall: Das Bild wird dunkel, nur die Schiffe tragen ein kleines Licht; Bergungsdrohnen kommen
   - Mini-Boss Abschleppkreuzer: wirft einen Haken an der Kette und zieht einen Piloten zu sich. Solange der Haken
     draußen ist, ist die Winde offen (verwundbar); ein abgeschossener Haken legt den Kreuzer kurz lahm.
     Ab v0.6.2 (Phil: häufiger und schwerer) wirft er öfter, hält vor, lenkt nach, ab halber Energie zwei Haken;
     ein Haken, der schon zugepackt hat, lässt sich nur schwer freischießen (TOW_CFG)
   - Boss Totenadmiral: Totes Flaggschiff im Dunkeln. Ein Pilot trägt einen Suchscheinwerfer (wechselt zu zweit
     alle 15 s), der Lichtkegel folgt dem Schiff träge. Nur im Licht zeigen sich die Schwachstellen, und nur dann
     nehmen sie Schaden. Drei Geschütztürme feuern und bauen sich nach einer Weile wieder auf.
     Keine Text-Hinweise: Lichtkegel, grünes Glimmen der Schwachstellen, Klänge.
   - Bonus-Etappe Bergung (BONUS_GAMES.salvage): Rettungskapseln einsammeln, Minen aus der Tiefe ausweichen
   Anbindung über SEC_EXT (js/sector.js) und BOSS_EXT (js/boss.js); Sprites kommen aus js/sectorart.js. */

/* ---------- Werte ---------- */

/** Grundwerte der Gegner wie in ENEMY (js/game.js): r Radius, hp Energie, val Credits, pts Punkte, drop Pickup-Chance. */
Object.assign(ENEMY, {
  salv: { r: 12, hp: 4, val: 7, pts: 220, drop: 0.05 },
  dturret: { r: 14, hp: 9, val: 11, pts: 330, drop: 0.08 },
  dmine: { r: 10, hp: 2, val: 4, pts: 120, drop: 0.02 },
  boarder: { r: 11, hp: 5, val: 8, pts: 260, drop: 0.05 },
  tow: { r: 52, hp: 120, val: 120, pts: 3000, drop: 1 },
  thook: { r: 12, hp: 10, val: 0, pts: 200, drop: 0 }
});
for (const k of ['salv', 'dturret', 'boarder']) ELITE_OK.add(k);

/** Bergungsdrohne: halber Öffnungswinkel und Länge des Lichtkegels, Zeit im Kegel bis zur Salve, Pause danach. */
const SALV_HALF = 0.22,
  SALV_LEN = 300,
  SALV_LOCK = 0.5,
  SALV_REST = 1.4;
/** Treibmine: Abstand, ab dem sie scharf wird, Zeit bis zur Zündung, Radius und Schaden der Explosion. */
const MINE_NEAR = 115,
  MINE_FUSE = 0.8,
  MINE_BLAST = 70,
  MINE_DMG = 22;
/** Enterkapsel: Vorwarnzeit (Warnlinie) und Tempo des Sturzflugs (+ je Feuerstufe der Balance). */
const BOARD_TEL = 0.8,
  BOARD_SPEED = 470;
/** Dunkelheit: Deckkraft beim Stromausfall bzw. im Bosskampf und Radius des Lichts um jedes Schiff (logische Pixel). */
const DARK_EVENT = 0.82,
  DARK_BOSS = 0.78,
  SHIP_LIGHT = 62;
/**
 * Abschleppkreuzer (ab v0.6.2 häufiger und schwerer): Hakentempo hinaus, Zug zurück, Schaden beim Ankommen,
 * Lähmung nach abgeschossenem Haken. Rhythmus: wait Sekunden pendeln, aim Sekunden zielen, dann Wurf; ab der
 * Hälfte der Energie (half) kürzer (waitHalf, aimHalf). Unter twin der Energie (ab v0.6.6, Phil: früher) wirft er
 * zwei Haken zugleich (Doppelwurf).
 * lead: so viele Sekunden zielt er der Bewegung des Piloten voraus; home: so stark (rad/s) dreht der Haken im Flug
 * nach; out: so lange fliegt er höchstens hinaus; grab: Fangradius; spread: Fächerwinkel des Doppelwurfs allein;
 * arm: seitlicher Abstand der beiden Ausleger beim Doppelwurf; grip: Schadensfaktor auf einen Haken, der schon einen
 * Piloten gepackt hat (v0.6.7, Phil: war viel zu schwer freizuschießen; jetzt die Schwachstelle: glüht grün, bricht
 * bei Treffern sichtbar auf, der Gezogene schießt sich in gut einer Sekunde frei; zu zweit gripDuo, damit das
 * Tauziehen der bessere Weg bleibt); soloHp: Energiefaktor
 * allein (Phil spielt Mini-Bosse allein; zu zweit gilt stattdessen COOP_HP aus js/coop.js).
 */
const TOW_THROW = 430,
  TOW_PULL = 175,
  TOW_DMG = 34,
  TOW_STUN = 2,
  TOW_CFG = { wait: 1.4, waitHalf: 0.9, aim: 0.75, aimHalf: 0.55, half: 0.5, twin: 0.8, lead: 0.45, home: 1.6, out: 1.3, grab: 23, spread: 0.3, arm: 16, grip: 1.5, gripDuo: 0.6, soloHp: 1.5 };

/**
 * Totenadmiral: hp Energie, Geschütze (gunHp, gunRespawn, Abstand der Salven gunT), Scheinwerfer (beamHalf halber
 * Öffnungswinkel, beamLen Länge, beamLag wie schnell der Kegel dem Schiff folgt, swap Trägerwechsel zu zweit),
 * Schwachstellen (weak gleichzeitig offen, weakMove Sekunden bis sie umziehen, weakR Trefferradius).
 * Lage der Geschütze und möglichen Schwachstellen als Versatz zur Mitte (logische Pixel, passend zu SP.admBody).
 */
BOSS_CFG.admiral = {
  restY: 150,
  sway: 110,
  hp: 480, // Bot kennt die Plätze; Menschen suchen erst mit dem Licht (dauert länger)
  gunHp: 34,
  gunRespawn: 16,
  gunT: 2.6,
  beamHalf: 0.2,
  beamLen: 620,
  beamLag: 1.6,
  swap: 15,
  weak: 2,
  weakMove: 9,
  weakR: 14,
  bodyRx: 116,
  bodyRy: 78,
  guns: [
    [-61, -43],
    [54, -48],
    [-64, 5]
  ],
  slots: [
    [0, 48],
    [-90, -18],
    [30, -14],
    [-28, -66],
    [26, -72],
    [-20, 22]
  ]
};

/* ---------- Dunkelheit ---------- */

/**
 * Dunkler Schleier über der Welt mit Lichtlöchern. Gemalt wird in ein kleines Canvas (ein Viertel der logischen
 * Auflösung, weich vergrößert), das jedes Bild neu hochgeladen wird. Es enthält keine geladenen Bilder, darum
 * keine Probleme mit file://. lights: [{ x, y, r }] runde Lichter, cones: [{ x, y, a, half, len }] Lichtkegel.
 */
const DARK_K = 0.25;
let GRAVE_DARK = null;
function drawDark(alpha, lights, cones) {
  if (!GRAVE_DARK) GRAVE_DARK = gxCanvas(W * DARK_K, H * DARK_K, () => {}, true);
  const g = GRAVE_DARK.getContext('2d'),
    k = DARK_K;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, GRAVE_DARK.width, GRAVE_DARK.height);
  g.fillStyle = `rgba(3,4,6,${alpha.toFixed(3)})`;
  g.fillRect(0, 0, GRAVE_DARK.width, GRAVE_DARK.height);
  // Lichter stanzen den Schleier aus (weicher Rand)
  g.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const r = l.r * k,
      gr = g.createRadialGradient(l.x * k, l.y * k, 0, l.x * k, l.y * k, r);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(l.x * k - r, l.y * k - r, r * 2, r * 2);
  }
  for (const c of cones) {
    const len = c.len * k,
      gr = g.createRadialGradient(c.x * k, c.y * k, 4, c.x * k, c.y * k, len);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.8, 'rgba(0,0,0,0.9)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(c.x * k, c.y * k);
    g.arc(c.x * k, c.y * k, len, c.a - c.half, c.a + c.half);
    g.closePath();
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  gxImg(GRAVE_DARK, 0, 0, { w: LW, h: LH, dyn: true });
}

/** Lichtkegel als sichtbarer, leicht gelber Schein (über dem Schleier, additiv). */
function drawConeGlow(x, y, a, half, len, col, al) {
  const n = 7;
  for (let j = 0; j < n; j++) {
    const aa = a - half + (j / (n - 1)) * half * 2;
    gxLine(lx(x), lx(y), lx(x + Math.cos(aa) * len), lx(y + Math.sin(aa) * len), 3, col, al * (j % 3 ? 0.5 : 1), true);
  }
}

/** Liegt Punkt (px, py) im Lichtkegel von (x, y) in Richtung a? */
function inCone(px, py, x, y, a, half, len) {
  const dx = px - x,
    dy = py - y,
    d = Math.hypot(dx, dy);
  if (d > len || d < 1) return d < 1;
  let da = Math.atan2(dy, dx) - a;
  da = Math.atan2(Math.sin(da), Math.cos(da)); // auf -π…π bringen
  return Math.abs(da) < half;
}

/** Gegnerische Kugeln leuchten im Dunkeln: nach dem Schleier noch einmal hell darüber zeichnen (fair bleiben). */
function drawShotsInDark() {
  for (const b of G.eb) {
    const s = ebul(PAL.eb)[((tt * 10) | 0) % 2];
    gxImg(s.img, lx(b.x) - 2.5, lx(b.y) - 2.5);
    gxCircle(lx(b.x), lx(b.y), 3, PAL.eb, 0.35, true);
  }
}

/** Lichter für den Schleier: jedes lebende Schiff, dazu Pickups ganz schwach. */
function shipLights(r = SHIP_LIGHT) {
  const l = [];
  for (const p of G.players) if (alive(p)) l.push({ x: p.x, y: p.y, r });
  for (const k of G.pk) l.push({ x: k.x, y: k.y, r: 22 });
  return l;
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Wellen der Schiffsfriedhof-Arten erzeugen (Einträge im Wellenskript WAVES[5], js/game.js). */
  spawn(k, o, side, big) {
    switch (k) {
      case 'salv':
        // Bergungsdrohnen schweben ein und schwenken ihre Scheinwerfer
        for (let i = 0; i < 2 + big; i++)
          G.en.push(
            mkE('salv', { x: wavePos(o) + (i - 0.5) * 120, y: -20 - i * 40, ty: R(70, 140), t: 0, lk: 0, ph: R(0, TAU), ang: Math.PI / 2 })
          );
        return true;
      case 'dturret':
        // Tote Geschütze liegen auf einem Wrack und ziehen mit dem Bild herab
        for (let i = 0; i < 2 + big; i++)
          G.en.push(mkE('dturret', { x: wavePos(o, 160, W - 160) + (i - 1) * 80, y: -20 - i * 40, on: 0, wake: 0, fireT: 1 }));
        return true;
      case 'dmine': {
        // Treibminen: lockere Reihe quer übers Feld
        const n = formation(3 + big);
        for (let i = 0; i < n; i++)
          G.en.push(mkE('dmine', { x: ((i + 0.5) / n) * (W - 200) + 100 + R(-30, 30), y: -20 - R(0, 80), t: R(0, 5), arm: 0 }));
        return true;
      }
      case 'boarder':
        for (let i = 0; i < formation(2 + big); i++)
          G.en.push(mkE('boarder', { x: wavePos(o) + (i - 0.5) * 90, y: -20 - i * 30, ty: R(80, 150), t: -i * 0.4, st: 0 }));
        return true;
    }
    return false;
  },

  /** Verhalten pro Bild. */
  upd(e, dt) {
    const D = bal().fire;
    switch (e.k) {
      case 'salv': {
        e.t += dt;
        if (e.t > 13) e.y += 90 * dt; // Abflug nach unten
        else e.y += (e.ty - e.y) * Math.min(1, dt * 1.5);
        e.x = clamp(e.x + Math.sin(e.t * 0.7 + e.ph) * 40 * dt, 60, W - 60);
        // Kegel schwenkt hin und her; wer darin bleibt, wird erfasst
        e.ang = Math.PI / 2 + Math.sin(e.t * 0.9 + e.ph) * 0.65;
        const seen = G.players.some(p => alive(p) && inCone(p.x, p.y, e.x, e.y, e.ang, SALV_HALF, SALV_LEN));
        if (e.lk < 0) e.lk += dt; // Pause nach einer Salve
        else if (seen) {
          if (e.lk == 0) sfx('searchlight');
          e.lk += dt;
          if (e.lk > SALV_LOCK) {
            waveAim(e, 0.12, D > 2 ? 3 : 2);
            e.lk = -SALV_REST;
          }
        } else e.lk = Math.max(0, e.lk - dt);
        if (e.y > H + 30) e.dead = 1;
        return true;
      }
      case 'dturret': {
        e.y += G.sv * dt;
        const p = target(e.x, e.y),
          near = Math.hypot(p.x - e.x, p.y - e.y) < 300;
        if (!e.on && near && e.y > 30) {
          // Fährt hoch: kurzes Flackern, dann feuert es
          e.on = 1;
          e.wake = 0.6;
          sfx('wake');
        }
        if (e.on) {
          if (e.wake > 0) e.wake -= dt;
          else if ((e.fireT -= dt) <= 0) {
            e.fireT = 1.9 / D + 0.6;
            waveAim(e, 0.14, 2);
          }
        }
        if (e.y > H + 30) e.dead = 1;
        return true;
      }
      case 'dmine': {
        e.t += dt;
        e.y += 38 * dt;
        e.x += Math.sin(e.t * 1.3) * 12 * dt;
        const p = target(e.x, e.y);
        if (!e.arm && Math.hypot(p.x - e.x, p.y - e.y) < MINE_NEAR && e.y > 0) {
          e.arm = MINE_FUSE;
          sfx('tick');
        }
        if (e.arm > 0 && (e.arm -= dt) <= 0) mineBlast(e);
        if (e.y > H + 30) e.dead = 1;
        return true;
      }
      case 'boarder': {
        e.t += dt;
        if (e.t < 0) return true;
        if (e.st == 0) {
          e.y += (e.ty - e.y) * Math.min(1, dt * 2);
          if (e.t > 1.1) {
            // Zielen: Richtung merken, Warnlinie zeigen
            const p = target(e.x, e.y);
            e.st = 1;
            e.tel = BOARD_TEL;
            e.a = Math.atan2(p.y - e.y, p.x - e.x);
            sfx('lock');
          }
        } else if (e.st == 1) {
          if ((e.tel -= dt) <= 0) {
            e.st = 2;
            sfx('charge');
          }
        } else {
          const sp = BOARD_SPEED + 30 * D;
          e.x += Math.cos(e.a) * sp * dt;
          e.y += Math.sin(e.a) * sp * dt;
        }
        if (e.y > H + 40 || e.x < -40 || e.x > W + 40 || e.y < -120) e.dead = 1;
        return true;
      }
      case 'tow':
        updTow(e, dt);
        return true;
      case 'thook':
        updHook(e, dt);
        return true;
    }
    return false;
  },

  /** Abschleppkreuzer ist gepanzert, solange sein Haken eingeholt ist. true = Schuss verbraucht. */
  hit(e, bl) {
    if (e.k == 'tow' && !towOpen(e)) {
      clink(bl);
      return true;
    }
    // Gepackte Klaue: jeder Treffer sprüht Funken (höchstens alle 0,08 s, damit das Netz nicht überläuft)
    if (e.k == 'thook' && e.st == 'pull' && !(e.sparkT > 0)) {
      e.sparkT = 0.08;
      pfxNet('sparks', e.x, e.y + 4, 5, '#fff08a', -Math.PI / 2, 1.2, 80, 220, 0.35);
    }
    return false;
  },

  /** Abgeschossen: Haken lähmt den Kreuzer, ein Kreuzer nimmt seinen Haken mit, Minen zünden (ohne Schaden). */
  kill(e) {
    if (e.k == 'thook') {
      const t = G.en.find(o => o.k == 'tow' && o.tid == e.tid && !o.dead);
      if (t) {
        t.stun = TOW_STUN;
        sfx('powerdown');
      }
    }
    if (e.k == 'tow') for (const h of G.en) if (h.k == 'thook' && h.tid == e.tid) h.dead = 1;
    if (e.k == 'dmine') pfxNet('burst', e.x, e.y, 0.6, '#ff7a4a');
  },

  /** Zeichnen der Schiffsfriedhof-Gegner (Lichter kommen in above über den Schleier). */
  draw(e) {
    const S = nestSpr('en_' + e.k), // Wiedergänger-Variante W (js/hulkart.js)
      fl = e.flash > 0,
      x = lx(e.x),
      y = lx(e.y);
    switch (e.k) {
      case 'salv':
        spr(S, e.x, e.y, { sh: 5, fl });
        hulkFx(e, x, y); // flackerndes Licht, Funken aus der Zange (js/hulkart.js)
        return true;
      case 'dturret':
        // Aus: dunkler Klotz; beim Hochfahren flackert das Auge, dann glüht es rot
        spr(e.on && !(e.wake > 0 && ((tt * 20) | 0) % 2) ? nestSpr('en_dturretOn') : S, e.x, e.y, { sh: 4, fl, tint: e.on ? null : '#8a8a8a' });
        return true;
      case 'dmine':
        spr(S, e.x, e.y, { sh: 4, fl });
        return true;
      case 'boarder':
        if (e.st == 1 && ((tt * 14) | 0) % 2) {
          // Warnlinie entlang des späteren Sturzflugs
          for (let j = 2; j < 26; j += 2)
            gxRect(snap(x + Math.cos(e.a) * j * 8), snap(y + Math.sin(e.a) * j * 8), 1, 1, '#ffcf6a', 0.8 - j * 0.02);
        }
        if (e.st == 2) gxLine(x, y, x - Math.cos(e.a) * 14, y - Math.sin(e.a) * 14, 2, '#ffb02e', 0.6);
        spr(S, e.x, e.y, { sh: 5, fl });
        hulkFx(e, x, y);
        return true;
      case 'tow':
        drawTow(e, x, y, fl);
        return true;
      case 'thook':
        // Gepackt zeichnet ihn above() über dem Schiff (sonst verdeckt es die Klaue), hier nur die freie Klaue
        if (e.st != 'pull' || e.tug) spr(nestSpr('en_towHook'), e.x, e.y, { sh: 4, fl });
        return true;
    }
    return false;
  },

  /** Ereignis Stromausfall (Wellenskript-Eintrag "event"). */
  startEvent(th) {
    if (th != 'grave') return false;
    G.ev = { k: 'blackout', ext: 1, t: 0, dur: 14, next: 1.5 };
    fText(W / 2, H / 2 - 60, 'Stromausfall', '#ffcf6a');
    sfx('powerdown');
    return true;
  },
  /** Stromausfall pro Bild: alle 3 s zwei Bergungsdrohnen. */
  updEvent(ev, dt) {
    if (ev.k != 'blackout') return false;
    ev.t += dt;
    if (ev.t > ev.dur) {
      G.ev = null;
      sfx('wake');
      return true;
    }
    if ((ev.next -= dt) <= 0 && ev.t < ev.dur - 3) {
      ev.next = 3;
      secExt('spawn', 'salv', new Set(['m']), Math.random() < 0.5 ? 1 : 0, 0);
    }
    return true;
  },

  /** Mini-Boss Abschleppkreuzer. */
  mini(th) {
    if (th != 'grave') return false;
    const e = mkE('tow', { x: W / 2, y: -60, ty: 110, t: 0, tid: (Math.random() * 1e9) | 0, ph: 'move', pt: 0, fireT: 1.6, callT: 7, stun: 0, mini: 1 });
    if (G.players.length == 1) e.hp *= TOW_CFG.soloHp; // allein zäher (zu zweit COOP_HP in sector.js)
    G.en.push(e);
    return true;
  },

  /** Am Haken: Das Schiff hängt am Haken und wird mitgezogen (nach updPlayers). */
  post(p) {
    const h = G.en.find(e => e.k == 'thook' && e.cp === p.i && !e.dead);
    if (!h) return;
    p.x = h.x;
    p.y = h.y + 22; // etwas unter der Klaue, damit sie über dem Schiff sichtbar bleibt
  },

  reset() {},

  /** Über allem: Dunkelheit (Stromausfall, Totenadmiral) und die Lichter der Gegner. */
  above() {
    const ev = G.ev,
      b = G.boss,
      boss = b && b.k == 'admiral' && !b.dying && !(b.intro > 1.5);
    let alpha = 0;
    if (ev && ev.k == 'blackout') {
      // Licht flackert erst zweimal aus, am Ende kommt es zurück
      const flick = ev.t < 1.2 ? (((ev.t * 6) | 0) % 2 ? 1 : 0.2) : 1;
      alpha = DARK_EVENT * flick * Math.min(1, Math.max(0, (ev.dur - ev.t) / 1.2));
    }
    if (boss) alpha = Math.max(alpha, DARK_BOSS * Math.min(1, b.t / 3));
    const cones = [];
    for (const e of G.en) if (e.k == 'salv' && !e.dead) cones.push({ x: e.x, y: e.y, a: e.ang, half: SALV_HALF, len: SALV_LEN });
    if (boss && b.lampBeam) cones.push({ x: b.lampBeam.x, y: b.lampBeam.y, a: b.lampBeam.a, half: BOSS_CFG.admiral.beamHalf, len: BOSS_CFG.admiral.beamLen });
    const lights = shipLights();
    if (ev && ev.k == 'blackout') flyLampLight(lights, cones); // Koop: nur ein Schiff trägt die Lampe (js/coopfly.js)
    if (alpha > 0.02) drawDark(alpha, lights, cones);

    // Lichter der Gegner bleiben im Dunkeln sichtbar
    for (const e of G.en) {
      const x = lx(e.x),
        y = lx(e.y);
      if (e.k == 'salv') {
        const lock = e.lk > 0;
        drawConeGlow(e.x, e.y, e.ang, SALV_HALF, SALV_LEN, lock ? '#ff6a4a' : '#ffe8a0', lock ? 0.09 + e.lk * 0.1 : 0.05);
        gxCircle(x, y + 2, 1.5, lock ? '#ff6a4a' : '#fffbe8');
      }
      if (e.k == 'dturret' && e.on) gxCircle(x, y, 1.5, '#ff3b48', ((tt * 4) | 0) % 2 ? 1 : 0.6);
      if (e.k == 'dmine') {
        const fast = e.arm > 0;
        if (((tt * (fast ? 16 : 2)) | 0) % 2) {
          gxCircle(x - 1, y - 1, 1.2, '#ff3b48');
          gxGlow(x, y, fast ? 14 : 6, '#ff3b48', fast ? 0.7 : 0.3);
        }
        if (fast) gxRing(x, y, lx(MINE_BLAST), lx(MINE_BLAST), '#ff3b48', 0.25 + 0.25 * Math.sin(tt * 30));
      }
      if (e.k == 'boarder') gxCircle(x, y - 6, 1.5, '#ffb02e', 0.9);
      if (e.k == 'thook' && e.st == 'pull' && !e.tug) drawHookCaught(e, x, y);
      if (e.k == 'tow' || e.k == 'thook') gxCircle(x, y + (e.k == 'tow' ? 10 : 0), 1.5, '#fffbe8', 0.8);
    }
    if (boss) drawAdmiralLights(b);
    if (alpha > 0.02) drawShotsInDark();
  }
});

/** Treibmine zündet: Schaden im Umkreis, ein paar langsame Splitter, sie selbst ist weg (ohne Belohnung). */
function mineBlast(e) {
  e.dead = 1;
  explode(e.x, e.y, 20, '#ff7a4a', 1, 'M');
  sfx('boom');
  for (const p of G.players) if (alive(p) && Math.hypot(p.x - e.x, p.y - e.y) < MINE_BLAST) hurt(p, MINE_DMG);
  if (G.eb.length < waveShotCap()) ring(e.x, e.y, 6, 105, R(0, 1));
}

/* ---------- Mini-Boss Abschleppkreuzer ---------- */

/** Der Kreuzer ist verwundbar, solange der Haken draußen ist oder er nach einem verlorenen Haken lahmliegt. */
const towOpen = e => e.stun > 0 || G.en.some(h => h.k == 'thook' && h.tid == e.tid && !h.dead);

/**
 * Pendelt oben über einem Piloten (2,6 s), zielt (0,8 s Leuchten und gestrichelte Linie), wirft den Haken.
 * Dazu Fächerschüsse und alle 7 s zwei Enterkapseln. Nach einem abgeschossenen Haken TOW_STUN Sekunden still.
 */
function updTow(e, dt) {
  e.t += dt;
  e.pt += dt;
  e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
  if (e.stun > 0) {
    e.stun -= dt;
    return; // lahm: treibt nur, schießt nicht
  }
  towTrack(dt);
  const C = TOW_CFG,
    hooked = G.en.some(h => h.k == 'thook' && h.tid == e.tid && !h.dead),
    late = towLate(e); // ab der Hälfte: kürzere Pausen (Doppelwurf schon früher, towTwin)
  if (e.ph == 'move') {
    const p = target(e.x, e.y);
    e.x += clamp(clamp(p.x, 140, W - 140) - e.x, -120 * dt, 120 * dt);
    if (e.pt > (late ? C.waitHalf : C.wait) && !hooked) {
      e.ph = 'aim';
      e.pt = 0;
      e.aims = towAims(e, towTwin(e));
      e.tx = e.aims[0].x; // Ziel für die gestrichelte Linie in drawTow
      e.tyy = e.aims[0].y;
      sfx('lock');
    }
  } else if (e.ph == 'aim') {
    // Beim Zielen wandert die Linie mit dem Piloten mit (Vorhalt), erst beim Wurf steht sie fest
    if (e.pt < (late ? C.aimHalf : C.aim) - 0.2) e.aims = towAims(e, towTwin(e));
    if (e.pt > (late ? C.aimHalf : C.aim)) {
      // Haken los: fliegt zum vorausberechneten Punkt (bei zwei Haken je einer vom linken und rechten Ausleger)
      for (const a of e.aims) {
        const ang = Math.atan2(a.y - (e.y + 30), a.x - (e.x + a.ox));
        G.en.push(mkE('thook', { x: e.x + a.ox, y: e.y + 30, ox: a.ox, vx: Math.cos(ang) * TOW_THROW, vy: Math.sin(ang) * TOW_THROW, aim: a.i, tid: e.tid, st: 'out', t: 0 }));
      }
      sfx('creak');
      e.ph = 'move';
      e.pt = 0;
    }
  }
  if ((e.fireT -= dt) <= 0) {
    e.fireT = 1.8 / bal().fire + 0.7;
    waveAim(e, 0.2, 3);
  }
  if ((e.callT -= dt) <= 0) {
    e.callT = 7;
    for (const s of [-1, 1]) G.en.push(mkE('boarder', { x: W / 2 + s * 280, y: -20, ty: R(90, 130), t: 0, st: 0 }));
  }
}

/** Ab der Hälfte seiner Energie wird der Kreuzer hektisch: kürzere Pausen, zwei Haken zugleich. */
const towLate = e => e.max > 0 && e.hp < e.max * TOW_CFG.half;
/** Unter TOW_CFG.twin seiner Energie wirft er zwei Haken zugleich. */
const towTwin = e => e.max > 0 && e.hp < e.max * TOW_CFG.twin;

/**
 * Merkt sich die Flugrichtung jedes Piloten (Logikpixel je Sekunde, geglättet), damit der Haken vorhalten kann.
 * Steht nur im Spielzustand des Gastgebers; der Gast sieht ohnehin nur die fertigen Haken.
 */
function towTrack(dt) {
  for (const p of G.players) {
    if (p.towX != null && dt > 0) {
      const k = Math.min(1, dt * 6);
      p.towVx = (p.towVx || 0) + ((p.x - p.towX) / dt - (p.towVx || 0)) * k;
      p.towVy = (p.towVy || 0) + ((p.y - p.towY) / dt - (p.towVy || 0)) * k;
    }
    p.towX = p.x;
    p.towY = p.y;
  }
}

/**
 * Zielpunkte des nächsten Wurfs: {x, y, ox Ausleger-Versatz, i Pilot}. Vorhalt um TOW_CFG.lead Sekunden.
 * Ein Haken auf den nächsten Piloten; beim Doppelwurf (twin) zwei: zu zweit auf jeden Piloten einen, allein ein Fächer
 * (einer auf den Vorhaltepunkt, einer dorthin, wohin man ausweichen würde).
 */
function towAims(e, twin) {
  const C = TOW_CFG,
    lead = p => ({ x: clamp(p.x + (p.towVx || 0) * C.lead, 30, W - 30), y: clamp(p.y + (p.towVy || 0) * C.lead, 60, H - 30) }),
    live = G.players.filter(alive);
  if (!live.length) return [{ ...target(e.x, e.y), ox: 0, i: -1 }];
  const near = target(e.x, e.y);
  if (!twin) return [{ ...lead(near), ox: 0, i: near.i }];
  if (live.length > 1) return live.slice(0, 2).map((p, j) => ({ ...lead(p), ox: (j ? 1 : -1) * C.arm, i: p.i }));
  // Allein: Fächer um den Vorhaltepunkt
  const L = lead(near),
    a = Math.atan2(L.y - (e.y + 30), L.x - e.x),
    d = Math.hypot(L.x - e.x, L.y - (e.y + 30));
  return [-1, 1].map(s => ({ x: e.x + Math.cos(a + s * C.spread * 0.5) * d, y: e.y + 30 + Math.sin(a + s * C.spread * 0.5) * d, ox: s * C.arm, i: near.i }));
}

/**
 * Haken: fliegt hinaus und dreht dabei langsam auf seinen Piloten nach (TOW_CFG.home), packt einen Piloten
 * (cp = sein Index) oder kehrt um und wird eingeholt.
 */
function updHook(e, dt) {
  const t = G.en.find(o => o.k == 'tow' && o.tid == e.tid && !o.dead);
  if (!t) {
    e.dead = 1;
    return;
  }
  e.t += dt;
  if (e.sparkT > 0) e.sparkT -= dt;
  if (!e.hp0) e.hp0 = e.hp; // volle Energie merken (für die Risse in drawHook)
  e.dmgK = e.st == 'pull' ? (coopDuo() ? TOW_CFG.gripDuo : TOW_CFG.grip) : 1; // gepackt: Klaue sitzt fest (main.js rechnet den Faktor ein)
  const ax = t.x + (e.ox || 0),
    ay = t.y + 30;
  if (e.st == 'out') {
    // Nachsteuern: Flugrichtung dreht höchstens TOW_CFG.home rad/s auf den anvisierten (freien) Piloten
    const q = G.players[e.aim];
    if (q && alive(q) && !G.en.some(h => h.k == 'thook' && h.cp === q.i && !h.dead)) {
      const sp = Math.hypot(e.vx, e.vy),
        cur = Math.atan2(e.vy, e.vx),
        want = Math.atan2(q.y - e.y, q.x - e.x),
        turn = clamp(Math.atan2(Math.sin(want - cur), Math.cos(want - cur)), -TOW_CFG.home * dt, TOW_CFG.home * dt);
      e.vx = Math.cos(cur + turn) * sp;
      e.vy = Math.sin(cur + turn) * sp;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    for (const p of G.players)
      if (alive(p) && !(p.inv > 0) && Math.hypot(p.x - e.x, p.y - e.y) < TOW_CFG.grab && !G.en.some(h => h.k == 'thook' && h.cp === p.i && !h.dead)) {
        e.st = 'pull';
        e.cp = p.i;
        sfx('clink');
        pfxNet('burst', p.x, p.y, 0.5, '#ffcf6a');
        break;
      }
    if (e.st == 'out' && (e.t > TOW_CFG.out || e.y > H - 20 || e.x < 20 || e.x > W - 20)) e.st = 'back';
  } else {
    // Einholen: mit Pilot langsam, leer schneller
    const sp = e.st == 'pull' ? TOW_PULL : 320,
      d = Math.hypot(ax - e.x, ay - e.y);
    e.x += ((ax - e.x) / (d || 1)) * Math.min(d, sp * dt);
    e.y += ((ay - e.y) / (d || 1)) * Math.min(d, sp * dt);
    if (d < 24) {
      const p = G.players[e.cp];
      if (e.st == 'pull' && p && alive(p)) {
        hurt(p, TOW_DMG);
        p.y = Math.min(H - 30, p.y + 90); // zurückgestoßen
      }
      e.dead = 1;
    }
  }
}

/**
 * Gepackte Klaue (aus above(), also über dem Schiff und auch im Stromausfall sichtbar): Sie ist die Schwachstelle.
 * Pulsierendes Grün wie die offene Winde (ohne Text), ein Lichtring, der sich zusammenzieht, und Risse, die mit dem
 * Schaden wachsen; kurz vor dem Bruch glüht sie hell. Nur Zeichnen, ändert den Zustand nicht.
 */
function drawHookCaught(e, x, y) {
  const dmg = e.hp0 ? clamp(1 - e.hp / e.hp0, 0, 1) : 0;
  gxGlow(x, y + 2, 11 + 2 * Math.sin(tt * 12), dmg > 0.7 ? '#fff4c8' : '#7affc0', 0.55 + 0.2 * Math.sin(tt * 12));
  spr(nestSpr('en_towHook'), e.x, e.y, { fl: e.flash > 0 });
  // Risse: feste Zickzack-Linien vom Klauenkern nach außen, je mehr Schaden, desto mehr und länger
  const CRACKS = [[-0.9, 4], [2.3, 4], [0.6, 3], [-2.4, 3], [1.5, 3], [-0.2, 4]],
    n = Math.ceil(dmg * CRACKS.length);
  for (let j = 0; j < n; j++) {
    const [a, len] = CRACKS[j],
      l = Math.max(1, Math.round(len * Math.min(1, dmg * 1.5)));
    for (let k = 1; k <= l; k++) {
      const wob = k % 2 ? 0.35 : -0.35; // Zickzack
      gxRect(snap(x + Math.cos(a + wob * 0.5) * k * 1.4), snap(y + 2 + Math.sin(a + wob * 0.5) * k * 1.4), 1, 1, '#fff4c8', 0.85);
    }
  }
  // Ring aus vier Lichtpunkten zieht sich zusammen: "hier hinschießen"
  const r = 12 - 5 * ((tt * 2) % 1);
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2 + tt;
    gxRect(snap(x + Math.cos(a) * r) - 1, snap(y + 2 + Math.sin(a) * r) - 1, 2, 2, '#7affc0', 0.95);
  }
}

/** Kreuzer mit Kette zum Haken; offene Winde glüht, lahmgelegt sprüht er Funken. */
function drawTow(e, x, y, fl) {
  for (const h of G.en) {
    if (h.k != 'thook' || h.tid != e.tid || h.dead) continue;
    // Kette: Glieder vom Ausleger (beim Doppelwurf links/rechts versetzt) bis zum Haken
    const ox = x + lx(h.ox || 0),
      hx = lx(h.x),
      hy = lx(h.y) - 7,
      n = Math.max(2, Math.round(Math.hypot(hx - ox, hy - y - 15) / 4));
    for (let j = 0; j <= n; j++) gxRect(snap(ox + ((hx - ox) * j) / n), snap(y + 15 + ((hy - y - 15) * j) / n), 1, 1, j % 2 ? '#8a7a5a' : '#d8c89a');
  }
  if (e.ph == 'aim' && ((tt * 14) | 0) % 2) {
    gxGlow(x, y + 14, 14, '#ffcf6a', 0.6);
    // Je Haken eine gestrichelte Ziellinie (ab der Hälfte zwei)
    for (const a of e.aims || [{ x: e.tx, y: e.tyy, ox: 0 }]) {
      const ox = x + lx(a.ox || 0);
      for (let j = 1; j < 14; j++) {
        const k = j / 14;
        gxRect(snap(ox + (lx(a.x) - ox) * k), snap(y + 15 + (lx(a.y) - y - 15) * k), 1, 1, '#ffcf6a', 0.6);
      }
    }
  }
  // Doppelwurf bereit: Ausleger glimmen rot, der Kreuzer ist in Rage (kein Text, nur Licht)
  if (towTwin(e) && !(e.stun > 0)) for (const s of [-1, 1]) gxGlow(x + lx(s * TOW_CFG.arm), y + 15, 5, '#ff5a3a', 0.35 + 0.25 * Math.sin(tt * 10 + s));
  if (towOpen(e)) gxGlow(x, y + 4, 18, '#7affc0', 0.45 + 0.2 * Math.sin(tt * 8)); // Winde offen = verwundbar
  if (e.stun > 0 && ((tt * 10) | 0) % 2) gxRect(snap(x + R(-20, 20)), snap(y + R(-8, 8)), 1, 1, '#ffcf6a');
  spr(nestSpr('en_tow'), e.x, e.y, { sh: 8, fl });
  hulkFx(e, x, y); // flackernde Brücke, Funken aus den Flanken (js/hulkart.js)
}

/* ---------- Boss Totenadmiral ---------- */

/** Pilot, der gerade den Suchscheinwerfer trägt (fällt auf einen lebenden zurück). */
function lampHolder(b) {
  const p = G.players[b.lamp];
  if (p && alive(p)) return p;
  const q = G.players.find(alive);
  if (q) b.lamp = G.players.indexOf(q);
  return q || null;
}

/** Wählt neue Plätze für die Schwachstellen (nie zweimal derselbe Platz gleichzeitig). */
function moveWeak(b) {
  const C = BOSS_CFG.admiral,
    free = C.slots.map((s, i) => i).filter(i => !b.weak.some(w => w.s == i));
  b.weak = [];
  for (let j = 0; j < C.weak; j++) {
    const s = free.splice((Math.random() * free.length) | 0, 1)[0];
    b.weak.push({ s, x: b.x, y: b.y, lit: 0, gl: R(1, 4) });
  }
  b.wT = C.weakMove;
}

BOSS_EXT.admiral = {
  /** Anlegen: Energie, drei Geschütze als zerstörbare Teile, Scheinwerfer beim ersten Piloten, zwei Schwachstellen. */
  mk(b) {
    const C = BOSS_CFG.admiral;
    b.hp = b.max = C.hp * b.hk;
    b.r = C.bodyRy;
    b.lamp = 0;
    b.lampT = C.swap;
    b.ax = W / 2; // Punkt, auf den der Kegel zeigt (folgt träge)
    b.lampBeam = null;
    b.weak = [];
    moveWeak(b);
    b.parts = C.guns.map((g, i) => ({ k: 'gun', x: W / 2, y: 0, r: 15, hp: C.gunHp * b.hk, max: C.gunHp * b.hk, alive: 1, re: 0, i, ft: 1 + i * 0.9, flash: 0 }));
  },

  /** Pro Bild: Bewegung, Scheinwerfer, Schwachstellen, Geschütze und Angriffe. */
  upd(b, dt) {
    const C = BOSS_CFG.admiral;
    b.x = W / 2 + C.sway * Math.sin(b.t * 0.25);
    // Geschütze reiten auf dem Rumpf, zerstörte bauen sich wieder auf
    for (const p of b.parts) {
      p.x = b.x + C.guns[p.i][0];
      p.y = b.y + C.guns[p.i][1];
      if (!p.alive && (p.re -= dt) <= 0) {
        p.alive = 1;
        p.hp = p.max;
        sfx('wake');
      }
      if (p.alive && (p.ft -= dt) <= 0) {
        p.ft = (C.gunT / Math.min(1.6, G.D)) * rageK(b) + R(0, 0.6);
        const q = target(p.x, p.y),
          a = Math.atan2(q.y - p.y, q.x - p.x);
        for (const s of [-0.1, 0.1]) eShot(p.x, p.y + 8, a + s, ebs() * 0.95);
      }
    }
    // Scheinwerfer: zu zweit wechselt der Träger alle C.swap Sekunden (hörbar, Kegel flackert)
    if (G.players.filter(alive).length > 1 && (b.lampT -= dt) <= 0) {
      b.lampT = C.swap;
      b.lamp = (b.lamp + 1) % G.players.length;
      b.swapT = 0.6;
      sfx('searchlight');
    }
    if (b.swapT > 0) b.swapT -= dt;
    const p = lampHolder(b);
    if (p) {
      b.ax += (p.x - b.ax) * Math.min(1, dt * C.beamLag);
      b.lampBeam = { x: p.x, y: p.y - 8, a: Math.atan2(b.y - (p.y - 8), b.ax - p.x) };
    } else b.lampBeam = null;
    // Schwachstellen: wandern, glimmen ab und zu von selbst, im Kegel werden sie sichtbar und verwundbar
    if ((b.wT -= dt) <= 0) {
      moveWeak(b);
      sfx('creak');
    }
    for (const w of b.weak) {
      w.x = b.x + C.slots[w.s][0];
      w.y = b.y + C.slots[w.s][1];
      const lit = b.lampBeam && !(b.swapT > 0) && inCone(w.x, w.y, b.lampBeam.x, b.lampBeam.y, b.lampBeam.a, C.beamHalf, C.beamLen);
      w.lit = lit ? 0.3 : Math.max(0, w.lit - dt);
      if ((w.gl -= dt) <= 0) w.gl = R(3, 5); // Glimmen: kurzer Hinweis, wo es sich lohnt zu leuchten
    }
    checkRage(b);

    b.atk -= dt;
    if (b.atk > 0) return;
    b.atk = (2.4 / Math.min(1.6, G.D)) * rageK(b);
    const m = pick(b.rage ? ['broad', 'mines', 'drones', 'broad'] : ['broad', 'drones', 'broad', 'aim']);
    if (m == 'broad') {
      // Breitseite: Reihe aus Schüssen entlang des Rumpfs, leicht gefächert nach unten
      const n = b.rage ? 11 : 9;
      for (let j = 0; j < n; j++) {
        const x = b.x - 100 + (200 * j) / (n - 1);
        eShot(x, b.y + 20, Math.PI / 2 + (j - (n - 1) / 2) * 0.05, ebs() * 0.8);
      }
      addShake(3);
    }
    if (m == 'aim') {
      const q = target(b.x, b.y);
      for (let j = 0; j < 3; j++) eShot(b.x, b.y + 50, Math.atan2(q.y - b.y - 50, q.x - b.x) + (j - 1) * 0.12, ebs());
    }
    if (m == 'drones' && G.en.filter(e => e.k == 'salv').length < 3) secExt('spawn', 'salv', new Set(['m']), 0, 0);
    if (m == 'mines')
      for (let j = 0; j < 3; j++) G.en.push(mkE('dmine', { x: R(120, W - 120), y: b.y + 40, t: R(0, 5), arm: 0 }));
  },

  /** Treffer: Schwachstellen im Licht nehmen Schaden, unbeleuchtet ist alles Panzerung. */
  hit(b, bl) {
    const C = BOSS_CFG.admiral;
    for (const w of b.weak) {
      if ((bl.x - w.x) ** 2 + (bl.y - w.y) ** 2 >= (C.weakR + 3) ** 2) continue;
      if (!(w.lit > 0)) {
        clink(bl);
        return 1;
      }
      b.hp -= bl.d;
      b.flash = 0.05;
      sfx('hit');
      pfxNet('bhit', bl.x, bl.y);
      if (b.hp <= 0) bossDie(b, bl.o);
      return 1;
    }
    // Schusskanal zu einer beleuchteten Schwachstelle (sonst fängt der Rumpf davor alles ab)
    if (b.weak.some(w => w.lit > 0 && inShotLane(bl, w.x, w.y, C.weakR))) return 0;
    if (((bl.x - b.x) / C.bodyRx) ** 2 + ((bl.y - b.y) / C.bodyRy) ** 2 < 1) {
      clink(bl);
      return 1;
    }
    return 0;
  },

  /** Ziel für Suchsporen und Balance-Bot: nur beleuchtete Schwachstellen (der Bot sucht sie selbst, tools/balance.mjs). */
  targets(b, t) {
    for (const w of b.weak) if (w.lit > 0) t.push({ x: w.x, y: w.y });
  },

  /** Zerstörtes Geschütz baut sich nach einer Weile wieder auf (solo später). */
  partDown(b, p) {
    if (p.k == 'gun') p.re = BOSS_CFG.admiral.gunRespawn * b.tw;
  },

  /** Berührung: Rumpf als Ellipse. */
  touch(b, p) {
    const C = BOSS_CFG.admiral;
    return ((p.x - b.x) / (C.bodyRx - 8)) ** 2 + ((p.y - b.y) / (C.bodyRy - 8)) ** 2 < 1;
  },

  /** Zeichnen: Rumpf, Brücke mit grünen Fenstern, Geschütze, Schwachstellen nur im Licht. */
  draw(b) {
    const fl = b.flash > 0 || rageBlink(b);
    drawAdmiralCables(b, lx(b.x), lx(b.y)); // Kabel hängen unter dem Rumpf hervor
    spr(SP.admBody, b.x, b.y, { sh: 12, fl });
    drawAdmiralWreck(b, lx(b.x), lx(b.y));
    spr(SP.admBridge, b.x, b.y - 48, { sh: 6 });
    for (const p of b.parts) {
      if (!p.alive) {
        gxCircle(lx(p.x), lx(p.y), 5, '#1a1612', 0.9);
        if (((tt * 6 + p.i) | 0) % 3 == 0) gxRect(snap(lx(p.x) + R(-3, 3)), snap(lx(p.y) + R(-3, 3)), 1, 1, '#ffcf6a');
        continue;
      }
      spr(SP.admTurret, p.x, p.y, { sh: 4, fl: p.flash > 0 });
    }
    for (const w of b.weak)
      if (w.lit > 0 || b.dying) {
        const x = lx(w.x),
          y = lx(w.y);
        gxGlow(x, y, 14, '#7fffd0', 0.5 + 0.2 * Math.sin(tt * 9));
        gxImg(SP.admWeak.img, x - SP.admWeak.w / 2, y - SP.admWeak.h / 2, { a: Math.min(1, w.lit * 4 + (b.dying ? 1 : 0)) });
      }
  }
};

/**
 * Baumelnde Kabel (ab v0.5.9, ändert keinen Zustand): hängen von den Enden der Spanten und vom Antennenmast
 * herab, schwingen träge und sprühen ab und zu Funken an der abgerissenen Spitze. X, Y Rumpfmitte in Spielpixeln.
 */
function drawAdmiralCables(b, X, Y) {
  ADM_WRECK.cable.forEach(([u, v], i) => {
    let x = X + u * 82,
      y = Y + v * 62;
    for (let j = 0; j < 7; j++) {
      const sw = Math.sin(tt * 1.3 + i * 2.1 + j * 0.5) * (0.3 + j * 0.25),
        nx = x + sw,
        ny = y + 2.4;
      gxLine(x, y, nx, ny, 1.4, '#0b0e10');
      gxLine(x, y, nx, ny, 0.6, i % 2 ? '#4a5a5c' : '#5c3420');
      x = nx;
      y = ny;
    }
    // Kurzschluss: alle paar Sekunden ein kurzer Funkenregen an der Kabelspitze
    const c = (tt * 0.45 + hash(i, 7)) % 1;
    if (c < 0.08) {
      gxGlow(x, y, 6, '#ffcf6a', 0.7);
      for (let k = 0; k < 3; k++) gxRect(snap(x + Math.sin(k * 2.4 + tt * 30) * 3), snap(y + k + c * 40), 1, 1, '#fff2c8');
    }
  });
}

/**
 * Lebenszeichen des Wracks (ab v0.5.9, ändert keinen Zustand): Schwelbrände glimmen in den Durchschüssen und
 * werfen Glut, aus den toten Triebwerken züngeln bleiche Geisterflammen nach hinten (oben), an den
 * Mastspitzen flackern sterbende Positionslichter. Bewusst nicht im Grün der Schwachstellen.
 */
function drawAdmiralWreck(b, X, Y) {
  const P = (u, v) => [X + u * 82, Y + v * 62];
  ADM_WRECK.fire.forEach(([u, v], i) => {
    const [x, y] = P(u, v),
      fk = 0.45 + 0.25 * Math.sin(tt * 7 + i * 3) + 0.15 * Math.sin(tt * 17 + i);
    gxCircle(x, y, 2.5, '#3a0e04', 0.9);
    gxCircle(x, y, 1.5, '#ff6a2a', fk);
    gxGlow(x, y, 9, '#ff7a2a', fk * 0.6);
    const c = (tt * 0.8 + i * 0.29) % 1; // aufsteigender Glutfunke
    gxRect(snap(x + Math.sin(c * 9 + i) * 2), snap(y - c * 10), 1, 1, '#ffcf6a', 1 - c);
  });
  ADM_WRECK.engine.forEach(([u, v], i) => {
    const [x, y] = P(u, v),
      L = 7 + 4 * Math.sin(tt * 9 + i * 2) + 2 * Math.sin(tt * 23 + i);
    gxLine(x, y, x + Math.sin(tt * 3 + i) * 1.5, y - L, 3, '#8ab8ff', 0.25);
    gxLine(x, y, x + Math.sin(tt * 3 + i) * 1, y - L * 0.6, 1.2, '#e8f2ff', 0.5);
    gxGlow(x, y - 3, 8, '#8ab8ff', 0.3);
  });
  ADM_WRECK.nav.forEach(([u, v], i) => {
    // Stottern: an, aus, kurz an, lange aus
    const c = (tt * 0.7 + i * 0.41) % 1;
    if (!(c < 0.12 || (c > 0.2 && c < 0.24))) return;
    const [x, y] = P(u, v),
      col = i == 0 ? '#ff3b48' : '#ffcf6a';
    gxRect(snap(x) - 0.5, snap(y) - 0.5, 1.5, 1.5, col);
    gxGlow(x, y, 7, col, 0.55);
  });
  hulkAdmiralLamps(X, Y); // flackernde Bernsteinlichter wie bei den Wiedergängern (js/hulkart.js)
}

/** Über dem Schleier: Lichtkegel, Geschützaugen, Glimmen der Schwachstellen und Brückenfenster. */
function drawAdmiralLights(b) {
  const C = BOSS_CFG.admiral;
  if (b.lampBeam && !(b.swapT > 0 && ((tt * 16) | 0) % 2)) {
    const lit = b.weak.some(w => w.lit > 0);
    drawConeGlow(b.lampBeam.x, b.lampBeam.y, b.lampBeam.a, C.beamHalf, C.beamLen * 0.7, lit ? '#d8fff0' : '#fff2c8', lit ? 0.07 : 0.05);
  }
  for (const p of b.parts)
    if (p.alive) {
      gxCircle(lx(p.x), lx(p.y) + 3, 1.5, '#ff3b48', p.ft < 0.4 && ((tt * 16) | 0) % 2 ? 1 : 0.6);
      if (p.ft < 0.4) gxGlow(lx(p.x), lx(p.y) + 4, 10, '#ff3b48', 0.6);
    }
  // Brückenfenster schimmern geisterhaft grün durch die Dunkelheit
  gxRect(lx(b.x) - 8, lx(b.y - 48) + 5, 16, 1, '#7fffd0', 0.35 + 0.15 * Math.sin(tt * 2));
  for (const w of b.weak)
    if (!(w.lit > 0) && w.gl < 0.3) {
      gxCircle(lx(w.x), lx(w.y), 2, '#7fffd0', 0.7);
      gxGlow(lx(w.x), lx(w.y), 9, '#7fffd0', 0.5);
    }
}

/* ---------- Bonus-Etappe Bergung ---------- */

/**
 * Rettungskapseln treiben durchs Wrackfeld nach unten. Wer eine Weile über ihr schwebt, birgt sie (Ring füllt sich);
 * zu zweit über derselben Kapsel geht es doppelt so schnell. Dazwischen fallen Minen aus der Tiefe (Schatten am
 * Landepunkt). Ohne Waffen.
 */
const SALVAGE_TIME = 1, // Sekunden Schweben bis zur Bergung (allein)
  SALVAGE_R = 34, // Abstand zur Kapsel, der zählt
  SALVAGE_PAY = 30; // Credits je Kapsel

BONUS_GAMES.salvage = {
  name: 'Bergung',
  hint1: 'Schwebe über den Rettungskapseln · Weiche den Minen aus',
  hint2: 'Schwebt über den Rettungskapseln · Zusammen geht es doppelt so schnell',
  fire: false,
  tilt: 0.6,
  start(bo) {
    bo.podT = 0.6;
  },
  update(bo, dt) {
    const prog = bonusProgress(bo);
    // Kapseln: zu zweit öfter, gegen Ende schneller
    bo.podT -= dt;
    if (bonusSpawning(bo) && bo.podT <= 0) {
      bo.podT = (G.n > 1 ? 1.5 : 2.1) - prog * 0.5;
      bo.it.push({ k: 'pod', x: R(70, W - 70), y: -20, vy: 55 + prog * 35, sway: R(0, TAU), got: 0 });
      bo.max += SALVAGE_PAY;
    }
    // Minen aus der Tiefe, teils gezielt auf einen Piloten
    bo.spawn -= dt;
    if (bonusSpawning(bo) && bo.spawn <= 0) {
      bo.spawn = 1.2 - prog * 0.5;
      const live = G.players.filter(alive),
        aim = live.length && Math.random() < 0.45 ? pick(live) : null;
      bo.it.push({
        k: 'mine',
        x: aim ? aim.x + R(-30, 30) : R(40, W - 40),
        y: aim ? clamp(aim.y + R(-30, 30), 100, H - 40) : R(120, H - 40),
        z: BONUS_Z,
        v: BONUS_Z / (1.6 - prog * 0.35),
        size: R(28, 40)
      });
    }
    for (const o of bo.it) {
      if (o.k == 'pod') {
        o.y += o.vy * dt;
        o.sway += dt;
        o.x = clamp(o.x + Math.sin(o.sway * 1.4) * 20 * dt, 40, W - 40);
        const near = G.players.filter(p => alive(p) && !(p.stun > 0) && Math.hypot(p.x - o.x, p.y - o.y) < SALVAGE_R).length;
        if (near) {
          o.got += (dt / SALVAGE_TIME) * near;
          if (o.got >= 1) {
            o.dead = 1;
            bonusGain(SALVAGE_PAY, o.x, o.y, '#7affc0');
            sfx('coin');
            pfxNet('burst', o.x, o.y, 0.6, '#7affc0');
          }
        } else o.got = Math.max(0, o.got - dt * 0.4);
        if (o.y > H + 30) o.dead = 1;
      } else {
        o.z -= o.v * dt;
        if (o.z <= 0) {
          o.dead = 1;
          explode(o.x, o.y, 14, '#ff7a4a', 0, 'M');
          sfx('boom');
          for (const p of G.players) if (Math.hypot(p.x - o.x, p.y - o.y) < o.size * 0.8) bonusHit(p);
        }
      }
    }
    bo.it = bo.it.filter(o => !o.dead);
  },
  draw(bo, front) {
    for (const o of bo.it) {
      const x = lx(o.x),
        y = lx(o.y);
      if (o.k == 'pod' && !front) {
        // Kapsel mit grünem Notlicht, Fortschritt als Ring aus Punkten
        gxGlow(x, y, 16, '#7affc0', 0.4 + 0.2 * Math.sin(tt * 5 + o.sway));
        gxCircle(x, y, 10, '#7affc0', 0.12); // heller Hof, auch bei Grafik "Klassisch" gut zu sehen
        spr(SP.crategrave, o.x, o.y, { sh: 4 });
        if (((tt * 3 + o.sway) | 0) % 2) gxCircle(x, y - 6, 1.2, '#7affc0');
        const n = 12;
        for (let j = 0; j < n; j++) {
          const a = -Math.PI / 2 + (j / n) * TAU;
          gxRect(snap(x + Math.cos(a) * 12), snap(y + Math.sin(a) * 12), 1, 1, j / n < o.got ? '#7affc0' : '#3a4a40', j / n < o.got ? 1 : 0.5);
        }
      } else if (o.k == 'mine') {
        const near = 1 - o.z / BONUS_Z;
        if (!front) {
          const r = (o.size / 2) * (0.5 + 0.5 * near) * 0.85;
          gxCircle(x, y, r, '#000000', 0.15 + near * 0.35);
          if (o.z < 30 && ((tt * 12) | 0) % 2) gxRing(x, y, r + 2, (r + 2) * 0.7, '#ff3b48', 0.6);
        }
        if (front == o.z < 25) bonusImg(SP.en_dmine.img, o.x, o.y, o.z, o.size);
      }
    }
  }
};
