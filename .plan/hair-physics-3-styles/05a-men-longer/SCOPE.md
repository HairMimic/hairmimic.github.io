# 05a SCOPE: Men, longer hair

Kind feature, wave 5, complexity L. Master sections Suggested modules, S-07.
Depends on 04a; blocks 06a. Progress: [TASKS.md](TASKS.md).

## Goal

The three styles that live from lift, combing and parting.

## Invariant

No code knows a style's name, and no style of an earlier module changes its look by accident (tools/hash.js).

## Requirements

| id | requirement | master source |
|---|---|---|
| S-07-quiff | `quiff` (volume in front, faded sides) is data only: layers, physics values, gesture `rake`, default body man; it reads as its name at first sight. | S-07, table |
| S-07-slick-back | `slick-back` (combed back, undercut) is data only: layers, physics values, gesture `rake`, default body man; it reads as its name at first sight. | S-07, table |
| S-07-curtains | `curtains` (middle part, 14 cm, to the ears) is data only: layers, physics values, gesture `comb`, default body man; it reads as its name at first sight. | S-07, table |

## Scope and non-goals

- quiff: front stands up and curves back, sides faded.
- slick-back: everything combed back, sides cut under it.
- curtains: middle part, 14 cm, falling to the ears.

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

- style `quiff` in src/hair/styles.js
- style `slick-back` in src/hair/styles.js
- style `curtains` in src/hair/styles.js

| criterion | verified by |
|---|---|
| Every style of the module passes its checks on its default body and is within its budget | 05a.C.P1.T1 |
| Someone who does not know the names recognises every style | 05a.C.P1.T2 |

## Stop conditions

A constraint of plans 1 or 2 would have to be broken, or a limit of DESIGN 11 cannot be met: record it and tell the user the measured value.
