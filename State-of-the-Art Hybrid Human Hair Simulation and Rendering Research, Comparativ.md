# State-of-the-Art Hybrid Human Hair Simulation and Rendering: Research, Comparative Analysis, and Production Architecture

Dec 23, 2026 · @Thanh - Millionscope

## 1. Executive summary

Build one groom and one set of fibre parameters, then simulate them with two solvers: Discrete Elastic Rods for film and Stable Cosserat Rods for real time. Film, desktop and browser share the strand asset; they differ in how many strands are simulated, how contact is solved and how much light transport is computed.

|  | Offline film | Desktop real-time | Browser and phone |
| --- | --- | --- | --- |
| Strands simulated | 30,000 to 120,000 | about 4,000 guides | 128 to 512 guides |
| Strand solver | Discrete Elastic Rods, ADMM on the GPU | Stable Cosserat Rods | Same rod kernel, fewer guides |
| Contact | Coulomb friction on every contact | Coulomb on the nearest few, density grid for the rest | Head shape plus density grid |
| Remaining strands | Force-based interpolation | Force-based interpolation | Force-based interpolation |
| Fibre shading | Elliptical microfacet model | Far-field fibre model | Far-field fibre model or analytic lobes |
| Light between fibres | Path traced | Dual scattering | Baked visibility |

Five findings decide this design.

- **Twist holds a curl.** A 1 cm curl on 30 cm hair hangs at 21% of its fibre length with twist stiffness and 72% without it `[TESTED HERE]`. Models without twist cannot carry curly hair.
- **Contact is the cost, not elasticity.** Published timings on one GPU are about 80 times higher per vertex and iteration once collisions are included, though the scenes differ `[EXPERIMENTAL: Hsu 2025, Table 1]`.
- **Hair colour sets the lighting budget.** One bounce supplies 95% of the light reflected by black hair, 32% for blond and 6% for unpigmented hair `[TESTED HERE]`.
- **Wave optics matters only under small lights.** A 1 m softbox at 2 m averages single-fibre glints down to about 1% contrast; the sun leaves 23% to 63% `[INFERRED]`.
- **No photo or video capture release found here is cleared for commercial use** `[CODE CHECKED]`. Plan on authored or procedural grooms until that changes.

Testing for this document also produced one improvement. Replacing the per-vertex position update in Stable Cosserat Rods with a direct solve along each strand reached the accuracy of XPBD with about a tenth of the work on 30 cm strands `[TESTED HERE]`. The same step runs unchanged in browser-compatible WGSL. It is a prototype: single strands, no contact, no GPU timing.

If you only need a real-time product, leave out the film tier. In the weighted scoring, a pure GPU-first design wins on real-time performance, GPU scale and commercial feasibility (Section 11).

The combined system has not been built or validated. Every statement about how the parts behave together is an engineering judgement.

## 2. Research methodology

The evidence comes from eight papers read in full, one read in most sections, six sources read through a page-extraction tool, eleven codebases opened and read, and seven numerical tests written for this document. Section 19 gives the reading status of every source.

### Evidence labels

| Label | Meaning |
| --- | --- |
| `[PAPER]` | Stated in the original publication; section, table or equation given |
| `[CODE CHECKED]` | Read in the source code or licence file |
| `[EXPERIMENTAL]` | A measurement reported by the authors |
| `[TESTED HERE]` | A calculation or simulation run for this document |
| `[INFERRED]` | An engineering judgement or proposed combination |
| `[UNKNOWN]` | No sufficient evidence found |

`[TESTED HERE]` is an addition to the requested set. It keeps results produced for this document apart from results reported by others.

### Tests run for this document

| Test | What it measures | How it was checked |
| --- | --- | --- |
| T1 Solver comparison | XPBD, Stable Cosserat Rods and a direct-solve variant on a clamped strand | Exact planar elastica |
| T2 Curl under gravity | Hanging length of natural helices, with and without twist stiffness | Elastica, plus the published 2D/3D bend-twist threshold |
| T3 Curl resolution | Vertices needed per curl turn | T2 at 96 or more elements per turn |
| T4 Integrator damping | Energy lost by backward Euler at each step size | Analytic rate ω²h/2 |
| T5 Friction creep | Whether a loaded contact stays still | Closed-form creep rate |
| T6 Hair-lock light transport | Light reflected per bounce, by hair colour | Energy conservation, plus d’Eon’s grazing-angle figure |
| T7 Browser port | The direct-solve strand step in core WGSL, 32-bit floats | T1 and T2 results in 64-bit C |

All seven ran on two CPU cores. T7 used a software graphics driver, so it shows correctness and says nothing about speed.

### Limits of this research

