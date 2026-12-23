"""Section 4: melanosome (Mie sphere) and collagen fibril (Rayleigh-Gans cylinder with 2-D hard-disc structure factor)."""
import numpy as np, miepython as mp
from scipy.special import j0,j1
from skin import *
def mie(m,d_um,lam_nm,n_med):       # efficiencies and g, scalar
    lam=lam_nm/1000.
    f=getattr(mp,'efficiencies',None)
    qe,qs,qb,g=(f(m,d_um,lam,n_env=n_med) if f else mp.mie(m/n_med,np.pi*d_um*n_med/lam)); return qe,qs,g
print('miepython',mp.__version__)
print('--- melanosome: equivalent sphere, n=1.65-1.70 in cytoplasm n=1.37; k from mu_a=6.6e11 lam^-3.33')
for d,nr in ((0.30,1.67),(0.46,1.67),(0.46,1.60),(0.80,1.67)):
    for lam in (450,550,650):
        k=float(mua_eu(lam))*1e-7*lam/(4*np.pi)*1.0       # cm^-1 -> nm^-1
        qe,qs,g=mie(complex(nr,-k),d,lam,1.37); 
        mus=1.5*qs/(d*1e-4); mua_=1.5*(qe-qs)/(d*1e-4)       # per unit volume fraction, cm^-1
        print('d=%.2f um n=%.2f lam=%d k=%.4f Qsca=%.2f Qabs=%.3f g=%.2f | mu_s/f=%.3g mu_s(1-g)/f=%.3g mu_a/f=%.0f (input %.0f) cm^-1'%(d,nr,lam,k,qs,qe-qs,g,mus,mus*(1-g),mua_,mua_eu(lam)))
def S2D(q,D,eta):                   # Rosenfeld hard-disc structure factor, D = diameter
    x=np.maximum(q*D/2,1e-6); chi=(1+eta)/(1-eta)**3; G_=(1-eta)**-1.5; A=(1+(2*eta-1)*chi+2*eta*G_)/eta; B=((1-eta)*chi-1-3*eta*G_)/eta
    return 1/(1+4*eta*(A*(j1(x)/x)**2+B*j0(x)*j1(x)/x+G_*j1(2*x)/x))
def fibril(lam_nm,d_nm,nf,nm,fv,eta=None):
    k=2*np.pi*nm/(lam_nm/1000.); a=d_nm/2000.; m=nf/nm; th=np.linspace(1e-3,np.pi,4000); mu=np.cos(th); q=2*k*np.sin(th/2)
    F=2*j1(q*a)/(q*a); Sf=S2D(q,2*a,eta) if eta else 1.0
    ds=k**4/(16*np.pi**2)*(m*m-1)**2*(1+mu**2)/2*fv*np.pi*a*a*np.pi/q*F**2*Sf      # um^-1 sr^-1
    w=2*np.pi*np.sin(th); mus=np.trapezoid(ds*w,th); g=np.trapezoid(ds*w*mu,th)/mus; return mus*1e4,g
print('\n--- collagen fibrils: S(0) check eta=.5 ->',S2D(np.array([1e-4]),.1,.5)[0],'expected',(0.5)**3/1.5)
print('target: Rayleigh-like part of measured dermis mu_s\' at 500 nm = 43.6*0.41 = %.1f cm^-1; total 43.6'%(43.6*.41))
for d in (40,80,100,120):
    for nf in (1.42,1.47):
        r=[]
        for eta in (None,.3,.5,.65):
            mus,g=fibril(500,d,nf,1.355,.25,eta); r.append('%s: mus %.0f g %.2f mus\' %.0f'%('independent' if eta is None else 'eta %.2f'%eta,mus,g,mus*(1-g)))
        print('d=%d nm nf=%.2f |'%(d,nf),' | '.join(r))
print('\nwavelength exponent of fibril mu_s\' between 450 and 650 nm')
for d in (40,100):
    for eta in (None,.5):
        v=[np.prod([fibril(l,d,1.45,1.355,.25,eta)[0],1-fibril(l,d,1.45,1.355,.25,eta)[1]]) for l in (450,650)]; print(d,eta,'b = %.2f'%(np.log(v[0]/v[1])/np.log(650/450)))
