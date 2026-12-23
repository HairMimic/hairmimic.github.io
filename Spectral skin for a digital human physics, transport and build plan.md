# Spectral skin for a digital human: physics, transport and build plan

Dec 23, 2026 · @Thanh - Millionscope

## What decides the result

Spectral transport fixes ears, nostrils, wide shadow edges and LED light. It will not beat MetaHuman by itself: close-up realism is decided first by eyes, animation and skin that responds to strain.

| Finding | Number | Section |
| --- | --- | --- |
| RGB fails in the tails, not in the base colour | With total albedo matched exactly, an RGB random walk on light skin is within 7% up to 0.9 mm from the entry point. A 3.1 mm ear is 27–62% too dark, and 39–82% too dark on very dark skin | 1.4 |
| Correct colour per lamp is nearly free in real time | At fixed epidermal thickness, a 32×32 lookup table per lamp type matches the spectral result to ΔE 0.03. Multiplying RGB is off by 1.1–4.7 | 7.3 |
| Four wavelengths without MIS weights are worse than one | Luminance noise rises 12×. With the weights, light skin needs about 4.5× fewer paths than single-wavelength tracing | 2.4 |
| Interference matters inside the scattering coefficient, not in transport | Daylight stays coherent for about 1 µm; light travels 41–63 µm between scattering events. Neighbouring collagen fibrils still interfere, and that cuts their scattering about 6× | 4 |
| Dark skin needs its own priorities | At 550 nm surface reflection exceeds diffuse reflection. A 20% compression shifts colour by ΔE 4.2 through pigment; an angry flush shifts it by 0.6 | 3.4, 5.1 |

**Evidence tags.** Statements about Wētā or Manuka carry \[DOCUMENTED\], \[INFERRED\] or \[UNKNOWN\]. Numbers are one of three kinds:

- *Computed*: simulated for this report, with the scripts supplied.
- *Sourced*: read in the linked page or its abstract.
- *Recalled*: known from the literature but not re-checked here. Verify these before relying on them.

ΔE means CIEDE2000 throughout. About 1 is a just-visible difference side by side (recalled).

## 1. Why wavelengths instead of RGB

RGB is exact for one bounce under the light in which the albedo was measured. It fails once light has crossed several millimetres of tissue containing blood, or once the lamp changes.

### 1.1 The spectral rendering equation

Averaging Maxwell’s equations over many uncorrelated scatterers gives a transport equation for radiance. In its general form, energy may move between wavelengths:

```latex
L_o(x,\omega_o,\lambda)=L_e(x,\omega_o,\lambda)+\int_{\Omega}\int_{\Lambda} f(x,\omega_i,\omega_o,\lambda_i\to\lambda)\,L_i(x,\omega_i,\lambda_i)\,|n\cdot\omega_i|\,d\lambda_i\,d\omega_i
```

Scattering in skin is elastic apart from weak fluorescence (Section 4.4). Then f = f\_s(λ)·δ(λ\_i − λ), the inner integral vanishes, and every wavelength has its own surface and volume equation:

```latex
\begin{aligned}
L_o(x,\omega_o,\lambda)&=L_e+\int_{\Omega} f_s(x,\omega_i,\omega_o,\lambda)\,L_i(x,\omega_i,\lambda)\,|n\cdot\omega_i|\,d\omega_i\\
(\omega\cdot\nabla)\,L(x,\omega,\lambda)&=-\big[\mu_a(\lambda)+\mu_s(\lambda)\big]L+\mu_s(\lambda)\int_{4\pi}p(\omega'\to\omega,\lambda)\,L(x,\omega',\lambda)\,d\omega'
\end{aligned}
```

L is in W m⁻² sr⁻¹ nm⁻¹, the coefficients μ are in cm⁻¹, and the phase function p integrates to 1 over the sphere. Wavelengths meet only at the sensor.

### 1.2 Spectrum to XYZ to display

```latex
\begin{aligned}
(X,Y,Z)&=K\int(\bar x,\bar y,\bar z)(\lambda)\,L(\lambda)\,d\lambda,\qquad K=683\ \mathrm{lm\,W^{-1}}\\
\begin{bmatrix}R\\G\\B\end{bmatrix}_{\text{linear sRGB}}&=\begin{bmatrix}3.2406&-1.5372&-0.4986\\-0.9689&1.8758&0.0415\\0.0557&-0.2040&1.0570\end{bmatrix}\begin{bmatrix}X\\Y\\Z\end{bmatrix}
\end{aligned}
```

