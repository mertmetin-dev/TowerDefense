// Hand-built chibi figures for the heroes, in the design language of the tier 5 gods (gods.js):
// a big round head with ink-dot eyes and bar brows, a cone robe or a tunic on short legs, stubby arms,
// one bold attribute per unit, flat toon colours and ink outlines. About 2.3 units tall before scaling.
// Each builder returns { body, weapon, muzzle } like the gods. The UI's portraits are rendered from these.
import * as THREE from 'three';
import { add, INK } from './models.js';
import { GOD_BUILDERS } from './gods.js';

const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const dome = (r, w = 20) => new THREE.SphereGeometry(r, w, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
const bx = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s);
const torus = (r, t, arc = Math.PI * 2, rs = 6, ts = 24) => new THREE.TorusGeometry(r, t, rs, ts, arc);
const v = (x, y, z) => new THREE.Vector3(x, y, z);

const SKIN = 0xe8b48a;
const TAN = 0xc0844f; // Egyptian skin
const GOLD = 0xe0b341;
const BRONZE = 0xc98a3a;
const IRON = 0x9aa3ad;
const DARK_IRON = 0x5d6570;
const SILVER = 0xdfe6ee;
const LINEN = 0xf4efe4;
const LAPIS = 0x2f57b0;
const TURQUOISE = 0x3fae9a;
const WOOD = 0x7a5636;
const SUN = 0xff8a3a;

const HEAD_Y = 1.64;

// ---- body parts ---------------------------------------------------------------

function group(parent) {
  const b = new THREE.Group();
  parent.add(b);
  return b;
}

function shoes(b, color) {
  [-1, 1].forEach((s) => add(b, sph(0.16, 10, 8), color, { p: [s * 0.2, 0.08, 0.1], s: [1, 0.6, 1.35], ol: 0.15 }));
}

// Long cone robe (Zeus, Anubis).
function robe(b, color, hem, top = 0.4, bottom = 0.62) {
  add(b, cyl(top, bottom, 1.1, 18), color, { p: [0, 0.62, 0] });
  if (hem) add(b, cyl(bottom + 0.01, bottom + 0.02, 0.1, 18), hem, { p: [0, 0.12, 0], ol: 0.04 });
}

// Short tunic on legs with a chest above (Thor).
function tunic(b, { legs, boots, skirt, chest, belt }) {
  [-1, 1].forEach((s) => {
    add(b, cyl(0.12, 0.13, 0.4, 10), legs, { p: [s * 0.2, 0.22, 0], ol: 0.18 });
    add(b, sph(0.16, 10, 8), boots, { p: [s * 0.2, 0.07, 0.08], s: [1, 0.6, 1.3], ol: 0.15 });
  });
  add(b, cyl(0.44, 0.6, 0.5, 18), skirt, { p: [0, 0.6, 0] });
  add(b, cyl(0.45, 0.45, 0.44, 18), chest, { p: [0, 1.06, 0], ol: 0.06 });
  if (belt) add(b, cyl(0.47, 0.48, 0.12, 18), belt, { p: [0, 0.85, 0], ol: 0.06 });
}

// Arms run from the shoulder to the hand: 'down' hangs at the side, 'up' raises the hand above the
// shoulder, 'out' holds it out in front. Returns where the hand is, so held things can be placed there.
const ARM_POSES = {
  down: { shoulder: [0.42, 1.2, 0], hand: [0.62, 0.62, 0.04] },
  up: { shoulder: [0.42, 1.22, 0], hand: [0.66, 1.72, 0.06] },
  out: { shoulder: [0.42, 1.2, 0], hand: [0.6, 0.98, 0.34] },
};
const Y_AXIS = new THREE.Vector3(0, 1, 0);
function arm(b, side, pose, skin, sleeve, thick = 1) {
  const a = ARM_POSES[pose];
  const from = v(side * a.shoulder[0], a.shoulder[1], a.shoulder[2]);
  const hand = v(side * a.hand[0], a.hand[1], a.hand[2]);
  const dir = hand.clone().sub(from);
  const mid = from.clone().add(hand).multiplyScalar(0.5);
  const rot = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir.clone().normalize()));
  add(b, cyl(0.12 * thick, 0.11 * thick, dir.length(), 10), skin, { p: [mid.x, mid.y, mid.z], r: [rot.x, rot.y, rot.z], ol: 0.2 });
  if (sleeve) add(b, sph(0.17 * thick, 10, 8), sleeve, { p: [from.x, from.y, from.z], ol: 0.1 });
  add(b, sph(0.13 * thick, 10, 8), skin, { p: [hand.x, hand.y, hand.z], ol: 0.18 });
  return hand;
}

// Head with the gods' face: ink-dot eyes, bar brows (tilt > 0 frowns), a small nose.
function head(b, skin, { brows = 0x3a2a20, tilt = 0.2, eye = INK, y = HEAD_Y, nose = true } = {}) {
  add(b, sph(0.44, 20, 16), skin, { p: [0, y, 0], ol: 0.06 });
  [-1, 1].forEach((s) => {
    add(b, sph(0.055, 8, 6), eye, { p: [s * 0.15, y + 0.06, 0.4], s: [1, 1.3, 0.6], basic: true, ol: 0 });
    if (brows !== null) add(b, bx(0.17, 0.05, 0.05), brows, { p: [s * 0.15, y + 0.17, 0.4], r: [0, 0, s * -tilt], ol: 0.3 });
  });
  if (nose) add(b, sph(0.06, 8, 6), 0xd99a72, { p: [0, y - 0.02, 0.44], ol: 0 });
}

// Hair cap: a dome over the back and top of the head, optionally with a fringe.
function hair(b, color, { back = 0.5, fringe = true } = {}) {
  add(b, sph(0.47, 18, 14), color, { p: [0, HEAD_Y + 0.06, -0.06], s: [1, 1, 0.95], ol: 0.05 });
  if (back) add(b, sph(0.4, 14, 10), color, { p: [0, HEAD_Y - 0.2, -0.22], s: [1.05, back * 2, 0.8], ol: 0.06 });
  if (fringe) [-0.22, 0, 0.22].forEach((x) => add(b, sph(0.14, 10, 8), color, { p: [x, HEAD_Y + 0.32, 0.3], ol: 0.12 }));
}

