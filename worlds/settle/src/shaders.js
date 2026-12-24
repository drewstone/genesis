/* How the ground, the water, the buildings and the light are painted. */
const GLSL = {};
GLSL.common = `
uniform vec3 uSun,uSunC,uSky,uGnd,uHaze,uEye; uniform float uStorm,uTime,uDusk; uniform vec2 uFog;
uniform sampler2DShadow uShadow; uniform mat4 uShadowM; uniform sampler2D uNoise;
const vec2 MAP=vec2(88.,66.);
float shade(vec3 p){ vec4 q=uShadowM*vec4(p,1.); vec3 s=q.xyz*.5+.5; if(any(lessThan(s,vec3(.002)))||any(greaterThan(s,vec3(.998)))) return 1.;
  const float e=.7/2048.; return (texture(uShadow,s+vec3(-e,-e,0))+texture(uShadow,s+vec3(e,-e,0))+texture(uShadow,s+vec3(-e,e,0))+texture(uShadow,s+vec3(e,e,0)))*.25; }
float cloud(vec2 p){ float a=texture(uNoise,p*.0052+uTime*vec2(.0016,.0005)).r*.62+texture(uNoise,p*.017+uTime*vec2(.0021,.0002)).r*.38; return smoothstep(.5,.68,a); }
vec3 lit(vec3 alb,vec3 n,vec3 p,float ao,float sh){ float nl=max(dot(n,uSun),0.); vec3 amb=mix(uGnd,uSky,n.y*.5+.5); return alb*(uSunC*nl*sh*(1.-.6*cloud(p.xz))+amb*ao); }
// from high up, morning mist lies over the edge of the survey, so the land never stops at a line
vec3 finish(vec3 c,vec3 p){ float d=length(p-uEye); float f=1.-exp(-max(0.,d-uFog.x)*uFog.y); c=mix(c,uHaze,f*.72);
  float e=min(min(p.x,88.-p.x),min(p.z,66.-p.z)), up=smoothstep(12.,34.,uEye.y); if(up>0.&&e<12.){ float n=texture(uNoise,p.xz*.011+uTime*.0006).r*.55+texture(uNoise,p.xz*.043-uTime*.0009).g*.45; float m=smoothstep(6.5,-1.,e+(n-.5)*13.)*mix(1.,.8,smoothstep(4.,44.,-e)); c=mix(c,mix(uHaze*vec3(.86,1.,.92),uSky*1.3,.35)*(.05+.40*n*n+.10*n),m*up*.86); }
  c*=.66; c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.); return pow(c,vec3(1./2.2)); }
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
`;
GLSL.terrainV = `
layout(location=0) in vec3 aP; uniform mat4 uVP; uniform sampler2D uH,uLight; uniform float uLevel; out vec3 vP;
void main(){ vec2 p=aP.xy*vec2(88.,66.); float h=textureLod(uH,aP.xy,0.).r; if(uLevel>.02){ float b=textureLod(uLight,aP.xy,1.).b; h+=clamp(uLevel-b*b*6.5,0.,3.)*.026; } vP=vec3(p.x,h-aP.z*1.6,p.y); gl_Position=uVP*vec4(vP,1.); }`;
GLSL.terrainF = GLSL.common + `
in vec3 vP; out vec4 o; uniform sampler2D uH,uLight,uWater,uFlow,uParcel,uState,uRoad; uniform float uLevel,uZoom; uniform vec3 uMark;
void main(){
  vec2 uv=vP.xz/MAP, px=vP.xz; float pix=length(fwidth(px));
  vec2 e=vec2(1./1100.,1./825.); float hx=texture(uH,uv+vec2(e.x,0)).r-texture(uH,uv-vec2(e.x,0)).r, hy=texture(uH,uv+vec2(0,e.y)).r-texture(uH,uv-vec2(0,e.y)).r;
  vec3 L=texture(uLight,uv).rgb; vec2 e2=e*.5; float cx=texture(uLight,uv+vec2(e2.x,0)).g-texture(uLight,uv-vec2(e2.x,0)).g, cy=texture(uLight,uv+vec2(0,e2.y)).g-texture(uLight,uv-vec2(0,e2.y)).g;
  vec3 n0=normalize(vec3(-hx,.16,-hy)); float steep=1.-n0.y;
  vec4 nz=texture(uNoise,px*.11), nf=texture(uNoise,px*.63), nb=texture(uNoise,px*.021), nd=texture(uNoise,px*2.3);
  float high=smoothstep(.02,.09,pix); vec3 n=normalize(vec3(-hx-cx*.9,mix(.16,.098,high),-hy-cy*.9));
  float rem=L.b*L.b*6.5, riv=texture(uWater,uv).b*127.5; float ao=mix(.35,1.,L.r*L.r)*(1.-clamp((.5-L.g)*1.1,0.,.45));
  // chalk downland, greener low down
  float low=smoothstep(3.2,.4,rem);
  vec3 dry=mix(vec3(.165,.195,.075),vec3(.30,.285,.135),smoothstep(.35,.72,nb.r*.6+nz.r*.4)), lush=mix(vec3(.072,.104,.038),vec3(.128,.153,.060),nz.r);
  vec3 c=mix(dry,lush,clamp(low+.32*smoothstep(.62,.4,nb.g)+.12,0.,1.)); c*=.82+.36*nf.r; c=mix(c,vec3(.62,.58,.45),smoothstep(.16,.42,steep+nf.g*.16-.07)*.55);
  // the farmed ground: each parcel is one furlong, ploughed in long curved strips
  ivec2 pt=ivec2(uv*vec2(1100.,825.)+(vec2(nd.r,nd.g)-.5)*2.4*(1.-smoothstep(.05,.12,pix))); vec2 id=texelFetch(uParcel,pt,0).rg*255.; int pid=int(id.x+.5)*256+int(id.y+.5); vec4 st=texelFetch(uState,ivec2(pid%40,pid/40),0); float kind=floor(st.r*8.+.5), edge=texture(uFlow,uv).b*63.;
  float a=st.a*3.14159; vec2 dir=vec2(cos(a),sin(a)); float s=dot(px,vec2(-dir.y,dir.x)), t=dot(px,dir); s+=sin(t*1.7+st.b*9.)*.09;
  float on=st.g*smoothstep(5.,11.,edge+nf.g*5.-2.5);
  if(kind==2.){ float w=.21, k=s/w, sid=floor(k), f=fract(k), r=h1(sid+st.b*91.), r2=h1(sid*1.7+st.b*37.);
    float big=h1(floor(st.b*255.)*.37); r=mix(r,big,.55); vec3 crop=r<.3?mix(vec3(.47,.33,.105),vec3(.57,.425,.165),r2):r<.52?mix(vec3(.31,.30,.10),vec3(.39,.35,.14),r2):r<.74?mix(vec3(.115,.19,.045),vec3(.17,.235,.065),r2):mix(vec3(.24,.155,.09),vec3(.33,.225,.14),r2);
    float near=1.-smoothstep(.04,.16,pix); crop*=1.-near*.34*smoothstep(.38,.5,abs(f-.5)); crop*=.86+.28*nd.r*near+.14*(1.-near); float fur=cos(f*6.2832*3.)*near*.22*(r>.74?1.6:.7); n=normalize(n+vec3(-dir.y,0.,dir.x)*fur);
    c=mix(c,crop,on*.94); c=mix(c,vec3(.095,.125,.04),st.g*(1.-smoothstep(4.,9.,edge+nf.g*4.))*.55); }
  else if(kind==3.){ float k=s/.16, f=fract(k); vec3 hay=mix(vec3(.082,.142,.036),vec3(.175,.21,.062),h1(floor(k*.5)*.7+st.b*50.)*.3+nz.g*.35+st.b*.35); hay=mix(hay,vec3(.12,.19,.16),smoothstep(.1,.03,abs(f-.5))*.3*(1.-smoothstep(.02,.07,pix))); c=mix(c,hay,on*.9); }
  else if(kind==1.){ c=mix(c,vec3(.05,.068,.022)*(.7+.6*nf.r),st.g*smoothstep(0.,4.,edge+nf.g*3.)*.92); }
  // what the last flood left: silt below, and a line of wrack at its highest
  float ghost=0.; if(uMark.y>.01){ float lb=textureLod(uLight,uv,2.6).b, mk=uMark.x-lb*lb*6.5+(nf.r-.5)*.12+(nz.g-.5)*.1; float wetd=smoothstep(-.04,.22,mk); c=mix(c,vec3(.25,.215,.145)*(.8+.4*nd.r),wetd*.5*uMark.y); c=mix(c,vec3(.62,.55,.38),(1.-smoothstep(.0,.13,abs(mk-.02)))*(.3+.7*smoothstep(.35,.7,nd.g))*uMark.y*.5); ghost=smoothstep(-.02,.06,mk)*uMark.z; ghost*=.72+.28*smoothstep(.45,.6,texture(uNoise,px*.9+uTime*vec2(.03,.012)).r); }
  if(pix<.012){ float k=1.-smoothstep(.003,.012,pix); vec4 g1=texture(uNoise,px*9.3), g2=texture(uNoise,px*vec2(23.,19.)); c*=1.+k*((g1.r-.5)*.5+(g2.g-.5)*.55); }   // close to, the ground has a grain
  // people's feet: old ways, made roads, the ground of a town
  vec4 rd=texture(uRoad,uv); vec3 chalk=mix(vec3(.42,.365,.26),vec3(.62,.56,.43),nf.r)*(.78+.32*nd.g);
  float town=smoothstep(.12,.62,rd.a+nf.g*.3-.15); c=mix(c,mix(vec3(.30,.235,.15),vec3(.43,.35,.235),nf.r)*(.85+.3*nd.r),town*.86);
  float old=smoothstep(.25,.75,rd.g+nf.g*.34-.17); c=mix(c,vec3(.52,.44,.29)*(.8+.4*nd.r),old*.78);
  float made=smoothstep(.3,.55,rd.r+nf.g*.2-.1), rut=smoothstep(.86,.96,rd.r); c=mix(c,vec3(.17,.16,.07),smoothstep(.02,.3,rd.r)*(1.-made)*.45); c=mix(c,chalk*(1.-.16*rut),made);
  float stone=smoothstep(.4,.6,rd.b); c=mix(c,mix(vec3(.40,.385,.34),vec3(.60,.575,.50),step(.5,fract(nd.b*7.))),stone*.85); n=normalize(n+vec3(0,1.,0)*made*.5);
  // chalk streams, and the flood over real low ground
  float up=step(.02,uLevel), deep=uLevel-rem+(nf.r-.5)*.16+(nd.g-.5)*.08, gd=fwidth(deep), bank=smoothstep(22.5,19.,riv), fl=smoothstep(.0,max(.12,gd*1.5),deep)*up, w=max(bank,fl), mud=smoothstep(.05,.7,uLevel);
  { float soak=smoothstep(-max(.5,gd*7.),0.,deep)*up*(1.-w); soak*=soak; c*=mix(vec3(1.),vec3(.40,.35,.30),soak); }
  float road=max(made,stone); w*=1.-road*smoothstep(1.2,.4,deep-stone*1.8)*(1.-bank);
  { float lip=smoothstep(24.5,22.4,riv+nf.r*2.-1.)*(1.-w), wetlip=smoothstep(22.6,21.2,riv)*(1.-w); c=mix(c,mix(vec3(.15,.115,.07),vec3(.24,.19,.12),nd.r),lip*.8*(1.-road)); c*=1.-.5*wetlip; n=normalize(n+vec3(0.,-.35,0.)*lip); }   // an earth bank, wet at its foot
  float sh=shade(vP+n0*.05);
  c*=1.-.42*(1.-w)*smoothstep(32.,21.,riv)*.45; vec3 col=lit(c*(1.-.28*uStorm),n,vP,ao,sh);
  if(w>.01){
    // the surface is carried along the river in two overlapping stretches, so it never smears
    vec2 fd=texture(uFlow,uv).rg*2.-1.; float fa=length(fd); fd/=max(fa,.05); float ph=fract(uTime*.31+nz.b*.7), p2=fract(ph+.5), mixw=abs(1.-2.*ph); vec2 side=vec2(-fd.y,fd.x), al=vec2(dot(px,side),dot(px,fd));
    vec2 q1=px-fd*(ph-.5)*.62, q2=px-fd*(p2-.5)*.62+3.7; float fine=1.-smoothstep(.02,.09,pix);
    vec2 r1=texture(uNoise,q1*1.7).rg+(texture(uNoise,q1*5.3).gb-.5)*fine*.9, r2=texture(uNoise,q2*1.7).rg+(texture(uNoise,q2*5.3).gb-.5)*fine*.9; vec2 rip=mix(r1,r2,mixw)-.5; rip+=(texture(uNoise,px*4.1-uTime*vec2(.05,.03)).br-.5)*.4;
    float glide=mix(texture(uNoise,vec2(al.x*3.1,(al.y-(ph-.5)*.62)*.55)).g,texture(uNoise,vec2(al.x*3.1+.4,(al.y-(p2-.5)*.62)*.55)).g,mixw);
    // in flood: threads of current drawn out along the way it runs, breaking round whatever stands in it
    float thread=0., wake=0., ring=0.; if(mud>.01){
      vec2 s1=px-fd*(ph-.5)*.5, s2=px-fd*(p2-.5)*.5+1.9; float a1=0., a2=0.; for(int i=0;i<5;i++){ vec2 k=fd*(float(i)-2.)*.075; a1+=texture(uNoise,(s1+k)*3.4).g; a2+=texture(uNoise,(s2+k)*3.4).g; } thread=mix(.5,mix(a1,a2,mixw)*.2,1.-smoothstep(.008,.035,pix)); glide=mix(.5,glide,bank);
      for(int i=1;i<5;i++){ float f=float(i); wake=max(wake,smoothstep(.80,.96,texture(uRoad,uv-fd*f*.085/MAP).a)*(1.15-f*.22)); } wake*=1.-smoothstep(.8,.96,rd.a)*.6;
      if(pix<.012&&uStorm>.1){ for(int i=0;i<2;i++){ vec2 g=px/(.052+float(i)*.027)+float(i)*7.3, ci=floor(g); float h=fract(sin(dot(ci,vec2(12.9898,78.233)))*43758.5453), t=fract(uTime*1.25+h); vec2 o2=(vec2(fract(h*57.3),fract(h*131.7))-.5)*.4; ring+=smoothstep(.09,.0,abs(length(fract(g)-.5-o2)-t*.32))*(1.-t); } ring*=uStorm*(1.-smoothstep(.005,.012,pix)); } }
    float chop=(.24+uStorm*.12)*(1.-.62*mud); vec3 wn=normalize(vec3(rip.x*chop+(thread-.5)*mud*.22,1.,rip.y*chop+(thread-.5)*mud*.22)), v=normalize(uEye-vP), rf=reflect(-v,wn); float fr=.055+.945*pow(1.-max(dot(v,wn),0.),4.);
    float weed=smoothstep(.5,.72,texture(uNoise,vec2(dot(px,fd)*.25,dot(px,vec2(-fd.y,fd.x))*1.6)).r); vec3 bed=mix(vec3(.10,.17,.13),vec3(.03,.10,.04),weed*.7); bed=mix(bed,vec3(.012,.062,.068),smoothstep(19.,5.,riv)*.85);
    vec3 silt=mix(vec3(.140,.094,.046),vec3(.072,.050,.026),smoothstep(0.,.9,deep))*(.86+.28*smoothstep(.36,.64,thread))*(1.+.55*smoothstep(.02,.08,pix)); bed=mix(bed,vec3(.20,.18,.105),smoothstep(15.5,20.5,riv)*.75*(1.-fl)); bed*=.82+.36*glide; bed=mix(bed,silt,max(mud*.94,uStorm*.35)); vec3 sky=mix(uHaze*1.05,uSky*1.35,clamp(rf.y*1.15,0.,1.)); float cl=smoothstep(.46,.66,texture(uNoise,vP.xz*.012+rf.xz/max(rf.y,.25)*.09+uTime*vec2(.0016,.0005)).r); sky=mix(sky,uSunC*.2+uSky*.6,cl*.34*(1.-uStorm)); sky*=mix(vec3(.8),vec3(.76,.64,.48)*(.92+.16*smoothstep(.34,.66,texture(uNoise,px*.23-fd*uTime*.004).g)),mud); fr=mix(fr,.05+.88*pow(1.-max(dot(v,wn),0.),3.),mud);
    vec3 wc=lit(bed,vec3(0,1,0),vP,1.,mix(sh,1.,.3))+sky*fr*1.15; wc+=uSunC*pow(max(dot(rf,uSun),0.),220.)*2.2*sh*(1.-uStorm); wc+=uSunC*pow(max(dot(rf,uSun),0.),18.)*.09*sh;
    float foam=smoothstep(.12,.0,abs(deep-.06))*up*(1.-bank)*.16*smoothstep(.5,.75,nd.r)+smoothstep(2.2,.0,abs(riv-20.2))*.14*nd.g*(1.-mud); foam+=mud*(smoothstep(.54,.68,thread)*(.05+1.3*wake)+wake*.09)+ring*.22;
    float thin=(1.-smoothstep(.0,.5,deep))*fl*(1.-bank); col=mix(col,wc+foam*(uSky+uSunC*.25)*vec3(1.,.93,.80),w*(1.-.5*thin)); }
  col=mix(col,vec3(.10,.34,.62)*(.6+.4*sh),ghost*.55*(1.-w)); o=vec4(finish(col,vP),1.);
}`;
GLSL.farV = `
layout(location=0) in vec3 aP; uniform mat4 uVP; uniform sampler2D uFar; out vec3 vP; out float vS;
void main(){ vec2 w=vec2(408.,386.); vec2 uv=aP.xy; vec2 p=uv*w-160.; float h=(textureLod(uFar,uv,0.).r*262.+10.-40.)*.026; vec2 q=clamp(p,vec2(0.),vec2(88.,66.)); float d=length(p-q); vS=d; vP=vec3(p.x,h-.35*(1.-smoothstep(0.,2.5,d)),p.y); gl_Position=uVP*vec4(vP,1.); }`;
GLSL.farF = GLSL.common + `
in vec3 vP; in float vS; out vec4 o; uniform sampler2D uFar;
void main(){ vec2 p=vP.xz; if(p.x>1.2&&p.y>1.2&&p.x<86.8&&p.y<64.8) discard; vec2 uv=(p+160.)/vec2(408.,386.), e=1./vec2(408.,386.); float hx=texture(uFar,uv+vec2(e.x,0)).r-texture(uFar,uv-vec2(e.x,0)).r, hy=texture(uFar,uv+vec2(0,e.y)).r-texture(uFar,uv-vec2(0,e.y)).r;
  vec3 n=normalize(vec3(-hx*6.8,2.,-hy*6.8)); vec4 a=texture(uNoise,p*.021), b=texture(uNoise,p*.11), f=texture(uNoise,p*.63); vec3 c=mix(vec3(.14,.19,.05),vec3(.33,.30,.125),smoothstep(.35,.7,a.r*.6+b.r*.4)); c*=.82+.36*f.r; { float wd=smoothstep(.55,.64,a.b*.62+b.g*.26+f.g*.12); c=mix(c,vec3(.085,.115,.038)*(.75+.5*f.g),wd*.5); }
  // beyond the survey the land falls quiet, so the eye stays in the valley
  c=mix(c,vec3(.150,.165,.075),.35*smoothstep(0.,14.,vS)); c*=mix(1.,.62,smoothstep(0.,26.,vS));
  vec3 col=lit(c,n,vP,.95,1.); o=vec4(finish(col,vP),1.); }`;
