import { BAG, BUGS, FISH, PAINTS, SHOP, TOOLS, isFiesta } from './constants.js';
import { BIKE_HOME, BOXES, CAT_SPOTS, HIDING, HOOP, NODES, POT, RACE, RACE_START, ROAD, TREASURES, TOWN, inPond, indoors, nearestNode, route } from './layout.js';
import { FAVORS, NEIGHBORS, PARTY, neighbor } from './neighbors.js';
import { move, turnTo } from './physics.js';
import { befriend, begins, count, did, fx, give, hearts, near, note, pickOne, say, star, stopAct } from './core.js';
import { play } from './audio.js';

// Life on the street: neighbors, talking, the store, games, bugs, the cat and the traffic.

export function startTown(g) {
  g.party = false;
  g.people = NEIGHBORS.map((n) => {
    const p = { id: n.id, x: 0, z: 0, y: 0, yaw: 0, node: '', path: [], pose: 'idle', speed: 0, stride: 0, out: true, plan: null, greeted: false };
    place(p, planFor(g, n));
    return p;
  });
  g.favor = null;
  g.asked = []; // favors already offered today
  g.gifted = [];
  g.talked = [];
  g.talk = null;
  g.shop = null;
  g.mini = null;
  g.game = null; // tag or hide and seek
  g.shot = null;
  g.washed = false;
  g.coraWatered = false;
  g.eggs = 3;
  g.flowers = 5;
  g.balloon = false;
  g.tool = null;
  g.flown = 0;
  g.nextBoom = 0;
  g.riding = false;
  g.bike = { x: BIKE_HOME[0], z: BIKE_HOME[1], yaw: Math.PI / 2 };
  g.cat = { x: -21.9, z: 14.3, yaw: 0.4, lost: false, happy: 0 };
  g.cars = [
    { kind: 'jeep', x: -95, z: 23.2, dir: 1, top: 8.5, v: 8.5, wait: 4, honk: 0 },
    { kind: 'trike', x: 110, z: 20.4, dir: -1, top: 5.5, v: 5.5, wait: 16, honk: 0 },
  ];
  const homes = [[-13, 9], [4, 12.5], [12, -1.5], [49.5, 12.6], [53.4, 12.6], [51, 15.4], [-39, 6], [-36, 9.5], [22, 3], [-28, 13]];
  g.bugs = homes.map(([x, z], i) => ({ x, z, homeX: x, homeZ: z, y: 0.9, i, kind: kindFor(i), gone: 0 }));
  g.trail = [];
  const [tx, tz] = pickOne(TREASURES);
  g.treasure = { x: tx, z: tz, found: false, sniff: 0 };
  g.race = null;
  g.potBroken = false;
}

// ---- Neighbors going about their day ----

function planFor(g, n) {
  if (g.party) return { node: 'pgIn', pose: 'dance', yaw: 0, seat: PARTY[n.id] };
  const slot = n.day.filter((d) => d[0] <= g.hour).at(-1) || n.day[0];
  const [, node, pose, yaw = 0, seat] = slot;
  if (g.rain > 0.3 && !n.keeps && !n.cart) {
    const door = n.day.find((d) => d[2] === 'in')[1];
    return { node: door, pose: 'in', yaw: 0 };
  }
  return { node, pose, yaw, seat };
}
const same = (a, b) => a && a.node === b.node && a.pose === b.pose && a.seat === b.seat;
function settle(p, plan) {
  p.pose = plan.pose;
  p.out = plan.pose !== 'in';
  if (plan.seat) [p.x, p.y, p.z] = plan.seat;
}
function place(p, plan) {
  p.plan = plan;
  p.node = plan.node;
  p.path = [];
  [p.x, p.z] = NODES[plan.node];
  p.yaw = plan.seat ? plan.seat[3] : plan.yaw;
  p.y = 0;
  settle(p, plan);
}

