# Hair physics: shared design

Written 2026-12-22. Units: cm, seconds, Hz. Every hair particle has mass 1.
**[tested]** ran in the spike inside the real page. **[plan 1]** is built in `src/hair`, measured and looked at: use that code, not
the spike. **[new]** is designed but has not run yet.

## 0. How to use this file

- It replaces the papers in `docs/papers` and `reference/PhysX`. Do not open them again.
- `docs/hair-physics/spike/` is working code for everything marked [tested]. **Port it, do not derive it again.**
  Run it with `docs/hair-physics/spike/run.sh '{"style":"long","test":"stroke","drape":2.5}'`.
- Pictures of what it already looks like: `spike/img/stroke.jpg`, `comb.jpg`, `nod.jpg`, `characters.jpg`. They show the
  motion, not the look: the nearly black hair below the jaw is a fault (`lower-hair.jpg`, fix in §6).
- Each plan master names the sections it needs. Read only those.

| Plan master | Result | Needs |
|---|---|---|
| `PLAN-1-CORE.md` | hair moves with head, wind and a test hand, on the existing bust | §1-7, §9-13 |
| `PLAN-2-CHARACTER.md` | a woman and a man who stroke their own hair | §1, §4, §7-13 |
| `PLAN-3-STYLES.md` | the full set of women's and men's styles | §1, §4, §9-11, §13 |

## 1. Goal

Realistic motion for the existing hair cards (`src/hair`, page `hair.html`), driven by head motion, wind and, most
important, **the character's own hand stroking the hair**. Women's and men's styles. three.js, WebGL2, must run on weak
hardware. Licences are not a constraint (research).

## 2. Method, and what comes from where

One simulated strand per hair clump (40 to 400 strands), solved **on the CPU in plain JavaScript**. Cards follow the
strands in the vertex shader. Reasons for the CPU: no read-back delay between hand and hair, runs everywhere, and the
strand count is small. WebGPU is out: `ShaderMaterial` and `onBeforeCompile` do not run on three's WebGPU renderer.

| Source | Taken | Not taken, why |
|---|---|---|
| XPBD 2016, Small Steps 2019 | stiffness independent of the step; many substeps, one iteration each; contact pairs found once per frame; capped push-out speed | - |
| Han & Harada 2012 (style preservation) | local shape: every segment wants its styled direction in the frame carried along from the segment before | fixed iteration counts (stiffness would depend on the frame rate) |
| AMS (Augmented Mass-Spring) | weak pull to the styled pose, no sag at the start, hair that stays ruffled after a strong pull | its implicit solver: it handles solids once per frame, too late for a moving hand; it needs 15,000 strands for clean hand contact |
| Tobin & Rucker 2026 (Cosserat, XPBD) | solve a whole strand at once with a banded direct solver instead of edge by edge | orientations per particle: curls are card geometry here |
| Müller 2012 (DFTL) | grid friction and repulsion between hairs; strands with thickness; final root-to-tip stretch limit | - |
| HairDeck 2026 | a card follows one chain, blended at the joints | its spring bones: no contact |
| PhysX 5 | accumulated Coulomb friction, grip while pressed (its adhesion), speed limits | its hair system: `PxHairSystem` was removed in 5.5.0 as "under construction" |
| Game-Ready Hair 2026 | curly hair stretches more easily along its axis | hair meshes; the paper prints no equations |

Mistakes printed in the AMS paper, in case someone compares: the gravity offset must be `-(m/k) g`; the push-out must be
`x - n*d` for `d < 0`; the diagonal of `A` needs `1/M`. No particle mass is given, so its stiffness values do not transfer.

## 3. Measured in the spike (Apple M3 Pro, one thread)

| Case | Result |
|---|---|
| long loose hair, 308 strands, 6,131 particles, 8 substeps | 5.0 ms median, 5.8 p95 per 60 Hz frame |
| wavy bob, 360 strands, 1,888 particles / short curls, 393 / ponytail, 42 | 1.3 / 1.4 / 0.5 ms |
| CPU slowed 4x: high tier / low tier (4 substeps, 3.2 cm spacing) | about 21 / 9.0 ms (p95 10.8) |
| CPU slowed 6x: minimal tier (3 substeps, 4 cm spacing) | 8.9 ms (p95 12.3) |
| still for 4 s, draped | worst drift 0.07 cm |
| stretch, average: direct solve vs edge by edge, same cost | 0.05% vs 1.27% at 8 substeps, 0.10% vs 4.7% at 4 |
| stroke: card rows inside the hand per frame, of 22,328 | 21 before the shader push-out, 0 after |
| after a stroke, once the hand has left | hair back within 0.01 cm on average |
| depth inside skull, face, upper neck, draped | 0 in a nod, 0.29 cm in a stroke, 0.76 cm for short curls under the palm |
| mesh distance field, 0.8 cm cells / draping | 175 ms once per head / 780 ms per 2.5 s |

