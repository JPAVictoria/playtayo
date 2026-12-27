import { BOOST, C, CARS, FONT, H, LAPS, PAINTS, W } from '../constants.js';
import { gearOf } from '../car.js';
import { TRACK } from '../track.js';

// Everything flat: menus and race read-outs, painted like enamel road signs.
export const clockText = (t) => {
  const c = Math.floor(t * 100 + 1e-6);
  return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`;
};

function text(ctx, str, x, y, size, color, { align = 'left', weight = 800, spacing = 0, shadow = false } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (shadow) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size * 0.12);
    ctx.strokeStyle = 'rgba(8, 16, 28, 0.72)';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.letterSpacing = '0px';
}

function sign(ctx, x, y, w, h, bg = C.blue, edge = C.white) {
  ctx.fillStyle = edge;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 6.5);
  ctx.fill();
}

// Keys and what they do. align: 'left' or 'center' about x.
function keys(ctx, items, x, y, align = 'center') {
  const parts = items.map(([k, word]) => {
    ctx.font = `800 15px ${FONT}`;
    const kw = Math.max(26, ctx.measureText(k).width + 14);
    ctx.font = `700 17px ${FONT}`;
    return { k, word, kw, w: kw + 8 + ctx.measureText(word).width };
  });
  let at = align === 'center' ? x - (parts.reduce((a, p) => a + p.w, 0) + (parts.length - 1) * 22) / 2 : x;
  for (const p of parts) {
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.roundRect(at, y - 18, p.kw, 25, 5);
    ctx.fill();
    text(ctx, p.k, at + p.kw / 2, y, 15, C.black, { align: 'center' });
    text(ctx, p.word, at + p.kw + 8, y + 0.5, 17, C.white, { weight: 700, shadow: true });
    at += p.w + 22;
  }
}

function shade(ctx, x, y, w, h, from, to, sideways = false) {
  const g = sideways ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(5, 14, 28, ${from})`);
  g.addColorStop(1, `rgba(5, 14, 28, ${to})`);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

export function drawLoading(ctx, k) {
  ctx.fillStyle = C.deep;
  ctx.fillRect(0, 0, W, H);
  // A road being painted.
  ctx.fillStyle = 'rgba(247, 245, 236, 0.18)';
  for (let i = 0; i < 10; i++) ctx.fillRect(340 + i * 61, 350, 40, 9);
  ctx.save();
  ctx.beginPath();
  ctx.rect(340, 340, 600 * k, 30);
  ctx.clip();
  ctx.fillStyle = C.yellow;
  for (let i = 0; i < 10; i++) ctx.fillRect(340 + i * 61, 350, 40, 9);
  ctx.restore();
  text(ctx, 'Loading the coast', W / 2, 410, 24, C.white, { align: 'center', weight: 700 });
}

// ---- Menus ----

const MODES = [
  { name: 'Time', about: 'One player. Three laps against the clock and your own ghost.' },
  { name: 'Versus', about: 'Two players, split screen. First home after three laps.' },
];

function drawTitle(ctx, game) {
  shade(ctx, 0, 0, 760, H, 0.86, 0, true);
  ctx.save();
  ctx.translate(72, 208);
  ctx.transform(1, 0, -0.14, 1, 0, 0);
  text(ctx, 'PABILISAN', 0, 0, 124, C.white, { weight: 900, spacing: -4 });
  ctx.fillStyle = C.yellow;
  for (let i = 0; i < 9; i++) ctx.fillRect(4 + i * 74, 22, 50, 9);
  ctx.restore();
  text(ctx, 'Sunset racing around a closed coast road.', 72, 282, 23, C.white, { weight: 600 });

  MODES.forEach((m, i) => {
    const on = game.menu === i;
    const y = 330 + i * 116;
    sign(ctx, 72, y, 470, 100, on ? C.yellow : C.blue, on ? C.black : C.white);
    const ink = on ? C.black : C.white;
    text(ctx, m.name, 96, y + 45, 36, ink);
    text(ctx, m.about, 96, y + 75, 15.5, ink, { weight: 600 });
    if (i === 0 && game.save.best) text(ctx, `Best ${clockText(game.save.best.time)}`, 520, y + 44, 21, ink, { align: 'right' });
  });
  keys(ctx, [['↑ ↓', 'choose'], ['Enter', 'go'], ['N', game.muted ? 'sound on' : 'mute'], ['Esc', 'all games']], 72, 610, 'left');
}

