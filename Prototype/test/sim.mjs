// Headless checks and balance simulation. Run: node test/sim.mjs [runs]
import { readFileSync } from 'node:fs';
import { Game } from '../src/game.js';
import { Meta } from '../src/meta.js';
import { generateMap, measureMap, padsByReach } from '../src/mapgen.js';

const dataDir = new URL('../data/', import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, dataDir), 'utf8'));
const data = {
  config: load('config'),
  map: load('map'),
  units: load('units'),
  traits: load('traits'),
  enemies: load('enemies'),
  waves: load('waves'),
  blessings: load('blessings'),
  meta: load('meta'),
  powers: load('powers'),
  items: load('items'),
};

function memoryStorage() {
  const store = new Map();
  return { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) };
}

function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let failures = 0;
function check(condition, message) {
  if (!condition) {
    failures++;
    console.error(`FAIL: ${message}`);
  }
}

// ---- rule checks ------------------------------------------------------------

function ruleChecks() {
  const game = new Game(data, seededRng(1));

  // Three copies merge into a 2-star unit.
  game.bench.fill(null);
  game.acquire('beowulf');
  game.acquire('beowulf');
  game.acquire('beowulf');
  const beowulfs = game.locate((u) => u.id === 'beowulf');
  check(beowulfs.length === 1 && beowulfs[0].unit.star === 2, 'three copies merge into one 2-star');

  // Merge prefers the board position.
  game.reset();
  game.bench.fill(null);
  game.board[4] = game.createUnit('medjay');
  game.acquire('medjay');
  game.acquire('medjay');
  check(game.board[4]?.star === 2 && game.bench.every((u) => !u), 'merge keeps upgraded unit on the board');

  // Full bench accepts a unit only if it completes a merge.
  game.reset();
  game.bench = ['odysseus', 'odysseus', 'orpheus', 'orpheus', 'loki', 'set'].map((id) => game.createUnit(id));
  check(game.acquire('odysseus') === true, 'full bench accepts a merging unit');
  check(game.bench.length === data.config.benchSize, 'bench size restored after overflow merge');
  check(game.locate((u) => u.id === 'odysseus' && u.star === 2).length === 1, 'overflow merge produced a 2-star');
  game.bench = ['beowulf', 'medjay', 'orpheus', 'loki', 'set', 'isis'].map((id) => game.createUnit(id));
  check(game.acquire('zeus') === false, 'full bench rejects a non-merging unit');

  // Full bench, one copy owned, two in the shop: one purchase takes both and merges.
  const fullBench = ['thor', 'medjay', 'orpheus', 'loki', 'set', 'isis'];
  const setupPair = (gold) => {
    game.reset();
    game.bench = fullBench.map((id) => game.createUnit(id));
    game.shop = ['beowulf', 'thor', 'odysseus', 'thor', 'beowulf'];
    game.gold = gold;
  };
  const thorCost = game.unitDefs.thor.tier;
  setupPair(thorCost * 2 + 1);
  check(game.buy(1) === true, 'full bench buys both shop copies of an owned unit');
  check(game.gold === 1, 'both copies are paid for');
  check(game.shop[1] === null && game.shop[3] === null && game.shop[2] === 'odysseus', 'both copies leave the shop');
  check(game.bench.length === data.config.benchSize && game.bench[0].id === 'thor' && game.bench[0].star === 2, 'the pair merges on the bench');
  check(game.buy(0) === false && game.gold === 1, 'full bench still rejects a pair of a unit not owned');
  setupPair(thorCost * 2 - 1);
  check(game.buy(1) === false, 'full bench rejects the pair without gold for both');
  check(game.gold === thorCost * 2 - 1 && game.shop[1] === 'thor' && game.bench[0].star === 1, 'a rejected pair changes nothing');
  setupPair(thorCost * 2);
  game.bench[5] = null;
  check(game.buy(1) === true && game.gold === thorCost && game.shop[3] === 'thor', 'with bench room copies are bought one by one');
  setupPair(thorCost * 2);
  game.board[0] = game.bench[0];
  game.bench[0] = game.createUnit('zeus');
  check(game.buy(3) === true && game.board[0].star === 2, 'the owned copy may stand on the board');

  // A 3-star unit no longer appears in the shop, and leftover shop copies are removed.
  game.reset();
  game.bench.fill(null);
  game.board[0] = game.createUnit('beowulf', 2);
  game.board[1] = game.createUnit('beowulf', 2);
  game.shop = ['beowulf', 'beowulf', 'medjay', 'beowulf', 'odysseus'];
  game.gold = 10;
  game.buy(0); game.buy(1); game.buy(3);
  check(game.board[0]?.star === 3, 'two 2-stars plus three copies make a 3-star');
  check(!game.shop.includes('beowulf'), 'leftover copies of a 3-star unit leave the shop');
  let rolledMaxed = false;
  for (let i = 0; i < 300; i++) {
    game.rollShop();
    if (game.shop.includes('beowulf')) rolledMaxed = true;
  }
  check(!rolledMaxed, 'a 3-star unit is never rolled in the shop');
  game.sell({ zone: 'board', index: 0 });
  let rolledAfterSell = false;
  for (let i = 0; i < 300 && !rolledAfterSell; i++) {
    game.rollShop();
    rolledAfterSell = game.shop.includes('beowulf');
  }
  check(rolledAfterSell, 'a sold 3-star unit can appear again');

  // Traits count unique units only.
  game.reset();
  game.board[0] = game.createUnit('zeus');
  game.board[1] = game.createUnit('zeus');
  game.board[2] = game.createUnit('herakles');
  game.recomputeTraits();
  check(game.traitLevels.greek === 1, 'two unique Greek units activate Greek level 1');
  check(game.traitLevels.storm === 0, 'duplicate Zeus does not count twice for Storm');

  // Income preview matches what a wave pays: base + interest (1 per 10, capped) + Trickery.
  game.reset();
  game.gold = 37;
  const preview = game.incomePreview();
  check(preview.interest === 3 && preview.total === data.config.baseIncome + 3 && preview.toNext === null, 'income preview at 37 gold: +3 interest, capped');
  game.gold = 24;
  check(game.incomePreview().interest === 2 && game.incomePreview().toNext === 6, 'income preview at 24 gold: +2 interest, 6 more for the next');

  // Synergies come only from units on the board (no blessing adds to a trait).
  check(!data.blessings.some((b) => b.effect.type === 'traitBonus'), 'no trait-bonus blessings');
  game.bench[0] = game.createUnit('odysseus');
  game.recomputeTraits();
  check(game.traitLevels.trickery === 0, 'a bench unit does not count for synergies');
  game.bench[0] = null;

  // Selling refunds the full value of all copies.
  game.reset();
  game.bench[0] = game.createUnit('loki', 2);
  const gold = game.gold;
  game.sell({ zone: 'bench', index: 0 });
  check(game.gold === gold + 6, '2-star tier 2 sells for 6');

  // Board limit follows the level.
  game.reset();
  game.bench = ['odysseus', 'orpheus', 'beowulf', 'medjay', null, null].map((id) => id && game.createUnit(id));
  for (let i = 0; i < 4; i++) game.move({ zone: 'bench', index: i }, { zone: 'board', index: i });
  check(game.boardCount === 3, 'level 1 allows only 3 units on board');

  // Interest and income.
  game.reset();
  game.board[0] = game.createUnit('thor', 3);
  game.recomputeTraits();
  game.gold = 37;
  game.startWave();
  let guard = 0;
  while (game.phase === 'wave' && guard++ < 100000) game.update(1 / 30);
  check(game.phase === 'prep', 'a 3-star Thor clears wave 1');
  check(game.gold === 37 + 5 + 3, `income = base 5 + interest 3 (got ${game.gold - 37})`);

  // Damage meter: Thor alone dealt all the HP of the wave (overkill not counted), no power used.
  const report = game.lastWaveDamage;
  const waveHp = game.encounterDefs.firstShades.groups.reduce((sum, g) => sum + g.count * game.enemyDefs[g.enemy].hp * game.waveHpScale(0), 0);
  check(report.rows.length === 1 && report.rows[0].id === 'thor' && report.power === 0, 'damage report lists the board units');
  check(Math.abs(report.rows[0].damage - waveHp) < 1e-6, `Thor's damage equals the wave's HP (${report.rows[0].damage} vs ${waveHp})`);
  const gp = new Game(data, seededRng(15));
  gp.reset({ power: { id: 'thunderbolt', rank: 0 } });
  gp.board[0] = gp.createUnit('loki');
  gp.recomputeTraits();
  gp.startWave();
  while (!gp.enemies.length) gp.update(1 / 30);
  gp.devotion = 100;
  const target = gp.enemyPos(gp.enemies[0]);
  gp.castPower(target.x, target.y);
  check(gp.damageReport().power > 0, 'patron power damage is metered separately');
}

