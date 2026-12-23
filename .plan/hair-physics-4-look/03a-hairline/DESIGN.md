# 03a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`HAIRLINE` in `styles.js` is a layer of short `gather` hair for tied styles; loose styles have none. `paintCap()` in `index.js` sets one opacity per vertex of the head's
triangles inside the hairline; `material.js` eases it per pixel.

## Interfaces

Layers and `cap` in `styles.js` only. If the edge needs code, it stays inside `createCap()` and `paintCap()`.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/styles.js` | shared layer, cap, thin, fade | R07, R08 |
| `src/hair/index.js` | only if data cannot smooth the paint's edge | R08 |

## Approach

1. Look at every style first and write the faults down here.
2. The edge of the paint, then the shared layer on `long-waves`, then one group after the other.
3. Traps (DESIGN 15.5): a thinned hairline on a buzz cut bares the paint; sparse stubble looks like pepper; long tufts on tiny cards are dark blobs; a wide `cap`
   fade shows skin at a parting.

## Likely blockers

- Triangles: `ponytail` has 59,190 of 60,000, `crop` 58,960 on the man.