A tone curve and the display transfer function follow. To match a photograph, replace the CIE curves with the measured responsivities of that camera. Manuka does this: it transports light against the photography camera’s responsivities, then converts to XYZ \[DOCUMENTED · [Fascione 2018, §3.2](https://jo.dreggn.org/home/2018_manuka.pdf)\].

### 1.3 Why multiplying RGB fails

An RGB renderer moves the sensor integral inside the product of n scattering events:

```latex
\int S_c(\lambda)\,E(\lambda)\prod_{k=1}^{n}\rho_k(\lambda)\,d\lambda\;\neq\;E_c\prod_{k=1}^{n}\rho_{k,c}
```

For absorption along a path of length ℓ, write ⟨·⟩ for the average over channel c. The cumulant expansion gives the error directly:

```latex
\ln\langle e^{-\mu_a\ell}\rangle_c=-\bar\mu_c\,\ell+\tfrac12\sigma_c^2\ell^2-\dots\qquad\Rightarrow\qquad\frac{T_c^{RGB}}{T_c}\approx e^{-\frac12\sigma_c^2\ell^2}\le1
```

Here σ\_c is the spread of μ\_a inside the channel. The log error grows with the square of path length, and Jensen’s inequality fixes its sign: with channel-averaged coefficients, **RGB is always too dark**. X-ray imaging calls the same effect beam hardening, because the surviving light is the light that absorbs least.

Hemoglobin makes σ\_c large. The molar extinction of oxyhemoglobin is 524,280 cm⁻¹/M at 414 nm, 53,292 at 542 nm and 55,540 at 576 nm. It then drops to 3,200 at 600 nm and 942 at 620 nm ([Prahl’s table](https://omlc.org/spectra/hemoglobin/summary.html), read through the copy shipped in MNE-Python).

That 59-fold cliff between 576 and 620 nm sits inside a camera’s red channel. It does more damage than the three peaks.

*Chart: After 10 mm in dermis, RGB multiplication is 18 to 47% too dark (Computed. Dermis with 1% blood, 70% oxygen saturation, D65, Canon EOS 5D Mark IV responsivities. Bands: 1.3–3.1 mm is the median path at 550–650 nm; 13–20 mm is the mean path through a 3.1 mm ear)*

+ Transmitted light, RGB product as a share of the spectral result
+ Light returned by skin: 1.3 to 3.1 mm
+ Light through an ear: 13.4 to 20.1 mm
+ 1 · 2 · 5 · 10 · 20 · 30
+ Path length in dermis (mm, log scale)
+ Red, 2 mm: 99% of spectral 🔴
+ Red, 3 mm: 97% of spectral 🔴
+ Red, 5 mm: 92% of spectral 🔴
+ Red, 7 mm: 86% of spectral 🔴
+ Red, 10 mm: 74% of spectral 🔴
+ Red, 14 mm: 59% of spectral 🔴
+ Red, 20 mm: 39% of spectral 🔴
+ Red, 25 mm: 27% of spectral 🔴
+ Green, 1 mm: 100% of spectral 🟢
+ Green, 2 mm: 99% of spectral 🟢
+ Green, 3 mm: 98% of spectral 🟢
+ Green, 5 mm: 95% of spectral 🟢
+ Green, 7 mm: 91% of spectral 🟢
+ Green, 10 mm: 82% of spectral 🟢
+ Green, 14 mm: 69% of spectral 🟢
+ Green, 20 mm: 47% of spectral 🟢
+ Green, 25 mm: 30% of spectral 🟢
+ Green, 30 mm: 18% of spectral 🟢
+ Blue, 1 mm: 99% of spectral
+ Blue, 2 mm: 96% of spectral
+ Blue, 3 mm: 92% of spectral
+ Blue, 5 mm: 82% of spectral
+ Blue, 7 mm: 70% of spectral
+ Blue, 10 mm: 53% of spectral
+ Blue, 14 mm: 35% of spectral
+ Blue, 20 mm: 17% of spectral
+ Blue, 25 mm: 8% of spectral
+ Blue, 30 mm: 4% of spectral

The red channel’s effective absorption falls from 1.13 to 0.57 cm⁻¹ as the path grows from 0.1 to 30 mm. No single number can represent both ends.

### 1.4 What that means on a face

This test gives RGB its best case. Each channel’s absorption is rescaled until total albedo matches the spectral result exactly.

| RGB result ÷ spectral result (R / G / B) | Light skin | Very dark skin |
| --- | --- | --- |
| 0.4 mm from the entry point | 1.06 / 1.05 / 1.04 | 1.10 / 1.04 / 1.03 |
| 1.4 mm | 1.00 / 0.94 / 0.81 | 0.85 / 0.75 / 0.46 |
| 3.6 mm | 0.64 / 0.54 / 0.21 | 0.46 / 0.33 / 0.08 |
| Through a 3.1 mm ear | 0.73 / 0.67 / 0.38 | 0.61 / 0.49 / 0.18 |

The base colour is right by construction. The error sits in ears, nostrils and wide shadow edges, where RGB is too dark and too saturated. An artist can retune the radii for one ear under one lamp, but not for all of them.

### 1.5 Metamerism

Two spectra are metamers under D65 when their difference is invisible to all three sensor channels. That says nothing about another lamp:

```latex
\int(R_1-R_2)\,E_{D65}\,S_c\,d\lambda=0\quad(c=1,2,3)\qquad\not\Rightarrow\qquad\int(R_1-R_2)\,E_{LED}\,S_c\,d\lambda=0
```

**Skin rarely mismatches other skin.** Among 393 simulated skin pairs that match under D65 (ΔE below 0.4), the worst difference under tungsten, white LED, RGB LED or fluorescent light was ΔE 0.70, with a median of 0.39.

**Imitations of skin do mismatch.** Make-up, silicone, paint and spectra upsampled from RGB textures lack the hemoglobin bands. The table takes the D65 colour of light skin, rebuilds a spectrum with four published upsamplers, and relights it:

| Upsampler (ΔE against real skin spectrum) | D65 | Tungsten A | White LED-B3 | RGB LED | Fluorescent FL11 |
| --- | --- | --- | --- | --- | --- |
| Jakob & Hanika 2019 | 0.0 | 2.2 | 1.7 | 1.4 | 3.7 |
| Smits 1999 | 0.6 | 1.8 | 1.0 | 1.6 | 1.9 |
| Mallett & Yuksel 2019 | 0.0 | 2.1 | 0.7 | 1.7 | 1.0 |
| Otsu 2018 | 0.0 | 4.8 | 2.4 | 3.0 | 3.2 |

So a spectral renderer fed with an RGB skin texture still gets skin wrong under a new lamp. Drive skin from pigment maps instead.

A plain RGB renderer (albedo × light colour, linear sRGB) is off by ΔE 1.1–4.7 over six skin tones and six lamps, after adapting to each lamp’s white.

## 2. How Manuka-style spectral transport works

Hero wavelength sampling builds each path with one wavelength and re-weights three others on it. In skin those weights are not optional: without them, luminance noise is 12 times higher than with one wavelength.

### 2.1 What is known, and what is not

All five facts in the brief hold up against named sources. No source read for this report gives the physical constants behind the film’s skin.

| Topic | Statement | Tag |
| --- | --- | --- |
| Transport | One wavelength is sampled per path; hero sampling evaluates more with SIMD, and MIS combines them | \[DOCUMENTED · [Fascione 2018](https://jo.dreggn.org/home/2018_manuka.pdf) §3.2, Fig. 7\] |
| Wavelength count | Four in the 2014 method paper; the Manuka paper gives no production count | \[DOCUMENTED · Wilkie 2014 §3.4\]; current count \[UNKNOWN\] |
| Dense media such as skin | Path-traced subsurface with Dwivedi sampling, which biases the walk towards the surface | \[DOCUMENTED · Fascione 2018 §3.4\] |
| Chromatic volumes | Regular tracking instead of null-collision tracking, because hero sampling needs explicit densities | \[DOCUMENTED · Fascione 2018\] |
| Fluorescence | Not implemented in 2018 | \[DOCUMENTED · Fascione 2018\]; today \[UNKNOWN\] |
| Skin colour | Painted density maps for eumelanin and pheomelanin, combined with skin and blood | \[DOCUMENTED · [Guy Williams, Art of VFX](https://www.artofvfx.com/gemini-man-guy-williams-vfx-supervisor-weta-digital/)\] |
| Lighting | Spectral profile of every lamp in the kit, and of the sun, for each setup | \[DOCUMENTED · Williams, Art of VFX\] |
| Pores | Grown with flow maps, then a tetrahedral solve collapses them along pore lines into wrinkles | \[DOCUMENTED · [Williams, befores & afters](https://beforesandafters.com/2019/10/11/procedural-pores-modeling-teeth-messy-fighting-and-other-new-things-weta-digital-did-to-turn-will-smith-into-a-23-year-old/); [fxguide](https://www.fxguide.com/fxfeatured/face-it-will-gemini-man/)\] |
| Blood | Scrunching the face pushes blood out of some areas | \[DOCUMENTED · Williams, befores & afters\]; model, constants and timing \[UNKNOWN\] |
| Layer stack and optical constants for the character | Not given in any source read | \[UNKNOWN\] |

### 2.2 Choosing the wavelengths

The hero is uniform over the visible range Λ. The others are the same value rotated by equal steps (Wilkie 2014, eq. 5):

```latex
\lambda_1\sim\mathcal U[\lambda_{min},\lambda_{max}],\qquad \lambda_j=\lambda_{min}+\Big(\lambda_1-\lambda_{min}+\tfrac{j-1}{C}\Lambda\Big)\bmod\Lambda,\qquad C=4
```

Every path therefore covers the whole spectrum evenly, and most colour noise cancels inside one sample.

**Why only the hero steers.** A path has one direction and one flight distance at each vertex, so one density must generate it. Picking the hero at random is the same as sampling the path from the average of the four densities, by choosing one component first. The other three wavelengths are evaluated on the path they are given.

### 2.3 The MIS estimator

Treat "λ was the s-th member of its set" as sampling technique s, with density p\_s. For any weights that sum to 1 wherever f is non-zero, the estimator is unbiased:

```latex
\mathbb E\Big[\sum_{s=1}^{C}w_s\frac{f}{p_s}\Big]=\sum_{s=1}^{C}\iint w_s\,f\,dX\,d\lambda=\iint f\,dX\,d\lambda=I
```

The balance heuristic w\_s = p\_s / Σp\_k cancels the individual density. With a uniform hero this becomes:

```latex
\langle I\rangle=\frac1N\sum_{i=1}^{N}\sum_{j=1}^{C}\frac{f(X_i,\lambda_i^j)}{\sum_k p(\lambda_i^k)\,p(X_i|\lambda_i^k)}=\frac{\Lambda}{N}\sum_{i=1}^{N}\sum_{j=1}^{C}\frac{\rho_j}{\sum_k\rho_k}\,T_j
```

```latex
\rho_j=\frac{p(X|\lambda_j)}{p(X|\lambda_1)},\qquad T_j=\frac{f(X,\lambda_j)}{p(X|\lambda_j)}
```

The middle form is Wilkie’s equation 11. The right-hand form is the one to implement: carry one throughput T and one density ratio ρ per wavelength. In a scattering medium T is a product of single-scattering albedos, so it never exceeds 1 and the estimate stays bounded.

### 2.4 When scattering depends strongly on wavelength

**Without the weights, variance explodes.** For one exponential free flight, let x be the scattering coefficient of wavelength j divided by the hero’s. The second moment of the unweighted ratio is:

```latex
\mathbb E_h\Big[\Big(\tfrac{p_j}{p_h}\Big)^2\Big]=\frac{x^2}{2x-1}\ \ (x>\tfrac12),\qquad\infty\ \ (x\le\tfrac12)
```

This factor multiplies at every event. Skin reaches the infinite regime: with reduced scattering, x is 0.50 between a 450 nm hero and 650 nm, and 0.34 between 400 and 700 nm.

**With the weights, the estimate stays bounded but the path slowly becomes the hero’s alone.** The effective number of wavelengths is (Σρ)²/Σρ². It decays at a rate set by the divergence per event, −ln x + x − 1.

*Chart: After 32 scattering events in skin, only two of four wavelengths still carry weight (Computed. 64,000 camera paths per curve into two-layer skin (60 µm epidermis, 2.2% melanin, over dermis), 400–700 nm. Each point averages paths with at least that many events and fewer than twice as many)*

+ Effective number of wavelengths per path, hero sampling with MIS, light skin
+ 1 · 4 · 16 · 64 · 256 · 1,024
+ Scattering events before the path leaves the skin (log scale)
+ 1 events: 4 effective wavelengths
+ 2 events: 3.99 effective wavelengths
+ 4 events: 3.98 effective wavelengths
+ 8 events: 3.98 effective wavelengths
+ 16 events: 3.97 effective wavelengths
+ 32 events: 3.95 effective wavelengths
+ 64 events: 3.92 effective wavelengths
+ 128 events: 3.89 effective wavelengths
+ 256 events: 3.83 effective wavelengths
+ 512 events: 3.74 effective wavelengths
+ 1024 events: 3.61 effective wavelengths
+ 1 events: 3.79 effective wavelengths
+ 2 events: 3.56 effective wavelengths
+ 4 events: 3.31 effective wavelengths
+ 8 events: 2.99 effective wavelengths
+ 16 events: 2.57 effective wavelengths
+ 32 events: 2.14 effective wavelengths
+ 64 events: 1.72 effective wavelengths
+ 128 events: 1.4 effective wavelengths
+ 256 events: 1.17 effective wavelengths
+ 512 events: 1.06 effective wavelengths
+ 1024 events: 1.01 effective wavelengths
+ 1 events: 3.71 effective wavelengths
+ 2 events: 3.41 effective wavelengths
+ 4 events: 3.05 effective wavelengths
+ 8 events: 2.61 effective wavelengths
+ 16 events: 2.13 effective wavelengths
+ 32 events: 1.71 effective wavelengths
+ 64 events: 1.39 effective wavelengths
+ 128 events: 1.17 effective wavelengths
+ 256 events: 1.06 effective wavelengths
+ 512 events: 1.01 effective wavelengths
+ Scattering equal at all wavelengths
+ Skin, full phase function
+ Skin, reduced isotropic walk

Measured noise at 64 paths per pixel, light skin:

| Estimator | Colour noise (ΔE) | Luminance noise (std ÷ mean) |
| --- | --- | --- |
| One wavelength | 16.8 | 0.20 |
| Four wavelengths, hero density only | 14.7 | 2.41 |
| Hero with MIS | 7.9 | 0.14 |
| Hero with MIS, reduced isotropic walk | 6.1 | 0.13 |
| Hero with MIS, if skin scattered all wavelengths equally | 3.3 | 0.11 |

Hero sampling with MIS needs about 4.5× fewer paths than one wavelength for equal colour noise on light skin, and 5.5× fewer on very dark skin. It would be 23× if scattering did not depend on wavelength.

**The failure appears in shipping software.** On identical skin coefficients, Mitsuba 3.9.1’s `volpathmis` matched this report’s simulation to ΔE 0.45. Its `volpath`, which has no spectral MIS, came out 14% too dark after 262,000 paths.

**Use the reduced walk in the dermis, not in the epidermis.** It needs five times fewer events per path (105 against 534). Used from the first event, it shifts colour by ΔE 0.7 on light skin and 2.8 on very dark skin.

### 2.5 Shade before hit

Manuka dices geometry into micropolygon grids at about one pixel each and runs all pattern shaders on the grid vertices. It stores compressed BSDF inputs, about 100 bytes for six or seven layers, and only then starts tracing. At a hit, inputs are interpolated and the BSDF is evaluated exactly \[DOCUMENTED · Fascione 2018 §3\].

What this changes for skin:

- **Pores become geometry.** A pore is resolved only while it spans several pixels. Below that, its lost detail must be folded into roughness \[INFERRED · the default rate is about one pixel per micropolygon\].
- **Store pigment, not spectra.** Wavelengths are drawn per path, after shading. The stored data must therefore be concentrations, thickness and roughness \[INFERRED · order of operations\].
- **Strain and blood run once per frame.** The shader sees the posed grid and its neighbours, which is what a strain or wrinkle calculation needs. The paper reports each shading result being reused 4 to 19 times \[DOCUMENTED · Fascione 2018, Table 4\].
- **Nothing stored may depend on the ray.** View-dependent sheen must live in the BSDF, not in the pattern shader \[INFERRED\].

### 2.6 One camera path entering skin

```cpp
// ===== A. Shade before hit: once per frame, before any ray =====
for (Grid G : dice(posedFace, onePixelPerMicropolygon)) {
  F = deformationGradient(G, restPose);  // strain comes from the pose
  displace(G, pores + wrinkles(F));      // real geometry, so it masks
  for (Vertex v : G) {
    J        = areaStretch(F, v);        // below 1 where compressed
    v.m      = melaninMap(v);            // melanosome volume fraction
    v.beta   = eumelaninShare(v);        // 0..1
    v.tEpi   = epidermisMap(v) / J;      // pigment per area rises
    v.B, v.S = bloodState(v);            // Section 5.1
    v.spec   = {alpha1, alpha2, mix};    // two surface lobes
    compressAndStore(v);                 // no wavelengths exist yet
  }
}

// ===== B. One camera path =====
Rgb tracePath(Pixel px) {
  // 1. Hero is uniform, the rest are rotated copies.
  //    SPAN = LMAX - LMIN
  lam[0] = LMIN + xi() * SPAN;
  for (j = 1..3)
    lam[j] = LMIN + fmod(lam[0] - LMIN + j * SPAN / 4, SPAN);
  vec4 T   = 1;                          // throughput f/p
  vec4 rho = 1;                          // p(path|lam[j]) / p(path|hero)
  vec4 L   = 0;

  // 2. Primary hit: fetch stored parameters, handle the surface
  Hit  h = intersect(cameraRay(px));
  Skin s = interpolate(h);
  L += surfaceDirect(h, s.spec, lam);    // both lobes, MIS as in step 5
  // Reflect with probability = lobe albedo, so that weight cancels
  if (xi() < lobeAlbedo(s.spec, h.wo))
    return sensor(L + continueSpecular(h, s, lam), lam);
  w = refractRough(h, s.spec);           // enters the skin
  x = h.p;

  // 3. Pigments become coefficients only now, at these wavelengths
  Layer layer[] = buildLayers(s, lam);   // mu_a, mu_s, g as vec4

  // 4. Random walk: every decision uses component [0], the hero
  k = 0;
  while (true) {
    vec4 mt = layer[k].mua + layer[k].mus;
    t = -log(1 - xi()) / mt[0];          // hero free flight
    b = distanceToInterface(x, w, k);

    if (b < t) {                         // interface before scattering
      rho *= exp(-(mt - mt[0]) * b);     // each wavelength's survival
      x   += b * w;
      if (isSkinSurface(x)) {
        if (xi() >= fresnel(w)) break;   // leaves the skin
        w = reflect(w);                  // internal reflection
      } else {
        k = nextLayer(k, w);             // memoryless: redraw t
      }
      continue;
    }

    x   += t * w;
    rho *= mt / mt[0] * exp(-(mt - mt[0]) * t);  // distance densities
    T   *= layer[k].mus / mt;            // albedo, never above 1
    c    = samplePhase(layer[k].g[0]);   // hero picks the angle
    rho *= phase(layer[k].g, c) / phase(layer[k].g[0], c);
    w    = rotate(w, c, 2 * PI * xi());

    if (max(T) < 0.05) {                 // one roulette for all four
      q = max(T) / 0.1;
      if (xi() >= q) return sensor(L, lam);
      T /= q;
    }
  }

  // 5. Exit: two techniques, four wavelengths, one denominator
  //    (Wilkie 2014, eq. 12)
  for (tech : {lightSampling, exitLobeSampling}) {
    wo  = tech.sample(x, lam[0]);
    den = 0;
    for (j = 0..3)
      den += rho[j] * (pdfLight(wo, lam[j]) + pdfExitLobe(wo, lam[j]));
    f   = exitBtdf(wo) * cosine(wo) * visible(x, wo);
    L  += T * rho * f * Le(wo, lam) / den;
  }
  return sensor(L, lam);
}

// 6. Measured camera curves, not RGB primaries
Rgb sensor(vec4 L, lam) {
  for (c : {r, g, b})
    rgb[c] = SPAN * sum_j(L[j] * S[c](lam[j]));
  return rgb;
}
```

The walk in step 4 is the one that was simulated for the chart and table above.

## 3. Physical model of skin

Five numbers per texel drive skin colour: melanosome fraction m, eumelanin share β, blood fraction B, oxygen saturation S and epidermal thickness t. Scattering and geometry can stay fixed per face region.

### 3.1 Layers

| Layer | Thickness on a face | n | μ\_a at 450 / 550 / 650 nm (cm⁻¹) | μ\_s′ at 450 / 550 / 650 nm (cm⁻¹) | Absorbers |
| --- | --- | --- | --- | --- | --- |
| Sebum film | 0 to over 4 µm; 0.5 µm or less where sebum is low ([Sheu 1999](https://data.zhenzhi.com/details/1/888182114)) | 1.47 (recalled) | about 0 | about 0 | None that show |
| Stratum corneum | 10–20 µm ([review text](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7233816)) | 1.46–1.49 at 30–15% water; 1.55 often quoted for dry tissue (recalled) | 0.67 / 0.25 / 0.16 | 60 / 40 / 31 (assumed same as dermis) | Protein baseline, carotenoids |
| Living epidermis | 40–46 µm on forehead and eyelid ([Chopra 2015](https://doi.org/10.1093/asj/sjv079)) | 1.39 | m = 2.2%: 21 / 9.9 / 5.5; m = 35%: 316 / 154 / 85 | 60 / 40 / 31 | Eumelanin, pheomelanin, β-carotene |
| Papillary dermis | 248 µm in one explant set ([PMC3116716](https://pmc.ncbi.nlm.nih.gov/articles/PMC3116716/table/tbl1)) | 1.39 | B = 0.6%: 2.4 / 1.4 / 0.21 | 60 / 40 / 31 | Oxy- and deoxyhemoglobin, bilirubin |
| Reticular dermis | Whole dermis: 0.76 mm (upper eyelid) to 1.97 mm (lower nasal sidewall) (Chopra 2015) | 1.39 | B = 1%: 3.5 / 2.2 / 0.23 | 60 / 40 / 31 | Same, plus water |
| Hypodermis | Millimetres, varies by site (recalled) | 1.47 ([Yanina 2019](https://doi.org/10.1364/AO.57.004839)) | 0.34 / 0.13 / 0.08 (assumed) | 36 / 26 / 21 (assumed) | Fat, β-carotene |

Indices for wet tissue follow n = 1.514 − 0.184W, with W the water fraction ([Jacques 2013](https://omlc.org/news/dec14/Jacques_PMB2013/Jacques_PMB2013.pdf)).

**Two indices matter to a renderer.** Use the outermost layer, 1.47–1.50, for the surface lobes. Use 1.40 for light trying to leave. At n = 1.4, 53% of diffuse light from below is reflected back inside (computed).

**Anisotropy and phase function.** All scattering layers use g(λ) = 0.62 + 0.29×10⁻³ λ, and μ\_s = μ\_s′/(1 − g). That gives 242 / 181 / 159 cm⁻¹ at 450 / 550 / 650 nm. Henyey–Greenstein is adequate for colour; Section 4.2 derives a better two-part function for the dermis.

### 3.2 Absorption as a function of pigment and blood

```latex
\begin{aligned}
\mu_a^{epi}(\lambda)&=m\,[\beta\,\mu_{eu}+(1-\beta)\,\mu_{ph}]+(1-m)\,[\mu_{base}+\mu_{car}]\\
\mu_a^{derm}(\lambda)&=B\,C(\lambda)\,[S\,\mu_{HbO_2}+(1-S)\,\mu_{Hb}+\mu_{bil}+\mu_{car}]+(1-B)\,\mu_{base}+W\mu_{w}\\
C(\lambda)&=\frac{1-e^{-\mu_{bl}(\lambda)D}}{\mu_{bl}(\lambda)\,D}
\end{aligned}
```

C accounts for blood sitting inside vessels of diameter D instead of being spread evenly. It is the mean absorption across a blood-filled gap of width D, relative to thin blood. For 20 µm vessels C is 0.20 at 415 nm and 0.77 at 577 nm, so leaving it out overstates violet absorption fivefold.

### 3.3 Constants

λ is in nm; coefficients are in cm⁻¹.

| Quantity | Value | Valid range | Source and status |
| --- | --- | --- | --- |
| Eumelanin, inside melanosomes | 6.6×10¹¹ λ^−3.33 | 400–700 nm as published; extended to 380–780 here | Sourced: [Donner & Jensen 2006](https://cseweb.ucsd.edu/~henrik/papers/skin_bssrdf/skin_bssrdf.pdf) eq. 3; [Aliaga 2022](https://arxiv.org/pdf/2201.10695) |
| Pheomelanin, inside melanosomes | 2.9×10¹⁵ λ^−4.75 | Same | Sourced: same papers |
| Bloodless baseline | 0.244 + 85.3 exp\[−(λ − 154)/66.2\] | 400–700 nm | Sourced: Donner & Jensen eq. 5. Measured skin below needs 0.5–0.6 of it |
| Whole blood | 2.303 · ε(λ) · 150 g/L ÷ 64,500 g/mol | 250–1000 nm table | Sourced: Prahl table for ε; Aliaga 2022 for concentration |
| Bilirubin | 0.05 g/L, 584.66 g/mol | 400–520 nm | Concentration sourced (Aliaga 2022). Peak ε of 55,000 cm⁻¹/M near 453 nm recalled |
| β-carotene | 2.1×10⁻⁴ g/L epidermis, 7×10⁻⁵ g/L dermis, 536.87 g/mol | 400–520 nm | Concentrations sourced (Aliaga 2022); spectrum recalled |
| Water | 0.0003 at 500 nm, 0.006 at 700 nm; W = 0.65 in dermis | 380–780 nm | Sourced: Hale & Querry 1973 via refractiveindex.info. Negligible in the visible |
| Reduced scattering | 48.0 \[0.409 (λ/500)^−4 + 0.591 (λ/500)^−0.702\] | Visible to near infrared | Sourced: Jacques 2013, Table 1 mean; standard deviation of 48.0 is 10.6 |
| Anisotropy g | 0.62 + 0.29×10⁻³ λ | 380–780 nm: 0.73–0.85 | Formula recalled (van Gemert 1989); range agrees with Aliaga 2022 (0.73–0.84) |
| m, normal skin | 0.5–40% of epidermal volume |  | Sourced: [BioSkin code](https://github.com/facebookresearch/BioSkin) |
| B, S, β, normal skin | B 0.1–2.25%, S 0.6–0.8, β 0.72–0.76 |  | Sourced: BioSkin code |

Donner & Jensen print their constants in mm⁻¹, so multiply by 10. Their scattering formula has no unit; only mm⁻¹ gives a plausible value (7.3 mm⁻¹ at 500 nm).

### 3.4 Light to very dark skin

| Tone | m | L\* | ITA | Diffuse reflectance 550 / 650 nm | Surface ÷ diffuse at 550 nm |
| --- | --- | --- | --- | --- | --- |
| Very light | 0.7% | 70 | 67° | 0.35 / 0.61 | 0.11 |
| Light | 2.2% | 65 | 47° | 0.29 / 0.53 | 0.14 |
| Medium | 5% | 57 | 21° | 0.22 / 0.43 | 0.18 |
| Tan | 10% | 48 | −5° | 0.15 / 0.32 | 0.27 |
| Brown | 19% | 37 | −28° | 0.08 / 0.21 | 0.50 |
| Very dark | 35% | 25 | −54° | 0.035 / 0.11 | 1.15 |

Computed at B = 1%, S = 0.7. Surface reflection is excluded from L\*; including it adds about 10 to L\* for the darkest tone.

Dark skin is not light skin with a darker texture. Three things change:

- **The surface carries the look.** At 35% melanin, surface reflection exceeds diffuse light at 550 nm. Guy Williams said that without view-dependent pigment response the character “would have looked more like painted latex” \[DOCUMENTED · Art of VFX\].
- **The blur needs two lobes.** One Burley profile per channel misplaces up to 14% of the energy on very dark skin, against 5% on light skin. Two lobes bring that to 1.6%: a narrow one for light turned back in the epidermis, a wide one for the dermis.
- **Melanosome scattering is the least certain number in the model.** Adding 100 cm⁻¹ of μ\_s′ to the epidermis raises reflectance at 550 nm by 15% on light skin and 37% on very dark skin. Calibrate dark tones on measured dark skin, never by extrapolating from light skin.

### 3.5 Against measured skin

*Chart: The layered model follows two measured human skins to within 0.5% reflectance (Measured: the two human-skin samples in the CIE 224 / TM-30 test set (CES 15 and CES 18), as shipped in colour-science 0.4.7. Model: computed, 11 free parameters)*

+ Reflectance against wavelength; the error quoted is the RMSE over 400 to 700 nm
+ Model
+ 542 nm
+ 577 nm
+ oxyhemoglobin bands
+ Wavelength (nm)
+ 400 nm: measured 0.181, model 0.188
+ 410 nm: measured 0.189, model 0.19
+ 420 nm: measured 0.195, model 0.196
+ 430 nm: measured 0.209, model 0.209
+ 440 nm: measured 0.235, model 0.229
+ 450 nm: measured 0.261, model 0.254
+ 460 nm: measured 0.28, model 0.276
+ 470 nm: measured 0.295, model 0.293
+ 480 nm: measured 0.307, model 0.309
+ 490 nm: measured 0.318, model 0.321
+ 500 nm: measured 0.332, model 0.333
+ 510 nm: measured 0.341, model 0.341
+ 520 nm: measured 0.337, model 0.339
+ 530 nm: measured 0.323, model 0.321
+ 540 nm: measured 0.315, model 0.311
+ 550 nm: measured 0.318, model 0.323
+ 560 nm: measured 0.325, model 0.339
+ 570 nm: measured 0.322, model 0.328
+ 580 nm: measured 0.338, model 0.325
+ 590 nm: measured 0.405, model 0.398
+ 600 nm: measured 0.479, model 0.485
+ 610 nm: measured 0.526, model 0.525
+ 620 nm: measured 0.555, model 0.551
+ 630 nm: measured 0.572, model 0.57
+ 640 nm: measured 0.584, model 0.583
+ 650 nm: measured 0.594, model 0.594
+ 660 nm: measured 0.602, model 0.603
+ 670 nm: measured 0.61, model 0.611
+ 680 nm: measured 0.618, model 0.619
+ 690 nm: measured 0.625, model 0.625
+ 700 nm: measured 0.63, model 0.63
+ 400 nm: measured 0.073, model 0.073
+ 410 nm: measured 0.079, model 0.08
+ 420 nm: measured 0.084, model 0.086
+ 430 nm: measured 0.092, model 0.093
+ 440 nm: measured 0.102, model 0.1
+ 450 nm: measured 0.113, model 0.108
+ 460 nm: measured 0.122, model 0.12
+ 470 nm: measured 0.13, model 0.131
+ 480 nm: measured 0.139, model 0.141
+ 490 nm: measured 0.148, model 0.151
+ 500 nm: measured 0.159, model 0.16
+ 510 nm: measured 0.169, model 0.167
+ 520 nm: measured 0.173, model 0.171
+ 530 nm: measured 0.172, model 0.171
+ 540 nm: measured 0.172, model 0.173
+ 550 nm: measured 0.18, model 0.18
+ 560 nm: measured 0.186, model 0.189
+ 570 nm: measured 0.188, model 0.192
+ 580 nm: measured 0.2, model 0.197
+ 590 nm: measured 0.232, model 0.229
+ 600 nm: measured 0.269, model 0.271
+ 610 nm: measured 0.297, model 0.296
+ 620 nm: measured 0.316, model 0.314
+ 630 nm: measured 0.329, model 0.329
+ 640 nm: measured 0.341, model 0.342
+ 650 nm: measured 0.352, model 0.353
+ 660 nm: measured 0.363, model 0.364
+ 670 nm: measured 0.373, model 0.374
+ 680 nm: measured 0.384, model 0.383
+ 690 nm: measured 0.393, model 0.392
+ 700 nm: measured 0.401, model 0.401
+ Lighter sample, CES 15
+ Darker sample, CES 18

|  | Lighter sample | Darker sample |
| --- | --- | --- |
| Spectral RMSE | 0.0048 | 0.0019 |
| ΔE under D65 / A / white LED-B3 / RGB LED | 0.66 / 0.41 / 0.74 / 0.39 | 0.26 / 0.17 / 0.42 / 0.20 |
| Fitted m / reticular B / S | 2.2% / 2.8% / 0.89 | 7.4% / 1.3% / 0.64 |

Eleven parameters were free against 31 wavelengths. The fit shows the model is sufficient, not that each parameter is correct. Two samples are also far too few; Section 8.2 sets the real test.

**A trap with published skin parameters.** Meta’s BioSkin network agrees with this simulation (RMSE 0.01–0.05) only if the skin surface is given no refractive step. With a real n = 1.4 boundary, the same parameters return roughly half the light. Refit them before using them under a dielectric surface. This is inferred from the comparison; the papers do not discuss it.

## 4. Scattering, interference and wave optics

Interference can be ignored while light travels through skin. It cannot be ignored when deriving how strongly collagen scatters. The only visible wave effect is colour in a thin oil film, and only in extreme close-up.

### 4.1 The coherence test

*Chart: Every set light loses its phase before the next scattering event (Computed. Lamps: c∫|γ(τ)|²dτ from the CIE spectra in colour-science. Single dies: λ²/Δλ. Dermis: from the μ\_s and μ\_s′ values in Section 3)*

+ Coherence length of the light against distances travelled in dermis, 450 to 650 nm
+ 1 · 10 · 100
+ Length (µm, log scale)
+ next scattering: 41 to 63 µm
+ direction lost: 165 to 328 µm
+ Daylight D65: 0.8 µm
+ White LED (LED-B3): 1.3 µm
+ RGB LED panel (LED-RGB1): 2.7 µm
+ One green LED die, 30 nm wide: 9.4 µm
+ One red LED die, 18 nm wide: 22 µm

Waves scattered at successive events have lost their phase relation under any lamp used on set, except a laser. Seen through one sensor channel, coherence rises to 2.1–2.6 µm for the continuous sources above, which changes nothing.

This comparison is necessary but not sufficient. Three further checks:

1. **Wave packets are well defined between events.** Wavenumber times free path is 800–900 in dermis. Radiative transfer needs it to be far above 1.
2. **Time-reversed path pairs always interfere**, because they have equal length at any bandwidth. This coherent backscatter peak is about λ/(2πℓ\*) = 0.35 mrad wide. The Sun is 9.3 mrad wide, which dilutes the peak below 0.6%, and only when the camera sits exactly on the light’s axis.
3. **Speckle averages out.** Contrast falls as 1/√M. With about 10 mm of path spread and 1 µm of coherence, M is about 10⁴, so contrast stays near 1% or less.

**Incoherent radiative transfer is valid** for layers and distances much larger than the coherence length, with scatterers far apart compared with the wavelength.

**It breaks down in four cases:**

- Scatterers packed closer than a wavelength, such as collagen fibrils. The fix goes into the coefficient (4.2), not into the path tracer.
- Layers thinner than 1–2 µm, such as sebum (4.3).
- Very narrow light: lasers and laser projectors.
- Ordered fibrils, as in the cornea, where interference removes most scattering. Treat the cornea as clear.

### 4.2 From Mie and Rayleigh theory to μ\_s, g and phase function

For spheres of diameter d at volume fraction f, use Mie efficiencies. For randomly oriented fibrils of radius a, use Rayleigh–Gans scattering with a structure factor S(q) that describes interference between neighbours:

```latex
\begin{aligned}
\mu_s&=\frac32\,\frac{f\,Q_{sca}(d,n,\lambda)}{d}\\
\frac{d\mu_s}{d\Omega}&=\frac{k^4}{16\pi^2}(m^2-1)^2\,\frac{1+\cos^2\theta}{2}\;f\,\frac{\pi^2a^2}{q}\Big[\frac{2J_1(qa)}{qa}\Big]^2S(q),\qquad q=2k\sin\tfrac{\theta}{2}\\
\mu_s&=\int\frac{d\mu_s}{d\Omega}\,d\Omega,\qquad g=\frac1{\mu_s}\int\cos\theta\,\frac{d\mu_s}{d\Omega}\,d\Omega,\qquad p(\theta)=\frac1{\mu_s}\frac{d\mu_s}{d\Omega}
\end{aligned}
```

Here k = 2πn\_m/λ and m is the fibril index over the index of its surroundings n\_m.

**Collagen fibrils** (100 nm wide, n = 1.47 in 1.355, 25% by volume, 500 nm):

| How neighbours are treated | μ\_s (cm⁻¹) | g | μ\_s′ (cm⁻¹) |
| --- | --- | --- | --- |
| Independent scatterers | 456 | 0.53 | 212 |
| Interfering, 30% local packing | 155 | 0.37 | 98 |
| Interfering, 50% local packing | 52 | 0.33 | 35 |
| Interfering, 65% local packing | 16 | 0.34 | 11 |
| Measured Rayleigh-like part of dermis (Jacques 2013) |  |  | 18 |

Fibrils about 0.1 µm apart sit well inside daylight’s 1 µm coherence length, so their waves cancel. Treating them as independent overstates scattering about sixfold at 50% packing. Fibril size and index are recalled values, so read the trend, not the third digit.

**Melanosomes** (spheres in cytoplasm of n = 1.37, 550 nm, per unit of volume fraction f):

| Diameter | n | Q\_sca | g | μ\_s / f (cm⁻¹) | μ\_s′ / f (cm⁻¹) |
| --- | --- | --- | --- | --- | --- |
| 0.30 µm | 1.67 | 0.45 | 0.72 | 22,500 | 6,400 |
| 0.46 µm | 1.67 | 1.14 | 0.84 | 37,100 | 6,000 |
| 0.46 µm | 1.60 | 0.67 | 0.85 | 22,000 | 3,400 |
| 0.80 µm | 1.67 | 2.79 | 0.91 | 52,300 | 4,800 |

At 35% melanin this predicts 1,200–2,200 cm⁻¹ of extra μ\_s′, which would make very dark skin about six times too bright at 550 nm. Real melanosomes must be clumped, lower in contrast, or both. Treat the Mie result as an upper bound and fit epidermal scattering to measured spectra. Melanosome size and index are recalled values.

**What to hand to the path tracer.** Split dermis into two scattering species and mix their phase functions:

| Species | μ\_s′ (cm⁻¹) | g | μ\_s at 500 nm (cm⁻¹) | Phase function |
| --- | --- | --- | --- | --- |
| Fibrils | 19.6 (λ/500)^−4 | 0.33 | 29 | dμ\_s/dΩ above, or Rayleigh |
| Bundles and cells | 28.4 (λ/500)^−0.702 | 0.9 (assumed) | 284 | Henyey–Greenstein |

The mixture has an effective g of 0.85 at 500 nm. The hero wavelength picks the species in proportion to μ\_s; all four wavelengths evaluate the full mixture for their MIS densities.

### 4.3 Sebum as a thin film

The two reflections, air to oil and oil to stratum corneum, interfere when the film is thinner than about 1 µm. A perfectly even 0.55 µm film tints a bare highlight by ΔE 10–19. Facial sebum is not even: its thickness varies from almost nothing to over 4 µm (Sheu 1999).

With 30% thickness variation inside a pixel, the tint of a bare highlight falls to ΔE 2–6. Over real skin, for sources up to three times brighter than a white card, it falls to 0.2–1.2 on light skin and 0.5–3.0 on very dark skin. Above 1 µm of film, colour vanishes.

### 4.4 Ranking the wave effects

| Effect | Order of magnitude | Rank | What to do |
| --- | --- | --- | --- |
| Interference between collagen fibrils | About 6× on their scattering | Essential, but already inside measured μ\_s′ | Use measured coefficients |
| Thin-film colour in sebum | ΔE 0.2–3.0 on skin with uneven film | Subtle, macro only | Add for oily extreme close-ups; skip otherwise |
| Polarization | None for unpolarized lamps. Skylight that is 70% polarized changes its own highlight by 28% at 30° incidence and 70% at 56° | Subtle outdoors; essential in capture | Ignore in rendering; cross-polarize to separate albedo from surface |
| Fluorescence | 0.4% of blue-green light under D65, below 0.2% under LEDs | Negligible; essential under UV | Skip. Rests on a recalled clinical ratio of 2% |
| Surface diffraction | 100 µm furrows: first order at 0.3°, colour split 0.1° | Negligible | Skip; hidden inside any skin highlight |
| Coherent backscatter | Below 0.6%, on axis only | Negligible | Skip |
| Speckle | About 1% or less | Negligible | Skip, except under laser projectors |

## 5. Living skin

One strain map should drive four things: pigment density, blood, roughness and wrinkle geometry. On light skin blood is the visible signal. On dark skin it is pigment density.

### 5.1 Blood, oxygen and pigment under strain

*Chart: On very dark skin, compression shifts colour seven times more than an angry flush (Computed with the Section 3 model at B = 1%, S = 0.7. The 27% rise for anger is the measured value from Jimenez 2010; the compression and press values are chosen examples)*

+ Colour change from neutral skin, CIEDE2000 under D65
+ just visible \[≈ 1\]
+ Angry flush, Very light: 1.71
+ Angry flush, Light: 1.66
+ Angry flush, Medium: 1.49
+ Angry flush, Tan: 1.23
+ Angry flush, Brown: 0.88
+ Angry flush, Very dark: 0.59
+ Angry flush, 0.6 · blood rises 27%
+ 20% compression, Very light: 0.93
+ 20% compression, Light: 1.73
+ 20% compression, Medium: 2.67
+ 20% compression, Tan: 3.54
+ 20% compression, Brown: 3.7
+ 20% compression, Very dark: 4.22
+ 20% compression, 4.2 · pigment per area
+ Firm press, Very light: 7.7
+ Firm press, Light: 7.13
+ Firm press, Medium: 5.98
+ Firm press, Tan: 4.88
+ Firm press, Brown: 3.47
+ Firm press, Very dark: 2.34
+ Firm press, 2.3 · blood falls to 30%

When skin is compressed, the same pigment covers less area, whether the epidermis thickens or folds. The sources read for this report do not mention this effect, and it costs one division per texel.

**One strain map from the rig.** For each triangle, take rest edges e and posed edges e′ in local tangent frames:

```latex
F=[\,e_1'\ \ e_2'\,]\,[\,e_1\ \ e_2\,]^{-1},\qquad J=\det F=\lambda_1\lambda_2
```

J below 1 means compression, and λ₁, λ₂ are the principal stretches. Computing F from the blended mesh covers all 52 ARKit shapes without mapping each one by hand.

**Target state and delay:**

```latex
\begin{aligned}
(m\,t)_{\text{eff}}&=\frac{m_0\,t_0}{J},\qquad B_{eq}=\frac{A\,B_0}{J}\,\exp\!\Big(-\frac{P}{P_0}\Big)\\
\frac{dB}{dt}&=\frac{B_{eq}-B}{\tau},\qquad \tau=\tau_{out}\ \text{if}\ B_{eq}<B,\ \text{else}\ \tau_{in}
\end{aligned}
```

Here A is emotional tone (1 at rest) and P is pressing against bone, teeth or another surface.

This form gives both signs that have been reported. [Jimenez 2010](https://www.iryoku.com/skincolor/downloads/A-Practical-Appearance-Model-for-Dynamic-Facial-Color.pdf) measured more hemoglobin over the cheekbones in a smile, where skin gathers without pressing. Williams describes blood leaving areas that scrunch \[DOCUMENTED · befores & afters\], where it is pressed.

| Parameter | Start value | Status |
| --- | --- | --- |
| A for anger / fear | 1.27 / 0.81 | Sourced: Jimenez 2010, four subjects |
| τ\_out, blood leaving | 0.1–0.2 s | Assumption |
| τ\_in, refill | 0.3–0.5 s after an expression, up to 2 s after firm pressing | 2 s is the usual clinical limit for capillary refill (recalled) |
| τ for blush or pallor | 5–20 s | Assumption |
| P₀ | Set so that B falls to 30% where skin visibly blanches | Calibrate on video |
| S | Static map, 0.6–0.8 | Moving S from 0.7 to 0.5 changes colour by only ΔE 0.3–0.9 (computed), so do not animate it |

**Keep the delay short.** Jimenez and colleagues sampled every 0.25–0.5 s, saw no visible transition between neutral and smile, and left dynamics out. Slow refill belongs to pressed lips and finger contact, not to every smile.

**ARKit shapes that need a pressure value.** Strain comes from the mesh; only pressing needs a hand-set weight.

| ARKit shapes | Region | P | Expected look |
| --- | --- | --- | --- |
| mouthPressLeft/Right, mouthRollLower/Upper, mouthClose | Lips | High | Lips pale, then refill |
| cheekPuff | Cheeks | Medium, with J above 1 | Cheeks pale |
| eyeBlink and eyeSquint together above 0.7 | Lids, outer corners | Medium | Folds darken, pads pale |
| browDownLeft/Right, noseSneerLeft/Right | Between brows, nose bridge | Medium inside folds | Furrows darken, ridges pale |
| mouthSmileLeft/Right, cheekSquintLeft/Right | Cheeks | Near 0 | Cheeks gather and redden |
| browInnerUp, browOuterUpLeft/Right | Forehead | Near 0 | Folds darken |
| mouthPucker, mouthFunnel | Lips | Low | Lips gather and redden |
| All others |  | 0 | Strain only |

ARKit reports no jaw clench, emotion or finger contact. Masseter bulge, blush and touch need their own inputs.

### 5.2 Pores and micro-wrinkles

1. **Paint a flow field** along the skin tension lines, plus a pore density and size map per region.
2. **Grow pores on the 3D surface**, not in UV space, with spacing and shape stretched along the flow. Wētā controlled anisotropy, depth, width and height, and compared small patches with the actor \[DOCUMENTED · befores & afters, fxguide\].
3. **Connect neighbouring pores with furrows** along the flow; stronger lines cut deeper \[DOCUMENTED · fxguide\].
4. **Simulate a thin tetrahedral shell** after animation. Pores collapse along their lines and become wrinkles \[DOCUMENTED · befores & afters\]. Shell thickness, stiffness and solver are \[UNKNOWN\].
5. **For real time, bake the response**: displacement deltas for five strain levels along the flow and five across it, blended per texel by λ₁ and λ₂.

**Effect on roughness.** When a stiff surface layer buckles instead of shortening, arc length fixes the slope variance. With ε\_b the compressive strain taken up by buckling:

```latex
\sigma_{slope}^2=2\,\varepsilon_b\qquad\Rightarrow\qquad\alpha^2=\alpha_0^2+4\,\varepsilon_b
```

Buckling of 1% alone gives α = 0.20, and 3% gives 0.36 (checked against exact arc length). Add it only across the fold, so roughness becomes anisotropic.

**Effect of stretch.** Slope statistics transform with the deformation, Σ′ = F⁻ᵀ Σ F⁻¹. A 10% stretch lowers roughness along that axis by 9%, which is why taut skin shines.

**Normals or roughness?** Detail wider than a pixel goes into displacement and normals; narrower detail goes into Σ. Pass energy between them as the camera moves, or highlights will shimmer.

### 5.3 Surface reflection

- **Two lobes.** A broad lobe for the rough corneocyte surface and a narrow one for the oil film. Donner & Jensen used one Beckmann lobe at 0.35 and tested 0.2–0.4. Start with 0.35 and 0.15 (assumption), mixed by the sebum map, then fit both to the difference between parallel- and cross-polarized photographs.
- **Sebum shines because it smooths.** It lowers normal reflectance slightly, from 0.040 (n = 1.50) to 0.036 (n = 1.47).
- **Sweat** has lower reflectance still, 0.020, but a nearly mirror-smooth surface. Beads need real geometry or high-resolution normals.
- **Peach fuzz** matters at the silhouette and under back light. Use hair strands there and a grazing sheen term elsewhere.

### 5.4 Regions that need their own treatment

| Region | Why it is special | Offline | Real time |
| --- | --- | --- | --- |
| Eyes | Clear refracting cornea over a deep iris, wet lid line. Wētā modelled a separate conjunctiva layer, an eyeball pressed out of round and a dark blue choroid \[DOCUMENTED · Art of VFX, fxguide\] | Refracting cornea, iris at depth, conjunctiva layer, tear strip | Refracted iris lookup, tear-strip mesh, lid contact shadow |
| Eyelids | Thinnest facial dermis, 0.76 mm; slides over the eye | Thin layers over the eyeball | Thin-tissue profile, vein map, slide-driven wrinkles |
| Lips | Thin epidermis, little pigment, much blood, wet inner line, vertical creases | Own m, B and t maps, wet layer, contact pressure | Lip rows in the colour table, wetness mask, P from mouth shapes |
| Ears | Transmitted light travels 13–20 mm; RGB is 27–82% too dark | Full spectral walk with a cartilage layer | Transmission table by thickness, pigment and lamp |
| Nostrils | Many bounces between red walls | Unclamped spectral bounces | Coloured occlusion baked from the offline renderer |

## 6. Where MetaHuman falls short

Per week of effort, the best gains come from skin that responds to strain, tone-aware shading, and eyes. A full spectral renderer for the final image comes last, although you need one as ground truth.

**What MetaHuman ships.** Epic’s [materials page](https://dev.epicgames.com/documentation/metahuman/metahuman-materials-and-textures?lang=en-US) lists baked base colour, normals, a 512×512 scatter map and one packed specular/roughness/metallic/fuzz map. Animated changes come from delta maps, by default 512×512 for colour and 1K for normals. The page mentions no melanin, hemoglobin or spectral rendering.

A third-party [pipeline reference](https://medium.com/@Jamesroha/metahuman-5-6-5-7-pipeline-reference-170d302b078e) adds the subsurface-profile shading model, dual-lobe specular, and wrinkle maps blended by animation curves. MetaHuman was not run or measured for this report.

| Rank | Gap | Cause | Gain (1–5) | Effort (weeks) | Gain ÷ effort |
| --- | --- | --- | --- | --- | --- |
| 1 | Pigment and blood do not follow strain, contact or emotion; colour change is a baked delta | Skin model | 3 | 2 | 1.5 |
| 2 | One RGB blur and one RGB albedo for all tones and lamps | Skin model | 2 | 1.5 | 1.3 |
| 3 | Eyes: lid contact, tear line, blink shape, gaze timing | Animation and captured data | 4 | 4 | 1.0 |
| 4 | Pores fade between wrinkle maps instead of collapsing; roughness does not stretch | Skin model | 4 | 6 | 0.7 |
| 5 | Lips: contact, sticking, pressing pale, inner wetness | Animation and skin model | 3 | 5 | 0.6 |
| 6 | Soft shadow and light bleeding at nostrils, lids and ears | Renderer | 2.5 | 4.5 | 0.6 |
| 7 | Skin moves as one sheet; deeper tissue does not lag | Animation | 3 | 6 | 0.5 |
| 8 | Blended library face instead of one real person’s pores, albedo and expressions | Captured data | 4.5 | 10 | 0.5 |
| 9 | Lighting captured as RGB, not as lamp spectra | Captured data | 1; 3 when matching a plate | 2.5 | 0.4 |
| 10 | Final image not transported spectrally | Renderer | 1 | 12 | 0.1 |

**These scores are judgement, not measurement.** Gain is the expected visible difference in a talking close-up; effort is one experienced person’s time. Replace the gain column with results from the blind test in Section 8.4 as soon as it runs.

Three readings of the table:

- **By cause.** The skin model gives the cheapest gains, captured data and animation the largest, and the renderer the least per week.
- **By size.** If you can afford only one large item, choose a full capture of one real person (rank 8). It improves every other row.
- **Tissue lag has evidence behind it.** Wētā weighted shapes by depth in the skin, so an eye bag keeps moving a frame or two after the lid turns \[DOCUMENTED · Williams, Art of VFX\].

Rank 10 changes when ears are backlit or the shot must match a photographed plate. There, RGB errors of 27–82% are the largest item on the list.

## 7. Implementation plan

Build the offline reference in Mitsuba 3, cross-check it in PBRT-v4, and ship real time in Filament from tables the reference bakes. Filament has no physically based subsurface model, so the skin passes must be written.

### 7.1 Which offline renderer

|  | Mitsuba 3.9.1 | PBRT-v4 | Blender Cycles 5.4 (development) |
| --- | --- | --- | --- |
| Spectral transport | Yes, 4 wavelengths over 360–830 nm | Yes, 4 wavelengths, always on | No. Three channels; a wavelength is sampled only for dispersion |
| Spectral MIS in coloured media | Yes, in `volpathmis` only | Yes | Not applicable |
| Skin as a random walk | Refractive surface with a medium inside; tested here | Same construction | Built in, RGB, with a skin variant |
| g that varies with wavelength | Small plugin needed; `hg` takes one number | Small code change needed | Not applicable |
| Measured camera curves | Through `specfilm` | Built in for several Canon, Nikon and Sony bodies | No |
| Gradients for fitting a real face | Yes | No | No |
| Polarization | Yes | No | No |
| Grooming and artist tools | Basic | Basic | Best |
| Effort to reach the target | Lowest | Low | Highest: closures, volumes and textures all assume three channels |

Checked on 23 December 2026 in the installed Mitsuba 3.9.1 package and in the current source of [PBRT-v4](https://github.com/mmp/pbrt-v4) and [Cycles](https://github.com/blender/cycles).

**Recommendation.** Mitsuba is the main reference because its gradients let you recover pigment maps from photographs. PBRT-v4 is the independent check: two codebases agreeing is stronger evidence than one converging. Keep Cycles for look development and as the RGB baseline.

**Two Mitsuba traps found while testing:**

- Define every coefficient over the full 360–830 nm. A table ending at 380–780 nm made `volpath` return NaN and `volpathmis` lose 16% of luminance with no warning.
- Never use `volpath` for skin; see Section 2.4.

### 7.2 Part A: offline ground truth

1. **One dermis slab.** Gate: published slab benchmarks within 0.3%, and a furnace test of 1 ± 0.001.
2. **All layers, g(λ), two-species dermis.** Look the epidermis up by depth below the surface. A second mesh 50 µm down would intersect the first at every pore. Gate: ΔE below 0.5 against this report’s layered simulation.
3. **Pigment maps** for m, β, B, S and t, turned into coefficients per wavelength. Gate: Section 8.2.
4. **Surface.** Two lobes, displaced pores, fuzz strands. Gate: matches the polarized-difference photographs.
5. **One real face.** Fit the maps by gradient to cross-polarized photographs under measured lamps. Gate: Section 8.3.
6. **Bake the tables** for part B.

Sample with hero wavelength plus MIS, full phase function in the epidermis and the reduced walk below it.

### 7.3 Part B: real time in Filament

*Diagram: Three small baked tables carry the spectral result into every frame (Real-time skin frame in Filament · six passes, three baked tables)*

+ Baked once by the offline spectral renderer
+ Every frame: animation
+ Rig · 52 ARKit weights plus emotion
+ Strain pass · area change and fold direction
+ State pass · blood with delay, fold depth
+ Every frame: shading
+ Irradiance pass · each lamp × its skin colour
+ Two-lobe blur · width follows pigment, blood
+ Composite · detail, highlights, fuzz, ears
+ Skin colour table · 32 × 32 for each lamp type
+ Blur profile table · two lobes per colour channel
+ Transmission table · thickness, pigment, blood
+ Rig → Strain pass
+ Strain pass → State pass
+ State pass → Irradiance pass
+ Irradiance pass → Two-lobe blur
+ Two-lobe blur → Composite
+ Skin colour table → Irradiance pass
+ Blur profile table → Two-lobe blur
+ Transmission table → Composite

**What Filament gives you** (v1.83, [source and documentation](https://github.com/google/filament)):

- Its `subsurface` model says in its own source that the transmission term is not physically based. Do not use it for this.
- Custom surface shading needs the lit model, runs once per light, and returns linear sRGB. It receives the light’s colour but no identifier.
- Up to 256 morph targets, so 52 ARKit shapes fit, and up to 8 colour attachments per render target.
- Lit materials get 9 texture samplers by default. The texture list below uses exactly 9.
- Browsers run on WebGL 2, so write every pass as a fragment pass, not a compute pass.

**What to precompute:**

| Table | Axes | Size | Replaces |
| --- | --- | --- | --- |
| Skin colour | ∛m, ∛B, one table per lamp type | 8 KB each (32×32, RGBA16F) | Albedo × light colour. Interpolation error ΔE 0.03 at worst; an 8×8 table still stays below 0.4 |
| Blur profile | ∛m, ∛B, per lamp type | 6 KB each | One fixed radius per character. Holds two widths and a weight per channel |
| Transmission | Thickness, ∛m, ∛B, per lamp type | 32 KB each | Painted ear glow |

Multiply m by (t/t₀)/J before the lookup, so thickness and compression need no extra axis on light to tan skin. At equal pigment per area, colour stays within ΔE 0.8 from 40 to 100 µm of epidermis. On very dark skin it drifts by up to 1.8, so add a thickness axis there.

Bake with one β and one S per character, plus a second table for lips and freckles. Moving β from 0.74 to 0.60 changes colour by ΔE 0.1 on very light skin and 1.6 on very dark skin.

**No neural network is needed here.** Two axes interpolate almost perfectly. A network earns its cost only when four or more inputs vary at once. BioSkin’s decoder has about 580,000 weights: fine for baking, too heavy per pixel.

**Getting lamp types to the shader.** Pass up to four lamp colours as material parameters and pick the table whose colour matches the current light. Light adds linearly, so summing each lamp times its own table is exact for diffuse reflection. For image-based light, set a fixed mix of lamp types per environment.

**Order of operations.** Apply the colour table per lamp, sum, blur, then restore texture detail by multiplying with sharp ÷ blurred pigment colour. Add highlights after the blur.

| Texture | Desktop | Mobile and web | Contents |
| --- | --- | --- | --- |
| Pigment | 2K | 1K | m, t, lip mask, freckle mask |
| Blood state, updated per frame | 256×256 | 128×128 | B, target B, wetness, contact |
| Strain, updated per frame | 256×256 | 128×128 | λ₁, λ₂, fold direction |
| Base normal | 4–8K | 2K | Large pores and creases |
| Micro detail and wrinkle response | 1K, 10 layers | 512, 6 layers | Normal deltas by strain |
| Surface | 2K | 1K | Sebum, roughness, fuzz, occlusion |
| Thickness | 512 | 256 | Ears, nose, lips |
| Table atlas | 256×256 | 256×256 | The three tables above |
| Blurred light | Screen | Half screen | Output of the blur pass |

**Cost per frame.** These are budget estimates from texture-fetch counts, with the face covering 60% of the screen. Nothing was run on a GPU.

| Pass | Desktop, 4K | Desktop, 1080p | Phone, 1080p |
| --- | --- | --- | --- |
| Strain and state | 0.1 ms | 0.1 ms | 0.3 ms |
| Irradiance, beyond normal lighting | 0.4 ms | 0.1 ms | 0.8 ms |
| Blur | 2.4 ms (34 fetches) | 0.6 ms | 0.7 ms (half size, 22 fetches) |
| Composite | 1.0 ms | 0.3 ms | 1.5 ms |
| Total | about 4 ms | about 1 ms | about 3.3 ms |

The blur row assumes 70 billion effective fetches per second on a mid-range desktop GPU and 10 billion on a high-end phone. The other rows are rougher. Web should cost more than native on the same device; by how much is unknown.

### 7.4 What is lost between A and B

| Effect | A, offline | B, real time | Loss |
| --- | --- | --- | --- |
| Skin colour under a known lamp | Spectral | Table | ΔE 0.03 from the table itself; up to 0.9 on very dark skin if thickness varies between 40 and 60 µm without its own axis |
| Skin colour under an unlisted lamp | Spectral | Nearest table | Up to the RGB error, ΔE 1.1–4.7 |
| Blur on open skin | 3D walk | Two-lobe screen blur | Up to 1.6% of energy misplaced |
| Blur at lips, nostrils, silhouettes | 3D walk | Screen blur has no data behind edges | Not bounded; visible |
| Ears | Spectral walk through cartilage | Slab table by thickness | Right for a flat slab, wrong where folds overlap |
| Colour bleeding in nostrils and mouth corners | Spectral bounces | Baked coloured occlusion | Fixed under moving light |
| Pore self-shadowing | Displaced geometry | Normals and roughness | Flattened at grazing angles |
| Camera response | Any measured camera | One camera baked into the tables | None for that camera |

## 8. Validation

Pass physics first, then spectra, then one photographed face, then viewers. Each stage has a number to hit, so a failure points to one cause. The thresholds are proposals, not industry standards.

### 8.1 Physics

| Test | Pass if | This report’s simulation |
| --- | --- | --- |
| Slab, matched index: μ\_a = 10, μ\_s = 90 cm⁻¹, g = 0.75, 0.2 mm thick | Within 0.3% of R = 0.09739, T = 0.66096 (van de Hulst; recalled) | 0.09728 / 0.66109 |
| Half-space: n = 1.5, μ\_a = 10, μ\_s = 90 cm⁻¹, g = 0 | Within 0.3% of R = 0.2600 (Giovanelli; recalled) | 0.2599 |
| White furnace, no absorption | R + T = 1 ± 0.001 | 1.000000 |
| White furnace in Mitsuba, n = 1.4 | 1 ± 0.002 | 0.998 ± 0.0005 |
| Same skin medium in two renderers | ΔE below 0.5 | 0.45 |
| Surface lobes in a white furnace | Never above 1 at any angle; above 0.98 with multiple-scattering compensation | Not tested |

### 8.2 Spectra, not only RGB

Two public sets cover the range. [ISSA](https://doi.org/10.1038/s41597-025-04857-5) holds 15,256 records from 2,113 people, measured to one protocol in eight countries. [NIST](https://catalog.data.gov/dataset/reference-data-set-of-human-skin-reflectance) holds 100 reference spectra from 250 to 2500 nm. Neither could be downloaded for this report, so only the two spectra in Section 3.5 were tested.

```latex
\mathrm{RMSE}=\sqrt{\frac1N\sum_{i=1}^{N}\big[R_{model}(\lambda_i)-R_{measured}(\lambda_i)\big]^2},\qquad \Delta E_{00}\ \text{under D65, A, LED-B3 and LED-RGB1}
```

- **Free per spectrum:** m, β, B, S and t only. Fix scattering, vessel size and baseline once per dataset; letting them float overfits.
- **Pass:** median RMSE 0.010 and 95th percentile 0.020; median ΔE 1.0 and 95th percentile 2.0 under every lamp.
- **Report by tone group**, from very light to very dark. The worst group must pass, not the average.
- **Check the geometry first.** An instrument that includes surface reflection reads about 0.04 higher than the diffuse part.

### 8.3 One real face under measured light

1. Measure each lamp’s spectrum at the face, and bracket an HDR environment. Wētā recorded both per setup and reached about 24 stops \[DOCUMENTED · Williams, Art of VFX\].
2. Shoot raw on a camera with known responsivities. Keep a colour chart, a grey sphere and a chrome sphere in frame.
3. Capture each pose cross-polarized, parallel-polarized and unpolarized.
4. Fit pigment maps on the cross-polarized set under one daylight-like lamp.
5. **Predict, without refitting,** the same face under tungsten, under RGB LED, and with a backlit ear.

| Region | Measure | Pass |
| --- | --- | --- |
| Colour chart | ΔE median | 1.0. If this fails, calibration is wrong, not skin |
| Cheek and forehead, fitted lamp | ΔE median / 95th percentile | 1.5 / 3 |
| Cheek and forehead, unseen lamps | ΔE median / 95th percentile | 2 / 4 |
| Shadow edge | 10–90% width per channel | Within 10% |
| Backlit ear | Radiance per channel | Within 15% |
| Highlights (parallel minus cross) | Lobe width / peak | Within 10% / 20% |

Step 5 is the test that separates a spectral model from a well-tuned RGB one. A fitted lamp proves nothing.

### 8.4 Blind A/B test

**Clips.** Ten-second talking close-ups of six people spanning light to very dark skin. Each performance exists four ways: real footage, this system, MetaHuman, and this system with RGB transport. The last arm isolates what spectral rendering buys.

**Controls.** Same plate lighting, lens, grade, background and encoding; sound off; random order and side; no viewer sees a performance twice.

| Comparison | Question | Claim to test | Independent trials for 90% power | Pass |
| --- | --- | --- | --- | --- |
| Against real footage | Which one is real? | Real is picked 50 ± 10% of the time | 271 | 90% interval lies inside 40–60% |
| Against MetaHuman | Which looks more real? | Chosen at least 65% of the time | 92 | 95% lower bound above 50% |
| Against own RGB version | Which looks more real? | Chosen at least 60% of the time | 211 | 95% lower bound above 50% |

One viewer’s answers are correlated, so plan at least 40 viewers with 20 trials each. Fit a mixed-effects logistic model with viewer and performance as random effects. Report each tone group separately, and ask viewers which part of the face gave it away.

## 9. Self-check

Units, energy and limiting cases pass. The weakest points are melanosome scattering, the time constants for blood, and everything in Sections 6 and 7.3 that needs a viewer or a GPU.

### 9.1 Checks done

| Check | Result |
| --- | --- |
| Units | All coefficients in cm⁻¹ with λ in nm. Donner & Jensen’s mm⁻¹ values multiplied by 10. Two published benchmarks reproduced (8.1) |
| Energy | Reflected plus transmitted light sums to 1.000000 without absorption |
| Zero melanin | Reflectance at 550 nm rises from 0.29 to 0.39; blood bands stay |
| Zero blood | Rises from 0.29 to 0.47; blood bands vanish |
| Zero melanin and blood | 0.65 at 550 nm, smooth spectrum |
| Zero scattering | 0.1% returned, from index steps between layers only |
| Colour maths | XYZ agrees with the colour-science library to 0.0003; ΔE2000 matches the published test pair (2.0425) |
| Independent code | Mitsuba agrees to ΔE 0.45; BioSkin to RMSE 0.01–0.05 with an index-matched surface |

### 9.2 Assumptions that would change the result

| Assumption | What moves if it is wrong | How to settle it |
| --- | --- | --- |
| Epidermis scatters like dermis (Donner & Jensen use different amounts in the two layers) | Dark-skin reflectance: 37% per extra 100 cm⁻¹ | Fit measured very dark skin |
| Pigment per unit of tissue is conserved under strain | The ΔE 4.2 for compression, and rank 1 in Section 6 | Cross-polarized video of a frowning forehead with tracked dots |
| Blood sits in evenly spread 20 µm vessels | Violet absorption, up to 5× at 415 nm | Fit the 400–450 nm range |
| Ear is a flat slab: 1.1 mm dermis, 0.8 mm bloodless cartilage, 1.1 mm dermis | The 27–82% ear error | Photograph a backlit ear next to a chart |
| RGB is represented by one Canon camera under D65 | Size of the RGB error, not its sign | Repeat with your camera’s curves |
| Blood leaves in 0.1–0.2 s and returns in under 0.5 s | Expression timing | Video at 60 fps or more |
| Melanosome and fibril size and index | The Mie numbers in 4.2 | Literature check, then spectral fits |
| Fluorescence emits 2% of the excitation light it meets, per nm | The 0.4% estimate | Spectrometer reading under a UV lamp |
| Gain and effort scores | The ranking in Section 6 | Blind test, Section 8.4 |
| Assumed GPU throughput | All costs in 7.3 | Profile the blur pass first, on the target phone |

### 9.3 Not verified

- **Recalled values, not re-checked here:** sebum index 1.47; dry stratum corneum index 1.55; the g(λ) formula; bilirubin and β-carotene spectra; melanosome and fibril size and index; the 2 s refill limit; the fluorescence ratio; the benchmark reference values; the ΔE ≈ 1 visibility threshold.
- **Not run:** PBRT-v4 and Cycles were read as source code only. Filament passes were designed, not built. MetaHuman was not rendered.
- **Not reachable:** the ISSA and NIST spectra, so the model has met two measured skins, not fifteen thousand.
- **Machine-read sources:** details of Fascione 2018, Donner & Jensen 2006, Aliaga 2022, Jacques 2013, Jimenez 2010 and the interviews were extracted by software. Check section and equation numbers against the originals before quoting them in print.

## Sources

**Transport and Manuka**

- Wilkie, Nawaz, Droske, Weidlich & Hanika 2014, Hero Wavelength Spectral Sampling (the PDF supplied with the brief)
- [Fascione et al. 2018, Manuka: A Batch-Shading Architecture for Spectral Path Tracing](https://jo.dreggn.org/home/2018_manuka.pdf)
- Interviews with Guy Williams: [Art of VFX](https://www.artofvfx.com/gemini-man-guy-williams-vfx-supervisor-weta-digital/), [befores & afters](https://beforesandafters.com/2019/10/11/procedural-pores-modeling-teeth-messy-fighting-and-other-new-things-weta-digital-did-to-turn-will-smith-into-a-23-year-old/), [fxguide](https://www.fxguide.com/fxfeatured/face-it-will-gemini-man/)

**Skin optics**

- [Donner & Jensen 2006, A Spectral BSSRDF for Shading Human Skin](https://cseweb.ucsd.edu/~henrik/papers/skin_bssrdf/skin_bssrdf.pdf)
- [Aliaga et al. 2022, Estimation of Spectral Biophysical Skin Properties](https://arxiv.org/pdf/2201.10695)
- [Aliaga et al. 2023, A Hyperspectral Space of Skin Tones](https://diglib.eg.org/handle/10.1111/cgf14887) (abstract) and its [BioSkin code](https://github.com/facebookresearch/BioSkin)
- [Jacques 2013, Optical properties of biological tissues: a review](https://omlc.org/news/dec14/Jacques_PMB2013/Jacques_PMB2013.pdf)
- [Prahl, hemoglobin extinction table](https://omlc.org/spectra/hemoglobin/summary.html), through the copy in [MNE-Python](https://github.com/mne-tools/mne-python)
- [Hale & Querry 1973](https://doi.org/10.1364/AO.12.000555) and [Yanina et al. 2019](https://doi.org/10.1364/AO.57.004839), through [refractiveindex.info](https://github.com/polyanskiy/refractiveindex.info-database)
- [Jimenez et al. 2010, A Practical Appearance Model for Dynamic Facial Color](https://www.iryoku.com/skincolor/downloads/A-Practical-Appearance-Model-for-Dynamic-Facial-Color.pdf)

**Anatomy** (abstracts and tables only)

- [Chopra et al. 2015, facial skin thickness](https://doi.org/10.1093/asj/sjv079)
- [Sheu et al. 1999, skin surface lipid film](https://data.zhenzhi.com/details/1/888182114)
- [Skin explant layer thickness, PMC3116716](https://pmc.ncbi.nlm.nih.gov/articles/PMC3116716/table/tbl1)

**Measured skin**

- [ISSA 2025](https://doi.org/10.1038/s41597-025-04857-5) (abstract); [NIST reference data set](https://catalog.data.gov/dataset/reference-data-set-of-human-skin-reflectance) (catalogue entry)
- CES 15 and CES 18, CIE lamp spectra and observer: [colour-science 0.4.7](https://github.com/colour-science/colour)

**Engines**

- [MetaHuman materials and textures](https://dev.epicgames.com/documentation/metahuman/metahuman-materials-and-textures?lang=en-US), Epic Games
- [Filament](https://github.com/google/filament), [PBRT-v4](https://github.com/mmp/pbrt-v4) and [Cycles](https://github.com/blender/cycles) source, 23 December 2026
- Mitsuba 3.9.1, installed package
