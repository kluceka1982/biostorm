# Replacing graphics and sounds

Everything the game shows or plays is a file in this folder. To replace one, overwrite it with a file
of the same name and reload the page.

If a file is missing or fails to load, the game falls back to its built-in version.
`manifest.js` lists which file is used for what (you can also change file names there).

## Graphics (PNG with transparency)

| Folder | Contents | Size |
|---|---|---|
| `sprites/` | ships, enemies, bosses, pickups, trader | same as the existing file, see below |
| `sprites/intro_*` | start intro: `intro_pod` (click screen), `intro_bread` and `intro_controller` (developer intro), `intro_glowish_logo` (logo icon) | 60 × 64, 96 × 48, 64 × 22, 30 × 18 |
| `backgrounds/` | parallax layers per sector: `far` (back), `mid`, `fg` (front, above everything) | 480 wide, 640 high (`fg` 960), tiling seamlessly top to bottom |
| `textures/` | wall material per sector | 64 × 96, tiling seamlessly in all directions |

- **Resolution:** the game world is 480 × 320 pixels and is scaled up, so one sprite pixel is one world pixel. Draw without anti-aliasing for the SNES look.
- **Animation frames:** frames sit side by side in one strip, all the same width. Examples: `ship_p1.png` = 5 frames of 18 × 20 (banking left … level … right), `enemy_dart_bio.png` = 16 directions of 12 × 12, `fx_explosion.png` = 7 frames of 24 × 24, `pickup_credit.png` = 4 frames of 6 × 8. The frame count is `frames` in `manifest.js`.
- **Different size:** works, the image is simply drawn bigger or smaller. Hitboxes live in the code and stay the same, so ask for an adjustment if a sprite gets much bigger.
- **Lighting:** the built-in sprites are lit from the top left. The white hit flash and the shadow are generated from your image automatically.

## Sounds and music

| Folder | Contents |
|---|---|
| `sfx/` | sound effects, short, no silence at the start |
| `music/` | `title`, `lv0`–`lv2` (sectors 1–3), `boss`, `shop`, `over` (game over), `win` (victory) |

- **Formats:** WAV, MP3 or OGG. For anything other than WAV, change the extension in `manifest.js`.
- **Music** loops, so the end should flow seamlessly into the start. MP3 or OGG saves a lot of space.
- **Volume:** players set music and effects in the options menu (saved). Master your own files loud
  (peaks just below 0 dB), because the browser cannot play a file louder than 100 %. The built-in effects are
  balanced via `SFX_TRIM` in `js/audio.js`; music sits at about −17 dB RMS.
- **Music changes:** tracks crossfade over 1.4 s, and the music ducks while paused.
- **Intro sounds:** `wake` (click screen confirmed), `glow` (light circling the bread), `ping` (end of the glow).
- **Effects in code:** `SOUND.play('name')` (list the names with `SOUND.names()` in the browser console). Add new effects
  as a recipe in `SFX` in `js/audio.js`, list them in the manifest here and generate them with `node tools/export.mjs sfx/`.

## Regenerating everything

`node tools/export.mjs` rewrites the built-in graphics and synthesizer sounds into this folder
(needs Node.js and Playwright). **Warning:** this overwrites your own files. To export only part: `node tools/export.mjs music/`
