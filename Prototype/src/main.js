import { Game } from './game.js';
import { Meta } from './meta.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';

const DATA_FILES = ['config', 'map', 'units', 'traits', 'enemies', 'waves', 'blessings', 'meta', 'powers', 'items'];

async function loadData() {
  const entries = await Promise.all(
    DATA_FILES.map(async (name) => {
      const response = await fetch(`data/${name}.json`, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`Failed to load data/${name}.json (${response.status})`);
      return [name, await response.json()];
    }),
  );
  return Object.fromEntries(entries);
}

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked storage: progress is kept in memory for this session only
  }
}

const data = await loadData();
const params = new URLSearchParams(location.search);
const meta = new Meta(data, browserStorage());
const game = new Game(data);
game.proceduralMaps = true; // every run gets its own layout (both views draw any layout)
// ?realm=norse starts every run in that realm, to look at its map (after a boss the realm still changes).
const testRealm = params.get('realm');
if (testRealm) {
  const randomRealm = game.randomRealm.bind(game);
  game.randomRealm = (except) => (except ? randomRealm(except) : testRealm);
}
const sound = new Sound(game);
const canvas = document.getElementById('board');

// Compact layouts for phones and small tablets; keep these in sync with the @media rules in style.css.
const PORTRAIT = window.matchMedia('(orientation: portrait) and (max-width: 900px)');
const LANDSCAPE = window.matchMedia('(orientation: landscape) and (max-height: 560px)');
const layout = () => (PORTRAIT.matches ? 'portrait' : LANDSCAPE.matches ? 'landscape' : 'desktop');

// Screen edges covered by the HUD, side panels and dock; the 3D camera frames the map inside the rest.
// In the compact layouts the right panel is a drawer over the map, so it does not count.
function panelInsets() {
  const rect = (id) => document.getElementById(id).getBoundingClientRect();
  const bottom = window.innerHeight - rect('dock').top;
  const mode = layout();
  if (mode === 'portrait') return { top: Math.max(rect('hud').bottom, rect('left').bottom), left: 0, right: 0, bottom };
  if (mode === 'landscape') return { top: rect('hud').bottom, left: rect('left').right, right: 0, bottom };
  return { top: rect('hud').bottom, left: rect('left').right, right: window.innerWidth - rect('right').left, bottom };
}

// 3D by default; ?2d (or a browser without WebGL) gets the flat debug view.
async function createView() {
  if (!params.has('2d')) {
    try {
      const { Renderer3D, PETS } = await import('./render3d.js');
      // Phones held sideways see the map from the west, so its long side runs across the screen.
      const renderer = new Renderer3D(game, canvas, { insets: panelInsets, yaw: () => (layout() === 'landscape' ? -Math.PI / 2 : 0) });
      window.renderer3d = renderer; // for tweaking from the console
      // Panels change size when a section is collapsed or the layout switches: frame the map again.
      const refit = new ResizeObserver(() => renderer.resize());
      for (const id of ['hud', 'left', 'dock']) refit.observe(document.getElementById(id));
      const ui = new UI(game, meta, canvas, {
        mapPoint: (event) => renderer.mapPoint(event),
        slotAt: (event) => renderer.slotAt(event),
        pets: PETS,
        pet: (id) => renderer.setPet(id),
        layout,
      });
      return { ui, draw: (dt) => renderer.render(dt, ui.view, ui.speed) };
    } catch (error) {
      console.warn('3D view unavailable, using the 2D view.', error);
    }
  }
  document.body.classList.add('flat');
  const { render } = await import('./render.js');
  const ui = new UI(game, meta, canvas, { layout });
  return { ui, draw: () => render(ui.ctx, game, ui.view, ui.scale) };
}

const { ui, draw } = await createView();
// For tweaking from the console.
window.game = game;
window.meta = meta;
window.sound = sound;

const MAX_STEP = 0.05;
let last = performance.now();

function frame(now) {
  const dt = Math.min(MAX_STEP, (now - last) / 1000);
  last = now;
  // Speed-ups run extra steps instead of a larger dt, so the simulation behaves the same at every speed.
  for (let i = 0; i < ui.speed; i++) game.update(dt);
  draw(dt);
  ui.update();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
