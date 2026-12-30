import * as THREE from 'three';
import { DOOR_H, FURNITURE, HOUSE, LAVA_SPOTS, ROOMS, THICK, WALLS, WALL_H, solids } from '../layout.js';
import { drawDiary } from '../diary.js';
import { Kit, picture } from './shapes.js';

const PAINT = { out: '#57aeb6', bedroom: '#93c6ea', bathroom: '#a5dccd', kitchen: '#ffd894', living: '#f7bfa0' };
const TRIM = '#fff8ea';
const WOOD = '#c98a4e';
const DARK = '#93592f';
const PALE = '#e6b877';
const RED = '#e4432f';
const SUN = '#ffb81f';
const GREEN = '#3c9d4e';
const BLUE = '#2f7fd6';
const F = Object.fromEntries(FURNITURE.map((b) => [b.id, b]));
const PI = Math.PI;
const mid = (b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];

// Each wall can sink into the ground when it is in the way.
function makeWall(w, i) {
  const k = new Kit();
  const along = w.run === 'x';
  const h = WALL_H - i * 0.0015; // tops at a hair's difference, so crossings don't flicker
  const half = THICK / 2;
  const put = (a, b, y0, y1, off, thick, col, o = {}) =>
    along ? k.box(b - a, y1 - y0, thick, col, (a + b) / 2, y0, w.at + off, { r: 0.004, ...o }) : k.box(thick, y1 - y0, b - a, col, w.at + off, y0, (a + b) / 2, { r: 0.004, ...o });
  const piece = (a, b, y0, y1) => {
    put(a, b, y0, y1, -half / 2, half, PAINT[w.sides[0]]);
    put(a, b, y0, y1, half / 2, half, PAINT[w.sides[1]]);
  };
  const [from, to] = [w.from - half, w.to + half];
  const doors = w.doors || [];
  const windows = w.windows || [];
  const gaps = [...doors.map(([a, b]) => [a, b, 0, DOOR_H]), ...windows].sort((p, q) => p[0] - q[0]);
  for (const [a, b] of solids(from, to, gaps)) piece(a, b, -0.02, h);
  for (const [a, b, lo, hi] of gaps) {
    if (lo > 0) piece(a, b, -0.02, lo);
    piece(a, b, hi, h);
  }
  put(from - 0.01, to + 0.01, h - 0.03, h + 0.03, 0, THICK + 0.05, TRIM, { r: 0.02 });
  for (const [a, b] of solids(from, to, doors)) for (const s of [-1, 1]) put(a, b, 0, 0.12, s * (half + 0.01), 0.025, TRIM, { r: 0.01 });
  for (const [a, b, lo, hi] of gaps) {
    const deep = THICK + 0.07;
    put(a - 0.07, a, lo ? lo - 0.05 : 0, hi + 0.07, 0, deep, TRIM, { r: 0.02 });
    put(b, b + 0.07, lo ? lo - 0.05 : 0, hi + 0.07, 0, deep, TRIM, { r: 0.02 });
    put(a - 0.08, b + 0.08, hi, hi + 0.08, 0, deep + 0.01, TRIM, { r: 0.02 });
    if (!lo) continue;
    put(a - 0.1, b + 0.1, lo - 0.07, lo, 0, deep + 0.09, TRIM, { r: 0.02 });
    put(a, b, lo, hi, 0, 0.015, '#d8f1ff', { mat: 'glass' });
    put((a + b) / 2 - 0.018, (a + b) / 2 + 0.018, lo, hi, 0, 0.05, TRIM, { r: 0.01 });
    put(a, b, (lo + hi) / 2 - 0.018, (lo + hi) / 2 + 0.018, 0, 0.05, TRIM, { r: 0.01 });
    // Gathered curtains on the room side.
    const s = w.sides[0] === 'out' ? 1 : -1;
    const col = { bedroom: SUN, living: '#fff1d8', kitchen: RED, bathroom: '#ffffff' }[w.sides[s > 0 ? 1 : 0]];
    const off = s * (half + 0.07);
    for (let j = 0; j < 3; j++) {
      const p = 0.03 + j * 0.075;
      for (const q of [a - 0.04 + p, b + 0.04 - p]) {
        const [x, z] = along ? [q, w.at + off] : [w.at + off, q];
        k.pill(0.042, hi - lo - 0.05, col, x, (lo + hi) / 2 + 0.02, z, { mat: 'cloth' });
      }
    }
    put(a - 0.14, b + 0.14, hi + 0.06, hi + 0.09, off, 0.03, DARK, { r: 0.012 });
  }
  return { k, w, group: null, drop: 0 };
}

