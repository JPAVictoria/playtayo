import { EDGE } from './constants.js';
import { COVER, cast, clear, pathTo, slide, straight } from './level.js';
import { eyeOf } from './player.js';
import { explode, foeShot, scatter } from './shots.js';
import { sfx } from './audio.js';

// What each kind of enemy is like. charge: the warning, in seconds, between raising a gun and firing.
export const KINDS = {
  rifle: { name: 'Rifleman', hp: 100, speed: 3.3, dmg: 8, burst: 5, rate: 0.105, cone: 3.4, charge: 0.55, rest: [0.9, 1.9], near: 7, far: 22, gun: 'agila', score: 100 },
  breach: { name: 'Breacher', hp: 135, speed: 5, dmg: 6, burst: 1, rate: 0.2, cone: 8, pellets: 8, charge: 0.48, rest: [0.9, 1.3], near: 0, far: 7, gun: 'barako', score: 120 },
  sniper: { name: 'Marksman', hp: 80, speed: 2.9, dmg: 52, burst: 1, rate: 0.2, cone: 0.2, charge: 1.6, rest: [1.8, 2.8], near: 14, far: 40, gun: 'lawin', score: 150 },
  drone: { name: 'Drone', hp: 55, speed: 5.2, dmg: 5, burst: 6, rate: 0.09, cone: 4.2, charge: 0.6, rest: [1.4, 2.4], near: 6, far: 14, score: 80 },
  jugg: { name: 'Juggernaut', hp: 2600, speed: 1.9, dmg: 6, burst: 46, rate: 0.07, cone: 5.2, charge: 1.3, rest: [1.6, 2.2], near: 6, far: 26, score: 2000 },
};

const between = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let ids = 0;

export function makeBot(type, x, z, wave) {
  const k = KINDS[type];
  return {
    id: ++ids, type, x, y: type === 'drone' ? 5 : 0, z, r: type === 'jugg' ? 0.5 : 0.36, h: 1.8, ground: true, scale: type === 'jugg' ? 1.24 : 1,
    vx: 0, vz: 0, vy: 0, yaw: Math.atan2(-x, -z), pitch: 0, hp: k.hp, max: k.hp, dead: false, t: 0, flash: 0, stagger: 0, crouch: 0, low: false,
    state: 'go', path: [], repath: 0, look: Math.random() * 0.2, sees: false, seen: 0, lost: 9, cool: between(0.4, 1.4), charge: 0, left: 0, tick: 0,
    aim: null, flank: Math.random() < 0.5, turn: Math.random() * 6.28, stride: Math.random(), nade: between(5, 10), skill: Math.min(1, wave / 8), spin: 0, fall: null, headAt: null,
  };
}

const chest = (b) => b.y + (b.type === 'drone' ? 0 : (1.42 - b.crouch * 0.46) * b.scale);
export const muzzleOf = (b) => {
  if (b.muzzle) return b.muzzle;
  return [b.x + Math.sin(b.yaw) * 0.6, chest(b), b.z + Math.cos(b.yaw) * 0.6];
};

export function hurtBot(game, b, dmg, { head = false, push = [0, 0, 0], how = 'gun', mine = true, force = 1 }) {
  if (b.dead) return;
  b.hp -= dmg;
  b.flash = 1;
  game.marks.push({ life: 0.28, head, kill: b.hp <= 0 });
  // Being hit gives you away and spoils a shot, but not for the Juggernaut.
  game.known.age = Math.min(game.known.age, 1);
  if (b.type !== 'jugg' && dmg > 22 && (how === 'boom' || Math.random() < 0.45)) {
    b.stagger = 0.35;
    b.charge = 0;
    if (b.state === 'aim' || b.state === 'fire') rest(b);
  }
  if (b.hp > 0) {
    if (mine) sfx.mark(head);
    return;
  }
  b.dead = true;
  b.t = 0;
  b.fall = { x: push[0] * 3.4 * force + b.vx * 0.5, y: 0.8 + (push[1] ?? 0) * 3 * force, z: push[2] * 3.4 * force + b.vz * 0.5 };
  sfx.kill(head);
  const k = KINDS[b.type];
  game.chain = game.chainT > 0 ? game.chain + 1 : 1;
  game.chainT = 4;
  const pts = k.score + (head ? 50 : 0) + (how === 'boom' ? 50 : 0) + Math.min(9, game.chain - 1) * 25;
  game.score += pts;
  game.kills += 1;
  if (head) game.heads += 1;
  game.feed.push({ text: `${k.name}${head ? ', headshot' : how === 'boom' ? ', explosive' : ''}`, pts, life: 3.2 });
  if (b.type === 'drone') explode(game, b.x, b.y, b.z, { size: 0.42 });
  if (b.type === 'jugg') {
    explode(game, b.x, 1.4, b.z, { size: 1.5 });
    game.slow = 1.6;
  } else if (Math.random() < 0.3) game.drops.push({ x: b.x, z: b.z, nade: Math.random() < 0.4, life: 30 });
}

