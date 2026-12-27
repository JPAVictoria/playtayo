import * as THREE from 'three';
import { FONT, SEA } from '../constants.js';
import { TRACK, heightOn, project, sample } from '../track.js';
import { makeTerrain, rough } from './terrain.js';
import { box, merge, picture, sheet, tint } from './shapes.js';

// The coast at sunset: island, road, sea, sky, harbour and everything growing on it.
export const SUN = new THREE.Vector3(-0.86, 0.3, 0.42).normalize();
const HAZE = '#d9a98a';
const { main, short } = TRACK;
const std = (o) => new THREE.MeshStandardMaterial(o);

function seeded(n) {
  let a = n;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Sky ----

function makeSky(map) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { map: { value: map }, sun: { value: SUN } },
    vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `
      uniform sampler2D map; uniform vec3 sun; varying vec3 d;
      void main() {
        vec3 v = normalize(d);
        float up = max(v.y, 0.0);
        float turn = (atan(v.z, v.x) - atan(sun.z, sun.x)) / 6.2831853;
        vec3 cloud = textureLod(map, vec2(fract(0.6 + turn), clamp(up > 0.0 ? asin(up) / 1.5707963 : 0.0, 0.004, 0.99)), 0.0).rgb;
        float toward = max(dot(normalize(vec3(v.x, 0.0, v.z)), normalize(vec3(sun.x, 0.0, sun.z))), 0.0);
        float low = exp(-up * 5.0);
        vec3 warm = mix(vec3(0.95, 0.52, 0.36), vec3(1.5, 0.72, 0.26), toward * toward);
        vec3 col = cloud * mix(vec3(1.0, 0.95, 1.12), vec3(1.55, 1.0, 0.72), low * 0.9);
        col = mix(col, warm * (0.35 + dot(cloud, vec3(0.6))), low * (0.38 + 0.4 * toward));
        float s = max(dot(v, normalize(vec3(sun.x, 0.17, sun.z))), 0.0);
        col += vec3(1.0, 0.55, 0.2) * (pow(s, 24.0) * 0.45 + pow(s, 260.0) * 1.2);
        col += vec3(9.0, 6.4, 3.2) * smoothstep(0.99935, 0.9996, s);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), m);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}

// ---- Ground ----

/** Grass on the flat, rock on the steep, sand by the water. */
function groundMaterial(assets) {
  const m = std({ roughness: 0.95, color: '#ffffff' });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tGrass: { value: assets.grass }, tRock: { value: assets.rock }, tSand: { value: assets.sand }, tBump: { value: assets.rock_nor } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vN;
      uniform sampler2D tGrass, tRock, tSand, tBump;
      vec3 tri(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }`)
      .replace('#include <map_fragment>', `
        vec3 gn = normalize(vN);
        vec3 w3 = pow(abs(gn), vec3(4.0)); w3 /= w3.x + w3.y + w3.z;
        vec3 rock = tri(tRock, vW / 11.0, w3) * 0.6 + tri(tRock, vW / 37.0, w3) * 0.55;
        rock *= vec3(0.92, 0.9, 0.95);
        vec3 g1 = texture2D(tGrass, vW.xz / 9.0).rgb;
        vec3 g2 = texture2D(tGrass, vW.zx / 53.0).rgb;
        vec3 grass = g1 * (0.45 + g2 * 2.0) * vec3(0.62, 0.92, 0.62);
        vec3 sand = texture2D(tSand, vW.xz / 7.0).rgb * vec3(1.25, 1.12, 0.95);
        float cut = g2.g * 0.18 + g1.r * 0.1;
        float steep = smoothstep(0.80, 0.70, gn.y + cut - 0.1);
        float beach = smoothstep(3.0, 1.4, vW.y + g1.r * 2.0);
        vec3 ground = mix(mix(grass, sand, beach), rock, steep);
        ground *= mix(0.45, 1.0, smoothstep(-1.0, 1.3, vW.y)); // wet at the waterline
        diffuseColor.rgb *= ground;`)
      .replace('#include <normal_fragment_maps>', `
        vec3 bmp = (tri(tBump, vW / 11.0, w3) * 2.0 - 1.0) * steep * 1.1;
        normal = normalize(normal + (viewMatrix * vec4(bmp.x * (1.0 - w3.x), bmp.y * (1.0 - w3.y), bmp.x * w3.x, 0.0)).xyz);`);
  };
  return m;
}

// ---- Road ----

/** A ribbon laid along a path between two sideways offsets. lats: list of [lat, lift]. */
function ribbon(path, lats, { from = 0, to = path.len, step = 2, uv, lift = 0 } = {}) {
  const rows = [];
  const n = Math.max(1, Math.round((to - from) / step));
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n;
    const p = sample(path, path.closed ? s % path.len : s);
    const [rx, rz] = [-Math.cos(p.yaw), Math.sin(p.yaw)];
    rows.push(lats.map(([lat, up]) => [p.x + rx * lat, p.y + lat * p.bank + up + lift, p.z + rz * lat, s, lat]));
  }
  return sheet(rows, { uv: uv || ((p) => [p[4] / 7, p[3] / 7]), flip: true });
}

