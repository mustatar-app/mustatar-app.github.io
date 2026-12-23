from lib3 import *
import body as B
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter
KIND='umbrella' if 'umbrella' in sys.argv else 'pockets'; q='-q' in sys.argv
AT=(.115*11.4/F,11.4); 
def coatshape(P,F,G,J,arm):
    """the coat before it falls: around the body with room to move, wider to the hem"""
    nT,nZ=168,120; Zt,Zb=1.515,.47; th=np.linspace(0,2*pi,nT,endpoint=False); zz=np.linspace(Zt,Zb,nZ); R=np.zeros((nZ,nT)); cy=np.zeros(nZ); pts=P[~arm]
    for i,z in enumerate(zz):
        s=pts[np.abs(pts[:,2]-z)<.022][:,:2]; c=(s.max(0)+s.min(0))/2; cy[i]=c[1]
    cy=gaussian_filter(cy,6)
    for i,z in enumerate(zz):
        s=pts[np.abs(pts[:,2]-z)<.022][:,:2]-[0,cy[i]]; h=s[ConvexHull(s).vertices]; a=np.arctan2(h[:,1],h[:,0]); o=np.argsort(a); h=h[o]; n=np.roll(h,-1,0)
        for k,t in enumerate(th):
            u=np.array([cos(t),sin(t)]); d=n-h; den=u[0]*d[:,1]-u[1]*d[:,0]; tt=(h[:,0]*d[:,1]-h[:,1]*d[:,0])/np.where(abs(den)<1e-9,1e-9,den); s_=(h[:,0]*u[1]-h[:,1]*u[0])/np.where(abs(den)<1e-9,1e-9,den); ok=(tt>0)&(s_>=-1e-6)&(s_<=1+1e-6); R[i,k]=tt[ok].max() if ok.any() else .1
    R=gaussian_filter(R,(3,3),mode=('nearest','wrap')); ease=np.interp(zz,[.47,.70,.95,1.12,1.30,1.42,1.515],[.150,.105,.062,.036,.030,.020,.014]); w=1+.10*np.cos(th*5+.6)[None]*np.clip((.95-zz)/.5,0,1)[:,None]; sh=np.clip((zz-1.415)/.10,0,1)[:,None]; R=R*(1-sh)+(.088+.014*np.abs(np.cos(th))[None])*sh; R=R+ease[:,None]*w
    V=np.stack([R*np.cos(th),R*np.sin(th)+cy[:,None],np.repeat(zz[:,None],nT,1)],-1); return V,zz,th
