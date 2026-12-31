/* Biostorm · Spielablauf: Menüs, Pause, Update-Schleife, Treffer, Pickups, Hauptschleife (frame) */
/* ---------- Hauptschleife Spiel ---------- */
/**
 * Menü-Eingaben (neu gedrückt): feste Menütasten plus die frei belegten Tasten beider Piloten.
 * So lassen sich die Menüs auch nach dem Umbelegen mit den eigenen Tasten bedienen.
 */
const MI = () => {
  const any = k => PADS.some(p => p[k]),
    both = a => BIND.key[0][a].concat(BIND.key[1][a]);
  return {
    up: pr(['KeyW', 'ArrowUp', ...both('u')]) || any('pu'),
    down: pr(['KeyS', 'ArrowDown', ...both('d')]) || any('pd'),
    ok: pr(['Space', 'Enter', 'NumpadEnter', ...both('f')]) || any('pf') || any('pok'),
    back: pr(['Escape']) || any('pbk'),
    start: pr(BIND.glob.pause) || padStart,
    left: pr(['KeyA', 'ArrowLeft', ...both('l')]) || any('pl'),
    right: pr(['KeyD', 'ArrowRight', ...both('r')]) || any('pr')
  };
};
/** Menüzustand: HELP zeigt die Steuerung, OPT ist das offene Optionsmenü (sonst null), MENU/PM = Auswahl in Titel- und Pausenmenü. */
let HELP = false,
  OPT = null;
const MENU = { cur: 0 },
  PM = { cur: 0 };
/**
 * Einträge des Titelmenüs, gegliedert in Gruppen (grp) mit Icons (ic, js/titlemenu.js).
 * "Fortsetzen" erscheint nur mit Speicherstand (js/meta.js) und zeigt darunter den Stand des Laufs.
 * Die Flugschule trägt "NEU", bis sie einmal abgeschlossen ist; danach steht sie nur noch unter Extras.
 */
const TITLE_ITEMS = () => [
  ...(savedRun()
    ? [
        {
          grp: 'Spielen',
          ic: 'play',
          n: 'Fortsetzen',
          val: () => tr('Sektor') + ' ' + (savedRun().level + 2),
          sub: savedRunInfo,
          a: resumeRun
        }
      ]
    : []),
  { grp: 'Spielen', ic: 'ship', n: 'Ein Pilot', a: () => newGame(1) },
  { grp: 'Spielen', ic: 'two', n: 'Zwei Piloten · lokal', a: () => newGame(2) },
  diffMenuItem('Spielen'), // Koop Normal oder Koop Hart für alle Läufe zu zweit (js/diff.js)
  { grp: 'Online', ic: 'host', n: 'Spiel hosten', a: hostGame },
  {
    grp: 'Online',
    ic: 'join',
    n: 'Spiel beitreten',
    a: () => {
      TM.mode = 'join';
      TM.code = '';
      TM.msg = '';
    }
  },
  ...(META.tut ? [] : [{ grp: 'Mehr', ic: 'star', n: 'Flugschule', val: () => 'NEU', tag: '#ffd25e', a: () => startSchool(1) }]),
  { grp: 'Mehr', ic: 'box', n: 'Extras', val: () => badgeCount() + '/' + BADGES.length, a: openExtras },
  { grp: 'Mehr', ic: 'gear', n: 'Optionen', a: () => (OPT = { cur: 0 }) },
  // Dev-Modus (index.html?dev, nur lokal): Sprünge, Cheats, Anzeige-Hilfen (js/dev.js)
  ...(DEV ? [{ grp: 'Mehr', ic: 'wrench', n: 'Dev', a: openDev }] : [])
];
/**
 * Zweite Zeile von "Fortsetzen": Name des nächsten Sektors (falls auf der Karte schon gewählt),
 * Pilotenzahl und übrige Continues.
 */
