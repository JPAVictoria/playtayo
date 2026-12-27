import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { H, W } from '../constants.js';
import { BossView, PlayerView } from './fighters.js';
import { makeEffects } from './effects.js';
import { ground } from './ground.js';
import { makeWorld } from './world.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (x) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

// Where the camera stands and looks. During play: over the shoulder. In between: film shots.
function follow(game) {
  const { player: p, boss: b, cam } = game;
  const f = vec(Math.sin(cam.yaw), 0, Math.cos(cam.yaw));
  const side = vec(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw));
  const d = Math.hypot(p.x - b.x, p.z - b.z);
  const near = b.fade > 0.5 && game.lock ? Math.max(0, 1 - d / 5) : 0;
  const lift = b.move?.leap && b.state === 'act' ? Math.min(1, b.y / 3) : 0;
  const back = 4.7 + near * 0.9 + lift * 1.6;
  const pos = vec(p.x, 1.45 + p.y * 0.5 + Math.sin(cam.pitch) * back + near * 0.15, p.z).addScaledVector(f, -Math.cos(cam.pitch) * back).addScaledVector(side, 0.95 + near * 0.35);
  const look = vec(p.x, 1.0 + lift * 1.3, p.z).addScaledVector(f, 3).addScaledVector(side, 0.5);
  if (game.lock && b.fade > 0.5) look.lerp(vec(b.x, 1.35 + b.y * 0.6, b.z), 0.5);
  pos.y = Math.max(pos.y, ground(pos.x, pos.z) + 0.45);
  return { pos, look, fov: 52 + lift * 6 };
}

function orbit(at, a, r, y, lookY, fov) {
  return { pos: vec(at.x + Math.sin(a) * r, y, at.z + Math.cos(a) * r), look: vec(at.x, lookY, at.z), fov };
}

function shot(game) {
  const { screen, player: p, boss: b, screenTime: t } = game;
  if (screen === 'title') {
    // Low behind the ranger, Aldric waiting before the ruined gate.
    return { pos: vec(1.7 + Math.sin(t * 0.13) * 0.6, 1.05, 8.1), look: vec(0.1, 2.0, -3.5), fov: 46 };
  }
  if (game.intro > 0) {
    const k = 1 - game.intro / game.introTime;
    const s = orbit(b, 0.95 - k * 0.75, 3.7 - k * 0.9, 0.7 + k * 0.9, 1.45 + k * 0.45, 46);
    return { ...s, blend: 1 - ease((k - 0.68) / 0.32), cut: true };
  }
  if (b.state === 'transform') {
    const k = b.st / 4.1;
    const s = orbit({ x: b.x, z: b.z }, Math.atan2(p.x - b.x, p.z - b.z) + 0.7 - k * 0.9, 5.2, 0.7 + k * 0.7, 1.7 + b.y * 0.7, 48);
    return { ...s, blend: ease(b.st / 0.7) * (1 - ease((b.st - 3.4) / 0.7)) };
  }
  if (screen === 'won') return { ...orbit(b, t * 0.16 + 0.6, 5.4, 1.7, 1.75, 45), blend: ease(t / 1.4) };
  if (screen === 'dead') return { ...orbit(p, game.cam.yaw + Math.PI + t * 0.1, 4 + Math.min(3, t * 0.6), 1.8 + Math.min(3.2, t * 0.8), 1.7, 48), blend: ease(t / 1.6) };
  return null;
}

/** The 3D picture of a game. Throws if the browser has no WebGL. */
export async function createView(canvas, assets, dpr, calm) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
  const world = makeWorld(scene, assets, renderer);
  const effects = makeEffects(scene, assets, world.flames);
  const player = new PlayerView(scene, assets);
  const boss = new BossView(scene, assets);

  const target = new THREE.WebGLRenderTarget(W * dpr, H * dpr, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.28, 0.5, 0.95));
  composer.addPass(new OutputPass());

  const pos = vec(0, 2, 8);
  const look = vec(0, 1, 0);
  let fov = 50;
  let last = '';

  await renderer.compileAsync(scene, camera); // so nothing stutters on first sight

  return {
    camera,
    renderer,
    scene,
    player,
    boss,
    /** real: seconds since the last frame. sim: how much of that the fight moved on. */
    render(game, real, sim) {
      const want = follow(game);
      const film = shot(game);
      const scenario = `${game.screen}${game.intro > 0}`;
      const cut = scenario !== last && (game.screen === 'title' || film?.cut);
      last = scenario;
      const k = cut ? 1 : 1 - Math.exp(-real * (film ? 30 : 13));
      if (film) {
        const b = film.blend ?? 1;
        want.pos.lerp(film.pos, b);
        want.look.lerp(film.look, b);
        want.fov += (film.fov - want.fov) * b;
      }
      pos.lerp(want.pos, k);
      look.lerp(want.look, k);
      fov += (want.fov - fov) * k;
      camera.position.copy(pos);
      const s = calm || game.paused ? 0 : game.shake * game.shake * 0.22;
      const c = performance.now() / 1000;
      camera.position.x += Math.sin(c * 71) * s;
      camera.position.y += Math.sin(c * 83 + 1) * s;
      camera.lookAt(look);
      camera.fov = fov;
      camera.updateProjectionMatrix();

      player.update(game.player, game, sim);
      boss.update(game.boss, game, sim);
      effects.update(game, sim);
      world.update(game, camera, game.paused ? 0 : real);
      composer.render();
    },
    /** Where a point in the world lands on the HUD canvas, or null if behind us. */
    project([x, y, z]) {
      const v = vec(x, y, z).project(camera);
      return v.z < 1 ? [(v.x + 1) * W * 0.5, (1 - v.y) * H * 0.5] : null;
    },
    dispose() {
      world.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
        o.skeleton?.dispose();
      });
      for (const a of Object.values(assets)) for (const t of a.isTexture ? [a] : a.scene ? [] : Object.values(a)) t.dispose?.();
      composer.dispose();
      target.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
