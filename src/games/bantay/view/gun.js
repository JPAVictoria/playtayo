import * as THREE from 'three';
import { Parts, block, outline, pill, plate, turned } from './shapes.js';
import { finish, reticle, wear } from './skins.js';

// Every gun, modelled in code. Local space: metres, muzzle towards -z, up +y, bore at y = 0,
// and the firing hand near the origin. Attachments bolt on where the gun's `mounts` say.

const STEEL = '#7c8085';
const DARK = '#3b3e42';
const POLY = '#ffffff';

let mats = null;
function materials() {
  mats ??= {
    steel: new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.92, roughness: 0.42, roughnessMap: wear(), bumpMap: wear(), bumpScale: 0.08, side: THREE.DoubleSide }),
    poly: new THREE.MeshPhysicalMaterial({ color: '#2a2b2c', vertexColors: true, metalness: 0, roughness: 0.78, roughnessMap: wear(), bumpMap: wear(), bumpScale: 0.12, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#0a1220', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.16, envMapIntensity: 2.5, iridescence: 1, iridescenceIOR: 1.9, depthWrite: false, side: THREE.DoubleSide }),
    red: new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 0.25, 0.14), side: THREE.DoubleSide }),
    white: new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 14.5, 11), side: THREE.DoubleSide }),
    green: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.4, 0.5), side: THREE.DoubleSide }),
  };
  return mats;
}
export function disposeGuns() {
  if (mats) for (const m of Object.values(mats)) m.dispose();
  mats = null;
}

/** Toothed rail along z. */
function rail(b, y, z0, z1, { x = 0, side = false } = {}) {
  const n = Math.floor((z1 - z0) / 0.01);
  const put = (g, h, z) => b.add('steel', g, side ? { at: [x + h, y, z], turn: [0, 0, Math.PI / 2], color: DARK } : { at: [x, y + h, z], color: DARK });
  put(block(0.0165, 0.004, z1 - z0, 0.0008, 1), 0.002, (z0 + z1) / 2);
  const tooth = plate([[-0.0026, 0], [0.0026, 0], [0.0026, 0.0045], [-0.0026, 0.0045]], 0.0212, { bevel: 0.0009 });
  for (let i = 0; i < n; i++) put(tooth, 0.0032, z0 + 0.005 + i * 0.01);
}

const pin = (b, y, z, w, r = 0.0032) => b.add('steel', turned([[0, -w / 2], [r, -w / 2], [r, w / 2], [0, w / 2]], 16), { at: [0, y, z], turn: [0, Math.PI / 2, 0], color: STEEL });

function grip(b, z = 0.028, tall = 0.1) {
  // Raked, with finger swells and side panels of stippling.
  b.add('poly', plate([[z - 0.026, -0.04], [z + 0.026, -0.036], [z + 0.034, -0.05], [z + 0.036, -0.07], [z + 0.05, -0.04 - tall], [z + 0.044, -0.05 - tall], [z + 0.008, -0.052 - tall], [z + 0.003, -0.115], [z - 0.004, -0.098], [z - 0.006, -0.082], [z - 0.014, -0.068]], 0.031, { bevel: 0.0085 }), { color: POLY });
  for (const s of [-1, 1]) for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) b.add('poly', block(0.0022, 0.0034, 0.0034, 0.001, 1), { at: [s * 0.0152, -0.064 - r * 0.0092, z + 0.004 + c * 0.0078 + r * 0.0026], turn: [0.25, 0, 0], color: '#c8c8c8' });
}

function trigger(b, z = -0.012) {
  b.add('steel', plate([[z - 0.002, -0.044], [z + 0.007, -0.044], [z + 0.004, -0.056], [z - 0.002, -0.066], [z - 0.0065, -0.067], [z - 0.003, -0.057]], 0.006, { bevel: 0.0016 }), { color: STEEL });
  const guard = outline([[z - 0.034, -0.042], [z + 0.022, -0.042], [z + 0.018, -0.07], [z + 0.008, -0.076], [z - 0.024, -0.076], [z - 0.034, -0.066]]);
  guard.holes.push(outline([[z - 0.03, -0.045], [z - 0.03, -0.064], [z - 0.022, -0.0725], [z + 0.007, -0.0725], [z + 0.0145, -0.067], [z + 0.0175, -0.045]]));
  b.add('poly', plate(guard, 0.0135, { bevel: 0.0014 }), { color: POLY });
}

