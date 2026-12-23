# Plan 4: hair that looks real close up

Master document for `create-plan`. Needs plans 1 to 3. Shared facts: [DESIGN.md](DESIGN.md), sections 4, 6, 11, 13 and above all 15. Tested code
to port: `spike/look.js`, run with `spike/look.sh` (options in `spike/README.md`).

## Purpose

The hair of `hair.html` holds up in a portrait: curves without corners, a hairline that grows out of skin, highlights and back light as on real hair.
The motion stays as it is. If it can be made fast enough, close-ups show thin strands instead of cards.

## Scope

In: card rows, hair shader, baked light, hairline and painted scalp of all styles, tone mapping of the page, checks, README; strands as an optional last module.
Out: solver, gestures, figures, new hairstyles, skin and eyes, WebGPU, friction between single hairs, light-wave glints, hair from photos.

## Requirements

| Id | Must | Requirement |
|---|---|---|
| L-01 | yes | **Smooth curves**: guides are refined for the cards only, rows go where a card would leave the curve (15.1). No corners in the outline of any style in a close-up. Triangle limits of DESIGN 11 hold. The hair itself does not change: `system.blocks` are the same as before. |
| L-02 | yes | The crumpled patch where long hair bends over a shoulder is gone (15.1). |
| L-03 | yes | **Light from a direction**: `see()` takes the place of `occlude()`, for direct and ambient light and for the export (15.3). |
| L-04 | yes | **Light through hair**: R, TT and TRT take the place of the two old highlights (15.2). Light hair glows, evenly and not in blotches, when lit from behind: the crown under a high light, the whole outline under one at head height. The page has a light that shows it. Nothing shines through the head. |
| L-05 | yes | Every style keeps its colour and character under the page's lights: whoever compares old and new sees better light, not other hair. |
| L-06 | yes | Tone mapping on the page, so that light hair does not clip to white; the library works with and without it (15.2). |
| L-07 | yes | **Hairline** of loose styles: fine uneven hairs, thinner growth at the edge, no notch where a parting meets the forehead (15.5). |
| L-08 | yes | **Painted scalp** and stubble end together, without a hard or angular edge, on all styles with short sides (15.5). |
| L-09 | yes | Blond and white hair look right on one long, one curly and one short style, set through the colours that page and URL already have: light hair shows faults of the light that dark hair hides. |
| L-10 | yes | `check.js` covers DESIGN 15.6 (rows, directions, rebuild, frame). All parts of plans 1 to 3 still pass for all 18 styles. |
| L-11 | yes | README: what changed for users of the library. New pictures of all styles in `docs/hair-physics/styles/`. |
| L-12 | no | **Thin strands** in close-ups, driven by the same simulated strands and shader; cards stay for distance and weak hardware (15.4). Only if the gate of module 5 is passed. |

## Constraints

- All constraints of plans 1 to 3: `src/hair` imports only `three`, `three/addons/*` and its own files; no new npm dependency; no code branches on the name of a style; `solver.js` is not touched.
- WebGL2 and `ShaderMaterial`, at most 16 attribute slots with instancing.
- Hairline and scalp are data in `styles.js`. New code only for L-01 to L-04, L-06, L-10 and L-12.
- Strands are off by default in the library.

## Suggested modules (sequential)

1. **Curves**: L-01, L-02
2. **Light**: L-03, L-04, L-05, L-06, L-09
3. **Hairline**: L-07, L-08, one task per group: long loose, bob and lob, pixie and crop, faded sides, tied hair
4. **Finish**: L-10, L-11
5. **Strands**: L-12, optional

Light comes before the hairline: how fine hairs and paint look depends on it. Modules 1 to 4 are complete without module 5, and all of them help it: strands use the
refined curves, the new light and the new hairline.

**The gate of module 5.** Its first task only measures: fewer rows, light per vertex, no strands deep inside, fewer with distance (15.4). If a frame at 1400 x 1000 and pixel ratio 2 stays within
16 ms on the M3 Pro, go on. If not, stop, report times and pictures at pixel ratio 1 and 2, and let the user decide. Do not lower the number of strands until it fits and call that done:
below about 15,000 the gain over cards has to be shown in pictures first.

## How to verify

```sh
docs/hair-physics/spike/look.sh '{"draw":"cards","time":40}'          # the page as it is, with times; alone on the machine
python3 .plan/hair-physics-3-styles/tools/all.py                       # every check for every style, 2 minutes
python3 .plan/hair-physics-3-styles/tools/all.py speed                 # times, alone on the machine
python3 .plan/hair-physics-3-styles/tools/try.py out.png woman '{"style":"long-waves","views":["temple","temple-right","front","quarter"]}'
```

`look.js` changes the page from outside and reads the shader as text: once module 1 or 2 has changed `cards.js` or `material.js`, only `"draw":"cards"` with `"light":"old"` still means something.

Pictures at pixel ratio 2: `shot.mjs`, `sheet.js` and `try.py` draw at 1, where thin hair looks dotted, and that is no fault of the hair.

- **Curves**: outline at jaw and shoulder of `long-waves`, `long-curls`, `short-curly`; compare `system.blocks` with `hashes.py` (triangles may differ, places not).
- **Light**: every style under the page's lights and with nearly only the light from behind, high and at head height, in its own colour and in blond, old and new side by side. A filmstrip of a head turn and of `stroke` on `long-waves`:
  highlights glide along the hair, light does not stick to locks that a hand has lifted.
- **Hairline**: both temples and the forehead of every style, close up. A fresh agent that does not know what was changed gets old and new pictures without names in mixed order and says which look like a wig or cap.

## Done when

- No row of DESIGN 11 or 15.6 is over its limit for any of the 18 styles, or the user has been told the measured value.
- Old and new sheets of all 18 styles were looked at side by side, uncropped.
- The blind reader finds the new hairlines more natural for every group of styles.
- `npx vite build` succeeds and the built page passes the same checks.
- Module 5 is finished, or stopped at its gate with numbers and pictures.
