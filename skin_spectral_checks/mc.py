import ctypes, numpy as np, os
from concurrent.futures import ThreadPoolExecutor
_lib=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'libskinmc.so'))
_d=np.ctypeslib.ndpointer(np.float64,flags='C'); _f=np.ctypeslib.ndpointer(np.float32,flags='C')
_lib.run.argtypes=[ctypes.c_int,_d,_d,_d,_d,ctypes.c_double,ctypes.c_double,ctypes.c_long,ctypes.c_uint64,ctypes.c_double,ctypes.c_int,_f]
def run(n,mus,g,d,N,seed=1,ntop=1.0,nbot=1.0,mumin=0.05,lambert=0):
    a=[np.ascontiguousarray(v,dtype=np.float64) for v in (n,mus,g,d)]
    out=np.empty((N,4+len(a[0])),np.float32)
    _lib.run(len(a[0]),*a,ntop,nbot,N,seed,mumin,lambert,out); return out
def refl(out,mua,kind=1):
    m=out[:,0]==kind
    return (out[m,1]*np.exp(-(out[m,4:]@np.asarray(mua,np.float32)))).sum()/len(out)