function magazine(m, z, y, { len = 0.15, curve = 0.03, w = 0.022, deep = 0.062, kind = 'normal' }) {
  const l = kind === 'big' ? len * 1.42 : kind === 'quick' ? len * 0.92 : len;
  const side = (k, off) => [z + off - curve * k * k * (l / len) ** 1.6, y - l * k];
  const steps = [0, 0.2, 0.4, 0.6, 0.8, 1];
  m.add('poly', plate([...steps.map((k) => side(k, -deep / 2)), ...steps.toReversed().map((k) => side(k, deep / 2))], w, { bevel: 0.003 }), { color: '#d5d5d5' });
  // Ribs pressed into the walls, and a base plate.
  for (const off of [-0.32, 0, 0.32]) m.add('poly', plate([...steps.map((k) => side(0.12 + k * 0.78, off * deep - 0.0035)), ...steps.toReversed().map((k) => side(0.12 + k * 0.78, off * deep + 0.0035))], w + 0.0036, { bevel: 0.0016 }), { color: '#bdbdbd' });
  const [bz, by] = side(1, 0);
  const tilt = Math.atan((2 * curve * (l / len) ** 1.6) / l);
  m.add('poly', block(w + 0.006, 0.013, deep + 0.009, 0.004), { at: [0, by - 0.003, bz], turn: [tilt, 0, 0], color: '#a8a8a8' });
  if (kind === 'quick') m.add('poly', new THREE.TorusGeometry(0.017, 0.0036, 10, 24, Math.PI), { at: [0, by - 0.008, bz], turn: [Math.PI, Math.PI / 2, 0], color: '#ff9a4a' });
  // Two rounds showing at the lips.
  for (const s of [0, 1]) m.add('steel', turned([[0, -0.028], [0.0022, -0.024], [0.0036, -0.012], [0.0046, -0.006], [0.0048, 0.024], [0, 0.024]], 14), { at: [(s - 0.5) * 0.006, y + 0.005 - s * 0.005, z], color: '#d8a24c' });
}

/** The slotted tube around a barrel. */
function handguard(b, z0, z1, h = 0.052, w = 0.046) {
  const n = Math.max(1, Math.floor((z1 - z0 - 0.02) / 0.043));
  const pad = (z1 - z0 - n * 0.043) / 2;
  const holes = () => Array.from({ length: n }, (_, i) => pill(z0 + pad + 0.0215 + i * 0.043, -0.002, 0.032, 0.0085));
  const y0 = -h / 2 - 0.002;
  const y1 = h / 2 - 0.002;
  for (const s of [-1, 1]) b.add('paint', plate([[z0, y0 + 0.009], [z1, y0 + 0.009], [z1, y1 - 0.007], [z0, y1 - 0.007]], 0.0045, { bevel: 0.0012, holes: holes() }), { at: [(s * w) / 2, 0, 0] });
  // Top and bottom, chamfered into the sides.
  const cap = (y, s) => {
    const c = new THREE.Shape();
    c.moveTo(-w / 2 - 0.0022, 0);
    c.lineTo(-w / 2 + 0.008, s * 0.0105);
    c.lineTo(w / 2 - 0.008, s * 0.0105);
    c.lineTo(w / 2 + 0.0022, 0);
    c.lineTo(w / 2 - 0.003, 0);
    c.lineTo(w / 2 - 0.0105, s * 0.0066);
    c.lineTo(-w / 2 + 0.0105, s * 0.0066);
    c.lineTo(-w / 2 + 0.003, 0);
    b.add('paint', new THREE.ExtrudeGeometry(c, { depth: z1 - z0, bevelEnabled: false }), { at: [0, y, z0] });
  };
  cap(y1 - 0.007, 1);
  cap(y0 + 0.009, -1);
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.add('steel', turned([[0, 0], [0.0024, 0], [0.0024, 0.0012], [0, 0.0012]], 10), { at: [s * (w / 2 + 0.002), -0.002, z0 + pad + i * 0.043], turn: [0, (s * Math.PI) / 2, 0], color: STEEL });
}

function barrel(b, z0, z1, r) {
  b.add('steel', turned([[r * 1.35, z0], [r * 1.35, z0 - (z0 - z1) * 0.28], [r, z0 - (z0 - z1) * 0.3], [r, z1], [0.0032, z1], [0.0032, z1 + 0.02]]), { color: '#4d5054' });
}

function receiver(b, { z0 = -0.15, z1 = 0.085, well = -0.092 }) {
  b.add('paint', plate([[z0, -0.017], [z1, -0.017], [z1 + 0.006, -0.008], [z1 + 0.006, 0.014], [z1 - 0.004, 0.026], [z0, 0.026]], 0.039, { bevel: 0.005 }), {});
  b.add('paint', plate([[z0 + 0.018, -0.016], [z1 + 0.004, -0.016], [z1 + 0.006, -0.03], [z1 - 0.022, -0.046], [-0.045, -0.046], [well + 0.036, -0.052], [well + 0.038, -0.082], [well - 0.036, -0.078], [well - 0.036, -0.034], [z0 + 0.018, -0.028]], 0.031, { bevel: 0.0035 }), {});
  // Ejection port, forward assist, bolt catch, selector, pins.
  b.add('steel', plate([[-0.082, -0.006], [-0.024, -0.006], [-0.024, 0.012], [-0.082, 0.012]], 0.002, { bevel: 0.0008 }), { at: [0.0197, 0, 0], color: '#55585c' });
  b.add('steel', plate([[-0.086, -0.012], [-0.02, -0.012], [-0.02, -0.007], [-0.086, -0.007]], 0.005, { bevel: 0.001 }), { at: [0.0205, 0, 0], color: DARK });
  b.add('steel', turned([[0, 0], [0.0062, 0], [0.0062, 0.016], [0.0045, 0.018], [0, 0.018]], 20), { at: [0.0225, 0.002, 0.03], turn: [0, 0.35, 0], color: DARK });
  for (const s of [-1, 1]) {
    b.add('steel', turned([[0, 0], [0.0052, 0], [0.0052, 0.003], [0, 0.003]], 18), { at: [s * 0.0155, -0.031, 0.022], turn: [0, (s * Math.PI) / 2, 0], color: DARK });
    b.add('steel', block(0.003, 0.0045, 0.02, 0.0012), { at: [s * 0.0185, -0.029, 0.014], turn: [0.5, 0, 0], color: STEEL });
  }
  b.add('steel', block(0.004, 0.022, 0.009, 0.0015), { at: [-0.0172, -0.032, -0.05], color: DARK });
  pin(b, -0.024, 0.066, 0.034);
  pin(b, -0.024, z0 + 0.03, 0.034);
  pin(b, -0.036, -0.004, 0.0325, 0.0022);
}

