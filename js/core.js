/* Biostorm · Grundlagen: Canvas, Fenstergröße, Vollbild, Hilfsfunktionen, Sektoren, Tastatur und Gamepads */
/** Spielversion (Semantic Versioning: MAJOR.MINOR.PATCH). Bei jeder Veröffentlichung hochzählen, siehe CLAUDE.md. */
const VERSION = '0.5.5';
/**
 * Änderungshistorie, neueste Version zuerst. Erscheint im Fenster hinter der Versionsnummer im Hauptmenü.
 * Einträge auf Deutsch schreiben und die englische Fassung in I18N (js/i18n.js) eintragen.
 */
const CHANGELOG = [
  {
    v: '0.5.5',
    date: '2026-12-12',
    notes: [
      'Herzschlag (Sektor 1) bedrohlicher: kommt jetzt dreimal im Brutnest statt einmal und wird jedes Mal stärker (tieferer Einzug, schnellerer Takt), die Schläge eines Ereignisses wachsen an, eine pochende rote Linie zeigt vorher, wie weit die Wand gleich rückt, der Rand wird dunkler. Engpass, Slalom und Spaltwand lassen dabei immer einen Weg offen (vorher konnte die Spaltwand mit dem Herzschlag einen Gang fast schließen), am Slalom-Zahn pocht nur die Gegenseite'
    ]
  },
  {
    v: '0.5.4',
    date: '2026-12-12',
    notes: [
      'Brutsäcke der Brutmutter deutlich größer und besser zu sehen: matt rot im Dunkeln, aufblähend beim Anschwellen, leuchtend orange-weiß mit Ring. Wer einen dunklen Sack trifft, sieht und hört es: Der Sack krampft, eine graue Kruste wächst darüber, ein Ring läuft nach außen, dunkle Sporen stieben heraus, dazu ein absterbendes Brummen'
    ]
  },
  {
    v: '0.5.3',
    date: '2026-12-12',
    notes: ['Brutmutter allein: Öffnet sie sich von selbst, richten Treffer nur noch halben Schaden an. Der Takt der Brutsäcke ist damit allein der deutlich schnellere Weg']
  },
  {
    v: '0.5.2',
    date: '2026-12-12',
    notes: [
      'Brutmutter (Sektor 1) zäher, ihr Zug entscheidet jetzt auch allein: Die Brutsäcke leuchten im Takt, nur leuchtend getroffen reißt sie auf (dunkel getroffen versiegeln sie), sie öffnet sich nur noch selten und kurz von selbst, und nur die Säcke selbst sind verwundbar. Zu zweit blockiert Streufeuer auf beide Säcke den Partner nicht mehr. Schwarmnadeln lenken bei Brutmutter und Feuerwalze auf die Schwachstellen statt auf den Panzer'
    ]
  },
  {
    v: '0.5.1',
    date: '2026-12-12',
    notes: ['App-Symbol auch als Windows-Symbol (Phil): favicon.ico für den Browser-Tab (16, 32, 48 px) und biostorm.ico (16 bis 256 px) für eine Verknüpfung auf dem Desktop, beide im Ordner icons. In kleinen Größen zeigt es nur das Schiff, groß, ohne Ring']
  },
  {
    v: '0.5.0',
    date: '2026-12-12',
    notes: [
      'Meilenstein v0.5.0 (Phil): Alle geplanten Schritte sind fertig. Neu seit v0.4.46: Resonanz als dritter Knopf mit Gleichklang-Klinge zu zweit, Koop-Training unter Extras, Mausempfindlichkeit und analoger Gamepad-Stick, abgestimmte Aufträge und Bossjagd mit sechs zufälligen Bossen, Dev-Modus zum Testen und die Smartphone-Version mit Touch-Stick und App-Symbol',
      'Barrierefreiheit und Leistungsfeinschliff sind vorerst gestrichen (Phil)'
    ]
  },
  {
    v: '0.4.56',
    date: '2026-12-12',
    notes: ['Handy: Der Touch-Stick sitzt weiter innen und etwas höher, so bleibt mehr Platz zum Rand des Handys (Phil)']
  },
  {
    v: '0.4.55',
    date: '2026-12-12',
    notes: [
      'Smartphone und Tablet (Schritt 7): Im Querformat füllt das Spielfeld den ganzen Bildschirm, hochkant bittet ein Hinweis ums Drehen. Gesteuert wird mit einem festen Stick unten links (solange der Daumen darauf liegt, feuert das Schiff), rechts Knöpfe für Bombe und Resonanz, oben Pause und Vollbild. Option Touch-Seiten für Linkshänder. Schild, Leben, Bomben und Punkte stehen oben im Spielfeld, Menüs werden angetippt, der Raumcode kommt über die Bildschirmtastatur. Das Handy vibriert bei Treffern (Option Rumble, nicht auf iPhones). Über GitHub Pages lässt sich das Spiel als App auf den Startbildschirm legen und läuft dann randlos und offline'
    ]
  },
  {
    v: '0.4.54',
    date: '2026-12-12',
    notes: [
      'Dev-Modus zum Testen (Phil), nur lokal per Doppelklick oder eigenem Server mit ?dev in der Adresse: neuer Punkt Dev im Hauptmenü mit Sprung in jeden Sektor (Wellen, Mini-Boss, beide Ereignisse, Boss, Bonus-Etappe, Händler, Sternenkarte), Cheats (unverwundbar, volle Kanone, unendlich Bomben, Resonanz voll, Spieltempo, Startkasse, Startwaffe), Trefferzonen und Info-Zeile, Story und Abspann sowie Fortschritt freischalten oder zurücksetzen. Im Spiel ein Dev-Untermenü in der Pause. Läufe mit Cheats zählen nicht'
    ]
  },
  {
    v: '0.4.53',
    date: '2026-12-11',
    notes: [
      'Bossjagd mit sechs zufälligen Bossen (Phil): Jeder Lauf fliegt das Brutnest, je zwei zufällige Sektoren der Ebenen 1 und 2 (leichtere zuerst) und den Befallenen Kern, statt alle zwölf am Stück. Die Bossjagd-Aufträge sind an die kürzere Strecke angepasst (drei Bosse ohne Pulsbombe, zwei Bosse unter 60 Sekunden, Gold in zwei Boss-Wertungen, Resonanz 6-mal bzw. zu zweit 12-mal)'
    ]
  },
  {
    v: '0.4.52',
    date: '2026-12-11',
    notes: [
      'Bossjagd und Aufträge abgestimmt (Schritt 6): Die Bossjagd hat eigene Aufträge (sechs Bosse ohne Pulsbombe, drei Bosse unter 60 Sekunden, Gold in drei Boss-Wertungen, Resonanz zünden, neu: einen Boss ohne Treffer), Gold ist dort wieder möglich (Pulsbomben statt Kombo in der Wertung), die Reihenfolge der zwölf Bosse folgt den gemessenen Bosszeiten (Kryokoloss nicht mehr an dritter Stelle). Im Lauf strenger: sechs Elite-Gegner, zwei Bosse unter 45 Sekunden, zu zweit Resonanz 40-mal'
    ]
  },
  {
    v: '0.4.51',
    date: '2026-12-11',
    notes: [
      'Gamepad-Stick jetzt analog (Phil): leicht gekippt fliegt das Schiff langsam, voll gekippt mit dem gewohnten Höchsttempo, schräg genauso schnell wie gerade. Neue Option Stick-Totzone (Klein / Mittel / Groß, Standard Mittel) gegen Wandern alter Sticks. Steuerkreuz, Tastatur und Menüs bleiben wie bisher, online geht der Stickwert des Gastes mit'
    ]
  },
  {
    v: '0.4.50',
    date: '2026-12-11',
    notes: [
      'Neue Option Mausempfindlichkeit (Optionen → Eingabe): fünf Stufen von Sehr langsam bis Sehr schnell, Standard Normal wie bisher; links/rechts stuft ab und auf. Das Schiff fliegt nie schneller als mit Tasten, höhere Stufen brauchen nur weniger Mausweg. Optionsliste rückt etwas enger zusammen'
    ]
  },
  {
    v: '0.4.49',
    date: '2026-12-11',
    notes: [
      'Koop-Training als eigener Punkt unter Extras (Phil): Die vier Koop-Übungen aus v0.4.48 sind aus der Flugschule herausgelöst, die Flugschule ist wieder kurz (zu zweit 6 Stationen). Das Koop-Training läuft zu zweit oder allein mit Solo-Ersatz und zählt nicht für das Abzeichen Flugschüler'
    ]
  },
  {
    v: '0.4.48',
    date: '2026-12-11',
    notes: [
      'Flugschule: vier neue Koop-Übungen nach dem Energieband. Doppeltreffer (zwei Knoten fast gleichzeitig treffen, zu zweit jeder einen), Halten und holen (einer hält das Schott per Beschuss offen, der andere holt den Kern), Köder und Schütze (einer lockt die Panzerattrappe, dann klappt sie für den Partner auf) und Band als Anker (verbunden spürt man den Sog kaum, am Rand verschlingt er die Lichtkörner wieder)',
      'Jede Übung nennt, wo das Muster später wiederkommt (Sektoren und Mini-Bosse). Allein laufen alle vier mit dem Solo-Ersatz wie im Spiel: längeres Fenster, länger offenes Schott, Ladeschuss knackt den Panzer, schwächerer Sog'
    ]
  },
  {
    v: '0.4.47',
    date: '2026-12-11',
    notes: [
      'Neuer dritter Knopf: Resonanz. Abschüsse (mehr mit hoher Kombo) und Schaden an offenen Schwachstellen eines Bosses füllen die Resonanz-Leiste jedes Piloten; ist sie voll, zündet der Knopf 4 Sekunden Überladung: Die Hauptwaffe feuert 1,5-mal so schnell und der Ladeschuss ist sofort bereit. Ein Treffer halbiert die Leiste; zu zweit zählt jeder Abschuss mehr, weil man sich die Gegner teilt',
      'Gleichklang: Zünden beide Piloten innerhalb von 0,6 Sekunden, wird das Energieband zur Klinge (bis doppelte Reichweite), die Gegner zerschneidet und Gegnerkugeln löscht. Bosse und Mini-Bosse treffen nur die schnelleren Schüsse an offenen Schwachstellen, die Klinge schont sie, so bleiben Taktik und Koop-Züge Pflicht',
      'Tasten: Pilot 1 E, Pilot 2 Shift rechts (nicht mehr zweite Bombentaste), Gamepad Y/△ und LB/L1, Maus Mittelklick oder Seitentaste; alles umbelegbar, gespeicherte Belegungen bleiben gültig',
      'Leiste in den Seitenleisten, Ring ums Schiff wenn bereit, drei neue Klänge, Rumble, Station in der Flugschule, Auftrag "Resonanz 25-mal zünden", Abzeichen Gleichklang, Nachhall (Boss in der Überladung besiegen) und Weltenklang (Gleichklang in jedem der zwölf Sektoren) mit Lackierung Resonanz'
    ]
  },
  {
    v: '0.4.46',
    date: '2026-12-11',
    notes: ['Projektregeln und Code-Kommentare auf zwölf Sektoren nachgezogen (keine Änderung im Spiel)']
  },
  {
    v: '0.4.45',
    date: '2026-12-11',
    notes: [
      'Neuer Sektor Echogrotte (Ebene 1): ein hohler Kristall-Asteroid, in dem alles singt. Eigene Schüsse prallen an Kristall ab (Wände, Bildränder, Kristallbrocken, Spaltwand), höchstens dreimal, und treffen über Bande härter; beide Schiffe senden im Takt Sonarringe aus. Schallflatterer (nur im Sonar sichtbar), Stimmgabeltürme (Ringwellen, im leisen Halbtakt durchfliegen), Kristallschnecken (nach einem Treffer kurz weich) und Drusenaugen in der Wand (nur über Bande zu treffen)',
      'Ereignisse Resonanzbeben (Splitter regnen in Bahnen) und Stille (die Musik bricht ab, nur die Sonarringe zeigen die Grotte), Mini-Boss Kristallweber (Koop-Zug: die Zinken seiner Stimmgabel im Takt abwechselnd treffen), Boss Glockenwurm "Der singende Abgrund" (in den Liedpausen leuchten Risse, Schulterrisse nur über Bande, zu zweit gleichzeitig = Gleichklang), Koop-Manöver Klangdruse und Echopaar, Bonus-Etappe Klangtunnel, eigene Musik, Abzeichen Unberührt: Glockenwurm und Über Bande, Lackierung Amethyst'
    ]
  },
  {
    v: '0.4.44',
    date: '2026-12-11',
    notes: [
      'Neuer Sektor Sonnenkorona (Ebene 1): Flug dicht über einem sterbenden Stern, das Licht kommt von unten. Bei einer Sonneneruption rollt eine Strahlungswelle von unten über das Bild, nur der Schatten der Schildfelsen schützt (die Welle löscht auch Gegnerkugeln und versengt Gegner); Plasmaquallen, die sich teilen, Sonnensegler, die Schüsse schlucken, Fleckenminen und Kometenspeier',
      'Zweites Ereignis Magnetschlinge (Feldlinien legen sich als zähe, brennende Schlingen über das Feld), Mini-Boss Glutmotte (Koop-Zug Schattenwurf: einer fliegt dicht unter ihr, sie klappt die Flügel ein und der andere trifft den Leib), Boss Heliarch, "Der Sonnentrinker": trinkt über drei Rüssel aus dem Stern, Spiegelflügel werfen Schüsse zurück, sein Brennstrahl bleibt an Felsen hängen; ohne Rüssel erstickt er und zeigt den Kern. Neue Todesart Sonnenfinsternis',
      'Koop-Manöver Sonnenschirm (eine Hitzeschild-Platte zu zweit tragen, ihr Schatten schützt und die Welle lädt eine Lichtlanze) und Schattenbrücke (über das Energieband reicht der Schatten des Partners bis zu dir), Bonus-Etappe Sonnenwind, eigene Musik, Kartensymbol, Hintergründe, Abzeichen Unberührt: Heliarch und Schattenspringer, Lackierungen Korona und Sonnenfinsternis; Bossjagd und Abspann-Parade mit dem neuen Sektor'
    ]
  },
  {
    v: '0.4.43',
    date: '2026-12-11',
    notes: [
      'Neuer Sektor Vorläufergruft (Ebene 2): uralte Gruft unter einem toten Mond. Rundtore öffnen sich nur über Druckrunen (zu zweit beide gleichzeitig halten sprengt die ganze Mauer, allein eine Zeitrune), Wächterstatuen mit Blickkegeln bremsen und beschießen, wen sie sehen, und öffnen nur dann ihr Auge; Runendrohnen, Obelisken, Wächtermasken und Grabkäfer; Ereignisse Einsturz und Fluch der Wächter, Mini-Boss Skarabäuswächter (Strahl weit zur Seite locken), Boss Obsidiankoloss (Runensteine in der gezeigten Folge treffen, zu zweit paarweise), Bonus-Etappe Grabschacht, eigene Musik, Abzeichen und Lackierung'
    ]
  },
  {
    v: '0.4.42',
    date: '2026-12-11',
    notes: [
      'Neuer Sektor Trugbild-Bastion (Ebene 2 der Sternenkarte), eine Maschinenfestung, die der Schwarm übernommen hat. Regel des Sektors: Nur Echtes wirft einen Schatten. Holo-Wände zum Durchfliegen und Durchschießen neben echten, die blockieren; Spiegelschiffe, die die Bewegung eines Piloten spiegeln und nur beim Feuern verwundbar sind, Glitch-Drohnen mit flackernder Vorwarnung, Projektor-Türme, die Trugbilder anderer Gegner ins Feld werfen (ein Lichtfaden verrät sie), Scanner mit Suchkegeln',
      'Ereignisse Systemabsturz (Holo-Wände werden im Takt massiv, Gegnerkugeln frieren ein) und Spiegelsaal (die Mitte wird zum Spiegel, jeder Gegner bekommt ein Trugbild; spiegelbildlich fliegen bricht ihn), Mini-Boss Spiegelwächter mit drehbarem Spiegelschild (Koop: zwei Treffer aus zwei Winkeln zugleich), Boss Der Vielgesichtige, "Das Echo der Maschine": teilt sich in drei Körper; kreuzen sich die Peilstrahlen beider Piloten auf dem echten, ist er entlarvt, allein schafft das ein Ladeschuss. Neue Todesart Bildfehler',
      'Koop-Manöver Kreuzpeilung und Spiegelsaal, Bonus-Etappe Datenstrom (echte Pakete fangen, Fälschungen werfen keinen Schatten), eigene Musik, Kartensymbol, Hintergründe, Abzeichen Unberührt: Der Vielgesichtige und Kreuzpeilung, Lackierung Neonphantom; Bossjagd und Abspann-Parade mit dem neuen Sektor'
    ]
  },
  {
    v: '0.4.41',
    date: '2026-12-11',
    notes: [
      'Sternenkarte vorbereitet für zehn Orte (1-5-5-1): Reihen mit mehr Orten rücken enger zusammen, jeder Ort behält höchstens drei Wege zur nächsten Ebene. Vier neue Sektoren sind angelegt und erscheinen, sobald sie fertig sind: Sonnenkorona, Echogrotte, Vorläufergruft und Trugbild-Bastion'
    ]
  },
  {
    v: '0.4.40',
    date: '2026-12-10',
    notes: [
      'Neue Lizenz: Biostorm ist jetzt "Alle Rechte vorbehalten" (Copyright 2026 Philipp Kluck). Der Code bleibt einsehbar, Nutzung, Kopie, Änderung und Weitergabe nur mit schriftlicher Erlaubnis; PixiJS und PeerJS behalten ihre MIT-Lizenz'
    ]
  },
  {
    v: '0.4.39',
    date: '2026-12-10',
    notes: [
      'Hangar übersichtlicher und mit neuen Schiffsformen: Jeder Pilot hat eine eigene, deckende Bühne mit großem Schiff, alle Formen als Leiste und alle Lackierungen als Farbfelder (mit der Maus anklickbar, Gesperrtes zeigt sein Abzeichen). Sechs Schiffsformen, rein optisch, durch Abzeichen freigeschaltet: Sichel (Kurzer Prozess), Rochen (Bergungstrupp), Amboss (Feuerfest), Horizontsegler (Kurvenschütze), Wrackläufer (Zweite Welle), Sporenjäger (Schwarmbrecher). Online sieht der Partner Form und Lackierung'
    ]
  },
  {
    v: '0.4.38',
    date: '2026-12-10',
    notes: [
      'Mini-Bosse mit kleiner Boss-Bühne: Beim Erscheinen pulsiert der Rand rot, nach der Ankunft folgen ein Landestoß mit Druckwelle und ein kleiner Namenszug (z. B. GLETSCHERKRABBE, Mini-Boss). Im Kampf werfen sie Bodenschatten, haben eine Aura in ihrer Farbe und der Rand wird etwas dunkler. Beim Abschuss zerbrechen sie kurz: Sie zucken, blinken, Risse brechen auf, dann der Knall je nach Art (platzen, versinken, zerspringen, schmelzen, in sich zusammenfallen); die Wagen des Panzerzugs zerbrechen nacheinander'
    ]
  },
  {
    v: '0.4.37',
    date: '2026-12-10',
    notes: [
      'Mini-Bosse größer und bedrohlicher: Brutmutter mit Chitinbeinen und Fangfäden, Leitrochen mit Stachelschwanz und knisternden Schwingen, Panzerzug mit Geschützkuppeln (Lok und Schlusswagen mit Rammpflug), Säurespeier mit Hörnern und Säure-Fangarmen, Gletscherkrabbe mit Stelzbeinen und Eisnadelkamm, Abschleppkreuzer mit Kasematten, Feuerwalze mit Stachelreihen und Sichelklingen, Ereigniswächter mit Dornen und Scherbenring. Trefferzonen und Koop-Punkte angepasst'
    ]
  },
  {
    v: '0.4.36',
    date: '2026-12-10',
    notes: [
      'Endbosse bedrohlicher, Auftritt und Abgang dramatischer: In der Bosswarnung wird es dunkel, der Rand pulsiert rot und der riesige Schatten des Bosses zieht über die Piloten hinweg. Nach dem Dreh aus der Tiefe landet er mit Druckwelle, erwacht leuchtend, und sein Name steht mit Beinamen groß im Bild. Im Kampf dunkler Bildrand, Bodenschatten und eine eigene Aura je Boss (Blitze, Suchscheinwerfer, Eisnebel, Geisterlicht, Glut, Lichtschlucker). Abgang je Boss verschieden (platzen, versinken, zerspringen, schmelzen, Kernschmelze, in sich zusammenfallen): Risse brechen auf, Explosionen immer dichter, Weißglut, Zeitlupe, dann Blitz und Druckwelle. Neue Klänge für Landung und Schlussknall'
    ]
  },
  {
    v: '0.4.35',
    date: '2026-12-10',
    notes: [
      'Koop-Züge der Mini-Bosse bewusster: Brutsäcke und Bremsklötze der Feuerwalze leuchten nur kurz im Takt (dunkel getroffen versiegeln sie), die Brutmutter hält dabei inne und die Walze bremst; die Gletscherkrabbe packt nur, wer dicht unter sie fliegt (Eiskristall-Linie); der Ereigniswächter öffnet seine Lücke erst, wenn ein Ladeschuss ihn lockt'
    ]
  },
  {
    v: '0.4.34',
    date: '2026-12-10',
    notes: [
      'Finale eindringlicher: Vor dem Schwarmherz läuft eine kurze Sequenz (Stille, ein immer schnellerer Herzschlag, Adern wachsen ins Bild, der riesige Schatten des Herzens schiebt sich heran, Gebrüll). Der Reaktor rutscht danach in drei schweren Rucken an seinen Klauen herab, der Kern zündet, Namenszug. Eigene Finale-Musik in drei Teilen, die mit jeder Phase schneller und härter wird (150, 164, 176 BPM). Phasenwechsel mit Blitz und Druckwelle, langer Todeskampf: krampfende Herzschläge, Explosionen über das ganze Herz, Stillstand, greller Schlussknall'
    ]
  },
  {
    v: '0.4.33',
    date: '2026-12-10',
    notes: [
      'Mini-Bosse im Koop deutlich zäher: zu zweit dreifache Energie, der alte Weg richtet nur noch ein Drittel Schaden an, das Energieband trifft sie nicht mehr; der Koop-Zug entscheidet jetzt den Kampf (allein unverändert)'
    ]
  },
  {
    v: '0.4.32',
    date: '2026-12-10',
    notes: [
      'Bonus-Etappen mit Ringen (Strömungsritt, Glutlauf) leichter und klarer: Ringe fliegen langsamer heran und sind größer, eine Zielmarke auf der Ebene zeigt schon beim Auftauchen, wo man durchfliegen muss, und ein schrumpfender Anzeigering zeigt, wann. Blitze im Strömungsritt kündigen sich länger an und kommen seltener (zu zweit noch etwas seltener), Medaillen etwas leichter'
    ]
  },
  {
    v: '0.4.31',
    date: '2026-12-10',
    notes: ['Horizontfresser: neuer gekrümmter Zielschuss. Seine Bahn leuchtet vorher als Punktkette auf und folgt dem Piloten, dann fliegt eine Salve genau diese Kurve durch den Drall; zu zweit wechselt das Ziel']
  },
  {
    v: '0.4.30',
    date: '2026-12-10',
    notes: [
      'Nervensturm (Kern) deutlich langsamer: Die Impulsbänder mit der Lücke ziehen jetzt in knapp 5 Sekunden durchs Bild statt in gut 2 und kommen in größerem Abstand'
    ]
  },
  {
    v: '0.4.29',
    date: '2026-12-10',
    notes: [
      'Fehler behoben: Der Horizontfresser (Singularität) zog seine eigenen Kugeln in sein Loch zurück und war dadurch harmlos. Seine Kugeln drehen jetzt im Drall der Akkretionsscheibe nach außen und erreichen die Piloten auf gekrümmten Bahnen; kleine Löcher jagen schneller und länger'
    ]
  },
  {
    v: '0.4.28',
    date: '2026-12-10',
    notes: [
      'Online: Datenpakete vom Gastgeber rund ein Viertel kleiner (Listen als Tabelle, Wellenskript nur noch mit den Marken der Seitenleiste)',
      'Online: Stiller Verbindungsabbruch wird nach 8 Sekunden ohne Lebenszeichen erkannt, und der zurückkehrende Gast wird sofort wieder angenommen'
    ]
  },
  {
    v: '0.4.27',
    date: '2026-12-10',
    notes: ['Fehler behoben: Ein Continue im Bosskampf holte statt des eigenen Bosses das Schwarmherz samt Finale-Musik']
  },
  {
    v: '0.4.26',
    date: '2026-12-10',
    notes: [
      'Story mit mehr Luft: stille, schwarze Pausen vor und nach jedem Abschnitt (Vorspann, Start, Epilog, Twist), damit die Musik ausklingen kann',
      'Vorspann-Bilder jetzt je drei Takte lang, der letzte Takt atmet jeweils nur mit Dröhnen und Hall aus; der Epilog holt vor der Heimkehr-Melodie kurz Luft, der Twist läuft länger und blendet langsamer aus'
    ]
  },
  {
    v: '0.4.25',
    date: '2026-12-10',
    notes: [
      'Vorspann-Musik bedrohlicher und im Takt der Bilder: jedes Bild dauert genau zwei Takte, beim Start der Schiffe ein treibender Anlauf, der direkt in die Musik des ersten Sektors führt',
      'Story-Ende geteilt: Herz, Nester und Heimflug kommen vor den Credits, die Spore mit "ENDE?" als Szene nach den Credits',
      'Epilog-Musik erst feierlich und fröhlich, beim Twist nach den Credits düster mit Herzschlag im Takt der Spore, bis zur Stille ausgeblendet'
    ]
  },
  {
    v: '0.4.24',
    date: '2026-12-10',
    notes: [
      'Story-Vorspann vor dem ersten Lauf: fünf Pixel-Bilder mit einer kleinen 80er-SciFi-Geschichte um das Kerberos-System und die zwei Abfangjäger Wolf und Rabe, Text wie auf der Schreibmaschine, eigene Musik',
      'Story-Epilog nach dem Sieg, vor dem Abspann: vier Bilder vom Ende des Schwarms und dem Heimflug, mit einem Twist zum Schluss und eigener Musik',
      'Taste oder Klick zeigt den Text ganz bzw. blättert weiter, Esc überspringt; online sehen beide die Story gleichzeitig und jeder darf für beide weiterblättern',
      'Neu unter Extras: Story mit Vorspann und Epilog (Epilog nach dem ersten Sieg)'
    ]
  },
  {
    v: '0.4.23',
    date: '2026-12-10',
    notes: ['Logo in der Kopfzeile steht im Fenstermodus mittig über dem Spielfeld']
  },
  {
    v: '0.4.22',
    date: '2026-12-10',
    notes: [
      'Knackigerer Schildtreffer-Sound: heller Knacks, klirrender Schild und ein kurzer Schlag im Rumpf',
      'Bei wenig Schild (30 oder weniger) kommt ein leiser Warnpuls mit schwachem rotem Randschimmer, unter 15 schneller; online nur für das eigene Schiff'
    ]
  },
  {
    v: '0.4.21',
    date: '2026-12-10',
    notes: [
      'Deutlicheres Treffer-Feedback: Das Schiff blinkt mehrmals auf, ein Schildring platzt mit Funken, der Bildrand pulsiert kurz rot (online nur beim eigenen Schiff) und der Schildbalken in der Seitenleiste flackert',
      'Schildblase um das Schiff, solange es nach einem Treffer, dem Wiedereinstieg oder einer Pulsbombe unverwundbar ist',
      'Rumble am Gamepad (Xbox, PlayStation, Switch Pro), gestaffelt nach Ereignis: Wand, Treffer, Schild knapp, Abschuss, Pulsbombe, Boss-Auftritt und Boss-Explosion; zu zweit lokal pro Gamepad, online nur für das eigene Schiff',
      'Neue Option "Rumble" im Optionsmenü (Aus, Sanft, Voll), beim Umschalten mit kurzem Testpuls'
    ]
  },
  {
    v: '0.4.20',
    date: '2026-12-10',
    notes: [
      'Rahmen um das Spielfeld in der Farbe des laufenden Sektors: Lichthof, Sternenstaub außen, Stahlfassung mit Pixel-Eckwinkeln; beim Sektorwechsel gleitet die Farbe über',
      'Spielfeld skaliert stufenlos und füllt das Fenster, statt in halben Stufen viel schwarzen Rand zu lassen',
      'Neue Lauf-Karte in der Seitenleiste: Route der vier Ebenen, Aufträge mit Fortschritt und online die Verbindung (Empfangsbalken und Ping)',
      'Sektor-Fortschritt als Strecke mit Marken für Ereignisse, Mini-Boss und Boss'
    ]
  },
  {
    v: '0.4.19',
    date: '2026-12-10',
    notes: [
      'Neues Logo: Pixel-Schriftzug mit befallenem BIO (Adern, Schleimtropfen, ein blinzelndes Auge im O) und Stahl-STORM, im Titel, im Abspann und klein oben links',
      'Vollbild-Knopf sitzt im Fenstermodus jetzt unten rechts neben der Tastenhilfe'
    ]
  },
  {
    v: '0.4.18',
    date: '2026-12-10',
    notes: [
      'Online hosten und beitreten haben unten einen Zurück-Eintrag wie die anderen Untermenüs (Maus, Esc oder B/○); beim Hosten bricht jetzt auch B/○ ab'
    ]
  },
  {
    v: '0.4.17',
    date: '2026-12-10',
    notes: [
      'Koop-Züge der Mini-Bosse: Zu zweit hat jeder Mini-Boss eine Schwäche, die Zusammenspiel braucht (Brutsäcke gemeinsam treffen, Leitrochen durchs Energieband, Gletscherkrabbe als Köder, Bremsklötze der Feuerwalze, Panzerzug stauchen, Tauziehen am Haken, Ereigniswächter füttern und von der anderen Seite treffen, Säurespeier würgen lassen); der alte Weg bleibt langsamer offen, allein gibt es einen Ersatz',
      'Neue Abzeichen Doppelschlag und Eingeschworen, Lackierung Gespann'
    ]
  },
  {
    v: '0.4.16',
    date: '2026-12-10',
    notes: [
      'Koop-Manöver im Flug: Jeder Sektor hat zwei Mechaniken, die zu zweit Zusammenspiel verlangen (z. B. Membranknoten gleichzeitig treffen, Blitz durchs Energieband, gekreuzte Schalter beim Alarm, Lampenträger im Stromausfall, Schmiedepresse, Gegengewicht am Loch); allein gibt es einen Ersatz',
      'Neue Abzeichen Seite an Seite und Eingespielt, Lackierung Zwillingsstern'
    ]
  },
  {
    v: '0.4.15',
    date: '2026-12-10',
    notes: [
      'Pausenmenü im Stil des neuen Hauptmenüs: Überschrift mit Sektorname, Einträge mit Icons und Einflug, Aufträge als Tafel rechts, Tastenhilfe unten; Optionen in der Pause gegliedert wie im Titel'
    ]
  },
  {
    v: '0.4.14',
    date: '2026-12-10',
    notes: [
      'Hauptmenü neu gestaltet: Gruppen Spielen, Online und Mehr mit Pixel-Icons, Fortsetzen zeigt Sektor, Piloten und Continues, Tafel Pilotenakte mit Bestwert, Abzeichen, Bossen und Sektoren, Tastenhilfe für Tastatur oder Gamepad; Menüpunkte fliegen mit eigenem Klang ein, Optionen, Extras und Online-Bildschirm im selben Stil'
    ]
  },
  {
    v: '0.4.13',
    date: '2026-12-10',
    notes: [
      'Zwei neue Sektoren: Glutschmiede (Ebene 2, ein Lavamond) und Singularität (Ebene 3, ein Schwarzes Loch); die Sternenkarte zeigt jetzt alle acht Orte, ein Lauf bleibt vier Sektoren lang',
      'Begrenzte Pfade: In jedem Lauf ist nicht jeder Ort von jedem aus erreichbar; nie gesäuberte Sektoren liegen als Schatten mit Fragezeichen auf der Karte',
      'Glutschmiede: Schlackenkäfer, Funkenwerfer, Lavaschlangen und Hammerdrohnen; Ereignisse Lavaflut und Ascheregen, Mini-Boss Feuerwalze, Boss Ambossfürst (Kühlventile zerschießen, im Dampf schreckt er ab), Bonus-Etappe Glutlauf',
      'Singularität: Die Schwerkraft zieht an den Schiffen und krümmt alle Schüsse; Umkreiser, Linsenaugen, Riftlinge und Kollapssterne; Ereignisse Gravitationswelle und Zeitblase, Mini-Boss Ereigniswächter, Boss Horizontfresser (beide Anker gleichzeitig zerstören), Bonus-Etappe Schleuderbahn',
      'Neue Abzeichen (Unberührt: Ambossfürst und Horizontfresser, Feuerfest, Kurvenschütze), zwei neue Lackierungen, Bossjagd mit allen acht Bossen, beide Sektoren in der Abspann-Parade'
    ]
  },
  {
    v: '0.4.12',
    date: '2026-12-10',
    notes: [
      'Die Abzeichen Herzstillstand und Hand in Hand schalten die Lackierungen Herzblut und Lichtbogen im Hangar frei',
      'Im Abspann senkt sich über der Kern-Kulisse das besiegte Schwarmherz ins Bild und schlägt ein letztes Mal'
    ]
  },
  {
    v: '0.4.11',
    date: '2026-12-10',
    notes: [
      'Neuer Starttest (tools/starttest.mjs) vor jedem Push: startet das Spiel per Doppelklick und wie auf der Webseite und meldet jeden Fehler bis ins Hauptmenü und den ersten Flug'
    ]
  },
  {
    v: '0.4.10',
    date: '2026-12-10',
    notes: [
      'Finale neu: Das Schwarmherz kämpft in drei Phasen. Erst der riesige, überwucherte Reaktor mit Knochenklauen (drei Kühlschläuche kappen, jeder Herzschlag stößt einen Sporenring aus), dann zwei Hälften, deren Lichtbogen regelmäßig übers Feld fegt',
      'Phase 3: Das nackte Herz senkt sich herab und füllt den oberen Bildschirm. Die Kammer ist nur zwischen zwei Schlägen offen, der Takt wird immer schneller; Fangranken fesseln einen Piloten, der Partner schießt ihn frei (solo lösen sie sich nach 2 s). Im Todeskampf rücken Fleischwände heran',
      'Eigenes Boss-Thema für das Finale, Bossleiste zeigt die Phase als drei Rauten',
      'Kern bedrohlicher: Knochenrippen im Hintergrund, vor dem Boss pulsiert der Bildrand im immer schnelleren Herzschlag',
      'Neue Abzeichen Herzstillstand (Phase 3 ohne Treffer) und Hand in Hand (beide Reaktorhälften innerhalb einer Sekunde)'
    ]
  },
  {
    v: '0.4.9',
    date: '2026-12-10',
    notes: [
      'Grafik für die kommenden Sektoren Glutschmiede und Singularität: Gegner, Mini-Bosse, Ambossfürst und Horizontfresser, Hindernisse, Lava- und Akkretionsboden, Wände, Vordergrund und Kartensymbole',
      'Eigene Musik für beide Sektoren (Glutschmiede schwer mit Ambossschlägen, Singularität tief mit Schwerkraft-Puls und gedehnten Flächen) und neue Klänge: Zischen, Hammerschlag, Lava, Schwerkraftwelle, Sprung, Kollaps, Zeitblase',
      'Der Funkspruch beim Abflug auf der Sternenkarte ist wieder so laut wie die übrigen Effekte'
    ]
  },
  {
    v: '0.4.8',
    date: '2026-12-10',
    notes: [
      'Hauptmenü erscheint wieder: Der Herzschlag-Wandeinzug brach den Titelbildschirm ab, solange noch kein Spiel lief'
    ]
  },
  {
    v: '0.4.7',
    date: '2026-12-10',
    notes: [
      'Die Sektor-Wertung nach dem Boss blendet vor dem Sturzflug aus, damit der Sturzflug frei zu sehen ist; dafür bleibt sie eine Sekunde länger lesbar stehen'
    ]
  },
  {
    v: '0.4.6',
    date: '2026-12-10',
    notes: [
      'Sternenkarte neu gestaltet: Der Kern verseucht die Karte mit rotem Schein und Ranken, die mit jeder Ebene wachsen; zwei driftende Nebel-Ebenen, funkelnde Sterne und ein Holo-Raster um euren Ort',
      'Geschwungene Wege mit wandernden Lichtpunkten, Orte mit Schein und Umlaufring, eure Schiffe fliegen nach der Wahl den Weg entlang',
      'Beim Abflug ein Funkspruch mit Rauschen, das Ziel flackert wie ein gestörtes Signal'
    ]
  },
  {
    v: '0.4.5',
    date: '2026-12-10',
    notes: [
      'Jeder Sektor hat jetzt zwei spürbare Ereignisse: neu sind Herzschlag (Brutnest, die Wände ziehen sich im Takt zusammen), Gasstrudel (Tiefenschlund, zieht Schiffe und Kugeln an), Hüllenbruch (Kerberos, Sog und fliegende Trümmer), Nervensturm (Kern, Impulsbänder lähmen, nur eine Lücke ist sicher), Glatteis (Frostschweif, die Schiffe rutschen) und Magnetsturm (Schiffsfriedhof, ein wechselnder Pol zieht Schiffe, Kugeln und Schrott an)',
      'Gewebefeld legt Schleimpfützen und hat grünen Dunst, Alarm hat Drehlichter, Trümmerfeld hat Staub und Funkenregen; eigene Klänge für die neuen Ereignisse',
      'Balance-Bot kennt die Ereignisse; ganze Läufe über alle Wege nachgemessen'
    ]
  },
  {
    v: '0.4.4',
    date: '2026-12-10',
    notes: [
      'Sternenkarte: Nach jedem Sektor wählt ihr den nächsten (online stimmen beide ab), so nimmt jeder Lauf seinen eigenen Weg zum Kern; manche Kartenpunkte haben ein Extra für 10 % mehr Credits',
      'Neuer Sektor Frostschweif (statt Tiefenschlund): Splitterdrohnen, Frostspinner mit bremsenden Netzen, Spiegelkristalle werfen Schüsse zurück, Kometenbrocken zerfallen; Ereignis Eissturm, Mini-Boss Gletscherkrabbe, Boss Kryokoloss (nur Hitze taut den Eispanzer: Verbundschuss oder Ladeschuss), Bonus-Etappe Polarlicht-Ritt',
      'Neuer Sektor Schiffsfriedhof (statt Kerberos): Bergungsdrohnen mit Suchscheinwerfern, tote Geschütze fahren hoch, Treibminen, Enterkapseln; Ereignis Stromausfall, Mini-Boss Abschleppkreuzer mit Haken, Boss Totenadmiral (Kampf im Dunkeln: ein Pilot trägt den Scheinwerfer, Schwachstellen zeigen sich nur in seinem Licht), Bonus-Etappe Bergung',
      'Neue Abzeichen (Sternenatlas, Wagemut, beide neuen Bosse ohne Treffer), drei neue Lackierungen, Bossjagd mit allen sechs Bossen, Bestenliste zeigt den geflogenen Weg',
      'Beide Sektoren mit tools/balance.mjs an die Sektoren derselben Ebene angeglichen'
    ]
  },
  {
    v: '0.4.3',
    date: '2026-12-10',
    notes: [
      'Grafik und Musik für die kommenden Sektoren Frostschweif und Schiffsfriedhof vorbereitet (noch nicht spielbar): Gegner, Mini-Bosse, Bosse Kryokoloss und Totenadmiral, Hindernisse, Trümmer, Hintergründe und Wandtexturen',
      'Eigene Musikstücke für beide Sektoren und für die Sternenkarte, dazu Klänge für Eis, Wracks und die Karte',
      'Sektor-Symbole und Sternenhimmel für die kommende Sternenkarte'
    ]
  },
  {
    v: '0.4.2',
    date: '2026-12-10',
    notes: [
      'Aufträge neu abgestimmt: schwerere Ziele (400 Abschüsse, zwei Sektoren ohne Bombe, drei Waffenkapseln, 3000 Credits in der Kasse), dafür höhere Belohnungen von 200 bis 300 Credits',
      'Kombo-Auftrag x5 statt x6, Elite-Auftrag vier statt fünf Gegner',
      'Bossjagd: Startkasse 2000 statt 1500, passend zu den teureren Händlerpreisen; Aufträge dort nur noch schneller Boss, Wertung und Kasse',
      'Balance-Werkzeug misst jetzt auch die Bossjagd und wie oft und wann jeder Auftrag erfüllt wird'
    ]
  },
  {
    v: '0.4.1',
    date: '2026-12-10',
    notes: [
      'Neuer Mausmodus im Optionsmenü: "Nur Feuer" lässt Tastatur oder Gamepad lenken, die Maus schießt (Linksklick) und zündet die Bombe (Rechtsklick)',
      'Auch im Modus "Lenken + Feuer" lässt sich mit Tasten lenken und mit der Maus schießen: leichtes Zittern beim Klicken holt die Steuerung nicht mehr zur Maus, erst eine deutliche Bewegung'
    ]
  },
  {
    v: '0.4.0',
    date: '2026-12-10',
    notes: [
      'Etappe 4 Wiederspielwert: lokale Bestenliste (Top 10 für einen Piloten, zwei Piloten und Bossjagd, Top 5 je Bonus-Minispiel) mit Kürzel aus drei Zeichen',
      '20 Abzeichen als dauerhafte Herausforderungen; sie schalten im Hangar Lackierungen und die Startwaffen Lanze und Schwarmnadeln frei',
      'Je Lauf drei zufällige Aufträge mit Credits als Belohnung, zu sehen im Pausenmenü',
      'Neuer Modus Bossjagd (alle vier Bosse am Stück, frei nach allen Bossen) und Bonus-Arcade (erreichte Minispiele einzeln spielen) im Menü Extras',
      'Speicherstand je Sektor: Fortsetzen im Hauptmenü startet beim Händler. Nach Game Over 3 Continues je Lauf (ab Sektorbeginn oder Boss), die Punkte fallen auf 0',
      'Flugschule: kurze spielbare Einführung in Fliegen, Schießen, Pulsbombe, Ladeschuss und zu zweit das Energieband',
      'Online: bricht die Verbindung ab, wartet der Gastgeber pausiert bis zu 60 s und der Gast verbindet sich selbst neu',
      'Mitspieler mitten im Lauf: im Pausenmenü online einladen, lokal drückt Pilot 2 einfach Feuer'
    ]
  },
  {
    v: '0.3.15',
    date: '2026-12-10',
    notes: [
      'Maussteuerung: Ein Klick ins Spielfeld fängt die Maus ein, Bewegungen schieben das Schiff (nie schneller als mit Tasten), Linksklick halten feuert, Rechtsklick zündet die Bombe, Esc gibt die Maus frei und pausiert',
      'Im Optionsmenü wählbar, welcher Pilot die Maus nimmt (Aus, Pilot 1, Pilot 2); allein und online lenkt sie immer das eigene Schiff',
      'Tastatur und Gamepad bleiben parallel aktiv: eine Richtungstaste übernimmt sofort, die nächste Mausbewegung gibt die Steuerung zurück'
    ]
  },
  {
    v: '0.3.14',
    date: '2026-12-10',
    notes: [
      'Neuer Levelbau: je Sektor vier große Bauabschnitte, die mit dem Bild scrollen und aus derselben Textur wie die Wände bestehen',
      'Spaltwände teilen das Feld in zwei Gänge, Engpässe zwingen beide Piloten eng zusammen, Slalom-Wände führen im Zickzack',
      'Schranken quer über Gang oder Spur müssen aufgeschossen werden: wer unten eingeklemmt wird, verliert sofort ein Leben',
      'Jeder Sektor mit eigener Note: Membranen wachsen nach (Brutnest), Kristallriffe und treibende Felsinseln (Tiefenschlund), Panzertore (Kerberos), Schranken mit Nervenkernen als einziger Schwachstelle (Kern)',
      'Felsen und Stahlträger deutlich größer; Spaltwände und vorgeschobene Wände schlucken Schüsse beider Seiten'
    ]
  },
  {
    v: '0.3.13',
    date: '2026-12-10',
    notes: [
      'Härter nach Phils Spieltest: mehr Gegner (größere Formationen, Wellen kommen oft gespiegelt ein zweites Mal), schnelleres und dichteres Feuer',
      'Deutliche Steigerung von Sektor zu Sektor: Energie, Feuerrate, Kugeltempo und Gegnerzahl wachsen bis zum Kern stark an, Bosse ebenfalls etwas',
      'Tiefenschlund: Sturmrochen und Funkenquallen schießen auch gezielt, Gasblasen treiben auf die Piloten zu, größere Schwärme',
      'Langsamerer Machtzuwachs: Händler rund 50 % teurer, Kanonen-Kapseln nur bis Stufe 2, weniger Pickups'
    ]
  },
  {
    v: '0.3.12',
    date: '2026-12-10',
    notes: ['Eigenes Musikstück für die Bonus-Etappen: flott und verspielt, klar heller als das Boss-Thema']
  },
  {
    v: '0.3.11',
    date: '2026-12-10',
    notes: ['Neues Werkzeug tools/balance.mjs: ein Bot spielt Läufe, Bosse oder Mini-Bosse ohne Grafik durch und misst Zeiten und Kasse']
  },
  {
    v: '0.3.10',
    date: '2026-12-10',
    notes: [
      'Balance: Kanonen-Kapseln heben die Hauptwaffe nur noch bis Stufe 3, Stufe 4 und 5 gibt es beim Händler (eine verlorene Stufe holt man immer zurück)',
      'Balance: Bosse halten deutlich länger durch (Leviathan, Bastion-7, Schwarmherz), Mutterkern solo etwas leichter',
      'Balance: Zeitbonus nach dem Boss kleiner (4 Credits je Sekunde unter 120 s statt 10 unter 150 s), Mini-Bosse zäher',
      'Leviathan: jede Kieme bleibt länger offen (3 s, solo 3,75 s)',
      'Panzerzug: wendet, bevor er das Bild verlässt, fährt etwas langsamer, und die Kupplungen sind leichter zu treffen',
      'Kanonen-Kapseln seltener, dafür öfter Schnellfeuer'
    ]
  },
  {
    v: '0.3.9',
    date: '2026-12-10',
    notes: [
      'Bonus-Etappen: nach jedem Boss (außer dem letzten) folgt auf den Sturzflug ein 60-Sekunden-Minispiel, danach der Händler',
      'Fünf Minispiele: Sporenregen, Strömungsritt, Schleusenflucht, Schießstand und Trümmerfeld, je Sektor wird eins passend zum Thema gezogen',
      'Koop-Aufgaben: Leuchtkugeln und Doppelringe nur gemeinsam, Schlösser links und rechts, abwechselnd treffen, Bergungsnetz zwischen den Schiffen',
      'Treffer kosten kein Leben: das Schiff trudelt kurz und verliert einen Teil der Bonus-Credits; am Ende Medaille mit Credit-Zuschlag'
    ]
  },
  {
    v: '0.3.8',
    date: '2026-12-10',
    notes: [
      'Neuer Sektor 2: Tiefenschlund in den Wolken eines Gasriesen, mit eigener Musik, Kulisse und Wolkenbänken',
      'Tiefenschlund: Sturmrochen, Gasblasen (platzen in einer Feuerwolke), Funkenquallen mit Lichtbogen und Tintenfische',
      'Blitzschranken, Schwebefelsen und Leuchtkapseln; Ereignis Sturmfront mit Böen und Blitzeinschlägen',
      'Mini-Boss Leitrochen und Boss Leviathan: Kiemen atmen im Wechsel, Gasblasen reißen sie auf',
      'Abspann mit Tiefenschlund-Kulisse und seinen Gegnern in der Parade',
      'Schleimspucker im Brutnest ziehen nach ihrer Zeit wieder ab, statt im Bild hängen zu bleiben'
    ]
  },
  {
    v: '0.3.7',
    date: '2026-12-10',
    notes: [
      'Seitenleisten neu gestaltet: größere, gut lesbare Schrift und eine Karte je Pilot',
      'Pixel-Icons für Schild, Leben, Bomben, Hauptwaffen, Module, Kasse und Kombo',
      'Module als drei Kacheln mit Icon, Zustände als Plaketten',
      'Seitenleisten so hoch wie das Spielfeld; solo stehen Sektor und Kasse rechts'
    ]
  },
  {
    v: '0.3.6',
    date: '2026-12-10',
    notes: ['Abspann: verwendete Technologien unter An experiment']
  },
  {
    v: '0.3.5',
    date: '2026-12-10',
    notes: ['Abspann: vorbeiziehende Gegner größer dargestellt']
  },
  {
    v: '0.3.4',
    date: '2026-12-10',
    notes: [
      'Abspann: Abschlusstext von Bread überarbeitet, ausführlicher und auf Deutsch und Englisch',
      'Abspann: alle Gegner der drei Biome ziehen langsam vorbei'
    ]
  },
  {
    v: '0.3.3',
    date: '2026-12-10',
    notes: [
      'Seitenleisten zeigen je Pilot Schild in Segmenten, Leben, Bomben, Hauptwaffe mit Stufe und Ladebalken',
      'Seitenleisten zeigen die drei Modul-Steckplätze und Zustände wie Schnellfeuer, Verbund, Reflektor und Schildgenerator',
      'Zerstört oder in der Rettungskapsel: Wiedereinstieg und Bergung sind in der Seitenleiste zu sehen',
      'Boss-Energie steht jetzt direkt über dem Boss, mit Schadensspur und Marke für die Wutphase'
    ]
  },
  {
    v: '0.3.2',
    date: '2026-12-10',
    notes: [
      'Abspann: persönlicher Text von Bread, Satz für Satz eingeblendet',
      'Abspann endet mit dem BIOSTORM-Logo und Thanks for playing',
      'Zwölf neue Gegnerarten, je Sektor vier mit eigener Taktik',
      'Brutnest: Brutsäcke, Schleimspucker, Ranken und Panzerkäfer',
      'Kerberos: Geschütztürme, Minenleger, Panzerdrohnen und Schildträger',
      'Kern: Wirte, Hybrid-Türme, Parasiten und Nervenknoten',
      'Hindernisse: Felsen und Träger blockieren, Kisten lassen sich zerstören',
      'Laserschranken, die auf- und zugehen; ihre Sender lassen sich abschießen',
      'Je Sektor ein Ereignis: Gewebefeld, Alarm mit Schotten, Trümmerfeld',
      'Mini-Boss zur Sektormitte: Brutmutter, Panzerzug, Säurespeier',
      'Seltene Elite-Gegner mit goldenem Schein: zäher, aber mit sicherem Pickup',
      'Zeitbonus für schnelle Bosskämpfe',
      'Bosse ohne Text-Hinweise: Taktik zeigen nur Leuchten, Blinken und Klänge, Zeitfenster ein schmaler Balken'
    ]
  },
  {
    v: '0.3.1',
    date: '2026-12-10',
    notes: [
      'Drei Hauptwaffen zur Wahl: Plasma, Lanze und Schwarmnadeln',
      'Waffenkapsel wechselt die Farbe, eingesammelt gibt es die angezeigte Waffe',
      'Aufladeschuss: Feuer kurz loslassen, dann feuert der nächste Druck eine große Ladung',
      'Zu zweit: Verbundschuss, nah beieinander spannt sich ein Energieband und die Hauptwaffen werden stärker',
      'Händler: drei Modul-Steckplätze je Schiff, Module für die Hälfte zurückverkaufen',
      'Neue Module: Schildgenerator, Magnet und Reflektor',
      'Sektor-Wertung nach jedem Boss mit Bronze, Silber oder Gold, Gold und Silber geben Rabatt beim Händler',
      'Seitenleiste zeigt Hauptwaffe, Stufe und Module'
    ]
  },
  {
    v: '0.3.0',
    date: '2026-12-10',
    notes: [
      'Abspann nach dem Sieg: beide Schiffe fliegen im Sturzflug durch alle Sektoren',
      'Eigene Abspann-Musik',
      'Abspann lässt sich mit Feuer, Esc oder Klick überspringen',
      'Feste Wellenfolgen je Sektor mit leichten Zufallsvarianten, längere Sektoren',
      'Gespiegelte Wellen: zu zweit gleichzeitig, solo nacheinander',
      'Pulsbombe auf eigenem Knopf: löscht alle Gegnerschüsse',
      'Kombo-Multiplikator bis x8 für Punkte und Credits',
      'Abschuss kostet eine Kanonenstufe, die man wieder einsammeln kann',
      'Zu zweit: Rettungskapsel, der Partner holt ausgeschiedene Piloten zurück',
      'Nach Game Over am Boss ab dem Boss weiterspielen (ohne Bestwert)',
      'Alle Tasten frei belegbar: Tastatur und Gamepad, je Pilot',
      'Kleinere Trefferzone, sie leuchtet bei nahen Kugeln auf',
      'Händler deutlich teurer, Zusatzwaffen schwächer, etwas weniger Pickups',
      'Pickups deutlich besser sichtbar',
      'Bildschirmwackeln schwächer und nur bei großen Ereignissen'
    ]
  },
  {
    v: '0.2.3',
    date: '2026-12-09',
    notes: [
      'Hintergründe und Wände in doppelter Pixeldichte, deutlich detaillierter',
      'Brutnest: gewölbtes Gewebe mit Adern, leuchtenden Kernen, schwebenden Ranken und Sporen',
      'Station Kerberos: Rumpfplatten mit Luken, Lüftungsgittern, Warnstreifen, Rohrgräben und Gitterträgern',
      'Befallener Kern: rostige Station, überwuchert von Biomasse, mit rotem Notlicht',
      'Schwebende Teile werfen Schatten auf den Boden, auch in Titel und Händler'
    ]
  },
  {
    v: '0.2.2',
    date: '2026-12-09',
    notes: [
      'Eigenes Partikelsystem: Funken, Rauch und Trümmer',
      'Funkenregen, Druckring und Trümmerkranz bei Boss-Phasenwechseln',
      'Beschädigte Bosse qualmen und sprühen Funken, zerstörte Teile dampfen und tropfen',
      'Treffer: Metallfunken auf der Station, Schleimtropfen im Bio-Sektor',
      'Triebwerksglut hinter den Schiffen, Funken beim Schrammen an der Wand',
      'Online sieht der Gast dieselben Effekte'
    ]
  },
  {
    v: '0.2.1',
    date: '2026-12-09',
    notes: [
      'Gegnerwellen schießen weniger und langsamer, Ausweichen ist wieder möglich',
      'Kein Beschuss mehr aus nächster Nähe oder vom unteren Bildrand',
      'Bosse unverändert'
    ]
  },
  {
    v: '0.2.0',
    date: '2026-12-09',
    notes: [
      'Grafik läuft über PixiJS (WebGL) statt Canvas 2D',
      'Doppelte Pixeldichte: Schiffe, Gegner und Bosse mit mehr Details',
      'Licht und Bloom an Schüssen, Triebwerken, Explosionen und Bossen',
      'Druckwellen bei großen Explosionen und Hitzeflimmern',
      'Mode-7-Boden als Shader auf der Grafikkarte',
      'Optionsmenü: Grafik Modern oder Klassisch (ohne Effekte)'
    ]
  },
  {
    v: '0.1.1',
    date: '2026-12-09',
    notes: [
      'Intro bei jedem Start: Klick-Bildschirm, damit der Ton sofort läuft',
      'Entwickler-Intro mit Pixel-Brot, umlaufendem Leuchten und Ping'
    ]
  },
  {
    v: '0.1.0',
    date: '2026-12-09',
    notes: [
      'Erste spielbare Version: drei Sektoren mit Händler und gemeinsamer Kasse',
      'Taktik-Bosse: Mutterkern, Bastion-7 und Schwarmherz',
      'Koop lokal an einer Tastatur und online über Raumcode',
      'Gamepads für Xbox, PlayStation und Switch Pro',
      'Breites Spielfeld mit schlanken Seitenleisten',
      'Optionsmenü mit Steuerung, Lautstärke, Vollbild und Sprache',
      'Englisch als Standard, Deutsch umschaltbar',
      'Menüs auch mit der Maus bedienbar',
      'Alle Grafiken und Klänge als austauschbare Dateien'
    ]
  }
];

