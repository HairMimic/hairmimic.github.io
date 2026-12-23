import numpy as np, colour, warnings; warnings.filterwarnings('ignore')
W1=np.arange(380,781,1)
_cm=colour.MSDS_CMFS['CIE 1931 2 Degree Standard Observer'].copy().align(colour.SpectralShape(380,780,1)).values
_cache={}
def spd(name):
    if name in _cache: return _cache[name]
    if name=='E': v=np.ones(len(W1))
    elif callable(name): v=name(W1)
    else:
        s=colour.SDS_ILLUMINANTS[name]; v=np.interp(W1,s.wavelengths,s.values,left=s.values[0] if s.wavelengths[0]>380 else 0,right=s.values[-1])
    v=np.asarray(v,float); _cache[name]=v; return v
def XYZ(R,ill,w):          # R sampled at w (nm) -> XYZ with Y_white=1
    E=spd(ill) if not isinstance(ill,np.ndarray) else ill
    r=np.interp(W1,w,R); k=1/(E*_cm[:,1]).sum(); return k*((E*r)[:,None]*_cm).sum(0)
def white(ill): return XYZ(np.ones(2),ill,np.array([380,780]))
def lab(xyz,ill): return colour.XYZ_to_Lab(xyz,colour.XYZ_to_xy(white(ill)))
def lab_from_R(R,ill,w): return lab(XYZ(R,ill,w),ill)
def dE(l1,l2): return colour.delta_E(l1,l2,method='CIE 2000')
