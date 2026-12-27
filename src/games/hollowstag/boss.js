import { ARENA, BOSS, GAP } from './constants.js';
import { burst, glint, kick, leaves } from './fx.js';
import { sfx } from './audio.js';
import { gapOf, heading, keepIn, seen, thrustOf, turnTo } from './space.js';
import { strikePlayer } from './player.js';

// Every attack: a wind-up you can read (with a glint just before the blow), short hits,
// then an opening. hits: [from, to, reach, damage, shape, options]; push: [from, to, speed];
// track: when he turns to follow you. Once tracking ends you can step around the blow.
// segs drive the animation: [from, to, clip, clip from, clip to].
// A white glint can be parried or rolled through. A red one hugs the ground: jump it.
const HC = 'Sword_Heavy_Combo';
const RC = 'Sword_Regular_C';
const SD = 'Sword_Dash';
const P = { parry: true };
const PH = { parry: true, heavy: true };
export const ATTACKS = {
  twin: {
    dur: 1.95, track: [[0, 0.5], [0.68, 1.0]], glint: [0.36, 0.86],
    segs: [[0, 0.5, HC, 0.02, 0.36], [0.5, 0.66, HC, 0.36, 0.57], [0.66, 1.02, HC, 1.42, 1.73], [1.02, 1.17, HC, 1.73, 1.9], [1.17, 1.95, HC, 1.9, 2.12]],
    hits: [[0.53, 0.64, 3.3, 22, 'sweep', P], [1.05, 1.16, 3.3, 22, 'sweep', P]],
    push: [[0.48, 0.62, 10], [1.02, 1.14, 10]],
  },
  lunge: {
    dur: 1.9, track: [[0, 0.68]], glint: [0.52],
    segs: [[0, 0.42, SD, 0, 0.16], [0.42, 0.73, SD, 0.16, 0.24], [0.73, 0.88, SD, 0.24, 0.38], [0.88, 1.35, SD, 0.38, 1.0], [1.35, 1.9, SD, 1.0, 1.5]],
    hits: [[0.75, 0.93, 3.1, 28, 'line', P]],
    push: [[0.73, 0.93, 34]],
  },
  // Held a beat too long, to catch anyone who rolls or parries on reflex.
  verdict: {
    dur: 2.25, track: [[0, 1.08]], glint: [0.98],
    segs: [[0, 0.5, HC, 2.14, 2.42], [0.5, 1.12, HC, 2.42, 2.52], [1.12, 1.26, HC, 2.52, 2.65], [1.26, 1.7, HC, 2.65, 3.1], [1.7, 2.25, HC, 3.2, 3.95]],
    hits: [[1.16, 1.27, 3.3, 36, 'line', PH]],
    push: [[1.08, 1.24, 12]],
    quake: 1.25,
  },
  feint: {
    dur: 1.8, track: [[0, 0.7]], glint: [0.52],
    segs: [[0, 0.3, RC, 0.24, 0.38], [0.3, 0.72, RC, 0.38, 0.59], [0.72, 0.86, RC, 0.59, 0.72], [0.86, 1.3, RC, 0.72, 1.1], [1.3, 1.8, RC, 1.1, 1.75]],
    hits: [[0.74, 0.86, 3.3, 26, 'sweep', P]],
    push: [[0.02, 0.28, -13], [0.7, 0.85, 28]],
  },
  // A scything sweep along the ground.
  reap: {
    dur: 2.0, track: [[0, 0.6]], glint: [], danger: 0.3,
    segs: [[0, 0.5, HC, 1.36, 1.62], [0.5, 0.78, HC, 1.62, 1.73], [0.78, 0.98, HC, 1.73, 1.92], [0.98, 2.0, HC, 1.92, 2.14]],
    hits: [[0.8, 0.98, 4.4, 24, 'around', { low: true, heavy: true }]],
    push: [],
    scythe: 0.8,
  },
  // The whole dance, close to the speed it was performed; the last blow shakes the ground.
  waltz: {
    dur: 4.15, track: [[0, 0.44], [0.62, 1.14], [1.36, 1.8], [2.0, 2.62]], glint: [0.32, 1.02, 1.66], danger: 2.2,
    segs: [[0, 0.45, HC, 0.05, 0.37], [0.45, 4.15, HC, 0.37, 4.0]],
    hits: [[0.48, 0.62, 3.3, 18, 'sweep', P], [1.2, 1.32, 3.3, 18, 'sweep', P], [1.84, 1.98, 3.3, 18, 'sweep', P], [2.62, 2.72, 2.9, 26, 'line', { heavy: true }]],
    push: [[0.44, 0.58, 9], [1.12, 1.28, 9], [1.78, 1.94, 10], [2.5, 2.64, 11]],
    quake: 2.66,
    waves: [2.66],
  },
  // Leaps, hangs over you, and lands with a shockwave.
  quake: {
    dur: 2.55, track: [[0, 0.95]], glint: [], danger: 0.6,
    segs: [[0, 0.26, HC, 2.1, 2.2], [0.26, 1.04, HC, 2.2, 2.52], [1.04, 1.17, HC, 2.52, 2.65], [1.17, 1.95, HC, 2.65, 3.15], [1.95, 2.55, HC, 3.2, 3.95]],
    hits: [[1.13, 1.22, 2.2, 32, 'around', { heavy: true }]],
    push: [],
    leap: [0.26, 1.15, 4.2],
    quake: 1.15,
    waves: [1.15],
  },
  // Three shockwaves in a row: find the rhythm.
  tremor: {
    dur: 4.2, track: [[0, 0.8]], glint: [], danger: 0.5,
    segs: [[0, 0.95, HC, 2.12, 2.52], [0.95, 1.08, HC, 2.52, 2.66], [1.08, 1.4, HC, 2.66, 2.72], [1.4, 1.85, HC, 2.34, 2.52], [1.85, 1.98, HC, 2.52, 2.66], [1.98, 2.3, HC, 2.66, 2.72], [2.3, 2.75, HC, 2.34, 2.52], [2.75, 2.88, HC, 2.52, 2.66], [2.88, 3.5, HC, 2.66, 3.1], [3.5, 4.2, HC, 3.2, 3.95]],
    hits: [],
    push: [],
    quake: 1.05,
    waves: [1.05, 1.95, 2.85],
  },
  volley: { dur: 2.7, track: [[0, 2.2]], glint: [], segs: [[0, 0.45, 'Spell_Simple_Enter', 0, 0.52], [0.45, 2.7, 'Spell_Simple_Idle_Loop', 0, 2.05]], hits: [], push: [], blades: 5 },
  crossing: { special: true },
};

