/* Mustatar — the living sky. A place that is always there behind the app: a deep colour that moves slowly like real
   light, hills and water, and the weather: morning, day, sunset, night, rain, a thunderstorm, mist, snow. By itself it
   follows the prayers of the day (Fajr is dawn, Maghrib is sunset, Isha is night); any weather can be chosen instead.
   On Today it is a window above the cards with a small person standing in it (seen from behind, never a face; can be
   hidden). A tap on it steps inside: the whole screen, real recorded sound, and a quiet timer to work by.
   One drawing (WebGL) at a low, even pace; it stops when the app is not looked at, when the phone asks for less motion,
   and when the battery is low. Nothing is downloaded but the sounds, and those only when sound is turned on.
   The owner's rule: real nature only — no lanterns, candles, crescents or mosques. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { store } = J;
const A = () => window.ZadLang === 'ar', L = (en, ar) => A() ? ar : en;
const $ = (s, r = document) => r.querySelector(s), root = document.documentElement;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

/* ---------- the weathers. deep: for the night look; light: for the day look (words stay dark on it) ----------
   top, mid, low: the sky from above down to the horizon · glow: the light's colour · cloud · far, near: the land
   base, tint, tint2: the moving colour under the cards */
const W = {
  dawn:   { en: 'Morning', ar: 'الصباح', ic: 'dawn',
    deep: { top: '#141B3C', mid: '#3A3F78', low: '#E29A62', glow: '#FFB768', cloud: '#B98CA0', far: '#4A4A7C', near: '#0F1B2E', base: '#0C1226', tint: '#2B2458', tint2: '#5A3550' },
    light: { top: '#A9CBE6', mid: '#DCE4EA', low: '#FFD9AE', glow: '#FFC98A', cloud: '#FFFFFF', far: '#A9BDCB', near: '#6E9A7B', base: '#F5F4EF', tint: '#FBE3CC', tint2: '#DCE9F0' },
    glowX: .3, glowH: .02, glowS: .95, stars: .12, clouds: .42, rain: 0, snow: 0, fog: .45, wind: .25, sound: ['birds', 'stream'] },
  day:    { en: 'Day', ar: 'النهار', ic: 'day',
    deep: { top: '#0E2A58', mid: '#23568E', low: '#8DB7C4', glow: '#FFF0C8', cloud: '#D5E2EA', far: '#3A6788', near: '#102E33', base: '#0B1730', tint: '#123A66', tint2: '#0F4A55' },
    light: { top: '#6FB2E4', mid: '#B9DDF1', low: '#F1F6EC', glow: '#FFFFFF', cloud: '#FFFFFF', far: '#93B9C2', near: '#4E8F5E', base: '#F3F6F1', tint: '#D3E9F2', tint2: '#DDEEDA' },
    glowX: .72, glowH: .62, glowS: .5, stars: 0, clouds: .5, rain: 0, snow: 0, fog: .12, wind: .4, sound: ['birds', 'wind'] },
  sunset: { en: 'Sunset', ar: 'الغروب', ic: 'sunset',
    deep: { top: '#1B1740', mid: '#6A2F66', low: '#F08A48', glow: '#FFB04E', cloud: '#E0707A', far: '#5A3560', near: '#1A1226', base: '#120F24', tint: '#47204F', tint2: '#6E2F3A' },
    light: { top: '#A9B4E0', mid: '#F0C3C6', low: '#FFCF93', glow: '#FFB65E', cloud: '#FFE3D6', far: '#B79AB4', near: '#6B7F6C', base: '#F8F2EA', tint: '#FBDCC6', tint2: '#EAD9EC' },
    glowX: .66, glowH: .05, glowS: 1.1, stars: .1, clouds: .5, rain: 0, snow: 0, fog: .25, wind: .3, sound: ['stream', 'wind'] },
  night:  { en: 'Night', ar: 'الليل', ic: 'night', dark: true,
    deep: { top: '#050914', mid: '#0E1A3A', low: '#26406B', glow: '#9DB9E8', cloud: '#2B3B60', far: '#152444', near: '#060B16', base: '#080D1B', tint: '#121C45', tint2: '#1C1440' },
    light: { top: '#B7BEDD', mid: '#D6D9EA', low: '#EFE9EA', glow: '#FFFFFF', cloud: '#FFFFFF', far: '#AEB4CC', near: '#7C889B', base: '#F3F2F3', tint: '#DEE0F0', tint2: '#ECE2EC' },
    glowX: .7, glowH: .02, glowS: .30, stars: 1, clouds: .22, rain: 0, snow: 0, fog: .18, wind: .18, sound: ['night', 'stream'] },
  rain:   { en: 'Rain', ar: 'المطر', ic: 'rain',
    deep: { top: '#101A2B', mid: '#22384A', low: '#5E7F88', glow: '#B9D3D3', cloud: '#5B7482', far: '#2F4C5A', near: '#0B1A20', base: '#0A1420', tint: '#133040', tint2: '#1A2C48' },
    light: { top: '#94AAB6', mid: '#BACBCF', low: '#E2EAE6', glow: '#FFFFFF', cloud: '#F2F6F6', far: '#94ACAE', near: '#51776A', base: '#EFF3F0', tint: '#D2E1E0', tint2: '#DCE4EA' },
    glowX: .4, glowH: .3, glowS: .2, stars: 0, clouds: .92, rain: .75, snow: 0, fog: .5, wind: .45, sound: ['rain'] },
  storm:  { en: 'Thunderstorm', ar: 'عاصفة رعدية', ic: 'storm', dark: true,
    deep: { top: '#07080F', mid: '#191B30', low: '#3E3F5C', glow: '#B7B4E6', cloud: '#3A3B58', far: '#20223A', near: '#06080E', base: '#090B16', tint: '#1A1838', tint2: '#111E34' },
    light: { top: '#7E8596', mid: '#A9AFBB', low: '#D5D8DA', glow: '#FFFFFF', cloud: '#D8DCE2', far: '#8C96A4', near: '#4E6160', base: '#EEF0F1', tint: '#D7DBE4', tint2: '#DFE2E6' },
    glowX: .5, glowH: .4, glowS: .12, stars: 0, clouds: 1, rain: 1, snow: 0, fog: .4, wind: 1, sound: ['rain', 'wind', 'thunder'] },
  mist:   { en: 'Mist', ar: 'الضباب', ic: 'mist',
    deep: { top: '#16232E', mid: '#33505A', low: '#93ABA8', glow: '#E3E8D8', cloud: '#8DA3A6', far: '#4D6D72', near: '#0F2123', base: '#0B1620', tint: '#1A3A40', tint2: '#23304A' },
    light: { top: '#C3D3D3', mid: '#DDE6E2', low: '#F5F5EC', glow: '#FFFFFF', cloud: '#FFFFFF', far: '#AFC3BD', near: '#6E9280', base: '#F3F5F0', tint: '#DCE9E2', tint2: '#E8ECE6' },
    glowX: .35, glowH: .22, glowS: .5, stars: 0, clouds: .55, rain: 0, snow: 0, fog: 1, wind: .15, sound: ['stream', 'birds'] },
  snow:   { en: 'Snow', ar: 'الثلج', ic: 'snow',
    deep: { top: '#131C33', mid: '#33476B', low: '#A9BAD0', glow: '#E6EEFA', cloud: '#8795B4', far: '#6F83A6', near: '#5E7093', base: '#0D1528', tint: '#1E2F55', tint2: '#2A2B52' },
    light: { top: '#B4C6DA', mid: '#D6E0EA', low: '#F6F6F4', glow: '#FFFFFF', cloud: '#FFFFFF', far: '#C3CFDD', near: '#E6ECF2', base: '#F4F6F8', tint: '#DEE7F0', tint2: '#E9E8F1' },
    glowX: .55, glowH: .25, glowS: .3, stars: 0, clouds: .8, rain: 0, snow: 1, fog: .5, wind: .3, sound: ['wind'] },
};
const IDS = Object.keys(W);

