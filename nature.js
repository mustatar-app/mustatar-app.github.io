/* Mustatar — the drawing of the living sky (sky.js decides which weather and where the camera stands; this file paints it).
   Everything in nat/ was made for Mustatar in 3D (tools/nature/): green hills with round trees, mountains behind them, a
   height of fresh grass with poppies and a winding path, a person in a long white thobe and a wool shawl, an old leafy
   tree beside the lake, clouds the light goes through. Each layer is kept as its bare colour and as four
   lights (open sky, sun behind us, sun ahead, sun from the side), so any hour and any weather lights it truly.
   The colour of the sky is worked out physically for the real height of the sun; the stars are the real ones.
   No number is ever "guessed" inside the phone's drawing chip (every chip guesses differently: that once cut the
   mountains in pieces): all randomness comes from pictures made here. */
(() => {
'use strict';
const F = 1.07;                       // the lens: a screen height is 1/F of the distance
const EL = [-14, -10, -7, -5, -3.5, -2, -1, 0, 1, 2, 3.5, 5, 8, 12, 18, 26, 40, 60], LO = -14.452923, HI = 6.804679;
// where each layer lies, in screen heights from the horizon (up is positive), and its files
const BOX = { person: [.045, .185, .2167, .0383], near: [-.36, .03, .27, .17], p: { far: [-.46, .46, .19, .004], mid: [-.46, .46, .17, .010], fg: [-.46, .46, .11, .50] }, w: { far: [-.86, .86, .19, .004], mid: [-.86, .86, .17, .010], fg: [-.86, .86, .11, .50] } };   // p: sharper, for phones · w: for wide screens
const EDITION = '?3';   // raise it when a picture in nat/ changes
const FILES = { sky: 'nat/sky.png', farp: 'nat/far-p.webp', midp: 'nat/mid-p.webp', fgp: 'nat/fg-p.webp', farw: 'nat/far-w.webp', midw: 'nat/mid-w.webp', fgw: 'nat/fg-w.webp', near: 'nat/near.webp', person: 'nat/person.webp', cumulus: 'nat/cumulus.webp', storm: 'nat/storm.webp', cirrus: 'nat/cirrus.webp', galaxy: 'nat/galaxy.webp', moon: 'nat/moon.webp', stars: 'nat/stars.bin', personu: 'nat/personu.webp', personj: 'nat/personj.webp', personju: 'nat/personuj.webp', persont: 'nat/persont.webp', persontu: 'nat/personut.webp' };
const PEOPLE = { shawl: 'person', coat: 'personj', thobe: 'persont' };   // who may stand there; each one also with an umbrella (…u)
const SET = () => innerWidth / Math.max(1, innerHeight) / 2 / .56 > .455 ? 'w' : 'p', NOW = () => ['sky', 'far' + SET(), 'mid' + SET(), 'fg' + SET(), 'near', 'person', 'cumulus', 'storm', 'cirrus', 'galaxy', 'moon', 'stars'];

/* ---------- the small programs of the drawing chip ---------- */
const HEAD = `precision highp float; uniform vec2 R; uniform float T, hor, zoom, lift; uniform vec2 cam; varying vec2 v;
vec3 lin(vec3 c){ return -log(max(vec3(.0015),1.-pow(c,vec3(2.2)))); }
vec3 dis(vec3 x){ return pow(1.-exp(-max(x,vec3(0.))),vec3(.4545)); }
uniform vec3 gradeC; uniform float sat, con;
vec3 grade(vec3 c){ float l=dot(c,vec3(.25,.62,.13)); c=mix(vec3(l),c,sat); c=mix(c,c*c*(3.-2.*c),con); return mix(c*gradeC,vec3(1.),lift); }
`;
// v: the place in the scene. x from the middle, y above the horizon, both in screen heights at zoom 1
const VERT = `attribute vec2 a; uniform vec2 R; uniform float hor, zoom; uniform vec4 box; varying vec2 v;
void main(){ vec2 p=mix(box.xy,box.zw,a); v=p; vec2 s=vec2(p.x*zoom*R.y/R.x*2., (1.-2.*hor)+p.y*zoom*2.); gl_Position=vec4(s,0.,1.); }`;
const SKY = HEAD + `uniform sampler2D uSky, uGal, uMoon, uNoise; uniform float stars, moonOn; uniform vec4 moon; uniform vec2 moonL; uniform mat3 toGal; uniform float wide; uniform vec3 sunC; uniform vec3 sunP;
void main(){ float y=max(v.y,0.); vec3 c=texture2D(uSky,vec2(v.x/1.8+.5,sqrt(y/.95))).rgb; vec3 L=lin(c);
  if(stars>.01){ vec3 d=toGal*normalize(vec3(v.x*wide,y*wide,1.07)); float b=asin(clamp(d.z,-1.,1.)), l=atan(d.y,d.x); vec2 uv=vec2(l/6.2831853+.5,.5-b/1.2566); vec3 g=texture2D(uGal,uv).rgb; g*=g; g*=step(abs(uv.y-.5),.5); float air=exp(-.055/(y*wide/1.07+.035)); g=mix(vec3(dot(g,vec3(.3,.5,.2))),g,.62); g=g*g/(g+.30); L+=g*vec3(.105,.135,.270)*stars*air; }
  if(moonOn>.01){ vec2 q=(v-moon.xy)/moon.z; float r=length(q); L+=vec3(.55,.65,.85)*moonOn*(.05*exp(-r*.55)+.09*exp(-r*2.2)); if(r<1.03){ vec3 n=vec3(q,sqrt(max(0.,1.-r*r))); float lit=smoothstep(-.06,.18,dot(n,normalize(vec3(moonL.x,.05,moonL.y)))); float m=texture2D(uMoon,q*vec2(.5,-.5)+.5).r; L=mix(L,L*.4+vec3(1.,.96,.88)*(m*m*2.6)*lit*moonOn,smoothstep(1.03,.97,r)); } }
  if(sunP.z>.001){ float r=length(v-sunP.xy); L+=sunC*(smoothstep(sunP.z*1.08,sunP.z*.92,r)*6.+.10*exp(-r/sunP.z*.42)); }
  gl_FragColor=vec4(grade(dis(L)),1.); }`;
const CLOUD = HEAD + `uniform sampler2D uC, uSky, uNoise; uniform vec4 amt; uniform vec3 sunB, sunF, amb, flashC; uniform vec2 drift; uniform float boost, soft; uniform vec4 fl;
void main(){ float y=max(v.y,0.); float u=v.x/1.72+drift.x, t=1.-y/.55; float w=(texture2D(uNoise,vec2(v.x*.55+T*.0016,y*.8-T*.0011)).r-.5)*.022*amt.w; vec2 uv=vec2(u+w,clamp(t+w*.8,.004,.996)*.5);
  vec3 m=texture2D(uC,uv).rgb; float a=texture2D(uC,uv+vec2(0.,.5)).g; m*=m; a=smoothstep(amt.y,1.,a)*amt.x*smoothstep(.0,.03,y)*mix(1.,smoothstep(.34,.215,y),soft);
  vec3 L=m.r*sunB+m.g*sunF+m.b*amb*boost; float f=fl.x*exp(-dot(v-fl.yz,v-fl.yz)*fl.w); L+=flashC*(f*(.25+1.6*m.b)+fl.x*.05);
  vec3 hz=lin(texture2D(uSky,vec2(v.x/1.8+.5,.16)).rgb); L=mix(L,hz,exp(-y*amt.z)*.75); a*=1.; gl_FragColor=vec4(grade(dis(L))*a,a); }`;
const STAR_V = `attribute vec3 p; attribute vec2 m; uniform mat3 toEye; uniform vec2 R; uniform float hor, zoom, T, wide, px; varying vec4 c;
void main(){ vec3 e=toEye*p; if(e.z<.05||e.y<.004){ gl_Position=vec4(3.,3.,0.,1.); gl_PointSize=1.; c=vec4(0.); return; } vec2 s=vec2(e.x,e.y)/e.z*1.07/wide; gl_Position=vec4(s.x*zoom*R.y/R.x*2.,(1.-2.*hor)+s.y*zoom*2.,0.,1.);
  float f=pow(2.512,-(m.x-1.6)*.62); float tw=1.-.42*exp(-e.y*3.)*(.5+.5*sin(T*(2.+fract(m.x*7.31)*5.)+p.x*90.+p.y*41.)); float air=exp(-.05/(e.y+.03)); gl_PointSize=clamp((1.9+f*3.1)*px,1.9*px,8.*px); vec3 k=mix(vec3(.72,.82,1.),vec3(1.,.80,.58),clamp(m.y,0.,1.)); c=vec4(k,clamp(.30+1.7*pow(2.512,-(m.x-1.6)*.40),0.,3.)*tw*air); }`;
const STAR_F = `precision highp float; uniform float stars; varying vec4 c; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); float a=exp(-r*3.4)*smoothstep(1.,.7,r)+.0; gl_FragColor=vec4(c.rgb*c.a*a*stars*1.25,0.); }`;
// one layer of land, lit by five lights, far things taking the colour of the air
const LAND = HEAD + `uniform sampler2D uL, uSky, uNoise, uP; uniform vec4 bx; uniform vec3 Ls, Lf, Lb, Ld, flashC; uniform float air, wind, snow, near, wet, bend, cold; uniform vec4 sh; uniform vec3 pbox; uniform vec4 pb;
vec2 at(vec2 p){ return vec2(clamp((p.x-bx.x)/(bx.y-bx.x),.0006,.9994),clamp((bx.z-p.y)/(bx.z+bx.w),.004,.996)); }
void main(){ vec2 p=v; float g=0.;
  if(near>.5){ vec2 q=at(p); g=texture2D(uL,q*.5+vec2(.5)).g; vec2 p1=p-cam*g; g=texture2D(uL,at(p1)*.5+.5).g; p1=p-cam*g; vec3 x=texture2D(uL,at(p1)*.5+.5).rgb; g=x.g; float gust=texture2D(uNoise,vec2(p1.x*.60-T*(.030+.075*wind),p1.y*.4+T*.01)).r-.5, fine=texture2D(uNoise,vec2(p1.x*2.1-T*.13*(.4+wind),p1.y*1.2+T*.05)).g-.5; p=p1+vec2((gust*1.8+fine*.35+.16*wind)*x.b*(.0032+.0085*wind)*(.40+1.9*g),0.); }
  else { p-=cam*near; if(bend>0.){ float hh=max(0.,p.y+.10); float w1=texture2D(uNoise,vec2(p.x*.9-T*(.022+.05*wind),T*.013)).r-.5, w2=texture2D(uNoise,vec2(p.x*3.1-T*.07*(.5+wind),p.y*2.3+T*.05)).g-.5; p.x+=(w1*hh*hh*.30+w2*.006*smoothstep(0.,.2,hh)+.012*hh*hh*wind)*bend*(.35+1.3*wind); } }
  vec2 u=at(p)*.5; float a=texture2D(uL,u+vec2(0.,.5)).g; if(a<.004) discard; vec3 alb=texture2D(uL,u).rgb, l=texture2D(uL,u+vec2(.5,0.)).rgb; vec3 x=texture2D(uL,u+.5).rgb; alb=pow(alb,vec3(2.2)); l*=l*vec3(1.15,1.4,1.7); float d=x.r*x.r*1.4;
  if(snow>.01){ float up=near>.5?smoothstep(.03,.30,l.r+.10*(1.-x.b)):smoothstep(.16,.62,l.r+.25*l.g); up*=.62+.6*texture2D(uNoise,p*3.7).g; alb=mix(alb,vec3(.80,.84,.90),clamp(up*snow*1.15,0.,.93)); if(near>.5) l.r=mix(l.r,.55+.45*l.r,.60*snow); }   // under snow the grass is no longer a dark thicket
  alb*=1.-.45*wet*step(.5,near);
  // the person's shadow lies on the path; how far each line of the ground is, is known from the 3D hill itself
  float dark=0., foot=0.; if(sh.x>.01&&near>.5&&p.y<.0){ float z=2./max(((-.4990*p.y-1.6638)*p.y-2.0698)*p.y+.1048,.03); float dl=pb.y-z, dx=p.x*z/1.07-pb.x; foot=exp(-dx*dx*9.-dl*dl*2.6)*sh.x; if(dl>0.){ vec2 b=vec2(dx+dl*sh.y,dl*sh.z); vec2 su=vec2((b.x*1.07/pb.y+pb.z-pbox.x)/(pbox.y-pbox.x),1.-(b.y*1.07/pb.y+pb.w)/pbox.z); if(su.x>0.&&su.x<1.&&su.y>0.) dark=texture2D(uP,vec2(su.x*.5,su.y*.5+.5),min(3.,1.+dl*.5)).g*smoothstep(8.,.3,dl); } }
  vec3 c=alb*(Ls*l.r*(1.-.55*foot)+Lf*l.g*(1.-.35*foot)+Lb*l.b*(1.-.82*dark)+Ld*d+flashC*(l.r*.5+l.g*.8)); vec3 hz=mix(lin(texture2D(uSky,vec2(v.x/1.8*.6+.5,.34)).rgb),lin(texture2D(uSky,vec2(v.x/1.8*.6+.5,.17)).rgb),.35); hz=mix(hz,Ls*.95,cold);   // the air takes the light of the whole sky, not only of the sun's side
  float k=1.-exp(-air*(near>.5?max(0.,.18-g)*6.:1.)); c=mix(c,hz,k); float e=smoothstep(.0,1.,a); gl_FragColor=vec4(grade(dis(c))*e,e); }`;
const PERSON = HEAD + `uniform sampler2D uL, uG, uNoise; uniform vec4 bx, gx; uniform vec3 Ls, Lf, Lb, Ld, flashC; uniform float wind, show, wet;
void main(){ float dep=.1653; vec2 p=v-cam*dep; vec2 q=vec2((p.x-bx.x)/(bx.y-bx.x),(bx.z-p.y)/(bx.z+bx.w)); if(q.x<.002||q.x>.998||q.y<.002||q.y>.998) discard;
  float s=texture2D(uL,q*.5+.5).g; float w=texture2D(uNoise,vec2(p.y*1.3-T*.16*(.5+wind),T*.05)).r-.5, w2=texture2D(uNoise,vec2(p.y*5.-T*.42*(.5+wind),T*.09)).g-.5; q.x-=(w*1.5+w2*.8+.3*wind)*s*(.05+.15*wind); q.y+=sin(T*1.05)*.0011*smoothstep(.75,.2,q.y); q=clamp(q,.003,.997);
  float a=texture2D(uL,q*.5+vec2(0.,.5)).g; vec3 alb=pow(texture2D(uL,q*.5).rgb,vec3(2.2)), l=texture2D(uL,q*.5+vec2(.5,0.)).rgb; alb=mix(vec3(dot(alb,vec3(.3,.55,.15))),alb,.84); float d=texture2D(uL,q*.5+.5).r; l*=l*vec3(1.15,1.4,1.7); d*=d*1.4;
  vec2 g=vec2(clamp((p.x-gx.x)/(gx.y-gx.x),0.,1.),clamp((gx.z-p.y)/(gx.z+gx.w),.004,.996)); float ga=texture2D(uG,g*.5+vec2(0.,.5)).g, gd=texture2D(uG,g*.5+.5).g; float hid=ga*smoothstep(.188,.204,gd)*smoothstep(.030,.016,p.y);
  a=smoothstep(.04,.96,a)*(1.-hid)*show; vec3 La=mix(vec3(dot(Ls,vec3(.3,.55,.15))),Ls,.55); vec3 c=alb*(La*l.r*1.14+Lf*l.g*.76+Lb*l.b+Ld*d+flashC*.8*(l.r*.5+l.g)); gl_FragColor=vec4(grade(dis(c))*a,a); }`;
// the lake: it gives back what stands above it, broken by the waves the wind makes
const WATER = HEAD + `uniform sampler2D uRef, uNoise, uSky, uRnd; uniform vec4 rb; uniform vec3 deep, sunC, flashC, sheen; uniform vec4 sunP; uniform float wind, rain, air, ice;
vec3 ref(float x,float y){ return texture2D(uRef,vec2((x-rb.x)/(rb.y-rb.x),clamp(y/rb.z,.004,.99))).rgb; }
void main(){ vec2 p=v; p.x-=cam.x*.10; float d=max(-p.y,.0006); float z=5.2*1.07/d; vec2 w=vec2(p.x*z/1.07,z); float amp=(.35+1.15*wind)*mix(1.,.5,ice);
  vec2 n1=texture2D(uNoise,w*vec2(.030,.052)+vec2(T*.010,T*.021)).ba-.5, n2=texture2D(uNoise,w*vec2(.11,.19)+vec2(-T*.017,T*.036)).ba-.5, n3=texture2D(uNoise,w*vec2(.0045,.011)+vec2(T*.0025,-T*.004)).rg-.5; float fa=exp(-z*.012), fb=exp(-z*.05); vec2 n=(n1*(.35+.65*fa)+n2*.8*fb+n3*.55)*amp;
  float calm=smoothstep(-.12,.22,n3.x+.10-.25*wind); n*=mix(1.,.38,calm); vec3 c=vec3(0.); float sp=.010+.030*amp*(1.-.55*calm);
  for(int i=0;i<5;i++){ float k=float(i)-2.; float yy=abs(d*(1.+.0)+n.y*.115+k*sp*(.35+d*5.)); c+=lin(ref(p.x+n.x*(.010+d*.22)+k*.0012,yy)); } c*=.2;
  float th=d/1.07+abs(n.y)*.10; float fr=.06+.94*pow(1.-min(1.,th*2.4),4.); c=mix(deep,c*.93,clamp(fr+.10,0.,1.));
  if(sunP.w>.001){ float s=abs(p.x-sunP.x+n.x*(.02+d*.5)); float gl=exp(-s*s/(.00022+d*d*.22)); float sprk=pow(clamp(n1.y*1.1+n2.y*1.3+.62,0.,1.),7.); c+=sunC*gl*(sprk*3.6*fb+.55*sprk*fa+.05)*sunP.w; }
  if(rain>.03){ vec2 q=w*vec2(1.9,1.5); vec2 id=floor(q); vec2 u=fract(q)-.5; vec4 r=texture2D(uRnd,(id+.5)/64.); float ph=fract(T*.9+r.x); u+=(r.yz-.5)*.5; float ring=smoothstep(.07,.0,abs(length(u)-ph*.42))*(1.-ph)*step(1.-rain,r.w); c+=c*ring*.9*fb+ring*.02*fb; c=mix(c,vec3(dot(c,vec3(.33))),.25*rain); }
  if(sheen.z>.002){ float band=smoothstep(-.16,.24,n3.y+n1.y*.35+.05); c+=sheen*(.30+.70*band)*(.55+.45*smoothstep(.0,.05,d))*(1.+n2.y*.8*fb); }   // the lake keeps the last light of the sky at night
  c+=flashC*.35*(.5+n.y); vec3 hz=lin(texture2D(uSky,vec2(v.x/1.8+.5,.17)).rgb); c=mix(c,hz,1.-exp(-air*min(1.,z/700.))); gl_FragColor=vec4(grade(dis(c)),1.); }`;
const MIST = HEAD + `uniform sampler2D uNoise, uSky; uniform float fog, wind; uniform vec3 fogC;
void main(){ vec2 p=v-cam*.12; float a=texture2D(uNoise,vec2(p.x*.42-T*.0042*(1.+wind),p.y*1.5+T*.0010)).r, b=texture2D(uNoise,vec2(p.x*1.05+T*.0065,p.y*3.1-T*.0014)).g, c=texture2D(uNoise,vec2(p.x*.23+T*.0022,p.y*.8)).r; float n=a*.55+b*.25+c*.35;
  float low=exp(-pow((p.y-.004)/(.020+.045*fog),2.)), hi=exp(-pow((p.y-.085)/(.055+.05*fog),2.)), nearW=smoothstep(-.02,-.07,p.y)*smoothstep(-.30,-.10,p.y); float k=clamp(low*fog*smoothstep(.25,.80,n+.18*fog)*1.25+hi*max(0.,fog-.30)*smoothstep(.42,.86,n)*1.25+nearW*max(0.,fog-.45)*smoothstep(.45,.85,b*.5+c*.6)*.55,0.,.95);
  gl_FragColor=vec4(grade(dis(fogC))*k,k); }`;
// rain, snow, and the soft moving colour that everything rests on (under the words)
const OVER = `precision highp float; uniform vec2 R; uniform float T, hor, zoom, veil, rain, snow, wind, light, flash, fadeA, fadeB; uniform vec3 base, t1, t2, wetC, glowC; uniform vec2 glowP; uniform sampler2D uNoise, uRnd; uniform sampler2D uBolt; uniform vec4 bolt;
void main(){ vec2 f=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y), p=f/R.y; float ax=R.x/R.y; vec2 q=p*vec2(1.,.9); float t=T*.0045;
  vec2 k=vec2(texture2D(uNoise,q*.16+t).r,texture2D(uNoise,q*.16-t*.8+.37).g); float a=texture2D(uNoise,q*.22+k*.30+vec2(t,-t*.6)).r, b=texture2D(uNoise,q*.18-k*.26+vec2(-t*.7,t)+.5).g; vec3 fl=mix(base,t1,smoothstep(.30,.74,a)*.85); fl=mix(fl,t2,smoothstep(.36,.80,b)*.7);
  float dy=(p.y-hor)/zoom; float al=max(veil,smoothstep(fadeA,fadeB,dy)); vec3 c=fl*al;
  if(bolt.w>.01){ vec2 u=vec2((p.x-bolt.x)/bolt.y+.5,p.y/(hor*1.0-bolt.z)); if(u.x>0.&&u.x<1.&&u.y<1.){ vec3 o=texture2D(uBolt,u).rgb*bolt.w*(1.-al)*smoothstep(1.,.84,u.y); c=c+o*(1.-c); } }
  if(glowC.x>.003){ vec2 gq=vec2((p.x-ax*.5)/zoom,-dy)-glowP; float gr=length(gq*vec2(1.,1.15)); vec3 gl=glowC*(.16*exp(-gr*gr*160.)+.13*exp(-gr*11.)+.045*exp(-gr*3.2))*(1.-al); c=c+gl*(1.-c); }
  float under=mix(1.,.30,smoothstep(.10,.34,dy))*mix(1.,.62,veil);
  if(rain>.02){ float r=0., far=0.; for(int i=0;i<5;i++){ float j=float(i), sc=150.-j*25.; vec2 g=p; g.x+=g.y*(.035+.24*wind)*(1.+.08*j); g*=vec2(sc,sc*(.034+.006*j)); float cid=floor(g.x); vec4 h=texture2D(uRnd,vec2((cid+j*17.+.5)/64.,.5/64.)); g.y-=T*(1.9+j*.45)*(1.+h.x*.35)+h.y*9.; float row=floor(g.y); vec4 e=texture2D(uRnd,vec2((cid+.5)/64.,(row+j*7.+.5)/64.)); vec2 u=fract(g); float ln=smoothstep(.10,.70,u.y)*smoothstep(1.,.90,u.y), th=smoothstep(.10+.012*j,.0,abs(u.x-.5-.35*(e.y-.5))); r+=step(1.-rain*.62,e.x)*ln*th*(.10+.050*j)*(.5+.9*e.z); }
    float sheet=texture2D(uNoise,vec2(p.x*.5+p.y*.16-T*.05*wind,p.y*.11-T*.33)).r; far=rain*.16*smoothstep(.40,.85,sheet)*(1.-smoothstep(hor-.02,hor+.10*zoom,p.y))*(1.-veil); float m=min(.8,(r+far)*under); c=c*(1.-m)+wetC*m; al=al+(1.-al)*m; }
  if(snow>.02){ float r=0.; for(int i=0;i<5;i++){ float j=float(i), sc=34.-j*6.2; vec2 g=p*sc; float s=texture2D(uNoise,vec2(p.y*.35-T*.012,j*.21+T*.006)).r-.5; g.x+=s*2.6+T*(.10+.55*wind); g.y-=T*(.62+j*.26); vec2 id=floor(g), u=fract(g)-.5; vec4 h=texture2D(uRnd,(id+vec2(j*13.,j*5.)+.5)/64.); u+=(h.xy-.5)*.62; float rad=.05+.045*h.z+.012*j; r+=step(.50,h.w)*smoothstep(rad*1.5,rad*.35,length(u))*(.38+.13*j); } float m=min(1.,r)*mix(.9,.95,light)*under*mix(1.,.38,veil)*snow; c=c*(1.-m)+vec3(.97,.98,1.)*m; al=al+(1.-al)*m; }
  c+=vec3(.42,.46,.72)*flash*.10*veil; float g=texture2D(uRnd,(f+floor(fract(T*7.)*61.))/64.).r-.5; c+=g/150.; gl_FragColor=vec4(c,al); }`;
const COPY = `precision highp float; varying vec2 v; void main(){ gl_FragColor=vec4(0.); }`;

/* ---------- helpers ---------- */
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), mul = (a, k) => a.map((v, i) => v * (Array.isArray(k) ? k[i] : k)), add = (...l) => l.reduce((a, b) => a.map((v, i) => v + b[i]));
const disp = x => Math.pow(1 - Math.exp(-Math.max(0, x)), .4545);
function rng(s) { let a = s >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }
// a cloth of soft randomness that joins at its edges. r, g: two soft fields; b, a: the slope of small waves
function softNoise(N = 256) {
  const field = (seed, first, rough) => { const r = rng(seed), out = new Float32Array(N * N); let amp = 1, sum = 0; for (let c = first; c <= N / 2; c *= 2) { const g = new Float32Array(c * c).map(() => r()); for (let y = 0; y < N; y++) { const gy = y * c / N, j = Math.floor(gy), fy = gy - j, wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10), j0 = (j % c) * c, j1 = ((j + 1) % c) * c; for (let x = 0; x < N; x++) { const gx = x * c / N, i = Math.floor(gx), fx = gx - i, wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), i1 = (i + 1) % c; out[y * N + x] += amp * ((g[j0 + i] * (1 - wx) + g[j0 + i1] * wx) * (1 - wy) + (g[j1 + i] * (1 - wx) + g[j1 + i1] * wx) * wy); } } sum += amp; amp *= rough; } let lo = 1e9, hi = -1e9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return out.map(v => (v - lo) / (hi - lo)); };
  const A = field(7, 4, .55), B = field(19, 8, .6), h = new Float32Array(N * N), r = rng(5), W = []; for (let i = 0; i < 54; i++) { const kx = Math.round((r() - .5) * 2 * (3 + i * .5)), ky = Math.round(2 + i * .55 + r() * 3), k = Math.hypot(kx, ky); W.push([kx, ky, r() * 6.283, 1 / Math.pow(k, 1.15)]); }
  // sin(u + v) = sin u · cos v + cos u · sin v: the waves are worked out once for each column and each row, not for each of the
  // 65,536 points (the same cloth; on a slow phone this took most of a second at the opening)
  const K = 6.2831853 / N, sx = new Float64Array(N), cx = new Float64Array(N); for (const [a, b, p, m] of W) { for (let x = 0; x < N; x++) { sx[x] = Math.sin(a * x * K); cx[x] = Math.cos(a * x * K); } for (let y = 0; y < N; y++) { const c = m * Math.cos(b * y * K + p), d = m * Math.sin(b * y * K + p), o = y * N; for (let x = 0; x < N; x++) h[o + x] += sx[x] * c + cx[x] * d; } }
  const o = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + (x + N) % N]; let mx = 0; const gx = new Float32Array(N * N), gy = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; gx[i] = at(x + 1, y) - at(x - 1, y); gy[i] = at(x, y + 1) - at(x, y - 1); mx = Math.max(mx, Math.abs(gx[i]), Math.abs(gy[i])); }
  for (let i = 0; i < N * N; i++) { o[i * 4] = A[i] * 255; o[i * 4 + 1] = B[i] * 255; o[i * 4 + 2] = 127.5 + gx[i] / mx * 127; o[i * 4 + 3] = 127.5 + gy[i] / mx * 127; } return o;
}

