import { ANIMALS, CANVAS_W, FONT, PALETTE, VIEW_H, VIEW_W } from '../constants.js';

export function text(ctx, str, x, y, size, color, align = 'center', weight = 600, outline = false) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  if (outline) ctx.strokeText(str, x, y); // uses the current stroke style
  ctx.fillText(str, x, y);
}

export function paper(ctx, x, y, w, h, r) {
  ctx.fillStyle = 'rgba(35, 27, 84, 0.18)';
  ctx.beginPath();
  ctx.roundRect(x, y + 3, w, h, r);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

// The only thing over the play area: one tag with who you are and how you're doing.
export function drawTag(ctx, pl, score) {
  const name = ANIMALS[pl.animal].name;
  ctx.font = `700 19px ${FONT}`;
  const nameW = ctx.measureText(name).width;
  const w = 38 + nameW + 14 + Math.max(58, ctx.measureText(score).width + 14);
  paper(ctx, 16, 16, w, 38, 12);
  ctx.fillStyle = pl.color;
  ctx.beginPath();
  ctx.arc(35, 35, 8, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, name, 51, 37, 19, PALETTE.ink, 'left', 700);
  text(ctx, score, 16 + w - 14, 37, 19, '#6A6391', 'right', 600);
}

/** Small pointer at the top or bottom edge when something important is out of view. */
export function drawMarker(ctx, x, y, color = PALETTE.mango, label = '') {
  const above = y < 0;
  if (!above && y <= VIEW_H) return;
  ctx.font = `700 17px ${FONT}`;
  const w = label ? ctx.measureText(label).width + 28 : 38;
  const cx = Math.min(VIEW_W - w / 2 - 16, Math.max(w / 2 + 16, x));
  const cy = above ? 88 : VIEW_H - 40;
  const d = above ? -1 : 1;
  ctx.fillStyle = color;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy + d * 14);
  ctx.lineTo(cx, cy + d * 28);
  ctx.lineTo(cx + 11, cy + d * 14);
  ctx.roundRect(cx - w / 2, cy - 17, w, 34, 14);
  ctx.stroke();
  ctx.fill();
  if (label) text(ctx, label, cx, cy + 1, 17, PALETTE.ink, 'center', 700);
}

// The line between the views doubles as the race track: both players climb it to the star.
// progressOf(player) is 0..1, or null in modes without a finish line.
export function drawDivider(ctx, players, progressOf) {
  const x = VIEW_W;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x - 3, 0, 6, VIEW_H);
  if (progressOf(players[0]) === null) return;

  const top = 44;
  const bottom = VIEW_H - 68;
  ctx.fillStyle = PALETTE.mango;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? 6 : 12;
    ctx.lineTo(x + Math.cos(a) * d, top - 14 + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fill();

  // Each marker is a half disc on its own player's side, so they never cover each other.
  for (const pl of players) {
    const p = Math.min(1, Math.max(0, progressOf(pl)));
    const y = bottom + (top + 12 - bottom) * p;
    const left = pl.index === 0;
    ctx.beginPath();
    ctx.arc(x + (left ? -1 : 1), y, 11, left ? Math.PI / 2 : -Math.PI / 2, left ? Math.PI * 1.5 : Math.PI / 2);
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = pl.color;
    ctx.fill();
  }
}

// 83.456 -> "1:23.4". Cut, not rounded, so the display never runs ahead of the clock.
function formatTime(seconds) {
  const tenths = Math.floor(seconds * 10 + 1e-6);
  const s = Math.floor(tenths / 10);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${tenths % 10}`;
}

export function drawTimer(ctx, seconds) {
  const cx = CANVAS_W / 2;
  paper(ctx, cx - 46, VIEW_H - 50, 92, 36, 12);
  // Left-aligned from a fixed point so the digits don't shuffle as they change.
  text(ctx, formatTime(seconds), cx - 29, VIEW_H - 30, 20, PALETTE.ink, 'left', 700);
}

/** n counts down from 3 to 0. */
export function drawCountdown(ctx, n, goal) {
  const cx = CANVAS_W / 2;
  const beat = n % 1; // 1 -> 0 within each number
  const size = 150 + beat ** 4 * 90;
  paper(ctx, cx - 230, 414, 460, 60, 16);
  text(ctx, goal, cx, 446, 26, PALETTE.ink, 'center', 700);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 22;
  ctx.strokeStyle = PALETTE.ink;
  text(ctx, String(Math.ceil(n)), cx, 300, size, PALETTE.mango, 'center', 900, true);
}

/** Result panel, low enough to keep the winner visible. `age` drives its pop-in. */
export function drawWinner(ctx, game, age) {
  const pl = game.players[game.winner];
  const k = Math.min(1, age / 0.28);
  const pop = 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; // overshoots a little, then settles at 1
  const cx = CANVAS_W / 2;
  const top = 350;
  ctx.fillStyle = `rgba(35, 27, 84, ${0.35 * k})`;
  ctx.fillRect(0, 0, CANVAS_W, VIEW_H);
  ctx.save();
  ctx.translate(cx, top + 118);
  ctx.scale(pop, pop);
  ctx.translate(-cx, -(top + 118));
  paper(ctx, cx - 240, top, 480, 236, 24);
  ctx.fillStyle = pl.color;
  ctx.beginPath();
  ctx.roundRect(cx - 240, top, 480, 88, [24, 24, 0, 0]);
  ctx.fill();
  text(ctx, `Player ${pl.index + 1} wins!`, cx, top + 48, 37, PALETTE.ink, 'center', 800);
  if (game.mode.result) text(ctx, game.mode.result(game), cx, top + 134, 28, PALETTE.ink, 'center', 700);
  else {
    text(ctx, formatTime(game.raceTime), cx, top + 124, 42, PALETTE.ink, 'center', 700);
    text(ctx, game.newBest ? 'New best time!' : `Best time ${formatTime(game.best)}`, cx, top + 160, 20, game.newBest ? '#C92A62' : '#6A6391');
  }
  text(ctx, 'Enter', cx - 120, top + 204, 21, '#C92A62', 'center', 800);
  text(ctx, 'Rematch', cx - 84, top + 204, 21, PALETTE.ink, 'left', 500);
  text(ctx, 'M', cx + 62, top + 204, 21, '#C92A62', 'center', 800);
  text(ctx, 'Menu', cx + 82, top + 204, 21, PALETTE.ink, 'left', 500);
  ctx.restore();
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(35, 27, 84, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, VIEW_H);
  const cx = CANVAS_W / 2;
  const cy = VIEW_H / 2;
  paper(ctx, cx - 180, cy - 105, 360, 270, 24);
  text(ctx, 'Paused', cx, cy - 40, 52, PALETTE.ink, 'center', 800);
  for (const [key, word, y] of [['P', 'Keep climbing', cy + 16], ['R', 'Start over', cy + 50], ['M', 'Menu', cy + 84], ['N', 'Sound on or off', cy + 118]]) {
    text(ctx, key, cx - 72, y, 21, '#C92A62', 'center', 800);
    text(ctx, word, cx - 48, y, 21, PALETTE.ink, 'left', 500);
  }
}