// ---- bot simulation ---------------------------------------------------------

function botPrep(game) {
  const owned = () => new Set(game.locate(() => true).map((e) => e.unit.id));
  const costOf = (id) => game.unitDefs[id].tier;

  // Buy copies of what we own, then fill free board slots with the highest tier affordable.
  for (let pass = 0; pass < 3; pass++) {
    const have = owned();
    game.shop.forEach((id, i) => {
      if (id && have.has(id) && game.gold >= costOf(id)) game.buy(i);
    });
    const unitsOwned = game.locate(() => true).length;
    const wanted = game.maxUnits - unitsOwned;
    const options = game.shop
      .map((id, i) => ({ id, i }))
      .filter((o) => o.id && game.gold >= costOf(o.id))
      .sort((a, b) => costOf(b.id) - costOf(a.id));
    for (const option of options.slice(0, Math.max(0, wanted))) game.buy(option.i);
    if (game.gold >= 30 && game.wave >= 2) game.reroll();
  }

  if (!game.chosenEncounter) game.chooseEncounter(Math.floor(game.rng() * game.encounterOptions.length));

  // Level up while keeping some interest.
  while (game.wave >= 1 && game.gold >= 14 && game.levelInfo.xpToNext !== null) game.buyXp();

  // Put the strongest units on the board.
  const value = (unit) => game.unitCost(unit);
  for (let guard = 0; guard < 20; guard++) {
    const benchUnits = game.locate(() => true).filter((e) => e.zone === 'bench').sort((a, b) => value(b.unit) - value(a.unit));
    if (!benchUnits.length) break;
    const best = benchUnits[0];
    // Fill the altars that reach the most road first, as a player would.
    const freePad = (game.botPads ??= padsByReach(game.map)).find((i) => !game.board[i]) ?? -1;
    if (game.boardCount < game.maxUnits && freePad !== -1) {
      game.move(best, { zone: 'board', index: freePad });
      continue;
    }
    const boardUnits = game.locate(() => true).filter((e) => e.zone === 'board').sort((a, b) => value(a.unit) - value(b.unit));
    if (boardUnits.length && value(boardUnits[0].unit) < value(best.unit)) {
      game.move(best, boardUnits[0]);
      continue;
    }
    break;
  }

  // Keep one bench slot open by selling the cheapest bench unit.
  if (game.bench.every(Boolean)) {
    const cheapest = game.locate(() => true).filter((e) => e.zone === 'bench').sort((a, b) => value(a.unit) - value(b.unit))[0];
    game.sell(cheapest);
  }
}

