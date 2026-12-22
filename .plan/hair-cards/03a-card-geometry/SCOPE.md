# 03a SCOPE: Guides to ribbon cards and solid mode

Kind feature, wave 3, complexity M. Master sections §B3, §B4, §A3, §G3.
Depends on 02a; blocks 05a. Progress: [TASKS.md](TASKS.md).

## Goal

Every guide becomes a clean ribbon in one BufferGeometry, shown lit and coloured in solid mode.

## Invariant

One BufferGeometry holds all cards; cards never share vertices; uv is always (length, width).

## Requirements

| id | requirement | master source |
|---|---|---|
| R09 | Each card is a ribbon extruded along a guide, with uv U = length 0 to 1 and V = width 0 to 1. | §B3, §A3 |
| R10 | Cards support width taper, optional twist and orientation control. | §B3, §A3 |
| R11 | Cards get more cross-sections where the guide bends more. | §B3, §A3 |
| R13 | `solid` mode shows untextured cards in bright colours that separate layers and clusters. | §B4, §V |

## Scope and non-goals

- R09: one ribbon per guide with uv U = length, V = width.
- R10: taper, twist and roll per layer; width axis from the outward normal.
- R11: sections placed by turning angle.
- R13: lit solid mode with palette colours per cluster.

Non-goals:

- Atlas coordinates and hair shading (05a)
- Levels of detail (06a)

## Write set

- `src/hair/cards.js`
- `src/hair/index.js`
- `src/hair/guides.js`
- `src/hair/styles.js`
- `src/hair/check.js`
- `src/hair/main.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
ffmpeg -v error -y -ss 0.5 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-0.5.png"
shot 'hair.html?style=ponytail&mode=solid' "$OUT/solid.png" --views left,back
```

## Deliverables and acceptance

- src/hair/cards.js (buildCards)
- solid mode in src/hair/index.js

| criterion | verified by |
|---|---|
| Cards lie along the guides without flips or pinches, coloured by layer and cluster | 03a.C.P1.T1 |
| A curled guide gets more cross-sections than a straight one of the same length | 03a.B.P1.T2 |

## Stop conditions

- Guides from 02a contain repeated points or flips that no frame method can absorb (fix them there).