const cv = document.getElementById('g'),
  ctx = cv.getContext('2d');
/** Logische Spielgröße 960x640 (die Welt wird halb so groß, 480x320, gezeichnet und hochskaliert). */
const W = 960,
  H = 640,
  TAU = Math.PI * 2,
  FONT = '"Chakra Petch",system-ui,sans-serif';
/** Pixeldichte des Bildschirms, damit Text auf hochauflösenden Displays scharf bleibt. */
let DPR = 1;
/** Bildschirm-Element und Overlay-Canvas für Text und HUD. */
const scr = document.getElementById('scr'),
  stage = document.getElementById('stage');
/** Passt die Canvas-Größe an das Fenster an (stufenlos, so groß wie Platz ist). */
const fit = () => {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  // Breite der Seitenleisten abziehen
  const side = document.getElementById('sideL'),
    aw = stage.clientWidth - 2 * ((side ? side.offsetWidth : 0) + 12),
    ah = stage.clientHeight;
  // Stufenlos skalieren (Phil, v0.4.20): früher rastete das Spielfeld ab 2x auf halbe Stufen ein und ließ
  // dadurch je nach Fenster viel schwarzen Rand; die Pixel bleiben durch image-rendering: pixelated scharf genug
  const k = Math.min(aw / (W / 2), ah / (H / 2));
  scr.style.width = Math.max(W / 2, Math.floor((W / 2) * k)) + 'px';
  const cw = scr.clientWidth || W;
  // Seitenleisten so hoch wie das Spielfeld, damit die Anzeigen direkt daneben stehen
  for (const id of ['sideL', 'sideR']) {
    const el = document.getElementById(id);
    if (el) el.style.height = Math.round((cw * H) / W) + 'px';
  }
  cv.width = Math.round(cw * DPR);
  cv.height = Math.round(((cw * H) / W) * DPR);
};
fit();
addEventListener('resize', fit);
new ResizeObserver(fit).observe(stage);
/** Vollbild ein- und ausschalten. */
function toggleFS() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else
      stage.requestFullscreen().catch(() => {
        padToast = { t: 3, s: 'Vollbild ist hier gesperrt' };
      });
  } catch (e) {
    padToast = { t: 3, s: 'Vollbild ist hier gesperrt' };
  }
}
document.getElementById('fs').addEventListener('click', () => {
  toggleFS();
  cv.focus();
});
/** Kleine Helfer: R Zufallszahl zwischen a und b, clamp begrenzen, pick zufälliges Element. */
const R = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  pick = a => a[(Math.random() * a.length) | 0];
/** Zwischenspeicher für shade(). */
const shc = {};
/** Hellt eine Hex-Farbe auf (p > 0) oder dunkelt sie ab (p < 0). */
function shade(c, k) {
  const key = c + k;
  if (shc[key]) return shc[key];
  const n = parseInt(c.slice(1), 16),
    rgb = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)));
  return (shc[key] = `rgb(${rgb})`);
}

