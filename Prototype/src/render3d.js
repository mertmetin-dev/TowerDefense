// Three.js view of the game: an island map, units on altars, skeleton enemies and toon effects.
// Reads game state and listens to game events; never changes the rules.
import * as THREE from 'three';
import { Assets, Animator, add, toon, basic } from './models.js';
import { Effects } from './fx.js';
import { GOD_BUILDERS } from './gods.js';

// Item gems (see buildItemGems).
const ITEM_GEM = new THREE.OctahedronGeometry(0.11);
const ITEM_GEM_TOP = new THREE.ConeGeometry(0.12, 0.13, 4).translate(0, 0.065, 0);
const ITEM_GEM_BOTTOM = new THREE.ConeGeometry(0.12, 0.13, 4).rotateX(Math.PI).translate(0, -0.065, 0);
const ITEM_GEM_BAND = new THREE.CylinderGeometry(0.125, 0.125, 0.03, 4);

const S = 1 / 40; // world units per map unit
const ISLAND_MARGIN = 80; // map units of land around the playfield
const BANDS = [
  // Map-y ranges of the three lands, top to bottom (enemies walk Norse -> Greek -> Egyptian).
  { name: 'norse', until: 180, ground: 0xd5dde2, path: [0xa9b1b8, 0x98a1a9], altar: 0x7d8792 },
  { name: 'greek', until: 420, ground: 0xe6ab72, path: [0xf0dcc0, 0xe2c9a6], altar: 0xf2ebdd },
  { name: 'egyptian', until: Infinity, ground: 0xedcc82, path: [0xd9c69b, 0xc8b388], altar: 0xd9a94a },
];

// KayKit bodies and weapons per unit. Tier 3 gods are hand-built (gods.js).
const UNIT_LOOKS = {
  odysseus: { body: 'Ranger', left: 'bow', attack: 'Ranged_Bow_Release' },
  orpheus: { body: 'Mage', right: 'staff', attack: 'Ranged_Magic_Shoot' },
  herakles: { body: 'Barbarian', right: 'axe_2handed', attack: 'Melee_2H_Attack_Chop' },
  beowulf: { body: 'Barbarian', right: 'sword_2handed', attack: 'Melee_2H_Attack_Chop' },
  valkyrie: { body: 'Knight', right: 'sword_1handed', left: 'shield_badge', attack: 'Melee_1H_Attack_Chop' },
  loki: { body: 'Rogue_Hooded', right: 'dagger', attack: 'Melee_1H_Attack_Stab', tintMatch: /Cape|Body|Head/ },
  medjay: { body: 'Rogue', right: 'sword_1handed', attack: 'Throw' },
  isis: { body: 'Mage', right: 'wand', attack: 'Ranged_Magic_Shoot' },
  set: { body: 'Rogue_Hooded', right: 'axe_1handed', attack: 'Melee_1H_Attack_Chop', tintMatch: /Cape|Body|Head/ },
  // New units use a body no other unit of their pantheon has, so they read apart at a glance.
  achilles: { body: 'Knight', right: 'sword_2handed', attack: 'Melee_2H_Attack_Chop' },
  freyja: { body: 'Mage', right: 'wand', attack: 'Ranged_Magic_Shoot' },
  sekhmet: { body: 'Barbarian', right: 'axe_1handed', left: 'axe_1handed', attack: 'Melee_1H_Attack_Chop' },
  artemis: { body: 'Rogue_Hooded', left: 'bow', attack: 'Ranged_Bow_Release', tintMatch: /Cape|Body|Head/ },
  odin: { body: 'Ranger', right: 'staff', attack: 'Ranged_Magic_Shoot' },
  ra: { body: 'Knight', right: 'staff', left: 'shield_badge', attack: 'Ranged_Magic_Shoot' },
};
const ENEMY_LOOKS = {
  normal: { bodies: ['Skeleton_Minion', 'Skeleton_Mage'], walk: 'Skeletons_Walking', scale: 0.62, pace: 1.1 },
  fast: { bodies: ['Skeleton_Rogue'], walk: 'Running_A', scale: 0.58, pace: 2.4 },
  armored: { bodies: ['Skeleton_Warrior'], walk: 'Skeletons_Walking', scale: 0.72, pace: 1.1, tint: 0xb87333 },
  swarm: { bodies: ['Skeleton_Minion'], walk: 'Running_A', scale: 0.44, pace: 1.8, tint: 0x9bd16b, outline: 0 },
  boss: { bodies: ['Skeleton_Warrior'], walk: 'Skeletons_Walking', scale: 1.15, pace: 1.1, tint: 0xff5c8a },
};
const MODEL_NAMES = [
  'Ranger', 'Mage', 'Barbarian', 'Knight', 'Rogue', 'Rogue_Hooded',
  'Skeleton_Minion', 'Skeleton_Mage', 'Skeleton_Rogue', 'Skeleton_Warrior',
  'staff', 'axe_2handed', 'sword_2handed', 'sword_1handed', 'shield_badge', 'dagger', 'wand', 'axe_1handed',
  'pillar-obelisk', 'broken-stone-column-c91287', 'glowing-rune-stone-5a5558',
];
const HERO_SCALE = 0.85;
const GOD_SCALE = 0.6;
const ALTAR_TOP = 0.36;
const BENCH_TOP = 0.2;
const BENCH_ROW_Y = 86; // map units below the map's bottom edge
const BENCH_STEP = 72;
const BENCH_CENTER_X = 235; // left of the exit gate
const ISLAND_SOUTH = 150; // land below the map, for the bench deck

const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
const bx = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s);
const hex = (css) => new THREE.Color(css).getHex();

export class Renderer3D {
  // options.insets() -> { left, right, top, bottom } in CSS pixels covered by UI panels;
  // the camera frames the playfield inside what is left.
  constructor(game, canvas, options = {}) {
    this.game = game;
    this.canvas = canvas;
    this.insets = options.insets || (() => ({ left: 0, right: 0, top: 0, bottom: 0 }));
    this.yawOf = options.yaw || (() => 0); // camera heading around the map; 0 = from the south
    this.yaw = 0;
    this.portraits = {}; // unit id -> image URL, made from the 3D models
    this.onPortraits = null;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 540 / 680, 0.1, 200);
    this.fx = new Effects(this.scene, this.camera);
    this.assets = new Assets();
    this.raycaster = new THREE.Raycaster();
    this.pickPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
    this.unitViews = new Map(); // unit uid -> view (board and bench)
    this.enemyViews = new Map(); // enemy uid -> view
    this.killed = new Set();
    this.lastPhase = game.phase;
    this.clock = 0;
    this.center = { x: game.map.width / 2, y: game.map.height / 2 };

