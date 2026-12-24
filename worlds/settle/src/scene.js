/* The valley as you see it. Reads the rules' state, never changes it. */
const MW = 88, MH = 66, HW = 1100, HH = 825, RISE = .026;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function pixels(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }

function Scene(canvas, D) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!D.keep }); if (!gl) throw new Error('This page needs WebGL2.');
  const Z = { cam: { x: 46, y: 36, d: 80, yaw: 0, pitch: .9 }, now: 0 }, R = VALLEY.rng(11);
  // ---- the ground, read back so that hands and carts can stand on it
  const gp = pixels(D.ground), H = new Float32Array(HW * HH), RV = new Uint8Array(HW * HH); for (let i = 0; i < H.length; i++) { H[i] = ((gp[i * 4] * 256 + gp[i * 4 + 1]) / 256 - 40) * RISE; RV[i] = gp[i * 4 + 2]; }
  const height = Z.height = (x, y) => { const u = clamp(x / MW * HW - .5, 0, HW - 1.001), v = clamp(y / MH * HH - .5, 0, HH - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * HW + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + HW] * (1 - a) + H[k + HW + 1] * a) * b; };
  const bankAt = (x, y) => RV[clamp(y / MH * HH | 0, 0, HH - 1) * HW + clamp(x / MW * HW | 0, 0, HW - 1)] / 2;       // 16 is the water's edge
  Z.water = (x, y) => bankAt(x, y) < 25;
  const pp = pixels(D.parcel), parcelAt = (x, y) => { const k = (clamp(y / MH * HH | 0, 0, HH - 1) * HW + clamp(x / MW * HW | 0, 0, HW - 1)) * 4; return pp[k] * 256 + pp[k + 1]; };
  const T = { h: texture({ w: HW, h: HH, int: gl.R16F, fmt: gl.RED, type: gl.FLOAT, data: H }), light: texture({ img: D.light, mip: true }), water: texture({ img: D.ground }), flow: texture({ img: D.flow }), parcel: texture({ img: D.parcel, near: true }), far: texture({ img: D.far }) };
  { // one tile of noise, four kinds
    const n = 256, d = new Uint8Array(n * n * 4), grid = m => { const a = new Float32Array(m * m).map(() => R()); return (x, y) => { x = x * m / n; y = y * m / n; const i = x | 0, j = y | 0, f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (p, r) => a[((j + r) % m) * m + (i + p) % m]; return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v; }; };
    for (let c = 0; c < 4; c++) { const o = [4, 8, 16, 32, 64, 128].map(grid), w = c === 2 ? [0, .1, .25, .3, .25, .1] : [.36, .26, .16, .11, .07, .04]; let lo = 9, hi = -9; const t = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let k = 0; k < 6; k++) s += o[k](x, y) * w[k]; t[y * n + x] = s; lo = Math.min(lo, s); hi = Math.max(hi, s); } for (let i = 0; i < n * n; i++) d[i * 4 + c] = (t[i] - lo) / (hi - lo) * 255; }
    T.noise = texture({ w: n, h: n, data: d, wrap: gl.REPEAT, mip: true }); }
  const P = { terrain: program(GLSL.terrainV, GLSL.terrainF, 'terrain'), far: program(GLSL.farV, GLSL.farF, 'far'), thing: program(GLSL.thingV, GLSL.thingF, 'thing'), dThing: program(GLSL.thingV, GLSL.depthF, 'depth'), dTerrain: program(GLSL.terrainV, GLSL.depthF, 'depth ground'), road: program(GLSL.roadV, GLSL.roadF, 'road'), ribbon: program(GLSL.ribbonV, GLSL.ribbonF, 'ribbon'), puff: program(GLSL.puffV, GLSL.puffF, 'puff'), blur: program(GLSL.fullV, GLSL.blurF, 'blur'), post: program(GLSL.fullV, GLSL.postF, 'post') };
  function sheet(w, h, skirt) { const v = new Float32Array((w + 1) * (h + 1) * 3), ix = new Uint32Array(w * h * 6); let k = 0; for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) { v[k++] = x / w; v[k++] = y / h; v[k++] = 0; } k = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = y * (w + 1) + x; ix.set([a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2], k); k += 6; } const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null); return () => { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_INT, 0); }; }
  const ground = sheet(D.light_ ? 300 : 440, D.light_ ? 225 : 330), rough = sheet(176, 132), far = sheet(136, 128);
  const I = [4, 4, 4], M = { you: MODELS.houses(MAT.tile).map(v => mesh(v, I)), them: MODELS.houses(MAT.slate).map(v => mesh(v, I)), inn: mesh(MODELS.inn(), I), church: [0, 1, 2, 3].map(k => mesh(MODELS.church(k), I)), abbey: mesh(MODELS.abbey(), I), castle: mesh(MODELS.castle(), I), timber: mesh(MODELS.bridge(0), I), stone: mesh(MODELS.bridge(1), I), cart: mesh(MODELS.cart(), I), walker: mesh(MODELS.walker(), I), rider: mesh(MODELS.rider(), I), sheep: mesh(MODELS.sheep(), I), tree: [0, 1, 2].map(k => mesh(MODELS.tree(k), I)), oak: [0, 1, 2].map(k => mesh(MODELS.oak(k), I)), bird: mesh(MODELS.bird(), I), ruin: mesh(MODELS.ruin(), I), banner: mesh(MODELS.banner(), I), stake: mesh(MODELS.stake(), I), tuft: mesh(MODELS.tuft(), I), puff: mesh(MODELS.quad(), [4, 4]), cap: mesh(MODELS.quad(), [4, 4]), quad: mesh(MODELS.quad()) };
  const bag = () => ({ a: new Float32Array(1200), n: 0, put(x, y, turn, size, r, born, kind, tone, sway, die, stretch, lift) { if (this.n + 12 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } this.a.set([x, y, turn, size, r, born || 0, kind || 0, tone || 0, sway || 0, die || 0, stretch || 0, lift || 0], this.n); this.n += 12; }, send(m) { m.fill(this.a, this.n / 12); this.n = 0; } });
  const copse = { all: [], on: false, r: 0 };                                // trees close to you are drawn with more care
  const B = {}; const bagOf = k => B[k] || (B[k] = bag());

  // ---- parcels: what each furlong is used for, changing as the towns do
  const PC = D.parcels, NP = PC.p.length, state = new Uint8Array(NP * 4), land = PC.p.map((p, i) => ({ x: p[0], y: p[1], slope: p[2], rem: p[3], z: p[4], a: p[5], size: p[6], r: R(), kind: 0, g: 0, want: 0 }));
  T.state = texture({ w: PC.w, h: PC.h, near: true, data: state });
  let S = null, spots = [];
  const rough_ = (x, y) => Math.sin(x * .21 + 1) * Math.sin(y * .27 + 2.2) + .6 * Math.sin(x * .53 + y * .31);
  function use(p, first) {                                                // what the ground is good for, given who lives near
    let near = 0; for (const s of spots) near = Math.max(near, s.r / (Math.hypot(p.x - s.x, p.y - s.y) + .2));
    if (p.rem < 1.25) return near > .5 ? 3 : 0;
    if (near > .95 + p.r * .55 && p.slope < .15) return 2;
    if (p.wood === undefined) p.wood = (p.slope > .1 ? .5 : -.1) + rough_(p.x, p.y) * .55 + (p.x > 80 ? .5 : 0) + (p.x < 8 && p.y < 12 ? .4 : 0) + p.r * .35 > .72;
    return p.wood && near < 1.1 ? 1 : 0;
  }
  function farm(dt, first) {
    if (!S) return; spots = S.villages.map(v => ({ x: v.x, y: v.y, r: 4.3 + S.t * .008 })); spots.push({ x: S.them.x, y: S.them.y, r: 1.5 + Math.sqrt(S.them.pop) * .16 }); if (S.you) spots.push({ x: S.you.x, y: S.you.y, r: 1.2 + Math.sqrt(S.you.pop) * .16 }); spots.push({ x: S.sarum.x, y: S.sarum.y, r: 1.4 + S.sarum.pop * .008 });
    for (let i = 0; i < NP; i++) { const p = land[i]; p.want = use(p); if (first) { p.kind = p.want; p.g = p.want ? 1 : 0; } else if (p.want !== p.kind) { p.g -= dt * .5; if (p.g <= 0) { p.g = 0; p.kind = p.want; } } else if (p.kind) p.g = Math.min(1, p.g + dt * .35);
      state[i * 4] = p.kind * 32; state[i * 4 + 1] = p.g * 255; state[i * 4 + 2] = p.r * 255; state[i * 4 + 3] = p.a / Math.PI * 255; }
    gl.bindTexture(gl.TEXTURE_2D, T.state); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PC.w, PC.h, gl.RGBA, gl.UNSIGNED_BYTE, state);
  }
  function forest() {
    const b = [bag(), bag(), bag()], put = (x, y, k, size, wood, tone) => b[k].put(x, y, R() * 6.28, size, R(), parcelAt(x, y), wood, tone, R());
    for (const p of land) use(p);
    const step = .27; for (let y = .2; y < MH - .2; y += step) for (let x = .2; x < MW - .2; x += step) { const q = x + (R() - .5) * .22, w = y + (R() - .5) * .22, p = land[parcelAt(q, w)], bk = bankAt(q, w); if (bk < 22) continue; const r = R();
      if (p && p.wood) { put(q, w, r < .55 ? 0 : 1, .75 + R() * .7, 1, 0); continue; }
      if (bk < 40 && r < .2) { put(q, w, r < .05 ? 2 : 1, .6 + R() * .6, 0, 2); continue; }
      if (r < (p && p.rem < 1.4 ? .012 : .0045)) { const n = 1 + (R() * 4 | 0); for (let i = 0; i < n; i++) put(q + (R() - .5) * .6, w + (R() - .5) * .6, R() < .7 ? 0 : 1, .5 + R() * .6, 0, 0); } }
    for (const v of S.villages.concat([S.them, S.sarum])) for (let i = 0; i < 22; i++) { const a = R() * 6.28, d = .5 + R() * 1.5, x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d; if (bankAt(x, y) > 24) put(x, y, R() < .75 ? 0 : 1, .4 + R() * .45, 0, 0); }
    copse.all = b.map(q => q.a.slice(0, q.n)); b.forEach((q, i) => q.send(M.tree[i]));
  }

  // ---- the road map: everything feet and wheels have done to the ground
  const roadT = target(2200, 1650, { mip: true }); let roadSig = '';
  function paint() {
    let sig = S.lines.length + ':' + S.stamp + ':' + (S.busy.length ? Math.floor(Z.now * 12) : 0) + ':' + (S.you ? S.you.houses.length : 0) + ':' + S.them.houses.length + ':' + (S.sarum.pop / 40 | 0); if (sig === roadSig) return; roadSig = sig;
    const a = []; const seg = (p, q, w, c, k) => a.push(p[0], p[1], q[0], q[1], w, c, k, 0);
    for (const l of S.lines) { const n = l.level === 1 ? l.pts.length : Math.max(1, Math.round(l.pts.length * clamp(l.done / Math.max(1, l.all || l.cells.length), 0, 1))); for (let i = 1; i < n; i++) { if (l.level === 1) seg(l.pts[i - 1], l.pts[i], .15, 1, .8); else { seg(l.pts[i - 1], l.pts[i], .2, 0, 1); if (l.level === 3) seg(l.pts[i - 1], l.pts[i], .17, 2, 1); } } }
    const yard = (x, y, turn, k, lane) => { a.push(x, y, x, y, .42, 3, k, 0); if (lane) { const c = Math.cos(turn), s = Math.sin(turn), fx = x - s * .4, fy = y + c * .4; a.push(fx - c * .3, fy - s * .3, fx + c * .3, fy + s * .3, .2, 1, .8, 0); } };
    for (const w of [S.you, S.them]) if (w) { for (const h of w.houses) yard(h.x, h.y, h.a, 1, !h.first); } for (const v of S.villages) for (const h of v.homes) yard(h[0], h[1], h[2], .75, false);
    const s = clamp(S.sarum.pop / 300, 0, 1); for (const h of S.sarum.homes) if (h[4] < s) yard(h[0], h[1], h[2], .8, false); a.push(S.sarum.x, S.sarum.y, S.sarum.x, S.sarum.y, .75, 3, .7, 0);
    M.cap.fill(new Float32Array(a)); gl.bindFramebuffer(gl.FRAMEBUFFER, roadT.f); gl.viewport(0, 0, roadT.w, roadT.h); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); P.road.use({}); M.cap.draw(); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, roadT.t); gl.generateMipmap(gl.TEXTURE_2D); gl.enable(gl.DEPTH_TEST);
  }

  // ---- bridges stand wherever a line really crosses water
  function crossings(l) {
    if (l.bridges && l.bridgesDone === (l.done >= l.cells.length)) return l.bridges; const out = []; let run = null;
    for (let i = 1; i < l.pts.length; i++) { const [ax, ay] = l.pts[i - 1], [bx, by] = l.pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / .04)); for (let k = 0; k < n; k++) { const x = lerp(ax, bx, k / n), y = lerp(ay, by, k / n), wet = bankAt(x, y) < 20.5; if (wet) { if (!run) run = { x0: x, y0: y, c: S.cellOf(x, y) }; run.x1 = x; run.y1 = y; if (S.land.river[S.cellOf(x, y)] === 2) run.c = S.cellOf(x, y); } else if (run) { out.push(run); run = null; } } }
    l.bridges = out.map(r => { const len = Math.hypot(r.x1 - r.x0, r.y1 - r.y0), a = len > .05 ? Math.atan2(r.y1 - r.y0, r.x1 - r.x0) : 0, x = (r.x0 + r.x1) / 2, y = (r.y0 + r.y1) / 2, e = len / 2 + .13; return { x, y, a, c: r.c, len: len + .26, h: Math.max(height(x + Math.cos(a) * e, y + Math.sin(a) * e), height(x - Math.cos(a) * e, y - Math.sin(a) * e)) - .015, t: l.t }; }).filter(b => b.len < 1.6); l.bridgesDone = l.done >= l.cells.length; return l.bridges;
  }

  // ---- who is on the road
  let trips = [], folk = [], stamp = -1, puffs = [], ghosts = [], flocks = [], birds = [];
  const route = cells => { let p = cells.map(c => [S.px[c], S.py[c]]); for (let r = 0; r < 2; r++) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q); const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, d, cells, len: d[d.length - 1] }; };
  const chain = (P_, c) => { const o = []; while (c >= 0 && o.length < 900) { o.push(c); c = P_[c]; } return o; };
  Z.way = (P_, a, b) => { const p = chain(P_, a), q = chain(P_, b).reverse(); return p.concat(q.slice(1)); };
  function flows() { trips = []; VALLEY.PAIRS.forEach((p, i) => { const w = S.won[i] ? S.you : S.them, a = S.gates[p[0]].c, b = S.gates[p[1]].c, c = Z.way(w.P, a, b); trips.push({ w: p[2], mine: S.won[i], go: route(c), back: route(c.slice().reverse()), mid: 0, i }); }); S.villages.forEach((v, k) => { const i = VALLEY.PAIRS.length + k, w = S.won[i] ? S.you : S.them, c = chain(w.P, v.c); trips.push({ w: VALLEY.FOLK * 1.3, mine: S.won[i], go: route(c), back: route(c.slice().reverse()), i, local: true }); });
    // anyone still on the way to market looks at the new road and may turn round
    for (const f of folk) if (!f.done && f.toward) { const t = trips[f.i]; if (!t) continue; const w = t.mine ? S.you : S.them, k = Math.min(f.r.cells.length - 1, f.k), c = f.r.cells[k], n = chain(w.P, c), town = n.length; let rest = []; if (!t.local) { const g = S.gates[VALLEY.PAIRS[f.i][f.dir ? 0 : 1]].c; rest = chain(w.P, g).reverse().slice(1); } if (t.mine !== f.mine) { f.turned = .8; f.mine = t.mine; } f.r = route(n.concat(rest)); f.d = 0; f.k = 0; f.town = town; } }
  Z.folk = () => folk; Z.trips = () => trips;
  function travel(dt) {
    if (S.stamp !== stamp) { stamp = S.stamp; flows(); }
    if (S.you || S.t === 0) for (const t of trips) if (R() < t.w * dt * (t.local ? .16 : .105) * (S.plague > 0 ? .3 : 1)) { const dir = R() < .5 ? 1 : 0, r = dir ? t.back : t.go; if (r.len < .5) continue; const c = r.cells, who = t.mine ? S.you : S.them; folk.push({ r: t.local ? t.go : r, d: 0, k: 0, i: t.i, dir, mine: t.mine, toward: true, town: t.local ? 1e9 : c.indexOf(who.c), kind: t.local ? (R() < .75 ? 1 : 0) : R() < .5 ? 0 : R() < .6 ? 1 : 2, s: .75 + R() * .5, o: (R() - .5) * .09, v: R(), turned: 0 }); }
    for (const f of folk) { const { p, d } = f.r; while (f.k < d.length - 2 && d[f.k + 1] < f.d) f.k++; const c = f.r.cells[f.k], sp = 4.4 * f.s / Math.max(.75, S.slow[c] * 4.6 * .55 + .45); f.d += dt * Math.min(5, sp) * (f.turned > 0 ? .15 : 1); f.turned = Math.max(0, f.turned - dt); if (f.k >= f.town) f.toward = false; const a = p[f.k], b = p[Math.min(p.length - 1, f.k + 1)], l = Math.max(1e-4, d[Math.min(p.length - 1, f.k + 1)] - d[f.k]), t = clamp((f.d - d[f.k]) / l, 0, 1), an = Math.atan2(b[1] - a[1], b[0] - a[0]); if (f.a === undefined) f.a = an; let da = an - f.a; da = Math.atan2(Math.sin(da), Math.cos(da)); f.a += da * Math.min(1, dt * 9); f.x = lerp(a[0], b[0], t) - Math.sin(f.a) * (f.o + .035); f.y = lerp(a[1], b[1], t) + Math.cos(f.a) * (f.o + .035); if (f.d >= f.r.len - .02) { f.done = true; if (f.toward || (trips[f.i] && trips[f.i].local)) Z.arrived && Z.arrived(f); } }
    if (folk.some(f => f.done)) folk = folk.filter(f => !f.done);
  }

  Z.begin = function (sim) {
    S = sim; stamp = -1; roadSig = ''; folk = []; ghosts = []; puffs = []; ruins = []; Z.mark = 0;
    for (const v of S.villages) { v.homes = []; let g = 0; while (v.homes.length < 8 && g++ < 200) { const a = R() * 6.28, d = .18 + R() * .95, x = v.x + Math.cos(a) * d * 1.3, y = v.y + Math.sin(a) * d; if (bankAt(x, y) < 26 || v.homes.some(h => Math.hypot(h[0] - x, h[1] - y) < .42)) continue; const c = S.cellOf(x, y); if (S.road[c] && Math.hypot(S.px[c] - x, S.py[c] - y) < .2) continue; v.homes.push([x, y, (R() * 4 | 0) * 1.57 + .4 + R() * .4, R() < .7 ? 0 : R() < .5 ? 4 : 1, R()]); } }
    S.sarum.homes = []; for (let i = 0; i < 60; i++) { const a = R() * 6.28, d = .85 + R() * .75, x = S.sarum.x + Math.cos(a) * d, y = S.sarum.y + Math.sin(a) * d; if (Math.hypot(x - S.sarum.x + 1.05, y - S.sarum.y + .72) < .62 || S.sarum.homes.some(h => Math.hypot(h[0] - x, h[1] - y) < .38)) continue; S.sarum.homes.push([x, y, a + 1.57, R() < .5 ? 0 : 1, R()]); }
    flocks = []; for (const p of land) if (!use(p) && p.rem > 6 && p.r < .13 && p.x > 3 && p.y > 3 && p.x < 85 && p.y < 63) { const n = 9 + (R() * 12 | 0); flocks.push({ x: p.x, y: p.y, a: R() * 6.28, s: Array.from({ length: n }, () => [(R() - .5) * 1.1, (R() - .5) * .8, R() * 6.28, R()]) }); }
    birds = Array.from({ length: 34 }, (_, i) => ({ f: i % 3, a: R() * 6.28, r: 1 + R() * 2.4, h: 3.2 + R() * 1.2, s: .7 + R() * .5, p: R() * 6 })); farm(0, true); forest();
  };
  let ruins = []; Z.lost = h => { ghosts.push(Object.assign({ g: 0 }, h)); ruins.push({ x: h.x, y: h.y, a: h.a || 0, v: h.v || .5, t: 0 }); if (ruins.length > 160) ruins.shift(); }; Z.ruins = () => ruins; Z.sides = null; Z.mark = 0;

  // ---- light: a run of the game is one day, from first light in 1220 to dusk in 1377
  function light(day, storm, sick) {
    const a = Math.PI * lerp(.06, .95, day), lift = lerp(.2, 1.02, Math.pow(Math.sin(a), .8)), sun = V3.norm([Math.cos(a) * .95, lift, .38 + .3 * Math.sin(a)]), hi = ease(.12, .55, Math.sin(a)), eve = day > .5 ? 1 : 0;
    let c = mix3(eve ? [2.7, 1.28, .52] : [2.6, 1.55, .85], [3.05, 2.8, 2.35], hi), sky = mix3(eve ? [.30, .29, .46] : [.36, .42, .58], [.42, .52, .66], hi), haze = mix3(eve ? [.72, .42, .31] : [.80, .66, .55], [.60, .70, .78], hi), gnd = mix3([.16, .13, .1], [.20, .19, .12], hi);
    const end = ease(.93, 1, day); c = mix3(c, [.9, .42, .3], end * .75); sky = mix3(sky, [.17, .2, .37], end * .8); haze = mix3(haze, [.23, .22, .34], end * .8);
    const s = storm * .85; c = mix3(c, [.52, .56, .6], s); sky = mix3(sky, [.36, .41, .46], s); haze = mix3(haze, [.42, .47, .51], s); c = V3.mul(c, 1 - .35 * sick);
    return { sun, c, sky, haze, gnd, dusk: clamp(ease(.72, .97, day) + storm * .5 + sick * .3 + ease(.05, 0, day) * .5, 0, 1) };
  }

  // ---- the eye
  let W = 0, Hh = 0, msaa = null, res = null, half = [], VP = null, IVP = null, eye = [0, 0, 0], right = [1, 0, 0], up = [0, 1, 0];
  Z.size = function (w, h) { if (w === W && h === Hh) return; W = w; Hh = h; canvas.width = w; canvas.height = h; if (msaa) { gl.deleteFramebuffer(msaa.f); gl.deleteRenderbuffer(msaa.c); gl.deleteRenderbuffer(msaa.d); res.free(); half.forEach(t => t.free()); }
    const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), n = Math.min(D.samples || 4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); msaa = { f, c, d }; res = target(w, h); const q = [Math.max(1, w >> 2), Math.max(1, h >> 2)]; half = [target(...q), target(...q)]; };
  function aim() { const c = Z.cam, h = height(clamp(c.x, 0, MW), clamp(c.y, 0, MH)), cp = Math.cos(c.pitch), f = [Math.sin(c.yaw) * cp, -Math.sin(c.pitch), -Math.cos(c.yaw) * cp]; const at = [c.x, h, c.y]; eye = V3.sub(at, V3.mul(f, c.d)); const g = height(clamp(eye[0], 0, MW), clamp(eye[2], 0, MH)) + Math.min(.5, c.d * .07); if (eye[1] < g) eye[1] = g; const V = M4.look(eye, at, [0, 1, 0]); VP = M4.mul(M4.persp(.5236, W / Hh, Math.max(.06, c.d * .07), c.d * 6 + 120), V); IVP = M4.inv(VP); right = [V[0], V[4], V[8]]; up = [V[1], V[5], V[9]]; }
  Z.aim = aim; Z.eye = () => eye;
  Z.screen = (x, y, lift) => { const q = M4.at(VP, x, height(x, y) + (lift || 0), y); return [(q[0] * .5 + .5), (.5 - q[1] * .5), q[3] > 0 && q[2] < 1]; };
  Z.pick = (sx, sy) => { const a = M4.at(IVP, sx * 2 - 1, 1 - sy * 2, -1), b = M4.at(IVP, sx * 2 - 1, 1 - sy * 2, 1), d = V3.norm(V3.sub(b, a)); if (d[1] > -.02) return null; let t = (a[1] - 5) / -d[1], s = .25; for (let i = 0; i < 900; i++) { const x = a[0] + d[0] * t, y = a[1] + d[1] * t, z = a[2] + d[2] * t; if (y < height(clamp(x, 0, MW), clamp(z, 0, MH))) { if (s < .02) return [x, z]; t -= s; s *= .3; } t += s; } return null; };

  // ---- ribbons for the hand's line and the roads people would take
  const rib = { vao: gl.createVertexArray(), b: gl.createBuffer(), n: 0 }; gl.bindVertexArray(rib.vao); gl.bindBuffer(gl.ARRAY_BUFFER, rib.b); [0, 1, 2].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }); gl.bindVertexArray(null); let rv = [];
  Z.ribbon = function (pts, w, col, kind) { if (rv.length > 4e5) return; let d = 0, last = null; const q = []; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / .3)); for (let k = i === 1 ? 0 : 1; k <= n; k++) q.push([lerp(ax, bx, k / n), lerp(ay, by, k / n)]); }
    for (let i = 0; i < q.length; i++) { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w, x = q[i][0], y = q[i][1], h = height(x, y) + .05; if (i) d += Math.hypot(x - q[i - 1][0], y - q[i - 1][1]); const A = [x + nx, h, y + ny, ...col, d, 1, kind], C = [x - nx, h, y - ny, ...col, d, -1, kind]; if (last) rv.push(...last[0], ...last[1], ...A, ...A, ...last[1], ...C); last = [A, C]; } };
  Z.ring = (x, y, r, w, col, kind) => { const p = []; for (let i = 0; i <= 40; i++) p.push([x + Math.cos(i / 40 * 6.2832) * r, y + Math.sin(i / 40 * 6.2832) * r]); Z.ribbon(p, w, col, kind); };
  Z.puff = (x, y, h, s, c, a, life, rise) => { if (puffs.length < 420) puffs.push({ x, y, h, s, c, a, life, t: 0, rise: rise === undefined ? .22 : rise, w: R() - .5 }); };

  // ---- one frame
  const shadow = (() => { const f = gl.createFramebuffer(), t = gl.createTexture(), n = D.light_ ? 1024 : 2048; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return { f, t, n }; })();
  let farmT = 0; const turf = { key: '', b: bag(), on: false }; Z.storm = 0; Z.sick = 0; Z.ghost = 0;
  function gather(dt) {
    const rise = (h, own) => { const v = h.v, big = own.houses.length > 40, k = h.first ? -1 : v < .22 ? 0 : v < (big ? .5 : .75) ? 1 : v < .74 ? 2 : v < .93 ? 3 : 4; return k; };
    for (const [who, name] of [[S.you, 'you'], [S.them, 'them']]) if (who) for (const h of who.houses) { const k = rise(h, who); if (k < 0) bagOf('inn').put(h.x, h.y, h.a, 1.12, h.v, h.t, 0, 1); else bagOf(name + k).put(h.x, h.y, h.a, .92 + (h.v * 7 % 1) * .2, h.v, h.t, 0, name === 'you' ? 1 : 0); }
    for (const g of ghosts) { const k = g.v < .22 ? 0 : g.v < .6 ? 1 : 3; bagOf((g.who === 1 ? 'you' : 'them') + k).put(g.x, g.y, g.a, 1, g.v, -99, 0, 0, 0, g.g); }
    copse.on = Z.cam.d < 15; if (copse.on) { const r = 5 + Z.cam.d * .9; for (let k = 0; k < 3; k++) { const a = copse.all[k], b = bagOf('oak' + k); for (let i = 0; i < a.length; i += 12) if (Math.abs(a[i] - Z.cam.x) < r && Math.abs(a[i + 1] - Z.cam.y) < r && Math.hypot(a[i] - Z.cam.x, a[i + 1] - Z.cam.y) < r) b.put(...a.subarray(i, i + 12)); } copse.r = r; }
    for (const v of S.villages) for (const h of v.homes) bagOf('them' + h[3]).put(h[0], h[1], h[2], .82, h[4], -99);
    const s = clamp(S.sarum.pop / 300, 0, 1); for (const h of S.sarum.homes) if (h[4] < s) bagOf('them' + h[3]).put(h[0], h[1], h[2], .8, h[4], -99, 0, 0, 0, clamp((h[4] - s + .1) * 10, 0, 1));
    bagOf('castle').put(S.sarum.x, S.sarum.y, .5, 1.05, .4, -99, 0, 0, 0, clamp(.5 - s, 0, .5)); bagOf('church2').put(S.sarum.x - 1.05, S.sarum.y - .72, .35, .72, .5, -99, 0, 0, 0, clamp(.9 - s * 1.6, 0, .82));
    const t = S.them; bagOf('abbey').put(t.green[0], t.green[1], t.turn, 1.05, .3, -99, 0, 0, 0, clamp(.75 - t.pop / 600, 0, .6));
    if (S.you) { const y = S.you, k = y.pop > 2350 ? 3 : y.pop > 1250 ? 2 : y.pop > 480 ? 1 : y.pop > 110 ? 0 : -1; if (k > (y.church === undefined ? -1 : y.church)) { y.church = k; y.churchT = S.t; Z.built && Z.built(k); } if (y.church >= 0) { const g = clamp((S.t - y.churchT) / [2, 3, 5, 9][y.church], 0, 1); if (g < 1 && y.church > 0) bagOf('church' + (y.church - 1)).put(y.green[0], y.green[1], y.turn, 1, .5, -99); bagOf('church' + y.church).put(y.green[0], y.green[1], y.turn, 1, .5, -99, 0, 0, 0, 1 - ease(0, 1, g)); if (g < 1 && R() < dt * 20) Z.puff(y.green[0] + (R() - .5) * 1.4, y.green[1] + (R() - .5) * .5, .05, .1, [.75, .7, .6], .35, 1.4, .1); } }
    const seen = []; for (const l of S.lines) { if (l.level > 1 && l.done < l.cells.length * .98) continue; for (const b of crossings(l)) { const lv = S.road[b.c]; if (!lv || seen.some(q => Math.hypot(q.x - b.x, q.y - b.y) < .22)) continue; seen.push(b); bagOf(lv === 3 ? 'stone' : 'timber').put(b.x, b.y, b.a, lv === 1 ? .9 : 1.1, .5, -99, 0, 0, 0, 0, b.len, b.h); } } Z.bridges = seen;
    const D_ = Z.cam.d, big = lerp(1.02, 1.8, ease(5, 34, D_)) + .5 * ease(60, 110, D_);     // life size against the houses when you are among them, larger from the air
    for (const f of folk) bagOf(['cart', 'walker', 'rider'][f.kind]).put(f.x, f.y, f.a, big, f.v, -99, 0, f.mine ? 1 : 0, f.d * 95 / big + f.v * 9, 0, 0, f.kind ? Math.abs(Math.sin(f.d * 47 / big + f.v * 4.5)) * .0022 * big : 0);
    if (D_ < 9) { const g = .062, X = Math.round(Z.cam.x / g), Y = Math.round(Z.cam.y / g), n = 34, key = X + ',' + Y + ',' + roadSig; if (key !== turf.key) { turf.key = key; const b = turf.b, yards = []; b.n = 0; for (const w of [S.you, S.them]) if (w) for (const q of w.houses) if (Math.abs(q.x - Z.cam.x) < 3 && Math.abs(q.y - Z.cam.y) < 3) yards.push(q); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const u = X + i, v = Y + j, h = (k => { const s = Math.sin(u * 127.1 + v * 311.7 + k) * 43758.5453; return s - Math.floor(s); }), x = (u + h(0)) * g, y = (v + h(1)) * g, e = 1 - ease(.72, 1, Math.hypot(i, j) / n); if (e <= .02 || x < .1 || y < .1 || x > 87.9 || y > 65.9 || bankAt(x, y) < 23) continue; const c = S.cellOf(x, y); let bare = false; for (const q of [c, c - 1, c + 1, c - S.W, c + S.W]) if (S.road[q] && Math.hypot(S.px[q] - x, S.py[q] - y) < .27) { let l = Math.hypot(S.px[q] - x, S.py[q] - y); if (l < .13 || h(2) < .55) bare = true; } if (!bare && h(2) < .93) for (const q of yards) if (Math.abs(q.x - x) < .42 && Math.abs(q.y - y) < .42) { bare = true; break; } if (bare) continue; const p = land[parcelAt(x, y)], crop = p && p.kind === 2 && p.g > .5; if (crop && h(3) < .35) continue; b.put(x, y, h(4) * 6.28, (.55 + h(5) * .9) * e * (crop ? 1.25 : 1), h(6), -99, 0, crop && h(7) < .8 ? 1 : 0); } M.tuft.fill(b.a, b.n / 12); } turf.on = true; } else turf.on = false;
    for (const f of flocks) { f.a += (R() - .5) * dt; f.x = clamp(f.x + Math.cos(f.a) * dt * .05, 2, 86); f.y = clamp(f.y + Math.sin(f.a) * dt * .05, 2, 64); const p = land[parcelAt(f.x, f.y)]; if (p && p.kind === 2 && p.g > .5) continue; for (const q of f.s) bagOf('sheep').put(f.x + q[0], f.y + q[1], q[2] + Math.sin(Z.now * .3 + q[3] * 9) * .6, 1.35, q[3] * .2, -99); }
    const c = [[S.sarum.x, S.sarum.y], S.you ? [S.you.x, S.you.y] : [60, 38], [22, 52]]; for (const b of birds) { b.a += dt * b.s * .55; const q = c[b.f], x = q[0] + Math.cos(b.a) * b.r * 1.6, y = q[1] + Math.sin(b.a) * b.r; bagOf('bird').put(x, y, b.a + 1.57, 1.7, .2, -99, 0, 0, 0, 0, 0, b.h + Math.sin(Z.now * 2 + b.p) * .15); }
    for (const w of [S.you, S.them]) if (w && R() < dt * (3 + w.houses.length * .05)) { const h = w.houses[R() * w.houses.length | 0]; if (h) Z.puff(h.x, h.y, .36, .045, [.62, .61, .6], .3, 5, .17); }
    if (Z.storm > .4 && S.level > .1 && R() < dt * 8) { const q = Z.bridges[R() * Z.bridges.length | 0]; if (q) Z.puff(q.x + (R() - .5) * .4, q.y + (R() - .5) * .4, .02, .09, [.8, .84, .86], .5, .7, .1); }
    const seenAt = [S.you, S.them]; for (const r of ruins) bagOf('ruin').put(r.x, r.y, r.a, 1, r.v, -99, 0, 0, 0, ease(14, 55, r.t) * .96);
    S.villages.forEach((v, i) => { const k = VALLEY.PAIRS.length + i, w = Z.sides || S.won, mine = w[k]; v.lean = v.lean === undefined ? (mine ? 1 : 0) : v.lean + ((mine ? 1 : 0) - v.lean) * Math.min(1, dt * 9); const flip = 1 - .5 * Math.sin(Math.min(1, Math.abs(v.lean - (mine ? 1 : 0)) * 2) * Math.PI); bagOf('banner').put(v.x, v.y, -.25 + .22 * Math.sin(Z.now * 2.1 + i), clamp(Z.cam.d / 40, .42, 1.8) * flip, .5, -99, 0, mine ? 2 : 3); });
    if (S.plan) { const pl = S.plan, n = pl.pts.length, k = clamp((S.t - pl.from) / 1.4, 0, 1); for (let i = 0; i < n * k; i += 2) bagOf('stake').put(pl.pts[i][0], pl.pts[i][1], .3 + .3 * Math.sin(Z.now * 3 + i), clamp(Z.cam.d / 40, .3, 1.8), .5, -99, 0, 3); }
    if (Z.cam.d < 45) for (const w of seenAt) if (w) w.houses.forEach((h, i) => { if (i % 2 || i > 160) return; const t = Z.now * (.12 + h.v * .16) + h.v * 40, u = Math.sin(t) * .5, c = Math.cos(h.a), s = Math.sin(h.a), f = .33 + (h.v * 5 % 1) * .12; bagOf('walker').put(h.x - s * f + c * u, h.y + c * f + s * u, h.a + (Math.cos(t) > 0 ? 0 : Math.PI), big, h.v, -99, 0, w === S.you ? 1 : 0, u * 95 / big, 0, 0, 0); });
    for (const k in B) { const m = k.replace(/\d$/, ''), n = k.slice(m.length), q = n === '' ? M[m] : M[m][+n]; B[k].send(q); }
    const pa = new Float32Array(puffs.length * 8); puffs.forEach((p, i) => { const k = p.t / p.life; pa.set([p.x, height(clamp(p.x, 0, MW), clamp(p.y, 0, MH)) + p.h, p.y, p.s * (1 + k * 3.2), p.c[0], p.c[1], p.c[2], p.a * (1 - k) * Math.min(1, k * 8)], i * 8); }); M.puff.fill(pa);
  }
  function things(prog, u, depth) {
    const all = [].concat(M.you, M.them, M.inn, M.church, M.abbey, M.castle, M.ruin); prog.use(Object.assign({ uMode: 2, uNow: S.t }, u)); for (const m of all) m.draw();
    prog.set({ uMode: 3 }); M.timber.draw(); M.stone.draw(); prog.set({ uMode: 4 }); M.cart.draw(); M.walker.draw(); M.rider.draw(); if (turf.on && !depth) { prog.set({ uMode: 5 }); M.tuft.draw(); } prog.set({ uMode: 0 }); M.sheep.draw(); M.banner.draw(); M.stake.draw(); if (!depth) M.bird.draw(); prog.set({ uMode: 1, uCopse: [Z.cam.x, Z.cam.y, copse.on ? copse.r : 0] }); M.tree.forEach(m => m.draw()); if (copse.on) { prog.set({ uCopse: [0, 0, 0] }); M.oak.forEach(m => m.draw()); }
  }
  Z.live = function (dt, walk) { Z.now += dt; farmT -= dt; if (farmT <= 0) { farm(.25); farmT = .25; } travel(walk === undefined ? dt : walk); for (const p of puffs) { p.t += dt; p.h += p.rise * dt; p.x += dt * (.1 + p.w * .05); } puffs = puffs.filter(p => p.t < p.life);
    for (const g of ghosts) g.g += dt / (g.drown ? 1.1 : 1.8); ghosts = ghosts.filter(g => g.g < 1); for (const r of ruins) r.t += dt; if (ruins.length) { const live = []; for (const w of [S.you, S.them]) if (w) for (const h of w.houses) if (S.t - h.t < .5) live.push(h); ruins = ruins.filter(r => r.t < 55 && !live.some(h => Math.hypot(h.x - r.x, h.y - r.y) < .3)); } const ask = Z.asking && S.mark ? 1 : 0; Z.ghost += (ask - Z.ghost) * Math.min(1, dt * 7); Z.mark += ((S.level > .05 ? 0 : S.mark ? (S.t - S.markT < 11 ? 1 : .5) : 0) - Z.mark) * Math.min(1, dt * .8); };   // what goes on whether or not it is drawn
  Z.draw = function (dt, day, o) {
    o = o || {}; gather(dt); paint(); aim();
    const c = Z.cam, L = light(day, Z.storm, Z.sick), span = clamp(c.d * .68, 7, 62), hub = [c.x, height(clamp(c.x, 0, MW), clamp(c.y, 0, MH)), c.y], lv = M4.look(V3.add(hub, V3.mul(L.sun, 90)), hub, [0, 1, 0]), LP = M4.mul(M4.ortho(-span, span, -span, span, 10, 170), lv);
    const base = { uH: T.h, uState: T.state, uRoad: roadT.t, uTime: Z.now };
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.f); gl.viewport(0, 0, shadow.n, shadow.n); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 5); things(P.dThing, Object.assign({ uVP: LP }, base), true); gl.polygonOffset(5, 14); P.dTerrain.use({ uVP: LP, uH: T.h }); rough(); gl.disable(gl.POLYGON_OFFSET_FILL);
    const lit = Object.assign({ uVP: VP, uSun: L.sun, uSunC: L.c, uSky: L.sky, uGnd: L.gnd, uHaze: L.haze, uEye: eye, uStorm: Z.storm, uDusk: L.dusk, uFog: [c.d * 1.12, .42 / c.d], uShadow: shadow.t, uShadowM: LP, uNoise: T.noise }, base);
    gl.bindFramebuffer(gl.FRAMEBUFFER, msaa.f); gl.viewport(0, 0, W, Hh); gl.clearColor(...L.haze.map(v => { v *= .6; return Math.pow(clamp(v * (2.51 * v + .03) / (v * (2.43 * v + .59) + .14), 0, 1), 1 / 2.2); }), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    P.terrain.use(Object.assign({ uLight: T.light, uWater: T.water, uFlow: T.flow, uParcel: T.parcel, uLevel: S.level, uMark: [S.mark, Math.max(Z.mark, Z.ghost), Z.ghost], uZoom: c.d }, lit)); ground(); P.far.use(Object.assign({ uFar: T.far }, lit)); far();
    const w = o.watch; things(P.thing, Object.assign({ uTintA: [.50, .13, .10], uTintB: [.93, .84, .60], uGlow: 1, uPeek: w ? [w.x, height(w.x, w.y) + .06, w.y, 1] : [0, 0, 0, 0] }, lit));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (rv.length) { gl.bindVertexArray(rib.vao); gl.bindBuffer(gl.ARRAY_BUFFER, rib.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rv), gl.DYNAMIC_DRAW); P.ribbon.use({ uVP: VP, uTime: Z.now }); gl.drawArrays(gl.TRIANGLES, 0, rv.length / 9); rv = []; }
    P.puff.use({ uVP: VP, uRight: right, uUp: up }); M.puff.draw(); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, res.f); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); const q = half; gl.viewport(0, 0, q[0].w, q[0].h); for (let i = 0; i < 2; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, q[1].f); P.blur.use({ uT: i ? q[0].t : res.t, uD: [(1 + i) / q[0].w, 0] }); M.quad.draw(); gl.bindFramebuffer(gl.FRAMEBUFFER, q[0].f); P.blur.use({ uT: q[1].t, uD: [0, (1 + i) / q[0].h] }); M.quad.draw(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hh); P.post.use({ uT: res.t, uB: q[0].t, uNoise: T.noise, uRain: ease(.35, .9, Z.storm), uTime: Z.now % 60, uTilt: o.tilt === undefined ? .8 : o.tilt, uAspect: W / Hh, uFade: o.fade === undefined ? 1 : o.fade, uSick: Z.sick }); M.quad.draw(); gl.enable(gl.DEPTH_TEST);
  };
  return Z;
}
