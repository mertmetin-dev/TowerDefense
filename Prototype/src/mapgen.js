// Procedural map layouts: a road from the top edge to the gate at the bottom, and the altars beside it.
// Pure and seedable (no DOM), so the balance sim can measure maps in Node.
//
// The road is built from straight runs that turn on a grid, and a run is only laid where it keeps
// room for altars from every earlier section. A layout is kept only if it stays within the same
// difficulty band as the hand-made map: road length, number of turns, and how much road the best
// altars can reach (see measureMap).

export const MAPGEN = {
  width: 540,
  height: 680,
  pathWidth: 34,
  padRadius: 28,
  pads: 12,
  bounds: { x: [70, 470], y: [60, 620] }, // where the road may turn
  grid: 40, // turns snap to this
  run: [80, 400], // length of a straight run
  entryY: -20,
  exitY: 700,
  length: [1650, 1950], // on-map road length; the hand-made map has 1800
  corners: [5, 9],
  clearance: 130, // between road sections that are not neighbours: room for an altar in between
  padRoadGap: 62, // altar centre to road centre
  padSpacing: 100, // altar centre to altar centre
  padMargin: 40, // altar centre to the map edge
  reach: 150, // reference attack range for measuring altars (units have 115-185)
  counted: 10, // altars that count for difficulty: the most a player can field
  reachBand: [0.94, 1.06], // the counted altars' reach, relative to the hand-made map
  minPadReach: 0.25, // every altar reaches at least this share of the best altar's road (hand-made map: 0.30)
  attempts: 12000,
};

// Random road as corner points, from the entry above the map to the exit below it, or null if it got stuck.
function walkRoad(rng, opts) {
  const g = opts.grid;
  const [x0, x1] = opts.bounds.x;
  const [y0, y1] = opts.bounds.y;
  const pickIn = (lo, hi) => lo + g * Math.floor(rng() * (Math.floor((hi - lo) / g) + 1));
  const onMap = (a, b) => Math.abs(b[0] - a[0]) + Math.abs(Math.min(opts.height, Math.max(0, b[1])) - Math.min(opts.height, Math.max(0, a[1])));
  const segs = [];
  // A new run starts where the last one ended, so it only has to keep clear of the ones before that.
  const clear = (a, b) => segs.every(([c, d], i) => i === segs.length - 1 || segSegDist(a, b, c, d) >= opts.clearance);
  const lay = (a, b) => {
    segs.push([a, b]);
    path.push(b);
    length += onMap(a, b);
  };

  const path = [[pickIn(x0, x1), opts.entryY]];
  let length = 0;
  lay(path[0], [path[0][0], pickIn(y0, Math.min(y1, y0 + opts.run[1]))]);
  for (let runs = 0; runs < 30; runs++) {
    const p = path[path.length - 1];
    const horizontal = segs.length % 2 === 1; // runs alternate, starting with the one down from the entry
    if (!horizontal) {
      // Leave for the gate when the length is right.
      const exit = [p[0], opts.exitY];
      const total = length + onMap(p, exit);
      if (total > opts.length[1] + opts.run[1]) return null;
      if (total >= opts.length[0] && total <= opts.length[1] && rng() < 0.75 && clear(p, exit)) {
        lay(p, exit);
        return path;
      }
    }
    let next = null;
    for (let tries = 0; tries < 12 && !next; tries++) {
      const sign = horizontal ? (rng() < 0.5 ? -1 : 1) : rng() < 0.25 ? -1 : 1; // the road mostly heads down
      const len = pickIn(opts.run[0], opts.run[1]);
      const q = horizontal ? [p[0] + sign * len, p[1]] : [p[0], p[1] + sign * len];
      if (q[0] < x0 || q[0] > x1 || q[1] < y0 || q[1] > y1) continue;
      if (clear(p, q)) next = q;
    }
    if (!next) return null;
    lay(p, next);
  }
  return null;
}

function segDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
}

// Shortest distance between two axis-aligned segments (the road only runs straight across or down).
function segSegDist(a, b, c, d) {
  return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b), crosses(a, b, c, d) ? 0 : Infinity);
}

function crosses(a, b, c, d) {
  const h1 = a[1] === b[1];
  const h2 = c[1] === d[1];
  if (h1 === h2) return false;
  const [h, v] = h1 ? [[a, b], [c, d]] : [[c, d], [a, b]];
  const x = v[0][0];
  const y = h[0][1];
  return x >= Math.min(h[0][0], h[1][0]) && x <= Math.max(h[0][0], h[1][0]) && y >= Math.min(v[0][1], v[1][1]) && y <= Math.max(v[0][1], v[1][1]);
}

