import { PLAYER as P } from './constants.js';
import { floorAt, headroom, slide } from './level.js';
import { SIDEARM, statsOf } from './weapons.js';
import { fireShot } from './shots.js';
import { sfx } from './audio.js';

const rad = Math.PI / 180;

export function makePlayer(save) {
  const pl = {
    x: 0, y: 0, z: 5, r: P.r, h: P.tall, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, ground: true, lift: 0,
    hp: P.hp, since: 99, dead: false, crouch: 0, crouching: false, sprint: 0, ads: 0, bob: 0, land: 0,
    recoil: 0, sway: 0, shake: 0, nades: P.grenades, throwing: 0, cool: 0, reload: 0, swap: 0, next: null, want: 0, gadget: true, at: 0, shots: 0, hits: 0,
    guns: [],
  };
  equip(pl, save);
  return pl;
}

/** Put the saved loadout in the player's hands, full. */
export function equip(pl, save) {
  pl.guns = [save.primary, SIDEARM].map((id) => {
    const stats = statsOf(id, save.kits[id]);
    return { id, kit: { ...save.kits[id] }, stats, mag: stats.mag, spare: stats.spare, shells: stats.launcher };
  });
  pl.at = 0;
  pl.reload = pl.cool = pl.ads = 0;
  pl.swap = 0.35;
  pl.next = null;
}

export const gunOf = (pl) => pl.guns[pl.at];
export const eyeOf = (pl) => pl.y - pl.lift + (P.tall - 0.12) * (1 - pl.crouch) + (P.low - 0.12) * pl.crouch;

export function aimOf(pl) {
  const p = Math.min(1.5, pl.pitch + pl.recoil);
  const y = pl.yaw + pl.sway;
  return [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)];
}

/** Turn with the mouse. Pulling down against recoil uses up the recoil first. */
export function look(pl, mx, my) {
  const gun = gunOf(pl);
  const slow = 1 / (1 + (gun.stats.zoom - 1) * 0.85 * pl.ads);
  pl.yaw -= mx * 0.0021 * slow;
  let dy = -my * 0.0021 * slow;
  if (dy < 0 && pl.recoil > 0) {
    const eat = Math.min(pl.recoil, -dy);
    pl.recoil -= eat;
    dy += eat;
  }
  pl.pitch = Math.max(-1.45, Math.min(1.45, pl.pitch + dy));
}

export function press(game, code) {
  const pl = game.player;
  const gun = gunOf(pl);
  if (code === 'Mouse0') pl.want = 0.14; // remembered briefly, so quick clicks aren't lost
  else if (code === 'Space' && pl.ground && !pl.crouching) {
    if (headroom(pl) > P.tall + 0.3) {
      pl.vy = P.jump;
      pl.ground = false;
      sfx.jump();
    }
  } else if (code === 'KeyC') pl.crouching = !pl.crouching;
  else if (code === 'KeyR') startReload(pl);
  else if (code === 'KeyG') throwGrenade(game);
  else if (code === 'KeyV') launch(game);
  else if (code === 'KeyF' && gun.kit.side !== 'none') {
    pl.gadget = !pl.gadget;
    sfx.click();
  } else if (code === 'Digit1' || code === 'Digit2') switchTo(pl, code === 'Digit1' ? 0 : 1);
  else if (code === 'KeyQ' || code === 'WheelUp' || code === 'WheelDown') switchTo(pl, 1 - pl.at);
}

function switchTo(pl, at) {
  if (at === pl.at || pl.next !== null) return;
  pl.next = at;
  pl.swap = 0.5;
  pl.reload = 0;
  sfx.swap();
}

function startReload(pl) {
  const gun = gunOf(pl);
  if (pl.reload > 0 || pl.swap > 0 || pl.throwing > 0 || gun.mag >= gun.stats.mag || gun.spare <= 0) return;
  pl.reload = gun.stats.reload;
  sfx.reload(gun.stats.reload);
}

