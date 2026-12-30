import {
  ALLOWANCE, BEDTIME, BIKE_SPEED, BUBBLES_AT, DOG, EVENING, HOURS_PER_SEC, JUMP, KIDS, NEEDS, OUTFITS, EXTRAS, RUN, STEP, TRAMPOLINE_AT, UNLOCKS, WAKE, WALK,
} from './constants.js';
import {
  BOXES, HOUSE, LAVA_SPOTS, NODES, PUDDLES, RAMPS, SWING, TOYS, TOY_SPOTS, TOWN, TRAMPOLINE, YARD, inYard, indoors, nearestNode, roomAt, route,
} from './layout.js';
import { move, turnTo } from './physics.js';
import { REQUESTS, THINGS } from './things.js';
import { loadSave, writeSave } from './save.js';
import { play, setMuted } from './audio.js';
import { begins, clamp, did, fx, give, near, note, pickOne, say, star, stepWords, stopAct, val } from './core.js';
import { neighbor } from './neighbors.js';
import { choose, closeTalk, dig, miniPress, nextTool, openTreasure, petCat, raceTarget, startMini, startTown, stepCars, stepTown, talkTo, toolTarget } from './town.js';

const MEALS = [
  { name: 'breakfast', from: 7.3, to: 10 },
  { name: 'lunch', from: 12, to: 14.5 },
  { name: 'dinner', from: 18, to: 20.9 },
];
const LAVA_SPARKS = 6;
const LAVA_STAND = 5; // seconds before a spot sinks
const DOG_BOUNDS = { x0: YARD.x0, x1: YARD.x1, z0: HOUSE.z1 + 0.7, z1: YARD.z1 };

export function createGame(input) {
  const saved = loadSave();
  const g = {
    input,
    screen: 'title', // title, create, play, pause, dress, talk, shop, book, evening
    saved: !!saved,
    look: saved?.look || { ...KIDS.boy },
    needs: saved?.needs || Object.fromEntries(NEEDS.map((n) => [n.id, 75])),
    day: saved?.day || 1,
    stars: saved?.stars || 0,
    plants: saved?.plants || 0,
    lavaBest: saved?.lavaBest || 0,
    drawings: saved?.drawings || [],
    ...street(saved),
    muted: false,
    time: 0,
    cam: { yaw: 0, pitch: 0.55, dist: 8.5 },
    events: [], // one-off things for the view: [{ type, x, y, z }]
    acc: 0,
  };
  startDay(g, saved?.hour ?? WAKE, saved?.watered || false, saved?.did || []);
  return g;
}

// What the child keeps from the street: money, friends and collections.
const street = (from) => ({
  coins: from?.coins ?? ALLOWANCE,
  friends: from?.friends || {},
  tally: from?.tally || {},
  stickers: from?.stickers || [],
  owned: from?.owned || { bike: true },
  paint: from?.paint || 0,
  raceBest: from?.raceBest || 0,
  ropeBest: from?.ropeBest || 0,
  bag: from?.bag || {},
  caught: from?.caught || {},
  fish: from?.fish || {},
});

function startDay(g, hour = WAKE, watered = false, did = []) {
  const woke = hour < WAKE + 0.2;
  g.hour = hour;
  g.watered = watered;
  g.fed = false;
  g.fort = false;
  g.tower = 0;
  g.castle = 0;
  g.mangoesLeft = 4;
  g.mangoes = [];
  g.wet = 0; // how full the puddles are, 0 to 1
  g.rain = 0;
  g.showers = g.day % 3 === 1 ? [13.5, 15.8] : g.day % 3 === 2 ? null : [9.5, 11];
  g.did = did;
  g.uses = {};
  g.bestLavaToday = 0;
  g.meal = null;
  g.ate = {};
  g.request = null;
  g.given = {}; // presents the parent already got today
  g.nextRequest = 14;
  g.recent = [];
  g.lava = null;
  g.say = null;
  g.note = null;
  g.waiting = [];
  g.fade = 1;
  g.ending = 0;
  g.help = g.day === 1 && woke ? 26 : 0;
  g.kid = {
    x: -5.9, y: 0, z: -2.4, vx: 0, vy: 0, vz: 0, yaw: 0.6, ground: true, fell: 0, stride: 0, act: null, hold: null, squash: 0, swing: null,
    trip: 0, puddle: -1,
  };
  if (!woke) Object.assign(g.kid, { x: -3.6, z: 1.4 });
  g.parent = { x: NODES.stove[0], z: NODES.stove[1], yaw: Math.PI, node: 'stove', path: [], wait: 8, pose: 'cook', stride: 0, speed: 0, hug: 0 };
  g.dog = { x: 11, y: 0, z: 9, yaw: 0, vx: 0, vz: 0, stride: 0, mode: 'sit', t: 2, to: [11, 9], happy: 0, heel: false };
  g.ball = { x: 3.4, y: 0.13, z: 8.2, vx: 0, vy: 0, vz: 0, at: 'ground', thrown: false };
  const spots = [...TOY_SPOTS].sort(() => Math.random() - 0.5);
  g.toys = TOYS.map((id, i) => ({ id, x: spots[i][0], y: 0, z: spots[i][1], away: false }));
  g.target = null;
  startTown(g);
}

// ---- What the menus call ----

export function begin(g, look) {
  // A brand new child: everything starts over.
  Object.assign(g, { look, day: 1, stars: 0, plants: 0, lavaBest: 0, drawings: [], saved: true, ...street() });
  for (const n of NEEDS) g.needs[n.id] = 75;
  startDay(g);
  g.screen = 'play';
  store(g);
}
export function resume(g) {
  g.screen = 'play';
  g.input.held.clear();
}
export function setLook(g, look) {
  g.look = look;
  if (g.screen !== 'create') store(g);
}
export function mute(g) {
  g.muted = !g.muted;
  setMuted(g.muted);
}
export function newChild(g) {
  g.kept = g.look; // in case they change their mind
  g.look = { ...KIDS.boy };
  g.screen = 'create';
}
export function cancelNew(g) {
  g.look = g.kept;
  g.screen = 'title';
}
export function toTitle(g) {
  store(g);
  if (g.screen === 'evening') {
    g.day += 1;
    startDay(g);
  }
  g.screen = 'title';
}
export function nextDay(g) {
  g.day += 1;
  startDay(g);
  g.screen = 'play';
  store(g);
}
export function store(g) {
  if (!g.saved || g.screen === 'title' || g.screen === 'create') return;
  const { look, needs, day, hour, stars, plants, watered, lavaBest, did: done, drawings, coins, friends, tally, stickers, owned, bag, caught, fish, paint, raceBest, ropeBest } = g;
  const all = { look, needs, stars, plants, lavaBest, drawings, coins, friends, tally, stickers, owned, bag, caught, fish, paint, raceBest, ropeBest };
  // Closing the tab on the bedtime screen should wake up on the next day.
  if (g.screen === 'evening') writeSave({ ...all, day: day + 1, hour: WAKE, watered: false, did: [] });
  else writeSave({ ...all, day, hour, watered, did: done });
}