function drapeShort(g) {
  // Tuck the path under the main road where they overlap.
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const m = project(main, p.getX(i), p.getZ(i));
    if (m.over < 0) p.setY(i, Math.min(p.getY(i), heightOn(main, m.s, m.lat) - 0.05));
  }
  return g;
}

function makeRoad(scene, assets, ground) {
  const { gap } = main;
  const spans = [[0, gap.from], [gap.to, main.len]]; // the road has a hole in it
  const w = main.half;
  const tar = std({ map: assets.asphalt, normalMap: assets.asphalt_nor, roughness: 0.78, color: new THREE.Color(2.5, 2.45, 2.5) });
  const put = (list, mat, shadow = true) => {
    const m = new THREE.Mesh(merge(list), mat);
    m.receiveShadow = shadow;
    scene.add(m);
    return m;
  };
  put(spans.map(([from, to]) => ribbon(main, [-w, -w / 2, 0, w / 2, w].map((l) => [l, 0]), { from, to })), tar);

  // Verges, dropping away under the terrain. They dip where the cliff path joins.
  const verge = [];
  for (const [from, to] of spans) {
    for (const s of [-1, 1]) {
      const g = ribbon(main, [[w, 0.01], [w + 2.4, 0.03], [w + 4.2, -0.35], [w + 7, -3.4]].map(([l, u]) => [l * s, u]), { from, to });
      if (s < 0) g.index.array.reverse();
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const c = project(short, p.getX(i), p.getZ(i));
        if (!c.end && Math.abs(c.lat) < short.half + 1.2) p.setY(i, p.getY(i) - 0.5);
      }
      g.computeVertexNormals();
      verge.push(g);
    }
  }
  const sw = short.half;
  for (const s of [-1, 1]) {
    const g = drapeShort(ribbon(short, [[sw, -0.02], [sw + 1.1, -0.1], [sw + 2.4, -0.9], [sw + 4, -5]].map(([l, u]) => [l * s, u])));
    if (s < 0) g.index.array.reverse();
    g.computeVertexNormals();
    verge.push(g);
  }
  put(verge, ground);
  put([drapeShort(ribbon(short, [-sw, 0, sw].map((l) => [l, 0]), { uv: (p) => [p[4] / 5, p[3] / 5] }))], std({ map: assets.sand, roughness: 1, color: new THREE.Color(2.3, 1.75, 1.3) }));

  // Paint: edge lines, a broken yellow centre line, kerbs on the inside of bends, the start.
  const lines = [];
  const stripe = (path, a, b, from, to, color, step = 2) => lines.push(tint(ribbon(path, [[a, 0], [b, 0]], { from, to, step, lift: 0.022 }), color));
  for (const [from, to] of spans) {
    for (const s of [-1, 1]) stripe(main, Math.min(s * (w - 0.35), s * (w - 0.52)), Math.max(s * (w - 0.35), s * (w - 0.52)), from, to, '#cfcabb');
    for (let s = from + 3; s < to - 5; s += 9) stripe(main, -0.08, 0.08, s, s + 4, '#d9a21a');
  }
  main.pts.forEach((p) => {
    const inGap = p.s > gap.from - 3 && p.s < gap.to + 3;
    if (Math.abs(p.bend) < 0.014 || inGap || p.s > main.len - 3) return;
    const s = p.bend > 0 ? -1 : 1; // the inside
    const [a, b] = s < 0 ? [-w - 0.75, -w + 0.12] : [w - 0.12, w + 0.75];
    lines.push(tint(ribbon(main, [[a, 0.05], [b, 0.01]], { from: p.s, to: p.s + 2, step: 2, lift: 0.03 }), Math.floor(p.s / 2) % 2 ? '#c5202a' : '#ece7da'));
  });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 14; c++) stripe(main, -w + c, -w + c + 1, 0.4 + r, 1.4 + r, (r + c) % 2 ? '#15171b' : '#ece7da', 1);
  for (const lat of [-3, 3]) for (const back of [7]) {
    stripe(main, lat - 1.4, lat + 1.4, main.len - back + 2.8, main.len - back + 3, '#ece7da');
    for (const e of [-1.4, 1.25]) stripe(main, lat + e, lat + e + 0.15, main.len - back + 1.2, main.len - back + 3, '#ece7da');
  }
  put(lines, std({ vertexColors: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

  // Guard rails.
  const steel = [];
  const posts = [];
  for (const path of TRACK.paths) {
    for (const i of [0, 1]) {
      const s = i ? 1 : -1;
      const e = (path.half + 2.35) * s;
      let start = null;
      const n = path.pts.length;
      for (let k = 0; k <= n; k++) {
        const p = path.pts[k % n];
        const dark = path === main && p.s > main.tunnel.from - 1 && p.s < main.tunnel.to + 1;
        const on = k < n && p.wall[i] && !dark;
        if (on && start === null) start = k * path.ds;
        if (!on && start !== null) {
          const to = Math.min((k - (k === n && path.closed ? 0 : 1)) * path.ds, path.len);
          if (to - start > 2) {
            steel.push(ribbon(path, [[e, 0.42], [e - s * 0.07, 0.5], [e, 0.58], [e - s * 0.07, 0.68], [e, 0.76]], { from: start, to }));
          }
          start = null;
        }
        if (on && k % 2 === 0) posts.push([p.x + p.rx * (e + s * 0.08), p.y + e * p.bank, p.z + p.rz * (e + s * 0.08), p.yaw, k % 8 === 0]);
      }
    }
  }
  put(steel, std({ color: '#b7bbbd', roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide })).castShadow = true;
  const post = new THREE.InstancedMesh(box(0.1, 1.1, 0.12, 0, 0.22, 0), std({ color: '#7d8184', roughness: 0.6, metalness: 0.5 }), posts.length);
  const eyes = new THREE.InstancedMesh(box(0.09, 0.09, 0.13, 0, 0.88, 0), new THREE.MeshBasicMaterial({ color: '#ffb03a' }), posts.length);
  const o = new THREE.Object3D();
  posts.forEach(([x, y, z, yaw, lit], k) => {
    o.position.set(x, y, z);
    o.rotation.set(0, yaw, 0);
    o.scale.setScalar(1);
    o.updateMatrix();
    post.setMatrixAt(k, o.matrix);
    o.scale.setScalar(lit ? 1 : 0);
    o.updateMatrix();
    eyes.setMatrixAt(k, o.matrix);
  });
  scene.add(post, eyes);
}

// ---- Sea ----

function makeSea(scene, land) {
  // Ripples, tiling: a sum of waves with whole numbers of crests.
  const N = 256;
  const rnd = seeded(5);
  const waves = Array.from({ length: 34 }, () => {
    const r = 2 + rnd() * 13;
    const a = rnd() * 6.28;
    return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), rnd() * 6.28, 1 / (1 + r * 0.55)];
  });
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let [dx, dy] = [0, 0];
      for (const [i, j, f, a] of waves) {
        const c = Math.cos(((x * i + y * j) / N) * Math.PI * 2 + f) * a;
        dx += c * i;
        dy += c * j;
      }
      const l = Math.hypot(dx * 0.07, dy * 0.07, 1);
      px.set([(((-dx * 0.07) / l) * 0.5 + 0.5) * 255, (((-dy * 0.07) / l) * 0.5 + 0.5) * 255, ((1 / l) * 0.5 + 0.5) * 255, 255], (y * N + x) * 4);
    }
  }
  const ripples = new THREE.DataTexture(px, N, N);
  // Depth near the shore, for shallows and foam.
  const S = 256;
  const b = land.bounds;
  const deep = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const h = SEA - land.at(b.x + ((i + 0.5) / S) * b.w, b.z + ((j + 0.5) / S) * b.d);
      deep.set([Math.min(255, Math.max(0, h * 21 + 20)), 0, 0, 255], (j * S + i) * 4);
    }
  }
  const depth = new THREE.DataTexture(deep, S, S);
  depth.magFilter = depth.minFilter = THREE.LinearFilter;
  for (const t of [ripples, depth]) t.needsUpdate = true;
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  ripples.generateMipmaps = true;
  ripples.magFilter = THREE.LinearFilter;
  ripples.minFilter = THREE.LinearMipmapLinearFilter;
  ripples.anisotropy = 8;

  const clock = { value: 0 };
  const m = std({ color: '#0d3f4e', roughness: 0.16, metalness: 0, normalMap: ripples, normalScale: new THREE.Vector2(0.55, 0.55) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { clock, depth: { value: depth }, area: { value: new THREE.Vector4(b.x, b.z, b.w, b.d) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform float clock; uniform sampler2D depth; uniform vec4 area;')
      .replace('#include <map_fragment>', `
        vec2 q = (vP - area.xy) / area.zw;
        float dep = (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) ? 1.0 : texture2D(depth, q).r;
        float shallow = smoothstep(0.75, 0.05, dep);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.36, 0.36), shallow);
        float chop = texture2D(normalMap, vP / 13.0 + clock * 0.02).r + texture2D(normalMap, vP / 7.0 - clock * 0.03).g;
        float lap = sin(dep * 34.0 + clock * 1.3 + chop * 3.0) * 0.5 + 0.5;
        float foam = smoothstep(0.24, 0.08, dep) * smoothstep(0.7, 1.2, lap * 0.5 + chop * 0.62);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.86, 0.82), foam * 0.85);`)
      .replace('#include <normal_fragment_maps>', `
        float far = clamp(1.0 - length(vViewPosition) / 900.0, 0.12, 1.0);
        vec3 r1 = texture2D(normalMap, vP / 31.0 + vec2(clock * 0.012, clock * 0.009)).xyz * 2.0 - 1.0;
        vec3 r2 = texture2D(normalMap, vP.yx / 12.0 + vec2(-clock * 0.02, clock * 0.013)).xyz * 2.0 - 1.0;
        vec2 slope = (r1.xy + r2.xy * 0.7) * normalScale * far;
        normal = normalize((viewMatrix * vec4(slope.x, 1.0, slope.y, 0.0)).xyz);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.8, foam);');
    // World-space ripples: no tangents wanted.
    s.fragmentShader = s.fragmentShader.replace('#include <normalmap_pars_fragment>', 'uniform sampler2D normalMap; uniform vec2 normalScale;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;');
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600, 24, 24).rotateX(-Math.PI / 2), m);
  sea.position.y = SEA;
  sea.receiveShadow = true;
  scene.add(sea);
  return { clock, textures: [ripples, depth] };
}

// ---- Things that grow, and rocks ----

function palmGeometry() {
  const wood = [];
  const rows = [];
  for (let i = 0; i <= 9; i++) {
    const k = i / 9;
    const [cx, y, r] = [k * k * 1.7, k * 8.4, 0.24 - k * 0.12 + (i === 0 ? 0.1 : 0)];
    rows.push(Array.from({ length: 8 }, (_, j) => [cx + Math.cos((j / 7) * 6.283) * r, y, Math.sin((j / 7) * 6.283) * r]));
  }
  wood.push(tint(sheet(rows), '#8a7360'));
  const rnd = seeded(8);
  const leaves = [];
  for (let f = 0; f < 15; f++) {
    const a = (f / 15) * 6.283 + rnd() * 0.25;
    const lift = f % 3 === 0 ? 0.95 : f % 3 === 1 ? 0.5 : 0.05;
    const len = 3.6 + rnd() * 0.8;
    const at = (k) => [k * len * (0.96 - lift * 0.12), lift * k * 2.2 - k * k * (2.1 + lift * 0.7), 0];
    const v = [];
    const SEGS = 11;
    for (let i = 0; i < SEGS; i++) {
      const [p, q] = [at(i / SEGS), at((i + 1) / SEGS)];
      const w = 0.98 * Math.sin(((i + 0.7) / (SEGS + 0.7)) * Math.PI) ** 0.6;
      for (const s of [-1, 1]) v.push(...p, ...q, q[0] + 0.32, q[1] - w * 0.55, s * w);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
    g.computeVertexNormals();
    g.rotateY(a).translate(1.7, 8.4, 0);
    leaves.push(tint(g, ['#5d7a34', '#6d8a3a', '#4f6b30'][f % 3]));
  }
  const nuts = Array.from({ length: 5 }, (_, i) => tint(new THREE.SphereGeometry(0.17, 7, 5).translate(1.7 + Math.cos(i * 1.3) * 0.26, 8.15, Math.sin(i * 1.3) * 0.26), '#6b5a2c'));
  return merge([...wood, ...leaves, ...nuts]);
}

function tuftGeometry() {
  const rnd = seeded(3);
  const v = [];
  const c = [];
  for (let i = 0; i < 16; i++) {
    const a = rnd() * 6.28;
    const r = rnd() * 0.34;
    const h = 0.3 + rnd() * 0.5;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const b = rnd() * 6.28;
    const [dx, dz] = [Math.cos(b) * 0.05, Math.sin(b) * 0.05];
    v.push(x - dx, -0.1, z - dz, x + dx, -0.1, z + dz, x * 1.9 + dz * 2, h, z * 1.9 + dx * 2);
    c.push(0.16, 0.2, 0.06, 0.16, 0.2, 0.06, 0.62, 0.58, 0.25);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(v.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

function boulderGeometry() {
  const g = new THREE.IcosahedronGeometry(1.7, 5);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  // Flat faces cut at random, like split rock.
  const rnd = seeded(12);
  const cuts = Array.from({ length: 15 }, () => [new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 1.0 + rnd() * 0.45]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const [n, d] of cuts) v.addScaledVector(n, -Math.max(0, v.dot(n) - d) * 0.92);
    v.multiplyScalar(1 + (rough(v.x * 14 + 40, v.y * 14 + v.z * 9) - 0.5) * 0.12);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Instances, split into areas so that those out of view are skipped. */
function plant(scene, parts, spots, { shadow = true, tile = 130, receive = false } = {}) {
  const tiles = new Map();
  for (const p of spots) {
    const k = `${Math.floor(p.x / tile)},${Math.floor(p.z / tile)}`;
    if (!tiles.has(k)) tiles.set(k, []);
    tiles.get(k).push(p);
  }
  const o = new THREE.Object3D();
  const color = new THREE.Color();
  for (const list of tiles.values()) {
    for (const [geo, mat] of parts) {
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(p.rx || 0, p.a, p.rz || 0);
        o.scale.set(p.s, p.s * (p.tall || 1), p.s);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        const b = p.shade || 1;
        m.setColorAt(i, color.setRGB(b, b * (p.green || 1), b));
      });
      m.castShadow = shadow;
      m.receiveShadow = receive;
      scene.add(m);
    }
  }
}

function makeNature(scene, assets, land) {
  const rnd = seeded(42);
  const span = (a, b) => a + rnd() * (b - a);
  const clear = (x, z) => Math.min(project(main, x, z).over, project(short, x, z).over);
  const slope = (x, z) => Math.hypot(land.at(x + 2, z) - land.at(x - 2, z), land.at(x, z + 2) - land.at(x, z - 2)) / 4;
  const inTown = (x, z) => x > -165 && x < 85 && z > 190;
  const [palms, pines, rocks, tufts] = [[], [[], [], []], [], []];
  for (let i = 0; i < 5200; i++) {
    const [x, z] = [span(-330, 330), span(-290, 300)];
    const y = land.at(x, z);
    if (y < 1 || y > 90) continue;
    const s = slope(x, z);
    const d = clear(x, z);
    if (d < 3.4 || inTown(x, z)) continue;
    const thick = rough(x + 300, z - 100);
    if (y < 17 && s < 0.6) {
      if (thick > 0.42 && rnd() < 0.6) palms.push({ x, y: y - 0.2, z, a: span(0, 6.28), s: span(0.8, 1.25), rx: span(-0.09, 0.09), shade: span(0.8, 1.15) });
    } else if (y >= 15 && s < 0.85 && thick > 0.47 && rnd() < 0.62) {
      pines[i % 3].push({ x, y: y - 0.4, z, a: span(0, 6.28), s: span(0.17, 0.3), shade: span(0.75, 1.15) });
    }
  }
  for (let i = 0; i < 9000 && rocks.length < 420; i++) {
    const [x, z] = [span(-330, 330), span(-300, 310)];
    const y = land.at(x, z);
    const s = slope(x, z);
    const shore = y > -2.5 && y < 2.5 && s > 0.25;
    if (!(shore || (y > 3 && s > 0.75 && rnd() < 0.35)) || clear(x, z) < 4.5 || (inTown(x, z) && z > 235)) continue;
    rocks.push({ x, y: y - 0.7, z, a: span(0, 6.28), rx: span(-0.4, 0.4), rz: span(-0.4, 0.4), s: span(0.35, shore ? 1.5 : 1), tall: span(0.6, 1), shade: span(0.7, 1.05) });
  }
  for (const path of TRACK.paths) {
    for (const p of path.pts) {
      if (path === main && ((p.s > main.gap.from - 6 && p.s < main.gap.to + 6) || (p.s > main.tunnel.from - 4 && p.s < main.tunnel.to + 4))) continue;
      for (let i = 0; i < 9; i++) {
        const lat = (rnd() < 0.5 ? -1 : 1) * (path.half + (path === main ? 2.9 : 1.2) + rnd() ** 2 * 13);
        const [x, z] = [p.x + p.rx * lat + span(-1, 1), p.z + p.rz * lat + span(-1, 1)];
        if (clear(x, z) < 0.35 || (inTown(x, z) && (z > 236 || rnd() < 0.7)) || slope(x, z) > 0.8 || rough(x * 2, z * 2) < 0.4) continue;
        const h = land.at(x, z);
        if (h > 2) tufts.push({ x, y: Math.abs(lat) < path.half + 4 ? Math.max(h, p.y + lat * p.bank - 0.35) : h, z, a: span(0, 6.28), s: span(0.7, 1.7), shade: span(0.65, 1.1), green: span(0.9, 1.12) });
      }
    }
  }
  const palm = palmGeometry();
  plant(scene, [[palm, std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 })]], palms);
  // Palms lining the harbour.
  const row = [];
  for (let s = 14; s < 130; s += 16) {
    const p = sample(main, s);
    row.push({ x: p.x + Math.cos(p.yaw) * 11.6, y: p.y - 0.4, z: p.z - Math.sin(p.yaw) * 11.6, a: span(0, 6.28), s: span(0.95, 1.15), shade: 1 });
  }
  plant(scene, [[palm, std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 })]], row);
  const bark = std({ color: '#5b4334', roughness: 0.95 });
  const needle = std({ map: assets.needles, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85, color: '#a3b07c' });
  ['pineA', 'pineB', 'pineC'].forEach((n, i) => plant(scene, [[assets.nature[`${n}_bark`], bark], [assets.nature[`${n}_leaf`], needle]], pines[i]));
  plant(scene, [[boulderGeometry(), std({ map: assets.rock, normalMap: assets.rock_nor, roughness: 0.92, color: '#c4b4aa' })]], rocks, { receive: true });
  plant(scene, [[tuftGeometry(), std({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 })]], tufts, { shadow: false, tile: 90, receive: true });
}

// ---- Built things ----

const spot = (path, s, lat) => {
  const p = sample(path, (s + path.len) % path.len);
  return { x: p.x - Math.cos(p.yaw) * lat, y: p.y + lat * p.bank, z: p.z + Math.sin(p.yaw) * lat, yaw: p.yaw };
};
const placed = (g, { x, y, z, yaw }, turn = 0) => g.rotateY(yaw + turn).translate(x, y, z);

function enamel(words, { bg = '#0b4a8f', fg = '#f7f5ec', w = 512, h = 160, size = 92 } = {}) {
  return picture(w, h, (c) => {
    c.fillStyle = fg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = bg;
    c.beginPath();
    c.roundRect(8, 8, w - 16, h - 16, 18);
    c.fill();
    c.strokeStyle = fg;
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(18, 18, w - 36, h - 36, 12);
    c.stroke();
    c.fillStyle = fg;
    c.font = `800 ${size}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(words, w / 2, h / 2 + size * 0.08);
  });
}

function makeTunnel(scene) {
  const { from, to } = main.tunnel;
  const arch = [[-9.3, -0.4], [-9.3, 2.2], [-8.6, 4.6], [-6.6, 6.5], [-3.5, 7.6], [0, 8], [3.5, 7.6], [6.6, 6.5], [8.6, 4.6], [9.3, 2.2], [9.3, -0.4]];
  const wall = new THREE.Mesh(ribbon(main, arch, { from, to, step: 4, uv: (p, i, j) => [j / 3, p[3] / 6] }), std({ color: '#8f8a84', roughness: 0.9, side: THREE.DoubleSide }));
  const lamps = [];
  for (let s = from + 5; s < to; s += 9) {
    for (const side of [-1, 1]) {
      const p = spot(main, s, side * 5.6);
      lamps.push(placed(box(0.3, 0.1, 3), { ...p, y: p.y + 6.95 }));
    }
  }
  scene.add(wall, new THREE.Mesh(merge(lamps), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.3, 1.5) })));
  const band = [];
  for (const s of [-1, 1]) band.push(ribbon(main, [[s * 9.22, 0.9], [s * 9.22, 1.35]], { from, to, step: 4 }));
  scene.add(new THREE.Mesh(merge(band), std({ color: '#d79a1c', emissive: '#6b3f06', roughness: 0.6, side: THREE.DoubleSide })));
  // Portals.
  const face = new THREE.Shape([[-15, -3], [15, -3], [15, 9], [11.5, 13], [-11.5, 13], [-15, 9]].map(([x, y]) => new THREE.Vector2(x, y)));
  face.holes.push(new THREE.Path(arch.map(([x, y]) => new THREE.Vector2(x, y - (y < 0 ? 1 : 0)))));
  const stone = [from, to].map((s, i) => placed(new THREE.ExtrudeGeometry(face, { depth: 1.6, bevelEnabled: false }).translate(0, 0, -0.8 + (i ? 0.5 : -0.5)), spot(main, s, 0)));
  const portal = new THREE.Mesh(merge(stone), std({ color: '#b3a899', roughness: 0.9 }));
  portal.castShadow = portal.receiveShadow = true;
  scene.add(portal);
}

