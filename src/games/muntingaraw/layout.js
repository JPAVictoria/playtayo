// The house and yard as plain numbers, shared by the simulation and the 3D view.
// Metres. x runs east, z runs south, y is up. The front door faces south.
export const HOUSE = { x0: -8, x1: 8, z0: -5, z1: 5.5 };
export const YARD = { x0: -16, x1: 18, z0: -9, z1: 17 };
// Everywhere the child may go: the yard, the near side of the street, and across to the far pavement.
export const TOWN = { x0: -47, x1: 57.5, z0: -9, z1: 26.4 };
export const inYard = (x, z) => x > YARD.x0 && x < YARD.x1 && z < YARD.z1;
export const ROAD = { z0: 18.7, z1: 24.9 };
export const WALL_H = 2.7;
export const DOOR_H = 2.05;
export const THICK = 0.16;

export const ROOMS = [
  { id: 'bedroom', x0: -8, x1: -1.5, z0: -5, z1: 0 },
  { id: 'bathroom', x0: -1.5, x1: 2.5, z0: -5, z1: 0 },
  { id: 'kitchen', x0: 2.5, x1: 8, z0: -5, z1: 5.5 },
  { id: 'living', x0: -8, x1: 2.5, z0: 0, z1: 5.5 },
];
export const roomAt = (x, z) => ROOMS.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)?.id || null;
export const indoors = (x, z) => x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1;

// run 'x': along x at z = at. run 'z': along z at x = at. sides: the room on the low and the high side.
// doors: [from, to]. windows: [from, to, bottom, top].
export const WALLS = [
  { run: 'x', at: -5, from: -8, to: -1.5, sides: ['out', 'bedroom'], windows: [[-7.75, -6.55, 1.15, 2.1]] },
  { run: 'x', at: -5, from: -1.5, to: 2.5, sides: ['out', 'bathroom'], windows: [[-0.35, 0.35, 1.45, 2.1]] },
  { run: 'x', at: -5, from: 2.5, to: 8, sides: ['out', 'kitchen'], windows: [[3.95, 5.05, 1.15, 2.05]] },
  { run: 'x', at: 0, from: -8, to: -1.5, sides: ['bedroom', 'living'], doors: [[-4.6, -3.4]] },
  { run: 'x', at: 0, from: -1.5, to: 2.5, sides: ['bathroom', 'living'], doors: [[0.2, 1.4]] },
  { run: 'x', at: 5.5, from: -8, to: 2.5, sides: ['living', 'out'], doors: [[0.4, 1.7]], windows: [[-6.6, -4.9, 0.9, 2.1], [-2.7, -0.9, 0.9, 2.1]] },
  { run: 'x', at: 5.5, from: 2.5, to: 8, sides: ['kitchen', 'out'], windows: [[4.4, 6.4, 0.95, 2.1]] },
  { run: 'z', at: -8, from: -5, to: 0, sides: ['out', 'bedroom'], windows: [[-2.3, -1.1, 0.95, 2.1]] },
  { run: 'z', at: -8, from: 0, to: 5.5, sides: ['out', 'living'], windows: [[2.1, 3.5, 0.95, 2.1]] },
  { run: 'z', at: -1.5, from: -5, to: 0, sides: ['bedroom', 'bathroom'] },
  { run: 'z', at: 2.5, from: -5, to: 0, sides: ['bathroom', 'kitchen'] },
  { run: 'z', at: 2.5, from: 0, to: 5.5, sides: ['living', 'kitchen'], doors: [[1.2, 4.2]] },
  { run: 'z', at: 8, from: -5, to: 0, sides: ['kitchen', 'out'], windows: [[-2.7, -1.3, 0.95, 2.1]] },
  { run: 'z', at: 8, from: 0, to: 5.5, sides: ['kitchen', 'out'], doors: [[1, 2.2]] },
];

// Splits a span at its gaps: solid pieces between the doors.
export function solids(from, to, gaps = []) {
  const out = [];
  let a = from;
  for (const [g0, g1] of gaps) {
    if (g0 > a) out.push([a, g0]);
    a = g1;
  }
  if (to > a) out.push([a, to]);
  return out;
}

const box = (id, x0, x1, z0, z1, top) => ({ id, x0, x1, z0, z1, top });

