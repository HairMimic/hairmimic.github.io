import numpy as np
from coherence_and_film import film; from colorimetry import *; from skin import *
from fit_measured_skin import mua_layers, L
from path_library import *
# Sebum colour once the diffuse skin underneath is included, and with a realistic thickness spread
W=np.arange(380,781,5)
def c(R,ill='D65'): return lab(XYZ(R,ill,W1.astype(float)),ill)
print('\nfilm colour on top of skin: max dE2000 between coherent and incoherent film; highlight = source brightness relative to a white card')
for tone,m in (('light',.022),('very dark',.35)):
    Rd=np.interp(W1,W,L.R(musp(W,*JACQ),mua_layers(W,m,.74,.006,.01,.7,.55,.002)))
    for n2 in (1.50,1.55):
        for h in (1,3,10):
            row=[]
            for sig in (0,.3):                      # rms thickness variation inside a pixel
                best=0
                for d in np.arange(.1,2.01,.1):
                    u=np.linspace(-2.5,2.5,31); wt=np.exp(-.5*u**2); wt/=wt.sum(); ds=np.clip(d*(1+sig*u),.001,None)
                    Rc=sum(a*film(x,W1/1000.,np.radians(30),n2=n2) for a,x in zip(wt,ds)); Ri=film(d,W1/1000.,np.radians(30),n2=n2,coh=False)
                    best=max(best,float(dE(c(Rd+Rc*h),c(Rd+Ri*h))))
                row.append(best)
            print('  %-9s n_SC=%.2f highlight x%-2d  even film %.2f   30%% thickness variation %.2f'%(tone,n2,h,*row))
# polarisation: specular of partially polarised light near Brewster
n=1.47; th=np.radians(np.array([0,30,45,55.8,70,80])); c2=np.sqrt(1-(np.sin(th)/n)**2); rs=((np.cos(th)-n*c2)/(np.cos(th)+n*c2))**2; rp=((n*np.cos(th)-c2)/(n*np.cos(th)+c2))**2
print('\npolarisation: theta',np.round(np.degrees(th),1),'Rs',np.round(rs,3),'Rp',np.round(rp,3),'relative swing for DOP=0.7:',np.round(.7*(rs-rp)/(rs+rp),2))
# surface diffraction: furrow pitch
for p in (5,30,100,200): print('grating pitch %d um: first order at %.2f deg (550 nm), RGB split 450-650 nm %.2f deg'%(p,np.degrees(.55/p),np.degrees(.2/p)))
# fluorescence: AF ratio ~ emitted (420-600) per nm / reflected excitation (300-420) per nm ~ 0.02 (AGE-reader style, recalled)
for ill in ('D65','A','LED-B3','LED-V1'):
    s=colour.SDS_ILLUMINANTS[ill]; w=np.arange(300,781); e=np.interp(w,s.wavelengths,s.values,left=0,right=0); ex=(w>=300)&(w<=420); em=(w>=420)&(w<=600)
    Rx=.12; Rm=.30; emitted=.02*Rx*e[ex].mean(); print('fluorescence %-7s emitted/reflected per nm in 420-600: %.2e'%(ill,emitted/(Rm*e[em].mean())))
