/* Biostorm · Glutmotte (Mini-Boss der Sonnenkorona, LV 8), ab v0.6.15 "Schattenspiel"
   Vorher kannte sie nur ein Muster: Ihre Segel schluckten jeden Schuss, und allein klappte sie nach der Uhr ein
   (man wartete nur). Jetzt kämpft sie in drei Phasen nach ihrer Energie:
   1. Segelflug (über MOTH.st2): pendelt oben, Glutstaub-Fächer, Fühlerschüsse, ab und zu ein Sturzflug zum Licht.
   2. Schuppenregen (bis MOTH.st3): Flügelschläge streuen glühende Schuppen, die taumelnd herabfallen und als
      Glutflecken am Boden brennen. Ein Glutfleck verbrennt Schiffe darin und löscht jeden Schatten an seiner
      Stelle (ein Werfer im Fleck wirft keinen Schatten, ein Fels mit Glut darauf auch nicht).
   3. Verglühen: Sie stürzt ins Licht des Sterns und kommt brennend zurück. Feuerkranz aus Glutkugeln mit einer
      Lücke (zwei Marken zeigen sie vorher), schnelleres Pendeln, kürzer eingeklappt.
   Regel des Sektors: Licht kommt von unten. Die Segel leuchten im Licht und schlucken alle Schüsse; nur im Schatten
   erlischt die Motte und klappt die Flügel ein, dann liegt der Leib frei.
   Koop-Zug "Schattenwurf" (zu zweit, Werte COOP_MINI.moth in js/coop.js): Ein Pilot steht dicht unter ihr und HÄLT
   DAS FEUER (Mündungslicht bricht den Schatten). Sein Schatten wächst auf den Segeln, bis sie einklappt. Seine
   eigenen Schüsse treffen dann nicht (er steht im Schatten), der Partner trifft voll.
   Solo-Ersatz "Felsschatten": Allein zieht sie dem Licht der Triebwerke nach (folgt dem Schiff). Zwei Schildfelsen
   schweben ein; lockt man sie über einen Fels, erlischt sie in seinem Schatten und klappt ein. Unter dem Fels prallen
   die Schüsse am Stein ab, man muss also zur Seite, um den Leib zu treffen. Beim Aufspringen speit sie Glut auf
   diesen Fels (MOTH.rock.scorch), das nächste Mal muss es der andere sein.
   Ohne Zug klappt sie selten nach der Uhr ein (MOTH.lazy) und nimmt dann nur wenig Schaden: sehr zäh.
   An jeder Phasenschwelle wird die Energie festgehalten (Aufbäumen, unverwundbar), so überspringt man keine Phase.
   Alles liegt im Gegner-Datensatz e (läuft so über G.en auch beim Gast): st Phase, ph Zustand, pt Zustandszeit,
   fold Restzeit eingeklappt, foldBy Grund ('duo', 'rock', 'lazy'), shade Schattenaufbau, shP Werfer/Fels,
   sc Schuppen im Fall, gf Glutflecken, kz Feuerkranz in Vorwarnung, hitF Trefferblitz, sw geschluckte Schüsse.
   Die Schildfelsen sind normale Hindernisse in G.ob (k 'rock', th 'sun', hold 'moth', burn = Glut darauf).
   Globale Namen mit moth/MOTH_ (sunMoth* gab es früher in js/sun.js). Anbindung über SEC_EXT (js/sector.js):
   mini, upd, draw, update, below, above, botDanger; Treffer kommen über coopHit (js/coop.js), das Bot-Ziel
   über miniGoal (tools/balance.mjs). */

/* ---------- Werte ---------- */

/**
 * Phasen und Angriffe. Zeiten in Sekunden, Strecken in Logikpixeln (960 × 640).
 * st2/st3: Anteil der Energie, ab dem Phase 2 bzw. 3 beginnt; rage: so lange bäumt sie sich beim Wechsel auf,
 * dive: so lange dauert der Sturz ins Licht zu Beginn von Phase 3. hp: Faktor auf die Energie allein, duoHp zu zweit
 * (statt COOP_HP). ty: Flughöhe. sway: Pendeln zu zweit (Breite, Tempo je Phase), follow: Tempo, mit dem sie allein
 * dem Schiff nachzieht (je Phase). atk: Abstand der Angriffe je Phase (vor dem Feuertempo des Sektors).
 * swallow: geschluckte Schüsse bis zum Glutstaub-Ausbruch, swoopY: Tiefe des Sturzflugs.
 * openK: Faktor auf die Zeit eingeklappt je Phase. lazy: Einklappen nach der Uhr (alter Weg, every s, open s,
 * dmg Schadensfaktor allein; zu zweit COOP_OLD). rock: Felsschatten allein (hold s im Schatten bis zum Einklappen,
 * open s eingeklappt, dmg Schadensfaktor, scorch s Glut auf dem Fels nach dem Aufspringen), Felsen bei x (Anteil der Breite) und Höhe y, Radius r.
 * scale: Schuppenregen (every s, n Schuppen, fall Tempo px/s, dmg Treffer), fleck: Glutflecken (r Radius, life s,
 * dps Schaden je Sekunde). ring: Feuerkranz (every s, warn s Vorlauf, n Kugeln, gap Breite der Lücke in rad, v Tempo).
 */