function beard(b, color, length = 1) {
  [[0, 1.38, 0.3, 0.27], [-0.2, 1.46, 0.28, 0.21], [0.2, 1.46, 0.28, 0.21], [0, 1.22, 0.26, 0.2]]
    .forEach(([x, y, z, r]) => add(b, sph(r, 12, 10), color, { p: [x, y - (y < 1.3 ? (length - 1) * 0.12 : 0), z], ol: 0.08 }));
  if (length > 1.2) add(b, cone(0.18, 0.4 * length, 10), color, { p: [0, 1.06 - length * 0.12, 0.24], r: [Math.PI + 0.25, 0, 0], ol: 0.08 });
  [-1, 1].forEach((s) => add(b, sph(0.09, 8, 6), color, { p: [s * 0.09, 1.53, 0.42], s: [1.4, 0.7, 0.8], ol: 0.2 }));
}

function braids(b, color, len = 4) {
  [-1, 1].forEach((s) => {
    for (let k = 0; k < len; k++) add(b, sph(0.11, 8, 6), color, { p: [s * 0.36, HEAD_Y - 0.2 - k * 0.18, 0.12 - k * 0.02], ol: 0.12 });
  });
}

// Broad Egyptian collar in bands (Anubis).
function collar(b, y = 1.32, r = 0.5) {
  add(b, cyl(r, r - 0.08, 0.12, 20), GOLD, { p: [0, y + 0.04, 0], ol: 0.05 });
  add(b, cyl(r + 0.015, r, 0.04, 20), LAPIS, { p: [0, y, 0], ol: 0 });
  add(b, cyl(r - 0.05, r - 0.08, 0.04, 20), TURQUOISE, { p: [0, y - 0.03, 0], ol: 0 });
}

// Striped head-cloth with lappets (nemes / khat).
function nemes(b, a, c, y = HEAD_Y) {
  add(b, dome(0.48), a, { p: [0, y + 0.2, -0.04], s: [1, 0.85, 1.0], ol: 0.05 });
  add(b, cyl(0.485, 0.485, 0.09, 20), c, { p: [0, y + 0.24, -0.04], ol: 0.04 });
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 5; i++) add(b, bx(0.17, 0.11, 0.14), i % 2 ? a : c, { p: [s * 0.36, y - 0.04 - i * 0.11, 0.08], ol: i === 0 || i === 4 ? 0.12 : 0 });
  });
  add(b, bx(0.62, 0.5, 0.14), a, { p: [0, y - 0.26, -0.36], ol: 0.05 });
}

function cobra(b, x, y, z, k = 1) {
  add(b, cyl(0.04 * k, 0.06 * k, 0.2 * k, 8), GOLD, { p: [x, y, z], ol: 0.15 });
  add(b, sph(0.07 * k, 8, 6), GOLD, { p: [x, y + 0.12 * k, z + 0.02], s: [1.4, 1, 0.6], ol: 0.15 });
}

function sunDisc(b, y, r, z = -0.05) {
  add(b, sph(r, 20, 14), SUN, { p: [0, y, z], s: [1, 1, 0.42], basic: true, ol: 0.05 });
  add(b, torus(r, 0.035, Math.PI * 2, 6, 28), GOLD, { p: [0, y, z], ol: 0 });
  cobra(b, 0, y - r * 0.9, z + 0.2, 1.2);
}

// ---- held things -------------------------------------------------------------

function holder(b, at, r = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.copy(at);
  g.rotation.set(r[0], r[1], r[2]);
  b.add(g);
  return g;
}

function spear(b, at, { tilt = 0, up = 1.25, down = 0.85, tip = BRONZE, shaft = WOOD } = {}) {
  const g = holder(b, at, [0, 0, tilt]);
  add(g, cyl(0.035, 0.035, up + down, 8), shaft, { p: [0, (up - down) / 2, 0], ol: 0.25 });
  add(g, cone(0.09, 0.34, 4), tip, { p: [0, up + 0.16, 0], ol: 0.12 });
  add(g, bx(0.2, 0.05, 0.05), tip, { p: [0, up - 0.02, 0], ol: 0.2 });
  return g;
}

function bow(b, at, color = WOOD) {
  const g = holder(b, at, [0, 0.5, 0]);
  add(g, torus(0.5, 0.035, Math.PI, 6, 18), color, { r: [0, Math.PI / 2, Math.PI / 2], p: [0, 0, -0.06], ol: 0.25 });
  add(g, cyl(0.008, 0.008, 1.0, 4), 0xffffff, { p: [0, 0, -0.06], ol: 0 });
  add(g, cyl(0.06, 0.06, 0.16, 8), 0x5a3a24, { ol: 0.2 });
  return g;
}

function quiver(b, color, arrows = 0xeeeeee) {
  add(b, cyl(0.13, 0.11, 0.7, 10), color, { p: [-0.22, 1.12, -0.42], r: [0.15, 0, 0.45], ol: 0.08 });
  for (let i = 0; i < 3; i++) add(b, cone(0.05, 0.16, 4), arrows, { p: [-0.36 - i * 0.05, 1.5 + i * 0.02, -0.48 + (i - 1) * 0.05], r: [0.15, 0, 0.45], ol: 0.15 });
}

function roundShield(b, at, face, rim, emblem) {
  const g = holder(b, at, [0, -0.7, 0]);
  add(g, cyl(0.44, 0.44, 0.08, 22), face, { r: [Math.PI / 2, 0, 0], ol: 0.06 });
  add(g, torus(0.44, 0.04, Math.PI * 2, 6, 28), rim, { ol: 0 });
  if (emblem) emblem(g);
  return g;
}

