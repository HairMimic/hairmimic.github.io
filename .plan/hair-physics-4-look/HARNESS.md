# HARNESS: what failed, what does not work, what not to do

Read this before every task. Each row is something that already failed, errored, did not work or is
not appropriate in this repository, and what to do instead. Do not retry a row's approach unless the
row says it is resolved.

Add a row the moment you hit one (rows from `verify-fail`, `block` and failed releases are added
automatically):

```sh
python3 .plan/hair-physics-4-look/tools/plan_tool.py harness <task-or-module-id> --what '<what failed and the error, one line>' --instead '<what works instead>'
```

Never delete a row. When a problem is fixed, add a new row for the same id saying `resolved: <how>`.

## Known at planning time

- Everything in the HARNESS.md files of `.plan/hair-cards`, `.plan/hair-physics-1-core`, `-2-character` and `-3-styles` still applies.
- **`spike/look.js` patches the shader as text**: once 01a or 02a has changed `cards.js` or `material.js` it only runs in the copy from before.
- **`shot.mjs`, `sheet.js`, `try.py` draw at pixel ratio 1**: thin hair looks dotted there. Use `tools/look.py`.
- **`hashes.py` prints triangles as well**: they change with every new rule for rows. `checks.py places` compares guides only.
- **DESIGN 15.1 counts triangles on the woman**; the man's head is larger (`long-waves` 80,356 instead of 75,390).
- **`NeutralToneMapping` is not neutral for dark hair**: below 0.08 it takes nearly the whole smallest channel away.
- **Do not raise `samples` in `styles.js`** for smoother curves: other hair grows (DESIGN 15.1).
- **Do not refine `system.blocks` themselves**: strands, `feelHair()`, `carry()` and the checks read them.
- **Opaque strands are not faster** (DESIGN 15.4). Do not try that again.
- **`check("cards")` calls `buildCards()` on blocks without `open`, `seen` and `bind`**: every new field needs a fallback.
- **`physics.use()` calls `system.build()` in the middle of a motion**, on slow machines: nothing slow may be added there.
- **A folder named `before` gives a blind reader the answer**: copy pictures to neutral names first.

## Log

| date | id | what failed / not to do | instead |
|---|---|---|---|
| 2026-12-23 | 01a.B.P1.T3 | pulling the width axis of a card by centimetres travelled instead of per row: cards lag behind where hair winds tightly (dark lines in the plait, patches above the ear of low-bun and pixie) | the old pull per row; rows follow the bends anyway |
| 2026-12-23 | 01a.B.P1.T1 | refining whole blocks and choosing rows among the refined points: a wave crest turns 13.5 degrees per point, so only one fits under 20; long-waves 131,250 triangles | rows anywhere on the curve, hidden hair counts 0.4 (chooseSections) |
| 2026-12-23 | 01a.B.P1.T1 | uniform Catmull-Rom makes loops where two points of a guide lie close together: 155 degrees between two rows, in buns, plait and at the shoulder | centripetal: pace by the square root of the distance |
| 2026-12-23 | 01a.B.P1.T3 | cards lying flat on the shoulder (outward = surface of the body): torn where hair comes down on it, a mosaic of overlapping cards on top | leave turnOutward alone; ease the hairpins of the guides for drawing |
| 2026-12-23 | 01a.B.P1.T3 | easing sharp bends of all hair: reshapes buns by 3.5 cm and flattens the waves of wavy-bob | only long hair near the body, and tied hair, which may only move outwards |
| 2026-12-23 | 01a.B.P1.T2 | judging rows by the corner between two pieces of a card: twice the limit where a bend peaks at a row, although nothing is visible | distance from the curve, and the turn of the attribute strand between two rows, for pieces that leave the curve by over 0.01 cm |
| 2026-12-23 | 02a.B.P1.T2 | a test that switches castShadow or shadowMap off on the running page gets black hair; the code from before does so, too | draw once after the change of hairstyle and before the switch; the README example, without shadows from the start, is fine |
| 2026-12-23 | 02a.B.P1.T1 | judging blotches: a card had one share of light across its whole width, so single cards stood out at the edge of the glow | block.light() at both edges of every row |
| 2026-12-23 | 02a.A.P1.T1 | NeutralToneMapping: brown hair turns orange, a red pixie fire red, black hair purple | only its shoulder above 0.8, as CustomToneMapping in main.js |
| 2026-12-23 | 03a.B.P1.T2 | fine hairs along the hairline combed like the hair behind them: hidden under the front locks, or on top of them in the light colour of tips | comb them down over the skin (comb), darker (light) |
| 2026-12-23 | 03a.B.P1.T2 | fine hairs grown down over the notch of a parting look like stitches; a single long strand hangs across the eye | close the notch with paint that begins 0.6 cm outside the hairline, and let the front layer grow thinner and less regular (thin, randomness) |
| 2026-12-23 | 03a.B.P2.T1 | fine hairs that leave the edge at an angle, 9 per cm2 and all about as long: a fur trim along the forehead | sparse (4 to 5 per cm2), darker, single hairs of uneven length |
