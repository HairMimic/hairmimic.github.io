import numpy as np, pickle, warnings; warnings.filterwarnings('ignore')
from path_library import *; from skin import *; from fit_measured_skin import mua_layers, L
from colorimetry import *; from scipy.interpolate import RegularGridInterpolator as RGI
W=np.arange(380,781,10); rng=np.random.default_rng(3)
MP=musp(W,*JACQ); sub=20000
# fast evaluator with subsampled photon library (common random numbers => smooth in parameters)
small=[(r[0][:],r[1][:],None,None) for r in L.r]
def Rfast(m,B,S=.7,beta=.74): return L.R(MP,mua_layers(W,m,beta,.6*B,B,S,.55,.002))
mlo,mhi,blo,bhi=.003,.45,.001,.05
def lin(ill,R): 
    M=colour.RGB_COLOURSPACES['ACEScg'].matrix_XYZ_to_RGB; return M@XYZ(R,ill,W)
Mi=np.linalg.inv(colour.RGB_COLOURSPACES['ACEScg'].matrix_XYZ_to_RGB)
import time; t=time.time()
G64=32; um=np.linspace(mlo**(1/3),mhi**(1/3),G64); ub=np.linspace(blo**(1/3),bhi**(1/3),G64)
from concurrent.futures import ThreadPoolExecutor
def cell(a): i,j=a; R=Rfast(um[i]**3,ub[j]**3); return [lin(il,R) for il in ('D65','LED-RGB1')]
with ThreadPoolExecutor(2) as ex: T=np.array(list(ex.map(cell,[(i,j) for i in range(G64) for j in range(G64)]))).reshape(G64,G64,2,3)
pickle.dump((um,ub,T),open('lut.pkl','wb')); print('LUT built %.0fs'%(time.time()-t))
tests=[(rng.uniform(um[0],um[-1])**3,rng.uniform(ub[0],ub[-1])**3) for _ in range(60)]
tru=[[lin(il,Rfast(m,b)) for il in ('D65','LED-RGB1')] for m,b in tests]
for step,name in ((1,'32x32'),(2,'16x16*'),(4,'8x8*')):
    idx=np.unique(np.r_[np.arange(0,G64,step),G64-1]); f=RGI((um[idx],ub[idx]),T[np.ix_(idx,idx)],method='linear')
    e=[[float(dE(lab(Mi@f((m**(1/3),b**(1/3)))[k],il),lab(Mi@tr[k],il))) for k,il in enumerate(('D65','LED-RGB1'))] for (m,b),tr in zip(tests,tru)]
    e=np.array(e); print('LUT %-7s mean dE2000 %.3f  max %.3f'%(name,e.mean(),e.max()))