function khopesh(b, at, r = [0, 0, 0]) {
  const g = holder(b, at, r);
  add(g, cyl(0.045, 0.05, 0.3, 8), 0x6b4a2e, { p: [0, -0.05, 0], ol: 0.2 });
  add(g, bx(0.18, 0.05, 0.08), GOLD, { p: [0, 0.12, 0], ol: 0.15 });
  add(g, bx(0.08, 0.4, 0.05), BRONZE, { p: [0, 0.34, 0], ol: 0.12 });
  add(g, torus(0.2, 0.055, Math.PI * 1.1, 4, 14), BRONZE, { p: [0, 0.66, 0.17], r: [0, -Math.PI / 2, -0.2], s: [1, 1, 0.5], ol: 0.12 });
  return g;
}

function ankh(b, at, k = 1) {
  const g = holder(b, at);
  add(g, cyl(0.04 * k, 0.04 * k, 0.5 * k, 8), GOLD, { p: [0, 0.1 * k, 0], ol: 0.2 });
  add(g, bx(0.34 * k, 0.07 * k, 0.07 * k), GOLD, { p: [0, 0.36 * k, 0], ol: 0.15 });
  add(g, torus(0.1 * k, 0.04 * k, Math.PI * 2, 6, 14), GOLD, { p: [0, 0.52 * k, 0], s: [0.85, 1.25, 1], ol: 0.15 });
  return g;
}

// Was-sceptre: gold shaft, forked foot, an animal head bent forward on top.
function was(b, at) {
  const g = holder(b, at);
  add(g, cyl(0.045, 0.045, 2.4, 8), GOLD, { p: [0, 0.62, 0], ol: 0.3 });
  add(g, bx(0.3, 0.08, 0.08), GOLD, { p: [0.08, 1.86, 0.04], r: [0, 0, 0.35], ol: 0.2 });
  add(g, bx(0.05, 0.14, 0.06), GOLD, { p: [0, 1.96, 0], ol: 0.25 });
  [-1, 1].forEach((s) => add(g, bx(0.05, 0.16, 0.05), GOLD, { p: [s * 0.06, -0.54, 0], r: [0, 0, s * 0.4], ol: 0.25 }));
  return g;
}

// ---- Greek ---------------------------------------------------------------------

function makeOdysseus(parent) {
  const b = group(parent);
  tunic(b, { legs: SKIN, boots: 0x6b4a2e, skirt: 0x3f6fb0, chest: 0x4f8ef7, belt: 0x6b4a2e });
  const left = arm(b, -1, 'out', SKIN, 0x3f6fb0);
  arm(b, 1, 'down', SKIN, 0x3f6fb0);
  quiver(b, 0x8a5a3a);
  head(b, SKIN, { tilt: -0.15 });
  hair(b, 0x4a3020, { back: 0.3, fringe: false });
  beard(b, 0x4a3020, 0.9);
  // Pilos: the traveller's felt cap.
  add(b, cone(0.46, 0.56, 16), 0x9a6a3a, { p: [0, HEAD_Y + 0.52, -0.02], ol: 0.05 });
  add(b, torus(0.45, 0.06, Math.PI * 2, 6, 24), 0x7a4e2a, { p: [0, HEAD_Y + 0.25, -0.02], r: [Math.PI / 2, 0, 0], ol: 0.1 });
  const weapon = bow(b, left);
  return { body: b, weapon, muzzle: left.clone() };
}

function makeOrpheus(parent) {
  const b = group(parent);
  shoes(b, 0x8a5a3a);
  robe(b, LINEN, 0x4f8ef7);
  add(b, cyl(0.45, 0.48, 0.15, 18), 0x4f8ef7, { p: [0, 0.92, 0], r: [0, 0, -0.4], ol: 0.06 });
  const left = arm(b, -1, 'out', SKIN);
  arm(b, 1, 'down', SKIN);
  head(b, SKIN, { tilt: -0.25 });
  hair(b, 0x2a1e18, { back: 0.55 });
  [[-0.38, 1.5], [0.38, 1.5], [-0.42, 1.72], [0.42, 1.72]].forEach(([x, y]) => add(b, sph(0.14, 10, 8), 0x2a1e18, { p: [x, y, -0.02], ol: 0.12 }));
  // Laurel wreath.
  add(b, torus(0.47, 0.04, Math.PI * 2, 6, 28), 0x4f8a2e, { p: [0, HEAD_Y + 0.24, 0], r: [Math.PI / 2 - 0.2, 0, 0], ol: 0.12 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    add(b, sph(0.07, 8, 6), 0x6fb544, { p: [Math.sin(a) * 0.48, HEAD_Y + 0.24 + Math.cos(a) * 0.09, Math.cos(a) * 0.48], s: [1, 0.6, 1.7], r: [0, a, 0], ol: 0.15 });
  }
  // Lyre.
  const g = holder(b, left.clone().add(v(0, 0.05, 0.08)), [0, 0.5, 0]);
  [-1, 1].forEach((s) => add(g, torus(0.2, 0.04, Math.PI * 0.75, 6, 12), GOLD, { p: [s * 0.1, 0.28, 0], r: [0, 0, s > 0 ? -0.15 : Math.PI + 0.15], ol: 0.15 }));
  add(g, bx(0.32, 0.1, 0.08), BRONZE, { p: [0, 0.08, 0], ol: 0.15 });
  add(g, bx(0.46, 0.05, 0.05), GOLD, { p: [0, 0.5, 0], ol: 0.15 });
  for (let i = -1; i <= 1; i++) add(g, cyl(0.008, 0.008, 0.4, 4), 0xffffff, { p: [i * 0.07, 0.3, 0.02], ol: 0 });
  return { body: b, weapon: g, muzzle: left.clone().add(v(0, 0.4, 0)) };
}

function makeHerakles(parent) {
  const b = group(parent);
  const PELT = 0xc8913f;
  const MANE = 0x8a5424;
  tunic(b, { legs: SKIN, boots: 0x6b4a2e, skirt: 0xa8452e, chest: SKIN, belt: 0x6b4a2e });
  add(b, cyl(0.47, 0.5, 0.2, 18), PELT, { p: [0, 1.24, 0], ol: 0.05 });
  arm(b, -1, 'down', SKIN, null, 1.3);
  const right = arm(b, 1, 'up', SKIN, null, 1.3);
  head(b, SKIN, { tilt: 0.3 });
  beard(b, 0x3a2414, 0.85);
  // The Nemean lion worn as a hood: its head on top, mane round the face, paws on the chest.
  add(b, dome(0.5), PELT, { p: [0, HEAD_Y + 0.2, -0.1], s: [1, 0.95, 1.0], ol: 0.05 });
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.55 + (i / 8) * Math.PI * 1.1;
    add(b, sph(0.15, 10, 8), MANE, { p: [Math.sin(a) * 0.5, HEAD_Y + Math.cos(a) * 0.36, 0.12], ol: 0.1 });
  }
  add(b, bx(0.4, 0.2, 0.32), PELT, { p: [0, HEAD_Y + 0.5, 0.26], r: [0.3, 0, 0], ol: 0.08 });
  add(b, sph(0.07, 8, 6), 0x3a2414, { p: [0, HEAD_Y + 0.52, 0.44], basic: true, ol: 0 });
  eyes(b, HEAD_Y + 0.6, 0.38, 0.1);
  [-1, 1].forEach((s) => add(b, sph(0.11, 10, 8), PELT, { p: [s * 0.3, HEAD_Y + 0.56, 0.04], s: [1, 1, 0.5], ol: 0.12 }));
  [-1, 1].forEach((s) => add(b, sph(0.12, 10, 8), PELT, { p: [s * 0.12, 1.2, 0.44], s: [1.2, 0.8, 0.8], ol: 0.12 }));
  // Club, raised.
  const g = holder(b, right, [0, 0, -0.3]);
  add(g, cyl(0.07, 0.17, 1.0, 10), 0x7a5232, { p: [0, 0.38, 0], ol: 0.08 });
  for (let i = 0; i < 5; i++) add(g, sph(0.07, 8, 6), 0x5a3a20, { p: [Math.sin(i * 2.4) * 0.14, 0.5 + i * 0.08, Math.cos(i * 2.4) * 0.14], ol: 0.15 });
  return { body: b, weapon: g, muzzle: right.clone().add(v(0.2, 0.7, 0)) };
}

