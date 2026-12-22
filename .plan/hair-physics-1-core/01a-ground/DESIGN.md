# 01a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`docs/hair-physics/spike/sdf.js` works (176 ms for the bust); `shot.mjs` has no throttling.

## Interfaces

`meshSdf(geometry, cell = 0.8)` -> `(x, y, z, out?) => cm`; `out[0..2]` receives the unit gradient; 9 outside the grid (4 cm around the mesh).
`shot.mjs --throttle <n>`; `tools/compare.mjs <before> <after>` prints the share of changed pixels per file name.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/sdf.js` | new, port of the spike | R01 |
| `.plan/hair-cards/tools/shot.mjs` | `--throttle` | R02 |
| `tools/compare.mjs` | new | - |

## Approach

DESIGN 7: exact distances around triangles, eight sweeps twice, sign from welded angle-weighted normals, open edge = outside.

## Likely blockers

none
