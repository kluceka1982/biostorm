/* Biostorm · Sprachen: Englisch (Standard) und Deutsch, umschaltbar im Optionsmenü.
   Der Code schreibt alle Texte auf Deutsch. txt(), wrap() und die Seitenleisten schicken jeden Text durch tr(),
   das ihn bei Englisch über die Tabelle unten übersetzt. Neue Texte: hier eintragen (deutsch → englisch).
   Online: Der Gastgeber schickt deutsche Texte im Spielzustand, jeder Browser übersetzt sie selbst. */

/** Aktuelle Sprache: 'en' oder 'de', im Browser gespeichert. Standard Englisch. */
let LANG = (() => {
  try {
    return localStorage.getItem('biostorm_lang') || 'en';
  } catch (e) {
    return 'en';
  }
})();

/** Übersetzungstabelle Deutsch → Englisch für feste Texte. */
const I18N = {
  // v0.4.45: Sektor Echogrotte
  // v0.4.42: Trugbild-Bastion
  // v0.4.44: Sektor Sonnenkorona
  // v0.4.43: Sektor Vorläufergruft
  // v0.4.41: Karte 1-5-5-1, vier neue Sektoren angelegt
  Sonnenkorona: 'Solar Corona',
  Echogrotte: 'Echo Grotto',
  Vorläufergruft: 'Precursor Crypt',
  'Trugbild-Bastion': 'Mirage Bastion',
  Heliarch: 'Heliarch',
  Glockenwurm: 'Bell Wyrm',
  Obsidiankoloss: 'Obsidian Colossus',
  'Der Vielgesichtige': 'The Many-Faced',
  // Vorläufergruft (js/relic.js)
  Skarabäuswächter: 'Scarab Warden',
  'Der Schläfer unter dem Mond': 'The Sleeper Beneath the Moon',
  Einsturz: 'Cave-in',
  'Fluch der Wächter': 'Curse of the Wardens',
  Grabschacht: 'Tomb Shaft',
  'Unberührt: Obsidiankoloss': 'Untouched: Obsidian Colossus',
  'Den Obsidiankoloss ohne Treffer besiegen': 'Beat the Obsidian Colossus without getting hit',
  Runenglut: 'Rune glow',
  // v0.4.26: Pausen in der Story
  // v0.4.25: Story-Musik und geteiltes Ende
  // v0.4.24: Story-Vorspann und Epilog (js/story.js)
  'Jahr 2186. Am Rand der Kolonien liegt das Kerberos-System: Bergbau, Funkstille, ewige Nacht.':
    'Year 2186. At the edge of the colonies lies the Kerberos system: mining, radio silence, endless night.',
  'Ein Erzfrachter bringt etwas aus der Tiefe mit. Es schläft nicht lange.':
    'An ore freighter brings something back from the deep. It does not sleep for long.',
  'Nach vierzig Tagen verstummt das System. Der Schwarm wächst, und er hat Hunger.':
    'Forty days later the system falls silent. The swarm grows, and it is hungry.',
  'Die Flotte ist fort. Übrig sind zwei Abfangjäger der Grenzwache, Rufnamen Wolf und Rabe.':
    'The fleet is gone. All that is left are two Border Guard interceptors, call signs Wolf and Raven.',
  'Ihr Ziel: das Schwarmherz im Kern. Zwei Piloten. Ein Schwarm. Das letzte Gefecht.':
    'Their target: the Swarm Heart in the Core. Two pilots. One swarm. The last stand.',
  'Das Schwarmherz zerbricht. Der Schwarm verliert seine Stimme.':
    'The Swarm Heart shatters. The swarm loses its voice.',
  'Im ganzen System welken die Nester. Auf Kerberos gehen die Lichter wieder an.':
    'Across the system the nests wither. On Kerberos the lights come back on.',
  '„Wolf an Rabe: Kurs nach Hause.“ – „Rabe hier. Die erste Runde geht auf mich.“':
    '“Wolf to Raven: setting course for home.” – “Raven here. First round is on me.”',
  'Doch weit draußen, zwischen den Sternen, treibt eine einzelne Spore durch die Dunkelheit ...':
    'But far out, between the stars, a single spore drifts through the dark ...',
  'ENDE?':
    'THE END?',
  'RABE':
    'RAVEN',
  'Taste: weiter · Esc: überspringen':
    'Key: next · Esc: skip',
  'Vorspann':
    'Prologue',
  'Epilog':
    'Epilogue',
  // v0.4.22: Treffersound und Warnpuls
  // v0.4.21: Treffer-Feedback und Rumble
  Rumble: 'Rumble',
  // v0.6.40: Trefferwucht (js/impact.js)
  Trefferstopp: 'Hit stop',
  Kamera: 'Camera sway',
  Deutlich: 'Strong',
  // v0.6.42: Fluggefühl (js/flight.js)
  Ausweichrolle: 'Dodge roll',
  'Pad Ausweichrolle': 'Pad dodge roll',
  Rolle: 'Roll',
  Trägheit: 'Inertia',
  Leicht: 'Light',
  Stark: 'Strong',
  'Ein Kugelvorhang kommt: Rolle hindurch, dabei seid ihr unverwundbar': 'A curtain of bullets is coming: roll through it, you are invulnerable while rolling',
  Sanft: 'Soft',
  Voll: 'Full',
  // v0.4.9: Grafik und Musik Glutschmiede/Singularität
  // v0.4.13: Glutschmiede und Singularität spielbar
  Glutschmiede: 'The Forge',
  Singularität: 'The Maelstrom',
  Ambossfürst: 'Anvil Lord',
  Horizontfresser: 'Horizon Eater',
  Lavaflut: 'Lava flood',
  Ascheregen: 'Ash rain',
  Gravitationswelle: 'Gravity wave',
  Zeitblase: 'Time bubble',
  Glutlauf: 'Ember run',
  Schleuderbahn: 'Slingshot',
  'Unberührt: Ambossfürst': 'Untouched: Anvil Lord',
  'Den Ambossfürsten ohne Treffer besiegen': 'Beat the Anvil Lord without getting hit',
  'Unberührt: Horizontfresser': 'Untouched: Horizon Eater',
  'Den Horizontfresser ohne Treffer besiegen': 'Beat the Horizon Eater without getting hit',
  Feuerfest: 'Fireproof',
  'Eine Lavaflut ohne Treffer überstehen': 'Survive a lava flood without getting hit',
  Kurvenschütze: 'Trick shot',
  'Einen Gegner mit einem Schuss treffen, den die Schwerkraft stark gekrümmt hat': 'Hit an enemy with a shot that gravity bent sharply',
  // Koop-Manöver im Flug (js/coopfly.js)
  'Seite an Seite': 'Side by side',
  'In einem Sektor beide Koop-Manöver zu zweit schaffen': 'Pull off both co-op manoeuvres of a sector together',
  Eingespielt: 'In sync',
  Zwillingsstern: 'Twin star',
  // Koop-Züge der Mini-Bosse (js/coop.js)
  Doppelschlag: 'Double strike',
  'Einen Mini-Boss zu zweit mit seinem Koop-Zug besiegen': 'Defeat a mini-boss together using its co-op move',
  Eingeschworen: 'Sworn crew',
  Gespann: 'Tandem',
  Essenglut: 'Forge glow',
  Ereignishorizont: 'Event horizon',
  // v0.4.6: Sternenkarte neu gestaltet
  // v0.4.5: zweite Ereignisse je Sektor
  // v0.4.4: Sternenkarte und neue Sektoren spielbar
  // v0.4.3: Grafik und Musik der neuen Sektoren
  // v0.4.1: Aufträge und Bossjagd abgestimmt
  // v0.4.1: Mausmodus
  Mausmodus: 'Mouse mode',
  // v0.4.50: Mausempfindlichkeit (js/controls.js, MOUSE_SENS_STEPS)
  Mausempfindlichkeit: 'Mouse sensitivity',
  'Sehr langsam': 'Very slow',
  Langsam: 'Slow',
  Normal: 'Normal',
  Schnell: 'Fast',
  'Sehr schnell': 'Very fast',
  // v0.4.51: analoger Stick (js/controls.js, STICK_DZ_STEPS)
  'Stick-Totzone': 'Stick dead zone',
  // Handy und Tablet (js/mobile.js, v0.4.55)
  'Touch-Seiten': 'Touch sides',
  'Stick links': 'Stick left',
  'Stick rechts': 'Stick right',
  Tippen: 'Tap',
  'Bitte das Gerät quer halten': 'Please turn your device sideways',
  Klein: 'Small',
  Mittel: 'Medium',
  Groß: 'Large',
  'Nur Feuer': 'Fire only',
  'Lenken + Feuer': 'Steer + fire',
  'Tasten lenken · Linksklick Feuer · Rechtsklick Bombe': 'Keys steer · left click fire · right click bomb',
  // v0.4.0: Etappe 4
  // Etappe 4 (v0.4.0): Bestenliste, Abzeichen, Aufträge, Hangar, Modi, Fortsetzen, Flugschule, Online
  Fortsetzen: 'Resume',
  Extras: 'Extras',
  EXTRAS: 'EXTRAS',
  Piloten: 'Pilots',
  Flugschule: 'Flight school',
  Bossjagd: 'Boss rush',
  'Bonus-Arcade': 'Bonus arcade',
  'BONUS-ARCADE': 'BONUS ARCADE',
  Bestenliste: 'High scores',
  BESTENLISTE: 'HIGH SCORES',
  Abzeichen: 'Badges',
  Hangar: 'Hangar',
  HANGAR: 'HANGAR',
  Sektor: 'Sector',
  Continues: 'continues',
  'Zwei Piloten': 'Two pilots',
  'Mitspieler einladen': 'Invite a co-pilot',
  'Noch keine Einträge': 'No entries yet',
  'Links/rechts wechselt die Liste · Esc schließt': 'Left/right switches the list · Esc closes',
  'Hoch/runter oder Mausrad rollt · Esc schließt': 'Up/down or mouse wheel scrolls · Esc closes',
  'Tippen oder hoch/runter · Feuer weiter': 'Type or up/down · Fire next',
  'AUFTRÄGE DIESES LAUFS': 'CONTRACTS THIS RUN',
  'Ein Continue setzt die Punkte auf 0': 'A continue resets the score to 0',
  'Pilot 2 steigt ein': 'Pilot 2 joins',
  'Pilot 2 ist wieder da': 'Pilot 2 is back',
  'Verbindung verloren · verbinde neu …': 'Connection lost · reconnecting …',
  'Pilot 2 getrennt · warte auf Rückkehr …': 'Pilot 2 disconnected · waiting for return …',
  'Alle vier Bosse einmal besiegen': 'Beat all four bosses once',
  'Erst eine Bonus-Etappe im Spiel erreichen': 'Reach a bonus stage in the game first',
  // Abzeichen
  Flugschüler: 'Cadet',
  'Die Flugschule abschließen': 'Finish flight school',
  Kettenreaktion: 'Chain reaction',
  'Kombo x8 erreichen': 'Reach combo x8',
  'Volle Kasse': 'Full coffers',
  '3000 Credits gleichzeitig in der Kasse': 'Hold 3000 credits at once',
  Bergungstrupp: 'Rescue team',
  'Den Partner aus der Rettungskapsel holen': 'Rescue your partner from the escape pod',
  'Ohne Netz': 'No safety net',
  'Einen Sektor ohne Pulsbombe säubern': 'Clear a sector without a pulse bomb',
  Goldstandard: 'Gold standard',
  'Eine Sektor-Wertung in Gold': 'Earn gold in a sector rating',
  Vergoldet: 'Gilded',
  'In einem Lauf alle vier Sektoren in Gold': 'Gold in all four sectors in one run',
  Lanzenreiter: 'Lancer',
  'Einen Sektor nur mit der Lanze säubern': 'Clear a sector using only the lance',
  Nadelöhr: 'Needle eye',
  'Einen Sektor nur mit Schwarmnadeln säubern': 'Clear a sector using only swarm needles',
  'Kurzer Prozess': 'Short work',
  'Einen Boss in unter 30 Sekunden besiegen': 'Beat a boss in under 30 seconds',
  'Den Mutterkern ohne Treffer besiegen': 'Beat the Mother Core without getting hit',
  'Den Leviathan ohne Treffer besiegen': 'Beat the Leviathan without getting hit',
  'Bastion-7 ohne Treffer besiegen': 'Beat Bastion-7 without getting hit',
  'Das Schwarmherz ohne Treffer besiegen': 'Beat the Swarm Heart without getting hit',
  Herzstillstand: 'Cardiac arrest',
  'Das nackte Schwarmherz ohne Treffer zum Stillstand bringen': 'Stop the bare Swarm Heart without getting hit',
  'Hand in Hand': 'Hand in hand',
  'Beide Reaktorhälften innerhalb einer Sekunde zerstören': 'Destroy both reactor halves within one second',
  Bonusjäger: 'Bonus hunter',
  'Gold in einer Bonus-Etappe': 'Gold in a bonus stage',
  Rundreise: 'Grand tour',
  'Jedes Bonus-Minispiel einmal spielen': 'Play every bonus mini-game once',
  Schwarmbrecher: 'Swarm breaker',
  'Das Spiel durchspielen': 'Beat the game',
  Einzelkämpfer: 'Lone wolf',
  'Das Spiel allein durchspielen': 'Beat the game solo',
  'Eiserner Wille': 'Iron will',
  'Das Spiel ohne Continue durchspielen': 'Beat the game without a continue',
  'Zweite Welle': 'Second wave',
  'Einen Sektor im zweiten Durchgang säubern': 'Clear a sector in the second round',
  // Aufträge
  '400 Gegner abschießen': 'Destroy 400 enemies',
  'Kombo x5 erreichen': 'Reach combo x5',
  'Zwei Sektoren ohne Pulsbombe': 'Two sectors without a pulse bomb',
  'Einen Boss in unter 45 Sekunden': 'A boss in under 45 seconds',
  'Silber oder Gold in einer Sektor-Wertung': 'Silver or gold in a sector rating',
  'Medaille in einer Bonus-Etappe': 'A medal in a bonus stage',
  'Drei Waffenkapseln einsammeln': 'Collect three weapon capsules',
  'Vier Elite-Gegner abschießen': 'Destroy four elite enemies',
  '3000 Credits gleichzeitig in der Kasse': 'Hold 3000 credits at once',
  // Aufträge ab v0.4.52 (Schritt 6): strengere Ziele im Lauf, eigene Ziele in der Bossjagd
  'Zwei Bosse in unter 45 Sekunden': 'Two bosses in under 45 seconds',
  'Sechs Elite-Gegner abschießen': 'Destroy six elite enemies',
  'Resonanz 40-mal zünden': 'Ignite resonance 40 times',
  'Einen Boss ohne Treffer': 'One boss without taking a hit',
  'Drei Bosse ohne Pulsbombe': 'Three bosses without a pulse bomb',
  'Zwei Bosse in unter 60 Sekunden': 'Two bosses in under 60 seconds',
  'Gold in zwei Boss-Wertungen': 'Gold in two boss ratings',
  'Resonanz 6-mal zünden': 'Ignite resonance 6 times',
  'Resonanz 12-mal zünden': 'Ignite resonance 12 times',
  // Lizenz ab v0.4.40: Alle Rechte vorbehalten
  // Hangar ab v0.4.39: Schiffsformen, Listengruppen, Hinweise
  Werksform: 'Standard hull',
  Sichel: 'Sickle',
  Rochen: 'Ray',
  Amboss: 'Anvil',
  Horizontsegler: 'Horizon Sail',
  Wrackläufer: 'Wreck Runner',
  Sporenjäger: 'Spore Hunter',
  Form: 'Shape',
  Lackierung: 'Paint',
  Startwaffe: 'Starting weapon',
  'P1 · Wolf': 'P1 · Wolf',
  'P2 · Rabe': 'P2 · Raven',
  Gesperrt: 'Locked',
  'Links/rechts wechselt · Gesperrtes zeigt beim Überfahren sein Abzeichen': 'Left/right switches · hover a locked item to see its badge',
  // Lackierungen
  Werksfarbe: 'Factory finish',
  Sporengrün: 'Spore green',
  Tiefseeviolett: 'Deep-sea violet',
  'Kerberos-Stahl': 'Kerberos steel',
  Schwarmrot: 'Swarm red',
  Herzblut: 'Heart blood',
  Lichtbogen: 'Arc light',
  Glut: 'Ember',
  Schatten: 'Shadow',
  Gold: 'Gold',
  // Flugschule
  Fliegen: 'Flying',
  Schießen: 'Shooting',
  Ladeschuss: 'Charge shot',
  Energieband: 'Energy link',
  Stick: 'stick',
  'Fliege durch die drei Leuchtringe': 'Fly through the three glowing rings',
  'Schieß die Zielquallen ab': 'Shoot down the target jellies',
  'Ein Kugelhagel kommt: Zünde eine Pulsbombe': 'A hail of bullets is coming: set off a pulse bomb',
  'Die Panzerkapsel hält normalen Schüssen stand. Lass Feuer 1 Sekunde los, dann drück es wieder':
    'The armoured pod shrugs off normal shots. Release fire for 1 second, then press it again',
  'Fliegt dicht nebeneinander: Das Band zwischen euch verstärkt die Schüsse und schneidet Gegner':
    'Fly close together: the link between you boosts your shots and cuts through enemies',
  'Gut gemacht!': 'Well done!',
  'AUSBILDUNG ABGESCHLOSSEN': 'TRAINING COMPLETE',
  'Viel Glück da draußen, Pilot.': 'Good luck out there, pilot.',
  // v0.4.48: Koop-Übungen (ab v0.4.49 eigener Menüpunkt Koop-Training)
  'Koop-Training': 'Co-op training',
  'KOOP-TRAINING ABGESCHLOSSEN': 'CO-OP TRAINING COMPLETE',
  'Viel Glück da draußen, Piloten.': 'Good luck out there, pilots.',
  Doppeltreffer: 'Double hit',
  'Halten und holen': 'Hold and grab',
  'Köder und Schütze': 'Bait and shooter',
  'Band als Anker': 'Link as anchor',
  'Trefft die beiden Knoten fast gleichzeitig, jeder einen': 'Hit both nodes almost at once, one each',
  'Triff beide Knoten kurz nacheinander, solange der erste noch leuchtet':
    'Hit both nodes in quick succession while the first one is still glowing',
  'Später: Membranen im Brutnest, Nervenkerne im Befallenen Kern, Lavaventile in der Glutschmiede, die Brutsäcke der Brutmutter':
    "Later: membranes in the Brood Nest, nerve cores in the Infested Core, lava valves in The Forge, the Brood Mother's sacs",
  'Einer hält das Schott offen, indem er den Schalter beschießt, der andere holt den Kern':
    'One of you keeps the hatch open by shooting the switch, the other grabs the core',
  'Schieß auf den Schalter, dann hol den Kern, bevor das Schott zufällt':
    'Shoot the switch, then grab the core before the hatch slams shut',
  'Später: die Schmiedepresse in der Glutschmiede, gekreuzte Schalter auf Station Kerberos, die Zeitblase in der Singularität':
    'Later: the forge press in The Forge, crossed switches on Kerberos Station, the time bubble in The Maelstrom',
  'Einer fliegt dicht unter die Panzerattrappe und lockt sie, dann klappt sie auf und der andere trifft':
    'One of you flies close beneath the armoured dummy to bait it, then it opens up and the other one hits it',
  'Allein knackt nur der Ladeschuss den Panzer: Lass Feuer 1 Sekunde los, dann drück es wieder':
    'Alone, only the charge shot cracks the armour: release fire for 1 second, then press it again',
  'Später: Mini-Bosse wie Gletscherkrabbe, Glutmotte und Ereigniswächter':
    'Later: mini-bosses like the Glacier Crab, the Ember Moth and the Event Warden',
  'Oben zieht ein Sog. Bleibt verbunden: Das Band hält euch, während ihr die Lichtkörner holt':
    'A vortex pulls at the top. Stay linked: the link holds you while you collect the light orbs',
  'Oben zieht ein Sog. Hol die Lichtkörner, ohne an den Rand gerissen zu werden':
    'A vortex pulls at the top. Collect the light orbs without being dragged to the edge',
  'Später: das Gegengewicht in der Singularität, die Rettungsleine auf Station Kerberos, der Sonnenschirm in der Sonnenkorona':
    'Later: the counterweight in The Maelstrom, the lifeline on Kerberos Station, the parasol in the Solar Corona',
  // v0.3.15: Maussteuerung
  Maus: 'Mouse',
  'Maus eingefangen · Esc gibt sie frei': 'Mouse captured · Esc releases it',
  'Klick fängt die Maus · bewegen lenkt · Linksklick Feuer · Rechtsklick Bombe · Esc gibt sie frei':
    'Click captures the mouse · move to steer · left click fire · right click bomb · Esc releases it',
  Maussteuerung: 'Mouse control',
  Aus: 'Off',
  'Schiff fliegt zum Zeiger · Linksklick Feuer · Rechtsklick Bombe': 'Ship flies to the pointer · left click fire · right click bomb',
  // v0.3.14: Levelbau mit Korridoren und Schranken
  // v0.3.13: Balance härter
  // v0.3.11: Balance-Werkzeug
  // v0.3.10: Balance-Durchgang
  // v0.3.12: Bonus-Musik
  // v0.3.9: Bonus-Etappen
  // Bonus-Etappen (js/bonus.js)
  'BONUS-ETAPPE': 'BONUS STAGE',
  'BONUS-ETAPPE BEENDET': 'BONUS STAGE COMPLETE',
  'Bonus-Etappe voraus': 'Bonus stage ahead',
  'Keine Medaille': 'No medal',
  Sporenregen: 'Spore Rain',
  Strömungsritt: 'Current Ride',
  Schleusenflucht: 'Airlock Escape',
  Schießstand: 'Shooting Gallery',
  Trümmerfeld: 'Debris Field',
  // v0.3.8: vierter Sektor Tiefenschlund
  // Etappe 2: Sektoren (js/sector.js)
  Gewebefeld: 'Tissue field',
  Trümmerfeld: 'Debris field',
  'ALARM!': 'ALERT!',
  'Mini-Boss!': 'Mini-boss!',
  'Gelähmt!': 'Paralysed!',
  'Abgeschüttelt!': 'Shaken off!',
  'Parasit!': 'Parasite!',
  // Menüs
  'Ein Pilot': 'One pilot',
  'Zwei Piloten · lokal': 'Two pilots · local',
  'Online hosten': 'Host online',
  STRECKE: 'DISTANCE',
  ROUTE: 'ROUTE',
  AUFTRÄGE: 'CONTRACTS',
  VERBINDUNG: 'CONNECTION',
  getrennt: 'disconnected',
  // Titelmenü ab v0.4.14 (js/titlemenu.js): Gruppen, Pilotenakte, Tastenhilfe
  Spielen: 'Play',
  Mehr: 'More',
  'Spiel hosten': 'Host game',
  'Spiel beitreten': 'Join game',
  NEU: 'NEW',
  '1 Pilot': '1 pilot',
  '2 Piloten': '2 pilots',
  'Continues übrig': 'continues left',
  Eingabe: 'Input',
  Ton: 'Sound',
  Anzeige: 'Display',
  Spielmodi: 'Game modes',
  Erfolge: 'Achievements',
  Pilotenakte: 'Pilot record',
  'Bester Teamscore': 'Best team score',
  'Bosse besiegt': 'Bosses defeated',
  'Sektoren erkundet': 'Sectors explored',
  Kreuz: 'D-pad',
  Wählen: 'Select',
  'Verbinde …': 'Connecting …',
  Bestätigen: 'Confirm',
  'Online beitreten': 'Join online',
  Optionen: 'Options',
  OPTIONEN: 'OPTIONS',
  HAUPTMENÜ: 'MAIN MENU',
  Steuerung: 'Controls',
  STEUERUNG: 'CONTROLS',
  Musik: 'Music',
  Effekte: 'Effects',
  Vollbild: 'Fullscreen',
  Grafik: 'Graphics',
  Modern: 'Modern',
  Klassisch: 'Classic',
  'WebGL nicht verfügbar: Grafikkarte oder Browser blockiert':
    'WebGL unavailable: graphics card or browser is blocking it',
  Sprache: 'Language',
  Zurück: 'Back',
  Weiterfliegen: 'Resume',
  'Verbindung trennen': 'Disconnect',
  'Zum Titel': 'Back to title',
  PAUSE: 'PAUSE',
  'Pausiert für beide Piloten': 'Paused for both pilots',
  'Zwei Piloten. Ein Schwarm. Das letzte Gefecht.': 'Two pilots. One swarm. The last stand.',
  'Ins Bild klicken · Ton startet mit der ersten Taste': 'Click the screen · sound starts with the first key',
  'Vollbild ist hier gesperrt': 'Fullscreen is blocked here',
  // Online
  ONLINE: 'ONLINE',
  'Dein Raumcode': 'Your room code',
  'Gib ihn Pilot 2 · Esc bricht ab': 'Give it to pilot 2 · Esc cancels',
  'Raumcode eingeben': 'Enter room code',
  'Enter verbindet · Esc zurück': 'Enter connects · Esc back',
  '5 Zeichen · Esc zurück': '5 characters · Esc back',
  'Esc bricht ab': 'Esc cancels',
  'Verbinde mit der Vermittlung …': 'Connecting to the broker …',
  'Warte auf Pilot 2 …': 'Waiting for pilot 2 …',
  'Verbindung zu Pilot 2 verloren.': 'Lost connection to pilot 2.',
  'Verbunden! Gleich geht es los …': 'Connected! Launching soon …',
  'Verbindung zum Gastgeber verloren.': 'Lost connection to the host.',
  'Verbindung getrennt.': 'Disconnected.',
  'Spiel verlassen.': 'Left the game.',
  'Online braucht die Datei aus deinem Ordner oder die Webseite, nicht die Claude-Vorschau.':
    'Online play needs the file from your folder or the website, not the Claude preview.',
  // Steuerungshilfe
  'Pilot 1': 'Pilot 1',
  'Pilot 2': 'Pilot 2',
  'WASD fliegen, Leertaste feuert': 'WASD to fly, Space fires',
  'Pfeile fliegen, Enter oder Num 0 feuert': 'Arrows to fly, Enter or Num 0 fires',
  Gamepads: 'Gamepads',
  'Stick oder Kreuz, A / ✕ / B feuert, Start pausiert': 'Stick or D-pad, A / ✕ / B fires, Start pauses',
  Menü: 'Menu',
  'Hoch/runter oder Maus wählen, Feuer oder Klick bestätigt':
    'Up/down or mouse to choose, fire or click confirms',
  'Esc / P': 'Esc / P',
  'Pause und Menü': 'Pause and menu',
  'F / M': 'F / M',
  'Vollbild / Musik': 'Fullscreen / music',
  Online: 'Online',
  'Hosten zeigt einen Raumcode, der Mitspieler tippt ihn ein':
    'Hosting shows a room code, your partner types it in',
  Händler: 'Trader',
  'Gemeinsame Kasse, Weiter meldet dich bereit': 'Shared credits, Continue marks you ready',
  'Feuer, Esc oder Klick schließt': 'Fire, Esc or click closes',
  // Versionsnummer und Änderungshistorie
  Änderungen: 'Changes',
  VERSIONSHISTORIE: 'CHANGELOG',
  'Esc oder Klick daneben schließt': 'Esc or click outside closes',
  // Intro
  'DER SCHWARM ERWACHT': 'THE SWARM AWAKENS',
  'Klicken oder beliebige Taste drücken': 'Click or press any key',
  'Ton an · Kopfhörer empfohlen': 'Sound on · headphones recommended',
  // Spiel
  WARNUNG: 'WARNING',
  'SEKTOR GESÄUBERT': 'SECTOR CLEARED',
  'Der Schwarm wankt …': 'The swarm is faltering …',
  'Der Händler wartet schon': 'The trader is waiting',
  'Alle Schiffe verloren': 'All ships lost',
  'Kanone +1': 'Cannon +1',
  'Schild +40': 'Shield +40',
  'Schnellfeuer!': 'Rapid fire!',
  AUS: 'OUT',
  // Sektoren und Bosse
  Brutnest: 'Brood Nest',
  Tiefenschlund: 'The Abyss',
  Sturmfront: 'Storm front',
  'Station Kerberos': 'Kerberos Station',
  'Befallener Kern': 'Infested Core',
  // v0.4.1: Sternenkarte und neue Sektoren
  Frostschweif: 'Comet Tail',
  Schiffsfriedhof: 'Graveyard Fleet',
  Kryokoloss: 'Cryo Colossus',
  Totenadmiral: 'Dead Admiral',
  STERNENKARTE: 'STAR MAP',
  'Wählt euren Weg zum Kern': 'Choose your way to the core',
  'Kurs gesetzt': 'Course set',
  'Links/Rechts wählen · Feuer stimmt ab · uneinig: der Zufall entscheidet':
    'Left/right to choose · fire to vote · if you disagree, chance decides',
  'Links/Rechts oder Maus wählen · Feuer oder Klick bestätigt': 'Left/right or mouse to choose · fire or click to confirm',
  'Elite-Jagd': 'Elite hunt',
  'Dreimal so viele Elite-Gegner': 'Three times as many elite enemies',
  Schwarmzug: 'Swarm surge',
  'Dichtere Formationen': 'Denser formations',
  Kreuzfeuer: 'Crossfire',
  'Gegner schießen schneller': 'Enemies fire faster',
  Dürre: 'Drought',
  'Weniger Kapseln': 'Fewer capsules',
  'Unberührt: Kryokoloss': 'Untouched: Cryo Colossus',
  'Den Kryokoloss ohne Treffer besiegen': 'Beat the Cryo Colossus without getting hit',
  'Unberührt: Totenadmiral': 'Untouched: Dead Admiral',
  'Den Totenadmiral ohne Treffer besiegen': 'Beat the Dead Admiral without getting hit',
  Sternenatlas: 'Star atlas',
  'Jeden Sektor der Sternenkarte einmal säubern': 'Clear every sector on the star map once',
  Wagemut: 'Daring',
  'Einen Sektor mit Extra von der Sternenkarte in Gold säubern': 'Clear a sector with a star map extra in gold',
  Frostweiß: 'Frost white',
  Wrackrost: 'Wreck rust',
  Kartograph: 'Cartographer',
  'Alle sechs Bosse einmal besiegen': 'Beat all six bosses once',
  // v0.4.4: Ereignisse und Bonus-Etappen der neuen Sektoren
  // v0.4.5: zweite Ereignisse je Sektor
  Herzschlag: 'Heartbeat',
  Gasstrudel: 'Gas vortex',
  Hüllenbruch: 'Hull breach',
  Nervensturm: 'Nerve storm',
  Glatteis: 'Black ice',
  Magnetsturm: 'Magnetic storm',
  Eissturm: 'Ice storm',
  Stromausfall: 'Blackout',
  'Polarlicht-Ritt': 'Aurora ride',
  Bergung: 'Salvage',
  Mutterkern: 'Mother Core',
  Schwarmherz: 'Swarm Heart',
  // Beinamen im Namenszug beim Boss-Auftritt (js/bossshow.js, BOSS_SHOW)
  'Herrin der Brut': 'Mistress of the Brood',
  'Herr der Tiefe': 'Lord of the Deep',
  'Wächterin von Kerberos': 'Warden of Kerberos',
  'Der ewige Frost': 'The Eternal Frost',
  'Kommandant der Toten': 'Commander of the Dead',
  'Herr der Glut': 'Lord of the Embers',
  'Das Ende des Lichts': 'The End of Light',
  'Herz des Schwarms': 'Heart of the Swarm',
  // Namenszug der Mini-Bosse (js/bossshow.js, MINI_SHOW)
  'Mini-Boss': 'Mini-boss',
  Brutmutter: 'Brood Mother',
  Leitrochen: 'Storm Ray',
  Panzerzug: 'Armored Train',
  Säurespeier: 'Acid Maw',
  Gletscherkrabbe: 'Glacier Crab',
  Abschleppkreuzer: 'Tow Cruiser',
  Feuerwalze: 'Fire Roller',
  Ereigniswächter: 'Event Warden',
  // Händler
  'QUOLL · WAFFENHÄNDLER': 'QUOLL · ARMS DEALER',
  'ohne Schiff': 'no ship',
  BEREIT: 'READY',
  MAX: 'MAX',
  Plasmakanone: 'Plasma cannon',
  'Mehr und breitere Hauptschüsse': 'More and wider main shots',
  Flankenwerfer: 'Flank launcher',
  'Feuert zu beiden Seiten': 'Fires to both sides',
  Heckstachel: 'Tail spike',
  'Feuert nach hinten': 'Fires backwards',
  Suchsporen: 'Seeker spores',
  'Zielsuchende Raketen': 'Homing missiles',
  Begleitdrohne: 'Escort drone',
  'Kreist um dich, feuert mit': 'Orbits you and fires along',
  Triebwerk: 'Thrusters',
  'Schneller manövrieren': 'Faster maneuvering',
  'Schild laden': 'Recharge shield',
  'Energie auf 100': 'Energy to 100',
  Ersatzschiff: 'Spare ship',
  '+1 Leben, holt dich zurück': '+1 life, brings you back',
  Weiter: 'Continue',
  'Bereit für den nächsten Sektor': 'Ready for the next sector',
  'Willkommen, Piloten! Alles frisch aus dem Schwarm geerntet.':
    'Welcome, pilots! All freshly harvested from the swarm.',
  'Credits her, Waffen hin. So einfach ist Handel.': 'Credits in, weapons out. Trade is that simple.',
  'Die Suchsporen beißen nicht. Meistens.': "The seeker spores don't bite. Mostly.",
  'Ihr riecht nach Sieg. Und nach Schleim.': 'You smell of victory. And of slime.',
  'Gute Wahl!': 'Good choice!',
  'Damit wird es laut da draußen.': "That'll get loud out there.",
  'Pfleglich behandeln, bitte.': 'Handle with care, please.',
  'Ausgezeichnet. Wer ist der Nächste?': "Excellent. Who's next?",
  'Mehr geht nicht. Das Ding ist schon am Anschlag.': "That's the limit. It's already maxed out.",
  'Erst ein Schiff kaufen, dann laden.': 'Buy a ship first, then recharge.',
  'Dein Schild ist schon voll.': 'Your shield is already full.',
  'Zu wenig in der gemeinsamen Kasse.': 'Not enough in the shared credits.',
  'W/S, Stick oder Maus wählen · Leertaste, A oder Klick kauft':
    'W/S, stick or mouse to choose · Space, A or click to buy',
  'P1: W/S + Leertaste   ·   P2: ↑/↓ + Enter   ·   Pads: Stick + A':
    'P1: W/S + Space   ·   P2: ↑/↓ + Enter   ·   Pads: stick + A',
  // Ende
  'GAME OVER': 'GAME OVER',
  'Der Schwarm hat euch verschlungen.': 'The swarm has devoured you.',
  'NEUER BESTWERT': 'NEW HIGH SCORE',
  'Feuer: neue Runde · Esc: Verbindung trennen': 'Fire: new run · Esc: disconnect',
  'Warte auf den Gastgeber · Esc: verlassen': 'Waiting for the host · Esc: leave',
  'Leertaste, Enter oder Start: zum Titel': 'Space, Enter or Start: back to title',
  SIEG: 'VICTORY',
  'Der Schwarm ist gebrochen. Die Station ist frei.': 'The swarm is broken. The station is free.',
  'Warte auf den Gastgeber': 'Waiting for the host',
  'Feuer: weiterfliegen (schwerer) · Esc: Titel': 'Fire: fly on (harder) · Esc: title',
  'Feuer: überspringen': 'Fire: skip',
  // Abspann: Phils Abschlusstext (js/credits.js, CRED_NOTE)
  'Spiele haben mir geholfen, die schwersten Zeiten meines Lebens zu überstehen.':
    'Games helped me survive the hardest times of my life.',
  'Wenn alles zu schwer wurde, wartete auf dem Bildschirm eine andere Welt auf mich.':
    'Whenever things got too heavy, there was another world waiting for me on the screen.',
  'Als Kind in den 80ern saß ich vor einem flimmernden Monitor und träumte davon, eines Tages selbst so ein Spiel zu machen.':
    'As a kid in the 80s, I sat in front of a flickering monitor and dreamt of making a game like this one day.',
  'Lange blieb dieser Traum ein Traum.':
    'For a long time, that dream stayed a dream.',
  'Claude hat mir geholfen, meine Ideen Wirklichkeit werden zu lassen, und unterwegs habe ich gelernt, selbst etwas Kleines zu erschaffen.':
    'Claude helped me turn my ideas into something real, and along the way I learned to create something small of my own.',
  'Jetzt ist es da. Ein kleines Spiel, mit Herz gemacht.':
    'Now it\'s here. A little game, made with heart.',
  'Danke fürs Spielen und danke fürs Lesen.':
    'Thank you for playing, and thank you for reading.',
  'Erstellt mit': 'Built with',
  // 0.5.0: Tastenbelegung, Pulsbombe, Kombo, Rettungskapsel, Checkpoint
  'Hoch': 'Up',
  'Runter': 'Down',
  'Links': 'Left',
  'Rechts': 'Right',
  'Feuer': 'Fire',
  'Bombe': 'Bomb',
  // Namen unter den Power-up-Kapseln (js/pickups.js)
  'KANONE': 'CANNON',
  'SCHILD': 'SHIELD',
  'SCHNELLFEUER': 'RAPID FIRE',
  'BOMBE': 'BOMB',
  'Pad Feuer': 'Pad fire',
  'Pad Bombe': 'Pad bomb',
  // Resonanz (js/reso.js, ab v0.4.47)
  Resonanz: 'Resonance',
  'Pad Resonanz': 'Pad resonance',
  RESONANZ: 'RESONANCE',
  ÜBERLADUNG: 'OVERDRIVE',
  GLEICHKLANG: 'UNISON',
  Gleichklang: 'Unison',
  'Die Resonanz zu zweit gleichzeitig zünden': 'Ignite resonance together at the same time',
  Nachhall: 'Reverberation',
  'Einen Boss während einer Überladung besiegen': 'Defeat a boss during an overdrive',
  Weltenklang: 'Music of the Spheres',
  'In jedem Sektor der Sternenkarte einmal den Gleichklang zünden': 'Ignite unison once in every sector of the star map',
  'Resonanz 25-mal zünden': 'Ignite resonance 25 times',
  'Eure Resonanz ist voll: Zündet sie gleichzeitig, dann wird das Band zur Klinge':
    'Your resonance is full: ignite it at the same time and the link becomes a blade',
  'Deine Resonanz ist voll: Zünde sie für schnelleres Feuer': 'Your resonance is full: ignite it for faster fire',
  'Tasten lenken · Linksklick Feuer · Rechtsklick Bombe · Mittelklick Resonanz · Seitentaste Rolle':
    'Keys steer · left click fire · right click bomb · middle click resonance · side button roll',
  'Klick fängt die Maus · bewegen lenkt · Linksklick Feuer · Rechtsklick Bombe · Mittelklick Resonanz · Seitentaste Rolle · Esc gibt sie frei':
    'Click captures the mouse · move to steer · left click fire · right click bomb · middle click resonance · side button roll · Esc releases it',
  'Pad Pause': 'Pad pause',
  'Musik an/aus': 'Music on/off',
  'Tastenbelegung': 'Key bindings',
  'Standard wiederherstellen': 'Restore defaults',
  'Standard wiederhergestellt': 'Defaults restored',
  'Abgebrochen': 'Cancelled',
  'Gespeichert': 'Saved',
  'Knopf drücken …': 'Press a button …',
  'Taste drücken …': 'Press a key …',
  'nicht belegt': 'not set',
  'Gamepad-Knopf drücken · Esc bricht ab': 'Press a gamepad button · Esc cancels',
  'Neue Taste drücken · Esc bricht ab': 'Press the new key · Esc cancels',
  'Feuer oder Klick: Taste ändern · Esc: zurück': 'Fire or click: change key · Esc: back',
  'Leertaste': 'Space',
  'Num Enter': 'Num Enter',
  'Rücktaste': 'Backspace',
  'Shift links': 'Left Shift',
  'Shift rechts': 'Right Shift',
  'Strg links': 'Left Ctrl',
  'Strg rechts': 'Right Ctrl',
  'Feststell': 'Caps Lock',
  'Stick oder Kreuz': 'Stick or D-pad',
  'Pfeile': 'Arrows',
  'Pulsbomben': 'Pulse bombs',
  'KOMBO': 'COMBO',
  'Kanone -1': 'Cannon -1',
  'Bombe +1': 'Bomb +1',
  'Gerettet!': 'Rescued!',
  'Pulsbombe': 'Pulse bomb',
  '+1 Bombe, löscht alle Gegnerschüsse': '+1 bomb, clears all enemy shots',
  'Feuer: ab dem Boss weiter (ohne Bestwert) · Esc: zum Titel': 'Fire: continue from the boss (no high score) · Esc: title',
  'Feuer: ab dem Boss weiter · Esc: Verbindung trennen': 'Fire: continue from the boss · Esc: disconnect',
  'Unverwundbar an': 'Invincible on',
  'Unverwundbar aus': 'Invincible off',
  // Etappe 3 · Waffen, Module, Händler, Sektor-Wertung (js/weapons.js, js/shop.js)
  Lanze: 'Lance',
  Schwarmnadeln: 'Swarm needles',
  LANZE: 'LANCE',
  NADELN: 'NEEDLES',
  'Breiter Fächer, trifft viele Gegner auf einmal': 'Wide spread, hits many enemies at once',
  'Schmaler Strahl, durchschlägt Gegner, stark gegen Bosse': 'Narrow beam, pierces enemies, strong against bosses',
  'Viele schwache Nadeln, die leicht ihr Ziel suchen': 'Many weak needles that gently seek their target',
  FLANKE: 'FLANK',
  HECK: 'REAR',
  SPOREN: 'SPORES',
  DROHNE: 'DRONE',
  SCHILD: 'SHIELD',
  MAGNET: 'MAGNET',
  REFLEKT: 'REFLECT',
  Hauptwaffe: 'Main weapon',
  'Hauptwaffe wechseln. Erster Wechsel kostet, danach frei': 'Switch main weapon. First switch costs, then free',
  Kanone: 'Cannon',
  'Hauptwaffe eine Stufe stärker': 'Main weapon one level stronger',
  Schildgenerator: 'Shield generator',
  'Lädt den Schild, wenn du 3 s nicht getroffen wirst': 'Recharges your shield after 3 s without a hit',
  Magnet: 'Magnet',
  'Zieht Credits und Kapseln aus doppelter Entfernung an': 'Pulls credits and capsules from twice the distance',
  Reflektor: 'Reflector',
  'Wirft alle 5 s eine Gegnerkugel zurück': 'Throws an enemy bullet back every 5 s',
  'Alle Steckplätze belegt. Verkauf mir erst ein Modul (Bombe).': 'All slots taken. Sell me a module first (bomb).',
  'Das hast du gar nicht eingebaut.': "You don't even have that fitted.",
  'Kaufe ich nicht zurück. Nur Module.': "I don't buy that back. Modules only.",
  'W/S, Stick oder Maus wählen · Leertaste, A oder Klick kauft · Bombe verkauft Modul':
    'W/S, stick or mouse to choose · Space, A or click buys · Bomb sells a module',
  'P1: W/S + Leertaste   ·   P2: ↑/↓ + Enter   ·   Pads: Stick + A   ·   Bombe verkauft Modul':
    'P1: W/S + Space   ·   P2: ↑/↓ + Enter   ·   Pads: stick + A   ·   Bomb sells a module',
  Trefferquote: 'Accuracy',
  'Treffer kassiert': 'Hits taken',
  'Höchste Kombo': 'Best combo',
  'Zeit am Boss': 'Boss time',
  BRONZE: 'BRONZE',
  SILBER: 'SILVER',
  GOLD: 'GOLD',
  // Seitenleisten mit Icons (js/ui.js): Modulnamen, Zustände
  Flanke: 'Flank',
  Heck: 'Rear',
  Sporen: 'Spores',
  Drohne: 'Drone',
  'Schildgen.': 'Shield gen.',
  frei: 'empty',
  Schnellfeuer: 'Rapid fire',
  Verbund: 'Link',
  bereit: 'ready',
  'Schild lädt': 'Shield charging',
  // Seitenleisten (js/ui.js, sidePilot)
  LEBEN: 'LIVES',
  BOMBEN: 'BOMBS',
  KAPSEL: 'POD',
  ZERSTÖRT: 'DESTROYED',
  WAFFE: 'WEAPON',
  LADUNG: 'CHARGE',
  MODULE: 'MODULES',
  FREI: 'EMPTY',
  SCHNELLFEUER: 'RAPID FIRE',
  VERBUND: 'LINK',
  LÄDT: 'CHARGING',
  'Keine Medaille': 'No medal',
  // Trugbild-Bastion (js/holo.js, ab v0.4.42)
  Systemabsturz: 'System crash',
  Spiegelsaal: 'Hall of mirrors',
  Spiegelwächter: 'Mirror Warden',
  'Das Echo der Maschine': 'Echo of the Machine',
  Datenstrom: 'Data stream',
  'Unberührt: Der Vielgesichtige': 'Untouched: The Many-Faced',
  'Den Vielgesichtigen ohne Treffer besiegen': 'Defeat the Many-Faced without getting hit',
  Kreuzpeilung: 'Cross bearing',
  'Den echten Vielgesichtigen zu zweit mit gekreuzten Peilstrahlen entlarven': 'Unmask the real Many-Faced together by crossing your bearing beams',
  Neonphantom: 'Neon phantom',
  'Jedes Koop-Manöver aller Sektoren einmal schaffen': 'Pull off every co-op manoeuvre of every sector once',
  'Alle Mini-Bosse zu zweit mit ihrem Koop-Zug besiegen': 'Defeat every mini-boss together using its co-op move',
  // Sonnenkorona (js/sun.js, ab v0.4.44)
  Sonneneruption: 'Solar flare',
  Magnetschlinge: 'Magnetic noose',
  Glutmotte: 'Ember Moth',
  'Der Sonnentrinker': 'The Sun Drinker',
  Sonnenwind: 'Solar wind',
  'Unberührt: Heliarch': 'Untouched: Heliarch',
  'Den Heliarchen ohne Treffer besiegen': 'Beat the Heliarch without getting hit',
  Schattenspringer: 'Shadow jumper',
  'Eine Sonneneruption ohne Treffer überstehen': 'Survive a solar flare without getting hit',
  Korona: 'Corona',
  Sonnenfinsternis: 'Eclipse',
  // v0.4.42: Sektor Echogrotte (js/echo.js)
  Resonanzbeben: 'Resonance quake',
  Stille: 'Silence',
  Kristallweber: 'Crystal Weaver',
  'Der singende Abgrund': 'The Singing Abyss',
  Klangtunnel: 'Sound Tunnel',
  'Den Glockenwurm ohne Treffer besiegen': 'Beat the Bell Wyrm without getting hit',
  'Über Bande': 'Bank shot',
  'Einen Gegner mit einem Schuss erledigen, der zweimal abgeprallt ist':
    'Destroy an enemy with a shot that has bounced twice',
  Amethyst: 'Amethyst',
  // Dev-Modus (js/dev.js, ab v0.4.54)
  Sprung: 'Jump',
  Einstieg: 'Entry point',
  Wellen: 'Waves',
  'Ereignis 1': 'Event 1',
  'Ereignis 2': 'Event 2',
  'Bonus-Etappe': 'Bonus stage',
  Minispiel: 'Minigame',
  Los: 'Go',
  Werkzeuge: 'Tools',
  'Cheats und Anzeige': 'Cheats and display',
  'Story und Abspann': 'Story and credits',
  Fortschritt: 'Progress',
  Unverwundbar: 'Invincible',
  'Volle Kanone': 'Full cannon',
  'Unendlich Bomben': 'Infinite bombs',
  'Resonanz immer voll': 'Resonance always full',
  Spieltempo: 'Game speed',
  Startkasse: 'Starting credits',
  Trefferzonen: 'Hitboxes',
  'Info-Zeile': 'Info line',
  Ende: 'Ending',
  'Epilog und Twist': 'Epilogue and twist',
  'Sieg mit Abspann': 'Victory with credits',
  'Nur Abspann': 'Credits only',
  'Nur Anzeige': 'Display only',
  Speicherstand: 'Save data',
  'Alles freigeschaltet zeigen': 'Show everything unlocked',
  'Alles freischalten': 'Unlock everything',
  'Fortschritt zurücksetzen': 'Reset progress',
  'Nochmal drücken!': 'Press again!',
  dauerhaft: 'permanent',
  'Alles freigeschaltet.': 'Everything unlocked.',
  'Fortschritt zurückgesetzt.': 'Progress reset.',
  'Sektor beenden': 'End sector',
  'Kasse +5000': 'Credits +5000',
  'DEV · FORTSCHRITT': 'DEV · PROGRESS',
  An: 'On',
  // Änderungshistorie (CHANGELOG in js/core.js): Überschriften und Einträge
  'Der Kern starrt zurück': 'The Core Stares Back',
  'Im Kern wuchert jetzt alles: Rostbrocken der Station, von violettem Fleisch verschluckt, pochen und tropfen, und aus den größten starrt ein gelbes Auge, das jedem Schiff nachblickt.':
    'In the Core everything festers now: rusted chunks of the station, swallowed by violet flesh, throb and drip, and from the largest a yellow eye stares, following every ship.',
  'Schranken aus gedrehten Muskelsträngen spannen sich über den Gang, besetzt mit Pusteln, Rostklammern und Schleim. Nur die Nervenkerne darin glühen noch, eingebettet in ein fleischiges Lid.':
    'Barriers of twisted muscle span the corridor, studded with pustules, rust clamps and slime. Only the nerve cores still glow inside them, sunk into a fleshy lid.',
  'Hämmer in der Esse': 'Hammers in the Furnace',
  'Das Uhrwerk hinter der Maske': 'The Clockwork Behind the Mask',
  'Die Trugbild-Bastion singt jetzt mit einem Chor aus kalten Maschinenstimmen, die mitten im Ton hängenbleiben und stottern. Darunter tickt ein Uhrwerk, und der Beat zerreißt in Bildfehlern.':
    'The Mirage Bastion now sings with a choir of cold machine voices that freeze mid-note and stutter. Beneath it a clockwork ticks, and the beat tears apart in glitches.',
  'Für einen Moment klingt sie fast schön, dann fällt die Maske wieder.': 'For a moment it sounds almost beautiful, then the mask falls again.',
  'Die Gesichtslosen': 'The Faceless',
  'In der Trugbild-Bastion tragen die Gegner jetzt gestohlene Gesichter: blasse Masken mit bösem Blick, aus denen das Bild in Zeilen reißt. Getroffen zerfallen sie in Licht und Porzellansplitter.':
    'In the Mirage Bastion the enemies now wear stolen faces: pale masks with a vicious stare, the image tearing apart at the seams. When hit, they crumble into light and porcelain shards.',
  'Aus Boden, Wänden und Holotafeln starren Gesichter herüber, der Spiegelwächter hat Beine, Hörner und einen Kranz aus Scherben bekommen. Was echt ist, wirft weiterhin einen Schatten.':
    'Faces stare out of the floor, the walls and the holo panels, and the Mirror Warden has grown legs, horns and a halo of shards. Whatever is real still casts a shadow.',
  'Klagelied der Wracks': 'Lament of the Wrecks',
  'Über dem Totenmarsch des Schiffsfriedhofs singt jetzt eine hohle, klagende Melodie durch das ganze Stück. Die Ketten treten dafür ein Stück zurück ins Dunkel.':
    'Above the funeral march of the Graveyard Fleet, a hollow, mournful melody now sings through the whole piece. The chains step back a little into the dark.',
  'Ketten im Dunkeln': 'Chains in the Dark',
  'Der Schiffsfriedhof hat eine neue Musik: Schwere Schläge hallen durch riesige Rümpfe wie ein Totenmarsch, Ketten schleifen über Stahl und stürzen in die Tiefe, und überall ächzt und knarzt das Metall.':
    'The Graveyard Fleet has new music: heavy blows echo through giant hulls like a funeral march, chains drag across steel and plunge into the deep, and all around the metal groans and creaks.',
  'Irgendwo zwischen den Wracks sendet ein Peilsender noch immer seinen Notruf. Niemand antwortet.':
    'Somewhere between the wrecks a beacon is still sending its distress call. No one answers.',
  'Die Flotte erwacht': 'The Fleet Awakens',
  'Im Schiffsfriedhof springen die toten Maschinen wieder an: zerfressen von Rost, voller Brandlöcher, hinter gesprungenen Scheiben sitzt noch der Pilot. Ihre letzten Lichter flackern, wenn sie auf euch zukommen.':
    'In the Graveyard Fleet the dead machines are starting up again: eaten by rust, riddled with burn holes, their pilots still sitting behind cracked glass. Their last lights flicker as they close in.',
  'Durch die Löcher im Rumpf blickt ihr auf das Gerippe eines noch größeren Wracks, zwischen den Trümmern treiben verlorene Raumfahrer, und in den Kälteschlafkapseln schläft niemand mehr.':
    'Through the holes in the hull you look down on the skeleton of an even bigger wreck, lost spacefarers drift between the debris, and no one sleeps in the cryo pods anymore.',
  'Auch der Totenadmiral und sein Abschleppkreuzer tragen jetzt die Spuren der Jahre im Dunkeln.':
    'The Dead Admiral and its Tow Cruiser now bear the scars of their years in the dark as well.',
  'Stahl unter Last': 'Steel Under Strain',
  'Station Kerberos klingt jetzt wie ein Zwinger aus Stahl: Ketten rasseln über das Deck, der Rumpf ächzt und knarzt unter der Last, und eine Presse stampft im Takt, dass der Dampf zischt.':
    'Station Kerberos now sounds like a kennel of steel: chains rattle across the deck, the hull groans and creaks under the strain, and a press stamps out the beat with a hiss of steam.',
  'Mitten im Flug heult das Alarmhorn auf, als hätte jemand die Meute losgelassen.':
    'Halfway through, the klaxon howls, as if someone had just let the pack loose.',
  'Die Meute der Bastion': 'The Bastion\'s Pack',
  'Station Kerberos ist dunkel geworden: Nur rote Notlichter brennen noch, Brandflecken und tiefe Krallenspuren ziehen sich über den Rumpf, und vom Rand greifen Stahlklauen nach euch.':
    'Station Kerberos has gone dark: only red emergency lights still burn, scorch marks and deep claw gouges run across the hull, and steel claws reach for you from the edges.',
  'Was euch hier jagt, gehört zur Meute der Bastion: Kettenhunde aus schwarzem Geschützmetall mit Klingen, Sägezähnen und je drei roten Augen. Wer fällt, stirbt im Kurzschluss, und die Augen erlöschen.':
    'What hunts you here belongs to the Bastion\'s pack: chain hounds of black gunmetal with blades, saw teeth and three red eyes each. Whatever falls dies in a short circuit, and its eyes go out.',
  'Auch der Panzerzug trägt jetzt ihr Gesicht, mit gezahntem Rammpflug, und im Ereignis fliegt euch nur noch Stahlschrott um die Ohren.':
    'The Armored Train now wears their face too, with a serrated ram plough, and when the station shakes it is only steel scrap flying past your ears.',
  'Das Loch atmet ein': 'The Hole Breathes In',
  'In der Singularität hört ihr jetzt, wie das Loch saugt: Ein tiefes Dröhnen schwillt an, rutscht nach unten und reißt plötzlich ab, als hätte die Dunkelheit es verschluckt.':
    'In the Maelstrom you can now hear the hole feeding: a deep drone swells, slides downward and suddenly breaks off, as if the dark had swallowed it whole.',
  'Darunter schlägt ein rauer Herzschlag, der immer wieder stolpert, wo sich die Zeit dehnt. Rauschen stürzt nach innen, und ein ferner, hoher Ton sinkt langsam ins Nichts.':
    'Beneath it beats a ragged heart that keeps stumbling where time stretches. Static falls inward, and a distant, high tone sinks slowly into nothing.',
  'Am Rand des Lochs': 'At the Edge of the Hole',
  'Die Singularität ist dunkel geworden: Sterne sind zu Fäden zerrissen, die zum Loch hinaufzeigen, kleine Schlünde öffnen sich im Boden, und vom Rand tasten Fangarme mit glühenden Klauen nach euch. Aus der Wand starren Schlitzaugen.':
    'The Maelstrom has gone dark: stars are torn into threads that point up toward the hole, small maws open in the ground, and from the edges tentacles grope for you with glowing claws. Slit eyes stare out of the walls.',
  'Was euch hier angreift, ist schon halb verschlungen: schwarzes Chitin, Augen wie die des Horizontfressers, Fäden, an denen das Loch zerrt. Wer fällt, stürzt in sich zusammen und wird nach oben gerissen.':
    'What attacks you here is already half devoured: black chitin, eyes like those of the Horizon Eater, threads the hole keeps pulling at. Whatever falls collapses into itself and is torn upward.',
  'Der Ereigniswächter trägt jetzt Platten aus schwarzem Glas mit glühenden Fugen und beobachtet euch aus einem halb geschlossenen Auge. Auch der Horizontfresser ist tiefer in die Dunkelheit gesunken.':
    'The Event Warden now wears plates of black glass with glowing seams and watches you through a half-closed eye. The Horizon Eater has sunk deeper into the dark as well.',
  'Schwarzes Eis': 'Black Ice',
  'Der Frostschweif ist kein stilles Eis mehr: Unter euch klaffen Gletscherspalten ohne Boden, aus denen kaltes Licht steigt, und tief im Eis liegen Wesen, die hier erfroren sind. Ihre blassen Augen sehen euch nach.':
    'The Comet Tail is no longer quiet ice: bottomless crevasses gape beneath you, cold light rising from their depths, and deep in the ice lie creatures that froze here. Their pale eyes follow you.',
  'Was euch jetzt entgegenfliegt, ist auch erfroren und fliegt trotzdem: schwarzblaues Fleisch, aus dem Eisnadeln wachsen, milchig tote Augen und ein Atem aus Reif. Wer fällt, zerspringt in Splitter und Reifstaub.':
    'What flies at you now is frozen too, and flies anyway: blue-black flesh sprouting needles of ice, milky dead eyes and breath of hoarfrost. Whatever falls shatters into splinters and frost dust.',
  'Selbst die Gletscherkrabbe trägt jetzt einen Panzer aus Schwarzeis, und in ihrem Rücken steckt einer der Erfrorenen, den Arm nach euch ausgestreckt.':
    'Even the Glacier Crab now wears a shell of black ice, and one of the frozen is stuck in its back, arm reaching out for you.',
  'In der Glutschmiede wird jetzt geschmiedet: Der Blasebalg atmet, schwere Hämmer fallen im stolpernden Takt, und verzerrte Riffs walzen über den Doppelschlag der Trommeln.':
    'The Forge is working now: the bellows breathe, heavy hammers fall in a stumbling rhythm, and distorted riffs grind over the pounding double kick.',
  'Wenn der Chor aus der Esse einsetzt, knurrt darunter das Eisen.':
    'When the choir rises from the furnace, the iron growls beneath it.',
  'Die Schmiede erwacht': 'The Forge Awakens',
  'Die Glutschmiede ist erwacht: Obsidian, aus dessen Fugen die Glut sickert, Ströme flüssigen Eisens und Dornenfelder, über denen Asche regnet. Am Rand ragen geschmiedete Hörner ins Bild, Schranken aus glühenden Ketten versperren den Weg.':
    'The Forge has awoken: obsidian with embers seeping from every seam, rivers of molten iron and fields of thorns beneath a rain of ash. Forged horns reach in from the edges, and barriers of glowing chain bar the way.',
  'Die Brut des Ambossfürsten trägt jetzt Hörner, Glutaugen und Mäuler voller Schmiedeglut, und wer fällt, birst in einem Regen aus Schlacke und Funken. Selbst die Feuerwalze rollt mit glühenden Hörnern heran.':
    'The Anvil Lord\'s brood now bears horns, ember eyes and maws full of forge fire, and whatever falls bursts in a rain of slag and sparks. Even the Fire Roller comes grinding in with glowing horns.',
  'Im Kern lebt alles': 'Everything in the Core Is Alive',
  'Im Befallenen Kern hat die Seuche auch die Wächter verschlungen: Wirte kriechen als vollgesogene Zecken über den Boden und saugen Wracks mit pulsierenden Rüsseln aus, aus aufgeplatzten Hüllen starrt ein krankes Auge.':
    'In the Infested Core the plague has devoured the guardians too: hosts crawl across the floor as bloated ticks, draining wrecks through pulsing feeding tubes, and a sick eye stares out of every burst husk.',
  'Fleischwurzeln überwuchern die Türme, Blutegel lauern auf euer Schiff, und Nervenbahnen tragen Reizfunken vom Ganglion zu seinen bleichen Fresszellen.':
    'Flesh roots smother the turrets, leeches lie in wait for your ship, and nerve paths carry sparks from the ganglion to its pale devouring cells.',
  'Zähne im Sturm': 'Teeth in the Storm',
  'Kaum ist der Leitrochen versunken, schließt sich das Riff: Zähne aus schwarzem Gestein ragen abwechselnd von beiden Seiten in den Schlund, mitten hinein in die Sturmfront.':
    'The Storm Ray has barely sunk when the reef closes in: teeth of black rock jut into the chasm from either side, right into the heart of the storm front.',
  'Danach wird es nur enger. Durch den Wolkenschlund geht es weiter in ein Nadelriff, und erst wer dort heil herauskommt, hört den Leviathan rufen.':
    'From there it only gets tighter. Through the cloud gorge and on into a needle reef, and only those who make it out in one piece hear the Leviathan call.',
  'Klebrige Tinte': 'Sticky Ink',
  'Die Tinte der Vampirkalmare ist zäh geworden. Wer durch eine Wolke fliegt, kriecht nur noch halb so schnell und schleppt die Schwärze noch einen Moment mit sich, während der Kalmar schon nachzielt.':
    'The vampire squids\' ink has turned viscous. Fly through a cloud and you crawl at half speed, dragging the darkness with you for a moment while the squid takes aim.',
  'Ein violett schimmernder Saum verrät die Wolken jetzt auch im tiefsten Dunkel.':
    'A shimmering violet rim now betrays the clouds even in the deepest dark.',
  'Fetzen aus Gallerte': 'Shreds of Jelly',
  'Platzt im Tiefenschlund etwas in Feuer, regnet es keine Fleischbrocken mehr, sondern dunkle Gallertfetzen, in denen hier und da ein letzter Leuchtpunkt verglimmt.':
    'When something bursts into flame in the Abyss, it no longer rains chunks of flesh but dark shreds of jelly, a last light dying out here and there.',
  'Was im Schlund lauert': 'What Lurks in the Abyss',
  'Die Wesen des Tiefenschlunds haben ihre wahre Gestalt gezeigt: schwarze Haut, Reihen kalter Leuchtpunkte, Nadelzähne und blasse Perlaugen. Aalwürmer locken mit einem Köder vor dem Maul, Vampirkalmare spreizen ihre dornigen Arme.':
    'The creatures of the Abyss have shown their true form: black skin, rows of cold lights, needle teeth and pale pearl eyes. Gulper eels dangle a lure before their jaws, vampire squids spread their thorny arms.',
  'In den Laichballen zucken Embryonen mit leuchtenden Augen, unter den Gasblasen wehen Nesselfäden.':
    'Embryos with glowing eyes twitch inside the spawn clusters, and stinging threads drift beneath the gas bladders.',
  'Wer getroffen wird, zerfließt in einer dunklen Tintenwolke, in der die letzten Lichter verlöschen.':
    'Whatever you hit dissolves into a dark cloud of ink as its last lights die out.',
  'Der Leviathan im Dunkel': 'The Leviathan in the Dark',
  'Der Leviathan trägt jetzt die Haut des Abgrunds: fast schwarz, gesäumt von Reihen kalter Leuchtpunkte.':
    'The Leviathan now wears the skin of the abyss: nearly black, lined with rows of cold, glowing points.',
  'An seinen Schläfen sitzen Wabenorgane, die langsam atmen und grell aufglühen, sobald er seine Blitze lädt. Wer das sieht, hat einen Herzschlag Zeit.':
    'Honeycomb organs at his temples breathe slowly and flare bright the moment he charges his lightning. Whoever sees it has a heartbeat to react.',
  'Wo kein Licht hinreicht': 'Where No Light Reaches',
  'Der Tiefenschlund ist finster geworden. Unter euch klaffen lichtlose Schlünde, und was dort lebt, verrät sich nur durch Reihen kalter Leuchtpunkte.':
    'The Abyss has gone dark. Lightless chasms yawn beneath you, and whatever lives down there betrays itself only by rows of cold, glowing points.',
  'Quallen ziehen Fäden mit glimmenden Ködern hinter sich her, an den Rändern tasten Peitschenfäden voller Nadelzähne nach euch.':
    'Jellyfish trail threads tipped with glowing lures, and from the edges, whip filaments bristling with needle teeth reach out for you.',
  'Die treibenden Felsen tragen glimmende Wabenorgane, und Riegel aus Nadelzähnen versperren den Weg.':
    'The drifting rocks bear glowing honeycomb organs, and barriers of needle teeth block the way.',
  'Der Leitrochen erwacht': 'The Storm Ray Awakens',
  'Aus dem Abgrund steigt ein Zitterrochen mit Nadelzähnen, Perlaugen und gekrümmten Hörnern, zwischen denen Funken springen. Seine Elektroorgane glühen auf, während er Ladung sammelt.':
    'A torpedo ray rises from the abyss, all needle teeth, pearl eyes and curved horns with sparks leaping between them. Its electric organs flare as it gathers charge.',
  'Eine knisternde Hülle schützt ihn, bis er sich entlädt. Zu zweit tastet er voll geladen nach dem Energieband zwischen euren Schiffen, und nur der Blitz ins Band reißt ihn auf.':
    'A crackling shell guards him until he discharges. When two pilots fly, he reaches for the energy band between your ships once fully charged, and only lightning into the band tears him open.',
  'Allein bist du selbst der Blitzableiter: Lock ihn dicht unter seine Schwingen, warte, bis das Fadenkreuz erstarrt, und weich aus.':
    'Alone, you are the lightning rod: lure him close beneath his wings, wait for the crosshair to freeze, then break away.',
  'Die Wächter rüsten auf': 'The Wardens Arm Themselves',
  'Bastion-7 krallt sich mit vier Klammerbeinen an die Station, ihre Lüftungsgitter glühen rot, und um die Linse dreht sich eine Blende aus Stahllamellen.':
    'Bastion-7 clings to the station with four clamping legs, her vents glow red, and a shutter of steel blades turns around her lens.',
  'Der Kryokoloss trägt einen Kamm aus Eisnadeln und Hauer aus Kristall, alte Runen leuchten kalt unter seinem Panzer, und aus seinem Sehschlitz sinkt Frostatem.':
    'The Cryo Colossus wears a crest of ice needles and crystal tusks, ancient runes glow cold beneath its armour, and frost breath sinks from its visor.',
  'Am Totenadmiral hängen zerfetzte Segel und Kabel, die Funken sprühen, in seinen Wunden schwelt Feuer. Der Ambossfürst schwingt glühende Hörner, aus seinen Schloten lodert es, und aus seinem Glutmaul tropft flüssiges Eisen.':
    'Tattered sails and sparking cables hang from the Dead Admiral, and fire smoulders in its wounds. The Anvil Lord sweeps glowing horns, flames roar from its stacks, and molten iron drips from its furnace maw.',
  'Sie zeigen ihre Fratzen': 'They Show Their Faces',
  'Der Horizontfresser reißt einen Schlund voller Fangzähne auf, Dutzende Augen auf seinem Panzer folgen euch, Tentakel peitschen durch eine glühende Akkretionsscheibe.':
    'The Horizon Eater tears open a maw full of fangs, dozens of eyes on its shell follow you, and tentacles lash through a glowing accretion disc.',
  'Auf den Türmen des Heliarchen lodern Flammen, aus seinen Augenfenstern starrt Glut, und von ihm tropft geschmolzene Sonne. Der Obsidiankoloss trägt eine Splitterkrone, Scherben kreisen um ihn, und Ketten aus Runenlicht halten seine Fäuste.':
    "Flames blaze on the Heliarch's spires, embers glare from its eye windows, and molten sunlight drips from its body. The Obsidian Colossus wears a crown of shards, splinters circle it, and chains of rune light bind its fists.",
  'Um den Vielgesichtigen schweben klagende Masken, und sein Bild zerreißt immer wieder in Bildfehlern. Welcher von ihnen echt ist, verrät euch das trotzdem nicht.':
    'Wailing masks drift around The Many-Faced, and its image keeps tearing apart in glitches. It still will not tell you which of them is real.',
  'Das Nest eitert': 'The Nest Festers',
  'Was euch im Brutnest und im Befallenen Kern entgegenkriecht, ist krank geworden: fleckige Haut, schwarze Adern, gelbe Pusteln, Eiter, in dem sich Larven winden.':
    'Whatever crawls at you in the Brood Nest and the Infested Core has turned sick: blotched skin, black veins, yellow pustules, pus with larvae squirming inside.',
  'Würmer reißen ihre Zahnmäuler auf, Spucker sabbern, Ranken wachsen dornig mit eitriger Knolle, und von allem tropft Schleim. Selbst die Gewebeknoten im Weg sind zu wuchernden Geschwülsten angeschwollen.':
    'Worms tear open their toothed maws, spitters drool, tendrils grow thorny with festering bulbs, and slime drips from everything. Even the tissue knots in your way have swollen into creeping tumours.',
  'Die Bremsen kreischen': 'The Brakes Scream',
  'Trefft ihr die glühenden Bremsklötze der Feuerwalze im richtigen Moment, zucken sie auf, blitzen weiß und spucken Funken, begleitet von hartem Metallklang.':
    'Strike the glowing brake pads of the Fire Roller at the right moment and they jolt, flash white and spit sparks with a hard metallic clang.',
  'Ist eine Seite gepackt, rastet sie kreischend ein und glüht weiß, bis der Takt vorbei ist. Ein Schuss, der kurz vor dem Erlöschen losflog, zählt noch.':
    'Once a side is done, it locks in with a screech and glows white until the beat is over. A shot fired just before the glow fades still counts.',
  'Der Kern verrottet': 'The Core Rots',
  'Aus der Tiefe starrt es zurück': 'The Deep Stares Back',
  'Der Leviathan steigt als uraltes Raubtier aus dem Schlund: Stachelkamm, vernarbte Schuppen, Seepocken, Fangzähne über dem Maul, gelbe Schlitzaugen, die euch folgen, und vor seinem Rachen pendelt ein Leuchtköder.':
    'The Leviathan rises from the abyss as an ancient predator: a crest of spines, scarred scales, barnacles, fangs over its jaws, yellow slit eyes that follow you, and a glowing lure swaying before its maw.',
  'Den Glockenwurm überwuchern Kristalle, er hängt an einer Kette aus der Grottendecke, Splitter kreisen um ihn, und im dunklen Mund der Glocke lauern Augen.':
    'Crystals overgrow the Bell Wyrm, it hangs from the cave ceiling on a chain, shards circle around it, and eyes lurk in the dark mouth of the bell.',
  'Das Schwarmherz hat euch längst gesehen: Augen der Brut öffnen sich in Reaktor und Herz, Adern pumpen, Knochendornen brechen durchs Fleisch, Larven winden sich unter der Haut, und aus jeder Wunde tropft es.':
    'The Swarm Heart saw you long ago: brood eyes open in reactor and heart, veins pump, bone thorns break through the flesh, larvae squirm beneath the skin, and every wound drips.',
  'Der Mutterkern ist kein glatter Ball mehr: ein unförmiger, pochender Klumpen voller Blutergüsse, Adern und Eiterpusteln, gekrönt von Chitinstacheln.':
    'The Mother Core is no smooth orb anymore: a misshapen, throbbing mass of bruises, veins and pus blisters, crowned with chitin spikes.',
  'Unter seiner Haut winden sich Larven, Schleim tropft von ihm herab, Ranken tasten nach euch.':
    'Larvae writhe beneath its skin, slime drips from it, and tendrils grope for you.',
  'Öffnet er sich, starrt euch ein blutunterlaufenes Auge durch zähe Schleimfäden an. Trefft es, und Eiter und Larven spritzen heraus.':
    'When it opens, a bloodshot eye glares at you through stringy strands of mucus. Hit it, and pus and larvae spray out.',
  'Nur der Takt öffnet sie': 'Only the Rhythm Opens Her',
  'Die Brutmutter öffnet sich nie mehr von selbst. Nur wer ihre Brutsäcke im richtigen Moment trifft, reißt sie auf.':
    'The Brood Mother never opens on her own anymore. Only those who strike her sacs at the right moment tear her open.',
  'Jeder Treffer im Leuchten zuckt und platscht, Larven spritzen heraus, eine erledigte Seite glüht weiß.':
    'Every hit in the glow twitches and squelches, larvae spray out, and a finished side burns white.',
  'Die Säcke selbst sind widerlicher geworden: Adern, trüber Eiter, Larven darin, und es tropft.':
    'The sacs themselves are fouler now: veins, murky pus, larvae squirming inside, and they drip.',
  'Das Logbuch neu geschrieben': 'The Logbook Rewritten',
  'Die Versionshistorie liest sich jetzt wie ein Logbuch der Flotte: jede Version mit eigener Überschrift und wenigen klaren Worten.':
    'The version history now reads like the fleet\'s logbook: every version with its own headline and a few clear words.',
  'Das Nest erwacht': 'The Nest Awakens',
  'Dreimal schlägt jetzt das Herz des Brutnests, jedes Mal tiefer und schneller.':
    'The heart of the Brood Nest now beats three times, each one deeper and faster.',
  'Eine pochende rote Linie verrät, wie weit die Wände gleich zudrücken. Ein Weg bleibt immer offen.':
    'A throbbing red line warns how far the walls are about to close in. There is always a way through.',
  'Lebende Säcke': 'Living Sacs',
  'Die Brutsäcke der Brutmutter sind größer und glühen deutlich auf, wenn sie verwundbar sind.':
    'The Brood Mother\'s sacs are bigger and glow brightly when they are vulnerable.',
  'Wer einen dunklen Sack trifft, sieht ihn verkrusten und hört ihn sterbend brummen.':
    'Hit a dark sac and watch it crust over with a dying hum.',
  'Kein leichter Weg': 'No Easy Way',
  'Wer allein gegen die Brutmutter fliegt, kommt nur im Takt der Brutsäcke wirklich durch ihren Panzer.':
    'Flying solo against the Brood Mother, only the rhythm of her sacs truly breaks her shell.',
  'Die Brutmutter erhebt sich': 'The Brood Mother Rises',
  'Sie ist zäher geworden. Nur wer ihre leuchtenden Brutsäcke im Takt trifft, reißt sie auf.':
    'She is tougher now. Only hitting her glowing sacs in rhythm tears her open.',
  'Schwarmnadeln suchen bei ihr und der Feuerwalze die Schwachstellen statt des Panzers.':
    'Swarm needles now seek her weak spots and those of the Fire Roller instead of their armor.',
  'Flagge zeigen': 'Show Your Colors',
  'Biostorm trägt sein Abzeichen jetzt auch im Browser-Tab und auf dem Windows-Desktop.':
    'Biostorm now flies its emblem in the browser tab and on the Windows desktop.',
  'Meilenstein: Bereit zum Ausrücken': 'Milestone: Ready to Launch',
  'Resonanz als dritter Knopf, Koop-Training, analoger Stick, Bossjagd mit sechs zufälligen Bossen und Biostorm auf dem Handy: Die Staffel ist vollständig ausgerüstet.':
    'Resonance as a third button, co-op training, analog sticks, a Boss Rush of six random bosses and Biostorm on your phone: the squadron is fully equipped.',
  'Fester Griff': 'Firm Grip',
  'Am Handy sitzt der Steuerstick weiter innen, der Daumen findet ihn leichter.':
    'On phones the control stick sits further in, easier for your thumb to find.',
  'Kampf in der Hosentasche': 'War in Your Pocket',
  'Biostorm läuft auf Smartphone und Tablet: quer gehalten, mit Daumen-Stick, Bombe und Resonanz auf eigenen Knöpfen.':
    'Biostorm runs on phones and tablets: hold it sideways, steer with a thumb stick, bomb and resonate on their own buttons.',
  'Treffer lassen das Handy vibrieren. Von der Webseite aus lässt sich das Spiel als App ablegen und offline fliegen.':
    'Hits make your phone vibrate. From the website you can install the game as an app and fly offline.',
  'Die Gemeinde der Geblendeten': 'The Congregation of the Sunblind',
  'In der Sonnenkorona beten sie den Sonnentrinker an: Wesen aus ausgebleichtem Knochen und Blattgold, die zu lange ins Licht gestarrt haben. Aus ihren ausgebrannten Augen laufen Tränen aus Gold, und wer fällt, verglüht zu Asche.':
    'In the Solar Corona they worship the Sun Drinker: creatures of bleached bone and gold leaf who stared into the light for too long. Tears of gold run from their burnt-out eyes, and whatever falls burns away to ash.',
  'Schwarze Saugadern zapfen den Stern an, Sonnenflecken werden zu Schlünden mit bleichen Zähnen, und an der Kathedralenmauer glühen Spitzbogenfenster. In den Schildfelsen stecken die Gebeine derer, die vor uns Schatten gesucht haben.':
    'Black drain veins tap the star, sunspots turn into maws ringed with pale teeth, and pointed windows glow in the cathedral walls. The shield rocks hold the bones of those who sought shade here before us.',
  'Die Glutmotte breitet goldene Flügel mit starrenden Augen aus, und der Heliarch weint flüssiges Gold. Dazu erklingt eine Sonnenmesse aus Orgel, Chor und Totenglocke.':
    'The Ember Moth spreads golden wings full of staring eyes, and the Heliarch weeps molten gold. A solar mass of organ, choir and funeral bell sounds over it all.',
  'Das Ritual der Gebundenen': 'Ritual of the Bound',
  'Tief in der Vorläufergruft dröhnen Steingongs, eine Totenglocke ruft, und aus den Wänden flüstern die Gebundenen.':
    'Deep in the Precursor Crypt stone gongs drone, a death knell calls, and the bound whisper from the walls.',
  'Eine Knochenrassel schlägt den alten Rhythmus, bis die Klage der Toten zum Schlachtgesang wird.':
    'A bone rattle beats the ancient rhythm until the lament of the dead becomes a war chant.',
  'Die Gebundenen erwachen': 'The Bound Awaken',
  'In der Vorläufergruft stehen die Toten wieder auf: Leiber aus rissigem Obsidian, umwickelt mit vergilbten Grabbinden, die Augen schmale glimmende Schlitze. Wer fällt, zerbröselt zu Staub, und seine Seele steigt auf.':
    'In the Precursor Crypt the dead rise again: bodies of cracked obsidian wrapped in yellowed burial linen, their eyes thin glowing slits. Whatever falls crumbles to dust, and its soul drifts upward.',
  'Durch den Boden ziehen Sprünge voller Runenlicht, in offenen Gräbern liegen Gebundene, in der Wand starren sie aus ihren Nischen.':
    'Fractures full of rune light run through the floor, the bound lie in open graves and stare out of their niches in the walls.',
  'Der Skarabäuswächter trägt einen fauligen Totenschädel auf dem Rücken, und auch der Obsidiankoloss hat sich in Grabbinden gehüllt.':
    'The Scarab Warden carries a rotting skull on its back, and even the Obsidian Colossus has wrapped itself in burial linen.',
  'Die Krabbe gräbt sich ein': 'The Crab Burrows',
  'Die Gletscherkrabbe kämpft jetzt mit ihren Scheren: Die eine fegt einen Fächer aus Eissplittern übers Feld, die andere stößt sie mitten auf euch herab. Erst wenn eine Schere bricht, klafft ihr Panzer auf.':
    'The Glacier Crab now fights with its claws: one sweeps a fan of ice shards across the field, the other drives the whole beast down on top of you. Only when a claw breaks does its shell crack open.',
  'Angeschlagen taucht sie ins Eis. Ein Riss jagt euch durch den Boden, bis sie genau unter euch hervorbricht, und am Ende rast sie in blinder Wut quer durch den Schweif. Wo ihre Scheren aufschlagen, wachsen Eissäulen aus dem Boden.':
    'Wounded, it dives into the ice. A crack hunts you through the ground until it bursts out right beneath you, and at the end it charges across the tail in blind rage. Wherever its claws strike, pillars of ice grow from the ground.',
  'Packt sie einen von euch, beginnt ein Wettlauf: Das Eis um das Schiff wird dicker, und nur ein schneller Treffer des Partners ins offene Herz sprengt den Griff.':
    'If it seizes one of you, a race begins: the ice around the ship grows thicker, and only a swift hit from the partner into its open heart can break the grip.',
  'Der Zug entgleist': 'The Train Derails',
  'Der Panzerzug schießt jetzt aus jedem Wagen anders: Flammen aus dem Pflug, Mörsergranaten, ein Sperrfeuer und Minen, die übers Deck rutschen.':
    'Every car of the Armored Train now fires its own weapon: flames from the plough, mortar shells, a curtain of fire and mines that skid across the deck.',
  'Seine Kupplungen sind gepanzert. Nur wenn ihr ihn an beiden Bremslichtern staucht, glüht die hinterste auf. Jeder Wagen, der abreißt, stürzt brennend durchs Feld, und der Rest rast wütender weiter.':
    'Its couplings are armored. Only when you jam it at both brake lights does the rearmost one glow. Every car that tears loose tumbles burning through the field, and the rest races on in fury.',
  'Zuletzt bleibt die Lok allein. Sie richtet den Pflug auf euch und rammt senkrecht durch die Station.':
    'At the end only the engine remains. It turns its plough on you and rams straight down through the station.',
  'Der Rochen ruft den Sturm': 'The Ray Calls the Storm',
  'Der Leitrochen kämpft jetzt in drei Phasen: Erst gleitet er, dann stößt er im Sturzflug auf euch herab und lässt Blitzsäulen einschlagen, zuletzt tobt ein Gewitter aus Stromringen und Kettenblitzen. Ab der zweiten Phase trägt er eine Doppelladung – erst der zweite Blitz kurz nach dem ersten bricht seine Hülle.':
    'The Storm Ray now fights in three phases: first it glides, then it dives at you and calls down lightning pillars, and at last a storm of shock rings and chain lightning breaks loose. From the second phase on it carries a double charge – only a second bolt right after the first breaks its shell.',
  'Die Abrissbirne der toten Flotte': 'Wrecking Ball of the Dead Fleet',
  'Seile und Lichtvorhänge': 'Tethers and Curtains of Light',
  'Im Schiffsfriedhof treiben Rettungskapseln durchs Wrackfeld. Berührt eine, und sie hängt an eurem Zugseil. Schleppt sie in die Schleuse des Bergungsschiffs, bevor eine Mine aus der Tiefe das Seil zerreißt. Zu zweit treiben auch schwere Kapseln heran, die nur an zwei Seilen folgen.':
    'Escape pods drift through the Graveyard Fleet. Touch one and it hangs from your tow line. Haul it into the salvage ship\'s bay before a mine from the depths snaps the line. Together, heavy pods drift in as well, and they only follow on two lines.',
  'Über dem Frostschweif hängen Vorhänge aus Polarlicht. Surft ihren Saum von Ende zu Ende entlang, bis der ganze Vorhang aufflammt. Wer zu langsam ist, sieht die Felder wieder erlöschen. Fliegt ihr zu zweit im selben Vorhang, färbt er sich golden und zählt doppelt.':
    'Curtains of aurora hang over the Frost Trail. Surf their hem from end to end until the whole curtain flares up. Too slow, and the lit stretches fade out again. Fly the same curtain together and it turns golden and counts double.',
  'Lasso und Wrackbergung': 'Lasso and Salvage',
  'Im Sporenregen treiben leuchtende Schwärme herab. Fliegt einmal ganz um einen Schwarm, dann zieht sich das Lasso zu und alle Kugeln gehören euch. Wo Sporen aufschlagen, keimt Gift, und der Boden atmet im Herzschlag des Nests.':
    'In Spore Rain, glowing swarms drift down. Fly one full circle around a swarm and the lasso snaps shut, every orb is yours. Where spores strike, poison sprouts, and the floor breathes with the heartbeat of the nest.',
  'Im Trümmerfeld zerbricht das Wrack des Bosses über euch und schleudert Splitter in hohen Bögen heran. Allein fegt ihr die Reihe mit eurem Traktorschweif ab, zu zweit spannt ihr das Bergungsnetz quer darüber, doch zu weit auseinander reißt es.':
    'In the Debris Field, the boss wreck breaks apart above you and hurls shards in high arcs. Alone, you sweep the row with your tractor tail; together, you stretch the salvage net across it, but pull too far apart and it snaps.',
  'Der Strom aus Glut': 'The River of Embers',
  'Der Glutlauf führt euch über einen glühenden Lavastrom, der sich durch die Schmiede windet. Nur über der Lava sammelt ihr Glut, doch dort heizt sich das Schiff auf. Eisblaue Kühlbecken treiben am Ufer heran: kurz eintauchen, bevor die Hülle aufglüht.':
    'Ember Run takes you over a glowing river of lava winding through the forge. Only above the lava do you gather embers, but there your hull heats up. Ice-blue cooling pools drift in along the bank: dip in before your plating starts to glow.',
  'Zu zweit wirft das vordere Schiff einen kühlen Schatten nach hinten. Wer darin fliegt, kühlt sogar über der Lava ab, also wechselt euch an der Spitze ab.':
    'Together, the leading ship casts a cool shadow behind it. Whoever flies inside it cools down even above the lava, so take turns at the front.',
  'Regatta im Sonnenwind': 'Regatta in the Solar Wind',
  'Im Sonnenwind spannt jedes Schiff ein Segel aus Licht. Goldene Böen blähen es, und je voller es steht, desto mehr bringt jedes Lichttor der Regattabahn. Wer ein Tor verfehlt, verliert Wind, und der Sturm dreht ständig.':
    'In the solar wind every ship unfurls a sail of light. Golden gusts swell it, and the fuller it stands, the more each light gate of the regatta course pays. Miss a gate and you lose wind, while the storm keeps turning.',
  'Zu zweit segelt ihr im Windschatten: Wer dicht hinter dem anderen fliegt, füllt sein Segel von selbst.':
    'Together you sail in each other\'s wake: whoever flies close behind the other fills their sail on its own.',
  'Schotts und Schützenketten': 'Bulkheads and Gunner Chains',
  'Strömung und Takt': 'Current and Cadence',
  'Im Strömungsritt zieht eine Strömung quer durch den Schlund. Leuchtende Schlieren zeigen, wohin sie schiebt, und der Abgrund neigt sich mit. Die Ringe kommen als Ketten, die der Strömung folgen: Reitet sie, und ihr fliegt fast von selbst durch jeden Ring. Wer eine ganze Kette erwischt, kassiert einen Zuschlag.':
    'In Current Ride a current tears sideways through the abyss. Glowing streaks show where it pushes, and the deep tilts along with it. The rings arrive as chains that follow the flow: ride it and you glide through ring after ring almost on your own. Catch a whole chain and the deep pays extra.',
  'Der Klangtunnel singt jetzt im Takt der Musik. Jeder Ring trifft genau auf dem Schlag ein, seine Marke pulsiert mit, und jeder Treffer spielt den nächsten Ton einer Melodie. Zu zweit kommen die Ringe abwechselnd in euren Farben, und wer im Wechsel trifft, schlägt einen Akkord an. Allein zieht das Tempo zur Hälfte an.':
    'The Sound Tunnel now sings in time with the music. Every ring lands exactly on the beat, its mark pulsing along, and every hit plays the next note of a melody. Together the rings alternate in your colours, and trading hits strikes a chord. Alone, the tempo doubles halfway through.',
  'Die Schleusenflucht jagt euch dicht über dem Stationsboden durch einen Korridor. Eine Lichtbahn am Boden zeigt schon früh, wo die Lücke im nächsten Schott liegt, und die Schlösser glühen, sobald das Schott auftaucht: Brecht beide zugleich, und es fährt ganz auf. Zu zweit hat jeder sein Schloss in seiner Farbe.':
    'Airlock Escape hurls you down a corridor skimming the station floor. A strip of light on the deck shows early where the gap in the next bulkhead lies, and the locks glow the moment the bulkhead appears: break both at once and it slides wide open. Together, each of you owns a lock in your own colour.',
  'Im Schießstand rücken die Zieldrohnen in Formationen an. Jeder Treffer verlängert eure Lichtkette, eine entwischte Drohne kostet nur ein Glied. Zu zweit tragen die Drohnen eure Farben, und nur wer seine Farbe trifft, durchschlägt sie.':
    'In the Shooting Gallery the target drones close in as formations. Every hit lengthens your chain of light, and a drone that slips away costs only one link. Together, the drones wear your colours, and only the pilot of the matching colour can break them.',
  'Im Griff der Brunnen': 'In the Grip of the Wells',
  'Auf der Schleuderbahn liegt um jeden Schwerkraftbrunnen eine goldene Umlaufbahn. Berührt ihr sie, reißt sie euch mit, und die Sternsplitter darauf fliegen euch von selbst zu. Der Boden sinkt dabei wie ein Trichter in die Tiefe.':
    'On the Slingshot every gravity well wears a golden orbit. Touch it and it sweeps you along, and the star shards on it fly to you on their own. Below you the floor sinks away like a funnel into the deep.',
  'Lenkt nach außen, und die Bahn schleudert euch los; eine Leuchtspur zeigt vorher, wohin. Wer so von Bahn zu Bahn springt, wird belohnt. Nur wer ohne Bahn in den glühenden Kern fliegt, gerät ins Trudeln. Zu zweit kreist ihr gegenläufig, dann zählt jeder Splitter mehr.':
    'Steer outward and the orbit flings you loose; a trail of light shows where beforehand. Leap from orbit to orbit like that and you are rewarded. Only those who fly into the glowing core without an orbit go spinning. Together, circle in opposite directions and every shard is worth more.',
  Datenautobahn: 'Data Highway',
  'Im Datenstrom rast ihr jetzt über eine Datenautobahn. Echte Pakete kommen als Züge auf einer Spur und werfen einen kräftigen Schatten; Fälschungen bleiben schattenlos und zerfallen erst im letzten Moment zu Splittern.':
    'The Data Stream now races along a data highway. Real packets arrive as trains down a single lane and cast a heavy shadow; fakes stay shadowless and only shatter into splinters at the very last moment.',
  'Zwischen euren Schiffen liegt eine Leitung: Fangt beide kurz nacheinander ein Paket eurer Farbe, schließt sich die Prüfsumme. Allein füllt ihr sie mit zwei eigenen Paketen.':
    'A data link now runs between your ships: if you both catch a packet in your colour in quick succession, the checksum closes. Flying alone, two of your own packets fill it.',
  'Zeichen im Schacht': 'Signs in the Shaft',
  'Jede Bonus-Etappe beginnt jetzt mit einem Geisterschiff, das kurz vorfliegt, was zu tun ist. Gute Ziele zeigen schon beim Erscheinen ihre Landemarke am Boden, Gefahren einen roten Zackenschatten, und zu zweit leuchten eure Ziele in eurer Farbe.':
    'Every bonus stage now opens with a ghost ship that briefly flies what you have to do. Good targets show their landing mark on the floor the moment they appear, dangers cast a jagged red shadow, and when you fly together your targets glow in your own colour.',
  'Der Grabschacht dreht sich jetzt um euch, während ihr fallt. Die Runenmünzen kommen als Ketten, deren Bahn ihr am Boden ablesen könnt; wer eine ganze Kette fängt, wird belohnt. Zu zweit wechseln die Münzen zwischen euren Farben.':
    'The Tomb Shaft now turns around you as you fall. Rune coins come in chains whose path you can read on the floor; catch a whole chain and you are rewarded. Together, the coins alternate between your colours.',
  'Der Schatten des Echten': 'The Shadow of the Real',
  'Der Vielgesichtige lässt sich nicht mehr einfach ins Auge schießen. Nur sein echter Körper wirft einen langen Schatten auf den Boden, und erst wenn die Maske fällt, liegt das Auge offen. Zu zweit kreuzt ihr eure Peilstrahlen auf dem Echten. Allein stellt ihr euch in seinen Schatten und nagelt ihn fest, bis die Maske bricht.':
    'The Many-Faced no longer takes a shot to the eye for free. Only his real body casts a long shadow across the floor, and only when the mask falls does the eye lie bare. Together you cross your bearing beams on the real one. Alone you stand in his shadow and pin him down until the mask breaks.',
  'Er kämpft in drei Phasen: Erst spielt er mit drei Gesichtern. Dann füllt er den Spiegelsaal mit vier Körpern, und Scanbalken kommen paarweise. Zuletzt zerfällt sein Bild: Er sinkt tiefer, seine Körper springen, und ein Querscan fegt über das Feld.':
    'He fights in three phases: first he plays with three faces. Then he fills the hall of mirrors with four bodies, and scan bars come in pairs. At last his image decays: he sinks lower, his bodies leap, and a cross scan sweeps the field.',
  'Der Klöppel schlägt an': 'The Clapper Strikes',
  'Unter der Glocke des Glockenwurms hängt jetzt ein schwerer Klöppel und schaukelt im Takt. Wenn er außen leuchtet, gebt ihm mit einem Treffer Schwung, bis er an die Glocke schlägt: Ein gewaltiger Ton zerreißt die Kugeln, und die Glocke springt auf. Zu zweit stoßt ihr abwechselnd von beiden Seiten an, allein wie auf einer Schaukel von einer Seite.':
    "A heavy clapper now hangs beneath the Bell Wyrm's bell, swinging to the beat. When it glows at the end of its swing, a hit gives it momentum, until it slams into the bell: a mighty toll shatters the bullets around it and the bell cracks open. Together you push in turn from both sides; alone you push from one side, like on a swing.",
  'Er kämpft in drei Phasen: Erst läutet er Ringwellen in die Grotte. Dann bekommen die Wellen eine Lücke, hallen von der Wand zurück, und Splitter fallen von der Decke. Zuletzt sinkt die Glocke tiefer, schlägt auf jeden Takt, und sein Kopf stößt quer durchs Feld.':
    'He fights in three phases: first he tolls ring waves through the grotto. Then the waves gain a gap, echo back from the wall, and shards fall from the ceiling. Finally the bell sinks lower, strikes on every beat, and his head lunges across the field.',
  'Spiegel gegen die Sonne': 'Mirrors against the Sun',
  'Der Heliarch lässt sich nicht mehr einfach die Rüssel abschießen. Zwei Sonnenspiegel schweben im Feld: Schießt einen herum, bis er weiß glänzend auf sein Herz zeigt, und lockt dann den Brennstrahl hinein. Der Spiegel wirft das Licht zurück, und sein Sonnenherz liegt offen. Zu zweit hält einer den Spiegel, der andere spielt den Köder. Allein rastet ein ausgerichteter Spiegel kurz ein.':
    'The Heliarch no longer loses to a few shots at his trunks. Two sun mirrors float in the field: shoot one around until it gleams white and faces his heart, then lure his burning beam into it. The mirror hurls the light back, and his solar heart lies bare. Together one of you holds the mirror while the other plays the bait. Alone an aligned mirror locks in place for a moment.',
  'Er kämpft in drei Phasen: Erst trinkt er Licht und brennt. Dann steigen Flammenbögen aus dem Stern. Zuletzt sinkt er tiefer, Eruptionen fegen über das Feld, und nur der Schatten der Felsen rettet euch. Dafür jagt sein Strahl jetzt langsamer, als ihr fliegt.':
    'He fights in three phases: first he drinks light and burns. Then arcs of flame rise from the star. At last he sinks lower, eruptions sweep the field, and only the shadow of the rocks will save you. In return his beam now hunts slower than you fly.',
  'Die Faustfalle': 'The Fist Trap',
  'Die Fäuste des Obsidiankolosses schlagen dort ein, wo ihr fliegt, und bleiben danach kurz im Boden stecken. Dann glüht ihre Knöchelrune: Brecht sie, und Grabbinden schnüren die Faust fest. Sind beide Fäuste gebannt, reißt es ihn auf die Knie, und seine Maske birst. Zu zweit lockt einer die Faust, nur der andere kann sie bannen, dann tauscht ihr. Allein hält eine gebannte Faust lange genug, um die zweite zu locken.':
    "The Obsidian Colossus's fists crash down wherever you fly, then stay lodged in the floor for a moment. That is when the rune on the knuckles glows: break it, and burial wrappings bind the fist to the ground. With both fists bound, he is torn to his knees and his mask bursts. Together, one of you lures the fist and only the other can bind it, then you swap. Alone, a bound fist holds long enough to lure the second.",
  'Er kämpft in drei Phasen: Erst einzelne Schläge, Augensalven und Runenringe. Dann schlagen beide Fäuste kurz nacheinander zu, und jeder Aufprall wirft einen Splitterring. Zuletzt sinkt er tiefer, fegt mit der Faust quer übers Feld, und gebannte Fäuste speien Splitter.':
    'He fights in three phases: first single blows, eye salvos and rings of runes. Then both fists strike in quick succession, each impact hurling a ring of shards. At last he sinks lower, sweeps his fist across the whole field, and bound fists spit shards.',
  'Brennpunkt am Horizont': 'Focal Point at the Horizon',
  'Die Linse des Horizontfressers lenkt jeden Schuss an seinem Auge vorbei, doch unter ihm glühen jetzt zwei Brennpunkte am Boden. Wer darin steht und feuert, dessen Schüsse biegt die Linse in einem goldenen Bogen ins Auge. Glühen beide Hälften der Linse zugleich, zerbricht sie, und das Auge liegt offen. Allein glüht eine volle Hälfte lange genug nach, um zum anderen Brennpunkt zu fliegen.':
    "The Horizon Eater's lens bends every shot around its eye, but now two focal points glow on the floor beneath it. Stand in one and fire, and the lens bends your shots in a golden arc straight into the eye. When both halves of the lens glow at once, it shatters and the eye lies bare. Alone, a full half keeps glowing long enough to reach the other focal point.",
  'Er kämpft in drei Phasen: Erst Spiralen, gekrümmte Salven und jagende kleine Löcher. Dann rollen Gravitationswellen heran, deren Lücke von Welle zu Welle wandert. Zuletzt sinkt er tiefer, sein schwarzer Horizont wächst, und Gezeitenfäden schießen vom Boden hinauf ins Loch.':
    'It fights in three phases: first spirals, curving salvos and small hunting holes. Then gravity waves roll in, their gap shifting from wave to wave. At last it sinks lower, its black horizon swells, and tidal threads shoot from the floor up into the hole.',
  'Kreuzlicht über dem Wrack': 'Crosslight over the Wreck',
  'Der Totenadmiral zeigt sein Herz nur noch im Kreuzlicht. Jeder von euch trägt jetzt einen Suchscheinwerfer: Liegt nur ein Kegel auf dem grünen Totenherz, prallt fast alles ab. Kreuzt ihr beide Lichter darauf, sprengt das Licht seine Panzerklappen, und das Herz liegt offen. Allein zündet ihr eine treibende Leuchtboje, die ihr Licht von selbst auf das Herz richtet.':
    'The Dead Admiral now bares his heart only in crosslight. Each of you carries a searchlight: with a single beam on the green dead heart, almost everything glances off. Cross both beams on it and the light blasts his armour plates apart, laying the heart bare. Alone you ignite a drifting flare buoy that turns its light onto the heart by itself.',
  'Er kämpft in drei Phasen: Erst Breitseiten und Geschütze. Dann ruft er seine tote Flotte, und Geisterschiffe gleiten feuernd quer durchs Feld. Zuletzt geht er unter: Der Rumpf sinkt, das Licht bricht immer wieder zusammen, und Trümmer regnen herab.':
    'He fights in three phases: first broadsides and turrets. Then he calls his dead fleet, and ghost ships glide across the field, firing as they pass. At last he goes down: the hull sinks, the lights keep failing, and wreckage rains from above.',
  'Glühen und Abschrecken': 'Glow and Quench',
  'Der Ambossfürst lässt sich nicht mehr einfach in den Dampf locken. Heizt seinen Panzer, bis er weiß glüht, und sprengt genau dann ein Dampfventil an der Wand: Das glühende Eisen springt, und sein Kern liegt offen. Zu zweit schmiedet einer, der andere löscht. Allein glüht er länger nach, und ein Ladeschuss hält die Weißglut lange.':
    'The Anvil Lord no longer just wanders into the steam. Heat his armour until it glows white, then burst a steam valve on the wall at exactly that moment: the glowing iron cracks and his core lies bare. Together one of you forges while the other quenches. Alone the glow lingers longer, and a charge shot keeps it white for a long time.',
  'Er kämpft in drei Phasen: Erst die Esse mit Funkenringen und Feuersäulen. Dann reißt er seine Hämmer los, schlägt nach euch und hinterlässt Glutpfützen. Zuletzt gießt er flüssiges Eisen in Rinnen über das Feld, nur eine Bahn bleibt frei.':
    'He fights in three phases: first the forge with spark rings and fire pillars. Then he tears his hammers loose, smashes at you and leaves pools of embers behind. At last he pours molten iron down channels across the field, and only one lane stays clear.',
  'Kurzschluss im Zwinger': 'Short Circuit in the Kennel',
  'Bastion-7 hängt jetzt an zwei Pylonen, deren Strahlen ihren Schildring speisen. Wer sich in einen Strahl wirft, lässt den Pylon glühen, und nur glühend lässt er sich zerschießen. Fallen beide kurz nacheinander, schmilzt der Kern frei und liegt offen für euer Feuer.':
    'Bastion-7 now hangs between two pylons whose beams feed its shield ring. Throw yourself into a beam and the pylon starts to glow, and only a glowing pylon can be shot down. Bring both down in quick succession and the core melts free, open to your fire.',
  'Sie kämpft in drei Phasen: Erst Belagerung mit Salven, dann Sperrfeuer aus Mörsern und einem Laserzaun mit nur einer Lücke. Zuletzt entfesselt sie sich, rückt näher und fegt mit einem Dauerstrahl über das Feld.':
    'It fights in three phases: first a siege of salvos, then a barrage of mortars and a laser fence with a single gap. At last it breaks loose, closes in and sweeps the field with a sustained beam.',
  'Das Auge sucht einen Köder': 'The Eye Seeks a Lure',
  'Der Mutterkern öffnet sein Auge jetzt nur noch, um euch anzustarren. Sein Blick jagt einen Piloten und verbrennt jeden Schuss, der in ihn fliegt. Der Partner muss das Auge von der Seite treffen, solange es den Köder fixiert. Allein versteckt ihr euch hinter einem pochenden Knoten seiner Nährstränge: Der Blick brennt ihn durch, der Kern krampft, und das Auge liegt offen.':
    'The Mother Core now opens its eye only to stare you down. Its gaze hunts one pilot and burns every shot that flies into it. The partner has to strike the eye from the side while it fixes on the lure. Alone, you hide behind a throbbing node of its feeding strands: the gaze burns through it, the core convulses, and the eye lies open.',
  'Er kämpft in drei Phasen: Erst der einzelne Blick, dann ein Doppelblick, der die Rollen tauscht, und Gelege, die zu Larven schlüpfen. Zuletzt sinkt er tief ins Nest, pendelt weit aus, lässt Sporen regnen und schlägt mit Ranken nach euch.':
    'It fights in three phases: first a single gaze, then a double gaze that swaps the roles and clutches that hatch into larvae. At last it sinks deep into the nest, swings wide, rains spores and lashes at you with tendrils.',
  'Zangenhitze': 'Pincer Heat',
  'Der Kryokoloss trägt zwei Schmelznähte in seinem Eispanzer. Nur wenn beide zugleich glühen, platzt das Eis und sein Herz liegt offen. Zu zweit hält jeder seine Seite heiß. Allein brennt ein Ladeschuss eine Naht so tief an, dass ihr Zeit für die andere habt.':
    'The Cryo Colossus wears two melt seams in its ice armour. Only when both glow at once does the ice burst and lay its heart bare. Together, each of you keeps one side burning. Alone, a charge shot scorches a seam so deep that you have time for the other.',
  'Er kämpft jetzt in drei Phasen: erst ein Wall aus Eiszapfen und Frostnetzen, dann reißt er sich Eisfäuste aus den Pranken und schmettert sie euch entgegen. Zuletzt rücken Eiswände heran, und sein Frostatem fegt quer über das Feld.':
    'It now fights in three phases: first a wall of icicles and frost nets, then it tears ice fists from its claws and hurls them at you. At the end, walls of ice close in and its frost breath sweeps across the field.',
  'Der Atem der Tiefe': 'The Breath of the Deep',
  'Der Leviathan holt jetzt tief Luft: Ringe saugen sich in beide Kiemen, dann stehen sie für einen Atemzug weit offen. Brecht beide in diesem Moment, jeder Pilot eine, und er erstickt mit weit aufgerissenem Maul. Allein hilft eine Gasblase, die unter der fernen Kieme schwebt: Ihre Feuerwolke reißt sie auf, während ihr die nahe brecht.':
    'The Leviathan now draws a deep breath: rings are sucked into both gills, then they gape wide for a single breath. Break both in that moment, one pilot each, and it chokes with its maw torn wide open. Alone, a gas bladder drifting beneath the far gill helps: its fireball rips that gill open while you break the near one.',
  'Er kämpft in drei Phasen: Erst atmet er nur, dann zieht eine Gewitterwolke auf, deren Blitzvorhang nur eine Lücke lässt, und sein Schwanz peitscht quer durchs Feld. Zuletzt reißt ein Mahlstrom euch und jede Kugel in eine Spirale zu seinem Schlund.':
    'It fights in three phases: first it only breathes, then a storm cloud gathers whose lightning curtain leaves a single gap, and its tail lashes across the field. At the end a maelstrom drags you and every bullet in a spiral towards its maw.',
  'Der Spiegel bekommt Risse': 'The Mirror Cracks',
  'Der Spiegelwächter ist jetzt ganz verspiegelt: Jeder Schuss prallt ab und fliegt euch entgegen. Nur seine zwei Facettenlinsen öffnen sich im Takt, während eine Spiegelplatte unter ihm hin- und hergleitet. Trefft beide Linsen von den Flanken aus fast gleichzeitig, und der Spiegel zerspringt. Allein bleibt eine getroffene Linse kurz angeknackst, bis ihr auch die andere erwischt.':
    'The Mirror Warden is now mirrored all over: every shot glances off and flies right back at you. Only its two facet lenses open in rhythm while a mirror plate glides back and forth beneath it. Hit both lenses from the flanks almost at once, and the mirror shatters. Alone, a struck lens stays cracked for a moment until you catch the other one too.',
  'Er kämpft in drei Phasen: Erst Prismenfächer, dann bricht er sein Licht in drei Spektralstrahlen, die von den Wänden zurückprallen. Zuletzt birst die Platte zu kreisenden Scherben, und er springt durch Bildfehler. Nur sein Schatten verrät vorher, wo er landet.':
    'It fights in three phases: first prism fans, then it splits its light into three spectral beams that rebound off the walls. At last the plate bursts into whirling shards and it leaps through glitches. Only its shadow betrays where it will land.',
  'Die Motte meidet den Schatten': 'The Moth Shuns the Shadow',
  'Die Glutmotte kämpft jetzt in drei Phasen: Erst segelt sie oben und schluckt jeden Schuss mit ihren leuchtenden Flügeln, dann streut sie glühende Schuppen, die als Glutflecken am Boden brennen, zuletzt stürzt sie sich in den Stern und kehrt brennend zurück, mit einem Feuerkranz, durch dessen Lücke ihr fliegen müsst.':
    'The Ember Moth now fights in three phases: first she sails high and swallows every shot with her glowing wings, then she sheds burning scales that smoulder on the ground as embers, and at last she plunges into the star and returns aflame, ringed by a crown of fire you must fly through at its gap.',
  'Nur im Schatten erlischt sie und legt ihren Leib frei: Zu zweit stellt sich einer unter sie und hält das Feuer, bis sein Schatten die Flügel löscht, und der andere trifft. Allein folgt sie eurem Licht – lockt sie über einen Schildfels.':
    'Only in shadow does her light die and her body lie bare: together, one of you flies beneath her and holds fire until their shadow snuffs out her wings while the other strikes. Alone, she follows your light – lure her over a shield rock.',
  'Das Netz singt': 'The Web Sings',
  'Der Kristallweber kämpft jetzt in drei Phasen: Erst pendelt er an seinen klingenden Fäden, dann webt er ein Netz vor seinen Leib, an dem jeder Schuss abprallt – bis auf eine Masche, die im Takt unter die leuchtende Zinke wandert. Zuletzt reißt ein Faden, er stürzt sich mitten ins Feld und schreit.':
    'The Crystal Weaver now fights in three phases: first it swings on its singing threads, then it weaves a web before its body that turns back every shot – all but one mesh that drifts in time beneath the glowing prong. At last a thread snaps, and it plunges into the middle of the field, screaming.',
  'Sein Panzer gibt nur der Stimmgabel nach: Trefft die leuchtende Zinke, links und rechts im Wechsel, und stellt euch dafür auf ihre Seite – zu zweit jeder seine. Wer nur draufhält, kratzt bloß am Kristall.':
    "Its shell yields only to the tuning fork: strike the glowing prong, left and right in turn, from that prong's side – together, each of you takes one. Whoever just holds the trigger only scratches the crystal.",
  'Der Käfer sieht sein Spiegelbild': 'The Beetle Meets Its Reflection',
  'Der Skarabäuswächter kämpft jetzt in drei Phasen: Erst jagt euch sein Runenstrahl, dann gräbt er sich ein, ein Lichtriss kriecht euch unter dem Boden nach und er bricht dort hervor, wo ihr eben noch wart. Zuletzt spreizt er die Flügel und fegt mit einem zweiten Strahl übers Feld.':
    'The Scarab Warden now fights in three phases: first its rune beam hunts you, then it burrows, a crack of light creeps after you beneath the floor and it bursts out right where you just were. At last it spreads its wings and sweeps the field with a second beam.',
  'Links und rechts stehen nun Obsidianspiegel. Wer auf ihrer Rune steht, lässt den Spiegel glühen – lockt den Strahl darüber, und er schlägt in die eigene Scheibe zurück: Der Käfer stürzt auf den Rücken. Zu zweit hält einer die Rune, allein ladet ihr sie kurz an und lockt dann selbst.':
    "Obsidian mirrors now stand to the left and right. Whoever stands on a mirror's rune makes it glow – lure the beam across it and it lashes back into the beetle's own disc: the beetle crashes onto its back. Together one of you holds the rune, alone you charge it briefly and lure the beam yourself.",
  'Die Walze reißt sich los': 'The Roller Breaks Loose',
  'Die Feuerwalze kämpft jetzt in drei Phasen: Erst walzt sie oben quer und gießt ihre Feuersäule, dann rollt sie tiefer und lässt aus beiden Rädern zugleich Glut regnen, zuletzt reißt sie sich los und walzt quer durchs Feld auf euch zu. Ihre Bahn glüht noch lange nach.':
    'The Fire Roller now fights in three phases: first it rolls across the top and pours its pillar of fire, then it rolls lower and rains embers from both wheels at once, and at last it tears itself loose and crushes its way straight down the field towards you. Its track keeps glowing long after.',
  'Ihr Panzer bleibt zu, bis ihr sie bremst: Wenn die Bremsklötze aufleuchten, trefft beide – zu zweit jeder einen, allein schnell den einen und dann den anderen. Wer zu früh schießt, verbrennt den Klotz.':
    'Its armor stays shut until you brake it: when the brake shoes light up, hit both – together one each, alone first one and then quickly the other. Fire too early and you scorch the shoe.',
  'Der Wächter frisst sich satt': 'The Warden Gorges Itself',
  'Der Ereigniswächter kämpft jetzt in drei Phasen: Erst fängt er eure Schüsse und schleudert sie zurück, dann zieht er euch mit seinem Gezeitensog heran und wirft die Beute als Spirale, zuletzt stürzt er tiefer und lässt Glutarme um sich kreisen.':
    'The Event Warden now fights in three phases: first it catches your shots and hurls them back, then its tidal pull drags you in and it flings its prey out as a spiral, and at last it sinks lower and sends burning arms circling around it.',
  'Sein Fangfeld hat zwei Hälften. Füllt beide, bevor er zurückwirft, und es platzt: Allein fliegt ihr von einer Seite zur anderen, zu zweit nimmt jeder eine Hälfte.':
    'Its capture field has two halves. Fill both before it throws back and the field bursts: alone you fly from one side to the other, together each of you takes a half.',
  'Der Abschleppkreuzer kämpft jetzt in drei Wellen der Wut: erst wirft er seine Haken, dann hängt er ein Wrack an die Kette und schwingt es in weiten Bögen durch den Friedhof, am Ende stürzt er tiefer und hört nicht mehr auf.':
    'The Tow Cruiser now fights in three waves of fury: first it throws its hooks, then it chains a wreck to its winch and swings it in wide arcs across the graveyard, and in the end it sinks lower and never lets up.',
  'Seine Winde ist gepanzert, bis sie aufspringt: Allein lasst ihr euch packen und schießt die Klaue frei, zu zweit hält einer den Gezogenen fest, bis die Winde glüht.':
    'Its winch stays armoured until it bursts open: alone you let the claw grab you and shoot it loose, together one of you holds the captured ship until the winch glows.',
  'Die Klaue hat eine Schwäche': 'The Claw Has a Weakness',
  'Die Brut wird wütend': 'The Brood Grows Furious',
  'Die Brutmutter kämpft jetzt in drei Phasen. Erst brütet sie, dann spannt sie ihre Brutsäcke an Fangarmen weit auseinander, spinnt klebrige Fäden quer durchs Nest und wirft Gelege nach euch. Zuletzt reißt ihr Panzer, und sie springt auf euer Schiff.':
    'The Brood Mother now fights in three phases. First she broods, then she stretches her brood sacs far apart on tentacles, spins sticky threads across the nest and hurls clutches of eggs at you. At last her shell splits open and she leaps onto your ship.',
  'Ihr Maul öffnet sich nur, wenn ihr beide Brutsäcke im Leuchten trefft. Sonst splittert an ihrem Panzer nur Chitin.':
    'Her maw only opens when you hit both brood sacs while they glow. Anywhere else, only chitin splinters off her shell.',
  'Packt euch der Haken, leuchtet seine Klaue grün über eurem Schiff auf. Feuert, was ihr habt: Sie reißt unter euren Schüssen sichtbar auf und bricht, bevor die Winde euch an den Rumpf zieht.':
    'When the hook grabs you, its claw lights up green above your ship. Fire everything you have: it visibly cracks under your shots and breaks before the winch drags you against the hull.',
  'Zwei Ketten, kein Entkommen': 'Two Chains, No Escape',
  'Der Abschleppkreuzer schleudert seine zwei Ketten jetzt schon, kaum dass ihr ihn angekratzt habt. Wer ihn stellen will, muss fast den ganzen Kampf über zwei Haken zugleich ausweichen.':
    'The Tow Cruiser now hurls both chains the moment you scratch its hull. Whoever wants to bring it down has to dodge two hooks at once for almost the entire fight.',
  'Die Winde hungert': 'The Winch Hungers',
  'Der Abschleppkreuzer wirft seinen Haken jetzt viel öfter, zielt dorthin, wohin ihr ausweicht, und lenkt ihn im Flug nach. Angeschlagen schleudert er zwei Ketten zugleich.':
    'The Tow Cruiser now throws its hook far more often, aims where you are about to dodge and steers it in flight. Once wounded, it hurls two chains at once.',
  'Wen die Klaue einmal gepackt hat, den lässt sie kaum los. Zu zweit müsst ihr länger dagegenhalten, während die Winde euch beide unaufhaltsam heranzieht.':
    'Once the claw has a grip, it barely lets go. Together you must hold out longer while the winch drags you both relentlessly closer.',
  'Säure kennt keine Gnade': 'Acid Knows No Mercy',
  'Der Säurespeier im Befallenen Kern lässt sich nicht mehr einfach erschießen. Beim Einatmen leuchten zwei Kieferzangen. Erst wenn beide zugleich geknackt sind, reißt sein Maul auf. Zu zweit nimmt sich jeder eine Zange vor.': 'The Acid Maw in the Infested Core can no longer simply be shot down. As it inhales, two jaw pincers start to glow. Only when both are cracked at once does its maw tear open. Flying together, each of you takes one pincer.',
  'Angeschlagen häutet er sich, krallt sich an die Wand und zieht einen Säurestrahl quer durch die Halle. Nur eine schmale Lücke darin rettet euch.': 'Wounded, it sheds its skin, claws its way onto the wall and drags a jet of acid across the hall. Only a narrow gap in the stream will save you.',
  'Kurz vor dem Ende rast er: Säure regnet im Bogen herab, Pfützen ätzen sich in den Boden, und seine Brut schlüpft aus dem Maul.': 'Near the end it goes berserk: acid rains down in arcs, puddles eat into the floor, and its brood hatches from its maw.',
  'Bevor der Schwarm erwacht': 'Before the Swarm Awakens',
  'Ein Ladebildschirm hält die Staffel in Bereitschaft, bis jede Kreatur gezüchtet und jede Höhle geformt ist. Danach laufen Intro, Titel und Einflug ohne Ruckeln.':
    'A loading screen keeps the squadron on standby until every creature is bred and every cavern has taken shape. After that, intro, title and launch run without a stutter.',
  'Während der Balken wächst, gibt die Flottenleitung Tipps für den Einsatz, und die Höhlen des nächsten Sektors stehen schon bereit, während ihr noch beim Händler seid.':
    'While the bar fills, fleet command passes on tips for the mission, and the caverns of the next sector are already waiting while you are still at the trader.',
  'Meilenstein: Die Finsternis hat Gesichter': 'Milestone: The Darkness Has Faces',
  'Kein Sektor ist mehr, was er war: Jede der zwölf Welten hat ihre eigenen Bewohner bekommen, vom Brutnest über die Wiedergänger der toten Flotte bis zu den Blinden Schreiern der Echogrotte.':
    'No sector is what it used to be: each of the twelve worlds has its own dwellers now, from the Brood Nest to the revenants of the dead fleet to the Blind Howlers of the Echo Grotto.',
  'Boden, Wände und Hindernisse erzählen jetzt vom Grauen, das dort haust, jeder Abschuss endet auf seine eigene Art, und viele Sektoren haben neue, unheimliche Musik.':
    'Floors, walls and obstacles now tell of the horror that lives there, every kill ends in its own way, and many sectors have new, eerie music.',
  'Die Staffel fliegt in eine Galaxis, die zurückstarrt.': 'The squadron flies into a galaxy that stares back.',
  'Was im Dunkeln klickt': 'What Clicks in the Dark',
  'In der Echogrotte tropft Wasser und hallt von den Wänden zurück. Etwas tastet das Dunkel mit schnellen Klicks ab, immer dichter, und das Echo kommt zurück.':
    'In the Echo Grotto water drips and rings back off the walls. Something feels its way through the dark with rapid clicks, ever closer together, and the echo answers.',
  'Aus der Tiefe knurrt und atmet ein Schlund, fern heulen Stimmen ohne Worte, und über allem trägt eine hohle Melodie durch die Höhle.':
    'From the depths a maw growls and breathes, distant voices howl without words, and above it all a hollow melody carries through the cave.',
  'Die Grotte hat Zähne': 'The Grotto Has Teeth',
  'In der Echogrotte öffnen sich Schlünde im Gestein, Kränze aus Glaszähnen um eine glühende Kehle. Vom Rand ragen Fangzähne herein, und der Fels trägt Narben vergangener Schreie.':
    'Maws open in the rock of the Echo Grotto, rings of glass teeth around a glowing throat. Fangs reach in from the edges, and the stone bears the scars of old screams.',
  'Die Bewohner sind blind: bleiche Leiber ohne Augen, fast nur Maul, aus der Haut brechen Amethystnadeln. Ihre Kehlen glühen im Takt, und wer getroffen wird, stirbt mit einem letzten Schrei.':
    'Its dwellers are blind: pale, eyeless bodies that are almost all mouth, amethyst needles breaking through their skin. Their throats glow to the beat, and whatever you hit dies with one last scream.',
  'Der Kristallweber krabbelt jetzt auf borstigen Beinen heran und schnappt mit gezahnten Klauen, und auch der Glockenwurm hat seine Augen verloren.':
    'The Crystal Weaver now creeps in on bristling legs and snaps with serrated fangs, and even the Bell Wyrm has lost its eyes.',
  'Der Kern atmet': 'The Core Breathes',
  'Der Befallene Kern ist fast ganz zugewuchert: verquollene, violette Haut mit Pusteln, Eitertaschen und Augen, die zurückstarren. Fangarme mit Saugnäpfen tasten vom Rand herein.':
    'The Infested Core is almost completely overgrown: swollen violet skin with pustules, pus pockets and eyes that stare back. Tentacles with suckers grope in from the edges.',
  'Der Säurespeier hockt jetzt auf Spinnenbeinen, späht mit fünf gelben Augen und reißt ein Maul voller Nadelzähne auf.':
    'The Acid Maw now crouches on spider legs, watches with five yellow eyes and tears open a mouth full of needle teeth.',
  'Unter allem schlägt ein nasses Herz, die Station atmet, und eine lauernde Melodie kriecht durch die Gänge.':
    'Beneath it all a wet heart beats, the station breathes, and a lurking melody creeps through the corridors.',
  'Hinter den Kulissen: Testgelände': 'Behind the Scenes: Proving Ground',
  'Ein geheimes Testgelände für Entwickler. Wer schummelt, landet in keiner Bestenliste.':
    'A hidden proving ground for developers. Cheaters never reach the leaderboard.',
  'Sechs Köpfe der Hydra': 'Six Heads of the Hydra',
  'Die Bossjagd führt jetzt durch sechs zufällige Bosse statt alle zwölf. Jede Jagd nimmt einen anderen Weg zum Kern.':
    'The Boss Rush now hunts six random bosses instead of all twelve. Every hunt takes a different road to the Core.',
  'Neue Befehle': 'New Orders',
  'Die Bossjagd bekommt eigene Aufträge, darunter einen Boss ohne einen einzigen Treffer.':
    'The Boss Rush gets its own orders, including a boss beaten without taking a single hit.',
  'Im normalen Lauf verlangt das Kommando mehr: Elite-Jagd, schnelle Bosskämpfe, Resonanz im Gleichklang.':
    'In a regular run, command expects more: elite hunts, swift boss kills, resonance in unison.',
  'Feingefühl': 'Light Touch',
  'Der Gamepad-Stick steuert jetzt analog: leicht gekippt schleichen, voll gekippt rasen.':
    'Gamepad sticks are now analog: tilt gently to creep, push all the way to race.',
  'Eine Totzone bändigt ausgeleierte Sticks.':
    'An adjustable dead zone tames worn-out sticks.',
  'Ruhige Hand': 'Steady Hand',
  'Die Mausempfindlichkeit lässt sich in fünf Stufen einstellen.':
    'Mouse sensitivity can now be set in five steps.',
  'Eigene Übungsstrecke': 'A Range of Its Own',
  'Das Koop-Training hat seinen eigenen Platz unter Extras. Die Flugschule ist wieder kurz und knackig.':
    'Co-op training now has its own place under Extras. Flight school is short and sharp again.',
  'Gemeinsam lernen': 'Learning Together',
  'Vier neue Koop-Übungen: Doppeltreffer, Halten und holen, Köder und Schütze, Band als Anker.':
    'Four new co-op drills: Double Hit, Hold and Grab, Bait and Shooter, Tether as Anchor.',
  'Jede Übung verrät, wo im Einsatz das Muster wiederkommt. Allein gibt es einen Ersatz.':
    'Each drill tells you where the pattern returns in battle. Solo pilots get an alternative.',
  'Resonanz': 'Resonance',
  'Ein dritter Knopf: Abschüsse laden die Resonanz, voll entfesselt sie vier Sekunden Überladung mit rasendem Feuer.':
    'A third button: kills charge your resonance, and when full it unleashes four seconds of overload with blistering fire.',
  'Zünden beide Piloten fast zugleich, wird das Energieband zur Klinge, die Gegner zerschneidet und Kugeln löscht.':
    'When both pilots trigger it almost together, the energy tether turns into a blade that cuts enemies and erases bullets.',
  'Neue Abzeichen und die Lackierung Resonanz warten auf alle, die im Gleichklang fliegen.':
    'New badges and the Resonance paint await those who fly in unison.',
  'Hinter den Kulissen: Ordnung im Logbuch': 'Behind the Scenes: Logbook in Order',
  'Die Bordbücher wurden auf zwölf Sektoren nachgeführt. Im Spiel ändert sich nichts.':
    'The ship\'s logs were updated for twelve sectors. Nothing changes in the game.',
  'Die Echogrotte singt': 'The Echo Grotto Sings',
  'Ein hohler Kristall-Asteroid, in dem alles klingt. Eure Schüsse prallen am Kristall ab und treffen über Bande härter.':
    'A hollow crystal asteroid where everything resonates. Your shots ricochet off crystal and hit harder on the rebound.',
  'Wenn die Musik verstummt, zeigen nur noch eure Sonarringe die Grotte.':
    'When the music dies, only your sonar rings reveal the cave.',
  'In der Tiefe wartet der Glockenwurm, „Der singende Abgrund".':
    'In the depths waits the Bell Worm, "The Singing Abyss".',
  'Die Sonnenkorona brennt': 'The Solar Corona Burns',
  'Flug dicht über einem sterbenden Stern. Rollt die Eruption heran, schützt nur der Schatten der Schildfelsen.':
    'Fly low over a dying star. When the eruption rolls in, only the shadow of the shield rocks can save you.',
  'Der Heliarch, „Der Sonnentrinker", saugt den Stern aus. Kappt seine Rüssel, und er erstickt.':
    'The Heliarch, "The Sun Drinker", drains the star dry. Cut its trunks and it suffocates.',
  'Zu zweit tragt ihr einen Sonnenschirm aus Hitzeschild-Platten durch den Sturm.':
    'Together you carry a heat-shield parasol through the storm.',
  'Die Vorläufergruft öffnet sich': 'The Precursor Crypt Opens',
  'Eine uralte Gruft unter einem toten Mond. Runen öffnen die Tore, Wächterstatuen sehen alles.':
    'An ancient crypt beneath a dead moon. Runes open the gates, guardian statues see everything.',
  'Der Obsidiankoloss fällt nur, wenn ihr seine Runensteine in der richtigen Folge trefft.':
    'The Obsidian Colossus falls only when you strike its runestones in the right order.',
  'Die Trugbild-Bastion': 'The Mirage Bastion',
  'Eine vom Schwarm übernommene Maschinenfestung voller Illusionen. Ihr Gesetz: Nur Echtes wirft einen Schatten.':
    'A machine fortress taken by the swarm and full of illusions. Its law: only the real casts a shadow.',
  'Der Vielgesichtige, „Das Echo der Maschine", teilt sich in drei Körper. Kreuzt eure Peilstrahlen auf dem echten.':
    'The Many-Faced, "The Echo of the Machine", splits into three bodies. Cross your targeting beams on the real one.',
  'Neue Sterne am Horizont': 'New Stars on the Horizon',
  'Die Sternenkarte weitet sich für zehn Orte. Vier unbekannte Sektoren warten noch im Dunkeln.':
    'The star map expands to hold ten places. Four unknown sectors still wait in the dark.',
  'Eigentum der Flotte': 'Property of the Fleet',
  'Biostorm steht jetzt unter „Alle Rechte vorbehalten".':
    'Biostorm is now "All rights reserved".',
  'Der Hangar': 'The Hangar',
  'Jeder Pilot hat seine eigene Bühne mit großem Schiff, Formen und Farbfeldern.':
    'Each pilot gets a stage of their own with a big ship, hull shapes and color swatches.',
  'Sechs neue Schiffsformen, rein optisch, verdient über Abzeichen: Sichel, Rochen, Amboss, Horizontsegler, Wrackläufer und Sporenjäger.':
    'Six new hull shapes, purely cosmetic, earned with badges: Sickle, Ray, Anvil, Horizon Glider, Wreck Runner and Spore Hunter.',
  'Auftritt der Wächter': 'Enter the Guardians',
  'Mini-Bosse landen mit Druckwelle, tragen ihren Namen ins Bild und zerbrechen beim Abschuss in einem eigenen Todeskampf.':
    'Mini-bosses land with a shockwave, carry their name across the screen and break apart in a death throe all their own.',
  'Größer, wilder, hungriger': 'Bigger, Wilder, Hungrier',
  'Die Mini-Bosse sind gewachsen: Chitinbeine, Stachelschwänze, Hörner, Klingen und Geschützkuppeln.':
    'The mini-bosses have grown: chitin legs, barbed tails, horns, blades and gun turrets.',
  'Die Ankunft der Giganten': 'Arrival of the Giants',
  'Vor jedem Boss wird es dunkel, und sein Schatten zieht über euch hinweg. Dann landet er, erwacht und nennt seinen Namen.':
    'Before every boss the world goes dark and its shadow sweeps over you. Then it lands, awakens and speaks its name.',
  'Jeder Boss stirbt auf seine Art: Er zerspringt, versinkt, schmilzt oder fällt in sich zusammen, in Zeitlupe und mit grellem Schlussknall.':
    'Every boss dies its own way: it shatters, sinks, melts or collapses, in slow motion and with a blinding final blast.',
  'Im richtigen Moment': 'At the Right Moment',
  'Die Schwächen der Mini-Bosse leuchten nur kurz im Takt. Wer zu früh schießt, versiegelt sie.':
    'The mini-bosses\' weak spots glow only briefly in rhythm. Shoot too early and they seal shut.',
  'Das Herz ruft': 'The Heart Calls',
  'Vor dem Finale: Stille, ein rasender Herzschlag, Adern kriechen ins Bild, dann brüllt das Schwarmherz.':
    'Before the finale: silence, a racing heartbeat, veins creeping across the screen, then the Swarm Heart roars.',
  'Eigene Finale-Musik in drei Teilen, die mit jeder Phase härter wird, und ein langer, krampfender Todeskampf.':
    'A three-part finale score that grows harder with every phase, and a long, convulsing death.',
  'Nur gemeinsam': 'Only Together',
  'Zu zweit sind die Mini-Bosse weit zäher. Nur ihr Koop-Zug bringt sie wirklich zu Fall.':
    'In co-op the mini-bosses are far tougher. Only their co-op move truly brings them down.',
  'Klare Bahn': 'Clear Path',
  'In Strömungsritt und Glutlauf zeigen Zielmarken früh, wo der Ring wartet. Die Blitze kündigen sich länger an.':
    'In Current Ride and Ember Run, markers show early where the ring awaits. Lightning gives more warning.',
  'Die Kurve des Todes': 'The Curve of Death',
  'Der Horizontfresser zielt jetzt mit gekrümmten Salven. Eine leuchtende Punktkette zeigt die Bahn vorher an.':
    'The Horizon Eater now fires curving volleys. A glowing trail of dots reveals the path in advance.',
  'Atempause': 'Breathing Room',
  'Der Nervensturm im Kern zieht langsamer über das Feld. Die Lücke bleibt länger erreichbar.':
    'The nerve storm in the Core sweeps the field more slowly. The gap stays reachable longer.',
  'Der Drall': 'The Spin',
  'Der Horizontfresser verschluckte seine eigenen Kugeln. Jetzt schleudert der Drall sie auf gekrümmten Bahnen zu euch.':
    'The Horizon Eater used to swallow its own bullets. Now the spin of its disk flings them at you on curving paths.',
  'Stabile Verbindung': 'Stable Link',
  'Online fließen weniger Daten, und ein stiller Verbindungsabbruch wird schnell bemerkt. Der Mitflieger kehrt sofort zurück.':
    'Online play sends less data, and a silent dropout is caught quickly. Your wingmate rejoins at once.',
  'Der falsche Gegner': 'The Wrong Foe',
  'Ein Continue im Bosskampf rief versehentlich das Schwarmherz herbei. Jetzt kehrt der richtige Boss zurück.':
    'A continue during a boss fight summoned the Swarm Heart by mistake. Now the right boss returns.',
  'Stille zwischen den Sternen': 'Silence Between the Stars',
  'Die Story lässt sich Zeit: schwarze, stille Pausen zwischen den Abschnitten, damit die Musik nachklingen kann.':
    'The story takes its time: silent black pauses between chapters let the music fade out.',
  'Im Takt der Bilder': 'In Time with the Pictures',
  'Die Vorspann-Musik ist bedrohlicher und führt mit einem treibenden Anlauf direkt in den ersten Sektor.':
    'The prologue score is more ominous and launches with a driving run straight into the first sector.',
  'Nach dem Abspann wartet noch eine letzte Szene.':
    'After the credits, one final scene awaits.',
  'Wolf und Rabe': 'Wolf and Raven',
  'Vor dem ersten Lauf erzählt ein Vorspann, wie das Kerberos-System verstummte und zwei Abfangjäger aufbrachen.':
    'Before your first run, a prologue tells how the Kerberos system fell silent and two interceptors set out.',
  'Nach dem Sieg folgt ein Epilog vom Ende des Schwarms und dem Heimflug. Beides auch unter Extras.':
    'After victory comes an epilogue about the end of the swarm and the flight home. Both are also under Extras.',
  'Das Banner in der Mitte': 'Banner in the Center',
  'Im Fenstermodus steht das Logo mittig über dem Spielfeld.':
    'In windowed mode the logo sits centered above the playfield.',
  'Der Schild knackt': 'The Shield Cracks',
  'Treffer am Schild klingen härter. Wird der Schild knapp, pocht ein leiser Warnpuls.':
    'Shield hits sound harder. When your shield runs low, a quiet warning pulse throbs.',
  'Jeder Treffer zählt': 'Every Hit Counts',
  'Treffer spürt man: Das Schiff blinkt, der Schild platzt in Funken, der Rand glüht rot.':
    'You feel every hit: the ship flashes, the shield bursts in sparks, the edges glow red.',
  'Gamepads rumpeln bei Treffern, Bomben und Bossen. Die Stärke lässt sich einstellen.':
    'Gamepads rumble on hits, bombs and bosses. Strength is adjustable.',
  'Im Licht des Sektors': 'In the Sector\'s Light',
  'Der Rahmen ums Spielfeld nimmt die Farbe des Sektors an, und das Spielfeld füllt das ganze Fenster.':
    'The frame around the playfield takes on the sector\'s color, and the playfield fills the whole window.',
  'Die Seitenleiste zeigt eure Route, eure Aufträge und online die Verbindung.':
    'The side panel shows your route, your orders and, online, your connection.',
  'Ein Gesicht für den Schwarm': 'A Face for the Swarm',
  'Ein neues Logo: befallenes BIO mit blinzelndem Auge, darunter stählernes STORM.':
    'A new logo: an infested BIO with a blinking eye above a steel STORM.',
  'Der Weg zurück': 'The Way Back',
  'Die Online-Menüs haben einen Zurück-Eintrag wie alle anderen.':
    'The online menus now have a Back entry like every other menu.',
  'Schwächen im Panzer': 'Chinks in the Armor',
  'Zu zweit hat jeder Mini-Boss eine Schwäche, die nur Zusammenspiel offenlegt: Köder, Tauziehen, Kreuzfeuer.':
    'In co-op every mini-boss hides a weakness only teamwork reveals: bait, tug of war, crossfire.',
  'Neue Abzeichen und die Lackierung Gespann.':
    'New badges and the Tandem paint.',
  'Jeder Sektor verlangt jetzt Zusammenspiel im Flug: Knoten gleichzeitig treffen, Blitze durchs Energieband leiten, im Stromausfall die Lampe tragen.':
    'Every sector now demands teamwork in flight: hit nodes together, channel lightning through the tether, carry the lamp through a blackout.',
  'Allein gibt es einen Ersatz. Neue Abzeichen und die Lackierung Zwillingsstern.':
    'Solo pilots get an alternative. New badges and the Twin Star paint.',
  'Atempause im Gefecht': 'A Breather in Battle',
  'Das Pausenmenü trägt den Stil des Hauptmenüs, mit Sektorname und euren Aufträgen.':
    'The pause menu now matches the main menu, with the sector name and your orders.',
  'Die Kommandobrücke': 'The Command Bridge',
  'Das Hauptmenü ist neu: Pixel-Icons, eure Pilotenakte mit Bestwert und Abzeichen, Menüpunkte fliegen mit eigenem Klang ein.':
    'The main menu is reborn: pixel icons, your pilot file with best score and badges, entries that fly in with their own sound.',
  'Feuer und Leere': 'Fire and Void',
  'Die Glutschmiede: ein Lavamond, beherrscht vom Ambossfürsten. Zerschießt seine Kühlventile.':
    'The Ember Forge: a lava moon ruled by the Anvil Lord. Shoot out his cooling vents.',
  'Die Singularität: Ein Schwarzes Loch zieht an euren Schiffen und krümmt jeden Schuss. Dort lauert der Horizontfresser.':
    'The Singularity: a black hole tugs at your ships and bends every shot. The Horizon Eater lurks there.',
  'Nicht jeder Weg ist in jedem Lauf offen. Unbekannte Sektoren liegen als Schatten auf der Karte.':
    'Not every path is open in every run. Unknown sectors lie on the map as shadows.',
  'Trophäen aus dem Herzen': 'Trophies from the Heart',
  'Zwei Abzeichen des Finales schalten die Lackierungen Herzblut und Lichtbogen frei.':
    'Two finale badges unlock the Heartblood and Arc paints.',
  'Im Abspann schlägt das besiegte Schwarmherz ein letztes Mal.':
    'In the credits, the defeated Swarm Heart beats one last time.',
  'Hinter den Kulissen: Startcheck': 'Behind the Scenes: Preflight Check',
  'Vor jedem Start der Flotte läuft ein Startcheck, damit niemand vor leerem Himmel steht.':
    'A preflight check now runs before every launch, so no one is left staring at an empty sky.',
  'Das Schwarmherz': 'The Swarm Heart',
  'Das Finale in drei Phasen: ein überwucherter Reaktor mit Knochenklauen, zwei Hälften mit fegendem Lichtbogen und zuletzt das nackte Herz.':
    'The finale in three phases: an overgrown reactor with bone claws, two halves sweeping an arc of lightning and finally the naked heart.',
  'Die Kammer öffnet sich nur zwischen zwei Schlägen. Fangranken fesseln einen Piloten, der Partner schießt ihn frei.':
    'Its chamber opens only between two beats. Tendrils seize a pilot, and their partner must shoot them free.',
  'Ein eigenes Boss-Thema und zwei neue Abzeichen.':
    'Its own boss theme and two new badges.',
  'Hitze und Schwerkraft': 'Heat and Gravity',
  'Glutschmiede und Singularität nehmen Gestalt an: Gegner, Bosse, Kulissen und eigene Musik mit Ambossschlägen und Schwerkraftpuls.':
    'The Ember Forge and the Singularity take shape: enemies, bosses, backdrops and their own music of anvil strikes and gravity pulses.',
  'Licht im Hangar': 'Lights in the Hangar',
  'Das Hauptmenü blieb dunkel. Jetzt brennen die Lichter wieder.':
    'The main menu stayed dark. Now the lights are back on.',
  'Freie Sicht': 'Clear View',
  'Die Sektor-Wertung bleibt länger stehen und blendet aus, bevor der Sturzflug beginnt.':
    'The sector rating lingers longer and fades out before the dive begins.',
  'Eine Karte voller Gift': 'A Map Full of Poison',
  'Die Sternenkarte lebt: Der Kern verseucht sie mit rotem Schein und Ranken, die mit jeder Ebene wachsen.':
    'The star map comes alive: the Core poisons it with a red glow and tendrils that grow with every layer.',
  'Eure Schiffe fliegen den gewählten Weg, ein verrauschter Funkspruch meldet den Abflug.':
    'Your ships fly the chosen route while a crackling radio call reports departure.',
  'Jeder Sektor hat zwei Gesichter': 'Every Sector Has Two Faces',
  'Neue Ereignisse: Herzschlag im Brutnest, Gasstrudel, Hüllenbruch, Nervensturm, Glatteis und Magnetsturm.':
    'New events: Heartbeat in the Brood Nest, Gas Vortex, Hull Breach, Nerve Storm, Black Ice and Magnetic Storm.',
  'Wählt euren Weg': 'Choose Your Path',
  'Nach jedem Sektor wählt ihr auf der Sternenkarte das nächste Ziel. Online stimmt ihr ab.':
    'After each sector you choose your next target on the star map. Online, you vote.',
  'Frostschweif: Splitterdrohnen, Eisstürme und der Kryokoloss, dessen Panzer nur Hitze taut.':
    'Frost Tail: splinter drones, ice storms and the Cryo Colossus, whose armor only heat can thaw.',
  'Schiffsfriedhof: tote Geschütze erwachen, und der Totenadmiral kämpft im Dunkeln. Einer von euch trägt das Licht.':
    'Ship Graveyard: dead guns wake, and the Dead Admiral fights in darkness. One of you carries the light.',
  'Am Horizont': 'On the Horizon',
  'Frostschweif und Schiffsfriedhof werfen ihre Schatten voraus: Gegner, Bosse, Kulissen und Musik stehen bereit.':
    'Frost Tail and Ship Graveyard cast their shadows ahead: enemies, bosses, backdrops and music stand ready.',
  'Höherer Sold': 'Higher Pay',
  'Die Aufträge sind härter, dafür zahlt das Kommando 200 bis 300 Credits.':
    'Orders are harder, but command now pays 200 to 300 credits.',
  'Abzug und Steuer': 'Trigger and Stick',
  'Neuer Mausmodus: Tastatur oder Gamepad lenken, die Maus feuert und zündet die Bombe.':
    'New mouse mode: keyboard or gamepad steers, the mouse fires and drops the bomb.',
  'Für den Ruhm': 'For Glory',
  'Bestenliste, 20 Abzeichen, Lackierungen im Hangar und drei Aufträge je Lauf.':
    'Leaderboard, 20 badges, hangar paints and three orders per run.',
  'Neue Modi: Bossjagd und Bonus-Arcade. Dazu Speicherstand, Continues und eine Flugschule für Rekruten.':
    'New modes: Boss Rush and Bonus Arcade. Plus save games, continues and a flight school for recruits.',
  'Mitten im Lauf darf ein zweiter Pilot einsteigen, lokal oder online.':
    'A second pilot can join mid-run, locally or online.',
  'Die Hand am Steuer': 'Hand on the Controls',
  'Das Schiff lässt sich mit der Maus fliegen: Bewegen lenkt, Linksklick feuert, Rechtsklick zündet die Bombe.':
    'Fly with the mouse: move to steer, left click to fire, right click to drop a bomb.',
  'Enge Pässe': 'Narrow Passes',
  'Spaltwände, Engpässe und Slalom formen jeden Sektor. Schranken müssen aufgeschossen werden. Wer darunter eingeklemmt wird, ist verloren.':
    'Split walls, narrows and slaloms shape every sector. Barriers must be shot open, and anyone crushed beneath one is lost.',
  'Der Schwarm wird zahlreicher': 'The Swarm Multiplies',
  'Größere Formationen, dichteres Feuer, und manche Welle kehrt gespiegelt zurück.':
    'Larger formations, denser fire, and some waves return mirrored.',
  'Je näher der Kern, desto zäher und schneller der Feind. Eure Macht wächst langsamer.':
    'The closer to the Core, the tougher and faster the enemy. Your power grows more slowly.',
  'Ein heller Klang': 'A Brighter Tune',
  'Die Bonus-Etappen haben ihr eigenes, verspieltes Musikstück.':
    'The bonus stages have their own playful tune.',
  'Hinter den Kulissen: Der Testpilot': 'Behind the Scenes: The Test Pilot',
  'Ein unermüdlicher Testpilot fliegt jetzt jeden Sektor ab und misst, wie lange er braucht.':
    'A tireless test pilot now flies every sector and clocks how long it takes.',
  'Zähere Gegner': 'Tougher Foes',
  'Bosse halten länger durch, und die stärksten Kanonenstufen gibt es nur beim Händler.':
    'Bosses last longer, and the strongest cannon levels are sold only by the trader.',
  'Die Belohnung': 'The Reward',
  'Nach jedem Boss folgt eine Bonus-Etappe: 60 Sekunden Minispiel um Medaillen und Credits.':
    'After every boss comes a bonus stage: a 60-second minigame for medals and credits.',
  'Der Tiefenschlund': 'The Deep Maw',
  'Ein neuer Sektor in den Wolken eines Gasriesen: Sturmrochen, Funkenquallen und Blitzschranken.':
    'A new sector in the clouds of a gas giant: storm rays, spark jellies and lightning barriers.',
  'In der Tiefe atmet der Leviathan. Seine Kiemen öffnen sich im Wechsel.':
    'In the depths breathes the Leviathan. Its gills open in turn.',
  'Klarer Blick': 'Clear Sight',
  'Neue Seitenleisten mit großer Schrift und Pixel-Icons für jeden Piloten.':
    'New side panels with large text and pixel icons for each pilot.',
  'Danksagung': 'Acknowledgements',
  'Der Abspann nennt die Technik hinter dem Spiel.':
    'The credits now name the technology behind the game.',
  'Parade der Bestien': 'Parade of Beasts',
  'Im Abspann ziehen die Gegner größer vorbei.':
    'The enemies march by larger in the credits.',
  'Letzte Worte': 'Last Words',
  'Ein ausführlicherer Abschlusstext im Abspann, auf Deutsch und Englisch, während alle Gegner vorbeiziehen.':
    'A fuller closing text in the credits, in English and German, while every enemy passes by.',
  'Die Instrumente': 'The Instruments',
  'Die Seitenleisten zeigen Schild, Leben, Bomben, Waffe und Module jedes Piloten. Die Energie der Bosse steht direkt über ihnen.':
    'The side panels show each pilot\'s shield, lives, bombs, weapon and modules. Boss health hangs right above them.',
  'Das Biest bekommt Zähne': 'The Beast Grows Teeth',
  'Zwölf neue Gegnerarten, Hindernisse, Laserschranken und je Sektor ein Ereignis.':
    'Twelve new enemy types, obstacles, laser barriers and an event in every sector.',
  'Mini-Bosse zur Sektormitte und seltene Elite-Gegner mit goldenem Schein.':
    'Mini-bosses midway through each sector and rare elite enemies with a golden glow.',
  'Der Abspann endet mit persönlichen Worten und „Thanks for playing".':
    'The credits close with personal words and "Thanks for playing".',
  'Das Arsenal': 'The Arsenal',
  'Drei Hauptwaffen: Plasma, Lanze und Schwarmnadeln. Dazu der Ladeschuss.':
    'Three main weapons: Plasma, Lance and Swarm Needles. Plus the charge shot.',
  'Nah beieinander spannt sich zwischen beiden Schiffen ein Energieband und stärkt eure Waffen.':
    'Fly close together and an energy tether forms between your ships, strengthening your weapons.',
  'Der Händler verkauft Module, und nach jedem Boss gibt es Bronze, Silber oder Gold.':
    'The trader sells modules, and every boss earns you bronze, silver or gold.',
  'Die lange Nacht': 'The Long Night',
  'Ein Abspann mit eigener Musik, während beide Schiffe durch alle Sektoren stürzen.':
    'Credits with their own music as both ships dive through every sector.',
  'Pulsbombe, Kombo bis x8 und eine Rettungskapsel: Der Partner holt gefallene Piloten zurück.':
    'Pulse bomb, combos up to x8 and an escape pod: your partner can bring fallen pilots back.',
  'Alle Tasten frei belegbar, eine kleinere Trefferzone und ein teurerer Händler.':
    'Fully remappable controls, a smaller hitbox and a pricier trader.',
  'Tiefe Texturen': 'Deep Textures',
  'Hintergründe in doppelter Schärfe: pulsierendes Gewebe, Rumpfplatten mit Warnstreifen, rostige Station unter Biomasse.':
    'Backgrounds at twice the detail: pulsing tissue, hull plates with warning stripes, a rusted station beneath biomass.',
  'Funken und Rauch': 'Sparks and Smoke',
  'Funken, Rauch und Trümmer: Bosse qualmen, Treffer sprühen Schleim oder Metall, Triebwerke glühen.':
    'Sparks, smoke and debris: bosses smolder, hits spray slime or metal, engines glow.',
  'Luft zum Ausweichen': 'Room to Dodge',
  'Die Gegnerwellen feuern weniger und langsamer. Ausweichen ist wieder möglich.':
    'Enemy waves fire less and slower. Dodging is possible again.',
  'Licht im Dunkeln': 'Light in the Dark',
  'Neue Grafik mit doppelter Pixeldichte, Licht und Bloom, Druckwellen und Hitzeflimmern.':
    'New graphics with double pixel density, light and bloom, shockwaves and heat haze.',
  'Wer es schlicht mag, wählt im Optionsmenü die klassische Grafik.':
    'Prefer it plain? Choose classic graphics in the options.',
  'Das Erwachen': 'The Awakening',
  'Ein kurzes Intro mit Pixel-Brot weckt das Spiel und den Ton.':
    'A short intro with a pixel loaf wakes up the game and its sound.',
  'Erster Kontakt': 'First Contact',
  'Drei Sektoren, drei Taktik-Bosse, ein Händler und eine gemeinsame Kasse.':
    'Three sectors, three tactical bosses, a trader and a shared purse.',
  'Zu zweit an einer Tastatur oder online über einen Raumcode. Gamepads willkommen.':
    'Two pilots on one keyboard or online with a room code. Gamepads welcome.',
  // Changelog 0.6.62 (Trugbild-Bastion allein fairer)
  'Risse im Trugbild': 'Cracks in the Mirage',
  'Allein in der Trugbild-Bastion verrät sich die Lüge schneller: Neben jeder echten Platte flimmert jetzt eine falsche, und im Systemabsturz klaffen die Lücken weiter.':
    'Alone in the Mirage Bastion, the lie gives itself away sooner: beside every real plate a false one flickers, and during the system crash the gaps yawn wider.',
  'Zwischen den Zähnen des Slaloms lauert auf einsame Piloten keine Laserschranke mehr. Die Masken warten trotzdem.':
    'No laser gate lurks between the teeth of the slalom for lone pilots anymore. The masks are still waiting.',
  // Changelog 0.6.61 (Vorläufergruft allein fairer)
  'Allein unter Toten': 'Alone Among the Dead',
  'Wer ohne Partner in die Vorläufergruft hinabsteigt, findet die alten Tore gnädiger: Sie weichen weiter zurück, und die Zeitrune vergisst eure Berührung nicht mehr.':
    'Descend into the Precursor Crypt without a wingmate and the ancient gates show mercy: they draw back further, and the time rune no longer forgets your touch.',
  'Auch die Gebundenen drängen sich vor einem einzelnen Schiff nicht mehr so dicht. Ruhen werden sie trotzdem nicht.':
    'The Bound no longer crowd so tightly around a lone ship. That does not mean they rest.',
  // Changelog 0.6.60 (Schwarmherz: Griff der Ranke verständlicher)
  'Reiß dich los': 'Break Loose',
  'Packt euch die Ranke des Schwarmherzens, hält die Welt den Atem an. Ein Schatten eures Schiffs zeigt den einzigen Ausweg: dagegenhalten.':
    'When the tendril of the Swarm Heart seizes you, the world holds its breath. A shadow of your ship shows the only way out: fight the pull.',
  'Mit jedem Ruck platzt der Panzer weiter auf. Ihr seht es, ihr hört es, ihr spürt es.':
    'With every heave the armor splits further. You see it, you hear it, you feel it.',
  // Changelog 0.6.59 (Schwarmherz: Zerreißprobe)
  'Zerreißprobe': 'Torn Apart',
  'Seine Ranken packen nach euch. Lasst sie. Wer dagegenhält, reißt dem Schwarmherz den Panzer vom Leib, und euer Partner feuert in die offene Wunde.':
    'Its tendrils reach for you. Let them. Hold your ground and you rip the armor off the Swarm Heart, while your partner fires into the open wound.',
  'Zieht zu zweit den Reaktor auseinander, bis der Lichtbogen reißt. Allein haltet durch, bis die Ranke nachgibt.':
    'Together, pull the reactor apart until the arc snaps. Alone, hang on until the tendril gives way.',
  'Und wenn es stirbt, schlägt es mit allem um sich, was ihm geblieben ist.':
    'And when it is dying, it lashes out with everything it has left.',
  // Changelog 0.6.58 (Riesenschwert steckt im Schmiedebett)
  'Die Klinge im Schmiedebett': 'The Blade in the Forge Bed',
  'In der Glutschmiede liegt das Riesenschwert nicht mehr obenauf. Schlacke ist über Schneide und Griff erstarrt, die Spitze steckt tief im glühenden Grund.':
    'In the Forge the giant sword no longer lies on top. Slag has hardened over its edge and grip, and the tip is stuck deep in the glowing ground.',
  'Die Hämmer schlagen trotzdem weiter. Mit jedem Schlag flammt die Klinge auf, als wäre sie noch nicht fertig.':
    'The hammers keep striking all the same. With every blow the blade flares up, as if it were not finished yet.',
  // Changelog 0.6.57 (Sarkophag, Ungeheuer und Auge stecken im Boden)
  'Was der Boden festhält': 'What the Ground Holds',
  'Im Frostschweif ragt nur noch der Schädel aus dem Gletscher, der Rest des Ungeheuers verliert sich tief im Eis. In der Gruft haben Staub und geborstene Platten den Sarkophag halb begraben, und sein Deckel ist zerbrochen.':
    'In the Comet Tail only the skull still breaks through the glacier, the rest of the beast fades into the depths of the ice. In the crypt, dust and shattered slabs have half buried the sarcophagus, and its lid is broken.',
  'Und im Befallenen Kern schlägt das Fleisch selbst ein Auge auf. Es hat euch gesehen.':
    'And in the Infested Core the flesh itself opens an eye. It has seen you.',
  // Changelog 0.6.56 (Brustkorb im Boden versunken)
  'Vom Nest verschlungen': 'Swallowed by the Nest',
  'Der Brustkorb unter euch liegt nicht mehr obenauf. Das Nest hat ihn halb verschlungen: Rippen versinken im Gewebe, Ranken kriechen darüber, und tief darin schlägt noch immer das Herz.':
    'The ribcage beneath you no longer lies on the surface. The nest has half swallowed it: ribs sink into the tissue, tendrils crawl across them, and deep inside the heart still beats.',
  // Changelog 0.6.55 (Leviathan allein: längeres Atemfenster)
  'Ein Atemzug länger': 'One Breath Longer',
  'Wer dem Leviathan allein gegenübersteht, hat mehr Zeit, ihm die Luft zu nehmen. Er holt tiefer Atem, und das wird ihm zum Verhängnis.':
    'Those who face the Leviathan alone have more time to choke it. It breathes in deeper now, and that will be its undoing.',
  // Changelog 0.6.54 (Musik in Vorspann und Epilog)
  'Ohne Atempause': 'No Time to Breathe',
  'Die Musik von Vorspann und Epilog reißt nicht mehr ab: Ein Stück wächst aus dem anderen, bis der erste Sektor beginnt.':
    'The music of prologue and epilogue no longer breaks off: each piece grows out of the last until the first sector begins.',
  // Changelog 0.6.53 (Bosse und Mini-Bosse mit weniger Energie)
  'Risse im Panzer': 'Cracks in the Armor',
  'Die Bosse des Schwarms und ihre Vorboten halten weniger aus und fallen früher. Ihre Tricks kennen sie noch alle.':
    'The bosses of the swarm and their heralds can take less and fall sooner. They still know all their tricks.',
  'Nur wer zu zweit auf Hart fliegt, trifft sie in alter Stärke.':
    'Only pairs flying on Hard will meet them at full strength.',
  // Changelog 0.6.52 (Epilog, Sieg und Game Over)
  'Im Rachen des Schwarms': 'In the Maw of the Swarm',
  'Wer fällt, treibt zwischen den Zähnen des Schwarms, und das Auge sieht zu, bis das letzte Licht im Cockpit erlischt.':
    'Those who fall drift between the teeth of the swarm, and the eye watches until the last cockpit light dies.',
  'Wer siegt, sieht die Sonne hinter der toten Welt aufgehen, während auf dem Landedeck die Überlebenden jubeln.':
    'Those who win see the sun rise behind the dead world while the survivors cheer on the landing deck.',
  'Auch der Epilog zeigt sich neu: das berstende Schwarmherz, das Erwachen von Kerberos, der Flug nach Hause. Und etwas, das übrig blieb.':
    'The epilogue has a new look too: the Swarm Heart bursting, Kerberos waking up, the flight home. And something that was left behind.',
  // Changelog 0.6.51 (Titelbild, Intro, Vorspann, Logo)
  'Das Auge im Dunkel': 'The Eye in the Dark',
  'Hinter der Kommandobrücke hängt eine befallene Welt, und sie hat euch längst bemerkt. Seht ihr hin, sieht sie zurück.':
    'An infested world hangs beyond the bridge, and it noticed you long ago. Look at it, and it looks back.',
  'Im Labor schwimmt etwas im Tank. Ein Tastendruck, und das Glas bekommt Risse.':
    'Something floats in the tank down in the lab. One key press, and the glass begins to crack.',
  'Auch der Untergang von Kerberos zeigt sich neu: die Station, der Erzfrachter mit seiner Fracht, der Start der beiden letzten Jäger.':
    'The fall of Kerberos unfolds anew as well: the station, the ore freighter and its cargo, the launch of the last two fighters.',
  // Changelog 0.6.50 (mitschwingende Kamera)
  Schräglage: 'Banking Hard',
  'Zieht ihr hart zur Seite, legt sich die Welt unter euch in die Kurve. Und wenn der Sektor Fahrt aufnimmt, reißt es den Boden dem Horizont entgegen.':
    'Pull hard to the side and the world beneath you leans into the turn. And when the sector picks up speed, the ground is torn towards the horizon.',
  'Wem dabei flau wird: In den Optionen lässt sich die Kamera beruhigen oder noch wilder stellen.':
    'If your stomach objects: the options let you calm the camera down, or make it wilder still.',
  // Changelog 0.6.49 (große Kulissen)
  'Giganten in der Tiefe': 'Giants in the Deep',
  'Unter euch regt sich Riesiges. In jedem Sektor zieht jetzt etwas vorbei, gegen das eure Schiffe nur Staubkörner sind: ein schlagendes Herz im Brustkorb, ein Wal ohne Ende, ein Planet, der in Scherben geht.':
    'Something vast stirs beneath you. In every sector, things now drift by that make your ships look like specks of dust: a heart beating inside its ribcage, a whale without end, a planet breaking into shards.',
  'Es greift euch nicht an. Aber manches davon sieht euch nach.':
    'It does not attack you. But some of it watches you go.',
  // Changelog 0.6.48 (kräftigerer Schildbogen)
  'Schild unter Volllast': 'Shield at Full Burn',
  'Der Lichtbogen unter eurem Heck brennt jetzt breit und hell. Selbst im dichtesten Kugelhagel genügt ein Blick, und ihr wisst, wie viel euer Schild noch schluckt.':
    'The arc of light beneath your stern now burns wide and bright. Even in the thickest hail of bullets, one glance tells you how much your shield can still swallow.',
  // Changelog 0.6.47 (Power-up-Kapseln)
  'Beute mit Wahl': 'Salvage of Your Choice',
  'Was aus den Trümmern treibt, erkennt ihr jetzt auf einen Blick: große, leuchtende Kapseln mit klarem Zeichen und Namen.':
    'You can now tell at a glance what drifts out of the wreckage: large, glowing capsules with a clear symbol and name.',
  'Und sie warten nicht still. Kanone, Schild, Schnellfeuer, Bombe: Solange niemand zugreift, schaltet die Kapsel weiter, und ihr Lichtkranz verrät, was als Nächstes kommt. Greift sofort zu oder wartet auf das, was ihr braucht, solange der Schwarm euch lässt.':
    'And they do not wait quietly. Cannon, shield, rapid fire, bomb: as long as nobody grabs it, the capsule keeps switching, and its ring of light reveals what comes next. Take it at once or wait for what you need, for as long as the swarm lets you.',
  // Changelog 0.6.46 (längere Kettenreaktionen)
  'Lauffeuer im Schwarm': 'Wildfire in the Swarm',
  'Zerreißt es jetzt einen Großen, läuft die Glut weiter: von ihm zum Nächsten und von dort zum Übernächsten. Wartet, bis der Schwarm dicht steht, dann genügt ein einziger guter Schuss.':
    'When a big one tears apart, the embers now run on: from it to the next, and from there to the one after. Wait until the swarm is packed tight, and a single good shot is all it takes.',
  // Changelog 0.6.45 (Schildbogen, größere Seitenleisten)
  'Schild im Blick': 'Shield in Sight',
  'Unter eurem Heck glimmt jetzt ein Lichtbogen: der Rest eures Schilds, immer dort, wo ihr ohnehin hinseht. Mit jedem Treffer erlischt ein Stück davon, und wenn er rot pulsiert, trennt euch nur noch wenig vom Vakuum.':
    'An arc of light now glows beneath your stern: what is left of your shield, right where your eyes already are. Every hit puts out a piece of it, and once it pulses red, little stands between you and the vacuum.',
  'Auch die Bordinstrumente links und rechts wachsen auf großen Bildschirmen mit. Kein Blinzeln mehr, während der Schwarm näher kommt.':
    'The instruments to your left and right now grow with large screens as well. No more squinting while the swarm closes in.',
  // Changelog 0.6.44 (Tempo und Credit-Ketten in allen Sektoren)
  'Der Puls der Sektoren': 'The Pulse of the Sectors',
  'Jeder Ort eurer Route hat jetzt seinen eigenen Puls: In der Tiefe reißt euch die Strömung mit, neben dem Panzerzug rast ihr durch Kerberos, und im Befallenen Kern pumpt die Station euch Stoß um Stoß voran.':
    'Every place on your route now has its own pulse: in the deep the current sweeps you along, beside the Armored Train you race through Kerberos, and in the Infested Core the station pumps you onward, surge after surge.',
  'Dann wieder Stille. Zwischen den Wracks treibt ihr fast lautlos dahin, am Rand der Singularität dehnt sich die Zeit, und kurz vor so manchem Wächter hält der ganze Sektor den Atem an.':
    'Then silence again. Among the wrecks you drift almost without a sound, at the edge of the Singularity time stretches, and just before many a guardian the whole sector holds its breath.',
  'Überall locken jetzt Credit-Ketten, die schönsten dort, wo die Wände am nächsten sind.':
    'Chains of credits now beckon everywhere, the finest where the walls are closest.',
  // Changelog 0.6.43 (Schussklänge)
  'Gedämpftes Feuer': 'Muffled Fire',
  'Eure Bordwaffen grollen jetzt dunkler und leiser. Auch im längsten Dauerfeuer bleibt Platz für das, was da draußen nach euch schreit.':
    'Your guns now growl darker and quieter. Even in the longest barrage there is room to hear what is out there screaming for you.',
  // Changelog 0.6.42 (Fluggefühl)
  'Schneller als der Tod': 'Faster than Death',
  'Eure Schiffe beherrschen jetzt die Ausweichrolle: ein kurzer Stoß zur Seite, einmal um die eigene Achse, und der Kugelhagel greift ins Leere. Danach braucht das Triebwerk einen Atemzug.':
    'Your ships have learned the dodge roll: a short burst to the side, one spin around the axis, and the hail of bullets grasps at nothing. Afterwards the engine needs a moment to breathe.',
  'Die Maschinen haben Gewicht bekommen, ihre Flammen strecken sich beim Vorstoß, und wer eine Kugel haarscharf vorbeiziehen lässt, spürt seine Resonanz wachsen. Wie träge euer Schiff gleitet, bestimmt ihr in den Optionen.':
    'The machines have gained weight, their flames stretch as they surge ahead, and whoever lets a bullet pass by a hair feels their Resonance grow. How much your ship glides is up to you in the options.',
  'Das Brutnest zieht euch in seinen Schlund: mal ein Sturzflug durch enge Windungen, mal bange Stille vor der Brutmutter. Credit-Ketten locken dicht an die Wände.':
    'The Brood Nest drags you into its maw: now a plunge through tight coils, now an anxious hush before the Brood Mother. Chains of credits lure you close to the walls.',
  // Changelog 0.6.41 (Klang)
  'Der Krieg bekommt ein Echo': 'The War Finds Its Echo',
  'Jeder Schuss, jeder Treffer und jede Explosion klingt jetzt ein wenig anders, und was links im Bild geschieht, hört ihr auch links.':
    'Every shot, every hit and every explosion now sounds a little different, and what happens on the left of the screen is heard on the left.',
  'Plasma, Lanze und Schwarmnadeln haben jede ihre eigene Stimme, und Abschüsse knallen satter. Wenn ein Wächter erwacht, eine Pulsbombe zündet oder euer Schiff zerbricht, weicht sogar die Musik zurück.':
    'Plasma, lance and swarm needles each have a voice of their own, and kills land with more weight. When a guardian wakes, a pulse bomb goes off or your ship breaks apart, even the music falls back.',
  // Changelog 0.6.40 (Trefferwucht)
  'Wenn der Schwarm zerbirst': 'When the Swarm Bursts',
  'Jeder Abschuss trifft jetzt sein Ziel und euren Magen: Kleine Brut platzt trocken weg, große Leiber zerreißen in mehreren Schlägen und glühen am Boden nach, goldene Elite vergeht in einem Lichtkreuz.':
    'Every kill now lands on its target and in your gut: small brood pops dry, big bodies tear apart in several blasts and leave the ground glowing, golden elites go out in a cross of light.',
  'Zerbirst ein Großer mitten im Schwarm, reißt er die Kleinen neben sich mit. Und wer eine Welle bis auf den Letzten auslöscht, setzt einen Schlusspunkt aus Licht.':
    'When a big one bursts in the middle of the swarm, it takes the small ones beside it along. And wiping out a wave to the last one ends it with a final flash of light.',
  'Plasma, Lanze und Schwarmnadeln blitzen und schlagen jede auf ihre Art ein. Bei den schwersten Treffern hält die Welt einen Wimpernschlag den Atem an, abschaltbar in den Optionen.':
    'Plasma, lance and swarm needles each flash and strike in their own way. On the heaviest hits the world holds its breath for the blink of an eye, which you can switch off in the options.',
  // Changelog 0.6.39 (Xenoarchiv)
  'Akten der Grenzwache': 'Files of the Border Guard',
  'Unter Extras wartet jetzt das Xenoarchiv: Jede Kreatur, die ihr erlegt, bekommt eine Akte der Grenzwache mit Bild, Fundort und einem Funkspruch von Wolf oder Rabe.':
    'The Xeno Archive now waits under Extras: every creature you kill gets a Border Guard file with its picture, where it was found and a radio call from Wolf or Raven.',
  'Was ihr noch nicht kennt, bleibt im Rauschen verborgen, Gesichtetes zeigt nur seinen Schatten. Die Wächter am Ende eines Sektors verraten ihre Schwäche erst, wenn sie gefallen sind.':
    'What you have not met yet stays hidden in static, and what you have only sighted shows nothing but its shadow. The guardians at the end of a sector reveal their weakness only once they have fallen.',
  'Wer einen Sektor ganz erforscht, schließt seine Akte.': 'Explore a sector completely and its file is closed.',
  // Changelog 0.6.38 (Boss-Themen)
  'Jeder Riese singt sein Lied': 'Every Giant Sings Its Song',
  'Jeder Wächter am Ende eines Sektors hat jetzt sein eigenes Kampflied, gestimmt auf seine Welt: Herzschlag im Brutnest, Walruf aus dem Tiefenschlund, das Morsen der toten Flotte, Glockenschläge in der Echogrotte.':
    'Every guardian at the end of a sector now has its own battle song, tuned to its world: a heartbeat in the Brood Nest, a whale call from the Abyss, the Morse code of the dead fleet, bell strikes in the Echo Grotto.',
  'Treibt ihr ihn an die nächste Schwelle, steigert sich sein Lied mit ihm, bis zum letzten, rasenden Teil.':
    'Drive it to its next threshold and its song rises with it, all the way to the last, frenzied part.',
  'Und vor dem Schwarmherz erhebt sich ein Chor: Blech, Pauken und ein Motiv, das erst im allerletzten Kampf ganz erklingt.':
    'And before the Swarm Heart a choir rises: brass, timpani and a motif that only sounds in full in the very last fight.',
  // Schwierigkeitsstufen (js/diff.js, ab v0.6.37)
  'Drei Wege in den Schwarm': 'Three Paths into the Swarm',
  'Wer allein fliegt, hat jetzt ein Ersatzschiff mehr im Hangar, und die zähesten Wächter geben früher nach.':
    'Flying alone, you now have one more spare ship in the hangar, and the toughest guardians give way sooner.',
  'Zu zweit wählt ihr eure Stufe vor dem Start. Koop Normal schickt dichtere Schwärme gegen eure doppelte Feuerkraft.':
    'Together you pick your difficulty before launch. Co-op Normal sends denser swarms against your doubled firepower.',
  'Koop Hart ist für eingespielte Paare: ein gemeinsamer Vorrat an Schiffen, nur eine Bergung je Sektor, ein einziges Continue, und ohne euer Zusammenspiel kratzen die Waffen kaum am Panzer der Bosse. Wer es übersteht, trägt eigene Abzeichen.':
    'Co-op Hard is for pilots who fly as one: a shared pool of ships, a single rescue per sector, one continue only, and without teamwork your guns barely scratch the bosses\' armour. Survive it and you earn badges of your own.',
  'Koop-Stufe': 'Co-op difficulty',
  Hart: 'Hard',
  Solo: 'Solo',
  'Koop Normal': 'Co-op Normal',
  'Koop Hart': 'Co-op Hard',
  STUFE: 'DIFFICULTY',
  'Bossjagd · Solo': 'Boss rush · Solo',
  'Bossjagd · Koop Normal': 'Boss rush · Co-op Normal',
  'Bossjagd · Koop Hart': 'Boss rush · Co-op Hard',
  Feuertaufe: 'Baptism of Fire',
  'Auf Koop Hart durchspielen': 'Beat the game on Co-op Hard',
  Unzertrennlich: 'Inseparable',
  'Auf Koop Hart ohne Continue durchspielen': 'Beat the game on Co-op Hard without a continue',
  Blutsbund: 'Blood Pact',
  'Die Bossjagd auf Koop Hart überstehen': 'Survive the Boss Rush on Co-op Hard',
  Glutpakt: 'Ember Pact',
  Blutmond: 'Blood Moon',
  // >>> Xenoarchiv (js/xeno.js, Texte js/xenotext.js) – erzeugt, bitte im Block pflegen
  'Wurm': 'Worm',
  'Gliederwurm aus den Brutkammern. Jedes Glied lebt weiter, solange das letzte noch zuckt. Die Bergleute nannten sie Schachtaale, bevor die Schächte verstummten.': 'Segmented worm from the brood chambers. Every segment keeps living as long as the last one still twitches. The miners called them shaft eels, before the shafts went silent.',
  'Ich zähle zwölf Glieder. Und dann wieder zwölf.': 'I count twelve segments. And then twelve more.',
  'Spore': 'Spore',
  'Freischwebende Keimkapsel, kleinste Einheit des Schwarms. Treibt in Säulen und nährt sich von Wärme und Licht. Eine einzige davon brachte dieses System zum Schweigen.': 'Free-floating germ capsule, the smallest unit of the swarm. Drifts in columns and feeds on heat and light. A single one of them silenced this system.',
  'Klein, langsam, harmlos. So hat es angefangen, oder?': 'Small, slow, harmless. That is how it started, right?',
  'Qualle': 'Jelly',
  'Schwebender Gasbeutel mit Nesselkranz. Hält im Flug inne und feuert Ringsalven. Die Haut passt sich jedem Sektor an, der Bauplan darunter bleibt derselbe.': 'Hovering gas bladder with a crown of stingers. Stops mid-flight to fire ring volleys. Its skin adapts to every sector; the blueprint beneath never changes.',
  'Sie wartet, bis du nah genug bist. Dann wird es rundherum hell.': 'It waits until you are close enough. Then everything around you lights up.',
  'Pfeil': 'Dart',
  'Schneller Jäger mit Knochenschnabel. Fliegt im Keil an und löst sich dann einzeln zum Rammstoß. Vermutlich aus den Bordratten der Erzfrachter gewachsen.': 'Fast hunter with a bone beak. Approaches in a wedge, then breaks off one by one to ram. Most likely grown from the ship rats of the ore freighters.',
  'Der da hatte noch ein Halsband um. Ich will nicht darüber reden.': 'That one still had a collar on. I do not want to talk about it.',
  'Wandpocke': 'Wall Barnacle',
  'Sesshafter Schütze, an Wände und Träger gewachsen. Schält sich aus der Kruste, feuert und zieht sich zurück. Entfernte Exemplare wachsen aus Restgewebe nach.': 'Sessile shooter grown onto walls and girders. Peels out of its crust, fires and pulls back. Removed specimens regrow from leftover tissue.',
  'Klebe nicht an der Wand, Rabe. Die da tut nichts anderes.': 'Do not hug the wall, Raven. That is all those things do.',
  'Spalter': 'Splitter',
  'Schwerer Brutkörper voller Nachkommen. Platzt bei Zerstörung in fünf Richtungen auf. Die Probe zerfiel vor der Bergung in mehrere kleinere Proben.': 'Heavy brood body packed with offspring. Bursts open in five directions when destroyed. The sample fell apart into several smaller samples before recovery.',
  'Einer weg, fünf da. Das ist keine faire Rechnung.': 'One down, five up. That is not fair math.',
  'Brutsack': 'Brood Sac',
  'Pulsierender Eisack, in die Nestwände gelagert. Stößt in festen Abständen Larven aus. Wärmesignatur deutlich über der Umgebung: Er wird gefüttert.': 'Pulsing egg sac embedded in the nest walls. Ejects larvae at steady intervals. Heat signature well above ambient: something is feeding it.',
  'Erst den Sack, dann die Kinder. Sonst hören die nie auf.': 'Sac first, then the kids. Otherwise they never stop.',
  'Larve': 'Larva',
  'Frisch geschlüpfte Brut, blind und hungrig. Kriecht auf jede Wärmequelle zu, Triebwerke eingeschlossen. Lebensdauer ohne Wirt unbekannt, vermutlich lang.': 'Freshly hatched brood, blind and hungry. Crawls toward any heat source, engines included. Lifespan without a host unknown, presumably long.',
  'Sie hat an meinem Triebwerk genagt. An meinem Triebwerk, Wolf.': 'It was gnawing on my engine. My engine, Wolf.',
  'Spucker': 'Spitter',
  'Aufgeblähter Drüsenkörper mit Säurekammer. Spuckt Schleimbatzen, die als zähe Pfützen liegen bleiben und Schiffe bremsen. Die Säure frisst Panzerstahl in Minuten.': 'Bloated gland body with an acid chamber. Spits globs of slime that linger as sticky puddles and slow ships down. The acid eats through armor steel in minutes.',
  'Flieg um die Pfützen herum. Das Zeug klebt wie Teer.': 'Fly around the puddles. That stuff sticks like tar.',
  'Panzerkäfer': 'Armor Beetle',
  'Schwer gepanzerter Läufer mit weichem Bauch. Die Platten bestehen aus verschmolzenem Erzgestein der Minen. Der Rückenpanzer hält Dauerfeuer stand.': 'Heavily armored crawler with a soft belly. Its plates are fused ore rock from the mines. The back armor shrugs off sustained fire.',
  'Der trägt ein Stück Förderband auf dem Rücken. Die bauen mit unserem Zeug.': 'That one is wearing a piece of conveyor belt. They build with our stuff.',
  'Ranke': 'Tendril',
  'Nesttrieb, der aus den Wänden quer ins Feld schießt. Kündigt sich durch rotes Glimmen an der Wurzel an. Durchtrennte Ranken bluten, wachsen aber nicht nach.': 'Nest shoot that lashes out across the field from the walls. Announces itself with a red glow at the root. Severed tendrils bleed, but they do not regrow.',
  'Wenn die Wand rot glimmt, nimm Abstand. Die greift.': 'When the wall glows red, keep your distance. It grabs.',
  'Sturmrochen': 'Storm Ray',
  'Gleitet in Staffeln durch die Sturmwolken des Gasriesen. Lädt sich an Blitzen auf und gibt die Ladung als Salve ab. Vor dem Befall vermutlich harmlose Planktonfresser.': 'Glides in squadrons through the storm clouds of the gas giant. Charges itself on lightning and releases the charge as a volley. Before the infestation, most likely harmless plankton eaters.',
  'Sie fliegen schöner als wir. Das nehme ich ihnen übel.': 'They fly prettier than we do. I hold that against them.',
  'Gasblase': 'Gas Bladder',
  'Treibender Gassack aus den lichtlosen Schichten des Schlunds. Der Kern sammelt Faulgas, bis die Haut reißt; die Feuerwolke reicht weiter als vermutet. Nicht in Formation annähern.': 'Drifting gas sac from the lightless layers of the abyss. Its core gathers foul gas until the skin tears; the fire cloud reaches farther than expected. Do not approach in formation.',
  'Wolf, das Ding hat mir gerade zugezwinkert. Kurz bevor es geplatzt ist.': 'Wolf, that thing just winked at me. Right before it popped.',
  'Funkenqualle': 'Spark Jelly',
  'Funkenquallen treten nur paarweise auf. Zwischen den Glocken springt im Takt ein Lichtbogen über, angekündigt durch kurzes Flackern. Wer die Linie kreuzt, wenn sie brennt, verliert seine Bordelektronik.': 'Spark jellies only appear in pairs. An arc jumps between the bells in rhythm, announced by a brief flicker. Whoever crosses the line while it burns loses their onboard electronics.',
  'Zähl mit. Flackern, dann Strom. Dazwischen durch.': 'Count along. Flicker, then current. Through the gap in between.',
  'Kalmar': 'Squid',
  'Großer Kopffüßer, der oben im Bild verharrt und Tintenwolken ausstößt. Die Tinte schluckt Licht und Sicht. Die gelben Augen bleiben in der Wolke als Einziges sichtbar.': 'Large cephalopod that hangs near the top and spews ink clouds. The ink swallows light and vision. Its yellow eyes are the only thing still visible inside the cloud.',
  'Ich sehe nichts. Doch. Augen. Ich wünschte, ich sähe nichts.': 'I cannot see anything. Wait. Eyes. I wish I could see nothing.',
  'Geschützturm': 'Gun Turret',
  'Bodengeschütz der Stationsverteidigung, vom Schwarm übernommen. Legt erst einen Zielstrahl, kurz darauf folgt der Schuss genau dorthin. Auch in den Wracks der verlorenen Flotte noch scharf.': 'Ground gun of the station defense, taken over by the swarm. Lays down a targeting beam first; moments later the shot lands exactly there. Still live even in the wrecks of the lost fleet.',
  'Wenn der rote Strich auf dir liegt, bist du schon zu spät.': 'If the red line is on you, you are already too late.',
  'Minenleger': 'Minelayer',
  'Umgebauter Bergbaulader. Wirft Sprengladungen aus, die immer schneller blinken und dann als langsamer Splitterring zerfallen. Seine Ladung stammt aus den Minenlagern der Station.': 'Converted mining loader. Drops explosive charges that blink faster and faster, then break apart into a slow ring of shrapnel. Its payload comes from the station mine stores.',
  'Der Zünder piept im Takt von meinem Herzschlag. Nur schneller.': 'The fuse beeps in time with my heartbeat. Just faster.',
  'Panzerdrohne': 'Armor Drone',
  'Gepanzerte Wachdrohne der Station. Kreist um einen Piloten und zeigt ihm stets die Panzerfront. Beim Seitenwechsel dreht sie kurz das Triebwerk zum Ziel.': 'Armored guard drone of the station. Circles a pilot and always shows it the armored front. When it switches sides, it briefly turns its engine toward its target.',
  'Sie starrt dich an. Lass sie starren, ich nehme den Rücken.': 'It is staring at you. Let it stare, I will take the back.',
  'Schildträger': 'Shield Bearer',
  'Unterstützungseinheit mit Schildprojektor. Legt Schutzfelder über bis zu drei Gegner in seiner Nähe. Fällt der Träger, erlöschen alle Felder zugleich.': 'Support unit with a shield projector. Lays protective fields over up to three enemies nearby. When the bearer falls, every field goes out at once.',
  'Immer zuerst den Sanitäter. Hat mir mein Ausbilder beigebracht.': 'Always the medic first. My instructor taught me that.',
  'Wirt': 'Host',
  'Ehemaliges Besatzungsmitglied, vollständig vom Schwarm durchwachsen. Kriecht zu Wracks und richtet sie als Hülle wieder auf. Identität nicht mehr feststellbar.': 'Former crew member, completely overgrown by the swarm. Crawls to wrecks and raises them again as husks. Identity can no longer be determined.',
  'Nicht hinsehen, Rabe. Einfach nicht hinsehen.': 'Do not look, Raven. Just do not look.',
  'Hülle': 'Husk',
  'Von einem Wirt wieder aufgerichtetes Wrack. Bewegt sich ohne Antrieb, getragen von Gewebe, das durch alle Nähte quillt. Schwach, aber zahlreich, solange Wirte leben.': 'A wreck raised again by a host. Moves without propulsion, carried by tissue that oozes through every seam. Weak, but numerous for as long as hosts live.',
  'Das war mal ein Schiff. Jetzt ist es eine Marionette.': 'That used to be a ship. Now it is a puppet.',
  'Hybridturm': 'Hybrid Tower',
  'Wandgeschütz aus Stahl und Fleisch. Das Gewebe heilt die Panzerung, solange es lebt. Zuerst das Gewebe, dann den Stahl.': 'Wall gun made of steel and flesh. The tissue heals the armor for as long as it lives. Tissue first, then the steel.',
  'Die Station blutet. Ich wusste nicht, dass Stahl bluten kann.': 'The station is bleeding. I did not know steel could bleed.',
  'Parasit': 'Parasite',
  'Kleiner Klammerer, der sich unter ein Schiff heftet und die Waffensysteme anzapft. Feuerrate sinkt, solange er sitzt. Schnelle Richtungswechsel schütteln ihn ab.': 'Small clinger that latches beneath a ship and taps into its weapon systems. Fire rate drops for as long as it holds on. Sharp changes of direction shake it off.',
  'Ich habe einen blinden Passagier. Wolf, ich tanze jetzt.': 'I have a stowaway. Wolf, I am dancing now.',
  'Nervenknoten': 'Nerve Node',
  'Schaltstelle im Nervennetz des Kerns, bewacht von kreisenden Wachzellen. Wird er zerstört, krampft alles in der Nähe für einen Moment.': 'Relay in the nerve net of the core, guarded by circling sentry cells. When it is destroyed, everything nearby cramps for a moment.',
  'Triff den Knoten, und der ganze Schwarm zuckt. Das gefällt mir.': 'Hit the node and the whole swarm twitches. I like that.',
  'Zelle': 'Cell',
  'Wachzelle eines Nervenknotens. Kreist in Sechsergruppen um ihren Knoten und fängt Schüsse ab. Ohne Knoten treibt sie ziellos.': 'Sentry cell of a nerve node. Circles its node in groups of six and intercepts shots. Without its node it drifts aimlessly.',
  'Leibwächter. Sogar der Schwarm hat Leibwächter.': 'Bodyguards. Even the swarm has bodyguards.',
  'Splitterdrohne': 'Shard Drone',
  'Eiskristall mit Bewegungstrieb, aus dem Schweif des Kometen gelöst. Blitzt kurz auf und stürzt dann geradewegs auf sein Ziel. Im Frostschweif erfroren, aber nicht tot.': 'Ice crystal with a will to move, broken off the comet tail. Flashes briefly, then dives straight at its target. Frozen in the frost tail, but not dead.',
  'Wenn es glitzert, ausweichen. Nicht bewundern.': 'When it glitters, dodge. Do not admire it.',
  'Frostspinner': 'Frost Spinner',
  'Spinnenartiges Wesen, das Netze aus gefrorenem Gas spannt. Getroffene Schiffe werden für einige Sekunden träge. Die Netze halten länger als jede bekannte Faser.': 'Spider-like creature that spins webs of frozen gas. Ships caught in them turn sluggish for a few seconds. The webs hold longer than any known fiber.',
  'Meine Steuerdüsen sind eingefroren. Und ich hasse Spinnen.': 'My thrusters are frozen. And I hate spiders.',
  'Spiegelkristall': 'Mirror Crystal',
  'Kristallkörper mit spiegelnder Oberfläche. Wirft Schüsse zurück, solange er glänzt. Wird er matt, ist er verwundbar.': 'Crystal body with a mirrored surface. Throws shots back for as long as it shines. When it dulls, it is vulnerable.',
  'Feuer einstellen, bis er matt wird. Ich meine es ernst, Rabe.': 'Cease fire until it dulls. I mean it, Raven.',
  'Kometenbrocken': 'Comet Chunk',
  'Brocken aus dem Kometenkern, vom Schwarm in Bewegung gesetzt. Zerfällt beim Abschuss in drei Splitter, die weiterfliegen. Enthält Spuren organischen Materials.': 'Chunk of the comet core, set in motion by the swarm. Breaks into three fragments when shot, and they keep flying. Contains traces of organic matter.',
  'Der Komet hat Junge. Natürlich hat er Junge.': 'The comet has babies. Of course it has babies.',
  'Bergungsdrohne': 'Salvage Drone',
  'Bergungsdrohne der verlorenen Flotte, noch immer auf Suche. Ihr Scheinwerfer tastet das Wrackfeld ab. Wer zu lange im Lichtkegel bleibt, bekommt eine Salve.': 'Salvage drone of the lost fleet, still searching. Its searchlight sweeps the wreck field. Whoever stays in the cone too long gets a volley.',
  'Sie sucht Überlebende. Sie hat nur vergessen, was sie mit ihnen machen soll.': 'It is looking for survivors. It just forgot what to do with them.',
  'Totes Geschütz': 'Dead Turret',
  'Geschützturm eines gesunkenen Kreuzers. Liegt dunkel auf dem Wrack und fährt erst hoch, wenn ein Schiff nah kommt. Die Munitionslager sind noch zu einem Drittel voll.': 'Gun turret of a sunken cruiser. Lies dark on the wreck and only powers up when a ship comes close. The ammo stores are still a third full.',
  'Tote Geschütze schießen nicht. Hat mir mal jemand erzählt.': 'Dead guns do not shoot. Somebody told me that once.',
  'Enterkapsel': 'Boarding Pod',
  'Enterkapsel der Flotte, ausgelöst von einem Befehl, den niemand mehr zurücknimmt. Zielt mit einer Warnlinie und stürzt dann in den Rumpf. In jeder Kapsel ein Platz. Keiner davon leer.': 'Boarding pod of the fleet, launched by an order nobody will ever revoke. Aims along a warning line, then plunges into the hull. One seat in every pod. None of them empty.',
  'Die Flotte ist nicht fort, Rabe. Sie ist nur nie zurückgekommen.': 'The fleet is not gone, Raven. It just never came back.',
  'Schlackenkäfer': 'Slag Beetle',
  'Käfer mit einem Panzer aus erstarrter Schlacke. Zäh im Flug, beim Platzen verstreut er glühende Brocken. Lebt in den Kühlbecken der verlassenen Schmieden.': 'Beetle with a shell of hardened slag. Tough in flight; when it bursts it scatters glowing chunks. Lives in the cooling pools of the abandoned forges.',
  'Platzt der, regnet es Glut. Ich wollte nur kurz Bescheid sagen.': 'When it pops, it rains embers. Just thought I would mention it.',
  'Funkenwerfer': 'Spark Thrower',
  'Feuerdämon mit einem Sichtfenster in den Glutkern. Schleudert Funkenfontänen hoch, die im Bogen zurückfallen. Die Schmieden waren schon verlassen, bevor der Schwarm kam.': 'Fire demon with a viewport into its ember core. Hurls fountains of sparks upward that fall back in arcs. The forges were already abandoned before the swarm arrived.',
  'Wer auch immer hier geschmiedet hat, ist gegangen. Kluge Leute.': 'Whoever forged here left. Smart people.',
  'Lavaschlange': 'Lava Serpent',
  'Gliederschlange aus flüssigem Gestein. Kündigt sich durch glühenden Boden an und springt dann im Bogen aus der Lava. Ihre Glieder kühlen beim Abschuss zu Stein.': 'Segmented serpent of liquid rock. Announces itself with glowing ground, then leaps out of the lava in an arc. Its segments cool to stone when shot.',
  'Der Boden glüht. Schon wieder. Wolf, warum glüht der Boden immer?': 'The floor is glowing. Again. Wolf, why is the floor always glowing?',
  'Hammerdrohne': 'Hammer Drone',
  'Schmiededrohne mit Schlagfläche. Schwebt über einem Piloten, blinkt und stößt senkrecht herab. Schmiedet nichts mehr, schlägt aber weiter.': 'Forge drone with a striking face. Hovers above a pilot, blinks and slams straight down. It forges nothing anymore, but it keeps striking.',
  'Blinkt er über dir, bist du der Amboss.': 'If it blinks above you, you are the anvil.',
  'Umkreiser': 'Orbiter',
  'Paarweise kreisende Wesen, verbunden durch einen gemeinsamen Schwerpunkt. Sie fliegen, als hätten sie die Schwerkraft des Lochs schon immer gekannt.': 'Creatures circling in pairs around a shared center of gravity. They fly as if they had always known the pull of the hole.',
  'Die tanzen. Mitten am Abgrund, und die tanzen.': 'They are dancing. Right at the edge of the abyss, and they are dancing.',
  'Linsenauge': 'Lens Eye',
  'Augenwesen, das Raum um sich krümmt. Schüsse in seiner Nähe biegen ab. Der Blick in die Pupille zeigt Sterne, die dort nicht sein dürften.': 'Eye creature that bends space around itself. Shots near it veer off. Looking into the pupil shows stars that should not be there.',
  'Ich habe genau gezielt. Die Kugel hat sich anders entschieden.': 'I aimed dead on. The bullet changed its mind.',
  'Riftling': 'Riftling',
  'Wesen, das zwischen Raum und Nichts springt. Vor jedem Sprung reißt der Raum am Ziel kurz auf. Nach wenigen Sprüngen ist es fort, wohin auch immer.': 'Creature that jumps between space and nothing. Before every jump, space briefly tears open at the destination. After a few jumps it is gone, wherever that is.',
  'Wo springt der hin, wenn er nicht hier ist? Ich will es nicht wissen.': 'Where does it go when it is not here? I do not want to know.',
  'Kollapsstern': 'Collapsar',
  'Verdichtete Masse mit hellem Ring, ein Stern im Kleinen. Beim Abschuss fällt er in sich zusammen und zieht alles in der Nähe mit. Erst feuern, dann Abstand.': 'Compressed mass with a bright ring, a star in miniature. When shot, it collapses into itself and drags everything nearby along. Fire first, then distance.',
  'Wer den trifft, sollte schon auf dem Rückweg sein.': 'Whoever hits that one should already be on the way out.',
  'Plasmaqualle': 'Plasma Jelly',
  'Qualle aus Sonnenplasma, die im Licht des sterbenden Sterns treibt. Teilt sich beim Abschuss in kleinere Quallen. Ihr Kern glüht heißer als ihre Hülle.': 'Jelly made of solar plasma, drifting in the light of the dying star. Splits into smaller jellies when shot. Its core burns hotter than its shell.',
  'Ich schieße eine, ich habe drei. Das ist Mathematik, die ich nicht mag.': 'I shoot one, I get three. That is math I do not like.',
  'Segelmotte': 'Sail Moth',
  'Motte mit einem Sonnensegel, das Schüsse von unten schluckt. Nur in der Wende ist sie verwundbar. Hat sie zu viel geschluckt, speit sie es zurück.': 'Moth with a solar sail that swallows shots from below. It is only vulnerable during its turn. If it has swallowed too much, it spits it back.',
  'Nicht ins Segel feuern. Warten, bis sie dreht.': 'Do not fire into the sail. Wait until it turns.',
  'Fleckmine': 'Spot Mine',
  'Dunkler Fleck auf der Sternoberfläche, der sich vom Stern löst. Im Licht blüht er auf und platzt, im Schatten ruht er. Kein Lebewesen im engeren Sinn, aber hungrig.': 'Dark blemish on the star surface that breaks away from the star. In the light it blooms and bursts; in the shadow it rests. Not a living being in the strict sense, but hungry.',
  'Ein Sonnenfleck, der mich verfolgt. Ich fühle mich geehrt.': 'A sunspot that is following me. I feel honored.',
  'Kometenspeier': 'Comet Spewer',
  'Glühendes Maul, das kleine Kometen ausspuckt. Werden die Kometen nicht abgeschossen, zerplatzen sie nach kurzer Zeit in Splitter. Das Maul selbst bleibt hell.': 'Glowing maw that spits out small comets. If the comets are not shot down, they burst into fragments after a moment. The maw itself stays bright.',
  'Schieß die Kometen, bevor sie es selbst tun.': 'Shoot the comets before they do it themselves.',
  'Schallflatterer': 'Sonic Flutter',
  'Flatterwesen aus der singenden Grotte, für das Auge unsichtbar. Nur wenn ein Sonarring es streift, wird es kurz sichtbar. Orientiert sich ausschließlich nach Schall.': 'Fluttering creature from the singing grotto, invisible to the eye. It only becomes briefly visible when a sonar ring brushes it. Navigates by sound alone.',
  'Ich höre sie lachen. Flattert da was oder bin ich das?': 'I can hear them laughing. Is something fluttering, or is that me?',
  'Stimmgabelturm': 'Tuning Fork Tower',
  'Kristallturm, der wie eine Stimmgabel schwingt. Sendet Ringwellen im Takt der Grotte, laut und leise im Wechsel. Im leisen Takt kann man hindurchfliegen.': 'Crystal tower that vibrates like a tuning fork. Sends ring waves in the rhythm of the grotto, alternating loud and soft. On the soft beat you can fly straight through.',
  'Hör auf den Takt. Die Grotte verzeiht keinen falschen Ton.': 'Listen to the beat. The grotto forgives no wrong note.',
  'Kristallschnecke': 'Crystal Snail',
  'Schnecke mit Kristallgehäuse. Nach einem Treffer klingt der Panzer nach und ist kurz weich. Ihr Schleim härtet zu Glas.': 'Snail with a crystal shell. After a hit the shell rings on and turns soft for a moment. Its slime hardens into glass.',
  'Klingt wie eine Glocke, wenn man draufschießt. Ich habe ein Lied gespielt.': 'Sounds like a bell when you shoot it. I played a song.',
  'Drusenauge': 'Geode Eye',
  'Auge, das in einer Kristalldruse der Wand steckt. Direkt nicht zu treffen, nur über Bande. Öffnet sich, wenn es Beute hört.': 'Eye lodged in a crystal geode in the wall. Cannot be hit directly, only by bank shots. Opens when it hears prey.',
  'Bande, Rabe. Wie Billard, nur mit Augen.': 'Bank shot, Raven. Like billiards, only with eyes.',
  'Runendrohne': 'Rune Drone',
  'Drohne der Vorläufer, getrieben von einer glühenden Rune. Kreist zu dritt um einen gemeinsamen Punkt. Wer sie gebaut hat, ist seit Jahrtausenden fort.': 'Precursor drone, driven by a glowing rune. Circles in threes around a shared point. Whoever built them has been gone for millennia.',
  'Sie sind älter als die Menschheit. Und trotzdem schießen sie auf mich.': 'They are older than humanity. And they still shoot at me.',
  'Obelisk': 'Obelisk',
  'Steinsäule mit eingravierten Runen. Feuert Runenlaser senkrecht nach unten. Die Inschrift wiederholt dasselbe Wort in einer Sprache, die niemand mehr spricht.': 'Stone column engraved with runes. Fires rune lasers straight down. The inscription repeats the same word in a language nobody speaks anymore.',
  'Ich glaube, das Wort heißt "Warnung". Ich glaube, wir haben es ignoriert.': 'I think the word means "warning". I think we ignored it.',
  'Wächtermaske': 'Warden Mask',
  'Totenmaske eines Vorläufers, belebt vom Schwarm. Ihre Augen öffnen sich nur zum Schuss. Unter der Maske ist nichts als Staub.': 'Death mask of a precursor, animated by the swarm. Its eyes only open to fire. Beneath the mask there is nothing but dust.',
  'Sie hat gelächelt, bevor sie zerfiel. Masken sollten nicht lächeln.': 'It smiled before it crumbled. Masks should not smile.',
  'Grabkäfer': 'Tomb Beetle',
  'Grabkäfer, gepanzert und gerollt wie ein Stein. Öffnet sich nur kurz zum Atmen. Bewacht seit Jahrtausenden dieselben Gräber.': 'Tomb beetle, armored and curled like a stone. Opens only briefly to breathe. Has guarded the same graves for millennia.',
  'Wartet, bis er aufrollt. Dann ist er nur noch ein Käfer.': 'Wait until it unrolls. Then it is just a beetle.',
  'Wächterstatue': 'Warden Statue',
  'Wächterstatue an den Gruftwänden. Ihr Blick bremst Schiffe und lenkt Feuer auf sie. Nur während der Blick haftet, ist ihr Auge offen.': 'Warden statue on the crypt walls. Its gaze slows ships and draws fire onto them. Only while the gaze holds is its eye open.',
  'Sie hat mich angesehen, und Wolf hat ihr ins Auge geschossen. Teamwork.': 'It looked at me, and Wolf shot it in the eye. Teamwork.',
  'Spiegelschiff': 'Mirror Ship',
  'Schiff mit Spiegelhülle, das die Bewegungen eines Piloten an der Bildmitte nachahmt. Nur beim Feuern verwundbar. Seine Bewegungen sind besser als das Original.': 'Ship with a mirrored hull that copies a pilot’s movements across the center line. Only vulnerable while firing. Its moves are better than the original.',
  'Er fliegt wie ich. Nur hübscher. Das nehme ich persönlich.': 'He flies like me. Just prettier. I take that personally.',
  'Glitch-Drohne': 'Glitch Drone',
  'Drohne der Maschinen-KI mit fehlerhafter Ortung. Springt nach flackernder Vorwarnung an einen neuen Ort. Ob der Fehler Absicht ist, bleibt unklar.': 'Drone of the machine AI with corrupted positioning. Jumps to a new spot after a flickering warning. Whether the glitch is intentional remains unclear.',
  'Da. Nein, da. Nein, da. Wolf, ich gebe auf.': 'There. No, there. No, there. Wolf, I give up.',
  'Projektorturm': 'Projector Tower',
  'Turm, der Trugbilder anderer Gegner ins Feld wirft. Ein feiner Lichtfaden verbindet ihn mit seinen Bildern. Trugbilder werfen keinen Schatten.': 'Tower that casts illusions of other enemies into the field. A thin thread of light connects it to its images. Illusions cast no shadow.',
  'Achte auf die Schatten. Was keinen hat, ist nicht da.': 'Watch the shadows. Whatever has none is not there.',
  'Scanner': 'Scanner',
  'Abtastturm der Bastion. Fährt einen Suchkegel über das Feld. Wer darin hängen bleibt, wird beschossen.': 'Scanning tower of the bastion. Sweeps a search cone across the field. Whoever gets caught in it gets fired upon.',
  'Ich wurde gerade erfasst, eingeordnet und für feindlich befunden. Unhöflich.': 'I just got scanned, classified and found hostile. Rude.',
  'Königin der Brutkammern und Ursprung aller Brutsäcke. Spannt Netze, legt Gelege und springt, wenn man sie bedrängt. An ihren Flanken tragen zwei Brutsäcke die nächste Generation.': 'Queen of the brood chambers and origin of every brood sac. Spins webs, lays clutches and leaps when pressed. Two brood sacs on her flanks carry the next generation.',
  'Sie hat geschrien, als ihr letzter Sack platzte. Das klang fast menschlich.': 'She screamed when her last sac burst. It sounded almost human.',
  'Die Brutsäcke leuchten im Takt. Nur leuchtend treffen, und beide Seiten: zu zweit je ein Pilot, allein beide selbst. Dann klafft der Panzer darunter auf.': 'The brood sacs light up in rhythm. Only hit them while lit, and hit both sides: with two pilots one each, alone both yourself. Then the armor beneath splits open.',
  'Zentrales Organ des Brutnests, gewachsen um den Reaktor einer Bergbauplattform. Ein einziges Auge, das jede Bewegung im Nest sieht. Seine Nährstränge reichen tief in Boden und Wände.': 'Central organ of the brood nest, grown around the reactor of a mining platform. A single eye that sees every movement in the nest. Its feeding strands reach deep into floor and walls.',
  'Es hat uns angesehen. Nicht die Schiffe. Uns.': 'It looked at us. Not the ships. Us.',
  'Solange der Blick brennt, trifft nur der Pilot, den er nicht ansieht. Allein einen Knoten der Nährstränge zwischen sich und das Auge bringen: Der Blick brennt ihn durch, und das Auge krampft.': 'While the gaze burns, only the pilot it is not looking at can hit it. Alone, put a node of the feeding strands between you and the eye: the gaze burns through it and the eye cramps.',
  'Zitterrochen aus der tiefsten Wolkenschicht, Leittier der Sturmrochen. Sammelt Gewitterladung in seinen Elektroorganen und entlädt sie in Blitzsäulen. Eine knisternde Funkenhülle schützt ihn ganz.': 'Electric ray from the deepest cloud layer, leader of the storm rays. Gathers thunderstorm charge in its electric organs and releases it as lightning pillars. A crackling spark shell protects it completely.',
  'Er hat den Blitz auf mich gelenkt. Und dann war er offen.': 'He steered the lightning at me. And then he was open.',
  'Voll geladen sucht er ein Ziel für den Blitz. Zu zweit über das Energieband locken, allein dicht unter ihn fliegen und dem Einschlag ausweichen. Danach liegt sein Bauch frei.': 'Fully charged, it searches for a lightning target. With two pilots lure it over the energy band, alone fly close beneath it and dodge the strike. Then its belly lies open.',
  'Gepanzerter Erzzug der Station, vom Sicherheitssystem zur Waffe umgebaut. Jeder Wagen trägt ein anderes Geschütz. Die Kupplungen sind gepanzert, solange der Zug in Fahrt bleibt.': 'Armored ore train of the station, rebuilt into a weapon by the security system. Every car carries a different gun. The couplings stay armored for as long as the train keeps moving.',
  'Ich bin mit dem früher zur Schicht gefahren. Er hatte Verspätung, damals auch schon.': 'I used to ride that thing to work. It was late back then too.',
  'Die Bremslichter an Lok und letztem Wagen kurz nacheinander treffen. Der Zug staucht sich, und die hinterste Kupplung glüht verwundbar.': 'Hit the brake lights on the engine and the last car in quick succession. The train compresses and the rearmost coupling glows vulnerable.',
  'Säurespeiendes Ungetüm aus den Verdauungskammern des Kerns. Häutet sich, wenn es Schaden nimmt, und wird mit jeder Haut wilder. Zwei Kieferzangen halten das Maul verschlossen.': 'Acid-spewing monstrosity from the digestive chambers of the core. Sheds its skin when damaged and grows wilder with each one. Two jaw pincers keep its maw shut.',
  'Es atmet ein. Jetzt die Zangen.': 'It is breathing in. Now the pincers.',
  'Beim Einatmen leuchten beide Kieferzangen. Beide gleichzeitig knacken, zu zweit je ein Pilot. Nur mit aufgebrochenem Maul nimmt es Schaden.': 'When it breathes in, both jaw pincers glow. Crack both at once, with two pilots one each. It only takes damage with its maw broken open.',
  'Riesige Krabbe aus dem Eis des Kometen. Ihre Scheren werfen Frostfächer, ihr Schlag lässt Eissäulen wachsen. Sie gräbt sich ein und jagt unter dem Eis weiter.': 'Giant crab from the ice of the comet. Its claws hurl frost fans, and its strike makes ice pillars grow. It burrows down and keeps hunting beneath the ice.',
  'Sie hatte mich in der Schere. Wolf hat sie geknackt wie Abendessen.': 'She had me in her claw. Wolf cracked her open like dinner.',
  'Erst die Scheren brechen. Zu zweit fliegt einer dicht unter sie als Köder, sie packt zu und der Panzer klafft, der andere schießt.': 'Break the claws first. With two pilots one flies close beneath her as bait; she grabs, her armor gapes, and the other one shoots.',
  'Größte bekannte Lebensform des Kerberos-Systems. Vor dem Befall ein friedlicher Filtrierer der Gasriesen-Tiefen. Die Spore gab ihm Kiemen, die Blitze trinken. Er atmet für den ganzen Schlund.': 'Largest known life form of the Kerberos system. Before the infestation, a peaceful filter feeder of the gas giant depths. The spore gave it gills that drink lightning. It breathes for the entire abyss.',
  'Er hat geschrien, als die Kiemen brachen. Ich glaube, ein Teil von ihm war froh.': 'It screamed when the gills broke. I think part of it was glad.',
  'Beim tiefen Atemzug beide Kiemen zugleich brechen, zu zweit je ein Pilot. Allein eine Kieme treffen und die Feuerwolke einer Gasblase die andere reißen lassen.': 'During the deep breath, break both gills at once, with two pilots one each. Alone, hit one gill and let the fire cloud of a gas bladder tear the other.',
  'Verteidigungsmech der Station Kerberos, gesteuert von der Sicherheits-KI Bastion-7. Hielt die Station vierzig Tage gegen den Schwarm, dann gegen alles andere. Unklar, wer hier wen befallen hat.': 'Defense mech of Kerberos Station, controlled by the security AI Bastion-7. Held the station against the swarm for forty days, then against everything else. Unclear who infested whom here.',
  'Er hat uns mit Freund-Feind-Kennung angefunkt. Die Antwort war falsch.': 'He pinged us with friend-or-foe ID. The answer was wrong.',
  'Die Pylone speisen den Schildring. In einen Strahl fliegen bringt den Pylon zum Glühen, nur dann ist er zerstörbar. Beide kurz nacheinander zerstören, dann schmilzt der Kern frei.': 'The pylons feed the shield ring. Flying into a beam makes the pylon glow, and only then can it be destroyed. Destroy both in quick succession and the core melts open.',
  'Das Schwarmherz. Ursprung der Spore, Stimme des Schwarms, schlagend im Kern des Systems. Alles, was in dieser Akte steht, ist durch dieses Herz gegangen.': 'The Swarm Heart. Origin of the spore, voice of the swarm, beating in the core of the system. Everything in this archive has passed through this heart.',
  'Es ist still geworden, Rabe. Hörst du das? Endlich still.': 'It went quiet, Raven. Do you hear that? Finally quiet.',
  'Lasst euch von der Fangranke packen und zieht vom Herzen weg, bis der Panzer aufreißt. Der Partner schießt in die Wunde. Allein reißt die Ranke ab, und die Wunde bleibt kurz offen.': 'Let the tendril snare you and pull away from the heart until its armor tears open. Your partner fires into the wound. Alone, the tendril snaps and the wound stays open for a moment.',
  'Eisriese aus dem Kometenkern, eingeschlossen seit Jahrtausenden, geweckt vom Schwarm. Seine Fäuste lösen Gletscher, sein Atem friert Schiffe im Flug. Im Inneren glüht ein Kern, der wärmer ist als er sein dürfte.': 'Ice giant from the comet core, sealed in for millennia, awakened by the swarm. Its fists break glaciers loose, its breath freezes ships in flight. Inside glows a core that is warmer than it should be.',
  'Mir ist immer noch kalt. Drei Sektoren später, und mir ist immer noch kalt.': 'I am still cold. Three sectors later, and I am still cold.',
  'Zwei Schmelznähte füllen sich mit Hitze, jede nur von ihrer Seite aus. Beide glühend lassen, dann liegt der Kern offen. Allein hilft der Ladeschuss.': 'Two melt seams fill with heat, each only from its own side. Get both glowing and the core lies open. Alone, the charge shot helps.',
  'Abschleppkreuzer der verlorenen Flotte. Schleppt mit Haken und Kette, was er findet, auch Abfangjäger. Seine Winde ist gepanzert, bis sie überlastet.': 'Tow cruiser of the lost fleet. Drags whatever it finds with hook and chain, interceptors included. Its winch is armored until it overloads.',
  'Er hatte mich am Haken. Wolf hat sich drangehängt, und dann hat es gekracht.': 'He had me on the hook. Wolf latched on behind me, and then something snapped.',
  'Hängt ein Pilot am Haken, dicht dahinter fliegen: Beide stemmen sich gegen die Kette, bis die Winde überhitzt. Allein die Klaue freischießen.': 'When one pilot is on the hook, fly close behind: both strain against the chain until the winch overheats. Alone, shoot the claw free.',
  'Walze aus den Schmieden, die einst Barren plättete. Rollt Feuersäulen über das Feld und geht am Ende durch. Zwei Bremsklötze an den Rädern sind ihr einziger Halt.': 'Roller from the forges that once flattened ingots. Rolls columns of fire across the field and finally runs wild. Two brake blocks on the wheels are its only restraint.',
  'Bremsen ziehen, gleichzeitig. Sonst rollt sie über uns.': 'Pull the brakes, together. Otherwise it rolls right over us.',
  'Die Bremsklötze leuchten im Takt. Beide im Leuchten treffen, zu zweit je ein Pilot einen. Im Dunkeln getroffen versiegelt ein Klotz.': 'The brake blocks glow in rhythm. Hit both while lit, with two pilots one block each. A block hit in the dark seals itself.',
  'Wächter am Rand des Ereignishorizonts. Fängt Schüsse in seinem Feld und wirft sie gesammelt zurück. Sein Feld hat zwei Hälften, und keine verträgt mehr als sie fasst.': 'Warden at the edge of the event horizon. Catches shots in its field and throws them back all at once. Its field has two halves, and neither can hold more than it holds.',
  'Wir haben ihn mit unseren eigenen Kugeln überfüttert. Das war schön.': 'We overfed him with our own bullets. That was beautiful.',
  'Jeder gefangene Schuss füllt die Hälfte auf der Seite des Schützen. Beide Hälften voll vor dem Rückwurf: Die Hülle platzt. Zu zweit je eine Seite.': 'Every caught shot fills the half on the shooter’s side. Fill both halves before it throws back: the shell bursts. With two pilots, one side each.',
  'Riesige Motte mit Flügeln aus Sonnensegel. Trinkt Licht und schluckt jeden Schuss, der sie trifft. Nur im Schatten klappt sie die Flügel ein.': 'Giant moth with wings of solar sail. Drinks light and swallows every shot that hits it. Only in shadow does it fold its wings.',
  'Sie folgt dem Licht. Also werde ich der Schatten.': 'It follows the light. So I become the shadow.',
  'Zu zweit fliegt einer dicht unter ihr und hält das Feuer, sein Schatten fällt aufs Segel und der Partner trifft. Allein in den Schatten eines Schildfelsens locken.': 'With two pilots one flies close beneath her and holds fire; their shadow falls on the sail and the partner hits. Alone, lure her into the shadow of a shield rock.',
  'Flaggschiff der verlorenen Flotte, noch immer im Kommando. Ruft Geisterschiffe in Schlachtordnung und Minen aus den Laderäumen. Im Inneren schlägt ein Herz, das kein Licht verträgt.': 'Flagship of the lost fleet, still in command. Calls ghost ships into battle formation and mines from its holds. Deep inside beats a heart that cannot bear the light.',
  'Er hat uns salutiert, bevor er sank. Ich habe zurückgegrüßt. Sag es niemandem.': 'He saluted us before he sank. I saluted back. Do not tell anyone.',
  'Das Totenherz wandert zwischen den Plätzen. Zwei Scheinwerferkegel darauf füllen den Ring, dann liegt es offen. Allein die Leuchtboje zünden, sie richtet ihr Licht selbst aus.': 'The dead heart wanders between positions. Two searchlight cones on it fill the ring, then it lies open. Alone, ignite the flare buoy and it aims its own light.',
  'Herr der verlassenen Schmieden, ein Koloss aus Glut und Eisen. Seine Hammerschläge erschüttern den Lavamond. Sein Panzer glüht, je mehr man ihn trifft.': 'Lord of the abandoned forges, a colossus of ember and iron. His hammer blows shake the lava moon. His armor glows hotter the more he is hit.',
  'Erst heiß machen, dann abschrecken. Wie beim Schmieden.': 'Heat him up, then quench him. Just like forging.',
  'Treffer heizen den Panzer bis zur Weißglut. Dann ein Dampfventil platzen lassen, der Panzer springt und der Kern liegt frei. Zu zweit spannt der andere Pilot das Ventil.': 'Hits heat the armor to white glow. Then burst a steam valve: the armor cracks and the core lies bare. With two pilots, the other one arms the valve.',
  'Wesen, das am Rand des Schwarzen Lochs frisst und selbst dazu wird. Krümmt Licht, Schüsse und Raum. Sein Auge ist durch eine Linse aus verdichtetem Licht geschützt.': 'Creature that feeds at the edge of the black hole and is becoming one itself. Bends light, shots and space. Its eye is shielded by a lens of compressed light.',
  'Ich habe in sein Auge geschaut. Es hat zurückgeschaut. Von sehr weit weg.': 'I looked into its eye. It looked back. From very far away.',
  'Zwei Brennpunkte am Boden: Schüsse von dort biegen sich ins Auge und füllen ihre Linsenhälfte. Glühen beide Hälften, bricht die Linse.': 'Two focal points on the floor: shots fired from there curve into the eye and fill their half of the lens. When both halves glow, the lens breaks.',
  'Kathedralenwesen, mit Saugrüsseln am sterbenden Stern verankert. Trinkt Sonnenlicht und gibt es als Brennstrahl zurück. Zwei Sonnenspiegel umkreisen sein Herz.': 'Cathedral creature anchored to the dying star with feeding probosces. Drinks sunlight and returns it as a burning beam. Two solar mirrors circle its heart.',
  'Er hat seinen eigenen Strahl ins Herz bekommen. Gerechtigkeit fühlt sich warm an.': 'It took its own beam to the heart. Justice feels warm.',
  'Treffer drehen einen Sonnenspiegel zum Herzen. Den Brennstrahl auf einen ausgerichteten Spiegel locken, dann trifft er sein eigenes Herz.': 'Hits turn a solar mirror toward the heart. Lure the burning beam onto an aligned mirror and it strikes its own heart.',
  'Spinne an klingenden Kristallfäden. Spannt Netze, an denen Schüsse abprallen, und seilt sich mit Kokons ab. Ihr Panzer gibt nur der eigenen Stimmgabel nach.': 'Spider on ringing crystal threads. Spins webs that deflect shots and descends with cocoons. Its armor only yields to its own tuning fork.',
  'Links, rechts, links. Wie ein Lied, nur dass wir den Takt halten.': 'Left, right, left. Like a song, except we keep the beat.',
  'Die Zinken der Stimmgabel leuchten im Wechsel links und rechts. Nur die leuchtende treffen, und von ihrer Seite aus. Zu zweit abwechselnd.': 'The prongs of the tuning fork glow alternating left and right. Only hit the glowing one, and from its side. With two pilots, take turns.',
  'Skarabäus aus Obsidian, Wächter der Grabkammern. Feuert Runenstrahlen und gräbt Schächte in den Boden. Zwei Obsidianspiegel hinter ihm bewahren das Licht der Vorläufer.': 'Obsidian scarab, warden of the burial chambers. Fires rune beams and digs shafts into the floor. Two obsidian mirrors behind it hold the light of the precursors.',
  'Er lag auf dem Rücken und hat gestrampelt. Ein bisschen hat er mir leidgetan.': 'He lay on his back, kicking. I felt a little sorry for him.',
  'Die Druckrune vor einem Spiegel lädt ihn. Lenkt er seinen Strahl über einen geladenen Spiegel, prallt der zurück und er landet auf dem Rücken.': 'The pressure rune in front of a mirror charges it. If it sweeps its beam across a charged mirror, the beam bounces back and it lands on its back.',
  'Spiegelwächter der Trugbild-Bastion, ganz verspiegelt. Bricht Licht in Spektralstrahlen und wirft jeden Schuss zum Schützen zurück. Zwei Facettenlinsen öffnen sich im Takt.': 'Mirror warden of the Mirage Bastion, mirrored all over. Splits light into spectral beams and throws every shot back at its shooter. Two facet lenses open in rhythm.',
  'Ich habe mich zwölfmal selbst getroffen. Dann habe ich zugehört.': 'I shot myself twelve times. Then I started listening.',
  'Zwei Facettenlinsen öffnen sich im Takt, jede zählt nur von ihrer Flanke aus. Zu zweit beide kurz nacheinander treffen, allein bleibt eine Linse eine Weile angeknackst.': 'Two facet lenses open in rhythm, each only counts from its own flank. With two pilots hit both in quick succession; alone, one lens stays cracked for a while.',
  'Riesenwurm um eine Kristallglocke, Herz der singenden Grotte. Jeder Schlag erschüttert den Asteroiden. Der Klöppel in seinem Inneren schwingt im Takt.': 'Giant worm coiled around a crystal bell, heart of the singing grotto. Every strike shakes the asteroid. The clapper inside it swings in rhythm.',
  'Ich höre ihn noch. Wenn es ganz still ist, höre ich ihn noch.': 'I can still hear him. When it is completely quiet, I can still hear him.',
  'Der Klöppel leuchtet auf jedem Schlag außen. Dann einen Treffer setzen, das gibt Schwung, bis er anschlägt. Zu zweit im Wechsel der Piloten.': 'The clapper glows at the outer swing of every beat. Land one hit then; it builds momentum until it strikes. With two pilots, take turns.',
  'Der Schläfer unter dem Mond. Ein Wächterkoloss der Vorläufer, gebaut, um etwas einzusperren. Der Schwarm hat ihn geweckt. Wen er bewacht hat, verrät die Gruft nicht.': 'The Sleeper Beneath the Moon. A precursor warden colossus, built to lock something away. The swarm woke him. The crypt does not reveal whom he guarded.',
  'Er hat gekniet, bevor er zerfiel. Nicht vor uns. Vor etwas hinter uns.': 'He knelt before he crumbled. Not to us. To something behind us.',
  'Nach dem Schlag steckt die Faust im Boden. Ihre Knöchelrune brechen, dann bannen Grabbinden die Faust. Beide Fäuste gebannt, und er kniet. Zu zweit bricht der Partner des Gejagten.': 'After a strike the fist is stuck in the ground. Break its knuckle rune and grave bindings seal the fist. Both fists sealed and he kneels. With two pilots, the partner of the hunted one breaks it.',
  'Herr der Trugbild-Bastion, eine Maschinen-KI mit vielen Gesichtern. Zeigt sich in mehreren Körpern zugleich. Nur der echte wirft einen Schatten.': 'Master of the Mirage Bastion, a machine AI with many faces. Shows itself in several bodies at once. Only the real one casts a shadow.',
  'Welches war das echte Gesicht? Wolf? Welches war das echte?': 'Which one was the real face? Wolf? Which one was real?',
  'Nur der echte Körper wirft einen langen Schatten. Zu zweit kreuzen sich die Peilstrahlen auf ihm, dann fällt die Maske. Allein im Schattenfleck stehen, dann springt er nicht.': 'Only the real body casts a long shadow. With two pilots the bearing beams cross on it and the mask falls. Alone, stand in the shadow spot and he cannot jump.',
  'Xenoarchiv': 'Xeno Archive',
  'Gegner': 'Enemies',
  'Mini-Bosse': 'Mini-bosses',
  'Endbosse': 'Final bosses',
  'Endboss': 'Final boss',
  'Schwarm': 'Swarm',
  'Start': 'Start',
  'Ebene 1': 'Layer 1',
  'Ebene 2': 'Layer 2',
  'Ebene 3': 'Layer 3',
  'Unbekannter Sektor': 'Unknown sector',
  'Akte': 'File',
  'Fundort': 'Found in',
  'Erlegt': 'Killed',
  'Gefahr': 'Threat',
  'Gestalten': 'Forms',
  'Schwachstelle': 'Weak spot',
  'Viele Sektoren': 'Many sectors',
  'Wolf': 'Wolf',
  'Rabe': 'Raven',
  'Keine Daten. Kontakt herstellen.': 'No data. Make contact.',
  'Nur gesichtet. Für eine vollständige Akte ist ein Abschuss erforderlich.': 'Sighted only. A kill is required for a complete file.',
  'Akte in Auswertung.': 'File under evaluation.',
  'Pfeile wählen · hoch zu den Reitern · Esc schließt': 'Arrows select · up to the tabs · Esc closes',
  'Alle Lebensformen dieses Sektors im Xenoarchiv': 'Every life form of this sector in the Xeno Archive',
  'Akte geschlossen: Brutnest': 'File closed: Brood Nest',
  'Akte geschlossen: Tiefenschlund': 'File closed: The Abyss',
  'Akte geschlossen: Station Kerberos': 'File closed: Kerberos Station',
  'Akte geschlossen: Befallener Kern': 'File closed: Infested Core',
  'Akte geschlossen: Frostschweif': 'File closed: Comet Tail',
  'Akte geschlossen: Schiffsfriedhof': 'File closed: Graveyard Fleet',
  'Akte geschlossen: Glutschmiede': 'File closed: The Forge',
  'Akte geschlossen: Singularität': 'File closed: The Maelstrom',
  'Akte geschlossen: Sonnenkorona': 'File closed: Solar Corona',
  'Akte geschlossen: Echogrotte': 'File closed: Echo Grotto',
  'Akte geschlossen: Vorläufergruft': 'File closed: Precursor Crypt',
  'Akte geschlossen: Trugbild-Bastion': 'File closed: Mirage Bastion',
  // <<< Xenoarchiv
};

