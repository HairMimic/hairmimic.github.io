# 01a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

- `fall()` in `src/hair/guides.js` leads hair away from the crown, or at a right angle away from a centre line (`parting`), down by `gravity`, back by `sweep`.
- `lift`, `stand`, `stiffness` are one number per layer. `thin` makes hair sparser and shorter towards the whole hairline, forehead included.
- `scatterRoots()` in `src/hair/roots.js` picks from 60,000 fixed candidates, so roots keep their identity when a field changes.
- `paintCap()` in `src/hair/index.js` paints the scalp by distance from the hairline only.
- `src/hair/solver.js` has springs (`strand.spring`), tested in plan 1, used by no style. `createStrands()` passes the field on.

## Interfaces

| field | in | unit, default | meaning | read by |
|---|---|---|---|---|
| `side` | layer | degrees, 0 | the parting line is turned by this around the crown; positive = towards the left of the head (+X) | guides.js `fall` |
| `region.part` | layer | cm, none | distance from the parting line, positive on the left; needs `parting` | roots.js |
| `comb` | layer | list, none | `{ at, to, lift }`: a place on the head as a direction from its centre, the direction hair is combed there (without `to` it falls by itself), and a factor on the layer's `lift` there | guides.js `fall` |
| `fade` | style | cm above the head's centre, null | `[skin, full]`: no hair below the first height, full length and density above the second | styles.js, roots.js, guides.js, index.js |
| `spring` | layer | Hz, 0 | exists; how fast a coil goes back to its length | solver.js |
| `wearer` | style | "woman" | default body and group in the picker | main.js, gui.js (06a) |

Unknown layer fields fail loudly as before (`resolveStyle`). All fields survive JSON.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/styles.js` | the fields above with their defaults | S-01 to S-04 |
| `src/hair/guides.js` | line at an angle, combing and lift by place, shorter hair in a fade | S-01 to S-04 |
| `src/hair/roots.js` | region `part`, density in a fade | S-01, S-04 |
| `src/hair/index.js` | the painted scalp follows the fade | S-04 |
| `src/hair/check.js` | own stretch limit for layers with `spring` | S-06 |
| `src/hair/README.md` | the new fields | all |

## Approach

1. **Parting:** the plane of the line contains the crown and is turned by `side` around it. The point of the line beside a root is the crown turned
   about that plane's normal; hair leaves it at a right angle, as for the centre line. A thin layer with roots next to the line covers it.
2. **Combing:** at every step, weights `exp(k (d . at - 1))` of all places, normalised; the blend of `to` is laid flat on the scalp and replaces the
   natural flow, gravity included, by the share of places that have a `to`. Rejected: one direction per layer (seams where layers meet).
3. **Lift:** the same weights blend `lift`. Hair stands up by `stand`, turns within `stiffness` cm and runs along that height; `hug` holds it there.
4. **Fade:** `t = smoothstep(height, skin, full)`; density by chance `t`, length by `t`; what would be shorter than a card can show is left out, and one
   stubble layer that `resolveStyle` adds fills the band; the painted scalp gets the same `t`. An undercut is a narrow band.
5. **Springs:** a flat `curl` with a short `pitch` makes ringlets, all cards of a clump in phase, over a cheap flat layer: 2 (samples - 1) triangles
   per card and at least 8 samples per turn allow only some hundred ringlet cards.

## Likely blockers

- A comb direction can point straight into the scalp: the data has to choose another one; the code only avoids dividing by zero.
- Combed hair that goes past the nape: `hang` switches combing off like the rest of the flow.
