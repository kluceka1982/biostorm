/* Biostorm · Flugschule: kurze spielbare Einführung (Fliegen, Schießen, Pulsbombe, Ladeschuss, Resonanz, zu zweit das Energieband).
   Dazu das Koop-Training (eigener Punkt unter Extras, ab v0.4.49, Phil): vier Koop-Übungen nach den Grundmustern der
   Koop-Manöver und Mini-Boss-Züge (Doppeltreffer, Halten und holen, Köder und Schütze, Band als Anker), allein mit Solo-Ersatz.
   Beide laufen im selben Modus; G.sc.kind wählt die Stationen ('basic' Flugschule, 'coop' Koop-Training).
   Läuft als eigener Modus im ersten Sektor ohne Wellen (G.mode 'school', G.phase 'school'). Die Piloten sind
   unverwundbar, jede Station wartet, bis ihre Aufgabe erfüllt ist. Texte nennen die aktuell belegten Tasten. */

/**
 * Die Stationen der Reihe nach: t Titel, d Aufgabe (Funktion, damit die Tastennamen aktuell sind),
 * start() baut die Station auf, done() meldet erfüllt. coop = nur zu zweit, drill = Station des Koop-Trainings.
 */
const SCHOOL = [
  {
    t: 'Fliegen',
    d: () => tr('Fliege durch die drei Leuchtringe') + ' · ' + moveKeys(),
    start: S => {
      S.rings = [
        { x: W * 0.25, y: H * 0.45 },
        { x: W * 0.75, y: H * 0.35 },
        { x: W * 0.5, y: H * 0.7 }
      ];
    },
    done: S => !S.rings.length
  },
  {
    t: 'Schießen',
    d: () => tr('Schieß die Zielquallen ab') + ' · ' + tr('Feuer') + ' ' + fireKeys('f'),
    start: () => {
      for (let j = 0; j < 6; j++) schoolTarget('jelly', W * (0.2 + 0.12 * j), 130 + (j % 2) * 60, 1, 3);
    },
    done: () => !G.en.length
  },
  {
    t: 'Pulsbombe',
    d: () => tr('Ein Kugelhagel kommt: Zünde eine Pulsbombe') + ' · ' + tr('Bombe') + ' ' + fireKeys('b'),
    start: S => {
      G.players.forEach(p => (p.bombs = Math.max(1, p.bombs)));
      for (let j = 0; j < 8; j++) schoolTarget('spore', W * (0.15 + 0.1 * j), 110 + (j % 3) * 40, 1, 2);
      S.hail = 0;
      S.bombs = G.players.map(p => p.bombs);
    },
    tick: (S, dt) => {
      // Langsamer Kugelring von oben, bis jemand die Bombe zündet
      if ((S.hail -= dt) <= 0) {
        S.hail = 1.6;
        ring(W / 2, 120, 16, 90, Math.random());
      }
    },
    done: S => G.players.some((p, i) => p.bombs < S.bombs[i])
  },
  {
    // Ausweichrolle (js/flight.js, ab v0.6.42): dichte Reihen von Kugeln, jeder Pilot muss einmal rollen
    t: 'Ausweichrolle',
    d: () => tr('Ein Kugelvorhang kommt: Rolle hindurch, dabei seid ihr unverwundbar') + ' · ' + tr('Rolle') + ' ' + fireKeys('v'),
    start: S => {
      S.rolled = G.players.map(() => 0);
      S.hail = 0.6;
    },
    tick: (S, dt) => {
      if ((S.hail -= dt) > 0) return;
      S.hail = 2.4;
      for (let x = 60; x < W; x += 34) G.eb.push({ x, y: 40, vx: 0, vy: 150 });
    },
    done: S => S.rolled.every((r, i) => r || !alive(G.players[i])) && !G.players.some(p => p.rl > 0)
  },
  {
    t: 'Ladeschuss',
    d: () => tr('Die Panzerkapsel hält normalen Schüssen stand. Lass Feuer 1 Sekunde los, dann drück es wieder'),
    start: () => schoolTarget('jelly', W / 2, 150, 2, 15),
    done: () => !G.en.length
  },
  {
    // Resonanz (js/reso.js, ab v0.4.47): Leiste ist hier sofort voll und füllt sich nach jeder Überladung neu.
    // Allein reicht einmal zünden, zu zweit muss der Gleichklang gelingen (beide fast gleichzeitig).
    t: 'Resonanz',
    d: () =>
      (G.n > 1
        ? tr('Eure Resonanz ist voll: Zündet sie gleichzeitig, dann wird das Band zur Klinge')
        : tr('Deine Resonanz ist voll: Zünde sie für schnelleres Feuer')) +
      ' · ' +
      tr('Resonanz') +
      ' ' +
      fireKeys('x'),
    start: S => {
      S.reso = S.sync = 0;
      for (let j = 0; j < 6; j++) schoolTarget('spore', W * (0.2 + 0.12 * j), 140 + (j % 2) * 50, 1, 6);
    },
    tick: () => {
      for (const p of G.players) if (!(p.ro > 0)) p.rs = RESO.max;
    },
    done: S => (G.n > 1 ? S.sync : S.reso) && !G.players.some(p => p.ro > 1)
  },
  {
    t: 'Energieband',
    coop: true,
    d: () => tr('Fliegt dicht nebeneinander: Das Band zwischen euch verstärkt die Schüsse und schneidet Gegner'),
    start: S => {
      S.link = 0;
      for (let j = 0; j < 5; j++) schoolTarget('spore', W * (0.3 + 0.1 * j), 200, 1, 4);
    },
    tick: (S, dt) => {
      if (G.link) S.link += dt;
    },
    done: S => S.link >= 3 && !G.en.length
  },
  // Koop-Training (ab v0.4.48, eigener Menüpunkt ab v0.4.49): die vier Grundmuster, aus denen die Koop-Manöver im Flug
  // (js/coopfly.js) und die Koop-Züge der Mini-Bosse (js/coop.js) gebaut sind. Allein gilt der Solo-Ersatz wie im Spiel.
  {
    // Paar-Treffer: zwei Knoten an den Rändern, beide im Fenster treffen (zu zweit je einer)
    t: 'Doppeltreffer',
    drill: true,
    d: () =>
      G.n > 1
        ? tr('Trefft die beiden Knoten fast gleichzeitig, jeder einen')
        : tr('Triff beide Knoten kurz nacheinander, solange der erste noch leuchtet'),
    hint: 'Später: Membranen im Brutnest, Nervenkerne im Befallenen Kern, Lavaventile in der Glutschmiede, die Brutsäcke der Brutmutter',
    start: S => {
      S.kn = { x: [W * 0.18, W * 0.82], y: 210, t: [0, 0], by: [-1, -1], got: 0 };
    },
    tick: (S, dt) => schoolKnots(S.kn, dt),
    draw: S => schoolDrawKnots(S.kn),
    done: S => S.kn.got >= SCHOOL_COOP.pairs
  },
  {
    // Halten und holen: der Schalter hält das Schott offen, solange er beschossen wird; der Kern liegt dahinter
    t: 'Halten und holen',
    drill: true,
    d: () =>
      G.n > 1
        ? tr('Einer hält das Schott offen, indem er den Schalter beschießt, der andere holt den Kern')
        : tr('Schieß auf den Schalter, dann hol den Kern, bevor das Schott zufällt'),
    hint: 'Später: die Schmiedepresse in der Glutschmiede, gekreuzte Schalter auf Station Kerberos, die Zeitblase in der Singularität',
    start: S => {
      S.cage = { got: 0, open: 0 };
      schoolCagePlace(S.cage);
    },
    tick: (S, dt) => schoolCage(S.cage, dt),
    draw: S => schoolDrawCage(S.cage),
    done: S => S.cage.got >= SCHOOL_COOP.cores
  },
  {
    // Köder und Schütze: wer dicht darunter fliegt, wird gepackt, der Panzer klafft auf, der Partner trifft
    t: 'Köder und Schütze',
    drill: true,
    d: () =>
      G.n > 1
        ? tr('Einer fliegt dicht unter die Panzerattrappe und lockt sie, dann klappt sie auf und der andere trifft')
        : tr('Allein knackt nur der Ladeschuss den Panzer: Lass Feuer 1 Sekunde los, dann drück es wieder'),
    hint: 'Später: Mini-Bosse wie Gletscherkrabbe, Glutmotte und Ereigniswächter',
    start: S => {
      S.dum = { x: W / 2, y: 215, hp: SCHOOL_COOP.dumHp, lure: -1, open: 0, flash: 0 };
    },
    tick: (S, dt) => schoolDummy(S.dum, dt),
    draw: S => schoolDrawDummy(S.dum),
    done: S => S.dum.hp <= 0
  },
  {
    // Band als Anker: oben zieht ein Sog; verbunden spürt man ihn kaum, am Rand verschlingt er die Körner wieder
    t: 'Band als Anker',
    drill: true,
    d: () =>
      G.n > 1
        ? tr('Oben zieht ein Sog. Bleibt verbunden: Das Band hält euch, während ihr die Lichtkörner holt')
        : tr('Oben zieht ein Sog. Hol die Lichtkörner, ohne an den Rand gerissen zu werden'),
    hint: 'Später: das Gegengewicht in der Singularität, die Rettungsleine auf Station Kerberos, der Sonnenschirm in der Sonnenkorona',
    start: S => {
      S.pull = { orbs: schoolOrbs(), kick: [0, 0] };
    },
    tick: (S, dt) => schoolPull(S.pull, dt),
    draw: S => schoolDrawPull(S.pull),
    done: S => !S.pull.orbs.some(o => !o.got)
  }
];
/** Sekunden zwischen zwei Stationen (Lob und Atempause) und Abschluss-Anzeige. */
const SCHOOL_PAUSE = 1.6,
  SCHOOL_END = 3.5;

