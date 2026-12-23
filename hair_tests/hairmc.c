// Monte Carlo light transport through a lock of roughly aligned hair fibres.
// Fibre model: port of pbrt-v4 HairBxDF (Marschner / d'Eon / Chiang lineage, pMax=3 plus residual).
// Build: gcc -O3 -march=native -ffast-math -fopenmp hairmc.c -o hairmc -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
#include <omp.h>
#define PM 3
typedef struct {uint64_t s;} rng; static inline double U(rng*r){r->s+=0x9E3779B97F4A7C15ULL;uint64_t z=r->s;z=(z^(z>>30))*0xBF58476D1CE4E5B9ULL;z=(z^(z>>27))*0x94D049BB133111EBULL;z^=z>>31;return ((z>>11)+0.5)*(1.0/9007199254740992.0);}
static double I0(double x){double v=0,x2=1,f=1;int64_t i4=1;for(int i=0;i<10;i++){if(i>1)f*=i;v+=x2/(i4*f*f);x2*=x*x;i4*=4;}return v;}
static double lI0(double x){return x>12?x+0.5*(-log(2*M_PI)+log(1/x)+1/(8*x)):log(I0(x));}
static double Mp(double ci,double co,double si,double so,double v){double a=ci*co/v,b=si*so/v;return v<=.1?exp(lI0(a)-b-1/v+0.6931+log(1/(2*v))):exp(-b)*I0(a)/(sinh(1/v)*2*v);}
static double Fr(double c,double eta){c=fabs(c);if(c>1)c=1;double s2=(1-c*c)/(eta*eta);if(s2>=1)return 1;double ct=sqrt(1-s2);double a=(eta*c-ct)/(eta*c+ct),b=(c-eta*ct)/(c+eta*ct);return .5*(a*a+b*b);}
static double lgst(double x,double s){x=fabs(x);double e=exp(-x/s);return e/(s*(1+e)*(1+e));} static double lcdf(double x,double s){return 1/(1+exp(-x/s));}
static double tl(double x,double s){return lgst(x,s)/(lcdf(M_PI,s)-lcdf(-M_PI,s));}
static double Np(double phi,int p,double s,double go,double gt){double d=phi-(2*p*gt-2*go+p*M_PI);while(d>M_PI)d-=2*M_PI;while(d<-M_PI)d+=2*M_PI;return tl(d,s);}
typedef struct {double v[PM+1],s,sk[PM],ck[PM],eta;} fib;
static fib mk(double bm,double bn,double al,double eta){fib f;f.v[0]=pow(0.726*bm+0.812*bm*bm+3.7*pow(bm,20),2);f.v[1]=.25*f.v[0];f.v[2]=4*f.v[0];f.v[3]=f.v[2];f.s=0.626657069*(0.265*bn+1.194*bn*bn+5.372*pow(bn,22));f.sk[0]=sin(al*M_PI/180);f.ck[0]=sqrt(1-f.sk[0]*f.sk[0]);for(int i=1;i<PM;i++){f.sk[i]=2*f.ck[i-1]*f.sk[i-1];f.ck[i]=f.ck[i-1]*f.ck[i-1]-f.sk[i-1]*f.sk[i-1];}f.eta=eta;return f;}
static void tiltp(const fib*f,int p,double so,double co,double*s,double*c){if(p==0){*s=so*f->ck[1]-co*f->sk[1];*c=co*f->ck[1]+so*f->sk[1];}else if(p==1){*s=so*f->ck[0]+co*f->sk[0];*c=co*f->ck[0]-so*f->sk[0];}else if(p==2){*s=so*f->ck[2]+co*f->sk[2];*c=co*f->ck[2]-so*f->sk[2];}else{*s=so;*c=co;}*c=fabs(*c);}
// sample one scattering event; dir coordinates: x along fibre. returns weight per channel, new direction (pointing away)
static int scat(const fib*f,const double sa[3],const double wo[3],rng*r,double wi[3],double wt[3],int*lobe){
  double h=2*U(r)-1,so=wo[0],co=sqrt(fmax(0,1-so*so)),po=atan2(wo[2],wo[1]),go=asin(h); double st=so/f->eta,ct=sqrt(1-st*st),ep=sqrt(f->eta*f->eta-so*so)/fmax(co,1e-9),sg=h/ep,cg=sqrt(fmax(0,1-sg*sg)),gt=asin(fmax(-1,fmin(1,sg)));
  double A[PM+1][3],F=Fr(co*sqrt(1-h*h),f->eta); for(int k=0;k<3;k++){double T=exp(-sa[k]*2*cg/ct);A[0][k]=F;A[1][k]=(1-F)*(1-F)*T;for(int p=2;p<PM;p++)A[p][k]=A[p-1][k]*T*F;A[PM][k]=A[PM-1][k]*F*T/fmax(1e-12,1-T*F);}
  double P[PM+1],S=0;for(int p=0;p<=PM;p++){P[p]=(A[p][0]+A[p][1]+A[p][2])/3;S+=P[p];} for(int p=0;p<=PM;p++)P[p]/=S;
  double u=U(r);int p=0;while(p<PM&&u>P[p]){u-=P[p];p++;} *lobe=p; double sp,cp;tiltp(f,p,so,co,&sp,&cp);
  double u0=fmax(U(r),1e-5),u1=U(r),v=f->v[p],cth=1+v*log(u0+(1-u0)*exp(-2/v)),sth=sqrt(fmax(0,1-cth*cth)); double si=-cth*sp+sth*cos(2*M_PI*u1)*cp; si=fmax(-1,fmin(1,si)); double ci=sqrt(1-si*si);
  double dphi; if(p<PM){double k=lcdf(M_PI,f->s)-lcdf(-M_PI,f->s),uu=U(r);double x=-f->s*log(1/(uu*k+lcdf(-M_PI,f->s))-1);x=fmax(-M_PI,fmin(M_PI,x));dphi=2*p*gt-2*go+p*M_PI+x;}else dphi=2*M_PI*U(r);
  wi[0]=si;wi[1]=ci*cos(po+dphi);wi[2]=ci*sin(po+dphi);
  double pdf=0,fs[3]={0,0,0};for(int q=0;q<=PM;q++){double s2,c2,g; if(q<PM){tiltp(f,q,so,co,&s2,&c2);g=Mp(ci,c2,si,s2,f->v[q])*Np(dphi,q,f->s,go,gt);}else g=Mp(ci,co,si,so,f->v[PM])/(2*M_PI);pdf+=g*P[q];for(int k=0;k<3;k++)fs[k]+=g*A[q][k];}
  if(!(pdf>0))return 0;for(int k=0;k<3;k++)wt[k]=fs[k]/pdf;return 1;}
