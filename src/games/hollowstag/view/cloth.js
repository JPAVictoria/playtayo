import * as THREE from 'three';

// A sheet of cloth or hair hung from moving anchor points: Verlet points joined by lengths.
// cols x rows points. `flare`: how much wider the hem is than the top (negative tapers).
export class Cloth {
  constructor(scene, material, { cols, rows, length, flare = 0, closed = false, gravity = 9, wind = 1, back = 0, air = 0.992, flat = false }) {
    Object.assign(this, { cols, rows, flare, closed, gravity, wind, back, air });
    this.seg = length / (rows - 1);
    this.p = new Float32Array(cols * rows * 3);
    this.q = new Float32Array(cols * rows * 3);
    this.ready = false;
    this.time = Math.random() * 10;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(cols * rows * 2);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) uv.set([(c / (cols - 1)) * 1.2, (1 - r / (rows - 1)) * length], (r * cols + c) * 2);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const index = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < (closed ? cols : cols - 1); c++) {
        const a = r * cols + c;
        const b = r * cols + ((c + 1) % cols);
        index.push(a, a + cols, b, b, a + cols, b + cols);
      }
    }
    geo.setIndex(index);
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = !flat;
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);
  }

  /** drop: how far each row must hang below the last, so a cape can stream but never ride up.
   *  anchors: [x, y, z] per column. bodies: [a, b, radius] capsules to stay outside of. */
  update(anchors, dt, front, bodies = [], drop = 0) {
    const { p, q, cols, rows } = this;
    const [ax, ay, az] = anchors[0];
    const dx = ax - p[0];
    const dy = ay - p[1];
    const dz = az - p[2];
    if (!this.ready) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 3;
        p[i] = q[i] = anchors[c][0];
        p[i + 1] = q[i + 1] = anchors[c][1] - r * this.seg;
        p[i + 2] = q[i + 2] = anchors[c][2];
      }
      this.ready = true;
    } else if (dx * dx + dy * dy + dz * dz > 1.4) {
      for (let i = 0; i < p.length; i += 3) { // jumped across the arena: bring the cloth along
        p[i] += dx; q[i] += dx;
        p[i + 1] += dy; q[i + 1] += dy;
        p[i + 2] += dz; q[i + 2] += dz;
      }
    }
    const gaps = anchors.map((a, c) => {
      const b = anchors[(c + 1) % cols];
      return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    });
    const n = Math.max(1, Math.min(4, Math.round(dt / (1 / 120))));
    const h = Math.min(1 / 90, dt / n);
    for (let s = 0; s < n && h > 0; s++) this.#step(anchors, gaps, h, front, bodies);
    if (drop) {
      for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 3 + 1;
        p[i] = Math.max(0.04, Math.min(p[i], anchors[c][1] - r * this.seg * drop));
      }
    }
    const { geometry } = this.mesh;
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  #step(anchors, gaps, h, front, bodies) {
    const { p, q, cols, rows, seg } = this;
    this.time += h;
    const h2 = h * h;
    for (let c = 0; c < cols; c++) p.set(anchors[c], c * 3);
    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 3;
        const gust = this.wind * (1.6 * Math.sin(this.time * 1.9 + r * 0.45 + c * 0.35) + Math.sin(this.time * 4.3 + r * 0.8 - c));
        const f = [this.wind * 1.2 + gust * 0.8 - front[0] * this.back, -this.gravity, gust - front[2] * this.back];
        for (let k = 0; k < 3; k++) {
          const v = (p[i + k] - q[i + k]) * this.air;
          q[i + k] = p[i + k];
          p[i + k] += v + f[k] * h2;
        }
      }
    }
    for (let it = 0; it < 4; it++) {
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          this.#hold((r - 1) * cols + c, r * cols + c, seg, r === 1);
          if (c < cols - 1 || this.closed) this.#hold(r * cols + c, r * cols + ((c + 1) % cols), gaps[c] * (1 + (this.flare * r) / (rows - 1)), false);
        }
      }
      for (const [a, b, rad] of bodies) this.#avoid(a, b, rad);
    }
    for (let i = cols * 3 + 1; i < p.length; i += 3) if (p[i] < 0.04) p[i] = 0.04;
  }

  #hold(a, b, len, pinned) {
    const { p } = this;
    const i = a * 3;
    const j = b * 3;
    const x = p[j] - p[i];
    const y = p[j + 1] - p[i + 1];
    const z = p[j + 2] - p[i + 2];
    const d = Math.sqrt(x * x + y * y + z * z) || 1;
    const k = (d - len) / d;
    const kb = pinned ? k : k * 0.5;
    p[j] -= x * kb; p[j + 1] -= y * kb; p[j + 2] -= z * kb;
    if (!pinned) {
      p[i] += x * kb; p[i + 1] += y * kb; p[i + 2] += z * kb;
    }
  }

  #avoid(a, b, rad) {
    const { p } = this;
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const uu = ux * ux + uy * uy + uz * uz || 1;
    for (let i = this.cols * 3; i < p.length; i += 3) {
      const t = Math.max(0, Math.min(1, ((p[i] - a[0]) * ux + (p[i + 1] - a[1]) * uy + (p[i + 2] - a[2]) * uz) / uu));
      const x = p[i] - a[0] - ux * t;
      const y = p[i + 1] - a[1] - uy * t;
      const z = p[i + 2] - a[2] - uz * t;
      const d = Math.sqrt(x * x + y * y + z * z);
      if (d >= rad || d < 1e-5) continue;
      const k = rad / d - 1;
      p[i] += x * k; p[i + 1] += y * k; p[i + 2] += z * k;
    }
  }
}