/* things that stand on the ground. iA: x, z, turn, size. iB: material tint, birth, kind of motion, extra */
GLSL.thingV = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aM; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC;
uniform mat4 uVP; uniform sampler2D uH,uState,uRoad,uLight; uniform float uTime,uNow,uLevel; uniform int uMode; out vec3 vP,vN,vM,vL; flat out vec4 vB; out float vY; flat out float vW;
void main(){ vec3 p=aP; float s=iA.w; vec2 at=iA.xz*0.+vec2(iA.x,iA.y); float a=iA.z;
  if(uMode==1){ vec4 st=texelFetch(uState,ivec2(int(iB.y)%40,int(iB.y)/40),0); float k=floor(st.r*8.+.5); if(iB.z>0.) s*=k==1.?st.g:0.; float t=textureLod(uRoad,at/vec2(88.,66.),0.).a+textureLod(uRoad,at/vec2(88.,66.),0.).r*1.3; s*=1.-smoothstep(.12,.3,t); p.xz+=sin(uTime*1.3+at.x*3.+at.y*2.)*p.y*.035*(1.+iC.x); }
  if(uMode==2){ float g=clamp((uNow-iB.y)/.5,0.,1.); float q=1.-pow(1.-g,3.)*cos(g*7.); p*=vec3(.7+.3*g,max(.001,q),.7+.3*g); if(iC.y>0.){ float d=clamp(iC.y,0.,1.); p.y*=1.-d; p.xz*=1.+d*.12; } }
  if(uMode==4&&aM.x>13.5&&aM.x<15.5){ float k=max(0.,.034-p.y); p.x+=sin(iC.x+(p.z>0.?0.:3.1416)+(aM.x<14.5&&p.x>0.?1.7:0.))*k*.62; }
  if(uMode==5) p.x+=sin(uTime*1.9+at.x*5.+at.y*3.)*p.y*.22;
  p*=s*vec3(iC.z>0.?iC.z:1.,1.,1.); float c=cos(a),sn=sin(a); vec3 w=vec3(p.x*c-p.z*sn,p.y,p.x*sn+p.z*c); vN=vec3(aN.x*c-aN.z*sn,aN.y,aN.x*sn+aN.z*c);
  float h=uMode==3?iC.w:textureLod(uH,at/vec2(88.,66.),0.).r; vW=-9.; if(uLevel>.02){ vec2 q=at/vec2(88.,66.); float b=textureLod(uLight,q,1.).b, l=clamp(uLevel-b*b*6.5,0.,3.)*.026; if(uMode==3) h+=clamp(uLevel-.3,0.,3.)*.026; else if(uMode==4){ vec4 r=textureLod(uRoad,q,0.); h+=l*smoothstep(.3,.55,max(r.r,r.b)); } else if(l>0.) vW=h+l; }   // the flood stands this high against it
  vP=vec3(at.x+w.x,h+w.y+iC.w*(uMode==3?0.:1.),at.y+w.z);
#ifdef MIRROR
  vP.y=2.*vW-vP.y; if(vW<-5.) vP=vec3(0.,-99.,0.);
#endif
 vM=aM; vL=aP; vB=iB; vY=p.y; gl_Position=uVP*vec4(vP,1.); }`;
GLSL.thingF = GLSL.common + `
in vec3 vP,vN,vM,vL; flat in vec4 vB; in float vY; flat in float vW; out vec4 o; uniform vec3 uTintA,uTintB; uniform float uGlow; uniform vec4 uPeek;
#ifdef MIRROR
uniform sampler2D uLight,uRoad; uniform float uLevel; uniform mat4 uVP;
#endif
float line(float x,float w,float px){ return 1.-smoothstep(w,w+px,abs(fract(x-.5)-.5)); }
void main(){ vec3 q=vP-uEye; float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453); bool leaves=int(vM.x+.5)==5; if(leaves&&length(q)<.35+.9*grain) discard;
  if(uPeek.w>0.){ vec3 a=uPeek.xyz-uEye; float t=dot(q,a)/dot(a,a); if(t<(leaves?.97:.9)){ float k=length(q-a*t)/((.12+.2*t)*(leaves?2.2:1.)); if(k<.75+.5*grain) discard; } }   // nothing may stand between you and whoever you are watching, and no wood may fill the lens
