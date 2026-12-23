import os, numpy as np
from sweep import geom, run
from elastica import elastica
for L in (0.1,0.3):
    G=geom(L); D,X,_=elastica(G['G']); print(f"\nL={L} m  Gamma={G['G']:.1f}  ref drop/L={D:.4f}")
    for n in (16,32,64):
        l=L/n; refT=run(G,0,n,64,3000 if n<64 else 8000,1000*G['W'],T=1.0,traj=True)
        for c in (0.3,1,3):
            k=c*4*G['EI']/l**2; os.environ['KA']=repr(1000*G['W']); out=[]
            for s,it in ((2,2),(4,1),(4,2),(4,4),(8,2),(8,4),(16,4),(34,4)):
                d,w,ln=run(G,2,n,s,it,k,1); t=run(G,2,n,s,it,k,1,T=1.0,traj=True)
                rms=np.sqrt(np.mean(np.sum((t-refT)**2,axis=1)))
                out.append(f"{s}x{it}: {100*(d-D):+5.1f}/{100*rms:4.1f}")
            print(f" n={n:3d} c={c:3g} | "+' | '.join(out)+f" | len {100*(ln-1):+.2f}%")
