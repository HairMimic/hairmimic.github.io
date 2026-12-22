# 02a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`growGuides()` runs path, trim, clumps, `bend()`, `settle()`; nothing keeps the line before `bend()`. `fall()` leaves from the crown in all directions.

## Interfaces

`createStrands(blocks, { spacing })` -> `{ strands: [{ p, thick, shape, hold, spring }], of: [Int32Array per block] }`; fills `block.bind` (one float per guide sample, -1 = not simulated).
Layer fields: `shape`, `hold` ([root, tip] in Hz), `spacing` (cm), `spring` (Hz, 0 = keeps its length), `thick` (cm), `parting` (degrees from the crown towards the forehead). Flat: `stiffness`, `hold`.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/guides.js` | `line`, parting, outward pass | R03, R14 |
| `src/hair/strands.js` | new | R03 |
| `src/hair/styles.js` | physics fields, `long-waves` | R04, R14 |
| `src/hair/index.js` | outward pass before `occlude()` | R14 |

## Approach

Resample the centre's `line` evenly (DESIGN 5.2). Bind each guide sample to the nearest point of its strand, never going backwards along it.
Parting: the point hair flows away from slides along a line from the crown forwards, to the point nearest the root.

## Likely blockers

- Hair over the face: more `sweep`, parting, or hold hair off the face while growing.
- Beard: hair must pass beside the neck, not under the chin.