export function makeBoss(x, z, yaw) {
  return {
    who: 'boss', x, y: 0, z, yaw, vx: 0, vz: 0, stride: 0,
    hp: BOSS.hp, ghostHp: BOSS.hp, poise: BOSS.poise, phase: 1,
    state: 'wait', st: 0, wait: 0.5, circle: 1, move: null, last: null, sinceCross: 0,
    fade: 1, flash: 0, tally: 0, tallyLeft: 0, cross: null, slash: null,
    halo: 0, fall: null, tip: null,
  };
}

function enter(b, state) {
  b.state = state;
  b.st = 0;
}

function choose(game) {
  const { boss: b, player: pl } = game;
  const two = b.phase === 2;
  const odds = gapOf(b, pl) < 4.6
    ? { twin: 4, verdict: 2.5, feint: 2.5, reap: 3, lunge: 0.6, quake: 1.4, waltz: two ? 3.5 : 0, tremor: two ? 2 : 0, volley: two ? 0.8 : 0 }
    : { twin: 0, verdict: 0, feint: 0, reap: 0, lunge: 4, quake: 2, waltz: 0, tremor: two ? 2.5 : 0, volley: two ? 2.5 : 0 };
  if (b.last) odds[b.last] *= 0.2;
  if (b.sinceCross > 17 && b.hp < BOSS.hp * 0.8) return 'crossing';
  let r = Math.random() * Object.values(odds).reduce((a, v) => a + v, 0);
  for (const [name, w] of Object.entries(odds)) {
    r -= w;
    if (r < 0) return name;
  }
  return 'lunge';
}

