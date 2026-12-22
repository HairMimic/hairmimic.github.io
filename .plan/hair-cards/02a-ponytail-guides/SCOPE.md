# 02a SCOPE: Style config, guide growth and the ponytail in curves mode

Kind feature, wave 2, complexity L. Master sections §B2, §B4, §B6, §A2, §G2.
Depends on 01a; blocks 03a. Progress: [TASKS.md](TASKS.md).

## Goal

`generateHair(styleConfig)` turns a config into guide curves, and the ponytail reads correctly as lines.

## Invariant

`growGuides` knows paths and numbers, never style names; the same config and seed give identical arrays.

## Requirements

| id | requirement | master source |
|---|---|---|
| R04 | Guides come from one plain config object with style, length, density, curl, wave, clumpSize, gravity and randomness, and each of them changes the result. | §B2, §A2 |
| R05 | The `ponytail` preset grows guides from the scalp to a tie and on into a hanging tail. | §B2, §V |
| R12 | `curves` mode shows coloured guide lines. | §B4 |
| R21 | `generateHair(styleConfig)` rebuilds guides, cards and stats in one call. | §B6 |
| R28 | Sparse secondary strands (flyaways, wisps) accompany the main hair. | §A2, §V |

## Scope and non-goals

- R04: flat parameters scale the layers of a preset.
- R05: ponytail layers with the gather and tail paths.
- R12: curves mode, coloured by layer and cluster.
- R21: `generateHair(styleConfig)` returns stats.
- R28: wisps at ears and nape, flyaways along the scalp.

Non-goals:

- Other presets (02b, 02c)
- Cards (03a)

## Write set

- `src/hair/styles.js`
- `src/hair/guides.js`
- `src/hair/index.js`
- `src/hair/check.js`
- `src/hair/main.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
ffmpeg -v error -y -ss 0.5 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-0.5.png"
ffmpeg -v error -y -ss 3 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-3.png"
shot 'hair.html?style=ponytail&mode=curves' "$OUT/pony.png" --views left,back
```

## Deliverables and acceptance

- src/hair/styles.js (presets, resolveStyle)
- src/hair/guides.js (growGuides)
- src/hair/index.js (createHairSystem, generateHair, curves mode)

| criterion | verified by |
|---|---|
| Each of the seven flat parameters changes the generated guides | 02a.C.P1.T1 |
| The curves view shows swept scalp hair, a hanging wavy tail and loose wisps | 02a.C.P1.T2 |
| generateHair returns stats after rebuilding everything | 02a.C.P1.T1 |

## Stop conditions

- A flat parameter of §B2 cannot be given a meaning that changes the ponytail.
