# 05b DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`loadAtlas` and `TILES` exist (05a). A missing image leaves the hair without a texture.

## Interfaces

```js
makeAtlas(seed) -> { map, normalMap, source: "procedural" }
```

Per tile, a recipe: number of strands, strand width, waviness, how much the tips converge, length spread.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/atlas.js` | `makeAtlas`, fallback in `loadAtlas` | R20 |
| `src/hair/main.js` | `atlas=procedural` | R20 |

## Approach

Draw every strand as a tapering polyline from the bottom of its tile to near the top: once on the colour canvas with a
random brightness, once on the normal canvas as a left and a right half with opposite tilt. Fill the transparent part of
the colour canvas with hair colour so that mip levels do not pick up black.

Rejected: a height map with a Sobel pass (drawing two halves gives the same normals without reading pixels back).

## Likely blockers

none
