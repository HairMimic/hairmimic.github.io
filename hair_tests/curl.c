// Hanging natural helix: how many vertices per curl turn, and how many solver passes, a discrete rod needs.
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
static quat rq[MX]; // rest rotation of joint j: conj(q_{j-1}) q_j
static void orient(int N,double kss,double l,const r*kbt){
  for(int i=1;i<N;i++){ v3 e=sub(x[i+1],x[i]); quat vv={0,-2*kss/l*e.x,-2*kss/l*e.y,-2*kss/l*e.z}; quat b={0,0,0,0};
    { quat nb=qm(q[i-1],rq[i]); r dt=nb.w*q[i].w+nb.x*q[i].x+nb.y*q[i].y+nb.z*q[i].z; b=qa(b,qs(nb,kbt[i]*(dt>=0?1:-1))); }
    if(i+1<N){ quat nb=qm(q[i+1],qc(rq[i+1])); r dt=nb.w*q[i].w+nb.x*q[i].x+nb.y*q[i].y+nb.z*q[i].z; b=qa(b,qs(nb,kbt[i+1]*(dt>=0?1:-1))); }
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

static quat axisang(double wx,double wy,double wz){double t=sqrt(wx*wx+wy*wy+wz*wz);double s=t<1e-12?0.5:sin(t/2)/t;return (quat){cos(t/2),wx*s,wy*s,wz*s};}
int main(int c,char**a){
  // args: method(1 SCR Gauss-Seidel, 2 hybrid) vertsPerTurn L R E rho D pitch cRatio kaOverW subs iters T
  int method=atoi(a[1]); double vpt=atof(a[2]),L=atof(a[3]),R=atof(a[4]),E=atof(a[5]),rho=atof(a[6]),Dc=atof(a[7]),p=atof(a[8]),cr=atof(a[9]),kaw=atof(a[10]); int subs=atoi(a[11]),it=atoi(a[12]); double T=atof(a[13]);
  double A=M_PI*R*R,EI=E*M_PI*R*R*R*R/4,g=9.81,ra=Dc/2,b=p/(2*M_PI),k0=ra/(ra*ra+b*b),t0=b/(ra*ra+b*b); double turns=L/(2*M_PI*sqrt(ra*ra+b*b)); int n=(int)ceil(vpt*turns); if(n<8)n=8; if(n>MX-4){printf("too many\n");return 1;}
  int N=n+1; double l=L/n,m=rho*A*l,h=1.0/(60.0*subs),h2=h*h,W=rho*A*g*L; double kss=cr*4*EI/l; double ka=kaw*W; static r kbt[MX];
  for(int j=1;j<N;j++){ kbt[j]=4*EI/((j==1)?0.5*l:l); double sl=(j==1)?0.5*l:l; rq[j]=axisang(k0*sl,0,t0*sl); }
  // root frame so that the helix axis is vertical
  double hy=sqrt(ra*ra+b*b),ax=ra/hy,az=b/hy; // axis in material frame; rotate onto -z
  double vx=0*(-1)-az*0, vy=az*0-ax*(-1), co=-az, ang=acos(co); double nv=fabs(vy)<1e-12?1:fabs(vy); q[0]=axisang(0,vy/nv*ang,0); (void)vx;
  for(int j=1;j<N;j++){ q[j]=qm(q[j-1],rq[j]); q[j]=qs(q[j],1/qn(q[j])); }
  x[1]=(v3){0,0,0}; x[0]=sub(x[1],sc(d3(q[0]),l)); for(int i=1;i<N;i++) x[i+1]=add(x[i],sc(d3(q[i]),l));
  double rest=0; for(int i=1;i<=N;i++) if(-x[i].z>rest) rest=-x[i].z;
  double damp=getenv("DAMP")?atof(getenv("DAMP")):6.0; long steps=(long)(T/h+0.5); static v3 y[MX],lv[MX];
  for(long s=0;s<steps;s++){ for(int i=0;i<=N;i++) xp[i]=x[i];
    for(int i=2;i<=N;i++){ v[i]=sc(v[i],1/(1+damp*h)); y[i]=add(x[i],add(sc(v[i],h),(v3){0,0,-g*h2})); r acz=(v[i].z-lv[i].z)/h; r sf=-acz/g; if(sf<0)sf=0; if(sf>1)sf=1; lv[i]=v[i]; x[i]=add(x[i],add(sc(v[i],h),(v3){0,0,-g*h2*sf})); }
    for(int k=0;k<it;k++){ orient(N,kss,l,kbt); if(method==2) posblock(N,m,h2,kss,ka,l,y);
      else for(int i=2;i<=N;i++){ r mi=(i==N)?0.5*m:m; r H=mi/h2; v3 f=sc(sub(y[i],x[i]),mi/h2); { v3 C=sub(sc(sub(x[i],x[i-1]),1/l),d3(q[i-1])); f=sub(f,sc(C,kss/l)); H+=kss/(l*l);} if(i<N){ v3 C=sub(sc(sub(x[i+1],x[i]),1/l),d3(q[i])); f=add(f,sc(C,kss/l)); H+=kss/(l*l);} x[i]=add(x[i],sc(f,1/H)); } }
    for(int i=2;i<=N;i++) v[i]=sc(sub(x[i],xp[i]),1/h); }
  double hung=0; for(int i=1;i<=N;i++) if(-x[i].z>hung) hung=-x[i].z; double len=0; for(int i=1;i<N;i++) len+=nrm(sub(x[i+1],x[i]));
  printf("%d %.1f %d %.2f %.5f %.5f %.5f\n",n,turns,method,vpt,rest/L,hung/L,len/L);
}
