import { ANIMALS, ANIMAL_ORDER, CANVAS_W, COLORS, HATS, PALETTE, VIEW_H, VIEW_W } from '../constants.js';
import { MODES } from '../modes.js';
import { drawAnimal } from './animal.js';
import { paper, text } from './hud.js';
import { mix } from './util.js';
import { drawParol, moodAt, puff, rings, scallop } from './world.js';

export const HAT_NAMES = { none: 'No hat', beanie: 'Beanie', tophat: 'Top hat', crown: 'Crown', propeller: 'Propeller', flower: 'Flower' };
export const ROWS = ['animal', 'color', 'hat'];
const COLOR_NAMES = ['Papaya', 'Sky', 'Mango', 'Guava', 'Ube', 'Coconut'];

export const pose = (animal, color, hat, index, extra) => ({
  animal, color, hat, index, facing: 1, vx: 0, vy: 0, onGround: true, squash: 0, climbing: false, ...extra,
});

// A ridge of cut paper with the soft shadow it casts on the sheet behind it.
function ridge(ctx, base, amp, wave, shift, color) {
  for (const [dy, c] of [[-9, 'rgba(35, 27, 84, 0.12)'], [0, color]]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= CANVAS_W; x += 20) ctx.lineTo(x, base + dy + Math.sin(x / wave + shift) * amp + Math.sin(x / (wave * 0.4) + shift) * amp * 0.3);
    ctx.lineTo(CANVAS_W, VIEW_H);
    ctx.fill();
  }
}

function backdrop(ctx, mood, sunX, sunY) {
  const g = ctx.createLinearGradient(0, VIEW_H, 0, 0);
  g.addColorStop(0, mood.low);
  g.addColorStop(1, mood.high);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, VIEW_H);
  rings(ctx, mood, sunX, sunY, 1.35);
  ridge(ctx, 520, 34, 190, 0.4, mix(mood.sky, PALETTE.leafDark, 0.3));
  ridge(ctx, 590, 24, 140, 2.2, mix(mood.sky, PALETTE.leafDark, 0.55));
  ridge(ctx, 660, 14, 110, 4, mix(mood.sky, PALETTE.leafDark, 0.85));
}

const lerpMood = { p: 0 };

// Everyone on a branch.
function scene(ctx, mood, t) {
  // The branch everyone sits on.
  ctx.fillStyle = 'rgba(35, 27, 84, 0.14)';
  ctx.beginPath();
  ctx.moveTo(CANVAS_W, 452);
  ctx.quadraticCurveTo(900, 480, 590, 456);
  ctx.quadraticCurveTo(900, 535, CANVAS_W, 590);
  ctx.fill();
  ctx.fillStyle = mood.wood;
  ctx.beginPath();
  ctx.moveTo(CANVAS_W, 436);
  ctx.lineTo(600, 436);
  ctx.quadraticCurveTo(900, 500, CANVAS_W, 570);
  ctx.fill();
  drawParol(ctx, 690, 545, 32, 0.4 + mood.night * 0.6, 62, t);
  scallop(ctx, 590, 720, 432, 15, mood.moss, 8);
  ctx.fillStyle = mood.mossDark;
  puff(ctx, 1262, 400, 1.7, [[-20, 10, 26], [14, -12, 34], [30, 20, 28]]);

  ANIMAL_ORDER.forEach((animal, i) => {
    const hop = Math.max(0, Math.sin(t * 3.2 - i * 0.9)) ** 3 * 26;
    ctx.save();
    ctx.translate(632 + i * 75, 434 - hop);
    ctx.scale(1.3, 1.3);
    const up = Math.cos(t * 3.2 - i * 0.9) > 0;
    drawAnimal(ctx, 0, 0, pose(animal, ANIMALS[animal].tint, 'none', i, { onGround: hop < 2, vy: hop < 2 ? 0 : up ? 200 : -50 }), t);
    ctx.restore();
  });
}

/** Catalogue picture. */
export function drawCover(ctx, t) {
  const mood = moodAt(0.5);
  // Zoomed in on the branch; the card already shows the name.
  ctx.save();
  ctx.scale(1.86, 1.86);
  ctx.translate(-577, -175);
  backdrop(ctx, mood, 930, 270);
  scene(ctx, mood, t);
  ctx.restore();
}

/** Title and mode list. The scene moves to the time of day of the highlighted mode. */
export function drawTitle(ctx, game) {
  const t = game.clock;
  const mode = MODES[game.menu];
  lerpMood.p += (mode.scene - lerpMood.p) * 0.08;
  const mood = moodAt(lerpMood.p);
  backdrop(ctx, mood, 930, 270);

  scene(ctx, mood, t);

  // Logo: white cut paper with a hard shadow.
  text(ctx, 'PetJump', 70, 141, 112, 'rgba(35, 27, 84, 0.28)', 'left', 900);
  text(ctx, 'PetJump', 70, 132, 112, '#FFFFFF', 'left', 900);

  MODES.forEach((m, i) => {
    const y = 236 + i * 62;
    const on = i === game.menu;
    if (on) paper(ctx, 60, y - 27, 372, 54, 14);
    text(ctx, m.name, 82, y + 2, on ? 32 : 28, on || mood.night < 0.5 ? PALETTE.ink : '#FFFFFF', 'left', on ? 800 : 700);
  });
  paper(ctx, 60, 496, 470, 92, 14);
  wrap(ctx, mode.blurb, 82, 530, 420, 20);
  // How animals are chosen.
  for (const [k, label] of ['Free pick', 'Draft pick'].entries()) {
    const on = (k === 1) === game.useDraft;
    const x = 60 + k * 170;
    if (on) paper(ctx, x, 602, 158, 44, 13);
    text(ctx, label, x + 79, 626, 21, on || mood.night < 0.5 ? PALETTE.ink : '#FFFFFF', 'center', on ? 800 : 600);
  }
  text(ctx, game.useDraft ? 'Ban two each, then pick' : 'Any animal you like', 412, 626, 18, mood.night < 0.5 ? PALETTE.ink : '#FFFFFF', 'left', 500);
  hints(ctx, [['↑ ↓', 'mode'], ['← →', 'free or draft'], ['Enter', 'play'], ['N', game.muted ? 'sound on' : 'sound off'], ['Esc', 'all games']], 62, 690);
}

