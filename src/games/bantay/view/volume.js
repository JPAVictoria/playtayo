import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Light you can see in the air. For every pixel (at half size) we walk along the line of sight,
// asking the real shadow maps whether each step is lit, and gather the glow. Fireballs are
// marched the same way through turbulent 3D noise that burns, cools and turns to smoke.

export const MAX_BOOMS = 7;
export const MAX_GLOWS = 5;

/** A block of soft noise that tiles in every direction. */
function noiseBlock(n = 48) {
  const data = new Uint8Array(n * n * n);
  const layer = (cells, seed) => {
    const r = new Float32Array(cells ** 3);
    let s = seed;
    for (let i = 0; i < r.length; i++) r[i] = (s = (s * 16807) % 2147483647) / 2147483647;
    const at = (x, y, z) => r[(((z % cells) + cells) % cells) * cells * cells + (((y % cells) + cells) % cells) * cells + (((x % cells) + cells) % cells)];
    const f = (t) => t * t * (3 - 2 * t);
    return (x, y, z) => {
      const [X, Y, Z] = [x * cells, y * cells, z * cells];
      const [i, j, k] = [Math.floor(X), Math.floor(Y), Math.floor(Z)];
      const [a, b, c] = [f(X - i), f(Y - j), f(Z - k)];
      const m = (p, q, t) => p + (q - p) * t;
      return m(m(m(at(i, j, k), at(i + 1, j, k), a), m(at(i, j + 1, k), at(i + 1, j + 1, k), a), b), m(m(at(i, j, k + 1), at(i + 1, j, k + 1), a), m(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), a), b), c);
    };
  };
  const octaves = [[layer(4, 11), 0.5], [layer(8, 23), 0.28], [layer(16, 47), 0.15], [layer(24, 91), 0.07]];
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    data[i] = Math.min(255, octaves.reduce((s, [f, w]) => s + f(x / n, y / n, z / n) * w, 0) * 255);
  }
  const t = new THREE.Data3DTexture(data, n, n, n);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