#ifdef MIRROR
  // the same thing upside down under the water it stands in, seen only where that water is really open to the eye
  if(vP.y>vW-.0004||vW<-5.) discard; float tw=(vW-uEye.y)/(vP.y-uEye.y); vec3 on=uEye+(vP-uEye)*tw; vec2 ou=on.xz/MAP; float ob=texture(uLight,ou).b, od=uLevel-ob*ob*6.5; vec4 orr=texture(uRoad,ou); if(od<.06||(max(orr.r,orr.b)>.45&&od<.8)) discard;
  float ol=length(on-uEye), under=vW-vP.y; vec4 oq=uVP*vec4(uEye+(on-uEye)*(1.-(.045-.03*clamp((length(vP-uEye)-ol)/2.,0.,1.))/ol),1.); gl_FragDepth=oq.z/oq.w*.5+.5;
#endif
  int m=int(vM.x+.5); vec2 u=vM.yz; float px=length(fwidth(u)); vec3 v=normalize(uEye-vP),n=normalize(vN); if(m!=5&&dot(n,v)<0.) n=-n; float r=vB.x; vec3 c=vec3(.5); float ao=.55+.45*smoothstep(0.,.12,vY), glow=0.; vec4 nz=texture(uNoise,vP.xz*1.7+vP.y*2.1), nf=texture(uNoise,u*3.1+r*7.);
  if(m==0){ vec3 pl=mix(vec3(.80,.72,.56),vec3(.66,.52,.36),smoothstep(.55,.95,h1(r*31.))); pl*=.86+.22*nf.r; float w=.011, k=1.-smoothstep(.03,.1,px); float b=max(line(u.x/.075,w/.075,px/.075),line(u.y/.095,w/.095,px/.095)); float q=fract(u.x/.15)*.15,d=abs(q-.075-(fract(u.y/.095)*.095-.045)*.8); b=max(b,(1.-smoothstep(.006,.006+px,d))*step(.5,h1(floor(u.x/.15)+r*9.))); c=mix(pl,vec3(.115,.075,.048),b*k*.92+(1.-k)*.22); vec2 g=abs(fract(u/vec2(.075,.095)+vec2(0.,.0))-.5); float win=step(g.x,.2)*step(g.y,.24)*step(.62,h1(floor(u.x/.075)*3.+floor(u.y/.095)*7.+r*53.)); c=mix(c,vec3(.05,.045,.04),win*k); glow=win*step(.25,h1(r*77.+floor(u.x/.075))); }
  else if(m==1){ c=mix(vec3(.44,.33,.165),vec3(.60,.48,.26),nf.r)*(.8+.35*h1(r*17.)); c*=.86+.2*texture(uNoise,vec2(u.x*9.,u.y*.8)).g; c=mix(c,vec3(.23,.25,.1),smoothstep(.62,.8,nf.g)*.35); }
  else if(m==2||m==9){ vec3 t=m==2?mix(vec3(.52,.175,.075),vec3(.66,.27,.115),h1(r*13.)):mix(vec3(.30,.31,.33),vec3(.42,.415,.40),h1(r*13.)); float k=1.-smoothstep(.008,.03,px); float row=u.y/.022; float off=mod(floor(row),2.)*.5; t*=1.-k*.32*smoothstep(.6,1.,fract(row)); t*=1.-k*.3*(h1(floor(u.x/.026+off)*3.1+floor(row)*17.)-.4); t*=.84+.3*nf.r; c=t; }
  else if(m==3||m==11){ c=mix(vec3(.60,.555,.44),vec3(.76,.71,.585),nf.r)*(.92+.16*nz.g); float k=1.-smoothstep(.01,.04,px); c*=1.-k*.13*max(line(u.y/.03,.08,px/.03),line(u.x/.055+mod(floor(u.y/.03),2.)*.5,.05,px/.055)); if(m==11){ vec2 q=vec2(fract(u.x/.085)-.5,u.y); float y=fract(u.y/.17); float a=.17*sqrt(clamp(1.-pow(max(0.,y-.55)/.33,2.),0.,1.)); float wi=step(abs(q.x),a)*step(.2,y)*step(y,.88)*(1.-smoothstep(.05,.14,px)); c=mix(c,vec3(.05,.06,.075),wi*.9); glow=wi*.8; } }
  else if(m==4){ c=mix(vec3(.23,.155,.09),vec3(.36,.26,.165),nf.r); c*=1.-.25*line(u.y/.02,.1,px/.02)*(1.-smoothstep(.01,.03,px)); }
  else if(m==5){ float k=texture(uNoise,vL.xy*3.+vL.z*2.3+r*5.).r, k2=texture(uNoise,vL.zy*7.+r).g; vec3 a=mix(vec3(.055,.10,.022),vec3(.15,.205,.045),k); a=mix(a,vec3(.21,.19,.05),step(.86,h1(r*41.))*.6); if(vB.w>1.5) a=mix(a,vec3(.2,.25,.15),.55); vec4 lf=texture(uNoise,vL.xy*13.+vL.zz*vec2(9.,11.)), lg=texture(uNoise,vL.zy*17.+vL.xx*vec2(7.,5.)); float leaf=(lf.r+lg.g)*.5; c=a*(.62+.75*smoothstep(.02,.3,vL.y))*(.75+.5*k2)*(.35+1.3*leaf); n=normalize(n+(vec3(k,k2,1.-k)-.5)*.9+(vec3(lf.r,lg.g,lf.b)-.5)*2.2); float rim=dot(normalize(vN),v); if(rim<.62&&leaf>.40+rim*.42) discard; float bl=pow(max(dot(-v,uSun),0.),3.); c*=1.+bl*.8; }
  else if(m==6){ c=vB.w>2.5?vec3(.62,.05,.035):vB.w>1.5?vec3(.95,.60,.09):vB.w>.5?uTintB:uTintA; if(vB.w<1.5) c*=.8+.3*nf.r+.25*(h1(r*9.)-.5); }
  else if(m==7) c=vec3(.40,.43,.45)*(.85+.25*nf.r)*(1.-.18*line(u.x/.05,.06,px/.05));
  else if(m==8) c=h1(r*3.)<.72?vec3(.78,.73,.62)*(.8+.3*nf.r):vec3(.27,.17,.1);
  else if(m==10) c=vec3(.075,.055,.042); else if(m==12) c=vec3(.60,.47,.24)*(.8+.4*nf.r); else if(m==13) c=vec3(.62,.41,.29);
  else if(m==14){ float q=h1(r*23.); c=(q<.4?vec3(.23,.115,.055):q<.65?vec3(.14,.08,.05):q<.85?vec3(.36,.22,.12):vec3(.46,.44,.41))*(.85+.3*nz.g); ao=.7+.3*smoothstep(0.,.05,vY); }
  else if(m==15) c=vec3(.17,.12,.085);
  else if(m==16){ float q=h1(r*61.); c=(q<.3?vec3(.38,.30,.20):q<.5?vec3(.16,.20,.30):q<.7?vec3(.20,.25,.12):q<.85?vec3(.40,.17,.09):vec3(.50,.44,.34))*(.85+.3*nz.r); ao=.75+.25*smoothstep(0.,.05,vY); }
  else if(m==18){ c=mix(vec3(.10,.14,.045),vec3(.36,.34,.15),vM.z)*(.75+.5*r); ao=.55+.45*vM.z; }
  else if(m==17){ float q=h1(r*7.3); c=mix(vec3(.07,.11,.025),vec3(.20,.24,.075),vM.z)*(.75+.5*r); if(vB.w>.5) c=mix(c,vec3(.55,.42,.15),.75); else if(q>.93&&vM.z>.55) c=q>.965?vec3(.75,.72,.62):vec3(.72,.55,.10); ao=.6+.4*vM.z; }
  float lap=0.; if(vW>-5.){ float d=vP.y-vW; c*=mix(vec3(.42,.37,.31),vec3(1.),smoothstep(.0,.034,d)); lap=(1.-smoothstep(.001,.007+.005*sin(uTime*3.+vP.x*60.+vP.z*47.),d))*(.35+.65*smoothstep(.35,.7,texture(uNoise,vP.xz*6.+uTime*vec2(.35,.22)).r)); }   // wet to a line, with the water breaking against it
  vec3 col=lit(c*(1.-.22*uStorm),n,vP,ao,shade(vP+n*.03)); col=mix(col,(uSky+uSunC*.25)*vec3(.62,.56,.46),lap*.75); if(m==5) col+=c*uSunC*.12*max(0.,dot(-v,uSun)); col+=glow*uDusk*uGlow*vec3(6.4,3.1,.85)*(.8+.2*sin(uTime*3.+r*40.)); o=vec4(finish(col,vP),1.);
