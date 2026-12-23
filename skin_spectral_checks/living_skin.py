import numpy as np, pickle, warnings; warnings.filterwarnings('ignore')
from path_library import *; from skin import *; from fit_measured_skin import mua_layers, L
from colorimetry import *
W=np.arange(380,781,10)
TON=dict(very_light=.007,light=.022,medium=.05,tan=.10,brown=.19,dark=.35)
def R(m,B=.01,S=.7,beta=.74,kb=.55,D=.002,bili=1.,bc=1.,J=1.,scat=JACQ):
    # J = areal stretch of the skin; epidermal column density scales 1/J at fixed cell count
    ma=mua_layers(W,m,beta,.6*B,B,S,kb,D,bili,bc); ma=ma.copy(); ma[:,1]/=J; ma[:,0]/=J
    return L.R(musp(W,*scat),ma)
D=lambda a,b,ill='D65':float(dE(lab_from_R(a,ill,W),lab_from_R(b,ill,W)))
print('dE2000 (D65) relative to neutral B=1%, S=0.7'); print('%-34s'%'change',' '.join('%10s'%k for k in TON))
tests=[('blood x1.27 (anger, Jimenez 2010)',dict(B=.0127)),('blood x0.81 (fear, Jimenez 2010)',dict(B=.0081)),('blood x0.3 (firm press, blanched)',dict(B=.003)),('blood x2 (blush)',dict(B=.02)),('S 0.7 -> 0.5',dict(S=.5)),('S 0.7 -> 0.3 (cyanotic)',dict(S=.3)),('S 0.7 -> 0.9',dict(S=.9)),('area compression 20% (J=0.8)',dict(J=.8)),('stretch 20% (J=1.2)',dict(J=1.2)),('eumelanin ratio 0.74 -> 0.60',dict(beta=.60)),('bilirubin x10 (jaundice)',dict(bili=10.)),('carotene x10 (diet)',dict(bc=10.))]
tab={}
for nm,kw in tests:
    row=[D(R(m,**kw),R(m)) for m in TON.values()]; tab[nm]=row; print('%-34s'%nm,' '.join('%10.2f'%v for v in row))
for nm,kw in tests[:4]:
    l0=lab_from_R(R(.022),'D65',W); l1=lab_from_R(R(.022,**kw),'D65',W); print('  light skin Lab shift',nm,np.round(l1-l0,2))
pickle.dump(tab,open('exp4.pkl','wb'))
# specular share vs tone
print('\nspecular 0.04 relative to diffuse at 550 nm:',{k:round(.04/float(np.interp(550,W,R(m))),2) for k,m in TON.items()})
# ---- limiting cases ----
print('\nlimiting cases (light geometry)')
z=lambda **k:L.R(musp(W,*JACQ),mua_layers(W,**{**dict(m=.022,beta=.74,Bp=.006,Br=.01,S=.7,kb=.55,D=.002),**k}))
pr=lambda nm,r:print('  %-28s'%nm,'R(450,550,577,650) =',np.round(np.interp([450,550,577,650],W,r),3))
pr('reference',z()); pr('zero melanin',z(m=0.)); pr('zero blood',z(Bp=0.,Br=0.)); pr('zero melanin and blood',z(m=0.,Bp=0.,Br=0.)); 
r0=z(m=0.,Bp=0.,Br=0.); print('   zero melanin+blood is monotone (no Hb bands):',bool(np.all(np.diff(r0[(W>=420)&(W<=600)])>-1e-3)))
from mc import run
o=run(N_IDX[:4]+[1.44],[1e-6]*5,[0]*5,THICK[:4]+[.5],200000,mumin=.01,nbot=1.44); print('   zero scattering: diffuse reflectance %.5f, specular %.4f, transmitted %.4f'%((o[:,0]==1).mean(),(o[:,0]==0).mean(),(o[:,0]==2).mean()))
o=run([1.5,1.4],[180.,180.],[.78,.78],[.0015,.05],200000,mumin=1e-9,lambert=1); print('   zero absorption slab, furnace: R+T = %.6f'%((o[:,0]<3).mean()))
# --- white furnace on the layered stack: total escaped with zero absorption, long tail --
# ---- sensitivity to melanosome scattering ----
from path_library import run as _r
def with_mel(m,extra,w):
    ms=float(musp(w,*JACQ)); mus=np.array([ms,ms+extra,ms,ms,ms*.5+6])/(1-G); o=run(N_IDX,mus,[G]*5,THICK,150000,seed=int(w)+3,mumin=.12,nbot=1.44)
    ma=mua_layers(np.array([w]),m,.74,.006,.01,.7,.55,.002)[0]; k=o[:,0]==1; return float((o[k,1]*np.exp(-(o[k,4:]@ma.astype(np.float32)))).sum()/len(o))
print('\nmelanosome scattering added to epidermis (delta mu_s\' cm^-1): R at 550 nm / 650 nm')
for nm,m in (('light',.022),('dark',.35)):
    print('  ',nm,[ (e,round(with_mel(m,e,550),3),round(with_mel(m,e,650),3)) for e in (0,50,100,300,1000)])