// Furniture you bump into, or stand on if you can get up there.
export const FURNITURE = [
  box('bed', -7.85, -6.6, -4.85, -2.75, 0.5),
  box('nightstand', -6.5, -6.05, -4.85, -4.4, 0.5),
  box('dresser', -5.5, -4.2, -4.85, -4.35, 0.9),
  box('toybox', -2.65, -1.7, -4.8, -4.2, 0.5),
  box('chairA', -3.0, -2.65, -2.5, -2.15, 0.34),
  box('chairB', -2.1, -1.75, -2.5, -2.15, 0.34),
  box('tub', -1.4, -0.55, -4.75, -2.9, 0.55),
  box('toilet', 0.4, 0.8, -4.85, -4.2, 0.4),
  box('basin', 1.4, 2.2, -4.9, -4.42, 0.8),
  box('step', 1.55, 2.05, -4.35, -3.98, 0.2),
  box('basket', 1.9, 2.35, -0.75, -0.3, 0.55),
  box('fridge', 2.65, 3.45, -4.9, -4.2, 1.75),
  box('counter', 3.5, 7.9, -4.9, -4.3, 0.88),
  box('stoolK', 6.0, 6.4, -4.2, -3.82, 0.3),
  box('stoolC', 6.95, 7.35, -4.2, -3.82, 0.3),
  box('table', 4.5, 6.1, -1.75, -0.65, 0.66),
  box('chairN', 5.1, 5.5, -2.25, -1.85, 0.4),
  box('chairS', 5.1, 5.5, -0.55, -0.15, 0.4),
  box('chairW', 3.95, 4.35, -1.4, -1.0, 0.4),
  box('piano', 4.7, 6.1, 4.85, 5.35, 0.75),
  box('bench', 5.05, 5.75, 4.25, 4.6, 0.36),
  box('shelf', 7.45, 7.9, 2.9, 4.6, 1.35),
  box('beanbag', 6.15, 6.95, 2.9, 3.7, 0.32),
  box('tv', -2.5, -0.7, 0.12, 0.5, 0.45),
  box('sofa', -2.8, -0.6, 3.0, 3.55, 0.42),
  box('sofaBack', -2.8, -0.6, 3.55, 3.8, 0.85),
  box('coffee', -2.2, -1.1, 1.5, 2.1, 0.36),
  box('craft', -6.95, -5.7, 1.25, 1.95, 0.46),
  box('craftStool', -6.5, -6.15, 2.2, 2.55, 0.26),
  box('armchair', -7.7, -6.8, 3.9, 4.75, 0.42),
  box('volcano', -5.45, -4.95, 0.3, 0.75, 0.32),
  box('cushion1', -5.85, -5.15, 3.5, 4.2, 0.12),
  box('cushion2', -4.45, -3.75, 2.75, 3.45, 0.12),
  box('cushion3', -0.3, 0.4, 2.0, 2.7, 0.12),
  box('plant', 1.95, 2.3, 4.9, 5.25, 0.5),
  // Outside
  box('tree', -9.95, -9.1, 10.6, 11.4, 4),
  box('rimN', 5, 7.4, 7.95, 8.1, 0.2),
  box('rimS', 5, 7.4, 10.3, 10.45, 0.2),
  box('rimW', 4.95, 5.1, 7.95, 10.45, 0.2),
  box('rimE', 7.3, 7.45, 7.95, 10.45, 0.2),
  box('bedA', 10.6, 13.6, -3.2, -2.2, 0.3),
  box('bedB', 10.6, 13.6, -0.9, 0.1, 0.3),
  box('doghouse', 12.6, 14, 6.2, 7.5, 1.1),
  box('postA', -3.05, -2.95, -7.25, -7.15, 2),
  box('postB', 3.95, 4.05, -7.25, -7.15, 2),
  box('potA', -0.35, 0.1, 5.85, 6.3, 0.45),
  box('potB', 2, 2.45, 5.85, 6.3, 0.45),
];
export const TRAMPOLINE = { id: 'trampoline', x0: -13.2, x1: -10.8, z0: 3.8, z1: 6.2, top: 0.45, bouncy: true };
export const BUBBLER = [3.6, 12.6];

