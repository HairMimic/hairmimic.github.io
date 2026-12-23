# 05a DESIGN

## How a hand gets onto the hair

| step | where | what |
|---|---|---|
| 1 | `touch.js` | `feelHair(blocks, body)`: distance field around 90% of the resting hair, never closer than 0.89 cm to the skin (1.2 asked, softened over cells of 1 cm). 94 to 99% of the hair lies below it, 50 to 63 ms per hairstyle, usable from every side. |
| 2 | `gesture.js` | `GESTURES`: keys along the way (place, direction of the fingers, part of the hand that touches, how far the heel stands off). `findWay()` puts them on the hair, ends the way where the hair ends or drops away, and lets turning cost time. |
| 3 | `gesture.js` | `lay()`: the palm is a rigid plate that comes to rest on heel, knuckles and fingers; every finger then bends joint by joint, never so far that its straight rest would dive into the hair, and at most 30 degrees apart from its neighbours; the least bent one leads. `dip()`: spread fingers point into the hair, as deep as skin and gesture allow. |
| 4 | `gesture.js` | `calm()`: average over 0.12 s for the hand, 0.28 s for the fingers. `goOn()`: a way back in front of the body for hands that end beside or behind the head. |
| 5 | `arm.js` | `room()`: distance of the real hand to head, trunk, own shoulder and to where the elbow would bend too far. `keepOff()` moves the hand early and softly, so that 0.7 cm stay free for hair. |
| 6 | `arm.js` | `plan()`: comfortable way of the elbow over the whole take. `reach()` per frame, wrist guarded by `mend()`. |
| 7 | `character.js` | `perform()`: up from hanging in 1.1 s, down in 1.15 s, blended in joint angles; the hand moves along with the leaning head. |

`createGesture(name, { touch, center, side, shape, arm })` gives the take: a list of hand poses, 60 per second. A character plays it with
its arm, the bust with a plain hand (`hand.js`).

## Angles along the way [05a.A.P1.T1]

As performed, the head leaning. Degrees; limits: flex -70..80, aside -35..22, twist -85..85, elbow 0..148. Places from the head's centre.

**stroke**, long-waves, left hand

| s | knuckle, woman | flex, aside, twist, elbow | s | knuckle, man | flex, aside, twist, elbow |
|---|---|---|---|---|---|
| 1.15 | 13 5 -1 | -3, 5, -33, 126 | 1.15 | 13 6 -2 | 3, 11, -29, 129 |
| 1.48 | 14 -3 -1 | -10, 10, -18, 142 | 1.47 | 15 -2 -1 | -2, 16, -12, 143 |
| 1.81 | 16 -8 1 | 16, 19, -33, 146 | 1.78 | 16 -7 1 | 17, 22, -16, 146 |
| 2.13 | 11 -15 6 | 53, 18, -67, 137 | 2.10 | 12 -13 6 | 48, 19, -58, 138 |
| 2.46 | 12 -21 7 | 59, 10, -64, 139 | 2.42 | 12 -20 6 | 60, 5, -65, 143 |
| 2.79 | 9 -25 11 | 51, 11, -59, 130 | 2.73 | 9 -24 9 | 48, 12, -58, 140 |
| 3.12 | 9 -32 14 | 40, 13, -55, 121 | 3.05 | 7 -29 11 | 48, 16, -50, 132 |
| all | styles, both hands | -34..64, -11..22, -72..1, 0..147 | all | styles, both hands | -22..64, -6..22, -66..7, 0..146 |

**comb**, long-waves, left hand

| s | knuckle, woman | flex, aside, twist, elbow | s | knuckle, man | flex, aside, twist, elbow |
|---|---|---|---|---|---|
| 1.15 | 17 -1 1 | 2, 3, -37, 137 | 1.15 | 18 -1 2 | 14, 7, -30, 141 |
| 1.27 | 16 -1 -1 | 2, -2, -41, 140 | 1.27 | 18 -1 -0 | 16, 1, -32, 144 |
| 1.38 | 16 -3 -1 | 11, -0, -47, 142 | 1.38 | 18 -3 -1 | 25, 3, -39, 145 |
| 1.50 | 17 -5 -1 | 25, 1, -53, 142 | 1.50 | 19 -5 -0 | 37, 5, -47, 144 |
| 1.61 | 17 -7 0 | 38, 2, -58, 141 | 1.61 | 19 -8 1 | 49, 6, -53, 142 |
| 1.73 | 18 -9 2 | 48, 3, -62, 139 | 1.73 | 20 -9 2 | 57, 8, -59, 139 |
| 1.84 | 19 -10 3 | 57, 6, -66, 136 | 1.84 | 21 -11 3 | 64, 11, -63, 137 |
| all | styles, both hands | 0..59, -6..16, -68..0, 0..142 | all | styles, both hands | 0..64, -3..20, -64..0, 0..145 |

