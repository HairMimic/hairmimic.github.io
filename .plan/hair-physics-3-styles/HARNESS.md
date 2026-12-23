# HARNESS: what failed, what does not work, what not to do

Read this before every task. Each row is something that already failed, errored, did not work or is
not appropriate in this repository, and what to do instead. Do not retry a row's approach unless the
row says it is resolved.

Add a row the moment you hit one (rows from `verify-fail`, `block` and failed releases are added
automatically):

```sh
python3 .plan/hair-physics-3-styles/tools/plan_tool.py harness <task-or-module-id> --what '<what failed and the error, one line>' --instead '<what works instead>'
```

Never delete a row. When a problem is fixed, add a new row for the same id saying `resolved: <how>`.

## Known at planning time

- Everything in the HARNESS.md files of `.plan/hair-cards`, `.plan/hair-physics-1-core` and `.plan/hair-physics-2-character` still applies.
- **The bust hides the budget**: heads of the figures are larger. Count triangles on the default body (ponytail and afro-fade were over 60,000 there).
- **`views.js` looks from the left only**; a side parting or a swept front needs both sides: `tools/sheet.js`.
- **film.js writes the style's name into the picture**: never use its strips for the blind test.
- **A flat field that is missing in `STYLE_DEFAULTS`** stays set when another style is chosen (`Object.assign` in main.js).
- **A URL parameter with the name of a flat field overwrites it** (`?body=`, `?style=`).
- **`check("parameters")`**: every flat parameter has to change something in every preset, so also very short hair needs factors for `curl`, `wave`, `clumpSize`.
- **git has no "before"**: plans 1 and 2 are uncommitted. The copy of `src/hair` is in the session's scratchpad folder `before`.
- **Side views of a parting** show nothing: look from above and from the front.

## Log

