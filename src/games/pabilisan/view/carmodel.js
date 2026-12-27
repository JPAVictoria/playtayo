import * as THREE from 'three';
import { FONT, PAINTS } from '../constants.js';
import { box, curve, merge, picture, sheet } from './shapes.js';

// Cars built from profiles: the body is a skin stretched over cross-sections, the cabin a
// skin between two outlines. The nose points to +z and the right-hand side is -x.
// deck: height of the bonnet, sills and boot. plan: half width. Both run from tail to nose.
const LOOKS = {
  tala: {
    back: -1.98, front: 2.0, axles: [-1.22, 1.28], arch: 0.43, sill: 0.2,
    deck: [[-1.98, 0.86], [-1.7, 0.93], [-1.0, 0.95], [0.5, 0.9], [1.1, 0.86], [1.6, 0.77], [2.0, 0.6]],
    plan: [[-1.98, 0.74], [-1.6, 0.84], [-1, 0.88], [0, 0.86], [1.2, 0.88], [1.7, 0.82], [2.0, 0.66]],
    cabin: { base: [-1.62, 0.86, 0.76], roof: [-1.02, 0.18, 0.56], height: 1.37 },
    lamps: 'round', wing: 'lip',
  },
  bagyo: {
    back: -2.2, front: 2.2, axles: [-1.3, 1.36], arch: 0.44, sill: 0.19,
    deck: [[-2.2, 0.92], [-2.0, 0.95], [-1.2, 0.93], [0.6, 0.88], [1.3, 0.84], [2.0, 0.76], [2.2, 0.69]],
    plan: [[-2.2, 0.82], [-1.9, 0.88], [-1.2, 0.92], [0, 0.88], [1.3, 0.92], [2.0, 0.87], [2.2, 0.8]],
    cabin: { base: [-1.42, 0.78, 0.78], roof: [-0.84, 0.0, 0.6], height: 1.32 },
    lamps: 'strip', wing: 'tall',
  },
  kidlat: {
    back: -2.16, front: 2.26, axles: [-1.3, 1.4], arch: 0.44, sill: 0.16,
    deck: [[-2.16, 0.86], [-1.9, 0.93], [-1.2, 0.94], [-0.3, 0.84], [0.6, 0.78], [1.3, 0.76], [1.8, 0.61], [2.26, 0.42]],
    plan: [[-2.16, 0.86], [-1.8, 0.93], [-1.2, 0.97], [-0.2, 0.89], [0.7, 0.88], [1.4, 0.94], [1.9, 0.85], [2.26, 0.62]],
    cabin: { base: [-1.3, 1.12, 0.74], roof: [-0.5, 0.08, 0.52], height: 1.17 },
    lamps: 'slash', wing: 'low',
  },
};
const RADIUS = 0.34;
const std = (o) => new THREE.MeshStandardMaterial(o);
const loader = (list, material, cast = false) => {
  const m = new THREE.Mesh(merge(list), material);
  m.castShadow = cast;
  return m;
};

// One cross-section, from the sill up the side and over to the middle.
function makeSkin(look) {
  const deck = curve(look.deck);
  const plan = curve(look.plan);
  const ends = 0.16;
  return (z, j) => {
    const nose = Math.min(1, (look.front - z) / ends);
    const tail = Math.min(1, (z - look.back) / ends);
    const e = Math.sqrt(Math.max(0, 1 - (1 - Math.min(nose, tail)) ** 2)); // rounds off both ends
    let flare = 0;
    let low = look.sill + (1 - e) * 0.1;
    for (const a of look.axles) {
      const d = Math.abs(z - a);
      flare += 0.035 * Math.exp(-((d / 0.42) ** 2));
      if (d < look.arch) low = Math.max(low, RADIUS + Math.sqrt(look.arch ** 2 - d * d) * 0.96);
    }
    const w = (plan(z) + flare) * (0.86 + 0.14 * e);
    const top = Math.max(low + 0.05, deck(z) - (1 - e) * 0.09);
    const shoulder = top - 0.07;
    if (j <= 6) {
      const k = j / 6;
      const y = low + (shoulder - low) * k;
      const h = (y - 0.2) / 0.6;
      return [w * (0.95 + 0.05 * Math.sin(Math.min(1, Math.max(0, h * 1.25)) * Math.PI * 0.62)), y, z];
    }
    if (j <= 9) {
      const a = ((j - 6) / 3) * Math.PI * 0.5;
      return [w - 0.1 * (1 - Math.cos(a)), shoulder + 0.07 * Math.sin(a), z];
    }
    const k = (j - 9) / 6;
    const x = (w - 0.1) * (1 - k);
    return [x, top + 0.035 * (1 - (1 - k) ** 2), z];
  };
}