## 4. Data flow, files, contracts

```
growGuides -> createStrands -> drape -> occlude, buildCards(+ core, bind)          on a style change
drivers (head, body, hand, wind) -> solver.step -> strand texture -> vertex shader  every frame
```

| File in `src/hair` | Exports | Rule |
|---|---|---|
| `sdf.js` | `meshSdf(geometry, cell)` -> `(x, y, z, out?) => distance`, `.probe(array, index, out, direction)` for loops | §7. `field.distance` = the head's own mesh, baked on first use; `field.torso` = a second body, passed to `createHeadField(head, { torso })`; `field.body` = both at rest, for growing, draping and the hand |
| `strands.js` | `createStrands(blocks, coarse)` -> strands, fills `block.bind`; `carry(blocks, solver)` | one strand per clump centre (`block.clump[g] === g`) of each simulated layer, at most 420 |
| `solver.js` | `createSolver(strands, sdf, { torso, free, ...settings })` | **no imports**, typed arrays only, so that it can move to a worker (§12) |
| `follow.js` | `createFollow()` -> strand texture, hand, `attach(material)`; `followStrands(vertexShader)` | §6 |
| `physics.js` | `createPhysics(system, { tier })` -> `{ update(dt, drivers), step(seconds, drivers), reset(), tune(), tier, stats, dispose() }` | fixed steps, tiers, sleep |
| `gesture.js` | `createGesture(name, { points, field, side, hand })` -> `{ duration, at(t, joints), lean(t) }`, `createJoints()`, `handCapsules(joints, hand, out)` | §9 |
| `motion.js`, `hand.js` | head motions, wind, head dragging; the drawn test hand | demo page only |
| `character.js` | plan 2 | §8 |

**Hair space** = the space of the bust mesh and of all presets: head centre (0, 9.5, -4), Y up, face +Z, ponytail tie
(0, 17.8, -13.2). Solver, strand texture, colliders and shader uniforms all live there. The hair group hangs under the
head, so the model matrix does the rest.

```js
physics.update(dt, {
	head,      // Matrix4, hair space to world
	torso,     // Matrix4 to world, or null (bust)
	capsules,  // Float32Array [ax ay az ra, bx by bz rb] per capsule, world space; palm and fingers first, then the arm
	side,      // Vector3 a flat palm presses towards, or null
	flat,      // how many of the first capsules are one-sided (palm and fingers); the arm never is
	wind,      // Vector3, cm/s, world space
})
```

Which layers are simulated: `fall` and `tail` with a length above 2.5 cm. `gather` and `wrap` are held at both ends and
stubble is too short; they only get the shader push-out.

## 5. Solver

Per frame: find contact pairs, share velocity through the grid (5.9), then `n` substeps of length `h` (5.10). Per
substep, in this order. Reference: `spike/solver.js`, `substep()`.

**5.1 Head motion [tested].** With `H` = hair space to world: `D = H(new)^-1 * H(old)`. Keep `xo = x`. Then `x = D x`,
`v = rot(D) v`, gravity `g = rot(H(new))^T (0, -981, 0)`. The part of a turn beyond 14 rad/s is left out of `D`: hair then
moves along rigidly, which makes cuts and tab switches harmless. If a single frame moves the head more than 30 cm or 1 rad,
the solver resets itself [plan 1].

**5.2 Bake, once per style [tested].** Resample each clump centre to an even spacing (2.2 cm; 1 cm for short curls), 4 to
26 points: `y[i]`. Use the line **before** `bend()` adds waves and coils, so that curls stay card geometry; the spike
smooths the final line instead. `E[i] = y[i+1] - y[i]`, `L[i] = |E[i]|`.