function decorateWalls(walls) {
  const on = (at, run, inside) => walls.find(({ w }) => w.at === at && w.run === run && w.sides.includes(inside)).k;
  // Bedroom: a mirror over the dresser, bunting and a shelf.
  let k = on(-5, 'x', 'bedroom');
  k.box(0.75, 0.85, 0.04, WOOD, -4.85, 1.15, -4.89, { r: 0.02 });
  k.box(0.63, 0.73, 0.02, '#d5edf7', -4.85, 1.21, -4.865, { r: 0.008, mat: 'shiny' });
  for (let i = 0; i < 7; i++) {
    k.add(new THREE.ConeGeometry(0.1, 0.2, 3), [RED, SUN, GREEN, BLUE][i % 4], { at: [-3.7 + i * 0.3, 2.22 - Math.sin((i / 6) * PI) * 0.12, -4.89], rot: [PI, 0, 0], scale: [1, 1, 0.15] });
  }
  k.box(1.2, 0.05, 0.2, WOOD, -2.6, 1.35, -4.8);
  k.ball(0.12, BLUE, -2.95, 1.52, -4.8, { mat: 'shiny' });
  k.cyl(0.02, 0.09, 0.05, DARK, -2.95, 1.4, -4.8);
  k.box(0.1, 0.26, 0.15, RED, -2.6, 1.4, -4.8).box(0.08, 0.22, 0.15, SUN, -2.5, 1.4, -4.8).box(0.09, 0.24, 0.15, GREEN, -2.4, 1.4, -4.8);
  // Bathroom mirror and towel.
  k = on(-5, 'x', 'bathroom');
  k.cyl(0.36, 0.36, 0.03, TRIM, 1.8, 1.36, -4.9, { rot: [PI / 2, 0, 0], seg: 36 });
  k.cyl(0.31, 0.31, 0.04, '#d5edf7', 1.8, 1.36, -4.89, { rot: [PI / 2, 0, 0], seg: 36, mat: 'shiny' });
  k = on(2.5, 'z', 'bathroom');
  k.box(0.05, 0.04, 0.7, DARK, 2.38, 1.35, -2.4).box(0.06, 0.6, 0.45, SUN, 2.37, 0.8, -2.4, { r: 0.025, mat: 'cloth' });
  // Kitchen cupboards and hood.
  k = on(-5, 'x', 'kitchen');
  for (const x of [6.75, 7.45]) {
    k.box(0.66, 0.62, 0.32, '#4f9fc4', x, 1.62, -4.76).box(0.54, 0.5, 0.02, '#66b4d6', x, 1.68, -4.59);
    k.ball(0.022, SUN, x - 0.2, 1.75, -4.57, { seg: 10, mat: 'shiny' });
  }
  k.cyl(0.14, 0.42, 0.42, '#e8e4da', 5.7, 1.72, -4.7, { seg: 4, rot: [0, PI / 4, 0], mat: 'shiny' });
  k.box(0.22, 0.6, 0.22, '#e8e4da', 5.7, 2.05, -4.76);
  // Living room pictures and a clock.
  k = on(0, 'x', 'living');
  const frame = (x, y, w, h, a, b, c) => {
    k.box(w, h, 0.04, DARK, x, y, 0.1, { r: 0.015 }).box(w - 0.08, h - 0.08, 0.02, a, x, y + 0.04, 0.125, { r: 0.006 });
    k.ball(h * 0.17, b, x + w * 0.16, y + h * 0.63, 0.135, { scale: [1, 1, 0.1], seg: 16 });
    k.ball(h * 0.32, c, x - w * 0.12, y + h * 0.2, 0.135, { scale: [1.2, 0.6, 0.08], seg: 16 });
  };
  frame(-7, 1.35, 0.85, 0.65, '#bfe3f5', SUN, GREEN);
  frame(-5.7, 1.5, 0.5, 0.6, '#ffe3b0', RED, BLUE);
  k = on(0, 'x', 'bathroom');
  k.cyl(0.24, 0.24, 0.05, RED, -0.35, 1.75, 0.12, { rot: [PI / 2, 0, 0], seg: 32 });
  k.cyl(0.2, 0.2, 0.05, '#fffdf5', -0.35, 1.75, 0.135, { rot: [PI / 2, 0, 0], seg: 32 });
  k.box(0.02, 0.13, 0.01, '#33385f', -0.35, 1.775, 0.17).box(0.1, 0.02, 0.01, '#33385f', -0.31, 1.77, 0.17);
}

function makeFloors(root) {
  const planks = picture(512, 512, (c) => {
    for (let r = 0; r < 8; r++) {
      let x = -(r * 173) % 256;
      while (x < 512) {
        const l = 55 + ((r * 37 + x * 13) % 11 + 11) % 11;
        c.fillStyle = `hsl(${28 + (l % 4)} 52% ${l}%)`;
        c.fillRect(x, r * 64, 256, 64);
        c.strokeStyle = 'rgb(90 45 15 / 0.35)';
        c.lineWidth = 3;
        c.strokeRect(x, r * 64, 256, 64);
        c.strokeStyle = 'rgb(120 65 25 / 0.14)';
        c.lineWidth = 2;
        for (let i = 1; i < 5; i++) {
          c.beginPath();
          c.moveTo(x + 6, r * 64 + i * 13);
          c.bezierCurveTo(x + 80, r * 64 + i * 13 + 5, x + 160, r * 64 + i * 13 - 5, x + 250, r * 64 + i * 13);
          c.stroke();
        }
        x += 256;
      }
    }
  });
  const tiles = (a, b) =>
    picture(256, 256, (c) => {
      for (let i = 0; i < 4; i++) {
        c.fillStyle = (i + (i >> 1)) % 2 ? a : b;
        c.fillRect((i % 2) * 128, (i >> 1) * 128, 128, 128);
      }
      c.strokeStyle = 'rgb(255 255 255 / 0.7)';
      c.lineWidth = 5;
      c.strokeRect(0, 0, 128, 256);
      c.strokeRect(0, 0, 256, 128);
      c.strokeRect(0, 0, 256, 256);
    });
  const maps = { bedroom: [planks, 2.2], living: [planks, 2.2], bathroom: [tiles('#7fc7d9', '#eefaf8'), 0.9], kitchen: [tiles('#f3c56b', '#fff4dd'), 1.1] };
  for (const r of ROOMS) {
    const [map, size] = maps[r.id];
    const g = new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (r.x1 - r.x0)) / size, (uv.getY(i) * (r.z1 - r.z0)) / size);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: r.id === 'bathroom' || r.id === 'kitchen' ? 0.35 : 0.6 }));
    m.rotation.x = -PI / 2;
    m.position.set((r.x0 + r.x1) / 2, 0.006, (r.z0 + r.z1) / 2);
    m.receiveShadow = true;
    root.add(m);
  }
}

