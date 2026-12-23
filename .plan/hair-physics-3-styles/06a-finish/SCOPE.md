# 06a SCOPE: Picker, budgets, sheets, braid and man-bun

Kind validation, wave 6, complexity M. Master sections S-08, S-09, S-10, S-11.
Depends on 05a; blocks none. Progress: [TASKS.md](TASKS.md).

## Goal

All styles can be chosen by group with their figure, keep their limits, and were seen side by side.

## Invariant

The first visit of the page looks and loads as before: the bust, no figure, and nothing else changes its default.

## Requirements

| id | requirement | master source |
|---|---|---|
| S-08 | The style picker is grouped into women and men; choosing a style also chooses its default body; every style also works on the other body. | S-08 |
| S-09 | All checks pass for every style on its default body, within 90,000 triangles for long loose hair and 60,000 for the others, and a rebuild takes at most 150 ms without draping. | S-09 |
| S-10 | There is one contact sheet of all styles, front quarter and back, and one filmstrip per style of a head turn and its gesture. | S-10 |
| S-11 | `braid` (three strands woven) and `man-bun` exist. | S-11 |

## Scope and non-goals

- S-08: groups in the picker, body per style. - S-09: limits in check.js, all checks on all styles. - S-10: contact sheet and strips. - S-11: man-bun, braid.

Non-goals:

- New gestures, new sliders, a reload-free change of the body

## Write set

- `src/hair/styles.js`
- `src/hair/guides.js`
- `src/hair/roots.js`
- `src/hair/cards.js`
- `src/hair/index.js`
- `src/hair/strands.js`
- `src/hair/check.js`
- `src/hair/README.md`
- `src/hair/gui.js`
- `src/hair/main.js`
- `hair.html`
- `docs/hair-physics/`
- `.plan/hair-physics-3-styles/tools/`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@" < /dev/null; }   # from the repository root
python3 .plan/hair-physics-3-styles/tools/look.py <new folder> <style>[,<style>] [--other]     # sheet, strips, checks, budget; --other = on the other body
shot 'hair.html?body=woman&ui=0' --eval "$(sed 's/^\/\/.*//' .plan/hair-physics-3-styles/tools/hash.js)"
```

## Deliverables and acceptance

- grouped picker
- budget check
- docs/hair-physics/styles/ with contact sheet and strips

| criterion | verified by |
|---|---|
| All sixteen styles are in the picker under women and men and come with their body | 06a.B.P1.T1 |
| No style fails a check or a budget on its default body | 06a.C.P1.T1 |
| Contact sheet and strips exist and were reviewed | 06a.C.P1.T2 |

## Stop conditions

A constraint of plans 1 or 2 would have to be broken, or a limit of DESIGN 11 cannot be met: record it and tell the user the measured value.