Support force: the style carries what tension cannot, so nothing sags when the simulation starts and hanging hair still
swings under real gravity. From tip to root, with `T = 0`:

```
load = T + g;  e = E[i-1]/L[i-1];  t = max(0, load . e);  T = t e;  support[i] = T - load
```

Clearance over the skin: `d0 = sdf(y)`, `clear = min(d0, max(0.05, min(0.6 d0, 1.2)))`. It keeps volume when hair is
pressed. It must never exceed `d0`, or hair that starts deep is thrown out.

**5.3 Predict [tested].** `v += h (g + support)`; air: `v += (wind - v)(1 - exp(-air h))`; `xp = x`; `x += h v`. Root:
`x[0] = y[0]`.

**5.4 Local shape, root to tip [tested].** Carry a rotation `q`, starting with the identity:

```
want = rotate(q, E[i]);  c = (want - (x[i+1] - x[i])) / (w[i] + w[i+1] + 1/(2 pi f h)^2)
x[i+1] += w[i+1] c;  x[i] -= w[i] c;  q = shortestRotation(want, x[i+1] - x[i]) * q
```

`w` is 0 for the root, else 1. `f` in Hz: how fast a segment springs back to its styled direction.

**5.5 Hold [tested].** `x += (y - x) / (1 + 1/(2 pi f h)^2)` with its own, much lower `f`.
Memory [tested in plan 1]: a slowly moving offset `m` with `y + m` in place of `y`, once per frame. When a point is further than
5% of its distance from the root away from `y + m`, `m` follows it (rate 6/s, at most 3 cm) and fades with a time constant of
8 s. The segments that 5.4 wants must come from `y + m` too: in the hold alone nothing of it is seen. Touched hair then stays
0.2 to 0.5 cm off after a stroke or comb, up to 1.4 cm after a nod, and is back after 30 s. Hair must not fall asleep before
(5.10): what fades is slower than anything a motion test sees. The checks switch it off.

**5.6 Length, the whole strand at once [tested].** Unit directions `n[i]`, tridiagonal system, Thomas algorithm:

```
A[i][i] = w[i] + w[i+1] (+ 1/(2 pi f h)^2 for springy curls);  A[i][i+1] = -n[i] . n[i+1]
rhs[i] = clamp(L[i] - |x[i+1] - x[i]|, -0.3 L[i], 0.3 L[i])
x[i+1] += w[i+1] n[i] lambda[i];  x[i] -= w[i] n[i] lambda[i]
```

Springs [tested in plan 1]: shorten the length at rest by `tension / (2 pi f)^2`, with the tension from 5.2, or springy hair
sags at the start; let contact stretch it up to 1.35. From about 25 Hz up curls keep their shape and give 5 to 10% in a nod.
No preset of plan 1 uses it: the stretch limit in §11 allows none.

**5.7 Hand and arm [tested].** Pairs once per frame: segment midpoint closer to the capsule axis than
`radius + L/2 + thickness + 2.5`. Capsules are interpolated over the substeps. **Test hair segments, not points**: a finger
fits between two points. Closest points of the two segments give `s` on the hair, `t` on the capsule, `n` from capsule to
hair, `depth = R - distance` with `R = radius + thickness`.

- One-sided (the first `flat` capsules, when `side` is given): split `n` into `a = n . side` and the rest `l`; `f = |l|^2 / (1.7 R^2)`; skip if
  `f >= 1` or `a < -3`; `depth = R sqrt(1 - f) - a`; `n = side`. The 1.7 closes the gaps between fingers.
- Push: `k = min(depth, 150 h) / m`, `m = max(0.25, w0 (1-s)^2 + w1 s^2)`; ends move by `n w0 (1-s) k` and `n w1 s k`. The
  0.25 matters: beside a pinned root the lever arm goes to zero and the push explodes.
- Friction: slip of the contact point against the skin in this substep, split along and across the hair. Take back at most
  `muAlong (push + grip h^2)` and `muAcross (push + grip h^2)`. Hair slides along the hand easily and sideways hardly.

