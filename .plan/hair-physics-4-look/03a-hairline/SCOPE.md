# 03a SCOPE: Hairline and painted scalp of all styles

Kind feature, wave 3, complexity L. Master sections §L-07, §L-08, §15.5.
Depends on 02a; blocks 04a. Progress: [TASKS.md](TASKS.md).

## Goal

Hair grows out of skin: loose styles begin with fine uneven hairs, and on short sides paint and stubble fade out together.

## Invariant

The solver gets the same strands as before: nothing in the new layers is longer than 2.5 cm.

## Requirements

| id | requirement | master source |
|---|---|---|
| R07 | Loose styles have a hairline of fine uneven hairs, thinner at the edge, without a notch where a parting meets the forehead. | L-07, DESIGN 15.5 |
| R08 | Painted scalp and stubble end together, without a hard or angular edge, on all styles with short sides. | L-08, DESIGN 15.5 |

## Scope and non-goals

- R07: a shared layer of fine short hairs for loose styles, no notch at a parting.
- R08: `cap`, `thin`, `fade` and stubble end together on all short sides.

Non-goals:

- New hairstyles
- Eyebrows, beards and skin
- Hair longer than 2.5 cm in the new layers: it would be simulated

## Write set

- `src/hair/styles.js`
- `src/hair/index.js`
- `docs/hair-physics/DESIGN.md`

## Commands

```sh
python3 .plan/hair-physics-4-look/tools/look.py hairline <folder> --styles long-waves   # close-ups, old above new
python3 .plan/hair-physics-4-look/tools/checks.py                                       # every check, every style
python3 .plan/hair-physics-4-look/tools/checks.py places                                # guides where they were?
```

## Deliverables and acceptance

- a shared layer of fine hairs for loose styles in src/hair/styles.js
- cap, thin and fade of all styles matched to what grows there

| criterion | verified by |
|---|---|
| A reader who does not know what was changed finds the new hairlines more natural in every group | 03a.C.P1.T1 |
| All checks pass and the motion is the same | 03a.C.P1.T2 |

## Stop conditions

- The blind reader prefers the old hairline of a group after three rounds of repair: show the user both.
