import { BREAK, PLAYER, STEP, WAVES } from './constants.js';
import { BARRELS, SPAWNS, SUPPLY, clear } from './level.js';
import { listen, playMusic, sfx, toggleMute, unlockAudio } from './audio.js';
import { loadSave, writeSave } from './save.js';
import { equip, eyeOf, look, makePlayer, press, stepPlayer } from './player.js';
import { makeBot, stepBots } from './bots.js';
import { stepNades } from './shots.js';
import { PRIMARIES, SIDEARM, partsFor, slotsOf } from './weapons.js';

// The fight itself: rules, keys and time. It knows nothing about Three.js; view/view.js draws it.

// Who comes in each wave.
const ROSTER = [
  { rifle: 4 }, { rifle: 5, breach: 1 }, { rifle: 5, breach: 2, drone: 2 }, { rifle: 6, breach: 2, sniper: 1, drone: 2 }, { rifle: 6, breach: 3, sniper: 2, drone: 3 },
  { rifle: 7, breach: 4, sniper: 2, drone: 3 }, { rifle: 8, breach: 5, sniper: 2, drone: 4 }, { jugg: 1, rifle: 6, breach: 2, drone: 3 },
];
export const QUALITIES = ['low', 'medium', 'high'];

// Screens: 'title' -> 'armory' -> 'play' (with the armory again between waves) -> 'dead' or 'won'
export function createGame(input) {
  const game = { input, save: loadSave(), muted: false, exit: () => {}, bench: null, hot: [], events: [] };
  reset(game, 'title');
  return game;
}

function reset(game, screen) {
  Object.assign(game, {
    screen,
    clock: 0, // simulation time
    screenTime: 0, // real time since this screen opened
    acc: 0,
    paused: false,
    wave: 0,
    rest: 0, // seconds left in the break between waves
    queue: [], // still to arrive
    arrive: 0,
    bots: [],
    nades: [],
    drops: [],
    barrels: BARRELS.map(([x, z]) => ({ x, z, hp: 40, gone: false })),
    supply: SUPPLY.map(([x, z]) => ({ x, z, wait: 0 })), // ammo crates, and how long until each is full again
    known: { x: 0, y: 0, z: 4, age: 3 }, // where the bots think you are
    camp: 0, // how long you have stayed put
    nadeGap: 0,
    campAt: [0, 0],
    score: 0,
    kills: 0,
    heads: 0,
    chain: 0,
    chainT: 0,
    slow: 0,
    ending: 0,
    newBest: false,
    marks: [], // hit markers
    hurts: [], // where damage came from
    feed: [],
    banner: null,
    player: makePlayer(game.save),
  });
  game.events.push({ type: 'reset' });
}

function openArmory(game, back) {
  game.bench = { gun: game.save.primary, slot: 0, back, turn: 0, fitted: 0 };
  game.screen = 'armory';
  game.screenTime = 0;
  game.input.grab(false);
  sfx.menu();
}

function deploy(game) {
  const { back } = game.bench;
  game.bench = null;
  writeSave(game.save);
  if (back === 'title') {
    reset(game, 'play');
    startWave(game);
  } else {
    // Between waves: same fight, new kit.
    game.screen = 'play';
    equip(game.player, game.save);
  }
  game.input.grab(true);
}

function startWave(game) {
  game.wave += 1;
  game.rest = 0;
  const q = Object.entries(ROSTER[game.wave - 1]).flatMap(([type, n]) => Array(n).fill(type));
  for (let i = q.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [q[i], q[j]] = [q[j], q[i]];
  }
  if (game.wave === WAVES) q.sort((a, b) => (b === 'jugg') - (a === 'jugg')); // the boss walks in first
  game.queue = q;
  game.arrive = 1.6;
  game.banner = { text: game.wave === WAVES ? 'Juggernaut' : `Wave ${game.wave}`, sub: game.wave === WAVES ? 'Hit the power pack on its back' : `${q.length} hostiles`, life: 3.4 };
  sfx.wave();
}

function endWave(game) {
  const bonus = game.wave * 250;
  game.score += bonus;
  game.rest = BREAK;
  const pl = game.player;
  for (const g of pl.guns) {
    g.spare = g.stats.spare;
    g.shells = g.stats.launcher;
  }
  pl.nades = PLAYER.grenades;
  game.barrels = BARRELS.map(([x, z]) => ({ x, z, hp: 40, gone: false }));
  game.banner = { text: 'Yard clear', sub: `+${bonus}. Ammo restocked`, life: 3 };
  sfx.clear();
}

function finish(game, screen) {
  game.screen = screen;
  game.screenTime = 0;
  game.slow = 0;
  game.input.grab(false);
  if (screen === 'won') game.score += 3000 + Math.round(game.player.hp) * 10;
  game.save.wave = Math.max(game.save.wave, screen === 'won' ? WAVES : game.wave);
  if (game.score > game.save.best) {
    game.save.best = game.score;
    game.newBest = true;
  }
  writeSave(game.save);
  (screen === 'won' ? sfx.win : sfx.lose)();
}

