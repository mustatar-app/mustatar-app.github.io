# the spruces that stand close by, on the slope that falls to the lake: they frame the place and move more than what is far
from trees import *
q='-q' in sys.argv; s=fresh(); BOXN=(-.50,-.075,.36,.17); W,H=camera(BOXN[0],BOXN[1],BOXN[2],BOXN[3],px=700 if q else 1800,z=0)
def big(seed,h,full=1.0):
    """a spruce to be seen from near: every branch bends down and up again, with hanging twigs full of needles"""
    r=np.random.default_rng(seed); V=[];Fc=[]
    def leaf(c,d,L,w):
        s_=np.cross(d,r.normal(0,1,3)); s_/=np.linalg.norm(s_)+1e-9; k=len(V); V.extend([c-s_*w*.4,c+s_*w*.4,c+d*L*.6+s_*w*.5,c+d*L]); Fc.append([k,k+1,k+2,k+3])
    nw=int(h*7.6); k=.62 if q else 1.0
    for i in range(nw):
        t=(i+r.uniform(-.35,.35))/nw; z=h*(.05+.95*np.clip(t,0,1)); R=h*.185*full*(1-t)**.78*(.72+.5*r.random())+.05
        for b in range(int(6+3*(1-t))):
            a=r.uniform(0,2*pi); L=R*(.55+.6*r.random()); dr=np.array([cos(a),sin(a),0]); sd=np.array([-sin(a),cos(a),0]); p0=np.array([0,0,z]); n=max(4,int(L*26*k)); dp=.42*(1-t)+.10
            for j in range(n):
                u=(j+.5)/n; c=p0+dr*L*u+np.array([0,0,L*(-dp*u*1.15+.42*u*u*(1.0-.3*t))]); wd=L*.34*(1-u)**.7*(.35+u)*1.25+.03
                for sg in (-1,1):
                    m=max(2,int(wd*34*k))
                    for e in range(m):
                        v=(e+.6)/m; pc=c+sd*sg*wd*v+dr*wd*v*.55+np.array([0,0,-.30*wd*v*(1+r.random())]); 
                        for _ in range(3): d=dr*.45+sd*sg*.75+np.array([0,0,-.55-.5*r.random()])+r.normal(0,.42,3); d/=np.linalg.norm(d); leaf(pc,d,r.uniform(.055,.105),.020)
    for i in range(7):
        a0,a1=i*2*pi/7,(i+1)*2*pi/7; m=len(V); w=h*.013; V.extend([np.array([cos(a0)*w,sin(a0)*w,-1.]),np.array([cos(a1)*w,sin(a1)*w,-1.]),np.array([0,0,h]),np.array([0,0,h])]); Fc.append([m,m+1,m+2,m+3])
    return np.array(V),np.array(Fc)
def near(nt): n=noise(nt,1.7,4,.7); return ramp(nt,n,[(.30,'#17241A'),(.52,'#25371F'),(.74,'#3E4C27')])
ms=mat('nspruce',near,rough=.72,trans=.20,spec=.28)
for i,(x,Y,z,h,f) in enumerate(((-.232,19.0,-3.2,9.3,1.0),(-.318,22.5,-3.6,7.4,1.1),(-.152,24.5,-4.0,5.1,1.05),(-.405,18.0,-3.0,6.0,1.1))):
    v,f_=big(900+i,h,f); o=mesh(f'n{i}',v,f_,ms); o.location=(x*Y/F,Y,z); o.rotation_euler=(0,0,i*1.3); print(i,len(v),flush=True)
passes('near',spp=16 if q else 64,albspp=8 if q else 64,which=('alb','aux','sky','front','back','side')); preview('near','/tmp/near.png')
