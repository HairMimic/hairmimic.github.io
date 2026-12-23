# 04a SCOPE: Men, short hair

Kind feature, wave 4, complexity L. Master sections Suggested modules, S-07.
Depends on 03a; blocks 05a. Progress: [TASKS.md](TASKS.md).

## Goal

Three new short styles, and the two old ones with fade and gesture as the master wants them.

## Invariant

No code knows a style's name, and no style of an earlier module changes its look by accident (tools/hash.js).

## Requirements

| id | requirement | master source |
|---|---|---|
| S-07-buzz | `buzz` (0.6 cm all over) is data only: layers, physics values, gesture `stroke`, default body man; it reads as its name at first sight. | S-07, table |
| S-07-crop | `crop` (textured top 4 cm, short sides) is data only: layers, physics values, gesture `rake`, default body man; it reads as its name at first sight. | S-07, table |
| S-07-side-part | `side-part` (classic, 6 cm, combed over) is data only: layers, physics values, gesture `rake`, default body man; it reads as its name at first sight. | S-07, table |
| S-07-short-curly | `short-curly` (3-4 cm coils) is data only: layers, physics values, gesture `stroke`, default body man; it reads as its name at first sight. | S-07, table |
| S-07-afro-fade | `afro-fade` (round top, faded sides) is data only: layers, physics values, gesture `stroke`, default body man; it reads as its name at first sight. | S-07, table |

## Scope and non-goals

- buzz: 0.6 cm everywhere, the head's shape visible.
- crop: textured top combed forward, short sides.
- side-part: parting on the left, 6 cm combed over.
- short-curly, afro-fade: gesture stroke, fade by the one setting.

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

- style `buzz` in src/hair/styles.js
- style `crop` in src/hair/styles.js
- style `side-part` in src/hair/styles.js
- style `short-curly` in src/hair/styles.js
- style `afro-fade` in src/hair/styles.js

| criterion | verified by |
|---|---|
| Every style of the module passes its checks on its default body and is within its budget | 04a.C.P1.T1 |
| Someone who does not know the names recognises every style | 04a.C.P1.T2 |

## Stop conditions

A constraint of plans 1 or 2 would have to be broken, or a limit of DESIGN 11 cannot be met: record it and tell the user the measured value.