function makeAchilles(parent) {
  const b = group(parent);
  tunic(b, { legs: SKIN, boots: BRONZE, skirt: 0xc8352c, chest: BRONZE, belt: 0x8a5a2a });
  [-1, 1].forEach((s) => add(b, cyl(0.14, 0.13, 0.22, 10), BRONZE, { p: [s * 0.2, 0.28, 0.02], ol: 0.12 }));
  const left = arm(b, -1, 'out', SKIN, BRONZE);
  const right = arm(b, 1, 'up', SKIN, BRONZE);
  head(b, SKIN, { tilt: 0.35 });
  // Corinthian helmet with a red horsehair crest.
  add(b, dome(0.49), BRONZE, { p: [0, HEAD_Y + 0.2, -0.02], s: [1, 1.1, 1.02], ol: 0.05 });
  add(b, cyl(0.495, 0.495, 0.09, 22), 0xa86e2a, { p: [0, HEAD_Y + 0.22, -0.02], ol: 0.04 });
  [-1, 1].forEach((s) => add(b, bx(0.1, 0.42, 0.34), BRONZE, { p: [s * 0.4, HEAD_Y - 0.12, 0.2], r: [0, s * -0.4, 0], ol: 0.1 }));
  add(b, bx(0.08, 0.2, 0.06), BRONZE, { p: [0, HEAD_Y + 0.1, 0.47], ol: 0.15 });
  add(b, bx(0.1, 0.08, 0.7), 0xa86e2a, { p: [0, HEAD_Y + 0.6, -0.02], ol: 0.1 });
  for (let i = 0; i < 7; i++) {
    const a = -1.25 + (i / 6) * 2.6;
    add(b, sph(0.13, 10, 8), 0xc8352c, { p: [0, HEAD_Y + 0.12 + Math.cos(a) * 0.6, Math.sin(a) * 0.55 - 0.08], s: [0.7, 1, 1.2], ol: 0.1 });
  }
  roundShield(b, left.clone().add(v(-0.06, 0.04, 0.12)), 0x2f57b0, BRONZE, (g) => {
    add(g, sph(0.1, 10, 8), BRONZE, { p: [0, 0, 0.06], s: [1, 1, 0.5], ol: 0.1 });
  });
  const weapon = spear(b, right, { tilt: -0.25 });
  return { body: b, weapon, muzzle: right.clone().add(v(0.3, 1.2, 0)) };
}

function makeArtemis(parent) {
  const b = group(parent);
  shoes(b, 0x8a5a3a);
  robe(b, 0xeef1f5, 0x4f8ef7, 0.36, 0.56);
  add(b, cyl(0.38, 0.4, 0.08, 18), SILVER, { p: [0, 0.92, 0], ol: 0.06 });
  const left = arm(b, -1, 'out', SKIN);
  arm(b, 1, 'down', SKIN);
  quiver(b, LINEN, SILVER);
  head(b, SKIN, { tilt: 0.15 });
  hair(b, 0xb5552c, { back: 0.3 });
  add(b, sph(0.2, 12, 10), 0xb5552c, { p: [0, HEAD_Y + 0.22, -0.42], ol: 0.08 });
  add(b, cone(0.12, 0.5, 10), 0xb5552c, { p: [0, HEAD_Y - 0.1, -0.5], r: [Math.PI - 0.3, 0, 0], ol: 0.08 });
  // Silver crescent on the brow.
  add(b, torus(0.12, 0.04, Math.PI * 1.25, 6, 16), SILVER, { p: [0, HEAD_Y + 0.36, 0.38], r: [-0.4, 0, Math.PI * 0.88], ol: 0.15 });
  const weapon = bow(b, left, SILVER);
  return { body: b, weapon, muzzle: left.clone() };
}

// ---- Norse ---------------------------------------------------------------------

