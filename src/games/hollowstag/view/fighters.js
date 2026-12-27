import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { PLAYER } from '../constants.js';
import { seen, wrap } from '../space.js';
import { Animator, segmentAt, twist } from './animator.js';
import { Cloth } from './cloth.js';
import { Ragdoll } from './ragdoll.js';
import { ground } from './ground.js';
import { bakedParts } from './props.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const ease = (k) => k * k * (3 - 2 * k);

// Share one look of dissolving and flashing between every material a fighter wears.
function dress(material, state) {
  material.onBeforeCompile = (s) => {
    s.uniforms.uFlash = state.flash;
    s.uniforms.uFade = state.fade;
    s.uniforms.uHeat = state.heat;
    s.fragmentShader = `uniform float uFlash; uniform float uFade; uniform float uHeat;\n${s.fragmentShader}`.replace('#include <opaque_fragment>', `
      float grit = fract(sin(dot(floor(gl_FragCoord.xy / 2.0), vec2(12.9898, 78.233))) * 43758.5453);
      if (grit > uFade) discard;
      float edge = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);
      outgoingLight += mix(vec3(0.16, 0.19, 0.19), vec3(0.75, 0.2, 0.04), uHeat) * edge;
      outgoingLight += vec3(0.5, 0.42, 0.36) * uFlash;
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'fighter';
  return material;
}

class Fighter {
  constructor(scene, assets, scale) {
    this.scene = scene;
    this.scale = scale;
    this.state = { flash: { value: 0 }, fade: { value: 1 }, heat: { value: 0 } };
    this.root = new THREE.Group();
    this.root.scale.setScalar(scale);
    scene.add(this.root);

    // One skeleton, from the animation file; the clothes are re-tied to it.
    const rig = SkeletonUtils.clone(assets.anims.scene);
    this.root.add(rig);
    this.bones = {};
    rig.traverse((o) => {
      o.isBone = true; // the animation file has no skin, so its joints load as plain objects
      this.bones[o.name] = o;
    });
    this.root.updateMatrixWorld(true);
    this.meshes = {};
    const outfit = SkeletonUtils.clone(assets.ranger.scene);
    const worn = [];
    outfit.traverse((o) => o.isSkinnedMesh && worn.push(o));
    for (const m of worn) {
      const names = m.skeleton.bones.map((b) => (this.bones[b.name] ? b.name : b.name.replace(/_\d+$/, '')));
      m.bind(new THREE.Skeleton(names.map((n) => this.bones[n]), m.skeleton.boneInverses), m.bindMatrix);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.material = m.material.clone();
      dress(m.material, this.state);
      this.root.add(m);
      this.meshes[m.name] = m;
    }
    this.anim = new Animator(rig, assets.anims.animations);
    this.trail = new Trail(scene);
    this.lean = 0;
    this.doll = null;
    this.blend = null;
    this.anchor = v();
  }

  metal(set, color, extra = {}) {
    return dress(new THREE.MeshStandardMaterial({ normalMap: set.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), color, metalness: 0.78, roughness: 0.42, envMapIntensity: 2.6, side: THREE.DoubleSide, ...extra }), this.state);
  }

  /** Fix a mesh to a bone so that, in the rest pose, it sits at `at` pointing from there to `to`. */
  wear(bone, mesh, at, to = null, front = v(0, 0, 1)) {
    const holder = new THREE.Group();
    holder.position.copy(at);
    if (to) {
      const y = to.clone().sub(at).normalize();
      const x = v().crossVectors(y, front).normalize();
      holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, v().crossVectors(x, y)));
    }
    holder.add(mesh);
    mesh.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    holder.updateMatrixWorld(true);
    const b = this.bones[bone];
    const local = b.matrixWorld.clone().invert().multiply(this.root.matrixWorld).multiply(holder.matrixWorld);
    b.add(holder);
    local.decompose(holder.position, holder.quaternion, holder.scale);
    return holder;
  }

  /** A joint in the rest pose, in body space. */
  rest(name) {
    return this.root.worldToLocal(this.bones[name].getWorldPosition(v()));
  }

  /** Put a sword in the right hand, blade out past the thumb. */
  arm(sword, tipAt) {
    this.anim.show('grip', 'Sword_Idle', 0.2, 0.001, 1);
    this.root.updateMatrixWorld(true);
    const hand = this.bones.hand_r;
    const at = (n) => hand.worldToLocal(this.bones[n].getWorldPosition(v()));
    const dir = at('index_02_r').sub(at('pinky_02_r')).normalize();
    const palm = at('middle_01_r').add(at('middle_03_r')).add(at('thumb_02_r')).multiplyScalar(1 / 3);
    const knuckles = at('middle_01_r').normalize();
    const x = v().crossVectors(dir, knuckles).normalize();
    // Blade width runs along the knuckles, so the edge leads a swing.
    sword.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v().crossVectors(dir, x).negate(), dir, x));
    sword.position.copy(palm);
    const s = v().setFromMatrixScale(hand.matrixWorld).x;
    sword.scale.setScalar(this.scale / s);
    sword.traverse((o) => {
      o.castShadow = true;
    });
    hand.add(sword);
    this.sword = sword;
    this.tip = new THREE.Object3D();
    this.tip.position.set(0, tipAt, 0);
    this.guard = new THREE.Object3D();
    this.guard.position.set(0, tipAt * 0.25, 0);
    sword.add(this.tip, this.guard);
    this.anim.key = null;
  }

  /** Ground movement: pick a gait, point the hips where the feet go and the chest at the foe. */
  gait(ent, still, cycle) {
    const v2 = Math.hypot(ent.vx, ent.vz) / this.scale;
    if (v2 < 0.35) return { key: 'still', clip: still, t: performance.now() / 1000, fade: 0.22 };
    const [f, r] = seen({ x: 0, z: 0, yaw: ent.yaw }, { x: ent.vx, z: ent.vz });
    let a = -Math.atan2(r, f);
    const back = Math.abs(a) > 1.95;
    if (back) a = wrap(a + Math.PI);
    this.wantLean = Math.max(-1.35, Math.min(1.35, a));
    const [clip, len] = v2 < cycle[0] ? ['Walk_Loop', 1.333] : v2 < cycle[1] ? ['Jog_Fwd_Loop', 0.933] : ['Sprint_Loop', 0.667];
    const phase = ((ent.stride % 1) + 1) % 1;
    return { key: clip, clip, t: (back ? 1 - phase : phase) * len, fade: 0.2 };
  }

  pose(ent, dt, want) {
    this.state.flash.value = Math.max(0, ent.flash) * 1.8;
    this.state.fade.value = ent.fade;
    const limp = !!ent.fall && (ent.state === 'down' || ent.state === 'dead');
    if (limp && !this.doll) this.doll = new Ragdoll(this.bones, this.scale, ent.fall);
    if (limp) {
      this.doll.update(dt, ground);
      const at = this.doll.lying();
      ent.x = at.x; // the body is wherever it tumbled to
      ent.z = at.z;
      if (ent.state === 'down') ent.yaw = at.yaw;
    } else {
      if (this.doll) {
        // Getting up: melt from how we lay into the first frame of the rise.
        this.blend = { t: 0, q: Object.values(this.bones).map((b) => [b, b.quaternion.clone()]), at: this.bones.pelvis.getWorldPosition(v()) };
        this.doll = null;
        ent.fall = null;
      }
      this.root.position.set(ent.x, ent.y + ground(ent.x, ent.z), ent.z);
      this.lean += ((this.wantLean ?? 0) - this.lean) * Math.min(1, dt * 11);
      this.wantLean = 0;
      this.root.rotation.y = ent.yaw + this.lean;
      this.anim.show(want.key, want.clip, want.t, want.fade, dt);
      this.root.updateMatrixWorld(true);
      if (Math.abs(this.lean) > 0.01) for (const [n, k] of [['spine_01', 0.3], ['spine_02', 0.3], ['spine_03', 0.25], ['neck_01', 0.15]]) twist(this.bones[n], -this.lean * k);
      if (this.blend) {
        this.blend.t += dt / 0.4;
        const k = ease(Math.min(1, this.blend.t));
        for (const [b, was] of this.blend.q) b.quaternion.copy(was.clone().slerp(b.quaternion, k));
        const pel = this.bones.pelvis;
        const now = pel.getWorldPosition(v());
        pel.position.copy(pel.parent.worldToLocal(this.blend.at.clone().lerp(now, k)));
        if (this.blend.t >= 1) this.blend = null;
      }
      this.root.updateMatrixWorld(true);
    }
    ent.tip = this.tip.getWorldPosition(v()).toArray();
    this.chest = this.bones.spine_03.getWorldPosition(v());
    this.trail.update(this.guard.getWorldPosition(v()), v(...ent.tip), dt, want.cut && ent.fade > 0.5, this.state.heat.value);
    // What cloth hangs from and drapes over.
    const at = (n) => this.bones[n].getWorldPosition(v()).toArray();
    this.at = at;
    this.front = v(0, 0, 1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(this.bones.spine_03.matrixWorld).multiply(this.chestTurn));
    this.side = v(1, 0, 0).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(this.bones.spine_03.matrixWorld).multiply(this.chestTurn));
    this.up = v().crossVectors(this.front, this.side);
  }

  /** Remember how the chest bone sits relative to the body, so we can ask which way it faces. */
  measure() {
    this.root.updateMatrixWorld(true);
    this.chestTurn = this.bones.spine_03.getWorldQuaternion(new THREE.Quaternion()).invert();
  }

  capsules(fat) {
    const { at } = this;
    const s = this.scale * fat;
    return [[at('pelvis'), at('spine_03'), 0.17 * s], [at('spine_03'), at('neck_01'), 0.16 * s], [at('thigh_l'), at('calf_l'), 0.12 * s], [at('thigh_r'), at('calf_r'), 0.12 * s], [at('calf_l'), at('foot_l'), 0.1 * s], [at('calf_r'), at('foot_r'), 0.1 * s]];
  }

  cape(cloth, dt, n, width, back, high) {
    const c = this.at('spine_03');
    const s = this.scale;
    const anchors = Array.from({ length: n }, (_, i) => {
      const k = (i / (n - 1)) * 2 - 1;
      return v(...c).addScaledVector(this.side, k * width * s).addScaledVector(this.front, (-back + k * k * back * 0.75) * s).addScaledVector(this.up, (high - k * k * 0.03) * s).toArray();
    });
    cloth.update(anchors, dt, this.front.toArray(), this.capsules(1), this.doll ? 0 : 0.55);
  }
}

// The streak a fast blade leaves behind, rounded through past positions.
class Trail {
  constructor(scene) {
    this.max = 120;
    this.list = [];
    this.pos = new Float32Array(this.max * 6);
    this.col = new Float32Array(this.max * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const idx = [];
    for (let i = 0; i < this.max - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(a, b, dt, cutting, heat) {
    for (const s of this.list) s.life -= dt;
    this.list = this.list.filter((s) => s.life > 0);
    const last = this.list[this.list.length - 1];
    if (dt > 0 && cutting) {
      const speed = this.was ? this.was.distanceTo(b) / dt : 0;
      if (last && last.b.distanceTo(b) > 4) this.list = [];
      this.list.push({ a, b, life: 0.16, k: Math.min(1, Math.max(0, (speed - 7) / 16)) });
    }
    if (dt > 0) this.was = b.clone();
    const L = this.list;
    let n = 0;
    const tint = [0.2 + heat * 0.8, 0.2 - heat * 0.02, 0.19 - heat * 0.15];
    for (let i = 0; i < L.length - 1; i++) {
      const [p0, p1, p2, p3] = [L[Math.max(0, i - 1)], L[i], L[i + 1], L[Math.min(L.length - 1, i + 2)]];
      for (let s = 0; s < 6 && n < this.max; s++, n++) {
        const t = s / 6;
        const mix = (key) => v().set(...['x', 'y', 'z'].map((c) => {
          const [w, x, y, z] = [p0[key][c], p1[key][c], p2[key][c], p3[key][c]];
          return 0.5 * (2 * x + (y - w) * t + (2 * w - 5 * x + 4 * y - z) * t * t + (3 * x - w - 3 * y + z) * t * t * t);
        }));
        const tip = mix('b');
        const k = ((p1.life + (p2.life - p1.life) * t) / 0.16) ** 1.5 * (p1.k + (p2.k - p1.k) * t);
        const inner = mix('a').lerp(tip, 0.72 - k * 0.2);
        this.pos.set([inner.x, inner.y, inner.z, tip.x, tip.y, tip.z], n * 6);
        this.col.set([0, 0, 0, tint[0] * k, tint[1] * k, tint[2] * k], n * 6);
      }
    }
    this.mesh.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

function swordFrom(assets, material, { width = 1, length = 1 } = {}) {
  const g = new THREE.Group();
  for (const { geometry, material: own } of bakedParts(assets.forest, 'antique_estoc')) {
    const geo = geometry.clone().translate(0, 0.07, 0).scale(width * length, length, width * length);
    g.add(new THREE.Mesh(geo, material ?? own.clone()));
  }
  return g;
}

/** You: a hooded ranger with a longsword and a weathered cloak. */
export class PlayerView extends Fighter {
  constructor(scene, assets) {
    super(scene, assets, 1);
    for (const m of Object.values(this.meshes)) {
      if (m.material.name === 'MI_Ranger') m.material.color.set('#b0a58c');
      m.material.envMapIntensity = 0.9;
    }
    this.measure();
    this.arm(swordFrom(assets, null), 1.32);
    const { cloth } = assets;
    this.cloak = new Cloth(scene, dress(new THREE.MeshStandardMaterial({ normalMap: cloth.normalMap, color: '#4b3a26', roughness: 0.95, side: THREE.DoubleSide }), this.state), { cols: 10, rows: 13, length: 1.02, flare: 0.9, gravity: 14, wind: 0.4, back: 1.2 });
  }

  /** Which clip, and when in it. */
  choose(ent, game) {
    const { state: s, st } = ent;
    const id = `${s}${ent.move?.dur ?? ''}${ent.combo}`;
    if (s === 'attack') {
      const [g, clip, t] = segmentAt(ent.move.segs, st);
      return { key: `${id}${g}`, clip, t, fade: 0.07, cut: true };
    }
    if (s === 'roll') return { key: s, clip: 'Roll', t: 0.12 + (st / PLAYER.rollTime) * 0.84, fade: 0.08 };
    if (s === 'air') return st < 0.3 ? { key: 'up', clip: 'NinjaJump_Start', t: 0.06 + st * 1.1, fade: 0.08 } : { key: 'float', clip: 'NinjaJump_Idle_Loop', t: st, fade: 0.25 };
    if (s === 'plunge') return { key: s, clip: 'Sword_Heavy_Combo', t: st < 9 ? Math.min(2.54, 2.34 + st * 0.6) : Math.min(3.2, 2.57 + (st - 10) * 1.6), fade: 0.12, cut: true };
    if (s === 'parry') return { key: s, clip: 'Sword_Block', t: st < 0.12 ? st * 1.6 : st < 0.34 ? 0.19 + (st - 0.12) * 0.9 : 0.39 + (st - 0.34) * 2.6, fade: 0.05, cut: ent.turned < 0.3 };
    if (s === 'heal') return { key: s, clip: 'Consume', t: st * 1.12, fade: 0.15 };
    if (s === 'hurt') return { key: s, clip: 'Hit_Chest', t: Math.min(0.32, st * 0.85), fade: 0.04 };
    if (s === 'rise') return { key: s, clip: 'LayToIdle', t: st * 1.6, fade: 0.001 };
    if (ent.touch > 0 && Math.hypot(ent.vx, ent.vz) < 1) return { key: 'land', clip: 'NinjaJump_Land', t: 0.1 + (0.22 - ent.touch), fade: 0.06 };
    return this.gait(ent, game.screen === 'title' ? 'Idle_Loop' : 'Sword_Idle', [2.6, 5.4]);
  }

  update(ent, game, dt) {
    this.pose(ent, dt, this.choose(ent, game));
    this.cape(this.cloak, dt, 10, 0.21, 0.15, 0.1);
  }
}

// ---- Plate armour. Curved sheets, open where straps would be. ----

/** A sheet wrapped part-way round +z. rows: [height, radius across, radius front to back]. */
function sheet(rows, half, { ridge = 0, n = 22 } = {}) {
  const pos = [];
  const uv = [];
  const idx = [];
  rows.forEach(([y, rx, rz], r) => {
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 2 - 1;
      const t = a * half;
      const keel = ridge * Math.exp(-((t * 5) ** 2));
      pos.push(Math.sin(t) * rx, y, Math.cos(t) * (rz + keel));
      uv.push(t * 0.4, y * 1.6);
      if (r && i) {
        const b = r * (n + 1) + i;
        idx.push(b - n - 2, b - n - 1, b - 1, b - n - 1, b, b - 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function smoothRows(rows, steps = 5) {
  const curve = new THREE.CatmullRomCurve3(rows.map((r) => v(...r)), false, 'centripetal');
  return curve.getPoints((rows.length - 1) * steps).map((p) => p.toArray());
}

/** Rolled rim along one edge of a sheet. */
function rim(y, rx, rz, half, r, mat) {
  const pts = Array.from({ length: 25 }, (_, i) => {
    const t = ((i / 24) * 2 - 1) * half;
    return v(Math.sin(t) * rx, y, Math.cos(t) * rz);
  });
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, r, 6), mat);
}

function antler(side, mat) {
  const g = new THREE.Group();
  const tine = (pts, r0) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => v(x * side, y, z)));
    const geo = new THREE.TubeGeometry(curve, 26, 1, 8);
    const p = geo.attributes.position;
    const ring = 9;
    for (let i = 0; i <= 26; i++) {
      const c = curve.getPointAt(i / 26);
      const r = r0 * (1 - (i / 26) ** 1.4 * 0.86) * (1 + 0.12 * Math.sin(i * 2.7));
      for (let k = 0; k < ring; k++) {
        const j = i * ring + k;
        p.setXYZ(j, c.x + (p.getX(j) - c.x) * r, c.y + (p.getY(j) - c.y) * r, c.z + (p.getZ(j) - c.z) * r);
      }
    }
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, mat));
  };
  tine([[0.07, 0.2, -0.02], [0.17, 0.3, -0.07], [0.33, 0.42, -0.12], [0.42, 0.62, -0.08], [0.4, 0.84, 0.02]], 0.027);
  tine([[0.13, 0.26, -0.05], [0.15, 0.33, 0.06], [0.16, 0.45, 0.13]], 0.017);
  tine([[0.27, 0.37, -0.1], [0.27, 0.5, 0], [0.25, 0.64, 0.05]], 0.017);
  tine([[0.39, 0.52, -0.1], [0.52, 0.6, -0.1], [0.6, 0.74, -0.05]], 0.016);
  tine([[0.42, 0.66, -0.06], [0.33, 0.76, -0.04], [0.29, 0.9, 0]], 0.014);
  return g;
}

/** Aldric: a dead king's champion in rusted plate, antlers through his helm, forest on his back. */
export class BossView extends Fighter {
  constructor(scene, assets) {
    super(scene, assets, 1.34);
    for (const [name, m] of Object.entries(this.meshes)) {
      if (/Hood|Pauldron|Eye|SuperHero|Head/i.test(name)) m.visible = false;
      m.material.color.set('#4a4640');
      m.material.envMapIntensity = 0.6;
    }
    const steel = this.metal(assets.rust, '#5f625f', { normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.48 });
    const rust = this.metal(assets.rust, '#a39a92', { map: assets.rust.map, roughness: 0.7, metalness: 0.6 });
    const brass = this.metal(assets.rust, '#a87a35', { roughness: 0.38 });
    const dark = dress(new THREE.MeshStandardMaterial({ color: '#050505', roughness: 1 }), this.state);
    const horn = dress(new THREE.MeshStandardMaterial({ map: assets.bark.map, normalMap: assets.bark.normalMap, color: '#cbb898', roughness: 0.75 }), this.state);
    this.glow = new THREE.MeshBasicMaterial({ color: '#000' });
    const group = (...m) => {
      const g = new THREE.Group();
      g.add(...m);
      return g;
    };
    const mesh = (geo, mat) => new THREE.Mesh(geo, mat);
    const R = (n) => this.rest(n);
    this.root.updateMatrixWorld(true);

    // Breast and back.
    const pel = R('pelvis');
    const neck = R('neck_01');
    const chestH = neck.y - pel.y;
    const body = [[0.02, 0.165, 0.135], [0.12, 0.158, 0.14], [0.24, 0.185, 0.17], [0.36, 0.215, 0.178], [0.44, 0.2, 0.145], [chestH - 0.02, 0.13, 0.1]];
    const front = mesh(sheet(smoothRows(body), 1.62, { ridge: 0.022 }), steel);
    const back = mesh(sheet(smoothRows(body.map(([y, a, b]) => [y, a, b * 0.98])), 1.6), rust);
    back.rotation.y = Math.PI;
    const base = v(0, pel.y, (R('spine_02').z + pel.z) / 2 + 0.012);
    this.wear('spine_02', group(front, back, rim(0.02, 0.169, 0.14, Math.PI, 0.009, brass), rim(chestH - 0.03, 0.137, 0.108, Math.PI, 0.011, brass)), base);
    // Gorget.
    this.wear('neck_01', group(mesh(sheet(smoothRows([[-0.05, 0.15, 0.135], [0.0, 0.105, 0.105], [0.075, 0.093, 0.098]]), Math.PI, { n: 30 }), steel), rim(0.075, 0.096, 0.101, Math.PI, 0.006, brass)), neck.clone().add(v(0, 0, 0.012)));
    // Skirt of overlapping hoops, then a plate over each thigh.
    const hoops = [0, 1, 2, 3].map((i) => mesh(sheet([[0.05 - i * 0.052, 0.172 + i * 0.014, 0.147 + i * 0.013], [-0.018 - i * 0.052, 0.186 + i * 0.014, 0.16 + i * 0.013]], Math.PI, { n: 30 }), i % 2 ? rust : steel));
    this.wear('pelvis', group(...hoops), pel.clone().add(v(0, 0, 0.01)));

    for (const [s, k] of [['l', 1], ['r', -1]]) {
      const hip = R(`thigh_${s}`);
      const knee = R(`calf_${s}`);
      const foot = R(`foot_${s}`);
      const thigh = hip.distanceTo(knee);
      const shin = knee.distanceTo(foot);
      const fwd = v(0, 0, 1);
      this.wear(`thigh_${s}`, mesh(sheet(smoothRows([[0.12, 0.112, 0.112], [0.24, 0.106, 0.112], [thigh - 0.06, 0.08, 0.088]]), 1.75, { ridge: 0.008 }), steel), hip, knee, fwd);
      this.wear(`thigh_${s}`, mesh(sheet([[0.06, 0.12, 0.135], [0.2, 0.125, 0.14], [0.26, 0.09, 0.132]], 0.75, { ridge: 0.012 }), rust), hip, knee, fwd);
      this.wear(`calf_${s}`, group(mesh(sheet(smoothRows([[-0.075, 0.066, 0.082], [-0.02, 0.082, 0.108], [0.03, 0.08, 0.104], [0.075, 0.062, 0.082]]), 1.7, { ridge: 0.02 }), steel), rim(0.075, 0.064, 0.085, 1.7, 0.005, brass)), knee, foot, fwd);
      this.wear(`calf_${s}`, mesh(sheet(smoothRows([[0.06, 0.072, 0.082], [0.16, 0.079, 0.086], [shin - 0.05, 0.056, 0.066]]), 2.5, { ridge: 0.012 }), rust), knee, foot, fwd);
      this.wear(`foot_${s}`, mesh(sheet([[-0.02, 0.055, 0.05], [0.07, 0.06, 0.055], [0.15, 0.056, 0.045], [0.21, 0.02, 0.028]], 1.6), steel), foot.clone().add(v(0, -0.045, 0)), foot.clone().add(v(0, -0.07, 0.2)), v(0, 1, 0));

      const sh = R(`upperarm_${s}`);
      const el = R(`lowerarm_${s}`);
      const wr = R(`hand_${s}`);
      const out = v().subVectors(el, sh).normalize().applyAxisAngle(v(0, 0, 1), k * 0.9); // outer side of the arm
      // Three lames down from a domed shoulder.
      const dome = [0, 1, 2].map((i) => mesh(sheet(smoothRows([[-0.075 + i * 0.06, 0.06 + i * 0.02, 0.075 + i * 0.012], [-0.02 + i * 0.066, 0.115 - i * 0.004, 0.118 - i * 0.006], [0.055 + i * 0.066, 0.122 - i * 0.012, 0.122 - i * 0.012]]), 1.9 - i * 0.15), i % 2 ? rust : steel));
      this.wear(`upperarm_${s}`, group(...dome, rim(0.187, 0.099, 0.099, 1.6, 0.007, brass)), sh, el, out);
      this.wear(`upperarm_${s}`, mesh(sheet(smoothRows([[0.15, 0.068, 0.07], [sh.distanceTo(el) - 0.04, 0.06, 0.062]]), Math.PI * 0.95), rust), sh, el, out);
      this.wear(`lowerarm_${s}`, mesh(sheet(smoothRows([[-0.06, 0.05, 0.062], [0, 0.07, 0.088], [0.06, 0.052, 0.066]]), 2.0, { ridge: 0.02 }), steel), el, wr, out);
      this.wear(`lowerarm_${s}`, group(mesh(sheet(smoothRows([[0.05, 0.06, 0.062], [0.14, 0.056, 0.058], [el.distanceTo(wr) - 0.02, 0.052, 0.055]]), Math.PI * 0.97), steel), rim(el.distanceTo(wr) - 0.02, 0.055, 0.058, 3, 0.005, brass)), el, wr, out);
      this.wear(`hand_${s}`, mesh(sheet(smoothRows([[-0.05, 0.078, 0.08], [0.0, 0.05, 0.052], [0.085, 0.056, 0.042]]), 1.8), rust), wr, wr.clone().add(v().subVectors(wr, el)), out);
    }

    // Great helm: a barrel with a cross of brass, a slit, breaths, and something alight inside.
    const helm = [[-0.145, 0.108, 0.128], [-0.06, 0.112, 0.134], [0.04, 0.113, 0.132], [0.13, 0.106, 0.118], [0.165, 0.088, 0.098], [0.182, 0.045, 0.05], [0.186, 0.001, 0.001]];
    const face = (x, y) => Math.sqrt(Math.max(0, 1 - (x / 0.112) ** 2)) * (0.134 + 0.024 * Math.exp(-((Math.asin(x / 0.112) * 5) ** 2))) + 0.002 - Math.max(0, y - 0.04) * 0.1;
    const helmet = group(mesh(sheet(smoothRows(helm, 6), Math.PI, { ridge: 0.022, n: 60 }), steel));
    const slit = (x0, x1, y, h, mat, lift) => {
      const g = new THREE.BufferGeometry();
      const p = [];
      const ix = [];
      for (let i = 0; i <= 12; i++) {
        const x = x0 + ((x1 - x0) * i) / 12;
        p.push(x, y - h, face(x, y) + lift, x, y + h, face(x, y) + lift);
        if (i) ix.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
      g.setIndex(ix);
      g.computeVertexNormals();
      return mesh(g, mat);
    };
    helmet.add(slit(-0.092, 0.092, 0.022, 0.024, brass, 0.0015), slit(-0.082, -0.01, 0.022, 0.0095, dark, 0.004), slit(0.01, 0.082, 0.022, 0.0095, dark, 0.004));
    helmet.add(slit(-0.055, -0.025, 0.022, 0.0042, this.glow, 0.0055), slit(0.025, 0.055, 0.022, 0.0042, this.glow, 0.0055));
    helmet.add(slit(-0.011, 0.011, -0.055, 0.085, brass, 0.004));
    for (const k of [-1, 1]) for (let i = 0; i < 9; i++) {
      const x = k * (0.028 + (i % 3) * 0.015);
      helmet.add(slit(x - 0.0035, x + 0.0035, -0.045 - Math.floor(i / 3) * 0.022, 0.0035, dark, 0.004));
    }
    helmet.add(rim(-0.145, 0.11, 0.131, Math.PI, 0.007, brass), antler(1, horn), antler(-1, horn));
    helmet.scale.setScalar(1.06);
    const head = R('Head');
    this.wear('Head', helmet, head.clone().add(v(0, 0.1, 0.022)), head.clone().add(v(0, 1, 0.022)));

    // Ferns and moss rooted in his shoulders.
    const fern = bakedParts(assets.forest, 'fern_02', 'fern_02_d')[0];
    const leaf = dress(fern.material.clone(), this.state);
    leaf.color.set('#8b8a55');
    leaf.side = THREE.DoubleSide;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const chest = R('spine_03');
    for (let i = 0; i < 11; i++) {
      const k = (i / 10) * 2 - 1;
      const f = mesh(fern.geometry, leaf);
      f.scale.setScalar(rnd(0.42, 0.66));
      f.rotation.set(-0.5 - rnd(0, 0.5), rnd(0, 6), k * -0.7);
      this.wear('spine_03', f, chest.clone().add(v(k * 0.23, 0.13 - k * k * 0.05, -0.12 + k * k * 0.05)));
    }

    this.measure();
    this.blade = this.metal(assets.rust, '#83868a', { roughness: 0.3, emissive: '#ff4a10', emissiveIntensity: 0 });
    this.arm(swordFrom(assets, this.blade, { width: 1.55, length: 1.2 }), 1.6);
    const { cloth } = assets;
    const wool = dress(new THREE.MeshStandardMaterial({ normalMap: cloth.normalMap, color: '#2f3a22', roughness: 1, side: THREE.DoubleSide }), this.state);
    this.mantle = new Cloth(scene, wool, { cols: 13, rows: 15, length: 1.95, flare: 0.8, gravity: 14, wind: 0.45, back: 1.1 });
    const tabard = dress(new THREE.MeshStandardMaterial({ normalMap: cloth.normalMap, color: '#5a1a12', roughness: 1, side: THREE.DoubleSide }), this.state);
    this.tabard = new Cloth(scene, tabard, { cols: 5, rows: 9, length: 0.85, flare: 0.2, gravity: 11, wind: 0.35 });
    this.lamp = new THREE.PointLight('#ff6a24', 0, 11, 1.7);
    scene.add(this.lamp);
  }

  choose(ent, game) {
    const { state: s, st } = ent;
    if (s === 'act') {
      const [g, clip, t] = segmentAt(ent.move.segs, st);
      return { key: `${ent.last}${g}`, clip, t, fade: g ? 0.14 : 0.2, cut: true };
    }
    if (s === 'cross') return ent.cross?.go ? { key: 'charge', clip: 'Sword_Dash', t: 0.27 + Math.min(1, (ent.cross.t - ent.cross.passes[ent.cross.i]) / 0.24) * 0.12, fade: 0.03, cut: true } : { key: 'ready', clip: 'Sword_Dash', t: 0.2, fade: 0.08 };
    // Down on one knee over the planted sword.
    if (s === 'spent') return { key: s, clip: 'Sword_Heavy_Combo', t: st < 1.5 ? 2.68 + st * 0.3 : 3.2 + (st - 1.5) * 1.2, fade: 0.35 };
    if (s === 'stagger') return { key: s, clip: 'Sword_Heavy_Combo', t: st < 2.4 ? 2.72 + st * 0.15 : 3.2 + (st - 2.4) * 1.2, fade: 0.25 };
    if (s === 'reel') return { key: s, clip: 'Idle_Shield_Break', t: Math.min(1.05, st * 0.85), fade: 0.06 };
    if (s === 'transform') {
      if (st < 2.2) return { key: 'bow', clip: 'Sword_Heavy_Combo', t: 2.72 + st * 0.15, fade: 0.3 };
      return st < 3.5 ? { key: 'roar', clip: 'Chest_Open', t: (st - 2.2) * 0.9, fade: 0.18 } : { key: 'after', clip: 'Sword_Idle', t: st, fade: 0.5 };
    }
    return this.gait(ent, game.screen === 'title' || game.intro > 0 ? 'Idle_Loop' : 'Sword_Idle', [2.6, 9]);
  }

  update(ent, game, dt) {
    this.state.heat.value += ((ent.phase === 2 && ent.state !== 'dead' ? 1 : 0) - this.state.heat.value) * Math.min(1, dt * 2);
    const heat = this.state.heat.value;
    this.pose(ent, dt, this.choose(ent, game));
    this.glow.color.setRGB(1.3 + heat * 3, 0.75 + heat * 0.5, 0.3 - heat * 0.1).multiplyScalar(ent.state === 'dead' ? Math.max(0, 1 - ent.st) : 1);
    this.blade.emissiveIntensity = heat * (0.55 + 0.15 * Math.sin(game.clock * 7));
    this.lamp.position.copy(this.chest).add(v(0, 0.6, 0)).addScaledVector(this.front, 0.7);
    this.lamp.intensity = heat * 12 * ent.fade;
    const seenNow = ent.fade > 0.01;
    this.root.visible = this.mantle.mesh.visible = this.tabard.mesh.visible = seenNow;
    this.cape(this.mantle, dt, 13, 0.27, 0.2, 0.1);
    const pel = v(...this.at('pelvis'));
    this.tabard.update(Array.from({ length: 5 }, (_, i) => pel.clone().addScaledVector(this.side, (i / 4 - 0.5) * 0.24 * this.scale).addScaledVector(this.front, 0.19 * this.scale).toArray()), dt, [0, 0, 0], this.capsules(1.15).slice(2));
  }
}