function wrap(ctx, str, x, y, width, size) {
  let line = '';
  for (const word of str.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    text(ctx, '', 0, 0, size, PALETTE.ink, 'left', 500);
    if (ctx.measureText(next).width > width) {
      text(ctx, line, x, y, size, PALETTE.ink, 'left', 500);
      y += size * 1.4;
      line = word;
    } else line = next;
  }
  text(ctx, line, x, y, size, PALETTE.ink, 'left', 500);
}

/** A row of "key action" pairs, starting at x. Returns where it ended. */
export function hints(ctx, items, x, y, measureOnly = false) {
  for (const [key, word] of items) {
    text(ctx, measureOnly ? '' : key, x, y, 18, '#FFFFFF', 'left', 800);
    x += ctx.measureText(key).width + 7;
    text(ctx, measureOnly ? '' : word, x, y, 18, 'rgba(255, 255, 255, 0.85)', 'left', 500);
    x += ctx.measureText(word).width + 24;
  }
  return x - 24;
}

/** Character select: one half each. */
export function drawSelect(ctx, game) {
  const t = game.clock;
  game.picks.forEach((pick, i) => {
    const color = COLORS[pick.color];
    const cx = i * VIEW_W + VIEW_W / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(i * VIEW_W, 0, VIEW_W, VIEW_H);
    ctx.clip();

    // Sheets of paper in the player's own colour, lighter toward the centre.
    ctx.fillStyle = mix(color, PALETTE.ink, 0.42);
    ctx.fillRect(i * VIEW_W, 0, VIEW_W, VIEW_H);
    [330, 255, 185].forEach((r, k) => {
      ctx.fillStyle = 'rgba(35, 27, 84, 0.13)';
      ctx.beginPath();
      ctx.arc(cx, 262 + 9, r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mix(mix(color, PALETTE.ink, 0.26 - k * 0.13), '#FFFFFF', k * 0.13);
      ctx.beginPath();
      ctx.arc(cx, 262, r + Math.sin(t * 1.5 + k) * 3, 0, Math.PI * 2);
      ctx.fill();
    });

    const hop = pick.ready ? Math.abs(Math.sin(t * 6)) * 26 : 0;
    ctx.fillStyle = 'rgba(35, 27, 84, 0.2)';
    ctx.beginPath();
    ctx.ellipse(cx, 366, 74 - hop, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(cx, 364 - hop);
    const s = 3.3 * (1 + pick.pop * 0.12);
    ctx.scale(s, s);
    drawAnimal(ctx, 0, 0, pose(ANIMAL_ORDER[pick.animal], color, HATS[pick.hat], i, { facing: i ? -1 : 1, onGround: hop < 4, vy: 60 }), t);
    ctx.restore();

    const a = ANIMALS[ANIMAL_ORDER[pick.animal]];
    paper(ctx, cx - 190, 420, 380, 216, 20);
    text(ctx, a.blurb, cx, 449, 18, '#6A6391', 'center', 500);
    const values = [a.name, COLOR_NAMES[pick.color], HAT_NAMES[HATS[pick.hat]]];
    values.forEach((v, r) => {
      const y = 492 + r * 52;
      const on = r === pick.row && !pick.ready;
      if (on) {
        ctx.fillStyle = mix(color, '#FFFFFF', 0.55);
        ctx.beginPath();
        ctx.roundRect(cx - 172, y - 22, 344, 44, 12);
        ctx.fill();
        for (const d of [-1, 1]) {
          ctx.fillStyle = PALETTE.ink;
          ctx.beginPath();
          ctx.moveTo(cx + d * 154, y);
          ctx.lineTo(cx + d * 141, y - 9);
          ctx.lineTo(cx + d * 141, y + 9);
          ctx.fill();
        }
      }
      text(ctx, v, cx, y + 2, 26, PALETTE.ink, 'center', on ? 800 : 600);
    });

    if (pick.ready) {
      paper(ctx, cx - 80, 654, 160, 46, 14);
      text(ctx, 'Ready!', cx, 679, 27, '#C92A62', 'center', 800);
    } else {
      const items = i === 0 ? [['A D', 'change'], ['S', 'next'], ['W', 'ready']] : [['← →', 'change'], ['↓', 'next'], ['↑', 'ready']];
      const width = hints(ctx, items, 0, 0, true);
      hints(ctx, items, cx - width / 2, 678);
    }
    ctx.restore();
  });

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(CANVAS_W / 2 - 3, 0, 6, VIEW_H);
  paper(ctx, CANVAS_W / 2 - 160, 16, 320, 50, 14);
  text(ctx, MODES[game.menu].name, CANVAS_W / 2, 43, 26, PALETTE.ink, 'center', 800);
}
