// Core game state and rules. No DOM access, so it also runs headless in Node (see test/sim.mjs).
import { Path } from './path.js';
import { generateMap } from './mapgen.js';

const byId = (list) => Object.fromEntries(list.map((item) => [item.id, item]));

// Fills "{key}" with the value and "{key%}" with the value as a percentage.
export function formatAbilityText(ability) {
  return ability.desc.replace(/\{(\w+)(%?)\}/g, (match, key, percent) => {
    const value = ability[key];
    if (value === undefined) return match;
    return percent ? `${Math.round(value * 100)}%` : `${Math.round(value * 100) / 100}`;
  });
}

export function describeReward(reward) {
  switch (reward.type) {
    case 'gold':
      return `+${reward.value} gold`;
    case 'xp':
      return `+${reward.value} XP`;
    case 'lives':
      return `+${reward.value} lives`;
    case 'blessing':
      return 'a blessing';
    case 'randomUnit':
      return `a random tier ${reward.tier} unit`;
    default:
      return reward.type;
  }
}

export class Game {
  constructor(data, rng = Math.random) {
    this.data = data;
    this.rng = rng;
    this.cfg = data.config;
    // A run with a realm gets a generated layout only when the view can draw one (the 3D map is still fixed).
    this.proceduralMaps = false;
    this.unitDefs = byId(data.units);
    this.traitDefs = byId(data.traits);
    this.enemyDefs = byId(data.enemies);
    this.encounterDefs = byId(data.waves.encounters);
    this.itemDefs = byId([
      ...data.items.components.map((item) => ({ ...item, kind: 'component' })),
      ...data.items.recipes.map((item) => ({ ...item, kind: 'completed' })),
    ]);
    this.listeners = [];
    // Tags the effects pushed while an attack, ability or power resolves, so a renderer can tell them apart.
    this.effectSource = null;
    this.reset();
  }

  // ---- events -------------------------------------------------------------

  on(listener) {
    this.listeners.push(listener);
  }

  emit(type, payload) {
    for (const listener of this.listeners) listener(type, payload);
  }

  toast(message) {
    this.emit('toast', message);
  }

  fail(message) {
    this.emit('denied');
    this.toast(message);
    return false;
  }

  // Bumped whenever DOM-visible state changes, so the UI can skip rebuilding.
  changed() {
    this.version++;
  }

  // ---- setup --------------------------------------------------------------

  // The enemy pantheons a run can be fought against: one per pantheon trait.
  get realms() {
    return this.data.traits.filter((trait) => trait.kind === 'pantheon');
  }

  // A realm at random, other than `except`.
  randomRealm(except = null) {
    const pool = this.realms.filter((realm) => realm.id !== except);
    return pool[Math.floor(this.rng() * pool.length)].id;
  }

  // options come from Meta.runOptions(): { power, blessingPool, startEffect }. Empty = no meta progress.
  // options.realm fixes the first realm (tests); a run otherwise starts in one at random.
  // The layout is drawn once per run (with proceduralMaps on) and stays when the realm changes:
  // a new realm only changes how the land looks, so the player's placement holds.
  reset(options = {}) {
    const cfg = this.cfg;
    this.realm = options.realm || this.randomRealm();
    this.map = (this.proceduralMaps && generateMap(this.rng, this.data.map)) || this.data.map;
    this.path = new Path(this.map.path);
    this.abilities = this.buildAbilities();
    this.power = this.buildPower(options.power);
    this.devotion = 0;
    this.blessingPool = new Set(options.blessingPool || this.data.blessings.map((blessing) => blessing.id));
    this.version = 0;
    this.gold = cfg.startGold;
    this.lives = cfg.startLives;
    this.level = 1;
    this.xp = 0;
    this.wave = 0; // number of completed waves
    this.phase = 'prep'; // prep | wave | blessing | forge | over
    this.result = null;
    this.board = new Array(this.map.pads.length).fill(null);
    this.bench = new Array(cfg.benchSize).fill(null);
    this.shop = [];
    this.enemies = [];
    this.effects = [];
    this.spawnQueue = [];
    this.waveTime = 0;
    this.freeRerolls = 0;
    this.blessingOffer = null;
    this.blessingsTaken = [];
    this.lastIncome = null;
    this.usedEncounters = [];
    this.encounterOptions = [];
    this.chosenEncounter = null;
    this.currentEncounter = null;
    this.bossesDefeated = 0;
    this.pendingBlessings = 0;
    this.items = []; // unequipped items (ids)
    this.waveDamage = new Map(); // uid -> { id, star, damage } for the wave being fought
    this.powerDamage = 0;
    this.lastWaveDamage = null; // the report of the last finished wave (damageReport)
    this.forgeOffer = null;
    this.pendingForge = false;
    this.mods = {
      damage: 0,
      attackSpeed: 0,
      range: 0,
      manaGain: 0,
      interestCap: 0,
      rerollDiscount: 0,
      maxUnits: 0,
    };
    this.nextUid = 1;
    this.recomputeTraits();
    if (options.startEffect) this.applyEffect(options.startEffect);
    this.rollShop();
    this.prepareNextWave();
    this.changed();
  }

  // ---- derived values -----------------------------------------------------

  get levelInfo() {
    return this.cfg.levels[this.level - 1];
  }

  get atMaxLevel() {
    return this.levelInfo.xpToNext === null;
  }

  // At max level XP is useless, so an XP reward pays gold instead, at the shop's XP price.
  effectiveReward(reward) {
    if (reward?.type !== 'xp' || !this.atMaxLevel) return reward;
    return { type: 'gold', value: Math.round((reward.value * this.cfg.xpCost) / this.cfg.xpPerBuy) };
  }

  get maxUnits() {
    return this.levelInfo.maxUnits + this.mods.maxUnits;
  }

  get boardCount() {
    return this.board.filter(Boolean).length;
  }

  get rerollCost() {
    return this.freeRerolls > 0 ? 0 : Math.max(0, this.cfg.rerollCost - this.mods.rerollDiscount);
  }

