# 04a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`material.js` sways vertices with `swayed()` and `shade.w`; `chooseSections()` adds rows only where the styled curve bends.

## Interfaces

`createFollow()` -> strand texture, uniforms, `followStrands(material)`, `upload(solver)`, `setHand(capsules, side, flat)`.
Attributes: `core` vec3, `bind` vec3 (particle, second particle, weight); `shade.w` = how far the hand may push.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/follow.js` | new, port | R06, R08 |
| `src/hair/material.js` | chunk instead of `swayed()` | R06 |
| `src/hair/cards.js` | `core`, `bind`, `shade.w`, rows | R07, R08 |
| `src/hair/index.js` | solid and curves follow | R06 |
| `src/hair/check.js` | part `sway` goes | R06 |

## Approach

DESIGN 6. `bind.x < 0` leaves a row where it is, so hair without physics runs through the same shader unchanged.

## Likely blockers

none
