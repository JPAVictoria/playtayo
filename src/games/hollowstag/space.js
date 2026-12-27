// Directions and distances on the ground. Yaw 0 looks along +z.
export const heading = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
export const gapOf = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const turnTo = (yaw, goal, max) => yaw + Math.max(-max, Math.min(max, wrap(goal - yaw)));
/** Position of `p` as seen by `ent`: [forward, right]. */
export function seen(ent, p) {
  const dx = p.x - ent.x;
  const dz = p.z - ent.z;
  const s = Math.sin(ent.yaw);
  const c = Math.cos(ent.yaw);
  return [dx * s + dz * c, -dx * c + dz * s];
}
export function thrustOf(ent, forward, right = 0) {
  const s = Math.sin(ent.yaw);
  const c = Math.cos(ent.yaw);
  ent.vx = s * forward - c * right;
  ent.vz = c * forward + s * right;
}
export function keepIn(ent, radius) {
  const d = Math.hypot(ent.x, ent.z);
  if (d > radius) {
    ent.x *= radius / d;
    ent.z *= radius / d;
  }
}
