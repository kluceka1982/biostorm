// Biostorm · Balance-Messung: Ein Bot spielt das Spiel headless (ohne Zeichnen) und misst Zeiten und Wirtschaft.
//
// Aufruf (braucht Node.js und Playwright mit Chromium, wie tools/export.mjs):
//   node tools/balance.mjs                    ganzer Lauf solo, 4 Wiederholungen
//   node tools/balance.mjs run --coop         ganzer Lauf zu zweit
//   node tools/balance.mjs boss 2             nur der Boss von Sektor 2 (Index in LV: 0 Brutnest, 1 Tiefenschlund,
//                                             2 Kerberos, 3 Kern, 4 Frostschweif, 5 Schiffsfriedhof,
//                                             6 Glutschmiede, 7 Singularität, 8 Sonnenkorona, 9 Echogrotte,
//                                             10 Vorläufergruft), solo und koop
//   node tools/balance.mjs mini 2             nur der Mini-Boss von Sektor 2, solo und koop
//   node tools/balance.mjs waves 10 [--coop]  nur die Wellen von Sektor 10 (ohne Mini-Boss und Boss, Leben unbegrenzt):
//                                             zählt Tode und Schaden je Ursache (Funktion und Zeile, die hurt aufruft)
//   node tools/balance.mjs rush [--coop]      Bossjagd: sechs zufällige Bosse am Stück mit Startkasse (rushRoute)
//   node tools/balance.mjs bonus [id]         Bonus-Etappen (Minispiele) mit menschenähnlichem Bot, solo und zu zweit
//                                             (eigene Datei tools/bonusbot.mjs, ab v0.6.28)
// Jeder Lauf meldet außerdem, wie oft und wann jeder Auftrag (TASKS, js/meta.js) erfüllt worden wäre.
// Optionen: --runs 6 (Wiederholungen), --skill good|avg|weak (Reaktionszeit des Bots),
//           --loadout 4,1,0 (Kanonenstufe, Flankenwerfer, Suchsporen für boss/mini; sonst je Sektor üblich)
//           --route 0,4,5,3 (Weg über die Sternenkarte, Indizes in LV; ohne: jede Wahl zufällig)
//           --sectors 1 (ganzer Lauf: nach so vielen Sektoren aufhören, z. B. nur das Brutnest messen)
//           --hard (zu zweit auf Koop Hart statt Koop Normal, js/diff.js; allein gilt immer Solo)
// Umgebung: BAL_NOCOOP=1 lässt den Bot die Koop-Züge der Mini-Bosse (js/coop.js) und der Endbosse (z. B. js/cryo.js, js/helio.js) auslassen (nur alter Weg),
//           BAL_NORESO=1 lässt den Bot die Resonanz (js/reso.js) nie zünden,
//           BAL_NOROLL=1 lässt den Bot die Ausweichrolle nie nutzen, BAL_DRIFT=0|1|2 stellt die Trägheit (Aus/Leicht/Stark),
//           BAL_NOPACE=1 schaltet das wechselnde Scroll-Tempo der Sektoren ab (alles js/flight.js),
//           BAL_NOPICK=1 lässt den Bot jede Kapsel sofort nehmen, statt auf die passende Art zu warten (js/pickups.js),
//           BAL_LOG=1 schreibt die Spielkonsole mit.
//
// So funktioniert es: requestAnimationFrame wird vor dem Laden abgeschaltet, damit frame() nie läuft.
// Danach ruft der Bot update(1/60) in einer Schleife im Browser auf und setzt die Eingaben IN[i] selbst.
// Eine Spielminute dauert so nur Bruchteile einer Sekunde.
//
// Was die Zahlen taugen: Der Bot sieht jede Kugel voraus und wird daher fast nie getroffen. Treffer und Tode
// sind also kein Maß für Menschen. Zeiten (Wellen, Mini-Boss, Boss), Kanonenstufen und Kasse dagegen schon.
// Faustregel: Ein Mensch braucht für einen Boss etwa 1,5- bis 2-mal so lange wie der Bot ("avg").
import { chromium } from 'playwright';
import path from 'path';
import url from 'url';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');

/* ---------- Befehlszeile lesen ---------- */

const args = process.argv.slice(2);
// Bonus-Etappen misst ein eigener Bot (tools/bonusbot.mjs), danach ist hier Schluss
if (args[0] == 'bonus') {
  await import('./bonusbot.mjs');
  process.exit(0);
}
/** Wert einer Option wie --runs 6 (oder def, wenn sie fehlt). */
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : def;
};
const mode = ['run', 'boss', 'mini', 'waves', 'rush'].includes(args[0]) ? args[0] : 'run';
const level = mode == 'run' || mode == 'rush' ? -1 : +(args[1] || 0);
const runs = +opt('runs', 4);
const skill = opt('skill', 'avg');
const loadout = opt('loadout', '') ? opt('loadout').split(',').map(Number) : null;
const route = opt('route', '') ? opt('route').split(',').map(Number) : null;
// Ganzer Lauf, Wellen und Bossjagd: solo oder --coop; Boss und Mini-Boss: immer beides zum Vergleich
const crews = mode == 'run' || mode == 'rush' || mode == 'waves' ? [args.includes('--coop') ? 2 : 1] : [1, 2];

/* ---------- Der Bot (läuft im Browser) ---------- */

/**
 * Spielt einen Lauf (oder nur einen Boss/Mini-Boss) und gibt die Messwerte je Sektor zurück.
 * Läuft komplett per page.evaluate im Browser, deshalb nur Spiel-Globale und keine Node-Variablen darin.
 * cfg: n Piloten, skill, mode, level, loadout.
 */
