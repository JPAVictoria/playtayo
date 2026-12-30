import { COLORS, HAIRS, SKINS } from './constants.js';

// The crayon drawing at bedtime: what the child did today, on 800x600 paper.
const GREEN = '#3c9d4e';
const BLUE = '#2f7fd6';
const RED = '#e4432f';
const SUN = '#ffb81f';
const BROWN = '#8a5230';

// [diary word, how a 6-year-old says it, how interesting it is to draw]
const LINES = {
  swing: ['went on the swing', 9], castle: ['made a sandcastle', 9], fort: ['had a secret fort', 9], lavaWin: ['beat the lava', 10], lava: ['ran from lava', 8],
  trampoline: ['bounced SO high', 9], puddle: ['jumped in puddles', 9], fetch: ['threw the ball for Pandesal', 8], dog: ['pet Pandesal', 6], feed: ['fed Pandesal', 5],
  mango: ['ate a mango', 7], gift: ['gave away a mango', 7], blocks: ['made a tower', 7], piano: ['played piano', 6], plants: ['watered the plants', 6], cookie: ['had a cookie (shh)', 6],
  cook: ['cooked food', 5], neighbor: ['talked to the neighbors', 5], race: ['won a bicycle race', 11], treasure: ['found real treasure', 11], carabao: ['rode a carabao', 11], stargaze: ['looked at the stars', 10], treehouse: ['went to the secret treehouse', 9], trick: ['did a bicycle trick', 10], ramp: ['FLEW on my bicycle', 9], rope: ['jumped rope', 7], pot: ['smashed the clay pot', 11], tagWin: ['was the tag champion', 10], seekWin: ['won at hide and seek', 10], fish: ['caught a real fish', 10], kite: ['flew a kite', 10], bike: ['rode my bicycle', 9], basket: ['got a basket', 8],
  dance: ['danced at the fiesta', 11], firefly: ['caught a firefly', 9], bug: ['caught a butterfly', 8], icecream: ['ate ice cream', 8], ducks: ['fed the ducks', 8], slide: ['went down the slide', 7], merry: ['got SO dizzy', 7], monkey: ['did the monkey bars', 7],
  cat: ['pet Muning', 7], dogWalk: ['took Pandesal for a walk', 7], deliver: ['carried something important', 6], story: ['heard a story from Lolo Ben', 6], seesaw: ['went up and down', 5], hop: ['did hopscotch', 5], wash: ['washed the jeepney', 6], egg: ['found an egg', 6], flowerHome: ['picked a flower for home', 7], wade: ['walked in the pond', 6], bath: ['had a bubble bath', 5], draw: ['drew a picture', 4], hug: ['got hugs', 4], book: ['read a book', 4], tv: ['saw cartoons', 3], toys: ['played toys', 2],
};
export const highlights = (d, n) => d.did.filter((w) => LINES[w]).filter((w) => !(w === 'lava' && d.did.includes('lavaWin'))).sort((a, b) => LINES[b][1] - LINES[a][1]).slice(0, n);

export function sentence(d) {
  const l = highlights(d, 3).map((w) => LINES[w][0]);
  if (!l.length) return 'Today I stayed home. It was nice.';
  return `Today I ${l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]}.`;
}

