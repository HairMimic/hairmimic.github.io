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
| `PLAN-4-LOOK.md` | hair that looks real close up: smooth curves, light through hair, hairline, thin strands | §4, §6, §11, §13, §15 |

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
growGuides -> createStrands -> drape -> ease, see -> buildCards(+ core, bind)       on a style change; only the last on a change of tier
drivers (head, body, hand, wind) -> solver.step -> strand texture -> vertex shader  every frame
```

| File in `src/hair` | Exports | Rule |
|---|---|---|
| `sdf.js` | `meshSdf(geometry, cell)` -> `(x, y, z, out?) => distance`, `.probe(array, index, out, direction)` for loops | §7. `field.distance` = the head's own mesh, baked on first use; `field.torso` = a second body, passed to `createHeadField(head, { torso })`; `field.body` = both at rest, for growing, draping and the hand |
| `strands.js` | `createStrands(blocks, coarse)` -> strands, fills `block.bind`; `carry(blocks, solver)` | one strand per clump centre (`block.clump[g] === g`) of each simulated layer, at most 420 |
| `solver.js` | `createSolver(strands, sdf, { torso, free, ...settings })` | **no imports**, typed arrays only, so that it can move to a worker (§12) |
| `follow.js` | `createFollow()` -> strand texture, hand, `attach(material)`; `followStrands(vertexShader)` | §6 |
| `physics.js` | `createPhysics(system, { tier })` -> `{ update(dt, drivers), step(seconds, drivers), reset(), tune(), tier, stats, dispose() }` | fixed steps, tiers, sleep |
| `character.js` | `loadCharacter(name, bones)`, `createCharacter(object, measures, bones)` -> `{ object, anchor, field, arms, drivers, prepare(blocks), play(gesture, side), pose({ angles, gesture, t }) }`, `BODIES`, `BONES` | §8 |
| `arm.js` | `createArm()` -> `reach(pose)`, `plan(poses)`, `room(poses, skin)`, `relax()`, `writeCapsules()`, `writeSides()`; `createHandPose()`, `LIMITS` | §8. Knows no bone names |
| `gesture.js` | `GESTURES`, `createGesture(name, { touch, center, side, shape, arm })` -> `{ duration, poses, at(t, pose), lean(t, out) }` | §9 |
| `touch.js` | `feelHair(blocks, body)` -> distance field of the hair's outer surface | §9 |
| `cards.js` | `buildCards(blocks, options, geometry)`, `onCurve(block, guide, at, place, direction)` on the smooth curve of a guide, `see(blocks, field)` -> `block.light(place, out, offset)`, `block.open` | §15.1, §15.3 |
| `hairs.js` | `buildHairs(blocks, most)`, `createHairs(system, far)`: thin strands on the cards, behind `system.setStrands()` | §15.4. Called hairs in the code, because `strands.js` holds those of the solver |
| `guides.js` | `growGuides()`, `turnOutward()`, `ease(block, field)` -> `block.curve`, `partingLine(layer, field)` | what only drawing needs goes into `block.curve`; strands, hands and checks read `block.position` |
| `motion.js`, `hand.js` | head motions, gaze, wind, head dragging; the bust's hand without an arm | demo page only |

**Hair space** = the space of the bust mesh and of all presets: head centre (0, 9.5, -4), Y up, face +Z, ponytail tie
(0, 17.8, -13.2). Solver, strand texture, colliders and shader uniforms all live there. The hair group hangs under the
head, so the model matrix does the rest.

```js
physics.update(dt, {
	head,      // Matrix4, hair space to world
	torso,     // Matrix4 to world, or null (bust)
	capsules,  // Float32Array [ax ay az ra, bx by bz rb] per capsule, world space; palm and fingers first, then the arm
	sides,     // Float32Array, 4 numbers for each of the first capsules (palm and fingers), or null: where it presses, a unit vector,
	           // and how far behind its middle hair is still taken to that side; the arm never has any
	wind,      // Vector3, cm/s, world space
})
```

Which layers are simulated: `fall` and `tail` with a length above 2.5 cm. `gather`, `wrap` and `bun` are held at both ends and
stubble is too short; they only get the shader push-out. A plait (`braid` on a `tail`) has a single strand down its middle: its locks are
laid around `block.line` only after that was taken, so it swings as one rope.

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
[plan 3] `long-curls` uses it with 18 Hz. The clamp above has to be centred on the styled length, `clamp(rest - l, (rest - L) - 0.3 L, 0.3 L)`:
otherwise a spring softer than about 25 Hz counts its own load as an error and sags until the clamp stops it. Ringlets then give 1.2% on
average in a turn, 2.2% in strong wind. Stretch limits do not fit hair that is meant to stretch, so §11 has two of its own for it, by the
field `spring`; all other hair keeps the old ones.

**5.7 Hand and arm [tested].** Pairs once per frame: segment midpoint closer to the capsule axis than
`radius + L/2 + thickness + 2.5`. Capsules are interpolated over the substeps. **Test hair segments, not points**: a finger
fits between two points. Closest points of the two segments give `s` on the hair, `t` on the capsule, `n` from capsule to
hair, `depth = R - distance` with `R = radius + thickness`.

- One-sided (capsules with a `side`): split `n` into `a = n . side` and the rest `l`; `f = |l|^2 / (1.7 R^2)`; skip if `f >= 1`;
  `depth = R sqrt(1 - f) - a`; `n = side`. The 1.7 closes the gaps between fingers. Hair farther behind than `a = -3` cm is not
  touched. In a hand that closes around hair every bone has its own side, and beyond -0.3 cm it is an ordinary obstacle:
  otherwise it pulls hair through itself [plan 2].
- All capsules together push a segment by no more than the speed below allows, and the untouched rest of a strand near a hand
  at most 1.6 times as fast: four bones pushing at once threw single locks half a metre high at 800 cm/s [plan 2].
- Push: `k = min(depth, leave h) / m` with `leave` from 5.9, `m = max(0.25, w0 (1-s)^2 + w1 s^2)`; ends move by `n w0 (1-s) k` and `n w1 s k`. The
  0.25 matters: beside a pinned root the lever arm goes to zero and the push explodes.
- Friction: slip of the contact point against the skin in this substep, split along and across the hair. Take back at most
  `muAlong (push + grip h^2)` and `muAcross (push + grip h^2)`. Hair slides along the hand easily and sideways hardly.

**5.8 Head and body [tested].** After the hand, so that the body wins. For points that can get there within the frame, at one and a
half times their speed, at most from 3 cm away; strands near a hand from 6 cm, because it can fold them down by 5 cm in one frame
[plan 2]: if `sdf(x) < clear`, move along the gradient by at most `150 h`; friction the same way with `muSkin`. The push must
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
`occlude()` (now `see()`, §15.3) so that inner hair moves less (open hair 2 to 3 times as far, 20 times on the bob). Replaced `swayed()`.

## 6. Cards follow strands

[tested] `spike/follow.js`: shader chunk, strand texture, and how both go into the card and the depth material. Its picture
differs from skinning on the CPU in at most 0.03% of the pixels, shadows included. Port it.

Texture: RGBA32F, nearest filter, 512 particles per row, two texels per particle: `(x - rotate(q, y), 0)` and `q`. `q` is
the average of the carried rotations of the two segments that meet there. `texelFetch` works on every WebGL2 device; about
200 KB per frame. All detail levels share it.

New attributes, 13 of 16 slots with instancing (14 since `seen` of §15.3): `core` (vec3, centre of the card row in the styled pose) and `bind` (vec2:
particle position on its strand as a float, negative = not simulated; how far the hand may push this row,
`smoothstep(0, 1.5 cm, distance from the root)`, for tied hair from the nearer end). A second strand per row was planned with
weight 0; it is left out until gaps show. `shade` is a vec3 now.

Position = `pushed(follow(bind.x, core), bind.y) + turned(q, position - core)`: both edges of a ribbon move together. Turn
`normal`, `strand` and `seen.xyz` with the same `q`, before `<defaultnormal_vertex>`. The same chunk (`followStrands()`) is in the card,
the solid view with its own shadow, and the guide lines, where each point is its own core [tested, also against the CPU].

**Card rows.** `chooseSections()` in `cards.js` adds a row only where the *styled* curve bends (where exactly: §15.1), so straight hair cannot
bend at all. Add a largest row spacing for simulated layers: 2.2 / 4.5 / 9 cm for the three detail levels. The 60,000
triangle limit (D-12 in `.plan/hair-cards`) was our own choice: raise it to 90,000 for long loose styles.

**Outward direction below the jaw [tested].** `fall()` in `guides.js` takes "outwards" as away from the head's centre. Below
the jaw that points along the strand: cards face the wrong way, `occlude()` (now `see()`, §15.3) looks along the hair itself, and long hair turns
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

## 8. Character [plan 2]

**Source:** MakeHuman base mesh, rig and targets, CC0, at a pinned commit with checksums. `scripts/make_bodies.py` (standard library
only) makes `public/model/woman.glb` (160.5 cm, 0.69 MB) and `man.glb` (174.8 cm, 0.67 MB): upper body to the hips, 59 bones (all
that nothing moves by itself is merged into the bone above), centimetres, face +Z. `extras.tail` holds the end of every bone,
`extras.bare` how many triangles of a part are its outer surface.

- **The figure is always clothed.** The T-shirt comes from the garment layer, cut along distance functions (a sphere for the
  collar, planes for sleeves and hips) by splitting triangles, with a hem and a lid at the hips. Skin goes on for some
  centimetres below it. Cloth and skin have the same weights, a vertex has at most four bones that fade out smoothly.
- Clay material like the bust.

**Hair space:** `BODIES` has the place in the file that becomes its origin: (0, 140.94, 9.6) for the woman, (0, 155.24, 10.3) for the
man. At rest hair space is the world. Only `hairline` is fitted per head; all presets fit both.

**Scalp:** skin inside the hairline is bound to the skull when a figure is loaded (`bindScalp`); below it the neck takes over within some
centimetres. Figures give the nape to the neck, and there the skin slid away under its hair by up to 1.7 cm when the head turned.

**Any skeleton:** `BONES` names the bones by role. Every joint is measured at rest and turned by `q` along the axes of the world, so
names and axes of bones do not matter (`check("skeleton")` renames and turns them all).

**Colliders:** two mesh fields, head with upper neck and trunk with lower neck, 4 cm in both, made solid by lids and flood fill
(`meshSdf(geometry, cell, true)`) from the outer surface only. The trunk field is baked with hanging arms; a lifted shoulder comes
from its capsule. 24 capsules of the arm in use, fitted to the skin within 0.4 cm (deltoid 1.1 cm): 4 palm, 15 fingers, 2 forearm,
2 upper arm, 1 shoulder.

**Head motion:** a turn is shared between three neck bones and the head. The page adds idle, look at the pointer, turn, nod.

**Arm:** two-bone reach with one free angle, where the elbow points. A cost decides it: bend of the wrist both ways, twist of the
forearm, elbow too high, in front of the chest, behind the back or too close to the trunk, and joints near their limits. For a whole
gesture the elbow gets a planned way (dynamic programming over the angle, cost + distance), or it jumps between two good places.
Clavicle and shoulder take 30% of the arm's rise. The two bones of the upper arm share its roll, or the sleeve is wrung at the shoulder;
it is counted from 105 degrees inwards to 255 outwards, because half of half a turn would flip otherwise. The forearm rolls along
with the hand. What a wrist cannot do is taken off the hand (`mend`). Limits in degrees: wrist -70 to 80 and -35 to 22, twist +-85,
elbow 148.

## 9. Hand gestures [plan 2]

A gesture is data: keys along a way over the hair. Places and directions are counted outwards, up and forwards from the head's
centre, so the right hand is the mirror image of the left. `createGesture()` turns it into a take, 60 hand poses per second:

1. **Touch surface** (`feelHair`): a distance field around 90% of the resting hair, united with the body + 1.2 cm, 50 to 65 ms per
   hairstyle, usable from every side. The way ends where the hair does: too little hair, or the surface drops away.
2. **Hand:** the palm is a rigid plate that settles on heel, knuckles and fingers, with the straight fingertips not below the hair;
   then every finger bends joint by joint until its pad lies on the hair, but never so far that the rest of it would dive in: hair
   would lie across its tip. The finger that lies on the hair leads, the others stay within 10 degrees per joint of the one beside
   them, or a finger dips into a gap alone. The thumb keeps off the finger beside it. `comb` instead points spread fingers into the
   hair, up to 4.5 cm deep, tips at least 0.8 cm off the skin.
3. **Smoothing:** 0.12 s for the hand, 0.28 s for the fingers, or they snap open at the shoulder. Turning takes time on the way, too.
4. **Room:** the real hand of the real arm stays 0.7 cm off head, trunk and its own raised shoulder; where it would not, it is moved
   away early and softly. Closer, and hair is caught and flung. It goes along with the head just as the hair below its fingers does.
5. **Arm:** up from hanging in 1.1 s, elbow first; down in 1.15 s, the hand lets go first. Hands that end beside or behind the head
   go home around the neck to the front of the shoulder before the arm sinks.
6. **Head:** leans towards the hand by up to 9 degrees just before it lands and comes back as it goes down.

| Gesture | Path | Contact | For |
|---|---|---|---|
| `stroke` | temple, down the side, in front of the shoulder, to the tips; short hair only to the jaw | flat hand, one side | `long-waves`, `long-straight`, `wavy-bob`, `low-bun`, `short-curly`, `buzz`, `man-bun`, `afro-fade` |
| `comb` | beside the face down to above the shoulder, fingers in the hair, palm turning from head to shoulder | all sides, strands part around the fingers | `lob-bangs`, `long-curls`, `curtains` |
| `rake` | forehead, over the top, to the nape, elbow high | spread fingers, one side, fingertips as firm as the palm; hair stands up between them | `pixie`, `crop`, `side-part`, `quiff`, `slick-back` |
| `tail` | from behind around the ponytail, loosely closed, 20 cm down, thumb along it | every bone towards its own inside | `ponytail`, `braid` |
| `tuck` | fingertips sweep the hair beside the face back over the ear | one side | by button |

What does not work, and why, is in `.plan/hair-physics-2-character/HARNESS.md`: above all a palm on the neck above the own shoulder
(elbow or wrist would break: use the fingertips there), and any way that goes closer than 14 cm to the own shoulder joint.

A style names its gesture in the field `gesture`.

## 10. Parameters

Per layer or style, as data. Values from the spike:

| | long loose, ponytail | bob | short curls |
|---|---|---|---|
| local shape, Hz, root / tip | 9 / 3.5 | 12 / 6 | 16 / 10 |
| hold, Hz, root / tip | 1.6 / 0.35 | 2.5 / 1.2 | 4 / 3 |
| spacing, cm | 2.2 | 2.2 | 1 |

[plan 3] In between: `long-straight` 8 / 3 (heavier), `crop` 14 / 8 with hold 3.5 / 2.2 and spacing 1.4, all other hair between 5 and 22 cm
as the bob. `long-curls` as long hair plus `spring` 18 Hz. The plait has `thick` 1.35 cm instead of 0.4: thicker and a closing hand
stretches it, thinner and fingers get into it.

In `styles.js` these are the layer fields `shape`, `hold`, `spacing`, `spring` and `thick`, with the flat factors `stiffness` and
`hold`. Shared, in `solver.js`: `air` 1.6/s (the spike's 1.2 let a lone lock of the bob swing on at 6.6 cm/s after 2.5 s), `follow` 1.5/s, `visc` 25/s, `muSkin` 0.15, `muAlong` 0.12, `muAcross` 0.5, `grip` 150 cm/s², push-out
150 cm/s, `hairFriction` 4/s, `hairPush` 60, `crowd` 3, thickness 0.4 cm, stretch limit 1.049. The shape ramp reaches the
tip value at half length. Friction values were tuned by eye; literature only confirms that hair is rougher from tip to root
than from root to tip.

## 11. Budgets and acceptance numbers

All checked in the page with deterministic stepping (`physics.step(seconds)`, no clock, no `Math.random`).

| Check | Limit | Spike | Plan 1, worst of 4 presets | Plan 2, worst of woman and man, 5 gestures, both hands | Plan 3, worst of 18 styles on their figure and on the bust, 5 gestures, both hands | Plan 4, the same as plan 3 |
|---|---|---|---|---|---|---|
| drift, 4 s still | 0.15 cm | 0.07 | 0.05 | 0.05 | 0.05 | 0.05 |
| average stretch / segments over 5% | 0.1% / 0.1% (short curls 1%) | 0.006% / 0.02% (0.5%) | 0.025% / 0.054% (0.069%) | 0.026% / 0.023% | 0.076% / 0.054% (0.099%); springy hair has the rule below | 0.076% / 0.069% (0.099%) |
| depth inside closed parts of the body | 0.4 cm (short curls under a palm 0.8) | 0.29 (0.76) | 0 (0) | 0 | 0.22 (0) | 0.12 (0) |
| card rows inside the hand after push-out, counted from 1.5 cm off the root (§6) | 0 to 2 per frame | 0 (pushed at full strength everywhere) | 1.5 (bob, comb), else 0.3 | 0 (woman), 0.5 (man, `tail` on a bob), 0.02 for the gestures the styles name | 0.6 (`long-straight`, `stroke`) | 0.4 (`long-straight`, `stroke`) |
| gesture `stroke` moves long hair by | 4 to 20 cm | 9.6 | 8.7 (left hand), 4.3 (right) | 12.9 (woman), 9.5 (man) | 6.2 to 14.1, for hair that hangs onto the shoulders; `wavy-bob` ends above them and moves by 1.8 | up to 13.5 |
| average distance from the style, 2 s after the hand has left, memory off | 0.1 cm | 0.01 | 0.027 | 0.09 (`tail` on loose long hair), else 0.03 | 0.07 (`stroke` through `long-waves`), else 0.03 | 0.07 |
| fastest point 2.5 s after everything stopped | 5 cm/s | 3.2 | 4.4 (a lone lock of the bob), else 1.5 | 3.8 | 4.1 (`long-curls`, bust) | 4.1 (`long-curls`, bust) |
| head snapped by 35 degrees in one frame | finite, settles | yes | yes, 1.7 cm/s after 3 s | yes, 3.4 cm/s after 3 s; a single lock may slide off the shoulder later | yes, 1.4 cm/s after 3 s | yes, 1.7 cm/s after 3 s |
| time per frame, p95, steps and card rotations without the texture upload: high, 1x / low, 4x slower / minimal, 6x slower | 7 / 12 / 13 ms | 5.8 / 10.8 / 12.3 | 5.7 / 10.2 / 10.9 | 6.4 / 11.4 / 11.6 ms | 4.3 / 8.1 / 8.6 ms (`long-waves`) | 4.5 / 8.3 / 9.0 ms (`long-waves`) |
| textured ponytail and bob without physics | unchanged | - | unchanged, 64 pictures | bust identical byte for byte, at rest and in a nod with wind (its test hand plays the new gestures) | styles were reworked | new look |
| hand inside head or trunk / inside its own arm | 0.3 cm | - | - | 0 / 0 | 0 / 0 | 0 / 0 |
| hair caught between hand and body | 0.1 s | - | - | 0.03 | 0 | 0 |
| fastest point of the hair during a gesture | 300 cm/s | - | - | 246 (`rake` through a bob), 159 for the gestures the styles name | 245 (`tail` through `long-curls`), 130 for the gestures the styles name | 245 (`tail` through `long-curls`) |
| hand off its place; joints of the arm | 0.5 cm; §8 | - | - | 0; elbow 147, wrist 64 and 22 degrees | 0; elbow 147, wrist 66 and 22 degrees | 0; elbow 147, wrist 66 and 22 degrees |
| thumb inside another finger; fastest bone of the arm | 0.5 cm; 500 degrees/s | - | - | 0.39; 360 | 0.39; 413 | 0.39; 412 |
| a finger bent more than the one beside it, all its joints together | 30 degrees | - | - | 29 | 29 | 29 |
| skin with hair on it moves against the head | 0.03 cm | - | - | 0 | 0 | 0 |
| springy hair (`spring`): average stretch / segments off by more than 25% | 4% / 1% | - | - | - | 2.2% / 0.22% | 2.7% / 0.29% |
| triangles on any head: hair that hangs onto the shoulders / all other | 90,000 / 60,000 | - | - | - | 89,336 (`long-curls`, man) / 59,190 (`ponytail`, woman) | 78,272 (`long-waves`) / 59,318 (`afro-fade`) |
| another hairstyle without draping, on a desktop | 150 ms | - | - | - | 92 (`long-curls`) | 112 to 133 (`long-curls`) |

`check("physics", style)` covers the motions, and on the bust the gestures; `check("character", style)` all gestures of a figure, with
the seven rows about hands; `check("cards")` counts triangles and measures how far cards leave their curves; `check("light")` measures §15.3; `check("thin")` builds and draws thin strands (§15.4); `check("speed")` measures frames, rebuilds and
the time to draw, in the tier the page runs in (`shot.mjs --throttle`), and `.plan/hair-physics-1-core/tools/compare.mjs` compares pictures. The solver stops stretching at 4.9%,
so that segments at its limit do not count as over 5%.

`python3 .plan/hair-physics-4-look/tools/checks.py` runs all of it for every style in a good minute (`.plan/hair-physics-3-styles/tools/all.py speed` the times), and `pictures.py` beside the latter makes the
pictures in `docs/hair-physics/styles/`.

Numbers do not show ugliness. Every visual task also renders a filmstrip and someone looks at it. A style is done when somebody who does
not know its name says it at first sight.

One lock that comes to lie on the edge of a shoulder may slip off seconds after a turn. It is chance, about one head of hair in four
(`seed`), and no error of the solver; `long-waves` has a seed for which it does not happen in the checks.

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
- What plan 1 ran into is in `.plan/hair-physics-1-core/HARNESS.md`, what plan 2 ran into in
  `.plan/hair-physics-2-character/HARNESS.md`, plan 3 in `.plan/hair-physics-3-styles/HARNESS.md`, and plan 4 in `.plan/hair-physics-4-look/HARNESS.md`.
- Passing code to `--eval` works up to about 1 MB of arguments; assets must come from a URL.
- Read `.plan/hair-cards/HARNESS.md` as well: it applies to all work in `src/hair`.

## 14. Not planned

Hair cutting, wet hair, beards, two characters touching each other, hair against long fingernails or jewellery, cloth
simulation, WebGPU.

## 15. Look [plan 4]

Why: the report `State-of-the-Art Hybrid Human Hair Simulation...md` in the repository root was compared with this project on 2026-12-23. The
motion is close to what it advises for browsers; the drawing is not. In this section **[tested]** ran in `spike/look.js` inside the
real page, on `long-waves` unless something else is named, on an M3 Pro. Port that file, do not derive it again.

**15.1 Smooth curves [plan 4].** Long hair showed corners (`spike/img/look-smooth.jpg`, left): a guide has 20 to 24 points and nearly every one was a card
row already. Physics is not the cause, `physics=0` looks the same. Cards now follow a Catmull-Rom curve through the points, after growing, draping and binding, and
only cards do (`onCurve()`, `measure()`, `chooseSections()` in `cards.js`). Places follow the curve; normals, `facing`, `open` and `bind` are blended in straight lines.
The curve is centripetal: a uniform one makes little loops where two points lie close together, as in buns and on the shoulder.

- **Rows go exactly where a limit is reached**, anywhere on the curve, not on refined points as in the spike: 12 to 25% fewer triangles, and 1 to 16 ms more per rebuild instead of 8 to 28.
  An arc leaves its chord by length x turn / 8; the limits are 0.03 cm and 18°, more in a layer with `kink`.
- **Hidden hair counts 0.4** (openness under 0.4, fading to 1 at 0.8). Half of all long hair is hidden. That pays for smooth outlines: `long-waves` 78,272 triangles on the man.
  In buns and plaits (`WOUND`) it counts 0.55, because deep cards show through the gaps of others there, and it stands in the way of light only 0.4 times as much: a cell full of wound hair would be a wall.
- Tight coils cannot keep to 20° within 60,000 triangles: `short-curly` has `kink` 27, `afro-fade` 39. They leave their curve by no more than others.
- **The crumpled patch at the shoulder** came from the guides: hair on the inside of a bending lock doubles back like a hairpin when it is draped. `ease()` in `guides.js` straightens that in
  `block.curve`, which only cards use. The same for tied hair beside the ear. Making cards lie flat on the shoulder was tried and looks worse.

What the spike found, for the record:

- Do not raise `samples` in `styles.js` instead: hair then grows differently, and another hairstyle comes out.
- Do not refine `system.blocks` themselves: strands, `feelHair()`, `carry()` and the checks read them.
- Rows can now go where the bends are. Triangles on the woman, hero level, by the `tolerance` of `chooseSections()`:

| | before | 6° | 10° | 14° | 20° | limit |
|---|---|---|---|---|---|---|
| `long-waves` | 75,390 | 144,622 | 112,636 | 95,262 | 84,960 | 90,000 |
| `long-curls` | 82,940 | 189,902 | 118,832 | 95,806 | 72,750 | 90,000 |
| `short-curly` | 54,058 | 122,156 | 90,030 | 70,166 | 54,938 | 60,000 |
| `afro-fade` | 49,066 | 108,356 | 97,750 | 80,914 | 64,102 | 60,000 |
| `wavy-bob` | 53,186 | 108,914 | 79,092 | 61,684 | 47,792 | 60,000 |
| all others, most | 72,076 | 107,756 | 76,584 | 74,038 | 72,540 | their own |

  At 20° curls are clearly better than before, with fewer triangles (`spike/img/look-curls.jpg`); long waves still show slight corners at the
  jaw. 6° shows none. An angle is the wrong measure: a wide bend needs rows, a tight one hardly.

**15.2 Light through hair [plan 4].** Before, both highlights were multiplied by `wrapped`, so no light ever came through from behind. `ways()` in `material.js` has the three ways through a
hair: reflected (R), straight through (TT, coloured), off the back wall (TRT, coloured twice), after Marschner 2003 in the cheap form of Karis 2016. The diffuse part keeps its
formula and the darker roots (`mix(0.5, 1.0, ...)`), but takes its shade from 15.3.

- **All three lobes are wider than for a single hair**, because the hairs of a lock lie in many directions: R 0.14, TT 0.25 (spike 0.12), TRT 0.4 (0.2), and TRT fades slowly around the hair (`exp(4 cp)`,
  spike `exp(17 cp)`). A narrow TT leaves dark holes where waves turn; a narrow TRT shows only when light and camera stand in line, and hair loses a third of its brightness.
- **TT colours light more deeply** than one hair would (exponent 1.3, not 0.5): light that comes through has passed several. That makes the edge golden; with 0.5 it is white.
  TT is not multiplied by `wrapped`, nor by the darker roots: at the crown hair is thinnest, and that is where a high light has to come through.
- R takes on 60% of the hair's hue, as the old highlight did, and is as bright as its card (`light`), or stubble glitters grey.
- Diffuse light is raised by 1.6 for dark hair, falling to 1 for white, which cannot give back more than it gets.
- The factors were solved for, not guessed: `.plan/hair-physics-4-look/tools/colour.py` measures the mean colour of the hair of all 18 styles, old and new. Front and back are at 0.99 on average, 52 and 48 of 54
  colour channels within 15%. Darkest: `low-bun` from behind, 0.8. Only `ponytail` and `slick-back` needed more `shine`.
- `shine` scales all three. `material.shift`, the offset per strand, goes into the sum of the angles.
- **The page's rim light** stands at 14 cm instead of 42, a little weaker (1.6): light goes on through hair in the slant in which it comes in, so from high up only the crown glows. Now blond hair has a bright edge on the page.
- **Tone mapping** keeps light hair from clipping to white: white hair clipped on up to 38% of its pixels, now nowhere. It belongs to the page (`main.js`), not to the library. `NeutralToneMapping` does **not**
  leave darker colours alone: below 0.08 it takes nearly the whole smallest channel away, `#442b1d` becomes `#3d1e03`, brown hair turns orange and a red pixie fire red. The page uses
  only its shoulder, begun at 0.55 so that strands stay visible in white hair, as `CustomToneMapping`: all darker colours are what they were.