function stock(b, kind) {
  if (kind === 'fixed') {
    b.add('poly', plate([[0.09, -0.004], [0.13, 0.004], [0.2, 0.008], [0.325, 0.008], [0.332, 0], [0.332, -0.125], [0.322, -0.132], [0.3, -0.122], [0.2, -0.06], [0.12, -0.04], [0.09, -0.032]], 0.036, { bevel: 0.008, holes: [outline([[0.17, -0.022], [0.17, -0.04], [0.24, -0.066], [0.268, -0.066], [0.268, -0.022]])] }), {});
    b.add('poly', block(0.031, 0.017, 0.13, 0.008), { at: [0, 0.018, 0.235], color: '#e8e8e8' });
    for (const z of [0.2, 0.27]) b.add('steel', turned([[0.0035, -0.014], [0.0035, 0.014]], 12), { at: [0, 0.004, z], turn: [Math.PI / 2, 0, 0], color: STEEL });
    b.add('poly', block(0.038, 0.142, 0.016, 0.006), { at: [0, -0.061, 0.338], color: '#777777' });
    return;
  }
  b.add('steel', turned([[0.0125, 0.088], [0.0165, 0.088], [0.0165, 0.098], [0.0135, 0.099], [0.0135, 0.262], [0, 0.262]]), { at: [0, -0.002, 0], color: DARK });
  if (kind === 'wire') {
    for (const s of [-1, 1]) b.add('steel', turned([[0.0038, 0.086], [0.0038, 0.27]], 14), { at: [s * 0.0155, -0.002, 0], color: STEEL });
    b.add('poly', plate([[0.256, 0.016], [0.275, 0.018], [0.277, -0.085], [0.264, -0.09], [0.252, -0.03]], 0.04, { bevel: 0.006 }), {});
    return;
  }
  b.add('poly', plate([[0.128, 0.016], [0.248, 0.018], [0.27, 0.014], [0.272, -0.096], [0.26, -0.104], [0.246, -0.098], [0.196, -0.034], [0.132, -0.028], [0.124, -0.012]], 0.035, { bevel: 0.007, holes: [outline([[0.206, -0.026], [0.247, -0.078], [0.247, -0.026]])] }), {});
  b.add('poly', block(0.036, 0.116, 0.014, 0.005), { at: [0, -0.042, 0.277], color: '#777777' });
  for (const s of [-1, 1]) b.add('poly', block(0.006, 0.014, 0.075, 0.003), { at: [s * 0.0185, 0.004, 0.19], color: '#cfcfcf' });
}

function bolt(b, z = 0.09) {
  b.add('steel', block(0.052, 0.0065, 0.016, 0.0025), { at: [0, 0.019, z + 0.004], color: DARK });
  b.add('steel', block(0.014, 0.008, 0.03, 0.002), { at: [0, 0.019, z - 0.008], color: DARK });
}

// ---- The five guns. Each returns where things attach. ----

