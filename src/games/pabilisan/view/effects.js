import * as THREE from 'three';

// Tyre smoke, dust, spray, sparks and skid marks.
const PUFFS = 700;
const MARKS = 1400;

export function makeEffects(scene) {
  // ---- Puffs: soft round points, each with a colour, size and fade ----
  const pos = new Float32Array(PUFFS * 3);
  const col = new Float32Array(PUFFS * 4);
  const size = new Float32Array(PUFFS);
  const puffs = Array.from({ length: PUFFS }, () => ({ life: 0 }));
  let next = 0;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('tone', new THREE.BufferAttribute(col, 4));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { scale: { value: 600 } },
    vertexShader: `attribute vec4 tone; attribute float size; uniform float scale; varying vec4 c;
      void main() { c = tone; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p;
        gl_PointSize = min(400.0, size * scale / max(0.4, -p.z)); c.a *= smoothstep(0.4, 2.5, -p.z); }`,
    fragmentShader: `varying vec4 c;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = c.a * pow(max(0.0, 1.0 - d), 1.4); if (a < 0.004) discard; gl_FragColor = vec4(c.rgb, a); }`,
  });
  const cloud = new THREE.Points(g, m);
  cloud.frustumCulled = false;
  cloud.renderOrder = 5;
  scene.add(cloud);

  const puff = (o) => {
    puffs[next] = { vx: 0, vy: 0, vz: 0, fall: 0, grow: 0, size: 0.5, a: 0.4, r: 1, g: 1, b: 1, drag: 1.5, ...o, full: o.life };
    next = (next + 1) % PUFFS;
  };

  // ---- Skid marks: a ring of quads on the road ----
  const quad = new Float32Array(MARKS * 12);
  const shade = new Float32Array(MARKS * 16);
  const idx = [];
  for (let i = 0; i < MARKS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(quad, 3).setUsage(THREE.DynamicDrawUsage));
  sg.setAttribute('color', new THREE.BufferAttribute(shade, 4).setUsage(THREE.DynamicDrawUsage));
  sg.setIndex(idx);
  const skid = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  skid.frustumCulled = false;
  scene.add(skid);
  let mark = 0;
  const trails = new Map(); // car -> last position of each rear wheel

  function wheels(car) {
    const [s, c] = [Math.sin(car.yaw), Math.cos(car.yaw)];
    return [-1, 1].map((k) => [car.x - s * 1.3 - c * 0.76 * k, car.y + Math.sin(-car.pitch) * 1.3 + car.roll * 0.76 * k, car.z - c * 1.3 + s * 0.76 * k]);
  }

  const rnd = (a) => (Math.random() - 0.5) * 2 * a;
  function trail(car, dt) {
    const sliding = car.grounded && (car.drift || Math.abs(car.slip) > 0.2 || (car.controls.brake && car.speed > 18)) && car.speed > 6;
    const dirt = car.at.path.id === 'short' || Math.abs(car.at.lat) > car.at.path.half + 0.2;
    const now = wheels(car);
    if (sliding && !dirt) {
      const last = trails.get(car);
      if (last && Math.hypot(last[0][0] - now[0][0], last[0][2] - now[0][2]) > 0.45) {
        const [fx, fz] = [now[0][0] - last[0][0], now[0][2] - last[0][2]];
        const l = Math.hypot(fx, fz);
        if (l < 4) {
          const [nx, nz] = [(fz / l) * 0.11, (-fx / l) * 0.11];
          for (const w of [0, 1]) {
            const [a, b] = [last[w], now[w]];
            quad.set([a[0] - nx, a[1] + 0.025, a[2] - nz, a[0] + nx, a[1] + 0.025, a[2] + nz, b[0] - nx, b[1] + 0.025, b[2] - nz, b[0] + nx, b[1] + 0.025, b[2] + nz], mark * 12);
            for (let i = 0; i < 4; i++) shade.set([0.015, 0.014, 0.014, 0.55], mark * 16 + i * 4);
            mark = (mark + 1) % MARKS;
          }
          sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true;
        }
        trails.set(car, now);
      } else if (!last) trails.set(car, now);
    } else trails.delete(car);

    const amount = dirt && car.grounded && car.speed > 8 ? 34 : sliding ? 110 : 0;
    if (Math.random() < amount * dt) {
      for (const w of now) {
        const hot = car.level;
        const tone = dirt ? [0.62, 0.47, 0.34] : hot === 3 ? [1, 0.62, 0.72] : hot === 2 ? [1, 0.78, 0.5] : hot === 1 ? [0.72, 0.86, 1] : [0.9, 0.84, 0.8];
        puff({ x: w[0] + rnd(0.1), y: w[1] + 0.15, z: w[2] + rnd(0.1), vx: car.vx * 0.22 + rnd(0.8), vy: 0.7 + Math.random() * 0.8, vz: car.vz * 0.22 + rnd(0.8), life: 0.9 + Math.random() * 0.5, size: 0.45, grow: 2.6, a: 0.15, r: tone[0], g: tone[1], b: tone[2] });
      }
    }
    if (car.scrape > 0.3 && car.speed > 8 && Math.random() < 60 * dt) sparks(car.x - Math.cos(car.yaw) * car.scrapeSide * 0.9, car.y + 0.5, car.z + Math.sin(car.yaw) * car.scrapeSide * 0.9, 2, car);
  }

  function sparks(x, y, z, n, car) {
    for (let i = 0; i < n; i++) puff({ x, y, z, vx: car.vx * 0.6 + rnd(5), vy: 1 + Math.random() * 4, vz: car.vz * 0.6 + rnd(5), fall: 14, drag: 0.3, life: 0.35 + Math.random() * 0.3, size: 0.11, a: 1, r: 6, g: 3, b: 1 });
  }

  return {
    update(cars, events, dt) {
      for (const e of events) {
        const c = e.car;
        if (e.type === 'wall') sparks(c.x - Math.cos(c.yaw) * e.side * 0.9, c.y + 0.5, c.z + Math.sin(c.yaw) * e.side * 0.9, 14, c);
        if (e.type === 'bump') sparks(e.x, e.y, e.z, 12, c);
        if (e.type === 'splash') for (let i = 0; i < 70; i++) puff({ x: c.x + rnd(1.4), y: 0.3, z: c.z + rnd(1.4), vx: rnd(4), vy: 3 + Math.random() * 9, vz: rnd(4), fall: 12, life: 1.3, size: 0.7, grow: 1.4, a: 0.5, r: 0.9, g: 0.92, b: 0.95 });
        if (e.type === 'land') for (let i = 0; i < 22; i++) puff({ x: c.x + rnd(1.2), y: c.y + 0.1, z: c.z + rnd(1.6), vx: c.vx * 0.3 + rnd(4), vy: 0.8, vz: c.vz * 0.3 + rnd(4), life: 0.9, size: 0.6, grow: 2, a: 0.24, r: 0.85, g: 0.75, b: 0.66 });
      }
      if (dt > 0) for (const c of cars) if (!c.sunk) trail(c, dt);
      puffs.forEach((p, i) => {
        if (p.life > 0 && dt > 0) {
          p.life -= dt;
          const k = Math.exp(-p.drag * dt);
          p.vx *= k;
          p.vz *= k;
          p.vy = p.vy * k - p.fall * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.size += p.grow * dt;
        }
        const on = p.life > 0;
        pos.set(on ? [p.x, p.y, p.z] : [0, -99, 0], i * 3);
        col.set(on ? [p.r, p.g, p.b, p.a * Math.min(1, p.life / (p.full * 0.7))] : [0, 0, 0, 0], i * 4);
        size[i] = on ? p.size : 0;
      });
      for (const a of Object.values(g.attributes)) a.needsUpdate = true;
    },
    /** Point sizes depend on how tall the view is. */
    lens(height, fov) {
      m.uniforms.scale.value = height / (2 * Math.tan((fov * Math.PI) / 360));
    },
    clear() {
      puffs.forEach((p) => (p.life = 0));
      shade.fill(0);
      quad.fill(0);
      sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true;
      trails.clear();
    },
  };
}