/* ---------- where the sun, the moon and the stars are ---------- */
const RAD = Math.PI / 180;
function heavens(d, lat, lon) {
  const n = d.getTime() / 864e5 + 2440587.5 - 2451545, g = (357.528 + .9856003 * n) * RAD, q = 280.460 + .9856474 * n, l = (q + 1.915 * Math.sin(g) + .020 * Math.sin(2 * g)) * RAD, e = (23.439 - 4e-7 * n) * RAD;
  const eq = (L, B = 0) => { const x = Math.cos(B) * Math.cos(L), y = Math.cos(B) * Math.sin(L), z = Math.sin(B); return [x, y * Math.cos(e) - z * Math.sin(e), y * Math.sin(e) + z * Math.cos(e)]; };
  const lst = ((280.46061837 + 360.98564736629 * n + lon) % 360) * RAD, f = lat * RAD, S = Math.sin, C = Math.cos;
  // rows: east, north, up — for a point of the sky given in equatorial coordinates
  const E = [[-S(lst), C(lst), 0], [-S(f) * C(lst), -S(f) * S(lst), C(f)], [C(f) * C(lst), C(f) * S(lst), S(f)]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], hz = v => { const x = dot(E[0], v), y = dot(E[1], v), z = dot(E[2], v); return { az: Math.atan2(x, y) / RAD, el: Math.asin(clamp(z, -1, 1)) / RAD }; };
  const Lm = (218.316 + 13.176396 * n) * RAD, Mm = (134.963 + 13.064993 * n) * RAD, Fm = (93.272 + 13.229350 * n) * RAD, D = (297.850 + 12.190749 * n) * RAD; const lm = Lm + (6.289 * S(Mm) + 1.274 * S(2 * D - Mm) + .658 * S(2 * D) - .186 * S(g)) * RAD, bm = 5.128 * S(Fm) * RAD, sun = eq(l), moon = eq(lm, bm);
  return { sun: hz(sun), moon: hz(moon), phase: (1 - dot(sun, moon)) / 2, E };
}