function rest(b) {
  const k = KINDS[b.type];
  b.state = 'go';
  b.charge = 0;
  b.cool = between(...k.rest) * (1.1 - b.skill * 0.3);
}

const goTo = (b, x, z, shy = null) => {
  const raw = pathTo(b.x, b.z, x, z, shy);
  // Cut corners wherever the way is open.
  const out = [];
  let at = [b.x, b.z];
  for (let i = 0; i < raw.length; i++) {
    if (i < raw.length - 1 && straight(at[0], at[1], raw[i + 1][0], raw[i + 1][1])) continue;
    out.push(raw[i]);
    at = raw[i];
  }
  b.path = out;
};

/** Somewhere to stand: hidden when crouched, able to shoot when standing, at a sensible distance. */
function findSpot(game, b, open) {
  const pl = game.player;
  const eye = eyeOf(pl);
  const k = KINDS[b.type];
  let best = null;
  let score = Infinity;
  for (let i = 0; i < 26; i++) {
    const [x, z] = COVER[Math.floor(Math.random() * COVER.length)];
    const d = Math.hypot(x - pl.x, z - pl.z);
    const walk = Math.hypot(x - b.x, z - b.z);
    if (d < k.near || d > k.far || walk > 20) continue;
    if (game.bots.some((o) => o !== b && !o.dead && o.spot && Math.hypot(o.spot[0] - x, o.spot[1] - z) < 1.8)) continue;
    const hidden = !clear(x, 0.85, z, pl.x, eye, pl.z);
    const sight = clear(x, 1.55, z, pl.x, eye, pl.z);
    const s = walk + (hidden ? 0 : open ? 2 : 14) + (sight ? 0 : 10) + Math.random() * 5;
    if (s < score) [score, best] = [s, [x, z]];
  }
  return best;
}

function sight(game, b) {
  const pl = game.player;
  const eye = eyeOf(pl);
  const y = b.type === 'drone' ? b.y : b.y + 1.6 * b.scale - b.crouch * 0.46;
  const d = Math.hypot(pl.x - b.x, pl.z - b.z);
  // Behind them, quiet feet go unnoticed for a while.
  const off = Math.abs(wrap(Math.atan2(pl.x - b.x, pl.z - b.z) - b.yaw));
  if (off > 1.75 && d > 3 && b.lost > 1) return false;
  return clear(b.x, y, b.z, pl.x, eye, pl.z) || clear(b.x, y, b.z, pl.x, pl.y + 0.8, pl.z);
}

function lob(game, b) {
  const pl = game.player;
  const o = [b.x, 1.7, b.z];
  const t = 1.25;
  const tx = game.known.x + between(-1, 1);
  const tz = game.known.z + between(-1, 1);
  game.nades.push({ x: o[0], y: o[1], z: o[2], vx: (tx - o[0]) / t, vy: (pl.y + 0.1 - o[1]) / t + 6.5 * t, vz: (tz - o[2]) / t, fuse: 2.3, mine: false, spin: 0 });
  sfx.toss();
}

function stepAim(game, b, dt) {
  const pl = game.player;
  const k = KINDS[b.type];
  const at = [pl.x, eyeOf(pl) - 0.28, pl.z];
  const locked = b.type === 'sniper' && b.charge > 0.8; // from here on he won't follow you
  // Their aim trails behind you, so moving sideways helps.
  const rate = b.type === 'jugg' ? 2.1 : b.type === 'sniper' ? 4 : 5.5 + b.skill * 2.5;
  if (!b.aim) b.aim = [...at];
  else if (!locked && (b.sees || b.type === 'jugg')) for (let i = 0; i < 3; i++) b.aim[i] += (at[i] - b.aim[i]) * Math.min(1, dt * rate);
  const m = [b.x, chest(b), b.z];
  const d = [b.aim[0] - m[0], b.aim[1] - m[1], b.aim[2] - m[2]];
  b.want = Math.atan2(d[0], d[2]);
  b.pitch += (Math.atan2(d[1], Math.hypot(d[0], d[2])) - b.pitch) * Math.min(1, dt * 12);

  if (b.state === 'aim') {
    b.charge = Math.min(1, b.charge + dt / (k.charge * (1.15 - b.skill * 0.3)));
    if (b.type === 'jugg') b.spin = b.charge;
    if (!b.sees && b.lost > 0.5 && b.type !== 'jugg') rest(b);
    else if (b.charge >= 1) {
      b.state = 'fire';
      b.left = k.burst;
      b.tick = 0;
    }
    return;
  }
  b.tick -= dt;
  while (b.tick <= 0 && b.left > 0) {
    b.tick += k.rate;
    b.left -= 1;
    const o = muzzleOf(b);
    const l = Math.hypot(b.aim[0] - o[0], b.aim[1] - o[1], b.aim[2] - o[2]) || 1;
    const dir = [(b.aim[0] - o[0]) / l, (b.aim[1] - o[1]) / l, (b.aim[2] - o[2]) / l];
    const cone = k.cone * (1.25 - b.skill * 0.4) * (1 + Math.hypot(pl.vx, pl.vz) * 0.09);
    for (let i = 0; i < (k.pellets ?? 1); i++) foeShot(game, b, o, scatter(dir, cone), k.dmg * (0.85 + b.skill * 0.35));
    sfx.foeShot(b.type, b.x, b.z);
  }
  if (b.left <= 0) {
    rest(b);
    b.spot = null;
    b.repath = 0; // shoot, then move
  }
}

