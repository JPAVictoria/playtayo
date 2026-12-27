import { CARS, COUNTDOWN, LAPS, PAINTS, STEP } from './constants.js';
import { engines, quiet, sfx, toggleMute, unlockAudio } from './audio.js';
import { gearOf, makeCar, resetCar, stepCar, stepPair } from './car.js';
import { drive } from './driver.js';
import { makeGhost, record, split, stepGhost } from './ghost.js';
import { KEYS } from './input.js';
import { loadSave, writeSave } from './save.js';
import { TRACK } from './track.js';

// Rules, screens and time. It knows nothing about Three.js; view/view.js draws it.
// Screens: 'title' -> 'select' -> 'race' -> 'result' -> 'race' ...
export function createGame(input) {
  const game = {
    input, save: loadSave(), muted: false, exit: () => {}, run: 0, mode: 'time', menu: 0,
    events: [], shown: [], // things that happened: gathered by the simulation, shown by the view
  };
  game.lapDone = (car) => lapDone(game, car);
  toTitle(game);
  return game;
}

function open(game, screen, cars) {
  Object.assign(game, { screen, cars, screenTime: 0, acc: 0, paused: false, clock: 0, ghost: null, trace: null, winner: null, delta: null, run: game.run + 1 });
  quiet();
}

function toTitle(game) {
  const pick = game.save.picks[0];
  open(game, 'title', [makeCar(pick.kind, pick.paint, 40, 0)]);
}

function toSelect(game) {
  const n = game.mode === 'versus' ? 2 : 1;
  const [a, b] = game.save.picks;
  if (n > 1 && a.paint === b.paint) b.paint = (a.paint + 1) % PAINTS.length; // tell them apart
  open(game, 'select', game.save.picks.slice(0, n).map((p, i) => makeCar(p.kind, p.paint, n > 1 ? 24 + i * 34 : 24, 0)));
  game.ready = [false, false];
}

function toRace(game) {
  const { picks, best } = game.save;
  const n = game.mode === 'versus' ? 2 : 1;
  const cameras = game.cars.map((c) => c.camera);
  const cars = picks.slice(0, n).map((p, i) => makeCar(p.kind, p.paint, TRACK.len - 6, n > 1 ? (i ? 3 : -3) : -3));
  cars.forEach((c, i) => (c.camera = cameras[i] || 'chase'));
  open(game, 'race', cars);
  game.clock = -COUNTDOWN;
  if (n === 1) {
    game.trace = [];
    if (best) game.ghost = makeGhost(best);
  }
}

function lapDone(game, car) {
  const time = game.clock;
  const lap = time - car.lapStart;
  car.lapTimes.push(lap);
  car.lapStart = time;
  car.laps += 1;
  car.note = { text: `Lap ${car.laps}`, time: lap, left: 2.6 };
  if (car.laps < LAPS) {
    sfx.lap();
    return;
  }
  car.finish = time;
  if (game.mode === 'versus') {
    if (!game.winner) {
      game.winner = car;
      car.note = { text: 'Finish!', left: 9 };
      sfx.win();
    }
    game.closing = 0; // the race ends when both are home, or shortly after the first
  } else {
    const { save } = game;
    const { best } = save;
    game.before = best?.time ?? null;
    game.record = !best || time < best.time;
    const quick = Math.min(...car.lapTimes);
    game.lapRecord = !save.lap || quick < save.lap;
    if (game.lapRecord) save.lap = quick;
    if (game.record) save.best = { time, kind: car.kind, paint: car.paint, trace: game.trace };
    writeSave(save);
    sfx.win();
    finish(game);
  }
}

function finish(game) {
  game.screen = 'result';
  game.screenTime = 0;
}

function pickKey(game, code) {
  const solo = game.cars.length === 1;
  if (code === 'Escape' || code === 'KeyM') {
    toTitle(game);
    return;
  }
  if (code === 'Enter') {
    if (solo) game.ready[0] = true;
    else game.ready = [true, true];
  }
  KEYS.forEach((k, set) => {
    const i = solo ? 0 : set;
    const pick = game.save.picks[i];
    const turn = (code === k.right ? 1 : 0) - (code === k.left ? 1 : 0);
    const brush = (code === k.down ? 1 : 0) - (code === k.up ? 1 : 0);
    if (code === k.drift) {
      game.ready[i] = !game.ready[i];
      sfx.pick();
    } else if ((turn || brush) && !game.ready[i]) {
      pick.kind = (pick.kind + turn + CARS.length) % CARS.length;
      pick.paint = (pick.paint + brush + PAINTS.length) % PAINTS.length;
      const taken = !solo && game.save.picks[1 - i].paint === pick.paint;
      if (taken) pick.paint = (pick.paint + (brush || 1) + PAINTS.length) % PAINTS.length;
      Object.assign(game.cars[i], { kind: pick.kind, paint: pick.paint, spec: CARS[pick.kind] });
      sfx.move();
    }
  });
  if (game.ready.slice(0, game.cars.length).every(Boolean)) {
    writeSave(game.save);
    sfx.pick();
    toRace(game);
  }
}