// ---- One frame ----

export function frame(g, dt) {
  g.time += dt;
  const turn = g.input.takeTurn();
  g.cam.yaw -= turn.x * 0.006;
  g.cam.pitch = Math.min(1.25, Math.max(0.2, g.cam.pitch + turn.y * 0.004));
  g.cam.dist = Math.min(14, Math.max(4.5, g.cam.dist * Math.exp(turn.zoom * 0.0012)));

  const keys = g.input.takeKeys();
  for (const k of keys) press(g, k);
  if (g.screen === 'title' || g.screen === 'create') stepCars(g, dt);
  if (g.screen !== 'play') return;
  g.acc += dt;
  while (g.acc >= STEP && g.screen === 'play') {
    g.acc -= STEP;
    step(g, STEP);
  }
}

function press(g, k) {
  if (k === 'KeyM') mute(g);
  if (g.screen === 'talk') {
    const n = /^Digit([1-9])$/.exec(k);
    if (n) choose(g, n[1] - 1);
    else if (k === 'Escape' || k === 'KeyE' || k === 'KeyP') closeTalk(g);
    return;
  }
  if (g.screen === 'shop') {
    if (k === 'Escape' || k === 'KeyE' || k === 'KeyP') closeTalk(g);
    return;
  }
  if (k === 'KeyB' && (g.screen === 'play' || g.screen === 'book')) {
    if (g.screen === 'book') resume(g);
    else if (!g.ending) g.screen = 'book';
    return;
  }
  if (k === 'KeyP' || k === 'Escape') {
    if (g.screen === 'play') g.screen = 'pause';
    else if (g.screen === 'pause' || g.screen === 'dress' || g.screen === 'book') resume(g);
    return;
  }
  if (k === 'Blur') {
    if (g.screen === 'play') {
      g.screen = 'pause';
      store(g);
    }
    return;
  }
  if (g.screen !== 'play' || g.ending) return;
  const c = g.kid;
  if (k === 'Space') {
    if (c.swing) pump(g);
    else if (g.mini) miniPress(g);
    else if (g.riding) bikeHop(g);
    else if (!c.act && c.ground) {
      c.vy = JUMP * (g.needs.energy < 15 ? 0.85 : 1);
      c.ground = false;
      play('jump');
    }
  }
  if (k === 'KeyQ' && !c.act && !g.riding) nextTool(g);
  if (k === 'KeyF') callDog(g);
  if (k === 'KeyR' && g.riding) play('ring');
  if (k === 'KeyC') {
    g.photo = true; // taken right after the next picture is drawn
    play('shutter');
    note(g, 'Click! Saved to your downloads.', 2);
    did(g, 'photo');
  }
  if (k === 'KeyE') {
    if (g.game?.count > 0) return;
    if (g.riding) hopOff(g);
    else if (c.act) {
      if (c.act.t > 0.4) stopAct(g);
    } else use(g);
  }
}

// ---- Using things ----

// The nearest thing worth using, and what E would do with it.
function findTarget(g) {
  const c = g.kid;
  if (c.act || !c.ground) return null;
  if (g.riding) return raceTarget(g) || { label: 'Get off the bicycle', run: hopOff };
  if (g.game) return null;
  const [fx0, fz0] = [c.x + Math.sin(c.yaw) * 0.35, c.z + Math.cos(c.yaw) * 0.35];
  const at = (x, z) => Math.hypot(x - fx0, z - fz0);
  const parentNear = near(c, g.parent.x, g.parent.z) < 1.15;

  const people = g.people
    .filter((p) => p.out && near(c, p.x, p.z) < (neighbor(p.id).keeps && p.pose === 'idle' ? 2.6 : 1.5))
    .map((p) => ({ d: at(p.x, p.z) - (near(c, p.x, p.z) > 1.5 ? 1.6 : 0.5), label: `Talk to ${neighbor(p.id).name}`, run: () => talkTo(g, p) }))
    .sort((a, b) => a.d - b.d);

  if (c.hold) {
    const h = c.hold;
    if (people.length) return people[0];
    if (h.kind === 'toy' && at(-2.2, -4.2) < 1.4) return { label: 'Put it in the toy box', run: putAway };
    if (h.kind === 'mango') {
      if (parentNear) return { label: `Give the mango to ${g.look.parent}`, run: giveMango };
      return { label: 'Eat the mango', run: eatMango };
    }
    if (h.kind === 'ball') return { label: `Throw the ball for ${DOG}`, run: throwBall };
    return { label: 'Put it down', run: putDown };
  }

  const found = [...people];
  if (parentNear) {
    // Things brought home from the street
    const home = [['errand', `Give ${g.look.parent} the eggs`, 'errand'], ['flower', `Give ${g.look.parent} the flower`, 'flowerHome'], ['fish', `Show ${g.look.parent} your fish`, 'fishHome']].find(([id]) => g.bag[id]);
    if (home && (home[0] === 'errand' || !g.given[home[0]])) found.push({ d: at(g.parent.x, g.parent.z) - 0.9, label: home[1], run: () => bringHome(g, home) });
  }
  if (near(c, g.cat.x, g.cat.z) < 1) found.push({ d: at(g.cat.x, g.cat.z) - 0.3, label: 'Pet Muning', run: petCat });
  if (g.owned.bike && at(g.bike.x, g.bike.z) < 1.1) found.push({ d: at(g.bike.x, g.bike.z) - 0.3, label: 'Ride your bicycle', run: hopOn });
  if (parentNear) found.push({ d: at(g.parent.x, g.parent.z) - 0.5, label: `Hug ${g.look.parent}`, run: hug });
  if (near(c, g.dog.x, g.dog.z) < 1 && g.dog.mode !== 'fetch') found.push({ d: at(g.dog.x, g.dog.z) - 0.2, label: `Pet ${DOG}`, run: pet });
  if (g.ball.at === 'ground' && !g.ball.thrown && at(g.ball.x, g.ball.z) < 0.75) found.push({ d: at(g.ball.x, g.ball.z) - 0.4, label: 'Pick up the ball', run: takeBall });
  for (const t of g.toys) if (!t.away && at(t.x, t.z) < 0.7) found.push({ d: at(t.x, t.z) - 0.4, label: `Pick up the ${t.id}`, run: () => takeToy(g, t) });
  for (const m of g.mangoes) if (m.y <= 0.1 && at(m.x, m.z) < 0.8) found.push({ d: at(m.x, m.z) - 0.6, label: 'Pick up the mango', run: () => takeMango(g, m) });
  if (!g.lava) {
    const room = roomAt(c.x, c.z);
    for (const t of THINGS) {
      const d = at(...t.at);
      if (d > t.r || (t.can && !t.can(g)) || room !== roomAt(...t.at) || (t.y !== undefined && Math.abs(c.y - t.y) > 0.5)) continue;
      found.push({ d, thing: t, label: val(t.label, g), run: () => startThing(g, t) });
    }
  }
  if (!g.treasure.found && at(g.treasure.x, g.treasure.z) < 1) found.push({ d: at(g.treasure.x, g.treasure.z) - 0.5, label: 'Dig here!', run: dig });
  return found.sort((a, b) => a.d - b.d)[0] || toolTarget(g);
}

