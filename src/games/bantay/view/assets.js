import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Scanned props and surfaces, the night sky and the body rig, all CC0. See public/bantay/CREDITS.md.
const BASE = `${import.meta.env.BASE_URL}bantay/`;

/** Loads everything. onProgress gets 0..1. */
export async function loadAssets(onProgress) {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const images = new THREE.TextureLoader();
  let done = 0;
  const jobs = [];
  const track = (p) => {
    jobs.push(p);
    p.then(() => onProgress(++done / jobs.length), () => {});
    return p;
  };
  const tex = (name, color = false) =>
    track(images.loadAsync(`${BASE}${name}.webp`).then((t) => {
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    }));
  const set = async (name) => {
    const [map, normalMap, arm] = await Promise.all([tex(`${name}_diff`, true), tex(`${name}_nor`), tex(`${name}_arm`)]);
    return { map, normalMap, arm };
  };
  const [props, body, anims, sky, fabric, asphalt, floor, plate, rust, wall] = await Promise.all([
    track(gltf.loadAsync(`${BASE}props.glb`)), track(gltf.loadAsync(`${BASE}body.glb`)), track(gltf.loadAsync(`${BASE}anims.glb`)), track(new HDRLoader().loadAsync(`${BASE}sky.hdr`)),
    tex('fabric_nor'), set('asphalt'), set('floor'), set('plate'), set('rust'), set('wall'),
  ]);
  // Refracting glass makes Three draw the whole scene again; plain see-through glass will do.
  props.scene.traverse((o) => {
    if (o.material?.transmission > 0) o.material = new THREE.MeshStandardMaterial({ name: o.material.name, color: '#9fb0b8', roughness: 0.08, transparent: true, opacity: 0.25, depthWrite: false });
  });
  // Only the gloves of the arm mesh are used; the rest would sit inside our sleeves.
  body.scene.traverse((o) => {
    if (!o.isSkinnedMesh || !/Arms$/.test(o.name)) return;
    const { index, attributes: { position: p } } = o.geometry;
    const keep = [];
    for (let i = 0; i < index.count; i += 3) {
      const t = [0, 1, 2].map((k) => index.getX(i + k));
      if (t.every((k) => Math.abs(p.getX(k)) > 0.7)) keep.push(...t);
    }
    o.geometry.setIndex(keep);
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  return { props, body, anims, sky, fabric, asphalt, floor, plate, rust, wall };
}

/** One prop from the pack, as { geometry, material } parts with their placement baked in. */
export function propParts(assets, name, only = null) {
  const root = assets.props.scene.getObjectByName(name);
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const out = [];
  root.traverse((o) => {
    if (!o.isMesh || (only && !only(o.name) && !only(o.parent.name))) return;
    // Packed attributes are stored as small integers; open them up before moving points about.
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) {
      const a = o.geometry.attributes[k];
      const f = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c);
      g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
    }
    if (o.geometry.index) g.setIndex(o.geometry.index.clone());
    g.applyMatrix4(back.clone().multiply(o.matrixWorld));
    out.push({ geometry: g, material: o.material, name: o.name });
  });
  return out;
}
