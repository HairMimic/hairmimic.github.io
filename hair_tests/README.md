# Hair tests

Code behind the results marked `[TESTED HERE]` in the hair simulation and rendering report. It simulates single strands and single contacts, and traces light through one lock of hair. It is test code, not a hair system.

## Build

```
gcc -O3 -march=native -DREAL=double rod.c  -o rod  -lm
gcc -O3 -march=native -DREAL=double curl.c -o curl -lm
gcc -O3 -march=native -ffast-math -fopenmp hairmc.c -o hairmc -lm
pip install numpy scipy numba wgpu
```

Run everything from this folder.

## What each test runs

| Test | Command | Notes |
| --- | --- | --- |
| T1 solver comparison | `python3 final_curve.py` | Writes `curve.json`, the data behind the chart in Section 5.4 |
| T1 parameter sweeps | `python3 sweep.py`, `sweep2.py` to `sweep4.py`, `cost.py` | Stiffness ratio, starting guess, cost per pass |
| T2 curls under gravity | `python3 curls.py` | Static reference solver is in `helix.py` |
| T3 curl resolution | `python3 curlres.py` | Uses `curl` |
| T4 integrator damping | `python3 damping2.py` | |
| T5 friction creep | `python3 creep.py` | One contact in one dimension |
| T6 light in a lock of hair | `./hairmc 0.3 0 16 10 0 400000` | Eumelanin, pheomelanin, optical depth, fibre spread, light angle, photons. Saved runs are in `hairmc_out.txt` |
| T7 browser port | `python3 runwgsl.py`, `runwgsl_curl.py` | Needs a Vulkan, Metal or D3D12 driver; a software driver works |
| Glint estimate, pixel sizes | `python3 optics.py` | |
| Budgets | `python3 budgets.py` | Scales published timings; adds up buffer sizes |
| Scores and rankings | `python3 scores.py`, `sensitivity.py` | Section 10 and 11 numbers |

In `rod.c` and `curl.c` the solver number is 0 for XPBD, 1 for Stable Cosserat Rods and 2 for the direct solve per strand. `strand.wgsl` holds the direct solve for WebGPU.

## Origin

The fibre model in `hairmc.c` follows the hair model in pbrt-v4 (Apache-2.0). The orientation update follows Hsu et al., Stable Cosserat Rods, 2025. Everything else was written for the report.