function makeBeowulf(parent) {
  const b = group(parent);
  tunic(b, { legs: 0x6b5a48, boots: 0x533a24, skirt: 0x8a939e, chest: 0x8a939e, belt: 0x6b4a2e });
  add(b, bx(1.0, 0.95, 0.12), 0x3f6b5a, { p: [0, 0.8, -0.46], r: [0.12, 0, 0], ol: 0.05 });
  arm(b, -1, 'down', SKIN, 0x8a939e, 1.25);
  const right = arm(b, 1, 'out', SKIN, 0x8a939e, 1.25);
  head(b, SKIN, { tilt: 0.3, brows: 0xb8862a });
  beard(b, 0xe0b040, 1.0);
  [-1, 1].forEach((s) => add(b, sph(0.17, 10, 8), 0xe0b040, { p: [s * 0.4, 1.52, -0.08], ol: 0.12 }));
  // Iron spangenhelm with a nose guard.
  add(b, dome(0.48), IRON, { p: [0, HEAD_Y + 0.2, 0], s: [1, 1.05, 1.02], ol: 0.05 });
  add(b, cyl(0.49, 0.49, 0.09, 22), BRONZE, { p: [0, HEAD_Y + 0.22, 0], ol: 0.04 });
  add(b, bx(0.06, 0.46, 0.06), BRONZE, { p: [0, HEAD_Y + 0.5, 0.26], r: [0.95, 0, 0], ol: 0.15 });
  add(b, bx(0.08, 0.22, 0.06), DARK_IRON, { p: [0, HEAD_Y + 0.12, 0.46], ol: 0.15 });
  add(b, cone(0.05, 0.1, 6), BRONZE, { p: [0, HEAD_Y + 0.72, 0], ol: 0.2 });
  // Great sword held out.
  const g = holder(b, right, [0.9, 0, 0]);
  add(g, cyl(0.04, 0.04, 0.26, 8), 0x533a24, { p: [0, -0.02, 0], ol: 0.2 });
  add(g, bx(0.34, 0.06, 0.08), BRONZE, { p: [0, 0.12, 0], ol: 0.15 });
  add(g, bx(0.12, 0.95, 0.04), 0xd4dbe2, { p: [0, 0.62, 0], ol: 0.08 });
  add(g, cone(0.085, 0.16, 4), 0xd4dbe2, { p: [0, 1.17, 0], r: [0, Math.PI / 4, 0], s: [1, 1, 0.35], ol: 0.1 });
  return { body: b, weapon: g, muzzle: right.clone().add(v(0, 0.3, 0.8)) };
}

function makeLoki(parent) {
  const b = group(parent);
  const GREEN = 0x2f8a4a;
  tunic(b, { legs: 0x2a2630, boots: 0x1e1a22, skirt: GREEN, chest: 0x2a2630, belt: GOLD });
  add(b, bx(0.95, 1.0, 0.1), 0x1f5e33, { p: [0, 0.82, -0.46], r: [0.12, 0, 0], ol: 0.05 });
  const left = arm(b, -1, 'out', SKIN, GREEN);
  const right = arm(b, 1, 'out', SKIN, GREEN);
  head(b, SKIN, { tilt: -0.35, brows: 0x1e1a22 });
  hair(b, 0x1e1a22, { back: 0.45, fringe: false });
  add(b, cone(0.18, 0.4, 8), 0x1e1a22, { p: [0, HEAD_Y + 0.48, -0.1], r: [-0.4, 0, 0], ol: 0.08 });
  // Sly grin.
  add(b, torus(0.1, 0.022, Math.PI, 4, 10), INK, { p: [0.04, HEAD_Y - 0.12, 0.42], r: [0, 0, Math.PI + 0.25], basic: true, ol: 0 });
  // A serpent draped over the shoulders, head raised on the right.
  const SNAKE = 0x6fbf3a;
  add(b, torus(0.48, 0.08, Math.PI * 1.3, 8, 24), SNAKE, { p: [0, 1.3, -0.02], r: [Math.PI / 2, 0, Math.PI * 0.85], ol: 0.12 });
  add(b, cyl(0.07, 0.08, 0.3, 8), SNAKE, { p: [0.42, 1.44, 0.24], r: [0.4, 0, -0.3], ol: 0.12 });
  add(b, sph(0.11, 10, 8), SNAKE, { p: [0.48, 1.62, 0.32], s: [1, 0.75, 1.4], ol: 0.12 });
  [-1, 1].forEach((s) => add(b, sph(0.025, 6, 4), 0xffe14a, { p: [0.48 + s * 0.06, 1.66, 0.44], basic: true, ol: 0 }));
  // Two daggers.
  const daggers = new THREE.Group();
  b.add(daggers);
  [left, right].forEach((at) => {
    const g = holder(daggers, at, [1.1, 0, 0]);
    add(g, bx(0.16, 0.04, 0.06), GOLD, { p: [0, 0.08, 0], ol: 0.15 });
    add(g, cone(0.06, 0.42, 4), 0xc9e6c9, { p: [0, 0.3, 0], s: [1, 1, 0.4], ol: 0.12 });
  });
  return { body: b, weapon: daggers, muzzle: right.clone().add(v(0, 0.1, 0.4)) };
}

