# MASTER_PLAN

Derived from `docs/hair-physics/PLAN-3-STYLES.md` on 2026-12-23.

## 1. Objective

A complete catalogue: eight women's and eight men's styles that look like real hairstyles, move like them, and have a fitting hand gesture.

Done means: in the picker of `hair.html` stand two groups of eight styles. Choosing one puts it on its figure, which turns its head and
touches the hair with a gesture that suits it. Everyone recognises the hairstyle at first sight.

## 2. Principles

1. A style is data (PLAN-3, Constraints). New code only for S-01 to S-06; nothing in the generator knows a style's name.
2. One task per style: finish it and look at it before starting the next (Suggested modules).
3. No scalp shows where a real head would not show it, also from above and behind (Constraints).
4. Old styles may improve but stay recognisable (Constraints).
5. The eye decides, numbers only confirm (How to verify; DESIGN 11).
6. Three visible features per style are written down from reference photos before it is built; no photo enters the repository.
7. All constraints of plans 1 and 2 hold: only `three` as dependency, `solver.js` without imports, figures always clothed, no commit.

## 3. Facts

- Styles are `STYLES` in `src/hair/styles.js`: flat parameters and layers. A layer grows along one of four ways in `src/hair/guides.js`:
  `fall`, `gather`, `tail`, `wrap`. `resolveStyle()` multiplies layer factors with the flat parameters.
- S-01 is half there: `parting: 100` is a centre line from the crown to the forehead. No angle, and long-waves shows a bare stripe of about
  1 cm from above. S-02 to S-04 exist only as single numbers per layer (`sweep`, `stand`, `lift`, `thin`), S-05 not at all. S-06 is in the
  solver (`spring`) but no style uses it.
- Measured before this plan, on the figures: ponytail 60,604 triangles on the woman and afro-fade 61,988 on the man (limit 60,000);
  long-waves 85,322; every rebuild 45 to 75 ms without draping (limit 150). Strands: 42 to 396.
- Gestures of wavy-bob, short-curly and afro-fade differ from the master's table (`comb`, `rake`, `rake` instead of `stroke`).
- The page: `src/hair/gui.js` lists the styles ungrouped; `onStyle` in `src/hair/main.js` never changes the body. Another body reloads the page.
- Checks: `src/hair/check.js` goes through `Object.keys(STYLES)`, so a new style is checked as soon as it is in the list.

## 4. Architecture

```
styles.js (data) -> resolveStyle -> roots.js scatterRoots -> guides.js growGuides -> strands.js -> solver.js -> cards.js -> shader
   02a-05a          01a: fade         01a: part, fade         01a: side, comb, lift     01a: spring limit in check.js
                    01a: wearer                               03a: path "bun"
gui.js, main.js: 06a (groups, body per style)      check.js: 01a (springy hair), 06a (budgets)
```

The contract between the modules is the list of fields in `LAYER_DEFAULTS` and `STYLE_DEFAULTS`; `01a-tools/DESIGN.md` defines the new ones.

## 5. Order of execution

One module after the other, because all of them edit `styles.js` and `guides.js` and every style teaches something about the tools.

| wave | content | gate |
|---|---|---|
| 1 | 01a tools | drafts show every tool without a bald stripe, seam or step |
| 2 | 02a long-straight, long-curls, lob-bangs, long-waves | recognised without their names |
| 3 | 03a pixie, bun and low-bun, wavy-bob, ponytail | recognised without their names |
| 4 | 04a buzz, crop, side-part, short-curly, afro-fade | recognised without their names |
| 5 | 05a quiff, slick-back, curtains | recognised without their names |
| 6 | 06a picker, budgets, sheets, braid and man-bun | all checks pass, all sheets reviewed |

## 6. Acceptance

In scope: S-01 to S-10, and S-11 if it fits. Out of scope: DESIGN 14, new gestures, a new atlas image, changes to the figures.

| id | criterion | verified by |
|---|---|---|
| 1 | All sixteen styles are in the picker, in two groups, with their figure | 06a.B.P1.T1 |
| 2 | All of them pass their checks and budgets on their default body | 06a.C.P1.T1 |
| 3 | Their sheets and filmstrips were reviewed | 06a.C.P1.T2 |
| 4 | An unprepared reader names every style from pictures without names | C.P1.T2 of 02a, 03a, 04a, 05a |

The plan is complete when every module is DONE (or BLOCKED on something outside the plan's control)
and every criterion above holds.
