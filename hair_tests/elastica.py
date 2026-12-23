import numpy as np
from scipy.integrate import solve_bvp
def elastica(G):
    s=np.linspace(0,1,400)
    y=np.zeros((4,s.size)); 
    sol=None
    for g in np.geomspace(min(0.5,G),G,max(2,int(8*np.log10(max(G,1)/0.5))+2)):
        f=lambda s,y,g=g: np.vstack([y[1],-g*(1-s)*np.cos(y[0]),np.cos(y[0]),np.sin(y[0])])
        bc=lambda a,b: np.array([a[0],b[1],a[2],a[3]])
        if sol is None: sol=solve_bvp(f,bc,s,y,tol=1e-8,max_nodes=200000)
        else: sol=solve_bvp(f,bc,sol.x,sol.y,tol=1e-8,max_nodes=200000)
    X,Y=sol.y[2,-1],sol.y[3,-1]
    return Y,X,Y/X
if __name__=='__main__':
    for G in [0.01,0.1,1,10.63,85.0,287.0,1000]:
        Y,X,r=elastica(G); print(f"Gamma={G:8.3f}  drop/L={Y:.5f} reach/L={X:.5f} H/W={r:.5f}  small-G law {G/8:.5f}  large-G law {np.sqrt(G/2):.4f}")
