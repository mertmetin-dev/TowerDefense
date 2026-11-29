// Hand-built chibi gods (tier 5). Built from primitives, about 2.3 units tall before scaling.
// Each returns { body, weapon }: body is squashed and hopped for attacks, weapon swings or glows.
import * as THREE from 'three';
import { add, INK } from './models.js';
import { BOLT } from './fx.js';

const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
const bx = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s);
const SKIN = 0xe8b48a;

export function makeZeus(parent) {
  const b = new THREE.Group();
  parent.add(b);
  [-1, 1].forEach((s) => add(b, sph(0.16, 10, 8), 0x8a5a3a, { p: [s * 0.2, 0.08, 0.1], s: [1, 0.6, 1.35], ol: 0.15 }));
  add(b, cyl(0.4, 0.62, 1.1, 18), 0xf4efe4, { p: [0, 0.62, 0] });
  add(b, cyl(0.44, 0.47, 0.1, 18), 0xf2c94c, { p: [0, 0.7, 0], ol: 0.06 });
  add(b, cyl(0.45, 0.5, 0.17, 18), 0x3b6fd6, { p: [0, 0.92, 0], r: [0, 0, 0.42], ol: 0.06 });
  add(b, cyl(0.11, 0.12, 0.62, 10), SKIN, { p: [-0.5, 0.86, 0], r: [0, 0, -0.32], ol: 0.22 });
  add(b, sph(0.13, 10, 8), SKIN, { p: [-0.6, 0.56, 0.02], ol: 0.18 });
  add(b, cyl(0.11, 0.12, 0.66, 10), SKIN, { p: [0.52, 1.36, 0], r: [0, 0, 0.36], ol: 0.22 });
  add(b, cyl(0.13, 0.13, 0.08, 10), 0xf2c94c, { p: [0.56, 1.46, 0], r: [0, 0, 0.36], ol: 0.2 });
  add(b, sph(0.13, 10, 8), SKIN, { p: [0.64, 1.7, 0.02], ol: 0.18 });
  const bolt = add(b, BOLT, 0xfff3a0, { p: [0.7, 2.25, 0.02], r: [0, 0, -0.2], basic: true, ol: 0.12 });
  add(b, sph(0.44, 20, 16), SKIN, { p: [0, 1.64, 0], ol: 0.06 });
  [[0, 1.98, -0.12, 0.3], [-0.3, 1.88, -0.1, 0.26], [0.3, 1.88, -0.1, 0.26], [-0.42, 1.62, -0.06, 0.22], [0.42, 1.62, -0.06, 0.22], [0, 1.78, -0.32, 0.32]]
    .forEach(([x, y, z, r]) => add(b, sph(r, 12, 10), 0xeef1f5, { p: [x, y, z], ol: 0.08 }));
  add(b, new THREE.TorusGeometry(0.45, 0.06, 6, 20), 0x6fb544, { p: [0, 1.86, 0.02], r: [Math.PI / 2 - 0.25, 0, 0], ol: 0.25 });
  [[0, 1.38, 0.3, 0.28], [-0.2, 1.46, 0.28, 0.22], [0.2, 1.46, 0.28, 0.22], [0, 1.2, 0.26, 0.22], [0, 1.04, 0.2, 0.14]]
    .forEach(([x, y, z, r]) => add(b, sph(r, 12, 10), 0xeef1f5, { p: [x, y, z], ol: 0.08 }));
  [-1, 1].forEach((s) => {
    add(b, sph(0.09, 8, 6), 0xeef1f5, { p: [s * 0.09, 1.53, 0.42], s: [1.4, 0.7, 0.8], ol: 0.2 });
    add(b, sph(0.055, 8, 6), INK, { p: [s * 0.15, 1.7, 0.4], s: [1, 1.3, 0.6], basic: true, ol: 0 });
    add(b, bx(0.17, 0.05, 0.05), 0xeef1f5, { p: [s * 0.15, 1.81, 0.4], r: [0, 0, s * -0.2], ol: 0.3 });
  });
  add(b, sph(0.06, 8, 6), 0xd99a72, { p: [0, 1.62, 0.44], ol: 0 });
  return { body: b, weapon: bolt, muzzle: v(0.7, 2.25, 0.02) };
}

