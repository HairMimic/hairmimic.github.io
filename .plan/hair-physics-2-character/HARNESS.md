# HARNESS: what failed, what does not work, what not to do

Read this before every task. Each row is something that already failed, errored, did not work or is
not appropriate in this repository, and what to do instead. Do not retry a row's approach unless the
row says it is resolved.

Add a row the moment you hit one (rows from `verify-fail`, `block` and failed releases are added
automatically):

```sh
python3 .plan/hair-physics-2-character/tools/plan_tool.py harness <task-or-module-id> --what '<what failed and the error, one line>' --instead '<what works instead>'
```

Never delete a row. When a problem is fixed, add a new row for the same id saying `resolved: <how>`.

## Known at planning time

- Everything in `.plan/hair-cards/HARNESS.md` and `.plan/hair-physics-1-core/HARNESS.md` still applies.
- **Commands start with `cd` to the repository root**: `cd` into the plan directory moves the session there.
- **git has no "before"**: plan 1 is uncommitted. The copy of `src/hair` and the bust pictures are in the scratchpad folder `before`.
- **Fixed hand of plan 1**: fingers to the back all the way down needs 74 to 108 degrees of wrist bend. Do not reuse its joints for a body.
- **Picking whole faces for the clothing** makes the ragged neckline of the spike. Split triangles along a curve.
- **The spike's cloth ends above the hip cut** and shows a strip of skin. Run the cloth down to the cut.
- **`meshSdf` treats every open edge as an opening**: skin that ends under the collar would make a porous ring on the shoulders.
- **The A-pose leaves phantom shoulders** in a baked trunk field. Bake it with hanging arms.
- **`check("physics")` passes no trunk**, so on a body the trunk would turn with the head.
- **`setFromUnitVectors` alone** leaves the roll of a limb to chance. Build rotations from the bone's direction and the hinge axis.
- **350 px frames** cannot answer "no gap, not sinking in". Film close-ups of the hand.
- **`afro-fade` has no strands**: under a hand only the shader's push reacts.
- **MakeHuman sources** are untrusted downloads: own folder, scripts run with `python3 -I`.
- **No numpy, PIL, Blender or ImageMagick here**: standard library only, pictures through the page or `ffmpeg`.

## Log

