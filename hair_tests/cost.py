import subprocess, time, os, numpy as np
from sweep import geom, run
from elastica import elastica
G=geom(0.3); D,_,_=elastica(G['G']); n=32; l=0.3/n; k=4*G['EI']/l**2
os.environ['KA']=repr(1000*G['W'])
def t(m,s,it,T,kk):
    b=1e9
    for _ in range(3):
        a=time.perf_counter(); run(G,m,n,s,it,kk,1,T=T); b=min(b,time.perf_counter()-a)
    return b
base=t(1,1,1,0.0166,k)
print('CPU single core, double precision, n=32')
c={}
for name,m,kk in (('XPBD',0,1000*G['W']),('SCR',1,k),('hybrid',2,k)):
    s,it,T=34,20,60.0; tt=t(m,s,it,T,kk)-base; passes=T*60*s*it; c[name]=1e9*tt/passes/n; print(f"{name:7s} {c[name]:.1f} ns per vertex per pass")
refT=run(G,0,n,64,3000,1000*G['W'],T=1.0,traj=True)
print('\ncost-normalised error, L=30 cm n=32: ns per vertex per 60 Hz frame -> dynamic tip RMS %L / static drop error %L')
for name,m,kk in (('XPBD',0,1000*G['W']),('SCR',1,k),('hybrid',2,k)):
    for s,it in ((4,2),(8,2),(8,4),(16,4),(34,4),(34,8)):
        d,w,ln=run(G,m,n,s,it,kk,1); tr=run(G,m,n,s,it,kk,1,T=1.0,traj=True); e=100*np.sqrt(np.mean(np.sum((tr-refT)**2,axis=1)))
        print(f"  {name:7s}{s:3d}x{it}: {c[name]*s*it:8.0f} ns  dyn {e:6.1f}  static {100*(d-D):+6.1f}  stretch {100*(ln-1):+.2f}%")
print('\nfloat32 at the origin and with the head 1.7 m from the origin (all three axes offset), hybrid 8x4 and XPBD 34x4')
for off in (0,1.7):
    for name,m,s,it,kk in (('hybrid',2,8,4,k),('SCR',1,34,4,k),('XPBD',0,34,4,1000*G['W'])):
        for exe in ('./rod','./rodf'):
            d,w,ln=run(G,m,n,s,it,kk,1,exe=exe,off=off); print(f"  offset {off} {name:7s} {'float' if exe.endswith('f') else 'double'}: static {100*(d-D):+7.2f}  reach {w:.4f}  stretch {100*(ln-1):+.3f}%")
os.environ['KA']=repr(G['EA'])
print('axial stiffness set to the real EA of hair (15 N):')
for off in (0,1.7):
    for exe in ('./rod','./rodf'):
        d,w,ln=run(G,2,n,8,4,k,1,exe=exe,off=off); print(f"  offset {off} hybrid {'float' if exe.endswith('f') else 'double'}: static {100*(d-D):+7.2f} reach {w:.4f} stretch {100*(ln-1):+.3f}%")