export function startAttack(game, name) {
  const b = game.boss;
  b.last = name;
  b.move = ATTACKS[name];
  b.done = new Set();
  if (name === 'crossing') {
    b.sinceCross = 0;
    enter(b, 'cross');
    b.cross = { passes: b.phase === 2 ? [0.95, 0.72, 1.0, 0.62, 0.8] : [1.05, 0.82, 1.05], i: -1, t: 0, ang: b.yaw };
    leaves(game.fx, b, 1.4, 60);
    sfx.vanish();
    return;
  }
  enter(b, 'act');
}

/** Each named moment in a move happens once. */
function once(b, key, due) {
  if (!due || b.done.has(key)) return false;
  b.done.add(key);
  return true;
}

function leech(game) {
  const b = game.boss;
  b.hp = Math.min(b.phase === 2 ? BOSS.hp * 0.55 : BOSS.hp, b.hp + BOSS.leech);
  burst(game.fx, game.player, 1.3, 'soul', 12, heading(game.player, b));
}

// His blow is turned aside: he reels, open to an answer, and nearer to breaking.
function parried(game) {
  const b = game.boss;
  b.cross = null;
  b.y = 0;
  b.vx = b.vz = 0;
  b.poise -= BOSS.parryPoise;
  if (b.poise <= 0) breakHim(game);
  else enter(b, 'reel');
}

function breakHim(game) {
  const b = game.boss;
  b.poise = BOSS.poise;
  b.y = 0;
  enter(b, 'stagger');
  game.slow = 0.35;
  game.shake = 0.6;
  burst(game.fx, b, 1.6, 'gold', 44);
  sfx.broken();
}

function rest(b) {
  enter(b, 'wait');
  b.wait = b.phase === 2 ? 0.35 + Math.random() * 0.45 : 0.6 + Math.random() * 0.6;
  b.circle = Math.random() < 0.5 ? -1 : 1;
}

function touches(b, pl, reach, shape) {
  const [f, r] = seen(b, pl);
  const d = Math.hypot(f, r);
  if (shape === 'around') return d < reach;
  if (shape === 'line') return f > -0.3 && f < reach && Math.abs(r) < 0.85;
  return d < reach && Math.abs(Math.atan2(r, f)) < 1.45;
}

function act(game, dt) {
  const { boss: b, player: pl, fx } = game;
  const m = b.move;
  if (b.phase === 2) b.st += dt * 0.08; // a touch quicker once the moon goes out
  const t = b.st;
  if (m.track.some(([from, to]) => t >= from && t < to)) b.yaw = turnTo(b.yaw, heading(b, pl), dt * 5.5);
  m.glint.forEach((at, i) => {
    if (once(b, `glint${i}`, t >= at)) {
      glint(fx, b);
      sfx.glint();
    }
  });
  if (m.danger !== undefined && once(b, 'danger', t >= m.danger)) {
    glint(fx, b, true);
    sfx.danger();
  }

  thrustOf(b, 0);
  const [ahead, aside] = seen(b, pl);
  for (const [from, to, speed] of m.push) {
    // Lunges carry his up to you, not through you.
    const blocked = Math.abs(aside) < 0.9 && ahead > 0 && ahead < GAP + 0.35;
    if (t >= from && t < to && (speed < 0 || !blocked)) thrustOf(b, speed);
  }
  if (m.leap) {
    const [from, to, height] = m.leap;
    if (once(b, 'leap', t >= from)) {
      kick(fx, b, 24);
      sfx.swing(0.6);
    }
    if (t >= from && t < to) {
      const k = (t - from) / (to - from);
      b.y = height * (k < 0.75 ? Math.sin(((k / 0.75) * Math.PI) / 2) : 1 - ((k - 0.75) / 0.25) ** 2);
      if (k < 0.74) thrustOf(b, Math.max(-15, Math.min(15, (ahead - 0.9) * 6))); // hangs over you, then commits
    } else b.y = 0;
  }
  for (const [i, [from, to, reach, dmg, shape, how]] of m.hits.entries()) {
    if (once(b, `whoosh${i}`, t >= from - 0.04)) sfx.swing(0.8);
    if (t < from || t > to || b.done.has(`hit${i}`) || !touches(b, pl, reach, shape)) continue;
    const result = strikePlayer(game, dmg, b, how);
    if (result === 'parry') {
      parried(game);
      return;
    }
    if (result === 'hit') {
      b.done.add(`hit${i}`);
      leech(game);
    }
  }
  if (m.scythe && once(b, 'scythe', t >= m.scythe)) {
    game.scythes.push({ x: b.x, z: b.z, yaw: b.yaw, t: 0, r: 4.4 });
    leaves(fx, b, 0.3, 40, 0.2);
    kick(fx, b, 14);
  }
  const front = { x: b.x + Math.sin(b.yaw) * 1.8, z: b.z + Math.cos(b.yaw) * 1.8 };
  const slams = m.waves ?? (m.quake ? [m.quake] : []);
  slams.forEach((at, i) => {
    if (!once(b, `slam${i}`, t >= at)) return;
    kick(fx, front, 40);
    game.shake = Math.max(game.shake, 0.65);
    sfx.slam();
    if (m.waves) game.waves.push({ x: front.x, z: front.z, r: 0.6, hit: false });
  });
  for (let i = 0; i < (m.blades || 0); i++) {
    if (once(b, `blade${i}`, t >= 0.35 + i * 0.09)) {
      const side = (i - 2) * 1.05;
      const s = Math.sin(b.yaw);
      const c = Math.cos(b.yaw);
      game.blades.push({ x: b.x - c * side - s * 0.6, y: 4.2 - Math.abs(i - 2) * 0.4, z: b.z + s * side - c * 0.6, dir: [0, -1, 0], t: 0, wait: 0.6 + i * 0.27, mode: 'aim' });
      sfx.glint();
    }
  }
  if (t >= m.dur) rest(b);
}

