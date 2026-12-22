# Plan 2: a woman and a man who stroke their own hair

Master document for `create-plan`. Needs plan 1. Shared facts: [DESIGN.md](DESIGN.md), sections 1, 4, 7-13.
Tested converter: `docs/hair-physics/spike/make_human.py`.

## Purpose

The bust gives way to an upper body with head, neck, arms and fingers. The character moves its head and strokes its hair
with its own hand, and hair falls over its shoulders. This is the main goal of the whole project.

## Scope

In: both bodies as assets, clothing, colliders from the skeleton, head and neck motion, arm reach, fingers on the hair,
gestures and their timing, page integration.
Out: new hairstyles (plan 3), facial animation, legs, full-body motion, skin textures.

## Requirements

| Id | Must | Requirement |
|---|---|---|
| C-01 | yes | `public/model/woman.glb` and `man.glb`, made by a script in the repository that documents its CC0 sources (8). At most 1.5 MB each, nothing below the hips. |
| C-02 | yes | Both figures are clothed at all times, with a clean neckline and no holes at the shoulders in any pose (8). |
| C-03 | yes | `src/hair/character.js`: loads a body, hangs the hair under the head bone in hair space (offsets in 8), and works with any skeleton through a table of bone names. |
| C-04 | yes | Hairline fitted to both heads; all existing presets sit correctly on both, seen from front, side, back and above. |
| C-05 | yes | Two mesh distance fields, head with neck and trunk with shoulders; the trunk one moves relative to the hair and its motion counts in friction (5.8, 8). |
| C-06 | yes | Arm and hand capsules from the skeleton, radii measured from the skin (8). At most 24 active; only the stroking arm collides. |
| C-07 | yes | Head motion spread over neck and head: idle, look at the pointer, turn, nod. Arms hang relaxed, not in the A-pose. |
| C-08 | yes | Two-bone reach with elbow direction, clavicle and shoulder lift, wrist orientation and forearm twist (8). No collapsed armpit, no broken wrist, elbow never inside the body. |
| C-09 | yes | Fingers follow the hair surface joint by joint within human limits (9). |
| C-10 | yes | Gestures `stroke`, `comb` and `rake`, left and right hand, with approach, contact, release and return to rest; the head leans into the hand (9). |
| C-11 | yes | A style names its gesture; `long-waves`, `wavy-bob`, `ponytail`, `short-curly` and `afro-fade` get fitting ones. |
| C-12 | yes | The hand never enters skull, neck or shoulder by more than 0.3 cm, and never traps hair between hand and body (9). |
| C-13 | yes | Page: `body=woman`, `man` or `bust`, buttons for each gesture, a loop of idle, stroke and idle, camera framing for the upper body. The bust stays as the reference. |
| C-14 | yes | `check.js` part `character`: DESIGN 11 on both bodies during every gesture, plus C-12, wrist error under 0.5 cm and joint limits. |
| C-15 | no | Gestures `tail` and `tuck`. |

## Constraints

- All constraints of plan 1.
- Bodies load only when chosen; the bust page must not get slower.
- Skinning stays on the GPU. The solver sees bones, never skinned vertices.

## Suggested modules (sequential)

1. **Bodies**: C-01, C-02
2. **Fit**: C-03, C-04
3. **Colliders**: C-05, C-06
4. **Body motion**: C-07, C-08
5. **Hand**: C-09, C-10, C-12
6. **Finish**: C-11, C-13, C-14, C-15

Module 5 carries the project. Build one gesture (`stroke`, left hand, `long-waves`, woman) until it looks right, and only
then the others.

## How to verify

As in plan 1, with `body=woman` and `body=man`. For every gesture render two filmstrips of 8 moments, from the side and from
the front quarter, and judge them by eye:

1. Would a person move like that? Elbow, wrist, speed, the head's reaction.
2. Does the hand lie on the hair, with no gap and without sinking in?
3. Does hair move with the hand, part around fingers when combing, and fall back?
4. No hair through fingers, sleeve, neck or shoulder.

"Looks similar" is not a pass: name each point.

## Done when

- `check("character")` and `check("physics")` pass on both bodies with all presets.
- Filmstrips of all gestures on both bodies were reviewed against the four questions.
- Timing rows of DESIGN 11 hold with the character on screen.
