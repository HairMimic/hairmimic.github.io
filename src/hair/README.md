# Hair cards

Generates real-time hair for a bald head: guide curves on the scalp, flat textured ribbons along them, and a hair shader.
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

`main.js`, `gui.js` and `check.js` belong to the demo page (`hair.html`); the library does not import them.

## Functions

| function | purpose |
|---|---|
| `createHairSystem(head, { atlas, field })` | the hair of one head; returns the object below |
| `.generateHair(config)` | rebuilds everything, returns `{ guides, cards, triangles, lodTriangles, ms, ... }` |
| `.setMode("curves" \| "solid" \| "textured")` | guide lines, coloured cards, or finished hair (default) |
| `.setColors({ rootColor, tipColor, shine })` | changes the look without a rebuild |
| `.setDetail(0 \| 1 \| 2)` | fixes the level of detail; without a number the camera distance decides |
| `.group`, `.hairMaterial`, `.dispose()` | what to add to the scene, the shader, cleaning up |
| `loadAtlas(url, normalUrl)` | a hair atlas with the layout of `TILES` in `atlas.js`; pass it as `atlas` |
| `exportHair(system)` in `export.js` | the current hair as a GLB (`ArrayBuffer`) |

Wind: set `hairMaterial.uniforms.wind.value` (cm of travel at the tips) and advance `uniforms.time.value` (seconds).

## Config

| field | meaning |
|---|---|
| `style` | `"ponytail"`, `"short-curly"`, `"afro-fade"`, `"wavy-bob"` or `"custom"` |
| `length` | cm |
| `density` | guides per square centimetre of scalp |
| `curl` | cm, radius of the coils |
| `wave` | cm, sideways amplitude |
| `clumpSize` | cm between locks |
| `gravity`, `randomness` | 1 is natural; 0 to 1 |
| `roots` | `"poisson"` or `"jittered"` |
| `seed` | another number, another head of hair |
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

## Another head

Units are centimetres, Y is up and the face looks along +Z. Pass your own measurements to `createHeadField` and hand the
result to `createHairSystem` as `field`:

- `center`: a point inside the skull from which the whole scalp is visible.
- `crown`: direction from there to the crown.
- `hairline`: angle from the crown direction to the hairline, at evenly spaced azimuths from the forehead to the nape.

A ponytail also needs its tie moved: `generateHair({ style: "ponytail", tie: { position, direction, radius, bulge } })`.

## Good to know

- For a crowd with the same hair, instance the finished geometry:
  `new InstancedMesh(hair.textured.levels[1].object.geometry, hair.hairMaterial, count)`,
  and `hair.cap` the same way.
- Render to a multisampled target: `antialias: true` on the renderer, or `samples: 4` on the render target when you use
  post-processing. Without it the hair still works, but its edges are hard.
- Hair collides with the head and neck, not with shoulders.
- The exported GLB is in centimetres like everything here, while glTF counts in metres: scale it by 0.01 in your engine.
- Without an atlas image a procedural one is drawn, so no asset is required.
