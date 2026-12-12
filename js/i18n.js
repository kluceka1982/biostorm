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
  // Änderungshistorie v0.4.49 (Koop-Training)
  'Koop-Training als eigener Punkt unter Extras (Phil): Die vier Koop-Übungen aus v0.4.48 sind aus der Flugschule herausgelöst, die Flugschule ist wieder kurz (zu zweit 6 Stationen). Das Koop-Training läuft zu zweit oder allein mit Solo-Ersatz und zählt nicht für das Abzeichen Flugschüler':
    'Co-op training as its own entry under Extras: the four co-op drills from v0.4.48 now live outside the flight school, which is short again (6 stations with two pilots). Co-op training works with two pilots or alone with the solo fallback and does not count towards the Flight Student badge',
  // Änderungshistorie v0.4.48 (Koop-Übungen der Flugschule)
  'Flugschule: vier neue Koop-Übungen nach dem Energieband. Doppeltreffer (zwei Knoten fast gleichzeitig treffen, zu zweit jeder einen), Halten und holen (einer hält das Schott per Beschuss offen, der andere holt den Kern), Köder und Schütze (einer lockt die Panzerattrappe, dann klappt sie für den Partner auf) und Band als Anker (verbunden spürt man den Sog kaum, am Rand verschlingt er die Lichtkörner wieder)':
    'Flight school: four new co-op drills after the energy link. Double hit (hit two nodes almost at once, one each with two pilots), Hold and grab (one keeps the hatch open by shooting, the other grabs the core), Bait and shooter (one lures the armoured dummy, then it opens up for the partner) and Link as anchor (linked, you barely feel the vortex; touch the edge and it swallows the light orbs again)',
  'Jede Übung nennt, wo das Muster später wiederkommt (Sektoren und Mini-Bosse). Allein laufen alle vier mit dem Solo-Ersatz wie im Spiel: längeres Fenster, länger offenes Schott, Ladeschuss knackt den Panzer, schwächerer Sog':
    'Each drill shows where the pattern comes back later (sectors and mini-bosses). Alone, all four use the solo fallback from the game: longer window, hatch stays open longer, the charge shot cracks the armour, weaker vortex',
  // Änderungshistorie v0.4.47 (Resonanz)
  'Neuer dritter Knopf: Resonanz. Abschüsse (mehr mit hoher Kombo) und Schaden an offenen Schwachstellen eines Bosses füllen die Resonanz-Leiste jedes Piloten; ist sie voll, zündet der Knopf 4 Sekunden Überladung: Die Hauptwaffe feuert 1,5-mal so schnell und der Ladeschuss ist sofort bereit. Ein Treffer halbiert die Leiste; zu zweit zählt jeder Abschuss mehr, weil man sich die Gegner teilt':
    "New third button: Resonance. Kills (more with a high combo) and damage on a boss's open weak points fill each pilot's resonance meter; when it is full, the button ignites a 4-second overdrive: the main weapon fires 1.5× as fast and the charge shot is ready at once. A hit halves the meter; with two pilots every kill counts for more, since you share the enemies",
  'Gleichklang: Zünden beide Piloten innerhalb von 0,6 Sekunden, wird das Energieband zur Klinge (bis doppelte Reichweite), die Gegner zerschneidet und Gegnerkugeln löscht. Bosse und Mini-Bosse treffen nur die schnelleren Schüsse an offenen Schwachstellen, die Klinge schont sie, so bleiben Taktik und Koop-Züge Pflicht':
    'Unison: if both pilots ignite within 0.6 seconds, the energy link turns into a blade (up to twice the usual distance) that cuts through enemies and wipes out enemy bullets. Bosses and mini-bosses only take more damage through the faster fire on their open weak points, the blade spares them, so their tactics and co-op moves stay essential',
  'Tasten: Pilot 1 E, Pilot 2 Shift rechts (nicht mehr zweite Bombentaste), Gamepad Y/△ und LB/L1, Maus Mittelklick oder Seitentaste; alles umbelegbar, gespeicherte Belegungen bleiben gültig':
    'Controls: Pilot 1 E, Pilot 2 Right Shift (no longer a second bomb key), gamepad Y / △ and LB / L1, mouse middle click or side button; all rebindable, saved bindings keep working',
  'Leiste in den Seitenleisten, Ring ums Schiff wenn bereit, drei neue Klänge, Rumble, Station in der Flugschule, Auftrag "Resonanz 25-mal zünden", Abzeichen Gleichklang, Nachhall (Boss in der Überladung besiegen) und Weltenklang (Gleichklang in jedem der zwölf Sektoren) mit Lackierung Resonanz':
    'Meter in the side panels, ring around the ship when ready, three new sounds, rumble, a flight school station, contract "Ignite resonance 25 times", badges Unison, Reverberation (defeat a boss during an overdrive) and Music of the Spheres (unison in every one of the twelve sectors) with the paint job Resonance',
  'Projektregeln und Code-Kommentare auf zwölf Sektoren nachgezogen (keine Änderung im Spiel)':
    'Project rules and code comments updated for twelve sectors (no change in the game)',
  // v0.4.45: Sektor Echogrotte
  'Neuer Sektor Echogrotte (Ebene 1): ein hohler Kristall-Asteroid, in dem alles singt. Eigene Schüsse prallen an Kristall ab (Wände, Bildränder, Kristallbrocken, Spaltwand), höchstens dreimal, und treffen über Bande härter; beide Schiffe senden im Takt Sonarringe aus. Schallflatterer (nur im Sonar sichtbar), Stimmgabeltürme (Ringwellen, im leisen Halbtakt durchfliegen), Kristallschnecken (nach einem Treffer kurz weich) und Drusenaugen in der Wand (nur über Bande zu treffen)':
    'New sector Echo Grotto (layer 1): a hollow crystal asteroid where everything sings. Your own shots bounce off crystal (walls, screen edges, crystal rocks, the split wall) up to three times and hit harder as bank shots; both ships send out sonar rings on the beat. Sound flutterers (only visible in the sonar), tuning fork towers (ring waves, fly through on the quiet half-beat), crystal snails (briefly soft after a hit) and geode eyes in the wall (only reachable with bank shots)',
  'Ereignisse Resonanzbeben (Splitter regnen in Bahnen) und Stille (die Musik bricht ab, nur die Sonarringe zeigen die Grotte), Mini-Boss Kristallweber (Koop-Zug: die Zinken seiner Stimmgabel im Takt abwechselnd treffen), Boss Glockenwurm "Der singende Abgrund" (in den Liedpausen leuchten Risse, Schulterrisse nur über Bande, zu zweit gleichzeitig = Gleichklang), Koop-Manöver Klangdruse und Echopaar, Bonus-Etappe Klangtunnel, eigene Musik, Abzeichen Unberührt: Glockenwurm und Über Bande, Lackierung Amethyst':
    'Events Resonance quake (shards rain down in lanes) and Silence (the music stops, only the sonar rings show the cave), mini-boss Crystal Weaver (co-op move: hit the prongs of its tuning fork alternately on the beat), boss Bell Wyrm "The Singing Abyss" (cracks glow in the pauses of its song, shoulder cracks only via bank shots, hitting together = unison), co-op manoeuvres Chord druse and Echo pair, bonus stage Sound Tunnel, own music, badges Untouched: Bell Wyrm and Bank shot, paint Amethyst',
  // v0.4.42: Trugbild-Bastion
  'Neuer Sektor Trugbild-Bastion (Ebene 2 der Sternenkarte), eine Maschinenfestung, die der Schwarm übernommen hat. Regel des Sektors: Nur Echtes wirft einen Schatten. Holo-Wände zum Durchfliegen und Durchschießen neben echten, die blockieren; Spiegelschiffe, die die Bewegung eines Piloten spiegeln und nur beim Feuern verwundbar sind, Glitch-Drohnen mit flackernder Vorwarnung, Projektor-Türme, die Trugbilder anderer Gegner ins Feld werfen (ein Lichtfaden verrät sie), Scanner mit Suchkegeln':
    'New sector Mirage Bastion (layer 2 of the star map), a machine fortress taken over by the swarm. Rule of the sector: only real things cast a shadow. Holo walls you can fly and shoot through next to real ones that block you; mirror ships that copy a pilot\'s moves and are only vulnerable while firing, glitch drones that hop with a flickering warning, projector towers that throw decoys of other enemies into the field (a light thread gives them away), scanners with search cones',
  'Ereignisse Systemabsturz (Holo-Wände werden im Takt massiv, Gegnerkugeln frieren ein) und Spiegelsaal (die Mitte wird zum Spiegel, jeder Gegner bekommt ein Trugbild; spiegelbildlich fliegen bricht ihn), Mini-Boss Spiegelwächter mit drehbarem Spiegelschild (Koop: zwei Treffer aus zwei Winkeln zugleich), Boss Der Vielgesichtige, "Das Echo der Maschine": teilt sich in drei Körper; kreuzen sich die Peilstrahlen beider Piloten auf dem echten, ist er entlarvt, allein schafft das ein Ladeschuss. Neue Todesart Bildfehler':
    'Events System crash (holo walls turn solid in a beat, enemy bullets freeze) and Hall of mirrors (the centre becomes a mirror, every enemy gets a decoy; flying mirrored to each other shatters it), mini-boss Mirror Warden with a turning mirror shield (co-op: two hits from two angles at once), boss The Many-Faced, "Echo of the Machine": splits into three bodies; cross both pilots\' bearing beams on the real one to unmask it, solo a charge shot does it. New death style glitch',
  'Koop-Manöver Kreuzpeilung und Spiegelsaal, Bonus-Etappe Datenstrom (echte Pakete fangen, Fälschungen werfen keinen Schatten), eigene Musik, Kartensymbol, Hintergründe, Abzeichen Unberührt: Der Vielgesichtige und Kreuzpeilung, Lackierung Neonphantom; Bossjagd und Abspann-Parade mit dem neuen Sektor':
    'Co-op manoeuvres Cross bearing and Hall of mirrors, bonus stage Data stream (catch the real packets, fakes cast no shadow), own music, map symbol, backgrounds, badges Untouched: The Many-Faced and Cross bearing, paint job Neon phantom; boss rush and credits parade include the new sector',
  // v0.4.44: Sektor Sonnenkorona
  'Neuer Sektor Sonnenkorona (Ebene 1): Flug dicht über einem sterbenden Stern, das Licht kommt von unten. Bei einer Sonneneruption rollt eine Strahlungswelle von unten über das Bild, nur der Schatten der Schildfelsen schützt (die Welle löscht auch Gegnerkugeln und versengt Gegner); Plasmaquallen, die sich teilen, Sonnensegler, die Schüsse schlucken, Fleckenminen und Kometenspeier':
    'New sector Solar Corona (layer 1): a flight just above a dying star, with light coming from below. During a solar flare a radiation wave rolls up the screen and only the shadow of the shield rocks protects you (the wave also wipes out enemy bullets and scorches enemies); plasma jellies that split, solar sails that swallow shots, sunspot mines and comet spewers',
  'Zweites Ereignis Magnetschlinge (Feldlinien legen sich als zähe, brennende Schlingen über das Feld), Mini-Boss Glutmotte (Koop-Zug Schattenwurf: einer fliegt dicht unter ihr, sie klappt die Flügel ein und der andere trifft den Leib), Boss Heliarch, "Der Sonnentrinker": trinkt über drei Rüssel aus dem Stern, Spiegelflügel werfen Schüsse zurück, sein Brennstrahl bleibt an Felsen hängen; ohne Rüssel erstickt er und zeigt den Kern. Neue Todesart Sonnenfinsternis':
    'Second event Magnetic noose (field lines settle on the field as sticky, burning loops), mini-boss Ember Moth (co-op move Shadow cast: one pilot flies just beneath it, it folds its wings and the other hits the body), boss Heliarch, "The Sun Drinker": drinks from the star through three tubes, mirror wings throw shots back, its burning beam gets stuck on rocks; without tubes it chokes and bares its core. New death style eclipse',
  'Koop-Manöver Sonnenschirm (eine Hitzeschild-Platte zu zweit tragen, ihr Schatten schützt und die Welle lädt eine Lichtlanze) und Schattenbrücke (über das Energieband reicht der Schatten des Partners bis zu dir), Bonus-Etappe Sonnenwind, eigene Musik, Kartensymbol, Hintergründe, Abzeichen Unberührt: Heliarch und Schattenspringer, Lackierungen Korona und Sonnenfinsternis; Bossjagd und Abspann-Parade mit dem neuen Sektor':
    'Co-op manoeuvres Parasol (carry a heat shield plate together, its shadow protects you and the wave charges a light lance) and Shadow bridge (your partner\'s shadow reaches you along the energy link), bonus stage Solar wind, own music, map symbol, backgrounds, badges Untouched: Heliarch and Shadow jumper, paint jobs Corona and Eclipse; boss rush and credits parade include the new sector',
  // v0.4.43: Sektor Vorläufergruft
  'Neuer Sektor Vorläufergruft (Ebene 2): uralte Gruft unter einem toten Mond. Rundtore öffnen sich nur über Druckrunen (zu zweit beide gleichzeitig halten sprengt die ganze Mauer, allein eine Zeitrune), Wächterstatuen mit Blickkegeln bremsen und beschießen, wen sie sehen, und öffnen nur dann ihr Auge; Runendrohnen, Obelisken, Wächtermasken und Grabkäfer; Ereignisse Einsturz und Fluch der Wächter, Mini-Boss Skarabäuswächter (Strahl weit zur Seite locken), Boss Obsidiankoloss (Runensteine in der gezeigten Folge treffen, zu zweit paarweise), Bonus-Etappe Grabschacht, eigene Musik, Abzeichen und Lackierung':
    'New sector Precursor Crypt (layer 2): an ancient crypt beneath a dead moon. Round gates only open via pressure runes (two players holding both at once blast the whole wall, solo there is a time rune), guardian statues with vision cones slow down and shoot whoever they see and only open their eye then; rune drones, obelisks, guardian masks and tomb beetles; events Cave-in and Curse of the Wardens, mini-boss Scarab Warden (lure its beam far to the side), boss Obsidian Colossus (hit the rune stones in the order shown, in pairs when playing together), bonus stage Tomb Shaft, its own music, badge and paint job',
  // v0.4.41: Karte 1-5-5-1, vier neue Sektoren angelegt
  'Sternenkarte vorbereitet für zehn Orte (1-5-5-1): Reihen mit mehr Orten rücken enger zusammen, jeder Ort behält höchstens drei Wege zur nächsten Ebene. Vier neue Sektoren sind angelegt und erscheinen, sobald sie fertig sind: Sonnenkorona, Echogrotte, Vorläufergruft und Trugbild-Bastion':
    'Star map prepared for ten locations (1-5-5-1): rows with more locations move closer together, and each location keeps at most three routes to the next layer. Four new sectors are set up and will appear once they are finished: Solar Corona, Echo Grotto, Precursor Crypt and Mirage Bastion',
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
  'Fall durch den Schacht · Sammle die Runenmünzen · Weiche den Stacheln aus':
    'Fall down the shaft · Collect the rune coins · Dodge the spikes',
  'Fallt durch den Schacht · Münzpaare zählen mehr, wenn jeder eine nimmt':
    'Fall down the shaft · Coin pairs count more if each of you takes one',
  'Unberührt: Obsidiankoloss': 'Untouched: Obsidian Colossus',
  'Den Obsidiankoloss ohne Treffer besiegen': 'Beat the Obsidian Colossus without getting hit',
  Runenglut: 'Rune glow',
  // v0.4.26: Pausen in der Story
  'Online: Datenpakete vom Gastgeber rund ein Viertel kleiner (Listen als Tabelle, Wellenskript nur noch mit den Marken der Seitenleiste)':
    'Online: data packets from the host about a quarter smaller (lists sent as tables, wave script only with the side panel markers)',
  'Horizontfresser: neuer gekrümmter Zielschuss. Seine Bahn leuchtet vorher als Punktkette auf und folgt dem Piloten, dann fliegt eine Salve genau diese Kurve durch den Drall; zu zweit wechselt das Ziel':
    'Horizon Eater: new curved aimed shot. Its path lights up as a dotted line first and follows the pilot, then a volley flies exactly that curve through the swirl; in co-op the target alternates',
  'Bonus-Etappen mit Ringen (Strömungsritt, Glutlauf) leichter und klarer: Ringe fliegen langsamer heran und sind größer, eine Zielmarke auf der Ebene zeigt schon beim Auftauchen, wo man durchfliegen muss, und ein schrumpfender Anzeigering zeigt, wann. Blitze im Strömungsritt kündigen sich länger an und kommen seltener (zu zweit noch etwas seltener), Medaillen etwas leichter':
    'Bonus stages with rings (Current Ride, Ember run) easier and clearer: rings approach more slowly and are bigger, a target marker on the plane shows where to fly through as soon as a ring appears, and a shrinking indicator ring shows when. Lightning in Current Ride warns longer and strikes less often (even less in co-op), medals a bit easier',
  'Nervensturm (Kern) deutlich langsamer: Die Impulsbänder mit der Lücke ziehen jetzt in knapp 5 Sekunden durchs Bild statt in gut 2 und kommen in größerem Abstand':
    'Nerve storm (Infested Core) much slower: the pulse bands with the gap now take almost 5 seconds to cross the screen instead of just over 2, and come further apart',
  'Fehler behoben: Der Horizontfresser (Singularität) zog seine eigenen Kugeln in sein Loch zurück und war dadurch harmlos. Seine Kugeln drehen jetzt im Drall der Akkretionsscheibe nach außen und erreichen die Piloten auf gekrümmten Bahnen; kleine Löcher jagen schneller und länger':
    'Bug fix: the Horizon Eater (The Maelstrom) pulled its own bullets back into its hole and was harmless. Its bullets now spin outward in the accretion disk swirl and reach the pilots on curved paths; small holes hunt faster and longer',
  'Online: Stiller Verbindungsabbruch wird nach 8 Sekunden ohne Lebenszeichen erkannt, und der zurückkehrende Gast wird sofort wieder angenommen':
    'Online: a silent connection drop is detected after 8 seconds without a sign of life, and the returning guest is accepted again right away',
  'Fehler behoben: Ein Continue im Bosskampf holte statt des eigenen Bosses das Schwarmherz samt Finale-Musik':
    'Fixed: a continue during a boss fight brought the Swarm Heart and the finale music instead of the sector\'s own boss',
  'Story mit mehr Luft: stille, schwarze Pausen vor und nach jedem Abschnitt (Vorspann, Start, Epilog, Twist), damit die Musik ausklingen kann':
    'Story with more room to breathe: silent black pauses before and after each section (prologue, launch, epilogue, twist) so the music can ring out',
  'Vorspann-Bilder jetzt je drei Takte lang, der letzte Takt atmet jeweils nur mit Dröhnen und Hall aus; der Epilog holt vor der Heimkehr-Melodie kurz Luft, der Twist läuft länger und blendet langsamer aus':
    'Prologue panels now last three bars each, the last bar of each just breathes with drones and reverb; the epilogue pauses briefly before the homecoming melody, and the twist runs longer and fades out more slowly',
  // v0.4.25: Story-Musik und geteiltes Ende
  'Vorspann-Musik bedrohlicher und im Takt der Bilder: jedes Bild dauert genau zwei Takte, beim Start der Schiffe ein treibender Anlauf, der direkt in die Musik des ersten Sektors führt':
    'Prologue music more menacing and in time with the panels: each panel lasts exactly two bars, and as the ships launch a driving build-up leads straight into the music of the first sector',
  'Story-Ende geteilt: Herz, Nester und Heimflug kommen vor den Credits, die Spore mit "ENDE?" als Szene nach den Credits':
    'Story ending split: heart, nests and flight home come before the credits, the spore with "THE END?" as a scene after the credits',
  'Epilog-Musik erst feierlich und fröhlich, beim Twist nach den Credits düster mit Herzschlag im Takt der Spore, bis zur Stille ausgeblendet':
    'Epilogue music first solemn and cheerful, at the twist after the credits dark with a heartbeat in time with the spore, fading out to silence',
  // v0.4.24: Story-Vorspann und Epilog (js/story.js)
  'Story-Vorspann vor dem ersten Lauf: fünf Pixel-Bilder mit einer kleinen 80er-SciFi-Geschichte um das Kerberos-System und die zwei Abfangjäger Wolf und Rabe, Text wie auf der Schreibmaschine, eigene Musik':
    'Story prologue before the first run: five pixel panels with a small 80s sci-fi tale about the Kerberos system and the two interceptors Wolf and Raven, typewriter text, its own music',
  'Story-Epilog nach dem Sieg, vor dem Abspann: vier Bilder vom Ende des Schwarms und dem Heimflug, mit einem Twist zum Schluss und eigener Musik':
    'Story epilogue after victory, before the credits: four panels about the end of the swarm and the flight home, with a twist at the end and its own music',
  'Taste oder Klick zeigt den Text ganz bzw. blättert weiter, Esc überspringt; online sehen beide die Story gleichzeitig und jeder darf für beide weiterblättern':
    'A key or click shows the full text or turns the page, Esc skips; online both players see the story together and either can turn the page for both',
  'Neu unter Extras: Story mit Vorspann und Epilog (Epilog nach dem ersten Sieg)':
    'New under Extras: Story with prologue and epilogue (epilogue after the first win)',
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
  'Knackigerer Schildtreffer-Sound: heller Knacks, klirrender Schild und ein kurzer Schlag im Rumpf':
    'Punchier shield hit sound: a bright crack, a ringing shield and a short thump in the hull',
  'Bei wenig Schild (30 oder weniger) kommt ein leiser Warnpuls mit schwachem rotem Randschimmer, unter 15 schneller; online nur für das eigene Schiff':
    'With low shields (30 or less) a quiet warning pulse plays with a faint red edge glow, faster below 15; online only for your own ship',
  // v0.4.21: Treffer-Feedback und Rumble
  'Deutlicheres Treffer-Feedback: Das Schiff blinkt mehrmals auf, ein Schildring platzt mit Funken, der Bildrand pulsiert kurz rot (online nur beim eigenen Schiff) und der Schildbalken in der Seitenleiste flackert':
    'Clearer hit feedback: the ship flashes several times, a shield ring bursts with sparks, the screen edge pulses red briefly (online only for your own ship) and the shield bar in the side panel flickers',
  'Schildblase um das Schiff, solange es nach einem Treffer, dem Wiedereinstieg oder einer Pulsbombe unverwundbar ist':
    'A shield bubble surrounds the ship while it is invulnerable after a hit, a respawn or a pulse bomb',
  'Rumble am Gamepad (Xbox, PlayStation, Switch Pro), gestaffelt nach Ereignis: Wand, Treffer, Schild knapp, Abschuss, Pulsbombe, Boss-Auftritt und Boss-Explosion; zu zweit lokal pro Gamepad, online nur für das eigene Schiff':
    'Gamepad rumble (Xbox, PlayStation, Switch Pro), scaled by event: wall, hit, low shield, ship lost, pulse bomb, boss arrival and boss explosion; in local co-op per gamepad, online only for your own ship',
  'Neue Option "Rumble" im Optionsmenü (Aus, Sanft, Voll), beim Umschalten mit kurzem Testpuls':
    'New "Rumble" option in the options menu (Off, Soft, Full), with a short test pulse when switching',
  Rumble: 'Rumble',
  Sanft: 'Soft',
  Voll: 'Full',
  // v0.4.9: Grafik und Musik Glutschmiede/Singularität
  'Grafik für die kommenden Sektoren Glutschmiede und Singularität: Gegner, Mini-Bosse, Ambossfürst und Horizontfresser, Hindernisse, Lava- und Akkretionsboden, Wände, Vordergrund und Kartensymbole':
    'Graphics for the upcoming sectors The Forge and The Maelstrom: enemies, mini-bosses, Anvil Lord and Horizon Eater, obstacles, lava and accretion floors, walls, foreground and map icons',
  'Eigene Musik für beide Sektoren (Glutschmiede schwer mit Ambossschlägen, Singularität tief mit Schwerkraft-Puls und gedehnten Flächen) und neue Klänge: Zischen, Hammerschlag, Lava, Schwerkraftwelle, Sprung, Kollaps, Zeitblase':
    'Own music for both sectors (The Forge heavy with anvil strikes, The Maelstrom deep with a gravity pulse and stretched pads) and new sounds: sizzle, hammer strike, lava, gravity wave, warp, collapse, time bubble',
  'Der Funkspruch beim Abflug auf der Sternenkarte ist wieder so laut wie die übrigen Effekte':
    'The radio call on star map departure is as loud as the other effects again',
  // v0.4.13: Glutschmiede und Singularität spielbar
  'Zwei neue Sektoren: Glutschmiede (Ebene 2, ein Lavamond) und Singularität (Ebene 3, ein Schwarzes Loch); die Sternenkarte zeigt jetzt alle acht Orte, ein Lauf bleibt vier Sektoren lang':
    'Two new sectors: The Forge (layer 2, a lava moon) and The Maelstrom (layer 3, a black hole); the star map now shows all eight places, a run stays four sectors long',
  'Begrenzte Pfade: In jedem Lauf ist nicht jeder Ort von jedem aus erreichbar; nie gesäuberte Sektoren liegen als Schatten mit Fragezeichen auf der Karte':
    'Limited routes: in every run not every place can be reached from every other; sectors you never cleared lie on the map as shadows with a question mark',
  'Glutschmiede: Schlackenkäfer, Funkenwerfer, Lavaschlangen und Hammerdrohnen; Ereignisse Lavaflut und Ascheregen, Mini-Boss Feuerwalze, Boss Ambossfürst (Kühlventile zerschießen, im Dampf schreckt er ab), Bonus-Etappe Glutlauf':
    'The Forge: slag beetles, spark throwers, lava serpents and hammer drones; events Lava flood and Ash rain, mini-boss Fire roller, boss Anvil Lord (shoot the cooling valves, the steam quenches him), bonus stage Ember run',
  'Singularität: Die Schwerkraft zieht an den Schiffen und krümmt alle Schüsse; Umkreiser, Linsenaugen, Riftlinge und Kollapssterne; Ereignisse Gravitationswelle und Zeitblase, Mini-Boss Ereigniswächter, Boss Horizontfresser (beide Anker gleichzeitig zerstören), Bonus-Etappe Schleuderbahn':
    'The Maelstrom: gravity pulls at the ships and bends every shot; orbiters, lens eyes, riftlings and collapsars; events Gravity wave and Time bubble, mini-boss Event warden, boss Horizon Eater (destroy both anchors at the same time), bonus stage Slingshot',
  'Neue Abzeichen (Unberührt: Ambossfürst und Horizontfresser, Feuerfest, Kurvenschütze), zwei neue Lackierungen, Bossjagd mit allen acht Bossen, beide Sektoren in der Abspann-Parade':
    'New badges (Untouched: Anvil Lord and Horizon Eater, Fireproof, Trick shot), two new paint jobs, boss rush with all eight bosses, both sectors in the credits parade',
  Glutschmiede: 'The Forge',
  Singularität: 'The Maelstrom',
  Ambossfürst: 'Anvil Lord',
  Horizontfresser: 'Horizon Eater',
  Lavaflut: 'Lava flood',
  Ascheregen: 'Ash rain',
  Gravitationswelle: 'Gravity wave',
  Zeitblase: 'Time bubble',
  Glutlauf: 'Ember run',
  'Fliege durch die Kühlringe · Nicht überhitzen': "Fly through the cooling rings · Don't overheat",
  'Fliegt durch die Kühlringe · Zusammen im selben Ring zählt mehr': 'Fly through the cooling rings · Together in one ring counts more',
  Schleuderbahn: 'Slingshot',
  'Lass dich um die Brunnen schleudern · Sammle die Sterne': 'Let the wells sling you around · Collect the stars',
  'Lasst euch um die Brunnen schleudern · Zusammen im selben Feld zählt mehr':
    'Let the wells sling you around · Together in one field counts more',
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
  'Sternenkarte neu gestaltet: Der Kern verseucht die Karte mit rotem Schein und Ranken, die mit jeder Ebene wachsen; zwei driftende Nebel-Ebenen, funkelnde Sterne und ein Holo-Raster um euren Ort':
    'Star map redesigned: the core infects the map with a red glow and tendrils that grow with every layer; two drifting nebula layers, twinkling stars and a holo grid around your position',
  'Geschwungene Wege mit wandernden Lichtpunkten, Orte mit Schein und Umlaufring, eure Schiffe fliegen nach der Wahl den Weg entlang':
    'Curved routes with travelling lights, locations with a glow and an orbit ring, your ships fly along the route after the vote',
  'Beim Abflug ein Funkspruch mit Rauschen, das Ziel flackert wie ein gestörtes Signal':
    'On departure a crackling radio call, the destination flickers like a distorted signal',
  // v0.4.5: zweite Ereignisse je Sektor
  'Jeder Sektor hat jetzt zwei spürbare Ereignisse: neu sind Herzschlag (Brutnest, die Wände ziehen sich im Takt zusammen), Gasstrudel (Tiefenschlund, zieht Schiffe und Kugeln an), Hüllenbruch (Kerberos, Sog und fliegende Trümmer), Nervensturm (Kern, Impulsbänder lähmen, nur eine Lücke ist sicher), Glatteis (Frostschweif, die Schiffe rutschen) und Magnetsturm (Schiffsfriedhof, ein wechselnder Pol zieht Schiffe, Kugeln und Schrott an)':
    'Every sector now has two noticeable events: new are Heartbeat (Brood Nest, the walls squeeze in rhythm), Gas vortex (The Abyss, pulls ships and shots in), Hull breach (Kerberos, suction and flying debris), Nerve storm (Infested Core, pulse bands stun you, only one gap is safe), Black ice (Comet Tail, ships slide) and Magnetic storm (Graveyard Fleet, a switching pole pulls ships, shots and scrap)',
  'Gewebefeld legt Schleimpfützen und hat grünen Dunst, Alarm hat Drehlichter, Trümmerfeld hat Staub und Funkenregen; eigene Klänge für die neuen Ereignisse':
    'Tissue field drops slime puddles and has a green haze, Alarm has rotating beacons, Debris field has dust and falling sparks; own sounds for the new events',
  'Die Abzeichen Herzstillstand und Hand in Hand schalten die Lackierungen Herzblut und Lichtbogen im Hangar frei':
    'The badges Cardiac arrest and Hand in hand unlock the paint jobs Heart blood and Arc light in the hangar',
  'Im Abspann senkt sich über der Kern-Kulisse das besiegte Schwarmherz ins Bild und schlägt ein letztes Mal':
    'In the end credits the defeated Swarm Heart descends over the Core backdrop and beats one last time',
  'Finale neu: Das Schwarmherz kämpft in drei Phasen. Erst der riesige, überwucherte Reaktor mit Knochenklauen (drei Kühlschläuche kappen, jeder Herzschlag stößt einen Sporenring aus), dann zwei Hälften, deren Lichtbogen regelmäßig übers Feld fegt':
    'New finale: the Swarm Heart fights in three phases. First the huge overgrown reactor held by bone claws (cut three coolant hoses, every heartbeat releases a ring of spores), then two halves whose arc regularly sweeps across the field',
  'Phase 3: Das nackte Herz senkt sich herab und füllt den oberen Bildschirm. Die Kammer ist nur zwischen zwei Schlägen offen, der Takt wird immer schneller; Fangranken fesseln einen Piloten, der Partner schießt ihn frei (solo lösen sie sich nach 2 s). Im Todeskampf rücken Fleischwände heran':
    'Phase 3: the bare heart descends and fills the top of the screen. Its chamber only opens between two beats and the rhythm keeps speeding up; grasping tendrils hold a pilot and the partner shoots them free (solo they let go after 2 s). In its death throes walls of flesh close in',
  'Eigenes Boss-Thema für das Finale, Bossleiste zeigt die Phase als drei Rauten':
    'Own boss theme for the finale, the boss bar shows the phase as three diamonds',
  'Kern bedrohlicher: Knochenrippen im Hintergrund, vor dem Boss pulsiert der Bildrand im immer schnelleren Herzschlag':
    'The Core is more menacing: bone ribs in the background, and before the boss the screen edges pulse with an ever faster heartbeat',
  'Neue Abzeichen Herzstillstand (Phase 3 ohne Treffer) und Hand in Hand (beide Reaktorhälften innerhalb einer Sekunde)':
    'New badges Cardiac arrest (phase 3 without getting hit) and Hand in hand (both reactor halves within one second)',
  'Neuer Starttest (tools/starttest.mjs) vor jedem Push: startet das Spiel per Doppelklick und wie auf der Webseite und meldet jeden Fehler bis ins Hauptmenü und den ersten Flug': 'New start test (tools/starttest.mjs) before every push: launches the game by double-click and like on the website and reports any error up to the main menu and the first flight',
  'Hauptmenü erscheint wieder: Der Herzschlag-Wandeinzug brach den Titelbildschirm ab, solange noch kein Spiel lief': 'Main menu shows again: the heartbeat wall squeeze crashed the title screen while no game was running',
  'Die Sektor-Wertung nach dem Boss blendet vor dem Sturzflug aus, damit der Sturzflug frei zu sehen ist; dafür bleibt sie eine Sekunde länger lesbar stehen': 'The sector rating after the boss fades out before the dive so the dive is clearly visible; in return it stays readable one second longer',
  'Balance-Bot kennt die Ereignisse; ganze Läufe über alle Wege nachgemessen': 'Balance bot knows the events; full runs over all routes measured again',
  // v0.4.4: Sternenkarte und neue Sektoren spielbar
  'Sternenkarte: Nach jedem Sektor wählt ihr den nächsten (online stimmen beide ab), so nimmt jeder Lauf seinen eigenen Weg zum Kern; manche Kartenpunkte haben ein Extra für 10 % mehr Credits':
    'Star map: after every sector you choose the next one (online both pilots vote), so every run takes its own way to the core; some nodes carry an extra for 10 % more credits',
  'Neuer Sektor Frostschweif (statt Tiefenschlund): Splitterdrohnen, Frostspinner mit bremsenden Netzen, Spiegelkristalle werfen Schüsse zurück, Kometenbrocken zerfallen; Ereignis Eissturm, Mini-Boss Gletscherkrabbe, Boss Kryokoloss (nur Hitze taut den Eispanzer: Verbundschuss oder Ladeschuss), Bonus-Etappe Polarlicht-Ritt':
    'New sector Comet Tail (instead of The Abyss): shard drones, frost spinners whose webs slow you down, mirror crystals that throw shots back, comet chunks that split; event ice storm, mini-boss glacier crab, boss Cryo Colossus (only heat thaws its ice armour: link shot or charge shot), bonus stage Aurora ride',
  'Neuer Sektor Schiffsfriedhof (statt Kerberos): Bergungsdrohnen mit Suchscheinwerfern, tote Geschütze fahren hoch, Treibminen, Enterkapseln; Ereignis Stromausfall, Mini-Boss Abschleppkreuzer mit Haken, Boss Totenadmiral (Kampf im Dunkeln: ein Pilot trägt den Scheinwerfer, Schwachstellen zeigen sich nur in seinem Licht), Bonus-Etappe Bergung':
    'New sector Graveyard Fleet (instead of Kerberos): salvage drones with searchlights, dead turrets that power up, drifting mines, boarding pods; event blackout, mini-boss tow cruiser with a grappling hook, boss Dead Admiral (fight in the dark: one pilot carries the searchlight, weak points only show in its light), bonus stage Salvage',
  'Neue Abzeichen (Sternenatlas, Wagemut, beide neuen Bosse ohne Treffer), drei neue Lackierungen, Bossjagd mit allen sechs Bossen, Bestenliste zeigt den geflogenen Weg':
    'New badges (star atlas, daring, both new bosses untouched), three new paint jobs, boss rush with all six bosses, high scores show the route you flew',
  'Beide Sektoren mit tools/balance.mjs an die Sektoren derselben Ebene angeglichen':
    'Both sectors balanced with tools/balance.mjs against the sectors on the same layer',
  // v0.4.3: Grafik und Musik der neuen Sektoren
  'Grafik und Musik für die kommenden Sektoren Frostschweif und Schiffsfriedhof vorbereitet (noch nicht spielbar): Gegner, Mini-Bosse, Bosse Kryokoloss und Totenadmiral, Hindernisse, Trümmer, Hintergründe und Wandtexturen':
    'Graphics and music prepared for the upcoming sectors Comet Tail and Graveyard Fleet (not playable yet): enemies, mini-bosses, the bosses Cryo Colossus and Dead Admiral, obstacles, debris, backgrounds and wall textures',
  'Eigene Musikstücke für beide Sektoren und für die Sternenkarte, dazu Klänge für Eis, Wracks und die Karte':
    'Own music for both sectors and for the star map, plus sounds for ice, wrecks and the map',
  'Sektor-Symbole und Sternenhimmel für die kommende Sternenkarte':
    'Sector icons and a starfield for the upcoming star map',
  // v0.4.1: Aufträge und Bossjagd abgestimmt
  'Aufträge neu abgestimmt: schwerere Ziele (400 Abschüsse, zwei Sektoren ohne Bombe, drei Waffenkapseln, 3000 Credits in der Kasse), dafür höhere Belohnungen von 200 bis 300 Credits':
    'Contracts rebalanced: harder goals (400 kills, two sectors without a bomb, three weapon capsules, 3000 credits in the bank) with bigger rewards of 200 to 300 credits',
  'Kombo-Auftrag x5 statt x6, Elite-Auftrag vier statt fünf Gegner':
    'Combo contract x5 instead of x6, elite contract four instead of five enemies',
  'Bossjagd: Startkasse 2000 statt 1500, passend zu den teureren Händlerpreisen; Aufträge dort nur noch schneller Boss, Wertung und Kasse':
    'Boss rush: starting credits 2000 instead of 1500 to match the higher dealer prices; its contracts are now only fast boss, rating and bank',
  'Balance-Werkzeug misst jetzt auch die Bossjagd und wie oft und wann jeder Auftrag erfüllt wird':
    'The balance tool now also measures boss rush and how often and when each contract is completed',
  // v0.4.1: Mausmodus
  'Neuer Mausmodus im Optionsmenü: "Nur Feuer" lässt Tastatur oder Gamepad lenken, die Maus schießt (Linksklick) und zündet die Bombe (Rechtsklick)':
    'New mouse mode in the options menu: "Fire only" lets keyboard or gamepad steer while the mouse fires (left click) and drops the bomb (right click)',
  'Auch im Modus "Lenken + Feuer" lässt sich mit Tasten lenken und mit der Maus schießen: leichtes Zittern beim Klicken holt die Steuerung nicht mehr zur Maus, erst eine deutliche Bewegung':
    'In "Steer + fire" mode you can also steer with keys and shoot with the mouse: slight jitter while clicking no longer hands steering to the mouse, only a clear movement does',
  Mausmodus: 'Mouse mode',
  // v0.4.50: Mausempfindlichkeit (js/controls.js, MOUSE_SENS_STEPS)
  'Neue Option Mausempfindlichkeit (Optionen → Eingabe): fünf Stufen von Sehr langsam bis Sehr schnell, Standard Normal wie bisher; links/rechts stuft ab und auf. Das Schiff fliegt nie schneller als mit Tasten, höhere Stufen brauchen nur weniger Mausweg. Optionsliste rückt etwas enger zusammen':
    'New option Mouse sensitivity (Options → Input): five levels from Very slow to Very fast, default Normal as before; left/right steps down and up. The ship never flies faster than with keys, higher levels just need less mouse travel. The options list is slightly more compact',
  Mausempfindlichkeit: 'Mouse sensitivity',
  'Sehr langsam': 'Very slow',
  Langsam: 'Slow',
  Normal: 'Normal',
  Schnell: 'Fast',
  'Sehr schnell': 'Very fast',
  // v0.4.51: analoger Stick (js/controls.js, STICK_DZ_STEPS)
  'Gamepad-Stick jetzt analog (Phil): leicht gekippt fliegt das Schiff langsam, voll gekippt mit dem gewohnten Höchsttempo, schräg genauso schnell wie gerade. Neue Option Stick-Totzone (Klein / Mittel / Groß, Standard Mittel) gegen Wandern alter Sticks. Steuerkreuz, Tastatur und Menüs bleiben wie bisher, online geht der Stickwert des Gastes mit':
    'Gamepad stick is now analog: a slight tilt flies slowly, a full tilt at the usual top speed, diagonals as fast as straight lines. New option Stick dead zone (Small / Medium / Large, default Medium) against drifting old sticks. D-pad, keyboard and menus work as before; online the stick value of the guest is sent along',
  'Stick-Totzone': 'Stick dead zone',
  // Handy und Tablet (js/mobile.js, v0.4.55)
  'Brutsäcke der Brutmutter deutlich größer und besser zu sehen: matt rot im Dunkeln, aufblähend beim Anschwellen, leuchtend orange-weiß mit Ring. Wer einen dunklen Sack trifft, sieht und hört es: Der Sack krampft, eine graue Kruste wächst darüber, ein Ring läuft nach außen, dunkle Sporen stieben heraus, dazu ein absterbendes Brummen':
    'The brood sacs of the brood mother are much bigger and easier to see: dull red while dark, bulging as they swell, bright orange-white with a ring while lit. Hitting a dark sac now shows and sounds like it: the sac cramps, a grey crust grows over it, a ring spreads out, dark spores burst out, with a dying hum',
  'Brutmutter allein: Öffnet sie sich von selbst, richten Treffer nur noch halben Schaden an. Der Takt der Brutsäcke ist damit allein der deutlich schnellere Weg':
    'Brood mother solo: when she opens on her own, hits only deal half damage. Hitting the brood sacs in rhythm is now clearly the faster way when playing alone',
  'Herzschlag (Sektor 1) bedrohlicher: kommt jetzt dreimal im Brutnest statt einmal und wird jedes Mal stärker (tieferer Einzug, schnellerer Takt), die Schläge eines Ereignisses wachsen an, eine pochende rote Linie zeigt vorher, wie weit die Wand gleich rückt, der Rand wird dunkler. Engpass, Slalom und Spaltwand lassen dabei immer einen Weg offen (vorher konnte die Spaltwand mit dem Herzschlag einen Gang fast schließen), am Slalom-Zahn pocht nur die Gegenseite':
    'Heartbeat (sector 1) is more menacing: it now comes three times in the Brood Nest instead of once and gets stronger each time (deeper squeeze, faster beat), the beats of one event build up, a pulsing red line shows in advance how far the wall is about to move, and the edges darken. Narrows, slalom and split wall always leave a way through (before, the split wall plus the heartbeat could almost close a lane); next to a slalom tooth only the opposite wall beats',
  'Brutmutter (Sektor 1) zäher, ihr Zug entscheidet jetzt auch allein: Die Brutsäcke leuchten im Takt, nur leuchtend getroffen reißt sie auf (dunkel getroffen versiegeln sie), sie öffnet sich nur noch selten und kurz von selbst, und nur die Säcke selbst sind verwundbar. Zu zweit blockiert Streufeuer auf beide Säcke den Partner nicht mehr. Schwarmnadeln lenken bei Brutmutter und Feuerwalze auf die Schwachstellen statt auf den Panzer':
    'Brood mother (sector 1) is tougher and her move now decides the fight solo too: the brood sacs light up in rhythm, only hitting them while lit tears her open (hitting them dark seals them), she rarely opens on her own and only briefly, and only the sacs themselves are vulnerable. In co-op, spread fire hitting both sacs no longer blocks your partner. Swarm needles steer to the weak spots of the brood mother and the fire roller instead of their armor',
  'App-Symbol auch als Windows-Symbol (Phil): favicon.ico für den Browser-Tab (16, 32, 48 px) und biostorm.ico (16 bis 256 px) für eine Verknüpfung auf dem Desktop, beide im Ordner icons. In kleinen Größen zeigt es nur das Schiff, groß, ohne Ring':
    'App icon as a Windows icon too: favicon.ico for the browser tab (16, 32, 48 px) and biostorm.ico (16 to 256 px) for a desktop shortcut, both in the icons folder. Small sizes show just the ship, large, without the ring',
  'Meilenstein v0.5.0 (Phil): Alle geplanten Schritte sind fertig. Neu seit v0.4.46: Resonanz als dritter Knopf mit Gleichklang-Klinge zu zweit, Koop-Training unter Extras, Mausempfindlichkeit und analoger Gamepad-Stick, abgestimmte Aufträge und Bossjagd mit sechs zufälligen Bossen, Dev-Modus zum Testen und die Smartphone-Version mit Touch-Stick und App-Symbol':
    'Milestone v0.5.0: all planned steps are done. New since v0.4.46: Resonance as a third button with a duo harmony blade, Co-op Training under Extras, mouse sensitivity and analog gamepad stick, tuned tasks and Boss Rush with six random bosses, a dev mode for testing and the smartphone version with touch stick and app icon',
  'Barrierefreiheit und Leistungsfeinschliff sind vorerst gestrichen (Phil)':
    'Accessibility and performance polish are dropped for now',
  'Handy: Der Touch-Stick sitzt weiter innen und etwas höher, so bleibt mehr Platz zum Rand des Handys (Phil)':
    'Phone: the touch stick sits further in and a bit higher, leaving more room to the edge of the phone',
  'Touch-Seiten': 'Touch sides',
  'Stick links': 'Stick left',
  'Stick rechts': 'Stick right',
  Tippen: 'Tap',
  'Bitte das Gerät quer halten': 'Please turn your device sideways',
  'Smartphone und Tablet (Schritt 7): Im Querformat füllt das Spielfeld den ganzen Bildschirm, hochkant bittet ein Hinweis ums Drehen. Gesteuert wird mit einem festen Stick unten links (solange der Daumen darauf liegt, feuert das Schiff), rechts Knöpfe für Bombe und Resonanz, oben Pause und Vollbild. Option Touch-Seiten für Linkshänder. Schild, Leben, Bomben und Punkte stehen oben im Spielfeld, Menüs werden angetippt, der Raumcode kommt über die Bildschirmtastatur. Das Handy vibriert bei Treffern (Option Rumble, nicht auf iPhones). Über GitHub Pages lässt sich das Spiel als App auf den Startbildschirm legen und läuft dann randlos und offline':
    'Phones and tablets (step 7): in landscape the playfield fills the whole screen, in portrait a hint asks you to turn the device. You steer with a fixed stick at the bottom left (the ship fires while your thumb rests on it), buttons on the right for bomb and resonance, pause and fullscreen at the top. Touch sides option for left-handers. Shield, lives, bombs and score sit at the top of the playfield, menus work by tapping, the room code uses the on-screen keyboard. The phone vibrates on hits (Rumble option, not on iPhones). From GitHub Pages the game can be added to the home screen as an app and then runs borderless and offline',
  Klein: 'Small',
  Mittel: 'Medium',
  Groß: 'Large',
  'Nur Feuer': 'Fire only',
  'Lenken + Feuer': 'Steer + fire',
  'Tasten lenken · Linksklick Feuer · Rechtsklick Bombe': 'Keys steer · left click fire · right click bomb',
  // v0.4.0: Etappe 4
  'Etappe 4 Wiederspielwert: lokale Bestenliste (Top 10 für einen Piloten, zwei Piloten und Bossjagd, Top 5 je Bonus-Minispiel) mit Kürzel aus drei Zeichen':
    'Stage 4 replay value: local high scores (top 10 for one pilot, two pilots and boss rush, top 5 per bonus mini-game) with three-letter initials',
  '20 Abzeichen als dauerhafte Herausforderungen; sie schalten im Hangar Lackierungen und die Startwaffen Lanze und Schwarmnadeln frei':
    '20 badges as lasting challenges; they unlock paint jobs and the lance and swarm needles as starting weapons in the hangar',
  'Je Lauf drei zufällige Aufträge mit Credits als Belohnung, zu sehen im Pausenmenü':
    'Three random contracts per run that pay credits, shown in the pause menu',
  'Neuer Modus Bossjagd (alle vier Bosse am Stück, frei nach allen Bossen) und Bonus-Arcade (erreichte Minispiele einzeln spielen) im Menü Extras':
    'New modes in Extras: boss rush (all four bosses back to back, unlocked after beating every boss) and bonus arcade (play reached mini-games on their own)',
  'Speicherstand je Sektor: Fortsetzen im Hauptmenü startet beim Händler. Nach Game Over 3 Continues je Lauf (ab Sektorbeginn oder Boss), die Punkte fallen auf 0':
    'Save per sector: Resume in the main menu starts at the dealer. After game over, 3 continues per run (from the sector start or the boss); the score drops to 0',
  'Flugschule: kurze spielbare Einführung in Fliegen, Schießen, Pulsbombe, Ladeschuss und zu zweit das Energieband':
    'Flight school: a short playable tutorial for flying, shooting, the pulse bomb, the charge shot and, with two pilots, the energy link',
  'Online: bricht die Verbindung ab, wartet der Gastgeber pausiert bis zu 60 s und der Gast verbindet sich selbst neu':
    'Online: if the connection drops, the host waits paused for up to 60 s and the guest reconnects by itself',
  'Mitspieler mitten im Lauf: im Pausenmenü online einladen, lokal drückt Pilot 2 einfach Feuer':
    'Join mid-run: invite a co-pilot online from the pause menu, or locally pilot 2 just presses fire',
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
  'Bossjagd und Aufträge abgestimmt (Schritt 6): Die Bossjagd hat eigene Aufträge (sechs Bosse ohne Pulsbombe, drei Bosse unter 60 Sekunden, Gold in drei Boss-Wertungen, Resonanz zünden, neu: einen Boss ohne Treffer), Gold ist dort wieder möglich (Pulsbomben statt Kombo in der Wertung), die Reihenfolge der zwölf Bosse folgt den gemessenen Bosszeiten (Kryokoloss nicht mehr an dritter Stelle). Im Lauf strenger: sechs Elite-Gegner, zwei Bosse unter 45 Sekunden, zu zweit Resonanz 40-mal':
    'Boss rush and contracts tuned (step 6): boss rush has its own contracts (six bosses without a pulse bomb, three bosses in under 60 seconds, gold in three boss ratings, ignite resonance, new: one boss without taking a hit), gold is possible there again (pulse bombs instead of combo in the rating), the twelve bosses come in order of their measured fight times (Cryo Colossus no longer third). Stricter in a normal run: six elite enemies, two bosses in under 45 seconds, resonance 40 times with two pilots',
  'Dev-Modus zum Testen (Phil), nur lokal per Doppelklick oder eigenem Server mit ?dev in der Adresse: neuer Punkt Dev im Hauptmenü mit Sprung in jeden Sektor (Wellen, Mini-Boss, beide Ereignisse, Boss, Bonus-Etappe, Händler, Sternenkarte), Cheats (unverwundbar, volle Kanone, unendlich Bomben, Resonanz voll, Spieltempo, Startkasse, Startwaffe), Trefferzonen und Info-Zeile, Story und Abspann sowie Fortschritt freischalten oder zurücksetzen. Im Spiel ein Dev-Untermenü in der Pause. Läufe mit Cheats zählen nicht':
    'Dev mode for testing, local only (double-click or own server) with ?dev in the address: new Dev entry in the main menu with jumps into any sector (waves, mini-boss, both events, boss, bonus stage, trader, star map), cheats (invincible, full cannon, infinite bombs, full resonance, game speed, starting credits, starting weapon), hitboxes and an info line, story and credits, and unlocking or resetting progress. In game, a Dev submenu in the pause menu. Runs with cheats do not count',
  'Bossjagd mit sechs zufälligen Bossen (Phil): Jeder Lauf fliegt das Brutnest, je zwei zufällige Sektoren der Ebenen 1 und 2 (leichtere zuerst) und den Befallenen Kern, statt alle zwölf am Stück. Die Bossjagd-Aufträge sind an die kürzere Strecke angepasst (drei Bosse ohne Pulsbombe, zwei Bosse unter 60 Sekunden, Gold in zwei Boss-Wertungen, Resonanz 6-mal bzw. zu zweit 12-mal)':
    'Boss rush with six random bosses: each run flies the Brood Nest, two random sectors each from layers 1 and 2 (easier ones first) and the Infested Core, instead of all twelve in a row. The boss rush contracts fit the shorter route (three bosses without a pulse bomb, two bosses in under 60 seconds, gold in two boss ratings, resonance 6 times or 12 times with two pilots)',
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
  'Neue Lizenz: Biostorm ist jetzt "Alle Rechte vorbehalten" (Copyright 2026 Philipp Kluck). Der Code bleibt einsehbar, Nutzung, Kopie, Änderung und Weitergabe nur mit schriftlicher Erlaubnis; PixiJS und PeerJS behalten ihre MIT-Lizenz':
    'New license: Biostorm is now "All rights reserved" (Copyright 2026 Philipp Kluck). The code stays visible, but use, copying, changes and distribution need written permission; PixiJS and PeerJS keep their MIT license',
  // Hangar ab v0.4.39: Schiffsformen, Listengruppen, Hinweise
  'Hangar übersichtlicher und mit neuen Schiffsformen: Jeder Pilot hat eine eigene, deckende Bühne mit großem Schiff, alle Formen als Leiste und alle Lackierungen als Farbfelder (mit der Maus anklickbar, Gesperrtes zeigt sein Abzeichen). Sechs Schiffsformen, rein optisch, durch Abzeichen freigeschaltet: Sichel (Kurzer Prozess), Rochen (Bergungstrupp), Amboss (Feuerfest), Horizontsegler (Kurvenschütze), Wrackläufer (Zweite Welle), Sporenjäger (Schwarmbrecher). Online sieht der Partner Form und Lackierung':
    'Clearer hangar with new ship shapes: each pilot gets an opaque stage with a large ship, every shape in a row and every paint job as a colour swatch (clickable, locked items show their badge). Six ship shapes, purely cosmetic, unlocked by badges: Sickle (Short work), Ray (Rescue team), Anvil (Fireproof), Horizon Sail (Trick shot), Wreck Runner (Second wave), Spore Hunter (Swarm breaker). Online your partner sees your shape and paint job',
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
  'Maussteuerung: Ein Klick ins Spielfeld fängt die Maus ein, Bewegungen schieben das Schiff (nie schneller als mit Tasten), Linksklick halten feuert, Rechtsklick zündet die Bombe, Esc gibt die Maus frei und pausiert':
    'Mouse control: a click into the playfield captures the mouse, moving it pushes the ship (never faster than with keys), hold left click to fire, right click fires the bomb, Esc releases the mouse and pauses',
  'Im Optionsmenü wählbar, welcher Pilot die Maus nimmt (Aus, Pilot 1, Pilot 2); allein und online lenkt sie immer das eigene Schiff':
    'The options menu sets which pilot uses the mouse (Off, Pilot 1, Pilot 2); solo and online it always steers your own ship',
  'Tastatur und Gamepad bleiben parallel aktiv: eine Richtungstaste übernimmt sofort, die nächste Mausbewegung gibt die Steuerung zurück':
    'Keyboard and gamepad stay active alongside: a direction key takes over at once, the next mouse movement hands control back',
  Maus: 'Mouse',
  'Maus eingefangen · Esc gibt sie frei': 'Mouse captured · Esc releases it',
  'Klick fängt die Maus · bewegen lenkt · Linksklick Feuer · Rechtsklick Bombe · Esc gibt sie frei':
    'Click captures the mouse · move to steer · left click fire · right click bomb · Esc releases it',
  Maussteuerung: 'Mouse control',
  Aus: 'Off',
  'Schiff fliegt zum Zeiger · Linksklick Feuer · Rechtsklick Bombe': 'Ship flies to the pointer · left click fire · right click bomb',
  // v0.3.14: Levelbau mit Korridoren und Schranken
  'Neuer Levelbau: je Sektor vier große Bauabschnitte, die mit dem Bild scrollen und aus derselben Textur wie die Wände bestehen':
    'New level design: four big sections per sector that scroll with the screen and use the same texture as the walls',
  'Spaltwände teilen das Feld in zwei Gänge, Engpässe zwingen beide Piloten eng zusammen, Slalom-Wände führen im Zickzack':
    'Divider walls split the field into two lanes, narrow passages force both pilots close together, slalom walls lead in a zigzag',
  'Schranken quer über Gang oder Spur müssen aufgeschossen werden: wer unten eingeklemmt wird, verliert sofort ein Leben':
    'Barriers across a passage or lane must be shot open: whoever gets pinned at the bottom loses a life at once',
  'Jeder Sektor mit eigener Note: Membranen wachsen nach (Brutnest), Kristallriffe und treibende Felsinseln (Tiefenschlund), Panzertore (Kerberos), Schranken mit Nervenkernen als einziger Schwachstelle (Kern)':
    'Each sector has its own touch: membranes grow back (Brood Nest), crystal reefs and drifting rock islands (The Abyss), armoured gates (Kerberos), barriers whose glowing nerve cores are the only weak spot (Core)',
  'Felsen und Stahlträger deutlich größer; Spaltwände und vorgeschobene Wände schlucken Schüsse beider Seiten':
    'Rocks and steel girders are much bigger; divider walls and protruding walls block shots from both sides',
  // v0.3.13: Balance härter
  'Härter nach Phils Spieltest: mehr Gegner (größere Formationen, Wellen kommen oft gespiegelt ein zweites Mal), schnelleres und dichteres Feuer':
    "Harder after Phil's playtest: more enemies (bigger formations, waves often return mirrored), faster and denser fire",
  'Deutliche Steigerung von Sektor zu Sektor: Energie, Feuerrate, Kugeltempo und Gegnerzahl wachsen bis zum Kern stark an, Bosse ebenfalls etwas':
    "Clear ramp from sector to sector: health, fire rate, bullet speed and enemy count grow strongly up to the Core, bosses a little too",
  'Tiefenschlund: Sturmrochen und Funkenquallen schießen auch gezielt, Gasblasen treiben auf die Piloten zu, größere Schwärme':
    "The Abyss: storm rays and spark jellies also fire aimed shots, gas bladders drift towards the pilots, bigger swarms",
  'Langsamerer Machtzuwachs: Händler rund 50 % teurer, Kanonen-Kapseln nur bis Stufe 2, weniger Pickups':
    "Slower power growth: dealer about 50% more expensive, cannon capsules only up to level 2, fewer pickups",
  // v0.3.11: Balance-Werkzeug
  'Neues Werkzeug tools/balance.mjs: ein Bot spielt Läufe, Bosse oder Mini-Bosse ohne Grafik durch und misst Zeiten und Kasse':
    'New tool tools/balance.mjs: a bot plays runs, bosses or mini-bosses without graphics and measures times and credits',
  // v0.3.10: Balance-Durchgang
  'Balance: Kanonen-Kapseln heben die Hauptwaffe nur noch bis Stufe 3, Stufe 4 und 5 gibt es beim Händler (eine verlorene Stufe holt man immer zurück)':
    'Balance: cannon capsules only raise the main weapon up to level 3, levels 4 and 5 come from the dealer (a lost level can always be picked up again)',
  'Balance: Bosse halten deutlich länger durch (Leviathan, Bastion-7, Schwarmherz), Mutterkern solo etwas leichter':
    'Balance: bosses last much longer (Leviathan, Bastion-7, Swarm Heart), Mother Core a bit easier solo',
  'Balance: Zeitbonus nach dem Boss kleiner (4 Credits je Sekunde unter 120 s statt 10 unter 150 s), Mini-Bosse zäher':
    'Balance: smaller time bonus after the boss (4 credits per second under 120 s instead of 10 under 150 s), tougher mini-bosses',
  'Leviathan: jede Kieme bleibt länger offen (3 s, solo 3,75 s)':
    'Leviathan: each gill stays open longer (3 s, 3.75 s solo)',
  'Panzerzug: wendet, bevor er das Bild verlässt, fährt etwas langsamer, und die Kupplungen sind leichter zu treffen':
    'Armoured Train: turns before leaving the screen, runs a bit slower, and its couplings are easier to hit',
  'Kanonen-Kapseln seltener, dafür öfter Schnellfeuer':
    'Cannon capsules are rarer, rapid fire is more common',
  // v0.3.12: Bonus-Musik
  'Eigenes Musikstück für die Bonus-Etappen: flott und verspielt, klar heller als das Boss-Thema':
    'Own music track for the bonus stages: quick and playful, clearly brighter than the boss theme',
  // v0.3.9: Bonus-Etappen
  'Bonus-Etappen: nach jedem Boss (außer dem letzten) folgt auf den Sturzflug ein 60-Sekunden-Minispiel, danach der Händler':
    'Bonus stages: after every boss except the last, the dive leads into a 60-second minigame before the dealer',
  'Fünf Minispiele: Sporenregen, Strömungsritt, Schleusenflucht, Schießstand und Trümmerfeld, je Sektor wird eins passend zum Thema gezogen':
    'Five minigames: Spore Rain, Current Ride, Airlock Escape, Shooting Gallery and Debris Field, one is picked per sector to fit its theme',
  'Koop-Aufgaben: Leuchtkugeln und Doppelringe nur gemeinsam, Schlösser links und rechts, abwechselnd treffen, Bergungsnetz zwischen den Schiffen':
    'Co-op tasks: glow orbs and twin rings only count together, locks on both sides, take turns hitting, salvage net between the ships',
  'Treffer kosten kein Leben: das Schiff trudelt kurz und verliert einen Teil der Bonus-Credits; am Ende Medaille mit Credit-Zuschlag':
    'Hits cost no lives: your ship spins out briefly and loses part of the bonus credits; a medal with extra credits at the end',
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
  'Weiche den Sporen aus · Sammle die Leuchtkugeln': 'Dodge the spores · Collect the glow orbs',
  'Weicht den Sporen aus · Leuchtkugeln nur zu zweit einsammeln': 'Dodge the spores · Glow orbs only count together',
  'Fliege durch die Ringe · Weiche den Blitzen aus': 'Fly through the rings · Dodge the lightning',
  'Fliegt durch die Ringe · Doppelringe nur gemeinsam': 'Fly through the rings · Twin rings only together',
  'Fliege durch die Lücken · Schieß beide Schlösser auf': 'Fly through the gaps · Shoot both locks open',
  'Fliegt durch die Lücken · Jeder schießt ein Schloss auf': 'Fly through the gaps · Each of you shoots one lock',
  'Triff die Drohnen, solange sie oben sind · Rote Attrappen meiden': 'Hit the drones while they are up · Avoid red decoys',
  'Trefft abwechselnd für mehr Punkte · Rote Attrappen meiden': 'Take turns hitting for a higher multiplier · Avoid red decoys',
  'Weiche den Trümmern aus · Sammle die Splitter': 'Dodge the debris · Collect the shards',
  'Weicht den Trümmern aus · Das Netz zwischen euch fängt Splitter': 'Dodge the debris · The net between you catches shards',
  // v0.3.8: vierter Sektor Tiefenschlund
  'Neuer Sektor 2: Tiefenschlund in den Wolken eines Gasriesen, mit eigener Musik, Kulisse und Wolkenbänken':
    "New sector 2: The Abyss in the clouds of a gas giant, with its own music, scenery and cloud banks",
  'Tiefenschlund: Sturmrochen, Gasblasen (platzen in einer Feuerwolke), Funkenquallen mit Lichtbogen und Tintenfische':
    'The Abyss: storm rays, gas bladders (burst into a fireball), spark jellies with an arc between them and ink squids',
  'Blitzschranken, Schwebefelsen und Leuchtkapseln; Ereignis Sturmfront mit Böen und Blitzeinschlägen':
    'Lightning gates, floating rocks and glow pods; storm front event with gusts and lightning strikes',
  'Mini-Boss Leitrochen und Boss Leviathan: Kiemen atmen im Wechsel, Gasblasen reißen sie auf':
    'Mini-boss Lead Ray and boss Leviathan: its gills breathe in turns, gas bladders tear them open',
  'Abspann mit Tiefenschlund-Kulisse und seinen Gegnern in der Parade':
    'End credits with Abyss scenery and its enemies in the parade',
  'Schleimspucker im Brutnest ziehen nach ihrer Zeit wieder ab, statt im Bild hängen zu bleiben':
    'Slime spitters in the Brood Nest now leave after their time instead of hanging around',
  // Etappe 2: Sektoren (js/sector.js)
  'Zwölf neue Gegnerarten, je Sektor vier mit eigener Taktik':
    'Twelve new enemy types, four per sector, each with its own tactic',
  'Brutnest: Brutsäcke, Schleimspucker, Ranken und Panzerkäfer':
    'Brood Nest: brood sacs, slime spitters, vines and armoured beetles',
  'Kerberos: Geschütztürme, Minenleger, Panzerdrohnen und Schildträger':
    'Kerberos: turrets, mine layers, armoured drones and shield bearers',
  'Kern: Wirte, Hybrid-Türme, Parasiten und Nervenknoten':
    'Core: hosts, hybrid turrets, parasites and nerve nodes',
  'Hindernisse: Felsen und Träger blockieren, Kisten lassen sich zerstören':
    'Obstacles: rocks and girders block your way, crates can be destroyed',
  'Laserschranken, die auf- und zugehen; ihre Sender lassen sich abschießen':
    'Laser gates that switch on and off; their emitters can be shot down',
  'Je Sektor ein Ereignis: Gewebefeld, Alarm mit Schotten, Trümmerfeld':
    'One event per sector: tissue field, alarm with bulkheads, debris field',
  'Mini-Boss zur Sektormitte: Brutmutter, Panzerzug, Säurespeier':
    'Mid-sector mini-boss: Brood Mother, Armoured Train, Acid Maw',
  'Seltene Elite-Gegner mit goldenem Schein: zäher, aber mit sicherem Pickup':
    'Rare elite enemies with a golden glow: tougher, but always drop a pickup',
  'Zeitbonus für schnelle Bosskämpfe':
    'Time bonus for fast boss fights',
  'Bosse ohne Text-Hinweise: Taktik zeigen nur Leuchten, Blinken und Klänge, Zeitfenster ein schmaler Balken':
    'Bosses without text hints: glows, blinking and sounds show the tactic, time windows a thin bar',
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
  'Hauptmenü neu gestaltet: Gruppen Spielen, Online und Mehr mit Pixel-Icons, Fortsetzen zeigt Sektor, Piloten und Continues, Tafel Pilotenakte mit Bestwert, Abzeichen, Bossen und Sektoren, Tastenhilfe für Tastatur oder Gamepad; Menüpunkte fliegen mit eigenem Klang ein, Optionen, Extras und Online-Bildschirm im selben Stil':
    'Main menu redesigned: Play, Online and More groups with pixel icons, Resume shows sector, pilots and continues, a pilot record panel with best score, badges, bosses and sectors, a button hint bar for keyboard or gamepad; menu entries fly in with their own sound, options, extras and the online screen share the new style',
  'Koop-Manöver im Flug: Jeder Sektor hat zwei Mechaniken, die zu zweit Zusammenspiel verlangen (z. B. Membranknoten gleichzeitig treffen, Blitz durchs Energieband, gekreuzte Schalter beim Alarm, Lampenträger im Stromausfall, Schmiedepresse, Gegengewicht am Loch); allein gibt es einen Ersatz':
    'Co-op manoeuvres in flight: every sector has two mechanics that need teamwork (e.g. hit membrane knots together, lightning through the energy link, crossed switches during the alarm, one lamp carrier in the blackout, the forge press, a counterweight at the black hole); solo players get a stand-in',
  'Neue Abzeichen Seite an Seite und Eingespielt, Lackierung Zwillingsstern': 'New badges Side by side and In sync, paint job Twin star',
  'Koop-Züge der Mini-Bosse: Zu zweit hat jeder Mini-Boss eine Schwäche, die Zusammenspiel braucht (Brutsäcke gemeinsam treffen, Leitrochen durchs Energieband, Gletscherkrabbe als Köder, Bremsklötze der Feuerwalze, Panzerzug stauchen, Tauziehen am Haken, Ereigniswächter füttern und von der anderen Seite treffen, Säurespeier würgen lassen); der alte Weg bleibt langsamer offen, allein gibt es einen Ersatz':
    'Mini-boss co-op moves: with two pilots every mini-boss has a weakness that needs teamwork (hit the brood sacs together, steer the lead manta into the energy link, use the glacier crab as bait, brake both wheels of the fire roller, squeeze the armoured train, tug of war on the hook, feed the event warden and strike from the other side, make the acid spitter choke); the old way still works but slower, solo players get a stand-in',
  'Mini-Bosse mit kleiner Boss-Bühne: Beim Erscheinen pulsiert der Rand rot, nach der Ankunft folgen ein Landestoß mit Druckwelle und ein kleiner Namenszug (z. B. GLETSCHERKRABBE, Mini-Boss). Im Kampf werfen sie Bodenschatten, haben eine Aura in ihrer Farbe und der Rand wird etwas dunkler. Beim Abschuss zerbrechen sie kurz: Sie zucken, blinken, Risse brechen auf, dann der Knall je nach Art (platzen, versinken, zerspringen, schmelzen, in sich zusammenfallen); die Wagen des Panzerzugs zerbrechen nacheinander':
    'Mini-bosses get a small boss stage: when one appears the edges pulse red, on arrival it lands with a shockwave and a small title card shows its name (e.g. GLACIER CRAB, mini-boss). During the fight they cast a ground shadow, glow in their own color and the edges darken slightly. When destroyed they break apart briefly: they twitch, flash and crack open, then burst according to their kind (bursting, sinking, shattering, melting, collapsing); the armored train\'s cars break apart one after another',
  'Endbosse bedrohlicher, Auftritt und Abgang dramatischer: In der Bosswarnung wird es dunkel, der Rand pulsiert rot und der riesige Schatten des Bosses zieht über die Piloten hinweg. Nach dem Dreh aus der Tiefe landet er mit Druckwelle, erwacht leuchtend, und sein Name steht mit Beinamen groß im Bild. Im Kampf dunkler Bildrand, Bodenschatten und eine eigene Aura je Boss (Blitze, Suchscheinwerfer, Eisnebel, Geisterlicht, Glut, Lichtschlucker). Abgang je Boss verschieden (platzen, versinken, zerspringen, schmelzen, Kernschmelze, in sich zusammenfallen): Risse brechen auf, Explosionen immer dichter, Weißglut, Zeitlupe, dann Blitz und Druckwelle. Neue Klänge für Landung und Schlussknall':
    'Bosses more menacing, with dramatic entrances and exits: during the boss warning the light dims, the edges pulse red and the boss\'s huge shadow sweeps over the pilots. After spinning up from the depths it lands with a shockwave, awakens glowing, and its name and title appear large on screen. During the fight the edges darken, it casts a ground shadow and each boss has its own aura (lightning, searchlights, frost mist, ghost light, embers, a light-eating halo). Each boss dies differently (bursting, sinking, shattering, melting, meltdown, collapsing): cracks break open, explosions grow denser, it glows white, slow motion, then a flash and a shockwave. New sounds for the landing and the final blast',
  'Finale eindringlicher: Vor dem Schwarmherz läuft eine kurze Sequenz (Stille, ein immer schnellerer Herzschlag, Adern wachsen ins Bild, der riesige Schatten des Herzens schiebt sich heran, Gebrüll). Der Reaktor rutscht danach in drei schweren Rucken an seinen Klauen herab, der Kern zündet, Namenszug. Eigene Finale-Musik in drei Teilen, die mit jeder Phase schneller und härter wird (150, 164, 176 BPM). Phasenwechsel mit Blitz und Druckwelle, langer Todeskampf: krampfende Herzschläge, Explosionen über das ganze Herz, Stillstand, greller Schlussknall':
    'Finale more intense: a short sequence now plays before the Swarm Heart (silence, an ever faster heartbeat, veins growing into view, the huge shadow of the heart closing in, roars). The reactor then slides down on its claws in three heavy jolts, the core ignites, title card. Own finale music in three parts that gets faster and harder with each phase (150, 164, 176 BPM). Phase changes with flash and shockwave, long death throes: convulsing heartbeats, explosions all over the heart, cardiac arrest, a blinding final blast',
  'Mini-Bosse im Koop deutlich zäher: zu zweit dreifache Energie, der alte Weg richtet nur noch ein Drittel Schaden an, das Energieband trifft sie nicht mehr; der Koop-Zug entscheidet jetzt den Kampf (allein unverändert)':
    'Mini-bosses are much tougher in co-op: triple health with two pilots, the old way only deals a third of the damage and the energy link no longer hurts them; the co-op move now decides the fight (solo unchanged)',
  'Mini-Bosse größer und bedrohlicher: Brutmutter mit Chitinbeinen und Fangfäden, Leitrochen mit Stachelschwanz und knisternden Schwingen, Panzerzug mit Geschützkuppeln (Lok und Schlusswagen mit Rammpflug), Säurespeier mit Hörnern und Säure-Fangarmen, Gletscherkrabbe mit Stelzbeinen und Eisnadelkamm, Abschleppkreuzer mit Kasematten, Feuerwalze mit Stachelreihen und Sichelklingen, Ereigniswächter mit Dornen und Scherbenring. Trefferzonen und Koop-Punkte angepasst':
    'Mini-bosses bigger and more menacing: the brood mother has chitin legs and dangling tendrils, the storm ray a stinger tail and crackling wings, the armored train gun domes (engine and last car with a ram plow), the acid maw horns and acid-dripping tentacles, the glacier crab stilt legs and a crest of ice needles, the tow cruiser gun casemates, the fire roller rows of spikes and sickle blades, the event warden thorns and a ring of shards. Hit zones and co-op weak spots adjusted',
  'Koop-Züge der Mini-Bosse bewusster: Brutsäcke und Bremsklötze der Feuerwalze leuchten nur kurz im Takt (dunkel getroffen versiegeln sie), die Brutmutter hält dabei inne und die Walze bremst; die Gletscherkrabbe packt nur, wer dicht unter sie fliegt (Eiskristall-Linie); der Ereigniswächter öffnet seine Lücke erst, wenn ein Ladeschuss ihn lockt':
    'Mini-boss co-op moves are more deliberate: the brood sacs and the brake shoes of the fire roller only light up briefly in rhythm (hitting them while dark seals them), the brood mother pauses and the roller brakes meanwhile; the glacier crab only grabs a pilot who flies right under it (ice crystal line); the event warden only opens its gap after a charge shot lures it',
  'Neue Abzeichen Doppelschlag und Eingeschworen, Lackierung Gespann': 'New badges Double strike and Sworn crew, paint job Tandem',
  'Pausenmenü im Stil des neuen Hauptmenüs: Überschrift mit Sektorname, Einträge mit Icons und Einflug, Aufträge als Tafel rechts, Tastenhilfe unten; Optionen in der Pause gegliedert wie im Titel':
    'Pause menu in the style of the new main menu: heading with sector name, entries with icons and fly-in, tasks as a panel on the right, button hints at the bottom; options in the pause menu grouped like on the title screen',
  'Logo in der Kopfzeile steht im Fenstermodus mittig über dem Spielfeld': 'In windowed mode the header logo is centred above the playfield',
  'Rahmen um das Spielfeld in der Farbe des laufenden Sektors: Lichthof, Sternenstaub außen, Stahlfassung mit Pixel-Eckwinkeln; beim Sektorwechsel gleitet die Farbe über':
    'Frame around the playfield in the colour of the current sector: soft glow, star dust at the sides, steel bezel with pixel corner brackets; the colour glides over when the sector changes',
  'Spielfeld skaliert stufenlos und füllt das Fenster, statt in halben Stufen viel schwarzen Rand zu lassen':
    'The playfield now scales smoothly to fill the window instead of leaving wide black borders in half steps',
  'Neue Lauf-Karte in der Seitenleiste: Route der vier Ebenen, Aufträge mit Fortschritt und online die Verbindung (Empfangsbalken und Ping)':
    'New run card in the side panel: route across the four layers, contracts with progress and, online, the connection (signal bars and ping)',
  'Sektor-Fortschritt als Strecke mit Marken für Ereignisse, Mini-Boss und Boss':
    'Sector progress shown as a track with marks for events, mini-boss and boss',
  STRECKE: 'DISTANCE',
  ROUTE: 'ROUTE',
  AUFTRÄGE: 'CONTRACTS',
  VERBINDUNG: 'CONNECTION',
  getrennt: 'disconnected',
  'Neues Logo: Pixel-Schriftzug mit befallenem BIO (Adern, Schleimtropfen, ein blinzelndes Auge im O) und Stahl-STORM, im Titel, im Abspann und klein oben links':
    'New logo: pixel lettering with an infested BIO (veins, dripping slime, a blinking eye in the O) and steel STORM, on the title screen, in the end credits and small in the top left',
  'Vollbild-Knopf sitzt im Fenstermodus jetzt unten rechts neben der Tastenhilfe':
    'In windowed mode the fullscreen button now sits bottom right next to the key help',
  'Online hosten und beitreten haben unten einen Zurück-Eintrag wie die anderen Untermenüs (Maus, Esc oder B/○); beim Hosten bricht jetzt auch B/○ ab':
    'Host game and join game have a Back entry at the bottom like the other submenus (mouse, Esc or B/○); B/○ now also cancels hosting',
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
  'Erste spielbare Version: drei Sektoren mit Händler und gemeinsamer Kasse':
    'First playable version: three sectors with a trader and shared credits',
  'Taktik-Bosse: Mutterkern, Bastion-7 und Schwarmherz':
    'Tactical bosses: Mother Core, Bastion-7 and Swarm Heart',
  'Koop lokal an einer Tastatur und online über Raumcode': 'Co-op on one keyboard and online via room code',
  'Gamepads für Xbox, PlayStation und Switch Pro': 'Gamepads for Xbox, PlayStation and Switch Pro',
  'Breites Spielfeld mit schlanken Seitenleisten': 'Wide playfield with slim side panels',
  'Optionsmenü mit Steuerung, Lautstärke, Vollbild und Sprache':
    'Options menu with controls, volume, fullscreen and language',
  'Englisch als Standard, Deutsch umschaltbar': 'English by default, German switchable',
  'Menüs auch mit der Maus bedienbar': 'Menus also work with the mouse',
  'Alle Grafiken und Klänge als austauschbare Dateien': 'All graphics and sounds as replaceable files',
  // Änderungshistorie 0.5.0
  'Feste Wellenfolgen je Sektor mit leichten Zufallsvarianten, längere Sektoren':
    'Fixed wave sequences per sector with slight random variations, longer sectors',
  'Gespiegelte Wellen: zu zweit gleichzeitig, solo nacheinander':
    'Mirrored waves: at the same time in co-op, one after the other solo',
  'Pulsbombe auf eigenem Knopf: löscht alle Gegnerschüsse':
    'Pulse bomb on its own button: clears all enemy shots',
  'Kombo-Multiplikator bis x8 für Punkte und Credits':
    'Combo multiplier up to x8 for score and credits',
  'Abschuss kostet eine Kanonenstufe, die man wieder einsammeln kann':
    'Getting shot down costs a cannon level that you can collect again',
  'Zu zweit: Rettungskapsel, der Partner holt ausgeschiedene Piloten zurück':
    'Co-op: rescue pod, your partner brings a knocked-out pilot back',
  'Nach Game Over am Boss ab dem Boss weiterspielen (ohne Bestwert)':
    'After game over at a boss, continue from the boss (no high score)',
  'Alle Tasten frei belegbar: Tastatur und Gamepad, je Pilot':
    'All keys can be rebound: keyboard and gamepad, per pilot',
  'Kleinere Trefferzone, sie leuchtet bei nahen Kugeln auf':
    'Smaller hitbox that lights up when bullets come close',
  'Händler deutlich teurer, Zusatzwaffen schwächer, etwas weniger Pickups':
    'Trader much more expensive, extra weapons weaker, slightly fewer pickups',
  'Pickups deutlich besser sichtbar':
    'Pickups much easier to see',
  'Abspann: persönlicher Text von Bread, Satz für Satz eingeblendet':
    'End credits: a personal note from Bread, faded in sentence by sentence',
  'Abspann endet mit dem BIOSTORM-Logo und Thanks for playing': 'End credits close with the BIOSTORM logo and Thanks for playing',
  'Abspann nach dem Sieg: beide Schiffe fliegen im Sturzflug durch alle Sektoren':
    'End credits after victory: both ships dive through all sectors',
  'Eigene Abspann-Musik': 'Own end credits music',
  'Abspann lässt sich mit Feuer, Esc oder Klick überspringen': 'End credits can be skipped with fire, Esc or a click',
  'Bildschirmwackeln schwächer und nur bei großen Ereignissen':
    'Screen shake weaker and only for big events',
  'Hintergründe und Wände in doppelter Pixeldichte, deutlich detaillierter':
    'Backgrounds and walls at double pixel density, with much more detail',
  'Brutnest: gewölbtes Gewebe mit Adern, leuchtenden Kernen, schwebenden Ranken und Sporen':
    'Brood Nest: bulging tissue with veins, glowing nuclei, floating tendrils and spores',
  'Station Kerberos: Rumpfplatten mit Luken, Lüftungsgittern, Warnstreifen, Rohrgräben und Gitterträgern':
    'Kerberos Station: hull plates with hatches, vents, hazard stripes, pipe trenches and lattice girders',
  'Befallener Kern: rostige Station, überwuchert von Biomasse, mit rotem Notlicht':
    'Infested Core: a rusted station overgrown with biomass, lit by red emergency lights',
  'Schwebende Teile werfen Schatten auf den Boden, auch in Titel und Händler':
    'Floating parts cast shadows on the floor, also on the title and trader screens',
  'Eigenes Partikelsystem: Funken, Rauch und Trümmer': 'Custom particle system: sparks, smoke and debris',
  'Funkenregen, Druckring und Trümmerkranz bei Boss-Phasenwechseln': 'Spark rain, shock ring and a ring of debris on boss phase changes',
  'Beschädigte Bosse qualmen und sprühen Funken, zerstörte Teile dampfen und tropfen': 'Damaged bosses smoke and spark, destroyed parts steam and drip',
  'Treffer: Metallfunken auf der Station, Schleimtropfen im Bio-Sektor': 'Hits: metal sparks on the station, slime drops in the bio sectors',
  'Triebwerksglut hinter den Schiffen, Funken beim Schrammen an der Wand': 'Engine embers behind the ships, sparks when scraping a wall',
  'Online sieht der Gast dieselben Effekte': 'Online, the guest sees the same effects',
  'Grafik läuft über PixiJS (WebGL) statt Canvas 2D':
    'Graphics now run on PixiJS (WebGL) instead of Canvas 2D',
  'Doppelte Pixeldichte: Schiffe, Gegner und Bosse mit mehr Details':
    'Double pixel density: ships, enemies and bosses with more detail',
  'Licht und Bloom an Schüssen, Triebwerken, Explosionen und Bossen':
    'Light and bloom on shots, engines, explosions and bosses',
  'Druckwellen bei großen Explosionen und Hitzeflimmern': 'Shockwaves on big explosions and heat shimmer',
  'Mode-7-Boden als Shader auf der Grafikkarte': 'Mode 7 floor as a shader on the graphics card',
  'Optionsmenü: Grafik Modern oder Klassisch (ohne Effekte)':
    'Options menu: graphics Modern or Classic (without effects)',
  'Intro bei jedem Start: Klick-Bildschirm, damit der Ton sofort läuft':
    'Intro on every start: a click screen so sound plays right away',
  'Entwickler-Intro mit Pixel-Brot, umlaufendem Leuchten und Ping':
    'Developer intro with pixel bread, a circling glow and a ping',
  'Gegnerwellen schießen weniger und langsamer, Ausweichen ist wieder möglich':
    'Enemy waves fire fewer and slower shots, dodging is possible again',
  'Kein Beschuss mehr aus nächster Nähe oder vom unteren Bildrand':
    'No more shots from point-blank range or from the bottom of the screen',
  'Bosse unverändert': 'Bosses unchanged',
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
  'Fliege im Polarlicht · Weiche den Splittern aus': 'Fly inside the aurora · Dodge the shards',
  'Fliegt im Polarlicht · Zusammen im selben Band zählt doppelt': 'Fly inside the aurora · Together in one band counts double',
  Bergung: 'Salvage',
  'Schwebe über den Rettungskapseln · Weiche den Minen aus': 'Hover over the escape pods · Dodge the mines',
  'Schwebt über den Rettungskapseln · Zusammen geht es doppelt so schnell':
    'Hover over the escape pods · Together it goes twice as fast',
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
  'Abspann: Abschlusstext von Bread überarbeitet, ausführlicher und auf Deutsch und Englisch':
    'End credits: reworked closing note from Bread, longer and in English and German',
  'Abspann: verwendete Technologien unter An experiment': 'End credits: technologies used, listed under An experiment',
  'Erstellt mit': 'Built with',
  'Abspann: vorbeiziehende Gegner größer dargestellt': 'End credits: drifting enemies shown larger',
  'Abspann: alle Gegner der drei Biome ziehen langsam vorbei':
    'End credits: all enemies of the three biomes slowly drift past',
  // 0.5.0: Tastenbelegung, Pulsbombe, Kombo, Rettungskapsel, Checkpoint
  'Hoch': 'Up',
  'Runter': 'Down',
  'Links': 'Left',
  'Rechts': 'Right',
  'Feuer': 'Fire',
  'Bombe': 'Bomb',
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
  'Tasten lenken · Linksklick Feuer · Rechtsklick Bombe · Mittelklick Resonanz':
    'Keys steer · left click fire · right click bomb · middle click resonance',
  'Klick fängt die Maus · bewegen lenkt · Linksklick Feuer · Rechtsklick Bombe · Mittelklick Resonanz · Esc gibt sie frei':
    'Click captures the mouse · move to steer · left click fire · right click bomb · middle click resonance · Esc releases it',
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
  // Änderungshistorie 0.7.0
  'Drei Hauptwaffen zur Wahl: Plasma, Lanze und Schwarmnadeln': 'Three main weapons to choose from: plasma, lance and swarm needles',
  'Waffenkapsel wechselt die Farbe, eingesammelt gibt es die angezeigte Waffe':
    'The weapon capsule changes colour, collecting it gives you the weapon shown',
  'Aufladeschuss: Feuer kurz loslassen, dann feuert der nächste Druck eine große Ladung':
    'Charge shot: let go of fire for a moment, the next press fires a big charge',
  'Zu zweit: Verbundschuss, nah beieinander spannt sich ein Energieband und die Hauptwaffen werden stärker':
    'Co-op: link shot, fly close together to form an energy band and boost both main weapons',
  'Händler: drei Modul-Steckplätze je Schiff, Module für die Hälfte zurückverkaufen':
    'Dealer: three module slots per ship, sell modules back for half',
  'Neue Module: Schildgenerator, Magnet und Reflektor': 'New modules: shield generator, magnet and reflector',
  'Sektor-Wertung nach jedem Boss mit Bronze, Silber oder Gold, Gold und Silber geben Rabatt beim Händler':
    'Sector rating after each boss with bronze, silver or gold, gold and silver give a dealer discount',
  'Seitenleiste zeigt Hauptwaffe, Stufe und Module': 'Side panel shows main weapon, level and modules',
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
  // Änderungshistorie 0.10.0
  'Seitenleisten zeigen je Pilot Schild in Segmenten, Leben, Bomben, Hauptwaffe mit Stufe und Ladebalken':
    'Side panels show each pilot’s segmented shield, lives, bombs, main weapon with level and charge meter',
  'Seitenleisten zeigen die drei Modul-Steckplätze und Zustände wie Schnellfeuer, Verbund, Reflektor und Schildgenerator':
    'Side panels show the three module slots and states like rapid fire, link, reflector and shield generator',
  'Zerstört oder in der Rettungskapsel: Wiedereinstieg und Bergung sind in der Seitenleiste zu sehen':
    'Destroyed or in the rescue pod: respawn and rescue progress are shown in the side panel',
  'Boss-Energie steht jetzt direkt über dem Boss, mit Schadensspur und Marke für die Wutphase':
    'Boss health now sits right above the boss, with a damage trail and a marker for the rage phase',
  // Änderungshistorie 0.3.7
  'Seitenleisten neu gestaltet: größere, gut lesbare Schrift und eine Karte je Pilot':
    'Side panels redesigned: larger, readable text and one card per pilot',
  'Pixel-Icons für Schild, Leben, Bomben, Hauptwaffen, Module, Kasse und Kombo':
    'Pixel icons for shield, lives, bombs, main weapons, modules, credits and combo',
  'Module als drei Kacheln mit Icon, Zustände als Plaketten': 'Modules as three tiles with icons, states as badges',
  'Seitenleisten so hoch wie das Spielfeld; solo stehen Sektor und Kasse rechts':
    'Side panels match the playfield height; solo, sector and credits sit on the right',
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
  'Fang die echten Pakete · Fälschungen werfen keinen Schatten': 'Catch the real packets · Fakes cast no shadow',
  'Fangt die echten Pakete · Fälschungen werfen keinen Schatten': 'Catch the real packets · Fakes cast no shadow',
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
  'Fang die goldenen Böen · Weiche den Flares aus': 'Catch the golden gusts · Dodge the flares',
  'Fangt die goldenen Böen · Zusammen in einer Bö zählt mehr': 'Catch the golden gusts · Together in one gust counts more',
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
  'Fliege im Takt durch die Klangringe · Splittern ausweichen': 'Fly through the sound rings on the beat · dodge the shards',
  'Fliegt im Takt durch die Klangringe · Zusammen im selben Ring zählt mehr':
    'Fly through the sound rings on the beat · passing the same ring together counts more',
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
      pilot = i =>
        esc(
          move(i) +
            ' + ' +
            bindText(k[i].f).split(' / ')[0] +
            ', ' +
            tr('Bombe') +
            ' ' +
            bindText(k[i].b).split(' / ')[0] +
            reso(i)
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
