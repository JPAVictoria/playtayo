import { PALETTE } from '../constants.js';
import { mix } from './util.js';

// Animals are drawn larger than their hitbox so they read well in a half-width view.
const SCALE = 1.4;
const HEAD_Y = -25;

function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

function shape(ctx, fill, line) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
}

// A limb: a thick rounded stroke with an outline.
function limb(ctx, x1, y1, x2, y2, w, fill, line) {
  ctx.lineCap = 'round';
  for (const [c, lw] of [[line, w + 3], [fill, w]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function tail(ctx, width, fill, line, trace) {
  ctx.lineCap = 'round';
  ctx.beginPath();
  trace();
  ctx.strokeStyle = line;
  ctx.lineWidth = width + 3;
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function eye(ctx, x, y, r, blink, wide) {
  if (blink) {
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y - 1, r * 0.8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.lineCap = 'butt';
    return;
  }
  ctx.fillStyle = PALETTE.ink;
  ellipse(ctx, x, y, r * 0.85, r * (wide ? 1.25 : 1.1));
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ellipse(ctx, x + r * 0.28, y - r * 0.4, r * 0.34, r * 0.38);
  ctx.fill();
}

// Overlapping cut-paper scales inside an ellipse, for the Pangolin.
function scales(ctx, cx, cy, rx, ry, fill, line) {
  ctx.save();
  ellipse(ctx, cx, cy, rx, ry);
  ctx.clip();
  ctx.fillStyle = fill;
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  for (let row = 3; row >= -3; row--) {
    for (let col = -4; col <= 4; col++) {
      ctx.beginPath();
      ctx.arc(cx + (col + (row % 2 ? 0.5 : 0)) * 7.5, cy + row * 5.2, 4.6, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHat(ctx, hat, y, color, t) {
  const line = PALETTE.ink;
  if (hat === 'beanie') {
    ctx.beginPath();
    ctx.arc(0, y + 3, 12, Math.PI, 0);
    ctx.closePath();
    shape(ctx, PALETTE.pink, line);
    ellipse(ctx, 0, y - 10, 4, 4);
    shape(ctx, '#FFFFFF', line);
  } else if (hat === 'tophat') {
    ctx.beginPath();
    ctx.roundRect(-9, y - 17, 18, 19, 2);
    shape(ctx, '#4A3F86', line);
    ctx.fillStyle = PALETTE.pink;
    ctx.fillRect(-9, y - 4, 18, 4);
    ctx.beginPath();
    ctx.roundRect(-14, y + 1, 28, 4, 2);
    shape(ctx, '#4A3F86', line);
  } else if (hat === 'crown') {
    ctx.beginPath();
    for (const [x, dy] of [[-11, 4], [-12, -9], [-5, -3], [0, -12], [5, -3], [12, -9], [11, 4]]) ctx.lineTo(x, y + dy);
    ctx.closePath();
    shape(ctx, PALETTE.mango, line);
  } else if (hat === 'propeller') {
    ctx.beginPath();
    ctx.arc(0, y + 3, 11, Math.PI, 0);
    ctx.closePath();
    shape(ctx, mix(color, '#FFFFFF', 0.55), line);
    ctx.fillStyle = line;
    ctx.fillRect(-1, y - 14, 2, 6);
    ellipse(ctx, 0, y - 14, 13 * Math.abs(Math.cos(t * 9)) + 2, 3);
    shape(ctx, PALETTE.mango, line);
  } else if (hat === 'flower') {
    ctx.fillStyle = PALETTE.pink;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ellipse(ctx, 7 + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.mango;
    ellipse(ctx, 7, y, 3, 3);
    ctx.fill();
  }
}

/** The prize in Crown Chase. (x, y) is its base. */
export function drawCrown(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawHat(ctx, 'crown', -4, '#FFFFFF', 0);
  ctx.fillStyle = PALETTE.pink;
  ellipse(ctx, 0, -5, 2.4, 2.4);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw an animal standing with its feet at (x, y) in screen pixels.
 * `look` is a player (or any object with the same fields); `t` is time in seconds.
 */
export function drawAnimal(ctx, x, y, look, t) {
  const { animal, color, hat, vx, vy, onGround } = look;
  const line = mix(color, PALETTE.ink, 0.72);
  const pale = mix(color, '#FFFFFF', 0.62);
  const shade = mix(color, PALETTE.ink, 0.2);

  const running = onGround && Math.abs(vx) > 25;
  const rising = !onGround && vy > 0;
  const falling = !onGround && vy < -120;
  const stride = running ? Math.sin(t * 20) : 0;
  const breathe = onGround && !running ? Math.sin(t * 2.6 + look.index) * 0.018 : 0;
  // Squash on landing, stretch while moving fast vertically.
  const s = onGround ? look.squash + breathe : -Math.min(0.12, Math.abs(vy) / 7500);
  const blink = !falling && (t + look.index * 1.7) % 3.8 < 0.12;

  ctx.save();
  ctx.translate(x, y - Math.abs(stride) * 2.5);
  ctx.scale(SCALE * (1 + s) * (look.facing < 0 ? -1 : 1), SCALE * (1 - s)); // everything below faces right
  ctx.rotate(running ? 0.07 : 0);

  if (look.slamming) {
    // Curled into a spinning ball.
    ctx.translate(0, -16);
    ctx.rotate(t * 22);
    ellipse(ctx, 0, 0, 16.5, 16.5);
    shape(ctx, color, line);
    scales(ctx, 0, 0, 15.5, 15.5, shade, line);
    ctx.restore();
    return;
  }

  // Tails, behind everything.
  if (animal === 'cat') {
    const sw = Math.sin(t * 2.6) * 4;
    tail(ctx, 5, color, line, () => {
      ctx.moveTo(-9, -7);
      ctx.bezierCurveTo(-24, -4, -26, -18, -20 + sw, -30);
    });
  } else if (animal === 'monkey') {
    const sw = Math.sin(t * 2.2) * 2;
    tail(ctx, 3.5, shade, line, () => {
      ctx.moveTo(-8, -6);
      ctx.bezierCurveTo(-30, 0, -30 + sw, -28, -19 + sw, -24);
      ctx.quadraticCurveTo(-14 + sw, -20, -20 + sw, -17);
    });
  } else if (animal === 'bunny') {
    ellipse(ctx, -12, -8, 5.5, 5.5);
    shape(ctx, '#FFFFFF', line);
  } else if (animal === 'maya') {
    for (const a of [0.55, 0.2]) {
      ellipse(ctx, -16, -9 - a * 6, 9, 3.6, a);
      shape(ctx, shade, line);
    }
  } else if (animal === 'tarsier') {
    const sw = Math.sin(t * 2.4) * 3;
    tail(ctx, 2.4, shade, line, () => {
      ctx.moveTo(-8, -6);
      ctx.bezierCurveTo(-26, 2, -30 + sw, -14, -25 + sw, -32);
    });
    ellipse(ctx, -25 + sw, -34, 3.6, 5.5);
    shape(ctx, shade, line);
  } else if (animal === 'carabao') {
    const sw = Math.sin(t * 3) * 3;
    tail(ctx, 2.4, color, line, () => {
      ctx.moveTo(-10, -12);
      ctx.quadraticCurveTo(-20, -12, -20 + sw, -2);
    });
    ellipse(ctx, -20 + sw, -1, 3, 4);
    shape(ctx, line, line);
  } else if (animal === 'pangolin') {
    ctx.beginPath();
    ctx.moveTo(-4, -16);
    ctx.quadraticCurveTo(-24, -14, -31, -2);
    ctx.quadraticCurveTo(-18, 1, -4, -2);
    ctx.closePath();
    shape(ctx, shade, line);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const x of [-12, -18, -24]) {
      ctx.moveTo(x, -13 - (x + 12) * 0.45);
      ctx.quadraticCurveTo(x - 4, -6, x, -1);
    }
    ctx.stroke();
  }

  // Legs: swing while running, trail while rising, spread while falling.
  const big = animal === 'frog' || animal === 'bunny' ? 1.5 : 0;
  for (const side of [-1, 1]) {
    const fx = side * (falling ? 9 : 6) + stride * side * 6;
    const fy = running ? -3 - Math.max(0, stride * side) * 4 : rising ? 1 : -3;
    ellipse(ctx, fx + 1, fy, 6 + big, 3.8, rising ? side * 0.5 : 0);
    shape(ctx, shade, line);
  }

  // Body.
  ellipse(ctx, 0, -11, 11.5, 9.5);
  shape(ctx, color, line);
  ellipse(ctx, 2, -9.5, 7, 6.5);
  ctx.fillStyle = pale;
  ctx.fill();

  // Arms: up when airborne, reaching in turn when climbing a vine.
  const reach = Math.sin(t * 14) * 5;
  for (const side of [-1, 1]) {
    let hand = [side * 13 - stride * side * 3, -6];
    if (look.climbing) hand = [side * 5, -42 + reach * side];
    else if (falling) hand = [side * 19, -23];
    else if (rising) hand = [side * 17, -17];
    if (animal === 'maya') {
      // Wings: folded on the ground, beating in the air, held flat while gliding.
      const beat = look.gliding ? -0.35 + Math.sin(t * 5) * 0.06 : onGround ? 1.1 : Math.sin(t * 24) * 0.5 - 0.3;
      ctx.save();
      ctx.translate(side * 9, -15);
      ctx.scale(side, 1);
      ctx.rotate(beat);
      ellipse(ctx, onGround ? 6 : 11, 0, onGround ? 8 : 14, 5.5);
      shape(ctx, shade, line);
      ctx.restore();
      continue;
    }
    limb(ctx, side * 9, -13, hand[0], hand[1], 4, color, line);
  }

  // Ears, behind the head.
  let hatY = HEAD_Y - 13;
  if (animal === 'cat') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 15, HEAD_Y - 3);
      ctx.quadraticCurveTo(side * 16, HEAD_Y - 14, side * 13, HEAD_Y - 19);
      ctx.quadraticCurveTo(side * 6, HEAD_Y - 16, side * 3, HEAD_Y - 11);
      ctx.closePath();
      shape(ctx, color, line);
      ctx.beginPath();
      ctx.moveTo(side * 12.5, HEAD_Y - 8);
      ctx.lineTo(side * 12, HEAD_Y - 15);
      ctx.lineTo(side * 7, HEAD_Y - 11);
      ctx.fillStyle = pale;
      ctx.fill();
    }
  } else if (animal === 'bunny') {
    // Ears lag behind: swept back going up, lifted going down.
    const lag = onGround ? stride * 0.06 : Math.max(-0.45, Math.min(0.3, -vy / 1800));
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 6, HEAD_Y - 9);
      ctx.rotate(side * (0.14 + (falling ? 0.35 : 0)) + lag * 0.7);
      ellipse(ctx, 0, -11, 4.8, 13);
      shape(ctx, color, line);
      ellipse(ctx, 0, -10, 2.2, 8.5);
      ctx.fillStyle = pale;
      ctx.fill();
      ctx.restore();
    }
  } else if (animal === 'monkey') {
    for (const side of [-1, 1]) {
      ellipse(ctx, side * 16.5, HEAD_Y, 5.5, 6);
      shape(ctx, color, line);
      ellipse(ctx, side * 16.5, HEAD_Y, 2.8, 3.2);
      ctx.fillStyle = pale;
      ctx.fill();
    }
  } else if (animal === 'maya') {
    // A little crest.
    for (const [dx, a] of [[-5, -0.5], [0, -0.1], [5, 0.35]]) {
      ellipse(ctx, dx - 1, HEAD_Y - 13, 2.8, 6.5, a);
      shape(ctx, shade, line);
    }
  } else if (animal === 'tarsier') {
    for (const side of [-1, 1]) {
      ellipse(ctx, side * 14.5, HEAD_Y - 9, 6, 8, side * 0.7);
      shape(ctx, color, line);
      ellipse(ctx, side * 14.5, HEAD_Y - 9, 3, 5, side * 0.7);
      ctx.fillStyle = pale;
      ctx.fill();
    }
  } else if (animal === 'carabao') {
    for (const side of [-1, 1]) {
      ellipse(ctx, side * 18, HEAD_Y + 1, 6, 3.4, side * 0.35);
      shape(ctx, color, line);
      // Wide horns sweeping out and up.
      ctx.beginPath();
      ctx.moveTo(side * 8, HEAD_Y - 11);
      ctx.quadraticCurveTo(side * 24, HEAD_Y - 9, side * 25, HEAD_Y - 25);
      ctx.quadraticCurveTo(side * 19, HEAD_Y - 15, side * 11, HEAD_Y - 4);
      ctx.closePath();
      shape(ctx, '#FFF0D0', line);
    }
  } else if (animal === 'pangolin') {
    for (const side of [-1, 1]) {
      ellipse(ctx, side * 15, HEAD_Y - 3, 3.6, 4.6);
      shape(ctx, pale, line);
    }
  } else {
    // Frog eye domes.
    for (const side of [-1, 1]) {
      ellipse(ctx, side * 9, HEAD_Y - 10, 7.5, 7.5);
      shape(ctx, color, line);
    }
    hatY = HEAD_Y - 19; // on top of the eyes, not over them
  }

  // Head.
  ellipse(ctx, 0, HEAD_Y, animal === 'frog' ? 18 : 16.5, animal === 'frog' ? 11.5 : 13);
  shape(ctx, color, line);

  // Face, shifted toward the facing side.
  const isFrog = animal === 'frog';
  const eyeY = isFrog ? HEAD_Y - 10 : HEAD_Y - 1;
  if (animal === 'monkey') {
    ctx.fillStyle = pale;
    ctx.beginPath();
    for (const [ex, ey, rx, ry] of [[-2, -2, 7, 7], [9, -2, 6.5, 7], [3.5, 4, 10.5, 7]]) {
      ctx.moveTo(ex + rx, HEAD_Y + ey);
      ctx.ellipse(ex, HEAD_Y + ey, rx, ry, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  } else if (isFrog) {
    // Clear the outline where the domes meet the head, then add eye whites.
    ctx.fillStyle = color;
    for (const side of [-1, 1]) {
      ellipse(ctx, side * 9, HEAD_Y - 6, 6.2, 5);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    for (const side of [-1, 1]) {
      ellipse(ctx, side * 9 + 0.8, eyeY, 5.4, 5.4);
      ctx.fill();
    }
  } else if (animal === 'pangolin') {
    // Scaly cap over a pale face with a pointed snout.
    scales(ctx, 0, HEAD_Y, 15.5, 12, shade, line);
    ctx.fillStyle = pale;
    ellipse(ctx, 3.5, HEAD_Y + 3.5, 12, 8.5);
    ctx.fill();
  } else if (animal === 'carabao') {
    ctx.fillStyle = pale;
    ellipse(ctx, 4, HEAD_Y + 6, 11, 6);
    ctx.fill();
  } else {
    ctx.fillStyle = pale;
    ellipse(ctx, 4, HEAD_Y + 5.5, animal === 'maya' ? 10 : 7.5, 5);
    ctx.fill();
  }

  const huge = animal === 'tarsier';
  const [e1, e2] = isFrog ? [-7, 11] : huge ? [-5, 10.5] : [-3, 10];
  const er = isFrog ? 3.6 : huge ? 5.6 : 4;
  if (huge) {
    // Tarsier: enormous amber eyes.
    for (const ex of [e1, e2]) {
      ellipse(ctx, ex, eyeY, 7.2, 7.6);
      shape(ctx, '#FFD98A', line);
    }
  }
  eye(ctx, e1, eyeY, er, blink, falling);
  eye(ctx, e2, eyeY, er, blink, falling);

  // Cheeks, nose, mouth.
  ctx.fillStyle = 'rgba(240, 67, 122, 0.38)';
  for (const cx of isFrog ? [-10, 14] : [-8, 13.5]) {
    ellipse(ctx, cx, HEAD_Y + (isFrog ? 2 : 5), 2.8, 1.9);
    ctx.fill();
  }
  if (animal === 'maya') {
    ctx.beginPath();
    ctx.moveTo(0, HEAD_Y + 2);
    ctx.quadraticCurveTo(5, HEAD_Y, 9, HEAD_Y + 2);
    ctx.lineTo(5, HEAD_Y + (falling ? 11 : 9));
    ctx.closePath();
    shape(ctx, PALETTE.mango, line);
    drawHat(ctx, hat, hatY, color, t);
    ctx.restore();
    return; // the beak replaces nose and mouth
  }
  if (animal === 'carabao') {
    ctx.fillStyle = line;
    for (const nx of [0.5, 7.5]) {
      ellipse(ctx, nx, HEAD_Y + 4, 1.4, 1.8);
      ctx.fill();
    }
  } else if (!isFrog) {
    ctx.fillStyle = animal === 'monkey' ? line : PALETTE.pink;
    ellipse(ctx, 4, HEAD_Y + 3, 2, 1.5);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  if (falling) {
    ctx.fillStyle = PALETTE.ink;
    ellipse(ctx, 4, HEAD_Y + 7, 2.2, 2.8);
    ctx.fill();
  } else {
    ctx.beginPath();
    if (isFrog) ctx.arc(2.5, HEAD_Y - 2, 7, 0.2 * Math.PI, 0.8 * Math.PI);
    else ctx.arc(4, HEAD_Y + 4.5, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';

  drawHat(ctx, hat, hatY, color, t);
  ctx.restore();
}

// The rival is drawn to a small layer first, so fading it doesn't show overlapping parts.
let layer = null;
const LW = 160;
const LH = 180;

export function drawGhost(ctx, x, y, look, t, alpha) {
  const scale = ctx.getTransform().a;
  layer ??= document.createElement('canvas');
  const w = Math.ceil(LW * scale);
  const h = Math.ceil(LH * scale);
  if (layer.width !== w || layer.height !== h) {
    layer.width = w;
    layer.height = h;
  }
  const g = layer.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.setTransform(scale, 0, 0, scale, 0, 0);
  drawAnimal(g, LW / 2, LH - 30, look, t);
  ctx.globalAlpha = alpha;
  ctx.drawImage(layer, x - LW / 2, y - (LH - 30), w / scale, h / scale);
  ctx.globalAlpha = 1;
}
