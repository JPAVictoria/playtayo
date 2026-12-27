import { ANIMALS, ANIMAL_ORDER, CANVAS_W, COLORS, PALETTE, VIEW_H } from '../constants.js';
import { currentTurn, pickedBy, TURN_TIME } from '../draft.js';
import { MODES } from '../modes.js';
import { drawAnimal } from './animal.js';
import { paper, text } from './hud.js';
import { hints, pose } from './menu.js';
import { mix } from './util.js';

const CARD_W = 140;
const GAP = 12;
const CARD_Y = 122;
const CARD_H = 250;
const LEFT = (CANVAS_W - (CARD_W * 8 + GAP * 7)) / 2;
const BANNED = '#A7A1BD';

function cross(ctx, x, y, r, width) {
  ctx.lineCap = 'round';
  for (const [c, w] of [['#FFFFFF', width + 6], [PALETTE.pink, width]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function animalAt(ctx, x, y, scale, name, color, index, t, extra) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawAnimal(ctx, 0, 0, pose(name, color, 'none', index, extra), t);
  ctx.restore();
}

function drawCard(ctx, game, i, turn, colors) {
  const d = game.draft;
  const name = ANIMAL_ORDER[i];
  const taken = d.taken[i];
  const banned = taken?.kind === 'ban';
  const on = turn && d.cursor === i;
  const x = LEFT + i * (CARD_W + GAP);
  const y = CARD_Y - (on ? 12 : 0);
  const cx = x + CARD_W / 2;
  const owner = taken?.kind === 'pick' ? colors[taken.who] : null;

  if (on) {
    ctx.fillStyle = turn.kind === 'ban' ? PALETTE.pink : colors[turn.who];
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x - 9, y - 9, CARD_W + 18, CARD_H + 18, 26);
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = banned ? 0.6 : 1;
  paper(ctx, x, y, CARD_W, CARD_H, 18);
  const tint = banned ? BANNED : owner ?? ANIMALS[name].tint;
  ctx.fillStyle = mix(tint, '#FFFFFF', 0.62);
  ctx.beginPath();
  ctx.arc(cx, y + 108, 60, 0, Math.PI * 2);
  ctx.fill();
  const hop = on ? Math.abs(Math.sin(game.clock * 5)) * 12 : 0;
  animalAt(ctx, cx, y + 160 - hop, 1.55, name, tint, i, game.clock, hop > 3 ? { onGround: false, vy: 60 } : {});
  text(ctx, ANIMALS[name].name, cx, y + 214, 23, PALETTE.ink, 'center', 800);
  ctx.globalAlpha = 1;
  if (banned) cross(ctx, cx, y + 112, 38, 13);
}

function drawPlayer(ctx, game, who, colors) {
  const d = game.draft;
  const left = who === 0;
  const x = left ? 40 : CANVAS_W - 40 - 330;
  const y = 424;
  const turn = currentTurn(d);
  const picked = pickedBy(d, who);
  ctx.fillStyle = mix(colors[who], '#FFFFFF', 0.25);
  ctx.beginPath();
  ctx.roundRect(x, y, 330, 240, 22);
  ctx.fill();
  if (turn?.who === who) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  text(ctx, `Player ${who + 1}`, x + 24, y + 33, 25, PALETTE.ink, 'left', 800);

  // The pick stands on the left, the two bans are listed on the right.
  if (picked >= 0) animalAt(ctx, x + 98, y + 212, 2.3, ANIMAL_ORDER[picked], colors[who], who, game.clock);
  else {
    ctx.setLineDash([8, 9]);
    ctx.strokeStyle = mix(colors[who], PALETTE.ink, 0.45);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 98, y + 142, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'Pick', x + 98, y + 144, 21, PALETTE.ink, 'center', 600);
  }
  const bans = d.taken.flatMap((t, i) => (t?.kind === 'ban' && t.who === who ? [i] : []));
  text(ctx, 'Bans', x + 192, y + 78, 18, PALETTE.ink, 'left', 600);
  for (const slot of [0, 1]) {
    const by = y + 96 + slot * 62;
    paper(ctx, x + 188, by, 122, 52, 13);
    if (bans[slot] === undefined) continue;
    text(ctx, ANIMALS[ANIMAL_ORDER[bans[slot]]].name, x + 249, by + 28, 20, '#C92A62', 'center', 700);
  }
}

export function drawDraft(ctx, game) {
  const d = game.draft;
  const colors = game.picks.map((p) => COLORS[p.color]);
  const turn = currentTurn(d);
  const cx = CANVAS_W / 2;

  // Backdrop: night-coloured sheets, tinted by whose turn it is.
  const base = turn ? mix(PALETTE.ink, colors[turn.who], 0.22) : PALETTE.ink;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, CANVAS_W, VIEW_H);
  [620, 460, 300].forEach((r, k) => {
    ctx.fillStyle = mix(base, '#FFFFFF', 0.05 + k * 0.045);
    ctx.beginPath();
    ctx.arc(cx, 260, r + Math.sin(game.clock * 1.4 + k) * 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // Whose turn it is, and how long they have.
  const title = turn ? `Player ${turn.who + 1}, ${turn.kind} an animal` : `Ready for ${MODES[game.menu].name}`;
  text(ctx, title, cx, 42, 40, '#FFFFFF', 'center', 800);
  if (turn) {
    const k = Math.max(0, d.left / TURN_TIME);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.roundRect(cx - 170, 74, 340, 10, 5);
    ctx.fill();
    ctx.fillStyle = d.left < 5 ? PALETTE.pink : PALETTE.mango;
    ctx.beginPath();
    ctx.roundRect(cx - 170, 74, Math.max(10, 340 * k), 10, 5);
    ctx.fill();
  }

  ANIMAL_ORDER.forEach((_, i) => turn && i === d.cursor || drawCard(ctx, game, i, turn, colors));
  if (turn) drawCard(ctx, game, d.cursor, turn, colors); // highlighted card on top
  drawPlayer(ctx, game, 0, colors);
  drawPlayer(ctx, game, 1, colors);

  // What the highlighted animal does.
  if (turn) {
    const a = ANIMALS[ANIMAL_ORDER[d.cursor]];
    paper(ctx, cx - 240, 424, 480, 124, 20);
    text(ctx, a.name, cx, 464, 36, PALETTE.ink, 'center', 800);
    text(ctx, a.blurb, cx, 510, 20, PALETTE.ink, 'center', 500);
    const items = turn.who === 0 ? [['A D', 'choose'], ['W', turn.kind]] : [['← →', 'choose'], ['↑', turn.kind]];
    hints(ctx, items, cx - hints(ctx, items, 0, 0, true) / 2, 582);
  }
  // Turn order.
  d.turns.forEach((tn, i) => {
    const x = cx - 125 + i * 50;
    const now = i === d.turn;
    ctx.globalAlpha = i < d.turn ? 0.35 : 1;
    ctx.fillStyle = colors[tn.who];
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, 636, now ? 16 : 12, 0, Math.PI * 2);
    ctx.fill();
    if (now) ctx.stroke();
    ctx.globalAlpha = 1;
    text(ctx, tn.kind, x, 666, 16, '#FFFFFF', 'center', now ? 800 : 500);
  });
}
