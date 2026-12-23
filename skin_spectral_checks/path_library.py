"""Path-length library: for a grid of reduced scattering, store per-layer path lengths of exiting photons.
Layers: stratum corneum, living epidermis, papillary dermis, reticular dermis, hypodermis."""
import numpy as np, sys, time
from mc import run
from concurrent.futures import ThreadPoolExecutor
N_IDX=[1.50,1.40,1.40,1.40,1.44]; THICK=[0.0015,0.0060,0.020,0.150,1e3]
MUSP=np.geomspace(14,125,14); G=0.78
def build(N=150000,lam=0,thick=THICK,nidx=N_IDX,seed=11):
    def one(i):
        mp=MUSP[i]; mus=np.array([mp,mp,mp,mp,min(mp,mp*0.5+6)])/(1-G)
        o=run(nidx,mus,[G]*5,thick,N,seed=seed+i,lambert=lam,mumin=0.12,nbot=1.44)
        m=o[:,0]==1
        return (o[m,1].copy(),o[m,4:].copy(),o[m,2].copy(),float((o[:,0]==0).mean()))
    with ThreadPoolExecutor(2) as ex: r=list(ex.map(one,range(len(MUSP))))
    return r,N
class Lib:
    def __init__(s,**k): s.r,s.N=build(**k); s.lm=np.log(MUSP); s.spec=np.mean([x[3] for x in s.r])
    def R(s,musp,mua):            # musp[nw], mua[nw,5] -> diffuse reflectance (specular excluded)
        out=np.zeros(len(musp)); lm=np.log(musp)
        for k,(x,ma) in enumerate(zip(lm,mua)):
            j=int(np.clip(np.searchsorted(s.lm,x)-1,0,len(MUSP)-2)); t=(x-s.lm[j])/(s.lm[j+1]-s.lm[j]); v=[]
            for q in (j,j+1):
                rr,L,_,_=s.r[q]; v.append(float((rr*np.exp(-(L@ma.astype(np.float32)))).sum()/s.N))
            out[k]=v[0]**(1-t)*v[1]**t if min(v)>0 else (1-t)*v[0]+t*v[1]
        return out
if __name__=='__main__':
    t=time.time(); L=Lib(N=50000); print('spec',L.spec,time.time()-t)
    from skin import *
    w=np.arange(400,781,20)
    print(np.round(L.R(musp(w,*JACQ),np.stack([mua_base(w)]*5,1)),3))
