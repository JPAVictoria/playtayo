import { ANIMAL_ORDER, COLORS, HATS, STEP, VIEW_H, VIEW_W } from './constants.js';
import { isMuted, sfx, toggleMute, unlockAudio } from './audio.js';
import { loadBest, saveBest } from './best.js';
import { confirm, currentTurn, makeDraft, moveCursor, pickedBy, tickDraft } from './draft.js';
import { MODES } from './modes.js';
import { makePlayer, stepPlayer } from './physics.js';
import { extend, makeWorld, updateMovers } from './world.js';
import { drawAnimal, drawCrown, drawGhost } from './draw/animal.js';
import { drawDraft } from './draw/draft.js';
import { celebrate, dipOf, drawConfetti, drawEffects, drawTrail, HOT_STREAK, makeEffects, react, updateEffects } from './draw/effects.js';
import { drawCountdown, drawDivider, drawMarker, drawPause, drawTag, drawTimer, drawWinner } from './draw/hud.js';
import { drawSelect, drawTitle, hints, ROWS } from './draw/menu.js';
import { drawGrain, sy } from './draw/util.js';
import {
  drawBackdrop,
  drawFireflies,
  drawGround,
  drawLanterns,
  drawParol,
  drawPlatforms,
  drawSky,
  drawTrunk,
  drawVines,
  drawWater,
  makeMood,
} from './draw/world.js';

const CAM_FLOOR = -76; // lowest camera position, leaving a strip of grass under the players
const COUNT_STEP = 0.65; // seconds per countdown number
const PANEL_DELAY = 1.3; // seconds to watch the finish before the result panel
const IDLE_PAD = Object.freeze({});

// Screens: 'title' (pick a mode) -> 'draft' (if chosen: bans and picks)
// -> 'select' (animal, colour, hat) -> 'match'.
export function createGame(input) {
  return {
    input,
    screen: 'title',
    clock: 0, // real time, for menus
    menu: 0, // index into MODES
    muted: false,
    useDraft: false,
    draft: null, // set while the current match uses draft pick
    picks: [
      { animal: 2, color: 0, hat: 0, row: 0, ready: false, pop: 0 },
      { animal: 0, color: 1, hat: 0, row: 0, ready: false, pop: 0 },
    ],
    best: loadBest(),
    ...freshMatch(),
  };
}

function freshMatch() {
  return {
    t: 0, // simulation time
    acc: 0, // unsimulated time left over from the last frame
    paused: false,
    countdown: 0,
    raceTime: 0,
    winner: null, // index of the winning player
    sinceWin: 0,
    newBest: false,
  };
}

function startMatch(game) {
  Object.assign(game, freshMatch());
  game.screen = 'match';
  game.countdown = COUNT_STEP * 3;
  game.mode = MODES[game.menu];
  const seed = game.mode.world.seed ?? Math.floor(Math.random() * 1e9);
  game.world = makeWorld(seed, game.mode.world);
  game.players = game.picks.map((p, i) => {
    const pl = makePlayer(i, ANIMAL_ORDER[p.animal], COLORS[p.color], i === 0 ? 200 : VIEW_W - 200);
    pl.hat = HATS[p.hat];
    return pl;
  });
  game.cams = [{ y: CAM_FLOOR }, { y: CAM_FLOOR }];
  game.fx = makeEffects();
  game.m = game.mode.setup(game);
  sfx.tick();
}

// ---- Keys ----

const UP = ['KeyW', 'ArrowUp'];
const DOWN = ['KeyS', 'ArrowDown'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];

function titleKey(game, code) {
  if (code === 'Escape') {
    game.exit(); // back to the catalogue
    return;
  }
  const n = MODES.length;
  const move = DOWN.includes(code) ? 1 : UP.includes(code) ? -1 : 0;
  if (move) {
    game.menu = (game.menu + move + n) % n;
    sfx.move();
  } else if (LEFT.includes(code) || RIGHT.includes(code)) {
    game.useDraft = !game.useDraft;
    sfx.move();
  } else if (code === 'Enter' || code === 'Space') {
    game.draft = game.useDraft ? makeDraft() : null;
    game.screen = game.useDraft ? 'draft' : 'select';
    for (const p of game.picks) Object.assign(p, { ready: false, row: 0 });
    sfx.confirm();
  }
}

function lockIn(game) {
  const turn = confirm(game.draft);
  if (!turn) return;
  if (turn.kind === 'ban') sfx.ban();
  else sfx.grab();
}

// Only the player whose turn it is can act.
function draftKey(game, code) {
  if (code === 'Escape' || code === 'KeyM') {
    game.screen = 'title';
    return;
  }
  const turn = currentTurn(game.draft);
  if (!turn) return;
  if (code === LEFT[turn.who] || code === RIGHT[turn.who]) {
    moveCursor(game.draft, code === RIGHT[turn.who] ? 1 : -1);
    sfx.move();
  } else if (code === UP[turn.who]) lockIn(game);
}

