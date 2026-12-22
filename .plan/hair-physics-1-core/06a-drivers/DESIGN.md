# 06a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`spike/drive.js` has `handAt()`, the touch surface for the left side, turn, nod and gusts.

## Interfaces

`motion.js`: `headMotion(name, t, out)`, `gust(t)`. `gesture.js`: `touchSurface(solver, sdf, side)`, `gesture(name, t, surface, hand)` -> joints; `handCapsules(joints, out)`.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/motion.js` | new | R11, R12 |
| `src/hair/gesture.js` | new, from the spike | R13 |
| `src/hair/main.js` | drives the page, draws the hand | R11, R13 |

## Approach

DESIGN 5.12 and 9. Hand measurements come in as data, joints go out, so that plan 2 can put a real hand on them.

## Likely blockers

none
