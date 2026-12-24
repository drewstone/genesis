// A honeybee and a giant hornet, built from sections along the body. x forward, y left, z away from the bark. Centimetres.
// Colours are linear light. Parts let the vertex shader move legs, jaws, head, wings and abdomen.
const PART = { body: 0, leg: 1, gaster: 7, head: 8, jawL: 9, jawR: 10, antL: 11, antR: 12, wing: 13 };

function Mesh() { return { p: [], c: [], m: [], x: [], i: [], v(x, y, z, c, m) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); this.m.push(m[0], m[1], m[2], m[3]); return this.p.length / 3 - 1 } } }
// Rings of points along a path. f(k, a) may push a point about; col(k, a, x, y, z) paints it.
function loft(M, rings, seg, col, meta, f) {
  const ids = []; rings.forEach((r, k) => {
    const row = [], q = k / (rings.length - 1); if (r.ry < 1e-4) { const id = M.v(r.x, r.y || 0, r.z, col(q, 0, r), meta(q, 0)); for (let s = 0; s < seg; s++) row.push(id) }
    else for (let s = 0; s < seg; s++) { const a = s / seg * TAU, e = r.e || 1; let cy = Math.cos(a), cz = Math.sin(a); cy = Math.sign(cy) * Math.pow(Math.abs(cy), e); cz = Math.sign(cz) * Math.pow(Math.abs(cz), e); let P = r.B ? [r.x + r.B[0] * cy * r.ry + r.C[0] * cz * r.rz, r.y + r.B[1] * cy * r.ry + r.C[1] * cz * r.rz, r.z + r.B[2] * cy * r.ry + r.C[2] * cz * r.rz] : [r.x, (r.y || 0) + cy * r.ry, r.z + cz * r.rz]; if (f) P = f(P, q, a); row.push(M.v(P[0], P[1], P[2], col(q, a, r), meta(q, a))) } ids.push(row)
  });
  if (!rings[1].B && rings[rings.length - 1].x < rings[0].x) ids.reverse(); // built from front to back: turn it round, or the surface faces inwards and is lit from the wrong side
  for (let k = 0; k < ids.length - 1; k++) for (let s = 0; s < seg; s++) { const a = ids[k][s], b = ids[k][(s + 1) % seg], c = ids[k + 1][s], d = ids[k + 1][(s + 1) % seg]; if (a != b) M.i.push(a, b, c); if (c != d) M.i.push(b, d, c) }
}
// A jointed limb: straight pieces that thin out towards each joint.
function limb(j, fat) { const p = [], r = []; for (let k = 0; k < j.length - 1; k++) for (const t of [.05, .3, .62, .93]) { p.push([0, 1, 2].map(i => lerp(j[k][i], j[k + 1][i], t))); r.push(fat[k] * (.68 + .5 * Math.sin(Math.PI * Math.pow(t, .8)))) } p.push(j[j.length - 1]); r.push(fat[fat.length - 1] * .5); return { p, r } }
function tube(M, pts, rad, seg, col, meta, flatz = 1) { // pts: [x,y,z]
  const n = pts.length, rings = pts.map((p, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)]; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t); t = t.map(v => v / l); let u = Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0]; let B = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]; l = Math.hypot(...B); B = B.map(v => v / l); const C = [t[1] * B[2] - t[2] * B[1], t[2] * B[0] - t[0] * B[2], t[0] * B[1] - t[1] * B[0]]; return { x: p[0], y: p[1], z: p[2], ry: rad(k / (n - 1), k), rz: rad(k / (n - 1), k) * flatz, B, C } });
  const f = pts[0], l = pts[n - 1]; loft(M, [{ x: f[0], y: f[1], z: f[2], ry: 0 }, ...rings, { x: l[0], y: l[1], z: l[2], ry: 0 }], seg, col, meta)
}
function curve(ctrl, n) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n * (ctrl.length - 1), k = Math.min(ctrl.length - 2, t | 0), f = t - k, P = j => ctrl[Math.max(0, Math.min(ctrl.length - 1, j))], a = P(k - 1), b = P(k), c = P(k + 1), d = P(k + 2); o.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f))) } return o }
function ball(M, c, r, seg, rows, col, meta, tilt) { const R = []; for (let k = 0; k <= rows; k++) { const t = k / rows * Math.PI; R.push({ x: c[0] - Math.cos(t) * r[0], y: c[1], z: c[2], ry: Math.sin(t) * r[1], rz: Math.sin(t) * r[2] }) } loft(M, R, seg, col, meta, tilt) }
// Single-triangle hairs standing off a smooth surface, so fur breaks the outline.
function fur(M, R, n, pick, len, wid, col, part) { for (let i = 0; i < n; i++) { const { p, d } = pick(R); const t = [d[1] + .3, d[2] - .2, d[0]]; let s = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]]; const l = Math.hypot(...s) || 1; s = s.map(v => v / l * wid); const L = len * (.6 + R() * .7), b = [-.35 + R() * .3, (R() - .5) * .4, (R() - .5) * .4]; const c = col(p), k = c.map(v => v * .35); const a = M.v(p[0] - s[0], p[1] - s[1], p[2] - s[2], k, [part, 0, .12, 1]), e = M.v(p[0] + s[0], p[1] + s[1], p[2] + s[2], k, [part, 0, .12, 1]), f = M.v(p[0] + (d[0] + b[0]) * L, p[1] + (d[1] + b[1]) * L, p[2] + (d[2] + b[2]) * L, c, [part, 1, .12, 1]); M.i.push(a, e, f); M.furN = M.furN || []; M.furN.push([a, d], [e, d], [f, d]) } }

