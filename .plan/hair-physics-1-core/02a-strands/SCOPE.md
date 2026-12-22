# 02a SCOPE: Strands, physics data, long-waves

Kind feature, wave 1, complexity L. Master sections P-03, P-04, P-14.
Depends on 01a; blocks 03a. Progress: [TASKS.md](TASKS.md).

## Goal

Clump centres become evenly spaced strands with card rows bound to them, physics settings are style data, and there is a long loose hairstyle worth simulating.

## Invariant

Old presets keep their exact look, and a root keeps its identity when any parameter changes.

## Requirements

| id | requirement | master source |
|---|---|---|
| R03 | guides.js keeps each guide's line from before bend(); src/hair/strands.js turns clump centres into strands and binds card rows to them. | P-03 |
| R04 | Physics settings are data in styles.js: layer fields for local shape, hold, spacing, springiness and thickness, plus one flat stiffness factor; every preset has sensible values. | P-04 |
| R14 | Preset long-waves: centre-parted, over the shoulders, no strand across the face, lower hair properly lit, nothing gathering under the chin like a beard. | P-14 |

## Scope and non-goals

- `block.line`, strands and bindings (R03)
- physics values as layer data (R04)
- preset `long-waves` with parting and lit lower hair (R14)

Non-goals:

- Moving anything; draping in the page (05a).

## Write set

- `src/hair/strands.js`
- `src/hair/guides.js`
- `src/hair/styles.js`
- `src/hair/index.js`
- `src/hair/check.js`

## Commands

`shot` as defined in [CONTINUE.md](../CONTINUE.md); `node .plan/hair-physics-1-core/tools/compare.mjs <before> <after>`.

## Deliverables and acceptance

- src/hair/strands.js
- block.line in guides.js
- physics fields in styles.js
- preset long-waves

| criterion | verified by |
|---|---|
| Old presets look exactly as before | 02a.C.P1.T1 |
| long-waves is centre-parted with a free face and evenly lit lower hair | 02a.B.P2.T2 |
| Every simulated layer has its physics values as data | 02a.B.P1.T2 |

## Stop conditions

A limit of DESIGN 11 that cannot be met after an honest try: record the measured value in HARNESS.md, tell the user, go on.