#ifdef MIRROR
  float slope=1.-abs(uEye.y-vW)/ol, stir=texture(uNoise,on.xz*vec2(5.,5.)+uTime*vec2(.10,.07)).r*.6+texture(uNoise,on.xz*17.-uTime*vec2(.16,.21)).g*.4, ok=(.46+.40*slope*slope)*smoothstep(.30,.60,stir+.22-under*.55)*(1.-smoothstep(.15,.75,under)*.6)*smoothstep(.06,.22,od); o=vec4(o.rgb*vec3(.86,.80,.70)*ok,ok);
#endif
 }`;
for (const k of ['V', 'F']) GLSL['mirror' + k] = `#define MIRROR
` + GLSL['thing' + k];
GLSL.depthF = `out vec4 o; void main(){ o=vec4(1.); }`;
/* capsules painted into the road map: x0 y0 x1 y1, width, channel */
GLSL.roadV = `layout(location=0) in vec3 aP; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; out vec2 vQ; flat out vec4 vA; flat out vec4 vB;
void main(){ vec2 a=iA.xy,b=iA.zw,d=b-a; float l=length(d); d=l>1e-5?d/l:vec2(1,0); vec2 n=vec2(-d.y,d.x); vec2 q=mix(a-d*iB.x,b+d*iB.x,aP.x*.5+.5)+n*aP.y*iB.x; vQ=q; vA=iA; vB=iB; gl_Position=vec4(q/vec2(88.,66.)*2.-1.,0.,1.); }`;
GLSL.roadF = `in vec2 vQ; flat in vec4 vA; flat in vec4 vB; out vec4 o; void main(){ vec2 pa=vQ-vA.xy,ba=vA.zw-vA.xy; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.); float d=length(pa-ba*h)/vB.x; float k=(1.-smoothstep(.0,1.,d))*vB.z; k=mix(k,min(1.,k*1.6),.5); int c=int(vB.y+.5); o=vec4(c==0?k:0.,c==1?k:0.,c==2?k:0.,c==3?k:0.); }`;
/* ribbons lying on the ground: your hand's line, and the way the country would go */
GLSL.ribbonV = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aM; uniform mat4 uVP; out vec3 vM; out vec3 vC; out vec3 vP; void main(){ vP=aP; vM=aM; vC=aN; gl_Position=uVP*vec4(aP,1.); gl_Position.z-=.0025*gl_Position.w; }`;
GLSL.ribbonF = `in vec3 vM,vC,vP; out vec4 o; uniform float uTime; void main(){ float e=1.-smoothstep(.55,1.,abs(vM.y)); float k=vM.z; float a; if(k<.5) a=e*.95; else if(k<1.5) a=e*(.22+.62*smoothstep(.35,.0,abs(fract(vM.x*.55-uTime*1.1)-.5))); else if(k<2.5) a=e*.5*step(.5,fract(vM.x*2.4)); else a=e*smoothstep(.42,.5,abs(fract(vM.x*1.1-uTime*.8)-.5)+.2); o=vec4(vC*a,a*.85); }`;
GLSL.puffV = `layout(location=0) in vec3 aP; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; uniform mat4 uVP; uniform vec3 uRight,uUp; out vec2 vU; flat out vec4 vB; void main(){ vU=aP.xy; vB=iB; vec3 p=iA.xyz+(uRight*aP.x+uUp*aP.y)*iA.w; gl_Position=uVP*vec4(p,1.); }`;
GLSL.puffF = `in vec2 vU; flat in vec4 vB; out vec4 o; void main(){ float d=length(vU); if(vB.a>1.5){ float k=smoothstep(1.,.8,d), r=smoothstep(.55,.74,d); o=vec4(mix(vB.rgb,vec3(.09,.05,.02),r)*k,k); return; } float a=smoothstep(1.,.1,d)*vB.a; o=vec4(vB.rgb*a,a); }`;
GLSL.fullV = `layout(location=0) in vec3 aP; out vec2 vU; void main(){ vU=aP.xy*.5+.5; gl_Position=vec4(aP.xy,0.,1.); }`;
GLSL.blurF = `in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uD; void main(){ vec4 c=texture(uT,vU)*.227; c+=(texture(uT,vU+uD*1.385)+texture(uT,vU-uD*1.385))*.316; c+=(texture(uT,vU+uD*3.23)+texture(uT,vU-uD*3.23))*.0703; o=c; }`;
GLSL.postF = `in vec2 vU; out vec4 o; uniform sampler2D uT,uB,uNoise; uniform float uRain,uTime,uTilt,uAspect,uFade,uSick; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float drops(vec2 u,float s,float v){ u*=s; u.x+=u.y*.12; u.y+=uTime*v; vec2 i=floor(u*vec2(1.,.09)),f=fract(u*vec2(1.,.09)); float r=h(i); return smoothstep(.1,.0,abs(f.x-.2-r*.6))*smoothstep(.0,.3,f.y)*smoothstep(1.,.55,f.y)*step(.55,r); }
void main(){ vec3 c=texture(uT,vU).rgb,b=texture(uB,vU).rgb; float k=smoothstep(.27,.62,abs(vU.y-.47))*uTilt; c=mix(c,b,k); c+=pow(b,vec3(3.2))*.2; if(uRain>.01){ vec2 q=vU*vec2(uAspect,1.); float d=drops(q,70.,26.)*.5+drops(q+3.1,120.,38.)*.35; c=mix(c,vec3(.72,.77,.82),d*uRain*.5); }
 c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.38)*.965; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.14-.5*uSick); c=mix(c,c*vec3(.86,.95,.98),uSick); vec2 v=vU-.5; c*=1.-dot(v,v)*.62; c+=(h(vU*917.+fract(uTime))-.5)*.012; o=vec4(c*uFade,1.); }`;
