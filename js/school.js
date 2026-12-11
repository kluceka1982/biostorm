/* Biostorm · Flugschule: kurze spielbare Einführung (Fliegen, Schießen, Pulsbombe, Ladeschuss, Resonanz, zu zweit das Energieband).
   Läuft als eigener Modus im ersten Sektor ohne Wellen (G.mode 'school', G.phase 'school'). Die Piloten sind
   unverwundbar, jede Station wartet, bis ihre Aufgabe erfüllt ist. Texte nennen die aktuell belegten Tasten. */

/**
 * Die Stationen der Reihe nach: t Titel, d Aufgabe (Funktion, damit die Tastennamen aktuell sind),
 * start() baut die Station auf, done() meldet erfüllt. coop = nur zu zweit.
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
  }
];
/** Sekunden zwischen zwei Stationen (Lob und Atempause) und Abschluss-Anzeige. */
const SCHOOL_PAUSE = 1.6,
  SCHOOL_END = 3.5;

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

/** Flugschule starten (n Piloten): erster Sektor, keine Wellen, unverwundbar. */
function startSchool(n) {
  newGame(n, 'school');
  G.phase = 'school';
  G.god = 1;
  G.banner = 0;
  G.sc = { i: -1, wait: 0.5, end: 0 }; // Station, Pause davor, Abschluss-Zeit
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
/** Stationen, die zu dieser Pilotenzahl passen. */
const schoolSteps = () => SCHOOL.filter(s => !s.coop || G.n > 1);

/** Ein Bild der Flugschule (aus update(), js/main.js). Gibt true zurück, wenn sie beendet ist. */
function updSchool(dt) {
  const S = G.sc,
    steps = schoolSteps();
  WK = 1;
  if (S.end) {
    if ((S.end -= dt) <= 0) {
      META.tut = 1;
      metaSave();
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
        badgeGet('school');
        sfx('victory');
        return false;
      }
      G.en = [];
      G.eb = [];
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
    txt('AUSBILDUNG ABGESCHLOSSEN', W / 2, H / 2 - 10, 24, '#c6ff5e');
    txt('Viel Glück da draußen, Pilot.', W / 2, H / 2 + 24, 16, '#e8f1f4', undefined, 600);
    return;
  }
  const st = steps[Math.max(0, S.i)];
  if (S.i < 0) return;
  // Kopfzeile: Station n/m und Aufgabe
  const g = ctx.createLinearGradient(0, 0, 0, 120);
  g.addColorStop(0, '#05070bdd');
  g.addColorStop(1, '#05070b00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 120);
  txt('FLUGSCHULE ' + (S.i + 1) + '/' + steps.length + ' · ' + tr(st.t).toUpperCase(), W / 2, 34, 12, '#c6ff5e');
  wrap(st.d(), W / 2 - 300, 62, 600, 20, 16, '#e8f1f4');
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
