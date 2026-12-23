# Skin spectral checks

Scripts behind every *computed* number in "Spectral skin for a digital human".
Units: wavelength in nm, coefficients in cm^-1, thickness in cm.

## Build

```
pip install numpy scipy colour-science miepython
gcc -O3 -march=native -ffast-math -shared -fPIC -o libskinmc.so skinmc.c -lm
gcc -O3 -march=native -shared -fPIC -o libhero.so hero.c -lm
python3 fit_measured_skin.py     # run first: builds lib.pkl (path-length library, about 50 MB) and the two fits
```

`mitsuba_check.py` also needs `pip install mitsuba`. `bioskin_check.py` also needs
`git clone https://github.com/facebookresearch/BioSkin` in this folder.

## Which script gives which number

| Script | Report section | What it prints |
| --- | --- | --- |
| benchmarks.py | 8.1, 9.1 | Published slab and half-space values, white furnace, zero scattering |
| path_length.py | 1.3 | Three-number absorption against spectral, by path length |
| profiles_and_ear.py | 1.4 | Albedo-matched RGB against spectral: radial profile and ear |
| relighting.py | 1.5, 3.4, 3.5 | RGB relighting error, upsampled spectra, tone table, fit quality |
| blur_and_metamers.py | 1.5, 3.4 | Skin-to-skin metamers, one- and two-lobe blur fits |
| hero_noise.py, hero_events.py | 2.4 | Estimator noise, effective wavelengths by event count, divergence condition |
| fit_measured_skin.py | 3.5 | Fits to CES 15 and CES 18 |
| bioskin_check.py | 3.5 | BioSkin with and without a refractive surface |
| coherence_and_film.py, wave_effects.py | 4.1, 4.3, 4.4 | Coherence length, thin film, polarization, diffraction, fluorescence |
| scattering_theory.py | 4.2 | Melanosome Mie values, collagen fibrils with neighbour interference |
| living_skin.py | 5.1, 9.1 | Colour change by tone for blood, oxygen and strain; limiting cases |
| thickness_axis.py | 7.3 | Whether melanin times thickness is enough as one lookup axis |
| lookup_table.py | 7.3 | Lookup-table interpolation error |
| mitsuba_check.py | 2.4, 7.1, 8.1 | Cross-check against Mitsuba 3, truncated-table trap |
| tables.py, path_statistics.py | 3.1, 5.2, 8.4 | Layer coefficients, roughness from buckling, trial counts, path lengths |

## Data

- `data/hemoglobin_prahl.csv`: S. Prahl's compilation (omlc.org), via MNE-Python
- `data/water_hale_querry.csv`: Hale & Querry 1973, via refractiveindex.info (CC0)
- `data/canon_5d_mkiv_pbrt.csv`: camera responsivities from PBRT-v4 (Apache 2.0)

Bilirubin and beta-carotene spectra in `skin.py` are Gaussian stand-ins built from recalled peak values.
Replace them before studying jaundice or carotenoids.
