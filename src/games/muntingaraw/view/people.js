import * as THREE from 'three';
import { COLORS, HAIRS, SKINS } from '../constants.js';
import { Kit, disposeShapes } from './shapes.js';

// Toy people, built the same way at two sizes. They face +z; "L" is their own left, at +x.
const CHILD = { hip: 0.4, torso: 0.3, wide: 0.125, head: 0.2, arm: 0.29, limb: 0.05, leg: 0.062, chin: 0.03, hand: 0.05, foot: 0.17 };
const ADULT = { hip: 0.82, torso: 0.5, wide: 0.17, head: 0.165, arm: 0.58, limb: 0.055, leg: 0.078, chin: 0.06, hand: 0.055, foot: 0.24 };

const joint = (parent, x, y, z) => {
  const j = new THREE.Group();
  j.position.set(x, y, z);
  parent.add(j);
  return j;
};
const shade = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

function hair(k, style, col, r, y) {
  const o = { mat: 'cloth' };
  // A cap tipped back so the face is clear.
  const cap = (size, cut, tip) => k.add(new THREE.SphereGeometry(r * size, 28, 18, 0, Math.PI * 2, 0, cut), col, { at: [0, y + 0.004, -r * 0.05], rot: [tip, 0, 0], ...o });
  cap(1.09, 1.72, -0.5);
  const fringe = (n, drop) => {
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 1.75;
      k.ball(r * 0.3, col, Math.sin(a) * r * 0.86, y + r * (0.66 - drop), Math.cos(a) * r * 0.76, { scale: [1.15, 0.75, 0.7], rot: [0.4, a, 0], seg: 12, ...o });
    }
  };
  if (style === 'short') fringe(5, 0);
  if (style === 'spiky') {
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4;
      const t = 0.15 + (i / 17) * 1.05;
      const d = new THREE.Vector3(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a) * 0.9 - 0.12).normalize();
      const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
      k.add(new THREE.ConeGeometry(r * 0.28, r * 0.6, 10), col, { at: [d.x * r * 1.16, y + d.y * r * 1.16, d.z * r * 1.16], rot: [q.x, q.y, q.z], ...o });
    }
  }
  if (style === 'curly') {
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4;
      const t = Math.sqrt(i / 46) * 1.95;
      const [x, h, z] = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
      if (z > 0.35 && h < 0.45) continue;
      k.ball(r * 0.31, col, x * r * 1.06, y + h * r * 1.06, z * r * 1.04, { seg: 10, ...o });
    }
  }
  if (style === 'bob') {
    fringe(6, 0.04);
    for (let i = 0; i < 11; i++) {
      const a = 1.05 + (i / 10) * (Math.PI * 2 - 2.1);
      k.pill(r * 0.27, r * 0.75, col, Math.sin(a) * r * 0.88, y - r * 0.28, Math.cos(a) * r * 0.84, o);
    }
  }
  if (style === 'pigtails') {
    fringe(5, 0.02);
    for (const s of [-1, 1]) {
      k.ball(r * 0.17, '#e4432f', s * r * 1.08, y + r * 0.3, -r * 0.2, { seg: 12, mat: 'shiny' });
      k.ball(r * 0.4, col, s * r * 1.36, y + r * 0.02, -r * 0.22, { scale: [0.85, 1.35, 0.85], rot: [0, 0, s * 0.35], ...o });
    }
  }
  if (style === 'pony' || style === 'bun') {
    fringe(5, 0.02);
    k.ball(r * 0.18, '#ffb81f', 0, y + r * 0.62, -r * 0.98, { seg: 12, mat: 'shiny' });
    if (style === 'pony') k.ball(r * 0.4, col, 0, y + r * 0.05, -r * 1.3, { scale: [0.85, 1.75, 0.8], rot: [0.3, 0, 0], ...o });
    else k.ball(r * 0.42, col, 0, y + r * 0.74, -r * 1.12, o);
  }
}

