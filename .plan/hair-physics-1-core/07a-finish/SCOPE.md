# 07a SCOPE: Controls, checks, README, memory

Kind integration, wave 6, complexity M. Master sections P-15, P-16, P-17, P-18.
Depends on 06a; blocks none. Progress: [TASKS.md](TASKS.md).

## Goal

Everything reachable from GUI and URL, guarded by check(), and usable in another project.

## Invariant

Every control, URL parameter and limit is checked by something that can fail.

## Requirements

| id | requirement | master source |
|---|---|---|
| R15 | GUI folder Physics (on, tier, stiffness, hold, wind, head motion, hand gesture and side) and URL parameters physics, tier, wind, motion, hand. | P-15 |
| R16 | check.js part physics covers every row of DESIGN 11 that applies to the bust, for every simulated preset; it replaces the part sway and all other parts keep passing. | P-16 |
| R17 | README explains physics in another three.js project with one runnable example. | P-17 |
| R18 | Memory: hair stays slightly ruffled after a stroke (DESIGN 5.5). | P-18 |

## Scope and non-goals

- controls and URL (R15)
- check part `physics` (R16)
- README with example (R17)
- memory (R18, optional)

Non-goals:

- New styles or characters.

## Write set

- `src/hair/gui.js`
- `src/hair/main.js`
- `src/hair/check.js`
- `src/hair/README.md`
- `src/hair/solver.js`
- `src/hair/physics.js`
- `docs/hair-physics/DESIGN.md`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); `node .plan/hair-physics-1-core/tools/compare.mjs <before> <after>`.

## Deliverables and acceptance

- GUI folder Physics
- check part physics
- README section and example

| criterion | verified by |
|---|---|
| Every row of DESIGN 11 for the bust passes on all simulated presets, timing included | 07a.C.P1.T1 |
| The built page passes the same check | 07a.C.P1.T2 |
| A stranger can add physics from the README alone | 07a.B.P1.T3 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: record the measured value in HARNESS.md, tell the user, go on.