// Buy components down to a small reserve, then leave.
function botForge(game) {
  for (let guard = 0; guard < 10; guard++) {
    const index = game.forgeOffer.findIndex((id) => id && game.itemDefs[id].kind === 'component');
    if (index === -1 || game.gold - game.itemCost(game.forgeOffer[index]) < 10) break;
    game.forgeBuy(index);
  }
  game.leaveForge();
}

// Items go to the most valuable board unit that can take them.
function botEquip(game) {
  for (let guard = 0; guard < 20 && game.items.length; guard++) {
    const targets = game.locate(() => true).filter((e) => e.zone === 'board').sort((a, b) => game.unitCost(b.unit) - game.unitCost(a.unit));
    const target = targets.find((entry) => game.equip(0, entry));
    if (!target) break;
  }
}

function runBot(seed, gameData = data, realm = 'greek') {
  const game = new Game(gameData, seededRng(seed));
  game.reset({ power: { id: 'thunderbolt', rank: 0 }, realm });
  let abilityCasts = 0;
  game.on((type) => {
    if (type === 'ability') abilityCasts++;
  });
  for (let guard = 0; guard < 100 && game.phase !== 'over'; guard++) {
    while (game.phase === 'blessing') game.chooseBlessing(0);
    if (game.phase === 'forge') botForge(game);
    botPrep(game);
    botEquip(game);
    check(game.boardCount <= game.maxUnits, `seed ${seed}: board ${game.boardCount} exceeds max ${game.maxUnits}`);
    check(game.bench.length === data.config.benchSize, `seed ${seed}: bench size changed`);
    check(Number.isInteger(game.gold) && game.gold >= 0, `seed ${seed}: invalid gold ${game.gold}`);
    if (!game.startWave()) break;
    let ticks = 0;
    while (game.phase === 'wave' && ticks++ < 30 * 600) {
      game.update(1 / 30);
      if (game.powerReady && game.enemies.length) {
        const lead = game.enemies.reduce((a, b) => (b.dist > a.dist ? b : a));
        const pos = game.enemyPos(lead);
        game.castPower(pos.x, pos.y);
      }
      check(game.enemies.every((e) => Number.isFinite(e.hp)), `seed ${seed}: enemy hp not finite`);
    }
    check(ticks < 30 * 600, `seed ${seed}: wave ${game.wave + 1} did not end in 10 minutes`);
    if (process.env.SIM_LOG) console.log(`seed ${seed} wave ${game.wave} ${game.currentEncounter?.id} ticks=${ticks} lives=${game.lives} enemies=${game.enemies.length} phase=${game.phase}`);
  }
  const traits = game.traits.filter((t) => t.level > 0).map((t) => `${t.def.name}${t.count}`).join(' ');
  return { seed, realm, result: game.result, wave: game.wave, lives: game.lives, level: game.level, abilityCasts, traits };
}

