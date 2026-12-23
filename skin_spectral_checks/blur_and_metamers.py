import numpy as np, pickle, warnings; warnings.filterwarnings('ignore')
from path_library import *; from skin import *; from fit_measured_skin import mua_layers, L
from colorimetry import *; from scipy.optimize import least_squares
from path_length import Wc
W=np.arange(400,701,10); wc=np.stack([np.interp(W,W1,Wc[:,c]) for c in range(3)],1); wc/=wc.sum(0)
rb=np.r_[0,np.geomspace(.004,3.0,40)]
def cdf(m,B=.01):                      # cumulative reflected energy inside radius r, per camera channel
    ma=mua_layers(W,m,.74,.6*B,B,.7,.55,.002); ms=musp(W,*JACQ); H=[]
    for i in range(len(W)):
        x=np.log(ms[i]); j=int(np.clip(np.searchsorted(L.lm,x)-1,0,len(MUSP)-2)); t=(x-L.lm[j])/(L.lm[j+1]-L.lm[j]); h=0
        for q,wt in ((j,1-t),(j+1,t)):
            rr,Lp,r,_=L.r[q]; h=h+wt*np.histogram(r,rb,weights=rr*np.exp(-(Lp@ma[i].astype(np.float32))))[0]/L.N
        H.append(h)
    H=np.array(H); c=(wc[:,:,None]*H[:,None,:]).sum(0); return np.cumsum(c,1)/c.sum(1,keepdims=True),c.sum(1)
bur=lambda r,d:1-.25*np.exp(-r/d)-.75*np.exp(-r/(3*d))
r=rb[1:]
print('profile fits: max |CDF error| ; energy beyond 3 mm (spectral truth vs fit)')
for nm,m in (('light',.022),('dark',.35)):
    C,al=cdf(m)
    for c,ch in enumerate('RGB'):
        s1=least_squares(lambda p:bur(r,np.exp(p[0]))-C[c],[np.log(.03)]); e1=np.abs(bur(r,np.exp(s1.x[0]))-C[c]).max()
        two=lambda p,r=r:(1/(1+np.exp(p[2])))*bur(r,np.exp(p[0]))+(1-1/(1+np.exp(p[2])))*bur(r,np.exp(p[1]))
        s2=least_squares(lambda p:two(p)-C[c],[np.log(.01),np.log(.08),0.]); e2=np.abs(two(s2.x)-C[c]).max()
        q=np.interp(.3,r,C[c]); print('%-5s %s  Burley d=%.2f mm err %.3f | two-lobe d=%.2f/%.2f mm w=%.2f err %.3f | beyond 3 mm: truth %.3f burley %.3f two-lobe %.3f | mean radius50 %.2f mm'%(nm,ch,10*np.exp(s1.x[0]),e1,10*np.exp(s2.x[0]),10*np.exp(s2.x[1]),1/(1+np.exp(s2.x[2])),e2,1-q,1-bur(.3,np.exp(s1.x[0])),1-two(s2.x,np.array([.3]))[0],10*np.interp(.5,C[c],r)))
# ---- skin-skin metamers vs skin-paint metamers --------------------------------------------------------
W2=np.arange(380,781,10); MP=musp(W2,*JACQ); rng=np.random.default_rng(1)
from concurrent.futures import ThreadPoolExecutor
def smp(_):
    p=(np.exp(rng.uniform(np.log(.01),np.log(.15))),np.exp(rng.uniform(np.log(.003),np.log(.03))),rng.uniform(.4,.95),rng.uniform(.5,1.),rng.uniform(.4,.9)); return p
P=[smp(i) for i in range(1500)]
def ev(p): return L.R(MP,mua_layers(W2,p[0],p[3],.6*p[1],p[1],p[2],p[4],.002))
with ThreadPoolExecutor(2) as ex: Rr=np.array(list(ex.map(ev,P)))
Ld=np.array([lab_from_R(x,'D65',W2) for x in Rr]); La={i:np.array([lab_from_R(x,i,W2) for x in Rr]) for i in ('A','LED-B3','LED-RGB1','FL11')}
best=[]
for i in range(len(P)):
    d=np.sqrt(((Ld-Ld[i])**2).sum(1)); 
    for j in np.where((d<1.2)&(np.arange(len(P))>i))[0]:
        e0=float(dE(Ld[i],Ld[j]))
        if e0<.4: best.append((max(float(dE(La[k][i],La[k][j])) for k in La),e0,i,j))
best.sort(reverse=True); b=np.array([x[0] for x in best]); print('\nskin-skin near-metamer pairs (dE D65<0.4): n=%d, median worst-illuminant dE %.2f, 95th pct %.2f, max %.2f'%(len(b),np.median(b),np.percentile(b,95),b.max())); i,j=best[0][2:]; print('  worst pair',np.round(P[i],3),np.round(P[j],3))
