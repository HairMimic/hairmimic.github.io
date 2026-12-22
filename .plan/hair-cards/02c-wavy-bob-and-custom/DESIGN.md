# 02c DESIGN

Drafted at plan time; completed in Stage A.

## Current state

Same generator as 02b. `resolveStyle` knows presets only.

## Interfaces

```js
generateHair({ style: "custom", length, density, ..., layers: [{ name, path, region, length, ... }] })
```

Errors name the bad value and list the valid ones: unknown style, unknown path, unknown tile, missing `layers`.

Unknown layer fields fail the same way, so a typo cannot be silently ignored. A style survives JSON: the upper end of a
region range may be left out.

### Layers

Measured on the frames at 31, 39, 41 and 45 s: hair stands 3 to 5 cm off the skull, locks are about 1.5 cm wide and bend
into whorls 5 to 6 cm across, and everything ends at one level around the head (chin height). Average colour (86, 60, 44).

| layer | region | length (cm) | lift (cm) | swirl | width | tiles |
|---|---|---|---|---|---|---|
| under | whole scalp | 8, cut 10 below centre | 1.9 | 0.25 | 2 | dense, lock |
| main | azimuth 36 to 180 | 13, cut 8.5 below | 3 | 0.95 | 1.8 | lock, streaks (twice), dense |
| front | azimuth 0 to 50, from 2.5 cm behind the hairline | 10, cut 2.6 above | 3 | 0.7 | 1.8 | as main |
| top | from 2 cm above centre | 9 | 3.5 | 1.1 | 1.2 | split, wavy, streaks |
| fringe | azimuth 0 to 52, first 3.2 cm | 7, cut 2.2 above | 1.9 | 0.35 | 1.1 | wedge, lock, loose |
| strands | from 2.5 cm behind the hairline | 11, cut 9 below | 3.6 | 0.95 | 1.8, lightened | loose, strands, wavy |

Layer fields added for it, all usable by every style: `hug` and `ball` (hair is held to a round volume instead of hanging
or following the neck), `cut` (a haircut ends at a height, not after a length), `sweep` (towards the back), `swirlSize`,
`light` (bleached strands). Every guide also parts at its own point near the crown; one shared point left a bald star.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/styles.js` | preset, custom support, validation | R07, R08 |
| `src/hair/guides.js` | lift profile and swirl, if missing | R07 |
| `src/hair/check.js` | part `custom` | R08 |

## Approach

1. `fall` with a lift that rises quickly from the root gives the volume; noise turns the flow into swirls; clumping forms
   locks; gravity ends the hair at the nape.
2. The fringe is the same path limited to the front, falling over the forehead.
3. `custom` starts from neutral flat values and takes `layers` from the config.

## Likely blockers

- The bob looks like a smooth helmet: raise swirl and per-clump variation before adding cards.
