import ctypes,numpy as np,time,pickle
from skin import *; from fit_measured_skin import mua_layers; from colorimetry import *
lib=ctypes.CDLL('./libhero.so'); d_=np.ctypeslib.ndpointer(np.float64,flags='C')
lib.run.argtypes=[ctypes.c_int,ctypes.c_double,d_,d_,d_,d_,d_,ctypes.c_double,ctypes.c_double,ctypes.c_long,ctypes.c_int,ctypes.c_int,ctypes.c_int,ctypes.c_uint64,d_,d_,d_]
w=np.arange(400,701.); cm=np.stack([np.interp(w,W1,__import__('colorimetry')._cm[:,k]) for k in range(3)],1).copy(); E=np.interp(w,W1,spd('D65'))
norm=np.trapezoid(E*cm[:,1],w)
def go(kind,m,npix,spp,C,mode,seed):
    ma=mua_layers(w,m,.74,.01,.01,.7,.55,.002); mua=np.stack([ma[:,1],ma[:,3]]).copy()
    ms=musp(w,*JACQ)
    if kind=='aniso': g=g_skin(w); mus=ms/(1-g)
    elif kind=='similar': g=np.zeros_like(w); mus=ms
    elif kind=='grey': g=np.full_like(w,.78); mus=np.full_like(w,38.7/.22)
    img=np.empty((npix,3)); st=np.empty(3)
    lib.run(len(w),400.,np.stack([mus,mus]).copy(),g.copy(),mua,cm,E.copy(),.006,1.4,npix,spp,C,mode,seed,img,st,np.zeros(32)); return img/norm,st
if __name__=='__main__':
    res=[]
    for kind in ('grey','aniso','similar'):
        for nm,m in (('light',.022),('dark',.35)):
            ref=np.mean([go(kind,m,20000,64,4,2,900+s)[0].mean(0) for s in range(2)],0); lr=lab(ref,'D65')
            line=[]
            for mode,label in ((0,'single'),(1,'naive 4'),(2,'hero 4 + MIS')):
                img,st=go(kind,m,4000,64,4,mode,7+mode)
                de=dE(lab(np.maximum(img,1e-6),'D65'),np.tile(lr,(len(img),1))); cv=img[:,1].std()/ref[1]
                lb=lab(np.maximum(img,1e-6),'D65'); chroma=np.sqrt(((lb[:,1:]-lr[1:])**2).sum(1)).mean()
                line.append((label,float(de.mean()),float(chroma),float(cv),st[0],st[1],st[2],float(img[:,1].mean()/ref[1])))
            res.append((kind,nm,line))
            print('%-8s %-6s ref Lab %s  mean events/path %.0f'%(kind,nm,np.round(lr,1),line[2][4]))
            for l in line: print('    %-13s dE2000@64spp %.2f  chroma noise %.2f  luminance CV %.3f  n_eff %.2f  max weight %.2g  mean/ref %.3f'%(l[0],l[1],l[2],l[3],l[5],l[6],l[7]))
    pickle.dump(res,open('hero_noise.pkl','wb'))
