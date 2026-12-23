"""Skin optical constants. Wavelength in nm, coefficients in cm^-1, thickness in cm.
Sources noted per line; see the report for verification status."""
import numpy as np, os
DATA=os.path.join(os.path.dirname(os.path.abspath(__file__)),'data')
_hb=np.loadtxt(DATA+'/hemoglobin_prahl.csv',delimiter=',',skiprows=1)      # Prahl/omlc compilation, cm^-1/M
def _interp(x,y):
    from scipy.interpolate import PchipInterpolator as P
    f=P(x,y); return lambda w: f(np.asarray(w,float))
eps_oxy=_interp(_hb[:,0],_hb[:,1]); eps_deoxy=_interp(_hb[:,0],_hb[:,2])
HB_GL,HB_W=150.,64500.
def mua_hb(w,S):   # whole blood, haemoglobin only
    return 2.303*(S*eps_oxy(w)+(1-S)*eps_deoxy(w))*HB_GL/HB_W
mua_eu=lambda w:6.6e11*np.asarray(w,float)**-3.33     # Donner & Jensen 2006 eq.3 (x10 for mm^-1 -> cm^-1)
mua_ph=lambda w:2.9e15*np.asarray(w,float)**-4.75     # Donner & Jensen 2006 eq.4
mua_base=lambda w:0.244+85.3*np.exp(-(np.asarray(w,float)-154)/66.2)   # D&J eq.5 / Jacques
mua_base_saidi=lambda w:7.84e8*np.asarray(w,float)**-3.255             # used by Aliaga 2022
# water (Hale & Querry 1973 via refractiveindex.info)
_water=lambda:np.loadtxt(DATA+'/water_hale_querry.csv',delimiter=',',skiprows=1)
_w=_water(); _lk=_interp(_w[:,0]*1000,np.log(_w[:,2]))
mua_water=lambda w:4*np.pi*np.exp(_lk(w))/(np.asarray(w,float)*1e-7)
# carotenoid / bilirubin: Gaussian fits to peak values recalled from PhotochemCAD (UNVERIFIED in this session)
def eps_bili(w): w=np.asarray(w,float); return 55000*np.exp(-((w-453)/ 38)**2/2)*(w>0)
def eps_bcar(w):
    w=np.asarray(w,float); G=lambda m,s,a:a*np.exp(-((w-m)/s)**2/2); return G(425,16,95000)+G(451,11,95000)+G(480,10,105000)+G(400,22,30000)
BILI_GL,BILI_W=0.05,584.66; BC_EPI,BC_DERM,BC_W=2.1e-4,7e-5,536.8726     # concentrations: Aliaga 2022
mua_bili=lambda w,k=1.:2.303*eps_bili(w)*BILI_GL*k/BILI_W
mua_bc=lambda w,c:2.303*eps_bcar(w)*c/BC_W
g_skin=lambda w:0.62+0.29e-3*np.asarray(w,float)           # van Gemert 1989 form; 0.730@380, 0.846@780 (matches Aliaga's range)
def musp(w,a,fR,bM): x=np.asarray(w,float)/500.; return a*(fR*x**-4+(1-fR)*x**-bM)
JACQ=(48.0,0.409,0.702)        # Jacques 2013 Table 1 mean for skin
BASHK=(36.4,0.48,0.22)         # Bashkatov 2011 row, used by Aliaga
DERMIS=(43.6,0.41,0.562)       # Salomatina 2006 dermis row
def mua_epi(w,m,beta,t_bc=BC_EPI,base=mua_base):
    return m*(beta*mua_eu(w)+(1-beta)*mua_ph(w))+(1-m)*(base(w)+mua_bc(w,t_bc))
def mua_derm(w,B,S,W=0.65,bili=1.,base=mua_base):
    return B*(mua_hb(w,S)+mua_bili(w,bili)+mua_bc(w,BC_DERM))+(1-B)*(base(w)+0*W)+W*mua_water(w)
# ---- BioSkin decoder (Meta, MIT licence) evaluated in numpy ----
def load_bioskin(path='BioSkin/pretrained_models/BioSkin.pt'):   # clone github.com/facebookresearch/BioSkin here first
    import zipfile,pickle,io
    z=zipfile.ZipFile(path); root=z.namelist()[0].split('/')[0]
    class St:                                      # storage placeholder
        pass
    def rebuild(storage,off,size,stride,*a):
        arr=storage[off:off+int(np.prod(size))] if len(size) else storage[off:off+1]
        if len(size)==2 and tuple(stride)==(1,size[0]): return arr.reshape(size[1],size[0]).T.copy()
        return arr.reshape(size).copy()
    class UP(pickle.Unpickler):
        def find_class(self,m,n):
            if (m,n)==('collections','OrderedDict'):
                import collections; return collections.OrderedDict
            if n=='_rebuild_tensor_v2': return rebuild
            if n.endswith('Storage'): return np.float32
            raise pickle.UnpicklingError('blocked %s.%s'%(m,n))
        def persistent_load(self,pid):
            _,typ,key,loc,num=pid; return np.frombuffer(z.read(f'{root}/data/{key}'),dtype=np.float32)
    return UP(io.BytesIO(z.read(root+'/data.pkl'))).load()
def bioskin_decode(sd,p):   # p: [melanin, blood, thickness_cm, param4, param5] physical units
    x=np.array([p[0]**(1/3),p[1]**(1/4),(p[2]-0.001)/(0.035-0.001),p[3],p[4]],np.float32)
    f=lambda k,v:sd['module.'+k+'.weight']@v+sd['module.'+k+'.bias']
    h=np.tanh(f('fc_dec_in',x)); h=np.tanh(f('fc_dec',h)); y=1/(1+np.exp(-f('fc_dec_out',h)))
    return np.arange(380,1000,2),y
if __name__=='__main__':
    w=np.array([400,415,450,500,542,560,577,600,650,700])
    for nm,f in (('eumelanin',mua_eu),('pheomelanin',mua_ph),('baseline',mua_base),('baseline Saidi',mua_base_saidi),('blood S=.98',lambda w:mua_hb(w,.98)),('blood S=0',lambda w:mua_hb(w,0.)),('water',mua_water),('bili .05g/L',mua_bili),('bcar epi',lambda w:mua_bc(w,BC_EPI))):
        print('%-15s'%nm,np.array2string(f(w),precision=4,suppress_small=True,max_line_width=200))
    print('mus (Jacques mean)/(1-g)',np.round(musp(w,*JACQ)/(1-g_skin(w)),1)); print('musp',np.round(musp(w,*JACQ),1)); print('g',np.round(g_skin(w),3))
