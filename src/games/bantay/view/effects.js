import * as THREE from 'three';
import { cast } from '../level.js';
import { FIRES } from '../level.js';
import { propParts } from './assets.js';
import { MAX_BOOMS, MAX_GLOWS } from './volume.js';
import { Parts, ball, block, turned } from './shapes.js';

// Everything brief: tracers, sparks, smoke puffs, bullet holes, brass, grenades and blasts.

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Z = v(0, 0, 1);
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

/** A soft star for muzzle flashes. */
function flashTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, 80);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.25, 'rgba(255,220,160,0.75)');
  glow.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = glow;
  g.fillRect(-128, -128, 256, 256);
  for (let i = 0; i < 7; i++) {
    g.rotate((Math.PI * 2) / 7 + rnd(0.12));
    const l = 70 + Math.random() * 55;
    const k = g.createLinearGradient(0, 0, l, 0);
    k.addColorStop(0, 'rgba(255,250,230,1)');
    k.addColorStop(0.5, 'rgba(255,170,70,0.7)');
    k.addColorStop(1, 'rgba(255,90,10,0)');
    g.fillStyle = k;
    g.beginPath();
    g.moveTo(0, -11);
    g.quadraticCurveTo(l * 0.6, -9, l, 0);
    g.quadraticCurveTo(l * 0.6, 9, 0, 11);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function holeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  const k = g.createRadialGradient(0, 0, 4, 0, 0, 58);
  k.addColorStop(0, 'rgba(6,6,6,1)');
  k.addColorStop(0.2, 'rgba(14,13,12,0.95)');
  k.addColorStop(0.32, 'rgba(120,115,105,0.55)');
  k.addColorStop(1, 'rgba(40,38,35,0)');
  g.fillStyle = k;
  g.fillRect(-64, -64, 128, 128);
  g.strokeStyle = 'rgba(12,12,12,0.7)';
  for (let i = 0; i < 9; i++) {
    g.lineWidth = 0.6 + Math.random() * 1.6;
    g.beginPath();
    g.moveTo(0, 0);
    const a = Math.random() * 7;
    const l = 20 + Math.random() * 28;
    g.lineTo(Math.cos(a) * l * 0.6 + rnd(4), Math.sin(a) * l * 0.6 + rnd(4));
    g.lineTo(Math.cos(a + 0.2) * l, Math.sin(a + 0.2) * l);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const PUFF_V = /* glsl */ `
  attribute vec3 aAt; attribute vec4 aIs; attribute vec3 aTint; varying vec2 vP; varying vec4 vIs; varying vec3 vTint;
  void main() {
    vP = position.xy * 2.0; vIs = aIs; vTint = aTint;
    vec4 m = viewMatrix * vec4(aAt, 1.0);
    float c = cos(aIs.z), s = sin(aIs.z);
    m.xy += mat2(c, s, -s, c) * position.xy * aIs.x;
    gl_Position = projectionMatrix * m;
  }`;
const PUFF_F = /* glsl */ `
  uniform highp sampler3D uNoise; varying vec2 vP; varying vec4 vIs; varying vec3 vTint;
  void main() {
    float r = dot(vP, vP);
    if (r > 1.0) discard;
    float n = texture(uNoise, vec3(vP * 0.28, vIs.w)).r * 0.65 + texture(uNoise, vec3(vP * 0.7, vIs.w * 1.7)).r * 0.35;
    float a = smoothstep(0.0, 0.42, (1.0 - r) * 0.9 + (n - 0.5) * 1.9 - 0.12) * vIs.y;
    gl_FragColor = vec4(vTint * (0.7 + n * 0.6), a);
  }`;

export function makeEffects(scene, gunScene, assets, volume, water) {
  const calmBox = new THREE.BoxGeometry(1, 1, 1);
  const streakMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const STREAKS = 420;
  const streaks = new THREE.InstancedMesh(calmBox, streakMat, STREAKS);
  streaks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(STREAKS * 3), 3);
  streaks.frustumCulled = false;
  scene.add(streaks);
  let live = []; // tracers and sparks

  const PUFFS = 130;
  const pg = new THREE.InstancedBufferGeometry();
  pg.index = new THREE.PlaneGeometry(1, 1).index;
  pg.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position);
  const [pAt, pIs, pTint] = [3, 4, 3].map((n) => new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * n), n));
  pg.setAttribute('aAt', pAt);
  pg.setAttribute('aIs', pIs);
  pg.setAttribute('aTint', pTint);
  const puffMat = new THREE.ShaderMaterial({ vertexShader: PUFF_V, fragmentShader: PUFF_F, uniforms: { uNoise: volume.march.uniforms.uNoise }, transparent: true, depthWrite: false });
  const puffMesh = new THREE.Mesh(pg, puffMat);
  puffMesh.frustumCulled = false;
  scene.add(puffMesh);
  let puffs = [];

  const HOLES = 140;
  const holeMap = holeTexture();
  const holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: holeMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 1 }), HOLES);
  holes.frustumCulled = false;
  holes.receiveShadow = true;
  let hole = 0;
  for (let i = 0; i < HOLES; i++) holes.setMatrixAt(i, HIDE);
  scene.add(holes);

  // Spent brass.
  const SHELLS = 48;
  const brass = new THREE.InstancedMesh(turned([[0, 0], [0.0052, 0], [0.0052, 0.003], [0.0046, 0.004], [0.0052, 0.006], [0.0052, 0.034], [0.0036, 0.039], [0.0036, 0.046], [0.003, 0.046], [0.003, 0.02]], 14), new THREE.MeshStandardMaterial({ color: '#c8913e', metalness: 1, roughness: 0.25, side: THREE.DoubleSide }), SHELLS);
  brass.frustumCulled = false;
  brass.castShadow = true;
  scene.add(brass);
  const shells = Array.from({ length: SHELLS }, () => ({ p: v(0, -9, 0), v: v(), q: new THREE.Quaternion(), w: v(), still: true }));
  let shell = 0;

  // Grenades and dropped ammo.
  const gp = new Parts();
  gp.add('hard', ball(0.034, 28, 20), { size: [1, 1.22, 1], color: '#48512f' });
  for (let i = 0; i < 6; i++) gp.add('hard', new THREE.TorusGeometry(0.0335 * Math.cos((i - 2.5) * 0.32), 0.0024, 8, 28), { at: [0, Math.sin((i - 2.5) * 0.32) * 0.041, 0], turn: [Math.PI / 2, 0, 0], color: '#3c4428' });
  gp.add('hard', turned([[0, 0.036], [0.013, 0.036], [0.013, 0.058], [0.009, 0.062], [0, 0.062]], 20), { turn: [-Math.PI / 2, 0, 0], color: '#6d6d62' });
  gp.add('hard', block(0.01, 0.07, 0.004, 0.0015), { at: [0.024, 0.03, 0], turn: [0, 0, 0.28], color: '#8b8b7c' });
  const gg = gp.merge().hard;
  const gm = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide });
  const blinkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(22, 1, 0.4) });
  const nades = Array.from({ length: 10 }, () => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(gg, gm);
    m.castShadow = true;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), blinkMat);
    l.position.y = 0.066;
    g.add(m, l);
    g.visible = false;
    scene.add(g);
    return g;
  });
  const ammo = propParts(assets, 'ammo_box');
  const drops = Array.from({ length: 8 }, () => {
    const g = new THREE.Group();
    for (const p of ammo) g.add(new THREE.Mesh(p.geometry, p.material));
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 7, 2.2) }));
    l.position.y = 0.17;
    g.add(l);
    g.scale.setScalar(1.35);
    g.visible = false;
    scene.add(g);
    return g;
  });

  // Aiming beams: one for each marksman, and one for the player's laser.
  const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.35, 0.2), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const beams = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(calmBox, beamMat.clone());
    m.visible = false;
    scene.add(m);
    return m;
  });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 1, 0.5) }));
  dot.visible = false;
  scene.add(dot);

  // Muzzle flashes: mine in front of the camera, theirs out in the yard.
  const flashMap = flashTexture();
  const flashMat = () => new THREE.MeshBasicMaterial({ map: flashMap, color: new THREE.Color(9, 6.6, 3.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const flashGeo = new THREE.PlaneGeometry(1, 1);
  const mine = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(flashGeo, flashMat());
    if (i) {
      m.rotation.set(0, Math.PI / 2, 0);
      m.rotation.x = i === 2 ? Math.PI / 2 : 0;
      m.scale.set(1.7, 0.62, 1);
      m.position.z = -0.12;
    }
    mine.add(m);
  }
  mine.visible = false;
  gunScene.add(mine);
  const theirs = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(flashGeo, flashMat());
    m.visible = false;
    m.userData.life = 0;
    scene.add(m);
    return m;
  });

  // Lights for blasts and flashes. Always present, so no shader is ever rebuilt mid-fight.
  const lights = Array.from({ length: 2 }, (_, i) => {
    const l = new THREE.PointLight(i ? '#ff8a3a' : '#ffc27a', 0, i ? 26 : 13, 1.7);
    scene.add(l);
    return { l, k: 0, fade: 10 };
  });
  let booms = [];
  const fires = FIRES.map(([x, z], i) => ({ x, y: 1.35, z, r: 0.75, fire: true, seed: i * 0.37 + 0.2 }));
  let flashLife = 0;

  const streak = (o) => {
    if (live.length > STREAKS - 4) live.shift();
    live.push(o);
  };
  const spark = (at, n, count, speed, heat = 1) => {
    for (let i = 0; i < count; i++) {
      const d = v(n[0] + rnd(0.9), n[1] + rnd(0.9), n[2] + rnd(0.9)).normalize().multiplyScalar(speed * (0.3 + Math.random()));
      streak({ p: v(...at).addScaledVector(d, 0.004), d, life: 0.18 + Math.random() * 0.4, max: 0.5, w: 0.006 + Math.random() * 0.006, c: [16 * heat, 7 * heat, 1.8 * heat], g: 9, spark: true });
    }
  };
  const puff = (at, o = {}) => {
    if (puffs.length >= PUFFS) puffs.shift();
    puffs.push({ p: v(...at), d: v(rnd(0.3), 0.25 + Math.random() * 0.3, rnd(0.3)), life: 1, fade: 1.4, r: 0.12, grow: 0.8, a: 0.4, turn: Math.random() * 6, seed: Math.random(), tint: [0.09, 0.1, 0.115], ...o });
  };
  const light = (i, at, k, fade, color) => {
    const s = lights[i];
    if (k < s.k * 0.6) return;
    s.l.position.set(...at);
    s.k = k;
    s.fade = fade;
    if (color) s.l.color.set(color);
  };

  return {
    /** muzzle: where my gun's muzzle appears in the world. */
    hear(e, muzzle, gun, quiet) {
      if (e.type === 'shot') {
        const from = e.mine ? muzzle : v(...(e.bot.muzzle ?? e.from));
        for (const end of e.ends) {
          const d = v(...end).sub(from);
          const l = d.length();
          if (l < 1.5) continue;
          d.normalize();
          streak({ p: from.clone().addScaledVector(d, 0.4), d: d.multiplyScalar(e.mine ? 210 : 130), life: l / (e.mine ? 210 : 130), max: 1, w: e.mine ? 0.011 : 0.017, c: e.mine ? [20, 13, 5] : [24, 6.5, 2], tracer: true, len: Math.min(4, l * 0.5) });
        }
        if (e.mine) {
          flashLife = quiet ? 0.02 : 0.045;
          mine.rotation.z = Math.random() * 6;
          mine.scale.setScalar((quiet ? 0.07 : 0.2) * (0.8 + Math.random() * 0.5));
          if (!quiet) light(0, [from.x, from.y, from.z], 11, 24, '#ffc27a');
          puff(from.toArray(), { r: 0.05, grow: 0.5, a: 0.16, fade: 2.4 });
        } else {
          const m = theirs.find((f) => f.userData.life <= 0) ?? theirs[0];
          m.userData.life = 0.05;
          m.position.copy(from);
          m.scale.setScalar(0.34 + Math.random() * 0.22);
          m.userData.spin = Math.random() * 6;
          light(0, [from.x, from.y, from.z], 14, 24, '#ff9d52');
          e.bot.kicked = true;
        }
      } else if (e.type === 'impact') {
        const { at, n, kind } = e;
        if (kind === 'water') {
          water.ripple(at[0], at[2], 1);
          for (let i = 0; i < 9; i++) streak({ p: v(at[0], 0.02, at[2]), d: v(rnd(1.1), 1.6 + Math.random() * 2.6, rnd(1.1)), life: 0.4, max: 0.4, w: 0.008, c: [0.35, 0.42, 0.5], g: 9.8, spark: true });
          puff([at[0], 0.08, at[2]], { r: 0.08, a: 0.32, fade: 3, tint: [0.16, 0.18, 0.21] });
          return;
        }
        spark(at, n, kind === 'metal' ? 9 : 3, kind === 'metal' ? 6 : 3.5);
        const dusty = { stone: [0.2, 0.19, 0.17], sand: [0.2, 0.16, 0.1], wood: [0.14, 0.11, 0.07] }[kind] ?? [0.1, 0.1, 0.1];
        puff(at, { d: v(...n).multiplyScalar(0.7).add(v(0, 0.2, 0)), r: 0.07, grow: 0.9, a: 0.5, fade: 2.1, tint: dusty });
        const q = new THREE.Quaternion().setFromUnitVectors(Z, v(...n)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.random() * 6));
        const s = 0.07 + Math.random() * 0.05;
        holes.setMatrixAt(hole, new THREE.Matrix4().compose(v(...at).addScaledVector(v(...n), 0.004), q, v(s, s, s)));
        holes.instanceMatrix.needsUpdate = true;
        hole = (hole + 1) % HOLES;
      } else if (e.type === 'hit') {
        spark(e.at, e.d.map((k) => -k), e.metal ? 10 : 4, 4.5);
        puff(e.at, { r: 0.06, grow: 0.7, a: 0.4, fade: 2.6, tint: e.metal ? [0.08, 0.08, 0.08] : [0.13, 0.12, 0.09] });
      } else if (e.type === 'boom') {
        const [x, y, z] = e.at;
        booms.push({ x, y: y + 0.55 * e.size, z, r: 3.1 * e.size, age: 0, seed: Math.random() });
        if (booms.length > MAX_BOOMS) booms.shift();
        light(1, [x, y + 1.1, z], 170 * e.size, 4.6);
        spark([x, y + 0.2, z], [0, 0.7, 0], Math.round(70 * e.size), 15, 1.3);
        for (let i = 0; i < 9; i++) puff([x + rnd(1.6), y + 0.1, z + rnd(1.6)], { d: v(rnd(2.6), 0.4, rnd(2.6)), r: 0.6, grow: 1.9, a: 0.28, fade: 0.55, tint: [0.075, 0.077, 0.08] });
        water.ripple(x, z, 6 * e.size);
        setTimeout(() => water.ripple(x, z, 4 * e.size), 130);
      }
    },
    /** Throw a spent case from the gun. */
    eject(at, right, up) {
      const s = shells[shell];
      shell = (shell + 1) % SHELLS;
      s.still = false;
      s.p.copy(at);
      s.v.copy(right).multiplyScalar(1.7 + Math.random()).addScaledVector(up, 1.5 + Math.random()).add(v(rnd(0.3), 0, rnd(0.3)));
      s.w.set(rnd(20), rnd(20), rnd(20));
    },
    clear() {
      live = [];
      puffs = [];
      booms = [];
      for (let i = 0; i < HOLES; i++) holes.setMatrixAt(i, HIDE);
      holes.instanceMatrix.needsUpdate = true;
      for (const s of shells) s.p.set(0, -9, 0);
    },
    update(game, camera, muzzleLocal, laser, dt) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const col = new THREE.Color();
      let n = 0;
      for (const s of live) {
        s.life -= dt;
        if (s.g) s.d.y -= s.g * dt;
        s.p.addScaledVector(s.d, dt);
        if (s.spark && s.p.y < 0.01) {
          s.p.y = 0.01;
          s.d.y *= -0.35;
          s.d.x *= 0.6;
          s.d.z *= 0.6;
        }
        if (s.life <= 0 || n >= STREAKS) continue;
        const speed = s.d.length();
        const len = s.tracer ? s.len : Math.max(0.012, speed * 0.022);
        q.setFromUnitVectors(Z, s.d.clone().divideScalar(speed || 1));
        m.compose(s.p, q, v(s.w, s.w, len));
        streaks.setMatrixAt(n, m);
        const k = s.tracer ? 1 : Math.min(1, s.life / s.max) ** 0.7;
        streaks.setColorAt(n, col.setRGB(s.c[0] * k, s.c[1] * k * k, s.c[2] * k * k * k));
        n += 1;
      }
      live = live.filter((s) => s.life > 0);
      streaks.count = n;
      streaks.instanceMatrix.needsUpdate = true;
      streaks.instanceColor.needsUpdate = true;

      n = 0;
      const eye = camera.position;
      for (const s of puffs) {
        s.life -= dt * s.fade;
        s.p.addScaledVector(s.d, dt);
        s.d.multiplyScalar(1 - Math.min(1, dt * 2));
        s.r += s.grow * dt;
      }
      puffs = puffs.filter((s) => s.life > 0);
      puffs.sort((a, b) => b.p.distanceToSquared(eye) - a.p.distanceToSquared(eye));
      for (const s of puffs) {
        pAt.setXYZ(n, s.p.x, s.p.y, s.p.z);
        pIs.setXYZW(n, s.r * 2, s.a * Math.min(1, s.life * 1.4) * Math.min(1, s.p.distanceTo(eye) * 0.9), s.turn, s.seed);
        pTint.setXYZ(n, ...s.tint);
        n += 1;
      }
      pg.instanceCount = n;
      puffMesh.visible = n > 0;
      for (const a of [pAt, pIs, pTint]) a.needsUpdate = true;

      shells.forEach((s, i) => {
        if (!s.still) {
          s.v.y -= 11 * dt;
          s.p.addScaledVector(s.v, dt);
          s.q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(s.w.x * dt, s.w.y * dt, s.w.z * dt)));
          if (s.p.y < 0.006 && s.v.y < 0) {
            s.p.y = 0.006;
            if (s.v.y > -0.7) s.still = true;
            s.v.multiplyScalar(0.45);
            s.v.y = Math.abs(s.v.y) * 0.7;
            s.w.multiplyScalar(0.5);
          }
        }
        brass.setMatrixAt(i, m.compose(s.p, s.q, v(1, 1, 1)));
      });
      brass.instanceMatrix.needsUpdate = true;

      nades.forEach((g, i) => {
        const k = game.nades[i];
        g.visible = !!k;
        if (!k) return;
        g.position.set(k.x, k.y, k.z);
        g.rotation.set(k.spin, k.spin * 0.7, 0);
        g.children[1].visible = Math.sin(k.fuse * k.fuse * 14) > 0;
      });
      drops.forEach((g, i) => {
        const k = game.drops[i];
        g.visible = !!k && (k.life > 5 || Math.sin(k.life * 12) > 0);
        if (k) {
          g.position.set(k.x, 0, k.z);
          g.rotation.y = k.x * 7;
        }
      });

      // Marksmen's beams thicken as the shot comes.
      let b = 0;
      const lay = (from, to, w, a) => {
        const k = beams[b++];
        if (!k) return;
        const d = to.clone().sub(from);
        const l = d.length();
        k.visible = l > 0.05;
        k.position.copy(from).addScaledVector(d, 0.5);
        k.quaternion.setFromUnitVectors(Z, d.divideScalar(l || 1));
        k.scale.set(w, w, l);
        k.material.opacity = a;
      };
      for (const o of game.bots) {
        if (o.dead || o.type !== 'sniper' || o.state !== 'aim' || !o.aim || !o.muzzle || b > 2) continue;
        const f = v(...o.muzzle);
        const d = v(...o.aim).sub(f).normalize();
        const h = cast(f.x, f.y, f.z, d.x, d.y, d.z, 90);
        const near = Math.max(0.5, (h?.t ?? 90) > f.distanceTo(eye) ? f.distanceTo(eye) - 0.35 : h.t);
        lay(f, f.clone().addScaledVector(d, near), 0.006 + o.charge * 0.012, 0.25 + o.charge * 0.75);
      }
      dot.visible = !!laser;
      if (laser) {
        lay(laser.from, laser.to, 0.0035, 0.16);
        dot.position.copy(laser.to);
        dot.scale.setScalar(0.5 + laser.to.distanceTo(eye) * 0.1);
      }
      for (; b < beams.length; b++) beams[b].visible = false;

      flashLife -= dt;
      mine.visible = flashLife > 0;
      if (muzzleLocal) {
        const roll = mine.rotation.z;
        mine.position.copy(muzzleLocal.at);
        mine.quaternion.copy(muzzleLocal.q).multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll));
      }
      for (const f of theirs) {
        f.userData.life -= dt;
        f.visible = f.userData.life > 0;
        if (f.visible) {
          f.quaternion.copy(camera.quaternion);
          f.rotateZ(f.userData.spin);
        }
      }

      for (const s of lights) {
        s.k *= Math.exp(-dt * s.fade);
        if (s.k < 0.3) s.k = 0;
        s.l.intensity = s.k;
      }
      const { uBoom, uBoomIs, uGlow, uGlowCol } = volume.march.uniforms;
      for (const x of booms) x.age += dt;
      booms = booms.filter((x) => x.age < 2.7);
      const all = [...booms.map((x) => ({ ...x, y: x.y + x.age * 0.75, r: x.r * (1 - Math.exp(-x.age * 9)) * (0.72 + x.age * 0.2) + 0.05 })), ...fires.map((f) => ({ ...f, age: 0 }))].slice(-MAX_BOOMS);
      for (let i = 0; i < MAX_BOOMS; i++) {
        const x = all[i];
        uBoom.value[i].set(x?.x ?? 0, x?.y ?? 0, x?.z ?? 0, x?.r ?? 0);
        uBoomIs.value[i].set(x?.age ?? 0, x?.fire ? 1 : 0, x?.seed ?? 0, 0);
      }
      const glow = [...lights.map((s) => [s.l.position, s.k * 0.007, s.l.color]), ...fires.map((f) => [f, 0.1, lights[1].l.color])];
      for (let i = 0; i < MAX_GLOWS; i++) {
        const [p, k, c] = glow[i] ?? [fires[0], 0, lights[0].l.color];
        uGlow.value[i].set(p.x, p.y, p.z, k);
        uGlowCol.value[i].set(c.r, c.g, c.b);
      }
    },
    flash: () => flashLife > 0,
    dispose() {
      flashMap.dispose();
      holeMap.dispose();
    },
  };
}
