import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Animator, twist } from '../../hollowstag/view/animator.js';
import { Ragdoll } from '../../hollowstag/view/ragdoll.js';
import { Rig, elbow, sleeve } from './rig.js';
import { Parts, ball, block, plate, pod, turned } from './shapes.js';
import { camo, wear } from './skins.js';
import { buildGun } from './gun.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

/** Jacket and trousers. */
function uniform(fat = 1, armsOnly = false) {
  const out = [];
  const torso = [[0, 0.86, -0.012, 0.155, 0.115], [0, 0.95, -0.012, 0.172, 0.13], [0, 1.05, -0.008, 0.158, 0.118], [0, 1.18, 0, 0.168, 0.122], [0, 1.32, 0, 0.186, 0.128], [0, 1.43, -0.012, 0.172, 0.112], [0, 1.49, -0.018, 0.092, 0.088], [0, 1.55, -0.006, 0.066, 0.07]];
  const spine = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01'];
  const heights = [0.92, 1.05, 1.17, 1.32, 1.49];
  if (!armsOnly) out.push(sleeve(torso.map((p) => [p[0], p[1], p[2], p[3] * fat, p[4] * fat]), (t, p) => {
    let i = 0;
    while (i < 3 && p.y > heights[i + 1]) i++;
    return [B[spine[i]], B[spine[i + 1]], Math.max(0, Math.min(1, (p.y - heights[i]) / (heights[i + 1] - heights[i])))];
  }, { rows: 90, seg: 56, fold: (t) => 0.0035 + 0.006 * Math.exp(-(((t - 0.28) * 7) ** 2)) }));
  for (const [s, x] of [['l', 1], ['r', -1]]) {
    out.push(sleeve([[x * 0.09, 1.43, -0.045, 0.072, 0.082], [x * 0.17, 1.438, -0.062, 0.078, 0.08], [x * 0.26, 1.441, -0.066, 0.066, 0.068], [x * 0.38, 1.441, -0.069, 0.056, 0.058], [x * 0.47, 1.441, -0.07, 0.054, 0.057], [x * 0.58, 1.441, -0.068, 0.049, 0.052], [x * 0.69, 1.441, -0.066, 0.039, 0.041], [x * 0.725, 1.441, -0.065, 0.034, 0.036]].map((p) => [p[0], p[1], p[2], p[3] * fat, p[4] * fat]), (t, p) => {
      const d = Math.abs(p.x);
      if (d < 0.24) return [B[`clavicle_${s}`], B[`upperarm_${s}`], Math.max(0, Math.min(1, (d - 0.12) / 0.11))];
      return [B[`upperarm_${s}`], B[`lowerarm_${s}`], Math.max(0, Math.min(1, (d - 0.42) / 0.1))];
    }, { rows: 76, fold: (t) => 0.003 + 0.0065 * Math.exp(-(((t - 0.58) * 6) ** 2)) + 0.004 * Math.exp(-(((t - 0.95) * 9) ** 2)), seed: x * 2, up: v(0, 1, 0) }));
    if (!armsOnly) out.push(sleeve([[x * 0.082, 0.97, -0.01, 0.1, 0.12], [x * 0.092, 0.86, -0.004, 0.098, 0.108], [x * 0.093, 0.72, 0, 0.085, 0.092], [x * 0.09, 0.56, 0.002, 0.07, 0.077], [x * 0.09, 0.48, -0.004, 0.069, 0.074], [x * 0.09, 0.36, -0.018, 0.069, 0.076], [x * 0.09, 0.25, -0.026, 0.064, 0.068], [x * 0.09, 0.2, -0.03, 0.055, 0.058]].map((p) => [p[0], p[1], p[2], p[3] * fat, p[4] * fat]), (t, p) => {
      if (p.y > 0.8) return [B.pelvis, B[`thigh_${s}`], Math.max(0, Math.min(1, (0.99 - p.y) / 0.16))];
      return elbow(B[`thigh_${s}`], B[`calf_${s}`], 0, 1)((0.532 - p.y) / 0.09);
    }, { rows: 84, fold: (t) => 0.004 + 0.008 * Math.exp(-(((t - 0.57) * 6) ** 2)) + 0.007 * Math.exp(-(((t - 0.93) * 7) ** 2)), seed: x * 5 }));
  }
  return mergeGeometries(out);
}

// Fix a part to one joint.
const on = (bone) => (g, n) => {
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    si[i * 4] = B[bone];
    sw[i * 4] = 1;
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
};

/** Part of a sphere-like shell: for helmets. shape(u, w) bends each point. */
function shell(r, top, bottom, thick, shape) {
  const g = new THREE.SphereGeometry(1, 56, 40, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [a, b, c] = shape(x, y, z);
    p.setXYZ(i, a * r, b * r, c * r);
  }
  g.computeVertexNormals();
  return g;
}

