import { BOOST, CARS, DRAFT, GRAVITY, SEA, STEP } from './constants.js';
import { TRACK, groundAt, inGap, lapPlace, locate, project, sample, wrapAngle } from './track.js';

// Arcade handling: the car has a heading and a velocity, and grip turns one towards the other.
// In a drift the velocity carves the corner while the nose hangs inside it.
const LONG = 1.35; // half the wheelbase
const REACH = 1.0; // half the track width
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const toward = (v, to, rate) => v + (to - v) * (1 - Math.exp(-rate * STEP));

export function makeCar(kind, paint, s, lat) {
  const car = {
    kind, paint, spec: CARS[kind],
    controls: { gas: 0, brake: 0, steer: 0, drift: false },
    camera: 'chase',
    total: 0, // distance raced since the line; laps are counted from this
    laps: 0,
    lapStart: 0,
    lapTimes: [],
    finish: null,
  };
  place(car, s, lat);
  car.total = s > TRACK.len / 2 ? s - TRACK.len : s;
  return car;
}

/** Put a car on the main road, standing still. */
function place(car, s, lat, speed = 0) {
  const p = sample(TRACK.main, s);
  const [x, z] = [p.x - Math.cos(p.yaw) * lat, p.z + Math.sin(p.yaw) * lat];
  Object.assign(car, {
    x, z, y: p.y + lat * p.bank, vy: 0, yaw: p.yaw, vx: Math.sin(p.yaw) * speed, vz: Math.cos(p.yaw) * speed,
    speed, steer: 0, grounded: true, airTime: 0,
    drift: 0, charge: 0, level: 0, boost: 0, draft: 0,
    pitch: 0, roll: 0, lean: 0, dive: 0, squash: 0,
    slip: 0, spin: 0, scrape: 0, sunk: 0, stuck: 0, wrong: 0,
    hints: { main: -1, short: -1 },
  });
  car.at = locate(x, z, car.hints);
}

export function resetCar(car, game, wait = 0) {
  // From the cliff path or the inlet, come back on the road just ahead of where it went wrong.
  let s = lapPlace(car.at);
  if (car.at.path.id === 'main' && inGap(s)) s = TRACK.main.gap.to + 8;
  const { gap } = TRACK.main;
  if (s > gap.from - 45 && s < gap.from) s = gap.from - 85; // leave room for a run-up
  place(car, s, 0, 0);
  car.hold = wait;
  car.safe = 1.5;
  game.events.push({ type: 'reset', car });
}

function endDrift(car, game, reward) {
  if (reward && car.level > 0) {
    car.boost = Math.max(car.boost, BOOST.time[car.level - 1]);
    game.events.push({ type: 'boost', car, level: car.level });
  }
  car.drift = 0;
  car.charge = 0;
  car.level = 0;
}