const BODIES = {
  agila(b, m, a, kit) {
    receiver(b, {});
    grip(b);
    trigger(b);
    handguard(b, -0.415, -0.152);
    stock(b, 'tube');
    bolt(a);
    magazine(m, -0.092, -0.07, { kind: kit.mag });
    const tip = kit.muzzle === 'long' ? -0.585 : -0.49;
    barrel(b, -0.15, tip, 0.0082);
    b.add('steel', turned([[0.004, -0.15], [0.004, -0.4]], 12), { at: [0, 0.016, 0], color: STEEL }); // gas tube
    rail(b, 0.0255, -0.41, 0.07);
    return { tip, rail: 0.033, optic: -0.02, back: 0.045, front: -0.375, under: [-0.031, -0.285], side: [-0.0265, 0.002, -0.34], grab: [-0.03, -0.27], bore: 0.0082 };
  },
  kidlat(b, m, a, kit) {
    receiver(b, { z0: -0.13, z1: 0.07, well: -0.09 });
    grip(b);
    trigger(b);
    handguard(b, -0.27, -0.132, 0.05, 0.044);
    stock(b, 'wire');
    bolt(a, 0.075);
    magazine(m, -0.092, -0.07, { len: 0.17, curve: 0.008, w: 0.021, deep: 0.042, kind: kit.mag });
    const tip = kit.muzzle === 'long' ? -0.42 : -0.325;
    barrel(b, -0.13, tip, 0.0086);
    rail(b, 0.0255, -0.265, 0.06);
    return { tip, rail: 0.033, optic: -0.015, back: 0.035, front: -0.24, under: [-0.03, -0.215], side: [-0.0255, 0.002, -0.215], grab: [-0.03, -0.2], bore: 0.0086 };
  },
  lawin(b, m, a, kit) {
    receiver(b, { z0: -0.17, z1: 0.09, well: -0.1 });
    grip(b);
    trigger(b);
    handguard(b, -0.53, -0.172, 0.056, 0.049);
    stock(b, 'fixed');
    bolt(a, 0.095);
    magazine(m, -0.1, -0.07, { len: 0.105, curve: 0.008, w: 0.025, deep: 0.076, kind: kit.mag });
    const tip = kit.muzzle === 'long' ? -0.77 : -0.67;
    barrel(b, -0.17, tip, 0.0098);
    b.add('steel', turned([[0.0045, -0.17], [0.0045, -0.5]], 12), { at: [0, 0.017, 0], color: STEEL });
    rail(b, 0.0255, -0.5, 0.075);
    // Folded bipod under the nose.
    for (const s of [-1, 1]) b.add('steel', turned([[0, -0.5], [0.0048, -0.5], [0.0048, -0.39], [0.0062, -0.388], [0.0062, -0.35], [0, -0.35]], 16), { at: [s * 0.017, -0.043, 0.0], color: DARK });
    b.add('steel', block(0.05, 0.014, 0.024, 0.003), { at: [0, -0.037, -0.5], color: DARK });
    return { tip, rail: 0.033, optic: -0.03, back: 0.05, front: -0.47, under: [-0.033, -0.3], side: [-0.0285, 0.002, -0.4], grab: [-0.033, -0.3], bore: 0.0098 };
  },
  barako(b, m, a, kit) {
    b.add('paint', plate([[-0.15, -0.045], [0.05, -0.046], [0.086, -0.034], [0.094, -0.01], [0.086, 0.018], [0.06, 0.028], [-0.15, 0.028]], 0.042, { bevel: 0.007 }), {});
    grip(b, 0.036);
    trigger(b, -0.004);
    stock(b, 'fixed');
    b.add('steel', plate([[-0.115, -0.008], [-0.02, -0.008], [-0.02, 0.016], [-0.115, 0.016]], 0.002, { bevel: 0.0008 }), { at: [0.0212, 0, 0], color: '#55585c' });
    a.add('steel', turned([[0, 0], [0.0055, 0], [0.0062, 0.022], [0.0042, 0.026], [0, 0.026]], 18), { at: [0.02, 0.004, -0.05], turn: [0, Math.PI / 2, 0], color: STEEL });
    const tip = kit.muzzle === 'long' ? -0.66 : -0.57;
    b.add('steel', turned([[0.0148, -0.15], [0.0148, -0.19], [0.0122, -0.2], [0.0122, tip], [0.0095, tip], [0.0095, tip + 0.05]]), { at: [0, 0.006, 0], color: '#4a4d51' });
    const end = kit.mag === 'big' ? tip + 0.02 : kit.mag === 'quick' ? -0.42 : -0.47;
    m.add('steel', turned([[0.0135, -0.15], [0.0135, end], [0.0152, end - 0.001], [0.0152, end - 0.02], [0.012, end - 0.026], [0, end - 0.026]]), { at: [0, -0.027, 0], color: '#4a4d51' });
    b.add('steel', block(0.012, 0.05, 0.014, 0.003), { at: [0, -0.012, -0.44], color: DARK });
    // Ribbed fore-end.
    b.add('poly', plate([[-0.385, -0.05], [-0.18, -0.052], [-0.165, -0.044], [-0.165, 0.006], [-0.385, 0.006], [-0.392, -0.004], [-0.392, -0.042]], 0.05, { bevel: 0.011 }), {});
    for (let i = 0; i < 12; i++) b.add('poly', plate([[-0.004, -0.044], [0.004, -0.044], [0.004, -0.002], [-0.004, -0.002]], 0.0535, { bevel: 0.0025 }), { at: [0, 0, -0.375 + i * 0.0165], color: '#c4c4c4' });
    // Heat shield over the barrel.
    const holes = Array.from({ length: 5 }, (_, i) => pill(-0.37 + i * 0.04, 0.0125, 0.027, 0.007));
    for (const s of [-1, 1]) b.add('steel', plate([[-0.4, 0.004], [-0.17, 0.004], [-0.17, 0.021], [-0.4, 0.021]], 0.0026, { bevel: 0.0008, holes }), { at: [s * 0.0165, 0.004, 0], color: DARK });
    b.add('steel', plate([[-0.4, 0.023], [-0.17, 0.023], [-0.17, 0.0262], [-0.4, 0.0262]], 0.034, { bevel: 0.001 }), { at: [0, 0.0025, 0], color: DARK });
    rail(b, 0.028, -0.14, 0.05);
    if (kit.mag === 'quick') for (let i = 0; i < 5; i++) {
      b.add('poly', turned([[0, -0.026], [0.0092, -0.026], [0.0092, 0.014], [0, 0.014]], 18), { at: [-0.031, -0.006, -0.105 + i * 0.0205], turn: [Math.PI / 2, 0, 0], color: '#ff6a4a' });
      b.add('steel', turned([[0, 0.014], [0.0096, 0.014], [0.0096, 0.028], [0, 0.028]], 18), { at: [-0.031, -0.006, -0.105 + i * 0.0205], turn: [Math.PI / 2, 0, 0], color: '#d8a24c' });
    }
    return { tip, rail: 0.0355, optic: -0.03, back: 0.03, front: -0.5, frontBase: 0.018, under: [-0.052, -0.29], side: [-0.0265, -0.02, -0.34], grab: [-0.048, -0.27], bore: 0.0122 };
  },
  tala(b, m, a, kit) {
    // Slide: this part moves. Frame: this doesn't.
    a.add('paint', plate([[-0.148, -0.013], [0.042, -0.013], [0.044, 0.008], [0.036, 0.0145], [-0.144, 0.0145], [-0.15, 0.006]], 0.0265, { bevel: 0.0035 }), { color: '#d9d9d9' });
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) for (const z of [0.004, -0.132]) if (z > 0 || i < 5) a.add('steel', plate([[-0.0012, -0.01], [0.0012, -0.01], [0.0028, 0.01], [0.0004, 0.01]], 0.0018, { bevel: 0.0005 }), { at: [s * 0.0132, 0, z + i * 0.005], color: DARK });
    a.add('steel', plate([[-0.072, 0], [-0.03, 0], [-0.03, 0.0128], [-0.072, 0.0128]], 0.002, { bevel: 0.0006 }), { at: [0.0128, 0.0012, 0], color: STEEL });
    b.add('poly', plate([[-0.142, -0.032], [-0.142, -0.011], [0.046, -0.011], [0.055, -0.02], [0.04, -0.034], [-0.026, -0.036], [-0.06, -0.035]], 0.025, { bevel: 0.004 }), {});
    b.add('poly', plate([[-0.006, -0.03], [0.044, -0.03], [0.047, -0.046], [0.066, -0.128], [0.062, -0.134], [0.02, -0.134], [0.014, -0.112], [0.006, -0.1], [0.006, -0.082], [-0.002, -0.066], [-0.002, -0.05]], 0.0285, { bevel: 0.008 }), {});
    for (const s of [-1, 1]) for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) b.add('poly', block(0.002, 0.0032, 0.0032, 0.001, 1), { at: [s * 0.014, -0.058 - r * 0.0088, 0.013 + c * 0.0078 + r * 0.0021], color: '#c0c0c0' });
    trigger(b, -0.028);
    const tip = -0.158;
    b.add('steel', turned([[0.0072, -0.1], [0.0072, tip], [0.0045, tip], [0.0045, -0.12]]), { color: STEEL });
    rail(b, -0.031, -0.138, -0.092, { x: 0 });
    const l = kit.mag === 'big' ? 0.05 : 0;
    m.add('steel', plate([[0.018, -0.05], [0.044, -0.05], [0.064 + l * 0.24, -0.138 - l], [0.024 + l * 0.24, -0.138 - l]], 0.02, { bevel: 0.002 }), { color: DARK });
    m.add('poly', block(0.029, 0.011, 0.05, 0.004), { at: [0, -0.14 - l, 0.0435 + l * 0.24], turn: [-0.05, 0, 0], color: kit.mag === 'quick' ? '#ff9a4a' : '#b0b0b0' });
    return { tip, rail: 0.0135, optic: 0.012, back: 0.03, front: -0.138, under: null, side: [0, -0.042, -0.112], grab: null, bore: 0.0072, small: true };
  },
};

