const RT = 32; // radius of the trunk, cm
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
uniform mat4 uVP,uSh;uniform vec3 uEye,uSun,uSunC,uSH[9];uniform float uTime,uAmb,uNight;uniform vec4 uHot[6];uniform vec4 uF[2];
`;
const LIGHT = `
uniform sampler2DShadow uShT;uniform sampler2D uEnv;
vec3 sh(vec3 n){return max(vec3(0.),uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*n.x*n.z+uSH[8]*(n.x*n.x-n.y*n.y))*uAmb*vec3(.74,.92,1.24);}
vec3 env(vec3 r,float ro){vec2 q=vec2(atan(r.x,r.z)/6.28318+.5,acos(clamp(r.y,-1.,1.))/3.14159);return textureLod(uEnv,q,ro*6.).rgb*uAmb;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float shadow(vec3 p,vec3 n,float s){vec4 q=uSh*vec4(p+n*.05,1.);vec3 c=q.xyz*.5+.5;if(any(greaterThan(abs(q.xyz),vec3(1.))))return 1.;c.z-=.0012;float a=hash(gl_FragCoord.xy)*6.283,t=0.;for(int i=0;i<6;i++){float r=sqrt((float(i)+.5)/6.)*s,w=a+float(i)*2.4;t+=texture(uShT,vec3(c.xy+vec2(cos(w),sin(w))*r,c.z));}return t/6.;}
vec3 hotLight(vec3 p,vec3 n){vec3 c=vec3(0.);for(int i=0;i<6;i++){vec4 h=uHot[i];if(h.w<=0.)continue;vec3 d=h.xyz-p;float l=dot(d,d);c+=vec3(1.,.30,.05)*h.w*max(.15,dot(n,d)/sqrt(l+.01))/(1.+l*.12);}return c;}
vec3 lit(vec3 alb,vec3 p,vec3 n,vec3 v,float ro,float f0,float ao,float shd){float nl=max(dot(n,uSun),0.);vec3 h=normalize(v+uSun);float nh=max(dot(n,h),0.),nv=max(dot(n,v),.02),a=ro*ro,a2=a*a,d=nh*nh*(a2-1.)+1.,D=a2/(3.14159*d*d),k=a*.5+.05,V=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));float F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.),Fe=f0+(max(1.-ro,f0)-f0)*pow(1.-nv,5.);vec3 r=reflect(-v,n);return alb*(sh(n)*ao+uSunC*nl*shd+hotLight(p,n))+uSunC*nl*shd*min(D*V*F,6.)+env(r,ro)*Fe*ao*ao;}
`;
const SH = {
  insectV: HEAD + `
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec4 aM;
layout(location=4)in vec4 i0;layout(location=5)in vec4 i1;layout(location=6)in vec4 i2;layout(location=7)in vec4 i3;layout(location=8)in vec4 i4;
uniform vec3 uHip[6],uPivG,uPivH,uPivJ,uPivA;uniform float uGround,uShell,uFur;uniform mat4 uM;
out vec3 vW,vN,vC,vL;out vec4 vM;out float vAO,vGlow,vSeed,vMine;
void rz(inout vec3 p,inout vec3 n,vec3 o,float a){float c=cos(a),s=sin(a);p-=o;p.xy=mat2(c,s,-s,c)*p.xy;p+=o;n.xy=mat2(c,s,-s,c)*n.xy;}
void ry(inout vec3 p,inout vec3 n,vec3 o,float a){float c=cos(a),s=sin(a);p-=o;p.xz=mat2(c,s,-s,c)*p.xz;p+=o;n.xz=mat2(c,s,-s,c)*n.xz;}
void rx(inout vec3 p,inout vec3 n,vec3 o,float a){float c=cos(a),s=sin(a);p-=o;p.yz=mat2(c,s,-s,c)*p.yz;p+=o;n.yz=mat2(c,s,-s,c)*n.yz;}
void main(){vec3 p=aP+(aN+vec3(-.35,0.,0.)*uShell)*max(uShell,0.)*uFur*aM.w,n=aN;float part=aM.x,al=aM.y,ph=i1.w,wk=i2.w,wing=i3.x,seed=i3.z,curl=i3.w,jaw=i4.x,flex=i4.y,look=i4.z;
 if(part>.5&&part<6.5){int k=int(part+.5)-1;vec3 o=uHip[k];float s=(k==0||k==3||k==4)?0.:3.14159,side=k%2==0?1.:-1.;float a=sin(ph+s),b=cos(ph+s);rz(p,n,o,a*.34*wk*side*-1.);p.z+=max(0.,b)*wk*al*(-uGround)*.45;float tw=sin(uTime*2.3+seed*40.+float(k)*2.)*.03;rz(p,n,o,tw);
   float fl=max(curl,wing*.55*(1.-step(.5,curl)));rx(p,n,o,-side*fl*(.5+al)*.95);p.xy=mix(p.xy,vec2(o.x*.6+p.x*.4,p.y*.55),fl*al*.8);}
 else if(part<7.5&&part>6.5){float a=flex*al*1.1+sin(uTime*5.+seed*30.)*.025*al+curl*al*.9;ry(p,n,uPivG,-a);rz(p,n,uPivG,flex*sin(uTime*9.+seed*9.)*.25*al);}
 else if(part>7.5&&part<12.5){if(part>8.5&&part<10.5){float s=part<9.5?1.:-1.;rz(p,n,vec3(uPivJ.x,s*uPivJ.y,uPivJ.z),s*(.12+jaw*.75));}
   if(part>10.5){float s=part<11.5?1.:-1.;vec3 o=vec3(uPivA.x,s*uPivA.y,uPivA.z);rz(p,n,o,s*.16*sin(uTime*3.1+seed*50.+s)+s*.1);ry(p,n,o,.16*sin(uTime*4.3+seed*20.+s*2.));}
   rz(p,n,uPivH,look*.45*sin(uTime*2.7+seed*8.)+.12*sin(uTime*1.3+seed*60.));ry(p,n,uPivH,.1*sin(uTime*1.9+seed*33.)-jaw*.2);}
 vec3 f=i1.xyz,u=i2.xyz,l=cross(u,f);p*=i0.w;vec3 g=vec3(p.xy,p.z-uGround*i0.w);vL=aP;vW=i0.xyz+f*g.x+l*g.y+u*g.z;vN=normalize(f*n.x+l*n.y+u*n.z);
 vC=aC;vM=aM;vAO=mix(.38,1.,clamp((aP.z-uGround)/(-uGround*1.35),0.,1.))*mix(.7,1.,clamp(n.z*.5+.6,0.,1.));vGlow=i3.y;vSeed=seed;vMine=i4.w;gl_Position=uM*vec4(vW,1.);}`,
  insectF: HEAD + LIGHT + `
