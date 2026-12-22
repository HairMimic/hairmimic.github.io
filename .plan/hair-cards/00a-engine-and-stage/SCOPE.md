# 00a SCOPE: Import aliases, page and lit stage with the bald bust

Kind foundation, wave 0, complexity M. Master sections §B1, §B7, §B8.
Depends on none; blocks 01a. Progress: [TASKS.md](TASKS.md).

## Goal

`hair.html` opens a lit studio stage with the bundled bald bust, and code in `src/hair` can import from `three` and `three/addons/*`.

## Invariant

`index.html` and `src/main.js` are byte-identical to before, and `src/hair` never imports from `@/`.

## Requirements

| id | requirement | master source |
|---|---|---|
| R01 | `hair.html` loads a bald head mesh and shows it. | §B1 |
| R23 | The page has orbit controls. | §B7 |
| R24 | The page has a lighting rig with key, fill, rim and ambient light and a shadow-casting key. | §B7 |

## Scope and non-goals

- R01: load the bundled `Head` as one clay mesh.
- R23: OrbitControls around the head, plus named views for the checks.
- R24: key, fill, rim and hemisphere light; the key casts shadows.

Non-goals:

- Changing index.html or src/main.js
- Scalp region and roots (01a)
- GUI and panels (07a)

## Write set

- `vite.config.js`
- `src/three.module.js`
- `src/jsm/loaders/GLTFLoader.js`
- `hair.html`
- `src/hair/main.js`
- `src/hair/head.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
npx vite build --outDir "$OUT/dist" --emptyOutDir
shot 'hair.html' "$OUT/bust.png" --views front,left,back,right
```

## Deliverables and acceptance

- src/three.module.js
- hair.html
- src/hair/main.js (stage and page contract)
- src/hair/head.js (loadHead)

| criterion | verified by |
|---|---|
| The bald bust is visible and lit from front, left, back and right | 00a.C.P1.T1 |
| Dragging orbits the camera around the head | 00a.C.P1.T1 |

## Stop conditions

- The vendored engine needs changes beyond the listed import lines to run the page.
- The canvas has no multisampling (`SAMPLES` is 0) in Chrome on the development machine.
