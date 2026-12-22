# 01a SCOPE: Scalp region and root scattering

Kind feature, wave 1, complexity M. Master sections §B1, §B2, §A1.
Depends on 00a; blocks 02a. Progress: [TASKS.md](TASKS.md).

## Goal

Fast lookups for the head surface and the hairline, and evenly scattered, seeded roots inside it.

## Invariant

The scalp region is defined once, by the field's hairline function. Roots, cap and fades all read it.

## Requirements

| id | requirement | master source |
|---|---|---|
| R02 | One hairline function defines the scalp region on the head, and every root lies inside it. | §B1, §A1 |
| R03 | Roots are scattered by a Poisson-disk or a jittered-grid distribution, chosen in the config, with density control. | §B2, §A1 |

## Scope and non-goals

- R02: `createHeadField` with surface and hairline lookups.
- R03: `scatterRoots` with Poisson and jittered-grid modes, density and seed.

Non-goals:

- Guide growth (02a)
- The visible hair cap (05a)
- Hairline painting tools

## Write set

- `src/hair/head.js`
- `src/hair/roots.js`
- `src/hair/check.js`
- `src/hair/main.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
shot 'hair.html' --assert '__hair.check("field").then(f => f.length === 0)'
shot 'hair.html?roots=poisson' "$OUT/p.png" --views front,left,back
```

## Deliverables and acceptance

- src/hair/head.js (createHeadField)
- src/hair/roots.js (scatterRoots)
- src/hair/check.js (runnable self-check)

| criterion | verified by |
|---|---|
| No root lies outside the hairline and none sits on the face, an ear or the neck | 01a.C.P1.T1 |
| Both distributions are selectable and look even | 01a.C.P1.T1 |

## Stop conditions

- The head surface is not single-valued from the skull centre somewhere inside the hairline.
