// Hair-strand solver comparison: XPBD Cosserat rod vs Stable Cosserat Rods split scheme.
// Quasi-steady cantilever: run the dynamics until rest and compare the droop with the planar elastica.
// Build: gcc -O3 -march=native -DREAL=double rod.c -o rod -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#ifndef REAL
#define REAL double
#endif
typedef REAL r;
typedef struct {r x,y,z;} v3; typedef struct {r w,x,y,z;} quat;
static inline v3 add(v3 a,v3 b){return (v3){a.x+b.x,a.y+b.y,a.z+b.z};}
static inline v3 sub(v3 a,v3 b){return (v3){a.x-b.x,a.y-b.y,a.z-b.z};}
static inline v3 sc(v3 a,r s){return (v3){a.x*s,a.y*s,a.z*s};}
static inline r nrm(v3 a){return sqrt(a.x*a.x+a.y*a.y+a.z*a.z);}
static inline quat qm(quat a,quat b){return (quat){a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z,a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w};}
static inline quat qc(quat a){return (quat){a.w,-a.x,-a.y,-a.z};}
static inline quat qa(quat a,quat b){return (quat){a.w+b.w,a.x+b.x,a.y+b.y,a.z+b.z};}
static inline quat qs(quat a,r s){return (quat){a.w*s,a.x*s,a.y*s,a.z*s};}
static inline r qn(quat a){return sqrt(a.w*a.w+a.x*a.x+a.y*a.y+a.z*a.z);}
static const quat E3={0,0,0,1};
static inline v3 d3(quat q){quat t=qm(qm(q,E3),qc(q));return (v3){t.x,t.y,t.z};}
#define MX 1200
static v3 x[MX],xp[MX],v[MX]; static quat q[MX],qp[MX],qv[MX]; static r lss[MX][3],lbt[MX][3];