function bodyRows(look, skin) {
  const zs = new Set();
  for (let i = 0; i <= 46; i++) zs.add(look.back + ((look.front - look.back) * i) / 46);
  for (const a of look.axles) for (let i = -8; i <= 8; i++) zs.add(a + Math.sin((i / 8) * Math.PI * 0.5) * look.arch);
  for (const e of [0.004, 0.02, 0.05, 0.1]) zs.add(look.back + e).add(look.front - e);
  const list = [...zs].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 0.002);
  return list.map((z) => {
    const half = [];
    for (let j = 0; j <= 15; j++) half.push(skin(z, j));
    return [...half, ...half.slice(0, -1).reverse().map(([x, y, q]) => [-x, y, q])];
  });
}

// The cabin outline, half of it: middle of the windscreen, round the side, to the middle of
// the back window. The number of points in each stretch is fixed so pillars line up.
const STRETCH = [['screen', 8], ['pillar', 2], ['door', 7], ['post', 1], ['quarter', 5], ['pillar', 3], ['rear', 6]];

function outline([back, front, half], y, bow) {
  const out = [];
  const cf = 0.1;
  const cr = 0.2;
  const sideF = front - bow - cf;
  const sideR = back + cr;
  const len = sideF - sideR;
  const at = { door: [sideF, sideF - len * 0.52], post: [sideF - len * 0.52, sideF - len * 0.56], quarter: [sideF - len * 0.56, sideR] };
  STRETCH.forEach(([name, n], s) => {
    for (let i = s ? 1 : 0; i <= n; i++) {
      const k = i / n;
      let x = half;
      let z;
      if (name === 'screen') {
        x = (half - 0.07) * k;
        z = front - bow * k * k;
      } else if (name === 'rear') {
        x = (half - 0.12) * (1 - k);
        z = back + 0.03 * (1 - k) ** 2;
      } else if (name === 'pillar') {
        const a = k * Math.PI * 0.5;
        if (s === 1) {
          x = half - 0.07 * (1 - Math.sin(a));
          z = front - bow - cf * (1 - Math.cos(a));
        } else {
          x = half - 0.12 * (1 - Math.cos(a));
          z = sideR - (cr - 0.03) * Math.sin(a);
        }
      } else z = at[name][0] + (at[name][1] - at[name][0]) * k;
      out.push([x, y, z]);
    }
  });
  return out;
}

