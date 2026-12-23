"""Section 3.5 trap: Meta's BioSkin decoder against this simulation, with and without a refractive surface.
Needs: git clone https://github.com/facebookresearch/BioSkin   (MIT licence)"""
import numpy as np
from skin import *; from mc import run, refl
sd=load_bioskin(); wl=np.arange(400,781,20)
def model(p,n,N=60000):
    m,B,t,S,b=p; R=[]
    for w in wl:
        mus=musp(w,*BASHK)/(1-g_skin(w)); o=run([n,n],[mus,mus],[g_skin(w)]*2,[t,0.21],N,seed=int(w),lambert=1,mumin=0.1,nbot=n)
        ma=[m*(b*mua_eu(w)+(1-b)*mua_ph(w))+(1-m)*(mua_base_saidi(w)+mua_bc(w,BC_EPI)), B*(mua_hb(w,S)+mua_bili(w)+mua_bc(w,BC_DERM))+(1-B)*mua_base_saidi(w)]
        R.append(refl(o,ma))
    return np.array(R)
for p in ([0.02,0.007,0.010,0.7,0.74],[0.10,0.01,0.010,0.7,0.74],[0.30,0.01,0.012,0.7,0.74],[0.005,0.02,0.008,0.75,0.74]):
    w,y=bioskin_decode(sd,p); yb=np.interp(wl,w,y)
    print(p,'RMSE index-matched %.4f   with n=1.4 surface %.4f'%tuple(np.sqrt(np.mean((model(p,n)-yb)**2)) for n in (1.0,1.4)))
