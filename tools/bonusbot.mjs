// Biostorm · Messung der Bonus-Etappen (Minispiele, js/bonus.js) mit einem menschenähnlichen Bot.
//
// Aufruf über tools/balance.mjs (braucht Node.js und Playwright mit Chromium):
//   node tools/balance.mjs bonus              alle Minispiele, solo und zu zweit, je 8 Läufe
//   node tools/balance.mjs bonus shaft        nur der Grabschacht
//   node tools/balance.mjs bonus shaft --runs 12
// Ausgabe je Minispiel und Besatzung: Anteil der erreichbaren Credits (bo.cash / bo.max), Spanne, Treffer und
// Medaillen (keine/Bronze/Silber/Gold).
//
// Wie menschenähnlich der Bot ist: Er sieht jedes Objekt erst REACT (0,45 s) nach dem Erscheinen, entscheidet alle
// DECIDE Sekunden neu, zielt mit leichter Streuung und fliegt mit Tempostufe 0. Danach kennt er den Ankunftsort
// aber genau, auch wo das Spiel ihn kaum zeigt: Die Werte sind eher zu gut. Ziel der Medaillenschwellen
// (Phil, 2026-12-15): Der Bot holt im Mittel Silber, gute Läufe Gold.
//
// Neues Minispiel: in goal() sein Ziel eintragen und in hazards() seine Gefahren, sonst fliegt der Bot nur ausweichend.
import { chromium } from 'playwright';
import path from 'path';
import url from 'url';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2).filter(a => a != 'bonus');
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : def;
};
const only = args[0] && !args[0].startsWith('--') ? args[0] : null;
const runs = +opt('runs', 8);

/**
 * Spielt ein Minispiel einmal ganz durch und gibt Anteil, Medaille und Treffer zurück.
 * Läuft per page.evaluate im Browser, deshalb nur Spiel-Globale darin. cfg: id, n (Piloten).
 */
