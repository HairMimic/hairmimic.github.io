# 02c SCOPE: wavy-bob preset and custom styles

Kind feature, wave 6, complexity M. Master sections §B2, §V.
Depends on 05a; blocks 06a. Progress: [TASKS.md](TASKS.md).

## Goal

The layered wavy bob, plus styles supplied as data by the caller.

## Invariant

A custom style goes through exactly the same code as a preset.

## Requirements

| id | requirement | master source |
|---|---|---|
| R07 | The `wavy-bob` preset generates its hairstyle. | §B2, §V |
| R08 | `style: "custom"` generates hair from a layer list in the config, without code changes. | §B2 |

## Scope and non-goals

- R07: `wavy-bob` with under, main and top layers and a fringe.
- R08: `style: "custom"` with `layers`; wrong names fail with a clear error.

Non-goals:

- Collision with shoulders for long loose hair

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
ffmpeg -v error -y -ss 31 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-31.png"
ffmpeg -v error -y -ss 39 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-39.png"
ffmpeg -v error -y -ss 41 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-41.png"
ffmpeg -v error -y -ss 45 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-45.png"
shot 'hair.html?style=wavy-bob&mode=textured' "$OUT/bob.png" --views left,back,front
```

## Deliverables and acceptance

- wavy-bob preset
- custom style support with clear errors

| criterion | verified by |
|---|---|
| wavy-bob shows V3a to V3d | 02c.C.P1.T1 |
| A custom layer list generates hair; a bad one fails with a named error | 02c.B.P1.T2 |

## Stop conditions

- One of V3a to V3d still fails after tuning lift, swirl, clumping, widths and tiles. Record what was tried.
