import { BREAK, C, H, SANS, STENCIL, W, WAVES } from '../constants.js';
import { gunOf, spreadOf } from '../player.js';
import { GUNS, PRIMARIES, SIDEARM, SLOT_NAMES, barsOf, partOf, partsFor, slotsOf, statsOf } from '../weapons.js';

// Everything flat: crosshair, ammo, warnings, menus and the armory.

const clamp = (x) => Math.max(0, Math.min(1, x));

function text(g, s, x, y, size, { font = SANS, weight = 600, color = C.bone, align = 'left', alpha = 1, space = 0, shade = true } = {}) {
  g.globalAlpha = alpha;
  g.font = `${weight} ${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.letterSpacing = `${space}px`;
  if (shade) {
    g.shadowColor = 'rgba(0,0,0,0.75)';
    g.shadowBlur = 8;
  }
  g.fillStyle = color;
  g.fillText(s, x, y);
  g.shadowBlur = 0;
  g.globalAlpha = 1;
  g.letterSpacing = '0px';
}
const title = (g, s, x, y, size, o = {}) => text(g, s, x, y, size, { font: STENCIL, weight: 400, ...o });

function bar(g, x, y, w, h, k, color, back = 'rgba(236,231,218,0.18)') {
  g.fillStyle = back;
  g.fillRect(x, y, w, h);
  g.fillStyle = color;
  g.fillRect(x, y, w * clamp(k), h);
}

/** A panel with one corner cut off. */
function panel(g, x, y, w, h, fill, line = null, cut = 10) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w - cut, y);
  g.lineTo(x + w, y + cut);
  g.lineTo(x + w, y + h);
  g.lineTo(x, y + h);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (!line) return;
  g.strokeStyle = line;
  g.lineWidth = 1.5;
  g.stroke();
}

const over = (game, x, y, w, h) => {
  const p = game.input.pointer;
  return p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
};

/** Something to click. Records itself so game.js knows what was hit. */
function button(g, game, label, x, y, w, h, act, { main = false, hint = '', size = 19 } = {}) {
  const hot = over(game, x, y, w, h);
  panel(g, x, y, w, h, main ? (hot ? '#ffa566' : C.signal) : hot ? 'rgba(236,231,218,0.24)' : 'rgba(14,17,14,0.72)', main ? null : 'rgba(236,231,218,0.35)');
  text(g, label, x + 18, y + h / 2 + size * 0.35, size, { weight: 700, color: main ? C.ink : C.bone, shade: false });
  if (hint) text(g, hint, x + w - 16, y + h / 2 + 5, 14, { weight: 600, align: 'right', color: main ? 'rgba(17,20,15,0.7)' : C.dim, shade: false });
  game.hot.push({ x, y, w, h, act });
}

export function drawLoading(g, k) {
  g.fillStyle = '#0a0d0c';
  g.fillRect(0, 0, W, H);
  title(g, 'Bantay', W / 2, H / 2 - 10, 84, { align: 'center' });
  bar(g, W / 2 - 130, H / 2 + 28, 260, 4, k, C.signal);
}

// ---- In the fight ----

function crosshair(g, game) {
  const pl = game.player;
  const gun = gunOf(pl);
  const show = 1 - clamp(pl.ads * 1.8) - pl.sprint * 0.8;
  if (show > 0.02 && pl.reload <= 0) {
    // The gap is the true cone of fire at this zoom.
    const gap = 3 + Math.tan((spreadOf(pl) * Math.PI) / 360) * (H / 2 / Math.tan((74 * Math.PI) / 360));
    g.globalAlpha = show;
    for (const [c, w] of [['rgba(0,0,0,0.6)', 4], [C.bone, 2]]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      if (gun.stats.pellets > 1) {
        for (let i = 0; i < 4; i++) {
          g.moveTo(W / 2 + Math.cos(i * 1.571 + 0.45) * gap, H / 2 + Math.sin(i * 1.571 + 0.45) * gap);
          g.arc(W / 2, H / 2, gap, i * 1.571 + 0.45, i * 1.571 + 1.12);
        }
      } else for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        g.moveTo(W / 2 + x * gap, H / 2 + y * gap);
        g.lineTo(W / 2 + x * (gap + 8), H / 2 + y * (gap + 8));
      }
      g.stroke();
    }
    g.fillStyle = C.bone;
    g.fillRect(W / 2 - 1, H / 2 - 1, 2, 2);
    g.globalAlpha = 1;
  }
  for (const m of game.marks) {
    const k = m.life / 0.28;
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate(Math.PI / 4);
    g.globalAlpha = k;
    g.strokeStyle = m.kill ? C.red : m.head ? C.signal : '#fff';
    g.lineWidth = m.kill ? 3.5 : 2.5;
    const r = 9 + (1 - k) * (m.kill ? 9 : 4);
    g.beginPath();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      g.moveTo(x * r, y * r);
      g.lineTo(x * (r + 8), y * (r + 8));
    }
    g.stroke();
    g.restore();
  }
  if (pl.reload > 0) {
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(W / 2, H / 2, 17, 0, 7);
    g.stroke();
    g.strokeStyle = C.bone;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(W / 2, H / 2, 17, -Math.PI / 2, -Math.PI / 2 + (1 - pl.reload / gun.stats.reload) * Math.PI * 2);
    g.stroke();
  }
}

function warnings(g, game, view) {
  const pl = game.player;
  // Where damage came from.
  for (const h of game.hurts) {
    const a = -(h.yaw - pl.yaw) - Math.PI / 2;
    g.globalAlpha = clamp(h.life * 1.4) * (0.5 + h.k * 0.5);
    g.strokeStyle = C.red;
    g.lineWidth = 9;
    g.beginPath();
    g.arc(W / 2, H / 2, 172, a - 0.2 - h.k * 0.12, a + 0.2 + h.k * 0.12);
    g.stroke();
    g.globalAlpha = 1;
  }
  // Live grenades nearby.
  for (const n of game.nades) {
    const d = Math.hypot(n.x - pl.x, n.y - pl.y - 1, n.z - pl.z);
    if (n.mine || d > 9) continue;
    const a = -(Math.atan2(-(n.x - pl.x), -(n.z - pl.z)) - pl.yaw) - Math.PI / 2;
    const [x, y] = [W / 2 + Math.cos(a) * 118, H / 2 + Math.sin(a) * 118];
    const beat = 1 + 0.16 * Math.sin(n.fuse * 24);
    g.save();
    g.translate(x, y);
    g.scale(beat, beat);
    g.fillStyle = C.red;
    g.beginPath();
    g.arc(0, 2, 12, 0, 7);
    g.fill();
    g.fillRect(-4, -15, 8, 7);
    g.fillRect(2, -15, 11, 3);
    g.restore();
    g.fillStyle = C.red;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * 28, y + Math.sin(a) * 28);
    g.lineTo(x + Math.cos(a + 0.5) * 18, y + Math.sin(a + 0.5) * 18);
    g.lineTo(x + Math.cos(a - 0.5) * 18, y + Math.sin(a - 0.5) * 18);
    g.fill();
  }
  // Ammo crates, once you run low.
  const gun = gunOf(pl);
  if (gun.spare < gun.stats.mag) {
    const near = [...game.supply].filter((s) => s.wait <= 0).sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0];
    const p = near && view.project([near.x, 0.9, near.z]);
    if (p && p[0] > 60 && p[0] < W - 60) {
      const y = Math.max(120, Math.min(H - 130, p[1]));
      g.fillStyle = C.green;
      g.beginPath();
      g.moveTo(p[0], y + 14);
      g.lineTo(p[0] - 7, y + 4);
      g.lineTo(p[0] + 7, y + 4);
      g.fill();
      text(g, 'Ammo', p[0], y, 16, { align: 'center', weight: 700, color: C.green });
    }
  }
}

const icon = {
  nade(g, x, y, on) {
    g.globalAlpha = on ? 1 : 0.25;
    g.fillStyle = C.bone;
    g.beginPath();
    g.ellipse(x, y, 6.5, 8, 0, 0, 7);
    g.fill();
    g.fillRect(x - 3, y - 12, 6, 5);
    g.fillRect(x + 1, y - 12, 7, 2.4);
    g.globalAlpha = 1;
  },
  shell(g, x, y, on) {
    g.globalAlpha = on ? 1 : 0.25;
    g.fillStyle = C.signal;
    g.beginPath();
    g.arc(x, y - 5, 5.5, Math.PI, 0);
    g.fill();
    g.fillRect(x - 5.5, y - 5, 11, 13);
    g.globalAlpha = 1;
  },
};

function status(g, game) {
  const pl = game.player;
  const gun = gunOf(pl);
  // Ammunition, bottom right.
  const low = gun.mag <= Math.max(2, gun.stats.mag * 0.25);
  title(g, String(gun.mag), W - 132, H - 48, 66, { align: 'right', color: low ? C.signal : C.bone });
  text(g, String(gun.spare), W - 122, H - 50, 27, { weight: 600, color: gun.spare ? C.dim : C.red });
  text(g, GUNS[gun.id].name, W - 44, H - 118, 20, { align: 'right', weight: 700 });
  for (let i = 0; i < Math.max(3, pl.nades); i++) icon.nade(g, W - 52 - i * 21, H - 27, i < pl.nades);
  for (let i = 0; i < gun.stats.launcher; i++) icon.shell(g, W - 140 - i * 17, H - 27, i < gun.shells);
  if (gun.mag === 0 && gun.spare === 0) text(g, 'Out of ammo. Press 1 or 2 to switch', W / 2, H / 2 + 74, 18, { align: 'center', color: C.signal, weight: 700 });
  else if (low && pl.reload <= 0 && gun.spare > 0) text(g, 'R to reload', W / 2, H / 2 + 74, 17, { align: 'center', alpha: 0.85, weight: 700 });

  // Health, bottom left: only as loud as it needs to be.
  const k = pl.hp / 100;
  title(g, String(Math.ceil(pl.hp)), 44, H - 48, 48, { color: k < 0.35 ? C.red : C.bone });
  bar(g, 44, H - 36, 190, 7, k, k < 0.35 ? C.red : C.bone);

  // Wave and score, along the top.
  title(g, `Wave ${game.wave}`, 44, 58, 28);
  const left = game.queue.length + game.bots.filter((b) => !b.dead).length;
  text(g, game.rest > 0 ? 'Clear' : `${left} left`, 44, 82, 18, { color: game.rest > 0 ? C.green : C.dim });
  title(g, game.score.toLocaleString('en'), W - 44, 58, 28, { align: 'right' });
  if (game.chainT > 0 && game.chain > 1) text(g, `${game.chain} in a row`, W - 44, 82, 18, { align: 'right', color: C.signal, alpha: clamp(game.chainT) });
  game.feed.forEach((f, i) => text(g, f.pts ? `${f.text}  +${f.pts}` : f.text, W - 44, 116 + i * 23, 17, { align: 'right', alpha: clamp(f.life * 1.5) }));

  const boss = game.bots.find((b) => b.type === 'jugg');
  if (boss && !boss.dead) {
    text(g, 'Juggernaut', W / 2, 46, 18, { align: 'center', weight: 700 });
    bar(g, W / 2 - 230, 56, 460, 9, boss.hp / boss.max, C.signal);
  }
  if (game.rest > 0) {
    text(g, `Next wave in ${Math.ceil(game.rest)}`, W / 2, H - 92, 20, { align: 'center', weight: 700 });
    bar(g, W / 2 - 110, H - 80, 220, 4, game.rest / BREAK, C.green);
    text(g, 'B  change your kit        Enter  start now', W / 2, H - 52, 16, { align: 'center', color: C.dim });
  }
  if (game.banner) {
    const t = game.banner.life;
    const a = clamp(t * 1.6) * clamp((3.4 - t) * 5);
    title(g, game.banner.text, W / 2, 190, 62, { align: 'center', alpha: a });
    text(g, game.banner.sub, W / 2, 222, 20, { align: 'center', alpha: a, color: C.signal, weight: 700 });
  }
  if (game.wave === 1 && game.clock < 14 && game.rest <= 0) {
    const a = clamp((14 - game.clock) * 0.8);
    ['WASD  move      Shift  run      C  crouch', 'Click  fire      Right click  aim      G  grenade'].forEach((s, i) => text(g, s, W / 2, H - 78 + i * 26, 17, { align: 'center', alpha: a }));
  }
  if (!game.input.captured() && !game.paused && !pl.dead) text(g, 'Click to take control of the mouse', W / 2, H / 2 + 110, 19, { align: 'center', color: C.signal, weight: 700 });
}

// ---- Menus ----

const shadeLeft = (g, w, k = 0.8) => {
  const s = g.createLinearGradient(0, 0, w, 0);
  s.addColorStop(0, `rgba(6,8,8,${k})`);
  s.addColorStop(1, 'rgba(6,8,8,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, w, H);
};

const nice = { low: 'Low', medium: 'Medium', high: 'High' };

function drawTitle(g, game) {
  shadeLeft(g, 760, 0.86);
  title(g, 'Bantay', 72, 236, 132);
  text(g, 'The depot has been overrun. Fit out your rifle and hold it for eight waves.', 78, 282, 20, { weight: 500, color: C.bone });
  button(g, game, 'Choose your kit', 76, 326, 330, 58, ['play'], { main: true, hint: 'Enter', size: 22 });
  button(g, game, `Picture: ${nice[game.save.quality]}`, 76, 398, 330, 46, ['quality'], { hint: 'O' });
  button(g, game, `Sound: ${game.muted ? 'off' : 'on'}`, 76, 456, 330, 46, ['mute'], { hint: 'N' });
  button(g, game, 'All games', 76, 514, 330, 46, ['exit'], { hint: 'Esc' });
  if (game.save.best) text(g, `Best score ${game.save.best.toLocaleString('en')}, reached wave ${game.save.wave} of ${WAVES}`, 78, 606, 18, { color: C.dim });
}

function drawArmory(g, game, view) {
  const { bench, save } = game;
  const kit = save.kits[bench.gun];
  const slots = slotsOf(bench.gun);
  shadeLeft(g, 520, 0.75);
  title(g, 'Armory', 44, 62, 38);

  // Guns along the top.
  const all = [...PRIMARIES, SIDEARM];
  all.forEach((id, i) => {
    const [x, y, w, h] = [318 + i * 182, 26, 172, 54];
    const on = bench.gun === id;
    const worn = id === save.primary || id === SIDEARM;
    panel(g, x, y, w, h, on ? 'rgba(236,231,218,0.92)' : over(game, x, y, w, h) ? 'rgba(236,231,218,0.22)' : 'rgba(14,17,14,0.7)', on ? null : 'rgba(236,231,218,0.28)');
    text(g, GUNS[id].name, x + 14, y + 24, 19, { weight: 700, color: on ? C.ink : C.bone, shade: false });
    text(g, GUNS[id].type, x + 14, y + 43, 14, { weight: 500, color: on ? 'rgba(17,20,15,0.75)' : C.dim, shade: false });
    if (worn) {
      g.fillStyle = C.signal;
      g.beginPath();
      g.arc(x + w - 20, y + 20, 4.5, 0, 7);
      g.fill();
    }
    game.hot.push({ x, y, w, h, act: ['gun', id] });
  });

  // Slots down the left, and what fits the chosen one.
  const cur = slots[bench.slot];
  const [sx, sy, sw, sh] = [44, 112, 252, 56];
  slots.forEach((slot, i) => {
    const y = sy + i * (sh + 6);
    const on = i === bench.slot;
    panel(g, sx, y, sw, sh, on ? 'rgba(236,231,218,0.92)' : over(game, sx, y, sw, sh) ? 'rgba(236,231,218,0.22)' : 'rgba(14,17,14,0.7)', on ? null : 'rgba(236,231,218,0.28)');
    text(g, SLOT_NAMES[slot], sx + 16, y + 21, 14, { weight: 600, color: on ? 'rgba(17,20,15,0.72)' : C.dim, shade: false });
    text(g, partOf(kit, slot).name, sx + 16, y + 43, 18, { weight: 700, color: on ? C.ink : C.bone, shade: false });
    game.hot.push({ x: sx, y, w: sw, h: sh, act: ['slot', i] });
  });
  // A line from the slot to its place on the gun.
  const m = view?.mount(cur);
  if (m) {
    const y = sy + bench.slot * (sh + 6) + sh / 2;
    g.strokeStyle = C.signal;
    g.lineWidth = 1.5;
    g.globalAlpha = 0.8;
    g.beginPath();
    g.moveTo(sx + sw + 6, y);
    g.lineTo(sx + sw + 34, y);
    g.lineTo(...m);
    g.stroke();
    g.beginPath();
    g.arc(m[0], m[1], 6, 0, 7);
    g.stroke();
    g.globalAlpha = 1;
  }

  const list = partsFor(bench.gun, cur);
  const cols = Math.min(4, list.length);
  const cw = 222;
  const rows = Math.ceil(list.length / cols);
  const ch = cur === 'finish' ? 46 : 74;
  const py = H - 44 - rows * (ch + 8) + 8;
  const px = 318;
  list.forEach((p, i) => {
    const x = px + (i % cols) * (cw + 8);
    const y = py + Math.floor(i / cols) * (ch + 8);
    const on = kit[cur] === p.id;
    panel(g, x, y, cw, ch, on ? C.signal : over(game, x, y, cw, ch) ? 'rgba(236,231,218,0.24)' : 'rgba(14,17,14,0.78)', on ? null : 'rgba(236,231,218,0.28)');
    text(g, p.name, x + 14, y + (p.note ? 28 : 30), 18, { weight: 700, color: on ? C.ink : C.bone, shade: false });
    if (p.note) {
      // Notes wrap onto a second line if they must.
      g.font = `500 14px ${SANS}`;
      const words = p.note.split(' ');
      const lines = [''];
      for (const w of words) {
        const t = `${lines[lines.length - 1]} ${w}`.trim();
        if (g.measureText(t).width > cw - 26) lines.push(w);
        else lines[lines.length - 1] = t;
      }
      lines.slice(0, 2).forEach((l, k) => text(g, l, x + 14, y + 47 + k * 17, 14, { weight: 500, color: on ? 'rgba(17,20,15,0.85)' : C.dim, shade: false }));
    }
    game.hot.push({ x, y, w: cw, h: ch, act: ['fit', cur, p.id] });
  });

  // Numbers, compared with the bare gun.
  const bx = W - 268;
  panel(g, bx - 18, 100, 242, 252, 'rgba(10,13,12,0.62)');
  const bare = barsOf(statsOf(bench.gun, { optic: 'irons', muzzle: 'none', under: 'none', mag: 'normal', side: 'none' }));
  barsOf(statsOf(bench.gun, kit)).forEach(([name, k], i) => {
    const y = 128 + i * 28;
    text(g, name, bx, y, 15, { weight: 600, color: C.bone, shade: false });
    const d = k - bare[i][1];
    bar(g, bx + 88, y - 9, 118, 7, k, C.bone);
    if (Math.abs(d) > 0.012) {
      g.fillStyle = d > 0 ? C.green : C.red;
      g.fillRect(bx + 88 + 118 * Math.min(k, k - d), y - 9, 118 * Math.abs(d), 7);
    }
  });
  button(g, game, bench.back === 'title' ? 'Deploy' : 'Back to the yard', W - 286, 366, 242, 54, ['deploy'], { main: true, hint: 'Enter', size: 21 });
  text(g, 'Arrow keys choose and fit. Tab changes gun.', 44, H - 30, 15, { color: C.dim, weight: 500, shade: false });
}

function drawPaused(g, game) {
  g.fillStyle = 'rgba(6,8,8,0.45)';
  g.fillRect(0, 0, W, H);
  shadeLeft(g, 760, 0.7);
  title(g, 'Paused', 72, 210, 84);
  button(g, game, 'Resume', 76, 250, 330, 56, ['resume'], { main: true, hint: 'Enter', size: 22 });
  button(g, game, 'Start over', 76, 320, 330, 46, ['again'], { hint: 'R' });
  button(g, game, `Picture: ${nice[game.save.quality]}`, 76, 378, 330, 46, ['quality'], { hint: 'O' });
  button(g, game, `Sound: ${game.muted ? 'off' : 'on'}`, 76, 436, 330, 46, ['mute'], { hint: 'N' });
  button(g, game, 'Main menu', 76, 494, 330, 46, ['title'], { hint: 'M' });
  const keys = [['WASD', 'Move'], ['Shift', 'Run'], ['Space', 'Jump'], ['C', 'Crouch'], ['Click', 'Fire'], ['Right click', 'Aim'], ['R', 'Reload'], ['1, 2 or wheel', 'Switch gun'], ['G', 'Grenade'], ['V', 'Launcher'], ['F', 'Laser or torch']];
  keys.forEach(([k, what], i) => {
    text(g, k, 700, 190 + i * 32, 18, { weight: 700, align: 'right' });
    text(g, what, 724, 190 + i * 32, 18, { weight: 500, color: C.dim });
  });
}

function drawEnd(g, game) {
  const won = game.screen === 'won';
  const a = clamp((game.screenTime - 0.3) * 1.6);
  g.globalAlpha = a;
  shadeLeft(g, 860, 0.85);
  g.globalAlpha = 1;
  title(g, won ? 'Depot held' : 'You fell', 72, 208, 96, { alpha: a, color: won ? C.bone : C.red });
  const pl = game.player;
  const acc = pl.shots ? Math.round((pl.hits / pl.shots) * 100) : 0;
  title(g, game.score.toLocaleString('en'), 76, 288, 52, { alpha: a, color: C.signal });
  text(g, game.newBest ? 'A new best score' : `Best score ${game.save.best.toLocaleString('en')}`, 78, 318, 19, { alpha: a, color: C.dim });
  [['Wave reached', `${game.wave} of ${WAVES}`], ['Kills', game.kills], ['Headshots', game.heads], ['Accuracy', `${acc}%`]].forEach(([k, val], i) => {
    text(g, k, 78, 364 + i * 29, 19, { alpha: a, color: C.dim, weight: 500 });
    text(g, String(val), 400, 364 + i * 29, 19, { alpha: a, align: 'right', weight: 700 });
  });
  if (game.screenTime < 0.8) return;
  button(g, game, 'Fight again', 76, 482, 330, 56, ['again'], { main: true, hint: 'Enter', size: 22 });
  button(g, game, 'Change kit', 76, 550, 160, 46, ['play'], { hint: 'B' });
  button(g, game, 'Menu', 246, 550, 160, 46, ['title'], { hint: 'M' });
}

export function drawHud(g, game, view) {
  g.clearRect(0, 0, W, H);
  game.hot = [];
  if (game.screen === 'title') drawTitle(g, game);
  else if (game.screen === 'armory') drawArmory(g, game, view);
  else if (game.screen === 'play') {
    if (!game.player.dead) {
      if (!game.paused) {
        warnings(g, game, view);
        crosshair(g, game);
      }
      status(g, game);
    }
    if (game.paused) drawPaused(g, game);
  } else drawEnd(g, game);
  const p = game.input.pointer;
  const hot = game.hot.some((k) => p.x >= k.x && p.x <= k.x + k.w && p.y >= k.y && p.y <= k.y + k.h);
  const want = game.screen === 'play' && !game.paused ? 'none' : hot ? 'pointer' : 'default';
  if (g.canvas.style.cursor !== want) g.canvas.style.cursor = want;
}
