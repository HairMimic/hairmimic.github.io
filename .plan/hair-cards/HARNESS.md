# HARNESS: what failed, what does not work, what not to do

Read this before every task. Each row is something that already failed, errored, did not work or is
not appropriate in this repository, and what to do instead. Do not retry a row's approach unless the
row says it is resolved.

Add a row the moment you hit one (rows from `verify-fail`, `block` and failed releases are added
automatically):

```sh
python3 .plan/hair-cards/tools/plan_tool.py harness <task-or-module-id> --what '<what failed and the error, one line>' --instead '<what works instead>'
```

Never delete a row. When a problem is fixed, add a new row for the same id saying `resolved: <how>`.

## Known at planning time

- **Chrome `--screenshot --virtual-time-budget`** fires before textures load (blank PNG). Use `tools/shot.mjs`.
- **`SHOT="node ..."; $SHOT x`** fails in zsh (no word splitting). Use the `shot` function from CONTINUE.md.
- **A file named `src/three.js`** is `src/Three.js` on macOS (case-insensitive disk). The barrel is `src/three.module.js`.
- **`src/Three.js`, `src/Three.Core.js`** are fully commented out and refer to a missing `Three.Legacy.js`. Do not import them.
- **A plain `three` alias string** also rewrites `three/addons/...`. Use the ordered regular expressions in 00a DESIGN.md.
- **Vendored loaders have missing imports**: `GLTFLoader` (11 names, fixed in 00a), `KTX2Loader` and `SceneOptimizer` (not fixed; do not use).
- **`SceneApp.gltf` / `Facial.gltf`** pull about 60 MB of textures. Do not use them as the head.
- **Blended hair** (`transparent: true`, glTF `BLEND`) shows the skull through the cards. Seen on the bundled `Shoulder_length_hair`.
- **A canvas with `alpha: true`** mixes alphaToCoverage edges with the page background, and three always creates it that way. Solved in 08a (see log).
- **`Curve.computeFrenetFrames`** picks its own start normal and flips at inflections. Carry frames from the root normal.
- **`UniformsUtils.merge`** clones textures. Assign texture uniforms after merging.
- **`MathUtils.seededRandom`** is one global stream. Use it only inside one synchronous pass; derive per-root values from the root id.
- **`npm run format`** rewrites the vendored engine. Format only `src/hair`: `npx prettier --write src/hair hair.html`.
- **ESLint** is not installed, and `.eslintrc.json` extends a package that is missing.
- **`npm run dev`** opens a browser window (`server.open`). `shot` starts its own server.
- **Hair meshes** (Yuksel) are patented; this plan builds flat textured cards only (§A, observations).

## Log

| date | id | what failed / not to do | instead |
|---|---|---|---|
| 2026-12-22 | 01a | head map kept the farthest hit; beside the neck that is the shoulder, so hair was flung outwards | outer side of the first solid part, bridging gaps under 3 cm (skull to ear); push out along the surface normal, not the radius |
| 2026-12-22 | 05a | occlusion or shadow lookups that start at the strand itself darken cards in blotches | start occlusion about 2 cm out and offset the shadow lookup 0.7 cm along the normal |
| 2026-12-22 | 05a | vertex alpha outside 0..1 relied on framebuffer clamping, which breaks in half-float targets | smoothstep it in the cap material fragment shader |
| 2026-12-22 | 07a | src/gui/index.js is commented out: no named GUI export | alias lil-gui to src/gui/GUI.js and import the default, which npm lil-gui also has |
| 2026-12-22 | 05a | customDepthMaterial.map stays undefined: the shadow pass overwrites map and alphaTest with those of the visible material, so a ShaderMaterial casts whole cards | set material.map on the ShaderMaterial and let three declare uv1 (map.channel = 1) |
| 2026-12-22 | 02b | long tuft tiles on 4 mm cards turn into dark blobs | use the stubble tile for shaved hair, on cards about as wide as long |
| 2026-12-22 | 02c | coils with fewer than about 8 samples per turn show kinks in close-up | raise samples or lengthen the pitch; for large curves use swirl, not curl |
| 2026-12-22 | 09a | sway weighted by length alone drags swept hair off the tie, because its tips are at the tie | weight per vertex: zero for paths held at both ends, scaled by strand length otherwise |
| 2026-12-22 | 08a | three always creates the canvas with an alpha channel, so alphaToCoverage left partial alpha and the page showed through 47779 hair-edge pixels (light outlines on a white page) | CustomBlending with ONE/ZERO for colour and MaxEquation for alpha; check part opaque guards it |
| 2026-12-22 | 08a | self-checks that ran on one preset, and views only from the side, hid dead sliders and a hole at the crown | check every preset, use base * 1.5 + 0.2 so that parameters starting at 0 count, and look from above too |
