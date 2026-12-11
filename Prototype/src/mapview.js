// The 3D map, built from the run's layout (data/map.json or src/mapgen.js) in the look of the realm being fought:
// the island with its cliffs, the road and its curbs (made here), and the pieces of the map kit placed on it
// (altars, the rift, the gate, the bench and the decor; Art/BlenderScripts/map_build.py, assets/models/MapKit).
// The layout stays for the whole run; a new realm only recolours the land and swaps the kit pieces.
// The island follows map_build.py's old island (same coast, hills and cliffs), now made in code for any layout.
import * as THREE from 'three';
import { restyle } from './models.js';

const S = 1 / 40; // world units per map unit

// Per realm: land colours, the altar and gate pieces, and the decor. Decor is [piece, weight, scale].
// tall: around the playfield; low: inside it (never hides units or enemies); big: landmarks, as clusters.
export const REALM_LOOKS = {
  greek: {
    ground: [0xa4c96e, 0x8fb95e], cliff: 0xb8754a, road: 0xece2cb, curb: 0xc7b495,
    altar: 'AltarGreek', gate: 'GateGreek',
    tall: [['Olive0', 2, 0.7], ['Olive1', 2, 0.7], ['Cypress', 3, 0.7], ['Column', 1, 1], ['ColumnBroken', 1, 1], ['BushDark', 1, 0.8]],
    low: [['Bush', 2, 0.65], ['BushDark', 2, 0.6], ['ColumnBroken', 1, 0.8]],
    big: [[['Temple', 0, 0, 1], ['Cypress', 70, 40, 0.65]], [['Column', -30, 0, 1], ['ColumnBroken', 30, 18, 1], ['Olive0', 0, -40, 0.65]]],
  },
  norse: {
    ground: [0xe8eff3, 0xd5e0e7], cliff: 0x7d8a96, road: 0xaab3bb, curb: 0x7d8792,
    altar: 'AltarNorse', gate: 'GateNorse',
    tall: [['Pine0', 3, 0.8], ['Pine1', 3, 0.75], ['RockSnow0', 1, 0.7], ['RockSnow1', 1, 0.6], ['Runestone', 1, 0.85]],
    low: [['SnowMound', 3, 0.8], ['RockSnow1', 1, 0.45]],
    big: [[['Pine0', 0, 0, 0.95], ['Pine1', 36, 20, 0.75], ['RockSnow0', -32, 18, 0.7]], [['Runestone', -20, 0, 0.9], ['Runestone', 22, 8, 0.75], ['SnowMound', 0, 30, 0.9]]],
  },
  egyptian: {
    ground: [0xf0d28c, 0xe5c27b], cliff: 0xc99a5a, road: 0xdcc79c, curb: 0xb89c6a,
    altar: 'AltarEgyptian', gate: 'GateEgyptian',
    tall: [['Palm0', 3, 0.7], ['Palm1', 3, 0.65], ['Obelisk', 1, 0.9]],
    low: [['Pebble', 3, 1], ['Pebble', 1, 1.4]],
    big: [[['Pyramid', 0, 0, 1.1], ['Palm0', 60, 34, 0.6]], [['Oasis', 0, 0, 0.8], ['Palm1', 52, -20, 0.65], ['Palm0', -50, 22, 0.6]]],
  },
};

// The island, in Blender's plane (X east, Y north, world units); map_build.py's numbers.
const ISL_C = { x: 0, y: -1.05 };
const ISL_H = { x: 9.3, y: 11.95 };
const ISL_R = 2.2;
const BENCH = { rowY: 86, step: 72, centerX: 235 }; // as in render3d.js

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Signed distance to the coastline (negative on land): a rounded rectangle with a wavy edge.
function coast(X, Y) {
  const qx = Math.abs(X - ISL_C.x) - (ISL_H.x - ISL_R);
  const qy = Math.abs(Y - ISL_C.y) - (ISL_H.y - ISL_R);
  const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - ISL_R;
  const a = Math.atan2(Y - ISL_C.y, X - ISL_C.x);
  return d + 0.28 * Math.sin(3 * a + 0.5) + 0.18 * Math.sin(7 * a + 1.3) + 0.1 * Math.sin(13 * a + 2.1);
}

