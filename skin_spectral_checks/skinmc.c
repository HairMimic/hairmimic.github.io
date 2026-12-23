/* Layered photon Monte Carlo with per-layer path-length recording.
 * Scattering only is simulated; absorption is applied afterwards as
 *   w = rr * exp(-sum_i mu_a,i * L_i)     (exact, Beer-Lambert along each path)
 * Units: cm and cm^-1.                                                      */
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
typedef struct { uint64_t s[4]; } rng_t;
static inline uint64_t rotl(uint64_t x,int k){return (x<<k)|(x>>(64-k));}
static inline uint64_t nxt(rng_t*r){uint64_t*s=r->s;uint64_t res=s[0]+s[3],t=s[1]<<17;
 s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rotl(s[3],45);return res;}
static inline double U(rng_t*r){return ((nxt(r)>>11)+0.5)*(1.0/9007199254740992.0);}
static void seed(rng_t*r,uint64_t z){for(int i=0;i<4;i++){z+=0x9e3779b97f4a7c15ULL;uint64_t x=z;
 x=(x^(x>>30))*0xbf58476d1ce4e5b9ULL;x=(x^(x>>27))*0x94d049bb133111ebULL;r->s[i]=x^(x>>31);}}
static double fresnel(double n1,double n2,double c1,double*c2){ /* unpolarised */
 if(n1==n2){*c2=c1;return 0;} double s2=n1/n2*sqrt(fmax(0,1-c1*c1)); if(s2>=1){*c2=0;return 1;}
 *c2=sqrt(1-s2*s2); double rs=(n1*c1-n2*(*c2))/(n1*c1+n2*(*c2)), rp=(n1*(*c2)-n2*c1)/(n1*(*c2)+n2*c1);
 return 0.5*(rs*rs+rp*rp);}
/* out: per photon [type, rr, r_exit, cos_exit, L_0..L_{nl-1}]
 * type 0 specular, 1 diffuse reflection, 2 transmission, 3 killed by roulette          */
void run(int nl,const double*n,const double*mus,const double*g,const double*d,double ntop,double nbot,
         long N,uint64_t sd,double mumin,int lambert,float*out){
 double zb[17]; zb[0]=0; for(int i=0;i<nl;i++) zb[i+1]=zb[i]+d[i];
 rng_t R; seed(&R,sd);
 int W=4+nl;
 for(long k=0;k<N;k++){
  float*o=out+k*W; memset(o,0,sizeof(float)*W);
  double c0=lambert==1?sqrt(U(&R)):(lambert==2?1.0:cos(8.0*M_PI/180.0)),ct; double F=fresnel(ntop,n[0],c0,&ct);
  if(U(&R)<F){o[0]=0;o[1]=1;o[3]=c0;continue;}
  double x=0,y=0,z=0,uz=ct,ux=sqrt(fmax(0,1-ct*ct)),uy=0; int l=0; double L[16]={0},w=1,rr=1; int type=-1; double ce=0;
  while(1){
   double s=mus[l]>0? -log(U(&R))/mus[l] : 1e30;
   /* propagate s through layers, rescaling when crossing */
   while(1){
    double db = uz>0?(zb[l+1]-z)/uz : (uz<0?(zb[l]-z)/uz:1e30); if(db<0)db=0;
    if(db>s){x+=ux*s;y+=uy*s;z+=uz*s;L[l]+=s;w*=exp(-mumin*s);break;}
    if(db>1e20){type=3;break;}
    x+=ux*db;y+=uy*db;L[l]+=db;w*=exp(-mumin*db);
    int up=uz<0; z=up?zb[l]:zb[l+1];
    int m=up?l-1:l+1; double n2=(m<0)?ntop:(m>=nl?nbot:n[m]); double c2;
    double Fr=fresnel(n[l],n2,fabs(uz),&c2);
    if(Fr>0 && U(&R)<Fr){uz=-uz; s-=db; if(s<=0){s=0;} if(mus[l]<=0)s=1e30; continue;}
    if(m<0){type=1;ce=c2;break;} if(m>=nl){type=2;ce=c2;break;}
    double sc=n[l]/n2; ux*=sc;uy*=sc;uz=up?-c2:c2;
    double rem=(s-db)*(mus[l]>0?mus[l]:0); l=m; s=mus[l]>0?(mus[up?l+1:l-1]>0?rem/mus[l]:-log(U(&R))/mus[l]):1e30;
   }
   if(type>=0)break;
   if(w<1e-3){ if(U(&R)<0.1){w*=10;rr*=10;} else {type=3;break;} }
   /* Henyey-Greenstein */
   double gg=g[l],c; if(fabs(gg)<1e-6)c=2*U(&R)-1; else{double t=(1-gg*gg)/(1-gg+2*gg*U(&R));c=(1+gg*gg-t*t)/(2*gg);}
   double si=sqrt(fmax(0,1-c*c)),ph=2*M_PI*U(&R),cp=cos(ph),sp=sin(ph);
   if(fabs(uz)>0.99999){double sg=uz>0?1:-1;ux=si*cp;uy=si*sp;uz=c*sg;}
   else{double q=sqrt(1-uz*uz),a=si*(ux*uz*cp-uy*sp)/q+ux*c,b=si*(uy*uz*cp+ux*sp)/q+uy*c,e=-si*cp*q+uz*c;ux=a;uy=b;uz=e;
        double nn=1/sqrt(ux*ux+uy*uy+uz*uz);ux*=nn;uy*=nn;uz*=nn;}
  }
  o[0]=type;o[1]=rr;o[2]=sqrt(x*x+y*y);o[3]=ce;for(int i=0;i<nl;i++)o[4+i]=L[i];
 }
}