/** Everything strapped on over the uniform, by kind of soldier. */
function kit(kind) {
  const p = new Parts();
  const heavy = kind === 'jugg';
  const NYL = { rifle: '#4a4d3f', breach: '#24272a', sniper: '#5d543c', jugg: '#2b2c27' }[kind];
  const HARD = { rifle: '#4d5145', breach: '#25282b', sniper: '#655b42', jugg: '#3a3b34' }[kind];
  const DARK = '#1b1c1c';
  const add = (mat, geo, bone, o = {}) => p.add(mat, geo, { color: NYL, ...o, extra: on(bone) });
  const curved = (g, bend) => {
    // Wrap a flat plate round the chest.
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) - a.getX(i) ** 2 * bend * Math.sign(a.getZ(i) || 1) * (a.getZ(i) > 0 ? 1 : 1));
    g.computeVertexNormals();
    return g;
  };

  // Head: balaclava, helmet, goggles, headset.
  const hz = 0.022;
  const hy = 1.655;
  add('nylon', ball(0.1, 40, 30), 'Head', { at: [0, 1.638, 0.018], size: [0.8, 1.18, 0.98], color: '#22241f' });
  add('nylon', ball(0.05, 28, 20), 'Head', { at: [0, 1.572, 0.062], size: [0.95, 0.72, 0.9], color: '#22241f' });
  add('nylon', turned([[0.062, 0], [0.066, 0.02], [0.062, 0.05], [0.058, 0.085]], 32), 'neck_01', { at: [0, 1.48, -0.008], turn: [-Math.PI / 2, 0, 0], color: '#22241f' });
  const cut = heavy ? 0.6 : 0.36;
  add('hard', shell(0.128, 0, 0, 0, (x, y, z) => {
    // Lower over the ears and nape than over the brow.
    const low = -0.1 - (z < 0 ? 0.32 : 0.1) * (1 - Math.max(0, z)) * cut * 1.6;
    return [x * 0.93, Math.max(low + (z > 0.62 ? 0.24 : 0), y * 1.02), z * 1.12];
  }), 'Head', { at: [0, hy + 0.012, hz - 0.006], color: HARD });
  // Rim, rails and shroud.
  add('hard', new THREE.TorusGeometry(0.119, 0.0042, 10, 64, Math.PI * 1.02), 'Head', { at: [0, hy + 0.004, hz], turn: [Math.PI / 2, 0, Math.PI - 0.03], size: [1, 1.15, 1], color: DARK });
  for (const x of [-1, 1]) {
    add('hard', block(0.008, 0.014, 0.1, 0.003), 'Head', { at: [x * 0.119, hy + 0.028, hz - 0.005], turn: [0, 0, x * -0.12], color: DARK });
    for (let i = 0; i < 5; i++) add('hard', block(0.004, 0.017, 0.006, 0.001, 1), 'Head', { at: [x * 0.123, hy + 0.028, hz - 0.04 + i * 0.018], turn: [0, 0, x * -0.12], color: '#333333' });
    // Ear cups.
    add('hard', turned([[0, 0], [0.026, 0], [0.034, 0.006], [0.036, 0.018], [0.03, 0.028], [0, 0.032]], 28), 'Head', { at: [x * 0.078, 1.632, hz - 0.016], turn: [0, (x * Math.PI) / 2, 0], size: [1, 1.2, 1], color: '#3d4035' });
    // Chin strap.
    add('nylon', block(0.004, 0.085, 0.014, 0.0015), 'Head', { at: [x * 0.078, 1.588, 0.052], turn: [0.45, 0, x * -0.24], color: DARK });
  }
  add('hard', block(0.036, 0.034, 0.012, 0.004), 'Head', { at: [0, hy + 0.064, hz + 0.124], turn: [-0.32, 0, 0], color: DARK });
  add('nylon', block(0.055, 0.026, 0.05, 0.008), 'Head', { at: [0, hy + 0.045, hz - 0.142], turn: [0.35, 0, 0], color: DARK }); // counterweight
  // Goggles: a frame with one wide lens that lights up with their mood.
  if (heavy) {
    add('hard', shell(0.118, 0, 0, 0, (x, y, z) => [x * 0.86, y * 1.25, z]), 'Head', { at: [0, 1.6, hz + 0.024], turn: [Math.PI, 0, 0], color: HARD });
    add('hard', block(0.17, 0.09, 0.03, 0.012), 'Head', { at: [0, 1.572, 0.128], color: DARK });
    for (let i = 0; i < 5; i++) add('hard', block(0.006, 0.05, 0.012, 0.002), 'Head', { at: [(i - 2) * 0.02, 1.565, 0.142], color: '#4a4a44' });
    add('glow', block(0.135, 0.015, 0.01, 0.004), 'Head', { at: [0, 1.655, 0.143] });
    add('hard', block(0.16, 0.036, 0.02, 0.006), 'Head', { at: [0, 1.655, 0.133], color: DARK });
  } else {
    const g = new THREE.CylinderGeometry(0.1, 0.098, 0.052, 48, 3, true, -0.92, 1.84);
    add('hard', g, 'Head', { at: [0, 1.65, hz + 0.006], color: DARK });
    for (const x of [-1, 1]) add('hard', new THREE.TorusGeometry(0.0205, 0.006, 12, 32), 'Head', { at: [x * 0.034, 1.65, hz + 0.105], turn: [0, x * 0.34, 0], color: '#2b2d2b' });
    for (const x of [-1, 1]) add('glow', ball(0.0195, 24, 16), 'Head', { at: [x * 0.034, 1.65, hz + 0.101], turn: [0, x * 0.34, 0], size: [1, 1, 0.35] });
  }

  // Chest: plates front and back, straps, pouches, radio.
  const w = heavy ? 1.22 : 1;
  const d = heavy ? 1.25 : 1;
  add('nylon', curved(block(0.3 * w, 0.31, 0.055, 0.016, 6), 1.2), 'spine_03', { at: [0, 1.27, 0.128 * d] });
  add('nylon', curved(block(0.31 * w, 0.35, 0.055, 0.016, 6), 1.2), 'spine_03', { at: [0, 1.275, -0.142 * d] });
  for (const x of [-1, 1]) {
    add('nylon', block(0.052, 0.018, 0.25, 0.007), 'spine_03', { at: [x * 0.105, 1.462, -0.012] });
    add('nylon', block(0.026, 0.13, 0.22 * d, 0.009), 'spine_02', { at: [x * 0.183 * w, 1.17, -0.006] });
  }
  for (let r = 0; r < 4; r++) for (const z of [1, -1]) add('nylon', block(0.27 * w, 0.011, 0.005, 0.0015), 'spine_03', { at: [0, 1.4 - r * 0.032, z > 0 ? 0.158 * d : -0.172 * d], color: '#3b3d33' });
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.082 * w;
    add('nylon', block(0.07, 0.125, 0.036, 0.009), 'spine_02', { at: [x, 1.185, 0.168 * d - x * x * 1.4] });
    add('nylon', block(0.064, 0.036, 0.04, 0.007), 'spine_02', { at: [x, 1.238, 0.17 * d - x * x * 1.4], color: '#3b3d33' });
    add('hard', block(0.02, 0.045, 0.048, 0.003), 'spine_02', { at: [x + 0.004, 1.262, 0.164 * d - x * x * 1.4], color: '#2a2c2b' });
  }
  add('hard', block(0.05, 0.12, 0.032, 0.006), 'spine_03', { at: [0.125 * w, 1.345, 0.158 * d], turn: [0, 0.22, 0], color: DARK });
  add('hard', turned([[0, 0], [0.005, 0], [0.0035, 0.17], [0, 0.172]], 12), 'spine_03', { at: [0.142 * w, 1.4, 0.15 * d], turn: [-Math.PI / 2 - 0.15, 0, 0], color: DARK });
  // A grenade, a torch, a knife handle.
  add('hard', ball(0.026, 22, 16), 'spine_03', { at: [-0.13 * w, 1.35, 0.165 * d], size: [1, 1.25, 1], color: '#4e5637' });
  add('hard', block(0.012, 0.03, 0.02, 0.003), 'spine_03', { at: [-0.13 * w, 1.388, 0.165 * d], color: '#777766' });

  // Belt and thigh rig.
  add('nylon', turned([[0.165, -0.024], [0.176, -0.022], [0.176, 0.022], [0.165, 0.024]], 48), 'pelvis', { at: [0, 0.965, -0.01], turn: [Math.PI / 2, 0, 0], size: [heavy ? 1.12 : 1, 0.78 * d, 1], color: '#33352c' });
  add('hard', block(0.05, 0.034, 0.014, 0.004), 'pelvis', { at: [0, 0.965, 0.13 * d], color: DARK });
  for (const [x, z, h] of [[0.155, 0.04, 0.12], [-0.155, 0.045, 0.11], [0.13, -0.09, 0.13], [-0.13, -0.09, 0.13]]) add('nylon', block(0.062, h, 0.075, 0.012), 'pelvis', { at: [x, 0.945, z], turn: [0, x * 3, 0] });
  add('nylon', block(0.036, 0.17, 0.095, 0.01), 'thigh_r', { at: [-0.178, 0.78, 0.005], color: '#33352c' });
  add('hard', block(0.026, 0.12, 0.034, 0.006), 'thigh_r', { at: [-0.197, 0.85, 0.02], turn: [0.25, 0, 0], color: DARK });
  for (const y of [0.83, 0.72]) add('nylon', new THREE.TorusGeometry(0.098, 0.007, 8, 40), 'thigh_r', { at: [-0.093, y, 0], turn: [Math.PI / 2, 0, 0], size: [1, 1.06, 2], color: DARK });

  // Pads.
  for (const [s, x] of [['l', 1], ['r', -1]]) {
    add('hard', ball(0.066, 30, 20), `calf_${s}`, { at: [x * 0.09, 0.515, 0.05], size: [0.95, 1.2, 0.62], color: HARD });
    add('hard', block(0.07, 0.03, 0.016, 0.006), `calf_${s}`, { at: [x * 0.09, 0.515, 0.092], color: DARK });
    for (const y of [0.55, 0.475]) add('nylon', new THREE.TorusGeometry(0.074, 0.0055, 8, 36), `calf_${s}`, { at: [x * 0.09, y, 0], turn: [Math.PI / 2, 0, 0], size: [1, 1.06, 2], color: DARK });
    add('hard', ball(0.052, 26, 18), `lowerarm_${s}`, { at: [x * 0.476, 1.441, -0.108], size: [1.15, 0.95, 0.55], color: HARD });
    add('nylon', block(0.075, 0.075, 0.004, 0.0015), `upperarm_${s}`, { at: [x * 0.315, 1.502, -0.062], turn: [Math.PI / 2, 0, 0], color: { rifle: '#8d3a22', breach: '#a83a24', sniper: '#8d3a22', jugg: '#c9571f' }[kind] });
    // Glove cuffs.
    add('nylon', turned([[0.037, 0], [0.043, 0.004], [0.044, 0.035], [0.039, 0.045]], 30), `lowerarm_${s}`, { at: [x * 0.7, 1.441, -0.065], turn: [0, (x * Math.PI) / 2, 0], color: DARK });
    if (heavy || kind === 'breach') {
      add('hard', ball(0.092, 32, 22), `upperarm_${s}`, { at: [x * 0.225, 1.452, -0.062], size: [1.05, heavy ? 1.15 : 0.95, heavy ? 1.2 : 1.05], color: HARD });
      add('hard', block(0.11, 0.022, 0.12, 0.009), `upperarm_${s}`, { at: [x * 0.27, 1.53, -0.062], turn: [0, 0, x * -0.18], color: HARD });
    }
    if (heavy) {
      add('hard', block(0.13, 0.25, 0.05, 0.02, 5), `thigh_${s}`, { at: [x * 0.1, 0.735, 0.1], turn: [0.05, 0, 0], color: HARD });
      add('hard', block(0.05, 0.25, 0.13, 0.02, 5), `thigh_${s}`, { at: [x * 0.198, 0.74, 0], color: HARD });
      add('hard', block(0.115, 0.27, 0.045, 0.018, 5), `calf_${s}`, { at: [x * 0.09, 0.315, 0.062], color: HARD });
      add('hard', turned([[0.05, 0], [0.064, 0.006], [0.07, 0.09], [0.066, 0.16], [0.054, 0.165]], 32), `lowerarm_${s}`, { at: [x * 0.51, 1.441, -0.067], turn: [0, (x * Math.PI) / 2, 0], color: HARD });
    }
  }
  if (heavy) {
    add('hard', curved(block(0.4, 0.3, 0.05, 0.02, 6), 1), 'spine_03', { at: [0, 1.32, 0.205], color: HARD });
    add('hard', curved(block(0.32, 0.17, 0.045, 0.018, 6), 1), 'spine_01', { at: [0, 1.06, 0.195], color: HARD });
    add('hard', turned([[0.09, 0], [0.17, 0.006], [0.176, 0.04], [0.155, 0.085], [0.13, 0.09]], 44), 'spine_03', { at: [0, 1.44, -0.012], turn: [-Math.PI / 2, 0, 0], size: [1, 0.86, 1], color: HARD });
    // The power pack: two hot cells and a cage.
    add('hard', block(0.36, 0.42, 0.15, 0.03, 5), 'spine_03', { at: [0, 1.28, -0.26], color: DARK });
    for (const x of [-1, 1]) {
      add('hot', pod(0.05, 0.2, 30), 'spine_03', { at: [x * 0.085, 1.29, -0.33] });
      for (let i = 0; i < 4; i++) add('hard', new THREE.TorusGeometry(0.056, 0.008, 10, 32), 'spine_03', { at: [x * 0.085, 1.18 + i * 0.07, -0.33], turn: [Math.PI / 2, 0, 0], color: HARD });
    }
  } else {
    // Day pack or radio pack.
    add('nylon', curved(block(0.24, 0.29, 0.1, 0.03, 6), 0.7), 'spine_03', { at: [0, 1.27, -0.215], color: NYL });
    add('nylon', block(0.19, 0.12, 0.05, 0.018, 5), 'spine_03', { at: [0, 1.21, -0.28], color: '#3f4236' });
    if (kind === 'rifle') add('hard', turned([[0, 0], [0.004, 0], [0.0026, 0.42], [0, 0.42]], 10), 'spine_03', { at: [-0.09, 1.4, -0.22], turn: [-Math.PI / 2, 0, 0], color: DARK });
  }
  if (kind === 'sniper') {
    // Strips of netting over the helmet and shoulders.
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * 6.28;
      const hi = Math.random() < 0.4;
      const r = hi ? 0.128 : 0.17;
      add('nylon', block(0.012, 0.075 + Math.random() * 0.06, 0.003, 0.001, 1), hi ? 'Head' : 'spine_03', { at: [Math.cos(a) * r, hi ? 1.7 + Math.random() * 0.04 : 1.43 - Math.random() * 0.06, hz * (hi ? 1 : -1) + Math.sin(a) * r * (hi ? 1.05 : 0.85)], turn: [Math.sin(a) * 0.5 + Math.random() * 0.3, -a, Math.random() * 0.6 - 0.3], color: ['#5f5839', '#4a4a2c', '#77694a', '#3c3d26'][i % 4] });
    }
  }
  return p.merge();
}