function stepPerson(g, p, dt) {
  const n = neighbor(p.id);
  const c = g.kid;
  if (g.game?.who.includes(p.id)) return;
  const plan = planFor(g, n);
  if (!same(p.plan, plan)) {
    p.plan = plan;
    p.path = route(p.node, plan.node);
    p.out = true;
    p.y = 0;
  }
  if (p.path.length) {
    const [tx, tz] = NODES[p.path[0]];
    const d = near(p, tx, tz);
    const s = Math.min(d, (n.cart ? 0.95 : n.kid ? 2.2 : 1.4) * dt);
    if (d > 1e-4) {
      p.x += ((tx - p.x) / d) * s;
      p.z += ((tz - p.z) / d) * s;
      p.yaw = turnTo(p.yaw, Math.atan2(tx - p.x, tz - p.z), 1 - Math.exp(-dt * 7));
    }
    p.speed = s / dt;
    p.stride += s / (n.kid ? 0.9 : 1.25);
    p.pose = n.cart ? 'push' : 'walk';
    if (d < 0.03) {
      p.node = p.path.shift();
      if (!p.path.length) settle(p, plan);
    }
  } else {
    p.speed = 0;
    const face = p.out && !plan.seat && ['idle', 'wave', 'dance', 'push'].includes(p.pose) && near(p, c.x, c.z) < 2.6;
    p.yaw = turnTo(p.yaw, face ? Math.atan2(c.x - p.x, c.z - p.z) : plan.seat ? plan.seat[3] : plan.yaw, 1 - Math.exp(-dt * 5));
  }
  if (p.out && !p.greeted && !g.say && !g.ending && !indoors(c.x, c.z) && near(p, c.x, c.z) < 4) {
    p.greeted = true;
    say(g, n.cart ? (g.hour < 12 ? 'Tahooooo! Warm taho!' : 'Ice cream! Ding ding ding!') : pickOne([`Hi, ${g.look.name}!`, `Look who it is! ${g.look.name}!`, 'Hello there, little one!'].slice(0, n.kid ? 2 : 3)), 3, p.id);
    play(n.cart ? 'bell' : 'hello');
  }
}

// ---- Talking ----

export function talkTo(g, p) {
  const n = neighbor(p.id);
  const c = g.kid;
  if (!p.plan?.seat || p.path.length) p.yaw = Math.atan2(c.x - p.x, c.z - p.z);
  c.yaw = Math.atan2(p.x - c.x, p.z - c.z);
  c.vx = c.vz = 0;
  c.speed = 0;
  g.screen = 'talk';
  g.say = null;
  p.greeted = true;
  if (!g.talked.includes(p.id)) {
    if (!g.tally[`met:${p.id}`]) {
      g.tally[`met:${p.id}`] = 1;
      count(g, 'met');
    }
    g.talked.push(p.id);
    befriend(g, p.id, 1);
    give(g, { love: 6 });
    did(g, 'neighbor');
  }
  g.talk = { who: p.id, said: 0, text: '', options: [] };
  line(g, n);
  options(g, n);
  play('hello');
}
function line(g, n) {
  const pool = hearts(g, n.id) >= 3 ? [...n.lines, ...n.close, ...n.close] : n.lines;
  let text = pickOne(pool);
  while (text === g.talk.text) text = pickOne(pool);
  g.talk.text = text;
}
export function closeTalk(g) {
  g.talk = null;
  g.shop = null;
  g.screen = 'play';
  g.input.held.clear();
}
export function choose(g, i) {
  const o = g.talk?.options[i];
  if (!o) return;
  o.run();
  if (g.talk && g.screen === 'talk' && !o.keep) options(g, neighbor(g.talk.who));
}

/** What someone could ask for right now. One favor each a day. */
export function favorsFrom(g, id) {
  const all = FAVORS.filter((f) => f.who === id);
  return all.some((f) => g.asked.includes(f.id)) ? [] : all.filter((f) => !f.can || f.can(g));
}
const stockOf = (g, id) => (id === 'nena' ? 'nena' : id === 'tonyo' ? (g.hour < 12 ? 'taho' : 'cream') : null);

