# 05a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

Drafts of `quiff` and `slick-back` from 01a in `src/hair/styles.js`.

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
| quiff | the front stands up 3 to 5 cm over the forehead and curves back | height falls off towards the crown | sides short and faded | https://www.thetrendspotter.net/popular-mens-haircuts/ (Side Part With Quiff, Hard Part With Quiff) |
| slick-back | all hair on the top combed back side by side from the hairline, shiny, forehead free | undercut: very short sides with a hard edge against the long hair | little volume, long hair ends on the back of the head above a short nape | https://www.thetrendspotter.net/haircut-types-for-men/ (Slick Back), https://www.thetrendspotter.net/popular-mens-haircuts/ (Slick Back With Skin Fade) |
| curtains | middle parting | two wings fall from it in an arc over the temples and leave a triangle of forehead free | ends at the ears, short nape | https://www.thetrendspotter.net/curtain-haircuts/ |

## Likely blockers

- Hair combed back from the forehead can show the scalp between cards at the front hairline: a dense row of roots there.
- Hair that stands up shows its cards from the side: `round` and `roll` matter more than in hair that lies.
