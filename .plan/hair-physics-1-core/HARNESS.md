# HARNESS: what failed, what does not work, what not to do

Read this before every task. Each row is something that already failed, errored, did not work or is
not appropriate in this repository, and what to do instead. Do not retry a row's approach unless the
row says it is resolved.

Add a row the moment you hit one (rows from `verify-fail`, `block` and failed releases are added
automatically):

```sh
python3 .plan/hair-physics-1-core/tools/plan_tool.py harness <task-or-module-id> --what '<what failed and the error, one line>' --instead '<what works instead>'
```

Never delete a row. When a problem is fixed, add a new row for the same id saying `resolved: <how>`.

## Known at planning time

- Everything in `.plan/hair-cards/HARNESS.md` still applies.
- **`cd` into the plan directory** moves the session's working directory. Start commands with `cd` to the repository root.
- **Editing `src/` while a shot runs** makes Vite reload the page in the middle of it.
- **Timing next to other jobs** is worthless. Run timing shots alone.
- **Tools** (all from the repository root): `shot.mjs` with `--throttle` and `--heap`, `tools/film.js` (one strip), `tools/strips.py`
  (all strips as sheets), `tools/views.js` (one style from several sides), `tools/compare.mjs` (changed pixels),
  `__hair.check("physics", style)`, `check("speed", style)`.
- **Pictures never match exactly**: the backdrop uses `Math.random()`. Count pixels that differ by more than 8 levels (`tools/compare.mjs`).
- **No ImageMagick, PIL or numpy here.** Decode PNG with `ffmpeg` to raw RGBA and count in node.
- **"Before" pictures** were taken at commit 91764bd: styles x modes x views, 720x800, `ui=0&spin=0`. To take them again, use a git worktree of it.
- **The field returned by `createHeadField`** is for growing hair only. As collider it has false pockets under the jaw (DESIGN 7).
- **`reserve()` keeps larger old buffers**: rows behind `drawRange` are stale. Never count them.
- **The bust is hollow and open at the bottom**: judge penetration only above y = -8.
- **`spike/drive.js` patches the shaders of `material.js` by text**: its `"gpu":1` mode stops working once 04a changes them.
- **Springiness (DESIGN 5.6)** is not in `spike/solver.js`, although the section is marked [tested]. Treat it as [new].

## Log

| date | id | what failed / not to do | instead |
|---|---|---|---|
| 2026-12-22 | 01a | the page prints its build time at the bottom left, so equal pictures differ by 0.04% | compare.mjs leaves the lowest 32 rows out |
| 2026-12-22 | 02a | fall() leads all hair away from the crown, which converges on the opposite pole: long hair gathers under the chin | layer field hang: below that height hair just hangs, no flow and no sweep |
| 2026-12-22 | 02a | a parting point scattered along the line, or compared with the surface normal instead of the direction from the head centre, sends front hair down over the face | the point beside the root, both as directions from the centre; the line runs past the hairline (parting: 100) |
| 2026-12-22 | 02a | clumps chosen at 35% of the length straddle the shoulder; members are pulled up to 6.6 cm deep through it, hidden by the opaque bust | for hanging layers tips must be close too, and settle() uses the mesh field |
| 2026-12-22 | 03a | calling the distance field as sdf(x, y, z) in the solver boxes every number: 1.3 MB of garbage per frame, invisible in usedJSHeapSize because the collector keeps up | field.probe(array, index, out); find such things with HeapProfiler sampling at 2048 bytes (64 hangs) |
| 2026-12-22 | 01a | the open-edge rule (nearest point lies on an edge of one triangle) leaves false insides far below a jagged cut, up to 17 cm deep; hair there is flung about at 40 cm/s | compare with the distance to the whole rim, factor 1.2 on squares (sdf.js, RIM) |
| 2026-12-22 | 03a | velocity from positions turns every push out of the body into a throw: hair at the bust cut edge trembled for ever | press(): move xp along with the part of the push beyond ending the approach; push gently where the field is steep |
| 2026-12-22 | 03a | comparing two solver runs point by point after contact: rounding alone makes single strands take the other side of the shoulder | compare with factors in 64 bits (then bit-identical), or compare averages and limits |
| 2026-12-22 | plan | shell commands with rm on variable paths or zsh-only syntax are refused by the safety check, and then nothing of the command runs | plain syntax, write into new folders, no cleanup; runners in python with a thread pool |
| 2026-12-22 | 05a | a speed limit for sleeping keeps hair awake for ever: a few points chatter invisibly where they touch the bust cut edge | solver.travelled(): sleep when nothing has come farther than 1 mm in half a second |
| 2026-12-22 | 05a | doubles as arguments of a function that V8 no longer inlines (press()) made 11 MB of garbage per 300 frames after a harmless edit | hand numbers over in typed arrays; re-run the heap profile after changing solver.js |
| 2026-12-22 | 05a | (1/60)/(1/240) is not exactly 4, a loop to that count runs once too often | Math.round the number of substeps |
| 2026-12-22 | 06a | NaN in a driver (wrong field names passed to windAt) wipes out all hair, while the numeric check that called it correctly passed | film through the page itself, and look |
| 2026-12-22 | 06a | the spike comb held the palm up and pointed straight in: on the thin hair beside the head the fingers only graze it, and no person can hold a hand like that | little finger in front, palm to head and shoulder, fingers slanting 38 degrees back |
| 2026-12-22 | 06a | pushing card rows out of each capsule once can leave them in the next finger (3 rows per frame on the bob) | two passes in the shader, behind a sphere test |
| 2026-12-22 | 06a | a parting point scattered behind the root lets hair behind the crown grow forward across the rest; wind lifts it like a handle | with a parting: right angles beside the line, only sideways scatter behind its end |
| 2026-12-22 | 06a | where the hair ends, measured over a wide strip, includes nape and tail: the hand strokes the bare neck | 2nd percentile of the points within 4 cm of the ear line that stand off the head |
| 2026-12-22 | 07a | measuring with physics.step() only: it never sleeps, so nobody saw that on the page hair fell asleep with up to 1.8 cm of memory left and never went back | drive update() for a minute as well, as the page does |
| 2026-12-22 | 07a | the torso was an option of createPhysics: growing, draping and the hand did not know it, long hair hung 5.6 cm deep in the shoulders | createHeadField(head, { torso }): field.body for everything at rest, field.distance and field.torso for the solver |
| 2026-12-22 | 07a | a style without strands (afro-fade) gave a WebGL error that no check saw, because GL errors are not console errors | check(physics) draws such styles and asks gl.getError() |
| 2026-12-22 | 07a | comparing strips by eye alone lets a weaker gesture pass: after a change the stroke ended at the shoulder instead of the tips | also print how far the knuckles go; compare two folders of strips.py with compare.mjs |
| 2026-12-22 | 07a | the first visit of a page from a fresh Vite folder reloads itself while dependencies are optimised | visit once to warm up, then check |
