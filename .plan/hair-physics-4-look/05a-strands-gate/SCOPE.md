# 05a SCOPE: The gate: can thin strands be fast enough

Kind slice, wave 5, complexity M. Master sections §L-12, §15.4.
Depends on 04a; blocks 05b. Progress: [TASKS.md](TASKS.md).

## Goal

A measured answer: how long a frame with strands takes at 1400 x 1000 and pixel ratio 1 and 2, and what it looks like.

## Invariant

`src/hair` is not changed: the bench works on the finished page from outside.

## Requirements

| id | requirement | master source |
|---|---|---|
| R12 | Before strands are built, a frame with them is measured at 1400 x 1000 and pixel ratio 2 on the M3 Pro against 16 ms; if it takes longer, work stops there and the user decides on times and pictures at pixel ratio 1 and 2. | Gate of module 5 |

## Scope and non-goals

- R12: times of a frame with strands beside cards from the same run, at pixel ratio 1 and 2, and pictures of both.

Non-goals:

- Changing src/hair
- Fewer than 15,000 strands without pictures that show the gain over cards

## Write set

- `.plan/hair-physics-4-look/tools`
- `docs/hair-physics/DESIGN.md`

## Commands

```sh
python3 .plan/hair-physics-4-look/tools/strands.py <folder>      # written in 05a.B.P1.T1; alone on the machine
```

## Deliverables and acceptance

- a test bench in the plan's tools
- times and pictures

| criterion | verified by |
|---|---|
| Times at pixel ratio 1 and 2 and pictures of strands beside cards exist, from one run on an otherwise idle machine | 05a.C.P1.T1 |

## Stop conditions

- Over 16 ms at 1400 x 1000 and pixel ratio 2 with every way of DESIGN 15.4: stop, show times and pictures, let the user decide.