function legs(k, b, top, col, r = 0.035, inset = 0.08) {
  for (const x of [b.x0 + inset, b.x1 - inset]) for (const z of [b.z0 + inset, b.z1 - inset]) k.cyl(r, r * 0.8, top, col, x, 0, z, { seg: 12 });
}
function table(k, b, col, leg) {
  k.slab(b, b.top - 0.06, b.top, col, { r: 0.03 });
  legs(k, b, b.top - 0.05, leg);
}
function chair(k, b, col, back) {
  k.slab(b, b.top - 0.05, b.top, col, { r: 0.025 });
  legs(k, b, b.top - 0.04, WOOD, 0.022, 0.05);
  const [x, z] = mid(b);
  const [w, d] = [b.x1 - b.x0, b.z1 - b.z0];
  const at = { n: [x, b.z0 + 0.03, w, 0.045], s: [x, b.z1 - 0.03, w, 0.045], w: [b.x0 + 0.03, z, 0.045, d] }[back];
  k.box(at[2], 0.4, at[3], col, at[0], b.top + 0.04, at[1], { r: 0.02 });
}

function furniture(k) {
  // Bed
  let b = F.bed;
  let [x, z] = mid(b);
  k.slab(b, 0.1, 0.3, WOOD).slab({ ...b, z0: b.z0 + 0.08, z1: b.z1 - 0.06 }, 0.28, 0.47, '#ffffff', { r: 0.09, mat: 'cloth', inset: 0.04 });
  legs(k, b, 0.14, DARK, 0.05);
  k.box(1.25, 0.95, 0.08, WOOD, x, 0.1, b.z0 + 0.04).box(1.25, 0.5, 0.08, WOOD, x, 0.1, b.z1 - 0.04);
  k.box(0.72, 0.13, 0.4, '#fff8ea', x, 0.44, b.z0 + 0.36, { r: 0.06, mat: 'cloth' });
  k.box(1.2, 0.1, 1.2, BLUE, x, 0.43, b.z1 - 0.72, { r: 0.05, mat: 'cloth' }).box(1.21, 0.08, 0.22, '#ffffff', x, 0.465, b.z1 - 1.25, { r: 0.035, mat: 'cloth' });
  for (let i = 0; i < 9; i++) k.ball(0.075, SUN, x - 0.4 + (i % 3) * 0.4, 0.527, b.z1 - 1.0 + Math.floor(i / 3) * 0.33, { scale: [1, 0.12, 1], seg: 12, mat: 'cloth' });
  // Nightstand and lamp
  b = F.nightstand;
  [x, z] = mid(b);
  k.slab(b, 0.05, b.top, PALE).box(0.33, 0.16, 0.02, SUN, x, 0.26, b.z1).ball(0.02, RED, x, 0.34, b.z1 + 0.02, { seg: 10 });
  k.cyl(0.03, 0.07, 0.2, RED, x, 0.5, z);
  // Dresser
  b = F.dresser;
  k.slab(b, 0.06, b.top, PALE);
  for (let i = 0; i < 6; i++) {
    const [dx, dy] = [b.x0 + 0.34 + (i % 2) * 0.62, 0.12 + Math.floor(i / 2) * 0.26];
    k.box(0.56, 0.22, 0.02, [RED, SUN, GREEN, BLUE, SUN, RED][i], dx, dy, b.z1 + 0.005).ball(0.022, TRIM, dx, dy + 0.11, b.z1 + 0.03, { seg: 10 });
  }
  // Toy box
  b = F.toybox;
  k.slab(b, 0, 0.42, RED).slab(b, 0.42, 0.5, SUN);
  for (let i = 0; i < 3; i++) k.ball(0.07, [SUN, '#ffffff', BLUE][i], b.x0 + 0.22 + i * 0.25, 0.22, b.z1, { scale: [1, 1, 0.2], seg: 14 });
  // Rug and building corner
  k.cyl(1, 1, 0.012, SUN, -6.4, 0.004, -1.2, { seg: 48, mat: 'cloth' }).cyl(0.78, 0.78, 0.012, '#fff1d8', -6.4, 0.008, -1.2, { seg: 48, mat: 'cloth' }).cyl(0.52, 0.52, 0.012, RED, -6.4, 0.012, -1.2, { seg: 48, mat: 'cloth' });
  [[-7.0, -0.75, BLUE, 0.3], [-6.9, -1.6, GREEN, 0.9], [-6.2, -0.55, RED, 0.2]].forEach(([bx, bz, col, a]) => k.box(0.15, 0.15, 0.15, col, bx, 0.02, bz, { r: 0.02, rot: [0, a, 0] }));
  chair(k, F.chairA, SUN, 'w');
  chair(k, F.chairB, GREEN, 'n');

  // Bathroom
  b = F.tub;
  [x, z] = mid(b);
  k.slab(b, 0.05, 0.2, '#ffffff', { r: 0.07, mat: 'shiny' });
  const rim = 0.09;
  k.box(rim, 0.45, b.z1 - b.z0, '#ffffff', b.x0 + rim / 2, 0.1, z, { mat: 'shiny' }).box(rim, 0.45, b.z1 - b.z0, '#ffffff', b.x1 - rim / 2, 0.1, z, { mat: 'shiny' });
  k.box(b.x1 - b.x0, 0.45, rim, '#ffffff', x, 0.1, b.z0 + rim / 2, { mat: 'shiny' }).box(b.x1 - b.x0, 0.45, rim, '#ffffff', x, 0.1, b.z1 - rim / 2, { mat: 'shiny' });
  k.pill(0.025, 0.2, '#c9ced6', x, 0.68, b.z0 + 0.06, { mat: 'shiny' }).pill(0.022, 0.12, '#c9ced6', x, 0.78, b.z0 + 0.13, { rot: [PI / 2, 0, 0], mat: 'shiny' });
  b = F.toilet;
  [x, z] = mid(b);
  k.cyl(0.19, 0.13, 0.36, '#ffffff', x, 0, z + 0.06, { mat: 'shiny' }).cyl(0.21, 0.21, 0.05, SUN, x, 0.36, z + 0.06).box(0.4, 0.36, 0.17, '#ffffff', x, 0.4, b.z0 + 0.09, { mat: 'shiny' });
  b = F.basin;
  [x, z] = mid(b);
  k.slab(b, 0.05, 0.74, '#4f9fc4').slab(b, 0.74, 0.8, '#ffffff', { mat: 'shiny' });
  k.cyl(0.18, 0.15, 0.03, '#bfe3f0', x, 0.785, z + 0.02, { mat: 'shiny' }).pill(0.018, 0.14, '#c9ced6', x, 0.88, b.z0 + 0.07, { mat: 'shiny' }).pill(0.016, 0.07, '#c9ced6', x, 0.95, b.z0 + 0.11, { rot: [PI / 2, 0, 0], mat: 'shiny' });
  k.cyl(0.035, 0.035, 0.09, SUN, x + 0.28, 0.8, z).pill(0.008, 0.12, RED, x + 0.28, 0.9, z, { rot: [0, 0, 0.2] }).pill(0.008, 0.12, GREEN, x + 0.29, 0.9, z + 0.01, { rot: [0.2, 0, -0.2] });
  k.slab(F.step, 0, F.step.top, GREEN, { r: 0.03 });
  k.box(0.9, 0.02, 0.6, '#ffffff', 0.1, 0.005, -3.7, { mat: 'cloth', r: 0.009 }).box(0.7, 0.02, 0.4, BLUE, 0.1, 0.01, -3.7, { mat: 'cloth', r: 0.009 });
  b = F.basket;
  [x, z] = mid(b);
  k.cyl(0.24, 0.19, 0.5, PALE, x, 0, z).ring(0.235, 0.025, WOOD, x, 0.5, z, { rot: [PI / 2, 0, 0] }).ball(0.2, RED, x, 0.5, z, { scale: [1, 0.4, 1], mat: 'cloth' });

  // Kitchen
  b = F.fridge;
  [x, z] = mid(b);
  k.slab(b, 0.03, b.top, '#e4574a', { r: 0.09, mat: 'shiny' }).box(0.8, 0.018, 0.02, '#a93227', x, 1.22, b.z1 - 0.002);
  k.pill(0.018, 0.22, '#f4f1ea', b.x1 - 0.1, 1.0, b.z1 + 0.03, { mat: 'shiny' }).pill(0.018, 0.14, '#f4f1ea', b.x1 - 0.1, 1.42, b.z1 + 0.03, { mat: 'shiny' });
  b = F.counter;
  k.slab(b, 0.08, 0.82, '#4f9fc4').slab({ ...b, z1: b.z1 + 0.03 }, 0.82, 0.88, '#fff4dd', { r: 0.025 });
  for (let i = 0; i < 6; i++) {
    if (i === 3) continue;
    k.box(0.62, 0.6, 0.02, '#66b4d6', b.x0 + 0.38 + i * 0.73, 0.15, b.z1 + 0.003).ball(0.022, SUN, b.x0 + 0.6 + i * 0.73, 0.62, b.z1 + 0.025, { seg: 10, mat: 'shiny' });
  }
  k.box(0.66, 0.76, 0.03, '#f4f1ea', 5.71, 0.06, b.z1 + 0.01, { mat: 'shiny' }).box(0.48, 0.32, 0.02, '#33385f', 5.71, 0.2, b.z1 + 0.03, { mat: 'shiny' });
  for (let i = 0; i < 4; i++) k.cyl(0.1, 0.1, 0.015, '#33385f', 5.55 + (i % 2) * 0.3, 0.88, -4.72 + Math.floor(i / 2) * 0.25);
  k.cyl(0.13, 0.12, 0.16, RED, 5.55, 0.895, -4.47, { mat: 'shiny' }).cyl(0.14, 0.14, 0.015, '#c23222', 5.55, 1.055, -4.47, { mat: 'shiny' }).ball(0.02, SUN, 5.55, 1.08, -4.47, { seg: 10 });
  k.box(0.6, 0.02, 0.36, '#c9ced6', 4.5, 0.868, -4.6, { mat: 'shiny' }).pill(0.02, 0.22, '#c9ced6', 4.5, 1.02, -4.8, { mat: 'shiny' }).pill(0.018, 0.12, '#c9ced6', 4.5, 1.12, -4.73, { rot: [PI / 2, 0, 0], mat: 'shiny' });
  k.cyl(0.12, 0.13, 0.2, '#fff4dd', 7.15, 0.88, -4.6, { mat: 'shiny' }).cyl(0.1, 0.13, 0.05, BLUE, 7.15, 1.08, -4.6, { mat: 'shiny' }).ball(0.03, BLUE, 7.15, 1.15, -4.6, { seg: 10, mat: 'shiny' });
  k.ball(0.055, '#8a5230', 7.15, 0.98, -4.48, { scale: [1, 1, 0.3], seg: 12 });
  k.cyl(0.12, 0.15, 0.09, PALE, 6.35, 0.88, -4.6);
  k.ball(0.06, RED, 6.3, 0.99, -4.58, { seg: 12 }).ball(0.06, GREEN, 6.41, 0.99, -4.62, { seg: 12 }).ball(0.06, SUN, 6.36, 1.02, -4.54, { seg: 12 });
  for (const s of [F.stoolK, F.stoolC]) {
    k.slab(s, s.top - 0.05, s.top, SUN, { r: 0.025 });
    legs(k, s, s.top - 0.04, WOOD, 0.025, 0.06);
  }
  table(k, F.table, PALE, WOOD);
  k.box(0.7, 0.012, 1.12, '#ffffff', 5.3, 0.657, -1.2, { r: 0.005, mat: 'cloth' });
  chair(k, F.chairN, RED, 'n');
  chair(k, F.chairS, SUN, 's');
  chair(k, F.chairW, GREEN, 'w');
  k.cyl(0.012, 0.012, 0.75, '#33385f', 5.3, 1.95, -1.2, { seg: 8 });
  // Toy piano. The keys face the bench, to the north.
  b = F.piano;
  [x, z] = mid(b);
  k.slab({ ...b, z0: 5.05 }, 0.05, 0.95, RED).slab({ ...b, z1: 5.15 }, 0.52, 0.62, RED);
  for (let i = 0; i < 14; i++) k.box(0.085, 0.03, 0.19, '#fffdf5', b.x0 + 0.11 + i * 0.091, 0.62, 4.96, { r: 0.008, mat: 'shiny' });
  for (let i = 0; i < 13; i++) if (![2, 6, 9].includes(i)) k.box(0.045, 0.035, 0.1, '#231b28', b.x0 + 0.155 + i * 0.091, 0.64, 5.0, { r: 0.008, mat: 'shiny' });
  for (const lx of [b.x0 + 0.08, b.x1 - 0.08]) k.cyl(0.04, 0.03, 0.55, SUN, lx, 0, 4.92);
  k.slab(F.bench, 0.3, 0.36, SUN, { r: 0.025 });
  legs(k, F.bench, 0.31, WOOD, 0.028, 0.06);
  // Bookshelf, opening to the west
  b = F.shelf;
  [x, z] = mid(b);
  k.box(0.04, b.top, b.z1 - b.z0, DARK, b.x1 - 0.02, 0, z);
  for (const y of [0, 0.43, 0.86, b.top - 0.05]) k.box(b.x1 - b.x0, 0.05, b.z1 - b.z0, WOOD, x, y, z, { r: 0.015 });
  for (const sz of [b.z0 + 0.025, b.z1 - 0.025]) k.box(b.x1 - b.x0, b.top, 0.05, WOOD, x, 0, sz, { r: 0.015 });
  const spines = [RED, BLUE, SUN, GREEN, '#7b55c7', '#ee7fae', '#f4f1ea'];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 13; i++) {
      if ((i * 7 + row * 5) % 11 === 0) continue;
      k.box(0.24, 0.23 + ((i * 5 + row * 3) % 4) * 0.028, 0.075, spines[(i * 3 + row * 2) % 7], x - 0.04, row * 0.43 + 0.05, b.z0 + 0.13 + i * 0.12, { r: 0.012 });
    }
  }
  b = F.beanbag;
  [x, z] = mid(b);
  k.ball(0.46, '#7b55c7', x, 0.2, z, { scale: [1, 0.48, 1], mat: 'cloth', seg: 28 }).ball(0.3, '#7b55c7', x + 0.24, 0.38, z, { scale: [0.7, 0.9, 1.1], mat: 'cloth' });
  k.cyl(0.9, 0.9, 0.012, GREEN, 6.4, 0.005, 3.5, { seg: 40, mat: 'cloth' });

  // Living room
  k.box(3.4, 0.014, 2.5, '#fff1d8', -1.7, 0.004, 2.2, { r: 0.006, mat: 'cloth' }).box(3.0, 0.014, 2.1, '#3f8f9b', -1.7, 0.008, 2.2, { r: 0.006, mat: 'cloth' }).box(2.6, 0.014, 1.7, '#fff1d8', -1.7, 0.012, 2.2, { r: 0.006, mat: 'cloth' });
  b = F.tv;
  k.slab(b, 0.06, b.top, WOOD).box(0.5, 0.26, 0.02, PALE, -2.1, 0.12, b.z1).box(0.5, 0.26, 0.02, PALE, -1.1, 0.12, b.z1);
  k.box(1.08, 0.68, 0.14, '#33385f', -1.6, 0.52, 0.24, { r: 0.05, mat: 'shiny' }).box(0.3, 0.08, 0.16, '#33385f', -1.6, 0.45, 0.24);
  for (const s of [-1, 1]) k.pill(0.008, 0.3, '#c9ced6', -1.6 + s * 0.13, 1.33, 0.24, { rot: [0, 0, -s * 0.5], mat: 'shiny' });
  b = F.sofa;
  k.box(2.2, 0.3, 0.78, '#3f8f9b', -1.7, 0.08, 3.41, { r: 0.08, mat: 'cloth' }).box(2.2, 0.62, 0.26, '#3f8f9b', -1.7, 0.22, 3.68, { r: 0.1, mat: 'cloth' });
  for (const sx of [-2.68, -0.72]) k.box(0.22, 0.44, 0.76, '#3f8f9b', sx, 0.14, 3.4, { r: 0.09, mat: 'cloth' });
  for (const sx of [-2.14, -1.26]) k.box(0.84, 0.15, 0.56, '#58acb8', sx, 0.3, 3.3, { r: 0.065, mat: 'cloth' });
  k.box(0.38, 0.36, 0.13, SUN, -2.33, 0.46, 3.5, { r: 0.06, rot: [-0.25, 0.2, 0.1], mat: 'cloth' }).box(0.34, 0.32, 0.13, RED, -1.02, 0.46, 3.5, { r: 0.06, rot: [-0.25, -0.2, -0.12], mat: 'cloth' });
  table(k, F.coffee, WOOD, DARK);
  k.box(0.22, 0.03, 0.3, BLUE, -1.95, 0.36, 1.75, { r: 0.01, rot: [0, 0.3, 0] });
  table(k, F.craft, SUN, RED);
  k.box(0.36, 0.008, 0.28, '#ffffff', -6.32, 0.46, 1.66, { r: 0.003, rot: [0, 0.08, 0] });
  k.cyl(0.05, 0.045, 0.1, BLUE, -5.95, 0.46, 1.45);
  [RED, GREEN, SUN, '#7b55c7'].forEach((col, i) => k.pill(0.011, 0.11, col, -5.97 + (i % 2) * 0.04, 0.58, 1.43 + (i >> 1) * 0.04, { rot: [0.15 - i * 0.1, 0, 0.12 - i * 0.08] }));
  [BLUE, RED].forEach((col, i) => k.pill(0.011, 0.1, col, -6.65 + i * 0.12, 0.472, 1.5 + i * 0.1, { rot: [PI / 2, 0, 0.7 + i] }));
  [x, z] = mid(F.craftStool);
  k.cyl(0.18, 0.18, 0.05, RED, x, 0.21, z).cyl(0.04, 0.14, 0.21, WOOD, x, 0, z);
  b = F.armchair;
  [x, z] = mid(b);
  k.box(0.9, 0.3, 0.85, RED, x, 0.08, z, { r: 0.09, mat: 'cloth' }).box(0.7, 0.14, 0.6, '#ee6a58', x + 0.08, 0.3, z, { r: 0.06, mat: 'cloth' });
  k.box(0.22, 0.75, 0.85, RED, b.x0 + 0.05, 0.12, z, { r: 0.1, mat: 'cloth' });
  for (const s of [-1, 1]) k.box(0.8, 0.45, 0.16, RED, x, 0.14, z + s * 0.4, { r: 0.075, mat: 'cloth' });
  [['cushion1', SUN], ['cushion2', '#7b55c7'], ['cushion3', GREEN]].forEach(([id, col]) => {
    const [cx, cz] = mid(F[id]);
    k.slab(F[id], 0.005, 0.12, col, { r: 0.05, mat: 'cloth' }).ball(0.04, TRIM, cx, 0.12, cz, { scale: [1, 0.35, 1], seg: 12 });
  });
  // The toy volcano that starts "the floor is lava"
  [x, z] = mid(F.volcano);
  k.cyl(0.08, 0.26, 0.3, DARK, x, 0, z, { seg: 14 }).cyl(0.075, 0.075, 0.03, '#ff6a1f', x, 0.285, z, { mat: 'glow' });
  for (let i = 0; i < 4; i++) k.pill(0.025, 0.1, '#ff8a2a', x + Math.sin(i * 1.6) * 0.12, 0.22, z + Math.cos(i * 1.6) * 0.12, { rot: [Math.cos(i * 1.6) * 0.65, 0, -Math.sin(i * 1.6) * 0.65], mat: 'glow' });
  k.cyl(0.02, 0.02, 1.5, DARK, -7.6, 0.03, 0.5, { seg: 10 }).cyl(0.14, 0.16, 0.04, DARK, -7.6, 0, 0.5);
  [x, z] = mid(F.plant);
  k.cyl(0.17, 0.12, 0.3, RED, x, 0, z);
  for (let i = 0; i < 9; i++) k.ball(0.17, i % 2 ? '#2f8a4c' : '#49a95a', x + Math.sin(i * 2.4) * 0.15, 0.48 + (i % 4) * 0.13, z + Math.cos(i * 2.4) * 0.15, { scale: [0.45, 1.15, 0.2], rot: [Math.cos(i * 2.4) * 0.6, i * 2.4, 0], seg: 12 });
}

