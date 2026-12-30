import * as THREE from 'three';
import { Kit } from './shapes.js';

/** Pandesal: bread-coloured, one floppy ear up. Faces +z. */
export function makeDog() {
  const FUR = '#d9a05b';
  const CREAM = '#fff1d8';
  const BROWN = '#8a5230';
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.3;
  root.add(body);
  const part = (parent, x, y, z, make) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const k = new Kit();
    make(k);
    g.add(k.build());
    parent.add(g);
    return g;
  };
  part(body, 0, 0, 0, (k) => k.pill(0.125, 0.25, FUR, 0, 0, 0, { rot: [Math.PI / 2, 0, 0], mat: 'cloth' }).ball(0.1, CREAM, 0, -0.035, 0.13, { scale: [0.9, 0.95, 1.1], mat: 'cloth' }));
  const head = part(body, 0, 0.14, 0.24, (k) => {
    k.ball(0.145, FUR, 0, 0.06, 0.02, { mat: 'cloth' }).ball(0.075, CREAM, 0, 0.02, 0.14, { scale: [1, 0.8, 1.1], mat: 'cloth' }).ball(0.028, '#231b28', 0, 0.05, 0.22, { mat: 'shiny', seg: 12 });
    for (const s of [-1, 1]) k.ball(0.02, '#1b1822', s * 0.058, 0.095, 0.145, { mat: 'shiny', seg: 10 }).ball(0.007, '#ffffff', s * 0.058 + 0.006, 0.103, 0.163, { mat: 'glow', seg: 6 });
    k.ball(0.065, BROWN, 0.135, 0.07, -0.01, { scale: [0.45, 1.3, 0.8], rot: [0, 0, 0.3], mat: 'cloth' }).ball(0.065, BROWN, -0.11, 0.18, -0.01, { scale: [0.7, 1.2, 0.45], rot: [0, 0, 0.45], mat: 'cloth' });
    k.ring(0.105, 0.016, '#e4432f', 0, -0.055, -0.01, { rot: [1.25, 0, 0] }).ball(0.024, '#ffb81f', 0, -0.1, 0.095, { mat: 'shiny', seg: 10 });
  });
  const tongue = part(head, 0, -0.035, 0.19, (k) => k.ball(0.028, '#f0808c', 0, 0, 0, { scale: [0.8, 0.35, 1.4], seg: 10 }));
  const tail = part(body, 0, 0.06, -0.24, (k) => k.pill(0.03, 0.17, FUR, 0, 0.1, -0.03, { rot: [-0.35, 0, 0], mat: 'cloth' }));
  const legs = [[0.075, 0.15], [-0.075, 0.15], [0.075, -0.15], [-0.075, -0.15]].map(([x, z]) => part(body, x, -0.07, z, (k) => k.pill(0.036, 0.13, FUR, 0, -0.09, 0, { mat: 'cloth' }).ball(0.044, CREAM, 0, -0.19, 0.012, { scale: [1, 0.7, 1.25], seg: 12, mat: 'cloth' })));
  let sit = 0;

  function update(d, dt, t) {
    root.position.set(d.x, d.y, d.z);
    root.rotation.y = d.yaw;
    const rest = !d.speed && d.mode !== 'eat';
    sit += ((rest ? 1 : 0) - sit) * (1 - Math.exp(-dt * 8));
    const s = Math.sin(d.stride * Math.PI * 2);
    const go = d.speed ? 0.7 : 0;
    legs[0].rotation.x = s * go - sit * 0.1;
    legs[1].rotation.x = -s * go - sit * 0.1;
    legs[2].rotation.x = -s * go - sit * 1.1;
    legs[3].rotation.x = s * go - sit * 1.1;
    body.rotation.x = -sit * 0.42;
    body.position.y = 0.3 + Math.abs(s) * go * 0.04 - sit * 0.035;
    tail.rotation.z = Math.sin(t * (d.happy ? 22 : 7)) * (d.happy ? 0.8 : 0.3);
    head.rotation.x = d.mode === 'eat' && !d.speed ? 0.85 + Math.sin(t * 9) * 0.12 : sit * 0.36 + Math.sin(t * 1.4) * 0.05;
    head.rotation.z = d.happy ? Math.sin(t * 3) * 0.2 : 0;
    tongue.visible = d.happy > 0 || d.speed > 3;
  }
  const mouth = new THREE.Vector3();
  return { root, update, mouth: () => head.localToWorld(mouth.set(0, -0.03, 0.26)) };
}
