# 03a SCOPE: The strand solver

Kind feature, wave 2, complexity L. Master sections P-05.
Depends on 02a; blocks 04a. Progress: [TASKS.md](TASKS.md).

## Goal

DESIGN 5.1-5.9 as one file without imports: fast, deterministic, no allocation while stepping.

## Invariant

Same input, same bits out; no allocation while stepping; no imports.

## Requirements

| id | requirement | master source |
|---|---|---|
| R05 | src/hair/solver.js implements DESIGN 5.1-5.9 without imports and gives the same result for the same input. | P-05 |

## Scope and non-goals

- DESIGN 5.1-5.9, except memory (07a) (R05)

Non-goals:

- Steps per frame, tiers, sleep (05a); drawing (04a).

## Write set

- `src/hair/solver.js`
- `.plan/hair-physics-1-core/tools`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); `node .plan/hair-physics-1-core/tools/compare.mjs <before> <after>`.

## Deliverables and acceptance

- src/hair/solver.js

| criterion | verified by |
|---|---|
| The port reproduces the spike | 03a.B.P1.T1 |
| The same input gives bit-identical positions, within the limits of DESIGN 11 | 03a.C.P1.T1 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: record the measured value in HARNESS.md, tell the user, go on.