const MOTH = {
  st2: 0.6,
  st3: 0.25,
  rage: 1.4,
  dive: 2.2,
  hp: 0.72,
  duoHp: 3.6,
  ty: 135,
  sway: { ax: 220, sp: [0, 0.45, 0.6, 0.8] },
  follow: [0, 95, 115, 140],
  atk: [0, 2.6, 2.4, 2.1],
  swallow: 16,
  swoopY: 380,
  openK: [0, 1, 0.9, 0.8],
  lazy: { every: 14, open: 1.2, dmg: 0.2 },
  rock: { hold: 0.7, open: 2.4, dmg: 1, scorch: 5, x: [0.27, 0.73], y: 410, r: 48 },
  scale: { every: 2.3, n: [0, 0, 5, 3], fall: 70, dmg: 16 },
  fleck: { r: 30, life: 5, dps: 26 },
  ring: { every: 3.4, warn: 0.7, n: 20, gap: 0.7, v: 0.72 }
};

/* ---------- Kleine Helfer ---------- */

/** Die lebende Glutmotte (oder null). */
const mothGet = () => (G && G.en ? G.en.find(e => e.k == 'moth' && !e.dead) : null);

/** Energie-Schwelle (absolut) der nächsten Phase, oder 0 in der letzten. */
function mothGate(e) {
  if (e.st == 1) return e.max * MOTH.st2;
  if (e.st == 2) return e.max * MOTH.st3;
  return 0;
}

/** Feuert Pilot p gerade (oder eben noch)? Das Mündungslicht bricht seinen Schatten. */
const mothFiring = p => p.cool > -0.2;

/** Liegt Punkt (x, y) in einem Glutfleck der Motte e? */
const mothInFleck = (e, x, y) => (e.gf || []).some(f => Math.hypot(x - f.x, (y - f.y) * 1.6) < MOTH.fleck.r);

/** Schildfelsen des Kampfs (allein): normale Hindernisse mit hold 'moth'. */
const mothRocks = () => (G.ob || []).filter(o => o.k == 'rock' && o.hold == 'moth' && !o.dead);

/**
 * Fels, in dessen Schatten die Motte e gerade schwebt (oder null). Ein Fels mit Glut darauf (burn) wirft keinen
 * Schatten. Die Schattenform kommt aus sunShadowOf (js/sun.js), damit sie zum gezeichneten Schatten passt.
 */
function mothRockShade(e) {
  for (const o of mothRocks()) {
    if (o.burn > 0) continue;
    const s = sunShadowOf(o);
    if (e.y > s.y0 || e.y < s.y1) continue;
    const f = (s.y0 - e.y) / (s.y0 - s.y1);
    if (Math.abs(e.x - s.x) < s.hw + (s.hw1 - s.hw) * f) return o;
  }
  return null;
}

/** Wechselt in Zustand ph und setzt die Zustandszeit zurück. */
function mothPhase(e, ph) {
  e.ph = ph;
  e.pt = 0;
}

/* ---------- Erzeugen ---------- */

/** Glutmotte erzeugen; allein schweben zwei Schildfelsen ein (Solo-Ersatz Felsschatten). */
function mothSpawn() {
  const duo = G.players.length > 1;
  const e = mkE('moth', { x: W / 2, y: -70, ty: MOTH.ty, t: 0, mini: 1, st: 1, ph: 'fly', pt: 0 });
  Object.assign(e, { sw: 0, fold: 0, foldMax: 0, foldBy: '', shade: 0, shP: -1, atk: 2, n: 0, callT: 10, tip: 0 });
  Object.assign(e, { lazyT: MOTH.lazy.every, sc: [], gf: [], scT: 1, kz: null, kzT: 1.5, hitF: 0 });
  e.hp *= duo ? MOTH.duoHp : MOTH.hp;
  e.max = e.hp;
  G.en.push(e);
  if (!duo)
    MOTH.rock.x.forEach((fx, i) =>
      G.ob.push({ k: 'rock', x: W * fx, y: -70 - i * 50, r: MOTH.rock.r, th: 'sun', sd: (Math.random() * 1000) | 0, hold: 'moth', ty: MOTH.rock.y, burn: 0 })
    );
}

/* ---------- Bewegung und Angriffe (aus sectorUpdEnemy über SEC_EXT.upd) ---------- */