function walkOn(game, b, dt, speed) {
  let wx = 0;
  let wz = 0;
  while (b.path.length && Math.hypot(b.path[0][0] - b.x, b.path[0][1] - b.z) < 0.4) b.path.shift();
  if (b.path.length && speed > 0) {
    const [tx, tz] = b.path[0];
    const l = Math.hypot(tx - b.x, tz - b.z) || 1;
    wx = ((tx - b.x) / l) * speed;
    wz = ((tz - b.z) / l) * speed;
  }
  for (const o of game.bots) {
    if (o === b || o.dead || o.type === 'drone') continue;
    const d = Math.hypot(b.x - o.x, b.z - o.z);
    if (d < 1.1 && d > 0.01) {
      wx += ((b.x - o.x) / d) * (1.1 - d) * 5;
      wz += ((b.z - o.z) / d) * (1.1 - d) * 5;
    }
  }
  b.vx += (wx - b.vx) * Math.min(1, dt * 9);
  b.vz += (wz - b.vz) * Math.min(1, dt * 9);
  const [x0, z0] = [b.x, b.z];
  slide(b, b.vx * dt, b.vz * dt);
  // Snagged on a corner? Think again.
  if (speed > 0 && b.path.length && Math.hypot(b.x - x0, b.z - z0) < speed * dt * 0.2) {
    b.stuck = (b.stuck ?? 0) + dt;
    if (b.stuck > 0.6) {
      b.stuck = 0;
      b.repath = 0;
      b.spot = null;
    }
  } else b.stuck = 0;
  const v = Math.hypot(b.vx, b.vz);
  b.stride += (v * dt) / (v > 2.6 ? 2.3 : 1.45);
  return v;
}

function stepDrone(game, b, dt) {
  const pl = game.player;
  b.turn += dt * 0.5 * (b.id % 2 ? 1 : -1);
  const goal = [game.known.x + Math.cos(b.turn) * 7.5, 0, game.known.z + Math.sin(b.turn) * 7.5];
  goal[0] = Math.max(-EDGE.x + 1, Math.min(EDGE.x - 1, goal[0]));
  goal[2] = Math.max(-EDGE.z + 1, Math.min(EDGE.z - 1, goal[2]));
  const l = Math.hypot(goal[0] - b.x, goal[2] - b.z) || 1;
  const v = Math.min(KINDS.drone.speed, l * 1.5) * (b.state === 'go' ? 1 : 0.35);
  b.vx += (((goal[0] - b.x) / l) * v - b.vx) * Math.min(1, dt * 2.5);
  b.vz += (((goal[2] - b.z) / l) * v - b.vz) * Math.min(1, dt * 2.5);
  // Look ahead for walls and climb down through doorways or up over boxes.
  const s = Math.hypot(b.vx, b.vz) || 1;
  const wall = cast(b.x, b.y, b.z, b.vx / s, 0, b.vz / s, 2);
  let wantY = 3.9 + Math.sin(b.t * 1.3 + b.id) * 0.5;
  if (wall) {
    wantY = cast(b.x, 2.4, b.z, b.vx / s, 0, b.vz / s, 2.2) ? 5.7 : 2.4;
    b.vx *= 1 - dt * 5;
    b.vz *= 1 - dt * 5;
  }
  b.y += (wantY - b.y) * Math.min(1, dt * 2);
  const body = { x: b.x, y: b.y - 0.2, z: b.z, r: 0.45, h: 0.4, ground: false };
  slide(body, b.vx * dt, b.vz * dt);
  if (Math.abs(body.x - b.x) < Math.abs(b.vx * dt) * 0.3 || Math.abs(body.z - b.z) < Math.abs(b.vz * dt) * 0.3) b.turn += dt * 2.5;
  b.x = body.x;
  b.z = body.z;
  b.want = Math.atan2(pl.x - b.x, pl.z - b.z);
}

