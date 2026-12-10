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
/** Sekunden, die Gastgeber und Gast nach einem Abbruch auf die Wiederverbindung warten. */
const REJOIN_T = 60;
/** Abstand der Verbindungsversuche des Gastes beim Wiederverbinden (Sekunden). */
const REJOIN_TRY = 3;

/** Online hosten aus dem Titel: Raumcode erzeugen und auf den Mitspieler warten, dann zu zweit starten. */
function hostGame() {
  openRoom();
  TM.mode = 'host';
}
/**
 * Pausenmenü eines laufenden Solo-Laufs: Raum öffnen, damit ein Mitspieler mitten im Lauf einsteigen kann.
 * Das Spiel bleibt pausiert, das Pausenmenü zeigt den Raumcode.
 */
function inviteGuest() {
  openRoom();
}
/**
 * Raum beim Vermittlungsserver anmelden (Gastgeber). Ein Gast, der sich verbindet, startet ein neues Spiel
 * (aus dem Titel), steigt in einen laufenden Solo-Lauf ein oder kehrt nach einem Abbruch zurück.
 */
function openRoom() {
  if (!netOK()) return;
  const code = Array.from({ length: 5 }, () => pick([...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'])).join('');
  NET = { role: 'host', code, on: false, ev: [], rp: {}, rk: {}, fc: 0, lost: 0 };
  TM.msg = 'Verbinde mit der Vermittlung …';
  try {
    const peer = new Peer('biostorm-' + code, window.BIOSTORM_PEER || {});
    NET.peer = peer;
    peer.on('open', () => {
      TM.msg = 'Warte auf Pilot 2 …';
    });
    // Vom Vermittlungsserver getrennt (z. B. WLAN kurz weg): neu anmelden, damit der Gast den Raum wiederfindet
    peer.on('disconnected', () => {
      try {
        if (NET && NET.peer == peer && !peer.destroyed) peer.reconnect();
      } catch (e) {}
    });
    peer.on('error', e => {
      // Mitten im Spiel beendet ein Netzfehler nicht den Lauf des Gastgebers, er wartet weiter auf den Gast
      if (G && state != 'title') return console.warn('PeerJS', e.type);
      netFail(
        'Fehler beim Hosten (' +
          e.type +
          '). ' +
          (e.type == 'network' || e.type == 'server-error' ? HINT : '')
      );
    });
    peer.on('connection', conn => {
      // Nur ein Gast: eine zweite, offene Verbindung wird abgewiesen
      if (NET.conn && NET.conn.open) {
        conn.close();
        return;
      }
      NET.conn = conn;
      conn.on('open', () => hostLinked(conn));
      conn.on('data', onData);
      conn.on('close', () => hostLost(conn));
    });
  } catch (e) {
    netFail('Fehler: ' + e.message);
  }
}
/** Gast ist verbunden: neues Spiel, Einstieg in den Solo-Lauf oder Rückkehr nach einem Abbruch. */
function hostLinked(conn) {
  if (NET.conn != conn) return;
  sfx('connect'); // vor NET.on, sonst bekäme der Gast den Ton doppelt
  NET.on = true;
  NET.rk = {};
  if (!G || state == 'title') return newGame(2);
  if (G.n == 1) joinPilot2(); // Mitspieler steigt mitten im Lauf ein (js/meta.js)
  else note('Pilot 2 ist wieder da', '#ffb02e');
  // Nach einem Abbruch (oder beim Einladen) war pausiert: weiterfliegen
  if (NET.lost || paused) {
    paused = false;
    OPT = null;
  }
  NET.lost = 0;
}
/**
 * Verbindung zum Gast weg. Im Titel wie bisher abbrechen; mitten im Lauf pausieren und bis zu REJOIN_T
 * Sekunden warten (der Raum bleibt offen). Pilot 2 lässt so lange alle Tasten los.
 */
function hostLost(conn) {
  if (!NET || NET.conn != conn) return;
  if (!G || state == 'title') return netFail('Verbindung zu Pilot 2 verloren.');
  NET.on = false;
  NET.conn = null;
  NET.rk = {};
  NET.lost = REJOIN_T;
  if (state == 'play' || state == 'shop' || state == 'map') {
    paused = true;
    PM.cur = 0;
  }
  sfx('disconnect');
}
/** Pro Bild beim Gastgeber: Wartezeit nach einem Abbruch herunterzählen (danach bleibt der Raum einfach offen). */
function hostNetTick(dt) {
  if (NET && NET.role == 'host' && NET.lost > 0) NET.lost = Math.max(0, NET.lost - dt);
}
/** Online beitreten mit Raumcode. */
function joinGame(code) {
  if (!netOK()) return;
  NET = { role: 'guest', code, on: false, lastIn: '', retry: 0 };
  TM.mode = 'conn';
  TM.msg = 'Suche Raum ' + code + ' …';
  try {
    const peer = new Peer(undefined, window.BIOSTORM_PEER || {});
    NET.peer = peer;
    peer.on('open', () => guestConnect());
    peer.on('disconnected', () => {
      try {
        if (NET && NET.peer == peer && !peer.destroyed) peer.reconnect();
      } catch (e) {}
    });
    peer.on('error', e => {
      // Beim Wiederverbinden ist "nicht gefunden" normal (Gastgeber meldet sich gerade neu an): weiter versuchen
      if (NET && NET.retry > 0) return;
      netFail(
        e.type == 'peer-unavailable'
          ? 'Raum ' + code + ' nicht gefunden. Code prüfen?'
          : 'Fehler beim Beitreten (' +
              e.type +
              '). ' +
              (e.type == 'network' || e.type == 'server-error' ? HINT : '')
      );
    });
  } catch (e) {
    netFail('Fehler: ' + e.message);
  }
}
/** Gast: Verbindung zum Raum aufbauen (erstes Mal und bei jedem Wiederverbindungsversuch). */
function guestConnect() {
  const peer = NET.peer;
  if (peer.disconnected || peer.destroyed) return;
  const conn = peer.connect('biostorm-' + NET.code, { reliable: true, serialization: 'raw' });
  NET.conn = conn;
  conn.on('open', () => {
    if (NET.conn != conn) return conn.close();
    NET.on = true;
    NET.retry = 0;
    NET.lastIn = ''; // aktuelle Tasten gleich neu senden
    sfx('connect');
    TM.msg = 'Verbunden! Gleich geht es los …';
    // Eigene Hangar-Wahl als Pilot 2 mitteilen (Lackierung, Startwaffe; js/meta.js)
    conn.send(JSON.stringify({ t: 'hello', h: { paint: META.hangar.paint[1], wpn: META.hangar.wpn[1] } }));
  });
  conn.on('data', onData);
  conn.on('close', () => {
    if (!NET || NET.conn != conn) return;
    // Im Titel aufgeben, mitten im Spiel REJOIN_T Sekunden lang neu verbinden
    if (state == 'title' || !G) return netFail('Verbindung zum Gastgeber verloren.');
    if (!NET.retry) {
      NET.retry = REJOIN_T;
      NET.next = REJOIN_TRY;
      sfx('disconnect');
    }
    NET.on = false;
  });
}
/** Pro Bild beim Gast, solange die Verbindung weg ist: alle REJOIN_TRY Sekunden neu versuchen, nach REJOIN_T aufgeben. */
function guestRejoinTick(dt) {
  NET.retry -= dt;
  if (NET.retry <= 0) return netFail('Verbindung zum Gastgeber verloren.');
  if ((NET.next -= dt) > 0) return;
  NET.next = REJOIN_TRY;
  try {
    if (NET.conn) NET.conn.close();
  } catch (e) {}
  guestConnect();
}
/** Abstand der Ping-Nachrichten für die Anzeige der Antwortzeit (Sekunden). */
const NET_PING_T = 1;
/** Pro Bild bei Gastgeber und Gast: einmal pro Sekunde einen Ping mit Zeitstempel schicken (Antwort in onData). */
function netPingTick(dt) {
  if (!NET || !NET.on || !NET.conn || !NET.conn.open) return;
  NET.pingT = (NET.pingT || 0) - dt;
  if (NET.pingT > 0) return;
  NET.pingT = NET_PING_T;
  try {
    NET.conn.send(JSON.stringify({ t: 'ping', ts: performance.now() }));
  } catch (e) {}
}
/** Hinweis bei abgebrochener Verbindung (Gast: verbindet neu; Gastgeber: wartet), über allem anderen. */
function drawNetStatus() {
  if (!NET) return;
  const guest = NET.role == 'guest' && NET.retry > 0,
    host = NET.role == 'host' && NET.lost > 0 && !NET.on;
  if (!guest && !host) return;
  const s = Math.ceil(guest ? NET.retry : NET.lost);
  panel(W / 2 - 230, 20, 460, 54, '#ffb02e88');
  txt(guest ? 'Verbindung verloren · verbinde neu …' : 'Pilot 2 getrennt · warte auf Rückkehr …', W / 2, 44, 12, '#ffb02e');
  txt(s + ' s · Raum ' + NET.code, W / 2, 64, 13, '#93a8b2', undefined, 600);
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
/** Verarbeitet Nachrichten: in (Gast-Tasten), shop (Gast-Maus im Händler), s (Zustand), ev (Explosion, Partikel-Effekt, Ton), pause. */
function onData(raw) {
  let d;
  try {
    d = JSON.parse(raw);
  } catch (e) {
    return;
  }
  if (!NET) return;
  // Antwortzeit messen (Seitenleiste "Verbindung"): Ping sofort beantworten, Pong mit Zeitstempel auswerten
  if (d.t == 'ping') {
    if (NET.conn && NET.conn.open) NET.conn.send(JSON.stringify({ t: 'pong', ts: d.ts }));
    return;
  }
  if (d.t == 'pong') {
    const rtt = performance.now() - d.ts;
    // geglättet, damit die Anzeige nicht bei jedem Ausreißer springt
    NET.rtt = NET.rtt == null ? rtt : NET.rtt * 0.7 + rtt * 0.3;
    return;
  }
  if (NET.role == 'host' && d.t == 'pause') {
    paused = !!d.v;
    PM.cur = 0;
  }
  if (NET.role == 'host' && d.t == 'in') {
    NET.rk = d.k || {};
    for (const k of 'udlrfb') if (d.k && d.k['p' + k]) NET.rp[k] = 1;
  }
  if (NET.role == 'host' && d.t == 'story') storyAct(d.a); // Gast blättert im Vorspann/Epilog (js/story.js)
  if (NET.role == 'host' && d.t == 'shop') shopMouse(1, d.j | 0, d.b, d.s);
  if (NET.role == 'host' && d.t == 'map' && state == 'map') mapMouse(1, d.j | 0, d.v); // Sternenkarte (js/starmap.js)
  // Hangar-Wahl des Gastes für Pilot 2: Lackierung immer, Startwaffe nur ganz am Anfang des Laufs
  if (NET.role == 'host' && d.t == 'hello' && G && G.players[1] && d.h) {
    const p = G.players[1];
    if (PAINTS[d.h.paint]) p.paint = d.h.paint | 0;
    if (WPN[d.h.wpn] && !G.level && (G.t || 0) < 3) p.wpn = d.h.wpn; // G.t fehlt noch während des Vorspanns
  }
  if (NET.role == 'guest' && d.t == 's') {
    state = d.st;
    paused = d.pa;
    SC = d.SC;
    WK = d.WK;
    G = d.G;
    if (G) {
      (G.pb || []).forEach(b => (b.o = G.players[b.o]));
      PAL = curSec();
    }
    setSong(d.mu);
    for (const e of d.ev) {
      if (e[0] == 'x' && G) explode(e[1], e[2], e[3], e[4], e[5], e[6]);
      else if (e[0] == 'f' && G) pfxFromNet(e);
      else if (e[0] == 's') sfx(e[1], e[2]);
      else if (e[0] == 'b') badgeLocal(e[1]); // Abzeichen auch im Browser des Gastes (js/meta.js)
    }
  }
}
/** Gastgeber: schickt ~30-mal pro Sekunde den Spielzustand (gerundet; Partikel entstehen beim Gast selbst, js/particles.js). */
function sendSnap() {
  if (!NET.conn || !NET.conn.open) return;
  const ev = NET.ev;
  NET.ev = [];
  NET.conn.send(
    JSON.stringify({ t: 's', st: state, pa: paused, SC, WK, mu: song, G, ev }, (k, v) =>
      k == 'o' && v && typeof v == 'object' ? v.i : typeof v == 'number' ? Math.round(v * 10) / 10 : v
    )
  );
}
/** Gast: rechnet nichts selbst, schickt nur Tasten und zeichnet den empfangenen Zustand. */
function guestTick(dt) {
  tt += dt;
  if (!KEYCAP) {
    if (pr(BIND.glob.music)) musicOn = !musicOn;
    if (pr(BIND.glob.fs)) toggleFS();
  }
  if (NET.retry > 0) guestRejoinTick(dt);
  if (state == 'play' || state == 'shop' || state == 'map') pauseLogic();
  else if (state == 'story') storyGuestKeys(); // Esc überspringt hier die Story statt das Spiel zu verlassen
  else if (state != 'title' && MI().back) return netFail('Spiel verlassen.');
  if (state == 'title') SC += 40 * dt;
}