/**
 * Alle Sektoren: Name, Boss, Thema (bio/deep/mech/hive/ice/grave/forge/void) und Farben. Der Index ist die feste Nummer
 * des Sektors (Wellen WAVES, Bauplan BAU und Speicherstände hängen daran), die Spielreihenfolge ergibt sich
 * aus der Sternenkarte (js/starmap.js): Jeder Lauf fliegt je Ebene (layer) genau einen Sektor.
 * layer  Ebene auf der Sternenkarte: 0 Start (Brutnest), 1 und 2 je drei zur Wahl, 3 Finale (Befallener Kern)
 * song   Musikstück des Sektors (Name in SONGS, js/audio.js, und in assets/manifest.js)
 * boss   Bossname für die Anzeige, bk Bossart (js/boss.js)
 * step   Schwierigkeitsstufe für Bosse und einige Wellenwerte (lvStep in js/game.js); der Tiefenschlund
 *        liegt als neuer Sektor 2 zwischen Brutnest (0) und Kerberos (1), damit die alten Bosse ihre
 *        bewährte Abstimmung behalten.
 * bonus  Minispiele, die nach dem Boss als Bonus-Etappe infrage kommen (js/bonus.js, BONUS_GAMES);
 *        je Lauf wird eins gezogen, bevorzugt eins, das noch nicht dran war. Leer = direkt weiter.
 */
