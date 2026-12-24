import { ANIMALS, CANVAS_W, FONT, PALETTE, PX_PER_M, VIEW_H, VIEW_W } from '../constants.js';
import { mix, roundRect } from './util.js';

export function text(ctx, str, x, y, size, color, align = 'center', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Text with a dark outline so it reads on any sky colour.
export function bigText(ctx, str, x, y, size, color) {
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(4, size / 7);
  ctx.strokeStyle = PALETTE.ink;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawNameTag(ctx, pl) {
  const label = `P${pl.index + 1} · ${ANIMALS[pl.animal].name}`;
  ctx.font = `700 18px ${FONT}`;
  const w = ctx.measureText(label).width + 28;
  roundRect(ctx, 14, 14, w, 34, 17);
  ctx.fillStyle = pl.color;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();
  text(ctx, label, 14 + w / 2, 32, 18, mix(pl.color, PALETTE.ink, 0.85), 'center', 700);
}

export function drawHeight(ctx, pl) {
  const m = Math.max(0, Math.floor(pl.y / PX_PER_M));
  roundRect(ctx, VIEW_W - 104, 14, 90, 34, 17);
  ctx.fillStyle = 'rgba(42, 30, 46, 0.55)';
  ctx.fill();
  text(ctx, `${m} m`, VIEW_W - 59, 32, 18, PALETTE.cream, 'center', 700);
}

// Arrow at the top or bottom edge pointing to the rival when they're off screen.
export function drawRivalMarker(ctx, rival, screenY, diffM) {
  const above = screenY < 0;
  if (!above && screenY <= VIEW_H) return;
  const x = Math.min(VIEW_W - 30, Math.max(30, rival.x));
  const y = above ? 64 : VIEW_H - 22;
  ctx.fillStyle = rival.color;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (above) {
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x - 10, y + 4);
    ctx.lineTo(x + 10, y + 4);
  } else {
    ctx.moveTo(x, y + 12);
    ctx.lineTo(x - 10, y - 4);
    ctx.lineTo(x + 10, y - 4);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const label = `${diffM > 0 ? '+' : ''}${diffM} m`;
  text(ctx, label, x, above ? y + 18 : y - 18, 14, PALETTE.ink, 'center', 700);
}

export function drawDivider(ctx) {
  const x = VIEW_W - 5;
  ctx.fillStyle = PALETTE.barkDark;
  ctx.fillRect(x, 0, 10, VIEW_H);
  ctx.fillStyle = PALETTE.barkLight;
  ctx.fillRect(x + 1, 0, 2, VIEW_H);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(29, 22, 48, 0.6)';
  ctx.fillRect(0, 0, CANVAS_W, VIEW_H);
  bigText(ctx, 'Paused', CANVAS_W / 2, VIEW_H / 2 - 20, 64, PALETTE.cream);
  text(ctx, 'P or Esc to continue', CANVAS_W / 2, VIEW_H / 2 + 36, 22, PALETTE.cream);
}
