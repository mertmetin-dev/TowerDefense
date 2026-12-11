# Model credits

The 3D view uses these models. All were taken from the Patch asset library (patch.gg), which
re-packed them for the web; this project then converted each GLB to `.gltf.json` + `.png`
(the binary buffer is embedded as a data URI) and kept only the animation clips it uses.
Licence texts: `LICENSES/`.

## KayKit (Kay Lousberg), CC0 1.0
Skeletons (the enemies) and the Rig_Medium every unit is skinned to. `anims.gltf.json` holds 14 clips from KayKit
Character Animations, shared by all characters (same rig).

- "Skeleton minion" by Kay Lousberg (KayKit, https://kaylousberg.itch.io/kaykit-skeletons), licensed CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/). Changed by Patch: re-packed GLB, pivot moved to the bottom centre, credit added to the file, scaled ×0.75 to real-world size (calibrated on its Minion (2.2 units, 1.6 m), on KayKit's character scale), 132 animation clips added from KayKit Character Animations (same rig, matched by bone name).
- "Skeleton mage" by Kay Lousberg (KayKit, https://kaylousberg.itch.io/kaykit-skeletons), licensed CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/). Changed by Patch: re-packed GLB, pivot moved to the bottom centre, credit added to the file, scaled ×0.75 to real-world size (calibrated on its Minion (2.2 units, 1.6 m), on KayKit's character scale), 132 animation clips added from KayKit Character Animations (same rig, matched by bone name).
- "Skeleton rogue" by Kay Lousberg (KayKit, https://kaylousberg.itch.io/kaykit-skeletons), licensed CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/). Changed by Patch: re-packed GLB, pivot moved to the bottom centre, credit added to the file, scaled ×0.75 to real-world size (calibrated on its Minion (2.2 units, 1.6 m), on KayKit's character scale), 132 animation clips added from KayKit Character Animations (same rig, matched by bone name).
- "Skeleton warrior" by Kay Lousberg (KayKit, https://kaylousberg.itch.io/kaykit-skeletons), licensed CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/). Changed by Patch: re-packed GLB, pivot moved to the bottom centre, credit added to the file, scaled ×0.75 to real-world size (calibrated on its Minion (2.2 units, 1.6 m), on KayKit's character scale), 132 animation clips added from KayKit Character Animations (same rig, matched by bone name).

## Code
three.js r170 (MIT), vendored in `vendor/three/` with its licence.

## Made for this project
- Every unit (`Zeus`, `Thor`, `Anubis`, `Odysseus`, `Orpheus`, `Herakles`, `Achilles`, `Artemis`, `Beowulf`, `Loki`,
  `Valkyrie`, `Freyja`, `Odin`, `Medjay`, `Isis`, `Set`, `Sekhmet`, `Ra` `.gltf.json`): modelled for this game in
  Blender 5.3 (sources in `../../../Art/<Name>/`, built by the scripts in `../../../Art/BlenderScripts/`, all in
  `../../../Art/Characters.blend`), skinned to KayKit's Rig_Medium (CC0, above) so they share the KayKit animation clips.
- The enemies (`Shade`, `Harpy`, `Spartoi`, `Golem`, `Titan`, `Berserker`, `Draugr`, `Jotunn`, `Mummy`, `Priest`,
  `Bearer` `.gltf.json`): modelled for this game in Blender 5.3 like the units (sources in `../../../Art/<Name>/`, built by
  `../../../Art/BlenderScripts/<name>_build.py`, also in `../../../Art/Characters.blend`), skinned to KayKit's Rig_Medium.
- The animal enemies (`Wolf`, `Locust`, `Scarab`, `Apep` `.gltf.json`): modelled for this game in Blender 5.3 like the pets
  (sources in `../../../Art/Critters/`, built by `../../../Art/BlenderScripts/critters_build.py` and `make_critter.py`).
- The pets (`PetGryphon`, `PetRatatoskr`, `PetKitten` `.gltf.json`): modelled for this game in Blender 5.3 (sources in
  `../../../Art/Pets/`, built by `../../../Art/BlenderScripts/pets_build.py`, also in `../../../Art/Characters.blend`).
- The map kit (`MapKit.gltf.json`: altars, rift, gates, bench and decor; the island and road are made in `src/mapview.js`):
  modelled for this game in Blender 5.3 (source `../../../Art/Map/MapKit.glb`, built by `../../../Art/BlenderScripts/make_map.py`
  and `map_build.py`).
