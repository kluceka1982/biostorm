/* Biostorm · Grundlagen: Canvas, Fenstergröße, Vollbild, Hilfsfunktionen, Sektoren, Tastatur und Gamepads */
/** Spielversion (Semantic Versioning: MAJOR.MINOR.PATCH). Bei jeder Veröffentlichung hochzählen, siehe CLAUDE.md. */
const VERSION = '0.6.62';
/**
 * Änderungshistorie, neueste Version zuerst. Erscheint im Fenster hinter der Versionsnummer im Hauptmenü.
 * Einträge auf Deutsch schreiben und die englische Fassung in I18N (js/i18n.js) eintragen.
 * Stil (siehe CLAUDE.md): kurzer, stimmungsvoller Titel (`title`) und ein bis drei knappe Sätze aus
 * Sicht der Piloten, Dark-SciFi-Ton, keine Technik (Dateien, Werte, Pixel), keine Namen von Personen.
 * Reine Entwicklerarbeit beginnt mit "Hinter den Kulissen:".
 */
const CHANGELOG = [
  {
    v: '0.6.62',
    date: '2026-12-31',
    title: 'Risse im Trugbild',
    notes: [
      'Allein in der Trugbild-Bastion verrät sich die Lüge schneller: Neben jeder echten Platte flimmert jetzt eine falsche, und im Systemabsturz klaffen die Lücken weiter.',
      'Zwischen den Zähnen des Slaloms lauert auf einsame Piloten keine Laserschranke mehr. Die Masken warten trotzdem.'
    ]
  },
  {
    v: '0.6.61',
    date: '2026-12-31',
    title: 'Allein unter Toten',
    notes: [
      'Wer ohne Partner in die Vorläufergruft hinabsteigt, findet die alten Tore gnädiger: Sie weichen weiter zurück, und die Zeitrune vergisst eure Berührung nicht mehr.',
      'Auch die Gebundenen drängen sich vor einem einzelnen Schiff nicht mehr so dicht. Ruhen werden sie trotzdem nicht.'
    ]
  },
  {
    v: '0.6.60',
    date: '2026-12-31',
    title: 'Reiß dich los',
    notes: [
      'Packt euch die Ranke des Schwarmherzens, hält die Welt den Atem an. Ein Schatten eures Schiffs zeigt den einzigen Ausweg: dagegenhalten.',
      'Mit jedem Ruck platzt der Panzer weiter auf. Ihr seht es, ihr hört es, ihr spürt es.'
    ]
  },
  {
    v: '0.6.59',
    date: '2026-12-31',
    title: 'Zerreißprobe',
    notes: [
      'Seine Ranken packen nach euch. Lasst sie. Wer dagegenhält, reißt dem Schwarmherz den Panzer vom Leib, und euer Partner feuert in die offene Wunde.',
      'Zieht zu zweit den Reaktor auseinander, bis der Lichtbogen reißt. Allein haltet durch, bis die Ranke nachgibt.',
      'Und wenn es stirbt, schlägt es mit allem um sich, was ihm geblieben ist.'
    ]
  },
  {
    v: '0.6.58',
    date: '2026-12-31',
    title: 'Die Klinge im Schmiedebett',
    notes: [
      'In der Glutschmiede liegt das Riesenschwert nicht mehr obenauf. Schlacke ist über Schneide und Griff erstarrt, die Spitze steckt tief im glühenden Grund.',
      'Die Hämmer schlagen trotzdem weiter. Mit jedem Schlag flammt die Klinge auf, als wäre sie noch nicht fertig.'
    ]
  },
  {
    v: '0.6.57',
    date: '2026-12-31',
    title: 'Was der Boden festhält',
    notes: [
      'Im Frostschweif ragt nur noch der Schädel aus dem Gletscher, der Rest des Ungeheuers verliert sich tief im Eis. In der Gruft haben Staub und geborstene Platten den Sarkophag halb begraben, und sein Deckel ist zerbrochen.',
      'Und im Befallenen Kern schlägt das Fleisch selbst ein Auge auf. Es hat euch gesehen.'
    ]
  },
  {
    v: '0.6.56',
    date: '2026-12-31',
    title: 'Vom Nest verschlungen',
    notes: ['Der Brustkorb unter euch liegt nicht mehr obenauf. Das Nest hat ihn halb verschlungen: Rippen versinken im Gewebe, Ranken kriechen darüber, und tief darin schlägt noch immer das Herz.']
  },
  {
    v: '0.6.55',
    date: '2026-12-31',
    title: 'Ein Atemzug länger',
    notes: ['Wer dem Leviathan allein gegenübersteht, hat mehr Zeit, ihm die Luft zu nehmen. Er holt tiefer Atem, und das wird ihm zum Verhängnis.']
  },
  {
    v: '0.6.54',
    date: '2026-12-31',
    title: 'Ohne Atempause',
    notes: ['Die Musik von Vorspann und Epilog reißt nicht mehr ab: Ein Stück wächst aus dem anderen, bis der erste Sektor beginnt.']
  },
  {
    v: '0.6.53',
    date: '2026-12-31',
    title: 'Risse im Panzer',
    notes: [
      'Die Bosse des Schwarms und ihre Vorboten halten weniger aus und fallen früher. Ihre Tricks kennen sie noch alle.',
      'Nur wer zu zweit auf Hart fliegt, trifft sie in alter Stärke.'
    ]
  },
  {
    v: '0.6.52',
    date: '2026-12-31',
    title: 'Im Rachen des Schwarms',
    notes: [
      'Wer fällt, treibt zwischen den Zähnen des Schwarms, und das Auge sieht zu, bis das letzte Licht im Cockpit erlischt.',
      'Wer siegt, sieht die Sonne hinter der toten Welt aufgehen, während auf dem Landedeck die Überlebenden jubeln.',
      'Auch der Epilog zeigt sich neu: das berstende Schwarmherz, das Erwachen von Kerberos, der Flug nach Hause. Und etwas, das übrig blieb.'
    ]
  },
  {
    v: '0.6.51',
    date: '2026-12-31',
    title: 'Das Auge im Dunkel',
    notes: [
      'Hinter der Kommandobrücke hängt eine befallene Welt, und sie hat euch längst bemerkt. Seht ihr hin, sieht sie zurück.',
      'Im Labor schwimmt etwas im Tank. Ein Tastendruck, und das Glas bekommt Risse.',
      'Auch der Untergang von Kerberos zeigt sich neu: die Station, der Erzfrachter mit seiner Fracht, der Start der beiden letzten Jäger.'
    ]
  },
  {
    v: '0.6.50',
    date: '2026-12-31',
    title: 'Schräglage',
    notes: [
      'Zieht ihr hart zur Seite, legt sich die Welt unter euch in die Kurve. Und wenn der Sektor Fahrt aufnimmt, reißt es den Boden dem Horizont entgegen.',
      'Wem dabei flau wird: In den Optionen lässt sich die Kamera beruhigen oder noch wilder stellen.'
    ]
  },
  {
    v: '0.6.49',
    date: '2026-12-30',
    title: 'Giganten in der Tiefe',
    notes: [
      'Unter euch regt sich Riesiges. In jedem Sektor zieht jetzt etwas vorbei, gegen das eure Schiffe nur Staubkörner sind: ein schlagendes Herz im Brustkorb, ein Wal ohne Ende, ein Planet, der in Scherben geht.',
      'Es greift euch nicht an. Aber manches davon sieht euch nach.'
    ]
  },
  {
    v: '0.6.48',
    date: '2026-12-23',
    title: 'Schild unter Volllast',
    notes: [
      'Der Lichtbogen unter eurem Heck brennt jetzt breit und hell. Selbst im dichtesten Kugelhagel genügt ein Blick, und ihr wisst, wie viel euer Schild noch schluckt.'
    ]
  },
  {
    v: '0.6.47',
    date: '2026-12-23',
    title: 'Beute mit Wahl',
    notes: [
      'Was aus den Trümmern treibt, erkennt ihr jetzt auf einen Blick: große, leuchtende Kapseln mit klarem Zeichen und Namen.',
      'Und sie warten nicht still. Kanone, Schild, Schnellfeuer, Bombe: Solange niemand zugreift, schaltet die Kapsel weiter, und ihr Lichtkranz verrät, was als Nächstes kommt. Greift sofort zu oder wartet auf das, was ihr braucht, solange der Schwarm euch lässt.'
    ]
  },
  {
    v: '0.6.46',
    date: '2026-12-23',
    title: 'Lauffeuer im Schwarm',
    notes: [
      'Zerreißt es jetzt einen Großen, läuft die Glut weiter: von ihm zum Nächsten und von dort zum Übernächsten. Wartet, bis der Schwarm dicht steht, dann genügt ein einziger guter Schuss.'
    ]
  },
  {
    v: '0.6.45',
    date: '2026-12-23',
    title: 'Schild im Blick',
    notes: [
      'Unter eurem Heck glimmt jetzt ein Lichtbogen: der Rest eures Schilds, immer dort, wo ihr ohnehin hinseht. Mit jedem Treffer erlischt ein Stück davon, und wenn er rot pulsiert, trennt euch nur noch wenig vom Vakuum.',
      'Auch die Bordinstrumente links und rechts wachsen auf großen Bildschirmen mit. Kein Blinzeln mehr, während der Schwarm näher kommt.'
    ]
  },
  {
    v: '0.6.44',
    date: '2026-12-23',
    title: 'Der Puls der Sektoren',
    notes: [
      'Jeder Ort eurer Route hat jetzt seinen eigenen Puls: In der Tiefe reißt euch die Strömung mit, neben dem Panzerzug rast ihr durch Kerberos, und im Befallenen Kern pumpt die Station euch Stoß um Stoß voran.',
      'Dann wieder Stille. Zwischen den Wracks treibt ihr fast lautlos dahin, am Rand der Singularität dehnt sich die Zeit, und kurz vor so manchem Wächter hält der ganze Sektor den Atem an.',
      'Überall locken jetzt Credit-Ketten, die schönsten dort, wo die Wände am nächsten sind.'
    ]
  },
  {
    v: '0.6.43',
    date: '2026-12-23',
    title: 'Gedämpftes Feuer',
    notes: [
      'Eure Bordwaffen grollen jetzt dunkler und leiser. Auch im längsten Dauerfeuer bleibt Platz für das, was da draußen nach euch schreit.'
    ]
  },
  {
    v: '0.6.42',
    date: '2026-12-23',
    title: 'Schneller als der Tod',
    notes: [
      'Eure Schiffe beherrschen jetzt die Ausweichrolle: ein kurzer Stoß zur Seite, einmal um die eigene Achse, und der Kugelhagel greift ins Leere. Danach braucht das Triebwerk einen Atemzug.',
      'Die Maschinen haben Gewicht bekommen, ihre Flammen strecken sich beim Vorstoß, und wer eine Kugel haarscharf vorbeiziehen lässt, spürt seine Resonanz wachsen. Wie träge euer Schiff gleitet, bestimmt ihr in den Optionen.',
      'Das Brutnest zieht euch in seinen Schlund: mal ein Sturzflug durch enge Windungen, mal bange Stille vor der Brutmutter. Credit-Ketten locken dicht an die Wände.'
    ]
  },
  {
    v: '0.6.41',
    date: '2026-12-22',
    title: 'Der Krieg bekommt ein Echo',
    notes: [
      'Jeder Schuss, jeder Treffer und jede Explosion klingt jetzt ein wenig anders, und was links im Bild geschieht, hört ihr auch links.',
      'Plasma, Lanze und Schwarmnadeln haben jede ihre eigene Stimme, und Abschüsse knallen satter. Wenn ein Wächter erwacht, eine Pulsbombe zündet oder euer Schiff zerbricht, weicht sogar die Musik zurück.'
    ]
  },
  {
    v: '0.6.40',
    date: '2026-12-22',
    title: 'Wenn der Schwarm zerbirst',
    notes: [
      'Jeder Abschuss trifft jetzt sein Ziel und euren Magen: Kleine Brut platzt trocken weg, große Leiber zerreißen in mehreren Schlägen und glühen am Boden nach, goldene Elite vergeht in einem Lichtkreuz.',
      'Zerbirst ein Großer mitten im Schwarm, reißt er die Kleinen neben sich mit. Und wer eine Welle bis auf den Letzten auslöscht, setzt einen Schlusspunkt aus Licht.',
      'Plasma, Lanze und Schwarmnadeln blitzen und schlagen jede auf ihre Art ein. Bei den schwersten Treffern hält die Welt einen Wimpernschlag den Atem an, abschaltbar in den Optionen.'
    ]
  },
  {
    v: '0.6.39',
    date: '2026-12-16',
    title: 'Akten der Grenzwache',
    notes: [
      'Unter Extras wartet jetzt das Xenoarchiv: Jede Kreatur, die ihr erlegt, bekommt eine Akte der Grenzwache mit Bild, Fundort und einem Funkspruch von Wolf oder Rabe.',
      'Was ihr noch nicht kennt, bleibt im Rauschen verborgen, Gesichtetes zeigt nur seinen Schatten. Die Wächter am Ende eines Sektors verraten ihre Schwäche erst, wenn sie gefallen sind.',
      'Wer einen Sektor ganz erforscht, schließt seine Akte.'
    ]
  },
  {
    v: '0.6.38',
    date: '2026-12-16',
    title: 'Jeder Riese singt sein Lied',
    notes: [
      'Jeder Wächter am Ende eines Sektors hat jetzt sein eigenes Kampflied, gestimmt auf seine Welt: Herzschlag im Brutnest, Walruf aus dem Tiefenschlund, das Morsen der toten Flotte, Glockenschläge in der Echogrotte.',
      'Treibt ihr ihn an die nächste Schwelle, steigert sich sein Lied mit ihm, bis zum letzten, rasenden Teil.',
      'Und vor dem Schwarmherz erhebt sich ein Chor: Blech, Pauken und ein Motiv, das erst im allerletzten Kampf ganz erklingt.'
    ]
  },
  {
    v: '0.6.37',
    date: '2026-12-15',
    title: 'Drei Wege in den Schwarm',
    notes: [
      'Wer allein fliegt, hat jetzt ein Ersatzschiff mehr im Hangar, und die zähesten Wächter geben früher nach.',
      'Zu zweit wählt ihr eure Stufe vor dem Start. Koop Normal schickt dichtere Schwärme gegen eure doppelte Feuerkraft.',
      'Koop Hart ist für eingespielte Paare: ein gemeinsamer Vorrat an Schiffen, nur eine Bergung je Sektor, ein einziges Continue, und ohne euer Zusammenspiel kratzen die Waffen kaum am Panzer der Bosse. Wer es übersteht, trägt eigene Abzeichen.'
    ]
  },
  {
    v: '0.6.36',
    date: '2026-12-15',
    title: 'Seile und Lichtvorhänge',
    notes: [
      'Im Schiffsfriedhof treiben Rettungskapseln durchs Wrackfeld. Berührt eine, und sie hängt an eurem Zugseil. Schleppt sie in die Schleuse des Bergungsschiffs, bevor eine Mine aus der Tiefe das Seil zerreißt. Zu zweit treiben auch schwere Kapseln heran, die nur an zwei Seilen folgen.',
      'Über dem Frostschweif hängen Vorhänge aus Polarlicht. Surft ihren Saum von Ende zu Ende entlang, bis der ganze Vorhang aufflammt. Wer zu langsam ist, sieht die Felder wieder erlöschen. Fliegt ihr zu zweit im selben Vorhang, färbt er sich golden und zählt doppelt.'
    ]
  },
  {
    v: '0.6.35',
    date: '2026-12-15',
    title: 'Lasso und Wrackbergung',
    notes: [
      'Im Sporenregen treiben leuchtende Schwärme herab. Fliegt einmal ganz um einen Schwarm, dann zieht sich das Lasso zu und alle Kugeln gehören euch. Wo Sporen aufschlagen, keimt Gift, und der Boden atmet im Herzschlag des Nests.',
      'Im Trümmerfeld zerbricht das Wrack des Bosses über euch und schleudert Splitter in hohen Bögen heran. Allein fegt ihr die Reihe mit eurem Traktorschweif ab, zu zweit spannt ihr das Bergungsnetz quer darüber, doch zu weit auseinander reißt es.'
    ]
  },
  {
    v: '0.6.34',
    date: '2026-12-15',
    title: 'Der Strom aus Glut',
    notes: [
      'Der Glutlauf führt euch über einen glühenden Lavastrom, der sich durch die Schmiede windet. Nur über der Lava sammelt ihr Glut, doch dort heizt sich das Schiff auf. Eisblaue Kühlbecken treiben am Ufer heran: kurz eintauchen, bevor die Hülle aufglüht.',
      'Zu zweit wirft das vordere Schiff einen kühlen Schatten nach hinten. Wer darin fliegt, kühlt sogar über der Lava ab, also wechselt euch an der Spitze ab.'
    ]
  },
  {
    v: '0.6.33',
    date: '2026-12-15',
    title: 'Strömung und Takt',
    notes: [
      'Im Strömungsritt zieht eine Strömung quer durch den Schlund. Leuchtende Schlieren zeigen, wohin sie schiebt, und der Abgrund neigt sich mit. Die Ringe kommen als Ketten, die der Strömung folgen: Reitet sie, und ihr fliegt fast von selbst durch jeden Ring. Wer eine ganze Kette erwischt, kassiert einen Zuschlag.',
      'Der Klangtunnel singt jetzt im Takt der Musik. Jeder Ring trifft genau auf dem Schlag ein, seine Marke pulsiert mit, und jeder Treffer spielt den nächsten Ton einer Melodie. Zu zweit kommen die Ringe abwechselnd in euren Farben, und wer im Wechsel trifft, schlägt einen Akkord an. Allein zieht das Tempo zur Hälfte an.'
    ]
  },
  {
    v: '0.6.32',
    date: '2026-12-15',
    title: 'Regatta im Sonnenwind',
    notes: [
      'Im Sonnenwind spannt jedes Schiff ein Segel aus Licht. Goldene Böen blähen es, und je voller es steht, desto mehr bringt jedes Lichttor der Regattabahn. Wer ein Tor verfehlt, verliert Wind, und der Sturm dreht ständig.',
      'Zu zweit segelt ihr im Windschatten: Wer dicht hinter dem anderen fliegt, füllt sein Segel von selbst.'
    ]
  },
  {
    v: '0.6.31',
    date: '2026-12-15',
    title: 'Schotts und Schützenketten',
    notes: [
      'Die Schleusenflucht jagt euch dicht über dem Stationsboden durch einen Korridor. Eine Lichtbahn am Boden zeigt schon früh, wo die Lücke im nächsten Schott liegt, und die Schlösser glühen, sobald das Schott auftaucht: Brecht beide zugleich, und es fährt ganz auf. Zu zweit hat jeder sein Schloss in seiner Farbe.',
      'Im Schießstand rücken die Zieldrohnen in Formationen an. Jeder Treffer verlängert eure Lichtkette, eine entwischte Drohne kostet nur ein Glied. Zu zweit tragen die Drohnen eure Farben, und nur wer seine Farbe trifft, durchschlägt sie.'
    ]
  },
  {
    v: '0.6.30',
    date: '2026-12-15',
    title: 'Im Griff der Brunnen',
    notes: [
      'Auf der Schleuderbahn liegt um jeden Schwerkraftbrunnen eine goldene Umlaufbahn. Berührt ihr sie, reißt sie euch mit, und die Sternsplitter darauf fliegen euch von selbst zu. Der Boden sinkt dabei wie ein Trichter in die Tiefe.',
      'Lenkt nach außen, und die Bahn schleudert euch los; eine Leuchtspur zeigt vorher, wohin. Wer so von Bahn zu Bahn springt, wird belohnt. Nur wer ohne Bahn in den glühenden Kern fliegt, gerät ins Trudeln. Zu zweit kreist ihr gegenläufig, dann zählt jeder Splitter mehr.'
    ]
  },
  {
    v: '0.6.29',
    date: '2026-12-15',
    title: 'Datenautobahn',
    notes: [
      'Im Datenstrom rast ihr jetzt über eine Datenautobahn. Echte Pakete kommen als Züge auf einer Spur und werfen einen kräftigen Schatten; Fälschungen bleiben schattenlos und zerfallen erst im letzten Moment zu Splittern.',
      'Zwischen euren Schiffen liegt eine Leitung: Fangt beide kurz nacheinander ein Paket eurer Farbe, schließt sich die Prüfsumme. Allein füllt ihr sie mit zwei eigenen Paketen.'
    ]
  },
  {
    v: '0.6.28',
    date: '2026-12-15',
    title: 'Zeichen im Schacht',
    notes: [
      'Jede Bonus-Etappe beginnt jetzt mit einem Geisterschiff, das kurz vorfliegt, was zu tun ist. Gute Ziele zeigen schon beim Erscheinen ihre Landemarke am Boden, Gefahren einen roten Zackenschatten, und zu zweit leuchten eure Ziele in eurer Farbe.',
      'Der Grabschacht dreht sich jetzt um euch, während ihr fallt. Die Runenmünzen kommen als Ketten, deren Bahn ihr am Boden ablesen könnt; wer eine ganze Kette fängt, wird belohnt. Zu zweit wechseln die Münzen zwischen euren Farben.'
    ]
  },
  {
    v: '0.6.27',
    date: '2026-12-15',
    title: 'Der Schatten des Echten',
    notes: [
      'Der Vielgesichtige lässt sich nicht mehr einfach ins Auge schießen. Nur sein echter Körper wirft einen langen Schatten auf den Boden, und erst wenn die Maske fällt, liegt das Auge offen. Zu zweit kreuzt ihr eure Peilstrahlen auf dem Echten. Allein stellt ihr euch in seinen Schatten und nagelt ihn fest, bis die Maske bricht.',
      'Er kämpft in drei Phasen: Erst spielt er mit drei Gesichtern. Dann füllt er den Spiegelsaal mit vier Körpern, und Scanbalken kommen paarweise. Zuletzt zerfällt sein Bild: Er sinkt tiefer, seine Körper springen, und ein Querscan fegt über das Feld.'
    ]
  },
  {
    v: '0.6.26',
    date: '2026-12-15',
    title: 'Die Faustfalle',
    notes: [
      'Die Fäuste des Obsidiankolosses schlagen dort ein, wo ihr fliegt, und bleiben danach kurz im Boden stecken. Dann glüht ihre Knöchelrune: Brecht sie, und Grabbinden schnüren die Faust fest. Sind beide Fäuste gebannt, reißt es ihn auf die Knie, und seine Maske birst. Zu zweit lockt einer die Faust, nur der andere kann sie bannen, dann tauscht ihr. Allein hält eine gebannte Faust lange genug, um die zweite zu locken.',
      'Er kämpft in drei Phasen: Erst einzelne Schläge, Augensalven und Runenringe. Dann schlagen beide Fäuste kurz nacheinander zu, und jeder Aufprall wirft einen Splitterring. Zuletzt sinkt er tiefer, fegt mit der Faust quer übers Feld, und gebannte Fäuste speien Splitter.'
    ]
  },
  {
    v: '0.6.25',
    date: '2026-12-15',
    title: 'Der Klöppel schlägt an',
    notes: [
      'Unter der Glocke des Glockenwurms hängt jetzt ein schwerer Klöppel und schaukelt im Takt. Wenn er außen leuchtet, gebt ihm mit einem Treffer Schwung, bis er an die Glocke schlägt: Ein gewaltiger Ton zerreißt die Kugeln, und die Glocke springt auf. Zu zweit stoßt ihr abwechselnd von beiden Seiten an, allein wie auf einer Schaukel von einer Seite.',
      'Er kämpft in drei Phasen: Erst läutet er Ringwellen in die Grotte. Dann bekommen die Wellen eine Lücke, hallen von der Wand zurück, und Splitter fallen von der Decke. Zuletzt sinkt die Glocke tiefer, schlägt auf jeden Takt, und sein Kopf stößt quer durchs Feld.'
    ]
  },
  {
    v: '0.6.24',
    date: '2026-12-15',
    title: 'Spiegel gegen die Sonne',
    notes: [
      'Der Heliarch lässt sich nicht mehr einfach die Rüssel abschießen. Zwei Sonnenspiegel schweben im Feld: Schießt einen herum, bis er weiß glänzend auf sein Herz zeigt, und lockt dann den Brennstrahl hinein. Der Spiegel wirft das Licht zurück, und sein Sonnenherz liegt offen. Zu zweit hält einer den Spiegel, der andere spielt den Köder. Allein rastet ein ausgerichteter Spiegel kurz ein.',
      'Er kämpft in drei Phasen: Erst trinkt er Licht und brennt. Dann steigen Flammenbögen aus dem Stern. Zuletzt sinkt er tiefer, Eruptionen fegen über das Feld, und nur der Schatten der Felsen rettet euch. Dafür jagt sein Strahl jetzt langsamer, als ihr fliegt.'
    ]
  },
  {
    v: '0.6.23',
    date: '2026-12-15',
    title: 'Brennpunkt am Horizont',
    notes: [
      'Die Linse des Horizontfressers lenkt jeden Schuss an seinem Auge vorbei, doch unter ihm glühen jetzt zwei Brennpunkte am Boden. Wer darin steht und feuert, dessen Schüsse biegt die Linse in einem goldenen Bogen ins Auge. Glühen beide Hälften der Linse zugleich, zerbricht sie, und das Auge liegt offen. Allein glüht eine volle Hälfte lange genug nach, um zum anderen Brennpunkt zu fliegen.',
      'Er kämpft in drei Phasen: Erst Spiralen, gekrümmte Salven und jagende kleine Löcher. Dann rollen Gravitationswellen heran, deren Lücke von Welle zu Welle wandert. Zuletzt sinkt er tiefer, sein schwarzer Horizont wächst, und Gezeitenfäden schießen vom Boden hinauf ins Loch.'
    ]
  },
  {
    v: '0.6.22',
    date: '2026-12-15',
    title: 'Kreuzlicht über dem Wrack',
    notes: [
      'Der Totenadmiral zeigt sein Herz nur noch im Kreuzlicht. Jeder von euch trägt jetzt einen Suchscheinwerfer: Liegt nur ein Kegel auf dem grünen Totenherz, prallt fast alles ab. Kreuzt ihr beide Lichter darauf, sprengt das Licht seine Panzerklappen, und das Herz liegt offen. Allein zündet ihr eine treibende Leuchtboje, die ihr Licht von selbst auf das Herz richtet.',
      'Er kämpft in drei Phasen: Erst Breitseiten und Geschütze. Dann ruft er seine tote Flotte, und Geisterschiffe gleiten feuernd quer durchs Feld. Zuletzt geht er unter: Der Rumpf sinkt, das Licht bricht immer wieder zusammen, und Trümmer regnen herab.'
    ]
  },
  {
    v: '0.6.21',
    date: '2026-12-15',
    title: 'Glühen und Abschrecken',
    notes: [
      'Der Ambossfürst lässt sich nicht mehr einfach in den Dampf locken. Heizt seinen Panzer, bis er weiß glüht, und sprengt genau dann ein Dampfventil an der Wand: Das glühende Eisen springt, und sein Kern liegt offen. Zu zweit schmiedet einer, der andere löscht. Allein glüht er länger nach, und ein Ladeschuss hält die Weißglut lange.',
      'Er kämpft in drei Phasen: Erst die Esse mit Funkenringen und Feuersäulen. Dann reißt er seine Hämmer los, schlägt nach euch und hinterlässt Glutpfützen. Zuletzt gießt er flüssiges Eisen in Rinnen über das Feld, nur eine Bahn bleibt frei.'
    ]
  },
  {
    v: '0.6.20',
    date: '2026-12-15',
    title: 'Kurzschluss im Zwinger',
    notes: [
      'Bastion-7 hängt jetzt an zwei Pylonen, deren Strahlen ihren Schildring speisen. Wer sich in einen Strahl wirft, lässt den Pylon glühen, und nur glühend lässt er sich zerschießen. Fallen beide kurz nacheinander, schmilzt der Kern frei und liegt offen für euer Feuer.',
      'Sie kämpft in drei Phasen: Erst Belagerung mit Salven, dann Sperrfeuer aus Mörsern und einem Laserzaun mit nur einer Lücke. Zuletzt entfesselt sie sich, rückt näher und fegt mit einem Dauerstrahl über das Feld.'
    ]
  },
  {
    v: '0.6.19',
    date: '2026-12-15',
    title: 'Das Auge sucht einen Köder',
    notes: [
      'Der Mutterkern öffnet sein Auge jetzt nur noch, um euch anzustarren. Sein Blick jagt einen Piloten und verbrennt jeden Schuss, der in ihn fliegt. Der Partner muss das Auge von der Seite treffen, solange es den Köder fixiert. Allein versteckt ihr euch hinter einem pochenden Knoten seiner Nährstränge: Der Blick brennt ihn durch, der Kern krampft, und das Auge liegt offen.',
      'Er kämpft in drei Phasen: Erst der einzelne Blick, dann ein Doppelblick, der die Rollen tauscht, und Gelege, die zu Larven schlüpfen. Zuletzt sinkt er tief ins Nest, pendelt weit aus, lässt Sporen regnen und schlägt mit Ranken nach euch.'
    ]
  },
  {
    v: '0.6.18',
    date: '2026-12-15',
    title: 'Zangenhitze',
    notes: [
      'Der Kryokoloss trägt zwei Schmelznähte in seinem Eispanzer. Nur wenn beide zugleich glühen, platzt das Eis und sein Herz liegt offen. Zu zweit hält jeder seine Seite heiß. Allein brennt ein Ladeschuss eine Naht so tief an, dass ihr Zeit für die andere habt.',
      'Er kämpft jetzt in drei Phasen: erst ein Wall aus Eiszapfen und Frostnetzen, dann reißt er sich Eisfäuste aus den Pranken und schmettert sie euch entgegen. Zuletzt rücken Eiswände heran, und sein Frostatem fegt quer über das Feld.'
    ]
  },
  {
    v: '0.6.17',
    date: '2026-12-15',
    title: 'Der Atem der Tiefe',
    notes: [
      'Der Leviathan holt jetzt tief Luft: Ringe saugen sich in beide Kiemen, dann stehen sie für einen Atemzug weit offen. Brecht beide in diesem Moment, jeder Pilot eine, und er erstickt mit weit aufgerissenem Maul. Allein hilft eine Gasblase, die unter der fernen Kieme schwebt: Ihre Feuerwolke reißt sie auf, während ihr die nahe brecht.',
      'Er kämpft in drei Phasen: Erst atmet er nur, dann zieht eine Gewitterwolke auf, deren Blitzvorhang nur eine Lücke lässt, und sein Schwanz peitscht quer durchs Feld. Zuletzt reißt ein Mahlstrom euch und jede Kugel in eine Spirale zu seinem Schlund.'
    ]
  },
  {
    v: '0.6.16',
    date: '2026-12-14',
    title: 'Der Spiegel bekommt Risse',
    notes: [
      'Der Spiegelwächter ist jetzt ganz verspiegelt: Jeder Schuss prallt ab und fliegt euch entgegen. Nur seine zwei Facettenlinsen öffnen sich im Takt, während eine Spiegelplatte unter ihm hin- und hergleitet. Trefft beide Linsen von den Flanken aus fast gleichzeitig, und der Spiegel zerspringt. Allein bleibt eine getroffene Linse kurz angeknackst, bis ihr auch die andere erwischt.',
      'Er kämpft in drei Phasen: Erst Prismenfächer, dann bricht er sein Licht in drei Spektralstrahlen, die von den Wänden zurückprallen. Zuletzt birst die Platte zu kreisenden Scherben, und er springt durch Bildfehler. Nur sein Schatten verrät vorher, wo er landet.'
    ]
  },
  {
    v: '0.6.15',
    date: '2026-12-14',
    title: 'Die Motte meidet den Schatten',
    notes: [
      'Die Glutmotte kämpft jetzt in drei Phasen: Erst segelt sie oben und schluckt jeden Schuss mit ihren leuchtenden Flügeln, dann streut sie glühende Schuppen, die als Glutflecken am Boden brennen, zuletzt stürzt sie sich in den Stern und kehrt brennend zurück, mit einem Feuerkranz, durch dessen Lücke ihr fliegen müsst.',
      'Nur im Schatten erlischt sie und legt ihren Leib frei: Zu zweit stellt sich einer unter sie und hält das Feuer, bis sein Schatten die Flügel löscht, und der andere trifft. Allein folgt sie eurem Licht – lockt sie über einen Schildfels.'
    ]
  },
  {
    v: '0.6.14',
    date: '2026-12-14',
    title: 'Das Netz singt',
    notes: [
      'Der Kristallweber kämpft jetzt in drei Phasen: Erst pendelt er an seinen klingenden Fäden, dann webt er ein Netz vor seinen Leib, an dem jeder Schuss abprallt – bis auf eine Masche, die im Takt unter die leuchtende Zinke wandert. Zuletzt reißt ein Faden, er stürzt sich mitten ins Feld und schreit.',
      'Sein Panzer gibt nur der Stimmgabel nach: Trefft die leuchtende Zinke, links und rechts im Wechsel, und stellt euch dafür auf ihre Seite – zu zweit jeder seine. Wer nur draufhält, kratzt bloß am Kristall.'
    ]
  },
  {
    v: '0.6.13',
    date: '2026-12-14',
    title: 'Der Käfer sieht sein Spiegelbild',
    notes: [
      'Der Skarabäuswächter kämpft jetzt in drei Phasen: Erst jagt euch sein Runenstrahl, dann gräbt er sich ein, ein Lichtriss kriecht euch unter dem Boden nach und er bricht dort hervor, wo ihr eben noch wart. Zuletzt spreizt er die Flügel und fegt mit einem zweiten Strahl übers Feld.',
      'Links und rechts stehen nun Obsidianspiegel. Wer auf ihrer Rune steht, lässt den Spiegel glühen – lockt den Strahl darüber, und er schlägt in die eigene Scheibe zurück: Der Käfer stürzt auf den Rücken. Zu zweit hält einer die Rune, allein ladet ihr sie kurz an und lockt dann selbst.'
    ]
  },
  {
    v: '0.6.12',
    date: '2026-12-14',
    title: 'Die Walze reißt sich los',
    notes: [
      'Die Feuerwalze kämpft jetzt in drei Phasen: Erst walzt sie oben quer und gießt ihre Feuersäule, dann rollt sie tiefer und lässt aus beiden Rädern zugleich Glut regnen, zuletzt reißt sie sich los und walzt quer durchs Feld auf euch zu. Ihre Bahn glüht noch lange nach.',
      'Ihr Panzer bleibt zu, bis ihr sie bremst: Wenn die Bremsklötze aufleuchten, trefft beide – zu zweit jeder einen, allein schnell den einen und dann den anderen. Wer zu früh schießt, verbrennt den Klotz.'
    ]
  },
  {
    v: '0.6.11',
    date: '2026-12-14',
    title: 'Der Wächter frisst sich satt',
    notes: [
      'Der Ereigniswächter kämpft jetzt in drei Phasen: Erst fängt er eure Schüsse und schleudert sie zurück, dann zieht er euch mit seinem Gezeitensog heran und wirft die Beute als Spirale, zuletzt stürzt er tiefer und lässt Glutarme um sich kreisen.',
      'Sein Fangfeld hat zwei Hälften. Füllt beide, bevor er zurückwirft, und es platzt: Allein fliegt ihr von einer Seite zur anderen, zu zweit nimmt jeder eine Hälfte.'
    ]
  },
  {
    v: '0.6.10',
    date: '2026-12-14',
    title: 'Die Abrissbirne der toten Flotte',
    notes: [
      'Der Abschleppkreuzer kämpft jetzt in drei Wellen der Wut: erst wirft er seine Haken, dann hängt er ein Wrack an die Kette und schwingt es in weiten Bögen durch den Friedhof, am Ende stürzt er tiefer und hört nicht mehr auf.',
      'Seine Winde ist gepanzert, bis sie aufspringt: Allein lasst ihr euch packen und schießt die Klaue frei, zu zweit hält einer den Gezogenen fest, bis die Winde glüht.'
    ]
  },
  {
    v: '0.6.9',
    date: '2026-12-14',
    title: 'Die Brut wird wütend',
    notes: [
      'Die Brutmutter kämpft jetzt in drei Phasen. Erst brütet sie, dann spannt sie ihre Brutsäcke an Fangarmen weit auseinander, spinnt klebrige Fäden quer durchs Nest und wirft Gelege nach euch. Zuletzt reißt ihr Panzer, und sie springt auf euer Schiff.',
      'Ihr Maul öffnet sich nur, wenn ihr beide Brutsäcke im Leuchten trefft. Sonst splittert an ihrem Panzer nur Chitin.'
    ]
  },
  {
    v: '0.6.8',
    date: '2026-12-14',
    title: 'Der Rochen ruft den Sturm',
    notes: [
      'Der Leitrochen kämpft jetzt in drei Phasen: Erst gleitet er, dann stößt er im Sturzflug auf euch herab und lässt Blitzsäulen einschlagen, zuletzt tobt ein Gewitter aus Stromringen und Kettenblitzen. Ab der zweiten Phase trägt er eine Doppelladung – erst der zweite Blitz kurz nach dem ersten bricht seine Hülle.'
    ]
  },
  {
    v: '0.6.7',
    date: '2026-12-14',
    title: 'Die Klaue hat eine Schwäche',
    notes: [
      'Packt euch der Haken, leuchtet seine Klaue grün über eurem Schiff auf. Feuert, was ihr habt: Sie reißt unter euren Schüssen sichtbar auf und bricht, bevor die Winde euch an den Rumpf zieht.'
    ]
  },
  {
    v: '0.6.6',
    date: '2026-12-14',
    title: 'Zwei Ketten, kein Entkommen',
    notes: [
      'Der Abschleppkreuzer schleudert seine zwei Ketten jetzt schon, kaum dass ihr ihn angekratzt habt. Wer ihn stellen will, muss fast den ganzen Kampf über zwei Haken zugleich ausweichen.'
    ]
  },
  {
    v: '0.6.5',
    date: '2026-12-14',
    title: 'Säure kennt keine Gnade',
    notes: [
      'Der Säurespeier im Befallenen Kern lässt sich nicht mehr einfach erschießen. Beim Einatmen leuchten zwei Kieferzangen. Erst wenn beide zugleich geknackt sind, reißt sein Maul auf. Zu zweit nimmt sich jeder eine Zange vor.',
      'Angeschlagen häutet er sich, krallt sich an die Wand und zieht einen Säurestrahl quer durch die Halle. Nur eine schmale Lücke darin rettet euch.',
      'Kurz vor dem Ende rast er: Säure regnet im Bogen herab, Pfützen ätzen sich in den Boden, und seine Brut schlüpft aus dem Maul.'
    ]
  },
  {
    v: '0.6.4',
    date: '2026-12-14',
    title: 'Die Krabbe gräbt sich ein',
    notes: [
      'Die Gletscherkrabbe kämpft jetzt mit ihren Scheren: Die eine fegt einen Fächer aus Eissplittern übers Feld, die andere stößt sie mitten auf euch herab. Erst wenn eine Schere bricht, klafft ihr Panzer auf.',
      'Angeschlagen taucht sie ins Eis. Ein Riss jagt euch durch den Boden, bis sie genau unter euch hervorbricht, und am Ende rast sie in blinder Wut quer durch den Schweif. Wo ihre Scheren aufschlagen, wachsen Eissäulen aus dem Boden.',
      'Packt sie einen von euch, beginnt ein Wettlauf: Das Eis um das Schiff wird dicker, und nur ein schneller Treffer des Partners ins offene Herz sprengt den Griff.'
    ]
  },
  {
    v: '0.6.3',
    date: '2026-12-14',
    title: 'Der Zug entgleist',
    notes: [
      'Der Panzerzug schießt jetzt aus jedem Wagen anders: Flammen aus dem Pflug, Mörsergranaten, ein Sperrfeuer und Minen, die übers Deck rutschen.',
      'Seine Kupplungen sind gepanzert. Nur wenn ihr ihn an beiden Bremslichtern staucht, glüht die hinterste auf. Jeder Wagen, der abreißt, stürzt brennend durchs Feld, und der Rest rast wütender weiter.',
      'Zuletzt bleibt die Lok allein. Sie richtet den Pflug auf euch und rammt senkrecht durch die Station.'
    ]
  },
  {
    v: '0.6.2',
    date: '2026-12-14',
    title: 'Die Winde hungert',
    notes: [
      'Der Abschleppkreuzer wirft seinen Haken jetzt viel öfter, zielt dorthin, wohin ihr ausweicht, und lenkt ihn im Flug nach. Angeschlagen schleudert er zwei Ketten zugleich.',
      'Wen die Klaue einmal gepackt hat, den lässt sie kaum los. Zu zweit müsst ihr länger dagegenhalten, während die Winde euch beide unaufhaltsam heranzieht.'
    ]
  },
  {
    v: '0.6.1',
    date: '2026-12-13',
    title: 'Bevor der Schwarm erwacht',
    notes: [
      'Ein Ladebildschirm hält die Staffel in Bereitschaft, bis jede Kreatur gezüchtet und jede Höhle geformt ist. Danach laufen Intro, Titel und Einflug ohne Ruckeln.',
      'Während der Balken wächst, gibt die Flottenleitung Tipps für den Einsatz, und die Höhlen des nächsten Sektors stehen schon bereit, während ihr noch beim Händler seid.'
    ]
  },
  {
    v: '0.6.0',
    date: '2026-12-13',
    title: 'Meilenstein: Die Finsternis hat Gesichter',
    notes: [
      'Kein Sektor ist mehr, was er war: Jede der zwölf Welten hat ihre eigenen Bewohner bekommen, vom Brutnest über die Wiedergänger der toten Flotte bis zu den Blinden Schreiern der Echogrotte.',
      'Boden, Wände und Hindernisse erzählen jetzt vom Grauen, das dort haust, jeder Abschuss endet auf seine eigene Art, und viele Sektoren haben neue, unheimliche Musik.',
      'Die Staffel fliegt in eine Galaxis, die zurückstarrt.'
    ]
  },
  {
    v: '0.5.40',
    date: '2026-12-13',
    title: 'Was im Dunkeln klickt',
    notes: [
      'In der Echogrotte tropft Wasser und hallt von den Wänden zurück. Etwas tastet das Dunkel mit schnellen Klicks ab, immer dichter, und das Echo kommt zurück.',
      'Aus der Tiefe knurrt und atmet ein Schlund, fern heulen Stimmen ohne Worte, und über allem trägt eine hohle Melodie durch die Höhle.'
    ]
  },
  {
    v: '0.5.39',
    date: '2026-12-13',
    title: 'Die Gemeinde der Geblendeten',
    notes: [
      'In der Sonnenkorona beten sie den Sonnentrinker an: Wesen aus ausgebleichtem Knochen und Blattgold, die zu lange ins Licht gestarrt haben. Aus ihren ausgebrannten Augen laufen Tränen aus Gold, und wer fällt, verglüht zu Asche.',
      'Schwarze Saugadern zapfen den Stern an, Sonnenflecken werden zu Schlünden mit bleichen Zähnen, und an der Kathedralenmauer glühen Spitzbogenfenster. In den Schildfelsen stecken die Gebeine derer, die vor uns Schatten gesucht haben.',
      'Die Glutmotte breitet goldene Flügel mit starrenden Augen aus, und der Heliarch weint flüssiges Gold. Dazu erklingt eine Sonnenmesse aus Orgel, Chor und Totenglocke.'
    ]
  },
  {
    v: '0.5.38',
    date: '2026-12-13',
    title: 'Die Grotte hat Zähne',
    notes: [
      'In der Echogrotte öffnen sich Schlünde im Gestein, Kränze aus Glaszähnen um eine glühende Kehle. Vom Rand ragen Fangzähne herein, und der Fels trägt Narben vergangener Schreie.',
      'Die Bewohner sind blind: bleiche Leiber ohne Augen, fast nur Maul, aus der Haut brechen Amethystnadeln. Ihre Kehlen glühen im Takt, und wer getroffen wird, stirbt mit einem letzten Schrei.',
      'Der Kristallweber krabbelt jetzt auf borstigen Beinen heran und schnappt mit gezahnten Klauen, und auch der Glockenwurm hat seine Augen verloren.'
    ]
  },
  {
    v: '0.5.37',
    date: '2026-12-13',
    title: 'Das Ritual der Gebundenen',
    notes: [
      'Tief in der Vorläufergruft dröhnen Steingongs, eine Totenglocke ruft, und aus den Wänden flüstern die Gebundenen.',
      'Eine Knochenrassel schlägt den alten Rhythmus, bis die Klage der Toten zum Schlachtgesang wird.'
    ]
  },
  {
    v: '0.5.36',
    date: '2026-12-13',
    title: 'Das Uhrwerk hinter der Maske',
    notes: [
      'Die Trugbild-Bastion singt jetzt mit einem Chor aus kalten Maschinenstimmen, die mitten im Ton hängenbleiben und stottern. Darunter tickt ein Uhrwerk, und der Beat zerreißt in Bildfehlern.',
      'Für einen Moment klingt sie fast schön, dann fällt die Maske wieder.'
    ]
  },
  {
    v: '0.5.35',
    date: '2026-12-13',
    title: 'Die Gebundenen erwachen',
    notes: [
      'In der Vorläufergruft stehen die Toten wieder auf: Leiber aus rissigem Obsidian, umwickelt mit vergilbten Grabbinden, die Augen schmale glimmende Schlitze. Wer fällt, zerbröselt zu Staub, und seine Seele steigt auf.',
      'Durch den Boden ziehen Sprünge voller Runenlicht, in offenen Gräbern liegen Gebundene, in der Wand starren sie aus ihren Nischen.',
      'Der Skarabäuswächter trägt einen fauligen Totenschädel auf dem Rücken, und auch der Obsidiankoloss hat sich in Grabbinden gehüllt.'
    ]
  },
  {
    v: '0.5.34',
    date: '2026-12-13',
    title: 'Die Gesichtslosen',
    notes: [
      'In der Trugbild-Bastion tragen die Gegner jetzt gestohlene Gesichter: blasse Masken mit bösem Blick, aus denen das Bild in Zeilen reißt. Getroffen zerfallen sie in Licht und Porzellansplitter.',
      'Aus Boden, Wänden und Holotafeln starren Gesichter herüber, der Spiegelwächter hat Beine, Hörner und einen Kranz aus Scherben bekommen. Was echt ist, wirft weiterhin einen Schatten.'
    ]
  },
  {
    v: '0.5.33',
    date: '2026-12-13',
    title: 'Der Kern atmet',
    notes: [
      'Der Befallene Kern ist fast ganz zugewuchert: verquollene, violette Haut mit Pusteln, Eitertaschen und Augen, die zurückstarren. Fangarme mit Saugnäpfen tasten vom Rand herein.',
      'Der Säurespeier hockt jetzt auf Spinnenbeinen, späht mit fünf gelben Augen und reißt ein Maul voller Nadelzähne auf.',
      'Unter allem schlägt ein nasses Herz, die Station atmet, und eine lauernde Melodie kriecht durch die Gänge.'
    ]
  },
  {
    v: '0.5.32',
    date: '2026-12-13',
    title: 'Klagelied der Wracks',
    notes: [
      'Über dem Totenmarsch des Schiffsfriedhofs singt jetzt eine hohle, klagende Melodie durch das ganze Stück. Die Ketten treten dafür ein Stück zurück ins Dunkel.'
    ]
  },
  {
    v: '0.5.31',
    date: '2026-12-13',
    title: 'Stahl unter Last',
    notes: [
      'Station Kerberos klingt jetzt wie ein Zwinger aus Stahl: Ketten rasseln über das Deck, der Rumpf ächzt und knarzt unter der Last, und eine Presse stampft im Takt, dass der Dampf zischt.',
      'Mitten im Flug heult das Alarmhorn auf, als hätte jemand die Meute losgelassen.'
    ]
  },
  {
    v: '0.5.30',
    date: '2026-12-13',
    title: 'Ketten im Dunkeln',
    notes: [
      'Der Schiffsfriedhof hat eine neue Musik: Schwere Schläge hallen durch riesige Rümpfe wie ein Totenmarsch, Ketten schleifen über Stahl und stürzen in die Tiefe, und überall ächzt und knarzt das Metall.',
      'Irgendwo zwischen den Wracks sendet ein Peilsender noch immer seinen Notruf. Niemand antwortet.'
    ]
  },
  {
    v: '0.5.29',
    date: '2026-12-13',
    title: 'Die Meute der Bastion',
    notes: [
      'Station Kerberos ist dunkel geworden: Nur rote Notlichter brennen noch, Brandflecken und tiefe Krallenspuren ziehen sich über den Rumpf, und vom Rand greifen Stahlklauen nach euch.',
      'Was euch hier jagt, gehört zur Meute der Bastion: Kettenhunde aus schwarzem Geschützmetall mit Klingen, Sägezähnen und je drei roten Augen. Wer fällt, stirbt im Kurzschluss, und die Augen erlöschen.',
      'Auch der Panzerzug trägt jetzt ihr Gesicht, mit gezahntem Rammpflug, und im Ereignis fliegt euch nur noch Stahlschrott um die Ohren.'
    ]
  },
  {
    v: '0.5.28',
    date: '2026-12-13',
    title: 'Die Flotte erwacht',
    notes: [
      'Im Schiffsfriedhof springen die toten Maschinen wieder an: zerfressen von Rost, voller Brandlöcher, hinter gesprungenen Scheiben sitzt noch der Pilot. Ihre letzten Lichter flackern, wenn sie auf euch zukommen.',
      'Durch die Löcher im Rumpf blickt ihr auf das Gerippe eines noch größeren Wracks, zwischen den Trümmern treiben verlorene Raumfahrer, und in den Kälteschlafkapseln schläft niemand mehr.',
      'Auch der Totenadmiral und sein Abschleppkreuzer tragen jetzt die Spuren der Jahre im Dunkeln.'
    ]
  },
  {
    v: '0.5.27',
    date: '2026-12-13',
    title: 'Das Loch atmet ein',
    notes: [
      'In der Singularität hört ihr jetzt, wie das Loch saugt: Ein tiefes Dröhnen schwillt an, rutscht nach unten und reißt plötzlich ab, als hätte die Dunkelheit es verschluckt.',
      'Darunter schlägt ein rauer Herzschlag, der immer wieder stolpert, wo sich die Zeit dehnt. Rauschen stürzt nach innen, und ein ferner, hoher Ton sinkt langsam ins Nichts.'
    ]
  },
  {
    v: '0.5.26',
    date: '2026-12-13',
    title: 'Am Rand des Lochs',
    notes: [
      'Die Singularität ist dunkel geworden: Sterne sind zu Fäden zerrissen, die zum Loch hinaufzeigen, kleine Schlünde öffnen sich im Boden, und vom Rand tasten Fangarme mit glühenden Klauen nach euch. Aus der Wand starren Schlitzaugen.',
      'Was euch hier angreift, ist schon halb verschlungen: schwarzes Chitin, Augen wie die des Horizontfressers, Fäden, an denen das Loch zerrt. Wer fällt, stürzt in sich zusammen und wird nach oben gerissen.',
      'Der Ereigniswächter trägt jetzt Platten aus schwarzem Glas mit glühenden Fugen und beobachtet euch aus einem halb geschlossenen Auge. Auch der Horizontfresser ist tiefer in die Dunkelheit gesunken.'
    ]
  },
  {
    v: '0.5.25',
    date: '2026-12-13',
    title: 'Schwarzes Eis',
    notes: [
      'Der Frostschweif ist kein stilles Eis mehr: Unter euch klaffen Gletscherspalten ohne Boden, aus denen kaltes Licht steigt, und tief im Eis liegen Wesen, die hier erfroren sind. Ihre blassen Augen sehen euch nach.',
      'Was euch jetzt entgegenfliegt, ist auch erfroren und fliegt trotzdem: schwarzblaues Fleisch, aus dem Eisnadeln wachsen, milchig tote Augen und ein Atem aus Reif. Wer fällt, zerspringt in Splitter und Reifstaub.',
      'Selbst die Gletscherkrabbe trägt jetzt einen Panzer aus Schwarzeis, und in ihrem Rücken steckt einer der Erfrorenen, den Arm nach euch ausgestreckt.'
    ]
  },
  {
    v: '0.5.24',
    date: '2026-12-13',
    title: 'Der Kern starrt zurück',
    notes: [
      'Im Kern wuchert jetzt alles: Rostbrocken der Station, von violettem Fleisch verschluckt, pochen und tropfen, und aus den größten starrt ein gelbes Auge, das jedem Schiff nachblickt.',
      'Schranken aus gedrehten Muskelsträngen spannen sich über den Gang, besetzt mit Pusteln, Rostklammern und Schleim. Nur die Nervenkerne darin glühen noch, eingebettet in ein fleischiges Lid.'
    ]
  },
  {
    v: '0.5.23',
    date: '2026-12-13',
    title: 'Hämmer in der Esse',
    notes: [
      'In der Glutschmiede wird jetzt geschmiedet: Der Blasebalg atmet, schwere Hämmer fallen im stolpernden Takt, und verzerrte Riffs walzen über den Doppelschlag der Trommeln.',
      'Wenn der Chor aus der Esse einsetzt, knurrt darunter das Eisen.'
    ]
  },
  {
    v: '0.5.22',
    date: '2026-12-13',
    title: 'Die Schmiede erwacht',
    notes: [
      'Die Glutschmiede ist erwacht: Obsidian, aus dessen Fugen die Glut sickert, Ströme flüssigen Eisens und Dornenfelder, über denen Asche regnet. Am Rand ragen geschmiedete Hörner ins Bild, Schranken aus glühenden Ketten versperren den Weg.',
      'Die Brut des Ambossfürsten trägt jetzt Hörner, Glutaugen und Mäuler voller Schmiedeglut, und wer fällt, birst in einem Regen aus Schlacke und Funken. Selbst die Feuerwalze rollt mit glühenden Hörnern heran.'
    ]
  },
  {
    v: '0.5.21',
    date: '2026-12-13',
    title: 'Im Kern lebt alles',
    notes: [
      'Im Befallenen Kern hat die Seuche auch die Wächter verschlungen: Wirte kriechen als vollgesogene Zecken über den Boden und saugen Wracks mit pulsierenden Rüsseln aus, aus aufgeplatzten Hüllen starrt ein krankes Auge.',
      'Fleischwurzeln überwuchern die Türme, Blutegel lauern auf euer Schiff, und Nervenbahnen tragen Reizfunken vom Ganglion zu seinen bleichen Fresszellen.'
    ]
  },
  {
    v: '0.5.20',
    date: '2026-12-13',
    title: 'Zähne im Sturm',
    notes: [
      'Kaum ist der Leitrochen versunken, schließt sich das Riff: Zähne aus schwarzem Gestein ragen abwechselnd von beiden Seiten in den Schlund, mitten hinein in die Sturmfront.',
      'Danach wird es nur enger. Durch den Wolkenschlund geht es weiter in ein Nadelriff, und erst wer dort heil herauskommt, hört den Leviathan rufen.'
    ]
  },
  {
    v: '0.5.19',
    date: '2026-12-13',
    title: 'Klebrige Tinte',
    notes: [
      'Die Tinte der Vampirkalmare ist zäh geworden. Wer durch eine Wolke fliegt, kriecht nur noch halb so schnell und schleppt die Schwärze noch einen Moment mit sich, während der Kalmar schon nachzielt.',
      'Ein violett schimmernder Saum verrät die Wolken jetzt auch im tiefsten Dunkel.'
    ]
  },
  {
    v: '0.5.18',
    date: '2026-12-13',
    title: 'Der Leviathan im Dunkel',
    notes: [
      'Der Leviathan trägt jetzt die Haut des Abgrunds: fast schwarz, gesäumt von Reihen kalter Leuchtpunkte.',
      'An seinen Schläfen sitzen Wabenorgane, die langsam atmen und grell aufglühen, sobald er seine Blitze lädt. Wer das sieht, hat einen Herzschlag Zeit.'
    ]
  },
  {
    v: '0.5.17',
    date: '2026-12-13',
    title: 'Fetzen aus Gallerte',
    notes: ['Platzt im Tiefenschlund etwas in Feuer, regnet es keine Fleischbrocken mehr, sondern dunkle Gallertfetzen, in denen hier und da ein letzter Leuchtpunkt verglimmt.']
  },
  {
    v: '0.5.16',
    date: '2026-12-13',
    title: 'Wo kein Licht hinreicht',
    notes: [
      'Der Tiefenschlund ist finster geworden. Unter euch klaffen lichtlose Schlünde, und was dort lebt, verrät sich nur durch Reihen kalter Leuchtpunkte.',
      'Quallen ziehen Fäden mit glimmenden Ködern hinter sich her, an den Rändern tasten Peitschenfäden voller Nadelzähne nach euch.',
      'Die treibenden Felsen tragen glimmende Wabenorgane, und Riegel aus Nadelzähnen versperren den Weg.'
    ]
  },
  {
    v: '0.5.15',
    date: '2026-12-13',
    title: 'Was im Schlund lauert',
    notes: [
      'Die Wesen des Tiefenschlunds haben ihre wahre Gestalt gezeigt: schwarze Haut, Reihen kalter Leuchtpunkte, Nadelzähne und blasse Perlaugen. Aalwürmer locken mit einem Köder vor dem Maul, Vampirkalmare spreizen ihre dornigen Arme.',
      'In den Laichballen zucken Embryonen mit leuchtenden Augen, unter den Gasblasen wehen Nesselfäden.',
      'Wer getroffen wird, zerfließt in einer dunklen Tintenwolke, in der die letzten Lichter verlöschen.'
    ]
  },
  {
    v: '0.5.14',
    date: '2026-12-13',
    title: 'Der Leitrochen erwacht',
    notes: [
      'Aus dem Abgrund steigt ein Zitterrochen mit Nadelzähnen, Perlaugen und gekrümmten Hörnern, zwischen denen Funken springen. Seine Elektroorgane glühen auf, während er Ladung sammelt.',
      'Eine knisternde Hülle schützt ihn, bis er sich entlädt. Zu zweit tastet er voll geladen nach dem Energieband zwischen euren Schiffen, und nur der Blitz ins Band reißt ihn auf.',
      'Allein bist du selbst der Blitzableiter: Lock ihn dicht unter seine Schwingen, warte, bis das Fadenkreuz erstarrt, und weich aus.'
    ]
  },
  {
    v: '0.5.13',
    date: '2026-12-13',
    title: 'Die Wächter rüsten auf',
    notes: [
      'Bastion-7 krallt sich mit vier Klammerbeinen an die Station, ihre Lüftungsgitter glühen rot, und um die Linse dreht sich eine Blende aus Stahllamellen.',
      'Der Kryokoloss trägt einen Kamm aus Eisnadeln und Hauer aus Kristall, alte Runen leuchten kalt unter seinem Panzer, und aus seinem Sehschlitz sinkt Frostatem.',
      'Am Totenadmiral hängen zerfetzte Segel und Kabel, die Funken sprühen, in seinen Wunden schwelt Feuer. Der Ambossfürst schwingt glühende Hörner, aus seinen Schloten lodert es, und aus seinem Glutmaul tropft flüssiges Eisen.'
    ]
  },
  {
    v: '0.5.12',
    date: '2026-12-13',
    title: 'Aus der Tiefe starrt es zurück',
    notes: [
      'Der Leviathan steigt als uraltes Raubtier aus dem Schlund: Stachelkamm, vernarbte Schuppen, Seepocken, Fangzähne über dem Maul, gelbe Schlitzaugen, die euch folgen, und vor seinem Rachen pendelt ein Leuchtköder.',
      'Den Glockenwurm überwuchern Kristalle, er hängt an einer Kette aus der Grottendecke, Splitter kreisen um ihn, und im dunklen Mund der Glocke lauern Augen.',
      'Das Schwarmherz hat euch längst gesehen: Augen der Brut öffnen sich in Reaktor und Herz, Adern pumpen, Knochendornen brechen durchs Fleisch, Larven winden sich unter der Haut, und aus jeder Wunde tropft es.'
    ]
  },
  {
    v: '0.5.11',
    date: '2026-12-13',
    title: 'Sie zeigen ihre Fratzen',
    notes: [
      'Der Horizontfresser reißt einen Schlund voller Fangzähne auf, Dutzende Augen auf seinem Panzer folgen euch, Tentakel peitschen durch eine glühende Akkretionsscheibe.',
      'Auf den Türmen des Heliarchen lodern Flammen, aus seinen Augenfenstern starrt Glut, und von ihm tropft geschmolzene Sonne. Der Obsidiankoloss trägt eine Splitterkrone, Scherben kreisen um ihn, und Ketten aus Runenlicht halten seine Fäuste.',
      'Um den Vielgesichtigen schweben klagende Masken, und sein Bild zerreißt immer wieder in Bildfehlern. Welcher von ihnen echt ist, verrät euch das trotzdem nicht.'
    ]
  },
  {
    v: '0.5.10',
    date: '2026-12-13',
    title: 'Das Nest eitert',
    notes: [
      'Was euch im Brutnest und im Befallenen Kern entgegenkriecht, ist krank geworden: fleckige Haut, schwarze Adern, gelbe Pusteln, Eiter, in dem sich Larven winden.',
      'Würmer reißen ihre Zahnmäuler auf, Spucker sabbern, Ranken wachsen dornig mit eitriger Knolle, und von allem tropft Schleim. Selbst die Gewebeknoten im Weg sind zu wuchernden Geschwülsten angeschwollen.'
    ]
  },
  {
    v: '0.5.9',
    date: '2026-12-13',
    title: 'Die Bremsen kreischen',
    notes: [
      'Trefft ihr die glühenden Bremsklötze der Feuerwalze im richtigen Moment, zucken sie auf, blitzen weiß und spucken Funken, begleitet von hartem Metallklang.',
      'Ist eine Seite gepackt, rastet sie kreischend ein und glüht weiß, bis der Takt vorbei ist. Ein Schuss, der kurz vor dem Erlöschen losflog, zählt noch.'
    ]
  },
  {
    v: '0.5.8',
    date: '2026-12-13',
    title: 'Der Kern verrottet',
    notes: [
      'Der Mutterkern ist kein glatter Ball mehr: ein unförmiger, pochender Klumpen voller Blutergüsse, Adern und Eiterpusteln, gekrönt von Chitinstacheln.',
      'Unter seiner Haut winden sich Larven, Schleim tropft von ihm herab, Ranken tasten nach euch.',
      'Öffnet er sich, starrt euch ein blutunterlaufenes Auge durch zähe Schleimfäden an. Trefft es, und Eiter und Larven spritzen heraus.'
    ]
  },
  {
    v: '0.5.7',
    date: '2026-12-13',
    title: 'Nur der Takt öffnet sie',
    notes: [
      'Die Brutmutter öffnet sich nie mehr von selbst. Nur wer ihre Brutsäcke im richtigen Moment trifft, reißt sie auf.',
      'Jeder Treffer im Leuchten zuckt und platscht, Larven spritzen heraus, eine erledigte Seite glüht weiß.',
      'Die Säcke selbst sind widerlicher geworden: Adern, trüber Eiter, Larven darin, und es tropft.'
    ]
  },
  {
    v: '0.5.6',
    date: '2026-12-12',
    title: 'Das Logbuch neu geschrieben',
    notes: ['Die Versionshistorie liest sich jetzt wie ein Logbuch der Flotte: jede Version mit eigener Überschrift und wenigen klaren Worten.']
  },
  {
    v: '0.5.5',
    date: '2026-12-12',
    title: 'Das Nest erwacht',
    notes: [
      'Dreimal schlägt jetzt das Herz des Brutnests, jedes Mal tiefer und schneller.',
      'Eine pochende rote Linie verrät, wie weit die Wände gleich zudrücken. Ein Weg bleibt immer offen.'
    ]
  },
  {
    v: '0.5.4',
    date: '2026-12-12',
    title: 'Lebende Säcke',
    notes: [
      'Die Brutsäcke der Brutmutter sind größer und glühen deutlich auf, wenn sie verwundbar sind.',
      'Wer einen dunklen Sack trifft, sieht ihn verkrusten und hört ihn sterbend brummen.'
    ]
  },
  {
    v: '0.5.3',
    date: '2026-12-12',
    title: 'Kein leichter Weg',
    notes: [
      'Wer allein gegen die Brutmutter fliegt, kommt nur im Takt der Brutsäcke wirklich durch ihren Panzer.'
    ]
  },
  {
    v: '0.5.2',
    date: '2026-12-12',
    title: 'Die Brutmutter erhebt sich',
    notes: [
      'Sie ist zäher geworden. Nur wer ihre leuchtenden Brutsäcke im Takt trifft, reißt sie auf.',
      'Schwarmnadeln suchen bei ihr und der Feuerwalze die Schwachstellen statt des Panzers.'
    ]
  },
  {
    v: '0.5.1',
    date: '2026-12-12',
    title: 'Flagge zeigen',
    notes: [
      'Biostorm trägt sein Abzeichen jetzt auch im Browser-Tab und auf dem Windows-Desktop.'
    ]
  },
  {
    v: '0.5.0',
    date: '2026-12-12',
    title: 'Meilenstein: Bereit zum Ausrücken',
    notes: [
      'Resonanz als dritter Knopf, Koop-Training, analoger Stick, Bossjagd mit sechs zufälligen Bossen und Biostorm auf dem Handy: Die Staffel ist vollständig ausgerüstet.'
    ]
  },
  {
    v: '0.4.56',
    date: '2026-12-12',
    title: 'Fester Griff',
    notes: [
      'Am Handy sitzt der Steuerstick weiter innen, der Daumen findet ihn leichter.'
    ]
  },
  {
    v: '0.4.55',
    date: '2026-12-12',
    title: 'Kampf in der Hosentasche',
    notes: [
      'Biostorm läuft auf Smartphone und Tablet: quer gehalten, mit Daumen-Stick, Bombe und Resonanz auf eigenen Knöpfen.',
      'Treffer lassen das Handy vibrieren. Von der Webseite aus lässt sich das Spiel als App ablegen und offline fliegen.'
    ]
  },
  {
    v: '0.4.54',
    date: '2026-12-12',
    title: 'Hinter den Kulissen: Testgelände',
    notes: [
      'Ein geheimes Testgelände für Entwickler. Wer schummelt, landet in keiner Bestenliste.'
    ]
  },
  {
    v: '0.4.53',
    date: '2026-12-11',
    title: 'Sechs Köpfe der Hydra',
    notes: [
      'Die Bossjagd führt jetzt durch sechs zufällige Bosse statt alle zwölf. Jede Jagd nimmt einen anderen Weg zum Kern.'
    ]
  },
  {
    v: '0.4.52',
    date: '2026-12-11',
    title: 'Neue Befehle',
    notes: [
      'Die Bossjagd bekommt eigene Aufträge, darunter einen Boss ohne einen einzigen Treffer.',
      'Im normalen Lauf verlangt das Kommando mehr: Elite-Jagd, schnelle Bosskämpfe, Resonanz im Gleichklang.'
    ]
  },
  {
    v: '0.4.51',
    date: '2026-12-11',
    title: 'Feingefühl',
    notes: [
      'Der Gamepad-Stick steuert jetzt analog: leicht gekippt schleichen, voll gekippt rasen.',
      'Eine Totzone bändigt ausgeleierte Sticks.'
    ]
  },
  {
    v: '0.4.50',
    date: '2026-12-11',
    title: 'Ruhige Hand',
    notes: [
      'Die Mausempfindlichkeit lässt sich in fünf Stufen einstellen.'
    ]
  },
  {
    v: '0.4.49',
    date: '2026-12-11',
    title: 'Eigene Übungsstrecke',
    notes: [
      'Das Koop-Training hat seinen eigenen Platz unter Extras. Die Flugschule ist wieder kurz und knackig.'
    ]
  },
  {
    v: '0.4.48',
    date: '2026-12-11',
    title: 'Gemeinsam lernen',
    notes: [
      'Vier neue Koop-Übungen: Doppeltreffer, Halten und holen, Köder und Schütze, Band als Anker.',
      'Jede Übung verrät, wo im Einsatz das Muster wiederkommt. Allein gibt es einen Ersatz.'
    ]
  },
  {
    v: '0.4.47',
    date: '2026-12-11',
    title: 'Resonanz',
    notes: [
      'Ein dritter Knopf: Abschüsse laden die Resonanz, voll entfesselt sie vier Sekunden Überladung mit rasendem Feuer.',
      'Zünden beide Piloten fast zugleich, wird das Energieband zur Klinge, die Gegner zerschneidet und Kugeln löscht.',
      'Neue Abzeichen und die Lackierung Resonanz warten auf alle, die im Gleichklang fliegen.'
    ]
  },
  {
    v: '0.4.46',
    date: '2026-12-11',
    title: 'Hinter den Kulissen: Ordnung im Logbuch',
    notes: [
      'Die Bordbücher wurden auf zwölf Sektoren nachgeführt. Im Spiel ändert sich nichts.'
    ]
  },
  {
    v: '0.4.45',
    date: '2026-12-11',
    title: 'Die Echogrotte singt',
    notes: [
      'Ein hohler Kristall-Asteroid, in dem alles klingt. Eure Schüsse prallen am Kristall ab und treffen über Bande härter.',
      'Wenn die Musik verstummt, zeigen nur noch eure Sonarringe die Grotte.',
      'In der Tiefe wartet der Glockenwurm, „Der singende Abgrund".'
    ]
  },
  {
    v: '0.4.44',
    date: '2026-12-11',
    title: 'Die Sonnenkorona brennt',
    notes: [
      'Flug dicht über einem sterbenden Stern. Rollt die Eruption heran, schützt nur der Schatten der Schildfelsen.',
      'Der Heliarch, „Der Sonnentrinker", saugt den Stern aus. Kappt seine Rüssel, und er erstickt.',
      'Zu zweit tragt ihr einen Sonnenschirm aus Hitzeschild-Platten durch den Sturm.'
    ]
  },
  {
    v: '0.4.43',
    date: '2026-12-11',
    title: 'Die Vorläufergruft öffnet sich',
    notes: [
      'Eine uralte Gruft unter einem toten Mond. Runen öffnen die Tore, Wächterstatuen sehen alles.',
      'Der Obsidiankoloss fällt nur, wenn ihr seine Runensteine in der richtigen Folge trefft.'
    ]
  },
  {
    v: '0.4.42',
    date: '2026-12-11',
    title: 'Die Trugbild-Bastion',
    notes: [
      'Eine vom Schwarm übernommene Maschinenfestung voller Illusionen. Ihr Gesetz: Nur Echtes wirft einen Schatten.',
      'Der Vielgesichtige, „Das Echo der Maschine", teilt sich in drei Körper. Kreuzt eure Peilstrahlen auf dem echten.'
    ]
  },
  {
    v: '0.4.41',
    date: '2026-12-11',
    title: 'Neue Sterne am Horizont',
    notes: [
      'Die Sternenkarte weitet sich für zehn Orte. Vier unbekannte Sektoren warten noch im Dunkeln.'
    ]
  },
  {
    v: '0.4.40',
    date: '2026-12-10',
    title: 'Eigentum der Flotte',
    notes: [
      'Biostorm steht jetzt unter „Alle Rechte vorbehalten".'
    ]
  },
  {
    v: '0.4.39',
    date: '2026-12-10',
    title: 'Der Hangar',
    notes: [
      'Jeder Pilot hat seine eigene Bühne mit großem Schiff, Formen und Farbfeldern.',
      'Sechs neue Schiffsformen, rein optisch, verdient über Abzeichen: Sichel, Rochen, Amboss, Horizontsegler, Wrackläufer und Sporenjäger.'
    ]
  },
  {
    v: '0.4.38',
    date: '2026-12-10',
    title: 'Auftritt der Wächter',
    notes: [
      'Mini-Bosse landen mit Druckwelle, tragen ihren Namen ins Bild und zerbrechen beim Abschuss in einem eigenen Todeskampf.'
    ]
  },
  {
    v: '0.4.37',
    date: '2026-12-10',
    title: 'Größer, wilder, hungriger',
    notes: [
      'Die Mini-Bosse sind gewachsen: Chitinbeine, Stachelschwänze, Hörner, Klingen und Geschützkuppeln.'
    ]
  },
  {
    v: '0.4.36',
    date: '2026-12-10',
    title: 'Die Ankunft der Giganten',
    notes: [
      'Vor jedem Boss wird es dunkel, und sein Schatten zieht über euch hinweg. Dann landet er, erwacht und nennt seinen Namen.',
      'Jeder Boss stirbt auf seine Art: Er zerspringt, versinkt, schmilzt oder fällt in sich zusammen, in Zeitlupe und mit grellem Schlussknall.'
    ]
  },
  {
    v: '0.4.35',
    date: '2026-12-10',
    title: 'Im richtigen Moment',
    notes: [
      'Die Schwächen der Mini-Bosse leuchten nur kurz im Takt. Wer zu früh schießt, versiegelt sie.'
    ]
  },
  {
    v: '0.4.34',
    date: '2026-12-10',
    title: 'Das Herz ruft',
    notes: [
      'Vor dem Finale: Stille, ein rasender Herzschlag, Adern kriechen ins Bild, dann brüllt das Schwarmherz.',
      'Eigene Finale-Musik in drei Teilen, die mit jeder Phase härter wird, und ein langer, krampfender Todeskampf.'
    ]
  },
  {
    v: '0.4.33',
    date: '2026-12-10',
    title: 'Nur gemeinsam',
    notes: [
      'Zu zweit sind die Mini-Bosse weit zäher. Nur ihr Koop-Zug bringt sie wirklich zu Fall.'
    ]
  },
  {
    v: '0.4.32',
    date: '2026-12-10',
    title: 'Klare Bahn',
    notes: [
      'In Strömungsritt und Glutlauf zeigen Zielmarken früh, wo der Ring wartet. Die Blitze kündigen sich länger an.'
    ]
  },
  {
    v: '0.4.31',
    date: '2026-12-10',
    title: 'Die Kurve des Todes',
    notes: [
      'Der Horizontfresser zielt jetzt mit gekrümmten Salven. Eine leuchtende Punktkette zeigt die Bahn vorher an.'
    ]
  },
  {
    v: '0.4.30',
    date: '2026-12-10',
    title: 'Atempause',
    notes: [
      'Der Nervensturm im Kern zieht langsamer über das Feld. Die Lücke bleibt länger erreichbar.'
    ]
  },
  {
    v: '0.4.29',
    date: '2026-12-10',
    title: 'Der Drall',
    notes: [
      'Der Horizontfresser verschluckte seine eigenen Kugeln. Jetzt schleudert der Drall sie auf gekrümmten Bahnen zu euch.'
    ]
  },
  {
    v: '0.4.28',
    date: '2026-12-10',
    title: 'Stabile Verbindung',
    notes: [
      'Online fließen weniger Daten, und ein stiller Verbindungsabbruch wird schnell bemerkt. Der Mitflieger kehrt sofort zurück.'
    ]
  },
  {
    v: '0.4.27',
    date: '2026-12-10',
    title: 'Der falsche Gegner',
    notes: [
      'Ein Continue im Bosskampf rief versehentlich das Schwarmherz herbei. Jetzt kehrt der richtige Boss zurück.'
    ]
  },
  {
    v: '0.4.26',
    date: '2026-12-10',
    title: 'Stille zwischen den Sternen',
    notes: [
      'Die Story lässt sich Zeit: schwarze, stille Pausen zwischen den Abschnitten, damit die Musik nachklingen kann.'
    ]
  },
  {
    v: '0.4.25',
    date: '2026-12-10',
    title: 'Im Takt der Bilder',
    notes: [
      'Die Vorspann-Musik ist bedrohlicher und führt mit einem treibenden Anlauf direkt in den ersten Sektor.',
      'Nach dem Abspann wartet noch eine letzte Szene.'
    ]
  },
  {
    v: '0.4.24',
    date: '2026-12-10',
    title: 'Wolf und Rabe',
    notes: [
      'Vor dem ersten Lauf erzählt ein Vorspann, wie das Kerberos-System verstummte und zwei Abfangjäger aufbrachen.',
      'Nach dem Sieg folgt ein Epilog vom Ende des Schwarms und dem Heimflug. Beides auch unter Extras.'
    ]
  },
  {
    v: '0.4.23',
    date: '2026-12-10',
    title: 'Das Banner in der Mitte',
    notes: [
      'Im Fenstermodus steht das Logo mittig über dem Spielfeld.'
    ]
  },
  {
    v: '0.4.22',
    date: '2026-12-10',
    title: 'Der Schild knackt',
    notes: [
      'Treffer am Schild klingen härter. Wird der Schild knapp, pocht ein leiser Warnpuls.'
    ]
  },
  {
    v: '0.4.21',
    date: '2026-12-10',
    title: 'Jeder Treffer zählt',
    notes: [
      'Treffer spürt man: Das Schiff blinkt, der Schild platzt in Funken, der Rand glüht rot.',
      'Gamepads rumpeln bei Treffern, Bomben und Bossen. Die Stärke lässt sich einstellen.'
    ]
  },
  {
    v: '0.4.20',
    date: '2026-12-10',
    title: 'Im Licht des Sektors',
    notes: [
      'Der Rahmen ums Spielfeld nimmt die Farbe des Sektors an, und das Spielfeld füllt das ganze Fenster.',
      'Die Seitenleiste zeigt eure Route, eure Aufträge und online die Verbindung.'
    ]
  },
  {
    v: '0.4.19',
    date: '2026-12-10',
    title: 'Ein Gesicht für den Schwarm',
    notes: [
      'Ein neues Logo: befallenes BIO mit blinzelndem Auge, darunter stählernes STORM.'
    ]
  },
  {
    v: '0.4.18',
    date: '2026-12-10',
    title: 'Der Weg zurück',
    notes: [
      'Die Online-Menüs haben einen Zurück-Eintrag wie alle anderen.'
    ]
  },
  {
    v: '0.4.17',
    date: '2026-12-10',
    title: 'Schwächen im Panzer',
    notes: [
      'Zu zweit hat jeder Mini-Boss eine Schwäche, die nur Zusammenspiel offenlegt: Köder, Tauziehen, Kreuzfeuer.',
      'Neue Abzeichen und die Lackierung Gespann.'
    ]
  },
  {
    v: '0.4.16',
    date: '2026-12-10',
    title: 'Seite an Seite',
    notes: [
      'Jeder Sektor verlangt jetzt Zusammenspiel im Flug: Knoten gleichzeitig treffen, Blitze durchs Energieband leiten, im Stromausfall die Lampe tragen.',
      'Allein gibt es einen Ersatz. Neue Abzeichen und die Lackierung Zwillingsstern.'
    ]
  },
  {
    v: '0.4.15',
    date: '2026-12-10',
    title: 'Atempause im Gefecht',
    notes: [
      'Das Pausenmenü trägt den Stil des Hauptmenüs, mit Sektorname und euren Aufträgen.'
    ]
  },
  {
    v: '0.4.14',
    date: '2026-12-10',
    title: 'Die Kommandobrücke',
    notes: [
      'Das Hauptmenü ist neu: Pixel-Icons, eure Pilotenakte mit Bestwert und Abzeichen, Menüpunkte fliegen mit eigenem Klang ein.'
    ]
  },
  {
    v: '0.4.13',
    date: '2026-12-10',
    title: 'Feuer und Leere',
    notes: [
      'Die Glutschmiede: ein Lavamond, beherrscht vom Ambossfürsten. Zerschießt seine Kühlventile.',
      'Die Singularität: Ein Schwarzes Loch zieht an euren Schiffen und krümmt jeden Schuss. Dort lauert der Horizontfresser.',
      'Nicht jeder Weg ist in jedem Lauf offen. Unbekannte Sektoren liegen als Schatten auf der Karte.'
    ]
  },
  {
    v: '0.4.12',
    date: '2026-12-10',
    title: 'Trophäen aus dem Herzen',
    notes: [
      'Zwei Abzeichen des Finales schalten die Lackierungen Herzblut und Lichtbogen frei.',
      'Im Abspann schlägt das besiegte Schwarmherz ein letztes Mal.'
    ]
  },
  {
    v: '0.4.11',
    date: '2026-12-10',
    title: 'Hinter den Kulissen: Startcheck',
    notes: [
      'Vor jedem Start der Flotte läuft ein Startcheck, damit niemand vor leerem Himmel steht.'
    ]
  },
  {
    v: '0.4.10',
    date: '2026-12-10',
    title: 'Das Schwarmherz',
    notes: [
      'Das Finale in drei Phasen: ein überwucherter Reaktor mit Knochenklauen, zwei Hälften mit fegendem Lichtbogen und zuletzt das nackte Herz.',
      'Die Kammer öffnet sich nur zwischen zwei Schlägen. Fangranken fesseln einen Piloten, der Partner schießt ihn frei.',
      'Ein eigenes Boss-Thema und zwei neue Abzeichen.'
    ]
  },
  {
    v: '0.4.9',
    date: '2026-12-10',
    title: 'Hitze und Schwerkraft',
    notes: [
      'Glutschmiede und Singularität nehmen Gestalt an: Gegner, Bosse, Kulissen und eigene Musik mit Ambossschlägen und Schwerkraftpuls.'
    ]
  },
  {
    v: '0.4.8',
    date: '2026-12-10',
    title: 'Licht im Hangar',
    notes: [
      'Das Hauptmenü blieb dunkel. Jetzt brennen die Lichter wieder.'
    ]
  },
  {
    v: '0.4.7',
    date: '2026-12-10',
    title: 'Freie Sicht',
    notes: [
      'Die Sektor-Wertung bleibt länger stehen und blendet aus, bevor der Sturzflug beginnt.'
    ]
  },
  {
    v: '0.4.6',
    date: '2026-12-10',
    title: 'Eine Karte voller Gift',
    notes: [
      'Die Sternenkarte lebt: Der Kern verseucht sie mit rotem Schein und Ranken, die mit jeder Ebene wachsen.',
      'Eure Schiffe fliegen den gewählten Weg, ein verrauschter Funkspruch meldet den Abflug.'
    ]
  },
  {
    v: '0.4.5',
    date: '2026-12-10',
    title: 'Jeder Sektor hat zwei Gesichter',
    notes: [
      'Neue Ereignisse: Herzschlag im Brutnest, Gasstrudel, Hüllenbruch, Nervensturm, Glatteis und Magnetsturm.'
    ]
  },
  {
    v: '0.4.4',
    date: '2026-12-10',
    title: 'Wählt euren Weg',
    notes: [
      'Nach jedem Sektor wählt ihr auf der Sternenkarte das nächste Ziel. Online stimmt ihr ab.',
      'Frostschweif: Splitterdrohnen, Eisstürme und der Kryokoloss, dessen Panzer nur Hitze taut.',
      'Schiffsfriedhof: tote Geschütze erwachen, und der Totenadmiral kämpft im Dunkeln. Einer von euch trägt das Licht.'
    ]
  },
  {
    v: '0.4.3',
    date: '2026-12-10',
    title: 'Am Horizont',
    notes: [
      'Frostschweif und Schiffsfriedhof werfen ihre Schatten voraus: Gegner, Bosse, Kulissen und Musik stehen bereit.'
    ]
  },
  {
    v: '0.4.2',
    date: '2026-12-10',
    title: 'Höherer Sold',
    notes: [
      'Die Aufträge sind härter, dafür zahlt das Kommando 200 bis 300 Credits.'
    ]
  },
  {
    v: '0.4.1',
    date: '2026-12-10',
    title: 'Abzug und Steuer',
    notes: [
      'Neuer Mausmodus: Tastatur oder Gamepad lenken, die Maus feuert und zündet die Bombe.'
    ]
  },
  {
    v: '0.4.0',
    date: '2026-12-10',
    title: 'Für den Ruhm',
    notes: [
      'Bestenliste, 20 Abzeichen, Lackierungen im Hangar und drei Aufträge je Lauf.',
      'Neue Modi: Bossjagd und Bonus-Arcade. Dazu Speicherstand, Continues und eine Flugschule für Rekruten.',
      'Mitten im Lauf darf ein zweiter Pilot einsteigen, lokal oder online.'
    ]
  },
  {
    v: '0.3.15',
    date: '2026-12-10',
    title: 'Die Hand am Steuer',
    notes: [
      'Das Schiff lässt sich mit der Maus fliegen: Bewegen lenkt, Linksklick feuert, Rechtsklick zündet die Bombe.'
    ]
  },
  {
    v: '0.3.14',
    date: '2026-12-10',
    title: 'Enge Pässe',
    notes: [
      'Spaltwände, Engpässe und Slalom formen jeden Sektor. Schranken müssen aufgeschossen werden. Wer darunter eingeklemmt wird, ist verloren.'
    ]
  },
  {
    v: '0.3.13',
    date: '2026-12-10',
    title: 'Der Schwarm wird zahlreicher',
    notes: [
      'Größere Formationen, dichteres Feuer, und manche Welle kehrt gespiegelt zurück.',
      'Je näher der Kern, desto zäher und schneller der Feind. Eure Macht wächst langsamer.'
    ]
  },
  {
    v: '0.3.12',
    date: '2026-12-10',
    title: 'Ein heller Klang',
    notes: [
      'Die Bonus-Etappen haben ihr eigenes, verspieltes Musikstück.'
    ]
  },
  {
    v: '0.3.11',
    date: '2026-12-10',
    title: 'Hinter den Kulissen: Der Testpilot',
    notes: [
      'Ein unermüdlicher Testpilot fliegt jetzt jeden Sektor ab und misst, wie lange er braucht.'
    ]
  },
  {
    v: '0.3.10',
    date: '2026-12-10',
    title: 'Zähere Gegner',
    notes: [
      'Bosse halten länger durch, und die stärksten Kanonenstufen gibt es nur beim Händler.'
    ]
  },
  {
    v: '0.3.9',
    date: '2026-12-10',
    title: 'Die Belohnung',
    notes: [
      'Nach jedem Boss folgt eine Bonus-Etappe: 60 Sekunden Minispiel um Medaillen und Credits.'
    ]
  },
  {
    v: '0.3.8',
    date: '2026-12-10',
    title: 'Der Tiefenschlund',
    notes: [
      'Ein neuer Sektor in den Wolken eines Gasriesen: Sturmrochen, Funkenquallen und Blitzschranken.',
      'In der Tiefe atmet der Leviathan. Seine Kiemen öffnen sich im Wechsel.'
    ]
  },
  {
    v: '0.3.7',
    date: '2026-12-10',
    title: 'Klarer Blick',
    notes: [
      'Neue Seitenleisten mit großer Schrift und Pixel-Icons für jeden Piloten.'
    ]
  },
  {
    v: '0.3.6',
    date: '2026-12-10',
    title: 'Danksagung',
    notes: [
      'Der Abspann nennt die Technik hinter dem Spiel.'
    ]
  },
  {
    v: '0.3.5',
    date: '2026-12-10',
    title: 'Parade der Bestien',
    notes: [
      'Im Abspann ziehen die Gegner größer vorbei.'
    ]
  },
  {
    v: '0.3.4',
    date: '2026-12-10',
    title: 'Letzte Worte',
    notes: [
      'Ein ausführlicherer Abschlusstext im Abspann, auf Deutsch und Englisch, während alle Gegner vorbeiziehen.'
    ]
  },
  {
    v: '0.3.3',
    date: '2026-12-10',
    title: 'Die Instrumente',
    notes: [
      'Die Seitenleisten zeigen Schild, Leben, Bomben, Waffe und Module jedes Piloten. Die Energie der Bosse steht direkt über ihnen.'
    ]
  },
  {
    v: '0.3.2',
    date: '2026-12-10',
    title: 'Das Biest bekommt Zähne',
    notes: [
      'Zwölf neue Gegnerarten, Hindernisse, Laserschranken und je Sektor ein Ereignis.',
      'Mini-Bosse zur Sektormitte und seltene Elite-Gegner mit goldenem Schein.',
      'Der Abspann endet mit persönlichen Worten und „Thanks for playing".'
    ]
  },
  {
    v: '0.3.1',
    date: '2026-12-10',
    title: 'Das Arsenal',
    notes: [
      'Drei Hauptwaffen: Plasma, Lanze und Schwarmnadeln. Dazu der Ladeschuss.',
      'Nah beieinander spannt sich zwischen beiden Schiffen ein Energieband und stärkt eure Waffen.',
      'Der Händler verkauft Module, und nach jedem Boss gibt es Bronze, Silber oder Gold.'
    ]
  },
  {
    v: '0.3.0',
    date: '2026-12-10',
    title: 'Die lange Nacht',
    notes: [
      'Ein Abspann mit eigener Musik, während beide Schiffe durch alle Sektoren stürzen.',
      'Pulsbombe, Kombo bis x8 und eine Rettungskapsel: Der Partner holt gefallene Piloten zurück.',
      'Alle Tasten frei belegbar, eine kleinere Trefferzone und ein teurerer Händler.'
    ]
  },
  {
    v: '0.2.3',
    date: '2026-12-09',
    title: 'Tiefe Texturen',
    notes: [
      'Hintergründe in doppelter Schärfe: pulsierendes Gewebe, Rumpfplatten mit Warnstreifen, rostige Station unter Biomasse.'
    ]
  },
  {
    v: '0.2.2',
    date: '2026-12-09',
    title: 'Funken und Rauch',
    notes: [
      'Funken, Rauch und Trümmer: Bosse qualmen, Treffer sprühen Schleim oder Metall, Triebwerke glühen.'
    ]
  },
  {
    v: '0.2.1',
    date: '2026-12-09',
    title: 'Luft zum Ausweichen',
    notes: [
      'Die Gegnerwellen feuern weniger und langsamer. Ausweichen ist wieder möglich.'
    ]
  },
  {
    v: '0.2.0',
    date: '2026-12-09',
    title: 'Licht im Dunkeln',
    notes: [
      'Neue Grafik mit doppelter Pixeldichte, Licht und Bloom, Druckwellen und Hitzeflimmern.',
      'Wer es schlicht mag, wählt im Optionsmenü die klassische Grafik.'
    ]
  },
  {
    v: '0.1.1',
    date: '2026-12-09',
    title: 'Das Erwachen',
    notes: [
      'Ein kurzes Intro mit Pixel-Brot weckt das Spiel und den Ton.'
    ]
  },
  {
    v: '0.1.0',
    date: '2026-12-09',
    title: 'Erster Kontakt',
    notes: [
      'Drei Sektoren, drei Taktik-Bosse, ein Händler und eine gemeinsame Kasse.',
      'Zu zweit an einer Tastatur oder online über einen Raumcode. Gamepads willkommen.'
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
/**
 * Maße der Seitenleisten bei Faktor 1: Breite, Abstand zum Spielfeld und die Spielfeldhöhe, bei der alle Karten
 * (auch zu zweit, online und mit Zuständen) locker hineinpassen. Kleineres `fieldH` = größere Schrift, dafür
 * bleibt auf 16:9-Bildschirmen weniger Breite für das Spielfeld.
 */
const SIDE_FIT = { w: 210, gap: 12, fieldH: 800 };
/**
 * Vergrößerung der Seitenleisten für eine Bühne von sw x sh Pixeln: Sie wachsen im selben Verhältnis wie das
 * Spielfeld, damit sie in jeder Auflösung gleich gut lesbar sind. Nie unter 1 (kleine Fenster regelt das CSS).
 * Gesucht ist Faktor k mit Spielfeldhöhe = k * fieldH, einmal durch die Höhe und einmal durch die Breite begrenzt.
 */
function sideScale(sw, sh) {
  const byHeight = sh / SIDE_FIT.fieldH,
    // Breite der Bühne = Spielfeld (Höhe * W / H) + zwei Leisten samt Abstand, alles mal k
    byWidth = sw / ((SIDE_FIT.fieldH * W) / H + 2 * (SIDE_FIT.w + SIDE_FIT.gap));
  return Math.max(1, Math.min(byHeight, byWidth));
}
/** Passt die Canvas-Größe an das Fenster an (stufenlos, so groß wie Platz ist). */
const fit = () => {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  // Zuerst die Seitenleisten skalieren (--ss in css/style.css), dann ihre Breite abziehen
  const side = document.getElementById('sideL'),
    ss = sideScale(stage.clientWidth, stage.clientHeight);
  stage.style.setProperty('--ss', ss.toFixed(3));
  const aw = stage.clientWidth - 2 * ((side ? side.offsetWidth : 0) + SIDE_FIT.gap * ss),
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
    bossSong: 'boss_mother', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_levi', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_bastion', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_cryo', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_admiral', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_anvil', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_horizon', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_helio', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_bell', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_obsid', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    bossSong: 'boss_mirage', // eigenes Boss-Thema, drei Teile je Phase (js/audio.js bossSongAdd)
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
    // Hintere Seitentaste (3): Ausweichrolle (js/flight.js)
    if (e.button == 3) {
      MSTEER.roll = true;
      e.preventDefault();
    }
    // Mittelklick oder vordere Seitentaste (4) zünden die Resonanz (js/reso.js)
    if (e.button == 1 || e.button == 4) {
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
    o.v = any(bind.v || []); // Ausweichrolle (js/flight.js)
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
    loc.tr = DRIFT_I; // eigene Trägheit (js/flight.js): der Gastgeber rechnet auch das Schiff des Gastes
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
      IN[1].tr = clamp(r.tr | 0, 0, DRIFT_STEPS.length - 1); // Trägheit des Gastes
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
    o.tr = DRIFT_I; // Trägheit (js/flight.js)
    o.sx = o.sy = 0; // ohne Gamepad kein Stickwert (orIn setzt ihn, wenn eins da ist)
    orIn(o, PADS[i]);
    // Die Maus gehört dem Piloten aus dem Optionsmenü; der andere bekommt kein Mausziel
    if (i == mousePilotIndex()) mouseSteer(o, G && G.players[i]);
    else o.mx = o.my = null;
    // Am Handy fliegt Pilot 1 mit Touch-Stick und Knöpfen (js/mobile.js)
    if (i == 0) mobSteer(o);
  });
}
