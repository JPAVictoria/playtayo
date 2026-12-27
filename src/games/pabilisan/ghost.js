import { wrapAngle } from './track.js';

// A recorded run: five numbers ten times a second (x, y, z, yaw, distance).
const RATE = 10;
const round = (v) => Math.round(v * 100) / 100;

export const record = (trace, car, time) => {
  if (time * RATE >= trace.length / 5) trace.push(round(car.x), round(car.y), round(car.z), round(wrapAngle(car.yaw)), round(car.total));
};

export function makeGhost(best) {
  return { kind: best.kind, paint: best.paint, trace: best.trace, pose: null, mark: 0 };
}

/** Moves the ghost to where it was at this time, relative to the car chasing it. */
export function stepGhost(ghost, time, car) {
  const { trace } = ghost;
  const n = trace.length / 5;
  const f = Math.max(0, time * RATE);
  const i = Math.floor(f);
  if (i >= n - 1) {
    ghost.pose = null;
    return;
  }
  const k = f - i;
  const v = (j) => trace[i * 5 + j] + (trace[(i + 1) * 5 + j] - trace[i * 5 + j]) * k;
  const yaw = trace[i * 5 + 3] + wrapAngle(trace[(i + 1) * 5 + 3] - trace[i * 5 + 3]) * k;
  const [x, y, z] = [v(0), v(1), v(2)];
  ghost.pose = { x, y, z, yaw, spin: f, gap: Math.hypot(x - car.x, z - car.z) };
}

/** Seconds ahead (negative) or behind (positive) the ghost at the same place on the road. */
export function split(ghost, time, car) {
  const { trace } = ghost;
  const n = trace.length / 5;
  while (ghost.mark < n - 1 && trace[(ghost.mark + 1) * 5 + 4] < car.total) ghost.mark++;
  const [a, b] = [trace[ghost.mark * 5 + 4], trace[Math.min(n - 1, ghost.mark + 1) * 5 + 4]];
  const k = b > a ? Math.min(1, Math.max(0, (car.total - a) / (b - a))) : 0;
  return time - (ghost.mark + k) / RATE;
}
