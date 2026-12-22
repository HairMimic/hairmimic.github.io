# 02a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

Roots and the head field exist (01a); curves mode shows stubs. Nothing grows yet.

## Interfaces

```js
resolveStyle(config) -> { ...flat parameters, layers: [absolute layer values] }   // throws on unknown names
growGuides(layer, field, style) -> { layer, count, samples, position, normal, clump, random }
createHairSystem(head, options) -> { group, curves, stats, generateHair(config), setMode(mode), dispose() }
```

Flat parameters and what a layer's factor multiplies:

| parameter | unit | layer field |
|---|---|---|
| length | cm | `length` |
| density | guides per square cm | `density` |
| curl | cm, coil radius | `curl`, with `pitch` in cm per turn |
| wave | cm, sideways amplitude | `wave`, with `waveLength` in cm |
| clumpSize | cm between clump centres | `clump` is the strength, 0 to 1 |
| gravity | 0 to 2 | `gravity` |
| randomness | 0 to 1 | `randomness` |

Stats: `{ style, guides, cards, triangles, lodTriangles, ms, atlas }`, filled in as modules arrive.

### Ponytail layers

Measured on the frames at 0.5 s and 2.5 s (about 16.7 px per cm in the left panel), moved onto this bust.

| layer | region | path | length (cm) | density | colours |
|---|---|---|---|---|---|
| hairline | 0 to 2 cm inside the hairline | gather, cut off after its length | 6 | high, narrow strips | pink |
| scalp | everything behind the hairline | gather, all the way to the tie | to the tie | medium | yellow, green, blue |
| flyaways | top of the head | gather, lifted 1 to 2 cm | to the tie | sparse | blue |
| tail | disc at the tie | tail | 46 | high | blue, teal, orange, green |
| wisps | hairline behind the ear and at the nape | fall | 9 | sparse | purple |

Tie: centre about (0, 17.8, -13.2), some 2 cm off the skull, radius 1.2 cm. The tail first rises about 2.5 cm, turns down
within 6 cm, bulges to a radius of about 5 cm at a third of its length and narrows to pointed groups of tips. Waves start at
a third of the length: 1.7 cm sideways, 9 cm long.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/styles.js` | presets, `resolveStyle` | R04, R05 |
| `src/hair/guides.js` | `growGuides` | R04, R05, R28 |
| `src/hair/index.js` | `createHairSystem`, curves mode | R12, R21 |
| `src/hair/check.js` | parts `guides` and `parameters` | R04 |
| `src/hair/main.js` | use the system | R12 |

## Approach

Three paths give the centre line of a guide, then the same steps apply to all:

- **gather**: interpolate the direction from root to tie on the sphere and the height over the head field separately, so
  strands hug the skull and rise only near the tie.
- **tail**: a shared centre line leaves the tie up and back and bends down under gravity; each guide keeps its place in the
  cross-section, which bulges and then tapers.
- **fall**: step along a direction that relaxes from the root normal towards the flow over the scalp (away from the crown,
  turned by noise) and towards gravity.

Then: wave and curl as a helix around the centre line, pull towards the clump centre growing to the tip, push out of the
head field. Every random value comes from a hash of the root id.

Rejected: one generator function per style (styles are data); CatmullRomCurve3 objects (D-07).

## Likely blockers

- Swept strands cut through the skull or balloon off it: interpolate direction and radius separately, never positions.