export function makeThor(parent) {
  const b = new THREE.Group();
  parent.add(b);
  [-1, 1].forEach((s) => {
    add(b, cyl(0.14, 0.15, 0.4, 10), 0x5b4a3a, { p: [s * 0.22, 0.2, 0], ol: 0.18 });
    add(b, sph(0.17, 10, 8), 0x533a24, { p: [s * 0.22, 0.06, 0.08], s: [1, 0.6, 1.3], ol: 0.15 });
  });
  add(b, bx(1.15, 1.05, 0.14), 0x7a5636, { p: [0, 0.82, -0.46], r: [0.12, 0, 0], ol: 0.05 });
  add(b, cyl(0.5, 0.66, 0.6, 18), 0x3f6b5a, { p: [0, 0.6, 0] });
  add(b, cyl(0.52, 0.52, 0.42, 18), 0x8a939e, { p: [0, 1.08, 0], ol: 0.06 });
  add(b, cyl(0.55, 0.56, 0.13, 18), 0xe0b341, { p: [0, 0.86, 0], ol: 0.06 });
  add(b, bx(0.2, 0.16, 0.08), 0xa9802f, { p: [0, 0.86, 0.55], ol: 0.2 });
  [-1, 1].forEach((s) => {
    add(b, sph(0.27, 12, 10), 0x9a7048, { p: [s * 0.46, 1.22, -0.04], ol: 0.08 });
    add(b, cyl(0.15, 0.16, 0.56, 10), SKIN, { p: [s * 0.64, 0.98, 0.02], r: [0, 0, s * 0.12], ol: 0.18 });
    add(b, cyl(0.17, 0.17, 0.12, 10), 0xe0b341, { p: [s * 0.66, 0.86, 0.02], r: [0, 0, s * 0.12], ol: 0.18 });
    add(b, sph(0.17, 10, 8), SKIN, { p: [s * 0.68, 0.68, 0.06], ol: 0.15 });
  });
  const hammer = new THREE.Group();
  hammer.position.set(0.68, 0.66, 0.06);
  b.add(hammer);
  add(hammer, cyl(0.06, 0.06, 0.42, 8), 0x6b4a2e, { p: [0, -0.18, 0], ol: 0.25 });
  add(hammer, bx(0.56, 0.3, 0.34), 0xc3cad1, { p: [0, -0.46, 0], ol: 0.07 });
  add(hammer, bx(0.58, 0.06, 0.36), 0x6b737d, { p: [0, -0.46, 0], ol: 0 });
  add(b, sph(0.44, 20, 16), SKIN, { p: [0, 1.66, 0], ol: 0.06 });
  [-1, 1].forEach((s) => add(b, sph(0.17, 10, 8), 0xc8452c, { p: [s * 0.42, 1.52, -0.06], ol: 0.12 }));
  add(b, new THREE.SphereGeometry(0.48, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x9aa3ad, { p: [0, 1.7, 0], ol: 0.05 });
  add(b, cyl(0.49, 0.49, 0.1, 20), 0x5d6570, { p: [0, 1.72, 0], ol: 0.05 });
  add(b, bx(0.09, 0.26, 0.06), 0x5d6570, { p: [0, 1.58, 0.44], ol: 0.25 });
  add(b, bx(0.06, 0.06, 0.5), 0xc9d0d6, { p: [0, 2.17, 0.02], r: [0.5, 0, 0], ol: 0 });
  [[0, 1.38, 0.3, 0.3], [-0.22, 1.46, 0.26, 0.24], [0.22, 1.46, 0.26, 0.24], [0, 1.22, 0.26, 0.22]]
    .forEach(([x, y, z, r]) => add(b, sph(r, 12, 10), 0xc8452c, { p: [x, y, z], ol: 0.08 }));
  [-1, 1].forEach((s) => {
    add(b, cyl(0.075, 0.06, 0.36, 8), 0xc8452c, { p: [s * 0.1, 1.0, 0.32], ol: 0.25 });
    add(b, sph(0.065, 8, 6), 0xe0b341, { p: [s * 0.1, 0.84, 0.32], ol: 0.25 });
    add(b, sph(0.055, 8, 6), INK, { p: [s * 0.16, 1.64, 0.4], s: [1, 1.3, 0.6], basic: true, ol: 0 });
    add(b, bx(0.18, 0.06, 0.05), 0x8e2c1c, { p: [s * 0.16, 1.75, 0.41], r: [0, 0, s * 0.3], ol: 0.25 });
    add(b, sph(0.09, 8, 6), 0xc8452c, { p: [s * 0.09, 1.53, 0.43], s: [1.4, 0.7, 0.8], ol: 0.2 });
  });
  return { body: b, weapon: hammer, muzzle: v(0.68, 0.3, 0.3) };
}

export function makeAnubis(parent) {
  const b = new THREE.Group();
  parent.add(b);
  const DARK = 0x2e2836;
  const GOLD = 0xe0b341;
  [-1, 1].forEach((s) => {
    add(b, cyl(0.09, 0.1, 0.42, 8), DARK, { p: [s * 0.15, 0.21, 0], ol: 0.2 });
    add(b, cyl(0.11, 0.11, 0.06, 8), GOLD, { p: [s * 0.15, 0.12, 0], ol: 0.2 });
  });
  add(b, cyl(0.3, 0.48, 0.48, 16), 0xf1ead8, { p: [0, 0.62, 0] });
  add(b, bx(0.18, 0.42, 0.05), GOLD, { p: [0, 0.6, 0.42], r: [-0.33, 0, 0], ol: 0.12 });
  add(b, cyl(0.32, 0.32, 0.08, 16), GOLD, { p: [0, 0.87, 0], ol: 0.08 });
  add(b, cyl(0.37, 0.3, 0.5, 16), DARK, { p: [0, 1.12, 0] });
  add(b, cyl(0.52, 0.42, 0.12, 20), GOLD, { p: [0, 1.38, 0], ol: 0.05 });
  add(b, cyl(0.535, 0.52, 0.04, 20), 0x2f57b0, { p: [0, 1.35, 0], ol: 0 });
  add(b, cyl(0.47, 0.44, 0.04, 20), 0x3fae9a, { p: [0, 1.32, 0], ol: 0 });
  add(b, cyl(0.09, 0.09, 0.6, 8), DARK, { p: [-0.47, 1.04, 0], r: [0, 0, -0.22], ol: 0.22 });
  add(b, cyl(0.11, 0.11, 0.08, 8), GOLD, { p: [-0.5, 1.12, 0], r: [0, 0, -0.22], ol: 0.2 });
  add(b, sph(0.11, 8, 6), DARK, { p: [-0.54, 0.72, 0.02], ol: 0.2 });
  add(b, cyl(0.09, 0.09, 0.5, 8), DARK, { p: [0.45, 1.16, 0.06], r: [0, 0, 0.9], ol: 0.22 });
  add(b, sph(0.11, 8, 6), DARK, { p: [0.62, 1.02, 0.1], ol: 0.2 });
  const staff = new THREE.Group();
  staff.position.set(0.66, 0, 0.1);
  b.add(staff);
  add(staff, cyl(0.045, 0.045, 2.5, 8), GOLD, { p: [0, 1.25, 0], ol: 0.3 });
  add(staff, bx(0.3, 0.08, 0.08), GOLD, { p: [0.1, 2.52, 0], r: [0, 0, 0.35], ol: 0.2 });
  add(staff, bx(0.05, 0.14, 0.06), GOLD, { p: [0, 2.62, 0], ol: 0.25 });
  [-1, 1].forEach((s) => add(staff, bx(0.05, 0.16, 0.05), GOLD, { p: [s * 0.06, 0.06, 0], r: [0, 0, s * 0.4], ol: 0.25 }));
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 5; i++) {
      add(b, bx(0.17, 0.11, 0.14), i % 2 ? GOLD : 0x2f57b0, { p: [s * 0.32, 1.88 - i * 0.11, 0.06], ol: i === 0 || i === 4 ? 0.12 : 0 });
    }
  });
  add(b, sph(0.36, 20, 16), DARK, { p: [0, 1.82, 0], s: [1, 1.05, 1], ol: 0.07 });
  add(b, cyl(0.07, 0.18, 0.5, 12), DARK, { p: [0, 1.72, 0.4], r: [Math.PI / 2 + 0.25, 0, 0], ol: 0.1 });
  add(b, sph(0.07, 8, 6), 0x0d0a10, { p: [0, 1.66, 0.66], basic: true, ol: 0 });
  [-1, 1].forEach((s) => {
    add(b, cone(0.14, 0.6, 4), DARK, { p: [s * 0.2, 2.26, -0.02], r: [0, Math.PI / 4, s * -0.14], ol: 0.08 });
    add(b, cone(0.07, 0.36, 4), GOLD, { p: [s * 0.2, 2.22, 0.06], r: [0, Math.PI / 4, s * -0.14], ol: 0 });
    add(b, sph(0.06, 8, 6), 0xffd45c, { p: [s * 0.15, 1.88, 0.3], s: [1.7, 0.7, 0.8], basic: true, ol: 0 });
  });
  return { body: b, weapon: staff, muzzle: v(0.76, 2.6, 0.1) };
}

function v(x, y, z) {
  return new THREE.Vector3(x, y, z);
}

export const GOD_BUILDERS = { zeus: makeZeus, thor: makeThor, anubis: makeAnubis };
