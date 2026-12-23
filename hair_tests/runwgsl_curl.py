import numpy as np, math, subprocess, os
from runwgsl import sim, NV, N, n
def aa(w):
    t=np.linalg.norm(w); s=0.5 if t<1e-12 else math.sin(t/2)/t; return np.array([w[0]*s,w[1]*s,w[2]*s,math.cos(t/2)])
def qm(a,b): return np.r_[a[3]*b[:3]+b[3]*a[:3]+np.cross(a[:3],b[:3]), a[3]*b[3]-a[:3]@b[:3]]
def d3(q): x,y,z,w=q; return np.array([2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)])
D,L=0.01,0.12; p=D/2; a=D/2; b=p/(2*np.pi); k0=a/(a*a+b*b); t0=b/(a*a+b*b); l=L/n
RQ=np.tile([0,0,0,1.0],(NV,1))
for j in range(1,N): sl=0.5*l if j==1 else l; RQ[j]=aa([k0*sl,0,t0*sl])
c=np.hypot(a,b); ang=math.acos(-b/c); Q=np.tile([0,0,0,1.0],(NV,1)); Q[0]=aa([0,ang,0])
for j in range(1,N): Q[j]=qm(Q[j-1],RQ[j])
X=np.zeros((NV,3)); X[0]=-l*d3(Q[0])
for i in range(1,N): X[i+1]=X[i]+l*d3(Q[i])
Y,G,_=sim(L,480,rest=(X.astype(np.float32),Q.astype(np.float32),RQ.astype(np.float32)))
hung=-Y[0,1:,2].min()/L; rest=-X[1:,2].min()/L
turns=L/(2*np.pi*c); o=subprocess.run(['./curl','2',str(float(n/turns)-1e-6),str(L),'40e-6','3e9','1300',str(D),str(p),'1','1000','8','2','8'],capture_output=True,text=True).stdout.split()
from helix import solve; from curls import helix_rest, root, EI, wl
u0,t=helix_rest(D,p,L,600); st=u0+0.02*np.abs(u0).max()*np.random.default_rng(1).normal(size=u0.shape); u,r,s=solve(u0,(1,1,1.0),wl*L**3/EI,root(D,p),start=st,maxiter=40000)
print(f"curl D=1 cm L=12 cm, {n} segments: rest {rest:.4f} | WGSL f32 hung {hung:.4f} | C f64 {o[5]} (n={o[0]}) | 600-element reference {-r[:,2].min():.4f}")
