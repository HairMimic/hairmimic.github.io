# 05b SCOPE: Thin strands in close-ups

Kind feature, wave 6, complexity L. Master sections §L-12, §15.4.
Depends on 05a; blocks none. Progress: [TASKS.md](TASKS.md).

## Goal

Close up, hair is drawn as thin strands that move with the same physics and take the same light.

## Invariant

Without the option nothing changes: same triangles, same picture, same time.

## Requirements

| id | requirement | master source |
|---|---|---|
| R13 | Close-ups show thin strands instead of cards, driven by the same simulated strands and shader; cards stay for distance and weak hardware, and strands are off by default in the library. | L-12, DESIGN 15.4 |

## Scope and non-goals

- R13: strands as an option of the hair system and the page, for close-ups, with cards for distance and weak hardware.

Non-goals:

- Hair-hair friction
- WebGPU

## Write set

- `src/hair`
- `docs/hair-physics`

## Commands

```sh
python3 .plan/hair-physics-4-look/tools/look.py curves <folder> --styles all
python3 .plan/hair-physics-4-look/tools/strands.py <folder>
```

## Deliverables and acceptance

- strands as a finer level of detail in src/hair

| criterion | verified by |
|---|---|
| In a close-up all styles show strands that look better than cards | 05b.C.P1.T1 |
| A frame with strands takes at most 16 ms at 1400 x 1000 and pixel ratio 2 | 05b.C.P1.T2 |

## Stop conditions

- The gate of 05a is not passed and the user has not decided: do not start.