function savedRunInfo() {
  const s = savedRun();
  if (!s) return '';
  const parts = [],
    stages = runStages(),
    stage = (s.level + 1) % stages,
    k = s.route && s.route[stage];
  if (k != null && LV[k]) parts.push(tr(LV[k].name));
  parts.push(s.n == 2 ? tr('2 Piloten') : tr('1 Pilot'));
  if (s.diff == 'hard') parts.push(tr(DIFF_NAME.hard)); // Schwierigkeitsstufe (js/diff.js)
  if (s.conts != null) parts.push(s.conts + ' ' + tr('Continues übrig'));
  return parts.join(' · ');
}
/** Einträge des Optionsmenüs (aus Titel und Pause erreichbar). vol = Lautstärkeregler (links/rechts). */
const OPTION_ITEMS = () => [
  // grp/ic nutzt nur das Titelmenü (groupList, js/titlemenu.js); das Pausenmenü zeigt eine einfache Liste
  { grp: 'Eingabe', ic: 'pad', n: 'Steuerung', a: () => (HELP = true) },
  { grp: 'Eingabe', ic: 'key', n: 'Tastenbelegung', a: () => (KM = { cur: 0, col: 0, msg: '' }) },
  ...(MOB.on ? [] : [{ grp: 'Eingabe', ic: 'mouse', n: 'Maussteuerung', val: mousePilotName, a: toggleMousePilot }]),
  ...(MOB.on ? [] : [{ grp: 'Eingabe', ic: 'cross', n: 'Mausmodus', val: mouseModeName, a: toggleMouseMode }]),
  // Empfindlichkeit der eingefangenen Maus (js/controls.js), links/rechts stuft ab und auf
  ...(MOB.on
    ? []
    : [{ grp: 'Eingabe', ic: 'mouse', n: 'Mausempfindlichkeit', val: mouseSensName, lr: stepMouseSens, a: () => stepMouseSens(0) }]),
  // Totzone des analogen Sticks (js/controls.js), links/rechts stuft ab und auf
  { grp: 'Eingabe', ic: 'pad', n: 'Stick-Totzone', val: stickDzName, lr: stepStickDz, a: () => stepStickDz(0) },
  // Wie weich das Schiff anzieht und ausgleitet (js/flight.js)
  { grp: 'Eingabe', ic: 'cross', n: 'Trägheit', val: driftName, lr: stepDrift, a: () => stepDrift(0) },
  // Rumble am Gamepad bei Treffern, Bomben und Bossen (js/feedback.js)
  { grp: 'Eingabe', ic: 'rumble', n: 'Rumble', val: rumbleName, a: toggleRumble },
  // Die Maus-Einträge fehlen am Handy (dort gibt es keine Maus, js/mobile.js).
  // Handy: Stick links oder rechts (Linkshänder), nur sichtbar, wenn mit dem Finger gespielt wird
  ...(MOB.on ? [{ grp: 'Eingabe', ic: 'pad', n: 'Touch-Seiten', val: mobLeftyName, a: toggleMobLefty }] : []),
  { grp: 'Ton', ic: 'note', n: 'Musik', vol: 'mus', a: () => setVol('mus', VOL.mus >= 1 ? -1 : 0.1) },
  { grp: 'Ton', ic: 'speaker', n: 'Effekte', vol: 'sfx', a: () => setVol('sfx', VOL.sfx >= 1 ? -1 : 0.1) },
  { grp: 'Anzeige', ic: 'screen', n: 'Vollbild', a: toggleFS },
  { grp: 'Anzeige', ic: 'pixel', n: 'Grafik', val: () => (GX.modern ? 'Modern' : 'Klassisch'), a: toggleGfx },
  // Kurzes Anhalten bei großen Treffern (js/impact.js)
  { grp: 'Anzeige', ic: 'burst', n: 'Trefferstopp', val: hitStopName, a: toggleHitStop },
  // Kamera legt sich in Kurven und streckt den Boden bei Tempo (js/mode7.js)
  { grp: 'Anzeige', ic: 'tilt', n: 'Kamera', val: m7SwayName, lr: stepM7Sway, a: () => stepM7Sway(0) },
  { grp: 'Anzeige', ic: 'globe', n: 'Sprache', val: () => (LANG == 'en' ? 'English' : 'Deutsch'), a: toggleLang },
  { ic: 'back', n: 'Zurück', a: () => (OPT = null) }
];
/** Einträge des Pausenmenüs (im Dev-Modus mit offenem Dev-Untermenü dessen Einträge, js/dev.js). */
const PAUSE_ITEMS = () => (DEVP ? DEV_PAUSE_ITEMS() : [
  // ic: Icons der gegliederten Liste im Pausenbildschirm (drawPause, js/ui.js)
  { ic: 'play', n: 'Weiterfliegen', a: () => setPause(false) },
  // Solo-Lauf: Raum öffnen, damit ein Mitspieler online einsteigen kann (js/net.js)
  ...(!NET && G && G.n == 1 && !G.mode.match(/school|arcade/) ? [{ ic: 'host', n: 'Mitspieler einladen', a: inviteGuest }] : []),
  { ic: 'gear', n: 'Optionen', a: () => (OPT = { cur: 0 }) },
  ...devPauseEntry(), // Dev-Untermenü (nur im Dev-Modus, lokal oder als Gastgeber, js/dev.js)
  {
    ic: 'back',
    n: NET ? 'Verbindung trennen' : 'Zum Titel',
    a: () => (NET ? netFail('Verbindung getrennt.') : toTitle())
  }
]);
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
  XMENU = XVIEW = TAGIN = null;
}
/** Pause ein/aus. Online schickt der Gast die Pause an den Gastgeber, der sie an beide verteilt. */
function setPause(v) {
  OPT = null;
  DEVP = false; // Dev-Untermenü der Pause schließen (js/dev.js)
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
/**
 * Sieg/Game Over bestätigen: nach dem Sieg weiter in die nächste Runde; nach Game Over ein Continue,
 * solange welche übrig sind, sonst neu (online) oder zum Titel.
 */
function endScreenOk() {
  if (state == 'win') {
    G.loop = 1;
    openShop();
  } else if (G.canCont) continueFromCheckpoint();
  else if (NET) newGame(2);
  else toTitle();
}
/**
 * Zeilen des Menüs "Tastenbelegung": je Aktion eine Zeile mit Spalten für Pilot 1 und 2 (two),
 * allgemeine Tasten mit einer Spalte, dazu Zurücksetzen und Zurück.
 */
const KM_ROWS = () => [
  ...ACTS.map(a => ({ n: ACT_NAME[a], grp: 'key', act: a, two: true })),
  ...PAD_ACTS.map(a => ({ n: PAD_ACT_NAME[a], grp: 'pad', act: a, two: true })),
  ...GLOB_ACTS.map(a => ({ n: GLOB_NAME[a], grp: 'glob', act: a })),
  {
    n: 'Standard wiederherstellen',
    a: () => {
      resetBind();
      KM.msg = 'Standard wiederhergestellt';
      sfx('select');
    }
  },
  {
    n: 'Zurück',
    a: () => {
      KM = null;
      sfx('back');
    }
  }
];
/** Zeile j (Spalte col) im Menü Tastenbelegung auslösen: Abfrage starten oder Aktion ausführen. */
function kmActivate(j, col) {
  const row = KM_ROWS()[j];
  if (row.a) return row.a();
  startCapture(row.grp, row.two ? col : 0, row.act);
}
/** Menü Tastenbelegung bedienen. Während der Abfrage "Taste drücken" zählt nur die Abfrage. */
function keymapLogic() {
  if (KEYCAP) return;
  const k = MI(),
    rows = KM_ROWS();
  if (k.back) {
    KM = null;
    sfx('back');
    return;
  }
  if (k.up) ((KM.cur = (KM.cur + rows.length - 1) % rows.length), sfx('tick'));
  if (k.down) ((KM.cur = (KM.cur + 1) % rows.length), sfx('tick'));
  if ((k.left || k.right) && rows[KM.cur].two) {
    KM.col = k.left ? 0 : 1;
    sfx('tick');
  }
  if (k.ok) kmActivate(KM.cur, KM.col);
}
/** Menüsteuerung: hoch/runter wählen, Feuer bestätigt, links/rechts ändert Regler. */
function navMenu(m, items) {
  // Tastenbelegung liegt über allen anderen Menüs
  if (KM) {
    keymapLogic();
    return null;
  }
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
  if (k.up) ((m.cur = (m.cur + items.length - 1) % items.length), sfx('uiMove'));
  if (k.down) ((m.cur = (m.cur + 1) % items.length), sfx('uiMove'));
  m.cur %= items.length;
  const it = items[m.cur];
  if (it.val && (k.left || k.right)) {
    // Umschalter (z. B. Sprache): links/rechts wie Bestätigen; Stufenregler (lr) gehen in die gedrückte Richtung
    sfx('tick');
    if (it.lr) it.lr(k.left ? -1 : 1);
    else it.a();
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
  // Esc im Dev-Untermenü geht nur eine Ebene zurück (js/dev.js), sonst geht es weiter
  if (k && DEVP && k.back && !HELP) {
    DEVP = false;
    PM.cur = 0;
    sfx('back');
  } else if (k && (k.start || k.back) && !HELP) setPause(false);
  return true;
}
/** Ein Spielschritt (dt Sekunden): Menüs, Wellen, Warnung, Boss, Kollisionen, Pickups. */
function update(dt) {
  tt += dt;
  // Musik/Vollbild-Tasten nicht, während man Tasten belegt oder ein Kürzel tippt
  if (!KEYCAP && !(TAGIN && (state == 'over' || state == 'win'))) {
    if (pr(BIND.glob.music)) musicOn = !musicOn;
    if (pr(BIND.glob.fs)) toggleFS();
  }
  if (state == 'intro') return updIntro(dt);
  if (state == 'title') {
    SC += 40 * dt;
    if (TM.mode == 'menu') {
      if (CHLOG) changelogLogic();
      else if (XMENU && !OPT && !HELP && !KM) extrasLogic(); // Extras, Hangar, Bestenliste (js/meta.js)
      else if (OPT || HELP || KM) navMenu(MENU, TITLE_ITEMS());
      else if (DEBUG && debugTitleKeys()) return;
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
    } else if (pr(['Escape']) || (PADS[0] && PADS[0].pbk)) netFail(''); // Raum offen oder Verbinden: Esc bzw. B/○ bricht ab
    return;
  }
  if (state == 'story') return updStory(dt); // Vorspann und Epilog (js/story.js)
  if (state == 'credits') return updCredits(dt);
  if (state == 'over' || state == 'win') {
    SC += 30 * dt;
    // Erst das Kürzel für die Bestenliste (js/meta.js), sobald die Eingabe eingeblendet ist
    if (TAGIN) return screenAge() > 2.5 ? tagLogic() : undefined;
    const k = MI();
    if (k.back) {
      if (state == 'over' || !NET) dropSave(); // aufgegeben: Lauf ist vorbei
      return NET ? netFail('') : toTitle();
    }
    if (k.ok || padStart) endScreenOk();
    return;
  }
  if (state == 'shop') {
    if (pauseLogic()) return;
    updShop();
    return;
  }
  // Sternenkarte zwischen Bonus-Etappe und Händler (js/starmap.js)
  if (state == 'map') {
    if (pauseLogic()) return;
    updMap(dt);
    return;
  }
  if (pauseLogic()) return;
  if (DEBUG) debugPlayKeys();
  devTick(); // Cheats des Dev-Modus (js/dev.js)
  dropInCheck(); // Pilot 2 drückt Feuer und fliegt mit (js/meta.js)
  dt *= bossSlow(); // Zeitlupe kurz vor dem Schlussknall eines Bosses (js/bossshow.js)
  dt *= devSpeed(); // Spieltempo aus dem Dev-Modus (js/dev.js), sonst 1
  dt *= impStep(dt); // Trefferstopp: das Bild steht für einen Wimpernschlag fast still (js/impact.js)
  G.t += dt;
  G.banner = Math.max(0, G.banner - dt);
  flightPace(dt); // Scroll-Tempo G.sv, je Sektor mit eigenem Verlauf (js/flight.js)
  SC += G.sv * dt;
  // Bildschirmbeben klingt ab (auch ohne Boss, z. B. nach einer Pulsbombe)
  if (!G.boss) G.shake = Math.max(0, (G.shake || 0) - dt * 8);
  // Druckwelle der Pulsbombe läuft 0,6 s
  if (G.bfx && (G.bfx.t += dt) > 0.6) G.bfx = null;
  // Kombo verfällt, wenn zu lange nichts abgeschossen wird
  if (G.combo && (G.comboT -= dt) <= 0) comboBreak();
  if (G.phase == 'waves') {
    updWaves(dt);
    if (wavesDone()) startWarn();
  } else if (G.phase == 'warn') {
    WK = Math.max(0, WK - dt * 0.5);
    G.warnT -= dt;
    if (G.warnT <= 0) {
      G.phase = 'boss';
      G.boss = mkBoss();
      if (PAL.warnT) setSong(PAL.bossSong || 'boss'); // nach der Sequenz setzt das Boss-Thema ein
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
      rateSector(); // Bilanz mit Medaille und Händler-Rabatt (js/weapons.js)
    }
    G.clearT -= dt;
    if (G.clearT <= 0) {
      // Nach dem Sturzflug: Bonus-Etappe, falls der Sektor eine hat (js/bonus.js), sonst Händler oder Abspann
      const id = pickBonus();
      if (id) startBonus(id);
      else return afterSector();
    }
  } else if (G.phase == 'bonus') {
    if (updBonus(dt)) return afterSector();
  } else if (G.phase == 'school') {
    if (updSchool(dt)) return; // Flugschule (js/school.js); true = beendet
  }
  sectorPre();
  updPlayers(dt);
  sectorPost(dt); // Schleim bremst, Parasit drosselt, Säurespeier saugt (js/sector.js)
  metaTick(dt); // Meldungen, Abzeichen, Aufträge (js/meta.js)
  impUpdate(dt); // Kettenreaktionen großer Abschüsse (js/impact.js)
  weaponTick(dt); // Ladeschuss, Verbundschuss, Module, Waffenkapsel, Wertung (js/weapons.js)
  updEnemies(dt);
  sectorUpdate(dt); // Schilde, Hindernisse, Ereignis, Panzerzug
  updTerrain(); // Bauplan: Engpässe, Spaltwände, Slalom, Schranken (js/terrain.js)
  for (const b of G.pb) {
    // Suchsporen und Schwarmnadeln lenken zum nächsten Ziel (js/weapons.js)
    if (b.k == 'h' || b.k == 'n') steerShot(b, dt);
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
    // Hindernisse schlucken Schüsse oder nehmen Schaden (js/sector.js)
    if (obHitShot(b)) {
      b.dead = 1;
      continue;
    }
    for (const e of G.en) {
      if (e.dead || e.hid) continue;
      if (enDist2(e, b.x, b.y) < (e.r + (b.r || 4)) ** 2) {
        // Panzer, Schilde und verwundbare Stellen der Sektor-Arten: Abpraller verbrauchen den Schuss (js/sector.js)
        if (sectorHit(e, b) || schoolHit(e, b)) {
          b.dead = 1;
          break;
        }
        // Lanze und Ladeschuss schlagen durch, treffen aber jeden Gegner nur einmal (js/weapons.js)
        if (!shotStrikes(b, e)) continue;
        e.hp -= b.d * diffDmgK(e.dmgK || 1); // dmgK: Schadensfaktor nach einem Koop-Zug (js/coop.js), alter Weg × Stufe (js/diff.js)
        e.flash = 0.06;
        sfx('hit', 0, false, b.x);
        pfxNet('hit', b.x, b.y, b.k); // Einschlag je Waffe (js/impact.js)
        if (e.hp <= 0) killE(e, b.o);
        if (b.dead) break;
      }
    }
    // Funken am Boss erzeugt bossHit selbst (Treffer, Abpraller), siehe js/boss.js
    if (!b.dead && bs && !bs.dying) {
      // Lebenspunkte davor merken: Schaden an verwundbaren Stellen füllt die Resonanz-Leiste (js/reso.js)
      const hp0 = resoBossHp(bs);
      if (bossHit(bs, b)) {
        b.dead = 1;
        countHit(b);
        const dealt = hp0 - resoBossHp(bs);
        resoBoss(b.o, dealt);
        if (dealt > 0) pfxNet('shotHit', b.x, b.y, b.k); // Einschlag je Waffe nur an verwundbaren Stellen (js/impact.js)
      }
    }
  }
  for (const p of G.players) {
    if (!alive(p)) continue;
    for (const b of G.eb)
      // Kleine Trefferzone: nur der Kern des Schiffs (Radius HIT_CORE) zählt, nicht die Flügel
      if (!b.dead && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < HIT_CORE ** 2) {
        b.dead = 1;
        hurt(p, 16);
      }
    for (const e of G.en)
      // Ein festgeklammerter Parasit rammt nicht (er drosselt nur das Feuer)
      // Rammen über denselben Trefferkörper wie die Schüsse (Kapsel bei breiten Gegnern, ab v0.5.14)
      // noRam: rammt nie (z. B. der Haken des Abschleppkreuzers packt statt zu rammen, js/tow.js)
      if (!e.dead && !e.hid && !(e.att >= 0) && !e.noRam && enDist2(e, p.x, p.y) < (e.r + HIT_CORE) ** 2) {
        const was = p.inv;
        hurt(p, 25);
        if (!was) {
          e.hp -= 3;
          if (e.hp <= 0) killE(e, p);
        }
      }
    if (bs && !bs.dying && bossTouch(bs, p)) hurt(p, 30);
  }
  flightTick(); // Streifschüsse, Credit-Ketten (js/flight.js)
  // Pickups
  for (const k of G.pk) {
    k.t += dt;
    const p = target(k.x, k.y),
      pd = (p.x - k.x) ** 2 + (p.y - k.y) ** 2,
      real = p.i !== undefined;
    // Fangradius: Credits weiter als Kapseln, mit Magnet-Modul doppelt (js/weapons.js)
    const mag = G.phase == 'clear' ? 1e6 : real ? magnetRange(p, k) ** 2 : 0;
    if (real && pd < mag) {
      const a = Math.atan2(p.y - k.y, p.x - k.x),
        s = G.phase == 'clear' ? 520 : 280;
      k.x += Math.cos(a) * s * dt;
      k.y += Math.sin(a) * s * dt;
    } else {
      pickupCycle(k, dt); // Art wechselt, solange niemand die Kapsel anzieht (js/pickups.js)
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
  for (const f of G.ft) {
    f.t -= dt;
    f.y -= 30 * dt;
  }
  for (const k of ['en', 'pb', 'eb', 'pk']) G[k] = G[k].filter(o => !o.dead);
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
    sfx('coin', 0, false, k.x);
    if (k.ch) flightCoin(p, k); // Kette voll? (js/flight.js)
    if (k.v >= 10) fText(k.x, k.y, '+' + k.v, '#ffe9a8');
    return;
  }
  if (k.k == 'W') return pickWeapon(p, k); // Waffenkapsel (js/weapons.js)
  // Jedes Pickup hat einen eigenen Klang
  sfx({ P: 'pickPower', E: 'pickShield', R: 'pickRapid', B: 'pickPower' }[k.k] || 'power');
  if (k.k == 'B') {
    if (p.bombs < BOMB_MAX) {
      p.bombs++;
      fText(k.x, k.y, 'Bombe +1', p.c);
    } else {
      G.cash += 50;
      fText(k.x, k.y, '+50', p.c);
    }
  }
  if (k.k == 'P') {
    // Kapseln heben bis pickMax der Stufe (js/diff.js, Grundwert POWER_PICK_MAX in js/game.js), eine selbst verlorene Stufe bis zum Maximum 5
    if (p.power < (k.own ? 5 : diffK('pickMax'))) {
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
/** Radius der Trefferzone eines Schiffs in logischen Pixeln (die Grafik ist etwa 36 breit). */
const HIT_CORE = 6;

/** Wellen vorbei: Bosswarnung, Boss-Musik und Checkpoint für "Weiter ab dem Boss" anlegen. */
function startWarn() {
  G.phase = 'warn';
  G.warnT = PAL.warnT || 3; // Finale: längere Warnphase mit eigener Sequenz (LV.warnT, js/heart.js)
  // Mit langer Sequenz bleibt die Musik still (nur Herzschlag), das Boss-Thema setzt erst beim Auftritt ein
  setSong(PAL.warnT ? 'none' : PAL.bossSong || 'boss'); // Finale hat ein eigenes Thema (LV.bossSong)
  sfx('warn');
  CKPT = mkCheckpoint(1); // Continue nach Game Over im Bosskampf: ab der Bosswarnung (js/meta.js)
}

/**
 * Continue nach Game Over (höchstens CONTINUES je Lauf, js/meta.js): im Bosskampf ab der Bosswarnung,
 * sonst ab dem Sektorbeginn. Ausrüstung wie zu dem Zeitpunkt, jeder Pilot mit mindestens einem Leben.
 * Wie am Automaten fallen die Punkte auf 0; der Lauf zählt weiter für die Bestenliste.
 */
function continueFromCheckpoint() {
  const c = CKPT;
  G.conts--;
  G.contUsed = (G.contUsed || 0) + 1;
  saveConts();
  G.players = JSON.parse(c.players).map(p => ({
    ...p,
    out: false,
    dead: 0,
    score: 0,
    lives: Math.max(1, p.lives),
    energy: 100,
    inv: 2.5,
    x: G.n == 1 ? W / 2 : W / 2 + (p.i ? 50 : -50),
    y: H - 90
  }));
  Object.assign(G, {
    cash: c.cash,
    level: c.level,
    loop: c.loop,
    en: [],
    eb: [],
    pb: [],
    pk: [],
    ft: [],
    boss: null,
    overT: 0,
    combo: 0,
    comboT: 0,
    canCont: false,
    rank: -1,
    newBest: 0
  });
  state = 'play';
  paused = false;
  // Der Game-Over-Bildschirm malt die Kulisse des Kerns (drawOver() setzt PAL = LV[3]). Vor der Bosswarnung
  // deshalb den Sektor des Laufs zurückholen, sonst käme statt des eigenen Bosses das Schwarmherz samt
  // Finale-Musik (startLevel macht das für den Wellen-Checkpoint selbst)
  PAL = curSec();
  WK = 1;
  if (c.boss) startWarn();
  else startLevel();
  sfx('respawn');
}

/* ---------- Testhilfe: mit #debug in der Adresse (index.html#debug) ---------- */

/** Testmodus an? Nur zum Ausprobieren, z. B. direkt zu Sektor 3 oder zum Boss springen. Der Dev-Modus (js/dev.js) schaltet ihn mit ein. */
const DEBUG = /debug/i.test(location.hash) || DEV;
/**
 * Titel im Testmodus: 7, 8, 9, 0 starten solo direkt in Brutnest, Tiefenschlund, Kerberos, Kern;
 * 5 Frostschweif, 6 Schiffsfriedhof, ß/- Glutschmiede, ´/= Singularität, Ü + Ö Ä die vier Sektoren ab v0.4.41
 * (Index in LV). Gibt true zurück, wenn gestartet.
 */
function debugTitleKeys() {
  // V: Vorspann ansehen, E: Epilog mit Twist ansehen (js/story.js)
  if (pr(['KeyV'])) {
    startStory('pro', 'title');
    return true;
  }
  if (pr(['KeyE'])) {
    startStory('epi', 'twist'); // Epilog und gleich danach der Twist
    return true;
  }
  // C: Epilog und Abspann direkt ansehen (zwei Schiffe, ohne Bestwert)
  if (pr(['KeyC'])) {
    newGame(2);
    G.noRank = 1;
    winGame();
    return true;
  }
  // Ab v0.4.41 (Karte 1-5-5-1): Ü Sonnenkorona, + Echogrotte, Ö Vorläufergruft, Ä Trugbild-Bastion (deutsche Tastatur);
  // Sektoren im Bau nur zusammen mit #wip in der Adresse (z. B. index.html#debug-wip)
  const keys = ['Digit7', 'Digit8', 'Digit9', 'Digit0', 'Digit5', 'Digit6', 'Minus', 'Equal'];
  keys.push('BracketLeft', 'BracketRight', 'Semicolon', 'Quote');
  const k = keys.findIndex(c => pressed.has(c));
  if (k < 0 || !secOn(k)) return false;
  newGame(1, '', false);
  setSector(k);
  startLevel();
  return true;
}
/**
 * Im Spiel (Testmodus, nur Gastgeber oder lokal): 7 springt zum Boss, 8 beendet den Sektor,
 * 9 schaltet Unverwundbarkeit, 0 gibt 1000 Credits und eine Bombe,
 * B startet eine Bonus-Etappe (jedes Drücken das nächste Minispiel), N beendet sie sofort.
 */
function debugPlayKeys() {
  if (pr(['KeyB'])) {
    const ids = Object.keys(BONUS_GAMES),
      cur = G.bo && G.phase == 'bonus' ? ids.indexOf(G.bo.id) : -1;
    startBonus(ids[(cur + 1) % ids.length]);
  }
  if (pr(['KeyN']) && inBonus() && !G.bo.end) G.bo.t = G.bo.dur;
  if (pr(['Digit7']) && G.phase == 'waves') startWarn();
  // L: nächster Bauabschnitt aus dem Bauplan sofort (js/terrain.js)
  if (pr(['KeyL']) && G.phase == 'waves') {
    const plan = BAU[secIdx()] || BAU[curSec().lend] || []; // Sektoren im Bau leihen den Bauplan (LV[k].lend)
    if (G.bi < plan.length) buildPart(plan[G.bi++]);
  }
  if (pr(['Digit8'])) {
    G.boss = null;
    G.en = [];
    G.eb = [];
    G.phase = 'clear';
    G.clearT = 1;
  }
  if (pr(['Digit9'])) {
    G.god = !G.god;
    padToast = { t: 2, s: G.god ? 'Unverwundbar an' : 'Unverwundbar aus' };
  }
  if (pr(['Digit0'])) {
    G.cash += 1000;
    G.players.forEach(p => (p.bombs = Math.min(BOMB_MAX, p.bombs + 1)));
  }
}

/**
 * Letzter Boss besiegt: erst der Story-Epilog (js/story.js), dann der Abspann mit eigener Musik (js/credits.js),
 * danach der Sieg-Bildschirm.
 */
function winGame() {
  startStory('epi', 'credits');
  sfx('victory');
  const s = G.players.reduce((a, p) => a + p.score, 0);
  G.final = s;
  if (s > best && !G.noRank) {
    best = s;
    G.newBest = 1;
    try {
      localStorage.setItem('biostorm-best', s);
    } catch (e) {}
  }
  dropSave(); // Lauf geschafft: Speicherstand nicht mehr nötig
  metaRunEnd(true); // Bestenliste und Abzeichen (js/meta.js)
}
/** Alle Leben verloren: Game-Over-Bildschirm und eigene Musik. */
function gameOver() {
  state = 'over';
  // Continue möglich? (Text auf dem Game-Over-Bildschirm, auch beim Gast). Flugschule und Arcade haben keins.
  G.canCont = !!CKPT && G.conts > 0 && !G.mode.match(/school|arcade/);
  if (!G.canCont) dropSave();
  setSong('over');
  sfx('gameOver');
  const s = G.players.reduce((a, p) => a + p.score, 0);
  G.final = s;
  if (s > best && !G.noRank) {
    best = s;
    G.newBest = 1;
    try {
      localStorage.setItem('biostorm-best', s);
    } catch (e) {}
  }
  metaRunEnd(false); // Bestenliste (js/meta.js)
}

/**
 * Abstand² eines Punkts (x, y) zum Trefferkörper von Gegner e. Normal ein Kreis um die Mitte; mit e.hx eine
 * liegende Kapsel: eine waagerechte Strecke von e.x - hx bis e.x + hx, um die herum der Radius e.r gilt.
 * So trifft man breite, flache Gegner (Feuerwalze, Leitrochen) bis an ihre Enden, ohne dass sie oben und unten wachsen.
 * e.hy verschiebt den Trefferkörper nach unten, wenn der Leib nicht in der Bildmitte sitzt.
 */
function enDist2(e, x, y) {
  const dx = e.hx ? Math.max(0, Math.abs(x - e.x) - e.hx) : x - e.x;
  return dx * dx + (y - e.y - (e.hy || 0)) ** 2; // e.hy: Mitte des Trefferkörpers liegt so weit unter e.y (Leitrochen)
}

/** Hauptschleife: Zeit messen, Eingaben lesen, rechnen (Gastgeber) oder Zustand übernehmen (Gast), zeichnen. */
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastT) / 1000);
  lastT = now;
  readInput();
  if (KM) padCaptureTick(dt);
  seqTick();
  padToast.t -= dt;
  try {
    mouseTick();
    // Gast rechnet nie selbst, auch nicht, während er nach einem Abbruch neu verbindet (js/net.js)
    if (NET && NET.role == 'guest' && (NET.on || NET.retry > 0)) {
      guestTick(dt);
      if (state == 'play' && !paused) impStep(dt); // Teilchen halten beim Trefferstopp mit an (js/impact.js)
    } else {
      update(dt);
      hostNetTick(dt);
    }
    netPingTick(dt); // Antwortzeit für die Seitenleiste messen (js/net.js)
    if (NET && NET.on && NET.role == 'host' && state != 'title' && ++NET.fc % 2 == 0) sendSnap();
    // Partikel bewegen (bei Gastgeber und Gast gleich, rein optisch), in der Pause stehen sie still
    if (!paused) {
      pfxUpdate(dt * bossSlow() * IMP.k); // in der Zeitlupe des Boss-Abgangs und im Trefferstopp auch die Teilchen
      bossShowTick(dt); // Schlussblitz, Druckwellen, Nachglühen altern lassen (js/bossshow.js)
    }
    impTick(dt); // Trefferstopp bei Schwachstellen, Phasenwechsel und Tod, Mündungsblitze (js/impact.js)
    if (state == 'play' && !paused && G) flightFx(dt * bossSlow() * IMP.k); // Lichtfäden der Flügel (js/flight.js)
    fbTick(dt); // Treffer-Feedback und Rumble aus dem Spielzustand ableiten (js/feedback.js)
    xenoTick(); // gesichtete Gegner fürs Xenoarchiv (js/xeno.js)
    if (typeof loadAheadTick == 'function') loadAheadTick(); // Kulisse des gewählten Sektors vorladen (js/loader.js)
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
    mobTick(); // Handy: Knöpfe nur im Flug, Bomben und Resonanz an den Knöpfen (js/mobile.js)
    if (state == 'intro') drawIntro();
    else if (state == 'title') drawTitle();
    else if (state == 'play') drawPlay();
    else if (state == 'shop') drawShop();
    else if (state == 'map') drawMap();
    else if (state == 'story') drawStory();
    else if (state == 'credits') drawCredits();
    else if (state == 'win') drawWin();
    else drawOver();
    devDraw(); // Trefferzonen und Info-Zeile des Dev-Modus (js/dev.js)
    if (paused && (state == 'play' || state == 'shop' || state == 'map')) drawPause();
    if (HELP) drawHelp();
    if (KM) drawKeymap();
    drawIntroFade(dt);
    drawNetStatus(); // Verbindung abgebrochen: Wiederverbinden / Warten (js/net.js)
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
/** Startet die Hauptschleife. Mit Ladebildschirm (js/loader.js) erst, wenn Bilder, Klänge und Grafikkarte bereit sind. */
function bootGame() {
  cv.focus();
  lastT = performance.now(); // die Ladezeit zählt nicht als erstes dt
  requestAnimationFrame(frame);
}
if (typeof loadDone == 'function') loadDone(bootGame);
else bootGame();
