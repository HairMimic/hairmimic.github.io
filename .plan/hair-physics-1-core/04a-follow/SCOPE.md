# 04a SCOPE: Cards, shadows and views follow the strands

Kind feature, wave 3, complexity M. Master sections P-06, P-07, P-08.
Depends on 03a; blocks 05a. Progress: [TASKS.md](TASKS.md).

## Goal

Everything that draws hair places its vertices from one strand texture, and moves out of the hand.

## Invariant

The picture of cards on the GPU equals cards moved on the CPU, shadows included.

## Requirements

| id | requirement | master source |
|---|---|---|
| R06 | src/hair/follow.js makes card shader, depth material, solid view and guide lines follow the strands, normals and strand directions included; swayed() and its uniforms are gone and wind does nothing with physics=0. | P-06 |
| R07 | Simulated layers have a largest row spacing per detail level; hero stays under 90,000 triangles for long loose styles and 60,000 for the rest. | P-07 |
| R08 | The shader pushes hair out of the hand, weighted by distance from the root, also on layers that are not simulated. | P-08 |

## Scope and non-goals

- one chunk for card, depth, solid and line materials (R06)
- card rows close enough to bend, within the triangle limits (R07)
- push-out from the hand for all layers (R08)

Non-goals:

- Deciding when to step (05a).

## Write set

- `src/hair/follow.js`
- `src/hair/material.js`
- `src/hair/cards.js`
- `src/hair/index.js`
- `src/hair/main.js`
- `src/hair/gui.js`
- `src/hair/check.js`
- `src/three.module.js`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); `node .plan/hair-physics-1-core/tools/compare.mjs <before> <after>`.

## Deliverables and acceptance

- src/hair/follow.js
- attributes core and bind
- row spacing per detail level

| criterion | verified by |
|---|---|
| The shader's picture equals skinning on the CPU | 04a.C.P1.T1 |
| Triangle limits hold with the extra rows | 04a.B.P1.T2 |
| No card row stays inside the hand | 04a.C.P1.T1 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: record the measured value in HARNESS.md, tell the user, go on.