function options(g, n) {
  const t = g.talk;
  const list = [];
  const f = g.favor;
  if (f?.to === n.id && f.did === 'deliver') {
    list.push({ label: `Hand over ${f.item}`, run: () => {
      t.text = pickOne(['For me? You carried it all this way!', 'Oh, thank you! What a strong helper.', 'I was waiting for this. You are the best!']);
      befriend(g, n.id, 1);
      did(g, 'deliver');
    } });
  }
  if (stockOf(g, n.id)) {
    list.push({ label: 'Buy something', run: () => {
      g.shop = stockOf(g, n.id);
      g.screen = 'shop';
    } });
  }
  const can = favorsFrom(g, n.id);
  const ask = can[g.day % can.length];
  if (ask && !f) {
    list.push({ label: 'Can I help with something?', keep: true, run: () => {
      t.text = ask.ask;
      t.options = [
        { label: 'Yes, I can do it!', run: () => {
          g.asked.push(ask.id);
          g.favor = { ...ask, count: 0 };
          t.text = pickOne(['You are an angel!', 'Thank you, thank you!', 'I knew I could count on you.']);
          if (ask.lost) loseCat(g);
          play('bell');
        } },
        { label: 'Not right now', run: () => (t.text = 'That is okay. Come back any time.') },
      ];
    } });
  }
  if (n.stories) {
    list.push({ label: 'Tell me a story', run: () => {
      t.text = n.stories[(g.day + (g.tally.story || 0)) % n.stories.length];
      give(g, { fun: 8, love: 5 });
      did(g, 'story');
      play('page');
    } });
  }
  if (n.play && !g.rain && !g.party) {
    list.push({ label: n.play === 'tag' ? "Let's play tag!" : "Let's play hide and seek!", run: () => {
      if (g.hour > 17.9) t.text = 'It is almost dark. Tomorrow, okay?';
      else startGame(g, n.play);
    } });
  }
  if (!g.gifted.includes(n.id)) {
    const present = (label, likes, take) => list.push({ label, run: () => {
      take();
      g.gifted.push(n.id);
      t.text = likes ? 'My favorite! How did you know?' : pickOne(['For me? How sweet!', 'You are too kind. Thank you!']);
      befriend(g, n.id, likes ? 4 : 2);
      give(g, { love: 12 });
      did(g, 'present');
    } });
    for (const [id, name] of Object.entries(BAG)) if (g.bag[id]) present(`Give a ${name}`, n.likes === id, () => (g.bag[id] -= 1));
    if (g.kid.hold?.kind === 'mango') present('Give the mango', false, () => (g.kid.hold = null));
  }
  list.push({ label: 'Chat', run: () => {
    line(g, n);
    t.said += 1;
    if (t.said < 4) give(g, { love: 1.5, fun: 1 });
  } });
  list.push({ label: 'Bye!', run: () => closeTalk(g) });
  t.options = list;
}

// ---- The store ----

export function shelf(g) {
  if (!g.shop) return [];
  const list = SHOP[g.shop].filter((o) => !(o.kind === 'toy' && g.owned[o.id]) && !(o.id === 'balloon' && g.balloon));
  if (g.shop === 'nena' && g.request?.id === 'errand' && !g.bag.errand) list.unshift({ id: 'errand', name: `Eggs for ${g.look.parent}`, price: 0, kind: 'bag', about: 'Already paid for' });
  return list;
}
export function buy(g, id) {
  const o = shelf(g).find((q) => q.id === id);
  if (!o || g.coins < o.price) return;
  g.coins -= o.price;
  play('coin');
  if (g.shop !== 'nena') count(g, 'vendor');
  if (o.kind === 'eat') {
    did(g, g.shop === 'cream' ? 'icecream' : 'treat');
    closeTalk(g);
    const c = g.kid;
    begins(g, { id: 'treat', pose: 'eat', time: 3.2, give: o.give, sound: 'munch', food: o.id, spot: [c.x, c.y, c.z, c.yaw] });
    return;
  }
  if (o.kind === 'paint') {
    g.paint = (g.paint + 1) % PAINTS.length;
    note(g, 'Splash! Your bicycle has a new color.');
  } else if (o.kind === 'bag') {
    g.bag[id] = (g.bag[id] || 0) + 1;
    note(g, id === 'errand' ? `Now bring the eggs home to ${g.look.parent}.` : `You have ${g.bag[id]} pandesal. Give it to someone nice.`);
  } else if (o.kind === 'day') {
    g.balloon = true;
    give(g, { fun: 15 });
  } else {
    g.owned[id] = true;
    give(g, { fun: 25 });
    if (TOOLS[id]) {
      g.tool = id;
      note(g, `Press Q to take out your ${TOOLS[id]} or put it away.`, 6);
    } else if (['rug', 'lights', 'tank'].includes(id)) {
      note(g, 'Look in your bedroom when you get home!', 5);
      count(g, 'decor');
    } else note(g, 'It is on your bicycle already!', 4);
    play('star');
  }
}
export const backToTalk = (g) => {
  g.shop = null;
  g.screen = 'talk';
  options(g, neighbor(g.talk.who));
};

// ---- Toys you carry ----

