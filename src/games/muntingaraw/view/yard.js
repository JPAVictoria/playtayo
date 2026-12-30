import * as THREE from 'three';
import { BUBBLER, FURNITURE, HOUSE, PUDDLES, SWING, TRAMPOLINE, YARD } from '../layout.js';
import { BUBBLES_AT, TRAMPOLINE_AT } from '../constants.js';
import { Kit } from './shapes.js';

const PI = Math.PI;
const F = Object.fromEntries(FURNITURE.map((b) => [b.id, b]));
const RED = '#e4432f';
const SUN = '#ffb81f';
const GREEN = '#3c9d4e';
const BLUE = '#2f7fd6';
const BARK = '#8a5a3a';
const WHITE = '#fff8ea';

// Fixed "random" numbers, so the yard is always the same yard.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function tree(k, x, z, s, a, b) {
  k.cyl(0.13 * s, 0.2 * s, 1.5 * s, BARK, x, 0, z, { seg: 10 });
  for (let i = 0; i < 6; i++) k.ball((0.62 + rnd() * 0.3) * s, i % 2 ? a : b, x + Math.sin(i * 1.1) * 0.5 * s, (1.8 + (i % 3) * 0.45) * s, z + Math.cos(i * 1.1) * 0.5 * s, { seg: 14 });
}

function neighbor(k, x, z, yaw, wall, roof, w = 7, h = 2.9) {
  // Built facing +z, then turned.
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const p = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  const put = (bw, bh, bd, col, a, y, b, o = {}) => k.box(bw, bh, bd, col, p(a, b)[0], y, p(a, b)[1], { ...o, rot: [0, yaw, 0] });
  put(w, h, 5, wall, 0, 0, 0);
  for (const q of [-1, 1]) {
    const e = new THREE.Euler(q * 0.5, 0, 0);
    const m = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)).multiply(new THREE.Quaternion().setFromEuler(e)));
    const [rx, rz] = p(0, q * 1.5);
    k.box(w + 0.8, 0.2, 3.7, roof, rx, h + 0.6, rz, { rot: [m.x, m.y, m.z], r: 0.08 });
  }
  put(1, 2, 0.12, RED, 0, 0, 2.5);
  for (const q of [-1, 1]) {
    put(1.35, 1.25, 0.1, WHITE, q * w * 0.31, 1, 2.5);
    put(1.12, 1.02, 0.12, '#9fd3ea', q * w * 0.31, 1.11, 2.51, { mat: 'shiny' });
  }
}

