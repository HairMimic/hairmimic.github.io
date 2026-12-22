# 03a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`docs/hair-physics/spike/solver.js`: works, with global settings, arrays per frame, no springiness, no torso.

## Interfaces

`createSolver(strands, sdf, params)` -> `{ count, start, x, y, v, q, L, step(n, h, drive), rotations(), reset(), rebase(), ... }`.
`drive`: head motion per frame, capsules at start and end of the frame, side, flat, wind, torso. All in hair space.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/solver.js` | new | R05 |
| `tools/bench.js` | solver bench in the page, compares with the spike | - |

## Approach

Port first and prove equality, then add one [new] thing at a time: per-strand settings, springiness, resets, torso.

## Likely blockers

- The port is slower than the spike: closures and property reads in hot loops; read settings into locals.