// He comes apart into leaves and mist, then charges across the clearing. A line of light
// follows you until just before he comes.
const LOCKS = 0.2;
function crossStep(game, dt) {
  const { boss: b, player: pl, fx } = game;
  const c = b.cross;
  c.t += dt;
  thrustOf(b, 0);
  if (c.i < 0) {
    b.fade = Math.max(0, 1 - c.t / 0.25);
    if (c.t < 0.65) return;
    c.i = 0;
    c.t = 0;
    c.ang = game.cam.yaw + 0.9;
    sfx.thread();
  }
  const lead = c.passes[c.i];
  const sx = Math.sin(c.ang);
  const cz = Math.cos(c.ang);
  if (c.t < lead) {
    if (c.t < lead - LOCKS || !c.a) {
      c.a = { x: pl.x - sx * 11, z: pl.z - cz * 11 };
      c.b = { x: pl.x + sx * 11, z: pl.z + cz * 11 };
    }
    b.x = c.a.x;
    b.z = c.a.z;
    b.yaw = c.ang;
    b.fade = Math.max(0, 1 - (lead - c.t) * 4);
    return;
  }
  if (!c.go) {
    c.go = true;
    c.hit = false;
    sfx.cross();
  }
  const last = c.i === c.passes.length - 1;
  const span = last ? 0.72 : 1;
  const k = Math.min(1, (c.t - lead) / 0.24);
  b.fade = 1;
  b.x = c.a.x + (c.b.x - c.a.x) * span * k;
  b.z = c.a.z + (c.b.z - c.a.z) * span * k;
  if (Math.random() < 0.5) kick(fx, b, 6);
  const [f, r] = seen(b, pl);
  if (!c.hit && Math.abs(r) < 0.8 && f > -1.2 && f < 2.2) {
    const result = strikePlayer(game, 24, c.a, P);
    if (result === 'parry') {
      b.x = pl.x + Math.sin(pl.yaw) * 1.6;
      b.z = pl.z + Math.cos(pl.yaw) * 1.6;
      b.sinceCross = 0;
      parried(game);
      return;
    }
    if (result === 'hit') {
      c.hit = true;
      leech(game);
    }
  }
  if (k < 1) return;
  b.slash = { a: c.a, b: c.b, t: 0.35 };
  if (last) {
    b.cross = null;
    b.sinceCross = 0;
    enter(b, 'spent'); // winded: your reward for surviving
    return;
  }
  c.go = false;
  c.t = 0;
  c.a = null;
  c.i += 1;
  c.ang += Math.PI * 0.5 + 0.5 + Math.random() * 0.9;
  leaves(fx, b, 1.4, 18);
  b.fade = 0;
  sfx.thread();
}

