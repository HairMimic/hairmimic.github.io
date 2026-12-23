import numpy as np, warnings; warnings.filterwarnings('ignore')
from skin import *; from colorimetry import *
c=299792458.
V=__import__('colorimetry')._cm[:,1]
def lcoh(S):          # coherence length = c * integral |gamma(tau)|^2 dtau  (Mandel-Wolf), S on W1 (nm)
    nu=c/(W1*1e-9); Sn=S*(W1*1e-9)**2; o=np.argsort(nu); nu=nu[o]; Sn=Sn[o]   # per-frequency density
    return c*np.trapezoid(Sn**2,nu)/np.trapezoid(Sn,nu)**2*1e6               # um
print('coherence length (um), vacuum path')
for n in ('E','D65','A','LED-B1','LED-B3','LED-B5','LED-V1','LED-RGB1','FL11'): print('  %-9s full spectrum %.2f   weighted by y-bar (what one eye/camera channel sees) %.2f'%(n,lcoh(spd(n)),lcoh(spd(n)*V)))
for nm,fw,c0 in (('single LED die 20 nm',20,460),('single LED die 30 nm',30,530),('red LED 18 nm',18,630),('laser 0.1 nm',.1,532)):
    print('  %-22s lambda^2/dlambda = %.1f um'%(nm,c0**2/fw/1000))
for lam in (450,550,650):
    mp=float(musp(lam,*JACQ)); g=float(g_skin(lam)); ms=mp/(1-g); print('lam %d: mu_s %.0f /cm -> mfp %.0f um ; mu_s\' %.1f -> transport mfp %.0f um ; k*l = %.0f'%(lam,ms,1e4/ms,mp,1e4/mp,2*np.pi*1.4/(lam*1e-3)*1e4/ms))
lt=1e4/float(musp(550,*JACQ)); print('coherent backscatter half-width ~ lambda/(2 pi l*) = %.2e rad = %.4f deg; sun diameter 9.3e-3 rad -> dilution (2w/9.3e-3)^2 = %.1e'%(.55/(2*np.pi*lt),np.degrees(.55/(2*np.pi*lt)),(2*.55/(2*np.pi*lt)/9.3e-3)**2))
print('transverse coherence of sunlight ~ lambda/theta = %.0f um'%(.55/9.3e-3))
# ---------------- thin film: air / sebum / stratum corneum --------------------
def film(d,lam,th0,n1=1.47,n2=1.50,n0=1.0,coh=True):
    s0=np.sin(th0); c0=np.cos(th0); c1=np.sqrt(1-(n0*s0/n1)**2); c2=np.sqrt(1-(n0*s0/n2)**2); R=0
    for pol in 's','p':
        f=(lambda a,ca,b,cb:(a*ca-b*cb)/(a*ca+b*cb)) if pol=='s' else (lambda a,ca,b,cb:(b*ca-a*cb)/(b*ca+a*cb))
        r1=f(n0,c0,n1,c1); r2=f(n1,c1,n2,c2)
        if coh:
            ph=np.exp(2j*2*np.pi*n1*d*c1/lam); r=(r1+r2*ph)/(1+r1*r2*ph); R=R+.5*np.abs(r)**2
        else: R=R+.5*(r1**2+r2**2-2*r1**2*r2**2)/(1-r1**2*r2**2)
    return R*np.ones_like(np.asarray(lam,float))
print('\nthin film: specular reflectance modulation and colour (D65), highlight normalised by a white of the same mean reflectance')
def col(Rspec,base,ill):   # base: diffuse reflectance added; returns Lab relative to white
    return lab(XYZ(Rspec+base,ill,W1.astype(float)),ill)
for n2 in (1.50,1.55):
    r=film(0.3,W1/1000.,0,n2=n2); print(' n_SC=%.2f: F0 no film %.4f, sebum bulk %.4f, film R range %.4f-%.4f'%(n2,((n2-1)/(n2+1))**2,((1.47-1)/2.47)**2,r.min(),r.max()))
    for ill in ('D65','LED-B3','LED-RGB1'):
        m=[]
        for d in np.arange(.05,3.01,.05):
            row=[]
            for sig in (0,.1,.3):          # rms relative thickness variation inside a pixel
                ds=np.clip(d*(1+sig*np.linspace(-2.5,2.5,61)),.001,None); wt=np.exp(-.5*np.linspace(-2.5,2.5,61)**2); wt/=wt.sum()
                Rc=sum(a*film(x,W1/1000.,np.radians(30),n2=n2) for a,x in zip(wt,ds)); Ri=film(d,W1/1000.,np.radians(30),n2=n2,coh=False)
                s=0.7/Ri.mean()          # strong highlight, scaled near white
                hi=float(dE(col(Rc*s,0,ill),col(Ri*s,0,ill)))      # highlight alone
                row.append(hi)
            m.append(row)
        m=np.array(m); d=np.arange(.05,3.01,.05); print('   %-8s max dE2000 of a pure highlight: uniform film %.1f (d=%.2f um); +-10%% %.1f; +-30%% %.1f | at d>1 um: %.1f %.1f %.1f'%(ill,m[:,0].max(),d[m[:,0].argmax()],m[:,1].max(),m[:,2].max(),*m[d>1].max(0)))
