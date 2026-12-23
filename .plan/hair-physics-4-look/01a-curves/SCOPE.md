# 01a SCOPE: Smooth curves and rows where a card would leave them

Kind feature, wave 1, complexity M. Master sections §L-01, §L-02, §15.1.
Depends on none; blocks 02a. Progress: [TASKS.md](TASKS.md).

## Goal

Cards are built from guides refined on a Catmull-Rom curve, with rows where the card would leave the curve, and no crumpled patch at the shoulder.

## Invariant

The places in `system.blocks` are the same as before for every style on every body (`checks.py places`).

## Requirements

| id | requirement | master source |
|---|---|---|
| R01 | Cards follow refined guides: no corner in the outline of any style in a close-up, triangle limits of DESIGN 11 hold, the places in system.blocks are the same as before. | L-01, DESIGN 15.1 |
| R02 | The crumpled patch where long hair bends over a shoulder is gone. | L-02, DESIGN 15.1 |

## Scope and non-goals

- R01: `refine()` between guides and cards; rows by distance from the curve and by turn; triangle limits on all three bodies.
- R02: a width axis that does not flip or shake where a strand runs along its outward direction.

Non-goals:

- The shader (02a)
- Any change to system.blocks: places stay as they are

## Write set

- `src/hair/cards.js`
- `src/hair/index.js`
- `docs/hair-physics/DESIGN.md`
- `.plan/hair-physics-4-look/tools`

## Commands

```sh
python3 .plan/hair-physics-4-look/tools/look.py curves <folder> --styles long-waves     # close-ups, old above new
python3 .plan/hair-physics-4-look/tools/checks.py                                       # every check, every style
python3 .plan/hair-physics-4-look/tools/checks.py places                                # guides where they were?
```

## Deliverables and acceptance

- refine() and a new chooseSections() in src/hair/cards.js
- a width axis that stays calm where hair runs along its outward direction

| criterion | verified by |
|---|---|
| No outline of any style shows corners in a close-up at pixel ratio 2 | 01a.C.P1.T1 |
| Long hair bends over the shoulder without a crumpled patch | 01a.C.P1.T1 |
| All checks pass, triangle limits included, and places of all guides are the same as before | 01a.C.P1.T3 |

## Stop conditions

- A style stays over its triangle limit with every lever of DESIGN.md: record the number, tell the user, go on with the rest.
