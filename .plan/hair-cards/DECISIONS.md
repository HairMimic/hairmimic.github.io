# DECISIONS

Superseded and open items are kept, never deleted.

## Decisions

| id | decision | reason |
|---|---|---|
| D-01 | The master document is BRIEF.md: the user's prompt and guide word for word, plus observations from the video. | The prompt existed only in a chat. `Analysis Hair Cards.md` stays a source (§A). |
| D-02 | `src/hair` imports from `three` and `three/addons/*`; Vite aliases point those at the vendored engine in `src/` (three r175). | Drop-in code (§B8) with no second copy of three. To use npm three here: remove the alias lines and `npm i three`. |
| D-03 | The generator gets its own page, `hair.html`. | `index.html` and `src/main.js` are existing work. |
| D-04 | The bust is the `Head` node of `public/HairSilmulation.gltf`, loaded as it is. | Already in the repository, bald, clean, in centimetres. Costs about 1.2 MB of unused hair geometry on the demo page; extract it if page weight matters. |
| D-05 | A style is a list of layers (region, path, length, width, tiles, colours). The brief's flat parameters scale all layers. | The video colours show exactly this structure; four presets and `custom` then share one generator. |
| D-06 | One merged BufferGeometry per level of detail, not one instance per card (§G5). | Every card bends differently, so instancing saves nothing; merged hair is one draw call. A whole hairstyle can still be instanced for crowds. |
| D-07 | Guides are grown step by step as polylines, not built as CatmullRomCurve3 objects (§G2). | Gravity and collision act per step; no per-guide objects. §A2 allows polylines. |
| D-08 | Ribbons are written straight into typed arrays, not made of PlaneGeometry (§G3). | Same shape without one object per card. |
| D-09 | One radial distance map from the skull centre does surface projection and collision. | Measured: one surface in every direction over scalp and nape. Beside the neck there are two; the map keeps the neck, so hair does not collide with shoulders. No preset needs that. |
| D-10 | uv keeps U = length, V = width (§B3); atlas coordinates are baked into `uv1`. | The atlas runs vertically. With `uv1`, stock three materials (shadow depth, GLB export) read the atlas without custom code. |
| D-11 | Alpha test plus alphaToCoverage with depth writes; no sorting. | §B5. Blending shows the skull through the hair, as the bundled hair asset does. |
| D-12 | Budgets: rebuild 150 ms, 60000 hero triangles, mid 50%, far 20%, 2 MB heap per 300 idle frames. | The brief only says "fast to iterate"; the bundled hand-made hair has 34802 triangles. |
| D-13 | Sequential plan, no worker pool. | The user did not ask for parallel execution and the work is one chain. |
| D-14 | Render checks use `tools/shot.mjs` in this plan, not a new dev dependency. | Node, the repository's Vite and local Chrome are enough. |

## Open questions

| id | question | blocks | default taken |
|---|---|---|---|
| Q-01 | How should `short-curly` differ from `afro-fade`? The video shows only curls with a fade. | nothing | `short-curly` is the same coils over the whole scalp, looser and without a fade |
| Q-02 | Should `hair.html` become the home page of the site? | nothing | no, it stays a second page |
| Q-03 | Where do the bundled bust and hair atlas come from, and under what licence? | nothing here; matters before shipping them in a game | keep using them, since they are already public in this repository; `makeAtlas` is the clean substitute for the atlas |

## Risks

| id | risk | mitigation (module task) |
|---|---|---|
| K-01 | The textured look falls short of the video | ponytail first, tuned against named features (05a.C.P1.T1) |
| K-02 | Thin strands vanish or shimmer at a distance | alpha sharpened by derivative and compensated per mip level (05a.C.P1.T2) |
| K-03 | Code works on the vendored r175 but not on current three | use three's own light loop and depth material; prove it on npm three (08a.C.P1.T1) |
| K-04 | Coils blow the triangle budget | short, wide coils and adaptive sections first (02b, 06a.C.P1.T1) |

## During implementation

Append B-01, B-02, ... with module, date and the spec change caused. Failures and dead ends go to
HARNESS.md, not here.

- B-01 (05a, 2026-12-22): a fourth path, `wrap`, winds a few cards around the tie. It hides the point where all cards
  meet, as in the video. No spec change; the ponytail also gained the layers crown, strays and nape.
- B-02 (02b, 2026-12-22): `region` is an object of named ranges instead of four numbers, with an optional `height`. The
  line between curls and fade is horizontal, which distance from the hairline cannot describe.
- B-03 (02c, 2026-12-22): layers gained `hug`, `ball`, `cut`, `sweep`, `swirlSize` and `light`. A bob is defined by its volume
  and its cut line, which length and gravity alone cannot express.
- B-04 (after 08a, 2026-12-22): an independent review found defects that the checks had missed, because they covered only the
  ponytail and untwisted cards. Fixed: the curl slider did nothing on `wavy-bob` and the wave slider nothing on the curly
  styles (missing layer factors); `twist` had no effect on straight strands (sections ignored it); hair never crossed the
  crown, which left a hole seen from above; the custom example in the README had no waves. The checks now cover every
  preset and a twisted card. All acceptance checks were repeated on npm three r170 and r188 and the vendored r175.