static void frame(const double a[3],double b[3],double c[3]){double t[3]={0,0,1};if(fabs(a[2])>.9){t[2]=0;t[1]=1;}b[0]=a[1]*t[2]-a[2]*t[1];b[1]=a[2]*t[0]-a[0]*t[2];b[2]=a[0]*t[1]-a[1]*t[0];double n=sqrt(b[0]*b[0]+b[1]*b[1]+b[2]*b[2]);for(int i=0;i<3;i++)b[i]/=n;c[0]=a[1]*b[2]-a[2]*b[1];c[1]=a[2]*b[0]-a[0]*b[2];c[2]=a[0]*b[1]-a[1]*b[0];}
int main(int ac,char**av){ // ce cp tau spreadDeg inclDeg nphotons beta_m beta_n
  double ce=atof(av[1]),cph=atof(av[2]),tau=atof(av[3]),sd=atof(av[4])*M_PI/180,inc=atof(av[5])*M_PI/180;long n=atol(av[6]);double bm=ac>7?atof(av[7]):.3,bn=ac>8?atof(av[8]):.3;
  double sa[3]={ce*.419+cph*.187,ce*.697+cph*.4,ce*1.37+cph*1.05};const double L[3]={.2126,.7152,.0722}; fib f=mk(bm,bn,2,1.55);
  enum{OR=400};static double RO[OR+1],TO[OR+1],RH[OR+1],RF[OR+1];double Rc[3]={0,0,0},R1c[3]={0,0,0},lob[PM+1]={0},alb[3]={0,0,0};
  #pragma omp parallel
  {double ro[OR+1]={0},to[OR+1]={0},rh[OR+1]={0},rf[OR+1]={0},rc[3]={0},r1c[3]={0},lo[PM+1]={0},al[3]={0};rng r={0x1234567ULL*(omp_get_thread_num()+1)*7919};
   #pragma omp for schedule(dynamic,10000)
   for(long i=0;i<n;i++){double d[3]={sin(inc),0,-cos(inc)},z=0,w[3]={1,1,1};int o=0;
     while(1){ // free flight: collision rate per unit length = sin(angle to mean axis) for unit n*d ; slab thickness tau
       double sn=sqrt(fmax(1e-6,1-d[0]*d[0]));double t=-log(U(&r))/sn;double nz=z+d[2]*t;
       if(nz>=0||nz<=-tau){int k=o<OR?o:OR;double y=L[0]*w[0]+L[1]*w[1]+L[2]*w[2];if(nz>=0){ro[k]+=y;double th=asin(fmax(-1,fmin(1,d[0]))),dl=fabs(th-inc)*180/M_PI;if(dl<8)rh[k]+=y;else if(dl>20&&dl<45)rf[k]+=y;for(int c=0;c<3;c++){rc[c]+=w[c];if(o==1)r1c[c]+=w[c];}}else to[k]+=y;break;}
       z=nz;o++;double a[3];{double g1=sqrt(-2*log(U(&r)))*sd,g2=2*M_PI*U(&r);a[0]=1;a[1]=g1*cos(g2);a[2]=g1*sin(g2);double q=sqrt(1+a[1]*a[1]+a[2]*a[2]);for(int c=0;c<3;c++)a[c]/=q;}
       double b[3],c3[3];frame(a,b,c3);double wo[3]={-(d[0]*a[0]+d[1]*a[1]+d[2]*a[2]),-(d[0]*b[0]+d[1]*b[1]+d[2]*b[2]),-(d[0]*c3[0]+d[1]*c3[1]+d[2]*c3[2])},wi[3],wt[3];int lb;
       if(!scat(&f,sa,wo,&r,wi,wt,&lb))break;if(o==1){double y=0;for(int c=0;c<3;c++){y+=L[c]*wt[c];al[c]+=wt[c];}lo[lb]+=y;}
       for(int c=0;c<3;c++){w[c]*=wt[c];d[c]=wi[0]*a[c]+wi[1]*b[c]+wi[2]*c3[c];}
       double mx=fmax(w[0],fmax(w[1],w[2]));if(mx<1e-3){if(U(&r)<.1){for(int c=0;c<3;c++)w[c]*=10;}else break;}
     }}
   #pragma omp critical
   {for(int i=0;i<=OR;i++){RO[i]+=ro[i];TO[i]+=to[i];RH[i]+=rh[i];RF[i]+=rf[i];}for(int c=0;c<3;c++){Rc[c]+=rc[c];R1c[c]+=r1c[c];alb[c]+=al[c];}for(int p=0;p<=PM;p++)lob[p]+=lo[p];}
  }
  double R=0,T=0,H=0,FF=0,ev=0;for(int i=0;i<=OR;i++){R+=RO[i];T+=TO[i];H+=RH[i];FF+=RF[i];} ev=lob[0]+lob[1]+lob[2]+lob[3];
  double cum=0;int k95=0,k99=0;for(int i=0;i<=OR;i++){cum+=RO[i];if(!k95&&cum>=.95*R)k95=i;if(!k99&&cum>=.99*R)k99=i;}
  double b1=RO[1],b2=0,b3=0,b4=0;for(int i=2;i<=3;i++)b2+=RO[i];for(int i=4;i<=10;i++)b3+=RO[i];for(int i=11;i<=OR;i++)b4+=RO[i];
  printf("ce %.2f tau %.1f inc %.0f | R %.4f T %.4f | share of reflected light by order 1:%.3f 2-3:%.3f 4-10:%.3f 11+:%.3f | orders for 95%%:%d 99%%:%d | highlight band 1st-order share %.3f, between highlights %.3f | RGB total %.3f %.3f %.3f single %.3f %.3f %.3f | first-hit albedo %.3f %.3f %.3f lobes R %.3f TT %.3f TRT %.3f rest %.3f\n",ce,tau,inc*180/M_PI,R/n,T/n,b1/R,b2/R,b3/R,b4/R,k95,k99,RH[1]/H,RF[1]/FF,Rc[0]/n,Rc[1]/n,Rc[2]/n,R1c[0]/n,R1c[1]/n,R1c[2]/n,alb[0]/n/(1-exp(-tau)),alb[1]/n/(1-exp(-tau)),alb[2]/n/(1-exp(-tau)),lob[0]/ev,lob[1]/ev,lob[2]/ev,lob[3]/ev);
}
