# Biostorm

Vertikal scrollender Koop-Space-Shooter für den Browser. Reines HTML/JavaScript ohne Build.

## Spielen

`index.html` im Browser öffnen (Doppelklick reicht).

- Menü mit Pfeilen/WASD/Stick, Feuer bestätigt (Kurzwahl 1–4)
- **3** Online-Spiel hosten (zeigt einen Raumcode), **4** online mit Raumcode beitreten
- Pilot 1: WASD + Leertaste · Pilot 2: Pfeiltasten + Enter / Num 0
- Gamepads (Xbox, PlayStation, Switch Pro): Stick/Steuerkreuz, untere Taste feuert, Start pausiert
- **Esc/P/Start** Pause-Menü (online für beide) · **F** Vollbild · **M** Musik

## Ordner

```
index.html        Startseite (Doppelklick)
css/              Layout
js/               Spiellogik, je Thema eine Datei
lib/              PeerJS für Online-Koop
assets/           alle Grafiken und Sounds als Dateien (austauschbar, siehe assets/README.md)
tools/            Export-Werkzeug, das assets/ neu erzeugt
CLAUDE.md         Projektregeln
```

## Online-Koop

Peer-to-Peer über [PeerJS](https://peerjs.com) (MIT, liegt in `lib/`). Der öffentliche PeerJS-Server
vermittelt nur den Verbindungsaufbau, danach laufen die Daten direkt zwischen den Browsern.
Der Gastgeber rechnet das Spiel, der Gast schickt nur seine Eingaben und bekommt ~30 Zustände pro Sekunde.

In der Claude-Artifact-Vorschau ist WebRTC gesperrt, online geht nur aus der lokalen Datei oder von einer Webseite (z. B. GitHub Pages).
