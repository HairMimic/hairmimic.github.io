# 01a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`cards.js`: `chooseSections()` marks samples as rows once the strand has turned by `tolerance` (6 / 14 / 30 degrees for hero / mid / far) or run on by
`spacing`. `writeCard()` carries the width axis along and pulls it to face outwards at every row. `index.js` `build()` calls it for three levels.

## Interfaces

`onCurve(block, g, at, place, direction)` in `cards.js`: a place on the smooth curve of a guide. `buildCards(blocks, { error, tolerance, spacing, keep, widthScale })`:
`error` = cm a card may leave its curve. `ease(block, field)` in `guides.js` adds `block.curve`. New layer field `kink`: degrees between two rows, for tight coils.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/cards.js` | refine(), chooseSections(), width axis | R01, R02 |
| `src/hair/index.js` | refine once per rebuild; `error` in DETAIL | R01 |

## Approach

Triangles of the finest level, worst of woman, man and bust (limit 90,000 for the first three, else 60,000):

| | before | refined 3 times, 0.05 cm, 20° | rows anywhere, hidden hair counts 0.4, 0.03 cm, 18° (chosen) |
|---|---|---|---|
| `long-waves` | 80,356 | 131,250 | 85,432 |
| `long-curls` | 89,336 | 113,958 | 68,394 |
| `long-straight` | 76,416 | 83,374 | 62,088 |
| `low-bun` | 54,732 | 80,870 | 57,924 |
| `wavy-bob` | 57,396 | 77,328 | 57,502 |
| `short-curly` | 56,896 | 89,500 | 57,736 (22°) |
| `afro-fade` | 50,818 | 100,156 | 59,372 (36°) |
| all others, most | 60,222 | 67,642 | 51,888 |

1. A card follows a centripetal Catmull-Rom curve through the points of its guide. Nothing is refined: the curve is measured at 4 places per piece (length, turn),
   and a row goes exactly where a limit is reached. An arc leaves its chord by length x turn / 8.
2. Length and turn of hidden hair (openness under 0.4 to 0.8) count 0.4: half of all long hair is hidden.
3. The patch at the shoulder: 61 of 1,639 guides of `long-waves` double back there by over 100° between two points, up to 178°, because hair on the inside of a bending
   lock folds back when it is draped. `ease()` straightens that for drawing only. Strand and outward direction are almost never parallel (0 to 4% of the points):
   the suspect of DESIGN 15.1 was the wrong one.
Rejected: refining whole blocks (rows snap to points, 12 to 25% more triangles, 8 to 28 ms); cards lying flat on the shoulder (torn where hair comes down on it, a mosaic
on top of it); narrower cards in tight bends (the fold stays); pulling the width axis by centimetres (lags in plait and bun).

## Likely blockers

- `long-waves` on the man, `afro-fade`: over the limit at 20 degrees already. Use the levers.
- More rows, more rows inside the hand: look at `card rows inside the hand` in the checks.
