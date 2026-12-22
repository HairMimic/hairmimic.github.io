# 02b SCOPE: short-curly and afro-fade presets

Kind feature, wave 6, complexity M. Master sections §B2, §V.
Depends on 05a; blocks 06a. Progress: [TASKS.md](TASKS.md).

## Goal

Two short styles built from a coil layer and a fade layer.

## Invariant

Both presets are data. A change to the generator must help every style and leave the ponytail's checks passing.

## Requirements

| id | requirement | master source |
|---|---|---|
| R06 | The `short-curly` and `afro-fade` presets generate their hairstyles. | §B2, §V |

## Scope and non-goals

- R06: a coil layer (both presets) and a fade layer (`afro-fade`).

Non-goals:

- Beard or eyebrows

## Write set

- `src/hair/styles.js`
- `src/hair/guides.js`
- `src/hair/cards.js`
- `src/hair/material.js`
- `src/hair/index.js`
- `src/hair/check.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
ffmpeg -v error -y -ss 17 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-17.png"
ffmpeg -v error -y -ss 25 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-25.png"
ffmpeg -v error -y -ss 27 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-27.png"
shot 'hair.html?style=afro-fade&mode=textured' "$OUT/fade.png" --views left,back
```

## Deliverables and acceptance

- short-curly and afro-fade presets in src/hair/styles.js

| criterion | verified by |
|---|---|
| afro-fade shows V2a and V2b; short-curly shows V2a over the whole scalp | 02b.C.P1.T1 |

## Stop conditions

- V2a or V2b cannot be reached inside 60000 triangles.