/** Ein Bild der Glutmotte. Gibt immer true zurück (Bewegung ist erledigt). */
function mothUpd(e, dt) {
  const duo = coopDuo();
  e.t += dt;
  e.pt += dt;
  if (e.hitF > 0) e.hitF -= dt;
  mothScales(e, dt);
  mothRing(e, dt);

  // Phase vorbei? Energie auf der Schwelle festhalten, Flügel auf, aufbäumen
  const gate = mothGate(e);
  if (gate && e.hp <= gate && e.ph != 'rage' && e.ph != 'dive') {
    e.hp = gate;
    mothPhase(e, 'rage');
    e.fold = 0;
    e.shade = 0;
    sfx('bossRage');
    addShake(4);
    pfxNet('burst', e.x, e.y, 1.4, '#fff2b0');
  }

  // Schadensfaktor: nur eingeklappt; durch den Koop-Zug voll, im Felsschatten allein voll, nach der Uhr gedämpft
  const C = COOP_MINI.moth;
  if (e.ph != 'fold') e.dmgK = 0;
  else if (e.foldBy == 'duo') e.dmgK = C.dmg;
  else if (e.foldBy == 'rock') e.dmgK = MOTH.rock.dmg;
  else e.dmgK = duo ? COOP_OLD : MOTH.lazy.dmg;

  switch (e.ph) {
    case 'rage':
      // Aufbäumen: zittert auf der Stelle und steigt leicht, die Segel gleißen (mothDraw)
      e.x += Math.sin(e.t * 50) * 1.5;
      e.y += (e.ty - 20 - e.y) * Math.min(1, dt * 2);
      if (e.pt > MOTH.rage) {
        e.st = Math.min(3, e.st + 1);
        if (e.st == 3) {
          // Phase 3 beginnt mit dem Sturz ins Licht (quer durchs Feld nach unten und brennend zurück)
          mothPhase(e, 'dive');
          e.dx = e.x;
          sfx('flutter');
          sfx('warn');
        } else {
          mothPhase(e, 'fly');
          e.scT = 0.5; // der erste Schuppenregen gleich
        }
      }
      return true;
    case 'dive': {
      // Halbe Sinuswelle bis unter den Bildrand; erst eine Warnspur (mothAbove), dann der Sturz
      const k = clamp((e.pt - 0.5) / (MOTH.dive - 0.5), 0, 1);
      e.x = e.dx;
      e.y = e.ty + Math.sin(k * Math.PI) * (H + 80 - e.ty);
      if (k > 0.45 && !e.burnt) {
        e.burnt = 1; // im Licht des Sterns entzündet
        pfxNet('burst', e.x, H - 10, 1.6, '#ff8a3a');
        sfx('flare');
        addShake(4);
      }
      if (k >= 1) {
        mothPhase(e, 'fly');
        e.kzT = 0.6;
      }
      return true;
    }
    case 'fold':
      // Eingeklappt: hängt fast still und zittert; danach Flügel auf mit einem Glutstoß
      e.y += (e.ty - e.y) * Math.min(1, dt * 1.2);
      if ((e.fold -= dt) <= 0) {
        // Im Felsschatten eingeklappt: beim Aufspringen speit sie Glut auf diesen Fels (er wirft eine Weile keinen
        // Schatten), man muss sie also zum anderen Fels locken
        const rock = e.foldBy == 'rock' ? G.ob[e.caster] : null;
        if (rock && rock.hold == 'moth') {
          rock.burn = MOTH.rock.scorch;
          pfxNet('burst', rock.x, rock.y - 6, 0.8, '#ff8a3a');
        }
        mothPhase(e, 'fly');
        e.foldBy = '';
        e.lazyT = MOTH.lazy.every;
        sfx(sfxHas('flutter') ? 'flutter' : 'open');
        sfx('shieldUp');
        if (waveMayFire(e, 7)) mothDust(e, 7);
      }
      return true;
    case 'swoop': {
      // Sturzflug zum Licht und zurück (1,6 s); die Bahn ist eine halbe Sinuswelle
      const k = clamp(e.pt / 1.6, 0, 1);
      e.y = e.ty + Math.sin(k * Math.PI) * (MOTH.swoopY - e.ty);
      if (k >= 1) mothPhase(e, 'fly');
      return true;
    }
  }

  // Flug: zu zweit pendelt sie hin und her, allein zieht sie dem Licht der Triebwerke nach
  if (duo) {
    const sx = W / 2 + MOTH.sway.ax * Math.sin(e.t * MOTH.sway.sp[e.st]);
    e.x += (sx - e.x) * Math.min(1, dt * 1.5);
  } else {
    const p = G.players.find(alive) || G.players[0],
      tx = clamp(p.x + Math.sin(e.t * 1.3) * 24, 90, W - 90),
      v = MOTH.follow[e.st];
    e.x += clamp(tx - e.x, -v * dt, v * dt);
  }
  e.y += (e.ty + 14 * Math.sin(e.t * 1.7) - e.y) * Math.min(1, dt * 1.2);

  // Schatten: zu zweit der Pilot darunter (Koop-Zug), allein ein Schildfels
  if (mothShadow(e, dt, duo)) return true;
  // Alter Weg: selten nach der Uhr einklappen (schwacher Schaden)
  if ((e.lazyT -= dt) <= 0) {
    mothFold(e, MOTH.lazy.open, 'lazy', -1);
    return true;
  }
  // Begleiter: zwei Plasmaquallen (nur Phase 1, später übernehmen Schuppen und Feuerkranz)
  if (e.st == 1 && (e.callT -= dt) <= 0) {
    e.callT = 10;
    for (const s of [-1, 1]) G.en.push(mkE('pjelly', { x: W / 2 + s * 260, y: -20, t: R(0, 3), fireT: 2.5 }));
  }
  if (e.tip > 0) {
    // Fühler glühen vor: danach zwei gezielte Schüsse von den Spitzen
    if ((e.tip -= dt) <= 0) for (const s of [-1, 1]) aim({ x: e.x + s * 22, y: e.y - 40 }, 0);
    return true;
  }
  if ((e.atk -= dt) > 0) return true;
  e.atk = MOTH.atk[e.st] / Math.min(1.6, bal().fire) + 0.6;
  e.n++;
  if (e.n % 4 == 0 && e.st < 3) {
    mothPhase(e, 'swoop');
    sfx(sfxHas('flutter') ? 'flutter' : 'charge');
  } else if (e.n % 2) {
    if (waveMayFire(e, 7)) mothDust(e, 7);
  } else {
    e.tip = 0.55;
    sfx('charge');
  }
  return true;
}