in vec3 vW,vN,vC,vL;in vec4 vM;in float vAO,vGlow,vSeed,vMine;uniform float uBig;out vec4 o;
uniform float uShell,uDen;
void main(){vec3 n=normalize(vN),v=normalize(uEye-vW);float gl=vM.z,fz=vM.w,fur=0.,st=0.;if(uBig<.5&&uShell<.01&&fz<.97&&fz>.2){float a=ns(vec2(vL.y*52.+vL.z*31.,vL.x*13.)),b=ns(vec2(vL.z*52.-vL.y*23.,vL.x*13.+7.)),e=ns(vL.xy*110.+vL.z*60.);n=normalize(n+vec3(e-.6,a-.5,b-.5)*1.1);st=.3+1.5*a*b+.5*e*a;fur=.5;gl*=.2;}else if(uShell>=0.&&fz<.97&&fz>.15){vec3 q=vL*uDen,i=floor(q),f=fract(q)-.5;float r=hash(i.xy+i.z*17.3);if(uShell>0.&&(r<uShell*.9||length(f)>.72*(1.-uShell*.75)))discard;fur=1.;n=normalize(n+(vec3(hash(i.yz),r,hash(i.zx+3.))-.5)*(.5+.5*uShell));}
 if(uBig>.5&&fz<.5){vec2 q=vL.xy*46.+vL.z*31.;float b=ns(q),bx=ns(q+vec2(.6,0.)),by=ns(q+vec2(0.,.6));n=normalize(n+(vec3(b-bx,b-by,0.))*.22*(1.-gl*.55));}
 vec3 c=vC*mix(.72,1.2,vSeed)*mix(vec3(.62,.54,.46),vec3(1.),uBig);if(st>0.)c*=st*1.15;c*=1.+vMine*vec3(1.1,.72,.3);if(fur>.6){c=mix(c*.35,c*mix(.85,1.7,uBig)+vec3(.012,.0055,.0015)*fz,uShell);gl=.0;}float shd=shadow(vW,n,.0011);vec3 col=lit(c,vW,n,v,mix(.75,.2,gl),.045,vAO,shd);
 float rim=pow(1.-max(dot(n,v),0.),2.5);float back=max(0.,dot(-v,uSun)*.5+.6);col+=vMine*vec3(1.,.5,.12)*(.035+.16*rim)*vAO;col+=mix(.42,1.,uBig)*fz*rim*(vC*.9+vec3(.022,.013,.005))*(sh(n)*.8+uSunC*.55*back*mix(.35,1.,shd));
 if(fz>.95)col+=vC*uSunC*mix(.03,.16,uBig)*shd;
 if(uBig>.5&&uShell<.01){vec3 m=normalize(vN);float e=pow(1.-max(dot(m,v),0.),4.5),away=1.-shd*clamp(dot(m,uSun)*1.6+.3,0.,1.);col+=(vec3(.42,.46,.52)*e*.8+vC*.07)*away*mix(.4,1.,vAO);} // open sky on her edges, so she never sinks into the shaded bark
 float g=vGlow;if(g>.01){float w=vM.x<.5?1.:vM.x>6.5&&vM.x<7.5?.42*(1.-vM.y*.6):.15;vec3 e=mix(vec3(1.,.08,.008),vec3(1.,.24,.02),smoothstep(.25,.9,g));e=mix(e,vec3(1.,.62,.28),smoothstep(1.,1.25,g));float k=pow(max(dot(n,v),0.),1.4);k=mix(.18,1.,k)*(fur>.6?mix(1.1,.4,uShell):1.);k=mix(k,1.,smoothstep(1.,1.25,g)*.5);/* the heat comes from inside, so hairs and edges stay darker */col=mix(col,col*.6,g*w)+e*g*g*mix(g,1.,uBig)*w*k*mix(uBig>.5?2.2:1.9,6.,smoothstep(.9,1.25,g));}
 o=vec4(col,1.);}`,
  depthF: `#version 300 es