/* ---------- the engine ---------- */
let gl = null, two = false, P = {}, X = {}, V = {}, ready = 0, loading = null, lut = null, skyPix = new Uint8Array(64 * 64 * 4), skySig = '', fb = null, cv = null, avg = [0, 0, 0], horizon = [0, 0, 0], boltSeed = 0, starN = 0, fetcher = u => fetch(u);
/* a program for the drawing chip, in two steps: "begin" only hands it over (the chip works on it by itself), "end" asks for
   the result. Asking at once would make the whole phone wait for the chip. */
const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
function begin(vs, fs, attrs = ['a']) { const p = gl.createProgram(), s = [sh(gl.VERTEX_SHADER, vs), sh(gl.FRAGMENT_SHADER, fs)]; s.forEach(o => gl.attachShader(p, o)); attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); return { p, s }; }
function end({ p, s }) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('nature: ' + (s.map(o => gl.getShaderInfoLog(o)).join(' ').trim() || gl.getProgramInfoLog(p))); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const x = gl.getActiveUniform(p, i); u[x.name] = [gl.getUniformLocation(p, x.name), x.type]; } return { p, u }; }
const prog = (...a) => end(begin(...a));
let now_ = null, unit = 0;
function use(o) { now_ = o; unit = 0; gl.useProgram(o.p); }
function set(k, v) { const u = now_.u[k]; if (!u || v == null) return; const [l, t] = u; if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, v); else if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); } }
const sets = o => { for (const k in o) set(k, o[k]); };
function tex(o = {}) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  if (o.px) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, o.w, o.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, o.px); else if (o.img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, o.img); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, o.w, o.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const mip = o.mip && (two || o.pot), wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.repeatX && two ? gl.REPEAT : wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.near ? gl.NEAREST : mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mip) { if (two && o.levels) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, o.levels); gl.generateMipmap(gl.TEXTURE_2D); } return t; }
function start(canvas, getter) {
  cv = canvas; if (getter) fetcher = getter; const o = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: !!navigator.webdriver };
  gl = canvas.getContext('webgl2', o); two = !!gl; if (!gl) gl = canvas.getContext('webgl', o); if (!gl) return false; return build();
}
// what the soft colour needs is made at once; the rest of the place while the phone has nothing else to do, so that the app
// answers a finger from its first moment (24 December 2026: this was a block of half a second on a slow phone)
function build() {
  X = {}; P = {}; V = {}; skySig = ''; fb = null; ready = 0; loading = null; rest = null;
  P.over = prog('attribute vec2 a; void main(){ gl_Position=vec4(a*2.-1.,0.,1.); }', OVER);
  V.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, V.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  X.noise = tex({ px: new Uint8Array([128, 128, 128, 128]), w: 1, h: 1, repeat: true, pot: true }); X.black = tex({ px: new Uint8Array(4), w: 1, h: 1 });
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); return true;
}
let rest = null;
const breath = () => new Promise(r => window.requestIdleCallback ? requestIdleCallback(r, { timeout: 300 }) : setTimeout(r, 24));
// the soft randomness is worked out beside the app (a worker), not in its way
const cloth = () => new Promise(done => {
  const here = () => breath().then(() => done(softNoise()));
  try {
    const u = URL.createObjectURL(new Blob([`const rng = ${rng}; ${softNoise}; const o = softNoise(); postMessage(o, [o.buffer]);`], { type: 'text/javascript' })), w = new Worker(u), end = f => { clearTimeout(late); w.terminate(); URL.revokeObjectURL(u); f(); };
    const late = setTimeout(() => end(here), 6000); w.onmessage = e => end(() => done(e.data)); w.onerror = e => { e.preventDefault?.(); end(here); };
  } catch { here(); }
});
async function furnish() {
  const g = gl, gone = () => { if (gl !== g) throw new Error('gone'); }, soft = cloth(); await breath(); gone();
  const all = { sky: [VERT, SKY], cloud: [VERT, CLOUD], land: [VERT, LAND], person: [VERT, PERSON], water: [VERT, WATER], mist: [VERT, MIST], star: [STAR_V, STAR_F, ['p', 'm']], bird: [BIRD_V, BIRD_F, ['a', 's']] }, started = {}, par = g.getExtension('KHR_parallel_shader_compile');
  for (const k in all) { started[k] = begin(...all[k]); if (!par) { await breath(); gone(); } }
  for (const k in all) {
    for (let i = 0; par && i < 200 && !g.getProgramParameter(started[k].p, par.COMPLETION_STATUS_KHR) && !g.isContextLost(); i++) { await new Promise(r => setTimeout(r, 25)); gone(); }
    await breath(); gone(); P[k] = end(started[k]);
  }
  const px = await soft; await breath(); gone(); g.deleteTexture(X.noise); X.noise = tex({ px, w: 256, h: 256, repeat: true, mip: true, pot: true }); const r = rng(99), rp = new Uint8Array(64 * 64 * 4).map(() => r() * 256); X.rnd = tex({ px: rp, w: 64, h: 64, repeat: true, near: true, pot: true }); X.sky = tex({ px: skyPix, w: 64, h: 64 });
}
/* the pictures come once and stay on the phone; until they are here only the soft colour is shown */
async function picture(name) { const r = await fetcher(FILES[name] + EDITION); if (name === 'stars') return new Uint8Array(await r.arrayBuffer()); const b = await r.blob(); try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); URL.revokeObjectURL(i.src); return i; } }
function put(name, img) {
  if (name === 'sky') { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, n = EL.length; lut = new Float32Array(n * 48 * 32 * 3); for (let y = 0; y < n * 48; y++) for (let i = 0; i < 32; i++) for (let k = 0; k < 3; k++) lut[(y * 32 + i) * 3 + k] = LO + (d[(y * 64 + i) * 4 + k] * 256 + d[(y * 64 + 32 + i) * 4 + k]) / 65535 * (HI - LO); skySig = ''; return; }
  if (name === 'stars') { const n = img.length / 6 | 0, K = 9000, f = new Float32Array((n + K) * 5), r = rng(41); starN = n + K; for (let i = 0; i < n; i++) { const o = i * 6, ra = (img[o] + img[o + 1] * 256) / 65536 * 2 * Math.PI, de = ((img[o + 2] + img[o + 3] * 256) / 65535 * 180 - 90) * RAD; f.set([Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de), img[o + 4] / 255 * 9 - 2, img[o + 5] / 255 * 2.4 - .4], i * 5); }
    // under the stars that have names, the dust of faint ones, thicker along the Milky Way
    const gal = [[-.05488, .49411, -.86767], [-.87344, -.44483, -.19808], [-.48384, .74698, .45598]]; for (let i = 0; i < K; i++) { const l = r() * 6.28318, z = i % 5 < 3 ? clamp((r() + r() + r() - 1.5) * .42, -1, 1) : r() * 2 - 1, c = Math.sqrt(1 - z * z), g = [c * Math.cos(l), c * Math.sin(l), z]; f.set([...gal.map(q => q[0] * g[0] + q[1] * g[1] + q[2] * g[2]), 6.1 + 2.2 * Math.sqrt(r()), r() * .7], (n + i) * 5); }
    V.star = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, V.star); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW); return; }
  X[name] = tex({ img, mip: !/cumulus|storm|cirrus|galaxy|moon/.test(name), levels: 3, repeatX: /cumulus|storm|cirrus|galaxy/.test(name) }); img.close?.();
}
const waiting = {};
const want = name => waiting[name] ||= picture(name).then(i => { if (gl) { put(name, i); } }).catch(e => { delete waiting[name]; throw e; });
function load() { return loading ||= Promise.all([rest ||= furnish(), ...NOW().map(want)]).then(() => { ready = 1; }).catch(e => { loading = null; throw e; }); }

