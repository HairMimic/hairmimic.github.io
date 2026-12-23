# Architecture totals as weight moves from the quality dimensions to speed, GPU suitability and scalability.
import numpy as np
from scores import *
allc={**sim,**opt,**itp,**rec}; mean={'PA','VR','CC','CQ','PF','SC','IE'}
def arch(c,pen=0):
    v=[]
    for i,d in enumerate(D):
        x=[allc[k][i] for k in c if allc[k][i] is not None]; v.append(np.mean(x) if d in mean else min(x))
    v[-1]=max(0,v[-1]-pen); return np.array(v,float)
G,F='Artist or procedural groom','Force-based interpolation'
A=[G,'DER + ADMM (GPU)',F,'Near-field Chiang','Dual scattering, aggregated BCSDF']
B=[G,'Stable Cosserat Rods',F,'Real-time analytic lobes','Baked visibility for multiple scattering']
C=['SAFE-Hair (one image)','Neural integrator','Neural interpolation','Near-field Chiang','Learned high-order scattering']
T=[[G,'DER + ADMM (GPU)',F,'Microfacet elliptical (Huang)','Path-traced multiple scattering'],[G,'Stable Cosserat Rods',F,'Far-field Gaussian (RTXCR)','Dual scattering, aggregated BCSDF'],[G,'Stable Cosserat Rods',F,'Far-field Gaussian (RTXCR)','Baked visibility for multiple scattering']]
arc={'A':arch(A),'B':arch(B),'C':arch(C),'D':np.mean([arch(t,1) for t in T],axis=0)}
s=np.array([0,0,0,0,0,1,1,1,0,0,0],float)
def tot(v,base,x):
    w=np.array(W[base],float); q=np.where(s>0,0,w); f=np.where(s>0,w,0); return float(v@((1-x)*q/q.sum()+x*f/f.sum())*20)
if __name__=='__main__':
    for base in ('Offline film','Desktop real-time','Lightweight','Maximum realism','Commercial feasibility'):
        w=W[base]; own=w[5]+w[6]+w[7]
        xs=np.linspace(0,1,10001); d=[tot(arc['B'],base,x)-tot(arc['D'],base,x) for x in xs]
        cr=next((x for x,y in zip(xs,d) if y>0),None)
        print(f"{base:24s} own share {own}%  B overtakes D at {cr if cr is None else round(100*cr,1)}%")
    for x in range(0,81,10): print(x,{k:round(tot(v,'Offline film',x/100),1) for k,v in arc.items()})