function onKey(game, code) {
  if (code === 'Blur') {
    if (game.screen === 'race') game.paused = true;
    return;
  }
  unlockAudio();
  if (code === 'KeyN') {
    game.muted = toggleMute();
    return;
  }
  const go = code === 'Enter' || code === 'Space';
  if (game.screen === 'title') {
    if (code === 'Escape') game.exit();
    else if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'ArrowUp', 'ArrowDown', 'Tab'].includes(code)) {
      game.menu = 1 - game.menu;
      sfx.move();
    } else if (go) {
      game.mode = game.menu ? 'versus' : 'time';
      sfx.pick();
      toSelect(game);
    }
  } else if (game.screen === 'select') pickKey(game, code);
  else if (game.screen === 'race') {
    if (code === 'KeyP' || code === 'Escape') game.paused = !game.paused;
    else if (game.paused) {
      if (code === 'KeyM') toTitle(game);
      else if (code === 'KeyR') toRace(game);
      else if (code === 'Enter') game.paused = false;
    } else {
      KEYS.forEach((k, set) => {
        const car = game.cars[game.cars.length === 1 ? 0 : set];
        if (code === k.camera) car.camera = car.camera === 'chase' ? 'cockpit' : 'chase';
        if (code === k.reset && game.clock > 0 && !car.sunk && !(car.hold > 0)) resetCar(car, game, 0.4);
      });
    }
  } else if (game.screenTime > 0.8) {
    if (code === 'KeyM' || code === 'Escape') toTitle(game);
    else if (code === 'KeyC') toSelect(game);
    else if (code === 'Enter' || code === 'KeyR') toRace(game);
  }
}

function step(game) {
  const { cars, screen } = game;
  const before = game.clock;
  game.clock += STEP;
  if (screen === 'race') {
    for (const t of [-3, -2, -1]) if (before < t && game.clock >= t) sfx.count();
    if (before < 0 && game.clock >= 0) sfx.go();
  }
  if (screen === 'race' && game.clock < 0) {
    cars.forEach((c, i) => {
      game.input.drive(c, cars.length > 1 ? [KEYS[i]] : KEYS);
      c.rev = c.controls.gas; // blip the engine on the grid
    });
    return;
  }
  cars.forEach((c, i) => {
    if (screen === 'race' && c.finish === null) game.input.drive(c, cars.length > 1 ? [KEYS[i]] : KEYS);
    else drive(c, { drifts: screen === 'title', pace: screen === 'title' ? 1 : 0.4 });
    c.rev = null;
    stepCar(c, game);
    c.shake = Math.max(0, (c.shake || 0) - STEP * 2.4);
    if (c.note && (c.note.left -= STEP) <= 0) c.note = null;
  });
  if (cars.length > 1) {
    stepPair(cars[0], cars[1], game);
    if (game.winner && game.screen === 'race') {
      game.closing += STEP;
      if (cars.every((c) => c.finish !== null) || game.closing > 20) finish(game);
    }
  } else if (screen === 'race') {
    record(game.trace, cars[0], game.clock);
    if (game.ghost) {
      stepGhost(game.ghost, game.clock, cars[0]);
      game.delta = split(game.ghost, game.clock, cars[0]);
    }
  }
}

function react(game, e) {
  const { car } = e;
  if (game.screen !== 'race') return;
  if (e.type === 'wall') {
    car.shake = Math.max(car.shake || 0, Math.min(1, e.force / 14));
    sfx.crash(e.force);
  } else if (e.type === 'bump') {
    for (const c of [car, e.other]) c.shake = Math.max(c.shake || 0, Math.min(0.9, e.force / 12));
    sfx.crash(e.force);
  } else if (e.type === 'land') {
    car.shake = Math.min(0.9, e.force / 14);
    sfx.land();
  } else if (e.type === 'boost') sfx.boost(e.level);
  else if (e.type === 'charge') sfx.charge(e.level);
  else if (e.type === 'splash') {
    sfx.splash();
    car.note = { text: 'Splash!', left: 1.6 };
  }
}

/** Called once per animation frame with real elapsed seconds. Returns simulated seconds. */
export function frame(game, dt) {
  for (const code of game.input.takeKeys()) onKey(game, code);
  game.shown = [];
  if (game.paused) {
    quiet();
    return 0;
  }
  game.screenTime += dt;
  if (game.screen === 'select') return 0;
  game.acc += dt;
  while (game.acc >= STEP) {
    step(game);
    game.acc -= STEP;
  }
  game.shown = game.events;
  game.events = [];
  for (const e of game.shown) react(game, e);
  if (game.screen === 'race') {
    engines(game.cars.map((c) => {
      const { gear, rev } = gearOf(c);
      return {
        rev: c.rev == null ? rev : 0.12 + c.rev * 0.6, gear, gas: c.controls.gas,
        slide: c.grounded && c.at.path.id === 'main' && (c.drift || Math.abs(c.slip) > 0.22) && c.speed > 8 ? 1 : 0,
        wind: Math.min(1, Math.max(0, c.speed) / 70), boost: c.boost > 0 ? 1 : 0, inside: c.camera === 'cockpit',
      };
    }));
  } else quiet();
  return dt;
}