function drawPick(ctx, game, i, x, w) {
  const pick = game.save.picks[i];
  const spec = CARS[pick.kind];
  const two = game.cars.length > 1;
  const cx = x + w / 2;
  shade(ctx, x, 0, w, 150, 0.7, 0);
  shade(ctx, x, 440, w, 280, 0, 0.9);
  text(ctx, two ? `Player ${i + 1}` : 'Choose your car', cx, 56, 30, C.white, { align: 'center', shadow: true });
  const bw = Math.min(560, w - 60);
  const bx = cx - bw / 2;
  text(ctx, '◀', bx - 4, 548, 26, C.yellow);
  text(ctx, '▶', bx + bw + 4, 548, 26, C.yellow, { align: 'right' });
  text(ctx, spec.name, cx, 516, 62, C.white, { align: 'center', weight: 900, shadow: true });
  text(ctx, spec.about, cx, 546, 19, C.white, { align: 'center', weight: 600, shadow: true });
  Object.entries(spec.stats).forEach(([name, v], k) => {
    const sx = cx + (k - 1) * 180 - 74;
    text(ctx, name, sx, 582, 17, C.white, { weight: 700 });
    for (let n = 0; n < 5; n++) {
      ctx.fillStyle = n < v ? C.yellow : 'rgba(247, 245, 236, 0.25)';
      ctx.fillRect(sx + 56 + n * 18, 569, 13, 13);
    }
  });
  PAINTS.forEach((p, k) => {
    const [px, on] = [cx + (k - 2.5) * 40, k === pick.paint];
    ctx.beginPath();
    ctx.arc(px, 616, on ? 15 : 11, 0, 7);
    ctx.fillStyle = p.body;
    ctx.fill();
    ctx.lineWidth = on ? 4 : 2;
    ctx.strokeStyle = on ? C.white : 'rgba(247, 245, 236, 0.5)';
    ctx.stroke();
  });
  const k = i ? ['← →', '↑ ↓', '/'] : ['A D', 'W S', 'Space'];
  if (game.ready[i]) {
    sign(ctx, cx - 78, 647, 156, 46, C.yellow, C.black);
    text(ctx, 'Ready', cx, 679, 27, C.black, { align: 'center' });
  } else keys(ctx, [[k[0], 'car'], [k[1], 'paint'], [k[2], two ? 'ready' : 'race'], ...(two ? [] : [['Esc', 'back']])], cx, 678);
}

// ---- Race ----

