import { BOSS, C, H, PLAYER, SERIF, W } from '../constants.js';

function text(ctx, str, x, y, size, color, { align = 'center', weight = 400, spacing = 0, italic = false } = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${SERIF}`;
  ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x + (align === 'center' ? spacing / 2 : 0), y);
  ctx.letterSpacing = '0px';
}

function diamond(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.fill();
}

// A gold rule fading out at both ends, with a diamond in the middle.
function rule(ctx, cx, y, half, alpha = 1) {
  const g = ctx.createLinearGradient(cx - half, 0, cx + half, 0);
  g.addColorStop(0, 'rgba(201, 164, 92, 0)');
  g.addColorStop(0.5, `rgba(201, 164, 92, ${alpha})`);
  g.addColorStop(1, 'rgba(201, 164, 92, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - half, y - 0.75, half * 2, 1.5);
  ctx.globalAlpha = alpha;
  diamond(ctx, cx, y, 5, C.gold);
  ctx.globalAlpha = 1;
}

function bar(ctx, x, y, w, h, k, ghost, light, dark) {
  ctx.fillStyle = 'rgba(12, 12, 9, 0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#e8cf9a';
  ctx.fillRect(x, y, w * ghost, h);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w * k, h);
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
  diamond(ctx, x - 2, y + h / 2, h / 2 + 3, C.gold);
  diamond(ctx, x + w + 2, y + h / 2, h / 2 + 3, C.gold);
}

// Keys and what they do, centred on cx.
function keys(ctx, items, cx, y) {
  ctx.font = `700 17px ${SERIF}`;
  const parts = items.map(([k, word]) => {
    ctx.font = `700 17px ${SERIF}`;
    const kw = Math.max(26, ctx.measureText(k).width + 16);
    ctx.font = `400 18px ${SERIF}`;
    return { k, word, kw, w: kw + 9 + ctx.measureText(word).width };
  });
  let x = cx - (parts.reduce((a, p) => a + p.w, 0) + (parts.length - 1) * 26) / 2;
  for (const p of parts) {
    ctx.fillStyle = 'rgba(16, 16, 12, 0.75)';
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y - 14, p.kw, 27, 4);
    ctx.fill();
    ctx.stroke();
    text(ctx, p.k, x + p.kw / 2, y, 17, '#f5dfb0', { weight: 700 });
    ctx.shadowColor = 'rgba(5, 6, 4, 1)';
    ctx.shadowBlur = 7;
    text(ctx, p.word, x + p.kw + 9, y, 18, C.pale, { align: 'left' });
    ctx.shadowBlur = 0;
    x += p.w + 26;
  }
}

const MOVES = [['W A S D', 'move'], ['Space', 'jump'], ['Shift', 'dodge, hold to run'], ['J', 'slash'], ['K', 'heavy'], ['L', 'parry'], ['E', 'heal'], ['Tab', 'lock']];
const MOUSE = 'Click the game to use the mouse: left to slash, right to parry. With lock off, it turns the camera.';

// The one rule of the fight, with its colours.
function rules(ctx, y) {
  ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
  ctx.shadowBlur = 8;
  text(ctx, 'White flash: dodge or parry', W / 2 - 26, y, 20, '#ffffff', { align: 'right' });
  text(ctx, 'Red flash: jump over it', W / 2 + 26, y, 20, '#ff7a5c', { align: 'left' });
  ctx.shadowBlur = 0;
  diamond(ctx, W / 2, y, 4, C.gold);
}

/** Before the forest has loaded. k: 0..1 */
export function drawLoading(ctx, k) {
  ctx.fillStyle = '#0c0f0c';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'The Hollow Stag', W / 2, 330, 54, C.pale, { spacing: 3 });
  ctx.fillStyle = 'rgba(201, 164, 92, 0.25)';
  ctx.fillRect(W / 2 - 160, 392, 320, 2);
  ctx.fillStyle = C.gold;
  ctx.fillRect(W / 2 - 160, 392, 320 * k, 2);
}

export const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

function drawBars(ctx, game) {
  const { player: pl, boss: b } = game;
  // You: crest, life, stamina, flasks.
  ctx.fillStyle = 'rgba(16, 16, 12, 0.85)';
  ctx.beginPath();
  ctx.arc(62, 58, 30, 0, 7);
  ctx.fill();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(62, 58, 25, 0, 7);
  ctx.stroke();
  // An ember for a crest.
  ctx.fillStyle = C.ember;
  ctx.beginPath();
  ctx.moveTo(62, 38);
  ctx.quadraticCurveTo(80, 58, 62, 75);
  ctx.quadraticCurveTo(44, 60, 62, 38);
  ctx.fill();
  ctx.fillStyle = '#ffe2ae';
  ctx.beginPath();
  ctx.moveTo(62, 54);
  ctx.quadraticCurveTo(70, 63, 62, 72);
  ctx.quadraticCurveTo(54, 64, 62, 54);
  ctx.fill();

  bar(ctx, 108, 38, 300, 13, pl.hp / PLAYER.hp, pl.ghostHp / PLAYER.hp, '#a8322a', '#5e1512');
  const tired = game.noStamina > 0 && Math.sin(game.noStamina * 40) > 0;
  bar(ctx, 108, 63, 230, 8, pl.stamina / PLAYER.stamina, 0, tired ? '#ffffff' : '#8fa86a', tired ? '#ffffff' : '#4d6534');
  for (let i = 0; i < PLAYER.flasks; i++) {
    const x = 118 + i * 27;
    const full = i < pl.flasks;
    ctx.fillStyle = full ? '#ffcf7d' : 'rgba(16, 16, 12, 0.6)';
    ctx.strokeStyle = full ? '#fff0cd' : C.goldDark;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 3, 84);
    ctx.lineTo(x + 3, 84);
    ctx.lineTo(x + 3, 90);
    ctx.quadraticCurveTo(x + 11, 98, x + 6, 106);
    ctx.lineTo(x - 6, 106);
    ctx.quadraticCurveTo(x - 11, 98, x - 3, 90);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Him.
  const w = 720;
  const x = (W - w) / 2;
  const y = H - 52;
  const two = b.phase === 2;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 6;
  text(ctx, two ? BOSS.name2 : BOSS.name, x + 4, y - 23, 23, C.pale, { align: 'left', spacing: 1 });
  if (b.tallyLeft > 0) text(ctx, String(b.tally), x + w - 4, y - 23, 23, '#ffe0a6', { align: 'right', weight: 700 });
  ctx.shadowBlur = 0;
  bar(ctx, x, y, w, 12, b.hp / BOSS.hp, b.ghostHp / BOSS.hp, two ? '#f08a46' : '#a8322a', two ? '#a03a1c' : '#5e1512');
  if (b.phase === 1) diamond(ctx, W / 2, y + 6, 6, C.gold);
  // A thin line under it: how close he is to breaking.
  ctx.fillStyle = 'rgba(12, 12, 9, 0.6)';
  ctx.fillRect(x + 160, y + 20, w - 320, 3);
  ctx.fillStyle = b.state === 'stagger' ? '#ffffff' : '#f2d48f';
  const k = b.state === 'stagger' ? 1 : 1 - b.poise / BOSS.poise;
  ctx.fillRect(W / 2 - ((w - 320) / 2) * k, y + 20, (w - 320) * k, 3);

  if (game.fightTime < 8 && game.save.tries <= 3) {
    ctx.globalAlpha = Math.min(1, 8 - game.fightTime);
    rules(ctx, 562);
    keys(ctx, MOVES, W / 2, 600);
    ctx.globalAlpha = 1;
  }
}

/** Name card. */
function drawIntro(ctx, name, t, dur) {
  const a = Math.min(1, t * 2.2, (dur - t) * 2.2);
  if (a <= 0) return;
  const [first, rest] = name.split(', ');
  ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(5, 7, 5, 0.95)';
  ctx.shadowBlur = 24;
  text(ctx, first.toUpperCase(), W / 2, 506, 78, '#ffffff', { spacing: 14 + t * 5 });
  text(ctx, rest, W / 2, 588, 29, '#f3dcab', { italic: true, spacing: 1 });
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  rule(ctx, W / 2, 556, 290, a);
}

function drawTitle(ctx, game) {
  const a = Math.min(1, game.screenTime * 1.4);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(10, 13, 10, 0.3)');
  g.addColorStop(0.35, 'rgba(10, 13, 10, 0.35)');
  g.addColorStop(0.6, 'rgba(10, 13, 10, 0)');
  g.addColorStop(1, 'rgba(10, 13, 10, 0.75)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(6, 10, 6, 0.95)';
  ctx.shadowBlur = 30;
  text(ctx, 'The Hollow Stag', W / 2, 150, 104, '#ffffff', { spacing: 3 });
  text(ctx, 'He swore to guard the wood. The wood grew into him.', W / 2, 254, 27, '#f6e2b8', { italic: true });
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  rule(ctx, W / 2, 218, 330, a);
  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(game.screenTime * 2.6);
  ctx.shadowColor = 'rgba(6, 10, 6, 0.95)';
  ctx.shadowBlur = 14;
  text(ctx, 'Press Enter to fight', W / 2, 558, 30, '#ffffff', { spacing: 1 });
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  rules(ctx, 604);
  keys(ctx, MOVES, W / 2, 645);
  const { best, tries } = game.save;
  const left = best ? `Best win ${clock(best)}` : tries ? `Attempts ${tries}` : '';
  text(ctx, left, 34, 692, 18, '#e8d3a2', { align: 'left' });
  text(ctx, `N  sound ${game.muted ? 'on' : 'off'}     Esc  all games`, W - 34, 692, 18, '#d3d2c2', { align: 'right' });
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 8, 0.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'Paused', W / 2, 280, 70, '#ffffff', { spacing: 3 });
  rule(ctx, W / 2, 334, 230);
  keys(ctx, MOVES, W / 2, 392);
  rules(ctx, 500);
  text(ctx, MOUSE, W / 2, 536, 18, '#d3d2c2', { italic: true });
  keys(ctx, [['P', 'resume'], ['R', 'start over'], ['M', 'title']], W / 2, 446);
}

function drawEnd(ctx, game) {
  const won = game.screen === 'won';
  const t = game.screenTime - (won ? 2.6 : 1.1);
  if (t <= 0) return;
  const a = Math.min(1, t * 1.1);
  const g = ctx.createLinearGradient(0, 190, 0, 520);
  const rgb = won ? '24, 24, 16' : '16, 5, 4';
  g.addColorStop(0, `rgba(${rgb}, 0)`);
  g.addColorStop(0.3, `rgba(${rgb}, ${0.85 * a})`);
  g.addColorStop(0.75, `rgba(${rgb}, ${0.85 * a})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 190, W, 330);
  ctx.globalAlpha = a;
  text(ctx, won ? 'Oath fulfilled' : 'You have fallen', W / 2, 312, 80, won ? '#ffe9bd' : '#b23a2e', { spacing: 3 + t * 1.2 });
  const { best, tries } = game.save;
  const left = Math.ceil((game.boss.hp / BOSS.hp) * 100);
  const note = won
    ? `${clock(game.fightTime)}${game.newBest ? ', your best win' : `   Best ${clock(best)}`}   Attempt ${tries}`
    : `He had ${left}% of his strength left   Attempt ${tries}`;
  text(ctx, note, W / 2, 396, 25, C.pale);
  ctx.globalAlpha = 1;
  rule(ctx, W / 2, 362, 300, a);
  if (t > 0.5) keys(ctx, [['Enter', 'fight again'], ['M', 'title']], W / 2, 450);
}