def tube(path,rad,n=36,closed=False):
    path=np.array(path); T=np.gradient(path,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; up=np.array([0,0,1.]); V=[]; ref=np.cross(T[0],[.1,1,.2]); ref/=np.linalg.norm(ref)
    for p,t,r in zip(path,T,rad):
        ref=ref-t*(ref@t); ref/=np.linalg.norm(ref); b=np.cross(t,ref)
        for k in range(n): a=2*pi*k/n; V.append(p+(ref*cos(a)+b*sin(a))*r)
    return np.array(V),wrapgrid(len(path),n)
def wrapgrid(m,n): i=np.arange(m*n).reshape(m,n); j=np.roll(i,-1,1); return np.stack([i[:-1],j[:-1],j[1:],i[1:]],-1).reshape(-1,4)
def spl(p,n):
    from scipy.interpolate import CubicSpline
    p=np.array(p); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; return CubicSpline(t,p)(np.linspace(0,t[-1],n))
def cloth(o,pin,frames=70,quality=8,stiff=18,wind=0):
    g=o.vertex_groups.new(name='pin')
    for v,w in enumerate(pin):
        if w>0: g.add([v],float(w),'REPLACE')
    m=o.modifiers.new('cloth','CLOTH'); c=m.settings; c.quality=quality; c.mass=.35; c.tension_stiffness=stiff; c.compression_stiffness=stiff; c.shear_stiffness=6; c.bending_stiffness=1.2; c.air_damping=2; c.vertex_group_mass='pin'; m.collision_settings.distance_min=.006; m.collision_settings.use_self_collision=False; m.point_cache.frame_end=frames; return m
def freeze(o,frames):
    s=bpy.context.scene
    for f in range(1,frames+1): s.frame_set(f)
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=bpy.data.meshes.new_from_object(e); o.modifiers.clear(); o.data=me; s.frame_set(1); return np.array([v.co for v in me.vertices])
def build():
    P,Fc,G,J,bd=B.person(KIND); W=B.json.load(open(B.D+'rigs/default_weights.mhw'))['weights']; arm=np.zeros(len(P))
    for b,l in W.items():
        if any(k in b for k in('arm','wrist','finger','metacarp')):
            l=np.array(l); np.add.at(arm,l[:,0].astype(int),l[:,1])
    keep=np.zeros(len(P),bool); keep[bd]=True; isarm=((arm>.35)&~((P[:,2]>1.33)&(np.abs(P[:,0])<.232)))|~keep
    s=bpy.context.scene; faces=np.array([f for f,g in zip(Fc,G) if g=='body'])
    parts=[]
    def pmat(name,col,**k): return mat(name,col,**k)
    # the body: only to hold the clothes; the head and neck are seen a little (skin, short hair; from behind)
    def skin(nt):
        tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'],sp.inputs[0]); n=noise(nt,160,3,.7); y=mathn(nt,'ADD',sp.outputs[1],mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n,.5),.02)); hair=mathn(nt,'MULTIPLY',mathn(nt,'LESS_THAN',y,.055),mathn(nt,'GREATER_THAN',mathn(nt,'ADD',sp.outputs[2],mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n,.5),.03)),1.592)); return mixc(nt,mathn(nt,'LESS_THAN',sp.outputs[2],1.45),mixc(nt,hair,'#A87B5B',ramp(nt,n,[(.35,'#15100D'),(.65,'#2C221C')])),ramp(nt,n,[(.3,'#1A130E'),(.7,'#33261B')]))   # below the neck: dark gloves
    bo=mesh('body',P,faces,mat('skin',skin,rough=.6),smooth=True); bo.modifiers.new('col','COLLISION'); bo.collision.thickness_outer=.008; bo.collision.damping=.6
    wool=lambda nt: mixc(nt,mathn(nt,'MULTIPLY',noise(nt,420,3,.8),.55),'#1D2F40','#38536B')
    mw=mat('wool',wool,rough=.92,spec=.12,sway=lambda nt:(lambda sp:mathn(nt,'MULTIPLY',mathn(nt,'MAXIMUM',mathn(nt,'SUBTRACT',.98,sp),0.0),.9))(xyz(nt,2)))
    V,zz,th=coatshape(P,Fc,G,J,isarm); nZ,nT=V.shape[:2]; f=wrapgrid(nZ,nT); 
    # the opening at the back, from the hem up
    kb=int(np.argmin(np.abs(th-1.5*pi))); slit=[]; 
    vid=np.arange(nZ*nT).reshape(nZ,nT); VV=V.reshape(-1,3).copy(); top=int(np.argmin(np.abs(zz-.80))); extra=[]; mp={}
    for i in range(top+1,nZ): mp[vid[i,kb]]=len(VV)+len(extra); extra.append(V[i,kb]+np.array([.003,0,0]))
    f=f.copy(); 
    for r_ in range(len(f)):
        i,k=divmod(r_,nT)
        if k==kb: f[r_]=[mp.get(v,v) for v in f[r_]]
    VV=np.r_[VV,np.array(extra)]; co=mesh('coat',VV,f,mw,smooth=True); pin=np.clip((VV[:,2]-1.31)/.10,0,1); cloth(co,pin)
    sl=[]
    for sd in ('L','R'):
        a,e,w=J[f'upperarm01.{sd}'],J[f'lowerarm01.{sd}'],J[f'wrist.{sd}']; inn=np.array([-.058 if a[0]>0 else .058,0,.018]); end=w+(w-e)*(.02 if not(KIND=='umbrella' and sd=='R') else -.06); path=spl([a+inn,a+(e-a)*.35,e+(np.array([0,-.012,0])),e+(end-e)*.55,end],64); rad=np.interp(np.linspace(0,1,64),[0,.05,.16,.45,.55,.9,1],[.030,.058,.080,.073,.072,.060,.056]); v,ff=tube(path,rad,44); o=mesh('sleeve'+sd,v,ff,mw,smooth=True); t=np.repeat(np.linspace(0,1,64),44); cloth(o,np.clip(np.maximum(1-t/.10,(t-.93)/.05),0,1),stiff=9); sl.append(o)
    fr=70
    for i in range(1,fr+1): s.frame_set(i)
    dg=bpy.context.evaluated_depsgraph_get()
    for o in [co]+sl:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o['new']=me.name
    for o in [co]+sl: o.modifiers.clear(); o.data=bpy.data.meshes[o['new']]
    s.frame_set(1); bo.modifiers.clear()
    for o in [co]+sl:
        m=o.modifiers.new('sm','SMOOTH'); m.factor=.35; m.iterations=2; m=o.modifiers.new('so','SOLIDIFY'); m.thickness=.007; m.offset=0; m=o.modifiers.new('sub','SUBSURF'); m.levels=1; m.render_levels=1
    dg=bpy.context.evaluated_depsgraph_get(); ce=co.evaluated_get(dg)
    # the yoke: the coat's own cloth over the shoulders and the top of the arms, close to the body
    zc=P[:,2]; yf=np.array([f_ for f_,g in zip(Fc,G) if g=='body' and zc[f_].min()>1.30 and zc[f_].max()<1.560 and np.abs(P[f_][:,0]).max()<.262]); yk=mesh('yoke',P,yf,mw,smooth=True); nr=np.zeros(len(P)*3); yk.data.vertices.foreach_get('normal',nr); yk.data.vertices.foreach_set('co',(P+nr.reshape(-1,3)*.019).ravel()); m=yk.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=6; m=yk.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=2
    # the half belt at the back, with two buttons, laid on the cloth
    def back(x,z):
        ok,loc,nrm,_=ce.ray_cast((x,-1.0,z),(0,1,0)); return loc.y if ok else -.12
    xs=np.linspace(-.125,.125,36); hs=np.linspace(-.024,.024,5); bv=[]; 
    for dy in (-.010,-.002):
        for h in hs:
            for x in xs: bv.append([x,back(x,1.10)*.65+back(x,1.10+h)*.35+dy,1.10+h])
    n=len(xs); a=grid(n,5); mesh('belt',np.array(bv),np.r_[a,a+n*5],mw,smooth=True).modifiers.new('s','SOLIDIFY').thickness=.006
    mb=mat('button',lambda nt:mixc(nt,.5,'#2A1F17','#4A3828'),rough=.35,spec=.6)
    for x in (-.105,.105): bpy.ops.mesh.primitive_uv_sphere_add(radius=.012,location=(x,back(x,1.10)-.014,1.10),segments=16,ring_count=8); o=bpy.context.object; o.scale=(1,.45,1); o.data.materials.append(mb)
    # the seam down the back
    ss=np.linspace(1.46,.82,80); sv=np.array([[sx,back(0,z)-.0035,z] for z in ss for sx in (-.0022,.0022)]); mesh('seam',sv,np.array([[2*i,2*i+1,2*i+3,2*i+2] for i in range(79)]),mat('seam',lambda nt:mixc(nt,.5,'#101C27','#142230'),rough=1))
    # trousers and boots
    leg=np.unique([i for f_,g in zip(Fc,G) if g=='helper-tights' for i in f_]); lf=np.array([f_ for f_,g in zip(Fc,G) if g=='helper-tights' and P[f_][:,2].max()<.93 and P[f_][:,2].min()>.06]); lv=P.copy()
    from mathutils import Vector, noise as mn
    tm=mesh('trous',lv,lf,mat('trous',lambda nt:mixc(nt,noise(nt,300,3,.8),'#1B2027','#3A414B'),rough=.95,spec=.1),smooth=True); nr=np.zeros((len(lv),3)); tm.data.vertices.foreach_get('normal',tmp:=np.zeros(len(lv)*3)); nr=tmp.reshape(-1,3)
    d=np.array([.014+.012*np.clip((.45-p[2])/.4,0,1)+.010*mn.noise(Vector((p[0]*9,p[1]*9,p[2]*22)))+.006*mn.noise(Vector((p[0]*22,p[1]*22,p[2]*48))) for p in lv]); tm.data.vertices.foreach_set('co',(lv+nr*d[:,None]).ravel()); m=tm.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=2
    bf=np.array([f_ for f_,g in zip(Fc,G) if g=='body' and P[f_][:,2].max()<.30]); bt=mesh('boots',P,bf,mat('boots',lambda nt:mixc(nt,noise(nt,40,5,.7),'#1E140D','#4B3422'),rough=.5,spec=.4),smooth=True); bt.data.vertices.foreach_get('normal',tmp); bt.data.vertices.foreach_set('co',(P+tmp.reshape(-1,3)*.024).ravel()); m=bt.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.006; m.use_smooth_shade=True; m=bt.modifiers.new('sm','SMOOTH'); m.iterations=5; m.factor=.5
    # the cap: knitted, with a turned-up edge
    hd=P[bd][(P[bd,2]>1.60)]; ce_=np.array([0,(hd[:,1].max()+hd[:,1].min())/2-.004,1.69]); d=hd-ce_; nA,nB=192,60; A=np.linspace(0,2*pi,nA,endpoint=False); 
    def hr(dirs):
        out=np.zeros(len(dirs)); 
        for i,u in enumerate(dirs): out[i]=(d@u).max()
        return out
    cap=[]; El=np.linspace(-.18,pi/2,nB)
    for e in El: cap.append(hr(np.stack([np.cos(A)*cos(e),np.sin(A)*cos(e),np.full(nA,sin(e))],-1)))
    cap=gaussian_filter(np.array(cap),(4,5),mode=('nearest','wrap')); EA,AA=np.meshgrid(El,A,indexing='ij'); top=np.clip((EA-.9)/.65,0,1); rr=cap+.011+.010*top+.0022*np.cos(AA*44)*np.cos(EA)
    cv=np.stack([rr*np.cos(AA)*np.cos(EA),rr*np.sin(AA)*np.cos(EA)-.012*top,rr*np.sin(EA)],-1)+ce_; knit=lambda c1,c2,sc: (lambda nt: mixc(nt,noise(nt,sc,3,.75),c1,c2)); mk=mat('knit',knit('#1F3B4E','#446A82',170),rough=.95,spec=.08)
    mesh('cap',cv.reshape(-1,3),wrapgrid(nB,nA),mk,smooth=True); k=13; cu=[]
    for i,t in enumerate(np.linspace(0,1,12)): j=np.interp(t,[0,1],[0,k]); r0=cap[int(j)]+.013+.010*sin(pi*min(1,t*1.0))**.6+.0026*np.cos(A*44); e=El[int(j)]; z_=ce_[2]+cap[int(j)].mean()*sin(e)-.004; cu.append(np.stack([r0*np.cos(A)*cos(e),r0*np.sin(A)*cos(e)+ce_[1],np.full(nA,z_+.002*0)],-1))
    mesh('cuff',np.array(cu).reshape(-1,3),wrapgrid(12,nA),mk,smooth=True).modifiers.new('s','SOLIDIFY').thickness=.006
    # the scarf: twice round the neck, one end down the back
    ms=mat('scarf',knit('#A8641C','#E9A545',210),rough=.95,spec=.08,trans=.12,sway=lambda nt:mathn(nt,'MULTIPLY',mathn(nt,'MAXIMUM',mathn(nt,'SUBTRACT',1.47,xyz(nt,2)),0.0),1.9)); nk=J['neck01']; wr=[]
    for t in np.linspace(0,1,150): a=-pi/2+.5+t*4*pi*.96; r1=.094+.012*sin(a*1.5+1)+.010*t; wr.append([nk[0]+r1*cos(a)*1.06,nk[1]+.018+r1*sin(a)*1.02,1.508+.030*sin(a*.5+.4)+.034*t+.012*sin(a+2)])
    v,ff=tube(wr,np.full(150,.036),48); v=v.reshape(150,48,3); c=np.array(wr)[:,None]; pv=v-c; ang=np.arctan2(pv[...,2],np.linalg.norm(pv[...,:2],axis=-1)); fold=1+.16*np.sin(np.arange(48)*2*pi/48*5+np.linspace(0,9,150)[:,None])+.05*np.sin(np.arange(48)*2*pi/48*11+np.linspace(0,25,150)[:,None]); v=c+pv*fold[...,None]*np.array([1,1,1.18]); mesh('scarf',v.reshape(-1,3),ff,ms,smooth=True)
    n1,n2=70,26; U,T_=np.meshgrid(np.linspace(-1,1,n2),np.linspace(0,1,n1)); xw=.052+.012*T_; x=.045+U*xw+.010*np.sin(T_*5+1); z=1.505-.36*T_; y=np.array([[back(xx,min(zzz,1.45)) for xx,zzz in zip(a_,b_)] for a_,b_ in zip(x,z)])-.016-.010*np.cos(U*pi*2.2+T_*3)*(.4+T_)-.030*np.exp(-((T_)/.10)**2)
    y=gaussian_filter(y,(2,1)); mesh('tail',np.stack([x,y,z],-1).reshape(-1,3),grid(n2,n1),ms,smooth=True).modifiers.new('s','SOLIDIFY').thickness=.007
    rg=np.random.default_rng(5); fv=[];ff=[]
    for i in range(26):
        x0=x[-1,i]; y0=y[-1,i]; p=np.array([x0,y0,z[-1,i]]); L=rg.uniform(.035,.05); dx=rg.normal(0,.006); 
        for j in range(4): t=j/3; fv+= [p+[dx*t-.0018,-.002*t,-L*t],p+[dx*t+.0018,-.002*t,-L*t]]
        k=len(fv)-8; ff+=[[k+2*j,k+2*j+1,k+2*j+3,k+2*j+2] for j in range(3)]
    mesh('fringe',np.array(fv),np.array(ff),ms)
    if KIND=='umbrella':
        hnd=J['wrist.R']+(J['wrist.R']-J['lowerarm01.R'])*.10; ap=np.array([hnd[0]-.05,hnd[1]-.10,2.165]); ax=ap-hnd; ax/=np.linalg.norm(ax); u=np.cross(ax,[0,1,0]); u/=np.linalg.norm(u); w=np.cross(ax,u); nR,nS=26,16*8; uv=[]; Ru,Hu=.60,.235
        for i in range(nR):
            t=i/(nR-1)
            for k in range(nS):
                a=2*pi*k/nS; c=abs(((k%16)/16)-.5)*2; inn=1-.075*(1-c**2)*t**2; sag=.020*(1-c**2)*sin(pi*min(t,1))*1.0; r_=Ru*t*inn; hh=-Hu*(1-cos(t*1.38))/(1-cos(1.38))-sag+.028*(1-c**2)*t**3; uv.append(ap+u*r_*cos(a)+w*r_*sin(a)+ax*hh)
        mu=mat('umb',lambda nt:mixc(nt,noise(nt,12,2),'#B9701F','#D98F33'),rough=.5,trans=.38,spec=.4); mesh('umb',np.array(uv),wrapgrid(nR,nS),mu,smooth=True); mm=mat('metal',lambda nt:mixc(nt,.5,'#22262B','#3A4048'),rough=.35,spec=.7)
        v,ff=tube([hnd-ax*.10+(ap-hnd+ax*.15)*t for t in np.linspace(0,1,12)],np.full(12,.0055),12); mesh('shaft',v,ff,mm,smooth=True)
        for k in range(8):
            a=2*pi*k/8; pts=[ap+u*Ru*t*cos(a)+w*Ru*t*sin(a)+ax*(-Hu*(1-cos(t*1.38))/(1-cos(1.38))-.004) for t in np.linspace(0,1,14)]; v,ff=tube(pts,np.full(14,.0026),6); mesh('rib',v,ff,mm,smooth=True)
            v,ff=tube([ap-ax*.34+(pts[7]-(ap-ax*.34))*t for t in np.linspace(0,1,4)],np.full(4,.0022),6); mesh('str',v,ff,mm)
    return bo
def xyz(nt,i): tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'],sp.inputs[0]); return sp.outputs[i]
if __name__=='__main__':
    s=fresh(); t=time.time(); build(); print('built',round(time.time()-t,1),flush=True)
    if 'close' in sys.argv:   # to look at the clothes from near by
        cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); s.collection.objects.link(o); s.camera=o; o.location=(.0,-5.2,1.15); o.rotation_euler=(pi/2-.02,0,0); cam.lens=75; s.render.resolution_x=520; s.render.resolution_y=1000
        passes('pclose',spp=40,which=('sky','front')); preview('pclose','/tmp/p.png'); sys.exit()
    import importlib.util
    gz=-.0675*11.4/F
    for ob in list(bpy.data.objects):
        if ob.type=='MESH' and ob.parent is None: ob.location=(ob.location.x+AT[0],ob.location.y+AT[1],ob.location.z+gz)
    camera(.045,.185,.165,.080,px=1300 if q else 3300,z=0); n='person' if KIND=='pockets' else 'personu'
    passes(n,spp=24 if q else 96,albspp=16 if q else 64,which=('sky','front','back') if q else ('alb','aux','sky','front','back','side')); preview(n,f'/tmp/{n}.png')
