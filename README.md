# Biostorm

*Two pilots. One swarm. The last stand.*

A vertically scrolling co-op space shooter for the browser, in the spirit of the classic Amiga shooters.
Plain HTML/JavaScript rendered with PixiJS (WebGL), no build step. English by default, German available in the options menu.

### ▶ [Play now in your browser](https://kluceka1982.github.io/biostorm/)

## Play

Play online at **https://kluceka1982.github.io/biostorm/**, or download the repository and open `index.html`
in a browser (a double-click is enough).

- Menu: arrows / WASD / stick to choose, fire to confirm (shortcuts 1–4)
- **3** hosts an online game (shows a room code), **4** joins with a room code
- Pilot 1: WASD + Space, pulse bomb Left Shift, resonance E, dodge roll Q · Pilot 2: arrow keys + Enter / Num 0, pulse bomb Right Ctrl, resonance Right Shift, dodge roll / or Num 1
- Gamepads (Xbox, PlayStation, Switch Pro): analog stick (slight tilt = slow, Options → Stick dead zone) or D-pad, bottom button fires, B / ○ drops a pulse bomb, Y / △ or LB / L1 ignites resonance, LT / L2 is the dodge roll, Start pauses; rumble on hits, bombs and bosses (Options → Rumble: Off / Soft / Full)
- Mouse: click into the playfield to capture the mouse, move it to steer (never faster than with keys), hold left click to fire, right click for a pulse bomb, middle click (or the front side button) for resonance, rear side button for the dodge roll, Esc releases it and pauses. Options → Mouse control picks the pilot (Off / Pilot 1 / Pilot 2); solo and online it steers your own ship. Options → Mouse mode "Fire only" keeps steering on keyboard or gamepad while the mouse fires and bombs; Options → Mouse sensitivity sets how far the mouse has to travel (five levels)
- Every key and gamepad button can be rebound in Options → Key bindings (saved in the browser)
- Testing: open `index.html#debug`, then V/E on the title show the story prologue/epilogue, C the epilogue and end credits, 7/8/9/0 on the title start Brood Nest / The Abyss / Kerberos Station / Infested Core, 5/6 Comet Tail / Graveyard Fleet; `index.html#debug-unlock` also unlocks all badges and modes; in game 7 jumps to the boss, 8 ends the sector, 9 toggles invincibility, 0 adds credits and a bomb, B starts a bonus stage (press again for the next minigame), N ends it, L builds the next level section (corridor, gate) right away
- **Esc / P / Start** pause menu (paused for both players online) · **F** fullscreen · **M** music
- Options: controls, music and effects volume, fullscreen, graphics (Modern with light and bloom, or Classic), hit stop, camera sway, language (saved in the browser)
- Needs a browser with WebGL (any current desktop browser)

## Game

- Eight sectors on a star map: after every sector the pilots pick the next one, so each run takes its own path of four sectors to the core: Brood Nest (bio) → The Abyss (gas giant), Comet Tail (ice) or The Forge (lava moon) → Kerberos Station (mech), Graveyard Fleet (wrecks in the dark), The Maelstrom (black hole, gravity bends every shot) or Mirage Bastion (a fortress of holograms where only real things cast a shadow) → Infested Core (hive). Each run only some routes are open, and sectors you have never cleared stay hidden as shadows. Some map nodes carry an extra (more elites, denser swarms, faster fire, fewer capsules) for 10 % more credits
- Shared credits for both pilots, spent at Quoll the arms dealer between sectors
- After each boss a 60-second bonus stage: one of ten co-op minigames where objects fly in from the depths (Mode 7), with a medal and extra credits
- Each pilot picks a main weapon (plasma, lance, swarm needles) and up to three modules; fly close together in co-op for a link shot
- Every mini-boss has a co-op move: two pilots who work together open it up faster (solo stays possible)
- Replay value: local high scores (per mode and per bonus mini-game), 36 badges that unlock paint jobs, ship shapes and starting weapons in the hangar, three random contracts per run, boss rush and bonus arcade modes
- A run is saved at every dealer (Resume in the main menu); after game over you get 3 continues per run, which reset the score
- Flight school: a short playable tutorial, offered first in the main menu
- Co-op training (Extras): four co-op drills (double hit, hold and grab, bait and shooter, link as anchor) that also work solo
- Online: the guest reconnects automatically after a dropout, and a co-pilot can join a running solo game (pause menu → Invite a co-pilot; locally pilot 2 just presses fire)
- Every sector has two events (weather, light and a mechanic of their own), e.g. an ice storm, a blackout, a gas vortex or walls that squeeze with a heartbeat
- Every sector also has two co-op manoeuvres in flight that reward teamwork: hit both knots of a membrane at once, catch lightning in the energy link, open the bulkhead for your partner with crossed switches, carry the only lamp in a blackout, hold a forge press up while your partner grabs the glowing ingot, anchor your partner near the black hole. The old way stays open but is slower, and solo pilots get a stand-in
- Each sector ends with a boss that is beaten by tactics, not by shooting at it:
  Mother Core, Leviathan, Cryo Colossus, Anvil Lord, Bastion-7, Dead Admiral, Horizon Eater, The Many-Faced and Swarm Heart. Co-op helps, solo stays winnable.
- The finale boss, the Swarm Heart, fights in three phases with its own theme: an overgrown reactor, two halves joined by an arc, and the bare heart that only opens between beats while its tendrils grab a pilot

## Changelog

The version is shown in the main menu (`VERSION` in `js/core.js`). Every release bumps the patch number (0.3.3 → 0.3.4); the minor number (0.4.0) only goes up for big milestones.

### 0.6.62
- Mirage Bastion, solo only: two real plates of a holo wall never stand next to each other, scraping against them costs less shield, and the system crash has wider gaps with more time between rows. The laser gate inside the slalom is gone and five waves in the second half are smaller. Co-op is unchanged.

### 0.6.61
- Precursor Crypt, solo only: the round gates open wider, their emergency gap opens earlier and wider, and the time rune charges faster and keeps its charge. Getting crushed below a gate used to be the most common cause of death there. Five waves around the third gate and the narrow corridor are smaller. Co-op is unchanged.
- `tools/balance.mjs waves N` measures only the waves of one sector and lists deaths and damage by cause.

### 0.6.60
- Swarm Heart: being grabbed now clearly asks for a reaction. The tendril yanks the ship towards the boss, then the game slows down and the field goes dark until the pilot pulls (only until they have torn the armor open once). A ghost ship demonstrates the pull, cracks grow in the armor with rising tones, and gamepads rumble on the grab.

### 0.6.59
- Swarm Heart reworked ("Torn Apart", `js/heartrip.js`): its tendrils grab a pilot, pulling away from the boss tears the armor open. In co-op one pilot holds, the other fires into the wound; in phase 2 both pull the reactor halves apart until the arc snaps. Solo, the tendril snaps and the wound stays open for a few seconds.
- New attacks: spore rings with a gap, whipping arc ends, telegraphed tendril lashes and a final frenzy at 25 % energy. The three forms, the music, the sequence before the fight and the death scene are unchanged.

### 0.6.58
- The giant sword in the Forge is now part of the ground as well: it lies in the perspective of the floor, hardened slag covers its edges, grip and tip, and molten seams glow where metal meets crust. The four hammers follow the same perspective, and the blade flares up with every blow.

### 0.6.57
- Sarcophagus (Precursor Crypt), frozen beast (Comet Tail) and giant eye (Infested Core) are now part of the ground, like the ribcage in 0.6.56: they lie in the perspective of the floor and scroll with it. The beast is locked under the ice with only skull and horns breaking through, the eye grows out of the same biomass that covers the station, and the sarcophagus is half buried in moon dust and shattered slabs, with a broken lid whose upper half slides aside.

### 0.6.56
- The ribcage in the Brood Nest is now part of the ground: it lies in the perspective of the floor, scrolls exactly with it, sinks into the tissue, and its ribs and spine fade out irregularly instead of ending in straight cuts.

### 0.6.55
- Leviathan in Solo: the stranglehold window during the deep breath lasts 4 s instead of 3.4 s (`LEVI.breath.winSolo` in `js/levi.js`), which shortens the solo fight by about a quarter compared to 0.6.52

### 0.6.54
- Prologue and epilogue music flows without gaps: silent panels removed (only the twist keeps its silence), sustained pads across bar lines (`legato`) and per-song crossfades (`blend`, `blendOut`) in `js/audio.js`

### 0.6.53
- All bosses and mini-bosses have 25% less energy in Solo and Co-op Normal (`bossHp` and `miniHp` in `js/diff.js`); Co-op Hard is unchanged. `bossHp` now applies to Solo as well, on top of each boss's `soloHp`.
- Leviathan's gills keep their old toughness, otherwise they break one by one and block the stranglehold (`js/levi.js`)

### 0.6.52
- Developer intro: the workbench behind the studio logo is gone, bread and controller stand in front of black again (`js/intro.js`)
- Game over screen redrawn: the view out of a giant maw with both wrecks drifting past the infested planet, scores on an infested monitor (`js/endscene.js`, artwork in `js/endart.js`)
- Victory screen redrawn: the sun rises behind the dead planet, both ships fly laps of honour over a landing deck with a cheering crew
- Epilogue and twist panels redrawn: the Swarm Heart cracks open in its cavern, the infestation crumbles off Kerberos Station, sunrise over the gas giant, and a large spore whose eye opens (`js/story.js`)

### 0.6.51
- New title screen: the bridge of a derelict looks out on an infested planet with a living eye that follows the mouse and the menu cursor, with both ships from the hangar, drifting rocks, sinews and warning lamps (`js/titlescene.js`, artwork in `js/titleart.js`)
- New game logo with thorns, sinews, dripping slime and battered steel (`js/logo.js`), also on the loading screen, in the page header and in the credits
- Click screen "The swarm awakens" rebuilt as a lab with a creature in a tank that wakes up and cracks the glass; the developer intro now plays on a workbench (`js/intro.js`)
- All five prologue panels redrawn with larger, more detailed artwork; the epilogue uses the new station and gas giant (`js/story.js`, `js/storyart.js`)
- The artwork lives as swappable PNG files in `assets/title/`

### 0.6.50
- Swaying camera (`M7_SWAY` in `js/mode7.js`): the ground shifts sideways with the ships, banks into turns and tilts further at high scroll speed. Only the ground and the giant set pieces move; ships, walls, enemies and bullets stay exactly where they were, so aiming is unchanged.
- New option Camera sway (Off, Soft, Strong; default Soft, Off when the system asks for reduced motion). Derived from local state, nothing is synced online.

### 0.6.49
- Giant set pieces drift by deep below the ships, one per sector, between second 14 and 40 of the wave clock: beating ribcage (Brood Nest), whale (The Abyss), rotating docking ring (Kerberos), an eye that opens and follows the ships (Infested Core), a beast frozen in the glacier (Comet Tail), a battle cruiser breaking in two (Graveyard Fleet), a colossal sword under four forge hammers (The Forge), a planet torn to shards (The Maelstrom), a six-winged skeleton burning to ash (Solar Corona), a crawler with countless legs (Echo Grotto), an opening sarcophagus (Precursor Crypt) and a mask that is only a hologram (Mirage Bastion).
- Purely visual: no damage, no collision, dimmed so enemies and bullets stay readable (`VISTA_DIM`). State is derived from `G.wt`, so nothing is synced online. Drawing in `js/vista.js`, artwork in `js/vistaart.js`, files in `assets/vistas/`, preloaded per sector.

### 0.6.48
- The shield arc at the ship is twice as thick, slightly wider, has a bright core and a dark outline, and glows with modern graphics (`FB_ARC` in `js/feedback.js`)

### 0.6.47
- Power-up capsules are twice as large, with a clear symbol, a color and a name underneath (`js/pickups.js`)
- Capsules cycle through cannon, shield, rapid fire and bomb until someone collects them; the ring of light fills with the color of the next one. The content is locked as soon as a ship pulls the capsule in
- The weapon capsule cycles a little slower (1.6 s per weapon) and has its own shape; a cannon level lost by a downed pilot never changes
- Balance bot waits for the capsule it needs (`BAL_NOPICK=1` turns that off) and reports collected capsules by type

### 0.6.46
- Chain reactions happen about three to six times as often: more enemy types set them off, and enemies caught in a chain pass it on for up to three hops (at most seven per chain). Mini-bosses and bosses are still excluded.

### 0.6.45
- Shield display at the ship: an arc of ten segments below the stern in the pilot's color, flashing white on hits and pulsing red at 30 shield or less (`fbDrawShieldArc` in `js/feedback.js`)
- The side panels scale with the playfield on high resolutions (`sideScale` in `js/core.js`, `--ss` in `css/style.css`); the help line and the fullscreen button grow as well

### 0.6.44
- All twelve sectors now have their own scroll speed curve (`FLIGHT_PACE` in `js/flight.js`): the current in the Abyss, a race beside the Armored Train, three pumping surges in the Infested Core, stretched time at the Singularity, a stuttering image in the Mirage Bastion and more
- Credit chains in every sector, about the same value per sector everywhere (150 to 200 credits if you catch them all)
- The scroll speed always drops to normal when a barrier is near or on screen, so no ship gets pinned at high speed

### 0.6.43
- All four weapon sounds (plasma, lance, needles, charge shot) are darker and about 3 dB quieter; the weapons stay distinguishable

### 0.6.42
- New fourth button: dodge roll (P1 `Q`, P2 `/` or numpad 1, gamepad LT/L2, rear mouse side button, own touch button). Short boost in the flight direction with a barrel roll and afterimages, invulnerable for 0.34 s, ready again after 1.6 s; not available in bonus stages. New flight school station
- Option "Inertia" (Off/Light/Strong): ships ease in and glide out. Online every pilot's own setting counts
- Visible thrust: the engine flame stretches when surging ahead and shrinks when braking, light threads at the wing tips on fast swings
- Grazing: enemy bullets that miss by a hair give sparks, a sound and a little Resonance
- The Brood Nest changes its scroll speed along the wave clock (rush before narrow passages, calm before the mini-boss) with speed lines, and has credit chains in risky spots. All values in `js/flight.js`
- New effects `roll`, `graze`, `rush`, `coinRow`; `tools/balance.mjs` knows `--sectors N`, `BAL_NOROLL`, `BAL_DRIFT`, `BAL_NOPACE`

### 0.6.41
- Sound effects now play through Web Audio (`playBuffer` in `js/audio.js`): frequent combat sounds vary slightly in pitch and volume (`SFX_VARY`), sounds with a position are panned left/right (`sfx(name, big, local, x)`, also online), and everything shares one limiter (`buildOutput`), so dense fights no longer clip.
- Double-click gets the same path: effects are packed into `assets/packed-sfx.js` by `tools/pack.mjs`. Only the music keeps bypassing the limiter there, because browsers mute it otherwise.
- The music steps back for boss entrances, pulse bombs, phase changes and a lost ship (`MUS_DUCK`).
- Effect levels rebalanced using what is actually heard in full bot runs (targets above `SFX_TRIM`): ricochets, the most frequent sound, about 5 dB quieter, kills about 2 dB louder. `measureSfx` in `tools/export.js` now measures K-weighted 200 ms loudness.
- Every main weapon has its own firing sound, as do the charge shot, elite kills, chain reactions and the end of a wave: new effects `shotLance`, `shotNeedle`, `shotCharge`, `killElite`, `chain`, `waveEnd`.
- Each effect file is downloaded once instead of four times: 5.5 MB instead of 21 MB before the start.

### 0.6.40
- Combat impact (`js/impact.js`): short hit stop on big kills, elites, destroyed boss parts, opened weak spots, phase changes, mini-boss kills and pilot deaths (0.045–0.16 s with minimum gaps, table `IMP_STOPS`). Switch it off under Options → Hit stop; it starts switched off if the system asks for reduced motion. Online the host's setting decides.
- Kills in three sizes (`impTier`): small enemies pop in shot direction, big ones (radius ≥ 14 and base energy ≥ 6) add secondary blasts in the sector's own style, debris and a glowing scorch on the ground, elites a golden light cross.
- Own muzzle flash and impact for plasma, lance, swarm needles and the charge shot.
- Chain reactions: a big enemy damages up to four small ones nearby (`IMP_CHAIN`, `IMP_FRY`), never during boss or mini-boss fights. Clearing a whole wave of four or more ends with a light cross.
- New particle kinds `SCORCH` and `FLARE` and delayed effects (`pfxLater`) in `js/particles.js`; effect calls pass their screen position to `sfx()`.

### 0.6.39
- Xeno Archive under Extras → Achievements (`js/xeno.js`, texts in `js/xenotext.js`, English in the `Xenoarchiv` block of `I18N`): 57 enemies, 12 mini-bosses and 12 final bosses, each with picture, location, threat, kill count, a Border Guard report (typewriter with typing sound) and a radio call from Wolf or Raven. Tabs for enemies (Swarm, then per sector in map order), mini-bosses and final bosses (per map layer).
- Spoiler-free in three stages: unknown (static, `???`), sighted (black silhouette and name, from `xenoTick` over `G.en` on host and guest), killed (everything). Final bosses stay hidden until beaten; bosses and mini-bosses show their weak spot only after the first win. Sectors without any find appear as shadows.
- "Forms": base enemies collect their per-sector variant (N, A, K, F, W, X, Z, L, Y, U, T via `nestSpr`) on kill.
- Kills via `metaKill`/`metaBossDown`/`miniDown`, stored in `META.xeno`; online the host sends `['z', id, form]` so the guest's archive grows too. Old saves unlock retroactively from `META.secs` and `META.bosses`. Test runs, flight school and bonus arcade do not count.
- Badges "File closed: <sector>" for every sector once all its enemies, its mini-boss and its final boss are in the archive. Dev unlock reveals everything.

