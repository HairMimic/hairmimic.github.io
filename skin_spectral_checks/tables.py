import numpy as np
from skin import *; from fit_measured_skin import mua_layers, pack
w=np.array([450.,550.,577.,650.])
for nm,m in (('light 2.2%',.022),('dark 35%',.35)):
    a=mua_layers(w,m,.74,.006,.01,.7,.55,.002); print(nm); 
    for i,l in enumerate(('SC','living epi','papillary','reticular','hypodermis')): print('  %-11s mu_a'%l,np.round(a[:,i],3))
print('mus\'',np.round(musp(w,*JACQ),1),'g',np.round(g_skin(w),3),'mus',np.round(musp(w,*JACQ)/(1-g_skin(w)),0))
print('epidermis Salomatina row (a\'=66.7,f=.29,b=.689; recalled):',np.round(musp(w,66.7,.29,.689),1)); print('dermis row',np.round(musp(w,*DERMIS),1))
print('packaging factor D=20um S=.7',np.round(pack(mua_hb(w,.7),.002),2),'at 415:',round(float(pack(mua_hb(415.,.7),.002)),2),' D=10um 415:',round(float(pack(mua_hb(415.,.7),.001)),2))
print('n from Jacques water mix 1.514-(1.514-1.33)W:',{k:round(1.514-.184*W,3) for k,W in dict(SC15=.15,SC30=.30,epi70=.70,derm65=.65).items()})
for n in (1.33,1.40,1.47,1.50,1.55): print('F0 n=%.2f -> %.4f'%(n,((n-1)/(n+1))**2))
x=0.55; 
yan=lambda l:np.sqrt(1.1236*l*l/(l*l-1.05566963e-2)+0.2725*l*l/(l*l-1.8867e1)+1)  # formula 2
print('adipose n(550)=%.4f'%np.sqrt(1+0+1.1236*x*x/(x*x-1.05566963e-2)+.2725*x*x/(x*x-18.867)))
# escape fraction / internal reflectance for diffuse light, n=1.4
def Rint(n):
    th=np.linspace(0,np.pi/2,200001)[1:-1]; s=np.sin(th)*n; c=np.cos(th); ct=np.sqrt(np.maximum(0,1-s*s)); rs=((n*c-ct)/(n*c+ct))**2; rp=((n*ct-c)/(n*ct+c))**2; F=np.where(s>=1,1,.5*(rs+rp)); return np.trapezoid(F*2*np.sin(th)*c,th)
print('diffuse internal reflectance n=1.4: %.3f, n=1.5 %.3f'%(Rint(1.4),Rint(1.5)))
# equivalence test size
from scipy.stats import norm
for d in (.05,.075,.10):
    z=norm.ppf(.95)+norm.ppf(.95); print('2AFC equivalence margin +-%.3f alpha .05 power .90: N=%d independent trials'%(d,np.ceil(z*z*.25/d**2)))
# buckling slope check: h=A sin kx, arc length strain eps -> slope variance 2 eps
from scipy.special import ellipe
for eps in (.005,.01,.03,.10):
    from scipy.optimize import brentq
    f=lambda s:(2/np.pi)*np.sqrt(1+s*s)*ellipe(s*s/(1+s*s))-1/(1-eps); s=brentq(f,1e-6,3); print('eps %.3f: peak slope %.3f rms slope %.3f (small-eps formula %.3f) alpha=sqrt2*rms %.3f'%(eps,s,s/np.sqrt(2),np.sqrt(2*eps),s))
