# 05a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

- Cards carry `uv`, `strand`, `shade` and `normal` (03a). Solid mode is lit.
- `public/baseColor_1.png` is 2048 x 1024 RGBA, `public/normal_1.jpg` matches it. Roots are at the bottom of the image, so
  with three's default flipY the atlas V grows from root to tip.
- The chunk `alphatest_fragment` applies `smoothstep(alphaTest, alphaTest + fwidth(a), a)` under alphaToCoverage.

## Interfaces

```js
TILES                                  // name -> [x, y, width, height] in pixels of a 2048 x 1024 image, y from the top
loadAtlas(url, normalUrl) -> Promise<{ map, normalMap, source }>
createHairMaterial({ map, normalMap }) -> ShaderMaterial   // uniforms rootColor, tipColor, alphaTest, ...
createHairDepthMaterial(map) -> MeshDepthMaterial          // map.channel = 1
```

Measured tiles (coverage is the share of opaque pixels):

| tile | x | y | w | h | coverage | content |
|---|---|---|---|---|---|---|
| stubble | 40 | 400 | 210 | 200 | sparse | short separate hairs |
| tuftA | 28 | 630 | 120 | 376 | | small tuft |
| tuftB | 194 | 600 | 116 | 402 | | thin tuft |
| loose | 326 | 104 | 214 | 900 | 0.15 | sparse, wavy |
| wavy | 556 | 74 | 192 | 930 | 0.27 | wavy |
| single | 754 | 534 | 60 | 460 | 0.09 | one or two hairs |
| strands | 822 | 72 | 106 | 926 | 0.18 | few long strands |
| wedge | 938 | 46 | 164 | 960 | 0.26 | wide root, narrow tip |
| split | 1116 | 22 | 214 | 984 | 0.23 | wide root, split tip |
| streaks | 1352 | 22 | 246 | 986 | 0.47 | dense with gaps |
| lock | 1610 | 38 | 174 | 968 | 0.49 | dense lock |
| dense | 1808 | 22 | 214 | 984 | 0.69 | densest |

### Layer tiles

| layer | tiles | card width (cm) |
|---|---|---|
| scalp | dense (twice), lock, streaks | 1.7 |
| crown | streaks, lock, wavy | 1.3 |
| hairline | wavy (twice), loose, streaks: sparse, so the edge is made of strands | 0.6 |
| flyaways | single, strands, loose | 0.8 |
| tail | dense (twice), lock (twice), streaks, split | 2.1 |
| strays | single, strands, loose | 1.6 |
| wrap | dense, lock | 0.7 |
| wisps, nape | loose, wavy, tuftB; strands, tuftB | 1; 0.7 |

Settled while tuning, all in `src/hair/material.js` and `cards.js`:

- Every strand starts at its own distance from the root (up to 0.5 cm), otherwise cards end in a straight edge.
- The shadow lookup is moved 0.7 cm out of the hair, otherwise cards lying on each other turn black.
- Occlusion starts looking about 2 cm away from a strand, otherwise its own lock darkens it in patches.
- `round` per layer: combed hair needs flat normals (0.1), locks need round ones (0.55).

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/atlas.js` | tile table, `loadAtlas` | R19 |
| `src/hair/cards.js` | `uv1` from the tile, occlusion | R19, R29 |
| `src/hair/material.js` | hair, depth and cap materials | R16, R17, R18, R29 |
| `src/hair/index.js` | textured mode, cap mesh | R14, R29 |
| `src/hair/main.js` | `atlas` parameter, shadows | R14 |

## Approach

1. `uv1` places a card in its tile, mirrored at random. `uv` stays untouched (D-10).
2. The shader includes three's light chunks and defines its own `RE_Direct`, as the stock Phong shader does. All light types
   and shadows then work without copying engine code.
3. Direct light: wrapped diffuse on the bent normal, plus two shifted Kajiya-Kay lobes along `strand` (a sharp one near the
   light colour, a wide one tinted by the hair). Shift them by atlas brightness to break the band up.
4. Colour: atlas brightness times the gradient from root to tip colour, varied per card. Occlusion darkens hair that lies
   deep below the outer surface of the hairstyle.
5. Alpha: raise it with the mip level, then use the engine's alpha test chunk.
6. Cap: scalp triangles lifted slightly, root colour, vertex alpha from the hairline distance; an ordinary blended
   material is fine for this single layer.
7. Shadows: the key light only, with a depth material that reads the atlas through `uv1`.

Rejected: blending (HARNESS.md); patching MeshPhysicalMaterial (the brief asks for a ShaderMaterial).

## Likely blockers

- Hair looks flat: check bent normals and occlusion, then the highlight. Do not add cards first.
- Edges shimmer or look noisy: check that the canvas is opaque and multisampled before touching the shader.
