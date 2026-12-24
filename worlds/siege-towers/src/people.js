// People: one jointed body, posed in the vertex shader, copied thousands of times. And everything that flies or burns.
const PSHADE = {
  vs: `layout(location=0) in vec3 P;layout(location=1) in vec3 N;layout(location=2) in vec2 B;layout(location=3) in vec4 A;layout(location=4) in vec4 K;uniform mat4 uVP;uniform float uSize,uTime;out vec3 p;out vec3 n;flat out float c;flat out float kd;flat out float sd;
  void rx(inout vec3 v,inout vec3 m,vec3 o,float a){float s=sin(a),q=cos(a);mat2 R=mat2(q,s,-s,q);v-=o;v.yz=R*v.yz;v+=o;m.yz=R*m.yz;}
  void rz(inout vec3 v,inout vec3 m,vec3 o,float a){float s=sin(a),q=cos(a);mat2 R=mat2(q,s,-s,q);v-=o;v.xy=R*v.xy;v+=o;m.xy=R*m.xy;}
  void main(){vec3 v=P,m=N;float b=B.x,act=K.x,ph=K.y,k=K.z,s=K.w;c=B.y;kd=k;sd=s;float lean=.04,la=0.,ra=0.,aL=.1,aR=.1,bob=0.,roll=.12,fall=0.;
   bool def=k<1.5;bool torch=def||s<.17;
   if(act<.5){ph+=uTime*1.7;aR=-.35+.05*sin(ph);aL=torch?-1.15:-.5;lean=.03*sin(ph*.7);}
   else if(act<1.5){la=sin(ph)*.95;ra=-la;aR=-la*.7-.5;aL=torch?-1.5:.7*la-.5;lean=.26;bob=abs(cos(ph))*.09;}
   else if(act<2.5){float t=fract(ph*.16+s);float h=smoothstep(0.,.35,t)*(1.-smoothstep(.38,.55,t));aR=-.5-2.2*h;lean=.12+.35*smoothstep(.36,.5,t)*(1.-smoothstep(.6,.95,t));la=-.45;ra=.4;aL=-1.25;}
   else if(act<3.5){float t=.5+.5*sin(ph*.6+s*6.);lean=.35+.5*t;aR=aL=-.6-1.1*t;la=-.25;ra=.2;}
   else if(act<4.5){float t=sin(ph*.7);aR=-2.5-.45*t;aL=-2.5+.45*t;la=-.75+.55*t;ra=-.75-.55*t;lean=.16;}
   else{fall=clamp(ph*2.6,0.,1.);fall*=fall;aR=-1.2;aL=.9;la=.3;ra=-.2;roll=.5;}
   if(c>6.5&&c<7.5&&torch)v=vec3(0,1,0);                       // the defenders carry a torch where the others carry a shield
   if((c>7.5||(c>3.5&&c<4.5))&&!torch)v=vec3(0,1,0);
   if(c>4.5&&c<5.5){vec3 h=k<.5?vec3(.9,.7,.9):k<1.5?vec3(1.12,1.15,1.12):k<2.5?vec3(1.25,.62,1.25):k<3.5?vec3(1.4,1.,1.4):vec3(1.05,2.,.8);v=(v-vec3(0,1.68,0))*h+vec3(0,1.68,0);}
   if(b>1.5&&b<2.5)rx(v,m,vec3(-.11,.92,0),la);else if(b>2.5&&b<3.5)rx(v,m,vec3(.11,.92,0),ra);
   else if(b>3.5&&b<4.5){rx(v,m,vec3(-.27,1.42,0),aL);rz(v,m,vec3(-.27,1.42,0),-roll);}
   else if(b>4.5){if(c>1.5&&c<2.5&&s>.62){v.y=(v.y-.92)*1.+.92;v.z=(v.z-.1)*2.1+.1;}rx(v,m,vec3(.27,1.42,0),aR);rz(v,m,vec3(.27,1.42,0),roll);}
   if(b<1.5||b>3.5)rx(v,m,vec3(0,.95,0),lean);
   v.y+=bob;if(fall>0.){float w=fall*1.5*(s>.5?1.:-1.);rx(v,m,vec3(0,.1,0),w);}
   v*=uSize*(.93+.14*s);float a=A.w,q=cos(a),z=sin(a);mat2 R=mat2(q,-z,z,q);v.xz=R*v.xz;m.xz=R*m.xz;p=v+A.xyz;n=m;gl_Position=uVP*vec4(p,1);}`,
  fs: LIGHT + `in vec3 p;in vec3 n;flat in float c;flat in float kd;flat in float sd;out vec4 o;void main(){vec3 a;float g=.03;int k=int(kd+.5);vec3 e=vec3(0);
   if(c<.5){a=k==0?mix(vec3(.34,.24,.15),vec3(.24,.27,.30),sd):k==1?vec3(.52,.53,.56):k==2?mix(vec3(.30,.22,.14),vec3(.36,.30,.22),sd):k==3?mix(vec3(.42,.12,.08),vec3(.16,.22,.30),step(.55,sd)):mix(vec3(.55,.09,.07),vec3(.10,.17,.34),step(.7,sd));if(k==1)g=.8;}
   else if(c<1.5)a=vec3(.50,.32,.22);else if(c<2.5){a=vec3(.55,.56,.60);g=1.4;}else if(c<3.5)a=vec3(.26,.17,.10);else if(c<4.5||c>7.5){a=vec3(0);e=c>7.5?vec3(.5,.17,.05):(kd<1.5?vec3(2.2,.95,.24):vec3(3.4,.42,.09))*(1.2+.35*sin(uTime*19.+sd*40.));}
   else if(c<5.5){a=k==1?vec3(.60,.61,.65):k==0?vec3(.42,.40,.38):k==4?vec3(.86,.84,.78):k==3?vec3(.80,.76,.68):vec3(.62,.57,.48);if(k<2)g=.9;}
   else if(c<6.5)a=k==1?vec3(.40,.40,.43):k==4?vec3(.20,.20,.34):vec3(.20,.16,.12);else a=mix(vec3(.45,.10,.07),vec3(.50,.38,.12),step(.6,fract(sd*7.)));
   vec3 M=normalize(n),v=normalize(uEye-p);float rim=pow(1.-max(dot(M,v),0.),2.5)*(.35+.65*max(M.y,0.));e+=uSun*rim*(kd>1.5?.62:.2)*((c>4.5&&c<5.5)||(c>1.5&&c<2.5)?2.:1.);   // moonlight catches their edges
   o=vec4(haze(lit(p,M,a,g)+e,p),1);}`,
  puffVs: `layout(location=0) in vec2 q;layout(location=1) in vec4 A;layout(location=2) in vec4 D;layout(location=3) in vec4 C;uniform mat4 uVP;uniform vec3 uRight,uUp,uEye;out vec2 v;out vec3 p;flat out vec4 col;flat out float ty;flat out float sd;void main(){v=q;col=C;ty=D.w;sd=fract(A.x*3.7+D.x*11.);vec3 w;if(ty>2.5&&ty<3.5){vec3 d=D.xyz;float l=length(d);d/=max(l,.001);vec3 r=normalize(cross(d,A.xyz-uEye));w=A.xyz+d*q.y*A.w*7.+r*q.x*A.w;}else{float a=sd*6.28+D.y*.02;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));vec2 k=ty<.5||(ty>1.5&&ty<2.5)?R*q:q;w=A.xyz+(uRight*k.x+uUp*k.y)*A.w;}p=w;gl_Position=uVP*vec4(w,1);}`,
  puffFs: LIGHT + `in vec2 v;in vec3 p;flat in vec4 col;flat in float ty;flat in float sd;uniform vec3 uAir;out vec4 o;void main(){float d=dot(v,v);if(d>1.)discard;if(ty>.5&&ty<1.5){float f=pow(1.-d,3.);o=vec4(col.rgb*f*col.a,0);return;}if(ty>2.5&&ty<3.5){o=vec4(col.rgb*(1.-abs(v.x))*col.a,col.a*.6*(1.-abs(v.x)));return;}
   if(ty>3.5){vec2 u=v;u.x+=(vn(vec2(u.x*2.,u.y*2.-uTime*3.)+sd*20.)-.5)*.9*(u.y+1.)*.5;float w=.62*(1.-smoothstep(-.6,1.,u.y));float f=smoothstep(w,w*.2,abs(u.x))*smoothstep(-1.,-.6,u.y)*smoothstep(1.,.1,u.y+.5*vn(u*3.+sd*9.-vec2(0,uTime*4.)));float g=f*(.55+.75*vn(u*4.+sd*17.-vec2(0,uTime*5.)));o=vec4(mix(vec3(.75,.085,.006),vec3(2.1,.56,.06),g*g)*f*col.a*col.r,f*.9*col.a);return;}
   float t=fbm(v*2.3+sd*30.+vec2(0,-uTime*.12)),t2=fbm(v*2.3+sd*30.+vec2(.18,.22-uTime*.12));float a=smoothstep(.95,.0,d+1.5*(t-.42))*col.a;a*=.35+.65*smoothstep(.3,.62,t);vec3 N=normalize(vec3(v.x,1.,v.y));vec3 c=col.rgb*(uAir*(.75+2.4*(t-t2))+lamps(p,N,.9)*.6*(.8+2.*(t2-t))+uFlashC*.5*exp(-length(p-uFlash)*.02));o=vec4(haze(c,p)*a,a);}`,
};

