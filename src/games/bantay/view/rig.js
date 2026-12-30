import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// The body everyone shares: a skeleton in a T pose, 1.7 m tall, facing +z, left arm along +x.
// Arms and legs reach for points in the world, so hands stay on whatever gun is being held.

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const basis = (a, b, c) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, c));

/** A turn that takes `along` as given and keeps `up` as near as it can. */
function frame(along, up) {
  const x = along.clone().normalize();
  const z = v().crossVectors(x, up).normalize();
  return basis(x, v().crossVectors(z, x), z);
}

export class Rig {
  constructor(assets) {
    this.root = new THREE.Group();
    const rig = SkeletonUtils.clone(assets.anims.scene);
    this.root.add(rig);
    this.rig = rig;
    this.bones = {};
    rig.traverse((o) => {
      o.isBone = true; // the animation file has no skin, so its joints load as plain objects
      this.bones[o.name] = o;
    });
    this.root.updateMatrixWorld(true);
    this.rest = {}; // how each joint is turned in the T pose
    this.local = {};
    this.at = {};
    for (const [n, b] of Object.entries(this.bones)) {
      this.rest[n] = b.getWorldQuaternion(new THREE.Quaternion());
      this.local[n] = b.quaternion.clone();
      this.at[n] = b.getWorldPosition(v());
    }
    const len = (a, b) => this.at[a].distanceTo(this.at[b]);
    this.arm = [len('upperarm_l', 'lowerarm_l'), len('lowerarm_l', 'hand_l')];
    this.leg = [len('thigh_l', 'calf_l'), len('calf_l', 'foot_l')];
  }

  /** Tie a skinned mesh, modelled in the T pose, to this skeleton. */
  bind(geometry, material, names) {
    const m = new THREE.SkinnedMesh(geometry, material);
    this.inverse ??= {};
    m.bind(new THREE.Skeleton(names.map((n) => this.bones[n]), names.map((n) => (this.inverse[n] ??= this.bones[n].matrixWorld.clone().invert()))), new THREE.Matrix4());
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
    return m;
  }

  /** Put on ready-made skinned clothes from the body file. */
  wear(assets, pick, material) {
    const outfit = SkeletonUtils.clone(assets.body.scene);
    const worn = [];
    outfit.traverse((o) => o.isSkinnedMesh && pick(o.name) && worn.push(o));
    return worn.map((m) => {
      const names = m.skeleton.bones.map((b) => (this.bones[b.name] ? b.name : b.name.replace(/_\d+$/, '')));
      m.bind(new THREE.Skeleton(names.map((n) => this.bones[n]), m.skeleton.boneInverses), m.bindMatrix);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.material = material;
      this.root.add(m);
      return m;
    });
  }

  /** Turn a joint to face a way in the world. */
  face(name, world) {
    const b = this.bones[name];
    b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    b.updateMatrixWorld(true);
  }

  /** Two bones reaching for a point, bending towards `pole`. */
  reach(names, lengths, restAlong, restPole, target, pole, scale = 1) {
    const [a, b] = names;
    const s = this.bones[a].getWorldPosition(v());
    const to = target.clone().sub(s);
    const [la, lb] = lengths.map((l) => l * scale);
    const d = Math.min((la + lb) * 0.998, Math.max(Math.abs(la - lb) + 0.02, to.length()));
    to.normalize();
    const side = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
    const cos = Math.max(-1, Math.min(1, (la * la + d * d - lb * lb) / (2 * la * d)));
    const dir = to.clone().multiplyScalar(cos).addScaledVector(side, Math.sqrt(1 - cos * cos));
    const joint = s.clone().addScaledVector(dir, la);
    const end = s.clone().addScaledVector(to, d);
    const was = frame(restAlong, restPole).invert();
    this.face(a, frame(dir, side).multiply(was).multiply(this.rest[a]));
    this.face(b, frame(end.sub(joint), side).multiply(was).multiply(this.rest[b]));
  }

  /** side: 'l' or 'r'. fingers and palm: which way the fingers point and the palm faces. */
  hand(side, target, fingers, palm, pole, scale = 1) {
    const x = side === 'l' ? 1 : -1;
    this.reach([`upperarm_${side}`, `lowerarm_${side}`], this.arm, v(x, 0, 0), v(0, 0, -1), target, pole, scale);
    const p = palm.clone().addScaledVector(fingers, -palm.dot(fingers)).normalize();
    const now = basis(fingers, p, v().crossVectors(fingers, p));
    const was = basis(v(x, 0, 0), v(0, -1, 0), v().crossVectors(v(x, 0, 0), v(0, -1, 0)));
    this.face(`hand_${side}`, now.multiply(was.invert()).multiply(this.rest[`hand_${side}`]));
  }

