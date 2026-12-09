/* Biostorm · Online-Koop über PeerJS: Gastgeber rechnet, Gast schickt Eingaben */
/* ---------- Online-Koop: Peer-to-Peer über PeerJS. Gastgeber rechnet, Gast schickt nur Tasten ---------- */
const HINT = 'Online braucht die Datei aus deinem Ordner oder die Webseite, nicht die Claude-Vorschau.';
/** Prüft, ob PeerJS geladen ist (in Claude-Artifacts ist WebRTC gesperrt). */
function netOK() {
  if (!window.Peer || !window.RTCPeerConnection) {
    TM.msg = 'Online-Modus nicht verfügbar. ' + HINT;
    return false;
  }
  return true;
}
/** Online hosten: Raumcode erzeugen und auf den Mitspieler warten. */
function hostGame() {
  if (!netOK()) return;
  const code = Array.from({ length: 5 }, () => pick([...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'])).join('');
  NET = { role: 'host', code, on: false, ev: [], rp: {}, rk: {}, fc: 0 };
  TM.mode = 'host';
  TM.msg = 'Verbinde mit der Vermittlung …';
  try {
    const peer = new Peer('biostorm-' + code, window.BIOSTORM_PEER || {});
    NET.peer = peer;
    peer.on('open', () => {
      TM.msg = 'Warte auf Pilot 2 …';
    });
    peer.on('error', e =>
      netFail(
        'Fehler beim Hosten (' +
          e.type +
          '). ' +
          (e.type == 'network' || e.type == 'server-error' ? HINT : '')
      )
    );
    peer.on('connection', conn => {
      if (NET.conn) {
        conn.close();
        return;
      }
      NET.conn = conn;
      conn.on('open', () => {
        sfx('connect'); // vor NET.on, sonst bekäme der Gast den Ton doppelt
        NET.on = true;
        newGame(2);
      });
      conn.on('data', onData);
      conn.on('close', () => netFail('Verbindung zu Pilot 2 verloren.'));
    });
  } catch (e) {
    netFail('Fehler: ' + e.message);
  }
}
/** Online beitreten mit Raumcode. */
function joinGame(code) {
  if (!netOK()) return;
  NET = { role: 'guest', code, on: false, lastIn: '' };
  TM.mode = 'conn';
  TM.msg = 'Suche Raum ' + code + ' …';
  try {
    const peer = new Peer(undefined, window.BIOSTORM_PEER || {});
    NET.peer = peer;
    peer.on('open', () => {
      const conn = peer.connect('biostorm-' + code, { reliable: true, serialization: 'raw' });
      NET.conn = conn;
      conn.on('open', () => {
        NET.on = true;
        sfx('connect');
        TM.msg = 'Verbunden! Gleich geht es los …';
      });
      conn.on('data', onData);
      conn.on('close', () => netFail('Verbindung zum Gastgeber verloren.'));
    });
    peer.on('error', e =>
      netFail(
        e.type == 'peer-unavailable'
          ? 'Raum ' + code + ' nicht gefunden. Code prüfen?'
          : 'Fehler beim Beitreten (' +
              e.type +
              '). ' +
              (e.type == 'network' || e.type == 'server-error' ? HINT : '')
      )
    );
  } catch (e) {
    netFail('Fehler: ' + e.message);
  }
}
/** Verbindung beendet oder fehlgeschlagen: Meldung zeigen und zum Titel. */
function netFail(m) {
  const n = NET;
  NET = null;
  if (n && n.on) sfx('disconnect');
  if (n)
    try {
      n.peer.destroy();
    } catch (e) {}
  state = 'title';
  G = null;
  paused = false;
  TM.mode = 'menu';
  TM.msg = m;
  setSong('title');
  PAL = LV[0];
  WK = 1;
}
/** Verarbeitet Nachrichten: in (Gast-Tasten), shop (Gast-Maus im Händler), s (Zustand), ev (Explosion, Ton), pause. */
function onData(raw) {
  let d;
  try {
    d = JSON.parse(raw);
  } catch (e) {
    return;
  }
  if (!NET) return;
  if (NET.role == 'host' && d.t == 'pause') {
    paused = !!d.v;
    PM.cur = 0;
  }
  if (NET.role == 'host' && d.t == 'in') {
    NET.rk = d.k || {};
    for (const k of 'udlrf') if (d.k && d.k['p' + k]) NET.rp[k] = 1;
  }
  if (NET.role == 'host' && d.t == 'shop') shopMouse(1, d.j | 0, d.b);
  if (NET.role == 'guest' && d.t == 's') {
    const pt = G && G.pt ? G.pt : [];
    state = d.st;
    paused = d.pa;
    SC = d.SC;
    WK = d.WK;
    G = d.G;
    if (G) {
      G.pt = pt;
      (G.pb || []).forEach(b => (b.o = G.players[b.o]));
      PAL = LV[G.level % LV.length];
    }
    setSong(d.mu);
    for (const e of d.ev) {
      if (e[0] == 'x' && G) explode(e[1], e[2], e[3], e[4], e[5]);
      else if (e[0] == 's') sfx(e[1], e[2]);
    }
  }
}
/** Gastgeber: schickt ~30-mal pro Sekunde den Spielzustand (gerundet, ohne Partikel). */
function sendSnap() {
  if (!NET.conn || !NET.conn.open) return;
  const ev = NET.ev;
  NET.ev = [];
  NET.conn.send(
    JSON.stringify({ t: 's', st: state, pa: paused, SC, WK, mu: song, G, ev }, (k, v) =>
      k == 'pt'
        ? undefined
        : k == 'o' && v && typeof v == 'object'
          ? v.i
          : typeof v == 'number'
            ? Math.round(v * 10) / 10
            : v
    )
  );
}
/** Gast: rechnet nichts selbst, schickt nur Tasten und zeichnet den empfangenen Zustand. */
function guestTick(dt) {
  tt += dt;
  if (pr(['KeyM'])) musicOn = !musicOn;
  if (pr(['KeyF'])) toggleFS();
  if (state == 'play' || state == 'shop') pauseLogic();
  else if (state != 'title' && MI().back) return netFail('Spiel verlassen.');
  if (G && G.pt) {
    for (const q of G.pt) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 0.96;
      q.vy *= 0.96;
      q.l -= dt;
    }
    G.pt = G.pt.filter(q => q.l > 0);
  }
  if (state == 'title') SC += 40 * dt;
}
