import subprocess, math, os, numpy as np
from elastica import elastica
def geom(L,R=40e-6,E=3e9,rho=1300,g=9.81):
    A=math.pi*R*R; return dict(L=L,R=R,E=E,rho=rho,W=rho*A*g*L,EI=E*math.pi*R**4/4,EA=E*A,G=rho*A*g*L**3/(E*math.pi*R**4/4))
def run(G,m,n,s,it,k,init=0,T=6,exe='./rod',cq=3,damp=6,off=0,traj=False):
    env=dict(os.environ,INIT=str(init),DAMP=str(damp)); 
    if traj: env['TRAJ']='1'
    o=subprocess.run([exe,str(m),str(n),str(G['L']),str(G['R']),str(G['E']),str(G['rho']),str(s),str(it),repr(k),str(cq),str(T),str(off)],capture_output=True,text=True,timeout=600,env=env).stdout
    if traj: return np.array([[float(a) for a in l.split()] for l in o.strip().split('\n')])
    o=o.split(); return float(o[4]),float(o[5]),float(o[7])
if __name__=='__main__':
    G=geom(0.1); D,X,_=elastica(G['G']); print('Gamma',G['G'],'ref drop',D,'reach',X)
    n=16
    for ratio in [30,100,300,1000,1e4]:
        k=ratio*G['W']; l=0.1/n
        print(f"\nk_ax/W={ratio:g}  k_ss/k_bt={k*l*l/(4*G['EI']):.3g}")
        refT=run(G,0,n,64,2000,k,T=1.0,traj=True)
        for name,m,init in (('SCR init=inertial',1,0),('SCR init=adaptive',1,1),('XPBD',0,0)):
            row=[]
            for s,it in ((2,4),(4,4),(8,4),(16,4),(34,4)):
                d,w,ln=run(G,m,n,s,it,k,init); t=run(G,m,n,s,it,k,init,T=1.0,traj=True)
                rms=np.sqrt(np.mean(np.sum((t-refT)**2,axis=1)))
                row.append(f"{s}x{it}: {100*(d-D):+5.1f}/{100*rms:4.1f}")
            print(f"{name:18s}",'  '.join(row))
