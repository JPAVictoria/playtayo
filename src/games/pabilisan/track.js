// The course: a main loop and a cliff path that cuts one corner of it. Plain numbers, no
// Three.js, so the physics, the autopilot and the 3D view all read the same road.
//
// Directions: yaw 0 faces +z and grows to the left. "lat" is metres right of the centre line.
const GAPLEN = 24;
const RAMP = 28;
const EDGE = 2.2; // verge between the tarmac and the barrier
const SPACING = 2; // metres between samples

// x, height, z. Anticlockwise from above, starting along the harbour.
const MAIN = [
  [-130, 5, 226], [-60, 5, 234], [20, 5, 236], [110, 6, 226], [195, 10, 190], [240, 17, 115], [222, 24, 35], [262, 31, -45],
  [244, 38, -130], [180, 42, -163], [128, 44, -118], [150, 43, -50], [118, 41, 8], [66, 40, -14], [56, 38, -88], [14, 36, -160],
  [-70, 32, -188], [-160, 27, -176], [-216, 23, -128], [-190, 20, -72], [-142, 18, -30], [-156, 16, 18], [-222, 14, 42], [-250, 12, 88],
  [-243, 9, 145], [-222, 6, 192], [-182, 5, 218],
];
// Leaves and rejoins the main loop; the ends are placed on it exactly when built.
const SHORT = [[-240, 22, -88], [-250, 19, -42], [-248, 16.5, 4], [-240, 14.5, 36]];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function spline(points, closed) {
  const n = points.length;
  const at = (i) => (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]);
  const fine = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      fine.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
  }
  fine.push(closed ? fine[0] : points[n - 1]);
  // Walk along it at an even pace.
  const len = [0];
  for (let i = 1; i < fine.length; i++) len.push(len[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][2] - fine[i - 1][2]));
  const total = len[len.length - 1];
  const count = Math.round(total / SPACING);
  const out = [];
  let j = 0;
  for (let i = 0; i < count + (closed ? 0 : 1); i++) {
    const s = (total * i) / count;
    while (j < len.length - 2 && len[j + 1] < s) j++;
    const k = (s - len[j]) / (len[j + 1] - len[j] || 1);
    const [p, q] = [fine[j], fine[j + 1]];
    out.push({ s, x: p[0] + (q[0] - p[0]) * k, y: p[1] + (q[1] - p[1]) * k, z: p[2] + (q[2] - p[2]) * k });
  }
  return { pts: out, len: total, ds: total / count, closed };
}

// Heading, bend and banking at each sample.
function shape(path) {
  const { pts, closed } = path;
  const n = pts.length;
  const at = (i) => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)];
  pts.forEach((p, i) => {
    const [a, b] = [at(i - 1), at(i + 1)];
    p.yaw = Math.atan2(b.x - a.x, b.z - a.z);
  });
  pts.forEach((p, i) => {
    p.bend = wrapAngle(at(i + 3).yaw - at(i - 3).yaw) / (6 * path.ds);
  });
  pts.forEach((p, i) => {
    let sum = 0;
    for (let k = -8; k <= 8; k++) sum += at(i + k).bend;
    p.bank = path.half > 4 ? clamp((sum / 17) * 5, -0.11, 0.11) : 0;
    p.rx = -Math.cos(p.yaw); // unit vector to the right
    p.rz = Math.sin(p.yaw);
  });
}

