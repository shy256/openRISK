typedef unsigned int u32;
extern __attribute__((import_module("env"),import_name("pow"))) double pow(double,double);
extern __attribute__((import_module("env"),import_name("log"))) double log(double);
extern __attribute__((import_module("env"),import_name("exp"))) double exp(double);
extern __attribute__((import_module("env"),import_name("sin"))) double sin(double);
static u32 state;
void seed(u32 v){state=v;}
static double uniform(void){
    u32 z=(state+=0x9e3779b9u);
    z=(z^(z>>16))*0x21f0aaadu;
    z=(z^(z>>15))*0x735a2d97u;
    return ((z^(z>>15))+.5)/4294967296.;
}
// Integrate the density at interval midpoints, then invert by binary search.
#define N 65536
static double cdf[N+1];
static double coord(double t,int normal){
    if(normal)return 16*t-8;
    double s=sin(t*1.5707963267948966);
    return s*s;
}
static void tabulate(double k,int normal){
    for(int j=0;j<N;j++){
        double x=coord((j+.5)/N,normal);
        double f=normal?exp(-x*x/2):pow(x,4*k+.5)*pow(1-x,4*(1-k)+.5);
        cdf[j+1]=cdf[j]+f;
    }
}
static double inverse(double u,int normal){
    double v=u*cdf[N];
    int l=0,r=N;
    while(r-l>1){
        int j=(l+r)/2;
        if(cdf[j]<v)l=j;else r=j;
    }
    return coord((l+(v-cdf[l])/(cdf[r]-cdf[l]))/N,normal);
}
void sample(double *z,int n,int lhs,int type,double a,double b,double c){
    if(!type){for(int i=0;i<n;i++)z[i]=a;return;}
    double k=c==a?0:(b-a)/(c-a);
    if(type==1||type==4)tabulate(k,type==4);
    for(int i=0;i<n;i++){
        double u=lhs?(i+uniform())/n:uniform();
        if(type==1) z[i]=a+(c-a)*inverse(u,0);
        if(type==2) z[i]=a+(b-a)*u;
        if(type==3) z[i]=u<k?a+__builtin_sqrt(u*(c-a)*(b-a)):c-__builtin_sqrt((1-u)*(c-a)*(c-b));
        if(type==4) z[i]=a+b*inverse(u,1);
    }
    if(lhs)for(int i=n-1;i>0;i--){
        int j=(int)(uniform()*(i+1));
        double tmp=z[i];z[i]=z[j];z[j]=tmp;
    }
}
int calc(double *out,int n,int op,double *x,double *y,double *z){
    for(int i=0;i<n;i++){
        double a=x[i],b=y[i],v=0;
        switch(op){
            case 0:v=a+b;break; case 1:v=a-b;break; case 2:v=a*b;break;
            case 3:v=a/b;break; case 4:v=pow(a,b);break;
            case 5:v=a<b;break;case 6:v=a>b;break;case 7:v=a<=b;break;
            case 8:v=a>=b;break;case 9:v=a==b;break;case 10:v=a!=b;break;
            case 11:v=a<b?a:b;break;case 12:v=a>b?a:b;break;
            case 13:v=__builtin_fabs(a);break;case 14:v=__builtin_sqrt(a);break;
            case 15:v=log(a);break;case 16:v=exp(a);break;
            case 17:v=a?b:z[i];break;case 18:v=-a;break;
        }
        if(!__builtin_isfinite(v))return i+1;
        out[i]=v;
    }
    return 0;
}