// The yard fence: [x0, z0, x1, z1], with gaps for the front gate and a way out on each side.
export const FENCES = [
  [-16, 17, 0.3, 17], [1.8, 17, 18, 17], [-16, -9, -16, 13.4], [-16, 14.9, -16, 17], [18, -9, 18, 12], [18, 13.5, 18, 17],
];
const fenceBoxes = FENCES.map(([x0, z0, x1, z1]) => box('fence', x0 - 0.06, x1 + 0.06, z0 - 0.06, z1 + 0.06, 1.2));

// Houses: middle, which way they face, colours, and width. Those with an id can be walked up to.
export const HOMES = [
  { id: 'nena', x: -25, z: 7.5, yaw: 0, wall: '#ffe09a', roof: '#3f8f9b' },
  { id: 'dodong', x: 39, z: 7.5, yaw: 0, wall: '#a8d6f0', roof: '#d9583b' },
  { id: 'cora', x: 51.5, z: 7.5, yaw: 0, wall: '#f7c1d5', roof: '#6a5bb0' },
  // Across the street
  ...[-55.4, -44.4, -33.4, -22.4, -11.4, -0.4, 10.6, 21.6, 32.6, 43.6, 54.6, 65.6].map((x, i) => ({
    x, z: 34 + (i % 2) * 0.5, yaw: Math.PI, wall: ['#f4a18a', '#ffe09a', '#a8d6f0', '#c9e4a5', '#f7c1d5'][i % 5], roof: ['#6a5bb0', '#3f8f9b', '#d9583b', '#b5442a'][i % 4],
  })),
  // Behind the hedge
  ...[-47, -34, -21, -8, 5, 18, 31, 44, 57].map((x, i) => ({
    x, z: -25 - (i % 2), yaw: 0, wall: ['#c9e4a5', '#f7c1d5', '#ffe09a', '#a8d6f0'][i % 4], roof: ['#d9583b', '#6a5bb0', '#b5442a'][i % 3],
  })),
];
export const TREES = [
  [-31, 14.8, 1.25], [-45.2, 13.6, 1.4], [-44.6, -3.6, 1.7], [-33, -4.4, 1.6], [-20, 1.5, 1.4], [19.6, 1.4, 1.5], [33.2, 2, 1.4], [34.6, 15.4, 1.15], [45.6, 2.4, 1.6], [56.2, 15.2, 1.2],
];

// The pond, the playground and other landmarks
export const POND = { x: -39, z: 5.5, rx: 5.4, rz: 4.3 };
export const inPond = (x, z, k = 1) => ((x - POND.x) / (POND.rx * k)) ** 2 + ((z - POND.z) / (POND.rz * k)) ** 2 < 1;
export const MERRY = [28, 7];
export const SEESAW = { x: 23, z: 11.5, y: 0.5, arm: 1.25 };
export const RAMPS = [[23, -4], [30.5, -5.5], [-28, -5]]; // ride over one fast to take off
export const RACE = [[26, 18], [50, 17.6], [53, 25.4], [26, 25.4], [1, 25.4], [-22, 25.4], [-42, 25.2], [-42, 18], [-19, 17.8], [5.5, 18]];
export const RACE_START = [5.5, 18];
export const CLUB = { x0: -24.2, x1: -20.8, z0: -5.8, z1: -2.6, top: 2.3 };
export const MEADOW = { x: 43, z: -4, rx: 5, rz: 2.8 };
export const ROPE = [11, 15.3];
export const POT = [33, 15.4];
export const TREASURES = [[-14, 5], [-4, -7.8], [14.5, -6], [-30, 2], [-44.5, 0.5], [-34, -7], [21, -7], [33, -1.5], [36, 1.5], [55.5, 5], [48, 3], [-29, 12.5]];
export const HOOP = [32.2, 2.35, 5.45];
export const BIKE_HOME = [3.3, 15.7];
export const HIDING = [[20.6, 5.2], [24.9, 5.4], [30.6, 4.4], [19.2, 0.6], [33.4, 1.1], [34.7, 14.6], [36.2, 12.2], [42.7, 12.3], [29, 14.6], [20, 15.9], [31, 16.2]];
export const CAT_SPOTS = [[-26.8, 11.2], [-31.6, 14.2], [-37, 12.4], [24.6, 8.2], [36.4, 11.4], [-13.5, 14.8], [6.8, 14.4], [47.2, 11.2]];