**15.3 Light from a direction [plan 4].** TT needs to know whether light gets there at all: only the key light casts shadows, and the rim light would
shine through the skull. `see()` in `cards.js` took the place of `occlude()` and its single number: light from direction `l` arrives with the share
`w + dot(xyz, l)`, held between 0 and 1.

- **On the grid, not at the points.** Hair, head and body (0.6 cm below their surface) fill the coarse grid. For each of 14 directions it is added up cell by cell, beginning at the side of the light; every cell
  keeps average and slope of what is left, and a place blends the eight cells around it. 8 to 20 ms instead of 42 to 187 for rays from every point, and neighbours differ half as much.
- **The blotches of the spike** had three causes: shares of the nearest cell; one share across the whole width of a card (now `block.light()` is asked at both edges of every row); and lumps of hair on one
  of the 14 lines (the grid is smoothed once, and hair blocks 0.1 per unit instead of 0.3 to make up for it).
- One attribute more, `seen` (vec4), 14 of 16 slots with instancing. `xyz` turns with the strand, the instance and the head, and keeps its length when the head is scaled.
- `block.open` comes from the same grid: the share from where the hair looks to and a little up, times 1.15, over the floor of 0.12 for long hair. Ambient light, wind and export use it. On outer hair
  it is 0.94 (before 0.95). In a gale it moves hair on average by 16% less (`lob-bangs`) to 19% more (`long-curls`) than before.