function cabinParts(look) {
  const { base, roof, height } = look.cabin;
  const deck = curve(look.deck);
  const low = outline(base, 0, 0.16).map(([x, , z]) => [x, deck(z) - 0.03, z]);
  const high = outline(roof, height - 0.045, 0.09);
  const levels = [0, 0.05, 0.3, 0.6, 0.93, 1];
  const point = (i, t) => {
    const [a, b] = [low[i], high[i]];
    const puff = Math.sin(t * Math.PI) * 0.028;
    const r = Math.hypot(a[0], 0.4) || 1;
    return [a[0] + (b[0] - a[0]) * t + (a[0] / r) * puff, a[1] + (b[1] - a[1]) * t + (i < 9 || i > 27 ? puff * 0.6 : 0), a[2] + (b[2] - a[2]) * t];
  };
  const glass = [];
  const paint = [];
  const trim = [];
  let i = 0;
  const both = (rows, list, flip) => {
    list.push(sheet(rows, { flip }));
    list.push(sheet(rows.map((r) => r.map(([x, y, z]) => [-x, y, z])), { flip: !flip }));
  };
  STRETCH.forEach(([name, n], s) => {
    const span = [];
    for (let k = i; k <= i + n; k++) span.push(k);
    i += n;
    const rows = (ls) => ls.map((t) => span.map((k) => point(k, t)));
    const window = name === 'screen' || name === 'door' || name === 'quarter' || name === 'rear';
    if (window) {
      both(rows(levels.slice(1, 5)), glass, true);
      both(rows(levels.slice(0, 2)), trim, true);
      both(rows(levels.slice(4)), paint, true);
    } else both(rows(levels), name === 'post' ? trim : paint, true);
  });
  // Roof: from the rim up to a gentle ridge.
  const rows = [];
  for (let k = 0; k <= 5; k++) {
    const t = k / 5;
    rows.push(high.map(([x, y, z]) => [x * (1 - t), y + 0.045 * Math.sin(t * Math.PI * 0.5), z]));
  }
  both(rows, paint, true);
  return { glass, paint, trim, low, high };
}

function livery(paint, number) {
  return picture(512, 1024, (c, w, h) => {
    c.fillStyle = paint.body;
    c.fillRect(0, 0, w, h);
    c.fillStyle = paint.trim;
    c.fillRect(w * 0.34, 0, 26, h);
    c.fillRect(w * 0.34 + 36, 0, 8, h);
    // Number on the bonnet. The nose is at the top of the picture.
    c.save();
    c.translate(w * 0.62, h * 0.2);
    c.fillStyle = '#f7f5ec';
    c.beginPath();
    c.ellipse(0, 0, 62, 56, 0, 0, 7);
    c.fill();
    c.fillStyle = '#14171c';
    c.font = `900 92px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.scale(1, 0.95);
    c.fillText(number, 0, 8);
    c.restore();
  });
}

function doorArt(paint, number) {
  return picture(512, 256, (c) => {
    c.clearRect(0, 0, 512, 256);
    c.fillStyle = paint.trim;
    c.beginPath();
    c.moveTo(0, 196);
    c.lineTo(512, 176);
    c.lineTo(512, 206);
    c.lineTo(0, 226);
    c.fill();
    c.fillStyle = '#f7f5ec';
    c.beginPath();
    c.arc(300, 112, 82, 0, 7);
    c.fill();
    c.fillStyle = '#14171c';
    c.font = `900 122px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(number, 300, 122);
    c.font = `800 38px ${FONT}`;
    c.fillStyle = paint.trim;
    c.fillText('PABILISAN', 110, 150);
  });
}

function wheel(mats) {
  const g = new THREE.Group();
  const prof = [[0.2, -0.11], [0.31, -0.115], [0.335, -0.09], [0.34, -0.04], [0.34, 0.04], [0.335, 0.09], [0.31, 0.115], [0.2, 0.11]];
  const tyre = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28).rotateZ(Math.PI / 2);
  g.add(loader([tyre], mats.rubber, true));
  const metal = [new THREE.LatheGeometry([[0.205, -0.112], [0.235, -0.118], [0.235, 0.118], [0.205, 0.112]].map(([r, y]) => new THREE.Vector2(r, y)), 28).rotateZ(Math.PI / 2)];
  for (let i = 0; i < 5; i++) {
    for (const s of [-1, 1]) metal.push(box(0.03, 0.2, 0.034, s * 0.095, 0.115, 0.018, 0, 0, 0).rotateX((i / 5) * Math.PI * 2), box(0.03, 0.2, 0.034, s * 0.095, 0.115, -0.018, 0, 0, 0).rotateX((i / 5) * Math.PI * 2 + 0.16));
  }
  metal.push(new THREE.CylinderGeometry(0.05, 0.05, 0.23, 14).rotateZ(Math.PI / 2));
  g.add(loader(metal, mats.metal));
  g.add(loader([new THREE.CylinderGeometry(0.17, 0.17, 0.1, 20).rotateZ(Math.PI / 2)], mats.disc));
  return g;
}

