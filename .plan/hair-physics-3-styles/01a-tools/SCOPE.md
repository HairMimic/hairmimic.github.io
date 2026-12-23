# 01a SCOPE: Growth tools: parting, combing, root lift, fade, springy curls

Kind foundation, wave 1, complexity L. Master sections S-01, S-02, S-03, S-04, S-06.
Depends on none; blocks 02a. Progress: [TASKS.md](TASKS.md).

## Goal

What the sixteen styles need from the generator, as data fields of layers and styles, each tried on a rough draft of a real style.

## Invariant

Every new field is off by default: a style that does not use it grows exactly the same hair as before.

## Requirements

| id | requirement | master source |
|---|---|---|
| S-01 | Hair falls to both sides of a parting line on the scalp (side, centre or none), given as an angle and a length, with no bald stripe. | S-01 |
| S-02 | A combing direction field that styles set as data (back, across, forward) is blended over regions of the scalp. | S-02 |
| S-03 | Root lift: hair rises and curves back over a chosen height, for quiff and volume. | S-03 |
| S-04 | Fade: length and density shrink towards the ears and nape over a chosen height, with one setting for all men's fades. | S-04 |
| S-06 | Springy curls stretch along their axis and bounce after a turn (DESIGN 5.6). | S-06 |

## Scope and non-goals

- S-01: an angle for the parting line, and roots that start at the line, so that no stripe stays bare.
- S-02, S-03: a list of places on the head with the direction in which hair is combed there and how high it stands off, blended in between.
- S-04: one field of the style from which length, density, stubble and painted scalp follow.
- S-06: the solver's springs in use, with a limit of their own.

Non-goals:

- Finished styles (02a to 05a)
- The bun (03a)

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

- fields for parting angle, combing, root lift and fade in src/hair/styles.js
- tools/look.py: one command per style

| criterion | verified by |
|---|---|
| Every tool is a field of a layer or a style and has no bald stripe, seam or step in its draft | 01a.C.P1.T1 |
| No existing style lost its look or a check | 01a.C.P1.T1 |

## Stop conditions

A constraint of plans 1 or 2 would have to be broken, or a limit of DESIGN 11 cannot be met: record it and tell the user the measured value.
