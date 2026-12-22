# MASTER_PLAN

Derived from `.plan/hair-cards/BRIEF.md` on 2026-12-22.

## 1. Objective

Build a parametric hair-card generator that grows guide curves on a bald head, turns them into textured ribbon cards and shows both stages and the finished hair live in the browser, with results similar to the reference video.

When the plan is done, `hair.html` shows a bald bust wearing a generated hairstyle. The user picks one of four
presets or a custom layer list, moves sliders, and sees the hair rebuild at once as curves, as solid coloured
cards, as finished textured hair, or as all three side by side on a turntable. `src/hair` can be copied into any
Vite and Three.js project and used through `createHairSystem()` and `generateHair(styleConfig)`.

## 2. Principles

1. `src/hair` depends only on `three` and `three/addons/*` (§B8).
2. One plain config object describes a hairstyle, and `generateHair` rebuilds everything from it (§B2, §B6).
3. Styles are data, not code (§B2 "custom", §V layer colours).
4. Start with the ponytail and finish it, textured, before any other style (§B closing line).
5. Cards are flat textured ribbons with alpha cut-out (§B3, §B5). No hair meshes, which are patented (§A observations).
6. The frame loop allocates nothing (§B8).
7. Same config and seed, same hair.

## 3. Facts

- The engine is vendored: `src/` holds three r175 with rewritten imports, plus lil-gui in `src/gui`. There is no
  `three` package. Core code is sound; three addons have broken imports (see HARNESS.md).
- The app is Vite 7 with one page; `npx vite build` passes in about 1 s.
- `public/HairSilmulation.gltf` contains `Head`, a clean bald bust (8748 triangles, Y up, facing +Z, centimetres,
  y from -19.6 to 19.6), and `Shoulder_length_hair`, a hand-made card hairstyle with 34802 triangles.
- `public/baseColor_1.png` (colour and alpha) and `public/normal_1.jpg` are a professional hair atlas with 12 strand
  tiles, roots at the bottom of the image.
- From the point (0, 9.5, -4) every direction over scalp and nape meets the head surface exactly once, 7.4 to
  10.8 cm away.
- The engine's `alphatest_fragment` chunk already sharpens alpha by derivative for alphaToCoverage.
- Headless Chrome renders on the GPU with 4x multisampling here; `tools/shot.mjs` takes about 1 to 3 s per check.
- Gaps: no scalp region, no guides, no cards, no hair shader, no hair UI.

## 4. Architecture

```text
styleConfig ─ resolveStyle ─► layers
                                │
head mesh ─ createHeadField ─► scatterRoots ─► growGuides ─► blocks ─┬─► curves  (LineSegments)
             (surface, hairline)                                     └─► buildCards ×3 ─► LOD ─┬─ solid    (standard material)
atlas image or makeAtlas ─► tile table ─────────────────────────────────────┘                  └─ textured (hair ShaderMaterial)
```

| file | content | module |
|---|---|---|
| `vite.config.js`, `src/three.module.js` | import aliases, named exports of the vendored engine | 00a |
| `hair.html`, `src/hair/main.js` | page, stage, views, panels, page contract | 00a, 07a |
| `src/hair/head.js` | loadHead, createHeadField (surface and hairline lookups) | 00a, 01a |
| `src/hair/roots.js` | scatterRoots | 01a |
| `src/hair/styles.js` | presets, resolveStyle | 02a, 02b, 02c |
| `src/hair/guides.js` | growGuides | 02a |
| `src/hair/cards.js` | buildCards | 03a |
| `src/hair/atlas.js` | tile table, loadAtlas, makeAtlas | 05a, 05b |
| `src/hair/material.js` | hair, depth and cap materials | 05a |
| `src/hair/index.js` | createHairSystem, generateHair, setMode | 02a |
| `src/hair/gui.js` | lil-gui panel | 07a |
| `src/hair/export.js` | exportHair | 09a |
| `src/hair/check.js` | the one runnable self-check | 01a onwards |

A guide block is `{ layer, count, samples, position, normal, clump, random }`: flat arrays with `samples` points
per guide. It is the only interface between growing and drawing.

## 5. Order of execution

Each wave makes the next picture of the video visible, and the riskiest one (the textured look) comes as early as
its inputs allow. Later styles only add data.

| wave | content | gate |
|---|---|---|
| 0 | 00a engine access, page, lit bust | bust visible from four sides; both pages build |
| 1 | 01a scalp region, roots | both distributions even and inside the hairline |
| 2 | 02a config, guides | ponytail readable as curves |
| 3 | 03a cards | ponytail as clean coloured ribbons |
| 4 | 05a material | ponytail textured with V1a to V1d (quality gate) |
| 5 | 07a viewer and GUI, 05b fallback atlas | three panels, live sliders, no image needed |
| 6 | 02b short-curly and afro-fade, 02c wavy-bob and custom | every style shows its §V features |
| 7 | 06a levels of detail and budgets, 09a sway and export | budgets hold for all presets |
| 8 | 08a drop-in proof | builds and renders in a fresh project on npm three |

## 6. Acceptance

In scope: §B1 to §B8, plus the hair cap, levels of detail, the three-panel view, sway and GLB export.
Out of scope: flower clips, spring-bone or skinned animation, impostors, KTX2 compression, hair meshes,
collision with shoulders for long loose hair.

| id | criterion | verified by |
|---|---|---|
| A1 | The textured ponytail shows V1a to V1d | 05a.C.P1.T1 |
| A2 | Curves, Solid and Textured show side by side, synchronised | 07a.B.P1.T1 |
| A3 | short-curly, afro-fade and wavy-bob show their §V features | 02b.C.P1.T1, 02c.C.P1.T1 |
| A4 | A custom layer list generates hair without code changes | 02c.B.P1.T2 |
| A5 | Every parameter acts live from the GUI | 07a.C.P1.T1 |
| A6 | All presets meet the rebuild and triangle budgets | 06a.C.P1.T1 |
| A7 | `src/hair` builds and renders in a fresh Vite project on npm three | 08a.C.P1.T1 |

The plan is complete when every module is DONE (or BLOCKED on something outside the plan's control)
and every criterion above holds.
