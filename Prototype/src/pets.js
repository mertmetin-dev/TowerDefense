// Companion pets: one small creature per pantheon that wanders the map between the altars.
// Purely visual: the simulation never sees it. Modelled in Blender (Art/BlenderScripts/pets_build.py) as rigid
// parts under named pivots: <Pet>_Body at the origin, and under it _Head, _Tail, _Hands, _Leg0.._Leg3 (front left,
// front right, back left, back right, at the hips) and _WingL/_WingR. Pet turns those pivots to walk, hop and do
// tricks. About 1.1 units tall before scaling, facing +z.
import * as THREE from 'three';
import { OUTLINE_WIDTH } from './models.js';

// gait: 'walk' swings the legs, 'hop' bounces the body; stride: map units per walk cycle or per hop.
export const PETS = [
  { id: 'gryphon', pantheon: 'greek', name: 'Gryphon cub', desc: "Apollo's little gold guardian. Flaps up into the air now and then.", model: 'PetGryphon', gait: 'walk', speed: 28, stride: 20 },
  { id: 'ratatoskr', pantheon: 'norse', name: 'Ratatoskr', desc: 'The squirrel who runs up and down Yggdrasil carrying gossip.', model: 'PetRatatoskr', gait: 'hop', speed: 34, stride: 30 },
  { id: 'kitten', pantheon: 'egyptian', name: "Bastet's kitten", desc: 'A sacred cat of Bubastis, gold earring and all.', model: 'PetKitten', gait: 'walk', speed: 30, stride: 19 },
];

// Model files the pets need.
export const PET_MODELS = PETS.map((pet) => pet.model);

// An instance of the pet's model in the game's look and its pivots by role.
export function petModel(assets, id) {
  const def = PETS.find((pet) => pet.id === id);
  const model = assets.instance(`pet:${id}`, def.model, { outline: OUTLINE_WIDTH });
  const pivots = {};
  model.traverse((obj) => {
    const match = !obj.isMesh && /^[A-Za-z]+_(\w+)$/.exec(obj.name);
    if (match) pivots[match[1]] = obj;
  });
  const wings = [pivots.WingL, pivots.WingR].filter(Boolean);
  for (const wing of wings) wing.userData.side = Math.sign(wing.position.x);
  const parts = {
    body: pivots.Body,
    head: pivots.Head,
    tail: pivots.Tail,
    hands: pivots.Hands || null,
    handsY: pivots.Hands ? pivots.Hands.position.y : 0,
    legs: [0, 1, 2, 3].map((i) => pivots[`Leg${i}`]).filter(Boolean),
    wings: wings.length ? wings : null,
    gait: def.gait,
    speed: def.speed,
    stride: def.stride,
  };
  return { model, parts };
}

const PET_SCALE = 0.9;
const MIN_TRIP = 60; // map units
const MAX_TRIP = 260;

function angleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function segmentDistance(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

// A pet wandering in map coordinates: it walks to a random spot, rests, sometimes does its trick.
// options: { assets (loaded), toWorld(x, y, h), bounds: { x0, y0, x1, y1 }, obstacles: [{ x, y, r }] }
export class Pet {
  constructor(id, parent, options) {
    this.id = id;
    this.toWorld = options.toWorld;
    this.bounds = options.bounds;
    this.obstacles = options.obstacles;
    this.root = new THREE.Group();
    this.root.scale.setScalar(PET_SCALE);
    parent.add(this.root);
    const { model, parts } = petModel(options.assets, id);
    this.root.add(model);
    this.parts = parts;
    this.pos = this.randomSpot() || { x: (this.bounds.x0 + this.bounds.x1) / 2, y: this.bounds.y0 };
    this.heading = Math.random() * Math.PI * 2;
    this.target = null;
    this.rest = 0.6;
    this.trick = null; // { kind, t, dur }
    this.stride = 0;
    this.lift = 0; // eased body height, so stopping mid-hop settles instead of snapping down
    this.clock = Math.random() * 10;
    this.place();
  }

  dispose() {
    this.root.removeFromParent();
  }

  // Called when a wave is cleared: two happy hops, wherever it is.
  cheer() {
    this.target = null;
    this.rest = 1.2;
    this.trick = { kind: 'cheer', t: 0, dur: 1.4 };
  }

  blocked(point) {
    return this.obstacles.some((o) => Math.hypot(point.x - o.x, point.y - o.y) < o.r);
  }

  randomSpot(from = null) {
    const { x0, y0, x1, y1 } = this.bounds;
    for (let i = 0; i < 40; i++) {
      const p = { x: x0 + Math.random() * (x1 - x0), y: y0 + Math.random() * (y1 - y0) };
      if (this.blocked(p)) continue;
      if (from) {
        const d = Math.hypot(p.x - from.x, p.y - from.y);
        if (d < MIN_TRIP || d > MAX_TRIP) continue;
        if (this.obstacles.some((o) => segmentDistance(o, from, p) < o.r)) continue;
      }
      return p;
    }
    return null;
  }

  update(dt) {
    this.clock += dt;
    const parts = this.parts;
    let lift = 0;
    let moving = false;

    if (this.trick) {
      this.trick.t += dt;
      if (this.trick.t >= this.trick.dur) this.trick = null;
    } else if (this.target) {
      const dx = this.target.x - this.pos.x;
      const dy = this.target.y - this.pos.y;
      const dist = Math.hypot(dx, dy);
      const turn = angleDelta(this.heading, Math.atan2(dx, dy));
      this.heading += turn * Math.min(1, dt * 6);
      if (dist < 3) {
        this.target = null;
        this.rest = 1.2 + Math.random() * 2.6;
      } else if (Math.abs(turn) < 1.2) {
        const step = Math.min(dist, parts.speed * dt);
        this.pos.x += (dx / dist) * step;
        this.pos.y += (dy / dist) * step;
        this.stride += step / parts.stride; // parts.stride: map units per walk cycle or per hop
        moving = true;
      }
    } else {
      this.rest -= dt;
      if (this.rest <= 0) {
        if (Math.random() < 0.35) this.trick = { kind: this.id, t: 0, dur: this.id === 'gryphon' ? 1.8 : 1.6 };
        else this.target = this.randomSpot(this.pos);
        this.rest = 1 + Math.random() * 2;
      }
    }

    // Reset the pose, then layer the gait, the idle sway and the trick on top.
    parts.body.position.y = 0;
    parts.body.rotation.set(0, 0, 0);
    parts.body.scale.set(1, 1, 1);
    parts.head.rotation.set(0, 0, 0);
    parts.tail.rotation.set(0, 0, Math.sin(this.clock * (moving ? 3.5 : 1.8)) * 0.22);
    for (const l of parts.legs) l.rotation.x = 0;
    if (parts.hands) parts.hands.position.y = parts.handsY;
    if (parts.wings) for (const w of parts.wings) w.rotation.z = w.userData.side * (0.35 + Math.sin(this.clock * 2) * 0.08);

    if (moving) {
      if (parts.gait === 'hop') {
        // One arc per hop: nose up on take-off, nose down on landing.
        const k = this.stride % 1;
        lift = Math.sin(k * Math.PI) * 0.2;
        parts.body.rotation.x = -Math.cos(k * Math.PI) * 0.12;
      } else {
        const s = Math.sin(this.stride * Math.PI * 2);
        lift = Math.abs(s) * 0.025;
        parts.legs.forEach((l, i) => (l.rotation.x = (i === 0 || i === 3 ? s : -s) * 0.45));
      }
    } else {
      parts.head.rotation.y = Math.sin(this.clock * 0.7) * 0.45;
    }

    const trick = this.trick;
    if (trick) {
      const k = trick.t / trick.dur;
      const arc = Math.sin(k * Math.PI);
      if (trick.kind === 'cheer') {
        const hop = Math.abs(Math.sin(k * Math.PI * 2));
        lift = hop * 0.45;
        parts.body.scale.set(1 + (1 - hop) * 0.1, 1 - (1 - hop) * 0.12 + hop * 0.06, 1 + (1 - hop) * 0.1);
      } else if (trick.kind === 'gryphon') {
        // Flutter: wings beat fast and it floats up and down.
        lift = arc * 0.7;
        for (const w of parts.wings) w.rotation.z = w.userData.side * (0.5 + Math.sin(trick.t * 15) * 0.55);
        for (const l of parts.legs) l.rotation.x = arc * 0.5;
      } else if (trick.kind === 'ratatoskr') {
        // Nibbles the acorn, standing up on its haunches.
        parts.body.rotation.x = -arc * 0.2;
        parts.hands.position.y = parts.handsY + arc * 0.08 + Math.abs(Math.sin(trick.t * 10)) * 0.04 * arc;
        parts.head.rotation.x = arc * 0.25;
      } else if (trick.kind === 'kitten') {
        // Stretch: front down, legs reaching forward, tail up.
        parts.body.rotation.x = arc * 0.3;
        parts.legs[0].rotation.x = parts.legs[1].rotation.x = -arc * 0.9;
        parts.tail.rotation.x = -arc * 0.4;
        parts.head.rotation.x = -arc * 0.35;
      }
    }

    this.lift = trick ? lift : this.lift + (lift - this.lift) * Math.min(1, dt * 12);
    parts.body.position.y = this.lift;
    this.place();
  }

  place() {
    this.root.position.copy(this.toWorld(this.pos.x, this.pos.y, 0.04));
    this.root.rotation.y = this.heading;
  }
}