const LV = [
  {
    name: 'Brutnest',
    boss: 'Mutterkern',
    bk: 'mother',
    th: 'bio',
    layer: 0,
    song: 'lv0',
    step: 0,
    bonus: ['spores', 'debris'],
    rim: '#9cff6a',
    acc: '#c6ff5e',
    eb: '#ff3b6b',
    space: ['#020504', '#07140f']
  },
  {
    name: 'Tiefenschlund',
    boss: 'Leviathan',
    bk: 'levi',
    th: 'deep',
    layer: 1,
    song: 'lv3',
    step: 0.5,
    bonus: ['rings', 'gallery'],
    rim: '#7ff0e0',
    acc: '#b08aff',
    eb: '#ffe14a',
    space: ['#03020a', '#120a26']
  },
  {
    name: 'Station Kerberos',
    boss: 'Bastion-7',
    bk: 'bastion',
    th: 'mech',
    layer: 2,
    song: 'lv1',
    step: 1,
    bonus: ['locks', 'gallery', 'debris'],
    rim: '#7fd8ff',
    acc: '#ffb02e',
    eb: '#ff5a2a',
    space: ['#020307', '#0a1220']
  },
  {
    name: 'Befallener Kern',
    boss: 'Schwarmherz',
    bk: 'heart',
    th: 'hive',
    layer: 3,
    song: 'lv2',
    bossSong: 'final1', // eigenes Boss-Thema fürs Finale, je Phase ein Teil (js/heart.js); sonst gemeinsames 'boss'
    warnT: 9, // Warnphase in Sekunden (sonst 3): Zeit für die Sequenz vor dem Endboss (js/heart.js)
    step: 2,
    bonus: [], // nach dem letzten Boss direkt der Abspann (Phil, 2026-12-10)
    rim: '#ff9a7a',
    acc: '#ff3b6b',
    eb: '#c6ff5e',
    space: ['#050203', '#180a0d']
  },
  // Ab v0.4.1: zwei Sektoren zur Wahl auf der Sternenkarte (Phil, 2026-12-10)
  {
    name: 'Frostschweif',
    boss: 'Kryokoloss',
    bk: 'cryo',
    th: 'ice',
    layer: 1, // Alternative zum Tiefenschlund
    song: 'lv4',
    step: 0.5,
    bonus: ['aurora'],
    rim: '#bfefff',
    acc: '#7fc8ff',
    eb: '#ff7a4a',
    space: ['#02050a', '#0a1a2a']
  },
  {
    name: 'Schiffsfriedhof',
    boss: 'Totenadmiral',
    bk: 'admiral',
    th: 'grave',
    layer: 2, // Alternative zu Station Kerberos
    song: 'lv5',
    step: 1,
    bonus: ['salvage'],
    rim: '#d8c89a',
    acc: '#ffcf6a',
    eb: '#7affc0',
    space: ['#030303', '#121010']
  },
  // Ab v0.4.13: je Ebene ein dritter Weg (Phil, 2026-12-10: Karte 1-3-3-1 mit begrenzten Pfaden)
  {
    name: 'Glutschmiede',
    boss: 'Ambossfürst',
    bk: 'anvil',
    th: 'forge',
    layer: 1, // dritte Wahl neben Tiefenschlund und Frostschweif
    song: 'lv6',
    step: 0.5,
    bonus: ['glowrun'],
    rim: '#ffb070',
    acc: '#ff6a2a',
    eb: '#7fe0ff',
    space: ['#070302', '#1e0a04']
  },
  {
    name: 'Singularität',
    boss: 'Horizontfresser',
    bk: 'horizon',
    th: 'void',
    layer: 2, // dritte Wahl neben Kerberos und Schiffsfriedhof
    song: 'lv7',
    step: 1,
    bonus: ['sling'],
    rim: '#c8b0ff',
    acc: '#8a6aff',
    eb: '#ffe07a',
    space: ['#010103', '#0a0614']
  },
  // Ab v0.4.41: Karte 1-5-5-1, je Ebene zwei weitere Wege (Phil, 2026-12-11: alle vier neuen Sektoren).
  // Solange ein Sektor noch gebaut wird, steht wip: true. Er bleibt dann im Spiel verborgen (secOn) und leiht sich
  // Thema, Boss, Musik und Bonus eines fertigen Sektors (Kommentar "leiht"); index.html#wip zeigt ihn zum Testen.
  // Der Thread, der den Sektor baut, ersetzt die geliehenen Werte durch eigene und löscht wip.
  {
    // Sonnenkorona (ab v0.4.44, js/sun.js): Licht von unten, nur der Schatten der Schildfelsen schützt vor der Eruption
    name: 'Sonnenkorona',
    boss: 'Heliarch',
    bk: 'helio',
    th: 'sun',
    layer: 1, // Wahl auf Ebene 1 neben Tiefenschlund, Frostschweif, Glutschmiede und Echogrotte
    song: 'lv8',
    step: 0.5,
    bonus: ['solarwind'],
    rim: '#ffd25a',
    acc: '#ff8a2a',
    eb: '#7fd0ff',
    space: ['#1a0402', '#4a1206']
  },
  {
    name: 'Echogrotte',
    boss: 'Glockenwurm',
    bk: 'bell',
    th: 'echo', // ab v0.4.42 fertig: eigene Datei js/echo.js, Grafik/Musik js/echoart.js
    layer: 1,
    song: 'lv9',
    step: 0.5,
    bonus: ['tunnel'],
    rim: '#c89aff',
    acc: '#ff8af0',
    eb: '#9fe8ff',
    space: ['#03020a', '#0e0a2e']
  },
  {
    name: 'Vorläufergruft',
    boss: 'Obsidiankoloss', // Inhalt in js/relic.js, Grafik in js/relicart.js
    bk: 'obsid',
    th: 'relic',
    layer: 2,
    song: 'lv10',
    step: 1,
    bonus: ['shaft'], // Grabschacht
    rim: '#4af0d0',
    acc: '#2af0c8',
    eb: '#ff4a6a',
    space: ['#020406', '#0a1418']
  },
  {
    // Ab v0.4.42 fertig: eigene Gegner, Ereignisse, Boss und Bonus in js/holo.js, Grafik in js/holoart.js
    name: 'Trugbild-Bastion',
    boss: 'Der Vielgesichtige',
    bk: 'mirage',
    th: 'holo',
    layer: 2,
    song: 'lv11',
    step: 1,
    bonus: ['stream'],
    rim: '#ff5ad8',
    acc: '#78fff0',
    eb: '#ffe07a',
    space: ['#06030c', '#1a0a22']
  }
];
/** Testschalter: index.html#wip zeigt auch Sektoren, die noch gebaut werden (LV[k].wip). */
const SEC_WIP = typeof location != 'undefined' && /wip/i.test(location.hash);
/** Ist Sektor k im Spiel sichtbar (Karte, Atlas, Pilotenakte)? Sektoren im Bau nur mit #wip. */
const secOn = k => !!LV[k] && (!LV[k].wip || SEC_WIP);
/** Ebenen der Sternenkarte je Lauf: Start, zwei Wahl-Ebenen, Finale (Phil, 2026-12-10). */
const STAGES = 4;
/**
 * Bossjagd: alle Bosse, je Ebene nach Schwierigkeit sortiert (Indizes in LV). Ab v0.4.53 fliegt eine Bossjagd
 * nur sechs davon (rushRoute in js/meta.js), in dieser Reihenfolge.
 * v0.4.52 (Schritt 6) nach Bot-Bosszeiten der Bossjagd neu geordnet (solo/zu zweit, Sekunden):
 * Ebene 1 Tiefenschlund 65/55, Glutschmiede 74/64, Echogrotte 99/60, Sonnenkorona 69/40, Frostschweif 140/87;
 * Ebene 2 Trugbild-Bastion 57/38, Vorläufergruft 69/51, Singularität 75/61, Schiffsfriedhof 83/54, Kerberos 67/90.
 * Der Kryokoloss stand vorher an dritter Stelle und beendete dort die meisten Solo-Läufe. Der Heliarch ist kurz,
 * aber zu zweit tödlich (Eruption: beide brauchen Felsschatten, Bot zu zweit ~5 Tode mit Kanone 2), deshalb erst
 * als vierter Boss, wenn die Kanone meist auf 3 steht.
 * Ein neuer Sektor trägt sich selbst ein (wie js/relic.js), wenn er hier noch fehlt.
 */
