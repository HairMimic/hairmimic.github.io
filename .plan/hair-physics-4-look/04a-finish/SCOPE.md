# 04a SCOPE: Checks, README, pictures

Kind integration, wave 4, complexity M. Master sections §L-10, §L-11, §15.6.
Depends on 03a; blocks 05a. Progress: [TASKS.md](TASKS.md).

## Goal

The new limits are checked, users of the library know what changed, and the documentation shows the hair as it is.

## Invariant

Every check of plans 1 to 3 is still there and has its old limit.

## Requirements

| id | requirement | master source |
|---|---|---|
| R10 | check.js covers DESIGN 15.6 (rows, directions, rebuild, frame) and all parts of plans 1 to 3 still pass for all 18 styles. | L-10, DESIGN 11 and 15.6 |
| R11 | The README says what changed for users of the library, and docs/hair-physics/styles/ has new pictures of all styles. | L-11 |

## Scope and non-goals

- R10: the rows of DESIGN 15.6 in `check.js`; everything runs for all 18 styles, on the page and on the built page.
- R11: README and pictures.

Non-goals:

- New features

## Write set

- `src/hair/check.js`
- `src/hair/README.md`
- `docs/hair-physics`
- `src/hair`

## Commands

```sh
python3 .plan/hair-physics-4-look/tools/checks.py
python3 .plan/hair-physics-3-styles/tools/all.py speed                       # times, alone on the machine
python3 .plan/hair-physics-3-styles/tools/pictures.py docs/hair-physics/styles
npx vite build --outDir <scratchpad>/dist
```

## Deliverables and acceptance

- DESIGN 15.6 in src/hair/check.js
- src/hair/README.md
- docs/hair-physics/styles/
- DESIGN.md with what was built and measured

| criterion | verified by |
|---|---|
| No row of DESIGN 11 or 15.6 is over its limit for any of the 18 styles, or the user has been told the value | 04a.C.P1.T1 |
| The built page passes the same checks | 04a.C.P1.T3 |
| README and pictures show the new look | 04a.C.P1.T2 |

## Stop conditions

- A limit that cannot be met: report the measured value, do not change the limit.