function use(g) {
  const t = findTarget(g);
  if (t) t.run(g);
}

function startThing(g, t) {
  const c = g.kid;
  if (t.id === 'dresser') {
    g.screen = 'dress';
    play('cloth');
    return;
  }
  if (t.id === 'lava') {
    startLava(g);
    return;
  }
  const spot = (t.ride ? t.ride(0) : val(t.spot, g)) || [c.x, c.y, c.z, c.yaw];
  if (t.mini) startMini(g, t.mini);
  begins(g, { thing: t, id: t.id, pose: t.ride ? spot[4] : val(t.pose, g), time: val(t.time, g), loop: !!val(t.loop, g), give: t.give, sound: t.sound, spot });
  if (t.id === 'swing') c.swing = { a: 0.3, v: 0, best: 0 };
}

// A gentle nudge towards doing something different: the same fun is less fun each time.
const freshness = (g, id) => 1 / (1 + 0.35 * (g.uses[id] || 0));

function finish(g, a) {
  const c = g.kid;
  const id = a.id;
  g.uses[id] = (g.uses[id] || 0) + 1;
  const what = a.thing ? val(a.thing.did, g) : a.did;
  if (what) did(g, what);
  if (id === 'bed' && g.hour >= EVENING) {
    endDay(g);
    return;
  }
  if (id === 'fort' && !a.loop) {
    g.fort = true;
    note(g, 'A secret fort! Now hide inside.');
  }
  if (id === 'blocks') {
    g.tower += 1;
    if (g.tower > 5) {
      g.tower = 0;
      play('crash');
      fx(g, 'crash', -6.4, 0.5, -1.2);
      note(g, 'CRASH! The best part.');
    }
  }
  if (id === 'sand') g.castle = Math.min(3, g.castle + 1);
  if (id === 'plants') {
    g.watered = true;
    g.plants = Math.min(5, g.plants + 1);
    note(g, g.plants < 5 ? 'They will be bigger tomorrow.' : 'Look at all those tomatoes!');
  }
  if (id === 'bowl') {
    g.fed = true;
    g.dog.mode = 'eat';
    g.dog.t = 6;
    g.dog.to = [12.1, 7.85];
  }
  if (id === 'mango') {
    g.mangoesLeft -= 1;
    g.mangoes.push({ x: -8.9 + Math.random() * 1.4, y: 3.6, z: 12 + Math.random(), vy: 0 });
  }
  if (id === 'table') {
    g.ate[g.meal.name] = true;
    g.meal = null;
    star(g);
    say(g, pickOne(['You finished it all! A star for you.', 'All gone! Good job.']));
  }
  if (id === 'cookies') {
    const watching = near(c, g.parent.x, g.parent.z) < 4.5 && roomAt(g.parent.x, g.parent.z) === 'kitchen';
    if (g.uses.cookies > 2) {
      say(g, 'That is enough cookies for today!');
      give(g, { love: -8 });
    } else if (watching) say(g, 'I saw that! Just one, okay?');
    else note(g, 'Nobody saw. Sneaky!');
  }
  if (id === 'dig') openTreasure(g);
  if (id === 'scope') note(g, pickOne(g.hour > 18.4 ? ['Three stars in a row! That is Orion, the hunter.', 'You can see craters on the moon!', 'A shooting star! Make a wish.'] : ['You can see all the way to the pond!', 'Lola Cora is talking to her flowers.', 'A bird is looking right back at you.']), 4.5);
  if (id === 'treehouse') note(g, 'The secret club! Jump off the front to get down.');
  if (id === 'wash') {
    g.washed = true;
    fx(g, 'bubble', 39.5, 1.2, 15);
    note(g, 'Reyna is so shiny you can see your face!');
  }
  if (id === 'coraWater') g.coraWatered = true;
  if (id === 'nest') {
    g.eggs -= 1;
    g.bag.egg = (g.bag.egg || 0) + 1;
    note(g, 'A warm egg! Someone would like that.');
  }
  if (id === 'flowers') {
    g.flowers -= 1;
    g.bag.flower = (g.bag.flower || 0) + 1;
    note(g, 'A flower for your pocket. Who is it for?');
  }
  if (id === 'draw') say(g, 'Oh, that is beautiful! I will put it on the fridge.');
  if (id === 'pet' || id === 'hug') fx(g, 'heart', c.x, 1.4, c.z);
  if (id === 'mangoSnack') c.hold = null;
  stopAct(g, true);
}

