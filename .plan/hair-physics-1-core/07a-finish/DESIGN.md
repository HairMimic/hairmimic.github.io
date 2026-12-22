# 07a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

GUI has a single `wind` slider for the old sway; `check.js` runs named parts over all presets.

## Interfaces

`check('physics')` for all simulated presets, `check('physics', style)` for one. URL: `physics`, `tier`, `wind`, `motion`, `hand`.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/gui.js`, `main.js` | folder Physics, URL | R15 |
| `src/hair/check.js` | part `physics` | R16 |
| `src/hair/README.md` | physics section, example | R17 |
| `src/hair/solver.js` | memory | R18 |

## Approach

Limits of DESIGN 11 as one table in `check.js`. Checks pin the tier and use `step()`, so they do not depend on the machine.

## Likely blockers

none