/**
 * Schattenaufbau im Flug. Zu zweit: ein Pilot dicht unter ihr, der nicht feuert und nicht in einem Glutfleck steht.
 * Allein: die Motte schwebt im Schatten eines Schildfelsens. Kurzes Verlassen verzeiht sie (Aufbau sinkt langsam).
 * Gibt true zurück, wenn sie gerade eingeklappt ist.
 */
function mothShadow(e, dt, duo) {
  const C = COOP_MINI.moth,
    k = MOTH.openK[e.st];
  if (duo) {
    const p = G.players.find(q => alive(q) && Math.abs(q.x - e.x) < C.reachX && q.y > e.y && q.y - e.y < C.reachY && !mothFiring(q) && !mothInFleck(e, q.x, q.y));
    e.shade = p ? e.shade + dt : Math.max(0, e.shade - dt * 0.7);
    if (p) e.shP = p.i;
    if (e.shade < C.hold) return false;
    mothFold(e, C.open * k, 'duo', e.shP);
    coopMark(e);
    return true;
  }
  const o = mothRockShade(e);
  e.shade = o ? e.shade + dt : Math.max(0, e.shade - dt * 0.7);
  if (o) e.shP = G.ob.indexOf(o);
  if (e.shade < MOTH.rock.hold) return false;
  mothFold(e, MOTH.rock.open * k, 'rock', e.shP);
  return true;
}

/** Flügel einklappen für t Sekunden. by = Grund ('duo', 'rock', 'lazy'), caster = Pilot im Schatten bzw. Fels. */
function mothFold(e, t, by, caster) {
  mothPhase(e, 'fold');
  e.fold = t;
  e.foldMax = t;
  e.foldBy = by;
  e.caster = caster;
  e.shade = 0;
  e.sw = 0;
  e.tip = 0;
  sfx(sfxHas('flutter') ? 'flutter' : 'open');
  if (by != 'lazy') sfx('shieldDown'); // hörbar: jetzt ist sie offen
  pfxNet('burst', e.x, e.y, 0.9, by == 'lazy' ? '#ffd25a' : '#fff2b0');
}

/** Glutstaub: Fächer aus n langsamen Glutkugeln aus den Flügeln nach unten. */
function mothDust(e, n) {
  for (let j = 0; j < n; j++) eShot(e.x + (j - (n - 1) / 2) * 12, e.y + 16, Math.PI / 2 + (j - (n - 1) / 2) * 0.16, ebs() * 0.7);
}

/**
 * Schuppenregen (ab Phase 2): Flügelschläge streuen Schuppen, die taumelnd fallen und an ihrer Zielhöhe als
 * Glutfleck liegen bleiben. Ein Teil zielt auf die Piloten bzw. (allein) auf die Schildfelsen. Schuppen im Fall
 * treffen Schiffe; Glutflecken brennen je Sekunde; Glut auf einem Fels löscht dessen Schatten.
 */
