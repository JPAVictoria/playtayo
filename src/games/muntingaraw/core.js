import { STICKERS, UNLOCKS } from './constants.js';
import { neighbor } from './neighbors.js';
import { play } from './audio.js';

// Small helpers shared by the house and the street.
export const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
export const near = (a, x, z) => Math.hypot(a.x - x, a.z - z);
export const val = (v, g) => (typeof v === 'function' ? v(g) : v);
export const clamp = (v) => Math.min(100, Math.max(0, v));

/** who: left out for the parent, or a neighbor's id. */
export function say(g, text, secs = 4, who = null) {
  g.say = { text, t: secs, who };
}
export function note(g, text, secs = 3.5) {
  // Several things can happen at once: let each be read before the next replaces it.
  if (g.note && g.note.age < 1.8 && g.note.text !== text) g.waiting = [...g.waiting, { text, t: secs, age: 0 }].slice(-3);
  else g.note = { text, t: secs, age: 0 };
}
export function stepWords(g, dt) {
  if (g.say && (g.say.t -= dt) <= 0) g.say = null;
  if (!g.note) return;
  g.note.t -= dt;
  g.note.age += dt;
  if (g.note.t <= 0 || (g.waiting.length && g.note.age > 1.8)) g.note = g.waiting.shift() || null;
}
export function fx(g, type, x, y, z) {
  g.events.push({ type, x, y, z });
}
export function star(g, n = 1) {
  const before = g.stars;
  g.stars += n;
  play('star');
  fx(g, 'star', g.kid.x, g.kid.y + 1.4, g.kid.z);
  const won = UNLOCKS.find((u) => u.stars > before && u.stars <= g.stars);
  if (won) note(g, `${g.stars} stars! You unlocked ${won.name}.`, 7);
}
export function give(g, needs, k = 1) {
  for (const [id, v] of Object.entries(needs)) g.needs[id] = clamp(g.needs[id] + v * k);
}

// ---- Friendship: 4 points to a heart, 5 hearts at most ----

export const hearts = (g, id) => Math.min(5, Math.floor((g.friends[id] || 0) / 4));
export function befriend(g, id, points) {
  const before = hearts(g, id);
  g.friends[id] = Math.min(20, (g.friends[id] || 0) + points);
  const now = hearts(g, id);
  if (now === before) return;
  play('hug');
  const n = g.people.find((p) => p.id === id);
  fx(g, 'heart', n.x, 1.7, n.z);
  if (now === 5) {
    g.coins += 30;
    note(g, `${neighbor(id).name} is your best friend! They gave you 30 pesos.`, 6);
    count(g, 'best');
  } else note(g, `You and ${neighbor(id).name}: ${now} ${now === 1 ? 'heart' : 'hearts'}.`, 4);
}

// ---- What the child has done ----

/** Adds to the lifetime tally, and hands out any sticker it earns. */
export function count(g, what, n = 1) {
  g.tally[what] = (g.tally[what] || 0) + n;
  for (const s of STICKERS) {
    if (g.stickers.includes(s.id) || g.tally[s.need[0]] < s.need[1] || s.need[0] !== what) continue;
    g.stickers.push(s.id);
    g.coins += 5;
    note(g, `New sticker: ${s.name}! And 5 pesos.`, 5);
    play('spark');
  }
}

export function did(g, what) {
  if (!g.did.includes(what)) g.did.push(what);
  count(g, what);
  const r = g.request;
  if (r && r.did === what) {
    r.count += 1;
    if (r.count >= (r.n || 1)) {
      g.request = null;
      g.nextRequest = 22;
      say(g, pickOne(['Very good! Here is a star.', `Thank you, ${g.look.name}!`, 'Wow, what a big help!', 'I am so proud of you!']));
      give(g, { love: 10 });
      g.coins += 10;
      star(g);
    }
  }
  const f = g.favor;
  if (f && f.did === what) {
    f.count += 1;
    if (f.count >= (f.n || 1)) {
      g.favor = null;
      g.coins += 15;
      note(g, `Favor done for ${neighbor(f.who).name}! 15 pesos and a star.`, 5);
      give(g, { love: 8 });
      star(g);
      befriend(g, f.who, 3);
      count(g, 'favor');
    }
  }
}

// ---- Doing something in one place ----

export function begins(g, act) {
  const c = g.kid;
  c.act = { t: 0, total: 0, beat: 0, from: [c.x, c.y, c.z], ...act };
  c.vx = c.vy = c.vz = 0;
}
export function stopAct(g, done = false) {
  const c = g.kid;
  const a = c.act;
  if (!a) return;
  if (a.loop && a.t > 2.5 && !a.counted && a.thing?.did) did(g, val(a.thing.did, g));
  [c.x, c.y, c.z] = done && a.thing?.end ? [a.thing.end[0], a.thing.end[2] || 0, a.thing.end[1]] : a.from;
  c.act = null;
  c.swing = null;
  g.mini = null;
}
