import subprocess, time, os, json, numpy as np
from sweep import geom, run
from elastica import elastica
out=[]
def cost(m,n,G,k,s,it):
    b=1e9
    for _ in range(3):
        a=time.perf_counter(); run(G,m,n,s,it,k,1,T=40.0); b=min(b,time.perf_counter()-a)
    return b/(40*60)/n*1e9
for L in (0.1,0.3):
    n=32; G=geom(L); D,_,_=elastica(G['G']); l=L/n; os.environ['KA']=repr(1000*G['W']); kb=4*G['EI']/l**2; os.environ['SW']='1'
    ref=run(G,0,n,64,4000,1000*G['W'],T=1.0,traj=True)
    for name,m,kk,sw,cfg in (('XPBD',0,1000*G['W'],1,((4,2),(8,2),(8,4),(16,4),(34,4),(34,8),(68,8))),('SCR',1,kb,1,((4,2),(8,2),(8,4),(16,4),(34,4),(34,8),(68,8))),('direct',2,kb,4,((2,1),(4,1),(8,1),(16,1),(34,1),(34,2)))):
        os.environ['SW']=str(sw)
        for s,it in cfg:
            t=run(G,m,n,s,it,kk,1,T=1.0,traj=True); e=100*np.sqrt(np.mean(np.sum((t-ref)**2,axis=1))); d,w,ln=run(G,m,n,s,it,kk,1); c=cost(m,n,G,kk,s,it)
            out.append(dict(L=int(100*L),solver=name,substeps=s,iters=it,work_ns=round(c),swing=round(e,2),rest=round(100*(d-D),2),stretch=round(100*(ln-1),2))); print(out[-1])
json.dump(out,open('curve.json','w'))