    this.scene.add(new THREE.AmbientLight(0xffffff, 1.55));
    const sun = new THREE.DirectionalLight(0xfff2dd, 2.0);
    sun.position.set(6, 12, 8);
    this.scene.add(sun);

    this.buildWorld();
    this.buildOverlays();
    game.on((type, payload) => this.onGameEvent(type, payload));
    new ResizeObserver(() => this.resize()).observe(canvas);
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.loadAssets();
  }

  // ---- coordinates ------------------------------------------------------------

  toWorld(x, y, h = 0) {
    return new THREE.Vector3((x - this.center.x) * S, h, (y - this.center.y) * S);
  }

  bandAt(y) {
    return BANDS.find((band) => y < band.until);
  }

  // Map point under a pointer event, for the UI's tap handling.
  mapPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.pickPlane, hit)) return { x: -999, y: -999 };
    return { x: hit.x / S + this.center.x, y: hit.z / S + this.center.y };
  }

  benchPoint(index) {
    const count = this.game.bench.length;
    return { x: BENCH_CENTER_X + (index - (count - 1) / 2) * BENCH_STEP, y: this.game.map.height + BENCH_ROW_Y };
  }

  // Board or bench slot under the pointer, or null.
  slotAt(event) {
    const point = this.mapPoint(event);
    let best = null;
    let bestDistance = Infinity;
    const consider = (zone, index, x, y, reach) => {
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance <= reach && distance < bestDistance) {
        best = { zone, index };
        bestDistance = distance;
      }
    };
    this.game.map.pads.forEach(([x, y], index) => consider('board', index, x, y, this.game.map.padRadius + 14));
    this.game.bench.forEach((_, index) => {
      const p = this.benchPoint(index);
      consider('bench', index, p.x, p.y, BENCH_STEP / 2);
    });
    return best;
  }

  slotWorld(loc) {
    if (loc.zone === 'board') return this.pads[loc.index].group.position.clone().setY(ALTAR_TOP);
    const p = this.benchPoint(loc.index);
    return this.toWorld(p.x, p.y, BENCH_TOP);
  }

  // Fits the camera to the free area between the panels, then widens the view to the whole canvas
  // with a view offset, so the sea fills the screen behind the panels.
  resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    const inset = this.insets();
    this.yaw = this.yawOf();
    const freeW = Math.max(120, w - inset.left - inset.right);
    const freeH = Math.max(120, h - inset.top - inset.bottom);
    this.camera.clearViewOffset();
    this.camera.aspect = freeW / freeH;
    this.camera.updateProjectionMatrix();
    this.fitCamera();
    this.camera.setViewOffset(freeW, freeH, -inset.left, -inset.top, w, h);
  }

  // Tilted view from the south (or turned by this.yaw). Tries a few aim points and keeps the closest camera that still
  // frames the whole playfield (with unit heads on the top row).
  fitCamera() {
    const { width, height } = this.game.map;
    const pitch = THREE.MathUtils.degToRad(this.pitch || 47);
    const corners = [];
    const south = height + BENCH_ROW_Y + 85; // bench labels included
    for (const [x, y] of [[0, 0], [width, 0], [0, south], [width, south]]) {
      corners.push(this.toWorld(x, y, 0), this.toWorld(x, y, 1.5));
    }
    const center = this.toWorld(width / 2, height / 2, 0);
    const back = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); // from the target toward the camera
    const place = (dz, dist) => {
      const target = center.clone().addScaledVector(back, dz);
      this.camera.position.set(target.x + back.x * Math.cos(pitch) * dist, Math.sin(pitch) * dist, target.z + back.z * Math.cos(pitch) * dist);
      this.camera.lookAt(target);
      this.camera.updateMatrixWorld();
    };
    const fits = () => corners.every((c) => {
      const p = c.clone().project(this.camera);
      return Math.abs(p.x) <= 0.99 && Math.abs(p.y) <= 0.99;
    });
    let best = null;
    for (let dz = -3; dz <= 3; dz += 0.25) {
      for (let dist = 8; dist < 60; dist += 0.2) {
        place(dz, dist);
        if (!fits()) continue;
        if (!best || dist < best.dist) best = { dz, dist };
        break;
      }
    }
    if (best) place(best.dz, best.dist);
  }

  // ---- world ------------------------------------------------------------------

  buildWorld() {
    const { width, height } = this.game.map;
    const world = new THREE.Group();
    this.world = world;
    this.scene.add(world);

    const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), basic(0x5fb6dc));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -1.35;
    this.scene.add(sea);

    const x0 = -ISLAND_MARGIN;
    const x1 = width + ISLAND_MARGIN;
    const y0 = -ISLAND_MARGIN;
    const y1 = height + ISLAND_SOUTH;
    const mid = this.toWorld((x0 + x1) / 2, (y0 + y1) / 2);
    add(world, bx((x1 - x0) * S, 1.2, (y1 - y0) * S), 0x7a5c44, { p: [mid.x, -0.66, mid.z], ol: 0.004 });
    let top = y0;
    for (const band of BANDS) {
      const bottom = Math.min(band.until, y1);
      const c = this.toWorld((x0 + x1) / 2, (top + bottom) / 2);
      add(world, bx((x1 - x0) * S, 0.1, (bottom - top) * S), band.ground, { p: [c.x, -0.05, c.z], ol: 0 });
      top = bottom;
    }

    this.buildPath();
    this.buildPads();
    this.buildBench();
    this.buildDecor();
  }

  buildPath() {
    const path = this.game.path;
    const tile = cyl(0.44, 0.48, 0.08, 12);
    const step = 16;
    for (let d = 0, i = 0; d <= path.length; d += step, i++) {
      const p = path.pointAt(d);
      const band = this.bandAt(p.y);
      const w = this.toWorld(p.x, p.y, 0.02);
      add(this.world, tile, band.path[i % 2], { p: [w.x, w.y, w.z], ol: 0 });
    }
    // Spawn rift where enemies come from, a gate where they leave.
    const start = path.points[0];
    const rift = new THREE.Group();
    rift.position.copy(this.toWorld(start.x, Math.max(start.y, -10), 0));
    this.world.add(rift);
    add(rift, new THREE.TorusGeometry(0.62, 0.12, 8, 28), 0x3d3550, { p: [0, 0.75, 0], ol: 0.08 });
    const riftCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 28),
      new THREE.MeshBasicMaterial({ color: 0x8a4fe0, transparent: true, opacity: 0.75 }),
    );
    riftCore.position.y = 0.75;
    rift.add(riftCore);
    this.riftCore = riftCore;

    const end = path.points[path.points.length - 1];
    const gate = new THREE.Group();
    gate.position.copy(this.toWorld(end.x, Math.min(end.y, this.game.map.height + 10), 0));
    this.world.add(gate);
    [-1, 1].forEach((s) => add(gate, cyl(0.22, 0.34, 1.5, 4), 0xe7b95a, { p: [s * 0.72, 0.75, 0], r: [0, Math.PI / 4, 0], ol: 0.05 }));
    add(gate, bx(1.9, 0.26, 0.5), 0xd9a94a, { p: [0, 1.55, 0], ol: 0.05 });
    add(gate, bx(1.2, 0.08, 0.52), 0x2f57b0, { p: [0, 1.52, 0], ol: 0 });
    this.gatePos = gate.position.clone().setY(0.6);
  }

  buildPads() {
    const base = cyl(0.62, 0.7, 0.22, 20);
    const topGeo = cyl(0.52, 0.58, 0.14, 20);
    const ringGeo = new THREE.RingGeometry(0.6, 0.72, 32);
    this.pads = this.game.map.pads.map(([x, y]) => {
      const g = new THREE.Group();
      g.position.copy(this.toWorld(x, y));
      this.world.add(g);
      const band = this.bandAt(y);
      add(g, base, band.altar, { p: [0, 0.11, 0], ol: 0.03 });
      const topMesh = add(g, topGeo, band.altar, { p: [0, 0.29, 0], ol: 0.03 });
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.9, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = ALTAR_TOP + 0.01;
      ring.visible = false;
      g.add(ring);
      return { group: g, top: topMesh, ring, baseColor: band.altar };
    });
  }

  // Wooden deck in front of the map where bought units wait, like an auto chess bench.
  buildBench() {
    const count = this.game.bench.length;
    const first = this.benchPoint(0);
    const last = this.benchPoint(count - 1);
    const mid = this.toWorld((first.x + last.x) / 2, first.y);
    const length = (last.x - first.x + BENCH_STEP) * S + 0.3;
    add(this.world, bx(length, 0.14, 1.75), 0x8a5a3a, { p: [mid.x, 0.07, mid.z], ol: 0.02 });
    add(this.world, bx(length + 0.1, 0.06, 0.12), 0x5e3c26, { p: [mid.x, 0.16, mid.z - 0.86], ol: 0 });
    add(this.world, bx(length + 0.1, 0.06, 0.12), 0x5e3c26, { p: [mid.x, 0.16, mid.z + 0.86], ol: 0 });
    const label = this.textSprite('BENCH', '#ffe7b8', 0.3);
    label.position.set(mid.x - length / 2 - 0.55, 0.45, mid.z);
    this.world.add(label);
    const slotGeo = cyl(0.62, 0.66, 0.06, 24);
    const ringGeo = new THREE.RingGeometry(0.64, 0.76, 32);
    this.benchSlots = this.game.bench.map((_, index) => {
      const p = this.benchPoint(index);
      const g = new THREE.Group();
      g.position.copy(this.toWorld(p.x, p.y));
      this.world.add(g);
      add(g, slotGeo, 0x6b4a2e, { p: [0, 0.17, 0], ol: 0 });
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.9, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = BENCH_TOP + 0.01;
      ring.visible = false;
      g.add(ring);
      return { group: g, ring };
    });
  }

  buildDecor() {
    const at = (x, y) => this.toWorld(x, y);
    const group = (x, y, s = 1) => {
      const g = new THREE.Group();
      g.position.copy(at(x, y));
      g.scale.setScalar(s);
      this.world.add(g);
      return g;
    };
    const pine = (x, y, s) => {
      const g = group(x, y, s);
      add(g, cyl(0.14, 0.18, 0.6, 8), 0x6b4a2e, { p: [0, 0.3, 0], ol: 0.1 });
      [[0.9, 1.1, 0.95], [0.72, 1.0, 1.55], [0.5, 0.85, 2.1]].forEach(([r, h, yy]) => {
        add(g, cone(r, h, 8), 0x2f6a55, { p: [0, yy, 0], ol: 0.07 });
        add(g, cone(r * 0.55, h * 0.45, 8), 0xf4f7f8, { p: [0, yy + h * 0.3, 0], ol: 0 });
      });
    };
    const rock = (x, y, s) => add(group(x, y, s), new THREE.DodecahedronGeometry(0.5), 0x8b96a0, { p: [0, 0.25, 0], ol: 0.06 });
    const column = (x, y, h, broken) => {
      const g = group(x, y, 0.8);
      add(g, bx(0.9, 0.2, 0.9), 0xf2ebdd, { p: [0, 0.1, 0], ol: 0.05 });
      add(g, cyl(0.3, 0.34, h, 12), 0xf2ebdd, { p: [0, 0.2 + h / 2, 0], ol: 0.06 });
      if (!broken) add(g, bx(0.9, 0.22, 0.9), 0xf2ebdd, { p: [0, 0.3 + h, 0], ol: 0.05 });
    };
    const olive = (x, y, s) => {
      const g = group(x, y, s);
      add(g, cyl(0.14, 0.22, 1.2, 8), 0x7a5a3c, { p: [0, 0.6, 0], r: [0, 0, 0.15], ol: 0.12 });
      [[0, 1.55, 0, 0.75], [0.55, 1.35, 0.2, 0.55], [-0.5, 1.4, -0.1, 0.55], [0.1, 1.95, -0.2, 0.5]]
        .forEach(([a, b, c, r]) => add(g, sph(r, 12, 10), 0x8fae5a, { p: [a, b, c], ol: 0.07 }));
    };
    const pyramid = (x, y, s) => {
      const g = group(x, y);
      g.rotation.y = Math.PI / 4;
      add(g, cone(s, s * 1.15, 4), 0xe7b95a, { p: [0, s * 0.575, 0], ol: 0.03 });
      add(g, cone(s * 0.18, s * 0.2, 4), 0xfff1b8, { p: [0, s * 1.08, 0], ol: 0 });
    };
    const palm = (x, y, s) => {
      const g = group(x, y, s);
      add(g, cyl(0.1, 0.16, 2.2, 8), 0x9a6f43, { p: [0.15, 1.1, 0], r: [0, 0, -0.14], ol: 0.12 });
      for (let i = 0; i < 6; i++) {
        add(g, bx(1.3, 0.06, 0.32), 0x4f9a4a, { p: [0.3 + Math.cos(i * 1.05) * 0.55, 2.15, Math.sin(i * 1.05) * 0.55], r: [0, -i * 1.05, -0.35], ol: 0.12 });
      }
    };

    // Norse: snowy pines and rocks.
    pine(-30, 40, 0.75); pine(-45, 150, 0.85); pine(585, 30, 0.8); pine(595, 130, 0.7); pine(28, 92, 0.55);
    rock(250, 14, 0.6); rock(520, 70, 0.8); rock(-60, 95, 0.7);
    // Greek: columns and olive trees.
    column(-35, 250, 2.2); column(-35, 335, 2.2); column(590, 380, 1.2, true); olive(590, 265, 0.7); olive(-50, 405, 0.6);
    // Egyptian: pyramids and palms.
    pyramid(-30, 625, 1.3); pyramid(595, 610, 0.9); palm(30, 520, 0.75); palm(590, 520, 0.7); palm(-60, 520, 0.6);

    // Library props, added once the models load.
    this.propSpots = [
      ['pillar-obelisk', 392, 702, 0.9, 0.2, 0xf3d79a],
      ['pillar-obelisk', 508, 702, 0.9, -0.2, 0xf3d79a],
      ['broken-stone-column-c91287', 525, 395, 0.55, 0.8, null],
      ['glowing-rune-stone-5a5558', 560, 195, 1.3, 0.5, null],
      ['glowing-rune-stone-5a5558', -10, 20, 1.2, -0.4, null],
    ];
  }

  addProps() {
    for (const [name, x, y, s, ry, tint] of this.propSpots) {
      const m = this.assets.instance(`prop:${name}:${tint}`, name, {
        outline: 0.02,
        tint: tint ? { color: tint, amount: 1 } : null,
      });
      m.position.copy(this.toWorld(x, y));
      m.scale.multiplyScalar(s);
      m.rotation.y = ry;
      this.world.add(m);
    }
  }

  // ---- overlays (selection, range, targeting) ---------------------------------

  buildOverlays() {
    const ring = (color, opacity) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.965, 1, 64),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.scene.add(m);
      return m;
    };
    this.rangeRing = ring(0xffffff, 0.55);
    this.selectRing = ring(0xffffff, 0.95);
    this.targetRing = ring(0xffd76a, 0.95);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.16, depthWrite: false }),
    );
    disc.rotation.x = -Math.PI / 2;
    disc.visible = false;
    this.scene.add(disc);
    this.targetDisc = disc;
  }

  updateOverlays(view) {
    const game = this.game;
    const prep = game.phase === 'prep';
    const drag = view.drag;
    // Drop targets light up while dragging (or after tapping a bench unit, the tap-tap fallback).
    const source = drag ? drag.from : prep && view.selected && view.selected.zone === 'bench' ? view.selected : null;
    const fromBench = source && source.zone === 'bench';
    const canAdd = game.boardCount < game.maxUnits;
    const pulse = 0.45 + Math.sin(this.clock * 5) * 0.2;
    const isOver = (zone, index) => drag && drag.over && drag.over.zone === zone && drag.over.index === index;
    this.pads.forEach((pad, index) => {
      const occupied = Boolean(game.board[index]);
      const valid = occupied || canAdd || !fromBench;
      pad.ring.visible = Boolean(source && valid && !(source.zone === 'board' && source.index === index));
      pad.ring.material.opacity = isOver('board', index) ? 1 : pulse;
      const locked = !occupied && !canAdd && prep;
      pad.top.material = toon(locked ? 0x8a8494 : pad.baseColor);
    });
    this.benchSlots.forEach((slot, index) => {
      slot.ring.visible = Boolean(drag && !(drag.from.zone === 'bench' && drag.from.index === index));
      slot.ring.material.opacity = isOver('bench', index) ? 1 : pulse;
    });

    // Range preview: the selected unit on its altar, or the dragged unit over the altar it would land on.
    let unit = null;
    let at = null;
    if (drag) {
      unit = game.getAt(drag.from);
      if (drag.over && drag.over.zone === 'board') at = drag.over.index;
    } else if (view.selected) {
      unit = game.getAt(view.selected);
      if (view.selected.zone === 'board') at = view.selected.index;
    }
    this.rangeRing.visible = Boolean(unit && at !== null);
    if (this.rangeRing.visible) {
      const pos = game.padPos(at);
      this.rangeRing.position.copy(this.toWorld(pos.x, pos.y, 0.06));
      this.rangeRing.scale.setScalar(game.unitStats(unit).range * S);
    }
    this.selectRing.visible = Boolean(!drag && unit);
    if (this.selectRing.visible) {
      this.selectRing.position.copy(this.slotWorld(view.selected)).setY((view.selected.zone === 'board' ? ALTAR_TOP : BENCH_TOP) + 0.02);
      this.selectRing.scale.setScalar(0.7);
    }

    const targeting = view.targeting && view.pointer && game.power;
    this.targetRing.visible = this.targetDisc.visible = Boolean(targeting);
    if (targeting) {
      const w = this.toWorld(view.pointer.x, view.pointer.y, 0.07);
      const r = game.power.radius * S;
      this.targetRing.position.copy(w);
      this.targetRing.scale.setScalar(r);
      this.targetDisc.position.copy(w);
      this.targetDisc.scale.setScalar(r);
    }
  }

  // ---- assets -----------------------------------------------------------------

  loadAssets() {
    const stage = this.canvas.parentElement;
    const note = document.createElement('div');
    note.className = 'loading-note';
    note.textContent = 'Loading models…';
    stage.appendChild(note);
    this.assets
      .load(MODEL_NAMES, (done, total) => {
        note.textContent = `Loading models… ${done}/${total}`;
      })
      .then(() => {
        note.remove();
        this.addProps();
        this.makePortraits();
        // Rebuild placeholders with the real models.
        for (const view of this.unitViews.values()) this.disposeUnitView(view);
        this.unitViews.clear();
        for (const view of this.enemyViews.values()) this.world.remove(view.root);
        this.enemyViews.clear();
      })
      .catch((error) => {
        console.warn('Model loading failed, keeping placeholders.', error);
        this.makePortraits();
        note.textContent = 'Models failed to load: showing simple shapes.';
        setTimeout(() => note.remove(), 4000);
      });
  }

  // ---- units ------------------------------------------------------------------

  makeUnitView(unit, loc) {
    const game = this.game;
    const def = game.unitDefs[unit.id];
    const pantheon = hex(game.traitDefs[def.pantheon].color);
    const domain = hex(game.traitDefs[def.domain].color);
    // root stays upright for labels and bars; spin turns toward targets.
    const root = new THREE.Group();
    root.position.copy(this.slotWorld(loc));
    this.world.add(root);
    const spin = new THREE.Group();
    root.add(spin);
    const starScale = 1 + 0.12 * (unit.star - 1);
    const view = { key: `${unit.uid}:${unit.star}`, unit, def, loc, root, spin, yaw: 0, anim: 0, animDur: 1 };
    Object.assign(view, this.buildUnitBody(def, starScale, spin));
    if (view.animator) view.animator.mixer.setTime(Math.random() * 2);

    // Domain-coloured ring on the altar (pantheon is the body colour), like the 2D token.
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.56, 32), basic(domain));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.012;
    root.add(ring);

    const haste = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.68, 32), basic(0x5cc98a));
    haste.rotation.x = -Math.PI / 2;
    haste.position.y = 0.015;
    haste.visible = false;
    root.add(haste);
    view.haste = haste;

    view.stars = this.textSprite('★'.repeat(unit.star), '#ffd76a', 0.5);
    view.stars.position.y = (view.kind === 'god' ? 1.65 : 1.55) * starScale;
    root.add(view.stars);
    view.label = this.textSprite(def.name, '#ffffff', 0.32);
    view.label.position.set(0, -0.05, 0.75);
    root.add(view.label);
    view.mana = this.makeBar(0x5aa9ff, 0.8);
    view.mana.group.position.set(0, -0.3, 0.75);
    root.add(view.mana.group);
    // Item gems float in a row beside the stars; rebuilt when the unit's items change.
    view.gems = new THREE.Group();
    view.gems.position.y = view.stars.position.y + 0.4;
    root.add(view.gems);
    view.itemsKey = null;

    // Pop in.
    view.spawn = 0.3;
    return view;
  }

  // The unit's figure under `parent`: a hand-built god, a KayKit hero, or a simple token before models load.
  buildUnitBody(def, starScale, parent) {
    const pantheon = hex(this.game.traitDefs[def.pantheon].color);
    const god = GOD_BUILDERS[def.id];
    const look = UNIT_LOOKS[def.id];
    if (god) {
      const holder = new THREE.Group();
      holder.scale.setScalar(GOD_SCALE * starScale);
      parent.add(holder);
      const parts = god(holder);
      return { kind: 'god', body: parts.body, weapon: parts.weapon, muzzleLocal: parts.muzzle, holder };
    }
    if (look && this.assets.ready) {
      const model = this.assets.instance(`unit:${def.id}`, look.body, {
        outline: 0.05,
        tint: { color: pantheon, amount: 0.8, match: look.tintMatch || /Cape|Body|Hat|Helmet|Quiver/ },
      });
      model.scale.multiplyScalar(HERO_SCALE * starScale);
      parent.add(model);
      this.attachWeapon(model, 'handslotr', look.right);
      this.attachWeapon(model, 'handslotl', look.left);
      const animator = new Animator(model, this.assets);
      animator.loop('Idle_A', 0);
      return { kind: 'hero', model, animator, look };
    }
    add(parent, cyl(0.32, 0.4, 0.9, 16), pantheon, { p: [0, 0.45, 0], ol: 0.06 });
    add(parent, sph(0.3, 16, 12), pantheon, { p: [0, 1.05, 0], ol: 0.06 });
    return { kind: 'token' };
  }

  // Head-and-shoulders pictures of every unit for the UI, rendered once from the same models.
  // Uses a small second renderer so the main canvas is never disturbed.
  makePortraits() {
    const size = 160;
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff, 1.7));
    const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
    sun.position.set(2, 4, 5);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
    const box = new THREE.Box3();
    const center = new THREE.Vector3();
    for (const def of this.game.data.units) {
      const holder = new THREE.Group();
      scene.add(holder);
      const body = this.buildUnitBody(def, 1, holder);
      if (body.animator) body.animator.mixer.update(0.4);
      holder.updateMatrixWorld(true);
      box.setFromObject(holder);
      const height = box.max.y - box.min.y;
      // Frame the upper ~60% of the figure, slightly from above and to the side.
      const top = box.max.y + height * 0.02;
      const bottom = box.max.y - height * 0.62;
      center.set((box.min.x + box.max.x) / 2, (top + bottom) / 2, (box.min.z + box.max.z) / 2);
      const dist = ((top - bottom) / 2 / Math.tan(THREE.MathUtils.degToRad(14))) * 1.05;
      camera.position.set(center.x + dist * 0.28, center.y + dist * 0.22, center.z + dist * 0.93);
      camera.lookAt(center);
      renderer.render(scene, camera);
      this.portraits[def.id] = canvas.toDataURL('image/png');
      scene.remove(holder);
    }
    renderer.dispose();
    renderer.forceContextLoss();
    if (this.onPortraits) this.onPortraits(this.portraits);
  }

  attachWeapon(model, boneName, weapon) {
    if (!weapon) return;
    const bone = model.getObjectByName(boneName);
    if (!bone) return;
    let mesh;
    if (weapon === 'bow') {
      mesh = new THREE.Group();
      add(mesh, new THREE.TorusGeometry(0.42, 0.035, 6, 18, Math.PI), 0x7a5636, { r: [0, Math.PI / 2, Math.PI / 2], ol: 0.25 });
      add(mesh, cyl(0.008, 0.008, 0.84, 4), 0xeeeeee, { ol: 0 });
    } else {
      mesh = this.assets.instance(`weapon:${weapon}`, weapon, { outline: 0.02 });
    }
    bone.add(mesh);
  }

  disposeUnitView(view) {
    this.world.remove(view.root);
  }

  // Views follow units by uid, so moving a unit glides its model instead of rebuilding it.
  syncUnits(dt, speed, ui) {
    const game = this.game;
    const present = new Set();
    const track = (unit, loc) => {
      present.add(unit.uid);
      let view = this.unitViews.get(unit.uid);
      if (view && view.key !== `${unit.uid}:${unit.star}`) {
        this.disposeUnitView(view);
        view = null;
      }
      if (!view) {
        view = this.makeUnitView(unit, loc);
        this.unitViews.set(unit.uid, view);
      }
      view.loc = loc;
    };
    game.board.forEach((unit, index) => unit && track(unit, { zone: 'board', index }));
    game.bench.forEach((unit, index) => unit && track(unit, { zone: 'bench', index }));
    for (const [uid, view] of this.unitViews) {
      if (present.has(uid)) continue;
      this.disposeUnitView(view);
      this.unitViews.delete(uid);
    }

    const wave = game.phase === 'wave';
    const drag = ui.drag && ui.drag.point ? ui.drag : null;
    for (const view of this.unitViews.values()) {
      const dragged = drag && drag.from.zone === view.loc.zone && drag.from.index === view.loc.index;
      const target = dragged ? this.toWorld(drag.point.x, drag.point.y, 0.9) : this.slotWorld(view.loc);
      view.root.position.lerp(target, Math.min(1, dt * (dragged ? 30 : 14)));
      // Turn toward the last target, back toward the camera between waves.
      const want = wave && view.loc.zone === 'board' ? view.yaw : this.yaw;
      view.spin.rotation.y += angleDelta(view.spin.rotation.y, want) * Math.min(1, dt * 10);

      if (view.spawn > 0) {
        view.spawn -= dt;
        const k = 1 - Math.max(0, view.spawn) / 0.3;
        view.root.scale.setScalar(Math.max(0.001, easeBack(k)));
      }
      if (view.kind === 'hero') view.animator.update(dt * (wave ? speed : 1));
      if (view.kind === 'god') this.animateGod(view, dt * (wave ? speed : 1));

      const itemsKey = view.unit.items.join();
      if (view.itemsKey !== itemsKey) this.buildItemGems(view);
      for (const gem of view.gems.children) gem.rotation.y += dt * 1.6;
      view.haste.visible = wave && view.unit.hasteUntil > game.waveTime;
      view.mana.group.visible = wave && view.loc.zone === 'board';
      if (wave) view.mana.set(view.unit.mana / view.def.mana);
      view.mana.group.quaternion.copy(this.camera.quaternion);
      // On the bench the name sits a little higher, clear of the deck's front rail.
      view.label.position.y = view.loc.zone === 'bench' ? 0.12 : -0.05;
      // Name and mana bar sit on the camera's side of the unit.
      const ox = Math.sin(this.yaw) * 0.75;
      const oz = Math.cos(this.yaw) * 0.75;
      view.label.position.x = view.mana.group.position.x = ox;
      view.label.position.z = view.mana.group.position.z = oz;
    }
  }

  // Small gems for a unit's items: components are small, finished items larger and two-toned.
  buildItemGems(view) {
    const game = this.game;
    view.itemsKey = view.unit.items.join();
    for (const gem of [...view.gems.children]) view.gems.remove(gem);
    const count = view.unit.items.length;
    view.unit.items.forEach((itemId, i) => {
      const def = game.itemDefs[itemId];
      const x = (i - (count - 1) / 2) * 0.42;
      const holder = new THREE.Group();
      holder.position.x = x;
      holder.scale.setScalar(1.5);
      view.gems.add(holder);
      if (def.kind === 'component') {
        add(holder, ITEM_GEM, hex(def.color), { s: [0.7, 0.7, 0.7], ol: 0.18 });
        return;
      }
      // Finished item: the two component colours as the upper and lower half of a bigger gem.
      const [a, b] = def.from.map((id) => game.itemDefs[id]);
      add(holder, ITEM_GEM_TOP, hex(a.color), { ol: 0.14 });
      add(holder, ITEM_GEM_BOTTOM, hex(b.color), { ol: 0.14 });
      add(holder, ITEM_GEM_BAND, 0xf2c14e, { ol: 0 });
    });
  }

  animateGod(view, dt) {
    const bob = Math.sin(this.clock * 2.2 + view.def.id.length) * 0.035;
    let y = bob;
    let sy = 1;
    let sxz = 1;
    let ry = 0;
    if (view.anim > 0) {
      view.anim -= dt;
      const k = 1 - Math.max(0, view.anim) / view.animDur;
      const s = Math.sin(k * Math.PI);
      if (view.def.id === 'zeus') {
        sy = 1 + 0.2 * s;
        sxz = 1 - 0.08 * s;
      } else if (view.def.id === 'thor') {
        y += k < 0.85 ? Math.sin((k / 0.85) * Math.PI) * 0.9 : 0;
        view.weapon.rotation.z = -s * 2.2;
      } else {
        y += s * 0.25;
        ry = easeOut(k) * Math.PI * 2;
      }
    } else if (view.def.id === 'thor') {
      view.weapon.rotation.z = 0;
    }
    view.body.position.y = y;
    view.body.scale.set(sxz, sy, sxz);
    view.body.rotation.y = ry;
  }

  muzzle(view) {
    if (view.kind === 'god') return view.holder.localToWorld(view.muzzleLocal.clone());
    return view.root.position.clone().add(new THREE.Vector3(0, 0.85, 0));
  }

  unitAttack(view, target, cast) {
    view.yaw = Math.atan2(target.x - view.root.position.x, target.z - view.root.position.z);
    if (view.kind === 'hero') {
      view.animator.once(cast ? 'Ranged_Magic_Spellcasting' : view.look.attack, 0.08, cast ? 1.6 : 1.5);
    } else if (view.kind === 'god') {
      view.anim = view.animDur = cast ? 0.7 : 0.35;
    }
  }

  // ---- enemies ----------------------------------------------------------------

  makeEnemyView(enemy) {
    const look = ENEMY_LOOKS[enemy.def.id] || ENEMY_LOOKS.normal;
    const root = new THREE.Group();
    this.world.add(root);
    const view = { uid: enemy.uid, enemy, look, root, state: 'alive', timer: 0, stunned: false };
    if (this.assets.ready) {
      const body = look.bodies[enemy.uid % look.bodies.length];
      const outline = look.outline === undefined ? 0.045 : look.outline;
      const model = this.assets.instance(`enemy:${enemy.def.id}:${body}`, body, {
        merge: true,
        outline,
        tint: look.tint ? { color: look.tint, amount: 0.45 } : null,
      });
      model.scale.multiplyScalar(look.scale);
      root.add(model);
      view.animator = new Animator(model, this.assets);
      view.animator.loop(look.walk, 0);
      view.animator.mixer.setTime(Math.random());
    } else {
      const r = Math.max(0.15, enemy.def.radius * S * 1.4);
      add(root, sph(r, 12, 10), hex(enemy.def.color), { p: [0, r + 0.05, 0], ol: 0.08 });
    }
    view.height = this.assets.ready ? 1.6 * 0.75 * look.scale * 1.05 : 0.6;
    view.hp = this.makeBar(0x5ee08a, 0.7);
    view.hp.group.position.y = view.height + 0.15;
    root.add(view.hp.group);
    const slow = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.36, 24),
      new THREE.MeshBasicMaterial({ color: 0x8fd6ff, transparent: true, opacity: 0.8, depthWrite: false }),
    );
    slow.rotation.x = -Math.PI / 2;
    slow.position.y = 0.04;
    slow.visible = false;
    root.add(slow);
    view.slow = slow;
    return view;
  }

  syncEnemies(dt) {
    const game = this.game;
    const seen = new Set();
    for (const enemy of game.enemies) {
      if (!enemy.alive) continue;
      seen.add(enemy.uid);
      let view = this.enemyViews.get(enemy.uid);
      if (!view) {
        view = this.makeEnemyView(enemy);
        this.enemyViews.set(enemy.uid, view);
      }
      const p = game.enemyPos(enemy);
      const ahead = game.path.pointAt(enemy.dist + 4);
      view.root.position.copy(this.toWorld(p.x, p.y, 0.04));
      if (ahead.x !== p.x || ahead.y !== p.y) {
        const yaw = Math.atan2(ahead.x - p.x, ahead.y - p.y);
        view.root.rotation.y += angleDelta(view.root.rotation.y, yaw) * Math.min(1, dt * 12);
      }
      const stunned = enemy.stunUntil > game.waveTime;
      const slowed = enemy.slowUntil > game.waveTime;
      if (stunned && !view.stunned) {
        this.fx.stunStars(() => (view.state === 'alive' ? view.root.position : null), enemy.stunUntil - game.waveTime, view.height);
        if (view.animator) view.animator.once('Hit_A', 0.05);
      }
      view.stunned = stunned;
      view.slow.visible = slowed;
      if (view.animator) {
        const pace = view.look.pace * Math.max(0.6, enemy.def.speed / 55);
        if (!stunned && view.animator.current && view.animator.base) {
          view.animator.loop(view.look.walk, 0.2, pace * (slowed ? 1 - enemy.slow : 1));
        }
        view.animator.update(stunned ? dt * 0.15 : dt);
      }
      view.hp.group.visible = enemy.hp < enemy.maxHp;
      if (view.hp.group.visible) view.hp.set(enemy.hp / enemy.maxHp);
      view.hp.group.quaternion.copy(this.camera.quaternion).premultiply(view.root.quaternion.clone().invert());
    }

    for (const [uid, view] of this.enemyViews) {
      if (view.state === 'alive' && !seen.has(uid)) {
        view.hp.group.visible = false;
        view.slow.visible = false;
        if (this.killed.has(uid)) {
          this.killed.delete(uid);
          view.state = 'dying';
          view.timer = view.animator ? 1.1 : 0.3;
          if (view.animator) view.animator.once('Skeletons_Death', 0.05, 1.3);
          const at = view.root.position.clone().setY(0.4);
          this.fx.later(view.animator ? 0.5 : 0, () => {
            this.fx.puffs(at, 0xeef1f5, 5, 1.0, 0.18, 0.55);
            this.fx.stars(at, 0xffd45c, 3, 1.8, 0.14, 0.45);
          });
        } else {
          view.state = 'leaving';
          view.timer = 0.3;
          this.fx.flash(this.gatePos, 0xff5c8a, 0.8, 0.3);
        }
      }
      if (view.state === 'alive') continue;
      view.timer -= dt;
      if (view.animator) view.animator.update(dt);
      if (view.state === 'dying') {
        if (view.timer < 0.3) view.root.position.y = -0.6 * (1 - Math.max(0, view.timer) / 0.3);
      } else {
        view.root.scale.setScalar(Math.max(0.001, view.timer / 0.3));
      }
      if (view.timer <= 0) {
        this.world.remove(view.root);
        this.enemyViews.delete(uid);
      }
    }
  }

  // ---- events → effects --------------------------------------------------------

  onGameEvent(type, payload) {
    if (type === 'effect') this.onEffect(payload);
    if (type === 'ability') {
      const view = this.findUnitView(payload.unit.uid);
      if (view && view.lastTarget) this.unitAttack(view, view.lastTarget, true);
    }
  }

  findUnitView(uid) {
    return this.unitViews.get(uid) || null;
  }

  viewAtPad(index) {
    for (const view of this.unitViews.values()) if (view.loc.zone === 'board' && view.loc.index === index) return view;
    return null;
  }

  onEffect(effect) {
    const source = effect.source || {};
    const color = hex(effect.color);
    if (source.kind === 'kill') {
      this.killed.add(source.uid);
      return;
    }
    if (source.kind === 'power') {
      this.powerEffect(source.id, this.toWorld(effect.x, effect.y, 0.1), effect.r * S, color);
      return;
    }
    const view = source.pad !== undefined ? this.viewAtPad(source.pad) : null;
    if (effect.type === 'line') {
      const to = this.toWorld(effect.x2, effect.y2, 0.55);
      if (source.kind === 'attack' && effect.width < 1.5) {
        // Storm chain: an arc from the previous target to the next.
        this.fx.lightning(to, color, { from: this.toWorld(effect.x1, effect.y1, 0.55), width: 0.04, life: 0.2, jitter: 0.15 });
        return;
      }
      if (view) {
        view.lastTarget = to;
        if (source.kind === 'attack') this.unitAttack(view, to, false);
      }
      const from = view ? this.muzzle(view) : this.toWorld(effect.x1, effect.y1, 0.9);
      if (source.kind === 'attack') {
        this.fx.projectile(from, () => to, color, {
          size: 0.07,
          life: 0.18,
          arc: 0.3,
          onHit: (p) => this.fx.stars(p, 0xffd45c, 2, 1.5, 0.1, 0.3),
        });
      } else {
        this.abilityLine(source, from, to, color);
      }
      return;
    }
    if (effect.type === 'ring' && source.kind === 'ability') {
      this.abilityRing(source, this.toWorld(effect.x, effect.y, 0.1), effect.r * S, color, view);
    }
  }

  abilityLine(source, from, to, color) {
    const fx = this.fx;
    switch (source.type) {
      case 'bigShot':
        fx.projectile(from, () => to, color, {
          size: 0.15,
          life: 0.25,
          onHit: (p) => {
            fx.flash(p, 0xfff6a8, 0.45);
            fx.stars(p, 0xffd45c, 6, 2.4);
            if (source.id === 'beowulf') fx.debris(p, 0x8b7a62, 6, 0.7);
          },
        });
        break;
      case 'volley':
        fx.projectile(from, () => to, color, { spear: true, size: 0.09, life: 0.26, arc: 0.6, onHit: (p) => fx.stars(p, 0xffd45c, 3, 1.8, 0.14) });
        break;
      case 'pushBack':
        fx.projectile(from, () => to, color, { size: 0.12, life: 0.22, onHit: (p) => fx.swirl(p.clone().setY(0), color, 0.5, 8, 0.7) });
        break;
      case 'reap':
        fx.later(0.08, () => {
          fx.slash(to, color, 0.45);
          fx.soulFlames(to.clone().setY(0), 2, 0x8a4fe0, 0.07);
        });
        break;
      default:
        fx.projectile(from, () => to, color, { size: 0.12, life: 0.22 });
    }
  }

  abilityRing(source, pos, radius, color, view) {
    const fx = this.fx;
    switch (source.type) {
      case 'nova':
        if (source.id === 'zeus') this.zeusStrike(pos, radius, 1);
        else if (source.id === 'thor') this.thorSlam(pos, radius, 1);
        else if (source.id === 'set') {
          fx.swirl(pos, 0xe2c78a, radius * 0.8, 14, 1.0);
          fx.ring(pos, color, radius, 0.6);
        } else {
          fx.ring(pos, color, radius, 0.55);
          fx.debris(pos, 0x8b7a62, 7, 0.8);
          fx.puffs(pos, 0xe2d3b4, 5, 1.2, 0.2);
        }
        break;
      case 'judgement':
        fx.glyph(pos, radius, 1.1);
        fx.later(0.3, () => {
          fx.ring(pos, 0xa77be0, radius, 0.5);
          fx.soulFlames(pos, 6);
        });
        break;
      case 'slowAura':
        fx.ring(pos, color, radius, 0.7);
        fx.ring(pos, 0xffffff, radius * 0.6, 0.5);
        if (view) fx.sparkles(view.root.position, color, 6);
        break;
      case 'allyHaste':
        fx.ring(pos, color, radius, 0.7);
        for (const ally of this.unitViews.values()) {
          if (ally.root.position.distanceTo(pos) <= radius + 0.1) fx.sparkles(ally.root.position, 0x5cc98a, 4);
        }
        break;
      default:
        fx.ring(pos, color, radius, 0.55);
    }
  }

  zeusStrike(pos, radius, power) {
    const fx = this.fx;
    fx.lightning(pos, 0x6fd3f2, { width: 0.09 * power });
    fx.later(0.03, () => fx.lightning(pos.clone().add(new THREE.Vector3(0.3, 0, -0.2)), 0xbff1ff, { width: 0.05 * power, life: 0.3 }));
    fx.flash(pos.clone().setY(0.4), 0xfff6a8, 0.9 * power);
    fx.ring(pos, 0x6fd3f2, radius, 0.6);
    fx.later(0.06, () => fx.ring(pos, 0xffffff, radius * 0.6, 0.4));
    fx.stars(pos.clone().setY(0.5), 0xffe066, 6 + 2 * power);
    fx.puffs(pos, 0xeef1f5, 5);
  }

  thorSlam(pos, radius, power) {
    const fx = this.fx;
    fx.lightning(pos, 0x9fe6ff, { height: 4, width: 0.07 * power, life: 0.3 });
    fx.ring(pos, 0x6fd3f2, radius, 0.65);
    fx.later(0.08, () => fx.ring(pos, 0xffffff, radius * 0.7, 0.5));
    fx.later(0.16, () => fx.ring(pos, 0x6fd3f2, radius * 0.45, 0.4));
    fx.flash(pos.clone().setY(0.2), 0xffffff, 0.7 * power, 0.18);
    fx.debris(pos, 0x8b7a62, 8 + 4 * power, 0.8 + 0.2 * power);
    fx.puffs(pos, 0xe2d3b4, 6, 1.6, 0.24, 0.8);
  }

  powerEffect(id, pos, radius, color) {
    if (id === 'thunderbolt') this.zeusStrike(pos, radius, 1.6);
    else if (id === 'hammerFall') this.thorSlam(pos, radius, 1.6);
    else if (id === 'weighing') {
      this.fx.glyph(pos, radius, 1.4, [0xa77be0, 0xffd76a]);
      this.fx.later(0.35, () => {
        this.fx.ring(pos, 0xa77be0, radius, 0.6);
        this.fx.soulFlames(pos, 10, 0x8a4fe0, 0.12);
      });
    } else this.fx.ring(pos, color, radius, 0.6);
  }

  // ---- helpers ----------------------------------------------------------------

  makeBar(color, width) {
    const group = new THREE.Group();
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.06, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x1b1424, depthWrite: false, transparent: true, opacity: 0.85 }),
    );
    // Both transparent, so they are drawn in the same pass in renderOrder: back first, then the fill.
    // (An opaque fill is drawn before every transparent object and the back would cover it.)
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(width, 0.07),
      new THREE.MeshBasicMaterial({ color, depthWrite: false, transparent: true }),
    );
    fill.position.z = 0.001;
    back.renderOrder = 0;
    fill.renderOrder = 1;
    group.add(back, fill);
    group.renderOrder = 5;
    return {
      group,
      set(ratio) {
        const r = Math.max(0.001, Math.min(1, ratio));
        fill.scale.x = r;
        fill.position.x = (-(1 - r) * width) / 2;
      },
    };
  }

  textSprite(text, color, height) {
    this.spriteCache = this.spriteCache || new Map();
    const key = `${text}|${color}`;
    if (!this.spriteCache.has(key)) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const font = 'bold 44px system-ui, sans-serif';
      ctx.font = font;
      canvas.width = Math.ceil(ctx.measureText(text).width) + 24;
      canvas.height = 64;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#1b1424';
      ctx.strokeText(text, canvas.width / 2, 34);
      ctx.fillStyle = color;
      ctx.fillText(text, canvas.width / 2, 34);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      this.spriteCache.set(key, { texture, aspect: canvas.width / canvas.height });
    }
    const { texture, aspect } = this.spriteCache.get(key);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
    sprite.scale.set(height * aspect, height, 1);
    sprite.renderOrder = 6;
    return sprite;
  }

  // ---- frame ------------------------------------------------------------------

  render(dt, view, speed) {
    const game = this.game;
    const wave = game.phase === 'wave';
    const simDt = wave ? dt * speed : dt;
    this.clock += dt;

    if (this.lastPhase === 'wave' && game.phase !== 'wave' && game.result !== 'lose') {
      for (const unitView of this.unitViews.values()) {
        if (unitView.kind === 'hero') unitView.animator.once('Cheering', 0.15);
        if (unitView.kind === 'god') unitView.anim = unitView.animDur = 0.8;
      }
    }
    this.lastPhase = game.phase;

    this.syncUnits(dt, speed, view);
    this.syncEnemies(simDt);
    this.updateOverlays(view);
    this.fx.update(simDt);
    if (this.riftCore) this.riftCore.material.opacity = 0.6 + Math.sin(this.clock * 3) * 0.15;
    this.renderer.render(this.scene, this.camera);
  }
}

function angleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function easeOut(k) {
  return 1 - (1 - k) ** 3;
}

function easeBack(k) {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2;
}
