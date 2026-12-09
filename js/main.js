/* Biostorm · Spielablauf: Menüs, Pause, Update-Schleife, Treffer, Pickups, Hauptschleife (frame) */
/* ---------- Hauptschleife Spiel ---------- */
const MI = () => {
  const any = k => PADS.some(p => p[k]);
  return {
    up: pr(['KeyW', 'ArrowUp']) || any('pu'),
    down: pr(['KeyS', 'ArrowDown']) || any('pd'),
    ok: pr(['Space', 'Enter', 'NumpadEnter']) || any('pf'),
    back: pr(['Escape']) || any('pbk'),
    start: pr(['Escape', 'KeyP']) || padStart,
    left: pr(['KeyA', 'ArrowLeft']) || any('pl'),
    right: pr(['KeyD', 'ArrowRight']) || any('pr')
  };
};
/** Menüzustand: HELP zeigt die Steuerung, OPT ist das offene Optionsmenü (sonst null), MENU/PM = Auswahl in Titel- und Pausenmenü. */
let HELP = false,
  OPT = null;
const MENU = { cur: 0 },
  PM = { cur: 0 };
/** Einträge des Titelmenüs. */
const TITLE_ITEMS = () => [
  { n: 'Ein Pilot', a: () => newGame(1) },
  { n: 'Zwei Piloten · lokal', a: () => newGame(2) },
  { n: 'Online hosten', a: hostGame },
  {
    n: 'Online beitreten',
    a: () => {
      TM.mode = 'join';
      TM.code = '';
      TM.msg = '';
    }
  },
  { n: 'Optionen', a: () => (OPT = { cur: 0 }) }
];
/** Einträge des Optionsmenüs (aus Titel und Pause erreichbar). vol = Lautstärkeregler (links/rechts). */
const OPTION_ITEMS = () => [
  { n: 'Steuerung', a: () => (HELP = true) },
  { n: 'Musik', vol: 'mus', a: () => setVol('mus', VOL.mus >= 1 ? -1 : 0.1) },
  { n: 'Effekte', vol: 'sfx', a: () => setVol('sfx', VOL.sfx >= 1 ? -1 : 0.1) },
  { n: 'Vollbild', a: toggleFS },
  { n: 'Grafik', val: () => (GX.modern ? 'Modern' : 'Klassisch'), a: toggleGfx },
  { n: 'Sprache', val: () => (LANG == 'en' ? 'English' : 'Deutsch'), a: toggleLang },
  { n: 'Zurück', a: () => (OPT = null) }
];
/** Einträge des Pausenmenüs. */
const PAUSE_ITEMS = () => [
  { n: 'Weiterfliegen', a: () => setPause(false) },
  { n: 'Optionen', a: () => (OPT = { cur: 0 }) },
  {
    n: NET ? 'Verbindung trennen' : 'Zum Titel',
    a: () => (NET ? netFail('Verbindung getrennt.') : toTitle())
  }
];
/** Zurück zum Titelbildschirm. */
function toTitle() {
  state = 'title';
  paused = false;
  G = null;
  setSong('title');
  PAL = LV[0];
  WK = 1;
  TM.mode = 'menu';
  OPT = null;
  CHLOG = null;
}
/** Pause ein/aus. Online schickt der Gast die Pause an den Gastgeber, der sie an beide verteilt. */
function setPause(v) {
  OPT = null;
  paused = v;
  sfx('pause');
  PM.cur = 0;
  if (NET && NET.on && NET.role == 'guest') NET.conn.send(JSON.stringify({ t: 'pause', v }));
}
/** Änderungshistorie bedienen: hoch/runter oder Mausrad scrollt, Feuer oder Esc schließt. */
function changelogLogic() {
  const k = MI();
  if (k.back || k.ok || k.start) {
    CHLOG = null;
    sfx('back');
    return;
  }
  const steps = (k.down ? 1 : 0) - (k.up ? 1 : 0) + MOUSE.wheel;
  CHLOG.scroll = clamp(CHLOG.scroll + steps * 40, 0, CHLOG.max);
}
/** Sieg/Game Over bestätigen: nach dem Sieg weiter in die nächste Runde, sonst neu (online) oder zum Titel. */
function endScreenOk() {
  if (state == 'win') {
    G.loop = 1;
    openShop();
  } else if (NET) newGame(2);
  else toTitle();
}
/** Menüsteuerung: hoch/runter wählen, Feuer bestätigt, links/rechts ändert Regler. */
function navMenu(m, items) {
  const k = MI();
  if (HELP) {
    if (k.ok || k.back || k.start) {
      HELP = false;
      sfx('back');
    }
    return null;
  }
  // Optionsmenü liegt über Titel- und Pausenmenü; Zurück/Esc schließt nur die Optionen
  if (OPT) {
    if (k.back || k.start) {
      OPT = null;
      sfx('back');
      return null;
    }
    m = OPT;
    items = OPTION_ITEMS();
  }
  if (k.up) ((m.cur = (m.cur + items.length - 1) % items.length), sfx('tick'));
  if (k.down) ((m.cur = (m.cur + 1) % items.length), sfx('tick'));
  m.cur %= items.length;
  const it = items[m.cur];
  if (it.val && (k.left || k.right)) {
    // Umschalter (z. B. Sprache): links/rechts wie Bestätigen
    sfx('tick');
    it.a();
    return k;
  }
  if (it.vol && (k.left || k.right)) {
    setVol(it.vol, k.left ? -0.1 : 0.1);
    return k;
  }
  if (k.ok) {
    if (!it.vol) sfx('select');
    it.a();
    if (OPT && m == OPT) return null;
  }
  return k;
}
/** Pausenmenü bedienen. Gibt true zurück, solange pausiert ist. */
function pauseLogic() {
  if (!paused) {
    if (MI().start) {
      setPause(true);
      sfx('tick');
    }
    return false;
  }
  const k = navMenu(PM, PAUSE_ITEMS());
  if (k && (k.start || k.back) && !HELP) setPause(false);
  return true;
}
/** Ein Spielschritt (dt Sekunden): Menüs, Wellen, Warnung, Boss, Kollisionen, Pickups. */
function update(dt) {
  tt += dt;
  if (pr(['KeyM'])) {
    musicOn = !musicOn;
  }
  if (pr(['KeyF'])) toggleFS();
  if (state == 'intro') return updIntro(dt);
  if (state == 'title') {
    SC += 40 * dt;
    if (TM.mode == 'menu') {
      if (CHLOG) changelogLogic();
      else if (pr(['Digit1', 'Numpad1'])) newGame(1);
      else if (pr(['Digit2', 'Numpad2'])) newGame(2);
      else if (pr(['Digit3', 'Numpad3'])) hostGame();
      else if (pr(['Digit4', 'Numpad4'])) {
        TM.mode = 'join';
        TM.code = '';
        TM.msg = '';
      } else navMenu(MENU, TITLE_ITEMS());
    } else if (TM.mode == 'join') {
      if (pr(['Escape']) || (PADS[0] && PADS[0].pbk)) TM.mode = 'menu';
      else if (pr(['Enter', 'NumpadEnter']) && TM.code.length == 5) joinGame(TM.code);
    } else if (pr(['Escape'])) netFail('');
    return;
  }
  if (state == 'over' || state == 'win') {
    SC += 30 * dt;
    const k = MI();
    if (k.back) return NET ? netFail('') : toTitle();
    if (k.ok || padStart) endScreenOk();
    return;
  }
  if (state == 'shop') {
    if (pauseLogic()) return;
    updShop();
    return;
  }
  if (pauseLogic()) return;
  G.t += dt;
  G.banner = Math.max(0, G.banner - dt);
  G.sv = G.phase == 'waves' ? 60 : 40;
  SC += G.sv * dt;
  if (G.phase == 'waves') {
    G.spawnT -= dt;
    if (G.spawnT <= 0) {
      spawnWave();
      G.spawnT = Math.max(1.1, 2.5 - G.level * 0.2) * R(0.8, 1.2);
    }
    if (G.t > G.len) {
      G.phase = 'warn';
      G.warnT = 3;
      setSong('boss');
      sfx('warn');
    }
  } else if (G.phase == 'warn') {
    WK = Math.max(0, WK - dt * 0.5);
    G.warnT -= dt;
    if (G.warnT <= 0) {
      G.phase = 'boss';
      G.boss = mkBoss();
      updBoss(0);
    }
  } else if (G.phase == 'boss') {
    WK = Math.max(0, WK - dt * 0.5);
    if (G.boss) updBoss(dt);
  } else if (G.phase == 'clear') {
    // Erster Moment nach dem Boss: Musik ausblenden, Erfolgs-Klang
    if (!G.clearSnd) {
      G.clearSnd = 1;
      setSong('none');
      sfx('clear');
    }
    G.clearT -= dt;
    if (G.clearT <= 0) return G.level % LV.length == LV.length - 1 && !G.loop ? winGame() : openShop();
  }
  updPlayers(dt);
  updEnemies(dt);
  for (const b of G.pb) {
    if (b.k == 'h') {
      b.t += dt;
      const tg = nearestEnemy(b.x, b.y);
      if (tg) {
        const want = Math.atan2(tg.y - b.y, tg.x - b.x),
          cur = Math.atan2(b.vy, b.vx);
        let d = want - cur;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        const na = cur + clamp(d, -6 * dt, 6 * dt),
          sp = Math.min(520, Math.hypot(b.vx, b.vy) + 500 * dt);
        b.vx = Math.cos(na) * sp;
        b.vy = Math.sin(na) * sp;
      } else b.vy -= 400 * dt;
      if (Math.random() < 0.5)
        G.pt.push({ x: b.x, y: b.y, vx: R(-20, 20), vy: R(-20, 20), l: 0.3, m: 0.3, c: b.o.c, s: 2 });
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.y > H + 20 || b.x < -20 || b.x > W + 20 || (b.t || 0) > 4) b.dead = 1;
  }
  for (const b of G.eb) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.y > H + 20 || b.x < -20 || b.x > W + 20) b.dead = 1;
  }
  // Treffer
  const bs = G.boss;
  for (const b of G.pb) {
    if (b.dead) continue;
    for (const e of G.en) {
      if (e.dead || e.hid) continue;
      if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < (e.r + 4) ** 2) {
        b.dead = 1;
        e.hp -= b.d;
        e.flash = 0.06;
        sfx('hit');
        if (e.hp <= 0) killE(e, b.o);
        break;
      }
    }
    if (!b.dead && bs && !bs.dying && bossHit(bs, b)) {
      b.dead = 1;
      if (Math.random() < 0.3)
        G.pt.push({ x: b.x, y: b.y, vx: R(-80, 80), vy: R(-80, 0), l: 0.25, m: 0.25, c: '#ffd25e', s: 2 });
    }
  }
  for (const p of G.players) {
    if (!alive(p)) continue;
    for (const b of G.eb)
      if (!b.dead && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 121) {
        b.dead = 1;
        hurt(p, 16);
      }
    for (const e of G.en)
      if (!e.dead && !e.hid && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (e.r + 9) ** 2) {
        const was = p.inv;
        hurt(p, 25);
        if (!was) {
          e.hp -= 3;
          if (e.hp <= 0) killE(e, p);
        }
      }
    if (bs && !bs.dying && bossTouch(bs, p)) hurt(p, 30);
  }
  // Pickups
  for (const k of G.pk) {
    k.t += dt;
    const p = target(k.x, k.y),
      pd = (p.x - k.x) ** 2 + (p.y - k.y) ** 2,
      real = p.i !== undefined;
    const mag = G.phase == 'clear' ? 1e6 : (k.k == 'c' ? 110 : 60) ** 2;
    if (real && pd < mag) {
      const a = Math.atan2(p.y - k.y, p.x - k.x),
        s = G.phase == 'clear' ? 520 : 280;
      k.x += Math.cos(a) * s * dt;
      k.y += Math.sin(a) * s * dt;
    } else {
      k.y += k.vy * dt;
      k.x += k.vx * dt;
      k.vx *= 0.98;
    }
    if (real && pd < 400) {
      k.dead = 1;
      collect(p, k);
    }
    if (k.y > H + 20) k.dead = 1;
  }
  for (const q of G.pt) {
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vx *= 0.96;
    q.vy *= 0.96;
    q.l -= dt;
  }
  for (const f of G.ft) {
    f.t -= dt;
    f.y -= 30 * dt;
  }
  for (const k of ['en', 'pb', 'eb', 'pk']) G[k] = G[k].filter(o => !o.dead);
  G.pt = G.pt.filter(q => q.l > 0);
  G.ft = G.ft.filter(f => f.t > 0);
  if (G.players.every(p => p.out)) {
    G.overT += dt;
    if (G.overT > 2.5) gameOver();
  }
}
/** Spieler p sammelt Pickup k ein (Power, Schild, Dauerfeuer, Credits). */
function collect(p, k) {
  if (k.k == 'c') {
    G.cash += k.v;
    sfx('coin');
    if (k.v >= 10) fText(k.x, k.y, '+' + k.v, '#ffe9a8');
    return;
  }
  // Jedes Pickup hat einen eigenen Klang
  sfx({ P: 'pickPower', E: 'pickShield', R: 'pickRapid' }[k.k] || 'power');
  if (k.k == 'P') {
    if (p.power < 5) {
      p.power++;
      fText(k.x, k.y, 'Kanone +1', p.c);
    } else {
      G.cash += 50;
      fText(k.x, k.y, '+50', p.c);
    }
  }
  if (k.k == 'E') {
    p.energy = Math.min(100, p.energy + 40);
    fText(k.x, k.y, 'Schild +40', p.c);
  }
  if (k.k == 'R') {
    p.rapid = 10;
    fText(k.x, k.y, 'Schnellfeuer!', p.c);
  }
}
/** Letzter Boss besiegt: Sieg-Bildschirm und Siegmusik. */
function winGame() {
  state = 'win';
  setSong('win');
  sfx('victory');
  const s = G.players.reduce((a, p) => a + p.score, 0);
  G.final = s;
  if (s > best) {
    best = s;
    G.newBest = 1;
    try {
      localStorage.setItem('biostorm-best', s);
    } catch (e) {}
  }
}
/** Alle Leben verloren: Game-Over-Bildschirm und eigene Musik. */
function gameOver() {
  state = 'over';
  setSong('over');
  sfx('gameOver');
  const s = G.players.reduce((a, p) => a + p.score, 0);
  G.final = s;
  if (s > best) {
    best = s;
    G.newBest = 1;
    try {
      localStorage.setItem('biostorm-best', s);
    } catch (e) {}
  }
}

