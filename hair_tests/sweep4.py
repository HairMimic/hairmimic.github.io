import os, numpy as np
from sweep import geom, run
from elastica import elastica
for L,n in ((0.1,16),(0.1,32),(0.2,32),(0.3,32)):
    G=geom(L); D,_,_=elastica(G['G']); l=L/n; os.environ['KA']=repr(1000*G['W']); k=4*G['EI']/l**2
    refT=run(G,0,n,64,3000,1000*G['W'],T=1.0,traj=True); print(f"\nL={L} n={n} Gamma={G['G']:.0f}: dynamic tip RMS %L")
    for sw in (1,2,4,8):
        os.environ['SW']=str(sw); out=[]
        for s,it in ((4,1),(4,2),(8,1),(8,2),(16,1),(16,2)):
            t=run(G,2,n,s,it,k,1,T=1.0,traj=True); out.append(f"{s}x{it}:{100*np.sqrt(np.mean(np.sum((t-refT)**2,axis=1))):5.1f}")
        print(f"  sweeps={sw}: "+'  '.join(out))
    os.environ['SW']='1'
