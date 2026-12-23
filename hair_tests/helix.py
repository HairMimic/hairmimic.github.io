# Static curvature-based rod solver (piecewise-constant curvature, Super-Helix style) used as the 3D reference.
import numpy as np, numba as nb
from scipy.optimize import minimize
@nb.njit(cache=True)
def expso3(w):
    th=np.sqrt(w[0]**2+w[1]**2+w[2]**2); K=np.zeros((3,3)); K[0,1]=-w[2];K[0,2]=w[1];K[1,0]=w[2];K[1,2]=-w[0];K[2,0]=-w[1];K[2,1]=w[0]
    if th<1e-9: a=1.0;b=0.5
    else: a=np.sin(th)/th; b=(1-np.cos(th))/th**2
    return np.eye(3)+a*K+b*(K@K)
@nb.njit(cache=True)
def shape(u,l,R0):
    n=u.shape[0]; r=np.zeros((n+1,3)); Rm=np.zeros((n,3,3)); rm=np.zeros((n,3)); R=R0.copy()
    for j in range(n):
        H=expso3(0.5*l*u[j]); M=R@H; Rm[j]=M; t=M[:,2]; 
        rm[j]=r[j]+0.5*l*t; r[j+1]=r[j]+l*t; R=M@H
    return r,rm,Rm
@nb.njit(cache=True)
def eg(uf,u0,K,l,R0,G):
    n=u0.shape[0]; u=uf.reshape(n,3); r,rm,Rm=shape(u,l,R0); E=0.0; gr=np.zeros((n,3))
    # lumped weight per element at its midpoint, acting along -z ; units L=1, EI=1, total weight G
    F=np.zeros(3); T=np.zeros(3); w=G*l
    for j in range(n-1,-1,-1):
        d=u[j]-u0[j]; E+=0.5*l*(K[0]*d[0]**2+K[1]*d[1]**2+K[2]*d[2]**2)+w*rm[j,2]
        # moment about rm[j] of all weight strictly beyond the midpoint
        M=T+np.cross(-rm[j],F)
        Ml=Rm[j].T@M
        for a in range(3): gr[j,a]=l*(K[a]*d[a]-Ml[a])
        f=np.array([0.0,0.0,-w]); F+=f; T+=np.cross(rm[j],f)
    return E,gr.reshape(-1)
def solve(u0,K,G,R0,start=None,maxiter=20000,tol=1e-10):
    n=u0.shape[0]; l=1.0/n; x=(u0 if start is None else start).reshape(-1).copy()
    f=lambda z: eg(z,u0,np.asarray(K,float),l,R0,G)
    s=minimize(f,x,jac=True,method='L-BFGS-B',options=dict(maxiter=maxiter,maxfun=4*maxiter,ftol=1e-15,gtol=tol,maxcor=40))
    u=s.x.reshape(n,3); r,_,_=shape(u,l,R0); return u,r,s
DOWN=np.array([[1.,0,0],[0,-1,0],[0,0,-1]]) # d3 points down
HOR=np.array([[0.,0,1],[0,1,0],[-1,0,0]])   # d3 along +x
if __name__=='__main__':
    n=200
    u,r,s=solve(np.zeros((n,3)),(1,1,1/1.5),10.6275,HOR); print('cantilever drop',-r[-1,2],'reach',np.hypot(r[-1,0],r[-1,1]),'expected 0.71498 0.63728')
    # bend-twist: naturally circular rod, clamp pointing down, nu=0.5
    rng=np.random.default_rng(0)
    for turns in (1.0,3.0,5.0):
        phi=2*np.pi*turns; out=[]
        for q in (0.3,0.45,0.55,0.60,0.64,0.70,0.9):
            G=(q*phi)**3; m=int(max(200,80*turns)); u0=np.zeros((m,3)); u0[:,0]=phi
            st=u0+0.3*phi*rng.normal(size=(m,3))*0.1; st[:,2]+=0.5*phi
            u,r,s=solve(u0,(1,1,1/1.5),G,DOWN,start=st)
            c=r-r.mean(0); ev=np.linalg.svd(c,compute_uv=False)**2; out.append(f"{q:.2f}:{'3D' if ev[2]/ev.sum()>1e-5 else '2D'}({np.abs(u[:,2]).max()/phi:.2f})")
        print('turns',turns,' '.join(out))
