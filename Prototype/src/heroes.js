// Heroes: KayKit bodies dressed per unit, so every unit reads apart at a glance.
// Each look names a body, the parts of it to drop, a weapon per hand and a `dress` function that adds
// the unit's own pieces (headgear, animal heads, cloaks, hand-held items) to the bones.
// Pieces on the head and chest are built in rig units (a KayKit body is ~2.4 tall): the head bone sits at
// the neck, the head's centre is about (0, 0.5, 0) above it with a radius of ~0.55, and its face looks +z.
// Hand-held pieces are built in the hand slot's own frame, along +y like the KayKit weapons.
import * as THREE from 'three';
import { add, INK } from './models.js';

const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const dome = (r, w = 18) => new THREE.SphereGeometry(r, w, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const cyl = (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s);
const bx = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s);
const torus = (r, t, arc = Math.PI * 2, rs = 6, ts = 24) => new THREE.TorusGeometry(r, t, rs, ts, arc);

const GOLD = 0xe0b341;
const BRONZE = 0xc98a3a;
const IRON = 0x8a939e;
const DARK_IRON = 0x5d6570;
const SILVER = 0xdfe6ee;
const WHITE = 0xf4efe4;
const LAPIS = 0x2f57b0;
const TURQUOISE = 0x3fae9a;
const SUN = 0xff8a3a;

// A group under `bone` whose axes and units are the rig's at rest, so pieces can be placed by eye.
function mount(root, boneName) {
  const bone = root.getObjectByName(boneName);
  const rig = root.getObjectByName('Rig_Medium') || root;
  root.updateMatrixWorld(true);
  const rel = new THREE.Matrix4().copy(rig.matrixWorld).invert().multiply(bone.matrixWorld);
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  rel.decompose(p, q, s);
  const holder = new THREE.Group();
  holder.quaternion.copy(q).invert();
  holder.scale.set(1 / s.x, 1 / s.y, 1 / s.z);
  bone.add(holder);
  return holder;
}

// A group in the hand slot's frame, turned so pieces built along +y stand up out of the fist
// (the slot's own +y runs down the hanging arm).
function hand(root, side) {
  const holder = new THREE.Group();
  holder.rotation.x = Math.PI;
  root.getObjectByName(side === 'left' ? 'handslotl' : 'handslotr').add(holder);
  return holder;
}

// KayKit weapons that need turning in the hand: the spear is held a third of the way up, tip up.
const GRIPS = {
  spear: { r: [Math.PI, 0, 0], p: [0, 0.75, 0] },
};

// ---- shared pieces --------------------------------------------------------------

function eyes(g, y, z, spread, color = INK, size = 0.07) {
  [-1, 1].forEach((s) => add(g, sph(size, 8, 6), color, { p: [s * spread, y, z], s: [1, 1.3, 0.6], basic: true, ol: 0 }));
}

function beard(g, color, long = 0) {
  add(g, sph(0.34, 12, 10), color, { p: [0, 0.2 - long * 0.12, 0.38], s: [1.15, 0.8 + long, 0.7], ol: 0.06 });
  [-1, 1].forEach((s) => add(g, sph(0.2, 10, 8), color, { p: [s * 0.32, 0.36, 0.34], s: [0.8, 1.1, 0.8], ol: 0.08 }));
}

function braids(g, color, n = 2, len = 0.8) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.32;
    for (let k = 0; k < 4; k++) add(g, sph(0.11, 8, 6), color, { p: [x, 0.42 - k * (len / 4), -0.5 - k * 0.03], ol: 0.12 });
  }
}

function spearTip(g, color, y) {
  add(g, cone(0.09, 0.32, 4), color, { p: [0, y, 0], ol: 0.12 });
}

// Curved Egyptian sword: grip along +y, blade hooking forward.
function khopesh(g) {
  add(g, cyl(0.045, 0.05, 0.36, 8), 0x6b4a2e, { p: [0, 0.05, 0], ol: 0.2 });
  add(g, bx(0.18, 0.05, 0.08), GOLD, { p: [0, 0.24, 0], ol: 0.15 });
  add(g, bx(0.07, 0.42, 0.05), BRONZE, { p: [0, 0.47, 0], ol: 0.12 });
  add(g, torus(0.2, 0.05, Math.PI * 1.1, 4, 14), BRONZE, { p: [0, 0.82, 0.18], r: [0, Math.PI / 2, 0], s: [1, 1, 0.5], ol: 0.12 });
}

