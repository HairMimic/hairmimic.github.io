import numpy as np, warnings; warnings.filterwarnings('ignore')
from path_library import *; from skin import *; from fit_measured_skin import mua_layers, L
from colorimetry import *; from mc import run
def wpath(w,m):
    ma=mua_layers(np.array([w]),m,.74,.006,.01,.7,.55,.002)[0]; x=np.log(float(musp(w,*JACQ))); j=int(np.argmin(abs(L.lm-x))); rr,Lp,r,_=L.r[j]; wt=rr*np.exp(-(Lp@ma.astype(np.float32))); tot=Lp.sum(1); o=np.argsort(tot); c=np.cumsum(wt[o])/wt.sum(); return (wt*tot).sum()/wt.sum(), np.interp([.5,.9,.99],c,tot[o]), (wt*r).sum()/wt.sum()
for nm,m in (('light',.022),('dark',.35)):
    for w in (450.,550.,650.): a,b,r=wpath(w,m); print('%-5s %d nm: re-emitted path mean %.1f mm, median %.1f, 90%% %.1f, 99%% %.1f mm; mean exit radius %.2f mm'%(nm,w,10*a,*(10*b),10*r))
# ear path length
for w in (550.,650.):
    ms=float(musp(w,*JACQ))/(1-G); o=run([1.4]*5,[ms]*5,[G]*5,[.006,.11,.08,.11,.006],400000,seed=5,lambert=1,mumin=.12,nbot=1.0); ma=mua_layers(np.array([w]),.022,.74,.01,.01,.7,.55,.002)[0]; v=np.array([ma[1],ma[3],.55*float(mua_base(w)),ma[3],ma[1]],np.float32); k=o[:,0]==2; wt=o[k,1]*np.exp(-(o[k,4:]@v)); print('ear 3.1 mm, %d nm: mean path of transmitted light %.1f mm'%(w,10*(wt*o[k,4:].sum(1)).sum()/wt.sum()))
# independent check of colour maths
from colour.quality.cfi2017 import load_TCS_CIE2017
t=load_TCS_CIE2017(colour.SpectralShape(380,780,5)); sd=colour.SpectralDistribution(dict(zip(t.wavelengths,t.values[:,14])))
for il in ('D65','A','LED-B3'):
    a=colour.sd_to_XYZ(sd,colour.MSDS_CMFS['CIE 1931 2 Degree Standard Observer'],colour.SDS_ILLUMINANTS[il])/100; b=XYZ(t.values[:,14],il,t.wavelengths); print('XYZ check',il,np.round(a,4),np.round(b,4))
print('dE2000 check (Sharma pair 1, expected 2.0425):',round(float(colour.delta_E(np.array([50,2.6772,-79.7751]),np.array([50,0,-82.7485]),method='CIE 2000')),4))
