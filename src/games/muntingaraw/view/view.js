import * as THREE from 'three';
import { SWING, indoors } from '../layout.js';
import { bubblesOn } from '../game.js';
import { makeDog } from './dog.js';
import { makeEffects } from './effects.js';
import { makeHouse } from './house.js';
import { makePerson, poseFor, stridePose } from './people.js';
import { Kit, disposeAll } from './shapes.js';
import { makeTown } from './town.js';
import { makeYard } from './yard.js';

const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// The light through the day: [hour, sky above, sky at the edge, sun colour, sun strength, fill]
const LIGHT = [
  [6.5, '#6f9fd8', '#ffc9a0', '#ffb074', 1.5, 1.25],
  [8.5, '#58a8e8', '#d5efff', '#ffe6bd', 2.6, 1.65],
  [13, '#4a9fe6', '#cdebff', '#fff3dc', 2.8, 1.75],
  [16.3, '#5c9fdd', '#ffe6bb', '#ffd693', 2.6, 1.6],
  [17.7, '#6d7cc4', '#ffab70', '#ff9d58', 2.0, 1.3],
  [18.7, '#3b3f86', '#d9789a', '#c58ad0', 0.7, 1.0],
  [19.6, '#151b48', '#38407f', '#8ea6ff', 0.55, 0.78],
  [21.5, '#0f1438', '#2b3370', '#8ea6ff', 0.55, 0.72],
].map(([h, ...r]) => [h, ...r.slice(0, 3).map((c) => new THREE.Color(c)), ...r.slice(3)]);

const PARENTS = {
  Nanay: { style: 'bun', outfit: 'dress', top: 5, bottom: 6, extra: 'none', apron: true },
  Tatay: { style: 'short', outfit: 'shorts', top: 3, bottom: 7, extra: 'none', apron: true },
};

const TOY_SHAPES = {
  bear: (k) => {
    const c = '#b0763f';
    k.ball(0.09, c, 0, 0.09, 0, { mat: 'cloth' }).ball(0.075, c, 0, 0.23, 0, { mat: 'cloth' }).ball(0.034, '#ecd0a0', 0, 0.215, 0.062, { mat: 'cloth', seg: 12 }).ball(0.012, '#231b28', 0, 0.228, 0.093, { seg: 8 });
    for (const s of [-1, 1]) k.ball(0.03, c, s * 0.058, 0.295, 0, { mat: 'cloth', seg: 12 }).ball(0.038, c, s * 0.09, 0.12, 0.03, { scale: [1, 1.4, 1], mat: 'cloth', seg: 12 }).ball(0.042, c, s * 0.055, 0.035, 0.07, { scale: [1, 1, 1.4], mat: 'cloth', seg: 12 }).ball(0.009, '#231b28', s * 0.028, 0.25, 0.068, { seg: 8 });
  },
  car: (k) => {
    k.box(0.17, 0.08, 0.3, '#2f7fd6', 0, 0.045, 0, { mat: 'shiny' }).box(0.14, 0.075, 0.15, '#bfe3f5', 0, 0.115, -0.015, { mat: 'shiny' });
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.043, 0.043, 0.035, '#2b2a33', x * 0.085, 0.026, z * 0.09, { rot: [0, 0, Math.PI / 2] });
  },
  duck: (k) => k.ball(0.1, '#ffd02e', 0, 0.08, 0, { scale: [1, 0.8, 1.25], mat: 'shiny' }).ball(0.065, '#ffd02e', 0, 0.19, 0.06, { mat: 'shiny' }).ball(0.032, '#f2801d', 0, 0.18, 0.125, { scale: [1, 0.45, 1.2], seg: 12 }).ball(0.01, '#231b28', 0.03, 0.21, 0.11, { seg: 8 }).ball(0.01, '#231b28', -0.03, 0.21, 0.11, { seg: 8 }),
  train: (k) => {
    k.box(0.15, 0.06, 0.32, '#33385f', 0, 0.04, 0).cyl(0.062, 0.062, 0.19, '#e4432f', 0, 0.065, 0.05, { rot: [Math.PI / 2, 0, 0] }).box(0.15, 0.16, 0.11, '#3c9d4e', 0, 0.09, -0.1).box(0.18, 0.025, 0.14, '#ffb81f', 0, 0.245, -0.1).cyl(0.032, 0.02, 0.075, '#ffb81f', 0, 0.2, 0.1);
    for (const x of [-1, 1]) for (const z of [-1, 0, 1]) k.cyl(0.036, 0.036, 0.025, '#ffb81f', x * 0.08, 0.024, z * 0.1, { rot: [0, 0, Math.PI / 2] });
  },
  robot: (k) => {
    k.box(0.15, 0.15, 0.11, '#8fa3b8', 0, 0.08, 0, { mat: 'shiny' }).box(0.13, 0.1, 0.1, '#b9c8d6', 0, 0.24, 0, { mat: 'shiny' }).box(0.08, 0.06, 0.01, '#ffb81f', 0, 0.12, 0.057).cyl(0.006, 0.006, 0.05, '#33385f', 0, 0.34, 0).ball(0.017, '#e4432f', 0, 0.4, 0, { seg: 10 });
    for (const s of [-1, 1]) k.box(0.05, 0.08, 0.06, '#33385f', s * 0.045, 0, 0).box(0.035, 0.13, 0.05, '#e4432f', s * 0.1, 0.09, 0).ball(0.017, '#5df0ff', s * 0.03, 0.295, 0.05, { mat: 'glow', seg: 10 });
  },
};

