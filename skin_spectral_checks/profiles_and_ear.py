import numpy as np, pickle, warnings; warnings.filterwarnings('ignore')
from path_library import *; from skin import *; from fit_measured_skin import mua_layers, L
from colorimetry import *; from mc import run
from path_length import Wc, S, E
from scipy.optimize import brentq
W=np.arange(400,701,10); wc=np.stack([np.interp(W,W1,Wc[:,c]) for c in range(3)],1); wc/=wc.sum(0)
rb=np.r_[0,np.geomspace(.01,2.0,24)]; rc=np.sqrt(np.maximum(rb[:-1],rb[1]*.5)*rb[1:]); A=np.pi*(rb[1:]**2-rb[:-1]**2)
def prof(musp_,mua):                          # radial reflectance R(r) [cm^-2] for one wavelength/channel
    x=np.log(musp_); j=int(np.clip(np.searchsorted(L.lm,x)-1,0,len(MUSP)-2)); t=(x-L.lm[j])/(L.lm[j+1]-L.lm[j]); v=[]
    for q in (j,j+1):
        rr,Lp,r,_=L.r[q]; w=rr*np.exp(-(Lp@np.asarray(mua,np.float32))); v.append((np.histogram(r,rb,weights=w)[0]/L.N/A, w.sum()/L.N))
    return v[0][0]*(1-t)+v[1][0]*t, v[0][1]*(1-t)+v[1][1]*t
out={}
for name,m in (('light',.022),('tan',.10),('dark',.35)):
    p=dict(m=m,beta=.74,Bp=.006,Br=.01,S=.7,kb=.55,D=.002)
    ma=mua_layers(W,**p); ms=musp(W,*JACQ)
    P=[prof(ms[i],ma[i]) for i in range(len(W))]; Rr=np.stack([q[0] for q in P]); Rt=np.array([q[1] for q in P])
    tr=(wc[:,:,None]*Rr[:,None,:]).sum(0); tt=(wc*Rt[:,None]).sum(0)
    rgb=[];kk=[]
    for c in range(3):
        msc=(wc[:,c]*ms).sum(); mac=(wc[:,c][:,None]*ma).sum(0)
        k=brentq(lambda k:prof(msc,mac*k)[1]-tt[c],.05,5); kk.append(k); rgb.append(prof(msc,mac*k)[0])
    rgb=np.array(rgb); out[name]=(rc,tr,rgb)
    print('\n%s total albedo camera RGB'%name,np.round(tt,3),'absorption rescale needed to match it',np.round(kk,2)); print(' r(mm)   ratio RGB-renderer / spectral  (R,G,B)')
    for i in range(0,24,2):
        if rc[i]>1.2: break
        print('%6.2f '%(rc[i]*10),np.round(rgb[:,i]/tr[:,i],2), ' spectral red/green ratio %.2f  RGB %.2f'%(tr[0,i]/tr[1,i]/(tt[0]/tt[1]),rgb[0,i]/rgb[1,i]/(tt[0]/tt[1])))
pickle.dump(out,open('exp3.pkl','wb'))
# ----- ear: epidermis / dermis 1.1 mm / cartilage 0.8 mm / dermis / epidermis, total ~3.1 mm -----
print('\nEar transmission (diffuse back light)')
W2=np.arange(420,701,10); wc2=np.stack([np.interp(W2,W1,Wc[:,c]) for c in range(3)],1); wc2/=wc2.sum(0)
def ear_T(ms_,mu_epi,mu_d,mu_c,N,seed):
    mus=ms_/(1-G); o=run([1.4]*5,[mus]*5,[G]*5,[.006,.11,.08,.11,.006],N,seed=seed,lambert=1,mumin=.12,nbot=1.0); m=o[:,0]==2
    return m,o
for name,m in (('light',.022),('tan',.10),('dark',.35)):
    p=dict(m=m,beta=.74,Bp=.01,Br=.01,S=.7,kb=.55,D=.002); ma=mua_layers(W2,**p); ms=musp(W2,*JACQ); T=[]
    cart=.55*mua_base(W2)
    for i,w in enumerate(W2):
        mk,o=ear_T(ms[i],0,0,0,300000,int(w)); vec=np.array([ma[i,1],ma[i,3],cart[i],ma[i,3],ma[i,1]]); T.append(refl_T:=float((o[mk,1]*np.exp(-(o[mk,4:]@vec.astype(np.float32)))).sum()/len(o)))
    T=np.array(T); tru=(wc2*T[:,None]).sum(0)
    # RGB renderer with the albedo-matched channel coefficients from above
    pr=[]
    kk={'light':None}
    ma2=mua_layers(W,**dict(p,Bp=.006)); ms2=musp(W,*JACQ); Rt=np.array([prof(ms2[i],ma2[i])[1] for i in range(len(W))]); tt=(wc*Rt[:,None]).sum(0)
    for c in range(3):
        msc=(wc[:,c]*ms2).sum(); mac=(wc[:,c][:,None]*ma2).sum(0); k=brentq(lambda k:prof(msc,mac*k)[1]-tt[c],.05,5)
        cc=(wc[:,c]*.55*mua_base(W)).sum(); mk,o=ear_T(msc,0,0,0,600000,900+c); vec=k*np.array([mac[1],mac[3],cc,mac[3],mac[1]]); pr.append(float((o[mk,1]*np.exp(-(o[mk,4:]@vec.astype(np.float32)))).sum()/len(o)))
    pr=np.array(pr); print('%-6s spectral T(R,G,B)'%name,np.round(tru,4),' RGB renderer',np.round(pr,4),' ratio',np.round(pr/tru,2),' R/G spectral %.1f RGB %.1f'%(tru[0]/tru[1],pr[0]/pr[1]))
