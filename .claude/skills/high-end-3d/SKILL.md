---
name: high-end-3d
description: Checklist for giving a PlayTayo 3D game the high-end look - high poly, PBR materials, soft shadows, volumetric light, planar reflections, blown-out emissive and volumetric explosions - at a playable frame rate.
disable-model-invocation: true
---

# High-end 3D look

Use only on the game the user names. Leave the other games alone. The worked example is
`src/games/bantay/view/`: read the file named in each row before writing your own. Three.js WebGL
only, no new libraries.

| Wanted | How | Example |
|---|---|---|
| High poly | Bevelled shapes built in code and merged per material, plus scanned CC0 props (Poly Haven) | `shapes.js`, `gun.js`, `soldier.js` |
| PBR materials | Scanned colour, normal and roughness maps; HDR sky as the environment; wear and rust added in the shader | `skins.js`, `world.js` |
| Soft shadows | `PCFShadowMap`, a wide `shadow.radius`, and the shader patched to 11 samples | top of `view.js` |
| Volumetric light | Half-size ray-march over scene depth that reads the real shadow maps, then an edge-aware upsample | `volume.js` |
| Planar reflections | Mirrored camera with a slanted near plane, sampled by a wet-floor shader with ripples | `water.js` |
| Blown emissive | HDR colours above 1 in half-float targets, then bloom, then ACES | `view.js` |
| Volumetric explosions | Ray-marched 3D noise: heat gives light, then cools into lit smoke; add a real point light and sparks | `volume.js`, `effects.js` |

## Frame order
Shadows and mirror, main scene (with depth texture), air and explosions, first-person model in its own
scene with depth cleared, bloom, output.

## What went wrong, so check it first
- **Imported glass with `transmission`** makes Three draw the whole scene again. It cost about 30 ms. Replace it with plain transparent material.
- **Too bright.** Bloom, fog and lamps add up to white. Start with low light and fog values, and raise one at a time.
- **Changing the number of lights** rebuilds every shader. Keep a fixed pool and set intensity to 0.
- **Disposing the last user of a material** also throws its shader away. Keep one hidden copy of each enemy.
- **One huge merged mesh** can't be skipped when off screen. Split the world into cells of about 9 m.
- **Mirror and shadows every frame** are costly. Below High, refresh them on alternate frames; the mirror must keep the matrix it was drawn with.
- **Looking through a gun sight** shows the inside of the tube. Put a depth-only disc at the back lens.
- Reflection ripples: keep the distortion tiny (about 0.001) or walls turn to zigzags.

## Always include
- Low, Medium and High settings, with Medium as the default, and automatic resolution scaling when frames stay slow.
- Full disposal on exit: targets, depth textures, materials, geometry, then `forceContextLoss()`.
- Respect `prefers-reduced-motion` for camera shake.
- A `CREDITS.md` beside the assets.

## Before saying it works
Run it in a real browser. Take screenshots of a bright, a dark and a busy moment and look at them. Time
each pass, then measure frame rate in the busiest fight on every setting. Play to both the win and the
loss screen, and check that only one loop is running.
