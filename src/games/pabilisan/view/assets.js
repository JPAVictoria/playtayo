import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Sky and ground scans (CC0) and pines (MIT). See public/pabilisan/CREDITS.md.
const BASE = `${import.meta.env.BASE_URL}pabilisan/`;

/** Loads everything. onProgress gets 0..1. */
export async function loadAssets(onProgress) {
  const images = new THREE.TextureLoader();
  let done = 0;
  const names = { sky: 1, asphalt: 1, asphalt_nor: 0, rock: 1, rock_nor: 0, grass: 1, sand: 1, needles: 1 };
  const total = Object.keys(names).length + 1;
  const tick = (v) => {
    onProgress(++done / total);
    return v;
  };
  const out = {};
  const jobs = Object.entries(names).map(async ([name, color]) => {
    const t = await images.loadAsync(`${BASE}${name}.webp`);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    if (name !== 'needles') t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (name === 'sky') {
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
    } else t.anisotropy = 8;
    out[name] = tick(t);
  });
  jobs.push(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${BASE}nature.glb`).then((g) => {
    out.nature = {};
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      // Undo the packing so instances can share plain geometry.
      const geo = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(o.geometry.attributes)) {
        const f = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j);
        geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
      }
      geo.setIndex(o.geometry.index);
      geo.applyMatrix4(o.matrixWorld);
      out.nature[o.name] = geo;
      if (o.parent?.name && !out.nature[o.parent.name]) out.nature[o.parent.name] = geo;
      o.geometry.dispose();
    });
    tick();
  }));
  await Promise.all(jobs);
  return out;
}
