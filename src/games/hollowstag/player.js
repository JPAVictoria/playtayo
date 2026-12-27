import { ARENA, PLAYER } from './constants.js';
import { burst, glint, kick } from './fx.js';
import { sfx } from './audio.js';
import { gapOf, heading, keepIn, seen, thrustOf, turnTo, wrap } from './space.js';

// Attacks. segs drive the animation: [from, to, clip, clip from, clip to], all in seconds.
// hit: [from, to]; push: [from, to, speed]; next: when another action may begin.
const MOVES = {
  light0: { dur: 0.66, next: 0.36, cost: 14, dmg: 21, poise: 7, reach: 2.25, hit: [0.14, 0.24], push: [0.08, 0.2, 4.5], segs: [[0, 0.13, 'Sword_Regular_A', 0.02, 0.18], [0.13, 0.24, 'Sword_Regular_A', 0.18, 0.31], [0.24, 0.36, 'Sword_Regular_A', 0.31, 0.43], [0.36, 0.66, 'Sword_Regular_A_Rec', 0, 0.7]] },
  light1: { dur: 0.66, next: 0.36, cost: 14, dmg: 21, poise: 7, reach: 2.25, hit: [0.14, 0.24], push: [0.08, 0.2, 4.5], segs: [[0, 0.13, 'Sword_Regular_B', 0.04, 0.19], [0.13, 0.24, 'Sword_Regular_B', 0.19, 0.32], [0.24, 0.36, 'Sword_Regular_B', 0.32, 0.5], [0.36, 0.66, 'Sword_Regular_B_Rec', 0, 0.7]] },
  light2: { dur: 0.82, next: 0.5, cost: 17, dmg: 29, poise: 11, reach: 2.45, hit: [0.25, 0.36], push: [0.17, 0.33, 6.5], segs: [[0, 0.24, 'Sword_Regular_C', 0.36, 0.58], [0.24, 0.35, 'Sword_Regular_C', 0.58, 0.71], [0.35, 0.5, 'Sword_Regular_C', 0.71, 0.95], [0.5, 0.82, 'Sword_Regular_C', 0.95, 1.7]] },
  heavy: { dur: 1.12, next: 0.84, cost: 30, dmg: 58, poise: 24, reach: 2.45, hit: [0.5, 0.6], push: [0.36, 0.56, 6.5], segs: [[0, 0.46, 'Sword_Heavy_Combo', 2.16, 2.5], [0.46, 0.6, 'Sword_Heavy_Combo', 2.5, 2.65], [0.6, 0.82, 'Sword_Heavy_Combo', 2.65, 3.1], [0.82, 1.12, 'Sword_Heavy_Combo', 3.2, 3.95]] },
};
const PLUNGE = { dmg: 50, poise: 24, reach: 2.5 };

export function makePlayer(x, z, yaw) {
  return {
    who: 'player', x, y: 0, z, yaw, vx: 0, vz: 0, vy: 0, stride: 0,
    hp: PLAYER.hp, ghostHp: PLAYER.hp, stamina: PLAYER.stamina, rest: 0, flasks: PLAYER.flasks,
    state: 'idle', st: 0, move: null, combo: 0, comboLeft: 0, landed: false, healed: false, turned: 9,
    want: null, wantLeft: 0, safe: 0, flash: 0, fade: 1, fall: null, tip: null,
  };
}

/** Remember a key press briefly, so a slightly early one still counts. */
export function askFor(pl, action) {
  pl.want = action;
  pl.wantLeft = 0.26;
}

function enter(pl, state) {
  pl.state = state;
  pl.st = 0;
  pl.landed = false;
}

function spend(pl, cost) {
  pl.stamina = Math.max(0, pl.stamina - cost);
  pl.rest = PLAYER.regenDelay;
}

/** Where the movement keys point, in the world, given where the camera looks. */
function wishOf(game) {
  if (game.screen !== 'fight' || game.intro > 0) return null;
  const { held } = game.input;
  const f = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0);
  const r = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
  return f || r ? wrap(game.cam.yaw - Math.atan2(r, f)) : null;
}