function playInBrowser(cfg) {
  const dt = 1 / 60;
  // Ton aus: Klänge würden headless nur Zeit kosten
  window.sfx = () => {};
  window.setSong = () => {};

  // Bot-Stärke: wie oft er neu entscheidet (s), wie weit er Kugeln vorausberechnet (s), Zufall in der Bewertung
  const SKILL = {
    good: { react: 0.05, look: 0.45, noise: 0 },
    avg: { react: 0.15, look: 0.3, noise: 0.3 },
    weak: { react: 0.25, look: 0.22, noise: 0.6 }
  }[cfg.skill] || { react: 0.15, look: 0.3, noise: 0.3 };
  // Übliche Ausrüstung je Sektor für Boss/Mini-Boss allein: [Kanone, Flanke, Suchsporen] (aus ganzen Bot-Läufen)
  const LOADOUT = [[2, 0, 0], [3, 0, 0], [4, 1, 0], [5, 1, 1]];

  // BAL_NOCOOP=1: auch der Leviathan (js/levi.js) wird nur auf dem alten Weg gespielt, ohne Würgegriff
  if (cfg.nocoop) window.LEVI_BOT_OLD = 1;
  // … und Bastion-7 (js/bastion.js) nur durch die Lücke im Schildring, ohne Kurzschluss
  if (cfg.nocoop) window.BAST_BOT_OLD = 1;
  // Für Sektor- und Bossdateien, die ihre Bot-Haken selbst mitbringen (z. B. Mutterkern in js/mcore.js)
  window.BAL_NOCOOP = !!cfg.nocoop;
  window.BAL_NOPACE = !!cfg.nopace;
  // Zähler für das Fluggefühl (js/flight.js): Rollen, Streifschüsse und ganze Credit-Ketten des Laufs
  const flight = { roll: 0, graze: 0, coinRow: 0 };
  window.sfx = k => k in flight && flight[k]++;
  // Schwierigkeitsstufe (js/diff.js): --hard spielt zu zweit Koop Hart, sonst wählt diffPick nach Pilotenzahl
  window.BAL_DIFF = cfg.n > 1 && cfg.hard ? 'hard' : '';
  if (cfg.mode == 'rush') startRush(cfg.n);
  else newGame(cfg.n, '', cfg.mode == 'run');
  if (cfg.mode == 'boss' || cfg.mode == 'mini' || cfg.mode == 'waves') {
    setSector(cfg.level); // Ebene und Weg passend zum Sektor (js/starmap.js)
    startLevel();
    const lo = cfg.loadout || LOADOUT[LV[cfg.level].layer]; // Ausrüstung nach Ebene, nicht nach Sektor
    G.players.forEach(p => {
      p.power = lo[0];
      p.side = lo[1];
      p.homing = lo[2];
    });
    if (cfg.mode == 'boss') {
      // Wellen überspringen: Skript zu Ende, gleich kommt die Bosswarnung
      G.wi = G.script.length;
      G.wt = G.len + 1;
    } else if (cfg.mode == 'waves') {
      // Nur die Wellen: Mini-Boss aus dem Skript nehmen, alles andere (Ereignisse, Bauplan) läuft wie im Spiel
      G.script = G.script.filter(w => w.k != 'mini');
    } else {
      // Kurz vor den Mini-Boss springen
      G.wi = G.script.findIndex(w => w.k == 'mini');
      G.wt = G.script[G.wi].t - 0.01;
      // Bauplan (js/terrain.js) wie beim Dev-Sprung überspringen: sonst kämen alle Bauteile vor dem Mini-Boss
      // (Slalom, Spaltwand, Pressen …) gleichzeitig ins Bild und verfälschten die Zeit
      const plan = BAU[secIdx()] || BAU[curSec().lend] || [];
      while (G.bi < plan.length && plan[G.bi].t <= G.wt) G.bi++;
    }
  }
  const miniIndex = G.script ? G.script.findIndex(w => w.k == 'mini') : -1;

  /* --- Aufträge: alle Aufträge des Modus im Schatten mitzählen (ohne Belohnung), um ihre Erfüllungsquote zu sehen.
         Ziele über taskDef (Bossjagd mit eigenen Werten), Haken-Namen über taskHook (js/meta.js). --- */
  const taskDone = {}; // id -> Spielzeit in s, wann der Auftrag erfüllt gewesen wäre
  const shadow = {}; // id -> Fortschritt am Ende (auch wenn nicht erfüllt)
  const taskIds = Object.keys(TASKS).filter(id => taskOk(id, G.mode));
  const taskOrig = taskProgress;
  let clock = 0;
  window.taskProgress = (hook, v) => {
    for (const id of taskIds) {
      if (taskHook(id) != hook) continue;
      const T = taskDef(id);
      shadow[id] = T.max ? Math.max(shadow[id] || 0, v) : (shadow[id] || 0) + v;
      if (taskDone[id] == null && shadow[id] >= T.goal) taskDone[id] = Math.round(clock);
    }
    taskOrig(hook, v); // die drei echten Aufträge des Laufs zahlen wie im Spiel
  };

  /* --- Messwerte je Sektor --- */
  const sectors = [];
  let cur = null;
  const newSector = () => {
    cur = { name: PAL.name, wave: 0, mini: 0, boss: 0, hits: 0, deaths: 0, pickupCr: 0, powerCaps: 0, ebSum: 0, ebN: 0 };
    sectors.push(cur);
  };
  newSector();
  // Bossjagd beginnt beim Händler: der erste Sektor wird erst beim Verlassen des Händlers angelegt
  if (state == 'shop') {
    sectors.length = 0;
    cur = null;
  }
  // Credits und Kanonen-Kapseln beim Einsammeln mitzählen
  const collectOrig = collect;
  const caps = {}; // eingesammelte Kapseln des Laufs je Art (js/pickups.js), dazu X = gezündete Pulsbomben
  window.collect = (p, k) => {
    if (cur && k.k == 'P') cur.powerCaps++;
    if (cur && k.k == 'c') cur.pickupCr += k.v;
    if (k.k != 'c') caps[k.k] = (caps[k.k] || 0) + 1;
    collectOrig(p, k);
  };

  /* --- Schaden je Ursache (Modus waves): Der Aufrufer von hurt() steht im Stapel des Browsers --- */
  const harm = {}; // 'Funktion datei.js:Zeile' -> { n Treffer, dmg Schaden, kill Tode, at Wellenuhr der Tode }
  if (cfg.mode == 'waves') {
    const hurtOrig = hurt;
    window.hurt = (p, a, wall) => {
      const e0 = p.energy,
        l0 = p.lives;
      hurtOrig(p, a, wall);
      if (p.energy == e0 && p.lives == l0) return; // unverwundbar oder schon tot
      const m = /at (?:(\S+) )?\(?\S*\/([\w-]+\.js):(\d+)/.exec(new Error().stack.split('\n').slice(2).join('\n')),
        key = m ? `${m[1] || '?'} ${m[2]}:${m[3]}` : '?',
        h = (harm[key] = harm[key] || { n: 0, dmg: 0, kill: 0, at: [] });
      h.n++;
      h.dmg += Math.min(a, e0);
      if (p.lives < l0) {
        h.kill++;
        h.at.push(Math.round(G.wt));
      }
    };
  }

  /* --- Ziel und Gefahr --- */
  const prevPos = new Map(); // Gegnerpositionen im letzten Bild, um ihr Tempo zu schätzen

  /** Welche Art Kapsel braucht Pilot p gerade am meisten? Schild bei Schaden, dann Kanone, Bombe, Schnellfeuer. */
  function pickWish(p) {
    if (p.energy < 50) return 'E';
    if (p.power < diffK('pickMax')) return 'P';
    return p.bombs < BOMB_MAX ? 'B' : 'R';
  }

  /** Wohin will Pilot p? Unter die nächste Schwachstelle des Bosses, sonst unter den nächsten Gegner. */
  function goal(p) {
    let tx = W / 2,
      ty = H - 110;
    // Sektordateien können dem Bot eigene Ziele geben (SEC_EXT[].botGoal, z. B. Druckrunen der Vorläufergruft)
    for (const x of SEC_EXT) {
      const g = x.botGoal && x.botGoal(p);
      if (g) return g;
    }
    const b = G.boss;
    if (b && !b.dying) {
      const t = bossTargets(b);
      if (b.k == 'cryo') return cryoBotGoal(p, cfg.nocoop); // Kryokoloss (js/cryo.js): Nähte, offen der Kern; BAL_NOCOOP=1 nur Kern
      if (t.length) {
        t.sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x));
        tx = t[p.i % t.length].x;
      } else tx = b.x + (p.i ? 120 : -120);
      return [tx, H - 90];
    }
    // Koop-Züge der Mini-Bosse (js/coop.js): der Bot spielt sie absichtlich, damit die Zeiten zu zweit stimmen
    const mg = cfg.nocoop ? null : miniGoal(p); // BAL_NOCOOP=1: Bot spielt nur den alten Weg
    if (mg) return mg;
    // Schranken mit Nervenkernen (Levelbau, js/terrain.js): unter den nächsten Kern fliegen, sonst prallt alles ab
    const gate = (G.ob || []).find(o => o.k == 'gate' && o.cores && o.y > 0 && o.y < p.y);
    if (gate) {
      const cores = gate.cores.filter(c => c.hp > 0).map(c => gateCoreX(gate, c));
      if (cores.length) {
        cores.sort((a, c) => Math.abs(a - p.x) - Math.abs(c - p.x));
        return [cores[0], H - 110];
      }
    }
    let best = null,
      bestScore = 1e9;
    for (const e of G.en) {
      if (e.dead || e.hid || e.y < 0 || e.y > p.y - 60 || e.k == 'train') continue;
      // Mini-Boss-Teile haben Vorrang
      const score = Math.abs(e.x - p.x) + (p.y - e.y) * 0.3 - (e.mini ? 400 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    if (best) tx = best.x;
    // Pickups (außer Credits) holen, wenn sie schon tief genug sind
    const pk = G.pk.find(k => k.k != 'c' && k.y > 200);
    if (pk) {
      tx = pk.x;
      ty = Math.max(pk.y, 200);
      // Kapseln wechseln ihre Art (js/pickups.js): daneben warten, bis die gewünschte erscheint, kurz vor dem Rand zugreifen
      if (!cfg.nopick && pk.k != 'W' && !pk.own && pk.y < H - 120 && pk.k != pickWish(p)) {
        tx += pk.x > W / 2 ? -100 : 100;
        ty = Math.min(H - 60, pk.y + 60);
      }
    }
    if (G.n == 2) tx += p.i ? 40 : -40; // zu zweit leicht versetzt
    return [tx, ty];
  }

  /**
   * Ziel für den Koop-Zug des laufenden Mini-Bosses (js/coop.js), oder null. Zu zweit teilen sich die Bots die
   * Rollen wie Menschen: je ein Brutsack/Rad/Zugende, Band unter den Rochen, Partner zum Gezogenen, auseinander
   * vor dem Ereigniswächter, beide vors Maul des Säurespeiers. Allein nur dort, wo es einen Solo-Ersatz gibt.
   */
  function miniGoal(p) {
    const duo = coopDuo(),
      side = p.i ? 1 : -1,
      m = G.en.find(e => e.mini && !e.dead && e.y > 0);
    if (!m) return null;
    const low = H - 110;
    switch (m.k) {
      case 'crab': {
        // Gletscherkrabbe (ab v0.6.2, js/frost.js): Zu zweit ist Pilot 1 der Köder und fliegt dicht unter sie
        // (innerhalb der Eiskristall-Linie), sobald als Nächstes der Schlag kommt; der Partner schießt aufs Herz
        if (m.ph == 'grip') return null;
        const seq = CRAB_SEQ[m.act - 1],
          slamNext = m.ph == 'raise' || (m.ph == 'move' && seq[m.seq % seq.length] == 'slam');
        if (duo && !p.i && slamNext) return [m.x, m.y + COOP_MINI.crab.reachY - 70];
        // Akt 1 mit geschlossenem Panzer: unter eine lebende Schere (zu zweit je eine)
        if (m.act == 1 && !(m.open > 0)) {
          const on = [0, 1].filter(s => crabClawOn(m, s)),
            s = on.includes(duo ? p.i : 0) ? (duo ? p.i : 0) : on[0];
          if (s !== undefined) return [crabClawPos(m, s)[0], low];
        }
        return null;
      }
      case 'mother':
        // Brutmutter (js/matron.js): zu zweit fest je ein Sack, allein erst links, dann rechts; Säcke wandern mit den Phasen
        return matronBotGoal(m, p, duo, low);
      case 'manta': {
        // Zu zweit: Band unter den geladenen Rochen. Allein: Blitz locken (dicht darunter bleiben, bis das
        // Fadenkreuz feststeht, dann seitlich ausweichen)
        if (m.wide > 0) return null;
        if (duo) return m.ready ? [m.x + side * 45, m.y + 80] : null;
        const C = COOP_MINI.manta;
        if (m.lockT > 0) return m.lockT > C.lock - C.track ? [m.x, m.y + 110] : [m.lockX + (m.lockX < W / 2 ? 90 : -90), p.y];
        return m.ready ? [m.x, m.y + 110] : null;
      }
      case 'roller':
        // Feuerwalze (js/roller.js): zu zweit je ein Bremsklotz, allein erst der linke, dann der rechte im selben Leuchten
        return rollerBotGoal(m, p, duo);
      // Panzerzug: Ziele kommen aus js/train.js (SEC_EXT botGoal), weil das Stauchen auch allein Pflicht ist
      case 'tow': {
        // Tauziehen (js/tow.js, js/coop.js): Der Partner bleibt schon beim Zielen dicht hinter dem Anvisierten und
        // hält ihn fest, sobald der Haken gepackt hat (wie Menschen, die den Wurf kommen sehen)
        if (!duo) return null;
        const h = G.en.find(e => e.k == 'thook' && e.st == 'pull' && !e.dead),
          aimed = m.ph == 'aim' && m.aims && m.aims[0] ? m.aims[0].i : (G.en.find(e => e.k == 'thook' && e.st == 'out' && !e.dead) || {}).aim,
          who = h ? h.cp : aimed;
        if (who == null || who == p.i || !G.players[who]) return null;
        const q = G.players[who];
        return [q.x + side * 30, q.y + 30];
      }
      case 'warden':
        // Ereigniswächter (js/warden.js): Überladung, zu zweit je eine Hälfte des Fangfelds, allein nacheinander
        return wardenBotGoal(m, p, duo, low);
      case 'scarab':
        // Skarabäuswächter (js/scarab.js): Obsidianspiegel, zu zweit hält der Partner die Druckrune und der Gejagte
        // lockt den Strahl hinter den Spiegel, allein erst anladen, dann locken
        return scarabBotGoal(m, p, duo, low);
      case 'prism':
        // Spiegelwächter (js/prism.js): Kreuzfeuer, zu zweit je eine Facettenlinse, allein nacheinander an der Spiegelplatte vorbei
        return prismBotGoal(m, p, duo, low);
      case 'moth':
        // Glutmotte (js/moth.js): zu zweit wirft Pilot 1 seinen Schatten (dicht unter ihr, Feuer aus, siehe
        // miniFire), Pilot 2 trifft den freien Leib; allein lockt der Bot sie über einen Schildfels
        return mothBotGoal(m, p);
      case 'weaver':
        // Kristallweber (js/weaver.js): zu zweit je eine Zinke der Stimmgabel, allein immer unter die leuchtende
        return weaverBotGoal(m, p, duo, low);
      case 'maw':
        // Säurespeier (js/acid.js): beim Einatmen unter die Kieferzangen, beim Säurestrahl in die Lücke
        return acidBotGoal(m, p, duo);
    }
    return null;
  }

  /**
   * Feuerkontrolle für die Koop-Züge der Mini-Bosse (true/false), oder null = wie sonst Dauerfeuer.
   * Brutsäcke und Bremsklötze: im Dunkeln nicht schießen (sonst versiegeln sie), beim Anschwellen und Leuchten schon.
   */
  function miniFire(p) {
    const m = G.en.find(e => e.mini && !e.dead && e.y > 0);
    if (!m) return null;
    // Kristallweber (js/weaver.js): nur auf die leuchtende Zinke, rechtzeitig vor dem Wechsel aufhören, mit Netz
    // nur, wenn der Schuss am Netzrand eine Lücke findet. Allein wie zu zweit.
    if (m.k == 'weaver' && !cfg.nocoop) {
      const wf = weaverBotFire(m, p);
      if (wf !== null) return wf;
    }
    // Brutmutter: Takt allein wie zu zweit (seit v0.5.2), Feuer nur beim Anschwellen und Leuchten
    if (m.k == 'mother' && !(m.open > 0) && !(m.sacRest > 0) && !matronShielded(m)) return m.bph == 'swell' || m.bph == 'lit';
    if (!coopDuo()) return null;
    // Glutmotte: Der Schattenwerfer hält das Feuer, solange sie offen fliegt (Mündungslicht bricht den Schatten)
    if (m.k == 'moth' && p.i == 0 && m.ph == 'fly') return false;
    if (m.k == 'roller') return rollerBotFire(m);
    return null;
  }

  /** Gefahr an Punkt (x, y): Kugeln und Gegner in naher Zukunft, Hindernisse, Wände, Boss, Laserblick, Lichtbogen. */
  function danger(x, y) {
    let d = 0;
    for (let t = 0.05; t <= SKILL.look; t += 0.08) {
      for (const b of G.eb) {
        const q = (b.x + b.vx * t - x) ** 2 + (b.y + b.vy * t - y) ** 2;
        if (q < 900) d += (900 - q) / (t + 0.1);
      }
      for (const e of G.en) {
        if (e.dead || e.hid || e.att >= 0) continue;
        const pv = prevPos.get(e) || [e.x, e.y],
          ex = e.x + ((e.x - pv[0]) / dt) * t,
          ey = e.y + ((e.y - pv[1]) / dt) * t,
          r = e.r + 16,
          q = (ex - x) ** 2 + (ey - y) ** 2;
        if (q < r * r) d += ((r * r - q) * 3) / (t + 0.1);
      }
    }
    // Spaltwand aus dem Levelbau meiden wie eine Wand
    const sp = terSpineAt(y);
    if (sp && x + 24 > sp[0] && x - 24 < sp[1]) d += (Math.min(x + 24 - sp[0], sp[1] - x + 24)) * 400;
    for (const o of G.ob || []) {
      if (o.dead || o.k == 'gate') continue;
      const r = (o.r || 20) + 14,
        q = ((o.x || 0) - x) ** 2 + ((o.y || 0) - y) ** 2;
      if (q < r * r) d += (r * r - q) * 2;
    }
    // Ereignisse (js/events.js): fliegende Trümmer, Impulsbänder außerhalb der Lücke, Auge des Gasstrudels
    const ev = G.ev;
    if (ev) {
      for (const f of ev.fl || [])
        for (let t = 0.05; t <= SKILL.look + 0.2; t += 0.08) {
          const q = (f.x + f.vx * t - x) ** 2 + (f.y + f.vy * t - y) ** 2,
            r = f.r + 18;
          if (q < r * r) d += ((r * r - q) * 3) / (t + 0.1);
        }
      for (const band of ev.bands || []) {
        const by = nerveY(band) ?? -NERVE_H,
          ahead = by + NERVE_V * 0.6; // wo das Band gleich ist
        if (y > by - 20 && y < ahead + 20 && Math.abs(x - band.gx) > NERVE_GAP / 2 - 20) d += 4e5;
      }
      if (ev.k == 'vortex' && Math.hypot(ev.x - x, ev.y - y) < VORTEX_EYE + 30) d += 4e5;
      // Lavaflut der Glutschmiede (js/forge.js): über der Lava bleiben
      if (ev.k == 'lava' && y > H - lavaLevel(ev, x) - 40) d += 4e5;
    }
    d += forgeVoidDanger(x, y) + flyDanger(x, y); // Koop-Manöver: Presse, Sogzone (js/coopfly.js)
    d += holoBotDanger(x, y);
    d += acidBotDanger(x, y); // Säurespeier: Strahl, Einschläge, Pfützen (js/acid.js) // Trugbild-Bastion: echte Holo-Platten, Suchkegel (js/holo.js)
    // Gefahren, die Sektordateien selbst melden (SEC_EXT[].botDanger, z. B. Vorläufergruft)
    for (const ext of SEC_EXT) if (ext.botDanger) d += ext.botDanger(x, y);
    const wl = wallL(y),
      wr = W - wallR(y);
    if (x - 24 < wl) d += (wl - x + 24) * 400;
    if (x + 24 > wr) d += (x + 24 - wr) * 400;
    const b = G.boss;
    if (b && !b.dying) {
      // Laserblick des Mutterkerns: Abstand zum Strahl
      if (b.beam) {
        const ox = b.x,
          oy = b.y + 8,
          dx = b.beam.tx - ox,
          dy = b.beam.ty - oy,
          dl = Math.hypot(dx, dy) || 1,
          s = ((x - ox) * dx + (y - oy) * dy) / dl;
        if (s > 0) {
          const q = Math.hypot(x - ox - (dx / dl) * s, y - oy - (dy / dl) * s);
          if (q < 26) d += (26 - q) * 2000;
        }
      }
      // Lichtbogen zwischen den Hälften des Schwarmherzens
      if (b.halves && b.halves.every(h => h.alive)) {
        const [a, c] = b.halves,
          dx = c.x - a.x,
          dy = c.y - a.y,
          s = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1),
          q = Math.hypot(x - a.x - dx * s, y - a.y - dy * s);
        if (q < 35) d += (35 - q) * 2000;
      }
      // Rumpf nicht rammen
      const r = (b.k == 'bastion' ? 80 : b.r) + 30,
        q = (b.x - x) ** 2 + (b.y - y) ** 2;
      if (q < r * r) d += (r * r - q) * 5;
      for (const h of b.halves || []) {
        const q2 = (h.x - x) ** 2 + (h.y - y) ** 2;
        if (h.alive && q2 < 3600) d += (3600 - q2) * 5;
      }
    }
    return d;
  }

  /**
   * Gefahren der Glutschmiede und der Singularität (js/forge.js, js/void.js), die keine Kugeln sind:
   * (Feuerwalze und Ambossfürst melden ihre Gefahren über SEC_EXT.botDanger, js/roller.js, js/anvil.js), Fallinie der Hammerdrohnen, Sprungstelle der Lavaschlangen,
   * kleine Löcher des Horizontfressers.
   */
  function forgeVoidDanger(x, y) {
    let d = 0;
    for (const e of G.en) {
      if (e.dead) continue;
      if (e.k == 'hammer' && e.st >= 1 && e.st <= 2 && Math.abs(x - e.x) < 34 && y > e.y) d += 4e5;
      if (e.k == 'magma' && e.t < 0 && e.t > -MAGMA_WARN && Math.abs(x - e.x0) < 70 && y > H - 220) d += 1e5;
    }
    const b = G.boss;
    if (b && b.k == 'horizon') for (const h of b.holes) if (Math.hypot(h.x - x, h.y - y) < 50) d += 4e5;
    return d;
  }

  /* --- Steuerung je Bild --- */
  const choice = [null, null];
  let frame = 0;
  const decideEvery = Math.max(1, Math.round(SKILL.react / dt));

  /** Setzt die Eingaben von Pilot i: immer feuern, alle react Sekunden die beste von 9 Richtungen wählen. */
  function steer(p, i) {
    const o = IN[i];
    for (const k of IN_KEYS) o[k] = o['p' + k] = false;
    o.f = true;
    o.tr = cfg.drift; // Trägheit (js/flight.js)
    // Resonanz (js/reso.js): bei voller Leiste zünden; zu zweit wartet der Bot kurz auf den Partner, wenn dessen
    // Leiste fast voll ist, damit der Gleichklang gelingt. BAL_NORESO=1 misst ohne Resonanz.
    const pal = G.players[1 - i];
    if (!cfg.noreso && alive(p) && p.rs >= RESO.max) {
      const waitMate = pal && alive(pal) && !(pal.ro > 0) && pal.rs >= RESO.max * 0.75 && pal.rs < RESO.max;
      if (!waitMate) o.x = o.px = true;
    }
    // Kryokoloss (js/cryo.js): allein erst ein Ladeschuss auf eine Naht (Restglut), dann Dauerfeuer auf die andere
    const cf = cryoBotFire(p, frame, cfg.nocoop);
    if (cf !== null) o.f = cf;
    // Sektordateien können das Feuer des Bots steuern (SEC_EXT[].botFire, z. B. Löscher am Ambossfürsten, js/anvil.js)
    for (const x of SEC_EXT) {
      const f = x.botFire && x.botFire(p, frame);
      if (f !== null && f !== undefined) o.f = f;
    }
    // Koop-Züge der Mini-Bosse: Feuerpausen im Takt der Schwachstellen, Ladeschuss als Köder (js/coop.js)
    const mf = cfg.nocoop ? null : miniFire(p);
    if (mf !== null) o.f = mf;
    if (!alive(p)) return;
    if (frame % decideEvery == 0) {
      const [tx, ty] = goal(p),
        step = (190 + p.speed * 40) * 0.15;
      let best = null,
        bestScore = Infinity;
      for (const dx of [-1, 0, 1])
        for (const dy of [-1, 0, 1]) {
          const nx = p.x + dx * step,
            ny = clamp(p.y + dy * step, 64, H - 24);
          let s = danger(nx, ny) + Math.abs(nx - tx) * 2 + Math.abs(ny - ty) * 1.2;
          if (SKILL.noise) s *= 1 + (Math.random() - 0.5) * SKILL.noise;
          if (s < bestScore) {
            bestScore = s;
            best = { dx, dy };
          }
        }
      // Bombe nur in echter Not: viel Gefahr und wenig Schild
      best.bomb = p.bombs > 0 && p.energy < 40 && danger(p.x, p.y) > 40000;
      choice[i] = best;
    }
    const c = choice[i];
    if (!c) return;
    o.l = c.dx < 0;
    o.r = c.dx > 0;
    o.u = c.dy < 0;
    o.d = c.dy > 0;
    // Ausweichrolle (js/flight.js): nur, wenn eine Kugel gleich einschlägt; die Richtung ist die ohnehin gewählte
    if (!cfg.noroll && p.rcd <= 0 && !(p.inv > 0))
      o.pv = G.eb.some(b => Math.hypot(b.x + b.vx * 0.12 - p.x, b.y + b.vy * 0.12 - p.y) < HIT_CORE + 8);
    if (c.bomb) {
      o.pb = true;
      caps.X = (caps.X || 0) + 1;
      c.bomb = false;
    }
    // Rettungskapsel des Partners einsammeln (nicht im Bosskampf)
    const mate = G.players[1 - i];
    if (G.n == 2 && mate && mate.out && !G.boss) {
      o.l = mate.cx < p.x - 10;
      o.r = mate.cx > p.x + 10;
      o.u = mate.cy < p.y - 10;
      o.d = mate.cy > p.y + 10;
    }
  }

  /* --- Händler: kauft in fester Reihenfolge, was die Kasse hergibt --- */
  const shopLog = [];
  function shop() {
    const order = ['life', 'energy', 'power', 'speed', 'side', 'bombs', 'power', 'regen', 'homing', 'power'];
    G.players.forEach((p, i) => {
      for (const id of order) {
        const j = ITEMS.findIndex(it => it.id == id),
          cost = price(p, ITEMS[j]);
        if (cost == null || cost > G.cash) continue;
        if (id == 'life' && p.lives > 1 && !p.out) continue;
        if (id == 'energy' && p.energy >= 80) continue;
        if (id == 'bombs' && p.bombs >= 2) continue;
        G.shop.cur[i] = j;
        const before = G.cash;
        shopConfirm(i);
        if (G.cash < before) shopLog.push(G.level + 1 + ':' + id);
      }
      G.shop.cur[i] = ITEMS.length - 1; // "Weiter"
      shopConfirm(i);
    });
  }

  /* --- Sternenkarte: Weg aus --route, sonst zufällig; beide Piloten stimmen gleich ab --- */
  function starmap() {
    const M = G.map;
    if (M.go) return;
    const want = cfg.route ? M.opts.indexOf(cfg.route[M.stage]) : -1,
      j = want >= 0 ? want : Math.floor(Math.random() * M.opts.length);
    G.players.forEach((p, i) => {
      if (M.vote[i] != -1) return;
      M.cur[i] = j;
      mapVote(i);
    });
  }

  /* --- Hauptschleife: höchstens eine Stunde Spielzeit --- */
  let total = 0,
    result = 'Zeit abgelaufen',
    last = state;
  const lastP = [];
  while (total < 3600) {
    frame++;
    if (state == 'play') {
      G.players.forEach(steer);
      for (const e of G.en) prevPos.set(e, [e.x, e.y]);
    }
    if (state == 'shop') shop();
    if (state == 'map' && G.map.t > 0.5) starmap();
    update(dt);
    total += dt;
    clock = total;
    if (frame % 4 == 0) PFX.list.length = 0; // Partikel nicht anhäufen (pfxUpdate läuft hier nicht)

    if (state == 'play') {
      // Treffer und Tode am Schild bzw. an den Leben ablesen
      G.players.forEach((p, i) => {
        const prev = lastP[i] || [p.lives, p.energy];
        if (p.lives < prev[0]) cur.deaths++;
        else if (p.energy < prev[1] - 1) cur.hits++;
        lastP[i] = [p.lives, p.energy];
      });
      if (G.phase == 'waves') {
        cur.wave += dt;
        cur.ebSum += G.eb.length;
        cur.ebN++;
      }
      if (G.phase == 'boss') cur.boss += dt;
      if (miniAlive()) cur.mini += dt;
    }
    // Ende der Einzelmessungen
    if (cfg.mode == 'waves') {
      // Leben unbegrenzt, damit jeder Lauf alle Wellen sieht (lastP mitziehen, sonst zählt es als Treffer)
      G.players.forEach((p, i) => {
        p.lives = 4;
        lastP[i] = [p.lives, p.energy];
      });
      if (G.phase != 'waves') return { result: 'geschafft', total, sectors, taskDone, harm };
    }
    if (cfg.mode == 'boss' && G.phase == 'clear') return { result: 'geschafft', total, sectors, taskDone };
    if (cfg.mode == 'mini' && G.wi > miniIndex && !miniAlive()) return { result: 'geschafft', total, sectors, taskDone };
    // Sektorwechsel und Ende des ganzen Laufs
    if ((state == 'map' || state == 'shop') && last == 'play' && cur) {
      cur.cash = G.cash;
      cur.power = G.players.map(p => p.power).join('/');
      // --sectors N: nach N Sektoren aufhören (schnelle Messung der ersten Sektoren)
      if (cfg.sectors && sectors.length >= cfg.sectors) {
        result = 'geschafft';
        break;
      }
    }
    if (state == 'play' && last == 'shop') {
      newSector();
      lastP.length = 0;
    }
    if (state == 'over') {
      result = 'Game Over in ' + PAL.name;
      break;
    }
    if (state == 'credits' || state == 'win') {
      result = 'geschafft';
      cur.cash = G.cash;
      break;
    }
    last = state;
  }
  const taskAll = Object.fromEntries(taskIds.map(id => [id, taskDef(id).n + ' (' + taskDef(id).cash + ' Cr)']));
  const taskCash = G.tasks.filter(t => t.done).reduce((a, t) => a + taskDef(t.id).cash, 0);
  return { result, total, sectors, shop: shopLog, taskDone, taskCash, taskAll, taskEnd: shadow, flight, caps };
}

