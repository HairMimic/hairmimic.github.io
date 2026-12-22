# 05a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

The page renders all the time and redraws shadows only after a rebuild.

## Interfaces

`createPhysics(system, options)` -> `{ update(dt, drivers), step(seconds, drivers at time t), reset(), stats, tier, dispose() }`; drivers as in DESIGN 4.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/physics.js` | new | R09, R10 |
| `src/hair/index.js` | hooks for strands, drape, cards | R10 |
| `src/hair/main.js` | loop, sleep, slider release | R09, R10 |
| `tools/film.js` | filmstrips from the page | - |

## Approach

DESIGN 5.10 and 5.11. World-space drivers are turned into hair space once per frame that steps; frames without a step keep the old matrices.

## Likely blockers

none
