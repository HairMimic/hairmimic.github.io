import ctypes,numpy as np,pickle
from skin import *; from fit_measured_skin import mua_layers; from hero_noise import w,cm,E,norm
lib=ctypes.CDLL('./libhero.so'); d_=np.ctypeslib.ndpointer(np.float64,flags='C')
lib.run.argtypes=[ctypes.c_int,ctypes.c_double,d_,d_,d_,d_,d_,ctypes.c_double,ctypes.c_double,ctypes.c_long,ctypes.c_int,ctypes.c_int,ctypes.c_int,ctypes.c_uint64,d_,d_,d_]
out={}
for kind in ('grey','aniso','similar'):
    for nm,m in (('light',.022),('dark',.35)):
        ma=mua_layers(w,m,.74,.01,.01,.7,.55,.002); mua=np.stack([ma[:,1],ma[:,3]]).copy(); ms=musp(w,*JACQ)
        if kind=='aniso': g=g_skin(w); mus=ms/(1-g)
        elif kind=='similar': g=np.zeros_like(w); mus=ms
        else: g=np.full_like(w,.78); mus=np.full_like(w,38.7/.22)
        img=np.empty((1000,3)); st=np.empty(3); b=np.zeros(32)
        lib.run(len(w),400.,np.stack([mus,mus]).copy(),g.copy(),mua,cm,E.copy(),.006,1.4,1000,64,4,2,5,img,st,b); b=b.reshape(16,2)
        ne=b[:,1]/np.maximum(b[:,0],1); fr=b[:,0]/b[:,0].sum(); out[(kind,nm)]=(ne,fr)
        cum=np.cumsum(fr); print(kind,nm,'n_eff(escaped) %.2f'%st[1],'| events bin(2^k):',' '.join('%d:%.2f(%.0f%%)'%(2**k,ne[k],100*fr[k]) for k in range(13) if b[k,0]>30))
pickle.dump(out,open('hero_bins.pkl','wb'))
# --- analytic: per-event divergence of the wavelength densities ---
print('\nper-event second moment of p_j/p_h for exponential free flights: x^2/(2x-1), infinite if x=mu_j/mu_h<=0.5')
for a,bb in ((400,700),(450,650),(500,600),(550,600)):
    mj=musp(bb,*JACQ); mh=musp(a,*JACQ); x1=mj/mh; x2=(mj/(1-g_skin(bb)))/(mh/(1-g_skin(a)))
    f=lambda x: x*x/(2*x-1) if x>.5 else np.inf; kl=lambda x:-np.log(x)+x-1
    print('hero %d -> %d: reduced walk x=%.2f M2=%.3f KL=%.3f (1/KL=%.0f events) | full walk x=%.2f M2=%.3f KL=%.4f (%.0f events)'%(a,bb,x1,f(x1),kl(x1),1/kl(x1),x2,f(x2),kl(x2),1/kl(x2)))
