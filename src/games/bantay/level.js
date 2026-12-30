import { EDGE, HANGAR } from './constants.js';

// The depot: everything solid is an upright box, so bullets, feet and bots share one simple world.
// view/world.js dresses the same lists in real shapes.
export const CONTAINER = { l: 6.06, w: 2.44, h: 2.59 };

// [x, z, turned a quarter?, level, paint]
export const CONTAINERS = [
  [-20, -14, 0, 0, '#7a3426'], [-19.4, -14, 0, 1, '#2f4a55'], [-24, -2, 1, 0, '#55602f'], [-17.6, 12.5, 0, 0, '#2f4a55'], [-26, 14.6, 1, 0, '#8a5a24'],
  [20, 13, 0, 0, '#55602f'], [20.5, 13, 0, 1, '#7a3426'], [25, 1, 1, 0, '#2f4a55'], [17.6, -13, 1, 0, '#8a5a24'], [25, -17, 0, 0, '#7a3426'],
  [-4, -17, 0, 0, '#55602f'], [3.5, 17, 0, 0, '#7a3426'],
].map(([x, z, turned, level, paint]) => ({ x, z, turned: !!turned, level, paint }));

// Sandbag walls: [x, z, length, turned?]
export const SANDBAGS = [[-15.6, -4.6, 3, 1], [15.8, 5.4, 3, 1], [-9, 14.4, 3.2, 0], [9.6, -14.6, 3.2, 0], [0, 6.2, 3, 0], [20, -3.6, 3, 0], [-20, 5.6, 3, 0]].map(([x, z, len, turned]) => ({ x, z, len, turned: !!turned }));

// Concrete barriers: [x, z, turned?]
export const BARRIERS = [[-14.5, 3, 1], [14.6, -2.6, 1], [-12.5, -13, 0], [-10.9, -13, 0], [12.4, 14, 0], [10.8, 14, 0], [-28, -9, 0], [28, 8, 0], [16, 19, 1], [-15, -19.6, 1], [3, -12.4, 0], [-2.6, 12.4, 0]].map(([x, z, turned]) => ({ x, z, turned: !!turned }));

// Stacks of timber crates: [x, z, half width, half depth, height]
export const STACKS = [[-7.6, 2.2, 0.95, 0.95, 1.3], [-6, 3.8, 0.7, 0.7, 0.9], [4.4, -2.4, 1.1, 0.8, 1.3], [8.6, 4.6, 0.95, 0.95, 1.9], [-20.6, -11.7, 0.8, 0.8, 1.3], [20.6, 10.7, 0.8, 0.8, 1.3], [-22.2, -11.6, 0.6, 0.6, 0.65], [22.2, 10.8, 0.6, 0.6, 0.65], [-2.2, -3.6, 0.7, 0.7, 0.9], [27, -9, 0.9, 0.9, 1.3]].map(([x, z, hx, hz, h]) => ({ x, z, hx, hz, h }));

// Things that stand about: [name, x, z, yaw, half x, half z, height]
export const PROPS = [
  ['covered_car', 1.6, 1.6, 1.2, 1.9, 1.3, 1.4], ['old_military_compressor', -9.6, -3.4, 0.4, 0.6, 0.85, 1.15], ['portable_generator', 10.4, -4.6, 0, 0.5, 0.4, 0.62],
  ['portable_generator', -27.4, -17.4, 0.5, 0.5, 0.45, 0.62], ['portable_generator', 27.2, 17.6, 3.5, 0.5, 0.45, 0.62],
].map(([name, x, z, yaw, hx, hz, h]) => ({ name, x, z, yaw, hx, hz, h }));

export const BARRELS = [[-17.5, -9.8], [-16.8, -9.5], [14.2, 9.6], [-10.6, 7.6], [10.9, 7.4], [6.4, -7.9], [23.2, -6.4], [23.8, -5.8], [-23, 8.6], [-1.6, 18.6], [1, -19.2], [-28.4, 3.6]];
export const FIRES = [[-13.4, 17.6], [13.8, -18.4]]; // burning drums
export const SUPPLY = [[1.6, 8.2], [-14, -20.6], [13.6, 20.8]]; // ammo crates
export const CATWALK = { x0: -4, x1: 11.7, z0: -8.7, z1: -7, y: 3 };
export const LAMPS = [[-6, 0], [0.5, 0], [7, 0]]; // hanging in the hangar
export const TOWERS = [{ x: -28, z: -20 }, { x: 28, z: 20 }];
export const SPAWNS = [[-28, -5], [28, -11.5], [-28.4, 19.6], [28, 13], [-9, -20.4], [10, 20.4], [-24, 20], [22, -20.6]];

