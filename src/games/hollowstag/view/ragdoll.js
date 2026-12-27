import * as THREE from 'three';

// A body with nobody in it: points at the joints, sticks between them, gravity and ground.
// It starts from whatever pose the fighter was in and writes back to the same bones.
const POINTS = [
  ['pelvis', 0.14], ['spine_03', 0.15], ['neck_01', 0.09], ['Head', 0.12], ['upperarm_l', 0.08], ['upperarm_r', 0.08], ['lowerarm_l', 0.06], ['lowerarm_r', 0.06],
  ['hand_l', 0.05], ['hand_r', 0.05], ['thigh_l', 0.1], ['thigh_r', 0.1], ['calf_l', 0.07], ['calf_r', 0.07], ['foot_l', 0.06], ['foot_r', 0.06],
];
const I = Object.fromEntries(POINTS.map(([n], i) => [n, i]));
const STICKS = [
  ['pelvis', 'spine_03'], ['spine_03', 'neck_01'], ['neck_01', 'Head'], ['spine_03', 'upperarm_l'], ['spine_03', 'upperarm_r'], ['upperarm_l', 'upperarm_r'],
  ['neck_01', 'upperarm_l'], ['neck_01', 'upperarm_r'], ['pelvis', 'upperarm_l'], ['pelvis', 'upperarm_r'], ['thigh_l', 'thigh_r'], ['pelvis', 'thigh_l'], ['pelvis', 'thigh_r'],
  ['spine_03', 'thigh_l'], ['spine_03', 'thigh_r'], ['upperarm_l', 'thigh_l', 0.86, 1.06], ['upperarm_r', 'thigh_r', 0.86, 1.06], ['upperarm_l', 'thigh_r', 0.88, 1.06], ['upperarm_r', 'thigh_l', 0.88, 1.06],
  ['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'],
  ['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r'],
];
// Joints that may close only so far, and parts that keep apart: [a, b, metres at scale 1].
const APART = [
  ['upperarm_l', 'hand_l', 0.2], ['upperarm_r', 'hand_r', 0.2], ['thigh_l', 'foot_l', 0.34], ['thigh_r', 'foot_r', 0.34], ['calf_l', 'calf_r', 0.14], ['foot_l', 'foot_r', 0.12],
  ['spine_03', 'Head', 0.26], ['pelvis', 'Head', 0.62], ['spine_03', 'calf_l', 0.42], ['spine_03', 'calf_r', 0.42], ['pelvis', 'hand_l', 0.2], ['pelvis', 'hand_r', 0.2],
];
// Bones turned by the direction from one joint to the next.
const SWING = [['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'], ['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r']];

const v = () => new THREE.Vector3();
const inv = new THREE.Quaternion();

function frameOf(up, side) {
  const y = up.clone().normalize();
  const z = v().crossVectors(side, y).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v().crossVectors(y, z), y, z));
}

export class Ragdoll {
  constructor(bones, scale, push) {
    this.bones = bones;
    this.scale = scale;
    this.time = 0;
    this.p = POINTS.map(([n]) => bones[n].getWorldPosition(v()));
    this.start = this.p.map((x) => x.clone());
    // Struck in the chest: the upper body goes first, the legs follow.
    this.q = this.p.map((x, i) => {
      const k = [1, 1.35, 1.45, 1.5, 1.4, 1.2, 1.2, 1.1, 1.1, 1, 0.9, 0.95, 0.5, 0.6, 0.25, 0.35][i];
      return x.clone().sub(v().set(push.x * k + (Math.random() - 0.5), push.y * (i < 10 ? 1 : 0.7), push.z * k + (Math.random() - 0.5)).multiplyScalar(1 / 120));
    });
    const len = (a, b) => this.p[I[a]].distanceTo(this.p[I[b]]);
    this.sticks = STICKS.map(([a, b, lo = 1, hi = 1]) => [I[a], I[b], len(a, b) * lo, len(a, b) * hi]);
    this.apart = APART.map(([a, b, d]) => [I[a], I[b], Math.min(d * scale, len(a, b))]);
    this.rest = {};
    for (const n in bones) if (bones[n].isBone) this.rest[n] = bones[n].getWorldQuaternion(new THREE.Quaternion());
    this.frames = this.#frames();
  }