// Points along the part of the road that is on the map, every `step` map units.
function roadSamples(path, opts, step = 5) {
  const out = [];
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1];
    const [bx, by] = path[i];
    const len = Math.hypot(bx - ax, by - ay);
    for (let d = 0; d < len; d += step) {
      const x = ax + ((bx - ax) * d) / len;
      const y = ay + ((by - ay) * d) / len;
      if (y >= 0 && y <= opts.height) out.push([x, y]);
    }
  }
  return out;
}

function onMapLength(path, opts) {
  return roadSamples(path, opts, 1).length;
}

// Road length within `reach` of a point: how long an altar there keeps an enemy in range.
function reachAt(p, samples, reach, step = 5) {
  let n = 0;
  for (const s of samples) if ((s[0] - p[0]) ** 2 + (s[1] - p[1]) ** 2 <= reach * reach) n++;
  return n * step;
}

// Difficulty numbers of a map: road length, and the road the best `counted` altars reach.
export function measureMap(map, opts = MAPGEN) {
  const samples = roadSamples(map.path, opts);
  const perPad = map.pads.map((p) => reachAt(p, samples, opts.reach));
  const best = [...perPad].sort((a, b) => b - a);
  return {
    length: onMapLength(map.path, opts),
    reach: best.slice(0, opts.counted).reduce((sum, v) => sum + v, 0),
    perPad,
    corners: map.path.length - 2,
  };
}

// Altar order for a player who wants the most road in range: best altar first.
export function padsByReach(map, opts = MAPGEN) {
  const { perPad } = measureMap(map, opts);
  return perPad.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
}

function placePads(path, rng, opts) {
  const segs = path.slice(1).map((b, i) => [path[i], b]);
  const samples = roadSamples(path, opts);
  const candidates = [];
  for (let y = opts.padMargin; y <= opts.height - opts.padMargin; y += 10) {
    for (let x = opts.padMargin; x <= opts.width - opts.padMargin; x += 10) {
      const p = [x, y];
      if (segs.some(([a, b]) => segDist(p, a, b) < opts.padRoadGap)) continue;
      // A little noise so equal spots do not always resolve the same way.
      candidates.push({ p, value: reachAt(p, samples, opts.reach) + rng() * 4 });
    }
  }
  candidates.sort((a, b) => b.value - a.value);
  const pads = [];
  for (const { p } of candidates) {
    if (pads.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < opts.padSpacing)) continue;
    pads.push(p);
    if (pads.length === opts.pads) break;
  }
  return pads.length === opts.pads ? pads : null;
}

function roadOk(path, opts) {
  const corners = path.length - 2;
  if (corners < opts.corners[0] || corners > opts.corners[1]) return false;
  const length = onMapLength(path, opts);
  if (length < opts.length[0] || length > opts.length[1]) return false;
  const segs = path.slice(1).map((b, i) => [path[i], b]);
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 2; j < segs.length; j++) {
      if (segSegDist(segs[i][0], segs[i][1], segs[j][0], segs[j][1]) < opts.clearance) return false;
    }
  }
  return true;
}

// A new layout with the same fields as data/map.json, or null if none passed in `attempts` tries.
// `reference` is the hand-made map: generated maps keep its counted-altar reach within opts.reachBand.
export function generateMap(rng, reference, overrides = {}) {
  const opts = { ...MAPGEN, ...overrides };
  const target = measureMap(reference, opts).reach;
  for (let attempt = 0; attempt < opts.attempts; attempt++) {
    const path = walkRoad(rng, opts);
    if (!path || !roadOk(path, opts)) continue;
    const pads = placePads(path, rng, opts);
    if (!pads) continue;
    const map = { width: opts.width, height: opts.height, pathWidth: opts.pathWidth, padRadius: opts.padRadius, path, pads };
    const m = measureMap(map, opts);
    const ratio = m.reach / target;
    if (ratio < opts.reachBand[0] || ratio > opts.reachBand[1]) continue;
    if (Math.min(...m.perPad) < opts.minPadReach * Math.max(...m.perPad)) continue;
    return { ...map, attempts: attempt + 1 };
  }
  return null;
}
