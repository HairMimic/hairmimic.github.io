# 02b DESIGN

Drafted at plan time; completed in Stage A.

## Current state

The path `fall`, curl, clumping, tiles and the shader exist and are tuned for the ponytail.

## Interfaces

New entries `short-curly` and `afro-fade` in the preset table of `src/hair/styles.js`; no new functions expected.

### Layers

Measured on the frames at 17 s and 25 s (about 32 px per cm): ribbons about 0.5 cm wide and 2 cm long, curling through one
turn with a radius of about 0.4 cm; they meet the fade along a nearly horizontal line just above the ears.

| layer | region | length (cm) | curl radius | pitch | width | tiles |
|---|---|---|---|---|---|---|
| coils, afro-fade | more than 1.8 cm above the head's centre | 2.5 | 0.42 | 1.7 | 0.45 | lock, streaks, wavy |
| coils, short-curly | whole scalp, thinning over the last 1.5 cm | 3 | 0.5 | 2.3 | 0.55 | lock, streaks, wavy |
| nape fade | below 2.8 cm, azimuth 115 to 180, thinning over 6 cm | 1.2 | 0 | - | 0.95 | stubble |
| side fade | below 2.8 cm, azimuth 30 to 125, thinning over 2 cm | 1.2 | 0 | - | 0.95 | stubble |

The generator gained, for every style: regions as named ranges with an optional `height`; `thin` (hair gets sparser and
shorter towards the hairline); cards that face out of their own coil; a separate cap fade for the nape.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/styles.js` | two presets | R06 |
| `src/hair/guides.js` | length that shrinks towards the hairline, if missing | R06 |

## Approach

1. Coils: `fall` with a stiff start along the normal and a helix of one or two turns; cards curl with the helix.
2. Fade: `fall` flat on the scalp following gravity, length and density shrinking with the distance to the hairline.
3. Tune in solid mode first (silhouette), then textured.

## Likely blockers

- Coils need too many triangles: shorten the hair and widen the cards before raising the budget.
