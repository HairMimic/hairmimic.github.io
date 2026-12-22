# 08a SCOPE: Drop-in proof and whole-plan acceptance

Kind validation, wave 8, complexity S. Master sections §B8.
Depends on 05b, 06a, 07a, 09a; blocks none. Progress: [TASKS.md](TASKS.md).

## Goal

`src/hair` works in someone else's Vite project, and the finished page passes every check.

## Invariant

Problems found here are fixed in `src/hair`, never by special-casing the fresh project.

## Requirements

| id | requirement | master source |
|---|---|---|
| R26 | `src/hair` imports only `three` and `three/addons/*` and builds unchanged in a fresh Vite project with npm three. | §B8 |

## Scope and non-goals

- R26: README with one runnable example, proven in a fresh Vite project on npm three.

Non-goals:

- Publishing a package
- Deploying the site

## Write set

- `src/hair/`
- `src/three.module.js`
- `hair.html`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
npx vite build --outDir "$OUT/dist" --emptyOutDir
rg -n '@/' src/hair   # must print nothing
git diff --stat -- src/main.js index.html   # must print nothing
```

## Deliverables and acceptance

- src/hair/README.md

| criterion | verified by |
|---|---|
| src/hair builds and renders in a fresh Vite project against npm three, unmodified | 08a.C.P1.T1 |
| The original page is untouched and every self-check passes for every preset | 08a.C.P1.T2 |

## Stop conditions

- npm three has removed something `src/hair` needs and there is no form that works in both versions.
