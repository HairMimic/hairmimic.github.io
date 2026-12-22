# Plan 1: hair physics core

Master document for `create-plan`. Shared facts: [DESIGN.md](DESIGN.md), sections 1-7 and 9-13. Tested code to port:
`docs/hair-physics/spike/`.

## Purpose

The hair of `hair.html` moves: with the head, in the wind, and under a stroking and a combing test hand, on the existing
bust. The hand is made of plain capsules; plan 2 replaces it with the character's own hand.

## Scope

In: distance field, strands, solver, cards that follow, stepping and quality tiers, draping, wind, head motion, test hand,
one long loose hairstyle to test with, GUI, checks, README.
Out: characters, arm and finger animation (plan 2); further styles (plan 3); worker, WebAssembly, GPU solver (DESIGN 12).

## Requirements

| Id | Must | Requirement |
|---|---|---|
| P-01 | yes | `src/hair/sdf.js`: mesh distance field with the open-edge rule (DESIGN 7). Bust in at most 400 ms, built once per head. |
| P-02 | yes | `shot.mjs` gets `--throttle <n>` (DESIGN 13), so that weak hardware can be checked. |
| P-03 | yes | `guides.js` keeps each guide's line from before `bend()`; `src/hair/strands.js` turns clump centres into strands and binds card rows to them (5.2, 6). |
| P-04 | yes | Physics settings are data in `styles.js` (values: DESIGN 10): layer fields for local shape, hold, spacing, springiness and thickness, plus one flat `stiffness` factor. All presets get sensible values. |
| P-05 | yes | `src/hair/solver.js`: DESIGN 5.1-5.9, no imports, same results for the same input. |
| P-06 | yes | `src/hair/follow.js`: strand texture and shader chunk, ported from `spike/follow.js` (6). Card shader, depth material, solid view and guide lines all follow; normals and strand directions turn along. `swayed()` and its uniforms go; wind does nothing with `physics=0`. |
| P-07 | yes | Largest row spacing per detail level for simulated layers; hero limit 90,000 triangles for long loose styles, 60,000 for the rest (6). |
| P-08 | yes | Shader push-out from the hand, weighted by distance from the root (6). It also works on layers that are not simulated. |
| P-09 | yes | `src/hair/physics.js`: `createPhysics(system)` with fixed steps, tiers, sleep, `reset()` and deterministic `step(seconds)` (4, 5.10). Without it the hair is static, as today. |
| P-10 | yes | Draping for long layers when a style is chosen or a slider is released, never while dragging (5.11). |
| P-11 | yes | Head motion on the page: presets still, idle, turn, nod, and dragging the head with the pointer while a key is held. |
| P-12 | yes | Wind with speed, direction and gusts; inner hair moves less (5.12). |
| P-13 | yes | Test hand with the gestures `stroke` and `comb`, mirrored for both sides, on a touch surface that clears hair and body, combing ends above the shoulder (9). `src/hair/gesture.js` must be usable by plan 2. |
| P-14 | yes | A preset `long-waves`: centre-parted, over the shoulders, no strand hanging across the face. Start from `LONG` in `spike/drive.js`. Its lower hair must be lit properly (outward direction below the jaw, 6), and it must not gather under the chin like a beard. |
| P-15 | yes | Controls: folder "Physics" (on, tier, stiffness, hold, wind, head motion, hand gesture and side). URL: `physics`, `tier`, `wind`, `motion`, `hand`. |
| P-16 | yes | `check.js` part `physics`: every row of DESIGN 11 that applies to the bust, for every simulated preset. It replaces the part `sway`; all other parts keep passing. |
| P-17 | yes | README: how to use physics in another three.js project, one runnable example. |
| P-18 | no | Memory: hair stays slightly ruffled after a stroke (5.5). Do it last. |

## Constraints

- `src/hair` imports only `three`, `three/addons/*` and its own files. Missing engine names go into `src/three.module.js`.
- `index.html` and `src/main.js` stay untouched. No code branches on a style name.
- No new npm dependency.
- No allocation per frame in our own code while the hair moves.
- Styles without physics must look exactly as before (compare screenshots with `physics=0`).

## Suggested modules (sequential)

1. **Ground**: P-01, P-02
2. **Strands**: P-03, P-04, P-14
3. **Solver**: P-05
4. **Follow**: P-06, P-07, P-08
5. **Runtime**: P-09, P-10
6. **Drivers**: P-11, P-12, P-13
7. **Finish**: P-15, P-16, P-17, P-18

Module 3 can be checked before 4 exists: feed `solver.js` from the page through `--eval`, as `spike/run.sh` does.

## How to verify

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@" < /dev/null; }
shot 'hair.html?style=long-waves&ui=0' --assert '__hair.check("physics").then((f) => !f.length || (console.error(f.join("\n")), false))'
shot 'hair.html?style=long-waves&ui=0&tier=low' --throttle 4 --eval '<time physics.step and print p95>'
```

`check()` returns a list of failures; empty means pass. For every task that changes what is seen: render a filmstrip of 5 to
8 moments, open it, and compare the motion with `spike/img/`. Look for kinks around fingers, hair inside skin, strands across the face,
jitter, stretched cards, shadows that lag behind.

## Done when

- Every row of DESIGN 11 for the bust passes on all simulated presets, and the timing rows hold at 1x, 4x and 6x.
- Filmstrips of `long-waves`, `wavy-bob`, `ponytail`, `short-curly`: turn, nod, wind, stroke, comb. All reviewed by eye.
- `npx vite build` succeeds and the built page passes the same check.