/** The player's blade connects. Returns true if it counted. */
export function strikeBoss(game, dmg, poise) {
  const { boss: b, player: pl, fx } = game;
  if (b.state === 'dead' || b.state === 'transform' || b.fade < 0.5 || b.y > 1.2) return false;
  const broken = b.state === 'stagger';
  const amount = Math.round(dmg * (broken ? 1.5 : b.state === 'reel' ? 1.35 : 1));
  const floor = b.phase === 1 ? BOSS.hp / 2 : 0;
  b.hp = Math.max(floor, b.hp - amount);
  b.flash = 0.12;
  b.tally = (b.tallyLeft > 0 ? b.tally : 0) + amount;
  b.tallyLeft = 1.8;
  const big = dmg > 40;
  game.freeze = big ? 0.1 : 0.045;
  game.shake = Math.max(game.shake, big ? 0.45 : 0.18);
  const at = { x: b.x + (pl.x - b.x) * 0.3, z: b.z + (pl.z - b.z) * 0.3 };
  burst(fx, at, 1.3 + Math.random() * 0.4, 'spark', big ? 30 : 16, pl.yaw + (Math.random() - 0.5));
  burst(fx, at, 1.3, 'blood', big ? 14 : 7, pl.yaw);
  sfx.hit(big);

  if (b.phase === 1 && b.hp <= floor) {
    b.y = 0;
    enter(b, 'transform');
    b.done = new Set();
    game.slow = 0.5;
    sfx.broken();
  } else if (b.hp <= 0) {
    b.y = 0;
    enter(b, 'dead');
    b.fall = { x: Math.sin(pl.yaw) * 2.6, y: 1.2, z: Math.cos(pl.yaw) * 2.6 };
    game.slow = 1.3;
    game.shake = 0.8;
    game.waves = [];
    game.blades = [];
    sfx.broken();
  } else if (!broken) {
    b.poise -= poise;
    if (b.poise <= 0) breakHim(game);
  }
  return true;
}

export function stepBoss(game, dt) {
  const { boss: b, player: pl, fx } = game;
  b.st += dt;
  b.flash -= dt;
  b.tallyLeft -= dt;
  b.sinceCross += dt;
  if (b.slash && (b.slash.t -= dt) <= 0) b.slash = null;
  if (b.state !== 'stagger') b.poise = Math.min(BOSS.poise, b.poise + dt * 2.2);
  const active = game.screen === 'fight' && game.intro <= 0;

  if (b.state === 'wait') {
    const d = gapOf(b, pl);
    b.yaw = turnTo(b.yaw, heading(b, pl), dt * 4);
    const f = !active ? 0 : d > 3.2 ? (d > 7 ? BOSS.walk * 2.1 : BOSS.walk) : d < 1.8 ? -BOSS.walk * 0.6 : 0;
    const r = active && d < 7 ? b.circle * 1.1 : 0; // he circles while he weighs you up
    const k = Math.min(1, dt * 7);
    const goal = { ...b };
    thrustOf(goal, f, r);
    b.vx += (goal.vx - b.vx) * k;
    b.vz += (goal.vz - b.vz) * k;
    const v = Math.hypot(b.vx, b.vz);
    const before = Math.floor(b.stride * 2);
    b.stride += (v * dt) / (v < 3.2 ? 2.7 : 5);
    if (v > 0.8 && Math.floor(b.stride * 2) !== before) {
      kick(fx, b, 2);
      sfx.step();
    }
    if (active) {
      b.wait -= dt;
      // In his second form he punishes a careless drink.
      if (b.phase === 2 && pl.state === 'heal' && pl.st < 0.1 && d > 3) startAttack(game, 'lunge');
      else if (b.wait <= 0) startAttack(game, choose(game));
    }
  } else if (b.state === 'act') act(game, dt);
  else if (b.state === 'cross') crossStep(game, dt);
  else {
    b.vx *= 1 - Math.min(1, dt * 9);
    b.vz *= 1 - Math.min(1, dt * 9);
  }

  if (b.state === 'spent') {
    if (b.st > 2.2) rest(b);
  } else if (b.state === 'stagger') {
    if (b.st > 3.1) rest(b);
  } else if (b.state === 'reel') {
    if (b.st > 1.35) rest(b);
  } else if (b.state === 'transform') {
    game.eclipse = Math.max(game.eclipse, Math.min(1, (b.st - 0.6) / 1.7));
    if (once(b, 'gather', b.st > 0.6)) sfx.swell();
    if (b.st > 0.6 && b.st < 2.2 && Math.random() < 0.4) burst(fx, b, 1, 'ember', 1);
    if (once(b, 'bloom', b.st > 2.25)) {
      b.phase = 2;
      b.poise = BOSS.poise;
      game.shake = 1;
      game.flash = 0.7;
      game.title = 3.2;
      leaves(fx, b, 1.6, 90);
      burst(fx, b, 1.8, 'ember', 130);
      kick(fx, b, 40);
      if (gapOf(b, pl) < 6 && pl.state !== 'dead') {
        const away = heading(b, pl);
        pl.vx = Math.sin(away) * 15;
        pl.vz = Math.cos(away) * 15;
      }
      sfx.slam();
    }
    b.halo = Math.max(0, Math.min(1, (b.st - 2.25) / 0.9));
    if (b.st > 4.1) rest(b);
  } else if (b.state === 'dead') {
    b.halo = Math.max(0, b.halo - dt);
    if (b.st > 3.4) {
      b.fade = Math.max(0, 1 - (b.st - 3.4) / 2.4);
      game.eclipse = Math.max(0, game.eclipse - dt * 0.4);
      if (b.fade > 0 && Math.random() < 0.5) leaves(fx, b, 0.4, 1, 0.3);
    }
  }

  b.ghostHp = Math.max(b.hp, b.ghostHp + (b.hp - b.ghostHp) * Math.min(1, dt * 2));
  if (b.state !== 'cross') {
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    keepIn(b, ARENA - 0.5);
  }
}

