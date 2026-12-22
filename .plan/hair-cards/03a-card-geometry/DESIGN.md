# 03a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`growGuides` returns blocks with positions and outward normals per sample (02a). Only lines are drawn.

## Interfaces

```js
buildCards(blocks, { tolerance, keep, widthScale }, geometry?) -> BufferGeometry
```

| attribute | content |
|---|---|
| `position`, `normal` | ribbon vertex; normal bent outwards at the two edges |
| `uv` | U = length 0 to 1 from root to tip, V = width 0 to 1 |
| `uv1` | atlas coordinates (05a) |
| `strand` | unit direction root to tip |
| `shade` | occlusion 0 to 1, random 0 to 1 |
| `color` | debug colour of the layer and cluster |

Layer fields used: `width` (cm), `taper` (width at root, middle, tip), `twist` (turns root to tip), `roll` (random tilt).

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/cards.js` | `buildCards` | R09, R10, R11 |
| `src/hair/index.js` | solid mode | R13 |
| `src/hair/check.js` | part `cards` | R09, R11 |

## Approach

1. Walk each guide and keep a sample when the direction has turned by more than `tolerance` since the last kept one;
   always keep the first and last.
2. Width axis: carry the previous axis along the strand, then pull it towards `strand x outward normal`; where those two
   are parallel the carried axis stands. Apply roll and twist around the strand.
3. Write two vertices per section and two triangles per span into typed arrays.

Rejected: PlaneGeometry per card (D-08); Frenet frames (HARNESS.md); three vertices across (bent normals give the
rounded look for two thirds of the vertices).

## Likely blockers

- The width axis is undefined where the strand is parallel to the outward normal: carry the previous axis forward.