// Hangar walls as [along x?, fixed, from, to], with doorways left out.
export const WALLS = [
  [0, -HANGAR.x, -9, -3.6], [0, -HANGAR.x, 3.6, 9], [0, HANGAR.x, -9, -3.6], [0, HANGAR.x, 3.6, 9],
  [1, -HANGAR.z, -12, 5], [1, -HANGAR.z, 9, 12], [1, HANGAR.z, -12, -10], [1, HANGAR.z, -6, 3], [1, HANGAR.z, 7, 12],
].map(([alongX, at, from, to]) => ({ alongX: !!alongX, at, from, to }));
export const DOOR = 3.6; // height of the doorways

const box = (x0, x1, y0, y1, z0, z1, kind) => ({ x0, x1, y0, y1, z0, z1, kind });
const around = (x, z, hx, hz, y0, y1, kind) => box(x - hx, x + hx, y0, y1, z - hz, z + hz, kind);

export const BOXES = [];
for (const c of CONTAINERS) {
  const [hx, hz] = c.turned ? [CONTAINER.w / 2, CONTAINER.l / 2] : [CONTAINER.l / 2, CONTAINER.w / 2];
  BOXES.push(around(c.x, c.z, hx, hz, c.level * CONTAINER.h, (c.level + 1) * CONTAINER.h, 'metal'));
}
for (const s of SANDBAGS) BOXES.push(around(s.x, s.z, s.turned ? 0.36 : s.len / 2, s.turned ? s.len / 2 : 0.36, 0, 1.02, 'sand'));
for (const b of BARRIERS) BOXES.push(around(b.x, b.z, b.turned ? 0.22 : 0.79, b.turned ? 0.79 : 0.22, 0, 1.1, 'stone'));
for (const s of STACKS) BOXES.push(around(s.x, s.z, s.hx, s.hz, 0, s.h, 'wood'));
for (const p of PROPS) BOXES.push(around(p.x, p.z, p.hx, p.hz, 0, p.h, 'metal'));
for (const [x, z] of FIRES) BOXES.push(around(x, z, 0.3, 0.3, 0, 0.9, 'metal'));
for (const t of TOWERS) BOXES.push(around(t.x, t.z, 0.35, 0.35, 0, 9, 'metal'));
for (const w of WALLS) {
  BOXES.push(w.alongX ? box(w.from, w.to, 0, HANGAR.eave, w.at - 0.12, w.at + 0.12, 'metal') : box(w.at - 0.12, w.at + 0.12, 0, HANGAR.eave, w.from, w.to, 'metal'));
}
// Above the doors.
BOXES.push(box(-12, 12, DOOR, HANGAR.eave, -9.12, -8.88, 'metal'), box(-12, 12, DOOR, HANGAR.eave, 8.88, 9.12, 'metal'));
BOXES.push(box(-12.12, -11.88, DOOR + 0.8, HANGAR.eave, -9, 9, 'metal'), box(11.88, 12.12, DOOR + 0.8, HANGAR.eave, -9, 9, 'metal'));
// Catwalk, its rail, and the stairs up to it.
BOXES.push(box(CATWALK.x0, CATWALK.x1, CATWALK.y - 0.14, CATWALK.y, CATWALK.z0, CATWALK.z1, 'metal'));
BOXES.push({ ...box(CATWALK.x0, CATWALK.x1, CATWALK.y, CATWALK.y + 0.95, CATWALK.z1 - 0.05, CATWALK.z1 + 0.03, 'metal'), open: true });
export const STAIRS = Array.from({ length: 10 }, (_, i) => box(CATWALK.x0 - 5 + i * 0.5, CATWALK.x0 - 4.5 + i * 0.5, 0, (i + 1) * 0.3, CATWALK.z0, CATWALK.z1, 'metal'));
BOXES.push(...STAIRS);
// The perimeter.
BOXES.push(box(-EDGE.x - 1, -EDGE.x, 0, 4.2, -EDGE.z - 1, EDGE.z + 1, 'stone'), box(EDGE.x, EDGE.x + 1, 0, 4.2, -EDGE.z - 1, EDGE.z + 1, 'stone'));
BOXES.push(box(-EDGE.x - 1, EDGE.x + 1, 0, 4.2, -EDGE.z - 1, -EDGE.z, 'stone'), box(-EDGE.x - 1, EDGE.x + 1, 0, 4.2, EDGE.z, EDGE.z + 1, 'stone'));