function updateDraft(game, dt) {
  const result = tickDraft(game.draft, dt);
  if (result === 'timeout') lockIn(game);
  else if (result === 'done') {
    // On to colour and hat; the drafted animal is locked.
    game.picks.forEach((p, i) => Object.assign(p, { animal: pickedBy(game.draft, i), row: 1 }));
    game.screen = 'select';
  }
}

function selectKey(game, code) {
  if (code === 'Escape' || code === 'KeyM') {
    game.screen = 'title';
    return;
  }
  game.picks.forEach((pick, i) => {
    if (code === UP[i] && !pick.ready) {
      pick.ready = true;
      sfx.confirm();
    } else if (code === DOWN[i]) {
      if (pick.ready) pick.ready = false;
      else pick.row = (pick.row + 1) % ROWS.length || (game.draft ? 1 : 0);
      sfx.move();
    } else if (!pick.ready && (code === LEFT[i] || code === RIGHT[i])) {
      const d = code === RIGHT[i] ? 1 : -1;
      const key = ROWS[pick.row];
      const n = { animal: ANIMAL_ORDER, color: COLORS, hat: HATS }[key].length;
      pick[key] = (pick[key] + d + n) % n;
      // Two players never share a colour.
      if (key === 'color' && pick.color === game.picks[1 - i].color) pick.color = (pick.color + d + n) % n;
      pick.pop = 1;
      sfx.move();
    }
  });
  if (game.picks.every((p) => p.ready)) startMatch(game);
}

function matchKey(game, code) {
  const over = game.winner !== null;
  if (code === 'KeyM' && (over || game.paused)) game.screen = 'title';
  else if ((code === 'KeyR' && (over || game.paused)) || (code === 'Enter' && over)) startMatch(game);
  else if ((code === 'KeyP' || code === 'Escape') && !over) game.paused = !game.paused;
}

function handleKeys(game) {
  for (const code of game.input.takeKeys()) {
    unlockAudio();
    if (code === 'KeyN') {
      toggleMute();
      game.muted = isMuted();
    } else if (game.screen === 'title') titleKey(game, code);
    else if (game.screen === 'draft') draftKey(game, code);
    else if (game.screen === 'select') selectKey(game, code);
    else matchKey(game, code);
  }
}

// ---- Simulation ----

function finish(game, index) {
  game.winner = index;
  for (const pl of game.players) pl.finalY = pl.y;
  if (game.mode.id === 'race' && (game.best === null || game.raceTime < game.best)) {
    game.newBest = true;
    game.best = game.raceTime;
    saveBest(game.best);
  }
  celebrate(game.fx, game.players[index]);
}

// Landing higher than last time builds a streak; landing lower breaks it.
function trackStreak(pl) {
  if (!pl.events.includes('land')) return;
  if (pl.y > pl.lastLand + 5) {
    pl.streak += 1;
    pl.events.push('climb');
  } else if (pl.y < pl.lastLand - 5) pl.streak = 0;
  pl.lastLand = pl.y;
}

function step(game) {
  const { mode, players, world } = game;
  const racing = game.winner === null;
  game.t += STEP;
  if (racing) game.raceTime += STEP;
  updateMovers(world, game.t);
  players.forEach((pl, i) => {
    pl.stun = Math.max(0, pl.stun - STEP);
    pl.speedMul = (mode.speed?.(game, i) ?? 1) * (pl.streak >= HOT_STREAK ? 1.1 : 1);
    stepPlayer(pl, world, racing && !pl.stun ? game.input.pads[i] : IDLE_PAD, STEP);
    trackStreak(pl);
  });

  if (racing) {
    const index = mode.step(game, STEP);
    if (index !== null) finish(game, index);
  } else {
    const champ = players[game.winner];
    if (champ.onGround) champ.vy = 420; // happy hops
  }
  for (const pl of players) react(game.fx, pl);
  extend(world, Math.max(players[0].y, players[1].y) + VIEW_H * 2);
}