export const TOWN_BOXES = [
  ...HOMES.filter((h) => h.id).map((h) => box('home', h.x - 3.5, h.x + 3.5, h.z - 2.5, h.z + 2.5, 5)),
  ...TREES.map(([x, z, k]) => box('trunk', x - 0.17 * k, x + 0.17 * k, z - 0.17 * k, z + 0.17 * k, 5)),
  box('counter2', -21, -17.6, 13.1, 13.6, 1.3),
  box('shelf2', -21, -17.6, 11.3, 11.6, 2.4),
  box('side2', -17.7, -17.5, 11.3, 13.6, 2.4),
  box('dock', -39.7, -38.3, 7.6, 11.2, 0.18),
  box('bench2', -34.5, -32.3, 10.55, 11.1, 0.42),
  box('slide', 21.1, 24.3, 6.2, 7.0, 1.5),
  box('merry', 26.95, 29.05, 5.95, 8.05, 0.5),
  box('seesaw', 21.6, 24.4, 11.35, 11.65, 0.5),
  ...[27, 30.4].flatMap((x) => [11.5, 12.3].map((z) => box('bar', x - 0.05, x + 0.05, z - 0.05, z + 0.05, 1.75))),
  box('pole', 32.1, 32.3, 4.7, 4.9, 3),
  box('jeep', 37.2, 41.8, 13.1, 14.9, 1.9),
  { ...box('club', CLUB.x0, CLUB.x1, CLUB.z0, CLUB.z1, CLUB.top) },
  box('rail', CLUB.x0, CLUB.x1, CLUB.z0, CLUB.z0 + 0.08, 3.1), box('rail', CLUB.x0, CLUB.x0 + 0.08, CLUB.z0, CLUB.z1, 3.1), box('rail', CLUB.x1 - 0.08, CLUB.x1, CLUB.z0, CLUB.z1, 3.1),
  box('carabao', 37.4, 38.6, -4.9, -3.1, 1.6),
  ...[-1.3, 1.3].map((d) => box('ropePost', ROPE[0] + d - 0.06, ROPE[0] + d + 0.06, ROPE[1] - 0.06, ROPE[1] + 0.06, 1.2)),
  box('potPole', POT[0] + 0.8, POT[0] + 0.95, POT[1] - 0.5, POT[1] - 0.35, 2.6),
  box('nest', 45.1, 46.1, 7.6, 8.4, 0.7),
  box('flowersA', 48, 50.9, 12.2, 13.2, 0.3),
  box('flowersB', 52.1, 55, 12.2, 13.2, 0.3),
];

const wallBoxes = WALLS.flatMap((w) =>
  solids(w.from, w.to, w.doors).map(([a, b]) => {
    const [lo, hi, half] = [a - (a === w.from ? 0.08 : 0), b + (b === w.to ? 0.08 : 0), THICK / 2];
    return w.run === 'x' ? box('wall', lo, hi, w.at - half, w.at + half, WALL_H) : box('wall', w.at - half, w.at + half, lo, hi, WALL_H);
  }),
);
export const BOXES = [...FURNITURE, ...wallBoxes, ...fenceBoxes, ...TOWN_BOXES];

// Where the sparks appear in "the floor is lava".
export const LAVA_SPOTS = [
  [-1.7, 0.42, 3.27], [-1.65, 0.36, 1.8], [-1.6, 0.45, 0.32], [-7.25, 0.42, 4.3], [-5.5, 0.12, 3.85],
  [-4.1, 0.12, 3.1], [0.05, 0.12, 2.35], [-6.3, 0.46, 1.6],
];

export const PUDDLES = [[-3.4, 8.4, 0.9], [3.2, 9.3, 0.7], [-1.2, 12.6, 1.1], [9.6, 4.2, 0.85], [-11, 8, 0.8], [8.6, 13.4, 1]];
export const TOY_SPOTS = [[-5.2, -2.2], [-3.9, -3.2], [-7.2, -0.6], [-3.2, 1.3], [-7.3, 2.9], [-3.4, 4.6], [3.4, 1.9], [6.9, 1.0], [-0.4, 4.6]];
export const TOYS = ['bear', 'car', 'duck', 'train', 'robot'];
export const SWING = { x: -6.9, z: 11, top: 3.5, len: 2.95 };

