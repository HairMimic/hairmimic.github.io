import numpy as np
rad=np.pi/180
print('--- strand width in pixels (80 um fibre)')
for name,h_mm,px in (('portrait, 24 cm tall, 4K (2160 lines)',240,2160),('portrait, 24 cm tall, 1080p',240,1080),('portrait, 24 cm tall, 720p web view',240,720),('head and shoulders, 50 cm tall, 4K',500,2160),('eye and hairline close-up, 6 cm tall, 4K',60,2160),('macro, 2 cm tall, 4K',20,2160)):
    s=h_mm/px; print(f"{name:45s} pixel {1000*s:6.0f} um   80 um fibre = {0.08/s:5.2f} px")
print('--- wave optics: how many independent speckle cells the light and lens average')
lam=0.55e-6; d=80e-6
def cells(src_deg,lens_deg,foot_m):
    da=lam/d/rad; dl=lam/foot_m/rad  # azimuthal and longitudinal speckle widths in degrees
    ext=np.hypot(src_deg,lens_deg); return max(1,ext/da)*max(1,ext/dl),da,dl
foot=240e-3/2160
print(f"fibre 80 um: azimuthal cell {lam/d/rad:.2f} deg; footprint along fibre {1e6*foot:.0f} um: longitudinal cell {lam/foot/rad:.2f} deg")
lens=np.degrees(0.047/2.0) # 85 mm f/1.8 at 2 m
phone=np.degrees(0.004/0.5)
for nm,s in (('laser / point source',0.0),('sun or bare LED at 5 m (0.53 deg)',0.53),('5 cm LED at 2 m (1.4 deg)',1.43),('15 cm fresnel at 2 m (4.3 deg)',4.3),('beauty dish 55 cm at 1.5 m (21 deg)',20.8),('softbox 100 cm at 2 m (28 deg)',28.1),('overcast sky (120 deg)',120)):
    a=[1/np.sqrt(cells(s,l,foot)[0]) for l in (0,phone,lens)]
    print(f"{nm:40s} speckle contrast: pinhole {a[0]:.3f}  phone lens {a[1]:.3f}  85mm f/1.8 {a[2]:.3f}")
print('lens angular size: 85mm f/1.8 at 2 m = %.2f deg, phone 4 mm pupil at 0.5 m = %.2f deg'%(lens,phone))