function mothScales(e, dt) {
  const S = MOTH.scale,
    F = MOTH.fleck;
  // Neue Schuppen nur im Flug
  if (S.n[e.st] && e.ph == 'fly' && (e.scT -= dt) <= 0) {
    e.scT = S.every;
    const tg = [...G.players.filter(alive), ...mothRocks()];
    for (let i = 0; i < S.n[e.st]; i++) {
      const tgt = i < 2 && tg.length ? pick(tg) : null,
        tx = tgt ? tgt.x + R(-30, 30) : R(90, W - 90),
        ty = tgt ? (tgt.hold ? tgt.y : clamp(tgt.y + R(-30, 20), 260, H - 50)) : R(280, H - 60);
      e.sc.push({ x: e.x + R(-40, 40), y: e.y + 10, x0: e.x + (tx - e.x) * 0.15, tx, ty, t: R(0, 3) });
    }
    sfx(sfxHas('flutter') ? 'flutter' : 'open');
  }
  for (const s of e.sc) {
    // Taumeln: seitlich zum Ziel hin, mit Schaukeln
    s.t += dt;
    s.y += S.fall * dt * (1 + s.t * 0.25);
    s.x += (s.tx - s.x) * Math.min(1, dt * 0.9) + Math.sin(s.t * 4) * 30 * dt;
    if (s.y >= s.ty) {
      s.dead = 1;
      const rock = mothRocks().find(o => Math.hypot(s.x - o.x, s.y - o.y) < o.r + 6);
      if (rock) rock.burn = F.life; // Glut auf dem Fels: kein Schatten
      else if (e.gf.length < 10) e.gf.push({ x: s.x, y: s.y, t: 0 });
      pfxNet('sparks', s.x, s.y, 6, '#ffb040', -Math.PI / 2, 1.2, 40, 120, 0.5);
      sfx('sizzle');
      continue;
    }
    for (const p of G.players)
      if (alive(p) && Math.hypot(p.x - s.x, p.y - s.y) < 14) {
        hurt(p, S.dmg);
        s.dead = 1;
      }
  }
  e.sc = e.sc.filter(s => !s.dead);
  // Glutflecken brennen aus; wer darin steht, nimmt Schaden
  for (const f of e.gf) f.t += dt;
  e.gf = e.gf.filter(f => f.t < F.life);
  for (const p of G.players) if (alive(p) && mothInFleck(e, p.x, p.y)) hurt(p, F.dps * dt, 1);
  for (const o of mothRocks()) if (o.burn > 0) o.burn = Math.max(0, o.burn - dt);
}

/**
 * Feuerkranz (Phase 3): Vorwarnung mit zwei Marken an den Rändern der Lücke, dann ein Ring aus Glutkugeln mit
 * dieser Lücke. Die Lücke zeigt grob zu einem Piloten hin, aber nie genau (man muss hineinfliegen).
 */
function mothRing(e, dt) {
  const K = MOTH.ring;
  if (e.st < 3 || e.ph == 'dive' || e.ph == 'rage') return;
  if (e.kz) {
    if ((e.kz.t += dt) >= K.warn) {
      const n = K.n;
      for (let j = 0; j < n; j++) {
        const a = e.kz.a + K.gap / 2 + (j / n) * (TAU - K.gap) + (TAU - K.gap) / n / 2;
        eShot(e.x, e.y, a, ebs() * K.v);
      }
      e.kz = null;
      sfx('magma');
    }
    return;
  }
  // Wie Boss-Muster über der Obergrenze der Wellen-Kugeln, aber nicht in ein volles Feld hinein
  if ((e.kzT -= dt) > 0 || e.ph == 'fold' || G.eb.length > waveShotCap()) return;
  e.kzT = K.every;
  const p = target(e.x, e.y);
  e.kz = { t: 0, a: Math.atan2(p.y - e.y, p.x - e.x) + R(-0.5, 0.5) };
  sfx('charge');
}

/* ---------- Treffer (aus coopHit, js/coop.js) ---------- */

/**
 * Schuss bl gegen die Glutmotte. true = Schuss verbraucht. Offen (Flügel ausgebreitet) schlucken die Segel alles;
 * jeder 16. geschluckte Schuss löst einen Glutstaub-Fächer aus. Eingeklappt zählt der Treffer (Faktor e.dmgK);
 * der Schattenwerfer selbst trifft nicht (er steht im Schatten). Aufbäumen und Sturz: unverwundbar.
 */
function mothHit(e, bl) {
  if (e.ph == 'rage' || e.ph == 'dive') {
    clink(bl);
    return true;
  }
  if (e.ph != 'fold') {
    mothSwallow(e, bl);
    if (++e.sw >= MOTH.swallow) {
      e.sw = 0;
      if (waveMayFire(e, 9)) mothDust(e, 9);
    }
    return true;
  }
  if (e.foldBy == 'duo' && coopShooter(bl) == e.caster) {
    clink(bl);
    return true;
  }
  // Richtiger Treffer: Leib zuckt hell auf, Funken, heller Ton (nur bei vollem Schaden, sonst nur das normale Blinken)
  if (e.foldBy != 'lazy') {
    e.hitF = 0.12;
    pfxNet('sparks', bl.x, bl.y, 6, '#fff2b0', Math.PI / 2, 1, 60, 160, 0.35);
    if (((e.t * 8) | 0) % 2) sfx('glow');
  }
  return false;
}

/** Segel schlucken einen Schuss: kleiner Glutpuff an der Einschlagstelle. */
function mothSwallow(e, bl) {
  pfxNet('burst', bl.x, bl.y, 0.25, '#ffd25a');
  e.flash = 0.03;
}

/* ---------- Pro Bild für den ganzen Sektor (SEC_EXT.update) ---------- */

