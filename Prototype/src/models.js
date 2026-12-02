// Model loading and the look of loaded models (smooth, matte light, close to Blender's viewport), plus the toon
// materials and ink outline that effects and stand-in shapes use.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from '../vendor/three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from '../vendor/three/examples/jsm/utils/BufferGeometryUtils.js';

export const INK = 0x1b1424;
// Ink line width of loaded characters (heroes, pets, enemies), in model units; 0 is no line.
export const OUTLINE_WIDTH = 0;

// Three-step toon ramp.
export const ramp = new THREE.DataTexture(
  new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]),
  3,
  1,
  THREE.RGBAFormat,
);
ramp.minFilter = THREE.NearestFilter;
ramp.magFilter = THREE.NearestFilter;
ramp.generateMipmaps = false;
ramp.needsUpdate = true;

const toonCache = new Map();
export function toon(color) {
  if (!toonCache.has(color)) toonCache.set(color, new THREE.MeshToonMaterial({ color, gradientMap: ramp }));
  return toonCache.get(color);
}

const basicCache = new Map();
export function basic(color) {
  if (!basicCache.has(color)) basicCache.set(color, new THREE.MeshBasicMaterial({ color }));
  return basicCache.get(color);
}

// Outline for hand-built shapes: a slightly larger back-face copy.
export const OUTLINE = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

// Adds a toon mesh with an optional outline. o: { p, r, s, ol, basic }.
export function add(parent, geo, color, o = {}) {
  const mesh = new THREE.Mesh(geo, o.basic ? basic(color) : toon(color));
  if (o.p) mesh.position.set(o.p[0], o.p[1], o.p[2]);
  if (o.r) mesh.rotation.set(o.r[0], o.r[1], o.r[2]);
  if (o.s) mesh.scale.set(o.s[0], o.s[1], o.s[2]);
  const ol = o.ol === undefined ? 0.1 : o.ol;
  if (ol) {
    const edge = new THREE.Mesh(geo, OUTLINE);
    edge.scale.setScalar(1 + ol);
    mesh.add(edge);
  }
  parent.add(mesh);
  return mesh;
}

