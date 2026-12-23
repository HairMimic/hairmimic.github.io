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
