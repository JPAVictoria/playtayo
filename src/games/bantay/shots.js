import { cast, clear } from './level.js';
import { aimOf, eyeOf, gunOf, hurtPlayer } from './player.js';
import { hurtBot } from './bots.js';
import { sfx } from './audio.js';

/** How far along a ray it comes within r of the segment a-b, or null. */
export function rayCapsule(o, d, a, b, r) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const w = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const uu = dot(u, u);
  const ud = dot(u, d);
  const uw = dot(u, w);
  const dw = dot(d, w);
  const den = uu - ud * ud;
  let s = den > 1e-6 ? (uw - ud * dw) / den : 0;
  s = Math.max(0, Math.min(1, s));
  const t = ud * s - dw;
  if (t < 0) return null;
  const gap = Math.hypot(w[0] + d[0] * t - u[0] * s, w[1] + d[1] * t - u[1] * s, w[2] + d[2] * t - u[2] * s);
  return gap <= r ? Math.max(0, t - Math.sqrt(r * r - gap * gap)) : null;
}

/** Nudge a direction inside a cone, in degrees. */
export function scatter([x, y, z], deg) {
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * deg * (Math.PI / 180) * 0.5;
  // Two directions square to the ray.
  const h = Math.hypot(x, z) || 1e-6;
  const [sx, sz] = [-z / h, x / h];
  const [ux, uy, uz] = [-sz * y, sz * x - sx * z, sx * y];
  const c = Math.cos(a) * r;
  const s = Math.sin(a) * r;
  const v = [x + sx * c + ux * s, y + uy * s, z + sz * c + uz * s];
  const l = Math.hypot(...v);
  return v.map((k) => k / l);
}

/** The parts of a bot a bullet can meet: [name, from, to, radius]. */
export function partsOf(b) {
  const s = b.scale;
  if (b.type === 'drone') return [['body', [b.x - 0.2, b.y, b.z], [b.x + 0.2, b.y, b.z], 0.34]];
  const drop = b.crouch * 0.46 * s;
  const fx = Math.sin(b.yaw);
  const fz = Math.cos(b.yaw);
  const lean = 0.08 * s;
  const head = b.headAt ?? [b.x + fx * lean, b.y + 1.68 * s - drop, b.z + fz * lean];
  return [
    ['head', [head[0], head[1] - 0.02, head[2]], [head[0], head[1] + 0.05, head[2]], 0.155 * s],
    ['body', [b.x, b.y + 0.98 * s - drop, b.z], [b.x + fx * lean, b.y + 1.38 * s - drop, b.z + fz * lean], 0.25 * s],
    ['legs', [b.x, b.y + 0.2, b.z], [b.x, b.y + 0.9 * s - drop, b.z], 0.2 * s],
  ];
}

/** One pull of the player's trigger. */
export function fireShot(game, s, spread) {
  const pl = game.player;
  const gun = gunOf(pl);
  const o = [pl.x, eyeOf(pl), pl.z];
  const ends = [];
  let struck = false;
  const tally = new Map(); // so one shotgun blast counts as one hit per bot
  pl.shots += 1;
  for (let i = 0; i < s.pellets; i++) {
    const d = scatter(aimOf(pl), spread);
    const wall = cast(...o, ...d);
    let t = wall?.t ?? 120;
    let who = null;
    let part = null;
    for (const b of game.bots) {
      if (b.dead) continue;
      for (const [name, a, c, r] of partsOf(b)) {
        const k = rayCapsule(o, d, a, c, r);
        if (k !== null && k < t) [t, who, part] = [k, b, name];
      }
    }
    for (const b of game.barrels) {
      if (b.hp <= 0) continue;
      const k = rayCapsule(o, d, [b.x, 0.25, b.z], [b.x, 0.62, b.z], 0.29);
      if (k !== null && k < t) [t, who, part] = [k, b, 'barrel'];
    }
    const end = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    ends.push(end);
    if (who) {
      struck = true;
      const far = Math.max(0.35, Math.min(1, 1 - (t - s.range) / (s.range * 2.2)));
      if (part === 'barrel') {
        who.hp -= s.dmg;
        game.events.push({ type: 'impact', at: end, n: d.map((k) => -k), kind: 'metal' });
      } else {
        // The Juggernaut's power pack only shows from behind.
        const back = who.type === 'jugg' && part === 'body' && Math.sin(who.yaw) * d[0] + Math.cos(who.yaw) * d[2] > 0.45;
        const m = part === 'head' ? (who.type === 'jugg' ? 1.5 : s.head) : part === 'legs' ? 0.8 : back ? 2.2 : 1;
        const e = tally.get(who) ?? { dmg: 0, head: false, d, end };
        e.dmg += s.dmg * far * m;
        e.head ||= part === 'head' || back;
        tally.set(who, e);
        game.events.push({ type: 'hit', at: end, d, metal: who.type === 'drone' || who.type === 'jugg' });
      }
    } else if (wall) game.events.push({ type: 'impact', at: end, n: wall.n, kind: wall.kind });
  }
  if (struck) pl.hits += 1;
  for (const [b, e] of tally) hurtBot(game, b, e.dmg, { head: e.head, push: e.d, how: 'gun' });
  game.events.push({ type: 'shot', mine: true, ends, quiet: gun.kit.muzzle === 'silencer' });
  sfx.shot(gun.id, gun.kit.muzzle);
  // Loud guns tell everyone where you are.
  if (s.noise > 0.5) Object.assign(game.known, { x: pl.x + (Math.random() - 0.5) * 3, z: pl.z + (Math.random() - 0.5) * 3, y: pl.y, age: 0 });
}