/** Shockwaves, the scythe's arc, and thrown burning stakes. */
export function stepHazards(game, dt) {
  const { player: pl, fx } = game;
  for (const w of game.waves) {
    w.r += 8.8 * dt;
    if (!w.hit && Math.abs(gapOf(w, pl) - w.r) < 0.3 && strikePlayer(game, 20, w, { low: true, heavy: true })) {
      w.hit = true;
      leech(game);
    }
    const a = Math.random() * 6.28;
    if (Math.random() < 0.5) burst(fx, { x: w.x + Math.sin(a) * w.r, z: w.z + Math.cos(a) * w.r }, 0.1, 'dirt', 2);
  }
  for (const s of game.scythes) s.t += dt;
  game.scythes = game.scythes.filter((s) => s.t < 0.4);
  game.waves = game.waves.filter((w) => w.r < 15);

  for (const k of game.blades) {
    k.t += dt;
    if (k.mode === 'aim') {
      if (k.t < k.wait - 0.16) {
        const d = [pl.x - k.x, 0.9 - k.y, pl.z - k.z];
        const l = Math.hypot(...d);
        k.dir = d.map((v) => v / l);
      }
      if (k.t >= k.wait) {
        k.mode = 'fly';
        sfx.swing(1.3);
      }
    } else if (k.mode === 'fly') {
      k.x += k.dir[0] * 21 * dt;
      k.y += k.dir[1] * 21 * dt;
      k.z += k.dir[2] * 21 * dt;
      const result = gapOf(k, pl) < 0.45 && k.y < 1.8 + pl.y ? strikePlayer(game, 16, { x: k.x - k.dir[0], z: k.z - k.dir[2] }, P) : null;
      if (result) {
        k.mode = 'gone';
        if (result === 'hit') leech(game);
      } else if (k.y < 0.3) {
        k.mode = 'stuck';
        k.t = 0;
        kick(fx, k, 9);
        sfx.clink();
      }
    } else if (k.t > 0.8) {
      k.mode = 'gone';
      burst(fx, k, 0.5, 'ember', 8);
    }
  }
  game.blades = game.blades.filter((k) => k.mode !== 'gone');
}
