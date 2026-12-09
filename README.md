# Biostorm

Vertikal scrollender Koop-Space-Shooter für den Browser. Reines HTML/JavaScript ohne Build.

## Spielen

`index.html` im Browser öffnen (Doppelklick reicht).

- **1** ein Pilot, **2** zwei Piloten an einer Tastatur
- **3** Online-Spiel hosten (zeigt einen Raumcode), **4** online mit Raumcode beitreten
- Pilot 1: WASD + Leertaste · Pilot 2: Pfeiltasten + Enter / Num 0
- Gamepads (Xbox, PlayStation, Switch Pro): Stick/Steuerkreuz, untere Taste feuert, Start pausiert
- **P** Pause · **M** Musik an/aus

## Online-Koop

Peer-to-Peer über [PeerJS](https://peerjs.com) (MIT, `peerjs.min.js` liegt im Repo). Der öffentliche PeerJS-Server
vermittelt nur den Verbindungsaufbau, danach laufen die Daten direkt zwischen den Browsern.
Der Gastgeber rechnet das Spiel, der Gast schickt nur seine Eingaben und bekommt ~30 Zustände pro Sekunde.

In der Claude-Artifact-Vorschau ist WebRTC gesperrt, online geht nur aus der lokalen Datei oder von einer Webseite (z. B. GitHub Pages).
