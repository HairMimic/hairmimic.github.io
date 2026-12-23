import sys, numpy as np, time
import mitsuba as mi
mi.set_variant('scalar_spectral'); T=mi.ScalarTransform4f
from skin import *; from colorimetry import *; from mc import run, refl
g=0.78
def spec(W,vals): return {'type':'irregular','wavelengths':', '.join('%g'%w for w in W),'values':', '.join('%.6g'%x for x in vals)}
def coef(W): 
    mus=musp(W,*JACQ)/(1-g); mua=0.01*mua_hb(W,.7)+0.55*mua_base(W); return mus,mua
def rend(W,integ,spp=256,res=32,ior=1.4,H=40.):
    mus,mua=coef(W); st=mus+mua
    d={'type':'scene','integrator':{'type':integ,'max_depth':-1,'rr_depth':1000},
     'sensor':{'type':'orthographic','to_world':T().look_at([0,0,30],[0,0,0],[0,1,0]),
       'film':{'type':'hdrfilm','width':res,'height':res,'pixel_format':'xyz','component_format':'float32','rfilter':{'type':'box'}},'sampler':{'type':'independent','sample_count':spp}},
     'env':{'type':'constant','radiance':{'type':'uniform','value':1.0}},
     'slab':{'type':'cube','to_world':T().scale([H,H,H]).translate([0,0,-1]),'bsdf':{'type':'dielectric','int_ior':ior,'ext_ior':1.0},
       'interior':{'type':'homogeneous','albedo':spec(W,mus/st),'sigma_t':spec(W,st),'phase':{'type':'hg','g':g}}}}
    t=time.time(); im=np.array(mi.render(mi.load_dict(d),spp=spp)).reshape(res*res,-1); return im.mean(0),im.std(0)/res,np.isnan(im).mean(),time.time()-t
W=np.arange(380,781,10).astype(float); mus,mua=coef(W)
R=np.array([(lambda o:refl(o,[mua[i]])+(o[:,0]==0).mean())(run([1.4],[mus[i]],[g],[1e3],150000,seed=i+1,lambert=2,mumin=.1)) for i in range(len(W))])
ref=XYZ(R,'E',W); print('this MC                         XYZ',np.round(ref,4))
for nm,WW in (('table 380-780 (truncated)',W),('table 350-840 (full)',np.arange(350,841,10).astype(float))):
    for integ in ('volpathmis','volpath'):
        m,s,nan,t=rend(WW,integ); print('%-26s %-10s XYZ'%(nm,integ),np.round(m,4),'+-',np.round(s,4),'NaN px %.0f%% %.0fs'%(100*nan,t),'' if np.isnan(m).any() else 'dE2000 %.2f'%dE(lab(m,'E'),lab(ref,'E')))
