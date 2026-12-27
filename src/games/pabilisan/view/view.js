import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CARS, H, W } from '../constants.js';
import { gearOf } from '../car.js';
import { TRACK, inTunnel, sample, wrapAngle } from '../track.js';
import { makeCarModel } from './carmodel.js';
import { makeEffects } from './effects.js';
import { SUN, makeWorld } from './world.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);

// Draws the scene once for each player, side by side, into the picture that then gets its glow.
class ViewsPass extends Pass {
  constructor(draw) {
    super();
    this.needsSwap = false;
    this.draw = draw;
  }

  render(renderer, writeBuffer, readBuffer) {
    this.draw(readBuffer);
  }
}

/** The 3D picture of a game. Throws if the browser has no WebGL. */
export async function createView(canvas, assets, sharp, calm) {
  let dpr = sharp;
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const scene = new THREE.Scene();
  const world = makeWorld(scene, assets, renderer);
  const effects = makeEffects(scene);
  const sun = new THREE.DirectionalLight('#ffbd7d', 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 420 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  scene.add(sun, sun.target);

  const target = new THREE.WebGLRenderTarget(W * dpr, H * dpr, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  let shots = []; // this frame: [{ camera, slot, rect }]
  const slots = [0, 1].map(() => ({ camera: new THREE.PerspectiveCamera(60, W / H, 0.08, 2400), pos: vec(0, 0, 0), look: vec(0, 0, 0), yaw: 0, fov: 60, fresh: true, dim: 0 }));

  // The sun's shadow follows whoever is looking, in whole texels so edges don't crawl.
  const right = vec(0, 1, 0).cross(SUN).normalize();
  const up = SUN.clone().cross(right);
  function aimSun(at) {
    const step = 150 / 2048;
    const [a, b] = [right, up].map((v) => Math.round(at.dot(v) / step) * step);
    sun.target.position.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(SUN, at.dot(SUN));
    sun.position.copy(sun.target.position).addScaledVector(SUN, 200);
    sun.target.updateMatrixWorld();
  }

  composer.addPass(new ViewsPass((buffer) => {
    renderer.setRenderTarget(buffer);
    buffer.scissorTest = true;
    for (const { slot, rect, seat, near } of shots) {
      const [x, w] = [Math.round(rect[0] * dpr), Math.round(rect[1] * dpr)];
      buffer.viewport.set(x, 0, w, H * dpr);
      buffer.scissor.set(x, 0, w, H * dpr);
      renderer.setRenderTarget(buffer);
      models.forEach((m) => m.sit(m === seat));
      effects.lens(H * dpr, slot.camera.fov);
      aimSun(near);
      // Eyes adjust in the tunnel, where the sky doesn't reach.
      scene.environmentIntensity = 1.25 - slot.dim * 0.75;
      sun.intensity = 4.2 * (1 - slot.dim * 0.85);
      renderer.render(scene, slot.camera);
    }
    buffer.scissorTest = false;
    buffer.viewport.set(0, 0, W * dpr, H * dpr);
    buffer.scissor.set(0, 0, W * dpr, H * dpr);
  }));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.22, 0.6, 1));
  composer.addPass(new OutputPass());

  // Models are rebuilt only when someone picks a different car or paint.
  let models = [];
  let keys = [];
  let ghost = null;
  let ghostKey = '';
  function fit(game) {
    game.cars.forEach((c, i) => {
      const key = `${c.kind}/${c.paint}/${game.cars.length}`;
      if (keys[i] === key) return;
      models[i]?.dispose();
      models[i] = makeCarModel(CARS[c.kind].id, c.paint, game.cars.length > 1 ? String(i + 1) : '7');
      scene.add(models[i].root);
      keys[i] = key;
    });
    models.slice(game.cars.length).forEach((m) => m.dispose());
    models.length = keys.length = game.cars.length;
    const gk = game.ghost ? `${game.ghost.kind}/${game.ghost.paint}` : '';
    if (gk !== ghostKey) {
      ghost?.dispose();
      ghost = game.ghost ? makeCarModel(CARS[game.ghost.kind].id, game.ghost.paint, '7', true) : null;
      if (ghost) scene.add(ghost.root);
      ghostKey = gk;
    }
  }

  const wide = (deg, aspect) => (aspect > 1.2 ? deg : deg * 1.16); // half-width views need more height

  // Behind the car, looking where it is going rather than where it points.
  function chase(slot, car, aspect, dt, cut) {
    const going = car.speed > 6 ? car.yaw + wrapAngle(Math.atan2(car.vx, car.vz) - car.yaw) * 0.6 : car.yaw;
    slot.yaw = cut ? going : slot.yaw + wrapAngle(going - slot.yaw) * (1 - Math.exp(-dt * 7.5));
    const k = Math.min(1, Math.max(0, car.speed) / 62);
    const back = 5.3 + k * 0.9 + (car.boost > 0 ? 0.7 : 0);
    const f = vec(Math.sin(slot.yaw), 0, Math.cos(slot.yaw));
    const rise = Math.sin(car.pitch || 0);
    const pos = vec(car.x, car.y + 2.15 - rise * back * 0.8, car.z).addScaledVector(f, -back);
    const look = vec(car.x, car.y + 1.05 + rise * 5, car.z).addScaledVector(f, 5);
    const fov = wide(56 + k * k * 15 + (car.boost > 0 ? 9 : 0), aspect);
    const s = cut ? 1 : 1 - Math.exp(-dt * 5);
    slot.back = cut ? back : slot.back + (back - slot.back) * s;
    slot.high = cut ? pos.y : slot.high + (pos.y - slot.high) * (1 - Math.exp(-dt * 14));
    slot.pos.set(car.x - f.x * slot.back, slot.high, car.z - f.z * slot.back);
    slot.look.copy(look);
    slot.fov = cut ? fov : slot.fov + (fov - slot.fov) * s;
    slot.camera.position.copy(slot.pos);
    slot.camera.up.set(0, 1, 0);
    slot.camera.lookAt(slot.look);
  }

  // In the driver's seat: the head leans into bends and glances towards the slide.
  function cockpit(slot, car, model, aspect, dt, cut) {
    model.root.updateMatrixWorld(true);
    const glance = Math.max(-0.42, Math.min(0.42, car.slip * 0.75 - car.steer * 0.07));
    slot.glance = cut ? glance : slot.glance + (glance - slot.glance) * (1 - Math.exp(-dt * 6));
    const eye = model.eye.clone().add(vec(car.lean * 0.5, -0.02, aspect > 1.2 ? 0.1 : 0.25));
    const at = eye.clone().add(vec(Math.sin(slot.glance) * 10, aspect > 1.2 ? -0.9 : -0.75, Math.cos(slot.glance) * 10));
    slot.camera.position.copy(model.body.localToWorld(eye));
    slot.camera.up.copy(vec(0, 1, 0).transformDirection(model.body.matrixWorld)).lerp(vec(0, 1, 0), 0.4);
    slot.camera.lookAt(model.body.localToWorld(at));
    const k = Math.min(1, Math.max(0, car.speed) / 62);
    slot.fov = wide(62 + k * k * 9 + (car.boost > 0 ? 7 : 0), aspect);
  }

  // Roadside cameras behind the title.
  function roadside(slot, car, t) {
    const n = Math.floor(t / 6) + 2;
    if (slot.n !== n) {
      slot.n = n;
      const s = car.at.s + 85;
      const p = sample(TRACK.main, s % TRACK.len);
      const side = n % 2 ? 1 : -1;
      slot.pos.set(p.x - Math.cos(p.yaw) * side * 8.2, p.y + (n % 3 === 1 ? 5 : 1.1), p.z + Math.sin(p.yaw) * side * 8.2);
    }
    const d = Math.hypot(car.x - slot.pos.x, car.z - slot.pos.z);
    if (n % 3 === 2) { // riding along, low at the side
      const [s, c] = [Math.sin(car.yaw), Math.cos(car.yaw)];
      slot.camera.position.set(car.x + s * 5.2 - c * 2.6, car.y + 0.9, car.z + c * 5.2 + s * 2.6);
      slot.fov = 50;
    } else {
      slot.camera.position.copy(slot.pos);
      slot.fov = Math.max(16, Math.min(50, 900 / Math.max(12, d)));
    }
    slot.camera.up.set(0, 1, 0);
    slot.camera.lookAt(car.x, car.y + 0.8, car.z);
    slot.camera.rotateY(Math.atan(Math.tan((slot.fov * Math.PI) / 360) * (W / H)) * 0.42); // keep the car clear of the menu
  }

  function garage(slot, car, t, i, aspect) {
    const a = car.yaw + 0.62 + Math.sin(t * 0.25 + i) * 0.38;
    const r = aspect > 1.2 ? 6 : 7.4;
    slot.camera.position.set(car.x + Math.sin(a) * r, car.y + 1.35, car.z + Math.cos(a) * r);
    slot.fov = 42;
    slot.camera.up.set(0, 1, 0);
    slot.camera.lookAt(car.x, car.y + (aspect > 1.2 ? 0.25 : 0.4), car.z);
  }

  // Prepare every material now, cars included, so nothing stutters on first sight. The spare
  // cars stay hidden in the scene to keep their shaders alive.
  const spares = [makeCarModel('tala', 0, '7'), makeCarModel('tala', 0, '7', true)];
  for (const s of spares) scene.add(s.root);
  renderer.setRenderTarget(target);
  await renderer.compileAsync(scene, slots[0].camera);
  renderer.setRenderTarget(null);
  for (const s of spares) s.root.visible = false;

  // On a slow machine, draw fewer pixels rather than fewer frames. Some screens are capped at
  // 30 a second whatever we draw, so a step down that doesn't help is undone, for good.
  let frames = 0;
  let spent = 0;
  let before = 0; // seconds per frame ahead of the last step down
  let settled = false;
  function resize(to) {
    dpr = to;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    composer.setPixelRatio(1); // its sizes are already in real pixels
    composer.setSize(W * dpr, H * dpr);
  }
  function pace(real) {
    if (settled || real > 0.09) return; // ignore hitches and tab switches
    frames += 1;
    spent += real;
    if (frames < 90) return;
    const mean = spent / frames;
    frames = spent = 0;
    if (before && mean > before * 0.92) {
      resize(Math.min(sharp, dpr / 0.8));
      settled = true;
    } else if (mean > 0.021 && dpr > 0.8) {
      before = mean;
      resize(dpr * 0.8);
    } else before = 0;
  }

  let last = '';
  return {
    renderer,
    scene,
    slots,
    world,
    /** real: seconds since the last frame. sim: how much of that the race moved on. */
    render(game, real, sim) {
      fit(game);
      if (!game.paused) pace(real);
      const scenario = `${game.screen}/${game.run}`;
      if (scenario !== last) {
        slots.forEach((s) => (s.fresh = true));
        if (game.run !== last.split('/')[1]) effects.clear();
      }
      last = scenario;
      game.cars.forEach((c, i) => {
        models[i].pose(c, gearOf(c));
        models[i].root.visible = !(c.sunk > 0.9);
      });
      if (ghost) {
        ghost.root.visible = Boolean(game.ghost.pose) && !(game.ghost.pose.gap < 1.5);
        if (game.ghost.pose) ghost.pose(game.ghost.pose);
      }
      effects.update(game.cars, game.shown, sim);
      world.update(game.paused ? 0 : real);

      const two = game.cars.length > 1;
      shots = (two ? [0, 1] : [0]).map((i) => {
        const slot = slots[i];
        const car = game.cars[i];
        const rect = two ? [(i * W) / 2, W / 2] : [0, W];
        const aspect = rect[1] / H;
        let seat = null;
        if (game.screen === 'title') roadside(slot, car, game.screenTime);
        else if (game.screen === 'select') garage(slot, car, game.screenTime, i, aspect);
        else if (game.screen === 'result') {
          const a = slot.yaw + Math.PI * 0.8 + game.screenTime * 0.16;
          slot.camera.position.set(car.x + Math.sin(a) * 6.4, car.y + 1.7, car.z + Math.cos(a) * 6.4);
          slot.camera.up.set(0, 1, 0);
          slot.camera.lookAt(car.x, car.y + 0.7, car.z);
          slot.fov = wide(52, aspect);
        } else {
          const cut = slot.fresh || slot.mode !== car.camera || Math.hypot(car.x - slot.x, car.z - slot.z) > 12;
          slot.mode = car.camera;
          if (car.camera === 'cockpit' && !car.sunk) {
            cockpit(slot, car, models[i], aspect, real, cut);
            seat = models[i];
          } else chase(slot, car, aspect, real, cut);
          slot.fresh = false;
        }
        [slot.x, slot.z] = [car.x, car.z];
        const shake = calm || game.paused ? 0 : (car.shake || 0) ** 2 * 0.25 + (car.boost > 0 ? 0.012 : 0);
        const c = performance.now() / 1000;
        slot.camera.position.x += Math.sin(c * 71 + i) * shake;
        slot.camera.position.y += Math.sin(c * 83 + 1) * shake;
        const covered = car.at.path.id === 'main' && inTunnel(car.at.s);
        slot.dim += ((covered ? 1 : 0) - slot.dim) * Math.min(1, real * 5);
        slot.camera.aspect = aspect;
        slot.camera.fov = slot.fov;
        slot.camera.updateProjectionMatrix();
        slot.camera.updateMatrixWorld();
        const f = vec(0, 0, -1).transformDirection(slot.camera.matrixWorld);
        return { slot, rect, seat, near: slot.camera.position.clone().addScaledVector(f, 42) };
      });
      composer.render();
    },
    dispose() {
      [...models, ...spares].forEach((m) => m.dispose());
      ghost?.dispose();
      world.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
      for (const a of Object.values(assets)) a.dispose?.();
      composer.dispose();
      target.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