function buildPeople(G) {
  const { mesh, program } = G, a = [], q = [];
  const box = (x0, x1, y0, y1, z0, z1, bone, col, tx = 1, tz = tx) => { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, P = (x, y, z) => { const t = y === y1; return [t ? mx + (x - mx) * tx : x, y, t ? mz + (z - mz) * tz : z]; };
    for (const f of [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]]) { const p = f.map((c) => P(...c)), n = V.norm(V.cross(V.sub(p[1], p[0]), V.sub(p[2], p[0]))), o = a.length / 8; for (const c of p) a.push(...c, ...n, bone, col); q.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  // Rounded parts: rings of [height, half width, half depth, middle x, middle z], with normals that run smoothly round.
  const tube = (rings, sides, bone, col, cap = true) => { const o = a.length / 8, m = rings.length; rings.forEach(([y, rx, rz, x = 0, z = 0], j) => { const p = rings[Math.max(0, j - 1)], q2 = rings[Math.min(m - 1, j + 1)], slope = (p[1] - q2[1]) / Math.max(.01, q2[0] - p[0]); for (let i = 0; i < sides; i++) { const w = (i + .5) / sides * 6.28318, c = Math.cos(w), s = Math.sin(w), n = V.norm([c * rz, slope * Math.min(rx, rz), s * rx]); a.push(x + c * rx, y, z + s * rz, ...n, bone, col); } }); for (let j = 0; j < m - 1; j++) for (let i = 0; i < sides; i++) { const k = o + j * sides + i, l = o + j * sides + (i + 1) % sides; q.push(k, k + sides, l, l, k + sides, l + sides); } if (cap) { const [y, , , x = 0, z = 0] = rings[m - 1], k = a.length / 8; a.push(x, y, z, 0, 1, 0, bone, col); for (let i = 0; i < sides; i++) q.push(o + (m - 1) * sides + (i + 1) % sides, o + (m - 1) * sides + i, k); } };
  tube([[.56, .25, .21], [.82, .2, .16], [1.0, .165, .125]], 7, 0, 0, false); tube([[.98, .17, .13], [1.28, .215, .15], [1.44, .2, .13], [1.52, .07, .07]], 7, 0, 0);       // coat, chest
  tube([[1.48, .055, .055], [1.56, .085, .095, 0, .01], [1.67, .095, .105, 0, .01], [1.75, .07, .08]], 6, 1, 1); tube([[1.66, .125, .13], [1.72, .13, .135], [1.82, .1, .1], [1.93, .012, .012]], 7, 1, 5); // head, hat
  for (const [x, b] of [[-.11, 2], [.11, 3]]) { tube([[.1, .05, .055, x], [.46, .07, .075, x], [.92, .095, .1, x]], 5, b, 6, false); box(x - .055, x + .055, 0, .11, -.07, .17, b, 3); }
  for (const [x, b] of [[-.27, 4], [.27, 5]]) { tube([[.86, .042, .042, x], [1.14, .055, .055, x], [1.42, .078, .08, x], [1.49, .03, .03, x]], 5, b, 0); box(x - .04, x + .04, .8, .88, -.04, .05, b, 1); }
  box(.255, .295, .835, .875, .02, 1.02, 5, 2, .7); box(.2, .35, .83, .88, .0, .05, 5, 3);                            // blade or spear, grip
  { const n = 10, z0 = .1, o = a.length / 8; a.push(-.36, .92, z0 + .09, 0, 0, 1, 4, 7); for (let i = 0; i < n; i++) { const w = i / n * 6.28318, c = Math.cos(w), s = Math.sin(w); a.push(-.36 + c * .3, .92 + s * .3, z0, c * .5, s * .5, .8, 4, 7); } for (let i = 0; i < n; i++) q.push(o, o + 1 + i, o + 1 + (i + 1) % n); } // round shield
  box(-.295, -.255, .825, .865, -.1, .72, 4, 8.2, 1);                                                                   // torch
  box(-.33, -.22, .83, .95, .68, .88, 4, 4, .7);
  const M = mesh(new Float32Array(a), [3, 3, 2], new Uint16Array(q), { max: 4200, sizes: [4, 4] });
  const quad = (max) => mesh(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), [2], new Uint16Array([0, 1, 2, 0, 2, 3]), { max, sizes: [4, 4, 4] });
  const lampq = mesh(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), [2], new Uint16Array([0, 1, 2, 0, 2, 3]), { max: 900, sizes: [4, 4] });
  // The host that waits its turn, in loose companies across the plain. It never moves, so it is sent to the card once.
  const host = mesh(new Float32Array(a), [3, 3, 2], new Uint16Array(q), { max: 1500, sizes: [4, 4] }); { const h = []; let r = 33; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647; for (let c = 0; c < 26; c++) { const s0 = -150 + c * 21 + rnd() * 8, far = Math.abs(s0 - 112), o0 = (far < 120 ? 150 : 96) + rnd() * 30, kind = 2 + (rnd() * 3 | 0), n = 30 + rnd() * 24; for (let i = 0; i < n && h.length < 1500 * 8; i++) { const s = s0 + (rnd() - .5) * 19, o = o0 + (rnd() - .5) * 20, p = LAND.spot(s, o), f = LAND.fr(s); h.push(p[0], LAND.along(s, o), p[1], Math.atan2(-f.ox, -f.oz) + (rnd() - .5) * .7, 0, rnd() * 40, kind, rnd()); } } host.put(new Float32Array(h), h.length / 8); }
  return { body: M, host, puffs: quad(2600), lampq, program: { body: program('body', PSHADE.vs, PSHADE.fs), puff: program('puff', PSHADE.puffVs, PSHADE.puffFs) } };
}

