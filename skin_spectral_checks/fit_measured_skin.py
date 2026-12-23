import numpy as np, pickle, os, warnings; warnings.filterwarnings('ignore')
from path_library import *; from skin import *
from scipy.optimize import least_squares
import colour
from colour.quality.cfi2017 import load_TCS_CIE2017
P='lib.pkl'
if os.path.exists(P): L=pickle.load(open(P,'rb'))
else: L=Lib(N=150000); pickle.dump(L,open(P,'wb'))
WL=np.arange(400,701,10)
def pack(mua,D):            # vessel packaging: blood confined to vessels of diameter D (cm)
    x=np.maximum(mua*D,1e-9); return (1-np.exp(-x))/x
def mua_layers(w,m,beta,Bp,Br,S,kb=1.0,D=0.002,bili=1.0,bc=1.0,base=mua_base):
    b=kb*base(w); wa=0.65*mua_water(w)
    epi=m*(beta*mua_eu(w)+(1-beta)*mua_ph(w))+(1-m)*(b+bc*mua_bc(w,BC_EPI))
    hb=mua_hb(w,S)+mua_bili(w,bili)+mua_bc(w,BC_DERM); hb=hb*pack(hb,D)
    der=lambda B:B*hb+(1-B)*b+wa
    return np.stack([b+0*w,epi,der(Bp),der(Br),0.5*b+0.25*der(Br)*0],1)
def refl_model(w,p,scat): return L.R(musp(w,*scat),mua_layers(w,**p))
def de2000(R1,R2,illum='D65',w=WL):
    from colorimetry import lab_from_R
    return colour.delta_E(lab_from_R(R1,illum,w),lab_from_R(R2,illum,w),method='CIE 2000')
if __name__=='__main__':
    t=load_TCS_CIE2017(colour.SpectralShape(380,780,5)); T=t.values; tw=t.wavelengths
    for ces in (15,18):
        y=np.interp(WL,tw,T[:,ces-1])
        best=None
        for start in ([np.log(.02),.7,np.log(.01),np.log(.01),.7,np.log(.6),np.log(48),.4,.7,np.log(.002),.02],[np.log(.08),.8,np.log(.01),np.log(.006),.6,np.log(.8),np.log(48),.4,.7,np.log(.003),.03]):
            def f(x,ret=False):
                p=dict(m=np.exp(x[0]),beta=x[1],Bp=np.exp(x[2]),Br=np.exp(x[3]),S=x[4],kb=np.exp(x[5]),D=np.exp(x[9])); sc=(np.exp(x[6]),x[7],x[8])
                r=refl_model(WL,p,sc)+x[10]
                return (r,p,sc,x[10]) if ret else r-y
            lo=[np.log(.001),0.5,np.log(.0005),np.log(.0005),.3,np.log(.2),np.log(30),.1,.2,np.log(.0008),0.0]; hi=[np.log(.5),1,np.log(.08),np.log(.05),.98,np.log(1.5),np.log(75),.76,1.2,np.log(.006),0.05]
            s=least_squares(f,start,bounds=(lo,hi),diff_step=0.02,max_nfev=60)
            if best is None or s.cost<best.cost: best=s
        r,p,sc,c=f(best.x,True)
        print('CES%d RMSE %.4f'%(ces,np.sqrt(np.mean((r-y)**2)))); print({k:round(float(v),4) for k,v in p.items()},'scat',np.round(sc,3),'spec const %.3f'%c); print(np.round(y[::3],3)); print(np.round(r[::3],3))
        np.save('fit%d.npy'%ces,np.array([WL,y,r]))