/** Is a point under the hangar roof? */
export const indoors = (x, z) => Math.abs(x) < HANGAR.x && Math.abs(z) < HANGAR.z;

// ---- Rays ----

/** First solid thing along a ray, or null. Direction must be unit length. */
export function cast(ox, oy, oz, dx, dy, dz, max = 200) {
  let best = max;
  let hit = null;
  let axis = 0;
  if (dy < 0) {
    const t = -oy / dy;
    if (t >= 0 && t < best) {
      best = t;
      hit = { kind: 'water' };
      axis = 1;
    }
  }
  const o = [ox, oy, oz];
  const d = [dx, dy, dz];
  for (const b of BOXES) {
    if (b.open) continue;
    let near = 0;
    let far = best;
    let ax = -1;
    const lo = [b.x0, b.y0, b.z0];
    const hi = [b.x1, b.y1, b.z1];
    for (let i = 0; i < 3 && near <= far; i++) {
      if (Math.abs(d[i]) < 1e-9) {
        if (o[i] < lo[i] || o[i] > hi[i]) near = Infinity;
        continue;
      }
      let a = (lo[i] - o[i]) / d[i];
      let c = (hi[i] - o[i]) / d[i];
      if (a > c) [a, c] = [c, a];
      if (a > near) {
        near = a;
        ax = i;
      }
      far = Math.min(far, c);
    }
    if (near <= far && near < best && ax >= 0) {
      best = near;
      hit = b;
      axis = ax;
    }
  }
  if (!hit) return null;
  const n = [0, 0, 0];
  n[axis] = d[axis] > 0 ? -1 : 1;
  return { t: best, kind: hit.kind, n, x: ox + dx * best, y: oy + dy * best, z: oz + dz * best };
}

/** Can you see from one point to another? */
export function clear(ax, ay, az, bx, by, bz) {
  const d = Math.hypot(bx - ax, by - ay, bz - az) || 1e-6;
  const h = cast(ax, ay, az, (bx - ax) / d, (by - ay) / d, (bz - az) / d, d);
  return !h || h.t >= d - 0.02;
}

// ---- Bodies ----

const STEP_UP = 0.36;

/** Slide a standing body (x, y, z, r, h) by dx, dz, climbing low steps. */
export function slide(b, dx, dz) {
  const blocked = (x, y, z) => BOXES.some((k) => x + b.r > k.x0 && x - b.r < k.x1 && z + b.r > k.z0 && z - b.r < k.z1 && y + 0.02 < k.y1 && y + b.h > k.y0);
  const attempt = (nx, nz) => {
    if (!blocked(nx, b.y, nz)) {
      b.x = nx;
      b.z = nz;
      return true;
    }
    if (b.ground && !blocked(nx, b.y + STEP_UP, nz)) {
      b.x = nx;
      b.z = nz;
      const f = floorAt(b);
      if (f > b.y) {
        b.lift = (b.lift ?? 0) + f - b.y; // the eyes catch up smoothly
        b.y = f;
      }
      return true;
    }
    return false;
  };
  if (dx) attempt(b.x + dx, b.z);
  if (dz) attempt(b.x, b.z + dz);
}

/** The highest thing under a body's feet. */
export function floorAt(b) {
  let f = 0;
  for (const k of BOXES) {
    if (b.x + b.r > k.x0 && b.x - b.r < k.x1 && b.z + b.r > k.z0 && b.z - b.r < k.z1 && k.y1 <= b.y + STEP_UP + 0.02 && k.y1 > f) f = k.y1;
  }
  return f;
}

/** Room overhead, for jumping and standing up. */
export function headroom(b) {
  let c = 99;
  for (const k of BOXES) if (b.x + b.r > k.x0 && b.x - b.r < k.x1 && b.z + b.r > k.z0 && b.z - b.r < k.z1 && k.y0 > b.y + 0.4 && k.y0 < c) c = k.y0;
  return c - b.y;
}

// ---- Paths for the bots: a grid of the ground, searched breadth-first with costs ----

