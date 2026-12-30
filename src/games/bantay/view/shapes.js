import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Modelling tools: bevelled plates, turned parts and rounded blocks, gathered by material and
// merged, so a detailed model still costs only a few draw calls.

/** A flat outline in [z, y] points, cut to a width across x, with rounded edges. */
export function plate(points, width, { bevel = 0.0022, holes = [], smooth = false } = {}) {
  const shape = points instanceof THREE.Shape ? points : outline(points, smooth);
  for (const h of holes) shape.holes.push(h);
  const b = Math.min(bevel, width * 0.45);
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 3, curveSegments: 14 });
  return g.translate(0, 0, -(width - b * 2) / 2).rotateY(-Math.PI / 2);
}

export function outline(points, smooth = false) {
  const s = new THREE.Shape();
  if (smooth) {
    s.moveTo(...points[0]);
    s.splineThru([...points.slice(1), points[0]].map((p) => new THREE.Vector2(...p)));
  } else s.setFromPoints(points.map((p) => new THREE.Vector2(...p)));
  return s;
}

/** A slot with round ends, for cutting out of a plate. */
export function pill(x, y, w, h) {
  const p = new THREE.Path();
  const r = h / 2;
  p.moveTo(x - w / 2 + r, y - r);
  p.lineTo(x + w / 2 - r, y - r);
  p.absarc(x + w / 2 - r, y, r, -Math.PI / 2, Math.PI / 2);
  p.lineTo(x - w / 2 + r, y + r);
  p.absarc(x - w / 2 + r, y, r, Math.PI / 2, Math.PI * 1.5);
  return p;
}

/** Turned on a lathe about the z axis. points: [radius, z], with crisp corners. */
export function turned(points, seg = 36) {
  const out = [];
  points.forEach(([r, z], i) => {
    const near = (p) => {
      if (!p) return null;
      const l = Math.hypot(p[0] - r, p[1] - z) || 1;
      const k = Math.min(0.0007, l * 0.3) / l;
      return new THREE.Vector2(r + (p[0] - r) * k, z + (p[1] - z) * k);
    };
    const a = near(points[i - 1]);
    const b = near(points[i + 1]);
    if (a) out.push(a);
    if (b) out.push(b);
  });
  return new THREE.LatheGeometry(out, seg).rotateX(Math.PI / 2);
}

export const block = (w, h, d, r = 0.003, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w * 0.49, h * 0.49, d * 0.49));
export const ball = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
export const pod = (r, len, seg = 24) => new THREE.CapsuleGeometry(r, len, 10, seg); // along y

const m4 = new THREE.Matrix4();
const e = new THREE.Euler();

/** Collects parts, then merges them into one geometry per material. */
export class Parts {
  /** cell: split big models into squares this wide, so what is out of sight can be skipped. */
  constructor(cell = 0) {
    this.bins = {};
    this.cell = cell;
  }

  add(mat, geo, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, color = '#ffffff', extra = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const s = Array.isArray(size) ? size : [size, size, size];
    g.applyMatrix4(m4.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(e.set(...turn)), new THREE.Vector3(...s)));
    const n = g.attributes.position.count;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    extra?.(g, n);
    let bin = mat;
    if (this.cell) {
      g.computeBoundingBox();
      const c = g.boundingBox.getCenter(new THREE.Vector3());
      bin += `|${Math.round(c.x / this.cell)},${Math.round(c.z / this.cell)}`;
    }
    (this.bins[bin] ??= []).push(g);
    return this;
  }

  /** { material: geometry }. planar: metres-to-texture scale for camouflage that runs across parts. */
  merge(planar = 0) {
    return Object.fromEntries(Object.entries(this.bins).map(([k, list]) => {
      const g = mergeGeometries(list);
      if (planar) {
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getZ(i) * planar, (p.getY(i) + p.getX(i) * 0.7) * planar);
      }
      return [k, mergeVertices(g, 1e-5)];
    }));
  }
}
