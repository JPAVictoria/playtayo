import { DOG, EVENING } from './constants.js';
import { CLUB, MEADOW, MERRY, POT, ROPE, SEESAW } from './layout.js';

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

export const spin = (t) => t * Math.min(2.4, 0.8 + t * 0.12);
export const seesaw = (t) => Math.sin(t * 2.1) * 0.26;
function rideSlide(t) {
  if (t < 1.4) return [21, (t / 1.4) * 1.45, 6.6, E, 'climb'];
  if (t < 1.9) return [21 + (t - 1.4) * 1.6, 1.45, 6.6, E, 'sit'];
  const k = Math.min(1, ((t - 1.9) / 1) ** 1.6);
  return [21.8 + k * 3, 1.45 - k * 1.33, 6.6, E, 'sit'];
}

/** Kalabaw's slow lap of the meadow. Lasts LAP seconds and ends where it began. */
const LAP = 15;
export function carabaoAt(t) {
  const a = Math.PI + (t / LAP) * Math.PI * 2;
  return [MEADOW.x + Math.cos(a) * MEADOW.rx, MEADOW.z + Math.sin(a) * MEADOW.rz, Math.atan2(-Math.sin(a) * MEADOW.rx, Math.cos(a) * MEADOW.rz)];
}
function rideCarabao(t) {
  const [x, z, yaw] = carabaoAt(t);
  return [x, 1.2 + Math.sin(t * 5) * 0.03, z, yaw, 'saddle'];
}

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
// The playground. ride: where the child is, and how they hold themselves, t seconds in.
  { id: 'slide', at: [20.8, 6.6], r: 1.1, label: 'Go down the slide', ride: rideSlide, end: [25, 6.6], time: 3.4, give: { fun: 15 }, did: 'slide', sound: 'whoosh' },
  { id: 'merry', at: MERRY, r: 1.9, label: 'Ride the merry-go-round', ride: (t) => [MERRY[0] + Math.sin(spin(t)) * 0.75, 0.42, MERRY[1] + Math.cos(spin(t)) * 0.75, spin(t), 'sit'], time: 6, loop: true, give: { fun: 26 }, did: 'merry', sound: 'creak' },
  { id: 'seesaw', at: [21.7, 11.5], r: 1.1, label: 'Ride the seesaw', ride: (t) => [SEESAW.x - SEESAW.arm * Math.cos(seesaw(t)), SEESAW.y + 0.03 - SEESAW.arm * Math.sin(seesaw(t)), SEESAW.z, E, 'sit'], time: 6, loop: true, give: { fun: 24 }, did: 'seesaw', sound: 'creak' },
  { id: 'monkey', at: [27, 11.9], r: 1.1, label: 'Cross the monkey bars', ride: (t) => [27.2 + Math.min(1, Math.max(0, t - 0.5) / 4.2) * 3, 0.76 * Math.min(1, t * 2.5), 11.9, E, 'hang'], end: [30.9, 11.9], time: 5, give: { fun: 20, energy: -4 }, did: 'monkey' },
  { id: 'hop', at: [20.4, 14.6], r: 1.1, label: 'Play hopscotch', ride: (t) => [20.6 + Math.min(1, t / 4.4) * 5.2, Math.abs(Math.sin((Math.min(t, 4.4) / 4.4) * Math.PI * 7)) * 0.3, 14.6, E, 'hop'], end: [26, 14.6], time: 4.6, give: { fun: 20 }, did: 'hop', sound: 'step' },
  { id: 'hoop', at: [32.2, 8.4], r: 1.3, label: 'Shoot some hoops', spot: [32.2, 0, 8.6, N], pose: 'ready', time: 9, loop: true, mini: 'hoop', give: { fun: 14 } },
  { id: 'dance', at: [26, 15], r: 2.2, label: 'Dance!', can: (g) => g.party, pose: 'dance', time: 4, loop: true, give: { fun: 30, love: 8 }, did: 'dance' },
  { id: 'pot', at: POT, r: 1.3, label: 'Smash the clay pot!', can: (g) => g.party && !g.potBroken, spot: [POT[0], 0, POT[1] + 0.55, N], pose: 'batter', time: 9, loop: true, mini: 'pot' },
  { id: 'rope', at: ROPE, r: 1, label: 'Jump rope', spot: [ROPE[0], 0, ROPE[1], 0], pose: 'skip', time: 9, loop: true, mini: 'rope', give: { fun: 16 }, did: 'rope' },
  // The treehouse and the meadow. y: how high up you have to be to use it.
  { id: 'treehouse', at: [-21.6, -2.2], y: 0, r: 1.1, label: 'Climb up to the treehouse', ride: (t) => [-21.6, Math.min(CLUB.top, (t / 1.9) * CLUB.top), t < 1.9 ? -2.42 : -2.42 - (t - 1.9) * 1.4, N, t < 1.9 ? 'climb' : 'idle'], end: [-21.6, -3.2, CLUB.top], time: 2.4, give: { fun: 12 }, did: 'treehouse', sound: 'step' },
  { id: 'scope', at: [-23.3, -4.6], y: CLUB.top, r: 1.2, label: (g) => (g.hour > 18.4 ? 'Look at the stars' : 'Look through the telescope'), spot: [-23.1, CLUB.top, -4.3, N], pose: 'peer', time: 4.5, give: { fun: 18 }, did: (g) => (g.hour > 18.4 ? 'stargaze' : 'scope') },
  { id: 'carabao', at: [38, -3.4], y: 0, r: 1.5, label: 'Ride Kalabaw', ride: rideCarabao, time: LAP, give: { fun: 30, love: 10 }, did: 'carabao', sound: 'moo' },
  // The pond
  { id: 'fishing', at: [-39, 8.2], r: 1.2, label: 'Go fishing', spot: [-39, 0.18, 7.95, N], pose: 'fish', time: 9, loop: true, mini: 'fish', give: { fun: 12 } },
  { id: 'ducks', at: [-42.6, 10.4], r: 1.5, label: 'Feed the ducks', spot: [-42.4, 0, 10.2, 2.7], pose: 'pour', time: 4, give: { fun: 14, love: 8 }, did: 'ducks', sound: 'quack' },
  // Mang Dodong's and Lola Cora's
  { id: 'wash', at: [39.5, 15.4], r: 1.6, label: 'Wash the jeepney', can: (g) => !g.washed, spot: [39.9, 0, 15.25, N], pose: 'reach', time: 5, give: { fun: 14, clean: -5 }, did: 'wash', sound: 'splash' },
  { id: 'nest', at: [45.6, 8.9], r: 1.1, label: 'Look for eggs', can: (g) => g.eggs > 0, spot: [45.6, 0, 8.75, N], pose: 'reach', time: 2.2, give: { fun: 8 }, did: 'egg', sound: 'cluck' },
  { id: 'flowers', at: [53.5, 13.5], r: 1.5, label: 'Pick a flower', can: (g) => g.flowers > 0, spot: [53.5, 0, 13.6, N], pose: 'pet', time: 1.8, give: { fun: 6 }, did: 'flower', sound: 'leaves' },
  { id: 'coraWater', at: [48.7, 13.5], r: 1.2, label: "Water Lola Cora's flowers", can: (g) => !g.coraWatered, spot: [48.8, 0, 13.65, N], pose: 'pour', time: 4, give: { fun: 10 }, did: 'coraWater', sound: 'pour' },
];

