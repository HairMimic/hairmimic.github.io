import numpy as np, re, pickle, warnings; warnings.filterwarnings('ignore')
from path_library import *; from skin import *; from fit_measured_skin import mua_layers, L
from colorimetry import *; from mc import run
_c=np.loadtxt('data/canon_5d_mkiv_pbrt.csv',delimiter=',',skiprows=1)
cam=lambda ch:np.interp(W1,_c[:,0],_c[:,'rgb'.index(ch)+1],left=0,right=0)      # Canon EOS 5D Mark IV, from PBRT-v4
S=np.stack([cam(c) for c in 'rgb'],1); E=spd('D65'); Wc=E[:,None]*S; Wc=Wc/Wc.sum(0)
print('camera channel centroids nm',np.round((W1[:,None]*Wc).sum(0),0))
# ---------- A1: Beer-Lambert along a path through dermis (blood 1 %, S .7, vessel 20 um) ----------
der=lambda w:mua_layers(w,.02,.74,.01,.01,.7,.55,.002)[:,3]
ma=der(W1); Ls=np.array([.01,.03,.1,.2,.3,.5,1,2,3,5])
truth=np.stack([(Wc*np.exp(-ma*Lx)[:,None]).sum(0) for Lx in Ls])
L0=0.01; mu0=-np.log(truth[0])/L0                                  # RGB coefficients fitted to a thin sample
mubar=(Wc*ma[:,None]).sum(0); var=(Wc*(ma[:,None]-mubar)**2).sum(0)
print('mean mu_a per channel (cm^-1)',np.round(mubar,2),' in-band std',np.round(np.sqrt(var),2))
print('L(cm)  spectral RGB transmittance          three-number RGB                 ratio RGB/spectral   mu_eff(cm-1) = -ln(T)/L')
for i,Lx in enumerate(Ls):
    p=np.exp(-mubar*Lx); print('%5.2f '%Lx,np.round(truth[i],4),np.round(p,4),np.round(p/truth[i],3),np.round(-np.log(truth[i])/Lx,2))
# same thing in Lab under D65 (sRGB working space product): repeated events of 1 mm
T1=np.exp(-ma*0.1); M=colour.RGB_COLOURSPACES['ACEScg'].matrix_XYZ_to_RGB; Mi=np.linalg.inv(M); wh=M@white('D65')
print('\nn events of 1 mm: dE2000 between spectral product and RGB product (ACEScg / sRGB)')
a1=(M@XYZ(T1,'D65',W1))/wh; M2=colour.RGB_COLOURSPACES['sRGB'].matrix_XYZ_to_RGB; M2i=np.linalg.inv(M2); b1=(M2@XYZ(T1,'D65',W1))/(M2@white('D65'))
rows=[]
for n in (1,2,3,5,8,10,15,20,30,50):
    t=XYZ(T1**n,'D65',W1); r=Mi@(a1**n*wh); r2=M2i@(np.sign(b1)*np.abs(b1)**n*(M2@white('D65')))
    k=1/t[1]                                                          # compare chromaticity at equal luminance Y=0.5 too
    d=dE(lab(t,'D65'),lab(r,'D65')); d2=dE(lab(t,'D65'),lab(r2,'D65'))
    e=dE(lab(t*0.4/t[1],'D65'),lab(r*0.4/r[1],'D65')); e2=dE(lab(t*0.4/t[1],'D65'),lab(r2*0.4/r2[1],'D65'))
    rows.append((n,float(d),float(d2),float(e),float(e2),float(t[1]),float(r[1]))); print(n,'dE %.2f / %.2f | hue+chroma only (equalised to Y=0.4) %.2f / %.2f | Y spectral %.4f RGB %.4f'%(d,d2,e,e2,t[1],r[1]))
if __name__=="__main__": pickle.dump(rows,open('exp2_events.pkl','wb'))
