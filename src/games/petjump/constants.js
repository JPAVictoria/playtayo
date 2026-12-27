// Screen layout: two half-width views side by side, drawn at a fixed size and scaled to fit.
export const VIEW_W = 640;
export const VIEW_H = 720;
export const CANVAS_W = VIEW_W * 2;
export const CANVAS_H = VIEW_H;

// World: x runs 0..VIEW_W, y is height measured upward from the ground. 40 px = 1 m.
export const PX_PER_M = 40;

// Physics runs at a fixed 120 steps per second.
export const STEP = 1 / 120;
export const GRAV = 2400;
export const FALL_GRAV = 1.25; // extra gravity on the way down, for a snappier jump
export const MAX_FALL = 1300;
export const RUN_SPEED = 300;
export const GROUND_ACCEL = 3600;
export const AIR_ACCEL = 2000;
export const SLIP_FACTOR = 0.09; // grip multiplier on slippery leaves
export const COYOTE = 0.08; // seconds you can still jump after walking off an edge
export const JUMP_BUFFER = 0.12; // seconds a jump press is remembered before landing
export const JUMP_CUT = 0.5; // releasing jump early cuts upward speed by this factor
export const DROP_TIME = 0.25; // seconds platforms are ignored after dropping through
export const WALL_LOCK = 0.16; // seconds of no steering after a wall jump
export const PLAYER_W = 30;
export const PLAYER_H = 34;

// Tuning: `jump` is take-off speed in px/s. Max jump height = jump² / (2 * GRAV).
// `tint` is the colour an animal is shown in before a player picks one.
export const ANIMALS = {
  frog: { name: 'Frog', blurb: 'Jumps highest', tint: '#63C76B', jump: 1000 },
  cat: { name: 'Cat', blurb: 'Wall-jumps off the edges', tint: '#FF8A5B', jump: 860, wallJump: true },
  bunny: { name: 'Bunny', blurb: 'Double jump', tint: '#FF9CC2', jump: 820, doubleJump: 760 },
  monkey: { name: 'Monkey', blurb: 'Hold jump to climb vines', tint: '#C98B5E', jump: 850, climb: 240 },
  maya: { name: 'Maya', blurb: 'Hold jump to glide', tint: '#E0604A', jump: 840, glide: 150 },
  tarsier: { name: 'Tarsier', blurb: 'Press drop in the air to dash', tint: '#D9A95B', jump: 850, dash: 640 },
  carabao: { name: 'Carabao', blurb: 'Fast, never slips, hard to knock', tint: '#7F8CA8', jump: 820, run: 1.14, sturdy: true },
  pangolin: { name: 'Pangolin', blurb: 'Press drop in the air to slam and bounce', tint: '#B98A55', jump: 840, slam: 1200, bounce: 1080 },
};
export const ANIMAL_ORDER = Object.keys(ANIMALS);
export const DASH_TIME = 0.15; // seconds a dash ignores gravity and steering

// Level generation limits come from the weakest single jump, so every animal can reach
// every platform without using its special ability.
export const WEAKEST_JUMP = Math.min(...Object.values(ANIMALS).map((a) => a.jump));
export const MAX_RISE = (WEAKEST_JUMP * WEAKEST_JUMP) / (2 * GRAV);
export const GAP_DY = Math.floor(MAX_RISE * 0.72); // max height between a platform and the next
export const GAP_DX = 90; // max horizontal edge-to-edge gap

export const COLORS = ['#FF8A5B', '#5B8CFF', '#FFD23F', '#FF7EB6', '#A67CFF', '#F4F1EA'];
export const HATS = ['none', 'beanie', 'tophat', 'crown', 'propeller', 'flower'];

export const PALETTE = {
  bark: '#5A3A4A',
  barkDark: '#43293A',
  leaf: '#5CC98A',
  leafDark: '#1F8A5B',
  mango: '#FFB627',
  pink: '#F0437A',
  ink: '#231B54',
};

export const FONT = '"Grandstander Variable", "Trebuchet MS", sans-serif';
