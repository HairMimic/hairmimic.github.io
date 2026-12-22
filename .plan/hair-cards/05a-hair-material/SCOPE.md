# 05a SCOPE: Atlas, hair shader, cap and the finished ponytail

Kind slice, wave 4, complexity L. Master sections §B5, §B4, §A4, §G4.
Depends on 03a; blocks 07a, 05b, 02b, 02c, 09a. Progress: [TASKS.md](TASKS.md).

## Goal

The ponytail is finished end to end in textured mode. This is the quality gate for the whole plan.

## Invariant

Hair writes depth and is never blended; every scene light and shadow reaches it through three's own light loop.

## Requirements

| id | requirement | master source |
|---|---|---|
| R14 | `textured` mode shows the final alpha-cutout hair. | §B4 |
| R16 | Hair uses a custom ShaderMaterial with alpha test and alphaToCoverage that writes depth. | §B5, §A4 |
| R17 | The hair material has an anisotropic highlight. | §B5, §A4 |
| R18 | The hair material has a root-to-tip colour gradient. | §B5, §A4 |
| R19 | The hair material takes an atlas image (colour and alpha, plus an optional normal map) from a URL. | §B5, §A4, §G4 |
| R29 | A hair cap under the cards keeps bare scalp from showing between them. | §A3 |

## Scope and non-goals

- R14: textured mode.
- R16: ShaderMaterial, alpha test, alphaToCoverage, depth writes.
- R17: two-lobe highlight along the strand.
- R18: root and tip colours.
- R19: `loadAtlas(url, normalUrl)` and the tile table.
- R29: cap mesh coloured like the roots, soft at the hairline.

Non-goals:

- Procedural fallback (05b)
- Other styles
- Strand-level transparency sorting

## Write set

- `src/hair/atlas.js`
- `src/hair/material.js`
- `src/hair/index.js`
- `src/hair/cards.js`
- `src/hair/guides.js`
- `src/hair/styles.js`
- `src/hair/check.js`
- `src/hair/main.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
ffmpeg -v error -y -ss 9 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-9.png"
ffmpeg -v error -y -ss 11 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-11.png"
ffmpeg -v error -y -ss 13 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-13.png"
shot 'hair.html?style=ponytail&mode=textured' "$OUT/tex.png" --views left,back,right
```

## Deliverables and acceptance

- src/hair/atlas.js (tile table, loadAtlas)
- src/hair/material.js (hair ShaderMaterial, depth material, cap material)
- textured mode in src/hair/index.js

| criterion | verified by |
|---|---|
| The textured ponytail shows V1a to V1d | 05a.C.P1.T1 |
| Hair keeps its density at 0.3 zoom | 05a.C.P1.T2 |
| The atlas comes from image URLs | 05a.C.P1.T1 |

## Stop conditions

- After tuning density, tiles, widths, occlusion and highlight, one of V1a to V1d still fails. Record what was tried; do
  not start another style.