function encounterChecks() {
  const game = new Game(data, seededRng(7));
  game.reset({ realm: 'greek' });
  check(game.chosenEncounter?.id === 'firstShades', 'wave 1 is fixed and preselected');

  // After wave 1 the player gets two early-stage options and must choose.
  game.board[0] = game.createUnit('thor', 3);
  game.recomputeTraits();
  game.startWave();
  while (game.phase === 'wave') game.update(1 / 30);
  check(game.encounterOptions.length === 2 && game.encounterOptions.every((e) => e.stage === 'early'), 'two early options after wave 1');
  check(game.chosenEncounter === null && game.startWave() === false, 'a wave cannot start before choosing');

  // A gold reward is paid on clearing the wave.
  const goldIndex = game.encounterOptions.findIndex((e) => e.reward?.type === 'gold');
  if (goldIndex !== -1) {
    const reward = game.encounterOptions[goldIndex].reward.value;
    game.chooseEncounter(goldIndex);
    game.startWave();
    const before = game.gold;
    while (game.phase === 'wave') game.update(1 / 30);
    const interest = Math.min(Math.floor(before / 10), 3);
    check(game.gold === before + 5 + interest + reward, `gold reward paid (expected +${5 + interest + reward}, got +${game.gold - before})`);
  }

  // Endless: bosses every 10 waves, going round the boss cycle; other waves offer a choice.
  check(game.totalWaves === null, 'the run is endless');
  game.wave = 4;
  game.prepareNextWave();
  check(game.encounterOptions.length === 2 && !game.chosenEncounter, 'wave 5 is a normal wave with a choice');
  const cycle = data.waves.realms.greek.bossCycle;
  for (const [number, id] of [[10, cycle[0]], [20, cycle[1]], [30, cycle[2]], [40, cycle[0]]]) {
    game.wave = number - 1;
    game.prepareNextWave();
    check(game.encounterOptions.length === 1 && game.chosenEncounter?.id === id && game.chosenEncounter.boss, `wave ${number} is the boss ${id}`);
  }
  game.wave = 56;
  game.prepareNextWave();
  check(game.encounterOptions.length === 2 && game.encounterOptions.every((e) => e.stage === 'late'), 'wave 57 offers two late encounters');
  check(game.wavesToBoss() === 4, `boss countdown at wave 57 is 4 (got ${game.wavesToBoss()})`);

  // A blessing reward on a scheduled blessing wave gives two choices in a row.
  const g2 = new Game(data, seededRng(3));
  g2.reset({ realm: 'greek' });
  g2.board[0] = g2.createUnit('thor', 3);
  g2.recomputeTraits();
  g2.wave = 9; // next wave is 10, a scheduled blessing wave
  g2.prepareNextWave();
  g2.chosenEncounter = { ...g2.chosenEncounter, reward: { type: 'blessing' } };
  g2.startWave();
  while (g2.phase === 'wave') g2.update(1 / 30);
  check(g2.phase === 'blessing' && g2.pendingBlessings === 1, 'two blessings queued');
  g2.chooseBlessing(0);
  check(g2.phase === 'blessing', 'second blessing offered');
  g2.chooseBlessing(0);
  check(g2.phase === 'forge' && g2.forgeOffer.length === data.items.forge.offerSize, 'after a boss and its blessings, Hephaestus opens the forge');
  g2.gold = 20;
  const offered = g2.forgeOffer[0];
  check(g2.forgeBuy(0) && g2.gold === 20 - g2.itemCost(offered) && g2.items.includes(offered), 'buying from the forge costs gold and fills the stash');
  check(g2.startWave() === false, 'no wave starts while the forge is open');
  g2.leaveForge();
  check(g2.phase === 'prep', 'back to prep after leaving the forge');
}