function hug(g) {
  const p = g.parent;
  const yaw = Math.atan2(p.x - g.kid.x, p.z - g.kid.z);
  p.hug = 2.6;
  p.yaw = yaw + Math.PI;
  begins(g, { id: 'hug', did: 'hug', pose: 'hug', time: 2.2, give: { love: 34 }, sound: 'hug', spot: [p.x - Math.sin(yaw) * 0.36, 0, p.z - Math.cos(yaw) * 0.36, yaw] });
  if (!g.request && !g.say) say(g, pickOne([`I love you, ${g.look.name}.`, 'Come here, my little one!', 'Best hug ever.']));
}
function bringHome(g, [id, , word]) {
  g.bag[id] -= 1;
  g.given[id] = true;
  give(g, { love: 14 });
  fx(g, 'heart', g.parent.x, 2, g.parent.z);
  if (id === 'errand') g.coins += 5;
  say(g, { errand: 'Not one broken! You can keep the change.', flower: 'For me? I will put it in water right away.', fish: 'You caught that? We will have it for dinner!' }[id]);
  did(g, word);
}

// ---- The bicycle ----

function hopOn(g) {
  g.riding = true;
  g.tool = null;
  Object.assign(g.kid, { x: g.bike.x, z: g.bike.z, yaw: g.bike.yaw, vx: 0, vz: 0 });
  play('ring');
  did(g, 'bike');
}
function hopOff(g) {
  g.riding = false;
  g.kid.trick = 0;
  if (g.race) {
    g.race = null;
    note(g, 'You left the race.');
  }
  if (g.dog.mode === 'basket') Object.assign(g.dog, { mode: 'heel', y: 0, mark: g.trail.at(-1)?.[3] || 0 });
  Object.assign(g.bike, { x: g.kid.x, z: g.kid.z, yaw: g.kid.yaw });
  play('step');
}

// On the ground Space is a hop; in the air it is a spin.
function bikeHop(g) {
  const c = g.kid;
  if (c.ground) {
    c.vy = 3.7;
    c.ground = false;
    play('jump');
  } else if (!c.trick && c.y > 0.25) {
    c.trick = 0.001;
    play('whoosh');
    give(g, { fun: 6 });
    did(g, 'trick');
  }
}

function pet(g) {
  const d = g.dog;
  d.mode = 'sit';
  d.t = 4;
  d.happy = 4;
  begins(g, { id: 'pet', did: 'dog', pose: 'pet', time: 2.4, give: { love: 18, fun: 8 }, sound: 'bark', spot: [g.kid.x, 0, g.kid.z, Math.atan2(d.x - g.kid.x, d.z - g.kid.z)] });
}
function takeToy(g, t) {
  g.kid.hold = { kind: 'toy', toy: t };
  play('pick');
}
function takeBall(g) {
  g.ball.at = 'kid';
  g.kid.hold = { kind: 'ball' };
  play('pick');
}
function takeMango(g, m) {
  g.mangoes.splice(g.mangoes.indexOf(m), 1);
  g.kid.hold = { kind: 'mango' };
  play('pick');
}
function putDown(g) {
  const c = g.kid;
  const { toy } = c.hold;
  // At the child's feet, so it can never end up inside a wall.
  Object.assign(toy, { x: c.x, y: c.y, z: c.z });
  c.hold = null;
  play('pick');
}
function putAway(g) {
  g.kid.hold.toy.away = true;
  g.kid.hold = null;
  play('block');
  did(g, 'tidy');
  if (g.toys.every((t) => t.away)) note(g, 'All tidy!');
}
function giveMango(g) {
  g.kid.hold = null;
  give(g, { love: 14 });
  fx(g, 'heart', g.parent.x, 2, g.parent.z);
  say(g, 'For me? Thank you!');
  did(g, 'gift');
}
function eatMango(g) {
  const c = g.kid;
  begins(g, { id: 'mangoSnack', did: 'mango', pose: 'eat', time: 3, give: { food: 24, fun: 6, clean: -6 }, sound: 'munch', spot: [c.x, c.y, c.z, c.yaw] });
}
function throwBall(g) {
  const c = g.kid;
  c.hold = null;
  Object.assign(g.ball, { at: 'ground', thrown: true, x: c.x, y: c.y + 1, z: c.z, vx: Math.sin(c.yaw) * 6.5, vy: 4.2, vz: Math.cos(c.yaw) * 6.5 });
  c.squash = 0.4;
  play('jump');
  if (!indoors(c.x, c.z) && (inYard(c.x, c.z) || g.dog.heel)) Object.assign(g.dog, { mode: 'fetch', t: 14 });
  else g.ball.thrown = false;
}
function pump(g) {
  // Pushing the way you are already going makes you go higher.
  const s = g.kid.swing;
  const good = Math.abs(s.a) < 0.75 * Math.max(0.3, s.best);
  s.v += Math.sign(s.v || 1) * (good ? 0.42 : -0.12);
  if (good) play('whoosh');
}

// ---- The floor is lava ----

function startLava(g) {
  g.lava = { t: 0, grace: 4, got: 0, spark: 1, stand: 0, on: null };
  play('lava');
  note(g, `Get off the floor! Jump to ${LAVA_SPARKS} sparks.`, 4);
}
function stepLava(g, dt, under) {
  const l = g.lava;
  const c = g.kid;
  const over = (text) => {
    g.lava = null;
    note(g, text, 4.5);
  };
  if (roomAt(c.x, c.z) !== 'living') return over('You ran away from the lava!');
  l.grace -= dt;
  if (l.grace > 0) return undefined;
  l.t += dt;
  give(g, { fun: 1.1 * dt });
  if (c.ground) {
    if (under !== l.on) {
      l.on = under;
      l.stand = 0;
    }
    l.stand += dt;
    if (!under || l.stand > LAVA_STAND) {
      play('sizzle');
      fx(g, 'splash', c.x, c.y, c.z);
      give(g, { fun: 8 });
      did(g, 'lava');
      return over(under ? 'It sank! Keep moving next time.' : `Ouch, toasted! You got ${l.got} of ${LAVA_SPARKS} sparks.`);
    }
  }
  const [x, y, z] = LAVA_SPOTS[l.spark];
  if (near(c, x, z) < 0.55 && c.y > y - 0.1 && c.y < y + 0.9) {
    l.got += 1;
    play('spark');
    fx(g, 'spark', x, y + 0.5, z);
    if (l.got >= LAVA_SPARKS) {
      const secs = Math.round(l.t * 10) / 10;
      const best = !g.lavaBest || secs < g.lavaBest;
      if (best) g.lavaBest = secs;
      give(g, { fun: 30 });
      did(g, 'lava');
      if (!g.did.includes('lavaWin')) {
        g.did.push('lavaWin');
        star(g);
      }
      return over(best ? `You beat the lava in ${secs} seconds. New best!` : `You beat the lava in ${secs} seconds. Best: ${g.lavaBest}.`);
    }
    let next = l.spark;
    while (next === l.spark) next = Math.floor(Math.random() * LAVA_SPOTS.length);
    l.spark = next;
  }
  return undefined;
}

