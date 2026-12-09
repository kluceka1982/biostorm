# Grafiken und Sounds austauschen

Alles, was das Spiel zeigt oder abspielt, liegt hier als Datei. Eine Datei ersetzen heißt:
gleiche Datei mit gleichem Namen überschreiben, Seite neu laden. Fertig.

Fehlt eine Datei oder lässt sie sich nicht laden, nimmt das Spiel automatisch die eingebaute Version.
Welche Datei wofür steht, steht in `manifest.js` (dort kann man auch Dateinamen ändern).

## Grafiken (PNG mit Transparenz)

| Ordner | Inhalt | Größe |
|---|---|---|
| `sprites/` | Schiffe, Gegner, Bosse, Pickups, Händler | wie die vorhandene Datei, siehe unten |
| `backgrounds/` | Parallax-Ebenen je Sektor: `far` (hinten), `mid`, `fg` (vorn, über allem) | 480 breit, 640 hoch (`fg` 960), oben und unten nahtlos kachelbar |
| `textures/` | Wandmaterial je Sektor | 64 × 96, in alle Richtungen nahtlos kachelbar |

- **Auflösung:** Die Spielwelt ist 480 × 320 Pixel groß und wird hochskaliert. Ein Sprite-Pixel ist also ein Bildschirm-Pixel der Welt. Für den SNES-Look bitte ohne Weichzeichnung (Anti-Aliasing) zeichnen.
- **Mehrere Bilder (Frames):** liegen nebeneinander in einem Streifen, alle gleich breit. Beispiel `ship_p1.png` = 5 Frames à 18 × 20 (Kippen links … gerade … rechts), `enemy_dart_bio.png` = 16 Drehrichtungen à 12 × 12, `fx_explosion.png` = 7 Frames à 24 × 24, `pickup_credit.png` = 4 Frames à 6 × 8. Die Anzahl steht in `manifest.js` unter `frames`.
- **Andere Größe:** geht, das Bild wird dann größer oder kleiner gezeichnet. Die Trefferzonen stehen aber im Code und bleiben gleich. Bei deutlich größeren Sprites sag Claude Bescheid, dann werden sie angepasst.
- **Licht:** Die eingebauten Sprites sind von oben links beleuchtet. Der weiße Treffer-Blitz und der Schatten werden automatisch aus deinem Bild erzeugt.

## Sounds und Musik

| Ordner | Inhalt |
|---|---|
| `sfx/` | Soundeffekte, kurz, ohne Stille am Anfang |
| `music/` | `title`, `lv0`–`lv2` (Sektor 1–3), `boss`, `shop`, `over` (Game Over), `win` (Sieg) |

- **Formate:** WAV, MP3 oder OGG. Bei einem anderen Format als WAV die Endung in `manifest.js` anpassen.
- **Musik** läuft in Schleife. Für einen sauberen Übergang sollte das Ende nahtlos an den Anfang passen. MP3 oder OGG spart viel Platz.
- **Lautstärke:** Spieler stellen Musik und Effekte im Optionsmenü ein (gespeichert). Eigene Dateien bitte kräftig aussteuern
  (Spitzen knapp unter 0 dB), denn der Browser kann eine Datei nicht lauter als 100 % abspielen. Die eingebauten Effekte
  sind über `SFX_TRIM` in `js/audio.js` aufeinander abgestimmt, Musik liegt bei etwa −17 dB RMS.
- **Musikwechsel:** Stücke blenden in 1,4 s weich ineinander über, in der Pause wird die Musik leiser.
- **Effekte im Code:** `SOUND.play('name')` (Namen: `SOUND.names()` in der Browser-Konsole). Neue Effekte als Rezept in
  `SFX` in `js/audio.js` eintragen, hier im Manifest aufnehmen und mit `node tools/export.mjs sfx/` erzeugen.

## Alles neu erzeugen

`node tools/export.mjs` schreibt die eingebauten Grafiken und den Synthesizer-Sound neu in diesen Ordner
(braucht Node.js und Playwright). **Achtung:** überschreibt eigene Dateien. Nur einen Teil erzeugen: `node tools/export.mjs music/`