/* ---------- the light of this moment ---------- */
function readSky(el, az, h, out) {   // az: degrees from the sun, h: degrees above the horizon → the light there (log scale)
  el = clamp(el, EL[0], EL.at(-1)); let k = 0; while (k < EL.length - 2 && EL[k + 1] < el) k++; const f = (el - EL[k]) / (EL[k + 1] - EL[k]), x = Math.sqrt(clamp(Math.abs(az) / 180)) * 31, y = Math.pow(clamp(h / 62), 1 / 1.7) * 47, i = Math.min(30, x | 0), j = Math.min(46, y | 0), a = x - i, b = y - j;
  for (let c = 0; c < 3; c++) { let s = 0; for (let q = 0; q < 2; q++) { const o = ((k + q) * 48 + j) * 32 + i, L = (lut[o * 3 + c] * (1 - a) + lut[(o + 1) * 3 + c] * a) * (1 - b) + (lut[(o + 32) * 3 + c] * (1 - a) + lut[(o + 33) * 3 + c] * a) * b; s += L * (q ? f : 1 - f); } out[c] = s; } return out;
}
const sunlight = el => { const m = 1 / (Math.sin(Math.max(el, -1.2) * RAD) + .15 * Math.pow(Math.max(el, -1.2) + 3.885, -1.253)), k = sm(-1.6, .6, el); return [.055, .125, .275].map(t => Math.exp(-t * m) * k); };
const softer = c => { const l = c[0] * .3 + c[1] * .55 + c[2] * .15; return mix3(c, [l * 1.12, l, l * .86], .42); };   // the eye (and a camera) takes some of the red out of a low sun
const LIGHT = {};
function lightUp(s) {   // s: el, sx (where the sun stands, in screen heights from the middle), az, over (overcast), stars, moon…, expo
  const el = s.el, low = 1 - sm(-13, -18.5, el), t = [0, 0, 0], sum = [0, 0, 0], away = [0, 0, 0]; let n = 0;   // low: the last twilight goes out
  for (const a of [10, 60, 120, 170]) for (const h of [6, 20, 45]) { readSky(el, a, h, t); for (let c = 0; c < 3; c++) { const v = Math.pow(2, t[c]) * low * (h > 30 ? 1.4 : 1); sum[c] += v; if (a > 100 && h > 10) away[c] += v; } n += h > 30 ? 1.4 : 1; }
  const blue = .46 * sm(-2.5, -8, el), pale = c => { const m = c[0] * .3 + c[1] * .5 + c[2] * .2; return c.map((v, i) => lerp(v, m * [.80, .98, 1.30][i], blue)); };   // in the last light the eye sees less colour than there is
  const L = pale(sum.map(v => v / n)), l = L[0] * .25 + L[1] * .62 + L[2] * .13, night = sm(-6, -15, el), E = .50 / Math.pow(Math.max(l, .0021) + .0009, .80) * (s.expo || 1) * lerp(1, .50, sm(-4, -11, el)) * lerp(1, .82, sm(-1, 3, el) * sm(14, 6, el));
  const A = Math.abs(s.az), wb = 1 - sm(20, 66, A), wf = sm(82, 135, A), wd = Math.max(0, 1 - wb - wf), lum = c => c[0] * .25 + c[1] * .62 + c[2] * .13;
  // against the sun we see the side lit by the other half of the sky: cooler, bluer — that is what gives a low sun its two colours
  const cool = pale(away), ck = l / Math.max(lum(cool), 1e-5), Lc = mix3(L, cool.map(v => v * ck), .55 * wb);
  LIGHT.E = E; LIGHT.night = night; const over = s.over, gray = (l * .85 + .0) * E * lerp(1, .62, over);
  // the open sky's light on the land, and the sun's
  const nightAmb = mul([.078, .142, .270], night * (1 + 1.1 * s.moonE)), amb = add(mul(mix3(Lc.map(v => v * E), [gray * .86, gray * .985, gray * 1.17], over), 1.0), nightAmb); LIGHT.amb = amb;
  const T = softer(sunlight(el)), S = T.map(v => v * 62 * E * (1 - over) * (s.sunK ?? 1)); LIGHT.sun = S; const T2 = sunlight(el + 2.6).map(v => v * 62 * E * (1 - .94 * over)); LIGHT.high = T2; const moon = mul([.40, .52, .80], .62 * s.moonE * night); LIGHT.moonL = moon;
  LIGHT.Lb = add(mul(S, wb), mul(moon, .25)); LIGHT.Lf = mul(S, wf); LIGHT.Ld = add(mul(S, wd + .16 * wb), moon); LIGHT.wb = wb; LIGHT.wf = wf;
  // the picture of the sky itself: 64 × 64, across 1.8 screen heights and .95 up
  const o = [0, 0, 0], N0 = [.0075, .0275, .190], N1 = [.030, .128, .54], tint = s.skyTint || [1, 1, 1], g0 = [gray * .74, gray * .88, gray * 1.06].map((v, i) => v * tint[i]), g1 = [gray * 1.22, gray * 1.34, gray * 1.42].map((v, i) => v * tint[i]); const hz = [0, 0, 0];
  for (let y = 0; y < 64; y++) { const q = (y + .5) / 64, up = q * q * .95; for (let x = 0; x < 64; x++) { const px = ((x + .5) / 64 - .5) * 1.8, a = Math.atan2(px - s.sx, F) / RAD * (A > 60 ? .6 : 1) + s.az * (A > 40 ? 1 : 0), h = Math.atan2(up, Math.hypot(F, px - s.sx * .5)) / RAD; readSky(el, a, h, o); const i = (y * 64 + x) * 4, raw = pale(o.map(q => Math.pow(2, q))); for (let c = 0; c < 3; c++) { let v = raw[c] * low * E * tint[c]; v = lerp(v, lerp(g1[c], g0[c], sm(0, .42, up)), over * .985); v += lerp(N1[c], N0[c], sm(0, .36, up)) * night * (1 + .55 * s.moonE); if (y < 3) hz[c] += v; skyPix[i + c] = Math.round(disp(v) * 255); } skyPix[i + 3] = 255; } }
  LIGHT.hz = hz.map(v => v / 192); gl.bindTexture(gl.TEXTURE_2D, X.sky); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, skyPix);
}
// lightning: a real branching line, drawn anew for each flash
function boltPic(seed) { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'), r = rng(Math.round(seed * 977) + 3); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.lineCap = 'round'; x.globalCompositeOperation = 'lighter'; const lines = [];
  const walk = (px, py, dx, w, len, depth) => { const pts = [[px, py]]; while (len > 0 && py < 262) { const s = 3 + r() * 7; px += dx * s * .5 + (r() - .5) * s * 1.9; py += s * (.55 + r() * .6); len -= s; pts.push([px, py]); if (depth < 3 && r() < (depth ? .05 : .085)) walk(px, py, dx + (r() < .5 ? -1 : 1) * (.7 + r() * .9), w * .5, len * (.18 + r() * .30), depth + 1); } lines.push([pts, w]); };
  walk(128 + (r() - .5) * 40, -4, (r() - .5) * .35, 2.0, 420, 0); for (const [blur, a, k] of [[11, .16, 5], [4, .34, 2.6], [0, 1, 1]]) { x.filter = blur ? `blur(${blur}px)` : 'none'; for (const [p, w] of lines) { x.strokeStyle = blur ? `rgb(120 135 255 / ${a})` : `rgb(238 240 255 / ${Math.min(1, .35 + w * .4)})`; x.lineWidth = Math.max(.6, w * k); x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); } }
  gl.deleteTexture(X.bolt); X.bolt = tex({ img: c }); }