**rake**, short-curly, left hand

| s | knuckle, woman | flex, aside, twist, elbow | s | knuckle, man | flex, aside, twist, elbow |
|---|---|---|---|---|---|
| 1.15 | 7 7 9 | 3, 4, -74, 113 | 1.15 | 7 9 10 | 18, 6, -68, 111 |
| 1.37 | 6 10 5 | 14, 4, -65, 106 | 1.38 | 6 11 4 | 22, 6, -58, 109 |
| 1.59 | 6 11 -2 | 20, 5, -54, 105 | 1.61 | 5 12 -3 | 24, 2, -54, 110 |
| 1.82 | 5 8 -9 | 18, -1, -41, 113 | 1.83 | 4 9 -10 | 26, -2, -39, 117 |
| 2.04 | 5 3 -12 | 9, 3, -23, 125 | 2.06 | 4 3 -13 | 13, 5, -22, 128 |
| 2.26 | 4 -1 -12 | -2, 8, -9, 131 | 2.29 | 4 -2 -14 | 1, 7, -12, 135 |
| 2.48 | 3 -5 -12 | -4, 2, -1, 137 | 2.52 | 2 -5 -13 | 3, 0, -10, 140 |
| all | styles, both hands | -34..39, -12..18, -78..3, 0..138 | all | styles, both hands | -30..48, -15..13, -78..0, 0..144 |

Fingers up and to the back at the temple, up at the neck, across the body on the chest (stroke); up and into the hair, palm turning from
the head to the shoulder (comb); to the back and across at the forehead, straight across at the back of the head (rake). Found with
`tools/ways.js`, `into.js`, `over.js` and `search.js` on both bodies.

## The four questions [05a.B]

Filmed with `tools/film.js`, 8 moments each, side and front quarter, plus close-ups.

| case | 1 like a person? | 2 on the hair? | 3 hair moves, falls back? | 4 nothing through hand, sleeve, neck? |
|---|---|---|---|---|
| stroke, long-waves, woman and man, both hands | yes: elbow in front, leads the hand down; wrist at most 64 degrees; hand under 40 cm/s on the hair; head leans in and comes back | yes: palm at the temple, fingertips at the neck (64 to 77% within 0.4 cm, median 0.05 to 0.25), palm on the chest | follows the hand, up to 12.9 cm; back within 2 s (0.03 cm off) | yes; at most 0.9 card rows per frame in the hand |
| stroke, bob, short-curly, ponytail | yes; leaves at the jaw, because beside the neck there is no room | yes | little, as it should | yes |
| comb, long-waves and bob, both, both hands | yes: hand from below and outside, wrist at most 64 degrees, leaves sideways | fingertips 3 to 4.5 cm inside | strands part around the fingers and close behind them | yes; 0 rows |
| rake, short-curly, bob, afro-fade, both, both hands | yes: elbow high, hand over the top to the nape, home around the neck | yes: 87 to 88% of the tips within 0.4 cm on short curls, 60% on the fade | curls stand up between the fingers; the bob rides up over the fingertips and falls back | yes; at most 0.3 rows |

Faults that were named and fixed on the way are in HARNESS.md.

## Room for the hand [05a.C.P1.T1]

Worst of 5 styles x 5 gestures x 2 hands per body, from `check("character")`; `tools/room.js` shows where and when:

| | woman | man | limit |
|---|---|---|---|
| hand in head or trunk | never | never | 0.3 cm |
| hand in the own arm | never | never | 0.3 cm |
| a point of hair caught between hand and body | 0.00 s | 0.03 s | 0.1 s |
