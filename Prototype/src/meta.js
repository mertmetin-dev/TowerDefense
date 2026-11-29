// Progress kept between runs: Favor currency, unlocks and run stats.
// Storage is injected (localStorage in the browser, an in-memory stub in tests).
// v3: progress shape changed twice (unit unlocks, then god skills), so older saves are not reused.
const STORAGE_KEY = 'pantheon-td-meta-v3';

export class Meta {
  constructor(data, storage = null) {
    this.data = data;
    this.def = data.meta;
    this.storage = storage;
    this.state = this.load();
  }

  // powers: { powerId: rank } for unlocked patron powers (rank 0 = unlocked, no upgrades yet).
  // pet: the companion picked in the Temple (null until one is chosen); only the 3D view uses it.
  defaultState() {
    return { favor: 0, unlocked: [], powers: this.freePowers(), runs: 0, wins: 0, bestWave: 0, pet: null };
  }

  setPet(petId) {
    this.state.pet = petId;
    this.save();
  }

  // Powers with no unlock cost are always available, so the first run already has one.
  freePowers() {
    return Object.fromEntries(this.data.powers.powers.filter((power) => !power.unlockCost).map((power) => [power.id, 0]));
  }

  // Storage can be missing or throw (private mode, blocked site data); progress then lives in memory only.
  load() {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        return { ...this.defaultState(), ...saved, powers: { ...this.freePowers(), ...saved.powers } };
      }
    } catch (error) {
      console.warn('Could not load meta progress', error);
    }
    return this.defaultState();
  }

  save() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (error) {
      console.warn('Could not save meta progress', error);
    }
  }

  wipe() {
    this.state = this.defaultState();
    this.save();
  }

  isUnlocked(unlockId) {
    return this.state.unlocked.includes(unlockId);
  }

  // Refs (unit or blessing ids) that still need an unlock.
  lockedRefs(kind) {
    return new Set(
      this.def.unlocks
        .filter((unlock) => unlock.kind === kind && !this.isUnlocked(unlock.id))
        .map((unlock) => unlock.ref),
    );
  }

  blessingPool() {
    const locked = this.lockedRefs('blessing');
    return this.data.blessings.filter((blessing) => !locked.has(blessing.id)).map((blessing) => blessing.id);
  }

  startOptions() {
    return this.def.unlocks.filter((unlock) => unlock.kind === 'start' && this.isUnlocked(unlock.id));
  }

  unlock(unlockId) {
    const unlock = this.def.unlocks.find((entry) => entry.id === unlockId);
    if (!unlock || this.isUnlocked(unlockId) || this.state.favor < unlock.cost) return false;
    this.state.favor -= unlock.cost;
    this.state.unlocked.push(unlockId);
    this.save();
    return true;
  }

  powerDef(powerId) {
    return this.data.powers.powers.find((power) => power.id === powerId);
  }

  // null = locked, 0 = unlocked, 1+ = upgraded.
  powerRank(powerId) {
    return this.state.powers[powerId] ?? null;
  }

  unlockedPowers() {
    return this.data.powers.powers.filter((power) => this.powerRank(power.id) !== null);
  }

  // Favor cost of the next step (unlock or rank up), or null at max rank.
  nextPowerCost(powerId) {
    const power = this.powerDef(powerId);
    const rank = this.powerRank(powerId);
    if (rank === null) return power.unlockCost;
    return power.ranks[rank]?.cost ?? null;
  }

  advancePower(powerId) {
    const cost = this.nextPowerCost(powerId);
    if (cost === null || this.state.favor < cost) return false;
    this.state.favor -= cost;
    const rank = this.powerRank(powerId);
    this.state.powers[powerId] = rank === null ? 0 : rank + 1;
    this.save();
    return true;
  }

  // loadout: { power: powerId, boon: start unlock id or null }. Locked choices are ignored.
  runOptions(loadout = {}) {
    const boon = loadout.boon && this.startOptions().find((unlock) => unlock.id === loadout.boon);
    const powerRank = loadout.power ? this.powerRank(loadout.power) : null;
    return {
      power: powerRank === null ? null : { id: loadout.power, rank: powerRank },
      blessingPool: this.blessingPool(),
      startEffect: boon ? boon.effect : null,
    };
  }

  favorFor(summary) {
    const favor = this.def.favor;
    return summary.waves * favor.perWave + summary.bosses * favor.perBoss + (summary.win ? favor.win : 0);
  }

  // Banks the Favor of a finished run and returns the amount.
  recordRun(summary) {
    const earned = this.favorFor(summary);
    this.state.favor += earned;
    this.state.runs++;
    if (summary.win) this.state.wins++;
    this.state.bestWave = Math.max(this.state.bestWave, summary.waves);
    this.save();
    return earned;
  }
}
