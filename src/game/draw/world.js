import { PALETTE, VIEW_H, VIEW_W } from '../constants.js';
import { hash } from '../rng.js';
import { dipOf } from './effects.js';
import { mix, ramp, smooth, sy } from './util.js';

// Visual rule: anything you can stand on has a bright top edge and strong contrast.
// Everything else (trunk, vines, scenery) is mixed toward the sky so it stays quiet.

// The sky shows how far up you are, from 0 (ground) to 1 (nest): morning, sunset, night.
const SKY = [
  [0, '#8ED6E8'],
  [0.28, '#C3E8DC'],
  [0.48, '#FFDB96'],
  [0.64, '#F79C86'],
  [0.8, '#74488F'],
  [0.95, '#231B54'],
];

function progress(world, y) {
  const { from, to, span } = world.sky;
  return from + ((to - from) * y) / span;
}

/** Colours for one view this frame, based on how high its camera is. */
export function makeMood(world, camY) {
  return moodAt(progress(world, camY), progress(world, camY + VIEW_H));
}

/** The same, straight from a time of day (0 morning .. 1 night). */
export function moodAt(pLow, pHigh = pLow + 0.1) {
  const low = ramp(SKY, pLow);
  const high = ramp(SKY, pHigh);
  const sky = mix(low, high, 0.5);
  const p = (pLow + pHigh) / 2;
  const night = smooth((p - 0.62) / 0.28);
  const trunk = mix('#B07F74', PALETTE.bark, night * 0.75); // warm and light by day
  const dim = (c, k = 0.3) => mix(c, PALETTE.ink, night * k);
  return {
    low,
    high,
    sky,
    night,
    glow: smooth((p - 0.45) / 0.35), // how brightly the lanterns are lit
    trunk: mix(trunk, sky, 0.16),
    trunkLine: mix(mix(trunk, PALETTE.bark, 0.2), sky, 0.15),
    trunkLight: mix(mix(trunk, '#FFE3C2', 0.22), sky, 0.16),
    vine: mix(PALETTE.leafDark, sky, 0.5),
    vineBright: dim(PALETTE.leafDark, 0.1),
    wood: mix(PALETTE.bark, '#A98BB0', night * 0.35),
    woodLine: mix(PALETTE.barkDark, '#A98BB0', night * 0.2),
    moss: dim(PALETTE.leaf, 0.15),
    mossDark: dim(PALETTE.leafDark, 0.15),
  };
}

