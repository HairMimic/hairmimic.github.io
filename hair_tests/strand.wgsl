// Split-direct strand step in core WGSL: f32 only, no subgroups, no 64-bit atomics.
// One invocation advances one strand. Orientation: closed form (Hsu et al. 2025). Position: 3x3 block-tridiagonal solve.
const NV : u32 = 34u;            // vertices per strand (segment 0 is the clamp)
struct P { h:f32, m:f32, kss:f32, ka:f32, l:f32, damp:f32, substeps:u32, iters:u32, sweeps:u32, strands:u32, kb:f32, g:f32 };
@group(0) @binding(0) var<uniform> p : P;
@group(0) @binding(1) var<storage, read_write> X : array<vec4f>;   // position
@group(0) @binding(2) var<storage, read_write> V : array<vec4f>;   // velocity xyz, previous vertical velocity w
@group(0) @binding(3) var<storage, read_write> Q : array<vec4f>;   // segment orientation, xyz imaginary, w real
@group(0) @binding(4) var<storage, read> RQ : array<vec4f>;        // rest rotation of each joint
var<private> x : array<vec3f, NV>; var<private> y : array<vec3f, NV>; var<private> v : array<vec4f, NV>;
var<private> q : array<vec4f, NV>; var<private> rq : array<vec4f, NV>;
var<private> Di : array<mat3x3f, NV>; var<private> U : array<mat3x3f, NV>; var<private> rhs : array<vec3f, NV>;
fn qm(a:vec4f,b:vec4f)->vec4f { return vec4f(a.w*b.xyz + b.w*a.xyz + cross(a.xyz,b.xyz), a.w*b.w - dot(a.xyz,b.xyz)); }
fn qc(a:vec4f)->vec4f { return vec4f(-a.xyz,a.w); }
fn d3(a:vec4f)->vec3f { return vec3f(2.0*(a.x*a.z+a.w*a.y), 2.0*(a.y*a.z-a.w*a.x), 1.0-2.0*(a.x*a.x+a.y*a.y)); }
fn inv3(a:mat3x3f)->mat3x3f { let c0=cross(a[1],a[2]); let c1=cross(a[2],a[0]); let c2=cross(a[0],a[1]); let d=1.0/dot(a[0],c0); return transpose(mat3x3f(c0*d,c1*d,c2*d)); }
fn orient(i:u32,N:u32) {
  let e=x[i+1u]-x[i]; let vv=vec4f(-2.0*p.kss/p.l*e,0.0); var b=vec4f(0.0);
  var nb=qm(q[i-1u],rq[i]); var k=p.kb; if(i==1u){k=2.0*p.kb;}
  b+=nb*k*select(-1.0,1.0,dot(nb,q[i])>=0.0);
  if(i+1u<N){ nb=qm(q[i+1u],qc(rq[i+1u])); b+=nb*p.kb*select(-1.0,1.0,dot(nb,q[i])>=0.0); }
  q[i]=normalize(qm(qm(vv,b),vec4f(0.0,0.0,1.0,0.0))+b*(length(vv)+length(b)));
}
@compute @workgroup_size(1) fn main(@builtin(global_invocation_id) id:vec3u) {
  if(id.x>=p.strands){return;} let N=NV-1u; let o=id.x*NV; let I=mat3x3f(1.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,1.0);
  for(var i=0u;i<NV;i++){ x[i]=X[o+i].xyz; v[i]=V[o+i]; q[i]=Q[o+i]; rq[i]=RQ[o+i]; }
  let h=p.h; let ih2=1.0/(h*h); var xp:array<vec3f,NV>;
  for(var s=0u;s<p.substeps;s++){
    for(var i=2u;i<=N;i++){ xp[i]=x[i]; let u=v[i].xyz/(1.0+p.damp*h); let sf=clamp(-(u.z-v[i].w)/h/p.g,0.0,1.0);
      y[i]=x[i]+u*h+vec3f(0.0,0.0,-p.g*h*h); x[i]=x[i]+u*h+vec3f(0.0,0.0,-p.g*h*h*sf); v[i].w=u.z; }
    for(var it=0u;it<p.iters;it++){
      for(var w=0u;w<p.sweeps;w++){ for(var z=1u;z<N;z++){ orient(select(z,N-z,(w&1u)==0u),N); } }
      for(var i=2u;i<=N;i++){ var mi=p.m; if(i==N){mi=0.5*p.m;} Di[i]=I*(mi*ih2); rhs[i]=(y[i]-x[i])*(mi*ih2); }
      for(var i=1u;i<N;i++){ let e=x[i+1u]-x[i]; let len=length(e); let t=e/len; let f=(e/p.l-d3(q[i]))*(p.kss/p.l)+t*(p.ka*(len-p.l)/p.l);
        let sk=p.kss/(p.l*p.l); var g=0.0; if(len>p.l){g=p.ka/p.l*(1.0-p.l/len);} let a=p.ka/p.l-g; let K=I*(sk+g)+mat3x3f(t*t.x,t*t.y,t*t.z)*a;
        if(i>=2u){ rhs[i]+=f; Di[i]+=K; U[i]=K*(-1.0); } rhs[i+1u]-=f; Di[i+1u]+=K; }
      Di[2]=inv3(Di[2]);
      for(var i=3u;i<=N;i++){ let W=U[i-1u]*Di[i-1u]; Di[i]=inv3(Di[i]-W*U[i-1u]); rhs[i]-=W*rhs[i-1u]; }
      var dx=Di[N]*rhs[N]; x[N]+=dx; for(var i=N-1u;i>=2u;i--){ dx=Di[i]*(rhs[i]-U[i]*dx); x[i]+=dx; }
    }
    for(var i=2u;i<=N;i++){ v[i]=vec4f((x[i]-xp[i])/h,v[i].w); }
  }
  for(var i=0u;i<NV;i++){ X[o+i]=vec4f(x[i],1.0); V[o+i]=v[i]; Q[o+i]=q[i]; }
}