/** Called once per animation frame with real elapsed seconds. */
export function frame(game, dt) {
  game.clock += dt;
  handleKeys(game);
  if (game.screen !== 'match') {
    if (game.screen === 'draft') updateDraft(game, dt);
    for (const p of game.picks) p.pop = Math.max(0, p.pop - dt * 6);
    game.input.clearPressed();
    return;
  }
  if (game.paused) {
    game.input.clearPressed();
    return;
  }
  if (game.countdown > 0) {
    const before = Math.ceil(game.countdown / COUNT_STEP);
    game.countdown -= dt;
    const after = Math.ceil(game.countdown / COUNT_STEP);
    if (game.countdown <= 0) sfx.go();
    else if (after < before) sfx.tick();
    game.input.clearPressed();
    return;
  }

  // The finish plays in slow motion for a moment.
  let speed = 1;
  if (game.winner !== null) {
    game.sinceWin += dt;
    if (game.sinceWin < 0.6) speed = 0.25;
  }
  game.acc += dt * speed;
  while (game.acc >= STEP) {
    step(game);
    game.input.clearPressed(); // a key press is consumed by the first physics step
    game.acc -= STEP;
  }
  updateEffects(game.fx, game.players, dt * speed);

  // Cameras ease toward each player.
  const ease = Math.min(1, dt * 7);
  game.players.forEach((pl, i) => {
    const cam = game.cams[i];
    let target = Math.max(CAM_FLOOR, pl.y - VIEW_H * 0.38);
    if (game.world.nest) target = Math.min(target, game.world.nest.y + 230 - VIEW_H);
    cam.y += (target - cam.y) * ease;
  });
}

// ---- Drawing ----

function drawView(ctx, game, i) {
  const { fx, m, mode, world } = game;
  const pl = game.players[i];
  const rival = game.players[1 - i];
  const shake = game.paused ? 0 : fx.shake[i];
  const camY = game.cams[i].y + Math.sin(game.clock * 70) * shake;
  const mood = makeMood(world, camY);
  const feet = (p) => sy(p.y, camY) + (p.onGround ? dipOf(p.ground) : 0);

  ctx.save();
  ctx.translate(i * VIEW_W, 0);
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_W, VIEW_H);
  ctx.clip();

  // Quiet scenery.
  drawSky(ctx, mood, camY);
  drawBackdrop(ctx, mood, camY);
  drawTrunk(ctx, mood, camY, world.nest ? world.nest.y : Infinity);
  drawVines(ctx, world, mood, camY, pl.animal === 'monkey');
  drawGround(ctx, camY);
  drawLanterns(ctx, world, mood, camY, game.t);

  // What you play with: platforms, the rival as a ghost, then yourself on top.
  drawPlatforms(ctx, world, mood, camY);
  drawFireflies(ctx, mood, camY, game.t);
  if (mode.id === 'lantern' && m.target) drawParol(ctx, m.target.x, sy(m.target.y, camY) - 6, 21, 1, 34, game.t);
  if (mode.id === 'crown' && m.holder === null) drawCrown(ctx, m.crown.x, sy(m.crown.y, camY) + Math.sin(game.t * 4) * 5, 1.7);
  drawTrail(ctx, fx, pl, camY);
  // In Crown Chase you need to see who you're chasing.
  drawGhost(ctx, rival.x, feet(rival), rival, game.t, mode.id === 'crown' ? 0.8 : 0.35);
  drawAnimal(ctx, pl.x, feet(pl), pl, game.t);
  if (mode.id === 'crown' && m.holder !== null) {
    const king = game.players[m.holder];
    drawCrown(ctx, king.x, feet(king) - (king.hat === 'none' && !['bunny', 'carabao'].includes(king.animal) ? 72 : 98), 1.5);
  }
  if (m.water !== undefined) drawWater(ctx, sy(m.water, camY), game.t);
  drawEffects(ctx, fx, i, camY);

  const target = mode.target?.(game, i);
  if (target && game.winner === null) drawMarker(ctx, target.x, sy(target.y, camY), m.holder === i ? rival.color : undefined);
  if (m.water !== undefined && game.winner === null) drawMarker(ctx, VIEW_W / 2, sy(m.water, camY), '#2BB3C8', `Water ${Math.max(0, Math.round((pl.y - m.water) / 40))} m`);
  if (game.winner === i) drawConfetti(ctx, fx);

  drawTag(ctx, pl, mode.score(game, pl));
  if (game.raceTime < 3 && pl.y < 60) {
    const items = i === 0 ? [['A D', 'move'], ['W', 'jump'], ['S', 'drop']] : [['← →', 'move'], ['↑', 'jump'], ['↓', 'drop']];
    hints(ctx, items, (VIEW_W - hints(ctx, items, 0, 0, true)) / 2, VIEW_H - 32);
  }
  ctx.restore();
}

export function render(game, ctx) {
  if (game.screen === 'title') drawTitle(ctx, game);
  else if (game.screen === 'draft') drawDraft(ctx, game);
  else if (game.screen === 'select') drawSelect(ctx, game);
  else {
    drawView(ctx, game, 0);
    drawView(ctx, game, 1);
    drawDivider(ctx, game.players, (pl) => game.mode.progress(game, pl));
    drawTimer(ctx, game.raceTime);
    if (game.countdown > 0) drawCountdown(ctx, game.countdown / COUNT_STEP, game.mode.goal);
    if (game.paused) drawPause(ctx);
    if (game.sinceWin > PANEL_DELAY) drawWinner(ctx, game, game.sinceWin - PANEL_DELAY);
  }
  drawGrain(ctx);
}
