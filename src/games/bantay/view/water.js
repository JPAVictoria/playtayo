import * as THREE from 'three';
import { EDGE } from '../constants.js';

// The flooded ground. The scene is drawn a second time from a camera mirrored under the floor,
// and the floor shows that picture: sharp in puddles, smeared on damp concrete.

export function makeWater(scene, assets) {
  const target = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 });
  const eye = new THREE.PerspectiveCamera();
  const uniforms = { uMirror: { value: target.texture }, uMirrorAt: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uRings: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 99, 0)) }, uFloor2: { value: assets.floor.map } };
  const mat = new THREE.MeshStandardMaterial({ map: assets.asphalt.map, normalMap: assets.asphalt.normalMap, roughnessMap: assets.asphalt.arm, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9) });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      uniform sampler2D uMirror, uFloor2; uniform mat4 uMirrorAt; uniform float uTime; uniform vec4 uRings[8]; varying vec3 vAt;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
      float fbm2(vec2 p) { return n2(p) * 0.55 + n2(p * 2.13 + 7.0) * 0.28 + n2(p * 4.7 + 3.0) * 0.17; }
      float gWet, gDeep;
      // Slope of the water: slow swell, and rings from shots and blasts.
      vec2 ripple(vec2 p) {
        vec2 g = vec2(0.0);
        for (int i = 0; i < 3; i++) { float k = 3.0 + float(i) * 4.3; float a = float(i) * 2.1 + 0.6; vec2 d = vec2(cos(a), sin(a)); g += d * cos(dot(p, d) * k + uTime * (1.1 + float(i) * 0.6) + n2(p * 0.5) * 2.5) * 0.0011; }
        for (int i = 0; i < 8; i++) {
          vec2 d = p - uRings[i].xy; float r = length(d) + 1e-4, a = uRings[i].z;
          float w = (r - a * 2.6) * 7.0;
          g += d / r * sin(w * 2.2) * exp(-w * w * 0.12) * uRings[i].w * exp(-a * 1.9) * 0.09;
        }
        return g;
      }`)
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
        bool inside = abs(vAt.x) < 12.0 && abs(vAt.z) < 9.0;
        if (inside) diffuseColor.rgb = texture2D(uFloor2, vAt.xz * 0.28).rgb * 0.8;
        float puddle = fbm2(vAt.xz * 0.2 + 11.0) + (inside ? 0.03 : 0.0);
        gDeep = smoothstep(0.435, 0.485, puddle);
        gWet = max(gDeep, smoothstep(0.3, 0.46, puddle) * 0.75);
        diffuseColor.rgb *= mix(vec3(0.85), vec3(0.2, 0.215, 0.22), gWet);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, gWet);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        vec2 slope = ripple(vAt.xz);
        vec3 calm = normalize((viewMatrix * vec4(-slope.x, 1.0, -slope.y, 0.0)).xyz);
        vec3 rough0 = normal;
        normal = normalize(mix(normal, calm, gDeep));`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        vec4 mp = uMirrorAt * vec4(vAt, 1.0);
        vec2 muv = mp.xy / mp.w;
        vec3 bump = (vec4(rough0, 0.0) * viewMatrix).xyz;
        float far = length(vViewPosition);
        muv += (slope * gDeep * 1.1 + bump.xz * (1.0 - gDeep) * 0.05) * vec2(1.0, 1.6) / (1.0 + far * 0.05);
        float up = clamp(dot(normalize(vViewPosition), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)), 0.0, 1.0);
        float fres = 0.02 + 0.98 * pow(1.0 - up, 5.0);
        float lod = mix(4.2, 0.6, gDeep);
        vec3 mir = textureLod(uMirror, muv, lod).rgb;
        if (gDeep < 0.99) mir = mix(mir, (textureLod(uMirror, muv + vec2(0.0, 0.02), 4.5).rgb + textureLod(uMirror, muv - vec2(0.0, 0.02), 4.5).rgb) * 0.5, 0.6 * (1.0 - gDeep));
        float k = clamp(fres * 1.35 + 0.05, 0.0, 1.0) * mix(0.0, 1.0, gWet) * mix(0.5, 1.0, gDeep);
        outgoingLight = outgoingLight * (1.0 - k) + mir * k;
        #include <opaque_fragment>`);
  };
  const plane = new THREE.PlaneGeometry(EDGE.x * 2 + 3, EDGE.z * 2 + 3, 1, 1).rotateX(-Math.PI / 2);
  const uv = plane.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, plane.attributes.position.getX(i) * 0.3, plane.attributes.position.getZ(i) * 0.3);
  const floor = new THREE.Mesh(plane, mat);
  floor.receiveShadow = true;
  scene.add(floor);
  // Dark water out past the wall.
  const sea = new THREE.Mesh(new THREE.RingGeometry(37, 260, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#04070b', roughness: 0.25, metalness: 0.4 }));
  sea.position.y = -0.4;
  scene.add(sea);
  let ring = 0;

  return {
    floor, target,
    ripple(x, z, size) {
      uniforms.uRings.value[ring].set(x, z, 0, size);
      ring = (ring + 1) % 8;
    },
    resize(w, h) {
      target.setSize(Math.max(8, Math.round(w)), Math.max(8, Math.round(h)));
    },
    /** Draw the mirrored view. Shadows are drawn here first and shared with the main view. */
    render(renderer, camera, dt, t) {
      uniforms.uTime.value = t;
      for (const r of uniforms.uRings.value) r.z += dt;
      const e = camera.matrixWorld.elements;
      eye.near = camera.near;
      eye.far = camera.far;
      const at = new THREE.Vector3(e[12], -e[13], e[14]);
      eye.position.copy(at);
      eye.up.set(e[4], -e[5], e[6]);
      eye.lookAt(at.x - e[8], at.y + e[9], at.z - e[10]);
      eye.updateMatrixWorld();
      eye.projectionMatrix.copy(camera.projectionMatrix);
      uniforms.uMirrorAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      // Slant the near plane along the water, so nothing below it is drawn.
      const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.01).applyMatrix4(eye.matrixWorldInverse);
      const m = eye.projectionMatrix.elements;
      const q = new THREE.Vector4((Math.sign(p.normal.x) + m[8]) / m[0], (Math.sign(p.normal.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
      const c = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant);
      c.multiplyScalar(2 / c.dot(q));
      m[2] = c.x;
      m[6] = c.y;
      m[10] = c.z + 1;
      m[14] = c.w;
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      floor.visible = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, eye);
      floor.visible = true;
    },
    dispose() {
      target.dispose();
    },
  };
}
