# MASTER_PLAN

Derived from `docs/hair-physics/PLAN-4-LOOK.md` on 2026-12-23.

## 1. Objective

The hair of hair.html holds up in a portrait: curves without corners, a hairline that grows out of skin, highlights and back light as on real hair, with the motion as it is; and thin strands in close-ups if they can be made fast enough.

Somebody who opens `hair.html` and zooms in sees hair: no corners, no crumpled patch, no cap edge at the forehead, light that glides along the strands and
glows through light hair from behind. Everything still moves as before.

## 2. Principles

1. The motion stays as it is: `solver.js` is not touched, `system.blocks` keep their places (L-01).
2. `src/hair` imports only `three`, `three/addons/*` and its own files. No new npm dependency.
3. WebGL2, `ShaderMaterial`, at most 16 attribute slots with instancing.
4. No code branches on the name of a style. Hairline and scalp are data in `styles.js` (L-07, L-08).
5. The library works with and without tone mapping (L-06); strands are off by default (L-12).
6. The number of strands is not lowered until it fits and called done: below about 15,000 the gain over cards has to be shown in pictures first.

## 3. Facts

| fact | where |
|---|---|
| a guide has 20 to 24 points, nearly every one is a card row: corners | DESIGN 15.1 |
| `refine()`, `see()`, `lobes()`, `split()` ran in the real page | `docs/hair-physics/spike/look.js` |
| "at the latest after 20 degrees" alone puts `long-waves` on the man at about 90,560 triangles, limit 90,000; `afro-fade` over 60,000 | DESIGN 15.1, hashes of 2026-12-23 |
| `NeutralToneMapping` takes nearly the whole smallest channel from dark colours: `#442b1d` becomes `#3d1e03` | `tonemapping_pars_fragment.glsl.js` |
| a rebuild takes 33 to 91 ms, the slowest frame of the solver 4.3 ms (p95) | measured 2026-12-23, alone |
| all 149 checks pass before the plan | `all.py` of plan 3 |

## 4. Architecture

```
growGuides -> strands, drape -> system.blocks -> see() -> refine() -> buildCards() x 3 levels -> material.js
                                  (untouched)    02a      01a         rows 01a, seen 02a       R, TT, TRT 02a
styles.js: hairline layers, cap, thin, fade 03a       main.js: tone mapping, rim light 02a      check.js, README 04a
```

`block.seen` (4 numbers per guide point: light from direction l arrives with the share w + dot(xyz, l)) and `block.open` (one number: ambient light, wind,
export) are written by `see()`; the cards carry them as the attributes `seen` and `shade.x`.

## 5. Order of execution



| wave | content | gate |
|---|---|---|
| 1 | curves (01a) | no corners in close-ups, triangles under their limits on all bodies. First, because light and strands use the refined curves |
| 2 | light (02a) | blond hair glows evenly from behind, every style keeps its colour. Before the hairline: how fine hair and paint look depends on it |
| 3 | hairline (03a) | a blind reader prefers the new hairline in every group |
| 4 | finish (04a) | all checks pass on the page and on the built page. Complete without strands |
| 5 | gate (05a) | times and pictures of strands beside cards |
| 6 | strands (05b) | only if the gate is passed, or the user says so |

## 6. Acceptance

In scope: card rows, hair shader, baked light, hairline and painted scalp of all styles, tone mapping of the page, checks, README; strands as an optional last
module. Out of scope: solver, gestures, figures, new hairstyles, skin and eyes, WebGPU, friction between single hairs, glints, hair from photos.

| id | criterion | verified by |
|---|---|---|
| A-1 | no row of DESIGN 11 or 15.6 is over its limit for any style, or the user knows the value | 04a.C.P1.T1 |
| A-2 | old and new sheets of all 18 styles were looked at side by side, uncropped | 04a.C.P1.T2 |
| A-3 | the blind reader finds the new hairlines more natural for every group | 03a.C.P1.T1 |
| A-4 | `npx vite build` succeeds and the built page passes the same checks | 04a.C.P1.T3 |
| A-5 | module 5 is finished, or stopped at its gate with numbers and pictures | 05a.C.P1.T1 |

The plan is complete when every module is DONE (or BLOCKED on something outside the plan's control)
and every criterion above holds.