function playBonus(cfg) {
  const dt = 1 / 60,
    REACT = 0.45, // Reaktionszeit: so lange nach dem Erscheinen weiß der Bot noch nichts von einem Objekt
    DECIDE = 0.15; // so oft wählt er eine neue Richtung
  window.sfx = () => {};
  window.setSong = () => {};
  const k = LV.findIndex(L => (L.bonus || []).includes(cfg.id));
  newGame(cfg.n, '', false);
  setSector(k);
  startLevel();
  startBonus(cfg.id);
  const bo = G.bo,
    seen = new Map(), // Objekt → Etappenzeit, zu der es sichtbar wurde
    jit = new Map(); // Objekt → feste Zielstreuung (Mensch trifft nie genau die Mitte)

  /** Ist das Objekt schon sichtbar (gestaffelte Objekte warten hinter dem Fluchtpunkt) und lange genug bekannt? */
  const known = o => {
    if (o.z !== undefined && o.z >= BONUS_Z) return false;
    if (!seen.has(o)) {
      seen.set(o, bo.t);
      jit.set(o, [(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 24]);
    }
    return bo.t - seen.get(o) >= REACT;
  };
  jit.set(bo, [(Math.random() - 0.5) * 30, 0]); // feste Streuung quer zum Glutstrom (Glutlauf)
  const J = (o, k = 1) => (jit.get(o) || [0, 0]).map(v => v * k);
  /** Sekunden, bis ein Objekt aus der Tiefe die Ebene erreicht. */
  const tz = o => {
    if (o.v) return o.z / o.v;
    if (o.k == 'ring' && cfg.id == 'rings') return o.z / (BONUS_Z / RING_FLY);
    if (o.k == 'wall') return o.z / (BONUS_Z / LOCKS.fly);
    if (o.k == 'drone') return o.z / (BONUS_Z / GALLERY.rise);
    return o.z / (BONUS_Z / 1.2);
  };

  /** Bekannte Gefahren als [x, y, Radius, Sekunden bis Einschlag]; Blitzsäulen als ['col', x, Breite, Sekunden]. */
  function hazards() {
    const list = [];
    for (const o of bo.it) {
      if (!known(o)) continue;
      if (['spore', 'chunk', 'mine', 'jet', 'flare', 'shard', 'rock'].includes(o.k))
        list.push([o.x + (o.vx || 0) * tz(o), o.y, o.k == 'spore' ? 44 : o.size * 0.8, tz(o)]);
      else if (o.k == 'spike') list.push([o.x, o.y, o.size * 0.55, tz(o)]);
      else if (o.k == 'fake') {
        // Datenstrom: Fälschungen erkennt man erst am Zackenschatten, wenn sie zerfallen
        if (1 - o.z / BONUS_Z > STREAM.decay) list.push([o.x, o.y, STREAM.fakeR, tz(o)]);
      }
      else if (o.k == 'bolt') list.push(['col', o.x, 22, RING_BOLT_WARN - o.t]);
      else if (o.k == 'well') list.push([o.x, o.y, SLING.core + 12, 0]); // Kern (der Sog zieht nur zur Bahn, nie hinein)
      else if (o.k == 'germ') list.push([o.x, o.y + o.v * 0.4, LASSO.germ.r, Math.max(0, LASSO.germ.grow - o.t)]); // Giftfeld (Sporenregen)
      else if (o.k == 'slab') list.push(['row', o.y, SCRAP.slab.h / 2, SCRAP.slab.warn - o.t, o]); // quer taumelndes Großteil (Trümmerfeld)
    }
    return list;
  }
  /** Gefahr am Punkt (x, y): groß, wenn ein bekannter Einschlag bald dort landet. */
  function danger(x, y, list) {
    let d = 0;
    for (const h of list) {
      if (h[0] == 'row') {
        // Waagerechte Gefahr: die ganze Zeile, kurz bevor es losrast, bis es am Schiff vorbei ist
        const o = h[4],
          past = h[3] <= 0 && (o.dir > 0 ? o.x - SCRAP.slab.w > x : o.x + SCRAP.slab.w < x);
        if (h[3] < 0.9 && !past && Math.abs(y - h[1]) < h[2] + 18) d += 1e6;
        continue;
      }
      if (h[0] == 'col') {
        if (h[3] < 1 && h[3] > -0.4 && Math.abs(x - h[1]) < h[2] + 14) d += 1e6;
        continue;
      }
      if (h[3] > 1.1) continue;
      if (Math.hypot(x - h[0], y - h[1]) < h[2] + 14) d += 1e6 * (1.2 - h[3]);
    }
    return d;
  }

  let glowLead = 0; // Glutlauf zu zweit: Pilot, der gerade vorne fliegt (der andere im Schatten)
  /** Wohin will Pilot p? Je Minispiel das nächste erreichbare Ziel, null = nur ausweichen. */
  function goal(p) {
    const id = cfg.id,
      two = cfg.n > 1,
      it = bo.it.filter(known);
    // Erreichbar: Weg bis zum Ziel in der Zeit bis zur Ankunft (plus etwas Spielraum) schaffbar
    const reach = (o, x, y) => Math.hypot(p.x - x, p.y - y) / 230 <= tz(o) + 0.15;
    // Das am frühesten ankommende erreichbare Ziel
    const first = (list, xy) => {
      let best = null,
        bt = 1e9;
      for (const o of list) {
        const [x, y] = xy(o);
        if (tz(o) < bt && reach(o, x, y)) {
          bt = tz(o);
          best = [x, y];
        }
      }
      return best;
    };
    if (id == 'solarwind') {
      // Sonnenwind (Segeln): zu zweit fliegt Pilot 1 im Windschatten hinter Pilot 0. Sonst erst die Bö, wenn sie vor
      // dem nächsten Tor ankommt und erreichbar ist, dann zwischen die Bojen des nächsten Tors.
      const lead = G.players[0];
      if (two && p.i == 1 && alive(lead) && !(lead.stun > 0)) return [lead.x, lead.y + 70];
      const byT = (a, b) => tz(a) - tz(b),
        g = it.filter(o => o.k == 'gate').sort(byT)[0],
        w = it.filter(o => o.k == 'gust').sort(byT)[0];
      if (w && (!g || tz(w) < tz(g)) && reach(w, w.x, w.y)) return [w.x + J(w, 0.5)[0], w.y + J(w, 0.5)[1]];
      return g ? [g.x + J(g, 0.8)[0], g.y + (two ? -30 : 0)] : null;
    }
    if (id == 'glowrun') {
      // Glutlauf (ab v0.6.34): über der Lava bleiben, ab etwa 60 % Hitze ins nächste erreichbare Kühlbecken;
      // zu zweit hängt sich Pilot 1 in den Schatten von Pilot 0, solange der über der Lava fliegt
      const cx = glowC(bo, glowS(bo, p.y)),
        heat = bo.heat[p.i],
        q = two ? G.players[1 - p.i] : null;
      if (heat > 0.55) {
        let best = null,
          bd = 1e9;
        for (const o of it) {
          if (o.k != 'pool' || o.got.includes(p.i)) continue;
          const py = glowPoolY(bo, o),
            ty = clamp(py, 80, H - 40), // Becken über dem Schiff: dort warten, bis es herabtreibt
            d = Math.hypot(o.x - p.x, ty - p.y);
          if (py - o.len / 2 < H - 40 && d < bd) {
            bd = d;
            best = [o.x + J(o, 0.3)[0], Math.max(ty, p.y - 20)];
          }
        }
        if (best) return best;
        // Kein Becken in Reichweite und fast überhitzt: neben den Strom auf den Fels ausweichen
        if (heat > 0.85) return [cx + (cx < W / 2 ? 1 : -1) * (glowHW(bo, glowS(bo, p.y)) + 40), p.y];
      }
      if (q && alive(q) && !(q.stun > 0)) {
        // Wer vorne fliegt, wechselt, sobald er deutlich heißer ist als der Partner im Schatten
        if (glowLead != p.i && bo.heat[glowLead] - heat > 0.45) glowLead = p.i;
        if (glowLead != p.i) return [q.x, q.y + 60];
        return [cx + jit.get(bo)[0] * 0.6, H - 190];
      }
      return [cx + jit.get(bo)[0] * 0.6, H - 130];
    }
    if (['rings', 'solarwind', 'tunnel'].includes(id)) {
      const rs = it.filter(o => o.k == 'ring' || o.k == 'gust');
      if (id == 'rings' && two) {
        // Doppelring zu zweit: Pilot 0 nimmt den linken, Pilot 1 den rechten
        const d = rs.filter(o => o.duo).sort((a, b) => a.z - b.z);
        if (d.length >= 2 && d[0].pair == d[1].pair) {
          const s = [d[0], d[1]].sort((a, b) => a.x - b.x)[p.i];
          if (reach(s, s.x, s.y)) return [s.x + J(s)[0], s.y + J(s)[1]];
        }
      }
      // Klangtunnel zu zweit: nur die Ringe in der eigenen Farbe zählen
      const own = id == 'tunnel' && two ? rs.filter(o => o.who == p.i || o.who < 0) : rs;
      return first(own, o => [o.x + J(o)[0], o.y + J(o)[1]]);
    }
    if (id == 'shaft') {
      // Zu zweit nimmt jeder bevorzugt die Münzen seiner Farbe
      const cs = it.filter(o => o.k == 'coin'),
        mine = two ? cs.filter(o => o.who == p.i) : cs;
      return first(mine, o => [o.x + J(o, 0.5)[0], o.y + J(o, 0.5)[1]]) || first(cs, o => [o.x, o.y]);
    }
    if (id == 'stream') {
      // Zu zweit nimmt jeder bevorzugt die Pakete seiner Farbe (Prüfsumme), sonst das früheste erreichbare
      const rs = it.filter(o => o.k == 'real'),
        mine = two ? rs.filter(o => o.who == p.i) : rs;
      return first(mine, o => [o.x + J(o, 0.5)[0], o.y + J(o, 0.5)[1]]) || first(rs, o => [o.x, o.y]);
    }
    if (id == 'spores') {
      // Sporenregen (Lasso): zum untersten Schwarm, der noch gut im Bild ist, dann im Band um ihn kreisen;
      // zu zweit beide um denselben Schwarm, gegenläufig (jeder etwa eine Hälfte)
      const o = it.filter(o => o.k == 'swarm' && o.ob.length && o.y > -40 && o.y < H - 110).sort((a, b) => b.y - a.y)[0];
      if (!o) return null;
      const cy = o.y + o.v * 0.3,
        d = Math.hypot(p.x - o.x, p.y - cy),
        a = Math.atan2(p.y - cy, p.x - o.x),
        dir = two && p.i ? -1 : 1,
        b = d < LASSO.rIn || d > LASSO.rOut + 10 ? a : a + dir * 0.8;
      return [o.x + Math.cos(b) * LASSO_RM, cy + Math.sin(b) * LASSO_RM];
    }
    if (id == 'debris') {
      // Trümmerfeld: der Fächer, der als Nächstes landet. Allein zum nächsten Splitter der Reihe (der Schweif fegt
      // den Rest), zu zweit spannt jeder sein Ende des Netzes quer über die Reihe
      const sh = it.filter(o => o.k == 'shard').sort((a, b) => tz(a) - tz(b));
      if (!sh.length) return null;
      if (!two) return [sh[0].x + J(sh[0], 0.4)[0], sh[0].y + J(sh[0], 0.4)[1]];
      const fs = sh.filter(o => o.f == sh[0].f).sort((a, b) => a.j - b.j),
        e0 = fs[0],
        e1 = fs[fs.length - 1],
        [l, r] = e0.x <= e1.x ? [e0, e1] : [e1, e0],
        e = p.i ? r : l,
        q = p.i ? l : r,
        dl = Math.hypot(e.x - q.x, e.y - q.y) || 1;
      return [e.x + ((e.x - q.x) / dl) * 14, e.y + ((e.y - q.y) / dl) * 14];
    }
    if (id == 'aurora') {
      // Polarlicht-Ritt (ab v0.6.35): im Vorhang, in dem man gerade gleitet, sonst im untersten noch dunklen Vorhang
      // auf dem Bild, zum nächsten dunklen Feld; zu zweit im selben Vorhang, Pilot 0 von links, Pilot 1 von rechts
      const open = it.filter(o => o.k == 'band' && !o.done && o.lit.some(v => !v) && o.y > 70 && o.y < H - 60);
      let b = auroraBandOf(bo, p);
      if (!b || !open.includes(b)) b = open.sort((a, c) => c.y - a.y)[0];
      if (!b) return null;
      const segs = b.lit.map((v, s) => (v ? -1 : s)).filter(s => s >= 0),
        here = auroraSeg(b, p.x),
        s = two ? (p.i ? segs[segs.length - 1] : segs[0]) : segs.sort((a, c) => Math.abs(a - here) - Math.abs(c - here))[0],
        x = b.x0 + (s + 0.5) * AURORA.seg;
      return [x, auroraY(b, x) + J(b, 0.4)[1]];
    }
    if (id == 'salvage') {
      // Bergung (ab v0.6.35): Kapsel am Seil → so über die Schleuse, dass die Kapsel hineinhängt (schwer: beide
      // nebeneinander). Sonst die nächste freie Kapsel; zu zweit zuerst eine schwere, die der Partner schon hält
      // oder die gerade frei treibt, leichte Kapseln teilen sich die Piloten nach Seite.
      const bx = rescueBayX(bo),
        tow = rescueTowOf(bo, p.i);
      if (tow) {
        const side = tow.hv ? (p.i ? 22 : -22) : 0;
        return [bx + side + (tow.x - p.x) * -0.3, RESCUE.bay.y - RESCUE.rope * 0.85];
      }
      const free = it.filter(o => o.k == 'pod' && o.y > 40 && o.y < H - 70 && o.who.length < (o.hv ? 2 : 1));
      const heavy = two && free.find(o => o.hv && (o.who.length || o.y < H - 200));
      if (heavy) return [heavy.x + (p.i ? 14 : -14), heavy.y + 8];
      const lights = free.filter(o => !o.hv && (!two || (o.x < W / 2) == (p.i == 0) || free.length == 1));
      const o = (lights.length ? lights : free.filter(o => !o.hv)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      return o ? [o.x + J(o, 0.3)[0], o.y + 6] : null;
    }
    if (id == 'sling') {
      // Frei: zum nächsten Punkt auf der Bahn eines Brunnens, der noch Splitter trägt (kreisend steuert slingBot)
      let best = null,
        bd = 1e9;
      for (const w of it.filter(o => o.k == 'well' && o.y > 90 && o.y < H - 120 && o.stars.some(s => !s.got))) {
        const d = Math.hypot(p.x - w.x, p.y - w.y) || 1,
          x = w.x + ((p.x - w.x) / d) * SLING.orbit,
          y = w.y + ((p.y - w.y) / d) * SLING.orbit;
        if (Math.abs(d - SLING.orbit) < bd) {
          bd = Math.abs(d - SLING.orbit);
          best = [x, y];
        }
      }
      return best;
    }
    if (id == 'locks') {
      // Erst ein Schloss unter Beschuss nehmen (zu zweit das eigene in seiner Farbe), solange Zeit bleibt,
      // dann rechtzeitig in die Lücke (Lichtbahn am Boden)
      const ws = it.filter(o => o.k == 'wall').sort((a, b) => a.z - b.z),
        w = ws[0];
      const lw = ws.find(o => o.locks && !o.open && o.z < LOCKS.shootZ && o.z > 25 && o.locks.some(l => l.hp > 0 && (!two || l.who == p.i)));
      // Liegt das nächste Schott vor dem verschlossenen und ist die Lücke weit weg, zuerst dorthin
      const hurry = w && w != lw && !w.open && Math.abs(p.x - w.gx) > w.gw / 2 - 20 && Math.abs(p.x - w.gx) / 190 > tz(w) - 0.5;
      if (lw && !hurry) {
        const ls = lw.locks.filter(l => l.hp > 0 && (!two || l.who == p.i)),
          l = ls.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0],
          q = bonusProj(l.x, LOCKS.lockY, lw.z); // auf dem Lot stehen (zählt beim Abfeuern)
        return [q.x, H - 110];
      }
      return w ? [w.open ? p.x : w.gx + J(w, 0.6)[0], H - 110] : null;
    }
    if (id == 'gallery') {
      // Die am frühesten treffbare eigene Drohne (zu zweit nur die in der eigenen Farbe)
      const ds = it.filter(o => o.k == 'drone' && !o.decoy && o.st != 'out' && (!two || o.who == p.i)).sort((a, b) => a.z - b.z || Math.abs(a.x - p.x) - Math.abs(b.x - p.x)),
        o = ds[0];
      if (!o) return null;
      return [bonusProj(o.x, o.y, o.z).x + J(o, 0.3)[0], H - 110];
    }
    return null;
  }

  /**
   * Schleuderbahn, kreisend: lenkt nach außen (Abwurf), sobald die Zielvorschau eine andere Bahn mit Splittern
   * trifft und die eigene leer ist (oder fast einmal herum, oder der Brunnen sinkt aus dem Bild). Sonst still halten.
   */
  const capA = [null, null];
  function slingBot(p, c) {
    const o = bo.orb[p.i];
    if (!o) {
      capA[p.i] = null;
      return;
    }
    const w = bo.it.find(q => q.k == 'well' && q.id == o.w);
    if (!w) return;
    if (!capA[p.i] || capA[p.i][0] != o.w) capA[p.i] = [o.w, o.a];
    c.sx = c.sy = 0;
    const u = [Math.cos(o.a), Math.sin(o.a)],
      d = slingFlingDir(o.a, o.dir, u),
      t = slingAimWell(bo, p.x, p.y, d[0], d[1], w.id),
      swept = Math.abs(o.a - capA[p.i][1]),
      done = !w.stars.some(s => !s.got) || swept > TAU * 0.9 || w.y > H - 170;
    if (t && done && known(t) && t.y > 90 && t.y < H - 150 && t.stars.some(s => !s.got)) {
      c.sx = u[0];
      c.sy = u[1];
    }
  }

  // Richtungen: stehen bleiben und 16 Himmelsrichtungen (dazu je Entscheidung die direkte Richtung zum Ziel)
  const dirs = [[0, 0]];
  for (let a = 0; a < 16; a++) dirs.push([Math.cos((a / 16) * TAU), Math.sin((a / 16) * TAU)]);
  const choice = [null, null];
  let tDecide = 0;
  while (!(bo.end > 0) && bo.t < bo.dur + 1) {
    tDecide -= dt;
    if (tDecide <= 0) {
      tDecide = DECIDE;
      const list = hazards();
      G.players.forEach((p, i) => {
        if (!alive(p)) return;
        const g = goal(p) || [p.x, H - 120],
          step = (190 + p.speed * 40) * 0.25,
          gd = Math.hypot(g[0] - p.x, g[1] - p.y),
          cand = gd > 1 ? [...dirs, [(g[0] - p.x) / gd, (g[1] - p.y) / gd]] : dirs;
        let best = dirs[0],
          bs = Infinity;
        for (const d of cand) {
          const nx = p.x + d[0] * Math.min(step, gd + 5),
            ny = p.y + d[1] * Math.min(step, gd + 5),
            s = danger(nx, ny, list) + Math.hypot(nx - g[0], ny - g[1]) * 3;
          if (s < bs) {
            bs = s;
            best = d;
          }
        }
        // Nah am Ziel langsamer werden (Analogstick), sonst schießt er drüber hinaus
        const m = gd < 6 ? 0 : Math.min(1, gd / step + 0.2);
        choice[i] = [best[0] * m, best[1] * m];
      });
    }
    G.players.forEach((p, i) => {
      const c = IN[i];
      for (const key of IN_KEYS) c[key] = c['p' + key] = false;
      c.sx = choice[i] ? choice[i][0] : 0;
      c.sy = choice[i] ? choice[i][1] : 0;
      c.f = true;
      if (cfg.id == 'sling') slingBot(p, c);
      // Schießstand: nicht feuern, solange eine rote Attrappe über dem Schiff schwebt
      if (cfg.id == 'gallery')
        for (const d of bo.it)
          if (d.decoy && d.z < 20 && known(d) && Math.abs(bonusProj(d.x, d.y, d.z).x - p.x) < 30) c.f = false;
    });
    update(dt);
    if (window.PFX && PFX.list) PFX.list.length = 0; // Partikel nicht anhäufen (pfxUpdate läuft hier nicht)
  }
  return { share: bo.max ? bo.cash / bo.max : 0, medal: bo.medal, hits: bo.hits, cash: bo.cash, max: bo.max };
}

/* ---------- Läufe starten und auswerten ---------- */

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage();
page.on('pageerror', e => console.error('Fehler im Spiel:', e.message));
await page.addInitScript(() => {
  // frame() nie aufrufen, wir rechnen selbst (wie tools/balance.mjs); der Ladebildschirm braucht die Schleife noch
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => (typeof LOAD != 'undefined' && LOAD.done ? 0 : raf(cb));
});
await page.goto(url.pathToFileURL(path.join(root, 'index.html')).href);
await page.waitForFunction(() => typeof LOAD != 'undefined' && LOAD.done, null, { timeout: 180000 });
const ids = only ? [only] : await page.evaluate(() => Object.keys(BONUS_GAMES).filter(id => LV.some(L => secOn(LV.indexOf(L)) && (L.bonus || []).includes(id))));
const avg = list => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const pc = v => Math.round(v * 100) + ' %';
console.log(`Bonus-Etappen, Bot mit 0,45 s Reaktion, ${runs} Läufe je Zeile (Medaillen: keine/Bronze/Silber/Gold)`);
for (const id of ids)
  for (const n of [1, 2]) {
    const rs = [];
    for (let r = 0; r < runs; r++) rs.push(await page.evaluate(playBonus, { id, n }));
    const shares = rs.map(r => r.share),
      medals = [-1, 0, 1, 2].map(m => rs.filter(r => r.medal == m).length).join('/');
    console.log(
      `  ${id.padEnd(10)} ${n == 1 ? 'solo' : 'zu zweit'.padEnd(4)}  Anteil Ø ${pc(avg(shares)).padStart(5)}  ` +
        `(${pc(Math.min(...shares))} – ${pc(Math.max(...shares))})  Treffer Ø ${avg(rs.map(r => r.hits)).toFixed(1)}  Medaillen ${medals}`
    );
  }
await browser.close();
