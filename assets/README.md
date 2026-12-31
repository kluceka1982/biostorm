# Replacing graphics and sounds

Everything the game shows or plays is a file in this folder. To replace one, overwrite it with a file
of the same name and reload the page.

If a file is missing or fails to load, the game falls back to its built-in version.
`manifest.js` lists which file is used for what (you can also change file names there).

## Graphics (PNG with transparency)

| Folder | Contents | Size |
|---|---|---|
| `sprites/` | ships, enemies, bosses, pickups, trader | same as the existing file, see below |
| `sprites/ship_<form>_p1/p2` | hangar ship shapes unlocked by badges (`sichel` Sickle, `rochen` Ray, `amboss` Anvil, `segler` Horizon Sail, `wrack` Wreck Runner, `spore` Spore Hunter): 5 banking frames like `ship_p1`. Keep the hull grey (the paint job tints it) and the cockpit glass in the pilot colour. Purely cosmetic, the hitbox stays the same | 18 × 20 per frame |
| `sprites/obstacle_gate_*` | barrier segments per sector (tiled side by side across the passage), `obstacle_gate_core_hive` = glowing nerve core | 16 × 16 (core 12 × 12) |
| `sprites/obstacle_*_big_*` | big rocks (radius 36 and up) | 48 × 48 |
| `sprites/*_ice`, `sprites/*_grave`, `boss_cryocolossus_*`, `boss_deadadmiral_*` | upcoming sectors Comet Tail (`ice`) and Graveyard Fleet (`grave`): enemies, mini-bosses, boss parts, obstacles, debris. `enemy_deadturret_on_grave` = the same turret powered up | same as the existing file |
| `sprites/*_forge`, `sprites/*_void`, `boss_anvillord_*`, `boss_horizoneater_*` | upcoming sectors The Forge (`forge`) and The Maelstrom (`void`): enemies, mini-bosses (`_open` = vulnerable pose), boss parts (`boss_anvillord_hammer` is the right arm, mirrored for the left; `boss_horizoneater_body` leaves the centre free for the black hole), obstacles, debris | same as the existing file |
| `sprites/*_holo`, `boss_manyfaced_*`, `bonus_packet_*` | sector Mirage Bastion (`holo`): enemies (`enemy_mirrorship_open_holo` = wings spread, vulnerable), mini-boss Mirror Warden and its shield (drawn rotated towards its target, so keep the bulge pointing down), boss The Many-Faced (`body`, face `eye` open / `mask` closed), holo wall plate (`obstacle_plate_holo` real, `obstacle_plate_fake_holo` hologram; both are stretched to the wall width), Data stream packets (real / fake) | same as the existing file |
| `sprites/*_relic`, `boss_obsidian_*` | Precursor Crypt (`relic`, js/relicart.js): enemies, mini-boss Scarab Warden (`_rear` = reared up, vulnerable underside; `_disc` = rotating rune disc, `_wing` = wing case spread in its last phase, `_mirror`/`_mirror_lit` = obsidian mirror dark/charged, `_plate`/`_plate_lit` = pressure rune that charges it), Obsidian Colossus parts (body, face behind the mask, fist, rune stone), round gate halves (`seal_left/right`), pressure rune and time rune plates, rune coin and spike star of the Tomb Shaft bonus stage | same as the existing file |
| `sprites/*_sun`, `boss_heliarch_*`, `coop_parasol_sun` | Solar Corona (`sun`): enemies (`enemy_sailmoth_bank_sun` = banking pose), mini-boss Ember Moth (`_folded` = wings folded, vulnerable), Heliarch parts (body, mirror wing = left one, mirrored for the right; tube node, core, shutter, vent), the co-op heat shield plate, shield rocks (they cast the shadow upwards, so keep the light on their underside), heat crates, gate, debris | same as the existing file |
| `sprites/*_echo`, `boss_bellwyrm_*` | Echo Grotto (`echo`, js/echoart.js): enemies (`enemy_crystalsnail_soft_echo` = shell cracked open, vulnerable; `enemy_geodeeye_echo` sits on the left wall and is mirrored for the right), mini-boss Crystal Weaver (`_open` = abdomen burst open; the tuning fork on its back is drawn by the game), Bell Wyrm parts (bell, coil segment, head facing right, mirrored when needed), chord druse, falling shard, obstacles, debris | same as the existing file |
| `sprites/*_nest` | festering look of the basic enemies in The Brood Nest and the Infested Core (js/nestart.js): worm segment/head, spore, jelly, dart (16 directions), wall eye (the moving eye is drawn by the game), pod, hatchling, brood sac (stalk on the left, mirrored for the right wall), larva, spitter, beetle shell and belly, plus the Brood Nest's tissue knots (`obstacle_tissue_nest`, `_big_nest`) and growth crate, and the Infested Core's own enemies (`*_hive_nest`: host tick, husk, hybrid turret with flesh roots, parasite leech, nerve node, guard cell; legs, feeding tube, nerve paths and the turret's tissue are drawn by the game; since v0.5.24 also the Core's obstacles: debris chunks `obstacle_debris_hive_nest`/`_big_hive_nest`, growth `obstacle_growth_hive_nest`, barrier link `obstacle_gate_hive_nest`, nerve core `obstacle_gate_core_hive_nest`, wreck `wreck_hive_nest`; the eye, throbbing pustules and drips are drawn by the game). Other sectors keep the `_bio`/`_hive` files | same as the matching `_bio`/`_hive` file |
| `sprites/*_abyss` | deep-sea look of the enemies in The Abyss (js/abyssart.js): worm segment/head, spore, jelly, dart (16 directions), pod, hatchling, storm ray, gas bladder, spark jelly, ink squid. Other sectors keep the `_bio`/`_deep` files | same as the matching `_bio`/`_deep` file |
| `sprites/*_frozen` | "the frozen" look of the enemies in the Comet Tail (js/rimeart.js): worm segment/head, spore, jelly, dart (16 directions), pod, hatchling, splinter drone, frost spinner, mirror crystal, comet chunk, Glacier Crab (closed/open; since 0.6.4 also body without claws and the separate claw, closed/open). Other sectors keep their files | same as the matching `_bio`/`_ice` file |
| `sprites/*_void` (Variante `X`: `enemy_spore/jelly/dart/pod/mini_void`, `*_devoured_void`) | "the devoured" look of the enemies in The Maelstrom (js/spagart.js): spore, jelly, dart (16 directions), pod, hatchling, orbiter, lens eye, riftling, collapsar. Other sectors keep their files | same as the matching `_bio`/`_void` file |
| `sprites/*_kerberos` | "chain hounds" look of the enemies in Station Kerberos (js/kerbart.js): worm head/segment, rotor drone, gunship, missile (16 directions), wall turret (barrel and lens drawn by the game), mine carrier, spike mine, turret, minelayer, proximity mine, armor drone, shield bearer (keep the glass dome bright), Armored Train cars (`car`, `end` with the ram plough on the right, mirrored for the last car), steel scrap rocks (`obstacle_scrap_kerberos`, `_big_kerberos`), ammo crate and barrier link. The Graveyard Fleet keeps the `_mech` files | same as the matching `_mech` file |
| `sprites/*_masked` | "masqueraders" look of the enemies in the Mirage Bastion (js/masqart.js): pale porcelain masks with empty or glowing eye slits, dark violet facets with magenta seams, glitch-torn rows. Worm head/segment, spore, veil (jelly; cables drawn by the game), mirror shard (16 directions), wall mask (eye drawn by the game), many-face (splitter), mask shard, mirror ship closed/open (keep the closed plate shiny, the open face magenta), glitch drone (keep the cyan eye), projector (keep the cyan lens), scanner (keep the cyan visor), Mirror Warden mini-boss (96×88, keep the magenta eye ring in the centre), broken statue heads (`obstacle_statue_masked`, `_big_masked`), porcelain debris (4 frames) | same as the matching `_holo`/`_bio` file (Mirror Warden: 96×88) |
| `sprites/fx_debris_frozen` | frozen chunks flying when the frozen shatter in the Comet Tail (4 shapes, js/rimeart.js) | same as `fx_debris_bio` |
| `sprites/*_revenant` | "revenant" look of the enemies in the Graveyard Fleet (js/hulkart.js): jelly, dart (16 directions), pod, hatchling, turret, salvage drone, dead turret (off/on), drift mine, boarding pod, Tow Cruiser and its hook. Rusted hulls, burn holes, dead pilots behind cracked glass. Other sectors keep their files | same as the matching `_mech`/`_grave` file |
| `sprites/fx_debris_revenant` | rusted hull plates flying when a revenant explodes in the Graveyard Fleet (4 shapes, js/hulkart.js) | same as `fx_debris_grave` |
| `sprites/*_sunblind` | "sunblind" look of the enemies in the Solar Corona (js/glareart.js): jelly, dart (16 directions), pod, hatchling, plasma jelly (big/small), sail moth (open/banked), spot mine, comet spewer, Ember Moth (open/folded). Bleached bone, gold leaf, burnt-out eyes with gold tears. Other sectors keep their files | same as the matching `_bio`/`_sun` file |
| `sprites/fx_debris_sunblind` | bone shards flying when a sunblind enemy burns away (4 shapes, js/glareart.js) | same as `fx_debris_sun` |
| `sprites/*_bound` | "bound" look of the enemies in the Precursor Crypt (js/cryptart.js): dart (16 directions), pod, hatchling, rune drone, obelisk, warden mask (closed/open), tomb beetle (rolled/open), statue. Cracked obsidian leaking rune light, wrapped in yellowed burial linen. Other sectors keep their files | same as the matching `_relic` file |
| `sprites/fx_debris_bound` | obsidian splinters with linen scraps flying when a bound one crumbles in the Precursor Crypt (4 shapes, js/cryptart.js) | same as `fx_debris_relic` |
| `sprites/fx_debris_abyss` | jelly shreds flying from explosions in The Abyss (4 shapes, js/abyssart.js) | same as `fx_debris_bio` |
| `sprites/map_sector_*` | sector icons for the star map nodes (bio, deep, ice, forge, sun, echo, mech, grave, void, relic, holo, hive) | 32 × 32 |
| `sprites/boss_schwarmherz_*` | finale boss Swarm Heart: `reactor` (phase 1, split down the middle for the two halves of phase 2), `heart` / `heart_open` (phase 3, chamber closed / open), `vine` (tendril segment), `vine_tip` (claw), `hose`, `valve` | 176 × 150, 256 × 144, 12 × 12, 18 × 18 (world pixels) |
| `sprites/intro_glowish_logo.png` | logo icon in the developer intro | 30 × 18 |
| `sprites/ui_logo.png` | game logo (title screen, end credits, page header). The eye glow, blink and falling drips are drawn on top in the code and only line up if your file keeps the same size | 282 × 68 (564 × 136 at double density) |
| `backgrounds/` | `map_far` = star map background (flat, 960 × 1280), `map_mid` = its drifting nebula layer on top (transparent). Layers per sector: `far` (floor, drawn as a tilted Mode-7 plane), `mid` (floating parts with shadows, transparent elsewhere), `fg` (side tendrils/struts above everything) | 960 × 1280 (`fg` 960 × 1920) = 480 × 640 world pixels at double density. `far`/`mid` must tile seamlessly in both directions, `fg` top to bottom |
| `vistas/` | giant set pieces that drift by deep below the ships, one per sector (js/vistaart.js). Keep the size: lights, eyes and runes are drawn on top by the game. `planet_shards_void` = 13 shards side by side, `crawler_*` = segment, head (facing down) and leg, `hammer_forge` = head on the right, mirrored for the other wall. The game darkens them, so they may be fairly bright, except those lying in the ground (`ribcage_bio`, `beast_ice`, `eye_socket_hive`, `sarcophagus_*`, `sword_*`): these are drawn exactly as dark as the file, with transparent, frayed edges | same as the existing file, double density |
| `title/` | title screen, start intro, story panels and end screens (js/titleart.js, js/storyart.js, js/endart.js): the bridge wall, the infested planet with eyeball, iris and lids, rocks, the lab with its creature and glass cracks, bread and controller, Kerberos Station (clean and infested), gas giant, ore freighter, hangar; from js/endart.js the heart cavern and cracks, horizon, sun, spore with its eye, and the end screens (maw, monitors, landing deck, dead planet). Keep the size: lamps, screens, eye glow and engines are drawn on top by the game | same as the existing file, double density |
| `textures/` | wall material per sector | 128 × 192 (64 × 96 world pixels at double density), tiling seamlessly in all directions |

