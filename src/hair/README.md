# Hair cards

Generates real-time hair for a bald head: guide curves on the scalp, flat textured ribbons along them, and a hair shader.
With physics switched on, the hair follows the head, hangs over the shoulders, blows in the wind and gives way to a hand.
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
them.

## Functions

| function | purpose |
|---|---|
| `createHairSystem(head, { atlas, field })` | the hair of one head; returns the object below |
| `.generateHair(config)` | rebuilds everything, returns `{ guides, cards, triangles, lodTriangles, ms, ... }` |
| `.setMode("curves" \| "solid" \| "textured")` | guide lines, coloured cards, or finished hair (default) |
| `.setColors({ rootColor, tipColor, shine })` | changes the look without a rebuild |
| `.setDetail(0 \| 1 \| 2)` | fixes the level of detail; without a number the camera distance decides |
| `.group`, `.hairMaterial`, `.dispose()` | what to add to the scene, the shader, cleaning up |
| `createPhysics(system, { tier })` | makes the hair move, see [Physics](#physics) |
| `loadAtlas(url, normalUrl)` | a hair atlas with the layout of `TILES` in `atlas.js`; pass it as `atlas` |
| `exportHair(system)` in `export.js` | the current hair as a GLB (`ArrayBuffer`) |

## Config

| field | meaning |
|---|---|
| `style` | `"ponytail"`, `"long-waves"`, `"wavy-bob"`, `"short-curly"`, `"afro-fade"` or `"custom"` |
| `length` | cm |
| `density` | guides per square centimetre of scalp |
| `curl` | cm, radius of the coils |
| `wave` | cm, sideways amplitude |
| `clumpSize` | cm between locks |
| `gravity`, `randomness` | 1 is natural; 0 to 1 |
| `roots` | `"poisson"` or `"jittered"` |
| `seed` | another number, another head of hair |
| `stiffness`, `hold` | physics only: how firmly hair keeps its shape and its place, 1 is natural |
| `rootColor`, `tipColor`, `shine` | look |
| `layers` | only for `"custom"`: a list of layers |

A style is a list of layers, and the seven numbers from `length` to `randomness` scale all of them: a layer's `length: 0.5`
means half the flat length. `curl` and `wave` are 0 unless you set them, in the config *and* as a factor in the layer.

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

## Physics

One strand per lock is simulated on the CPU, 40 to 400 for a hairstyle, and all cards follow in the vertex shader. A complete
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

| driver | meaning |
|---|---|
| `head` | `Matrix4`, the world matrix of the head that carries `hair.group` |
| `wind` | `Vector3`, cm/s; 300 is a breeze |
| `capsules` | `Float32Array` with a hand or anything else that touches hair: per capsule one end (x, y, z), its radius, the other end, its radius. Up to 32 |
| `side`, `flat` | a flat hand: unit `Vector3` towards which its first `flat` capsules press. They then act on one side only and close the gaps between fingers |
| `torso` | `Matrix4` of shoulders that do not turn with the head, see [Another head](#another-head) |

| function | purpose |
|---|---|
| `physics.tier` | `"auto"` (default), `"high"`, `"low"` or `"minimal"`: accuracy against time. "auto" measures and picks |
| `physics.tune({ stiffness, hold, memory })` | changes these without a new hairstyle. `memory: 0` stops hair from staying a little ruffled after a stroke |
| `physics.reset()` | hair back into its style, at rest, for example after a cut |
| `physics.step(seconds, drivers)` | simulates without a clock, the same on every machine; `drivers` may be a function of time |
| `physics.stats` | `{ tier, strands, particles, ms, awake, ... }` |
| `physics.dispose()` | hair stands still again after the next `generateHair()` |
| `hair.generateHair(config, { drape: false })` | skips the fall onto the shoulders, for while a slider is dragged |

When nothing moves, the physics sleeps and costs nothing. Without `createPhysics` the hair stands still and looks as it always
did.

**A stroking hand.** `gesture.js` knows where a hand goes: `createGesture("stroke" | "comb", { points, field, side })` with
`points: hair.blocks.map((block) => block.position)` and `field: hair.field`. Its `at(seconds, joints)` fills the joints from
`createJoints()`, in the space of the hair; `handCapsules(joints)` turns them into capsules, which you move into the world with
`head.matrixWorld`. `main.js` shows all of it, `HAND` holds the measurements.

**Your own style.** Layers with the path `fall` or `tail` that are longer than 2.5 cm move by themselves. `shape`, `hold`,
`spring`, `spacing` and `thick` in `LAYER_DEFAULTS` say how; shorter hair needs higher frequencies, see `SHORT` in `styles.js`.
For hair that reaches the shoulders set `hang: 0`, and `parting: 100` for a centre parting.

## Another head

Units are centimetres, Y is up and the face looks along +Z. Pass your own measurements to `createHeadField` and hand the
result to `createHairSystem` as `field`:

- `center`: a point inside the skull from which the whole scalp is visible.
- `crown`: direction from there to the crown.
- `hairline`: angle from the crown direction to the hairline, at evenly spaced azimuths from the forehead to the nape.
- `torso`: only if the shoulders are a mesh of their own that does not turn with the head: `meshSdf(geometry)` from `sdf.js`, in
  the space of the head at rest. Hair then grows and falls around them, a hand feels them, and `physics.update()` wants
  their world matrix as the driver `torso`.

A ponytail also needs its tie moved: `generateHair({ style: "ponytail", tie: { position, direction, radius, bulge } })`.

## Good to know

- For a crowd with the same hair, instance the finished geometry:
  `new InstancedMesh(hair.textured.levels[1].object.geometry, hair.hairMaterial, count)`,
  and `hair.cap` the same way.
- Render to a multisampled target: `antialias: true` on the renderer, or `samples: 4` on the render target when you use
  post-processing. Without it the hair still works, but its edges are hard.
- Hair as it grows only knows head and neck; layers with `hang`, and all moving hair, also keep out of the shoulders.
- `await __hair.check("physics")` on the demo page checks every moving preset against the limits in `check.js`, and
  `check("speed")` the time per frame on your machine.
- The exported GLB is in centimetres like everything here, while glTF counts in metres: scale it by 0.01 in your engine.
- Without an atlas image a procedural one is drawn, so no asset is required.