function coastGrad(X, Y) {
  const gx = (coast(X + 0.01, Y) - coast(X - 0.01, Y)) / 0.02;
  const gy = (coast(X, Y + 0.01) - coast(X, Y - 0.01)) / 0.02;
  return { gx, gy, g: Math.max(Math.hypot(gx, gy), 1e-6) };
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export class MapView {
  // toWorld(x, y, h): map point to world; center: the map centre (map units).
  constructor({ toWorld, center }) {
    this.toWorld = toWorld;
    this.center = center;
    this.root = new THREE.Group();
    this.kit = null; // the loaded MapKit scene
    this.templates = new Map();
    this.landMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0 });
    this.roadMaterial = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9, metalness: 0 });
    this.curbMaterial = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9, metalness: 0 });
    this.realm = null;
    this.realmGroups = new Map(); // realm -> { group, tops, obstacles }
    this.obstacles = []; // pets walk round these; kept as the same array, refilled per realm
  }

  // ---- layout -------------------------------------------------------------------------------------------------

  // Map units <-> Blender plane.
  plane(x, y) {
    return { X: (x - this.center.x) * S, Y: (this.center.y - y) * S };
  }

  height(X, Y) {
    const flatN = (this.center.y + 30) * S;
    const flatS = (this.center.y - this.map.height - 140) * S;
    const e = Math.max(Math.abs(X) - 7.25, Y - flatN, flatS - Y, 0);
    if (e <= 0) return 0;
    const hill = 0.35 + 0.3 * Math.sin(X * 1.3 + Y * 0.7) * Math.cos(Y * 0.9 - X * 0.4);
    const edge = Math.min(1, Math.max(0, -coast(X, Y) / 1.2));
    return Math.min(e, 1) * hill * edge;
  }

  heightAt(x, y) {
    const { X, Y } = this.plane(x, y);
    return this.height(X, Y);
  }

  // Builds the island, road and curbs for a layout. Kit pieces follow in setRealm.
  build(map) {
    this.clear();
    this.map = map;
    this.seed = Math.round(map.path.reduce((sum, [x, y]) => sum * 31 + x * 7 + y, 17)) >>> 0;
    this.base = new THREE.Group();
    this.root.add(this.base);
    this.buildLand();
    this.buildRoad();
    this.findDecorSpots();
    if (this.kit) this.addFixedPieces();
  }

  clear() {
    for (const { group } of this.realmGroups.values()) this.root.remove(group);
    this.realmGroups.clear();
    if (this.base) {
      this.base.traverse((obj) => obj.isMesh && !obj.userData.kit && obj.geometry.dispose());
      this.root.remove(this.base);
    }
    this.base = null;
    this.realm = null;
  }

  buildLand() {
    const rand = mulberry(this.seed ^ 0x51ab);
    const step = 0.5;
    const nx = Math.floor(20.4 / step);
    const ny = Math.floor(26.4 / step);
    const x0 = -10.2;
    const y0 = -13.9;
    const flatN = (this.center.y + 30) * S;
    const flatS = (this.center.y - this.map.height - 140) * S;
    const verts = []; // [X, Y, Z]
    const index = new Map(); // grid key -> vertex
    const vert = (i, j) => {
      const key = j * (nx + 1) + i;
      if (!index.has(key)) {
        index.set(key, verts.length);
        verts.push([x0 + i * step, y0 + j * step, 0]);
      }
      return index.get(key);
    };
    const tris = []; // [a, b, c, kind]: kind 0/1 ground, 2 cliff
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const cx = x0 + (i + 0.5) * step;
        const cy = y0 + (j + 0.5) * step;
        if (coast(cx, cy) >= 0) continue;
        const q = [vert(i, j), vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1)];
        // Counter-clockwise seen from above; alternate the diagonal for a low-poly look.
        if ((i + j) % 2) tris.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
        else tris.push([q[0], q[1], q[3]], [q[1], q[2], q[3]]);
      }
    }
    // Boundary edges (in one triangle only), kept in the triangle's direction: land on their left.
    const edgeCount = new Map();
    for (const t of tris) {
      for (let k = 0; k < 3; k++) {
        const a = t[k];
        const b = t[(k + 1) % 3];
        const key = a < b ? `${a},${b}` : `${b},${a}`;
        edgeCount.set(key, (edgeCount.get(key) || 0) + 1);
      }
    }
    let boundary = [];
    for (const t of tris) {
      for (let k = 0; k < 3; k++) {
        const a = t[k];
        const b = t[(k + 1) % 3];
        if (edgeCount.get(a < b ? `${a},${b}` : `${b},${a}`) === 1) boundary.push([a, b]);
      }
    }
    const onBoundary = new Set(boundary.flat());
    // Snap the coast onto the curve, jitter the rest off the grid, then raise the land round the play area.
    for (let v = 0; v < verts.length; v++) {
      let [X, Y] = verts[v];
      if (onBoundary.has(v)) {
        for (let k = 0; k < 3; k++) {
          const d = coast(X, Y);
          const { gx, gy, g } = coastGrad(X, Y);
          X -= (d * gx) / g / g;
          Y -= (d * gy) / g / g;
        }
      } else if (Math.abs(X) > 7.55 || Y > flatN + 0.3 || Y < flatS - 0.3) {
        X += (rand() * 2 - 1) * 0.12;
        Y += (rand() * 2 - 1) * 0.12;
      }
      verts[v] = [X, Y, this.height(X, Y)];
    }
    // A second ground shade on a few faces, fewer on the flat play area so units and the road stand out.
    for (const t of tris) {
      const flat = t.every((v) => verts[v][2] === 0);
      t.push(rand() < (flat ? 0.06 : 0.2) ? 1 : 0);
    }
    // Cliffs: two rings stepping down and out from the coast.
    for (const [drop, out] of [[0.6, 0.22], [1.25, 0.3]]) {
      const below = new Map();
      const lower = (v) => {
        if (!below.has(v)) {
          const [X, Y, Z] = verts[v];
          const { gx, gy, g } = coastGrad(X, Y);
          const o = out * (0.6 + rand() * 0.7);
          below.set(v, verts.length);
          verts.push([X + (gx / g) * o, Y + (gy / g) * o, Z - drop * (0.85 + rand() * 0.3)]);
        }
        return below.get(v);
      };
      const next = [];
      for (const [a, b] of boundary) {
        const a2 = lower(a);
        const b2 = lower(b);
        // Land is left of a->b, so the sea (where the cliff faces) is on its right.
        tris.push([b, a, a2, 2], [b, a2, b2, 2]);
        next.push([a2, b2]);
      }
      boundary = next;
    }
    this.landTris = tris;
    const positions = new Float32Array(tris.length * 9);
    tris.forEach((t, i) => {
      for (let k = 0; k < 3; k++) {
        const [X, Y, Z] = verts[t[k]];
        positions.set([X, Z, -Y], i * 9 + k * 3);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tris.length * 9), 3));
    geo.computeVertexNormals();
    const land = new THREE.Mesh(geo, this.landMaterial);
    land.name = 'Terrain';
    land.receiveShadow = true;
    this.land = land;
    this.base.add(land);
  }

  // Road rectangles (map units), as map_build.py drew them.
  roadRects() {
    const half = this.map.pathWidth / 2;
    const pts = this.map.path;
    return pts.slice(1).map(([bx, by], i) => {
      const [ax, ay] = pts[i];
      return [Math.min(ax, bx) - half, Math.min(ay, by) - half, Math.max(ax, bx) + half, Math.max(ay, by) + half];
    });
  }

  buildRoad() {
    const rand = mulberry(this.seed ^ 0x9e37);
    const rects = this.roadRects();
    const boxes = rects.map(([x0, y0, x1, y1]) => {
      const c = this.toWorld((x0 + x1) / 2, (y0 + y1) / 2, 0);
      return new THREE.BoxGeometry((x1 - x0) * S, 0.06, (y1 - y0) * S).translate(c.x, 0, c.z);
    });
    const road = new THREE.Mesh(mergeBoxes(boxes), this.roadMaterial);
    road.name = 'Road';
    road.receiveShadow = true;
    this.base.add(road);

    // Pebble curbs along both edges, skipping where another stretch of road runs on.
    const onRoad = (x, y, m) => rects.some((r) => r[0] - m <= x && x <= r[2] + m && r[1] - m <= y && y <= r[3] + m);
    const half = this.map.pathWidth / 2 + 3;
    const spots = [];
    const pts = this.map.path;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const L = Math.hypot(bx - ax, by - ay);
      const dx = (bx - ax) / L;
      const dy = (by - ay) / L;
      const n = Math.floor(L / 17);
      for (let k = 0; k <= n; k++) {
        for (const s of [1, -1]) {
          const x = ax + (dx * L * k) / n - dy * half * s;
          const y = ay + (dy * L * k) / n + dx * half * s;
          if (onRoad(x, y, -1) || !(y > -60 && y < this.map.height + 40)) continue;
          spots.push([x, y, 0.1 + rand() * 0.04, rand() * Math.PI * 2]);
        }
      }
    }
    const pebble = new THREE.IcosahedronGeometry(1, 0);
    const p = pebble.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.85 + rand() * 0.3), p.getY(i) * (0.85 + rand() * 0.3), p.getZ(i) * (0.85 + rand() * 0.3));
    pebble.computeVertexNormals();
    const curbs = new THREE.InstancedMesh(pebble, this.curbMaterial, spots.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    spots.forEach(([x, y, r, rot], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      m.compose(this.toWorld(x, y, 0.02), q, new THREE.Vector3(r * 1.2, r * 0.6, r));
      curbs.setMatrixAt(i, m);
    });
    curbs.name = 'Curbs';
    curbs.receiveShadow = true;
    this.base.add(curbs);
  }

  // Where decor may stand: on the island, clear of the road, altars, rift, gate and bench.
  // Spots inside the playfield take only low pieces. Big spots (landmarks) need more room.
  findDecorSpots() {
    const rand = mulberry(this.seed ^ 0x2545);
    const { width, height, pads, padRadius, path, pathWidth } = this.map;
    const segs = path.slice(1).map((b, i) => [path[i], b]);
    const roadGap = (x, y) => Math.min(...segs.map(([a, b]) => segDist(x, y, a[0], a[1], b[0], b[1]))) - pathWidth / 2;
    const padGap = (x, y) => Math.min(...pads.map(([px, py]) => Math.hypot(px - x, py - y))) - padRadius;
    const start = path[0];
    const end = path[path.length - 1];
    const benchY = height + BENCH.rowY;
    const keepOut = (x, y, room) =>
      roadGap(x, y) < room ||
      padGap(x, y) < room + 4 ||
      Math.hypot(x - start[0], y - Math.max(start[1], -10)) < 50 + room ||
      Math.hypot(x - end[0], y - Math.min(end[1], height + 10)) < 55 + room ||
      (y > benchY - 60 - room && y < benchY + 60 + room && Math.abs(x - BENCH.centerX) < 260 + room);
    const inside = (x, y) => x > 10 && x < width - 10 && y > 10 && y < height - 10;
    const candidates = [];
    for (let y = -100; y <= 870; y += 12) {
      for (let x = -110; x <= 650; x += 12) {
        const { X, Y } = this.plane(x, y);
        if (coast(X, Y) > -0.7) continue;
        candidates.push([x + (rand() - 0.5) * 10, y + (rand() - 0.5) * 10, rand()]);
      }
    }
    candidates.sort((a, b) => a[2] - b[2]);
    const spots = [];
    const far = (x, y, d) => spots.every((s) => Math.hypot(s.x - x, s.y - y) >= d + s.room);
    // Landmarks first, outside the playfield where there is room.
    for (const [x, y] of candidates) {
      if (spots.length >= 2) break;
      if (inside(x, y) || keepOut(x, y, 70) || !far(x, y, 200)) continue;
      spots.push({ x, y, kind: 'big', room: 70 });
    }
    let low = 0;
    for (const [x, y] of candidates) {
      const isLow = inside(x, y);
      if (isLow && low >= 8) continue;
      if (keepOut(x, y, isLow ? 34 : 36) || !far(x, y, isLow ? 60 : 44)) continue; // tall crowns spread wide
      spots.push({ x, y, kind: isLow ? 'low' : 'tall', room: 0 });
      if (isLow) low++;
      if (spots.length >= 48) break;
    }
    this.spots = spots;
  }

  // ---- kit pieces -------------------------------------------------------------------------------------------------

  setKit(scene) {
    this.kit = scene;
    this.templates.clear();
    if (this.base) this.addFixedPieces();
    const realm = this.realm;
    this.realm = null;
    for (const { group } of this.realmGroups.values()) this.root.remove(group);
    this.realmGroups.clear();
    if (realm) this.setRealm(realm);
  }

  piece(name) {
    if (!this.templates.has(name)) {
      const node = this.kit.getObjectByName(`Kit_${name}`);
      if (!node) throw new Error(`Map kit has no piece ${name}`);
      const copy = node.clone(true);
      copy.position.set(0, 0, 0);
      restyle(copy, { flat: true });
      copy.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.userData.kit = true;
        obj.castShadow = true;
        obj.receiveShadow = true;
      });
      this.templates.set(name, copy);
    }
    return this.templates.get(name).clone(true);
  }

  pieceRadius(name) {
    return this.kit.getObjectByName(`Kit_${name}`)?.userData.r || 0;
  }

  // The rift where enemies come from and the bench: the same in every realm.
  addFixedPieces() {
    const start = this.map.path[0];
    const rift = this.piece('Rift');
    rift.position.copy(this.toWorld(start[0], Math.max(start[1], -10), 0));
    this.base.add(rift);
    this.base.add(this.piece('Bench')); // built where it stands
  }

  // Shows the realm's look. Returns the altar tops (one per pad, for greying out) and fills this.obstacles.
  setRealm(realm) {
    const look = REALM_LOOKS[realm] || REALM_LOOKS.greek;
    this.recolor(look);
    if (!this.kit) {
      this.realm = realm;
      return { tops: [] };
    }
    if (this.realm !== realm) {
      for (const [id, entry] of this.realmGroups) entry.group.visible = id === realm;
      if (!this.realmGroups.has(realm)) this.realmGroups.set(realm, this.buildRealm(realm, look));
      this.realmGroups.get(realm).group.visible = true;
      this.realm = realm;
    }
    const entry = this.realmGroups.get(realm);
    this.obstacles.length = 0;
    this.obstacles.push(...entry.obstacles);
    return { tops: entry.tops };
  }

  recolor(look) {
    const colors = this.land.geometry.attributes.color;
    const shades = [new THREE.Color(look.ground[0]), new THREE.Color(look.ground[1]), new THREE.Color(look.cliff)];
    this.landTris.forEach((t, i) => {
      const c = shades[t[3]];
      for (let k = 0; k < 3; k++) colors.setXYZ(i * 3 + k, c.r, c.g, c.b);
    });
    colors.needsUpdate = true;
    this.roadMaterial.color.setHex(look.road);
    this.curbMaterial.color.setHex(look.curb);
  }

  buildRealm(realm, look) {
    const group = new THREE.Group();
    group.name = `Realm_${realm}`;
    this.root.add(group);
    const rand = mulberry(this.seed ^ (realm.length * 7919 + realm.charCodeAt(0)));
    const obstacles = [];
    const place = (name, x, y, scale) => {
      const obj = this.piece(name);
      obj.position.copy(this.toWorld(x, y, this.heightAt(x, y)));
      obj.rotation.y = rand() * Math.PI * 2;
      obj.scale.setScalar(scale);
      group.add(obj);
      const r = this.pieceRadius(name) * scale;
      if (r) obstacles.push({ x, y, r });
      return obj;
    };
    const pick = (list) => {
      let roll = rand() * list.reduce((sum, [, w]) => sum + w, 0);
      for (const entry of list) {
        roll -= entry[1];
        if (roll <= 0) return entry;
      }
      return list[0];
    };

    // Altars: one per pad, the top kept apart for greying out.
    const tops = this.map.pads.map(([x, y]) => {
      const altar = this.piece(look.altar);
      altar.position.copy(this.toWorld(x, y, 0));
      group.add(altar);
      let top = null;
      altar.traverse((obj) => {
        if (obj.isMesh && obj.name.endsWith('_Top')) top = obj;
      });
      if (top) top.material = top.material.clone(); // each altar greys out on its own
      return top;
    });
    const end = this.map.path[this.map.path.length - 1];
    const gate = this.piece(look.gate);
    gate.position.copy(this.toWorld(end[0], Math.min(end[1], this.map.height + 10), 0));
    group.add(gate);

    let landmark = 0;
    for (const spot of this.spots) {
      if (spot.kind === 'big') {
        const cluster = look.big[landmark++ % look.big.length];
        for (const [name, dx, dy, scale] of cluster) place(name, spot.x + dx, spot.y + dy, scale);
        continue;
      }
      const [name, , scale] = pick(spot.kind === 'low' ? look.low : look.tall);
      place(name, spot.x, spot.y, scale * (0.85 + rand() * 0.3));
    }
    return { group, tops, obstacles };
  }
}

function mergeBoxes(geos) {
  const positions = [];
  const normals = [];
  for (const g of geos) {
    const ng = g.toNonIndexed();
    positions.push(...ng.attributes.position.array);
    normals.push(...ng.attributes.normal.array);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}
