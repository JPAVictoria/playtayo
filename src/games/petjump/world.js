import { makeRng } from './rng.js';
import { VIEW_W, GAP_DX, GAP_DY } from './constants.js';

const MIN_DY = 70;
export const PLAT_H = 14;

// Edge-to-edge horizontal distance between two spans (0 if they overlap).
export function edgeGap(ax, aw, bx, bw) {
  return Math.max(0, bx - (ax + aw), ax - (bx + bw));
}

// Left-edge positions to test: a moving log is checked at both ends of its swing.
function positions(p) {
  return p.type === 'log' ? [p.base - p.amp, p.base + p.amp] : [p.x];
}

// Largest horizontal gap between two platforms over all their positions.
export function worstGap(a, b) {
  let g = 0;
  for (const xa of positions(a)) {
    for (const xb of positions(b)) g = Math.max(g, edgeGap(xa, a.w, xb, b.w));
  }
  return g;
}

/**
 * Build the start of a seeded world. Both players share one world object, so the
 * layout is identical for both.
 * opts.limit: height of the nest (Time Race). Omit for an endless tree.
 * opts.shrinkFrom: height where branches start getting narrower (Last One Standing).
 * opts.cap: stop generating at this height, for small arena trees.
 * opts.sky: { from, to, span } time of day at the ground and at height `span`.
 * opts.plainLanterns: false hides the decorative lanterns.
 */
export function makeWorld(seed, opts = {}) {
  const ground = { type: 'ground', x: 0, w: VIEW_W, y: 0 };
  const world = {
    seed,
    rng: makeRng(seed),
    platforms: [ground],
    movers: [],
    vines: [],
    last: ground,
    count: 0,
    limit: opts.limit ?? Infinity,
    shrinkFrom: opts.shrinkFrom ?? Infinity,
    nest: null,
    cap: opts.cap ?? Infinity,
    sky: opts.sky ?? { from: 0, to: 1, span: 6000 },
    plainLanterns: opts.plainLanterns ?? true,
  };
  extend(world, 1800);
  return world;
}

// Generate platforms until the chain reaches `toY` (or the nest).
export function extend(world, toY) {
  while (world.last.y < Math.min(toY, world.cap) && !world.nest) {
    if (world.last.y + GAP_DY >= world.limit) addNest(world);
    else addNext(world);
  }
}

function widthScale(world, y) {
  if (y <= world.shrinkFrom) return 1;
  return Math.max(0.55, 1 - (y - world.shrinkFrom) / 12000);
}

// Try random x positions until one is within reach of `from`.
function place(world, cand, from, accept) {
  const r = world.rng;
  for (let tries = 0; tries < 60; tries++) {
    cand.x = r() * (VIEW_W - cand.w);
    if (cand.type === 'log') {
      cand.base = cand.x;
      cand.amp = Math.min(cand.wantAmp, cand.x, VIEW_W - cand.w - cand.x);
      if (cand.amp < 30) continue;
    }
    if (worstGap(from, cand) <= GAP_DX && accept(cand, tries)) return true;
  }
  return false;
}

function addNext(world) {
  const r = world.rng;
  const prev = world.last;
  const n = ++world.count;
  const dy = MIN_DY + r() * (GAP_DY - MIN_DY);
  const y = prev.y + dy;

  const roll = r();
  let type = 'branch';
  if (n > 4 && prev.type !== 'log' && roll < 0.14) type = 'log';
  else if (n > 3 && roll < 0.3) type = 'leaf';

  const scale = widthScale(world, y);
  let plat = {
    type,
    y,
    w: (type === 'log' ? 120 : 100 + r() * 80) * scale,
    x: 0,
    from: prev,
  };
  if (type === 'log') {
    plat.wantAmp = 50 + r() * 70;
    plat.speed = 0.8 + r() * 0.6;
    plat.phase = r() * Math.PI * 2;
    plat.dx = 0;
  }

  const prevCenter = prev.type === 'ground' ? -999 : prev.x + prev.w / 2;
  const ok = place(world, plat, prev, (c, tries) => {
    // Prefer a zig-zag so the climb isn't a straight ladder.
    return tries > 30 || Math.abs(c.x + c.w / 2 - prevCenter) > 70;
  });
  if (!ok) {
    // Fallback: a plain branch right above the previous one (gap 0, always reachable).
    const prevX = prev.type === 'log' ? prev.base : prev.x; // a log's swing is centred on base
    const center = prev.type === 'ground' ? VIEW_W / 2 : prevX + prev.w / 2;
    plat = { type: 'branch', y, w: 120 * scale, from: prev };
    plat.x = Math.min(VIEW_W - plat.w, Math.max(0, center - plat.w / 2));
  }

  world.platforms.push(plat);
  if (plat.type === 'log') {
    plat.x = plat.base + Math.sin(plat.phase) * plat.amp;
    world.movers.push(plat);
  }

  // Side branch, reachable from `prev`, off to one side of the main path.
  if (n > 1 && r() < 0.4) {
    const sy = Math.min(prev.y + GAP_DY, Math.max(prev.y + 30, y + (r() - 0.5) * 40));
    const side = { type: r() < 0.25 ? 'leaf' : 'branch', y: sy, w: (80 + r() * 50) * scale, x: 0, from: prev, side: true };
    const placed = place(world, side, prev, (c) => worstGap(plat, c) >= 40);
    if (placed) world.platforms.push(side);
  }

  // Vine for the Monkey: hangs from just above this platform down past the ones below.
  if (n > 5 && plat.type !== 'log' && r() < 0.14) {
    world.vines.push({
      x: plat.x + plat.w * (0.3 + 0.4 * r()),
      top: y + 40,
      bottom: Math.max(8, y - 260 - r() * 140),
    });
  }

  world.last = plat;
}

function addNest(world) {
  const prev = world.last;
  const nest = { type: 'nest', y: prev.y + 80, w: 170, x: 0, from: prev };
  const center = prev.x + prev.w / 2;
  nest.x = Math.min(VIEW_W - nest.w, Math.max(0, center - nest.w / 2));
  world.platforms.push(nest);
  world.nest = nest;
  world.last = nest;
}

// Move logs. Each log records how far it moved this step so riders move with it.
export function updateMovers(world, t) {
  for (const p of world.movers) {
    const x = p.base + Math.sin(t * p.speed + p.phase) * p.amp;
    p.dx = x - p.x;
    p.x = x;
  }
}