export function nextTool(g) {
  const list = [null, ...Object.keys(TOOLS).filter((id) => g.owned[id])];
  if (list.length === 1) return note(g, "You have no toys to take out yet. Try Aling Nena's store.");
  g.tool = list[(list.indexOf(g.tool) + 1) % list.length];
  play('cloth');
  return note(g, g.tool ? `You took out the ${TOOLS[g.tool]}.` : 'Everything back in your pocket.', 2);
}
/** What E does with the toy in hand, when nothing else is close. */
export function toolTarget(g) {
  const c = g.kid;
  if (g.tool === 'net' && !indoors(c.x, c.z)) return { label: 'Swing the net', run: swing };
  if (g.tool === 'wand') {
    return { label: 'Blow bubbles', quiet: true, run: () => begins(g, { id: 'wand', did: 'bubbles', pose: 'blow', time: 2, give: { fun: 7 }, sound: 'blow', spot: [c.x, c.y, c.z, c.yaw] }) };
  }
  return null;
}
function swing(g) {
  const c = g.kid;
  const [x, z] = [c.x + Math.sin(c.yaw) * 0.7, c.z + Math.cos(c.yaw) * 0.7];
  begins(g, { id: 'net', pose: 'swat', time: 0.55, spot: [c.x, c.y, c.z, c.yaw] });
  play('whoosh');
  const b = g.bugs.filter((q) => !q.gone).sort((p, q) => near(p, x, z) - near(q, x, z))[0];
  if (!b || near(b, x, z) > 1.05) return;
  const kind = BUGS[b.kind];
  b.gone = 25;
  fx(g, 'spark', b.x, b.y, b.z);
  play('spark');
  give(g, { fun: 12 });
  const fresh = !g.caught[kind.id];
  g.caught[kind.id] = (g.caught[kind.id] || 0) + 1;
  note(g, fresh ? `A ${kind.name}! That is a new one. Bye bye, bug!` : `Another ${kind.name}! Bye bye, bug!`, 3);
  if (fresh) count(g, 'bugKind');
  did(g, kind.night ? 'firefly' : 'bug');
}
const kindFor = (i) => (i === 6 ? 4 : i % 4);
function stepBugs(g, dt) {
  const night = g.hour > 18.4;
  for (const b of g.bugs) {
    b.gone = Math.max(0, b.gone - dt);
    if (g.rain > 0.3 && !b.gone) b.gone = 3;
    b.kind = night ? 5 : kindFor(b.i);
    // They wander, and drift away from a child who runs at them.
    const t = g.time * (night ? 0.35 : 0.6) + b.i * 9;
    const tx = b.homeX + Math.sin(t) * 1.8 + Math.sin(t * 2.3) * 0.6;
    const tz = b.homeZ + Math.cos(t * 0.8) * 1.5 + Math.sin(t * 1.9) * 0.5;
    const d = near(b, g.kid.x, g.kid.z);
    const shy = d < 1.8 && (g.kid.speed || 0) > 3 ? 2.2 : 0;
    b.x += (tx - b.x) * dt * 1.5 + ((b.x - g.kid.x) / (d || 1)) * shy * dt;
    b.z += (tz - b.z) * dt * 1.5 + ((b.z - g.kid.z) / (d || 1)) * shy * dt;
    b.y = 0.85 + Math.sin(t * 5) * 0.2;
  }
}

// ---- The cat ----

function loseCat(g) {
  const far = CAT_SPOTS.filter(([x, z]) => near(g.kid, x, z) > 9);
  [g.cat.x, g.cat.z] = pickOne(far);
  g.cat.lost = true;
}
export function petCat(g) {
  const { cat, kid: c } = g;
  cat.happy = 4;
  begins(g, { id: 'cat', did: 'cat', pose: 'pet', time: 2.2, give: { love: 14, fun: 6 }, sound: 'meow', spot: [c.x, c.y, c.z, Math.atan2(cat.x - c.x, cat.z - c.z)] });
}

// ---- Buried treasure, a new one each day ----