const RUSH_ROUTE = [0, 1, 6, 9, 8, 4, 11, 10, 7, 5, 2, 3];

/* ---------- Eingabe: pro Spieler ein Zustand, später auch aus dem Netz befüllbar ---------- */
const keys = new Set(),
  pressed = new Set();
/* Die Tastenbelegung (BIND) steht in js/controls.js und ist im Optionsmenü frei einstellbar. */
/** Spielzustand: intro (bei jedem Start), title, play, shop, over, credits (Abspann), win. paused für die Pause. */
let state = 'intro',
  paused = false,
  G = null,
  NET = null;
/** Titelmenü: Modus (menu, host, join) und eingetippter Raumcode. */
const TM = { mode: 'menu', msg: '', code: '' };
addEventListener('keydown', e => {
  PAD_LAST = false; // Tastatur benutzt: Tastenhilfe zeigt wieder Tasten
  // Läuft gerade die Abfrage "Taste drücken" im Menü Tastenbelegung? Dann gehört die Taste nur ihr.
  if (KEYCAP && keyCapture(e)) return;
  // Esc, das gerade die eingefangene Maus freigegeben (und pausiert) hat, soll die Pause nicht gleich wieder aufheben
  if (e.code == 'Escape' && performance.now() - MSTEER.unlockT < 250) return;
  if (boundCodes().has(e.code)) e.preventDefault();
  if (state == 'title' && TM.mode == 'join') {
    if (/^[a-z0-9]$/i.test(e.key) && TM.code.length < 5) TM.code += e.key.toUpperCase();
    if (e.key == 'Backspace') TM.code = TM.code.slice(0, -1);
  }
  if (!e.repeat) pressed.add(e.code);
  keys.add(e.code);
  audioInit();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => {
  keys.clear();
  if (state === 'play' && !NET) paused = true;
});
/**
 * Maus-Zustand in logischen Koordinaten (960x640).
 * moved: seit dem letzten Frame bewegt, click: in diesem Frame geklickt, down: Taste gehalten, wheel: Mausrad-Schritte.
 */
const MOUSE = { x: -1, y: -1, moved: false, click: false, down: false, wheel: 0 };
/** Rechnet die Bildschirmposition des Zeigers in Spielkoordinaten um (das Canvas wird skaliert dargestellt). */
function mousePos(e) {
  const r = cv.getBoundingClientRect();
  MOUSE.x = ((e.clientX - r.left) * W) / r.width;
  MOUSE.y = ((e.clientY - r.top) * H) / r.height;
}
cv.addEventListener('pointermove', e => {
  // Eingefangene Maus: nur die Bewegung zählt (relative Maussteuerung, js/controls.js)
  if (document.pointerLockElement === cv) {
    MSTEER.mvx += e.movementX || 0;
    MSTEER.mvy += e.movementY || 0;
    return;
  }
  mousePos(e);
  MOUSE.moved = true;
});
// Maus eingefangen: kurzer Hinweis. Freigegeben (Esc) mitten im Spiel: pausieren, wie Esc sonst auch
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === cv) {
    padToast = { t: 2.5, s: 'Maus eingefangen · Esc gibt sie frei' };
    MSTEER.on = false; // Ziel startet bei der ersten Bewegung am Schiff, nicht am Klickpunkt
    return;
  }
  MSTEER.unlockT = performance.now();
  MOUSE.down = false;
  if (state == 'play' && !paused) setPause(true);
});
cv.addEventListener('pointerdown', e => {
  cv.focus();
  audioInit();
  // Im Spiel mit Maussteuerung: erster Klick fängt die Maus ein, Rechtsklick zündet die Bombe (js/controls.js)
  if (typeof mouseLive == 'function' && mouseLive()) {
    // Einfangen nur, wenn die Maus auch lenkt (Modus "Nur Feuer" lässt den Zeiger frei)
    if (MOUSE_MODE == 'move') mouseLock();
    if (e.button == 2) MSTEER.bomb = true;
    // Mittelklick oder Seitentasten (3 zurück, 4 vor) zünden die Resonanz (js/reso.js)
    if (e.button == 1 || e.button == 3 || e.button == 4) {
      MSTEER.reso = true;
      e.preventDefault();
    }
  }
  if (e.button != 0) return;
  mousePos(e);
  MOUSE.click = true;
  MOUSE.down = true;
});
addEventListener('pointerup', () => (MOUSE.down = false));
// Mittelklick über dem Spielfeld startet kein automatisches Scrollen (er zündet die Resonanz)
cv.addEventListener('mousedown', e => {
  if (e.button == 1) e.preventDefault();
});
// Kein Kontextmenü über dem Spielfeld, damit der Rechtsklick als Bombe frei ist
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerleave', () => {
  MOUSE.x = MOUSE.y = -1;
  MOUSE.down = false;
});
cv.addEventListener(
  'wheel',
  e => {
    MOUSE.wheel += Math.sign(e.deltaY);
    e.preventDefault();
  },
  { passive: false }
);
/** dn: Taste gerade gedrückt. pr: Taste in diesem Frame neu gedrückt. */
const dn = l => l.some(k => keys.has(k)),
  pr = l => l.some(k => pressed.has(k));