- Over all 18 styles and three bodies (`check("light")`) light from behind reaches hair in front of the head by 0.09 at most (`afro-fade`, else under 0.07), light from the front hair behind it by 0.06, and
  hair in front gets at least 0.78 of light from the front. That is about all hair with the head between itself and the lamp: above the skull light from behind is right. On the outermost curls alone it is too
  much: 0.25 on `short-curly`, 0.28 on `afro-fade`. They stand out so far that light reaches them from everywhere but straight behind, which four numbers cannot say.
- It is baked in the styled pose and turns with the strands, and runs once per hairstyle, not on a change of tier. Hair that a hand lifts keeps its old light; nothing of that shows in the filmstrips.

**15.4 Thin strands [plan 4, gate passed].** The biggest step close up. Every card is cut lengthwise into strands of 0.025 cm; attributes are blended across the card, so the same light, physics and shadows
work at once. In the spike a frame with 30,000 took 31 to 43 ms. Now it takes 13, cards included. Frame at 1400 x 1000 on an M3 Pro, waiting for the GPU, all from one run in turns
(`.plan/hair-physics-4-look/tools/strands.py`; `long-waves` fills a good third of the picture):

| | triangles | pixel ratio 2 | pixel ratio 1 |
|---|---|---|---|
| no hair | - | 3.3 ms | 1.2 ms |
| cards, canvas with alpha (as before plan 4: 10.9 and 4.6) | 0.07 million | 14.0 | 5.3 |
| cards, canvas without alpha | 0.07 | 7.7 | 2.8 |
| 30,000 strands, light per pixel, every row of the cards | 1.37 | 23.1 | 9.6 |
| - fewer rows (0.06 cm, 25 degrees, 4.5 cm) | 0.97 | 21.8 | 8.9 |
| - light per vertex, every row | 1.37 | 12.2 | 4.8 |
| - **light per vertex, fewer rows** | 0.97 | **10.6** | **4.4** |
| - very few rows (0.12 cm, 40 degrees, 9 cm) | 0.70 | 9.9 | 4.2 |
| - none on deep cards (openness under 0.4), as many on the others | 1.07 | 11.5 | 4.8 |
| 15,000, twice as wide | 0.49 | 6.9 | 2.7 |
| 60,000 | 1.95 | 20.1 | 8.3 |
| **30,000 lying on the cards** | 0.97 + 0.07 | **13.3** | **5.4** |
| 15,000 lying on the cards | 0.49 + 0.07 | 9.3 | 3.7 |