function makeSigns(scene, textures) {
  const board = (words, s, lat, y, w, h, opts, turn = Math.PI) => {
    const t = enamel(words, opts);
    textures.push(t);
    const p = spot(main, s, lat);
    const m = new THREE.Mesh(placed(new THREE.PlaneGeometry(w, h), { ...p, y: p.y + y }, turn), std({ map: t, roughness: 0.35 }));
    m.castShadow = true;
    scene.add(m, new THREE.Mesh(m.geometry, bare));
  };
  const bare = std({ color: '#7d8287', roughness: 0.55, metalness: 0.5, side: THREE.BackSide }); // backs of the signs
  const legs = [];
  const leg = (s, lat, h, r = 0.05) => legs.push(placed(new THREE.CylinderGeometry(r, r, h + 1, 8).translate(0, h / 2 - 0.5, 0.06), spot(main, s, lat)));
  const small = (words, s, lat, opts) => {
    board(words, s, lat, 2.5, 3.4, 1.06, { size: 78, ...opts });
    leg(s, lat - 1.2, 2.9);
    leg(s, lat + 1.2, 2.9);
  };
  // Facing the driver, on the right unless there is no room.
  small('DAHAN-DAHAN', main.len * 0.295, 10.6, { bg: '#ffc61a', fg: '#14171c', size: 66 });
  small('LAGUSAN', main.tunnel.from - 45, 10.6);
  small('TALON!', main.gap.from - 92, -10.6, { bg: '#ffc61a', fg: '#14171c' });
  small('TALON!', main.gap.from - 34, 10.6, { bg: '#d3222a' });
  small('DAUNGAN', main.gap.to + 60, -10.6);
  small('BANGIN', short.from - 26, 10.6, { bg: '#d3222a' });

  // Chevrons round the outside of tight bends.
  const tex = picture(192, 128, (c) => {
    c.fillStyle = '#ffc61a';
    c.fillRect(0, 0, 192, 128);
    c.fillStyle = '#14171c';
    for (const x of [22, 104]) {
      c.beginPath();
      [[x, 12], [x + 34, 12], [x + 70, 64], [x + 34, 116], [x, 116], [x + 36, 64]].forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
      c.fill();
    }
  });
  textures.push(tex);
  const chev = [];
  main.pts.forEach((p, i) => {
    if (i % 5 || Math.abs(p.bend) < 0.022 || (p.s > main.tunnel.from - 6 && p.s < main.tunnel.to + 6)) return;
    const out = p.bend > 0 ? 1 : -1;
    if (!p.wall[out > 0 ? 1 : 0]) return;
    const g = new THREE.PlaneGeometry(1.5, 1);
    if (out > 0) g.attributes.uv.array.forEach((v, k, a) => (a[k] = k % 2 ? v : 1 - v)); // point left
    const at = spot(main, p.s, out * 9.9);
    chev.push(placed(g, { ...at, y: at.y + 1.45 }, Math.PI + out * 0.5));
    leg(p.s, out * 9.9, 1.7, 0.04);
  });
  const arrows = new THREE.Mesh(merge(chev), std({ map: tex, roughness: 0.4, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 }));
  scene.add(arrows, new THREE.Mesh(arrows.geometry, bare));

  // Start gantry, across the road.
  board('PABILISAN', 1.5, 0, 6.7, 9.4, 1.9, { w: 1024, h: 208, size: 150 });
  for (const s of [-1, 1]) leg(1.5, s * 9.8, 7.6, 0.16);
  legs.push(placed(box(19.8, 0.16, 0.2, 0, 7.55, 0.12), spot(main, 1.5, 0)), placed(box(19.8, 0.16, 0.2, 0, 5.75, 0.12), spot(main, 1.5, 0)));
  const m = new THREE.Mesh(merge(legs), std({ color: '#8d9296', roughness: 0.5, metalness: 0.6 }));
  m.castShadow = true;
  scene.add(m);
}