/** Eingabe je Spieler (u d l r f b) und Gamepad-Zustand des letzten Frames. */
const IN = [{}, {}],
  PADP = [{}, {}];
/** Zuletzt benutztes Eingabegerät für die Tastenhilfe im Titel (js/titlemenu.js): true = Gamepad, false = Tastatur. */
let PAD_LAST = false;
let PADS = [],
  padStart = false,
  padToast = { t: 0, s: '' };
/** Erkennt den Controllertyp am Namen (für die Anzeige). */
const PADNAME = id =>
  /054c|playstation|dualsense|dualshock/i.test(id)
    ? 'PlayStation'
    : /057e|nintendo|pro controller/i.test(id)
      ? 'Switch Pro'
      : /xbox|xinput|045e/i.test(id)
        ? 'Xbox'
        : 'Gamepad';
addEventListener('gamepadconnected', e => {
  padToast = { t: 3, s: PADNAME(e.gamepad.id) + '-Controller verbunden' };
  audioInit();
});
addEventListener('gamepaddisconnected', e => {
  padToast = { t: 3, s: PADNAME(e.gamepad.id) + '-Controller getrennt' };
});
/**
 * Liest alle Gamepads (Standard-Mapping): Stick/Kreuz fest, Feuer, Bombe und Pause nach BIND.pad des Piloten.
 * p-Felder = in diesem Frame neu gedrückt. np = Liste aller neu gedrückten Knöpfe (für die Tastenabfrage).
 */
