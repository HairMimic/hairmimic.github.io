# 01a SCOPE: Woman and man as clothed, rigged assets

Kind foundation, wave 0, complexity M. Master sections C-01, C-02.
Depends on none; blocks 02a. Progress: [TASKS.md](TASKS.md).

## Goal

A script turns CC0 MakeHuman data into two small GLB files whose clothing has smooth edges and never opens.

## Invariant

No file, picture or moment shows a figure without its clothing: skin that the cloth covers is not in the file.

## Requirements

| id | requirement | master source |
|---|---|---|
| R01 | public/model/woman.glb and man.glb are made by a script in the repository that documents its CC0 sources. | C-01 |
| R02 | Each body file is at most 1.5 MB and contains nothing below the hips. | C-01 |
| R03 | Both figures are clothed at every moment, with a clean neckline. | C-02 |
| R04 | Clothing and skin show no hole at the shoulders in any pose the character takes. | C-02 |

## Scope and non-goals

- a script that documents, fetches and verifies its CC0 sources (R01)
- small files cut at the hips (R02)
- a top with smooth neckline, sleeves and hem (R03)
- weights that keep it closed in every pose (R04)

Non-goals:

- Skin textures, eye detail, legs, facial animation (master: out)

## Write set

- `scripts/make_bodies.py`
- `public/model/woman.glb`
- `public/model/man.glb`
- `.plan/hair-physics-2-character/tools/`

## Commands

`python3 -I scripts/make_bodies.py <sources> public/model`; `shot` as defined in [CONTINUE.md](../CONTINUE.md) with `.plan/hair-physics-2-character/tools/poses.js`.

## Deliverables and acceptance

- scripts/make_bodies.py
- public/model/woman.glb
- public/model/man.glb

| criterion | verified by |
|---|---|
| Both bodies are clothed and closed in every tested pose, with a clean neckline | 01a.C.P1.T1 |
| One command rebuilds both files from documented CC0 sources, each at most 1.5 MB and cut at the hips | 01a.B.P1.T1 |

## Stop conditions

A source file whose hash differs from the one in the script: do not build from it, look at what changed.