export function dig(g) {
  const { x, z } = g.treasure;
  const c = g.kid;
  begins(g, { id: 'dig', did: 'treasure', pose: 'floor', time: 2.8, give: { fun: 24, clean: -12 }, sound: 'sand', spot: [c.x, c.y, c.z, Math.atan2(x - c.x, z - c.z)] });
}
export function openTreasure(g) {
  g.treasure.found = true;
  const coins = 20 + Math.floor(Math.random() * 5) * 5;
  g.coins += coins;
  fx(g, 'spark', g.treasure.x, 0.4, g.treasure.z);
  play('star');
  note(g, `Treasure! ${coins} pesos and ${pickOne(['a shiny button', 'a pirate marble', 'half a sea shell', 'a very old spoon', 'a tiny robot arm'])}.`, 5);
}
function stepTreasure(g, dt) {
  const t = g.treasure;
  t.sniff = Math.max(0, t.sniff - dt);
  if (t.found || t.sniff || !g.dog.heel || near(g.dog, t.x, t.z) > 9) return;
  t.sniff = 9;
  g.dog.happy = 3;
  play('bark');
  const [dx, dz] = [t.x - g.kid.x, t.z - g.kid.z];
  const side = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'east' : 'west') : dz > 0 ? 'south' : 'north';
  note(g, near(g.kid, t.x, t.z) < 2 ? 'Pandesal says: right HERE!' : `Pandesal smells something to the ${side}!`);
}

// ---- The bicycle race around the block ----

export function raceTarget(g) {
  if (g.race || near(g.kid, ...RACE_START) > 2) return null;
  return { label: 'Start the bicycle race', run: () => {
    g.race = { i: 0, t: 0, count: 3 };
    Object.assign(g.kid, { x: RACE_START[0], z: RACE_START[1], yaw: Math.PI / 2, vx: 0, vz: 0 });
    note(g, 'Ride through every ring. Hold Shift to go fast!', 3);
  } };
}
function stepRace(g, dt) {
  const r = g.race;
  if (!r) return;
  if (r.count > 0) {
    const before = Math.ceil(r.count);
    r.count -= dt;
    if (Math.ceil(r.count) !== before) play(r.count > 0 ? 'block' : 'ring');
    return;
  }
  r.t += dt;
  if (r.t > 150) {
    g.race = null;
    note(g, 'The race is over. Try again any time!');
    return;
  }
  if (near(g.kid, ...RACE[r.i]) > 1.9) return;
  fx(g, 'spark', g.kid.x, 1, g.kid.z);
  play('spark');
  r.i += 1;
  if (r.i < RACE.length) return;
  const secs = Math.round(r.t * 10) / 10;
  const best = !g.raceBest || secs < g.raceBest;
  if (best) g.raceBest = secs;
  g.race = null;
  note(g, `Finished in ${secs} seconds! ${best ? 'New best! 15 pesos.' : `Your best is ${g.raceBest}. 5 pesos.`}`, 6);
  g.coins += best ? 15 : 5;
  give(g, { fun: 25 });
  if (best) star(g);
  if (secs < 40) count(g, 'raceQuick');
  did(g, 'race');
}

// ---- Shooting hoops and fishing: Space at the right moment ----