function itemChecks() {
  const { components, recipes } = data.items;
  const game = new Game(data, seededRng(11));
  for (const a of components) for (const b of components) check(game.recipeFor(a.id, b.id), `${a.id} + ${b.id} has a recipe`);
  check(recipes.length === (components.length * (components.length + 1)) / 2, 'one recipe per component pair');

  // Two components on a unit forge into the finished item, without using a second slot.
  game.board[0] = game.createUnit('thor');
  const base = game.unitStats(game.board[0]).damage;
  game.items = ['bronzeBlade', 'bronzeBlade', 'swiftFeather', 'seerEye', 'titanCleaver', 'aresSpear'];
  game.equip(0, { zone: 'board', index: 0 });
  check(Math.abs(game.unitStats(game.board[0]).damage - base * 1.1) < 1e-9, 'a Bronze Blade adds 10% damage');
  game.equip(0, { zone: 'board', index: 0 });
  check(game.board[0].items.join() === 'titanCleaver', 'blade + blade forge into Titan\'s Cleaver');
  check(Math.abs(game.unitStats(game.board[0]).damage - base * 1.45) < 1e-9, 'Titan\'s Cleaver adds 45% damage');
  game.equip(0, { zone: 'board', index: 0 }); // feather (loose)
  game.equip(0, { zone: 'board', index: 0 }); // eye joins the feather: Falcon Hood
  check(game.board[0].items.join() === 'titanCleaver,falconHood', 'feather + eye forge into Falcon Hood');
  game.equip(0, { zone: 'board', index: 0 }); // third slot: Titan's Cleaver
  check(game.board[0].items.length === 3 && game.equip(0, { zone: 'board', index: 0 }) === false, 'a unit holds at most 3 items');

  // Items come off again (whole), and the stash sells them.
  const g4 = new Game(data, seededRng(14));
  g4.board[0] = g4.createUnit('thor');
  const thorBase = g4.unitStats(g4.board[0]).damage;
  g4.board[0].items = ['titanCleaver', 'seerEye'];
  check(g4.unequip({ zone: 'board', index: 0 }, 0) && g4.items.join() === 'titanCleaver' && g4.board[0].items.join() === 'seerEye', 'unequip moves an item back to the stash');
  check(Math.abs(g4.unitStats(g4.board[0]).damage - thorBase) < 1e-9, 'unequipped item no longer counts');
  const gold = g4.gold;
  check(g4.sellItem(0) && g4.gold === gold + data.items.forge.completedSell && g4.items.length === 0, 'selling a finished item pays its price');

  // Selling returns items; a star-up keeps them.
  const stash = game.items.length;
  game.sell({ zone: 'board', index: 0 });
  check(game.items.length === stash + 3, 'selling a unit returns its items');
  const g2 = new Game(data, seededRng(12));
  g2.bench[0] = g2.createUnit('loki');
  g2.bench[0].items = ['titanCleaver'];
  g2.bench[1] = g2.createUnit('loki');
  g2.bench[1].items = ['bronzeBlade'];
  g2.bench[2] = g2.createUnit('loki');
  g2.bench[2].items = ['swiftFeather', 'argusEye'];
  g2.mergeAll();
  const upgraded = g2.locate((u) => u.star === 2)[0]?.unit;
  check(upgraded && upgraded.items.length === 3 && upgraded.items.includes('aresSpear'), `a star-up keeps the copies' items (got ${upgraded?.items})`);

  // Pantheons have a third level at 6 units.
  const g5 = new Game(data, seededRng(16));
  ['odysseus', 'orpheus', 'herakles', 'achilles', 'artemis', 'zeus'].forEach((id, i) => (g5.board[i] = g5.createUnit(id)));
  g5.recomputeTraits();
  check(g5.traitLevels.greek === 3 && g5.traitValue('greek') === 1.0, '6 Greek units reach the third level (+100% attack speed)');
  const g6 = new Game(data, seededRng(17));
  ['medjay', 'isis', 'set', 'sekhmet', 'ra', 'anubis'].forEach((id, i) => (g6.board[i] = g6.createUnit(id)));
  g6.recomputeTraits();
  g6.waveTime = 1;
  const shade = { def: g6.enemyDefs.normal, hp: 1000, maxHp: 1000, alive: true, shred: 0, amplify: 0, shredUntil: 0, slowUntil: 0, stunUntil: 0, dist: 0, uid: 1 };
  g6.hit(g6.board[0], g6.unitDefs.medjay, shade, 10);
  g6.damage(shade, 100, null);
  check(Math.abs(shade.hp - (1000 - 10 * 1.25 - 100 * 1.25)) < 1e-9, `6 Egyptian: hit enemies take +25% damage from every source (hp ${shade.hp})`);

  // Blessings repeat and stack, up to their max.
  const g3 = new Game(data, seededRng(13));
  for (let i = 0; i < 2; i++) {
    g3.phase = 'blessing';
    g3.blessingOffer = [data.blessings.find((b) => b.id === 'sharpBlades')];
    g3.chooseBlessing(0);
  }
  check(Math.abs(g3.mods.damage - 0.3) < 1e-9, 'Sharpened Blades stacks');
  g3.blessingsTaken.push('usurer');
  for (let i = 0; i < 30; i++) {
    g3.offerBlessings();
    if (g3.blessingOffer.some((b) => b.id === 'usurer')) break;
  }
  check(!g3.blessingOffer.some((b) => b.id === 'usurer'), 'Usurer\'s Ledger can be taken once');
  for (const id of ['extraAltar', 'usurer', 'cheapOmens']) check(data.blessings.find((b) => b.id === id).max === 1, `${id} can be taken once`);
  g3.level = data.config.levels.length;
  let xpOffered = false;
  for (let i = 0; i < 40; i++) {
    g3.offerBlessings();
    if (g3.blessingOffer.some((b) => b.effect.type === 'xp')) xpOffered = true;
  }
  check(!xpOffered, 'no XP blessings at max level');
  const xpReward = { type: 'xp', value: 4 };
  check(g3.effectiveReward(xpReward).type === 'gold' && g3.effectiveReward(xpReward).value === 4, 'an XP reward pays gold at max level');
  g3.level = 1;
  check(g3.effectiveReward(xpReward) === xpReward, 'an XP reward stays XP below max level');

  // The patron power falls behind enemy HP late in a run.
  g3.wave = 30;
  check(g3.powerScale < g3.waveHpScale() * 0.5, 'power damage grows slower than enemy HP');
}