/* ---------- a few birds far off: they cross the valley, beat their wings, glide, and are gone for a while ---------- */
const BIRD_V = `attribute vec2 a; attribute float s; uniform vec2 R; uniform float hor, zoom; varying float k; void main(){ k=s; gl_Position=vec4(a.x*zoom*R.y/R.x*2.,(1.-2.*hor)+a.y*zoom*2.,0.,1.); }`;
const BIRD_F = `precision highp float; uniform vec3 col; uniform float show; varying float k; void main(){ float a=show*k; gl_FragColor=vec4(col*a,a); }`;
const FLOCK = (() => { const r = rng(23); return Array.from({ length: 9 }, (_, i) => ({ x: -(i % 2 ? 1 : -1) * Math.ceil(i / 2) * .020 + (r() - .5) * .014, y: -Math.ceil(i / 2) * .006 + (r() - .5) * .012, p: r() * 6.3, s: .0048 * (.8 + .45 * r()), f: 5.6 + r() * 1.6 })); })();
function flock(b, s, L, ax) {
  const every = 58, t = s.T % every, go = t / 30; if (go > 1) return; const dir = Math.floor(s.T / every) % 2 ? -1 : 1, W = ax + .16, cx = dir * lerp(-W, W, go), cy = .195 + .045 * Math.sin(go * 3.1) + .012 * Math.sin(s.T * .33), out = [];
  for (const q of FLOCK) { const x = cx - dir * Math.abs(q.x) * 1.2 + q.x * .4 + .004 * Math.sin(s.T * .7 + q.p), y = cy + q.y + .004 * Math.sin(s.T * .9 + q.p * 2), beat = sm(-.25, .35, Math.sin(s.T * .55 + q.p)), w = Math.sin(s.T * q.f + q.p) * beat + .22 * (1 - beat), z = q.s, th = z * .15;
    for (const sd of [-1, 1]) { const ex = x + sd * z * .62, ey = y + z * (.30 + .42 * w), tx = x + sd * z * 1.28, ty = y + z * (.10 + .78 * w); out.push(x, y + th, 1, x, y - th, 1, ex, ey + th * .75, 1, x, y - th, 1, ex, ey + th * .75, 1, ex, ey - th * .75, 1, ex, ey + th * .75, 1, ex, ey - th * .75, 1, tx, ty, .5); }
    out.push(x - dir * z * .42, y, .9, x + dir * z * .40, y + th * .7, 1, x + dir * z * .40, y - th * .9, 1); }
  V.bird ||= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, V.bird); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW); use(P.bird); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);
  sets({ R: b.R, hor: b.hor, zoom: b.zoom, col: mix3(L.hz.map(disp), mul(L.amb.map(disp), .22), .66), show: s.birds * sm(0, .06, go) * sm(1, .94, go) }); gl.drawArrays(gl.TRIANGLES, 0, out.length / 3); quad();
}