/**
 * Werte der Koop-Übungen. Doppeltreffer: Fenster zu zweit/allein (s, wie das Membranpaar), nötige Paare.
 * Halten und holen: so lange (s) hält ein Treffer auf den Schalter das Schott offen (zu zweit/allein), Kerne.
 * Köder: Greifzone unter der Attrappe (px), Energie, Schaden eines Ladeschusses allein und zu zweit ohne Köder.
 * Band als Anker: Höhe der Sogzone, stärkster Zug (px/s), Anteil mit Band bzw. allein, Zahl der Lichtkörner,
 * Rückstoß nach dem Rand (s, px/s).
 */
const SCHOOL_COOP = {
  pairWin: 1,
  pairSolo: 3,
  pairs: 2,
  hold: 0.5,
  holdSolo: 2.2,
  cores: 2,
  gripX: 70,
  gripY: 190,
  dumHp: 15,
  chargeSolo: 5,
  chargeDuo: 1.5,
  zone: 320,
  pull: 220,
  linkK: 0.15,
  soloK: 0.45,
  orbs: 5,
  kickT: 0.5,
  kickV: 360
};

/** Bewegungstasten beider Piloten als Text (aus der Tastenbelegung, js/controls.js). */
function moveKeys() {
  const k = BIND.key[0];
  return [k.u, k.l, k.d, k.r].map(l => tr(keyName(l[0]))).join('') + ' / ' + tr('Stick');
}
/** Taste(n) der Aktion a (f Feuer, b Bombe, x Resonanz) für Pilot 1 und das Gamepad (unbelegt: nur das Gamepad). */
function fireKeys(a) {
  const k = BIND.key[0][a][0];
  return (k ? tr(keyName(k)) + ' / ' : '') + padText(BIND.pad[0][a].slice(0, 1));
}