- No GPU was available, so no published benchmark was reproduced.
- No supplementary video was watched. Statements about visual quality rest on figures, reported metrics or the authors’ text.
- Web lookups were limited to 20. [StrandLift](https://arxiv.org/pdf/2612.31944) (December 2026) could not be fetched and is known only from a search excerpt.
- One extended search for controlled perceptual studies of hair realism found none. The perceptual ranking in Section 3 is therefore a judgement.

## 3. Visual perception and hair morphology

In a still portrait the hairline and clumping give digital hair away first; in motion it is inertia and the way locks settle. No controlled study that ranks these cues was found `[UNKNOWN]`, so the order below is a judgement to be tested with the protocol in Section 16.

### 3.1 What makes hair look real

| Feature | Rank, still | Rank, moving | Where it comes from | Typical error |
| --- | --- | --- | --- | --- |
| Hairline and scalp transition | 1 | 7 | Groom, skin shading | Hard edge, roots in rows |
| Natural clumping and separation | 2 | 4 | Groom, then contact | Even spacing, or locks welded together |
| Overall silhouette | 3 | 5 | Groom, collision | Helmet shape, lost volume |
| Specular highlight shape | 4 | 8 | Fibre model, tangents | One hard band, plastic look |
| Multiple scattering | 5 | 9 | Light transport | Blond hair turns grey and dark |
| Self-shadowing | 6 | 10 | Light transport | Flat interior |
| Curvature and curl distribution | 7 | 6 | Rest shape, twist stiffness | Identical curls, zigzags |
| Hair density and spacing | 8 | 11 | Groom | Scalp visible, or a solid mass |
| Baby hair and flyaways | 9 | 12 | Groom, air drag | None, or stiff wires |
| Strand thickness variation | 10 | 13 | Groom | Blunt, uniform tips |
| Individual strand visibility | 11 | 14 | Antialiasing | Shimmer, broken strands |
| Fibre glints and diffraction | 12 | 15 | Wave optics | Missing colour sparkle in hard light |
| Dynamic inertia | not visible | 1 | Simulation | Hair moves rigidly with the head |
| Settling and secondary motion | not visible | 2 | Simulation, damping | Stops dead, or swings for too long |
| Hair-to-hair friction | not visible | 3 | Contact solve | Strands slide through each other |

All ranks are `[INFERRED]`. For blond, grey and white hair, move multiple scattering to rank 2. For curly and coily hair, move curl distribution to rank 1 or 2.

Only five of these need physical simulation: inertia, settling, friction, changes in clumping during motion, and the stretch of curls under gravity. Grooming and rendering can reproduce the rest.

**Strands are thinner than a pixel in most portraits.** Coverage and antialiasing therefore decide how individual strands look. The per-pixel offset across a fibre only becomes visible in close-ups of the eye or hairline.

| Framing | Pixel size at the face | 80 µm fibre |
| --- | --- | --- |
| Portrait, 24 cm tall, 4K | 111 µm | 0.72 px |
| Portrait, 24 cm tall, 1080p | 222 µm | 0.36 px |
| Portrait, 24 cm tall, 720p web view | 333 µm | 0.24 px |
| Eye and hairline, 6 cm tall, 4K | 28 µm | 2.9 px |

`[TESTED HERE]`, arithmetic only.

**Flyaways and bulk hair need different air drag.** An isolated 80 µm fibre loses its speed relative to the air in 20 to 80 ms, and drag equals its weight at about 0.5 m/s `[TESTED HERE]`, using a standard cylinder drag fit. Strands inside the volume are shielded. One drag value for the whole head makes flyaways too heavy or the bulk too light `[INFERRED]`.

### 3.2 Morphology of straight, wavy, curly and coily hair

Curlier fibres are flatter, and their cross-section varies more along the strand. The table uses a [2025 micro-CT and laser study](https://doi.org/10.1111/jmi.13365) of three donors `[EXPERIMENTAL: Berg 2025, Tables 2, 3 and 5]`.

| Curl type | Curve diameter | Mean axes | Ellipticity | Bending stiffness ratio |
| --- | --- | --- | --- | --- |
| II, low curl | about 6 to 9 cm | 68 × 54 µm | 1.28 | 1.6 |
| IV, medium curl | about 2 to 3 cm | 79 × 49 µm | 1.6 | 2.6 |
| VI, high curl | about 0.2 cm | 101 × 58 µm | 1.7 | 2.9 |

The last column is ellipticity squared: how much harder the fibre is to bend across its wide axis than its narrow one `[INFERRED]`. The type VI fibres also twisted about 12 times per 5 cm. Three donors are too few to describe populations, and other hair types were not measured there.

**One rod model covers all four types, but one parameter set does not.** Discrete Elastic Rods and Cosserat rods both represent natural curvature and twist. What changes is resolution, cross-section and contact.

| Hair type | Vertices per simulated strand | What must be right | Main risk |
| --- | --- | --- | --- |
| Straight | 16 to 32 | Volume from contact, damping | Flat, over-damped motion |
| Wavy | 16 to 32 | Rest curvature, clump scale | Waves flatten under gravity |
| Curly | 8 to 12 per turn, so 31 to 46 for a 2.5 cm curl on 30 cm hair | Twist stiffness, rest twist | Curls drop too far |
| Coily | 50 to 190 on 10 cm hair with 0.2 to 0.5 cm coils | Flat cross-section, phase-locked clumps, contact | Cost; coils alias into zigzags |

Vertex counts are from T3 `[TESTED HERE]`.

Coily hair also has geometry that no single-strand model produces. [Curly-Cue](https://dx.doi.org/10.1145/3680528.3687641) describes three such effects: neighbouring hairs falling into one shared curl away from the scalp, single hairs leaving that curl for a turn, and helix reversals `[PAPER: abstract]`. Put these into the groom; do not expect simulation to create them.

**For tight coils, simulate the axis of the coil.** The classical spring formula predicts the hanging length of 0.2 to 1 cm coils to within 0.002 of fibre length in T2 `[TESTED HERE]`. That allows a cheap level of detail: a few vertices along the coil axis with the spring’s stiffness, and the coil itself restored during interpolation `[INFERRED]`.

Reference fibre values used throughout come from the attached Daviet paper: radius 37 to 50 µm, bending modulus 3 GPa, density 1,300 kg/m³, Poisson ratio 0.45, friction coefficient 0.2 `[PAPER: Daviet 2023, Sections 5.1 and 5.2]`.

## 4. Reconstruction and grooming

Use capture to start a groom, then hand it to an artist or a procedural pass before simulating it. Reconstruction accuracy drops on hidden hair in every method with published numbers, and none of them recovers the shape hair would take without gravity.

### 4.1 Reconstruction approaches

| Approach | Best example found | Reported result | Commercial use |
| --- | --- | --- | --- |
| Single image | [SAFE-Hair](https://arxiv.org/abs/2611.12037), NeurIPS 2026 | F-score 81.7; 32,768 strands in 4.2 s | No: no code licence, non-commercial checkpoint |
| Single image | [DiffLocks](https://arxiv.org/abs/2505.06166), CVPR 2025 | F-score 76.5 on the same benchmark; about 10 s | No: non-commercial licence |
| Monocular video | [EfficientMonoHair](https://arxiv.org/abs/2604.05794), CVPR 2026 | Occupancy F1 58.4 at 3 mm in 23 min | Unclear: no code released yet |
| Monocular video | MonoHair, CVPR 2024 | F1 56.3 at 3 mm in 136 min | No: CC BY-NC |
| Monocular video | [GaussianHaircut](https://arxiv.org/abs/2409.14778), ECCV 2024 | No common-benchmark figure found | No: CC BY-NC-SA |
| Single or multi-view | [HairLRM](https://arxiv.org/abs/2606.15238), SIGGRAPH 2026 | None on the project page | Unclear: no release found |
| Multi-view images | [HairGS](https://arxiv.org/abs/2509.07774) | Not reviewed | No: parts are non-commercial |
| 3D scan without colour | [GeomHair](https://arxiv.org/abs/2505.05376) | Not reviewed | Code is MIT; the priors and one bundled tool have their own terms |
| Procedural or parametric | [Perm](https://arxiv.org/abs/2407.19451), ICLR 2025 | F-score 61.4 when fitted to one image | Code is MIT; check the data terms |
| Artist-authored guides | Any grooming package | Full control of roots and rest shape | Yes |

Results are `[EXPERIMENTAL]` and come from the authors’ project pages. SAFE-Hair, DiffLocks and Perm share one benchmark, HairBench-3D; the two video methods share another, Hair20K. Scores cannot be compared across the two. Licence entries are `[CODE CHECKED]`. MonoHair’s venue was not checked.

Multi-view video capture of moving hair is `[UNKNOWN]` here: [HADES](https://openaccess.thecvf.com/content/ICCV2025/papers/Liao_HADES_Human_Avatar_with_Dynamic_Explicit_Hair_Strands_ICCV_2025_paper.pdf) and [PhysHead](https://arxiv.org/pdf/2604.06467) bind strands to Gaussians for avatars, but neither was read in full.

### 4.2 The four starting references, verified

| Reference | Correct citation | What it contributes |
| --- | --- | --- |
| GaussianHaircut | Zakharov et al., *Human Hair Reconstruction with Strand-Aligned 3D Gaussians*, ECCV 2024 | Strands from one phone video, using Gaussians aligned to strand segments |
| DiffLocks | Rosu et al., CVPR 2025 | A diffusion model over scalp textures, trained on 40,000 synthetic hairstyles of about 100,000 strands |
| HairLRM | Shen et al., SIGGRAPH 2026 conference track | A reconstruction-model mesh as anchor, then an autoencoder that lifts it to strands |
| EfficientMonoHair | Li, Engel, Luo and Viola, CVPR 2026 | Faster direction fusion and parallel strand growing |

All four exist and address reconstruction as stated `[CODE CHECKED]` or `[PAPER: project page]`.

### 4.3 Where reconstructions invent geometry

- **Hidden interior.** SAFE-Hair falls from 81.7 to 69.8 on regions the camera did not see, and DiffLocks from 76.5 to 63.8 `[EXPERIMENTAL]`. The interior is a plausible guess, and it carries most of the contact that supports volume.
- **Strands through the head.** Penetration ranges from 3.9% to 8.6% across the methods in that comparison `[EXPERIMENTAL]`.
- **Roots.** Between 82% and 99.8% of roots land on valid scalp `[EXPERIMENTAL]`. Stray roots move wrongly as soon as the head turns.
- **Curl under occlusion, flyaways and braids.** No quantitative result was found `[UNKNOWN]`.
- **Rest shape.** Captured hair is already hanging and pressed together. Treat it as the equilibrium under gravity and solve for the rest shape (Section 5.6) `[INFERRED]`.

Before a reconstructed groom enters simulation, check six things: roots on the scalp, no samples inside the head, no segment shorter than a third of the average, at least 8 vertices per curl turn, a persistent ID per strand, and a rest shape that holds still under gravity `[INFERRED]`.

### 4.4 Which representation to use where

| Representation | Simulate | Render | Store | Level of detail |
| --- | --- | --- | --- | --- |
| Explicit strands | Film only | Best quality | Master asset | Highest level |
| Guide strands | Yes, all real-time tiers | No | Yes | Count scales with tier |
| Interpolated strands | No | Yes, all tiers | Weights only | Drop strands, widen the rest |
| Hair cards | Coarse | Distant or low-end phones | Small | Pops when switched in |
| Hair shells | No | Short fur and stubble | Small | Limited to short hair |
| Volume grid | Bulk contact | Shadows on skin | Small | Helps every level |
| Gaussians | Through bound strands | Captured look, fixed lighting | Large | Not for relighting |
| Neural implicit | No | Too slow for real time | Compact | Research only |

The picks are `[INFERRED]`. Two measurements support them. Replacing strand clusters with thick strands gave 2 times the frame rate at 10% screen coverage and 13 times at 0.3%, for under 1% overhead up close `[EXPERIMENTAL: Huang 2025, Fig. 10]`. Cards visibly popped at level changes in the same test, while the strand levels did not (Fig. 12). Converting 40,000 strands to cards automatically took 46 to 60 minutes `[EXPERIMENTAL: Zheng 2025]`.

## 5. Hair mechanics and numerical simulation

Use Discrete Elastic Rods (DER) where every strand must be right, and Stable Cosserat Rods where the frame budget rules. Both resist bending and twisting away from a curved rest shape, which is the minimum for any hair that is not straight.

### 5.1 Energies

The bending term in the brief needs a rest curvature. Written as κᵀBκ it pulls every curl straight. The form below resists only departures from the natural shape `[PAPER: Daviet 2023, Section 4.1]`.

```latex
E=\frac12\int_0^L\Big[EA\,\epsilon^2+(\kappa-\bar\kappa)^T B\,(\kappa-\bar\kappa)+C\,(\tau-\bar\tau)^2\Big]ds,\qquad B=E\,\mathrm{diag}(I_1,I_2),\quad C=GJ
```

| Symbol | Meaning | Value for an 80 µm round fibre | If it is wrong |
| --- | --- | --- | --- |
| EA | Stretch stiffness | 15 N, about 2.4 million times the weight of a 10 cm strand | Hair visibly lengthens |
| B | Bending stiffness, one value per cross-section axis | 6.0 × 10⁻⁹ N·m² | Limp or wiry hair |
| C | Twist stiffness, B/(1+ν) for a round fibre | 0.69 B | Curls unwind |
| κ̄ | Rest curvature | 2 divided by curl diameter, for a flat curl | Hair straightens |
| τ̄ | Rest twist | Sets the pitch of a curl | Curls lie flat |
| Γ = ρAgL³/B | Weight against stiffness | 10.6 at 10 cm, 287 at 30 cm | Decides the resting shape |

Values are computed from Daviet’s fibre constants `[TESTED HERE]`. The definition of Γ is from [Romero 2021](https://doi.org/10.1145/3450626.3459931) `[PAPER: Eq. 1]`. An elliptical fibre has two bending stiffnesses whose ratio is the ellipticity squared, so coily hair needs the anisotropic form.

**Discretisation.** DER stores vertices plus one twist angle per edge. Cosserat rods store vertices plus a full orientation per segment. The two discrete bending terms are:

```latex
E^{\mathrm{DER}}_{b,i}=\frac{E_b}{2}(\kappa_i-\bar\kappa_i)^T\frac{K}{v_i}(\kappa_i-\bar\kappa_i),\qquad E^{\mathrm{Cosserat}}_{bt,i}=\frac{k^{bt}_i}{2}\big|\bar q_i q_{i+1}-\phi_i q^0_i\big|^2,\quad k^{bt}_i=\frac{4\tilde k_{bt}}{l_i}
```

The curvature measure with 2 sin(φ/2) stays bounded at sharp bends and converged faster for Daviet than the original 2 tan(φ/2) `[PAPER: Section 4.1]`.

**Boundary conditions.** Clamp the first two vertices and the first frame to the scalp; leave the tip free. The bending element at the clamp covers half a segment, so double its stiffness. Daviet needed the matching correction to hit the cantilever curve `[PAPER: Section 5.1]`.

### 5.2 Mechanical models compared

| Model | Unknowns per vertex | Bend and twist | Work per iteration | GPU fit | Key evidence |
| --- | --- | --- | --- | --- | --- |
| DER, implicit Newton | 3 + 1 twist | Full, anisotropic | Banded system, 10 bands each side, often double precision | Poor | Passes cantilever at 300 elements and bend-twist at 200 `[EXPERIMENTAL: Romero, Table 1]` |
| DER with ADMM | 3 + 1 twist | Full, anisotropic | Tridiagonal solve per strand, 6 × 6 local solves | Good, single precision | Matches three physical master curves `[EXPERIMENTAL: Daviet, Fig. 2]` |
| Cosserat with XPBD | 3 + 4 | Usually one stiffness | Coloured local constraints | Good | Over 1,000 iterations against 4 on a cantilever `[EXPERIMENTAL: Hsu 2025, Section 5.1]` |
| Stable Cosserat Rods | 3 + 4 | One scalar stiffness | Closed-form orientation, then vertex update | Very good | 1.46 million vertices in 7.0 ms per 30 fps frame, no collisions `[EXPERIMENTAL: Table 1]` |
| Super-helices, clothoids | 3 per element, no positions | Exact helices | Dense system per strand | Poor | Passes with 50 and 30 elements `[EXPERIMENTAL: Romero, Table 1]` |
| Augmented mass-spring | 3 | Twist springs plus a ghost rest shape | Strand solve plus grid | Good | 14,718 strands at 67 fps `[EXPERIMENTAL: AMS, abstract]` |
| PBD with shape constraints | 3 | No twist; pulled back to the groom | Local projections | Very good | 0.29 to 0.49 ms per frame in a shipped game `[EXPERIMENTAL: Kulikov 2025]` |
| Projective Dynamics | 3, or 3 + 4 | Quadratic energies only | Prefactored global solve | Medium | A plate version left the cantilever curve at both ends `[EXPERIMENTAL: Romero, 7.1]`; rods not tested there |
| Cosserat plus particle-grid | 3 + 4 | One stiffness | 64 XPBD iterations plus a grid step | Good | 0.9 ms per 1 ms step for 256 to 512 guides `[EXPERIMENTAL: Hsu 2023]` |
| Neural integrator | Predicted | Learned from a rod solver | One small network | Very good | 3,000 strands in 0.46 ms; no friction or hair contact `[EXPERIMENTAL: Neuroll]` |

Reduced-order and modal hair simulation is `[UNKNOWN]` here. Modal bases suit small vibrations, and hair bends too far for them to hold `[INFERRED]`.

### 5.3 Integrators and stability

| Integrator | Large steps | Damping | Practical note |
| --- | --- | --- | --- |
| Explicit Euler | Unstable | Adds energy | Real axial stiffness limits the step to about 6 µs for 9 mm segments |
| Semi-implicit Euler, Verlet | Unstable above the same limit | Nearly none | Usable only with length handled by projection |
| Backward Euler | Stable | Rate ω²h/2 | 0.36 per second at 60 Hz and 0.05 at 480 Hz for a 30 cm strand |
| Position-based (PBD) | Stable | Moderate | Stiffness changes with step and iteration count |
| XPBD | Stable | Moderate | Correct when converged, too soft when stopped early `[PAPER: XPBD, Section 7]` |
| ADMM | Stable in all shown scenes | Moderate | No convergence guarantee; slows with uneven segment lengths `[PAPER: Daviet, Section 6.1]` |
| Projective Dynamics | Stable | Moderate | Converges slowly when stretch is far stiffer than bend `[PAPER: Romero, 7.1]` |

The step limit is arithmetic and the damping rates are from T4 `[TESTED HERE]`. Measured decay matched ω²h/2 to within 15% for steps of 1/960 s and longer.

Film: backward Euler solved by ADMM. Real time: backward Euler with 8 to 16 substeps per 60 Hz frame and one or two solver passes in each `[INFERRED]`. [Small Steps](https://matthias-research.github.io/pages/publications/smallsteps.pdf) reports the same preference for substeps over iterations `[PAPER: abstract]`.

### 5.4 What the solver tests show

*Chart: On 30 cm hair, a direct solve per strand needs a tenth of the work XPBD needs (Test T1, run for this document. XPBD points above 200% error are left out.)*

+ Error in tip position during a one-second swing, as a share of strand length. 32 segments, one CPU core.
+ 10 cm strand · 500 · 2,000 · 10,000 · 40,000
+ 0.2% · 0.2%
+ 1% · 1%
+ 5% · 5%
+ 20% · 20%
+ 100% · 100%
+ XPBD, 10 cm: 167.54% error at 1,310 ns
+ XPBD, 10 cm: 110.36% error at 2,543 ns
+ XPBD, 10 cm: 71.41% error at 5,011 ns
+ XPBD, 10 cm: 54.38% error at 10,707 ns
+ XPBD, 10 cm: 43.58% error at 20,961 ns
+ XPBD, 10 cm: 15.92% error at 42,484 ns
+ Stable Cosserat Rods, 10 cm: 76.1% error at 461 ns
+ Stable Cosserat Rods, 10 cm: 69.25% error at 889 ns
+ Stable Cosserat Rods, 10 cm: 60.69% error at 1,728 ns
+ Stable Cosserat Rods, 10 cm: 40.81% error at 3,416 ns
+ Stable Cosserat Rods, 10 cm: 25.38% error at 7,204 ns
+ Stable Cosserat Rods, 10 cm: 17.96% error at 14,267 ns
+ Stable Cosserat Rods, 10 cm: 7.01% error at 28,345 ns
+ Direct solve per strand, 10 cm: 32.39% error at 522 ns
+ Direct solve per strand, 10 cm: 23.34% error at 1,017 ns
+ Direct solve per strand, 10 cm: 13.76% error at 2,006 ns
+ Direct solve per strand, 10 cm: 5.51% error at 3,972 ns
+ Direct solve per strand, 10 cm: 1.51% error at 8,328 ns
+ Direct solve per strand, 10 cm: 0.26% error at 15,529 ns
+ 30 cm strand · 500 · 2,000 · 10,000 · 40,000
+ XPBD, 30 cm: 135.89% error at 675 ns
+ XPBD, 30 cm: 52.65% error at 1,308 ns
+ XPBD, 30 cm: 30.21% error at 2,539 ns
+ XPBD, 30 cm: 8.74% error at 4,992 ns
+ XPBD, 30 cm: 1.9% error at 10,667 ns
+ XPBD, 30 cm: 0.94% error at 21,067 ns
+ XPBD, 30 cm: 0.19% error at 42,138 ns
+ Stable Cosserat Rods, 30 cm: 73.44% error at 464 ns
+ Stable Cosserat Rods, 30 cm: 33.99% error at 878 ns
+ Stable Cosserat Rods, 30 cm: 16.37% error at 1,693 ns
+ Stable Cosserat Rods, 30 cm: 6.23% error at 3,356 ns
+ Stable Cosserat Rods, 30 cm: 5.06% error at 7,179 ns
+ Stable Cosserat Rods, 30 cm: 4.98% error at 14,226 ns
+ Stable Cosserat Rods, 30 cm: 5% error at 28,331 ns
+ Direct solve per strand, 30 cm: 7.3% error at 516 ns
+ Direct solve per strand, 30 cm: 2.07% error at 1,003 ns
+ Direct solve per strand, 30 cm: 0.69% error at 1,975 ns
+ Direct solve per strand, 30 cm: 0.32% error at 3,945 ns
+ Direct solve per strand, 30 cm: 0.2% error at 8,395 ns
+ 10.6 times
+ Solver work, nanoseconds per vertex per 60 Hz frame

The direct variant keeps the closed-form orientation step of Stable Cosserat Rods. It replaces the vertex-by-vertex position update with one 3 × 3 block-tridiagonal solve along the strand, and gives axial stiffness its own term.

- **XPBD rests too low when under-iterated.** With 34 substeps of 4 iterations, a 10 cm strand of 32 segments settled 26% of its length below the true shape. Stable Cosserat Rods settled within 0.2%.
- **The starting guess explains the difference.** The published GPU code starts each step from the last pose when the hair is at rest, instead of from free fall `[CODE CHECKED: YarnBall, iteration.cu]`. A truncated solve then no longer sags.
- **Stable Cosserat Rods needs soft stretch.** Keep the ratio of stretch to bend stiffness (k\_ss/k\_bt) between 1 and 3. At the real ratio for hair, about 24,000 with 6 mm segments, it barely moves: after 20 simulated seconds at 256 iterations per substep, the strand was still 32% of its length from rest. The paper’s hair example uses a ratio near 0.006 `[PAPER: Hsu 2025, Table 1]`.
- **Soft stretch lengthens long hair.** Average stretch at rest is about Γ/(8n²) for n segments at a ratio of 1. For 30 cm hair with 32 segments that gives 3.5%; the test measured 3.3%.
- **A one-way length projection is not a fix.** Adding one to Stable Cosserat Rods raised swing error from 5% to 92%.
- **The direct solve removes the stretch problem.** Length error fell to 0.05%. At equal accuracy it needed 7 to 20 times less work on 10 cm strands and about 10 times less on 30 cm strands.

All bullets without another label are `[TESTED HERE]`. The tests cover single, evenly spaced, round strands without contact.

### 5.5 Why twist matters for curls

A hanging curl is a coil spring, and a coil spring works by twisting its wire. Without twist stiffness the curl unwinds under its own weight.

| Curl diameter | Hair length | Hanging length, twist on | Hanging length, twist off |
| --- | --- | --- | --- |
| 2.5 cm | 30 cm | 43% | 87% |
| 1 cm | 30 cm | 21% | 72% |
| 0.5 cm | 30 cm | 17% | 54% |
| 0.2 cm | 10 cm | 16% | 21% |

Lengths are percentages of the fibre length; every curl starts at 16% `[TESTED HERE]`.

**Stiffness and damping set the settling.** Bending stiffness raises the swing frequency and damping sets how fast it dies. At 480 Hz the integrator removes almost nothing, so the viewer sees the damping you choose. Use strain-rate damping on the rod `[PAPER: Daviet, Section 4.4]` plus air drag that depends on how exposed the strand is.

### 5.6 Initialisation and interpolation

[Sag-free initialisation](https://doi.org/10.1145/3592143) solves for the rest shape that keeps the groom still. It works in four stages: forces with contact, local lengths and frames, torques, then unit rest rotations `[PAPER: Hsu 2023, Section 3.2]`. It took 43 to 606 seconds for 256 to 1,024 strands, and memory limits it to about 32,000 vertices `[EXPERIMENTAL: Table 1, Section 4]`. That makes it an offline step for guides. A [version for DER](https://arxiv.org/pdf/2409.12362) exists but was not read.

[Force-based interpolation](https://doi.org/10.1145/3658176) fills in the other strands. It blends the internal forces of three guides, then rebuilds each strand from its own rest shape, so curls stay curls `[PAPER: Hsu 2024, Section 4]`.

| Method | Cost | Behaviour on curls |
| --- | --- | --- |
| Linear blend of guide positions | 283 µs for 106,686 strands | Kinks and zigzags, even with 2,048 guides |
| Force-based | 346 µs for the same strands | Shape kept with 128 guides |
| Neural interpolation | 151 ms per million vertices, against 1.6 ms for force-based on the same older GPU | Adds strands but loses the rest shape |

`[EXPERIMENTAL: Hsu 2024, Table 1 and Section 5.2]`. The first two rows are on an RTX 4090.

| Problem | Prevention |
| --- | --- |
| Popping at the first frame | Sag-free rest shape, or simulate to rest and store that state |
| Sagging during a shot | Start each step from the last pose; use enough substeps |
| Strands entering the head | Signed-distance penalty inside the interpolation, not a position push afterwards |
| Zigzag strands | Force-based interpolation |
| Lost curl | Rest curvature and twist on every rendered strand; 8 or more vertices per turn |
| Clumps splitting oddly | Take all guides of one strand from the same clump |

The third row follows Hsu 2024, Fig. 13 `[PAPER]`; the rest are `[INFERRED]`.

Two compatibility gaps remain. The authors warn that sag-free rest shapes can clash with force-based interpolation, and that their approximate orientation step may need work to combine with sag-free methods `[PAPER: Hsu 2024, Section 6; Hsu 2025, Section 6]`.

## 6. Contact mechanics and friction

Solve true Coulomb friction on the few contacts that hold the hairstyle together, and let a density grid stand in for the rest. Friction that only resists sliding speed cannot hold a style still, however small the time step.

### 6.1 Options compared

| Method | Holds volume | Holds a clump at rest | Cost | Evidence and limits |
| --- | --- | --- | --- | --- |
| No hair-to-hair contact | No | No | None | [Neuroll](https://arxiv.org/abs/2610.04689) omits it because it would couple strands `[PAPER: Section 5]` |
| Simple repulsion | Partly | No | Low | Pushes apart, no grip |
| Penalty contact | Yes, if stiff | No | Medium | Stiffness limits the step |
| Barrier contact | Yes | No, with the friction used below | High | Daviet judges it less attractive for hair: fibres are thin and contacts change fast `[PAPER: Section 2]` |
| Density and velocity grid | Yes, in bulk | Partly | Low | Used in Unity’s package and the browser demo `[CODE CHECKED]`; blurs separate locks |
| Particle-grid with yield stress | Yes | Yes, in bulk | Medium | Granular friction on the grid; no strand-level contact `[PAPER: Hsu 2023, Section 2.2]` |
| Spatial hashing | Finds pairs only | n/a | Medium | Daviet uses a sparse grid with cells as long as the longest edge `[PAPER: Section 4.5]` |
| Signed-distance field | Head and body only | n/a | Low | Standard for the head in all tiers |
| Viscous friction | n/a | No | Low | Fails the stick-slip test: no threshold at all `[EXPERIMENTAL: Romero, 7.4]` |
| Explicit or projected Coulomb | n/a | Sticks too much | Medium | Fails; refining to 0.1 ms or 500 iterations did not help. Projective friction gets the threshold right up to a coefficient of 0.25, then only sticks `[EXPERIMENTAL: Romero, 7.4]` |
| Implicit Coulomb cone | Yes | Yes | High | The only graphics approach that passed, with tight tolerances `[EXPERIMENTAL: Romero, Table 1]`; Daviet’s GPU version also matches the curve |

### 6.2 What friction does to a hairstyle

- **Volume** comes from thousands of light contacts that keep locks from collapsing. A density grid captures it.
- **Clumps and curl retention** depend on static friction. Neighbouring strands stay together until the load passes the Coulomb limit.
- **Settling** is mostly friction. The integrator removes little energy at small steps (Section 5.3), so hair without friction keeps swinging.
- **Secondary motion** looks natural when locks stick, then slip. Uniform sliding reads as liquid.

These four are `[INFERRED]`.

**Friction without memory creeps.** The published GPU rod code computes friction from the distance slid during the current step `[CODE CHECKED: YarnBall, cosserat.cu]`. Under a steady load the contact then drifts at Q/(k·h), for load Q, friction stiffness k and step h. T5 confirmed the rate, and showed that smaller steps make it worse. A contact loaded to half its friction limit slid 4 mm in 60 seconds even when the friction stiffness was 1,000 times the fibre’s weight per millimetre. An exact Coulomb projection did not move `[TESTED HERE]`.

For a one-minute talking shot this is visible. Either project onto the Coulomb cone or store a stick anchor per contact.

**Entanglement and missed collisions.** Daviet’s 128,000-strand ball ended more clumped without continuous-time detection, because strands tunnelled through each other at speed and stayed tangled `[EXPERIMENTAL: Fig. 3]`. Continuous detection raised frame time from 5.6 to 6.8 seconds. Use it for fast head turns, not for talking shots.

### 6.3 Recommended hybrid contact

A hybrid of accurate contact for important strands and approximate contact for the rest is feasible, because the two act on different unknowns `[INFERRED]`.

1. **Head, ears, neck and shoulders:** a signed-distance field in head-local space. Tolerate strands that start inside the margin instead of pushing them out. Loki’s production mode does this to stop contact chains `[PAPER: Zhai 2025, Section 2]`.
2. **Guide against guide:** keep the 4 to 6 nearest contacts per segment and project each onto the Coulomb cone. Solve them in parallel batches and split each vertex’s weight between its contacts, as Daviet does.
3. **Guide against bulk:** splat density and velocity to a 48³ to 64³ grid. Push down the density gradient and blend toward the grid velocity.
4. **Interpolated strands:** head collision only, inside the interpolation solve.

Daviet’s own cap is the six closest contacts per edge, and his hair scenes average about seven per vertex when long hair is dense `[PAPER: Section 4.5]` `[EXPERIMENTAL: Table 1]`. Curly hair had almost none: 1,500 contacts for 617,000 vertices. Coily styles therefore need contact mainly where coils nest into clumps.

**Where it plugs in.** The Coulomb projection updates a copy of the positions, and the rod solve is pulled toward that copy with a diagonal weight. That weight only changes the diagonal of the per-strand system, so both the tridiagonal ADMM solve and the direct variant from Section 5.4 can use it. Combining it with the direct variant has not been tried `[INFERRED]`.

## 7. GPU architecture and optimization

Keep every per-frame stage on the GPU and use the CPU only to prepare assets. Strands have a fixed length and order, so most stages are plain loops over strands. Contact is the exception, and it decides the frame time.

### 7.1 Where each algorithm runs

| Stage | Runs on | Parallel over | What limits it |
| --- | --- | --- | --- |
| Groom import, clustering, guide weights | CPU, at build time | Clusters | Nothing at run time |
| Neural capture | GPU, at build time | Images | Seconds to hours per subject |
| Sag-free rest shape | GPU, at build time | Strands, grid cells | Memory, about 32,000 vertices |
| Strand elasticity | GPU | Strands | Arithmetic |
| Neighbour search | GPU | Segments, then cells | Irregular memory access |
| Contact and friction | GPU | Contacts, in batches | Vertices shared by several contacts |
| Density and velocity grid | GPU | Vertices, then cells | Atomic adds |
| Interpolation | GPU | Strands | Memory bandwidth |
| Culling and level of detail | GPU | Clusters | Little |
| Visibility, shading, antialiasing | GPU | Segments, tiles, pixels | Overdraw |
| Film simulation | GPU, with a CPU solver as reference | Strands, contacts | Contact |

Placement is `[INFERRED]` from the cited systems. Each frame the CPU sends the head transform, colliders and wind. It should never read hair back, because that stalls both processors.

### 7.2 Solving strands in parallel

Every fast hair solver avoids one system that spans all strands. Three patterns do it.

| Pattern | Used by | Dependent steps, 32 vertices | Working memory |
| --- | --- | --- | --- |
| One strand per thread, solved end to end | Direct variant, Section 5.4 | 32, without waiting on other threads | About 7 KB per thread in the prototype `[CODE CHECKED]` |
| Cyclic reduction across a thread group | Daviet 2023, Section 4.3 | 5 | Up to 1,024 vertices in 64 KB of shared memory `[PAPER]` |
| Local relaxation, vertex by vertex | Stable Cosserat Rods, XPBD | One element per pass, so many passes `[PAPER: Hsu 2025, Section 5.3]` | Smallest |

Contacts couple the strands again. Daviet handles them in eight batches and splits the weight of a vertex among its contacts `[PAPER: Section 4.5]`. Graph colouring gives the same safety but must be rebuilt whenever contacts change `[INFERRED]`.

### 7.3 Data layout

| Layout | Use it for | Avoid it for |
| --- | --- | --- |
| Array of structures | Editing, file exchange | Kernels that read one field |
| Structure of arrays, interleaved by strand | Simulation state | Random access to one strand |
| Particles sorted by grid cell | Neighbour search, density splat | The strand solve, which needs strand order |
| Compressed strands | Rest data of rendered strands, 12 bytes per vertex | Anything that is integrated |
| Separate guide and rendered-strand buffers | Guides hold state; rendered strands hold weights and output only | Merging both, which wastes most of the memory |
| Contact graph with fixed slots | Six contacts per segment, each with a stick anchor | Buffers that grow without limit |

All `[INFERRED]`, except the six-contact cap `[PAPER: Daviet, Section 4.5]`.

### 7.4 Precision, memory and synchronisation

- **Simulate in head-local space.** With the head 1.7 m from the origin and 32-bit floats, a 30 cm strand lost 11% of its horizontal reach under XPBD and 20% under Stable Cosserat Rods. The direct variant did not change `[TESTED HERE]`. YarnBall stores a base position plus a small offset for the same reason `[CODE CHECKED]`.
- **Quantise what you display, not what you simulate.** Sixteen bits over a 1 m box gives 15 µm steps, about a fifth of a fibre’s width `[TESTED HERE]`, arithmetic only.
- **Bandwidth is modest on desktop.** Interpolating 2.2 million vertices at 32 bytes each moves about 70 MB per frame, or 4.2 GB/s at 60 Hz `[TESTED HERE]`, arithmetic only.
- **Occupancy is untested.** Seven kilobytes of private memory per thread will limit how many threads fit on a GPU. Move it to workgroup memory and profile before trusting any speed estimate `[UNKNOWN]`.
- **Search for neighbours once per frame, not once per substep.** Widen the search radius by the distance a strand can travel in a frame `[INFERRED]`.
- **Keep last frame’s interpolated positions.** Motion vectors need them, and temporal antialiasing fails on thin strands without them `[INFERRED]`.

### 7.5 Programming interfaces

| Interface | Strength for hair | Limit | Use |
| --- | --- | --- | --- |
| CUDA | Direct control of shared memory, 64-bit atomics, best profiling | NVIDIA only | Film solver, prototypes |
| HIP | Close to CUDA source | AMD first, fewer tools | Film solver on AMD |
| HLSL on Direct3D 12 | Wave operations, 64-bit atomics, ray tracing | Windows and Xbox | Desktop, console |
| Vulkan compute, from GLSL or HLSL through SPIR-V | Same features as extensions | Support varies by driver | Desktop, Android |
| Metal | Threadgroup memory, SIMD groups | Apple only; 64-bit atomics on recent chips | Native iPhone and Mac |
| WebGPU with WGSL | Compute shaders in every major browser | No 64-bit atomics; 8 storage buffers per stage; 128 MB per binding; 16 KB of workgroup memory | Browser |

The WebGPU limits are the guaranteed defaults `[CODE CHECKED: WebGPU conformance suite]`. The other rows are general knowledge and were not looked up for this document.

WebGPU is on by default in Chrome and Edge 113, Firefox 141 on Windows and 147 on macOS, and Safari 26, according to the [implementation status page](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status). Firefox on Linux and Android does not ship it yet. Subgroup operations were still missing in Firefox and in Safari on iOS 26.5 on [caniuse](https://caniuse.com/), so the browser tier must not depend on them.

**Share three kernels across all tiers:** strand elasticity, force-based interpolation and far-field shading. Contact and visibility differ enough to write separately `[INFERRED]`.

### 7.6 Reading the published timings

These figures divide frame time by vertices and iterations. They explain where time goes and do not rank the solvers, because an ADMM iteration does far more work than one relaxation pass.

| System and scene | GPU | Contacts in the timing | Time per vertex-iteration |
| --- | --- | --- | --- |
| Stable Cosserat Rods, afro | RTX 3090 | None | 0.018 ns |
| Stable Cosserat Rods, yarn twist | RTX 3090 | Yes | 1.46 ns |
| Daviet, curly, 24k strands | RTX 3080 Ti | 1,500 | 10 ns |
| Daviet, long, 10k strands | RTX 3080 Ti | 1.7 million | 21 ns |
| Daviet, long, 47k strands | RTX 3080 Ti | 10 million | 62 ns |

Derived from `[EXPERIMENTAL: Hsu 2025, Table 1; Daviet 2023, Table 1]`. Full benchmark conditions are in Section 20. Test T1 is the only comparison in this document made under one common configuration.

## 8. Fiber optics and hair rendering

Shade film close-ups with an elliptical microfacet fibre model, and everything else with a far-field model that averages across the fibre. In a normal portrait a fibre is narrower than a pixel, so detail across it is lost anyway and only adds noise.

### 8.1 How light leaves a fibre

A hair is a layer of tilted cuticle scales around a pigmented cortex, sometimes with a hollow core. Light leaves it along a few distinct routes.

| Path | What happens | What you see |
| --- | --- | --- |
| R | Reflects off the cuticle | White highlight, shifted by twice the cuticle tilt |
| TT | Passes straight through | Bright rim under back light; the main path in light hair |
| TRT | Reflects once inside and leaves | Second, coloured highlight shifted the other way; glints |
| TRRT and beyond | Two or more inner reflections | Soft fill; matters for white hair at grazing angles |

In an unpigmented fibre lit from the side, R carries 8% of the light, TT 86%, TRT 6% and the rest 1% `[TESTED HERE]`. At grazing angles the rest grows to 14%. That agrees with d’Eon’s finding that stopping at TRT loses almost 15% for white hair `[PAPER: d'Eon 2011, Fig. 5]`.

### 8.2 The scattering function

Most models since [Marschner 2003](https://doi.org/10.1145/882262.882345) split scattering into a part along the fibre (M), the energy left after absorption (A) and a part around the fibre (D):

```latex
S=\sum_{p=0}^{3}M_p(\theta_i,\theta_o)\,A_p(h,\theta_o)\,D\big(\phi-\Phi_p(h)\big),\qquad M_p=\frac{e^{-\sin\theta_i\sin\theta_o/v_p}}{2v_p\sinh(1/v_p)}\;I_0\!\Big(\frac{\cos\theta_i\cos\theta_o}{v_p}\Big)
```

```latex
A_0=F,\quad A_1=(1-F)^2T,\quad A_2=(1-F)^2T^2F,\quad A_3=\frac{A_2FT}{1-FT},\qquad T=\exp\!\Big(-\sigma_a\frac{2\cos\gamma_t}{\cos\theta_t}\Big)
```

```latex
\Phi_p(h)=2p\gamma_t-2\gamma_o+p\pi,\quad \sin\gamma_o=h,\quad \sin\gamma_t=\frac{h\cos\theta_o}{\sqrt{\eta^2-\sin^2\theta_o}}
```

Here p counts the path (0 for R, 1 for TT, 2 for TRT, 3 for all the rest) and h is where the ray meets the fibre, from −1 to 1. F is the Fresnel reflectance, v the roughness along the fibre and σₐ the absorption per fibre radius. The cuticle tilt α shifts R, TT and TRT by 2α, −α and −4α `[CODE CHECKED: pbrt-v4]`.

This is the near-field form. The far-field form averages it over the fibre’s width `[PAPER: d'Eon 2011, Eq. 10]`:

```latex
N_p(\phi)=\frac12\int_{-1}^{1}A_p(h)\,D_p\big(\phi-\Phi_p(h)\big)\,dh
```

Both forms treat the along-fibre and around-fibre parts as separable. A follow-up by d’Eon, Marschner and Hanika shows that one separable setting cannot match a fibre lit from the front and from behind `[PAPER: d'Eon 2014]`.

### 8.3 Fibre geometry

| Cross-section | Effect | Where to use it |
| --- | --- | --- |
| Circular | Symmetric lobes | Any strand narrower than a pixel |
| Elliptical | Lobes change as the fibre turns; an extra TT lobe appears | Film, and curly or coily hair |
| Rough cuticle (microfacets) | Highlight widens and shifts with viewing angle | Film |
| Irregular | No model found in the sources read `[UNKNOWN]` | None |

Khungurn and Marschner fitted an elliptical model to 14 measured fibres. It beat the circular model, matched light hair well and dark hair poorly, and changed the look of a full head only moderately `[EXPERIMENTAL: Khungurn 2017]`. The gain is in close-ups.

An elliptical highlight depends on how the fibre is turned about its own axis. The simulator already knows that angle, because it is the material frame that carries twist. Export the frame with each rendered vertex `[INFERRED]`.

### 8.4 Pigment and colour

Absorption is a mix of two melanins, scaled by how much of each the fibre holds:

```latex
\sigma_a(\lambda)=c_e\,\sigma_{\mathrm{eumelanin}}(\lambda)+c_p\,\sigma_{\mathrm{pheomelanin}}(\lambda)
```

| Constants used by | Eumelanin, R / G / B | Pheomelanin, R / G / B |
| --- | --- | --- |
| pbrt-v4, after d’Eon 2011 | 0.419 / 0.697 / 1.37 | 0.187 / 0.40 / 1.05 |
| Blender Cycles | 0.506 / 0.841 / 1.653 | 0.343 / 0.733 / 1.924 |

`[CODE CHECKED]`. At the same concentration, Cycles absorbs 21% more light through eumelanin and 83% more through pheomelanin than pbrt does.

**A pigment value is not a colour.** The visible colour also depends on fibre diameter, path length, light spectrum, number of bounces and the constants above. The d’Eon constants were fitted to skin melanin, not hair `[PAPER: d'Eon 2011]`. RGB is itself an approximation of absorption that varies with wavelength.

Keep measured quantities and artistic controls apart, and convert in one direction only:

| Physical parameters, stored in the groom | Artistic controls, converted on load |
| --- | --- |
| Eumelanin and pheomelanin concentration | Target hair colour |
| Major and minor axis of the fibre | Strand width scale |
| Refractive index, 1.55 by default | Strength of each highlight |
| Cuticle tilt, 2° by default | Highlight position |
| Cuticle roughness | Softness along and around the strand |

Defaults are from Cycles `[CODE CHECKED]`; the split is `[INFERRED]`.

### 8.5 Fibre models compared

| Model | Strength | Weakness | Pick for |
| --- | --- | --- | --- |
| Marschner 2003 | Defines R, TT and TRT | Loses energy beyond TRT; far-field only | Reference |
| d’Eon 2011 | Conserves energy, any number of bounces | Circular, separable | Basis of the others |
| [Chiang 2016](https://doi.org/10.1111/cgf.12830) | Near-field, robust sampling, open code | Circular; noisy when strands are thin | Film fallback |
| [Khungurn 2017](https://www.cs.cornell.edu/~pramook/papers/elliptical-hair.pdf) | Closest to measured ellipses | About 0.9 GB of tables, no production code | Validation |
| [Huang 2022](https://doi.org/10.1111/cgf.14588) | Elliptical, rough cuticle, near and far field, open code in Cycles | Slower, harder to sample | Film |
| RTXCR far-field | Gaussian fit, less noise, open source files | Circular; the quality claim is the vendor’s own | Desktop and browser |
| Real-time analytic lobes | Cheapest | Fitted by eye, no guarantee of energy balance | Phones |

Entries are `[PAPER]` or `[CODE CHECKED]` per Section 19; picks are `[INFERRED]`. The [RTXCR guide](https://github.com/NVIDIA-RTX/RTXCR) says its far-field model looks close to the near-field one with less noise. The paper behind it could not be read.

### 8.6 From fibre to pixel

Never draw a strand thinner than one pixel. Widen it to a pixel and reduce its coverage by the same factor `[INFERRED]`. Cycles switches to its near-field path when the fibre radius exceeds half a pixel `[CODE CHECKED]`; use the same test.

| Visibility method | Reported result | Limit | Pick for |
| --- | --- | --- | --- |
| Software rasterizer, three ordered 32-bit layers | 0.45 to 0.61 ms on current consoles `[EXPERIMENTAL: Kulikov 2025]` | Only three layers, so soft blond hair needs care | Desktop, browser |
| [Implicit strands in a software rasterizer](https://arxiv.org/abs/2607.04230) | About 4 times faster than mesh shaders, 483,000 strands at 4K `[PAPER: abstract]` | Not read in full | Desktop, to test next |
| Swept-sphere ray tracing hardware | 4.94 ms and 2.4 GB for 13.7 million segments at 4K on an RTX 5090 `[EXPERIMENTAL: RTXCR docs]` | Newest NVIDIA GPUs only | Top-end desktop |
| Hair cards | 1.3 to 4.1 ms on an RTX 3090 `[EXPERIMENTAL: Huang 2025]` | Pops, flat look | Distant characters |

**The hairline is mostly groom and skin shading.** Thin the density over the last 5 to 10 mm, vary root spacing and direction, add short fine hairs, and let the hair cast its own shadow on the scalp `[INFERRED]`.

## 9. Multiple scattering and wave optics

Hair colour decides how much light transport you need, and light size decides whether wave optics is worth its cost. Dark hair looks right after two scattering events. Blond, grey and white hair are mostly multiple scattering.

### 9.1 How many events each colour needs

*Chart: Black hair needs two scattering events; white hair needs more than eighty (Test T6, run for this document: side-lit lock, optical depth 16, pbrt-v4 fibre model, luminance)*

+ Share of the light reflected by a lock of hair, by how many fibres it met on the way
+ Events for 95% of the light
+ Black · 2
+ Black, 1 event: 94.6% · 95%
+ Black, 2 to 3: 5.3%
+ Brown · 3
+ Brown, 1 event: 73.6% · 74%
+ Brown, 2 to 3: 24.1%
+ Brown, 4 to 10: 2.3%
+ Light brown · 5
+ Light brown, 1 event: 48.7% · 49%
+ Light brown, 2 to 3: 37.4%
+ Light brown, 4 to 10: 13.7%
+ Blond · 8
+ Blond, 1 event: 31.7% · 32%
+ Blond, 2 to 3: 36.4%
+ Blond, 4 to 10: 29.8%
+ Blond, 11 or more: 2.1%
+ Light blond · 17
+ Light blond, 1 event: 16.4% · 16%
+ Light blond, 2 to 3: 25.7%
+ Light blond, 4 to 10: 43.2%
+ Light blond, 11 or more: 14.7%
+ Grey · 34
+ Grey, 1 event: 9.6% · 10%
+ Grey, 2 to 3: 16.8%
+ Grey, 4 to 10: 38.9%
+ Grey, 11 or more: 34.7%
+ White · 82
+ White, 1 event: 5.6%
+ White, 2 to 3: 10.2%
+ White, 4 to 10: 27.7%
+ White, 11 or more: 56.5%

- **Blond colour is made between fibres.** With one event, blond hair reflects a quarter of its red light and looks almost grey. The warm tone appears only after several passes through pigment `[TESTED HERE]`.
- **Density matters for light hair only.** From a thin lock to a thick one, grey hair goes from 6 events to about 35 for the same 95%. Brown hair stays at 2 or 3 `[TESTED HERE]`.
- **Cap path depth by colour.** Depths that keep 99% of the light are 4 for black and brown, 8 for light brown, 13 for blond, 27 for light blond, 58 for grey and 135 for white `[TESTED HERE]`.

### 9.2 Methods compared

| Method | Right for | Wrong for | Reported result | Pick for |
| --- | --- | --- | --- | --- |
| Path tracing | Every colour | Tight budgets, above all on white hair | 6 minutes for a 1,024-sample reference on a 32-core CPU `[EXPERIMENTAL: Huang 2025]` | Film, reference |
| [Dual scattering](https://doi.org/10.1145/1360612.1360631) | Dense, aligned hair | Curly light hair lit from the side | Error (FLIP) 0.128 close up `[EXPERIMENTAL: Huang 2025]` | Desktop |
| [Aggregated fibre model](https://kuiwuchn.github.io/hairlod.html) | The same, plus distant hair | The same, and coily hair at a distance | Error 0.090 in that view; 10.3 ms close up, 2.8 ms at 10% of the screen `[EXPERIMENTAL: Huang 2025]` | Desktop at a distance |
| [Learned high-order scattering](https://doi.org/10.1111/cgf.14895) | Speeding up path tracing | Real time | 40% to 70% less time than path tracing `[PAPER: abstract]` | Film, optional |
| Deep opacity, ray-marched density | Soft shadow | Colour shift between fibres | One shipped game tried and rejected both `[PAPER: Kulikov 2025]` | Fallback |
| Baked visibility in spherical harmonics | Hair near its rest shape | Large motion, because the shadow stays baked | Shading in 0.26 to 0.62 ms on consoles `[EXPERIMENTAL: Kulikov 2025]` | Browser, phone, console |

Picks are `[INFERRED]`. On desktop, blond and white hair in side light is the known weak spot of the chosen method.

A large light hides single-event highlights and leaves the soft colour from multiple scattering. A small, hard light shows both, so test every groom under each `[INFERRED]`.

### 9.3 When wave optics matters

An 80 µm fibre diffracts light into coloured speckles about 0.4° wide. Any light or lens wider than that blurs them. The table estimates how much contrast survives for a single fibre in a 4K portrait.

| Light | Angular size | Ideal pinhole | Phone camera | 85 mm lens at f/1.8 |
| --- | --- | --- | --- | --- |
| Point source | 0° | 100% | 73% | 25% |
| Sun | 0.5° | 63% | 48% | 23% |
| 5 cm LED at 2 m | 1.4° | 23% | 22% | 17% |
| 15 cm Fresnel at 2 m | 4.3° | 8% | 8% | 7% |
| 55 cm beauty dish at 1.5 m | 21° | 1.6% | 1.6% | 1.6% |
| 1 m softbox at 2 m | 28° | 1.2% | 1.2% | 1.2% |
| Overcast sky | 120° | 0.3% | 0.3% | 0.3% |

`[INFERRED]`. The estimate counts independent speckles across the light and lens. It has not been checked against measured hair or a wave simulation.

| Condition | Effect on glints |
| --- | --- |
| Dark pigment | Most visible: surface reflection dominates dark fibres `[PAPER: Xia 2023, abstract]` |
| Thinner fibre | Wider speckles, more contrast |
| Many fibres per pixel | Contrast falls with the square root of the count |
| Lower resolution, longer distance | Same as more fibres per pixel |
| Long exposure, moving hair | Glints blur together |
| Low sample count | Glints turn into colour noise |

Rows without a label are `[INFERRED]`.

- **Use it** for film close-ups when the key light is smaller than about 2° and strands are at least a pixel wide. [Xia 2023](https://doi.org/10.1145/3592446) gives a compact noise model that adds to an existing fibre model `[PAPER: abstract]`.
- **Approximate it** on desktop with a small coloured noise term on the R lobe, scaled by the table above.
- **Leave it out** for soft light, distant hair, and the browser and phone tiers.

## 10. Comparative technique evaluation

Stable Cosserat Rods leads strand simulation by 11 points on desktop and 6 in the browser. For film it ties with Discrete Elastic Rods solved by ADMM.

### 10.1 How to read the scores

Scores run from 0 to 5 and are judgements based on Sections 4 to 9, not measurements `[INFERRED]`. The reason for each one is in the second tab: Scores and reasons

Weighted totals run from 0 to 100. Shifting every score at random by up to one point moves a total by about 4 points, so treat gaps below 6 points as ties.

| Dimension | Code | Film weight | Desktop weight | Browser and phone weight |
| --- | --- | --- | --- | --- |
| Physical accuracy | PA | 20 | 10 | 4 |
| Visual realism | VR | 20 | 17 | 14 |
| Curly and coily hair | CC | 12 | 10 | 8 |
| Contact quality | CQ | 16 | 8 | 3 |
| Numerical stability | ST | 10 | 14 | 14 |
| Performance | PF | 4 | 13 | 20 |
| GPU suitability | GS | 4 | 10 | 12 |
| Scalability | SC | 6 | 7 | 6 |
| Code availability | CA | 3 | 4 | 6 |
| Licence | LI | 3 | 4 | 7 |
| Ease of integration | IE | 2 | 3 | 6 |

### 10.2 Strand simulation

| Technique | PA | VR | CC | CQ | ST | PF | GS | SC | CA | LI | IE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Stable Cosserat Rods | 3 | 4 | 4 | 3 | 5 | 5 | 5 | 5 | 5 | 4 | 4 |
| DER, ADMM (GPU) | 5 | 4 | 4 | 4 | 4 | 3 | 5 | 4 | 0 | 2 | 2 |
| Direct solve per strand | 4 | 3 | 4 | 2 | 4 | 4 | 4 | 4 | 3 | 5 | 3 |
| PBD, shape constraints | 1 | 3 | 2 | 1 | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| XPBD Cosserat rods | 3 | 3 | 3 | 3 | 4 | 3 | 4 | 4 | 5 | 5 | 5 |
| Augmented mass-spring | 2 | 3 | 3 | 2 | 4 | 4 | 5 | 4 | 4 | 5 | 4 |
| Neural integrator | 2 | 3 | 3 | 1 | 4 | 5 | 5 | 5 | 0 | 1 | 2 |
| Cosserat, particle grid | 3 | 4 | 4 | 3 | 4 | 2 | 4 | 3 | 1 | 2 | 2 |
| DER, Newton (CPU) | 5 | 4 | 4 | 5 | 4 | 1 | 1 | 2 | 2 | 3 | 2 |
| Super-helices, clothoids | 5 | 4 | 5 | 2 | 4 | 2 | 2 | 2 | 0 | 1 | 1 |

### 10.3 Fibre models and light between fibres

Contact quality does not apply, so its weight is shared among the other dimensions.

| Technique | PA | VR | CC | ST | PF | GS | SC | CA | LI | IE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Far-field Gaussian (RTXCR) | 4 | 4 | 4 | 5 | 5 | 5 | 5 | 5 | 4 | 4 |
| Real-time analytic lobes | 2 | 3 | 3 | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| Near-field Chiang | 3 | 4 | 4 | 5 | 3 | 4 | 4 | 5 | 5 | 5 |
| Microfacet elliptical (Huang) | 4 | 5 | 4 | 4 | 2 | 3 | 3 | 5 | 5 | 3 |
| Wave-optics glints (Xia) | 5 | 4 | 4 | 3 | 2 | 3 | 2 | 3 | 1 | 1 |
| Tabulated elliptical (Khungurn) | 4 | 5 | 4 | 4 | 1 | 2 | 1 | 0 | 1 | 1 |
| Path tracing between fibres | 5 | 5 | 5 | 4 | 1 | 4 | 4 | 5 | 5 | 4 |
| Dual scattering, aggregated | 3 | 4 | 2 | 4 | 4 | 5 | 5 | 2 | 3 | 3 |
| Baked visibility | 2 | 3 | 3 | 4 | 5 | 5 | 4 | 0 | 3 | 3 |
| Learned high-order scattering | 3 | 4 | 3 | 3 | 2 | 3 | 2 | 1 | 2 | 1 |

### 10.4 Interpolation and groom source

| Technique | PA | VR | CC | CQ | ST | PF | GS | SC | CA | LI | IE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Force-based interpolation | 3 | 4 | 5 | 2 | 4 | 5 | 5 | 5 | 1 | 3 | 4 |
| Linear blend of guides | 1 | 2 | 1 | 1 | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| Neural interpolation | 1 | 2 | 1 | 1 | 3 | 2 | 4 | 3 | 3 | 2 | 2 |
| Artist or procedural groom | 4 | 5 | 5 | n/a | 5 | 1 | n/a | 5 | 4 | 5 | 2 |
| SAFE-Hair, one image | 4 | 4 | 4 | n/a | 4 | 5 | n/a | 4 | 5 | 0 | 4 |
| DiffLocks, one image | 3 | 4 | 4 | n/a | 3 | 5 | n/a | 4 | 5 | 0 | 3 |
| EfficientMonoHair, video | 4 | 4 | 4 | n/a | 3 | 3 | n/a | 3 | 0 | 1 | 2 |
| GaussianHaircut, MonoHair, video | 4 | 4 | 3 | n/a | 3 | 1 | n/a | 3 | 5 | 0 | 2 |

### 10.5 Weighted totals

| Technique | Film | Desktop | Browser and phone |
| --- | --- | --- | --- |
| **Strand simulation** |  |  |  |
| Stable Cosserat Rods | 78.2 | 86.0 | 90.2 |
| DER, ADMM (GPU) | 79.6 | 75.4 | 69.2 |
| Direct solve per strand | 69.2 | 72.8 | 75.0 |
| PBD, shape constraints | 56.0 | 72.8 | 84.0 |
| XPBD Cosserat rods | 67.2 | 70.6 | 74.0 |
| Augmented mass-spring | 60.6 | 70.2 | 76.6 |
| Neural integrator | 53.8 | 65.0 | 68.4 |
| Cosserat, particle grid | 66.2 | 64.6 | 60.6 |
| DER, Newton (CPU) | 77.4 | 63.4 | 53.6 |
| Super-helices, clothoids | 69.0 | 61.4 | 53.4 |
| **Fibre models** |  |  |  |
| Far-field Gaussian (RTXCR) | 86.4 | 90.4 | 92.0 |
| Real-time analytic lobes | 70.5 | 81.7 | 88.5 |
| Near-field Chiang | 78.6 | 80.4 | 81.9 |
| Microfacet elliptical (Huang) | 81.4 | 75.4 | 72.4 |
| Wave-optics glints (Xia) | 72.4 | 62.8 | 55.5 |
| Tabulated elliptical (Khungurn) | 69.3 | 58.3 | 48.9 |
| **Light between fibres** |  |  |  |
| Path tracing | 91.0 | 81.3 | 75.7 |
| Dual scattering, aggregated | 69.3 | 73.9 | 74.4 |
| Baked visibility | 60.7 | 69.8 | 72.8 |
| Learned high-order scattering | 59.3 | 55.4 | 51.1 |
| **Interpolation** |  |  |  |
| Force-based | 72.4 | 79.6 | 82.2 |
| Linear blend | 49.6 | 67.4 | 79.6 |
| Neural | 35.8 | 43.4 | 47.0 |
| **Groom source** |  |  |  |
| Artist or procedural | 88.8 | 81.7 | 74.6 |
| SAFE-Hair, one image | 78.8 | 80.2 | 79.5 |
| DiffLocks, one image | 70.8 | 73.7 | 73.9 |
| EfficientMonoHair, video | 68.8 | 63.4 | 57.2 |
| GaussianHaircut, MonoHair, video | 66.8 | 58.5 | 51.3 |

### 10.6 Rankings

A per-frame technique with a performance score of 1 cannot run in real time, so the two real-time rankings leave it out.

| Job | Film | Desktop | Browser and phone |
| --- | --- | --- | --- |
| Strand simulation | 1. DER, ADMM; 2. Stable Cosserat Rods; 3. DER, Newton | 1. Stable Cosserat Rods; 2. DER, ADMM; 3. Direct solve and PBD, tied | 1. Stable Cosserat Rods; 2. PBD; 3. Augmented mass-spring |
| Interpolation | 1. Force-based; 2. Linear; 3. Neural | 1. Force-based; 2. Linear; 3. Neural | 1. Force-based; 2. Linear; 3. Neural |
| Fibre model | 1. Far-field; 2. Huang; 3. Chiang | 1. Far-field; 2. Analytic; 3. Chiang | 1. Far-field; 2. Analytic; 3. Chiang |
| Light between fibres | 1. Path tracing; 2. Dual scattering; 3. Baked visibility | 1. Dual scattering; 2. Baked visibility; 3. Learned | 1. Dual scattering; 2. Baked visibility; 3. Learned |
| Groom source | 1. Artist; 2. SAFE-Hair; 3. DiffLocks | 1. Artist; 2. SAFE-Hair; 3. DiffLocks | 1. SAFE-Hair; 2. Artist; 3. DiffLocks |

### 10.7 Where the recommendation departs from the ranking

- **Film fibre model.** The far-field model leads by 5 points, because the total also rewards speed. Huang 2022 is recommended instead: it keeps the detail a close-up shows, and leads 87.0 to 84.3 when realism carries most of the weight.
- **Browser lighting.** Baked visibility is recommended over dual scattering, 1.6 points apart. It needs no extra pass per light and has shipped on consoles.
- **Browser groom source.** SAFE-Hair ranks first but cannot be used in a product under its present licence.
- **Film simulation.** The top two tie. DER is recommended for friction on every contact and for separate stiffness per axis, although its solver has to be rebuilt.

PBD deserves its second place in the browser. It is the safest choice for short or straight hair, and the only method here with published timings from a shipped game.

## 11. Hybrid architecture alternatives

The tiered design (D) leads for film, desktop and maximum realism. The GPU-first design (B) leads for speed, GPU scale and commercial feasibility. Designs A, B and C are the three hypotheses in the brief; D came out of the component rankings.

### 11.1 What each design contains

| Subsystem | A, physically based | B, GPU-first | C, neural-physical | D, tiered |
| --- | --- | --- | --- | --- |
| Groom | Artist or procedural | Artist or procedural | SAFE-Hair, one image | Artist or procedural |
| Simulation | DER, ADMM | Stable Cosserat Rods | Neural integrator | DER, ADMM for film; Stable Cosserat Rods elsewhere |
| Interpolation | Force-based | Force-based | Neural | Force-based |
| Fibre model | Near-field Chiang | Analytic lobes | Near-field Chiang | Huang for film; far-field elsewhere |
| Light between fibres | Dual scattering | Baked visibility | Learned scattering | Path tracing, dual scattering or baked visibility by tier |
| Strongest at | Friction, curls, accuracy | Speed, shipping | Little manual work from photo to motion | One asset for every target |
| Weakest at | Solver must be rebuilt; heavy for real time | Held hairstyles, close-up shading | Contact, licences, unusual hair | Several code paths to keep consistent |

### 11.2 Scores

For accuracy, realism, curls, contact, performance, scalability and integration, a design scores the average of its parts. For stability, GPU suitability, code and licence it scores its weakest part, because one blocker stops the whole design. D also loses one integration point for running two solvers.

| Design | PA | VR | CC | CQ | ST | PF | GS | SC | CA | LI | IE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A, physically based | 3.6 | 4.2 | 4.0 | 3.0 | 4.0 | 3.2 | 4.0 | 4.6 | 0.0 | 2.0 | 3.2 |
| B, GPU-first | 2.8 | 3.8 | 4.0 | 2.5 | 4.0 | 4.2 | 5.0 | 4.8 | 0.0 | 3.0 | 3.6 |
| C, neural-physical | 2.6 | 3.4 | 3.0 | 1.0 | 3.0 | 3.4 | 3.0 | 3.6 | 0.0 | 0.0 | 2.8 |
| D, tiered (mean of its tiers) | 3.6 | 4.3 | 4.3 | 2.7 | 4.0 | 3.5 | 4.3 | 4.7 | 0.3 | 2.7 | 2.3 |

| Priority | A | B | C | D | Leader |
| --- | --- | --- | --- | --- | --- |
| Offline film | 72.2 | 68.4 | 51.0 | **75.2** | D |
| Desktop real-time | 71.8 | 73.9 | 54.3 | **76.3** | D |
| Browser and phone | 68.6 | 75.1 | 53.9 | 74.8 | B and D, tied |
| Maximum realism | 76.0 | 71.5 | 55.9 | **76.9** | D, with A close |
| Maximum physical accuracy | 70.8 | 63.4 | 47.8 | 70.8 | A and D, tied |
| Real-time performance | 72.0 | **81.5** | 60.7 | 75.8 | B |
| GPU scalability | 76.0 | **84.7** | 60.6 | 79.6 | B |
| Commercial feasibility | 60.6 | **66.5** | 44.4 | 63.2 | B |

### 11.3 Sensitivity to the weights

The film, desktop and browser weights are in Section 10.1. The other five priorities use these:

| Priority | PA | VR | CC | CQ | ST | PF | GS | SC | CA | LI | IE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Maximum realism | 10 | 40 | 15 | 12 | 8 | 2 | 2 | 5 | 2 | 2 | 2 |
| Maximum physical accuracy | 38 | 10 | 12 | 20 | 8 | 2 | 2 | 3 | 2 | 2 | 1 |
| Real-time performance | 3 | 10 | 5 | 3 | 14 | 36 | 15 | 8 | 2 | 2 | 2 |
| GPU scalability | 4 | 8 | 5 | 4 | 10 | 20 | 27 | 18 | 2 | 1 | 1 |
| Commercial feasibility | 4 | 12 | 7 | 3 | 12 | 12 | 8 | 5 | 13 | 14 | 10 |

*Chart: The GPU-first design overtakes the tiered one when speed carries 43% of the weight (Computed from the scores in Section 10; judgement, not measurement)*

+ Weighted total out of 100. The remaining weight is spread as in the film set.
+ 43%
+ A, physically based: 72.7 at 20%
+ A, physically based: 74.7 at 40%
+ A, physically based: 76.7 at 60%
+ A, physically based: 78.6 at 80%
+ C, neural-physical: 48.3 at 0%
+ C, neural-physical: 52.1 at 20%
+ C, neural-physical: 55.9 at 40%
+ C, neural-physical: 59.8 at 60%
+ C, neural-physical: 63.6 at 80%
+ D, tiered: 70.9 at 0%
+ D, tiered: 73.7 at 20%
+ D, tiered: 76.5 at 40%
+ D, tiered: 79.3 at 60%
+ D, tiered: 82.1 at 80%
+ B, GPU-first: 64.2 at 0%
+ B, GPU-first: 70.1 at 20%
+ B, GPU-first: 76 at 40%
+ B, GPU-first: 81.9 at 60%
+ B, GPU-first: 87.8 at 80%
+ Share of the weight on performance, GPU suitability and scalability

The crossover depends on the other weights. It falls to 30% when they follow the desktop set. Under the commercial set B leads at any speed weight, because D carries more code and more licences.

With 20,000 random weightings and up to one point of noise on each score, B wins 48% of the time, D 30%, A 22% and C never `[TESTED HERE]`.

### 11.4 What to take from this

- **D is a choice of scope, not a clear winner.** It is recommended because the brief asks for film and real time from one asset. For a real-time product alone, B is the better plan.
- **D’s real-time tiers are B with better shading.** Building B first therefore wastes nothing.
- **C is not ready.** It has no hair contact, and its capture and motion parts cannot be licensed or obtained today. Its capture stage is the part worth adding later.

All four totals are `[INFERRED]`. None of these designs has been built or tested as a whole.

## 12. Definitive recommended architecture

Author one groom, solve its rest shape once, and simulate as many strands as the target allows. Fill in the other strands from guide forces, then shade them with the best fibre model the budget permits. This is design D, built in the order B first, film second.

Everything in this section is a recommendation `[INFERRED]` unless a label says otherwise.

### 12.1 What was chosen and why

| Subsystem | Selected | Alternatives | Why it wins | Main limit |
| --- | --- | --- | --- | --- |
| Groom | Artist or procedural strands with clump IDs | SAFE-Hair, DiffLocks, video capture | Covers every hair type and has a clean licence | Artist time |
| Rest shape | Sag-free solve on the guides | Simulate until it settles | Groom holds still from the first frame | About 32,000 vertices; clashes with interpolation |
| Film simulation | Discrete Elastic Rods, ADMM on the GPU | DER with Newton, Stable Cosserat Rods | Friction on every contact at 100,000 strands | No public code |
| Real-time simulation | Stable Cosserat Rods | PBD, XPBD, augmented mass-spring | Best stability for its cost, with twist | One bending stiffness; needs soft stretch |
| Film contact | Coulomb projection, continuous detection when needed | Barrier contact, particle grid | Passes the stick-slip test | Some intersections slip through |
| Real-time contact | Coulomb on 4 to 6 nearest guide contacts, density grid for the rest | Grid alone, penalty forces | Clumps can hold and then slip | Cost unproven |
| Other strands | Force-based interpolation from three guides | Linear blend, neural | Every strand keeps its own curl | No contact between them |
| Level of detail | Drop strands in shuffled order and widen the rest | Cards, thick strands | Continuous, no popping | Coily hair at a distance |
| Fibre model | Huang 2022 for film; far-field Gaussian elsewhere | Chiang 2016, analytic lobes | Ellipses up close, low noise at a distance | Far-field claim is the vendor’s |
| Light between fibres | Path tracing; dual scattering; baked visibility | Learned scattering, volumes | Matches cost to target | Curly blond hair in side light |
| Visibility | Software rasterizer, three 32-bit layers | Hardware lines, ray tracing | Works in WGSL; proven on consoles | Three layers only |

### 12.2 How the parts connect

| Subsystem | Depends on | Receives | Sends | Cost | Fallback |
| --- | --- | --- | --- | --- | --- |
| Groom | None | Reference photos, scans | Strands, IDs, fibre data | Days of artist time | Capture as a first draft |
| Rest shape | Groom, head field | Guides at rest | Rest lengths, curvature, twist | 43 to 606 s for 256 to 1,024 strands `[EXPERIMENTAL: Hsu 2023]` | Settle by simulation and store |
| Film simulation | Rest shape, contact | Head motion, wind | Vertices and frames per film frame | 3.5 s per frame at 47,100 strands, 40 iterations `[EXPERIMENTAL: Daviet 2023]` | Stable Cosserat Rods, high resolution |
| Real-time simulation | Rest shape, contact | Head motion, wind | Guide vertices, frames, forces | 0.07 to 0.11 ms for 4,096 guides without contact, estimated | PBD with shape constraints |
| Contact | Neighbour search, head field | Guide positions and velocities | Corrected positions, stick anchors | Budget 1 ms, unproven | Density grid only |
| Interpolation | Guide forces, own rest shape | Guide state, weights | Rendered vertices, frames | 0.35 ms for 106,686 strands on an RTX 4090 `[EXPERIMENTAL: Hsu 2024]` | Linear blend for short straight hair |
| Level of detail | Interpolation, camera | Screen size per clump | Strand count, width scale | Under 1% `[EXPERIMENTAL: Huang 2025]` for a related scheme | Fixed count per distance |
| Visibility | Rendered vertices | Strands, widths | Segment, depth, coverage per pixel | 0.45 to 0.61 ms on consoles `[EXPERIMENTAL: Kulikov 2025]` | Hardware rasterizer |
| Shading | Frames, pigment, visibility | Segment and light list | Colour | 0.26 to 0.62 ms on consoles with baked visibility `[EXPERIMENTAL: Kulikov 2025]` | Analytic lobes |

### 12.3 Where the parts pull against each other

- **Guides against interpolation.** Interpolated strands inherit guide forces, so a guide that flips or tunnels ruins its whole clump. Spend contact accuracy on guides.
- **Exact against approximate contact.** Let the grid act on slow, bulk motion and the Coulomb contacts on pairs. Fade the grid force near stored contacts, or both will push the same strands.
- **Curl against stability.** Stiff twist needs small steps. Raise substeps before adding iterations, and never shorten a strand by moving vertices after the solve.
- **Simulation against render resolution.** Curls set the vertex count. Simulate the coil’s axis when a turn has fewer than 8 vertices, and rebuild the coil at render time.
- **Captured geometry against simulation.** Networks output shapes, not valid mechanical states. Pass the six checks in Section 4.3 before solving the rest shape.
- **Multiple scattering against frame time.** Choose the method by hair colour first. Black hair needs none of the expensive ones.
- **Offline against playback.** Film results can be cached and played back in real time through the interpolation stage: store guide forces, not rendered vertices.

### 12.4 The thirteen questions

| Question | Supported by research | Recommendation | Unresolved |
| --- | --- | --- | --- |
| 1. Mechanical model | Rods with rest curvature and twist match three physical master curves `[EXPERIMENTAL: Romero, Daviet]`; curls collapse without twist `[TESTED HERE]` | Discrete Elastic Rods with stiffness per axis for film; Cosserat rods in real time | How visible one stiffness is on moving coily hair |
| 2. Solver | ADMM handles 128,000 strands with friction `[EXPERIMENTAL: Daviet]`; Stable Cosserat Rods needs 4 iterations where XPBD needs over 1,000 `[EXPERIMENTAL: Hsu 2025]` | ADMM for film; Stable Cosserat Rods with 8 to 16 substeps; the direct solve once it passes GPU and contact tests | ADMM convergence; GPU cost of the direct solve |
| 3. Contact and friction | Among graphics methods only implicit Coulomb solvers reproduced stick-slip `[EXPERIMENTAL: Romero, Table 1]`; friction without memory creeps `[TESTED HERE]` | Coulomb everywhere for film; nearest guide contacts plus a density grid in real time | Whether viewers notice in a portrait |
| 4. Share simulated | 128 guides carried 30,000 to 107,000 strands `[EXPERIMENTAL: Hsu 2024]` | Film 30% to 100%; desktop about 4,000 guides, or 4%; browser about 512; phone about 128 | Guides needed for clumps to split naturally |
| 5. Remaining strands | Blended positions zigzag even with 2,048 guides `[EXPERIMENTAL: Hsu 2024]` | Rebuild each strand on the GPU from three guides of its own clump | Interpolated strands never touch each other |
| 6. Curl preservation | Twist stiffness, rest twist and 8 vertices per turn hold the length `[TESTED HERE]` | Meet that resolution, or simulate the coil axis; lock curls in phase in the groom | Coil-axis method untested on a head |
| 7. Interpolation method | Force-based costs 17% to 23% more than a linear blend `[EXPERIMENTAL: Hsu 2024, Table 1]` | Hsu 2024, with head collision inside the solve | Clash with sag-free rest shapes |
| 8. Fibre model | Ellipses fit measured fibres better than circles `[EXPERIMENTAL: Khungurn 2017]` | Huang 2022 for film, Chiang as fallback; far-field model elsewhere | Independent test of the far-field model |
| 9. Multiple scattering | 95% of the light takes 2 events in black hair, 8 in blond, 82 in white `[TESTED HERE]` | Path tracing with depth set by colour; dual scattering on desktop; baked visibility in the browser | Curly blond hair in side light |
| 10. Wave optics | Adds glints that ray models miss `[PAPER: Xia 2023, abstract]` | Film close-ups under lights smaller than 2°; nowhere else | Contrast estimate not checked by measurement |
| 11. Work on the GPU | A shipped game runs simulation to compositing in 1.6 to 2.4 ms on consoles `[EXPERIMENTAL: Kulikov 2025]` | Every per-frame stage; import, clustering and rest shapes offline | Contact cost on phones |
| 12. Neural methods | Good at capture from one photo `[EXPERIMENTAL: SAFE-Hair]`; fast at motion, without contact `[EXPERIMENTAL: Neuroll]` | Capture once licensed, antialiasing, denoising; not contact or hero motion | Coily hair; licences |
| 13. One design, three targets | No published system covering all three was found `[UNKNOWN]` | Same groom, IDs and fibre data; vary guides, contact and light transport | Whether the tiers move alike |

### 12.5 Challenges to this design

Each major choice was argued against with the strongest evidence available. None of the speed advantages cited were measured on the same machine and scene, except in test T1.

| Choice | Strongest competitor | Strongest evidence against the choice | Weakest assumption | After review |
| --- | --- | --- | --- | --- |
| DER with ADMM for film | Stable Cosserat Rods, 1.4 points behind | No public code; no convergence guarantee | Friction on every contact is worth its cost | Keep, but first test Coulomb contact on the cheaper solver |
| Stable Cosserat Rods in real time | PBD on all strands, 0.29 to 0.49 ms in a shipped game | Its hair timing leaves out collisions and allows large stretch | Contact fits in 1 ms | Keep for long and curly hair; use PBD for short hair and crowds |
| Friction on nearest guides | Density grid alone | Collisions made one rod solver about 80 times slower per vertex, in a different scene | Six contacts per segment are enough | Ship the grid first; add friction behind a switch and test it on viewers |
| Force-based interpolation | More guides with a linear blend | Clashes with sag-free rest shapes | Three guides from one clump suffice | Keep; best supported choice in the design |
| Sag-free rest shape | Settling by simulation | Authors report extra stiffening is sometimes unavoidable | The groom shows hair at rest under gravity | Keep for styled hair; settle simple grooms |
| Far-field fibre model | Near-field Chiang | Quality claim comes from its vendor; licence texts differ | Strands stay thinner than a pixel | Keep behind an interface; Chiang can replace it |
| Dual scattering on desktop | Baked visibility; path tracing on the newest GPUs | 10.3 ms close up on an RTX 3090 in the published version | It can be made several times cheaper | Start with baked visibility; add dual scattering for light hair |
| Artist groom | SAFE-Hair, one image | Days against seconds | Commercial use matters | Keep until a licence allows capture |
| One tiered design | GPU-first design B | B wins 48% of random weightings, D 30% | Film and real time share one asset | Build B first; add film only if needed |

**Elegant but not yet practical:** neural integrators, wave-optics glints, super-helices, one grid for all contact. **Practical though inelegant:** PBD with shape constraints, baked visibility, strand dropping with widening.

## 13. Offline, desktop and WebGPU configurations

The three targets read the same strand asset and share the interpolation and shading interfaces. They differ in guide count, contact and light transport. All settings are starting points `[INFERRED]`.

### 13.1 Settings

| Setting | Offline film | Desktop real-time | Browser on a computer | Phone |
| --- | --- | --- | --- | --- |
| Strands simulated | 30,000 to 120,000 | 4,096 guides | 512 guides | 128 guides, or baked motion |
| Vertices per simulated strand | 32 to 64, more for coils | 32 | 32 | 16 |
| Strands rendered | 100,000 to 150,000 | 110,000 | 30,000 | 6,000 |
| Vertices per rendered strand | 64 to 128 | 20 | 16 | 12 |
| Solver | DER, ADMM | Stable Cosserat Rods | Stable Cosserat Rods | Stable Cosserat Rods |
| Steps | 8 per 24 fps frame | 8 to 16 per 60 Hz frame | 4 to 8 per 60 Hz frame | 4 per 30 Hz frame |
| Iterations per step | 40 | 1 or 2 | 1 | 1 |
| Contact | Coulomb on all, continuous detection in fast shots | Coulomb on 4 to 6 nearest, 64³ grid | 48³ grid, head field | Head field, 32³ grid if it fits |
| Fibre model | Huang 2022, elliptical | Far-field Gaussian | Far-field Gaussian | Analytic lobes |
| Light between fibres | Path traced, depth by colour | Baked for dark hair, dual scattering for light | Baked | Baked |
| Wave optics | Under lights smaller than 2° | Optional noise on the R lobe | None | None |
| Antialiasing | 256 or more samples per pixel | Three coverage layers, temporal filter | Three coverage layers | One to three layers |

Raise vertex counts for curls by the rule in Section 3.2: at least 8 per turn, or simulate the coil axis.

### 13.2 What each target loses against film

| Quality | Desktop | Browser on a computer | Phone |
| --- | --- | --- | --- |
| Strand count | None | About 75% fewer, widened to keep density | About 95% fewer |
| Friction | Only between nearby guides | None between strands; held styles relax | None |
| Clump splitting | Limited by guide spacing | Rare | None |
| Curls | One stiffness, so flat coily fibres bend slightly wrong | Coils under 1 cm need the coil-axis method | Curl shape baked into the strand |
| Highlight detail | No change as the fibre turns | Same loss | Also no energy balance |
| Blond and white hair | Approximate, weak in side light | Right only near the rest pose | Coarse |
| Glints | Imitated or absent | Absent | Absent |
| Baby hair and flyaways | Kept | Thinned | Painted or absent |

The browser version still shows inertia, settling, curl bounce and correct strand width. Those are the cues ranked highest for motion in Section 3.1.

### 13.3 Adapting inside a target

1. Drop rendered strands first and widen the rest.
2. Then cut substeps, down to 4 per 60 Hz frame.
3. Then cut contact slots per segment.
4. Never drop twist, because curls change length at once.
5. Let guides sleep when the head is still, and wake them on head acceleration before the hair visibly lags.

### 13.4 Fitting WebGPU

- **Pack the state.** A compute stage is only guaranteed 8 storage buffers. The WGSL prototype uses 4 and one uniform `[CODE CHECKED]`.
- **Use 32-bit visibility.** The console system packs a 22-bit segment ID and 10-bit depth into 32 bits `[PAPER: Kulikov 2025]`. That covers 4.2 million segments and needs no 64-bit atomics.
- **Splat density with integers.** WGSL atomics have no floating-point add, so use fixed point.
- **Expect full simulation to be possible for modest grooms.** One open [WebGPU demo](https://github.com/Scthe/frostbitten-hair-webgpu) simulates all of its 11,400 strands and draws the frame in under 10 ms on an RTX 3060 `[EXPERIMENTAL: project README]`.
- **The strand solver ports cleanly.** The direct variant gave the same resting shapes and curl lengths in WGSL as in 64-bit C `[TESTED HERE]`.

## 14. Performance and memory budgets

Plan for 5 ms of GPU time and about 150 MB for hair on a high-end desktop. Contact is the line most likely to break that budget. Targets and measurements are kept in separate tables below.

### 14.1 Proposed targets

Nothing in this table has been measured `[INFERRED]`.

| Budget | Offline film | Desktop, RTX 4090 class | Browser, RTX 3060 class | Recent phone |
| --- | --- | --- | --- | --- |
| Rendered strands | 120,000 | 110,000 | 30,000 | 6,000 |
| Guides or simulated strands | 30,000 to 120,000 | 4,096 | 512 | 128 |
| Vertices per simulated strand | 32 to 64 | 32 | 32 | 16 |
| Simulation rate | 192 Hz | 480 Hz | 240 Hz | 120 Hz |
| Render rate | 24 fps | 60 fps | 60 fps | 30 fps |
| Strand solve | Included below | 0.2 ms | 0.1 ms | 0.3 ms |
| Contact and grid | Included below | 1.0 ms | 0.4 ms | 0.7 ms |
| Total simulation | 30 to 60 s | 1.2 ms | 0.5 ms | 1.0 ms |
| Interpolation | Under 1 s | 0.5 ms | 0.5 ms | 0.5 ms |
| Visibility | Included below | 0.8 ms | 1.0 ms | 1.5 ms |
| Shading and compositing | About 12 min | 2.5 ms | 2.0 ms | 2.0 ms |
| **Total for hair** | **About 13 min per frame** | **5 ms of 16.7** | **4 ms of 16.7** | **5 ms of 33.3** |
| GPU memory | 10 to 20 GB | 152 MB | 58 MB | 15 MB |

### 14.2 What the targets rest on

| Target | Closest measurement | Distance between them |
| --- | --- | --- |
| Desktop strand solve, 0.2 ms | 1.46 million vertices, 34 steps of 8 iterations in 7.0 ms, RTX 3090 `[EXPERIMENTAL: Hsu 2025]` | Scales to 0.07 to 0.11 ms. That scene has no contact |
| Desktop contact, 1.0 ms | 65,065 vertices, 336 iterations with collisions in 32 ms, RTX 3090 `[EXPERIMENTAL: Hsu 2025]` | Same cost per vertex gives 1.5 ms, so the target is not yet met |
| Interpolation, 0.5 ms | 1.7 million vertices in 0.35 ms, RTX 4090 `[EXPERIMENTAL: Hsu 2024]` | Scales to 0.45 ms for 2.2 million vertices |
| Visibility, 0.8 ms | 0.45 to 0.61 ms on consoles, up to 2 million segments `[EXPERIMENTAL: Kulikov 2025]` | Similar load |
| Shading, 2.5 ms | 0.69 to 1.02 ms on consoles with baked visibility; 10.3 ms close up with dual scattering, RTX 3090 `[EXPERIMENTAL: Kulikov 2025; Huang 2025]` | Fits with baked visibility. Dual scattering must become about 3 times cheaper |
| Browser total, 4 ms | Under 10 ms for a full frame, 182,400 simulated vertices, RTX 3060 `[EXPERIMENTAL: WebGPU demo]` | Fewer simulated vertices here, more rendered ones |
| Phone total, 5 ms | None found `[UNKNOWN]` | Unsupported; treat as a goal |
| Film simulation, 30 to 60 s | 3.5 s at 47,100 strands and 6.8 s at 128,000, with 40 iterations per frame `[EXPERIMENTAL: Daviet 2023]` | Eight times the iterations gives at most 28 to 54 s |
| Film render, 12 min | 6 min for 1,024 samples at 1024 × 1024, 32-core CPU `[EXPERIMENTAL: Huang 2025]` | Scaled to 4K at 256 samples |

If contact misses its target, halve the guides to 2,048 before cutting substeps. Building the neighbour list once per frame should also bring it down, but that saving is untested.

### 14.3 Where the memory goes

| Buffer | Desktop | Browser on a computer | Phone |
| --- | --- | --- | --- |
| Guide state | 12 MB | 2 MB | Under 1 MB |
| Rest data of rendered strands | 25 MB | 5 MB | 1 MB |
| Guide weights | 17 MB | 4 MB | 1 MB |
| Rendered positions, this frame and last | 33 MB | 6 MB | 1 MB |
| Density and velocity grid | 4 MB | 2 MB | Under 1 MB |
| Visibility and shading buffers | 60 MB | 40 MB | 12 MB |
| **Total** | **152 MB** | **58 MB** | **15 MB** |

Sizes follow the layouts in Section 7.3 `[TESTED HERE]`, arithmetic only; the visibility and shading row is an allowance. For comparison, the console system uses 131 MB on its low setting `[EXPERIMENTAL: Kulikov 2025]`, and Daviet’s 128,000-strand scene needs 9.8 GB `[EXPERIMENTAL: Table 1]`.

## 15. Architecture and data-flow diagrams

One asset feeds every target, and the targets share interpolation, level of detail and visibility. The first diagram shows what each target runs. The second gives the full data flow as text you can version.

### 15.1 System by target

*Diagram: One groom feeds three targets; the solver, contact and lighting change (System architecture by target; proposed design, not yet built)*

+ Blue parts are shared by several targets. Read each column from top to bottom.
+ Once per character, before run time
  + References · photos, scans
  + Capture · optional draft
  + Groom · strands, clumps
  + Checks · roots, curls
  + Rest shape · sag-free solve
+ Strand asset · IDs, guides, weights, rest curvature and twist, cross-section, pigment, baked visibility (blue)
+ Offline film · 24 fps frames · target about 13 min each
+ Desktop real-time · 60 fps · target 5 ms for hair
+ Browser and phone · 30 to 60 fps · target 4 to 5 ms for hair
+ Simulate
  + every substep
  + Elastic rods, ADMM
  + 30,000 to 120,000 strands
  + Stable Cosserat Rods
  + 4,096 guides
  + Stable Cosserat Rods
  + 128 to 512 guides
+ Contact, friction
  + every substep
  + Coulomb on every contact
  + continuous when fast
  + Coulomb on nearest six
  + density grid for the rest
  + Density grid
  + head shape
+ Level of detail · every frame · All strands
  + Drop strands, widen the rest · same shuffled order on every device (blue)
+ Interpolate · every frame
  + Force-based interpolation · each strand rebuilt from three guides and its own rest shape (blue)
+ Visibility · every frame · Path-traced curves · 256 or more samples
  + Software rasterizer · up to three ordered 32-bit layers (blue)
+ Fibre model
  + every segment
  + Huang 2022
  + elliptical, rough cuticle
  + Far-field Gaussian
  + less noise
  + Far-field or analytic
  + by device
+ Between fibres
  + every segment
  + Path traced
  + depth by hair colour
  + Dual scattering
  + baked for dark hair
  + Baked visibility
  + right near the rest pose
+ Wave optics
  + close-ups only
  + Glint noise
  + lights smaller than 2°
  + Optional noise
  + on the first highlight
  + None
+ Output
+ References → Capture
+ Capture → Groom
+ Groom → Checks
+ Checks → Rest shape
+ References → Groom: or author directly
+ Rest shape → Strand asset
+ Strand asset → Offline film
+ Strand asset → Desktop real-time
+ Strand asset → Browser and phone

### 15.2 Complete data flow

```mermaid
flowchart TB
  subgraph once["Once per character"]
    IN["Photos, video, scans"] --> REC["Capture, optional"]
    IN --> GR["Artist or procedural groom"]
    REC --> GR
    GR --> CHK["Checks: roots, penetration, vertices per turn"]
    CHK --> SAG["Sag-free rest shape"]
    CHK --> BAKE["Baked visibility"]
    SAG --> AST[("Strand asset")]
    BAKE --> AST
  end
  subgraph frame["Every frame"]
    HEAD["Head motion, colliders, wind"] --> SIM["Strand solver"]
    SIM --> CON["Contact and friction"]
    CON -->|"next substep"| SIM
    CON --> LOD["Dynamic level of detail"]
    LOD --> INT["Force-based interpolation"]
    INT -->|"vertices, twist frames"| VIS["Visibility"]
    VIS --> FIB["Fibre model"]
    FIB --> MS["Light between fibres"]
    MS --> WAVE["Wave-optics glints, film close-ups"]
    MS --> OUT["Composite and antialias"]
    WAVE --> OUT
  end
  AST -->|"rest curvature, twist"| SIM
  AST -->|"rest shape, weights"| INT
  AST -->|"cross-section, pigment"| FIB
  MEAS["Measurements and film tier"] -.->|"validate"| SIM
  MEAS -.->|"validate"| FIB
```

### 15.3 One desktop frame, pass by pass

| Pass | Reads | Writes | Runs |
| --- | --- | --- | --- |
| 1. Upload | Head transform, colliders, wind | Uniforms | Once |
| 2. Neighbour search | Guide positions | Contact slots | Once |
| 3. Predict | Guide state | Predicted positions | Every substep |
| 4. Density grid | Predicted positions, velocities | Density, grid velocity | Every substep |
| 5. Strand solve | Predictions, rest shape, contact targets | Positions, frames | Every substep |
| 6. Coulomb projection | Positions, contact slots | Contact targets, stick anchors | Every substep |
| 7. Level of detail | Clump bounds, camera | Strand counts, widths | Once |
| 8. Interpolation | Guide forces, weights, rest data | Rendered vertices, frames | Once |
| 9. Visibility | Rendered vertices | Three layers per pixel | Once |
| 10. Shading | Layers, frames, pigment, lights | Colour per segment | Once |
| 11. Composite | Colour, coverage, last frame | Image | Once |

**Synchronisation.** Place one storage barrier after each pass; strands within a pass never wait for each other, except in passes 4 and 6. Simulate in head-local space and apply the head transform in pass 8. If simulation moves to an asynchronous queue, hair lags the head by one frame, 16.7 ms at 60 fps, which is easy to see on a fast head turn `[INFERRED]`.

## 16. Validation and benchmark framework

Test the physics against curves with known answers before judging any image. The direct-solve prototype has passed the droop, stretch, damping and curl tests on single strands. No contact, optical bench, dynamic or perceptual test has been run.

Pass limits are proposals `[INFERRED]`. Results marked `[TESTED HERE]` are described in Section 20.

### 16.1 Mechanical tests

| Test | Set-up | Pass if | Status |
| --- | --- | --- | --- |
| Cantilever droop | Clamped strand under gravity, Γ from 0.1 to 500 | Tip within 2% of the elastica | Direct variant within 0.5% at 10 and 30 cm `[TESTED HERE]`; other Γ not run |
| Stretch | 30 cm strand hanging | Length within 0.5% | Direct variant 0.05%, passes; Stable Cosserat Rods 3.3%, fails `[TESTED HERE]` |
| Bend-twist | Naturally curved strand; raise its weight until it leaves the plane | Flip at Γ¹ᐟ³/φ of 0.62, within 5% | Reference solver flips between 0.60 and 0.64 `[TESTED HERE]`; real-time solvers not run |
| Oscillation | Small swing of a clamped strand | Frequency within 3% | Swing shape tested in T1; frequency not extracted |
| Damping | Same, no added damping | Decay within 20% of ω²h/2 | Passes for steps of 1/960 s and longer `[TESTED HERE]` |
| Curl preservation | Hanging helices, 0.2 to 8 cm wide | Length within 2% of fibre length | Passes for 0.5 and 1 cm curls at 8 vertices per turn; a 2.5 cm curl needs 12 `[TESTED HERE]` |
| Stick-slip | Strand pressed on a sliding plate | Threshold curve within 5% of [Romero 2021](https://doi.org/10.1145/3450626.3459931) | Not run |
| Friction hold | Contact loaded to half its limit for 60 s | Slides less than one fibre width | Passes for exact Coulomb in a one-contact model, fails for per-step friction `[TESTED HERE]` |
| Strand collision | Two strands crossing at 1, 3 and 10 m/s | No missed contact with continuous detection | Not run |
| Clump preservation | Lock of 200 strands, shaken, then still | Width within 5% after 10 s | Not run |

### 16.2 Optical tests

| Test | Set-up | Pass if |
| --- | --- | --- |
| Single fibre | Goniometer, straight to coily fibres, three inclinations | Highlight peaks within 1°, energy per lobe within 5% |
| White furnace | Uniform light, no pigment | All light returned, within 1%. The pbrt fibre model returned 100.0% in T6 `[TESTED HERE]` |
| Tress photography | Hanging tress, known lights, with and without polariser | FLIP under 0.1 against a path-traced match |
| Hair colours | Black, brown, red, blond, grey and white tresses | Colour difference (ΔE2000) under 3 |
| Fibre diameter | Fine, average and thick fibres at equal pigment | Colour shifts in the right direction, within 20% |
| Light size | Sources of 1, 4, 20 and 60 cm | Highlight width within 10%; glint contrast follows Section 9.3 |

### 16.3 Dynamic tests

Record marked locks at 240 frames per second or more with two cameras and a head tracker. Drive the simulation with the tracked head motion.

| Motion | Protocol | What it reveals |
| --- | --- | --- |
| Head rotation | ±45° at 0.5, 1 and 2 Hz | Amplitude and lag |
| Nodding | ±20° at 1 Hz | Fringe motion, collisions with the face |
| Sudden stop | 180° per second to rest in 0.1 s | Settling time, damping ratio |
| Walking | Treadmill at 1.4 m/s | Bounce of curls and long hair |
| Talking and blinking | Recorded speech, close-up | Jitter at the hairline |
| Fast turn | 360° per second | Missed collisions, clump splitting |
| Standing still | 60 s | Drift of a held hairstyle |

| Metric | Definition | Target |
| --- | --- | --- |
| Frequency response | Lock tip motion divided by head motion, per frequency | Peak within 10% |
| Damping ratio | Fit to the decay after a sudden stop | Within 20% |
| Motion amplitude | Peak tip displacement | Within 15% |
| Settling time | Until motion falls below 5% of its peak | Within 20% |
| Curl deformation | Change in coil length during motion | Within 10% |
| Clump preservation | Change in lock width before and after | Within 10% |
| Contact stability | RMS tip speed after 10 s at rest | Under 0.1 mm/s |

### 16.4 Perceptual study

Use blind paired comparisons and ask one question at a time: which clip looks more like real hair?

- **Clips:** real footage, each target of this design, a commercial hair system, a path-traced reference, and a simplified version without friction or multiple scattering.
- **Coverage:** straight, wavy, curly and coily hair; black, brown and blond; still, talking, nodding and fast turn; portrait and close-up.
- **Questions:** silhouette, hairline, highlights, motion, volume and overall realism, each judged separately.
- **Viewers:** include people who have the hair type shown. They will notice errors that others miss `[INFERRED]`.
- **Size:** to detect a preference of 60 to 40, collect 194 judgements per comparison; 65 to 35 needs 85 `[TESTED HERE]`, 80% power at the 5% level.
- **Analysis:** mixed-effects logistic model with viewer and clip as random effects, corrected for six questions.

Four comparisons decide open choices in this design: guide friction on or off, one or two bending stiffnesses on coily hair, dual scattering or baked visibility, and force-based or linear interpolation.

### 16.5 Benchmark rules

1. Report error together with time. Speed at unknown accuracy is not a result.
2. Run every method on the same four grooms, head motion, GPU and driver.
3. State strands, vertices per strand, time step, iterations, contact model and memory, as in Section 20.
4. Give the median and the 99th percentile frame, with collisions on.

## 17. Implementation roadmap

Start simulation and fibre rendering at the same time, and treat contact in phase 3 as the main risk. A real-time product is complete after phase 6; capture (phase 7) and the film solver can follow later.

*Diagram: Simulation and rendering start in parallel; contact is the gate most likely to slip (Implementation roadmap; eight phases with exit tests)*

+ Eight phases, each with the test that ends it. No durations are implied.
+ Simulation
+ Capture
+ Rendering
+ 1 Minimal strand simulation · Rest shape within 2%
+ 2 Guides and interpolation · Groom still for 60 s, no zigzags
+ 3 Collision and friction · Stick-slip curve within 5%
+ 7 Capture and neural help · Licence cleared, six checks pass
+ 4 Fibre rendering · Energy kept within 1%
+ 5 Scattering and optics · FLIP under 0.1 to path tracing
+ 6 GPU tuning and release · 5 ms on desktop, 4 ms in browser
+ 8 Validation and hardening · Blind test against real footage
+ 1 Minimal strand simulation → 2 Guides and interpolation
+ 2 Guides and interpolation → 3 Collision and friction
+ 3 Collision and friction → 6 GPU tuning and release
+ 2 Guides and interpolation → 7 Capture and neural help
+ 7 Capture and neural help → 6 GPU tuning and release
+ 4 Fibre rendering → 5 Scattering and optics
+ 5 Scattering and optics → 6 GPU tuning and release
+ 6 GPU tuning and release → 8 Validation and hardening

| Phase | Algorithms | Needs | Deliverables | Main risk | Done when |
| --- | --- | --- | --- | --- | --- |
| 1. Minimal strand simulation | Stable Cosserat Rods from the MIT code, then the direct strand solve; head-local 32-bit state; rod damping | Nothing | Solver in C and WGSL, tests T1 to T5 as a suite | Looks right but rests wrong | Rest shape within 2%, length within 0.5%, curls within 2% |
| 2. Guides and interpolation | Clump-aware guide choice, force-based interpolation, sag-free rest shape, head distance field | 1 | Groom importer, asset format, full head from guides | Rest shapes clash with interpolation | Groom still for 60 s; no zigzags on a curly head |
| 3. Collision and friction | Grid search, fixed contact slots, Coulomb projection, density grid, optional continuous detection | 2 | Contact module with a grid-only switch | Costs more than 1 ms; grid and contacts fight | Stick-slip within 5%; drift under 1 mm in 60 s |
| 4. Fibre rendering | Software rasterizer, strand widening, far-field model; Huang 2022 in an offline renderer | Any static groom | Viewer with light presets | Shimmer on thin strands | Energy within 1%; steady image under slow camera moves |
| 5. Multiple scattering and optics | Baked visibility, dual scattering, path-traced reference, optional glints | 4 | Lighting module per target, tress colour set | Blond curls in side light | FLIP under 0.1 against path tracing |
| 6. GPU optimization and deployment | Buffer packing, indirect dispatch, WGSL port, quality governor | 3, 5 | Desktop and browser builds, profiler traces | Driver differences, no subgroups | 5 ms on desktop and 4 ms in the browser on the reference GPUs |
| 7. Neural reconstruction and acceleration | Licensed single-image capture, automatic asset checks, neural antialiasing | 2 | Photo to checked draft groom | Licences; invented interior | Legal clearance; six checks pass on 95% of test photos |
| 8. Validation and hardening | Blind tests, high-speed video, regression suite | 6 | Report, data, automated checks | Study too small to decide | 194 judgements per comparison; 24 hours without a crash |
| Optional: film solver | DER with ADMM and cyclic reduction in CUDA; path tracing | 3, 5 | Film solver, cache of guide forces | No reference code exists | Matches the three physical curves; agrees with the real-time solver on one groom |

**First decision point: the end of phase 3.** If Coulomb contact misses its budget, ship the density grid, and use the first perceptual comparison in Section 16.4 to decide whether to keep working on friction.

Targets and limits in the table are `[INFERRED]`.

## 18. Research gaps and future opportunities

The largest gap is evidence about people: no study found ranks which hair errors viewers notice. Until one exists, spending on friction, wave optics or anisotropic bending is a bet.

| Gap | Why it matters | What would close it |
| --- | --- | --- |
| No perceptual ranking of hair errors `[UNKNOWN]` | Budgets are set by guesswork | The study in Section 16.4 |
| Large bundles of touching fibres are not validated `[PAPER: Romero 2021; Daviet 2023, Section 6.1]` | Volume and settling rest on it | Compression and sliding tests on real tresses |
| No measured dynamics of coily hair found `[UNKNOWN]` | Coily hair is tuned by eye | High-speed capture with several donors per hair type |
| Fibre geometry data covers few people `[EXPERIMENTAL: Berg 2025, three donors]` | Defaults may misrepresent whole groups | Larger open data set of cross-sections, twist and stiffness |
| Sag-free rest shapes clash with force-based interpolation `[PAPER: Hsu 2024]` | Grooms may drift from their authored look | Interpolate the change in force from rest, not the force itself `[INFERRED]` |
| Friction in fast closed-form rod solvers | Held styles creep or slide | Coulomb projection joined to a direct strand solve `[INFERRED]` |
| Interpolated strands never collide with each other | Clumps pass through one another | Density-aware interpolation |
| Curly light hair in side light | Both real-time methods are biased `[PAPER: Huang 2025]` | Cheap directional correction, or path tracing on new hardware |
| Glint contrast is only estimated | Wave optics may be over- or undersold | Photographs of single fibres under lights of known size |
| Capture code is not licensed for products | Automation stops at research | Commercial data set and weights |
| Captured hair has no mechanical parameters | Every capture needs hand tuning | Fit stiffness and damping from video |
| Hair products, moisture, two-way air coupling `[PAPER: Daviet 2023, Section 6.1]` | Styled and wet hair look wrong | Adhesion and drag models tied to clumps |
| No shared benchmark | Speed claims cannot be compared | Common grooms, motions and error measures |

Three ideas from this work are cheap to test first:

1. **Direct solve per strand inside a closed-form rod solver.** Single strands suggest 7 to 20 times less work at equal error `[TESTED HERE]`. The open question is contact.
2. **Simulating the axis of a coil as a spring.** The spring formula already predicts resting length `[TESTED HERE]`. The open question is motion.
3. **Interpolating the change in guide force from rest.** It would remove the conflict between the two best tools in Section 5.6. It is untested.

## 19. Complete bibliography

Eight papers were read in full and one in most sections. The rest were read in part, through a page extract, as an abstract or as code. Each entry ends with its reading status. Where no code is listed, none was found or it was not looked for.

| Status | Meaning |
| --- | --- |
| Full | Whole text read |
| Part | Named sections or excerpts read |
| Extract | Read through a page-extraction tool, not the raw text |
| Abstract | Abstract, search excerpt or project page only |
| Code | Source code or its documentation read |
| Cited | Known only through another source listed here |

DOIs marked with † come from general knowledge and were not checked against a source.

### 19.1 Mechanics, contact and simulation

- **Daviet 2023.** G. Daviet. *Interactive Hair Simulation on the GPU using ADMM.* SIGGRAPH 2023 Conference Proceedings, the attached PDF. [10.1145/3588432.3591551](https://doi.org/10.1145/3588432.3591551). No public code found. Full.
- **Hsu 2025.** J. Hsu, T. Wang, K. Wu, C. Yuksel. *Stable Cosserat Rods.* SIGGRAPH 2025 Conference Papers. [10.1145/3721238.3730618](https://doi.org/10.1145/3721238.3730618). Code: [CPU version, MIT](https://github.com/jerry060599/StableCosseratRods); [YarnBall for CUDA, GPL-3.0](https://github.com/jerry060599/YarnBall). Full, Code.
- **Hsu 2024.** J. Hsu, T. Wang, Z. Pan, X. Gao, C. Yuksel, K. Wu. *Real-Time Physically Guided Hair Interpolation.* ACM TOG 43(4), Article 95, 2024. [10.1145/3658176](https://doi.org/10.1145/3658176). Full.
- **Hsu 2023.** J. Hsu, T. Wang, Z. Pan, X. Gao, C. Yuksel, K. Wu. *Sag-Free Initialization for Strand-Based Hybrid Hair Simulation.* ACM TOG 42(4), Article 74, 2023. [10.1145/3592143](https://doi.org/10.1145/3592143). Extract.
- **Romero 2021.** V. Romero, M. Ly, A. H. Rasheed, R. Charrondière, A. Lazarus, S. Neukirch, F. Bertails-Descoubes. *Physical validation of simulators in Computer Graphics: A new framework dedicated to slender elastic structures and frictional contact.* ACM TOG 40(4), Article 66, 2021. [10.1145/3450626.3459931](https://doi.org/10.1145/3450626.3459931). Part: Sections 4 and 6 to 9.
- **Zhai 2023.** X. Zhai, E. Schweickart, N. Ilinov, J. Wretborn, A. Stomakhin, J. Homer, J. Haryono, J. Butler. *Avatar: The Way of Hair, Cloth, and Coupled Simulation.* SIGGRAPH 2023 Talks. [10.1145/3587421.3595408](https://doi.org/10.1145/3587421.3595408). It describes a production workflow, not a solver. Full.
- **Zhai 2025.** X. Zhai, E. Schweickart, J. Haryono, N. Ilinov, A. Merlo. *Stabilizing Impossible Collisions with Loki.* SIGGRAPH 2025 Talks. [10.1145/3721239.3734080](https://doi.org/10.1145/3721239.3734080). Full.
- **Lesser 2022.** S. Lesser, A. Stomakhin, G. Daviet, J. Wretborn, J. Edholm, N.-H. Lee, E. Schweickart, X. Zhai, S. Flynn, A. Moffat. *Loki: A Unified Multiphysics Simulation Framework for Production.* ACM TOG 41(4), Article 50, 2022. [10.1145/3528223.3530058](https://doi.org/10.1145/3528223.3530058). Abstract.
- **Neuroll, Lin 2026.** G. W.-C. Lin, J. J.-E. Lee, Y. J. Chen, E. Larionov, T. Stuyck. *Neuroll: Real-Time Neural Strand-Based Hair Simulation via Simulator-in-the-Loop Unrolling.* Preprint, 2026. [arXiv 2610.04689](https://arxiv.org/abs/2610.04689). Extract.
- **Bergou 2008.** M. Bergou, M. Wardetzky, S. Robinson, B. Audoly, E. Grinspun. *Discrete Elastic Rods.* ACM TOG 27(3), 2008. [10.1145/1360612.1360662](https://doi.org/10.1145/1360612.1360662). Code: [libWetHair, MPL-2.0](https://github.com/nepluno/libWetHair), includes a DER solver. Abstract.
- **Bergou 2010.** M. Bergou, B. Audoly, E. Vouga, M. Wardetzky, E. Grinspun. *Discrete Viscous Threads.* ACM TOG 29(4), Article 116, 2010. Cited.
- **Kaufman 2014.** D. Kaufman, R. Tamstorf, B. Smith, J.-M. Aubry, E. Grinspun. *Adaptive Nonlinearity for Collisions in Complex Rod Assemblies.* ACM TOG 33(4), Article 123, 2014. [10.1145/2601097.2601100](https://doi.org/10.1145/2601097.2601100) †. Abstract.
- **Daviet 2020.** G. Daviet. *Simple and Scalable Frictional Contacts for Thin Nodal Objects.* ACM TOG 39(4), Article 61, 2020. [10.1145/3386569.3392439](https://doi.org/10.1145/3386569.3392439). Cited.
- **Korner 2021.** K. Korner, B. Audoly, K. Bhattacharya. *Simple deformation measures for discrete elastic rods and ribbons.* Proceedings of the Royal Society A, 2021. Cited.
- **Bertails 2006.** F. Bertails, B. Audoly, M.-P. Cani, B. Querleux, F. Leroy, J.-L. Lévêque. *Super-Helices for Predicting the Dynamics of Natural Hair.* ACM TOG 25(3), 2006. [10.1145/1141911.1142012](https://doi.org/10.1145/1141911.1142012). Abstract.
- **Casati 2013.** R. Casati, F. Bertails-Descoubes. *Super Space Clothoids.* ACM TOG 32(4), Article 48, 2013. [10.1145/2461912.2461962](https://doi.org/10.1145/2461912.2461962). Cited.
- **Kugelstadt 2016.** T. Kugelstadt, E. Schömer. *Position and Orientation Based Cosserat Rods.* SCA 2016. Code: PositionBasedDynamics, MIT. Abstract, Code.
- **Soler 2018.** C. Soler, T. Martin, O. Sorkine-Hornung. *Cosserat Rods with Projective Dynamics.* Computer Graphics Forum 37(8), 2018. Abstract.
- **XPBD, Macklin 2016.** M. Macklin, M. Müller, N. Chentanez. *XPBD: Position-Based Simulation of Compliant Constrained Dynamics.* MIG 2016. [10.1145/2994258.2994272](https://doi.org/10.1145/2994258.2994272). Part.
- **Small Steps, Macklin 2019.** M. Macklin, K. Storey, M. Lu, P. Terdiman, N. Chentanez, S. Jeschke, M. Müller. *Small Steps in Physics Simulation.* SCA 2019. [10.1145/3309486.3340247](https://doi.org/10.1145/3309486.3340247). Part.
- **Müller 2012.** M. Müller, T. Y. Kim, N. Chentanez. *Fast Simulation of Inextensible Hair and Fur.* VRIPHYS 2012. Related code: [TressFX, MIT](https://github.com/GPUOpen-Effects/TressFX). Part.
- **Chen 2024.** A. H. Chen, Z. Liu, Y. Yang, C. Yuksel. *Vertex Block Descent.* ACM TOG 43(4), Article 116, 2024. Code: [Gaia](https://github.com/AnkaChan/Gaia). Abstract.
- **L. Huang 2023.** L. Huang, F. Yang, C. Wei, Y. J. Chen, C. Yuan, M. Gao. *Towards Realtime: A Hybrid Physics-Based Method for Hair Animation on GPU.* PACMCGIT 6(3), Article 43, 2023. [10.1145/3606937](https://doi.org/10.1145/3606937). Abstract.
- **AMS.** J. A. Amador Herrera and others. *Augmented Mass-Spring Model for Real-Time Dense Hair Simulation.* ICCV 2025. [arXiv 2412.17144](https://arxiv.org/abs/2412.17144). Code: in Digital Salon, next entry. Abstract, Code.
- **Digital Salon.** C. He, J. A. Amador Herrera, Z. Shu, X. Sun and others. *Digital Salon: An AI and Physics-Driven Tool for 3D Hair Grooming and Simulation.* Preprint, 2025. [arXiv 2507.07387](https://arxiv.org/abs/2507.07387). Code: [MIT](https://github.com/digital-salon/Digital-Salon). Abstract, Code.
- **Curly-Cue.** H. Wu, A. Shi, A. M. Darke, T. Kim. *Curly-Cue: Geometric Methods for Highly Coiled Hair.* SIGGRAPH Asia 2024 Conference Papers. [10.1145/3680528.3687641](https://doi.org/10.1145/3680528.3687641). Abstract.
- **Lifted Curls.** A. Shi, H. Wu, J. Parr, A. M. Darke, T. Kim. *Lifted Curls: A Model for Tightly Coiled Hair Simulation.* PACMCGIT 6(3), Article 42, 2023. Abstract.
- **Neuralocks.** G. Lin, E. Larionov, H. Chen, D. Roble, T. Stuyck. *Neuralocks: Real-Time Dynamic Neural Hair Simulation.* Eurographics 2026. [10.1111/cgf.70407](https://doi.org/10.1111/cgf.70407). Abstract.
- **Quaffure.** T. Stuyck, G. W.-C. Lin, E. Larionov, H. Chen, A. Božič, N. Sarafianos, D. Roble. *Quaffure: Real-Time Quasi-Static Neural Hair Simulation.* CVPR 2025. [arXiv 2412.10061](https://arxiv.org/abs/2412.10061). Abstract.
- **K. Wu 2016.** K. Wu, C. Yuksel. *Real-time Hair Mesh Simulation.* I3D 2016. Part.
- **Lyu 2022.** Q. Lyu, M. Chai, X. Chen, K. Zhou. *Real-Time Hair Simulation With Neural Interpolation.* IEEE TVCG 28(4), 2022. Cited.

### 19.2 Optics and rendering

- **d’Eon 2011.** E. d’Eon, G. Francois, M. Hill, J. Letteri, J.-M. Aubry. *An Energy-Conserving Hair Reflectance Model.* Computer Graphics Forum 30(4), 2011. [Author PDF](https://eugenedeon.github.io/pdfs/egsrhair.pdf). Full.
- **d’Eon 2014.** E. d’Eon, S. Marschner, J. Hanika. *A Fiber Scattering Model with Non-Separable Lobes.* SIGGRAPH 2014 Talks. [Author PDF](https://eugenedeon.github.io/pdfs/nonsephair2014.pdf). Full, one page.
- **Huang 2025.** T. Huang, Y. Zhou, D. Lin, J. Zhu, L.-Q. Yan, K. Wu. *Real-time Level-of-detail Strand-based Rendering.* Computer Graphics Forum 44(4), EGSR 2025. [Project page](https://kuiwuchn.github.io/hairlod.html). Full.
- **Marschner 2003.** S. R. Marschner, H. W. Jensen, M. Cammarano, S. Worley, P. Hanrahan. *Light Scattering from Human Hair Fibers.* ACM TOG 22(3), 2003. [10.1145/882262.882345](https://doi.org/10.1145/882262.882345) †. Abstract.
- **Zinke 2008.** A. Zinke, C. Yuksel, A. Weber, J. Keyser. *Dual Scattering Approximation for Fast Multiple Scattering in Hair.* ACM TOG 27(3), Article 32, 2008. [10.1145/1360612.1360631](https://doi.org/10.1145/1360612.1360631) †. Abstract.
- **Chiang 2016.** M. J.-Y. Chiang, B. Bitterli, C. Tappan, B. Burley. *A Practical and Controllable Hair and Fur Model for Production Path Tracing.* Computer Graphics Forum 35(2), 2016. [10.1111/cgf.12830](https://doi.org/10.1111/cgf.12830) †. Code: [pbrt-v4](https://github.com/mmp/pbrt-v4), Cycles, RTXCR. Code.
- **Khungurn 2017.** P. Khungurn, S. Marschner. *Azimuthal Scattering from Elliptical Hair Fibers.* ACM TOG 36(2), 2017. [Author PDF](https://www.cs.cornell.edu/~pramook/papers/elliptical-hair.pdf). Extract, up to Section 9.1.
- **Huang 2022.** W. Huang, M. B. Hullin, J. Hanika. *A Microfacet-based Hair Scattering Model.* Computer Graphics Forum 41(4), 2022. [10.1111/cgf.14588](https://doi.org/10.1111/cgf.14588). Code: Blender Cycles, Apache-2.0. Abstract, Code.
- **Xia 2020.** M. Xia, B. Walter, E. Michielssen, D. Bindel, S. Marschner. *A Wave Optics Based Fiber Scattering Model.* ACM TOG 39(6), 2020. Abstract.
- **Xia 2023.** M. Xia, B. Walter, C. Hery, O. Maury, E. Michielssen, S. Marschner. *A Practical Wave Optics Reflection Model for Hair and Fur.* ACM TOG 42(4), 2023. [10.1145/3592446](https://doi.org/10.1145/3592446). Code: [WaveFiber3d, no licence given](https://github.com/mandyxmq/WaveFiber3d). Abstract, Code.
- **KT 2023.** A. KT, A. Jarabo, C. Aliaga, M. J.-Y. Chiang, O. Maury, C. Hery, P. J. Narayanan, G. Nam. *Accelerating Hair Rendering by Learning High-Order Scattered Radiance.* Computer Graphics Forum 42(4), e14895, 2023. [10.1111/cgf.14895](https://doi.org/10.1111/cgf.14895) †. Abstract.
- **Kulikov 2025.** Kulikov, MachineGames. Course talk on strand hair in *Indiana Jones and the Great Circle*, Advances in Real-Time Rendering in Games, SIGGRAPH 2025. [Course page](https://advances.realtimerendering.com/s2025/index.html). The exact title was not recorded. Extract of the slides.
- **Implicit strands 2026.** *High-Performance Real-Time Implicit Strand-Based Hair Rendering via Software Rasterization.* [arXiv 2607.04230](https://arxiv.org/abs/2607.04230). Authors not recorded. Abstract.
- **Neural antialiasing 2026.** Wu and others. *Real-Time Neural Hair G-Buffer Anti-Aliasing.* SIGGRAPH Asia 2026. [arXiv 2605.17557](https://arxiv.org/abs/2605.17557). Abstract.
- **Zheng 2025.** Z. Zheng, T. Huang, H. Su, X. Ma, Y. Shen, T. Wang, Y. Yang, X. Gao, Z. Pan, K. Wu. *Auto Hair Card Extraction for Smooth Hair with Differentiable Rendering.* ACM TOG 44(6), Article 237, 2025. [10.1145/3763295](https://doi.org/10.1145/3763295). Part.
- **RTXCR.** NVIDIA RTX Character Rendering SDK: hair guide, material library and swept-sphere performance notes. [Repository](https://github.com/NVIDIA-RTX/RTXCR). Licence texts differ between files. Code.
- **Donner 2006.** C. Donner, H. W. Jensen. *A Spectral BSSRDF for Shading Human Skin.* 2006. Cited.

### 19.3 Reconstruction and grooming

- **GaussianHaircut.** E. Zakharov, V. Sklyarova, M. J. Black, G. Nam, J. Thies, O. Hilliges. *Human Hair Reconstruction with Strand-Aligned 3D Gaussians.* ECCV 2024. [arXiv 2409.14778](https://arxiv.org/abs/2409.14778). Code: [CC BY-NC-SA](https://github.com/eth-ait/GaussianHaircut). Abstract, Code.
- **DiffLocks.** R. A. Rosu, K. Wu, Y. Feng, Y. Zheng, M. J. Black. *DiffLocks: Generating 3D Hair from a Single Image using Diffusion Models.* CVPR 2025. [arXiv 2505.06166](https://arxiv.org/abs/2505.06166). Code: [non-commercial](https://github.com/Meshcapade/difflocks). Abstract, Code.
- **HairLRM.** Y. Shen and others. *HairLRM.* SIGGRAPH 2026 Conference Papers. [arXiv 2606.15238](https://arxiv.org/abs/2606.15238). The full subtitle was not recorded. Extract of the project page.
- **EfficientMonoHair.** D. Li, D. Engel, D. Luo, I. Viola. *EfficientMonoHair: Fast Strand-Level Reconstruction from Monocular Video via Multi-View Direction Fusion.* CVPR 2026. [arXiv 2604.05794](https://arxiv.org/abs/2604.05794). [Repository](https://github.com/LarkLeeOnePiece/EfficientMonoHair) without code so far. Abstract.
- **SAFE-Hair.** Y. Wang, Z. Wang, Y. Wu, Y. Ma, D. Xu. *SAFE-Hair: Scalp-Anchored Fields for Exportable Single-View Hair Reconstruction.* NeurIPS 2026. [arXiv 2611.12037](https://arxiv.org/abs/2611.12037). Code has no licence file; weights are non-commercial. Abstract, Code.
- **MonoHair.** K. Wu, L. Yang, Z. Kuang, Y. Feng, X. Han, Y. Shen, H. Fu, K. Zhou, Y. Zheng. *MonoHair: High-Fidelity Hair Modeling from a Monocular Video.* CVPR 2024. Code: [CC BY-NC](https://github.com/KeyuWu-CS/MonoHair). Code.
- **Im2Haircut.** V. Sklyarova, E. Zakharov, M. Prinzler, G. Becherini, M. J. Black, J. Thies. *Im2Haircut: Single-view Strand-based Hair Reconstruction for Human Avatars.* ICCV 2025. [arXiv 2509.01469](https://arxiv.org/abs/2509.01469). Code: [CC BY-NC-SA](https://github.com/Vanessik/Im2Haircut). Abstract, Code.
- **Vid2Haircut.** *Vid2Haircut: 3D Strand-Based Hairstyle Reconstruction from Video.* Eurographics 2026. [Project page](https://fatma18f.github.io/Vid2Haircut/). Authors not recorded; code inherits non-commercial parts. Code.
- **HairGS.** Y. Pan, M. Nießner, T. Kirschstein. *Hair Strand Reconstruction based on 3D Gaussian Splatting.* BMVC 2025. [arXiv 2509.07774](https://arxiv.org/abs/2509.07774). Code: [mixed licence, non-commercial as a whole](https://github.com/yimin-pan/hair-gs). Code.
- **GeomHair.** R. N. Lazuardi, A. Sevastopolsky, E. Zakharov, M. Nießner, V. Sklyarova. *GeomHair: Reconstruction of Hair Strands from Colorless 3D Scans.* [arXiv 2505.05376](https://arxiv.org/abs/2505.05376). Code: [MIT, with a bundled tool under its own terms](https://github.com/rachmadionl/GeomHair). Code.
- **Perm.** C. He, X. Sun, Z. Shu, F. Luan, S. Pirk, J. A. Amador Herrera, D. L. Michels, T. Y. Wang, M. Zhang, H. Rushmeier, Y. Zhou. *Perm: A Parametric Representation for Multi-Style 3D Hair Modeling.* ICLR 2025. [arXiv 2407.19451](https://arxiv.org/abs/2407.19451). Code: [MIT](https://github.com/c-he/perm). Code.
- **Berg 2025.** Berg and others. Micro-CT and laser study of scalp hair shape in three donors. Journal of Microscopy, 2025. [10.1111/jmi.13365](https://doi.org/10.1111/jmi.13365). The exact title was not recorded. Extract, up to Table 5.

### 19.4 Other code and documentation read

- [Newton](https://github.com/newton-physics/newton), Apache-2.0: experimental rods with vertex block descent and DER bend-twist strain, no hair example.
- [Unity hair package](https://github.com/Unity-Technologies/com.unity.demoteam.hair), Unity Companion License: density volume, at most 64,000 strands.
- [frostbitten-hair-webgpu](https://github.com/Scthe/frostbitten-hair-webgpu), MIT: the WebGPU demo cited in Sections 13 and 14.
- [WebGPU implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status) and [conformance suite](https://github.com/gpuweb/cts): browser support and guaranteed limits.
- [caniuse](https://caniuse.com/): subgroup support by browser.

### 19.5 Found but not read

These may change parts of the analysis and should be read before work starts.

- [StrandLift](https://arxiv.org/abs/2612.31944), December 2026. The page could not be fetched.
- [*Rest Shape Optimization for Sag-Free Discrete Elastic Rods*](https://arxiv.org/abs/2409.12362). It bears directly on the film rest shape.
- [HairFormer](https://arxiv.org/abs/2507.12600), [PhysHead](https://arxiv.org/abs/2604.06467) and HADES (ICCV 2025): neural motion and animated avatars.
- [HAAR](https://arxiv.org/abs/2312.11666): text-driven hairstyles, used as a prior by other methods here.
- E. d’Eon’s paper on the RTXCR far-field model: only a placeholder file was in the repository.

## 20. Appendix

Use this section to check or repeat the work. It holds the equations not given earlier, the conditions behind each benchmark, the set-up of the tests, and what the evidence cannot show.

### 20.1 Equations

**Orientation update in Stable Cosserat Rods** `[PAPER: Hsu 2025]` `[CODE CHECKED: YarnBall]`. Products are quaternion products, the signs φ pick the nearer of q and −q, and e₃ is the rod’s own axis.

```latex
q_i=\frac{v\,b\,e_3+\lambda\,b}{|v\,b\,e_3+\lambda\,b|},\qquad v=-\frac{2k_{ss}}{l}(x_{i+1}-x_i),\qquad \lambda=|v|+|b|
```

```latex
b=k_{bt}\big(\phi_{i-1}\,q_{i-1}\,q^0_{i-1}+\phi_i\,q_{i+1}\,\bar q^0_i\big)
```

**Direct position step** `[TESTED HERE]`. The step solves one block-tridiagonal system per strand. The vector y holds the inertial prediction with gravity, e is a segment vector and t its direction.

```latex
\Big(\frac{m_i}{h^2}I+K_{i-1}+K_i\Big)\Delta x_i-K_{i-1}\Delta x_{i-1}-K_i\Delta x_{i+1}=\frac{m_i}{h^2}(y_i-x_i)+f_i-f_{i-1}
```

```latex
f_i=\frac{k_{ss}}{l}\Big(\frac{e_i}{l}-d_3(q_i)\Big)+k_a\Big(\frac{|e_i|}{l}-1\Big)t_i,\qquad K_i=\Big(\frac{k_{ss}}{l^2}+g_i\Big)I+\Big(\frac{k_a}{l}-g_i\Big)t_it_i^T,\qquad g_i=\frac{k_a}{l}\max\Big(0,1-\frac{l}{|e_i|}\Big)
```

**ADMM splitting for DER** `[PAPER: Daviet 2023, Eq. 2]`. Here y holds pairs of edges, z holds positions that satisfy contact, and the W matrices are diagonal weights.

```latex
\mathcal L=E_s(y)+E_b(y,\theta)+E_e(x,\theta)+\lambda_y^TW_y(y-Bx)+\lambda_z^TW_z(z-x)+\tfrac12\|y-Bx\|^2_{W_y}+\tfrac12\|z-x\|^2_{W_z}
```

**Coulomb contact**, with normal and tangential parts of the force r and relative motion u:

```latex
0\le r_N\perp u_N\ge0,\qquad |r_T|\le\mu\,r_N\ \text{ when }u_T=0,\qquad r_T=-\mu\,r_N\frac{u_T}{|u_T|}\ \text{ when sliding}
```

**Short results used in the text**

| Result | Formula | Used in |
| --- | --- | --- |
| Tip droop over reach, stiff strand | Γ/8 | T1 check |
| Tip droop over reach, limp strand | √(Γ/2) | T1 check |
| Decay rate from backward Euler | ω²h/2 | Section 5.3 |
| Creep speed under per-step friction | Q/(k·h) | Section 6.2 |
| Stretch of Stable Cosserat Rods at stiffness ratio c | Γ/(8n²c) | Section 5.4 |
| Extension of a hanging coil of weight W | W/(2k), with k = Gd⁴/(8D³N) | Sections 3.2, 5.5 |
| Speckle width across, along the fibre | λ/d, λ/footprint | Section 9.3 |
| Glint contrast over N speckles | 1/√N | Section 9.3 |
| Judgements to detect a preference p | ((1.96·0.5 + 0.84·√(p(1−p)))/(p−0.5))² | Section 16.4 |

### 20.2 Benchmark conditions

No two sources share hardware, scene and contact settings. Compare rows only within one source. NR means not reported in the part that was read.

| Source and scene | GPU and CPU | Strands × vertices, unknowns | Step and iterations | Contact | Simulation time | Render time | Memory |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Daviet 2023, 16k ball | RTX 3080 Ti, i9-10980XE | 16,000 × 30; 4 per vertex | 4 steps per 24 fps frame, 10 each | Coulomb, 1.41 million | 0.18 s per frame | NR | 1.1 GB |
| Daviet 2023, 128k ball | Same | 128,000 × 30 | Same | 27 million | 5.6 s | NR | 9.8 GB |
| Daviet 2023, 128k ball, continuous detection | Two GPUs | 128,000 × 30 | Same | 34 million | 6.78 s | NR | 2 × 9.4 GB |
| Daviet 2023, long hair | RTX 3080 Ti | 9,600 strands, 339,000 vertices | Same | 1.7 million | 0.28 s | NR | 0.9 GB |
| Daviet 2023, long hair, dense | RTX 3080 Ti | 47,100 strands, 1.4 million vertices | Same | 10 million | 3.5 s | NR | 5.4 GB |
| Daviet 2023, curly hair | RTX 3080 Ti | 23,700 strands, 617,000 vertices | Same | 1,500 | 0.25 s | NR | 1.4 GB |
| Hsu 2025, afro | RTX 3090 | About 45,800 × 32; 7 per vertex | 34 steps per 30 fps frame, 8 each | Left out of the timing | 7.0 ms per frame | NR | NR |
| Hsu 2025, yarn twist | RTX 3090 | 65,065 vertices | 84 steps, 4 each | Included | 32 ms per frame | NR | NR |
| Hsu 2025, letters | RTX 3090 | 255,607 vertices | 84 steps, 4 each | Included | 107 ms per frame | NR | NR |
| Hsu 2025, chain against DER | AMD 9950X, CPU only | 2,880 segments | 112 steps per 30 fps frame, 8 each; DER 1/240 s steps, 4 each | None | 22.8 ms; DER 1,052 ms | NR | NR |
| Hsu 2024, interpolation | RTX 4090 | 30,307 to 106,686 strands, up to 1.94 million vertices, 128 or 256 guides | One pass | Head field | 0.137 to 0.425 ms | NR | NR |
| Hsu 2023, sag-free hybrid | RTX 3090, Ryzen 9 5950X | 256 to 1,024 × 16 or 32 | 1 ms, 64 iterations | Particle grid, 64³ to 128³ | 0.9 to 1.30 ms per step | NR | NR |
| Neuroll 2026 | RTX 4080 Laptop | 3,000 × 25 and 120,000 × 25 | One network step | None | 0.460 ms and 6.503 ms | NR | 2.5 MB of networks |
| Kulikov 2025, shipped game | Xbox Series S, Series X, PS5, PS5 Pro | Up to 65,000 strands per model, 2 million segments per frame | Position-based, NR | Head field | 0.49, 0.36, 0.36, 0.29 ms | 1.90, 1.58, 1.59, 1.35 ms | 131 MB on the low setting |
| Huang 2025, level of detail | RTX 3090, 1024 × 1024 | Varies by groom | None | None | None | 10.3 ms close, 2.8 ms at 10% of the screen, 0.4 ms far | 78% more than plain strands |
| RTXCR, swept spheres | RTX 5090, 4K | 13.7 million segments | None | None | None | 4.94 ms, path tracing only | 2.4 GB |
| WebGPU demo | RTX 3060 | 11,400 × 16 | 1/30 s, 7 iterations | Density grid, head field | Under 10 ms for the whole frame | Included | NR |
| Augmented mass-spring 2025 | NR | 14,718 strands | NR | Grid | 67 fps overall | Included | Under 1 GB |
| Test T1, this document | One core, Xeon 2.8 GHz | 1 × 33 | 2 to 68 substeps per 60 Hz frame, 1 to 8 iterations | None | Section 5.4 chart | None | None |

The game’s render time is its reported total minus simulation.

### 20.3 Set-up of the tests

All strands are round, 80 µm wide, with a modulus of 3 GPa and density of 1,300 kg/m³.

- **T1, solver comparison.** One strand of 32 segments is clamped level and released. Error is the RMS distance of the tip from a converged XPBD run (64 substeps, 4,000 iterations) over the first second. Axial stiffness is 1,000 times the strand’s weight in XPBD and the direct variant.
- **T2, curls under gravity.** A static solver with constant curvature per element minimises energy for natural helices 0.2 to 8 cm wide, with pitch half the width. Twist off means 1% of the bending stiffness.
- **T3, curl resolution.** The dynamic direct variant hangs helices of 0.5, 1 and 2.5 cm at 3 to 16 vertices per turn, with equal bending and twist stiffness.
- **T4, integrator damping.** Strands of 15 and 30 cm swing by 3° with no added damping. Decay and frequency are fitted to the tip height.
- **T5, friction creep.** One 5 mm segment rests on a contact loaded to half its friction limit for 60 seconds. It is a one-dimensional model, not a full rod simulation.
- **T6, hair-lock light transport.** Photons enter a slab of nearly parallel fibres at right angles, with optical depth 16. The fibre model is pbrt-v4’s, with roughness 0.3 in both directions, 2° tilt and an index of 1.55. Fibre spread between 0° and 20° moved the one-event share of brown hair by less than one point.
- **T7, browser port.** The direct variant runs as WGSL through a software Vulkan driver. Resting droop, reach and curl length match the 64-bit C version to three digits or better.

Melanin concentrations in T6 are 8 for black, 1.3 for brown, 0.6 for light brown, 0.3 for blond, 0.1 for light blond, 0.03 for grey and 0 for white, eumelanin only.

### 20.4 What the evidence cannot show

- **No full head was simulated or rendered here.** Tests T1 to T5 use single strands or single contacts.
- **No GPU speed was measured.** Cost estimates scale published figures and assume perfect scaling.
- **Published timings leave things out.** The fastest rod timing excludes collisions, and the fastest neural timing has no hair contact at all.
- **Vendor and author claims are not independent.** The RTXCR quality claim, and most speed-ups, come from the people who made the method.
- **Several sources are preprints.** Neuroll, StrandLift and Digital Salon had no peer-reviewed version when checked.
- **Colour results depend on constants fitted to skin.** Measured hair absorption would shift them.
- **The scores are one judgement.** A second reviewer would score some techniques a point higher or lower, and Section 11.3 shows that is enough to change the leader.
- **Licence notes are a technical reading, not legal advice.** Have counsel review any code, weights or data before shipping.

# Scores and reasons

Each score runs from 0 to 5 and is a judgement. The label in a reason marks the evidence behind it; a reason without a label is `[INFERRED]`. Weights, totals and rankings are in Section 10 of the report.

## Strand simulation

### DER, Newton solver, Coulomb contact (CPU)

| Score | Reason |
| --- | --- |
| Physical accuracy 5 | Passes cantilever and bend-twist, and stick-slip with an implicit Coulomb solver `[EXPERIMENTAL: Romero 2021, Table 1]` |
| Visual realism 4, curly and coily 4 | Full bending and twist, different stiffness per axis; tight coils still need many vertices |
| Contact quality 5 | Exact Coulomb cone at every contact; 1.7 million contacts per step shown `[PAPER: Kaufman 2014, abstract]` |
| Stability 4 | Stretching under impact limits the time step unless treated specially `[PAPER: Kaufman 2014, abstract]` |
| Speed 1, GPU suitability 1, scalability 2 | About half a week for a scene that takes 40 minutes on the GPU `[EXPERIMENTAL: Daviet 2023]` |
| Code 2, licence 3, integration 2 | libWetHair offers DER under MPL-2.0 `[CODE CHECKED]`; no maintained hair pipeline found |

### DER, ADMM solver, Coulomb contact (GPU)

| Score | Reason |
| --- | --- |
| Physical accuracy 5 | Matches cantilever, bend-twist and stick-slip curves `[EXPERIMENTAL: Daviet 2023, Fig. 2]` |
| Visual realism 4, curly and coily 4 | Heads of 9,600 to 47,100 strands, straight and curly `[EXPERIMENTAL: Table 1]`; tight coils cost many vertices |
| Contact quality 4 | Coulomb cone per contact, but intersections can slip through `[PAPER: Section 6.1]` |
| Stability 4 | Convergence not well understood; uneven edges slow it `[PAPER: Section 6.1]` |
| Speed 3, GPU suitability 5, scalability 4 | 0.18 to 6.8 s per film frame in single precision; the largest scene needed two GPUs `[EXPERIMENTAL: Table 1]` |
| Code 0, licence 2, integration 2 | No public code found; must be rebuilt from the paper |

### Stable Cosserat Rods

| Score | Reason |
| --- | --- |
| Physical accuracy 3 | One bending stiffness; needs soft stretch, 3.3% too long at 30 cm `[TESTED HERE]` |
| Visual realism 4, curly and coily 4 | Models twist, so curls hold; cannot represent flat fibres |
| Contact quality 3 | Collisions shown for yarn, not for the hair example `[EXPERIMENTAL: Hsu 2025, Table 1]`; friction in the GPU code creeps `[TESTED HERE]` |
| Stability 5 | Settled within 4% of the true shape at every budget tested `[TESTED HERE]` |
| Speed 5, GPU suitability 5, scalability 5 | 1.46 million vertices in 7.0 ms per 30 fps frame without collisions `[EXPERIMENTAL: Table 1]` |
| Code 5, licence 4, integration 4 | CPU code is MIT; the CUDA code, YarnBall, is GPL-3.0 `[CODE CHECKED]` |

### XPBD Cosserat rods

| Score | Reason |
| --- | --- |
| Physical accuracy 3, visual realism 3, curly and coily 3 | Right when converged; 26% too low at rest on a 10 cm strand with 34 × 4 iterations `[TESTED HERE]` |
| Contact quality 3 | Contact fits the same framework, with position-based friction |
| Stability 4 | Robust, but stiffness depends on convergence `[PAPER: XPBD, Section 7]` |
| Speed 3, GPU suitability 4, scalability 4 | About 10 times the work of the direct variant on 30 cm strands `[TESTED HERE]`; needs colouring to run in parallel |
| Code 5, licence 5, integration 5 | MIT library, PositionBasedDynamics `[CODE CHECKED]` |

### Super-helices and clothoids

| Score | Reason |
| --- | --- |
| Physical accuracy 5, curly and coily 5 | Exact helices; pass bending tests with 20 to 50 elements `[EXPERIMENTAL: Romero 2021, Table 1]` |
| Visual realism 4 | Smooth curls from few elements |
| Contact quality 2 | Positions are derived, not stored, so contact is hard to couple |
| Stability 4 | Small implicit system per strand |
| Speed 2, GPU suitability 2, scalability 2 | The system is dense and grows quickly with elements |
| Code 0, licence 1, integration 1 | No reusable public code found |

### Augmented mass-spring

| Score | Reason |
| --- | --- |
| Physical accuracy 2 | Springs plus a ghost rest shape, not a rod energy `[PAPER: AMS, abstract]` |
| Visual realism 3, curly and coily 3 | The ghost shape keeps the style; coils are approximated |
| Contact quality 2 | Volume from a grid, no friction per contact `[CODE CHECKED]` |
| Stability 4 | Implicit solve per strand |
| Speed 4, GPU suitability 5, scalability 4 | 14,718 strands at 67 fps in under 1 GB `[PAPER: abstract]` |
| Code 4, licence 5, integration 4 | MIT code with a CUDA solver in Digital Salon `[CODE CHECKED]` |

### PBD with shape constraints

| Score | Reason |
| --- | --- |
| Physical accuracy 1 | Stiffness depends on step and iteration count; no twist |
| Visual realism 3 | Ships in games and returns to the groom |
| Curly and coily 2 | Curls are held by shape matching, not mechanics |
| Contact quality 1 | TressFX and the shipped game collide with a head field only `[CODE CHECKED]` `[PAPER: Kulikov 2025]` |
| Stability 5, speed 5, GPU suitability 5, scalability 5 | Every strand simulated in 0.29 to 0.49 ms on consoles `[EXPERIMENTAL: Kulikov 2025]` |
| Code 5, licence 5, integration 5 | TressFX is MIT `[CODE CHECKED]` |

### Cosserat rods with a particle grid

| Score | Reason |
| --- | --- |
| Physical accuracy 3 | Rod elasticity, but contact is averaged on the grid |
| Visual realism 4, curly and coily 4 | Styled and curly grooms hold without sagging `[PAPER: Hsu 2023]` |
| Contact quality 3 | Yield stress gives bulk friction; no strand-level contact `[PAPER: Section 2.2]` |
| Stability 4 | Stable at 1 ms steps in all shown scenes |
| Speed 2, GPU suitability 4, scalability 3 | 0.9 ms per 1 ms step for 256 to 512 guides; limit about 32,000 vertices `[EXPERIMENTAL: Section 4]` |
| Code 1, licence 2, integration 2 | Described in detail; no release found |

### Neural integrator (Neuroll)

| Score | Reason |
| --- | --- |
| Physical accuracy 2 | Moves about 38% less than the reference simulation `[EXPERIMENTAL: Table 1]` |
| Visual realism 3, curly and coily 3 | Plausible motion; long hair is harder and coily hair is not discussed `[PAPER]` |
| Contact quality 1 | No hair contact and no friction `[PAPER: Section 5]` |
| Stability 4 | Stable over 2,000 frames `[EXPERIMENTAL]` |
| Speed 5, GPU suitability 5, scalability 5 | 3,000 strands in 0.46 ms, 120,000 in 6.5 ms on a laptop GPU `[EXPERIMENTAL]` |
| Code 0, licence 1, integration 2 | No code stated; needs its own training simulator |

### Direct solve per strand (prototype from this document)

| Score | Reason |
| --- | --- |
| Physical accuracy 4 | 0.05% stretch and 0.2% to 2% motion error at moderate budgets on 30 cm strands `[TESTED HERE]`; round fibres only so far |
| Visual realism 3, curly and coily 4 | Curls match the reference `[TESTED HERE]`; no full head has been run |
| Contact quality 2 | None yet; the place to add it is known |
| Stability 4 | Stable in every single-strand test `[TESTED HERE]` |
| Speed 4, GPU suitability 4, scalability 4 | Least work for a given error `[TESTED HERE]`; GPU speed unmeasured |
| Code 3, licence 5, integration 3 | Test code only, supplied with this document |

## Interpolation

### Force-based interpolation

| Score | Reason |
| --- | --- |
| Physical accuracy 3 | Blends guide forces and rebuilds each strand; approximate by design `[PAPER: Hsu 2024]` |
| Visual realism 4, curly and coily 5 | Every strand keeps its own curl with 128 guides `[EXPERIMENTAL: Hsu 2024]` |
| Contact quality 2 | Head collision inside the solve, nothing between strands |
| Stability 4 | One pass, with a small drift correction |
| Speed 5, GPU suitability 5, scalability 5 | 1.7 million vertices in 346 µs on an RTX 4090 `[EXPERIMENTAL: Table 1]` |
| Code 1, licence 3, integration 4 | No release found; short enough to write from the paper |

### Linear blend of guides

| Score | Reason |
| --- | --- |
| Physical accuracy 1, curly and coily 1 | Averages positions, so curls collapse and zigzag `[EXPERIMENTAL: Hsu 2024]` |
| Visual realism 2, contact quality 1 | Fine for short straight hair; no contact |
| Stability 5, speed 5, GPU suitability 5, scalability 5 | 283 µs for the same strands `[EXPERIMENTAL: Hsu 2024, Table 1]` |
| Code 5, licence 5, integration 5 | A few lines of code; TressFX uses a simpler relative `[CODE CHECKED]` |

### Neural interpolation

| Score | Reason |
| --- | --- |
| Physical accuracy 1, visual realism 2, curly and coily 1 | Adds strands but loses the rest shape `[EXPERIMENTAL: Hsu 2024, Section 5.2]` |
| Contact quality 1, stability 3 | No contact; no guarantee outside the training data |
| Speed 2, GPU suitability 4, scalability 3 | 151 ms per million vertices against 1.6 ms `[EXPERIMENTAL: Hsu 2024]` |
| Code 3, licence 2, integration 2 | Research releases; retraining needed |

## Fibre models and light between fibres

Contact quality does not apply here.

### Real-time analytic lobes

| Score | Reason |
| --- | --- |
| Physical accuracy 2 | Fitted by eye; energy is not conserved |
| Visual realism 3, curly and coily 3 | Good on dark hair, weak under back light |
| Stability 5, speed 5, GPU suitability 5, scalability 5 | A few instructions per light |
| Code 5, licence 5, integration 5 | Present in most engines |

### Near-field Chiang

| Score | Reason |
| --- | --- |
| Physical accuracy 3 | Conserves energy; round fibres only `[CODE CHECKED]` |
| Visual realism 4, curly and coily 4 | Resolves detail across the fibre |
| Stability 5 | Sampling follows the lobes `[CODE CHECKED]` |
| Speed 3, GPU suitability 4, scalability 4 | Noisy when strands are thin `[CODE CHECKED: RTXCR guide]` |
| Code 5, licence 5, integration 5 | Open in pbrt-v4, Cycles and Mitsuba `[CODE CHECKED]` |

### Far-field Gaussian (RTXCR)

| Score | Reason |
| --- | --- |
| Physical accuracy 4 | Fitted to simulated fibre scattering; round fibres `[CODE CHECKED: RTXCR guide]` |
| Visual realism 4, curly and coily 4 | Vendor images look closer to a photograph than Chiang; not checked independently |
| Stability 5, speed 5, GPU suitability 5, scalability 5 | Closed form, less noise |
| Code 5, licence 4, integration 4 | Open source files; licence texts differ between files and repository, so have counsel read them `[CODE CHECKED]` |

### Microfacet elliptical (Huang 2022)

| Score | Reason |
| --- | --- |
| Physical accuracy 4 | Elliptical section with a rough cuticle `[CODE CHECKED]` |
| Visual realism 5, curly and coily 4 | Near and far field; highlights change as the fibre turns |
| Stability 4, speed 2, GPU suitability 3, scalability 3 | Integrates across the fibre at every evaluation `[CODE CHECKED]` |
| Code 5, licence 5, integration 3 | In Cycles under Apache-2.0 `[CODE CHECKED]` |

### Tabulated elliptical (Khungurn 2017)

| Score | Reason |
| --- | --- |
| Physical accuracy 4, visual realism 5, curly and coily 4 | Fits measured light hair well, dark hair poorly `[EXPERIMENTAL]` |
| Stability 4 | Precomputed |
| Speed 1, GPU suitability 2, scalability 1 | About 0.9 GB of tables `[PAPER]` |
| Code 0, licence 1, integration 1 | No production shader `[PAPER]` |

### Wave-optics glints (Xia 2023)

| Score | Reason |
| --- | --- |
| Physical accuracy 5 | The only model here with diffraction `[PAPER: abstract]` |
| Visual realism 4, curly and coily 4 | Adds coloured glints under small lights |
| Stability 3, speed 2, GPU suitability 3, scalability 2 | Fine detail needs many samples |
| Code 3, licence 1, integration 1 | Research code without a licence `[CODE CHECKED]` |

### Path-traced multiple scattering

| Score | Reason |
| --- | --- |
| Physical accuracy 5, visual realism 5, curly and coily 5 | The reference for every colour and style |
| Stability 4, speed 1 | Unbiased but slow; white hair needs over 80 events `[TESTED HERE]` |
| GPU suitability 4, scalability 4 | Ray tracing hardware handles 13.7 million segments `[EXPERIMENTAL: RTXCR docs]` |
| Code 5, licence 5, integration 4 | Open renderers: pbrt-v4, Cycles, Mitsuba |

### Dual scattering and the aggregated fibre model

| Score | Reason |
| --- | --- |
| Physical accuracy 3, curly and coily 2 | Assumes dense aligned hair; biased for curly light hair in side light `[PAPER: Huang 2025]` |
| Visual realism 4, stability 4 | Errors of 0.009 to 0.128 against path tracing `[EXPERIMENTAL: Huang 2025]` |
| Speed 4, GPU suitability 5, scalability 5 | 2.8 ms at 10% of the screen on an RTX 3090 `[EXPERIMENTAL: Huang 2025]` |
| Code 2, licence 3, integration 3 | No full release found |

### Baked visibility

| Score | Reason |
| --- | --- |
| Physical accuracy 2 | Baked for the rest pose, low angular detail |
| Visual realism 3, curly and coily 3 | Shipped in a game `[PAPER: Kulikov 2025]` |
| Stability 4, speed 5, GPU suitability 5, scalability 4 | Shading in 0.26 to 0.62 ms on consoles `[EXPERIMENTAL: Kulikov 2025]` |
| Code 0, licence 3, integration 3 | Described in slides only |

### Learned high-order scattering

| Score | Reason |
| --- | --- |
| Physical accuracy 3, visual realism 4, curly and coily 3 | Traces the first events and learns the rest `[PAPER: KT 2023, abstract]` |
| Stability 3 | Can drift outside its training data |
| Speed 2, GPU suitability 3, scalability 2 | 40% to 70% faster than path tracing, still offline `[PAPER: abstract]` |
| Code 1, licence 2, integration 1 | Little reusable code found |

## Groom source

Contact quality and GPU suitability do not apply here.

### Artist or procedural groom

| Score | Reason |
| --- | --- |
| Physical accuracy 4 | Roots and rest shape are controlled; likeness depends on the artist |
| Visual realism 5, curly and coily 5 | Covers every style, including braids and coils |
| Stability 5, scalability 5 | No stray roots, any strand count |
| Speed 1 | Days of work per groom |
| Code 4, licence 5, integration 2 | Commercial and open tools; needs a skilled artist |

### DiffLocks, one image

| Score | Reason |
| --- | --- |
| Physical accuracy 3 | F-score 76.5, but 63.8 on hidden regions `[EXPERIMENTAL: SAFE-Hair page]` |
| Visual realism 4, curly and coily 4 | Trained on 40,000 grooms `[PAPER: abstract]` |
| Stability 3 | 5.4% of samples enter the head `[EXPERIMENTAL]` |
| Speed 5, scalability 4 | About 10 s for about 100,000 strands |
| Code 5, licence 0, integration 3 | Released for non-commercial use only `[CODE CHECKED]` |

### GaussianHaircut and MonoHair, video

| Score | Reason |
| --- | --- |
| Physical accuracy 4, visual realism 4 | Many views; F1 of 56.3 at 3 mm for MonoHair `[EXPERIMENTAL]` |
| Curly and coily 3, stability 3 | Curls behind other hair are not evaluated |
| Speed 1, scalability 3 | 136 minutes per subject for MonoHair `[EXPERIMENTAL]` |
| Code 5, licence 0, integration 2 | Released for non-commercial use only `[CODE CHECKED]` |

### EfficientMonoHair, video

| Score | Reason |
| --- | --- |
| Physical accuracy 4, visual realism 4, curly and coily 4 | F1 of 58.4 at 3 mm; orientation slightly below MonoHair `[EXPERIMENTAL]` |
| Stability 3, speed 3, scalability 3 | 23 minutes per subject `[EXPERIMENTAL]` |
| Code 0, licence 1, integration 2 | Repository has no code yet `[CODE CHECKED]` |

### SAFE-Hair, one image

| Score | Reason |
| --- | --- |
| Physical accuracy 4, visual realism 4, curly and coily 4 | F-score 81.7, and 69.8 on hidden regions, best on its benchmark `[EXPERIMENTAL]` |
| Stability 4 | 99.8% of roots valid, 3.9% of samples in the head `[EXPERIMENTAL]` |
| Speed 5, scalability 4 | 4.2 s for 32,768 strands `[EXPERIMENTAL]` |
| Code 5, licence 0, integration 4 | Released, but the checkpoint is non-commercial `[CODE CHECKED]`; 99.6% of exports succeed `[EXPERIMENTAL]` |

HairLRM is not scored, because its project page gives no numbers.