export function drawDiary(c, d) {
  // The same day always gives the same wobbles.
  let seed = d.day * 7919 + 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  c.fillStyle = '#fffef8';
  c.fillRect(0, 0, 800, 600);
  c.lineCap = c.lineJoin = 'round';

  const line = (pts, col, w = 7) => {
    c.strokeStyle = col;
    for (let pass = 0; pass < 3; pass++) {
      c.globalAlpha = 0.5;
      c.lineWidth = w * (0.55 + pass * 0.18);
      c.beginPath();
      pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + rnd() * 5, y + rnd() * 5));
      c.stroke();
    }
    c.globalAlpha = 1;
  };
  const loop = (x, y, rx, ry = rx, a0 = 0, a1 = 6.5) => Array.from({ length: 19 }, (_, i) => [x + Math.cos(a0 + ((a1 - a0) * i) / 18) * rx, y + Math.sin(a0 + ((a1 - a0) * i) / 18) * ry]);
  // Colouring in: one long zigzag, not quite inside the lines.
  const scribble = (x, y, w, h, col, gap = 9, thick = 8) => {
    const pts = [];
    for (let i = 0; i <= w / gap; i++) pts.push([x + i * gap + rnd() * 4, i % 2 ? y + h + rnd() * 9 : y + rnd() * 9]);
    c.strokeStyle = col;
    c.globalAlpha = 0.72;
    c.lineWidth = thick;
    c.beginPath();
    pts.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a, b));
    c.stroke();
    c.globalAlpha = 1;
  };
  const blob = (x, y, r, col, ry = r) => {
    c.save();
    c.beginPath();
    c.ellipse(x, y, r, ry, 0, 0, 7);
    c.clip();
    scribble(x - r, y - ry, r * 2, ry * 2, col, 6, 8);
    c.restore();
    line(loop(x, y, r, ry), col, 6);
  };

  function person(x, y, s, look) {
    const skin = SKINS[look.skin];
    const top = COLORS[look.top] === '#f4f1ea' ? '#b9b4a6' : COLORS[look.top];
    const low = COLORS[look.bottom] === '#f4f1ea' ? '#b9b4a6' : COLORS[look.bottom];
    line([[x - 12 * s, y - 45 * s], [x - 15 * s, y]], skin, 8 * s);
    line([[x + 12 * s, y - 45 * s], [x + 15 * s, y]], skin, 8 * s);
    line([[x - 18 * s, y - 95 * s], [x - 52 * s, y - 122 * s]], skin, 8 * s);
    line([[x + 18 * s, y - 95 * s], [x + 52 * s, y - 118 * s]], skin, 8 * s);
    if (look.outfit === 'dress') {
      for (let i = 0; i < 7; i++) line([[x - 10 * s + i * 3.4 * s, y - 108 * s], [x - 36 * s + i * 12 * s, y - 38 * s]], top, 11 * s);
    } else {
      scribble(x - 21 * s, y - 108 * s, 42 * s, 42 * s, look.outfit === 'dino' ? GREEN : top, 7 * s, 9 * s);
      scribble(x - 21 * s, y - 64 * s, 42 * s, 24 * s, look.outfit === 'dino' ? GREEN : low, 7 * s, 9 * s);
    }
    blob(x, y - 142 * s, 34 * s, skin);
    const hair = HAIRS[look.hair];
    for (let i = 0; i < 9; i++) line([[x - 32 * s + i * 8 * s, y - 154 * s], [x - 26 * s + i * 6.5 * s, y - (178 + (i % 2) * 7) * s]], hair, 9 * s);
    if (['pigtails', 'bob', 'pony'].includes(look.style)) for (const q of [-1, 1]) line([[x + q * 34 * s, y - 158 * s], [x + q * 52 * s, y - 135 * s], [x + q * 44 * s, y - 110 * s]], hair, 13 * s);
    for (const q of [-1, 1]) {
      c.fillStyle = '#2b2a55';
      c.beginPath();
      c.arc(x + q * 12 * s, y - 145 * s, 4.5 * s, 0, 7);
      c.fill();
    }
    line(loop(x, y - 138 * s, 15 * s, 14 * s, 0.4, 2.7), RED, 4.5 * s);
  }

  const has = (w) => d.did.includes(w);
  // Sky, sun, ground, house: always there
  scribble(0, 6, 800, 34, '#8ecbf0', 15, 13);
  scribble(0, 548, 800, 40, GREEN, 9, 11);
  blob(710, 92, 44, SUN);
  for (let i = 0; i < 11; i++) line([[710 + Math.cos(i * 0.57) * 58, 92 + Math.sin(i * 0.57) * 58], [710 + Math.cos(i * 0.57) * 84, 92 + Math.sin(i * 0.57) * 84]], SUN, 7);
  line([[60, 548], [60, 330], [250, 330], [250, 548]], BLUE, 9);
  scribble(66, 338, 180, 200, '#9fd8e6', 13, 11);
  line([[35, 335], [155, 225], [278, 335], [35, 335]], RED, 10);
  for (let i = 0; i < 6; i++) line([[78 + i * 28, 325], [155, 245]], RED, 11);
  line([[135, 548], [135, 455], [182, 455], [182, 548]], BROWN, 9);
  line([[84, 372], [122, 372], [122, 410], [84, 410], [84, 372], [103, 372], [103, 410]], '#2b2a55', 5);
  if (d.rain || has('puddle')) {
    for (const x of [360, 470]) blob(x, 82 + (x % 3) * 9, 48, '#9aa7b8', 25);
    for (let i = 0; i < 16; i++) line([[320 + (i % 8) * 27, 126 + (i >> 3) * 48], [314 + (i % 8) * 27, 150 + (i >> 3) * 48]], BLUE, 5);
  }

  // Up to three highlights, across the lower right
  const parts = {
    swing: (x) => (line([[x - 48, 545], [x - 25, 375], [x + 55, 375], [x + 78, 545]], BROWN, 9), line([[x, 378], [x - 14, 492]], '#2b2a55', 4), line([[x + 32, 378], [x + 18, 492]], '#2b2a55', 4), line([[x - 22, 493], [x + 26, 493]], RED, 10)),
    castle: (x) => (scribble(x - 48, 488, 100, 58, '#e2b65c', 8, 10), scribble(x - 18, 440, 40, 50, '#e2b65c', 8, 10), line([[x, 440], [x, 400], [x + 27, 411], [x, 422]], RED, 6)),
    fort: (x) => (line([[x - 62, 548], [x, 430], [x + 62, 548]], RED, 10), scribble(x - 26, 482, 54, 62, SUN, 9, 10), line([[x, 430], [x, 548]], RED, 5)),
    lavaWin: (x) => (scribble(x - 65, 508, 130, 40, '#f26a1b', 8, 11), line([[x - 34, 502], [x - 34, 462], [x + 34, 462], [x + 34, 502]], BROWN, 9), [0, 1, 2].map((i) => line([[x - 36 + i * 36, 420], [x - 36 + i * 36, 442]], SUN, 9))),
    trampoline: (x) => (line(loop(x, 508, 66, 13), BLUE, 9), line([[x - 52, 515], [x - 52, 548]], BROWN), line([[x + 52, 515], [x + 52, 548]], BROWN), line([[x, 490], [x, 420], [x - 15, 440], [x, 420], [x + 15, 440]], RED, 6)),
    puddle: (x) => (blob(x, 548, 66, BLUE, 17), [-1, 0, 1].map((i) => line([[x + i * 32, 522], [x + i * 47, 488]], BLUE, 6))),
    fetch: (x) => (dog(x), blob(x + 74, 450, 14, RED)),
    dog: (x) => dog(x),
    feed: (x) => (dog(x), line([[x + 55, 530], [x + 62, 548], [x + 92, 548], [x + 99, 530], [x + 55, 530]], RED, 7)),
    mango: (x) => (line([[x, 548], [x, 430]], BROWN, 16), blob(x, 392, 62, GREEN, 46), [[-25, 398], [18, 412], [24, 376]].map(([a, b]) => blob(x + a, b, 10, SUN))),
    blocks: (x) => [RED, SUN, BLUE, GREEN].forEach((col, i) => scribble(x - 21, 508 - i * 41, 42, 36, col, 7, 8)),
    piano: (x) => (line([[x - 56, 548], [x - 56, 462], [x + 56, 462], [x + 56, 548]], RED, 9), [0, 1, 2, 3, 4].map((i) => line([[x - 40 + i * 20, 470], [x - 40 + i * 20, 500]], '#2b2a55', 6)), line([[x + 10, 442], [x + 10, 402], [x + 27, 410]], '#2b2a55', 6)),
    plants: (x) => [-36, 0, 36].forEach((a) => (line([[x + a, 548], [x + a, 462]], GREEN, 8), blob(x + a, 454, 14, RED))),
    cookie: (x) => (blob(x, 495, 38, '#c98a3c'), [[-13, -9], [12, -5], [0, 13]].map(([a, b]) => blob(x + a, 495 + b, 4, BROWN))),
    kite: (x) => (line([[x, 540], [x - 20, 470], [x + 8, 400]], '#2b2a55', 4), scribble(x - 22, 330, 60, 60, RED, 8, 9), line([[x + 8, 310], [x + 45, 355], [x + 8, 402], [x - 29, 355], [x + 8, 310]], BLUE, 7)),
    fish: (x) => (blob(x, 480, 46, SUN, 26), line([[x + 42, 480], [x + 72, 456], [x + 72, 506], [x + 42, 480]], SUN, 9), blob(x - 24, 474, 4, '#2b2a55'), line([[x - 70, 535], [x - 35, 525], [x, 535], [x + 35, 525], [x + 70, 535]], BLUE, 7)),
    bike: (x) => (line(loop(x - 40, 520, 28), '#2b2a55', 6), line(loop(x + 40, 520, 28), '#2b2a55', 6), line([[x - 40, 520], [x - 12, 470], [x + 28, 470], [x + 40, 520], [x, 520], [x - 12, 470]], RED, 8), line([[x + 28, 470], [x + 22, 448], [x + 40, 446]], '#2b2a55', 6)),
    basket: (x) => (line([[x + 30, 548], [x + 30, 370]], BROWN, 9), line([[x - 24, 360], [x + 36, 360], [x + 36, 415], [x - 24, 415], [x - 24, 360]], BLUE, 7), blob(x - 34, 402, 16, '#f2801d')),
    dance: (x) => [[0, 380, RED], [-42, 440, SUN], [40, 450, BLUE]].forEach(([a, b, col]) => [0, 1, 2, 3, 4, 5].forEach((i) => line([[x + a + Math.cos(i * 1.05) * 9, b + Math.sin(i * 1.05) * 9], [x + a + Math.cos(i * 1.05) * 32, b + Math.sin(i * 1.05) * 32]], col, 7))),
    bug: (x) => [-1, 1].forEach((q) => (blob(x + q * 24, 430, 22, '#ee7fae', 28), blob(x + q * 18, 472, 15, SUN, 17), line([[x, 420], [x, 490]], '#2b2a55', 7))),
    icecream: (x) => (line([[x - 24, 470], [x, 546], [x + 24, 470], [x - 24, 470]], '#c98a3c', 9), blob(x, 445, 30, '#9b6fd0')),
    ducks: (x) => [[-22, 520, 1], [38, 480, 0.7]].forEach(([a, b, q]) => (blob(x + a, b, 34 * q, SUN, 20 * q), blob(x + a + 26 * q, b - 26 * q, 16 * q, SUN), line([[x + a + 40 * q, b - 26 * q], [x + a + 56 * q, b - 22 * q]], '#f2801d', 8))),
    slide: (x) => (line([[x - 50, 548], [x - 50, 420], [x - 20, 420], [x + 30, 535], [x + 66, 540]], RED, 10), [0, 1, 2].map((i) => line([[x - 66, 520 - i * 34], [x - 50, 520 - i * 34]], BROWN, 6))),
    treasure: (x) => (scribble(x - 45, 480, 90, 62, BROWN, 8, 10), line([[x - 48, 480], [x - 40, 450], [x + 40, 450], [x + 48, 480], [x - 48, 480]], SUN, 8), [[-20, 440], [4, 428], [24, 440]].map(([a, b]) => blob(x + a, b, 9, SUN))),
    carabao: (x) => (blob(x, 480, 56, '#6b6570', 32), blob(x + 58, 458, 24, '#6b6570'), line([[x + 48, 438], [x + 34, 410], [x + 58, 420]], BROWN, 8), line([[x + 70, 438], [x + 90, 412], [x + 68, 420]], BROWN, 8), [-36, -14, 16, 36].map((a) => line([[x + a, 505], [x + a, 548]], '#6b6570', 12))),
    treehouse: (x) => (line([[x, 548], [x, 440]], BROWN, 18), scribble(x - 40, 380, 80, 62, SUN, 8, 9), line([[x - 52, 382], [x, 335], [x + 52, 382]], RED, 10), line([[x + 24, 548], [x + 24, 442]], BROWN, 5), line([[x + 40, 548], [x + 40, 442]], BROWN, 5)),
    stargaze: (x) => [[0, 380], [-40, 430], [38, 440], [4, 480]].forEach(([a, b]) => line([[x + a, b - 18], [x + a + 11, b + 15], [x + a - 17, b - 6], [x + a + 17, b - 6], [x + a - 11, b + 15], [x + a, b - 18]], SUN, 6)),
    heart: (x) => line([[x, 520], [x - 40, 475], [x - 27, 445], [x, 465], [x + 27, 445], [x + 40, 475], [x, 520]], '#e0569a', 11),
  };
  Object.assign(parts, { gift: parts.mango, lava: parts.lavaWin, dogWalk: parts.dog, firefly: parts.bug, tagWin: parts.dance, race: parts.bike, ramp: parts.bike, trick: parts.bike, pot: parts.dance, seekWin: parts.dance });
  function dog(x) {
    blob(x, 498, 40, '#d9a05b', 23);
    blob(x + 40, 468, 23, '#d9a05b');
    for (const a of [-26, -9, 13, 28]) line([[x + a, 516], [x + a, 548]], '#d9a05b', 9);
    line([[x - 38, 490], [x - 60, 462]], '#d9a05b', 9);
    line([[x + 27, 455], [x + 22, 482]], BROWN, 10);
    blob(x + 48, 464, 3, '#2b2a55');
  }
  const used = new Set();
  let slot = 0;
  for (const w of highlights(d, 12)) {
    const p = parts[w] || parts.heart;
    if (used.has(p) || slot > 1) continue;
    used.add(p);
    p([590, 722][slot]);
    slot += 1;
  }
  person(365, 552, 1.02, d.look);
  person(468, 552, 1.42, { skin: d.look.skin, hair: d.look.hair, style: d.look.parent === 'Nanay' ? 'bob' : 'short', outfit: d.look.parent === 'Nanay' ? 'dress' : 'shorts', top: d.look.parent === 'Nanay' ? 5 : 3, bottom: 7 });
  line([[415, 318], [408, 306], [416, 300], [421, 308], [428, 300], [434, 308], [415, 326]], '#e0569a', 6);
}