const { pts } = TRACK.main;
const MAP = (() => {
  const xs = pts.map((p) => p.x);
  const zs = pts.map((p) => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const k = 118 / Math.max(x1 - x0, z1 - z0);
  return (p) => [(p.x - (x0 + x1) / 2) * k, (p.z - (z0 + z1) / 2) * k];
})();

function drawMap(ctx, game, cx, cy) {
  const line = (list, close) => {
    ctx.beginPath();
    list.forEach((p, i) => (i % 3 && i < list.length - 1 ? null : ctx.lineTo(...MAP(p))));
    if (close) ctx.closePath();
    ctx.stroke();
  };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(8, 16, 28, 0.75)';
  ctx.lineWidth = 9;
  line(pts, true);
  ctx.strokeStyle = 'rgba(247, 245, 236, 0.55)';
  ctx.lineWidth = 2;
  line(TRACK.short.pts);
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 4;
  line(pts, true);
  const dot = (p, color, r) => {
    ctx.beginPath();
    ctx.arc(...MAP(p), r, 0, 7);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = C.black;
    ctx.stroke();
  };
  if (game.ghost?.pose) dot(game.ghost.pose, '#9fdcff', 5);
  game.cars.forEach((c) => dot(c, PAINTS[c.paint].body, 7));
  ctx.restore();
}

function drawCarHud(ctx, game, i, x, w) {
  const car = game.cars[i];
  const two = game.cars.length > 1;
  const t = Math.max(0, car.finish ?? game.clock);

  // Rushing lines at the edges while boosting.
  if (car.boost > 0 && !game.paused) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 0, w, H);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 244, 220, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 26; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.62 + Math.random() * 0.25;
      const [ox, oy] = [Math.cos(a) * w * 0.72, Math.sin(a) * H * 0.72];
      ctx.moveTo(x + w / 2 + ox * r, H / 2 + oy * r);
      ctx.lineTo(x + w / 2 + ox * (r + 0.22), H / 2 + oy * (r + 0.22));
    }
    ctx.stroke();
    ctx.restore();
  }

  // Lap and clock.
  const lx = x + (i ? 84 : 22); // clear of the map between the two views
  sign(ctx, lx, 20, 112, 50);
  text(ctx, 'LAP', lx + 14, 53, 19, C.white, { weight: 700 });
  text(ctx, `${Math.min(LAPS, car.laps + 1)}/${LAPS}`, lx + 98, 55, 28, C.white, { align: 'right' });
  text(ctx, clockText(t), lx + 126, 56, 32, C.white, { shadow: true });
  if (two && game.clock > 0) {
    const other = game.cars[1 - i];
    const first = game.winner ? game.winner === car : car.total >= other.total;
    text(ctx, first ? '1st' : '2nd', i ? x + w - 24 : x + 26, 116, 40, first ? C.yellow : C.white, { align: i ? 'right' : 'left', weight: 900, shadow: true });
  } else if (!two && game.delta !== null && game.clock > 1) {
    const d = game.delta;
    text(ctx, `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`, x + 148, 88, 24, d < 0 ? '#7fe3a1' : '#ff9a86', { shadow: true });
  }

  // Speed.
  const { gear } = gearOf(car);
  const [sx, sy] = [x + w - 26, H - 30];
  if (game.clock >= 0) {
      text(ctx, String(Math.round(Math.abs(car.speed) * 3.6)), sx, sy - 14, 76, C.white, { align: 'right', weight: 900, shadow: true, spacing: -2 });
      text(ctx, 'km/h', sx, sy + 8, 18, C.white, { align: 'right', weight: 700, shadow: true });
      sign(ctx, sx - 180, sy - 58, 42, 48, C.yellow, C.black);
      text(ctx, String(gear), sx - 159, sy - 23, 31, C.black, { align: 'center' });
  }

  // Drift meter: three blocks of paint, then the boost running out.
  const cx = x + w / 2;
  const LEVEL = ['#8fd0ff', C.yellow, '#ff5a6e'];
  if (car.drift || car.boost > 0) {
    ctx.save();
    ctx.translate(cx, H - 46);
    ctx.transform(1, 0, -0.35, 1, 0, 0);
    for (let k = 0; k < 3; k++) {
      const from = k ? BOOST.at[k - 1] : 0;
      const fill = car.drift ? (car.charge - from) / (BOOST.at[k] - from) : (car.boost / BOOST.time[2]) * 3 - k;
      ctx.fillStyle = 'rgba(8, 16, 28, 0.7)';
      ctx.fillRect(-111 + k * 76, -4, 70, 20);
      ctx.fillStyle = car.drift ? LEVEL[Math.max(0, car.level - 1)] : C.yellow;
      if (car.drift && !car.level) ctx.fillStyle = C.white;
      ctx.fillRect(-108 + k * 76, -1, 64 * Math.min(1, Math.max(0, fill)), 14);
    }
    ctx.restore();
  }
  if (car.draft > 0.45 && !car.drift && !(car.boost > 0)) text(ctx, 'Slipstream', cx, H - 34, 24, '#bfe6ff', { align: 'center', shadow: true });

  // Messages.
  if (car.wrong > 1.2 && !car.sunk) {
    sign(ctx, cx - 120, 176, 240, 58, C.red);
    text(ctx, 'Wrong way', cx, 215, 32, C.white, { align: 'center' });
  } else if (car.note) {
    text(ctx, car.note.text, cx, 190, 40, C.yellow, { align: 'center', weight: 900, shadow: true });
    if (car.note.time) text(ctx, clockText(car.note.time), cx, 226, 30, C.white, { align: 'center', shadow: true });
  }
  if (game.clock < 0 || game.clock < 0.9) {
    const n = Math.ceil(-game.clock);
    const word = game.clock >= 0 ? 'Go!' : n <= 3 ? String(n) : '';
    if (word) {
      const k = 1 - ((-game.clock % 1) + 1) % 1;
      text(ctx, word, cx, 330, 130 + (1 - Math.min(1, k * 4)) * 40, game.clock >= 0 ? C.yellow : C.white, { align: 'center', weight: 900, shadow: true });
    }
    if (game.clock < 0) {
      const k = i ? ['← ↑ ↓ →', '/', '.', ','] : ['W A S D', 'Space', 'E', 'Q'];
      const rows = [[[k[0], 'drive'], [k[1], 'hold in a bend to drift']], [[k[2], 'camera'], [k[3], 'back to road'], ...(two ? [] : [['P', 'pause']])]];
      rows.forEach((r, n2) => keys(ctx, r, cx, 644 + n2 * 38));
    }
  }
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5, 14, 28, 0.66)';
  ctx.fillRect(0, 0, W, H);
  sign(ctx, W / 2 - 190, 262, 380, 96);
  text(ctx, 'Paused', W / 2, 328, 52, C.white, { align: 'center' });
  keys(ctx, [['P', 'carry on'], ['R', 'restart'], ['M', 'menu'], ['N', 'sound']], W / 2, 412);
}