function makeRoof() {
  const k = new Kit();
  const [w, half, z] = [HOUSE.x1 - HOUSE.x0 + 1.5, (HOUSE.z1 - HOUSE.z0) / 2 + 0.75, (HOUSE.z0 + HOUSE.z1) / 2];
  const rise = 2.5;
  const [len, tilt] = [Math.hypot(half, rise), Math.atan2(rise, half)];
  for (const s of [-1, 1]) {
    // Rows of tiles from the eaves to the ridge.
    for (let i = 0; i < 9; i++) {
      const p = (i + 0.5) / 9;
      k.box(w, 0.13, len / 9 + 0.12, i % 2 ? '#dd5b3d' : '#e46a47', 0, 2.62 + rise * p, z + s * half * (1 - p), { r: 0.05, rot: [s * tilt + s * 0.05, 0, 0] });
    }
    // Gable ends
    const tri = new THREE.Shape([new THREE.Vector2(-half + 0.7, 0), new THREE.Vector2(half - 0.7, 0), new THREE.Vector2(0, rise * 0.88)]);
    k.add(new THREE.ExtrudeGeometry(tri, { depth: 0.14, bevelEnabled: false }), '#fff1d8', { at: [s * 8 - 0.07, 2.7, z], rot: [0, PI / 2, 0] });
    k.cyl(0.42, 0.42, 0.24, BLUE, s * 8, 3.55, z, { rot: [0, 0, PI / 2], seg: 32 });
  }
  k.box(w + 0.1, 0.16, 0.3, '#c94a2f', 0, 2.62 + rise, z, { r: 0.07 });
  k.box(0.7, 1.5, 0.7, '#f3dcb8', 4.9, 3.7, -2.2).box(0.86, 0.16, 0.86, '#c94a2f', 4.9, 5.15, -2.2);
  const roof = k.build();
  const mat = roof.children[0].material.clone(); // its own copy, to fade
  mat.onBeforeCompile = roof.children[0].material.onBeforeCompile;
  roof.children[0].material = mat;
  return { roof, mat };
}

