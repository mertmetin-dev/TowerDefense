// Three.js view of the game: an island map, units on altars, skeleton enemies and toon effects.
// Reads game state and listens to game events; never changes the rules.
import * as THREE from 'three';
import { Assets, Animator, add, toon, basic, OUTLINE_WIDTH } from './models.js';
import { Effects } from './fx.js';
import { UNIT_LOOKS, HERO_MODELS, heroModel } from './heroes.js';
import { Pet, PETS, PET_MODELS } from './pets.js';
import { Critter } from './critters.js';
import { MapView } from './mapview.js';

export { PETS }; // the Temple's companion choices

// Item gems (see buildItemGems).
const ITEM_GEM = new THREE.OctahedronGeometry(0.11);
const ITEM_GEM_TOP = new THREE.ConeGeometry(0.12, 0.13, 4).translate(0, 0.065, 0);
const ITEM_GEM_BOTTOM = new THREE.ConeGeometry(0.12, 0.13, 4).rotateX(Math.PI).translate(0, -0.065, 0);
const ITEM_GEM_BAND = new THREE.CylinderGeometry(0.125, 0.125, 0.03, 4);

// Lets a figure's own meshes cast shadows on the island (not its ink outline hull).
function castShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh && !obj.userData.outline) obj.castShadow = true;
  });
}

const S = 1 / 40; // world units per map unit
const ENEMY_LOOKS = {
  // Made for this game like the units (Art/BlenderScripts/<name>_build.py), on the KayKit Rig_Medium.
  normal: { bodies: ['Shade'], walk: 'Skeletons_Walking', scale: 0.62, pace: 1.1 },
  fast: { bodies: ['Harpy'], walk: 'Running_A', scale: 0.58, pace: 2.4, hover: 0.35 },
  armored: { bodies: ['Golem'], walk: 'Skeletons_Walking', scale: 0.72, pace: 1.1 },
  boss: { bodies: ['Titan'], walk: 'Skeletons_Walking', scale: 1.15, pace: 1.1 },
  spartoi: { bodies: ['Spartoi'], walk: 'Skeletons_Walking', scale: 0.64, pace: 1.1 },
  berserker: { bodies: ['Berserker'], walk: 'Skeletons_Walking', scale: 0.66, pace: 1.2 },
  draugr: { bodies: ['Draugr'], walk: 'Skeletons_Walking', scale: 0.64, pace: 1.0 },
  jotunn: { bodies: ['Jotunn'], walk: 'Skeletons_Walking', scale: 1.2, pace: 1.0 },
  mummy: { bodies: ['Mummy'], walk: 'Skeletons_Walking', scale: 0.62, pace: 1.0 },
  priest: { bodies: ['Priest'], walk: 'Skeletons_Walking', scale: 0.62, pace: 1.1 },
  carrier: { bodies: ['Bearer'], walk: 'Skeletons_Walking', scale: 0.7, pace: 1.0 },
  // Animals: rigid parts under pivots (Art/BlenderScripts/critters_build.py), posed by Critter, not by clips.
  wolf: { bodies: ['Wolf'], critter: true, scale: 0.8, pace: 1.0 },
  swarm: { bodies: ['Locust'], critter: true, scale: 0.5, pace: 1.0, outline: 0 },
  scarab: { bodies: ['Scarab'], critter: true, scale: 0.62, pace: 1.0, outline: 0 },
  apep: { bodies: ['Apep'], critter: true, scale: 0.68, pace: 1.0 },
};
const MODEL_NAMES = [
  ...HERO_MODELS,
  ...PET_MODELS,
  ...new Set(Object.values(ENEMY_LOOKS).flatMap((look) => look.bodies)),
  'MapKit',
];
const HERO_SCALE = 0.85;
const ALTAR_TOP = 0.36;
const BENCH_TOP = 0.2;
const BENCH_ROW_Y = 86; // map units below the map's bottom edge
const BENCH_STEP = 72;
const BENCH_CENTER_X = 235; // left of the exit gate

const sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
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
    this.onReady = null; // called once the models are loaded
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
    this.pet = null; // the companion chosen in the Temple, purely visual
    this.petId = null;

    // Cool light from the sky, warm from the ground, and a sun from the front left so faces and shadows read.
    // Kept below full brightness so pale colours don't burn out to white.
    this.scene.add(new THREE.HemisphereLight(0xeaf2ff, 0x8a7a68, 1.0));
    const sun = new THREE.DirectionalLight(0xfff4e4, 1.9);
    sun.position.set(-7, 12, 6);
    // The sun casts soft shadows over the whole island (about 22 x 28 units round the origin).
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 17, bottom: -17, near: 1, far: 50 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.add(sun);
    this.scene.add(sun.target);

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

  // The island, road and kit pieces come from MapView (built from the run's layout, in the realm's look; the kit
  // pieces once the models load). Built here: the sea, the rift's glowing core, and the altar and bench anchors.
  buildWorld() {
    const world = new THREE.Group();
    this.world = world;
    this.scene.add(world);

    const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), basic(0x5fb6dc));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -1.35;
    this.scene.add(sea);

    this.mapView = new MapView({ toWorld: (x, y, h) => this.toWorld(x, y, h), center: this.center });
    world.add(this.mapView.root);
    this.buildPath();
    this.buildPads();
    this.buildBench();
    this.syncMap();
  }

  // A new run brings a new layout (rebuild the land, move the altars, rift and gate);
  // a new realm only changes the look (land colours, altars, gate and decor).
  syncMap() {
    const game = this.game;
    if (this.shownMap !== game.map) {
      this.shownMap = game.map;
      this.mapView.build(game.map);
      game.map.pads.forEach(([x, y], index) => this.pads[index].group.position.copy(this.toWorld(x, y)));
      this.placePathEnds();
      this.shownRealm = null;
    }
    if (this.shownRealm !== game.realm) {
      this.shownRealm = game.realm;
      const { tops } = this.mapView.setRealm(game.realm);
      this.pads.forEach((pad, index) => {
        pad.top = tops[index] || null;
        pad.openMaterial = pad.top ? pad.top.material : null;
      });
    }
  }

  buildPath() {
    // The glowing core of the rift where enemies come from (its stone ring is a map kit piece).
    const riftCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 28),
      new THREE.MeshBasicMaterial({ color: 0x8a4fe0, transparent: true, opacity: 0.75 }),
    );
    this.world.add(riftCore);
    this.riftCore = riftCore;
    this.placePathEnds();
  }

  placePathEnds() {
    const points = this.game.path.points;
    const start = points[0];
    this.riftCore.position.copy(this.toWorld(start.x, Math.max(start.y, -10), 0.75));
    // Where enemies leave, under the gate.
    const end = points[points.length - 1];
    this.gatePos = this.toWorld(end.x, Math.min(end.y, this.game.map.height + 10), 0.6);
  }

  buildPads() {
    const ringGeo = new THREE.RingGeometry(0.6, 0.72, 32);
    const lockedMaterial = toon(0x8a8494);
    this.pads = this.game.map.pads.map(([x, y]) => {
      const g = new THREE.Group();
      g.position.copy(this.toWorld(x, y));
      this.world.add(g);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.9, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = ALTAR_TOP + 0.01;
      ring.visible = false;
      g.add(ring);
      // top is the altar's top (a map kit piece, set by syncMap); it greys out while the board is full.
      return { group: g, top: null, ring, openMaterial: null, lockedMaterial };
    });
  }

  // Drop spots on the wooden bench deck in front of the map, where bought units wait.
  buildBench() {
    const count = this.game.bench.length;
    const first = this.benchPoint(0);
    const last = this.benchPoint(count - 1);
    const mid = this.toWorld((first.x + last.x) / 2, first.y);
    const length = (last.x - first.x + BENCH_STEP) * S + 0.3;
    const label = this.textSprite('BENCH', '#ffe7b8', 0.3);
    label.position.set(mid.x - length / 2 - 0.55, 0.45, mid.z);
    this.world.add(label);
    const ringGeo = new THREE.RingGeometry(0.64, 0.76, 32);
    this.benchSlots = this.game.bench.map((_, index) => {
      const p = this.benchPoint(index);
      const g = new THREE.Group();
      g.position.copy(this.toWorld(p.x, p.y));
      this.world.add(g);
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

  // The companion pet (an id from PETS, or null for none). It roams the playfield around the altars and decor.
  // Before the models load it only remembers the choice; loadAssets places the pet once they're in.
  // force: place it again even if it is the same pet (a new layout).
  setPet(id, force = false) {
    this.petId = id;
    if (this.pet?.id === id && !force) return;
    this.pet?.dispose();
    this.pet = null;
    if (!this.assets.ready || !PETS.some((pet) => pet.id === id)) return;
    const { width, height, padRadius } = this.game.map;
    const obstacles = [...this.game.map.pads.map(([x, y]) => ({ x, y, r: padRadius + 16 })), ...this.mapView.obstacles];
    this.pet = new Pet(id, this.world, {
      assets: this.assets,
      toWorld: (x, y, h) => this.toWorld(x, y, h),
      bounds: { x0: 18, y0: 18, x1: width - 18, y1: height - 18 },
      obstacles,
    });
    castShadows(this.pet.root);
  }

  // The map kit has loaded: place its pieces (altars, rift, gate, bench, decor) in the realm's look.
  addMap() {
    this.mapView.setKit(this.assets.models.get('MapKit'));
    this.shownRealm = null;
    this.syncMap();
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
      if (pad.top) pad.top.material = locked ? pad.lockedMaterial : pad.openMaterial;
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
        this.addMap();
        this.setPet(this.petId);
        // Rebuild the stand-in units and enemies with the real models.
        for (const view of this.unitViews.values()) this.disposeUnitView(view);
        this.unitViews.clear();
        for (const view of this.enemyViews.values()) this.world.remove(view.root);
        this.enemyViews.clear();
        if (this.onReady) this.onReady();
      })
      .catch((error) => {
        console.warn('Model loading failed, keeping simple shapes for units and enemies.', error);
        note.textContent = 'Models failed to load.';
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
    view.stars.position.y = view.top + 0.55; // clears round hair seen from above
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

  // The unit's figure under `parent`: its model on the KayKit rig, or a simple token before models load.
  buildUnitBody(def, starScale, parent) {
    const pantheon = hex(this.game.traitDefs[def.pantheon].color);
    const look = UNIT_LOOKS[def.id];
    if (look && this.assets.ready) {
      const { model } = heroModel(this.assets, def);
      model.scale.multiplyScalar(HERO_SCALE * starScale * (look.scale || 1));
      castShadows(model);
      parent.add(model);
      const animator = new Animator(model, this.assets);
      animator.loop('Idle_A', 0);
      // Top of the headgear, from the model's own body (hand-held weapons are not skinned).
      let height = 0;
      model.traverse((obj) => {
        if (!obj.isSkinnedMesh) return;
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        height = Math.max(height, obj.geometry.boundingBox.max.y);
      });
      return { kind: 'hero', model, animator, look, top: height * model.scale.y };
    }
    add(parent, cyl(0.32, 0.4, 0.9, 16), pantheon, { p: [0, 0.45, 0], ol: 0.06 });
    add(parent, sph(0.3, 16, 12), pantheon, { p: [0, 1.05, 0], ol: 0.06 });
    return { kind: 'token', top: 1.35 };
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

  muzzle(view) {
    return view.root.position.clone().add(new THREE.Vector3(0, 0.85, 0));
  }

  unitAttack(view, target, cast) {
    view.yaw = Math.atan2(target.x - view.root.position.x, target.z - view.root.position.z);
    if (view.kind === 'hero') {
      view.animator.once(cast ? 'Ranged_Magic_Spellcasting' : view.look.attack, 0.08, cast ? 1.6 : 1.5);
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
      const outline = look.outline === undefined ? OUTLINE_WIDTH : look.outline;
      const key = `enemy:${enemy.def.id}:${body}`;
      const model = this.assets.instance(key, body, {
        merge: !look.critter, // a critter's parts move on their own pivots
        outline,
        tint: look.tint ? { color: look.tint, amount: 0.45 } : null,
      });
      model.scale.multiplyScalar(look.scale);
      if (look.hover) model.position.y = look.hover; // flyers keep off the ground
      view.height = this.modelTop(key, model);
      castShadows(model);
      root.add(model);
      if (look.critter) {
        view.critter = new Critter(model, body);
      } else {
        view.animator = new Animator(model, this.assets);
        view.animator.loop(look.walk, 0);
        view.animator.mixer.setTime(Math.random());
      }
    } else {
      const r = Math.max(0.15, enemy.def.radius * S * 1.4);
      add(root, sph(r, 12, 10), hex(enemy.def.color), { p: [0, r + 0.05, 0], ol: 0.08 });
    }
    if (!this.assets.ready) view.height = 0.6;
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

  // Top of a model in its parent's space, in its rest pose: where the hp bar and stun stars go. Measured once per kind.
  modelTop(key, model) {
    if (!this.modelTops) this.modelTops = new Map();
    if (!this.modelTops.has(key)) {
      model.updateMatrixWorld(true);
      this.modelTops.set(key, new THREE.Box3().setFromObject(model).max.y);
    }
    return this.modelTops.get(key);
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
        if (view.critter) view.critter.flinch();
      }
      view.stunned = stunned;
      view.slow.visible = slowed;
      if (view.animator) {
        // Walk at the speed it moves now (slows, packs and enrage change it).
        const pace = view.look.pace * Math.max(0.6, game.enemySpeed(enemy) / 55);
        if (!stunned && view.animator.current && view.animator.base) view.animator.loop(view.look.walk, 0.2, pace);
        view.animator.update(stunned ? dt * 0.15 : dt);
      }
      if (view.critter) view.critter.update(stunned ? dt * 0.15 : dt, view.look.pace * Math.max(0.6, game.enemySpeed(enemy) / 55));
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
          const posed = view.animator || view.critter;
          view.timer = posed ? 1.1 : 0.3;
          if (view.animator) view.animator.once('Skeletons_Death', 0.05, 1.3);
          if (view.critter) view.critter.die();
          const at = view.root.position.clone().setY(0.4);
          this.fx.later(posed ? 0.5 : 0, () => {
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
      if (view.critter) view.critter.update(dt);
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
    if (source.kind === 'enemy') {
      this.enemyTraitEffect(source.type, this.toWorld(effect.x, effect.y, 0.1), effect.r * S, color);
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

  // What enemies do to the board and each other (game.enemyTraits, damage, kill).
  enemyTraitEffect(type, pos, radius, color) {
    const fx = this.fx;
    const freeze = this.game.data.enemies.find((def) => def.freeze)?.freeze;
    switch (type) {
      case 'freeze':
        fx.flash(pos.clone().setY(0.6), color, 0.7);
        fx.swirl(pos, color, radius * 1.2, 12, freeze ? freeze.duration : 2);
        break;
      case 'heal':
        fx.ring(pos, color, radius, 0.5);
        break;
      case 'revive':
        fx.puffs(pos, color, 8, 1.2, 0.22, 0.6);
        fx.ring(pos, color, radius, 0.4);
        break;
      case 'shieldBreak':
        fx.stars(pos.clone().setY(0.6), color, 5, 2, 0.16, 0.35);
        break;
      case 'summon':
        fx.puffs(pos, color, 6, 1, 0.2, 0.5);
        break;
      default:
        break;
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
      }
      this.pet?.cheer();
    }
    this.lastPhase = game.phase;

    const [layout, realm] = [this.shownMap, this.shownRealm];
    this.syncMap();
    // A new layout or realm moves the decor: the pet walks round the new obstacles.
    if ((layout !== this.shownMap || realm !== this.shownRealm) && this.pet) this.setPet(this.petId, true);

    this.syncUnits(dt, speed, view);
    this.syncEnemies(simDt);
    this.updateOverlays(view);
    this.fx.update(simDt);
    this.pet?.update(dt);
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

function easeBack(k) {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2;
}