const MARCH = /* glsl */ `
  uniform highp sampler2D tDepth;
  uniform highp sampler3D uNoise;
  uniform highp sampler2DShadow uMoonMap;
  uniform highp sampler2DShadow uSpotMap0;
  uniform highp sampler2DShadow uSpotMap1;
  uniform mat4 uMoonAt, uSpotAt0, uSpotAt1, uToView, uToWorld;
  uniform vec3 uEye, uMoonDir, uMoonCol;
  uniform vec3 uSpotPos[2], uSpotDir[2], uSpotCol[2];
  uniform vec2 uSpotCone;
  uniform vec4 uGlow[${MAX_GLOWS}];
  uniform vec3 uGlowCol[${MAX_GLOWS}];
  uniform vec3 uLamp[3];
  uniform vec3 uTorchPos, uTorchDir, uTorchCol;
  uniform vec4 uBoom[${MAX_BOOMS}];
  uniform vec4 uBoomIs[${MAX_BOOMS}];
  uniform float uTime, uFog;
  varying vec2 vUv;

  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  float lit(highp sampler2DShadow m, vec4 c) {
    c.xyz /= c.w;
    if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
    return texture(m, vec3(c.xy, c.z - 0.0006));
  }
  float phase(float c, float g) { return (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }

  float haze(vec3 p) {
    float n = texture(uNoise, p * 0.045 + vec3(uTime * 0.006, -uTime * 0.002, uTime * 0.004)).r;
    float low = exp(-max(p.y, 0.0) * 0.45);
    float indoor = abs(p.x) < 12.0 && abs(p.z) < 9.0 ? 1.0 : 0.0;
    return uFog * (0.35 + low * 0.9 + indoor * 0.75) * (0.25 + 1.5 * smoothstep(0.3, 0.72, n));
  }

  vec3 spot(int i, vec3 p, vec3 rd, highp sampler2DShadow m, mat4 at) {
    vec3 d = p - uSpotPos[i]; float l = length(d); d /= l;
    float c = smoothstep(uSpotCone.x, uSpotCone.y, dot(d, uSpotDir[i]));
    if (c <= 0.0) return vec3(0.0);
    return uSpotCol[i] * c * pow(l + 0.6, -1.7) * lit(m, at * vec4(p, 1.0)) * phase(dot(rd, -d), 0.55);
  }

  // ---- Fire and smoke ----
  // x: how thick, y: how hot
  vec2 blast(vec3 p, vec4 b, vec4 k) {
    vec3 q = (p - b.xyz) / b.w;
    float age = k.x, n, d;
    if (k.y > 0.5) { // a steady flame
      vec3 s = vec3(q.x, q.y * 0.5, q.z);
      n = texture(uNoise, s * 0.42 + vec3(k.z, -uTime * 0.62, k.z)).r * 0.6 + texture(uNoise, s * 1.1 + vec3(0.0, -uTime * 1.15, k.z)).r * 0.4;
      float w = mix(0.62, 0.1, clamp(q.y * 0.5 + 0.5, 0.0, 1.0));
      d = 1.0 - length(q.xz) / (w + (n - 0.42) * 0.9) - smoothstep(0.35, 1.0, q.y);
      float body = clamp(d * 1.6, 0.0, 1.0) * step(-0.72, q.y);
      return vec2(body * 0.8, body * (1.15 - 0.55 * (q.y * 0.5 + 0.5)));
    }
    n = texture(uNoise, q * 0.3 + vec3(k.z, k.z * 1.7 - age * 0.05, k.z * 2.3)).r * 0.58 + texture(uNoise, q * 0.78 + vec3(k.z * 3.1, -age * 0.1, k.z)).r * 0.42;
    d = 1.0 - length(q) + (n - 0.5) * 3.0 - 0.16;
    float thin = 1.0 - smoothstep(0.7, 2.7, age);
    float thick = smoothstep(0.0, 0.34, d - (1.0 - thin) * 0.75) * thin;
    float heat = clamp(d * 1.25 + (n - 0.5) * 1.6 + 0.35 - age * 1.35, 0.0, 1.3);
    return vec2(thick, heat);
  }
  vec3 burn(float h) {
    h = max(h, 0.0);
    return vec3(1.0, 0.28, 0.045) * pow(h, 1.7) * 3.6 + vec3(1.0, 0.72, 0.36) * pow(h, 5.0) * 4.5;
  }

  void main() {
    float z = texture2D(tDepth, vUv).r;
    vec4 v = uToView * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
    v.xyz /= v.w;
    float dist = length(v.xyz);
    vec3 rd = normalize((uToWorld * vec4(v.xyz, 0.0)).xyz);
    float jit = ign(gl_FragCoord.xy);
    vec3 sum = vec3(0.0);
    float T = 1.0;

    float L = min(dist, 52.0), last = 0.0;
    float pm = phase(dot(rd, uMoonDir), 0.62) + 0.035;
    for (int i = 0; i < STEPS; i++) {
      float f = (float(i) + jit) / float(STEPS);
      float t = L * pow(f, 1.45);
      float dt = t - last; last = t;
      vec3 p = uEye + rd * t;
      float d = haze(p);
      vec3 c = vec3(0.010, 0.014, 0.024);
      c += uMoonCol * pm * (abs(p.x) < 12.0 && abs(p.z) < 9.0 ? 1.7 : 1.0) * lit(uMoonMap, uMoonAt * vec4(p, 1.0));
      c += spot(0, p, rd, uSpotMap0, uSpotAt0) + spot(1, p, rd, uSpotMap1, uSpotAt1);
      for (int k = 0; k < 3; k++) { vec3 q = p - uLamp[k]; c += vec3(1.0, 0.55, 0.2) * 0.15 / (dot(q, q) + 0.3); }
      for (int k = 0; k < ${MAX_GLOWS}; k++) if (uGlow[k].w > 0.0) { vec3 q = p - uGlow[k].xyz; c += uGlowCol[k] * uGlow[k].w / (dot(q, q) + 0.4); }
      if (uTorchCol.r > 0.0) { vec3 q = p - uTorchPos; float l = length(q); c += uTorchCol * smoothstep(0.93, 0.985, dot(q / l, uTorchDir)) / (l * l + 0.8); }
      float a = exp(-d * dt);
      sum += T * c * (1.0 - a);
      T *= a;
    }
    // Past the last step, a plain blue-black distance.
    float far = 1.0 - exp(-max(0.0, min(dist, 150.0) - 40.0) * 0.011);
    sum += T * vec3(0.0085, 0.0125, 0.021) * far;
    T *= 1.0 - far;

    for (int i = 0; i < ${MAX_BOOMS}; i++) {
      vec4 b = uBoom[i];
      if (b.w <= 0.0) continue;
      float R = b.w * (uBoomIs[i].y > 0.5 ? 1.05 : 1.75);
      vec3 oc = uEye - b.xyz;
      float B = dot(oc, rd), C = dot(oc, oc) - R * R, D = B * B - C;
      if (D <= 0.0) continue;
      float s = sqrt(D), t0 = max(0.0, -B - s), t1 = min(dist, -B + s);
      if (t1 <= t0) continue;
      float dt = (t1 - t0) / float(FIRE), bt = 1.0;
      vec3 bc = vec3(0.0);
      for (int k = 0; k < FIRE; k++) {
        vec3 p = uEye + rd * (t0 + (float(k) + jit) * dt);
        vec2 m = blast(p, b, uBoomIs[i]);
        if (m.x < 0.004) continue;
        float flame = uBoomIs[i].y;
        float a = 1.0 - exp(-m.x * dt * (flame > 0.5 ? 2.6 : 4.2 / b.w * 1.6));
        vec3 c = burn(m.y);
        if (flame < 0.5) {
          // Smoke, lit by the moon and by the fire inside it.
          float shade = blast(p + uMoonDir * b.w * 0.32, b, uBoomIs[i]).x;
          c += vec3(0.055, 0.054, 0.052) * (uMoonCol * 0.55 * exp(-shade * 3.2) + 0.05) + vec3(0.3, 0.085, 0.015) * exp(-uBoomIs[i].x * 4.0) * (1.0 - shade * 0.7);
        }
        bc += bt * c * a;
        bt *= 1.0 - a;
        if (bt < 0.02) break;
      }
      sum = bc + sum * bt;
      T *= bt;
    }
    gl_FragColor = vec4(sum, T);
  }`;

