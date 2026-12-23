import numpy as np, sys
from helix import solve, shape, DOWN
E,R,rho,g,nu=3e9,40e-6,1300,9.81,0.45
EI=E*np.pi*R**4/4; wl=rho*np.pi*R*R*g; GJ=1/(1+nu)
def helix_rest(D,p,L,m):
    a=D/2;b=p/(2*np.pi);k=a/(a*a+b*b);t=b/(a*a+b*b); u=np.zeros((m,3));u[:,0]=k*L;u[:,2]=t*L; return u, L/(2*np.pi*np.hypot(a,b))
def root(D,p):
    # orient the root so that the helix axis points straight down in the rest state
    a=D/2;b=p/(2*np.pi);c=np.hypot(a,b)
    # tangent makes angle with axis: cos=b/c ; rotate about d1 so that the axis is -z
    ca,sa=b/c,a/c
    # Darboux vector (axis) in material frame = (k,0,t)/|.| ; need R0*(axis)=-z
    ax=np.array([a/c,0,b/c]); z=np.array([0,0,-1.]); v=np.cross(ax,z); s=np.linalg.norm(v); co=ax@z
    if s<1e-12: return np.eye(3)
    K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K*((1-co)/s**2)
if __name__=='__main__':
    print('rest = helix of curl diameter D, pitch D/2; hair R=40um E=3GPa; hung height / fibre length; twist on (GJ=0.69EI) and off (GJ=0.01EI)')
    print('coil-spring estimate: extension = W/(2k), k=G d^4/(8 D^3 turns)')
    Gs=E/(2*(1+nu)); d=2*R
    for D in (0.08,0.025,0.01,0.005,0.002):
        for L in (0.05,0.10,0.20,0.30):
            p=D/2; m=int(max(150,48*L/(np.pi*D))); 
            if m>4000: continue
            u0,turns=helix_rest(D,p,L,m); Gam=wl*L**3/EI; R0=root(D,p)
            res=[]
            for tw in (GJ,0.01):
                u,r,s=solve(u0,(1,1,tw),0.0,R0); 
                st=u0+0.02*np.abs(u0).max()*np.random.default_rng(1).normal(size=u0.shape)
                u,r,s=solve(u0,(1,1,tw),Gam,R0,start=st,maxiter=30000)
                res.append((-r[:,2].min(), s.nit))
            r0,_,_=shape(u0,1.0/m,R0); h0=-r0[:,2].min()
            est=(wl*L/(2*Gs*d**4/(8*D**3*max(turns,1e-9))))/L if turns>1 else float('nan')
            print(f"D={100*D:4.1f}cm L={100*L:4.0f}cm turns={turns:5.1f} Gamma={Gam:7.1f}  rest {h0:.3f}  hung {res[0][0]:.3f}  no-twist {res[1][0]:.3f}  spring est {h0+est:.3f}")