/** Übersetzung u in Großbuchstaben, wenn das Original s großgeschrieben war (Menüs). */
const upLike = (s, u) => (s == s.toUpperCase() ? u.toUpperCase() : u);
/** Zusammengesetzte Texte (mit Zahlen oder Namen): Muster → englische Fassung. Der Rest wird wieder übersetzt. */
const I18N_PAT = [
  // Dev-Modus: Zahl eingeschalteter Cheats (js/dev.js)
  [/^(\d+) an$/, m => m[1] + ' on'],
  // Etappe 4: zusammengesetzte Texte (Großschreibung der Menüs bleibt erhalten)
  [/^P(\d) (Lackierung|Startwaffe)$/i, m => upLike(m[0], 'P' + m[1] + ' ' + (/^l/i.test(m[2]) ? 'paint' : 'starting weapon'))],
  [/^Abzeichen: (.+)$/, m => 'Badge: ' + tr(m[1])],
  [/^Kette \+(\d+)$/, m => 'Chain +' + m[1]], // Credit-Kette (js/flight.js)
  [/^Neue Akte: (.+)$/, m => 'New file: ' + tr(m[1])], // Xenoarchiv (js/xeno.js)
  [/^Unberührt: (.+)$/, m => 'Untouched: ' + tr(m[1])],
  [/^Auftrag erfüllt: (.+)$/, m => 'Contract done: ' + tr(m[1])],
  [/^Kasse \+(\d+)$/, m => 'Credits +' + m[1]],
  [/^NEUER EINTRAG · PLATZ (\d+)$/, m => 'NEW ENTRY · RANK ' + m[1]],
  [/^PLATZ (\d+) IN DER BESTENLISTE$/, m => 'RANK ' + m[1] + ' ON THE HIGH SCORES'],
  [/^Feuer: Continue \((\d+) übrig\) · Esc: (.+)$/, m => `Fire: continue (${m[1]} left) · Esc: ` + ({ aufgeben: 'give up', 'Verbindung trennen': 'disconnect' }[m[2]] || m[2])],
  [/^ABZEICHEN (\d+)\/(\d+)$/, m => `BADGES ${m[1]}/${m[2]}`],
  [/^(\d+)\/(\d+) Abzeichen$/, m => `${m[1]}/${m[2]} badges`],
  [/^FLUGSCHULE (\d+)\/(\d+) · (.+)$/, m => `FLIGHT SCHOOL ${m[1]}/${m[2]} · ${m[3]}`],
  [/^KOOP-TRAINING (\d+)\/(\d+) · (.+)$/, m => `CO-OP TRAINING ${m[1]}/${m[2]} · ${m[3]}`],
  [/^Gesperrt: (.+)$/, m => 'Locked: ' + tr(m[1])],
  [/^Raumcode (.+)$/, m => 'Room code ' + m[1]],
  [/^(\d+) s · Raum (.+)$/, m => `${m[1]} s · room ${m[2]}`],
  [/^Bonus-Credits ◆ (\d+)$/, m => 'Bonus credits ◆ ' + m[1]],
  [/^Medaille \+(\d+)$/, m => 'Medal +' + m[1]],
  [/^SEKTOR (\d+)$/i, m => 'SECTOR ' + m[1]],
  [/^PILOT (\d+)$/i, m => 'PILOT ' + m[1]],
  [/^Kombo x(\d+)$/, m => 'Combo x' + m[1]],
  [/^Knopf (\d+)$/, m => 'Button ' + m[1]],
  [/^Vorher belegt bei (P\d )?(.+)$/, m => 'Taken from ' + (m[1] || '') + tr(m[2])],
  [/^(.+) nähert sich$/, m => tr(m[1]) + ' approaches'],
  [/^Boss: (.+)$/, m => 'Boss: ' + tr(m[1])],
  [/^(.+) · \+10 % Credits$/, m => tr(m[1]) + ' · +10 % credits'],
  [/^Extra-Prämie \+(\d+) Credits$/, m => `Extra bonus +${m[1]} credits`],
  [/^Sektor (\d+): (.+?)   ·   Kasse ◆ (\d+)$/, m => `Sector ${m[1]}: ${tr(m[2])}   ·   Credits ◆ ${m[3]}`],
  [/^Erreicht: Sektor (\d+) · (.+)$/, m => `Reached: sector ${m[1]} · ${tr(m[2])}`],
  [/^BESTER TEAMSCORE (.+)$/, m => 'BEST TEAM SCORE ' + m[1]],
  [/^TEAMSCORE (.+)$/, m => 'TEAM SCORE ' + m[1]],
  [/^\+(\d+) Bonus$/, m => `+${m[1]} bonus`],
  [/^Zeitbonus \+(\d+)$/, m => `Time bonus +${m[1]}`],
  [/^(.+)-Controller verbunden$/, m => m[1] + ' controller connected'],
  [/^(.+)-Controller getrennt$/, m => m[1] + ' controller disconnected'],
  [/^Suche Raum (.+) …$/, m => `Looking for room ${m[1]} …`],
  [/^Raum (.+) nicht gefunden\. Code prüfen\?$/, m => `Room ${m[1]} not found. Check the code?`],
  [/^Online-Modus nicht verfügbar\. (.+)$/, m => 'Online mode not available. ' + tr(m[1])],
  [/^Fehler beim Hosten \((.+)$/, m => 'Error while hosting (' + m[1]],
  [/^Fehler beim Beitreten \((.+)$/, m => 'Error while joining (' + m[1]],
  [/^Abgekauft für (\d+) Credits\.$/, m => `Bought back for ${m[1]} credits.`],
  [/^Verkaufen \+(\d+)$/, m => 'Sell +' + m[1]],
  [/^Module (\d+)\/(\d+)$/, m => `Modules ${m[1]}/${m[2]}`],
  [/^Rabatt beim Händler −(\d+) %$/, m => `Dealer discount −${m[1]} %`],
  [/^Rabatt −(\d+) %$/, m => `Discount −${m[1]} %`],
  [/^(Plasma|Lanze|Schwarmnadeln): (.+)\.$/, m => tr(m[1]) + ': ' + tr(m[2]) + '.'],
  [/^Fehler: (.+)$/, m => 'Error: ' + m[1]]
];

/** Großgeschriebene Varianten (Menüs zeigen Texte in Großbuchstaben). */
const I18N_UP = {};
for (const k in I18N) I18N_UP[k.toUpperCase()] = I18N[k].toUpperCase();

/** Übersetzt einen deutschen Text in die eingestellte Sprache. Unbekannte Texte bleiben unverändert. */
function tr(s) {
  if (LANG == 'de' || typeof s != 'string' || !s) return s;
  if (s in I18N) return I18N[s];
  if (s in I18N_UP) return I18N_UP[s];
  for (const [re, fn] of I18N_PAT) {
    const m = s.match(re);
    if (m) return fn(m);
  }
  return s;
}

/** Texte der HTML-Seite (Kopfzeile, Hilfezeile) in der eingestellten Sprache. */
function applyLangDom() {
  document.documentElement.lang = LANG;
  const fs = document.getElementById('fs'),
    help = document.querySelector('.help');
  if (fs) fs.textContent = tr('Vollbild');
  if (typeof mobLangDom == 'function') mobLangDom(); // Hinweis "Gerät drehen" und Knopf-Namen (js/mobile.js)
  if (help) {
    // Hilfezeile aus der aktuellen Tastenbelegung (js/controls.js); Tastennamen sind Text, kein HTML
    const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]),
      k = BIND.key,
      move = i => (i ? tr('Pfeile') : [k[0].u, k[0].l, k[0].d, k[0].r].map(bindText).join('')),
      // Resonanz (js/reso.js) nur, wenn sie eine Taste hat
      reso = i => (k[i].x && k[i].x.length ? ', ' + tr('Resonanz') + ' ' + bindText(k[i].x).split(' / ')[0] : ''),
      roll = i => (k[i].v && k[i].v.length ? ', ' + tr('Rolle') + ' ' + bindText(k[i].v).split(' / ')[0] : ''), // js/flight.js
      pilot = i =>
        esc(
          move(i) +
            ' + ' +
            bindText(k[i].f).split(' / ')[0] +
            ', ' +
            tr('Bombe') +
            ' ' +
            bindText(k[i].b).split(' / ')[0] +
            reso(i) +
            roll(i)
        );
    help.innerHTML =
      `<b class="a">P1</b> ${pilot(0)} · <b class="b">P2</b> ${pilot(1)} · ` +
      `<b>${esc(bindText(BIND.glob.pause).split(' / ')[0])}</b> ${esc(tr('Pause und Menü'))} · ` +
      `${esc(tr('Optionen'))}: ${esc(tr('Tastenbelegung'))}`;
  }
}

/** Wechselt zwischen Englisch und Deutsch und speichert die Wahl. */
function toggleLang() {
  LANG = LANG == 'en' ? 'de' : 'en';
  try {
    localStorage.setItem('biostorm_lang', LANG);
  } catch (e) {}
  applyLangDom();
  if (typeof SIDE != 'undefined') SIDE.last = '';
}
applyLangDom();