// ---- Keys and clicks ----

/** Everything a menu can do. The HUD lists the same actions as clickable areas in game.hot. */
export function act(game, name, a, b) {
  const { bench, save } = game;
  if (name === 'play') openArmory(game, 'title');
  else if (name === 'exit') game.exit();
  else if (name === 'title') {
    game.input.grab(false);
    reset(game, 'title');
  } else if (name === 'again') {
    reset(game, 'play');
    startWave(game);
    game.input.grab(true);
  } else if (name === 'resume') {
    game.paused = false;
    game.input.grab(true);
  } else if (name === 'deploy') deploy(game);
  else if (name === 'gun') {
    bench.gun = a;
    bench.slot = 0;
    if (a !== SIDEARM) save.primary = a;
    sfx.swap();
  } else if (name === 'slot') {
    bench.slot = a;
    sfx.menu();
  } else if (name === 'fit') {
    save.kits[bench.gun][a] = b;
    bench.fitted = 1;
    sfx.fit();
    writeSave(save);
  } else if (name === 'quality') {
    save.quality = QUALITIES[(QUALITIES.indexOf(save.quality) + 1) % QUALITIES.length];
    writeSave(save);
    sfx.menu();
  } else if (name === 'mute') game.muted = toggleMute();
}

function benchKey(game, code) {
  const { bench, save } = game;
  const slots = slotsOf(bench.gun);
  if (code === 'Enter' || code === 'Space') act(game, 'deploy');
  else if (code === 'Escape' && bench.back === 'title') act(game, 'title');
  else if (code === 'Escape') act(game, 'deploy');
  else if (code === 'ArrowUp' || code === 'KeyW') act(game, 'slot', (bench.slot + slots.length - 1) % slots.length);
  else if (code === 'ArrowDown' || code === 'KeyS') act(game, 'slot', (bench.slot + 1) % slots.length);
  else if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(code)) {
    const slot = slots[bench.slot];
    const list = partsFor(bench.gun, slot);
    const i = list.findIndex((p) => p.id === save.kits[bench.gun][slot]);
    act(game, 'fit', slot, list[(i + (code === 'ArrowLeft' || code === 'KeyA' ? list.length - 1 : 1)) % list.length].id);
  } else if (code === 'Tab' || code === 'KeyQ') {
    const all = [...PRIMARIES, SIDEARM];
    act(game, 'gun', all[(all.indexOf(bench.gun) + 1) % all.length]);
  } else if (/^Digit[1-5]$/.test(code)) act(game, 'gun', [...PRIMARIES, SIDEARM][code[5] - 1]);
}