typedef struct {double m[9];} M3;
static inline M3 mI(double d){M3 A={{d,0,0,0,d,0,0,0,d}};return A;}
static inline M3 mAdd(M3 A,M3 B){for(int i=0;i<9;i++)A.m[i]+=B.m[i];return A;}
static inline M3 mSub(M3 A,M3 B){for(int i=0;i<9;i++)A.m[i]-=B.m[i];return A;}
static inline M3 mMul(M3 A,M3 B){M3 C;for(int i=0;i<3;i++)for(int j=0;j<3;j++){double t=0;for(int k=0;k<3;k++)t+=A.m[3*i+k]*B.m[3*k+j];C.m[3*i+j]=t;}return C;}
static inline v3 mV(M3 A,v3 b){return (v3){A.m[0]*b.x+A.m[1]*b.y+A.m[2]*b.z,A.m[3]*b.x+A.m[4]*b.y+A.m[5]*b.z,A.m[6]*b.x+A.m[7]*b.y+A.m[8]*b.z};}
static inline M3 mInv(M3 A){double*a=A.m;double c0=a[4]*a[8]-a[5]*a[7],c1=a[5]*a[6]-a[3]*a[8],c2=a[3]*a[7]-a[4]*a[6];double d=1/(a[0]*c0+a[1]*c1+a[2]*c2);M3 B={{c0*d,(a[2]*a[7]-a[1]*a[8])*d,(a[1]*a[5]-a[2]*a[4])*d,c1*d,(a[0]*a[8]-a[2]*a[6])*d,(a[2]*a[3]-a[0]*a[5])*d,c2*d,(a[1]*a[6]-a[0]*a[7])*d,(a[0]*a[4]-a[1]*a[3])*d}};return B;}
static void orient(int N,double kss,double l,const r*kbt,int dir){
  for(int z=1;z<N;z++){ int i=dir?N-z:z;  v3 e=sub(x[i+1],x[i]); quat vv={0,-2*kss/l*e.x,-2*kss/l*e.y,-2*kss/l*e.z}; quat b={0,0,0,0};
    { quat nb=q[i-1]; r dt=nb.w*q[i].w+nb.x*q[i].x+nb.y*q[i].y+nb.z*q[i].z; b=qa(b,qs(nb,kbt[i]*(dt>=0?1:-1))); }
    if(i+1<N){ quat nb=q[i+1]; r dt=nb.w*q[i].w+nb.x*q[i].x+nb.y*q[i].y+nb.z*q[i].z; b=qa(b,qs(nb,kbt[i+1]*(dt>=0?1:-1))); }
    r lam=qn(vv)+qn(b); quat nq=qa(qm(qm(vv,b),E3),qs(b,lam)); q[i]=qs(nq,1/qn(nq)); }
}
static void posblock(int N,double m,double h2,double kss,double ka,double l,const v3*y){
  static M3 D[MX],U[MX]; static v3 rhs[MX];
  for(int i=2;i<=N;i++){ double mi=(i==N)?0.5*m:m; D[i]=mI(mi/h2); rhs[i]=sc(sub(y[i],x[i]),mi/h2); U[i]=mI(0); }
  for(int i=1;i<N;i++){ v3 e=sub(x[i+1],x[i]); double len=nrm(e); v3 t=sc(e,1/len); v3 C=sub(sc(e,1/l),d3(q[i]));
    v3 f=add(sc(C,kss/l),sc(t,ka*(len-l)/l)); // force pulling i toward i+1 ; axial energy ka*l/2*((len-l)/l)^2
    double s=kss/(l*l), g=(len>l?ka/l*(1-l/len):0), a=ka/l-g; M3 K={{s+g+a*t.x*t.x,a*t.x*t.y,a*t.x*t.z,a*t.x*t.y,s+g+a*t.y*t.y,a*t.y*t.z,a*t.x*t.z,a*t.y*t.z,s+g+a*t.z*t.z}};
    if(i>=2){ rhs[i]=add(rhs[i],f); D[i]=mAdd(D[i],K); for(int z=0;z<9;z++) U[i].m[z]=-K.m[z]; }
    rhs[i+1]=sub(rhs[i+1],f); D[i+1]=mAdd(D[i+1],K); }
  // block Thomas, symmetric off-diagonals U[i] couples i,i+1
  static M3 Di[MX]; Di[2]=mInv(D[2]);
  for(int i=3;i<=N;i++){ M3 W=mMul(U[i-1],Di[i-1]); D[i]=mSub(D[i],mMul(W,U[i-1])); rhs[i]=sub(rhs[i],mV(W,rhs[i-1])); Di[i]=mInv(D[i]); }
  static v3 dx[MX]; dx[N]=mV(Di[N],rhs[N]); for(int i=N-1;i>=2;i--) dx[i]=mV(Di[i],sub(rhs[i],mV(U[i],dx[i+1])));
  for(int i=2;i<=N;i++) x[i]=add(x[i],dx[i]);
}
int main(int c,char**a){
  // args: method(0 xpbd,1 scr) nseg L R E rho substeps_per_60Hz iters kssScale cq T
  int method=atoi(a[1]),n=atoi(a[2]); double L=atof(a[3]),R=atof(a[4]),E=atof(a[5]),rho=atof(a[6]); int subs=atoi(a[7]),it=atoi(a[8]); double kax=atof(a[9]),cq=atof(a[10]),T=atof(a[11]); double off=c>12?atof(a[12]):0;
  double tilt=getenv("TILT")?atof(getenv("TILT"))*M_PI/180:M_PI/2; double g=9.81; v3 gv={g*cos(tilt),0,-g*sin(tilt)}; double A=M_PI*R*R,I=M_PI*R*R*R*R/4,EI=E*I; double l=L/n,m=rho*A*l; double h=1.0/(60.0*subs);
  int N=n+1; // segment 0 is clamped, vertices 0,1 fixed; free length starts at vertex 1
  // horizontal clamp along +x: rotate e3 to +x : rotation about y by +90 deg
  quat q0={sqrt(0.5),0,sqrt(0.5),0};
  for(int i=0;i<=N;i++){x[i]=(v3){off+i*l,off,off};v[i]=(v3){0,0,0};}
  for(int i=0;i<N;i++){q[i]=q0;qv[i]=(quat){0,0,0,0};}
  r kss=kax*l; // k_ss = ktilde*l
  // bend/twist stiffness per joint, joint j couples segment j-1 and j ; boundary joint spans half length
  static r kbt[MX]; for(int j=1;j<N;j++) kbt[j]=4*EI/((j==1)?0.5*l:l);
  long steps=(long)(T/h+0.5); int adapt=getenv("INIT")?atoi(getenv("INIT")):0; int traj=getenv("TRAJ")!=NULL; int ftl=getenv("FTL")?atoi(getenv("FTL")):0; double damp=getenv("DAMP")?atof(getenv("DAMP")):6.0; r w=1/m, wq=cq/(m*l*l); r h2=h*h;
  // tip vertex carries half mass
  for(long s=0;s<steps;s++){
    if(traj && s%subs==0) printf("%.6f %.6f\n",(double)((x[N].x-x[1].x)/L),(double)((x[1].z-x[N].z)/L));
    for(int i=0;i<=N;i++) xp[i]=x[i];
    for(int i=0;i<N;i++) qp[i]=q[i];
    if(method==0){
      for(int i=2;i<=N;i++){ v[i].z-=g*h; v[i]=sc(v[i],1/(1+damp*h)); x[i]=add(x[i],sc(v[i],h)); }
      for(int i=1;i<N;i++){ q[i]=qa(q[i],qs(qv[i],h/(1+damp*h))); q[i]=qs(q[i],1/qn(q[i])); }
      memset(lss,0,sizeof(r)*3*(N+1)); memset(lbt,0,sizeof(r)*3*(N+1));
      r ass=1/(kss*h2);
      for(int k=0;k<it;k++){
        for(int i=1;i<N;i++){ // stretch-shear segment i: x_i,x_{i+1},q_i
          r wa=(i<=1)?0:w, wb=(i+1==N)?2*w:w;
          v3 C=sub(sc(sub(x[i+1],x[i]),1/l),d3(q[i]));
          r den=(wa+wb)/(l*l)+4*wq+ass;
          v3 dl={(-C.x-ass*lss[i][0])/den,(-C.y-ass*lss[i][1])/den,(-C.z-ass*lss[i][2])/den};
          lss[i][0]+=dl.x;lss[i][1]+=dl.y;lss[i][2]+=dl.z;
          x[i]=sub(x[i],sc(dl,wa/l)); x[i+1]=add(x[i+1],sc(dl,wb/l));
          // dC/dq^T dl = -(d d3/dq)^T dl ; d3=q e3 q* -> gradient of (dl . d3) wrt q = 2 * dl q e3bar, with e3bar=-e3
          quat gq=qm(qm((quat){0,dl.x,dl.y,dl.z},q[i]),qc(E3)); gq=qs(gq,2);
          q[i]=qa(q[i],qs(gq,-wq)); q[i]=qs(q[i],1/qn(q[i]));
        }
        for(int j=1;j<N;j++){ // bend-twist q_{j-1},q_j  rest = identity
          r wa=(j-1==0)?0:wq, wb=wq; quat o=qm(qc(q[j-1]),q[j]); r sg=(o.w>=0)?1:-1; 
          r C[3]={o.x*sg,o.y*sg,o.z*sg}; r abt=1/(kbt[j]*h2); r den=wa+wb+abt; r dl[3];
          for(int t=0;t<3;t++){dl[t]=(-C[t]-abt*lbt[j][t])/den; lbt[j][t]+=dl[t];}
          quat D={0,dl[0]*sg,dl[1]*sg,dl[2]*sg};
          // C=Im(conj(qa) qb): grad wrt qb: qa*D ; wrt qa: qb*conj(D)
          quat ga=qm(q[j],qc(D)), gb=qm(q[j-1],D);
          q[j-1]=qa(q[j-1],qs(ga,wa)); q[j]=qa(q[j],qs(gb,wb));
          if(wa>0)q[j-1]=qs(q[j-1],1/qn(q[j-1])); q[j]=qs(q[j],1/qn(q[j]));
        }
      }
      for(int i=2;i<=N;i++) v[i]=sc(sub(x[i],xp[i]),1/h);
      for(int i=1;i<N;i++) qv[i]=qs(qa(q[i],qs(qp[i],-1)),1/h);
    } else if(method==2){
      static v3 y[MX],lv[MX]; double ka=getenv("KA")?atof(getenv("KA")):0; int sweeps=getenv("SW")?atoi(getenv("SW")):1;
      for(int i=2;i<=N;i++){ v[i]=sc(v[i],1/(1+damp*h)); y[i]=add(x[i],add(sc(v[i],h),sc(gv,h2)));
        r az=(v[i].z-lv[i].z)/h; r sf=-az/g; if(sf<0)sf=0; if(sf>1)sf=1; if(!adapt)sf=1; lv[i]=v[i]; x[i]=add(x[i],add(sc(v[i],h),sc(gv,h2*sf))); }
      for(int k=0;k<it;k++){ for(int w2=0;w2<sweeps;w2++) orient(N,kss,l,kbt,(w2+1)&1); posblock(N,m,h2,kss,ka,l,y); }
      for(int i=2;i<=N;i++) v[i]=sc(sub(x[i],xp[i]),1/h);
    } else {
      static v3 y[MX],lv[MX];
      for(int i=2;i<=N;i++){ v[i]=sc(v[i],1/(1+damp*h)); y[i]=add(x[i],add(sc(v[i],h),(v3){0,0,-g*h2}));
        if(adapt){ r az=(v[i].z-lv[i].z)/h; r sf=-az/g; if(sf<0)sf=0; if(sf>1)sf=1; lv[i]=v[i]; x[i]=add(x[i],add(sc(v[i],h),(v3){0,0,-g*h2*sf})); }
        else x[i]=y[i]; }
      for(int k=0;k<it;k++){
        for(int i=2;i<=N;i++){ // VBD position update, diagonal Hessian
          r mi=(i==N)?0.5*m:m; r H=mi/h2; v3 f=sc(sub(y[i],x[i]),mi/h2);
          { v3 C=sub(sc(sub(x[i],x[i-1]),1/l),d3(q[i-1])); f=sub(f,sc(C,kss/l)); H+=kss/(l*l);} 
          if(i<N){ v3 C=sub(sc(sub(x[i+1],x[i]),1/l),d3(q[i])); f=add(f,sc(C,kss/l)); H+=kss/(l*l);} 
          x[i]=add(x[i],sc(f,1/H));
        }
        for(int i=1;i<N;i++){ // closed-form orientation, Eq. 15-22 of Hsu et al. 2025
          v3 e=sub(x[i+1],x[i]); quat vv={0,-2*kss/l*e.x*1,-2*kss/l*e.y*1,-2*kss/l*e.z*1};
          quat b={0,0,0,0};
          { quat nb=q[i-1]; r dt=nb.w*q[i].w+nb.x*q[i].x+nb.y*q[i].y+nb.z*q[i].z; b=qa(b,qs(nb,kbt[i]*(dt>=0?1:-1))); }
          if(i+1<N){ quat nb=q[i+1]; r dt=nb.w*q[i].w+nb.x*q[i].x+nb.y*q[i].y+nb.z*q[i].z; b=qa(b,qs(nb,kbt[i+1]*(dt>=0?1:-1))); }
          r lam=qn(vv)+qn(b); // q ~ v b conj(e3) + lam b ; torque convention v = -2 k l^-1 (dx)
          quat nq=qa(qm(qm(vv,b),E3),qs(b,lam)); q[i]=qs(nq,1/qn(nq));
        }
      }
      if(ftl) for(int i=1;i<N;i++){ v3 e=sub(x[i+1],x[i]); r len=nrm(e); if(len>l) x[i+1]=add(x[i],sc(e,l/len)); }
      for(int i=2;i<=N;i++) v[i]=sc(sub(x[i],xp[i]),1/h);
    }
  }
  if(traj) return 0;
  double W=x[N].x-x[1].x,Hh=x[1].z-x[N].z; double len=0; for(int i=1;i<N;i++) len+=nrm(sub(x[i+1],x[i]));
  printf("%d %d %d %d %.6g %.6g %.6g %.5f\n",method,n,subs,it,Hh/L,W/L,Hh/W,len/L);
}
