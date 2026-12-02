// Units: one model per unit, made in Blender on the KayKit Rig_Medium so they all share the KayKit animation
// clips (Art/BlenderScripts builds them; assets/models/<Name>.gltf.json). Each look names the model, its attack
// clip and a scale (gods stand a little taller).
import { OUTLINE_WIDTH } from './models.js';

export const UNIT_LOOKS = {
  zeus: { body: 'Zeus', scale: 1.15, attack: 'Ranged_Magic_Shoot' },
  thor: { body: 'Thor', scale: 1.15, attack: 'Melee_1H_Attack_Chop' },
  anubis: { body: 'Anubis', scale: 1.15, attack: 'Ranged_Magic_Shoot' },
  odysseus: { body: 'Odysseus', attack: 'Ranged_Bow_Release' },
  orpheus: { body: 'Orpheus', attack: 'Ranged_Magic_Shoot' },
  herakles: { body: 'Herakles', attack: 'Melee_2H_Attack_Chop' },
  achilles: { body: 'Achilles', attack: 'Melee_1H_Attack_Stab' },
  artemis: { body: 'Artemis', attack: 'Ranged_Bow_Release' },
  beowulf: { body: 'Beowulf', attack: 'Melee_2H_Attack_Chop' },
  loki: { body: 'Loki', attack: 'Melee_1H_Attack_Stab' },
  valkyrie: { body: 'Valkyrie', attack: 'Melee_1H_Attack_Stab' },
  freyja: { body: 'Freyja', attack: 'Ranged_Magic_Shoot' },
  odin: { body: 'Odin', attack: 'Throw' },
  medjay: { body: 'Medjay', attack: 'Throw' },
  isis: { body: 'Isis', attack: 'Ranged_Magic_Shoot' },
  set: { body: 'Set', attack: 'Melee_1H_Attack_Chop' },
  sekhmet: { body: 'Sekhmet', attack: 'Melee_1H_Attack_Chop' },
  ra: { body: 'Ra', attack: 'Ranged_Magic_Shoot' },
};

// Model files the units need.
export const HERO_MODELS = [...new Set(Object.values(UNIT_LOOKS).map((look) => look.body))];

// An instance of the unit's model in the game's look.
export function heroModel(assets, def, outline = OUTLINE_WIDTH) {
  const look = UNIT_LOOKS[def.id];
  const model = assets.instance(`unit:${def.id}`, look.body, { outline });
  return { model, look };
}
