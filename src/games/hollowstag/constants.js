// The HUD is drawn on a 1280x720 canvas laid over the 3D view.
export const W = 1280;
export const H = 720;
export const STEP = 1 / 120; // fixed physics timestep
export const ARENA = 13.5; // radius in metres
export const GAP = 0.95; // how close the two fighters can stand

export const PLAYER = {
  hp: 100,
  stamina: 100,
  regen: 46, // stamina per second
  regenDelay: 0.45, // seconds after spending before it comes back
  jog: 4.3,
  sprint: 6.6,
  sprintCost: 13, // stamina per second
  flasks: 4,
  heal: 55,
  rollCost: 20,
  rollTime: 0.56,
  rollSpeed: 8.2,
  safeFrom: 0.02, // the part of a roll where most attacks pass over you
  safeTo: 0.39,
  jumpCost: 9,
  jumpSpeed: 6.7,
  gravity: 17.5,
  clear: 0.28, // feet this high are over a low attack
  parryCost: 9,
  parryFrom: 0.02, // the part of a parry that turns a blade aside
  parryTo: 0.24,
  parryTime: 0.58,
};

export const BOSS = {
  name: 'Aldric, the Hollow Stag',
  name2: 'Aldric, Crown of Embers',
  hp: 2500,
  poise: 100, // how much punishment it takes to bring him to his knees
  parryPoise: 30, // how much of that a parry deals
  leech: 32, // strength he takes back with each blow he lands
  walk: 2.1,
};

export const C = { pale: '#ece6d6', gold: '#c9a45c', goldDark: '#6f5a34', ember: '#ff8f3d' };
export const SERIF = 'Cinzel, "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
