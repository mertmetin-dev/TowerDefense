// Animal enemies (wolf, locust, scarab, Apep). Modelled like the pets (Art/BlenderScripts/critters_build.py): rigid
// parts under named pivots, no skeleton, so no KayKit clips. <Name>_Body at the origin; under it _Head, _Tail,
// _Leg0.._Leg5 (pairs front to back, even = left), _WingL/_WingR, and for Apep a chain _Neck, _Seg1.._Seg8, each
// under the one before. Critter turns those pivots every frame: a gait, a flinch when stunned, a roll when it dies.
// Facing +z, like the other models.

// gait: 'trot' (four legs, diagonal pairs), 'skitter' (six legs, alternating tripods), 'slither' (Apep's chain).
// buzz: the wings flutter while it moves.
export const CRITTER_GAITS = {
  Wolf: { gait: 'trot', rate: 1.5 },
  Locust: { gait: 'skitter', rate: 2.4, buzz: true },
  Scarab: { gait: 'skitter', rate: 2.2 },
  Apep: { gait: 'slither', rate: 0.7 },
};

export class Critter {
  constructor(model, name) {
    const pivots = {};
    model.traverse((obj) => {
      const match = !obj.isMesh && /^[A-Za-z]+_(\w+)$/.exec(obj.name);
      if (match) pivots[match[1]] = obj;
    });
    this.def = CRITTER_GAITS[name];
    this.body = pivots.Body;
    this.head = pivots.Head || null;
    this.tail = pivots.Tail || null;
    this.legs = [0, 1, 2, 3, 4, 5].map((i) => pivots[`Leg${i}`]).filter(Boolean);
    this.wings = [pivots.WingL, pivots.WingR].filter(Boolean);
    this.chain = [pivots.Neck, ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => pivots[`Seg${i}`])].filter(Boolean);
    this.phase = Math.random();
    this.clock = Math.random() * 10;
    this.flinchT = 0;
    this.deathT = -1;
  }

  // A short recoil, for a stun.
  flinch() {
    this.flinchT = 0.35;
  }

  die() {
    this.deathT = 0;
  }

  // pace: how fast it moves now, 1 = normal; dt is already slowed down by the caller while stunned.
  update(dt, pace = 1) {
    this.clock += dt;
    const dying = this.deathT >= 0;
    if (dying) this.deathT += dt;
    else this.phase = (this.phase + dt * this.def.rate * pace) % 1;
    this.flinchT = Math.max(0, this.flinchT - dt);
    const a = this.phase * Math.PI * 2;
    const s = Math.sin(a);

    this.body.position.y = 0;
    this.body.rotation.set(0, 0, 0);
    if (this.head) this.head.rotation.set(0, 0, 0);
    if (this.tail) this.tail.rotation.set(0, 0, 0);
    for (const leg of this.legs) leg.rotation.set(0, 0, 0);
    for (const link of this.chain) link.rotation.set(0, 0, 0);

    const gait = this.def.gait;
    if (gait === 'trot') {
      // Diagonal pairs swing together; the body bobs twice a stride, the tail sways.
      this.legs.forEach((leg, i) => (leg.rotation.x = (i === 0 || i === 3 ? s : -s) * 0.55));
      this.body.position.y = Math.abs(Math.cos(a)) * 0.04;
      if (this.head) this.head.rotation.x = Math.sin(a * 2) * 0.06;
      if (this.tail) this.tail.rotation.y = Math.sin(a) * 0.35;
    } else if (gait === 'skitter') {
      // Two tripods (front and back of one side with the middle of the other) sweep back and forth.
      this.legs.forEach((leg, i) => {
        const tripod = (i === 0 || i === 3 || i === 4) ? 1 : -1;
        const side = i % 2 === 0 ? 1 : -1;
        leg.rotation.y = tripod * s * 0.35 * side;
        leg.rotation.z = Math.max(0, tripod * Math.cos(a)) * 0.25 * side;
      });
      this.body.rotation.z = s * 0.04;
      this.body.position.y = Math.abs(s) * 0.015;
    } else if (gait === 'slither') {
      // A wave runs down the chain; each link bends a little relative to the one before.
      this.chain.forEach((link, k) => {
        if (k === 0) return;
        link.rotation.y = Math.sin(a - k * 0.8) * 0.32;
      });
      // The neck sways the whole chain a little; the head turns back against it to keep its course.
      if (this.chain[0]) this.chain[0].rotation.y = Math.sin(a) * 0.12;
      if (this.head) this.head.rotation.set(Math.sin(this.clock * 1.6) * 0.06, -Math.sin(a) * 0.12, 0);
    }
    if (this.def.buzz) {
      for (const wing of this.wings) {
        const side = wing.position.x > 0 ? 1 : -1;
        wing.rotation.z = side * (0.25 + Math.sin(this.clock * 60) * 0.2);
      }
    }

    if (this.flinchT > 0) {
      // Rear back and shake the head.
      const k = this.flinchT / 0.35;
      this.body.rotation.x = -k * 0.25;
      if (this.head) this.head.rotation.y = Math.sin(this.clock * 40) * 0.25 * k;
    }
    if (dying) {
      // Roll onto its side, legs curling in.
      const k = Math.min(1, this.deathT / 0.45);
      const ease = 1 - (1 - k) * (1 - k);
      this.body.rotation.z = ease * Math.PI * 0.5;
      this.body.position.y = Math.sin(k * Math.PI) * 0.15;
      for (const leg of this.legs) leg.rotation.x = ease * 0.8;
      for (const link of this.chain) link.rotation.y *= 1 - ease;
    }
  }
}
