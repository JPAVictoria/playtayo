import * as THREE from 'three';
import { BUGS, FISH, PAINTS, isFiesta } from '../constants.js';
import { CLUB, HOMES, HOOP, MERRY, POND, POT, RACE, RACE_START, RAMPS, ROPE, SEESAW, TREES } from '../layout.js';
import { NEIGHBORS } from '../neighbors.js';
import { carabaoAt, seesaw, spin } from '../things.js';
import { favorsFrom, shotAt } from '../town.js';
import { makePerson, poseFor, stridePose } from './people.js';
import { Kit, disposeShapes, picture } from './shapes.js';

const PI = Math.PI;
const RED = '#e4432f';
const SUN = '#ffb81f';
const GREEN = '#3c9d4e';
const BLUE = '#2f7fd6';
const PINK = '#ee7fae';
const PURPLE = '#7b55c7';
const BARK = '#8a5a3a';
const WHITE = '#fff8ea';
const DARK = '#2b2a33';
const LAMPS = [-43, -28.5, -14, -1.2, 13, 27.8, 41.5, 55];

let seed = 23;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function home(k, { wall, roof }, i) {
  const h = 2.9;
  k.box(7, h, 5, wall, 0, 0, 0, { r: 0.02 });
  k.box(7.1, 0.35, 5.1, '#d9d2c3', 0, 0, 0, { r: 0.02 });
  for (const q of [-1, 1]) k.box(7.8, 0.2, 3.7, roof, 0, h + 0.6, q * 1.5, { rot: [q * 0.5, 0, 0], r: 0.02 });
  for (const q of [-1, 1]) k.add(new THREE.CylinderGeometry(2.87, 2.87, 0.3, 3, 1, false, PI / 2), wall, { at: [q * 3.3, h + 0.42, 0], rot: [0, 0, PI / 2], scale: [0.31, 1, 1] });
  k.box(1, 2, 0.12, [RED, BLUE, GREEN][i % 3], 0, 0, 2.5, { r: 0.02 }).ball(0.05, SUN, 0.34, 1, 2.6, { seg: 10, mat: 'shiny' });
  k.box(1.7, 0.1, 0.9, roof, 0, 2.25, 2.8, { rot: [0.2, 0, 0], r: 0.02 }).box(1.5, 0.1, 0.8, '#d9d2c3', 0, 0, 2.9, { r: 0.02 });
  for (const q of [-1, 1]) {
    k.box(1.35, 1.25, 0.1, WHITE, q * 2.17, 1, 2.5, { r: 0.02 }).box(1.12, 1.02, 0.12, '#9fd3ea', q * 2.17, 1.11, 2.51, { mat: 'shiny', r: 0.02 });
    k.box(1.4, 0.2, 0.26, BARK, q * 2.17, 0.78, 2.62, { r: 0.02 });
    for (let j = 0; j < 5; j++) k.ball(0.11, [SUN, PINK, RED][(i + j) % 3], q * 2.17 - 0.52 + j * 0.26, 1.03, 2.64, { seg: 8 });
  }
}

function jeepney(k) {
  k.box(4.3, 0.75, 1.75, RED, 0, 0.5, 0, { r: 0.12, mat: 'shiny' }).box(3.1, 0.16, 1.8, SUN, -0.55, 1.95, 0, { r: 0.07 }).box(3.1, 0.12, 1.79, SUN, -0.55, 0.85, 0, { r: 0.03 });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(0.08, 0.85, 0.08, WHITE, -2 + i * 0.72, 1.15, s * 0.8);
  k.box(0.1, 0.65, 1.5, '#bfe3f5', 0.95, 1.25, 0, { rot: [0, 0, 0.2], mat: 'glass' }).box(1.15, 0.12, 1.5, BLUE, 1.6, 1.2, 0, { mat: 'shiny' }).box(0.1, 0.4, 1.1, '#c9ced6', 2.15, 0.62, 0, { mat: 'shiny' });
  for (const x of [-1.35, 1.45]) for (const s of [-1, 1]) k.cyl(0.38, 0.38, 0.25, DARK, x, 0.26, s * 0.82, { rot: [PI / 2, 0, 0], seg: 22 }).cyl(0.17, 0.17, 0.27, '#d9dde2', x, 0.25, s * 0.83, { rot: [PI / 2, 0, 0], mat: 'shiny' });
  for (const s of [-1, 1]) k.ball(0.12, '#fff3b8', 2.18, 0.82, s * 0.66, { mat: 'glow', seg: 12 });
  k.box(1.9, 0.22, 0.03, WHITE, -0.6, 1.92, 0.91, { r: 0.01 });
}