// ---- Attachments ----

/** Returns the height and depth of the line of sight, and how far the eye sits behind it. */
function addOptic(b, kit, at, group) {
  const { rail: y, optic: z, small } = at;
  const lens = (kind, h, size, lz) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: reticle(kind), color: new THREE.Color(6, 0.4, 0.16), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(0, h, lz);
    m.userData.reticle = true;
    group.add(m);
  };
  // A cut-out at the back lens: with your eye to it, you see the world and not the inside of the tube.
  const window_ = (geometry, h, wz) => {
    const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false }));
    m.position.set(0, h, wz);
    m.renderOrder = -1;
    m.visible = false;
    m.userData.window = true;
    group.add(m);
  };
  const { optic } = kit;
  if (optic === 'dot') {
    const r = small ? 0.011 : 0.0155;
    const h = y + (small ? 0.0175 : 0.034);
    const len = small ? 0.012 : 0.036;
    b.add('steel', turned([[r, z - len], [r * 1.16, z - len], [r * 1.2, z - len * 0.7], [r * 1.12, z + len * 0.6], [r * 1.22, z + len * 0.7], [r * 1.22, z + len], [r, z + len], [r, z - len]], 48), { at: [0, h, 0], color: DARK });
    b.add('steel', plate([[z - 0.016, y], [z + 0.016, y], [z + 0.011, h - r], [z - 0.011, h - r]], 0.018, { bevel: 0.002 }), { color: DARK });
    if (!small) {
      b.add('steel', turned([[0, 0], [0.0075, 0], [0.0075, 0.009], [0.006, 0.0105], [0, 0.0105]], 24), { at: [r, h, z], turn: [0, Math.PI / 2, 0], color: DARK });
      b.add('steel', block(0.028, 0.007, 0.03, 0.002), { at: [0, y + 0.003, z], color: DARK });
    }
    b.add('glass', new THREE.CircleGeometry(r, 40), { at: [0, h, z - len * 0.75] });
    lens('dot', h, r * 1.4, z + len * 0.97);
    window_(new THREE.CircleGeometry(r, 48), h, z + len * 0.95);
    return { h, z: z + len, eye: small ? 0.3 : 0.15 };
  }
  if (optic === 'holo') {
    const h = y + 0.035;
    const f = outline([[-0.021, -0.021], [0.021, -0.021], [0.021, 0.014], [0.015, 0.021], [-0.015, 0.021], [-0.021, 0.014]]);
    f.holes.push(outline([[-0.0165, -0.0145], [-0.0165, 0.0125], [-0.0125, 0.017], [0.0125, 0.017], [0.0165, 0.0125], [0.0165, -0.0145]]));
    b.add('steel', new THREE.ExtrudeGeometry(f, { depth: 0.05, bevelSize: 0.0016, bevelThickness: 0.0016, bevelSegments: 3 }), { at: [0, h, z - 0.036], color: DARK });
    b.add('steel', block(0.034, 0.016, 0.092, 0.004), { at: [0, y + 0.0085, z - 0.004], color: DARK });
    for (const s of [0, 1]) b.add('poly', block(0.008, 0.004, 0.008, 0.0015), { at: [(s - 0.5) * 0.015, y + 0.0115, z + 0.0425], color: '#dddddd' });
    b.add('glass', new THREE.PlaneGeometry(0.033, 0.031), { at: [0, h + 0.001, z - 0.024] });
    lens('holo', h, 0.029, z + 0.0135);
    window_(new THREE.PlaneGeometry(0.033, 0.029), h - 0.0005, z + 0.013);
    return { h, z: z + 0.018, eye: 0.16 };
  }
  if (optic === 'scope') {
    const h = y + 0.042;
    const c = z - 0.01;
    b.add('steel', turned([[0.0165, c - 0.085], [0.0212, c - 0.085], [0.0222, c - 0.078], [0.0222, c - 0.048], [0.0165, c - 0.03], [0.0165, c + 0.032], [0.0205, c + 0.045], [0.0212, c + 0.074], [0.0196, c + 0.08], [0.0162, c + 0.08], [0.0142, c + 0.03], [0.0142, c - 0.03], [0.0165, c - 0.085]], 56), { at: [0, h, 0], color: DARK });
    for (const [t, s] of [[[-Math.PI / 2, 0, 0], [0, 0.0165, 0]], [[0, Math.PI / 2, 0], [0.0165, 0, 0]]]) b.add('steel', turned([[0, 0], [0.009, 0], [0.009, 0.004], [0.0082, 0.005], [0.0082, 0.014], [0, 0.0145]], 28), { at: [s[0], h + s[1], c], turn: t, color: DARK });
    for (const dz of [-0.026, 0.026]) {
      b.add('steel', plate([[c + dz - 0.008, y], [c + dz + 0.008, y], [c + dz + 0.007, h - 0.01], [c + dz - 0.007, h - 0.01]], 0.02, { bevel: 0.002 }), { color: DARK });
      b.add('steel', new THREE.TorusGeometry(0.0172, 0.0026, 10, 40), { at: [0, h, c + dz], size: [1, 1, 3], color: DARK });
    }
    b.add('steel', block(0.026, 0.008, 0.09, 0.002), { at: [0, y + 0.003, c], color: DARK });
    b.add('red', block(0.0025, 0.0018, 0.045, 0.0008, 2), { at: [0, h + 0.0218, c - 0.058] }); // glowing fibre
    b.add('glass', new THREE.CircleGeometry(0.0165, 40), { at: [0, h, c - 0.082] });
    lens('scope', h, 0.0324, c + 0.0795);
    window_(new THREE.CircleGeometry(0.0162, 56), h, c + 0.079);
    return { h, z: c + 0.08, eye: 0.062 };
  }
  // Iron sights: a ring at the back, a post at the front.
  const h = small ? y + 0.0065 : y + 0.027;
  const back = at.back;
  if (small) {
    for (const s of [-1, 1]) b.add('steel', block(0.0055, 0.0062, 0.006, 0.001), { at: [s * 0.0052, y + 0.0036, back], color: DARK });
    b.add('steel', block(0.003, 0.0062, 0.005, 0.0008), { at: [0, y + 0.0036, at.front], color: DARK });
    b.add('green', new THREE.CircleGeometry(0.0011, 14), { at: [0, y + 0.0052, at.front + 0.0027] });
    for (const s of [-1, 1]) b.add('green', new THREE.CircleGeometry(0.001, 14), { at: [s * 0.0052, y + 0.0048, back + 0.0032] });
  } else {
    b.add('steel', new THREE.TorusGeometry(0.0068, 0.0019, 12, 36), { at: [0, h, back], color: DARK });
    b.add('steel', plate([[back - 0.005, y], [back + 0.005, y], [back + 0.0028, h - 0.006], [back - 0.0028, h - 0.006]], 0.011, { bevel: 0.0012 }), { color: DARK });
    for (const s of [-1, 1]) b.add('steel', plate([[back - 0.006, y], [back + 0.007, y], [back + 0.004, h + 0.004], [back - 0.002, h + 0.004]], 0.0025, { bevel: 0.0008 }), { at: [s * 0.0125, 0, 0], color: DARK });
    const fy = at.frontBase ?? y;
    for (const s of [-1, 1]) b.add('steel', plate([[at.front - 0.007, fy], [at.front + 0.007, fy], [at.front + 0.003, h + 0.008], [at.front - 0.003, h + 0.008]], 0.0025, { bevel: 0.0008 }), { at: [s * 0.0095, 0, 0], color: DARK });
    b.add('steel', block(0.02, 0.008, 0.018, 0.002), { at: [0, fy + 0.002, at.front], color: DARK });
    b.add('steel', block(0.0026, h - fy, 0.0026, 0.0006), { at: [0, (h + fy) / 2 - 0.001, at.front], color: DARK });
    b.add('green', new THREE.CircleGeometry(0.0013, 14), { at: [0, h - 0.002, at.front + 0.0016] });
  }
  return { h, z: back, eye: small ? 0.32 : 0.12 };
}