export function stepCar(car, game) {
  const { spec, controls } = car;
  car.safe = Math.max(0, (car.safe || 0) - STEP);
  if (car.hold > 0) {
    car.hold -= STEP;
    return;
  }
  if (car.sunk > 0) {
    car.sunk += STEP;
    car.y -= STEP * 1.2;
    if (car.sunk > 1.1) resetCar(car, game, 0.2);
    return;
  }

  car.steer = toward(car.steer, controls.steer, controls.steer ? 7 : 11);
  let fx = Math.sin(car.yaw);
  let fz = Math.cos(car.yaw);
  let along = car.vx * fx + car.vz * fz;
  let side = -car.vx * fz + car.vz * fx; // to the right
  const speed = Math.hypot(car.vx, car.vz);
  const rough = car.at.path.id === 'short';
  const verge = car.grounded && Math.abs(car.at.lat) > car.at.path.half + 0.3;

  // Drift: hold the key while turning. Letting go cashes it in.
  if (!car.drift && controls.drift && car.grounded && along > 15 && Math.abs(controls.steer) > 0.3) {
    car.drift = Math.sign(controls.steer);
    game.events.push({ type: 'drift', car });
  }
  if (car.drift && (!controls.drift || along < 10)) endDrift(car, game, along >= 10);

  if (car.grounded) {
    const boosting = car.boost > 0;
    const top = spec.top * (boosting ? BOOST.top : 1) * (1 + (DRAFT.top - 1) * car.draft) * (verge ? 0.62 : 1);
    if (controls.gas) {
      const k = along / top;
      along += STEP * (k < 1 ? spec.accel * (1 - k ** 1.7) + 1.2 * (1 - k) : Math.max(-9, (1 - k) * 60));
    } else if (!controls.brake) along -= STEP * (along > 0 ? 3.5 + along * 0.06 : 0);
    if (boosting && along < top) along += STEP * BOOST.push;
    if (car.draft > 0 && along < top) along += STEP * DRAFT.push * car.draft;
    if (controls.brake) along -= STEP * (along > 0.5 ? 34 : along > -11 ? 11 : 0);
    if (!controls.gas && !controls.brake && Math.abs(along) < 0.4) along = 0;
    if (Math.abs(along) > 1) along -= Math.sin(car.pitch) * STEP * 7; // hills

    const back = along < 0 ? -1 : 1;
    if (car.drift) {
      // The velocity follows the bend, wider or tighter with the steering; the nose leads it.
      const into = controls.steer * car.drift; // -1 steering out, +1 steering in
      const pull = spec.slide * (0.62 + into * 0.5);
      const w = car.drift * Math.min(1.7, pull / Math.max(9, speed));
      const dir = Math.atan2(car.vx, car.vz) - w * STEP; // steering right lowers yaw
      const v = Math.max(0, Math.hypot(along, side) - STEP * (1.8 + (1 + into) * 0.9));
      const lead = 0.36 + 0.16 * into;
      car.yaw += wrapAngle(dir - car.drift * lead - car.yaw) * (1 - Math.exp(-7 * STEP));
      fx = Math.sin(car.yaw);
      fz = Math.cos(car.yaw);
      car.vx = Math.sin(dir) * v;
      car.vz = Math.cos(dir) * v;
      car.charge += STEP * spec.charge * (0.75 + 0.35 * Math.max(0, into));
      const level = BOOST.at.filter((t) => car.charge >= t).length;
      if (level > car.level) game.events.push({ type: 'charge', car, level });
      car.level = level;
    } else {
      const pull = spec.turn * (rough ? 0.85 : 1) * (verge ? 0.75 : 1);
      const w = car.steer * Math.min(1.75, pull / Math.max(6, Math.abs(along))) * clamp(Math.abs(along) / 5, 0, 1) * back;
      car.yaw -= w * STEP;
      // Grip pulls the slide back in line and keeps most of its speed.
      const lost = side * (1 - Math.exp(-(rough ? 6 : 8.5) * STEP));
      side -= lost;
      along -= Math.abs(w) * Math.abs(along) * STEP * 0.09;
      fx = Math.sin(car.yaw);
      fz = Math.cos(car.yaw);
      car.vx = fx * along - fz * side;
      car.vz = fz * along + fx * side;
    }
  } else {
    car.yaw -= car.steer * STEP * 0.5;
  }
  car.boost = Math.max(0, car.boost - STEP);

  car.x += car.vx * STEP;
  car.z += car.vz * STEP;
  car.at = locate(car.x, car.z, car.hints);
  hitWalls(car, game);
  ride(car, game);
  car.speed = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);
  car.slip = toward(car.slip, wrapAngle(Math.atan2(car.vx, car.vz) - car.yaw) * (car.speed > 4 ? 1 : 0), 14);
  car.spin += (car.speed * STEP) / 0.34;
  car.scrape = Math.max(0, car.scrape - STEP * 4);

  count(car, game);
}

function hitWalls(car, game) {
  const { at } = car;
  const { path } = at;
  const over = at.over + 0.95; // the car's own half width
  if (over <= 0 || (path.id === 'short' && at.lat > 0) || car.y < heightNear(at) - 2) return;
  if (at.path.id === 'main') {
    // Leaving the main road through the mouth of the cliff path is allowed.
    const c = project(TRACK.short, car.x, car.z, car.hints.short);
    if (!c.end && (c.over + 0.95 <= 0 || (c.lat > 0 && c.over < 3))) return;
  }
  const p = path.pts[at.i];
  const out = Math.sign(at.lat);
  car.x -= p.rx * out * over;
  car.z -= p.rz * out * over;
  const into = (car.vx * p.rx + car.vz * p.rz) * out;
  if (into > 0) {
    car.vx -= p.rx * out * into * 1.25;
    car.vz -= p.rz * out * into * 1.25;
    const loss = 1 - Math.min(0.35, into * 0.02) - 0.25 * STEP;
    car.vx *= loss;
    car.vz *= loss;
    // Turn along the barrier so the car never stays pinned against it.
    const facing = Math.cos(car.yaw - p.yaw) >= 0 ? p.yaw : p.yaw + Math.PI;
    car.yaw += wrapAngle(facing - car.yaw) * Math.min(1, 0.02 + into * 0.012);
    if (into > 4) {
      if (car.drift) endDrift(car, game, false);
      game.events.push({ type: 'wall', car, side: out, force: into });
    }
    car.scrape = 1;
    car.scrapeSide = out;
  }
  car.at = locate(car.x, car.z, car.hints);
}

const heightNear = (at) => {
  const g = groundAt(at);
  return g === -Infinity ? 1e9 : g;
};