function ankh(g, length = 0.5) {
  add(g, cyl(0.04, 0.04, length, 8), GOLD, { p: [0, length / 2, 0], ol: 0.2 });
  add(g, bx(0.32, 0.07, 0.06), GOLD, { p: [0, length + 0.02, 0], ol: 0.15 });
  add(g, torus(0.1, 0.035, Math.PI * 2, 6, 14), GOLD, { p: [0, length + 0.15, 0], s: [0.85, 1.2, 1], ol: 0.15 });
}

// Was-sceptre: long gold shaft, forked foot, an animal head bent forward on top.
function was(g) {
  add(g, cyl(0.035, 0.035, 2.0, 8), GOLD, { p: [0, 0.5, 0], ol: 0.25 });
  add(g, bx(0.26, 0.07, 0.07), GOLD, { p: [0, 1.52, 0.08], r: [0.5, 0, 0], ol: 0.2 });
  [-1, 1].forEach((s) => add(g, bx(0.05, 0.14, 0.05), GOLD, { p: [s * 0.05, -0.52, 0], r: [0, 0, s * 0.4], ol: 0.25 }));
}

function cobra(g, y, z, scale = 1) {
  add(g, cyl(0.05 * scale, 0.07 * scale, 0.24 * scale, 8), GOLD, { p: [0, y, z], ol: 0.12 });
  add(g, sph(0.08 * scale, 8, 6), GOLD, { p: [0, y + 0.14 * scale, z + 0.02], s: [1.4, 1, 0.6], ol: 0.12 });
}

function sunDisc(g, y, r) {
  add(g, sph(r, 18, 14), SUN, { p: [0, y, -0.05], s: [1, 1, 0.45], basic: true, ol: 0.05 });
  add(g, torus(r * 1.02, 0.04, Math.PI * 2, 6, 24), GOLD, { p: [0, y, -0.05], ol: 0 });
  cobra(g, y - r * 0.85, 0.12 + r * 0.2, 1.1);
}

// Striped Egyptian head-cloth with lappets falling to the chest.
function nemes(g, a, b) {
  add(g, dome(0.6), a, { p: [0, 0.52, -0.02], s: [1, 0.95, 1.02], ol: 0.05 });
  add(g, cyl(0.61, 0.61, 0.1, 20), b, { p: [0, 0.58, -0.02], ol: 0.04 });
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 4; i++) {
      add(g, bx(0.2, 0.12, 0.14), i % 2 ? a : b, { p: [s * 0.5, 0.42 - i * 0.12, 0.12], ol: i === 0 || i === 3 ? 0.12 : 0 });
    }
  });
  add(g, bx(0.6, 0.5, 0.12), a, { p: [0, 0.18, -0.5], ol: 0.05 });
}

// Folded wings on the back (Isis, the Valkyrie's helmet uses small ones).
function wing(g, side, color, length, rows = 3) {
  for (let i = 0; i < rows; i++) {
    add(g, bx(length * (1 - i * 0.22), 0.14, 0.05), i % 2 ? GOLD : color, {
      p: [side * (length * 0.5 * (1 - i * 0.22) + 0.15), -i * 0.13, 0],
      r: [0, 0, side * (0.35 - i * 0.08)],
      ol: 0.08,
    });
  }
}

// ---- per-unit dressing ----------------------------------------------------------

