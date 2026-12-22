# 01a SCOPE: Mesh distance field and CPU throttling

Kind foundation, wave 0, complexity S. Master sections P-01, P-02.
Depends on none; blocks 02a. Progress: [TASKS.md](TASKS.md).

## Goal

A fast, correct signed distance to the bust, and a way to test as if on weak hardware.

## Invariant

A point has a negative distance only if it is really inside the body, also next to the bust's open cut.

## Requirements

| id | requirement | master source |
|---|---|---|
| R01 | src/hair/sdf.js gives a mesh distance field with the open-edge rule; the bust takes at most 400 ms and is built once per head. | P-01 |
| R02 | shot.mjs has --throttle <n>, which slows the page's CPU n times. | P-02 |

## Scope and non-goals

- distance field of any indexed triangle mesh, open ones included (R01)
- CPU throttling for checks (R02)

Non-goals:

- Growing hair with it: `createHeadField` stays for that.

## Write set

- `src/hair/sdf.js`
- `.plan/hair-cards/tools/shot.mjs`
- `.plan/hair-physics-1-core/tools`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); `node .plan/hair-physics-1-core/tools/compare.mjs <before> <after>`.

## Deliverables and acceptance

- src/hair/sdf.js
- shot.mjs --throttle

| criterion | verified by |
|---|---|
| The space below the bust's open cut counts as outside, skull and neck as inside | 01a.C.P1.T1 |
| The bust's field takes at most 400 ms | 01a.B.P1.T2 |
| A page can be slowed down for a check | 01a.B.P1.T1 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: record the measured value in HARNESS.md, tell the user, go on.