  // null in endless mode: the run only ends when the lives run out.
  get totalWaves() {
    return this.data.waves.endless ? null : this.data.waves.waveCount;
  }

  isBossWave(number) {
    const every = this.data.waves.bossEvery;
    return Boolean(every) && number % every === 0;
  }

  // Waves until the next boss wave, counting the coming one (1 = the next wave is a boss).
  wavesToBoss() {
    const every = this.data.waves.bossEvery;
    if (!every) return null;
    return every - (this.wave % every);
  }

  padPos(index) {
    const [x, y] = this.map.pads[index];
    return { x, y };
  }

  enemyPos(enemy) {
    return this.path.pointAt(enemy.dist);
  }

  unitCost(unit) {
    return this.unitDefs[unit.id].tier * 3 ** (unit.star - 1);
  }

  requirePrep() {
    if (this.phase === 'prep') return true;
    return this.fail('Only during the prep phase');
  }

  // ---- shop and economy ---------------------------------------------------

  rollTier() {
    const odds = this.cfg.tierOdds[Math.min(this.level, this.cfg.tierOdds.length) - 1];
    let roll = this.rng() * odds.reduce((sum, value) => sum + value, 0);
    for (let i = 0; i < odds.length; i++) {
      roll -= odds[i];
      if (roll < 0) return i + 1;
    }
    return 1;
  }

  // A unit owned at 3 stars is maxed out, so it no longer shows up (until sold).
  isMaxedOut(id) {
    return this.locate((unit) => unit.id === id && unit.star === 3).length > 0;
  }

  // Returns null if every unit of that tier is maxed out.
  randomUnitOfTier(tier) {
    const pool = this.data.units.filter((unit) => unit.tier === tier && this.canRoll(unit.id));
    return pool.length ? pool[Math.floor(this.rng() * pool.length)].id : null;
  }

  rollShopSlot() {
    const id = this.randomUnitOfTier(this.rollTier());
    if (id) return id;
    const pool = this.data.units.filter((unit) => this.canRoll(unit.id));
    return pool.length ? pool[Math.floor(this.rng() * pool.length)].id : null;
  }

  canRoll(id) {
    return !this.isMaxedOut(id);
  }

  rollShop() {
    this.shop = Array.from({ length: this.cfg.shopSize }, () => this.rollShopSlot());
  }

  reroll() {
    if (!this.requirePrep()) return false;
    const cost = this.rerollCost;
    if (this.gold < cost) return this.fail('Not enough gold');
    if (this.freeRerolls > 0) this.freeRerolls--;
    else this.gold -= cost;
    this.rollShop();
    this.emit('rerolled');
    this.changed();
    return true;
  }

  buyXp() {
    if (!this.requirePrep()) return false;
    if (this.levelInfo.xpToNext === null) return this.fail('Already at max level');
    if (this.gold < this.cfg.xpCost) return this.fail('Not enough gold');
    this.gold -= this.cfg.xpCost;
    this.addXp(this.cfg.xpPerBuy);
    this.changed();
    return true;
  }

  addXp(amount) {
    if (this.levelInfo.xpToNext === null) return;
    this.xp += amount;
    while (this.levelInfo.xpToNext !== null && this.xp >= this.levelInfo.xpToNext) {
      this.xp -= this.levelInfo.xpToNext;
      this.level++;
      this.emit('leveled');
      this.toast(`Level ${this.level}: ${this.maxUnits} units on board`);
    }
    if (this.levelInfo.xpToNext === null) this.xp = 0;
  }

  buy(shopIndex) {
    if (!this.requirePrep()) return false;
    const id = this.shop[shopIndex];
    if (!id) return false;
    const cost = this.unitDefs[id].tier;
    if (this.gold < cost) return this.fail('Not enough gold');
    const pair = this.pairSlot(shopIndex);
    const slots = pair === null ? [shopIndex] : [shopIndex, pair];
    if (this.gold < cost * slots.length) return this.fail(`Bench is full: both copies cost ${cost * slots.length}g`);
    if (!this.acquire(id, 1, slots.length)) return this.fail('Bench is full');
    this.gold -= cost * slots.length;
    for (const slot of slots) this.shop[slot] = null;
    this.emit('bought');
    this.changed();
    return true;
  }

  // With a full bench and one 1-star copy owned, two copies in the shop are bought together, since only both at
  // once merge. The other copy's shop slot, or null when this slot is bought on its own.
  pairSlot(shopIndex) {
    const id = this.shop[shopIndex];
    if (!id || this.bench.includes(null)) return null;
    if (this.locate((u) => u.id === id && u.star === 1).length !== 1) return null;
    const other = this.shop.findIndex((shopId, index) => shopId === id && index !== shopIndex);
    return other === -1 ? null : other;
  }

  sell(loc) {
    if (!this.requirePrep()) return false;
    const unit = this.getAt(loc);
    if (!unit) return false;
    this.gold += this.unitCost(unit);
    this.items.push(...unit.items); // items go back to the stash, like auto chess
    this.setAt(loc, null);
    this.recomputeTraits();
    this.changed();
    return true;
  }

  // ---- unit placement and merging ----------------------------------------

  createUnit(id, star = 1) {
    return { uid: this.nextUid++, id, star, mana: 0, cooldown: 0, stacks: 0, hasteUntil: 0, hasteAmount: 0, items: [] };
  }

  getAt(loc) {
    return this[loc.zone][loc.index];
  }

  setAt(loc, unit) {
    this[loc.zone][loc.index] = unit;
  }

  // Board entries come first, so a merge keeps the upgraded unit on the board when possible.
  locate(predicate) {
    const found = [];
    for (const zone of ['board', 'bench']) {
      this[zone].forEach((unit, index) => {
        if (unit && predicate(unit)) found.push({ zone, index, unit });
      });
    }
    return found;
  }