const shared = {};

/** Shared cloth, kit and materials for one kind. */
function wardrobe(assets, kind) {
  return (shared[kind] ??= {
    cloth: new THREE.MeshStandardMaterial({ map: camo(kind), normalMap: assets.fabric, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.93 }),
    nylon: new THREE.MeshStandardMaterial({ vertexColors: true, normalMap: assets.fabric, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.86, side: THREE.DoubleSide }),
    hard: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, roughnessMap: wear(), bumpMap: wear(), bumpScale: 0.08, metalness: kind === 'jugg' ? 0.55 : 0.12, clearcoat: 0.12, clearcoatRoughness: 0.5, side: THREE.DoubleSide }),
    leather: new THREE.MeshStandardMaterial({ color: kind === 'sniper' ? '#4a3d2a' : '#1d1d1c', normalMap: assets.fabric, normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.66 }),
    uniform: uniform(kind === 'jugg' ? 1.16 : 1),
    kit: kit(kind),
  });
}

/** The player's own arms: sleeves, cuffs and gloves on a rig of their own. */
export function makeArms(assets) {
  const w = wardrobe(assets, 'rifle');
  const rig = new Rig(assets);
  w.arms ??= uniform(1, true);
  if (!w.cuffs) {
    const p = new Parts();
    for (const [s, x] of [['l', 1], ['r', -1]]) {
      const o = { turn: [0, (x * Math.PI) / 2, 0], extra: on(`lowerarm_${s}`) };
      p.add('nylon', turned([[0.037, 0], [0.043, 0.004], [0.044, 0.035], [0.039, 0.045]], 40), { at: [x * 0.7, 1.441, -0.065], color: '#1b1c1c', ...o });
      p.add('nylon', block(0.05, 0.006, 0.03, 0.002), { at: [x * 0.72, 1.485, -0.065], color: '#4a4d3f', extra: on(`lowerarm_${s}`) });
    }
    // A watch, glowing faintly.
    p.add('hard', turned([[0, 0], [0.021, 0], [0.022, 0.006], [0.019, 0.011], [0, 0.011]], 36), { at: [0.665, 1.488, -0.066], turn: [-Math.PI / 2, 0, 0], color: '#22241f', extra: on('lowerarm_l') });
    w.cuffs = p.merge();
  }
  rig.bind(w.arms, w.cloth, BONES);
  for (const [k, g] of Object.entries(w.cuffs)) rig.bind(g, w[k], BONES);
  rig.wear(assets, (n) => /Arms$/.test(n), w.leather);
  return rig;
}