/** Schildfelsen des Kampfs halten ihre Höhe, solange die Motte lebt; danach treiben sie mit dem Bild davon. */
function mothUpdate(dt) {
  const on = !!mothGet();
  for (const o of G.ob) {
    if (o.hold != 'moth') continue;
    if (!on) {
      o.hold = 0;
      continue;
    }
    o.y -= G.sv * dt; // das Scrollen aus updObstacles wieder aufheben
    o.y += (o.ty - o.y) * Math.min(1, dt * 0.9);
  }
}

/* ---------- Zeichnen ---------- */

/**
 * Glutmotte zeichnen. Offen: Segel glühen mit jedem geschluckten Schuss heller; wächst ein Schatten auf ihnen, wird
 * das Leuchten dunkler. Eingeklappt: glühender, zitternder Leib. Phase 3: brennende Flügelränder.
 */
function mothDraw(e) {
  const x = lx(e.x),
    y = lx(e.y),
    fl = e.flash > 0;
  const k = e.ph == 'fly' ? clamp(e.shade / mothHold(e), 0, 1) : 0;
  if (e.st == 3 || e.burnt) mothFlames(e, x, y);
  if (e.ph == 'fold') {
    // Eingeklappt: der Leib ist die Schwachstelle (weiß glühend, bei vollem Schaden mit Treffer-Aufzucken)
    const full = e.foldBy != 'lazy',
      hit = e.hitF > 0;
    gxGlow(x, y, hit ? 34 : 24, hit ? '#ffffff' : '#fff2b0', (full ? 0.6 : 0.35) + 0.2 * Math.sin(tt * 10));
    const shake = Math.sin(tt * 40) * 0.6;
    spr(nestSpr('en_mothFold'), e.x + shake * 2, e.y, { sh: 8, fl: fl || hit });
    return true;
  }
  const flap = e.ph == 'rage' ? Math.sin(e.t * 30) * 0.08 : Math.sin(e.t * 9) * 0.04;
  // Segel leuchten im Licht von unten, ein wachsender Schatten dimmt sie
  gxGlow(x, y, 40, e.ph == 'rage' ? '#ffffff' : '#ffb040', (0.2 + e.sw * 0.03) * (1 - k * 0.8) + (e.ph == 'rage' ? 0.5 : 0));
  gxGroup({ x, y, px: x, py: y, scale: 1 + flap });
  spr(nestSpr('en_moth'), e.x, e.y, { sh: e.ph == 'dive' ? 0 : 8, fl, tint: k > 0 ? mothDim(k) : undefined });
  gxEndGroup();
  glareFx(e, x, y); // aufsteigende Funken über den Flügeln (js/glareart.js)
  // Fühlerspitzen: glimmen, vor dem Schuss hell
  for (const s of [-1, 1]) {
    const tx = x + s * 11,
      ty = y - 20;
    gxGlow(tx, ty, e.tip > 0 ? 9 : 5, e.tip > 0 ? '#ffffff' : '#ffc040', e.tip > 0 ? 0.9 : 0.5);
    gxRect(snap(tx) - 0.5, snap(ty) - 0.5, 1.5, 1.5, e.tip > 0 && ((tt * 16) | 0) % 2 ? '#ffffff' : '#ffe07a');
  }
  return true;
}

/** Farbe, mit der die Segel im wachsenden Schatten eingefärbt werden: von Weiß (k = 0) zu tiefem Glutbraun (k = 1). */
function mothDim(k) {
  const c = (a, b) => Math.round(a + (b - a) * k * 0.85).toString(16).padStart(2, '0');
  return '#' + c(255, 58) + c(255, 28) + c(255, 16);
}

/** So lange muss der Schatten (Pilot bzw. Fels) halten, bis sie einklappt. */
const mothHold = e => (coopDuo() ? COOP_MINI.moth.hold : MOTH.rock.hold);

/** Brennende Flügelränder (Phase 3): flackernde Glutpunkte, auch bei "Klassisch" als feste Pixel sichtbar. */
function mothFlames(e, x, y) {
  const fold = e.ph == 'fold',
    span = fold ? 12 : 40;
  gxGlow(x, y, fold ? 30 : 56, '#ff5a10', 0.35 + 0.1 * Math.sin(tt * 13));
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1,
      j = i >> 1,
      fx = x + s * (span * 0.4 + j * span * 0.14) + Math.sin(tt * 11 + i) * 1.5,
      fy = y - 10 + j * 4 - (((tt * 20 + i * 3) | 0) % 4);
    gxRect(snap(fx), snap(fy), 1, 2, i % 3 ? '#ff8a3a' : '#fff2b0', 0.9);
    gxGlow(fx, fy, 5, '#ff7a20', 0.5);
  }
}

/**
 * Unter den Gegnern: Glutflecken am Boden (glühende Ellipsen mit pulsierendem Rand), Glut auf den Schildfelsen.
 * Die Schatten der Felsen zeichnet js/sun.js (sunRocks erfasst auch die Kampffelsen).
 */
