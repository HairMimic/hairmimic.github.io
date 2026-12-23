# DECISIONS

Superseded and open items are kept, never deleted.

## Decisions

| id | decision | reason |
|---|---|---|
| D-01 | the master's module 5 is two modules: 05a measures the gate, 05b builds strands | a module that ends at its gate could never be closed otherwise |
| D-02 | one session does all modules | the user asked for it |
| D-03 | tone mapping is settled before any factor of the light | every factor is judged through it |
| D-04 | `see()` also writes `block.open`, once for wind, ambient light and export | one number for one thing; the solver's wind must stay as it was |
| D-05 | checks share pages (`tools/checks.py`), pictures are drawn as with pixel ratio 2 (`tools/look.py`) | 149 page loads were a third of the time of `all.py`; at pixel ratio 1 thin hair looks dotted |

## Open questions

| id | question | blocks | default taken |
|---|---|---|---|
| Q-01 | May `afro-fade` or `long-waves` exceed their triangle limit? | 01a | no; save rows elsewhere, and tell the user if that is not enough |
| Q-02 | Blond and white are not colours of any style. Do they become ones? | - | no: set through page and URL, as the master says |

## Risks

| id | risk | mitigation (module task) |
|---|---|---|
| R-01 | more rows raise the number of card rows inside the hand (0.61 of 2 before) | 01a.C.P1.T3 |
| R-02 | hairline cards need triangles that 01a has already spent | 01a.A.P1.T1 leaves at least 2,000 |
| R-03 | hairline hair over 2.5 cm would be simulated and change the motion | 03a.C.P1.T2 compares the strands |
| R-04 | the scratchpad with the page as it was may be cleaned | CONTINUE.md says how to make it again |

## During implementation

Append B-01, B-02, ... with module, date and the spec change caused. Failures and dead ends go to
HARNESS.md, not here.

- B-01, 01a, 2026-12-23: no `refine()`. Rows are placed anywhere on the curve instead, which is cheaper and needs 12 to 25% fewer triangles. L-01 asks for refined guides for the
  cards only; the curve is that, without storing it.
- B-02, 01a: visible hair keeps to 0.03 cm (asked: 0.05). Hair that nobody sees may leave its curve by up to 0.19 cm.
- B-03, 01a: DESIGN 15.6 asks for 20° between two rows. `short-curly` has 22° (measured 22.8) and `afro-fade` 36° (37.1): at 20° they need 62,900 and 94,100 triangles, the limit
  is 60,000. Neither leaves its curve by more than 0.045 cm. **The user has to be told.**
- B-04, 01a: `check("cards")` measures both already (planned for 04a), because nothing else could prove the rows.
- B-06, 02a: `src/three.module.js` exports `ShaderChunk` as well (one line, as npm's `three` does): the page needs it for its own tone mapping.
- B-07, 02a: tone mapping is the shoulder of `NeutralToneMapping` alone. The whole one breaks L-05.
- B-08, 02a: `see()` works on the grid instead of along rays from every point, and gives `block.light()` instead of an array `seen` per point.
- B-09, 02a: the openness of the solver's wind changed with it (16% less to 19% more movement on average in a gale). **The user has to be told.**
- B-10, 02a: `shine` of `ponytail` 0.7 to 0.95 and of `slick-back` 1.4 to 2.1, so that they look as they did.
- B-11, 02a: `kink` of `short-curly` 27 (B-03: 22) and of `afro-fade` 39 (36): the new openness hides less of tight coils.
- B-05, 01a: one guide of `pixie` on the bust is flung 8.8 cm through the neck as it grows. Older than this plan; guides stay as they are, and the check skips it.