function addMuzzle(b, kit, at, y) {
  const { tip, bore: r } = at;
  if (kit.muzzle === 'silencer') {
    const len = at.small ? 0.125 : 0.165;
    const R = at.small ? 0.0135 : 0.0185;
    b.add('steel', turned([[r, tip + 0.012], [R * 0.8, tip + 0.01], [R, tip], [R, tip - len + 0.012], [R * 1.04, tip - len + 0.011], [R * 1.04, tip - len + 0.003], [R * 0.94, tip - len], [0.005, tip - len], [0.005, tip - len + 0.03]], 48), { at: [0, y, 0], color: '#4a4d50' });
    for (let i = 0; i < 5; i++) b.add('steel', turned([[R, 0], [R * 1.03, 0.0008], [R * 1.03, 0.0032], [R, 0.004]], 48), { at: [0, y, tip - 0.012 - i * 0.0085], color: DARK });
    return tip - len;
  }
  if (kit.muzzle === 'brake') {
    const len = at.small ? 0.036 : 0.062;
    const R = r * 1.62;
    const n = 3;
    // Baffles with gaps you can see through.
    b.add('steel', turned([[r * 0.7, tip], [r * 1.02, tip], [r * 1.02, tip - len], [r * 0.7, tip - len]], 32), { at: [0, y, 0], color: '#2c2e30' });
    for (let i = 0; i <= n; i++) b.add('steel', turned([[r * 0.8, 0.0035], [R, 0.0035], [R * 1.05, 0.002], [R * 1.05, -0.002], [R, -0.0035], [r * 0.8, -0.0035]], 32), { at: [0, y, tip - 0.004 - (i * (len - 0.008)) / n], color: STEEL });
    for (const s of [-1, 1]) b.add('steel', block(0.003, R * 1.5, len, 0.001), { at: [0, y + s * R * 0.72, tip - len / 2], turn: [0, 0, Math.PI / 2], color: STEEL });
    return tip - len;
  }
  if (at.small) return tip;
  // A plain flash hider.
  b.add('steel', turned([[r, tip + 0.004], [r * 1.42, tip + 0.002], [r * 1.42, tip - 0.014], [r * 1.3, tip - 0.016], [r * 0.75, tip - 0.016]], 32), { at: [0, y, 0], color: DARK });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.add('steel', block(0.0042, 0.003, 0.03, 0.0008), { at: [Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25, tip - 0.03], turn: [0, 0, a + Math.PI / 2], color: DARK });
  }
  b.add('steel', turned([[r * 0.95, tip - 0.044], [r * 1.42, tip - 0.044], [r * 1.42, tip - 0.049], [r * 0.95, tip - 0.049]], 32), { at: [0, y, 0], color: DARK });
  return tip - 0.049;
}

