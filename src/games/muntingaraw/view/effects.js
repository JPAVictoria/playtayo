import * as THREE from 'three';
import { BUBBLER, HOUSE } from '../layout.js';
import { picture } from './shapes.js';

// ---- Sky ----
const SKY = {
  vertexShader: `
    varying vec3 dir;
    void main() { dir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
  fragmentShader: `
    varying vec3 dir;
    uniform vec3 high; uniform vec3 low; uniform vec3 sun; uniform float night; uniform float grey; uniform float t;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec3 d = normalize(dir);
      float h = max(d.y, 0.0);
      vec3 c = mix(low, high, pow(min(1.0, h * 1.7), 0.7));
      vec2 q = d.xz / (h + 0.22) * 1.5 + t * 0.006;
      float n = noise(q) * 0.55 + noise(q * 2.1) * 0.3 + noise(q * 4.3) * 0.15;
      float cloud = smoothstep(0.52 - grey * 0.35, 0.62, n) * smoothstep(0.0, 0.12, d.y);
      c = mix(c, mix(vec3(1.0), low, 0.25) * mix(1.0, 0.62, grey) * (1.0 - night * 0.8), cloud * 0.85);
      float s = dot(d, sun);
      c += (vec3(1.0, 0.85, 0.5) * smoothstep(0.9975, 0.9985, s) * (1.0 - cloud) + vec3(1.0, 0.7, 0.35) * pow(max(s, 0.0), 60.0) * 0.35) * (1.0 - night) * (1.0 - grey);
      vec2 g = floor(d.xz / (h + 0.3) * 70.0);
      c += step(0.988, hash(g)) * night * smoothstep(0.05, 0.3, d.y) * (1.0 - cloud) * (0.55 + 0.45 * sin(t * 2.0 + hash(g + 4.0) * 40.0));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

// ---- Rain ----
const DROPS = 1400;
const RAIN = {
  vertexShader: `
    attribute vec4 drop; // x, z, height, end of the streak
    uniform float t; uniform vec2 at; uniform vec4 house;
    varying float show;
    void main() {
      vec3 p;
      p.xz = mod(drop.xy - at + 15.0, 30.0) - 15.0 + at;
      p.y = mod(drop.z - t * 15.0, 12.0) + drop.w * 0.42;
      // None inside the house, even with the roof lifted off.
      show = p.x > house.x && p.x < house.y && p.z > house.z && p.z < house.w ? 0.0 : 1.0;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: 'uniform float a; varying float show; void main() { if (show < 0.99) discard; gl_FragColor = vec4(0.82, 0.92, 1.0, a * 0.5); }',
};

function icon(draw) {
  return picture(128, 128, (c) => {
    c.lineCap = c.lineJoin = 'round';
    draw(c);
  });
}
const heart = (c, x, y, s) => {
  c.beginPath();
  c.moveTo(x, y + s);
  c.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.9, y - s * 1.2, x, y - s * 0.35);
  c.bezierCurveTo(x + s * 0.9, y - s * 1.2, x + s * 1.6, y - s * 0.1, x, y + s);
};
const starPath = (c, x, y, r) => {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const q = i % 2 ? r * 0.48 : r;
    c.lineTo(x + Math.sin((i * Math.PI) / 5) * q, y - Math.cos((i * Math.PI) / 5) * q);
  }
  c.closePath();
};
const ink = (c, fill, w = 7) => {
  c.lineWidth = w;
  c.strokeStyle = '#fff';
  c.stroke();
  c.fillStyle = fill;
  c.fill();
};
const letter = (c, s, x, y, size, col) => {
  c.font = `800 ${size}px 'Grandstander Variable', sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 10;
  c.strokeStyle = '#fff';
  c.strokeText(s, x, y);
  c.fillStyle = col;
  c.fillText(s, x, y);
};

// What the child is thinking of when a need runs low.
const THOUGHTS = {
  food: (c) => {
    c.fillStyle = '#e4432f';
    c.beginPath();
    c.arc(64, 54, 24, 0, Math.PI);
    c.fill();
    c.fillStyle = '#ffb81f';
    c.beginPath();
    c.arc(64, 52, 19, Math.PI, 0);
    c.fill();
  },
  energy: (c) => (letter(c, 'Z', 54, 58, 40, '#33385f'), letter(c, 'z', 80, 40, 26, '#33385f')),
  fun: (c) => {
    c.beginPath();
    c.arc(64, 52, 24, 0, 7);
    c.fillStyle = '#ffb81f';
    c.fill();
    c.beginPath();
    c.arc(64, 52, 24, -0.6, 0.9);
    c.lineTo(64, 52);
    c.fillStyle = '#2f7fd6';
    c.fill();
    c.beginPath();
    c.arc(64, 52, 24, 2.2, 3.7);
    c.lineTo(64, 52);
    c.fillStyle = '#e4432f';
    c.fill();
  },
  clean: (c) => {
    c.fillStyle = '#2f7fd6';
    c.beginPath();
    c.moveTo(64, 24);
    c.bezierCurveTo(92, 58, 84, 78, 64, 78);
    c.bezierCurveTo(44, 78, 36, 58, 64, 24);
    c.fill();
  },
  love: (c) => (heart(c, 64, 50, 24), (c.fillStyle = '#e0569a'), c.fill()),
};

export function makeEffects(scene) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 20),
    new THREE.ShaderMaterial({ ...SKY, side: THREE.BackSide, depthWrite: false, uniforms: { high: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 }, grey: { value: 0 }, t: { value: 0 } } }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  const drops = new Float32Array(DROPS * 8);
  for (let i = 0; i < DROPS; i++) {
    const [x, z, y] = [Math.random() * 30, Math.random() * 30, Math.random() * 12];
    drops.set([x, z, y, 0, x, z, y, 1], i * 8);
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3));
  rg.setAttribute('drop', new THREE.BufferAttribute(drops, 4));
  const rain = new THREE.LineSegments(
    rg,
    new THREE.ShaderMaterial({ ...RAIN, transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, a: { value: 0 }, at: { value: new THREE.Vector2() }, house: { value: new THREE.Vector4(HOUSE.x0 - 0.5, HOUSE.x1 + 0.5, HOUSE.z0 - 0.5, HOUSE.z1 + 0.5) } } }),
  );
  rain.frustumCulled = false;
  scene.add(rain);

  // Flying bits: a pool of little balls that catch the light, and another that glows by itself.
  const o = new THREE.Object3D();
  const col = new THREE.Color();
  function swarm(max, material) {
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), material, max);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const pool = Array.from({ length: max }, () => ({ life: 0 }));
    for (let i = 0; i < max; i++) mesh.setColorAt(i, col.set('#ffffff'));
    let next = 0;
    return {
      add(p) {
        pool[next] = { g: 9, life: 1, size: 0.03, ...p };
        mesh.setColorAt(next, col.set(p.color));
        mesh.instanceColor.needsUpdate = true;
        next = (next + 1) % max;
      },
      update(dt) {
        pool.forEach((p, i) => {
          if (p.life > 0) {
            p.life -= dt;
            p.vy -= p.g * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            if (p.y < 0.02 && p.vy < 0) p.vy *= -0.3;
            o.position.set(p.x, Math.max(0.02, p.y), p.z);
            o.scale.setScalar(p.life > 0 ? p.size * Math.min(1, p.life * 4) : 0);
          } else o.scale.setScalar(0);
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  }
  const bits = swarm(160, new THREE.MeshStandardMaterial({ roughness: 0.3, transparent: true, opacity: 0.88 }));
  const sparks = swarm(320, new THREE.MeshBasicMaterial({ fog: false }));
  const bit = (p) => bits.add(p);
  const spread = (v) => (Math.random() - 0.5) * v;

  // Icons that float up and fade.
  const icons = {
    heart: icon((c) => (heart(c, 64, 64, 34), ink(c, '#e0569a'))),
    star: icon((c) => (starPath(c, 64, 66, 48), ink(c, '#ffb81f', 9))),
    note: icon((c) => letter(c, '♪', 64, 64, 92, '#7b55c7')),
    zzz: icon((c) => letter(c, 'z', 64, 64, 84, '#33385f')),
  };
  const thoughts = Object.fromEntries(
    Object.entries(THOUGHTS).map(([id, draw]) => [
      id,
      icon((c) => {
        c.fillStyle = '#fff';
        for (const [x, y, r] of [[64, 52, 46], [38, 104, 9], [28, 120, 5]]) {
          c.beginPath();
          c.arc(x, y, r, 0, 7);
          c.fill();
        }
        draw(c);
      }),
    ]),
  );
  const floats = Array.from({ length: 12 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: icons.star, transparent: true, depthWrite: false, depthTest: false }));
    s.visible = false;
    s.life = 0;
    s.renderOrder = 5;
    scene.add(s);
    return s;
  });
  let nf = 0;
  function float(name, x, y, z, size = 0.36) {
    const s = floats[nf];
    nf = (nf + 1) % floats.length;
    s.material.map = icons[name];
    s.position.set(x, y, z);
    s.size = size;
    s.life = 1.6;
    s.sway = Math.random() * 6;
  }
  const thought = new THREE.Sprite(new THREE.SpriteMaterial({ map: thoughts.food, transparent: true, depthWrite: false, depthTest: false }));
  thought.renderOrder = 6;
  scene.add(thought);

  function start(e) {
    const { x, y, z } = e;
    if (e.type === 'splash') for (let i = 0; i < 18; i++) bit({ x, y: y + 0.05, z, vx: spread(3), vy: 1.5 + Math.random() * 2.2, vz: spread(3), color: i % 3 ? '#8fd0ec' : '#e8f8ff', size: 0.025 + Math.random() * 0.025 });
    if (e.type === 'crash') for (let i = 0; i < 16; i++) bit({ x, y, z, vx: spread(4), vy: 1 + Math.random() * 3, vz: spread(4), color: ['#e4432f', '#ffb81f', '#2f7fd6', '#3c9d4e'][i % 4], size: 0.06 });
    if (e.type === 'spark') for (let i = 0; i < 14; i++) bit({ x, y, z, vx: spread(3), vy: Math.random() * 3, vz: spread(3), color: '#ffe25a', size: 0.03 });
    if (e.type === 'firework') {
      const color = ['#ff6a5a', '#ffd24a', '#6ab8ff', '#7be08a', '#ff9ad0'][Math.floor(Math.random() * 5)];
      for (let i = 0; i < 46; i++) {
        const up = 1 - (2 * (i + 0.5)) / 46;
        const r = Math.sqrt(1 - up * up) * 4.4;
        sparks.add({ x, y, z, vx: Math.cos(i * 2.4) * r, vy: up * 4.4 + 0.8, vz: Math.sin(i * 2.4) * r, color: i % 6 ? color : '#ffffff', size: 0.075, g: 2.2, life: 1.3 + Math.random() * 0.4 });
      }
    }
    if (e.type === 'bubble') for (let i = 0; i < 4; i++) bubble(x + spread(0.4), y, z + spread(0.8));
    if (e.type === 'heart') for (let i = 0; i < 3; i++) float('heart', x + spread(0.7), y + i * 0.15, z);
    if (e.type === 'star') float('star', x, y + 0.15, z, 0.62);
    if (e.type === 'note') float('note', x, y, z, 0.3);
    if (e.type === 'zzz') float('zzz', x, y, z, 0.28);
  }
  const bubble = (x, y, z) => bit({ x, y, z, vx: spread(0.7), vy: 0.6 + Math.random() * 0.4, vz: spread(0.7), color: '#e6f6ff', size: 0.04 + Math.random() * 0.05, g: -0.12, life: 2.6 });

  let puff = 0;
  function update(g, dt, t, { cam, focus, sun, high, low, night, grey, bubbles }) {
    const u = sky.material.uniforms;
    sky.position.copy(cam);
    u.high.value.copy(high);
    u.low.value.copy(low);
    u.sun.value.copy(sun);
    u.night.value = night;
    u.grey.value = grey;
    u.t.value = t;
    rain.visible = g.rain > 0.02 && g.screen !== 'title' && g.screen !== 'create';
    rain.material.uniforms.t.value = t % 1000;
    rain.material.uniforms.a.value = g.rain;
    rain.material.uniforms.at.value.set(focus.x, focus.z);

    for (const e of g.events) start(e);
    g.events.length = 0;
    puff -= dt;
    if (bubbles && puff < 0) {
      puff = 0.16;
      bubble(BUBBLER[0], 0.55, BUBBLER[1]);
    }
    bits.update(dt);
    sparks.update(dt);
    for (const s of floats) {
      s.life -= dt;
      s.visible = s.life > 0;
      if (!s.visible) continue;
      s.position.y += dt * 0.55;
      s.position.x += Math.sin(t * 3 + s.sway) * dt * 0.2;
      s.material.opacity = Math.min(1, s.life * 2);
      s.scale.setScalar(s.size * Math.min(1, (1.6 - s.life) * 6 + 0.2));
    }
    const [id, v] = Object.entries(g.needs).reduce((a, b) => (b[1] < a[1] ? b : a));
    thought.visible = g.screen === 'play' && v < 25 && !g.kid.act && !g.ending;
    if (thought.visible) {
      thought.material.map = thoughts[id];
      thought.position.set(g.kid.x + 0.38, g.kid.y + 1.62 + Math.sin(t * 2.2) * 0.03, g.kid.z);
      thought.scale.setScalar(0.62);
    }
  }
  const dispose = () => [...Object.values(icons), ...Object.values(thoughts)].forEach((m) => m.dispose());
  return { update, dispose };
}