// Height, jumps, and the attitude of the body on the road.
function ride(car, game) {
  const g = groundAt(car.at);
  const fell = car.vy - GRAVITY * STEP;
  const y = car.y + fell * STEP;
  const was = car.grounded;
  const deep = g - y > 2.5; // under the far lip of the inlet, not on top of it
  const onRamp = car.at.path.id === 'main' && Math.abs(car.at.s - TRACK.main.gap.from) < 6;
  if (g !== -Infinity && !deep && (y <= g || (was && y - g < 0.16 && !onRamp))) {
    if (!was && car.airTime > 0.25) {
      car.squash = Math.min(1, -fell / 14);
      game.events.push({ type: 'land', car, force: -fell });
    }
    car.vy = was ? clamp((g - car.y) / STEP, -30, 16) : 0;
    car.y = g;
    car.grounded = true;
    car.airTime = 0;
  } else {
    car.y = y;
    car.vy = fell;
    car.grounded = false;
    car.airTime += STEP;
    if (deep || g === -Infinity) {
      if (y < SEA + 0.2) {
        car.sunk = STEP;
        car.vx = car.vz = 0;
        if (car.drift) endDrift(car, game, false);
        game.events.push({ type: 'splash', car });
        return;
      }
    }
  }
  if (car.grounded) {
    const probe = (f, r) => {
      const [sx, cx] = [Math.sin(car.yaw), Math.cos(car.yaw)];
      const h = groundAt(locate(car.x + sx * f - cx * r, car.z + cx * f + sx * r, { ...car.hints }));
      return h === -Infinity ? car.y : clamp(h, car.y - 1.2, car.y + 1.2);
    };
    car.pitch = toward(car.pitch, Math.atan2(probe(LONG, 0) - probe(-LONG, 0), LONG * 2), 16); // nose up
    car.roll = toward(car.roll, Math.atan2(probe(0, REACH) - probe(0, -REACH), REACH * 2), 16); // right side up
  } else {
    car.pitch = toward(car.pitch, clamp(Math.atan2(car.vy, Math.max(12, car.speed)), -0.35, 0.3), 1.6);
    car.roll = toward(car.roll, 0, 2);
  }
  const { controls } = car;
  car.lean = toward(car.lean, (car.drift ? car.drift * 0.075 : car.steer * Math.min(1, car.speed / 25) * 0.05), 7); // body roll
  car.dive = toward(car.dive, controls.brake && car.speed > 2 ? -0.035 : car.boost > 0 ? 0.035 : controls.gas && car.speed < 30 ? 0.018 : 0, 8);
  car.squash = toward(car.squash, 0, 7);
}

// Laps, going the wrong way, and being stuck.
function count(car, game) {
  let d = lapPlace(car.at) - (((car.total % TRACK.len) + TRACK.len) % TRACK.len);
  if (d > TRACK.len / 2) d -= TRACK.len;
  if (d < -TRACK.len / 2) d += TRACK.len;
  car.total += d;
  const road = car.at.path.pts[car.at.i];
  const facing = car.vx * Math.sin(road.yaw) + car.vz * Math.cos(road.yaw);
  car.wrong = facing < -3 ? car.wrong + STEP : 0;
  if (car.finish === null && car.total >= (car.laps + 1) * TRACK.len) game.lapDone(car);
}

/** Two cars: nudging each other, and the pull of the slipstream. */
export function stepPair(a, b, game) {
  for (const [me, them] of [[a, b], [b, a]]) {
    const dx = them.x - me.x;
    const dz = them.z - me.z;
    const v = Math.hypot(me.vx, me.vz);
    let pull = 0;
    if (v > 25 && Math.hypot(them.vx, them.vz) > 20 && !me.sunk && !them.sunk) {
      const ahead = (dx * me.vx + dz * me.vz) / v;
      const wide = Math.abs(dx * me.vz - dz * me.vx) / v;
      if (ahead > DRAFT.near && ahead < DRAFT.far && wide < DRAFT.wide && Math.abs(them.y - me.y) < 3) pull = 1;
    }
    me.draft = toward(me.draft, pull, pull ? 2.2 : 3.5);
  }
  if (a.sunk || b.sunk || a.safe > 0 || b.safe > 0 || Math.abs(a.y - b.y) > 1.3) return;
  // Each car is two circles, front and back.
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      const dx = b.x + Math.sin(b.yaw) * j * 1.1 - a.x - Math.sin(a.yaw) * i * 1.1;
      const dz = b.z + Math.cos(b.yaw) * j * 1.1 - a.z - Math.cos(a.yaw) * i * 1.1;
      const d = Math.hypot(dx, dz) || 0.01;
      if (d >= 2.05) continue;
      const [nx, nz] = [dx / d, dz / d];
      const push = (2.05 - d) * 0.5;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;
      const hit = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (hit <= 0) continue;
      const j2 = hit * 0.72;
      a.vx -= nx * j2;
      a.vz -= nz * j2;
      b.vx += nx * j2;
      b.vz += nz * j2;
      if (hit > 2.5) game.events.push({ type: 'bump', car: a, other: b, force: hit, x: a.x + dx / 2, y: a.y + 0.5, z: a.z + dz / 2 });
    }
  }
}

const GEARS = [0, 0.17, 0.32, 0.48, 0.66, 0.84, 1.25]; // share of top speed where each gear ends

/** Gear and how hard the engine is turning, 0 to 1. For the dials and the sound. */
export function gearOf(car) {
  const k = Math.max(0, car.speed || 0) / car.spec.top;
  let gear = 1;
  while (gear < 6 && k > GEARS[gear]) gear++;
  const low = GEARS[gear - 1] * 0.72;
  const rev = Math.min(1, (k - low) / (GEARS[gear] - low));
  return { gear: car.speed < -0.5 ? 'R' : gear, rev: gear === 1 ? Math.max(rev, 0.12) : rev };
}
