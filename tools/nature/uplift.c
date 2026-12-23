// mountains as they really form: the land rises, rivers cut it (stream-power law, implicit), slopes slide when too steep
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
static int N; static float*h,*U,*A; static int*rec,*ord; static unsigned rs; static float rnd(){ rs^=rs<<13; rs^=rs>>17; rs^=rs<<5; return (rs>>8)/16777216.f; }
static float g2[256][2]; static int pm[256];
static float gn(float x,float y){ int xi=(int)floorf(x), yi=(int)floorf(y); float fx=x-xi, fy=y-yi, u=fx*fx*fx*(fx*(fx*6-15)+10), v=fy*fy*fy*(fy*(fy*6-15)+10);
  #define G(a,b) ({int k=pm[(pm[(xi+a)&255]+yi+b)&255]; g2[k][0]*(fx-a)+g2[k][1]*(fy-b);})
  float a=G(0,0),b=G(1,0),c=G(0,1),d=G(1,1); return ((a+(b-a)*u)+((c+(d-c)*u)-(a+(b-a)*u))*v)*1.5f; }
static int cmp(const void*a,const void*b){ float x=h[*(int*)a],y=h[*(int*)b]; return x<y?-1:x>y; }
static int*hp; static int hs; static unsigned char*seen;
static void push(int i){ int k=hs++; hp[k]=i; while(k>0){ int p=(k-1)/2; if(h[hp[p]]<=h[hp[k]])break; int t=hp[p];hp[p]=hp[k];hp[k]=t;k=p; } }
static int pop(){ int r=hp[0]; hp[0]=hp[--hs]; int k=0; for(;;){ int a=2*k+1,m=k; if(a<hs&&h[hp[a]]<h[hp[m]])m=a; if(a+1<hs&&h[hp[a+1]]<h[hp[m]])m=a+1; if(m==k)break; int t=hp[m];hp[m]=hp[k];hp[k]=t;k=m; } return r; }
int main(int c,char**v){ N=atoi(v[1]); int it=atoi(v[2]); rs=atoi(v[3])*7919+13; float K=atof(v[4]), talus=atof(v[5]); float dx=atof(v[7]);
  int n=N*N; h=malloc(4*n);U=malloc(4*n);A=malloc(4*n);rec=malloc(4*n);ord=malloc(4*n);
  for(int i=0;i<256;i++){ pm[i]=i; float a=rnd()*6.2831853f; g2[i][0]=cosf(a); g2[i][1]=sinf(a);} for(int i=255;i>0;i--){int j=rnd()*(i+1); int t=pm[i]; pm[i]=pm[j]; pm[j]=t;}
  for(int y=0;y<N;y++)for(int x=0;x<N;x++){ int i=y*N+x; float px=(float)x/N,py=(float)y/N; float e=fminf(fminf(px,1-px),fminf(py,1-py)); float ed=fminf(1,e*7); float s=0,a=1,f=3; for(int o=0;o<5;o++){ s+=a*gn(px*f+o*7,py*f+3*o); a*=.5; f*=2; } U[i]=ed*fmaxf(.12f,.62f+.75f*s); h[i]=rnd()*2+ed*8*(1+s); }
  float dt=2.5e5f; static const int ox[8]={1,-1,0,0,1,1,-1,-1}, oy[8]={0,0,1,-1,1,-1,1,-1};
  hp=malloc(4*n); seen=malloc(n); float*KK=malloc(4*n); for(int y=0;y<N;y++)for(int x=0;x<N;x++){ float q=gn(x*14.f/N,y*14.f/N)+.6f*gn(x*31.f/N+4,y*31.f/N); KK[y*N+x]=K*expf(q*1.1f); }
  for(int t=0;t<it;t++){ hs=0; int no=0; for(int i=0;i<n;i++)seen[i]=0; for(int x=0;x<N;x++){ int e[4]={x,(N-1)*N+x,x*N,x*N+N-1}; for(int k=0;k<4;k++) if(!seen[e[k]]){ seen[e[k]]=1; h[e[k]]=0; rec[e[k]]=e[k]; push(e[k]); } }
    while(hs){ int i=pop(); ord[no++]=i; int x=i%N,y=i/N; int st=(int)(rnd()*8); for(int kk=0;kk<8;kk++){ int k=(kk+st)&7; int X=x+ox[k],Y=y+oy[k]; if(X<0||Y<0||X>=N||Y>=N)continue; int j=Y*N+X; if(seen[j])continue; seen[j]=1; rec[j]=i; if(h[j]<=h[i])h[j]=h[i]+.002f+.004f*rnd(); push(j); } }
    for(int q=0;q<n;q++){ int i=ord[q]; int x=i%N,y=i/N; if(x==0||y==0||x==N-1||y==N-1)continue; float bs=(h[i]-h[rec[i]])/((abs(i-rec[i])==1||abs(i-rec[i])==N)?1:1.41421f); for(int k=0;k<8;k++){ int j=(y+oy[k])*N+x+ox[k]; float sl=(h[i]-h[j])/(k<4?1:1.41421f)*(.92f+.16f*rnd()); if(sl>bs){bs=sl;rec[i]=j;} } }
    for(int i=0;i<n;i++)A[i]=dx*dx; for(int q=n-1;q>=0;q--){ int i=ord[q]; if(rec[i]!=i) A[rec[i]]+=A[i]; }
    for(int q=0;q<n;q++){ int i=ord[q],j=rec[i]; if(j==i){ h[i]=0; continue; } int d=abs(i-j); float L=dx*((d==1||d==N)?1:1.41421f); float F=KK[i]*dt*powf(A[i],.45f)/L; float nh=(h[i]+dt*U[i]*5e-4f+F*h[j])/(1+F); float mx=h[j]+talus*(.75f+.5f*rnd())*L; if(nh>mx) nh=mx; h[i]=nh; } }
  // a little softening of slopes, and fine rock
  float*b=malloc(4*n); for(int p=0;p<2;p++){ for(int i=0;i<n;i++)b[i]=h[i]; for(int y=1;y<N-1;y++)for(int x=1;x<N-1;x++){ int i=y*N+x; h[i]=.6f*b[i]+.1f*(b[i-1]+b[i+1]+b[i-N]+b[i+N]); } }
  float m=0; for(int i=0;i<n;i++) if(h[i]>m)m=h[i]; FILE*f=fopen(v[6],"wb"); fwrite(h,4,n,f); fclose(f); printf("max %f m, width %f m\n",m,N*dx); }
