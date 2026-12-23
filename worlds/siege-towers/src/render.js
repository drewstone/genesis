// Draws one moment of the night. Reads the rules' state, never changes it.
const STATE_GLSL = `vec4 st(float s){if(s<0.||s>uLen)return vec4(1,0,0,0);float x=clamp(s/uLen,0.,1.)*float(textureSize(uState,0).x)-.5;float i=floor(x);int m=textureSize(uState,0).x-1;return mix(texelFetch(uState,ivec2(clamp(int(i),0,m),0),0),texelFetch(uState,ivec2(clamp(int(i)+1,0,m),0),0),x-i);}`;
SHADERS.stoneVs = SHADERS.stoneVs.replace('float hh(float x)', STATE_GLSL + 'float hh(float x)').replace('texture(uState,vec2(s,.5)).r', 'st(K.x).r');
// Where the wall has gone there is a bank of rubble, and on it whatever the people have managed to pile up.
SHADERS.moundVs = `layout(location=0) in vec3 P;layout(location=1) in vec2 K;layout(location=2) in vec2 T;uniform mat4 uVP;uniform sampler2D uState;uniform float uLen;out vec3 p;out vec3 n;out vec2 k;${NOISE}${STATE_GLSL}
 float H(float s,float o){vec4 q=st(s);float open=1.-smoothstep(.45,.9,q.r);float r=(1.-q.r)*.19,f=q.g*.62;float e=o+2.;float h=max(r*exp(-e*e/70.),f*exp(-pow(abs(e)/5.2,3.)));
  float up=smoothstep(0.,.25,q.g),c=max(0.,o)/(4.+5.*q.g),out1=q.g*.95*exp(-c*c*1.6)*smoothstep(-3.,-1.,o);h=mix(out1,h,open);float on=max(open,up*smoothstep(-3.,-1.,o)*smoothstep(9.,6.,o)); // earth thrown up against a wall that still stands
  return ${WALL_H.toFixed(1)}*h+((vn(vec2(s,o)*.31)-.5)*2.6+(vn(vec2(s,o)*.9)-.5)*1.5)*on*exp(-e*e/90.)-.35*(1.-on);}
 void main(){float h=H(K.x,K.y),a=H(K.x+1.,K.y)-H(K.x-1.,K.y),b=H(K.x,K.y+1.)-H(K.x,K.y-1.);p=P+vec3(0,h,0);vec3 t=vec3(T.x,0,T.y),o=vec3(T.y,0,-T.x);n=normalize(vec3(0,2,0)-t*a-o*b);k=vec2(0,0);gl_Position=uVP*vec4(p,1);}`;