/** look: { skin, hair, style, outfit, top, bottom, extra } as indexes and ids from constants.js. */
export function makePerson(look, adult = false) {
  const P = adult ? ADULT : CHILD;
  const skin = SKINS[look.skin];
  const top = COLORS[look.top];
  const low = COLORS[look.bottom];
  const locks = look.tint || HAIRS[look.hair]; // tint: grey hair, for grandparents
  const dino = look.outfit === 'dino';
  const suit = '#4fa85a';
  const root = new THREE.Group();
  const hips = joint(root, 0, P.hip, 0);
  const torso = joint(hips, 0, 0, 0);
  const neck = joint(torso, 0, P.torso + P.chin, 0);
  const R = P.head;

  // Body
  let k = new Kit();
  const w = P.wide;
  const shirt = dino ? suit : top;
  k.pill(w, P.torso - w * 1.1, shirt, 0, P.torso * 0.47, 0, { scale: [1.08, 1, 0.86], mat: 'cloth' });
  k.cyl(R * 0.3, R * 0.34, P.chin + 0.08, skin, 0, P.torso - 0.045, 0);
  if (look.outfit === 'dress') {
    k.cyl(w * 0.98, w * 1.95, P.torso * 0.95, top, 0, -P.torso * 0.5, 0, { mat: 'cloth', seg: 28 });
    k.ring(w * 1.9, 0.014, low, 0, -P.torso * 0.48, 0, { rot: [Math.PI / 2, 0, 0], mat: 'cloth' });
    k.ring(w * 1.02, 0.018, low, 0, P.torso * 0.42, 0, { rot: [Math.PI / 2, 0, 0], mat: 'cloth' });
  } else if (!dino) {
    k.ball(w * 1.1, low, 0, 0.015, 0, { scale: [1.06, 0.72, 0.9], mat: 'cloth' });
    if (look.outfit === 'overalls') {
      k.box(w * 1.35, P.torso * 0.5, 0.04, low, 0, P.torso * 0.22, w * 0.79, { r: 0.018, mat: 'cloth' });
      for (const s of [-1, 1]) {
        k.pill(0.017, P.torso * 0.42, low, s * w * 0.52, P.torso * 0.83, w * 0.55, { rot: [-0.75, 0, 0], mat: 'cloth' });
        k.ball(0.017, '#ffd23e', s * w * 0.52, P.torso * 0.67, w * 0.96, { seg: 10, mat: 'shiny' });
      }
    } else k.ring(w * 1.0, 0.014, '#f4f1ea', 0, P.torso * 0.5, 0, { rot: [Math.PI / 2, 0, 0], scale: [1.09, 0.88, 1], mat: 'cloth' });
  } else {
    k.ball(w * 0.95, '#cfe59b', 0, P.torso * 0.42, w * 0.3, { scale: [0.82, 1.3, 0.72], mat: 'cloth' });
    for (let i = 0; i < 5; i++) k.ball(0.095 - i * 0.017, suit, 0, -0.03 - i * 0.045, -0.1 - i * 0.062, { mat: 'cloth', seg: 12 });
    for (let i = 0; i < 3; i++) k.add(new THREE.ConeGeometry(0.04, 0.08, 4), '#ffb81f', { at: [0, P.torso * (0.85 - i * 0.32), -w * 0.98], rot: [-1.5, 0, 0], mat: 'cloth' });
  }
  if (adult && look.apron) {
    k.box(w * 1.7, P.torso * 0.9, 0.03, '#f4f1ea', 0, -P.torso * 0.22, w * 0.88, { r: 0.014, mat: 'cloth' });
    k.box(w * 0.9, 0.12, 0.02, '#e4432f', 0, P.torso * 0.02, w * 0.98, { r: 0.009, mat: 'cloth' });
  }
  torso.add(k.build());

  // Cape: its own joint, so it can lift when running.
  const cape = joint(torso, 0, P.torso * 0.97, -w * 0.72);
  if (look.extra === 'cape') {
    k = new Kit();
    k.add(new THREE.CylinderGeometry(0.1, 0.23, 0.46, 20, 1, false, Math.PI * 0.62, Math.PI * 0.76), '#e4432f', { at: [0, -0.23, 0.12], mat: 'cloth' });
    k.ring(0.1, 0.018, '#ffb81f', 0, 0.0, 0.085, { rot: [Math.PI / 2, 0, 0], mat: 'cloth' });
    cape.add(k.build());
  }

  // Head
  k = new Kit();
  const y = R * 0.94;
  k.ball(R, skin, 0, y, 0, { scale: [1, 0.96, 0.96], seg: 32 });
  for (const s of [-1, 1]) {
    k.ball(R * 0.2, skin, s * R * 0.98, y - R * 0.06, 0, { scale: [0.6, 1, 0.8], seg: 12 });
    k.ball(R * 0.12, '#ef7d72', s * R * 0.6, y - R * 0.28, R * 0.71, { scale: [1.15, 0.8, 0.45], seg: 12 });
    k.pill(R * 0.032, R * 0.16, shade(locks, 0.8), s * R * 0.37, y + R * 0.36, R * 0.86, { rot: [-0.35, 0, Math.PI / 2 + s * 0.16] });
  }
  k.ball(R * 0.085, shade(skin, 0.9), 0, y - R * 0.12, R * 0.97, { seg: 12 });
  if (dino) {
    k.add(new THREE.SphereGeometry(R * 1.16, 28, 18, 0, Math.PI * 2, 0, 1.75), suit, { at: [0, y, -R * 0.06], rot: [-0.62, 0, 0], mat: 'cloth' });
    for (const s of [-1, 1]) {
      k.ball(R * 0.21, suit, s * R * 0.5, y + R * 1.08, R * 0.16, { mat: 'cloth', seg: 12 });
      k.ball(R * 0.12, '#ffffff', s * R * 0.52, y + R * 1.12, R * 0.31, { seg: 12 });
      k.ball(R * 0.06, '#1b1822', s * R * 0.52, y + R * 1.13, R * 0.41, { seg: 10 });
    }
    for (let i = 0; i < 4; i++) k.add(new THREE.ConeGeometry(R * 0.2, R * 0.4, 4), '#ffb81f', { at: [0, y + Math.cos(i * 0.5) * R * 1.25, -Math.sin(i * 0.5) * R * 1.25 - 0.01], rot: [-i * 0.5, 0, 0], mat: 'cloth' });
  } else hair(k, look.style, locks, R, y);
  if (look.extra === 'cap' && !dino) {
    k.add(new THREE.SphereGeometry(R * 1.17, 28, 12, 0, Math.PI * 2, 0, 1.3), '#2f7fd6', { at: [0, y + R * 0.12, -R * 0.05], rot: [-0.16, 0, 0], mat: 'cloth' });
    k.cyl(R * 0.62, R * 0.62, 0.02, '#ffb81f', 0, y + R * 0.44, R * 1.05, { scale: [1.15, 1, 0.85], rot: [0.12, 0, 0], mat: 'cloth' });
  }
  if (look.extra === 'hat' && !dino) {
    k.add(new THREE.ConeGeometry(R * 2.05, R * 0.95, 24), '#e8c878', { at: [0, y + R * 0.98, -R * 0.05], rot: [-0.12, 0, 0], mat: 'cloth' });
    k.ring(R * 1.12, R * 0.05, '#e4432f', 0, y + R * 0.86, -R * 0.03, { rot: [Math.PI / 2 - 0.12, 0, 0], mat: 'cloth' });
  }
  if (look.extra === 'crown') {
    k.cyl(R * 0.84, R * 0.76, 0.06, '#ffc928', 0, y + R * 0.86, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      k.add(new THREE.ConeGeometry(R * 0.26, 0.09, 4), '#ffc928', { at: [Math.sin(a) * R * 0.72, y + R * 0.86 + 0.09, Math.cos(a) * R * 0.72], rot: [0, a, 0] });
      k.ball(0.016, ['#e4432f', '#2f7fd6', '#3c9d4e'][i % 3], Math.sin(a) * R * 0.84, y + R * 0.86 + 0.03, Math.cos(a) * R * 0.84, { seg: 8, mat: 'shiny' });
    }
  }
  neck.add(k.build());

  // Eyes that blink, and three mouths to swap between.
  k = new Kit();
  for (const s of [-1, 1]) {
    k.ball(R * 0.125, '#1b1822', s * R * 0.36, 0, R * 0.885, { scale: [0.82, 1.2, 0.5], mat: 'shiny', seg: 14 });
    k.ball(R * 0.04, '#ffffff', s * R * 0.36 + R * 0.035, R * 0.06, R * 0.945, { seg: 8, mat: 'glow' });
  }
  const eyes = k.build({ cast: false });
  eyes.position.y = y + R * 0.07;
  neck.add(eyes);
  const mouths = {};
  const lip = shade(skin, 0.42);
  k = new Kit();
  k.ring(R * 0.17, R * 0.03, lip, 0, 0, 0, { arc: Math.PI * 0.8, rot: [0.25, 0, Math.PI * 1.1] });
  mouths.smile = k.build({ cast: false });
  k.ring(R * 0.14, R * 0.03, lip, 0, -R * 0.14, 0, { arc: Math.PI * 0.7, rot: [0.25, 0, Math.PI * 0.15] });
  mouths.sad = k.build({ cast: false });
  k.ball(R * 0.15, '#7c2430', 0, -R * 0.04, 0, { scale: [1, 1, 0.35], seg: 14 });
  k.ball(R * 0.09, '#ef7d72', 0, -R * 0.11, R * 0.025, { scale: [1, 0.6, 0.35], seg: 10 });
  mouths.open = k.build({ cast: false });
  for (const m of Object.values(mouths)) {
    m.position.set(0, y - R * 0.36, R * 0.9);
    neck.add(m);
  }

  // Dirt that shows when a wash is overdue.
  k = new Kit();
  for (const [a, b, s] of [[0.75, 0.3, 0.16], [-0.35, -0.55, 0.13], [-0.85, 0.12, 0.12], [0.2, 0.62, 0.1]]) {
    k.ball(R * s, '#6b4a32', Math.sin(a) * R * 0.93 * Math.cos(b), y + Math.sin(b) * R * 0.9, Math.cos(a) * Math.cos(b) * R * 0.93, { scale: [1.2, 0.8, 0.5], rot: [0, a, 0], seg: 10 });
  }
  const dirt = k.build({ cast: false });
  neck.add(dirt);

  // Arms and legs: two pieces each.
  const arms = [1, -1].map((s) => {
    const up = joint(torso, s * (w * 1.08 + P.limb * 0.35), P.torso * 0.86, 0);
    const half = P.arm / 2;
    k = new Kit();
    k.pill(P.limb * 1.12, half - P.limb * 0.6, shirt, 0, -half * 0.45, 0, { mat: 'cloth' });
    up.add(k.build());
    const lower = joint(up, 0, -half, 0);
    k = new Kit();
    k.pill(P.limb * 0.88, half - P.limb * 0.8, dino ? suit : skin, 0, -half * 0.42, 0, dino ? { mat: 'cloth' } : {});
    k.ball(P.hand, skin, 0, -half * 0.98, 0, { scale: [0.85, 1.05, 1], seg: 14 });
    k.ball(P.hand * 0.42, skin, -s * P.hand * 0.75, -half * 0.88, P.hand * 0.45, { seg: 8 });
    lower.add(k.build());
    const hand = joint(lower, 0, -half * 1.02, 0);
    return { up, lower, hand };
  });
  const long = adult || look.outfit === 'overalls';
  const legs = [1, -1].map((s) => {
    const up = joint(hips, s * w * 0.56, 0, 0);
    const half = (P.hip - 0.04) / 2;
    const bare = look.outfit === 'dress';
    k = new Kit();
    k.pill(P.leg * (bare ? 0.9 : 1.12), half - P.leg, dino ? suit : bare ? skin : low, 0, -half * 0.42, 0, bare ? {} : { mat: 'cloth' });
    up.add(k.build());
    const lower = joint(up, 0, -half, 0);
    k = new Kit();
    k.pill(P.leg * (long && !bare ? 1.02 : 0.86), half - P.leg * 0.9, dino ? suit : long && !bare ? low : skin, 0, -half * 0.44, 0, long || dino ? { mat: 'cloth' } : {});
    if (!dino) k.cyl(P.leg * 0.95, P.leg * 0.95, 0.045, '#f4f1ea', 0, -half * 0.86, 0, { mat: 'cloth' });
    k.ball(P.foot * 0.5, dino ? shade(suit, 0.8) : adult ? '#7a4a34' : '#e4432f', 0, -half + 0.012, P.foot * 0.2, { scale: [0.66, 0.5, 1], mat: dino ? 'cloth' : 'shiny' });
    k.box(P.foot * 0.62, 0.025, P.foot * 0.96, dino ? '#ffb81f' : '#f4f1ea', 0, -half - 0.04, P.foot * 0.2, { r: 0.012 });
    lower.add(k.build());
    return { up, lower };
  });

  const now = {};
  /** Eases every joint towards a pose. Angles are radians; see POSES. */
  function set(pose, rate) {
    const to = { y: 0, tilt: 0, lean: 0, sway: 0, nod: 0, look: 0, roll: 0, la: 0.06, lz: 0.16, le: -0.2, ra: 0.06, rz: 0.16, re: -0.2, ll: 0, lk: 0.03, rl: 0, rk: 0.03, open: 0.03, squash: 0, ...pose };
    for (const [n, v] of Object.entries(to)) now[n] = now[n] === undefined ? v : now[n] + (v - now[n]) * rate;
    const n = now;
    hips.position.y = P.hip + n.y;
    hips.rotation.set(n.tilt, 0, 0);
    torso.rotation.set(n.lean, 0, n.sway);
    neck.rotation.set(n.nod, n.look, n.roll);
    arms[0].up.rotation.set(n.la, 0, n.lz);
    arms[1].up.rotation.set(n.ra, 0, -n.rz);
    arms[0].lower.rotation.x = n.le;
    arms[1].lower.rotation.x = n.re;
    legs[0].up.rotation.set(n.ll, 0, n.open);
    legs[1].up.rotation.set(n.rl, 0, -n.open);
    legs[0].lower.rotation.x = n.lk;
    legs[1].lower.rotation.x = n.rk;
    root.scale.set(1 + n.squash * 0.12, 1 - n.squash * 0.16, 1 + n.squash * 0.12);
  }

  let blink = 2;
  function face(mood, dt, shut) {
    blink -= dt;
    if (blink < -0.12) blink = 1.6 + Math.random() * 3.5;
    eyes.scale.y = shut || blink < 0 ? 0.1 : 1;
    for (const [n, m] of Object.entries(mouths)) m.visible = n === mood;
  }
  face('smile', 0);
  dirt.visible = false;

  return { root, hips, neck, cape, dirt, hands: arms.map((a) => a.hand), P, set, face, dispose: () => disposeShapes(root) };
}