function addUnder(b, kit, at) {
  if (!at.under) return null;
  const [y, z] = at.under;
  if (kit.under === 'vertical') {
    b.add('poly', turned([[0, 0], [0.0145, 0], [0.0155, 0.004], [0.0145, 0.012], [0.0165, 0.03], [0.0155, 0.05], [0.0168, 0.07], [0.016, 0.09], [0.0125, 0.096], [0, 0.097]], 32), { at: [0, y + 0.003, z], turn: [Math.PI / 2, 0, 0], color: POLY });
    for (let i = 0; i < 6; i++) b.add('poly', new THREE.TorusGeometry(0.0158, 0.0012, 8, 32), { at: [0, y - 0.022 - i * 0.011, z], turn: [Math.PI / 2, 0, 0], color: '#bbbbbb' });
    b.add('steel', block(0.026, 0.008, 0.036, 0.002), { at: [0, y + 0.002, z], color: DARK });
    return { at: [0, y - 0.045, z], fist: true };
  }
  if (kit.under === 'angled') {
    b.add('poly', plate([[z - 0.07, y + 0.005], [z + 0.06, y + 0.005], [z + 0.062, y - 0.032], [z + 0.05, y - 0.041], [z + 0.035, y - 0.037], [z - 0.045, y - 0.008], [z - 0.07, y - 0.003]], 0.031, { bevel: 0.009 }), {});
    return { at: [0, y - 0.022, z + 0.015] };
  }
  if (kit.under === 'launcher') {
    const c = y - 0.026;
    b.add('steel', turned([[0.0165, z - 0.1], [0.0225, z - 0.1], [0.0235, z - 0.095], [0.0225, z - 0.085], [0.0225, z + 0.05], [0.025, z + 0.054], [0.025, z + 0.094], [0.02, z + 0.1], [0, z + 0.1]], 48), { at: [0, c, 0], color: '#54575b' });
    b.add('steel', turned([[0.0165, z - 0.1], [0.0165, z + 0.02], [0, z + 0.02]], 32), { at: [0, c, 0], color: '#1a1b1c' });
    for (let i = 0; i < 9; i++) b.add('poly', new THREE.TorusGeometry(0.0232, 0.0022, 8, 40), { at: [0, c, z - 0.066 + i * 0.012], color: '#cccccc' });
    b.add('steel', plate([[z - 0.05, y + 0.006], [z + 0.08, y + 0.006], [z + 0.08, c + 0.012], [z - 0.05, c + 0.012]], 0.02, { bevel: 0.002 }), { color: DARK });
    b.add('steel', plate([[z + 0.06, c - 0.022], [z + 0.09, c - 0.022], [z + 0.082, c - 0.04], [z + 0.066, c - 0.04]], 0.006, { bevel: 0.001, holes: [outline([[z + 0.066, c - 0.025], [z + 0.069, c - 0.036], [z + 0.079, c - 0.036], [z + 0.084, c - 0.025]])] }), { color: STEEL });
    return { at: [0, c - 0.022, z - 0.02], low: true };
  }
  return null;
}