- **Resolution:** the game world is 480 × 320 world pixels and is scaled up. Each world pixel has 2 × 2 real pixels,
  so the built-in sprites are exported at **double size** (e.g. `ship_p1.png` = 5 frames of 36 × 40 for an 18 × 20 ship).
  The game compares your file with the built-in sprite: same size = 1 pixel per world pixel, double size = fine detail.
  Backgrounds and wall textures work the same way (960 wide = double density). Draw without anti-aliasing for the SNES look.
- **Animation frames:** frames sit side by side in one strip, all the same width. Examples: `ship_p1.png` = 5 frames of 18 × 20 world pixels (banking left … level … right), `enemy_dart_bio.png` = 16 directions of 12 × 12, `fx_explosion.png` = 7 frames of 24 × 24, `fx_smoke.png` = 6 frames of 16 × 16 (grey, tinted per sector in the game), `fx_debris_bio/mech/hive.png` = 4 debris chunks of 8 × 8 (The Abyss reuses the bio chunks), `pickup_credit.png` = 4 frames of 6 × 8. Pickup capsules (`pickup_power`, `pickup_shield`, `pickup_rapidfire`, `pickup_bomb`, `pickup_weapon_plasma`, `pickup_weapon_lance`, `pickup_weapon_needles`) are 24 × 24 (the ring of light and the name are drawn by the code). The frame count is `frames` in `manifest.js`.
- **Different size:** works. A file twice as big as the built-in sprite is shown at the same size with double detail; other sizes are drawn bigger or smaller. Hitboxes live in the code and stay the same, so ask for an adjustment if a sprite gets much bigger.
- **Lighting:** the built-in sprites are lit from the top left. The white hit flash and the shadow are generated from your image automatically.