function dialFace(label, max, step) {
  return picture(256, 256, (c) => {
    c.fillStyle = '#0a0c10';
    c.beginPath();
    c.arc(128, 128, 126, 0, 7);
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = '#aab0b8';
    c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let v = 0; v <= max; v += step / 2) {
      const a = Math.PI * (0.75 + (1.5 * v) / max);
      const big = v % step === 0;
      c.strokeStyle = v / max > 0.84 ? '#ff4a3a' : '#f7f5ec';
      c.lineWidth = big ? 6 : 3;
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114);
      c.lineTo(128 + Math.cos(a) * (big ? 96 : 104), 128 + Math.sin(a) * (big ? 96 : 104));
      c.stroke();
      if (big) {
        c.font = `700 26px ${FONT}`;
        c.fillStyle = '#f7f5ec';
        c.fillText(String(v), 128 + Math.cos(a) * 76, 128 + Math.sin(a) * 76 + 2);
      }
    }
    c.font = `600 20px ${FONT}`;
    c.fillStyle = '#ffc61a';
    c.fillText(label, 128, 196);
  });
}

function cockpit(look, mats, own) {
  const g = new THREE.Group();
  const { base, roof, height } = look.cabin;
  const deck = curve(look.deck);
  const front = base[1];
  const belt = deck(front - 0.4);
  const eye = new THREE.Vector3(0.34, height - 0.17, roof[1] - 0.52);
  const dashZ = eye.z + 0.86;
  const dashY = Math.max(belt + 0.03, eye.y - 0.3);
  // Dashboard, rolled over at the driver's side.
  const rows = [];
  for (const [y, z] of [[belt - 0.06, front + 0.02], [dashY - 0.02, front - 0.22], [dashY, dashZ + 0.12], [dashY - 0.015, dashZ], [dashY - 0.06, dashZ - 0.06], [dashY - 0.5, dashZ + 0.02]]) {
    const w = base[2] + 0.02;
    rows.push([-w, -w * 0.5, 0, w * 0.5, w].map((x) => [x, y, z]));
  }
  const soft = [sheet(rows, { flip: true })];
  // Hood over the dials.
  const hood = new THREE.CylinderGeometry(0.2, 0.21, 0.2, 24, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1.05, 0.62, 1);
  hood.translate(eye.x, dashY - 0.02, dashZ - 0.03);
  const doors = [-1, 1].map((s) => box(0.07, 0.5, 1.5, s * (base[2] - 0.015), belt - 0.215, eye.z + 0.1));
  g.add(loader([...soft, ...doors], mats.soft));
  const hoodMesh = loader([hood], mats.soft2);
  g.add(hoodMesh);
  g.add(loader([box(0.62, 0.012, 0.012, -0.32, dashY - 0.1, dashZ - 0.056), box(0.26, 0.11, 0.02, -0.08, dashY - 0.2, dashZ - 0.045)], mats.metal));
  const dials = new THREE.Group();
  const needles = [];
  const add = (x, tex, r) => {
    own.push(tex);
    const face = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ map: tex, color: '#d6d8dc' }));
    face.rotation.y = Math.PI;
    face.position.x = x;
    const pivot = new THREE.Group();
    pivot.position.set(x, 0, -0.006);
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.0045, r * 0.86, 0.002).translate(0, r * 0.36, 0), new THREE.MeshBasicMaterial({ color: '#ff5a2e' }));
    pivot.add(n);
    dials.add(face, pivot);
    needles.push(pivot);
  };
  add(0.086, dialFace('x1000 rpm', 9, 1), 0.08);
  add(-0.086, dialFace('km/h', 280, 40), 0.08);
  dials.position.set(eye.x, dashY + 0.02, dashZ - 0.075);
  dials.rotation.x = 0.22;
  g.add(dials);
  // Steering wheel and gloves.
  const tilt = new THREE.Group();
  tilt.position.set(eye.x, dashY - 0.13, dashZ - 0.27);
  tilt.rotation.x = 0.32;
  const rim = new THREE.Group();
  const spoke = [box(0.3, 0.035, 0.014), box(0.035, 0.15, 0.014, 0, -0.08, 0), new THREE.CylinderGeometry(0.05, 0.055, 0.03, 20).rotateX(Math.PI / 2)];
  rim.add(loader([new THREE.TorusGeometry(0.165, 0.0155, 12, 40)], mats.soft2), loader(spoke, mats.metal));
  const gloves = [];
  for (const s of [-1, 1]) {
    const a = s * 1.32;
    const [x, y] = [Math.sin(a) * 0.168, Math.cos(a) * 0.168];
    gloves.push(new THREE.CapsuleGeometry(0.031, 0.05, 6, 12).rotateZ(-a + Math.PI / 2 + s * 0.2).translate(x, y, -0.004));
    for (let f = 0; f < 4; f++) gloves.push(new THREE.CapsuleGeometry(0.0115, 0.034, 4, 8).rotateZ(s * 0.25).translate(x - s * 0.012, y - 0.033 + f * 0.022, -0.028));
  }
  rim.add(loader(gloves, mats.glove));
  tilt.add(rim);
  // Forearms reach from each glove to an elbow that stays put.
  const arms = [-1, 1].map((s) => {
    const m = loader([new THREE.CylinderGeometry(0.031, 0.047, 1, 14).translate(0, -0.5, 0)], mats.sleeve);
    tilt.add(m);
    return { m, a: s * 1.32, elbow: new THREE.Vector3(s * 0.25, -0.24, -0.34) };
  });
  const hand = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const steer = (turn) => {
    rim.rotation.z = turn;
    for (const { m, a, elbow } of arms) {
      hand.set(Math.sin(a - turn) * 0.168, Math.cos(a - turn) * 0.168, -0.03);
      m.position.copy(hand);
      hand.sub(elbow);
      m.scale.set(1, hand.length(), 1);
      m.quaternion.setFromUnitVectors(up, hand.normalize());
    }
  };
  g.add(tilt);
  // Headlining, mirror and seat edge.
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.045).rotateY(Math.PI + 0.12).translate(0, height - 0.13, roof[1] + 0.086), mats.metal));
  g.add(loader([box(0.22, 0.06, 0.02, 0, height - 0.13, roof[1] + 0.1), box(0.012, 0.07, 0.012, 0, height - 0.08, roof[1] + 0.11)], mats.soft2));
  g.visible = false;
  return { group: g, eye, needles, steer };
}

