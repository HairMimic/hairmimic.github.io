# Budgets: scaling from published measurements, and buffer sizes from an explicit layout.
MB=1/1024**2
print('--- published measurements reduced to common units')
def line(n,v): print(f"{n:78s} {v}")
line('Daviet 2023 Long 10k CT  (3080 Ti)  0.28 s per 24 fps frame, 339k vertices, 40 ADMM it.', f"{0.28/(339e3*40)*1e9:.1f} ns per vertex-iteration incl. contact")
line('Daviet 2023 Long 47k CT             3.5 s, 1.4M vertices, 10M contacts', f"{3.5/(1.4e6*40)*1e9:.1f} ns; {10/1.4:.1f} contacts per vertex")
line('Daviet 2023 Curly 24k CT            0.25 s, 617k vertices, 1.5k contacts', f"{0.25/(617e3*40)*1e9:.1f} ns")
line('Hsu 2025 Afro (3090) 7.0 ms per 30 fps frame, 1.465M vertices, 34 steps x 8 it., no collisions', f"{7.0e-3/(1464704*34*8)*1e12:.1f} ps per vertex-iteration")
line('Hsu 2025 Yarn twist (3090) 32 ms, 65k vertices, 84 x 4 it., with collisions', f"{32e-3/(65065*84*4)*1e12:.0f} ps per vertex-iteration")
line('Hsu 2024 interpolation (4090) 346 us for 1,706,976 vertices', f"{346e-6/1706976*1e12:.0f} ps per vertex")
line('Neuroll 2026 (4080 Laptop) 0.460 ms for 3,000 x 25 vertices; 6.503 ms for 120,000 strands', f"{0.46e-3/75000*1e9:.1f} ns ; {6.503e-3/(120000*25)*1e9:.1f} ns per vertex")
line('MachineGames 2025 whole hair system, Series X 1800p', '1.94 ms with a cap of 2M segments per frame')
print('\n--- simulation cost estimate for the desktop tier (linear scaling, contact excluded)')
unit=7.0e-3/(1464704*34*8)
for guides,v in ((1024,32),(4096,32),(8192,32),(4096,64)):
    # one split-direct pass = 4 orientation sweeps (~4 x half an SCR iteration) + block solve (~2-4 x an SCR iteration)
    for f in (4,6):
        print(f"  {guides} x {v}, 8 substeps, 1 pass, assumed {f} SCR-iteration equivalents per pass: {guides*v*8*f*unit*1e3:.3f} ms per 60 Hz frame on a 3090")
print('\n--- buffers')
def tier(name,sim_s,sim_v,ren_s,ren_v,grid,extra,out_b,hist_b):
    sv=sim_s*sim_v; rv=ren_s*ren_v
    sim=sv*(16+16+16+16+16+16) # pos+radius, prev, vel, quat, rest quat, contact force/weight
    rest=rv*12                 # packed rest rotation 8 B, rest length 2 B, normalised stiffness 2 B
    wt=rv*8                    # guide segment indices and barycentrics, packed
    out=rv*out_b; hist=rv*hist_b; g=grid**3*16
    tot=sim+rest+wt+out+hist+g+extra/MB
    print(f"{name}: sim verts {sv:,}  render verts {rv:,}  sim {sim*MB:.0f} MB  rest {rest*MB:.0f}  weights {wt*MB:.0f}  positions {out*MB:.0f}  history {hist*MB:.0f}  grid {g*MB:.0f}  raster/shade {extra:.0f}  total {tot*MB:.0f} MB")
tier('Desktop ',4096,32,110000,20,64,60,12,4)
tier('Browser desktop GPU',512,32,30000,16,48,40,8,4)
tier('Phone   ',128,16,6000,12,32,12,8,0)
print('\noffline: contacts at 7 per vertex and 3.8M vertices =',7*3.8,'M contacts; Daviet reports 9.4 GB on each of two GPUs for that size')
print('film frame at 24 fps: Daviet settings 4 steps x 10 it.; 8 steps x 40 it. = 8x the solver work -> 47k strands ~',round(3.5*8),'s, 128k strands ~',round(6.78*8),'s per frame (upper bound: collision detection does not scale with iterations)')