// ---- One fixed step ----

function step(g, dt) {
  const c = g.kid;
  g.fade = g.ending ? Math.min(1, g.fade + dt * 0.8) : Math.max(0, g.fade - dt * 1.2);
  if (g.ending) {
    g.ending += dt;
    if (g.ending > 1.8) {
      g.drawings = [...g.drawings, { day: g.day, look: { ...g.look }, did: [...g.did], rain: !!g.showers }].slice(-3);
      // A night's sleep. Hunger comes back by morning.
      Object.assign(g.needs, { energy: 100, food: Math.max(35, g.needs.food - 25), love: Math.max(45, g.needs.love), fun: Math.max(40, g.needs.fun - 10), clean: Math.max(30, g.needs.clean - 8) });
      g.coins += ALLOWANCE; // tomorrow's pocket money
      g.screen = 'evening';
      store(g);
      play('lullaby');
    }
    return;
  }
  g.hour += dt * HOURS_PER_SEC;
  g.help = Math.max(0, g.help - dt);
  stepWords(g, dt);

  for (const n of NEEDS) g.needs[n.id] = clamp(g.needs[n.id] - n.fall * dt);
  const raining = g.showers && g.hour > g.showers[0] && g.hour < g.showers[1];
  if (raining && !g.rain) {
    note(g, "It's raining! Time for puddles.");
    if (!g.watered) {
      g.watered = true;
      g.plants = Math.min(5, g.plants + 1);
      if (g.request?.id === 'plants') did(g, 'plants');
    }
  }
  g.rain = Math.min(1, Math.max(0, g.rain + (raining ? dt : -dt) * 0.25));
  g.wet = Math.min(1, Math.max(0, g.wet + (raining ? dt / 14 : -dt / 170)));

  const under = c.act ? stepAct(g, dt) : walk(g, dt);
  if (g.lava) stepLava(g, dt, under);
  c.squash = Math.max(0, c.squash - dt * 4);
  g.target = findTarget(g);

  stepTown(g, dt);
  stepMeals(g);
  stepParent(g, dt);
  stepDog(g, dt);
  stepBall(g, dt);
  for (const m of g.mangoes) {
    if (m.y > 0.08) {
      m.vy -= 12 * dt;
      m.y = Math.max(0.08, m.y + m.vy * dt);
      if (m.y === 0.08) play('thud');
    }
  }
  if (g.hour >= BEDTIME - 0.02) {
    stopAct(g);
    say(g, `Bedtime, ${g.look.name}. Up we go!`);
    endDay(g);
  }
}

function endDay(g) {
  g.lava = null;
  g.game = null;
  g.riding = false;
  g.race = null;
  if (g.dog.mode === 'basket') Object.assign(g.dog, { mode: 'heel', y: 0 });
  g.ending = 0.001;
}

function walk(g, dt) {
  const c = g.kid;
  const { held } = g.input;
  const on = (...k) => k.some((x) => held.has(x));
  let mx = (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0);
  let mz = (on('KeyS', 'ArrowDown') ? 1 : 0) - (on('KeyW', 'ArrowUp') ? 1 : 0);
  if (g.game?.count > 0) mx = mz = 0;
  const len = Math.hypot(mx, mz) || 1;
  [mx, mz] = [mx / len, mz / len];
  const [s, k] = [Math.sin(g.cam.yaw), Math.cos(g.cam.yaw)];
  const wx = mx * k + mz * s;
  const wz = mz * k - mx * s;
  const tired = g.needs.energy < 15 || g.needs.food < 10;
  const fast = on('ShiftLeft', 'ShiftRight') && !tired;
  const top = (g.riding ? (fast ? BIKE_SPEED : 5) : fast ? RUN : WALK) * (tired ? 0.7 : 1);
  const grip = 1 - Math.exp(-dt * (g.riding ? 3.2 : c.ground ? 14 : 5));
  c.vx += (wx * top - c.vx) * grip;
  c.vz += (wz * top - c.vz) * grip;
  if (mx || mz) c.yaw = turnTo(c.yaw, Math.atan2(wx, wz), 1 - Math.exp(-dt * (g.riding ? 6 : 13)));

  const boxes = g.stars >= TRAMPOLINE_AT ? [...BOXES, TRAMPOLINE] : BOXES;
  const air = !c.ground;
  const [ox, oz] = [c.x, c.z];
  const under = move(c, boxes, dt, TOWN);
  const went = Math.hypot(c.x - ox, c.z - oz);
  c.speed = went / dt;
  if (c.ground && air) {
    c.squash = Math.min(0.8, c.fell * 0.13);
    if (under?.bouncy) {
      c.vy = Math.min(7.2, Math.max(4.6, c.fell * 1.12));
      c.ground = false;
      give(g, { fun: 3 });
      play('boing');
      did(g, 'trampoline');
    } else play('step');
  }
  if (c.ground) {
    const before = Math.floor(c.stride * 2);
    c.stride += went / (0.62 + c.speed * 0.13);
    if (Math.floor(c.stride * 2) !== before && c.speed > 0.4) play(indoors(c.x, c.z) ? 'step' : 'grass');
  }
  if (g.riding) {
    give(g, { fun: 0.12 * c.speed * dt });
    if (c.trick) c.trick = c.trick + dt / 0.55 >= 1 ? 0 : c.trick + dt / 0.55;
    if (c.ground && c.speed > 3.4 && RAMPS.some(([x, z]) => near(c, x, z) < 0.75)) {
      c.vy = 4.2 + c.speed * 0.35;
      c.ground = false;
      play('boing');
      give(g, { fun: 5 });
      did(g, 'ramp');
    }
    if (indoors(c.x, c.z)) {
      hopOff(g);
      Object.assign(g.bike, { x: ox, z: oz });
      say(g, 'No bicycles in the house, please!');
    }
  }
  if (c.ground) {
    // Where the child has been, for the dog to follow.
    const p = g.trail.at(-1);
    if (!p || near(c, p[0], p[2]) > 0.35) {
      g.trail.push([c.x, c.y, c.z, (p?.[3] || 0) + 1]);
      if (g.trail.length > 240) g.trail.shift();
    }
  }
  puddles(g, air);
  if (g.rain > 0.5 && !indoors(c.x, c.z)) give(g, { fun: 0.9 * dt, clean: -0.25 * dt });
  return under;
}

