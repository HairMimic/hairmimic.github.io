/* Variance of single-wavelength, naive multi-wavelength and hero+MIS estimators
 * for a random walk in layered, chromatic skin. Uniform white illumination, camera path enters at normal incidence. */
#include <math.h>
#include <stdint.h>
#include <string.h>
typedef struct { uint64_t s[4]; } rng_t;
static inline uint64_t rotl(uint64_t x,int k){return (x<<k)|(x>>(64-k));}
static inline uint64_t nxt(rng_t*r){uint64_t*s=r->s;uint64_t res=s[0]+s[3],t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rotl(s[3],45);return res;}
static inline double U(rng_t*r){return ((nxt(r)>>11)+0.5)*(1.0/9007199254740992.0);}
static void seed(rng_t*r,uint64_t z){for(int i=0;i<4;i++){z+=0x9e3779b97f4a7c15ULL;uint64_t x=z;x=(x^(x>>30))*0xbf58476d1ce4e5b9ULL;x=(x^(x>>27))*0x94d049bb133111ebULL;r->s[i]=x^(x>>31);}}
static double fres(double n1,double n2,double c1,double*c2){if(n1==n2){*c2=c1;return 0;}double s2=n1/n2*sqrt(fmax(0,1-c1*c1));if(s2>=1){*c2=0;return 1;}*c2=sqrt(1-s2*s2);double rs=(n1*c1-n2**c2)/(n1*c1+n2**c2),rp=(n1**c2-n2*c1)/(n1**c2+n2*c1);return .5*(rs*rs+rp*rp);}
#define NL 2
static inline double hg(double g,double c){double d=1+g*g-2*g*c;return (1-g*g)/(4*M_PI*d*sqrt(d));}
/* tables on 1 nm grid from lam0, n entries: mus[2][n], g[n], mua[2][n]; cm[n][3], E[n]; mode 0 single 1 naive 2 hero+MIS */
void run(int n,double lam0,const double*mus,const double*gt,const double*mua,const double*cm,const double*E,double d0,double nidx,
         long npix,int spp,int C,int mode,uint64_t sd,double*img,double*stat,double*bin){
 rng_t R;seed(&R,sd);double L=n-1; double sev=0,sne=0,cnt=0,mx=0,nal=0; for(int i=0;i<32;i++)bin[i]=0;
 for(long p=0;p<npix;p++){double acc[3]={0,0,0};
  for(int s=0;s<spp;s++){
   double lh=U(&R)*L;double lam[8];int CC=mode==0?1:C;for(int j=0;j<CC;j++)lam[j]=fmod(lh+j*L/CC,L);
   double ss[2][8],st[2][8],gg[8],T[8],r[8];
   for(int j=0;j<CC;j++){int i=(int)lam[j];double f=lam[j]-i;for(int k=0;k<2;k++){ss[k][j]=mus[k*n+i]*(1-f)+mus[k*n+i+1]*f;st[k][j]=ss[k][j]+mua[k*n+i]*(1-f)+mua[k*n+i+1]*f;}gg[j]=gt[i]*(1-f)+gt[i+1]*f;T[j]=1;r[j]=1;}
   double z=0,uz=1,c2;double F=fres(1,nidx,1,&c2);double wF=1-F; double ux=0,uy=0;int l=0,alive=1;long ev=0;
   while(1){
    double sgn=-log(U(&R))/st[l][0];
    double b=uz>0?(l==0?(d0-z)/uz:1e30):(l==0?-z/uz:(d0-z)/uz); if(b<0)b=0;
    if(b<sgn){ /* reach interface */
      for(int j=0;j<CC;j++)r[j]*=exp(-(st[l][j]-st[l][0])*b);
      z+=uz*b;
      if(l==0&&uz<0){double Fr=fres(nidx,1,-uz,&c2);if(U(&R)<Fr){uz=-uz;z=0;continue;}break;}
      if(l==0){l=1;z=d0;}else{l=0;z=d0;} continue;}
    z+=uz*sgn;
    /* scatter: direction from hero phase function */
    double g0=gg[0],c;if(fabs(g0)<1e-6)c=2*U(&R)-1;else{double t=(1-g0*g0)/(1-g0+2*g0*U(&R));c=(1+g0*g0-t*t)/(2*g0);}
    double ph0=hg(g0,c);
    for(int j=0;j<CC;j++){r[j]*=st[l][j]*exp(-(st[l][j]-st[l][0])*sgn)/st[l][0]*hg(gg[j],c)/ph0;T[j]*=ss[l][j]/st[l][j];}
    double si=sqrt(fmax(0,1-c*c)),phx=2*M_PI*U(&R);if(fabs(uz)>.99999){uz=uz>0?c:-c;}else uz=-si*cos(phx)*sqrt(1-uz*uz)+uz*c; if(uz>1)uz=1;if(uz<-1)uz=-1;
    ev++;
    double m=0;for(int j=0;j<CC;j++)if(T[j]>m)m=T[j];
    if(m<0.05){double q=m/0.1;if(U(&R)>=q){alive=0;break;}for(int j=0;j<CC;j++)T[j]/=q;}
   }
   sev+=ev;cnt++;
   if(!alive)continue;
   double sr=0,s2=0;for(int j=0;j<CC;j++){sr+=r[j];s2+=r[j]*r[j];} sne+=sr*sr/s2; {int b=0;long e2=ev;while(e2>1&&b<15){e2>>=1;b++;} bin[2*b]+=1;bin[2*b+1]+=sr*sr/s2; nal++;}
   for(int j=0;j<CC;j++){int i=(int)lam[j];double f=lam[j]-i;double w=mode==2?T[j]*r[j]/sr:T[j]*r[j]/CC; if(w>mx)mx=w;
     double e=E[i]*(1-f)+E[i+1]*f;for(int k=0;k<3;k++)acc[k]+=wF*L*w*e*(cm[3*i+k]*(1-f)+cm[3*(i+1)+k]*f);}
  }
  for(int k=0;k<3;k++)img[3*p+k]=acc[k]/spp;
 }
 stat[0]=sev/cnt;stat[1]=sne/nal;stat[2]=mx;
}