function readPads() {
  PADS = [];
  padStart = false;
  let list = [];
  try {
    list = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean);
  } catch (e) {}
  list.slice(0, 2).forEach((gp, i) => {
    const b = j => !!(gp.buttons[j] && gp.buttons[j].pressed),
      ax = j => gp.axes[j] || 0,
      any = js => js.some(b),
      bind = BIND.pad[i],
      o = {};
    o.u = b(12) || ax(1) < -0.4;
    o.d = b(13) || ax(1) > 0.4;
    o.l = b(14) || ax(0) < -0.4;
    o.r = b(15) || ax(0) > 0.4;
    // Analoger Stick (v0.4.51): Richtung und Stärke fürs Fliegen, Menüs bleiben bei den Richtungsflags oben
    [o.sx, o.sy] = stickVec(ax(0), ax(1));
    o.f = any(bind.f);
    o.b = any(bind.b);
    o.x = any(bind.x || []); // Resonanz (js/reso.js)
    o.st = any(bind.st);
    o.bk = b(1); // Zurück in Menüs bleibt fest auf B/○
    o.ok = b(0); // Bestätigen in Menüs bleibt fest auf A/✕
    o.btn = gp.buttons.map(x => !!(x && x.pressed));
    const pv = PADP[i];
    for (const k of [...IN_KEYS, 'st', 'bk', 'ok']) o['p' + k] = o[k] && !pv[k];
    o.np = o.btn.map((x, j) => (x && !(pv.btn && pv.btn[j]) ? j : -1)).filter(j => j >= 0);
    PADP[i] = o;
    if (o.pst) padStart = true;
    // Knopf gedrückt oder Stick/Kreuz bewegt: Gamepad ist das aktuelle Eingabegerät
    if (o.np.length || o.pu || o.pd || o.pl || o.pr) PAD_LAST = true;
    PADS.push(o);
  });
}
/** Verknüpft Tastatur- und Gamepad-Eingabe eines Spielers. */
const orIn = (o, p) => {
  if (!p) return;
  for (const k of IN_KEYS) {
    o[k] = o[k] || p[k];
    o['p' + k] = o['p' + k] || p['p' + k];
  }
  // Analoger Stick (sx/sy, js/controls.js stickVec): 0 = Stick in Ruhe, dann lenken Tasten und Steuerkreuz
  o.sx = p.sx || 0;
  o.sy = p.sy || 0;
};
/** Sammelt die Eingaben beider Spieler. Online liefert der Gast seine Tasten, der Gastgeber nimmt sie für Pilot 2. */
function readInput() {
  readPads();
  if (NET && NET.on) {
    // Online steuert jeder Rechner einen Piloten: beide Tastaturbelegungen und das erste Gamepad zählen
    const loc = {},
      [k0, k1] = BIND.key;
    for (const k of IN_KEYS) {
      loc[k] = dn(k0[k]) || dn(k1[k]);
      loc['p' + k] = pr(k0[k]) || pr(k1[k]);
    }
    loc.sx = loc.sy = 0; // ohne Gamepad kein Stickwert
    orIn(loc, PADS[0]);
    // Online lenkt die Maus immer das eigene Schiff
    mouseSteer(loc, ownShip());
    mobSteer(loc); // Touch-Stick und Knöpfe am Handy (js/mobile.js)
    if (NET.role == 'host') {
      Object.assign(IN[0], loc);
      const r = NET.rk;
      for (const k of IN_KEYS) {
        IN[1][k] = !!r[k];
        IN[1]['p' + k] = !!NET.rp[k];
      }
      // Analoger Stick des Gastes (0 = in Ruhe)
      IN[1].sx = +r.sx || 0;
      IN[1].sy = +r.sy || 0;
      // Mausziel des Gastes (null = keine Maussteuerung)
      IN[1].mx = typeof r.mx == 'number' ? r.mx : null;
      IN[1].my = typeof r.my == 'number' ? r.my : null;
      NET.rp = {};
    } else {
      const m = JSON.stringify(loc);
      if (m !== NET.lastIn) {
        NET.lastIn = m;
        NET.conn.send(JSON.stringify({ t: 'in', k: loc }));
      }
    }
    return;
  }
  BIND.key.forEach((c, i) => {
    const o = IN[i];
    for (const k of IN_KEYS) {
      o[k] = dn(c[k]);
      o['p' + k] = pr(c[k]);
    }
    o.sx = o.sy = 0; // ohne Gamepad kein Stickwert (orIn setzt ihn, wenn eins da ist)
    orIn(o, PADS[i]);
    // Die Maus gehört dem Piloten aus dem Optionsmenü; der andere bekommt kein Mausziel
    if (i == mousePilotIndex()) mouseSteer(o, G && G.players[i]);
    else o.mx = o.my = null;
    // Am Handy fliegt Pilot 1 mit Touch-Stick und Knöpfen (js/mobile.js)
    if (i == 0) mobSteer(o);
  });
}
