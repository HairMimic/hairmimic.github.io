# 06a SCOPE: Head motion, wind and the test hand

Kind feature, wave 5, complexity L. Master sections P-11, P-12, P-13.
Depends on 05a; blocks 07a. Progress: [TASKS.md](TASKS.md).

## Goal

Things that move the hair, all as functions of simulated time, so that page, checks and filmstrips see the same motion.

## Invariant

Page, checks and filmstrips use the same functions of simulated time.

## Requirements

| id | requirement | master source |
|---|---|---|
| R11 | The page moves the head: still, idle, turn, nod, and dragging with the pointer while a key is held. | P-11 |
| R12 | Wind has speed, direction and gusts; inner hair moves less. | P-12 |
| R13 | A test hand does stroke and comb on both sides, on a touch surface that clears hair and body; combing ends above the shoulder; src/hair/gesture.js is usable by plan 2. | P-13 |

## Scope and non-goals

- head motion (R11)
- wind (R12)
- test hand, both gestures, both sides (R13)

Non-goals:

- Arms, bodies, inverse kinematics (plan 2); gestures rake, tail, tuck (plan 2 and 3).

## Write set

- `src/hair/motion.js`
- `src/hair/gesture.js`
- `src/hair/solver.js`
- `src/hair/physics.js`
- `src/hair/main.js`
- `src/hair/gui.js`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); `node .plan/hair-physics-1-core/tools/compare.mjs <before> <after>`.

## Deliverables and acceptance

- src/hair/motion.js
- src/hair/gesture.js
- test hand on the page

| criterion | verified by |
|---|---|
| All four presets look right under all five drivers | 06a.C.P1.T1 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: record the measured value in HARNESS.md, tell the user, go on.
