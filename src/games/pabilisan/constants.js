// The HUD is drawn on a 1280x720 canvas laid over the 3D view.
export const W = 1280;
export const H = 720;
export const STEP = 1 / 120; // fixed physics timestep
export const LAPS = 3;
export const COUNTDOWN = 3.6; // seconds from the grid to "go"
export const GRAVITY = 22;
export const SEA = 0; // height of the water

// Metres, seconds, metres per second.
// turn: sideways pull available in a corner. slide: the same while drifting.
// charge: how fast a drift fills the boost. stats are for the garage screen, out of 5.
export const CARS = [
  { id: 'tala', name: 'Tala', about: 'Sticks to the road. Easy to trust.', accel: 17, top: 57, turn: 25, slide: 27, charge: 0.9, stats: { Grip: 5, Drift: 3, Speed: 3 } },
  { id: 'bagyo', name: 'Bagyo', about: 'Lives sideways. Fills its boost fastest.', accel: 17.5, top: 58, turn: 21.5, slide: 30, charge: 1.3, stats: { Grip: 3, Drift: 5, Speed: 3 } },
  { id: 'kidlat', name: 'Kidlat', about: 'Fastest on the straights. Brake early.', accel: 18.5, top: 64, turn: 21.5, slide: 27, charge: 0.9, stats: { Grip: 2, Drift: 3, Speed: 5 } },
];

export const PAINTS = [
  { name: 'Mango', body: '#f2a20c', trim: '#17324d' },
  { name: 'Sili', body: '#c3161c', trim: '#f4efe2' },
  { name: 'Dagat', body: '#0d5fa8', trim: '#f6c927' },
  { name: 'Perlas', body: '#e9e6dc', trim: '#c3161c' },
  { name: 'Dahon', body: '#1c6b45', trim: '#f4efe2' },
  { name: 'Uling', body: '#23262b', trim: '#f2a20c' },
];

export const BOOST = { at: [0.7, 1.5, 2.4], time: [0.8, 1.4, 2.1], push: 15, top: 1.2 };
export const DRAFT = { near: 4, far: 26, wide: 2.6, push: 5, top: 1.07 };

// Road-sign enamel.
export const C = { blue: '#0b4a8f', deep: '#062c58', white: '#f7f5ec', yellow: '#ffc61a', red: '#d3222a', black: '#14171c' };
export const FONT = '"Overpass", "Highway Gothic", "Arial Narrow", Arial, sans-serif';