| date | id | what failed / not to do | instead |
|---|---|---|---|
| 2026-12-22 | 01a.C.P1.T1 | cloth and skin with the same weights still crossed near the collar: four bones per vertex drop up to 22% of the pull there, differently from vertex to vertex, and the upper arm pulls on skin up to the neckline | free_collar(): the shoulder takes over the arm share near the neck; four(): take off what the fifth bone has, so that bones fade out; one bone for the whole chest |
| 2026-12-22 | 01a.B.P1.T1 | a neckline cut by a sphere also cut off the head, because everything farther than the sphere counts as covered | everything above the centre of the sphere is bare |
| 2026-12-22 | 03a.B.P1.T1 | signs from the nearest normal fail inside a body where two surfaces touch (hanging arm and flank: +5.5 cm deep inside the shoulder), and rims next to a surface switch it to outside | a closed solid: lid on every cut, inside = what flooding the grid from a corner cannot reach (meshSdf closed) |
| 2026-12-22 | 03a.B.P1.T1 | cutting the neck along bone regions leaves a ragged skirt over the shoulders and a phantom volume 3.5 cm above them | cut straight across the neck by height along its axis; 4 cm in both bodies |
| 2026-12-22 | 02a.C.P1.T1 | covered skin and the folded hem of the shirt make false pockets at the collar, hair tangles there | extras.bare in the GLB: only the outer surface goes into a collider |
| 2026-12-22 | 03a.B.P1.T2 | the 3 mm step where the shirt begins is finer than the 8 mm cells of the field: slope jumps, single points tremble at 6 cm/s for ever | soften() a closed field once along each axis: 0.3 cm/s, and depth in the body went from 0.27 to 0.00 cm |
| 2026-12-22 | 03a.B.P1.T2 | more friction on the shirt (0.25-0.5) keeps locks behind the shoulder that flip back seconds later at 10-50 cm/s | less: muCloth 0.06 |
| 2026-12-22 | 03a.C.P1.T1 | the large head of the man grows 14% more strands than the bust: 7.9 / 15.0 / 16.8 ms against limits of 7 / 12 / 13; Float64Array instead of Float32Array gains only 1-2% | a budget of points per hairstyle (MOST_POINTS), contact tests only for points that can reach the body, a ball test before each capsule |
| 2026-12-22 | 04a.C.P1.T1 | the palm cannot lie on the own shoulder: closer than about 13.5 cm to the shoulder joint the elbow would bend beyond 148 degrees | gestures pass in front of the shoulder with the wrist at least 14 cm from the joint |
| 2026-12-22 | 05a.B.P1.T3 | a flat palm at the neck above the own shoulder is impossible: elbow over 148 degrees or wrist over 90 | touch with the fingertips there, heel off by 20 to 36 degrees (keys by and off), and keep off the shoulder |
| 2026-12-22 | 05a.B.P1.T3 | the elbow chosen anew in every frame jumps between two comfortable places | plan its way over the whole take (arm.plan) |
| 2026-12-22 | 05a.B.P1.T3 | fingers that look for the hair from 6 cm above it flip between solutions (1574 degrees/s) | shape the hand for the hair at once and lower it like that; average fingers over 0.18 s |
| 2026-12-22 | 05a.B.P1.T3 | seen from the nearest point of a curled finger the way out along the palm is too short: rows of cards stay inside | take the point of the finger where the way out is longest (follow.js, pushed) |
| 2026-12-22 | 05a.B.P2.T1 | the end of the hair found by a fixed distance to the skin ends a rake at the crown and lets a stroke dive under a bob | ask how much hair there is, and compare the drop along the direction of the look |
| 2026-12-22 | 05a.B.P2.T2 | a combing hand that leaves forwards takes the front lock over the face | fingers out sideways first, then a way home in front of the shoulder |
| 2026-12-22 | 05a.B.P2.T3 | two-sided contact for a rake leaves single curls lying across the fingers like scratches | flat: true with spread fingers; hair stands up between them |
| 2026-12-22 | 05a.B.P2.T3 | an arm that sinks from behind the head is flung (265 cm/s) and waves | home: stations around the neck to the front of the shoulder, reached with the arm's own planning |
| 2026-12-22 | 05a.C.P1.T1 | distance to the body measured with a rough plate and a hanging arm: fingertip 1 cm in the raised own shoulder, hair caught for 0.22 s | arm.room(): the real capsules of hand and upper arm, in the pose of every moment |
| 2026-12-22 | 05a.C.P1.T1 | hair that stands 4 cm off the head is folded into it by a hand within one frame, because the near-test stops at 3 cm; an extra head contact after the stretch limit does not help and stretches hair | 6 cm for all points of a strand near the hand (solver.js, findNear) |
| 2026-12-22 | 06a.B.P1.T3 | contact from all sides for a hand around a ponytail pushes shards of cards through the back of the hand | every capsule has its own direction (drivers.sides): palm and bones press towards their own inside |
| 2026-12-22 | 06a.B.P1.T3 | the elbow's angle counted from a direction that can lie opposite to the hand (behind the head) spins: 243 cm/s | count it from straight outwards, and make the wish for outwards and down a smooth cost |
| 2026-12-22 | 06a.B.P1.T3 | a two-sided tuck gets the fingers under the front hair, which is then thrown over the face | flat: true, press from outside |
| 2026-12-22 | 06a.B.P1.T3 | at the last spot of a way the look-up fell back to the first one: the hand jumped to the forehead | findLastIndex; a way may end with its last spot |
| 2026-12-22 | 06a.B.P2.T1 | wrist limits taken from the arm's own numbers looked fine; measured on the skeleton the wrist bent 25 degrees sideways | mend() repeats until both angles are inside; the check measures the joints themselves |
| 2026-12-22 | 06a.B.P1.T3 | a closed hand whose thumb points up scoops hair out of the grip: single locks half a metre high, 790 cm/s; several bones that push the same piece of hair in one step add up | level thumb (oppose 0.8), a loose ring (press -0.4), the ball of the thumb pushes like the palm, and one budget per segment and step for all bones (solver.js, moved) |
| 2026-12-22 | 06a.B.P1.T3 | thumb and index finger bent independently pass through each other and through the edge of the palm | the thumb bends last and keeps off the finger beside it (gesture.js, next) |
| 2026-12-22 | 06a.B.P1.T2 | planning a gesture leaves its arm in the last pose: with both hands taking turns the idle arm hung frozen in the air | arm.relax(1, 1, 1) after planning; check("character") looks whether the other arm hangs |
| 2026-12-22 | 06a.C.P1.T1 | cm/s after a snap depends on chance: 1% fewer strand points turned 3.4 into 5.6, because single locks slide off the shoulder at random moments | do not tune on this number alone; look at a few seconds more, and at both bodies |
| 2026-12-22 | 06a.C.P1.T2 | pictures of the moving bust taken by the clock differ in 10 of 60 even for identical code | tools/still.js: fixed steps, then cmp byte for byte |
| 2026-12-22 | 06a.C.P1.T3 | every finger looking for the hair on its own: the index finger dips into a gap alone (38 to 55 degrees more bent than its neighbour) and the hand snaps open in 0.2 s | clamp to the middle of the four, blend 0.6 with the neighbours, average over 0.28 s: contact gets better, not worse |
| 2026-12-22 | 06a.C.P1.T3 | half of the upper arm's roll flips at half a turn; fading to the whole roll near 180 degrees avoids the flip, but wrings the shirt into a star at the shoulder and turns the bone at 494 degrees/s | count the roll from an angle no hand on a head reaches (105 degrees inwards) and share it between the bones |
| 2026-12-22 | 06a.C.P1.T3 | both faults were invisible in strips with frames of 300 px | close-ups of hand, shoulder and collar, also from behind and above, belong to every last film |
| 2026-12-22 | 06a.C.P1.T3 | a finger that bends joint by joint until each joint touches dives in with its tip: 2 cm deep at the neck, and hair lies across it; a palm that stops while it still tilts and lifts in turns does the same | no joint bends so far that the straight rest of the finger would sink in; straight fingertips count when the palm settles; the last rounds only lift (gesture.js, lay and bendFinger) |
| 2026-12-22 | 06a.C.P1.T3 | replaces the row on clamp and blend: an average of the fingers drags the one that lies on a ridge of hair down into it | the least bent finger leads, the others stay within 0.17 radians per joint of the one beside them (APART) |
| 2026-12-22 | 06a.C.P1.T3 | the hand follows the head by the height of its wrist: at the neck the hair below the fingertips still moves with the head and slides over them | by the height of its fingers (character.js, carry) |
| 2026-12-22 | 06a.C.P1.T3 | against hair across a fingertip: pressing it down from 1 cm beyond the tip, or taking it along from 5 instead of 3 cm behind the finger | both only move the border or do nothing; look how deep the finger is (tools/depth.js) |
| 2026-12-22 | 06a.C.P1.T3 | replaces "level thumb": a thumb that points into a ponytail curls up by 126 degrees to get out of it, and kept straight it gets strands wound over it | no special thumb in a grip: in the plane of the palm, as in every other gesture |
| 2026-12-22 | 06a.C.P1.T3 | no card row inside the hand does not mean that no card crosses it: pieces between two rows and the edges of wide cards do | tools/through.js tests every piece over its whole width |
| 2026-12-22 | 06a.C.P1.T3 | figures give the nape to the neck bones: skin, hair roots and painted scalp move apart by up to 1.7 cm; seen only from behind | bindScalp() on loading; check("character") measures it |
| 2026-12-22 | 06a.C.P1.T3 | a hand that closes, slides for 1 s and opens is closed for only 0.35 s once its fingers are averaged | slower slide (13 cm/s); print the bend over time instead of trusting three pictures |