export function makeYard(scene) {
  const root = new THREE.Group();
  scene.add(root);
  let k = new Kit();
  // Ground, street and paths. Tops sit a hair apart so they don't flicker.
  k.box(170, 0.4, 170, '#7cbf57', 1, -0.42, 4, { r: 0.01 });
  k.box(170, 0.4, 6.4, '#8b8c95', 1, -0.402, 21.8, { r: 0.01 });
  for (const z of [18, 25.6]) k.box(170, 0.4, 1.3, '#d9d2c3', 1, -0.395, z, { r: 0.01 });
  for (let i = -20; i < 21; i++) k.box(1.5, 0.02, 0.16, '#fff4c9', i * 4, -0.009, 21.8, { r: 0.004 });
  for (let i = 0; i < 9; i++) k.cyl(0.52 + rnd() * 0.1, 0.56, 0.03, i % 2 ? '#e2cda4' : '#d6bd90', 1.05 + (i % 2 ? 0.1 : -0.1), -0.02, 6.6 + i * 1.22, { seg: 9, rot: [0, i, 0] });
  for (let i = 0; i < 3; i++) k.cyl(0.48, 0.5, 0.03, '#e2cda4', 8.9 + i * 0.75, -0.02, 1.4 - i * 1.1, { seg: 9 });
  k.box(2.2, 0.04, 1, '#d6bd90', 1.05, -0.03, 6.05, { r: 0.015 });

  // Picket fence with a gate, and hedges along the back
  const fence = (x0, z0, x1, z1) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.32);
    const yaw = Math.atan2(x1 - x0, z1 - z0) + PI / 2;
    for (let i = 0; i <= n; i++) k.box(0.17, 0.82, 0.05, WHITE, x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n, { rot: [0, yaw, 0], r: 0.02 });
    for (const y of [0.22, 0.56]) k.box(Math.hypot(x1 - x0, z1 - z0), 0.08, 0.04, '#eadfc8', (x0 + x1) / 2, y, (z0 + z1) / 2, { rot: [0, yaw, 0], r: 0.015 });
  };
  const { x0, x1, z0, z1 } = YARD;
  fence(x0, z1, 0.3, z1);
  fence(1.8, z1, x1, z1);
  fence(x0, z0, x0, z1);
  fence(x1, z0, x1, z1);
  for (const x of [0.2, 1.9]) k.box(0.2, 1.15, 0.2, WHITE, x, 0, z1).ball(0.14, RED, x, 1.22, z1, { mat: 'shiny' });
  for (let i = 0; i < 5; i++) k.box(0.2, 0.85, 0.05, SUN, 0.42 + i * 0.315, 0.05, z1, { r: 0.02 });
  k.box(1.5, 0.08, 0.06, RED, 1.05, 0.3, z1 + 0.03).box(1.5, 0.08, 0.06, RED, 1.05, 0.65, z1 + 0.03);
  for (let i = 0; i < 24; i++) k.ball(0.85, i % 2 ? '#3f9a4d' : '#4cab57', x0 + 0.7 + i * 1.43, 0.5, z0 - 0.35, { scale: [1.05, 0.95, 0.75], seg: 12 });

  // Neighbours and street trees
  [[-17, 33, PI, '#f4a18a', '#6a5bb0'], [-6, 34, PI, '#ffe09a', '#3f8f9b'], [5, 33.5, PI, '#a8d6f0', '#d9583b'], [16.5, 34, PI, '#c9e4a5', '#b5442a'], [-28, 34, PI, '#a8d6f0', '#d9583b'], [28, 33.5, PI, '#f7c1d5', '#3f8f9b'],
    [-11, -25, 0, '#ffe09a', '#d9583b'], [1.5, -26, 0, '#f7c1d5', '#6a5bb0'], [14, -25, 0, '#a8d6f0', '#b5442a'], [-35, 2, PI / 2, '#c9e4a5', '#6a5bb0'], [-35, -13, PI / 2, '#f4a18a', '#3f8f9b'], [37, 1, -PI / 2, '#ffe09a', '#3f8f9b'], [37, 14, -PI / 2, '#f4a18a', '#6a5bb0'],
  ].forEach((n) => neighbor(k, ...n));
  for (let i = 0; i < 11; i++) tree(k, -34 + i * 7, 27.6 + (i % 2) * 0.6, 1.1 + rnd() * 0.4, '#4aa556', '#63b75c');
  for (let i = 0; i < 9; i++) tree(k, -28 + i * 7.3, -15 - (i % 3) * 1.6, 1.4 + rnd() * 0.7, '#3f9a4d', '#5cb15a');
  for (let i = 0; i < 5; i++) for (const x of [-23, 25]) tree(k, x + (i % 2) * 2, -8 + i * 6, 1.3 + rnd() * 0.6, '#4aa556', '#7abf55');

  // Sandbox
  k.box(2.3, 0.05, 2.4, '#f0cf8c', 6.2, 0, 9.2, { mat: 'cloth' });
  k.slab(F.rimN, 0, 0.2, RED).slab(F.rimS, 0, 0.2, RED).slab(F.rimW, 0, 0.2, SUN).slab(F.rimE, 0, 0.2, SUN);
  k.cyl(0.13, 0.1, 0.2, BLUE, 7, 0.05, 8.5).ring(0.12, 0.012, WHITE, 7, 0.26, 8.5, { arc: PI });
  k.pill(0.018, 0.22, WHITE, 5.4, 0.09, 8.5, { rot: [PI / 2, 0, 0.6] }).box(0.12, 0.03, 0.16, GREEN, 5.5, 0.07, 8.36, { rot: [0, 0.6, 0] });
  // Garden beds
  for (const b of [F.bedA, F.bedB]) k.slab(b, 0, 0.26, '#b5753f').slab(b, 0.2, 0.3, '#5d3d2a', { inset: 0.08, mat: 'cloth' });
  k.cyl(0.15, 0.17, 0.26, GREEN, 13.95, 0, -1.55).pill(0.025, 0.26, GREEN, 13.72, 0.2, -1.55, { rot: [0, 0, 0.9] }).ring(0.1, 0.02, GREEN, 14.12, 0.17, -1.55);
  // Dog house and bowl
  let b = F.doghouse;
  k.slab(b, 0, 0.72, '#ffcf6a').box(1.62, 0.09, 0.98, RED, 13.3, 0.86, 6.5, { rot: [-0.62, 0, 0] }).box(1.62, 0.09, 0.98, RED, 13.3, 0.86, 7.2, { rot: [0.62, 0, 0] });
  k.box(0.06, 0.5, 0.56, '#5d3d2a', 12.59, 0, 6.85, { r: 0.02 });
  k.cyl(0.17, 0.2, 0.09, BLUE, 11.7, 0, 7.6, { mat: 'shiny' });
  // Clothesline behind the house
  for (const p of [F.postA, F.postB]) k.slab(p, 0, 2, BARK).box(0.06, 0.06, 0.8, BARK, (p.x0 + p.x1) / 2, 1.86, -7.2);
  k.pill(0.008, 7, WHITE, 0.5, 1.92, -7.2, { rot: [0, 0, PI / 2] });
  [[-2, 0.7, 0.8, BLUE], [-0.9, 0.5, 0.55, SUN], [0.1, 1, 1.05, WHITE], [1.4, 0.55, 0.6, RED], [2.5, 0.9, 0.85, '#ee7fae']].forEach(([x, w, h, col]) => k.box(w, h, 0.03, col, x + 0.2, 1.93 - h, -7.2, { r: 0.012, mat: 'cloth' }));
  // Flower pots by the door, and a mailbox
  for (const p of [F.potA, F.potB]) {
    const [x, z] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2];
    k.cyl(0.21, 0.15, 0.34, '#d9583b', x, 0, z);
    for (let i = 0; i < 8; i++) k.ball(0.09, [SUN, '#ee7fae', RED, GREEN][i % 4], x + Math.sin(i * 2.4) * 0.14, 0.42 + (i % 3) * 0.06, z + Math.cos(i * 2.4) * 0.14, { seg: 10 });
  }
  k.box(0.09, 0.9, 0.09, BARK, 2.6, 0, 16.6).box(0.3, 0.24, 0.42, BLUE, 2.6, 0.88, 16.6, { r: 0.08 });
  // The mango tree's trunk and the branch that holds the swing
  k.cyl(0.3, 0.46, 3.9, BARK, -9.52, 0, 11, { seg: 14 });
  k.pill(0.13, 2.9, BARK, -7.9, SWING.top + 0.08, 11, { rot: [0, 0, PI / 2 - 0.06] });
  k.pill(0.14, 1.8, BARK, -10.4, 3.9, 11.4, { rot: [0.35, 0, 0.8] }).pill(0.14, 1.7, BARK, -9.2, 4.1, 10.2, { rot: [-0.7, 0, -0.2] });
  root.add(k.build());

  // The canopy fades when it would hide the child.
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4;
    const r = Math.sqrt(i / 24) * 2.7;
    k.ball(1.05 + rnd() * 0.45, ['#3b8f49', '#4aa556', '#57b35c'][i % 3], -9.5 + Math.cos(a) * r, 5.3 + (1 - r / 2.7) * 1.3 + rnd() * 0.4, 11 + Math.sin(a) * r, { seg: 16, scale: [1, 0.8, 1] });
  }
  for (let i = 0; i < 16; i++) k.ball(0.11, i % 3 ? '#ffb52b' : '#e8902c', -9.5 + Math.cos(i * 2.4) * (1.5 + (i % 4) * 0.5), 4.32 + (i % 3) * 0.12, 11 + Math.sin(i * 2.4) * (1.5 + (i % 4) * 0.5), { scale: [0.85, 1.25, 0.8], seg: 12 });
  const canopy = k.build();
  const leaf = canopy.children[0].material.clone();
  leaf.onBeforeCompile = canopy.children[0].material.onBeforeCompile;
  leaf.transparent = true;
  canopy.children[0].material = leaf;
  root.add(canopy);

  // Swing: hangs from its own pivot
  const swing = new THREE.Group();
  swing.position.set(SWING.x, SWING.top, SWING.z);
  for (const s of [-1, 1]) k.cyl(0.014, 0.014, SWING.len, '#e9d9b0', s * 0.24, -SWING.len, 0, { seg: 8 });
  k.box(0.58, 0.05, 0.26, RED, 0, -SWING.len - 0.03, 0, { r: 0.02 });
  swing.add(k.build());
  root.add(swing);

  // Trampoline and bubble machine, earned with stars
  const [tx, tz] = [(TRAMPOLINE.x0 + TRAMPOLINE.x1) / 2, (TRAMPOLINE.z0 + TRAMPOLINE.z1) / 2];
  k.cyl(1.05, 1.05, 0.03, '#2b2f55', tx, 0.42, tz, { seg: 40 }).ring(1.13, 0.1, BLUE, tx, 0.42, tz, { rot: [PI / 2, 0, 0], mat: 'cloth' });
  for (let i = 0; i < 6; i++) k.cyl(0.035, 0.035, 0.42, SUN, tx + Math.cos(i * 1.047) * 1.1, 0, tz + Math.sin(i * 1.047) * 1.1, { seg: 10 });
  const trampoline = k.build();
  k.box(0.42, 0.34, 0.34, '#7b55c7', BUBBLER[0], 0, BUBBLER[1], { r: 0.09 }).cyl(0.13, 0.09, 0.14, SUN, BUBBLER[0], 0.33, BUBBLER[1]).ball(0.05, RED, BUBBLER[0] + 0.1, 0.2, BUBBLER[1] + 0.17, { seg: 10 });
  const bubbler = k.build();
  root.add(trampoline, bubbler);

  // Sandcastle in three stages; tomato plants in five
  const stage = (make) => {
    make(k);
    const g = k.build();
    root.add(g);
    return g;
  };
  const SAND = '#e6bf74';
  const castle = [
    stage((q) => q.cyl(0.36, 0.44, 0.24, SAND, 6.45, 0.05, 9.1, { mat: 'cloth' })),
    stage((q) => [-1, 1].forEach((s) => q.cyl(0.13, 0.16, 0.42, SAND, 6.45 + s * 0.34, 0.05, 9.25, { mat: 'cloth' }).add(new THREE.ConeGeometry(0.16, 0.2, 14), SAND, { at: [6.45 + s * 0.34, 0.57, 9.25], mat: 'cloth' }))),
    stage((q) => q.cyl(0.17, 0.22, 0.4, SAND, 6.45, 0.28, 9.05, { mat: 'cloth' }).cyl(0.01, 0.01, 0.34, BARK, 6.45, 0.66, 9.05, { seg: 6 }).box(0.17, 0.1, 0.012, RED, 6.54, 0.9, 9.05, { r: 0.005 })),
  ];
  const plants = [1, 2, 3, 4, 5].map((n) =>
    stage((q) => {
      for (const z of [-2.7, -0.4]) {
        for (let i = 0; i < 5; i++) {
          const x = 11 + i * 0.55;
          const h = n * 0.14;
          q.cyl(0.014, 0.02, h, '#3b8f49', x, 0.28, z, { seg: 6 });
          for (let j = 0; j < n * 2; j++) q.ball(0.07 + n * 0.01, j % 2 ? '#4aa556' : '#63b75c', x + Math.sin(j * 2.4 + i) * 0.09, 0.32 + (j / (n * 2)) * h, z + Math.cos(j * 2.4 + i) * 0.09, { scale: [1.2, 0.35, 0.8], rot: [0.3, j * 2.4, 0.3], seg: 8 });
          if (n > 3) for (let j = 0; j < n - 2; j++) q.ball(0.055, n === 5 ? RED : '#c5d054', x + Math.sin(j * 2.1) * 0.1, 0.42 + j * 0.13, z + 0.1, { seg: 10, mat: 'shiny' });
        }
      }
    }),
  );

  const puddleMat = new THREE.MeshStandardMaterial({ color: '#7fb3cf', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.8 });
  const puddles = PUDDLES.map(([x, z, r], n) => {
    const pts = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * PI * 2;
      const q = r * (0.86 + Math.sin(a * 3 + n) * 0.1 + Math.sin(a * 2 + n * 2) * 0.08);
      return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q);
    });
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(new THREE.SplineCurve([...pts, pts[0]]).getPoints(50))), puddleMat);
    m.rotation.x = -PI / 2;
    m.position.set(x, 0.022, z);
    m.receiveShadow = true;
    root.add(m);
    return m;
  });

  // Grass and flowers, scattered where nothing else is
  const free = (x, z) =>
    !(x > HOUSE.x0 - 0.4 && x < HOUSE.x1 + 0.4 && z > HOUSE.z0 - 0.4 && z < HOUSE.z1 + 0.5) && !(Math.abs(x - 1.05) < 1 && z > 5) && !(x > 4.8 && x < 7.6 && z > 7.8 && z < 10.6) && !(x > 10.4 && x < 13.8 && z > -3.4 && z < 0.3) && !(z > 17.1 && z < 26.4);
  const scatter = (geo, mat, n, paint, area) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    let i = 0;
    while (i < n) {
      const [x, z] = [area.x0 + rnd() * (area.x1 - area.x0), area.z0 + rnd() * (area.z1 - area.z0)];
      if (!free(x, z)) continue;
      paint(o, i, x, z);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(o.userData.color));
      i += 1;
    }
    m.receiveShadow = true;
    root.add(m);
  };
  const plain = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const blade = new THREE.ConeGeometry(0.035, 0.2, 4);
  blade.translate(0, 0.08, 0);
  const wide = { x0: -22, x1: 24, z0: -14, z1: 29 };
  scatter(blade, plain, 3600, (o, i, x, z) => {
    o.position.set(x, -0.03, z);
    o.rotation.set((rnd() - 0.5) * 0.7, rnd() * 6, (rnd() - 0.5) * 0.7);
    o.scale.setScalar(0.6 + rnd() * 0.75);
    o.userData.color = ['#6cb14b', '#86ca5e', '#74bb50', '#95d16a'][i % 4];
  }, wide);
  const petal = new THREE.SphereGeometry(0.05, 8, 6);
  scatter(petal, plain, 240, (o, i, x, z) => {
    o.position.set(x, 0.11, z);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, 0.55, 1).multiplyScalar(0.8 + rnd() * 0.6);
    o.userData.color = ['#ffffff', SUN, '#ee7fae', '#b795ec'][i % 4];
  }, { x0: YARD.x0, x1: YARD.x1, z0: YARD.z0, z1: YARD.z1 });

  // A jeepney goes by now and then.
  k.box(4.3, 0.75, 1.75, '#e4432f', 0, 0.5, 0, { r: 0.12, mat: 'shiny' }).box(3.1, 0.16, 1.8, SUN, -0.55, 1.95, 0, { r: 0.07 }).box(3.1, 0.12, 1.79, SUN, -0.55, 0.85, 0, { r: 0.03 });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(0.08, 0.85, 0.08, WHITE, -2 + i * 0.72, 1.15, s * 0.8);
  k.box(0.1, 0.65, 1.5, '#bfe3f5', 0.95, 1.25, 0, { rot: [0, 0, 0.2], mat: 'glass' }).box(1.15, 0.12, 1.5, BLUE, 1.6, 1.2, 0, { mat: 'shiny' }).box(0.1, 0.4, 1.1, '#c9ced6', 2.15, 0.62, 0, { mat: 'shiny' });
  for (const x of [-1.35, 1.45]) for (const s of [-1, 1]) k.cyl(0.38, 0.38, 0.25, '#2b2a33', x, 0.26, s * 0.82, { rot: [PI / 2, 0, 0], seg: 22 }).cyl(0.17, 0.17, 0.27, '#d9dde2', x, 0.25, s * 0.83, { rot: [PI / 2, 0, 0], mat: 'shiny' });
  for (const s of [-1, 1]) k.ball(0.12, '#fff3b8', 2.18, 0.82, s * 0.66, { mat: 'glow', seg: 12 });
  k.box(1.9, 0.22, 0.03, WHITE, -0.6, 1.92, 0.91, { r: 0.01 });
  const jeep = k.build();
  root.add(jeep);

  let fade = 1;
  function update(g, dt, t, cam, at) {
    const s = g.kid.swing;
    swing.rotation.x = s ? -s.a : Math.sin(t * 1.3) * 0.03;
    trampoline.visible = g.stars >= TRAMPOLINE_AT;
    bubbler.visible = g.stars >= BUBBLES_AT;
    castle.forEach((m, i) => (m.visible = i < g.castle));
    plants.forEach((m, i) => (m.visible = i + 1 === g.plants));
    puddles.forEach((m) => {
      m.visible = g.wet > 0.05;
      m.scale.setScalar(Math.max(0.01, g.wet));
    });
    // Is the canopy between the camera and the child, or right over them?
    const dx = at.x - cam.x;
    const dz = at.z - cam.z;
    const q = Math.min(1, Math.max(0, ((-9.5 - cam.x) * dx + (11 - cam.z) * dz) / (dx * dx + dz * dz || 1)));
    const hides = g.screen !== 'title' && Math.hypot(cam.x + dx * q + 9.5, cam.z + dz * q - 11) < 4.6;
    fade += ((hides ? 0.16 : 1) - fade) * (1 - Math.exp(-dt * 6));
    leaf.opacity = fade;
    leaf.depthWrite = fade > 0.9;
    const trip = (t % 42) / 13;
    jeep.visible = trip < 1;
    jeep.position.set(-62 + trip * 126, Math.abs(Math.sin(t * 9)) * 0.03, 23.2);
  }
  return { update };
}