// Sun or moon with sheets of cut paper stepping away from it, each casting a soft shadow.
export function rings(ctx, mood, x, y, s) {
  const light = mix(mix('#FFF6CF', '#FFD9A0', mood.glow), '#FFF1D6', mood.night);
  const strength = 0.2 - mood.night * 0.1;
  for (const [r, k] of [[330, 0.5], [235, 1.05], [150, 1.7]]) {
    ctx.fillStyle = 'rgba(35, 27, 84, 0.06)';
    ctx.beginPath();
    ctx.arc(x, y + 7, (r + 3) * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix(mood.sky, light, strength * k);
    ctx.beginPath();
    ctx.arc(x, y, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(35, 27, 84, 0.08)';
  ctx.beginPath();
  ctx.arc(x, y + 6, 74 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mix(mood.sky, light, 0.86);
  ctx.beginPath();
  ctx.arc(x, y, 72 * s, 0, Math.PI * 2);
  ctx.fill();
}

export function drawSky(ctx, mood, camY) {
  const g = ctx.createLinearGradient(0, VIEW_H, 0, 0);
  g.addColorStop(0, mood.low);
  g.addColorStop(1, mood.high);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  rings(ctx, mood, 500, 210, 1);

  if (mood.night > 0) {
    const py = camY * 0.1;
    ctx.fillStyle = '#FFFFFF';
    for (let k = Math.floor(py / 48) - 1; k < (py + VIEW_H) / 48 + 1; k++) {
      ctx.globalAlpha = mood.night * (0.25 + hash(k + 20) * 0.45);
      ctx.beginPath();
      ctx.arc(hash(k) * VIEW_W, VIEW_H - (k * 48 - py), 0.8 + hash(k + 40) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// One flat shape made of overlapping circles: [dx, dy, r].
export function puff(ctx, x, y, s, circles) {
  ctx.beginPath();
  for (const [dx, dy, r] of circles) {
    ctx.moveTo(x + (dx + r) * s, y + dy * s);
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
  }
  ctx.fill();
}

const CLOUD = [[-46, 0, 20], [-18, -12, 28], [18, -6, 24], [46, 2, 17]];

const CANOPY = [[0, 0, 62], [-34, 44, 50], [34, 44, 50], [0, 70, 54], [0, -42, 40]];

function hill(ctx, base, amp, wave, shift, color) {
  if (base - amp > VIEW_H + 10) return;
  for (const [dy, c] of [[-8, 'rgba(35, 27, 84, 0.09)'], [0, color]]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 16) {
      ctx.lineTo(x, base + dy + Math.sin(x / wave + shift) * amp + Math.sin(x / (wave * 0.43) + shift) * amp * 0.25);
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.fill();
  }
}

export function drawBackdrop(ctx, mood, camY) {
  // Clouds sit at alternating sides, well apart, and fade into the night.
  const cy = camY * 0.2;
  ctx.fillStyle = mix(mood.sky, '#FFFFFF', 0.62 - mood.night * 0.54);
  for (let k = Math.floor(cy / 330) - 1; k < (cy + VIEW_H) / 330 + 1; k++) {
    const side = Math.abs(k) % 2 ? VIEW_W - 100 : 100;
    puff(ctx, side + (hash(k + 50) - 0.5) * 110, VIEW_H - (k * 330 + 190 - cy), 0.8 + hash(k + 90) * 0.5, CLOUD);
  }

  // Neighbouring treetops peek in from the edges, framing the view.
  const ty = camY * 0.5;
  for (let k = Math.floor(ty / 300) - 1; k < (ty + VIEW_H) / 300 + 1; k++) {
    const x = Math.abs(k) % 2 ? -6 : VIEW_W + 6;
    const y = VIEW_H - (k * 300 + 120 - ty);
    const s = 1 + hash(k + 12) * 0.35;
    ctx.fillStyle = 'rgba(35, 27, 84, 0.07)';
    puff(ctx, x, y + 9, s, CANOPY);
    ctx.fillStyle = mix(mood.sky, PALETTE.leafDark, 0.3);
    puff(ctx, x, y, s, CANOPY);
  }

  // Three layers of hills, paler with distance.
  hill(ctx, sy(0, camY * 0.25) - 215, 26, 105, 0.6, mix(mood.sky, PALETTE.leafDark, 0.16));
  hill(ctx, sy(0, camY * 0.45) - 155, 20, 82, 2.4, mix(mood.sky, PALETTE.leafDark, 0.3));
  hill(ctx, sy(0, camY * 0.7) - 112, 12, 64, 4.1, mix(mood.sky, PALETTE.leafDark, 0.45));
}

// Trunk edges wander gently and flare out into roots near the ground.
const CENTER = VIEW_W / 2;
function trunkEdge(y, side) {
  const flare = 62 * Math.exp(-Math.max(0, y) / 42);
  return CENTER + side * (56 + Math.sin(y / 190 + side) * 8 + Math.sin(y / 67 + side * 2) * 3 + flare);
}

export function drawTrunk(ctx, mood, camY, topY) {
  const hi = Math.min(topY, camY + VIEW_H + 20);
  const lo = Math.max(-6, camY - 20);
  if (hi <= lo) return;
  const start = Math.floor(lo / 14) * 14; // fixed grid, so the outline doesn't shimmer while scrolling
  const ys = [];
  for (let y = Math.max(lo, start); y < hi; y = (Math.floor(y / 14) + 1) * 14) ys.push(y);
  ys.push(hi);

  for (const [dx, c] of [[-13, 'rgba(35, 27, 84, 0.12)'], [0, mood.trunk]]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    for (const y of ys) ctx.lineTo(trunkEdge(y, -1) + dx, sy(y, camY));
    for (const y of [...ys].reverse()) ctx.lineTo(trunkEdge(y, 1) + dx, sy(y, camY));
    ctx.fill();
  }

  // A lit left side and two root ridges. Low contrast on purpose.
  ctx.lineCap = 'round';
  for (const [f, w, c] of [[0.1, 9, mood.trunkLight], [0.42, 4, mood.trunkLine], [0.76, 6, mood.trunkLine]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (const y of ys) {
      const l = trunkEdge(y, -1);
      const r = trunkEdge(y, 1);
      ctx.lineTo(l + (r - l) * f + Math.sin(y / 85 + f * 9) * 5, sy(y, camY));
    }
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

export function drawGround(ctx, camY) {
  const y = sy(0, camY);
  if (y > VIEW_H) return;
  ctx.fillStyle = PALETTE.leafDark;
  ctx.fillRect(0, y, VIEW_W, VIEW_H - y);
  scallop(ctx, 0, VIEW_W, y, 9, PALETTE.leaf, 0);
}

// Bright cut-paper strip with a scalloped lower edge: the "you can stand here" cue.
export function scallop(ctx, x, w, y, h, color, round = 5) {
  const n = Math.max(2, Math.round(w / 17));
  const s = w / n;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + round);
  ctx.quadraticCurveTo(x, y, x + round, y);
  ctx.lineTo(x + w - round, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + round);
  for (let i = n; i > 0; i--) ctx.quadraticCurveTo(x + (i - 0.5) * s, y + h * 1.7, x + (i - 1) * s, y + h * 0.55);
  ctx.fill();
}

// Which way a branch grows out of the trunk; 0 when it crosses in front of it.
function branchSide(p) {
  if (p.x > trunkEdge(p.y, 1) - 20) return 1;
  return p.x + p.w < trunkEdge(p.y, -1) + 20 ? -1 : 0;
}

function drawBranchWood(ctx, color, p, y) {
  const mid = p.x + p.w / 2;
  const left = trunkEdge(p.y, -1);
  const right = trunkEdge(p.y, 1);
  const r = p.x + p.w;
  const side = branchSide(p);

  ctx.fillStyle = color;
  ctx.beginPath();
  if (side) {
    const root = side > 0 ? right - 8 : left + 8;
    const near = side > 0 ? p.x : r;
    const tip = side > 0 ? r : p.x;
    const hip = side > 0 ? Math.min(root + 8, near) : Math.max(root - 8, near); // never past the platform's own edge
    ctx.moveTo(root - side * 8, y + 74); // tapers down into the trunk
    ctx.quadraticCurveTo(root - side * 5, y + 24, hip, y + 19);
    ctx.quadraticCurveTo((root + near) / 2, y + 6, near, y + 3);
    ctx.lineTo(tip - side * 4, y + 3);
    ctx.quadraticCurveTo(tip, y + 9, tip - side * 8, y + 11);
    ctx.quadraticCurveTo(near + side * 10, y + 17, root + side * 9, y + 38);
    ctx.quadraticCurveTo(root + side * 2, y + 46, root - side * 8, y + 74);
  } else {
    ctx.moveTo(p.x + 3, y + 3);
    ctx.lineTo(r - 3, y + 3);
    ctx.quadraticCurveTo(r, y + 10, r - 10, y + 12);
    ctx.quadraticCurveTo(mid, y + 25, p.x + 10, y + 12);
    ctx.quadraticCurveTo(p.x, y + 10, p.x + 3, y + 3);
  }
  ctx.fill();
}

function drawBranchTop(ctx, mood, p, y) {
  const r = p.x + p.w;
  const side = branchSide(p);
  // Two leaves at the growing tip.
  const out = side || (hash(Math.round(p.y)) < 0.5 ? -1 : 1);
  const tx = out > 0 ? r - 5 : p.x + 5;
  ctx.fillStyle = mood.mossDark;
  for (const [a, len] of [[0.75, 19], [0.15, 16]]) {
    ctx.save();
    ctx.translate(tx, y + 7);
    ctx.scale(out, 1);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -7, len, 0);
    ctx.quadraticCurveTo(len * 0.5, 7, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  scallop(ctx, p.x, p.w, y, 8, mood.moss);
}

// Slippery leaf: glossy and pale, a different shape and colour from a branch.
function drawLeafPad(ctx, mood, p, y) {
  const r = p.x + p.w;
  const cx = p.x + p.w / 2;
  const off = cx - CENTER;
  const root = Math.abs(off) > 50 ? CENTER + Math.sign(off) * 50 : cx - (Math.sign(off) || 1) * 24;
  ctx.strokeStyle = mood.mossDark;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, y + 11);
  ctx.quadraticCurveTo((cx + root) / 2, y + 18, root, y + 40);
  ctx.stroke();

  ctx.fillStyle = '#2FA7A0';
  ctx.beginPath();
  ctx.moveTo(p.x, y + 1);
  ctx.quadraticCurveTo(cx, y + 30, r, y + 1);
  ctx.fill();
  ctx.fillStyle = '#A9F0E2';
  ctx.beginPath();
  ctx.moveTo(p.x - 2, y);
  ctx.lineTo(r + 2, y);
  ctx.quadraticCurveTo(cx, y + 15, p.x - 2, y);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + p.w * 0.2, y + 3);
  ctx.lineTo(p.x + p.w * 0.42, y + 3);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawLog(ctx, mood, p, y) {
  // Ropes fade out upward instead of running across the whole view.
  const fade = ctx.createLinearGradient(0, y, 0, y - 110);
  fade.addColorStop(0, 'rgba(255, 240, 205, 0.9)');
  fade.addColorStop(1, 'rgba(255, 240, 205, 0)');
  ctx.strokeStyle = fade;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (const x of [p.x + 18, p.x + p.w - 18]) {
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x, y - 110);
  }
  ctx.stroke();

  ctx.fillStyle = '#B8623A';
  ctx.beginPath();
  ctx.roundRect(p.x, y, p.w, 20, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.mango;
  ctx.beginPath();
  ctx.roundRect(p.x, y, p.w, 9, [9, 9, 4, 4]);
  ctx.fill();
  ctx.fillStyle = '#FFE3A3';
  ctx.beginPath();
  ctx.ellipse(p.x + p.w - 7, y + 10, 6, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#B8623A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(p.x + p.w - 7, y + 10, 2.5, 4.5, 0, 0, Math.PI * 2);
  ctx.stroke();
}

// Star-shaped parol lantern, centred on (x, y).
export function drawParol(ctx, x, y, r, glow, cord, t) {
  ctx.save();
  ctx.translate(x, y - r - cord);
  ctx.rotate(Math.sin(t * 1.1 + x) * 0.05);
  ctx.strokeStyle = 'rgba(255, 240, 205, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, cord);
  ctx.stroke();
  ctx.translate(0, cord + r);

  if (glow > 0) {
    const g = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 4);
    g.addColorStop(0, `rgba(255, 205, 110, ${0.55 * glow})`);
    g.addColorStop(1, 'rgba(255, 205, 110, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-r * 4, -r * 4, r * 8, r * 8);
  }
  // Two tails.
  ctx.strokeStyle = PALETTE.mango;
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(s * r * 0.5, r * 0.75);
    ctx.quadraticCurveTo(s * r * 0.75, r * 1.2, s * r * 0.5, r * 1.6);
  }
  ctx.stroke();
  ctx.lineCap = 'butt';

  for (const [size, color] of [[1, PALETTE.pink], [0.62, mix(PALETTE.mango, '#FFF3C4', glow * 0.8)]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = r * size * (i % 2 ? 0.48 : 1);
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function hasLantern(p) {
  return p.type === 'branch' && !p.side && hash(Math.round(p.y) + 5) < 0.3;
}

/** Lanterns hang behind the platforms and only appear from late afternoon on. */
export function drawLanterns(ctx, world, mood, camY, t) {
  if (mood.glow > 0 && world.plainLanterns) {
    ctx.globalAlpha = Math.min(1, mood.glow * 8);
    for (const p of world.platforms) {
      const y = sy(p.y, camY);
      if (y < -140 || y > VIEW_H + 80 || !hasLantern(p)) continue;
      const x = p.x + p.w * (p.x + p.w / 2 > CENTER ? 0.75 : 0.25);
      drawParol(ctx, x, y + 46, 14, mood.glow, 24, t);
    }
    ctx.globalAlpha = 1;
  }
  if (world.nest) {
    const y = sy(world.nest.y, camY);
    if (y > -60) drawParol(ctx, world.nest.x + world.nest.w / 2, y - 128, 32, 1, 60, t);
  }
}

function drawNest(ctx, p, y) {
  const cx = p.x + p.w / 2;
  ctx.fillStyle = '#FFF6E0';
  for (const [dx, tilt] of [[-22, -0.2], [22, 0.2], [0, 0]]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx, y - 3, 12, 16, tilt, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#B8623A';
  ctx.beginPath();
  ctx.moveTo(p.x, y + 2);
  ctx.quadraticCurveTo(p.x + 14, y + 42, cx, y + 42);
  ctx.quadraticCurveTo(p.x + p.w - 14, y + 42, p.x + p.w, y + 2);
  ctx.fill();
  ctx.strokeStyle = '#8F4630';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [inset, dy] of [[20, 17], [34, 28]]) {
    ctx.moveTo(p.x + inset, y + dy);
    ctx.quadraticCurveTo(cx, y + dy + 9, p.x + p.w - inset, y + dy);
  }
  ctx.stroke();
  ctx.lineCap = 'butt';
  scallop(ctx, p.x - 4, p.w + 8, y, 9, PALETTE.mango);
}

/** Vines matter only to the Monkey, so they stay in the background for everyone else. */
export function drawVines(ctx, world, mood, camY, usable) {
  ctx.lineCap = 'round';
  for (const v of world.vines) {
    const top = sy(v.top, camY);
    const bottom = sy(v.bottom, camY);
    if (bottom < -20 || top > VIEW_H + 20) continue;
    const swayAt = (y) => v.x + Math.sin((y - top) / 34) * 4;
    ctx.strokeStyle = usable ? mood.vineBright : mood.vine;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = usable ? 5 : 3.5;
    ctx.beginPath();
    for (let y = top; y <= bottom; y += 8) ctx.lineTo(swayAt(y), y);
    ctx.stroke();
    ctx.beginPath();
    let side = 1;
    for (let y = top + 20; y < bottom; y += 42) {
      const x = swayAt(y) + side * 8;
      ctx.moveTo(x + 8, y);
      ctx.ellipse(x, y, 8, 4.5, side * 0.5, 0, Math.PI * 2);
      side = -side;
    }
    ctx.fill();
  }
  ctx.lineCap = 'butt';
}

export function drawPlatforms(ctx, world, mood, camY) {
  const visible = world.platforms.filter((p) => p.y > camY - 120 && p.y < camY + VIEW_H + 80);
  // All wood first, so a branch never hides the surface of another platform.
  for (const p of visible) {
    if (p.type !== 'branch' && p.type !== 'nest') continue;
    const y = sy(p.y, camY) + dipOf(p) + (p.type === 'nest' ? 26 : 0); // the nest rests on a branch
    drawBranchWood(ctx, 'rgba(35, 27, 84, 0.13)', p, y + 11);
    drawBranchWood(ctx, mood.wood, p, y);
  }
  for (const p of visible) {
    const y = sy(p.y, camY) + dipOf(p);
    if (p.type === 'branch') drawBranchTop(ctx, mood, p, y);
    else if (p.type === 'leaf') drawLeafPad(ctx, mood, p, y);
    else if (p.type === 'log') drawLog(ctx, mood, p, y);
    else if (p.type === 'nest') drawNest(ctx, p, y);
  }
}

/** A few slow fireflies at night. */
export function drawFireflies(ctx, mood, camY, t) {
  if (mood.night <= 0) return;
  ctx.fillStyle = '#FFE9A0';
  const span = VIEW_H + 40;
  for (let i = 0; i < 7; i++) {
    const x = hash(i + 300) * VIEW_W + Math.sin(t * 0.5 + i * 2) * 34;
    const drift = hash(i + 330) * span + camY * 0.8 + Math.sin(t * 0.7 + i) * 24;
    const y = VIEW_H + 20 - (((drift % span) + span) % span);
    ctx.globalAlpha = mood.night * (0.35 + 0.35 * Math.sin(t * 1.8 + i * 1.9));
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Rising water, with a foam edge. Anything under it stays faintly visible. */
export function drawWater(ctx, y, t) {
  if (y > VIEW_H + 20) return;
  for (const [dy, shift, color] of [[-7, 0, 'rgba(190, 243, 240, 0.9)'], [4, 1.5, 'rgba(38, 164, 190, 0.88)'], [40, 3, 'rgba(26, 116, 160, 0.6)']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 16) ctx.lineTo(x, Math.max(-10, y + dy + Math.sin(x / 46 + t * 2.2 + shift) * 6));
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.fill();
  }
}