// What the parent may ask for. did: what has to happen, n: how many times.
export const REQUESTS = [
  { id: 'teeth', text: 'Brush your teeth', did: 'teeth' },
  { id: 'tidy', text: 'Put 3 toys in the toy box', did: 'tidy', n: 3, can: (g) => g.toys.filter((t) => !t.away).length >= 3 },
  { id: 'draw', text: 'Draw me a picture', did: 'draw' },
  { id: 'plants', text: 'Water the plants', did: 'plants', out: true, can: (g) => !g.watered },
  { id: 'feed', text: `Feed ${DOG}`, did: 'feed', out: true, can: (g) => !g.fed },
  { id: 'gift', text: 'Bring me a mango', did: 'gift', out: true, can: (g) => g.mangoesLeft > 0 },
  { id: 'neighbor', text: 'Go and say hi to a neighbor', did: 'neighbor', out: true },
  { id: 'errand', text: 'Buy eggs at Aling Nena\'s store', did: 'errand', out: true },
  { id: 'dogWalk', text: `Walk ${DOG} outside the gate`, did: 'dogWalk', out: true },
  { id: 'flowerHome', text: 'Bring me a flower', did: 'flowerHome', out: true },
  { id: 'book', text: 'Read a book', did: 'book' },
  { id: 'bath', text: 'Take a bath', did: 'bath', can: (g) => g.needs.clean < 60 },
  { id: 'cook', text: 'Help me cook', did: 'cook' },
  { id: 'fetch', text: `Play fetch with ${DOG}`, did: 'fetch', out: true },
];