function mothBelow() {
  const e = mothGet();
  if (!e) return;
  for (const f of e.gf) {
    const x = lx(f.x),
      y = lx(f.y),
      r = lx(MOTH.fleck.r),
      a = Math.min(1, (MOTH.fleck.life - f.t) / 0.8) * Math.min(1, f.t * 4);
    gxGlow(x, y, r * 1.6, '#ff6a1a', 0.45 * a);
    gxRing(x, y, r, r / 1.6, '#ffd25a', 0.7 * a);
    gxRing(x, y, r * 0.6, r / 2.6, '#ff8a3a', 0.6 * a);
    gxRect(snap(x) - 1, snap(y) - 1, 2, 2, '#fff2b0', a);
  }
}

/**
 * Über allem: Schuppen im Fall, Feuerkranz-Marken, Warnspur des Sturzes, Schattenaufbau (Schattenkeil vom Piloten
 * zu den Segeln bzw. vom Fels), Lichtfaden zum Werfer, Glut auf den Felsen, Schwachstellenpunkt im eingeklappten Leib.
 */
function mothAbove() {
  for (const o of mothRocks())
    if (o.burn > 0) {
      // Glut auf dem Fels: flackert, solange sie den Schatten löscht
      const a = Math.min(1, o.burn) * (0.6 + 0.3 * Math.sin(tt * 12));
      gxGlow(lx(o.x), lx(o.y) - 4, lx(o.r), '#ff6a1a', a * 0.6);
      for (let i = 0; i < 5; i++) gxRect(snap(lx(o.x) + (i - 2) * 6), snap(lx(o.y) - 8 + (i % 2) * 4), 2, 2, '#ffd25a', a);
    }
  const e = mothGet();
  if (!e) return;
  const x = lx(e.x),
    y = lx(e.y);
  // Schuppen: kleine glühende Rauten, die sich drehen (gekippt = schmal)
  for (const s of e.sc) {
    const sx = lx(s.x),
      sy = lx(s.y),
      w = Math.abs(Math.cos(s.t * 5)) * 2 + 1;
    gxGlow(sx, sy, 7, '#ffb040', 0.6);
    gxRect(snap(sx - w / 2), snap(sy) - 2, w, 4, '#fff2b0');
    gxRect(snap(sx) - 1, snap(sy) - 1, 2, 2, '#ffd25a');
  }
  // Feuerkranz in Vorwarnung: zwei blinkende Marken an den Rändern der Lücke, dazu ein dünner Glutring
  if (e.kz) {
    const on = ((tt * 12) | 0) % 2,
      R0 = 22 + e.kz.t * 30;
    gxRing(x, y, R0, R0, '#ff8a3a', 0.35);
    for (const s of [-1, 1]) {
      const a = e.kz.a + (s * MOTH.ring.gap) / 2;
      for (let j = 1; j <= 4; j++) gxRect(snap(x + Math.cos(a) * (R0 + j * 7)) - 1, snap(y + Math.sin(a) * (R0 + j * 7)) - 1, 2, 2, on ? '#ffffff' : '#ffd25a', 0.9);
    }
  }
  // Warnspur vor einem Sturz (Sturzflug und Sturz ins Licht): Lichtsäule unter ihr
  const warn = (e.ph == 'swoop' && e.pt < 0.4) || (e.ph == 'dive' && e.pt < 0.6);
  if (warn && ((tt * 12) | 0) % 2) for (let yy = y + 20; yy < LH; yy += 8) gxRect(x - 12, yy, 24, 1, '#ffd25a', 0.45);
  if (e.ph == 'fold') {
    // Schwachstelle: fester weißer Punkt im Leib (auch bei "Klassisch"), bei vollem Schaden mit Ring
    const full = e.foldBy != 'lazy';
    coopSpot(x, y + 2, full ? 2.5 : 1.5, '#ffffff', full ? 0.8 + 0.2 * Math.sin(tt * 8) : 0.4);
    if (full) {
      // Restzeit als schrumpfender Ring (ohne Schrift)
      const r = 14 * clamp(e.fold / (e.foldMax || 1), 0, 1);
      if (r > 1) gxRing(x, y + 2, r, r, '#fff2b0', 0.6);
    }
    if (e.foldBy == 'duo') {
      // Lichtfaden vom Werfer zum Leib: er hält den Schatten
      const p = G.players[e.caster];
      if (p && alive(p)) coopLine(lx(p.x), lx(p.y) - 6, x, y + 10, 1, '#5a2410', 0.7);
    }
    return;
  }
  if (e.ph != 'fly') return;
  const k = clamp(e.shade / mothHold(e), 0, 1);
  if (coopDuo()) {
    // Lichtsäule unter ihr: Glutpunkte markieren, wie tief die Schattenzone reicht
    const C = COOP_MINI.moth,
      yy = y + lx(C.reachY);
    for (let j = -2; j <= 2; j++) gxRect(snap(x + j * lx(C.reachX / 2)) - 1, snap(yy) - 1, 2, 2, '#ffd25a', 0.45 + 0.2 * Math.sin(tt * 4 + j));
    const p = G.players[e.shP];
    if (k > 0 && p && alive(p)) mothWedge(lx(p.x), lx(p.y) - 8, x, y + 6, k);
  } else if (k > 0) {
    const o = G.ob[e.shP];
    if (o && o.k == 'rock') mothWedge(lx(o.x), lx(o.y) - lx(o.r) * 0.4, x, y + 6, k);
  }
  if (k > 0) {
    // Schatten auf den Segeln: dunkle Silhouette wächst, dazu ein Kranz aus acht Punkten um den Leib, der sich
    // mit dem Schattenaufbau füllt (Zeitanzeige ohne Schrift, feste Pixel auch bei "Klassisch")
    gxCircle(x, y + 2, 4 + k * 10, '#1a0603', 0.35 + k * 0.45);
    const lit = Math.floor(k * 8 + 0.001);
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * TAU,
        on = i < lit;
      gxRect(snap(x + Math.cos(a) * 20) - 1, snap(y + 2 + Math.sin(a) * 14) - 1, 2, 2, on ? '#fff2b0' : '#5a2410', on ? 1 : 0.7);
    }
  }
}