  // Adds a new unit to the bench. A full bench still accepts it (or `count` of them) if that completes a merge.
  acquire(id, star = 1, count = 1) {
    const slot = this.bench.indexOf(null);
    if (slot !== -1) {
      this.bench[slot] = this.createUnit(id, star);
      this.mergeAll();
      return true;
    }
    const copies = this.locate((u) => u.id === id && u.star === star).length;
    if (copies + count < 3) return false;
    // Temporary overflow slots, always consumed by the merge.
    for (let i = 0; i < count; i++) this.bench.push(this.createUnit(id, star));
    this.mergeAll();
    this.bench.length = this.cfg.benchSize;
    return true;
  }

  mergeAll() {
    let merged = true;
    while (merged) {
      merged = false;
      const groups = new Map();
      for (const entry of this.locate((unit) => unit.star < 3)) {
        const key = `${entry.unit.id}:${entry.unit.star}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entry);
      }
      for (const entries of groups.values()) {
        if (entries.length < 3) continue;
        const used = entries.slice(0, 3);
        const base = used[0].unit;
        const items = used.flatMap((entry) => entry.unit.items);
        for (const entry of used) this.setAt(entry, null);
        const upgraded = this.createUnit(base.id, base.star + 1);
        // The copies' items move to the upgraded unit; what does not fit goes back to the stash.
        for (const itemId of items) if (!this.attachItem(upgraded, itemId)) this.items.push(itemId);
        this.setAt(used[0], upgraded);
        this.emit('merged');
        this.toast(`${this.unitDefs[base.id].name} reached ${upgraded.star} stars`);
        if (upgraded.star === 3) this.shop = this.shop.map((id) => (id === base.id ? null : id));
        merged = true;
        break;
      }
    }
    this.recomputeTraits();
  }

  move(from, to) {
    if (!this.requirePrep()) return false;
    const moving = this.getAt(from);
    if (!moving) return false;
    const other = this.getAt(to);
    if (from.zone === 'bench' && to.zone === 'board' && !other && this.boardCount >= this.maxUnits) {
      return this.fail(`Board is full (${this.maxUnits} units at level ${this.level})`);
    }
    this.setAt(from, other);
    this.setAt(to, moving);
    this.recomputeTraits();
    if (to.zone === 'board') this.emit('placed');
    this.changed();
    return true;
  }

  // ---- traits ---------------------------------------------------------------

  // Counts unique units on the board, like auto chess (duplicates do not stack a trait).
  recomputeTraits() {
    const counts = {};
    const seen = new Set();
    for (const unit of this.board) {
      if (!unit || seen.has(unit.id)) continue;
      seen.add(unit.id);
      const def = this.unitDefs[unit.id];
      for (const traitId of [def.pantheon, def.domain]) counts[traitId] = (counts[traitId] || 0) + 1;
    }
    this.traits = this.data.traits.map((def) => {
      const count = counts[def.id] || 0; // only units on the board count
      const level = def.thresholds.filter((threshold) => count >= threshold).length;
      return { def, count, level };
    });
    this.traitLevels = Object.fromEntries(this.traits.map((trait) => [trait.def.id, trait.level]));
  }

  traitValue(traitId) {
    const level = this.traitLevels[traitId];
    return level ? this.traitDefs[traitId].effect.values[level - 1] : null;
  }

  // Trait value only if the unit belongs to that trait.
  memberTrait(unitDef, traitId) {
    if (unitDef.pantheon !== traitId && unitDef.domain !== traitId) return null;
    return this.traitValue(traitId);
  }

  // Summed item stats of a unit: { damage, attackSpeed, range, manaGain } as fractions.
  itemBonus(unit) {
    const bonus = { damage: 0, attackSpeed: 0, range: 0, manaGain: 0 };
    for (const itemId of unit.items || []) {
      for (const [stat, value] of Object.entries(this.itemDefs[itemId].stats)) bonus[stat] += value;
    }
    return bonus;
  }

  unitStats(unit) {
    const def = this.unitDefs[unit.id];
    const items = this.itemBonus(unit);
    let damageMult = 1 + this.mods.damage + items.damage + unit.stacks;
    const war = this.memberTrait(def, 'war');
    if (war) damageMult += war;
    let speedMult = 1 + this.mods.attackSpeed + items.attackSpeed;
    const greek = this.memberTrait(def, 'greek');
    if (greek) speedMult += greek;
    if (unit.hasteUntil > this.waveTime) speedMult += unit.hasteAmount;
    return {
      damage: def.damage * this.cfg.starDamageMult[unit.star - 1] * damageMult,
      attackSpeed: def.attackSpeed * speedMult,
      range: def.range * (1 + this.mods.range + items.range),
      manaGain: this.mods.manaGain + items.manaGain,
    };
  }

  // ---- waves ------------------------------------------------------------------

  // Like auto chess: free board slots are filled from the bench (strongest first) when the wave starts.
  autoFillBoard() {
    let placed = 0;
    while (this.boardCount < this.maxUnits) {
      const candidates = this.locate(() => true).filter((entry) => entry.zone === 'bench');
      const freePad = this.board.indexOf(null);
      if (!candidates.length || freePad === -1) break;
      candidates.sort((a, b) => this.unitCost(b.unit) - this.unitCost(a.unit));
      this.setAt({ zone: 'board', index: freePad }, candidates[0].unit);
      this.setAt(candidates[0], null);
      placed++;
    }
    if (placed) {
      this.recomputeTraits();
      this.toast(`Auto-placed ${placed} unit${placed > 1 ? 's' : ''} from the bench`);
    }
  }

  // Fixed waves (first wave, bosses) have one option; the others offer two encounters from the stage pool.
  // Boss waves come every `bossEvery` waves and go round `bossCycle`; enemy HP keeps scaling with the wave.
  prepareNextWave() {
    const number = this.wave + 1;
    const waves = this.data.waves;
    const realm = waves.realms[this.realm]; // the realm's first wave and boss cycle
    let fixedId = realm.fixed[number];
    if (!fixedId && this.isBossWave(number)) {
      fixedId = realm.bossCycle[(number / waves.bossEvery - 1) % realm.bossCycle.length];
    }
    if (fixedId) {
      this.encounterOptions = [this.encounterDefs[fixedId]];
      this.chosenEncounter = this.encounterOptions[0];
      return;
    }
    const stage = waves.stages.find((entry) => number >= entry.fromWave && (entry.toWave === null || number <= entry.toWave));
    const pool = this.data.waves.encounters.filter((encounter) => encounter.stage === stage.id && encounter.realm === this.realm);
    const fresh = pool.filter((encounter) => !this.usedEncounters.includes(encounter.id));
    const source = fresh.length >= 2 ? fresh : pool;
    const options = [];
    while (options.length < 2 && source.length) {
      options.push(source.splice(Math.floor(this.rng() * source.length), 1)[0]);
    }
    this.encounterOptions = options;
    this.chosenEncounter = null;
  }

  chooseEncounter(index) {
    if (!this.requirePrep()) return false;
    const encounter = this.encounterOptions[index];
    if (!encounter) return false;
    this.chosenEncounter = encounter;
    this.changed();
    return true;
  }

  startWave() {
    if (!this.requirePrep()) return false;
    if (!this.chosenEncounter) return this.fail('Choose the next wave first');
    this.autoFillBoard();
    if (this.boardCount === 0) return this.fail('Place at least one unit on the board');
    const encounter = this.chosenEncounter;
    this.currentEncounter = encounter;
    this.usedEncounters.push(encounter.id);
    this.spawnQueue = [];
    for (const group of encounter.groups) {
      for (let i = 0; i < group.count; i++) {
        this.spawnQueue.push({ at: (group.delay || 0) + i * group.interval, enemy: group.enemy });
      }
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
    this.waveTime = 0;
    this.enemies = [];
    this.effects = [];
    this.waveDamage = new Map();
    this.powerDamage = 0;
    for (const unit of this.board) {
      if (!unit) continue;
      this.waveDamage.set(unit.uid, { uid: unit.uid, id: unit.id, star: unit.star, damage: 0 });
      unit.mana = 0;
      unit.cooldown = 0;
      unit.stacks = 0;
      unit.hasteUntil = 0;
      unit.frozenUntil = 0;
    }
    this.phase = 'wave';
    this.emit(encounter.boss ? 'bossStarted' : 'waveStarted');
    this.changed();
    return true;
  }

  update(dt) {
    if (this.phase !== 'wave') {
      this.updateEffects(dt);
      return;
    }
    this.waveTime += dt;
    while (this.spawnQueue.length && this.spawnQueue[0].at <= this.waveTime) {
      this.spawnEnemy(this.spawnQueue.shift().enemy);
    }
    this.enemyTraits(dt);
    this.moveEnemies(dt);
    if (this.phase !== 'wave') return; // the run was lost this frame
    this.updateUnits(dt);
    this.enemies = this.enemies.filter((enemy) => enemy.alive);
    this.updateEffects(dt);
    if (!this.spawnQueue.length && !this.enemies.length) this.endWave();
  }

  // dist: where on the road it appears (split and summoned enemies appear where their parent is).
  spawnEnemy(id, dist = 0) {
    const def = this.enemyDefs[id];
    const hp = def.hp * this.waveHpScale();
    this.enemies.push({
      uid: this.nextUid++,
      def,
      hp,
      maxHp: hp,
      dist,
      shield: def.shield || 0, // hits it ignores outright
      revived: false,
      lastHitAt: this.waveTime,
      speedBonus: 0, // pack: grows as packmates fall
      nextCastAt: this.waveTime + (def.freeze?.every ?? def.summon?.every ?? 0),
      nextPulseAt: this.waveTime,
      slow: 0,
      slowUntil: 0,
      stunUntil: 0,
      shred: 0,
      amplify: 0,
      shredUntil: 0,
      alive: true,
    });
  }

  // Speed now: base, packmates lost, enrage, slow.
  enemySpeed(enemy) {
    const def = enemy.def;
    const slow = enemy.slowUntil > this.waveTime ? enemy.slow : 0;
    const enraged = def.enrage && enemy.hp / enemy.maxHp < def.enrage.below;
    return def.speed * (1 + enemy.speedBonus) * (enraged ? def.enrage.speed : 1) * (1 - slow);
  }

  // What enemies do besides walking: regenerate, heal others, freeze units, summon.
  enemyTraits(dt) {
    const now = this.waveTime;
    for (const enemy of [...this.enemies]) {
      if (!enemy.alive) continue;
      const def = enemy.def;
      if (def.regen && now - enemy.lastHitAt >= def.regen.delay) {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * def.regen.perSecond * dt);
      }
      if (enemy.stunUntil > now) continue;
      const pos = this.enemyPos(enemy);
      if (def.heal) {
        for (const other of this.enemiesInRadius(pos, def.heal.radius)) {
          if (other !== enemy) other.hp = Math.min(other.maxHp, other.hp + other.maxHp * def.heal.perSecond * dt);
        }
        if (now >= enemy.nextPulseAt) {
          enemy.nextPulseAt = now + 1;
          this.enemyEffect('heal', pos, def.heal.radius, '#7de39a');
        }
      }
      if (def.freeze && now >= enemy.nextCastAt) {
        enemy.nextCastAt = now + def.freeze.every;
        const index = this.nearestUnitPad(pos, def.freeze.range);
        if (index !== -1) {
          this.board[index].frozenUntil = now + def.freeze.duration;
          this.enemyEffect('freeze', this.padPos(index), this.map.padRadius, '#9fe3ff', index);
        }
      }
      if (def.summon && now >= enemy.nextCastAt) {
        enemy.nextCastAt = now + def.summon.every;
        for (let i = 0; i < def.summon.count; i++) this.spawnEnemy(def.summon.enemy, Math.max(0, enemy.dist - 10 - i * 12));
        this.enemyEffect('summon', pos, def.radius * 2, def.color);
      }
    }
  }

  nearestUnitPad(point, range) {
    let best = -1;
    let bestDist = range;
    this.board.forEach((unit, index) => {
      if (!unit) return;
      const pos = this.padPos(index);
      const d = Math.hypot(pos.x - point.x, pos.y - point.y);
      if (d <= bestDist) {
        best = index;
        bestDist = d;
      }
    });
    return best;
  }

  enemyEffect(type, point, radius, color, pad) {
    this.pushEffect({ type: 'ring', x: point.x, y: point.y, r: radius, color, ttl: 0.45, max: 0.45, source: { kind: 'enemy', type, pad } });
  }

  moveEnemies(dt) {
    for (const enemy of this.enemies) {
      if (!enemy.alive || enemy.stunUntil > this.waveTime) continue;
      enemy.dist += this.enemySpeed(enemy) * dt;
      if (enemy.dist < this.path.length) continue;
      enemy.alive = false;
      this.lives -= enemy.def.lives;
      this.emit('leaked');
      this.changed();
      if (this.lives <= 0) {
        this.lives = 0;
        this.finish('lose');
        return;
      }
    }
  }

  updateUnits(dt) {
    this.board.forEach((unit, index) => {
      if (!unit || unit.frozenUntil > this.waveTime) return; // frozen units neither attack nor recover
      const def = this.unitDefs[unit.id];
      const pos = this.padPos(index);
      const stats = this.unitStats(unit);
      unit.cooldown -= dt;
      if (unit.cooldown > 0) return;
      const target = this.leadingEnemyInRange(pos, stats.range);
      if (!target) {
        unit.cooldown = 0;
        return;
      }
      unit.cooldown = 1 / stats.attackSpeed;
      this.effectSource = { kind: 'attack', pad: index, id: unit.id };
      this.attack(unit, def, pos, target, stats);
      this.effectSource = null;
      unit.mana = Math.min(def.mana, unit.mana + this.cfg.manaPerAttack * (1 + stats.manaGain));
      if (unit.mana >= def.mana) {
        // Without a target the mana stays full and the ability fires on the next attack.
        const abilityTarget = target.alive ? target : this.leadingEnemyInRange(pos, stats.range);
        if (abilityTarget) this.castAbility(unit, index, this.enemyPos(abilityTarget), abilityTarget);
      }
    });
  }

  updateEffects(dt) {
    for (const effect of this.effects) effect.ttl -= dt;
    this.effects = this.effects.filter((effect) => effect.ttl > 0);
  }

  endWave() {
    this.lastWaveDamage = this.damageReport();
    this.wave++;
    this.enemies = [];
    const encounter = this.currentEncounter;
    if (encounter.boss) {
      this.bossesDefeated++;
      // The realm's boss has fallen: the next waves come from another realm.
      this.realm = this.randomRealm(this.realm); // the waves change; the layout stays
      const foes = this.data.enemies.filter((enemy) => enemy.realm === this.realm && !enemy.minion && !enemy.boss);
      this.emit('realmChanged', this.realm);
      this.toast(`New foes approach: ${foes.map((enemy) => enemy.name).join(' · ')}`);
    }
    if (this.totalWaves && this.wave >= this.totalWaves) {
      this.finish('win');
      return;
    }
    const trickery = this.traitValue('trickery');
    const { base, interest, bonus, total: income } = this.incomePreview();
    this.gold += income;
    this.lastIncome = { base, interest, bonus, total: income };
    this.freeRerolls = trickery ? trickery.freeRerolls : 0;
    this.addXp(this.cfg.xpPerWave);

    let blessings = this.wave % this.cfg.blessingEveryWaves === 0 ? 1 : 0;
    const reward = this.effectiveReward(encounter.reward);
    if (reward?.type === 'blessing') blessings++;
    else if (reward) this.applyEffect(reward);
    this.emit('waveCleared');
    this.toast(`Wave ${this.wave} cleared: +${income} gold${reward ? `, reward: ${describeReward(reward)}` : ''}`);

    this.rollShop();
    this.prepareNextWave();
    this.pendingBlessings = blessings;
    this.pendingForge = Boolean(encounter.boss); // Hephaestus opens his forge after every boss
    this.phase = 'prep';
    this.nextBlessingOrPrep();
    this.changed();
  }

  // Gold paid when the coming wave is cleared, if gold stays as it is now (the UI shows this).
  // Encounter rewards are separate (describeReward).
  incomePreview() {
    const per = this.cfg.interestPer;
    const cap = this.cfg.interestCap + this.mods.interestCap;
    const interest = Math.min(Math.floor(this.gold / per), cap);
    const trickery = this.traitValue('trickery');
    const bonus = trickery ? trickery.gold : 0;
    const base = this.cfg.baseIncome;
    // Gold still needed for the next interest step (null once at the cap).
    const toNext = interest < cap ? per * (interest + 1) - this.gold : null;
    return { base, interest, cap, per, bonus, total: base + interest + bonus, toNext };
  }

  runSummary() {
    return { waves: this.wave, bosses: this.bossesDefeated, win: this.result === 'win' };
  }

  finish(result) {
    this.result = result;
    this.phase = 'over';
    this.changed();
    this.emit('over', result);
  }

  // ---- combat -------------------------------------------------------------

  enemiesInRadius(point, radius) {
    return this.enemies.filter((enemy) => {
      if (!enemy.alive) return false;
      const pos = this.enemyPos(enemy);
      return Math.hypot(pos.x - point.x, pos.y - point.y) <= radius + enemy.def.radius;
    });
  }

  // "First" targeting: the enemy furthest along the path.
  leadingEnemyInRange(point, range) {
    let best = null;
    for (const enemy of this.enemiesInRadius(point, range)) {
      if (!best || enemy.dist > best.dist) best = enemy;
    }
    return best;
  }

  attack(unit, def, pos, target, stats) {
    const color = this.traitDefs[def.domain].color;
    const targetPos = this.enemyPos(target);
    this.hit(unit, def, target, stats.damage);
    this.addLine(pos, targetPos, color, 1.5);
    const chains = this.memberTrait(def, 'storm');
    if (!chains) return;
    const hitSet = new Set([target.uid]);
    let from = targetPos;
    for (let i = 0; i < chains; i++) {
      const next = this.enemiesInRadius(from, 110).find((enemy) => !hitSet.has(enemy.uid));
      if (!next) break;
      hitSet.add(next.uid);
      const nextPos = this.enemyPos(next);
      this.hit(unit, def, next, stats.damage * this.cfg.chainDamageFactor);
      this.addLine(from, nextPos, color, 1);
      from = nextPos;
    }
  }

  // Basic attack hit: applies on-hit trait effects.
  hit(unit, def, enemy, rawDamage) {
    if (!enemy.alive) return;
    const egyptian = this.memberTrait(def, 'egyptian');
    if (egyptian) {
      const active = enemy.shredUntil > this.waveTime;
      enemy.shred = Math.max(active ? enemy.shred : 0, egyptian.shred);
      enemy.amplify = Math.max(active ? enemy.amplify : 0, egyptian.amplify);
      enemy.shredUntil = this.waveTime + 3;
    }
    this.damage(enemy, rawDamage, unit);
    const death = this.memberTrait(def, 'death');
    if (death && enemy.alive) {
      this.applySlow(enemy, death.slow, 1.5);
      if (!enemy.def.boss && enemy.hp / enemy.maxHp < death.execute) this.kill(enemy, unit, true);
    }
  }

  // Returns true if the enemy died.
  damage(enemy, rawDamage, unit, ignoreArmor = false) {
    if (!enemy.alive) return false;
    enemy.lastHitAt = this.waveTime;
    if (enemy.shield > 0) {
      enemy.shield--; // the shield takes the whole hit
      if (!enemy.shield) this.enemyEffect('shieldBreak', this.enemyPos(enemy), enemy.def.radius * 1.6, '#d9c27a');
      return false;
    }
    const exposed = enemy.shredUntil > this.waveTime; // hit by an Egyptian member lately
    const shred = exposed ? enemy.shred : 0;
    const amplify = exposed ? enemy.amplify : 0;
    const armor = ignoreArmor ? 0 : Math.max(0, enemy.def.armor - shred);
    const amount = Math.max(rawDamage - armor, rawDamage * this.cfg.minDamageFraction) * (1 + amplify);
    this.creditDamage(unit, Math.min(enemy.hp, amount)); // overkill does not count
    enemy.hp -= amount;
    if (enemy.hp > 0) return false;
    this.kill(enemy, unit);
    return !enemy.alive; // a revive keeps it on its feet
  }

  // Damage meter: unit damage per wave; unit null is the patron power.
  creditDamage(unit, amount) {
    if (amount <= 0) return;
    if (!unit) {
      this.powerDamage += amount;
      return;
    }
    const entry = this.waveDamage.get(unit.uid) ?? { uid: unit.uid, id: unit.id, star: unit.star, damage: 0 };
    entry.damage += amount;
    this.waveDamage.set(unit.uid, entry);
  }

  // Damage dealt so far this wave, highest first.
  damageReport() {
    const rows = [...this.waveDamage.values()].map((entry) => ({ ...entry })).sort((a, b) => b.damage - a.damage);
    return { wave: this.wave + 1, rows, power: this.powerDamage };
  }

  // execute: killed by an execute (Death, Anubis), which also stops a revive.
  kill(enemy, unit, execute = false) {
    const def = enemy.def;
    if (def.revive && !enemy.revived && !execute) {
      enemy.revived = true;
      enemy.hp = enemy.maxHp * def.revive;
      this.enemyEffect('revive', this.enemyPos(enemy), def.radius * 2, def.color);
      return;
    }
    // An execute kills with HP left: that HP counts as the killer's damage.
    this.creditDamage(unit, Math.max(0, enemy.hp));
    enemy.alive = false;
    enemy.hp = 0;
    this.gainDevotion(enemy);
    if (def.split) {
      for (let i = 0; i < def.split.count; i++) this.spawnEnemy(def.split.enemy, Math.max(0, enemy.dist - i * 8));
    }
    if (def.pack) {
      for (const mate of this.enemies) {
        if (mate.alive && mate.def.id === def.id) mate.speedBonus = Math.min(def.pack.max, mate.speedBonus + def.pack.speed);
      }
    }
    if (unit) {
      const norse = this.memberTrait(this.unitDefs[unit.id], 'norse');
      if (norse) unit.stacks += norse;
    }
    const pos = this.enemyPos(enemy);
    const source = { kind: 'kill', uid: enemy.uid };
    this.pushEffect({ type: 'ring', x: pos.x, y: pos.y, r: enemy.def.radius * 1.8, color: enemy.def.color, ttl: 0.3, max: 0.3, source });
  }

  applySlow(enemy, amount, duration) {
    if (enemy.def.flying) return; // nothing holds back a flyer
    const active = enemy.slowUntil > this.waveTime;
    enemy.slow = active ? Math.max(enemy.slow, amount) : amount;
    enemy.slowUntil = Math.max(enemy.slowUntil, this.waveTime + duration);
  }

  addLine(a, b, color, width) {
    this.pushEffect({ type: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y, color, width, ttl: 0.12, max: 0.12, source: this.effectSource });
  }

  addRing(point, radius, color) {
    this.pushEffect({ type: 'ring', x: point.x, y: point.y, r: radius, color, ttl: 0.45, max: 0.45, fill: true, source: this.effectSource });
  }

  pushEffect(effect) {
    this.effects.push(effect);
    this.emit('effect', effect);
  }

  // ---- abilities ----------------------------------------------------------

  // Unit abilities always auto-cast. "{key}" placeholders in their text are filled from the data.
  buildAbilities() {
    const abilities = {};
    for (const def of this.data.units) abilities[def.id] = { ...def.ability, text: formatAbilityText(def.ability) };
    return abilities;
  }

  castAbility(unit, index, point, target) {
    const def = this.unitDefs[unit.id];
    const ability = this.abilities[unit.id];
    const stats = this.unitStats(unit);
    const pos = this.padPos(index);
    const color = this.traitDefs[def.domain].color;
    const power = stats.damage * (ability.multiplier || 0);
    unit.mana = 0;
    this.effectSource = { kind: 'ability', pad: index, id: unit.id, type: ability.type };

    switch (ability.type) {
      case 'bigShot': {
        if (!target) break;
        const killed = this.damage(target, power, unit);
        if (killed && ability.goldOnKill) {
          this.gold += ability.goldOnKill;
          this.changed();
        }
        this.addLine(pos, point, color, 4);
        break;
      }
      case 'slowAura': {
        for (const enemy of this.enemiesInRadius(pos, stats.range)) {
          if (!this.damage(enemy, power, unit)) this.applySlow(enemy, ability.slow, ability.duration);
        }
        this.addRing(pos, stats.range, color);
        break;
      }
      case 'volley': {
        const targets = this.enemiesInRadius(pos, stats.range)
          .sort((a, b) => b.dist - a.dist)
          .slice(0, ability.targets);
        for (const enemy of targets) {
          this.addLine(pos, this.enemyPos(enemy), color, 3);
          this.damage(enemy, power, unit);
        }
        break;
      }
      case 'nova':
        this.areaNova(point, ability, power, unit, color);
        break;
      case 'pushBack': {
        if (!target) break;
        const killed = this.damage(target, power, unit);
        if (!killed && !target.def.boss && !target.def.flying) target.dist = Math.max(0, target.dist - ability.distance);
        this.addLine(pos, point, color, 4);
        break;
      }
      case 'reap': {
        const targets = this.enemiesInRadius(pos, stats.range)
          .sort((a, b) => a.hp - b.hp)
          .slice(0, ability.targets);
        for (const enemy of targets) {
          this.addLine(pos, this.enemyPos(enemy), color, 3);
          this.damage(enemy, power, unit);
        }
        break;
      }
      case 'allyHaste': {
        this.board.forEach((ally, allyIndex) => {
          if (!ally) return;
          const allyPos = this.padPos(allyIndex);
          if (Math.hypot(allyPos.x - pos.x, allyPos.y - pos.y) > ability.radius) return;
          ally.hasteUntil = this.waveTime + ability.duration;
          ally.hasteAmount = ability.attackSpeed;
        });
        this.addRing(pos, ability.radius, color);
        break;
      }
      case 'judgement':
        this.areaJudgement(point, ability, power, unit, color);
        break;
      default:
        console.warn(`Unknown ability type: ${ability.type}`);
    }
    this.effectSource = null;
    this.emit('ability', { unit, def });
  }

  // Area effects shared by unit abilities and patron powers (unit is null for powers).
  areaNova(point, ability, damage, unit, color) {
    for (const enemy of this.enemiesInRadius(point, ability.radius)) {
      if (this.damage(enemy, damage, unit)) continue;
      if (ability.slow) this.applySlow(enemy, ability.slow, ability.duration);
      if (ability.stun) enemy.stunUntil = Math.max(enemy.stunUntil, this.waveTime + ability.stun);
    }
    this.addRing(point, ability.radius, color);
  }

  areaJudgement(point, ability, damage, unit, color) {
    for (const enemy of this.enemiesInRadius(point, ability.radius)) {
      if (enemy.def.boss) this.damage(enemy, enemy.maxHp * ability.bossPercent, unit, true);
      else if (enemy.hp / enemy.maxHp < ability.executeBelow) this.kill(enemy, unit, true);
      else this.damage(enemy, damage, unit);
    }
    this.addRing(point, ability.radius, color);
  }

  // ---- patron power -----------------------------------------------------------

  // The loadout power ({ id, rank } from the Temple). It costs Devotion, not mana, and ignores the board.
  buildPower(choice) {
    const def = choice && this.data.powers.powers.find((entry) => entry.id === choice.id);
    if (!def) return null;
    const power = { ...def, rank: choice.rank || 0 };
    for (const step of def.ranks.slice(0, power.rank)) {
      for (const [key, value] of Object.entries(step.add)) power[key] = (power[key] || 0) + value;
    }
    power.text = formatAbilityText(power);
    return power;
  }

  // Enemy HP grows linearly per wave. After `endlessRampFrom` every wave also multiplies it for good:
  // a small step (`endlessRamp`) on normal waves and a big one (`bossRamp`) on boss waves, so an endless
  // run gets harder in jumps at each boss and eventually outgrows any board.
  // `wave` is the number of waves cleared, so the wave being fought is wave + 1.
  hpCurve(wave = this.wave) {
    const linear = 1 + this.cfg.hpScalePerWave * wave;
    let ramp = 1;
    for (let number = (this.cfg.endlessRampFrom ?? Infinity) + 1; number <= wave + 1; number++) {
      ramp *= this.isBossWave(number) ? this.cfg.bossRamp ?? 1 : this.cfg.endlessRamp ?? 1;
    }
    return { linear, ramp };
  }

  waveHpScale(wave = this.wave) {
    const { linear, ramp } = this.hpCurve(wave);
    return linear * ramp;
  }

  // Power damage keeps the linear growth but only part of the compounding ramp (`powerRampShare`,
  // an exponent): it stays useful late, but falls behind enemy HP so the board has to carry the run.
  get powerScale() {
    const { linear, ramp } = this.hpCurve();
    return linear * ramp ** (this.cfg.powerRampShare ?? 1);
  }

  get powerReady() {
    return Boolean(this.power) && this.phase === 'wave' && this.devotion >= this.power.cost;
  }

  // Devotion changes every kill, so it does not bump the version (the UI reads it per frame).
  gainDevotion(enemy) {
    const rules = this.data.powers.devotion;
    this.devotion = Math.min(rules.max, this.devotion + (enemy.def.boss ? rules.perBoss : rules.perKill));
  }

  castPower(x, y) {
    if (!this.powerReady) return false;
    this.devotion -= this.power.cost;
    const point = { x, y };
    const damage = this.power.damage * this.powerScale;
    const color = '#ffd76a';
    this.effectSource = { kind: 'power', id: this.power.id, type: this.power.type };
    if (this.power.type === 'judgement') this.areaJudgement(point, this.power, damage, null, color);
    else this.areaNova(point, this.power, damage, null, color);
    this.effectSource = null;
    this.emit('power', this.power);
    return true;
  }

  // ---- blessings ----------------------------------------------------------

  // Shows the next pending blessing choice, or returns to prep if none are left (or the pool is empty).
  nextBlessingOrPrep() {
    if (this.pendingBlessings > 0) {
      this.pendingBlessings--;
      this.offerBlessings();
      if (this.blessingOffer.length) {
        this.phase = 'blessing';
        return;
      }
    }
    this.blessingOffer = null;
    if (this.pendingForge) {
      this.pendingForge = false;
      this.rollForge();
      this.phase = 'forge';
      return;
    }
    this.phase = 'prep';
  }

  blessingCount(id) {
    return this.blessingsTaken.filter((taken) => taken === id).length;
  }

  // Blessings repeat and stack (endless runs need something to grow into); `max` limits a few.
  offerBlessings() {
    const maxLevel = this.atMaxLevel;
    const pool = this.data.blessings.filter(
      (blessing) =>
        this.blessingPool.has(blessing.id) &&
        this.blessingCount(blessing.id) < (blessing.max ?? Infinity) &&
        !(maxLevel && blessing.effect.type === 'xp'), // XP is useless at the top level
    );
    const offer = [];
    while (offer.length < this.cfg.blessingChoices && pool.length) {
      offer.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
    }
    this.blessingOffer = offer;
  }

  chooseBlessing(choiceIndex) {
    if (this.phase !== 'blessing') return false;
    const blessing = this.blessingOffer[choiceIndex];
    if (!blessing) return false;
    this.applyEffect(blessing.effect);
    this.blessingsTaken.push(blessing.id);
    this.nextBlessingOrPrep();
    this.recomputeTraits();
    this.changed();
    return true;
  }

  // ---- items and Hephaestus' forge ------------------------------------------------

  // The item two components forge into (every pair has one).
  recipeFor(a, b) {
    return this.data.items.recipes.find((recipe) => {
      const [x, y] = recipe.from;
      return (x === a && y === b) || (x === b && y === a);
    });
  }

  // Puts an item on a unit. A component joins the unit's first loose component into a finished item,
  // like auto chess, so it needs no free slot. Returns the resulting item def, or null if it does not fit.
  attachItem(unit, itemId) {
    const def = this.itemDefs[itemId];
    if (def.kind === 'component') {
      const index = unit.items.findIndex((other) => this.itemDefs[other].kind === 'component');
      if (index !== -1) {
        const recipe = this.recipeFor(unit.items[index], itemId);
        unit.items[index] = recipe.id;
        return this.itemDefs[recipe.id];
      }
    }
    if (unit.items.length >= this.data.items.slots) return null;
    unit.items.push(itemId);
    return def;
  }

  // Items stay on a unit until it is sold (then they return to the stash).
  equip(itemIndex, loc) {
    if (!this.requirePrep()) return false;
    const itemId = this.items[itemIndex];
    const unit = this.getAt(loc);
    if (!itemId || !unit) return false;
    const result = this.attachItem(unit, itemId);
    if (!result) return this.fail(`${this.unitDefs[unit.id].name} has no free item slot`);
    this.items.splice(itemIndex, 1);
    if (result.id !== itemId) this.toast(`Forged ${result.name}`);
    this.changed();
    return true;
  }

  // Takes an item off a unit, back into the stash (it stays whole: a finished item does not split).
  unequip(loc, slot) {
    if (!this.requirePrep()) return false;
    const unit = this.getAt(loc);
    const itemId = unit?.items[slot];
    if (!itemId) return false;
    if (this.items.length >= this.data.items.inventorySize) return this.fail('Item stash is full');
    unit.items.splice(slot, 1);
    this.items.push(itemId);
    this.changed();
    return true;
  }

  itemSellValue(itemId) {
    const forge = this.data.items.forge;
    return this.itemDefs[itemId].kind === 'component' ? forge.componentSell : forge.completedSell;
  }

  sellItem(index) {
    if (!this.requirePrep()) return false;
    const itemId = this.items[index];
    if (!itemId) return false;
    this.gold += this.itemSellValue(itemId);
    this.items.splice(index, 1);
    this.changed();
    return true;
  }

  itemCost(itemId) {
    const forge = this.data.items.forge;
    return this.itemDefs[itemId].kind === 'component' ? forge.componentCost : forge.completedCost;
  }

  rollForge() {
    const { components, recipes, forge } = this.data.items;
    this.forgeOffer = Array.from({ length: forge.offerSize }, () => {
      const pool = this.rng() < forge.completedChance ? recipes : components;
      return pool[Math.floor(this.rng() * pool.length)].id;
    });
  }

  forgeBuy(index) {
    if (this.phase !== 'forge') return false;
    const itemId = this.forgeOffer[index];
    if (!itemId) return false;
    const cost = this.itemCost(itemId);
    if (this.gold < cost) return this.fail('Not enough gold');
    if (this.items.length >= this.data.items.inventorySize) return this.fail('Item stash is full');
    this.gold -= cost;
    this.items.push(itemId);
    this.forgeOffer[index] = null;
    this.changed();
    return true;
  }

  forgeReroll() {
    if (this.phase !== 'forge') return false;
    const cost = this.data.items.forge.rerollCost;
    if (this.gold < cost) return this.fail('Not enough gold');
    this.gold -= cost;
    this.rollForge();
    this.changed();
    return true;
  }

  leaveForge() {
    if (this.phase !== 'forge') return false;
    this.forgeOffer = null;
    this.phase = 'prep';
    this.changed();
    return true;
  }

  // Shared by blessings, encounter rewards and starting boons.
  applyEffect(effect) {
    switch (effect.type) {
      case 'gold':
        this.gold += effect.value;
        break;
      case 'xp':
        this.addXp(effect.value);
        break;
      case 'lives':
        this.lives += effect.value;
        break;
      case 'randomUnit': {
        const id = this.randomUnitOfTier(effect.tier);
        if (!id || !this.acquire(id)) {
          this.gold += effect.tier;
          this.toast(`${id ? 'Bench full' : 'All tier ' + effect.tier + ' units maxed out'}: got ${effect.tier} gold instead`);
        }
        break;
      }
      default:
        this.mods[effect.type] += effect.value;
    }
  }
}