function finish(M) { // smooth normals, then shade each point by how much body stands round it
  const n = new Float32Array(M.p.length), p = M.p, I = M.i; for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += nx; n[q + 1] += ny; n[q + 2] += nz } }
  for (const [i, d] of M.furN || []) { n[i * 3] = d[0]; n[i * 3 + 1] = d[1]; n[i * 3 + 2] = d[2] } const V = p.length / 3, out = new Float32Array(V * 13);
  for (let i = 0; i < V; i++) { const l = Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) || 1; out.set([p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3] / l, n[i * 3 + 1] / l, n[i * 3 + 2] / l, M.c[i * 3], M.c[i * 3 + 1], M.c[i * 3 + 2], M.m[i * 4], M.m[i * 4 + 1], M.m[i * 4 + 2], M.m[i * 4 + 3]], i * 13) }
  // the furry triangles again, to be drawn as thin layers that thin out
  const fz = i => M.m[i * 4 + 3], K = []; for (let k = 0; k < I.length; k += 3) if ([0, 1, 2].every(q => fz(I[k + q]) > .15 && fz(I[k + q]) < .97)) K.push(I[k], I[k + 1], I[k + 2]);
  return { v: out, i: new Uint16Array([...I, ...K]), n: I.length, fur: K.length }
}
const mix3 = (a, b, t) => { t = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };

// ---------------------------------------------------------------- the hornet, four centimetres of her
function hornetModel() {
  const M = Mesh(), R = rng(5), OR = [.72, .19, .012], YE = [.84, .33, .022], DK = [.016, .007, .004], BR = [.085, .024, .009], hair = [.3, .14, .04];
  // head: wide as the body, heavy behind the eyes
  const hs = [[1.0, .26, .22, 0], [1.05, .5, .36, 0], [1.16, .63, .45, -.01], [1.32, .65, .47, -.03], [1.48, .58, .45, -.06], [1.61, .44, .38, -.1], [1.72, .3, .28, -.15], [1.79, .17, .17, -.19], [1.81, 0, 0, -.2]].map(h => ({ x: h[0], ry: h[1], rz: h[2], z: h[3] + .06, e: .86 }));
  loft(M, hs, 26, (q, a, r) => { const top = Math.sin(a), side = Math.abs(Math.cos(a)); let c = mix3(OR, YE, .35 + .5 * side); if (r.x > 1.6) c = mix3(c, YE, .7); if (q < .1) c = mix3(c, BR, .8); return mix3(c, [.5, .14, .012], sm(.75, 1, top) * .5) }, () => [PART.head, 0, .5, .08], (P, q, a) => { const c = Math.abs(Math.cos(a)); if (Math.sin(a) > .3) P[2] -= Math.exp(-Math.pow(P[1] / .07, 2)) * .03; if (P[0] > 1.5 && Math.sin(a) > -.3) P[0] += Math.exp(-Math.pow((P[1]) / .16, 2)) * .03; return P });
  for (const s of [1, -1]) {
    ball(M, [1.44, s * .49, .12], [.18, .14, .3], 14, 10, () => [.012, .005, .004], () => [PART.head, 0, 1, 0], P => { const z = P[2] - .13; P[0] += -z * .22 - .1 * z * z; P[1] -= s * Math.max(0, z) * .35; return P }); // eye, curved round the face
    const jaw = curve([[1.58, s * .3, -.18], [1.78, s * .36, -.25], [1.96, s * .27, -.3], [2.03, s * .1, -.33], [2.02, s * -.02, -.34]], 10); tube(M, jaw, t => .15 * (1 - t * .62) + .012 + .02 * Math.max(0, Math.sin(t * 24)) * sm(.5, .7, t), 9, t => mix3(OR, DK, sm(.42, .7, t)), () => [s > 0 ? PART.jawL : PART.jawR, 0, .85, 0], .55);
    const an = [...curve([[1.7, s * .1, .13], [1.82, s * .24, .3], [1.94, s * .44, .46]], 4), ...curve([[2.0, s * .48, .46], [2.22, s * .6, .4], [2.5, s * .74, .24], [2.74, s * .8, .02]], 11)]; tube(M, an, t => t < .28 ? .042 : .037 + .006 * Math.sin(t * 90), 7, t => t < .3 ? OR : mix3([.33, .1, .02], [.08, .03, .014], sm(.35, .7, t)), t => [s > 0 ? PART.antL : PART.antR, t, .35, 0]);
  }
  for (const [x, y] of [[1.4, 0], [1.33, .075], [1.33, -.075]]) ball(M, [x, y, .5], [.035, .035, .035], 7, 5, () => [.02, .008, .004], () => [PART.head, 0, 1, 0]);
  // thorax: collar, back, shield, all darker than the head
  const th = [[1.0, .2, .2, .02], [.94, .36, .36, .03], [.8, .47, .46, .05], [.6, .54, .53, .06], [.36, .56, .55, .07], [.14, .54, .53, .07], [-.04, .47, .48, .06], [-.18, .4, .42, .02], [-.32, .3, .32, -.05], [-.42, .15, .17, -.1], [-.46, 0, 0, -.12]].map(h => ({ x: h[0], ry: h[1], rz: h[2], z: h[3] }));
  loft(M, th, 24, (q, a, r) => { const t = Math.sin(a); let c = mix3(DK, [.05, .018, .008], .5); if (r.x > .74 && t > -.1) c = mix3(c, [.3, .085, .014], .6); if (r.x < .12 && r.x > -.16 && t > .55) c = mix3(c, [.36, .11, .018], .8); return c }, () => [PART.body, 0, .3, .85], (P, q, a) => { const t = Math.sin(a), g = x => Math.exp(-Math.pow((P[0] - x) / .035, 2)); if (t > 0) P[2] -= t * (g(.12) * .06 + g(-.1) * .05 + Math.exp(-Math.pow((Math.abs(P[1]) - .2) / .03, 2)) * .02 * sm(.8, .5, P[0])); return P });
  const onT = R => { for (; ;) { const x = -.35 + R() * 1.25, a = R() * TAU, k = th.findIndex(t => t.x < x); if (k < 1) continue; const A = th[k - 1], B = th[k], f = (A.x - x) / (A.x - B.x), ry = lerp(A.ry, B.ry, f), rz = lerp(A.rz, B.rz, f), z = lerp(A.z, B.z, f), c = Math.cos(a), s = Math.sin(a); return { p: [x, c * ry * .99, z + s * rz * .99], d: [.0, c, s] } } };
  fur(M, R, 420, onT, .13, .0045, () => mix3(hair, [.2, .09, .03], R()), PART.body);
  fur(M, R, 90, R => { const y = (R() - .5) * .8, x = 1.06 + R() * .55; return { p: [x, y, .42 + .06 - y * y * .5 - Math.pow(x - 1.3, 2) * .5], d: [.1, y * .8, .9] } }, .07, .003, () => hair, PART.head);
  // waist and abdomen: six overlapping plates, each lit along its rear edge
  loft(M, [[-.42, .13, .15, -.1], [-.52, .085, .1, -.13], [-.62, .11, .13, -.12], [-.7, .16, .18, -.08]].map(h => ({ x: h[0], ry: h[1], rz: h[2], z: h[3] })), 12, () => DK, () => [PART.gaster, 0, .6, 0]);
  const gl = 2.12, prof = t => .63 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * .97 + .03, 0, 1), .72)), .62), cuts = [0, .17, .37, .56, .73, .88, 1.001], rows = 44, gs = [];
  for (let k = 0; k <= rows; k++) { const t = k / rows, j = cuts.findIndex((c, i) => t >= c && t < cuts[i + 1]), f = (t - cuts[j]) / (cuts[j + 1] - cuts[j]), step = .018 * f - .012; const r = Math.max(0, prof(t) + (k && k < rows ? step : 0)); gs.push({ x: -.64 - t * gl, ry: k == rows ? 0 : Math.max(.03, r), rz: k == rows ? 0 : Math.max(.03, r * .92), z: -.05 + .06 * Math.sin(t * 3) - t * t * .3, j, f, e: .97 }) }
  loft(M, gs, 28, (q, a, r) => { const s = Math.sin(a), w = .06 * Math.sin(a * 2 + r.j) + .05 * Math.cos(a * 4); const edge = [.8, .52, .62, .62, .5, .05][r.j] || .1; let c = mix3(DK, BR, sm(0, .5, r.f) * .5); c = mix3(c, r.j == 1 ? YE : OR, sm(edge + w - .05, edge + w + .05, r.f)); if (r.j == 5) c = mix3(OR, YE, .4); if (s < -.4) c = mix3(c, BR, .4); return mix3(c, [.01, .004, .002], sm(.955, 1, r.f) * .8 * (r.j < 5 ? 1 : 0)) }, q => [PART.gaster, q, .82, 0]);
  tube(M, [[-2.72, 0, -.33], [-2.84, 0, -.38], [-2.95, 0, -.44]], t => .03 * (1 - t) + .004, 6, () => [.03, .01, .005], () => [PART.gaster, 1, .9, 0]);
  // legs
  const hips = [[.62, .27, -.36], [.24, .3, -.4], [-.12, .28, -.4]];
  const joints = [[[.62, .24, -.34], [.74, .42, -.3], [1.1, .86, .12], [1.5, 1.16, -.58], [1.68, 1.26, -.77], [1.86, 1.34, -.79], [2.04, 1.38, -.8]], [[.24, .26, -.38], [.26, .46, -.32], [.36, 1.08, .16], [.2, 1.62, -.56], [.14, 1.82, -.77], [.08, 1.98, -.79], [.0, 2.14, -.8]], [[-.12, .24, -.38], [-.22, .44, -.3], [-.68, 1.04, .26], [-1.38, 1.52, -.5], [-1.6, 1.64, -.77], [-1.82, 1.74, -.79], [-2.04, 1.8, -.8]]];
  joints.forEach((c, k) => { for (const s of [1, -1]) { const l = limb(c.map(p => [p[0], p[1] * s, p[2]]), [.1, .088, .058, .036, .03, .026]), n = l.p.length + 1; tube(M, l.p, (t, i) => l.r[i], 7, t => t < .36 ? mix3(DK, BR, t * 2) : t < .52 ? mix3(BR, [.2, .055, .011], t) : [.32, .1, .016], t => [PART.leg + k * 2 + (s > 0 ? 0 : 1), t, .6, .12]) } });
  return { mesh: finish(M), hips: hips.flatMap(h => [h, [h[0], -h[1], h[2]]]), piv: { gaster: [-.5, 0, -.12], head: [1.02, 0, .05], jaw: [1.64, .26, -.2], ant: [1.7, .1, .13] }, ground: -.8, wing: { root: [.42, .4, .42], len: 3.05, wide: .92 } }
}