function makeHarbour(scene, textures) {
  const rnd = seeded(77);
  const span = (a, b) => a + rnd() * (b - a);
  const parts = [];
  // Quay wall and deck, on the sea side of the start.
  for (let s = -118; s < 128; s += 6) {
    const p = spot(main, s, 0);
    parts.push(tint(placed(box(15, 6, 6.6, -17.2, -3.12, 0), p), '#a59c90'));
    parts.push(tint(placed(box(0.7, 0.35, 6.6, -24.4, 0.04, 0), p), '#c7beb0'));
    if ((s + 118) % 24 === 0) parts.push(tint(placed(new THREE.CylinderGeometry(0.22, 0.3, 0.7, 10).translate(-23.4, 0.2, 0), p), '#2c2e33'));
  }
  // Houses along the road, with warm windows.
  const lit = [];
  const WALLS = ['#d8c6a5', '#c98f6b', '#8fb0a8', '#dcd6c4', '#c9a24f', '#a9bccb'];
  const ROOFS = ['#8c3b2a', '#4d5f63', '#7a4630', '#3f6b5c'];
  for (let s = -128; s < 122; s += 15.5) {
    if (Math.abs(s - 2) < 5) continue;
    const [w, h, d] = [span(9.5, 12.5), span(3.6, 7.4), span(8, 11)];
    const p = spot(main, s + span(-1, 1), -(17 + d / 2 + span(0, 3)));
    p.y -= 0.6;
    parts.push(tint(placed(box(d, h + 1, w, 0, h / 2, 0), p), WALLS[Math.floor(rnd() * 6)]));
    const roof = new THREE.CylinderGeometry(0.01, (d + 1.6) * 0.5, 2.3, 4, 1).rotateY(Math.PI / 4).scale(1.414, 1, (1.414 * (w + 1.4)) / (d + 1.6)).translate(0, h + 1.55, 0);
    parts.push(tint(placed(roof, p), ROOFS[Math.floor(rnd() * 4)]));
    parts.push(tint(placed(box(2.4, 0.12, w * 0.9, -d / 2 - 1.1, 2.7, 0, 0, 0, 0.14), p), ROOFS[Math.floor(rnd() * 4)]));
    for (let f = 0; f < Math.floor(h / 3.2); f++) {
      for (let k = -1; k <= 1; k++) {
        if (f === 0 && k === 0) parts.push(tint(placed(box(0.1, 2.2, 1.1, -d / 2 - 0.02, 1.2, 0), p), '#4a3222'));
        else lit.push(tint(placed(box(0.08, 1.15, 1.25, -d / 2 - 0.02, 1.75 + f * 3.1, k * w * 0.3), p), rnd() < 0.7 ? '#ffbe62' : '#33424c'));
      }
    }
  }
  // Lamp posts on the quay.
  for (let s = -106; s < 122; s += 25) {
    const p = spot(main, s, 0);
    parts.push(tint(placed(new THREE.CylinderGeometry(0.07, 0.11, 6.4, 8).translate(-10.4, 3.2, 0), p), '#3a3f44'));
    parts.push(tint(placed(box(1.7, 0.09, 0.09, -9.6, 6.35, 0), p), '#3a3f44'));
    lit.push(tint(placed(new THREE.SphereGeometry(0.24, 12, 8).translate(-8.8, 6.2, 0), p), '#ffd38a'));
  }
  // Bangka: outrigger boats, rocking gently at their moorings.
  const boat = (hull) => {
    const g = [];
    const rows = [];
    for (let i = 0; i <= 14; i++) {
      const k = i / 7 - 1;
      const w = 0.62 * (1 - Math.abs(k) ** 2.6);
      const up = Math.abs(k) ** 3 * 1.0;
      rows.push([[-w, 0.75 + up, k * 5.2], [-w * 0.8, 0.1 + up * 0.7, k * 5], [0, -0.35 + up * 0.8, k * 4.7], [w * 0.8, 0.1 + up * 0.7, k * 5], [w, 0.75 + up, k * 5.2]]);
    }
    g.push(tint(sheet(rows), hull), tint(sheet(rows, { flip: true }), '#e8dfcb'));
    for (const s of [-1, 1]) g.push(tint(new THREE.CapsuleGeometry(0.075, 7, 4, 8).rotateX(Math.PI / 2).translate(s * 3, 0.05, 0), '#e6d3a0'));
    for (const z of [-2, 2]) g.push(tint(box(6.2, 0.07, 0.07, 0, 0.72, z), '#d9c48e'));
    g.push(tint(box(1.5, 0.06, 3, 0, 2.2, -0.4), '#d8d2c2'));
    for (const [x, z] of [[-0.6, -1.7], [0.6, -1.7], [-0.6, 0.9], [0.6, 0.9]]) g.push(tint(box(0.05, 1.6, 0.05, x, 1.4, z), '#b99e63'));
    return merge(g);
  };
  const boats = [];
  const wood = std({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  ['#0d5fa8', '#c3161c', '#1c6b45', '#e0a11a', '#0d5fa8', '#d9d2c0'].forEach((c, i) => {
    const m = new THREE.Mesh(boat(c), wood);
    const p = spot(main, -96 + i * 38, 33 + (i % 3) * 5);
    m.position.set(p.x, SEA, p.z);
    m.rotation.y = p.yaw + 0.3 - i * 0.35;
    m.castShadow = true;
    scene.add(m);
    boats.push(m);
  });

  // Banderitas: fiesta bunting strung over the straight.
  const flags = [];
  const COLORS = ['#e0322c', '#ffc61a', '#1f7ac2', '#2d9a57', '#f3efe2', '#e36aa0'];
  const poles = [];
  for (let n = 0; n < 11; n++) {
    const s = -96 + n * 17;
    if (Math.abs(s - 1.5) < 6) continue;
    const [a, b] = [spot(main, s, -9.9), spot(main, s + 7, 9.9)];
    for (const p of [a, b]) poles.push(tint(new THREE.CylinderGeometry(0.06, 0.08, 8, 7).translate(p.x, p.y + 3.7, p.z), '#c9bda2'));
    const at = (k) => new THREE.Vector3(a.x + (b.x - a.x) * k, a.y + 7.6 - Math.sin(k * Math.PI) * 1.1, a.z + (b.z - a.z) * k);
    const dir = at(1).sub(at(0)).normalize();
    for (let i = 0; i < 26; i++) {
      const [p, q] = [at((i + 0.1) / 26), at((i + 0.9) / 26)];
      const tip = p.clone().lerp(q, 0.5).add(new THREE.Vector3(dir.z * 0.12 * Math.sin(i * 2.3), -0.62, -dir.x * 0.12 * Math.sin(i * 2.3)));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...tip, ...q], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2));
      g.computeVertexNormals();
      flags.push(tint(g, COLORS[(i + n) % 6]));
      const l = p.distanceTo(q);
      if (i % 2 === 0) flags.push(tint(box(l * 2.6, 0.015, 0.015).rotateY(-Math.atan2(dir.z, dir.x)).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), '#efe8d6'));
    }
  }
  const cloth = new THREE.Mesh(merge(flags), std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }));
  const solid = new THREE.Mesh(merge([...parts, ...poles]), std({ vertexColors: true, roughness: 0.85 }));
  solid.castShadow = solid.receiveShadow = cloth.castShadow = true;
  scene.add(solid, cloth, new THREE.Mesh(merge(lit), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.7, 1.6, 1.5) })));
  return boats;
}