const BLEND = /* glsl */ `
  uniform sampler2D tScene, tAir; uniform highp sampler2D tDepth; uniform vec2 uTexel; uniform vec2 uClip; uniform float uDim, uHurt; varying vec2 vUv;
  float deep(vec2 uv) { float z = texture2D(tDepth, uv).r * 2.0 - 1.0; return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - z * (uClip.y - uClip.x)); }
  void main() {
    // Smooth the grain out of the half-size picture without bleeding over edges.
    float here = deep(vUv);
    vec4 air = vec4(0.0); float w = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 uv = vUv + vec2(x, y) * uTexel * 1.25;
      float k = exp(-float(x * x + y * y) * 0.22) / (0.02 + abs(deep(uv) - here) / here);
      air += texture2D(tAir, uv) * k; w += k;
    }
    air /= w;
    vec3 c = texture2D(tScene, vUv).rgb * air.a + air.rgb;
    vec2 q = vUv - 0.5;
    c *= 1.0 - dot(q, q) * 0.75;
    float g = dot(c, vec3(0.2, 0.7, 0.1));
    c = mix(c, vec3(g * 1.0, g * 0.62, g * 0.56), uHurt * 0.75) * (1.0 - uHurt * 0.35);
    gl_FragColor = vec4(c * uDim, 1.0);
  }`;

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function makeVolume(world) {
  const noise = noiseBlock();
  const air = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, depthBuffer: false });
  const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
  const v3 = (n) => Array.from({ length: n }, () => new THREE.Vector3());
  const march = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: MARCH, depthTest: false, depthWrite: false, defines: { STEPS: 26, FIRE: 24 },
    uniforms: {
      tDepth: { value: null }, uNoise: { value: noise }, uMoonMap: { value: null }, uSpotMap0: { value: null }, uSpotMap1: { value: null },
      uMoonAt: { value: new THREE.Matrix4() }, uSpotAt0: { value: new THREE.Matrix4() }, uSpotAt1: { value: new THREE.Matrix4() }, uToView: { value: new THREE.Matrix4() }, uToWorld: { value: new THREE.Matrix4() },
      uEye: { value: new THREE.Vector3() }, uMoonDir: { value: world.moon.position.clone().normalize() }, uMoonCol: { value: new THREE.Color(0.62, 0.78, 1.15).multiplyScalar(3) },
      uSpotPos: { value: v3(2) }, uSpotDir: { value: v3(2) }, uSpotCol: { value: [new THREE.Color(0.8, 0.92, 1.1).multiplyScalar(34), new THREE.Color(1.15, 0.62, 0.28).multiplyScalar(48)] }, uSpotCone: { value: new THREE.Vector2(Math.cos(0.62), Math.cos(0.3)) },
      uGlow: { value: v4(MAX_GLOWS) }, uGlowCol: { value: v3(MAX_GLOWS) }, uLamp: { value: world.lamps.map((l) => l.position) },
      uTorchPos: { value: new THREE.Vector3() }, uTorchDir: { value: new THREE.Vector3(0, 0, -1) }, uTorchCol: { value: new THREE.Color(0, 0, 0) },
      uBoom: { value: v4(MAX_BOOMS) }, uBoomIs: { value: v4(MAX_BOOMS) }, uTime: { value: 0 }, uFog: { value: 0.021 },
    },
  });
  const blend = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: BLEND, depthTest: false, depthWrite: false,
    uniforms: { tScene: { value: null }, tAir: { value: air.texture }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() }, uClip: { value: new THREE.Vector2(0.05, 400) }, uDim: { value: 1 }, uHurt: { value: 0 } },
  });
  const [q1, q2] = [new FullScreenQuad(march), new FullScreenQuad(blend)];
  world.spots.forEach((s, i) => {
    march.uniforms.uSpotPos.value[i].copy(s.position);
    march.uniforms.uSpotDir.value[i].copy(s.target.position).sub(s.position).normalize();
  });

  return {
    march, blend,
    resize(w, h, steps, fire) {
      air.setSize(Math.round(w / 2), Math.round(h / 2));
      blend.uniforms.uTexel.value.set(1 / Math.round(w / 2), 1 / Math.round(h / 2));
      if (march.defines.STEPS !== steps || march.defines.FIRE !== fire) {
        Object.assign(march.defines, { STEPS: steps, FIRE: fire });
        march.needsUpdate = true;
      }
    },
    /** from: the finished scene with its depth. to: where to put the scene plus air. */
    render(renderer, camera, from, to, t) {
      const u = march.uniforms;
      u.tDepth.value = blend.uniforms.tDepth.value = from.depthTexture;
      const maps = [world.moon, ...world.spots].map((l) => l.shadow);
      u.uMoonMap.value = maps[0].map.depthTexture;
      u.uSpotMap0.value = maps[1].map.depthTexture;
      u.uSpotMap1.value = maps[2].map.depthTexture;
      u.uMoonAt.value.copy(maps[0].matrix);
      u.uSpotAt0.value.copy(maps[1].matrix);
      u.uSpotAt1.value.copy(maps[2].matrix);
      u.uToView.value.copy(camera.projectionMatrixInverse);
      u.uToWorld.value.copy(camera.matrixWorld);
      u.uEye.value.setFromMatrixPosition(camera.matrixWorld);
      u.uTime.value = t;
      renderer.setRenderTarget(air);
      q1.render(renderer);
      blend.uniforms.tScene.value = from.texture;
      blend.uniforms.uClip.value.set(camera.near, camera.far);
      renderer.setRenderTarget(to);
      renderer.clear();
      q2.render(renderer);
    },
    dispose() {
      for (const x of [noise, air, march, blend, q1, q2]) x.dispose();
    },
  };
}