function drawResult(ctx, game) {
  const k = Math.min(1, game.screenTime / 0.5);
  ctx.globalAlpha = k;
  shade(ctx, 0, 0, W, 300, 0.8, 0);
  shade(ctx, 0, 470, W, 250, 0, 0.88);
  const car = game.cars[0];
  if (game.cars.length > 1) {
    game.cars.forEach((c, i) => {
      const cx = W / 4 + (i * W) / 2;
      const won = game.winner === c;
      text(ctx, won ? 'Winner' : '2nd', cx, 116, won ? 84 : 60, won ? C.yellow : C.white, { align: 'center', weight: 900, shadow: true });
      text(ctx, `Player ${i + 1}, ${CARS[c.kind].name}`, cx, 156, 24, C.white, { align: 'center', weight: 700, shadow: true });
      text(ctx, c.finish === null ? 'Did not finish' : clockText(c.finish), cx, 618, 38, C.white, { align: 'center', shadow: true });
    });
  } else {
    text(ctx, clockText(car.finish), W / 2, 134, 104, game.record ? C.yellow : C.white, { align: 'center', weight: 900, shadow: true });
    const by = game.before === null ? null : Math.abs(car.finish - game.before).toFixed(2);
    const line = game.record ? (by ? `New best, by ${by} s` : 'First time on the board') : `${by} s off your best of ${clockText(game.before)}`;
    text(ctx, line, W / 2, 178, 27, C.white, { align: 'center', weight: 700, shadow: true });
    const quick = Math.min(...car.lapTimes);
    car.lapTimes.forEach((t, i) => {
      const x = W / 2 + (i - 1) * 220;
      const top = t === quick;
      sign(ctx, x - 98, 556, 196, 76, top ? C.yellow : C.blue, top ? C.black : C.white);
      text(ctx, top && game.lapRecord ? `Lap ${i + 1}, record` : `Lap ${i + 1}`, x, 581, 16, top ? C.black : C.white, { align: 'center', weight: 700 });
      text(ctx, clockText(t), x, 616, 31, top ? C.black : C.white, { align: 'center' });
    });
  }
  keys(ctx, [['Enter', game.cars.length > 1 ? 'rematch' : 'race again'], ['C', 'change cars'], ['M', 'menu']], W / 2, 684);
  ctx.globalAlpha = 1;
}

export function drawHud(ctx, game) {
  ctx.clearRect(0, 0, W, H);
  const n = game.cars.length;
  const half = W / n;
  if (game.screen === 'title') drawTitle(ctx, game);
  else {
    for (let i = 0; i < n; i++) {
      if (game.screen === 'select') drawPick(ctx, game, i, i * half, half);
      else if (game.screen === 'race') drawCarHud(ctx, game, i, i * half, half);
    }
    if (n > 1) {
      ctx.fillStyle = C.black;
      ctx.fillRect(W / 2 - 3, 0, 6, H);
    }
    if (game.screen === 'race') drawMap(ctx, game, n > 1 ? W / 2 : 96, n > 1 ? 84 : H - 96);
    if (game.screen === 'result') drawResult(ctx, game);
    if (game.paused) drawPause(ctx);
  }
}