const DRESS = {
  // Greek
  odysseus(root) {
    const h = mount(root, 'head');
    // Pilos, the traveller's felt cap, and a short beard.
    add(h, cone(0.5, 0.62, 16), 0x9a6a3a, { p: [0, 1.22, -0.04], ol: 0.05 });
    add(h, torus(0.52, 0.06, Math.PI * 2, 6, 24), 0x7a4e2a, { p: [0, 0.94, -0.04], r: [Math.PI / 2, 0, 0], ol: 0.1 });
    beard(h, 0x5a3a24);
  },
  orpheus(root) {
    const h = mount(root, 'head');
    // Laurel wreath.
    add(h, torus(0.56, 0.05, Math.PI * 2, 6, 28), 0x4f8a2e, { p: [0, 0.82, 0], r: [Math.PI / 2 - 0.15, 0, 0], ol: 0.12 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      add(h, sph(0.08, 8, 6), 0x6fb544, { p: [Math.sin(a) * 0.57, 0.84 + Math.cos(a) * 0.08, Math.cos(a) * 0.57], s: [1, 0.6, 1.6], r: [0, a, 0], ol: 0.15 });
    }
    // Lyre in the left hand.
    const l = hand(root, 'left');
    [-1, 1].forEach((s) => add(l, torus(0.22, 0.04, Math.PI * 0.8, 6, 12), GOLD, { p: [s * 0.12, 0.3, 0], r: [0, 0, s > 0 ? -0.2 : Math.PI + 0.2], ol: 0.15 }));
    add(l, bx(0.36, 0.08, 0.08), BRONZE, { p: [0, 0.1, 0], ol: 0.15 });
    add(l, bx(0.42, 0.05, 0.05), GOLD, { p: [0, 0.52, 0], ol: 0.15 });
    for (let i = -1; i <= 1; i++) add(l, cyl(0.008, 0.008, 0.42, 4), 0xffffff, { p: [i * 0.07, 0.31, 0], ol: 0 });
  },
  herakles(root) {
    const h = mount(root, 'head');
    // The Nemean lion's pelt worn as a hood, mane around the face, paws knotted on the chest.
    const PELT = 0xc8913f;
    const MANE = 0x8a5424;
    add(h, dome(0.64), PELT, { p: [0, 0.5, -0.04], s: [1, 1.05, 1.05], ol: 0.05 });
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * 0.5 + (i / 8) * Math.PI;
      add(h, sph(0.17, 10, 8), MANE, { p: [Math.sin(a) * 0.6, 0.55 + Math.cos(a) * 0.36, 0.22], ol: 0.1 });
    }
    add(h, bx(0.42, 0.18, 0.3), PELT, { p: [0, 1.06, 0.38], r: [0.25, 0, 0], ol: 0.08 });
    add(h, sph(0.08, 8, 6), 0x3a2414, { p: [0, 1.06, 0.55], basic: true, ol: 0 });
    [-1, 1].forEach((s) => add(h, sph(0.13, 10, 8), PELT, { p: [s * 0.34, 1.14, 0.1], s: [1, 1, 0.5], ol: 0.12 }));
    add(h, bx(0.9, 0.7, 0.1), PELT, { p: [0, 0.2, -0.56], r: [-0.15, 0, 0], ol: 0.05 });
    const c = mount(root, 'chest');
    [-1, 1].forEach((s) => add(c, sph(0.13, 10, 8), PELT, { p: [s * 0.12, 0.12, 0.42], s: [1.2, 0.8, 0.8], ol: 0.12 }));
    // Club.
    const r = hand(root, 'right');
    add(r, cyl(0.07, 0.16, 1.1, 10), 0x7a5232, { p: [0, 0.5, 0], ol: 0.08 });
    for (let i = 0; i < 5; i++) add(r, sph(0.07, 8, 6), 0x5a3a20, { p: [Math.sin(i * 2.4) * 0.13, 0.62 + i * 0.09, Math.cos(i * 2.4) * 0.13], ol: 0.15 });
  },
  achilles(root) {
    const h = mount(root, 'head');
    // Corinthian bronze helmet with a red horsehair crest.
    add(h, dome(0.62), BRONZE, { p: [0, 0.48, 0], s: [1, 1.1, 1.05], ol: 0.05 });
    add(h, cyl(0.63, 0.63, 0.1, 22), 0xa86e2a, { p: [0, 0.5, 0], ol: 0.04 });
    [-1, 1].forEach((s) => add(h, bx(0.12, 0.5, 0.42), BRONZE, { p: [s * 0.52, 0.3, 0.2], r: [0, s * -0.35, 0], ol: 0.08 }));
    add(h, bx(0.1, 0.32, 0.08), BRONZE, { p: [0, 0.42, 0.6], ol: 0.12 });
    add(h, bx(0.12, 0.08, 0.9), 0xa86e2a, { p: [0, 1.18, -0.02], ol: 0.1 });
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + (i / 6) * 2.6;
      add(h, sph(0.15, 10, 8), 0xc8352c, { p: [0, 0.62 + Math.cos(a) * 0.72, Math.sin(a) * 0.62 - 0.1], s: [0.7, 1, 1.2], ol: 0.1 });
    }
  },
  artemis(root) {
    const h = mount(root, 'head');
    // Silver crescent on the brow and a quiver of silver arrows.
    add(h, torus(0.22, 0.06, Math.PI * 1.2, 6, 16), SILVER, { p: [0, 1.02, 0.42], r: [0, 0, Math.PI * 0.9], ol: 0.12 });
    add(h, sph(0.06, 8, 6), 0xbfe6ff, { p: [0, 0.86, 0.5], basic: true, ol: 0 });
    const c = mount(root, 'chest');
    add(c, cyl(0.14, 0.12, 0.7, 10), 0xf2ebdd, { p: [0.18, 0.1, -0.46], r: [0, 0, -0.5], ol: 0.08 });
    for (let i = 0; i < 3; i++) add(c, cone(0.05, 0.16, 4), SILVER, { p: [0.38 + i * 0.06, 0.48 + i * 0.03, -0.46 + (i - 1) * 0.05], r: [0, 0, -0.5], ol: 0.15 });
    add(c, torus(0.5, 0.04, Math.PI * 2, 6, 24), 0x6b4a2e, { p: [0, 0.02, 0], r: [0.2, 0, 0.6], ol: 0.12 });
  },

  // Norse
  beowulf(root) {
    const h = mount(root, 'head');
    // Iron spangenhelm with a nose guard, and a great blond beard.
    add(h, dome(0.61), IRON, { p: [0, 0.56, 0], s: [1, 1.05, 1.02], ol: 0.05 });
    add(h, cyl(0.62, 0.62, 0.1, 22), BRONZE, { p: [0, 0.6, 0], ol: 0.04 });
    for (let i = 0; i < 4; i++) add(h, bx(0.06, 0.55, 0.06), BRONZE, { p: [Math.sin((i * Math.PI) / 2) * 0.42, 0.95, Math.cos((i * Math.PI) / 2) * 0.42], r: [Math.cos((i * Math.PI) / 2) * 0.8, 0, -Math.sin((i * Math.PI) / 2) * 0.8], ol: 0.15 });
    add(h, cone(0.05, 0.08, 6), BRONZE, { p: [0, 1.22, 0], ol: 0.2 });
    add(h, bx(0.1, 0.34, 0.06), DARK_IRON, { p: [0, 0.44, 0.62], ol: 0.15 });
    beard(h, 0xe0b040, 0.4);
  },
  loki(root) {
    // A green serpent coiled around the shoulders, and a second dagger.
    const c = mount(root, 'chest');
    const SNAKE = 0x3fa34d;
    add(c, torus(0.5, 0.09, Math.PI * 1.7, 8, 24), SNAKE, { p: [0, 0.32, 0], r: [Math.PI / 2, 0, -0.3], ol: 0.1 });
    add(c, sph(0.13, 10, 8), SNAKE, { p: [0.34, 0.4, 0.4], s: [1, 0.8, 1.4], ol: 0.1 });
    eyes(c, 0.45, 0.5, 0.06, 0xffe14a, 0.035);
    add(c, cone(0.07, 0.4, 8), SNAKE, { p: [-0.48, 0.12, 0.2], r: [0.3, 0, 2.6], ol: 0.12 });
  },
  valkyrie(root) {
    const h = mount(root, 'head');
    // Silver helmet with white wings, two long braids.
    add(h, dome(0.61), SILVER, { p: [0, 0.56, 0], s: [1, 1.0, 1.02], ol: 0.05 });
    add(h, cyl(0.62, 0.62, 0.1, 22), GOLD, { p: [0, 0.6, 0], ol: 0.04 });
    [-1, 1].forEach((s) => {
      const w = new THREE.Group();
      w.position.set(s * 0.58, 0.82, -0.05);
      w.rotation.set(0, s * 0.35, s * -0.55);
      h.add(w);
      for (let i = 0; i < 3; i++) add(w, bx(0.08, 0.6 - i * 0.14, 0.12), 0xffffff, { p: [s * i * 0.1, 0.26 - i * 0.04, -i * 0.12], r: [-0.25 - i * 0.2, 0, 0], ol: 0.1 });
    });
    braids(h, 0xf0c860);
  },
  freyja(root) {
    const h = mount(root, 'head');
    // Golden circlet with an amber stone, braids, the Brisingamen necklace and a falcon-feather mantle.
    add(h, torus(0.56, 0.04, Math.PI * 2, 6, 28), GOLD, { p: [0, 0.82, 0], r: [Math.PI / 2 - 0.12, 0, 0], ol: 0.12 });
    add(h, sph(0.08, 8, 6), 0xff9a2e, { p: [0, 0.9, 0.56], basic: true, ol: 0.15 });
    braids(h, 0xd9902e, 2, 1.0);
    const c = mount(root, 'chest');
    add(c, torus(0.3, 0.05, Math.PI * 2, 6, 24), GOLD, { p: [0, 0.2, 0.3], r: [1.1, 0, 0], ol: 0.12 });
    for (let i = 0; i < 5; i++) add(c, sph(0.05, 8, 6), 0xff9a2e, { p: [(i - 2) * 0.1, 0.08 - Math.abs(i - 2) * -0.02, 0.43], basic: true, ol: 0.2 });
    for (let i = 0; i < 9; i++) {
      const a = -1.6 + (i / 8) * 3.2;
      add(c, sph(0.16, 10, 8), i % 2 ? 0x8a6040 : 0xb08560, { p: [Math.sin(a) * 0.48, 0.3, Math.cos(a) * 0.36 - 0.06], s: [1, 0.5, 1.4], r: [0, a, 0], ol: 0.08 });
    }
  },
  odin(root) {
    const h = mount(root, 'head');
    // The wanderer: wide grey hat, eye patch, long white beard, a raven on the shoulder.
    add(h, cyl(0.92, 0.92, 0.06, 26), 0x4e535c, { p: [0, 0.9, 0], r: [0.12, 0, 0], ol: 0.05 });
    add(h, cyl(0.38, 0.5, 0.42, 18), 0x4e535c, { p: [0, 1.12, -0.02], r: [0.12, 0, 0.08], ol: 0.06 });
    add(h, cyl(0.5, 0.51, 0.07, 18), 0x2e3138, { p: [0, 0.96, -0.01], r: [0.12, 0, 0], ol: 0 });
    add(h, bx(0.26, 0.2, 0.06), 0x1e1a22, { p: [-0.2, 0.52, 0.52], r: [0, -0.3, 0], basic: true, ol: 0.1 });
    add(h, bx(0.9, 0.04, 0.04), 0x1e1a22, { p: [0, 0.62, 0.42], r: [0, 0, 0.18], basic: true, ol: 0 });
    beard(h, 0xe8ecf0, 0.9);
    const c = mount(root, 'chest');
    const raven = new THREE.Group();
    raven.position.set(0.5, 0.42, -0.05);
    c.add(raven);
    add(raven, sph(0.17, 10, 8), 0x22202a, { p: [0, 0.1, 0], s: [0.9, 0.9, 1.4], ol: 0.1 });
    add(raven, sph(0.12, 10, 8), 0x22202a, { p: [0, 0.3, 0.16], ol: 0.12 });
    add(raven, cone(0.05, 0.18, 6), 0x3a3640, { p: [0, 0.28, 0.32], r: [Math.PI / 2, 0, 0], ol: 0.15 });
    add(raven, bx(0.14, 0.04, 0.24), 0x22202a, { p: [0, 0.04, -0.26], r: [0.4, 0, 0], ol: 0.15 });
    eyes(raven, 0.33, 0.25, 0.07, 0xffd45c, 0.025);
  },

  // Egyptian
  medjay(root) {
    const h = mount(root, 'head');
    // Striped head-cloth and a broad collar.
    nemes(h, WHITE, LAPIS);
    const c = mount(root, 'chest');
    add(c, cyl(0.5, 0.56, 0.12, 22), TURQUOISE, { p: [0, 0.26, 0.02], ol: 0.05 });
    add(c, cyl(0.57, 0.6, 0.06, 22), GOLD, { p: [0, 0.19, 0.02], ol: 0 });
  },
  isis(root) {
    const h = mount(root, 'head');
    // Vulture cap crowned with the throne glyph, great golden wings on the back, an ankh in hand.
    nemes(h, LAPIS, GOLD);
    add(h, bx(0.22, 0.12, 0.28), GOLD, { p: [0, 1.14, 0], ol: 0.1 });
    add(h, bx(0.12, 0.32, 0.28), GOLD, { p: [0.05, 1.36, 0], ol: 0.1 });
    add(h, bx(0.26, 0.1, 0.28), GOLD, { p: [-0.02, 1.25, 0], ol: 0.1 });
    cobra(h, 0.86, 0.6);
    const c = mount(root, 'chest');
    const back = new THREE.Group();
    back.position.set(0, 0.25, -0.42);
    c.add(back);
    wing(back, -1, LAPIS, 0.9);
    wing(back, 1, LAPIS, 0.9);
    ankh(hand(root, 'right'));
  },
  set(root) {
    const h = mount(root, 'head');
    // The Set animal: long curved snout, tall square-tipped ears, red-brown hide.
    const HIDE = 0xa8452e;
    add(h, sph(0.5, 18, 14), HIDE, { p: [0, 0.52, 0], s: [1, 1.02, 1.05], ol: 0.05 });
    add(h, cyl(0.07, 0.2, 0.62, 12), HIDE, { p: [0, 0.36, 0.62], r: [Math.PI / 2 + 0.55, 0, 0], ol: 0.08 });
    add(h, sph(0.08, 8, 6), 0x2a120a, { p: [0, 0.12, 0.88], basic: true, ol: 0 });
    [-1, 1].forEach((s) => {
      add(h, bx(0.12, 0.58, 0.1), HIDE, { p: [s * 0.22, 1.18, -0.06], r: [0, 0, s * -0.12], ol: 0.08 });
      add(h, bx(0.22, 0.1, 0.12), HIDE, { p: [s * 0.25, 1.48, -0.06], r: [0, 0, s * -0.12], ol: 0.1 });
    });
    eyes(h, 0.6, 0.44, 0.2, 0xffd45c, 0.06);
    add(h, cyl(0.47, 0.5, 0.18, 20), GOLD, { p: [0, 0.08, 0], ol: 0.05 });
    khopesh(hand(root, 'right'));
  },
  sekhmet(root) {
    const h = mount(root, 'head');
    // Lioness head with a striped wig, the sun disc and cobra above, two khopesh.
    const FUR = 0xd9a24a;
    nemes(h, LAPIS, GOLD);
    add(h, sph(0.5, 18, 14), FUR, { p: [0, 0.5, 0.06], ol: 0.05 });
    add(h, sph(0.24, 12, 10), 0xe8c07a, { p: [0, 0.34, 0.46], s: [1.1, 0.8, 0.9], ol: 0.08 });
    add(h, sph(0.06, 8, 6), 0x5a2a1a, { p: [0, 0.42, 0.68], basic: true, ol: 0 });
    [-1, 1].forEach((s) => add(h, cone(0.12, 0.2, 6), FUR, { p: [s * 0.32, 0.98, 0.1], ol: 0.1 }));
    eyes(h, 0.58, 0.48, 0.18, 0xffd45c, 0.055);
    sunDisc(h, 1.32, 0.34);
    khopesh(hand(root, 'right'));
    khopesh(hand(root, 'left'));
  },
  ra(root) {
    const h = mount(root, 'head');
    // Falcon head under a blazing sun disc with its cobra; a was-sceptre in hand.
    nemes(h, WHITE, GOLD);
    add(h, sph(0.5, 18, 14), 0x8a5a34, { p: [0, 0.54, 0.08], ol: 0.05 });
    add(h, sph(0.3, 12, 10), 0xf2ebdd, { p: [0, 0.36, 0.32], ol: 0.06 });
    add(h, cone(0.13, 0.36, 8), 0xf2c94c, { p: [0, 0.4, 0.68], r: [Math.PI / 2 + 0.5, 0, 0], ol: 0.1 });
    [-1, 1].forEach((s) => {
      add(h, sph(0.08, 8, 6), 0xffd45c, { p: [s * 0.2, 0.62, 0.5], basic: true, ol: 0.25 });
      add(h, bx(0.06, 0.2, 0.04), 0x1e1a22, { p: [s * 0.22, 0.46, 0.52], basic: true, ol: 0 });
    });
    sunDisc(h, 1.42, 0.42);
    was(hand(root, 'right'));
  },
};