function makeValkyrie(parent) {
  const b = group(parent);
  tunic(b, { legs: 0x6b5a48, boots: 0x533a24, skirt: 0x2f57b0, chest: SILVER, belt: GOLD });
  add(b, bx(1.0, 1.0, 0.1), 0x2f57b0, { p: [0, 0.82, -0.46], r: [0.12, 0, 0], ol: 0.05 });
  const left = arm(b, -1, 'out', SKIN, SILVER);
  const right = arm(b, 1, 'up', SKIN, SILVER);
  head(b, SKIN, { tilt: 0.25, brows: 0xb8862a });
  braids(b, 0xf0c860, 5);
  // Silver helmet with white wings.
  add(b, dome(0.48), SILVER, { p: [0, HEAD_Y + 0.2, 0], s: [1, 1.0, 1.02], ol: 0.05 });
  add(b, cyl(0.49, 0.49, 0.09, 22), GOLD, { p: [0, HEAD_Y + 0.22, 0], ol: 0.04 });
  [-1, 1].forEach((s) => {
    const w = holder(b, v(s * 0.44, HEAD_Y + 0.38, -0.04), [0, s * 0.3, s * -0.5]);
    for (let i = 0; i < 3; i++) add(w, bx(0.07, 0.56 - i * 0.12, 0.13), 0xffffff, { p: [s * i * 0.07, 0.24 - i * 0.04, -i * 0.12], r: [-0.3 - i * 0.22, 0, 0], ol: 0.1 });
  });
  roundShield(b, left.clone().add(v(-0.06, 0.04, 0.12)), 0xc8452c, 0x8a939e, (g) => {
    add(g, bx(0.08, 0.8, 0.02), 0xf4efe4, { p: [0, 0, 0.05], ol: 0 });
    add(g, bx(0.8, 0.08, 0.02), 0xf4efe4, { p: [0, 0, 0.05], ol: 0 });
    add(g, sph(0.09, 10, 8), IRON, { p: [0, 0, 0.06], s: [1, 1, 0.5], ol: 0.1 });
  });
  const weapon = spear(b, right, { tilt: -0.2, tip: SILVER });
  return { body: b, weapon, muzzle: right.clone().add(v(0.25, 1.2, 0)) };
}

function makeFreyja(parent) {
  const b = group(parent);
  shoes(b, 0x6b4a2e);
  robe(b, 0x3f8a5a, 0xe0b341, 0.38, 0.6);
  // Falcon-feather mantle over the shoulders.
  for (let i = 0; i < 9; i++) {
    const a = -1.7 + (i / 8) * 3.4;
    add(b, sph(0.15, 10, 8), i % 2 ? 0x8a6040 : 0xb08560, { p: [Math.sin(a) * 0.42, 1.18, Math.cos(a) * 0.32 - 0.06], s: [1, 0.55, 1.4], r: [0, a, 0], ol: 0.08 });
  }
  arm(b, -1, 'down', SKIN);
  const right = arm(b, 1, 'up', SKIN);
  head(b, SKIN, { tilt: -0.1, brows: 0xb8862a });
  hair(b, 0xe8b84a, { back: 0.9 });
  braids(b, 0xe8b84a, 4);
  // Golden circlet with an amber stone, and the Brisingamen necklace.
  add(b, torus(0.46, 0.035, Math.PI * 2, 6, 28), GOLD, { p: [0, HEAD_Y + 0.2, 0.02], r: [Math.PI / 2 - 0.2, 0, 0], ol: 0.12 });
  add(b, sph(0.07, 8, 6), 0xff9a2e, { p: [0, HEAD_Y + 0.3, 0.44], basic: true, ol: 0.15 });
  add(b, torus(0.24, 0.04, Math.PI * 2, 6, 24), GOLD, { p: [0, 1.28, 0.2], r: [1.2, 0, 0], ol: 0.12 });
  for (let i = 0; i < 5; i++) add(b, sph(0.045, 8, 6), 0xff9a2e, { p: [(i - 2) * 0.09, 1.16 + Math.abs(i - 2) * 0.03, 0.4], basic: true, ol: 0.2 });
  // Seidr staff with an amber orb.
  const g = holder(b, right);
  add(g, cyl(0.035, 0.035, 1.5, 8), WOOD, { p: [0, -0.2, 0], ol: 0.25 });
  add(g, torus(0.12, 0.03, Math.PI * 2, 6, 14), GOLD, { p: [0, 0.62, 0], ol: 0.15 });
  add(g, sph(0.1, 12, 10), 0xffb84a, { p: [0, 0.62, 0], basic: true, ol: 0.1 });
  return { body: b, weapon: g, muzzle: right.clone().add(v(0, 0.62, 0)) };
}

function makeOdin(parent) {
  const b = group(parent);
  shoes(b, 0x3a3640);
  robe(b, 0x4e5a74, 0x2e3448, 0.42, 0.66);
  add(b, bx(1.05, 1.15, 0.1), 0x3a4256, { p: [0, 0.78, -0.48], r: [0.12, 0, 0], ol: 0.05 });
  arm(b, -1, 'down', SKIN, 0x4e5a74);
  const right = arm(b, 1, 'up', SKIN, 0x4e5a74);
  head(b, SKIN, { tilt: 0.3, brows: 0xe8ecf0 });
  beard(b, 0xe8ecf0, 1.6);
  // Eye patch.
  add(b, bx(0.2, 0.16, 0.06), 0x1e1a22, { p: [0.15, HEAD_Y + 0.07, 0.42], basic: true, ol: 0.1 });
  add(b, torus(0.45, 0.018, Math.PI * 2, 4, 24), 0x1e1a22, { p: [0, HEAD_Y + 0.1, 0], r: [Math.PI / 2 + 0.15, 0, 0.3], basic: true, ol: 0 });
  // The wanderer's wide hat.
  add(b, cyl(0.76, 0.76, 0.05, 28), 0x4e535c, { p: [0, HEAD_Y + 0.4, -0.04], r: [0.04, 0, 0], ol: 0.05 });
  add(b, cyl(0.3, 0.42, 0.42, 18), 0x4e535c, { p: [0, HEAD_Y + 0.62, -0.06], r: [0.04, 0, 0.1], ol: 0.06 });
  add(b, cyl(0.43, 0.44, 0.07, 18), 0x2e3138, { p: [0, HEAD_Y + 0.45, -0.05], r: [0.04, 0, 0], ol: 0 });
  // Raven on the left shoulder.
  const raven = holder(b, v(-0.42, 1.36, 0));
  add(raven, sph(0.15, 10, 8), 0x22202a, { p: [0, 0.08, 0], s: [0.9, 0.9, 1.4], ol: 0.1 });
  add(raven, sph(0.11, 10, 8), 0x22202a, { p: [0, 0.26, 0.14], ol: 0.12 });
  add(raven, cone(0.045, 0.16, 6), 0x55505e, { p: [0, 0.24, 0.29], r: [Math.PI / 2, 0, 0], ol: 0.15 });
  add(raven, bx(0.12, 0.04, 0.22), 0x22202a, { p: [0, 0.03, -0.24], r: [0.4, 0, 0], ol: 0.15 });
  [-1, 1].forEach((s) => add(raven, sph(0.022, 6, 4), 0xffd45c, { p: [s * 0.06, 0.29, 0.22], basic: true, ol: 0 }));
  const weapon = spear(b, right, { tilt: -0.12, tip: 0xd4dbe2, shaft: 0x5a4a3a, up: 1.0 });
  return { body: b, weapon, muzzle: right.clone().add(v(0.15, 1.1, 0)) };
}

