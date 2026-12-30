import { DOG, EVENING } from './constants.js';

// Everything the child can use. Yaw 0 faces south (+z), Math.PI faces north.
//   at     where it is, r how near you must be
//   label  what the prompt says (text, or a function of the game)
//   spot   [x, y, z, yaw] where the child goes while using it; left out, they stay put
//   pose   how they hold themselves; time in seconds; loop: goes on until you walk away
//   give   needs gained over that time (per `time` seconds when looping)
//   can    when it is available
//   did    what it is called in the diary and in requests
const N = Math.PI;
const E = Math.PI / 2;
const W = -Math.PI / 2;

export const THINGS = [
  // Bedroom
  { id: 'bed', at: [-6.4, -3.4], r: 1.1, label: (g) => (g.hour >= EVENING ? 'Go to sleep' : 'Take a nap'), spot: [-7.2, 0.62, -3.3, 0], pose: 'lie', time: 7, give: { energy: 55 }, did: (g) => (g.hour >= EVENING ? 'sleep' : 'nap'), sound: 'snore' },
  { id: 'dresser', at: [-4.85, -4.1], r: 0.9, label: 'Change clothes', instant: true },
  { id: 'toybox', at: [-2.2, -4], r: 1.1, label: 'Play with your toys', spot: [-2.2, 0, -3.85, N], pose: 'reach', time: 4, give: { fun: 14 }, did: 'toys', sound: 'rummage' },
  { id: 'blocks', at: [-6.4, -1.2], r: 1.1, label: 'Build with blocks', spot: [-5.8, 0, -1.15, W], pose: 'floor', time: 5, give: { fun: 24 }, did: 'blocks', sound: 'block' },
  { id: 'fort', at: [-2.4, -1.5], r: 1.1, label: (g) => (g.fort ? 'Hide in the fort' : 'Build a blanket fort'), spot: (g) => (g.fort ? [-2.38, 0, -1.6, 0] : [-2.4, 0, -0.85, N]), pose: (g) => (g.fort ? 'floor' : 'reach'), time: (g) => (g.fort ? 6 : 4), loop: (g) => g.fort, give: { fun: 22, love: 6 }, did: 'fort', sound: 'cloth' },
  // Bathroom
  { id: 'tub', at: [-0.4, -3.8], r: 1, label: 'Take a bath', spot: [-0.97, 0.2, -4.1, 0], pose: 'floor', time: 7, give: { clean: 85, fun: 8 }, did: 'bath', sound: 'splash' },
  { id: 'toilet', at: [0.6, -4], r: 0.6, label: 'Use the potty', spot: [0.6, 0.42, -4.35, 0], pose: 'sit', time: 4, give: { clean: 4 }, did: 'potty', sound: 'flush' },
  { id: 'basin', at: [1.8, -4], r: 0.8, label: 'Brush your teeth', spot: [1.8, 0.2, -4.16, N], pose: 'brush', time: 5, give: { clean: 26 }, did: 'teeth', sound: 'brush' },
  // Kitchen
  { id: 'fridge', at: [3.05, -4], r: 0.9, label: 'Get a banana', spot: [3.1, 0, -3.8, 0], pose: 'eat', time: 3.5, give: { food: 26 }, did: 'banana', sound: 'munch', food: '#ffd83d' },
  { id: 'cook', at: [6.2, -3.7], r: 0.75, label: 'Help with the cooking', spot: [6.2, 0.3, -4.0, N], pose: 'stir', time: 6, give: { fun: 14, love: 18 }, did: 'cook', sound: 'stir' },
  { id: 'cookies', at: [7.15, -3.7], r: 0.7, label: 'Sneak a cookie', spot: [7.15, 0.3, -4.0, N], pose: 'reach', time: 2.2, give: { food: 9, fun: 12 }, did: 'cookie', sound: 'munch' },
  { id: 'table', at: [5.3, -0.4], r: 1.2, label: (g) => `Eat ${g.meal.name}`, can: (g) => g.meal?.ready, spot: [5.3, 0.42, -0.42, N], pose: 'eatSit', time: 6, give: { food: 70, love: 8 }, did: 'meal', sound: 'munch' },
  { id: 'piano', at: [5.4, 4.1], r: 0.95, label: 'Play the piano', spot: [5.4, 0.38, 4.42, 0], pose: 'play', time: 6, loop: true, give: { fun: 24 }, did: 'piano', sound: 'piano' },
  { id: 'books', at: [6.5, 3.3], r: 1.15, label: 'Read a book', spot: [6.5, 0.34, 3.3, W], pose: 'read', time: 7, give: { fun: 14, energy: 8, love: 4 }, did: 'book', sound: 'page' },
  // Living room
  { id: 'tv', at: [-1.7, 2.6], r: 0.95, label: 'Watch cartoons', spot: [-1.7, 0.44, 3.3, N], pose: 'sit', time: 8, loop: true, give: { fun: 24, energy: 5 }, did: 'tv', sound: 'tv' },
  { id: 'draw', at: [-6.3, 2.3], r: 0.95, label: 'Draw a picture', spot: [-6.32, 0.28, 2.36, N], pose: 'draw', time: 6, give: { fun: 26 }, did: 'draw', sound: 'scribble' },
  { id: 'lava', at: [-5.2, 0.9], r: 0.9, label: 'Play "the floor is lava"', can: (g) => !g.lava, instant: true },
  // Yard
  { id: 'swing', at: [-6.9, 11], r: 1.1, label: 'Get on the swing', spot: [-6.9, 0.55, 11, 0], pose: 'swing', time: 6, loop: true, give: { fun: 26 }, did: 'swing', sound: 'creak' },
  { id: 'mango', at: [-9.5, 11], r: 1.35, label: 'Shake the mango tree', can: (g) => g.mangoesLeft > 0, spot: [-9.5, 0, 11.75, N], pose: 'shake', time: 2, give: { fun: 6 }, did: 'shake', sound: 'leaves' },
  { id: 'sand', at: [6.2, 9.2], r: 1.25, label: 'Build a sandcastle', spot: [5.65, 0.06, 9.6, 2.2], pose: 'floor', time: 5, give: { fun: 28, clean: -14 }, did: 'castle', sound: 'sand' },
  { id: 'plants', at: [12.1, -1.55], r: 1.7, label: 'Water the plants', can: (g) => !g.watered, spot: [12.1, 0, -1.4, N], pose: 'pour', time: 4, give: { fun: 12 }, did: 'plants', sound: 'pour' },
  { id: 'bowl', at: [11.7, 7.6], r: 0.95, label: `Feed ${DOG}`, can: (g) => !g.fed, spot: [11.55, 0, 7.15, 0.4], pose: 'pour', time: 2.5, give: { love: 12 }, did: 'feed', sound: 'kibble' },
  { id: 'gate', at: [1.05, 16.4], r: 1.2, label: 'Wave to Aling Nena', spot: [1.05, 0, 16.2, 0], pose: 'wave', time: 2.5, give: { love: 12, fun: 4 }, did: 'neighbor', sound: 'hello' },
];

// What the parent may ask for. did: what has to happen, n: how many times.
export const REQUESTS = [
  { id: 'teeth', text: 'Brush your teeth', did: 'teeth' },
  { id: 'tidy', text: 'Put 3 toys in the toy box', did: 'tidy', n: 3, can: (g) => g.toys.filter((t) => !t.away).length >= 3 },
  { id: 'draw', text: 'Draw me a picture', did: 'draw' },
  { id: 'plants', text: 'Water the plants', did: 'plants', out: true, can: (g) => !g.watered },
  { id: 'feed', text: `Feed ${DOG}`, did: 'feed', out: true, can: (g) => !g.fed },
  { id: 'gift', text: 'Bring me a mango', did: 'gift', out: true, can: (g) => g.mangoesLeft > 0 },
  { id: 'neighbor', text: 'Say hi to Aling Nena at the gate', did: 'neighbor', out: true },
  { id: 'book', text: 'Read a book', did: 'book' },
  { id: 'bath', text: 'Take a bath', did: 'bath', can: (g) => g.needs.clean < 60 },
  { id: 'cook', text: 'Help me cook', did: 'cook' },
  { id: 'fetch', text: `Play fetch with ${DOG}`, did: 'fetch', out: true },
];