  #frames() {
    const { p } = this;
    const at = (n) => p[I[n]];
    return {
      low: frameOf(at('spine_03').clone().sub(at('pelvis')), at('thigh_l').clone().sub(at('thigh_r'))),
      high: frameOf(at('neck_01').clone().sub(at('pelvis')), at('upperarm_l').clone().sub(at('upperarm_r'))),
      head: at('Head').clone().sub(at('neck_01')).normalize(),
    };
  }

  #step(ground) {
    const { p, q, scale } = this;
    const d = v();
    const h2 = 1 / 14400;
    for (let i = 0; i < p.length; i++) {
      d.subVectors(p[i], q[i]).multiplyScalar(0.996);
      q[i].copy(p[i]);
      p[i].add(d);
      p[i].y -= 15 * h2;
    }
    const pull = (a, b, want, l) => {
      const k = ((l - want) / l) * 0.5;
      p[a].addScaledVector(d, k);
      p[b].addScaledVector(d, -k);
    };
    for (let it = 0; it < 10; it++) {
      for (const [a, b, lo, hi] of this.sticks) {
        const l = d.subVectors(p[b], p[a]).length() || 1e-4;
        if (l < lo) pull(a, b, lo, l);
        else if (l > hi) pull(a, b, hi, l);
      }
      for (const [a, b, min] of this.apart) {
        const l = d.subVectors(p[b], p[a]).length() || 1e-4;
        if (l < min) pull(a, b, min, l);
      }
      // Knees bend forward and elbows bend back.
      const { low } = it === 0 ? (this.now = this.#frames()) : this.now;
      const fwd = v().set(0, 0, 1).applyQuaternion(low);
      for (const [hip, knee, foot, sign] of [[10, 12, 14, 1], [11, 13, 15, 1], [4, 6, 8, -1], [5, 7, 9, -1]]) {
        d.addVectors(p[hip], p[foot]).multiplyScalar(0.5).sub(p[knee]).negate();
        const out = d.dot(fwd) * sign;
        if (out < 0) {
          p[knee].addScaledVector(fwd, -out * sign * 0.3);
          p[foot].addScaledVector(fwd, out * sign * 0.15);
        }
      }
      for (let i = 0; i < p.length; i++) {
        const floor = POINTS[i][1] * scale + ground(p[i].x, p[i].z);
        if (p[i].y >= floor) continue;
        p[i].y = floor;
        q[i].x += (p[i].x - q[i].x) * 0.12; // friction
        q[i].z += (p[i].z - q[i].z) * 0.12;
        q[i].y = Math.min(q[i].y, p[i].y + (p[i].y - q[i].y) * 0.1);
      }
    }
  }

  update(dt, ground) {
    this.time += dt;
    this.owed = (this.owed ?? 0) + dt;
    for (let n = 0; this.owed > 1 / 120 && n < 8; n++, this.owed -= 1 / 120) this.#step(ground);
    this.#write();
  }

  #write() {
    const { bones, rest, p, start } = this;
    const now = this.#frames();
    const low = now.low.clone().multiply(this.frames.low.clone().invert());
    const high = now.high.clone().multiply(this.frames.high.clone().invert());
    const set = (name, world) => {
      const b = bones[name];
      b.parent.getWorldQuaternion(inv).invert();
      b.quaternion.copy(inv.multiply(world));
      b.updateMatrixWorld(true);
    };
    const pelvis = bones.pelvis;
    pelvis.position.copy(pelvis.parent.worldToLocal(p[0].clone()));
    const mul = (d, n) => d.clone().multiply(rest[n]);
    set('pelvis', mul(low, 'pelvis'));
    set('spine_01', mul(low.clone().slerp(high, 0.33), 'spine_01'));
    set('spine_02', mul(low.clone().slerp(high, 0.66), 'spine_02'));
    set('spine_03', mul(high, 'spine_03'));
    const nod = new THREE.Quaternion().setFromUnitVectors(this.frames.head.clone().applyQuaternion(high), now.head);
    const head = nod.clone().slerp(new THREE.Quaternion(), 0.35).multiply(high);
    set('neck_01', mul(head, 'neck_01'));
    set('Head', mul(head, 'Head'));
    for (const s of ['l', 'r']) set(`clavicle_${s}`, mul(high, `clavicle_${s}`));
    const turned = {};
    for (const [a, b] of SWING) {
      const base = turned[a] ?? (a.startsWith('thigh') ? low : high);
      const was = start[I[b]].clone().sub(start[I[a]]).normalize().applyQuaternion(base);
      const is = p[I[b]].clone().sub(p[I[a]]).normalize();
      const d = new THREE.Quaternion().setFromUnitVectors(was, is).multiply(base);
      set(a, mul(d, a));
      turned[b] = d;
      if (/hand|foot/.test(b)) set(b, mul(d, b));
    }
  }

  /** Where the body lies, and which way it would face on getting up. */
  lying() {
    const { p } = this;
    return { x: p[0].x, z: p[0].z, yaw: Math.atan2(p[0].x - p[3].x, p[0].z - p[3].z) };
  }
}