## Sounds and music

| Folder | Contents |
|---|---|
| `sfx/` | sound effects, short, no silence at the start |
| `music/` | `title`, `lv0` (Brood Nest), `lv3` (The Abyss), `lv1` (Kerberos), `lv2` (Infested Core), `lv4` (Comet Tail), `lv5` (Graveyard Fleet), `lv6` (The Forge), `lv7` (The Maelstrom), `lv8` (Solar Corona), `lv9` (Echo Grotto), `lv10` (Precursor Crypt), `lv11` (Mirage Bastion), `map` (star map), `boss` (mini-bosses and fallback), `boss_<key>`, `boss_<key>_2`, `boss_<key>_3` (own theme of each final boss, one loop per boss phase: `mother`, `levi`, `bastion`, `cryo`, `admiral`, `anvil`, `horizon`, `helio`, `bell`, `obsid`, `mirage`; the game cross-fades to the next part at each phase threshold, so keep key and tempo per boss), `final1`, `final2`, `final3` (Swarm Heart, finale boss: one part per phase, each faster and harsher, choir leitmotif grows from phase to phase), `bonus` (bonus stages), `shop`, `over` (game over), `win` (victory), `credits` (end credits), `prolog` (story prologue), `prolog_launch` (prologue launch, plays once), `epilog` (story epilogue), `epilog_end` (twist after the credits, plays once and fades out) |