/* ---------- which sky now ---------- */
const min = t => { const m = /^(\d{1,2}):(\d\d)/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
function byPrayer(d = new Date()) {
  let t = null; try { t = window.JundFeatures?.timesFor?.(d.toLocaleDateString('en-CA')) || null; } catch {}
  const f = min(t?.Fajr) ?? 300, r = min(t?.Sunrise) ?? f + 80, a = min(t?.Asr) ?? 930, m = min(t?.Maghrib) ?? 1080, i = min(t?.Isha) ?? m + 85, n = d.getHours() * 60 + d.getMinutes();
  return n < f - 10 ? 'night' : n < r + 60 ? 'dawn' : n < Math.max(a, m - 75) ? 'day' : n < m + 35 ? 'sunset' : n < i ? 'night' : 'night';
}
const chosen = () => { const v = store.get('sky', 'auto'); return v === 'auto' || W[v] ? v : 'auto'; };
const now = () => chosen() === 'auto' ? byPrayer() : chosen();
const on = () => store.get('skyOn', true) !== false && /^mustatar/.test(store.get('theme', 'mustatar'));
// a night or a thunderstorm chosen by hand dresses the app for the night too, so every word stays clear on it
const wantsNight = () => on() && chosen() !== 'auto' && !!W[chosen()].dark;

/* ---------- the drawing ---------- */
const FRAG = `precision highp float;
uniform vec2 R; uniform float T, hor, zoom, veil, uStars, uCloud, uRain, uSnow, uFog, uWind, uFlash, uSeed, uBx, gx, gh, gs, light, detail;
uniform vec3 cTop, cMid, cLow, cGlow, cCloud, cFar, cNear, cBase, cT1, cT2;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
float fb3(vec2 p){ float s=0., a=.5; for(int i=0;i<3;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
// the slow deep colour: two tints that wander into one another
vec3 flow(vec2 p){ float t=T*.035; vec2 q=vec2(n2(p*1.1+t),n2(p*1.1-t*.8+7.)); float a=n2(p*1.5+q*1.9+vec2(t,-t*.6)), b=n2(p*1.2-q*1.6+vec2(-t*.7,t)+11.);
  vec3 c=cBase; c=mix(c,cT1,smoothstep(.28,.82,a)*.85); c=mix(c,cT2,smoothstep(.38,.9,b)*.7); return c; }
vec3 skyAt(vec2 p){ float t=clamp(p.y/hor,0.,1.); vec3 c=mix(cTop,cMid,smoothstep(0.,.72,t)); c=mix(c,cLow,smoothstep(.5,1.,t)); 
  float w=n2(p*vec2(1.6,2.6)+vec2(T*.02,-T*.012)); c=mix(c,mix(cT1,cMid,t),(w-.35)*.55*(1.-t)*(1.-light*.5));
  vec2 g=vec2(gx*R.x/R.y,hor*(1.-gh)); float d=length((p-g)*vec2(1.,1.25))/max(hor,.2); c+=cGlow*gs*(exp(-d*3.6)*.75+exp(-d*15.)*.55)*mix(1.,.55,light); return c; }
float ridge(float x,float s,float f,float a){ return a*(n1(x*f+s)*.62+n1(x*f*2.3+s*1.7)*.26+n1(x*f*5.1+s*2.3)*.12); }
float pine1(float x,float f,float s){ float i=floor(x*f), u=fract(x*f)-.5, h=h1(i+s); float a=abs(u+(h1(i*1.7+s)-.5)*.3); return max(0.,1.-a*(2.1+1.5*h)-.10*abs(sin(a*46.)))*(.45+h*.55); }
float pines(float x,float f,float s){ float e=smoothstep(.36,.62,n1(x*4.1+s))*(.55+.45*n1(x*11.+s)); return e*max(max(pine1(x,f,s),pine1(x+.31,f*1.37,s+5.)*.86),pine1(x+.7,f*2.2,s+9.)*.6)+.16*e; }
float lz(float x){ float i=floor(x); return mix(h1(i),h1(i+1.),fract(x)); }
float bolt(vec2 p,float s){ float y=p.y/hor, k=hor*1.5; float x=uBx*R.x/R.y+((lz(y*4.3+s)-.5)*.20+(lz(y*13.+s*3.)-.5)*.085+(lz(y*41.+s*7.)-.5)*.026)*k; float d=abs(p.x-x)/k; float b=.0013/(d+.0011)+.012/(d+.07);
  float bs=.30+.2*h1(s), o=max(0.,y-bs); float bx=x+(o*.42*(h1(s+2.)>.5?1.:-1.)+(lz(y*17.+s*5.)-.5)*.07*step(.001,o))*k; b+=step(.001,o)*smoothstep(.34,.1,o)*.0007/(abs(p.x-bx)/k+.0011); return b*smoothstep(1.02,.93,y); }
void main(){
  vec2 f=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y); vec2 p=f/R.y; float ax=R.x/R.y; float z=zoom; 
  vec3 fl=flow(p*vec2(1.,.9)); vec3 col=fl;
  if(veil<.995){
    vec3 s=skyAt(p); float t=p.y/hor;
    if(p.y<hor){
      if(uStars>.02){ vec2 sp=p*R.y/ (3.2+1.4*z); vec2 i=floor(sp), u=fract(sp)-.5; float h=h2(i+3.7); float st=step(.988,h)*smoothstep(.34,.0,length(u))*(.45+.55*sin(T*(.6+h2(i)*1.6)+h*90.)); s+=vec3(.86,.91,1.)*st*uStars*smoothstep(1.,.35,t)*(.4+.9*h2(i+9.));
        vec2 mw=vec2(p.x-ax*.5,p.y-hor*.42); float my=mw.x*.80+mw.y*.60; float mb=exp(-my*my/(.018+.03*hor)); float mn=fbm(p*vec2(7.,7.)+4.); s+=mix(vec3(.34,.40,.66),vec3(.62,.52,.66),mn)*mb*mn*mn*.85*uStars*smoothstep(1.,.45,t); vec2 dp2=p*R.y/2.1; vec2 di=floor(dp2); s+=vec3(.8,.86,1.)*step(.972-.02*mb,h2(di+1.3))*mb*mn*smoothstep(.5,.1,length(fract(dp2)-.5))*.5*uStars*smoothstep(1.,.5,t); }
      // clouds lie on a plane that runs to the horizon
      float pr=1./(max(hor-p.y,.0)/hor+.17); vec2 cp=vec2((p.x-ax*.5)*pr*.95/max(hor*1.7,.55)+T*(.010+.03*uWind),pr*.62+T*.004); 
      float c=fbm(cp), c2=fbm(cp+vec2(-.13,.10)+.02*T*uWind*.2); float m=smoothstep(.70-uCloud*.56,.90-uCloud*.44,c); float lit=clamp((c-c2)*3.4+.52,0.,1.);
      vec3 cc=mix(mix(cMid,cTop,.45),mix(cCloud,cGlow,.30*gs),lit); cc=mix(cc,cLow,smoothstep(.55,1.,t)*.6); 
      float fd=exp(-abs(p.x-uBx*ax)*3.2); cc+=vec3(.72,.74,1.)*uFlash*(.25+1.1*fd)*lit*mix(1.,.3,light); s=mix(s,cc,m*(.55+.4*uCloud)*smoothstep(1.02,.80,t)); s+=vec3(.5,.52,.75)*uFlash*.22*(1.-light*.7);
      if(uFlash>.01) s+=vec3(.86,.88,1.)*min(1.5,bolt(p,uSeed))*uFlash;
    }
    col=s; vec2 g=vec2(gx*ax,hor*(1.-gh));
    // far land, three ridges, each clearer than the one behind it
    float X=(p.x-ax*.5)/z+3.; float al=.0; vec3 haze=mix(cLow,cMid,.25);
    for(int i=0;i<3;i++){ float k=float(i); float y=hor+(.004-.0*k)*z-ridge(X+T*.0006*(k+1.),11.+k*17.,2.3+k*1.7,(.115-.030*k))*z*1.0 + .012*z*k;
      float tr=0.; if(i==2) tr=pines(X,62.,3.)*.024*z*detail; 
      float e=smoothstep(-.0016,.0016,p.y-(y-tr)); vec3 c=mix(cFar,cNear,k*.26); c=mix(c,haze,(.62-.22*k)*(.55+.45*uFog)); c+=vec3(.4,.42,.6)*uFlash*.18; c=mix(c,haze,smoothstep(y,hor+.004,p.y)*(.35+.4*uFog)); col=mix(col,c,e); }
    // the water gives the sky back
    float wt=smoothstep(hor-.0015,hor+.0015,p.y); if(wt>0.){ float d=(p.y-hor)/z; vec2 q=vec2(p.x+ (n2(vec2(p.x*16./z,d*190.-T*.55))-.5)*.05*(.3+d*7.), hor-d*z*1.15); vec3 w=skyAt(vec2(q.x,max(q.y,0.)))*mix(.72,.93,light); 
      w=mix(w,cFar,.34*smoothstep(.09,.0,d)); float gl=pow(n2(vec2((p.x)*22./z,d*330.-T*1.1)),5.)*exp(-abs(p.x-g.x)*7./(.6+d*8.)); w+=cGlow*gl*gs*1.5*mix(1.,.5,light); w+=(n2(vec2(p.x*9./z,d*150.-T*.4))-.5)*.05*mix(1.,.6,light);
      if(uRain>.05){ vec2 rp=vec2(p.x/z*34.,d*150./(1.+d*9.)); vec2 ri=floor(rp), ru=fract(rp)-.5; float rh=h2(ri+floor(T*1.3+h2(ri)*5.)); float rr=fract(T*1.3+h2(ri)*5.); w+=.16*uRain*step(.62,rh)*smoothstep(.09,.0,abs(length(ru*vec2(1.,1.))-rr*.42))*(1.-rr); }
      w+=vec3(.5,.52,.75)*uFlash*.2; col=mix(col,w,wt); }
    // mist on the water and between the hills
    if(uFog>.02){ float fn=fb3(vec2(p.x*2.6/z-T*.022*(1.+uWind),p.y*9./z+T*.008)), fm=fb3(vec2(p.x*1.7/z+T*.016,p.y*6./z-T*.005)+5.); float fy=exp(-pow((p.y-hor-.006*z)/(.05*z+.03*uFog),2.)), fz=exp(-pow((p.y-hor+.075*z)/(.050*z),2.)); vec3 fc=mix(cLow,cCloud,.35)*mix(1.06,1.02,light); col=mix(col,fc,clamp(fy*uFog*(.30+fn*1.05),0.,.92)); col=mix(col,fc,clamp(fz*uFog*uFog*fm*1.25,0.,.85)); }
    // the hill you stand on
    float hx=(p.x-ax*.5)/z; float hy=hor+.118*z-.052*z*exp(-pow((hx-.115)*4.6,2.))-ridge(hx+9.,3.,3.1,.020)*z*(1.-exp(-pow((hx-.115)*5.,2.))); float gr=0.; 
    { float sw=sin(T*(1.1+uWind*2.6)+hx*21.)*.0022*(.4+uWind*1.7)*z; float gxs=(p.x+sw*smoothstep(hy,hy-.02*z,p.y)*4.)/z*210.; float id=floor(gxs), gu=fract(gxs)-.5; gr=(.0045+.0125*h1(id))*z*max(0.,1.-abs(gu)*2.1)*detail; }
    float e=smoothstep(-.0011,.0011,p.y-(hy-gr)); float dp=clamp((p.y-hy)/(.30*z),0.,1.); vec3 gc=mix(cNear,mix(cNear,fl,.75),smoothstep(0.,.55,dp)); gc=mix(gc,mix(cGlow,cLow,.5),(1.-smoothstep(0.,.05,dp))*.20*(gs*.6+.25)*exp(-abs(p.x-g.x)*1.7)); gc+=vec3(.4,.42,.6)*uFlash*.10*(1.-dp);
    gc=mix(gc,fl,smoothstep(.16,.85,dp)); col=mix(col,gc,e);
    col=mix(col,fl,veil);
  }
  if(uRain>.02||uSnow>.02||uFlash>.01){
    col+=vec3(.5,.52,.8)*uFlash*.10*veil;
    // rain and snow in front of everything, thinner over the words below
    float under=mix(1.,.42,smoothstep(hor+.10*z,hor+.30*z,p.y))*mix(1.,.62,veil);
    if(uRain>.02){ float r=0.; for(int i=0;i<3;i++){ float k=float(i), sc=(34.-k*8.); vec2 q=p; q.x+=q.y*(.05+.26*uWind)*(1.+.1*k); q*=vec2(sc*1.55,sc*.115*(1.6-.25*k)); float cid=floor(q.x); q.y-=T*(2.1+k*.55)*(1.+h1(cid+k*31.)*.35)+h1(cid*1.3+k)*9.; float rid=h2(vec2(cid,floor(q.y))+k*7.); vec2 u=fract(q); float ln=smoothstep(.30,.86,u.y)*smoothstep(1.,.93,u.y); r+=step(1.-uRain*.66,rid)*ln*smoothstep(.042+.014*k,.0,abs(u.x-.5-.3*(rid-.5)))*(.30+.12*k); }
      col=mix(col,mix(cLow,vec3(1.),.55),r*mix(.62,.75,light)*under); col=mix(col,cLow,uRain*.05*under); }
    if(uSnow>.02){ float r=0.; for(int i=0;i<4;i++){ float k=float(i), sc=27.-k*4.6; vec2 q=p*sc; q.x+=sin(T*.35+k*2.+p.y*4.)*.5+T*.25*uWind; q.y-=T*(.75+k*.28); vec2 id=floor(q), u=fract(q)-.5; float h=h2(id+k*13.); u+=vec2(h-.5,h2(id+5.)-.5)*.6; r+=step(.52,h)*smoothstep(.10+.035*k,.02,length(u))*(.45+.14*k); } col=mix(col,vec3(1.),min(1.,r)*mix(.8,.95,light)*under*mix(1.,.38,veil)); }
  }
  col+=(h2(f+fract(T)*61.)-.5)/170.; gl_FragColor=vec4(col,1.);
}`.replace(/zoomK\(\)/g, '1.');
const VERT = 'attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }';
const NUM = ['glowX', 'glowH', 'glowS', 'stars', 'clouds', 'rain', 'snow', 'fog', 'wind'], COL = ['top', 'mid', 'low', 'glow', 'cloud', 'far', 'near', 'base', 'tint', 'tint2'];
const U = { glowX: 'gx', glowH: 'gh', glowS: 'gs', stars: 'uStars', clouds: 'uCloud', rain: 'uRain', snow: 'uSnow', fog: 'uFog', wind: 'uWind', top: 'cTop', mid: 'cMid', low: 'cLow', glow: 'cGlow', cloud: 'cCloud', far: 'cFar', near: 'cNear', base: 'cBase', tint: 'cT1', tint2: 'cT2' };
const isLight = () => root.dataset.theme === 'light' && !inside;   // inside the place the colours are always the deep ones
const target = id => { const w = W[id], c = isLight() ? w.light : w.deep, o = {}; NUM.forEach(k => o[k] = w[k]); COL.forEach(k => o[k] = hex(c[k])); o.light = isLight() ? 1 : 0; if (o.light) { o.stars = 0; } return o; };
const lerp = (a, b, t) => a + (b - a) * t;

let cv, gl, loc = {}, dead = false, cur = null, from = null, to = null, tt = 1, view = { hor: .235, zoom: .62, veil: 1 }, goal = { ...view }, T0 = Math.random() * 400, last = 0, acc = 0, raf = 0, flash = 0, flashes = [], seed = 1, bx = .5, scale = 1, slow = 0, me = null, inside = false;
function make() {
  if (cv) return true;
  cv = document.createElement('canvas'); cv.id = 'sky'; cv.setAttribute('aria-hidden', 'true');
  gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: !!navigator.webdriver });
  document.body.prepend(cv);
  if (!gl) { dead = true; return false; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); dead = true; cv.style.opacity = 0; });
  cv.addEventListener('webglcontextrestored', () => { dead = false; cv.style.opacity = ''; build(); go(); });
  return build();
}
function build() {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('sky: ' + gl.getShaderInfoLog(o)); return o; };
  try {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    loc = {}; for (const n of ['R', 'T', 'hor', 'zoom', 'veil', 'uFlash', 'uSeed', 'uBx', 'light', 'detail', ...Object.values(U)]) loc[n] = gl.getUniformLocation(p, n);
  } catch (e) { console.warn(e.message); dead = true; cv.style.opacity = 0; return false; }
  return true;
}
function size() {
  if (!gl) return;
  const w = innerWidth, h = H(), wet = cur && (cur.rain > .02 || cur.snow > .02 || flash > .01), k = view.veil > .98 && goal.veil > .98 ? (wet ? .6 : .16) : scale * (inside ? 1.3 : 1);   // only the soft colour: a tiny picture is enough
  const W_ = Math.max(48, Math.round(w * k)), H_ = Math.max(80, Math.round(h * k));
  if (cv.width !== W_ || cv.height !== H_) { cv.width = W_; cv.height = H_; gl.viewport(0, 0, W_, H_); }
}
const H = () => Math.max(innerHeight, root.clientHeight);
function paint(t) {
  size(); const c = cur;
  gl.uniform2f(loc.R, cv.width, cv.height); gl.uniform1f(loc.T, t); gl.uniform1f(loc.hor, Math.max(.02, view.hor)); gl.uniform1f(loc.zoom, view.zoom); gl.uniform1f(loc.veil, view.veil);
  gl.uniform1f(loc.uFlash, flash); gl.uniform1f(loc.uSeed, seed); gl.uniform1f(loc.uBx, bx); gl.uniform1f(loc.light, c.light); gl.uniform1f(loc.detail, 1);
  NUM.forEach(k => gl.uniform1f(loc[U[k]], c[k])); COL.forEach(k => gl.uniform3fv(loc[U[k]], c[k]));
  gl.drawArrays(gl.TRIANGLES, 0, 3); paintMe(t);
}
// the little person stands on the hill, wherever the camera is
let mc, mx, umb = 0;
const mixc = (a, b, k) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k) * 255)).join(' ')})`;
function paintMe(t) {
  const show = store.get('skyMe', true) !== false && view.veil < .62;
  if (!mc) { if (!show) return; mc = document.createElement('canvas'); mc.id = 'sky-me'; mc.setAttribute('aria-hidden', 'true'); cv.after(mc); mx = mc.getContext('2d'); }
  mc.hidden = !show; if (!show) return;
  const hh = H(), size = .175 * view.zoom * hh, w = size * .94, fx = innerWidth / 2 + .115 * view.zoom * hh, fy = (view.hor + .0675 * view.zoom) * hh, d = Math.min(3, devicePixelRatio || 1);
  const cw = Math.round(w * d), ch = Math.round(size * d); if (mc.width !== cw || mc.height !== ch) { mc.width = cw; mc.height = ch; mc.style.width = w + 'px'; mc.style.height = size + 'px'; }
  mc.style.transform = `translate3d(${(fx - w / 2).toFixed(1)}px, ${(fy - size).toFixed(1)}px, 0)`; mc.style.opacity = Math.max(0, 1 - view.veil * 1.6).toFixed(2);
  const c = cur, dk = c.light ? .10 : .42, am = c.near, near = mixc(c.near, [0, 0, 0], c.light ? .25 : .12), k = v => mixc(hex(v), am, dk), gl_ = c.glow.map(v => Math.round(v * 255)).join(' ');
  drawMe(mx, cw, ch, t, { wind: Math.min(1, c.wind), umb: c.rain > .2 ? umb : umb, glow: Math.min(1, c.glowS * .8 + .22 + flash), side: c.glowX > .56 ? 1 : -1, rim: a => `rgb(${gl_} / ${Math.min(.95, a)})`, grass: near,
    c: { coat: k('#2C5170'), leg: k('#1E2A3E'), boot: k('#121824'), hair: k('#2A1E18'), skin: mixc(hex('#B98A68'), am, dk * .7), cap: k('#3D6080'), cap2: k('#31506C'), scarf: mixc(hex('#E9A23B'), am, dk * .45), scarf2: mixc(hex('#C27E22'), am, dk * .45) } });
}

/* ---------- time passes ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let lowBattery = false, hold = false; try { navigator.getBattery?.().then(b => { const f = () => { lowBattery = !b.charging && b.level <= .15; go(); }; b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f); f(); }).catch(() => {}); } catch {}
const testing = navigator.webdriver && !/[?&]sky=1/.test(location.search);   // the automatic tests get still pictures, so they stay quick
const stillOnly = () => calm.matches || lowBattery || testing || store.get('skyStill', false) === true;
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
function go() { if (dead || !gl || !on() || document.hidden) return stop(); if (stillOnly()) { stop(); view = { ...goal }; if (to) cur = to; tt = 1; umb = cur.rain > .2 ? 1 : 0; paint(40); return; } if (!raf) { last = 0; raf = requestAnimationFrame(step); } }
let nextFlash = 0;
function step(ts) {
  raf = requestAnimationFrame(step);
  if (!last) last = ts; const wet = cur.rain > .02 || cur.snow > .02, busy = tt < 1 || Math.abs(view.veil - goal.veil) > .004 || Math.abs(view.hor - goal.hor) > .0006 || flash > .01;
  const fps = busy ? 60 : inside ? 30 : view.veil > .98 ? (wet ? 24 : 8) : wet ? 28 : 18, gap = ts - last; if (gap < 1000 / fps - 3) return;
  last = ts; const dt = Math.min(.1, gap / 1000); acc += dt;
  // a phone that cannot keep up gets a smaller picture, never a slow app
  if (gap > 1000 / fps + 26) { if (++slow > 40 && scale > .4) { scale *= .8; slow = 0; } } else if (slow > 0) slow -= .5;
  const e = 1 - Math.exp(-dt * (moving > 0 ? 1.7 : 4)); if (moving > 0) moving -= dt; for (const k of ['hor', 'zoom', 'veil']) view[k] = Math.abs(goal[k] - view[k]) < .0004 ? goal[k] : lerp(view[k], goal[k], e);
  if (tt < 1) { tt = Math.min(1, tt + dt / 2.6); const q = tt * tt * (3 - 2 * tt), o = {}; NUM.concat('light').forEach(k => o[k] = lerp(from[k], to[k], q)); COL.forEach(k => o[k] = from[k].map((v, i) => lerp(v, to[k][i], q))); cur = o; }
  umb += ((cur.rain > .2 ? 1 : 0) - umb) * (1 - Math.exp(-dt * 3.2)); if (umb < .004) umb = 0;
  // lightning: two soft beats, at the most once in five seconds (never more than three flashes in a second); the thunder comes after
  if (wId === 'storm' && tt >= 1) { if (!nextFlash) nextFlash = acc + 2.5 + Math.random() * 4; if (acc > nextFlash) { nextFlash = acc + 6 + Math.random() * 11; seed = 1 + Math.random() * 90; bx = .16 + Math.random() * .68; flashes = [[acc, .55 + Math.random() * .4], [acc + .16 + Math.random() * .1, .4 + Math.random() * .55]]; const far = Math.random(); setTimeout(() => Snd.thunder(1 - far * .6), 350 + far * 2300); } }
  flash = flashes.reduce((m, [a, p]) => acc < a ? m : Math.max(m, p * Math.exp(-(acc - a) * 5.2)), 0); if (flash < .006) { flash = 0; if (flashes.length && acc > flashes.at(-1)[0] + 2) flashes = []; }
  paint(T0 + acc);
}
let moving = 0, wId = '', arriving = false;
/* opening the app: the first picture (the mark, the name, the verse) clears, and the real sky of this hour is behind it;
   then the camera comes down to Today and the app rises into its place */
function arrive() {
  const intro = document.getElementById('intro'); if (!intro || intro.classList.contains('out') || !on() || testing) return;
  arriving = true; document.body.classList.add('sky-arrive'); intro.classList.add('sky'); requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => intro.classList.add('clear'))));
  const land = () => { if (!arriving) return; arriving = false; document.body.classList.remove('sky-arrive'); document.body.classList.add('sky-landed'); setTimeout(() => document.body.classList.remove('sky-landed'), 1500); if (cv) { aim(true); go(); } };
  addEventListener('mustatar-open', land, { once: true }); setTimeout(land, 5200);
}
// where the camera stands: Today's window, a chat, another page, or inside the place
function aim(slowly) {
  const h = H(), home = document.body.dataset.screen === 'assistant' && !document.body.classList.contains('as-talking'), y = home ? Math.min(400, scrollY || 0) : 0;
  goal = arriving ? { hor: .70, zoom: 1.30, veil: 0 } : inside ? { hor: .565, zoom: 1.18, veil: 0 } : home ? { hor: (132 + safeTop() - y * .55) / h, zoom: 500 / h, veil: Math.min(1, Math.max(0, (y - 40) / 190)) } : { hor: (120 + safeTop()) / h, zoom: 470 / h, veil: 1 };
  if (slowly) moving = 2.2;
}
let st_ = null; const safeTop = () => st_ ??= parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0;
function sync(slowly = false) {
  const yes = on(); root.toggleAttribute('data-sky', yes && !dead);
  if (!yes) { stop(); cv?.remove(); mc?.remove(); cv = gl = mc = null; dead = false; $('#sky-win')?.remove(); Snd.off(); return; }
  if (!cv && !make()) { root.removeAttribute('data-sky'); cv?.remove(); cv = null; return; }
  const id = now(), t = target(id); if (!cur) { cur = t; to = t; from = t; tt = 1; aim(); view = { ...goal }; umb = t.rain > .2 ? 1 : 0; }
  else if (wId !== id || to.light !== t.light) { from = cur; to = t; tt = 0; nextFlash = 0; }
  if (wId !== id) { wId = id; Snd.follow(); }
  hero(); aim(slowly); go();
}

/* ---------- the sounds: recorded in real nature (snd/, see docs/licences.md), each a seamless loop ---------- */
const MIX = { dawn: { birds: 1, stream: .5 }, day: { birds: .8, wind: .5 }, sunset: { stream: .8, wind: .35 }, night: { night: 1, stream: .3 }, rain: { rain: 1 }, storm: { rain: .9, wind: .8 }, mist: { stream: .8, birds: .35 }, snow: { wind: 1 } };
// a sound that was played once is kept on the phone, so it plays with no internet too
async function fromPhone(url) {
  let box = null; try { box = await caches.open('mustatar-snd-1'); const kept = await box.match(url); if (kept) return kept; } catch {}
  const r = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (!r.ok || r.status !== 200) throw new Error('sound');
  try { await box?.put(url, r.clone()); } catch {} return r;
}
const Snd = {
  ac: null, out: null, on: false, buf: {}, live: {}, hushed: 0,
  async load(n) { return this.buf[n] ||= fromPhone(`snd/${n}.mp3`).then(r => r.arrayBuffer()).then(b => this.ac.decodeAudioData(b)).catch(e => { delete this.buf[n]; throw e; }); },
  async play() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    if (!this.ac) { this.ac = new AC({ latencyHint: 'playback' }); this.out = this.ac.createGain(); this.out.gain.value = 0; this.out.connect(this.ac.destination); }
    try { await this.ac.resume(); } catch {}
    this.on = true; this.level(); label(); try { await this.follow(); } catch { this.off(); window.JundCal?.toast?.(L('The sound needs the internet the first time.', 'يحتاج الصوت إلى الإنترنت في المرة الأولى.')); return false; }
    return true;
  },
  level() { if (this.ac) this.out.gain.setTargetAtTime(this.on && !this.hushed && !(document.hidden && !focusing()) ? vol() * 2.2 : 0, this.ac.currentTime, .35); },
  async follow() {
    if (!this.on || !this.ac) return; const want = MIX[wId] || {}, t = () => this.ac.currentTime;
    for (const [n, x] of Object.entries(this.live)) if (!want[n]) { x.g.gain.setTargetAtTime(0, t(), .7); setTimeout(() => { try { x.s.stop(); } catch {} }, 3600); delete this.live[n]; }
    await Promise.all(Object.entries(want).map(async ([n, v]) => { if (this.live[n]) { this.live[n].g.gain.setTargetAtTime(v, t(), .7); return; }
      const slot = this.live[n] = { g: this.ac.createGain(), s: this.ac.createBufferSource() }; slot.g.gain.value = 0; slot.g.connect(this.out);
      try { const b = await this.load(n); if (this.live[n] !== slot) return; slot.s.buffer = b; slot.s.loop = true; slot.s.loopStart = .2; slot.s.loopEnd = b.duration - .22; slot.s.connect(slot.g); slot.s.start(0, .2 + Math.random() * Math.max(0, b.duration - 1)); slot.g.gain.setTargetAtTime(v, t(), .9); } catch (e) { delete this.live[n]; throw e; } }));
  },
  async thunder(near = 1) {
    if (!this.on || !this.ac || this.hushed) return; try { const b = await this.load('thunder' + (1 + Math.floor(Math.random() * 3))), s = this.ac.createBufferSource(), g = this.ac.createGain(), f = this.ac.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 260 + near * 2600; g.gain.value = .30 + .55 * near; s.playbackRate.value = .86 + Math.random() * .22; s.buffer = b; s.connect(f).connect(g).connect(this.out); s.start(); } catch {} },
  off() { this.on = false; if (this.ac) { this.level(); const ac = this.ac; setTimeout(() => { if (!this.on) { for (const x of Object.values(this.live)) try { x.s.stop(); } catch {} this.live = {}; ac.suspend?.(); } }, 1500); } label(); },
  // a recording, a voice, the Quran: the weather goes quiet by itself and comes back after
  hush(yes) { this.hushed = Math.max(0, this.hushed + (yes ? 1 : -1)); this.level(); },
};
const vol = () => Math.min(1, Math.max(0, Number(store.get('skyVol', .55))));
const focusing = () => (store.get('timers', []) || []).some(x => x.end > Date.now());
try {
  const P = HTMLMediaElement.prototype, play = P.play;
  P.play = function () { if (!this.muted && !this.__sky) { this.__sky = 1; Snd.hush(true); const back = () => { if (this.__sky) { this.__sky = 0; Snd.hush(false); } }; for (const e of ['pause', 'ended', 'error', 'emptied']) this.addEventListener(e, back, { once: true }); } return play.apply(this, arguments); };
  const M = navigator.mediaDevices, gum = M?.getUserMedia; if (gum) M.getUserMedia = async function (c) { const s = await gum.call(M, c); if (c?.audio) { Snd.hush(true); const tr = s.getAudioTracks(); let back = () => { back = () => {}; Snd.hush(false); }; tr.forEach(t => { const stopT = t.stop.bind(t); t.stop = () => { stopT(); back(); }; t.addEventListener('ended', () => back()); }); } return s; };
} catch {}

/* ---------- on Today: the window, with the name of the weather and its sound ---------- */
const IC = { dawn: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 5v4M5.5 10.5L8 13M18.5 10.5L16 13"/>', day: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.500M12 18.5V21M3 12h2.500M18.5 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800"/>', sunset: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 9V4M9.500 6.500L12 9l2.500-2.5"/>', night: '<path d="M12 4l1.500 4.500L18 10l-4.500 1.500L12 16l-1.500-4.500L6 10l4.500-1.500zM18.5 15.500l.6 1.900 1.900.6-1.900.6-.6 1.900-.6-1.900-1.900-.6 1.900-.6z"/>',
  rain: '<path d="M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.500 1.500A3.300 3.300 0 0 1 17 15zM8.500 18l-.8 2M12.500 18l-.8 2M16.500 18l-.8 2"/>', storm: '<path d="M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.500 1.500A3.300 3.300 0 0 1 17 14M12.500 11l-2.500 4.500h3.500L11 20"/>', mist: '<path d="M4 9h11M7 13h13M4 17h10M18 9h2M17.500 17H20"/>', snow: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.5"/>', auto: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>' };
const svg = (d, n = 20) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SOUND = '<path d="M5 10v4h3l4 3.500v-11L8 10zM15.500 9.500a4 4 0 0 1 0 5M18 7.500a7 7 0 0 1 0 9"/>', MUTE = '<path d="M5 10v4h3l4 3.500v-11L8 10zM16 10l4 4M20 10l-4 4"/>';
const nameOf = id => id === 'auto' ? L('Follow the day', 'مع الوقت') : L(W[id].en, W[id].ar);
function hero() {
  const s = $('#screen-assistant'); if (!s?.querySelector('.as-dock')) return; if (!cv || !W[wId]) { $('#sky-win')?.remove(); return; }
  let b = $('#sky-win'); if (!b) { b = document.createElement('div'); b.id = 'sky-win'; b.setAttribute('data-noi18n', ''); s.prepend(b); }
  const sig = [wId, chosen(), A(), Snd.on].join(); if (b.dataset.sig === sig) return; b.dataset.sig = sig;
  b.innerHTML = `<button type="button" class="sw-in" aria-label="${L('Step into the place: weather and sound', 'ادخل المكان: الجو والصوت')}"><span class="sw-chip">${svg(IC[wId], 17)}<b>${nameOf(wId)}</b></span></button><button type="button" class="sw-snd${Snd.on ? ' on' : ''}" aria-pressed="${Snd.on}" aria-label="${L('Sound of the weather', 'صوت الجو')}">${svg(Snd.on ? SOUND : MUTE, 18)}</button>`;
  $('.sw-in', b).onclick = enter; $('.sw-snd', b).onclick = () => Snd.on ? Snd.off() : Snd.play();
}
const label = () => { hero(); if (inside) panel(); };

/* ---------- inside the place: the whole screen, the weathers, the sound, a timer to work by ---------- */
let box = null, idle = 0, clock = 0;
function enter() {
  if (inside || !cv) return; inside = true; document.body.classList.add('sky-inside');
  box = document.createElement('div'); box.id = 'sky-in'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', L('Your place', 'مكانك')); box.setAttribute('data-noi18n', ''); box.dir = A() ? 'rtl' : 'ltr';
  box.innerHTML = `<div class="si-top"><button type="button" class="si-b" id="si-x" aria-label="${L('Back to the app', 'رجوع إلى التطبيق')}">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button><div class="si-sp"></div><button type="button" class="si-b" id="si-me"></button><button type="button" class="si-b" id="si-snd"></button></div>
    <div class="si-mid"><div class="si-clock" id="si-clock"></div><div class="si-sub" id="si-sub"></div></div>
    <div class="si-low"><div class="si-work" id="si-work"></div><label class="si-vol" id="si-vol" hidden>${svg(SOUND, 18)}<input type="range" min="0" max="100" aria-label="${L('Volume', 'مستوى الصوت')}"></label><div class="si-row" id="si-row" role="radiogroup" aria-label="${L('Weather', 'الجو')}"></div></div>`;
  document.body.append(box); $('#si-x', box).onclick = leave; $('#si-me', box).onclick = () => { store.set('skyMe', store.get('skyMe', true) === false); panel(); if (stillOnly()) go(); };
  $('#si-snd', box).onclick = () => Snd.on ? Snd.off() : Snd.play(); const v = $('#si-vol input', box); v.value = Math.round(vol() * 100); v.oninput = () => { store.set('skyVol', v.value / 100); Snd.level(); };
  $('#si-row', box).innerHTML = ['auto', ...IDS].map(id => `<button type="button" role="radio" class="si-w" data-w="${id}">${svg(IC[id], 22)}<span>${nameOf(id)}</span></button>`).join('');
  box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => choose(b.dataset.w)); box.addEventListener('pointerdown', wake); box.addEventListener('keydown', e => { if (e.key === 'Escape') leave(); });
  panel(); sync(true); wake(); tick(); clock = setInterval(tick, 1000); setTimeout(() => $('#si-x', box)?.focus({ preventScroll: true }), 60);
  $('.si-w.on', box)?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function leave() { if (!inside) return; inside = false; clearInterval(clock); clearTimeout(idle); unlock(); document.body.classList.remove('sky-inside'); const b = box; box = null; b.classList.add('out'); setTimeout(() => b.remove(), 420); sync(true); $('.sw-in')?.focus?.({ preventScroll: true }); }
// after a while of quiet the buttons step back and only the place is left; a touch brings them again
function wake() { if (!box) return; box.classList.remove('quiet'); clearTimeout(idle); if (!navigator.webdriver) idle = setTimeout(() => box?.classList.add('quiet'), 7000); }
let lock = null; const unlock = () => { lock?.release?.().catch(() => {}); lock = null; };
function panel() {
  if (!box) return; const me = store.get('skyMe', true) !== false, s = $('#si-snd', box), m = $('#si-me', box);
  s.innerHTML = svg(Snd.on ? SOUND : MUTE); s.setAttribute('aria-pressed', Snd.on); s.setAttribute('aria-label', L('Sound', 'الصوت')); s.classList.toggle('on', Snd.on); $('#si-vol', box).hidden = !Snd.on;
  m.innerHTML = svg('<circle cx="12" cy="7" r="3"/><path d="M6.500 20v-3a5.500 5.500 0 0 1 11 0v3"/>' + (me ? '' : '<path d="M4 4l16 16"/>')); m.setAttribute('aria-pressed', me); m.setAttribute('aria-label', me ? L('Hide the person', 'إخفاء الشخص') : L('Show the person', 'إظهار الشخص')); m.classList.toggle('on', me);
  box.querySelectorAll('[data-w]').forEach(b => { const y = b.dataset.w === chosen(); b.classList.toggle('on', y); b.setAttribute('aria-checked', y); });
}
function tick() {
  if (!box) return; const run = (store.get('timers', []) || []).filter(x => x.end > Date.now()).sort((a, b) => a.end - b.end)[0], c = $('#si-clock', box), d = new Date(), arN = v => A() ? String(v).replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]) : String(v), two = n => String(n).padStart(2, '0');
  if (run) { const l = Math.max(0, Math.round((run.end - Date.now()) / 1000)); c.textContent = arN(`${two(Math.floor(l / 60))}:${two(l % 60)}`); $('#si-sub', box).textContent = run.label || L('Focus', 'تركيز'); if (!lock && navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(x => lock = x).catch(() => {}); }
  else { unlock(); c.textContent = arN(`${d.getHours() % 12 || 12}:${two(d.getMinutes())}`); const F = window.JundFeatures; let h = ''; try { const p = F.hijriParts(d); h = ' · ' + (A() ? `${arN(p.d)} ${['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'][p.m - 1]}` : F.hijri(d).replace(/ \d{4} AH$/, '')); } catch {} $('#si-sub', box).textContent = d.toLocaleDateString(A() ? 'ar-SA-u-ca-gregory' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + h; }
  const w = $('#si-work', box), sig = run ? 'r' + run.id : 'n' + A(); if (w.dataset.sig !== sig) { w.dataset.sig = sig;
    w.innerHTML = run ? `<button type="button" class="si-go" data-stop="1">${L('Stop the timer', 'أوقف المؤقت')}</button>` : `<span>${L('Work here for', 'اعمل هنا')}</span>${[15, 25, 50].map(n => `<button type="button" class="si-go" data-min="${n}">${arN(n)} ${L('min', 'د')}</button>`).join('')}`;
    w.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { window.JundCount?.startTimer(+b.dataset.min, L('Focus', 'تركيز')); tick(); }); const x = w.querySelector('[data-stop]'); if (x) x.onclick = () => { window.JundCount?.stop(run.id); tick(); }; }
}
function choose(id, sound) {
  if (id !== 'auto' && !W[id]) return ''; if (store.get('skyOn', true) === false) store.set('skyOn', true); if (!/^mustatar/.test(store.get('theme', 'mustatar'))) store.set('theme', 'mustatar');
  store.set('sky', id); window.JundApplyTheme?.(); sync(); panel(); if (sound === true) Snd.play(); else if (sound === false) Snd.off(); return nameOf(id);
}

/* ---------- Settings → theme: on or off, still or moving, and the door to the place ---------- */
function setting() {
  const f = $('#theme')?.closest('.field'); if (!f) return; let s = $('#sky-set'); if (!s) { s = document.createElement('div'); s.id = 'sky-set'; s.setAttribute('data-noi18n', ''); f.after(s); }
  const own = /^mustatar/.test(store.get('theme', 'mustatar'));
  s.innerHTML = `<label class="check"><input type="checkbox" id="sky-on"${store.get('skyOn', true) !== false ? ' checked' : ''}${own ? '' : ' disabled'}> <span>${L('Living sky behind the app', 'سماء حية خلف التطبيق')}<small class="muted">${own ? L('It follows the prayers of your day, or the weather you choose.', 'تتبع أوقات الصلاة في يومك، أو الجو الذي تختاره.') : L('Choose a Mustatar theme above to use it.', 'اختر أحد مظاهر مستطر أعلاه لاستعمالها.')}</small></span></label>
    <label class="check"><input type="checkbox" id="sky-still"${store.get('skyStill', false) ? ' checked' : ''}> <span>${L('Keep it still (saves battery)', 'اجعلها ثابتة (توفّر البطارية)')}</span></label>
    <button type="button" class="ghost" id="sky-go"${on() ? '' : ' disabled'}>${L('Choose the weather and its sound', 'اختر الجو وصوته')}</button>
    <details class="sky-by"><summary>${L('Who recorded the sounds', 'من سجّل الأصوات')}</summary><small class="muted" dir="ltr">Rain: alex36917 (CC BY) · Thunder: digifishmusic (CC BY) · Wind: felix.blume · Birds: kvgarlic · Stream: gluckose · Night: Lisa Redfern. freesound.org and soundbible.com, edited by Porrumentzio for Blanket and by Mustatar.</small></details>`;
  $('#sky-on').onchange = e => { store.set('skyOn', e.target.checked); window.JundApplyTheme?.(); setting(); }; $('#sky-still').onchange = e => { store.set('skyStill', e.target.checked); go(); };
  $('#sky-go').onclick = () => { J.show('assistant'); setTimeout(enter, 60); };
}

/* ---------- the person: from behind, no face; a warm coat, a scarf the wind plays with, an umbrella when it rains ---------- */
function drawMe(x, w, h, t, o) {   // x: 2d context, the figure stands on the bottom middle of a w × h space
  const H = h * .76, u = v => v * H, wind = o.wind, sw = Math.sin(t * (1.1 + wind * 2.1)) * .6 + Math.sin(t * (2.3 + wind * 3) + 1.3) * .4, br = Math.sin(t * 1.05) * .0035, lee = .006 + wind * .030 + sw * (.002 + wind * .010);
  const P = (px, py) => [u(px), -u(py)], C = o.c, gx = o.side > 0 ? 1 : -1;
  x.clearRect(0, 0, w, h); x.save(); x.translate(w * .5, h * .985); x.lineCap = x.lineJoin = 'round';
  const lit = (path, wd, a = 1) => { x.save(); path(); x.clip(); const g = x.createLinearGradient(gx * u(wd), 0, gx * u(wd * .1), 0); g.addColorStop(0, o.rim(.70 * o.glow * a)); g.addColorStop(.30, o.rim(.22 * o.glow * a)); g.addColorStop(1, o.rim(0)); x.fillStyle = g; x.fillRect(-u(.5), -u(1.1), u(1), u(1.2)); const d = x.createLinearGradient(-gx * u(wd), 0, gx * u(wd * .3), 0); d.addColorStop(0, 'rgb(0 0 0 / .30)'); d.addColorStop(1, 'rgb(0 0 0 / 0)'); x.fillStyle = d; x.fillRect(-u(.5), -u(1.1), u(1), u(1.2)); x.restore(); };
  // boots and trousers
  for (const s of [-1, 1]) {
    x.fillStyle = C.boot; x.beginPath(); x.moveTo(...P(s * .020, .075)); x.lineTo(...P(s * .078, .075)); x.quadraticCurveTo(...P(s * .092, .03), ...P(s * .094, .004)); x.lineTo(...P(s * .018, .004)); x.closePath(); x.fill();
    const leg = () => { x.beginPath(); x.moveTo(...P(s * .002, .50)); x.lineTo(...P(s * .098, .50)); x.bezierCurveTo(...P(s * .100, .34), ...P(s * .086, .20), ...P(s * .083, .062)); x.lineTo(...P(s * .021, .062)); x.bezierCurveTo(...P(s * .020, .22), ...P(s * .012, .32), ...P(s * .002, .42)); x.closePath(); }; leg(); x.fillStyle = C.leg; x.fill(); lit(leg, .1, .7); }
  // the coat: shoulders, waist, a hem the wind lifts a little
  const coat = () => { x.beginPath(); x.moveTo(...P(-.034, .838)); x.bezierCurveTo(...P(-.070, .832), ...P(-.108, .820 + br), ...P(-.120, .784 + br)); x.bezierCurveTo(...P(-.128, .70), ...P(-.106, .62), ...P(-.106, .56)); x.bezierCurveTo(...P(-.106, .49), ...P(-.122 + lee * .3, .42), ...P(-.128 + lee * .9, .345));
    x.quadraticCurveTo(...P(-.05 + lee, .328), ...P(lee, .336)); x.quadraticCurveTo(...P(.06 + lee, .330 + sw * .004), ...P(.128 + lee * 1.5, .350 + wind * .012)); x.bezierCurveTo(...P(.122 + lee * .5, .42), ...P(.106, .49), ...P(.106, .56)); x.bezierCurveTo(...P(.106, .62), ...P(.128, .70), ...P(.120, .784 + br)); x.bezierCurveTo(...P(.108, .820 + br), ...P(.070, .832), ...P(.034, .838)); x.closePath(); };
  coat(); x.fillStyle = C.coat; x.fill(); lit(coat, .130);
  x.strokeStyle = 'rgb(0 0 0 / .20)'; x.lineWidth = u(.005); x.beginPath(); x.moveTo(...P(0, .56)); x.quadraticCurveTo(...P(lee * .3, .44), ...P(lee, .338)); x.stroke(); x.beginPath(); x.moveTo(...P(-.104, .566)); x.quadraticCurveTo(...P(0, .552), ...P(.104, .566)); x.stroke();
  // arms: hands in the pockets; the right one holds the umbrella when it rains
  const arm = (s, up) => { const path = () => { x.beginPath(); x.moveTo(...P(s * .106, .770 + br)); if (up) x.bezierCurveTo(...P(s * .158, .70), ...P(s * .160, .60), ...P(s * .088, .640)); else x.bezierCurveTo(...P(s * .150, .70), ...P(s * .160, .60), ...P(s * .112, .520)); };
    x.strokeStyle = 'rgb(0 0 0 / .22)'; x.lineWidth = u(.060); path(); x.stroke(); x.strokeStyle = C.coat; x.lineWidth = u(.052); path(); x.stroke(); if (s === gx) { x.strokeStyle = o.rim(.42 * o.glow); x.lineWidth = u(.010); x.save(); x.translate(gx * u(.020), 0); path(); x.stroke(); x.restore(); } };
  arm(-1, false); if (o.umb < .02) arm(1, false);
  // the head: hair below, a knitted cap above, seen from behind
  const nod = sw * .0015; x.fillStyle = C.hair; x.beginPath(); x.moveTo(...P(-.050, .930)); x.bezierCurveTo(...P(-.056, .885), ...P(-.040, .850), ...P(-.026, .838)); x.lineTo(...P(.026, .838)); x.bezierCurveTo(...P(.040, .850), ...P(.056, .885), ...P(.050, .930)); x.closePath(); x.fill();
  x.fillStyle = C.skin; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(u(s * .0545), -u(.897), u(.0085), u(.0155), 0, 0, 7); x.fill(); }
  const cap = () => { x.beginPath(); x.moveTo(...P(-.0575 + nod, .912)); x.bezierCurveTo(...P(-.066 + nod, .965), ...P(-.040 + nod, 1.000), ...P(nod, 1.000)); x.bezierCurveTo(...P(.040 + nod, 1.000), ...P(.066 + nod, .965), ...P(.0575 + nod, .912)); x.quadraticCurveTo(...P(nod, .900), ...P(-.0575 + nod, .912)); x.closePath(); };
  cap(); x.fillStyle = C.cap; x.fill(); lit(cap, .062); x.strokeStyle = C.cap2; x.lineWidth = u(.020); x.beginPath(); x.moveTo(...P(-.052 + nod, .919)); x.quadraticCurveTo(...P(nod, .906), ...P(.052 + nod, .919)); x.stroke();
  // the scarf: once round the neck, and one end free in the wind
  const dir = 1, len = .20 + wind * .10, dr = .16 - wind * .13; x.fillStyle = C.scarf2; x.beginPath(); const n = 14, top = [], bot = [];
  for (let i = 0; i <= n; i++) { const k = i / n, wv = Math.sin(t * (3 + wind * 5) - k * 5.2) * (.006 + .026 * wind) * k + sw * .006 * k, px = .018 + dir * len * k * (.35 + wind * .75), py = .818 - dr * k * (.7 + .5 * k) + wv, wd = .021 + .006 * k; top.push([px, py + wd]); bot.push([px - .004, py - wd]); }
  x.moveTo(...P(...top[0])); top.slice(1).forEach(q => x.lineTo(...P(...q))); bot.reverse().forEach(q => x.lineTo(...P(...q))); x.closePath(); x.fill();
  const sc = () => { x.beginPath(); x.moveTo(...P(-.056, .846)); x.quadraticCurveTo(...P(0, .872), ...P(.056, .846)); x.quadraticCurveTo(...P(.074, .824), ...P(.054, .806)); x.quadraticCurveTo(...P(0, .784), ...P(-.054, .806)); x.quadraticCurveTo(...P(-.074, .824), ...P(-.056, .846)); x.closePath(); }; sc(); x.fillStyle = C.scarf; x.fill(); lit(sc, .070);
  x.strokeStyle = 'rgb(0 0 0 / .16)'; x.lineWidth = u(.005); x.beginPath(); x.moveTo(...P(-.052, .826)); x.quadraticCurveTo(...P(0, .806), ...P(.054, .828)); x.stroke();
  if (o.umb > .01) {   // the umbrella: it opens when the rain begins
    const k = o.umb, R = .05 + .285 * k, top = 1.235 - (1 - k) * .10, tl = .10 * wind - .03 + sw * .02; x.save(); x.translate(...P(.082, .640)); x.rotate(tl); const Q = (px, py) => [u(px), -u(py - .640)];
    x.strokeStyle = C.boot; x.lineWidth = u(.011); x.beginPath(); x.moveTo(...Q(0, .600)); x.lineTo(...Q(0, top)); x.stroke(); x.beginPath(); x.moveTo(...Q(0, .600)); x.quadraticCurveTo(...Q(.002, .575), ...Q(.018, .580)); x.stroke();
    const e = top - .155 - .02 * k, dome = () => { x.beginPath(); x.moveTo(...Q(-R, e)); x.bezierCurveTo(...Q(-R * .96, e + .10), ...Q(-R * .5, top - .012), ...Q(0, top - .012)); x.bezierCurveTo(...Q(R * .5, top - .012), ...Q(R * .96, e + .10), ...Q(R, e)); for (let i = 0; i < 5; i++) { const a = R - R * .4 * i, b = a - R * .4; x.quadraticCurveTo(...Q((a + b) / 2, e + .030), ...Q(b, e)); } x.closePath(); };
    dome(); x.fillStyle = C.scarf; x.fill(); lit(dome, R, .9); x.save(); dome(); x.clip(); x.strokeStyle = 'rgb(0 0 0 / .17)'; x.lineWidth = u(.0045); for (const v of [-.6, -.2, .2, .6]) { x.beginPath(); x.moveTo(...Q(0, top)); x.quadraticCurveTo(...Q(R * v * 1.15, top - .045), ...Q(R * v, e - .01)); x.stroke(); } x.restore(); x.restore(); arm(1, true);
  }
  // the grass in front of the boots
  x.fillStyle = o.grass; for (let i = 0; i < 30; i++) { const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, r3 = Math.abs(Math.sin(i * 78.233) * 12543.21) % 1, px = (i / 29 - .5) * .56, gh = .022 + .055 * r * (1 - Math.abs(px) * 1.4), ln = (.008 + .026 * wind) * (1 + sw) + (r3 - .5) * .026; x.beginPath(); x.moveTo(...P(px - .007, -.02)); x.quadraticCurveTo(...P(px + ln * .3, gh * .6), ...P(px + ln, gh)); x.quadraticCurveTo(...P(px + ln * .3 + .005, gh * .5), ...P(px + .007, -.02)); x.fill(); }
  x.restore();
}
/* ---------- start ---------- */
new MutationObserver(() => { if (on()) { hero(); aim(); go(); } if (document.body.dataset.screen === 'settings') setting(); }).observe(document.body, { attributes: true, attributeFilter: ['data-screen', 'class'] });
addEventListener('scroll', () => { if (!on() || inside || document.body.dataset.screen !== 'assistant') return; aim(); if (stillOnly() && !testing) { view = { ...goal }; paint(40); } }, { passive: true });
addEventListener('resize', () => { if (on()) { aim(); if (stillOnly()) go(); } });
document.addEventListener('visibilitychange', () => { Snd.level(); if (document.hidden) stop(); else { sync(); } });
calm.addEventListener?.('change', go); setInterval(() => { if (!document.hidden && on() && chosen() === 'auto') sync(); }, 60000);
window.JundSky = { W, IDS, now, chosen, on, wantsNight, byPrayer, sync, choose, enter, leave, inside: () => inside, sound: Snd, setting,
  // for pictures and tests: one still picture of a sky, and how light the drawing is
  still(id, v = {}) { if (!cv) make(); stop(); cur = to = target(id); wId = id; tt = 1; Object.assign(view, v); goal = { ...view }; inside = !!v.inside; flash = v.flash || 0; seed = v.seed || 3; bx = v.bx ?? .5; umb = cur.rain > .2 ? 1 : 0; paint(v.t ?? 40); flash = 0; return !dead; },
  look: () => ({ id: wId, view: { ...view }, dead, w: cv?.width, h: cv?.height }) };
arrive(); sync();
})();
