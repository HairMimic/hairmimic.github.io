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
| 2026-12-23 | 03a.B.P2.T1 | fine hairs over the forehead where a lock lies along the hairline (long-straight, pixie, curtains), at any density and angle: lashes or saw teeth | only the soft tone of the paint under the lock (cap [-0.35, 0.6]) |
| 2026-12-23 | 03a.B.P2.T1 | curls of 2 cm pitch on hairs of 2.4 cm: angular wire | a flat wave (wave 0.18, waveLength 2.4) |
| 2026-12-23 | 03a.C.P1.T2 | lob-bangs, front thin 0.8: one lock lies on the edge of the bust shoulder and slips off 2.5 s after a turn (5.2 cm/s, limit 5) | thin 0.5; settle.py-like trial of a few variants with check(physics) takes 7 s |
| 2026-12-23 | 03a.B.P2.T4 | starting the big cards of side-part and quiff 0.4 to 0.6 cm behind the hairline, so that fine hairs stand in front: stepped lumps | narrow roots (taper [0.25, 1, ...]) of the same cards |
| 2026-12-23 | 03a.C.P1.T1 | stubble: paint from -0.2 or -0.4 cm on. A blind reader still preferred the old picture; the last hairs stood on bare skin | paint from -0.5 cm, where the last stubble ends, slowly to full at 0.6 |
| 2026-12-23 | 03a.C.P1.T1 | denser and less thinned hairs along the hairline of the black ponytail (9 per cm2, thin 0.3): reads as a cap | separate hairs (8, thin 0.7) and the paint hidden behind them, farther at the temples |
| 2026-12-23 | 03a.C.P1.T2 | Vector3.toArray() without an argument in createCap(): from then on growing and card building took half as long again (V8 no longer optimises toArray for typed arrays); buzz 76 -> 113 ms, long-curls over the limit | write x, y, z yourself; never call toArray() bare in code that runs before or beside the builders. Bisect by swapping files into a copy of the page |
| 2026-12-23 | 05a.B.P1.T2 | measuring "opaque" with blending on, or in a canvas with alpha: the GPU lights hidden hair as well, cards 14.0 instead of 7.7 ms, strands 32 instead of 21 | canvas without alpha (page), NoBlending (material.onBeforeRender) |
| 2026-12-23 | 04a.C.P1.T2 | buns: nearly all hair there counts as hidden (openness under 0.4) and got 0.4 of the rows: dark cards from inside cut through light ones, harsh streaks. No check saw it, they look at hair with openness over 0.8 | WOUND in cards.js: 0.55 of the rows, and wound hair blocks light only 0.4 times as much |
| 2026-12-23 | 05b.B.P1.T1 | thin strands on every tile: stubble becomes fur, airy locks solid, a tied hairline gets teeth | none on stubble tiles, at most half of what the tile covers, roots up to 0.5 cm apart |
| 2026-12-23 | 05b.B.P1.T1 | strands in random order in the buffer (so that any first n are a fair sample): 15 instead of 12.6 ms | six passes over the head, each in the order of the cards |
| 2026-12-23 | 03a.C.P1.T1 | tuning the hairline of buzz, afro-fade and ponytail: a blind reader preferred the old picture in four rounds with four different settings | their data from before the plan; what differs now is the light alone. Do not tune them again without looking at stubble cards and light |
| 2026-12-23 | 05b.C.P1.T2 | running all checks with strands=1 as a proof for strands: they come 150 ms after a rebuild and the checks do not wait, so none was ever drawn | check("thin"), and strands-time.py for the time |