// Outline for loaded models: back faces pushed out along the normal, so it also follows skinning.
const outlineCache = new Map();
function outlineMaterial(width) {
  const key = width.toFixed(4);
  if (outlineCache.has(key)) return outlineCache.get(key);
  const material = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n  transformed += normal * ${key};`,
    );
  };
  material.customProgramCacheKey = () => `outline-${key}`;
  outlineCache.set(key, material);
  return material;
}

// Recolours a textured material: keeps the texture's light and dark, swaps its hue for `color`.
function recolor(material, color, amount) {
  const tintColor = new THREE.Color(color);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tintColor = { value: tintColor };
    shader.uniforms.tintAmount = { value: amount };
    shader.fragmentShader = `uniform vec3 tintColor;\nuniform float tintAmount;\n${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
  float tintLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  diffuseColor.rgb = mix(diffuseColor.rgb, tintColor * min(1.2, 0.35 + tintLuma * 2.4), tintAmount);`,
    );
  };
  material.customProgramCacheKey = () => 'recolor';
}

// Swaps a loaded model's materials for the game's look and adds outlines.
// tint: { color, amount, match } (or a list of them, first match wins) recolours the meshes whose name matches.
// flat: one shade per face and no sheen (the map); otherwise smooth, slightly shiny shading (characters).
export function restyle(root, { outline = 0, tint = null, flat = false } = {}) {
  const tints = [].concat(tint || []);
  const meshes = [];
  root.traverse((obj) => {
    if (obj.isMesh && !obj.userData.outline) meshes.push(obj);
  });
  for (const mesh of meshes) {
    const old = mesh.material;
    if (old.name === 'Glow') {
      mesh.material = new THREE.MeshBasicMaterial({ color: 0xff8a4d });
      continue;
    }
    if (old.emissive && old.emissive.getHex() !== 0) {
      // Glowing parts (Zeus's bolt) stay unlit and full bright, outline kept.
      mesh.material = new THREE.MeshBasicMaterial({ color: old.emissive.clone() });
    } else {
      const color = old.color ? old.color.clone() : new THREE.Color(0xffffff);
      const tinted = tints.find((t) => !t.match || t.match.test(mesh.name));
      if (tinted && !old.map) color.lerp(new THREE.Color(tinted.color), tinted.amount);
      const look = { color, map: old.map || null, vertexColors: Boolean(mesh.geometry.attributes.color) };
      mesh.material = new THREE.MeshStandardMaterial({ ...look, flatShading: flat, roughness: flat ? 0.9 : 0.55, metalness: 0 });
      if (tinted && old.map) recolor(mesh.material, tinted.color, tinted.amount);
    }
    // Small face pieces opt out in the model file (glTF extras: noOutline), their hull would ring the face.
    if (!outline || mesh.userData.noOutline) continue;
    const edge = mesh.isSkinnedMesh
      ? new THREE.SkinnedMesh(mesh.geometry, outlineMaterial(outline))
      : new THREE.Mesh(mesh.geometry, outlineMaterial(outline));
    edge.userData.outline = true;
    if (mesh.isSkinnedMesh) {
      edge.position.copy(mesh.position);
      edge.quaternion.copy(mesh.quaternion);
      edge.scale.copy(mesh.scale);
      mesh.parent.add(edge);
      edge.bind(mesh.skeleton, mesh.bindMatrix);
      edge.frustumCulled = false;
    } else {
      mesh.add(edge);
    }
  }
  return root;
}

// KayKit characters come in ~9 skinned parts that share one skeleton. Merging the parts that share a
// material cuts each character to two or three draw calls, which matters with 40 enemies on screen.
function mergeSkinnedParts(root) {
  const groups = new Map();
  root.traverse((obj) => {
    if (!obj.isSkinnedMesh) return;
    const key = obj.material.uuid;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(obj);
  });
  for (const parts of groups.values()) {
    if (parts.length < 2) continue;
    const first = parts[0];
    const same = parts.filter((p) => p.skeleton === first.skeleton && p.bindMatrix.equals(first.bindMatrix));
    if (same.length < 2) continue;
    const merged = mergeGeometries(same.map((p) => p.geometry));
    if (!merged) continue;
    const mesh = new THREE.SkinnedMesh(merged, first.material);
    mesh.name = same.map((p) => p.name).join('+');
    mesh.position.copy(first.position);
    mesh.quaternion.copy(first.quaternion);
    mesh.scale.copy(first.scale);
    first.parent.add(mesh);
    mesh.bind(first.skeleton, first.bindMatrix);
    mesh.frustumCulled = false;
    for (const part of same) part.parent.remove(part);
  }
  root.traverse((obj) => {
    if (obj.isSkinnedMesh) obj.frustumCulled = false;
  });
  return root;
}

export class Assets {
  constructor(base = 'assets/models/') {
    this.base = base;
    this.loader = new GLTFLoader();
    this.models = new Map();
    this.templates = new Map();
    this.clips = [];
    this.ready = false;
  }

  // onProgress(done, total). Rejects if any file fails; the caller keeps the placeholders then.
  async load(names, onProgress) {
    let done = 0;
    const total = names.length + 1;
    const step = () => onProgress && onProgress(++done, total);
    const anims = this.loader.loadAsync(`${this.base}anims.gltf.json`).then((gltf) => {
      this.clips = gltf.animations;
      step();
    });
    const models = names.map((name) =>
      this.loader.loadAsync(`${this.base}${name}.gltf.json`).then((gltf) => {
        this.models.set(name, gltf.scene);
        step();
      }),
    );
    await Promise.all([anims, ...models]);
    this.ready = true;
  }

  clip(name) {
    return THREE.AnimationClip.findByName(this.clips, name);
  }

  // A restyled copy kept per key; instances clone it and share its materials.
  // options.merge joins the skinned parts first (whole-body tint only, since parts can't be told apart after).
  // options.hide drops the parts whose name matches; options.dress(root) adds extra pieces after restyle.
  template(key, name, options = {}) {
    if (!this.templates.has(key)) {
      const copy = cloneSkinned(this.models.get(name));
      if (options.hide) {
        const drop = [];
        copy.traverse((obj) => obj.isMesh && options.hide.test(obj.name) && drop.push(obj));
        for (const mesh of drop) mesh.parent.remove(mesh);
      }
      if (options.merge) mergeSkinnedParts(copy);
      restyle(copy, options);
      if (options.dress) options.dress(copy);
      this.templates.set(key, copy);
    }
    return this.templates.get(key);
  }

  instance(key, name, options) {
    return cloneSkinned(this.template(key, name, options));
  }
}

// Wraps an AnimationMixer: one looping clip at a time, one-shots that return to the loop.
export class Animator {
  constructor(model, assets) {
    this.assets = assets;
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = new Map();
    this.base = null;
    this.current = null;
    this.mixer.addEventListener('finished', (event) => {
      if (event.action === this.current && this.base) this.loop(this.base.name, 0.2, this.base.timeScale);
    });
  }

  action(name) {
    if (!this.actions.has(name)) {
      const clip = this.assets.clip(name);
      this.actions.set(name, clip ? this.mixer.clipAction(clip) : null);
    }
    return this.actions.get(name);
  }

  play(action, fade) {
    if (this.current && this.current !== action) action.crossFadeFrom(this.current, fade, false);
    this.current = action;
  }

  loop(name, fade = 0.2, timeScale = 1) {
    const action = this.action(name);
    if (!action) return;
    this.base = { name, timeScale };
    action.timeScale = timeScale;
    if (this.current === action) return;
    action.reset().setLoop(THREE.LoopRepeat, Infinity).play();
    this.play(action, fade);
  }

  once(name, fade = 0.1, timeScale = 1) {
    const action = this.action(name);
    if (!action) return 0;
    action.reset().setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.timeScale = timeScale;
    action.play();
    this.play(action, fade);
    return action.getClip().duration / timeScale;
  }

  setSpeed(timeScale) {
    if (this.current) this.current.timeScale = timeScale;
  }

  update(dt) {
    this.mixer.update(dt);
  }
}