precision highp float;out vec4 o;void main(){o=vec4(1.);}`,
  trunkV: HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aU;uniform mat4 uM;out vec3 vW,vN;out vec3 vU;void main(){vW=aP;vN=aN;vU=aU;gl_Position=uM*vec4(aP,1.);}`,
  trunkF: HEAD + LIGHT + `
in vec3 vW,vN,vU;uniform sampler2D uAlb,uNor;uniform vec4 uMk[6];uniform vec4 uHole;out vec4 o;
void main(){vec2 uv=vU.xy/60.+.5;vec3 a=texture(uAlb,uv).rgb,t=texture(uNor,uv).rgb;vec2 nm=(t.rg*2.-1.)*1.5;vec3 N=normalize(vN),T=normalize(cross(vec3(0,1,0),N)),B=cross(N,T);vec3 n=normalize(N+T*nm.x+B*nm.y);
 float ao=t.b*t.b,dep=vU.z;float big=ns(vU.xy*.13+3.),mid=ns(vU.xy*.55),fine=ns(vU.xy*4.);
 float lum=dot(a,vec3(.3,.5,.2));a=mix(vec3(lum),a,.85)*mix(vec3(.62,.60,.62),vec3(.98,.86,.76),big);
 float moss=smoothstep(.52,.8,big*.55+mid*.35+(1.-t.b)*.35+clamp(-vU.x*.012-vU.y*.022,-.2,.3))*smoothstep(.2,.6,fine+.25);a=mix(a,mix(vec3(.021,.029,.012),vec3(.058,.070,.027),fine)*(.5+t.b*.6),moss*.85);
 float li=smoothstep(.74,.8,ns(vU.xy*.8+40.)*.6+ns(vU.xy*3.1+9.)*.4);a=mix(a,vec3(.38,.41,.34)*(.6+.5*fine),li*.6);
 vec2 h=(vU.xy-uHole.xy)/uHole.zw;float d=length(h);float pol=smoothstep(2.6,1.05,d+mid*.5);a=mix(a,a*vec3(.42,.27,.17),pol*.85);float ro=mix(mix(.88,.62,pol),.95,moss);
 float cave=smoothstep(-.2,-2.2,dep);a=mix(a,vec3(.05,.02,.008),cave);float occ=ao*mix(1.,.05,cave)*(1.-.5*smoothstep(1.5,.9,d));
 float comb=smoothstep(-4.6,-6.2,dep);if(comb>0.){vec2 x=vU.xy*2.1;vec2 s=vec2(1.,1.732),a1=mod(x,s)-s*.5,a2=mod(x-s*.5,s)-s*.5;vec2 g=dot(a1,a1)<dot(a2,a2)?a1:a2;g=abs(g);float e=max(dot(g,vec2(.5,.866)),g.x);float w=smoothstep(.36,.47,e);a=mix(a,mix(vec3(.012,.005,.002),vec3(.5,.24,.05),w),comb);occ=mix(occ,.16+.2*w,comb);n=normalize(mix(n,N,comb));}
 float wet=0.;for(int i=0;i<6;i++){vec4 m=uMk[i];if(m.w>0.){vec2 q=vU.xy-m.xy;q.y*=.7;float r=length(q)+ns(vU.xy*2.)*.9-.4;float k=smoothstep(1.7,.7,r)*m.w;wet=max(wet,k);}}a=mix(a,vec3(.42,.2,.015)*(.5+lum*2.),wet*.8);ro=mix(ro,.22,wet);
 vec3 v=normalize(uEye-vW);float sh_=shadow(vW,N,.0016);vec3 col=lit(a*.92,vW,n,v,ro,.035,occ,sh_*mix(1.,.0,cave)*smoothstep(.12,.5,t.b+.15));
 for(int i=0;i<2;i++){vec4 f=uF[i];if(f.z<=0.)continue;vec2 q=vU.xy-f.xy;float r=length(q),e=exp(-r*r/(5.+20.*f.z));float w=.5+.5*sin(r*2.6-uTime*9.+ns(vU.xy*.7+uTime)*3.);col+=a*vec3(1.,.55,.14)*e*(.9*f.z)*(.55+.45*w)*(.7+f.w);}
 col+=vec3(.9,.34,.05)*cave*.05*exp(dep*.35)*(1.+.3*sin(uTime*1.7));o=vec4(col,1.);}`,
  backV: `#version 300 es
out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,.99999,1.);}`,
  backF: HEAD + `in vec2 q;uniform sampler2D uTex;uniform vec4 uPar;uniform vec3 uTint;out vec4 o;void main(){vec2 p=(q-.5)*uPar.zw+.5+uPar.xy;vec3 c=texture(uTex,clamp(p,.002,.998)*vec2(1.,-1.)+vec2(0.,1.)).rgb;c=pow(c,vec3(2.2));float l=dot(c,vec3(.33));c*=.5+l*l*2.4;o=vec4(c*uTint,1.);}`,
  blobV: HEAD + `layout(location=0)in vec2 aQ;layout(location=4)in vec4 i0;layout(location=5)in vec4 i1;layout(location=6)in vec4 i2;layout(location=7)in vec4 i3;uniform vec2 uSz;out vec2 q;out float k;void main(){q=aQ;vec3 u=i2.xyz,f=i1.xyz,l=cross(u,f);k=1.-i3.w;vec3 p=i0.xyz+(f*aQ.x*uSz.x+l*aQ.y*uSz.y)*i0.w+u*.05;gl_Position=uVP*vec4(p,1.);gl_Position.z-=.0012*gl_Position.w;}`,
  blobF: HEAD + `in vec2 q;in float k;out vec4 o;void main(){float d=dot(q,q);float a=.62*k*smoothstep(1.,.1,d);o=vec4(vec3(1.-a),1.);}`,
  wingV: HEAD + `layout(location=0)in vec3 aQ;layout(location=4)in vec4 i0;layout(location=5)in vec4 i1;layout(location=6)in vec4 i2;layout(location=7)in vec4 i3;uniform vec3 uRoot;uniform vec2 uLen;uniform float uGround;out vec2 q;out vec3 vW,vN;out float vF,vS;
void main(){float s=aQ.z,x=aQ.x*uLen.x,y=(aQ.y-.42)*uLen.y,wg=i3.x;float fl=smoothstep(.5,.9,wg);float open=mix(.13,1.35,max(fl,wg*.8*(1.-fl)))+.05*sin(uTime*2.+i3.z*70.);float beat=fl*(.75*sin(uTime*61.+i3.z*90.+aQ.y*.5))+(1.-fl)*wg*.12*sin(uTime*140.+i3.z*40.)*aQ.x;
 float c=cos(open),n=sin(open);vec3 p=vec3(-x*c+y*n,x*n+y*c,0.);p.z=p.y*sin(beat)+aQ.x*.02*uLen.x+(1.-fl)*aQ.y*.03;p.y*=cos(beat);p.y*=s;vec3 g=(vec3(uRoot.x,uRoot.y*s,uRoot.z)+p)*i0.w;g.z-=uGround*i0.w;vec3 f=i1.xyz,u=i2.xyz,l=cross(u,f);vW=i0.xyz+f*g.x+l*g.y+u*g.z;vN=normalize(u*cos(beat)+l*s*sin(beat)+f*(aQ.y-.5)*.35);q=aQ.xy;vF=fl;vS=i3.z;gl_Position=uVP*vec4(vW,1.);}`,
  wingF: HEAD + LIGHT + `in vec2 q;in vec3 vW,vN;in float vF,vS;uniform float uBig;out vec4 o;
void main(){float x=q.x,y=q.y;float top=.42+.42*sin(pow(x,.62)*3.14159*.93)*(.55+.45*x),bot=.42-.44*sin(pow(x,.5)*3.14159*.97)*(1.-.55*smoothstep(.3,.75,x))*(1.-.25*smoothstep(.46,.5,x)*smoothstep(.56,.5,x));if(y>top||y<bot||x>.995)discard;
 float e=min(top-y,y-bot),w=.012+.01*(1.-x),v=smoothstep(w,.0,abs(top-y)-.012);float r=(y-bot)/(top-bot);for(int i=1;i<5;i++){float k=float(i)/5.+.06*sin(x*7.+float(i)*2.);v=max(v,smoothstep(w,0.,abs(r-k)*(top-bot))*smoothstep(1.,.55,x));}v=max(v,smoothstep(.016,0.,abs(fract(x*3.6+r*.35+.1)-.5)*.27)*step(.15,x)*step(x,.8)*.8);
 vec3 n=normalize(vN),V=normalize(uEye-vW);if(dot(n,V)<0.)n=-n;float nv=max(dot(n,V),0.),F=.05+.6*pow(1.-nv,4.);vec3 r_=reflect(-V,n);float s=shadow(vW,n,.001);float tr=max(0.,abs(dot(n,uSun)));vec3 film=.6+.4*cos(6.283*(vec3(0.,.33,.67)+nv*1.7+x*1.3+y*.8));
 vec3 mem=mix(vec3(.8,.78,.7),vec3(.62,.32,.09),uBig);float gl=max(dot(r_,uSun),0.),bee=1.-uBig;vec3 c=mem*(sh(n)*.35+uSunC*tr*s*mix(.4,.22,uBig))+env(r_,.15)*F*film*1.6+uSunC*(pow(gl,60.)*1.6+bee*pow(gl,16.)*.4)*s*mix(film,vec3(1.,.78,.46),bee*.7);float al=mix(.09,.42,uBig)+F*mix(.35,.5,uBig)+bee*s*(.05*tr+.3*pow(gl,16.));vec3 vc=mix(vec3(.12,.06,.03),vec3(.2,.07,.015),uBig)*(sh(n)*.8+uSunC*tr*s*.4);c=mix(c,vc,v*.8);al=mix(al,.85,v*.75);al*=mix(1.,mix(.42,.8,uBig),vF);o=vec4(c*al,al);}`,
  partV: HEAD + `layout(location=0)in vec2 aQ;layout(location=4)in vec4 i0;layout(location=5)in vec4 i1;layout(location=6)in vec4 i2;uniform vec3 uR,uU;out vec2 q;out vec4 c;flat out float k;void main(){q=aQ;c=i1;k=i2.x;float a=i2.y,s=sin(a),t=cos(a);vec2 r=mat2(t,s,-s,t)*(aQ*vec2(1.,k>1.5&&k<2.5?cos(i2.z):1.));vec3 p=i0.xyz+(uR*r.x+uU*r.y)*i0.w;gl_Position=uVP*vec4(p,1.);}`,
  partF: HEAD + `in vec2 q;in vec4 c;flat in float k;out vec4 o;void main(){float d=dot(q,q),a;if(k<.5){a=exp(-d*4.)*smoothstep(1.,.6,d);o=vec4(c.rgb*a*c.a,0.);}else if(k<1.5){a=exp(-d*2.6)*smoothstep(1.,.5,d)*c.a;o=vec4(c.rgb*a,a);}else if(k<2.5){float r=abs(q.y)/(1.001-q.x*q.x);a=smoothstep(.62,.5,r)*step(abs(q.x),.98);float v=smoothstep(.05,.0,abs(q.y))*.4;if(a<.02)discard;o=vec4(c.rgb*(1.-v)*(.75+.5*q.x)*a,a);}else{float r=length(q);a=smoothstep(.18,.0,abs(r-.8))*c.a;o=vec4(c.rgb*a,0.);}}`,
  downF: `#version 300 es
precision highp float;in vec2 q;uniform sampler2D uTex;uniform vec4 uT;out vec4 o;void main(){vec2 t=uT.xy;vec3 c=texture(uTex,q).rgb*4.+texture(uTex,q+t).rgb+texture(uTex,q-t).rgb+texture(uTex,q+vec2(t.x,-t.y)).rgb+texture(uTex,q+vec2(-t.x,t.y)).rgb;c/=8.;if(uT.z>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uT.z,uT.z*2.6,l);c=min(c,vec3(24.));}o=vec4(c,1.);}`,
  upF: `#version 300 es
precision highp float;in vec2 q;uniform sampler2D uTex;uniform vec4 uT;out vec4 o;void main(){vec2 t=uT.xy;vec3 c=texture(uTex,q).rgb*4.+(texture(uTex,q+vec2(t.x,0.)).rgb+texture(uTex,q-vec2(t.x,0.)).rgb+texture(uTex,q+vec2(0.,t.y)).rgb+texture(uTex,q-vec2(0.,t.y)).rgb)*2.+texture(uTex,q+t).rgb+texture(uTex,q-t).rgb+texture(uTex,q+vec2(t.x,-t.y)).rgb+texture(uTex,q+vec2(-t.x,t.y)).rgb;o=vec4(c/16.*uT.z,1.);}`,
  postF: `#version 300 es
precision highp float;in vec2 q;uniform sampler2D uTex,uBl;uniform vec4 uHs[6];uniform vec4 uP;uniform vec3 uShaft;uniform vec2 uSunS;uniform float uAlarm;out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 u=q;float as=uP.y;for(int i=0;i<6;i++){vec4 s=uHs[i];if(s.w<=0.)continue;vec2 d=(q-s.xy)*vec2(as,1.);float r=length(d-vec2(0.,s.z*.35))/(s.z*1.9);float k=smoothstep(1.,.1,r)*s.w;u+=k*.0011*vec2(sin(q.y*190.-uP.x*17.)+sin(q.y*83.-uP.x*11.+q.x*70.),cos(q.x*150.+uP.x*9.)*.5);}
 vec3 c=texture(uTex,u).rgb+texture(uBl,u).rgb*.085;vec2 sd=(q-uSunS)*vec2(as,1.);float an=atan(sd.y,sd.x);float ray=.55+.25*sin(an*19.+uP.x*.13)+.2*sin(an*43.-uP.x*.19);c+=uShaft*ray*exp(-dot(sd,sd)*.9);
 c*=uP.z;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.12);c=mix(c,c*c*(3.-2.*c),.28);vec2 v=(q-.5)*vec2(1.05,1.);c*=1.-dot(v,v)*.85;float al=uAlarm*smoothstep(.02,.34,dot(v,v));c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.,.2,.07)*.8,al*.68);c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.05,.95,.88),uP.w);c+=(h(q*917.+fract(uP.x))-.5)*.022;o=vec4(c,1.);}`
};