**5.8 Head and body [tested].** After the hand, so that the body wins. For points closer than 3 cm at the start of the
frame: if `sdf(x) < clear`, move along the gradient by at most `150 h`; friction the same way with `muSkin`. The push must
stop hair, not throw it: move `xp` along by whatever goes beyond ending the approach, and divide the push by the squared
slope of the field where that is above 1 (the rim of an open mesh). Without both, hair on the bust's cut edge trembles for
ever. For the moving
torso, transform the point into torso space and count the torso's own motion as slip [plan 1, through
`createHeadField(head, { torso })` with the bust cut in two, head above y = -7, shoulders below -3: nothing inside after draping,
one point for a moment while the head turns by 43 degrees; it settles at 5.4 cm/s, a little over the limit of §11]. Then the stretch limit, root to
tip: a segment longer than `1.05 L` is shortened to that.

**5.9 Velocity and hair against hair [tested].** One pass, in this order: `v = (x - xp)/h - follow (x - xo)`. Touched points leave no faster than
`40 + 1.2 * hand speed` relative to the head (tested with a still head only). Neighbours share velocity: `m = (v[i] - v[i-1])/2 * (1 - exp(-visc h))`,
subtracted from one and added to the other.
Once per frame, on a 20 x 28 x 20 grid of 2.5 cm cells from (-25, -46, -29): spread mass and momentum over eight cells,
then `v += (vGrid - v)(1 - exp(-hairFriction dt))` and push away from cells that hold more than 1.3 times their styled
amount. Measured against the styled amount, so the resting style feels nothing.

**5.10 Stepping [tested in plan 1].** Fixed `h`, remainder carried over, `dt` capped at 1/20 s. Head and hand are interpolated
to the solver's time, so 30, 60, 144 and 240 Hz agree within 0.06 cm on average. The tier is picked from the measured
time, averaged over 60 frames: high to low above 8 ms, low to minimal above 11 ms; go up only when the style changes. The
first guess comes from how long draping or earlier frames took, so a slow machine never starts in "high". On a switch the new
strands take over place and speed. `step(seconds)` and `check()` pin the tier, so that results do not depend on the machine.

| Tier | h | spacing | for |
|---|---|---|---|
| high | 1/480 | 2.2 | desktop |
| low | 1/240 | 3.2 | laptops, tablets, CPU 4x slower |
| minimal | 1/180 | 4.0 | phones, CPU 6x slower |

Sleep: no driver changed, no point has come farther than 1 mm for 0.5 s, and memory is below 0.05 cm or had 32 s to fade: stop stepping, uploading and redrawing shadows.
(A speed limit fails: single points chatter invisibly at the cut edge of the bust.)

At most 420 strands per hairstyle; if there are more clumps, neighbours share one. Otherwise a slider can stall the page.

**5.11 Drape [tested].** Layers longer than 18 cm fall onto neck and shoulders before they are shown: up to 2.5 s of steps in
the low tier (same pose as in high within 0.02 cm), ended once nothing moves more than 0.05 cm in half a second, with
`clear = max(0.15, min(0.6 d0, 1.2))`, velocity times 0.93 per frame for the first three quarters. That pose becomes the
new `y`: recompute `E`, support, clearance and grid amounts, and deform the guides before occlusion and cards are built.
Skip it while a slider is dragged; do it on release. Without
draping, long hair as grown runs up to 3.6 cm deep through the neck, because growing uses the radial field (§7). Layers with
`hang` (long-waves) also use the mesh field while they grow and start on the shoulders: draping then takes 0.11 s instead of
0.6 s. All simulated guides are pushed out of the body once more before strands are made.

**5.12 Wind [plan 1].** `wind = direction * speed * gust(t)`, gust from two sines. Multiply by the point's openness from
`occlude()` so that inner hair moves less (open hair 2 to 3 times as far, 20 times on the bob). Replaced `swayed()`.

## 6. Cards follow strands

[tested] `spike/follow.js`: shader chunk, strand texture, and how both go into the card and the depth material. Its picture
differs from skinning on the CPU in at most 0.03% of the pixels, shadows included. Port it.

Texture: RGBA32F, nearest filter, 512 particles per row, two texels per particle: `(x - rotate(q, y), 0)` and `q`. `q` is
the average of the carried rotations of the two segments that meet there. `texelFetch` works on every WebGL2 device; about
200 KB per frame. All detail levels share it.

New attributes, 13 of 16 slots with instancing: `core` (vec3, centre of the card row in the styled pose) and `bind` (vec2:
particle position on its strand as a float, negative = not simulated; how far the hand may push this row,
`smoothstep(0, 1.5 cm, distance from the root)`, for tied hair from the nearer end). A second strand per row was planned with
weight 0; it is left out until gaps show. `shade` is a vec3 now.

