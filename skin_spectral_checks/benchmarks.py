"""Section 8.1: published slab and half-space values, white furnace, zero scattering."""
import numpy as np
from mc import run, refl
from path_library import N_IDX, THICK
o=run([1.0],[90.],[0.75],[0.02],8_000_000,mumin=5.0,lambert=2)
print('matched slab     R %.5f (0.09739)   T %.5f (0.66096)'%(refl(o,[10.]),refl(o,[10.],2)))
r=[]
for s in range(4):
    o=run([1.5],[90.],[0.],[1e6],2_000_000,seed=s+5,mumin=5.0,lambert=2); r.append(refl(o,[10.])+(o[:,0]==0).mean())
print('half-space n=1.5 R %.5f +- %.5f (0.2600)'%(np.mean(r),np.std(r)/2))
o=run([1.4,1.4],[400.,180.],[0.78,0.78],[0.006,0.2],400_000,mumin=1e-9,lambert=1)
print('white furnace    R+T = %.6f'%(o[:,0]<3).mean())
o=run(N_IDX[:4]+[1.44],[1e-6]*5,[0]*5,THICK[:4]+[.5],200000,mumin=.01,nbot=1.44)
print('zero scattering  diffuse R = %.5f'%(o[:,0]==1).mean())