const LAVA = {
  uniforms: { t: { value: 0 }, heat: { value: 0 } },
  vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    varying vec2 p; uniform float t; uniform float heat;
    float wave(vec2 q) { return sin(q.x * 2.1 + t) + sin(q.y * 2.7 - t * 0.8) + sin((q.x + q.y) * 1.7 + t * 1.3) + sin(length(q) * 3.1 - t); }
    void main() {
      float v = wave(p + 0.35 * vec2(sin(p.y * 3.0 + t), cos(p.x * 3.0 - t))) * 0.25;
      float crust = smoothstep(0.05, 0.4, abs(v));
      vec3 c = mix(vec3(1.0, 0.72, 0.12), vec3(0.93, 0.2, 0.05), crust);
      gl_FragColor = vec4(c, heat);
      #include <colorspace_fragment>
    }`,
};

export function makeHouse(scene) {
  const root = new THREE.Group();
  scene.add(root);
  makeFloors(root);
  const walls = WALLS.map(makeWall);
  decorateWalls(walls);
  for (const w of walls) {
    w.group = w.k.build();
    root.add(w.group);
  }
  const k = new Kit();
  furniture(k);
  root.add(k.build());
  // Front and side doors, folded back flat against the outside.
  k.box(1.2, 1.98, 0.06, RED, -0.27, 0.02, 5.64).box(0.4, 0.6, 0.02, '#ee6a58', -0.55, 1.1, 5.68).box(0.4, 0.6, 0.02, '#ee6a58', 0.02, 1.1, 5.68).ball(0.04, SUN, -0.75, 0.95, 5.71, { seg: 12, mat: 'shiny' });
  k.box(0.06, 1.98, 1.12, SUN, 8.14, 0.02, 0.36).ball(0.04, RED, 8.2, 0.95, -0.1, { seg: 12, mat: 'shiny' });
  const doors = k.build();
  walls.find(({ w }) => w.at === 5.5 && w.doors).group.add(doors);
  const { roof, mat: roofMat } = makeRoof();
  root.add(roof);

  // Lamp shades, lit at night.
  const shade = new THREE.MeshStandardMaterial({ color: '#ffe9bd', emissive: '#ffb14a', emissiveIntensity: 0, roughness: 0.9 });
  const lampAt = [[-6.28, 0.78, -4.63, 0.09, 0.15, 0.2], [-7.6, 1.6, 0.5, 0.13, 0.24, 0.3], [5.3, 1.85, -1.2, 0.08, 0.3, 0.2], [0.5, 2.3, -4.84, 0.08, 0.1, 0.16], [1.95, 2.25, 5.68, 0.07, 0.11, 0.2]];
  for (const [x, y, z, a, b, h] of lampAt) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 24, 1, true), shade);
    shade.side = THREE.DoubleSide;
    m.position.set(x, y, z);
    root.add(m);
  }

  // TV screen, drawn only while someone is watching.
  const tv = picture(160, 96, () => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.55), new THREE.MeshBasicMaterial({ map: tv }));
  screen.position.set(-1.6, 0.87, 0.315);
  root.add(screen);
  let tvTime = 0;
  let tvOn = null;
  function cartoon(t) {
    const c = tv.ctx;
    const s = Math.floor(t / 4) % 3;
    c.fillStyle = ['#7ed0f2', '#ffd66b', '#c7a7ee'][s];
    c.fillRect(0, 0, 160, 96);
    c.fillStyle = '#5bb563';
    c.fillRect(0, 70, 160, 26);
    const x = ((t * 45) % 220) - 30;
    const y = 58 - Math.abs(Math.sin(t * 5)) * 22;
    c.fillStyle = ['#e4432f', '#2f7fd6', '#ffb81f'][s];
    c.beginPath();
    c.arc(x, y, 15, 0, 7);
    c.fill();
    c.fillStyle = '#fff';
    c.fillRect(x + 1, y - 7, 5, 6);
    c.fillRect(x + 8, y - 7, 5, 6);
    tv.needsUpdate = true;
  }

  // The child's own drawings, on the fridge.
  const art = [0, 1, 2].map((i) => {
    const map = picture(256, 192, (c, w, h) => c.fillRect(0, 0, w, h));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.27), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    m.position.set(2.92 + (i % 2) * 0.06, [1.46, 0.98, 0.62][i], -4.188);
    m.rotation.z = [0.05, -0.07, 0.04][i];
    m.visible = false;
    root.add(m);
    return m;
  });
  let shown = null;

  // Things that come and go
  const put = (make) => {
    const kit = new Kit();
    make(kit);
    const g = kit.build();
    g.visible = false;
    root.add(g);
    return g;
  };
  const water = put((q) => {
    q.box(0.68, 0.02, 1.66, '#8fd6ee', -0.975, 0.42, -3.825, { mat: 'shiny' });
    for (let i = 0; i < 34; i++) q.ball(0.06 + (i % 4) * 0.02, '#ffffff', -0.975 + Math.sin(i * 2.4) * 0.27, 0.45, -3.75 + Math.cos(i * 1.7) * 0.68, { seg: 10 });
  });
  const meal = put((q) => {
    q.cyl(0.17, 0.13, 0.025, '#ffffff', 5.3, 0.67, -0.86, { mat: 'shiny' }).ball(0.075, '#fffdf5', 5.25, 0.71, -0.88, { scale: [1, 0.7, 1] }).ball(0.05, '#a85a2b', 5.37, 0.71, -0.84, { scale: [1.2, 0.6, 1] }).ball(0.03, GREEN, 5.32, 0.71, -0.79);
    q.cyl(0.04, 0.035, 0.12, BLUE, 5.55, 0.67, -0.95, { mat: 'shiny' }).cyl(0.17, 0.15, 0.1, RED, 5.3, 0.67, -1.3, { mat: 'shiny' }).ball(0.15, '#fffdf5', 5.3, 0.76, -1.3, { scale: [1, 0.35, 1] });
  });
  const fort = put((q) => {
    // Two blankets leaning together, open at the front.
    for (const s of [-1, 1]) q.box(1.25, 0.05, 1.5, s > 0 ? RED : SUN, -2.38 + s * 0.42, 0.55, -1.75, { r: 0.02, rot: [0, 0, -s * 0.95], mat: 'cloth' });
    for (let i = 0; i < 7; i++) q.ball(0.075, TRIM, -2.38 + ((i % 2) - 0.5) * 0.75, 0.62, -2.35 + i * 0.2, { scale: [1, 0.35, 1], seg: 10, mat: 'cloth' });
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) q.ball(0.028, ['#ffe27a', '#ff9d7a', '#9fe0ff'][i % 3], -2.38 + s * (0.06 + i * 0.125), 1.06 - i * 0.175, -0.98, { seg: 10, mat: 'glow' });
    q.box(0.9, 0.06, 1.1, BLUE, -2.38, 0.005, -1.65, { mat: 'cloth' });
  });
  const flat = put((q) => q.box(0.55, 0.14, 0.4, RED, -2.38, 0.34, -2.32, { r: 0.05, mat: 'cloth' }));
  const tower = [RED, SUN, BLUE, GREEN, '#7b55c7'].map((col, i) => put((q) => q.box(0.2 - i * 0.015, 0.17, 0.2 - i * 0.015, col, -6.4, 0.03 + i * 0.17, -1.2, { rot: [0, i * 0.4, 0], r: 0.02 })));

  const lava = new THREE.Mesh(new THREE.PlaneGeometry(10.34, 5.34), new THREE.ShaderMaterial({ ...LAVA, transparent: true }));
  lava.rotation.x = -PI / 2;
  lava.position.set(-2.75, 0.035, 2.75);
  lava.renderOrder = 1;
  root.add(lava);
  const kitSpark = new Kit().add(new THREE.OctahedronGeometry(0.13), '#fff27a', { mat: 'glow', scale: [0.75, 1.3, 0.75] });
  const spark = kitSpark.build({ cast: false });
  root.add(spark);

  let open = 1;
  /** seen: { x, z } the camera; at: what it looks at; peek: whether to look inside. */
  function update(g, dt, t, cam, at, peek, night) {
    // Any wall between the camera and the child sinks out of the way.
    const k = 1 - Math.exp(-dt * 9);
    for (const o of walls) {
      const v = o.w.run === 'x' ? 'z' : 'x';
      const between = peek && (cam[v] - o.w.at) * (at[v] - o.w.at) < 0;
      o.drop += ((between ? 1 : 0) - o.drop) * k;
      o.group.position.y = -o.drop * (WALL_H - 0.14);
    }
    open += ((peek ? 1 : 0) - open) * k;
    roof.visible = open < 0.97;
    roof.position.y = open * 2.2;
    roofMat.transparent = open > 0.02;
    roofMat.opacity = 1 - open;
    roof.children[0].castShadow = open < 0.5;

    shade.emissiveIntensity = night * 1.8;
    const watching = g.kid.act?.id === 'tv';
    if (watching) {
      tvTime += dt;
      cartoon(tvTime);
    } else if (tvOn !== false) {
      tv.ctx.fillStyle = '#20243f';
      tv.ctx.fillRect(0, 0, 160, 96);
      tv.needsUpdate = true;
    }
    tvOn = watching;
    if (shown !== g.drawings) {
      shown = g.drawings;
      art.forEach((m, i) => {
        const d = shown[shown.length - 1 - i];
        m.visible = !!d;
        if (!d) return;
        const c = m.material.map.ctx;
        c.save();
        c.scale(256 / 800, 192 / 600);
        drawDiary(c, d);
        c.restore();
        m.material.map.needsUpdate = true;
      });
    }
    water.visible = g.kid.act?.id === 'tub';
    water.position.y = Math.sin(t * 2.5) * 0.008;
    meal.visible = !!g.meal;
    fort.visible = g.fort;
    flat.visible = !g.fort;
    tower.forEach((m, i) => (m.visible = i < g.tower));
    const heat = g.lava ? Math.min(0.92, (4 - g.lava.grace) * 0.24) : 0;
    const h = lava.material.uniforms;
    h.t.value = t;
    h.heat.value += (heat - h.heat.value) * k;
    lava.visible = h.heat.value > 0.01;
    spark.visible = !!g.lava;
    if (g.lava) {
      const [x, y, z] = LAVA_SPOTS[g.lava.spark];
      spark.position.set(x, y + 0.5 + Math.sin(t * 4) * 0.06, z);
      spark.rotation.y = t * 3;
    }
  }
  return { update, lamps: lampAt };
}