// Concrete under both sides of the jump.
function makeJump(scene) {
  const { from, to } = main.gap;
  const parts = [];
  for (const [s, d] of [[from, -1.6], [to, 1.6]]) {
    parts.push(tint(placed(box(18, 9, 3.2, 0, -4.62, d), spot(main, s, 0)), '#a79d90'));
    for (let i = 0; i < 18; i++) parts.push(tint(placed(box(1, 0.5, 0.06, i - 8.5, -0.32, d > 0 ? -0.03 : 0.03), spot(main, s, 0)), i % 2 ? '#d3222a' : '#efe9da'));
  }
  const m = new THREE.Mesh(merge(parts), std({ vertexColors: true, roughness: 0.85 }));
  m.receiveShadow = true;
  scene.add(m);
}

export function makeWorld(scene, assets, renderer) {
  const textures = [];
  const sky = makeSky(assets.sky);
  scene.add(sky);
  scene.fog = new THREE.FogExp2(HAZE, 0.00105);

  // Reflections and soft light come from the sky itself.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const probe = new THREE.Scene();
  probe.add(sky.clone());
  probe.add(new THREE.Mesh(new THREE.CircleGeometry(900, 32).rotateX(-Math.PI / 2).translate(0, -40, 0), new THREE.MeshBasicMaterial({ color: '#4b463f' })));
  const env = pmrem.fromScene(probe, 0, 1, 2000);
  scene.environment = env.texture;
  pmrem.dispose();

  const land = makeTerrain();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(land.pos, 3));
  g.setIndex(land.idx);
  g.computeVertexNormals();
  const ground = groundMaterial(assets);
  const island = new THREE.Mesh(g, ground);
  island.castShadow = island.receiveShadow = true;
  scene.add(island);

  makeRoad(scene, assets, ground);
  const sea = makeSea(scene, land);
  textures.push(...sea.textures);
  makeNature(scene, assets, land);
  makeTunnel(scene);
  makeJump(scene);
  makeSigns(scene, textures);
  const boats = makeHarbour(scene, textures);

  return {
    land,
    update(dt) {
      sea.clock.value += dt;
      const t = sea.clock.value;
      boats.forEach((b, i) => {
        b.position.y = SEA + Math.sin(t * 0.9 + i * 1.7) * 0.12;
        b.rotation.z = Math.sin(t * 0.7 + i) * 0.035;
      });
    },
    dispose() {
      env.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