// Body, dropped parts, weapons (KayKit models), attack clip and dressing per unit. Tier 5 gods are gods.js.
export const UNIT_LOOKS = {
  odysseus: { body: 'Ranger', left: 'bow', attack: 'Ranged_Bow_Release' },
  orpheus: { body: 'Mage', hide: /Hat/, right: 'staff', attack: 'Ranged_Magic_Shoot' },
  herakles: { body: 'Barbarian', hide: /BearHat/, attack: 'Melee_2H_Attack_Chop' },
  achilles: { body: 'Knight', hide: /Helmet/, right: 'spear', left: 'shield_round', attack: 'Melee_1H_Attack_Stab' },
  artemis: { body: 'Rogue_Hooded', hide: /Mask/, left: 'bow', attack: 'Ranged_Bow_Release', tintMatch: /Cape|Body|Head/ },
  beowulf: { body: 'Barbarian', hide: /BearHat/, right: 'sword_2handed', attack: 'Melee_2H_Attack_Chop' },
  loki: { body: 'Rogue_Hooded', right: 'dagger', left: 'dagger', attack: 'Melee_1H_Attack_Stab', tintMatch: /Cape|Body|Head/ },
  valkyrie: { body: 'Knight', hide: /Helmet/, right: 'spear', left: 'shield_round', attack: 'Melee_1H_Attack_Stab' },
  freyja: { body: 'Mage', hide: /Hat/, right: 'wand', attack: 'Ranged_Magic_Shoot' },
  odin: { body: 'Ranger', hide: /Quiver/, right: 'spear', attack: 'Throw' },
  medjay: { body: 'Rogue', right: 'spear', attack: 'Throw' },
  isis: { body: 'Mage', hide: /Hat/, attack: 'Ranged_Magic_Shoot' },
  set: { body: 'Rogue_Hooded', hide: /Head|Mask/, attack: 'Melee_1H_Attack_Chop', tintMatch: /Cape|Body/ },
  sekhmet: { body: 'Barbarian', hide: /BearHat|Head/, attack: 'Melee_1H_Attack_Chop' },
  ra: { body: 'Knight', hide: /Helmet|Head/, attack: 'Ranged_Magic_Shoot' },
};

// KayKit model files the heroes need (bodies and weapons).
export const HERO_MODELS = [
  ...new Set(Object.values(UNIT_LOOKS).flatMap((look) => [look.body, look.right, look.left]).filter(Boolean)),
];

// A dressed, toon-shaded instance of the unit's body. `pantheon` tints its clothes.
export function heroModel(assets, def, pantheon, outline = 0.05) {
  const look = UNIT_LOOKS[def.id];
  const model = assets.instance(`unit:${def.id}`, look.body, {
    outline,
    hide: look.hide,
    tint: { color: pantheon, amount: 0.8, match: look.tintMatch || /Cape|Body|Hat|Helmet|Quiver/ },
    dress: (root) => {
      for (const [side, weapon] of [['right', look.right], ['left', look.left]]) {
        if (!weapon) continue;
        const piece = assets.instance(`weapon:${weapon}`, weapon, { outline: 0.02 });
        const grip = GRIPS[weapon];
        if (grip) {
          piece.rotation.set(...grip.r);
          piece.position.set(...grip.p);
        }
        root.getObjectByName(side === 'left' ? 'handslotl' : 'handslotr').add(piece);
      }
      if (DRESS[def.id]) DRESS[def.id](root);
    },
  });
  return { model, look };
}
