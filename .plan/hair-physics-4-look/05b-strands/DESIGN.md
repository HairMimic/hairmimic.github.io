# 05b DESIGN

Completed in Stage A, 2026-12-24, from the numbers of 05a (DESIGN 15.4).

## Interfaces

| what | rule |
|---|---|
| `hair.setStrands(count)` | thin strands for close-ups, `count` on the whole head; 0 = only cards, the default. README names the price |
| `hair.html?strands=1` and a switch in the menu | 30,000 |
| `setMode()`, `setDetail()` | strands belong to the finest level of `textured`; every other mode or level shows none |

In the code a thin strand is a **hair** (`hairs.js`), because `strands.js` already holds those that the solver moves.

## Decisions

- Hairs lie **on** the cards. While they show, cards move up to 0.25 cm away from the camera (uniform `behind`, times `bind.y`, so that nothing sinks into the skin at the roots).
- Cards fill gaps, cast the shadow, and are all there is farther away. The number of hairs grows from none at 190 cm (where the middle level of detail begins) to all at 110 cm. Hairs lie in the
  buffer in random order, so the first n of them are a fair sample: `setDrawRange()` is all it takes.
- Light per vertex, with three's own loop over all lights (the same GLSL as for cards), so every kind of light and shadow works.
- Weak hardware: only cards when physics runs in the tier `low` or `minimal`.
- A new hairstyle shows cards at once; hairs follow 150 ms after the last one, within half a second. A slider that is dragged never waits for them.
- `src/hair` without `setStrands()`: same triangles, same pictures, one uniform more.

## Files

| path | change | requirement |
|---|---|---|
| `src/hair/hairs.js` | new: cuts cards, shows as many hairs as the distance asks for | R13 |
| `src/hair/material.js` | GLSL of the light shared by both, `behind`, `createThinMaterial()` | R13 |
| `src/hair/index.js`, `atlas.js` | `setStrands()`; `RECIPES` exported: how many hairs a tile shows | R13 |
| `src/hair/main.js`, `gui.js`, `README.md` | option of the page, words | R13 |
