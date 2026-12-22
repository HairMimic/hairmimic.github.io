# 07a SCOPE: Three-panel viewer, mode toggle and GUI

Kind feature, wave 5, complexity M. Master sections §B4, §B7, §V.
Depends on 05a; blocks 08a. Progress: [TASKS.md](TASKS.md).

## Goal

The page presents the generator like the video and exposes every parameter live.

## Invariant

The viewer only calls `generateHair`, `setMode` and uniforms; it holds no generator logic.

## Requirements

| id | requirement | master source |
|---|---|---|
| R15 | The modes can be toggled at run time. | §B4 |
| R25 | A lil-gui panel changes every config parameter live. | §B7 |
| R31 | A three-panel view shows Curves, Solid and Textured with one synchronised camera and turntable. | §V |

## Scope and non-goals

- R15: mode control in the GUI and the URL.
- R25: every config parameter in the GUI.
- R31: three captioned panels, one camera, turntable.

Non-goals:

- Saving or sharing presets
- Mobile layout beyond not breaking

## Write set

- `src/hair/gui.js`
- `src/hair/main.js`
- `src/hair/index.js`
- `hair.html`
- `vite.config.js`

## Commands

```sh
shot() { node .plan/hair-cards/tools/shot.mjs "$@"; }; OUT=$(mktemp -d)
ffmpeg -v error -y -ss 0.5 -i x-video-2135223878318485860-1-720p.mp4 -frames:v 1 "$OUT/ref-0.5.png"
shot 'hair.html?style=ponytail&mode=panels' "$OUT/panels.png" --views left
```

## Deliverables and acceptance

- src/hair/gui.js
- panels mode, captions and turntable in src/hair/main.js and hair.html

| criterion | verified by |
|---|---|
| Three synchronised captioned panels match the layout of the video | 07a.B.P1.T1 |
| Changing a slider rebuilds the hair and changing the mode switches the view | 07a.C.P1.T1 |

## Stop conditions

- none known; a failing check here is a bug to fix.