/** kind: 'tala', 'bagyo' or 'kidlat'. ghost: a see-through copy without a cockpit. */
export function makeCarModel(kind, paintIndex, number, ghost = false) {
  const look = LOOKS[kind];
  const paint = PAINTS[paintIndex];
  const own = []; // textures to free
  const root = new THREE.Group();
  const body = new THREE.Group(); // leans on its springs
  root.add(body);

  const art = livery(paint, number);
  own.push(art);
  const g = ghost && new THREE.MeshBasicMaterial({ color: '#9fdcff', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
  const flat = (o) => g || std(o);
  const mats = {
    paint: g || new THREE.MeshPhysicalMaterial({ map: art, roughness: 0.42, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06 }),
    solid: g || new THREE.MeshPhysicalMaterial({ color: paint.body, roughness: 0.42, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06 }),
    glass: g || new THREE.MeshPhysicalMaterial({ color: '#07090c', roughness: 0.06, metalness: 0.2, clearcoat: 1 }),
    black: flat({ color: '#101215', roughness: 0.62, side: THREE.DoubleSide }),
    rubber: flat({ color: '#141416', roughness: 0.92 }),
    metal: flat({ color: '#c3c8ce', roughness: 0.3, metalness: 0.9 }),
    disc: flat({ color: '#3a3d42', roughness: 0.5, metalness: 0.7 }),
    lamp: g || std({ color: '#fff6de', emissive: '#ffe9b8', emissiveIntensity: 2.4, roughness: 0.2 }),
    tail: g || std({ color: '#7d0a0c', emissive: '#ff1c14', emissiveIntensity: 0.9, roughness: 0.3 }),
    soft: std({ color: '#3a3c42', roughness: 0.88, side: THREE.DoubleSide }),
    soft2: std({ color: '#1e2024', roughness: 0.7, side: THREE.DoubleSide }),
    sleeve: std({ color: '#1f3350', roughness: 0.9 }),
    glove: std({ color: '#4a2c1c', roughness: 0.75 }),
  };

  // Body skin, closed at both ends.
  const skin = makeSkin(look);
  const rows = bodyRows(look, skin);
  const wide = 1.02;
  const uv = ([x, , z]) => [0.5 - x / (wide * 2), (z - look.back) / (look.front - look.back)];
  // The part of the deck under the cabin comes off when the camera sits inside.
  const under = rows.filter(([[, , z]]) => z > look.cabin.base[0] + 0.1 && z < look.cabin.base[1] - 0.12);
  const [from, to] = [rows.indexOf(under[0]), rows.indexOf(under[under.length - 1])];
  const cols = (rs, a, b) => sheet(rs.map((r) => r.slice(a, b + 1)), { uv, flip: true });
  const mid0 = rows.slice(from, to + 1);
  const shell = [sheet(rows.slice(0, from + 1), { uv, flip: true }), sheet(rows.slice(to), { uv, flip: true }), cols(mid0, 0, 9), cols(mid0, 21, 30)];
  const lid = loader([cols(mid0, 9, 21)], mats.paint);
  body.add(lid);
  for (const [r, flip] of [[rows[0], true], [rows[rows.length - 1], false]]) {
    const mid = r.map(([x, y, z]) => [x * 0.02, r[0][1] + (r[15][1] - r[0][1]) * 0.5 + (y - r[0][1]) * 0.02, z]);
    shell.push(sheet([mid, r], { uv, flip }));
  }
  const skinMesh = loader(shell, mats.paint, !ghost);
  body.add(skinMesh);

  const cab = cabinParts(look);
  const cabin = loader(cab.paint, mats.solid, !ghost);
  const glass = loader(cab.glass, mats.glass, !ghost);
  body.add(cabin, glass);

  // Dark parts: floor, wheel wells, splitter, skirts, grille, trim.
  const { front, back } = look;
  const w = curve(look.plan);
  const mid = (look.axles[0] + look.axles[1]) / 2;
  const reach = look.axles[1] - look.axles[0] - look.arch * 2;
  const dark = [
    ...cab.trim,
    box(1.2, 0.2, front - back - 0.3, 0, 0.32, (front + back) / 2),
    ...look.axles.map((z) => {
      const top = Math.min(curve(look.deck)(z - look.arch), curve(look.deck)(z + look.arch)) - 0.07;
      return box((w(z) - 0.2) * 2, top - 0.21, look.arch * 2 + 0.04, 0, (top + 0.21) / 2, z);
    }),
    box(w(mid) * 2 - 0.04, 0.09, reach, 0, look.sill + 0.0, mid),
    box(w(front - 0.2) * 2 - 0.12, 0.03, 0.4, 0, look.sill + 0.075, front - 0.21),
    box(w(back + 0.2) * 2 - 0.3, 0.13, 0.3, 0, look.sill + 0.13, back + 0.142),
    box(w(front) * 1.3, 0.09, 0.08, 0, look.sill + 0.17, front - 0.034),
  ];
  // Lining under each arch, so there is no gap round the wheel.
  for (const a of look.axles) {
    for (const s of [-1, 1]) {
      const rim = Array.from({ length: 17 }, (_, i) => {
        const t = (i / 16) * 1.16 * Math.PI - 0.08 * Math.PI;
        return [a + Math.cos(t) * look.arch, RADIUS + Math.sin(t) * look.arch * 0.96];
      });
      dark.push(sheet([0.012, 0.3].map((d) => rim.map(([z, y]) => [s * (w(z) + 0.02 - d), y, z]))));
    }
  }
  for (const s of [-1, 1]) {
    dark.push(box(0.09, 0.025, 0.05, s * (look.cabin.base[2] + 0.1), look.cabin.height - 0.36, look.cabin.base[1] - 0.42));
    for (let i = 0; i < 4; i++) dark.push(box(0.014, 0.09, 0.2, s * (0.14 + i * 0.13), look.sill + 0.06, back + 0.1));
  }
  const paintBits = [-1, 1].map((s) => new THREE.SphereGeometry(0.1, 14, 10).scale(1.05, 0.62, 0.7).translate(s * (look.cabin.base[2] + 0.2), look.cabin.height - 0.33, look.cabin.base[1] - 0.42));
  const deck = curve(look.deck);
  if (look.wing === 'tall') {
    paintBits.push(box(1.62, 0.028, 0.27, 0, 1.22, back + 0.2, -0.1));
    for (const s of [-1, 1]) dark.push(box(0.025, 0.3, 0.14, s * 0.56, 1.07, back + 0.22), box(0.02, 0.13, 0.32, s * 0.82, 1.21, back + 0.2));
  } else if (look.wing === 'low') {
    paintBits.push(box(1.56, 0.026, 0.24, 0, deck(back) + 0.13, back + 0.12, -0.12));
    for (const s of [-1, 1]) dark.push(box(0.03, 0.15, 0.13, s * 0.5, deck(back) + 0.06, back + 0.14));
    for (let i = 0; i < 4; i++) dark.push(box(0.86 - i * 0.07, 0.02, 0.09, 0, deck(-1.5) + 0.035 + i * 0.004, back + 0.45 + i * 0.13, -0.12)); // engine louvres
  } else {
    paintBits.push(box(1.0, 0.025, 0.24, 0, look.cabin.height - 0.05, look.cabin.roof[0] - 0.08, 0.14));
  }
  body.add(loader(dark, mats.black, !ghost), loader(paintBits, mats.solid, !ghost));

  // Lamps.
  const lamps = [];
  const tails = [];
  const noseY = deck(front) - 0.05;
  for (const s of [-1, 1]) {
    const nx = w(front) * 0.8;
    if (look.lamps === 'round') {
      lamps.push(new THREE.SphereGeometry(0.115, 20, 14).scale(1, 1, 0.5).translate(s * nx * 0.98, noseY + 0.03, front - 0.075));
      for (const k of [0, 1]) tails.push(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 18).rotateX(Math.PI / 2).translate(s * (0.42 + k * 0.15), 0.7, back + 0.008));
    } else if (look.lamps === 'strip') {
      for (const k of [0, 1]) lamps.push(box(0.17, 0.095, 0.05, s * (nx * 0.98 - k * 0.2), noseY - 0.05, front - 0.012));
      tails.push(box(0.52, 0.1, 0.04, s * 0.46, 0.74, back + 0.01));
    } else {
      lamps.push(box(0.36, 0.035, 0.1, s * (nx + 0.04), noseY + 0.0, front - 0.1, 0, s * 0.42, s * -0.1));
      tails.push(box(0.6, 0.028, 0.04, s * 0.42, 0.74, back + 0.008, 0, 0, s * -0.05), box(0.2, 0.028, 0.04, s * 0.6, 0.68, back + 0.008));
    }
  }
  body.add(loader(lamps, mats.lamp), loader(tails, mats.tail));
  body.add(loader([-1, 1].map((s) => new THREE.CylinderGeometry(0.045, 0.045, 0.16, 16, 1, true).rotateX(Math.PI / 2).translate(s * 0.3, look.sill + 0.14, back - 0.03)), mats.metal));

  if (!ghost) {
    // Door numbers and plates, laid just over the skin.
    const tex = doorArt(paint, number);
    own.push(tex);
    const decal = std({ map: tex, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const doors = [1, -1].map((s) => {
      const grid = [];
      for (let j = 0; j <= 6; j++) {
        const r = [];
        for (let i = 0; i <= 10; i++) {
          const z = mid + (i / 10 - 0.5) * reach * 0.94;
          const [x, y] = skin(z, j);
          r.push([s * (x + 0.006), y, z]);
        }
        grid.push(r);
      }
      return sheet(grid, { uv: (p, a, b) => [s > 0 ? 1 - b / 10 : b / 10, a / 6], flip: s < 0 });
    });
    body.add(loader(doors, decal));
    const plate = picture(256, 96, (c) => {
      c.fillStyle = '#f7f5ec';
      c.fillRect(0, 0, 256, 96);
      c.strokeStyle = '#14171c';
      c.lineWidth = 6;
      c.strokeRect(6, 6, 244, 84);
      c.fillStyle = '#14171c';
      c.font = `800 62px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`PBL ${number}0${number}`, 128, 54);
    });
    own.push(plate);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.14), std({ map: plate, roughness: 0.5 }));
    p.rotation.y = Math.PI;
    p.position.set(0, 0.52, back - 0.006);
    body.add(p);
  }

  const wheels = [];
  for (const [i, z] of look.axles.entries()) {
    for (const s of [-1, 1]) {
      const hub = new THREE.Group();
      hub.position.set(s * (w(z) - 0.085), RADIUS, z);
      const spin = wheel(mats);
      hub.add(spin);
      root.add(hub);
      wheels.push({ hub, spin, front: i === 1 });
    }
  }

  // Boost flames.
  const flame = new THREE.Group();
  if (!ghost) {
    const fm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.6, 5), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
    flame.add(loader([-1, 1].map((s) => new THREE.ConeGeometry(0.055, 0.8, 12, 1, true).rotateX(-Math.PI / 2).translate(s * 0.3, 0, -0.4)), fm));
    flame.position.set(0, look.sill + 0.14, back - 0.08);
    body.add(flame);
  }
  const inside = ghost ? null : cockpit(look, mats, own);
  if (inside) {
    // Headlining: the inner face of the roof and pillars.
    mats.lining = std({ color: '#6a6660', roughness: 0.95, side: THREE.BackSide });
    inside.group.add(new THREE.Mesh(cabin.geometry, mats.lining));
    body.add(inside.group);
  }

  return {
    root, body, look, eye: inside?.eye, back,
    /** Which parts show depends on whether the camera sits inside. */
    sit(on) {
      if (!inside) return;
      inside.group.visible = on;
      glass.visible = !on;
      lid.visible = !on;
    },
    /** pose: x, y, z, yaw and the rest of a car's state. */
    pose(c, { gear, rev } = { gear: 1, rev: 0 }) {
      root.position.set(c.x, c.y, c.z);
      root.rotation.set(-(c.pitch || 0), c.yaw, -(c.roll || 0), 'YXZ');
      const sq = c.squash || 0;
      body.position.y = -sq * 0.09;
      body.rotation.set(-(c.dive || 0) - sq * 0.03, 0, -(c.lean || 0));
      const turn = -(c.steer || 0) * 0.42 - (c.drift ? (c.slip || 0) * -0.6 : 0);
      for (const { hub, spin, front: f } of wheels) {
        if (f) hub.rotation.y = Math.max(-0.6, Math.min(0.6, turn));
        spin.rotation.x = c.spin || 0;
      }
      if (ghost) return;
      mats.tail.emissiveIntensity = c.controls?.brake ? 4 : 0.9;
      flame.visible = c.boost > 0;
      if (flame.visible) flame.scale.setScalar(0.75 + Math.random() * 0.5);
      if (inside) {
        const dial = (n, k) => (inside.needles[n].rotation.z = Math.PI * (-0.75 + 1.5 * Math.min(1, Math.max(0, k))));
        dial(0, 0.08 + rev * 0.84);
        dial(1, (Math.abs(c.speed || 0) * 3.6) / 280);
        inside.steer((c.steer || 0) * 1.05);
      }
      return gear;
    },
    dispose() {
      root.removeFromParent();
      root.traverse((o) => o.geometry?.dispose());
      for (const m of Object.values(mats)) m.dispose();
      for (const t of own) t.dispose();
    },
  };
}