// ---------------------------------------------------------------- the bee, twelve millimetres, seen by the thousand
function beeModel(lod) {
  const M = Mesh(), R = rng(9), HI = lod < 1, DK = [.018, .01, .007], AM = [.40, .15, .03], HR = [.34, .22, .11], PALE = [.62, .43, .22]; const sg = [9, 6, 5][lod];
  loft(M, [[.3, .05, .05, .0], [.34, .155, .14, 0], [.41, .19, .155, -.02], [.49, .15, .14, -.05], [.54, .07, .08, -.09], [.55, 0, 0, -.1]].map(h => ({ x: h[0], ry: h[1], rz: h[2], z: h[3] })), sg, () => [.05, .025, .013], () => [PART.head, 0, .4, .35]);
  if (HI) for (const s of [1, -1]) { ball(M, [.42, s * .15, .02], [.075, .055, .11], 6, 4, () => [.01, .006, .005], () => [PART.head, 0, 1, 0]); tube(M, [[.52, s * .04, .06], [.58, s * .1, .15], [.74, s * .17, .13], [.86, s * .21, .04]], () => .016, 3, () => [.03, .014, .008], t => [s > 0 ? PART.antL : PART.antR, t, .3, 0]) }
  const th = [[.3, .06, .07, .02], [.26, .17, .17, .03], [.13, .225, .22, .04], [-.02, .215, .215, .04], [-.12, .13, .14, 0], [-.16, .05, .05, -.02]].map(h => ({ x: h[0], ry: h[1], rz: h[2], z: h[3] }));
  loft(M, th, sg, (q, a) => mix3([.09, .05, .025], [.23, .14, .06], .5 + .5 * Math.sin(a)), () => [PART.body, 1, .12, .6]);
  if (HI) fur(M, R, 150, R => { const a = R() * TAU, x = -.1 + R() * .36, r = .21 * Math.sqrt(1 - Math.pow((x - .08) / .26, 2) * .5), c = Math.cos(a), s = Math.sin(a); return { p: [x, c * r, .04 + s * r], d: [-.5 + R() * .5, c + R() * .5 - .25, s + R() * .5 - .25] } }, .055, .0065, () => HR, PART.body);
  const g = [], ts = lod == 1 ? [0, ...[0, 1, 2, 3, 4].flatMap(m => [(m + .2) / 5.2, (m + .86) / 5.2]), 1] /* few rings, so each one sits on a band, or the simple bee has no stripes */ : Array.from({ length: [14, 0, 5][lod] }, (_, k, n = [13, 0, 4][lod]) => k / n), rows = ts.length - 1; for (let k = 0; k <= rows; k++) { const t = ts[k], r = .21 * Math.pow(Math.sin(Math.PI * Math.pow(t * .95 + .05, .7)), .6); g.push({ x: -.17 - t * .66, ry: k == rows ? 0 : Math.max(.03, r), rz: k == rows ? 0 : Math.max(.03, r * .93), z: .0 + .03 * Math.sin(t * 3) - t * t * .1, t }) }
  loft(M, g, sg, (q, a, r) => { const b = (r.t * 5.2) % 1, up = Math.sin(a); let c = r.t < .42 ? mix3(DK, AM, .85) : mix3(DK, AM, .22); c = mix3(c, b < .34 ? PALE : c, .75 * (r.t > .1 && r.t < .9 ? 1 : 0)); if (b > .72) c = mix3(c, DK, .85); return up < -.3 ? mix3(c, AM, .25) : c }, q => [PART.gaster, q, .55, .15]);
  const L = [[[.2, .1, -.1], [.36, .27, .02], [.46, .36, -.22], [.54, .4, -.27]], [[.06, .11, -.12], [.06, .33, .04], [.03, .46, -.22], [-.02, .54, -.27]], [[-.06, .11, -.12], [-.2, .3, .06], [-.38, .42, -.2], [-.5, .47, -.27]]], hips = L.map(l => l[0]);
  if (lod < 2) L.forEach((c, k) => { for (const s of [1, -1]) tube(M, c.map(p => [p[0], p[1] * s, p[2]]), t => (k == 2 && t > .4 && t < .8 ? .036 : .026) - t * .012, 3, t => k == 2 && t > .3 ? [.12, .055, .02] : [.045, .02, .01], t => [PART.leg + k * 2 + (s > 0 ? 0 : 1), t, .4, 0]) });
  return { mesh: finish(M), hips: hips.flatMap(h => [h, [h[0], -h[1], h[2]]]), piv: { gaster: [-.15, 0, 0], head: [.3, 0, 0], jaw: [0, 0, 0], ant: [.52, .04, .06] }, ground: -.27, wing: { root: [.12, .15, .2], len: .92, wide: .32 } }
}
// Fore and hind wing on one card: s runs from the root to the tip, t across. The shader draws the outline and veins.
function wingModel() { const v = [], i = []; let n = 0; for (const s of [1, -1]) { for (let a = 0; a <= 4; a++) for (let b = 0; b <= 2; b++) v.push(a / 4, b / 2, s); for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) { const k = n + a * 3 + b; i.push(k, k + 1, k + 3, k + 1, k + 4, k + 3) } n += 15 } return { v: new Float32Array(v), i: new Uint16Array(i), n: i.length } }
