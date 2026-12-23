# 04a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`short-curly` and `afro-fade` (layers `COILS`, `STUBBLE`) in `src/hair/styles.js`; two stubble layers and a third number in `cap` make the fade by hand.

## Interfaces

None: styles use the fields of [01a-tools/DESIGN.md](../01a-tools/DESIGN.md).

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/styles.js` | the styles of this module | S-07 |

## Approach

1. Features from reference photos (stage A, below). 2. Layers from the inside out: what covers the scalp first, then the shape, then loose hair.
3. Sheet from all sides, then curves mode where hair runs the wrong way. 4. Motion and gesture. 5. Checks and budget.

### References and features

| style | 1 | 2 | 3 | looked at (2026-12-23) |
|---|---|---|---|---|
| buzz | the same very short hair everywhere, the shape of the skull shows | clear, dense hairline at forehead and temples | matt shadow through which the scalp shimmers | https://www.thetrendspotter.net/haircut-types-for-men/ (Buzz Cut), https://www.thetrendspotter.net/popular-mens-haircuts/ (Buzz Cut) |
| crop | top combed forward from the crown in short choppy pieces | short straight fringe that ends high on the forehead | sides and back very short, in clear contrast to the top | https://www.thetrendspotter.net/haircut-types-for-men/ (Caesar Cut), https://www.thetrendspotter.net/popular-mens-haircuts/ (French Crop) |
| side-part | a clear line on one side | from there hair is combed over to the other side with a sheen, the front lifted a little | short tapered sides and nape, ears free | https://www.thetrendspotter.net/popular-mens-haircuts/ (Side Part), https://www.thetrendspotter.net/haircut-types-for-men/ (Comb Over, Ivy League) |
| short-curly | springy coils of 3 to 4 cm everywhere, single curls can be told apart | tousled outline, curls fall onto the forehead | fuller on the top than at the sides | https://www.thetrendspotter.net/popular-mens-haircuts/ (Curly Hair With Fade), https://www.thetrendspotter.net/haircut-types-for-men/ (Curly Fringe) |
| afro-fade | round, dense, matt top of tight coils | fade from full hair to skin around ears and nape | sharp edge at the forehead | https://www.thetrendspotter.net/fade-haircuts-for-black-men/ |

## Likely blockers

- Tuft tiles on cards of a few millimetres turn into dark blobs (hair-cards HARNESS, 02b): stubble tile, cards about as wide as long.
- `buzz` has no strands at all: physics must cope with it, as with afro-fade.