export function startMini(g, kind) {
  if (kind === 'rope') g.mini = { kind, x: 0, jump: 0, made: 0 };
  else if (kind === 'pot') g.mini = { kind, made: 0, rest: 0 };
  else g.mini = kind === 'hoop' ? { kind, x: 0, t: 0, shots: 5, made: 0, rest: 0 } : { kind, state: 'wait', t: 2 + Math.random() * 4 };
}
export function miniPress(g) {
  const m = g.mini;
  const c = g.kid;
  if (m.kind === 'hoop') {
    if (m.rest > 0) return;
    const hit = Math.abs(m.x - 0.5) < 0.12;
    m.rest = 1.5;
    m.shots -= 1;
    g.shot = { t: 0, hit, from: [c.x, 1.25, c.z - 0.2], side: Math.sign(m.x - 0.5) };
    c.squash = 0.5;
    play('jump');
    return;
  }
  if (m.kind === 'rope') {
    if (m.jump > 0) return;
    m.jump = ROPE_AIR;
    play('jump');
    return;
  }
  if (m.kind === 'pot') {
    if (m.rest > 0) return;
    m.rest = 0.45;
    m.made += 1;
    play('block');
    fx(g, 'spark', POT[0], 1.5, POT[1]);
    if (m.made < 7) return;
    g.potBroken = true;
    g.coins += 20;
    play('crash');
    fx(g, 'crash', POT[0], 1.5, POT[1]);
    fx(g, 'crash', POT[0], 1.3, POT[1]);
    give(g, { fun: 25, food: 6 });
    stopAct(g);
    note(g, 'SMASH! Candy everywhere, and 20 pesos!', 5);
    did(g, 'pot');
    return;
  }
  if (m.state === 'bite') {
    let roll = Math.random() * 100;
    const f = FISH.find((q) => (roll -= q.odds) < 0) || FISH[0];
    g.fish[f.id] = (g.fish[f.id] || 0) + 1;
    fx(g, 'splash', c.x, 0.1, c.z - 1.6);
    play('splash');
    give(g, { fun: 14 });
    stopAct(g);
    if (f.id === 'boot') note(g, 'You caught... an old slipper! It smells amazing. (It does not.)', 5);
    else {
      g.bag.fish = (g.bag.fish || 0) + 1;
      note(g, `You caught a ${f.name}! It is in your bag.`, 5);
      did(g, 'fish');
      if (f.id === 'gold') {
        star(g);
        count(g, 'goldFish');
      }
    }
  } else {
    m.state = 'wait';
    m.t = 2.5 + Math.random() * 3;
    note(g, 'Shh! You scared it. Wait for the splash.', 2.5);
  }
}
const ROPE_AIR = 0.46; // seconds off the ground
function stepMini(g, dt) {
  const m = g.mini;
  if (!m) return;
  if (m.kind === 'pot') {
    m.rest = Math.max(0, m.rest - dt);
    return;
  }
  if (m.kind === 'rope') {
    m.jump = Math.max(0, m.jump - dt);
    g.kid.y = Math.sin((1 - m.jump / ROPE_AIR) * Math.PI) * 0.34 * (m.jump > 0 ? 1 : 0);
    m.x += dt * Math.min(1.15, 0.62 + m.made * 0.025);
    if (m.x < 1) return;
    // The rope reaches the feet.
    m.x -= 1;
    if (m.jump > 0) {
      m.made += 1;
      play('step');
      if (m.made === 10) count(g, 'ropeTen');
      return;
    }
    const { made } = m;
    const best = made > g.ropeBest;
    if (best) g.ropeBest = made;
    if (best && made >= 5) g.coins += 5;
    play('thud');
    stopAct(g);
    note(g, `${made} ${made === 1 ? 'jump' : 'jumps'}! ${best ? 'New best!' : `Your best is ${g.ropeBest}.`}`, 4);
    return;
  }
  if (m.kind === 'hoop') {
    m.rest = Math.max(0, m.rest - dt);
    if (!m.rest) {
      if (!m.shots) {
        const { made } = m;
        g.coins += made * 2;
        note(g, made ? `${made} out of 5! You won ${made * 2} pesos.` : 'So close! Try again.', 4);
        stopAct(g);
        return;
      }
      m.t += dt;
      m.x = 0.5 + Math.sin(m.t * (2.3 + (5 - m.shots) * 0.3)) * 0.5;
    }
    return;
  }
  m.t -= dt;
  if (m.t > 0) return;
  if (m.state === 'wait') {
    m.state = 'bite';
    m.t = 1.1;
    fx(g, 'splash', g.kid.x, 0.1, g.kid.z - 1.6);
    play('plop');
  } else {
    m.state = 'wait';
    m.t = 2 + Math.random() * 4;
    note(g, 'It got away!', 2);
  }
}
function stepShot(g, dt) {
  const s = g.shot;
  if (!s) return;
  const before = s.t;
  s.t += dt;
  if (before < 0.9 && s.t >= 0.9) {
    play(s.hit ? 'spark' : 'thud');
    if (s.hit) {
      if (g.mini) g.mini.made += 1;
      fx(g, 'spark', HOOP[0], HOOP[1], HOOP[2]);
      give(g, { fun: 6 });
      did(g, 'basket');
    }
  }
  if (s.t > 1.5) g.shot = null;
}
/** Where the basketball is during a shot. */
export function shotAt(s) {
  const k = Math.min(1, s.t / 0.9);
  const [x, y, z] = [HOOP[0] + (s.hit ? 0 : s.side * 0.42), HOOP[1] + 0.05, HOOP[2]];
  const drop = Math.max(0, s.t - 0.9);
  return [s.from[0] + (x - s.from[0]) * k + (s.hit ? 0 : s.side * drop * 1.5), Math.max(0.14, s.from[1] + (y - s.from[1]) * k + Math.sin(k * Math.PI) * 1.3 - drop * drop * 9), s.from[2] + (z - s.from[2]) * k + (s.hit ? 0 : drop * 1.6)];
}

// ---- Tag, and hide and seek ----

