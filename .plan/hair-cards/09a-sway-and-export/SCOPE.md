# 09a SCOPE: Procedural sway and GLB export

Kind feature, wave 7, complexity S. Master sections §A5, §A7.
Depends on 05a; blocks 08a. Progress: [TASKS.md](TASKS.md).

## Goal

Hair can move gently and can leave the page as a GLB for a game engine.

## Invariant

With wind at 0 the picture is identical to before this module.

## Requirements

| id | requirement | master source |
|---|---|---|
| R32 | Optional procedural sway moves the tips and leaves the roots fixed. | §A5 |
| R33 | The current hairstyle exports as a GLB with cards and materials. | §A7 |

## Scope and non-goals

- R32: vertex sway, roots fixed.
- R33: `exportHair` writes a GLB with standard materials.

Non-goals:

- Spring bones and skinning
- Exporting the custom shader

## Write set

- `src/hair/material.js`
- `src/hair/export.js`
- `src/hair/index.js`
- `src/hair/gui.js`
- `src/hair/main.js`
- `src/three.module.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
shot 'hair.html?style=ponytail' --assert '__hair.check("sway").then(f => f.length === 0)'
shot 'hair.html?style=ponytail' --assert '__hair.check("export").then(f => f.length === 0)'
```

## Deliverables and acceptance

- wind uniform in src/hair/material.js
- src/hair/export.js (exportHair)

| criterion | verified by |
|---|---|
| With wind on, tips move and roots stay | 09a.C.P1.T1 |
| The exported GLB loads back with the same cards and an alpha-masked atlas | 09a.B.P1.T2 |

## Stop conditions

- The vendored GLTFExporter needs changes beyond missing imports.
