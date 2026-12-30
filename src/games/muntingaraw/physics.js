import { GRAVITY, RADIUS, STEP_UP } from './constants.js';

/** Moves a body through the boxes, sliding along them. Lands on tops. Returns the box landed on, if any. */
export function move(b, boxes, dt, bounds) {
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.x = Math.min(bounds.x1 - 0.35, Math.max(bounds.x0 + 0.35, b.x));
  b.z = Math.min(bounds.z1 - 0.35, Math.max(bounds.z0 + 0.35, b.z));
  let floor = 0;
  let under = null;
  for (const o of boxes) {
    if (b.x < o.x0 - RADIUS || b.x > o.x1 + RADIUS || b.z < o.z0 - RADIUS || b.z > o.z1 + RADIUS) continue;
    if (o.top <= b.y + STEP_UP) {
      const edge = 0.08;
      if (o.top > floor && b.x > o.x0 - edge && b.x < o.x1 + edge && b.z > o.z0 - edge && b.z < o.z1 + edge) {
        floor = o.top;
        under = o;
      }
      continue;
    }
    const nx = Math.min(o.x1, Math.max(o.x0, b.x));
    const nz = Math.min(o.z1, Math.max(o.z0, b.z));
    const dx = b.x - nx;
    const dz = b.z - nz;
    const d = Math.hypot(dx, dz);
    if (d >= RADIUS) continue;
    if (d > 1e-6) {
      b.x = nx + (dx / d) * RADIUS;
      b.z = nz + (dz / d) * RADIUS;
    } else {
      // Inside: leave by the nearest side.
      const out = [[o.x0 - RADIUS - b.x, 0], [o.x1 + RADIUS - b.x, 0], [0, o.z0 - RADIUS - b.z], [0, o.z1 + RADIUS - b.z]];
      const [ox, oz] = out.reduce((p, q) => (Math.abs(p[0] + p[1]) < Math.abs(q[0] + q[1]) ? p : q));
      b.x += ox;
      b.z += oz;
    }
  }
  const was = b.ground;
  b.vy -= GRAVITY * dt;
  b.y += b.vy * dt;
  b.ground = false;
  if (b.vy <= 0 && (b.y <= floor || (was && b.y - floor < STEP_UP))) {
    b.fell = was ? 0 : -b.vy;
    b.y = floor;
    b.vy = 0;
    b.ground = true;
    return under;
  }
  return null;
}

export const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