- **Formats:** WAV, MP3 or OGG. For anything other than WAV, change the extension in `manifest.js`.
- **Music** loops, so the end should flow seamlessly into the start. MP3 or OGG saves a lot of space.
- **Volume:** players set music and effects in the options menu (saved). Master your own files loud
  (peaks just below 0 dB), because the game never plays a file louder than 100 %. The built-in effects are
  balanced via `SFX_TRIM` in `js/audio.js` (loudness targets are listed there); music sits at about −17 dB RMS.
- **Music changes:** tracks crossfade over 1.4 s, and the music ducks while paused and for big moments (`MUS_DUCK` in `js/audio.js`).
- **Variation:** frequent combat sounds are played with slightly random pitch and volume (`SFX_VARY` in `js/audio.js`), one file is enough.
- **After replacing an effect** run `node tools/pack.mjs`: by double-click the game reads effects from `packed-sfx.js`.
- **Weapons and kills:** `shot` (Plasma), `shotLance`, `shotNeedle` (Swarm Needles), `shotCharge` (charged shot fired), `killElite` (elite enemy destroyed), `chain` (chain reaction jumps over), `waveEnd` (last enemy of a wave).
- **Comet Tail, Graveyard Fleet, star map:** `freeze`, `thaw`, `crack` (ice), `searchlight`, `powerdown`, `creak` (wrecks), `mapSelect`, `mapConfirm`, `mapRadio` (star map; radio call on departure).
- **The Forge, The Maelstrom:** `sizzle` (quenching), `anvil` (hammer strike), `magma` (bubbling lava), `gravity` (gravity wave), `warp` (riftling jump), `implode` (collapsar), `timeslow` (time bubble).
- **Precursor Crypt:** `rune` (a rune lights up), `gaze` (a guardian statue's gaze locks on), `crumble` (stone breaks and crumbles).
- **Echo Grotto, Bell Wyrm (js/echoart.js):** `chime` (bank shot off crystal), `toll` (bell strike), `echoPing` (sonar ping in the silence), `shatter` (crystal shatters), `echoTone0`–`echoTone4` (Sound Tunnel melody, D major pentatonic like the bonus music), `echoChord` (Sound Tunnel chord: D major bells), `clapper` (the clapper gets a push: dull knock on crystal with a rising two-note chime).
- **Story:** `type` (typewriter click of the story text).
- **Brood Mother sacs (js/coop.js):** `sacHit` (hit a glowing sac at the right moment: wet splat with a bright rising tone), `sacFull` (a side has enough hits: pulse and two bells, it locks in).
- **Fire Roller brake pads (js/coop.js):** `brakeHit` (hit a glowing brake pad at the right moment: hard metal clang with a bright rising tone), `brakeFull` (a side has enough hits: heavy clunk with a screech and two bells, it locks in).
- **Storm Ray (js/coop.js):** `arcReady` (fully charged and looking for a lightning rod: crackling discharges over a rising hum, a bright spark at the end).
- **Flight (js/flight.js):** `roll` (dodge roll), `graze` (enemy shot whizzes past), `rush` (the sector speeds up), `coinRow` (whole credit chain collected).
- **Resonance (js/reso.js):** `resoFull` (meter full, quiet tuning fork), `reso` (overdrive ignited), `resoSync` (unison: both pilots at once, the link becomes a blade).
- **Ship:** `hurt` (shield hit), `shieldLow` (quiet warning pulse with low shields, local only), `alarm` (shield drops below 30), `scrape` (wall).
- **Sector events:** `heartbeat` (Brood Nest), `vortex` (The Abyss), `breach` (Kerberos), `nerve` (Infested Core), `magnet` (Graveyard Fleet).
- **Intro sounds:** `wake` (click screen confirmed), `glow` (light circling the bread), `ping` (end of the glow).
- **Effects in code:** `SOUND.play('name')` (list the names with `SOUND.names()` in the browser console). Add new effects
  as a recipe in `SFX` in `js/audio.js`, list them in the manifest here and generate them with `node tools/export.mjs sfx/`.

## Double-click (file://) and `packed.js`

When `index.html` is opened by double-click, the browser does not let WebGL read image files. So for that case
all graphics are also packed into `packed.js` as data URLs. **After replacing a PNG, run `node tools/pack.mjs`**
(needs only Node.js) so the double-click version shows it too. On a web server (e.g. GitHub Pages) the PNG files
are loaded directly and `packed.js` is not needed.
Sound effects work the same way: `packed-sfx.js` holds them for the double-click, written by the same command.

## Regenerating everything

`node tools/export.mjs` rewrites the built-in graphics and synthesizer sounds into this folder
(needs Node.js and Playwright) and then repacks `packed.js`. **Warning:** this overwrites your own files. To export only part: `node tools/export.mjs music/`