// ---- Egyptian ------------------------------------------------------------------

function kilt(b, color = LINEN) {
  [-1, 1].forEach((s) => {
    add(b, cyl(0.11, 0.12, 0.42, 10), TAN, { p: [s * 0.2, 0.22, 0], ol: 0.18 });
    add(b, sph(0.14, 10, 8), 0xc9a06a, { p: [s * 0.2, 0.06, 0.08], s: [1, 0.5, 1.4], ol: 0.15 });
  });
  add(b, cyl(0.34, 0.5, 0.46, 16), color, { p: [0, 0.6, 0] });
  add(b, bx(0.18, 0.4, 0.05), GOLD, { p: [0, 0.58, 0.42], r: [-0.33, 0, 0], ol: 0.12 });
  add(b, cyl(0.36, 0.36, 0.08, 16), GOLD, { p: [0, 0.85, 0], ol: 0.08 });
  add(b, cyl(0.4, 0.34, 0.5, 16), TAN, { p: [0, 1.1, 0] });
}

function makeMedjay(parent) {
  const b = group(parent);
  kilt(b);
  collar(b, 1.32, 0.46);
  const left = arm(b, -1, 'out', TAN);
  const right = arm(b, 1, 'up', TAN);
  [left, right].forEach((h) => add(b, cyl(0.12, 0.12, 0.06, 10), GOLD, { p: [h.x, h.y + 0.1, h.z], ol: 0.15 }));
  head(b, TAN, { tilt: 0.25, brows: 0x1e1a22 });
  nemes(b, LINEN, LAPIS);
  roundShield(b, left.clone().add(v(-0.04, 0, 0.1)), 0xd9c69b, WOOD, (g) => {
    add(g, sph(0.08, 10, 8), WOOD, { p: [0, 0, 0.05], s: [1, 1, 0.5], ol: 0.1 });
  });
  const weapon = spear(b, right, { tilt: -0.1, up: 1.0 });
  return { body: b, weapon, muzzle: right.clone().add(v(0.1, 1.1, 0)) };
}

function makeIsis(parent) {
  const b = group(parent);
  shoes(b, GOLD);
  robe(b, LINEN, GOLD, 0.34, 0.56);
  add(b, cyl(0.38, 0.36, 0.5, 16), 0xb8352c, { p: [0, 1.05, 0], ol: 0.06 });
  collar(b, 1.32, 0.46);
  // Wings spread from the shoulders.
  [-1, 1].forEach((s) => {
    const w = holder(b, v(s * 0.36, 1.2, -0.25), [0, s * 0.35, 0]);
    for (let i = 0; i < 4; i++) {
      add(w, bx(0.95 - i * 0.18, 0.15, 0.05), [LAPIS, GOLD, TURQUOISE, GOLD][i], {
        p: [s * (0.5 - i * 0.09), 0.3 - i * 0.15, -i * 0.02], r: [0, 0, s * (0.45 - i * 0.12)], ol: 0.08,
      });
    }
  });
  arm(b, -1, 'down', TAN);
  const right = arm(b, 1, 'out', TAN);
  head(b, TAN, { tilt: -0.1, brows: 0x1e1a22 });
  hair(b, 0x1e1a22, { back: 0.9 });
  [-1, 1].forEach((s) => add(b, bx(0.2, 0.62, 0.22), 0x1e1a22, { p: [s * 0.36, HEAD_Y - 0.32, 0.1], ol: 0.08 }));
  // Throne-glyph crown on a gold band, with the cobra.
  add(b, cyl(0.47, 0.47, 0.1, 20), GOLD, { p: [0, HEAD_Y + 0.24, 0], ol: 0.05 });
  add(b, bx(0.3, 0.12, 0.26), GOLD, { p: [0, HEAD_Y + 0.52, 0], ol: 0.1 });
  add(b, bx(0.12, 0.34, 0.26), GOLD, { p: [-0.09, HEAD_Y + 0.74, 0], ol: 0.1 });
  add(b, bx(0.3, 0.1, 0.26), GOLD, { p: [0, HEAD_Y + 0.42, 0], ol: 0.1 });
  cobra(b, 0, HEAD_Y + 0.28, 0.46);
  const weapon = ankh(b, right, 1.1);
  return { body: b, weapon, muzzle: right.clone().add(v(0, 0.6, 0)) };
}