const STANCE = { agila: [-0.13, 1.33, 0.27], barako: [-0.13, 1.3, 0.27], lawin: [-0.125, 1.35, 0.25] };
const GUNS = {
  rifle: [{ optic: 'dot', muzzle: 'none', under: 'vertical', mag: 'normal', side: 'none', finish: 'black' }, { optic: 'holo', muzzle: 'brake', under: 'angled', mag: 'big', side: 'none', finish: 'olive' }, { optic: 'irons', muzzle: 'none', under: 'none', mag: 'normal', side: 'none', finish: 'black' }],
  breach: [{ optic: 'irons', muzzle: 'none', under: 'none', mag: 'normal', side: 'none', finish: 'black' }],
  sniper: [{ optic: 'scope', muzzle: 'brake', under: 'none', mag: 'normal', side: 'none', finish: 'tan' }],
};
const MOOD = { calm: new THREE.Color(2.6, 1.1, 0.16), hot: new THREE.Color(26, 17, 10), off: new THREE.Color(0.02, 0.02, 0.02) };

/** One armoured soldier, following one bot. */
export class Soldier {
  constructor(scene, assets, bot) {
    this.kind = bot.type;
    this.rig = new Rig(assets);
    const w = wardrobe(assets, this.kind);
    const { rig } = this;
    this.glow = new THREE.MeshBasicMaterial({ color: MOOD.calm.clone() });
    this.hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 2.6, 0.5) });
    rig.bind(w.uniform, w.cloth, BONES);
    for (const [k, g] of Object.entries(w.kit)) {
      const m = rig.bind(g, k === 'glow' ? this.glow : k === 'hot' ? this.hot : w[k], BONES);
      if (k === 'glow' || k === 'hot') m.castShadow = false;
    }
    rig.wear(assets, (n) => /Arms$|Boots/.test(n), w.leather);
    rig.root.scale.setScalar(bot.scale);
    scene.add(rig.root);
    this.scene = scene;
    this.anim = new Animator(rig.rig, assets.anims.animations);
    this.lean = 0;
    this.kick = 0;
    this.doll = null;
    if (this.kind === 'jugg') this.gun = minigun();
    else {
      const id = { rifle: 'agila', breach: 'barako', sniper: 'lawin' }[this.kind];
      const list = GUNS[this.kind];
      this.gun = buildGun(id, list[bot.id % list.length]);
    }
    scene.add(this.gun.group);
    this.fall = { v: v(), w: v() };
  }

  update(b, dt) {
    const { rig, gun } = this;
    const { bones } = rig;
    const s = b.scale;
    if (b.dead) {
      if (!this.doll) {
        this.doll = new Ragdoll(bones, s, b.fall);
        // The gun flies loose.
        this.fall.v.set(b.fall.x * 0.6 + Math.random() - 0.5, 2.2, b.fall.z * 0.6 + Math.random() - 0.5);
        this.fall.w.set(Math.random() * 8 - 4, Math.random() * 6 - 3, Math.random() * 8 - 4);
      }
      this.doll.update(dt, () => 0);
      this.glow.color.lerp(MOOD.off, Math.min(1, dt * 5));
      this.hot.color.lerp(MOOD.off, Math.min(1, dt * 3));
      const g = gun.group;
      if (g.position.y > 0.05 || this.fall.v.y > 0.2) {
        this.fall.v.y -= 11 * dt;
        g.position.addScaledVector(this.fall.v, dt);
        g.rotation.x += this.fall.w.x * dt;
        g.rotation.y += this.fall.w.y * dt;
        g.rotation.z += this.fall.w.z * dt;
        if (g.position.y < 0.05) {
          g.position.y = 0.05;
          this.fall.v.multiplyScalar(0.3).setY(Math.abs(this.fall.v.y) * 0.3);
          this.fall.w.multiplyScalar(0.3);
          if (this.fall.v.length() < 0.5) g.rotation.set(0, g.rotation.y, Math.PI / 2);
        }
      }
      // Sink away at the end.
      if (b.t > 7.5) {
        bones.pelvis.position.y -= dt * 0.6;
        g.position.y -= dt * 0.3;
      }
      return;
    }

    // The mixer only writes joints whose value changed, so put back what it last wrote
    // before we posed over it; otherwise our own turns would pile up.
    if (this.clean) for (const [o, q, p] of this.clean) {
      o.quaternion.copy(q);
      o.position.copy(p);
    }

    // Legs: motion-captured, pointed where the feet are going.
    const speed = Math.hypot(b.vx, b.vz) / s;
    let want = 0;
    if (speed < 0.35) this.anim.show('still', 'Idle_Loop', b.t, 0.2, dt);
    else {
      let a = Math.atan2(b.vx, b.vz) - b.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      const back = Math.abs(a) > 1.9;
      if (back) a = Math.atan2(Math.sin(a + Math.PI), Math.cos(a + Math.PI));
      want = Math.max(-1.3, Math.min(1.3, a));
      const [clip, len] = speed < 2.6 ? ['Walk_Loop', 1.333] : speed < 4.8 ? ['Jog_Fwd_Loop', 0.933] : ['Sprint_Loop', 0.667];
      const ph = ((b.stride % 1) + 1) % 1;
      this.anim.show(clip, clip, (back ? 1 - ph : ph) * len, 0.2, dt);
    }
    this.clean ??= Object.values(bones).map((o) => [o, o.quaternion.clone(), o.position.clone()]);
    for (const [o, q, p] of this.clean) {
      q.copy(o.quaternion);
      p.copy(o.position);
    }
    this.lean += (want - this.lean) * Math.min(1, dt * 10);
    rig.root.position.set(b.x, b.y, b.z);
    rig.root.rotation.y = b.yaw + this.lean;
    rig.root.updateMatrixWorld(true);

    // Crouch: drop the hips and let the legs fold to the same footprints.
    if (b.crouch > 0.02) {
      const feet = ['l', 'r'].map((k) => [k, bones[`foot_${k}`].getWorldPosition(v()), bones[`foot_${k}`].getWorldQuaternion(new THREE.Quaternion())]);
      const hips = bones.pelvis.getWorldPosition(v());
      hips.y -= b.crouch * 0.42 * s;
      bones.pelvis.position.copy(bones.pelvis.parent.worldToLocal(hips));
      bones.pelvis.updateMatrixWorld(true);
      const f = v(Math.sin(b.yaw), 0.15, Math.cos(b.yaw));
      for (const [k, at, q] of feet) {
        const spread = v(Math.cos(b.yaw), 0, -Math.sin(b.yaw)).multiplyScalar(k === 'l' ? 0.1 : -0.1).addScaledVector(f, k === 'l' ? 0.18 : -0.2);
        at.addScaledVector(spread, b.crouch);
        rig.reach([`thigh_${k}`, `calf_${k}`], rig.leg, v(0, -1, 0), v(0, 0, 1), at, f, s);
        rig.face(`foot_${k}`, q);
      }
    }

    // Upper body: square the chest to the target, bladed so the left hand can reach the gun.
    const blade = this.kind === 'jugg' ? -0.25 : -0.55;
    const recoil = (this.kick = Math.max(0, this.kick - dt * 9));
    for (const [n, k] of [['spine_01', 0.3], ['spine_02', 0.35], ['spine_03', 0.35]]) twist(bones[n], (-this.lean + blade) * k);
    const right = v(-Math.cos(b.yaw), 0, Math.sin(b.yaw));
    const nod = (bone, a) => {
      const q = bone.getWorldQuaternion(new THREE.Quaternion());
      rig.face(bone.name, new THREE.Quaternion().setFromAxisAngle(right, a).multiply(q));
    };
    nod(bones.spine_02, b.pitch * 0.35 - b.crouch * 0.22 - 0.06);
    nod(bones.spine_03, b.pitch * 0.3 - (b.stagger > 0 ? -0.3 : 0));
    twist(bones.neck_01, -blade * 0.55);
    twist(bones.Head, -blade * 0.45);
    nod(bones.Head, b.pitch * 0.35 - 0.08);

    // Gun up when aiming, low and across when not.
    const busy = b.state === 'aim' || b.state === 'fire';
    this.up = (this.up ?? 0) + ((busy || b.sees ? 1 : 0.25) - (this.up ?? 0)) * Math.min(1, dt * 7);
    const aim = v(Math.sin(b.yaw) * Math.cos(b.pitch), Math.sin(b.pitch), Math.cos(b.yaw) * Math.cos(b.pitch));
    const low = 1 - this.up;
    const dir = aim.clone().addScaledVector(right, -low * 0.55).add(v(0, -low * 0.75, 0)).normalize();
    const chest = bones.spine_03.getWorldPosition(v());
    const st = STANCE[gun.id] ?? [-0.2, 1.02, 0.3];
    const fwd = v(Math.sin(b.yaw), 0, Math.cos(b.yaw));
    const at = v(chest.x, chest.y + (st[1] - 1.315 + 0.06 - low * 0.16) * s, chest.z).addScaledVector(right, -st[0] * s * (1 - low * 0.2)).addScaledVector(fwd, (st[2] - low * 0.03) * s).addScaledVector(dir, -recoil * 0.035);
    gun.group.position.copy(at);
    gun.group.scale.setScalar(this.kind === 'jugg' ? 1 : 1);
    gun.group.lookAt(at.clone().sub(dir)); // guns point down -z
    gun.group.updateMatrixWorld(true);
    const spot = (p) => gun.group.localToWorld(v(...p));
    const q = gun.group.getWorldQuaternion(new THREE.Quaternion());
    const way = (x, y, z) => v(x, y, z).normalize().applyQuaternion(q);
    const down = v(0, -1, 0);
    // Wrists sit a little behind and outside the palm.
    if (this.kind === 'jugg') {
      rig.hand('r', spot([0.0, 0.12, 0.1]), way(0, 0, -1), way(-0.2, -1, 0), down.clone().addScaledVector(right, 0.8), s);
      rig.hand('l', spot([-0.12, 0.13, -0.18]), way(0.7, 0, -1), way(0.2, -1, 0), down.clone().addScaledVector(right, -0.9), s);
    } else {
      rig.hand('r', spot([0.026, -0.07, 0.092]), way(-0.12, -0.25, -1), way(-1, 0, 0.1), down.clone().addScaledVector(right, 0.55), s);
      const { hold } = gun.mounts;
      const [hx, hy, hz] = hold.at;
      if (hold.fist) rig.hand('l', spot([hx - 0.035, hy, hz + 0.075]), way(0.3, 0, -1), way(1, 0, 0.2), down.clone().addScaledVector(right, -0.35), s);
      else rig.hand('l', spot([hx - 0.03, hy - 0.035, hz + 0.07]), way(0.35, 0.1, -1), way(0.25, 1, 0), down.clone().addScaledVector(right, -0.35), s);
    }
    rig.grip('r', 1.05, busy ? 0.5 : 0.25, 0.6);
    rig.grip('l', this.kind === 'jugg' ? 1.2 : 0.85, undefined, 0.5);

    if (this.kind === 'jugg') {
      this.spin = (this.spin ?? 0) + b.spin * dt * 30;
      gun.action.rotation.z = this.spin;
    }
    b.muzzle = gun.group.localToWorld(gun.mounts.muzzle.clone()).toArray();
    b.headAt = bones.Head.getWorldPosition(v()).add(v(0, 0.075 * s, 0)).addScaledVector(fwd, 0.02).toArray();
    // Eyes: amber while hunting, white-hot as the shot comes.
    const k = b.state === 'fire' ? 1 : b.state === 'aim' ? b.charge ** 2 : 0;
    this.glow.color.lerpColors(MOOD.calm, MOOD.hot, k);
    if (b.flash > 0) this.glow.color.lerp(MOOD.hot, b.flash * 0.6);
  }

  dispose() {
    this.scene.remove(this.rig.root, this.gun.group);
    this.glow.dispose();
    this.hot.dispose();
    this.rig.root.traverse((o) => o.skeleton?.dispose());
  }
}