// Paths for the parent: places, and which of them connect in a straight, clear line.
export const NODES = {
  bed: [-5.2, -2.8], bedN: [-4, -0.6], bedS: [-4, 0.7], mid: [-3.3, 2.4], hall: [1.0, 2.5],
  bathS: [0.8, 0.7], bathN: [0.8, -0.7], bath: [0.9, -3.2],
  kit: [3.3, 2.3], kitN: [3.4, -2.6], stove: [4.9, -3.5], kitE: [6.9, 0.7], sideIn: [7.3, 1.6], sideOut: [9, 1.6],
  frontIn: [1.05, 4.7], frontOut: [1.05, 6.9], corner: [9.2, 7], garden: [12.1, -1.55], gardenW: [9.6, -1.55],
  yard: [1.05, 10.5], tree: [-5.2, 9.6], gate: [1.05, 15.6],
  // The street, west to east, and the places off it
  gateS: [1.05, 18], wA: [-42, 18], wB: [-33.4, 18], wC: [-25, 18], wD: [-19.3, 18], eA: [26, 18], eB: [36, 18], eC: [44.5, 18], eD: [51.5, 18],
  nenaDoor: [-25, 10.5], nenaIn: [-22.2, 12.3], till: [-19.3, 12.35], bench: [-33.4, 12],
  benDoor: [-33.4, 31.2], beaDoor: [21.6, 31.2], joyDoor: [32.6, 31.7], tonyoDoor: [-44.4, 31.7],
  pgIn: [26, 15.8], pgMid: [26, 13.6], pgHop: [21.5, 13.6], pgSlide: [25.6, 9.2], pgE: [31.8, 13.6], court: [31.6, 9],
  dodDoor: [39, 10.5], dodYard: [42.9, 11.6], dodFront: [42.9, 15.8], dodWork: [39.5, 15.6],
  coraDoor: [51.5, 10.5], coraPath: [51.5, 14], coraBed: [50.5, 14.1],
};
const LINKS = [
  'bed bedN', 'bedN bedS', 'bedS mid', 'mid hall', 'hall bathS', 'bathS bathN', 'bathN bath', 'hall kit', 'kit kitN', 'kitN stove',
  'kit sideIn', 'kitE sideIn', 'sideIn sideOut', 'hall frontIn', 'frontIn frontOut', 'sideOut gardenW', 'gardenW garden',
  'frontOut yard', 'yard tree', 'yard gate', 'sideOut corner', 'corner frontOut',
  'gate gateS', 'wA wB', 'wB wC', 'wC wD', 'wD gateS', 'gateS eA', 'eA eB', 'eB eC', 'eC eD',
  'wC nenaDoor', 'nenaDoor nenaIn', 'nenaIn till', 'wB bench', 'wB benDoor', 'wA tonyoDoor', 'eA beaDoor', 'eB joyDoor',
  'eA pgIn', 'pgIn pgMid', 'pgMid pgHop', 'pgMid pgSlide', 'pgMid pgE', 'pgE court',
  'dodDoor dodYard', 'dodYard dodFront', 'dodFront dodWork', 'dodFront eC', 'coraDoor coraPath', 'coraPath eD', 'coraPath coraBed',
].map((s) => s.split(' '));

/** The places to walk through to get from one to another. */
export function route(from, to) {
  const back = { [from]: null };
  const queue = [from];
  while (queue.length) {
    const n = queue.shift();
    if (n === to) break;
    for (const [a, b] of LINKS) {
      const next = a === n ? b : b === n ? a : null;
      if (next && !(next in back)) {
        back[next] = n;
        queue.push(next);
      }
    }
  }
  const path = [];
  for (let n = to; n; n = back[n]) path.unshift(n);
  return path;
}
export const nearestNode = (x, z) =>
  Object.keys(NODES).reduce((best, n) => (Math.hypot(NODES[n][0] - x, NODES[n][1] - z) < Math.hypot(NODES[best][0] - x, NODES[best][1] - z) ? n : best));