  /** Close the fingers. curl: radians for each joint; trigger: how far the first finger curls. */
  grip(side, curl, trigger = curl, thumb = 0.5) {
    const x = side === 'l' ? 1 : -1;
    const axis = v(0, 0, -x); // turns the fingers towards the palm
    for (const [f, k] of [['index', trigger], ['middle', curl], ['ring', curl * 1.05], ['pinky', curl * 1.1]]) {
      for (const i of [1, 2, 3]) this.#bend(`${f}_0${i}_${side}`, axis, k * (i === 3 ? 0.7 : 1));
    }
    this.#bend(`thumb_01_${side}`, v(0.3 * x, 0, -x).normalize(), thumb * 0.5);
    this.#bend(`thumb_02_${side}`, v(0, x, 0), thumb * 0.8);
    this.#bend(`thumb_03_${side}`, v(0, x, 0), thumb);
  }

  #bend(name, axis, angle) {
    const a = axis.clone().applyQuaternion(this.rest[name].clone().invert());
    this.bones[name].quaternion.copy(this.local[name]).multiply(new THREE.Quaternion().setFromAxisAngle(a, angle));
  }
}

// ---- Cloth and kit, modelled over the T pose ----

const wrinkle = (a, t, k) => (Math.sin(t * 46 + Math.sin(a * 2 + k) * 2.2) * 0.5 + Math.sin(t * 83 + a * 3 + k * 2) * 0.3 + Math.sin(a * 5 + t * 21 + k) * 0.35);

/**
 * A sleeve along a line of joints. path: [[x, y, z, radius across, radius front], ...] with bones
 * blending between neighbours. fold(t) says how creased the cloth is.
 */
export function sleeve(path, joints, { seg = 36, rows = 60, fold = () => 0.004, seed = 0, up = v(0, 0, 1) } = {}) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => v(...p)), false, 'catmullrom', 0.5);
  const pos = [];
  const uv = [];
  const si = [];
  const sw = [];
  const idx = [];
  const n = path.length - 1;
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const c = curve.getPoint(t);
    const along = curve.getTangent(t);
    const front = up.clone().addScaledVector(along, -up.dot(along)).normalize();
    const side = v().crossVectors(front, along);
    const i = Math.min(n - 1, Math.floor(t * n));
    const k = t * n - i;
    const e = k * k * (3 - 2 * k);
    const ra = path[i][3] + (path[i + 1][3] - path[i][3]) * e;
    const rb = path[i][4] + (path[i + 1][4] - path[i][4]) * e;
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      const w = 1 + (wrinkle(a, t, seed) * fold(t)) / ra;
      const p = c.clone().addScaledVector(side, Math.cos(a) * ra * w).addScaledVector(front, Math.sin(a) * rb * w);
      pos.push(p.x, p.y, p.z);
      uv.push((s / seg) * 2 * Math.PI * ra * 2.4, t * curve.getLength() * 2.4);
      const [b0, b1, m] = joints(t, p);
      si.push(b0, b1, 0, 0);
      sw.push(1 - m, m, 0, 0);
      if (r && s) {
        const q = r * (seg + 1) + s;
        idx.push(q - seg - 2, q - seg - 1, q - 1, q - 1, q - seg - 1, q);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Close the seam in the shading.
  const nor = g.attributes.normal;
  for (let r = 0; r <= rows; r++) {
    const [a, b] = [r * (seg + 1), r * (seg + 1) + seg];
    const m = v().fromBufferAttribute(nor, a).add(v().fromBufferAttribute(nor, b)).normalize();
    nor.setXYZ(a, ...m);
    nor.setXYZ(b, ...m);
  }
  return g;
}

/** Joint weights for a limb: [bone, bone, blend], turning over smoothly around `bend`. */
export const elbow = (a, b, bend, soft = 0.09) => (t) => {
  const k = Math.max(0, Math.min(1, (t - bend + soft) / (soft * 2)));
  return [a, b, k * k * (3 - 2 * k)];
};
