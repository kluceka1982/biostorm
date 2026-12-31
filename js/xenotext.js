/* Biostorm · Texte des Xenoarchivs (js/xeno.js), deutsch. Englisch steht im Block "Xenoarchiv" in I18N (js/i18n.js).
   Je Kennung: n Name (nur normale Gegner; Mini-Bosse und Endbosse heißen wie im Namenszug), t Bericht der Grenzwache,
   r Funkspruch [Pilot, Text] von Wolf (P1) oder Rabe (P2), tip Schwachstelle (Bosse und Mini-Bosse, erst nach dem Sieg).
   Ton: Akte nüchtern und knapp (zwei bis drei Sätze), Funkspruch ein Satz mit Persönlichkeit. Keine Zahlen aus dem Code. */
const XENO_TXT = {
  seg: {
    n: 'Wurm',
    t: 'Gliederwurm aus den Brutkammern. Jedes Glied lebt weiter, solange das letzte noch zuckt. Die Bergleute nannten sie Schachtaale, bevor die Schächte verstummten.',
    r: ['Wolf', 'Ich zähle zwölf Glieder. Und dann wieder zwölf.']
  },
  spore: {
    n: 'Spore',
    t: 'Freischwebende Keimkapsel, kleinste Einheit des Schwarms. Treibt in Säulen und nährt sich von Wärme und Licht. Eine einzige davon brachte dieses System zum Schweigen.',
    r: ['Rabe', 'Klein, langsam, harmlos. So hat es angefangen, oder?']
  },
  jelly: {
    n: 'Qualle',
    t: 'Schwebender Gasbeutel mit Nesselkranz. Hält im Flug inne und feuert Ringsalven. Die Haut passt sich jedem Sektor an, der Bauplan darunter bleibt derselbe.',
    r: ['Wolf', 'Sie wartet, bis du nah genug bist. Dann wird es rundherum hell.']
  },
  dart: {
    n: 'Pfeil',
    t: 'Schneller Jäger mit Knochenschnabel. Fliegt im Keil an und löst sich dann einzeln zum Rammstoß. Vermutlich aus den Bordratten der Erzfrachter gewachsen.',
    r: ['Rabe', 'Der da hatte noch ein Halsband um. Ich will nicht darüber reden.']
  },
  barn: {
    n: 'Wandpocke',
    t: 'Sesshafter Schütze, an Wände und Träger gewachsen. Schält sich aus der Kruste, feuert und zieht sich zurück. Entfernte Exemplare wachsen aus Restgewebe nach.',
    r: ['Wolf', 'Klebe nicht an der Wand, Rabe. Die da tut nichts anderes.']
  },
  split: {
    n: 'Spalter',
    t: 'Schwerer Brutkörper voller Nachkommen. Platzt bei Zerstörung in fünf Richtungen auf. Die Probe zerfiel vor der Bergung in mehrere kleinere Proben.',
    r: ['Rabe', 'Einer weg, fünf da. Das ist keine faire Rechnung.']
  },
  brood: {
    n: 'Brutsack',
    t: 'Pulsierender Eisack, in die Nestwände gelagert. Stößt in festen Abständen Larven aus. Wärmesignatur deutlich über der Umgebung: Er wird gefüttert.',
    r: ['Wolf', 'Erst den Sack, dann die Kinder. Sonst hören die nie auf.']
  },
  larva: {
    n: 'Larve',
    t: 'Frisch geschlüpfte Brut, blind und hungrig. Kriecht auf jede Wärmequelle zu, Triebwerke eingeschlossen. Lebensdauer ohne Wirt unbekannt, vermutlich lang.',
    r: ['Rabe', 'Sie hat an meinem Triebwerk genagt. An meinem Triebwerk, Wolf.']
  },
  spitter: {
    n: 'Spucker',
    t: 'Aufgeblähter Drüsenkörper mit Säurekammer. Spuckt Schleimbatzen, die als zähe Pfützen liegen bleiben und Schiffe bremsen. Die Säure frisst Panzerstahl in Minuten.',
    r: ['Wolf', 'Flieg um die Pfützen herum. Das Zeug klebt wie Teer.']
  },
  beetle: {
    n: 'Panzerkäfer',
    t: 'Schwer gepanzerter Läufer mit weichem Bauch. Die Platten bestehen aus verschmolzenem Erzgestein der Minen. Der Rückenpanzer hält Dauerfeuer stand.',
    r: ['Rabe', 'Der trägt ein Stück Förderband auf dem Rücken. Die bauen mit unserem Zeug.']
  },
  vine: {
    n: 'Ranke',
    t: 'Nesttrieb, der aus den Wänden quer ins Feld schießt. Kündigt sich durch rotes Glimmen an der Wurzel an. Durchtrennte Ranken bluten, wachsen aber nicht nach.',
    r: ['Wolf', 'Wenn die Wand rot glimmt, nimm Abstand. Die greift.']
  },
  ray: {
    n: 'Sturmrochen',
    t: 'Gleitet in Staffeln durch die Sturmwolken des Gasriesen. Lädt sich an Blitzen auf und gibt die Ladung als Salve ab. Vor dem Befall vermutlich harmlose Planktonfresser.',
    r: ['Rabe', 'Sie fliegen schöner als wir. Das nehme ich ihnen übel.']
  },
  bloat: {
    n: 'Gasblase',
    t: 'Treibender Gassack aus den lichtlosen Schichten des Schlunds. Der Kern sammelt Faulgas, bis die Haut reißt; die Feuerwolke reicht weiter als vermutet. Nicht in Formation annähern.',
    r: ['Rabe', 'Wolf, das Ding hat mir gerade zugezwinkert. Kurz bevor es geplatzt ist.']
  },
  arc: {
    n: 'Funkenqualle',
    t: 'Funkenquallen treten nur paarweise auf. Zwischen den Glocken springt im Takt ein Lichtbogen über, angekündigt durch kurzes Flackern. Wer die Linie kreuzt, wenn sie brennt, verliert seine Bordelektronik.',
    r: ['Wolf', 'Zähl mit. Flackern, dann Strom. Dazwischen durch.']
  },
  squid: {
    n: 'Kalmar',
    t: 'Großer Kopffüßer, der oben im Bild verharrt und Tintenwolken ausstößt. Die Tinte schluckt Licht und Sicht. Die gelben Augen bleiben in der Wolke als Einziges sichtbar.',
    r: ['Rabe', 'Ich sehe nichts. Doch. Augen. Ich wünschte, ich sähe nichts.']
  },
  turret: {
    n: 'Geschützturm',
    t: 'Bodengeschütz der Stationsverteidigung, vom Schwarm übernommen. Legt erst einen Zielstrahl, kurz darauf folgt der Schuss genau dorthin. Auch in den Wracks der verlorenen Flotte noch scharf.',
    r: ['Wolf', 'Wenn der rote Strich auf dir liegt, bist du schon zu spät.']
  },
  miner: {
    n: 'Minenleger',
    t: 'Umgebauter Bergbaulader. Wirft Sprengladungen aus, die immer schneller blinken und dann als langsamer Splitterring zerfallen. Seine Ladung stammt aus den Minenlagern der Station.',
    r: ['Rabe', 'Der Zünder piept im Takt von meinem Herzschlag. Nur schneller.']
  },
  adrone: {
    n: 'Panzerdrohne',
    t: 'Gepanzerte Wachdrohne der Station. Kreist um einen Piloten und zeigt ihm stets die Panzerfront. Beim Seitenwechsel dreht sie kurz das Triebwerk zum Ziel.',
    r: ['Wolf', 'Sie starrt dich an. Lass sie starren, ich nehme den Rücken.']
  },
  shieldm: {
    n: 'Schildträger',
    t: 'Unterstützungseinheit mit Schildprojektor. Legt Schutzfelder über bis zu drei Gegner in seiner Nähe. Fällt der Träger, erlöschen alle Felder zugleich.',
    r: ['Rabe', 'Immer zuerst den Sanitäter. Hat mir mein Ausbilder beigebracht.']
  },
  host: {
    n: 'Wirt',
    t: 'Ehemaliges Besatzungsmitglied, vollständig vom Schwarm durchwachsen. Kriecht zu Wracks und richtet sie als Hülle wieder auf. Identität nicht mehr feststellbar.',
    r: ['Wolf', 'Nicht hinsehen, Rabe. Einfach nicht hinsehen.']
  },
  husk: {
    n: 'Hülle',
    t: 'Von einem Wirt wieder aufgerichtetes Wrack. Bewegt sich ohne Antrieb, getragen von Gewebe, das durch alle Nähte quillt. Schwach, aber zahlreich, solange Wirte leben.',
    r: ['Rabe', 'Das war mal ein Schiff. Jetzt ist es eine Marionette.']
  },
  hybrid: {
    n: 'Hybridturm',
    t: 'Wandgeschütz aus Stahl und Fleisch. Das Gewebe heilt die Panzerung, solange es lebt. Zuerst das Gewebe, dann den Stahl.',
    r: ['Wolf', 'Die Station blutet. Ich wusste nicht, dass Stahl bluten kann.']
  },
  parasite: {
    n: 'Parasit',
    t: 'Kleiner Klammerer, der sich unter ein Schiff heftet und die Waffensysteme anzapft. Feuerrate sinkt, solange er sitzt. Schnelle Richtungswechsel schütteln ihn ab.',
    r: ['Rabe', 'Ich habe einen blinden Passagier. Wolf, ich tanze jetzt.']
  },
  nerve: {
    n: 'Nervenknoten',
    t: 'Schaltstelle im Nervennetz des Kerns, bewacht von kreisenden Wachzellen. Wird er zerstört, krampft alles in der Nähe für einen Moment.',
    r: ['Wolf', 'Triff den Knoten, und der ganze Schwarm zuckt. Das gefällt mir.']
  },
  cell: {
    n: 'Zelle',
    t: 'Wachzelle eines Nervenknotens. Kreist in Sechsergruppen um ihren Knoten und fängt Schüsse ab. Ohne Knoten treibt sie ziellos.',
    r: ['Rabe', 'Leibwächter. Sogar der Schwarm hat Leibwächter.']
  },
  shard: {
    n: 'Splitterdrohne',
    t: 'Eiskristall mit Bewegungstrieb, aus dem Schweif des Kometen gelöst. Blitzt kurz auf und stürzt dann geradewegs auf sein Ziel. Im Frostschweif erfroren, aber nicht tot.',
    r: ['Wolf', 'Wenn es glitzert, ausweichen. Nicht bewundern.']
  },
  spinner: {
    n: 'Frostspinner',
    t: 'Spinnenartiges Wesen, das Netze aus gefrorenem Gas spannt. Getroffene Schiffe werden für einige Sekunden träge. Die Netze halten länger als jede bekannte Faser.',
    r: ['Rabe', 'Meine Steuerdüsen sind eingefroren. Und ich hasse Spinnen.']
  },
  mirror: {
    n: 'Spiegelkristall',
    t: 'Kristallkörper mit spiegelnder Oberfläche. Wirft Schüsse zurück, solange er glänzt. Wird er matt, ist er verwundbar.',
    r: ['Wolf', 'Feuer einstellen, bis er matt wird. Ich meine es ernst, Rabe.']
  },
  comet: {
    n: 'Kometenbrocken',
    t: 'Brocken aus dem Kometenkern, vom Schwarm in Bewegung gesetzt. Zerfällt beim Abschuss in drei Splitter, die weiterfliegen. Enthält Spuren organischen Materials.',
    r: ['Rabe', 'Der Komet hat Junge. Natürlich hat er Junge.']
  },
  salv: {
    n: 'Bergungsdrohne',
    t: 'Bergungsdrohne der verlorenen Flotte, noch immer auf Suche. Ihr Scheinwerfer tastet das Wrackfeld ab. Wer zu lange im Lichtkegel bleibt, bekommt eine Salve.',
    r: ['Rabe', 'Sie sucht Überlebende. Sie hat nur vergessen, was sie mit ihnen machen soll.']
  },
  dturret: {
    n: 'Totes Geschütz',
    t: 'Geschützturm eines gesunkenen Kreuzers. Liegt dunkel auf dem Wrack und fährt erst hoch, wenn ein Schiff nah kommt. Die Munitionslager sind noch zu einem Drittel voll.',
    r: ['Wolf', 'Tote Geschütze schießen nicht. Hat mir mal jemand erzählt.']
  },
  boarder: {
    n: 'Enterkapsel',
    t: 'Enterkapsel der Flotte, ausgelöst von einem Befehl, den niemand mehr zurücknimmt. Zielt mit einer Warnlinie und stürzt dann in den Rumpf. In jeder Kapsel ein Platz. Keiner davon leer.',
    r: ['Wolf', 'Die Flotte ist nicht fort, Rabe. Sie ist nur nie zurückgekommen.']
  },
  slag: {
    n: 'Schlackenkäfer',
    t: 'Käfer mit einem Panzer aus erstarrter Schlacke. Zäh im Flug, beim Platzen verstreut er glühende Brocken. Lebt in den Kühlbecken der verlassenen Schmieden.',
    r: ['Rabe', 'Platzt der, regnet es Glut. Ich wollte nur kurz Bescheid sagen.']
  },
  sparker: {
    n: 'Funkenwerfer',
    t: 'Feuerdämon mit einem Sichtfenster in den Glutkern. Schleudert Funkenfontänen hoch, die im Bogen zurückfallen. Die Schmieden waren schon verlassen, bevor der Schwarm kam.',
    r: ['Wolf', 'Wer auch immer hier geschmiedet hat, ist gegangen. Kluge Leute.']
  },
  magma: {
    n: 'Lavaschlange',
    t: 'Gliederschlange aus flüssigem Gestein. Kündigt sich durch glühenden Boden an und springt dann im Bogen aus der Lava. Ihre Glieder kühlen beim Abschuss zu Stein.',
    r: ['Rabe', 'Der Boden glüht. Schon wieder. Wolf, warum glüht der Boden immer?']
  },
  hammer: {
    n: 'Hammerdrohne',
    t: 'Schmiededrohne mit Schlagfläche. Schwebt über einem Piloten, blinkt und stößt senkrecht herab. Schmiedet nichts mehr, schlägt aber weiter.',
    r: ['Wolf', 'Blinkt er über dir, bist du der Amboss.']
  },
  orbiter: {
    n: 'Umkreiser',
    t: 'Paarweise kreisende Wesen, verbunden durch einen gemeinsamen Schwerpunkt. Sie fliegen, als hätten sie die Schwerkraft des Lochs schon immer gekannt.',
    r: ['Rabe', 'Die tanzen. Mitten am Abgrund, und die tanzen.']
  },
  lens: {
    n: 'Linsenauge',
    t: 'Augenwesen, das Raum um sich krümmt. Schüsse in seiner Nähe biegen ab. Der Blick in die Pupille zeigt Sterne, die dort nicht sein dürften.',
    r: ['Wolf', 'Ich habe genau gezielt. Die Kugel hat sich anders entschieden.']
  },
  rift: {
    n: 'Riftling',
    t: 'Wesen, das zwischen Raum und Nichts springt. Vor jedem Sprung reißt der Raum am Ziel kurz auf. Nach wenigen Sprüngen ist es fort, wohin auch immer.',
    r: ['Rabe', 'Wo springt der hin, wenn er nicht hier ist? Ich will es nicht wissen.']
  },
  collapsar: {
    n: 'Kollapsstern',
    t: 'Verdichtete Masse mit hellem Ring, ein Stern im Kleinen. Beim Abschuss fällt er in sich zusammen und zieht alles in der Nähe mit. Erst feuern, dann Abstand.',
    r: ['Wolf', 'Wer den trifft, sollte schon auf dem Rückweg sein.']
  },
  pjelly: {
    n: 'Plasmaqualle',
    t: 'Qualle aus Sonnenplasma, die im Licht des sterbenden Sterns treibt. Teilt sich beim Abschuss in kleinere Quallen. Ihr Kern glüht heißer als ihre Hülle.',
    r: ['Rabe', 'Ich schieße eine, ich habe drei. Das ist Mathematik, die ich nicht mag.']
  },
  sail: {
    n: 'Segelmotte',
    t: 'Motte mit einem Sonnensegel, das Schüsse von unten schluckt. Nur in der Wende ist sie verwundbar. Hat sie zu viel geschluckt, speit sie es zurück.',
    r: ['Wolf', 'Nicht ins Segel feuern. Warten, bis sie dreht.']
  },
  spot: {
    n: 'Fleckmine',
    t: 'Dunkler Fleck auf der Sternoberfläche, der sich vom Stern löst. Im Licht blüht er auf und platzt, im Schatten ruht er. Kein Lebewesen im engeren Sinn, aber hungrig.',
    r: ['Rabe', 'Ein Sonnenfleck, der mich verfolgt. Ich fühle mich geehrt.']
  },
  spewer: {
    n: 'Kometenspeier',
    t: 'Glühendes Maul, das kleine Kometen ausspuckt. Werden die Kometen nicht abgeschossen, zerplatzen sie nach kurzer Zeit in Splitter. Das Maul selbst bleibt hell.',
    r: ['Wolf', 'Schieß die Kometen, bevor sie es selbst tun.']
  },
  flutter: {
    n: 'Schallflatterer',
    t: 'Flatterwesen aus der singenden Grotte, für das Auge unsichtbar. Nur wenn ein Sonarring es streift, wird es kurz sichtbar. Orientiert sich ausschließlich nach Schall.',
    r: ['Rabe', 'Ich höre sie lachen. Flattert da was oder bin ich das?']
  },
  fork: {
    n: 'Stimmgabelturm',
    t: 'Kristallturm, der wie eine Stimmgabel schwingt. Sendet Ringwellen im Takt der Grotte, laut und leise im Wechsel. Im leisen Takt kann man hindurchfliegen.',
    r: ['Wolf', 'Hör auf den Takt. Die Grotte verzeiht keinen falschen Ton.']
  },
  snail: {
    n: 'Kristallschnecke',
    t: 'Schnecke mit Kristallgehäuse. Nach einem Treffer klingt der Panzer nach und ist kurz weich. Ihr Schleim härtet zu Glas.',
    r: ['Rabe', 'Klingt wie eine Glocke, wenn man draufschießt. Ich habe ein Lied gespielt.']
  },
  geode: {
    n: 'Drusenauge',
    t: 'Auge, das in einer Kristalldruse der Wand steckt. Direkt nicht zu treffen, nur über Bande. Öffnet sich, wenn es Beute hört.',
    r: ['Wolf', 'Bande, Rabe. Wie Billard, nur mit Augen.']
  },
  rdrone: {
    n: 'Runendrohne',
    t: 'Drohne der Vorläufer, getrieben von einer glühenden Rune. Kreist zu dritt um einen gemeinsamen Punkt. Wer sie gebaut hat, ist seit Jahrtausenden fort.',
    r: ['Rabe', 'Sie sind älter als die Menschheit. Und trotzdem schießen sie auf mich.']
  },
  obelisk: {
    n: 'Obelisk',
    t: 'Steinsäule mit eingravierten Runen. Feuert Runenlaser senkrecht nach unten. Die Inschrift wiederholt dasselbe Wort in einer Sprache, die niemand mehr spricht.',
    r: ['Wolf', 'Ich glaube, das Wort heißt "Warnung". Ich glaube, wir haben es ignoriert.']
  },
  mask: {
    n: 'Wächtermaske',
    t: 'Totenmaske eines Vorläufers, belebt vom Schwarm. Ihre Augen öffnen sich nur zum Schuss. Unter der Maske ist nichts als Staub.',
    r: ['Rabe', 'Sie hat gelächelt, bevor sie zerfiel. Masken sollten nicht lächeln.']
  },
  tomb: {
    n: 'Grabkäfer',
    t: 'Grabkäfer, gepanzert und gerollt wie ein Stein. Öffnet sich nur kurz zum Atmen. Bewacht seit Jahrtausenden dieselben Gräber.',
    r: ['Wolf', 'Wartet, bis er aufrollt. Dann ist er nur noch ein Käfer.']
  },
  statue: {
    n: 'Wächterstatue',
    t: 'Wächterstatue an den Gruftwänden. Ihr Blick bremst Schiffe und lenkt Feuer auf sie. Nur während der Blick haftet, ist ihr Auge offen.',
    r: ['Rabe', 'Sie hat mich angesehen, und Wolf hat ihr ins Auge geschossen. Teamwork.']
  },
  mimic: {
    n: 'Spiegelschiff',
    t: 'Schiff mit Spiegelhülle, das die Bewegungen eines Piloten an der Bildmitte nachahmt. Nur beim Feuern verwundbar. Seine Bewegungen sind besser als das Original.',
    r: ['Wolf', 'Er fliegt wie ich. Nur hübscher. Das nehme ich persönlich.']
  },
  blink: {
    n: 'Glitch-Drohne',
    t: 'Drohne der Maschinen-KI mit fehlerhafter Ortung. Springt nach flackernder Vorwarnung an einen neuen Ort. Ob der Fehler Absicht ist, bleibt unklar.',
    r: ['Rabe', 'Da. Nein, da. Nein, da. Wolf, ich gebe auf.']
  },
  projector: {
    n: 'Projektorturm',
    t: 'Turm, der Trugbilder anderer Gegner ins Feld wirft. Ein feiner Lichtfaden verbindet ihn mit seinen Bildern. Trugbilder werfen keinen Schatten.',
    r: ['Wolf', 'Achte auf die Schatten. Was keinen hat, ist nicht da.']
  },
  scan: {
    n: 'Scanner',
    t: 'Abtastturm der Bastion. Fährt einen Suchkegel über das Feld. Wer darin hängen bleibt, wird beschossen.',
    r: ['Rabe', 'Ich wurde gerade erfasst, eingeordnet und für feindlich befunden. Unhöflich.']
  },
  'm:mother': {
    t: 'Königin der Brutkammern und Ursprung aller Brutsäcke. Spannt Netze, legt Gelege und springt, wenn man sie bedrängt. An ihren Flanken tragen zwei Brutsäcke die nächste Generation.',
    r: ['Rabe', 'Sie hat geschrien, als ihr letzter Sack platzte. Das klang fast menschlich.'],
    tip: 'Die Brutsäcke leuchten im Takt. Nur leuchtend treffen, und beide Seiten: zu zweit je ein Pilot, allein beide selbst. Dann klafft der Panzer darunter auf.'
  },
  'b:mother': {
    t: 'Zentrales Organ des Brutnests, gewachsen um den Reaktor einer Bergbauplattform. Ein einziges Auge, das jede Bewegung im Nest sieht. Seine Nährstränge reichen tief in Boden und Wände.',
    r: ['Wolf', 'Es hat uns angesehen. Nicht die Schiffe. Uns.'],
    tip: 'Solange der Blick brennt, trifft nur der Pilot, den er nicht ansieht. Allein einen Knoten der Nährstränge zwischen sich und das Auge bringen: Der Blick brennt ihn durch, und das Auge krampft.'
  },
  'm:manta': {
    t: 'Zitterrochen aus der tiefsten Wolkenschicht, Leittier der Sturmrochen. Sammelt Gewitterladung in seinen Elektroorganen und entlädt sie in Blitzsäulen. Eine knisternde Funkenhülle schützt ihn ganz.',
    r: ['Wolf', 'Er hat den Blitz auf mich gelenkt. Und dann war er offen.'],
    tip: 'Voll geladen sucht er ein Ziel für den Blitz. Zu zweit über das Energieband locken, allein dicht unter ihn fliegen und dem Einschlag ausweichen. Danach liegt sein Bauch frei.'
  },
  'm:train': {
    t: 'Gepanzerter Erzzug der Station, vom Sicherheitssystem zur Waffe umgebaut. Jeder Wagen trägt ein anderes Geschütz. Die Kupplungen sind gepanzert, solange der Zug in Fahrt bleibt.',
    r: ['Rabe', 'Ich bin mit dem früher zur Schicht gefahren. Er hatte Verspätung, damals auch schon.'],
    tip: 'Die Bremslichter an Lok und letztem Wagen kurz nacheinander treffen. Der Zug staucht sich, und die hinterste Kupplung glüht verwundbar.'
  },
  'm:maw': {
    t: 'Säurespeiendes Ungetüm aus den Verdauungskammern des Kerns. Häutet sich, wenn es Schaden nimmt, und wird mit jeder Haut wilder. Zwei Kieferzangen halten das Maul verschlossen.',
    r: ['Wolf', 'Es atmet ein. Jetzt die Zangen.'],
    tip: 'Beim Einatmen leuchten beide Kieferzangen. Beide gleichzeitig knacken, zu zweit je ein Pilot. Nur mit aufgebrochenem Maul nimmt es Schaden.'
  },
  'm:crab': {
    t: 'Riesige Krabbe aus dem Eis des Kometen. Ihre Scheren werfen Frostfächer, ihr Schlag lässt Eissäulen wachsen. Sie gräbt sich ein und jagt unter dem Eis weiter.',
    r: ['Rabe', 'Sie hatte mich in der Schere. Wolf hat sie geknackt wie Abendessen.'],
    tip: 'Erst die Scheren brechen. Zu zweit fliegt einer dicht unter sie als Köder, sie packt zu und der Panzer klafft, der andere schießt.'
  },
  'b:levi': {
    t: 'Größte bekannte Lebensform des Kerberos-Systems. Vor dem Befall ein friedlicher Filtrierer der Gasriesen-Tiefen. Die Spore gab ihm Kiemen, die Blitze trinken. Er atmet für den ganzen Schlund.',
    r: ['Wolf', 'Er hat geschrien, als die Kiemen brachen. Ich glaube, ein Teil von ihm war froh.'],
    tip: 'Beim tiefen Atemzug beide Kiemen zugleich brechen, zu zweit je ein Pilot. Allein eine Kieme treffen und die Feuerwolke einer Gasblase die andere reißen lassen.'
  },
  'b:bastion': {
    t: 'Verteidigungsmech der Station Kerberos, gesteuert von der Sicherheits-KI Bastion-7. Hielt die Station vierzig Tage gegen den Schwarm, dann gegen alles andere. Unklar, wer hier wen befallen hat.',
    r: ['Rabe', 'Er hat uns mit Freund-Feind-Kennung angefunkt. Die Antwort war falsch.'],
    tip: 'Die Pylone speisen den Schildring. In einen Strahl fliegen bringt den Pylon zum Glühen, nur dann ist er zerstörbar. Beide kurz nacheinander zerstören, dann schmilzt der Kern frei.'
  },
  'b:heart': {
    t: 'Das Schwarmherz. Ursprung der Spore, Stimme des Schwarms, schlagend im Kern des Systems. Alles, was in dieser Akte steht, ist durch dieses Herz gegangen.',
    r: ['Wolf', 'Es ist still geworden, Rabe. Hörst du das? Endlich still.'],
    tip: 'Lasst euch von der Fangranke packen und zieht vom Herzen weg, bis der Panzer aufreißt. Der Partner schießt in die Wunde. Allein reißt die Ranke ab, und die Wunde bleibt kurz offen.'
  },
  'b:cryo': {
    t: 'Eisriese aus dem Kometenkern, eingeschlossen seit Jahrtausenden, geweckt vom Schwarm. Seine Fäuste lösen Gletscher, sein Atem friert Schiffe im Flug. Im Inneren glüht ein Kern, der wärmer ist als er sein dürfte.',
    r: ['Rabe', 'Mir ist immer noch kalt. Drei Sektoren später, und mir ist immer noch kalt.'],
    tip: 'Zwei Schmelznähte füllen sich mit Hitze, jede nur von ihrer Seite aus. Beide glühend lassen, dann liegt der Kern offen. Allein hilft der Ladeschuss.'
  },
  'm:tow': {
    t: 'Abschleppkreuzer der verlorenen Flotte. Schleppt mit Haken und Kette, was er findet, auch Abfangjäger. Seine Winde ist gepanzert, bis sie überlastet.',
    r: ['Rabe', 'Er hatte mich am Haken. Wolf hat sich drangehängt, und dann hat es gekracht.'],
    tip: 'Hängt ein Pilot am Haken, dicht dahinter fliegen: Beide stemmen sich gegen die Kette, bis die Winde überhitzt. Allein die Klaue freischießen.'
  },
  'm:roller': {
    t: 'Walze aus den Schmieden, die einst Barren plättete. Rollt Feuersäulen über das Feld und geht am Ende durch. Zwei Bremsklötze an den Rädern sind ihr einziger Halt.',
    r: ['Wolf', 'Bremsen ziehen, gleichzeitig. Sonst rollt sie über uns.'],
    tip: 'Die Bremsklötze leuchten im Takt. Beide im Leuchten treffen, zu zweit je ein Pilot einen. Im Dunkeln getroffen versiegelt ein Klotz.'
  },
  'm:warden': {
    t: 'Wächter am Rand des Ereignishorizonts. Fängt Schüsse in seinem Feld und wirft sie gesammelt zurück. Sein Feld hat zwei Hälften, und keine verträgt mehr als sie fasst.',
    r: ['Rabe', 'Wir haben ihn mit unseren eigenen Kugeln überfüttert. Das war schön.'],
    tip: 'Jeder gefangene Schuss füllt die Hälfte auf der Seite des Schützen. Beide Hälften voll vor dem Rückwurf: Die Hülle platzt. Zu zweit je eine Seite.'
  },
  'm:moth': {
    t: 'Riesige Motte mit Flügeln aus Sonnensegel. Trinkt Licht und schluckt jeden Schuss, der sie trifft. Nur im Schatten klappt sie die Flügel ein.',
    r: ['Wolf', 'Sie folgt dem Licht. Also werde ich der Schatten.'],
    tip: 'Zu zweit fliegt einer dicht unter ihr und hält das Feuer, sein Schatten fällt aufs Segel und der Partner trifft. Allein in den Schatten eines Schildfelsens locken.'
  },
  'b:admiral': {
    t: 'Flaggschiff der verlorenen Flotte, noch immer im Kommando. Ruft Geisterschiffe in Schlachtordnung und Minen aus den Laderäumen. Im Inneren schlägt ein Herz, das kein Licht verträgt.',
    r: ['Rabe', 'Er hat uns salutiert, bevor er sank. Ich habe zurückgegrüßt. Sag es niemandem.'],
    tip: 'Das Totenherz wandert zwischen den Plätzen. Zwei Scheinwerferkegel darauf füllen den Ring, dann liegt es offen. Allein die Leuchtboje zünden, sie richtet ihr Licht selbst aus.'
  },
  'b:anvil': {
    t: 'Herr der verlassenen Schmieden, ein Koloss aus Glut und Eisen. Seine Hammerschläge erschüttern den Lavamond. Sein Panzer glüht, je mehr man ihn trifft.',
    r: ['Wolf', 'Erst heiß machen, dann abschrecken. Wie beim Schmieden.'],
    tip: 'Treffer heizen den Panzer bis zur Weißglut. Dann ein Dampfventil platzen lassen, der Panzer springt und der Kern liegt frei. Zu zweit spannt der andere Pilot das Ventil.'
  },
  'b:horizon': {
    t: 'Wesen, das am Rand des Schwarzen Lochs frisst und selbst dazu wird. Krümmt Licht, Schüsse und Raum. Sein Auge ist durch eine Linse aus verdichtetem Licht geschützt.',
    r: ['Rabe', 'Ich habe in sein Auge geschaut. Es hat zurückgeschaut. Von sehr weit weg.'],
    tip: 'Zwei Brennpunkte am Boden: Schüsse von dort biegen sich ins Auge und füllen ihre Linsenhälfte. Glühen beide Hälften, bricht die Linse.'
  },
  'b:helio': {
    t: 'Kathedralenwesen, mit Saugrüsseln am sterbenden Stern verankert. Trinkt Sonnenlicht und gibt es als Brennstrahl zurück. Zwei Sonnenspiegel umkreisen sein Herz.',
    r: ['Wolf', 'Er hat seinen eigenen Strahl ins Herz bekommen. Gerechtigkeit fühlt sich warm an.'],
    tip: 'Treffer drehen einen Sonnenspiegel zum Herzen. Den Brennstrahl auf einen ausgerichteten Spiegel locken, dann trifft er sein eigenes Herz.'
  },
  'm:weaver': {
    t: 'Spinne an klingenden Kristallfäden. Spannt Netze, an denen Schüsse abprallen, und seilt sich mit Kokons ab. Ihr Panzer gibt nur der eigenen Stimmgabel nach.',
    r: ['Wolf', 'Links, rechts, links. Wie ein Lied, nur dass wir den Takt halten.'],
    tip: 'Die Zinken der Stimmgabel leuchten im Wechsel links und rechts. Nur die leuchtende treffen, und von ihrer Seite aus. Zu zweit abwechselnd.'
  },
  'm:scarab': {
    t: 'Skarabäus aus Obsidian, Wächter der Grabkammern. Feuert Runenstrahlen und gräbt Schächte in den Boden. Zwei Obsidianspiegel hinter ihm bewahren das Licht der Vorläufer.',
    r: ['Rabe', 'Er lag auf dem Rücken und hat gestrampelt. Ein bisschen hat er mir leidgetan.'],
    tip: 'Die Druckrune vor einem Spiegel lädt ihn. Lenkt er seinen Strahl über einen geladenen Spiegel, prallt der zurück und er landet auf dem Rücken.'
  },
  'm:prism': {
    t: 'Spiegelwächter der Trugbild-Bastion, ganz verspiegelt. Bricht Licht in Spektralstrahlen und wirft jeden Schuss zum Schützen zurück. Zwei Facettenlinsen öffnen sich im Takt.',
    r: ['Wolf', 'Ich habe mich zwölfmal selbst getroffen. Dann habe ich zugehört.'],
    tip: 'Zwei Facettenlinsen öffnen sich im Takt, jede zählt nur von ihrer Flanke aus. Zu zweit beide kurz nacheinander treffen, allein bleibt eine Linse eine Weile angeknackst.'
  },
  'b:bell': {
    t: 'Riesenwurm um eine Kristallglocke, Herz der singenden Grotte. Jeder Schlag erschüttert den Asteroiden. Der Klöppel in seinem Inneren schwingt im Takt.',
    r: ['Rabe', 'Ich höre ihn noch. Wenn es ganz still ist, höre ich ihn noch.'],
    tip: 'Der Klöppel leuchtet auf jedem Schlag außen. Dann einen Treffer setzen, das gibt Schwung, bis er anschlägt. Zu zweit im Wechsel der Piloten.'
  },
  'b:obsid': {
    t: 'Der Schläfer unter dem Mond. Ein Wächterkoloss der Vorläufer, gebaut, um etwas einzusperren. Der Schwarm hat ihn geweckt. Wen er bewacht hat, verrät die Gruft nicht.',
    r: ['Wolf', 'Er hat gekniet, bevor er zerfiel. Nicht vor uns. Vor etwas hinter uns.'],
    tip: 'Nach dem Schlag steckt die Faust im Boden. Ihre Knöchelrune brechen, dann bannen Grabbinden die Faust. Beide Fäuste gebannt, und er kniet. Zu zweit bricht der Partner des Gejagten.'
  },
  'b:mirage': {
    t: 'Herr der Trugbild-Bastion, eine Maschinen-KI mit vielen Gesichtern. Zeigt sich in mehreren Körpern zugleich. Nur der echte wirft einen Schatten.',
    r: ['Rabe', 'Welches war das echte Gesicht? Wolf? Welches war das echte?'],
    tip: 'Nur der echte Körper wirft einen langen Schatten. Zu zweit kreuzen sich die Peilstrahlen auf ihm, dann fällt die Maske. Allein im Schattenfleck stehen, dann springt er nicht.'
  }
};
