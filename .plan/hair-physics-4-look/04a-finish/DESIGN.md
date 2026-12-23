# 04a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`check.js` holds the limits of DESIGN 11 in `LIMITS`, `TIMES`, `REBUILD`, `TRIANGLES`; `speed` runs only on request.

## Interfaces

`check("cards")` gets rows and turns, a new part `light` the shares of 15.6, `check("speed")` the frame.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/check.js` | rules of 15.6 | R10 |
| `src/hair/README.md` | what changed for users | R11 |
| `docs/hair-physics/` | DESIGN.md, styles/ | R10, R11 |

## Approach

New rules use the exported functions of `cards.js`, not a copy of their arithmetic.

## Likely blockers

- none