/** The 3D picture of a game. Throws if the browser has no WebGL. */
export function createView(canvas, box) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#cdebff', 42, 125);
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.12, 260);

  const fill = new THREE.HemisphereLight('#ffffff', '#c9a987', 1.6);
  const sun = new THREE.DirectionalLight('#ffffff', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 90 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 3;
  scene.add(fill, sun, sun.target);

  const house = makeHouse(scene);
  const yard = makeYard(scene);
  const town = makeTown(scene);
  const effects = makeEffects(scene);
  // A fixed number of lamps, dimmed to nothing by day: changing the count would rebuild every shader.
  const lamps = [...house.lamps.map(([x, y, z], i) => [x + [0.25, 0.3, 0, 0, 0][i], y + 0.12, z + [0.35, 0.5, 0, 0.5, 0.4][i]]), [-2.38, 0.6, -1.2], [1, 2.9, 17.6]].map(([x, y, z]) => {
    const l = new THREE.PointLight('#ffbf73', 0, 8, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  });

  // People, rebuilt only when their looks change
  let kid = null;
  let kidKey = '';
  let grown = null;
  let grownKey = '';
  const dog = makeDog();
  scene.add(dog.root);

  // Small things that get carried about
  const make = (f, x = 0) => {
    const k = new Kit();
    f(k);
    const g = k.build();
    g.position.x = x;
    scene.add(g);
    return g;
  };
  const toys = Object.fromEntries(Object.entries(TOY_SHAPES).map(([id, f]) => [id, make(f)]));
  const ball = make((k) => {
    k.ball(0.13, '#e4432f', 0, 0, 0, { mat: 'shiny' }).ring(0.128, 0.012, '#fff8ea', 0, 0, 0).ring(0.128, 0.012, '#fff8ea', 0, 0, 0, { rot: [Math.PI / 2, 0, 0] });
  });
  const mangoes = Array.from({ length: 5 }, () => make((k) => k.ball(0.085, '#ffb52b', 0, 0, 0, { scale: [0.85, 1.2, 0.8] }).cyl(0.008, 0.008, 0.04, '#5d3d2a', 0, 0.095, 0, { seg: 6 })));
  const snack = make((k) => k.ring(0.09, 0.024, '#ffd83d', 0, 0, 0, { arc: 2.1 }));
  const book = make((k) => {
    for (const s of [-1, 1]) k.box(0.15, 0.2, 0.014, '#e4432f', s * 0.072, -0.1, 0, { rot: [0, -s * 0.35, 0], r: 0.005 }).box(0.13, 0.18, 0.014, '#fffdf5', s * 0.069, -0.09, 0.012, { rot: [0, -s * 0.35, 0], r: 0.005 });
  });
  const brush = make((k) => k.pill(0.008, 0.13, '#3c9d4e', 0, 0, 0, { rot: [0, 0, Math.PI / 2] }).box(0.035, 0.025, 0.014, '#ffffff', -0.07, 0, 0));
  const crayon = make((k) => k.pill(0.011, 0.1, '#2f7fd6', 0, 0, 0, { rot: [0.5, 0, 0] }));
  const spoon = make((k) => k.pill(0.011, 0.26, '#c98a4e', 0, -0.09, 0).ball(0.03, '#c98a4e', 0, -0.24, 0, { scale: [1, 1.3, 0.5], seg: 10 }));
  const can = make((k) => k.cyl(0.09, 0.1, 0.15, '#3c9d4e', 0, -0.13, 0).pill(0.014, 0.17, '#3c9d4e', 0, -0.03, 0.14, { rot: [0.95, 0, 0] }));
  const broom = make((k) => k.pill(0.014, 1.15, '#c98a4e', 0, -0.2, 0).cyl(0.03, 0.15, 0.26, '#ffcf6a', 0, -0.95, 0, { seg: 12, mat: 'cloth' }));
  const props = { eat: [snack, 1], read: [book, 2], brush: [brush, 1], draw: [crayon, 1], stir: [spoon, 1], pour: [can, 2] };

  const at = vec();
  const cam = vec(0, 6, 12);
  const focus = vec();
  let fresh = true;
  let near = 8.5; // how far back the camera is right now
  let last = '';
  let t = 0;
  const w = vec();
  const v = vec();
  const between = (person, out) => {
    // The point midway between the two hands.
    person.hands[0].getWorldPosition(w);
    person.hands[1].getWorldPosition(out).add(w).multiplyScalar(0.5);
    return out;
  };

  // Drawing size follows the window, and drops if frames stay slow.
  let sharp = Math.min(2, window.devicePixelRatio || 1);
  const fit = () => {
    const { clientWidth: a, clientHeight: b } = box;
    if (!a || !b) return;
    renderer.setPixelRatio(sharp);
    renderer.setSize(a, b, false);
    camera.aspect = a / b;
    camera.updateProjectionMatrix();
  };
  const watch = new ResizeObserver(fit);
  watch.observe(box);
  fit();
  let slow = 0;

  function dress(g) {
    const key = JSON.stringify(g.look);
    if (key !== kidKey) {
      kidKey = key;
      kid?.dispose();
      kid = makePerson(g.look);
      scene.add(kid.root);
    }
    const pk = g.look.parent + g.look.skin + g.look.hair;
    if (pk !== grownKey) {
      grownKey = pk;
      grown?.dispose();
      grown = makePerson({ skin: g.look.skin, hair: g.look.hair, ...PARENTS[g.look.parent] }, true);
      scene.add(grown.root);
    }
  }

  function moveKid(g, dt, modelling) {
    const c = g.kid;
    const a = c.act;
    const rate = 1 - Math.exp(-dt * 13);
    const low = Object.entries(g.needs).filter(([, n]) => n < 25).map(([id]) => id);
    let mood = low.length ? 'sad' : 'smile';
    let shut = false;
    let pose;
    kid.root.rotation.set(0, c.yaw, 0);
    kid.root.position.set(c.x, c.y, c.z);
    if (modelling) {
      if (g.screen === 'create') kid.root.position.set(1.05, 0, 8.6);
      kid.root.rotation.y = Math.sin(t * 0.7) * 0.45;
      pose = poseFor(Math.sin(t * 0.55) > 0.82 ? 'wave' : 'idle', t, kid.P);
      mood = 'smile';
    } else if (a) {
      pose = poseFor(a.pose, a.t, kid.P);
      mood = ['eat', 'eatSit', 'brush'].includes(a.pose) ? (Math.sin(t * 12) > 0 ? 'open' : 'smile') : ['swing', 'wave', 'shake', 'dance', 'hang', 'hop', 'saddle', 'skip', 'batter'].includes(a.pose) ? 'open' : 'smile';
      if (a.pose === 'lie' || a.pose === 'hug') shut = true;
      if (c.swing) {
        // Sit on the seat and turn with the ropes.
        const s = c.swing.a;
        kid.root.position.set(SWING.x, SWING.top - Math.cos(s) * SWING.len, SWING.z + Math.sin(s) * SWING.len);
        kid.root.rotation.x = -s;
        const go = Math.max(-1, Math.min(1, c.swing.v * 0.6));
        pose = { ...pose, lk: 0.9 - go * 0.8, rk: 0.9 - go * 0.8, lean: -go * 0.22 };
      }
    } else if (g.riding) {
      kid.root.rotation.y = c.yaw + (c.trick || 0) * Math.PI * 2;
      pose = poseFor('ride', c.stride * 5, kid.P);
      mood = c.speed > 4 ? 'open' : 'smile';
    } else if (!c.ground) {
      pose = { la: -0.5, ra: -0.5, lz: 1.15, rz: 1.15, le: -0.3, re: -0.3, ll: -0.75, lk: 1.0, rl: 0.25, rk: 0.7, lean: 0.08 };
      mood = 'open';
    } else if (c.speed > 0.25) {
      pose = stridePose(c.stride, c.speed, kid.P);
      if (c.speed > 3.4) mood = 'open';
    } else pose = poseFor('idle', t, kid.P);
    if (!a && !modelling && !g.riding) {
      // Needs show in the body.
      if (low.includes('energy')) pose = { ...pose, lean: (pose.lean || 0) + 0.2, nod: 0.3, la: 0.1, ra: 0.1 };
      if (low.includes('food')) pose = { ...pose, la: -0.55, ra: -0.55, le: -1.6, re: -1.6, lz: -0.25, rz: -0.25 };
      if (low.includes('fun') || low.includes('love')) pose = { ...pose, nod: 0.32 };
      if (g.game?.count > 0) pose = { la: -1.9, ra: -1.9, le: -1.9, re: -1.9, lz: -0.3, rz: -0.3, nod: 0.25 }; // no peeking
      if (g.tool && !c.hold) pose = { ...pose, ra: -1.15, re: -0.5, rz: 0.05 };
      if (c.hold) pose = { ...pose, la: -0.95, ra: -0.95, le: -0.75, re: -0.75, lz: -0.12, rz: -0.12 };
    }
    kid.set({ ...pose, squash: c.squash }, a || modelling ? rate : 1 - Math.exp(-dt * 20));
    kid.face(mood, dt, shut);
    kid.dirt.visible = g.needs.clean < 35 && g.screen !== 'create';
    kid.cape.rotation.x = 0.12 + Math.min(1, (c.speed || 0) / 5) * 0.9 + Math.sin(t * 9) * 0.05 * (1 + (c.speed || 0));
  }

  function carry(g) {
    const c = g.kid;
    kid.root.updateMatrixWorld(true);
    const inHands = between(kid, v).clone();
    for (const o of g.toys) {
      const m = toys[o.id];
      m.visible = !o.away;
      if (c.hold?.toy === o) {
        m.position.copy(inHands).y -= 0.08;
        m.rotation.y = c.yaw;
      } else m.position.set(o.x, o.y, o.z);
    }
    if (g.ball.at === 'dog') ball.position.copy(dog.mouth());
    else if (g.ball.at === 'kid') ball.position.copy(inHands);
    else ball.position.set(g.ball.x, g.ball.y, g.ball.z);
    if (g.ball.at === 'ground') {
      ball.rotation.x += g.ball.vz * 0.1;
      ball.rotation.z -= g.ball.vx * 0.1;
    }
    mangoes.forEach((m, i) => {
      const o = g.mangoes[i];
      m.visible = !!o || (i === 4 && c.hold?.kind === 'mango');
      if (o) m.position.set(o.x, o.y, o.z);
    });
    if (c.hold?.kind === 'mango') {
      if (c.act) kid.hands[1].getWorldPosition(mangoes[4].position);
      else mangoes[4].position.copy(inHands);
    }
    for (const [pose, [m, hands]] of Object.entries(props)) {
      m.visible = c.act?.pose === pose && !(pose === 'eat' && (c.hold || c.act.food)) && !(pose === 'pour' && c.act.id === 'ducks');
      if (!m.visible) continue;
      if (hands === 2) m.position.copy(inHands);
      else kid.hands[1].getWorldPosition(m.position);
      m.rotation.y = pose === 'read' ? c.yaw + Math.PI : c.yaw;
      if (pose === 'read') m.position.y += 0.1;
    }
  }

  function moveParent(g, dt) {
    const p = g.parent;
    grown.root.position.set(p.x, 0, p.z);
    grown.root.rotation.y = p.yaw;
    const pose = p.hug > 0 ? poseFor('hugged', t, grown.P) : p.speed > 0.1 ? stridePose(p.stride, p.speed, grown.P) : poseFor(p.pose, t, grown.P);
    grown.set(pose, 1 - Math.exp(-dt * 9));
    grown.face(g.say && !g.say.who && Math.sin(t * 14) > 0 ? 'open' : 'smile', dt, p.hug > 0);
    const sweeping = p.pose === 'sweep' && !p.speed && p.hug <= 0;
    broom.visible = sweeping;
    if (sweeping) {
      grown.root.updateMatrixWorld(true);
      between(grown, broom.position);
      broom.rotation.set(0.25, p.yaw, Math.sin(t * 2.6) * 0.25);
    }
  }

  const high = new THREE.Color();
  const edge = new THREE.Color();
  const grey = new THREE.Color('#8f9fb0');
  const sunDir = vec();
  function light(g) {
    const menu = g.screen === 'title' || g.screen === 'create';
    const h = menu ? 9.2 : g.hour;
    let i = LIGHT.findIndex((l) => l[0] > h);
    i = i < 1 ? LIGHT.length - 1 : i;
    const [a, b] = [LIGHT[i - 1], LIGHT[i]];
    const k = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0])));
    const wet = menu ? 0 : g.rain;
    const mix = (n) => a[n] + (b[n] - a[n]) * k;
    high.lerpColors(a[1], b[1], k).lerp(grey, wet * 0.7);
    edge.lerpColors(a[2], b[2], k).lerp(grey, wet * 0.6);
    sun.color.lerpColors(a[3], b[3], k);
    sun.intensity = mix(4) * (1 - wet * 0.65);
    fill.intensity = mix(5) * (1 - wet * 0.12);
    fill.color.lerpColors(new THREE.Color('#ffffff'), high, h > 18 ? 0.45 : 0.15);
    const night = Math.min(1, Math.max(0, (h - 17.6) / 1.6));
    scene.fog.color.copy(edge);
    if (h > 18.9) sunDir.set(-0.45, 0.8, 0.5); // the moon
    else {
      const q = ((h - 5.6) / 13.6) * Math.PI;
      sunDir.set(Math.cos(q) * 0.95, Math.max(0.22, Math.sin(q)), 0.55);
    }
    sunDir.normalize();
    // Move the shadow in whole texels, so its edges don't crawl.
    const step = 34 / 2048;
    sun.target.position.set(Math.round(focus.x / step) * step, 0, Math.round(focus.z / step) * step);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 42);
    lamps.forEach((l, n) => (l.intensity = n === 5 ? (g.fort ? 1.2 : 0) : night * [3, 5, 6, 4.5, 5, 0, 9][n]));
    lamps[6].position.x = town.lampNear(focus.x);
    return { night, wet };
  }

  function look(g, dt) {
    const c = g.kid;
    let rate = 1 - Math.exp(-dt * 7);
    let fov = 40;
    if (g.screen !== last && (last === 'title' || last === 'create' || g.screen === 'title' || g.screen === 'create')) fresh = true;
    last = g.screen;
    if (g.screen === 'title') {
      const a = Math.sin(t * 0.06) * 0.5 + 0.25;
      focus.set(0, 0, 3);
      at.set(-4.6 * Math.cos(a), 2.6, 1.5 + 4.6 * Math.sin(a));
      cam.set(Math.sin(a) * 25 + at.x, 9.5, Math.cos(a) * 25 + at.z);
      rate = 1;
    } else if (g.screen === 'create' || g.screen === 'dress') {
      const [x, y, z] = g.screen === 'create' ? [1.05, 0, 8.6] : [c.x, c.y, c.z];
      focus.set(x, y, z);
      at.set(x + 0.62, y + 0.66, z);
      cam.set(x + 0.62, y + 1.0, z + 3.3);
      fov = 34;
    } else {
      let [x, y, z] = [c.x, c.y, c.z];
      if (c.swing) z = SWING.z;
      focus.set(x, y, z);
      const { yaw, pitch } = g.cam;
      let { dist } = g.cam;
      v.set(x, y * 0.5 + 0.75, z);
      if (g.talk) {
        // Lean in on the two of them, above the words.
        const p = g.people.find((q) => q.id === g.talk.who);
        v.set((x + p.x) / 2, 0.35, (z + p.z) / 2);
        dist = Math.min(dist, 5.6);
      }
      near = fresh ? dist : near + (dist - near) * (1 - Math.exp(-dt * 7));
      at.lerp(v, fresh ? 1 : 1 - Math.exp(-dt * 9));
      cam.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(near).add(at);
      cam.y = Math.max(0.5, cam.y);
      rate = 1;
    }
    if (fresh) rate = 1;
    fresh = false;
    camera.position.lerp(cam, rate);
    camera.fov += (fov - camera.fov) * (g.screen === 'title' ? 1 : 1 - Math.exp(-dt * 6));
    camera.updateProjectionMatrix();
    camera.lookAt(at);
  }

  /** Does the line from the camera to the child pass through the house? */
  function crosses() {
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      const y = camera.position.y + (focus.y + 0.6 - camera.position.y) * k;
      if (y < 5.4 && indoors(camera.position.x + (focus.x - camera.position.x) * k, camera.position.z + (focus.z - camera.position.z) * k)) return true;
    }
    return false;
  }

  return {
    render(g, dt) {
      t += dt;
      if (g.screen === 'pause' || g.screen === 'evening' || g.screen === 'book') dt = 0.0001;
      dress(g);
      const modelling = g.screen === 'create' || g.screen === 'dress';
      moveKid(g, dt, modelling);
      moveParent(g, dt);
      dog.update(g.dog, dt, t);
      carry(g);
      look(g, dt);
      const { night, wet } = light(g);
      const peek = g.screen !== 'title' && g.screen !== 'create' && (indoors(focus.x, focus.z) || crosses());
      house.update(g, dt, t, camera.position, focus, peek, night);
      yard.update(g, dt, t, camera.position, focus);
      kid.root.updateMatrixWorld(true);
      town.update(g, dt, t, camera.position, focus, kid, night);
      effects.update(g, dt, t, { cam: camera.position, focus, sun: sunDir, high, low: edge, night, grey: wet, bubbles: bubblesOn(g) });
      renderer.render(scene, camera);
    },
    /** Called with the real time between frames: lowers the resolution if it stays slow. */
    pace(dt) {
      slow = dt > 1 / 45 && dt < 0.25 ? slow + dt : Math.max(0, slow - dt * 2);
      if (slow > 2.5 && sharp > 0.8) {
        sharp = Math.max(0.8, sharp * 0.8);
        slow = 0;
        fit();
      }
    },
    /** Where the head of whoever is talking is on screen, 0 to 1, or null when out of view. */
    speakerAt(g) {
      const p = g.people.find((q) => q.id === g.say?.who);
      const who = p || g.parent;
      w.set(who.x, p && (p.id === 'bea' || p.id === 'tonton') ? 1.4 : p?.pose === 'sit' ? 1.6 : 1.95, who.z).project(camera);
      return w.z < 1 && Math.abs(w.x) < 0.86 && w.y > -0.6 && w.y < 0.72 ? [(w.x + 1) / 2, (1 - w.y) / 2] : null;
    },
    dispose() {
      watch.disconnect();
      effects.dispose();
      disposeAll(scene);
      sun.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
