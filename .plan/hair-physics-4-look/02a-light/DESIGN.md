# 02a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`occlude()` in `cards.js` gives each guide point one number, `block.open`: used by `writeCard()` (`shade.x`), `physics.start()` (wind) and `export.js`.
`material.js` multiplies both highlights by `wrapped`, so nothing comes through from behind.

## Interfaces

`see(blocks, field)` in `cards.js`: gives every block `light(point, out, offset)` (four numbers for any place) and `open`. Attribute `seen` (vec4), the 14th slot with instancing. Uniforms of the
material keep their names (`rootColor`, `tipColor`, `shine`).

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/cards.js` | see() for occlude(), attribute `seen` | R03 |
| `src/hair/index.js` | call see() on a new hairstyle, not on a change of tier | R03 |
| `src/hair/material.js` | R, TT, TRT; share of light | R04, R05 |
| `src/hair/main.js` | tone mapping, rim light | R04, R06 |
| `src/hair/export.js`, `physics.js` | only if `open` changes its meaning | R03 |

## Approach

1. Tone mapping first (stage A).
2. `see()` on the grid: hair, head and body fill cells; for each of the 14 directions add up what light meets on its way, cell by cell from the far end; keep
   average and slope per cell; blend the eight nearest cells at every guide point. Neighbours then get nearly the same shares.
3. Lobes from `spike/look.js`; `shine` scales all three; TT is not multiplied by `wrapped`.
4. Factors: solved with `tools/colour.py` for the mean colour of ten styles, then checked on all 18.

| `see()` on `long-waves` / `wavy-bob` / `short-curly` | spike | on the grid |
|---|---|---|
| time | 61 / 44 / 43 ms | 20 / 7 / 9 ms |
| light from behind on front hair (limit 0.1) | 0.00 / 0.00 / 0.02 | 0.00 / 0.00 / 0.08 |
| light from the front on front hair (at least 0.6) | 0.89 / 0.85 / 0.77 | 0.95 / 0.95 / 0.97 |
| neighbours within 1 cm differ by | 0.033 / 0.066 / 0.092 | 0.017 / 0.046 / 0.049 |
Rejected: asking the distance field along every ray (several times slower), blended reads along every ray (eight times the reads).

## Likely blockers

- Blotches that do not come from the shares: draw the share as colour first.
- `normalMatrix` changes lengths when the head is scaled: turn `seen.xyz`, then give it its length back.
