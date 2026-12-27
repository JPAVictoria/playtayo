// Everything here is decoration: physics never reads it.
import { PALETTE, VIEW_H, VIEW_W } from '../constants.js';
import { sfx } from '../audio.js';
import { text } from './hud.js';
import { sy } from './util.js';

export const HOT_STREAK = 5; // platforms in a row before a player runs hot

export function makeEffects() {
  return { bits: [], rings: [], floats: [], confetti: [], trails: [[], []], shake: [0, 0], dips: new Set() };
}

function burst(fx, pl, n, speed, lift, color = '#FFFFFF', size = 4) {
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const k = 0.4 + Math.random() * 0.6;
    fx.bits.push({ who: pl.index, x: pl.x + side * 8, y: pl.y + 4, vx: side * speed * k, vy: lift * Math.random(), r: size * (0.7 + Math.random() * 0.6), color, life: 1 });
  }
}

function sparkle(fx, who, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const v = 130 + Math.random() * 170;
    fx.bits.push({ who, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3 + Math.random() * 3, color, star: true, life: 1 });
  }
}

const ring = (fx, who, x, y, color, size = 60) => fx.rings.push({ who, x, y, color, size, life: 1 });
const float = (fx, who, x, y, str) => fx.floats.push({ who, x, y, str, life: 1 });

/** Turn this step's player events into sound and effects. */
export function react(fx, pl) {
  for (const e of pl.events) {
    if (e === 'jump') {
      sfx.jump();
      burst(fx, pl, 4, 60, 20);
    } else if (e === 'doublejump' || e === 'walljump') {
      sfx.airJump();
      ring(fx, pl.index, pl.x, pl.y, '#FFFFFF', 34);
    } else if (e === 'dash') {
      sfx.dash();
      ring(fx, pl.index, pl.x, pl.y + 20, '#FFFFFF', 44);
    } else if (e === 'slam') {
      sfx.slam();
    } else if (e === 'bounce') {
      sfx.bounce();
      ring(fx, pl.index, pl.x, pl.y, PALETTE.mango, 70);
      fx.shake[pl.index] = 6;
    } else if (e === 'land') {
      const power = Math.min(1, pl.landSpeed / 900);
      const hard = pl.landSpeed > 950;
      sfx.thud(hard);
      burst(fx, pl, hard ? 14 : 6, 70 + power * 130, 45);
      if (hard) fx.shake[pl.index] = 7;
      if (pl.ground && pl.ground.type !== 'ground') {
        pl.ground.dip = { life: 1, power };
        fx.dips.add(pl.ground);
      }
    } else if (e === 'climb') {
      sfx.climb(pl.streak);
      if (pl.streak % HOT_STREAK === 0) {
        sfx.streak();
        ring(fx, pl.index, pl.x, pl.y + 20, PALETTE.mango, 90);
        sparkle(fx, pl.index, pl.x, pl.y + 20, 12, PALETTE.mango);
        float(fx, pl.index, pl.x, pl.y + 122, `${pl.streak} in a row!`);
      }
    } else if (e === 'grab-lantern' || e === 'grab-crown' || e === 'steal-crown') {
      if (e === 'steal-crown') sfx.steal();
      else sfx.grab();
      for (const who of [0, 1]) {
        ring(fx, who, pl.x, pl.y + 24, pl.color, 120);
        sparkle(fx, who, pl.x, pl.y + 24, 16, PALETTE.mango);
      }
      float(fx, pl.index, pl.x, pl.y + 122, e === 'grab-lantern' ? 'Got it!' : e === 'grab-crown' ? 'Crowned!' : 'Stolen!');
      if (e === 'steal-crown') fx.shake = [8, 8];
    }
  }
}

export function celebrate(fx, pl) {
  sfx.win();
  fx.shake = [10, 10];
  ring(fx, pl.index, pl.x, pl.y + 24, PALETTE.mango, 260);
  const colors = [PALETTE.mango, PALETTE.pink, PALETTE.leaf, '#FFFFFF', pl.color];
  for (let i = 0; i < 90; i++) {
    fx.confetti.push({
      x: Math.random() * VIEW_W,
      y: -Math.random() * VIEW_H * 0.9,
      v: 130 + Math.random() * 170,
      w: 6 + Math.random() * 7,
      spin: Math.random() * 6,
      color: colors[i % colors.length],
    });
  }
}