let mini = null;
/** The Juggernaut's gun: six barrels that spin. */
function minigun() {
  if (!mini) {
    const [b, a] = [new Parts(), new Parts()];
    const K = '#5b5e61';
    b.add('hard', turned([[0, 0.16], [0.07, 0.16], [0.085, 0.14], [0.085, 0.0], [0.074, -0.02], [0.074, -0.12], [0.06, -0.13], [0, -0.13]], 48), { color: '#3a3b36' });
    b.add('hard', block(0.05, 0.03, 0.2, 0.01), { at: [0, 0.11, 0.02], color: '#2a2a28' });
    for (const z of [0.1, -0.06]) b.add('hard', block(0.03, 0.06, 0.025, 0.008), { at: [0, 0.085, z], color: '#2a2a28' });
    b.add('hard', block(0.14, 0.18, 0.2, 0.025, 5), { at: [0.13, -0.05, 0.04], color: '#4c4f3c' });
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2;
      a.add('hard', turned([[0.013, -0.12], [0.013, -0.62], [0.009, -0.62], [0.009, -0.55]], 20), { at: [Math.cos(t) * 0.042, Math.sin(t) * 0.042, 0], color: K });
    }
    for (const z of [-0.2, -0.4, -0.58]) a.add('hard', turned([[0, z], [0.062, z], [0.064, z - 0.006], [0.064, z - 0.016], [0.062, z - 0.022], [0, z - 0.022]], 48), { color: '#2f3030' });
    mini = { body: b.merge().hard, spin: a.merge().hard };
  }
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.45, roughnessMap: wear(), side: THREE.DoubleSide });
  const group = new THREE.Group();
  const body = new THREE.Mesh(mini.body, mat);
  const action = new THREE.Mesh(mini.spin, mat);
  for (const m of [body, action]) m.castShadow = m.receiveShadow = true;
  group.add(body, action);
  return { id: 'mini', group, action, mounts: { muzzle: v(0, 0, -0.64) } };
}