function makeSet(parent) {
  const b = group(parent);
  const HIDE = 0xb04a32;
  kilt(b);
  collar(b, 1.32, 0.46);
  arm(b, -1, 'down', TAN);
  const right = arm(b, 1, 'out', TAN);
  // The Set animal: long curved snout, tall square-tipped ears.
  add(b, sph(0.4, 18, 14), HIDE, { p: [0, HEAD_Y + 0.04, 0], s: [1, 1.02, 1.05], ol: 0.06 });
  add(b, cyl(0.06, 0.18, 0.56, 12), HIDE, { p: [0, HEAD_Y - 0.12, 0.44], r: [Math.PI / 2 + 0.6, 0, 0], ol: 0.08 });
  add(b, sph(0.065, 8, 6), 0x2a120a, { p: [0, HEAD_Y - 0.33, 0.67], basic: true, ol: 0 });
  [-1, 1].forEach((s) => {
    add(b, bx(0.1, 0.5, 0.08), HIDE, { p: [s * 0.17, HEAD_Y + 0.6, -0.08], r: [0, 0, s * -0.12], ol: 0.1 });
    add(b, bx(0.2, 0.09, 0.1), HIDE, { p: [s * 0.2, HEAD_Y + 0.86, -0.08], r: [0, 0, s * -0.12], ol: 0.12 });
    add(b, sph(0.055, 8, 6), 0xffd45c, { p: [s * 0.17, HEAD_Y + 0.1, 0.33], s: [1.6, 0.8, 0.8], basic: true, ol: 0.25 });
    add(b, bx(0.15, 0.04, 0.05), 0x5a1a10, { p: [s * 0.17, HEAD_Y + 0.2, 0.33], r: [0, 0, s * -0.4], ol: 0.3 });
  });
  const weapon = was(b, right);
  return { body: b, weapon, muzzle: right.clone().add(v(0.1, 1.9, 0)) };
}

function makeSekhmet(parent) {
  const b = group(parent);
  const FUR = 0xd9a24a;
  shoes(b, GOLD);
  robe(b, 0xc8352c, GOLD, 0.34, 0.56);
  collar(b, 1.32, 0.46);
  const left = arm(b, -1, 'out', TAN);
  const right = arm(b, 1, 'up', TAN);
  // Lioness head with a mane, the sun disc and cobra above.
  [-1, 1].forEach((s) => add(b, bx(0.17, 0.5, 0.14), s > 0 ? GOLD : LAPIS, { p: [s * 0.34, HEAD_Y - 0.26, 0.04], ol: 0.1 }));
  add(b, sph(0.48, 18, 14), 0xb8762a, { p: [0, HEAD_Y + 0.02, -0.08], ol: 0.05 });
  add(b, sph(0.4, 18, 14), FUR, { p: [0, HEAD_Y, 0.06], ol: 0.06 });
  add(b, sph(0.2, 12, 10), 0xeec98a, { p: [0, HEAD_Y - 0.14, 0.38], s: [1.15, 0.8, 0.9], ol: 0.08 });
  add(b, sph(0.06, 8, 6), 0x5a2a1a, { p: [0, HEAD_Y - 0.06, 0.55], basic: true, ol: 0 });
  [-1, 1].forEach((s) => {
    add(b, cone(0.11, 0.2, 6), FUR, { p: [s * 0.27, HEAD_Y + 0.38, 0.08], ol: 0.12 });
    add(b, sph(0.055, 8, 6), 0xffd45c, { p: [s * 0.15, HEAD_Y + 0.08, 0.4], s: [1.5, 0.8, 0.8], basic: true, ol: 0.25 });
    add(b, bx(0.15, 0.04, 0.05), 0x5a2a1a, { p: [s * 0.15, HEAD_Y + 0.18, 0.4], r: [0, 0, s * -0.35], ol: 0.3 });
  });
  sunDisc(b, HEAD_Y + 0.6, 0.26, -0.1);
  const blades = new THREE.Group();
  b.add(blades);
  khopesh(blades, left, [0.9, 0, 0]);
  khopesh(blades, right, [0, 0, -0.2]);
  return { body: b, weapon: blades, muzzle: right.clone().add(v(0, 0.7, 0)) };
}

function makeRa(parent) {
  const b = group(parent);
  kilt(b);
  collar(b, 1.32, 0.46);
  arm(b, -1, 'down', TAN);
  const right = arm(b, 1, 'out', TAN);
  // Falcon head under the blazing sun disc, striped lappets behind.
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 4; i++) add(b, bx(0.16, 0.12, 0.14), i % 2 ? LAPIS : GOLD, { p: [s * 0.34, HEAD_Y - 0.12 - i * 0.12, -0.04], ol: i === 0 || i === 3 ? 0.12 : 0 });
  });
  add(b, sph(0.42, 18, 14), 0x6e4a2e, { p: [0, HEAD_Y + 0.02, 0], ol: 0.06 });
  add(b, sph(0.3, 14, 10), 0xf2ebdd, { p: [0, HEAD_Y - 0.12, 0.2], s: [1.1, 1, 1], ol: 0.06 });
  add(b, cone(0.1, 0.3, 8), 0xf2c94c, { p: [0, HEAD_Y - 0.06, 0.52], r: [Math.PI / 2 + 0.6, 0, 0], ol: 0.12 });
  [-1, 1].forEach((s) => {
    add(b, sph(0.065, 8, 6), INK, { p: [s * 0.16, HEAD_Y + 0.08, 0.38], s: [1, 1.2, 0.6], basic: true, ol: 0 });
    add(b, sph(0.1, 8, 6), 0xf2c94c, { p: [s * 0.16, HEAD_Y + 0.08, 0.35], s: [1, 1, 0.4], ol: 0 });
    add(b, bx(0.05, 0.2, 0.04), 0x1e1a22, { p: [s * 0.2, HEAD_Y - 0.08, 0.38], r: [0, 0, s * 0.2], basic: true, ol: 0 });
  });
  sunDisc(b, HEAD_Y + 0.66, 0.34, -0.1);
  const weapon = was(b, right);
  return { body: b, weapon, muzzle: v(0, HEAD_Y + 0.66, 0) };
}

function eyes(b, y, z, spread) {
  [-1, 1].forEach((s) => add(b, sph(0.04, 8, 6), INK, { p: [s * spread, y, z], basic: true, ol: 0 }));
}

export const FIGURE_BUILDERS = {
  ...GOD_BUILDERS,
  odysseus: makeOdysseus,
  orpheus: makeOrpheus,
  herakles: makeHerakles,
  achilles: makeAchilles,
  artemis: makeArtemis,
  beowulf: makeBeowulf,
  loki: makeLoki,
  valkyrie: makeValkyrie,
  freyja: makeFreyja,
  odin: makeOdin,
  medjay: makeMedjay,
  isis: makeIsis,
  set: makeSet,
  sekhmet: makeSekhmet,
  ra: makeRa,
};