function build() {
  const main = spline(MAIN, true);
  main.half = 7;
  main.id = 'main';
  shape(main);

  const near = (x, z) => main.pts.reduce((best, p) => ((p.x - x) ** 2 + (p.z - z) ** 2 < (best.x - x) ** 2 + (best.z - z) ** 2 ? p : best));
  const from = near(-216, -128);
  const to = near(-242, 70);
  const lead = (p, d) => [p.x + Math.sin(p.yaw) * d, p.y, p.z + Math.cos(p.yaw) * d];
  const short = spline([lead(from, 0), lead(from, 12), ...SHORT, lead(to, -9), lead(to, 0)], false);
  short.half = 3.6;
  short.id = 'short';
  short.from = from.s;
  short.to = to.s;
  shape(short);

  // The jump: a ramp, a gap over the inlet, and a road that carries on lower down.
  const lip = near(-248, 104).s;
  main.gap = { from: lip, to: lip + GAPLEN };
  for (const p of main.pts) {
    const d = lip - p.s;
    if (d >= -0.01 && d < RAMP) p.y += 3 * (1 - d / RAMP) ** 2;
  }
  // The tunnel through the ridge.
  main.tunnel = { from: near(-14, -174).s, to: near(-128, -186).s };

  const track = { main, short, len: main.len, paths: [main, short] };
  // Where the two roads overlap, the path takes the height of the main road.
  for (const p of short.pts) {
    const m = project(main, p.x, p.z);
    const k = 1 - smooth(main.half + 1, main.half + 20, Math.abs(m.lat));
    p.y += (heightOn(main, m.s, m.lat) - p.y) * k;
  }
  // Barriers stand everywhere except across a junction or beside the drop.
  for (const path of track.paths) {
    const other = path === main ? short : main;
    for (const p of path.pts) {
      p.wall = [-1, 1].map((side) => {
        const e = (path.half + EDGE) * side;
        const o = project(other, p.x + p.rx * e, p.z + p.rz * e);
        const joined = o.over < 0.4 && !o.end;
        const drop = path === short && side === 1;
        const air = path === main && p.s > lip - 0.5 && p.s < lip + GAPLEN;
        return !joined && !drop && !air;
      });
    }
  }
  return track;
}

/** Nearest place on a path. hint: a sample index to search around, or -1 for everywhere. */
export function project(path, x, z, hint = -1) {
  const { pts, closed, ds } = path;
  const n = pts.length;
  let best = 0;
  let bd = Infinity;
  const look = (i) => {
    const p = pts[i];
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  };
  if (hint < 0) for (let i = 0; i < n; i++) look(i);
  else for (let k = -10; k <= 10; k++) look(closed ? (hint + k + n) % n : clamp(hint + k, 0, n - 1));
  const p = pts[best];
  const along = (x - p.x) * Math.sin(p.yaw) + (z - p.z) * Math.cos(p.yaw);
  const lat = (x - p.x) * p.rx + (z - p.z) * p.rz;
  let s = p.s + along;
  const end = !closed && (s < -ds || s > path.len + ds); // past either end of the cliff path
  s = closed ? (s + path.len) % path.len : clamp(s, 0, path.len);
  return { path, i: best, s, lat, end, over: Math.abs(lat) - path.half - EDGE };
}

/** Values between samples. */
export function sample(path, s) {
  const { pts, ds, closed } = path;
  const n = pts.length;
  const f = s / ds;
  const i = Math.floor(f);
  const a = pts[closed ? ((i % n) + n) % n : clamp(i, 0, n - 1)];
  const b = pts[closed ? (((i + 1) % n) + n) % n : clamp(i + 1, 0, n - 1)];
  const k = f - i;
  const mix = (u, v) => u + (v - u) * k;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z), yaw: a.yaw + wrapAngle(b.yaw - a.yaw) * k, bank: mix(a.bank, b.bank), bend: mix(a.bend, b.bend) };
}

export function heightOn(path, s, lat) {
  const p = sample(path, s);
  return p.y + clamp(lat, -path.half - EDGE, path.half + EDGE) * p.bank;
}

export const inGap = (s) => s > TRACK.main.gap.from && s < TRACK.main.gap.to;
export const inTunnel = (s) => s > TRACK.main.tunnel.from && s < TRACK.main.tunnel.to;

/** Which road a point belongs to. hints: { main, short } sample indices, updated in place. */
export function locate(x, z, hints) {
  const m = project(TRACK.main, x, z, hints.main);
  hints.main = m.i;
  const c = project(TRACK.short, x, z, hints.short);
  hints.short = c.i;
  if (!c.end && m.over > 0 && c.over < m.over) return c;
  return m;
}

/** Height of the ground, or -Infinity over the inlet or past the cliff edge. */
export function groundAt(at) {
  if (at.path.id === 'main') return inGap(at.s) ? -Infinity : heightOn(at.path, at.s, at.lat);
  return at.lat > at.path.half + 0.9 ? -Infinity : heightOn(at.path, at.s, at.lat);
}

/** Distance round the lap, whichever road you are on. */
export function lapPlace(at) {
  if (at.path.id === 'main') return at.s;
  return at.path.from + (at.s / at.path.len) * (at.path.to - at.path.from);
}

export const TRACK = build();
