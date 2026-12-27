import * as THREE from 'three';
import { ground } from './ground.js';
import { bakedParts } from './props.js';

// The clearing: scanned ground, rocks and undergrowth, a wall of pines, a ruined keep, mist.
function dice(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAY = { fog: new THREE.Color('#7f8b85'), sky: new THREE.Color('#ffffff'), sun: new THREE.Color('#ffe3b8'), dens: 0.023, sunI: 3.6, env: 0.5 };
const DUSK = { fog: new THREE.Color('#4a2115'), sky: new THREE.Color('#7a2f1a'), sun: new THREE.Color('#ff7a3a'), dens: 0.026, sunI: 2.3, env: 0.22 };

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function makeWorld(scene, assets, renderer) {
  const { forest } = assets;
  const rnd = dice(41);
  const span = (a, b) => a + rnd() * (b - a);
  const time = { value: 0 };
  const o = new THREE.Object3D();

  // Light: image-based from a misty forest, and a low sun with shadows.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(assets.light);
  pmrem.dispose();
  scene.environment = env.texture;
  scene.fog = new THREE.FogExp2(DAY.fog.clone(), DAY.dens);
  const sun = new THREE.DirectionalLight('#fff', 3);
  sun.position.set(-17, 21, -15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 24), new THREE.MeshBasicMaterial({ map: assets.backdrop, side: THREE.BackSide, fog: false, depthWrite: false }));
  // The photograph sinks into the mist toward the ground, so it sits behind the real trees.
  const haze = { value: new THREE.Color() };
  sky.material.onBeforeCompile = (m) => {
    m.uniforms.uHaze = haze;
    m.vertexShader = `varying float vUp;\n${m.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vUp = normalize(position).y;');
    m.fragmentShader = `varying float vUp; uniform vec3 uHaze;\n${m.fragmentShader}`.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uHaze, 1.0 - 0.42 * smoothstep(0.02, 0.6, vUp));\n#include <opaque_fragment>');
  };
  sky.position.y = 6;
  sky.renderOrder = -1;
  scene.add(sky);

  // Ground: moss and leaf litter, mixed by noise; trodden toward the middle.
  const geo = new THREE.PlaneGeometry(150, 150, 150, 150).rotateX(-Math.PI / 2);
  const gp = geo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, ground(gp.getX(i), gp.getZ(i)));
  geo.computeVertexNormals();
  const { moss, leaves } = assets;
  const soil = new THREE.MeshStandardMaterial({ map: leaves.map, normalMap: leaves.normalMap, roughnessMap: leaves.roughnessMap, normalScale: new THREE.Vector2(1.3, 1.3) });
  soil.onBeforeCompile = (s) => {
    s.uniforms.uMoss = { value: moss.map };
    s.uniforms.uMossN = { value: moss.normalMap };
    s.vertexShader = `varying vec2 vXZ;\n${s.vertexShader}`.replace('#include <uv_vertex>', '#include <uv_vertex>\n vXZ = position.xz; vMapUv = vNormalMapUv = vRoughnessMapUv = position.xz * vec2(0.42, -0.42);');
    s.fragmentShader = `varying vec2 vXZ; uniform sampler2D uMoss; uniform sampler2D uMossN;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { p = mat2(0.8, 0.6, -0.6, 0.8) * p; vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.0), f.x), f.y); }
      float mossy; \n${s.fragmentShader}`
      .replace('#include <map_fragment>', `
        vec3 litter = texture2D(map, vMapUv).rgb; litter = mix(vec3(dot(litter, vec3(0.33))), litter, 0.55); vec3 green = texture2D(uMoss, vMapUv * 0.8).rgb;
        float n = vn(vXZ * 0.33) * 0.6 + vn(vXZ * 1.1) * 0.28 + vn(vXZ * 4.0) * 0.12;
        mossy = smoothstep(0.42, 0.6, n + smoothstep(5.0, 17.0, length(vXZ)) * 0.24 - 0.09 + (dot(green, vec3(0.33)) - dot(litter, vec3(0.33))) * 0.35);
        diffuseColor.rgb = mix(litter, green, mossy) * (0.2 + 0.22 * vn(vXZ * 0.16 + 7.0)) * mix(vec3(0.86, 0.82, 0.76), vec3(0.8, 0.95, 0.62), mossy);`)
      .replace('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0', 'mix(texture2D(normalMap, vNormalMapUv).xyz, texture2D(uMossN, vMapUv * 0.8).xyz, mossy) * 2.0 - 1.0');
  };
  const floor = new THREE.Mesh(geo, soil);
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- Scatter ----
  const sway = (m, k) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = time;
      s.vertexShader = `uniform float uTime;\n${s.vertexShader}`.replace('#include <project_vertex>', `
        #ifdef USE_INSTANCING
          vec3 at = instanceMatrix[3].xyz;
          float bend = ${k} * position.y * (sin(uTime * 1.3 + at.x * 0.4 + at.z * 0.3) + 0.4 * sin(uTime * 3.1 + position.x + at.z));
          transformed.x += bend; transformed.z += bend * 0.5;
        #endif
        #include <project_vertex>`);
    };
    m.customProgramCacheKey = () => `sway${k}`;
    return m;
  };
  /** list: [x, z, turn, size, sink, tilt]; make: material for each part. */
  const plant = (parts, list, { shadow = true, make = (m) => m } = {}) => {
    if (!list.length) return;
    for (const part of parts) {
      const m = new THREE.InstancedMesh(part.geometry, make(part.material), list.length);
      list.forEach(([x, z, turn, size, sink = 0, tilt = 0], i) => {
        o.position.set(x, ground(x, z) - sink, z);
        o.rotation.set(tilt, turn, tilt * 0.6);
        o.scale.setScalar(size);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      scene.add(m);
    }
  };
  const ring = (n, r0, r1, fn, gap = 0) => {
    const out = [];
    for (let tries = 0; out.length < n && tries < n * 30; tries++) {
      const a = span(0, Math.PI * 2);
      const r = Math.sqrt(span(r0 * r0, r1 * r1));
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      if (gap && out.some((q) => Math.hypot(q[0] - x, q[1] - z) < gap)) continue;
      const row = fn(x, z, a, r);
      if (row) out.push(row);
    }
    return out;
  };
  const inRuin = (x, z, wide = 15) => z < -14 && z > -44 && Math.abs(x) < wide;

  // Pines. Only the nearest ones cast shadows into the clearing.
  const bark = new THREE.MeshStandardMaterial({ map: assets.bark.map, normalMap: assets.bark.normalMap, roughness: 0.95, color: '#a89c8c' });
  bark.map.repeat.set(1, 1);
  const needle = sway(new THREE.MeshStandardMaterial({ map: assets.needles, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.85, color: '#8fa07c' }), 0.0022);
  const pine = (x, z, a, r) => (inRuin(x, z, 17) ? null : [x, z, span(0, 6.28), span(0.24, 0.42) * (r > 40 ? 1.15 : 1), 0.3, span(-0.03, 0.03)]);
  const treeParts = (name) => {
    const root = bakedParts(forest, name);
    const named = [];
    forest.scene.getObjectByName(name).traverse((c) => c.isMesh && named.push(/leaf/.test(c.name) || /leaf/.test(c.parent.name)));
    return root.map((p, i) => ({ geometry: p.geometry, material: named[i] ? needle : bark }));
  };
  [['pineA', 9, 40], ['pineB', 10, 46], ['pineC', 8, 40]].forEach(([name, near, far]) => {
    const parts = treeParts(name);
    plant(parts, ring(near, 21, 30, pine, 4));
    plant(parts, ring(far, 31, 68, pine, 3), { shadow: false });
  });
  plant(treeParts('bush'), ring(16, 19, 34, (x, z) => (inRuin(x, z, 9) ? null : [x, z, span(0, 6), span(0.03, 0.055), 0.05])), { shadow: true });

  // Undergrowth.
  const soften = new Map();
  const leafy = (tint, k) => (m) => {
    const key = m.uuid + tint;
    if (!soften.has(key)) {
      const c = m.clone();
      c.color.set(tint);
      c.side = THREE.DoubleSide;
      if (c.transparent) {
        c.transparent = false;
        c.alphaTest = 0.4;
      }
      soften.set(key, sway(c, k));
    }
    return soften.get(key);
  };
  const edge = (sLo, sHi) => (x, z) => (inRuin(x, z, 3.2) ? null : [x, z, span(0, 6.28), span(sLo, sHi)]);
  for (const v of ['a', 'b', 'c', 'd']) {
    plant(bakedParts(forest, 'fern_02', `fern_02_${v}`), ring(46, 14, 31, edge(0.9, 1.9)), { shadow: false, make: leafy('#a9b58c', 0.05) });
    plant(bakedParts(forest, 'shrub_03', `shrub_03_${v}`), ring(34, 13, 26, edge(1, 2)), { shadow: false, make: leafy('#b5b896', 0.08) });
  }
  plant(bakedParts(forest, 'shrub_04'), ring(16, 12, 26, edge(1, 1.8)), { shadow: false, make: leafy('#b0b48c', 0.08) });

  // Stones, fallen timber.
  const ringRock = (n, r0, r1, a, b, sink) => ring(n, r0, r1, (x, z) => (inRuin(x, z, 4) ? null : [x, z, span(0, 6.28), span(a, b), sink, span(-0.12, 0.12)]), 2);
  for (const i of ['01', '02', '04', '06']) plant(bakedParts(forest, 'rock_moss_set_01', `rock_moss_set_01_rock${i}`), ringRock(5, 16.2, 34, 0.7, 1.7, 0.1));
  for (const i of ['07', '09', '11', '12', '13']) plant(bakedParts(forest, 'rock_moss_set_02', `rock_moss_set_02_rock${i}`), ringRock(6, 14.7, 26, 0.5, 1.1, 0.05));
  plant(bakedParts(forest, 'tree_stump_01'), ringRock(7, 15.5, 28, 0.9, 1.5, 0));
  plant(bakedParts(forest, 'dead_tree_trunk'), ringRock(8, 16, 28, 1.3, 2.3, 0));

  // The keep: a gate straight ahead, walls falling away to each side, a tower behind.
  const fort = (name, x, z, turn, sink = 0, tilt = 0) => plant(bakedParts(forest, 'modular_fort_01', `modular_fort_01_${name}`), [[x, z, turn, 1, sink + 0.35, tilt]], { make: (m) => (m.color.set('#a8a698'), m) });
  const q = Math.PI / 2;
  fort('wall_thin_gate_01', 0, -21, q);
  fort('wall_thin_straight_03', -7.4, -21, q);
  fort('wall_thin_straight_04', 7.4, -21, q);
  fort('wall_thick_end_01', -13.2, -20.4, q + 0.05, 2.2, 0.05);
  fort('wall_thick_end_02', 13.4, -20.2, -q - 0.12, 3.4, -0.07);
  fort('tower_round', -13, -34, 0.4);
  fort('wall_thick_straight_02', 11, -32, 0.1, 1.5);
  plant(bakedParts(forest, 'gothic_statue'), [[-4.4, -17.6, 0.25, 1.45, 0.05, 0.03], [4.5, -17.8, -0.3, 1.45, 0.15, -0.05]]);

  // Lanterns by the gate and at the clearing's edge.
  const lampAt = [[-2.6, -16.2], [2.6, -16.4], [-13.4, 5.5], [13.2, 7]];
  plant(bakedParts(forest, 'wooden_lantern_01'), lampAt.map(([x, z]) => [x, z, span(0, 6), 1.5]));
  const flames = lampAt.map(([x, z]) => [x, ground(x, z) + 0.26, z]);
  const lamps = flames.slice(0, 2).map(([x, y, z]) => {
    const l = new THREE.PointLight('#ff9a45', 6, 9, 1.8);
    l.position.set(x, y + 0.3, z);
    scene.add(l);
    return l;
  });

  // Grass: curved blades in tufts, thick at the edge and thin where feet have worn it.
  const tuft = (() => {
    const pos = [];
    const nor = [];
    const col = [];
    const idx = [];
    for (let b = 0; b < 7; b++) {
      const a = rnd() * 6.28;
      const [cx, cz] = [Math.sin(a * 3) * 0.07, Math.cos(a * 5) * 0.07];
      const h = span(0.16, 0.36);
      const lean = span(0.04, 0.17);
      const base = pos.length / 3;
      for (let k = 0; k <= 3; k++) {
        const t = k / 3;
        const w = 0.007 * (1 - t * 0.92);
        for (const s of [-1, 1]) {
          pos.push(cx + Math.cos(a) * w * s + Math.sin(a) * lean * t * t, h * t, cz - Math.sin(a) * w * s + Math.cos(a) * lean * t * t);
          nor.push(Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3);
          const c = 0.3 + 0.7 * t;
          col.push(c, c, c * 0.9);
        }
        if (k) idx.push(base + k * 2 - 2, base + k * 2 - 1, base + k * 2, base + k * 2 - 1, base + k * 2 + 1, base + k * 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  })();
  const blades = sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, color: '#4c5a2a' }), 0.22);
  const grass = new THREE.InstancedMesh(tuft, blades, 15000);
  const tint = new THREE.Color();
  let n = 0;
  while (n < 15000) {
    const a = span(0, 6.28);
    const r = Math.sqrt(span(1, 30 * 30));
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const patch = Math.sin(x * 0.7 + 2) * Math.cos(z * 0.6) + Math.sin(x * 0.23 - z * 0.31);
    if (rnd() > 0.1 + Math.max(0, (r - 7) / 9) + patch * 0.22) continue;
    o.position.set(x, ground(x, z) - 0.01, z);
    o.rotation.set(0, span(0, 6.28), 0);
    const s = span(0.55, 1.1) * (r < 12 ? 0.6 : 1.15);
    o.scale.set(s, s * span(0.7, 1.2), s);
    o.updateMatrix();
    grass.setMatrixAt(n, o.matrix);
    grass.setColorAt(n, tint.setHSL(span(0.16, 0.27), span(0.2, 0.42), span(0.5, 0.75)));
    n += 1;
  }
  grass.receiveShadow = true;
  scene.add(grass);

  // Mist that drifts, and sunlight falling through it.
  const soft = softDot();
  const mist = Array.from({ length: 22 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, fog: false, opacity: 0.1 }));
    const a = span(0, 6.28);
    const r = span(17, 34);
    s.position.set(Math.sin(a) * r, span(0.8, 2.6), Math.cos(a) * r);
    s.scale.set(span(13, 24), span(3, 6), 1);
    s.userData = { a, r, v: span(0.004, 0.012), o: span(0.1, 0.26) };
    scene.add(s);
    return s;
  });
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uC: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vUv; varying float vN; void main() { vUv = uv; vN = fract(position.x * 0.0 + modelMatrix[3].x * 0.37); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; varying float vN; uniform float uTime; uniform vec3 uC;
      void main() { float x = abs(vUv.x - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - x), 2.0) * smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.6, vUv.y) * (0.6 + 0.4 * sin(uTime * 0.35 + vN * 20.0)); gl_FragColor = vec4(uC * a, 1.0); }`,
  });
  const along = sun.position.clone().normalize();
  const shafts = Array.from({ length: 11 }, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(span(1, 2.8), 26), shaftMat);
    m.position.set(span(-17, 13), 9, span(-20, -4));
    scene.add(m);
    return m;
  });

  // The second form sets the edge of the clearing alight.
  const fireMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uK: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying float vN; uniform float uK;
      void main() { vUv = uv; vN = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z; vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(instanceMatrix[0].xyz); vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; c.xyz += vec3(position.x * s, 0.0, 0.0) + up * position.y * s * 1.7 * uK; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 vUv; varying float vN; uniform float uTime; uniform float uK;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
      void main() { vec2 p = vec2(vUv.x * 4.0 + vN, vUv.y * 3.0 - uTime * 2.6); float t = n(p) * 0.6 + n(p * 2.3) * 0.4; float x = abs(vUv.x - 0.5) * 2.0;
        float f = smoothstep(0.0, 0.5, t * 1.5 - vUv.y * 1.15 - x * x * 0.9 + 0.12) * smoothstep(0.0, 0.08, vUv.y);
        vec3 c = mix(vec3(0.9, 0.12, 0.01), vec3(1.5, 0.55, 0.12), f * (1.0 - vUv.y)); gl_FragColor = vec4(c * f * uK * 0.9, 1.0); }`,
  });
  const fires = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), fireMat, 54);
  for (let i = 0; i < 54; i++) {
    const a = (i / 54) * 6.283 + span(-0.05, 0.05);
    const r = span(14.6, 17.5);
    o.position.set(Math.sin(a) * r, ground(Math.sin(a) * r, Math.cos(a) * r) - 0.05, Math.cos(a) * r);
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(span(0.8, 2));
    o.updateMatrix();
    fires.setMatrixAt(i, o.matrix);
  }
  fires.frustumCulled = false;
  scene.add(fires);

  const white = new THREE.Color();
  return {
    flames,
    update(game, camera, dt) {
      time.value += dt;
      const k = game.eclipse;
      scene.fog.color.lerpColors(DAY.fog, DUSK.fog, k);
      haze.value.copy(scene.fog.color);
      scene.fog.density = DAY.dens + (DUSK.dens - DAY.dens) * k;
      scene.environmentIntensity = DAY.env + (DUSK.env - DAY.env) * k;
      sky.material.color.lerpColors(DAY.sky, DUSK.sky, k);
      sun.color.lerpColors(DAY.sun, DUSK.sun, k);
      sun.intensity = DAY.sunI + (DUSK.sunI - DAY.sunI) * k;
      shaftMat.uniforms.uC.value.copy(sun.color).multiplyScalar(0.2 - k * 0.1);
      fireMat.uniforms.uK.value = k;
      fires.visible = k > 0.01;
      lamps.forEach((l, i) => {
        l.intensity = 6 + Math.sin(time.value * 9 + i * 2) * 0.8;
      });
      white.copy(scene.fog.color).multiplyScalar(1.15);
      for (const s of mist) {
        const d = s.userData;
        d.a += d.v * dt;
        s.position.x = Math.sin(d.a) * d.r;
        s.position.z = Math.cos(d.a) * d.r;
        s.material.color.copy(white);
        s.material.opacity = d.o * Math.min(1, Math.max(0, (s.position.distanceTo(camera.position) - 6) / 10));
      }
      for (const m of shafts) {
        // Lie along the sun's rays, turned to face the camera.
        const z = camera.position.clone().sub(m.position);
        const x = new THREE.Vector3().crossVectors(along, z).normalize();
        m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, along, new THREE.Vector3().crossVectors(x, along)));
      }
    },
    dispose() {
      env.dispose();
      soft.dispose();
    },
  };
}