const fade = (list, dt, rate) => {
  for (const p of list) p.life -= dt * rate;
  return list.filter((p) => p.life > 0);
};

export function updateEffects(fx, players, dt) {
  for (const p of fx.bits) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.max(0, 1 - dt * 4);
    if (p.star) p.vy -= 420 * dt;
  }
  fx.bits = fade(fx.bits, dt, 2.2);
  fx.rings = fade(fx.rings, dt, 2.6);
  fx.floats = fade(fx.floats, dt, 1.1);
  for (const p of fx.dips) {
    p.dip.life -= dt * 2.6;
    if (p.dip.life <= 0) {
      p.dip = null;
      fx.dips.delete(p);
    }
  }
  for (const c of fx.confetti) {
    c.y += c.v * dt;
    c.spin += dt * 5;
  }
  fx.confetti = fx.confetti.filter((c) => c.y < VIEW_H + 20);
  players.forEach((pl, i) => {
    fx.shake[i] = Math.max(0, fx.shake[i] - dt * 30);
    const trail = fx.trails[i];
    trail.push({ x: pl.x, y: pl.y + 22, life: 1 });
    fx.trails[i] = fade(trail, dt, 4);
  });
}

/** Pixels a platform is currently pressed down by a landing. Springs back past level. */
export function dipOf(p) {
  if (!p?.dip) return 0;
  const { life, power } = p.dip;
  return Math.sin((1 - life) * Math.PI * 2.5) * life * life * (5 + power * 9);
}

export function drawTrail(ctx, fx, pl, camY) {
  const pts = fx.trails[pl.index];
  const hot = pl.streak >= HOT_STREAK;
  if (pl.onGround && !hot) return;
  ctx.lineCap = 'round';
  ctx.strokeStyle = hot ? PALETTE.mango : '#FFFFFF';
  for (let i = 1; i < pts.length; i++) {
    const k = pts[i].life;
    ctx.globalAlpha = k * k * (hot ? 0.65 : 0.28);
    ctx.lineWidth = 3 + k * (hot ? 22 : 13);
    ctx.beginPath();
    ctx.moveTo(pts[i - 1].x, sy(pts[i - 1].y, camY));
    ctx.lineTo(pts[i].x, sy(pts[i].y, camY));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

export function drawEffects(ctx, fx, who, camY) {
  for (const r of fx.rings) {
    if (r.who !== who) continue;
    ctx.globalAlpha = r.life;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 2 + r.life * 7;
    ctx.beginPath();
    ctx.arc(r.x, sy(r.y, camY), r.size * (1 - r.life * r.life) + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of fx.bits) {
    if (p.who !== who) continue;
    ctx.globalAlpha = Math.min(1, p.life * 1.4);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, sy(p.y, camY), p.r * (0.4 + p.life * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of fx.floats) {
    if (f.who !== who) continue;
    ctx.globalAlpha = Math.min(1, f.life * 2.5);
    const pop = 1 + Math.max(0, f.life - 0.85) * 3;
    const x = Math.min(VIEW_W - 90, Math.max(90, f.x));
    const y = sy(f.y, camY) - (1 - f.life) * 40;
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = PALETTE.ink;
    text(ctx, f.str, x, y, 26 * pop, '#FFFFFF', 'center', 800, true);
  }
  ctx.globalAlpha = 1;
}

export function drawConfetti(ctx, fx) {
  for (const c of fx.confetti) {
    ctx.save();
    ctx.translate(c.x + Math.sin(c.spin * 0.6) * 18, c.y);
    ctx.rotate(c.spin * 0.5);
    ctx.scale(1, Math.cos(c.spin));
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.w / 3, c.w, c.w * 0.66);
    ctx.restore();
  }
}