const CELL = 0.75;
const COLS = Math.round((EDGE.x * 2) / CELL);
const ROWS = Math.round((EDGE.z * 2) / CELL);
const walk = new Uint8Array(COLS * ROWS);
const cx = (i) => -EDGE.x + ((i % COLS) + 0.5) * CELL;
const cz = (i) => -EDGE.z + (Math.floor(i / COLS) + 0.5) * CELL;
const solid = BOXES.concat(BARRELS.map(([x, z]) => around(x, z, 0.28, 0.28, 0, 0.9, 'metal')));
for (let i = 0; i < walk.length; i++) {
  const x = cx(i);
  const z = cz(i);
  walk[i] = solid.some((k) => k.y0 < 1.9 && k.y1 > 0.2 && x + 0.42 > k.x0 && x - 0.42 < k.x1 && z + 0.42 > k.z0 && z - 0.42 < k.z1) ? 0 : 1;
}
const cellOf = (x, z) => {
  const c = Math.max(0, Math.min(COLS - 1, Math.floor((x + EDGE.x) / CELL)));
  const r = Math.max(0, Math.min(ROWS - 1, Math.floor((z + EDGE.z) / CELL)));
  return r * COLS + c;
};

/** The nearest open cell to a point. */
function openCell(x, z) {
  const at = cellOf(x, z);
  if (walk[at]) return at;
  let best = -1;
  let d = Infinity;
  for (let i = 0; i < walk.length; i++) {
    if (!walk[i]) continue;
    const k = (cx(i) - x) ** 2 + (cz(i) - z) ** 2;
    if (k < d) {
      d = k;
      best = i;
    }
  }
  return best;
}

const AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];

/** Points to walk through from one place to another. `shy` costs extra near that point. */
export function pathTo(x0, z0, x1, z1, shy = null) {
  const start = openCell(x0, z0);
  const goal = openCell(x1, z1);
  const cost = new Float32Array(walk.length).fill(Infinity);
  const from = new Int32Array(walk.length).fill(-1);
  const heap = [[0, start]];
  cost[start] = 0;
  const guess = (i) => Math.hypot(cx(i) - cx(goal), cz(i) - cz(goal)) / CELL;
  while (heap.length) {
    // Small binary heap, smallest first.
    const [, i] = heap[0];
    const last = heap.pop();
    if (heap.length) {
      let k = 0;
      heap[0] = last;
      for (;;) {
        const l = k * 2 + 1;
        let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1;
        if (m === k) break;
        [heap[k], heap[m]] = [heap[m], heap[k]];
        k = m;
      }
    }
    if (i === goal) break;
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    for (const [dc, dr, w] of AROUND) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
      const n = nr * COLS + nc;
      if (!walk[n] || (dc && dr && (!walk[r * COLS + nc] || !walk[nr * COLS + c]))) continue;
      const fear = shy ? Math.max(0, 9 - Math.hypot(cx(n) - shy.x, cz(n) - shy.z)) * 0.35 : 0;
      const g = cost[i] + w * (1 + fear);
      if (g >= cost[n]) continue;
      cost[n] = g;
      from[n] = i;
      let k = heap.push([g + guess(n), n]) - 1;
      while (k && heap[(k - 1) >> 1][0] > heap[k][0]) {
        [heap[k], heap[(k - 1) >> 1]] = [heap[(k - 1) >> 1], heap[k]];
        k = (k - 1) >> 1;
      }
    }
  }
  const out = [];
  for (let i = goal; i >= 0 && i !== start; i = from[i]) out.push([cx(i), cz(i)]);
  return out.reverse();
}

/** Can a bot walk straight between two points? */
export function straight(x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3);
  for (let i = 0; i <= n; i++) if (!walk[cellOf(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)]) return false;
  return true;
}

// Places to shelter: open cells beside something solid.
export const COVER = [];
for (let i = 0; i < walk.length; i++) {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  if (!walk[i] || c < 1 || r < 1 || c >= COLS - 1 || r >= ROWS - 1) continue;
  if ([i - 1, i + 1, i - COLS, i + COLS].some((n) => !walk[n]) && (c + r) % 2 === 0) COVER.push([cx(i), cz(i)]);
}

/** Every open cell must connect, and every spawn must be open. Used by the dev checks. */
export function checkLevel() {
  const bad = SPAWNS.filter(([x, z]) => !walk[cellOf(x, z)]);
  const cut = SPAWNS.filter(([x, z]) => pathTo(x, z, 0, 4).length < 3);
  return { bad, cut, cover: COVER.length };
}
