# MASTER_PLAN

Derived from `docs/hair-physics/PLAN-1-CORE.md` on 2026-12-22.

## 1. Objective

The hair of hair.html moves with the head, in the wind and under a stroking and a combing test hand, on the existing bust. The hand is made of plain capsules; plan 2 replaces it with the character's own hand.

Done means: `hair.html` opens with moving hair for every style that is long enough; head motion, wind and a test hand can be chosen
in the GUI and the URL; `__hair.check("physics")` is empty for every simulated preset, on the dev and the built page.

## 2. Principles

1. The spike is tested code: port it, do not derive it again (DESIGN 0).
2. `solver.js` has no imports, gives the same result for the same input, and allocates nothing while stepping (P-05, constraints).
3. Without physics everything looks and works as before (P-09, constraints).
4. Numbers come from deterministic stepping, and every visual task is also judged by eye (DESIGN 11).
5. Limits are reported when missed, never loosened (user's rule).

## 3. Facts

- `src/hair` grows guides (`guides.js`), builds cards in three detail levels (`cards.js`), draws them with one shader (`material.js`); `index.js` ties it together. Baseline: all check parts pass, ponytail 58,938 triangles, rebuild about 100 ms.
- Wind today is `swayed()` in `material.js`, a vertex wobble; it goes away (P-06).
- `docs/hair-physics/spike/` runs here: 308 strands, 6,131 particles, 4.9 ms median, 6.1 p95 (measured 2026-12-22).
- Collision today is one radius per direction (`head.js`): good for growing, wrong as a collider (DESIGN 7).
- `check.js` guards every preset; its part `sway` is replaced by `physics` (P-16).

## 4. Architecture

```
growGuides -> createStrands -> drape -> outward pass, occlude, buildCards (+ core, bind)     style change
motion.js, gesture.js -> physics.update -> solver.step -> strand texture -> vertex shaders   every frame
```

| component in `src/hair` | module | interface |
|---|---|---|
| `sdf.js` | 01a | `meshSdf(geometry, cell)` -> `(x, y, z, out?) => cm` |
| `strands.js`, `block.line` | 02a | `createStrands(blocks, options)` -> `{ strands, of }`; `block.bind` per guide sample |
| `solver.js` | 03a | `createSolver(strands, sdf, params)` |
| `follow.js`, attributes `core`, `bind` | 04a | strand texture, GLSL, `followStrands(material)` |
| `physics.js` | 05a | `createPhysics(system)` -> `{ update, step, reset, stats, dispose }` |
| `motion.js`, `gesture.js` | 06a | drivers as functions of simulated time |
| GUI, URL, `check.js`, README | 07a | what the user touches |

Units are cm and s. Hair space is the space of the bust and of all presets (DESIGN 4).

## 5. Order of execution

One chain: each wave consumes the one before.

| wave | content | gate |
|---|---|---|
| 0 | 01a ground | field right above and below the open cut, at most 400 ms |
| 1 | 02a strands, data, long-waves | strands for every simulated preset, long-waves good while still, old presets unchanged |
| 2 | 03a solver | equals the spike; drift, stretch and depth hold in the bench |
| 3 | 04a follow | shader picture equals CPU skinning |
| 4 | 05a runtime | real time, sleeps, drapes once |
| 5 | 06a drivers | filmstrips look right |
| 6 | 07a finish | `check()` empty on dev and built page |

## 6. Acceptance

In: distance field, strands, solver, following cards, stepping and tiers, draping, wind, head motion, test hand, `long-waves`, GUI,
checks, README. Out: characters, arms and finger animation (plan 2), further styles (plan 3), worker, WebAssembly, GPU solver.

| id | criterion | verified by |
|---|---|---|
| A-1 | every row of DESIGN 11 for the bust passes on all simulated presets | 07a.B.P1.T2 |
| A-2 | the timing rows hold at 1x, 4x and 6x | 07a.C.P1.T1 |
| A-3 | filmstrips of long-waves, wavy-bob, ponytail, short-curly: turn, nod, wind, stroke, comb, reviewed by eye | 06a.C.P1.T1, 07a.C.P1.T3 |
| A-4 | `npx vite build` succeeds and the built page passes the same check | 07a.C.P1.T2 |
| A-5 | styles without physics are unchanged | 02a.C.P1.T1, 04a.B.P1.T1, 07a.B.P1.T1 |

The plan is complete when every module is DONE (or BLOCKED on something outside the plan's control)
and every criterion above holds.
