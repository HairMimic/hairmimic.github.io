import numpy as np, json
D=['PA','VR','CC','CQ','ST','PF','GS','SC','CA','LI','IE']; n=None
sim={'DER + Newton + Coulomb (CPU)':[5,4,4,5,4,1,1,2,2,3,2],'DER + ADMM (GPU)':[5,4,4,4,4,3,5,4,0,2,2],'Stable Cosserat Rods':[3,4,4,3,5,5,5,5,5,4,4],'XPBD Cosserat rods':[3,3,3,3,4,3,4,4,5,5,5],
'Super-helices, clothoids':[5,4,5,2,4,2,2,2,0,1,1],'Augmented mass-spring':[2,3,3,2,4,4,5,4,4,5,4],'PBD/FTL + shape constraints':[1,3,2,1,5,5,5,5,5,5,5],'Cosserat + MPM grid':[3,4,4,3,4,2,4,3,1,2,2],
'Neural integrator':[2,3,3,1,4,5,5,5,0,1,2],'Split-direct step (prototype)':[4,3,4,2,4,4,4,4,3,5,3]}
opt={'Real-time analytic lobes':[2,3,3,n,5,5,5,5,5,5,5],'Near-field Chiang':[3,4,4,n,5,3,4,4,5,5,5],'Far-field Gaussian (RTXCR)':[4,4,4,n,5,5,5,5,5,4,4],'Microfacet elliptical (Huang)':[4,5,4,n,4,2,3,3,5,5,3],
'Tabulated elliptical (Khungurn)':[4,5,4,n,4,1,2,1,0,1,1],'Wave-optics glints (Xia)':[5,4,4,n,3,2,3,2,3,1,1],'Path-traced multiple scattering':[5,5,5,n,4,1,4,4,5,5,4],'Dual scattering, aggregated BCSDF':[3,4,2,n,4,4,5,5,2,3,3],
'Baked visibility for multiple scattering':[2,3,3,n,4,5,5,4,0,3,3],'Learned high-order scattering':[3,4,3,n,3,2,3,2,1,2,1]}
itp={'Force-based interpolation':[3,4,5,2,4,5,5,5,1,3,4],'Linear hair skinning':[1,2,1,1,5,5,5,5,5,5,5],'Neural interpolation':[1,2,1,1,3,2,4,3,3,2,2]}
rec={'Artist or procedural groom':[4,5,5,n,5,1,n,5,4,5,2],'DiffLocks (one image)':[3,4,4,n,3,5,n,4,5,0,3],'GaussianHaircut, MonoHair (video)':[4,4,3,n,3,1,n,3,5,0,2],'EfficientMonoHair (video)':[4,4,4,n,3,3,n,3,0,1,2],'SAFE-Hair (one image)':[4,4,4,n,4,5,n,4,5,0,4]}
W={'Offline film':[20,20,12,16,10,4,4,6,3,3,2],'Desktop real-time':[10,17,10,8,14,13,10,7,4,4,3],'Lightweight':[4,14,8,3,14,20,12,6,6,7,6],
'Maximum realism':[10,40,15,12,8,2,2,5,2,2,2],'Maximum physical accuracy':[38,10,12,20,8,2,2,3,2,2,1],'Real-time performance':[3,10,5,3,14,36,15,8,2,2,2],'GPU scalability':[4,8,5,4,10,20,27,18,2,1,1],'Commercial feasibility':[4,12,7,3,12,12,8,5,13,14,10]}
for k,w in W.items(): assert sum(w)==100,(k,sum(w))
def score(s,w):
    num=den=0
    for a,b in zip(s,w):
        if a is None: continue
        num+=a*b; den+=b
    return num/den*20  # 0..100
def rank(group,names=('Offline film','Desktop real-time','Lightweight')):
    out={}
    for m in names: out[m]=sorted(((round(score(s,W[m]),1),k) for k,s in group.items()),reverse=True)
    return out
if __name__=='__main__':
    for nm,g in (('SIMULATION',sim),('OPTICS',opt),('INTERPOLATION',itp),('RECONSTRUCTION',rec)):
        print('\n==',nm)
        for m,r in rank(g).items(): print(f"{m:18s}", ' | '.join(f"{k} {v}" for v,k in r))
    allc={**sim,**opt,**itp,**rec}
    A=['Artist or procedural groom','DER + ADMM (GPU)','Force-based interpolation','Near-field Chiang','Dual scattering, aggregated BCSDF']
    B=['Artist or procedural groom','Stable Cosserat Rods','Force-based interpolation','Real-time analytic lobes','Baked visibility for multiple scattering']
    C=['SAFE-Hair (one image)','Neural integrator','Neural interpolation','Near-field Chiang','Learned high-order scattering']
    T={'Offline film':['Artist or procedural groom','DER + ADMM (GPU)','Force-based interpolation','Microfacet elliptical (Huang)','Path-traced multiple scattering'],
       'Desktop real-time':['Artist or procedural groom','Stable Cosserat Rods','Force-based interpolation','Far-field Gaussian (RTXCR)','Dual scattering, aggregated BCSDF'],
       'Lightweight':['Artist or procedural groom','Stable Cosserat Rods','Force-based interpolation','Far-field Gaussian (RTXCR)','Baked visibility for multiple scattering']}
    mean={'PA','VR','CC','CQ','PF','SC','IE'}  # others: weakest link
    def arch(c,pen=0):
        v=[]
        for i,d in enumerate(D):
            x=[allc[k][i] for k in c if allc[k][i] is not None]
            v.append(np.mean(x) if d in mean else min(x))
        v[-1]=max(0,v[-1]-pen); return np.array(v,float)
    arc={'A physically based':{m:arch(A) for m in T},'B GPU-first':{m:arch(B) for m in T},'C neural-physical':{m:arch(C) for m in T},'D tiered':{m:arch(T[m],pen=1) for m in T}}
    print('\n== ARCHITECTURE dimension scores (mean over three modes)')
    for k,v in arc.items(): print(f"{k:20s}",' '.join(f"{d}{x:.1f}" for d,x in zip(D,np.mean(list(v.values()),axis=0))))
    print('\n== ARCHITECTURE by mode and priority')
    res={}
    for k,v in arc.items():
        row={m:score(list(v[m]),W[m]) for m in T}
        for p in list(W)[3:]: row[p]=np.mean([score(list(v[m]),W[p]) for m in T])
        res[k]=row; print(f"{k:20s}",'  '.join(f"{p}: {x:.1f}" for p,x in row.items()))
    json.dump({'sim':sim,'opt':opt,'itp':itp,'rec':rec,'W':W,'arch':res},open('scores.json','w'),indent=1)
    # robustness: random weights and +-1 score noise
    rng=np.random.default_rng(7); win={k:0 for k in arc}; N=20000; names=list(arc); M=np.array([np.mean(list(v.values()),axis=0) for v in arc.values()])
    for _ in range(N):
        w=rng.dirichlet(np.ones(11)); s=np.clip(M+rng.uniform(-1,1,M.shape),0,5)@w; win[names[int(np.argmax(s))]]+=1
    print('\nshare of 20,000 random weightings (uniform Dirichlet) with +-1 score noise won by:',{k:f"{100*v/N:.0f}%" for k,v in win.items()})
    win={k:0 for k in arc}
    for _ in range(N):
        w=rng.dirichlet(np.ones(11)); s=M@w; win[names[int(np.argmax(s))]]+=1
    print('without noise:',{k:f"{100*v/N:.0f}%" for k,v in win.items()})
