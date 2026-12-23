# 02a SCOPE: Body in the page, hair on its head

Kind feature, wave 1, complexity M. Master sections C-03, C-04.
Depends on 01a; blocks 03a, 04a. Progress: [TASKS.md](TASKS.md).

## Goal

character.js loads a body so that hair space at rest equals world space, and every preset sits right on both heads.

## Invariant

At rest, hair space equals world space, for the bust and for both bodies.

## Requirements

| id | requirement | master source |
|---|---|---|
| R05 | src/hair/character.js loads a body and hangs the hair under its head bone in hair space. | C-03 |
| R07 | The hairline is fitted to both heads and all existing presets sit correctly on both, seen from front, side, back and above. | C-04 |

## Scope and non-goals

- loading, bone table, materials, hair anchor (R05)
- hairline, centre, crown and tie per head (R07)

Non-goals:

- Arms, fingers and moving colliders (03a, 04a)
- New hairstyles (plan 3)

## Write set

- `src/hair/character.js`
- `src/hair/head.js`
- `src/hair/main.js`
- `src/hair/index.js`
- `src/hair/styles.js`
- `src/hair/guides.js`
- `.plan/hair-physics-2-character/tools/`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); sheets with `.plan/hair-physics-1-core/tools/views.js`.

## Deliverables and acceptance

- src/hair/character.js
- hairline, centre and crown of both heads
- page parameter body

| criterion | verified by |
|---|---|
| Every preset sits correctly on both heads from four sides | 02a.C.P1.T1 |
| The hair group hangs under the head bone and follows it | 02a.B.P1.T1 |

## Stop conditions

A preset that needs other values on one head: change the head's data, not the preset; if that fails, record it in DECISIONS.md.