- **Verdict: passed**, 13.3 of 16 ms. Pictures: `spike/img/strands-gate.jpg`.
- **Light per vertex** is what counts. A strand is about a pixel wide, so there is nothing to see inside of it, and a row every 2 to 4 cm is enough even for the highlight.
- **The spike was wrong about opaque strands.** "Not faster" was measured with blending still switched on, in a canvas with an alpha channel. Then a GPU like Apple's has to light hidden hair as well. Without
  either, strands take 21 instead of 32 ms and **cards 7.7 instead of 14.0**. That is why the page asks for a canvas without alpha and `createHairMaterial()` switches blending off there.
- **Strands alone are see-through** where only one or two cards lie, at the hairline and in thin locks. Pushed 0.25 cm away from the camera, the cards fill those gaps and hide their own edges behind the strands. They also
  cast the shadow, so strands need no shadow pass.
- Rows, deep strands: fewer rows help a little, leaving out deep strands not at all. Drawing the outermost hair first changes nothing.
- Cutting 30,000 strands takes 65 to 80 ms (the spike: 1.1 s), 48 bytes per vertex. A strand faces the camera and is never drawn thinner than 0.7 pixels, or it flickers.

**How they are built in** (`src/hair/hairs.js`, `createThinMaterial()`; off until `setStrands(30000)` or `hair.html?strands=1`):