function puddles(g, air) {
  const c = g.kid;
  const at = g.wet > 0.15 && c.ground ? PUDDLES.findIndex(([x, z, r]) => near(c, x, z) < r * g.wet) : -1;
  if (at >= 0 && (at !== c.puddle || air)) {
    fx(g, 'splash', c.x, 0.05, c.z);
    play('splash');
    give(g, { fun: air ? 7 : 2.5, clean: air ? -7 : -3 });
    did(g, 'puddle');
  }
  if (c.ground) c.puddle = at;
}

function stepAct(g, dt) {
  const c = g.kid;
  const a = c.act;
  const { held } = g.input;
  a.t += dt;
  a.total += dt;
  if (a.thing?.ride) {
    const [x, y, z, yaw, pose] = a.thing.ride(a.total);
    a.spot = [x, y, z, yaw];
    a.pose = pose;
  }
  // Slide into place.
  const k = 1 - Math.exp(-dt * (a.thing?.ride && a.total > 0.4 ? 40 : 12));
  c.x += (a.spot[0] - c.x) * k;
  c.y += (a.spot[1] - c.y) * k;
  c.z += (a.spot[2] - c.z) * k;
  c.yaw = turnTo(c.yaw, a.spot[3], k);
  c.speed = 0;
  if (a.t > 0.6 && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some((x) => held.has(x))) {
    stopAct(g);
    return null;
  }
  let rate = 1;
  if (c.swing) {
    const s = c.swing;
    s.v += (-(9.8 / SWING.len) * Math.sin(s.a) - s.v * 0.09) * dt;
    const before = s.v;
    s.a += s.v * dt;
    if (Math.abs(s.a) > 1.05) {
      s.a = Math.sign(s.a) * 1.05;
      s.v = 0;
    }
    s.best = Math.max(Math.abs(s.a), s.best * (1 - dt * 0.1));
    a.last = before;
    rate = 0.35 + s.best * 1.3;
  }
  a.beat -= dt;
  if (a.beat <= 0 && a.sound) {
    a.beat = { snore: 1.7, piano: 0.28, tv: 0.24, munch: 0.5, brush: 0.26, scribble: 0.35, creak: 1.7, stir: 0.6, page: 2.2, block: 0.9, sand: 0.6, cloth: 0.9, splash: 1.1, quack: 0.8, step: 0.62, blow: 0.4, meow: 1.4, moo: 4.5 }[a.sound] || 9;
    play(a.sound);
    if (a.id === 'piano') fx(g, 'note', 5.4 + Math.random() * 0.8 - 0.4, 1.2, 5);
    if (a.id === 'bed') fx(g, 'zzz', c.x, 1.1, c.z - 0.9);
    if (a.id === 'wand') fx(g, 'bubble', c.x + Math.sin(c.yaw) * 0.4, 1, c.z + Math.cos(c.yaw) * 0.4);
    if (a.id === 'tub') fx(g, 'bubble', c.x, 0.7, c.z + 0.4);
  }
  for (const [id, v] of Object.entries(a.give || {})) {
    const less = id === 'fun' && v > 0 ? freshness(g, a.id) : 1;
    give(g, { [id]: (v * less * rate * dt) / a.time });
  }
  if (a.t >= a.time) {
    if (!a.loop) finish(g, a);
    else {
      a.t -= a.time;
      a.t = Math.max(a.t, 0.61);
      g.uses[a.id] = (g.uses[a.id] || 0) + 1;
      if (!a.counted && a.thing.did) did(g, val(a.thing.did, g));
      a.counted = true;
      if (a.id === 'tv' && g.uses.tv === 4) say(g, 'That is enough TV. Go and play outside!');
    }
  }
  return null;
}

function stepMeals(g) {
  const due = MEALS.find((m) => g.hour >= m.from && g.hour < m.to && !g.ate[m.name]);
  if (g.meal && (!due || due.name !== g.meal.name) && g.kid.act?.id !== 'table') g.meal = null;
  if (due && !g.meal) {
    g.meal = { name: due.name, ready: true };
    say(g, `Kain na! Time to eat ${due.name}.`, 5);
    play('bell');
  }
}

// ---- Parent ----

const CHORES = [
  { node: 'stove', pose: 'cook', yaw: Math.PI }, { node: 'stove', pose: 'cook', yaw: Math.PI }, { node: 'mid', pose: 'sweep', yaw: 1 }, { node: 'bed', pose: 'sweep', yaw: -1.2 },
  { node: 'read', at: 'kitE', pose: 'idle', yaw: -0.4 }, { node: 'garden', pose: 'reach', yaw: Math.PI, out: true }, { node: 'yard', pose: 'sweep', yaw: 0.4, out: true },
  { node: 'bath', pose: 'sweep', yaw: 0.5 },
];

