# 05b SCOPE: Procedural fallback atlas

Kind feature, wave 5, complexity S. Master sections §B5.
Depends on 05a; blocks 08a. Progress: [TASKS.md](TASKS.md).

## Goal

Hair renders without any image file.

## Invariant

`makeAtlas` fills the same tiles as the image atlas, so no style needs to know which one is in use.

## Requirements

| id | requirement | master source |
|---|---|---|
| R20 | When no atlas image is available, a procedural generator supplies an equivalent texture. | §B5 |

## Scope and non-goals

- R20: generate colour, alpha and normals, and use them when the image is missing or `atlas=procedural`.

Non-goals:

- Matching the bundled atlas strand for strand

## Write set

- `src/hair/atlas.js`
- `src/hair/main.js`
- `src/hair/index.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
shot 'hair.html?style=ponytail&mode=textured&atlas=procedural' "$OUT/proc.png" --views left
```

## Deliverables and acceptance

- src/hair/atlas.js (makeAtlas)

| criterion | verified by |
|---|---|
| A missing atlas image still gives textured hair | 05b.C.P1.T1 |

## Stop conditions

- none known; a failing check here is a bug to fix.
