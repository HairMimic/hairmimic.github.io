# 03a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`meshSdf(geometry, cell)` handles open meshes by a rule about their rim. `createHeadField(head, { torso })` and the driver `torso` of
`physics.update()` exist and were tested with the bust cut in two. `handCapsules()` makes 15 capsules from joints.

## Interfaces

`character.field`: head field with `torso`. `character.drivers`: `{ head, torso, capsules, side, flat }` in world space, refilled by `pose()`.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/character.js` | fields, capsules, drivers | R08, R09, R24 |
| `src/hair/sdf.js` | which open edges count | R08 |
| `src/hair/main.js`, `physics.js` | only what the trunk needs | R08 |

## Approach

1. Head field: head and upper neck. Trunk field: visible surface of trunk, lower neck, shoulders and the top of the arms, skinned once on the
   CPU in the pose with hanging arms. Both contain a stretch of the neck.
2. Only real cuts (hips, arms, neck ends) are rims. Seams between cloth and skin are closed first or left out of the rim.
3. `head` driver = world matrix of the hair anchor; `torso` driver = chest now times inverse(chest at rest): equal at rest.
4. Capsules: axis from the bones, radius = median distance of the bone's own vertices. Shoulder and upper arm belong to the stroking arm,
   because a lifted shoulder leaves the baked field.
5. Order for the solver: palm and fingers first (one-sided when flat), then thumb, forearm, upper arm, shoulder.

## Likely blockers

- 5.4 cm/s of rest speed on a split body (plan 1), limit 5: measure again, report.
- Arm capsules widen the search box of the solver: measure the time in this module.
