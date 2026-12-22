# 00a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

- `vite.config.js`: one alias (`@` to `src`), one build input, `server.open: true`.
- `src/`: three r175 with rewritten imports, no usable barrel (HARNESS.md). lil-gui is `src/gui/GUI.js` (default export).
- `src/jsm/loaders/GLTFLoader.js`: throws `FrontSide is not defined` on a mesh without a material.
- `public/HairSilmulation.gltf`: node `Head` has three primitives and a -90 degree X rotation.

## Interfaces

Aliases, in this order:

```js
alias: [
	{ find: "@", replacement: path.resolve(__dirname, "src") },
	{ find: "three/addons/libs/lil-gui.module.min.js", replacement: path.resolve(__dirname, "src/gui/GUI.js") },
	{ find: /^three\/addons\//, replacement: path.resolve(__dirname, "src/jsm") + "/" },
	{ find: /^three$/, replacement: path.resolve(__dirname, "src/three.module.js") },
]
```

`loadHead(url, nodeName) -> Promise<Mesh>`: merged geometry in world units, bounding box computed, clay material.

Page contract, used by every check:

| name | meaning |
|---|---|
| `window.__ready` | true once the first hairstyle has been drawn |
| `window.__hair` | `{ renderer, scene, camera, controls, head, system, gui, generateHair, resolveStyle, setView, render, check }`; members appear with the module that builds them |
| `setView(name)` | `front`, `left` (face points left), `back`, `right`, `quarter`; stops the turntable and renders |
| `check(part?)` | promise of a list of failure messages; empty means pass |
| URL parameters | `style`, `mode` (`curves`, `solid`, `textured`, `panels`), `view`, `roots`, `seed`, `atlas` (URL or `procedural`), `zoom`, `wind`, `ui=0`, `spin=1` |

GLTFLoader check (prints nothing when all imports exist):

```sh
for n in DirectionalLight FrontSide MathUtils OrthographicCamera PerspectiveCamera PointLight Skeleton SpotLight TextureLoader TriangleFanDrawMode TriangleStripDrawMode; do
  rg -q "^import \{[^}]*\b$n\b|^\t$n,?$" src/jsm/loaders/GLTFLoader.js || echo "MISSING $n"
done
```

## Files to change

| path | change | requirement |
|---|---|---|
| `src/three.module.js` | new: named exports used by `src/hair` and its addons | R01 |
| `vite.config.js` | alias array, second build input | R01 |
| `src/jsm/loaders/GLTFLoader.js` | 11 import lines | R01 |
| `hair.html` | new page | R01 |
| `src/hair/head.js` | `loadHead` | R01 |
| `src/hair/main.js` | stage, views, contract | R23, R24 |

## Approach

1. Barrel and aliases first, proven by the build.
2. Load the glTF, take `Head`, apply world matrices, merge the three primitives, use one clay standard material.
3. Stage in centimetres: 30 degree lens about 95 cm away, looking at the middle of the bust. The backdrop is a radial
   gradient canvas texture set as `scene.background`, so every panel gets its own vignette. The canvas is opaque.
4. Lights fixed to the world: warm key front left above with a shadow map, weak cool fill right, strong rim behind and
   above, hemisphere for the rest. Shadows render only when the hair changes.

Rejected: npm `three` (a second engine in the repository); copying the bust into a new asset (D-04).

## Likely blockers

- The alias for `three` also catches `three/addons/...`: keep the order above.