function stepParent(g, dt) {
  const p = g.parent;
  if (p.hug > 0) {
    p.hug -= dt;
    p.speed = 0;
    return;
  }
  // Requests come one at a time, and never run out.
  if (!g.request) {
    g.nextRequest -= dt;
    if (g.nextRequest <= 0 && g.hour < 20) {
      const outOk = g.rain < 0.1 && g.hour < 17.8;
      const list = REQUESTS.filter((r) => !g.recent.includes(r.id) && (!r.out || outOk) && (!r.can || r.can(g)));
      const r = g.recent.length || g.did.includes('teeth') ? pickOne(list) : REQUESTS[0];
      if (r) {
        g.request = { ...r, count: 0 };
        g.recent = [...g.recent, r.id].slice(-5);
        if (r.id === 'errand') g.bag.errand = 0;
        say(g, `${r.text}, please!`, 5);
        play('bell');
      } else g.nextRequest = 10;
    }
  }
  if (g.hour > 19.6 && !g.toldBed) {
    g.toldBed = true;
    say(g, 'It is getting late. Time for bed soon.', 5);
  }
  if (g.hour < 18) g.toldBed = false;

  if (p.path.length) {
    const [tx, tz] = NODES[p.path[0]];
    const d = near(p, tx, tz);
    const k = near(p, g.kid.x, g.kid.z) < 0.6 && !g.kid.act ? 0.25 : 1; // don't trample the child
    const s = Math.min(d, 1.35 * k * dt);
    if (d > 1e-4) {
      p.x += ((tx - p.x) / d) * s;
      p.z += ((tz - p.z) / d) * s;
      p.yaw = turnTo(p.yaw, Math.atan2(tx - p.x, tz - p.z), 1 - Math.exp(-dt * 7));
    }
    p.speed = s / dt;
    p.stride += s / 1.25;
    p.pose = 'walk';
    if (d < 0.03) {
      p.node = p.path.shift();
      if (!p.path.length) {
        p.pose = p.next.pose;
        p.wait = 9 + Math.random() * 9;
      }
    }
    return;
  }
  p.speed = 0;
  p.wait -= dt;
  const face = near(p, g.kid.x, g.kid.z) < 1.5 && !g.kid.act;
  p.yaw = turnTo(p.yaw, face ? Math.atan2(g.kid.x - p.x, g.kid.z - p.z) : p.next?.yaw ?? Math.PI, 1 - Math.exp(-dt * 5));
  if (p.wait <= 0) {
    const cooking = MEALS.some((m) => g.hour > m.from - 0.9 && g.hour < m.from);
    const c = cooking ? CHORES[0] : pickOne(CHORES.filter((o) => !o.out || (g.rain === 0 && g.hour < 17.5)));
    p.next = c;
    p.path = route(p.node || nearestNode(p.x, p.z), c.at || c.node);
  }
}

// ---- Dog and ball ----

function callDog(g) {
  const d = g.dog;
  d.heel = !d.heel;
  play(d.heel ? 'whistle' : 'bark');
  if (d.mode === 'fetch' || d.mode === 'eat') return;
  if (d.mode === 'basket') d.y = 0;
  if (d.heel) {
    // Join the trail at its closest step.
    const first = g.trail.reduce((a, b) => (a && near(d, a[0], a[2]) < near(d, b[0], b[2]) ? a : b), null);
    Object.assign(d, { mode: 'heel', happy: 3, mark: first?.[3] || 0 });
    note(g, `${DOG} is coming! Press F again to send him home.`);
  } else goHome(g);
}
function goHome(g) {
  const d = g.dog;
  if (inYard(d.x, d.z) && !indoors(d.x, d.z) && d.z > HOUSE.z1 + 0.7) return Object.assign(d, { mode: 'sit', t: 1, y: 0 });
  note(g, `${DOG} trots home.`);
  return Object.assign(d, { mode: 'home', path: [...route(nearestNode(d.x, d.z), 'yard')] });
}
// Following on foot, or trotting home, the dog keeps to paths that are known to be clear.
function trot(g, dt) {
  const d = g.dog;
  const c = g.kid;
  let to = null;
  let y = 0;
  if (d.mode === 'home') {
    if (!d.path.length) return Object.assign(d, { mode: 'sit', t: 2, y: 0, speed: 0 });
    to = NODES[d.path[0]];
    if (near(d, ...to) < 0.3) d.path.shift();
  } else {
    if (near(d, c.x, c.z) < 1.1) {
      d.speed = 0;
      d.yaw = turnTo(d.yaw, Math.atan2(c.x - d.x, c.z - d.z), 1 - Math.exp(-dt * 6));
      return undefined;
    }
    // Along the child's own footsteps, only ever forwards: d.mark is the step to go to next.
    const ahead = g.trail.filter((p) => p[3] >= d.mark);
    const here = ahead.findLastIndex((p) => near(d, p[0], p[2]) < 0.4);
    if (here >= 0) d.mark = ahead[here][3] + 1;
    const p = ahead[here + 1] || [c.x, c.y, c.z];
    to = [p[0], p[2]];
    y = p[1];
    if (!inYard(d.x, d.z) && !g.did.includes('dogWalk')) did(g, 'dogWalk');
  }
  const gap = near(d, ...to);
  const far = near(d, c.x, c.z);
  const s = Math.min(gap, (d.mode === 'home' ? 3.4 : far > 5 ? 7.5 : far > 2 ? 4.6 : 2.6) * dt);
  if (gap > 1e-4) {
    d.x += ((to[0] - d.x) / gap) * s;
    d.z += ((to[1] - d.z) / gap) * s;
    d.yaw = turnTo(d.yaw, Math.atan2(to[0] - d.x, to[1] - d.z), 1 - Math.exp(-dt * 10));
  }
  // Hop over whatever is in the way, such as the fence.
  const over = BOXES.some((o) => o.id === 'fence' && d.x > o.x0 - 0.3 && d.x < o.x1 + 0.3 && d.z > o.z0 - 0.3 && d.z < o.z1 + 0.3);
  d.y += ((over ? 1.25 : y) - d.y) * (1 - Math.exp(-dt * 12));
  d.speed = 3;
  d.stride += s / 0.7;
  return undefined;
}