const GROUND = { x0: 18.8, x1: 34.4, z0: 3.2, z1: 17.2 };
function startGame(g, kind) {
  closeTalk(g);
  const who = ['bea', 'tonton'];
  g.game = { kind, who, t: kind === 'tag' ? 45 : 75, got: 0, need: kind === 'tag' ? 6 : 2, count: 3.5 };
  const spots = [...HIDING].sort(() => Math.random() - 0.5);
  who.forEach((id, i) => {
    const p = g.people.find((q) => q.id === id);
    Object.assign(p, { out: true, y: 0, vx: 0, vy: 0, vz: 0, ground: true, path: [], safe: 0, found: false, spot: spots[i], pose: 'idle', speed: 0, veer: Math.random() * 6 });
    if (kind === 'tag') [p.x, p.z] = i ? [27.4, 14.4] : [24.4, 14.6];
  });
  if (kind === 'tag') Object.assign(g.kid, { x: 26, y: 0, z: 15.6, yaw: Math.PI });
  note(g, kind === 'tag' ? 'You are it! Tag them 6 times.' : 'Close your eyes and count...', 3.4);
  play('bell');
}
export function endGame(g, text) {
  const m = g.game;
  for (const id of m.who) {
    const p = g.people.find((q) => q.id === id);
    p.node = nearestNode(p.x, p.z);
    p.plan = null; // makes them pick their day up again
    p.pose = 'idle';
    p.speed = 0;
  }
  g.game = null;
  if (text) note(g, text, 5);
}
function winGame(g, word, text) {
  const { who } = g.game;
  endGame(g, text);
  give(g, { fun: 30, love: 10 });
  g.coins += 10;
  star(g);
  who.forEach((id) => befriend(g, id, 2));
  did(g, word);
}
function stepGame(g, dt) {
  const m = g.game;
  if (!m) return;
  const c = g.kid;
  const kids = m.who.map((id) => g.people.find((q) => q.id === id));
  if (m.count > 0) {
    const before = m.count;
    m.count -= dt;
    if (Math.ceil(before) !== Math.ceil(m.count)) play('block');
    if (m.count <= 0) {
      play('spark');
      if (m.kind === 'seek') {
        kids.forEach((p) => {
          [p.x, p.z] = p.spot;
          p.pose = 'crouch';
        });
        note(g, 'Ready or not, here I come! Listen for giggles.', 4);
      }
    }
    return;
  }
  m.t -= dt;
  if (g.rain > 0.3) return endGame(g, "It's raining! Everybody run home!");
  if (m.t <= 0) return endGame(g, m.kind === 'tag' ? `Time is up! You tagged them ${m.got} times.` : 'You give up! They were hiding so well.');
  if (near(c, 27, 11) > 34) return endGame(g, 'You left the game.');
  give(g, { fun: 0.5 * dt });
  for (const p of kids) {
    const d = near(p, c.x, c.z);
    if (m.kind === 'seek') {
      if (p.found) {
        p.pose = 'dance';
        p.yaw = Math.atan2(c.x - p.x, c.z - p.z);
        continue;
      }
      p.safe -= dt;
      if (p.safe < 0) {
        p.safe = 2.5 + Math.random() * 2;
        if (d < 9) play('giggle');
        if (d < 5) fx(g, 'note', p.x, 1.2, p.z);
      }
      if (d < 1.5) {
        p.found = true;
        m.got += 1;
        play('giggle');
        fx(g, 'spark', p.x, 1, p.z);
        note(g, `Found ${neighbor(p.id).name}!`, 2);
        if (m.got === m.need) return winGame(g, 'seekWin', `You found everyone with ${Math.ceil(m.t)} seconds left!`);
      }
      continue;
    }
    // Tag: run from the child, turning along the edges.
    p.safe = Math.max(0, p.safe - dt);
    p.veer += dt;
    let [ax, az] = [(p.x - c.x) / (d || 1), (p.z - c.z) / (d || 1)];
    const wall = (v, lo, hi) => Math.max(0, 1 - (v - lo) / 3) - Math.max(0, 1 - (hi - v) / 3);
    ax += wall(p.x, GROUND.x0, GROUND.x1) * 1.7 + Math.sin(p.veer * 1.7) * 0.5;
    az += wall(p.z, GROUND.z0, GROUND.z1) * 1.7 + Math.cos(p.veer * 1.3) * 0.5;
    const len = Math.hypot(ax, az) || 1;
    const top = p.safe > 1 ? 0 : d > 7 ? 1.2 : 3.5;
    const k = 1 - Math.exp(-dt * 6);
    p.vx += ((ax / len) * top - p.vx) * k;
    p.vz += ((az / len) * top - p.vz) * k;
    move(p, BOXES, dt, GROUND);
    p.speed = Math.hypot(p.vx, p.vz);
    p.stride += (p.speed * dt) / 1.05;
    if (p.speed > 0.3) p.yaw = turnTo(p.yaw, Math.atan2(p.vx, p.vz), 1 - Math.exp(-dt * 10));
    p.pose = p.safe > 1 ? 'dance' : 'idle';
    if (d < 0.75 && !p.safe && !c.act) {
      p.safe = 2.6;
      m.got += 1;
      play('giggle');
      fx(g, 'spark', p.x, 1, p.z);
      if (m.got === m.need) return winGame(g, 'tagWin', `Tag champion, with ${Math.ceil(m.t)} seconds left!`);
    }
  }
  return undefined;
}

