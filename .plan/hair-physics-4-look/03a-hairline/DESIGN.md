# 03a DESIGN

Completed in Stage A, 2026-12-24.

## Faults found, before the change

| style | hairline before |
|---|---|
| `long-waves`, `long-straight`, `lob-bangs` | clean cut like a cap, bright notch where the parting meets the forehead; `long-waves` also stripes of skin (its outermost card had the tile "streaks") |
| `long-curls` | the same, and a row of roots at the temple that all begin in one line |
| `pixie`, `curtains` | the front lock hides the hairline, but skin gleams between the lock and its shadow: the lock seems to float |
| `wavy-bob` | fringe hides the hairline: no fault there; its crown shows glossy patches |
| `short-curly` | bare skin between the first curls and the paint |
| `side-part`, `quiff`, `slick-back`, `crop` | stubble at the temples lies on bare skin outside the paint like pepper; a row of hard shards in front of the first three |
| `man-bun` | the paint ends in a blurred band in front of the first hair |
| `ponytail`, `low-bun`, `braid` | good; paint a little too far in front of the hair |
| `buzz`, `afro-fade` | good: the paint already began outside the hairline (`cap: [-0.4, 0.35]`), the stubble ends in it |

**Why the paint was angular.** `createCap()` left out every triangle of the head with a corner outside the hairline, so the paint ended along the edges of triangles 0.6 to
1.2 cm long, and one opacity per corner of such triangles makes a polygon of any curve. Data cannot help: with a `cap` that starts outside there was no triangle to paint.

## Interfaces and files

| path | change | requirement |
|---|---|---|
| `src/hair/index.js` | `createCap`: triangles up to 0.6 cm outside of the hairline, each split into four; `paintCap`: `cap` may give other distances for the sides, and closes the notch of a parting | R08, R07 |
| `src/hair/guides.js` | `partingLine` exported for it | R07 |
| `src/hair/styles.js` | shared layer `EDGE`, `cap` of every style, `thin` and `randomness` of front layers, `HAIRLINE` denser | R07, R08 |

`cap: [from, to, fromSide, toSide]`: cm inside the hairline between which the paint fades in, the last two from the temples to the nape. Default `[-0.35, 0.6]`: a tone under the
first locks, so that they grow out of the skin. With stubble at the sides `[-0.4, 0.35]` there.

## What was learned

- The first thing that makes hair look real is the tone of the skin under its edge, not more hair: paint alone made `long-straight`, `pixie` and `curtains` right.
- Short hairs in front help where hair is combed back or away from the hairline (`side-part`, `quiff`, `slick-back`, tied styles, `long-curls`). Where a lock lies along the
  hairline they look like lashes, stitches or a trim of fur, at every density and angle that was tried.
- Lowering `density` or raising `thin` of a front layer moves other strands as well (they push each other): check the motion again.
