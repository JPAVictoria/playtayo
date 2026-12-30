import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { H, W } from '../constants.js';
import { aimOf, eyeOf, gunOf } from '../player.js';
import { LAMPS, TOWERS, cast, clear, indoors } from '../level.js';
import { makeBot } from '../bots.js';
import { MOON, makeWorld } from './world.js';
import { makeWater } from './water.js';
import { makeVolume } from './volume.js';
import { makeEffects } from './effects.js';
import { makeHands } from './hands.js';
import { Drone, Soldier, disposeWardrobe } from './soldier.js';
import { disposeGuns, forgetGuns } from './gun.js';
import { disposeSkins } from './skins.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// How much picture each setting buys.
const QUALITY = {
  low: { scale: 0.75, mirror: 0.3, steps: 12, fire: 12, shadow: 1024, samples: 0 },
  medium: { scale: 0.92, mirror: 0.45, steps: 18, fire: 18, shadow: 2048, samples: 2 },
  high: { scale: 1.25, mirror: 0.5, steps: 26, fire: 24, shadow: 3072, samples: 4 },
};

// Shadows with a wide, soft edge: more samples than Three's own five.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/, `shadow = 0.0;
  for (int i = 0; i < 11; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 11, phi) * radius, shadowCoord.z));
  shadow /= 11.0;`);

// Skip the costly part of the lighting for lamps whose light doesn't reach this spot.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight,/g, 'if ( directLight.visible ) RE_Direct( directLight,');

/** The 3D picture of a game. Throws if the browser has no WebGL. */
export async function createView(canvas, assets, screen, calm) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(74, W / H, 0.05, 400);
  camera.rotation.order = 'YXZ';
  const world = makeWorld(scene, assets, renderer);
  const water = makeWater(scene, assets);
  const volume = makeVolume(world);

  // The gun's own scene, with lights that copy whatever is falling on the player.
  const near = new THREE.Scene();
  near.environment = world.env;
  near.environmentRotation.copy(scene.environmentRotation);
  const nearCam = new THREE.PerspectiveCamera(52, W / H, 0.01, 12);
  const key = new THREE.DirectionalLight('#a9c4ff', 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.75, right: 0.75, top: 0.75, bottom: -0.75, near: 0.1, far: 6 });
  key.shadow.radius = 3;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.002;
  const warm = new THREE.DirectionalLight('#ffb066', 0);
  const rim = new THREE.DirectionalLight('#cfe0ff', 0);
  const pop = new THREE.PointLight('#ffb870', 0, 4, 1.6);
  near.add(key, key.target, warm, warm.target, rim, rim.target, pop);
  const effects = makeEffects(scene, near, assets, volume, water);
  const hands = makeHands(near, assets);

  const torch = new THREE.SpotLight('#fff1d8', 0, 34, 0.4, 1, 1.3);
  scene.add(torch, torch.target);

  let q = null;
  let main = null;
  let ease = 1; // drops by itself if this computer can't keep up
  let slow = 0;
  let odd = 0;
  let lit = null;
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.42, 0.62, 1.15);
  const output = new OutputPass();

  function setQuality(name, again = false) {
    if (q === name && !again) return;
    if (q !== name) ease = 1;
    q = name;
    const s = QUALITY[name];
    const k = Math.min(s.scale, name === 'low' ? 0.75 : screen * (name === 'high' ? 1 : 0.8)) * ease;
    const [w, h] = [Math.round(W * k), Math.round(H * k)];
    renderer.setSize(w, h, false);
    main?.dispose();
    main?.depthTexture.dispose();
    lit?.dispose();
    main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: s.samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    lit = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: s.samples });
    bloom.setSize(w / 2, h / 2);
    output.setSize(w, h);
    water.resize(w * s.mirror, h * s.mirror);
    volume.resize(w, h, s.steps, s.fire);
    for (const [l, size] of [[world.moon, s.shadow], [world.spots[0], s.shadow / 2], [world.spots[1], s.shadow / 2]]) {
      l.shadow.mapSize.set(size, size);
      l.shadow.map?.depthTexture?.dispose();
      l.shadow.map?.dispose();
      l.shadow.map = null;
    }
  }

  const actors = new Map();
  // A squad to look at behind the title.
  const cast0 = [['rifle', 2.1, 3.9, 0.25], ['breach', 3.35, 4.7, 0], ['sniper', 4.5, 3.7, -0.3]].map(([type, x, z, yaw]) => Object.assign(makeBot(type, x, z, 1), { yaw, want: yaw }));

  function follow(bots, dt) {
    const seen = new Set();
    for (const b of bots) {
      seen.add(b.id);
      let a = actors.get(b.id);
      if (!a) {
        a = new (b.type === 'drone' ? Drone : Soldier)(scene, assets, b);
        actors.set(b.id, a);
      }
      if (b.kicked) {
        a.kick = 1;
        b.kicked = false;
      }
      a.update(b, dt);
    }
    for (const [id, a] of actors) if (!seen.has(id)) {
      a.dispose();
      actors.delete(id);
    }
  }

  let fov = 74;
  let bright = { moon: 1, tower: [0, 0], look: 0 };
  let muzzle = v();
  let time = 0;
  const shade = { moon: 0, a: 0, b: 0, lamp: 0 };

  function lightHands(game, dt) {
    const p = camera.position;
    bright.look -= dt;
    if (bright.look <= 0) {
      bright.look = 0.08;
      const inside = indoors(p.x, p.z);
      const m = cast(p.x, p.y, p.z, MOON.x, MOON.y, MOON.z, 60);
      bright.moon = m ? 0.05 : inside ? 0.3 : 1;
      bright.tower = TOWERS.map((t) => (clear(p.x, p.y, p.z, t.x * 0.96, 8.4, t.z * 0.96) ? 1 : 0));
    }
    const go = (k, to) => (shade[k] += (to - shade[k]) * Math.min(1, dt * 7));
    go('moon', bright.moon);
    go('a', bright.tower[0]);
    go('b', bright.tower[1]);
    key.color.set('#b4caff');
    key.intensity = 0.16 + shade.moon * 0.75 + shade.a * 0.3;
    key.position.copy(p).addScaledVector(shade.a > shade.moon ? v(TOWERS[0].x - p.x, 7, TOWERS[0].z - p.z).normalize() : MOON, 3);
    key.target.position.copy(p).add(v(0, -0.15, -0.35).applyQuaternion(camera.quaternion));
    let lamp = 0;
    const d = v();
    for (const [x, z] of LAMPS) {
      const l = v(x - p.x, 4.6 - p.y, z - p.z);
      const k = 1 / (1 + l.lengthSq() * 0.09);
      lamp += k * (indoors(p.x, p.z) ? 1 : 0.35);
      d.addScaledVector(l.normalize(), k);
    }
    d.addScaledVector(v(TOWERS[1].x - p.x, 7, TOWERS[1].z - p.z).normalize(), shade.b * 1.2);
    warm.intensity = lamp * 1.1 + shade.b * 0.7;
    warm.position.copy(p).add(d.normalize().multiplyScalar(3));
    warm.target.position.copy(key.target.position);
    rim.intensity = 0;
    near.environmentIntensity = 0.16 + lamp * 0.08;
    pop.intensity = effects.flash() ? 1.1 : 0;
    pop.position.copy(hands.gun ? hands.gun.group.localToWorld(hands.gun.mounts.muzzle.clone().add(v(0.03, 0.06, -0.05))) : p);
  }

  /** Where the camera goes when nobody is playing. */
  function film(game, t) {
    if (game.screen === 'title') {
      camera.position.set(2.1 + Math.sin(t * 0.11) * 0.45, 1.2 + Math.sin(t * 0.17) * 0.1, 8.4);
      camera.lookAt(2.0, 1.72, 0);
      return 50;
    }
    if (game.screen === 'armory') {
      camera.position.set(-7.4 + Math.sin(t * 0.08) * 0.5, 1.8, 6.6);
      camera.lookAt(3, 2.1, -3);
      return 46;
    }
    // After the fight: rise slowly over the yard.
    const pl = game.player;
    const k = Math.min(1, t / 9);
    const a = pl.yaw + t * 0.05;
    const up = 1.4 + k * (indoors(pl.x, pl.z) ? 2.4 : 4.5);
    const d = v(Math.sin(a) * (1.5 + k * 3.6), up - 0.8, Math.cos(a) * (1.5 + k * 3.6));
    const far = d.length();
    d.divideScalar(far);
    // Stop short of whatever is in the way.
    const hit = cast(pl.x, pl.y + 0.8, pl.z, d.x, d.y, d.z, far + 0.4);
    const r = hit ? Math.max(0.5, hit.t - 0.4) : far;
    camera.position.set(pl.x, pl.y + 0.8, pl.z).addScaledVector(d, r);
    camera.lookAt(pl.x, pl.y + 0.8, pl.z);
    return 60;
  }

  setQuality('low');
  camera.position.set(2, 1.6, 6.7);
  camera.lookAt(0, 1.6, 0);
  // Meet every kind of enemy once behind the loading screen, and keep that one hidden for good:
  // a shader is thrown away with its last user, and building it again mid-fight causes a hitch.
  const parade = ['rifle', 'breach', 'sniper', 'jugg', 'drone'].map((k, i) => makeBot(k, i - 2, 0, 1));
  follow(parade, 0.016);
  await renderer.compileAsync(scene, camera);
  await renderer.compileAsync(near, nearCam);
  renderer.setRenderTarget(main);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
  const spare = [...actors.values()];
  actors.clear();
  for (const a of spare) {
    (a.rig?.root ?? a.root).visible = false;
    if (a.gun) a.gun.group.visible = false;
  }

  return {
    renderer, scene, camera, nearCam, hands, effects, volume, water, world, actors,
    get quality() {
      return q;
    },
    /** real: seconds since the last frame. sim: how much of that the fight moved on. */
    render(game, real, sim) {
      setQuality(game.save.quality);
      // Too slow for two seconds together? Draw fewer pixels.
      slow = real > 0.0195 && real < 0.09 ? slow + real : Math.max(0, slow - real * 2);
      if (slow > 2 && ease > 0.68) {
        slow = 0;
        ease *= 0.86;
        setQuality(q, true);
      }
      const dt = game.paused ? 0 : real;
      time += dt;
      const pl = game.player;
      const playing = game.screen === 'play';
      const still = game.screen === 'dead' || game.screen === 'won';
      for (const e of game.events) if (e.type === 'reset') effects.clear();

      const onFoot = playing && !pl.dead;
      let want = 74;
      if (onFoot) {
        const { zoom } = gunOf(pl).stats;
        want = (74 + pl.sprint * 6) / (1 + (zoom - 1) * pl.ads);
        const shake = calm ? 0 : pl.shake * pl.shake;
        const c = performance.now() / 1000;
        const roll = pl.bob * Math.PI;
        const speed = Math.min(1, Math.hypot(pl.vx, pl.vz) / 6) * (1 - pl.ads * 0.8);
        camera.position.set(pl.x, eyeOf(pl) - Math.abs(Math.cos(roll)) * 0.028 * speed - pl.land * 0.07, pl.z);
        camera.rotation.set(Math.min(1.5, pl.pitch + pl.recoil) + Math.sin(c * 73) * 0.012 * shake, pl.yaw + pl.sway + Math.sin(c * 61) * 0.01 * shake, Math.sin(roll) * 0.004 * speed + Math.sin(c * 47) * 0.012 * shake);
      } else if (playing) {
        // Falling.
        const k = Math.min(1, game.ending / 0.8);
        camera.position.y = pl.y + 1.66 - 1.35 * k * k;
        camera.rotation.z = -0.9 * k * k;
      } else want = film(game, game.screenTime);
      fov += (want - fov) * (onFoot ? Math.min(1, real * 16) : 1);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);

      follow(game.screen === 'title' ? cast0.map((b) => Object.assign(b, { t: b.t + dt })) : game.screen === 'armory' ? [] : game.bots, still ? real : sim);

      // Hands and gun.
      let laser = null;
      let tip = null;
      const torchOn = onFoot && pl.gadget && gunOf(pl).kit.side === 'torch';
      if (onFoot) {
        const fired = hands.update(game, camera, sim || 1e-5);
        nearCam.position.copy(camera.position);
        nearCam.quaternion.copy(camera.quaternion);
        nearCam.fov = 52 - pl.ads * (hands.gun.mounts.sight.eye < 0.1 ? 17 : 9);
        nearCam.updateProjectionMatrix();
        nearCam.updateMatrixWorld(true);
        const g = hands.gun;
        // The gun is drawn through a narrower lens, so find where its muzzle seems to be.
        const seem = (p, depth) => {
          const s = g.group.localToWorld(p.clone()).project(nearCam);
          return v(s.x, s.y, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(depth).add(camera.position);
        };
        muzzle = seem(g.mounts.muzzle, 0.9);
        tip = { at: g.group.localToWorld(g.mounts.muzzle.clone().add(v(0, 0, -0.03))), q: g.group.quaternion };
        if (fired) {
          const right = v(1, 0, 0).applyQuaternion(camera.quaternion);
          effects.eject(seem(v(...g.mounts.eject), 0.45), right, v(0, 1, 0));
        }
        const side = g.mounts.side;
        const [dx, dy, dz] = aimOf(pl);
        if (side && pl.gadget && side.kind === 'laser' && pl.reload <= 0 && pl.swap <= 0 && pl.sprint < 0.3) {
          const h = cast(pl.x, eyeOf(pl), pl.z, dx, dy, dz, 60);
          laser = { from: seem(v(...side.at), 0.7), to: v(pl.x, eyeOf(pl), pl.z).addScaledVector(v(dx, dy, dz), (h?.t ?? 60) - 0.01) };
        }
        torch.position.copy(camera.position).add(v(0.12, -0.12, -0.2).applyQuaternion(camera.quaternion));
        torch.target.position.copy(camera.position).addScaledVector(v(dx, dy, dz), 10);
        torch.target.updateMatrixWorld();
        volume.march.uniforms.uTorchPos.value.copy(torch.position);
        volume.march.uniforms.uTorchDir.value.set(dx, dy, dz);
      }
      torch.intensity = torchOn ? 15 : 0;
      volume.march.uniforms.uTorchCol.value.setRGB(...(torchOn ? [0.24, 0.22, 0.18] : [0, 0, 0]));
      for (const e of game.events) if (e.type !== 'reset') effects.hear(e, muzzle, hands.gun, e.quiet);
      game.events.length = 0;
      effects.update(game, camera, tip, laser, still ? real : sim);
      world.update(game, camera, dt, time);

      // 1. The world upside down, for the water. Below High, the mirror and the shadows take turns:
      // the mirror remembers the view it was drawn from, so a frame-old one still lines up.
      odd = 1 - odd;
      const both = q === 'high';
      renderer.shadowMap.needsUpdate = both || odd === 1 || !world.moon.shadow.map;
      for (const [i, s] of world.spots.entries()) s.shadow.needsUpdate = !s.shadow.map || (time * 30 | 0) % 2 === i;
      if (both || odd === 0) water.render(renderer, camera, both ? dt : dt * 2, time);
      // 2. The world.
      renderer.setRenderTarget(main);
      renderer.clear();
      renderer.render(scene, camera);
      // 3. The air in front of it.
      const u = volume.blend.uniforms;
      u.uDim.value = game.screen === 'armory' ? 0.3 : game.paused ? 0.5 : 1;
      u.uHurt.value = playing ? Math.max(0, 1 - pl.hp / 55) * (pl.dead ? 1 : 0.85) : game.screen === 'dead' ? 0.8 : 0;
      volume.render(renderer, camera, main, lit, time);
      // 4. The gun.
      if (onFoot || game.screen === 'armory') {
        if (onFoot) lightHands(game, real);
        else {
          const { bench, save } = game;
          hands.show(bench.gun, save.kits[bench.gun], bench.turn, bench.fitted);
          nearCam.position.set(0, 0.03, bench.gun === 'tala' ? 0.62 : (bench.gun === 'lawin' ? 1.6 : 1.36) + (['silencer', 'long'].includes(save.kits[bench.gun].muzzle) ? 0.12 : 0));
          nearCam.quaternion.identity();
          nearCam.fov = 34;
          nearCam.setViewOffset(W, H, -84, 24, W, H);
          nearCam.updateProjectionMatrix();
          nearCam.updateMatrixWorld(true);
          key.color.set('#dfe9ff');
          key.intensity = 0.75;
          key.position.set(-1, 1.8, 1.6);
          key.target.position.set(0, 0, 0);
          warm.intensity = 0.4;
          warm.position.set(2, 0.2, 0.4);
          warm.target.position.set(0, 0, 0);
          rim.intensity = 1.6;
          rim.position.set(-0.6, 0.9, -2);
          near.environmentIntensity = 0.3;
          pop.intensity = 0;
        }
        if (onFoot) nearCam.clearViewOffset();
        renderer.shadowMap.needsUpdate = true;
        renderer.setRenderTarget(lit);
        renderer.clearDepth();
        renderer.render(near, nearCam);
      }
      // 5. Glow, then the screen.
      bloom.render(renderer, null, lit, 0, false);
      output.renderToScreen = true;
      output.render(renderer, null, lit);
    },
    /** Where a point on the gun or in the world lands on the HUD canvas, or null if behind us. */
    project([x, y, z]) {
      const p = v(x, y, z).project(camera);
      return p.z < 1 ? [(p.x + 1) * W * 0.5, (1 - p.y) * H * 0.5] : null;
    },
    mount(name) {
      const g = hands.gun;
      if (!g) return null;
      const m = g.mounts;
      const p = { optic: m.optic, muzzle: m.muzzle.toArray(), under: m.under?.at ?? m.low, mag: m.mag, side: m.side?.at ?? m.rail, finish: [0, 0, -0.03] }[name];
      const s = g.group.localToWorld(v(...p)).project(nearCam);
      return [(s.x + 1) * W * 0.5, (1 - s.y) * H * 0.5];
    },
    dispose() {
      follow([], 0);
      for (const a of spare) a.dispose();
      hands.clear();
      forgetGuns();
      disposeGuns();
      disposeWardrobe();
      disposeSkins();
      effects.dispose();
      world.dispose();
      volume.dispose();
      water.dispose();
      for (const s of [scene, near]) s.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat()) m?.dispose?.();
        o.skeleton?.dispose();
        o.shadow?.dispose?.();
      });
      for (const a of Object.values(assets)) for (const t of a.isTexture ? [a] : a.scene ? [] : Object.values(a)) t.dispose?.();
      bloom.dispose();
      output.dispose();
      main.depthTexture.dispose();
      main.dispose();
      lit.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
