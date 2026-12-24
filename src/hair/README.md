# Hair cards

Generates real-time hair for a bald head: guide curves on the scalp, flat textured ribbons along them, and a hair shader.
With physics switched on, the hair follows the head, hangs over the shoulders, blows in the wind and gives way to a hand.
A [character](#a-character) brings a head, shoulders and arms along and strokes its own hair.
Needs nothing but `three` (tested on r170, r175 and r188). Copy this folder into a Vite project and import `index.js`.

```js
import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from "three"
import { createHairSystem, loadHead } from "./hair/index.js"

const renderer = new WebGLRenderer({ antialias: true }) // soft hair edges need multisampling
renderer.setSize(innerWidth, innerHeight)
document.body.append(renderer.domElement)

const scene = new Scene()
const camera = new PerspectiveCamera(30, innerWidth / innerHeight, 1, 500)
camera.position.set(110, 5, -6)
camera.lookAt(0, 0, -6)
const key = new DirectionalLight(0xffffff, 3)
key.position.set(40, 45, 50)
scene.add(key, new HemisphereLight(0xffffff, 0x444444, 1.2))

const head = await loadHead("/head.gltf", "Head") // or any Mesh with an indexed geometry
const hair = createHairSystem(head)
hair.generateHair({ style: "ponytail", length: 40 })
head.add(hair.group) // the hair follows the head
scene.add(head)

renderer.setAnimationLoop(() => renderer.render(scene, camera))
```

`main.js`, `gui.js`, `motion.js`, `hand.js` and `check.js` belong to the demo page (`hair.html`); the library does not import
them. Nor does it import `character.js`, `arm.js`, `gesture.js` and `touch.js`: take them along if you want a character.

## Functions

| function                                      | purpose                                                                            |
| --------------------------------------------- | ---------------------------------------------------------------------------------- |
| `createHairSystem(head, { atlas, field })`    | the hair of one head; returns the object below                                     |
| `.generateHair(config)`                       | rebuilds everything, returns `{ guides, cards, triangles, lodTriangles, ms, ... }` |
| `.setMode("curves" \| "solid" \| "textured")` | guide lines, coloured cards, or finished hair (default)                            |
| `.setColors({ rootColor, tipColor, shine })`  | changes the look without a rebuild                                                 |
| `.setDetail(0 \| 1 \| 2)`                     | fixes the level of detail; without a number the camera distance decides            |
| `.setStrands(count)`                          | thin strands for close-ups, see [Thin strands](#thin-strands); 0 = none (default)  |
| `.group`, `.hairMaterial`, `.dispose()`       | what to add to the scene, the shader, cleaning up                                  |
| `createPhysics(system, { tier })`             | makes the hair move, see [Physics](#physics)                                       |
| `loadAtlas(url, normalUrl)`                   | a hair atlas with the layout of `TILES` in `atlas.js`; pass it as `atlas`          |
| `exportHair(system)` in `export.js`           | the current hair as a GLB (`ArrayBuffer`)                                          |

## Config

| field                            | meaning                                                                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `style`                          | one of the [styles](#styles), or `"custom"`                                                                                                                                                                                    |
| `length`                         | cm                                                                                                                                                                                                                             |
| `density`                        | guides per square centimetre of scalp                                                                                                                                                                                          |
| `curl`                           | cm, radius of the coils                                                                                                                                                                                                        |
| `wave`                           | cm, sideways amplitude                                                                                                                                                                                                         |
| `clumpSize`                      | cm between locks                                                                                                                                                                                                               |
| `gravity`, `randomness`          | 1 is natural; 0 to 1                                                                                                                                                                                                           |
| `roots`                          | `"poisson"` or `"jittered"`                                                                                                                                                                                                    |
| `seed`                           | another number, another head of hair                                                                                                                                                                                           |
| `stiffness`, `hold`              | physics only: how firmly hair keeps its shape and its place, 1 is natural                                                                                                                                                      |
| `rootColor`, `tipColor`, `shine` | look                                                                                                                                                                                                                           |
| `gesture`                        | how a character likes to touch this hair, one of `GESTURES`                                                                                                                                                                    |
| `wearer`                         | `"woman"` or `"man"`: the figure on which the demo page shows it                                                                                                                                                               |
| `fade`                           | `[skin, full]`, cm above the head's centre: hair gets shorter and sparser from the second height down to the first, below which there is only skin. Stubble and the painted scalp follow                                       |
| `cap`                            | cm inside the hairline between which the painted scalp fades in, negative = outside: `[from, to]`, and two more numbers for the temples and around the ears. Close to the hairline it is the tone that first hairs grow out of |
| `layers`                         | only for `"custom"`: a list of layers                                                                                                                                                                                          |

### Styles

Every style works on every head and figure. All of them are in [one picture](../../docs/hair-physics/styles/all.jpg), and each has a
filmstrip in the same folder.

| made for a woman | hair                                          | gesture  | made for a man | hair                                        | gesture  |
| ---------------- | --------------------------------------------- | -------- | -------------- | ------------------------------------------- | -------- |
| `ponytail`       | high and wavy                                 | `tail`   | `short-curly`  | coils of 4 cm                               | `stroke` |
| `long-waves`     | parted in the middle, over the shoulders      | `stroke` | `buzz`         | 0.6 cm all over                             | `stroke` |
| `long-straight`  | sleek, parted on the left, to the chest       | `stroke` | `crop`         | choppy top combed forward, short sides      | `rake`   |
| `lob-bangs`      | to the collarbone, with a curtain fringe      | `comb`   | `side-part`    | combed over from a parting on the left      | `rake`   |
| `long-curls`     | springy ringlets                              | `comb`   | `quiff`        | high over the forehead, faded sides         | `rake`   |
| `pixie`          | short, the front swept to one side            | `rake`   | `slick-back`   | combed back, undercut                       | `rake`   |
| `low-bun`        | wound up at the nape, loose locks at the face | `stroke` | `curtains`     | parted in the middle, two wings to the ears | `comb`   |
| `braid`          | three locks plaited down the back             | `tail`   | `man-bun`      | wound up at the crown, faded sides          | `stroke` |
| `wavy-bob`       | to the jaw, with a fringe                     | `stroke` | `afro-fade`    | round top, faded sides                      | `stroke` |

### Layers

A style is a list of layers, and the seven numbers from `length` to `randomness` scale all of them: a layer's `length: 0.5`
means half the flat length. `curl` and `wave` are 0 unless you set them, in the config _and_ as a factor in the layer.

A layer says where hair grows, how it flows and what its cards look like. `LAYER_DEFAULTS` in `styles.js` documents every
field, and the presets there are good starting points. A custom style is plain data and survives JSON:

```js
hair.generateHair({
	style: "custom",
	length: 14,
	density: 1.5,
	wave: 0.6,
	layers: [
		{ name: "main", region: { azimuth: [35, 180] }, lift: 1.5, hug: 0.5, ball: 12, cut: -9, wave: 1, sweep: 0.6 },
		{ name: "fringe", region: { azimuth: [0, 45] }, lift: 1, cut: 1.5, tiles: ["lock", "streaks"] },
	],
})
```

How hair runs over the head is up to three fields of a layer:

- `parting` and `side`: a parting line from the crown to the forehead, turned by `side` degrees to the left (or, negative, to the
  right). Hair falls to both sides of it. Add a dense layer with `region: { part: [-0.35, 0.35] }` that starts on the line, or the scalp
  shows there; `part` counts centimetres from the line, to the left, so it can also tell the two sides of a side parting apart.
- `comb`: places on the head and what happens to hair there. `at` and `to` are directions from the head's centre (Y up, face +Z), `lift`
  and `length` are factors on those of the layer, `stand` says how upright hair leaves the scalp. In between it is blended, so that no
  seam shows. Next to a parting only the places on the hair's own side count, so name them for both sides:

```js
comb: [
	{ at: [0, 0.6, 1], to: [0, 0.6, -1], lift: 3, stand: 0.75 }, // stands up over the forehead and curves back
	{ at: [0, 1, 0], to: [0, 0, -1], length: 0.6 }, // lies flat on the top and is shorter there
	{ at: [0, 0, -1] }, // without `to`: falls by itself
]
```

What a layer does otherwise is its `path`:

- `fall`: hair grows out of the scalp and falls. Everything above is about this one.
- `gather`: from the scalp to the `tie` of the style, `{ position, direction, radius, bulge }` in centimetres of hair space.
- `tail`: from the tie down. With `braid: 9` it is plaited: each of three locks crosses to the other side and back within 9 cm.
- `bun`: wound up at the tie to a dome with the radius `bulge`; `wrap`: a lock around the tie that hides where everything meets.

For curls, `curl` and `pitch` give the radius and the height of a coil, and `curlStart` how far from the root it begins (0 to 1).
`spring` lets them get longer and shorter: 18 Hz bounces like ringlets; without it hair cannot stretch.

## Light and colour

Light reaches a hair in three ways, and each has its own colour: reflected off it (white), through it (deeper than the hair, seen against the light) and off its
back (tinted glints). So one lamp in front is not enough to see what hair can do:

- A `DirectionalLight` from the front and side, a `HemisphereLight` for the rest, and a second directional light behind the head, high and to one side. It makes the outline
  of the hair glow, and only the outline: hair, head and body stand in the way of light, also without a shadow map. If you switch shadows on, hair casts and receives them.
- Bright hair needs a tone mapping, or highlights burn out. `NeutralToneMapping` and `ACESFilmicToneMapping` work, but turn brown hair orange. The demo page keeps all colours up to
  half of the full brightness as they are and only bends what is above; copy the few lines after `CustomToneMapping` in `main.js` if you like that.

`rootColor`, `tipColor` and `shine` make every colour. Some that no style has:

| hair  | `rootColor` | `tipColor` |
| ----- | ----------- | ---------- |
| blond | `#a98654`   | `#e6cfa0`  |
| white | `#cfc9c0`   | `#f3f0ea`  |

**A shader of your own** finds these attributes in the geometry of `hair.textured`: `uv` (x from root to tip, y across the card), `uv1` (place in the atlas), `strand` (unit vector
along the hair), `normal`, `shade` and `seen`. `shade.x` is the share of ambient light, from 1 outside to nearly 0 deep in the hair. `seen` holds the same for lamps: light from the unit
direction `l` arrives with the share `clamp(seen.w + dot(seen.xyz, l), 0, 1)`. `strand`, `normal` and `seen.xyz` are in the space of the head and turn with a moving strand.

## Thin strands

```js
hair.setStrands(30000)
```

Close up, 30,000 strands of a quarter of a millimetre then lie on the cards, or fewer where hair is short or tied. They move with the same physics, give way to the same hand and take the same light,
worked out per vertex. Cards stay below them, fill the gaps and cast the shadow. [Cards and strands side by side](../../docs/hair-physics/styles/strands.jpg).

- **By themselves** they become more as the camera comes closer than 190 cm, all of them at 110; farther away, and with physics in the tier `low` or `minimal`, only cards are drawn. After a new hairstyle they appear a
  quarter of a second later, so that a slider does not wait for them.
- **The price** for long hair at 1400 x 1000 and pixel ratio 2 on an Apple M3 Pro: 14 to 16 ms per frame instead of 8, and about 70 MB on the GPU; 20,000 strands take 13. Shorter hair costs less. Use the canvas without alpha from [Good to know](#good-to-know).
- They are for one head in the foreground: instances and the exported GLB have cards only.

## Physics

One strand per lock is simulated on the CPU, up to 420 for a hairstyle, and all cards follow in the vertex shader. A complete
page with a turning head and gusts of wind:

```js
import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three"
import { createHairSystem, createPhysics, loadHead } from "./hair/index.js"

const renderer = new WebGLRenderer({ antialias: true })
renderer.setSize(innerWidth, innerHeight)
document.body.append(renderer.domElement)

const scene = new Scene()
const camera = new PerspectiveCamera(30, innerWidth / innerHeight, 1, 500)
camera.position.set(75, 5, 85)
camera.lookAt(0, 0, -6)
const key = new DirectionalLight(0xffffff, 3)
key.position.set(40, 45, 50)
scene.add(key, new HemisphereLight(0xffffff, 0x444444, 1.2))

const head = await loadHead("/head.gltf", "Head") // or any Mesh with an indexed geometry
const hair = createHairSystem(head)
const physics = createPhysics(hair) // before the hair is made, so that long hair can fall onto the shoulders
hair.generateHair({ style: "long-waves" })
head.add(hair.group)
scene.add(head)

const wind = new Vector3()
let before = performance.now()
renderer.setAnimationLoop((now) => {
	head.rotation.y = 0.6 * Math.sin(now / 700)
	head.updateMatrixWorld()
	wind.set(-150, 0, -100).multiplyScalar(1 + Math.sin(now / 900)) // cm/s
	physics.update((now - before) / 1000, { head: head.matrixWorld, wind })
	before = now
	renderer.render(scene, camera)
})
```

`update(dt, drivers)` returns whether anything moved: redraw shadow maps then, and only then. Every driver is optional and in
the space of the world:

| driver     | meaning                                                                                                                                                                                                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `head`     | `Matrix4`, the world matrix of the head that carries `hair.group`                                                                                                                                                                                                                                   |
| `wind`     | `Vector3`, cm/s; 300 is a breeze                                                                                                                                                                                                                                                                    |
| `capsules` | `Float32Array` with a hand or anything else that touches hair: per capsule one end (x, y, z), its radius, the other end, its radius. Up to 32                                                                                                                                                       |
| `sides`    | `Float32Array`, 4 numbers for each of the first capsules, the palm and fingers of a hand: a unit vector towards which it presses hair, and from how many cm behind its middle it still takes hair along to that side. Gaps between such fingers are closed. All other capsules touch from all sides |
| `torso`    | `Matrix4` of shoulders that do not turn with the head, see [Another head](#another-head)                                                                                                                                                                                                            |

| function                                      | purpose                                                                                                    |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `physics.tier`                                | `"auto"` (default), `"high"`, `"low"` or `"minimal"`: accuracy against time. "auto" measures and picks     |
| `physics.tune({ stiffness, hold, memory })`   | changes these without a new hairstyle. `memory: 0` stops hair from staying a little ruffled after a stroke |
| `physics.reset()`                             | hair back into its style, at rest, for example after a cut                                                 |
| `physics.step(seconds, drivers)`              | simulates without a clock, the same on every machine; `drivers` may be a function of time                  |
| `physics.stats`                               | `{ tier, strands, particles, ms, awake, ... }`                                                             |
| `physics.dispose()`                           | hair stands still again after the next `generateHair()`                                                    |
| `hair.generateHair(config, { drape: false })` | skips the fall onto the shoulders, for while a slider is dragged                                           |

When nothing moves, the physics sleeps and costs nothing. Without `createPhysics` the hair stands still and looks as it always
did.

**Your own style.** Layers with the path `fall` or `tail` that are longer than 2.5 cm move by themselves. `shape`, `hold`,
`spring`, `spacing` and `thick` in `LAYER_DEFAULTS` say how; shorter hair needs higher frequencies, see `SHORT` in `styles.js`.
For hair that reaches the shoulders set `hang: 0`.

## A character

A skinned figure that carries the hair, turns its head and touches the hair with its own hands. `woman` and `man` in
`public/model` come from MakeHuman's CC0 data, made by `scripts/make_bodies.py`.

```js
import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer } from "three"
import { createHairSystem, createPhysics } from "./hair/index.js"
import { loadCharacter } from "./hair/character.js"

const renderer = new WebGLRenderer({ antialias: true })
renderer.setSize(innerWidth, innerHeight)
document.body.append(renderer.domElement)

const scene = new Scene()
const camera = new PerspectiveCamera(30, innerWidth / innerHeight, 1, 500)
camera.position.set(110, -15, 110)
camera.lookAt(0, -15, -6)
const key = new DirectionalLight(0xffffff, 3)
key.position.set(40, 45, 50)
scene.add(key, new HemisphereLight(0xffffff, 0x444444, 1.2))

const body = await loadCharacter("woman")
const hair = createHairSystem(body.field.mesh, { field: body.field })
const physics = createPhysics(hair)
hair.generateHair({ style: "long-waves" })
body.anchor.add(hair.group)
scene.add(body.object)

body.prepare(hair.blocks) // after every new hairstyle: hands feel the new hair
const gesture = body.play("stroke", 1) // 1 = left hand, -1 = right hand
let before = performance.now()
renderer.setAnimationLoop((now) => {
	const t = (now / 1000) % (gesture.duration + 3) // once, then 3 s of rest
	body.pose({ angles: [0.1 * Math.sin(now / 1500), 0, 0], gesture, t }) // yaw, pitch and roll of the head
	physics.update((now - before) / 1000, body.drivers)
	before = now
	renderer.render(scene, camera)
})
```

| gesture  | what the hand does                                                                 |
| -------- | ---------------------------------------------------------------------------------- |
| `stroke` | lies flat on the hair and glides from the temple down over the shoulder            |
| `comb`   | the fingers reach in beside the face and are drawn down, strands pass between them |
| `rake`   | fingers from the forehead over the top of the head to the nape                     |
| `tail`   | closes loosely around a ponytail and slides down along it                          |
| `tuck`   | the fingertips sweep the hair beside the face back over the ear                    |

**Your own gesture** is an entry in `GESTURES` (`gesture.js`): keys along the way with a place, the direction of the fingers and
the part of the hand that touches. The rest is worked out: where the surface of the hair is, how each finger bends, where the elbow
goes, how the hand comes from the hanging arm and back, and how it keeps off head and shoulder.

**Your own figure** needs a skeleton with fingers, in centimetres, looking along +Z. Pass a table like `BONES` that says which
bone is which, `loadCharacter({ url, origin, hairline }, bones)`; names and axes of the bones do not matter. `origin` is the place
in the file that becomes the origin of hair space, so that the skull lies where the bust has its own: see `BODIES`. Clothing has to
lie outside the skin; list the triangles of the outer surface first in each part and put their number into `extras.bare`, then hair
collides with the clothing and not with what is below it. Skin inside the hairline is tied to the head bone when the figure is loaded,
so that hair stays on it when the neck bends.

## The demo page

`hair.html` takes its settings from the URL:

| parameter                                       | meaning                                                                                                                                |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `body`                                          | `bust` (default), `woman` or `man`; only the chosen one is loaded. Choosing a style in the menu also loads the figure it is made for   |
| `style`, and any field of the config            | the hairstyle, `hair.html?style=ponytail&length=30`                                                                                    |
| `hand`                                          | `none`, `auto` (what the style likes) or a gesture, and with which hand: `stroke,right`, `auto,both`. A figure starts with `auto,both` |
| `motion`                                        | what the head does: `still`, `idle`, `look` (follows the pointer), `turn`, `nod`                                                       |
| `wind`                                          | m/s and from where: `3,90`                                                                                                             |
| `mode`, `lod`, `view`, `zoom`, `spin=0`, `ui=0` | how it is shown                                                                                                                        |
| `strands=1`                                     | [thin strands](#thin-strands) in close-ups                                                                                             |
| `physics=0`, `tier`                             | without physics, or with a fixed tier                                                                                                  |

## Another head

Units are centimetres, Y is up and the face looks along +Z. Pass your own measurements to `createHeadField` and hand the
result to `createHairSystem` as `field`:

- `center`: a point inside the skull from which the whole scalp is visible.
- `crown`: direction from there to the crown.
- `hairline`: angle from the crown direction to the hairline, at evenly spaced azimuths from the forehead to the nape.
- `torso`: only if the shoulders are a mesh of their own that does not turn with the head: `meshSdf(geometry)` from `sdf.js`, in
  the space of the head at rest. Hair then grows and falls around them, a hand feels them, and `physics.update()` wants
  their world matrix as the driver `torso`.

Tied hair also needs its tie moved: `generateHair({ style: "ponytail", tie: { position, direction, radius, bulge } })`.

## Good to know

- For a crowd with the same hair, instance the finished geometry:
  `new InstancedMesh(hair.textured.levels[1].object.geometry, hair.hairMaterial, count)`,
  and `hair.cap` the same way.
- Render to a multisampled target: `antialias: true` on the renderer, or `samples: 4` on the render target when you use
  post-processing. Without it the hair still works, but its edges are hard.
- Give the renderer a canvas without an alpha channel, and hair takes about half as long to draw on Apple's GPUs, which skip hidden hair then. three.js always asks for one, so
  make the context yourself: `new WebGLRenderer({ canvas, context: canvas.getContext("webgl2", { alpha: false, antialias: true }) })`. The rest happens by itself. Not if the page
  is to be seen behind the scene.
- Hair as it grows only knows head and neck; layers with `hang`, and all moving hair, also keep out of the shoulders.
- `await __hair.check("physics")` on the demo page checks every moving preset against the limits in `check.js`,
  `check("character")` every gesture of a figure, `check("cards")` the triangles (at most 90,000 for hair that hangs onto the shoulders and
  60,000 for all other) and how closely cards follow their curves, `check("light")` where light gets to, `check("thin")` thin strands, and `check("speed")` the time per frame and per rebuild on your machine. `check("character", "quiff", [], { gestures:
["rake"], hands: [1] })` takes one style, one gesture and one hand.
- The exported GLB is in centimetres like everything here, while glTF counts in metres: scale it by 0.01 in your engine.
- Without an atlas image a procedural one is drawn, so no asset is required.