/** One bullet from a bot, aimed along d from o. */
export function foeShot(game, b, o, d, dmg) {
  const pl = game.player;
  const wall = cast(...o, ...d);
  let t = wall?.t ?? 90;
  const eye = eyeOf(pl);
  const k = rayCapsule(o, d, [pl.x, pl.y + 0.3, pl.z], [pl.x, eye - 0.08, pl.z], 0.27);
  const hit = k !== null && k < t;
  if (hit) t = k;
  const end = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
  if (hit) hurtPlayer(game, dmg * Math.max(0.55, 1 - Math.max(0, t - 18) / 40), b);
  else {
    if (wall) game.events.push({ type: 'impact', at: end, n: wall.n, kind: wall.kind });
    // A near miss cracks past your ear.
    if (rayCapsule(o, d, [pl.x, eye, pl.z], [pl.x, eye + 0.01, pl.z], 1.1) !== null) sfx.crack();
  }
  game.events.push({ type: 'shot', mine: false, bot: b, from: o, ends: [end] });
}

/** Anything that blows up. */
export function explode(game, x, y, z, { mine = true, size = 1 } = {}) {
  const reach = 5.6 * size;
  const pl = game.player;
  game.events.push({ type: 'boom', at: [x, y, z], size });
  sfx.boom(x, z, size);
  const hurt = (tx, ty, tz) => {
    const d = Math.hypot(tx - x, ty - y, tz - z);
    return d < reach && clear(x, y + 0.25, z, tx, ty, tz) ? 1 - (d / reach) ** 1.5 : 0;
  };
  for (const b of game.bots) {
    if (b.dead) continue;
    const k = hurt(b.x, b.y + (b.type === 'drone' ? 0 : 1), b.z);
    if (k <= 0) continue;
    const l = Math.hypot(b.x - x, b.z - z) || 1;
    hurtBot(game, b, 190 * k * size, { push: [(b.x - x) / l, 0.7, (b.z - z) / l], how: 'boom', mine, force: 2.2 });
  }
  const me = Math.max(hurt(pl.x, eyeOf(pl), pl.z), hurt(pl.x, pl.y + 0.5, pl.z));
  if (me > 0) hurtPlayer(game, (mine ? 62 : 78) * me * size, { x, z });
  const near = Math.hypot(pl.x - x, pl.z - z);
  pl.shake = Math.min(2, pl.shake + Math.max(0, 1.9 - near / 9) * size);
  for (const b of game.barrels) if (b.hp > 0 && Math.hypot(b.x - x, b.z - z) < reach * 0.75) b.hp = Math.min(b.hp, 0.5); // cooks off a moment later
}

export function stepNades(game, dt) {
  for (const n of game.nades) {
    n.fuse -= dt;
    n.spin += dt * 9;
    n.vy -= (n.shell ? 8 : 13) * dt;
    const v = Math.hypot(n.vx, n.vy, n.vz);
    if (v > 0.05) {
      const h = cast(n.x, n.y, n.z, n.vx / v, n.vy / v, n.vz / v, v * dt + 0.06);
      if (h) {
        if (n.shell) n.fuse = 0;
        const dot = n.vx * h.n[0] + n.vy * h.n[1] + n.vz * h.n[2];
        n.vx = (n.vx - 1.5 * dot * h.n[0]) * 0.72;
        n.vy = (n.vy - 1.4 * dot * h.n[1]) * 0.72;
        n.vz = (n.vz - 1.5 * dot * h.n[2]) * 0.72;
        if (Math.abs(dot) > 1.5 && !n.shell) sfx.clink(n.x, n.z);
      } else {
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.z += n.vz * dt;
      }
    }
    if (n.shell) for (const b of game.bots) if (!b.dead && Math.hypot(b.x - n.x, b.y + (b.type === 'drone' ? 0 : 1) - n.y, b.z - n.z) < 0.8) n.fuse = 0;
    if (n.fuse <= 0) explode(game, n.x, Math.max(0.15, n.y), n.z, { mine: n.mine, size: n.shell ? 0.85 : 1 });
  }
  game.nades = game.nades.filter((n) => n.fuse > 0);
  for (const b of game.barrels) {
    if (b.hp > 0 && b.hp <= 1) b.hp -= dt * 4; // cooking
    if (b.hp <= 0 && !b.gone) {
      b.gone = true;
      explode(game, b.x, 0.5, b.z, { size: 1.25 });
    }
  }
}