// A small mark on whoever you are locked on to.
function drawLock(ctx, game, view) {
  const { boss: b } = game;
  if (!game.lock || b.fade < 0.5 || b.state === 'dead' || !view.boss.chest) return;
  const p = view.project(view.boss.chest.toArray());
  if (!p) return;
  ctx.shadowColor = 'rgba(255, 230, 180, 0.9)';
  ctx.shadowBlur = 9;
  diamond(ctx, p[0], p[1], 5, '#fff3d6');
  ctx.shadowBlur = 0;
}

let shade = null;
function vignette(ctx) {
  if (!shade) {
    shade = ctx.createRadialGradient(W / 2, H / 2, 330, W / 2, H / 2, 800);
    shade.addColorStop(0, 'rgba(6, 7, 5, 0)');
    shade.addColorStop(1, 'rgba(6, 7, 5, 0.75)');
  }
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
}

/** Everything drawn over the 3D view. */
export function drawHud(ctx, game, view) {
  ctx.clearRect(0, 0, W, H);
  vignette(ctx);
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 226, 190, ${game.flash * 0.8})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (game.screen === 'title') drawTitle(ctx, game);
  else if (game.screen === 'fight') {
    if (game.intro > 0) drawIntro(ctx, BOSS.name, game.introTime - game.intro, game.introTime);
    else {
      if (game.boss.state !== 'transform') drawLock(ctx, game, view);
      drawBars(ctx, game);
      if (game.title > 0) drawIntro(ctx, BOSS.name2, 3.2 - game.title, 3.2);
    }
  } else drawEnd(ctx, game);
  if (game.paused) drawPause(ctx);
}