Position = `pushed(follow(bind.x, core), bind.y) + turned(q, position - core)`: both edges of a ribbon move together. Turn
`normal` and `strand` with the same `q`, before `<defaultnormal_vertex>`. The same chunk (`followStrands()`) is in the card,
the solid view with its own shadow, and the guide lines, where each point is its own core [tested, also against the CPU].

**Card rows.** `chooseSections()` in `cards.js` adds a row only where the *styled* curve bends, so straight hair cannot
bend at all. Add a largest row spacing for simulated layers: 2.2 / 4.5 / 9 cm for the three detail levels. The 60,000
triangle limit (D-12 in `.plan/hair-cards`) was our own choice: raise it to 90,000 for long loose styles.

**Outward direction below the jaw [tested].** `fall()` in `guides.js` takes "outwards" as away from the head's centre. Below
the jaw that points along the strand: cards face the wrong way, `occlude()` looks along the hair itself, and long hair turns
nearly black. Blend towards "away from the neck" with `f = clamp((6 - y)/10, 0, 1)`:
`n = normalize(mix(n, normalize(x, 0, z + 6), f))`, before occlusion and cards. Compare `spike/img/lower-hair.jpg`, left
before, right after. The right side is still a little too bright and flat; tune it by eye.

Also: grow the bounding sphere by the longest strand (culling uses the styled pose), and draw the shadow map every frame
while the hair is awake.

## 7. Distance field from a mesh [tested]

`spike/sdf.js`. The existing `createHeadField` stores one distance per direction from the head's centre. It cannot
describe a chin above a neck: hair there sat in a false pocket and jittered at 80 cm/s. Keep it for growing hair, use the
mesh field for collisions.

Exact distances in the cells around each triangle, then the nearest triangle is handed from cell to cell in eight sweeps,
twice; sign from angle-weighted normals of welded vertices. **If the rim of the mesh (edges that belong to one triangle) is
about as near as the surface, the cell is outside** (squared distances, factor 1.2). Without this rule every open mesh (the
bust; a head cut off at the neck) counts the space below its cut as inside. Asking only whether the nearest point lies on
such an edge, as the spike does, leaves pockets of false insides far below a jagged cut: from there the nearest point can be
the back of the shell beside the cut. One trilinear read gives distance and gradient. Build it once per head and keep it.

The bust is hollow and open at the bottom: hair can swing in from below. Judge penetration on it only above y = -8.

## 8. Character

**Source [tested]:** MakeHuman base mesh, rig and targets, CC0. `spike/make_human.py` (standard library only) turns five
downloaded files into `woman.glb` (160.5 cm) and `man.glb` (174.8 cm): 163 bones with all finger joints, 10,643 vertices,
0.8 MB, already in centimetres, face +Z. They load with the vendored `GLTFLoader`. Bone names use `_L` / `_R`:
`head`, `neck01`-`neck03`, `clavicle_L`, `shoulder01_L`, `upperarm01_L`, `upperarm02_L`, `lowerarm01_L`, `lowerarm02_L`,
`wrist_L`, `finger1-1_L` (thumb) to `finger5-3_L`. Every node stores its bone's direction and length in `extras.tail`.

- **The figure is always clothed.** The script builds a top from MakeHuman's garment layer. Known flaw: a ragged neckline
  and small holes at the shoulders, because faces are picked by bone weight. Cut by height above the collar instead, and
  keep the skin for 4 cm under the edge.
- Clay material like the bust. No skin textures, no eyes detail: the subject is hair.

**Hair space:** subtract (0, 140.94, 9.6) for the woman and (0, 155.24, 10.3) for the man from bind-pose coordinates. Skull
width and depth then match the bust within 5%, so all presets fit. Only `hairline` needs a new fit per head.

**Colliders:** two mesh fields, one for head and neck (moves with `head`), one for trunk and shoulders (moves with the
chest), split by strongest bone, neck in both. Arms and hands are capsules from the bones; radius = median distance of the
bone's own vertices from its axis: 1 forearm, 4 palm, 2 thumb, 8 fingers per hand, 1 upper arm.

**Head motion:** spread a turn over `neck01`-`neck03` and `head`, a quarter each. Idle motion, look-at, turn, nod, and
dragging with the pointer.