function onKey(game, code) {
  if (code === 'Blur') {
    if (game.screen === 'play' && !game.paused) {
      game.paused = true;
      game.input.grab(false);
    }
    return;
  }
  unlockAudio();
  if (code === 'KeyN') {
    act(game, 'mute');
    return;
  }
  if (code === 'Mouse0' && (game.screen !== 'play' || game.paused)) {
    const { x, y } = game.input.pointer;
    // The last one drawn is on top.
    const h = [...game.hot].reverse().find((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h);
    if (h) act(game, ...h.act);
    return;
  }
  if (game.screen === 'title') {
    if (code === 'Escape') act(game, 'exit');
    else if (code === 'Enter' || code === 'Space') act(game, 'play');
    else if (code === 'KeyO') act(game, 'quality');
  } else if (game.screen === 'armory') benchKey(game, code);
  else if (game.screen === 'play') {
    if (game.paused) {
      if (code === 'KeyM') act(game, 'title');
      else if (code === 'KeyR') act(game, 'again');
      else if (code === 'KeyO') act(game, 'quality');
      else if (code === 'Enter' || code === 'KeyP') act(game, 'resume');
    } else if (code === 'KeyP' || code === 'Escape') {
      game.paused = true;
      game.input.grab(false);
    } else if (game.rest > 0 && code === 'KeyB') openArmory(game, 'play');
    else if (game.rest > 0 && code === 'Enter') startWave(game);
    else if (!game.player.dead) press(game, code);
  } else if (game.screenTime > 0.8) {
    if (code === 'KeyM' || code === 'Escape') act(game, 'title');
    else if (code === 'Enter' || code === 'KeyR') act(game, 'again');
    else if (code === 'KeyB') openArmory(game, 'title');
  }
}

// ---- Time ----

function stepWave(game, dt) {
  const alive = game.bots.filter((b) => !b.dead);
  if (game.rest > 0) {
    game.rest -= dt;
    if (game.rest <= 0) startWave(game);
    return;
  }
  game.arrive -= dt;
  const boss = alive.some((b) => b.type === 'jugg');
  const room = boss ? 4 : 5 + Math.floor(game.wave / 3);
  if (game.queue.length && game.arrive <= 0 && alive.length < room) {
    const pl = game.player;
    // Come in out of sight, not on top of the player.
    const spots = SPAWNS.map((s) => {
      const d = Math.hypot(s[0] - pl.x, s[1] - pl.z);
      const seen = clear(s[0], 1.4, s[1], pl.x, eyeOf(pl), pl.z);
      return [s, (seen ? 40 : 0) + (d < 16 ? 60 : d * 0.4) + Math.random() * 16];
    }).sort((a, b) => a[1] - b[1]);
    const [x, z] = spots[0][0];
    const b = makeBot(game.queue.shift(), x + Math.random() - 0.5, z + Math.random() - 0.5, game.wave);
    game.bots.push(b);
    if (b.type === 'jugg') game.banner = { ...game.banner, life: 3.4 };
    game.arrive = boss || b.type === 'jugg' ? 5 : 1.1;
  }
  if (game.queue.length || alive.length) return;
  if (game.wave >= WAVES) {
    game.ending += dt;
    if (game.ending > 2) finish(game, 'won');
  } else endWave(game);
}

export function step(game) {
  const dt = STEP;
  const pl = game.player;
  game.clock += dt;
  if (!pl.dead) stepPlayer(game, dt);
  stepBots(game, dt);
  stepNades(game, dt);
  game.nadeGap -= dt;
  game.camp += dt;
  if (Math.hypot(pl.x - game.campAt[0], pl.z - game.campAt[1]) > 3) {
    game.campAt = [pl.x, pl.z];
    game.camp = 0;
  }
  for (const d of game.drops) {
    d.life -= dt;
    if (pl.dead || Math.hypot(d.x - pl.x, d.z - pl.z) > 1.2 || pl.y > 1) continue;
    d.life = 0;
    if (d.nade && pl.nades < PLAYER.grenades + 1) pl.nades += 1;
    for (const g of pl.guns) g.spare = Math.min(g.stats.spare, g.spare + g.stats.mag);
    game.feed.push({ text: d.nade ? 'Ammo and a grenade' : 'Ammo', pts: 0, life: 2.4 });
    sfx.pickup();
  }
  for (const s of game.supply) {
    s.wait = Math.max(0, s.wait - dt);
    if (s.wait > 0 || pl.dead || Math.hypot(s.x - pl.x, s.z - pl.z) > 1.7 || pl.guns.every((g) => g.spare >= g.stats.spare && g.shells >= g.stats.launcher)) continue;
    s.wait = 25;
    for (const g of pl.guns) {
      g.spare = g.stats.spare;
      g.shells = g.stats.launcher;
    }
    pl.nades = Math.max(pl.nades, 2);
    game.feed.push({ text: 'Ammo restocked', pts: 0, life: 2.4 });
    sfx.pickup();
  }
  game.drops = game.drops.filter((d) => d.life > 0);
  if (pl.dead) {
    game.ending += dt;
    if (game.ending > 1.5) finish(game, 'dead');
  } else stepWave(game, dt);
}

/** Called once per animation frame with real elapsed seconds. Returns simulated seconds. */
export function frame(game, dt) {
  for (const code of game.input.takeKeys()) onKey(game, code);
  const [mx, my] = game.input.takeMouse();
  const { player: pl } = game;
  game.screenTime += dt;
  const boss = game.bots.some((b) => b.type === 'jugg' && !b.dead);
  playMusic(game.screen !== 'play' || game.rest > 0 || game.paused ? 'calm' : boss ? 'boss' : 'fight');
  if (game.bench) {
    game.bench.turn += dt;
    game.bench.fitted = Math.max(0, game.bench.fitted - dt * 3);
  }
  if (game.screen !== 'play' || game.paused) return 0;
  if (!pl.dead) look(pl, mx, my);
  listen(pl.x, pl.z, pl.yaw);

  for (const m of game.marks) m.life -= dt;
  for (const h of game.hurts) h.life -= dt;
  for (const f of game.feed) f.life -= dt;
  game.marks = game.marks.filter((m) => m.life > 0);
  game.hurts = game.hurts.filter((h) => h.life > 0);
  game.feed = game.feed.filter((f) => f.life > 0).slice(-5);
  game.chainT -= dt;
  if (game.banner && (game.banner.life -= dt) <= 0) game.banner = null;

  let speed = pl.dead ? 0.35 : 1;
  if (game.slow > 0) {
    game.slow -= dt;
    speed = 0.3;
  }
  game.acc += dt * speed;
  while (game.acc >= STEP && game.screen === 'play') {
    step(game);
    game.acc -= STEP;
  }
  return dt * speed;
}
