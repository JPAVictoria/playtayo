// The HUD is drawn on a 1280x720 canvas laid over the 3D view.
export const W = 1280;
export const H = 720;
export const STEP = 1 / 120; // fixed physics timestep
export const EDGE = { x: 30, z: 22 }; // half the yard, in metres
export const HANGAR = { x: 12, z: 9, eave: 6.4, ridge: 8.6 };
export const WAVES = 8; // the last one brings the Juggernaut
export const BREAK = 20; // seconds between waves

export const PLAYER = {
  hp: 100,
  r: 0.34,
  tall: 1.78,
  low: 1.15,
  walk: 4.4,
  sprint: 6.9,
  crouch: 2.3,
  jump: 5.7,
  gravity: 15.5,
  healAfter: 4.5, // seconds without being hit before health comes back
  heal: 24, // health per second once it does
  grenades: 3,
};

export const C = { bone: '#ece7da', dim: '#a9a796', signal: '#ff8a3c', red: '#ff4a36', green: '#b9d08b', ink: '#11140f' };
export const STENCIL = '"Saira Stencil One", "Arial Narrow", Impact, sans-serif';
export const SANS = '"Saira Variable", "Arial Narrow", Arial, sans-serif';