/** Flugschule starten (n Piloten, kind 'basic' Flugschule oder 'coop' Koop-Training): erster Sektor, keine Wellen, unverwundbar. */
function startSchool(n, kind = 'basic') {
  newGame(n, 'school');
  G.phase = 'school';
  G.god = 1;
  G.banner = 0;
  G.sc = { kind, i: -1, wait: 0.5, end: 0 }; // Art, Station, Pause davor, Abschluss-Zeit
  sfx('start');
}
/** Legt ein Flugschul-Ziel an: art k (fürs Aussehen), Position, tut 1 = normal, 2 = nur Ladeschuss, hp Treffer. */
function schoolTarget(k, x, y, tut, hp) {
  G.en.push({ ...mkE(k, { x, y }), hp, tut, bx: x, by: y, t: Math.random() * 6, val: 0, pts: 0 });
}
/** Bewegung der Flugschul-Ziele: schweben ruhig auf der Stelle. Gibt true zurück (Standardverhalten aus). */
function schoolEnemy(e, dt) {
  e.t += dt;
  e.x = e.bx + Math.sin(e.t * 0.9) * 24;
  e.y = e.by + Math.sin(e.t * 1.7) * 8;
  return true;
}
/** Treffer auf ein Flugschul-Ziel: Panzerkapseln (tut 2) lassen nur den Ladeschuss durch. true = abgeprallt. */
function schoolHit(e, b) {
  if (e.tut != 2 || b.k == 'C') return false;
  clink(b);
  return true;
}
/** Koop-Training statt Flugschule? */
const schoolDrills = () => G.sc && G.sc.kind == 'coop';
/** Stationen, die zu dieser Art (Flugschule oder Koop-Training) und Pilotenzahl passen. */
const schoolSteps = () => SCHOOL.filter(s => !!s.drill == schoolDrills() && (!s.coop || G.n > 1));