/* ---------- one picture ---------- */
const OVERCAST = 0;
function box(b) { set('box', b); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
const quad = () => { gl.bindBuffer(gl.ARRAY_BUFFER, V.quad); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
/* s: the state sky.js hands over — see there. Returns false while only the soft colour can be shown */
function paint(s) {
  const W = cv.width, H = cv.height, veil = ready ? Math.max(s.veil, 1 - s.shown) : 1, z = s.zoom, land = veil < .995 && ready; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); quad();
  if (land) {
    const who = PEOPLE[s.who] || 'person'; if (s.me) { const come = n => X[n] || want(n).then(() => s.again?.()).catch(() => {}); come(who); if (s.rain > .05) come(who + 'u'); } let k = SET(); if (!X['fg' + k] || !X['mid' + k] || !X['far' + k]) { for (const n of ['far', 'mid', 'fg']) want(n + k).catch(() => {}); k = k === 'p' ? 'w' : 'p'; } const far = X['far' + k], mid = X['mid' + k], fg = X['fg' + k], BX = BOX[k];
    const sig = [s.el.toFixed(2), s.sx.toFixed(3), s.az.toFixed(1), s.over.toFixed(3), s.moonE.toFixed(2), s.expo.toFixed(3), (s.skyTint || []).join()].join(); if (sig !== skySig) { skySig = sig; lightUp(s); }
    const L = LIGHT, fc = mul([.60, .68, 1.0], s.flash * .85), g = { gradeC: s.gradeC, sat: s.sat, con: s.con, lift: s.lift, T: s.T }, st = s.stars * L.night * (1 - s.over), ax = W / H / 2 / z + .004, top = s.hor / z + .004;
    const above = (R, hor, zoom, cam, wx, wy, full) => {   // everything that stands above the water
      const b = { ...g, R, hor, zoom, cam };
      gl.disable(gl.BLEND); use(P.sky); sets({ ...b, uSky: X.sky, uGal: X.galaxy, uMoon: X.moon, stars: st, wide: s.wide, toGal: s.toGal, moonOn: s.moonOn * (1 - s.over), moon: [...s.moonP, 0].slice(0, 4), moonL: s.moonL, sunC: mul(L.sun, .22), sunP: [s.sx, s.sy, s.disc * (1 - s.over) * .0125] }); box([-wx, 0, wx, wy]);
      gl.enable(gl.BLEND);
      if (st > .02 && V.star) { gl.blendFunc(gl.ONE, gl.ONE); use(P.star); gl.bindBuffer(gl.ARRAY_BUFFER, V.star); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); sets({ R, hor, zoom, T: s.T, wide: s.wide, toEye: s.toEye, stars: st, px: full ? Math.max(1, H / 1500) : .8 }); gl.drawArrays(gl.POINTS, 0, starN); quad(); }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.cloud); const nb = add(mul(L.amb, .9), mul(L.moonL, .35));
      const cl = (t, amt, drift, sB, sF, am, boost, soft) => { if (amt[0] < .01) return; unit = 0; sets({ ...b, uC: t, uSky: X.sky, uNoise: X.noise, amt, drift: [drift, 0], sunB: sB, sunF: sF, amb: am, boost, soft, flashC: fc, fl: [s.flash, s.boltX, .16, 9] }); box([-wx, 0, wx, Math.min(wy, .55)]); };
      const B = mul(L.high, .115 * L.wb), Fh = mul(L.high, .34 * (L.wf + .55 * (1 - L.wf - L.wb)) + .05);
      cl(X.cirrus, [s.cirrus, .10, 26, .5], s.T * .00035 + .23, B, Fh, nb, 1.0, 0); cl(X.cumulus, [s.cumulus, lerp(.55, .02, s.cumulus), 22, 1], s.T * (.0006 + .0016 * s.wind) + s.cShift, B, Fh, nb, 1.42, 1);
      if (s.storm > .01) { const v = L.amb.reduce((a, c) => a + c) / 3; cl(X.storm, [s.storm, .0, 15, 1.3], s.T * (.0011 + .003 * s.wind), [v * .26, v * .32, v * .41], [v * 2.25, v * 2.75, v * 3.4], [v * 1.0, v * 1.24, v * 1.62], 1.0, 0); }
      use(P.land); const lb = { ...b, uSky: X.sky, uNoise: X.noise, uP: X.black, Ls: L.amb, Lf: L.Lf, Lb: L.Lb, Ld: L.Ld, flashC: fc, wind: s.wind, snow: s.snowG, wet: s.rain, sh: [0, 0, 0, 0], bend: 0, cold: .42 * L.wb };
      unit = 0; sets({ ...lb, uL: far, bx: BX.far, air: s.airFar, near: .012 }); box([-wx, -.004, wx, .19]); unit = 0; sets({ ...lb, uL: mid, bx: BX.mid, air: s.airMid, near: .035 }); box([-wx, -.010, wx, .17]);
    };
    // the lake's mirror: the same things in a small picture
    if (!fb) { fb = gl.createFramebuffer(); X.ref = tex({ w: 512, h: 320 }); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, X.ref, 0); }
    const rx = ax * 1.12 + .02, rh = .40; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, 512, 320); above([2 * rx / rh * 320, 320], 1, 1 / rh, s.cam, rx, rh, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); const R = [W, H]; const y0 = Math.max(0, Math.floor(H * (1 - s.hor - s.fadeB * z)) - 2); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, W, H - y0);   // what lies under the app's own colour is not drawn at all
    above(R, s.hor, z, s.cam, ax, top, true);
    const b = { ...g, R, hor: s.hor, zoom: z, cam: s.cam }; gl.disable(gl.BLEND); use(P.water); sets({ ...b, uRef: X.ref, uNoise: X.noise, uSky: X.sky, uRnd: X.rnd, rb: [-rx, rx, rh, 0], deep: add(mul(L.amb, [.035, .075, .085]), [0, 0, 0]), sheen: mul([.085, .235, .46], L.night * (1 - s.over) * .62), sunC: add(mul(L.sun, .055 * L.wb), mul(L.moonL, .5 * s.moonOn)), flashC: fc, sunP: [s.disc > .02 ? s.sx : s.moonP[0], 0, 0, Math.max(s.disc * (1 - s.over), .8 * s.moonOn)], wind: s.wind, rain: s.rain, air: s.airMid * .8, ice: s.snowG }); box([-ax, -.16, ax, -.0035]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (s.fog > .02) { use(P.mist); sets({ ...b, uNoise: X.noise, uSky: X.sky, fog: s.fog, wind: s.wind, fogC: mix3(mul(L.hz, 1.0), L.amb, lerp(.62, .35, L.wb)) }); box([-ax, -.22, ax, .24]); }
    // the old tree beside the lake
    if (X.near) { use(P.land); sets({ ...b, uL: X.near, uSky: X.sky, uNoise: X.noise, uP: X.black, bx: BOX.near, Ls: mul(L.amb, 1.35), Lf: L.Lf, Lb: L.Lb, Ld: L.Ld, flashC: fc, air: s.airMid * .22, near: .10, bend: 1, cold: .42 * L.wb, wind: s.wind, snow: s.snowG * .55, wet: s.rain, sh: [0, 0, 0, 0] }); box([BOX.near[0], -.16, BOX.near[1], BOX.near[2]]); }
    if (s.birds > .02) flock(b, s, L, ax);
    const PX_ = 1.30, PD = 12.1, me = s.me ? (s.umb > .5 && X[who + 'u'] || X[who] || null) : null;
    use(P.land); sets({ ...b, uL: fg, uSky: X.sky, uNoise: X.noise, uP: me || X.black, bx: BX.fg, Ls: L.amb, Lf: L.Lf, Lb: L.Lb, Ld: L.Ld, flashC: fc, air: s.airMid * .5, near: 1, bend: 0, cold: .42 * L.wb, wind: s.wind, snow: s.snowG, wet: s.rain, sh: [me ? 1 : 0, Math.tan((s.sx * 40) * RAD), .30, 0], pbox: [BOX.person[0], BOX.person[1], BOX.person[2] + BOX.person[3]], pb: [PX_, PD, .115, BOX.person[3] - .0258] }); box([-ax, -.50, ax, .11]);
    if (me) { use(P.person); sets({ ...b, uL: me, uG: fg, uNoise: X.noise, bx: BOX.person, gx: BX.fg, Ls: L.amb, Lf: L.Lf, Lb: L.Lb, Ld: add(L.Ld, mul([.20, .145, .075], L.night)), flashC: fc, wind: s.wind, wet: s.rain, show: s.meShow }); const q = BOX.person; box([q[0] - .02, -q[3], q[1] + .02, q[2]]); }
    gl.disable(gl.SCISSOR_TEST);
  }
  if (s.flash > .01 && boltSeed !== s.seed && ready) { boltSeed = s.seed; boltPic(s.seed); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (!land) gl.disable(gl.BLEND); use(P.over); sets({ R: [W, H], T: s.T, hor: s.hor, zoom: z, veil: land ? veil : 1, rain: s.rain, snow: s.snow, wind: s.wind, light: s.light, flash: s.flash, base: s.base, t1: s.tint, t2: s.tint2, glowP: [s.sx - s.cam[0] * .01, s.sy], glowC: land && s.disc > .01 ? mul(LIGHT.sun.map(disp), .62 * s.disc * (1 - s.over) * (s.bloom ?? 1)) : [0, 0, 0], wetC: land ? mix3(LIGHT.hz.map(disp), [1, 1, 1], .30) : [.7, .76, .82], uNoise: X.noise, uRnd: X.rnd, uBolt: X.bolt || X.black, bolt: [s.boltX * z + W / H / 2, .62 * s.hor, .03 * z, land && s.flash > .01 ? Math.min(1, s.flash * 1.5) : 0], fadeA: s.fadeA, fadeB: s.fadeB }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return !!ready;
}
window.JundNature = { PEOPLE, start, build, load, paint, heavens, F, BOX, FILES, get ready() { return !!ready; }, get gl() { return gl; }, light: LIGHT, stop() { gl = null; cv = null; ready = 0; loading = null; rest = null; for (const k in waiting) delete waiting[k]; } };
})();
