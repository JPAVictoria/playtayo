import {
  ANIMALS,
  AIR_ACCEL,
  COYOTE,
  DASH_TIME,
  DROP_TIME,
  FALL_GRAV,
  GRAV,
  GROUND_ACCEL,
  JUMP_BUFFER,
  JUMP_CUT,
  MAX_FALL,
  PLAYER_H,
  PLAYER_W,
  RUN_SPEED,
  SLIP_FACTOR,
  VIEW_W,
  WALL_LOCK,
} from './constants.js';

const HW = PLAYER_W / 2;

export function makePlayer(index, animal, color, x) {
  return {
    index,
    animal,
    color,
    hat: 'none',
    x,
    y: 0, // feet height
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    onGround: true,
    ground: null,
    coyote: 0,
    jumpBuf: 0,
    airJumps: 0,
    dropT: 0,
    dashes: 1, // Tarsier: one dash per jump
    dashT: 0,
    slamming: false, // Pangolin: curled up and dropping
    gliding: false, // Maya
    wallLock: 0,
    jumping: false,
    climbing: false,
    squash: 0,
    landSpeed: 0,
    speedMul: 1,
    stun: 0, // seconds without control
    streak: 0, // platforms climbed in a row without falling
    lastLand: 0, // height of the last landing
    events: [], // things that happened this step, e.g. 'jump', 'land' (for sound/effects)
  };
}

function approach(v, target, amount) {
  if (v < target) return Math.min(target, v + amount);
  return Math.max(target, v - amount);
}

// -1 touching left edge, 1 touching right edge, 0 neither.
function wallSide(pl) {
  if (pl.x - HW <= 2) return -1;
  if (pl.x + HW >= VIEW_W - 2) return 1;
  return 0;
}

function findVine(world, pl) {
  for (const v of world.vines) {
    if (Math.abs(pl.x - v.x) < HW && pl.y + PLAYER_H * 0.5 > v.bottom && pl.y < v.top) return v;
  }
  return null;
}

