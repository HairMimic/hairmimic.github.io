# 05a SCOPE: Stepping, tiers, sleep, drape

Kind feature, wave 4, complexity L. Master sections P-09, P-10.
Depends on 04a; blocks 06a. Progress: [TASKS.md](TASKS.md).

## Goal

createPhysics(system) runs the solver at a fixed step on any frame rate and any machine.

## Invariant

The result of `step()` does not depend on frame rate, clock or machine.

## Requirements

| id | requirement | master source |
|---|---|---|
| R09 | src/hair/physics.js: createPhysics(system) with fixed steps, tiers, sleep, reset() and deterministic step(seconds); without it the hair is static as today. | P-09 |
| R10 | Long layers are draped when a style is chosen or a slider is released, never while dragging. | P-10 |

## Scope and non-goals

- fixed steps, tiers, sleep, reset (R09)
- draping once per style (R10)

Non-goals:

- What moves the head or the hand (06a).

## Write set

- `src/hair/physics.js`
- `src/hair/strands.js`
- `src/hair/index.js`
- `src/hair/main.js`
- `src/hair/gui.js`
- `.plan/hair-physics-1-core/tools`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); `node .plan/hair-physics-1-core/tools/compare.mjs <before> <after>`.

## Deliverables and acceptance

- src/hair/physics.js
- tools/film.js: filmstrips from the real page

| criterion | verified by |
|---|---|
| step() is deterministic and independent of the frame rate and the machine | 05a.C.P1.T2 |
| Long hair lies on the shoulders instead of running through them | 05a.C.P1.T1 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: record the measured value in HARNESS.md, tell the user, go on.