// Loose things: smoke, sparks, arrows, flames and stones in the air. Plain arrays, oldest replaced first.
function makeAir() {
  const N = 2200, p = new Float32Array(N * 12), life = new Float32Array(N), full = new Float32Array(N), grow = new Float32Array(N), fallv = new Float32Array(N), drag = new Float32Array(N), out = new Float32Array(N * 12), order = []; let at = 0;
  const rocks = []; let floor = () => 0;
  const add = (x, y, z, size, vx, vy, vz, type, r, g, b, al, l, gr = 0, gv = 0, dr = 0) => { const i = at; at = (at + 1) % N; p.set([x, y, z, size, vx, vy, vz, type, r, g, b, al], i * 12); life[i] = full[i] = l; grow[i] = gr; fallv[i] = gv; drag[i] = dr; };
  const step = (dt, wind) => { for (let i = 0; i < N; i++) if (life[i] > 0) { life[i] -= dt; const o = i * 12, k = Math.exp(-drag[i] * dt); p[o + 4] *= k; p[o + 5] = p[o + 5] * k - fallv[i] * dt; p[o + 6] *= k; const w = p[o + 7] < .5 ? 1 : 0; p[o] += (p[o + 4] + wind[0] * w) * dt; p[o + 1] += p[o + 5] * dt; p[o + 2] += (p[o + 6] + wind[1] * w) * dt; p[o + 3] += grow[i] * dt; }
    for (const r of rocks) if (!r.still) { r.v[1] -= 34 * dt; for (let k = 0; k < 3; k++) r.p[k] += r.v[k] * dt; r.a += r.w * dt; r.b += r.w * .7 * dt; const f = floor(r.p[0], r.p[2]) + r.z * .3; if (r.p[1] < f) { r.p[1] = f; r.v[0] *= .45; r.v[2] *= .45; r.v[1] = Math.abs(r.v[1]) * .28; r.w *= .4; if (r.v[1] < 1.5) r.still = true; } } };
  const pack = (eye) => { order.length = 0; for (let i = 0; i < N; i++) if (life[i] > 0) { const o = i * 12; order.push([(p[o] - eye[0]) ** 2 + (p[o + 1] - eye[1]) ** 2 + (p[o + 2] - eye[2]) ** 2, o, i]); } order.sort((a, b) => b[0] - a[0]); let k = 0; for (const [, o, i] of order) { const t = life[i] / full[i]; for (let j = 0; j < 12; j++) out[k + j] = p[o + j]; out[k + 11] *= p[o + 7] < .5 ? Math.min(1, t * 1.6) * Math.min(1, (1 - t) * 7 + .15) : Math.min(1, t * 2.5); k += 12; } return [out, order.length]; };
  return { add, step, pack, rocks, floor(f) { floor = f; } };
}