export function makeTown(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const k = new Kit();
  const put = (make, parent = root) => {
    make(k);
    const g = k.build();
    parent.add(g);
    return g;
  };

  // ---- Houses and trees: each its own piece, so it can get out of the camera's way ----
  const homes = HOMES.map((h, i) => {
    k.box(7.6, 0.05, 5.6, '#d6bd90', h.x, -0.02, h.z, { r: 0.02 });
    root.add(k.build({ cast: false }));
    const g = put((q) => home(q, h, i));
    g.position.set(h.x, 0, h.z);
    g.rotation.y = h.yaw;
    return { ...h, g, drop: 0 };
  });
  const trees = TREES.map(([x, z, s]) => {
    const g = put((q) => {
      q.cyl(0.13 * s, 0.2 * s, 1.6 * s, BARK, 0, 0, 0, { seg: 10 });
      for (let i = 0; i < 8; i++) q.ball((0.62 + rnd() * 0.3) * s, ['#4aa556', '#63b75c', '#3f9a4d'][i % 3], Math.sin(i * 2.4) * 0.62 * s, (1.95 + (i % 4) * 0.36) * s, Math.cos(i * 2.4) * 0.62 * s, { seg: 14 });
    });
    g.position.set(x, 0, z);
    const m = g.children[0].material.clone();
    m.onBeforeCompile = g.children[0].material.onBeforeCompile;
    m.transparent = true;
    g.children[0].material = m;
    return { x, z, s, m, fade: 1 };
  });
  // Far trees never hide anyone.
  put((q) => {
    const far = (x, z, s) => {
      q.cyl(0.13 * s, 0.2 * s, 1.5 * s, BARK, x, 0, z, { seg: 8 });
      for (let i = 0; i < 5; i++) q.ball((0.7 + rnd() * 0.3) * s, i % 2 ? '#4aa556' : '#5cb15a', x + Math.sin(i * 1.3) * 0.5 * s, (1.9 + (i % 3) * 0.45) * s, z + Math.cos(i * 1.3) * 0.5 * s, { seg: 10 });
    };
    for (let i = 0; i < 18; i++) far(-60 + i * 7.4, -14.5 - (i % 3) * 1.8, 1.4 + rnd() * 0.7);
    for (let i = 0; i < 12; i++) far(-60.9 + i * 11, 38.5 + (i % 2) * 2, 1.7 + rnd() * 0.5);
    for (let i = 0; i < 5; i++) for (const x of [-53, 63]) far(x + (i % 2) * 2, -8 + i * 5.4, 1.4 + rnd() * 0.6);
  });

  // ---- The store ----
  put((q) => {
    q.box(3.5, 0.06, 2.5, '#c98a4e', -19.3, 0, 12.45);
    q.box(3.4, 1, 0.5, '#3f8f9b', -19.3, 0, 13.35).box(3.6, 0.08, 0.66, WHITE, -19.3, 1, 13.35);
    q.box(3.4, 2.4, 0.18, '#ffcf6a', -19.3, 0, 11.4).box(0.14, 2.4, 2.3, '#ffcf6a', -17.6, 0, 12.45);
    for (const x of [-20.95, -17.65]) q.box(0.12, 2.5, 0.12, BARK, x, 0, 13.35);
    for (const y of [0.9, 1.4, 1.9]) q.box(3.1, 0.05, 0.3, WHITE, -19.3, y, 11.62);
    for (let i = 0; i < 36; i++) {
      const [x, y] = [-20.7 + (i % 12) * 0.255, 0.95 + Math.floor(i / 12) * 0.5];
      if (i % 3) q.box(0.17, 0.26 + (i % 4) * 0.03, 0.14, [RED, SUN, GREEN, BLUE, PINK][i % 5], x, y, 11.64, { r: 0.02 });
      else q.cyl(0.075, 0.075, 0.24, [SUN, PURPLE, RED][i % 4 % 3], x, y, 11.64, { seg: 12, mat: 'shiny' });
    }
    // Jars on the counter, sachets hanging in strips
    [[-20.6, RED], [-20.3, SUN], [-18.2, PURPLE]].forEach(([x, c]) => q.cyl(0.11, 0.11, 0.24, '#dff3fb', x, 1.08, 13.4, { mat: 'glass' }).cyl(0.09, 0.09, 0.16, c, x, 1.09, 13.4).cyl(0.08, 0.08, 0.05, RED, x, 1.32, 13.4));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) q.box(0.13, 0.15, 0.02, [PINK, SUN, BLUE, GREEN][(i + j) % 4], i < 3 ? -20.75 + i * 0.17 : -18.2 + (i - 3) * 0.17, 2.2 - j * 0.17, 13.3, { r: 0.006, mat: 'shiny' });
    for (let i = 0; i < 9; i++) q.box(0.42, 0.05, 2.1, i % 2 ? WHITE : RED, -21 + i * 0.425, 2.58, 12.4, { rot: [0.12, 0, 0], r: 0.015, mat: 'cloth' });
    q.box(2.6, 0.5, 0.08, '#fff0b8', -19.3, 2.72, 13.1);
    q.box(0.8, 0.28, 0.5, RED, -22.2, 0, 13.5).box(0.72, 0.1, 0.42, WHITE, -22.2, 0.28, 13.5);
  });
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 0.42),
    new THREE.MeshStandardMaterial({
      map: picture(512, 86, (c) => {
        c.fillStyle = '#fff0b8';
        c.fillRect(0, 0, 512, 86);
        c.fillStyle = RED;
        c.font = "800 50px 'Grandstander Variable', sans-serif";
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('Aling Nena Store', 256, 47);
      }),
      roughness: 0.8,
    }),
  );
  sign.position.set(-19.3, 2.97, 13.15);
  root.add(sign);

  // ---- The pond ----
  put((q) => {
    q.cyl(1, 1, 0.03, '#c9b27c', POND.x, -0.01, POND.z, { seg: 48, scale: [POND.rx * 1.12, 1, POND.rz * 1.14] });
    q.cyl(1, 1, 0.03, '#5fb4d4', POND.x, 0.012, POND.z, { seg: 48, scale: [POND.rx, 1, POND.rz], mat: 'shiny' });
    q.cyl(1, 1, 0.03, '#3f97c2', POND.x, 0.018, POND.z, { seg: 40, scale: [POND.rx * 0.7, 1, POND.rz * 0.68], mat: 'shiny' });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * PI * 2;
      if (Math.abs(a - PI / 2) < 0.3) continue;
      q.ball(0.22 + rnd() * 0.16, ['#b9b4a6', '#a7a396', '#cbc6b8'][i % 3], POND.x + Math.cos(a) * POND.rx * 1.05, 0.03, POND.z + Math.sin(a) * POND.rz * 1.06, { scale: [1.2, 0.6, 1], seg: 9 });
    }
    for (const [x, z] of [[-42, 3.4], [-41.2, 4], [-36, 7.4], [-35.6, 4], [-36.4, 3.4]]) q.cyl(0.36, 0.36, 0.02, '#4fa85a', x, 0.05, z, { seg: 14 }).ball(0.1, PINK, x + 0.1, 0.12, z, { seg: 8, scale: [1, 0.7, 1] });
    for (let i = 0; i < 16; i++) q.pill(0.02, 0.8 + rnd() * 0.4, '#5c9a45', -43.4 + rnd() * 1.6, 0.4, 2.2 + rnd() * 1.2, { rot: [rnd() * 0.2, 0, rnd() * 0.2 - 0.1] });
    // Dock, bench, and a sunshade for Lolo Ben
    for (let i = 0; i < 9; i++) q.box(1.4, 0.07, 0.36, i % 2 ? '#c98a4e' : '#b87a42', -39, 0.11, 7.8 + i * 0.4, { r: 0.02 });
    for (const x of [-39.6, -38.4]) for (const z of [7.7, 9.4]) q.cyl(0.07, 0.07, 0.4, BARK, x, -0.1, z, { seg: 10 });
    q.box(2.2, 0.08, 0.5, '#c98a4e', -33.4, 0.34, 10.82).box(2.2, 0.4, 0.07, '#c98a4e', -33.4, 0.5, 10.58, { rot: [-0.12, 0, 0] });
    for (const x of [-34.3, -32.5]) q.box(0.1, 0.36, 0.44, BARK, x, 0, 10.82);
  });
  const duck = (k2, white) => {
    const c = white ? '#fffdf5' : '#c99a5b';
    k2.ball(0.17, c, 0, 0.1, 0, { scale: [0.85, 0.7, 1.35], mat: 'cloth' }).ball(0.1, white ? c : '#2f7a4d', 0, 0.3, 0.17, { mat: 'cloth' }).pill(0.05, 0.1, c, 0, 0.2, 0.15, { mat: 'cloth' }).ball(0.05, '#f2801d', 0, 0.28, 0.28, { scale: [0.9, 0.4, 1.2], seg: 10 });
    for (const s of [-1, 1]) k2.ball(0.014, '#1b1822', s * 0.06, 0.33, 0.24, { seg: 6 });
  };
  const ducks = Array.from({ length: 5 }, (_, i) => put((q) => duck(q, i % 2 === 0)));
  ducks.slice(3).forEach((d) => d.scale.setScalar(0.6));

  // ---- The playground ----
  put((q) => {
    q.box(14.6, 0.04, 13.4, '#e9c98c', 26.6, -0.028, 10, { r: 0.015, mat: 'cloth' });
    q.box(3.9, 0.04, 5.8, '#d9705a', 32, -0.012, 7.3, { r: 0.015 }).ring(1.5, 0.03, WHITE, 32.2, 0.012, 7.6, { rot: [PI / 2, 0, 0], arc: PI });
    // Slide
    for (const s of [-1, 1]) {
      q.pill(0.035, 1.75, BLUE, 21.05, 1, 6.6 + s * 0.3, { rot: [0, 0, -0.06] }).pill(0.035, 1.9, BLUE, 21.9, 0.9, 6.6 + s * 0.3);
      q.box(3.3, 0.16, 0.06, SUN, 23.2, 0.82, 6.6 + s * 0.34, { rot: [0, 0, -0.44], r: 0.02 });
    }
    for (let i = 0; i < 6; i++) q.pill(0.025, 0.55, SUN, 21 + i * 0.01, 0.2 + i * 0.23, 6.6, { rot: [PI / 2, 0, 0] });
    q.box(0.85, 0.06, 0.7, RED, 21.45, 1.38, 6.6).box(3.3, 0.05, 0.64, RED, 23.2, 0.78, 6.6, { rot: [0, 0, -0.44], mat: 'shiny' }).box(0.6, 0.05, 0.64, RED, 24.85, 0.09, 6.6, { mat: 'shiny' });
    // Seesaw stand, monkey bars
    q.add(new THREE.CylinderGeometry(0.02, 0.32, 0.5, 4), GREEN, { at: [SEESAW.x, 0.25, SEESAW.z] });
    for (const x of [27, 30.4]) for (const z of [11.5, 12.3]) q.pill(0.04, 1.75, PURPLE, x, 0.9, z);
    for (const z of [11.5, 12.3]) q.pill(0.035, 3.35, PURPLE, 28.7, 1.78, z, { rot: [0, 0, PI / 2] });
    for (let i = 0; i < 9; i++) q.pill(0.022, 0.72, SUN, 27.1 + i * 0.4, 1.78, 11.9, { rot: [PI / 2, 0, 0] });
    // Hoop
    q.cyl(0.07, 0.09, 2.9, '#6a7686', 32.2, 0, 4.8).box(1.35, 0.95, 0.06, WHITE, HOOP[0], 2.2, HOOP[2] - 0.4, { r: 0.02 }).box(0.5, 0.36, 0.02, RED, HOOP[0], 2.42, HOOP[2] - 0.36, { r: 0.008 });
    q.ring(0.24, 0.02, '#f2801d', HOOP[0], HOOP[1], HOOP[2], { rot: [PI / 2, 0, 0], mat: 'shiny' }).box(0.06, 0.05, 0.2, '#f2801d', HOOP[0], HOOP[1] - 0.02, HOOP[2] - 0.3);
    for (let i = 0; i < 10; i++) q.pill(0.006, 0.36, WHITE, HOOP[0] + Math.cos(i * 0.628) * 0.18, HOOP[1] - 0.2, HOOP[2] + Math.sin(i * 0.628) * 0.18, { rot: [Math.sin(i * 0.628) * 0.3, 0, -Math.cos(i * 0.628) * 0.3 * -1] });
    // Hopscotch squares, and a low colored edge
    for (let i = 0; i < 8; i++) {
      for (const s of i % 3 === 1 ? [-1, 1] : [0]) q.box(0.58, 0.02, 0.5, [RED, SUN, BLUE, GREEN][i % 4], 20.95 + i * 0.68, -0.006, 14.6 + s * 0.28, { r: 0.006 }).box(0.46, 0.022, 0.38, WHITE, 20.95 + i * 0.68, -0.005, 14.6 + s * 0.28, { r: 0.006 });
    }
    for (let i = 0; i < 9; i++) q.cyl(0.24, 0.26, 0.2, [RED, SUN, BLUE, GREEN][i % 4], 19.6 + i * 1.7, 0, 3.5, { seg: 18 });
  });
  const merry = put((q) => {
    q.cyl(1.05, 1.05, 0.1, RED, 0, 0.26, 0, { seg: 36 }).ring(1.05, 0.05, SUN, 0, 0.32, 0, { rot: [PI / 2, 0, 0] }).cyl(0.1, 0.14, 0.32, '#6a7686', 0, 0, 0).cyl(0.06, 0.06, 0.7, SUN, 0, 0.34, 0);
    for (let i = 0; i < 6; i++) q.add(new THREE.CylinderGeometry(1.04, 1.04, 0.02, 8, 1, false, (i * PI) / 3, PI / 6), [SUN, BLUE, GREEN][i % 3], { at: [0, 0.37, 0] });
    for (let i = 0; i < 4; i++) q.ring(0.34, 0.025, BLUE, Math.sin(i * PI / 2 + PI / 4) * 0.68, 0.36, Math.cos(i * PI / 2 + PI / 4) * 0.68, { arc: PI, rot: [0, i * PI / 2 - PI / 4, 0] });
  });
  merry.position.set(MERRY[0], 0, MERRY[1]);
  const plank = put((q) => {
    q.box(3, 0.07, 0.28, SUN, 0, -0.05, 0);
    for (const s of [-1, 1]) q.box(0.36, 0.05, 0.36, RED, s * SEESAW.arm, 0.02, 0).pill(0.018, 0.22, DARK, s * 0.88, 0.2, 0, { rot: [PI / 2, 0, 0] }).pill(0.018, 0.16, DARK, s * 0.88, 0.1, 0);
    // A sack of sand with a face, for when nobody else is around
    q.ball(0.24, '#d9b98a', 1.25, 0.27, 0, { scale: [1, 1.05, 0.9], mat: 'cloth' }).ball(0.08, '#d9b98a', 1.25, 0.55, 0, { mat: 'cloth' });
    for (const s of [-1, 1]) q.ball(0.025, DARK, 1.03, 0.32, s * 0.08, { seg: 8 });
  });
  plank.position.set(SEESAW.x, SEESAW.y, SEESAW.z);

  // ---- Mang Dodong's jeepney, Lola Cora's garden and hens ----
  const parked = put((q) => jeepney(q));
  parked.position.set(39.5, 0, 14);
  const dust = put((q) => {
    for (let i = 0; i < 14; i++) q.ball(0.16 + rnd() * 0.12, '#b8935f', -1.9 + i * 0.28, 0.75 + rnd() * 0.4, 0.87, { scale: [1.3, 0.8, 0.12], seg: 9, mat: 'cloth' });
  }, parked);
  put((q) => {
    q.box(0.4, 0.3, 0.3, '#6a7686', 37.2, 0, 15.6).cyl(0.17, 0.13, 0.26, BLUE, 41.2, 0, 15.5).ring(0.42, 0.13, DARK, 42.4, 0.14, 13.4, { rot: [PI / 2, 0, 0] }).ring(0.42, 0.13, DARK, 42.4, 0.4, 13.4, { rot: [PI / 2, 0, 0] });
    for (const x of [49.45, 53.55]) {
      q.box(2.9, 0.26, 1, '#b5753f', x, 0, 12.7).box(2.75, 0.12, 0.85, '#5d3d2a', x, 0.18, 12.7, { mat: 'cloth' });
      for (let i = 0; i < 22; i++) {
        const [a, b] = [x - 1.25 + (i % 8) * 0.35 + rnd() * 0.1, 12.42 + Math.floor(i / 8) * 0.28];
        const h = 0.24 + rnd() * 0.22;
        q.cyl(0.012, 0.015, h, GREEN, a, 0.28, b, { seg: 5 }).ball(0.075, [RED, PINK, SUN, PURPLE, WHITE][i % 5], a, 0.32 + h, b, { scale: [1, 0.6, 1], seg: 8 }).ball(0.03, i % 5 === 2 ? BARK : SUN, a, 0.36 + h, b, { seg: 6 });
      }
    }
    for (let i = 0; i < 14; i++) if (i !== 6 && i !== 7) q.box(0.07, 0.5, 0.07, WHITE, 47.4 + i * 0.62, 0, 16.6, { r: 0.015 });
    // Hen house
    q.box(1.0, 0.36, 0.8, '#c98a4e', 45.6, 0, 8).ball(0.42, '#ffcf6a', 45.6, 0.36, 8, { scale: [1, 0.35, 0.8], mat: 'cloth' });
    for (const s of [-1, 1]) q.box(1.2, 0.06, 0.62, RED, 45.6, 1.05, 8 + s * 0.24, { rot: [s * 0.6, 0, 0] });
    for (const x of [45.1, 46.1]) q.box(0.07, 1.05, 0.07, BARK, x, 0, 7.7);
  });
  const eggs = [0, 1, 2].map((i) => put((q) => q.ball(0.07, '#fff3e0', 45.42 + i * 0.17, 0.53, 8.12, { scale: [0.85, 1.1, 0.85], seg: 10 })));
  const blooms = [0, 1, 2, 3, 4].map((i) => put((q) => q.cyl(0.015, 0.018, 0.5, GREEN, 52.5 + i * 0.5, 0.28, 13.0, { seg: 5 }).ball(0.11, PINK, 52.5 + i * 0.5, 0.82, 13.0, { scale: [1, 0.6, 1], seg: 10 }).ball(0.045, SUN, 52.5 + i * 0.5, 0.88, 13.0, { seg: 8 })));
  const hens = [0, 1, 2].map((i) => put((q) => {
    const c = ['#fffdf5', '#c9783f', '#7a4a34'][i];
    q.ball(0.15, c, 0, 0.24, 0, { scale: [0.85, 0.95, 1.2], mat: 'cloth' }).ball(0.085, c, 0, 0.42, 0.13, { mat: 'cloth' }).ball(0.09, c, 0, 0.34, -0.17, { scale: [0.6, 1.3, 0.7], rot: [-0.6, 0, 0], mat: 'cloth' }).ball(0.035, RED, 0, 0.51, 0.13, { scale: [0.5, 1, 1.4], seg: 8 }).add(new THREE.ConeGeometry(0.025, 0.07, 8), SUN, { at: [0, 0.41, 0.23], rot: [PI / 2, 0, 0] });
    for (const s of [-1, 1]) q.cyl(0.01, 0.01, 0.14, '#f2801d', s * 0.05, 0, 0, { seg: 5 }).ball(0.011, '#1b1822', s * 0.05, 0.44, 0.19, { seg: 6 });
  }));

  // ---- Ramps, the race start, the treehouse ----
  put((q) => {
    for (const [x, z] of RAMPS) {
      for (const s of [-1, 1]) q.box(1.5, 0.07, 1.05, s > 0 ? SUN : RED, x, 0.13, z + s * 0.46, { rot: [s * 0.3, 0, 0], r: 0.02 });
      for (let i = 0; i < 3; i++) q.box(0.12, 0.02, 0.8, WHITE, x - 0.45 + i * 0.45, 0.2, z + 0.46, { rot: [0.3, 0, 0], r: 0.006 });
      q.cyl(2.6, 2.7, 0.02, '#c9a06a', x, -0.018, z, { seg: 26, mat: 'cloth' });
    }
    const [sx, sz] = RACE_START;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) q.box(0.16, 0.02, 0.16, (i + j) % 2 ? WHITE : DARK, sx + 0.7 + j * 0.16, -0.004, sz - 0.56 + i * 0.16, { r: 0.004 });
    q.cyl(0.04, 0.05, 2.1, WHITE, sx + 0.8, 0, sz - 0.95, { seg: 10 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) q.box(0.17, 0.17, 0.02, (i + j) % 2 ? WHITE : DARK, sx + 0.92 + i * 0.17, 1.56 + j * 0.17, sz - 0.95, { r: 0.004, mat: 'cloth' });

    const [cx, cz, w, d] = [(CLUB.x0 + CLUB.x1) / 2, (CLUB.z0 + CLUB.z1) / 2, CLUB.x1 - CLUB.x0, CLUB.z1 - CLUB.z0];
    q.cyl(0.42, 0.62, 4.6, BARK, cx + 0.2, 0, CLUB.z0 - 0.5, { seg: 14 });
    for (let i = 0; i < 13; i++) q.ball(1 + rnd() * 0.4, ['#3b8f49', '#4aa556', '#57b35c'][i % 3], cx + 0.2 + Math.sin(i * 2.4) * (0.5 + (i % 4) * 0.5), 5 + (i % 3) * 0.5, CLUB.z0 - 1.6 + Math.cos(i * 2.4) * 0.9, { seg: 14 });
    for (const x of [CLUB.x0 + 0.12, CLUB.x1 - 0.12]) for (const z of [CLUB.z0 + 0.12, CLUB.z1 - 0.12]) q.box(0.16, 2.25, 0.16, BARK, x, 0, z);
    for (let i = 0; i < 11; i++) q.box(w / 11 - 0.02, 2.0, 0.06, i % 2 ? '#c98a4e' : '#b87a42', CLUB.x0 + (i + 0.5) * (w / 11), 0.1, CLUB.z1 - 0.14, { r: 0.012 });
    for (const x of [CLUB.x0 + 0.1, CLUB.x1 - 0.1]) q.box(0.06, 2.0, d - 0.3, '#b87a42', x, 0.1, cz, { r: 0.012 });
    q.box(w + 0.15, 0.1, d + 0.15, '#c98a4e', cx, CLUB.top - 0.1, cz);
    for (const y of [0.35, 0.7]) q.box(w, 0.07, 0.06, SUN, cx, CLUB.top + y, CLUB.z0 + 0.05).box(0.06, 0.07, d, SUN, CLUB.x0 + 0.05, CLUB.top + y, cz).box(0.06, 0.07, d, SUN, CLUB.x1 - 0.05, CLUB.top + y, cz);
    for (const x of [CLUB.x0 + 0.05, CLUB.x1 - 0.05]) for (const z of [CLUB.z0 + 0.05, CLUB.z1 - 0.05]) q.box(0.1, 0.85, 0.1, RED, x, CLUB.top, z);
    for (const s of [-1, 1]) q.pill(0.03, 2.5, BARK, -21.6 + s * 0.26, 1.2, CLUB.z1 + 0.12);
    for (let i = 0; i < 8; i++) q.pill(0.022, 0.5, SUN, -21.6, 0.2 + i * 0.29, CLUB.z1 + 0.12, { rot: [0, 0, PI / 2] });
    q.box(1.15, 0.5, 0.05, WHITE, -23.1, 1.25, CLUB.z1 - 0.07).ball(0.13, RED, -23.4, 1.5, CLUB.z1 - 0.03, { scale: [1, 1, 0.2] }).ball(0.13, SUN, -23.1, 1.5, CLUB.z1 - 0.03, { scale: [1, 1, 0.2] }).ball(0.13, BLUE, -22.8, 1.5, CLUB.z1 - 0.03, { scale: [1, 1, 0.2] });
    // Up top: a telescope, a crate and a cushion
    for (let i = 0; i < 3; i++) q.pill(0.018, 0.85, BARK, -23.1 + Math.sin(i * 2.1) * 0.16, CLUB.top + 0.42, -4.75 + Math.cos(i * 2.1) * 0.16, { rot: [-Math.cos(i * 2.1) * 0.35, 0, Math.sin(i * 2.1) * 0.35] });
    q.cyl(0.07, 0.05, 0.75, BLUE, -23.1, CLUB.top + 0.62, -4.85, { rot: [-1.15, 0, 0], mat: 'shiny' });
    q.box(0.5, 0.4, 0.4, '#b87a42', -21.4, CLUB.top, -5.3).ball(0.33, PINK, -22.2, CLUB.top + 0.1, -5.2, { scale: [1, 0.35, 1], mat: 'cloth' });
    // Rope posts in the yard
    for (const s of [-1, 1]) q.cyl(0.045, 0.06, 1.1, s > 0 ? RED : BLUE, ROPE[0] + s * 1.3, 0, ROPE[1]).ball(0.08, SUN, ROPE[0] + s * 1.3, 1.14, ROPE[1], { mat: 'shiny' });
  });
  const rope = new THREE.Group();
  rope.position.set(ROPE[0], 0.98, ROPE[1]);
  root.add(rope);
  put((q) => q.add(new THREE.TorusGeometry(1.28, 0.018, 8, 40, PI), WHITE, { rot: [0, 0, PI], scale: [1, 0.74, 1] }), rope);
  const gate = put((q) => q.ring(1.25, 0.09, SUN, 0, 1.15, 0, { mat: 'glow' }));
  const mound = put((q) => {
    q.ball(0.42, '#a8794a', 0, 0, 0, { scale: [1, 0.24, 1], mat: 'cloth' });
    for (const s of [-1, 1]) q.box(0.5, 0.025, 0.09, RED, 0, 0.1, 0, { rot: [0, s * 0.78, 0], r: 0.01 });
  });
  const chest = put((q) => q.box(0.5, 0.26, 0.34, '#a8703a', 0, 0, 0).cyl(0.17, 0.17, 0.5, '#c98a4e', 0, 0.02, -0.17, { rot: [0, 0, PI / 2] }).box(0.09, 0.12, 0.03, SUN, 0, 0.16, 0.17, { mat: 'shiny' }).ball(0.13, SUN, 0, 0.25, 0.02, { scale: [1.5, 0.5, 1], mat: 'shiny' }));
  const potPole = put((q) => q.cyl(0.05, 0.07, 2.6, BARK, POT[0] + 0.87, 0, POT[1] - 0.42).pill(0.035, 0.85, BARK, POT[0] + 0.45, 2.5, POT[1] - 0.2, { rot: [0, 0.45, PI / 2] }));
  const pot = new THREE.Group();
  pot.position.set(POT[0], 2.5, POT[1]);
  root.add(pot);
  put((q) => {
    q.pill(0.01, 0.75, WHITE, 0, -0.38, 0).ball(0.26, '#c9683f', 0, -0.98, 0, { scale: [1, 0.9, 1] }).cyl(0.17, 0.14, 0.12, '#b5572f', 0, -0.82, 0);
    for (let i = 0; i < 12; i++) q.box(0.035, 0.2, 0.01, [SUN, PINK, BLUE, GREEN][i % 4], Math.sin(i * 0.52) * 0.24, -1.25, Math.cos(i * 0.52) * 0.24, { r: 0.004, rot: [0, i * 0.52, 0], mat: 'cloth' });
  }, pot);
  const stick = put((q) => q.pill(0.024, 0.85, SUN, 0, 0.36, 0.2, { rot: [0.5, 0, 0] }));

  // ---- Kalabaw ----
  const carabao = new THREE.Group();
  root.add(carabao);
  const HIDE = '#6b6570';
  put((q) => {
    q.pill(0.44, 0.85, HIDE, 0, 0.82, 0, { rot: [PI / 2, 0, 0], scale: [1, 1, 0.9], mat: 'cloth' }).ball(0.34, HIDE, 0, 0.95, 0.55, { mat: 'cloth' });
    q.box(0.62, 0.05, 0.6, RED, 0, 1.2, -0.05, { mat: 'cloth' }).box(0.64, 0.052, 0.1, SUN, 0, 1.2, 0.2, { mat: 'cloth' });
    q.pill(0.025, 0.45, HIDE, 0, 0.75, -0.92, { rot: [0.25, 0, 0] }).ball(0.05, DARK, 0, 0.5, -0.98, { seg: 8 });
  }, carabao);
  const cowHead = new THREE.Group();
  cowHead.position.set(0, 0.98, 0.95);
  carabao.add(cowHead);
  put((q) => {
    q.ball(0.23, HIDE, 0, 0, 0, { scale: [1, 1, 1.25], mat: 'cloth' }).ball(0.17, '#8b8490', 0, -0.08, 0.25, { scale: [1, 0.8, 0.9], mat: 'cloth' });
    for (const s of [-1, 1]) q.ring(0.3, 0.045, '#d9cfb8', s * 0.36, 0.2, -0.08, { arc: 1.9, rot: [0.5, 0, s > 0 ? -1.2 : 2.45] }).ball(0.03, '#1b1822', s * 0.14, 0.06, 0.2, { seg: 8, mat: 'shiny' }).ball(0.09, HIDE, s * 0.27, 0.0, -0.06, { scale: [1.4, 0.6, 0.5], seg: 10 }).ball(0.02, DARK, s * 0.06, -0.06, 0.4, { seg: 6 });
    q.ball(0.07, PINK, 0.2, 0.22, 0.02, { seg: 8 }).ball(0.03, SUN, 0.21, 0.24, 0.08, { seg: 6 });
  }, cowHead);
  const cowLegs = [[0.24, 0.42], [-0.24, 0.42], [0.24, -0.42], [-0.24, -0.42]].map(([x, z]) => {
    const l = new THREE.Group();
    l.position.set(x, 0.6, z);
    carabao.add(l);
    put((q) => q.pill(0.1, 0.4, HIDE, 0, -0.26, 0, { mat: 'cloth' }).cyl(0.11, 0.12, 0.1, DARK, 0, -0.6, 0, { seg: 12 }), l);
    return l;
  });

  // ---- Things bought for the bedroom ----
  const rug = put((q) => [RED, SUN, GREEN, BLUE, PURPLE].forEach((c, i) => q.cyl(1.1 - i * 0.21, 1.1 - i * 0.21, 0.014 + i * 0.003, c, -4.3, 0.012, -1.9, { seg: 36, mat: 'cloth' })));
  const lights = put((q) => {
    for (let i = 0; i < 13; i++) q.add(new THREE.OctahedronGeometry(0.055), ['#ffe27a', '#ff9d9d', '#9fe0ff', '#b8ffb0'][i % 4], { at: [-6.3 + i * 0.34, 2.32 - Math.abs(Math.sin((i / 12) * PI * 3)) * 0.18, -4.86], mat: 'glow' });
  });
  const tank = put((q) => q.box(0.62, 0.05, 0.34, DARK, -4.8, 0.9, -4.6).box(0.58, 0.06, 0.3, '#e6bf74', -4.8, 0.95, -4.6).box(0.6, 0.38, 0.32, '#8fd6ee', -4.8, 0.95, -4.6, { mat: 'glass' }).pill(0.012, 0.16, GREEN, -5.0, 1.1, -4.65).pill(0.012, 0.22, GREEN, -4.95, 1.12, -4.6));
  const pets = FISH.filter((f) => f.id !== 'boot').map((f, i) => [f.id, put((q) => q.ball(0.045, ['#8fa3b8', '#5d4a3a', '#ffb81f'][i], 0, 0, 0, { scale: [1.5, 0.9, 0.55], seg: 12, mat: 'shiny' }).add(new THREE.ConeGeometry(0.035, 0.05, 4), ['#8fa3b8', '#5d4a3a', '#ff8f1f'][i], { at: [-0.08, 0, 0], rot: [0, 0, -PI / 2] }))]);

  // A rainbow after the rain, and sparrows that fly off when someone comes close
  const bow = new THREE.Group();
  const BOW = [RED, '#f2801d', '#ffd83d', GREEN, BLUE, PURPLE].map((c, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(62 - i * 1.5, 0.78, 6, 60, PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    bow.add(m);
    return m.material;
  });
  root.add(bow);
  const birds = [[-8, 19.5], [-7.4, 20], [-8.5, 20.3], [15, 18.4], [15.6, 18], [34, 21], [34.7, 20.4], [-32, 19.6], [-31.4, 19.2], [47, 20]].map(([x, z], i) => {
    const m = put((q) => q.ball(0.06, '#8a5a3a', 0, 0.07, 0, { scale: [0.9, 0.9, 1.3], seg: 10 }).ball(0.042, '#7a4a2e', 0, 0.13, 0.05, { seg: 10 }).ball(0.04, WHITE, 0, 0.06, 0.03, { seg: 8 }).add(new THREE.ConeGeometry(0.012, 0.03, 6), SUN, { at: [0, 0.13, 0.1], rot: [PI / 2, 0, 0] }).box(0.04, 0.01, 0.09, '#5d3d2a', 0, 0.08, -0.1, { rot: [0.3, 0, 0], r: 0.003 }));
    return { m, x, z, i, away: 0, a: i * 1.7 };
  });

  // ---- Muning the cat ----
  const cat = new THREE.Group();
  root.add(cat);
  put((q) => {
    const c = '#f0a050';
    q.ball(0.13, c, 0, 0.13, -0.03, { scale: [0.85, 1, 1.15], mat: 'cloth' }).ball(0.08, WHITE, 0, 0.14, 0.07, { mat: 'cloth' }).ball(0.105, c, 0, 0.32, 0.07, { mat: 'cloth' }).ball(0.045, WHITE, 0, 0.29, 0.155, { scale: [1.2, 0.8, 0.8], seg: 10, mat: 'cloth' }).ball(0.013, PINK, 0, 0.31, 0.19, { seg: 6 });
    for (const s of [-1, 1]) q.add(new THREE.ConeGeometry(0.045, 0.08, 4), c, { at: [s * 0.06, 0.42, 0.06], mat: 'cloth' }).ball(0.016, '#2b5a2f', s * 0.042, 0.335, 0.16, { seg: 8, mat: 'shiny' }).ball(0.035, WHITE, s * 0.055, 0.03, 0.09, { seg: 8, mat: 'cloth' });
    for (let i = 0; i < 3; i++) q.ball(0.06, '#cf7a2c', 0, 0.22 - i * 0.03, -0.09 - i * 0.035, { scale: [1.5, 0.35, 0.6], seg: 8, mat: 'cloth' });
  }, cat);
  const tail = new THREE.Group();
  tail.position.set(0, 0.08, -0.16);
  cat.add(tail);
  put((q) => q.pill(0.024, 0.22, '#f0a050', 0, 0.13, -0.03, { rot: [-0.3, 0, 0], mat: 'cloth' }).ball(0.028, WHITE, 0, 0.26, -0.07, { seg: 8, mat: 'cloth' }), tail);

  // ---- Street lamps: posts, a lit globe, and a pool of light on the ground ----
  put((q) => {
    for (const x of LAMPS) q.cyl(0.05, 0.08, 3, '#33385f', x, 0, 17.45, { seg: 12 }).ball(0.17, '#f4f1ea', x, 3.1, 17.45, { seg: 14 }).cyl(0.05, 0.2, 0.12, '#33385f', x, 3.22, 17.45, { seg: 12 });
  });
  const glow = put((q) => LAMPS.forEach((x) => q.ball(0.19, '#ffe2a0', x, 3.1, 17.45, { seg: 14, mat: 'glow' })));
  const pools = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(6.4, 6.4),
    new THREE.MeshBasicMaterial({
      map: picture(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 2, 64, 64, 62);
        if (g?.addColorStop) {
          g.addColorStop(0, 'rgba(255,205,120,0.75)');
          g.addColorStop(1, 'rgba(255,190,100,0)');
          c.fillStyle = g;
        }
        c.fillRect(0, 0, 128, 128);
      }),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
    }),
    LAMPS.length,
  );
  const o = new THREE.Object3D();
  LAMPS.forEach((x, i) => {
    o.position.set(x, 0.03, 17.6);
    o.rotation.x = -PI / 2;
    o.updateMatrix();
    pools.setMatrixAt(i, o.matrix);
  });
  pools.frustumCulled = false;
  root.add(pools);

  // Fiesta flags, zigzag over the street
  const bunting = put((q) => {
    for (let r = 0; r < 7; r++) {
      const [x0, x1] = [14 + r * 4, 16.5 + r * 4];
      for (let i = 0; i <= 22; i++) {
        const f = i / 22;
        const y = 4.1 - Math.sin(f * PI) * 0.9;
        q.add(new THREE.ConeGeometry(0.16, 0.34, 3), [RED, SUN, BLUE, GREEN, PINK][(i + r) % 5], { at: [x0 + (x1 - x0) * f, y - 0.2, 17.3 + f * 8.6], rot: [PI, 0, 0], scale: [1, 1, 0.15], mat: 'cloth' });
      }
      q.cyl(0.05, 0.06, 4.2, WHITE, x0, 0, 17.3, { seg: 8 }).cyl(0.05, 0.06, 4.2, WHITE, x1, 0, 25.9, { seg: 8 });
    }
  });

  // ---- Traffic ----
  const jeep = put((q) => jeepney(q));
  const trike = put((q) => {
    q.box(1.5, 0.12, 0.3, BLUE, 0, 0.62, 0.45, { mat: 'shiny' }).box(0.5, 0.1, 0.28, DARK, -0.25, 0.75, 0.45).pill(0.03, 0.5, '#c9ced6', 0.55, 0.85, 0.45, { rot: [0, 0, 0.35] }).pill(0.025, 0.5, DARK, 0.48, 1.08, 0.45, { rot: [PI / 2, 0, 0] }).ball(0.1, '#fff3b8', 0.66, 0.95, 0.45, { mat: 'glow', seg: 10 });
    q.box(1.35, 0.6, 0.85, GREEN, 0.05, 0.3, -0.4, { r: 0.12, mat: 'shiny' }).box(1.5, 0.09, 1.5, SUN, 0, 1.62, -0.05).box(0.05, 0.6, 0.8, '#bfe3f5', 0.65, 0.95, -0.4, { mat: 'glass' });
    for (const [x, z] of [[-0.6, -0.78], [0.62, -0.78], [-0.6, 0.6]]) q.pill(0.02, 1.0, WHITE, x, 1.1, z);
    for (const [x, z] of [[-0.62, 0.45], [0.66, 0.45], [-0.1, -0.85]]) q.cyl(0.28, 0.28, 0.12, DARK, x, 0.22, z, { rot: [PI / 2, 0, 0], seg: 18 }).cyl(0.13, 0.13, 0.14, '#d9dde2', x, 0.21, z, { rot: [PI / 2, 0, 0], mat: 'shiny' });
  });
  const cars = { jeep, trike };
  const driver = makePerson({ skin: 3, hair: 0, style: 'short', outfit: 'shorts', top: 7, bottom: 3, extra: 'cap' }, true);
  driver.set(poseFor('drive', 0, driver.P), 1);
  driver.root.position.set(-0.25, 0.85, 0.45);
  driver.root.rotation.y = PI / 2;
  trike.add(driver.root);

  // ---- Neighbors ----
  const people = NEIGHBORS.map((n) => {
    const m = makePerson(n.look, !n.kid);
    root.add(m.root);
    return { n, m, near: false };
  });
  const bang = picture(128, 128, (c) => {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(64, 64, 56, 0, 7);
    c.fill();
    c.fillStyle = RED;
    c.font = "900 92px 'Grandstander Variable', sans-serif";
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('!', 64, 70);
  });
  const marks = people.map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bang, transparent: true, depthWrite: false }));
    s.scale.setScalar(0.42);
    root.add(s);
    return s;
  });
  const cart = put((q) => {
    q.box(0.7, 0.62, 0.95, SUN, 0, 0.35, 0, { r: 0.06, mat: 'shiny' }).box(0.76, 0.06, 1, WHITE, 0, 0.97, 0).box(0.72, 0.16, 0.97, RED, 0, 0.5, 0, { r: 0.03 });
    for (const [z, c] of [[-0.28, PURPLE], [0, SUN], [0.28, WHITE]]) q.cyl(0.13, 0.13, 0.12, '#c9ced6', 0, 1.02, z, { mat: 'shiny' }).ball(0.1, c, 0, 1.13, z, { seg: 12, scale: [1, 0.6, 1] });
    for (const s of [-1, 1]) q.cyl(0.24, 0.24, 0.06, DARK, s * 0.4, 0.21, 0.1, { rot: [0, 0, PI / 2], seg: 18 }).pill(0.02, 0.45, BARK, s * 0.27, 0.85, -0.68, { rot: [PI / 2, 0, 0] });
    q.pill(0.02, 0.5, BARK, 0, 0.85, -0.9, { rot: [0, 0, PI / 2] }).cyl(0.02, 0.02, 1.1, WHITE, 0, 1, 0, { seg: 8 }).add(new THREE.ConeGeometry(0.75, 0.32, 8), RED, { at: [0, 2.2, 0], mat: 'cloth' });
  });

  // ---- What the child brings along ----
  const bike = new THREE.Group();
  root.add(bike);
  const bikeFrame = (color) => put((q) => {
    for (const z of [-0.36, 0.4]) q.ring(0.2, 0.026, DARK, 0, 0.23, z, { rot: [0, PI / 2, 0] }).ring(0.16, 0.008, '#d9dde2', 0, 0.23, z, { rot: [0, PI / 2, 0] }).pill(0.02, 0.04, '#d9dde2', 0, 0.23, z, { rot: [0, 0, PI / 2] });
    q.pill(0.022, 0.42, color, 0, 0.42, 0.06, { rot: [PI / 2 - 0.12, 0, 0] }).pill(0.022, 0.36, color, 0, 0.32, 0.03, { rot: [0.9, 0, 0] }).pill(0.02, 0.3, color, 0, 0.36, -0.2, { rot: [-0.15, 0, 0] }).pill(0.018, 0.32, color, 0, 0.25, -0.2, { rot: [PI / 2, 0, 0] }).pill(0.022, 0.42, color, 0, 0.44, 0.32, { rot: [-0.32, 0, 0] });
    q.box(0.13, 0.05, 0.22, DARK, 0, 0.52, -0.2).pill(0.016, 0.38, '#d9dde2', 0, 0.68, 0.25, { rot: [0, 0, PI / 2] }).box(0.2, 0.14, 0.16, '#c98a4e', 0, 0.48, 0.46, { r: 0.02 }).ball(0.03, SUN, 0.12, 0.71, 0.26, { seg: 8, mat: 'shiny' });
    for (const s of [-1, 1]) q.pill(0.022, 0.06, SUN, s * 0.19, 0.68, 0.25, { rot: [0, 0, PI / 2] });
  }, bike);
  let frame = null;
  let painted = -1;
  const streamers = put((q) => {
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) q.pill(0.008, 0.2, [PINK, SUN, BLUE, GREEN][i], s * (0.2 + i * 0.008), 0.6 - i * 0.012, 0.19 - i * 0.02, { rot: [0.7 + i * 0.12, 0, s * 0.25] });
  }, bike);
  const puppy = put((q) => q.box(0.34, 0.06, 0.32, '#a8703a', 0, 0.44, 0.52, { r: 0.02 }).ring(0.19, 0.03, '#c98a4e', 0, 0.6, 0.52, { rot: [PI / 2, 0, 0] }).ring(0.19, 0.03, '#a8703a', 0, 0.52, 0.52, { rot: [PI / 2, 0, 0] }), bike);
  const ball = put((q) => q.ball(0.13, '#f2801d', 0, 0, 0).ring(0.128, 0.006, DARK, 0, 0, 0).ring(0.128, 0.006, DARK, 0, 0, 0, { rot: [PI / 2, 0, 0] }));
  const net = put((q) => q.pill(0.014, 0.75, '#c98a4e', 0, 0, 0.32, { rot: [PI / 2, 0, 0] }).ring(0.17, 0.012, BLUE, 0, 0, 0.86, { rot: [PI / 2, 0, 0] }).add(new THREE.ConeGeometry(0.16, 0.36, 14, 1, true), '#ffffff', { at: [0, -0.18, 0.86], rot: [PI, 0, 0], mat: 'glass' }));
  const wand = put((q) => q.pill(0.01, 0.17, PINK, 0, 0.05, 0).ring(0.05, 0.009, PINK, 0, 0.19, 0));
  const rod = put((q) => q.pill(0.014, 1.5, '#c98a4e', 0, 0.42, 0.68, { rot: [PI / 2 - 0.5, 0, 0] }));
  const bob = put((q) => q.ball(0.055, RED, 0, 0, 0, { seg: 10, mat: 'shiny' }).ball(0.05, WHITE, 0, -0.03, 0, { seg: 10 }));
  const kite = put((q) => q.box(0.62, 0.62, 0.02, RED, 0, -0.31, 0, { rot: [0, 0, PI / 4], r: 0.008, mat: 'cloth' }).box(0.31, 0.31, 0.022, SUN, 0, -0.155, 0, { rot: [0, 0, PI / 4], r: 0.008, mat: 'cloth' }).pill(0.01, 0.84, BARK, 0, 0, 0.01));
  const ribbon = [0, 1, 2, 3].map((i) => put((q) => q.box(0.16, 0.05, 0.015, [SUN, BLUE, GREEN, PINK][i], 0, 0, 0, { r: 0.006, mat: 'cloth' })));
  const balloon = put((q) => q.ball(0.2, BLUE, 0, 0, 0, { scale: [1, 1.18, 1], mat: 'shiny' }).add(new THREE.ConeGeometry(0.035, 0.05, 8), BLUE, { at: [0, -0.245, 0] }));
  const string = () => {
    const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: '#ffffff' }));
    l.frustumCulled = false;
    root.add(l);
    return (show, a, b) => {
      l.visible = show;
      if (!show) return;
      const p = l.geometry.attributes.position;
      p.setXYZ(0, a.x, a.y, a.z);
      p.setXYZ(1, b.x, b.y, b.z);
      p.needsUpdate = true;
    };
  };
  const [kiteLine, balloonLine, fishLine] = [string(), string(), string()];
  const treats = Object.fromEntries(Object.entries({
    candy: (q) => q.pill(0.028, 0.16, PINK, 0, 0.04, 0, { mat: 'shiny' }),
    chips: (q) => q.box(0.15, 0.2, 0.07, RED, 0, -0.08, 0, { mat: 'shiny' }).box(0.1, 0.07, 0.075, SUN, 0, 0, 0),
    taho: (q) => q.cyl(0.05, 0.04, 0.13, '#ffffff', 0, -0.05, 0).cyl(0.046, 0.046, 0.02, '#a85a2b', 0, 0.075, 0),
    cream: (q) => q.add(new THREE.ConeGeometry(0.045, 0.14, 12), '#e0a860', { at: [0, 0, 0], rot: [PI, 0, 0] }).ball(0.06, '#9b6fd0', 0, 0.09, 0, { seg: 12 }).ball(0.045, SUN, 0, 0.16, 0, { seg: 10 }),
    creamBread: (q) => q.ball(0.08, '#d9a05b', 0, 0, 0, { scale: [1.1, 0.6, 0.9] }).ball(0.06, '#9b6fd0', 0, 0.045, 0, { seg: 12 }).ball(0.065, '#d9a05b', 0, 0.09, 0, { scale: [1.1, 0.5, 0.9] }),
  }).map(([id, f]) => [id, put(f)]));

  // ---- Bugs: two wings each, one pool ----
  const wing = new THREE.CircleGeometry(0.095, 10);
  wing.translate(0.08, 0, 0);
  const wings = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 40);
  wings.frustumCulled = false;
  root.add(wings);
  const tint = new THREE.Color();
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  let wasLift = 0;
  let turn = 0;

  function update(g, dt, t, cam, at, kid, night) {
    const c = g.kid;
    const ease = 1 - Math.exp(-dt * 8);
    // Houses between the camera and the child sink; trees go see-through.
    const live = g.screen !== 'title' && g.screen !== 'create';
    for (const h of homes) {
      let hides = false;
      for (let i = 0; live && i <= 14 && !hides; i++) {
        const f = i / 14;
        const y = cam.y + (at.y + 0.6 - cam.y) * f;
        hides = y < 5 && Math.abs(cam.x + (at.x - cam.x) * f - h.x) < 4.3 && Math.abs(cam.z + (at.z - cam.z) * f - h.z) < 3.6;
      }
      h.drop += ((hides ? 1 : 0) - h.drop) * ease;
      h.g.position.y = -h.drop * 5.3;
    }
    const [dx, dz] = [at.x - cam.x, at.z - cam.z];
    for (const q of trees) {
      const f = Math.min(1, Math.max(0, ((q.x - cam.x) * dx + (q.z - cam.z) * dz) / (dx * dx + dz * dz || 1)));
      const hides = live && Math.hypot(cam.x + dx * f - q.x, cam.z + dz * f - q.z) < 1.4 * q.s;
      q.fade += ((hides ? 0.2 : 1) - q.fade) * ease;
      q.m.opacity = q.fade;
      q.m.depthWrite = q.fade > 0.9;
    }

    // People
    people.forEach(({ n, m }, i) => {
      const p = g.people[i];
      const far = Math.hypot(p.x - at.x, p.z - at.z);
      m.root.visible = p.out && far < 36;
      const talking = g.talk?.who === p.id;
      marks[i].visible = m.root.visible && live && far < 24 && !g.talk && !g.favor && !g.game && favorsFrom(g, p.id).length > 0;
      if (!m.root.visible) return;
      marks[i].position.set(p.x, (n.kid ? 1.5 : 2.12) + (p.pose === 'sit' ? -0.35 : 0) + Math.sin(t * 3 + i) * 0.04, p.z);
      m.root.position.set(p.x, p.y, p.z);
      m.root.rotation.y = p.yaw;
      const greeting = g.say?.who === p.id;
      let pose = p.speed > 0.15 && p.pose !== 'push' ? stridePose(p.stride, p.speed, m.P) : poseFor(p.pose, t + i, m.P);
      if (p.pose === 'push' && p.speed > 0.1) pose = { ...stridePose(p.stride, p.speed, m.P), ...poseFor('push', t, m.P) };
      if ((greeting || (talking && g.talk.said === 0)) && !['sit', 'push', 'crouch'].includes(p.pose)) pose = { ...pose, ...poseFor('wave', t, m.P) };
      if (p.pose === 'hop') m.root.position.y = Math.abs(Math.sin(t * 5)) * 0.14;
      m.set(pose, 1 - Math.exp(-dt * 11));
      m.face((greeting || talking) && Math.sin(t * 13) > 0 ? 'open' : p.pose === 'dance' ? 'open' : 'smile', dt);
      if (n.cart) {
        cart.position.set(p.x + Math.sin(p.yaw) * 0.95, 0, p.z + Math.cos(p.yaw) * 0.95);
        cart.rotation.y = p.yaw;
      }
    });
    cart.visible = people.at(-1).m.root.visible && !g.party;

    // Animals
    const feeding = c.act?.id === 'ducks';
    ducks.forEach((d, i) => {
      const a = t * (0.1 + i * 0.012) + i * 1.3;
      const lead = i > 2 ? a - (i - 2) * 0.16 : a;
      const [x, z] = feeding ? [-42 + (i % 3) * 0.55 - 0.3, 8.3 - Math.floor(i / 3) * 0.55] : [POND.x + Math.cos(lead) * 3.1, POND.z - 0.6 + Math.sin(lead) * 2.1];
      const [mx, mz] = [x - d.position.x, z - d.position.z];
      const k1 = 1 - Math.exp(-dt * 1.6);
      if (Math.hypot(mx, mz) > 12) d.position.set(x, 0, z);
      else d.position.set(d.position.x + mx * k1, 0.02 + Math.sin(t * 2 + i) * 0.012, d.position.z + mz * k1);
      if (Math.hypot(mx, mz) > 0.06) d.rotation.y = Math.atan2(mx, mz);
      d.rotation.x = feeding ? Math.max(0, Math.sin(t * 5 + i)) * 0.5 : 0;
    });
    hens.forEach((h, i) => {
      const s = t * 0.13 + i * 2.1;
      const go = Math.max(0, Math.sin(t * 0.5 + i * 2)) > 0.4;
      h.position.set(45.4 + Math.sin(s) * 1.2, go ? Math.abs(Math.sin(t * 9)) * 0.02 : 0, 10.8 + Math.cos(s * 1.4) * 1.1);
      h.rotation.y = Math.atan2(Math.cos(s) * 1.2, -Math.sin(s * 1.4) * 1.5);
      h.rotation.x = go ? 0 : Math.max(0, Math.sin(t * 6 + i)) * 0.5;
    });
    cat.position.set(g.cat.x, 0, g.cat.z);
    cat.rotation.y = g.cat.happy ? Math.atan2(c.x - g.cat.x, c.z - g.cat.z) : g.cat.yaw;
    tail.rotation.z = Math.sin(t * (g.cat.happy ? 6 : 1.7)) * 0.5;

    // Playground
    const act = c.act;
    if (act?.id === 'merry') turn = spin(act.total);
    merry.rotation.y = turn;
    plank.rotation.z = act?.id === 'seesaw' ? seesaw(act.total) : plank.rotation.z + (-0.26 - plank.rotation.z) * ease;
    const holding = g.mini?.kind === 'hoop' && !g.shot && !g.mini.rest;
    const joy = g.people.find((p) => p.id === 'joy');
    const joyPlays = joy.out && joy.pose === 'ready' && !joy.speed;
    ball.visible = holding || !!g.shot || joyPlays || g.mini?.kind === 'hoop';
    if (g.shot) ball.position.set(...shotAt(g.shot));
    else if (holding) {
      kid.hands[0].getWorldPosition(v);
      ball.position.copy(kid.hands[1].getWorldPosition(w).add(v).multiplyScalar(0.5));
    } else if (joyPlays) ball.position.set(joy.x + 0.3 + Math.sin(joy.yaw) * 0.35, 0.13 + Math.abs(Math.sin(t * 4.5)) * 0.72, joy.z + Math.cos(joy.yaw) * 0.35);
    ball.rotation.x -= dt * 5;

    // Rope, race ring, treasure and the clay pot
    const skipping = g.mini?.kind === 'rope';
    rope.rotation.x = skipping ? g.mini.x * PI * 2 : 2.2;
    gate.visible = !!g.race;
    if (g.race) {
      const [x, z] = RACE[g.race.i];
      const [px, pz] = g.race.i ? RACE[g.race.i - 1] : RACE_START;
      gate.position.set(x, Math.sin(t * 4) * 0.05, z);
      gate.rotation.y = Math.atan2(x - px, z - pz);
    }
    mound.visible = !g.treasure.found && Math.hypot(g.treasure.x - at.x, g.treasure.z - at.z) < 24;
    mound.position.set(g.treasure.x, 0, g.treasure.z);
    chest.visible = g.treasure.found;
    chest.position.set(g.treasure.x, -0.03, g.treasure.z);
    potPole.visible = isFiesta(g.day);
    pot.visible = potPole.visible && !g.potBroken;
    const hitting = g.mini?.kind === 'pot';
    pot.rotation.z = Math.sin(t * (hitting ? 13 : 1.6)) * (hitting ? 0.06 + g.mini.rest * 0.6 : 0.06);
    stick.visible = hitting;
    if (hitting) {
      kid.hands[1].getWorldPosition(stick.position);
      stick.rotation.set(-0.6 + Math.sin(Math.min(1, g.mini.rest / 0.45) * PI) * 1.2, c.yaw, 0, 'YXZ');
    }

    // Kalabaw walks his lap, or stands and chews
    const lap = act?.id === 'carabao' ? act.total : 0;
    const [bx, bz, byaw] = carabaoAt(lap);
    carabao.position.set(bx, lap ? Math.abs(Math.sin(t * 2.5)) * 0.02 : 0, bz);
    carabao.rotation.y = byaw;
    cowLegs.forEach((l, i) => (l.rotation.x = lap ? Math.sin(t * 4 + (i === 0 || i === 3 ? 0 : PI)) * 0.42 : 0));
    cowHead.rotation.set(lap ? Math.sin(t * 2) * 0.06 : 0.25 + Math.sin(t * 0.7) * 0.2, Math.sin(t * 0.5) * 0.2, 0);

    rug.visible = !!g.owned.rug;
    lights.visible = !!g.owned.lights;
    tank.visible = !!g.owned.tank;
    pets.forEach(([id, m], i) => {
      m.visible = !!g.owned.tank && g.fish[id] > 0;
      m.position.set(-4.8 + Math.sin(t * (0.5 + i * 0.13) + i * 2) * 0.17, 1.1 + i * 0.06, -4.6 + Math.cos(t * 0.7 + i) * 0.06);
      m.rotation.y = Math.cos(t * (0.5 + i * 0.13) + i * 2) > 0 ? 0 : PI;
    });
    const shine = live && g.wet > 0.15 && g.rain < 0.6 && g.hour < 17.8 ? (1 - g.rain) * Math.min(1, g.wet * 1.6) * 0.34 : 0;
    bow.visible = shine > 0.01;
    bow.position.set(at.x + 12, -9, -95);
    BOW.forEach((m) => (m.opacity = shine));
    for (const b of birds) {
      const close = Math.hypot(b.x - c.x, b.z - c.z) < 3 || g.cars.some((q) => Math.abs(q.x - b.x) < 4 && Math.abs(q.z - b.z) < 2.6);
      if (close && b.away <= 0) {
        b.away = 9 + b.i * 0.4;
        b.a = Math.atan2(b.x - c.x, b.z - c.z) + Math.sin(b.i) * 0.6;
      }
      b.away = Math.max(0, b.away - dt);
      const out = Math.min(1, b.away > 5 ? (9 + b.i * 0.4 - b.away) / 2.4 : b.away / 3);
      b.m.visible = night < 0.4 && g.rain < 0.3 && out < 0.98;
      b.m.position.set(b.x + Math.sin(b.a) * out * 15, out * 8 + (out ? 0 : Math.max(0, Math.sin(t * 7 + b.i * 2)) * 0.03), b.z + Math.cos(b.a) * out * 15);
      b.m.rotation.set(out ? -0.3 : Math.max(0, Math.sin(t * 4 + b.i * 3)) * 0.7, out ? b.a + (b.away < 5 ? PI : 0) : b.i * 2.1, out ? Math.sin(t * 40) * 0.5 : 0, 'YXZ');
    }

    dust.visible = !g.washed;
    eggs.forEach((m, i) => (m.visible = i < g.eggs));
    blooms.forEach((m, i) => (m.visible = i < g.flowers));
    bunting.visible = isFiesta(g.day);
    glow.visible = night > 0.3;
    pools.visible = night > 0.05;
    pools.material.opacity = night * 0.55;
    for (const car of g.cars) {
      const m = cars[car.kind];
      m.visible = !car.wait || car.wait <= 0;
      m.position.set(car.x, Math.abs(Math.sin(t * 9)) * 0.03 * Math.min(1, car.v), car.z);
      m.rotation.y = car.dir > 0 ? 0 : PI;
    }

    // Things in the child's hands
    bike.visible = !!g.owned.bike && live;
    if (g.riding) bike.position.set(c.x, c.y, c.z);
    else bike.position.set(g.bike.x, 0, g.bike.z);
    bike.rotation.set(0, g.riding ? c.yaw + (c.trick || 0) * PI * 2 : g.bike.yaw, g.riding ? 0 : -0.16);
    if (g.riding && !c.ground) bike.rotation.x = -Math.max(-0.4, Math.min(0.4, c.vy * 0.08));
    bike.rotation.order = 'YXZ';
    if (painted !== g.paint) {
      painted = g.paint;
      if (frame) disposeShapes(frame);
      frame = bikeFrame(PAINTS[g.paint]);
    }
    streamers.visible = !!g.owned.streamers;
    puppy.visible = !!g.owned.basket;
    const free = live && !g.riding && g.screen !== 'dress';
    const hand = kid.hands[1].getWorldPosition(w);
    net.visible = free && g.tool === 'net' && (!act || act.id === 'net');
    net.position.copy(hand);
    net.rotation.set(act?.id === 'net' ? -1.1 + Math.min(1, act.t * 3.4) * 1.9 : -1.15, c.yaw, 0, 'YXZ');
    wand.visible = free && g.tool === 'wand' && (!act || act.id === 'wand');
    wand.position.copy(hand);
    wand.rotation.y = c.yaw;
    for (const [id, m] of Object.entries(treats)) {
      m.visible = act?.food === id;
      if (m.visible) m.position.copy(hand);
    }
    const fishing = g.mini?.kind === 'fish';
    rod.visible = bob.visible = fishing;
    if (fishing) {
      rod.position.copy(hand);
      rod.rotation.y = c.yaw;
      bob.position.set(c.x, g.mini.state === 'bite' ? -0.04 + Math.sin(t * 30) * 0.05 : 0.07 + Math.sin(t * 2) * 0.015, c.z - 1.75);
      v.set(0, 0.8, 1.35).applyAxisAngle(o.up, c.yaw).add(rod.position);
    }
    fishLine(fishing, v, bob.position);

    const flying = free && g.tool === 'kite' && !act && live;
    wasLift += ((Math.min(1, (c.speed || 0) / 3) - wasLift) * dt) / 0.9;
    kite.visible = flying;
    ribbon.forEach((m) => (m.visible = flying));
    if (flying) {
      // Kept ahead of the camera, so it is always in the picture.
      const [s, q] = [Math.sin(g.cam.yaw), Math.cos(g.cam.yaw)];
      const swayX = Math.sin(t * 1.3) * 0.4 + 1.4;
      v.set(c.x - s * 3.6 + q * swayX, c.y + 1.15 + wasLift * 1.55 + Math.sin(t * 2.1) * 0.12, c.z - q * 3.6 - s * swayX);
      kite.position.lerp(v, kite.position.distanceTo(v) > 8 ? 1 : 1 - Math.exp(-dt * 4));
      kite.rotation.set(-0.3, g.cam.yaw, Math.sin(t * 1.7) * 0.22, 'YXZ');
      ribbon.forEach((m, i) => {
        m.position.set(kite.position.x + Math.sin(t * 5 - i) * 0.09, kite.position.y - 0.55 - i * 0.2, kite.position.z);
        m.rotation.set(0, g.cam.yaw, Math.sin(t * 5 - i) * 0.6);
      });
    }
    kiteLine(flying, hand, kite.position);
    const left = kid.hands[0].getWorldPosition(v);
    balloon.visible = g.balloon && live;
    if (balloon.visible) {
      w.set(left.x + Math.sin(t * 1.4) * 0.07, Math.max(left.y, c.y + 0.5) + 0.95, left.z - 0.05 + Math.cos(t * 1.1) * 0.05);
      balloon.position.lerp(w, balloon.position.distanceTo(w) > 5 ? 1 : 1 - Math.exp(-dt * 7));
    }
    balloonLine(balloon.visible, left, { x: balloon.position.x, y: balloon.position.y - 0.25, z: balloon.position.z });

    g.bugs.forEach((b, i) => {
      const flap = Math.sin(t * 17 + i * 3) * 1.05;
      const night5 = b.kind === 5;
      const size = b.gone || !live ? 0 : night5 ? 0.3 + Math.max(0, Math.sin(t * 2.2 + i * 2)) * 0.55 : 1;
      for (const s of [0, 1]) {
        o.position.set(b.x, b.y, b.z);
        o.rotation.set(-0.9, t * 0.7 + i + s * PI, night5 ? 0 : flap, 'YXZ');
        o.scale.setScalar(size);
        o.updateMatrix();
        wings.setMatrixAt(i * 2 + s, o.matrix);
        wings.setColorAt(i * 2 + s, tint.set(BUGS[b.kind].color));
      }
    });
    wings.count = g.bugs.length * 2;
    wings.instanceMatrix.needsUpdate = true;
    if (wings.instanceColor) wings.instanceColor.needsUpdate = true;
  }
  /** The street lamp closest to a place, for the one real light they share. */
  const lampNear = (x) => LAMPS.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  return { update, lampNear };
}
