import subprocess, numpy as np
from helix import solve, shape
from curls import helix_rest, root, EI, wl
def ref(D,L):
    p=D/2; m=int(max(400,96*L/(np.pi*D))); u0,t=helix_rest(D,p,L,m); G=wl*L**3/EI
    st=u0+0.02*np.abs(u0).max()*np.random.default_rng(1).normal(size=u0.shape)
    u,r,s=solve(u0,(1,1,1.0),G,root(D,p),start=st,maxiter=40000); return -r[:,2].min()
for D,L in ((0.025,0.3),(0.01,0.2),(0.005,0.15)):
    R0=ref(D,L); print(f"\ncurl D={100*D}cm L={100*L}cm reference hung/L={R0:.4f} (GJ=EI)")
    for vpt in (3,4,6,8,12,16):
        row=[]
        for m,s,it in ((2,8,2),(2,16,4),(1,34,4)):
            o=subprocess.run(['./curl',str(m),str(vpt),str(L),'40e-6','3e9','1300',str(D),str(D/2),'1','1000',str(s),str(it),'8'],capture_output=True,text=True,timeout=900).stdout.split()
            row.append(f"{'hyb' if m==2 else 'SCR'} {s}x{it}: rest {float(o[4]):.3f} hung {float(o[5]):.3f} len {float(o[6]):.3f}")
        print(f" {vpt:3d}/turn n={o[0]:>4s} | "+' | '.join(row))