function metaChecks() {
  const storage = memoryStorage();
  const meta = new Meta(data, storage);
  check(!meta.blessingPool().includes('divineGift'), 'Divine Gift starts locked');
  check(meta.unlockedPowers().map((p) => p.id).join() === 'thunderbolt', 'only the free Thunderbolt is unlocked at start');

  // Every unit is available from the first run.
  const game = new Game(data, seededRng(5));
  game.reset({ ...meta.runOptions({ power: 'thunderbolt' }), realm: 'greek' }); // wave 1: 6 Shades
  const seen = new Set();
  for (let level = 1; level <= 6; level++) {
    game.level = level;
    for (let i = 0; i < 200; i++) {
      game.rollShop();
      game.shop.forEach((id) => seen.add(id));
    }
  }
  check(seen.size === data.units.length, `all ${data.units.length} units roll from the start (saw ${seen.size})`);
  game.level = 1;

  // God abilities always auto-cast; the patron power is separate and costs Devotion.
  game.board[0] = game.createUnit('zeus', 1); // 1-star needs two hits per enemy, so mana fills in wave 1
  game.recomputeTraits();
  let zeusCasts = 0;
  game.on((type, payload) => {
    if (type === 'ability' && payload.def.id === 'zeus') zeusCasts++;
  });
  check(game.power?.id === 'thunderbolt' && game.devotion === 0, 'run starts with the loadout power and 0 Devotion');
  game.startWave();
  check(game.castPower(100, 100) === false, 'power cannot be cast without enough Devotion');
  while (game.phase === 'wave') game.update(1 / 30);
  check(zeusCasts > 0, 'Zeus casts his own ability automatically');
  check(game.devotion === 12, `6 kills give 12 Devotion (got ${game.devotion})`);
  check(game.castPower(100, 100) === false, 'power cannot be cast outside a wave');

  // Devotion carries over; casting spends it and damages the area.
  game.chooseEncounter(0);
  game.startWave();
  game.devotion = 25;
  game.spawnEnemy('armored');
  const target = game.enemies[game.enemies.length - 1];
  const pos = game.enemyPos(target);
  const hpBefore = target.hp;
  const cast = game.castPower(pos.x, pos.y);
  const refund = target.alive ? 0 : data.powers.devotion.perKill; // a kill by the power gives Devotion back
  check(cast && game.devotion === 5 + refund, `casting spends 20 Devotion (left ${game.devotion})`);
  check(target.hp < hpBefore || !target.alive, 'Thunderbolt damages enemies in its area');
  game.devotion = 99;
  game.spawnEnemy('boss');
  game.kill(game.enemies[game.enemies.length - 1], null);
  check(game.devotion === 100, 'Devotion is capped at 100');

  // A run without a power has no button and cannot cast.
  const plain = new Game(data, seededRng(5));
  check(plain.power === null && plain.castPower(0, 0) === false, 'no loadout power means no cast');

  // Favor: 9 waves + 1 boss on a loss = 9 + 5.
  const earned = meta.recordRun({ waves: 9, bosses: 1, win: false });
  check(earned === 14 && meta.state.favor === 14, `favor for 9 waves + 1 boss is 14 (got ${earned})`);
  check(meta.advancePower('hammerFall') && meta.powerRank('hammerFall') === 0, 'Hammer Fall unlocked for 10');
  check(meta.advancePower('hammerFall') === false, 'cannot afford Hammer Fall rank 1 with 4 Favor');
  check(meta.runOptions({ power: 'weighing' }).power === null, 'a locked power cannot be put in the loadout');
  meta.recordRun({ waves: 15, bosses: 3, win: true }); // +40
  check(meta.advancePower('thunderbolt') && meta.advancePower('thunderbolt'), 'Thunderbolt ranks 1 and 2 bought');
  check(meta.nextPowerCost('thunderbolt') === null && meta.advancePower('thunderbolt') === false, 'Thunderbolt is at max rank');

  // Ranks change the power in a run, and the description follows the numbers.
  const ranked = new Game(data, seededRng(5));
  ranked.reset(meta.runOptions({ power: 'thunderbolt' }));
  check(ranked.power.rank === 2 && ranked.power.damage === 240 && ranked.power.radius === 115,
    `rank 2 Thunderbolt: 240 damage, radius 115 (got ${ranked.power.damage}, ${ranked.power.radius})`);
  check(ranked.power.text.includes('240') && ranked.power.text.includes('115'), `description shows ranked numbers: "${ranked.power.text}"`);

  // Progress survives a reload from the same storage.
  const reloaded = new Meta(data, storage);
  check(reloaded.powerRank('thunderbolt') === 2 && reloaded.powerRank('hammerFall') === 0 && reloaded.state.runs === 2, 'meta progress persists');

  // Starting boon is applied at run start.
  reloaded.recordRun({ waves: 10, bosses: 1, win: false }); // +15
  check(reloaded.unlock('start:offering'), 'start boon unlocked');
  const boosted = new Game(data, seededRng(5));
  boosted.reset(reloaded.runOptions({ power: 'thunderbolt', boon: 'start:offering' }));
  check(boosted.gold === data.config.startGold + 5, 'Temple Offering adds 5 starting gold');
}