function throwGrenade(game) {
  const pl = game.player;
  if (pl.nades <= 0 || pl.throwing > 0) return;
  pl.nades -= 1;
  pl.throwing = 0.5;
  pl.reload = 0;
  const [dx, dy, dz] = aimOf(pl);
  game.nades.push({ x: pl.x + dx * 0.4, y: eyeOf(pl) - 0.05, z: pl.z + dz * 0.4, vx: dx * 15 + pl.vx * 0.5, vy: dy * 15 + 2.6, vz: dz * 15 + pl.vz * 0.5, fuse: 1.9, mine: true, spin: 0 });
  sfx.toss();
}

function launch(game) {
  const pl = game.player;
  const gun = gunOf(pl);
  if (gun.shells <= 0 || pl.cool > 0 || pl.swap > 0 || pl.reload > 0) return;
  gun.shells -= 1;
  pl.cool = 0.7;
  pl.recoil += 3 * rad;
  pl.shake = 1;
  const [dx, dy, dz] = aimOf(pl);
  game.nades.push({ x: pl.x + dx * 0.6, y: eyeOf(pl) - 0.12, z: pl.z + dz * 0.6, vx: dx * 34, vy: dy * 34 + 1.6, vz: dz * 34, fuse: 5, mine: true, shell: true, spin: 0 });
  game.events.push({ type: 'launch' });
  sfx.launch();
}

/** Current cone of fire, in degrees. */
export function spreadOf(pl) {
  const s = gunOf(pl).stats;
  const laser = gunOf(pl).kit.side === 'laser' && !pl.gadget ? 1 / 0.6 : 1; // switched off, it does nothing
  const moving = Math.hypot(pl.vx, pl.vz) / P.walk;
  const hip = s.hip * laser * (1 + moving * 0.45) * (1 - pl.crouch * 0.3) + pl.recoil * 16;
  const aim = s.aim * (1 + moving * 0.8) + pl.recoil * (s.pellets > 1 ? 2 : 3);
  return hip + (aim - hip) * pl.ads + (pl.ground ? 0 : 2.4);
}

export function hurtPlayer(game, dmg, from) {
  const pl = game.player;
  if (pl.dead || game.screen !== 'play') return;
  pl.hp -= dmg;
  pl.since = 0;
  pl.shake = Math.min(1.2, pl.shake + dmg * 0.02);
  game.hurts.push({ yaw: Math.atan2(-(from.x - pl.x), -(from.z - pl.z)), life: 1.1, k: Math.min(1, dmg / 30) });
  sfx.hurt();
  if (pl.hp > 0) return;
  pl.hp = 0;
  pl.dead = true;
}