- **As many as the tile shows.** Strands per card go by its width, by how much of it the tile covers (`RECIPES` in `atlas.js`) and by openness squared: deep ones between those outside make hair a sixth darker.
  Never more than cover half of the tile's hairs, or loose locks turn solid. Stubble tiles get none: they show many short hairs one above the other, and long strands in their place made a fur of a buzz cut.
- They begin and end like the hairs of the tile: up to half a centimetre apart at the root, or a tied hairline gets teeth, and unevenly at the tip, or a fringe is cut with a ruler.
- **Most are a little darker than their card and a few much brighter** (0.7 to 2.8): that makes single threads. Mean light is 0.82 to 1.05 of that of cards.
- **Near and far.** Six passes over the head, drawn from none at 190 cm to all at 110; the picture changes by 1% from step to step. Cards move back with the first ones, but not at the roots, where skin is right below them.
  All strands in random order would take 2 ms longer, neighbours have to stay together.
- They come 150 ms after a new hairstyle and are all there after 0.75 s; a slider never waits for them. Tiers `low` and `minimal` draw cards only.
- Frame at pixel ratio 2, 11 styles, 0.3 to 1.4 million triangles (`strands-time.py`): `long-waves` 13.9 to 15.1 ms at rest, up to 15.7 while hair moves and with a hand in it, so just under the limit; `long-curls`
  and `long-straight` up to 13.9, all others up to 9.8. With 20,000 strands `long-waves` takes 12.6 to 13.5. That is drawing alone; the solver takes another 4 ms of the CPU for long hair. About 70 MB on the GPU.