// ---- Poses ----

const S = Math.sin;
const SIT = { ll: -1.5, rl: -1.5, lk: 1.45, rk: 1.45, open: 0.12 };
const FLOOR = { ll: -1.42, rl: -1.42, lk: 0.25, rk: 0.25, open: 0.34, lean: 0.06 };

/** What the body does for each activity. t is seconds in; P the proportions, for how far to sit down. */
export function poseFor(name, t, P) {
  const down = -P.hip + 0.075;
  switch (name) {
    case 'lie': return { y: down + 0.05, tilt: -Math.PI / 2, la: 0.1, ra: 0.1, lz: 0.25, rz: 0.25, lean: S(t * 1.8) * 0.02 };
    case 'sit': return { y: down, ...SIT, la: -0.5, ra: -0.5, le: -0.5, re: -0.5, nod: S(t * 1.4) * 0.05, roll: S(t * 0.9) * 0.07 };
    case 'eatSit': return { y: down, ...SIT, lean: 0.12, la: -0.7, le: -0.7, ra: -0.9 + S(t * 6) * 0.25, re: -1.5 + S(t * 6) * 0.45, nod: 0.1 + S(t * 6) * 0.08 };
    case 'play': return { y: down, ...SIT, lean: 0.1, la: -1.0 + S(t * 11) * 0.12, ra: -1.0 - S(t * 11) * 0.12, le: -0.6, re: -0.6, roll: S(t * 3) * 0.12, nod: 0.15 };
    case 'draw': return { y: down, ...SIT, lean: 0.3, la: -0.9, le: -0.7, ra: -1.0 + S(t * 7) * 0.1, rz: 0.1 + S(t * 9) * 0.16, re: -0.6, nod: 0.35, roll: 0.12 };
    case 'read': return { y: down, ll: -1.25, rl: -1.25, lk: 0.7, rk: 0.7, lean: -0.18, la: -1.05, ra: -1.05, le: -0.85, re: -0.85, lz: -0.12, rz: -0.12, nod: 0.35, look: S(t * 1.3) * 0.12 };
    case 'floor': return { y: down, ...FLOOR, la: -0.95 + S(t * 5) * 0.3, ra: -0.95 - S(t * 5) * 0.3, le: -0.5, re: -0.5, nod: 0.25 };
    case 'swing': return { y: down, ...SIT, la: -0.35, ra: -0.35, le: -2.0, re: -2.0, lz: 0.42, rz: 0.42 };
    case 'eat': return { ra: -1.1, re: -1.75 + S(t * 6) * 0.15, rz: -0.15, nod: S(t * 6) * 0.07 };
    case 'brush': return { ra: -1.35, re: -1.65, rz: 0.1 + S(t * 17) * 0.13, la: -0.3, le: -0.7, roll: S(t * 17) * 0.03, nod: 0.05 };
    case 'stir': return { la: -0.9, le: -0.6, ra: -1.2 + S(t * 6) * 0.16, rz: S(t * 6 + 1.57) * 0.2, re: -0.5, lean: 0.1, nod: 0.25 };
    case 'reach': return { la: -1.35 + S(t * 6) * 0.25, ra: -1.35 - S(t * 6) * 0.25, le: -0.35, re: -0.35, lean: 0.25, nod: 0.2 };
    case 'pour': return { la: -1.1, ra: -1.1, le: -0.4, re: -0.4, lz: -0.2, rz: -0.2, lean: 0.12 + S(t * 3) * 0.06, nod: 0.3 };
    case 'pet': return { y: -P.hip * 0.28, ll: -1.1, rl: -0.4, lk: 1.75, rk: 1.5, lean: 0.4, ra: -1.0 + S(t * 8) * 0.25, re: -0.3, la: -0.4, nod: 0.05 };
    case 'hug': return { la: -1.45, ra: -1.45, lz: 0.32, rz: 0.32, le: -0.5, re: -0.5, nod: -0.3, sway: S(t * 3) * 0.07 };
    case 'hugged': return { lean: 0.42, nod: 0.2, la: -0.75, ra: -0.75, le: -0.85, re: -0.85, lz: -0.05, rz: -0.05, sway: S(t * 3) * 0.05 };
    case 'wave': return { ra: 0, rz: 2.5 + S(t * 11) * 0.35, re: -0.25, roll: 0.12, y: Math.abs(S(t * 8)) * 0.03 };
    case 'shake': return { la: -1.5, ra: -1.5, le: -0.15, re: -0.15, lean: 0.15 + S(t * 22) * 0.12 };
    case 'cook': return { la: -0.55, le: -0.7, ra: -0.75 + S(t * 4) * 0.12, re: -0.75, rz: S(t * 4 + 1.57) * 0.15, nod: 0.3 };
    case 'sweep': return { la: -0.75 + S(t * 2.6) * 0.3, ra: -0.55 + S(t * 2.6) * 0.3, le: -0.6, re: -0.8, lz: -0.2, rz: -0.1, lean: 0.12, sway: S(t * 2.6) * 0.06, nod: 0.25 };
    case 'dance': return { y: Math.abs(S(t * 6)) * 0.05, la: -0.3 + S(t * 6) * 0.5, ra: -0.3 - S(t * 6) * 0.5, lz: 1.3 + S(t * 6) * 0.5, rz: 1.3 - S(t * 6) * 0.5, le: -0.9, re: -0.9, ll: Math.max(0, S(t * 6)) * -0.6, rl: Math.max(0, -S(t * 6)) * -0.6, lk: 0.1 + Math.max(0, S(t * 6)) * 0.9, rk: 0.1 + Math.max(0, -S(t * 6)) * 0.9, sway: S(t * 6) * 0.16, roll: S(t * 6) * -0.15 };
    case 'ride': return { y: 0.12, ll: -1.0 + S(t) * 0.5, rl: -1.0 - S(t) * 0.5, lk: 1.25 - S(t) * 0.45, rk: 1.25 + S(t) * 0.45, lean: 0.3, la: -1.05, ra: -1.05, le: -0.25, re: -0.25, lz: 0.1, rz: 0.1, nod: -0.2 };
    case 'drive': return { y: down, ...SIT, lk: 1.2, rk: 1.2, la: -1.15, ra: -1.15, le: -0.4, re: -0.4, lean: 0.12 };
    case 'saddle': return { y: -P.hip + 0.1, ll: -1.0, rl: -1.0, lk: 1.1, rk: 1.1, open: 0.62, la: -0.7, ra: -0.7, le: -0.5, re: -0.5, sway: S(t * 2.5) * 0.06, nod: -0.05 };
    case 'skip': return { la: 0.1, ra: 0.1, lz: 0.75, rz: 0.75, le: -0.7, re: -0.7, lk: 0.2, rk: 0.2, ll: -0.1, rl: -0.1 };
    case 'peer': return { la: -1.5, ra: -1.5, le: -1.2, re: -1.2, lz: -0.2, rz: -0.2, lean: 0.12, nod: -0.05 };
    case 'batter': return { la: -1.9, ra: -1.9, le: -0.6, re: -0.6, lz: -0.3, rz: -0.3, sway: 0.15 };
    case 'hang': return { la: -3.0 + S(t * 5) * 0.22, ra: -3.0 - S(t * 5) * 0.22, le: -0.05, re: -0.05, lz: 0.05, rz: 0.05, ll: S(t * 5) * 0.4 - 0.2, rl: -S(t * 5) * 0.4 - 0.2, lk: 0.6, rk: 0.6, sway: S(t * 5) * 0.09 };
    case 'climb': return { la: -2.2 + S(t * 8) * 0.4, ra: -2.2 - S(t * 8) * 0.4, le: -0.7, re: -0.7, ll: -0.8 + S(t * 8) * 0.5, rl: -0.8 - S(t * 8) * 0.5, lk: 1.1, rk: 1.1 };
    case 'crouch': return { y: -P.hip * 0.42, ll: -1.75, rl: -1.75, lk: 2.2, rk: 2.2, lean: 0.55, la: -1.7, ra: -1.7, le: -1.9, re: -1.9, lz: -0.25, rz: -0.25, nod: 0.1, sway: S(t * 14) * 0.015 };
    case 'fish': return { la: -0.95, ra: -1.1, le: -0.55, re: -0.4, lz: -0.2, rz: -0.12, nod: 0.18, sway: S(t * 1.2) * 0.02 };
    case 'ready': return { y: -P.hip * 0.06, ll: -0.35, rl: -0.35, lk: 0.6, rk: 0.6, la: -1.7, ra: -1.7, le: -0.9, re: -0.9, lz: -0.2, rz: -0.2, nod: -0.25 };
    case 'hop': return { ll: -0.15, lk: 0.2, rl: 0.1, rk: 1.5, lz: 1.1, rz: 1.1, le: -0.2, re: -0.2, sway: S(t * 5) * 0.06 };
    case 'push': return { la: -1.0, ra: -1.0, le: -0.35, re: -0.35, lz: 0.05, rz: 0.05, lean: 0.1 };
    case 'swat': return { ra: -2.5 + Math.min(1, t * 3.4) * 1.9, re: -0.2, la: 0.4, lean: Math.min(1, t * 3.4) * 0.3 };
    case 'blow': return { ra: -1.25, re: -1.6, rz: -0.1, la: 0.1, lean: 0.08, nod: -0.05 };
    case 'stretch': return { la: -2.7, ra: -2.7, lz: 0.3 + S(t * 1.2) * 0.2, rz: 0.3 - S(t * 1.2) * 0.2, sway: S(t * 1.2) * 0.22, le: -0.1, re: -0.1 };
    default: return { y: S(t * 1.9) * 0.004, sway: S(t * 0.8) * 0.02, la: 0.05 + S(t * 1.9) * 0.02, look: S(t * 0.5) * 0.18 };
  }
}

export function stridePose(stride, speed, P) {
  const run = Math.min(1, Math.max(0, (speed - 2.4) / 2));
  const s = S(stride * Math.PI * 2);
  const a = 0.5 + run * 0.45;
  const lift = (v) => Math.max(0, v);
  const c = Math.cos(stride * Math.PI * 2);
  return {
    y: Math.abs(c) * (0.012 + run * 0.035) * (P.hip / 0.4),
    ll: s * a, rl: -s * a,
    lk: 0.12 + lift(-c) * (0.6 + run * 0.8), rk: 0.12 + lift(c) * (0.6 + run * 0.8), // knees bend as the leg comes forward
    la: -s * a * 0.9, ra: s * a * 0.9, le: -0.3 - run * 1.1, re: -0.3 - run * 1.1,
    lean: 0.03 + run * 0.16, roll: c * 0.05, sway: c * 0.03, open: 0.02,
  };
}
