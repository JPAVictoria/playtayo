import * as THREE from 'three';
import { eyeOf, gunOf } from '../player.js';
import { buildGun } from './gun.js';
import { makeArms } from './soldier.js';

// What you hold, seen through your own eyes: gun, gloves and how they move. It lives in a scene of
// its own, drawn over the world, so it never pokes through walls and is lit to match.

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (k) => {
  const x = Math.max(0, Math.min(1, k));
  return x * x * (3 - 2 * x);
};
const HIP = { agila: [0.145, -0.165, -0.37], kidlat: [0.14, -0.16, -0.36], lawin: [0.15, -0.17, -0.37], barako: [0.145, -0.165, -0.37], tala: [0.1, -0.13, -0.44] };

export function makeHands(scene, assets) {
  const arms = makeArms(assets);
  scene.add(arms.root);
  const guns = new Map();
  let gun = null;
  let sway = { x: 0, y: 0 };
  let last = { yaw: 0, pitch: 0 };
  let kick = 0;
  let twistKick = 0;
  let lastMag = 0;
  let lastId = '';
  const at = v();
  const turn = new THREE.Euler(0, 0, 0, 'YXZ');

  const fetch = (id, kit) => {
    const key = id + JSON.stringify(kit);
    if (!guns.has(key)) guns.set(key, buildGun(id, kit));
    return guns.get(key);
  };
  const hold = (g) => {
    if (gun === g) return;
    if (gun) scene.remove(gun.group);
    gun = g;
    scene.add(g.group);
  };

  return {
    arms,
    get gun() {
      return gun;
    },
    /** Place everything for this frame. Returns true on the frame a shot was fired. */
    update(game, camera, dt) {
      const pl = game.player;
      const own = gunOf(pl);
      hold(fetch(own.id, own.kit));
      arms.root.visible = gun.group.visible = !pl.dead;
      const fired = lastId === own.id && own.mag === lastMag - 1;
      lastMag = own.mag;
      lastId = own.id;
      const s = own.stats;
      if (fired) {
        kick = Math.min(1.5, kick + 0.55 + s.kick * 0.22);
        twistKick = (Math.random() - 0.5) * s.kick;
      }
      kick *= Math.exp(-dt * 13);
      twistKick *= Math.exp(-dt * 9);

      const ads = ease(pl.ads);
      const free = 1 - ads;
      // The gun trails a little behind the eyes.
      const dx = Math.atan2(Math.sin(pl.yaw - last.yaw), Math.cos(pl.yaw - last.yaw));
      const dy = pl.pitch - last.pitch;
      last = { yaw: pl.yaw, pitch: pl.pitch };
      sway.x += dx * 0.9;
      sway.y += dy * 0.9;
      sway.x = Math.max(-0.12, Math.min(0.12, sway.x * Math.exp(-dt * 11)));
      sway.y = Math.max(-0.1, Math.min(0.1, sway.y * Math.exp(-dt * 11)));

      const { sight } = gun.mounts;
      const speed = Math.min(1, Math.hypot(pl.vx, pl.vz) / 5);
      const beat = pl.bob * Math.PI;
      const breathe = Math.sin(game.clock * 1.5);
      const run = ease(pl.sprint) * free;
      const hip = HIP[own.id];
      at.set(hip[0] * free, hip[1] * free - sight.h * ads, hip[2] * free + (-sight.eye - sight.z) * ads);
      const bob = speed * (0.12 + 0.88 * free) * (1 + run * 1.2);
      at.x += Math.sin(beat) * 0.0085 * bob;
      at.y += -Math.abs(Math.cos(beat)) * 0.0095 * bob + breathe * 0.0015 * free - pl.land * 0.045 * free;
      at.x += sway.x * 0.16 * free;
      at.y -= sway.y * 0.13 * free;
      at.z += kick * (0.034 - ads * 0.012);
      at.y += kick * 0.003 * free;
      turn.set(0.015 * free + kick * (0.055 - ads * 0.045) + sway.y * 0.6 * free, 0.045 * free + sway.x * 0.9 * free, sway.x * 0.9 * free - 0.03 * free + twistKick * 0.03 + Math.sin(beat) * 0.012 * bob);
      // Running: gun across the chest.
      at.add(v(-0.03, -0.05, 0.05).multiplyScalar(run));
      turn.x -= run * 0.28;
      turn.y += run * 0.72;
      turn.z += run * 0.18;

      // Changing guns: down out of sight and back up.
      if (pl.swap > 0) {
        const k = pl.next !== null ? ease((0.5 - pl.swap) / 0.25) : ease(pl.swap / 0.25);
        at.y -= k * 0.3;
        turn.x -= k * 0.7;
      }
      // Throwing: the gun tips aside.
      const thr = pl.throwing > 0 ? Math.sin((pl.throwing / 0.5) * Math.PI) : 0;
      at.add(v(0.03, -0.05, 0.03).multiplyScalar(thr));
      turn.z -= thr * 0.35;

      // Reloading: tip the gun, pull the old magazine, push in a new one, run the action.
      const r = pl.reload > 0 ? 1 - pl.reload / s.reload : 0;
      const tip = ease(r / 0.14) * (1 - ease((r - 0.82) / 0.18));
      at.add(v(-0.035, 0.03, 0.02).multiplyScalar(tip));
      turn.z += tip * 0.5;
      turn.x += tip * 0.22;
      turn.y += tip * 0.18;
      const out = ease((r - 0.14) / 0.2) * (1 - ease((r - 0.4) / 0.22));
      const shut = r > 0.66 ? Math.sin(Math.min(1, (r - 0.66) / 0.18) * Math.PI) : 0;
      gun.mag.position.set(0, -out * 0.26, out * 0.09);
      gun.mag.rotation.x = -out * 0.5;
      gun.mag.visible = !(r > 0.33 && r < 0.4);
      if (r > 0.6 && r < 0.66) at.y += 0.007; // slapped home
      const slide = own.id === 'tala' ? 0.038 : 0.05;
      const empty = own.id === 'tala' && own.mag === 0 && r < 0.75 ? 1 : 0;
      gun.action.position.z = Math.max(empty * slide, shut * slide * 1.2, Math.min(1, kick * 1.1) * (own.id === 'tala' || own.id === 'barako' ? slide : 0));

      const g = gun.group;
      g.traverse((o) => o.userData.window && (o.visible = ads > 0.9));
      g.position.copy(at).applyQuaternion(camera.quaternion).add(camera.position);
      g.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(turn));
      g.updateMatrixWorld(true);

      // Arms: shoulders just below and behind the eyes, hands wherever the gun is.
      const root = arms.root;
      root.position.copy(v(0, -1.441 - 0.2 + pl.crouch * 0.02, -0.02 + free * 0.02)).applyQuaternion(camera.quaternion).add(camera.position);
      root.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), Math.PI));
      root.updateMatrixWorld(true);
      for (const n of ['clavicle_l', 'clavicle_r', 'spine_03']) arms.bones[n].quaternion.copy(arms.local[n]);
      const spot = (x, y, z) => g.localToWorld(v(x, y, z));
      const way = (x, y, z) => v(x, y, z).normalize().applyQuaternion(g.quaternion);
      const cam = (x, y, z) => v(x, y, z).applyQuaternion(camera.quaternion);
      arms.hand('r', spot(0.024, -0.066, own.id === 'tala' ? 0.098 : 0.098), way(-0.1, -0.22, -1), way(-1, 0, 0.12), cam(0.75, -1, 0.1));
      arms.grip('r', 1.12, pl.cool > 0 || kick > 0.2 ? 0.85 : 0.6, 0.65);
      const h = gun.mounts.hold;
      let target;
      let f = way(0.32, 0.12, -1);
      let p = way(0.2, 1, 0);
      let curl = 0.75;
      if (!h) {
        // Pistol: the left hand wraps the right.
        target = spot(-0.03, -0.078, 0.088);
        f = way(0.42, -0.2, -1);
        p = way(1, 0.1, 0.25);
        curl = 1.05;
      } else if (h.fist) {
        target = spot(h.at[0] - 0.036, h.at[1], h.at[2] + 0.078);
        f = way(0.3, 0, -1);
        p = way(1, 0, 0.2);
        curl = 1.1;
      } else target = spot(h.at[0] - 0.034, h.at[1] - 0.036, h.at[2] + 0.075);
      if (r > 0) {
        // Follow the magazine out and back in, then up to the action.
        const m = gun.mounts.mag;
        const mz = own.id === 'barako' ? [-0.02, -0.075, -0.1] : m;
        const magAt = g.localToWorld(v(mz[0] - 0.035, mz[1], mz[2] + 0.07).add(gun.mag.position));
        const k = ease(r / 0.14) * (1 - ease((r - 0.64) / 0.1));
        target.lerp(magAt, k);
        f.lerp(way(0.3, 0.1, -1), k).normalize();
        p.lerp(way(1, 0.2, 0.1), k).normalize();
        if (shut > 0) {
          target.lerp(spot(-0.05, 0.03, 0.12 + shut * 0.04), Math.min(1, shut * 1.6));
          p.lerp(way(1, -0.4, 0), Math.min(1, shut * 1.6)).normalize();
        }
        curl = 1;
      }
      if (thr > 0) {
        target.lerp(cam(-0.22 + thr * 0.1, 0.02, -0.45).add(camera.position), thr);
        f.lerp(cam(0.2, 0.8, -0.6), thr).normalize();
        p.lerp(cam(0.2, -0.2, -1), thr).normalize();
      }
      arms.hand('l', target, f, p, cam(-0.7, -1, 0.1));
      arms.grip('l', curl, undefined, 0.45);
      return fired;
    },
    /** Show one gun on its own, turning slowly, for the armory. */
    show(id, kit, turnBy, fitted) {
      hold(fetch(id, kit));
      arms.root.visible = false;
      gun.group.visible = true;
      gun.mag.position.set(0, 0, 0);
      gun.mag.rotation.x = 0;
      gun.mag.visible = true;
      gun.action.position.z = 0;
      const mid = { agila: -0.1, kidlat: -0.05, lawin: -0.17, barako: -0.13, tala: -0.05 }[id];
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(turnBy * 0.5) * 0.09, Math.PI / 2 + 0.42 + Math.sin(turnBy * 0.35) * 0.4, 0, 'YXZ'));
      gun.group.quaternion.copy(q);
      gun.group.position.copy(v(0, 0.03, -mid).applyQuaternion(q)).add(v(0, fitted * 0.012, 0));
      gun.group.updateMatrixWorld(true);
      return gun;
    },
    eye: (pl) => eyeOf(pl),
    clear() {
      for (const g of guns.values()) scene.remove(g.group);
      guns.clear();
      gun = null;
    },
  };
}
