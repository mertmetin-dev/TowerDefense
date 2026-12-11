# Pantheon TD prototype

Playable prototype for testing the game loop with friends: tower defense + auto chess
(shop, synergies, merging) + roguelite blessings, shown in 3D with three.js.
Throwaway code; the tuned numbers in `data/*.json` are what carries over to Unity.

## Run
ES modules and `fetch` need a web server (opening `index.html` as a file does not work):

    python3 -m http.server 8137 --bind 127.0.0.1

Then open http://127.0.0.1:8137 (on a phone in the same network: start the server with `--bind 0.0.0.0` and open the computer's address). `window.game` (and `window.renderer3d` in 3D) is exposed in the console for tweaking.
Desktop layout: the 3D view fills the window; drag units from the bench (the deck in front of the map) onto altars,
between altars, or onto the shop to sell. Units move only by drag and drop: a click (tap) just selects a unit to show its info
(or Sell it), clicking another unit selects that one, and a drop leaves nothing selected. Items: Hephaestus' Forge opens after every boss; drag an item from the Items panel onto a unit
(or click it, then the unit). Two components on one unit forge a finished item (`data/items.json`).
Click an item in a unit's info to take it back; drag a stash item onto the bottom panel (or click it, then E)
to sell it. The right panel shows each unit's damage, live during a wave and for the last wave between waves. Next wave: when there is a choice of encounters, the Next wave button (W) opens a window with them and picking one (or its number key) starts the wave at once;
the first wave and boss waves start directly. Keys: Q patron power (casts at the mouse when it is over the map), W next wave, D reroll, F buy XP,
E sell the selected unit, Esc cancel, 1-5 game speed (1x/2x/3x/5x/10x; the speed button cycles them too). Add `?dev` to the URL for a testing panel
(gold, level, lives, Devotion, skip waves, jump to the next boss, clear the wave). Add `?2d` to the URL for the flat gray-box view (also used automatically if WebGL fails). Each run is fought on a layout generated for it (`src/mapgen.js`) against a random enemy pantheon (realm); after every boss a new realm comes, the layout stays and only the map's look changes. Add `?realm=greek` (`norse`, `egyptian`) to start runs in that realm, to look at its map.

Phones (portrait or landscape, also small tablets): the HUD is compact, synergies are badges with their unit count (tap one for its details),
the right panel opens as a drawer with the Details button, a selected unit's info floats over the map,
and sideways phones see the map from the west so it fills the wide screen. Touch: hold a shop card or item to read it; dragged units and items ride a little
above the finger. The Synergies and Damage headers collapse their sections (remembered in the browser).

To check it the way Patch hosts it (strict CSP, headless browser): `pch check .`

## Test
    node test/sim.mjs [runs]

Rule checks (merging, traits, selling, income) plus a naive bot that ignores synergies.
`node test/sim.mjs [runs] --maps [count]` also plays the bot on generated maps and compares the waves it reaches with the hand-made map.
Its win rate is a rough difficulty baseline; a player using synergies should do better.

## Layout
- `data/` all tunable numbers: units, traits, enemies, waves, blessings, items, economy, map. Each enemy and encounter
  belongs to a realm (`greek`, `norse`, `egyptian`); `waves.json` `realms` holds each realm's first wave and boss cycle,
  and enemy traits (`shield`, `flying`, `pack`, `enrage`, `regen`, `revive`, `split`, `heal`, `freeze`, `summon`) are read in `game.js` `enemyTraits`/`damage`/`kill`
- `src/game.js` rules and simulation (no DOM, runs in Node)
- `src/render.js` flat canvas drawing (`?2d`), `src/ui.js` DOM panels and input, `src/main.js` bootstrap
- `src/mapgen.js` procedural layouts (road + 12 altars) kept within the hand-made map's difficulty band; pure, runs in Node
- `src/render3d.js` 3D view: island map, units on altars, enemies, overlays, picking; reads game state
- `src/mapview.js` the 3D map: island, road and curbs made from the run's layout, with the map kit's pieces (altars, rift,
  gate, bench, decor) placed on it in the realm's look (`REALM_LOOKS`). The kit, `assets/models/MapKit.gltf.json`, is built by
  `../Art/BlenderScripts/make_map.py` (`map_build.py`): `Blender -b --factory-startup --python make_map.py`
- `src/heroes.js` which model, attack clip and scale each unit uses
- `src/audio.js` sound effects for game events and button presses (`assets/audio/`, see its `CREDITS.md`)
- `src/pets.js` companion pets picked in the Temple (Gryphon cub, Ratatoskr, Bastet's kitten): wander the map, purely visual
- `src/critters.js` the animal enemies (wolf, locust, scarab, Apep): rigid models posed by code, a trot, skitter or slither
- `test/lineup.html` every unit's portrait and board figure side by side (`?pets` the pets, `?enemies` every enemy mid-walk, `&bars` with their hp bars)
  and the `effect` / `ability` events, never changes rules
- `src/models.js` model loading, materials of loaded models, toon materials for effects, animation helper
- `src/fx.js` toon effects (lightning, rings, puffs, projectiles...)
- `assets/models/` the models made for this game (units, enemies, pets, map) and KayKit's animations as `.gltf.json`; see `CREDITS.md`
- `assets/portraits/` unit and pet pictures for the UI (`<id>.webp`, close-up `<id>-face.webp`); rendered with `../Art/BlenderScripts/render_icon.py`, cut with `make_portraits.py`
- `vendor/three/` three.js r170 (MIT), loaded through the import map in `index.html`
