# Does a resting contact hold? Step-displacement friction (as in YarnBall's kernel) versus an exact Coulomb projection.
import numpy as np
g=9.81; R=40e-6; rho=1300
def creep(kf,h,Q,N,mu,m,T=60.0):
    v=0.0;x=0.0
    for _ in range(int(round(T/h))):
        # implicit Euler: m (u - h v)/h^2 = Q - min(kf, mu N/|u|) u
        u=(h*v+h*h/m*Q)
        if u/(1+h*h/m*kf)*kf<=mu*N: u=u/(1+h*h/m*kf)
        else: u=max(0.0,u-h*h/m*mu*N)
        v=u/h; x+=u
    return x
def coulomb(h,Q,N,mu,m,T=60.0):
    v=0.0;x=0.0
    for _ in range(int(round(T/h))):
        p=m*v/h+Q; f=min(mu*N,max(p,0.0)); u=(p-f)*h*h/m; v=u/h; x+=u
    return x
seg=0.005; m=rho*np.pi*R*R*seg; W=m*g
print('segment 5 mm, weight %.2e N; load = 50%% of the friction limit, mu=0.3, held for 60 s'%W)
for h in (1/480,1/2040):
    for ratio in (1,10,100,1000):
        kf=ratio*W/0.001  # stiffness giving 1 mm slide under one weight per step
        Q=0.5*0.3*W; print(f" h=1/{round(1/h)} s kf={kf:.2e} N/m  slides {1e3*creep(kf,h,Q,W,0.3,m):8.3f} mm (theory {1e3*Q/kf/h*60:8.3f})   Coulomb projection {1e3*coulomb(h,Q,W,0.3,m):.3f} mm")