export function stepBots(game, dt) {
  const pl = game.player;
  game.known.age += dt;
  // The radio gives them a rough idea sooner or later, so a fight never stalls.
  if (game.known.age > 9) Object.assign(game.known, { x: pl.x + between(-4, 4), z: pl.z + between(-4, 4), y: pl.y, age: 2 });
  const shooting = game.bots.filter((b) => !b.dead && (b.state === 'aim' || b.state === 'fire') && b.type !== 'jugg').length;
  let plans = 1; // one bot works out a route per step, so many never do at once
  let tokens = 2 + Math.floor(game.wave / 3) - shooting;

  for (const b of game.bots) {
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt * 7);
    if (b.dead) continue;
    const k = KINDS[b.type];
    b.cool -= dt;
    b.nade -= dt;
    b.stagger -= dt;
    b.repath -= dt;
    b.look -= dt;
    if (b.look <= 0) {
      b.look = between(0.09, 0.17);
      b.sees = !pl.dead && sight(game, b);
    }
    if (b.sees) {
      b.seen += dt;
      b.lost = 0;
      Object.assign(game.known, { x: pl.x, y: pl.y, z: pl.z, age: 0 });
    } else {
      b.lost += dt;
      b.seen = Math.max(0, b.seen - dt * 2);
    }
    const d = Math.hypot(pl.x - b.x, pl.z - b.z);
    const busy = b.state === 'aim' || b.state === 'fire';

    if (busy) stepAim(game, b, dt);
    else {
      b.aim = null;
      b.pitch *= 1 - Math.min(1, dt * 5);
      if (b.type === 'jugg') b.spin = Math.max(0, b.spin - dt);
      // Time to shoot?
      const range = b.type === 'breach' ? 7.5 : 45;
      if (b.sees && b.seen > 0.25 && b.cool <= 0 && b.stagger <= 0 && d < range && !pl.dead && (tokens > 0 || b.type === 'jugg')) {
        b.state = 'aim';
        b.charge = 0;
        b.low = false;
        tokens -= 1;
        if (b.type === 'sniper') sfx.scope(b.x, b.z);
        if (b.type === 'jugg') sfx.spin(b.x, b.z);
      }
    }

    if (b.type === 'drone') {
      stepDrone(game, b, dt);
    } else {
      // Where to go.
      if (!busy && b.repath <= 0 && plans > 0) {
        plans -= 1;
        if (b.type === 'breach' || b.type === 'jugg') {
          b.repath = between(0.4, 0.8);
          if (d > (b.type === 'jugg' ? 8 : 2.6) || !b.sees) goTo(b, game.known.x, game.known.z);
          else b.path = [];
        } else {
          b.repath = between(2.2, 4);
          b.low = false;
          b.spot = findSpot(game, b, b.type === 'sniper' || b.lost > 4);
          if (b.lost > 4 && b.type === 'rifle') {
            b.spot = null;
            goTo(b, game.known.x + between(-2, 2), game.known.z + between(-2, 2), b.flank ? { x: pl.x + Math.sin(pl.yaw) * -5, z: pl.z - Math.cos(pl.yaw) * 5 } : null);
          } else if (b.spot) goTo(b, ...b.spot, b.type === 'rifle' ? null : game.known);
          else goTo(b, game.known.x, game.known.z);
        }
      }
      if (b.spot && !b.path.length && !busy) b.low = b.cool > 0.25; // hide until ready
      // A grenade for anyone who sits still behind cover.
      if ((b.type === 'rifle' || b.type === 'jugg') && b.nade <= 0 && !busy && d > 7 && d < 24 && (b.type === 'jugg' || (game.camp > 4 && !b.sees)) && game.nadeGap <= 0) {
        lob(game, b);
        b.nade = b.type === 'jugg' ? 7 : between(9, 14);
        game.nadeGap = b.type === 'jugg' ? 1 : 5;
      }
      const speed = busy ? (b.type === 'jugg' ? 0.9 : b.type === 'breach' ? 1.6 : 0) : k.speed * (0.92 + b.skill * 0.2) * (b.stagger > 0 ? 0.15 : 1);
      if (busy && b.type === 'breach') b.path = [[pl.x, pl.z]];
      const v = walkOn(game, b, dt, b.low ? 0 : speed);
      if (!busy) b.want = b.lost < 2 || v < 0.4 ? Math.atan2(game.known.x - b.x, game.known.z - b.z) : Math.atan2(b.vx, b.vz);
      b.crouch += ((b.low ? 1 : 0) - b.crouch) * Math.min(1, dt * 8);
    }
    b.yaw += wrap((b.want ?? b.yaw) - b.yaw) * Math.min(1, dt * (b.type === 'jugg' ? 3 : 8));
  }
  game.bots = game.bots.filter((b) => !b.dead || b.t < (b.type === 'drone' ? 0.05 : 9));
}
