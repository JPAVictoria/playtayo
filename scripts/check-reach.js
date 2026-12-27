// Checks that every platform is reachable by every animal, using the real physics.
// Run: npm run check
import { ANIMAL_ORDER, GAP_DX, GAP_DY, STEP, VIEW_W } from '../src/games/petjump/constants.js';
import { makePlayer, stepPlayer } from '../src/games/petjump/physics.js';
import { makeWorld, extend, worstGap } from '../src/games/petjump/world.js';

let failures = 0;
const fail = (msg) => {
  failures += 1;
  if (failures <= 20) process.stdout.write(`FAIL ${msg}\n`);
};

// 1. Worst-case single jump: standing still at a platform's edge, jump once (no double
//    jump, wall jump or vine), steer toward a platform GAP_DX away and GAP_DY higher.
function canMakeJump(animal, dir) {
  const fromX = dir > 0 ? 0 : VIEW_W - 200;
  const from = { type: 'branch', x: fromX, w: 200, y: 100 };
  const to = {
    type: 'branch',
    x: dir > 0 ? 200 + GAP_DX : VIEW_W - 200 - GAP_DX - 120,
    w: 120,
    y: 100 + GAP_DY,
  };
  const world = { platforms: [from, to], vines: [], movers: [] };
  const pl = makePlayer(0, animal, '#fff', dir > 0 ? 200 - 15 : VIEW_W - 200 + 15);
  pl.y = from.y;
  pl.ground = from;
  const pad = { left: dir < 0, right: dir > 0, jump: true, down: false, jumpPressed: true, downPressed: false };
  for (let i = 0; i < 240; i++) {
    stepPlayer(pl, world, pad, STEP);
    pad.jumpPressed = false;
    if (pl.onGround && pl.ground === to) return true;
  }
  return false;
}

for (const animal of ANIMAL_ORDER) {
  for (const dir of [1, -1]) {
    if (!canMakeJump(animal, dir)) fail(`${animal} cannot clear the max gap (dir ${dir})`);
  }
}

// 2. Every generated platform stays within those limits of the platform it was built from.
function checkWorld(world, label) {
  for (const p of world.platforms) {
    if (p.type === 'ground') continue;
    const dy = p.y - p.from.y;
    if (dy <= 0 || dy > GAP_DY + 0.001) fail(`${label}: height step ${dy.toFixed(1)} at y=${p.y.toFixed(0)}`);
    const g = worstGap(p.from, p);
    if (g > GAP_DX + 0.001) fail(`${label}: gap ${g.toFixed(1)} at y=${p.y.toFixed(0)}`);
    const lo = p.type === 'log' ? p.base - p.amp : p.x;
    const hi = p.type === 'log' ? p.base + p.amp + p.w : p.x + p.w;
    if (lo < -0.001 || hi > VIEW_W + 0.001) fail(`${label}: off screen at y=${p.y.toFixed(0)}`);
  }
}

let platforms = 0;
for (let seed = 1; seed <= 300; seed++) {
  const race = makeWorld(seed, { limit: 6000 });
  extend(race, 99999);
  if (!race.nest) fail(`race seed ${seed}: no nest`);
  checkWorld(race, `race seed ${seed}`);
  const endless = makeWorld(seed, { shrinkFrom: 1500 });
  extend(endless, 25000);
  checkWorld(endless, `endless seed ${seed}`);
  platforms += race.platforms.length + endless.platforms.length;
}

process.stdout.write(
  `Max step: ${GAP_DY}px up, ${GAP_DX}px across. Checked ${platforms} platforms in 600 worlds.\n`,
);
if (failures) {
  process.stdout.write(`${failures} failure(s)\n`);
  process.exit(1);
}
process.stdout.write('All platforms reachable by every animal.\n');
