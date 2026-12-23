# 02a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`main.js` loads the bust with `loadHead()`, builds `createHeadField(head)` and adds `system.group` to the head. `HAIRLINE` in `head.js` fits
the bust. `ponytail` is tied at (0, 17.8, -13.2).

## Interfaces

`loadCharacter(name)` -> `{ object, anchor, field, ... }`; `BODIES[name]` = `{ url, origin, center, crown, hairline, tie }`; the bone table
`BONES` with `*` for the side. `createHeadField(mesh, { center, crown, hairline, torso })` stays as it is.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/character.js` | new | R05 |
| `src/hair/main.js` | `body=` chooses what is loaded | R05 |
| `src/hair/head.js` | only if a head needs it | R07 |

## Approach

1. Load the GLB, give it the clay and a cloth material, both casting and receiving shadows; no frustum culling (skinned bounds are wrong).
2. Shift the whole body by minus `origin` (woman 0, 140.94, 9.6; man 0, 155.24, 10.3): hair space at rest is world space (D-04).
3. Head mesh for field and scalp: triangles whose strongest bone is `head`, a descendant of it (jaw, brows) or a neck bone, in hair space.
4. `anchor` hangs under the head bone, placed so that it is the identity at rest; the hair group goes there.
5. Hairline: draw the polar angle on the bald head, compare with a person's (forehead at the frontal curve, temple corner, in front of the
   ear, around the ear, nape), 17 numbers per head.

## Likely blockers

- Ears: the field needs one surface per direction; ears count as skull (gap under 3 cm).