**Arm:** two-bone reach. Upper arm 23.4 cm, forearm 21.3 cm; the woman's palm needs 25.9 of 44.7 cm to reach the side of
her head, the wrist met its target exactly [tested]. The elbow points outwards and a little forwards. Lift clavicle and
shoulder by about 30% of the arm's rise, otherwise the armpit collapses (seen in the test). Give half of the wrist's twist
to `lowerarm02`.

## 9. Hand gestures

`src/hair/gesture.js` [plan 1] has both gestures for both sides. Hand measurements go in (`HAND`), joints come out: elbow,
wrist, three points of the thumb, four per finger, and where the palm presses. Plan 2 takes the joints as targets for its arm
and fingers. Everything is counted outwards (h), up (u) and forwards (v) from the head's centre, so the right hand is the
mirror image of the left. Gesture quality decides realism as much as the solver:

- **Two different gestures.** *Stroke*: flat hand on the hair, every finger joint on the hair's surface, one-sided contact.
  *Comb*: fingers point into the hair, across the strands, strands pass between them, two-sided contact. Fingertips that dig
  into hair the hand lies on make strands weave between the fingers and kink.
- **Touch surface:** seen from the side, a grid of 2 cm cells with the 90th percentile of all guide points, but at least **body
  surface + 1 cm**, smoothed four times without going below that. Below a shoulder it may come back in by no more than a third of
  the way down, or the hand dives in under the arm. A path that runs through the shoulder traps hair between two solids and
  flings it.
- A flat palm presses along minus the normal of this surface under the fingers, not along a fixed axis.
- Fingers: from the knuckle on, put each joint at surface + its radius - `press` (0.8 cm), then restore bone lengths. Bend
  only 0-90 degrees at the knuckle, 0-100 and 0-70 at the others.
- **In front of the hair there is nothing to lie on.** Wrist and thumb must stay level with the knuckles there. Laid on the
  surface like the rest, they sink towards the cheek and push the hair at the temple over the face.
