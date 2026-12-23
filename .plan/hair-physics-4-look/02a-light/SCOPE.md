# 02a SCOPE: Light from a direction, and light through hair

Kind feature, wave 2, complexity L. Master sections §L-03, §L-04, §L-05, §L-06, §L-09, §15.2, §15.3.
Depends on 01a; blocks 03a. Progress: [TASKS.md](TASKS.md).

## Goal

Every point of hair knows from which side light reaches it; the shader reflects light, lets it through and gives it back from the far wall; the page shows it without clipping.

## Invariant

With the light of the page a style has the colour it had, and no light reaches hair on the far side of the head.

## Requirements

| id | requirement | master source |
|---|---|---|
| R03 | see() takes the place of occlude(): light from a direction, for direct light, ambient light, wind and export. | L-03, DESIGN 15.3 |
| R04 | R, TT and TRT take the place of the two old highlights: light hair glows evenly when lit from behind (crown under a high light, whole outline under one at head height), the page has a light that shows it, nothing shines through the head. | L-04, DESIGN 15.2 |
| R05 | Every style keeps its colour and character under the page's lights. | L-05 |
| R06 | Tone mapping on the page keeps light hair from clipping to white; the library works with and without it. | L-06, DESIGN 15.2 |
| R09 | Blond and white hair look right on one long, one curly and one short style, set through the colours of page and URL. | L-09 |

## Scope and non-goals

- R03: `see()` with four numbers per point, for direct and ambient light, wind and export.
- R04: three lobes in place of two highlights; a page light that shows the glow.
- R05: factors tuned on dark, brown and blond hair together, then checked on all 18 styles.
- R06: tone mapping in `main.js` only.
- R09: blond and white on a long, a curly and a short style.

Non-goals:

- New colours for the styles
- Hairline and scalp (03a)
- The solver

## Write set

- `src/hair/cards.js`
- `src/hair/material.js`
- `src/hair/index.js`
- `src/hair/physics.js`
- `src/hair/export.js`
- `src/hair/main.js`
- `docs/hair-physics/DESIGN.md`

## Commands

```sh
python3 .plan/hair-physics-4-look/tools/look.py light <folder> --lamps page,back,low     # close-ups, old above new
python3 .plan/hair-physics-4-look/tools/checks.py                                       # every check, every style
python3 .plan/hair-physics-4-look/tools/checks.py places                                # guides where they were?
```

## Deliverables and acceptance

- see() instead of occlude() in src/hair/cards.js
- R, TT and TRT in src/hair/material.js
- tone mapping and a light for the glow in src/hair/main.js

| criterion | verified by |
|---|---|
| Lit from behind, light hair glows evenly at the crown or along the whole outline, and nothing shines through the head | 02a.C.P1.T2 |
| Side by side, every style has its colour and character | 02a.C.P1.T1 |
| Blond and white hair look right on a long, a curly and a short style and do not clip | 02a.C.P1.T3 |
| Shares of light, rebuild and frame keep to DESIGN 15.6 | 02a.C.P1.T5 |

## Stop conditions

- `see()` cannot be made to fit into the 150 ms of a rebuild: tell the user the number.