// Realms: a run starts in one at random on its own layout, and a fallen boss brings another realm on the same layout.
function realmChecks() {
  const starts = new Set(Array.from({ length: 30 }, (_, i) => new Game(data, seededRng(100 + i)).realm));
  check(starts.size === 3, `runs start in every realm (got ${[...starts].join(', ')})`);
  const game = new Game(data, seededRng(3));
  game.proceduralMaps = true;
  game.reset({ realm: 'norse' });
  check(game.realm === 'norse' && game.map !== data.map && game.map.pads.length === data.map.pads.length, 'a run gets its own 12-altar layout');
  check(game.path.points.length === game.map.path.length, 'the road follows the new layout');
  const fixedView = new Game(data, seededRng(3));
  fixedView.reset({ realm: 'egyptian' });
  check(fixedView.map === data.map, 'without procedural maps the hand-made map stays');

  // Clearing the realm's boss moves the run to another realm; the layout and the units stay.
  game.board[3] = game.createUnit('thor', 3);
  game.recomputeTraits();
  game.wave = 9;
  game.prepareNextWave();
  const boss = game.chosenEncounter;
  check(boss?.boss && boss.realm === 'norse', 'wave 10 is the Norse boss');
  const oldMap = game.map;
  game.startWave();
  game.spawnQueue = [];
  game.enemies = [];
  game.update(1 / 30);
  check(game.realm !== 'norse', `after the boss the realm changes (now ${game.realm})`);
  check(game.map === oldMap && game.board[3]?.id === 'thor', 'the layout stays and the unit keeps its altar');
  check(game.encounterOptions.every((e) => e.realm === game.realm), 'the next waves come from the new realm');
  const realmAfterNormal = game.realm;
  game.chooseEncounter(0);
  game.startWave();
  game.spawnQueue = [];
  game.enemies = [];
  game.update(1 / 30);
  check(game.realm === realmAfterNormal, 'a normal wave does not change the realm');
  // Each realm has its own first wave, boss cycle and encounter pools, and nothing from another realm.
  for (const realm of ['greek', 'norse', 'egyptian']) {
    const run = new Game(data, seededRng(4));
    run.reset({ realm });
    const rules = data.waves.realms[realm];
    check(run.chosenEncounter?.id === rules.fixed['1'], `${realm}: wave 1 is ${rules.fixed['1']}`);
    const seen = new Set();
    for (let i = 0; i < 60; i++) {
      run.wave = [1, 4, 8, 12, 18, 25][i % 6];
      run.usedEncounters = [];
      run.prepareNextWave();
      run.encounterOptions.forEach((e) => seen.add(e));
      run.wave = 10 * (1 + (i % 3)) - 1;
      run.prepareNextWave();
      run.encounterOptions.forEach((e) => seen.add(e));
    }
    const foreign = [...seen].filter((e) => e.realm !== realm || e.groups.some((g) => data.enemies.find((d) => d.id === g.enemy).realm !== realm));
    check(foreign.length === 0, `${realm}: only its own encounters and enemies (${foreign.map((e) => e.id).join(', ')})`);
    for (const stage of ['early', 'mid', 'late']) {
      check(data.waves.encounters.filter((e) => e.realm === realm && e.stage === stage).length >= 2, `${realm}: two or more ${stage} encounters`);
    }
  }
}

// Enemy traits: shield, flying, pack, enrage, regen, revive, split, heal, freeze, summon.
function enemyChecks() {
  const game = new Game(data, seededRng(9));
  game.reset({ realm: 'greek' });
  game.startWave = () => {};
  game.phase = 'wave';
  const spawn = (id, dist = 100) => {
    game.spawnEnemy(id, dist);
    return game.enemies[game.enemies.length - 1];
  };

  const spartoi = spawn('spartoi');
  const hp = spartoi.hp;
  for (let i = 0; i < 3; i++) game.damage(spartoi, 1000, null);
  check(spartoi.alive && spartoi.hp === hp && spartoi.shield === 0, 'the Spartoi shield takes the first 3 hits whole');
  check(game.damage(spartoi, 1000, null), 'the 4th hit lands');

  const harpy = spawn('fast');
  game.applySlow(harpy, 0.5, 2);
  check(game.enemySpeed(harpy) === harpy.def.speed, 'a Harpy cannot be slowed');

  const wolves = [spawn('wolf'), spawn('wolf'), spawn('wolf')];
  game.kill(wolves[0], null);
  check(wolves[1].speedBonus === 0.25 && game.enemySpeed(wolves[2]) === wolves[2].def.speed * 1.25, 'a fallen wolf speeds up the pack');

  const berserker = spawn('berserker');
  berserker.hp = berserker.maxHp * 0.4;
  check(game.enemySpeed(berserker) === berserker.def.speed * 1.8, 'a wounded Berserker runs faster');

  const draugr = spawn('draugr');
  draugr.hp = draugr.maxHp / 2;
  draugr.lastHitAt = game.waveTime;
  game.waveTime += 1;
  game.enemyTraits(0.5);
  check(draugr.hp === draugr.maxHp / 2, 'a Draugr hit lately does not heal');
  game.waveTime += 1.5;
  game.enemyTraits(1);
  check(draugr.hp > draugr.maxHp / 2, 'a Draugr left alone heals');

  const mummy = spawn('mummy');
  game.damage(mummy, 1e6, null);
  check(mummy.alive && mummy.revived && Math.abs(mummy.hp - mummy.maxHp / 2) < 1e-9, 'a Mummy rises once at half health');
  game.damage(mummy, 1e6, null);
  check(!mummy.alive, 'and stays down the second time');
  const executed = spawn('mummy');
  game.kill(executed, null, true);
  check(!executed.alive, 'an executed Mummy does not rise');

  const count = game.enemies.length;
  const carrier = spawn('carrier', 300);
  game.damage(carrier, 1e6, null);
  const scarabs = game.enemies.slice(count + 1).filter((e) => e.def.id === 'scarab');
  check(scarabs.length === 4 && scarabs.every((e) => e.dist <= 300 && e.dist >= 270), 'a Scarab Bearer breaks into 4 scarabs where it fell');

  const priest = spawn('priest', 500);
  const hurt = spawn('normal', 510);
  hurt.hp = hurt.maxHp / 2;
  game.enemyTraits(1);
  check(hurt.hp > hurt.maxHp / 2 && hurt.hp < hurt.maxHp, 'a Priest of Apep heals enemies near it');
  priest.alive = false;

  game.board[0] = game.createUnit('thor');
  const pad = game.padPos(0);
  const jotunn = spawn('jotunn');
  jotunn.dist = 0;
  // Stand the giant on the road point nearest to the unit.
  let best = 0;
  for (let d = 0; d < game.path.length; d += 5) {
    const p = game.path.pointAt(d);
    const q = game.path.pointAt(best);
    if (Math.hypot(p.x - pad.x, p.y - pad.y) < Math.hypot(q.x - pad.x, q.y - pad.y)) best = d;
  }
  jotunn.dist = best;
  jotunn.nextCastAt = game.waveTime;
  game.enemyTraits(0.01);
  check(game.board[0].frozenUntil > game.waveTime, 'a Jötunn freezes the nearest unit');
  game.board[0].cooldown = 0;
  game.updateUnits(0.1);
  check(game.board[0].cooldown === 0, 'a frozen unit does not attack');

  const before = game.enemies.length;
  const apep = spawn('apep', 600);
  apep.nextCastAt = game.waveTime;
  game.enemyTraits(0.01);
  check(game.enemies.length === before + 3 && game.enemies.slice(-2).every((e) => e.def.id === 'scarab'), 'Apep sheds 2 scarabs');
}

