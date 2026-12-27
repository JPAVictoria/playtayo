import { ANIMALS, PX_PER_M } from './constants.js';
import { sfx } from './audio.js';

// Each mode is a plain object:
//   world      options for makeWorld (sky is where on the morning-to-night scale it takes place)
//   setup()    returns the mode's own state, kept in game.m
//   step()     advances one physics step; returns the winner's index, or null
//   score()    text on the player's tag
//   progress() 0..1 along the centre track, or null for modes without a finish line
//   result()   line on the winner panel
const metres = (y) => Math.max(0, Math.floor(y / PX_PER_M));

// Height that counts for the score. Frozen at the finish, so victory hops don't add to it.
const scoreY = (pl) => pl.finalY ?? pl.y;

const LANTERN_GOAL = 7;
const CROWN_GOAL = 20; // seconds
const ARENA = 1700; // height of the small trees used by Lantern Rush and Crown Chase

function standable(game) {
  return game.world.platforms.filter((p) => p.type === 'branch' || p.type === 'leaf');
}

const spot = (p) => ({ x: p.x + p.w / 2, y: p.y + 34 });

// Rough effort to reach a point: going up costs more than dropping down.
function effort(pl, s) {
  const dy = s.y - pl.y;
  return Math.abs(s.x - pl.x) + (dy > 0 ? dy * 1.8 : -dy * 0.5);
}

// Pick a spot that is about equally far from both players, and not right next to either.
function fairSpot(game) {
  let best = null;
  let bestCost = Infinity;
  for (const p of standable(game)) {
    const s = spot(p);
    const [a, b] = game.players.map((pl) => effort(pl, s));
    const cost = Math.abs(a - b) + Math.max(0, 420 - Math.min(a, b)) * 2 + Math.random() * 350;
    if (cost < bestCost) {
      best = s;
      bestCost = cost;
    }
  }
  return best;
}

const touching = (pl, x, y, rx, ry) => Math.abs(pl.x - x) < rx && Math.abs(pl.y + 20 - y) < ry;

export const MODES = [
  {
    id: 'race',
    scene: 0.04, // time of day on the title screen
    name: 'Time Race',
    blurb: 'First to the nest wins. The course never changes, so go for a best time.',
    goal: 'Reach the nest first',
    world: { seed: 2026, limit: 6000, sky: { from: 0, to: 1, span: 6000 } },
    setup: () => ({}),
    step(game) {
      const i = game.players.findIndex((pl) => pl.ground?.type === 'nest');
      return i >= 0 ? i : null;
    },
    score: (game, pl) => `${metres(scoreY(pl))} m`,
    progress: (game, pl) => scoreY(pl) / (game.world.nest?.y ?? game.world.limit),
  },
  {
    id: 'standing',
    scene: 0.26, // time of day on the title screen
    name: 'Last One Standing',
    blurb: 'The water is rising and the branches get smaller. Get wet and you lose.',
    goal: 'Stay above the water',
    world: { shrinkFrom: 1500, sky: { from: 0.05, to: 1, span: 8000 } },
    setup: () => ({ water: -300 }),
    step(game, dt) {
      const [a, b] = game.players;
      const speed = Math.min(210, 45 + game.raceTime * 1.7);
      game.m.water = Math.max(game.m.water + speed * dt, Math.max(a.y, b.y) - 780);
      const wet = [a, b].map((pl) => pl.y + 12 < game.m.water);
      if (!wet[0] && !wet[1]) return null;
      sfx.splash();
      if (wet[0] && wet[1]) return a.y >= b.y ? 0 : 1;
      return wet[0] ? 1 : 0;
    },
    score: (game, pl) => `${metres(scoreY(pl))} m`,
    progress: () => null,
    result: (game) => `Climbed ${metres(scoreY(game.players[game.winner]))} m`,
  },
  {
    id: 'lantern',
    scene: 0.86, // time of day on the title screen
    name: 'Lantern Rush',
    blurb: `One lantern lights up at a time. Grab ${LANTERN_GOAL} before your rival does.`,
    goal: `Grab ${LANTERN_GOAL} lanterns`,
    world: { cap: ARENA, plainLanterns: false, sky: { from: 0.8, to: 1, span: ARENA } },
    setup: (game) => ({ target: fairSpot(game), got: [0, 0] }),
    step(game) {
      const { m, players } = game;
      const near = players
        .filter((pl) => touching(pl, m.target.x, m.target.y, 36, 42))
        .sort((p, q) => Math.abs(p.x - m.target.x) - Math.abs(q.x - m.target.x))[0];
      if (!near) return null;
      m.got[near.index] += 1;
      near.events.push('grab-lantern');
      if (m.got[near.index] >= LANTERN_GOAL) {
        m.target = null;
        return near.index;
      }
      m.target = fairSpot(game);
      return null;
    },
    score: (game, pl) => `${game.m.got[pl.index]} / ${LANTERN_GOAL}`,
    progress: (game, pl) => game.m.got[pl.index] / LANTERN_GOAL,
    target: (game) => game.m.target,
    result: (game) => `${game.m.got[game.winner]} lanterns to ${game.m.got[1 - game.winner]}`,
  },
  {
    id: 'crown',
    scene: 0.52, // time of day on the title screen
    name: 'Crown Chase',
    blurb: `Hold the crown for ${CROWN_GOAL} seconds in total. Touch your rival to steal it.`,
    goal: `Hold the crown for ${CROWN_GOAL} seconds`,
    world: { cap: ARENA, sky: { from: 0.44, to: 0.7, span: ARENA } },
    setup(game) {
      const start = standable(game).sort((p, q) => Math.abs(p.y - 550) - Math.abs(q.y - 550))[0];
      return { holder: null, crown: spot(start), held: [0, 0], safe: 0 };
    },
    step(game, dt) {
      const { m, players } = game;
      m.safe = Math.max(0, m.safe - dt);
      if (m.holder === null) {
        const pl = players.find((p) => touching(p, m.crown.x, m.crown.y, 34, 40));
        if (pl) {
          m.holder = pl.index;
          m.safe = 1;
          pl.events.push('grab-crown');
        }
        return null;
      }
      const king = players[m.holder];
      const rival = players[1 - m.holder];
      m.crown = { x: king.x, y: king.y + 20 };
      m.held[m.holder] += dt;
      if (m.held[m.holder] >= CROWN_GOAL) return m.holder;
      if (m.safe <= 0 && touching(rival, king.x, king.y + 20, 34, 42)) {
        m.holder = rival.index;
        m.safe = 1.4;
        // The old holder is bumped away and briefly stunned, giving the thief a head start.
        const away = king.x >= rival.x ? 1 : -1;
        const sturdy = ANIMALS[king.animal].sturdy;
        king.vx = away * (sturdy ? 120 : 300);
        king.vy = sturdy ? 120 : 330;
        king.onGround = false;
        king.stun = sturdy ? 0.1 : 0.45;
        rival.events.push('steal-crown');
      }
      return null;
    },
    score: (game, pl) => `${Math.floor(game.m.held[pl.index])} / ${CROWN_GOAL} s`,
    progress: (game, pl) => game.m.held[pl.index] / CROWN_GOAL,
    // Point the holder at the chaser and everyone else at the crown.
    target: (game, i) => (game.m.holder === i ? game.players[1 - i] : game.m.crown),
    speed: (game, i) => (game.m.holder === i ? 0.88 : 1),
    result: (game) => `Rival held it for ${Math.floor(game.m.held[1 - game.winner])} s`,
  },
];