- Long hair falls in front of the shoulder: below the jaw the stroking hand drifts forward (knuckles from 4.5 to 9 cm in front of
  the head's centre). Where the body still comes out farther than the knuckles, the whole hand lifts off, looking 6 cm ahead.
- **How a person holds the combing hand:** it comes from below and outside, palm to head and shoulder, little finger in front,
  fingers slanting 38 degrees to the back. The spike's hand (palm up, pointing straight in) only grazes the thin layer beside
  the head and bends the wrist by 90 degrees. The stroking left hand has the thumb down.
- Comb depth: at most 4.5 cm; the centre of a fingertip stays at least its radius + 0.3 cm above the skin of the next 6 cm of its
  way. End the comb above the shoulder: hair combed over it gets caught behind and trembles, because the hold pulls it back
  through the body.
- Both ways end where the hair ends that the hand passes: 2nd percentile of the points that stand off the head, from 4 cm behind
  its centre to 10 cm in front. Farther back come nape and tail, and the hand would stroke the bare neck.
- Timing: approach 0.5 s, 23 cm/s on average, leave outwards 0.5 s, ease in and out. The head leans 4.5 degrees towards the hand.

A style names its gesture as data [new]:

| Gesture | Path | For |
|---|---|---|
| `stroke` | temple or crown, down the side, to the tips | long, bob |
| `comb` | from the parting back and down through the hair | long, bob, medium men's |
| `rake` | fingers from the forehead over the top to the nape | men's short and medium |
| `tail` | hand closed loosely around the tail, sliding down | ponytail |
| `tuck` | fingertips sweep a front lock behind the ear | long, bob; optional |

## 10. Parameters

Per layer or style, as data. Values from the spike:

| | long loose, ponytail | bob | short curls |
|---|---|---|---|
| local shape, Hz, root / tip | 9 / 3.5 | 12 / 6 | 16 / 10 |
| hold, Hz, root / tip | 1.6 / 0.35 | 2.5 / 1.2 | 4 / 3 |
| spacing, cm | 2.2 | 2.2 | 1 |

In `styles.js` these are the layer fields `shape`, `hold`, `spacing`, `spring` and `thick`, with the flat factors `stiffness` and
`hold`. Shared, in `solver.js`: `air` 1.6/s (the spike's 1.2 let a lone lock of the bob swing on at 6.6 cm/s after 2.5 s), `follow` 1.5/s, `visc` 25/s, `muSkin` 0.15, `muAlong` 0.12, `muAcross` 0.5, `grip` 150 cm/s², push-out
150 cm/s, `hairFriction` 4/s, `hairPush` 60, `crowd` 3, thickness 0.4 cm, stretch limit 1.049. The shape ramp reaches the
tip value at half length. Friction values were tuned by eye; literature only confirms that hair is rougher from tip to root
than from root to tip.

## 11. Budgets and acceptance numbers

All checked in the page with deterministic stepping (`physics.step(seconds)`, no clock, no `Math.random`).

| Check | Limit | Spike | Plan 1, worst of 4 presets |
|---|---|---|---|
| drift, 4 s still | 0.15 cm | 0.07 | 0.05 |
| average stretch / segments over 5% | 0.1% / 0.1% (short curls 1%) | 0.006% / 0.02% (0.5%) | 0.025% / 0.054% (0.069%) |
| depth inside closed parts of the body | 0.4 cm (short curls under a palm 0.8) | 0.29 (0.76) | 0 (0) |
| card rows inside the hand after push-out, counted from 1.5 cm off the root (§6) | 0 to 2 per frame | 0 (pushed at full strength everywhere) | 1.5 (bob, comb), else 0.3 |
| gesture `stroke` moves long hair by | 4 to 20 cm | 9.6 | 8.7 (left hand), 4.3 (right) |
| average distance from the style, 2 s after the hand has left, memory off | 0.1 cm | 0.01 | 0.027 |
| fastest point 2.5 s after everything stopped | 5 cm/s | 3.2 | 4.4 (a lone lock of the bob), else 1.5 |
| head snapped by 35 degrees in one frame | finite, settles | yes | yes, 1.7 cm/s after 3 s |
| time per frame, p95, steps and card rotations without the texture upload: high, 1x / low, 4x slower / minimal, 6x slower | 7 / 12 / 13 ms | 5.8 / 10.8 / 12.3 | 5.7 / 10.2 / 10.9 |
| textured ponytail and bob without physics | unchanged | - | unchanged, 64 pictures |

`check("physics", style)` covers all rows but the last two; `check("speed")` measures the time in the tier the page runs in
(`shot.mjs --throttle`), and `.plan/hair-physics-1-core/tools/compare.mjs` compares pictures. The solver stops stretching at 4.9%,
so that segments at its limit do not count as over 5%.

Numbers do not show ugliness. Every visual task also renders a filmstrip and someone looks at it.

## 12. If it is too slow

Only after the limits in §11 fail on a real device, in this order: (1) run `solver.js` in a worker with two transferable
buffers and show the character with the same one-frame delay, so hand and hair stay together (GitHub Pages cannot send the
headers for `SharedArrayBuffer`); (2) compile `substep()` to WebAssembly with SIMD, four strands at a time; (3) WebGL2
ping-pong textures writing the same strand texture.

## 13. Traps found in the spike

- Contact beside a pinned root: 7,800% stretch without the lever limit (5.7).
- Clearance larger than the styled distance throws hair out of the shoulder (5.2).
- The radial head field as collider: false pockets under the jaw (§7).
- Open meshes without the edge rule: hair 10 cm "inside" (§7).
- A test that stops the head in one frame looks like an exploding solver. Ease test motions; test the snap separately.
- `Math.hypot` in a hot loop cost 0.7 ms per frame. Use `Math.sqrt`. Read the field's gradient only where something touches.
- `.gitignore` ignores every folder named `reference/`.
- `shot.mjs --throttle <n>` slows the CPU down once the page is ready.
- Doubles as arguments of a function that V8 does not inline are boxed: `sdf(x, y, z)` made 1.3 MB of garbage per frame. Hand
  over arrays and indices, and profile with `HeapProfiler` after changes; `usedJSHeapSize` does not show it.
- What plan 1 ran into is in `.plan/hair-physics-1-core/HARNESS.md`.
- Passing code to `--eval` works up to about 1 MB of arguments; assets must come from a URL.
- Read `.plan/hair-cards/HARNESS.md` as well: it applies to all work in `src/hair`.

## 14. Not planned

Hair cutting, wet hair, beards, two characters touching each other, hair against long fingernails or jewellery, cloth
simulation, WebGPU.
