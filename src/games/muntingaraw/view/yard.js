import * as THREE from 'three';
import { BUBBLER, FENCES, FURNITURE, HOUSE, PUDDLES, RAMPS, SWING, TOWN, TOWN_BOXES, TRAMPOLINE, YARD, inPond } from '../layout.js';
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

export function makeYard(scene) {
  const root = new THREE.Group();
  scene.add(root);
  let k = new Kit();
  // Ground, street and paths. Tops sit a hair apart so they don't flicker.
  k.box(320, 0.4, 260, '#7cbf57', 5, -0.42, 4, { r: 0.01 });
  k.box(320, 0.4, 6.4, '#8b8c95', 1, -0.402, 21.8, { r: 0.01 });
  for (const z of [18, 25.6]) k.box(320, 0.4, 1.3, '#d9d2c3', 1, -0.395, z, { r: 0.01 });
  for (let i = -34; i < 36; i++) k.box(1.5, 0.02, 0.16, '#fff4c9', i * 4, -0.009, 21.8, { r: 0.004 });
  for (let i = 0; i < 9; i++) k.cyl(0.52 + rnd() * 0.1, 0.56, 0.03, i % 2 ? '#e2cda4' : '#d6bd90', 1.05 + (i % 2 ? 0.1 : -0.1), -0.02, 6.6 + i * 1.22, { seg: 9, rot: [0, i, 0] });
  for (let i = 0; i < 3; i++) k.cyl(0.48, 0.5, 0.03, '#e2cda4', 8.9 + i * 0.75, -0.02, 1.4 - i * 1.1, { seg: 9 });
  for (const [x, z, n, dx, dz] of [[-25, 10.8, 8, 0, 0.95], [-33.4, 11.8, 7, 0, 0.95], [26, 16.2, 2, 0, 0.9], [51.5, 10.8, 8, 0, 0.95], [42.9, 11.6, 7, 0.1, 0.95], [-19.3, 14.6, 4, 0, 0.9], [-16.6, 14.2, 2, -0.9, 0], [18.4, 12.8, 2, 0.9, 0.2]]) {
    for (let i = 0; i < n; i++) k.cyl(0.46 + rnd() * 0.08, 0.5, 0.03, i % 2 ? '#e2cda4' : '#d6bd90', x + dx * i, -0.02, z + dz * i, { seg: 9, rot: [0, i, 0] });
  }
  for (const x of [1.05, 26, -33.4]) for (let i = 0; i < 7; i++) k.box(1.7, 0.02, 0.45, '#fff4c9', x, -0.008, 19.1 + i * 0.9, { r: 0.004 });
  k.box(2.2, 0.04, 1, '#d6bd90', 1.05, -0.03, 6.05, { r: 0.015 });

  // Picket fence with a gate, and hedges along the back
  const fence = (x0, z0, x1, z1) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.32);
    const yaw = Math.atan2(x1 - x0, z1 - z0) + PI / 2;
    for (let i = 0; i <= n; i++) k.box(0.17, 0.82, 0.05, WHITE, x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n, { rot: [0, yaw, 0], r: 0.02 });
    for (const y of [0.22, 0.56]) k.box(Math.hypot(x1 - x0, z1 - z0), 0.08, 0.04, '#eadfc8', (x0 + x1) / 2, y, (z0 + z1) / 2, { rot: [0, yaw, 0], r: 0.015 });
  };
  const { z0, z1 } = YARD;
  for (const f of FENCES) fence(...f);
  for (const x of [0.2, 1.9]) k.box(0.2, 1.15, 0.2, WHITE, x, 0, z1).ball(0.14, RED, x, 1.22, z1, { mat: 'shiny' });
  // The gate stands open.
  for (let i = 0; i < 5; i++) k.box(0.05, 0.85, 0.2, SUN, 0.32, 0.05, z1 - 0.25 - i * 0.29, { r: 0.02 });
  for (const y of [0.3, 0.65]) k.box(0.06, 0.08, 1.4, RED, 0.36, y, z1 - 0.8);
  for (let i = 0; i < 76; i++) k.ball(0.85, i % 2 ? '#3f9a4d' : '#4cab57', TOWN.x0 - 1 + i * 1.43, 0.5, z0 - 0.35, { scale: [1.05, 0.95, 0.75], seg: 12 });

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
    !(x > HOUSE.x0 - 0.4 && x < HOUSE.x1 + 0.4 && z > HOUSE.z0 - 0.4 && z < HOUSE.z1 + 0.5) && !(Math.abs(x - 1.05) < 1 && z > 5) && !(x > 4.8 && x < 7.6 && z > 7.8 && z < 10.6) && !(x > 10.4 && x < 13.8 && z > -3.4 && z < 0.3) && !(z > 17.1 && z < 26.4) && !(x > 19.2 && x < 34 && z > 3.2 && z < 16.8) && !inPond(x, z, 1.15) && !RAMPS.some(([a, b]) => Math.hypot(x - a, z - b) < 2.6) &&
    !TOWN_BOXES.some((b) => x > b.x0 - 0.2 && x < b.x1 + 0.2 && z > b.z0 - 0.2 && z < b.z1 + 0.2);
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
  // In three patches, so the ones out of view cost nothing.
  for (const [x0, x1, n] of [[-52, -16, 2600], [-16, 19, 2900], [19, 62, 2900]]) scatter(blade, plain, n, (o, i, x, z) => {
    o.position.set(x, -0.03, z);
    o.rotation.set((rnd() - 0.5) * 0.7, rnd() * 6, (rnd() - 0.5) * 0.7);
    o.scale.setScalar(0.6 + rnd() * 0.75);
    o.userData.color = ['#6cb14b', '#86ca5e', '#74bb50', '#95d16a'][i % 4];
  }, { x0, x1, z0: -13, z1: 30 });
  const petal = new THREE.SphereGeometry(0.05, 8, 6);
  scatter(petal, plain, 620, (o, i, x, z) => {
    o.position.set(x, 0.11, z);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, 0.55, 1).multiplyScalar(0.8 + rnd() * 0.6);
    o.userData.color = ['#ffffff', SUN, '#ee7fae', '#b795ec'][i % 4];
  }, { ...TOWN, z1: YARD.z1 });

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
  }
  return { update };
}
