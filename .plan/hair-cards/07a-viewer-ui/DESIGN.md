# 07a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

All three modes render full-window through the URL (05a). There is no GUI; lil-gui is reachable as `three/addons/libs/lil-gui.module.min.js`.

## Interfaces

```js
createGui({ system, state, onStyle, onRebuild, onMode }) -> GUI     // src/hair/gui.js
```

Mode `panels` draws Curves, Solid and Textured in three scissored viewports. Captions are HTML in `hair.html`.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/gui.js` | new panel | R15, R25 |
| `src/hair/main.js` | panels, turntable, GUI wiring | R15, R31 |
| `hair.html` | captions and dividers | R31 |

## Approach

1. Per frame in panels mode: for each third of the canvas set viewport, scissor and camera aspect, call `setMode`, render.
2. Turntable: `controls.autoRotate`, stopped by `setView`.
3. GUI: a preset change loads that preset's values into the controls; every other change rebuilds. Rebuild at most once per
   frame. Colours only set uniforms.

Rejected: three canvases or renderers (triple GPU memory); saving presets (not asked for).

## Likely blockers

none
