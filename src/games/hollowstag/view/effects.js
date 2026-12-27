import * as THREE from 'three';
import { ARENA } from '../constants.js';

const DOTS = 1100;
const HAZE = 500;
const LEAVES = 320;
const DRIFT = 90;
const UP = new THREE.Vector3(0, 1, 0);

function starTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.12, 'rgba(255,240,210,0.55)');
  r.addColorStop(0.5, 'rgba(255,220,170,0.08)');
  r.addColorStop(1, 'rgba(255,220,170,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 4 : 63;
    g.lineTo(64 + Math.cos((i * Math.PI) / 4) * s, 64 + Math.sin((i * Math.PI) / 4) * s);
  }
  g.fill();
  return new THREE.CanvasTexture(c);
}

/** Sparks, embers, dirt, leaves, warnings, shockwaves and burning stakes. */
export function makeEffects(scene, assets, flames) {
  // Glowing dots, additive. The first ones are lantern flames.
  const pos = new Float32Array(DOTS * 3);
  const col = new Float32Array(DOTS * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('tint', new THREE.BufferAttribute(col, 4)); // colour, then size
  const dots = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 700 } },
    vertexShader: `attribute vec4 tint; varying vec3 vC; uniform float uScale;
      void main() { vC = tint.rgb; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(90.0, tint.a * uScale / -m.z); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(vC * (a * a * 0.7 + smoothstep(0.35, 0.1, d)), 1.0); }`,
  }));
  dots.frustumCulled = false;
  scene.add(dots);

  // Dirt, blood and dust: soft dots that cover what is behind them.
  const hPos = new Float32Array(HAZE * 3);
  const hCol = new Float32Array(HAZE * 4);
  const hSize = new Float32Array(HAZE);
  const hGeo = new THREE.BufferGeometry();
  hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
  hGeo.setAttribute('tint', new THREE.BufferAttribute(hCol, 4));
  hGeo.setAttribute('size', new THREE.BufferAttribute(hSize, 1));
  const haze = new THREE.Points(hGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 tint; attribute float size; varying vec4 vC;
      void main() { vC = tint; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(260.0, size * 1000.0 / -m.z); gl_Position = projectionMatrix * m; }`,
    fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.0, vC.a > 0.5 ? 0.6 : 0.0, d)); }',
  }));
  haze.frustumCulled = false;
  scene.add(haze);

  const leafShape = new THREE.CircleGeometry(1, 6).scale(0.5, 1, 1);
  const lp = leafShape.attributes.position;
  for (let i = 0; i < lp.count; i++) lp.setZ(i, Math.abs(lp.getX(i)) * 0.7);
  leafShape.computeVertexNormals();
  const petals = new THREE.InstancedMesh(leafShape, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), LEAVES);
  const autumn = ['#8a5a22', '#6e3d18', '#97702c', '#5d4a22', '#7c2f14'];
  for (let i = 0; i < LEAVES; i++) petals.setColorAt(i, new THREE.Color(autumn[i % 5]));
  petals.frustumCulled = false;
  petals.castShadow = true;
  scene.add(petals);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const drift = Array.from({ length: DRIFT }, () => ({ x: rnd(-20, 20), y: rnd(0, 10), z: rnd(-20, 20), a: rnd(0, 6), s: rnd(0.03, 0.06), v: rnd(0.4, 0.9) }));

  const glow = starTexture();
  const stars = Array.from({ length: 3 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthTest: false, transparent: true, fog: false }));
    s.visible = false;
    scene.add(s);
    return s;
  });

  const beam = () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.visible = false;
    scene.add(m);
    return m;
  };
  const thread = beam();
  const lane = beam(); // the strip of ground he is about to cross
  const slash = beam();
  function lay(m, a, b, y, w, h, color, k) {
    m.visible = k > 0;
    m.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2);
    m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    m.scale.set(w, h, Math.hypot(b.x - a.x, b.z - a.z));
    m.material.color.set(color).multiplyScalar(k);
  }

  // Shockwaves: a low wall of fire and torn earth. Up to three at once.
  const waveGeo = new THREE.CylinderGeometry(1.03, 1, 1, 96, 1, true).translate(0, 0.5, 0);
  const waves = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(waveGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uK: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uK;
        void main() { float r = 0.55 + 0.25 * sin(vUv.x * 190.0 + uTime * 17.0) * sin(vUv.x * 77.0 - uTime * 6.0) + 0.2 * sin(vUv.x * 410.0); float a = pow(max(0.0, 1.0 - vUv.y), 1.5) * smoothstep(r + 0.1, r - 0.25, vUv.y);
          gl_FragColor = vec4(mix(vec3(1.5, 0.2, 0.04), vec3(1.8, 0.9, 0.35), pow(max(0.0, 1.0 - vUv.y), 5.0)) * a * uK, 1.0); }`,
    }));
    scene.add(m);
    return m;
  });
  // The scythe's sweep: a thin bright ring just off the ground.
  const scythe = new THREE.Mesh(new THREE.RingGeometry(0.55, 1, 72, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP; uniform float uT; void main() { float r = length(vP.xz); float a = pow(smoothstep(0.6, 0.99, r), 3.0) * smoothstep(1.0, 0.97, r); float ang = fract(atan(vP.x, vP.z) / 6.2832 + 0.5); float k = smoothstep(0.0, 0.25, uT * 2.4 - ang) * (1.0 - uT); gl_FragColor = vec4(vec3(1.2, 0.3, 0.08) * a * k, 1.0); }`,
  }));
  scene.add(scythe);

  const stakeGeo = new THREE.CylinderGeometry(0.035, 0.05, 1.5, 7).translate(0, -0.55, 0);
  const headGeo = new THREE.ConeGeometry(0.07, 0.34, 4).translate(0, 0.35, 0);
  const wood = new THREE.MeshStandardMaterial({ map: assets.bark.map, normalMap: assets.bark.normalMap, color: '#7d6a55' });
  const iron = new THREE.MeshStandardMaterial({ color: '#2a1a12', emissive: '#ff5a18', emissiveIntensity: 2.2, metalness: 0.6, roughness: 0.5 });
  const blades = Array.from({ length: 10 }, () => {
    const m = new THREE.Group();
    m.add(new THREE.Mesh(stakeGeo, wood), new THREE.Mesh(headGeo, iron));
    scene.add(m);
    return m;
  });

  const o = new THREE.Object3D();
  const v = new THREE.Vector3();

  return {
    update(game, dt) {
      const { fx, clock, boss, eclipse } = game;
      let n = 0;
      const dot = (x, y, z, c, k, size) => {
        if (n >= DOTS) return;
        pos.set([x, y, z], n * 3);
        col.set([c[0] * k, c[1] * k, c[2] * k, size], n * 4);
        n += 1;
      };
      for (const [i, f] of flames.entries()) dot(...f, [1.7, 0.75, 0.25], 0.75 + 0.25 * Math.sin(clock * 11 + i), 0.3);
      let p = 0;
      const petal = (x, y, z, s, a) => {
        if (p >= LEAVES) return;
        o.position.set(x, y, z);
        o.rotation.set(a, a * 0.7, a * 0.4);
        o.scale.setScalar(s);
        o.updateMatrix();
        petals.setMatrixAt(p++, o.matrix);
      };
      for (const d of drift) {
        d.a += dt * 1.4;
        d.x += (0.35 + Math.sin(d.a) * 0.25) * dt;
        d.y -= d.v * dt;
        d.z += Math.cos(d.a * 0.8) * 0.25 * dt;
        if (d.y < 0) {
          d.y = 9 + Math.random() * 2;
          d.x = rnd(-22, 18);
        }
        petal(d.x, d.y, d.z, d.s, d.a);
      }
      let h = 0;
      for (const b of fx.bits) {
        const k = b.life / b.full;
        if (b.kind === 'dirt' || b.kind === 'blood' || b.kind === 'dust') {
          if (h >= HAZE) continue;
          const dust = b.kind === 'dust';
          hPos.set([b.x, b.y, b.z], h * 3);
          const lit = 1 - eclipse * 0.7;
          hCol.set([b.color[0] * lit, b.color[1] * lit, b.color[2] * lit, dust ? 0.16 * k : Math.min(0.95, k * 3)], h * 4);
          hSize[h++] = b.r * (dust ? 3.2 - k * 1.6 : 1);
        } else if (b.kind === 'leaf') petal(b.x, b.y, b.z, b.r * 0.8 * Math.min(1, k * 3), b.spin);
        else if (b.kind === 'spark' || b.kind === 'soul') for (let i = 0; i < 4; i++) dot(b.x - b.vx * i * 0.006, b.y - b.vy * i * 0.006, b.z - b.vz * i * 0.006, b.color, k * (1.8 - i * 0.4), b.r * 2.4);
        else dot(b.x, b.y, b.z, b.color, Math.min(1, k * 1.6), b.r * 2.4);
      }
      petals.count = p;
      if (eclipse > 0.4 && dt > 0 && Math.random() < 0.7) {
        const a = rnd(0, 6.28);
        fx.bits.push({ kind: 'ember', lit: true, x: Math.sin(a) * rnd(6, 17), y: rnd(0, 1), z: Math.cos(a) * rnd(6, 17), vx: rnd(-0.5, 0.9), vy: rnd(0.6, 1.8), vz: rnd(-0.5, 0.5), r: rnd(0.015, 0.035), life: 3.5, full: 3.5, g: 0.2, color: [1, 0.4, 0.1] });
      }
      hGeo.setDrawRange(0, h);
      for (const n2 of ['position', 'tint', 'size']) hGeo.attributes[n2].needsUpdate = true;
      petals.instanceMatrix.needsUpdate = true;

      stars.forEach((s, i) => {
        const g = fx.stars[i];
        s.visible = !!g?.ent.tip;
        if (!s.visible) return;
        s.position.set(...g.ent.tip);
        s.scale.setScalar(Math.sin((g.t / 0.36) * Math.PI) * 2.3 + 0.01);
        s.material.rotation = g.red ? 0.785 : g.t * 3;
        s.material.color.set(g.red ? '#ff2a10' : '#ffffff').multiplyScalar(g.red ? 2.2 : 1);
        if (g.red) s.scale.multiplyScalar(1.6);
      });

      const c = boss.cross;
      const tint = eclipse > 0.5 ? '#ff8a40' : '#ffe2b0';
      thread.visible = lane.visible = slash.visible = false;
      if (c?.a && c.i >= 0 && !c.go) {
        const k = Math.min(1, c.t / c.passes[c.i]);
        lay(thread, c.a, c.b, 1.35, 0.015 + k * 0.03, 0.015 + k * 0.03, tint, 0.6 + k * 2);
        lay(lane, c.a, c.b, 0.03, 1.5, 0.01, tint, 0.06 + k * k * 0.3);
      }
      if (boss.slash) {
        const k = boss.slash.t / 0.35;
        lay(slash, boss.slash.a, boss.slash.b, 1.35, 0.03 + k * 0.1, 0.02 + k * 0.7 * k, tint, k * 2.4);
      }

      waves.forEach((m, i) => {
        const w = game.waves[i];
        m.visible = !!w;
        if (!w) return;
        m.position.set(w.x, 0, w.z);
        m.scale.set(w.r, 0.75, w.r);
        m.material.uniforms.uTime.value = clock;
        m.material.uniforms.uK.value = Math.max(0, Math.min(1, (ARENA + 2 - w.r) / 4));
      });
      const sc = game.scythes[0];
      scythe.visible = !!sc;
      if (sc) {
        scythe.position.set(sc.x, 0.3, sc.z);
        scythe.rotation.y = sc.yaw + 2.4;
        scythe.scale.setScalar(sc.r);
        scythe.material.uniforms.uT.value = sc.t / 0.4;
      }
      blades.forEach((m, i) => {
        const k = game.blades[i];
        m.visible = !!k;
        if (!k) return;
        m.position.set(k.x, k.y, k.z);
        m.quaternion.setFromUnitVectors(UP, v.set(...k.dir));
        m.scale.setScalar(1.25 * Math.min(1, k.mode === 'stuck' ? (0.8 - k.t) * 3 : k.mode === 'aim' ? k.t * 5 + 0.01 : 1));
        for (let q = 0; q < (k.mode === 'fly' ? 9 : 3); q++) dot(k.x - k.dir[0] * q * 0.2 + rnd(-0.05, 0.05), k.y - k.dir[1] * q * 0.2 + rnd(0, 0.12), k.z - k.dir[2] * q * 0.2, [1.4, 0.5, 0.12], 0.7 - q * 0.07, 0.3);
      });
      geo.setDrawRange(0, n);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.tint.needsUpdate = true;
    },
  };
}
