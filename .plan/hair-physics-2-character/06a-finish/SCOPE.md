# 06a SCOPE: Page, checks and the remaining gestures

Kind integration, wave 5, complexity L. Master sections C-11, C-13, C-14, C-15.
Depends on 05a; blocks none. Progress: [TASKS.md](TASKS.md).

## Goal

Anyone can open the page, choose a body and watch it stroke its hair; checks guard every limit on both bodies.

## Invariant

The bust page looks and runs as before this plan.

## Requirements

| id | requirement | master source |
|---|---|---|
| R19 | A style names its gesture as data; long-waves, wavy-bob, ponytail, short-curly and afro-fade get fitting ones. | C-11 |
| R20 | The page takes body=woman, man or bust, has a button per gesture, a loop of idle, stroke and idle, and frames the upper body; the bust stays as the reference. | C-13 |
| R21 | check.js part character covers DESIGN 11 on both bodies during every gesture, plus R17, R18, wrist error under 0.5 cm and joint limits. | C-14 |
| R22 | Gestures tail and tuck exist. | C-15 |
| R23 | Bodies load only when chosen, and the bust page gets neither slower nor different. | Constraints |
| R25 | The timing rows of DESIGN 11 hold with the character on screen. | Constraints |

## Scope and non-goals

- gesture per style (R19)
- page (R20, R23)
- checks (R21)
- tail and tuck (R22)
- time (R25)

Non-goals:

- New hairstyles and men's styles (plan 3)

## Write set

- `src/hair/`
- `hair.html`
- `docs/hair-physics/DESIGN.md`
- `.plan/hair-physics-2-character/tools/`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); `node .plan/hair-physics-1-core/tools/compare.mjs <before> <after>`; `npx vite build --outDir <scratch>`.

## Deliverables and acceptance

- style field gesture
- page controls
- check('character')
- gestures tail and tuck
- README

| criterion | verified by |
|---|---|
| check('character') and check('physics') are empty on both bodies with all presets | 06a.B.P2.T1 |
| Every gesture on both bodies passes the four questions | 06a.C.P1.T3 |
| The bust page is unchanged and the timing rows hold with the character on screen | 06a.C.P1.T2 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: measured value into HARNESS.md and to the user, the limit stays, go on.
