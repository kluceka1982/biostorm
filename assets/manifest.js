/* Biostorm · Asset-Liste: welche Datei für welche Grafik und welchen Klang benutzt wird.
   Austauschen: Datei gleichen Namens ersetzen, oder hier einen anderen Dateinamen eintragen (z. B. .ogg/.mp3 statt .wav).
   Eintrag löschen oder Datei fehlt: dann nimmt das Spiel die eingebaute Version. Details: assets/README.md */
window.BIOSTORM_ASSETS={
 // Sprites: PNG mit transparentem Hintergrund, 1 Pixel = 1 Spielpixel. Mehrere Frames liegen nebeneinander (gleich breit).
 sprites:{
  ship0:{file:'sprites/ship_p1.png',frames:5},
  ship1:{file:'sprites/ship_p2.png',frames:5},
  segB:{file:'sprites/enemy_worm_segment_bio.png',frames:1},
  headB:{file:'sprites/enemy_worm_head_bio.png',frames:1},
  sporeB:{file:'sprites/enemy_spore_bio.png',frames:1},
  jellyB:{file:'sprites/enemy_jelly_bio.png',frames:1},
  dartB:{file:'sprites/enemy_dart_bio.png',frames:16},
  barnB:{file:'sprites/enemy_wallturret_bio.png',frames:1},
  splitB:{file:'sprites/enemy_pod_bio.png',frames:1},
  miniB:{file:'sprites/enemy_mini_bio.png',frames:1},
  segM:{file:'sprites/enemy_worm_segment_mech.png',frames:1},
  headM:{file:'sprites/enemy_worm_head_mech.png',frames:1},
  sporeM:{file:'sprites/enemy_drone_mech.png',frames:1},
  jellyM:{file:'sprites/enemy_gunship_mech.png',frames:1},
  dartM:{file:'sprites/enemy_missile_mech.png',frames:16},
  barnM:{file:'sprites/enemy_wallturret_mech.png',frames:1},
  splitM:{file:'sprites/enemy_minecarrier_mech.png',frames:1},
  miniM:{file:'sprites/enemy_mine_mech.png',frames:1},
  bossB:{file:'sprites/boss_mutterkern_body.png',frames:1},
  shellB:{file:'sprites/boss_mutterkern_shell.png',frames:1},
  nodeB:{file:'sprites/boss_mutterkern_node.png',frames:1},
  armB:{file:'sprites/boss_mutterkern_vein.png',frames:1},
  sclera:{file:'sprites/boss_mutterkern_eye.png',frames:1},
  iris:{file:'sprites/boss_mutterkern_iris.png',frames:1},
  bossM:{file:'sprites/boss_bastion_body.png',frames:1},
  pylon:{file:'sprites/boss_bastion_pylon.png',frames:1},
  lens:{file:'sprites/boss_bastion_lens.png',frames:1},
  reactor:{file:'sprites/boss_schwarmherz_reactor.png',frames:1},
  hoseSeg:{file:'sprites/boss_schwarmherz_hose.png',frames:1},
  valve:{file:'sprites/boss_schwarmherz_valve.png',frames:1},
  gem:{file:'sprites/pickup_credit.png',frames:4},
  capP:{file:'sprites/pickup_power.png',frames:1},
  capE:{file:'sprites/pickup_shield.png',frames:1},
  capR:{file:'sprites/pickup_rapidfire.png',frames:1},
  merchant:{file:'sprites/npc_quoll.png',frames:1},
  planet:{file:'sprites/title_planet.png',frames:1},
  expl:{file:'sprites/fx_explosion.png',frames:7},
 },
 // Hintergrund-Ebenen: 240 breit, nahtlos senkrecht kachelbar (far/mid 640 hoch, fg 960 hoch). far = weit hinten, fg = vor den Schiffen.
 backgrounds:{
  bio_far:'backgrounds/bio_far.png',
  bio_mid:'backgrounds/bio_mid.png',
  bio_fg:'backgrounds/bio_fg.png',
  mech_far:'backgrounds/mech_far.png',
  mech_mid:'backgrounds/mech_mid.png',
  mech_fg:'backgrounds/mech_fg.png',
  hive_far:'backgrounds/hive_far.png',
  hive_mid:'backgrounds/hive_mid.png',
  hive_fg:'backgrounds/hive_fg.png',
 },
 // Wand-Texturen: nahtlos kachelbar, 64x96. Licht und Kanten rechnet das Spiel darüber.
 textures:{bio:'textures/wall_bio.png',mech:'textures/wall_mech.png',hive:'textures/wall_hive.png'},
 // Soundeffekte: kurze Dateien (wav, ogg oder mp3).
 sfx:{
  shot:'sfx/shot.wav',hit:'sfx/hit.wav',boom:'sfx/boom.wav',boomBig:'sfx/boomBig.wav',coin:'sfx/coin.wav',power:'sfx/power.wav',hurt:'sfx/hurt.wav',scrape:'sfx/scrape.wav',buy:'sfx/buy.wav',no:'sfx/no.wav',tick:'sfx/tick.wav',warn:'sfx/warn.wav',clink:'sfx/clink.wav',node:'sfx/node.wav',open:'sfx/open.wav',regrow:'sfx/regrow.wav',charge:'sfx/charge.wav',laser:'sfx/laser.wav',shieldDown:'sfx/shieldDown.wav',shieldUp:'sfx/shieldUp.wav',lock:'sfx/lock.wav',overheat:'sfx/overheat.wav',split:'sfx/split.wav',revive:'sfx/revive.wav',bossDie:'sfx/bossDie.wav',respawn:'sfx/respawn.wav',homing:'sfx/homing.wav',eshot:'sfx/eshot.wav',ready:'sfx/ready.wav',pause:'sfx/pause.wav',start:'sfx/start.wav',
 },
 // Musik: nahtlose Schleifen. title=Titel, lv0..lv2=Sektor 1..3, boss=alle Bosse, shop=Händler, over=Game Over, win=Sieg.
 music:{
  title:'music/title.wav',lv0:'music/lv0.wav',lv1:'music/lv1.wav',lv2:'music/lv2.wav',boss:'music/boss.wav',shop:'music/shop.wav',over:'music/over.wav',win:'music/win.wav',
 }
};