function stepDog(g, dt) {
  const d = g.dog;
  const c = g.kid;
  d.t -= dt;
  d.happy = Math.max(0, d.happy - dt);
  if (d.heel && d.mode === 'sit' && d.t < 0) Object.assign(d, { mode: 'heel', mark: Math.max(d.mark || 0, (g.trail.at(-1)?.[3] || 0) - 12) });
  if (!d.heel && (d.mode === 'sit' || d.mode === 'walk' || d.mode === 'follow') && !inYard(d.x, d.z)) goHome(g);
  if (d.mode === 'heel' && g.riding && g.owned.basket && near(d, c.x, c.z) < 1.6) d.mode = 'basket';
  if (d.mode === 'basket') {
    Object.assign(d, { x: c.x + Math.sin(c.yaw) * 0.5, y: c.y + 0.5, z: c.z + Math.cos(c.yaw) * 0.5, yaw: c.yaw, speed: 0, happy: 1 });
    if (!inYard(d.x, d.z) && !g.did.includes('dogWalk')) did(g, 'dogWalk');
    return;
  }
  if (d.mode === 'heel' || d.mode === 'home') {
    trot(g, dt);
    return;
  }
  let speed = 0;
  const bounds = inYard(d.x, d.z) && d.z > HOUSE.z1 ? DOG_BOUNDS : TOWN;
  const outside = !indoors(c.x, c.z) && (bounds === TOWN || (inYard(c.x, c.z) && c.z > HOUSE.z1));
  if (d.mode === 'fetch') {
    speed = 4.8;
    if (g.ball.at === 'ground') {
      d.to = [g.ball.x, g.ball.z];
      if (near(d, g.ball.x, g.ball.z) < 0.4 && g.ball.y < 0.6) {
        g.ball.at = 'dog';
        play('bark');
      }
    } else {
      d.to = outside ? [c.x, c.z] : [1.05, 7];
      if (near(d, ...d.to) < 0.95) {
        Object.assign(g.ball, { at: 'ground', thrown: false, x: d.x + Math.sin(d.yaw) * 0.4, z: d.z + Math.cos(d.yaw) * 0.4, y: 0.13, vx: 0, vy: 0, vz: 0 });
        Object.assign(d, { mode: 'sit', t: 3, happy: 4 });
        give(g, { fun: 13, love: 6 });
        did(g, 'fetch');
        play('bark');
      }
    }
    if (d.t < 0 && d.mode === 'fetch') {
      // Could not reach it: give up, and leave the ball at the dog's feet.
      if (g.ball.at === 'dog') Object.assign(g.ball, { at: 'ground', x: d.x, z: d.z, y: 0.13 });
      g.ball.thrown = false;
      d.mode = 'sit';
      d.t = 2;
    }
  } else if (d.mode === 'eat') {
    speed = near(d, ...d.to) > 0.15 ? 2.6 : 0;
    if (d.t < 0) Object.assign(d, { mode: 'sit', t: 3, happy: 3 });
  } else if (d.mode === 'walk') {
    speed = 1.6;
    if (near(d, ...d.to) < 0.3 || d.t < 0) Object.assign(d, { mode: 'sit', t: 2 + Math.random() * 4 });
  } else if (d.mode === 'follow') {
    d.to = [c.x, c.z];
    speed = near(d, c.x, c.z) > 1.3 ? 3.4 : 0;
    if (d.t < 0 || !outside) Object.assign(d, { mode: 'sit', t: 2 });
  } else if (d.t < 0) {
    if (outside && Math.random() < 0.6) Object.assign(d, { mode: 'follow', t: 9 });
    else Object.assign(d, { mode: 'walk', t: 8, to: g.rain > 0.3 ? [12, 8.2] : [Math.random() * 24 - 11, 8 + Math.random() * 7] });
  }
  if (speed) {
    const a = Math.atan2(d.to[0] - d.x, d.to[1] - d.z);
    d.yaw = turnTo(d.yaw, a, 1 - Math.exp(-dt * 8));
    d.vx = Math.sin(d.yaw) * speed;
    d.vz = Math.cos(d.yaw) * speed;
  } else {
    d.vx = d.vz = 0;
    if (d.happy) d.yaw = turnTo(d.yaw, Math.atan2(c.x - d.x, c.z - d.z), 1 - Math.exp(-dt * 6));
  }
  d.speed = speed;
  d.stride += (speed * dt) / 0.7;
  d.vy = d.vy || 0;
  move(d, BOXES, dt, bounds);
}

function stepBall(g, dt) {
  const b = g.ball;
  if (b.at === 'kid' && g.kid.hold?.kind !== 'ball') b.at = 'ground';
  if (b.at !== 'ground') {
    const o = b.at === 'dog' ? g.dog : g.kid;
    Object.assign(b, { x: o.x, z: o.z });
    return;
  }
  if (!b.vx && !b.vz && b.y <= 0.131) return;
  const [ox, oz] = [b.x, b.z];
  b.vy -= 12 * dt;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.y += b.vy * dt;
  let floor = 0;
  for (const o of BOXES) {
    if (b.x < o.x0 - 0.13 || b.x > o.x1 + 0.13 || b.z < o.z0 - 0.13 || b.z > o.z1 + 0.13) continue;
    if (b.y - 0.05 > o.top) floor = Math.max(floor, o.top);
    else {
      // Bounce back off whichever side it came from.
      if (ox < o.x0 - 0.12 || ox > o.x1 + 0.12) b.vx *= -0.5;
      else b.vz *= -0.5;
      [b.x, b.z] = [ox, oz];
    }
  }
  if (b.x < TOWN.x0 + 0.4 || b.x > TOWN.x1 - 0.4) (b.vx *= -0.5), (b.x = ox);
  if (b.z < TOWN.z0 + 0.4 || b.z > TOWN.z1 - 0.4) (b.vz *= -0.5), (b.z = oz);
  if (b.y < floor + 0.13) {
    b.y = floor + 0.13;
    if (b.vy < -1) play('thud');
    b.vy = b.vy < -1 ? -b.vy * 0.5 : 0;
    const k = Math.exp(-dt * 60 * (b.vy ? 0.05 : 0.03));
    b.vx *= k;
    b.vz *= k;
    if (Math.hypot(b.vx, b.vz) < 0.15 && !b.vy) b.vx = b.vz = 0;
    // Never rest on a roof or a shelf the child can't reach.
    if (!b.vx && !b.vz && floor > 0.6) Object.assign(b, { x: 3.4, z: 8.2, y: 0.13 });
  }
}

export const bubblesOn = (g) => g.stars >= BUBBLES_AT;
export const allowed = (g, item) => !item.stars || g.stars >= item.stars;
export { EXTRAS, OUTFITS };
