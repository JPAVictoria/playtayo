import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BARRIERS, CATWALK, CONTAINER, CONTAINERS, DOOR, FIRES, LAMPS, PROPS, SANDBAGS, STACKS, STAIRS, SUPPLY, TOWERS, WALLS } from '../level.js';
import { EDGE, HANGAR } from '../constants.js';
import { Parts, block, plate, turned } from './shapes.js';
import { propParts } from './assets.js';
import { wear } from './skins.js';

// The depot at night: a flooded yard, a holed hangar, containers, towers and the port beyond.

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const MOON = v(0.52, 0.8, 0.34).normalize(); // towards the moon

/** Give a box's texture real-world scale, whatever its size. */
function metric(g, k) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  g.setAttribute('uv', uv);
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    if (ay > ax && ay > az) uv.setXY(i, p.getX(i) * k, p.getZ(i) * k);
    else if (ax > az) uv.setXY(i, p.getZ(i) * k, p.getY(i) * k);
    else uv.setXY(i, p.getX(i) * k, p.getY(i) * k);
  }
  return g;
}

const surface = (set, o = {}) => new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.arm, metalnessMap: o.metalness ? set.arm : null, aoMap: null, ...o });

// Cheap noise shared by the painted surfaces.
const NOISE = /* glsl */ `
  float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise3(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

/** Paint that has lived outdoors: rust in the hollows and along the bottom, streaks, damp. */
function weathered(material, rust, amount = 1) {
  material.onBeforeCompile = (s) => {
    s.uniforms.uRust = { value: rust.map };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vOut;').replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vec4 atW = vec4(transformed, 1.0);
      vec3 outW = objectNormal;
      #ifdef USE_INSTANCING
        atW = instanceMatrix * atW; outW = mat3(instanceMatrix) * outW;
      #endif
      vAt = (modelMatrix * atW).xyz; vOut = mat3(modelMatrix) * outW;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uRust; varying vec3 vAt; varying vec3 vOut; float gRust; ${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 on = abs(normalize(vOut));
        vec2 ruv = on.y > 0.6 ? vAt.xz : (on.x > on.z ? vAt.zy : vAt.xy);
        vec3 rusty = texture2D(uRust, ruv * 0.42).rgb;
        float streak = noise3(vec3(ruv.x * 7.0, ruv.y * 0.55, 3.0));
        float patchy = noise3(vAt * 1.7) * 0.6 + noise3(vAt * 6.1) * 0.4;
        gRust = smoothstep(0.62, 0.8, patchy * 0.75 + streak * 0.28 + exp(-vAt.y * 2.4) * 0.22) * ${amount.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + 0.4 * streak), rusty * vec3(0.62, 0.42, 0.32), gRust);
        diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 0.35, vAt.y));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.92, gRust);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - gRust * 0.8;');
  };
  material.customProgramCacheKey = () => `weathered${amount}`;
  return material;
}

/** Corrugated steel sheet, really folded: in x, y with ribs along y. */
function ribbed(w, h, pitch, depth, thick = 0) {
  const n = Math.round(w / pitch);
  const p = w / n;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + i * p;
    pts.push([x, 0], [x + p * 0.28, 0], [x + p * 0.42, depth], [x + p * 0.86, depth]);
  }
  pts.push([w / 2, 0]);
  const pos = [];
  const nor = [];
  const idx = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nn = [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l];
    const k = pos.length / 3;
    pos.push(a[0], 0, a[1], b[0], 0, b[1], a[0], h, a[1], b[0], h, b[1]);
    for (let j = 0; j < 4; j++) nor.push(...nn);
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  return thick ? g : g;
}

function container() {
  const { l, w, h } = CONTAINER;
  const b = new Parts();
  const side = ribbed(l - 0.2, h - 0.3, 0.19, 0.034);
  for (const s of [-1, 1]) b.add('paint', side, { at: [0, 0.16, s * (w / 2 - 0.045)], turn: [0, s > 0 ? 0 : Math.PI, 0] });
  b.add('paint', ribbed(w - 0.2, h - 0.3, 0.19, 0.034), { at: [-l / 2 + 0.045, 0.16, 0], turn: [0, -Math.PI / 2, 0] });
  b.add('paint', ribbed(l - 0.1, w - 0.1, 0.21, 0.02), { at: [0, h - 0.05, w / 2 - 0.05], turn: [-Math.PI / 2, 0, 0] });
  // Frame and corner castings.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.add('paint', block(0.13, h - 0.1, 0.13, 0.012), { at: [x * (l / 2 - 0.07), h / 2, z * (w / 2 - 0.07)] });
    for (const y of [0.062, h - 0.062]) {
      b.add('steel', block(0.178, 0.118, 0.162, 0.014), { at: [x * (l / 2 - 0.088), y, z * (w / 2 - 0.08)], color: '#8d8d88' });
      b.add('steel', turned([[0, 0], [0.034, 0], [0.034, 0.002], [0, 0.002]], 20), { at: [x * (l / 2 - 0.088), y, z * (w / 2 + 0.001)], size: [1.3, 0.9, 1], color: '#111111' });
    }
  }
  for (const y of [0.09, h - 0.07]) {
    for (const z of [-1, 1]) b.add('paint', block(l - 0.3, 0.12, 0.07, 0.012), { at: [0, y, z * (w / 2 - 0.045)] });
    for (const x of [-1, 1]) b.add('paint', block(0.07, 0.12, w - 0.3, 0.012), { at: [x * (l / 2 - 0.045), y, 0] });
  }
  // Doors, with locking bars, cams, handles and hinges.
  const x = l / 2 - 0.05;
  for (const s of [-1, 1]) {
    b.add('paint', block(0.05, h - 0.3, w / 2 - 0.12, 0.01), { at: [x, h / 2, s * (w / 4 - 0.02)] });
    for (let i = 0; i < 4; i++) b.add('paint', block(0.02, 0.42, w / 2 - 0.26, 0.012), { at: [x + 0.03, 0.46 + i * 0.555, s * (w / 4 - 0.02)] });
    for (const z of [0.2, 0.42]) {
      const zz = s * (0.06 + z * 1.6 - 0.12);
      b.add('steel', turned([[0.017, 0.12], [0.017, h - 0.12]], 18), { at: [x + 0.075, 0, zz], turn: [-Math.PI / 2, 0, 0], color: '#b8b8b2' });
      for (const y of [0.2, 0.9, 1.65, h - 0.2]) b.add('steel', block(0.04, 0.07, 0.085, 0.008), { at: [x + 0.065, y, zz], color: '#94948e' });
      b.add('steel', block(0.02, 0.03, 0.36, 0.008), { at: [x + 0.1, 1.08, zz + s * 0.13], turn: [0.08 * s, 0, 0], color: '#a4a49e' });
    }
    for (let i = 0; i < 4; i++) b.add('steel', block(0.07, 0.12, 0.06, 0.008), { at: [x + 0.02, 0.42 + i * 0.58, s * (w / 2 - 0.1)], color: '#8a8a84' });
    b.add('steel', block(0.02, h - 0.32, 0.022, 0.006), { at: [x + 0.024, h / 2, s * 0.012], color: '#1b1b1b' });
  }
  b.add('steel', block(l - 0.2, 0.02, w - 0.2, 0.004), { at: [0, 0.05, 0], color: '#222222' });
  return b.merge();
}

/** One sandbag: a slumped pillow with a seam. */
function sandbag() {
  const g = new THREE.SphereGeometry(1, 22, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const sq = (a, k) => Math.sign(a) * Math.abs(a) ** k;
    const lump = 1 + 0.03 * Math.sin(x * 9 + z * 5) + 0.02 * Math.sin(z * 17 - x * 6);
    p.setXYZ(i, sq(x, 0.62) * 0.27, sq(y, 0.8) * 0.088 * lump - 0.012 * x * x, sq(z, 0.7) * 0.165 * lump);
  }
  g.computeVertexNormals();
  return metric(g, 3);
}

/** A timber ammunition crate with battens, rope handles and steel corners. Unit size, scaled per use. */
function timber(b, x, z, w, h, d, y, yaw) {
  const put = (mat, g, px, py, pz, o = {}) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    b.add(mat, g, { at: [x + px * c + pz * s, y + py, z - px * s + pz * c], turn: [0, yaw, 0], ...o });
  };
  const n = Math.max(3, Math.round(h / 0.15));
  for (let i = 0; i < n; i++) {
    const yy = (i + 0.5) * (h / n);
    const col = ['#8b8f63', '#7f8459', '#969968'][(i + Math.round(x * 7)) % 3];
    for (const s of [-1, 1]) {
      put('wood', block(w - 0.02, h / n - 0.007, 0.028, 0.004, 2), 0, yy, s * (d / 2 - 0.03), { color: col });
      put('wood', block(0.028, h / n - 0.007, d - 0.06, 0.004, 2), s * (w / 2 - 0.03), yy, 0, { color: col });
    }
  }
  put('wood', block(w - 0.01, 0.03, d - 0.01, 0.005, 2), 0, h - 0.015, 0, { color: '#8b8f63' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put('wood', block(0.085, h - 0.004, 0.028, 0.005, 2), sx * (w / 2 - 0.1), h / 2, sz * (d / 2 - 0.013), { color: '#6f744c' });
    put('steel', block(0.05, 0.05, 0.05, 0.006), sx * (w / 2 - 0.02), h - 0.024, sz * (d / 2 - 0.02), { color: '#555550' });
    put('steel', block(0.05, 0.05, 0.05, 0.006), sx * (w / 2 - 0.02), 0.026, sz * (d / 2 - 0.02), { color: '#555550' });
  }
  for (const sx of [-1, 1]) put('wood', new THREE.TorusGeometry(0.085, 0.011, 10, 24, Math.PI), sx * (w / 2 + 0.002), h * 0.62, 0, { turn: [Math.PI, yaw + Math.PI / 2, 0], color: '#a58d5c' });
  for (const sx of [-0.28, 0.28]) put('steel', block(0.045, 0.1, 0.014, 0.004), sx * w, h - 0.07, d / 2 + 0.004, { color: '#4c4c48' });
}

const beam = (b, mat, from, to, w, h, o) => {
  // An I-beam between two points.
  const d = v(...to).sub(v(...from));
  const l = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), d.normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  const at = v(...from).add(v(...to)).multiplyScalar(0.5);
  const s = new THREE.Shape();
  const t = 0.014;
  s.setFromPoints([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + t], [t / 2, -h / 2 + t], [t / 2, h / 2 - t], [w / 2, h / 2 - t], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, h / 2 - t], [-t / 2, h / 2 - t], [-t / 2, -h / 2 + t], [-w / 2, -h / 2 + t]].map((p) => new THREE.Vector2(...p)));
  b.add(mat, new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false }).translate(0, 0, -l / 2), { at: at.toArray(), turn: [e.x, e.y, e.z], ...o });
};

// Panels missing from the roof, as [column, row, slope]: this is where the moon comes in.
const HOLES = new Set(['1,0,1', '1,1,1', '3,1,-1', '4,0,1', '4,1,1', '5,1,1', '6,0,-1', '7,0,1', '7,1,1', '2,0,1', '5,0,-1']);

function hangar(b) {
  const { x: X, z: Z, eave, ridge } = HANGAR;
  const S = '#6d6a60';
  const bays = 5;
  for (let i = 0; i <= bays; i++) {
    const x = -X + (i * X * 2) / bays;
    for (const s of [-1, 1]) {
      beam(b, 'steel', [x, 0, s * (Z - 0.12)], [x, eave, s * (Z - 0.12)], 0.2, 0.26, { color: S });
      b.add('steel', block(0.36, 0.03, 0.4, 0.006), { at: [x, 0.02, s * (Z - 0.12)], color: S });
      beam(b, 'steel', [x, eave, s * Z], [x, ridge, 0], 0.16, 0.2, { color: S });
    }
    beam(b, 'steel', [x, eave, -Z], [x, eave, Z], 0.13, 0.16, { color: S });
    // Web of the truss.
    for (let k = -3; k <= 3; k++) {
      const z = (k * Z) / 4;
      const top = eave + (ridge - eave) * (1 - Math.abs(z) / Z);
      b.add('steel', turned([[0.03, eave], [0.03, top]], 14), { at: [x, 0, z], turn: [-Math.PI / 2, 0, 0], color: S });
      const z2 = ((k + (k < 0 ? 1 : k > 0 ? -1 : 1)) * Z) / 4;
      const len = Math.hypot(z2 - z, top - eave);
      b.add('steel', turned([[0.024, 0], [0.024, len]], 12), { at: [x, top, z], turn: [Math.atan2(top - eave, z2 - z), 0, 0], color: S });
    }
  }
  // Purlins.
  for (const s of [-1, 1]) for (let k = 0; k <= 4; k++) {
    const t = k / 4;
    beam(b, 'steel', [-X, eave + 0.16 + (ridge - eave) * t, s * Z * (1 - t)], [X, eave + 0.16 + (ridge - eave) * t, s * Z * (1 - t)], 0.07, 0.12, { color: S });
  }
  // Roof sheets.
  const cols = 9;
  const slope = Math.hypot(ridge - eave, Z);
  const tilt = Math.atan2(ridge - eave, Z);
  for (let c = 0; c < cols; c++) for (let r = 0; r < 2; r++) for (const s of [-1, 1]) {
    if (HOLES.has(`${c},${r},${s}`)) continue;
    const w = (X * 2) / cols;
    const t = (r + 0.5) / 2;
    const g = ribbed(w + 0.06, slope / 2 + 0.12, 0.14, 0.028).translate(0, -(slope / 2 + 0.12) / 2, 0);
    const loose = (Math.sin(c * 12.9 + r * 78.2 + s * 3) * 43758.5) % 1;
    b.add('sheet', g, { at: [-X + (c + 0.5) * w, eave + 0.26 + (ridge - eave) * t + (r ? 0.02 : 0), s * Z * (1 - t)], turn: [s > 0 ? -Math.PI / 2 + tilt + loose * 0.02 : Math.PI / 2 - tilt, s > 0 ? 0 : 0, loose * 0.015], color: '#8a8d88' });
  }
  // Wall sheets, with the doorways framed.
  for (const w of WALLS) {
    const len = w.to - w.from;
    const mid = (w.from + w.to) / 2;
    b.add('sheet', ribbed(len, eave, 0.14, 0.03), { at: w.alongX ? [mid, 0, w.at] : [w.at, 0, mid], turn: [0, w.alongX ? 0 : Math.PI / 2, 0], color: '#8d938f' });
  }
  for (const [ax, at, from, to, y] of [[1, -Z, 5, 9, DOOR], [1, Z, -10, -6, DOOR], [1, Z, 3, 7, DOOR], [0, -X, -3.6, 3.6, DOOR + 0.8], [0, X, -3.6, 3.6, DOOR + 0.8]]) {
    const len = to - from;
    const mid = (from + to) / 2;
    b.add('sheet', ribbed(len, eave - y, 0.14, 0.03), { at: ax ? [mid, y, at] : [at, y, mid], turn: [0, ax ? 0 : Math.PI / 2, 0], color: '#8d938f' });
    const post = (p) => b.add('hazard', block(ax ? 0.14 : 0.3, y, ax ? 0.3 : 0.14, 0.015), { at: ax ? [p, y / 2, at] : [at, y / 2, p] });
    post(from);
    post(to);
    b.add('hazard', block(ax ? len + 0.14 : 0.3, 0.2, ax ? 0.3 : len + 0.14, 0.015), { at: ax ? [mid, y + 0.02, at] : [at, y + 0.02, mid] });
  }
}

function catwalk(b) {
  const { x0, x1, z0, z1, y } = CATWALK;
  const Y = '#a8842c';
  b.add('tread', metric(new THREE.BoxGeometry(x1 - x0, 0.05, z1 - z0), 1), { at: [(x0 + x1) / 2, y - 0.025, (z0 + z1) / 2] });
  for (const z of [z0 + 0.05, z1 - 0.04]) beam(b, 'steel', [x0, y - 0.12, z], [x1, y - 0.12, z], 0.09, 0.14, { color: '#5d5b52' });
  for (let x = x0; x <= x1 + 0.01; x += 3.14) {
    beam(b, 'steel', [x + 0.05, 0, z1 - 0.06], [x + 0.05, y - 0.1, z1 - 0.06], 0.12, 0.12, { color: '#5d5b52' });
    beam(b, 'steel', [x + 0.05, y - 0.8, z1 - 0.06], [x + 0.05, y - 0.12, z1 - 0.7], 0.06, 0.06, { color: '#5d5b52' });
  }
  const tube = (from, to, r = 0.021) => {
    const d = v(...to).sub(v(...from));
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), d.clone().normalize()));
    b.add('paint', turned([[r, 0], [r, d.length()]], 16), { at: from, turn: [e.x, e.y, e.z], color: Y });
  };
  for (const h of [0.5, 0.95]) tube([x0, y + h, z1 - 0.01], [x1, y + h, z1 - 0.01]);
  for (let x = x0; x <= x1; x += 1.57) tube([x, y, z1 - 0.01], [x, y + 0.95, z1 - 0.01], 0.018);
  b.add('paint', block(x1 - x0, 0.1, 0.012, 0.003), { at: [(x0 + x1) / 2, y + 0.05, z1 - 0.01], color: Y });
  // Stairs.
  const s0 = STAIRS[0];
  for (const s of STAIRS) {
    b.add('tread', metric(new THREE.BoxGeometry(0.54, 0.035, z1 - z0 - 0.1), 1.4), { at: [(s.x0 + s.x1) / 2, s.y1 - 0.018, (z0 + z1) / 2] });
    b.add('hazard', block(0.035, 0.05, z1 - z0 - 0.1, 0.006), { at: [s.x0 + 0.01, s.y1 - 0.024, (z0 + z1) / 2] });
  }
  for (const z of [z0 + 0.03, z1 - 0.03]) {
    beam(b, 'steel', [s0.x0 - 0.1, 0.05, z], [x0, y - 0.1, z], 0.05, 0.28, { color: '#5d5b52' });
    if (z > z0 + 0.1) {
      tube([s0.x0, 1.2, z], [x0, y + 0.95, z]);
      for (let i = 0; i <= 5; i++) tube([s0.x0 + i, 0.3 + i * 0.6, z], [s0.x0 + i, 1.2 + i * 0.55, z], 0.016);
    }
  }
}

function towers(b, glows) {
  for (const t of TOWERS) {
    const s = Math.sign(-t.x);
    for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) beam(b, 'steel', [t.x + x, 0, t.z + z], [t.x + x * 0.6, 9, t.z + z * 0.6], 0.09, 0.09, { color: '#77776f' });
    for (let i = 0; i < 9; i++) {
      const k = 1 - (i / 9) * 0.4;
      for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        const a = [t.x + ax * 0.45 * k, i, t.z + az * 0.45 * k];
        const c = [t.x + bx * 0.45 * k, i + 1, t.z + bz * 0.45 * k];
        beam(b, 'steel', a, c, 0.04, 0.04, { color: '#77776f' });
      }
    }
    // A bank of six lamps, tipped down at the yard.
    const yaw = Math.atan2(-t.x, -t.z);
    const f = v(Math.sin(yaw), 0, Math.cos(yaw));
    const r = v(Math.cos(yaw), 0, -Math.sin(yaw));
    b.add('steel', block(2.2, 0.1, 0.1, 0.01), { at: [t.x, 8.7, t.z], turn: [0, yaw, 0], color: '#55554f' });
    b.add('steel', block(2.2, 0.1, 0.1, 0.01), { at: [t.x, 9.35, t.z], turn: [0, yaw, 0], color: '#55554f' });
    for (let i = 0; i < 6; i++) {
      const p = v(t.x, 8.7 + (i > 2 ? 0.65 : 0), t.z).addScaledVector(r, ((i % 3) - 1) * 0.78).addScaledVector(f, 0.2);
      const o = { turn: [0.5, yaw, 0] };
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, 0, 0))));
      o.turn = [e.x, e.y, e.z];
      b.add('steel', block(0.56, 0.46, 0.2, 0.03, 4), { at: p.toArray(), ...o, color: '#3c3d3a' });
      const q = v(0, 0, 0.106).applyEuler(e).add(p);
      (glows[s > 0 ? 'cool' : 'warm'] ??= []).push(new THREE.PlaneGeometry(0.47, 0.37).applyMatrix4(new THREE.Matrix4().compose(q, new THREE.Quaternion().setFromEuler(e), v(1, 1, 1))));
    }
  }
}

/** The port over the wall: cranes, sheds and lights, seen only as shapes. */
function skyline(b, glows) {
  const K = '#ffffff';
  const crane = (x, z, h, yaw, reach) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const at = (px, py, pz) => [x + px * c + pz * s, py, z - px * s + pz * c];
    for (const px of [-5, 5]) for (const pz of [-4, 4]) beam(b, 'far', at(px, 0, pz), at(px * 0.8, h, pz * 0.8), 1, 1, { color: K });
    for (const pz of [-3.4, 3.4]) {
      beam(b, 'far', at(-9, h, pz), at(reach, h, pz), 0.9, 1.3, { color: K });
      beam(b, 'far', at(-4, h, pz), at(-1, h + 12, 0), 0.7, 0.7, { color: K });
      beam(b, 'far', at(-1, h + 12, 0), at(reach * 0.8, h, pz), 0.18, 0.18, { color: K });
      beam(b, 'far', at(-1, h + 12, 0), at(-9, h, pz), 0.18, 0.18, { color: K });
    }
    for (let i = 0; i < 12; i++) beam(b, 'far', at(-8 + ((reach + 8) * i) / 12, h, -3.4), at(-8 + ((reach + 8) * (i + 1)) / 12, h, 3.4), 0.25, 0.25, { color: K });
    for (const p of [at(-1, h + 12.4, 0), at(reach, h + 1, 0), at(-9, h + 1, 0)]) (glows.beacon ??= []).push(new THREE.SphereGeometry(0.42, 14, 10).translate(...p));
    for (let i = 0; i < 5; i++) (glows.cool ??= []).push(new THREE.SphereGeometry(0.2, 10, 8).translate(...at(2 + (i * (reach - 4)) / 5, h - 1, 0)));
  };
  crane(-46, -64, 26, 0.5, 34);
  crane(8, -78, 30, 0.1, 38);
  crane(66, -40, 24, 2.4, 32);
  crane(72, 34, 28, 3.4, 34);
  crane(-74, 26, 25, -0.4, 30);
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rnd() * 0.1;
    const d = 52 + rnd() * 52;
    const [w, h, l] = [8 + rnd() * 16, 5 + rnd() * 13, 8 + rnd() * 14];
    const [x, z] = [Math.cos(a) * d * 1.15, Math.sin(a) * d];
    b.add('far', new THREE.BoxGeometry(w, h, l), { at: [x, h / 2, z], turn: [0, -a, 0] });
    for (let k = 0; k < 5; k++) if (rnd() < 0.5) {
      const g = new THREE.PlaneGeometry(0.9 + rnd() * 1.6, 0.5).rotateY(-Math.PI / 2).translate(-w / 2 - 0.05, h * (0.3 + rnd() * 0.55) - h / 2, (rnd() - 0.5) * l * 0.85).rotateY(-a).translate(x, h / 2, z);
      (rnd() < 0.7 ? (glows.window ??= []) : (glows.cool ??= [])).push(g);
    }
  }
}

function perimeter(b) {
  // Upright concrete slabs with a splayed foot, shoulder to shoulder, and wire along the top.
  const slab = plate([[-0.09, 4.2], [0.09, 4.2], [0.16, 0.75], [0.62, 0.35], [0.62, 0], [-0.4, 0], [-0.4, 0.35], [-0.16, 0.75]], 1.96, { bevel: 0.035 });
  metric(slab, 0.4);
  const put = (x, z, yaw, i) => b.add('concrete', slab, { at: [x, 0, z], turn: [0, yaw, (Math.sin(i * 91.7) * 0.004)], color: ['#ffffff', '#e4e2dc', '#f1efe9', '#d6d5cf'][i % 4] });
  let i = 0;
  for (let x = -EDGE.x - 1; x <= EDGE.x + 1; x += 2) {
    put(x, -EDGE.z - 0.62, -Math.PI / 2 + Math.PI / 2, i++);
    put(x, EDGE.z + 0.62, Math.PI, i++);
  }
  for (let z = -EDGE.z; z <= EDGE.z + 1; z += 2) {
    put(-EDGE.x - 0.62, z, Math.PI / 2, i++);
    put(EDGE.x + 0.62, z, -Math.PI / 2, i++);
  }
  const coil = (len) => {
    const pts = [];
    const turns = len / 0.42;
    for (let k = 0; k <= turns * 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      pts.push(v((k / 14) * 0.42 - len / 2, Math.sin(a) * 0.32, Math.cos(a) * 0.32));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, 0.008, 3);
  };
  const [lx, lz] = [coil(EDGE.x * 2 + 1), coil(EDGE.z * 2 + 1)];
  for (const s of [-1, 1]) {
    b.add('steel', lx, { at: [0, 4.46, s * (EDGE.z + 0.62)], color: '#8c8d88' });
    b.add('steel', lz, { at: [s * (EDGE.x + 0.62), 4.46, 0], turn: [0, Math.PI / 2, 0], color: '#8c8d88' });
  }
}

export const GLOW = { cool: [15, 18, 24], warm: [26, 14, 5], lamp: [24, 13, 4.6], beacon: [16, 0.6, 0.3], window: [2.2, 1.3, 0.5], ember: [20, 5, 0.8], supply: [1.2, 7, 2.2] };

export function makeWorld(scene, assets, renderer, water) {
  scene.background = assets.sky;
  scene.backgroundIntensity = 0.05;
  scene.backgroundRotation.y = 0.45;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(assets.sky);
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.16;
  scene.environmentRotation.y = 0.45;

  const M = {
    concrete: weathered(surface(assets.wall, { vertexColors: true, roughness: 1 }), assets.rust, 0.12),
    steel: weathered(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.55, roughnessMap: wear(), side: THREE.DoubleSide }), assets.rust, 0.85),
    paint: weathered(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.55, roughnessMap: wear(), side: THREE.DoubleSide }), assets.rust, 1),
    sheet: weathered(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.6, roughnessMap: wear(), side: THREE.DoubleSide }), assets.rust, 1),
    tread: surface(assets.plate, { metalness: 0.9, roughness: 0.9 }),
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, roughnessMap: wear() }),
    hazard: weathered(new THREE.MeshStandardMaterial({ map: stripes(), metalness: 0.2, roughness: 0.6 }), assets.rust, 0.7),
    far: new THREE.MeshStandardMaterial({ color: '#0b1016', roughness: 1, vertexColors: true }),
  };
  const b = new Parts(9);
  const glows = {};
  hangar(b);
  catwalk(b);
  towers(b, glows);
  perimeter(b);
  skyline(b, glows);
  for (const s of STACKS) {
    // Fill each stack with a few crates of believable size.
    const rows = Math.max(1, Math.round(s.h / 0.65));
    const nx = Math.max(1, Math.round((s.hx * 2) / 1));
    const nz = Math.max(1, Math.round((s.hz * 2) / 0.85));
    for (let r = 0; r < rows; r++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const [w, d] = [(s.hx * 2) / nx, (s.hz * 2) / nz];
      timber(b, s.x - s.hx + (i + 0.5) * w, s.z - s.hz + (k + 0.5) * d, w - 0.03, s.h / rows - 0.006, d - 0.03, (r * s.h) / rows, Math.sin(i * 7 + k * 3 + r * 5 + s.x) * 0.018);
    }
  }
  for (const [x, z] of LAMPS) {
    // Hanging lamps: chain, bell and bulb.
    b.add('steel', turned([[0.008, 5.05], [0.008, 6.4]], 8), { at: [x, 0, z], turn: [-Math.PI / 2, 0, 0], color: '#333333' });
    b.add('paint', turned([[0.05, 5.16], [0.07, 5.12], [0.09, 5.02], [0.26, 4.9], [0.34, 4.78], [0.33, 4.775], [0.24, 4.88], [0.07, 5.0]], 44), { at: [x, 0, z], turn: [-Math.PI / 2, 0, 0], color: '#3c5244' });
    (glows.lamp ??= []).push(new THREE.SphereGeometry(0.085, 24, 16).translate(x, 4.86, z));
  }
  for (const [x, z] of FIRES) {
    // Burning drum with air holes.
    b.add('steel', turned([[0.29, 0], [0.3, 0.02], [0.29, 0.04], [0.285, 0.3], [0.3, 0.32], [0.285, 0.34], [0.285, 0.6], [0.3, 0.62], [0.285, 0.64], [0.29, 0.88], [0.27, 0.89], [0.27, 0.5]], 48), { at: [x, 0, z], turn: [-Math.PI / 2, 0, 0], color: '#6b4a34' });
    (glows.ember ??= []).push(new THREE.CircleGeometry(0.27, 32).rotateX(-Math.PI / 2).translate(x, 0.72, z));
    for (let i = 0; i < 7; i++) (glows.ember ??= []).push(new THREE.CircleGeometry(0.026, 12).translate(0, 0.2, 0.292).rotateY((i / 7) * 6.28).translate(x, 0, z));
  }
  const group = new THREE.Group();
  scene.add(group);
  const bits = b.merge();
  for (const [name, g] of Object.entries(bits)) {
    const k = name.split('|')[0];
    if (k === 'wood' || k === 'hazard') metric(g, 1.2);
    const m = new THREE.Mesh(g, M[k]);
    m.castShadow = k !== 'far';
    m.receiveShadow = k !== 'far';
    group.add(m);
  }
  const glowMats = {};
  for (const [k, list] of Object.entries(glows)) {
    glowMats[k] = new THREE.MeshBasicMaterial({ color: new THREE.Color(...GLOW[k]), side: THREE.DoubleSide, fog: k !== 'cool' });
    group.add(new THREE.Mesh(mergeGeometries(list.map((g) => g.toNonIndexed())), glowMats[k]));
  }

  // Containers: one detailed model, many copies.
  const many = (geo, mat, places, colors) => {
    const m = new THREE.InstancedMesh(geo, mat, places.length);
    places.forEach((p, i) => {
      m.setMatrixAt(i, p);
      if (colors) m.setColorAt(i, new THREE.Color(colors[i]));
    });
    m.castShadow = m.receiveShadow = true;
    m.computeBoundingSphere();
    group.add(m);
    return m;
  };
  const place = (x, y, z, yaw = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(v(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, yaw, rz, 'YXZ')), v(s, s, s));
  const spots = CONTAINERS.map((c, i) => place(c.x, c.level * CONTAINER.h, c.z, (c.turned ? Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0)));
  const box = container();
  many(box.paint, M.paint, spots, CONTAINERS.map((c) => c.paint));
  many(box.steel, M.steel, spots);

  // Sandbag walls, bag by bag.
  const bags = [];
  for (const s of SANDBAGS) {
    for (let r = 0; r < 7; r++) for (const side of [-1, 1]) {
      if (r === 6 && side > 0) continue;
      const n = Math.floor(s.len / 0.5) - (r % 2);
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 0.5;
        const o = r === 6 ? 0 : side * 0.17;
        const j = Math.sin(i * 12.3 + r * 7.7 + side) * 0.06;
        bags.push(place(s.x + (s.turned ? o : a), 0.085 + r * 0.145, s.z + (s.turned ? a : o), (s.turned ? Math.PI / 2 : 0) + j, 1, j * 0.5, j * 0.7));
      }
    }
  }
  const sack = new THREE.MeshStandardMaterial({ color: '#7d6f50', normalMap: assets.fabric, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 1 });
  const bag = sandbag();
  for (const s of SANDBAGS) {
    // One batch per wall, so walls behind you cost nothing.
    const mine = bags.filter((m) => Math.hypot(m.elements[12] - s.x, m.elements[14] - s.z) < 2.2);
    many(bag, sack, mine, mine.map((_, i) => ['#ffffff', '#dcd8cc', '#c4bda9', '#efe9da'][(i * 7) % 4]));
  }

  // Scanned props.
  const prop = (name, places, only) => propParts(assets, name, only).map(({ geometry, material }) => many(geometry, material, places));
  prop('concrete_road_barrier_02', BARRIERS.map((p, i) => place(p.x, 0, p.z, (p.turned ? Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0))));
  for (const name of new Set(PROPS.map((p) => p.name))) {
    const fix = name === 'old_military_compressor' ? new THREE.Matrix4().makeTranslation(0.42, 0, 4.2) : new THREE.Matrix4();
    prop(name, PROPS.filter((p) => p.name === name).map((p) => place(p.x, 0, p.z, p.yaw).multiply(fix)));
  }
  const crane = new THREE.Matrix4().makeRotationY(Math.PI / 2).multiply(new THREE.Matrix4().makeScale(1.38, 1, 1));
  prop('overhead_crane', [place(3.4, 5.35, 0).multiply(crane)], (n) => !/rails/.test(n));
  prop('metal_jerrycan_green', [[-26.6, -16.9, 0.4], [-26.4, -17.4, 1.2], [9.9, -5.3, 0], [26.2, 17.2, 2], [-9.2, -2.2, 0.9], [2.4, 8.4, 0.3]].map((p) => place(p[0], 0, p[1], p[2])));
  prop('old_military_crate', SUPPLY.map(([x, z]) => place(x, 0, z, z > 0 ? Math.PI : 0)));
  prop('ammo_box', SUPPLY.flatMap(([x, z]) => [[0.0, 0.42, 1.2], [0.25, 0.5, 1.7], [-0.4, 0.46, 1.5]].map(([dx, dz, yaw]) => place(x + dx, 0, z - Math.sign(z) * dz, yaw, 1.25))));
  prop('medical_box', SUPPLY.map(([x, z]) => place(x + 0.5, 0.3, z, z > 0 ? Math.PI : 0)));
  const lampStand = (n) => /standing_double_c/.test(n);
  prop('flood_lights', [[-5.2, 7.8, 2.6], [9.8, 1.4, -1.8], [-18, 9.6, 2.4], [18.4, -9.8, -0.6]].map((p) => place(p[0], 0, p[1], p[2], 1.25)), lampStand);
  // Barrels come and go, so their places are kept.
  const barrels = propParts(assets, 'Barrel_01').map(({ geometry, material }) => many(geometry, material, Array.from({ length: 12 }, () => place(0, -5, 0))));

  // Small green light on each ammo crate that is ready.
  const ready = SUPPLY.map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(...GLOW.supply) }));
    m.position.set(x, 0.33, z - Math.sign(z) * 0.2);
    group.add(m);
    return m;
  });

  // ---- Light ----
  const moon = new THREE.DirectionalLight('#a9c4ff', 2.6);
  moon.position.copy(MOON).multiplyScalar(60);
  moon.castShadow = true;
  Object.assign(moon.shadow.camera, { left: -38, right: 38, top: 34, bottom: -34, near: 5, far: 120 });
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.035;
  moon.shadow.radius = 2.6;
  scene.add(moon, moon.target);

  const spots2 = TOWERS.map((t, i) => {
    const s = new THREE.SpotLight(i ? '#ffb46a' : '#dfe9ff', i ? 620 : 480, 62, 0.62, 0.55, 1.7);
    s.position.set(t.x * 0.985, 9, t.z * 0.985);
    s.target.position.set(t.x * 0.2, 0, t.z * 0.15);
    s.castShadow = true;
    s.shadow.camera.near = 1;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.03;
    s.shadow.radius = 4;
    s.shadow.autoUpdate = false; // the view takes turns refreshing these
    scene.add(s, s.target);
    return s;
  });
  // The hanging lamps light the hangar floor; two of the three are plain points of light.
  const lamps = LAMPS.map(([x, z]) => {
    const l = new THREE.PointLight('#ffb266', 24, 14, 1.8);
    l.position.set(x, 4.6, z);
    scene.add(l);
    return l;
  });
  const fires = FIRES.map(([x, z]) => {
    const l = new THREE.PointLight('#ff7a2c', 40, 13, 1.8);
    l.position.set(x, 1.7, z);
    scene.add(l);
    return l;
  });

  // Specks drifting in the beams.
  const N = 700;
  const dust = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) dust.set([(Math.random() - 0.5) * 24, Math.random() * 7, (Math.random() - 0.5) * 24], i * 3);
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  const motes = new THREE.Points(dg, new THREE.PointsMaterial({ color: new THREE.Color(0.35, 0.4, 0.5), size: 0.016, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  motes.frustumCulled = false;
  scene.add(motes);

  return {
    moon, spots: spots2, lamps, fires, env: env.texture, group,
    update(game, camera, dt, t) {
      barrels.forEach((m) => {
        game.barrels.forEach((k, i) => m.setMatrixAt(i, k.gone ? place(0, -5, 0) : place(k.x, 0.01, k.z, i * 1.7)));
        m.instanceMatrix.needsUpdate = true;
      });
      game.supply.forEach((s, i) => (ready[i].visible = s.wait <= 0));
      fires.forEach((l, i) => (l.intensity = 34 + 11 * Math.sin(t * 11 + i * 4) + 8 * Math.sin(t * 23.7 + i)));
      // One lamp has a loose wire.
      const bad = Math.sin(t * 1.7) + Math.sin(t * 4.3) > 1.55 && Math.sin(t * 71) > 0 ? 0.25 : 1;
      lamps[2].intensity = 24 * bad;
      glowMats.beacon?.color.setRGB(...GLOW.beacon).multiplyScalar(Math.max(0.02, Math.sin(t * 2.2)) ** 3);
      const p = dg.attributes.position;
      const c = camera.position;
      const wrap = (a, m, s) => ((((a - m + s) % (2 * s)) + 2 * s) % (2 * s)) - s + m;
      for (let i = 0; i < N; i++) {
        p.setXYZ(i, wrap(p.getX(i) + dt * (0.12 + Math.sin(i + t * 0.4) * 0.1), c.x, 12), wrap(p.getY(i) + dt * Math.sin(i * 3 + t * 0.6) * 0.07, 3.5, 3.5), wrap(p.getZ(i) + dt * Math.cos(i * 7 + t * 0.3) * 0.1, c.z, 12));
      }
      p.needsUpdate = true;
    },
    dispose() {
      env.dispose();
      stripeTex?.dispose();
      stripeTex = null;
      for (const l of [moon, ...spots2]) l.dispose();
    },
  };
}

let stripeTex = null;
function stripes() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#b58a1e';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#191917';
  for (let i = -1; i < 3; i++) {
    g.beginPath();
    g.moveTo(i * 64, 128);
    g.lineTo(i * 64 + 32, 128);
    g.lineTo(i * 64 + 160, 0);
    g.lineTo(i * 64 + 128, 0);
    g.fill();
  }
  stripeTex = new THREE.CanvasTexture(c);
  stripeTex.colorSpace = THREE.SRGBColorSpace;
  stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping;
  return stripeTex;
}
