import * as THREE from 'three';

const cache = new WeakMap();

/** Meshes under a named prop, with their transforms baked in, ready for instancing. */
export function bakedParts(gltf, prop, only = null) {
  const store = cache.get(gltf) ?? cache.set(gltf, new Map()).get(gltf);
  const key = `${prop}/${only}`;
  if (store.has(key)) return store.get(key);
  gltf.scene.updateMatrixWorld(true);
  let node = gltf.scene.getObjectByName(prop);
  if (only) node = node.getObjectByName(only);
  const parts = [];
  // Measured from the named piece itself, so each stands at its own origin.
  const base = new THREE.Matrix4();
  if (only) base.makeTranslation(new THREE.Vector3().setFromMatrixPosition(node.matrixWorld)).invert();
  node.traverse((o) => {
    if (!o.isMesh) return;
    const g = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'uv']) {
      const a = o.geometry.attributes[n];
      if (!a) continue;
      const out = new Float32Array(a.count * a.itemSize); // files store packed integers
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
      g.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize));
    }
    if (o.geometry.index) g.setIndex(o.geometry.index.clone());
    g.applyMatrix4(base.clone().multiply(o.matrixWorld));
    parts.push({ geometry: g, material: o.material });
  });
  if (only) {
    // Stand it on its own centre.
    const box = new THREE.Box3();
    for (const p of parts) box.union(new THREE.Box3().setFromBufferAttribute(p.geometry.attributes.position));
    const c = box.getCenter(new THREE.Vector3());
    for (const p of parts) p.geometry.translate(-c.x, 0, -c.z);
  }
  store.set(key, parts);
  return parts;
}
