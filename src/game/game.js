import { ANIMAL_ORDER, CANVAS_W, COLORS, PX_PER_M, STEP, VIEW_H, VIEW_W } from './constants.js';
import { makePlayer, stepPlayer } from './physics.js';
import { extend, makeWorld, updateMovers } from './world.js';
import { drawAnimal } from './draw/animal.js';
import { drawDivider, drawHeight, drawNameTag, drawPause, drawRivalMarker, text } from './draw/hud.js';
import { sy } from './draw/util.js';
import { drawBackdrop, drawGround, drawPlatforms, drawSky, drawTrunk, drawVines } from './draw/world.js';

// Step 1 sandbox: both players climb the same tree so movement can be tuned.
// Menus, modes and acorns come in later steps.

export function createGame(input) {
  const game = {
    input,
    t: 0, // simulation time
    acc: 0, // unsimulated time left over from the last frame
    paused: false,
    world: null,
    players: [],
    cams: [],
    animals: ['bunny', 'frog'],
  };
  reset(game);
  return game;
}

function reset(game) {
  game.world = makeWorld(Math.floor(Math.random() * 1e9), { limit: 6000 });
  game.players = [0, 1].map((i) => makePlayer(i, game.animals[i], COLORS[i], i === 0 ? 200 : VIEW_W - 200));
  game.cams = [{ y: 0 }, { y: 0 }];
  game.t = 0;
  game.acc = 0;
}

function cycleAnimal(game, i) {
  const next = ANIMAL_ORDER[(ANIMAL_ORDER.indexOf(game.animals[i]) + 1) % ANIMAL_ORDER.length];
  game.animals[i] = next;
  game.players[i].animal = next;
}

function handleKeys(game) {
  for (const code of game.input.takeKeys()) {
    if (code === 'KeyP' || code === 'Escape') game.paused = !game.paused;
    else if (code === 'KeyR' || code === 'Enter') reset(game);
    else if (code === 'Digit1') cycleAnimal(game, 0);
    else if (code === 'Digit0') cycleAnimal(game, 1);
  }
}

function step(game) {
  game.t += STEP;
  updateMovers(game.world, game.t);
  game.players.forEach((pl, i) => stepPlayer(pl, game.world, game.input.pads[i], STEP));
  const top = Math.max(game.players[0].y, game.players[1].y);
  extend(game.world, top + VIEW_H * 2);
}

/** Called once per animation frame with real elapsed seconds. */
export function frame(game, dt) {
  handleKeys(game);
  if (game.paused) {
    game.input.clearPressed();
    return;
  }
  game.acc += dt;
  while (game.acc >= STEP) {
    step(game);
    game.input.clearPressed(); // a key press is consumed by the first physics step
    game.acc -= STEP;
  }
  // Cameras ease toward each player.
  const ease = Math.min(1, dt * 7);
  game.players.forEach((pl, i) => {
    const cam = game.cams[i];
    let target = Math.max(0, pl.y - VIEW_H * 0.38);
    if (game.world.nest) target = Math.min(target, game.world.nest.y + 160 - VIEW_H);
    cam.y += (target - cam.y) * ease;
  });
}

function drawView(ctx, game, i) {
  const pl = game.players[i];
  const rival = game.players[1 - i];
  const camY = game.cams[i].y;
  const world = game.world;

  ctx.save();
  ctx.translate(i * VIEW_W, 0);
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_W, VIEW_H);
  ctx.clip();

  drawSky(ctx, camY);
  drawBackdrop(ctx, camY);
  drawTrunk(ctx, camY, world.nest ? world.nest.y : camY + VIEW_H + 100);
  drawGround(ctx, camY);
  drawVines(ctx, world, camY);
  drawPlatforms(ctx, world, camY, game.t);

  // Rival as a faded ghost, then yourself on top.
  const rivalY = sy(rival.y, camY);
  ctx.globalAlpha = 0.45;
  drawAnimal(ctx, rival.x, rivalY, rival, game.t);
  ctx.globalAlpha = 1;
  drawAnimal(ctx, pl.x, sy(pl.y, camY), pl, game.t);

  drawRivalMarker(ctx, rival, rivalY, Math.round((rival.y - pl.y) / PX_PER_M));
  drawNameTag(ctx, pl);
  drawHeight(ctx, pl);
  text(ctx, `${i === 0 ? '1' : '0'}: switch animal`, VIEW_W / 2, VIEW_H - 16, 15, 'rgba(255,244,224,0.85)');
  ctx.restore();
}

export function render(game, ctx) {
  drawView(ctx, game, 0);
  drawView(ctx, game, 1);
  drawDivider(ctx);
  text(ctx, 'Sandbox · R reset · P pause', CANVAS_W / 2, 16, 14, 'rgba(255,244,224,0.9)');
  if (game.paused) drawPause(ctx);
}