/** Ein Bild der Flugschule (aus update(), js/main.js). Gibt true zurück, wenn sie beendet ist. */
function updSchool(dt) {
  const S = G.sc,
    steps = schoolSteps();
  WK = 1;
  if (S.end) {
    if ((S.end -= dt) <= 0) {
      if (!schoolDrills()) {
        // Nur die Flugschule nimmt den Hinweis "NEU" aus dem Hauptmenü
        META.tut = 1;
        metaSave();
      }
      toTitle();
      return true;
    }
    return false;
  }
  if (S.wait > 0) {
    if ((S.wait -= dt) <= 0) {
      S.i++;
      if (S.i >= steps.length) {
        // Alle Stationen geschafft
        S.end = SCHOOL_END;
        G.noRank = 0;
        if (!schoolDrills()) badgeGet('school');
        sfx('victory');
        return false;
      }
      G.en = [];
      G.eb = [];
      S.kn = S.cage = S.dum = S.pull = null; // Reste der Koop-Übung davor (gehen sonst mit jedem Schnappschuss mit)
      steps[S.i].start(S);
      sfx('select');
    }
    return false;
  }
  const st = steps[S.i];
  if (st.tick) st.tick(S, dt);
  // Leuchtringe einsammeln: ein Pilot fliegt hindurch
  if (S.rings)
    S.rings = S.rings.filter(r => {
      const hit = G.players.some(p => alive(p) && Math.hypot(p.x - r.x, p.y - r.y) < 34);
      if (hit) sfx('coin');
      return !hit;
    });
  if (st.done(S)) {
    S.rings = null;
    S.wait = SCHOOL_PAUSE;
    G.eb = [];
    note('Gut gemacht!', '#c6ff5e');
    sfx('ready');
  }
  return false;
}
/** Anzeige der Flugschule: Station, Aufgabe und die Leuchtringe (auf der Text-Ebene). */
function drawSchool() {
  if (!G || G.mode != 'school' || !G.sc) return;
  const S = G.sc,
    steps = schoolSteps();
  if (S.end) {
    txt(schoolDrills() ? 'KOOP-TRAINING ABGESCHLOSSEN' : 'AUSBILDUNG ABGESCHLOSSEN', W / 2, H / 2 - 10, 24, '#c6ff5e');
    txt(G.n > 1 ? 'Viel Glück da draußen, Piloten.' : 'Viel Glück da draußen, Pilot.', W / 2, H / 2 + 24, 16, '#e8f1f4', undefined, 600);
    return;
  }
  const st = steps[Math.max(0, S.i)];
  if (S.i < 0) return;
  // Kopfzeile: Station n/m und Aufgabe
  const g = ctx.createLinearGradient(0, 0, 0, 120);
  g.addColorStop(0, '#05070bdd');
  g.addColorStop(1, '#05070b00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, st.hint ? 150 : 120);
  txt((schoolDrills() ? 'KOOP-TRAINING ' : 'FLUGSCHULE ') + (S.i + 1) + '/' + steps.length + ' · ' + tr(st.t).toUpperCase(), W / 2, 34, 12, '#c6ff5e');
  wrap(st.d(), W / 2 - 300, 62, 600, 20, 16, '#e8f1f4');
  // Koop-Übungen: wo das Muster später wiederkommt (kleiner, gedämpft)
  if (st.hint && !(S.wait > 0)) wrap(st.hint, W / 2 - 300, 110, 600, 16, 12, '#9fb3c8');
  if (st.draw) st.draw(S);
  // Leuchtringe als pulsierende Kreise
  for (const r of S.rings || []) {
    const k = 0.6 + 0.4 * Math.sin(tt * 5);
    ctx.strokeStyle = `rgba(198,255,94,${k})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 26, 0, TAU);
    ctx.stroke();
  }
  if (S.i < steps.length && st.t == 'Ladeschuss')
    for (const e of G.en) {
      // Panzerkapsel: oranger Ring, damit sie anders aussieht als die Übungsziele davor
      ctx.strokeStyle = '#ffb02e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 8, 0, TAU);
      ctx.stroke();
    }
}

/* ---------- Koop-Übungen (ab v0.4.48) ---------- */

/** Zu zweit in der Flugschule? Die Koop-Übungen nutzen dann die Koop-Regeln, sonst den Solo-Ersatz. */
const schoolDuo = () => G.n > 1 && G.players.length > 1;

/**
 * Spielerschüsse, die den Kreis (x, y, r) berühren: fn(b) entscheidet, der Schuss ist danach verbraucht.
 * Läuft vor der Bewegung der Schüsse in update() (js/main.js), deshalb reicht ein einfacher Abstandstest.
 */
function schoolShots(x, y, r, fn) {
  for (const b of G.pb) {
    if (b.dead || Math.hypot(b.x - x, b.y - y) > r + (b.r || 4)) continue;
    b.dead = 1;
    fn(b);
  }
}

/** Doppeltreffer: Knoten leuchten nach einem Treffer im Fenster; beide zugleich (zu zweit von beiden) = ein Paar. */
function schoolKnots(K, dt) {
  const duo = schoolDuo();
  K.t = K.t.map(t => Math.max(0, t - dt));
  for (const s of [0, 1])
    schoolShots(K.x[s], K.y, 16, b => {
      K.t[s] = duo ? SCHOOL_COOP.pairWin : SCHOOL_COOP.pairSolo;
      K.by[s] = coopShooter(b);
      sfx('node');
      pfxNet('hit', b.x, b.y);
      // Zu zweit zählt das Paar nur, wenn jeder Pilot einen Knoten getroffen hat (wie beim Zangengriff, js/coop.js)
      if (K.t[1 - s] > 0 && (!duo || K.by[0] != K.by[1])) {
        K.got++;
        K.t = [0, 0];
        sfx('glow');
        for (const x of K.x) pfxNet('burst', x, K.y, 0.5, '#ff6ad5');
      }
    });
}
/** Knoten zeichnen: dunkel, getroffen leuchtend mit Restzeit als Bogen, dazwischen ein Faden (die Membran). */
function schoolDrawKnots(K) {
  const win = schoolDuo() ? SCHOOL_COOP.pairWin : SCHOOL_COOP.pairSolo;
  ctx.strokeStyle = '#ff6ad555';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(K.x[0], K.y);
  ctx.lineTo(K.x[1], K.y);
  ctx.stroke();
  for (const s of [0, 1]) {
    const on = K.t[s] > 0;
    ctx.fillStyle = on ? '#ff6ad5' : '#5a2a4a';
    ctx.beginPath();
    ctx.arc(K.x[s], K.y, 13, 0, TAU);
    ctx.fill();
    if (on) {
      // Restzeit des Fensters als schrumpfender Bogen
      ctx.strokeStyle = '#ffd6f2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(K.x[s], K.y, 20, -TAU / 4, -TAU / 4 + (TAU * K.t[s]) / win);
      ctx.stroke();
    }
  }
  schoolDrawCount(K.got, SCHOOL_COOP.pairs, W / 2, K.y + 40);
}

/** Fortschritt als Reihe kleiner Rauten (n von m), ohne Schrift. */
function schoolDrawCount(n, m, x, y) {
  for (let j = 0; j < m; j++) {
    const cx = x + (j - (m - 1) / 2) * 18;
    ctx.fillStyle = j < n ? '#c6ff5e' : '#33404d';
    ctx.beginPath();
    ctx.moveTo(cx, y - 6);
    ctx.lineTo(cx + 6, y);
    ctx.lineTo(cx, y + 6);
    ctx.lineTo(cx - 6, y);
    ctx.fill();
  }
}

/** Halten und holen: Schalter und Kern für den nächsten Durchgang aufstellen (beim zweiten auf der anderen Seite). */
function schoolCagePlace(C) {
  const flip = C.got % 2;
  C.sx = flip ? W * 0.86 : W * 0.14; // Schalter am Rand
  C.sy = 200;
  C.kx = flip ? W * 0.36 : W * 0.64; // Kern im Käfig, weit genug weg, dass einer allein nicht beides zugleich schafft
  C.ky = 215;
  C.open = 0;
}
/** Halten und holen: Treffer am Schalter halten das Schott offen; ein Schiff am offenen Kern holt ihn. */
function schoolCage(C, dt) {
  const hold = schoolDuo() ? SCHOOL_COOP.hold : SCHOOL_COOP.holdSolo;
  if (C.open > 0 && (C.open -= dt) <= 0) sfx('clink'); // Schott fällt zu
  schoolShots(C.sx, C.sy, 16, () => {
    if (C.open <= 0) sfx('node');
    C.open = Math.max(C.open, hold);
  });
  // Geschlossener Käfig schluckt Schüsse
  if (C.open <= 0) schoolShots(C.kx, C.ky, 30, b => clink(b));
  if (C.open > 0 && G.players.some(p => alive(p) && Math.hypot(p.x - C.kx, p.y - C.ky) < 30)) {
    C.got++;
    sfx('coin');
    pfxNet('burst', C.kx, C.ky, 0.6, '#ffb02e');
    if (C.got < SCHOOL_COOP.cores) schoolCagePlace(C);
  }
}
/** Schalter (leuchtet, solange er hält), Lichtfaden zum Schott, Käfig aus Stäben, die sich öffnen, und der Kern. */
function schoolDrawCage(C) {
  if (C.got >= SCHOOL_COOP.cores) return;
  const on = C.open > 0,
    k = on ? Math.min(1, C.open * 3) : 0; // wie weit das Schott offen steht
  ctx.fillStyle = on ? '#ffd27a' : '#6a5020';
  ctx.fillRect(C.sx - 10, C.sy - 10, 20, 20);
  ctx.strokeStyle = on ? '#ffd27aaa' : '#ffd27a33';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(C.sx, C.sy);
  ctx.lineTo(C.kx, C.ky);
  ctx.stroke();
  ctx.setLineDash([]);
  // Kern: pulsierende Glut
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.arc(C.kx, C.ky, 9 + Math.sin(tt * 6) * 2, 0, TAU);
  ctx.fill();
  // Stäbe: geschlossen dicht um den Kern, offen zur Seite geschoben
  ctx.strokeStyle = '#9fb3c8';
  ctx.lineWidth = 3;
  for (let j = -2; j <= 2; j++) {
    const x = C.kx + j * 11 + Math.sign(j || 1) * k * 22;
    ctx.beginPath();
    ctx.moveTo(x, C.ky - 26);
    ctx.lineTo(x, C.ky + 26);
    ctx.stroke();
  }
  schoolDrawCount(C.got, SCHOOL_COOP.cores, W / 2, 275);
}

/** Köder und Schütze: das nächste Schiff in der Greifzone ist der Köder; nur der Partner trifft die offene Attrappe. */
function schoolDummy(D, dt) {
  const duo = schoolDuo();
  D.flash = Math.max(0, D.flash - dt);
  // Köder suchen: dicht darunter, das nächste Schiff zuerst (allein packt sie nicht)
  let lure = -1,
    best = 1e9;
  if (duo)
    G.players.forEach((p, i) => {
      const dx = Math.abs(p.x - D.x),
        dy = p.y - D.y;
      if (alive(p) && dx < SCHOOL_COOP.gripX && dy > 0 && dy < SCHOOL_COOP.gripY && dy < best) {
        best = dy;
        lure = i;
      }
    });
  if (lure >= 0 && D.lure < 0) sfx('warp'); // packt zu
  D.lure = lure;
  D.open = lure >= 0 ? Math.min(1, D.open + dt * 5) : Math.max(0, D.open - dt * 4);
  schoolShots(D.x, D.y, 30, b => {
    const by = coopShooter(b);
    let dmg = 0;
    if (D.open > 0.5 && by != D.lure) dmg = 1; // offen: der Partner trifft voll
    else if (b.k == 'C') dmg = duo ? SCHOOL_COOP.chargeDuo : SCHOOL_COOP.chargeSolo; // alter Weg: Ladeschuss
    if (!dmg) return clink(b);
    D.hp -= dmg;
    D.flash = 0.06;
    sfx('hit');
    pfxNet('hit', b.x, b.y);
    if (D.hp <= 0) {
      sfx('boom');
      pfxNet('burst', D.x, D.y, 0.8, '#9fe8ff');
    }
  });
}
/** Attrappe: zwei Panzerhälften, die auseinanderklappen, Kern dazwischen, Scherenfaden zum Köder, Energiebalken. */
function schoolDrawDummy(D) {
  if (D.hp <= 0) return;
  const gap = D.open * 16;
  ctx.fillStyle = D.flash ? '#ffffff' : '#9fe8ff';
  ctx.beginPath();
  ctx.arc(D.x, D.y, 12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#4a5a6a';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(D.x + s * gap, D.y, 30, s < 0 ? TAU / 4 : -TAU / 4, s < 0 ? (TAU * 3) / 4 : TAU / 4);
    ctx.fill();
  }
  if (D.lure >= 0) {
    // Lichtfaden der Schere zum gepackten Köder
    const p = G.players[D.lure];
    ctx.strokeStyle = '#9fe8ffaa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(D.x, D.y + 30);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  // Greifzone zu zweit als schwacher Kegel (zeigt, wie nah der Köder muss)
  if (schoolDuo()) {
    ctx.fillStyle = '#9fe8ff12';
    ctx.fillRect(D.x - SCHOOL_COOP.gripX, D.y, SCHOOL_COOP.gripX * 2, SCHOOL_COOP.gripY);
  }
  // Schmaler Energiebalken ohne Schrift
  ctx.fillStyle = '#33404d';
  ctx.fillRect(D.x - 40, D.y - 48, 80, 4);
  ctx.fillStyle = '#9fe8ff';
  ctx.fillRect(D.x - 40, D.y - 48, (80 * D.hp) / SCHOOL_COOP.dumHp, 4);
}

/** Band als Anker: Lichtkörner im oberen Teil der Sogzone verteilen. */
function schoolOrbs() {
  const n = SCHOOL_COOP.orbs;
  return Array.from({ length: n }, (_, j) => ({ x: W * (0.2 + (0.6 * j) / (n - 1)), y: 180 + (j % 2) * 45, got: 0 }));
}
/**
 * Band als Anker: der Sog zieht Schiffe in der Zone nach oben, je näher am Rand desto stärker. Mit Band spürt man
 * nur SCHOOL_COOP.linkK davon (zu zweit ohne Band voll), allein SCHOOL_COOP.soloK. Wer den Rand berührt, wird
 * zurückgestoßen, und der Sog verschlingt alle schon geholten Körner wieder.
 */
function schoolPull(P, dt) {
  const k = schoolDuo() ? (G.link ? SCHOOL_COOP.linkK : 1) : SCHOOL_COOP.soloK;
  G.players.forEach((p, i) => {
    if (!alive(p)) return;
    if (P.kick[i] > 0) {
      // Rückstoß nach unten, solange er läuft kein Sog
      P.kick[i] -= dt;
      p.y = Math.min(H - 24, p.y + SCHOOL_COOP.kickV * dt);
      return;
    }
    if (p.y < SCHOOL_COOP.zone) {
      const f = 1 - (p.y - 64) / (SCHOOL_COOP.zone - 64); // 0 unten an der Zone, 1 am Rand
      p.y = Math.max(64, p.y - SCHOOL_COOP.pull * k * (0.4 + 0.6 * f) * dt);
    }
    if (p.y <= 66) {
      P.kick[i] = SCHOOL_COOP.kickT;
      sfx('no');
      pfxNet('burst', p.x, p.y, 0.4, '#b48cff');
      if (P.orbs.some(o => o.got)) for (const o of P.orbs) o.got = 0;
    }
    for (const o of P.orbs)
      if (!o.got && Math.hypot(p.x - o.x, p.y - o.y) < 26) {
        o.got = 1;
        sfx('coin');
      }
  });
}
/** Sogzone als violetter Schleier nach oben dichter, wirbelnde Linien am Rand, die Lichtkörner. */
function schoolDrawPull(P) {
  const g = ctx.createLinearGradient(0, 64, 0, SCHOOL_COOP.zone);
  g.addColorStop(0, '#b48cff40');
  g.addColorStop(1, '#b48cff00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 64, W, SCHOOL_COOP.zone - 64);
  ctx.strokeStyle = '#b48cff66';
  ctx.lineWidth = 2;
  for (let j = 0; j < 8; j++) {
    // Strömungsstriche, die nach oben ziehen
    const x = ((j * 127 + tt * 40) % W) + 0,
      y = SCHOOL_COOP.zone - ((tt * 120 + j * 37) % (SCHOOL_COOP.zone - 70));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 14);
    ctx.stroke();
  }
  for (const o of P.orbs) {
    if (o.got) continue;
    ctx.fillStyle = '#fff6a8';
    ctx.beginPath();
    ctx.arc(o.x, o.y, 7 + Math.sin(tt * 5 + o.x) * 1.5, 0, TAU);
    ctx.fill();
  }
}