**15.5 Hairline [plan 4].** Loose styles began with a clean cut like a cap, with a bright notch where the parting meets the forehead; faded styles had stubble on bare skin beside the paint, whose
edge was a polygon. Four blind readers, who saw old and new without names and in mixed order, prefer the new hairline of 14 styles, and more styles in every group than the old one. `short-curly` is a draw. For `buzz`,
`afro-fade` and `ponytail` they preferred the old picture in all four rounds, whatever was tried; these keep their old data (B-16 in DECISIONS.md of plan 4).

- **The paint matters most.** Hair looks as if it grew out of the skin when the skin under its first locks is darker, not when more hair is added: `cap: [-0.35, 0.6]`, from 0.35 cm outside the hairline, made
  `long-straight`, `pixie` and `curtains` right without any new hair. With stubble, paint begins where the last stubble ends and fades in slowly: `[-0.5, 0.6]`, as third and
  fourth number only at temples and ears.
  Behind combed back hair it has to stay hidden: `[0.25, 0.9]`, or a grey halo shows.
- **It took code after all.** `createCap()` left out every triangle of the head with a corner outside the hairline, so the paint ended along triangles of 1 cm. Now it reaches 0.6 cm outside and splits each triangle into
  four. `paintCap()` also paints the last bit of a parting (`partingLine()`), whatever the `cap`.
