// Toon effects: short-lived meshes that pop, move and shrink. Visual only; the rules live in game.js.
import * as THREE from 'three';
import { OUTLINE, toon, basic } from './models.js';

const UP = new THREE.Vector3(0, 1, 0);
const easeOut = (k) => 1 - (1 - k) ** 3;
const easeBack = (k) => {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2;
};
const popShrink = (k, a = 0.22) => (k < a ? easeBack(k / a) : 1 - easeOut((k - a) / (1 - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

function shapeGeo(points, depth) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.center();
  return geo;
}

const starPoints = [];
for (let i = 0; i < 10; i++) {
  const a = Math.PI / 2 + (i * Math.PI) / 5;
  const r = i % 2 ? 0.22 : 0.5;
  starPoints.push([Math.cos(a) * r, Math.sin(a) * r]);
}
export const STAR = shapeGeo(starPoints, 0.1);
export const BOLT = shapeGeo(
  [[0.06, 0.62], [-0.22, 0.04], [0, 0.04], [-0.14, -0.62], [0.24, 0.12], [0.03, 0.12], [0.2, 0.62]],
  0.09,
);

const GEO = {
  ring: new THREE.RingGeometry(0.84, 1, 48),
  unitCyl: new THREE.CylinderGeometry(1, 1, 1, 6),
  sphere: new THREE.SphereGeometry(1, 12, 10),
  dodec: new THREE.DodecahedronGeometry(1),
  flame: new THREE.ConeGeometry(1, 2.6, 8),
  spear: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  slash: new THREE.TorusGeometry(1, 0.08, 4, 24, Math.PI * 0.9),
};

const glowCache = new Map();
function glow(color) {
  if (!glowCache.has(color)) {
    glowCache.set(
      color,
      new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
    );
  }
  return glowCache.get(color);
}
function ownGlow(color) {
  const material = new THREE.MeshBasicMaterial({
    color,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  material.userData.own = true;
  return material;
}
function withOutline(geo, material, ol = 0.12) {
  const mesh = new THREE.Mesh(geo, material);
  if (ol) {
    const edge = new THREE.Mesh(geo, OUTLINE);
    edge.scale.setScalar(1 + ol);
    mesh.add(edge);
  }
  return mesh;
}

export class Effects {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.list = [];
    this.timers = [];
    this.clock = 0;
  }

  later(delay, fn) {
    this.timers.push({ at: this.clock + delay, fn });
  }

  spawn(obj, life, update) {
    this.scene.add(obj);
    this.list.push({ obj, life, age: 0, update });
    update(0, 0, obj);
  }

  clear() {
    for (const f of this.list) this.remove(f);
    this.list = [];
    this.timers = [];
  }

  remove(f) {
    this.scene.remove(f.obj);
    f.obj.traverse((o) => {
      if (o.material && o.material.userData.own) o.material.dispose();
    });
  }

  update(dt) {
    this.clock += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) {
      if (this.timers[i].at > this.clock) continue;
      const timer = this.timers[i];
      this.timers.splice(i, 1);
      timer.fn();
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i];
      f.age += dt;
      const k = Math.min(1, f.age / f.life);
      f.update(k, dt, f.obj);
      if (k >= 1) {
        this.remove(f);
        this.list.splice(i, 1);
      }
    }
  }

  billboard(obj) {
    obj.quaternion.copy(this.camera.quaternion);
  }

  // ---- primitives ----------------------------------------------------------

  ring(pos, color, radius, life = 0.55, y = 0.08) {
    const m = new THREE.Mesh(GEO.ring, ownGlow(color));
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, y, pos.z);
    this.spawn(m, life, (k) => {
      m.scale.setScalar(0.15 + easeOut(k) * radius);
      m.material.opacity = 1 - k * k;
    });
  }

  flash(pos, color, radius, life = 0.22) {
    const m = new THREE.Mesh(GEO.sphere, ownGlow(color));
    m.position.copy(pos);
    this.spawn(m, life, (k) => {
      const s = k < 0.3 ? easeOut(k / 0.3) : 1 - (k - 0.3) / 0.7;
      m.scale.setScalar(Math.max(0.001, radius * s));
      m.material.opacity = 1 - k * 0.4;
    });
  }

  puffs(pos, color, n, spread = 1.4, size = 0.25, life = 0.7) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(GEO.sphere, toon(color));
      const a = rnd(0, Math.PI * 2);
      const sp = rnd(0.5, 1) * spread;
      const vel = v3(Math.cos(a) * sp, rnd(0.4, 1.2), Math.sin(a) * sp);
      const s = size * rnd(0.7, 1.25);
      m.position.copy(pos).add(v3(rnd(-0.1, 0.1), rnd(0, 0.2), rnd(-0.1, 0.1)));
      this.spawn(m, life * rnd(0.8, 1.2), (k, dt) => {
        m.position.addScaledVector(vel, dt * (1 - k));
        m.scale.setScalar(Math.max(0.001, s * popShrink(k, 0.25)));
      });
    }
  }

  stars(pos, color, n, speed = 2.8, size = 0.22, life = 0.6) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(STAR, glow(color));
      const core = new THREE.Mesh(STAR, glow(0xffffff));
      core.scale.setScalar(0.5);
      core.position.z = 0.06;
      m.add(core);
      const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3);
      const vel = v3(Math.cos(a), rnd(0.4, 1.1), Math.sin(a)).normalize().multiplyScalar(speed * rnd(0.7, 1.1));
      const spin = rnd(-9, 9);
      const s = size * rnd(0.7, 1.2);
      m.position.copy(pos);
      this.spawn(m, life * rnd(0.85, 1.15), (k, dt) => {
        m.position.addScaledVector(vel, dt * (1 - k));
        this.billboard(m);
        m.rotateZ(spin * k);
        m.scale.setScalar(Math.max(0.001, s * popShrink(k, 0.2)));
      });
    }
  }

  // A jagged bolt from `from` (or from the sky above `to`) down to `to`.
  lightning(to, color, { from = null, height = 6, width = 0.09, life = 0.4, jitter = 0.3 } = {}) {
    const g = new THREE.Group();
    const top = from ? from.clone() : to.clone().add(v3(rnd(-0.8, 0.8), height, rnd(-0.8, 0.8)));
    const steps = from ? 5 : 8;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const p = top.clone().lerp(to, i / steps);
      if (i > 0 && i < steps) p.add(v3(rnd(-jitter, jitter), rnd(-jitter, jitter) * 0.5, rnd(-jitter, jitter)));
      pts.push(p);
    }
    const outer = glow(color);
    const inner = glow(0xffffff);
    for (let i = 0; i < steps; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const dir = b.clone().sub(a).normalize();
      for (const [material, r] of [[outer, width], [inner, width * 0.42]]) {
        const m = new THREE.Mesh(GEO.unitCyl, material);
        m.position.copy(mid);
        m.quaternion.setFromUnitVectors(UP, dir);
        m.scale.set(r, len + r, r);
        m.userData.r = r;
        g.add(m);
      }
    }
    this.spawn(g, life, (k) => {
      g.visible = k < 0.2 || Math.floor(k * 22) % 3 !== 0;
      const s = k > 0.55 ? 1 - (k - 0.55) / 0.45 : 1;
      for (const c of g.children) c.scale.x = c.scale.z = Math.max(0.001, c.userData.r * s);
    });
  }

  debris(pos, color, n, power = 1) {
    for (let i = 0; i < n; i++) {
      const m = withOutline(GEO.dodec, toon(color), 0.14);
      const a = rnd(0, Math.PI * 2);
      const sp = rnd(0.9, 2) * power;
      const vel = v3(Math.cos(a) * sp, rnd(2.5, 4.5) * power, Math.sin(a) * sp);
      const s = rnd(0.07, 0.15) * power;
      const spin = v3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8));
      m.position.set(pos.x, 0.15, pos.z);
      this.spawn(m, rnd(0.8, 1.1), (k, dt) => {
        vel.y -= 12 * dt;
        m.position.addScaledVector(vel, dt);
        if (m.position.y < 0.1) {
          m.position.y = 0.1;
          vel.set(vel.x * 0.4, Math.abs(vel.y) * 0.3, vel.z * 0.4);
        }
        m.rotation.x += spin.x * dt;
        m.rotation.y += spin.y * dt;
        m.scale.setScalar(Math.max(0.001, s * (k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25)));
      });
    }
  }

  soulFlames(pos, n = 5, color = 0x8a4fe0, size = 0.1) {
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(GEO.flame, glow(color));
      const inner = new THREE.Mesh(GEO.flame, glow(0xead9ff));
      inner.scale.setScalar(0.5);
      inner.position.set(0, -0.3, 0.15);
      g.add(outer, inner);
      const a0 = (i / n) * Math.PI * 2;
      const r0 = rnd(0.15, 0.45);
      const s = size * rnd(0.8, 1.3);
      this.spawn(g, rnd(0.9, 1.2), (k) => {
        const a = a0 + k * 5;
        g.position.set(pos.x + Math.cos(a) * r0 * (1 - k * 0.6), 0.2 + easeOut(k) * 1.7, pos.z + Math.sin(a) * r0 * (1 - k * 0.6));
        this.billboard(g);
        g.scale.setScalar(Math.max(0.001, s * popShrink(k, 0.2)));
      });
    }
  }

  glyph(pos, radius, life = 1.2, colors = [0xa77be0, 0xffd45c]) {
    const g = new THREE.Group();
    const outer = ownGlow(colors[0]);
    const inner = ownGlow(colors[1]);
    const a = new THREE.Mesh(GEO.ring, outer);
    a.scale.setScalar(radius);
    const b = new THREE.Mesh(GEO.ring, inner);
    b.scale.setScalar(radius * 0.72);
    g.add(a, b);
    const tick = new THREE.BoxGeometry(radius * 0.05, radius * 0.16, 0.01);
    for (let i = 0; i < 8; i++) {
      const t = new THREE.Mesh(tick, inner);
      const ang = (i / 8) * Math.PI * 2;
      t.position.set(Math.cos(ang) * radius * 0.86, Math.sin(ang) * radius * 0.86, 0);
      t.rotation.z = ang + Math.PI / 2;
      g.add(t);
    }
    g.rotation.x = -Math.PI / 2;
    g.position.set(pos.x, 0.1, pos.z);
    this.spawn(g, life, (k) => {
      g.scale.setScalar(Math.max(0.001, k < 0.2 ? easeBack(k / 0.2) : 1));
      g.rotation.z = k * 2.4;
      outer.opacity = inner.opacity = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
      if (k >= 1) tick.dispose();
    });
  }

  // Stars circling over a moving target. getPos returns the world point to circle, or null when gone.
  stunStars(getPos, life = 1.2, height = 1.1) {
    for (let i = 0; i < 3; i++) {
      const m = withOutline(STAR, basic(0xffd45c), 0.2);
      this.spawn(m, life, (k) => {
        const p = getPos();
        if (!p) {
          m.visible = false;
          return;
        }
        const a = this.clock * 6 + (i * Math.PI * 2) / 3;
        m.position.set(p.x + Math.cos(a) * 0.3, p.y + height, p.z + Math.sin(a) * 0.3);
        this.billboard(m);
        m.scale.setScalar(Math.max(0.001, 0.13 * popShrink(k, 0.15)));
      });
    }
  }

  // A glowing orb (or spear) that arcs from `from` to the point getTo() returns, then calls onHit.
  projectile(from, getTo, color, { size = 0.08, arc = 0.5, life = 0.22, spear = false, onHit = null } = {}) {
    const m = spear ? new THREE.Mesh(GEO.spear, glow(color)) : new THREE.Mesh(GEO.sphere, glow(color));
    const core = new THREE.Mesh(spear ? GEO.spear : GEO.sphere, glow(0xffffff));
    core.scale.setScalar(0.55);
    m.add(core);
    const end = new THREE.Vector3();
    const prev = new THREE.Vector3();
    let done = false;
    this.spawn(m, life, (k) => {
      end.copy(getTo());
      prev.copy(m.position);
      m.position.copy(from).lerp(end, easeOut(k));
      m.position.y += Math.sin(k * Math.PI) * arc;
      if (spear) {
        m.scale.set(size * 0.35, size * 6, size * 0.35);
        if (k > 0) m.quaternion.setFromUnitVectors(UP, m.position.clone().sub(prev).normalize());
      } else {
        m.scale.setScalar(size);
      }
      if (k >= 1 && !done) {
        done = true;
        if (onHit) onHit(end.clone());
      }
    });
  }

  // A curved slash mark facing the camera (reaper strikes, blade hits).
  slash(pos, color, size = 0.5, life = 0.3) {
    const m = new THREE.Mesh(GEO.slash, ownGlow(color));
    m.position.copy(pos);
    const tilt = rnd(-0.8, 0.8);
    this.spawn(m, life, (k) => {
      this.billboard(m);
      m.rotateZ(tilt + k * 1.5);
      m.scale.setScalar(Math.max(0.001, size * (0.6 + easeOut(k) * 0.6)));
      m.material.opacity = 1 - k;
    });
  }

  // Swirling puffs that rise in a spiral (sandstorm, trickery).
  swirl(pos, color, radius = 0.8, n = 10, life = 0.9) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(GEO.sphere, toon(color));
      const a0 = (i / n) * Math.PI * 2;
      const s = rnd(0.1, 0.18);
      this.spawn(m, life * rnd(0.85, 1.15), (k) => {
        const a = a0 + k * 7;
        const r = radius * (0.4 + k * 0.6);
        m.position.set(pos.x + Math.cos(a) * r, 0.15 + k * 0.9, pos.z + Math.sin(a) * r);
        m.scale.setScalar(Math.max(0.001, s * popShrink(k, 0.2)));
      });
    }
  }

  sparkles(pos, color, n = 6, life = 0.7) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(STAR, glow(color));
      const off = v3(rnd(-0.35, 0.35), rnd(0.2, 1.1), rnd(-0.35, 0.35));
      const s = rnd(0.08, 0.14);
      this.spawn(m, life * rnd(0.8, 1.2), (k) => {
        m.position.copy(pos).add(off);
        m.position.y += k * 0.4;
        this.billboard(m);
        m.scale.setScalar(Math.max(0.001, s * popShrink(k, 0.3)));
      });
    }
  }
}
