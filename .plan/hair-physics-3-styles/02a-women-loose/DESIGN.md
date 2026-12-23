# 02a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`long-waves` and the shared layer `LOOSE` in `src/hair/styles.js`; `parting: 100`, `hang: 0`; draped onto the shoulders before it is shown.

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
| long-straight | strands run straight and parallel, with one broad band of shine around the head | parting off the centre; the larger side falls past the cheek, nothing hangs across the face | close to the head without volume at the sides, blunt ends at the chest | https://www.thetrendspotter.net/hairstyles-and-haircuts-for-women/ (Sleek And Straight), https://www.thetrendspotter.net/deep-side-part-hairstyles/ |
| long-curls | separate spiral locks, about finger thick, each of them can be followed | silhouette gets wider from the temples to the shoulders | flat and smooth at the parting, loose ends around the outline | https://www.hairfinder.com/hairlookbook/073-voluminous-curly-hair.htm |
| lob-bangs | ends in one line at the collarbone, bent a little | curtain fringe: parted over the forehead, swept to both sides down to the cheekbones, so that a triangle of forehead stays free | smooth and light, moderate volume, no long hair on the back | https://www.thetrendspotter.net/long-bob-hairstyles/, https://www.thetrendspotter.net/hairstyles-with-bangs/ |
| long-waves | centre parting as a thin line | S-waves from the height of the eyes down, side by side | falls over both shoulders to the chest | https://www.thetrendspotter.net/wavy-hair/ (Long Wavy Hairstyles) |

## Likely blockers

- Cards of straight hair look like flat strips: more, narrower cards, little roll, tiles `dense` and `lock`.
- Ringlets cost triangles: count before adding.