/* ---------- Läufe starten und auswerten ---------- */

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const avg = list => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const r0 = v => Math.round(v);

for (const n of crews) {
  const results = [];
  for (let k = 0; k < runs; k++) {
    const page = await browser.newPage();
    page.on('pageerror', e => console.error('Fehler im Spiel:', e.message));
    // BAL_LOG=1: Konsolenausgaben des Spiels mitschreiben (zur Fehlersuche)
    if (process.env.BAL_LOG) page.on('console', m => console.log('[page]', m.text()));
    await page.addInitScript(() => {
      // frame() nie aufrufen, wir rechnen selbst. Der Ladebildschirm (js/loader.js) braucht seine
      // Bildschleife aber, bis er fertig ist: erst danach wird requestAnimationFrame stillgelegt.
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => (typeof LOAD != 'undefined' && LOAD.done ? 0 : raf(cb));
    });
    await page.goto(url.pathToFileURL(path.join(root, 'index.html')).href);
    await page.waitForFunction(() => typeof LOAD != 'undefined' && LOAD.done, null, { timeout: 120000 }); // Ladebildschirm abwarten (js/loader.js)
    await page.waitForTimeout(300);
    results.push(await page.evaluate(playInBrowser, { n, skill, mode, level, loadout, route, hard: args.includes('--hard'), nocoop: !!process.env.BAL_NOCOOP, sectors: +opt('sectors', 0), noreso: !!process.env.BAL_NORESO, noroll: !!process.env.BAL_NOROLL, nopace: !!process.env.BAL_NOPACE, nopick: !!process.env.BAL_NOPICK, drift: +(process.env.BAL_DRIFT ?? 1) }));
    await page.close();
  }

  const crew = n == 1 ? 'solo' : args.includes('--hard') ? 'zu zweit (Koop Hart)' : 'zu zweit';
  const ok = results.filter(r => r.result == 'geschafft').length;
  console.log(`\n=== ${{ run: 'Ganzer Lauf', rush: 'Bossjagd', boss: 'Boss', mini: 'Mini-Boss', waves: 'Wellen' }[mode]} ${crew}, Bot "${skill}", ${runs} Läufe: ${ok} geschafft`);
  for (const r of results) if (r.result != 'geschafft') console.log('  ' + r.result);

  if (mode == 'waves') {
    const S = results.map(r => r.sectors[0]);
    console.log(`  ${S[0].name}: Wellen Ø ${r0(avg(S.map(x => x.wave)))} s, Treffer Ø ${avg(S.map(x => x.hits)).toFixed(1)}, Tode je Lauf: ${S.map(x => x.deaths).join(', ')} (Ø ${avg(S.map(x => x.deaths)).toFixed(1)})`);
    // Ursachen aller Läufe zusammenzählen, die tödlichsten zuerst
    const all = {};
    for (const r of results)
      for (const [k, h] of Object.entries(r.harm || {})) {
        const a = (all[k] = all[k] || { n: 0, dmg: 0, kill: 0, at: [] });
        a.n += h.n;
        a.dmg += h.dmg;
        a.kill += h.kill;
        a.at.push(...h.at);
      }
    for (const [k, a] of Object.entries(all).sort((x, y) => y[1].kill - x[1].kill || y[1].dmg - x[1].dmg))
      console.log(`    ${k.padEnd(34)} Tode ${String(a.kill).padStart(3)}  Schaden je Lauf ${String(r0(a.dmg / runs)).padStart(4)}  Tode bei s: ${a.at.sort((x, y) => x - y).join(' ')}`);
    continue;
  }
  if (mode == 'boss' || mode == 'mini') {
    const key = mode == 'boss' ? 'boss' : 'mini';
    const times = results.map(r => r.sectors[0][key]);
    console.log(`  ${results[0].sectors[0].name}: Ø ${r0(avg(times))} s  (einzeln: ${times.map(r0).join(', ')})`);
    continue;
  }
  console.log(`  Spielzeit Ø ${(avg(results.map(r => r.total)) / 60).toFixed(1)} Min. (mit Bonus-Etappen, ohne Händler-Bedienung)`);
  console.log('  Sektor              Wellen  Mini  Boss  Treffer  Tode  Kapsel-Cr  Kasse  Kanonen-Kapseln  Kugeln Ø  Kanone');
  console.log(
    '  Fluggefühl je Lauf: ' +
      [['Rollen', 'roll'], ['Streifschüsse', 'graze'], ['volle Credit-Ketten', 'coinRow']]
        .map(([label, key]) => label + ' Ø ' + avg(results.map(r => r.flight[key])).toFixed(1))
        .join(', ')
  );
  console.log(
    '  Kapseln je Lauf: ' +
      [['Kanone', 'P'], ['Schild', 'E'], ['Schnellfeuer', 'R'], ['Bombe', 'B'], ['Waffe', 'W'], ['gezündete Pulsbomben', 'X']]
        .map(([label, key]) => label + ' Ø ' + avg(results.map(r => r.caps[key] || 0)).toFixed(1))
        .join(', ')
  );
  // Zeilen je Sektor (nach Name, weil die Läufe über die Sternenkarte verschiedene Wege nehmen können)
  const names = [...new Set(results.flatMap(r => r.sectors.map(x => x.name)))];
  for (const name of names) {
    const list = results.flatMap(r => r.sectors.filter(x => x.name == name));
    if (!list.length) continue;
    const a = key => avg(list.map(x => x[key] || 0));
    const line = [
      list[0].name.padEnd(18),
      String(r0(a('wave'))).padStart(7),
      String(r0(a('mini'))).padStart(5),
      String(r0(a('boss'))).padStart(5),
      a('hits').toFixed(1).padStart(8),
      a('deaths').toFixed(1).padStart(5),
      String(r0(a('pickupCr'))).padStart(10),
      String(r0(a('cash'))).padStart(6),
      a('powerCaps').toFixed(1).padStart(16),
      avg(list.map(x => x.ebSum / Math.max(1, x.ebN))).toFixed(1).padStart(9),
      '  ' + list.map(x => x.power || '-').join(' ')
    ];
    console.log('  ' + line.join(' '));
  }
  console.log('  Käufe (Sektor:Artikel), erster Lauf: ' + results[0].shop.join(' '));
  // Aufträge: wie oft wäre jeder erfüllt worden, und wann (Ø Spielzeit)
  console.log('  Aufträge (erfüllt in x von ' + results.length + ' Läufen, Ø Zeitpunkt), echte Belohnung Ø ' + r0(avg(results.map(r => r.taskCash))) + ' Cr:');
  for (const id of Object.keys(results[0].taskAll)) {
    const ts = results.map(r => r.taskDone[id]).filter(v => v != null);
    const end = results.map(r => r.taskEnd[id] || 0); // Stand am Ende, auch bei nicht erfüllten Aufträgen
    console.log(
      `    ${id.padEnd(9)} ${results[0].taskAll[id].padEnd(44)} ${ts.length}/${results.length}` +
        (ts.length ? `  bei ${r0((avg(ts) / 60) * 10) / 10} Min.` : '') +
        `  (Stand am Ende Ø ${r0(avg(end) * 10) / 10})`
    );
  }
}
await browser.close();
