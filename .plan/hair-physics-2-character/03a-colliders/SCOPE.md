# 03a SCOPE: Hair meets head, trunk, arm and hand

Kind feature, wave 2, complexity M. Master sections C-05, C-06.
Depends on 02a; blocks 04a, 05a. Progress: [TASKS.md](TASKS.md).

## Goal

Two distance fields and up to 24 capsules stand for the body in the solver, all driven by bones.

## Invariant

While the character moves, the solver gets matrices and capsules from bones, never a skinned vertex.

## Requirements

| id | requirement | master source |
|---|---|---|
| R08 | Head with neck and trunk with shoulders are two mesh distance fields; the trunk moves relative to the hair and its motion counts in friction. | C-05 |
| R09 | Arm and hand capsules come from the skeleton, with radii measured from the skin; at most 24 are active and only the stroking arm collides. | C-06 |
| R24 | Skinning stays on the GPU; the solver sees bones, never skinned vertices, while the character moves. | Constraints |

## Scope and non-goals

- field of head and neck, field of trunk and shoulders, trunk moving against the head (R08)
- capsules of the stroking arm and hand (R09)
- all of it from bones (R24)

Non-goals:

- The way of the hand (05a)

## Write set

- `src/hair/character.js`
- `src/hair/sdf.js`
- `src/hair/head.js`
- `src/hair/physics.js`
- `src/hair/solver.js`
- `src/hair/main.js`
- `.plan/hair-physics-2-character/tools/`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); filmstrips with `.plan/hair-physics-2-character/tools/film.js`; timing alone with `check("speed")`.

## Deliverables and acceptance

- head and trunk fields
- capsules with measured radii

| criterion | verified by |
|---|---|
| Long hair lies on the moving shoulders with at most 0.4 cm of depth and within the time limits | 03a.C.P1.T1 |
| At most 24 capsules, fitted to the skin, come from bones alone | 03a.B.P2.T1 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: measured value into HARNESS.md and to the user, the limit stays, go on.
