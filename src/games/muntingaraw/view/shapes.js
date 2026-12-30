import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Painted-toy surfaces. Colours live in the vertices, so a whole room is one mesh. The shader adds
// a faint hand-painted unevenness.
function painted(props) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...props });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vToy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvToy = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vToy;
        float toyHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float toyNoise(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(toyHash(i), toyHash(i + vec3(1,0,0)), f.x), mix(toyHash(i + vec3(0,1,0)), toyHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(toyHash(i + vec3(0,0,1)), toyHash(i + vec3(1,0,1)), f.x), mix(toyHash(i + vec3(0,1,1)), toyHash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb *= 0.93 + 0.1 * toyNoise(vToy * 3.0) + 0.05 * toyNoise(vToy * vec3(40.0, 9.0, 40.0));`,
      );
  };
  return m;
}

export const MAT = {
  matte: painted({}),
  shiny: painted({ roughness: 0.28 }),
  cloth: painted({ roughness: 0.95 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.28, roughness: 0.08, depthWrite: false }),
};

const tmp = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler();
const color = new THREE.Color();

/** Gathers coloured shapes, then welds them into one mesh per surface. */
export class Kit {
  parts = {};

  add(geo, col, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], mat = 'matte' } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(tmp.compose(new THREE.Vector3(...at), quat.setFromEuler(euler.set(...rot)), new THREE.Vector3(...scale)));
    color.set(col);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    (this.parts[mat] ||= []).push(g);
    return this;
  }

  /** A soft-edged box. x and z are its middle, y its underside. */
  box(w, h, d, col, x, y, z, { r = 0.04, ...o } = {}) {
    const edge = Math.min(r, Math.min(w, h, d) * 0.48);
    const smooth = edge < 0.026 ? 1 : edge < 0.05 ? 2 : 3; // small edges don't need many facets
    return this.add(new RoundedBoxGeometry(w, h, d, smooth, edge), col, { at: [x, y + h / 2, z], ...o });
  }

  /** A box from the layout's edges. */
  slab(b, y0, y1, col, o = {}) {
    const p = o.inset || 0;
    return this.box(b.x1 - b.x0 - p * 2, y1 - y0, b.z1 - b.z0 - p * 2, col, (b.x0 + b.x1) / 2, y0, (b.z0 + b.z1) / 2, o);
  }

  cyl(top, bottom, h, col, x, y, z, { seg = 24, ...o } = {}) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), col, { at: [x, y + h / 2, z], ...o });
  }

  ball(r, col, x, y, z, { seg = 20, ...o } = {}) {
    return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), col, { at: [x, y, z], ...o });
  }

  pill(r, len, col, x, y, z, o = {}) {
    return this.add(new THREE.CapsuleGeometry(r, len, 5, 14), col, { at: [x, y, z], ...o });
  }

  ring(r, thick, col, x, y, z, { arc = Math.PI * 2, ...o } = {}) {
    return this.add(new THREE.TorusGeometry(r, thick, 8, 28, arc), col, { at: [x, y, z], ...o });
  }

  build({ cast = true, receive = true } = {}) {
    const group = new THREE.Group();
    for (const [name, list] of Object.entries(this.parts)) {
      const m = new THREE.Mesh(mergeGeometries(list), MAT[name]);
      list.forEach((g) => g.dispose());
      m.castShadow = cast && name !== 'glass' && name !== 'glow';
      m.receiveShadow = receive && name !== 'glow';
      group.add(m);
    }
    this.parts = {};
    return group;
  }
}

/** A canvas picture as a texture. */
export function picture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.ctx = ctx;
  return t;
}

export function disposeAll(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) {
      m.map?.dispose();
      m.dispose();
    }
  });
}

/** Throws away a model's shapes but keeps the shared surfaces. */
export function disposeShapes(root) {
  root.traverse((o) => o.geometry?.dispose());
  root.removeFromParent();
}