/** Schattenkeil von unten (x0, y0) zu den Segeln (x1, y1), Stärke k (0 bis 1). Feste Streifen, auch bei "Klassisch". */
function mothWedge(x0, y0, x1, y1, k) {
  const n = Math.max(1, Math.floor((y0 - y1) / 3));
  for (let i = 0; i < n; i++) {
    const f = i / n,
      yy = y0 - (y0 - y1) * f,
      xx = x0 + (x1 - x0) * f,
      w = 8 + f * 32;
    gxRect(snap(xx - w / 2), snap(yy), w, 2, '#050100', (0.5 + 0.35 * f) * k);
    // Lichtrand: außen leuchtet der Stern weiter (so liest sich der Keil auch auf dunklem Boden)
    if (i % 2 == 0) for (const s of [-1, 1]) gxRect(snap(xx + (s * w) / 2 - (s > 0 ? 1 : 0)), snap(yy), 1, 2, '#ffd25a', 0.55 * k);
  }
}

/* ---------- Balance-Bot (Ziel über miniGoal in tools/balance.mjs, damit BAL_NOCOOP=1 es abschaltet) ---------- */

/**
 * Ziel des Bots im Glutmotten-Kampf (oder null). Zu zweit: Pilot 1 wirft den Schatten (dicht unter ihr, Feuer hält
 * tools/balance.mjs über miniFire an), Pilot 2 steht seitlich versetzt und trifft. Allein: unter einen Fels ohne Glut
 * locken, bis sie einklappt, dann seitlich neben den Felsschatten und feuern.
 */
function mothBotGoal(e, p) {
  if (!e || e.y < 0) return null;
  const low = H - 110;
  if (coopDuo()) {
    if (p.i == 0) return e.ph == 'fly' ? [e.x, e.y + COOP_MINI.moth.reachY - 50] : [e.x - 80, low];
    return [e.x + 40, low];
  }
  if (e.ph == 'fold') {
    // Neben den Fels, damit die Schüsse nicht am Stein abprallen, aber noch unter den Leib (Trefferradius ~44)
    let x = e.x;
    const o = mothRocks().find(r => Math.abs(r.x - x) < r.r + 10);
    if (o) x = o.x + (e.x >= o.x ? 1 : -1) * (o.r + 10);
    return [x, low];
  }
  if (e.ph != 'fly') return null;
  const rocks = mothRocks().filter(o => !(o.burn > 0));
  if (!rocks.length) return null;
  rocks.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
  return [rocks[0].x, rocks[0].y + rocks[0].r + 60];
}

/** Gefahr an (x, y) für den Bot: Sturz/Sturzflug, Schuppen, Glutflecken. */
function mothBotDanger(x, y) {
  const e = mothGet();
  if (!e) return 0;
  let d = 0;
  if ((e.ph == 'swoop' || e.ph == 'dive' || (e.ph == 'fly' && e.n % 4 == 3)) && Math.abs(x - e.x) < 70 && y < (e.ph == 'dive' ? H : MOTH.swoopY + 60)) d += 2e5;
  for (const s of e.sc) if (Math.abs(x - s.x) < 26 && y > s.y - 10 && y - s.y < 90) d += 6e4;
  if (mothInFleck(e, x, y)) d += 1e5;
  return d;
}

/* ---------- Anbindung an js/sector.js ---------- */

SEC_EXT.push({
  /** Mini-Boss der Sonnenkorona erzeugen. */
  mini: th => th == 'sun' && (mothSpawn(), true),
  upd: (e, dt) => (e.k == 'moth' ? mothUpd(e, dt) : false),
  draw: e => (e.k == 'moth' ? mothDraw(e) : false),
  update: mothUpdate,
  below: mothBelow,
  above: mothAbove,
  botDanger: mothBotDanger
});