/** A four-rotor drone with a gun under its chin. */
export class Drone {
  constructor(scene, assets, bot) {
    if (!shared.drone) {
      const p = new Parts();
      const H = '#34383a';
      p.add('hard', ball(0.17, 40, 28), { size: [0.95, 0.42, 1.3], color: H });
      p.add('hard', block(0.12, 0.045, 0.3, 0.02, 5), { at: [0, 0.06, -0.02], color: '#4d5145' });
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = Math.atan2(x, z);
        p.add('hard', pod(0.016, 0.26, 18), { at: [x * 0.19, 0.02, z * 0.19], turn: [Math.PI / 2, 0, -a], color: H });
        p.add('hard', turned([[0, -0.03], [0.03, -0.03], [0.034, -0.02], [0.034, 0.03], [0.012, 0.04], [0, 0.04]], 28), { at: [x * 0.31, 0.03, z * 0.31], turn: [-Math.PI / 2, 0, 0], color: '#222424' });
        p.add('hard', new THREE.TorusGeometry(0.17, 0.0085, 12, 64), { at: [x * 0.31, 0.05, z * 0.31], turn: [Math.PI / 2, 0, 0], color: H });
        p.add('glow', new THREE.TorusGeometry(0.1715, 0.0035, 8, 64, 1.1), { at: [x * 0.31, 0.056, z * 0.31], turn: [Math.PI / 2, 0, a] });
      }
      p.add('hard', turned([[0.012, 0.04], [0.012, 0.33], [0.008, 0.33]], 20), { at: [0, -0.095, 0], color: '#1c1d1d' });
      p.add('hard', block(0.05, 0.05, 0.12, 0.012), { at: [0, -0.09, 0.03], color: '#222424' });
      p.add('hard', new THREE.TorusGeometry(0.042, 0.011, 14, 40), { at: [0, 0, 0.212], color: '#1a1b1b' });
      p.add('glow', ball(0.036, 28, 20), { at: [0, 0, 0.208], size: [1, 1, 0.5] });
      shared.drone = p.merge();
    }
    this.scene = scene;
    this.root = new THREE.Group();
    const { hard } = wardrobe(assets, 'breach');
    this.glow = new THREE.MeshBasicMaterial({ color: MOOD.calm.clone() });
    for (const [k, g] of Object.entries(shared.drone)) {
      const m = new THREE.Mesh(g, k === 'glow' ? this.glow : hard);
      m.castShadow = k !== 'glow';
      m.receiveShadow = true;
      this.root.add(m);
    }
    this.blur = new THREE.MeshBasicMaterial({ color: '#101214', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    this.blades = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.16, 40, 1, 0, 2.4), this.blur);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x * 0.31, 0.066, z * 0.31);
      this.root.add(m);
      return m;
    });
    scene.add(this.root);
    this.bot = bot;
  }

  update(b, dt) {
    this.root.position.set(b.x, b.y, b.z);
    const f = b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw);
    const r = b.vx * Math.cos(b.yaw) - b.vz * Math.sin(b.yaw);
    this.root.rotation.set(f * 0.07 - b.pitch * 0.5, b.yaw, -r * 0.07, 'YXZ');
    this.blades.forEach((m, i) => (m.rotation.z += dt * (i % 2 ? 47 : -47)));
    this.root.updateMatrixWorld(true);
    b.muzzle = this.root.localToWorld(v(0, -0.095, 0.34)).toArray();
    const k = b.state === 'fire' ? 1 : b.state === 'aim' ? b.charge ** 2 : 0;
    this.glow.color.lerpColors(MOOD.calm, MOOD.hot, Math.max(k, b.flash * 0.6));
  }

  dispose() {
    this.scene.remove(this.root);
    for (const m of this.blades) m.geometry.dispose();
    this.blur.dispose();
    this.glow.dispose();
  }
}

export function disposeWardrobe() {
  for (const k of Object.keys(shared)) {
    for (const x of Object.values(shared[k])) (x.dispose ? [x] : Object.values(x)).forEach((g) => g.dispose?.());
    delete shared[k];
  }
  mini = null;
}