/** Advance one player by one fixed step. `pad` is that player's input. */
export function stepPlayer(pl, world, pad, dt) {
  const a = ANIMALS[pl.animal];
  pl.events.length = 0;

  pl.coyote = pl.onGround ? COYOTE : Math.max(0, pl.coyote - dt);
  pl.jumpBuf = pad.jumpPressed ? JUMP_BUFFER : Math.max(0, pl.jumpBuf - dt);
  pl.dropT = Math.max(0, pl.dropT - dt);
  pl.dashT = Math.max(0, pl.dashT - dt);
  pl.wallLock = Math.max(0, pl.wallLock - dt);
  pl.squash = Math.max(0, pl.squash - dt * 1.5);

  // Ride moving logs.
  if (pl.onGround && pl.ground && pl.ground.dx) pl.x += pl.ground.dx;

  // Steering.
  const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
  if (dir && !pl.wallLock) pl.facing = dir;
  let accel = pl.onGround ? GROUND_ACCEL : AIR_ACCEL;
  if (pl.onGround && pl.ground && pl.ground.type === 'leaf' && !a.sturdy) accel *= SLIP_FACTOR;
  if (!pl.wallLock) pl.vx = approach(pl.vx, dir * RUN_SPEED * (a.run ?? 1) * pl.speedMul, accel * dt);

  // Drop through a branch.
  if (pad.downPressed && pl.onGround && pl.ground && pl.ground.type !== 'ground') {
    pl.dropT = DROP_TIME;
    pl.onGround = false;
    pl.coyote = 0;
    pl.vy = -60;
    pl.events.push('drop');
  } else if (pad.downPressed && !pl.onGround && a.dash && pl.dashes > 0) {
    // Tarsier: a flat burst in the direction it's facing.
    pl.dashes -= 1;
    pl.dashT = DASH_TIME;
    pl.wallLock = DASH_TIME;
    pl.vx = pl.facing * a.dash;
    pl.vy = 0;
    pl.jumping = false;
    pl.events.push('dash');
  } else if (pad.downPressed && !pl.onGround && a.slam && !pl.slamming) {
    // Pangolin: drop hard, then bounce off whatever it hits.
    pl.slamming = true;
    pl.vy = -a.slam;
    pl.jumping = false;
    pl.events.push('slam');
  }

  // Monkey: hold jump on a vine to climb.
  const vine = a.climb ? findVine(world, pl) : null;
  const wasClimbing = pl.climbing;
  pl.climbing = !!vine && pad.jump && !pl.onGround;
  if (pl.climbing) {
    pl.vy = a.climb;
    pl.vx *= 0.8;
    pl.jumping = false;
    pl.airJumps = 0;
    if (!wasClimbing) pl.events.push('grab');
  }

  // Jumping.
  if (pl.jumpBuf > 0 && !pl.climbing) {
    const wall = a.wallJump && !pl.onGround && pl.coyote <= 0 ? wallSide(pl) : 0;
    if (pl.onGround || pl.coyote > 0) {
      pl.vy = a.jump;
      pl.onGround = false;
      pl.coyote = 0;
      pl.jumpBuf = 0;
      pl.jumping = true;
      pl.airJumps = a.doubleJump ? 1 : 0;
      pl.events.push('jump');
    } else if (wall) {
      pl.vy = a.jump * 0.95;
      pl.vx = -wall * RUN_SPEED * 1.15;
      pl.facing = -wall;
      pl.wallLock = WALL_LOCK;
      pl.jumpBuf = 0;
      pl.jumping = true;
      pl.events.push('walljump');
    } else if (pl.airJumps > 0) {
      pl.vy = a.doubleJump;
      pl.airJumps -= 1;
      pl.jumpBuf = 0;
      pl.jumping = true;
      pl.events.push('doublejump');
    }
  }

  // Short hop: letting go of jump early cuts the rise.
  if (pl.jumping && !pad.jump && pl.vy > 0) {
    pl.vy *= JUMP_CUT;
    pl.jumping = false;
  }
  if (pl.vy <= 0) pl.jumping = false;

  // Gravity, with a slow slide for the Cat when pushing into a wall.
  pl.gliding = false;
  if (pl.dashT > 0) {
    pl.vy = Math.max(0, pl.vy);
  } else if (!pl.climbing) {
    pl.vy = Math.max(-MAX_FALL, pl.vy - GRAV * (pl.vy < 0 ? FALL_GRAV : 1) * dt);
    const wall = wallSide(pl);
    if (a.wallJump && wall && dir === wall && pl.vy < -220) pl.vy = -220;
    if (a.glide && pad.jump && pl.vy < -a.glide) {
      pl.vy = -a.glide;
      pl.gliding = true;
    }
  }

  // Move and collide.
  const prevFeet = pl.y;
  pl.x += pl.vx * dt;
  if (pl.x < HW) {
    pl.x = HW;
    if (pl.vx < 0) pl.vx = 0;
  } else if (pl.x > VIEW_W - HW) {
    pl.x = VIEW_W - HW;
    if (pl.vx > 0) pl.vx = 0;
  }
  pl.y += pl.vy * dt;

  const wasOnGround = pl.onGround;
  const fallSpeed = pl.vy;
  pl.onGround = false;
  pl.ground = null;
  if (pl.vy <= 0) {
    let best = null;
    for (const p of world.platforms) {
      if (pl.dropT > 0 && p.type !== 'ground') continue;
      if (prevFeet < p.y - 0.01 || pl.y > p.y) continue;
      if (pl.x + HW <= p.x || pl.x - HW >= p.x + p.w) continue;
      if (!best || p.y > best.y) best = p;
    }
    if (best) {
      pl.y = best.y;
      pl.vy = 0;
      pl.onGround = true;
      pl.ground = best;
      pl.airJumps = a.doubleJump ? 1 : 0; // Bunny keeps its double jump after walking off an edge
      pl.climbing = false;
      if (!wasOnGround) {
        pl.squash = Math.min(0.28, -fallSpeed / 3400);
        pl.landSpeed = -fallSpeed;
        pl.events.push('land');
      }
      pl.dashes = 1;
      if (pl.slamming) {
        pl.slamming = false;
        pl.onGround = false;
        pl.vy = a.bounce;
        pl.events.push('bounce');
      }
    }
  }
}
