# 05a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`split()` in `spike/look.js` cuts cards with a row at every refined sample into ribbons of 0.02 cm: 43 ms for 30,000 strands with the new light, cards 11 to 14 ms.

## Interfaces

A script for the page, like `close.js`, and a driver; nothing in `src/hair`.

## Files to change

| path | change | requirement |
|---|---|---|
| `.plan/hair-physics-4-look/tools/` | bench | R12 |
| `docs/hair-physics/DESIGN.md` | 15.4 with the results | R12 |

## Approach

In the order of DESIGN 15.4: fewer rows (12 to 20), light per vertex, no strands deep inside, fewer with distance. Measure cards and strands in turns in the same run.

## Likely blockers

- Other work on the machine: repeat until cards take what they took before.