| date | id | what failed / not to do | instead |
|---|---|---|---|
| 2026-12-23 | 01a.B.P2.T1 | a bare stripe at the parting comes back however dense the roots are: the shader lets every strand start up to 0.5 cm from its root | hair within 0.35 cm of the line starts on the line, 0.2 cm across it (guides.js, BESIDE), and a layer with region part: [-0.35, 0.35] fills it; sheet.js with scalp: true shows and counts bare scalp |
| 2026-12-23 | 01a.B.P2.T3 | bell-shaped weights between combing places dilute every place with its neighbours: 4.5 cm asked, 2.7 cm blended | inverse distance weights, exact at the place itself |
| 2026-12-23 | 01a.B.P2.T3 | one steepness for the whole layer: hair that lies at the crown rises like the front and shows its root ends in rows, like roof tiles | stand belongs to the combing place and decides how fast hair rises |
| 2026-12-23 | 01a.B.P2.T5 | springs under 25 Hz sagged by 2 to 12% and never came back: keepLength() clamped the error to 30% of the length, less than such a spring is stretched at rest | resolved: the clamp is centred on the styled length (solver.js, slack); 14 Hz and up hold |
| 2026-12-23 | 01a.B.P2.T5 | check("character") in one page takes over a minute per style | look.py runs every gesture in a page of its own: Object.defineProperty(GESTURES, name, { enumerable: false }) hides the others |
| 2026-12-23 | 02a.A.P1.T1 | Wikimedia answers 429 after a burst of searches and stays that way; fashionbeans 403, thefashionisto 410 | thetrendspotter.net and hairfinder.com pages, pictures chosen by caption, one request per page |
| 2026-12-23 | 02a.B.P1.T1 | combing blended by place alone pulled hair from one side of a parting to the other: bald patch beside the line | places count only for hair on their own side of the line (guides.js, combing: side) |
| 2026-12-23 | 02a.B.P1.T1 | the gesture check spent 70% of its time on card rows far from the hand | resolved: bounding test per capsule in rowsInHand(), same numbers, 3 times faster |
| 2026-12-23 | 02a | look.py with a Vite server and a Chrome per page: 6 s of work became 15 s, over half a minute per style | resolved: farm.mjs, one server and one browser with a window per job, same pictures; try.py shows several variants in 3 s |
| 2026-12-23 | 02a.B.P1.T4 | letting a stroke go on over a hollow in the hair (gesture.js, looking ahead for more hair): the hand dives in, forearm 1 cm in the trunk, bones at 742 degrees/s, a lock torn over the face | leave gesture.js alone and shape the hair: no wide arc beside the face; look.py prints how far down the wrist gets |
| 2026-12-23 | 02a.C.P1.T2 | a fringe as a separate layer in front of lifted side hair leaves a black slot behind it | lay the side hair down in front (lift 0.5 to 0.6 at the temples) and let the fringe get longer towards the sides with length by place |
| 2026-12-23 | 03a.B.P1.T4 | waves counted from each root: hair that lies side by side has its roots at different distances from the crown, crests and troughs mix, and the surface breaks into flakes like fur | resolved: count from the crown or parting (guides.js, away) and keep randomness under 0.2 |
| 2026-12-23 | 03a.B.P1.T4 | hair longer than about 15 cm without a parting falls over the face, and without hang it gathers under the chin (again) | start any cut that covers the ears from LOOSE or LOB |
| 2026-12-23 | 03a.B.P1.T4 | three Chromes started in the same moment: one froze at 0% CPU, and shot.mjs has no timeout for that | farm.mjs for everything (one browser, gives up after 20 s); hashes.py replaces hashes.sh |
| 2026-12-23 | 04a.C.P1.T2 | a fade that makes stubble sparser towards the skin looks like spilled pepper | resolved: stubble keeps its density and gets shorter until the shader hides it at the root; the painted scalp carries the gradient |
| 2026-12-23 | 04a.C.P1.T2 | thinning the hairline of a buzz cut bares the edge of the painted scalp | let the stubble go right to the line and start the paint just outside of it (cap: [-0.4, 0.35]) |
| 2026-12-23 | 05a.B.P1.T2 | a layer of a faded style that is just under 1 cm long: the length slider lifts it over the limit at which a fade treats hair differently, and all roots are drawn anew | keep clipped sides at 1.05 cm or more (check("parameters") finds it) |
| 2026-12-23 | 05a.C.P1.T2 | a quiff that is as high and even as wide reads as a pompadour: the forehead lies 5 cm lower than the top of the head, so 3 cm of lift do not stand out | lift 5 and stand 1 in front, swept to one side, dropping quickly to short hair |
| 2026-12-23 | 06a.B.P1.T1 | proving with performance.getEntriesByType("resource") what the first visit loads: the list ends at 250 entries, Vite fills it with modules | load the page in an iframe and call setResourceTimingBufferSize there first |
| 2026-12-23 | 06a.B.P1.T2 | counting triangles from buildCards(blocks) in a check: without the extra rows of moving hair it is 10% too few | ask generateHair() for its triangles; make denser hair once to see a new limit fire |
| 2026-12-23 | 06a.B.P2.T1 | tie.position given from the centre of the head: the knot lands at the ear | it is in hair space, whose origin lies below: add (0, 9.5, -4) |
| 2026-12-23 | 06a.B.P2.T1 | the start of a card is dark (root colour, half the light over the first third), also where hair comes out of a tie: a dark patch on the bun | hide the start below the next turn or a wrap |
| 2026-12-23 | 06a.C.P1.T1 | a style that passes on woman and man can fail on the bust: its hairline reaches 9.7 cm below the centre at the nape, there combing runs through the neck | tools/all.py checks every style on the bust as well; end short styles at height -7.5 |
| 2026-12-23 | 06a.C.P1.T2 | a layer for loose pieces without a lower limit grows out of the clipped sides as well, seen only from behind in a turn | give every long layer of a faded style the same height as its top layer |
| 2026-12-23 | 06a.C.P1.T2 | judging bare spots by eye: the scalp is painted in the colour of the hair, so a slot of 3 to 4 cm2 behind the crown of the crop passed as shade in every picture | try.py with "scalp": true paints it green and counts the area; green belongs only to partings, hairlines and clipped sides |
| 2026-12-23 | 06a.C.P1.T2 | counting a rendered sheet as looked at, or looking only at its upper row | open every sheet uncropped, three to a picture (tile.py), after the last change |
