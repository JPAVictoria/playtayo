import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** A smooth curve through [x, y] points, for profiles. */
export function curve(points) {
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [x1, y1] = points[i];
      if (x > x1) continue;
      const [x0, y0] = points[i - 1];
      const before = points[i - 2] || points[i - 1];
      const after = points[i + 1] || points[i];
      const h = x1 - x0;
      const m0 = i > 1 ? (y1 - before[1]) / (x1 - before[0]) : (y1 - y0) / h;
      const m1 = i < points.length - 1 ? (after[1] - y0) / (after[0] - x0) : (y1 - y0) / h;
      const t = (x - x0) / h;
      return y0 * (2 * t ** 3 - 3 * t ** 2 + 1) + m0 * h * (t ** 3 - 2 * t ** 2 + t) + y1 * (3 * t ** 2 - 2 * t ** 3) + m1 * h * (t ** 3 - t ** 2);
    }
    return points[points.length - 1][1];
  };
}

/** A sheet from rows of [x, y, z] points. uv(point) is optional. */
export function sheet(rows, { uv, flip = false } = {}) {
  const w = rows[0].length;
  const pos = [];
  const uvs = [];
  const idx = [];
  rows.forEach((r, i) => r.forEach((p, j) => {
    pos.push(p[0], p[1], p[2]);
    uvs.push(...(uv ? uv(p, i, j) : [j / (w - 1), i / (rows.length - 1)]));
  }));
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < w - 1; j++) {
      const [a, b, c, d] = [i * w + j, i * w + j + 1, (i + 1) * w + j, (i + 1) * w + j + 1];
      if (flip) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function box(w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  return g.translate(x, y, z);
}

export function tint(g, color) {
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

export const merge = (list) => {
  const out = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
  for (const g of list) g.dispose();
  return out;
};

export function picture(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
