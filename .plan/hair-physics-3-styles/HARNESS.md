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
