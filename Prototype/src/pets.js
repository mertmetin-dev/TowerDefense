// Companion pets: one small creature per pantheon that wanders the map between the altars.
// Purely visual: the simulation never sees it. Built from primitives in the chibi language of gods.js
// (big head, ink-dot eyes, flat toon colours, ink outlines), about 1.1 units tall before scaling.
import * as THREE from 'three';
import { add, INK } from './models.js';

export const PETS = [
  { id: 'gryphon', pantheon: 'greek', name: 'Gryphon cub', desc: "Apollo's little gold guardian. Flaps up into the air now and then." },
  { id: 'ratatoskr', pantheon: 'norse', name: 'Ratatoskr', desc: 'The squirrel who runs up and down Yggdrasil carrying gossip.' },
  { id: 'kitten', pantheon: 'egyptian', name: "Bastet's kitten", desc: 'A sacred cat of Bubastis, gold earring and all.' },
];

const sph = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const cyl = (a, b, h, s = 10) => new THREE.CylinderGeometry(a, b, h, s);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const bx = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const torus = (r, t) => new THREE.TorusGeometry(r, t, 6, 18);
const GOLD = 0xe0b341;
const LAPIS = 0x2f57b0;
const TURQUOISE = 0x3fae9a;

function group(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// Ink eyes with a white glint, set on the front of a head sphere of radius r centred at the group origin.
function eyes(head, r, spread, y, size = 0.075, iris = INK) {
  const z = Math.sqrt(r * r - spread * spread - y * y) - 0.015;
  [-1, 1].forEach((s) => {
    add(head, sph(size, 10, 8), iris, { p: [s * spread, y, z], s: [1, 1.25, 0.6], basic: true, ol: 0 });
    add(head, sph(size * 0.36, 6, 5), 0xffffff, { p: [s * spread + 0.02, y + size * 0.45, z + size * 0.4], basic: true, ol: 0 });
  });
  return z;
}

// A leg hanging from a hip pivot, so walking swings it with rotation.x.
function leg(parent, x, y, z, len, r, color, foot) {
  const pivot = group(parent, x, y, z);
  add(pivot, cyl(r, r * 0.9, len, 8), color, { p: [0, -len / 2, 0], ol: 0.16 });
  add(pivot, cyl(r * 1.1, r * 1.2, 0.07, 8), foot, { p: [0, -len + 0.035, 0], ol: 0.14 });
  return pivot;
}

// Lion behind, eagle in front: tawny body and tufted tail, cream feathered chest and head, gold beak and talons.
function makeGryphon(parent) {
  const b = group(parent, 0, 0, 0);
  const LION = 0xe0a04f;
  const PAW = 0xf0c27a;
  const FEATHER = 0xfaf3e3;
  const WING = 0xc98a3a;
  const BEAK = 0xf2b632;
  const CLAW = 0x5e4a3a;
  const legs = [
    leg(b, -0.12, 0.36, 0.17, 0.34, 0.06, BEAK, BEAK),
    leg(b, 0.12, 0.36, 0.17, 0.34, 0.06, BEAK, BEAK),
    leg(b, -0.13, 0.36, -0.17, 0.34, 0.075, LION, PAW),
    leg(b, 0.13, 0.36, -0.17, 0.34, 0.075, LION, PAW),
  ];
  // Talons on the bird feet.
  legs.slice(0, 2).forEach((l) => [-0.04, 0, 0.04].forEach((x) => add(l, cone(0.022, 0.09, 6), CLAW, { p: [x, -0.33, 0.07], r: [Math.PI / 2 + 0.5, 0, 0], ol: 0 })));
  add(b, sph(0.3, 16, 12), LION, { p: [0, 0.5, -0.02], s: [0.85, 0.78, 1.12], ol: 0.07 });
  add(b, sph(0.2, 14, 10), FEATHER, { p: [0, 0.6, 0.18], s: [1, 1.05, 0.85], ol: 0.08 });

  // Lion tail ending in a dark tuft, curling up behind.
  const tail = group(b, 0, 0.56, -0.32);
  for (let i = 0; i < 5; i++) {
    const a = (i / 4) * 1.6;
    add(tail, sph(0.045, 8, 6), LION, { p: [0, Math.sin(a) * 0.22, -0.04 - (1 - Math.cos(a)) * 0.05 - i * 0.03], ol: 0.14 });
  }
  add(tail, sph(0.08, 10, 8), 0x8a5a2e, { p: [0, 0.26, -0.18], s: [1, 1.2, 1], ol: 0.1 });

  const wings = [-1, 1].map((s) => {
    const wing = group(b, s * 0.2, 0.66, 0.02);
    add(wing, sph(0.16), WING, { p: [s * 0.15, 0.05, 0], s: [1.5, 0.38, 0.85], ol: 0.12 });
    add(wing, sph(0.13), WING, { p: [s * 0.29, 0.14, -0.08], s: [1.4, 0.35, 0.75], ol: 0.12 });
    add(wing, sph(0.09), GOLD, { p: [s * 0.4, 0.22, -0.14], s: [1.4, 0.35, 0.7], ol: 0.14 });
    add(wing, sph(0.1), FEATHER, { p: [s * 0.13, 0.0, 0.05], s: [1.3, 0.3, 0.7], ol: 0 });
    wing.userData.side = s;
    return wing;
  });

  const head = group(b, 0, 0.9, 0.24);
  head.scale.setScalar(0.8); // smaller than the other pets' heads: the wings and chest carry the look
  add(head, sph(0.28, 18, 14), FEATHER, { ol: 0.06 });
  // Eagle beak: a short rounded upper bill whose tip curls down over a small lower bill.
  add(head, sph(0.075, 12, 10), BEAK, { p: [0, -0.05, 0.27], s: [1.05, 0.75, 1.15], ol: 0.12 });
  add(head, cone(0.045, 0.11, 10), BEAK, { p: [0, -0.095, 0.345], r: [Math.PI / 2 + 0.95, 0, 0], ol: 0.14 });
  add(head, sph(0.045, 10, 8), 0xd88a2a, { p: [0, -0.1, 0.27], s: [1, 0.6, 1], ol: 0.12 });
  [-1, 1].forEach((s) => {
    // Feather tufts like ears, swept back.
    add(head, cone(0.06, 0.2, 6), LION, { p: [s * 0.14, 0.25, -0.06], r: [-0.5, 0, s * -0.35], ol: 0.12 });
    add(head, bx(0.13, 0.035, 0.03), 0x8a5a2e, { p: [s * 0.12, 0.18, 0.235], r: [0, 0, s * -0.2], ol: 0 });
  });
  [[0, 0.27, -0.02], [0, 0.24, -0.13]].forEach(([x, y, z]) => add(head, cone(0.05, 0.16, 6), GOLD, { p: [x, y, z], r: [-0.7, 0, 0], ol: 0.12 }));
  eyes(head, 0.28, 0.12, 0.06, 0.072);
  return { body: b, head, tail, legs, wings, gait: 'walk', speed: 28, stride: 20 };
}

function makeRatatoskr(parent) {
  const b = group(parent, 0, 0, 0);
  const FUR = 0xc8692e;
  const CREAM = 0xf6dfb8;
  const SCARF = 0x3f6b5a;
  [-1, 1].forEach((s) => {
    add(b, sph(0.09), FUR, { p: [s * 0.12, 0.05, 0.05], s: [1, 0.6, 1.6], ol: 0.14 });
    add(b, sph(0.14), FUR, { p: [s * 0.13, 0.17, -0.03], ol: 0.1 });
  });
  add(b, sph(0.22, 16, 12), FUR, { p: [0, 0.34, 0], s: [1, 1.15, 0.95], ol: 0.07 });
  add(b, sph(0.16), CREAM, { p: [0, 0.32, 0.13], s: [1, 1.2, 0.6], ol: 0 });

  const tail = group(b, 0, 0.2, -0.2);
  [[0, 0.04, -0.1, 0.13, FUR], [0, 0.24, -0.2, 0.16, FUR], [0, 0.47, -0.22, 0.17, FUR], [0, 0.67, -0.14, 0.15, FUR], [0, 0.78, -0.02, 0.11, CREAM]]
    .forEach(([x, y, z, r, c]) => add(tail, sph(r), c, { p: [x, y, z], ol: 0.08 }));

  // Front paws hold an acorn; the group bobs when it nibbles.
  const hands = group(b, 0, 0.4, 0.19);
  [-1, 1].forEach((s) => add(hands, sph(0.055, 8, 6), FUR, { p: [s * 0.075, 0, 0.03], ol: 0.16 }));
  add(hands, sph(0.065, 10, 8), 0xa8743e, { p: [0, -0.01, 0.08], s: [1, 1.2, 1], ol: 0.14 });
  add(hands, new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x5e3c26, { p: [0, 0.03, 0.08], ol: 0.12 });

  add(b, torus(0.13, 0.045), SCARF, { p: [0, 0.52, 0.02], r: [Math.PI / 2 + 0.15, 0, 0], ol: 0.12 });
  add(b, new THREE.BoxGeometry(0.08, 0.16, 0.04), SCARF, { p: [0.09, 0.42, 0.13], r: [0.1, 0, 0.3], ol: 0.14 });
  add(b, new THREE.BoxGeometry(0.085, 0.03, 0.045), 0xeef1f5, { p: [0.1, 0.38, 0.135], r: [0.1, 0, 0.3], ol: 0 });

  const head = group(b, 0, 0.68, 0.06);
  add(head, sph(0.24, 18, 14), FUR, { ol: 0.06 });
  [-1, 1].forEach((s) => {
    add(head, sph(0.1), CREAM, { p: [s * 0.1, -0.08, 0.14], ol: 0 });
    add(head, cone(0.07, 0.18), FUR, { p: [s * 0.13, 0.22, -0.03], r: [0, 0, s * -0.25], ol: 0.12 });
    add(head, cone(0.032, 0.11), 0x7a3a1a, { p: [s * 0.16, 0.34, -0.03], r: [0, 0, s * -0.25], ol: 0.12 });
  });
  add(head, sph(0.08), CREAM, { p: [0, -0.06, 0.2], ol: 0 });
  add(head, sph(0.03, 8, 6), INK, { p: [0, -0.02, 0.28], basic: true, ol: 0 });
  eyes(head, 0.24, 0.11, 0.03, 0.068);
  return { body: b, head, tail, hands, legs: [], gait: 'hop', speed: 34, stride: 30 };
}

function makeKitten(parent) {
  const b = group(parent, 0, 0, 0);
  const FUR = 0x3d3650;
  const LIGHT = 0x6b6380;
  const SOCK = 0xf0ece6;
  const legs = [
    leg(b, -0.1, 0.26, 0.12, 0.25, 0.06, FUR, SOCK),
    leg(b, 0.1, 0.26, 0.12, 0.25, 0.06, FUR, SOCK),
    leg(b, -0.1, 0.26, -0.14, 0.25, 0.06, FUR, SOCK),
    leg(b, 0.1, 0.26, -0.14, 0.25, 0.06, FUR, SOCK),
  ];
  add(b, sph(0.22, 16, 12), FUR, { p: [0, 0.34, -0.01], s: [0.85, 0.8, 1.25], ol: 0.07 });

  const tail = group(b, 0, 0.38, -0.26);
  for (let i = 0; i < 6; i++) {
    const a = (i / 5) * 2.2;
    add(tail, sph(0.055, 8, 6), i === 5 ? LIGHT : FUR, { p: [0, Math.sin(a) * 0.3, -0.05 - Math.sin(a * 0.5) * 0.14 + (i / 5) * 0.08], ol: 0.14 });
  }

  add(b, cyl(0.15, 0.17, 0.07, 16), LAPIS, { p: [0, 0.48, 0.13], r: [0.9, 0, 0], ol: 0.1 });
  add(b, cyl(0.165, 0.18, 0.025, 16), GOLD, { p: [0, 0.465, 0.12], r: [0.9, 0, 0], ol: 0 });
  add(b, cyl(0.155, 0.16, 0.02, 16), TURQUOISE, { p: [0, 0.505, 0.15], r: [0.9, 0, 0], ol: 0 });
  add(b, sph(0.04, 8, 6), GOLD, { p: [0, 0.4, 0.26], s: [1, 1.2, 0.6], ol: 0.15 });

  const head = group(b, 0, 0.64, 0.17);
  add(head, sph(0.26, 18, 14), FUR, { s: [1.08, 0.95, 1], ol: 0.06 });
  add(head, sph(0.09), LIGHT, { p: [0, -0.09, 0.2], s: [1.4, 0.8, 0.8], ol: 0 });
  add(head, sph(0.025, 8, 6), 0xe89aa8, { p: [0, -0.05, 0.265], basic: true, ol: 0 });
  [-1, 1].forEach((s) => {
    add(head, cone(0.1, 0.2, 8), FUR, { p: [s * 0.15, 0.22, -0.02], r: [0, 0, s * -0.3], ol: 0.1 });
    add(head, cone(0.055, 0.12, 8), 0xe89aa8, { p: [s * 0.15, 0.2, 0.025], r: [0, 0, s * -0.3], ol: 0 });
    [-0.02, 0.025].forEach((dy) => add(head, new THREE.BoxGeometry(0.16, 0.012, 0.012), 0xd8d2e4, { p: [s * 0.2, -0.08 + dy, 0.19], r: [0, s * 0.3, s * dy * 6], basic: true, ol: 0 }));
  });
  add(head, torus(0.035, 0.011), GOLD, { p: [0.25, 0.1, 0.02], r: [0, Math.PI / 2, 0], ol: 0 });
  // Big green-gold eyes with slit pupils.
  const z = eyes(head, 0.25, 0.1, 0.02, 0.078, 0xc6e04a);
  [-1, 1].forEach((s) => add(head, sph(0.03, 8, 6), INK, { p: [s * 0.1, 0.015, z + 0.035], s: [0.55, 1.9, 0.5], basic: true, ol: 0 }));
  return { body: b, head, tail, legs, gait: 'walk', speed: 30, stride: 19 };
}

export const PET_BUILDERS = { gryphon: makeGryphon, ratatoskr: makeRatatoskr, kitten: makeKitten };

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
// options: { toWorld(x, y, h), bounds: { x0, y0, x1, y1 }, obstacles: [{ x, y, r }] }
export class Pet {
  constructor(id, parent, options) {
    this.id = id;
    this.toWorld = options.toWorld;
    this.bounds = options.bounds;
    this.obstacles = options.obstacles;
    this.root = new THREE.Group();
    this.root.scale.setScalar(PET_SCALE);
    parent.add(this.root);
    this.parts = PET_BUILDERS[id](this.root);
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
    if (parts.hands) parts.hands.position.y = 0.4;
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
        parts.hands.position.y = 0.4 + arc * 0.08 + Math.abs(Math.sin(trick.t * 10)) * 0.04 * arc;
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
