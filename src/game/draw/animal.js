import { PALETTE } from '../constants.js';
import { mix } from './util.js';

const INK = PALETTE.ink;

function eye(ctx, x, y, r, look, blink) {
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  if (blink) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.moveTo(x - r, y);
    ctx.lineTo(x + r, y);
    ctx.stroke();
    return;
  }
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + look * r * 0.35, y + 0.5, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

function outlineFill(ctx, fill) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawHat(ctx, hat, topY, color) {
  if (hat === 'none') return;
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  if (hat === 'beanie') {
    ctx.beginPath();
    ctx.arc(0, topY + 4, 12, Math.PI, 0);
    ctx.closePath();
    outlineFill(ctx, '#E5484D');
    ctx.beginPath();
    ctx.arc(0, topY - 9, 4, 0, Math.PI * 2);
    outlineFill(ctx, PALETTE.cream);
  } else if (hat === 'tophat') {
    ctx.beginPath();
    ctx.rect(-14, topY + 1, 28, 4);
    outlineFill(ctx, INK);
    ctx.beginPath();
    ctx.rect(-9, topY - 16, 18, 18);
    outlineFill(ctx, '#3A2F45');
    ctx.fillStyle = '#E5484D';
    ctx.fillRect(-9, topY - 4, 18, 4);
  } else if (hat === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-11, topY + 3);
    ctx.lineTo(-11, topY - 9);
    ctx.lineTo(-5, topY - 3);
    ctx.lineTo(0, topY - 12);
    ctx.lineTo(5, topY - 3);
    ctx.lineTo(11, topY - 9);
    ctx.lineTo(11, topY + 3);
    ctx.closePath();
    outlineFill(ctx, '#FFD23F');
  } else if (hat === 'propeller') {
    ctx.beginPath();
    ctx.arc(0, topY + 3, 11, Math.PI, 0);
    ctx.closePath();
    outlineFill(ctx, mix(color, '#5B8CFF', 0.7));
    ctx.beginPath();
    ctx.moveTo(0, topY - 8);
    ctx.lineTo(0, topY - 13);
    ctx.stroke();
    const spin = Math.sin(performance.now() / 60);
    ctx.beginPath();
    ctx.ellipse(0, topY - 14, 13 * Math.abs(spin) + 2, 3, 0, 0, Math.PI * 2);
    outlineFill(ctx, '#FFD23F');
  } else if (hat === 'flower') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(6 + Math.cos(a) * 5, topY - 1 + Math.sin(a) * 5, 4, 0, Math.PI * 2);
      outlineFill(ctx, '#FF7EB6');
    }
    ctx.beginPath();
    ctx.arc(6, topY - 1, 3, 0, Math.PI * 2);
    outlineFill(ctx, '#FFD23F');
  }
}

/**
 * Draw an animal standing with its feet at (x, y) in screen pixels.
 * `look` is a player (or any object with the same fields); `t` is time in seconds.
 */