// Swings home in on the boss when he is close, even with the lock off.
function aim(game, wish) {
  const { player: pl, boss } = game;
  if (boss.fade > 0.5 && (game.lock || gapOf(pl, boss) < 3.6)) return heading(pl, boss);
  return wish ?? pl.yaw;
}

function begin(game, pl, wish) {
  const act = pl.want;
  if (!act) return;
  if (act !== 'heal' && pl.stamina < 6) {
    if (pl.wantLeft > 0.24) game.noStamina = 0.4;
    return; // stays remembered in case stamina returns in time
  }
  pl.want = null;
  if (act === 'roll') {
    pl.yaw = wish ?? pl.yaw + Math.PI; // no direction held: roll away
    enter(pl, 'roll');
    spend(pl, PLAYER.rollCost);
    sfx.roll();
    kick(game.fx, pl, 5);
  } else if (act === 'jump') {
    enter(pl, 'air');
    pl.vy = PLAYER.jumpSpeed;
    pl.y = 0.01;
    spend(pl, PLAYER.jumpCost);
    sfx.jump();
    kick(game.fx, pl, 4);
  } else if (act === 'parry') {
    pl.yaw = aim(game, wish);
    enter(pl, 'parry');
    spend(pl, PLAYER.parryCost);
    sfx.raise();
  } else if (act === 'heal') {
    if (!pl.flasks) return;
    enter(pl, 'heal');
    pl.flasks -= 1;
    pl.healed = false;
  } else {
    const key = act === 'heavy' ? 'heavy' : `light${pl.comboLeft > 0 ? pl.combo : 0}`;
    pl.move = MOVES[key];
    pl.combo = act === 'light' ? (Number(key.slice(5)) + 1) % 3 : 0;
    pl.aim = aim(game, wish);
    pl.cued = false;
    enter(pl, 'attack');
    spend(pl, pl.move.cost);
  }
}

/**
 * A blow arrives. `from` is where it came from.
 *   low    sweeps the ground: rolling won't help, jumping will
 *   parry  can be turned aside with a well-timed parry
 *   heavy  knocks you off your feet
 * Returns 'hit', 'parry' or null.
 */
export function strikePlayer(game, dmg, from, { low = false, parry = false, heavy = false } = {}) {
  const pl = game.player;
  if (pl.state === 'dead' || game.boss.state === 'dead') return null;
  if (low && pl.y > PLAYER.clear) return null;
  if (!low && pl.state === 'roll' && pl.st > PLAYER.safeFrom && pl.st < PLAYER.safeTo) return null;
  if (pl.safe > 0) return null;
  if (parry && pl.state === 'parry' && pl.st > PLAYER.parryFrom && pl.st < PLAYER.parryTo && Math.abs(wrap(heading(pl, from) - pl.yaw)) < 1.5) {
    pl.turned = 0;
    pl.safe = 0.45;
    pl.st = Math.max(pl.st, 0.3); // free to answer almost at once
    pl.stamina = Math.min(PLAYER.stamina, pl.stamina + 24);
    const at = { x: pl.x + Math.sin(pl.yaw) * 0.7, z: pl.z + Math.cos(pl.yaw) * 0.7 };
    burst(game.fx, at, 1.35, 'spark', 46);
    glint(game.fx, { tip: [at.x, 1.35, at.z] });
    game.freeze = 0.12;
    game.shake = Math.max(game.shake, 0.5);
    sfx.parry();
    return 'parry';
  }
  pl.hp = Math.max(0, pl.hp - dmg);
  pl.flash = 0.16;
  pl.want = null;
  const away = heading(from, pl);
  const v = heavy ? 6.5 : 3.4 + dmg * 0.07;
  pl.vx = Math.sin(away) * v;
  pl.vz = Math.cos(away) * v;
  pl.comboLeft = 0;
  if (pl.hp <= 0 || heavy) {
    // Off your feet: the ragdoll in view/ragdoll.js takes over the body.
    enter(pl, pl.hp > 0 ? 'down' : 'dead');
    pl.fall = { x: pl.vx, y: low ? 3.6 : 2.6, z: pl.vz };
    pl.safe = 2.6;
  } else {
    pl.yaw = away + Math.PI;
    enter(pl, 'hurt');
    pl.safe = 0.62;
  }
  burst(game.fx, pl, 1.1, 'blood', 26, away);
  game.freeze = 0.07;
  game.shake = Math.max(game.shake, 0.35 + dmg / 80);
  sfx.hurt();
  return 'hit';
}

