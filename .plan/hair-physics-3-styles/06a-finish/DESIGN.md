# 06a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

`createGui()` in `src/hair/gui.js` adds the picker with `Object.keys(STYLES)`; `onStyle` and `onBody` in `src/hair/main.js`; `onBody` reloads the page with `?body=`.

## Interfaces

- `<optgroup>` around the options of lil-gui's own `<select>`; their order stays that of `STYLES`, because lil-gui counts options.
- `onStyle(name)`: another `wearer` than the body on show reloads with both, as `onBody` does.
- `check("cards")`: triangles of each style on its default body; `check("speed")`: rebuild time.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/gui.js` | groups | S-08 |
| `src/hair/main.js` | body per style | S-08 |
| `src/hair/check.js` | budgets | S-09 |
| `src/hair/styles.js`, `src/hair/guides.js` | man-bun, braid | S-11 |
| `docs/hair-physics/styles/` | contact sheet, one strip per style | S-10 |
| `docs/hair-physics/DESIGN.md`, `src/hair/README.md` | values, list of styles | S-08, S-09 |

## Approach

Picker, limits, optional styles, then all checks, all pictures, and the documents last, when the numbers are final.

## Likely blockers

- A braid that needs more than one field of the tail path: skip it with a reason, S-11 is optional.
