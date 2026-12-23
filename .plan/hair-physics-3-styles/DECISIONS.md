# DECISIONS

Superseded and open items are kept, never deleted.

## Decisions

| id | decision | reason |
|---|---|---|
| D-01 | Modules are the six the master suggests, one after the other, no parallel workers | they share styles.js and guides.js |
| D-02 | Requirement ids are the master's; S-07 is split into one per style | one task per style |
| D-03 | A flat field `wearer` ("woman" or "man") gives both the group in the picker and the default body | one fact, one field; `body` would collide with the URL parameter `?body=` |
| D-04 | Gestures follow the master's table: `stroke` for wavy-bob, short-curly and afro-fade, which had comb, rake and rake; ponytail keeps `tail` | the master wins over the code of plan 2 |
| D-05 | Layers with `spring` get their own stretch limit in check.js, by field and never by name | S-06 asks for hair that gets longer; DESIGN 11 allows 0.1% on average for hair that must not |
| D-06 | Combing and root lift are one list of places on the head, blended by nearness | seams appear where layers with different directions meet |
| D-07 | A fade is one field of the style; the stubble below it and the painted scalp follow from it | S-04 asks for one setting |
| D-08 | The first visit of the page stays on the bust and loads no figure; only choosing a style switches the body | page weight, plan 2 |
| D-09 | "Reads as its name" is tested once per module by a fresh agent with unnamed sheets | whoever built a style sees what they meant |
| D-10 | braid and man-bun are the last tasks (S-11 is optional) | the sixteen come first |

## Open questions

| id | question | blocks | default taken |
|---|---|---|---|
| Q-01 | Which side a side parting is on | none | the left of the head, the more common one; a negative angle gives the right |
| Q-02 | Limit for the stretch of springy curls | S-06 | set from what looks right, below the solver's own 1.35, and reported |

## Risks

| id | risk | mitigation (module task) |
|---|---|---|
| R-01 | A change of a tool for one style alters others | hashes per style before and after (tools/hash.js), looked at again in C.P1.T1 of every module |
| R-02 | Side parts and swept fronts look different from both sides | tools/sheet.js shows left and right, above and behind |
| R-03 | Short styles have strands of 3 to 4 points, faded hair fewer | fade drops hair that is too short instead of growing degenerate strands (01a.B.P2.T4) |

## During implementation

Append B-01, B-02, ... with module, date and the spec change caused. Failures and dead ends go to
HARNESS.md, not here.

| id | module, date | decision | reason |
|---|---|---|---|
| B-01 | 01a, 03a, 2026-12-23 | Combing places carry `lift`, `stand` and `length` next to the direction | one blend for S-02 and S-03, and cuts that get longer from nape to front without a border between layers |
| B-02 | 01a, 2026-12-23 | Inverse distance weights; a place counts only for hair on its own side of a parting | the data says what comes out; hair crossed the line otherwise |
| B-03 | 02a, 2026-12-23 | Small changes to existing growth code: `hug` lets go of hanging hair, `trim()` cuts hanging hair by its free length, `curlStart`, every corkscrew has its own pitch and brightness | S-01 and S-06 looked wrong without them; styles that do not use the fields are unchanged (hashes), except short-curly and afro-fade, whose coils are now uneven |
| B-04 | 02a, 2026-12-23 | A floor under the ambient light inside hair (one line in material.js) was tried and taken back | it helped a little, but the master allows new code only for S-01 to S-06; the dark slots were closed by the cut instead |
| B-05 | 02a, 2026-12-23 | `check()` takes a fifth argument that picks gestures and hands, and skips card rows far from the hand | several pages share the work; same numbers, 3 times faster |
| B-06 | 03a, 2026-12-23 | Waves are counted from the crown or parting instead of from each root | S-waves lie side by side only then; the blind reader saw flakes and feathers in long-waves; all styles with waves change a little and were looked at and checked again |
| B-07 | 03a, 2026-12-23 | wavy-bob is rebuilt on the skeleton of the lob (parting, hang, comb) and keeps its colour, length and fringe | its swirl opened holes beside the ears; without swirl it was a mushroom |
| B-08 | 03a, 2026-12-23 | The rule "a stroke moves long hair by 4 to 20 cm" counts for hair that hangs onto the shoulders, no longer for everything grown over 18 cm | the bob measures 22 cm from its parting but ends at the jaw, where the hand leaves it (DESIGN 9); measured there: 1.8 cm. Told to the user |
| B-09 | 04a, 2026-12-23 | A fade works by length: hair above 1 cm gets shorter and sparser, a stubble layer that `resolveStyle` adds carries on down to the skin, and the painted scalp follows | sparser stubble looked like pepper; one field `fade` still sets it all (S-04) |
| B-10 | 04a, 2026-12-23 | Where two combing directions meet head-on, as at the crown, every hair takes a direction of its own | they cancel out there and left a gash |
| B-11 | 05a, 2026-12-23 | Short hair behind the crown gets finer cards (`BEHIND`); the quiff was built a second time, higher in front and swept to one side | blind readers saw roof shingles behind, and a pompadour instead of a quiff |
| B-12 | 06a, 2026-12-23 | The first turn of a bun closes over its own beginning; low-bun changed with it and was looked at and checked again | the start of the rope was a dark notch in the outline |
| B-13 | 06a, 2026-12-23 | `braid` is a new field of the tail path with its own function `weave()` | S-11 cannot be data alone; the master allows new code for S-01 to S-06, the plan foresaw one field for this |
| B-14 | 06a, 2026-12-23 | The triangle budget of S-09 is checked on whatever head is shown, not only on the default body; "long loose" = hair that hangs onto the shoulders | stricter and simpler; all 18 styles keep it on all three |
| B-15 | 06a, 2026-12-23 | Every moving style is also checked on the bust; for that long-waves got the seed 2 and the pixie's roots end 7.5 cm below the head's centre | the menu allows it, and both failed there |
| B-16 | 06a, 2026-12-23 | Correction: 05a.C.P1.T1 was closed as "all eight mens styles looked at on the woman", but only quiff and buzz had been opened in full and three more in their upper row. At the end all 18 styles were looked at uncropped on the other figure, on the bust and on their own figure | found by the final review; it was worth it: the crop had a bare slot of 3 to 4 cm2 behind the crown on every head, now closed by a flat, denser crown layer |
