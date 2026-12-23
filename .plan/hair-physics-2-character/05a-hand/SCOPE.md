# 05a SCOPE: The hand on the hair

Kind feature, wave 4, complexity L. Master sections C-09, C-10, C-12.
Depends on 03a, 04a; blocks 06a. Progress: [TASKS.md](TASKS.md).

## Goal

One gesture on one body until it looks like a person stroking their own hair; then the others.

## Invariant

The other gestures start only after stroke, left hand, long-waves on the woman passed all four questions in both strips.

## Requirements

| id | requirement | master source |
|---|---|---|
| R14 | Fingers follow the hair surface joint by joint within human limits. | C-09 |
| R15 | Gestures stroke, comb and rake exist for the left and the right hand, with approach, contact, release and return to rest. | C-10 |
| R16 | The head leans into the stroking hand. | C-10 |
| R17 | The hand never enters skull, neck or shoulder by more than 0.3 cm. | C-12 |
| R18 | The hand never traps hair between itself and the body. | C-12 |

## Scope and non-goals

- touch surface and fingers (R14)
- stroke, comb, rake, both hands, from rest to rest (R15)
- the head's answer (R16)
- out of the body, no trapped hair (R17, R18)

Non-goals:

- Gestures tail and tuck (06a)
- Page buttons and the loop (06a)

## Write set

- `src/hair/gesture.js`
- `src/hair/character.js`
- `src/hair/hand.js`
- `src/hair/main.js`
- `src/hair/check.js`
- `src/hair/solver.js`
- `src/hair/follow.js`
- `src/hair/physics.js`
- `.plan/hair-physics-2-character/tools/`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); filmstrips and close-ups with `.plan/hair-physics-2-character/tools/film.js`.

## Deliverables and acceptance

- touch surface in every direction
- gestures stroke, comb and rake for both hands

| criterion | verified by |
|---|---|
| stroke on the woman passes the four questions in both strips | 05a.B.P1.T3 |
| The hand stays out of the body and traps no hair, in every gesture on both bodies | 05a.C.P1.T1 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: measured value into HARNESS.md and to the user, the limit stays, go on.
