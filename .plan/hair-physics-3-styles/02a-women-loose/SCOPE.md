# 02a SCOPE: Women, loose hair

Kind feature, wave 2, complexity L. Master sections Suggested modules, S-07.
Depends on 01a; blocks 03a. Progress: [TASKS.md](TASKS.md).

## Goal

Three new long styles and a better parting for the old one.

## Invariant

No code knows a style's name, and no style of an earlier module changes its look by accident (tools/hash.js).

## Requirements

| id | requirement | master source |
|---|---|---|
| S-07-long-straight | `long-straight` (sleek, side part, to the chest) is data only: layers, physics values, gesture `stroke`, default body woman; it reads as its name at first sight. | S-07, table |
| S-07-long-curls | `long-curls` (springy ringlets) is data only: layers, physics values, gesture `comb`, default body woman; it reads as its name at first sight. | S-07, table |
| S-07-lob-bangs | `lob-bangs` (to the collarbone, curtain fringe) is data only: layers, physics values, gesture `comb`, default body woman; it reads as its name at first sight. | S-07, table |
| S-07-long-waves | `long-waves` (centre part, over the shoulders) is data only: layers, physics values, gesture `stroke`, default body woman; it reads as its name at first sight. | S-07, table |

## Scope and non-goals

- long-straight: sleek, parted at the side, to the chest, heavy in motion.
- long-curls: ringlets that bounce, gesture comb.
- lob-bangs: ends at the collarbone, curtain fringe.
- long-waves: same hair, without the bare stripe at the parting.

Non-goals:

- Picker and final sheets (06a)
- New gestures

## Write set

- `src/hair/styles.js`
- `src/hair/guides.js`
- `src/hair/roots.js`
- `src/hair/cards.js`
- `src/hair/index.js`
- `src/hair/strands.js`
- `src/hair/check.js`
- `src/hair/README.md`
- `src/hair/solver.js`
- `.plan/hair-physics-3-styles/tools/`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@" < /dev/null; }   # from the repository root
python3 .plan/hair-physics-3-styles/tools/look.py <new folder> <style>[,<style>] [--other]     # sheet, strips, checks, budget; --other = on the other body
shot 'hair.html?body=woman&ui=0' --eval "$(sed 's/^\/\/.*//' .plan/hair-physics-3-styles/tools/hash.js)"
```

## Deliverables and acceptance

- style `long-straight` in src/hair/styles.js
- style `long-curls` in src/hair/styles.js
- style `lob-bangs` in src/hair/styles.js
- style `long-waves` in src/hair/styles.js

| criterion | verified by |
|---|---|
| Every style of the module passes its checks on its default body and is within its budget | 02a.C.P1.T1 |
| Someone who does not know the names recognises every style | 02a.C.P1.T2 |

## Stop conditions

A constraint of plans 1 or 2 would have to be broken, or a limit of DESIGN 11 cannot be met: record it and tell the user the measured value.