- **Fine hairs in front (`EDGE`)** help where hair leaves the hairline: combed back, tied, curls. Where a lock lies along the hairline they look like lashes, stitches or a trim of fur, at every density and angle tried.
- **Front layers**: `thin` 0.35 to 0.5 and `randomness` around 1.3 let some strands fall loose beside the face. No tile with gaps (`streaks`) for the first card beside a parting: skin shines through it in parallel stripes.
  Narrow roots (`taper: [0.25, ...]`) instead of wide ones above a bare forehead, or they stand there like shards.
- Changing a front layer moves strands of other layers as well, because locks push each other: check the motion again.

**15.6 Limits for plan 4.** Everything in §11 still holds, triangles included. In addition, worst of 18 styles on three bodies:

| Check | Limit | Spike | Plan 4 |
|---|---|---|---|
| hero cards leave the smooth curve by / turn between two rows, where hair can be seen | 0.05 cm / 20° | not measured | 0.046 cm / 19.2°; tight coils more: `short-curly` 27.9°, `afro-fade` 40.2° (at 20° they need 63,000 and 94,000 triangles) |
| light from behind on front hair, light from the front on back hair, average | 0.1 | 0.07 / 0.03 | 0.09 / 0.06; on the outermost curls alone up to 0.28, see 15.3 |
| light from the front on front hair, average | at least 0.6 | 0.73 | 0.78 |
| ambient light on outer hair, average, against the old openness (0.90 to 0.92) | within 10% | 0.71 to 0.82 | at least 0.84 |
| rebuild without draping, all steps together | 150 ms | 92 before, + 28 + 187 | 112 to 133 (`long-curls`) |
| a frame with cards at pixel ratio 2, more than before | 3 ms | 2 | 3.7 to 4.1 **less**; in a canvas with alpha 2.7 more |
| a frame with strands at 1400 x 1000, pixel ratio 2, M3 Pro | 16 ms | 43 | up to 15.7 (`long-waves`, hair moving), 30,000 strands on their cards |

Times are the best of several runs: other work was running on the machine. A rebuild that takes longer on a busy machine is no fault of the code; look at the times of an old copy of the page beside it.
