# 03a SCOPE: Women, short and tied hair

Kind feature, wave 3, complexity L. Master sections Suggested modules, S-07.
Depends on 02a; blocks 04a. Progress: [TASKS.md](TASKS.md).

## Goal

A pixie, a bun that winds around its tie, and the two old styles without holes and within budget.

## Invariant

No code knows a style's name, and no style of an earlier module changes its look by accident (tools/hash.js).

## Requirements

| id | requirement | master source |
|---|---|---|
| S-07-pixie | `pixie` (short, side-swept front) is data only: layers, physics values, gesture `rake`, default body woman; it reads as its name at first sight. | S-07, table |
| S-07-low-bun | `low-bun` (gathered at the nape, loose front strands) is data only: layers, physics values, gesture `stroke`, default body woman; it reads as its name at first sight. | S-07, table |
| S-07-wavy-bob | `wavy-bob` (jaw length) is data only: layers, physics values, gesture `stroke`, default body woman; it reads as its name at first sight. | S-07, table |
| S-07-ponytail | `ponytail` (high, wavy) is data only: layers, physics values, gesture `tail or stroke`, default body woman; it reads as its name at first sight. | S-07, table |
| S-05 | A bun is a growth path that winds hair around a tie. | S-05 |

## Scope and non-goals

- S-05: the way a bun grows; hair in it is held at both ends and does not simulate.
- pixie: short, front swept to one side.
- low-bun: gathered at the nape, loose strands in front.
- wavy-bob: jaw length, gesture stroke, no hole above the ear.
- ponytail: same hair within 60,000 triangles.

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

- style `pixie` in src/hair/styles.js
- style `low-bun` in src/hair/styles.js
- style `wavy-bob` in src/hair/styles.js
- style `ponytail` in src/hair/styles.js

| criterion | verified by |
|---|---|
| Every style of the module passes its checks on its default body and is within its budget | 03a.C.P1.T1 |
| Someone who does not know the names recognises every style | 03a.C.P1.T2 |
| Hair winds around the tie of `low-bun` as strands, seen from behind and from the side | 03a.B.P1.T2 |

## Stop conditions

A constraint of plans 1 or 2 would have to be broken, or a limit of DESIGN 11 cannot be met: record it and tell the user the measured value.