/** Returns where the beam leaves, if there is one. */
function addSide(b, kit, at) {
  const [x, y, z] = at.side;
  if (kit.side === 'laser') {
    b.add('steel', block(0.02, 0.024, 0.062, 0.003), { at: [x - 0.012, y, z], color: '#4c4f45' });
    b.add('steel', turned([[0.0062, 0.008], [0.0062, -0.004], [0.0045, -0.004]], 24), { at: [x - 0.012, y + 0.003, z - 0.032], color: DARK });
    b.add('red', new THREE.CircleGeometry(0.0038, 20), { at: [x - 0.012, y + 0.003, z - 0.0345], turn: [0, Math.PI, 0] });
    b.add('poly', block(0.004, 0.006, 0.014, 0.0015), { at: [x - 0.0232, y, z + 0.012], color: '#ff9a4a' });
    return { at: [x - 0.012, y + 0.003, z - 0.036], kind: 'laser' };
  }
  if (kit.side === 'torch') {
    const dy = at.small ? -0.002 : 0;
    const dx = at.small ? 0 : -0.016;
    b.add('steel', turned([[0.0105, z - 0.045], [0.0142, z - 0.045], [0.0142, z - 0.028], [0.0105, z - 0.018], [0.0105, z + 0.034], [0.0118, z + 0.036], [0.0118, z + 0.046], [0, z + 0.048]], 32), { at: [x + dx, y + dy, 0], color: DARK });
    for (let i = 0; i < 6; i++) b.add('steel', new THREE.TorusGeometry(0.0108, 0.0008, 6, 28), { at: [x + dx, y + dy, z - 0.004 + i * 0.006], color: STEEL });
    b.add('steel', block(0.016, 0.012, 0.024, 0.003), { at: [x + dx * 0.4, y + 0.004, z], color: DARK });
    b.add('white', new THREE.CircleGeometry(0.0108, 28), { at: [x + dx, y + dy, z - 0.043], turn: [0, Math.PI, 0] });
    return { at: [x + dx, y + dy, z - 0.047], kind: 'torch' };
  }
  return null;
}

const cache = new Map(); // finished geometry, shared by everyone carrying the same gun

/** A complete gun: { group, body, mag, action, mounts }. */
export function buildGun(id, kit) {
  const key = `${id}|${kit.optic}|${kit.muzzle}|${kit.under}|${kit.mag}|${kit.side}`;
  const group = new THREE.Group();
  const extras = new THREE.Group();
  let made = cache.get(key);
  if (!made) {
    const [b, m, a] = [new Parts(), new Parts(), new Parts()];
    const at = BODIES[id](b, m, a, kit);
    const sight = addOptic(id === 'tala' && kit.optic === 'dot' ? a : b, kit, at, extras);
    const tip = addMuzzle(b, kit, at, id === 'barako' ? 0.006 : 0);
    const under = addUnder(b, kit, at);
    const side = addSide(b, kit, at);
    made = { at, sight, tip, under, side, extras, geo: [b, m, a].map((p) => p.merge(5.5)) };
    cache.set(key, made);
  }
  const mat = { ...materials(), paint: finish(kit.finish) };
  const part = (set) => {
    const g = new THREE.Group();
    for (const [k, geo] of Object.entries(set)) {
      const mesh = new THREE.Mesh(geo, mat[k]);
      mesh.castShadow = !['glass', 'red', 'white', 'green'].includes(k);
      mesh.receiveShadow = true;
      mesh.name = k;
      g.add(mesh);
    }
    return g;
  };
  const [body, mag, action] = made.geo.map(part);
  group.add(body, mag, action, made.extras.clone());
  const { at, sight, tip, under, side } = made;
  return {
    id, group, body, mag, action,
    mounts: {
      muzzle: new THREE.Vector3(0, id === 'barako' ? 0.006 : 0, tip), sight, side, under,
      hold: under ?? (at.grab ? { at: [0, at.grab[0], at.grab[1]] } : null),
      optic: [0, sight.h, sight.z - 0.03], mag: at.small ? [0, -0.13, 0.05] : [0, -0.14, -0.1], rail: at.side, low: at.under ? [0, ...at.under] : [0, -0.03, -0.1], eject: [0.024, 0.004, -0.05],
    },
  };
}

export function forgetGuns() {
  for (const m of cache.values()) for (const set of m.geo) for (const g of Object.values(set)) g.dispose();
  cache.clear();
}