function land(game, pl) {
  pl.y = 0;
  pl.vy = 0;
  kick(game.fx, pl, 6);
  sfx.land();
}

export function stepPlayer(game, dt) {
  const pl = game.player;
  const wish = wishOf(game);
  const canAct = game.screen === 'fight' && game.intro <= 0;

  pl.st += dt;
  pl.wantLeft -= dt;
  if (pl.wantLeft <= 0) pl.want = null;
  pl.comboLeft -= dt;
  pl.safe -= dt;
  pl.flash -= dt;
  pl.rest -= dt;
  pl.turned += dt;
  if (pl.rest <= 0 && pl.state !== 'dead') pl.stamina = Math.min(PLAYER.stamina, pl.stamina + PLAYER.regen * dt);

  if (pl.state === 'idle' && canAct) begin(game, pl, wish);

  if (pl.state === 'idle') {
    pl.running = wish !== null && game.input.held.has('ShiftLeft') && pl.stamina > 2;
    if (pl.running) {
      pl.stamina = Math.max(0, pl.stamina - PLAYER.sprintCost * dt);
      pl.rest = 0.25;
    }
    const speed = wish === null ? 0 : pl.running ? PLAYER.sprint : PLAYER.jog;
    const k = Math.min(1, dt * 11);
    pl.vx += (Math.sin(wish ?? 0) * speed - pl.vx) * k;
    pl.vz += (Math.cos(wish ?? 0) * speed - pl.vz) * k;
    const locked = game.lock && game.boss.fade > 0.5 && !pl.running;
    const goal = locked ? heading(pl, game.boss) : wish;
    if (goal !== null) pl.yaw = turnTo(pl.yaw, goal, dt * 11);
    const v = Math.hypot(pl.vx, pl.vz);
    const before = Math.floor(pl.stride * 2);
    // One stride per animation cycle, matched to ground speed so feet don't slide.
    pl.stride += (v * dt) / (v < 2.6 ? 2.0 : v < 5.4 ? 3.7 : 4.4);
    if (v > 1 && Math.floor(pl.stride * 2) !== before) {
      kick(game.fx, pl, pl.running ? 3 : 1);
      sfx.step();
    }
  } else if (pl.state === 'air') {
    // Some steering in the air; a slash becomes a plunging blow.
    if (wish !== null) {
      pl.vx += (Math.sin(wish) * PLAYER.jog - pl.vx) * Math.min(1, dt * 3);
      pl.vz += (Math.cos(wish) * PLAYER.jog - pl.vz) * Math.min(1, dt * 3);
    }
    if (game.lock && game.boss.fade > 0.5) pl.yaw = turnTo(pl.yaw, heading(pl, game.boss), dt * 8);
    pl.vy -= PLAYER.gravity * dt;
    pl.y += pl.vy * dt;
    if ((pl.want === 'light' || pl.want === 'heavy') && pl.y > 0.4 && pl.stamina > 5) {
      pl.want = null;
      pl.yaw = aim(game, wish);
      enter(pl, 'plunge');
      spend(pl, 18);
      pl.vy = Math.max(pl.vy, 1.4);
      sfx.swing(0.75);
    } else if (pl.y <= 0) {
      land(game, pl);
      enter(pl, 'idle');
      pl.touch = 0.22;
    }
  } else if (pl.state === 'plunge') {
    if (pl.y > 0) {
      const near = gapOf(pl, game.boss) < 1.2;
      thrustOf(pl, near ? 0 : 5);
      pl.vy -= PLAYER.gravity * 1.5 * dt;
      pl.y += pl.vy * dt;
      if (pl.y <= 0) {
        land(game, pl);
        pl.st = 10; // the animation reads this as "has struck"
        const [f, r] = seen(pl, game.boss);
        if (Math.hypot(f, r) < PLUNGE.reach && f > -0.4) game.strikeBoss(PLUNGE.dmg, PLUNGE.poise);
      }
    } else {
      pl.vx = pl.vz = 0;
      if (pl.st > 10.42) enter(pl, 'idle');
    }
  } else if (pl.state === 'roll') {
    const k = Math.min(1, pl.st / PLAYER.rollTime);
    thrustOf(pl, PLAYER.rollSpeed * (k < 0.7 ? 1 : 1 - (k - 0.7) * 2.2));
    if (k >= 1 || (pl.st > 0.45 && pl.want)) {
      enter(pl, 'idle');
      begin(game, pl, wish);
    }
  } else if (pl.state === 'attack') {
    const m = pl.move;
    if (pl.st < m.hit[1]) pl.yaw = turnTo(pl.yaw, pl.aim, dt * 22);
    const near = gapOf(pl, game.boss) < 1.25 && game.boss.fade > 0.5;
    if (pl.st > m.push[0] && pl.st < m.push[1] && !near) thrustOf(pl, m.push[2]);
    else {
      pl.vx *= 1 - Math.min(1, dt * 14);
      pl.vz *= 1 - Math.min(1, dt * 14);
    }
    if (!pl.cued && pl.st > m.hit[0] - 0.03) {
      pl.cued = true;
      sfx.swing(m === MOVES.heavy ? 0.7 : 1);
    }
    if (!pl.landed && pl.st >= m.hit[0] && pl.st <= m.hit[1]) {
      const [f, r] = seen(pl, game.boss);
      if (Math.hypot(f, r) < m.reach && Math.abs(Math.atan2(r, f)) < 1.2 && game.strikeBoss(m.dmg, m.poise)) pl.landed = true;
    }
    if (pl.st >= m.next && (pl.want || wish !== null)) {
      pl.comboLeft = pl.want ? 0.1 : 0.3;
      enter(pl, 'idle');
      begin(game, pl, wish);
    } else if (pl.st >= m.dur) {
      pl.comboLeft = 0.25;
      enter(pl, 'idle');
    }
  } else if (pl.state === 'parry') {
    pl.vx *= 1 - Math.min(1, dt * 12);
    pl.vz *= 1 - Math.min(1, dt * 12);
    if (pl.st > PLAYER.parryTime || (pl.turned < 0.6 && pl.st > 0.4 && pl.want)) {
      enter(pl, 'idle');
      begin(game, pl, wish);
    }
  } else if (pl.state === 'heal') {
    pl.vx = Math.sin(wish ?? 0) * (wish === null ? 0 : 1.1);
    pl.vz = Math.cos(wish ?? 0) * (wish === null ? 0 : 1.1);
    if (!pl.healed && pl.st > 0.65) {
      pl.healed = true;
      pl.hp = Math.min(PLAYER.hp, pl.hp + PLAYER.heal);
      burst(game.fx, pl, 1, 'gold', 30);
      sfx.heal();
    }
    if (pl.st > 1.15) enter(pl, 'idle');
  } else {
    // hurt, down, rise, dead
    const drag = 1 - Math.min(1, dt * (pl.state === 'hurt' ? 7 : 2.6));
    pl.vx *= drag;
    pl.vz *= drag;
    if (pl.y > 0) {
      pl.vy -= PLAYER.gravity * dt;
      pl.y = Math.max(0, pl.y + pl.vy * dt);
    }
    if (pl.state === 'hurt' && pl.st > 0.4) enter(pl, 'idle');
    else if (pl.state === 'down' && pl.st > 1.15) enter(pl, 'rise');
    else if (pl.state === 'rise') {
      pl.vx = pl.vz = 0;
      if (pl.st > 0.95 || (pl.st > 0.6 && pl.want)) {
        enter(pl, 'idle');
        pl.safe = 0.35;
      }
    }
  }

  pl.touch = Math.max(0, (pl.touch ?? 0) - dt);
  pl.ghostHp = Math.max(pl.hp, pl.ghostHp + (pl.hp - pl.ghostHp) * Math.min(1, dt * 2.2));
  pl.x += pl.vx * dt;
  pl.z += pl.vz * dt;
  keepIn(pl, ARENA);
}
