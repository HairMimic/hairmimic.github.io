import os, numpy as np
from sweep import geom, run
os.environ['SW']='4'; os.environ['TILT']='3'
for L in (0.15,0.30):
    G=geom(L); n=24; l=L/n; os.environ['KA']=repr(1000*G['W']); k=4*G['EI']/l**2
    print(f"L={100*L:.0f} cm small swing (3 deg), no physical damping, first pendulum mode")
    for s,it in ((1,24),(2,16),(4,8),(8,6),(16,4),(34,4),(100,3)):
        t=run(G,2,n,s,it,k,0,T=8.0,damp=0,traj=True); z=t[:,1]; m=np.mean(z[len(z)//2:]); y=z-m
        # fit y = A exp(-r t) cos(w t + p) on the second half onwards by linear prediction (2-tap) at 60 Hz after low-pass
        ker=np.ones(5)/5; y=np.convolve(y,ker,'valid'); a=np.vstack([y[1:-1],y[:-2]]).T; c,_,_,_=np.linalg.lstsq(a,y[2:],rcond=None); ro=np.roots([1,-c[0],-c[1]]); ro=ro[np.argmax(np.abs(ro))]; r=-np.log(abs(ro))*60; w=abs(np.angle(ro))*60
        print(f"  h=1/{60*s:<5d}s  measured decay {r:6.3f} 1/s  omega {w:5.2f}  theory w^2 h/2 = {w*w/(60*s)/2:6.3f}  time to fall to 5%: {3/max(r,1e-6):7.1f} s")
