# 04a SCOPE: Head, neck and arms move like a person's

Kind feature, wave 3, complexity L. Master sections C-07, C-08, C-03.
Depends on 02a, 03a; blocks 05a. Progress: [TASKS.md](TASKS.md).

## Goal

The head moves through the neck, the arms hang relaxed, and a hand can be brought to any place around head and chest with a natural elbow, shoulder and wrist.

## Invariant

Every pose stays inside the limits of a human joint, listed in DESIGN.md of this module.

## Requirements

| id | requirement | master source |
|---|---|---|
| R06 | character.js works with any skeleton through a table of bone names. | C-03 |
| R10 | Head motion is spread over neck and head: idle, look at the pointer, turn, nod. | C-07 |
| R11 | Resting arms hang relaxed, not in the A-pose. | C-07 |
| R12 | A two-bone reach sets elbow direction, clavicle and shoulder lift, wrist orientation and forearm twist. | C-08 |
| R13 | No collapsed armpit, no broken wrist, and the elbow is never inside the body. | C-08 |

## Scope and non-goals

- bone table proven on a changed skeleton (R06)
- head through the neck (R10)
- hanging arms (R11)
- two-bone reach (R12, R13)

Non-goals:

- Contact with hair (05a)
- Legs, spine motion beyond breathing

## Write set

- `src/hair/character.js`
- `src/hair/motion.js`
- `src/hair/main.js`
- `scripts/make_bodies.py`
- `public/model/woman.glb`
- `public/model/man.glb`
- `.plan/hair-physics-2-character/tools/`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); sheets with `.plan/hair-physics-2-character/tools/poses.js`, filmstrips with `.plan/hair-physics-2-character/tools/film.js`.

## Deliverables and acceptance

- pose of head and neck
- hanging arms
- two-bone reach

| criterion | verified by |
|---|---|
| The hand reaches six places around head and chest with a natural arm on both bodies | 04a.C.P1.T1 |
| A skeleton with other names and axes takes the same pose | 04a.B.P2.T2 |
| The head turns and nods through the neck without a kink, and looks at the pointer | 04a.B.P1.T1 |
| Resting arms hang at the sides on both bodies | 04a.B.P1.T2 |

## Stop conditions

A place that no arm can reach within the limits: the gesture gives way, not the limit; note the place in DESIGN.md.