export function stepPlayer(game, dt) {
  const pl = game.player;
  const { held } = game.input;
  const gun = gunOf(pl);
  const s = gun.stats;
  const on = (...codes) => codes.some((c) => held.has(c));
  const f = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0);
  const r = (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0);
  const len = Math.hypot(f, r) || 1;

  const wantAim = on('Mouse2') && pl.reload <= 0 && pl.swap <= 0 && pl.throwing <= 0;
  const run = on('ShiftLeft', 'ShiftRight') && f > 0 && !wantAim && !on('Mouse0') && pl.reload <= 0;
  if (run && pl.crouching && headroom(pl) > P.tall) pl.crouching = false;
  pl.sprint += ((run ? 1 : 0) - pl.sprint) * Math.min(1, dt * 10);
  pl.ads = Math.max(0, Math.min(1, pl.ads + (wantAim ? dt / s.ads : -dt / (s.ads * 0.75))));
  const low = pl.crouching || (pl.crouch > 0.5 && headroom(pl) < P.tall);
  pl.crouch = Math.max(0, Math.min(1, pl.crouch + (low ? dt : -dt) * 6));
  pl.h = P.tall + (P.low - P.tall) * pl.crouch;

  const top = (run ? P.sprint : P.walk + (P.crouch - P.walk) * pl.crouch) * s.move * (1 - pl.ads * 0.38);
  const sin = Math.sin(pl.yaw);
  const cos = Math.cos(pl.yaw);
  const wx = ((-sin * f + cos * r) / len) * top;
  const wz = ((-cos * f - sin * r) / len) * top;
  const grip = Math.min(1, dt * (pl.ground ? 13 : 2.4));
  pl.vx += (wx - pl.vx) * grip;
  pl.vz += (wz - pl.vz) * grip;
  slide(pl, pl.vx * dt, pl.vz * dt);
  for (const b of game.barrels) {
    const d = Math.hypot(pl.x - b.x, pl.z - b.z);
    if (b.hp <= 0 || pl.y > 0.8 || d > pl.r + 0.29 || d < 0.01) continue;
    slide(pl, ((pl.x - b.x) / d) * (pl.r + 0.29 - d), ((pl.z - b.z) / d) * (pl.r + 0.29 - d));
  }

  // Up and down.
  const floor = floorAt(pl);
  if (pl.ground && pl.y - floor > 0.4) pl.ground = false; // walked off an edge
  if (pl.ground) {
    pl.lift -= pl.y - floor;
    pl.y = floor;
  } else {
    pl.vy -= P.gravity * dt;
    const up = pl.vy * dt;
    if (up > 0 && headroom(pl) < pl.h + up) pl.vy = 0;
    else pl.y += up;
    if (pl.vy < 0 && pl.y <= floor) {
      pl.y = floor;
      pl.ground = true;
      pl.land = Math.min(1, -pl.vy / 8);
      sfx.land(pl.land);
      pl.vy = 0;
    }
  }
  pl.lift *= Math.exp(-dt * 13);
  pl.land = Math.max(0, pl.land - dt * 4);
  const v = Math.hypot(pl.vx, pl.vz);
  const was = Math.floor(pl.bob);
  if (pl.ground) pl.bob += v * dt * (run ? 0.42 : 0.52);
  if (Math.floor(pl.bob) !== was && v > 1) sfx.step(pl.y < 0.1, pl.crouch ? 0.4 : run ? 1.3 : 0.8);

  // Health.
  pl.since += dt;
  if (pl.since > P.healAfter && pl.hp < P.hp) pl.hp = Math.min(P.hp, pl.hp + P.heal * dt);

  // Hands.
  pl.cool -= dt;
  pl.want -= dt;
  pl.throwing = Math.max(0, pl.throwing - dt);
  pl.shake = Math.max(0, pl.shake - dt * 3);
  if (pl.swap > 0) {
    pl.swap -= dt;
    if (pl.next !== null && pl.swap < 0.25) {
      pl.at = pl.next;
      pl.next = null;
    }
  }
  if (pl.reload > 0) {
    pl.reload -= dt;
    if (pl.reload <= 0) {
      const n = Math.min(gun.stats.mag - gun.mag, gun.spare);
      gun.mag += n;
      gun.spare -= n;
    }
  }
  const firing = held.has('Mouse0');
  const ready = pl.cool <= 0 && pl.swap <= 0 && pl.throwing <= 0 && pl.next === null;
  if (ready && (pl.want > 0 || (s.auto && firing))) {
    if (gun.mag > 0) {
      pl.want = 0;
      pl.reload = 0;
      gun.mag -= 1;
      pl.cool = 60 / s.rpm;
      fireShot(game, s, spreadOf(pl));
      const calm = 1 - pl.crouch * 0.22;
      pl.recoil += s.kick * rad * calm * (0.85 + Math.random() * 0.3);
      pl.yaw += (Math.random() - 0.5) * 2 * s.side * rad * calm;
      pl.shake = Math.min(0.7, pl.shake + s.kick * 0.09);
    } else if (pl.want > 0) {
      pl.want = 0;
      sfx.dry();
      startReload(pl);
    }
  }
  if (gun.mag === 0 && !firing && pl.cool < -0.15) startReload(pl);
  pl.recoil *= Math.exp(-dt * (firing && s.auto ? 3.2 : 7));
}
