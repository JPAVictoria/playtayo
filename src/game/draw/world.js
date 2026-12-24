import { PALETTE, VIEW_H, VIEW_W } from '../constants.js';
import { hash } from '../rng.js';
import { PLAT_H } from '../world.js';
import { mix, ramp, roundRect, sy } from './util.js';

// The sky shows how high you are: morning at the ground, dusk and stars near the top.
const SKY = [
  [0, '#A8E1DA'],
  [2500, '#CFE8B8'],
  [4500, '#F7D58B'],
  [7000, '#EE9F7C'],
  [10000, '#7B5EA7'],
  [14000, '#2C2650'],
];

export function skyColor(h) {
  return ramp(SKY, h);
}

const TRUNK_X = VIEW_W / 2 - 55;
const TRUNK_W = 110;

export function drawSky(ctx, camY) {
  const g = ctx.createLinearGradient(0, VIEW_H, 0, 0);
  g.addColorStop(0, skyColor(camY));
  g.addColorStop(1, skyColor(camY + VIEW_H));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars fade in high up.
  const starAlpha = Math.min(1, Math.max(0, (camY - 8500) / 3000));
  if (starAlpha > 0) {
    const py = camY * 0.1;
    ctx.fillStyle = PALETTE.cream;
    for (let k = Math.floor(py / 90) - 1; k < Math.floor((py + VIEW_H) / 90) + 1; k++) {
      const x = hash(k) * VIEW_W;
      const y = VIEW_H - (k * 90 - py);
      const tw = 0.6 + 0.4 * Math.sin(k * 3.1);
      ctx.globalAlpha = starAlpha * tw;
      ctx.fillRect(x, y, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawBackdrop(ctx, camY) {
  const sky = skyColor(camY + VIEW_H / 2);

  // Clouds, slow parallax.
  const cy = camY * 0.2;
  ctx.fillStyle = mix(sky, '#FFFFFF', 0.45);
  for (let k = Math.floor(cy / 260) - 1; k < Math.floor((cy + VIEW_H) / 260) + 2; k++) {
    const x = hash(k + 50) * (VIEW_W + 160) - 80;
    const y = VIEW_H - (k * 260 - cy);
    const s = 0.7 + hash(k + 90) * 0.6;
    ctx.beginPath();
    ctx.ellipse(x, y, 60 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 30 * s, y + 4, 34 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 34 * s, y + 3, 38 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant canopies on the sides.
  const py = camY * 0.4;
  ctx.fillStyle = mix(sky, PALETTE.leafDark, 0.28);
  for (let k = Math.floor(py / 210) - 1; k < Math.floor((py + VIEW_H) / 210) + 2; k++) {
    const left = hash(k) < 0.5;
    const x = left ? hash(k + 7) * 110 : VIEW_W - hash(k + 7) * 110;
    const y = VIEW_H - (k * 210 - py);
    ctx.beginPath();
    ctx.arc(x, y, 52, 0, Math.PI * 2);
    ctx.arc(x + (left ? 40 : -40), y + 20, 38, 0, Math.PI * 2);
    ctx.arc(x + (left ? -30 : 30), y + 26, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling hills near the ground.
  const hillTop = sy(0, camY * 0.6) - 60;
  if (hillTop < VIEW_H + 60) {
    ctx.fillStyle = mix(sky, PALETTE.leaf, 0.45);
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 20) ctx.lineTo(x, hillTop + Math.sin(x / 70) * 18 + Math.sin(x / 31) * 6);
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.fill();
  }
}

export function drawTrunk(ctx, camY, topY) {
  const top = Math.max(-10, sy(topY, camY));
  const bottom = Math.min(VIEW_H, sy(0, camY));
  if (bottom <= top) return;
  ctx.fillStyle = PALETTE.bark;
  ctx.fillRect(TRUNK_X, top, TRUNK_W, bottom - top);
  // Bark grooves.
  ctx.fillStyle = PALETTE.barkDark;
  for (const [dx, w] of [[16, 6], [44, 4], [70, 7], [92, 4]]) ctx.fillRect(TRUNK_X + dx, top, w, bottom - top);
  ctx.fillStyle = PALETTE.barkLight;
  ctx.fillRect(TRUNK_X + 4, top, 5, bottom - top);
  // Knots every 380 px.
  ctx.fillStyle = PALETTE.barkDark;
  for (let k = Math.floor(camY / 380); k < Math.floor((camY + VIEW_H) / 380) + 2; k++) {
    const y = sy(k * 380 + 120, camY);
    if (y < top || y > bottom) continue;
    const x = TRUNK_X + 25 + hash(k) * 60;
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGround(ctx, camY) {
  const y = sy(0, camY);
  if (y > VIEW_H) return;
  ctx.fillStyle = '#3E8A57';
  ctx.fillRect(0, y, VIEW_W, VIEW_H - y);
  ctx.fillStyle = PALETTE.leaf;
  ctx.fillRect(0, y, VIEW_W, 10);
  // Roots at the trunk base.
  ctx.fillStyle = PALETTE.bark;
  ctx.beginPath();
  ctx.moveTo(TRUNK_X - 40, y + 4);
  ctx.quadraticCurveTo(TRUNK_X, y - 4, TRUNK_X + 10, y - 40);
  ctx.lineTo(TRUNK_X + TRUNK_W - 10, y - 40);
  ctx.quadraticCurveTo(TRUNK_X + TRUNK_W, y - 4, TRUNK_X + TRUNK_W + 40, y + 4);
  ctx.fill();
}

function leafClump(ctx, x, y, s) {
  ctx.fillStyle = PALETTE.leafDark;
  ctx.beginPath();
  ctx.arc(x, y, 13 * s, 0, Math.PI * 2);
  ctx.arc(x + 12 * s, y + 4 * s, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.leaf;
  ctx.beginPath();
  ctx.arc(x - 3 * s, y - 3 * s, 10 * s, 0, Math.PI * 2);
  ctx.arc(x + 9 * s, y, 8 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawBranch(ctx, p, y) {
  // Limb back to the trunk if the branch floats beside it.
  ctx.fillStyle = PALETTE.barkDark;
  if (p.x + p.w < TRUNK_X) {
    ctx.beginPath();
    ctx.moveTo(p.x + p.w - 10, y + 2);
    ctx.lineTo(TRUNK_X + 4, y + 14);
    ctx.lineTo(TRUNK_X + 4, y + 26);
    ctx.lineTo(p.x + p.w - 10, y + PLAT_H - 2);
    ctx.fill();
  } else if (p.x > TRUNK_X + TRUNK_W) {
    ctx.beginPath();
    ctx.moveTo(p.x + 10, y + 2);
    ctx.lineTo(TRUNK_X + TRUNK_W - 4, y + 14);
    ctx.lineTo(TRUNK_X + TRUNK_W - 4, y + 26);
    ctx.lineTo(p.x + 10, y + PLAT_H - 2);
    ctx.fill();
  }
  roundRect(ctx, p.x, y, p.w, PLAT_H, 7);
  ctx.fillStyle = '#7A5443';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#3B2A22';
  ctx.stroke();
  ctx.fillStyle = '#9A6B52';
  ctx.fillRect(p.x + 6, y + 2, p.w - 12, 3);
  leafClump(ctx, p.x + 4, y + 2, 0.8);
  leafClump(ctx, p.x + p.w - 10, y + 1, 0.7);
}

function drawLeafPad(ctx, p, y) {
  const cx = p.x + p.w / 2;
  ctx.beginPath();
  ctx.moveTo(p.x, y + 4);
  ctx.quadraticCurveTo(cx, y - 8, p.x + p.w, y + 4);
  ctx.quadraticCurveTo(cx, y + 22, p.x, y + 4);
  ctx.fillStyle = '#8FD3C9';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#2F6B63';
  ctx.stroke();
  // Midrib and shine: this one is slippery.
  ctx.beginPath();
  ctx.moveTo(p.x + 6, y + 5);
  ctx.lineTo(p.x + p.w - 6, y + 5);
  ctx.stroke();
  ctx.fillStyle = '#E3F7F3';
  ctx.beginPath();
  ctx.ellipse(cx - p.w * 0.18, y + 1, p.w * 0.16, 2.5, -0.05, 0, Math.PI * 2);
  ctx.fill();
}

function drawLog(ctx, p, y) {
  ctx.strokeStyle = '#E8D8B0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + 14, y);
  ctx.lineTo(p.x + 14 - 8, y - 220);
  ctx.moveTo(p.x + p.w - 14, y);
  ctx.lineTo(p.x + p.w - 14 + 8, y - 220);
  ctx.stroke();
  roundRect(ctx, p.x, y, p.w, PLAT_H + 4, 9);
  ctx.fillStyle = '#A0714F';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#3B2A22';
  ctx.stroke();
  ctx.fillStyle = '#C9946A';
  ctx.beginPath();
  ctx.ellipse(p.x + p.w - 7, y + 9, 5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#7A5443';
  ctx.beginPath();
  ctx.moveTo(p.x + 10, y + 7);
  ctx.lineTo(p.x + p.w * 0.6, y + 7);
  ctx.moveTo(p.x + p.w * 0.3, y + 12);
  ctx.lineTo(p.x + p.w - 18, y + 12);
  ctx.stroke();
}

function drawNest(ctx, p, y, t) {
  // Glow to make the goal obvious.
  ctx.fillStyle = `rgba(255, 228, 140, ${0.25 + 0.1 * Math.sin(t * 3)})`;
  ctx.beginPath();
  ctx.ellipse(p.x + p.w / 2, y, p.w * 0.8, 60, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eggs.
  ctx.fillStyle = '#F4F1EA';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  for (const [dx, r] of [[0.38, 0], [0.52, 0.2], [0.64, -0.15]]) {
    ctx.beginPath();
    ctx.ellipse(p.x + p.w * dx, y - 4, 10, 13, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Twig bowl.
  ctx.fillStyle = '#B07A4F';
  ctx.beginPath();
  ctx.moveTo(p.x, y);
  ctx.quadraticCurveTo(p.x + p.w / 2, y + 44, p.x + p.w, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#7A5443';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(p.x + 10 + i * 8, y + 4 + (i % 2) * 6);
    ctx.lineTo(p.x + p.w - 10 - i * 6, y + 10 + ((i + 1) % 2) * 6);
    ctx.stroke();
  }
}

export function drawVines(ctx, world, camY) {
  ctx.lineCap = 'round';
  for (const v of world.vines) {
    const top = sy(v.top, camY);
    const bottom = sy(v.bottom, camY);
    if (bottom < -20 || top > VIEW_H + 20) continue;
    ctx.strokeStyle = '#3E8A57';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let y = top; y <= bottom; y += 6) {
      const x = v.x + Math.sin((y - top) / 22) * 3;
      if (y === top) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = PALETTE.leaf;
    for (let y = top + 14; y < bottom; y += 30) {
      const side = Math.round((y - top) / 30) % 2 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(v.x + side * 8, y, 7, 4, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.lineCap = 'butt';
}

export function drawPlatforms(ctx, world, camY, t) {
  for (const p of world.platforms) {
    if (p.type === 'ground') continue;
    const y = sy(p.y, camY);
    if (y < -60 || y > VIEW_H + 240) continue; // logs have ropes reaching upward
    if (p.type === 'branch') drawBranch(ctx, p, y);
    else if (p.type === 'leaf') drawLeafPad(ctx, p, y);
    else if (p.type === 'log') drawLog(ctx, p, y);
    else if (p.type === 'nest') drawNest(ctx, p, y, t);
  }
}
