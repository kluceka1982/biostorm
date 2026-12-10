# Biostorm · Projektregeln

Vertikal scrollender Koop-Space-Shooter (Genre-Vorbild Xenon 2, aber alle Namen, Grafiken und Musik eigen). Spiel zweisprachig: Englisch (Standard) und Deutsch, umschaltbar im Optionsmenü. Code-Kommentare: Deutsch. README und GitHub-Beschreibung: nur Englisch.

## Sprachen
- Texte im Code auf Deutsch schreiben; `txt()`, `wrap()` und die Seitenleisten übersetzen automatisch über `tr()` aus `js/i18n.js`.
- Jeden neuen sichtbaren Text in `I18N` (fest) oder `I18N_PAT` (mit Zahlen/Namen) in `js/i18n.js` eintragen. Texte direkt im DOM selbst mit `tr()` übersetzen.

## Technik (nicht brechen)
- Reines HTML/CSS/JS, kein Build, keine Abhängigkeiten außer `lib/peerjs.min.js` und `lib/pixi.min.js` (PixiJS 8, WebGL).
- Muss per Doppelklick (file://) laufen: klassische `<script>`-Tags in fester Reihenfolge (siehe `index.html`), keine ES-Module, kein fetch/XHR. Dateien werden über `<img>`, `<audio>` und `assets/manifest.js` geladen.
- Nie `getImageData` auf geladene Bilder oder Canvases, in die geladene Bilder gezeichnet wurden (file:// macht sie "tainted").
- WebGL darf über file:// keine Bilddateien lesen: Grafiken kommen beim Doppelklick aus `assets/packed.js` (Data-URLs). Nach jedem Austausch/Export einer PNG `node tools/pack.mjs` laufen lassen (macht `tools/export.mjs` automatisch).
- Alle Skripte teilen den globalen Scope; neue globale Namen vorher auf Kollisionen prüfen.

## Struktur
- `index.html` · `css/style.css` · `lib/pixi.min.js` → `js/`: core → controls → i18n → audio → game → boss → player → weapons → shop → starmap → gfx → sprites → particles → backgrounds → render → sector → sectorart → mapart → heartart → terrain → mode7 → bonus → frost → grave → heart → events → forge → void → coop → coopfly → feedback → ui → titlemenu → logo → intro → credits → storyart → story → meta → school → net → `assets/manifest.js` → `assets/packed.js` → assets → main.
- Zwei Canvases: `#lo` WebGL-Bühne von PixiJS (js/gfx.js), `#g` 2D-Overlay für Text/HUD/Menüs (scharf). Logik rechnet in 960×640, `lx()` halbiert auf Spielpixel.
- Welt zeichnen nur über die `gx*`-Funktionen aus `js/gfx.js` (gxImg, gxRect, gxLine, gxGlow, gxHeat, gxWave, gxGroup, gxMode7 …), Bild für Bild zwischen `gxBegin()` und `gxEnd()` in `frame()`. Welt 480×320 Spielpixel mit Pixeldichte `PXS` (2): Sprites werden doppelt fein erzeugt (`canvas._res`).
- Lichter, Bloom, Hitzeflimmern und Druckwellen nur bei Grafik "Modern"; "Klassisch" muss ohne sie gut aussehen.
- Hintergründe und Wandtexturen entstehen in `js/backgrounds.js` (periodisches Rauschen, damit der Mode-7-Boden in beide Richtungen nahtlos kachelt), in doppelter Pixeldichte (960 breit). Nach Änderungen `node tools/export.mjs backgrounds/` und `textures/`.
- Sektor-Inhalte (eigene Gegnerarten, Hindernisse `G.ob`, Ereignisse, Mini-Bosse, Elite) stehen in `js/sector.js` und hängen über kleine Haken in game/main/render/ui. Neue Sektor-Gegner dort eintragen und im Wellenskript `WAVES` (js/game.js) einplanen.
- Sektoren ab v0.4.4 haben eigene Dateien (`js/frost.js` Frostschweif, `js/grave.js` Schiffsfriedhof, ab v0.4.13 `js/forge.js` Glutschmiede und `js/void.js` Singularität, beide nach events.js geladen, weil sie `EV2` erweitern) und hängen sich über `SEC_EXT` (js/sector.js) und `BOSS_EXT` (js/boss.js) ein; ein weiterer Sektor macht es genauso (Gegner, Ereignis, Mini-Boss, Boss, Bonus-Etappe in einer Datei).
- Jeder Sektor hat zwei Ereignisse (Phil, 2026-12-10): "event" (in sector.js bzw. der Sektordatei) und "event2" (alle in `js/events.js`, `EV2`), beide im Wellenskript eingeplant, mit eigener Stimmung (Licht, Wetter) und einer spürbaren Mechanik. Neue Ereignisse bringen sich dem Balance-Bot (`danger()` in tools/balance.mjs) bei.
- Grafik der Sektoren Frostschweif (`ice`), Schiffsfriedhof (`grave`), Glutschmiede (`forge`) und Singularität (`void`) sowie Sternenkarten-Symbole (`map_*`) entsteht in `js/sectorart.js` (nur Sprites, keine Spiellogik); ihre Hintergründe/Wände in `js/backgrounds.js`, Musik `lv4`–`lv7`/`map` in `js/audio.js`. Das Aussehen der Sternenkarte (Kulisse, Kern-Verderbnis, Wege, Orte, Schiffe) zeichnet `js/mapart.js`, die Logik bleibt in `js/starmap.js`.
- Levelbau (Engpass, Spaltwand, Slalom, Schranken, Felsinseln) steht in `js/terrain.js`, geplant im eigenen Bauplan `BAU` je Sektor (läuft parallel zu den Wellen, verlängert sie nicht). Bauteile liegen auf der Scrollstrecke `d = SC - y`; Engpass/Slalom formen `wallL`/`wallR`, die Spaltwand zeichnet `drawWalls`. Eingeklemmt unter einer Schranke = sofort ein Leben weg (Phil).
- Koop-Manöver im Flug (ab v0.4.16, Phil 2026-12-10) stehen in `js/coopfly.js`: je Sektor eine starke Koop-Mechanik und eine zweite aus einem Ereignis (`FLY_MECH`), zu zweit bleibt der alte Weg langsamer offen, allein gibt es einen Ersatz. Gelungene Manöver über `flyFeat(id)` melden (Abzeichen `sidebyside`, `flyall`, gespeichert in `META.fly`). Zustand in `G.fly`, Haken in terrain/sector/events/game/weapons/grave (Liste im Dateikopf). Globale Namen mit `fly`/`FLY_`; die Mini-Boss-Koop-Züge stehen getrennt in `js/coop.js` (`coop`/`COOP_`).
- Koop-Züge der Mini-Bosse (ab v0.4.17, Phil 2026-12-10) stehen in `js/coop.js`: je Mini-Boss ein Zug, der zu zweit Zusammenspiel braucht (Werte in `COOP_MINI`), der alte Weg bleibt langsamer offen, allein gibt es einen Ersatz. Haken: `coopUpd`/`coopHit`/`coopMiniDown`/`coopTrainHold` in sector.js, Zeichnen über `SEC_EXT.above`, Fangfeld in void.js, Schadensfaktor `e.dmgK` in main.js. Ein neuer Mini-Boss bekommt dort seinen Zug, einen Eintrag in `COOP_MINI` und ein Ziel in `miniGoal()` (tools/balance.mjs). Abzeichen `mini_duo`, `mini_all` (gespeichert in `META.minico`).
- Bonus-Etappen (Minispiele nach dem Boss, 60 s, Treffer = trudeln, Medaille) stehen in `js/bonus.js` (`BONUS_GAMES`). Ein Sektor wählt sie über `bonus: [...]` in `LV`; leere Liste = direkt weiter (letzter Sektor → Abspann). Objekte aus der Tiefe: Tiefe `z` von `BONUS_Z` (100) bis 0, Projektion mit `bonusProj()`.
- Wiederspielwert (Bestenliste, Abzeichen `BADGES`, Lauf-Aufträge `TASKS`, Hangar `PAINTS`/`START_WPN`, Speicherstand, Continues `CONTINUES`, Bossjagd, Bonus-Arcade) steht in `js/meta.js`, die Flugschule in `js/school.js`. Freischaltungen nur über Abzeichen und nur Aussehen/Startwaffe/Modi, nie stärkere Werte (Phil). Neue Abzeichen in `BADGES` eintragen und an einem kleinen Haken prüfen (`badgeGet`).
- Partikel (Funken, Rauch, Trümmer) nur über `js/particles.js` (`pfx*`), nie im Spielzustand `G`. Einmalige Effekte als Gastgeber mit `pfxNet()` auslösen (gehen als Ereignis an den Gast), dauerhafte in `pfxAmbient()` aus dem synchronisierten Zustand ableiten.
- `assets/`: alle Grafiken (PNG) und Sounds (WAV) als austauschbare Dateien; fehlt eine, erzeugt der Code sie selbst. Neue Grafik/neuer Sound: im Code erzeugen, in `manifest.js` eintragen, mit `node tools/export.mjs <teilpfad>` exportieren, `assets/README.md` aktuell halten.
- `tools/export.mjs` überschreibt `assets/`. Nicht blind laufen lassen, wenn eigene Dateien eingesetzt wurden.

## Spieldesign (bestätigt)
- 8 Sektoren auf 4 Ebenen, Karte 1-3-3-1 (Phil, 2026-12-10): Brutnest (Bio, fest) → Tiefenschlund (`deep`), Frostschweif (`ice`) oder Glutschmiede (`forge`) → Station Kerberos (Mech), Schiffsfriedhof (`grave`) oder Singularität (`void`) → Befallener Kern (Hive, fest), danach Sieg. Begrenzte Pfade: je Lauf fehlt jedem Ort der Ebene 1 eine Verbindung nach Ebene 2 (`G.cut`, `starCuts()`); nie gesäuberte Sektoren zeigt die Karte als Schatten mit Fragezeichen. Ein Lauf bleibt 4 Sektoren lang. Musik, Boss, Ebene (`layer`) und Schwierigkeitsstufe stehen in `LV` (js/core.js), der LV-Index ist die feste Sektornummer; Skalierung über `lvStep()` statt `G.level`. Gemeinsame Kasse, Händler zwischen Sektoren.
- Sternenkarte (js/starmap.js): nach jedem Sektor (Boss → Bonus → Karte → Händler) wählen die Spieler den nächsten Sektor, online per Abstimmung (uneinig = Zufall). Der gewählte Weg steht in `G.route`; Sektor immer über `curSec()`/`secIdx()`/`stageOf()` statt `LV[G.level]`. Kartenpunkte können ein Extra haben (`STAR_XTRA`), das nur +10 % Credits bringt.
- Bosse nur mit Taktik, Koop hilft, solo schaffbar: Mutterkern, Leviathan, Kryokoloss, Ambossfürst, Bastion-7, Totenadmiral, Horizontfresser, Schwarmherz.
- Singularität: Die Schwerkraft des Lochs zieht Schiffe und krümmt alle Schüsse, auch die eigenen (Phil, 2026-12-10).
- Endboss Schwarmherz (ab v0.4.10) steht in `js/heart.js` (drei Phasen: Reaktor/Kühlschläuche, zwei Hälften, nacktes Herz mit Herzschlag-Fenster und Fangranken), Grafik in `js/heartart.js`. Eigene Wände eines Bosses über `b.wall` → `bossWall()` (js/boss.js).
- Bosse und Mini-Bosse zeigen im Spiel keine Text-Hinweise, die man lesen muss: Taktik nur über Leuchten an Schwachstellen, Blinken, Bewegung und Klänge. Zeitfenster höchstens als schmaler Balken ohne Schrift.
- Musik: Titel, je Sektor eigene, ein gemeinsames Boss-Thema (Ausnahme: das Finale hat sein eigenes, `final` über `bossSong` in `LV`, Phil 2026-12-10), Bonus-Etappen, Händler, Sieg und Game Over getrennt. SFX für alles.
- Eingabe (Standard, alles umbelegbar): P1 WASD + Leertaste, Bombe Shift links; P2 Pfeile + Enter, Bombe Strg rechts; Gamepads (Standard-Mapping, Bombe B/○). Esc/P/Start Pause, F Vollbild, M Musik.
- Keine rechteckigen Rahmen/Kästen um oder unter den Schiffen.
- Treffer-Feedback und Rumble (ab v0.4.21, Phil 2026-12-10) stehen in `js/feedback.js`: leitet Treffer, Abschuss, Bombe und Boss-Ereignisse jedes Bild aus dem Spielzustand ab (läuft so bei Gastgeber und Gast gleich, ohne Netz-Ereignisse). Rumble lokal je Gamepad für seinen Piloten, online nur für das eigene Schiff; Option "Rumble" (Aus/Sanft/Voll, `FB_RUMBLE`). Neue spürbare Ereignisse dort in `FB_RUMBLE_FX` eintragen. Globale Namen mit `fb`/`FB_`.
- Bildschirmwackeln in allen Sektoren schwach und nur bei großen Ereignissen (Boss-Auftritt, Phasenwechsel, große Explosion, Pulsbombe): immer über `addShake()` (js/boss.js, ignoriert alles unter `SHAKE_MIN`), Auslenkung höchstens 2 Spielpixel (drawWorld in js/render.js). Kein Dauerwackeln.
- Tasten nie fest verdrahten: Spielaktionen über `BIND` aus `js/controls.js` (im Optionsmenü frei belegbar, gespeichert).
- Balance an einer Stelle: Wellen-Gegner über `BAL` und `ENEMY` (js/game.js), Händlerpreise in `ITEMS` (js/shop.js), Hauptwaffen, Module, Verbundschuss und Sektor-Wertung (`WPN`, `RATE`) in js/weapons.js. Upgrades eher teuer und nicht übermächtig halten.
- Balance-Änderungen mit `node tools/balance.mjs` nachmessen (ganzer Lauf, `rush`, `boss N`, `mini N`, dazu Erfüllungsquote der Aufträge; Bot-Zeiten × 1,5–2 ≈ Mensch). Bot wird kaum getroffen: Treffer/Tode nicht als Maß nehmen.
- Titelmenü (ab v0.4.14, Phil): Gruppen mit Pixel-Icons, Pilotenakte, Tastenhilfe und Einflug; Bausteine in `js/titlemenu.js` (`groupList`, `MENU_ICONS`, `drawPilotFile`, `drawHintBar`, `drawOnlineBox`). Neue Einträge in `TITLE_ITEMS`/`OPTION_ITEMS`/`EXTRA_ITEMS`/`PAUSE_ITEMS` bekommen `grp` und `ic`. Das Pausenmenü (`drawPause`, ab v0.4.15) nutzt dieselben Bausteine.
- Alle Menüs auch mit der Maus bedienbar: anklickbare Flächen beim Zeichnen mit `hot()` (js/ui.js) eintragen.
- Story (ab v0.4.24, Phil 2026-12-10): Vorspann (5 Bilder) vor dem allerersten normalen Lauf (`META.story`), Epilog (4 Bilder, Twist "ENDE?") nach jedem Sieg vor dem Abspann, beides auch unter Extras → Story (Epilog erst nach Abzeichen `win`). Ablauf/Szenen in `js/story.js` (Zustand `state = 'story'`, `STORY`, online gespiegelt in `G.sto`, Gast blättert über `{t:'story'}`), Sprites in `js/storyart.js`, Musik `prolog`/`epilog`, Tippgeräusch `type`. Piloten heißen Wolf (P1) und Rabe (P2, englisch Raven). Phils Abspanntext bleibt unangetastet.
- Spiel-Logo (ab v0.4.19, Phil): Pixel-Sprite `SP.logo` aus `js/logo.js` (befallenes BIO mit Auge, Stahl-STORM), gezeichnet mit `drawLogo()` im Titel, im Abspann und in der Kopfzeile (`#logoBar`, im Fenstermodus mittig über dem Spielfeld). Kein Schriftzug per `txt()` mehr als Logo.
- Seitenrahmen: Vollbild-Knopf `#fs` steht im Fenstermodus unten rechts in der Fußzeile (`.foot`), außerhalb des Spielfelds; die Versionsanzeige liegt im Canvas, beide überdecken sich nicht. Der Rand ums Spielfeld (ab v0.4.20, Phil) ist ruhig und nimmt die Sektorfarbe an (`--rim`/`--sp1` aus `LV`, gesetzt von `sideTheme()` in js/ui.js, Stil in css/style.css); nicht überladen. Das Spielfeld skaliert stufenlos (`fit()` in js/core.js).
- Seitenleisten (ab v0.4.20, Phil): Pilotenkarte(n), Sektorkarte (`sideInfo`, Strecke mit Marken über `sideTrack`) und Lauf-Karte (`sideRun`: Route, Aufträge, online Verbindung mit Ping aus `netPingTick`/`NET.rtt`).
- Hauptmenü zeigt unten rechts die Version (Klick öffnet die Änderungshistorie) und die Creator-Zeile "a bready game experiment - Glowishcoding 2026".

## Online
- PeerJS, Raumcode `biostorm-XXXXX`. Gastgeber rechnet, Gast schickt Eingaben, ~30 Snapshots/s plus Ereignisse. Jeder darf pausieren (synchron).
- Claude-Artifacts sperren WebRTC: online nur lokal oder auf einer Webseite testen.

## Versionierung
- Version steht in `VERSION` in `js/core.js` (Semantic Versioning, im Spiel mit "v" davor, z. B. v0.3.3). Phil hat am 2026-12-10 auf ein langsameres Schema umgestellt (0.10.0 wurde zu 0.3.3).
- Jede Änderung, die gepusht wird, zählt den Patch hoch (0.3.3 → 0.3.4), egal ob Fehlerbehebung oder neues Feature.
- Minor (0.3.x → 0.4.0) nur für einen großen Meilenstein, den Phil festlegt (z. B. ein fertiges Etappenziel). Major (1.0.0) erst beim fertigen Spiel.
- Parallele Threads: vor dem Push pullen und die nächste freie Patch-Nummer nehmen.
- Dazu einen Eintrag oben in `CHANGELOG` (`js/core.js`, deutsch, Übersetzung in `I18N`) und im Changelog der `README.md` (englisch).

## Arbeitsweise
- Code immer sauber und gut kommentiert halten (Phil): lesbare Zeilen statt gequetschter Einzeiler, sprechende Namen, deutsche Kommentare zu jeder Datei, jeder Funktion und jeder nicht offensichtlichen Rechnung.
- Vor Push oder PR fragen (Push auf `main` ist freigegeben).
- Nach Änderungen per file:// testen (Konsole fehlerfrei) und den Ordner beim Nutzer aktualisieren.
- Starttest vor jedem Push (Phil, 2026-12-10): nach dem Pullen/Rebasen `node tools/starttest.mjs` laufen lassen (Doppelklick und http wie GitHub Pages, Intro überspringen, Hauptmenü, kurz spielen). Nur pushen, wenn er "OK" meldet. Hintergrund: v0.4.7 zeigte nur den leeren Hintergrund, weil der Titel auf `G` (dort null) zugriff.
