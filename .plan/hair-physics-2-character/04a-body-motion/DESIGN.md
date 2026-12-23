# 04a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`motion.js` turns the bust about a point in the neck. No arm exists. The rig: `clavicle`, `shoulder01`, `upperarm01`, `upperarm02`, `lowerarm01`,
`lowerarm02`, `wrist`, four metacarpals, three bones per finger.

## Interfaces

`character.pose({ angles, arm, ... })` sets bones and refills `drivers`. Limits in degrees, from standard anatomy: wrist flexion 80, extension 70,
to the thumb 20, to the little finger 35; forearm twist 85 either way from thumb-up; elbow 0 to 148; knuckle -20 to 90, middle joint 0 to 105,
last joint 0 to 75. Comfortable is about half.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/character.js` | head, rest, reach | R06, R10-R13 |
| `src/hair/motion.js` | look at a point, breathing | R10 |
| `src/hair/main.js` | pointer, head motions through the neck | R10 |

## Approach

1. Head: a quarter of the turn on each of `neck01`-`neck03` and `head`.
2. Rest: upper arm a few degrees from hanging, elbow bent 15 to 20, fingers curled more towards the little finger.
3. Reach: wanted wrist place and hand orientation. Clavicle and shoulder take about 30% of the rise of the upper arm, then two bones and the
   elbow on its circle. The angle on that circle is searched for the lowest cost: wrist bend, twist, elbow too high, elbow near the trunk.
4. Bone rotations from direction and hinge axis; half of the twist of the forearm on `lowerarm02`, part of the upper arm's on `upperarm02`.
5. Everything relative to the rest rotations of the skeleton, so that other rigs work.

Rejected: iterative solvers (CCD, FABRIK): two bones have an exact answer, and the elbow has to be chosen, not found by chance.

## Likely blockers

- Elbow jumps between two equally good angles: smooth along the way of a gesture, not per frame.
