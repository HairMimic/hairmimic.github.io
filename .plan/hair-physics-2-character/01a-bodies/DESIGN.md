# 01a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`docs/hair-physics/spike/make_human.py` writes both bodies in one go (0.8 MB, 163 bones, 10,643 vertices). Faces of the garment layer are
picked by bone weight, which leaves a ragged neckline, small holes at the shoulders and a strip of skin at the hips.

## Interfaces

`python3 -I scripts/make_bodies.py <sources> <out>`: downloads what is missing in `<sources>`, stops with a message when a SHA-256 differs,
writes `<out>/woman.glb` and `man.glb`. Nodes keep MakeHuman's bone names with `_L` / `_R` and `extras.tail`. Two primitives: `skin`, `top`.

## Files to change

| path | change | requirement |
|---|---|---|
| `scripts/make_bodies.py` | new, from the spike | R01-R04 |
| `public/model/woman.glb`, `man.glb` | new, generated | R01-R04 |
| `tools/poses.js` | new: a body in chosen poses and views | R03, R04 |

## Approach

1. Shape the base mesh with the target, centimetres, feet at 0, joints from helper vertices (spike).
2. Take skin and garment layer whole. Cut both with smooth functions of position by splitting triangles; new vertices blend place, uv and
   weights: neckline (a curve around the neck, a little lower in front), sleeves (distance along the upper arm), hips (height).
3. Cloth a little off the skin; at every edge a narrow strip folds inwards, so that it looks like cloth and no gap shows.
4. Skin stays only where no cloth lies over it, plus 4 cm under every edge. Hips closed with a dark lid.
5. Bones below the hips stay out of the file, their weights go to the pelvis.
6. Normals from the uncut surface, so that cuts do not show in the light.

Rejected: a separate clothing asset (another licence, another fit); a shader that hides skin (still loads it).

## Likely blockers

- Cloth and skin cross at the armpit: give the cloth the weights of the skin below it.