// ---- Traffic: it always stops for a child on the road ----

export function stepCars(g, dt) {
  const c = g.kid;
  const onRoad = c.z > ROAD.z0 - 0.3 && c.z < ROAD.z1 + 0.3;
  for (const v of g.cars) {
    if (v.wait > 0) {
      v.wait -= dt;
      continue;
    }
    const ahead = (c.x - v.x) * v.dir;
    const stop = onRoad && ahead > -2.6 && ahead < 11;
    v.v += ((stop ? 0 : v.top) - v.v) * (1 - Math.exp(-dt * (stop ? 7 : 1.2)));
    if (stop && ahead < 4) v.v = 0;
    v.honk = Math.max(0, v.honk - dt);
    if (stop && !v.honk) {
      v.honk = 5;
      play('honk');
      note(g, 'Beep beep! Careful on the road. Look both ways.');
    }
    v.x += v.v * v.dir * dt;
    if (v.x * v.dir > 115) {
      v.x = -115 * v.dir;
      v.wait = 5 + Math.random() * 14;
    }
  }
}

// ---- The fiesta ----

function stepParty(g, dt) {
  const on = isFiesta(g.day) && g.hour > 16.5 && g.hour < 20.2 && g.rain < 0.3;
  if (on && !g.party) {
    note(g, 'Fiesta! Everyone is dancing by the playground!', 6);
    play('star');
    if (g.game) endGame(g);
  }
  g.party = on;
  if (!on || g.hour < 18.7) return;
  g.nextBoom -= dt;
  if (g.nextBoom < 0) {
    g.nextBoom = 0.7 + Math.random() * 1.6;
    fx(g, 'firework', 26 + (Math.random() - 0.5) * 26, 11 + Math.random() * 5, 2 - Math.random() * 12);
    if (near(g.kid, 26, 15) < 45) play('boom');
  }
}

// ---- One step ----

export function stepTown(g, dt) {
  const c = g.kid;
  stepParty(g, dt);
  for (const p of g.people) stepPerson(g, p, dt);
  stepGame(g, dt);
  stepMini(g, dt);
  stepShot(g, dt);
  stepRace(g, dt);
  stepTreasure(g, dt);
  stepBugs(g, dt);
  stepCars(g, dt);
  g.cat.happy = Math.max(0, g.cat.happy - dt);
  if (g.cat.lost && g.favor?.did !== 'cat') g.cat.lost = false;
  if (g.tool === 'kite' && !indoors(c.x, c.z) && !g.riding) {
    const up = Math.min(1, (c.speed || 0) / 3);
    give(g, { fun: up * dt });
    g.flown += up * dt;
    if (g.flown > 5) {
      g.flown = -40;
      did(g, 'kite');
    }
  }
  // Too far from home?
  if (!g.farNote && (c.x < TOWN.x0 + 0.5 || c.x > TOWN.x1 - 0.5 || c.z > TOWN.z1 - 0.45)) {
    g.farNote = 12;
    note(g, 'That is as far as you are allowed to go.');
  }
  g.farNote = Math.max(0, (g.farNote || 0) - dt);
  // The duck pond is shallow enough to splash in.
  const wading = c.ground && !c.act && c.y < 0.1 && inPond(c.x, c.z, 0.97);
  if (wading && (!c.wading || Math.floor(c.stride * 2) !== c.lastWade)) {
    fx(g, 'splash', c.x, 0.08, c.z);
    play('splash');
    if (!c.wading) did(g, 'wade');
    give(g, { fun: 0.8, clean: -0.6 });
  }
  c.wading = wading;
  c.lastWade = Math.floor(c.stride * 2);
}