ruleChecks();
realmChecks();
enemyChecks();
encounterChecks();
metaChecks();
itemChecks();
const runs = Number(process.argv[2] || 20);
const results = [];
for (let seed = 1; seed <= runs; seed++) results.push(runBot(seed));
const wins = results.filter((r) => r.result === 'win').length;
const reached = results.map((r) => r.wave).sort((a, b) => a - b);
console.log(`bot runs: ${runs}, wins: ${wins}, waves cleared (sorted): ${reached.join(' ')}`);

// Difficulty baseline: the same bot with synergies switched off (thresholds out of reach).
// Target: it dies between waves 15 and 20; a player who builds synergies should get further.
const flatData = { ...data, traits: data.traits.map((trait) => ({ ...trait, thresholds: trait.thresholds.map(() => 99) })) };
const flat = [];
for (let seed = 1; seed <= runs; seed++) flat.push(runBot(seed, flatData));
const flatReached = flat.map((r) => r.wave).sort((a, b) => a - b);
console.log(`no-synergy bot runs: ${runs}, waves cleared (sorted): ${flatReached.join(' ')}`);
for (const r of results.slice(0, 5)) console.log(JSON.stringify(r));

// The same bot starting in each realm (after each boss the realm changes at random).
const mean = (list) => Math.round((10 * list.reduce((a, b) => a + b, 0)) / list.length) / 10;
for (const realm of ['greek', 'norse', 'egyptian']) {
  const waves = Array.from({ length: runs }, (_, i) => runBot(i + 1, data, realm).wave);
  console.log(`starting ${realm}: mean wave ${mean(waves)} (sorted: ${[...waves].sort((a, b) => a - b).join(' ')})`);
}

// Generated maps (--maps [count]): the same bot and seeds on each map, against the hand-made map.
const mapsArg = process.argv.indexOf('--maps');
if (mapsArg !== -1) {
  const count = Number(process.argv[mapsArg + 1]) || 20;
  const median = (list) => Math.round((10 * list.reduce((a, b) => a + b, 0)) / list.length) / 10; // mean, one decimal
  const seeds = Array.from({ length: runs }, (_, i) => i + 1);
  const hand = median(results.map((r) => r.wave));
  const rows = [];
  for (let m = 1; m <= count; m++) {
    const map = generateMap(seededRng(1000 + m), data.map);
    check(map !== null, `map ${m}: the generator found a layout`);
    if (!map) continue;
    check(map.pads.length === data.map.pads.length, `map ${m}: ${map.pads.length} altars`);
    const waves = seeds.map((seed) => runBot(seed, { ...data, map }).wave);
    const { length, reach } = measureMap(map);
    rows.push({ m, length, reach, median: median(waves) });
  }
  for (const r of rows) console.log(`map ${r.m}: road ${r.length}, reach ${r.reach}, mean wave ${r.median}`);
  const means = rows.map((r) => r.median).sort((a, b) => a - b);
  console.log(`hand-made map mean wave ${hand}; generated maps' means: ${means.join(' ')}`);
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