function makeView(canvas) {
  const G = GLX(canvas); if (!G) return null;
  const { gl, program, texture, target, shadow, scene, mesh, full, FULL } = G, W = buildWorld(G), P = buildPeople(G), A = makeAir(), LONG = 240, { L, NB, BIN } = LINE, state = texture(NB, 1, 'rgba32f', null, { linear: false }), sdat = new Float32Array(NB * 4);
  const lampT = target([texture(LAMPS, LAMPS), texture(LAMPS, LAMPS)]), SH = shadow(2048);
  const mound = (() => { const a = [], q = [], M = 23; for (let i = 0; i <= LONG / 2; i++) for (let j = 0; j < M; j++) { const s = i * 2, o = -13 + j, p = LAND.spot(s, o), f = LAND.fr(s); a.push(p[0], LAND.along(s, o), p[1], s, o, f.tx, f.tz); if (i < LONG / 2 && j < M - 1) { const k = i * M + j; q.push(k, k + 1, k + M, k + 1, k + M + 1, k + M); } } return mesh(new Float32Array(a), [3, 2, 2], new Uint32Array(q)); })();
  const pr = { ...W.program, ...P.program, mound: program('mound', SHADERS.moundVs, SHADERS.landFs) }, none = 'void main(){}';
  const dk = { stone: program('stone d', SHADERS.stoneVs, none), land: program('land d', SHADERS.landVs, none), prop: program('prop d', SHADERS.propVs, none), body: program('body d', PSHADE.vs, none), mound: program('mound d', SHADERS.moundVs, none) };
  const down = program('down', FULL, `in vec2 uv;uniform sampler2D uA;uniform vec2 uPx;uniform float uFirst;out vec4 o;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec3 s=texture(uA,uv+(vec2(float(i&1),float(i>>1))*2.-1.)*uPx).rgb;if(uFirst>.5){float l=max(s.r,max(s.g,s.b));s*=smoothstep(.55,1.6,l);s=min(s,vec3(9.));}c+=s;}o=vec4(c*.25,1);}`);
  const up = program('up', FULL, `in vec2 uv;uniform sampler2D uA;uniform vec2 uPx;out vec4 o;void main(){vec3 c=texture(uA,uv).rgb*4.;for(int i=0;i<4;i++){vec2 d=(vec2(float(i&1),float(i>>1))*2.-1.)*uPx;c+=texture(uA,uv+d).rgb*2.+texture(uA,uv+vec2(d.x,0.)*(i<2?1.4:0.)+vec2(0.,d.y)*(i<2?0.:1.4)).rgb;}o=vec4(c/16.,1);}`);
  const last = program('last', FULL, NOISE + `in vec2 uv;uniform sampler2D uA,uB;uniform float uTime,uDay,uEnd,uExp;uniform vec2 uRes;out vec4 o;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}void main(){vec3 c=texture(uA,uv).rgb+texture(uB,uv).rgb*.32;c*=uExp;vec2 q=uv-.5;c*=1.-dot(q,q)*.75;c=aces(c*1.05);float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*vec3(.93,.99,1.09),(1.-smoothstep(.0,.34,l))*.8*(1.-uDay*.6));c=mix(vec3(l),c,1.08-uEnd*.3);c=pow(c,vec3(1./2.2));c+=(h21(uv*uRes+fract(uTime)*91.)-.5)*.028;o=vec4(c,1);}`);

  // Ground heights on a table, because three thousand people ask every frame.
  const TS = 3, TO = 3, nS = 210, nO = 112, table = new Float32Array(nS * nO); for (let i = 0; i < nS; i++) for (let j = 0; j < nO; j++) table[i * nO + j] = LAND.along(-30 + i * TS, -72 + j * TO);
  const ground = (s, o) => { const u = Math.min(nS - 1.01, Math.max(0, (s + 30) / TS)), v = Math.min(nO - 1.01, Math.max(0, (o + 72) / TO)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = i * nO + j; return (table[k] * (1 - a) + table[k + nO] * a) * (1 - b) + (table[k + 1] * (1 - a) + table[k + nO + 1] * a) * b; };
  const lerpBin = (arr, s) => { if (s < 0 || s > L) return 1; const x = Math.min(NB - 1.001, Math.max(0, s / BIN - .5)), i = x | 0; return arr[i] + (arr[i + 1] - arr[i]) * (x - i); };
  const bank = (g, s, o) => { if (s < 0 || s > L) return 0; const w = lerpBin(g.wall, s), f = lerpBin(g.fill, s), open = 1 - smooth(.45, .9, w), e = o + 2, c = Math.max(0, o) / (4 + 5 * f); return WALL_H * (open * Math.max((1 - w) * .19 * Math.exp(-e * e / 70), f * .62 * Math.exp(-Math.pow(Math.abs(e) / 5.2, 3))) + (1 - open) * f * .95 * Math.exp(-c * c * 1.6) * smooth(-3, -1, o)); }; // the same shape as the shader above
  const stand = (S, a) => ground(a.s, a.o) + Math.max(bank(S, a.s, a.o), a.on * (a.add ? WALL_H + a.add : lerpBin(S.wall, a.s) * WALL_H));

  const fit = { w: 0, h: 0, scale: 1, sc: null, mips: [] };
  const size = (scale) => { const w = Math.max(320, Math.round(canvas.clientWidth * scale)), h = Math.max(200, Math.round(canvas.clientHeight * scale)); if (w === fit.w && h === fit.h) return; fit.w = canvas.width = w; fit.h = canvas.height = h; fit.sc && fit.sc.free(); fit.mips.forEach((m) => m.free()); fit.sc = scene(w, h, Math.min(4, gl.getParameter(gl.MAX_SAMPLES))); fit.mips = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 8 && b > 8; i++) { fit.mips.push(target([texture(a, b)])); a >>= 1; b >>= 1; } };

  const cam = { s: L * .43, eye: [0, 0, 0], at: [0, 0, 0], vp: null, inv: null, shake: 0, inset: 0, fov: .56, pose: null, go: [0, 0, 0, 0, 0, 0, 0] };
  const invert = (m) => { const a = Array.from(m), n = 4, o = Array.from({ length: 16 }, (_, i) => +(i % 5 === 0)); for (let c = 0; c < n; c++) { let p = c; for (let r = c; r < n; r++) if (Math.abs(a[c * 4 + r]) > Math.abs(a[c * 4 + p])) p = r; for (let k = 0; k < n; k++) { [a[k * 4 + c], a[k * 4 + p]] = [a[k * 4 + p], a[k * 4 + c]]; [o[k * 4 + c], o[k * 4 + p]] = [o[k * 4 + p], o[k * 4 + c]]; } const d = a[c * 4 + c]; for (let k = 0; k < n; k++) { a[k * 4 + c] /= d; o[k * 4 + c] /= d; } for (let r = 0; r < n; r++) if (r !== c) { const f = a[c * 4 + r]; for (let k = 0; k < n; k++) { a[k * 4 + r] -= f * a[k * 4 + c]; o[k * 4 + r] -= f * o[k * 4 + c]; } } } return new Float32Array(o); };
  // While you plan, all seven stretches are on screen, whatever the shape of the frame (found by making/camera.cjs).
  //            aspect turn back  up   look slide
  const SHOTS = [[.56, 0, 720, 215, 4, 0], [.72, 0, 560, 160, 4, 0], [1.07, 0, 392, 106, 5, 0], [1.45, 0, 290, 78, 5, 0], [1.85, 0, 232, 62, 5, 0]]; // straight on, so a crowd stands right in front of the stretch it is coming for
  const shot = (asp) => { let i = 0; while (i < SHOTS.length - 2 && asp > SHOTS[i + 1][0]) i++; const a = SHOTS[i], b = SHOTS[i + 1], k = Math.min(1, Math.max(0, (asp - a[0]) / (b[0] - a[0]))); return a.map((x, q) => x + (b[q] - x) * k); };
  // A view is seven numbers: where the eye is, what it looks at and how wide it sees. The bottom `inset` of the page is under the tray, so the view is fitted to what is left above it.
  const shape = () => fit.w / (fit.h * (1 - cam.inset)), facing = (s, turn) => { const f = LAND.fr(s); return [-f.ox * Math.cos(turn) + f.tx * Math.sin(turn), -f.oz * Math.cos(turn) + f.tz * Math.sin(turn)]; };
  const whole = () => { const asp = shape(), [, turn, back, high, look, slide] = shot(asp), far = Math.max(1, .56 / asp), mid = L / 2 + slide, c = LAND.spot(mid, -2), y = ground(mid, -2), [dx, dz] = facing(mid, turn); return [c[0] - dx * back * far, y + 6 + (high - 6) * far, c[1] - dz * back * far, c[0], y + look, c[1], .56]; };
  // In a fight: from low down and to one side, as near as it can get with every one of `places` still in the picture. For a fixed direction that distance has an exact answer.
  const beside = (places, turn, down, fov, near = 0) => { const mid = (Math.min(...places) + Math.max(...places)) / 2, [dx, dz] = facing(mid, turn), z = V.norm([-dx * Math.cos(down), Math.sin(down), -dz * Math.cos(down)]), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x), ty = Math.tan(fov / 2), tx = ty * shape() * .95, up = ty * .70, low = ty * .80, m = [-1e9, -1e9, -1e9, -1e9];
    for (const s of places) for (const [a, o, h] of [[-17, 15, 0], [17, 15, 0], [-17, -2, WALL_H + 7], [17, -2, WALL_H + 7]]) { const q = LAND.spot(s + a, o), p = [q[0], ground(s + a, o) + h, q[1]], X = V.dot(p, x), Y = V.dot(p, y), Z = V.dot(p, z); m[0] = Math.max(m[0], X + tx * Z); m[1] = Math.max(m[1], -X + tx * Z); m[2] = Math.max(m[2], Y + up * Z); m[3] = Math.max(m[3], -Y + low * Z); }
    const c = LAND.spot(mid, 0), q0 = [c[0], ground(mid, 0), c[1]], D = Math.max((m[0] + m[1]) / (2 * tx), (m[2] + m[3]) / (up + low), V.dot(q0, z) + near), ex = (m[0] - m[1]) / 2, ey = (m[2] - up * D) * .4 + (low * D - m[3]) * .6, eye = [0, 1, 2].map((q) => x[q] * ex + y[q] * ey + z[q] * D); return [...eye, ...V.add(eye, z, V.dot(q0, z) - D), fov]; };
  // The view leans towards where it is wanted, and never jumps.
  const lean = (want, dt, w = 1.5) => { if (!cam.pose) { cam.pose = want.slice(); return; } for (let i = 0; i < 7; i++) { cam.go[i] += ((want[i] - cam.pose[i]) * w * w - 2 * w * cam.go[i]) * dt; cam.pose[i] += cam.go[i] * dt; } };
  const aim = (t) => { if (!cam.pose) cam.pose = whole(); const p = cam.pose, k = cam.shake, j = (q) => (Math.sin(t * 61 + q * 9) + Math.sin(t * 37 + q * 5)) * k, a = 1 - cam.inset, b = cam.inset; cam.eye = [p[0] + j(4), p[1] + j(5), p[2] + j(6)]; cam.at = [p[3] + j(1) * .4, p[4] + j(2) * .4, p[5] + j(3) * .4];
    cam.view = M4.look(cam.eye, cam.at); cam.fov = p[6]; const m = M4.mul(M4.persp(cam.fov, shape(), 4, 9000), cam.view); for (let c = 0; c < 16; c += 4) m[c + 1] = a * m[c + 1] + b * m[c + 3]; cam.vp = m; cam.inv = invert(m); };
  // Where a place on the ground is on the screen: -1 to 1 across and up.
  const see = (s, o, h = 0) => { const p = LAND.spot(s, o); return M4.to(cam.vp, [p[0], ground(s, o) + h, p[1]]); };

  const inst = new Float32Array(4200 * 8), lampd = new Float32Array(900 * 8); let nLamp = 0;
  const lamp = (x, y, z, R, r, g, b, i) => { if (nLamp >= 900) return; lampd.set([x, y, z, R, r, g, b, i], nLamp++ * 8); };
  function people(S, t) {
    let n = 0; const yawOut = (s) => { const f = LAND.fr(s); return Math.atan2(f.ox, f.oz); }, put = (x, y, z, a, act, ph, k, s) => { inst.set([x, y, z, a, act, ph, k, s], n++ * 8); };
    for (const a of S.actors) { if (n > 3400) break;
      const p = LAND.spot(a.s, a.o), y = stand(S, a), dx = p[0] - (a.px ?? p[0]), dz = p[1] - (a.pz ?? p[1]); a.px = p[0]; a.pz = p[1]; a.y = y;
      const want = a.go && dx * dx + dz * dz > 1e-5 ? Math.atan2(dx, dz) : yawOut(a.s) + a.face + (a.sd - .5) * .7; a.yaw = a.yaw === undefined ? want : a.yaw + Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)) * .25;
      put(p[0], y, p[1], a.yaw, a.go ? 1 : a.act, a.ph, a.kind, a.sd); const fl = .8 + .2 * Math.sin(t * 11 + a.sd * 90) * Math.sin(t * 7.3 + a.sd * 40);
      if (a.torch) a.red ? lamp(p[0], y + 4.6, p[1], 17, 1, .16, .04, .5 * fl) : lamp(p[0], y + 4.6, p[1], 25, 1, .47, .16, (a.kind ? .12 : .2) * fl); }
    for (const a of S.fallen) { const age = t - a.born; if (age > 60 || n > 4190 || a.px === undefined) continue; const floor = ground(a.s, a.o) + bank(S, a.s, a.o), high = lerpBin(S.wall, a.s) * WALL_H + ground(a.s, a.o), rest = a.o < .4 && a.on > .6 ? high : floor, y = Math.max(rest, a.y - 17 * age * age); put(a.px, y + .25 - Math.max(0, age - 48) * .12, a.pz, a.yaw, 5, age, a.kind, a.sd); } // the fallen lie where they fell for a while; those on a ladder drop
    P.body.put(inst, n);
    const ld = []; for (const [s, o, lean] of S.ladders.slice(0, 88)) { const p = LAND.spot(s, o), b = ground(s, lean ? o : 4) + (lean < -1 ? 3.6 : 0), f = LAND.fr(s); ld.push(p[0], b, p[1], Math.atan2(f.ox, f.oz), 1.7, WALL_H + 1.4, 1.7, lean || -.22, .44, .31, .18, 0); } W.props.ladder.put(new Float32Array(ld), ld.length / 12);
    return n;
  }

  // What lies about: rubble from shots, the barrels and stakes of the stopgap, the guns, their crews' tents.
  const litter = []; { let q = 5; const rnd = () => (q = q * 48271 % 2147483647) / 2147483647; for (let i = 0; i < 620; i++) litter.push([rnd() * L, rnd(), rnd(), rnd()]); }
  function clutter(g) {
    const R = [], B = [], K = []; const rock = (x, y, z, k, a, b, c) => R.push(x, y, z, a, k, k * .8, k * 1.1, b, .40 * c, .37 * c, .31 * c, 0);
    for (const [s, a, b, c] of litter) { const w = lerpBin(g.wall, s), fl = lerpBin(g.fill, s); if (w < .8 && b > w) { const o = -2 + (a - .42) * 21, p = LAND.spot(s, o); rock(p[0], ground(s, o) + bank(g, s, o) + .2, p[1], .5 + c * c * 2.3, a * 9, b * 9, .7 + .5 * c); }
      if (fl > .1 + c * .75) { const o = w < .7 ? -2 + (a - .5) * 3.2 : .8 + a * 3.4, p = LAND.spot(s, o), y = ground(s, o) + bank(g, s, o); if (b < .6) B.push(p[0], y - .3, p[1], a * 9, 1.9, 1.9, 1.9, 0, .30, .19, .10, 0); else K.push(p[0], y - 1, p[1], a * 9, 1.5, 4.6 + c * 2, 1.5, (a - .5) * .5, .24, .17, .1, 0); } }
    for (const r of A.rocks) rock(...r.p, r.z, r.a, r.b, .9);
    W.props.rock.put(new Float32Array(R), Math.min(1700, R.length / 12)); W.props.barrel.put(new Float32Array(B), Math.min(700, B.length / 12)); W.props.stake.put(new Float32Array(K), Math.min(500, K.length / 12));
  }
  // The great gun on the plain; the small ones on top of the wall, or on the earth if that is higher.
  const gunAt = (S, q) => { const p = LAND.spot(q.s, q.o); return [p[0], ground(q.s, q.o) + (q.big ? 0 : Math.max(lerpBin(S.wall, q.s) * WALL_H, bank(S, q.s, q.o))), p[1]]; };
  const yard = (S, t) => { // guns, pots of fire, and the banners that mark crossbows
    const gd = [], fd = []; for (const q of S.guns) { const p = gunAt(S, q), f = LAND.fr(q.s), a = q.big ? LAND.spot(q.aim, -2) : [p[0] + f.ox + f.tx * q.turn, p[2] + f.oz + f.tz * q.turn], k = q.big ? 3.3 : 1.6; if (!q.big) lamp(p[0] + f.ox * 3, p[1] + 5, p[2] + f.oz * 3, 14, 1, .55, .22, .5); gd.push(p[0], p[1], p[2], Math.atan2(a[0] - p[0], a[1] - p[2]), k, k, k * (q.big ? 1.15 : .95), 0, ...(q.big ? [.30, .21, .10] : [.50, .36, .17]), 0); if (q.big) lamp(p[0], p[1] + 7, p[2], 30, 1, .40, .12, .55 + Math.max(0, S.load) * .9 * (.8 + .2 * Math.sin(t * 23))); }
    for (const j of S.flags) { const p = LAND.spot(j * LINE.W, .5), f = LAND.fr(j * LINE.W), y = ground(j * LINE.W, .5) + WALL_H + 5.5; fd.push(p[0], y, p[1], Math.atan2(f.ox, f.oz) + Math.sin(t * 1.3 + j) * .16, 1.5, 1.15, 1.5, 0, .80, .15, .09, 0); lamp(p[0] + f.ox * 4, y + 8, p[1] + f.oz * 4, 24, 1, .62, .28, .8); }
    for (const i of S.pots) { const s = midOf(i) + 9.5, p = LAND.spot(s, .6), y = ground(s, .6) + Math.max(lerpBin(S.wall, s) * WALL_H, bank(S, s, .6)); lamp(p[0], y + 5, p[1], 26, 1, .42, .1, .9 + .2 * Math.sin(t * 17 + i)); }
    W.props.gun.put(new Float32Array(gd), S.guns.length); W.props.flag.put(new Float32Array(fd), S.flags.length);
  };
  { const T = []; let q = 17; const rnd = () => (q = q * 48271 % 2147483647) / 2147483647; for (let i = 0; i < 130; i++) { const s = -300 + rnd() * 1200, o = 150 + rnd() * 90, p = LAND.spot(s, o), k = 3 + rnd() * 3; if (Math.abs(s - L / 2) < 170) continue; T.push(p[0], LAND.along(s, o) - .3, p[1], rnd() * 6, k, k * 1.3, k, 0, .5, .44, .34, 0); } W.props.tent.put(new Float32Array(T), T.length / 12); }

  // Sun and moon by the clock, from the positions worked out for that morning (sun time).
  const SKY = [[1.5, -22.7, 23, 22.4, 123], [2, -20.2, 30, 26.9, 129], [3, -13.4, 43, 34.8, 143], [4, -5, 54, 40.2, 160], [4.5, -.3, 59, 41.7, 169], [5, 4.7, 64, 42.4, 179], [5.5, 9.8, 68, 42.1, 189], [6, 15.2, 73, 40.9, 198]];
  const heaven = (h) => { let i = 0; while (i < SKY.length - 2 && h > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = Math.min(1, Math.max(0, (h - a[0]) / (b[0] - a[0]))), m = a.map((x, k) => x + (b[k] - x) * t), D = (alt, az) => { const e = alt * Math.PI / 180, z = az * Math.PI / 180; return [Math.sin(z) * Math.cos(e), Math.sin(e), -Math.cos(z) * Math.cos(e)]; }; return { sun: D(m[1], m[2]), alt: m[1], moon: D(m[3], m[4]) }; };

  const flash = { p: [0, 0, 0], k: 0, to: [0, 0, 0] };
  function draw(g, t, dt, opt = {}) {
    nLamp = 0; const H = heaven(g.hour), day = smooth(-9, 5, H.alt), dawn = smooth(-15, -3, H.alt) * (1 - .4 * smooth(4, 14, H.alt)), sunUp = smooth(-1, 5, H.alt);
    aim(t); for (let b = 0; b < NB; b++) { sdat[b * 4] = g.wall[b]; sdat[b * 4 + 1] = g.fill[b]; sdat[b * 4 + 2] = g.front[b]; } state.put(sdat);
    people(g, t); clutter(g);
    for (const f of opt.fires || []) { const k = Math.min(1, f.l * .5) * (.85 + .15 * Math.sin(t * 13 + f.p[0])); lamp(f.p[0], f.p[1] + 4, f.p[2], 34 * (f.k || 1), 1, .42, .12, 1.1 * k * (f.k || 1) * (f.dim || 1)); }
    yard(g, t); P.lampq.put(lampd, nLamp); const box = [cam.at[0] - LAMP_BOX[0] / 2 , cam.at[2] - LAMP_BOX[1] / 2, ...LAMP_BOX];
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); lampT.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); pr.lamp.set({ uLampBox: box }); P.lampq.draw(); gl.disable(gl.BLEND);

    // One shadow map. It belongs to the moon or sun, except while a gun lights the field, when it is the gun's.
    const gunlit = flash.k > .05, key = sunUp > .02 ? V.norm(V.mix(H.moon, H.sun.map((x, i) => i === 1 ? Math.max(.06, x) : x), Math.min(1, sunUp * 4))) : H.moon; let sm;
    if (gunlit) sm = M4.mul(M4.persp(1.75, 1, 6, 420), M4.look(flash.p, flash.to)); else { const c = [cam.at[0], cam.at[1] - 4, cam.at[2]]; sm = M4.mul(M4.ortho(185, 185, 10, 760), M4.look(V.add(c, key, 380), c)); }
    const common = { uState: state, uLen: L, uSize: PEOPLE }; SH.bind(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
    dk.stone.set({ uVP: sm, ...common }); W.stone.draw(); dk.land.set({ uVP: sm }); W.strip.draw(); dk.mound.set({ uVP: sm, ...common }); mound.draw(); dk.body.set({ uVP: sm, uTime: t, ...common }); P.body.draw(); P.host.draw(); dk.prop.set({ uVP: sm }); for (const k of ['rock', 'barrel', 'stake', 'gun', 'ladder', 'flag']) W.props[k].draw(); gl.disable(gl.POLYGON_OFFSET_FILL);

    const moonC = [.33, .40, .56].map((x) => x * (1 - day * .85)), sunC = [2.5, 1.45, .75].map((x) => x * sunUp), night = [.030, .038, .062], dayC = [.36, .37, .42], sky = night.map((x, i) => x + (dayC[i] - x) * day * .8 + dawn * [.05, .035, .04][i]);
    const zen = V.mix([.010, .015, .034], [.16, .27, .50], day), hor = V.add(V.mix([.030, .038, .064], [.50, .46, .46], day), [.20, .10, .07], dawn * .5), hz = V.mix([.024, .031, .052], [.42, .36, .33], day);
    const fc = [3.3, 2.05, 1.1].map((x) => x * flash.k), U = { uVP: cam.vp, uEye: cam.eye, uSunDir: key, uSun: sunUp > .02 ? V.add(moonC, sunC) : moonC, uSkyC: sky, uHaze: V.add(hz, [.12, .06, .04], dawn * .5), uFlash: flash.p, uFlashC: fc, uShadow: SH, uShadowM: sm, uFlashShadow: gunlit ? 1 : 0, uLampA: lampT0(), uLampB: lampT1(), uLampBox: box, uTime: t, ...common };
    fit.sc.bind(); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); pr.sky.set({ uInv: cam.inv, uEye: cam.eye, uMoon: H.moon, uSunAt: H.sun, uZen: V.add(zen, [.5, .33, .2], flash.k * .06), uHor: V.add(hor, [.5, .33, .2], flash.k * .1), uGlow: [1.05, .48, .2].map((x) => x * dawn), uDay: day, uTime: t }); full(); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
    pr.stone.set({ ...U, uTile: W.tiles.stone, uTint: 1 }); W.stone.draw(); pr.land.set({ ...U, uTile: W.tiles.earth, uCut: 0, uSeaC: hor }); W.strip.draw(); pr.land.set({ uCut: 1 }); W.plain.draw(); pr.mound.set({ ...U, uTile: W.tiles.earth, uCut: 0, uSeaC: hor }); mound.draw();
    for (const k in W.props) { pr.prop.set({ ...(k === 'house' ? U : {}), uHouse: k === 'house' ? 1 : 0 }); W.props[k].draw(); } pr.body.set(U); P.body.draw(); P.host.draw();
    const [pd, pn] = A.pack(cam.eye); P.puffs.put(pd, pn); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); const v = cam.view; pr.puff.set({ ...U, uRight: [v[0], v[4], v[8]], uUp: [v[1], v[5], v[9]], uAir: V.add(sky, U.uSun, .22) }); P.puffs.draw(); gl.depthMask(true); gl.disable(gl.BLEND); fit.sc.resolve();

    gl.disable(gl.DEPTH_TEST); let src = fit.sc.out, sw = fit.w, sh = fit.h; const tx = (x) => x.t0; fit.mips.forEach((m, i) => { m.bind(); down.set({ uA: texOf(src), uPx: [1 / sw, 1 / sh], uFirst: i ? 0 : 1 }); full(); src = m; sw = m.w; sh = m.h; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = fit.mips.length - 1; i > 0; i--) { const m = fit.mips[i - 1]; m.bind(); up.set({ uA: texOf(fit.mips[i]), uPx: [1 / fit.mips[i].w, 1 / fit.mips[i].h] }); full(); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, fit.w, fit.h); last.set({ uA: texOf(fit.sc.out), uB: texOf(fit.mips[0]), uTime: t, uDay: day, uEnd: opt.end || 0, uExp: 1.5 - .5 * day - .25 * Math.min(1, flash.k), uRes: [fit.w, fit.h] }); full();
  }
  const texOf = (f) => f.first, lampT0 = () => lampT.first, lampT1 = () => lampT.second;
  A.floor((x, z) => { let bs = 0, bd = 1e9; for (let s = 0; s <= L; s += 8) { const f = LAND.fr(s), d = (x - f.x) ** 2 + (z - f.z) ** 2; if (d < bd) { bd = d; bs = s; } } const f = LAND.fr(bs), o = (x - f.x) * f.ox + (z - f.z) * f.oz; return ground(bs + (x - f.x) * f.tx + (z - f.z) * f.tz, o); });
  return { G, draw, size, cam, aim, whole, beside, lean, see, air: A, flash, ground, bank, stand, gunAt, fit, lerpBin };
}