### 0.6.38
- Own boss theme for every final boss (`boss_<bk>`, `bossSong` in `LV`), defined next to its sector's instruments in the sector art files via `bossSongAdd()` (`js/audio.js`). Each theme is one song in three parts that rise with the boss phases (lurking, denser, everything; 140–168 BPM, at most +8 BPM per part); `stages` sets order and tempo of each part. At each phase threshold the boss file calls `bossSongStage(n)`, which cross-fades to the next part (`boss_x_2`, `boss_x_3`, each its own loop and WAV in `assets/music`). The guest follows via the snapshot. The shared `boss` theme stays as fallback (mini-bosses).
- Keys and lead sounds from the sector music: Mother Core (D minor, staring three-note motif, racing heart), Leviathan (C# minor, whale call, lightning), Bastion-7 (E minor with tritone riff, hydraulic press, klaxon), Cryo Colossus (F# minor, falling crystal line, frozen bars), Dead Admiral (Bb Phrygian, SOS bass, foghorn), Anvil Lord (E Phrygian, metal riff, double anvil), Horizon Eater (G Phrygian, chromatic fall, collapsing chords), Heliarch (E Phrygian major, organ chorale, organ tutti), Bell Worm (C# Phrygian, constant 144 BPM so the bell strikes in the grotto's 96 BPM beat), Obsidian Colossus (D Phrygian, battle chant, fist impacts), The Many-Faced (C minor, stuttering music box). New instruments via `INSTR_EXT` in the art files (`nestGaze`, `nestRace`, `abyssWhale`, `abyssBolt`, `kerbChug`, `rimeCrack`, `rimeFreeze`, `hulkMorse`, `hulkHorn`, `smeltStrike`, `spagDrop`, `glareTutti`, `howlKnell`, `cryptFist`, `masqBox`).
- Finale (`final1`–`final3`) rebuilt as an epic theme: big formant choir (`heartChoir`), choir singing the leitmotif (`heartVox`, reads the new melody event `c.ev` in `INSTR_EXT`), brass stabs with filter envelope (`heartBrass`) and timpani with rolls (`heartTimp`), `js/heartart.js`. The leitmotif (F–Gb–C–Db) is only hinted in phase 1, half sung in phase 2 and played in full with brass and lead in phase 3 (152/164/176 BPM). Sequence and song switch in `js/heart.js` unchanged.
- All themes within ±1.5 LU of the old boss theme.

### 0.6.37
- Three difficulty levels (`js/diff.js`, table `DIFF`): Solo, Co-op Normal, Co-op Hard. The level is fixed at the start of a run (`G.diff`, chosen via the new "Co-op difficulty" entry in the title menu and in Extras for Boss Rush/Bonus Arcade; online the host decides) and stays even if a pilot drops out; co-op moves still switch to their solo fallback live. Every file asks `diffK(name)` instead of counting living pilots.
- Solo slightly easier: 4 lives, wave fire rate ×0.9, the four slowest solo bosses (Cryo Colossus, Dead Admiral, Bastion-7, Many-Faced) and the Mirror Warden/Crystal Weaver mini-bosses lose about 20 % / 15 % energy.
- Co-op Normal: wave enemies ×1.3 energy, formations ×1.1 (they did not scale with the second gun before); bosses and mini-bosses unchanged.
- Co-op Hard: waves ×1.7 energy, ×1.3 fire rate, ×1.15 bullet speed, ×1.25 count; bosses ×1.45 energy, time windows ×0.8; mini-bosses ×1.25 energy; damage without the co-op move (boss `chip`, mini-boss `dmgK` < 1) halved; a shared pool of 5 lives (a death costs both), one rescue from the escape pod per sector, one continue, trader prices ×1.25, weapon pods only up to level 1. No friendly fire.
- Separate leaderboards per level (run and Boss Rush), bonus game entries marked Hard; new badges Baptism of Fire, Inseparable, Blood Pact and paints Ember Pact, Blood Moon. Side panel shows the level.
- `node tools/balance.mjs … --hard` measures co-op runs on Co-op Hard.

### 0.6.36
- Salvage (Graveyard Fleet bonus stage, `js/grave.js`, values in `RESCUE`, 60 s) rebuilt from hovering into towing: touching an escape pod hangs it on a tow line (pendulum physics, pod trails behind the ship); bring it into the bay of the salvage ship at the bottom edge (golden landing mark in the hull, the bay slides back and forth, guide beams rise while something is in tow). Mines from the depth (red jagged shadow) prefer taut lines: an impact on the line snaps it and the pod drifts free again; a hit on the ship snaps it too. Together heavy pods (double ring in both pilot colours) drift in as well: on one line they barely move and hold the ship on a short leash, two lines tow them (80 credits). Solo only light pods, more often. The Mode 7 camera slowly circles over the wreck field. Own wordless demo. Medal thresholds 35/60/76 %. Bot: ~68 % solo, ~73 % together (before 58 % / 54 %).
- Aurora Ride (Frost Trail bonus stage, `js/frost.js`, values in `AURORA`, 45 s) rebuilt from passive band-sitting into curtain surfing: finite curtains of light (wavy hem, light threads rising towards the horizon on a steep floor) drift in, split into 40 px fields. Gliding along the hem lights each field (small credit, once); when all fields from end to end are lit, the curtain flares and pays a bonus. Lit fields fade again after 2.4 s solo / 1.6 s together (flicker before), so a curtain must be surfed in one go; unlit fields show a dotted trail and arrow heads at the ends, an edge arrow announces new curtains. Together fields take the colour of the pilot who lit them; both inside the same curtain at once turns it golden and doubles it (also retroactively). Solo curtains are shorter. Comet shards with the red jagged shadow. The Mode 7 camera rolls with the wave under the ships. Own wordless demo (solo: surf end to end; together: from both ends to the middle, curtain turns gold). Medal thresholds 30/55/78 %. Bot: ~61 % solo, ~75 % together (before 72 % / 71 %, but passive).

### 0.6.35
- Spore Rain (Brood Nest bonus stage, `js/bonus.js`, values in `LASSO`, 45 s) rebuilt as a lasso hunt: swarms of glowing orbs drift down and sway, each wrapped in a golden lasso band. Flying a full circle inside the band closes the lasso (all orbs plus a bonus); flying into the swarm only touches single orbs for little value. The drawn arc glows in the pilot colour. Together the band is one shared lasso: it closes once both pilots' arcs cover the whole circle and each drew at least 30 % (fastest: opposite directions, one half each). Spores still fall from the depth (red spiked shadow, partly onto lasso bands) and sprout short-lived poison fields. The floor breathes with a double heartbeat (new optional `tilt` in `cam(bo)`, `js/mode7.js`). Own demo (ghost circles a swarm, two ghosts close it from both sides). Medals 40/60/82 %, bot 71 % solo / 78 % duo (before: 100/100 %).
- Debris Field (Brood Nest and Kerberos bonus stage, values in `SCRAP`, 45 s) rebuilt around the tumbling boss wreck in the depth; the Mode-7 camera rolls with its tumble and jolts when it cracks. Each crack throws a fan of credit shards in high arcs onto a row of landing marks (chain line shows the order); landed shards lie briefly, then shatter; a fully salvaged fan pays a bonus. Solo: a tractor tail behind the ship catches along its path and the shards land one after another (sweep the row). Duo: an elastic salvage net between the ships catches everything landing on it; fans are wider and land almost at once, the row's ends carry the pilot colours, the net turns red under tension and snaps beyond 340 px. Hazards: wreck chunks from the depth and big parts tumbling across the field after a red warning row. Medals 32/52/80 %, bot 65 % solo / 74 % duo (before: 99/62 %); without the net the duo bot drops to 23 %.
- Balance bot (`tools/bonusbot.mjs`) knows lasso circling, net spanning and row hazards.

### 0.6.34
- Ember Run (Forge bonus stage, `js/forge.js`, values in `GLOW`, 50 s) rebuilt from a ring game into a lava river: a glowing stream winds over the obsidian floor (fixed curve over the track distance, straight during the demo, curves grow and the river narrows over the stage) and flows toward the ships; the Mode 7 camera rolls into each bend and the floor speeds along. Credits only accrue while flying above the lava, which heats the ship (bar under the ship, overheating = tumble as on a hit); ice-blue cooling pools drift in along the banks (edge arrow before they enter, landing mark in ice blue, longer when solo) and cool you quickly. Lava fountains strike the river from the depth with the red jagged shadow. Together the leading ship casts a shadow cone in its pilot colour; inside it a ship even cools above the lava, so pilots take turns at the front. Own wordless demo (solo: dip into a pool; together: slip into the partner's shadow); demo targets may carry their own colour (`col`). Medal thresholds 30/50/68 %. Bot: ~58 % solo, ~63–69 % together (before: 56 % / 48 %).

### 0.6.33
- Current Ride (Abyss bonus stage, `js/bonus.js`, values in `RIDE`, 60 s) rebuilt as a current band: a sideways current (60–95 px/s) pushes the ships, shown by drifting light streaks with arrow heads on the floor (`drawRideStream`, also readable in Classic); the Mode 7 camera rolls with it and the floor speeds up. Rings come as chains of 4–6 (`rideSpawn`) that drift with the current, at most 95 px apart, linked by a chain line; between chains the current flips. A fully flown chain pays a bonus (`rideChainStep`). Double chains (two lanes, marks in pilot colours together) keep the old pair rule: together each pilot through one lane, solo one is enough. Lightning pillars never strike where a ring is due (`rideBoltX`). Own wordless demo. Medal thresholds 40/65/90 %. Bot: ~85 % solo, ~79 % together (before 75 % / 69 %, but the pacing was flat).
- Sound Tunnel (Echo Grotto bonus stage, `js/echo.js`, values in `TUN`) rebuilt as a rhythm game in time with the bonus music (132 BPM from `SONGS.bonus`): rings arrive exactly on the beat (`tunRing`, flight 6 beats), marks pulse with a beat wave and show the last three beats as dots, each pilot's rings are linked by a chain line. Every hit plays the next note of a melody (`TUN_MEL`, `echoTone0`–`4` retuned to D major pentatonic), a miss restarts it and resets the multiplier. Solo: a ring every 2 beats, every beat from halfway (double tempo), a chord (`echoChord`, new sound) with bonus after every 4 hits. Together: a ring on every beat, alternating pilot colours (only counts for its pilot); consecutive hits by both strike a chord. The Mode 7 floor rolls in time (one swing per four beats) and kicks on every beat. Crystal shards land on the off-beat, often on the line between two rings, with the red jagged shadow. Own wordless demo. Medal thresholds 40/65/88 %. Bot: ~85 % solo, ~73 % together (before 78 % / 85 %).

### 0.6.32
- Solar Wind (Solar Corona bonus stage, `js/sun.js`, values in `SOLW`, 50 s) rebuilt from a ring game into sailing: every ship carries a sail of light whose fill (`bo.ft`, per pilot) is the drive. Golden gusts from the depth (landing mark, fall thread) swell the sail, otherwise it slowly slackens. The regatta course is a chain of light gates (two buoys with a light band, landing mark with closing brackets, dotted course line); passing between the buoys pays 1× to 3× depending on the sail, a missed gate costs wind. The side wind drifts the ships and turns every 5–7.5 s; the course tacks like sailing (far with the wind, short against it, always reachable at tempo 0). Together: slipstream, the ship close behind the other fills its sail by itself (light cone behind the leader). Solo the gusts swell the sail more. Solar flares from the depth show the red jagged shadow and never land on a gate or gust arriving at the same time. Mode 7 camera leans into the wind, the floor rushes faster with full sails. Own wordless demo. Medal thresholds 45/63/81 %. Bot: ~79 % solo, ~72 % together (before: 61 % / 56 %).

### 0.6.31
- Airlock Escape (Kerberos bonus stage, `js/bonus.js`, values in `LOCKS`, 50 s) rebuilt: corridor flight low over the deck (tilt 0.72, extra floor speed via the new optional `boost` in `cam(bo)`, `js/mode7.js`), ribs with red emergency lights rush past, the camera leans toward the next gap and jolts on every pass. The gap of the next bulkhead shows from the start as a light strip on the floor (`locksLane`, also a new demo kind `'lane'`), the one after it faintly behind; gaps jump at most 250 px between bulkheads (reachable at tempo 0), bulkheads with locks keep their gap nearer the middle. Locks glow and are shootable from the moment they appear; a dotted plumb line with a small mark shows where to stand. A shot counts if it was fired on the plumb line (the lock's position at firing time), fan shots included. A broken lock re-latches after a while (shrinking ring; solo 3.5 s, together 1.4 s); both broken at once opens the bulkhead. Together each pilot owns one lock in their colour, the other pilot's shots bounce off. Own wordless demo. Medal thresholds 25/42/66 %. Bot: ~46 % solo, ~61 % together (before: 23 % / 15 %).
- Shooting Gallery (`js/bonus.js`, values in `GALLERY`, 45 s) rebuilt: drones come in formations of five (row, arc, cross, wedge), staggered, each with landing mark, fall thread and chain line; decoys show the red jagged shadow. The multiplier is a chain of light in the HUD (`drawGalleryChain`): every hit adds a link up to 5, an escaped drone or a hit decoy costs one link instead of everything; a cleared formation pays a bonus and jolts the camera, which pans with the formation. Together the drones alternate pilot colours and only the matching pilot's shots break them. Own wordless demo. Medal thresholds 30/47/70 %. Bot: ~52 % solo, ~62 % together (before: 38 % / 50 %).

### 0.6.30
- Slingshot (Singularity bonus stage, `js/void.js`) rebuilt: every gravity well has a visible golden orbit (`SLING.orbit`); touching it locks the ship on and carries it around safely (the game moves the ship itself through the new optional `hold(bo, p, dt, c)` hook, called via `bonusHold` from `bonusStun` in `js/bonus.js`), star shards on the orbit are collected while circling. Steering outward releases the ship along the tangent (no button needed, works on touch); a dotted line in pilot colour previews the fling and highlights the orbit it would land on. Landing on another orbit pays a jump bonus. The pull now draws ships toward the orbit, never into the core; the core (red jagged rim) only hits when flown into directly. Rocks from the depth use the red shadow and fall thread. Together: circling the same orbit in opposite directions pays more per shard. Own wordless demo (catch, circle, fling to the next well; together counter-rotating), edge arrows for incoming wells, funnel grid and spiral arms in the floor, Mode 7 camera zooms in and rolls with the orbit direction. Medal thresholds 30/55/78 %. Bot: ~66 % solo, ~69 % together (before: 39 % / 46 %).

### 0.6.29
- Data Stream rebuilt as a data highway (`js/holo.js`, 50 s): five lanes on the floor, real packets arrive as trains of 3–4 down one lane, each with a strong shadow, landing mark, fall thread and chain line; the next train starts where the last one ends, one lane over. Fakes cast no shadow (sector rule), flicker, and only shatter in the last quarter of their flight, showing a jagged red shadow where the splinters land; some fall right beside a train's lane. Checksum as a visible data link between the ships: catching a packet in your own colour fills your half for 3.2 s, both halves full closes the checksum (bonus). Solo, two own packets fill it. The Mode 7 camera rolls with lane changes and jolts on a closed checksum. Own wordless demo (`demo(two)`). Bot: ~77 % solo and together (before 45 % / 32 %), medal thresholds 45/68/86 %.

### 0.6.28
- Bonus stages: shared signal system in `js/bonus.js` (landing mark `bonusMark` for good targets with shrinking ring and filling disc, jagged red shadow `bonusShadow` for dangers, fall thread `bonusThread`, chain line `bonusChainLine`, edge arrow `bonusEdgeArrow`, pilot colours `bonusPilotCol`, spawn cue `bonusCue`). Every game opens with a wordless demo (`drawBonusDemo`): a ghost ship with afterimages flies the core action along a dotted path, two ghosts in pilot colours when playing together (`demo(two)` per game, simple templates via `bonusDemoSimple`). The instruction line is gone, the game name stays as title. A hit now costs 10 % of the bonus credits (was 20 %). Games can add Mode 7 camera moves via `cam(bo)` (js/mode7.js).
- Tomb Shaft rebuilt (`js/relic.js`, 45 s): rune coins come as chains of six along a readable line, each with landing mark and fall thread, the next chain starts near the end of the last; a full chain pays a bonus, together the coins alternate pilot colours (own colour pays more). Spike stars never land on a coin arriving at the same time. The shaft rolls slowly (camera and wall frames), the camera dives in the last seconds. Medal thresholds 35/60/85 %.
- New measuring tool `node tools/balance.mjs bonus [id]` (`tools/bonusbot.mjs`): human-like bot (0.45 s reaction) plays the bonus stages solo and together. Tomb Shaft: ~71 % solo (silver), ~85 % together (before: ~25 %).

### 0.6.27
- The Many-Faced (Mirage Bastion boss) rebuilt in its own file `js/mirage.js` ("Shadow Bearing", moved out of `js/holo.js`, which keeps the masks/glitch look, the boss stage entry and the bearing beams; hooks via `BOSS_EXT.mirage` and `SEC_EXT` bot goals/dangers). Three phases by energy (`MIRAGE.st2` 60 %, `MIRAGE.st3` 25 %; energy is held at each threshold while the bodies merge and he screams a ring): 1 mask play (fan, scan bars with a gap, pixel rain; split into three bodies that swap places); 2 hall of mirrors (four bodies, scan bars come in pairs with offset gaps); 3 image decay (sinks lower, instead of swapping two bodies glitch-leap after their targets flicker and the real one's shadow moves ahead; a vertical cross scan sweeps the field leaving only a horizontal band free).
- New co-op move "Shadow Bearing": only the real body casts a long shadow (a dark band with moving light edges down to a silhouette spot on the floor, its side switching with each split). The closed eye only chips (`MIRAGE.chip`). Together: cross your bearing beams on the real body for 0.4 s, the mask falls, copies decay, eye open 5.5 s with full damage; crossing on a copy makes it shriek a bullet ring. Alone: stand in the shadow spot for 1.1 s (ticks per quarter, inner ring tightens) to pin him (no swaps or leaps while pinned), then the mask falls. The old charge-shot reveal is gone.
- Bot: alone ~107 s, together ~114 s; without the move ~570 / ~730 s; boss rush alone ~85–105 s, together ~96–110 s without Game Overs (before: 64 / 48 s, without the move 69 / 49 s).

### 0.6.26
- Obsidian Colossus (Precursor Crypt boss) rebuilt in its own file `js/obsid.js` ("Fist Trap", moved out of `js/relic.js`, which keeps the boss show entry and aura; hooks via `BOSS_EXT.obsid` and `SEC_EXT` bot goals/dangers/fire). The rune-stone sequence is gone; the four stones are now decoration that shows which side is bound. Three phases by energy (`OBS.st2` 60 %, `OBS.st3` 25 %; energy is held at each threshold while he roars and the fists tear free): 1 watch (single fist slams with a red fall lane and a shrinking ring at the impact point, eye salvos, rune rings with a shifting gap); 2 quake (double slam, every impact also throws a shard ring whose gap points at the hunted pilot); 3 decay (sinks lower, fist sweep across the field after a blinking warning band, bound fists spit shards upwards).
- New co-op move "Fist Trap": after a slam the fist stays lodged in the floor and its knuckle rune glows; hits on it (fixed `OBS.crack`) bind the fist with burial wrappings. Both fists bound at once = he kneels, mask open (5 s together, 6 s alone, full damage). Together the fist hunts one pilot and only the partner can break its rune (rune glows in the partner's colour), bound fists hold 5 s and the other fist immediately hunts the shooter, so the roles swap; alone you break it yourself and a bound fist holds 7 s. Without the move shots on the closed mask only chip (`OBS.chip`). Lodged and bound fists no longer block shots.
- Bot: alone ~89–96 s, together ~88–118 s; without the move alone ~415 s, together ~436 s; boss rush ~139 s alone, ~117 s together (before: 80 / 46 s, boss rush 80 / 74 s). Bullets near a still pilot ~3.2 / 5.3 / 4.9 per s by phase (before ~2.4, rage ~4).

### 0.6.25
- Bell Wyrm (Echo Grotto boss) rebuilt in its own file `js/bell.js` ("Clapper Strike", moved out of `js/echo.js`; hooks via `BOSS_EXT.bell` and `SEC_EXT` bot goals/dangers). Three phases by energy (`BELL.st2` 60 %, `BELL.st3` 25 %; energy is held at each threshold while the bell drones): 1 tolling (song and pause, ring waves on the toll, shard fans, sonic beam); 2 canon: ring waves get a gap aimed at a safe spot next to the marked pilot and echo back from the side wall with the gap in the same place (`echoWaveAdd` now takes an optional gap), ceiling shards fall after a two-beat warning lane; 3 death knell: the bell sinks and swings wide, tolls on every beat during the song, the head lunges across the field after a dotted warning trail.
- New co-op move "Clapper Strike": a clapper hangs below the bell and swings with the 96 BPM beat, reaching its outer point on every beat (alternating left/right). While out there its outer face glows; one hit per beat adds momentum (arc of dots shows the swing). Full swing strikes the bell: big toll, enemy bullets nearby shatter, bell open with full damage (4.5 s together, 4.8 s alone). Together only alternating pilots count (ring in the colour of the pilot whose turn it is) and momentum fades faster; alone every push counts and it swings longer. Without the move only the glowing cracks in the song's pause take a small chip (`BELL.chip`). New sound `clapper`.
- Bot (balance.mjs boss 9): alone ~110 s, together ~90 s; without the move ~620 s / ~750 s; boss rush alone ~90 s, together ~120 s.

### 0.6.24
- Heliarch (Solar Corona boss) rebuilt in its own file `js/helio.js` ("Mirror Burn", moved out of `js/sun.js`; hooks via `BOSS_EXT.helio` and `SEC_EXT` bot goals/dangers). Three phases by energy (`HELIO.st2` 60 %, `HELIO.st3` 25 %; energy is held at each threshold while he rears up): 1 drink and burn (rings, sun drops from the trunks, burning beam); 2 corona: flame arcs rise from the bottom edge near a pilot (glowing feet and a dotted path first), denser rings, faster beam; 3 sun storm: he sinks lower, eruptions sweep the field at the start of a drink phase (only rock shadows protect, never at the same time as the beam), spiral salvos, two arcs at once.
- New co-op move "Mirror Burn": two sun mirrors float in the lower field. Hits turn a mirror step by step toward the solar heart; aligned, it gleams white and a dotted light trail leads to the heart. A burning beam that hits an aligned mirror is thrown back: sunstroke, heart open (6.5 s together, 7 s alone, larger hit zone, full damage). A crooked mirror gets warped away by the beam. Together the sun wind keeps turning the mirrors away and the hunted pilot is blinded (his shots glance off while the beam burns), so one aligns while the other lures. Alone an aligned mirror locks in for 4 s. Without the move only the vent facing away from the beam takes a little damage (`HELIO.chip`). The trunks are no longer boss parts.
- Fairer burning beam: it follows the hunted pilot at 110–140 px/s at the ship (ships fly 190–230), aims slower during its warning and deals 16 instead of 24 per hit; this was the cause of the co-op Game Overs in the boss rush. Shield rocks moved to the edges (cover from beam and eruptions). The guest draws the beam from its stored end point and the mirror state from the snapshot.
- Bot: alone ~104 s, together ~103 s; without the move Game Over (alone ~165 s, together ~210 s survived); boss rush alone ~90 s, together ~98 s without Game Overs in the corona (before: 81 / 50 s, no move needed; boss rush together 2 of 4 runs ended there).

### 0.6.23
- Horizon Eater (Singularity boss) rebuilt in its own file `js/horizon.js` ("Focal Point", moved out of `js/void.js`, which keeps the sector gravity incl. the swirl of its bullets; hooks via `BOSS_EXT.horizon` and `SEC_EXT` bot goals/dangers). The orbiting anchors are gone. Three phases by energy (`HOR.st2` 60 %, `HOR.st3` 25 %; energy is held at each threshold while it roars and the lens reseals): 1 accretion (double spiral, ring, curved aimed salvo with glowing path, hunting small holes, suction pulses); 2 tidal pull (gravity-wave rings whose gap shifts from wave to wave, faster holes, stronger swirl); 3 collapse (sinks lower, a growing black event horizon that hurts on contact, tidal threads shooting up from the floor after a warning line, four-armed spiral, wandering focal points).
- New co-op move "Focal Point": the gravitational lens still deflects every shot (a grazing shot only chips `HOR.chip`). Two golden focal ellipses glow on the floor under the boss; shots fired from inside one are bent in a golden arc into the eye and fill that half of the lens. Both halves glowing at once shatter the lens (eye open 4 s together, 5.5 s alone, full damage). Together the halves must be lit by different pilots and glow only 1.4 s after filling; alone a full half keeps glowing 3.6 s, enough to fly to the other focal point.
- Bot: alone ~102 s, together ~91 s; without the move alone ~360 s, together ~480 s (before: 62 / 47 s). Bullets near a still pilot 0.95 / 1.4 / 1.9 per s by phase (before 0.8, rage 1.45).

### 0.6.22
- Dead Admiral (Ship Graveyard boss) rebuilt in its own file `js/admiral.js` ("Crosslight", moved out of `js/grave.js`, which keeps the darkness overlay and the stateless wreck effects; hooks via `BOSS_EXT.admiral` and `SEC_EXT` bot goals/dangers). Three phases by energy (`ADMIRAL.st2` 60 %, `ADMIRAL.st3` 25 %; energy is held at each threshold while the fog horn sounds and the turrets rebuild): 1 broadside (turrets, broadsides, aimed salvos, salvage drones); 2 dead fleet: ghost ships glide across the field firing downward, their lane shown first as a chain of green running lights, plus drifting mines; 3 sinking: the hull drops lower, the lights fail every 9 s, wreckage falls on warning circles, boarding pods dive.
- New co-op move "Crosslight": every pilot carries a searchlight (no more lamp swapping). The dead heart wanders between six spots on the hull; one beam on it only lets a fraction through (`ADMIRAL.old`), two beams fill a white ring in 0.6 s and blast the armour plates open (heart open 5 s together, 6 s alone, full damage). Alone a flare buoy drifts across the field; four hits ignite it and it aims its own beam at the heart for 5 s.
- Bot: alone ~118 s, together ~100 s; without the move alone ~690 s (Game Over in half the runs), together ~240 s; boss rush ~123 s alone (before: 62 / 42 s, boss rush 78 s).

### 0.6.21
- Anvil Lord (Ember Forge boss) rebuilt in its own file `js/anvil.js` ("Hardening Crack", moved out of `js/forge.js`; hooks via `BOSS_EXT.anvil`, `SEC_EXT` bot hooks, `tools/balance.mjs`). Three phases by energy (`ANVIL.st2` 60 %, `ANVIL.st3` 25 %; energy is held at each threshold while he roars and re-forges his armour): 1 forge (spark rings, lava arcs, fire pillar); 2 hammer blows: a hammer arm tears loose, a warning ring follows the marked pilot and locks shortly before the strike, then a shock ring with a gap and a pool of embers that burns for 5 s; 3 white heat: molten iron pours down five channels with one free lane (dashed warning first), the columns under the valves always stay clear; together both hammers strike at once.
- New co-op move "Hardening Crack": hits heat the armour (a ring of twelve ember dots fills), full heat makes it glow white (2.6 s together). Only a steam valve that bursts during the white glow quenches it: the armour cracks and the core lies open (4 s together, 7 s alone). Together a valve whistles when its pressure is full and stays armed for 3 s (hits in the first 0.8 s glance off so shots already in flight do not burst it); the pilot who bursts it must not be the one who made the armour glow (smith and quencher). Alone the valve bursts as soon as its pressure is full, fills faster, and the white glow lasts 3 s, or 6 s if a charge shot made it glow. Steam without white heat only cools the armour. Without the move only slag chips off (`ANVIL.chip`).
- New generic bot hook `SEC_EXT[].botFire(p, frame)` in `tools/balance.mjs`; `BAL_NOCOOP=1` is read via `window.BAL_NOCOOP`. Hammers never aim at the valve columns.
- Bot: alone ~118 s, together ~114 s, without the move alone ~260 s, together ~370 s; boss rush ~101 s (before: 85 / 79 s, boss rush 71 s, no move at all).

### 0.6.20
- Bastion-7 (Kerberos Station boss) rebuilt in its own file `js/bastion.js` (moved out of `js/boss.js`/`js/render.js`; hooks via `BOSS_EXT.bastion` and `SEC_EXT` bot goals/dangers; `drawBastionMech` stays in `js/render.js`). Three phases by energy (`BAST.st2` 60 %, `BAST.st3` 25 %; energy is held at each threshold during a power surge): 1 siege with salvos and pylon shots; 2 barrage: mortars with warning circles and a laser fence sweeping down with one gap; 3 unleashed: it drops closer, swings faster and sweeps a sustained beam (limited reach, safe band at the bottom).
- New co-op move "Short Circuit": two pylons on rails feed the shield ring with beams. A pilot flying into a beam makes the pylon glow (together 3.5 s, alone 5 s); only a glowing pylon can be destroyed. Both blown within the window (10 s) = meltdown: the core lies open for full damage (5.5 s, alone ×1.25 plus the solo energy discount). Without the move only the rotating ring gap lets 5 % damage through.
- Energy 260, alone ×0.69. Bot: alone ~111 s, together ~117 s; boss rush alone 115 s, together 116 s; without the move far over twice as long (before: 93 / 97 s). `BAL_NOCOOP=1` sets `BAST_BOT_OLD`.

### 0.6.19
- Mother Core (Brood Nest boss) rebuilt in its own file `js/mcore.js` (moved out of `js/boss.js`, hooks via `BOSS_EXT.mother` and `SEC_EXT` bot goals/dangers; drawing of body and eye stays in `js/render.js`). Three phases by energy (`MCORE.st2` 60 %, `MCORE.st3` 25 %; energy is held at each threshold while it shrieks with its lid shut): 1 single gaze plus fans; 2 double gaze (a second gaze at the other pilot right after the first, roles swap) and egg clutches that hatch into larvae (Brood Matron eggs); 3 it sinks lower and swings wider, spore rain with a gap, tendril lashes after a red warning strip, spore rings while the gaze burns.
- The four feeding strands now run from the body down into the nest floor and walls; their nodes are the solo lure. New co-op move "Lure and Shooter": while the gaze burns, shots flying into the beam evaporate and the lure's own shots evaporate on the eye; only the partner hits the eye from the side (blinking cyan ring). Solo replacement: stand so a node lies between you and the eye, the gaze burns it through (the node shields you), the core convulses and the eye takes full damage for 5 s (together 3 s, yellow ring). Without the move, shooting a node only makes it twitch for 1.3 s at ×0.3.
- Energy 360, alone ×0.43 (nodes have no solo discount, so you do not shoot your own lure by accident). Bot: alone ~75 s, together ~82 s, without the move alone ~156 s (2 of 4 game over), together ~213 s (before: 60 / 45 s).

### 0.6.18
- Cryo Colossus (Comet Tail boss) rebuilt in its own file `js/cryo.js` ("Pincer Heat", moved out of `js/frost.js`; hooks via `BOSS_EXT.cryo`, `SEC_EXT.botDanger`, `cryoBotGoal`/`cryoBotFire` in `tools/balance.mjs`). Three phases by energy with the energy held at each threshold while it roars and refreezes (`CRYO.st2` 60 %, `CRYO.st3` 20 %): 1 ice wall (icicles over the marked pilot, shard fans, frost nets from the vents); 2 glacier fists: an ice fist grows from a claw, a warning ring follows the pilot and locks shortly before the throw, the impact hurts nearby and bursts into a shard ring with a gap, the block lies briefly and shatters; 3 absolute zero: ice walls close in from both sides (`bossWall`), a frost breath sweeps from the hunted pilot's side to just past the middle after a dotted warning line and arc, icicle rows with one gap, both fists, rotating shard rings.
- New co-op move "Pincer Heat": two melt seams left and right on the ice shell fill with heat from the bottom up (cold blue → red → yellow, fixed pixels for Classic graphics). A seam only heats from its own side. When both glow at the same time the shell bursts and the core is open (4 s together, 5 s alone, timer bar). Together the two glowing seams must come from different pilots (a dot in the pilot colour shows who); alone a charge shot fills a seam at once and keeps it glowing for 4.2 s. Living frost vents cool the seams faster. Without the move the closed core only chips (×0.07). While the core is open it only throws fans and icicles. New sprite `boss_cryocolossus_fist.png`.
- Bot: alone ~100 s, together ~95 s, without the move alone >580 s (game over), together >430 s (before: 87 / 54 s).

### 0.6.17
- Leviathan (boss of The Abyss) rebuilt in its own file `js/levi.js` ("Choke", moved out of `js/boss.js`; hooks via `BOSS_EXT.levi`, `SEC_EXT` bot hooks, `tools/balance.mjs`; body still drawn by `drawLevi` in `js/render.js`). Three phases by energy with the energy held at each threshold while it rears up (`LEVI.st2` 60 %, `LEVI.st3` 25 %): 1 breathing (gills alternate, lightning over a pilot, bubble fans, gas bladders); 2 storm cloud: a lightning curtain across the whole width with one gap (two bright posts mark it while it flickers) and a tail lash along a red dotted warning line; 3 maelstrom: pull towards the maw, every enemy bullet curves into a spiral, two-armed spiral volleys from the maw.
- New co-op move "Choke": every 5.5–6.5 s it inhales (rings suck into both gills for 1.1 s), then both gills gape for 2.2 s (alone 3.4 s, thin bar). Break both inside the window, together by different pilots, and it chokes: maw open 5.5 s at full damage. Alone a gas bladder hangs beneath the far gill; its fireball rips that gill (low energy in the window) while you break the near one. Without the move only the old way remains: gills broken one by one open the maw for 2.4 s (alone ×1.6) at ×0.35 alone, ×0.15 together. Energy 350 (alone ×0.48). The gills' energy inside the window is fixed (not scaled by stage) and it almost stops swaying while it breathes, so a weaker cannon later in the boss rush can still break them.
- Bot: alone ~118 s, together ~97 s (before 78 / 50 s); without the move alone ~350–700 s, together over 900 s; boss rush alone ~89 s, together ~99 s.

### 0.6.16
- Mirror Warden (Mirage Bastion mini-boss) rebuilt in its own file `js/prism.js` (moved out of `js/holo.js`; hooks via `SEC_EXT`, `COOP_MINI.prism`, `tools/balance.mjs`). The whole body is now a mirror: every shot glances off and is reflected back at its shooter. Three phases by energy (`PRISM.st2` 60 %, `PRISM.st3` 25 %; energy is held at each threshold while it shrieks): 1 prism fans from a mirror plate; 2 refraction: three dotted warning lines, then three spectral beams whose outer rays rebound off the side walls; 3 the plate bursts into orbiting shards that catch shots and are flung at the hunted pilot (they regrow), and it leaps via glitches, its shadow showing the landing spot first (only the real casts a shadow).
- New co-op move "Crossfire": two facet lenses on the flanks blink and open in rhythm while the mirror plate glides from one lens through the middle to the other (both lenses are free only around the middle). A lens counts only when shot from its flank (shooter under or outside the lens). Together both pilots must hit their lens within 0.45 s; alone a struck lens stays cracked for 2.4 s (cracks plus a thin bar). Then the mirror shatters: open 2.6 s ×1.2 together, 3.4 s ×1 alone. Without the move the mirror only flickers after every third lens cycle for 1.8 s at ×0.45 (together ×0.3). Energy alone ×1.7, together ×4.2 (`PRISM.hp`/`duoHp` instead of `COOP_HP`). The solo charge shot is no longer needed.
- Bot: alone ~65 s, together ~67 s, without the move alone ~220 s, together ~250 s (before: 19 / 6 s, without the move 18 / 8 s).

### 0.6.15
- Ember Moth (Solar Corona mini-boss) rebuilt in its own file `js/moth.js` ("Shadow Play", moved out of `js/sun.js` and `js/coop.js`; hooks via `SEC_EXT`, `coopHit`, `tools/balance.mjs`). Three phases by energy with the energy held at each threshold (`MOTH.st2` 60 %, `MOTH.st3` 25 %, short rage): 1 sail flight (dust fan, antenna shots, swoop); 2 scale rain: wing beats shed burning scales that drift down and lie as ember patches (hurt over time, cancel any shadow on them, also on a shield rock); 3 plunge into the light (warning column, dives off the bottom and returns burning), then a ring of fire with a gap (two blinking marker rows show the gap first), faster sway, shorter openings.
- Her glowing sails swallow every shot; only in shadow does she fold her wings and expose her body. Together (coop move Shadow Cast, `COOP_MINI.moth`): one pilot stays close beneath her and must hold fire (muzzle light breaks the shadow) for 0.9 s; their own shots bounce, the partner hits ×2. Alone: she follows the ship's engine light, two shield rocks float in; lure her over one and she folds in its shadow for 2.4 s (shots from under the rock hit the stone, so step aside). Without either she only folds on a slow timer with reduced damage. Readable without text: sails darken with a growing shadow wedge, an eight-dot ring around the body fills, white weak spot and shrinking ring while folded (fixed pixels for Classic graphics).
- Alone (`MOTH.rock`): after folding in a rock's shadow she spits embers onto that rock as she reopens (`scorch` 5 s, no shadow), so the next lure must use the other rock. Without the move she folds every 14 s for 1.2 s at ×0.2 (×`COOP_OLD` together). The parasol's light lance (`js/coopfly.js`) no longer damages mini-bosses (it used to burn through the moth's phases).
- Bot (without level layout): alone 39 → ~64–76 s, together 67 → ~57–72 s; without the move alone ~180–219 s, together ~300 s (before: 37 / 197 s).

### 0.6.14
- Crystal Weaver (Echo Grotto mini-boss) rebuilt in its own file `js/weaver.js` (moved out of `js/echo.js`; hooks via `SEC_EXT`, `COOP_MINI.weaver`, `tools/balance.mjs`). Three phases by energy (`WEAVER.st2` 60 %, `WEAVER.st3` 25 %; energy is held at each threshold while it shrieks and shots bounce off): 1 swinging on its threads with cross threads and shard fans in time; 2 a radial web in front of its body reflects every shot except through one gap that sways in time beneath the lit prong, plus glue balls that slow you; 3 a thread snaps: it marks a spot with a warning trail, drops into the field, screams rings in time and leaves cocoons that hatch flutterers.
- Co-op move "Tuning Fork" is mandatory: the prongs light up in turn; hit the lit one, alternating left/right, standing on that prong's side (`side` 10 px). Together the hits must alternate between both pilots and a hit on the dark prong costs a chain link. Three hits shatter the shell (open 3.6 s, together ×1.6, alone ×3.2 damage). Without it the shell takes ×0.05 (together ×0.04). Energy alone ×2.2, together ×4.2 (`WEAVER.hp`/`duoHp` instead of `COOP_HP`). The prongs get a solid crystal rod, fixed and pulsing rings and light dots so they read in Classic graphics too.
- Bot: alone ~61 s, together ~72 s, without the move alone ~280 s, together ~290 s (before: 39 / 56 s, without the move 31 / 100 s).

### 0.6.13
- Scarab Warden (Precursor Crypt mini-boss) rebuilt in its own file `js/scarab.js` (moved out of `js/relic.js`; hooks via `SEC_EXT`, `COOP_MINI.scarab`, `tools/balance.mjs`). Three phases by energy (`SCARAB.st2` 60 %, `SCARAB.st3` 25 %; energy is held at each threshold while it shrieks): 1 rune beam that turns slower than a ship flies; 2 burrowing: a crack of light hunts a pilot under the floor, a red ring warns, then it bursts out with a shard ring and crawls back up; 3 wing cases spread, it hovers lower and a second beam sweeps the half opposite the hunted pilot.
- New co-op move "Obsidian Mirror": two mirrors with a pressure rune behind each. Standing on a rune charges its mirror (rune, conduit and mirror face light up, separate lit sprites so it reads in Classic graphics too). A beam that crosses a charged mirror lashes back into the rune disc: the beetle flips onto its back (open 3.0 s together ×1.6 damage, 3.4 s alone). Together a partner must keep standing on the rune; alone the rune charges after 0.35 s and holds 2.8 s (conduit lights go out as a timer). Without the move it only rears up after every second beam for 2 s at ×0.75 (together ×0.7). Energy alone ×0.82, together ×2.6 (`SCARAB.hp`/`duoHp` instead of `COOP_HP`).
- Bot: alone ~73 s, together ~86 s, without the move alone ~200 s, together ~185 s (before: 39 / 29 s, without the move 47 / 41 s). `tools/balance.mjs mini N` now skips the level-building parts before the mini-boss (like the dev jump), so mini-boss times are no longer distorted by all of them arriving at once.
- New sprites `miniboss_scarab_wing/mirror/mirror_lit/plate/plate_lit_relic`.

### 0.6.12
- Fire Roller (Forge mini-boss) rebuilt in its own file `js/roller.js` (moved out of `js/forge.js`; hooks via `SEC_EXT`, `js/coop.js`, `tools/balance.mjs`). Three phases by energy (`ROLLER.st2` 60 %, `ROLLER.st3` 25 %; energy is held at each threshold while it rears up): 1 rolling across the top, pillar of fire, short open seam; 2 lower and faster, alternating the pillar with a twin pour from both wheels while rolling (lane in the middle); 3 breaks loose: a glowing lane marks its path, it crushes straight down the field and rolls back, leaving a burning track (`trail`).
- Brake shoes are now mandatory: without them the seam only opens briefly after the pillar with damage ×0.15. Together each pilot hits one shoe while they glow (3 hits each, open 3.2 s); alone you hit both shoes yourself in the same, longer glow (3 hits each, open 2.4 s) and the roller almost stops while they glow. Hits on a dark or swelling shoe seal it. Energy alone ×1.2, together ×4.5 (`ROLLER.hpSolo`/`hpDuo` instead of `COOP_HP`).
- Measured with a scripted pilot that plays the move: alone ~40–60 s, together ~40–56 s, alone with only constant fire ~176 s. Bot (plays the move poorly): alone ~114 s, together ~75 s, together without the move ~119 s (before: 37 / 25 / 29 s).

### 0.6.11
- Event Warden (Singularity mini-boss) rebuilt in its own file `js/warden.js` ("Overload", moved out of `js/void.js` and `js/coop.js`), three phases by energy with the energy held at each threshold (`WARDEN.st2` 60 %, `WARDEN.st3` 25 %, short spasm): 1 Catch (swings, catches shots, throws them back as a fan, orbiters), 2 Tidal Pull (pulls ships in, the dividing line of the field tilts, throw-back as a two-armed spiral), 3 Collapse (sinks lower, two glowing accretion arms circle it and hurt on contact, halves drain faster, throws more often).
- Coop move Overload (`COOP_MINI.warden`): the capture field has two halves; each caught shot fills the half on its shooter's side (shooters on the seam fill nothing). A full half glows white and holds for a while (together 1.4 s, alone 3.4 s), then drains. Both full before the throw-back = overload: the core lies open for 2.4–2.6 s at full damage. Without it only the short vent after each throw-back (damage ×0.3 alone, ×0.15 together). Charged shots fill a lot. All markers are fixed pixels (readable in Classic graphics), no text.
- Bot: alone 37 → ~62 s, together 56 → ~56 s; without the move alone ~325 s, together ~363 s.

### 0.6.10
- Tow Cruiser (Graveyard Fleet mini-boss) rebuilt in its own file `js/tow.js` (moved out of `js/grave.js`), three phases by energy with the energy held at each threshold (`TOW.st2` 60 %, `TOW.st3` 25 %, short rage): 1 hooks as before; 2 wrecking ball: a wreck (`twreck`, unkillable, swallows shots) swings on the chain in wide arcs, its path shown beforehand as a blinking dotted arc, then hooks again; 3 the cruiser sinks lower, swings faster and further, throws hooks while swinging and calls boarders more often.
- The winch is armoured until it bursts open (green core + shrinking ring, also in Classic graphics): together by the tug of war (`COOP_MINI.tow`, partner must now hold the captured ship from close behind, `reach` 60, damage factor 1.6), alone by shooting the grabbed claw loose (3.2 s open). Hooks in flight are steel and bounce shots; they grab instead of ramming (`noRam` in `js/main.js`). Double throw aims both hooks at the same pilot, so the partner stays free. Energy alone ×1.7, together ×2.2 (`TOW.duoHp` instead of `COOP_HP`).
- Bot: alone ~64 s, together ~74–87 s, together without the tug ~158 s (before: 33 / 40 / 32 s).

### 0.6.9
- Brood Mother (Brood Nest mini-boss) rebuilt in its own file `js/matron.js` ("Brood Cycle", hooks via `SEC_EXT`, `js/coop.js`, `tools/balance.mjs`). Three phases by energy (60 % / 25 %; energy is held at each threshold while she shrieks, the open maw closes): 1 Brooding (as before: sacs at her flanks pulse in the beat, larvae, aimed shots), 2 Web (sacs pushed out on swinging tentacles, sticky web threads drift down the field and slow ships, own shots burn holes into them, egg clutches hatch into larvae), 3 Frenzy (faster beat, her shell cracks, she crouches, a red shadow marks the landing spot under a ship, leaps, gets stuck in the floor and her sacs glow at once). Coop move Pincer Grip stays and is now mandatory: without it only chitin chips off (`MATRON.chip`). Sac hit zone is the column below each sac (`matronSac`, `MATRON.arm.sacR`). Together: open 2.4 s at damage ×1. Bot: alone 43 → ~67 s, together 42 → ~67 s.

### 0.6.8
- Storm Ray (mini-boss of The Abyss) reworked into three phases in its own file `js/manta.js` (`MANTA` values, hooked in via `SEC_EXT`): glide (as before), dive (warning trail, dive at the pilot's position, three lightning pillars with ground markers, spark burst at the bottom) and storm (shock rings with a gap announced by two light marks, chain lightning between two chain rays that sinks down and breaks when one ray is shot). Energy is held at each threshold (surge, no phase skipping). From phase 2 on a double charge is needed: two bolts in a row (band together, lure twice alone) before the shell drops. The storm only rages while the ray recharges. The coop move code moved from `js/coop.js` to `js/manta.js`. Bot: alone ~67 s, together ~59 s, without the coop move not beatable.

### 0.6.7
- Tow Cruiser: a hook that has grabbed a pilot is now the weak spot instead of armoured (`TOW_CFG.grip` 0.35 → 1.5 alone, `gripDuo` 0.6 together so the tug of war stays the better way). The grabbed claw is drawn above the ship (ship hangs a bit lower) with a pulsing green glow, a shrinking ring of lights, cracks that grow with damage and sparks on every hit (`drawHookCaught`). Bot: alone ~35 s, together ~55 s.

### 0.6.6
- Tow Cruiser throws two hooks at once already below 80 % energy (`TOW_CFG.twin`, before: 50 %); shorter pauses still start at 50 %. Bot: alone ~40 s, together ~79 s.

### 0.6.5
- Acid Maw (Infested Core mini-boss) rebuilt in its own file `js/acid.js` (hooks in `js/sector.js`, `js/coop.js`, `tools/balance.mjs`). Three stages by energy (60 % / 25 %; a stage change closes the open maw, so no stage is skipped): 1 Hunger (sway, inhale with stronger pull, fan + two acid globs), 2 Molt (crawls onto a side wall, rotated, and sweeps an acid jet across the field; a gap at a fixed distance is shown as an arc beforehand, then returns to the top to inhale), 3 Frenzy (faster sway, weak constant pull, acid rain arcing onto marked spots every 3.2 s, corrosive puddles, larvae). New coop move "Jaw Lock" replaces "Choke": the maw is armored; while inhaling two jaw pincers glow and need damage; cracked they stay open for a moment, and with both cracked at once the maw tears open and takes damage (together: different pilots, shorter window; values in `COOP_MINI.maw`). Bot: alone 42 → 58 s, together 38 → 62 s.

### 0.6.4
- Glacier Crab (Comet Tail mini-boss, `js/frost.js`) reworked into three acts. Act 1: both claws are separate targets (`crabClawPos`, `crabHit`); the left sweeps a fan of ice shards, the right drives the crab down onto a pilot (lunge; a miss leaves it stuck and open). Breaking a claw opens the shell (both: longer), claws regrow. Act 2 (below 62 % energy): it burrows, a crack hunts the nearest pilot, glows and the crab bursts out there with a shard ring, then sits open. Act 3 (below 28 %): sideways charges across the field raining shards, panting open at the edge. A single opening never skips an act. Every slam grows ice pillars (`G.ob` rocks with `pil`) that block shots and paths and shatter when the crab charges through them. Values in `CRAB`/`CRAB_SEQ`.
- Co-op grip (`js/coop.js`) is now a race: the seized pilot freezes over `grip` s; if the partner deals `free` of the crab's energy in time, the grip breaks and the crab staggers open, otherwise the ice crushes the ship. Grip zone larger, two players get 2× energy instead of `COOP_HP`, other openings count `oldDuo`.
- New sprites: crab body without claws and separate claws (closed/open, `js/rimeart.js`). Balance bot knows the claws, the bait role and the burst/lunge danger. Bot: solo 34 → ~55–65 s, duo 46 → ~50–80 s.

### 0.6.3
- Armored Train (Kerberos Station mini-boss) rebuilt in its own file `js/train.js` (registers through `SEC_EXT`). Weapons per car, fired in turn (`TRAIN.cycle` 1.5/1.2/0.95 s per phase): engine = flame fan from the plough, car 2 = mortar (shells arc onto a marked target circle, blast radius + small ring), car 3 = wide downward barrage, last car = mines that skid into the field. Couplings are armored and only the rearmost one takes damage while the train is jammed (brake lights on the engine and the last attached car, now mandatory alone too; `COOP_MINI.train.holdSolo` 2.8 s). Each broken coupling derails the car behind it (tumbles burning down the field, contact damage, explodes at the bottom) and the rest speeds up (105/125/150 px/s). When the last coupling breaks, the engine becomes the mini-boss on its own: it turns its plough down, tracks a pilot, locks a warning track and rams down through the whole field, bounces back and lies open (glowing boiler) for 2.1 s. Bot: alone 34 → 57 s, together 46 → 67 s.
- Fix: credit gems left of the screen edge no longer crash the renderer (negative sprite index).

### 0.6.2
- Tow Cruiser (Graveyard Fleet mini-boss) throws more often and hits harder (`TOW_CFG` in `js/grave.js`): pause between throws 2.6 → 1.4 s (0.9 s below half energy), aim time 0.75/0.55 s, the hook leads the pilot's movement and steers in flight, below half energy two hooks at once (one per pilot, alone a fan). A hook that has grabbed a pilot only takes 35 % damage; pull faster (175 px/s) and stronger (34). Energy 85 → 120 (alone ×1.5 via `TOW_CFG.soloHp`), hook 7 → 10. Tug of war (`COOP_MINI.tow`): hold 1.6 s instead of 1.1 s while the winch keeps dragging both ships closer. Bot: alone 21 → 36 s, together 73 → 82 s.

### 0.6.1
- Loading screen (`js/loader.js`): the game scripts now sit in a `<template id="gameScripts">` in `index.html` and are inserted one after another as classic scripts, with a frame drawn in between, so the page no longer stays blank while ~2.5 s of sprites are generated. Then it waits for all image files and (at most 6 s) for sounds, generates any missing background, uploads all sprites plus the Brood Nest backdrop to the GPU and renders the title scene once behind the overlay so the shaders are compiled. Segmented progress bar weighted by the measured time per file (remembered in `localStorage`), status lines and rotating tips (EN/DE), then it fades into the click screen.
- `assets/packed.js` is only loaded for double-click (`file://`); online it is skipped (saves a 12 MB download and parse on GitHub Pages).
- While the trader is open, the backgrounds and wall of the sector chosen on the star map are uploaded to the GPU one per frame (`loadAheadTick`), so sector starts no longer stall. Pixi texture GC idle time raised to ~5 minutes.
- Tools (`starttest`, `balance`, `icons`) wait for the loading screen to finish.

### 0.6.0
- Milestone: the dark visual rework of all twelve sectors is complete. Every sector has its own enemy variant with its own kill effect (Brood Nest and Infested Core `N`, Abyss `A`, Frost Trail `K`, Ember Forge `F`, Graveyard Fleet `W`, Singularity `X`, Station Kerberos `Z`, Mirage Bastion `T`, Precursor Crypt `U`, Echo Grotto `Y`, Solar Corona `L`), reworked floors, walls, obstacles and mini-bosses, all twelve end bosses made more menacing, and new music for many sectors.

### 0.5.40
- New Echo Grotto music (`lv9`, still 96 BPM because `ECHO_BEAT` drives the sector, C# Phrygian, order 0-1-2-1-3, loop 70 s): dripping water with echoes, accelerating echolocation click trains that return as a quieter echo, a growling and breathing maw, distant wordless howls (sawtooth through formant filters), the deep bell on the one and a hollow melody in all parts. New instruments `howlDrip`, `howlClick`, `howlThroat`, `howlCry` via `INSTR_EXT` in `js/howlart.js`. Re-exported `music/lv9.wav`.

### 0.5.39
- Solar Corona looks more menacing: regular and sector enemies get the "sunblind" variant `L` (`js/glareart.js`, prefix `glare`): bleached bone and gold leaf (`RAMP.glareBone`/`RAMP.glareGold` in `js/sprites.js`), burnt-out eye sockets with molten gold tears, bone-spike halos. Skull bell, gold spear, reliquary with four skulls, plasma jelly with a drifting skull, sail moth with gilded eye wings, spot mine as an eye, comet spewer as a gilded death mask. Moving details via `glareFx` (gold tears, halo, rising motes). Kill effect "burn away" (`pfxAsh`, material `'ash'`): white flash, golden ring, bone shards (`debrisL`), rising gold leaf, pale ash.
- Ember Moth as a death's-head moth (`en_mothL`/`en_mothFoldL`, same size, hit zones and mechanics). Obstacles moved to `js/glareart.js`: shield rocks with bones of earlier shade-seekers, reliquary shrine, plasma gate between vertebra clamps. Heliarch slightly aligned: gold tears from the eye windows, bone horns and buttresses.
- Environment (`js/backgrounds.js`): darker plasma floor so the bright enemies stand out, black drain veins of the Heliarch (`sunDrain`) with pulsing nodes, sunspots as maws with pale teeth, drifting skeletons in the mid layer, cathedral wall with buttresses and pointed windows, bone spikes with gold tips at the edge. Base light from below slightly weaker.
- New music `lv8` "solar mass": 84 BPM, E Phrygian dominant, ~57 s loop; cathedral organ, humming choir with vowel formants, funeral bell, processional timpani and the roar of the star (`glareOrgan`/`glareChoir`/`glareKnell`/`glareDrum`/`glareRoar` via `INSTR_EXT`).

### 0.5.38
- Echo Grotto made more menacing: regular enemies (base and sector enemies) show the new variant `Y` "Blind Howlers" from `js/howlart.js` (prefix `howl`/`HOWL_`; `V` already belongs to the Singularity's `rockV`/`debrisV`): pale eyeless cave flesh with folds, maws with rings of glass teeth and a throat glowing to the grotto beat (`howlFx`), amethyst needles piercing the skin. Kill effect "last scream" (`pfxHowl`, material `'howl'`): pink flash, three sound rings, amethyst shards, pale chunks with a pink glow.
- Crystal Weaver (mini-boss) in the same style: dark bristled legs with knee thorns, larger crown, eight eyes above a maw, big serrated chelicerae; same size and hit zones. Bell Wyrm segments and head adjusted (pale flesh between the plates, eyeless head with glass teeth and glowing throat).
- Environment (`js/echoart.js`): geodes in the floor became maws with glass teeth (`echoMawPx`) and ring-shaped sound scars, rock slightly brighter; small maws in the wall, curved glass fangs as the edge foreground, crystal rocks with a maw. Re-exported `echo_far`, `echo_fg`, `wall_echo`, `obstacle_crystalrock*`, `boss_bellwyrm_*`, new `*_howler.png`.

### 0.5.37
- New Precursor Crypt music (`lv10`, 76 BPM, D Phrygian with A major as dark dominant, 4 parts 4+8+4+4 bars, loop about 63 s): stone gongs, a tolling death bell, a whispering choir from the walls, a bone rattle in 3-3-2 and a lament that turns into a war chant. New instruments `cryptGong`, `cryptToll`, `cryptWhisper`, `cryptRattle` via `INSTR_EXT` in `js/cryptart.js`. `assets/music/lv10.wav` re-exported.

### 0.5.36
- New Mirage Bastion music (`lv11`, 104 BPM, C minor with raised B and Phrygian D flat, order 0-1-2-1-3, loop about 65 s): synthetic machine choir with sliding vowel formants that breaks off and stutters every other bar (`masqVox`, `masqVoice`), clockwork tick-tock with balance-wheel clonk and winding ratchet (`masqTick`), glitch beat with 32nd-note retriggers and tape stop (`masqStutter`); middle part briefly turns to A flat major. Instruments via `INSTR_EXT` in `js/masqart.js`. `assets/music/lv11.wav` re-exported, loudness matched to `lv7`.

### 0.5.35
- Precursor Crypt reworked in the style of the Obsidian Colossus: normal enemies (base and sector enemies) show the new variant `U` ("the Bound", `js/cryptart.js`, prefix `crypt`): cracked obsidian leaking rune light, yellowed burial linen (`RAMP.relicLinen`), glowing eye slits; obelisk with a bound corpse in a niche, masks with chin wrap and light tears, statues with crossed arms and splinter crown. Animated linen ends and soul sparks (`cryptFx`). Kill effect "crumble" (`pfxCryptDust`, material `'dust'`): obsidian splinters, linen scraps, grave dust, a rising soul.
- Environment (`js/relicart.js`): floor plates now 40×40 (seamless), glass-like fracture network with rune light, rare open graves with a bound corpse (`relicMummy`), precursor skulls in the moon dust; floating splinters in the mid layer; burial niches in the wall; splinter teeth and hanging linen at the edge pillars. Obsidian rocks with glowing fractures, the big one with a corpse trapped in the glass; canopic urn with skull lid.
- Scarab Warden: rotting precursor skull grown into its back, mandibles, five-spike splinter crown, linen-wrapped legs (same size, hit zones and mechanics). Obsidian Colossus slightly aligned: linen-wrapped fists and a linen sash across the chest. Re-exported `*_bound`, `*_relic`, `boss_obsidian_*`, `relic_*`, `wall_relic`.

### 0.5.34
- Mirage Bastion looks more menacing: regular and sector enemies get the "masqueraders" variant `T` (`js/masqart.js`, prefix `masq`): porcelain masks with slanted eye slits, violet facets with magenta seams, glitch-torn rows (`masqTorn`), moving details via `masqFx`. Kill effect "derez" (`pfxDerez`, material `'derez'`): scanline flash, rows sliding apart in magenta/cyan, rising light pixels, porcelain shards (`debrisT`). Broken statue heads `rockT`/`rockXLT` (`ROCK_KEY.holo = 'T'`), Mirror Warden `en_prismT` (96×88, same hit radius, six legs, horns, mirror-shard halo).
- Environment (`js/backgrounds.js`): rare face reliefs in the floor, faces on holo panels, mask gallery in the wall, camera eyes on the edge struts (`bgMaskFace`). The Many-Faced's side faces now in porcelain with the same slanted stare. New PNGs `sprites/*_masked.png`, re-exported holo backgrounds/wall and boss body.
### 0.5.33
- Infested Core reworked in the style of its enemies (v0.5.21) and obstacles (v0.5.24): floor (`hiveFar`/`hiveFlesh`/`hiveEye` in `js/backgrounds.js`) now mostly overgrown (`HIVE_FLESH` 0.52) with swollen core-violet skin, bruises, veins, yellow pustules with a faint glow, pus pockets with larvae and slit eyes; thick veins with pustule knots and a violet slime film on the hull plates. Mid layer: violet tendrils with pustules, rib bases in a round flesh sleeve, violet haze. New wall (`wallHive`) and edge foreground (`fgHive`: tentacles with suckers, struts tied with flesh bands).
- Mini-boss Acid Maw redrawn in `js/nestart.js` (`nestMawShape`, sprite 76×64 instead of 60×50, body about the size of the unchanged hit circle): bloated sack with ingrown rust plates, five yellow eyes, round maw with two rows of needle teeth (acid inside when open), two pairs of spider legs, horns, back spikes and tentacles with suckers. Animated pustules, blinking eyes and acid drips (`nestMawFx`).
- New Infested Core music (`lv2`, 92 BPM, F Phrygian like the finale, loop about 63 s): wet stumbling heartbeat, breathing station, squelching, lurking low melody. New instruments `nestHeart`, `nestBreath`, `nestSquelch` via `INSTR_EXT` in `js/nestart.js`. Re-exported `hive_*`, `wall_hive`, `miniboss_acidmaw*`, `music/lv2.wav`.

### 0.5.32
- Graveyard Fleet music (`lv5`): a melody in all four parts instead of only the middle one, lead louder via the new per-song factor `leadK` in `SONGS` (`js/audio.js`), chains quieter (`MIX.hulkChain`). `assets/music/lv5.wav` re-exported.

### 0.5.31
- New, menacing music for Station Kerberos (`lv1` in `js/audio.js`, 132 BPM, E minor against B flat, four parts in the order 0-1-2-1-3, loop about 58 s): chains dragged across steel (many short bandpass clicks with their own pitch, slowing down), groaning hull (two detuned low sawtooths sliding down plus stuttering noise bands), hydraulic press on 2 and 4 (thud, inharmonic steel partials, steam hiss), tritone klaxon in the middle part, double kick and 16th bass. New instruments `kerbChain`, `kerbCreak`, `kerbPress`, `kerbKlaxon` via `INSTR_EXT` in `js/kerbart.js` (levels in `MIX`). `assets/music/lv1.wav` re-exported, loudness matched to `lv6`/`lv7`.

### 0.5.30
- New, menacing music for the Graveyard Fleet (`lv5` in `js/audio.js`, 84 BPM, B♭ Phrygian, four parts, loop about 57 s): a funeral march of deep hull impacts with inharmonic metal overtones ringing in the reverb, chains dragged across steel and a heavy chain falling every four bars, groaning and creaking hull steel (very low sawtooth pulses through a narrow, wandering band-pass, sometimes a high metal squeal), and a muffled SOS beacon. New instruments `hulkHull`, `hulkChain`, `hulkCreak`, `hulkSignal` via `INSTR_EXT` in `js/hulkart.js` (levels in `MIX`). `assets/music/lv5.wav` re-exported.

### 0.5.29
- Station Kerberos more menacing, in the style of Bastion-7. Enemies "Chain Hounds" as variant `Z` in the new `js/kerbart.js` (`headZ`, `segZ`, `sporeZ`, `jellyZ`, `dartZ`, `barnZ`, `splitZ`, `miniZ`, `en_turretZ`, `en_minerZ`, `en_mineZ`, `en_adroneZ`, `en_shieldmZ`, chosen by `nestSpr()` via `kerbOn()`; the Graveyard Fleet keeps variant `M`): dark gunmetal plates, three red sensor lenses, blades, saw teeth, hazard stripes, blue cooling slits; pulsing lenses in `kerbFx`. Kill effect `pfxShort` (material `'short'`): electric arcs, dying red lens flash, cold-glowing scrap (new debris field `hc` in `js/particles.js`), oil smoke. Environment (`js/backgrounds.js`): darker hull (`RGB.kerbHull`), red position lights, red emergency light pools, scorch marks, claw gouges (`kerbClaw`), darker girders, wall `wallKerb` with claw marks and red light strip, foreground grabber arms `fgKerb`. Obstacles: steel scrap chunks `rockZ`/`rockXLZ` via `ROCK_KEY.mech` (event debris was green bio rock before), ammo crate `cratemechZ`, serrated barrier link `gatemechZ`, serrated steel girders `kerbBlock`. Armored Train cars `en_trainZ`/`en_trainEndZ` with lens trio and serrated plough. Visuals only, same sprite sizes and hitboxes.

### 0.5.28
- Graveyard Fleet as a fleet of revenants. Enemies: new variant `W` ("revenants", `js/hulkart.js`, prefix `hulk`) for jelly, dart, pod, mini, the guest turret and the sector's salvage drone, dead turret (now a skull whose red eye lights up), drift mine, boarding pod and the Tow Cruiser mini-boss with its hook: rusted hulls with rust trails, burn holes, exposed ribs, dead pilots behind cracked glass, flickering amber lights, sparks and leaking air (`hulkFx`), picked by `nestSpr()` only there. Kills explode with rusted plates (`debrisW`), falling rust flakes and a brown rust cloud (`pfxRustBlast`, material `'rust'`). Environment (`js/backgrounds.js`): rust trails on the hull plates, the skeleton of a deeper wreck (keel and curved ribs) visible through the holes (`graveDeep`), rare dead spacefarers drifting in the mid layer (`graveCorpse`), portholes in the wall, torn cables in the foreground. Obstacles moved to `js/hulkart.js`: hull chunks with burn holes, exposed ribs and portholes, cryo pod with a dead sleeper, rusty girder. Dead Admiral lightly matched (rust trails on the hull, flickering amber lights; the green weak points stay the only green). Visual only: same sprite sizes, hit zones and tug-of-war mechanic. New swappable PNGs `sprites/*_revenant.png`.

### 0.5.27
- New, menacing music for The Maelstrom (`lv7` in `js/audio.js`, 72 BPM, G Phrygian, four parts, loop about 67 s): a deep drone sucked into the hole every two bars (filter opens, pitch slides down a semitone, abrupt cut-off), a distorted, stumbling heartbeat (second beat late or an extra beat in some bars), tidal noise falling inward, a high redshift tone gliding down over three bars, low dark sawtooth lead. New instruments `spagHeart`, `spagSuck`, `spagRush`, `spagShift` via `INSTR_EXT` in `js/spagart.js` (levels in `MIX`). `assets/music/lv7.wav` re-exported.

### 0.5.26
- The Maelstrom in the style of the Horizon Eater. Environment (`js/backgrounds.js`): near-black floor lit only by narrow accretion streams, stars torn into threads pointing up toward the hole, small maws with an orange photon ring; floating lens rings partly orange, debris stretched upward; foreground tentacles with suckers and glowing claws; darker glass wall with slit eyes. Obstacles (`js/sectorart.js`): black glass chunks pulled upward with a glowing underside, stasis pod as a claw cage holding a tiny maw, claw-post gate. Enemies "Devoured" as variant `X` in the new `js/spagart.js` (`sporeX`, `jellyX`, `dartX`, `splitX`, `miniX`, `en_orbiterX`, `en_lensX`, `en_riftX`, `en_collapsarX`, chosen by `nestSpr()` via `spagOn()`, tidal threads in `spagFx`), kill effect `pfxCrush` (material `'crush'`: implosion, photon ring, threads torn upward). Event Warden in black glass with glowing seams, claws and a half-open slit eye (open core stays bright); Horizon Eater armor one step darker. Visuals only, same sprite sizes and hitboxes.

### 0.5.25
- Comet Tail as "black ice". Environment (`js/backgrounds.js`): darker blue glacier floor with bottomless crevasses lit cold from below (`rimeGorge`), frozen creatures under the ice (ribs, claw legs, pale eyes, `rimeCorpse`), jagged fine cracks, floating ice needles, wall of black-ice facets with frozen bone splinters, foreground of curved ice fangs. New ramp `RAMP.rime` (`js/sprites.js`). Obstacles (`js/sectorart.js`, `rimeRock`): dark ice chunks with short thorns and glowing cracks, darker frozen cargo and jagged ice pillars. Enemies: new variant `K` ("the frozen", `js/rimeart.js`, prefix `rime`) for worm, spore, jelly, dart, pod, mini and the sector's splinter drone, frost spinner, mirror crystal, comet chunk and the Glacier Crab mini-boss (black-ice shell, needle crest, a frozen body stuck in its back), picked by `nestSpr()` only in the Comet Tail; frost breath, icicles and twitching cocoons via `rimeFx`. Kills there shatter into ice splinters, frozen chunks (`debrisK`) and frost dust (`pfxShatter`, material `'rime'` in `explode`). Cryo Colossus unchanged. Visual only: same image sizes and hit zones. New swappable PNGs `sprites/*_frozen.png`.

### 0.5.24
- Infested Core obstacles get the festering look of the Core enemies (`js/nestart.js`, sections 2c/3b): debris chunks (`rockK`/`rockXLK`, rock letter `K` via `ROCK_KEY.hive`) as rusted station plates swallowed by muted violet flesh (`RAMP.nestHive`) with a torn seam, a bent strut and pustules; the big chunk has a yellow slit eye that follows the nearest ship and blinks, pustules throb and slime drips (`nestRockFx`, hook in `drawObstacle`). Growth crate (`cratehiveN`) as a violet cyst in a burst rust ring, loot glow stays green. Barriers (`gatehiveN`) as a twisted muscle rope with per-link pustules, rust clamps and drips (`nestGateFx`, hook in `drawGate`); nerve cores (`gateCoreN`) stay bright pink inside a fleshy lid. Wrecks (`wreckN`) with hanging flesh. Visual only: same image sizes and hit zones. New swappable PNGs `sprites/*_hive_nest.png`.

### 0.5.23
- New, harder music for The Forge (`lv6` in `js/audio.js`, 126 BPM, E Phrygian, four parts with order 0-1-2-1-3, loop about 61 s): bellows swells, heavy forge hammers in a 3-3-2 pattern, palm-muted distorted riffs over a double kick, anvil hits on 2 and 4, choir and growling bass drone in the middle part, a lead-less finale. New instruments `smeltHammer`, `smeltChug`, `smeltBellows` via `INSTR_EXT` in `js/smeltart.js` (levels in `MIX`). `assets/music/lv6.wav` re-exported.

### 0.5.22
- The Forge in the style of its boss, the Anvil Lord. Environment (`js/backgrounds.js`): near-black obsidian floor with facets and ember seams in hot patches, wider lava rivers with drifting crust, obsidian thorn stars with glowing tips and upward shadows (`smeltThorn`), heavier smoke with red underglow and ash flakes, wall of dark rock plates with seeping ember seams and riveted iron bands, foreground of forged horns and hanging chains. Obstacles (`js/sectorart.js`): spiked obsidian chunks with glowing plate seams, crucible as crate, barrier of glowing chain links with spikes. Enemies: new variant `F` ("forge demons", `js/smeltart.js`, prefix `smelt`) for worm, jelly, dart, pod, mini and the sector's slag beetle, spark thrower, lava serpent and hammer drone, picked by `nestSpr()` only in The Forge; moving extras via `smeltFx`. Kills there burst in a rain of slag and sparks (`pfxSlag`, material `'slag'` in `explode`). Fire Roller in dark obsidian with glowing cracks and forged horns instead of sickle blades (brake blocks and hit zones unchanged); Anvil Lord one shade darker with more glowing seams. Visual only: same image sizes and hit zones; warning colours (spark thrower window, hammer strike face) stay bright. New swappable PNGs `sprites/*_forge.png`.

### 0.5.21
- Infested Core: the sector's own enemies get the festering look of the Brood Nest enemies (variant `N` in `js/nestart.js`, section 2b): host as a bloated tick with a pus window, scuttling legs and a feeding tube to the wreck (`nestUnder`), husk as a rusty box with flesh bulging from burst seams and a sick eye, hybrid turret overgrown by flesh roots with a throbbing tissue growth as weak point (`nestHiveTissue`, stays pink with red glow), parasite as a leech with a toothed mouth, nerve node as a folded ganglion (bright core stays the target) with nerve paths and sparks to its guard cells (`nestSynapses`), guard cells as pale phagocytes. Visual only: same image sizes and hit zones. New swappable PNGs `sprites/*_hive_nest.png`.

### 0.5.20
- The Abyss: the stretch after the mini-boss (Storm Ray) up to the Leviathan gets more level geometry (`BAU[1]` in `js/terrain.js`). A slalom of reef teeth starts right after the mini-boss and runs through the storm front (shallower teeth, depth 0.4, because gusts push the ships sideways), the cloud gorge (pinch with lightning barrier and gate) follows directly after the storm, and a deeper needle-reef slalom (depth 0.48) closes the section before the boss warning. Bot check (route through The Abyss): wall scrapes rise from almost zero to a noticeable amount, deaths in this section stay level solo; the bot only reacts to walls at its current position, so humans reading ahead should scrape less.

### 0.5.19
- Ink squid clouds in The Abyss now have an effect: inside a cloud a ship moves at half speed (`INK_SLOW_K`) and keeps the ink for 0.6 s after leaving (`INK_STICK`, `p.ink`, drips drawn on the ship), so the squid's follow-up aimed shot is harder to dodge. Clouds get a violet rim with drifting lights so they read against the dark background (also in Classic). Hook via `SEC_EXT` (`post`, `botDanger`) in `js/sector.js`; the balance bot avoids clouds.

### 0.5.18
- Leviathan (boss of The Abyss) in the Storm Ray's deep-sea look: skin one step darker (nearly black scales, fin membranes dark with teal rays only), the glow arcs above the eyes as rows of single photophores, a photophore row along the lower flanks, honeycomb electric organs on the temples (`LEVI_ORGANS`, built with `deepComb`; the two flank barnacle nests made room for them), tail vertebrae dark with one photophore each. In `drawLeviGore` the organs breathe slowly and flare fast and bright while lightning is charging (`b.bolts`), with sparks jumping across. Purely visual: hit zones, gills and maw unchanged.

### 0.5.17
- Explosion debris in The Abyss (e.g. a gas bladder bursting in its fire cloud) is now dark jelly shreds with the odd fading photophore (`SP.debrisA` in `js/abyssart.js`, file `sprites/fx_debris_abyss.png`, `PFX_MAT.deep.debris`) instead of the green flesh chunks. Purely visual.

### 0.5.16
- The Abyss environment reworked to match the Storm Ray: the cloud sea is nearly black with lightless chasms, teal only as thin current threads, rows of distant photophores, marine snow and rare deep violet lightning (`deepFar`). Floating layer: dark translucent jellyfish with a photophore rim and long threads ending in lures, plus single whip filaments with a glowing bulb (`deepMid`). Wall texture: black porous reef rock with honeycomb electric organs and photophores in the seams (`wallDeep`). Foreground: whip filaments with needle teeth, a photophore row and a lure (`fgDeep`). Drifting rocks (`rockD`/`rockXLD`, shared `deepRock`) as dark rock with glowing honeycomb organ, photophore arc and small needle teeth; pods as glowing eggs; crystal gates as needle-tooth barriers. Purely visual: hit zones and collisions unchanged.

### 0.5.15
- Basic enemies in The Abyss become abyssal deep-sea creatures in the style of the Storm Ray (new file `js/abyssart.js`, sprite variant `A`, files `sprites/*_abyss.png`): near-black skin, rows of photophores, needle teeth, pearl eyes. Gulper eel worm with a toothed maw and a swaying lure (head) and bone-ridged segments, needle urchin spore, dark translucent jellyfish with red organs, glowing rim and twinkling stinger beads, viperfish dart, spawn cluster pod with twitching glow-eyed embryos and toothy hatchlings, storm ray as a small cousin of the Storm Ray (honeycomb organ, cartilage rays, whip tail with lure), gas bladder with glowing veins and drifting stinging threads, spark jelly with electrode horns, wine-red vampire squid with webbed, spiny arms. Warning signals keep their colors (gas bladder core, spark jelly core, squid eyes). Kills in The Abyss dissolve into a dark ink cloud with fading lights (`pfxInk`) instead of an explosion. Purely visual: image sizes, hit zones and balance unchanged; other sectors keep their look.

### 0.5.14
- Storm Ray (mini-boss of The Abyss) reworked. Readable states without text: a crackling spark shell while protected (brighter and denser with charge, shots bounce off it with a flash), a new `arcReady` sound and pulsing electric organs once fully charged, feeler bolts reaching for the energy band (or, with the band off, a dashed ghost band between the two ships), shell flicker before the belly closes, `shieldDown`/`shieldUp` when it opens/closes. In co-op it is only vulnerable after lightning into the band (no more self-opening; `BAL_NOCOOP` makes it unbeatable). Solo "lure the lightning": stay under it briefly, a crosshair follows the ship and then freezes; dodge and the bolt grounds, opening the belly, stay and take the hit while it recharges shielded. New sprite (abyssal torpedo ray with frayed wings, cartilage rays with photophores, honeycomb electric organs, needle-tooth maw, pearl eyes, electrode horns, segmented barbed tail with forked stinger, whip filaments with lures; open: glowing organs, gill slits, gaping maw), body size unchanged. Hit zone is now a horizontal capsule matching the body (`MANTA_HX`/`MANTA_HY`, `e.hy` in `enDist2`); ramming uses `enDist2` too. Bot: solo 43 s, co-op 35 s.

### 0.5.13
- Bosses of Kerberos Station, Comet Tail, Graveyard Fleet and The Forge look more elaborate and menacing, each matching its sector (body sprites grown around the unchanged hull, moving parts drawn stateless in the boss draw functions). Bastion-7: riveted armour plates with relief, four clamping legs with hazard-striped knees and two-pronged claws, a twin cannon at the bow, a sensor mast with a turning radar dish and beacon, red-glowing vent grilles that breathe with the machine, a rotating steel shutter around the lens, blinking warning lights at the claws. Cryo Colossus: crest of long ice needles over back and shoulders, curved crystal tusks, ice talons on the fists, frozen runes glowing in the plate seams, a sparkle travelling over the needle tips, frost breath sinking from the visor. Dead Admiral: toothed ram at the bow, bare ribs jutting from the torn side, a bent antenna mast, tattered solar sails on two stern masts, swinging cables that short out in sparks, smouldering fires in the hull breaches, pale ghost flames from the dead engines, stuttering navigation lights (kept clear of the weak points' green). Anvil Lord: two forged horns with white-hot tips, an iron thorn crown between the stacks, thorns on the anvil flanks, a furnace maw with a grate, flames and smoke from the stacks, veins that throb with heat, molten iron dripping from the maw (all subdued while quenched). Purely visual: hit zones, mechanics and balance unchanged

### 0.5.12
- Bosses of The Abyss, Echo Grotto and the Infested Core look more elaborate and menacing (sprite sizes of hit-relevant parts and all positions unchanged; moving parts drawn stateless in the boss draw functions). Leviathan: body sprite grown to 132×106 with a crest of bone spines and fin webbing, scale armour, claw scars, barnacle clusters and bony brow ridges, spined tail vertebrae, a two-row needle-tooth maw with a ringed throat; overlay with waving fin rays, a light wave over the photophores (red when enraged), slit-pupil eyes that track the nearest pilot and blink one by one, four writhing barbels, an angler lure on a stalk dangling before the maw, fangs and tusks over the closed mouth seam, bubbles from the open gill. Bell Wyrm: crystal growths on hood and rim with hanging icicles (away from the crack targets), two more head horns; a crystal chain from the ceiling swinging with the toll, seven orbiting shards flashing on the beat, sinews between the coil segments with a pulse running to the head, rune lights in the bands stepping with the 96 BPM beat, an echo outline on each toll, blinking eyes inside the bell mouth, snapping crystal mandibles and trailing feelers on the head. Swarm Heart: brood eyes that open when the core ignites and follow the pilots, pumping veins, steam from the cooling fins when hot, dangling flesh tendrils with blood drops; in phase 2 torn flesh strips and sparking cables at the break edge; in phase 3 bone thorns along the lobes, bruises, blood surges up the arteries after each beat, larvae under translucent skin, swelling pus boils, twelve brood eyes, flesh strands with drops below the heart (all fade in the death throes). Purely visual: hit zones, mechanics and balance unchanged

### 0.5.11
- Bosses of The Maelstrom, Solar Corona, Precursor Crypt and Mirage Bastion look more elaborate and menacing, each matching its sector (sprites grown, positions of all parts unchanged; moving parts drawn stateless in the boss draw functions). Horizon Eater: a maw ring of fangs with a dark-red glowing throat, twelve curved claw spikes, glowing cracks in the shell, seven writhing tentacles, eight blinking eyes that track the nearest pilot (red when enraged, wide open when the lens breaks), a tilted three-band accretion disc passing behind and in front of it, light strands spiralling into the hole. Heliarch: angry eye windows above the rose window, gargoyle horns, molten veins lit from below, slag icicles, flames on the five spires (higher while drinking, flickering while choking, fading in the eclipse), rotating light tracery in the rose window, molten drips. Obsidian Colossus: crown of seven obsidian shards, engraved runes on shoulders and torso, cracks leaking rune light, a fringe of hanging shards, a rotating rune circle on the ground, nine orbiting shards (fall away on death), chains of rune light from shoulders to fists (taut during a slam), a light pulse down the central rune. The Many-Faced: four embedded side masks with hollow eyes, two long clawed hind legs, five orbiting wailing/screaming masks, a scanline sweep and periodic slice glitches with a colour fringe; all extras are identical on the real body and the copies and stay out of the shadow pass. Purely visual: hit zones, mechanics and balance unchanged

### 0.5.10
- Basic enemies in The Brood Nest and the Infested Core get a festering look in the style of the Brood Mother's sacs (new file `js/nestart.js`, sprite variant `N`, files `sprites/*_nest.png`): bruised skin, dark veins, yellow pustules, wet highlights, murky pus with larvae; worm head with a toothed maw and three sick eyes, pod with throbbing boils and pus-filled cracks, brood sac with a pus window and squirming larvae, drooling spitter, bloodshot wall eye, thorny tendril with a pus bulb, slime drips. The Brood Nest's tissue knots and growth crates are reworked too (`ROCK_KEY.bio = 'N'`). Purely visual: sizes, hit zones and balance unchanged; all other sectors keep their look

### 0.5.9
- Fire Roller (mini-boss, The Forge) gets the same hit feedback as the Brood Mother's sacs, in metal: in co-op every counting hit on a glowing brake pad makes it twitch, flash white and send out a ring, with spark fans and a new sound `brakeHit`; a finished side locks in with `brakeFull`, a spark burst and a white-hot double ring until the window ends, and a glowing thread links the sides. Solo, each wheel hit makes the wheel glow twitch. Hits now also count in the short grace window after the glow ends (it was cut off when the roller switched to its warning phase), and the brake flash no longer sticks after the first hit. New network effect `sparks` so the guest sees the sparks

### 0.5.8
- Mother Core (boss, sector 1) looks fouler and more organic, matching the Brood Mother: lumpy silhouette with tumours, bruises, swollen dark veins, a crown of chitin spikes, a folded sphincter around the eye, translucent larva pockets with squirming larvae, swelling pus blisters, slime drips, dangling tendrils, a double-beat throb (faster when enraged), a twitching lid with a slimy seam, a bloodshot eye behind stretching mucus strands; hits on the open eye spray pus and now and then a larva (particle event `eyePus`). Purely visual: hit zones, mechanics and balance unchanged

### 0.5.7
- Brood Mother (mini-boss, sector 1) only opens through her sac rhythm: she no longer opens on her own (instead she spits larvae every 6 s and stays shut). Every hit that counts gives clear feedback (sac twitches, white flash, ring, sparks, new sounds `sacHit`/`sacFull`; a finished side glows white until the window ends; larvae and slime spray out of the sac, purely visual). The sacs look fouler: sagging skin, veins, murky pus with squirming larvae, pustules, a slime drip. Fixes: hits on the sacs also count for a short moment after the glow ends (shot travel time), so firing on the glow is no longer too late

### 0.5.6
- The in-game changelog has been rewritten: every version now has a short, atmospheric headline and a few player-facing lines (English and German), without technical details or personal names

### 0.5.5
- Heartbeat (sector 1) is more menacing: it now comes three times in the Brood Nest instead of once and gets stronger each time (deeper squeeze, faster beat), the beats of one event build up, a pulsing red line shows in advance how far the wall is about to move, and the edges darken. Narrows, slalom and split wall always leave a way through (before, the split wall plus the heartbeat could almost close a lane); next to a slalom tooth only the opposite wall beats

### 0.5.4
- The brood sacs of the brood mother are much bigger and easier to see: dull red while dark, bulging as they swell, bright orange-white with a ring while lit. Hitting a dark sac now shows and sounds like it: the sac cramps, a grey crust grows over it, a ring spreads out, dark spores burst out, with a dying hum

### 0.5.3
- Brood mother solo: when she opens on her own, hits only deal half damage. Hitting the brood sacs in rhythm is now clearly the faster way when playing alone

### 0.5.2
- Brood mother (sector 1) is tougher and her move now decides the fight solo too: the brood sacs light up in rhythm, only hitting them while lit tears her open (hitting them dark seals them), she rarely opens on her own and only briefly, and only the sacs themselves are vulnerable. In co-op, spread fire hitting both sacs no longer blocks your partner. Swarm needles steer to the weak spots of the brood mother and the fire roller instead of their armor

### 0.5.1
- App icon as Windows icons: `icons/favicon.ico` (16, 32, 48 px, browser tab, linked in `index.html`) and `icons/biostorm.ico` (16 to 256 px, e.g. for a desktop shortcut). Both are made by `node tools/icons.mjs`; small sizes show just the ship, large, without the ring

### 0.5.0
- Milestone: all planned steps are done (Resonance move, Co-op Training, mouse sensitivity and analog stick, tuned tasks and Boss Rush, dev mode, smartphone version)
- Accessibility and performance polish are dropped for now

### 0.4.56
- Phone: the touch stick sits further in and a bit higher, leaving more room to the edge of the phone

### 0.4.55
- Phones and tablets (`js/mobile.js`): landscape fills the whole screen without header, footer or side panels; portrait shows a "turn your device" hint
- Touch controls: a fixed analog stick at the bottom left (the ship fires while your thumb rests on it, lifting it charges the charge shot), bomb and resonance buttons on the right, pause and fullscreen at the top. Option "Touch sides" mirrors everything for left-handers
- Compact HUD at the top of the playfield (shield, lives, bombs, score, credits, distance to the boss); menus work by tapping, the room code opens the on-screen keyboard
- Vibration on hits, bombs and boss events via the Rumble option (Android; iPhones do not allow it)
- Installable web app (PWA): `manifest.webmanifest`, `sw.js` (network first, offline fallback) and app icons in `icons/` (made by `node tools/icons.mjs`). Only active over http(s), double-click via file:// stays unchanged

### 0.4.54
- Dev mode for testing (`js/dev.js`), local only: open `index.html?dev` by double-click or from a local server (not on GitHub Pages). Adds a Dev entry to the main menu
- Jump into any sector at any point: waves, mini-boss, event 1 or 2, boss, bonus stage (pick the minigame), trader or star map, with one or two pilots
- Cheats: invincible, full cannon, infinite bombs, resonance always full, game speed (¼× to 2×), starting credits, starting weapon; display helpers: hitboxes and an info line (FPS, phase, wave clock, object counts)
- Story and credits without unlocking, plus permanent buttons to unlock everything or reset progress (press twice to confirm)
- In game: a Dev submenu in the pause menu (jump to mini-boss, events or boss, end sector, bonus stage, toggle cheats). Dev runs and runs with cheats never count for high scores, badges, contracts or the save

### 0.4.53
- Boss rush with six random bosses: each run flies the Brood Nest, two random sectors each from layers 1 and 2 (easier ones first, `rushRoute()` in `js/meta.js`) and the Infested Core, instead of all twelve in a row
- Boss rush contracts fit the shorter route: three bosses without a pulse bomb, two bosses in under 60 seconds, gold in two boss ratings, resonance 6 times (12 with two pilots)

### 0.4.52
- Boss rush and contracts tuned with the balance bot (step 6). Boss rush now has its own contracts: six bosses without a pulse bomb, three bosses in under 60 seconds, gold in three boss ratings, ignite resonance 10 times (20 with two pilots) and the new "one boss without taking a hit" (`TASKS` with `rush`/`duo` values, `taskDef()` in `js/meta.js`)
- Boss rush rating: without waves there is no combo, so gold was impossible; the third goal there is now "no pulse bomb"
- The twelve bosses of the boss rush are ordered by their measured fight times per layer (`RUSH_ROUTE`); the Cryo Colossus no longer ends most solo runs as the third boss
- Normal run: six elite enemies (was four) and two bosses in under 45 seconds (was one), since the bot finished both after 6–8 minutes; resonance needs 40 ignitions with two pilots
- Balance tool: contracts use the values of the current mode and show the average progress at the end of the run

### 0.4.51
- Gamepad stick is now analog: a slight tilt flies slowly, a full tilt at the usual top speed, diagonals as fast as straight lines. New option Stick dead zone (Small / Medium / Large, default Medium) against drifting old sticks. D-pad, keyboard and menus work as before; online the stick value of the guest is sent along (`js/controls.js`, `js/player.js`)

### 0.4.50
- New option Mouse sensitivity (Options → Input): five levels from Very slow to Very fast, default Normal as before; left/right steps down and up. The ship never flies faster than with keys, higher levels just need less mouse travel. The options list is slightly more compact (`js/controls.js`)

### 0.4.49
- Co-op training as its own entry under Extras: the four co-op drills from v0.4.48 now live outside the flight school, which is short again (6 stations with two pilots). Co-op training works with two pilots or alone with the solo fallback and does not count towards the Flight Student badge (`js/school.js`, `js/meta.js`)

### 0.4.48
- Flight school: four new co-op drills after the energy link. Double hit (hit two nodes almost at once, one each with two pilots), Hold and grab (one keeps the hatch open by shooting, the other grabs the core), Bait and shooter (one lures the armoured dummy, then it opens up for the partner) and Link as anchor (linked, you barely feel the vortex; touch the edge and it swallows the light orbs again) (`js/school.js`)
- Each drill shows where the pattern comes back later (sectors and mini-bosses). Alone, all four use the solo fallback from the game: longer window, hatch stays open longer, the charge shot cracks the armour, weaker vortex

### 0.4.47
- New third button: Resonance. Kills (more with a high combo) and damage on a boss's open weak points fill each pilot's resonance meter; when it is full, the button ignites a 4-second overdrive: the main weapon fires 1.5× as fast and the charge shot is ready at once. A hit halves the meter; with two pilots every kill counts for more, since you share the enemies
- Unison: if both pilots ignite within 0.6 seconds, the energy link turns into a blade (up to twice the usual distance) that cuts through enemies and wipes out enemy bullets. Bosses and mini-bosses only take more damage through the faster fire on their open weak points, the blade spares them, so their tactics and co-op moves stay essential
- Controls: Pilot 1 E, Pilot 2 Right Shift (no longer a second bomb key), gamepad Y / △ and LB / L1, mouse middle click or side button; all rebindable, saved bindings keep working
- Meter in the side panels, ring around the ship when ready, three new sounds, rumble, a flight school station, contract "Ignite resonance 25 times", badges Unison, Reverberation (defeat a boss during an overdrive) and Music of the Spheres (unison in every one of the twelve sectors) with the paint job Resonance (`js/reso.js`)

### 0.4.46
- Project rules and code comments updated for twelve sectors (no change in the game)

### 0.4.45
- New sector Echo Grotto (layer 1): a hollow crystal asteroid where everything sings. Your own shots bounce off crystal (walls, screen edges, crystal rocks, the split wall) up to three times and hit harder as bank shots; both ships send out sonar rings on the beat. Sound flutterers (only visible in the sonar), tuning fork towers (ring waves, fly through on the quiet half-beat), crystal snails (briefly soft after a hit) and geode eyes in the wall (only reachable with bank shots).
- Events Resonance quake (shards rain down in lanes) and Silence (the music stops, only the sonar rings show the cave), mini-boss Crystal Weaver (co-op move: hit the prongs of its tuning fork alternately on the beat), boss Bell Wyrm "The Singing Abyss" (cracks glow in the pauses of its song, shoulder cracks only via bank shots, hitting together = unison), co-op manoeuvres Chord druse and Echo pair, bonus stage Sound Tunnel, own music, badges Untouched: Bell Wyrm and Bank shot, paint Amethyst.

### 0.4.44
- New sector Solar Corona (layer 1): a flight just above a dying star, with light coming from below. During a solar flare a radiation wave rolls up the screen and only the shadow of the shield rocks protects you (the wave also wipes out enemy bullets and scorches enemies); plasma jellies that split, solar sails that swallow shots, sunspot mines and comet spewers
- Second event Magnetic noose (field lines settle on the field as sticky, burning loops), mini-boss Ember Moth (co-op move Shadow cast: one pilot flies just beneath it, it folds its wings and the other hits the body), boss Heliarch, "The Sun Drinker": drinks from the star through three tubes, mirror wings throw shots back, its burning beam gets stuck on rocks; without tubes it chokes and bares its core. New death style eclipse
- Co-op manoeuvres Parasol (carry a heat shield plate together, its shadow protects you and the wave charges a light lance) and Shadow bridge (your partner's shadow reaches you along the energy link), bonus stage Solar wind, own music, map symbol, backgrounds, badges Untouched: Heliarch and Shadow jumper, paint jobs Corona and Eclipse; boss rush and credits parade include the new sector (`js/sun.js`)

### 0.4.43
- New sector Precursor Crypt (layer 2): an ancient crypt beneath a dead moon. Round gates only open via pressure runes (two players holding both at once blast the whole wall, solo there is a time rune), guardian statues with vision cones slow down and shoot whoever they see and only open their eye then; rune drones, obelisks, guardian masks and tomb beetles; events Cave-in and Curse of the Wardens, mini-boss Scarab Warden (lure its beam far to the side), boss Obsidian Colossus (hit the rune stones in the order shown, in pairs when playing together), bonus stage Tomb Shaft, its own music, badge and paint job (`js/relic.js`, graphics in `js/relicart.js`)

### 0.4.42
- New sector Mirage Bastion (layer 2 of the star map), a machine fortress taken over by the swarm. Rule of the sector: only real things cast a shadow. Holo walls you can fly and shoot through next to real ones that block you; mirror ships that copy a pilot's moves and are only vulnerable while firing, glitch drones that hop with a flickering warning, projector towers that throw decoys of other enemies into the field (a light thread gives them away), scanners with search cones
- Events System crash (holo walls turn solid in a beat, enemy bullets freeze in mid-air) and Hall of mirrors (the centre becomes a mirror and every enemy gets a mirrored decoy; fly mirrored to each other to shatter it), mini-boss Mirror Warden with a turning mirror shield (co-op: two hits from two angles at once shatter it), boss The Many-Faced, "Echo of the Machine": splits into three bodies; cross both pilots' bearing beams on the real one to unmask it, solo a charge shot does it. New death style glitch
- Co-op manoeuvres Cross bearing and Hall of mirrors, bonus stage Data stream (catch the real packets, fakes cast no shadow), own music, map symbol, backgrounds, badges Untouched: The Many-Faced and Cross bearing, paint job Neon phantom, boss rush and credits parade include the new sector

### 0.4.41
- Star map prepared for ten locations (1-5-5-1): rows with more locations move closer together, and each location keeps at most three routes to the next layer. Four new sectors are set up (Solar Corona, Echo Grotto, Precursor Crypt, Mirage Bastion) and stay hidden until they are finished (`wip` in `LV`, test with `index.html#debug-wip`)

### 0.4.40
- License changed: Biostorm is now "All rights reserved" (Copyright (c) 2026 Philipp Kluck). The code stays visible, but use, copying, changes and distribution need written permission. PixiJS and PeerJS keep their MIT licenses (PeerJS notice added in `lib/`)

### 0.4.39
- Clearer hangar with new ship shapes: each pilot gets an opaque stage with a large ship, every shape in a row and every paint job as a colour swatch (clickable, locked items show their badge). Six ship shapes, purely cosmetic, unlocked by badges: Sickle (Short work), Ray (Rescue team), Anvil (Fireproof), Horizon Sail (Trick shot), Wreck Runner (Second wave), Spore Hunter (Swarm breaker). Online your partner sees your shape and paint job

### 0.4.38
- Mini-bosses get a small boss stage: when one appears the edges pulse red, on arrival it lands with a shockwave and a small title card shows its name (e.g. GLACIER CRAB, mini-boss). During the fight they cast a ground shadow, glow in their own color and the edges darken slightly. When destroyed they break apart briefly: they twitch, flash and crack open, then burst according to their kind (bursting, sinking, shattering, melting, collapsing); the armored train's cars break apart one after another

### 0.4.37
- Mini-bosses bigger and more menacing: the brood mother has chitin legs and dangling tendrils, the storm ray a stinger tail and crackling wings, the armored train gun domes (engine and last car with a ram plow), the acid maw horns and acid-dripping tentacles, the glacier crab stilt legs and a crest of ice needles, the tow cruiser gun casemates, the fire roller rows of spikes and sickle blades, the event warden thorns and a ring of shards. Hit zones and co-op weak spots adjusted

### 0.4.36
- Bosses more menacing, with dramatic entrances and exits: during the boss warning the light dims, the edges pulse red and the boss's huge shadow sweeps over the pilots. After spinning up from the depths it lands with a shockwave, awakens glowing, and its name and title appear large on screen. During the fight the edges darken, it casts a ground shadow and each boss has its own aura (lightning, searchlights, frost mist, ghost light, embers, a light-eating halo). Each boss dies differently (bursting, sinking, shattering, melting, meltdown, collapsing): cracks break open, explosions grow denser, it glows white, slow motion, then a flash and a shockwave. New sounds for the landing and the final blast

### 0.4.35
- Mini-boss co-op moves are more deliberate: the brood sacs and the brake shoes of the fire roller only light up briefly in rhythm (hitting them while dark seals them), the brood mother pauses and the roller brakes meanwhile; the glacier crab only grabs a pilot who flies right under it (ice crystal line); the event warden only opens its gap after a charge shot lures it

### 0.4.34
- Finale more intense: a short sequence now plays before the Swarm Heart (silence, an ever faster heartbeat, veins growing into view, the huge shadow of the heart closing in, roars). The reactor then slides down on its claws in three heavy jolts, the core ignites, title card. Own finale music in three parts that gets faster and harder with each phase (150, 164, 176 BPM). Phase changes with flash and shockwave, long death throes: convulsing heartbeats, explosions all over the heart, cardiac arrest, a blinding final blast

### 0.4.33
- Mini-bosses are much tougher in co-op: triple health with two pilots, the old way only deals a third of the damage and the energy link no longer hurts them; the co-op move now decides the fight (solo unchanged)

### 0.4.32
- Bonus stages with rings (Current Ride, Ember run) easier and clearer: rings approach more slowly and are bigger, a target marker on the plane shows where to fly through as soon as a ring appears, and a shrinking indicator ring shows when. Lightning in Current Ride warns longer and strikes less often (even less in co-op), medals a bit easier

### 0.4.31
- Horizon Eater: new curved aimed shot. Its path lights up as a dotted line first and follows the pilot, then a volley flies exactly that curve through the swirl; in co-op the target alternates

### 0.4.30
- Nerve storm (Infested Core) much slower: the pulse bands with the gap now take almost 5 seconds to cross the screen instead of just over 2, and come further apart

### 0.4.29
- Bug fix: the Horizon Eater (The Maelstrom) pulled its own bullets back into its hole and was harmless. Its bullets now spin outward in the accretion disk swirl and reach the pilots on curved paths; small holes hunt faster and longer

### 0.4.28
- Online: data packets from the host about a quarter smaller (lists sent as tables, wave script only with the side panel markers)
- Online: a silent connection drop is detected after 8 seconds without a sign of life, and the returning guest is accepted again right away

### 0.4.27
- Fixed: a continue during a boss fight brought the Swarm Heart and the finale music instead of the sector's own boss

### 0.4.26
- Story with more room to breathe: silent black pauses before and after each section (prologue, launch, epilogue, twist) so the music can ring out
- Prologue panels now last three bars each, the last bar of each just breathes with drones and reverb; the epilogue pauses briefly before the homecoming melody, and the twist runs longer and fades out more slowly

### 0.4.25
- Prologue music more menacing and in time with the panels: each panel lasts exactly two bars, and as the ships launch a driving build-up leads straight into the music of the first sector
- Story ending split: heart, nests and flight home come before the credits, the spore with "THE END?" as a scene after the credits
- Epilogue music first solemn and cheerful, at the twist after the credits dark with a heartbeat in time with the spore, fading out to silence

### 0.4.24
- Story prologue before the first run: five pixel panels with a small 80s sci-fi tale about the Kerberos system and the two interceptors Wolf and Raven, typewriter text, its own music
- Story epilogue after victory, before the credits: four panels about the end of the swarm and the flight home, with a twist at the end and its own music
- A key or click shows the full text or turns the page, Esc skips; online both players see the story together and either can turn the page for both
- New under Extras: Story with prologue and epilogue (epilogue after the first win)

### 0.4.23
- In windowed mode the header logo is centred above the playfield

### 0.4.22
- Punchier shield hit sound: a bright crack, a ringing shield and a short thump in the hull
- With low shields (30 or less) a quiet warning pulse plays with a faint red edge glow, faster below 15; online only for your own ship

### 0.4.21
- Clearer hit feedback: the ship flashes several times, a shield ring bursts with sparks, the screen edge pulses red briefly (online only for your own ship) and the shield bar in the side panel flickers
- A shield bubble surrounds the ship while it is invulnerable after a hit, a respawn or a pulse bomb
- Gamepad rumble (Xbox, PlayStation, Switch Pro), scaled by event: wall, hit, low shield, ship lost, pulse bomb, boss arrival and boss explosion; in local co-op per gamepad, online only for your own ship
- New "Rumble" option in the options menu (Off, Soft, Full), with a short test pulse when switching

### 0.4.20
- Frame around the playfield in the colour of the current sector: soft glow, star dust at the sides, steel bezel with pixel corner brackets; the colour glides over when the sector changes
- The playfield now scales smoothly to fill the window instead of leaving wide black borders in half steps
- New run card in the side panel: route across the four layers, contracts with progress and, online, the connection (signal bars and ping)
- Sector progress shown as a track with marks for events, mini-boss and boss

### 0.4.19
- New logo: pixel lettering with an infested BIO (veins, dripping slime, a blinking eye in the O) and steel STORM, on the title screen, in the end credits and small in the top left
- In windowed mode the fullscreen button now sits bottom right next to the key help

### 0.4.18
- Host game and join game have a Back entry at the bottom like the other submenus (mouse, Esc or B/○); B/○ now also cancels hosting

### 0.4.17
- Mini-boss co-op moves: with two pilots every mini-boss has a weakness that needs teamwork (hit the brood sacs together, steer the lead manta into the energy link, use the glacier crab as bait, brake both wheels of the fire roller, squeeze the armoured train, tug of war on the hook, feed the event warden and strike from the other side, make the acid spitter choke); the old way still works but slower, solo players get a stand-in
- New badges Double strike and Sworn crew, paint job Tandem

### 0.4.16
- Co-op manoeuvres in flight: every sector has two mechanics that need teamwork (e.g. hit membrane knots together, lightning through the energy link, crossed switches during the alarm, one lamp carrier in the blackout, the forge press, a counterweight at the black hole); solo players get a stand-in
- New badges Side by side and In sync, paint job Twin star

### 0.4.15
- Pause menu in the style of the new main menu: heading with sector name, entries with icons and fly-in, tasks as a panel on the right, button hints at the bottom; options in the pause menu grouped like on the title screen

### 0.4.14
- Main menu redesigned: Play, Online and More groups with pixel icons, Resume shows sector, pilots and continues, a pilot record panel with best score, badges, bosses and sectors, a button hint bar for keyboard or gamepad; menu entries fly in with their own sound, options, extras and the online screen share the new style

### 0.4.13
- Two new sectors: The Forge (layer 2, a lava moon) and The Maelstrom (layer 3, a black hole); the star map now shows all eight places, a run stays four sectors long
- Limited routes: in every run not every place can be reached from every other; sectors you never cleared lie on the map as shadows with a question mark
- The Forge: slag beetles, spark throwers, lava serpents and hammer drones; events Lava flood and Ash rain, mini-boss Fire roller, boss Anvil Lord (shoot the cooling valves, the steam quenches him), bonus stage Ember run
- The Maelstrom: gravity pulls at the ships and bends every shot; orbiters, lens eyes, riftlings and collapsars; events Gravity wave and Time bubble, mini-boss Event warden, boss Horizon Eater (destroy both anchors at the same time), bonus stage Slingshot
- New badges (Untouched: Anvil Lord and Horizon Eater, Fireproof, Trick shot), two new paint jobs, boss rush with all eight bosses, both sectors in the credits parade
### 0.4.12
- The badges Cardiac arrest and Hand in hand unlock the paint jobs Heart blood and Arc light in the hangar
- In the end credits the defeated Swarm Heart descends over the Core backdrop and beats one last time

### 0.4.11
- New start test tools/starttest.mjs, run before every push: launches the game by double-click and over http like GitHub Pages, skips the intro, opens the main menu, starts a short flight and reports any script error

### 0.4.10
- New finale: the Swarm Heart fights in three phases. First the huge overgrown reactor held by bone claws (cut three coolant hoses, every heartbeat releases a ring of spores), then two halves whose arc regularly sweeps across the field
- Phase 3: the bare heart descends and fills the top of the screen. Its chamber only opens between two beats and the rhythm keeps speeding up; grasping tendrils hold a pilot and the partner shoots them free (solo they let go after 2 s). In its death throes walls of flesh close in
- Own boss theme for the finale, the boss bar shows the phase as three diamonds
- The Core is more menacing: bone ribs in the background, and before the boss the screen edges pulse with an ever faster heartbeat
- New badges Cardiac arrest (phase 3 without getting hit) and Hand in hand (both reactor halves within one second)

### 0.4.9
- Graphics for the upcoming sectors The Forge and The Maelstrom: enemies, mini-bosses, Anvil Lord and Horizon Eater, obstacles, lava and accretion floors, walls, foreground and map icons
- Own music for both sectors (The Forge heavy with anvil strikes, The Maelstrom deep with a gravity pulse and stretched pads) and new sounds: sizzle, hammer strike, lava, gravity wave, warp, collapse, time bubble
- The radio call on star map departure is as loud as the other effects again

### 0.4.8
- Main menu shows again: the heartbeat wall squeeze crashed the title screen while no game was running

### 0.4.7
- The sector rating after the boss fades out before the dive so the dive is clearly visible; in return it stays readable one second longer

### 0.4.6
- Star map redesigned: the core infects the map with a red glow and tendrils that grow with every layer; two drifting nebula layers, twinkling stars and a holo grid around your position
- Curved routes with travelling lights, locations with a glow and an orbit ring, your ships fly along the route after the vote
- On departure a crackling radio call, the destination flickers like a distorted signal

### 0.4.5
- Every sector now has two noticeable events: new are Heartbeat (Brood Nest, the walls squeeze in rhythm), Gas vortex (The Abyss, pulls ships and shots in), Hull breach (Kerberos, suction and flying debris), Nerve storm (Infested Core, pulse bands stun you, only one gap is safe), Black ice (Comet Tail, ships slide) and Magnetic storm (Graveyard Fleet, a switching pole pulls ships, shots and scrap)
- Tissue field drops slime puddles and has a green haze, Alarm has rotating beacons, Debris field has dust and falling sparks; own sounds for the new events
- Balance bot knows the events; full runs over all routes measured again

### 0.4.4
- Star map: after every sector you choose the next one (online both pilots vote), so every run takes its own way to the core; some nodes carry an extra for 10 % more credits
- New sector Comet Tail (alternative to The Abyss): shard drones, frost spinners whose webs slow you down, mirror crystals that throw shots back, comet chunks that split; event ice storm, mini-boss glacier crab, boss Cryo Colossus (only heat thaws its ice armour: link shot or charge shot), bonus stage Aurora ride
- New sector Graveyard Fleet (alternative to Kerberos Station): salvage drones with searchlights, dead turrets that power up, drifting mines, boarding pods; event blackout, mini-boss tow cruiser with a grappling hook, boss Dead Admiral (fight in the dark: one pilot carries a searchlight, weak points only show and take damage in its light), bonus stage Salvage
- New badges (star atlas, daring, both new bosses untouched), three new paint jobs, boss rush now has all six bosses, high scores show the route you flew
- Both sectors measured with tools/balance.mjs against the sectors on the same layer

### 0.4.3
- Graphics and music prepared for the upcoming sectors Comet Tail and Graveyard Fleet (not playable yet): enemies, mini-bosses, the bosses Cryo Colossus and Dead Admiral, obstacles, debris, backgrounds and wall textures
- Own music for both sectors and for the star map, plus sounds for ice, wrecks and the map
- Sector icons and a starfield for the upcoming star map

### 0.4.2
- Contracts rebalanced: harder goals (400 kills, two sectors without a bomb, three weapon capsules, 3000 credits in the bank) with bigger rewards of 200 to 300 credits
- Combo contract x5 instead of x6, elite contract four instead of five enemies
- Boss rush: starting credits 2000 instead of 1500 to match the higher dealer prices; its contracts are now only fast boss, rating and bank
- The balance tool now also measures boss rush and how often and when each contract is completed

### 0.4.1
- New mouse mode in the options menu: "Fire only" lets keyboard or gamepad steer while the mouse fires (left click) and drops the bomb (right click)
- In "Steer + fire" mode you can also steer with keys and shoot with the mouse: slight jitter while clicking no longer hands steering to the mouse, only a clear movement does

### 0.4.0
- Stage 4 replay value: local high scores (top 10 for one pilot, two pilots and boss rush, top 5 per bonus mini-game) with three-letter initials
- 20 badges as lasting challenges; they unlock paint jobs and the lance and swarm needles as starting weapons in the hangar
- Three random contracts per run that pay credits, shown in the pause menu
- New modes in Extras: boss rush (all four bosses back to back, unlocked after beating every boss) and bonus arcade (play reached mini-games on their own)
- Save per sector: Resume in the main menu starts at the dealer. After game over, 3 continues per run (from the sector start or the boss); the score drops to 0
- Flight school: a short playable tutorial for flying, shooting, the pulse bomb, the charge shot and, with two pilots, the energy link
- Online: if the connection drops, the host waits paused for up to 60 s and the guest reconnects by itself
- Join mid-run: invite a co-pilot online from the pause menu, or locally pilot 2 just presses fire

### 0.3.15
- Mouse control: a click into the playfield captures the mouse, moving it pushes the ship (never faster than with keys), hold left click to fire, right click fires the bomb, Esc releases the mouse and pauses
- The options menu sets which pilot uses the mouse (Off, Pilot 1, Pilot 2); solo and online it always steers your own ship
- Keyboard and gamepad stay active alongside: a direction key takes over at once, the next mouse movement hands control back

### 0.3.14
- New level design: four big sections per sector that scroll with the screen and use the same texture as the walls
- Divider walls split the field into two lanes, narrow passages force both pilots close together, slalom walls lead in a zigzag
- Barriers across a passage or lane must be shot open: whoever gets pinned at the bottom loses a life at once
- Each sector has its own touch: membranes grow back (Brood Nest), crystal reefs and drifting rock islands (The Abyss), armoured gates (Kerberos), barriers whose glowing nerve cores are the only weak spot (Core)
- Rocks and steel girders are much bigger; divider walls and protruding walls block shots from both sides

### 0.3.13
- Harder after a playtest: more enemies (bigger formations, waves often return mirrored), faster and denser fire
- Clear ramp from sector to sector: health, fire rate, bullet speed and enemy count grow strongly up to the Core, bosses a little too
- The Abyss: storm rays and spark jellies also fire aimed shots, gas bladders drift towards the pilots, bigger swarms
- Slower power growth: dealer about 50% more expensive, cannon capsules only up to level 2, fewer pickups

### 0.3.12
- Own music track for the bonus stages: quick and playful, clearly brighter than the boss theme

### 0.3.11
- New tool tools/balance.mjs: a bot plays runs, bosses or mini-bosses without graphics and measures times and credits

### 0.3.10
- Balance: cannon capsules only raise the main weapon up to level 3, levels 4 and 5 come from the dealer (a lost level can always be picked up again)
- Balance: bosses last much longer (Leviathan, Bastion-7, Swarm Heart), Mother Core a bit easier solo
- Balance: smaller time bonus after the boss (4 credits per second under 120 s instead of 10 under 150 s), tougher mini-bosses
- Leviathan: each gill stays open longer (3 s, 3.75 s solo)
- Armoured Train: turns before leaving the screen, runs a bit slower, and its couplings are easier to hit
- Cannon capsules are rarer, rapid fire is more common

### 0.3.9
- Bonus stages: after every boss except the last, the dive leads into a 60-second minigame before the dealer
- Five minigames: Spore Rain, Current Ride, Airlock Escape, Shooting Gallery and Debris Field, one is picked per sector to fit its theme
- Co-op tasks: glow orbs and twin rings only count together, locks on both sides, take turns hitting, salvage net between the ships
- Hits cost no lives: your ship spins out briefly and loses part of the bonus credits; a medal with extra credits at the end

### 0.3.8
- New sector 2: The Abyss in the clouds of a gas giant, with its own music, scenery and cloud banks
- The Abyss: storm rays, gas bladders (burst into a fireball), spark jellies with an arc between them and ink squids
- Lightning gates, floating rocks and glow pods; storm front event with gusts and lightning strikes
- Mini-boss Lead Ray and boss Leviathan: its gills breathe in turns, gas bladders tear them open
- End credits with Abyss scenery and its enemies in the parade
- Slime spitters in the Brood Nest now leave after their time instead of hanging around

### 0.3.7
- Side panels redesigned: larger, readable text and one card per pilot
- Pixel icons for shield, lives, bombs, main weapons, modules, credits and combo
- Modules as three tiles with icons, states as badges
- Side panels match the playfield height; solo, sector and credits sit on the right

### 0.3.6
- End credits: technologies used, listed under An experiment

### 0.3.5
- End credits: drifting enemies shown larger

### 0.3.4
- End credits: reworked closing note from Bread, longer and in English and German
- End credits: all enemies of the three biomes slowly drift past

### 0.3.3
- Side panels show each pilot's segmented shield, lives, bombs, main weapon with level and charge meter
- Side panels show the three module slots and states like rapid fire, link, reflector and shield generator
- Destroyed or in the rescue pod: respawn and rescue progress are shown in the side panel
- Boss health now sits right above the boss, with a damage trail and a marker for the rage phase

### 0.3.2
- End credits: a personal note from Bread, faded in sentence by sentence
- End credits close with the BIOSTORM logo and Thanks for playing
- Twelve new enemy types, four per sector, each with its own tactic
- Brood Nest: brood sacs, slime spitters, vines and armoured beetles
- Kerberos: turrets, mine layers, armoured drones and shield bearers
- Core: hosts, hybrid turrets, parasites and nerve nodes
- Obstacles: rocks and girders block your way, crates can be destroyed
- Level sections: divider walls with two lanes, narrow passages, slalom walls and barriers you have to shoot open
- Laser gates that switch on and off; their emitters can be shot down
- One event per sector: tissue field, alarm with bulkheads, debris field
- Mid-sector mini-boss: Brood Mother, Armoured Train, Acid Maw
- Rare elite enemies with a golden glow: tougher, but always drop a pickup
- Time bonus for fast boss fights
- Bosses without text hints: glows, blinking and sounds show the tactic, time windows a thin bar

### 0.3.1
- Three main weapons to choose from: plasma, lance and swarm needles
- The weapon capsule changes colour, collecting it gives you the weapon shown
- Charge shot: let go of fire for a moment, the next press fires a big charge
- Co-op: link shot, fly close together to form an energy band and boost both main weapons
- Dealer: three module slots per ship, sell modules back for half (bomb button or click)
- New modules: shield generator, magnet and reflector
- Sector rating after each boss with bronze, silver or gold; gold and silver give a dealer discount
- Side panel shows main weapon, level and modules

### 0.3.0
- End credits after victory: both ships dive through all sectors
- Own end credits music
- End credits can be skipped with fire, Esc or a click
- Fixed wave sequences per sector with slight random variations, longer sectors
- Mirrored waves: at the same time in co-op, one after the other solo
- Pulse bomb on its own button: clears all enemy shots
- Combo multiplier up to x8 for score and credits
- Getting shot down costs a cannon level that you can collect again
- Co-op: rescue pod, your partner brings a knocked-out pilot back
- After game over at a boss, continue from the boss (no high score)
- All keys can be rebound: keyboard and gamepad, per pilot
- Smaller hitbox that lights up when bullets come close
- Trader much more expensive, extra weapons weaker, slightly fewer pickups
- Pickups much easier to see
- Screen shake weaker and only for big events

### 0.2.3
- Backgrounds and walls at double pixel density, with much more detail
- Brood Nest: bulging tissue with veins, glowing nuclei, floating tendrils and spores
- Kerberos Station: hull plates with hatches, vents, hazard stripes, pipe trenches and lattice girders
- Infested Core: a rusted station overgrown with biomass, lit by red emergency lights
- Floating parts cast shadows on the floor, also on the title and trader screens

### 0.2.2
- Custom particle system: sparks, smoke and debris
- Spark rain, shock ring and a ring of debris on boss phase changes
- Damaged bosses smoke and spark, destroyed parts steam and drip
- Hits: metal sparks on the station, slime drops in the bio sectors
- Engine embers behind the ships, sparks when scraping a wall
- Online, the guest sees the same effects

### 0.2.1
- Enemy waves fire fewer and slower shots, dodging is possible again
- No more shots from point-blank range or from the bottom of the screen
- Bosses unchanged

### 0.2.0
- Graphics now run on PixiJS (WebGL) instead of Canvas 2D
- Double pixel density: ships, enemies and bosses with more detail
- Light and bloom on shots, engines, explosions and bosses
- Shockwaves on big explosions and heat shimmer
- Mode 7 floor as a shader on the graphics card
- Options menu: graphics Modern or Classic (without effects)

### 0.1.1
- Intro on every start: a click screen so sound plays right away
- Developer intro with pixel bread, a circling glow and a ping

### 0.1.0
- First playable version: three sectors, tactical bosses (Mother Core, Bastion-7, Swarm Heart), shared credits and trader
- Local and online co-op (PeerJS), gamepads, pause synced online
- Wide playfield with slim side panels, options menu (controls, volume, fullscreen, language)
- Menus work with keyboard, gamepad and mouse; click the version number in the main menu for the changelog
- English by default, German switchable
- All graphics and sounds as replaceable files in `assets/`

## Project layout

```
index.html        start page (double-click)
css/              layout
js/               game code, one file per topic (gfx.js = PixiJS stage, particles.js = particle effects, backgrounds.js = sector backgrounds, i18n.js = all translations)
lib/              PixiJS (WebGL graphics) and PeerJS (online co-op)
assets/           all graphics and sounds as replaceable files (see assets/README.md)
tools/            export tool that regenerates assets/, pack.mjs packs graphics for double-click,
                  balance.mjs lets a bot play headless and reports times and credits,
                  starttest.mjs checks that the game starts without errors (run before every push)
CLAUDE.md         project rules
```

## Online co-op

Peer-to-peer via [PeerJS](https://peerjs.com) (MIT, bundled in `lib/`). The public PeerJS server only
brokers the connection; after that the data flows directly between the browsers.
The host runs the game, the guest only sends inputs and receives about 30 state updates per second.

WebRTC is blocked in the Claude artifact preview, so online play only works from the local file or a website (e.g. GitHub Pages).

## License

**Copyright (c) 2026 Philipp Kluck. All rights reserved.** See [`LICENSE`](LICENSE).

- The source code is public so you can read it and play the game, but it is **not open source**.
- Code, graphics, music, sound effects and texts may not be used, copied, modified or distributed without written permission.
- **Third-party libraries** in `lib/` keep their own licenses: [PixiJS](https://github.com/pixijs/pixijs) (MIT, see `lib/pixi.LICENSE`) and [PeerJS](https://github.com/peers/peerjs) (MIT, see `lib/peerjs.LICENSE`).
- Versions up to 0.4.39 were published under MIT (code) and CC BY-NC 4.0 (assets); copies obtained back then keep those terms.
