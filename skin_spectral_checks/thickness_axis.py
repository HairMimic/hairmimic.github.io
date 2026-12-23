"""Section 7.3: at equal melanin x thickness, how much does colour change with epidermal thickness alone?"""
import numpy as np, warnings; warnings.filterwarnings('ignore')
from skin import *; from fit_measured_skin import mua_layers; from colorimetry import *; from mc import run
from concurrent.futures import ThreadPoolExecutor
W=np.arange(400,701,20)
def spec(m,t,N=250000):
    def one(w):
        ms=float(musp(w,*JACQ)); mus=np.array([ms,ms,ms,ms,ms*.5+6])/.22
        o=run([1.5,1.4,1.4,1.4,1.44],mus,[.78]*5,[.0015,t,.020,.150,1e3],N,seed=int(w),mumin=.12,nbot=1.44)
        ma=mua_layers(np.array([float(w)]),m,.74,.006,.01,.7,.55,.002)[0]; k=o[:,0]==1
        return float((o[k,1]*np.exp(-(o[k,4:]@ma.astype(np.float32)))).sum()/len(o))
    with ThreadPoolExecutor(2) as ex: return np.array(list(ex.map(one,W)))
for nm,mt in (('light',.022*.006),('tan',.10*.006),('very dark',.35*.006)):
    l0=lab_from_R(spec(mt/.006,.006),'D65',W)
    print(nm,'dE2000 vs 60 um at equal m*t:',{f'{t*1e4:.0f} um':round(float(dE(l0,lab_from_R(spec(mt/t,t),'D65',W))),2) for t in (.004,.005,.008,.010)},flush=True)
