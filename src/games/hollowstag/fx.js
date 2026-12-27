// Particles as plain data; view/effects.js draws them.
const rnd = (a, b) => a + Math.random() * (b - a);

export const makeFx = () => ({ bits: [], stars: [] });

// `lit` bits glow; the rest are matter: dirt, blood, dust, leaves.
const KINDS = {
  spark: { lit: true, color: [1, 0.78, 0.42], speed: [3, 12], size: [0.02, 0.055], life: [0.15, 0.5], g: -13 },
  gold: { lit: true, color: [1, 0.72, 0.32], speed: [0.4, 3], size: [0.03, 0.07], life: [0.6, 1.4], g: 2 },
  ember: { lit: true, color: [1, 0.4, 0.1], speed: [1, 7], size: [0.025, 0.07], life: [0.7, 2.2], g: 1.6 },
  soul: { lit: true, color: [1, 0.5, 0.2], speed: [2, 6], size: [0.03, 0.07], life: [0.3, 0.7], g: 2 },
  blood: { color: [0.07, 0.004, 0.004], speed: [1.5, 6], size: [0.012, 0.045], life: [0.3, 0.7], g: -15 },
  dirt: { color: [0.09, 0.065, 0.04], speed: [1.5, 6], size: [0.03, 0.09], life: [0.4, 0.9], g: -14 },
};

/** dir: a yaw to spray toward, or null for every way at once. */
export function burst(fx, p, y, kind, n, dir = null) {
  const k = KINDS[kind];
  for (let i = 0; i < n; i++) {
    const a = dir === null ? rnd(0, 6.28) : dir + rnd(-0.8, 0.8);
    const up = kind === 'dirt' ? rnd(0.5, 1.3) : rnd(-0.6, 0.9);
    const v = rnd(...k.speed);
    const life = rnd(...k.life);
    fx.bits.push({ kind, lit: k.lit, x: p.x + rnd(-0.15, 0.15), y: y + rnd(-0.2, 0.2), z: p.z + rnd(-0.15, 0.15), vx: Math.sin(a) * v * Math.cos(up), vy: Math.sin(up) * v, vz: Math.cos(a) * v * Math.cos(up), r: rnd(...k.size), life, full: life, g: k.g, color: k.color });
  }
}

/** Dust and kicked-up leaves. */
export function kick(fx, p, n) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28);
    const v = rnd(0.2, 0.9 + n * 0.07);
    const life = rnd(0.5, 1.1);
    fx.bits.push({ kind: 'dust', x: p.x + Math.sin(a) * 0.2, y: rnd(0.02, 0.2), z: p.z + Math.cos(a) * 0.2, vx: Math.sin(a) * v, vy: rnd(0.1, 0.7), vz: Math.cos(a) * v, r: rnd(0.18, 0.42), life, full: life, g: 0, color: [0.3, 0.27, 0.22] });
  }
  if (n > 5) {
    burst(fx, p, 0.1, 'dirt', n);
    leaves(fx, p, 0.2, Math.round(n * 0.7), 0.15);
  }
}

export function leaves(fx, p, y, n, spread = 1) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.28);
    const v = rnd(0.3, 4.2);
    const life = rnd(1, 2.6);
    fx.bits.push({ kind: 'leaf', x: p.x + rnd(-0.4, 0.4), y: y + rnd(-1, 1) * spread, z: p.z + rnd(-0.4, 0.4), vx: Math.sin(a) * v, vy: rnd(0.3, 3), vz: Math.cos(a) * v, r: rnd(0.04, 0.09), life, full: life, g: -1.6, spin: rnd(0, 6) });
  }
}

/** A flash on the blade before a blow. red: it can't be parried or rolled through, only jumped. */
export const glint = (fx, ent, red = false) => fx.stars.push({ ent, red, t: 0 });

export function stepFx(fx, dt) {
  for (const b of fx.bits) {
    b.life -= dt;
    b.vy += b.g * dt;
    const keep = 1 - ({ leaf: 2.4, spark: 3, dust: 2 }[b.kind] ?? 0.8) * dt;
    b.vx *= keep;
    b.vz *= keep;
    if (b.kind === 'leaf') {
      b.vy *= keep;
      b.spin += dt * 5;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.y < 0) {
      if (b.kind === 'leaf') b.y = 0.02;
      else b.life = 0;
    }
  }
  fx.bits = fx.bits.filter((b) => b.life > 0);
  for (const s of fx.stars) s.t += dt;
  fx.stars = fx.stars.filter((s) => s.t < 0.36);
}
