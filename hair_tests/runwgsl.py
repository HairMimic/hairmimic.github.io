import wgpu, numpy as np, struct, time, math, os
from elastica import elastica
from sweep import geom, run
code=open('strand.wgsl').read(); NV=34; N=NV-1; n=N-1
ad=wgpu.gpu.enumerate_adapters_sync()[0]; dev=ad.request_device_sync(); print(ad.info['device'],ad.info['backend_type'],'features used: core only')
mod=dev.create_shader_module(code=code)
pipe=dev.create_compute_pipeline(layout='auto',compute=dict(module=mod,entry_point='main'))
def sim(L,frames,rest=None,strands=4,sub=8,it=1,sw=4,R=40e-6,E=3e9,rho=1300,q0=(0,math.sqrt(.5),0,math.sqrt(.5)),horizontal=True):
    G=geom(L,R,E,rho); l=L/n; A=math.pi*R*R; m=rho*A*l; kss=4*G['EI']/l; kb=4*G['EI']/l
    X=np.zeros((strands,NV,4),np.float32); Q=np.zeros((strands,NV,4),np.float32); RQ=np.zeros((strands,NV,4),np.float32); RQ[...,3]=1
    if rest is None:
        X[:,:,0]=(np.arange(NV)-1)*l; Q[:]=q0
    else: X[:,:,:3],Q[:],RQ[:]=rest
    X[...,3]=1
    par=struct.pack('ffffffIIIIff',1/(60*sub),m,kss,1000*G['W'],l,6.0,sub,it,sw,strands,kb,9.81)
    U=dev.create_buffer_with_data(data=par,usage=wgpu.BufferUsage.UNIFORM); S=wgpu.BufferUsage.STORAGE|wgpu.BufferUsage.COPY_SRC
    bx=dev.create_buffer_with_data(data=X.tobytes(),usage=S); bv=dev.create_buffer_with_data(data=np.zeros_like(X).tobytes(),usage=S); bq=dev.create_buffer_with_data(data=Q.tobytes(),usage=S); br=dev.create_buffer_with_data(data=RQ.tobytes(),usage=S)
    bg=dev.create_bind_group(layout=pipe.get_bind_group_layout(0),entries=[dict(binding=i,resource=dict(buffer=b,offset=0,size=b.size)) for i,b in enumerate((U,bx,bv,bq,br))])
    for f in range(frames):
        ce=dev.create_command_encoder(); cp=ce.begin_compute_pass(); cp.set_pipeline(pipe); cp.set_bind_group(0,bg); cp.dispatch_workgroups(strands); cp.end(); dev.queue.submit([ce.finish()])
    return np.frombuffer(dev.queue.read_buffer(bx),np.float32).reshape(strands,NV,4),G,l
for L in (0.1,0.3):
    X,G,l=sim(L,360); D,Re,_=elastica(G['G']); x=X[0]; drop=(x[1,2]-x[N,2])/L; reach=(x[N,0]-x[1,0])/L
    os.environ['SW']='4'; os.environ['KA']=repr(1000*G['W']); d,w,ln=run(G,2,n,8,1,4*G['EI']/l**2,1)
    print(f"L={100*L:.0f} cm  WGSL f32: drop {drop:.4f} reach {reach:.4f} | C f64 same scheme: {d:.4f} {w:.4f} | elastica {D:.4f} {Re:.4f} | strands identical: {np.array_equal(X[0],X[-1])}")