export function drawAnimal(ctx, x, y, look, t) {
  const { animal, color, hat, facing: f } = look;
  // Squash on landing, stretch while moving fast vertically.
  let s = look.squash;
  if (!look.onGround) s = -Math.min(0.12, Math.abs(look.vy) / 8000);
  const sx = 1 + s;
  const syc = 1 - s;
  const belly = mix(color, '#FFFFFF', 0.5);
  const dark = mix(color, INK, 0.25);
  const blink = (t + look.index * 1.7) % 3.6 < 0.12;
  const bob = look.onGround && Math.abs(look.vx) > 20 ? Math.abs(Math.sin(t * 16)) * 2 : 0;

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(sx, syc);

  // Feet.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(-8, -2, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(8, -2, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  let topY = -34; // where a hat sits
  if (animal === 'frog') {
    ctx.beginPath();
    ctx.ellipse(0, -15, 20, 14, 0, 0, Math.PI * 2);
    outlineFill(ctx, color);
    ctx.beginPath();
    ctx.ellipse(0, -10, 13, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = belly;
    ctx.fill();
    // Eye bumps.
    for (const ex of [-9, 9]) {
      ctx.beginPath();
      ctx.arc(ex, -28, 8, 0, Math.PI * 2);
      outlineFill(ctx, color);
      eye(ctx, ex, -28, 5, f, blink);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(f * 2, -17, 8, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    // Throat puff while idle.
    if (look.onGround && Math.abs(look.vx) < 10) {
      const puff = Math.max(0, Math.sin(t * 2.4)) * 3;
      ctx.beginPath();
      ctx.ellipse(f * 2, -6, 6 + puff, 3 + puff * 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = mix(belly, '#FFFFFF', 0.4);
      ctx.fill();
    }
    topY = -36;
  } else {
    // Tail first, so it sits behind the body.
    ctx.lineCap = 'round';
    if (animal === 'cat') {
      const swish = Math.sin(t * 3) * 5;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-f * 13, -10);
      ctx.quadraticCurveTo(-f * 30, -12, -f * (26 + swish * 0.3), -32 + swish);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.5;
      ctx.stroke();
    } else if (animal === 'monkey') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(-f * 12, -8);
      ctx.bezierCurveTo(-f * 34, -6, -f * 30, -34, -f * 20, -28);
      ctx.stroke();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else if (animal === 'bunny') {
      ctx.beginPath();
      ctx.arc(-f * 15, -10, 6, 0, Math.PI * 2);
      outlineFill(ctx, belly);
    }
    ctx.lineCap = 'butt';

    // Ears.
    if (animal === 'cat') {
      for (const ex of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(ex * 14, -24);
        ctx.lineTo(ex * 11, -38);
        ctx.lineTo(ex * 3, -31);
        ctx.closePath();
        outlineFill(ctx, color);
      }
    } else if (animal === 'bunny') {
      const flop = look.onGround ? 0 : Math.max(-0.35, Math.min(0.35, look.vy / 2500));
      for (const ex of [-1, 1]) {
        ctx.save();
        ctx.translate(ex * 6, -30);
        ctx.rotate(ex * 0.15 - flop * ex);
        ctx.beginPath();
        ctx.ellipse(0, -11, 5, 13, 0, 0, Math.PI * 2);
        outlineFill(ctx, color);
        ctx.beginPath();
        ctx.ellipse(0, -11, 2.2, 9, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FFB3C7';
        ctx.fill();
        ctx.restore();
      }
      topY = -52;
    } else if (animal === 'monkey') {
      for (const ex of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(ex * 17, -22, 6, 0, Math.PI * 2);
        outlineFill(ctx, color);
        ctx.beginPath();
        ctx.arc(ex * 17, -22, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#F2D2A9';
        ctx.fill();
      }
    }

    // Body.
    ctx.beginPath();
    ctx.ellipse(0, -17, 16, 16, 0, 0, Math.PI * 2);
    outlineFill(ctx, color);

    if (animal === 'monkey') {
      ctx.beginPath();
      ctx.ellipse(f * 3, -17, 11, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#F2D2A9';
      ctx.fill();
      // Long arms reach up while climbing.
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (look.climbing) {
        const reach = Math.sin(t * 14) * 5;
        ctx.moveTo(-12, -18);
        ctx.lineTo(-6, -40 + reach);
        ctx.moveTo(12, -18);
        ctx.lineTo(6, -40 - reach);
      } else {
        ctx.moveTo(-14, -14);
        ctx.lineTo(-18, -2);
        ctx.moveTo(14, -14);
        ctx.lineTo(18, -2);
      }
      ctx.stroke();
      ctx.lineCap = 'butt';
    } else {
      ctx.beginPath();
      ctx.ellipse(f * 2, -11, 9, 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = belly;
      ctx.fill();
    }

    eye(ctx, -6 + f * 3, -21, 4.5, f, blink);
    eye(ctx, 6 + f * 3, -21, 4.5, f, blink);
    // Nose.
    ctx.fillStyle = animal === 'monkey' ? INK : '#E5577A';
    ctx.beginPath();
    ctx.arc(f * 4, -14, 2, 0, Math.PI * 2);
    ctx.fill();
    if (animal === 'cat') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const wy of [-14, -11]) {
        ctx.moveTo(f * 8, wy);
        ctx.lineTo(f * 20, wy - 1);
        ctx.moveTo(-f * 1, wy);
        ctx.lineTo(-f * 12, wy - 1);
      }
      ctx.stroke();
    }
  }

  drawHat(ctx, hat, topY, color);
  ctx.restore();
}
