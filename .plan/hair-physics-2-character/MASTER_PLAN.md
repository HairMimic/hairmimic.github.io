# MASTER_PLAN

Derived from `docs/hair-physics/PLAN-2-CHARACTER.md` on 2026-12-22.

## 1. Objective

The bust gives way to an upper body with head, neck, arms and fingers. The character moves its head and strokes its hair with its own hand, and hair falls over its shoulders.

Done means: `hair.html?body=woman` and `body=man` open with a clothed upper body whose long hair lies on the shoulders; buttons play
`stroke`, `comb` and `rake` with either hand, the arm comes up from hanging and goes back; every preset has its own gesture;
`__hair.check("character")` and `check("physics")` are empty on both bodies.

## 2. Principles

1. The hand on the hair is the most important result: one gesture until it is right, then the others (master, module 5).
2. Clothed at every moment (C-02).
3. Shapes come from the mesh once, motion from bones only (constraints).
4. Bodies, gestures and styles are data; nothing branches on a name (plan 1).
5. Every visual task is judged by eye with the four questions, close-ups included, and measured by `check.js`.
6. Missed limits are reported with their value, never loosened (user's rule).

## 3. Facts

- Plan 1 is finished and uncommitted: `src/hair` has solver, second body `torso`, `gesture.js` with `stroke` and `comb` as joint places.
- Before this plan (saved in the session's scratchpad, folder `before`): 60 bust pictures, a copy of `src/hair`; time per frame, 95%,
  tier high: long-waves 5.3 ms, wavy-bob 1.9, short-curly 1.5, ponytail 0.6.
- The rig's bones have no rotation at rest, every node is only shifted: bone axes equal world axes.
- Woman, seen from the head's centre (outwards, up, forwards): shoulder joint (15.5, -22.9, -3.5); upper arm 23.4 cm, forearm 21.3 cm.
- **Measured: the `stroke` of plan 1 cannot be done by a person.** Its fixed hand (fingers to the back) bends the wrist by 74 to 108
  degrees with the best elbow. Fingers 50 to 70 degrees upwards at the temple need 10 to 20; below the shoulder the palm must turn to the
  chest and the fingers up and inwards. `comb` needs 32 to 50.
- `feelSurface()` in `gesture.js` measures from the side only; it knows neither the top of the head nor hair in front of the shoulder.
- `check("physics")` drives the head with `poseHead()`, passes no trunk and ignores hair below y = -8: right for the bust only.

## 4. Architecture

```
scripts/make_bodies.py -> public/model/*.glb                                      once
loadCharacter -> head mesh + fields -> createHairSystem, createPhysics            when a body is chosen
generateHair -> touch surface -> createGesture                                    on a style change
time -> head pose, hand on the surface -> clavicle, arm, wrist, fingers -> capsules from bones -> physics.update   every frame
```

| component | module | interface |
|---|---|---|
| `scripts/make_bodies.py` | 01a | `python3 -I scripts/make_bodies.py <sources> <out>`; writes GLB with bones named as in DESIGN 8 |
| `src/hair/character.js` | 02a-04a | `loadCharacter(name)` -> `{ object, anchor, field, pose(...), drivers }` |
| fields and capsules | 03a | `field` of `createHeadField(..., { torso })`, `drivers` for `physics.update()` |
| `src/hair/gesture.js` | 05a | `createGesture(name, { points, field, side, hand })`: where the hand is at a time, for the bust's plain hand and for a character |
| `gesture` in `styles.js`, page, `check.js`, README | 06a | what the user touches |

Hair space is the space of the bust and of all presets. A body stands so that hair space at rest equals world space.

## 5. Order of execution

| wave | content | gate |
|---|---|---|
| 0 | 01a bodies | clothed and whole in every tested pose; everything else needs the skeleton |
| 1 | 02a fit | all presets right on both heads |
| 2 | 03a colliders | long hair on moving shoulders within DESIGN 11, time included |
| 3 | 04a body motion | the hand reaches every place around head and chest with a natural arm |
| 4 | 05a hand | stroke on the woman looks like a person; then the others |
| 5 | 06a finish | both checks empty on both bodies, all strips reviewed |

## 6. Acceptance

In: both bodies, clothing, colliders, head and neck motion, arm reach, fingers, gestures, page. Out (master): new hairstyles, facial
animation, legs, full-body motion, skin textures.

| id | criterion | verified by |
|---|---|---|
| A-1 | `check("character")` and `check("physics")` pass on both bodies with all presets | 06a.B.P2.T1 |
| A-2 | filmstrips of all gestures on both bodies reviewed against the four questions | 06a.C.P1.T3 |
| A-3 | timing rows of DESIGN 11 hold with the character on screen | 06a.C.P1.T1 |
| A-4 | bust page unchanged, built page works | 06a.C.P1.T2 |

The plan is complete when every module is DONE (or BLOCKED on something outside the plan's control)
and every criterion above holds.
