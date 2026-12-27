import { ARENA, GAP, STEP } from './constants.js';
import { playMusic, sfx, toggleMute, unlockAudio } from './audio.js';
import { makeFx, stepFx } from './fx.js';
import { loadSave, writeSave } from './save.js';
import { askFor, makePlayer, stepPlayer } from './player.js';
import { makeBoss, stepBoss, stepHazards, strikeBoss } from './boss.js';
import { gapOf, heading, keepIn, wrap } from './space.js';

// The duel itself: rules, keys and time. It knows nothing about Three.js; view/view.js draws it.
const ACTIONS = {
  Space: 'jump', ShiftLeft: 'roll', KeyJ: 'light', KeyK: 'heavy', KeyQ: 'heavy', KeyL: 'parry', KeyF: 'parry', KeyE: 'heal',
  Mouse0: 'light', Mouse2: 'parry', Mouse1: 'heavy',
};

// Screens: 'title' -> 'fight' -> 'dead' or 'won' -> 'fight' ...
export function createGame(input) {
  const game = { input, save: loadSave(), muted: false, exit: () => {} };
  game.strikeBoss = (dmg, poise) => strikeBoss(game, dmg, poise);
  reset(game, 'title');
  return game;
}

function reset(game, screen) {
  const long = game.save.tries < 1; // the full entrance plays only the first time
  const introTime = screen === 'fight' ? (long ? 4.2 : 2.4) : 0;
  Object.assign(game, {
    screen,
    clock: 0, // simulation time
    screenTime: 0, // real time since this screen opened
    acc: 0,
    paused: false,
    intro: introTime,
    introTime,
    fightTime: 0,
    newBest: false,
    freeze: 0, // hit-stop
    slow: 0, // slow motion left
    shake: 0,
    flash: 0,
    title: 0, // second-form name card
    noStamina: 0,
    eclipse: 0,
    lock: true,
    cam: { yaw: Math.PI, pitch: 0.2 }, // the direction the camera looks
    waves: [],
    scythes: [],
    blades: [],
    fx: makeFx(),
    player: makePlayer(0, 4.5, Math.PI),
    boss: makeBoss(0, -3.5, 0),
  });
}

function startFight(game) {
  reset(game, 'fight');
  game.save.tries += 1;
  writeSave(game.save);
  sfx.menu();
}

function onKey(game, code) {
  if (code === 'Blur') {
    if (game.screen === 'fight') game.paused = true;
    return;
  }
  unlockAudio();
  if (code === 'KeyN') {
    game.muted = toggleMute();
    return;
  }
  const go = code === 'Enter' || code === 'KeyR';
  if (game.screen === 'title') {
    if (code === 'Escape') game.exit();
    else if (code === 'Enter' || code === 'Space') startFight(game);
  } else if (game.screen === 'fight') {
    if (code === 'KeyP' || code === 'Escape') game.paused = !game.paused;
    else if (game.paused) {
      if (code === 'KeyM') reset(game, 'title');
      else if (code === 'KeyR') startFight(game);
      else if (code === 'Enter') game.paused = false;
    } else if (code === 'Tab') game.lock = !game.lock;
    else if (ACTIONS[code] && game.intro <= 0) askFor(game.player, ACTIONS[code]);
  } else if (game.screenTime > 0.6) {
    if (code === 'KeyM' || code === 'Escape') reset(game, 'title');
    else if (go) startFight(game);
  }
}

// Bodies don't overlap, but a roll slips through.
function separate(game) {
  const { player: pl, boss: b } = game;
  if (pl.state === 'roll' || pl.state === 'down' || pl.state === 'dead' || pl.y > 1 || b.fade < 0.5 || b.y > 1 || b.state === 'cross' || b.state === 'dead') return;
  const d = gapOf(pl, b);
  if (d >= GAP) return;
  const a = d > 0.01 ? heading(b, pl) : b.yaw;
  pl.x += Math.sin(a) * (GAP - d) * 0.25;
  pl.z += Math.cos(a) * (GAP - d) * 0.25;
  keepIn(pl, ARENA);
}

function end(game, screen) {
  game.screen = screen;
  game.screenTime = 0;
  if (screen === 'dead') {
    sfx.death();
    return;
  }
  sfx.victory();
  if (!game.save.best || game.fightTime < game.save.best) {
    game.save.best = game.fightTime;
    game.newBest = true;
  }
  writeSave(game.save);
}

// Locked: swing round to keep him ahead. Free: the mouse or arrow keys turn it.
function stepCamera(game, dt) {
  const { cam, player: pl, boss: b } = game;
  if (game.lock && b.fade > 0.5 && b.state !== 'cross') {
    const d = gapOf(pl, b);
    const rate = 6 * Math.min(1, Math.max(0.12, (d - 0.5) / 2.2)); // calm when he is on top of you
    cam.yaw += wrap(heading(pl, b) - cam.yaw) * Math.min(1, dt * rate);
    cam.pitch += (0.2 - cam.pitch) * Math.min(1, dt * 4);
  } else {
    const { held } = game.input;
    cam.yaw += ((held.has('ArrowLeft') ? 1 : 0) - (held.has('ArrowRight') ? 1 : 0)) * dt * 2.6;
    cam.pitch += ((held.has('ArrowUp') ? 1 : 0) - (held.has('ArrowDown') ? 1 : 0)) * dt * 1.2;
    cam.pitch = Math.max(-0.05, Math.min(0.9, cam.pitch));
  }
}

export function step(game) {
  game.clock += STEP;
  if (game.intro > 0) game.intro -= STEP;
  else if (game.screen === 'fight') game.fightTime += STEP;
  stepPlayer(game, STEP);
  stepBoss(game, STEP);
  stepHazards(game, STEP);
  separate(game);
  stepCamera(game, STEP);
  stepFx(game.fx, STEP);
  if (game.screen !== 'fight') return;
  if (game.boss.state === 'dead') end(game, 'won');
  else if (game.player.state === 'dead') end(game, 'dead');
}

/** Called once per animation frame with real elapsed seconds. Returns simulated seconds. */
export function frame(game, dt) {
  for (const code of game.input.takeKeys()) onKey(game, code);
  const [mx, my] = game.input.takeMouse();
  if (game.paused) return 0;
  if (!game.lock) {
    game.cam.yaw -= mx * 0.0026;
    game.cam.pitch = Math.max(-0.05, Math.min(0.9, game.cam.pitch + my * 0.002));
  }
  playMusic(game.screen !== 'fight' ? 'calm' : game.eclipse > 0.5 ? 'eclipse' : 'fight');
  game.screenTime += dt;
  game.shake = Math.max(0, game.shake - dt * 1.7);
  game.flash = Math.max(0, game.flash - dt * 1.4);
  game.title -= dt;
  game.noStamina -= dt;
  if (game.freeze > 0) {
    game.freeze -= dt;
    return 0;
  }
  let speed = 1;
  if (game.slow > 0) {
    game.slow -= dt;
    speed = 0.3;
  }
  game.acc += dt * speed;
  while (game.acc >= STEP) {
    step(game);
    game.acc -= STEP;
  }
  return dt * speed;
}

