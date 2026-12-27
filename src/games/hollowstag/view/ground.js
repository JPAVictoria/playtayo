// The lie of the land: a flat clearing in a hollow, rising into the trees.
const smooth = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
export function ground(x, z) {
  const r = Math.hypot(x, z);
  if (r < 14) return 0;
  // Level ground leads up to the keep's gate.
  const road = z < -12 ? 1 - smooth(9, 19, Math.abs(x)) : 0;
  const lumps = Math.sin(x * 0.21 + 1) * Math.cos(z * 0.18) * 0.7 + Math.sin(x * 0.07 - z * 0.09) * 1.4 + Math.sin(x * 0.5 + z * 0.43) * 0.16;
  return (smooth(14, 30, r) * (1.2 + lumps) + smooth(26, 60, r) * 3.4) * (1 - road * 0.9);
}
