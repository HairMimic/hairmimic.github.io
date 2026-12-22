# 06a SCOPE: Levels of detail, buffer reuse and budgets

Kind feature, wave 7, complexity M. Master sections §B6, §B8, §A6, §G5.
Depends on 02b, 02c; blocks 08a. Progress: [TASKS.md](TASKS.md).

## Goal

Every preset rebuilds fast, stays inside its triangle budget and costs nothing extra per frame.

## Invariant

All levels come from the same guides, so changing level never changes the hairstyle.

## Requirements

| id | requirement | master source |
|---|---|---|
| R22 | A rebuild at default density takes at most 150 ms for every preset on the development machine. | §B6 |
| R27 | Hair is BufferGeometry and the frame loop allocates nothing. | §B8 |
| R30 | Three levels of detail (hero, mid, far) switch by camera distance. | §A6, §G5 |

## Scope and non-goals

- R22: 150 ms per rebuild for every preset.
- R27: typed arrays and geometries are reused; the frame loop allocates nothing.
- R30: hero, mid and far cards under `THREE.LOD`.

Non-goals:

- Impostors
- KTX2 texture compression
- Worker threads

## Write set

- `src/hair/cards.js`
- `src/hair/index.js`
- `src/hair/guides.js`
- `src/hair/roots.js`
- `src/hair/styles.js`
- `src/hair/main.js`
- `src/hair/check.js`
- `src/hair/gui.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
# budget and idle-heap commands: see DESIGN.md
```

## Deliverables and acceptance

- three card geometries under a three.js LOD object
- buffer reuse in cards.js and index.js

| criterion | verified by |
|---|---|
| All four presets rebuild in at most 150 ms (median of 10) with at most 60000 hero triangles | 06a.C.P1.T1 |
| 300 idle frames grow the heap by less than 2 MB and 20 rebuilds leak no geometry | 06a.C.P1.T2 |
| Mid detail has at most half and far detail at most a fifth of the hero triangles | 06a.B.P1.T1 |

## Stop conditions

- A preset needs more than 60000 triangles to keep its §V features. Bring the numbers to the user instead of raising the budget.
