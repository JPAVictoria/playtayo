import * as THREE from 'three';

const q = new THREE.Quaternion();
const p = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

// Plays motion-capture clips at exact times chosen by the fight, so what you see always
// matches when a blow lands. Changing clip cross-fades from whatever was showing.
export class Animator {
  constructor(root, clips) {
    this.mixer = new THREE.AnimationMixer(root);
    // Two copies of each, so a clip can fade into another part of itself.
    this.actions = {};
    for (const c of clips) {
      this.actions[c.name] = [c, c.clone()].map((clip) => {
        const a = this.mixer.clipAction(clip);
        a.play();
        a.setEffectiveWeight(0);
        a.enabled = false;
        return a;
      });
    }
    this.layers = [];
    this.key = null;
  }

  /** key: changes whenever a new move starts. fade: seconds to blend into it. */
  show(key, clip, time, fade, dt) {
    if (key !== this.key) {
      this.key = key;
      const pair = this.actions[clip];
      const action = this.layers.some((l) => l.action === pair[0]) ? pair[1] : pair[0];
      this.layers = this.layers.filter((l) => l.action !== action);
      this.layers.push({ action, w: this.layers.length ? 0 : 1, fade: Math.max(0.001, fade) });
    }
    const top = this.layers[this.layers.length - 1];
    top.action.time = Math.max(0, time) % (top.action.getClip().duration + 1e-4);
    top.w = Math.min(1, top.w + dt / top.fade);
    if (top.w >= 1) this.layers = [top];
    // Older layers share what the newest leaves over.
    let left = 1;
    const weights = new Map();
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const w = i ? left * this.layers[i].w : left;
      weights.set(this.layers[i].action, w);
      left -= w;
    }
    for (const pair of Object.values(this.actions)) {
      for (const a of pair) {
        const w = weights.get(a) ?? 0;
        a.enabled = w > 0;
        a.setEffectiveWeight(w);
      }
    }
    this.mixer.update(0);
  }
}

/** Turn a bone about the world's vertical axis. */
export function twist(bone, angle) {
  bone.parent.getWorldQuaternion(p);
  q.setFromAxisAngle(UP, angle);
  bone.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p));
  bone.updateMatrixWorld(true);
}

/** Where a set of segments is at time t: [group, clip, clip time]. Groups change at a cut. */
export function segmentAt(segs, t) {
  let group = 0;
  for (let i = 0; i < segs.length; i++) {
    const [a, b, clip, from, to] = segs[i];
    const before = segs[i - 1];
    if (before && (before[2] !== clip || Math.abs(before[4] - from) > 0.12)) group = i;
    if (t < b || i === segs.length - 1) return [group, clip, from + (to - from) * Math.min(1, Math.max(0, (t - a) / (b - a)))];
  }
  return null;
}
