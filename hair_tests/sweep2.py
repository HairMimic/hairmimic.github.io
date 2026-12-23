import os, numpy as np
from sweep import geom, run
from elastica import elastica
for L in (0.1,0.3):
    G=geom(L); D,X,_=elastica(G['G']); print(f"\nL={L} m  Gamma={G['G']:.1f}  ref drop/L={D:.4f}")
    for n in (8,16,32,64):
        l=L/n
        for c in (1,):
            k=c*4*G['EI']/l**2
            os.environ['FTL']='0'
            refT=run(G,0,n,64,3000 if n<64 else 6000,1000*G['W'],T=1.0,traj=True)
            out=[]
            for name,m,init,f in (('SCR',1,1,'0'),('SCR+len',1,1,'1'),('XPBD',0,0,'0')):
                os.environ['FTL']=f
                kk=k if m==1 else 1000*G['W']
                for s,it in ((8,4),(34,4)):
                    d,w,ln=run(G,m,n,s,it,kk,init); t=run(G,m,n,s,it,kk,init,T=1.0,traj=True)
                    rms=np.sqrt(np.mean(np.sum((t-refT)**2,axis=1)))
                    out.append(f"{name} {s}x{it}: {100*(d-D):+6.1f}/{100*rms:5.1f}/{100*(ln-1):+5.1f}")
            os.environ['FTL']='0'
            print(f" n={n:3d} predicted stretch G/(4n^2)={100*G['G']/(4*n*n):5.2f}% | "+' | '.join(out))
print('columns: static drop error %L / dynamic tip RMS %L / length change %')
