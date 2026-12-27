import { SEA } from '../constants.js';
import { TRACK, project, smooth } from '../track.js';

// The island, shaped around the road: hills inside the loop, cliffs down to the sea outside.
const CELL = 5;
const X0 = -440;
const Z0 = -400;
const NX = 164;
const NZ = 150;

const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x, z) {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j].map((t) => t * t * (3 - 2 * t));
  const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
  const b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return a + (b - a) * v;
}
export const rough = (x, z) => noise(x / 46, z / 46) * 0.55 + noise(x / 19, z / 19) * 0.3 + noise(x / 8, z / 8) * 0.15;

const { main, short } = TRACK;
// The outer edge of the land, taking the cliff path where there is one.
const RIM = [...main.pts.filter((p) => p.s <= short.from), ...short.pts, ...main.pts.filter((p) => p.s >= short.to)];
function inland(x, z) {
  let inside = false;
  for (let i = 0, j = RIM.length - 1; i < RIM.length; j = i++) {
    const [a, b] = [RIM[i], RIM[j]];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

const HILLS = [[20, 105, 52, 62], [-95, 95, 34, 50], [-70, -110, 26, 48], [185, -70, 14, 40], [100, 60, 20, 45]];
const RIDGE = [-72, -205, 34, 62];
const bump = ([hx, hz, h, r], x, z) => h * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (r * r));
const lip = main.pts.find((p) => p.s >= main.gap.from);
const mid = (main.gap.to - main.gap.from) / 2;

/** Is this spot over the tunnel's roof? */
export function roofed(x, z, m = project(main, x, z)) {
  return m.s > main.tunnel.from && m.s < main.tunnel.to && Math.abs(m.lat) < 13;
}

export function shapeAt(x, z) {
  let sum = 0;
  let tight = 0;
  let wide = 0;
  let far = 0;
  let d = 1e9;
  let path = main;
  for (const p of TRACK.paths) {
    for (const q of p.pts) {
      const e = (q.x - x) ** 2 + (q.z - z) ** 2 + 0.5;
      const w = 1 / (e * e * e);
      sum += w;
      tight += (q.y) * w;
      wide += q.y / (e * e);
      far += 1 / (e * e);
      const r = Math.sqrt(e) - p.half;
      if (r < d) {
        d = r;
        path = p;
      }
    }
  }
  const road = tight / sum - 0.45;
  const n = rough(x, z);
  const m = project(main, x, z);
  const ridge = bump(RIDGE, x, z);
  const inside = inland(x, z);
  let h;
  if (inside) {
    let land = wide / far + (n - 0.42) * 22;
    for (const b of HILLS) land += bump(b, x, z) * (0.7 + n * 0.6);
    h = road + (land + ridge * 0.5 - road) * smooth(4.5, 42, d);
  } else {
    const run = (path === short ? 9 : 14) + n * 26 + ridge * 1.7;
    const k = smooth(path === short ? 1.6 : 4.5, 6 + run, d - (n - 0.5) * 3);
    h = road + (-14 - road) * k + ridge * smooth(6, 26, d) * (1 - smooth(50, 110, d)) + Math.sin(k * Math.PI) * (n - 0.5) * 16;
  }
  if (roofed(x, z, m)) h = Math.max(h, m.path.pts[m.i].y + 11 + ridge * 0.2 + n * 4);
  // The inlet under the jump.
  const along = m.s - main.gap.from - mid;
  if (Math.abs(along) < 60) {
    const cut = -7 + smooth(mid - 1.5, mid + 7 + n * 5, Math.abs(along)) * 60;
    const reach = smooth(70, 34, m.lat < 0 ? -m.lat : 0);
    if (h > cut) h += (cut - h) * reach;
  }
  // The harbour: low ground on both sides of the start.
  const quay = smooth(150, 100, Math.abs(x + 40)) * smooth(300, 290, z) * smooth(172, 196, z);
  if (z < 262) h += (4.3 - h) * quay * smooth(4, 9, d);
  else h += (-6 - h) * quay;
  return h;
}

export function makeTerrain() {
  const grid = new Float32Array((NX + 1) * (NZ + 1));
  const roof = new Uint8Array(grid.length);
  for (let j = 0; j <= NZ; j++) {
    for (let i = 0; i <= NX; i++) {
      const [x, z] = [X0 + i * CELL, Z0 + j * CELL];
      const k = j * (NX + 1) + i;
      grid[k] = shapeAt(x, z);
      const m = project(main, x, z);
      const near = m.s > main.tunnel.from - 14 && m.s < main.tunnel.to + 14 && Math.abs(m.lat) < 13;
      roof[k] = near ? (roofed(x, z, m) ? 2 : 1) : 0;
    }
  }
  const at = (x, z) => {
    const f = Math.min(NX - 1.001, Math.max(0, (x - X0) / CELL));
    const g = Math.min(NZ - 1.001, Math.max(0, (z - Z0) / CELL));
    const [i, j] = [Math.floor(f), Math.floor(g)];
    const [u, v] = [f - i, g - j];
    const q = (a, b) => grid[(j + b) * (NX + 1) + i + a];
    return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v;
  };
  const pos = [];
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) pos.push(X0 + i * CELL, grid[j * (NX + 1) + i], Z0 + j * CELL);
  const idx = [];
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i;
      const [b, c, d] = [a + 1, a + NX + 1, a + NX + 2];
      if (Math.max(grid[a], grid[b], grid[c], grid[d]) < SEA - 9) continue; // deep water
      const seen = [a, b, c, d].map((k) => roof[k]);
      if (seen.includes(1) && seen.includes(2)) continue; // the tunnel mouths
      idx.push(a, c, b, b, c, d);
    }
  }
  return { pos, idx, at, bounds: { x: X0, z: Z0, w: NX * CELL, d: NZ * CELL } };
}
