# 09a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

Hair is static. `uv1` already holds atlas coordinates, which glTF supports as `TEXCOORD_1`.

## Interfaces

```js
hairMaterial.uniforms.wind.value     // cm of tip travel, default 0
hairMaterial.uniforms.time.value     // seconds, advanced by the page only when wind > 0
exportHair(system) -> Promise<ArrayBuffer>   // GLB: hero cards, cap; alphaMode MASK
```

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/material.js` | sway in the hair and depth vertex shaders | R32 |
| `src/hair/export.js` | `exportHair` | R33 |
| `src/hair/gui.js`, `src/hair/main.js` | wind slider, export button | R32, R33 |

## Approach

1. Sway: sine waves over position and time, times wind, times how loose a point is. Looseness is the square of U, scaled by
   the length of the strand (full at 30 cm), and zero for hair held at both ends (`gather`, `wrap`); it is the fourth
   number of the `shade` attribute.
2. Export: hero geometry with atlas coordinates on the first UV set and (length, width) on the second, a grey atlas, and
   the root-to-tip colour times occlusion in the vertex colours, written by three's GLTFExporter. Hair colour can then be
   changed in the engine.

Rejected: spring bones (out of scope); exporting the custom shader (glTF has no such thing).

## Likely blockers

none