/** Hauptschleife: Zeit messen, Eingaben lesen, rechnen (Gastgeber) oder Zustand übernehmen (Gast), zeichnen. */
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastT) / 1000);
  lastT = now;
  readInput();
  seqTick();
  padToast.t -= dt;
  try {
    mouseTick();
    if (NET && NET.on && NET.role == 'guest') guestTick(dt);
    else update(dt);
    if (NET && NET.on && NET.role == 'host' && state != 'title' && ++NET.fc % 2 == 0) sendSnap();
  } catch (err) {
    console.error(err);
  }
  const ks = cv.width / W;
  ctx.setTransform(ks, 0, 0, ks, 0, 0);
  ctx.clearRect(0, 0, W, H);
  HOT = []; // klickbare Flächen werden beim Zeichnen neu eingetragen
  gxBegin(); // Welt-Bühne (PixiJS) für dieses Bild leeren
  try {
    updSide();
    if (state == 'intro') drawIntro();
    else if (state == 'title') drawTitle();
    else if (state == 'play') drawPlay();
    else if (state == 'shop') drawShop();
    else if (state == 'win') drawWin();
    else drawOver();
    if (paused && (state == 'play' || state == 'shop')) drawPause();
    if (HELP) drawHelp();
    drawIntroFade(dt);
    scanlines();
  } catch (err) {
    console.error(err);
  }
  // Welt auf der Grafikkarte rendern (Pixelwelt, Licht, Nachbearbeitung)
  try {
    gxEnd(dt);
  } catch (err) {
    console.error(err);
  }
  if (padToast.t > 0) {
    ctx.globalAlpha = Math.min(1, padToast.t * 2);
    panel(W / 2 - 160, H - 74, 320, 36);
    txt(padToast.s, W / 2, H - 50, 14, '#e8f1f4', undefined, 600);
    ctx.globalAlpha = 1;
  }
  pressed.clear();
  MOUSE.wheel = 0; // Mausrad-Schritte gelten nur für diesen Frame
  requestAnimationFrame(frame);
}
cv.focus();
requestAnimationFrame(frame);
