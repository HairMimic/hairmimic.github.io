# 03a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`wavy-bob` (layer `LOCKS`) and `ponytail` in `src/hair/styles.js`; ways `gather`, `tail`, `wrap` around `style.tie` in `src/hair/guides.js`. `TIED` in `src/hair/cards.js` lists ways that are held at both ends.

## Interfaces

`PATHS.bun(layer, field, style, block)` in `src/hair/guides.js`, roots at the tie like `tail` and `wrap`; uses `style.tie` (`radius` = where hair comes out, `bulge` = radius of the bun).

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/styles.js` | the styles of this module | S-07 |
| `src/hair/guides.js` | path `bun` | S-05 |
| `src/hair/cards.js` | `bun` is held at both ends | S-05 |

## Approach

1. Features from reference photos (stage A, below). 2. Layers from the inside out: what covers the scalp first, then the shape, then loose hair.
3. Sheet from all sides, then curves mode where hair runs the wrong way. 4. Motion and gesture. 5. Checks and budget.

### References and features

| style | 1 | 2 | 3 | looked at (2026-12-23) |
|---|---|---|---|---|
| pixie | long fringe swept from a parting on one side across the forehead to the other brow | ears free, a pointed lock in front of them, nape short and close to the neck | smooth round volume at the back of the head | https://www.hairfinder.com/try-out-hairstyles/0141-sophisticated-pixie-cut.htm |
| low-bun | round knot at the nape, about as large as a fist, with strands that wind around it | hair drawn back loosely over the tops of the ears | thin loose strands beside the face down to the chin | https://www.thetrendspotter.net/hairstyles-and-haircuts-for-women/ (Messy Low Bun) |
| wavy-bob | ends at the jaw, the neck is free all around | loose S-bends, widest at the jaw | fringe or front locks that frame the face | https://www.thetrendspotter.net/wavy-hair/ (Wavy Bob), https://www.thetrendspotter.net/hairstyles-and-haircuts-for-women/ (Short Wavy Bob) |
| ponytail | tied high at the back, hair drawn to it tight and smooth | a strand wound around the tie | long wavy tail down to between the shoulder blades | https://www.thetrendspotter.net/hairstyles-and-haircuts-for-women/ (Sleek Ponytail) |

## Likely blockers

- A bun close to the nape touches neck and collar when the head goes back: place the tie so that it clears them.
- A gathered layer that runs down to the nape crosses the ears: look from the side.
