import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Scans, characters and animation, all CC0 or MIT. See public/hollowstag/CREDITS.md.
const BASE = `${import.meta.env.BASE_URL}hollowstag/`;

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
  const tex = (name, { color = false, repeat = true } = {}) =>
    track(images.loadAsync(`${BASE}${name}.webp`).then((t) => {
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    }));
  const set = async (name) => {
    const [map, normalMap, arm] = await Promise.all([tex(`${name}_diff`, { color: true }), tex(`${name}_nor`), tex(`${name}_arm`)]);
    return { map, normalMap, roughnessMap: arm };
  };
  const [ranger, anims, forest, light, backdrop, needles, moss, leaves, bark, rust, cloth] = await Promise.all([
    track(gltf.loadAsync(`${BASE}ranger.glb`)), track(gltf.loadAsync(`${BASE}anims.glb`)), track(gltf.loadAsync(`${BASE}forest.glb`)),
    track(new HDRLoader().loadAsync(`${BASE}light.hdr`)), tex('backdrop', { color: true }), tex('needles', { color: true, repeat: false }),
    set('moss'), set('leaves'), set('bark'), set('rust'), set('cloth'),
  ]);
  light.mapping = THREE.EquirectangularReflectionMapping;
  return { ranger, anims, forest, light, backdrop, needles, moss, leaves, bark, rust, cloth };
}
