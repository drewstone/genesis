/* Everything that stands on the ground, built from code. One unit is 100 m on the map; houses and
   people are drawn about three times life size so they can be seen, as on any illustrated map.
   Each vertex is place, normal, and (material, u, v). The materials are painted in the shader. */
const MAT = { plaster: 0, thatch: 1, tile: 2, stone: 3, wood: 4, leaf: 5, cloth: 6, lead: 7, fur: 8, slate: 9, dark: 10, lancet: 11, straw: 12, skin: 13, horse: 14, hose: 15, wool: 16, grass: 17, reed: 18 };
const lerp_ = (a, b, t) => a + (b - a) * t;
function Shape() { this.v = []; }
Shape.prototype = {
  tri(a, b, c, m, ua, ub, uc, n) { n = n || V3.norm(V3.cross(V3.sub(b, a), V3.sub(c, a))); for (const [p, u] of [[a, ua || [0, 0]], [b, ub || [1, 0]], [c, uc || [0, 1]]]) this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], m, u[0], u[1]); },
  quad(a, b, c, d, m, w, h) { const W = w === undefined ? Math.hypot(...V3.sub(b, a)) : w, H = h === undefined ? Math.hypot(...V3.sub(d, a)) : h; this.tri(a, b, c, m, [0, 0], [W, 0], [W, H]); this.tri(a, c, d, m, [0, 0], [W, H], [0, H]); },
  box(x0, y0, z0, x1, y1, z1, m, top) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], m); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], m);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], m); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], m);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top === undefined ? m : top);
  },
  // a pitched roof whose ridge runs along x, or along z when `turn`
  roof(x0, z0, x1, z1, y, rise, o, m, wall, turn, hip) {
    const P = turn ? (a, h, b) => [b, h, a] : (a, h, b) => [a, h, b], f = turn; if (turn) { [x0, z0, x1, z1] = [z0, x0, z1, x1]; }
    const zc = (z0 + z1) / 2, k = rise / ((z1 - z0) / 2), yo = y - o * k, xi = hip ? (z1 - z0) * hip : 0, q = (a, b, c, d, mm) => f ? this.quad(b, a, d, c, mm) : this.quad(a, b, c, d, mm), t = (a, b, c, mm) => f ? this.tri(b, a, c, mm, [.2, 0], [0, 0], [.1, .2]) : this.tri(a, b, c, mm, [0, 0], [.2, 0], [.1, .2]);
    q(P(x0 - o, yo, z1 + o), P(x1 + o, yo, z1 + o), P(x1 + o - xi, y + rise, zc), P(x0 - o + xi, y + rise, zc), m);
    q(P(x1 + o, yo, z0 - o), P(x0 - o, yo, z0 - o), P(x0 - o + xi, y + rise, zc), P(x1 + o - xi, y + rise, zc), m);
    if (hip) { t(P(x1 + o, yo, z1 + o), P(x1 + o, yo, z0 - o), P(x1 + o - xi, y + rise, zc), m); t(P(x0 - o, yo, z0 - o), P(x0 - o, yo, z1 + o), P(x0 - o + xi, y + rise, zc), m); }
    else { t(P(x1, y, z1), P(x1, y, z0), P(x1, y + rise, zc), wall); t(P(x0, y, z0), P(x0, y, z1), P(x0, y + rise, zc), wall); }
  },
  cone(x, y, z, r, h, n, m, r2) { for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, b = (i + 1.5) / n * 6.2832, A = [x + Math.cos(a) * r, y, z + Math.sin(a) * r], B = [x + Math.cos(b) * r, y, z + Math.sin(b) * r]; if (r2) { const C = [x + Math.cos(b) * r2, y + h, z + Math.sin(b) * r2], D = [x + Math.cos(a) * r2, y + h, z + Math.sin(a) * r2]; this.quad(B, A, D, C, m); } else this.tri(B, A, [x, y + h, z], m, [0, 0], [r, 0], [r / 2, h]); } },
  // a lumpy ball, for leaves, sheep and sacks
  blob(x, y, z, rx, ry, rz, m, seed, detail, rough) {
    const t = 1.618, P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(V3.norm);
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map(f => f.map(i => P[i]));
    for (let k = 0; k < detail; k++) F = F.flatMap(([a, b, c]) => { const d = V3.norm(V3.add(a, b)), e = V3.norm(V3.add(b, c)), g = V3.norm(V3.add(c, a)); return [[a, d, g], [d, b, e], [g, e, c], [d, e, g]]; });
    const lump = p => 1 + (rough || 0) * (Math.sin(p[0] * 5.1 + seed) * Math.sin(p[1] * 4.3 + seed * 1.7) + Math.sin(p[2] * 6.2 + seed * 2.3) * .6);
    for (const f of F) { if ((f[0][1] + f[1][1] + f[2][1]) < -1.9) continue; for (const p of f) { const l = lump(p), n = V3.norm([p[0] / rx, p[1] / ry, p[2] / rz]); this.v.push(x + p[0] * rx * l, y + p[1] * ry * l, z + p[2] * rz * l, n[0], n[1], n[2], m, p[0] + seed, p[1]); } }
  },
  arr() { return new Float32Array(this.v); }
};
const MODELS = {
  // 0 thatched cottage, 1 timbered house, 2 hall with a cross wing, 3 a row under one roof, 4 barn
  houses(cover) {
    const T = cover, out = []; let s;
    s = new Shape(); s.box(-.15, 0, -.085, .15, .086, .085, MAT.plaster); s.roof(-.15, -.085, .15, .085, .09, .125, .03, MAT.thatch, MAT.plaster, false, .32); s.box(-.03, 0, .085, .02, .065, .092, MAT.dark); s.box(.15, 0, -.06, .22, .05, .05, MAT.wood, MAT.thatch); out.push(s.arr());
    s = new Shape(); s.box(-.13, 0, -.095, .13, .1, .095, MAT.plaster); s.box(-.145, .1, -.11, .145, .19, .115, MAT.plaster); s.roof(-.145, -.11, .145, .115, .19, .15, .02, T, MAT.plaster); s.box(-.02, 0, .095, .035, .075, .1, MAT.dark); s.box(.07, .22, -.03, .11, .39, .01, MAT.stone); out.push(s.arr());
    s = new Shape(); s.box(-.19, 0, -.08, .1, .12, .08, MAT.plaster); s.roof(-.19, -.08, .1, .08, .12, .125, .02, T, MAT.plaster); s.box(.07, 0, -.13, .21, .19, .13, MAT.plaster); s.roof(.07, -.13, .21, .13, .19, .125, .02, T, MAT.plaster, true); s.box(-.08, 0, .08, -.03, .07, .087, MAT.dark); s.box(-.17, .2, -.02, -.13, .3, .02, MAT.stone); out.push(s.arr());
    s = new Shape(); s.box(-.2, 0, -.085, .2, .15, .085, MAT.plaster); s.roof(-.2, -.085, .2, .085, .15, .13, .018, T, MAT.plaster); s.roof(-.13, 0, -.03, .1, .16, .08, .012, T, MAT.plaster, true); s.roof(.05, 0, .15, .1, .16, .08, .012, T, MAT.plaster, true); for (const x of [-.15, -.02, .11]) s.box(x, 0, .085, x + .035, .065, .09, MAT.dark); out.push(s.arr());
    s = new Shape(); s.box(-.17, 0, -.09, .17, .09, .09, MAT.wood); s.roof(-.17, -.09, .17, .09, .085, .15, .035, MAT.thatch, MAT.wood, false, .22); s.box(-.05, 0, .09, .05, .1, .1, MAT.dark); out.push(s.arr());
    return out;
  },
  // the inn: the first house, a little bigger, with a yard and a sign you can find
  inn() { const s = new Shape(); s.box(-.17, 0, -.1, .17, .11, .1, MAT.plaster); s.box(-.185, .11, -.115, .185, .21, .12, MAT.plaster); s.roof(-.185, -.115, .185, .12, .21, .16, .025, MAT.tile, MAT.plaster); s.box(-.29, 0, -.1, -.17, .09, .08, MAT.wood); s.roof(-.29, -.1, -.17, .08, .09, .09, .02, MAT.thatch, MAT.wood, true); s.box(-.03, 0, .1, .03, .085, .106, MAT.dark); s.box(.1, .25, -.02, .145, .44, .025, MAT.stone); s.box(.2, 0, .13, .212, .27, .142, MAT.wood); s.box(.2, .255, .13, .29, .267, .142, MAT.wood); s.box(.215, .16, .132, .285, .245, .14, MAT.cloth); return s.arr(); },
  // a church that grows: 0 chapel, 1 parish church, 2 minster, 3 cathedral with the spire
  church(k) {
    const s = new Shape(), L = [.24, .36, .62, .9][k], w = [.07, .085, .11, .125][k], h = [.12, .16, .25, .33][k], cover = k < 2 ? MAT.tile : MAT.lead;
    s.box(-L, 0, -w, L, h, w, MAT.lancet); s.roof(-L, -w, L, w, h, w * 1.35, .008, cover, MAT.lancet);
    if (k > 0) for (const z of [-1, 1]) { const a = Math.min(z * w, z * w * 1.75), b = Math.max(z * w, z * w * 1.75); s.box(-L, 0, a, L * .45, h * .52, b, MAT.lancet); s.quad(...(z > 0 ? [[-L, h * .52, b], [L * .45, h * .52, b], [L * .45, h * .72, a], [-L, h * .72, a]] : [[L * .45, h * .52, a], [-L, h * .52, a], [-L, h * .72, b], [L * .45, h * .72, b]]), cover); }
    if (k > 1) for (const [x, t] of k > 2 ? [[.05, 2.9], [.47, 2.2]] : [[.08, 2.5]]) { s.box(x - w * .8, 0, -w * t, x + w * .8, h, w * t, MAT.lancet); s.roof(x - w * .8, -w * t, x + w * .8, w * t, h, w * 1.1, .006, cover, MAT.lancet, true); }
    if (k > 1) for (let i = 0; i < 9; i++) for (const z of [-1, 1]) { const x = -L + .03 + i * L * .16; s.box(x - .008, 0, z * w * 1.75 - .02, x + .008, h * .6, z * w * 1.75 + .02, MAT.stone); }
    const tx = k > 1 ? (k > 2 ? .05 : .08) : -L - w * .7, tw = [0, .08, .1, .115][k], th = [0, .34, .5, .72][k];
    if (!k) { s.box(-L - .01, h * .9, -.02, -L + .03, h + .19, .02, MAT.stone); s.cone(-L + .01, h + .19, 0, .035, .06, 4, MAT.tile); }
    else { s.box(tx - tw, 0, -tw, tx + tw, th, tw, MAT.lancet, MAT.lead); for (const a of [-1, 1]) for (const b of [-1, 1]) s.cone(tx + a * tw * .86, th, b * tw * .86, tw * .18, tw * .9, 6, MAT.stone); if (k === 1) s.cone(tx, th, 0, tw * 1.1, .18, 4, MAT.tile); if (k === 2) s.cone(tx, th, 0, tw * .85, .34, 8, MAT.lead); if (k === 3) { s.cone(tx, th, 0, tw * .92, 1.5, 8, MAT.stone); for (const y of [.35, .75, 1.1]) s.cone(tx, th + y, 0, tw * .92 * (1 - y / 1.5) + .008, .03, 8, MAT.stone, tw * .92 * (1 - (y + .03) / 1.5) + .008); } }
    return s.arr();
  },
  // Wilton's abbey: round-arched, squat towered
  abbey() { const s = new Shape(), w = .12, h = .24, L = .6; s.box(-L, 0, -w, L, h, w, MAT.lancet); s.roof(-L, -w, L, w, h, .12, .008, MAT.slate, MAT.lancet); for (const z of [-1, 1]) { const a = Math.min(z * w, z * w * 1.7), b = Math.max(z * w, z * w * 1.7); s.box(-L, 0, a, L, .12, b, MAT.lancet, MAT.slate); } s.box(.0, 0, -.3, .2, h, .3, MAT.lancet); s.roof(0, -.3, .2, .3, h, .1, .008, MAT.slate, MAT.lancet, true); s.box(-.02, 0, -.12, .22, .5, .12, MAT.lancet, MAT.lead); s.cone(.1, .5, 0, .16, .16, 4, MAT.slate); s.box(-.3, 0, .24, .0, .13, .34, MAT.stone); s.roof(-.3, .24, 0, .34, .13, .07, .01, MAT.slate, MAT.stone); s.box(-.4, 0, .24, -.3, .13, .7, MAT.stone); s.roof(-.4, .24, -.3, .7, .13, .07, .01, MAT.slate, MAT.stone, true); s.box(-.3, 0, .6, .1, .13, .7, MAT.stone); s.roof(-.3, .6, .1, .7, .13, .07, .01, MAT.slate, MAT.stone); return s.arr(); },
  // Old Sarum: the king's castle on its mound, and the wall
  castle() { const s = new Shape(); s.box(-.17, 0, -.15, .17, .42, .15, MAT.stone, MAT.lead); for (const a of [-1, 1]) for (const b of [-1, 1]) { s.box(a * .17 - .04, 0, b * .15 - .04, a * .17 + .04, .5, b * .15 + .04, MAT.stone, MAT.lead); s.cone(a * .17, .5, b * .15, .05, .08, 4, MAT.slate); } const n = 22, r = .52; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, q, y) => [Math.cos(t) * q, y, Math.sin(t) * q]; s.quad(p(b, r, -.1), p(a, r, -.1), p(a, r, .16), p(b, r, .16), MAT.stone); s.quad(p(a, r - .04, -.1), p(b, r - .04, -.1), p(b, r - .04, .16), p(a, r - .04, .16), MAT.stone); s.quad(p(a, r, .16), p(a, r - .04, .16), p(b, r - .04, .16), p(b, r, .16), MAT.stone); if (i % 4 === 0) { const c = p(a, r - .02, 0); s.box(c[0] - .045, -.1, c[2] - .045, c[0] + .045, .26, c[2] + .045, MAT.stone, MAT.lead); } } return s.arr(); },
  // bridges run along x and are stretched to the river's width; 0 timber, 1 stone
  bridge(stone) {
    const s = new Shape(), n = 12, up = x => .055 + (stone ? .075 : .035) * (1 - x * x * 4), w = stone ? .085 : .06, m = stone ? MAT.stone : MAT.wood;
    for (let i = 0; i < n; i++) { const a = i / n - .5, b = (i + 1) / n - .5; s.quad([a, up(a), w], [b, up(b), w], [b, up(b), -w], [a, up(a), -w], stone ? MAT.stone : MAT.wood);
      for (const z of [-1, 1]) { const y0 = up(a), y1 = up(b), h = stone ? .035 : .012; const A = [a, y0 + h, z * w], B = [b, y1 + h, z * w]; let lo = stone ? x => { const t = ((x + .5) * 3 % 1 + 1) % 1; return -.12 + .15 * Math.sqrt(Math.max(0, 1 - Math.pow((t - .5) / .4, 2))); } : x => up(x) - .02; const C = [b, lo(b - .001), z * w], D = [a, lo(a + .001), z * w]; if (z > 0) s.quad(D, C, B, A, m, 1 / n, .15); else s.quad(C, D, A, B, m, 1 / n, .15); } }
    if (stone) for (const x of [-1 / 6, 1 / 6]) s.box(x - .035, -.14, -w - .03, x + .035, .02, w + .03, MAT.stone);
    else for (let i = 0; i <= 5; i++) { const x = i / 5 - .5; for (const z of [-w, w]) { s.box(x - .012, -.14, z - .008, x + .012, up(x) + .075, z + .008, MAT.wood); } if (i < 5) for (const z of [-w, w]) { const x2 = x + .2; s.quad([x, up(x) + .06, z + .004], [x2, up(x2) + .06, z + .004], [x2, up(x2) + .072, z + .004], [x, up(x) + .072, z + .004], MAT.wood); s.quad([x2, up(x2) + .06, z - .004], [x, up(x) + .06, z - .004], [x, up(x) + .072, z - .004], [x2, up(x2) + .072, z - .004], MAT.wood); } }
    return s.arr();
  },
  // legs are made of horse or hose, and the shader swings them
  horse(s, x, z, k) {
    const m = MAT.horse, X = v => x + v * k, Y = v => v * k, Q = v => z + v * k; s.blob(X(0), Y(.043), z, .031 * k, .0135 * k, .0115 * k, m, 3, 1, .02); s.blob(X(-.02), Y(.045), z, .014 * k, .0135 * k, .012 * k, m, 3, 0, 0);
    for (const q of [-1, 1]) { const w = .0045; s.quad([X(.02), Y(.044), Q(q * w * 1.3)], [X(.031), Y(.036), Q(q * w * 1.3)], [X(.045), Y(.066), Q(q * w * .8)], [X(.036), Y(.072), Q(q * w * .8)], m); } s.quad([X(.031), Y(.036), Q(.006)], [X(.031), Y(.036), Q(-.006)], [X(.045), Y(.066), Q(-.0036)], [X(.045), Y(.066), Q(.0036)], m);
    s.box(X(.034), Y(.071), Q(-.0012), X(.0375), Y(.079), Q(.0012), MAT.dark); s.quad([X(.018), Y(.053), Q(0)], [X(.036), Y(.073), Q(0)], [X(.032), Y(.0745), Q(0)], [X(.013), Y(.056), Q(0)], MAT.dark);   // ears and mane
    s.quad([X(.036), Y(.073), Q(.0042)], [X(.0375), Y(.063), Q(.0042)], [X(.058), Y(.056), Q(.0028)], [X(.057), Y(.063), Q(.0028)], m); s.quad([X(.0375), Y(.063), Q(-.0042)], [X(.036), Y(.073), Q(-.0042)], [X(.057), Y(.063), Q(-.0028)], [X(.058), Y(.056), Q(-.0028)], m); s.quad([X(.036), Y(.073), Q(-.0042)], [X(.036), Y(.073), Q(.0042)], [X(.057), Y(.063), Q(.0028)], [X(.057), Y(.063), Q(-.0028)], m); s.box(X(.056), Y(.0555), Q(-.0027), X(.0595), Y(.0625), Q(.0027), MAT.dark);
    for (const [a, q] of [[-.026, 1], [-.022, -1], [.019, 1], [.023, -1]]) s.box(X(a - .003), 0, Q(q * .0062 - .0027), X(a + .003), Y(.038), Q(q * .0062 + .0027), m); s.quad([X(-.033), Y(.05), Q(-.002)], [X(-.033), Y(.05), Q(.002)], [X(-.04), Y(.017), Q(.0025)], [X(-.04), Y(.017), Q(-.0025)], MAT.dark);
  },
  person(s, x, y, z, sit) {
    if (!sit) for (const q of [-1, 1]) s.box(x - .0032, y, z + q * .005 - .003, x + .0038, y + .031, z + q * .005 + .003, MAT.hose); const b = y + (sit ? 0 : .022);
    s.cone(x, b, z, .0132, .017, 8, MAT.wool, .0088); s.cone(x, b + .017, z, .0088, .017, 8, MAT.wool, .0098); s.cone(x, b + .017, z, .0095, .0022, 8, MAT.dark, .0095); s.cone(x, b + .034, z, .0098, .005, 8, MAT.wool, .004);
    for (const q of [-1, 1]) s.box(x - .003 + q * .002, b + .012, z + q * .011 - .0025, x + .003 + q * .002, b + .034, z + q * .011 + .0025, MAT.wool);
    s.cone(x, b + .033, z, .0128, .0085, 8, MAT.cloth, .0045); s.blob(x + .0005, b + .044, z, .0056, .0068, .0054, MAT.skin, 2, 1, 0); s.cone(x - .001, b + .0465, z, .0095, .001, 9, MAT.straw, .0088); s.cone(x - .001, b + .0475, z, .0058, .0056, 8, MAT.straw, .0035); s.cone(x - .001, b + .053, z, .0035, .001, 6, MAT.straw);
  },
  wheel(s, x, y, z, r) { const n = 12; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, q, w) => [x + Math.cos(t) * q, y + Math.sin(t) * q, z + w]; for (const w of [-.0025, .0025]) s.quad(p(a, r * .8, w), p(b, r * .8, w), p(b, r, w), p(a, r, w), MAT.wood); s.quad(p(a, r, -.0025), p(b, r, -.0025), p(b, r, .0025), p(a, r, .0025), MAT.dark); if (i % 2 === 0) s.quad(p(a - .09, r * .1, 0), p(a + .09, r * .1, 0), p(a + .06, r * .84, 0), p(a - .06, r * .84, 0), MAT.wood); } s.box(x - .005, y - .005, z - .005, x + .005, y + .005, z + .005, MAT.dark); },
  cart() {
    const s = new Shape(), n = 8, x0 = -.082, x1 = .03; s.box(x0, .03, -.026, x1, .034, .026, MAT.wood); for (const q of [-1, 1]) { const A = [x0, .033, q * .026], B = [x1, .033, q * .026], C = [x1 + .004, .056, q * .033], D = [x0 - .004, .056, q * .033]; s.quad(A, B, C, D, MAT.wood); for (let i = 0; i <= 4; i++) { const x = lerp_(x0, x1, i / 4); s.box(x - .0015, .03, q * .033 - .0015, x + .0015, .06, q * .033 + .0015, MAT.wood); } } s.quad([x0, .033, -.026], [x0, .033, .026], [x0 - .004, .056, .033], [x0 - .004, .056, -.033], MAT.wood);
    const hoop = (i, k) => { const t = i / n * Math.PI; return [Math.cos(t) * .033 * k, .056 + Math.sin(t) * .044 * k]; }, sag = j => 1 - .05 * (j % 2), m = 6;     // a canvas tilt over hoops, sagging between them
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const xa = lerp_(x0 - .006, x1 + .006, j / m), xb = lerp_(x0 - .006, x1 + .006, (j + 1) / m), a = hoop(i, sag(j)), b = hoop(i + 1, sag(j)), c = hoop(i + 1, sag(j + 1)), d = hoop(i, sag(j + 1)); s.quad([xa, a[1], a[0]], [xb, d[1], d[0]], [xb, c[1], c[0]], [xa, b[1], b[0]], MAT.cloth); }
    for (let i = 0; i < n; i++) { const a = hoop(i, .97), b = hoop(i + 1, .97); s.tri([x0, a[1], a[0]], [x0, b[1], b[0]], [x0 + .004, .056, 0], MAT.dark); s.tri([x1, a[1], a[0]], [x1, b[1], b[0]], [x1 - .004, .056, 0], MAT.dark); }
    for (const z of [-.037, .037]) for (const x of [-.056, .006]) MODELS.wheel(s, x, .021, z, .021); for (const z of [-.017, .017]) s.box(.02, .035, z - .0015, .1, .038, z + .0015, MAT.wood); MODELS.horse(s, .078, 0, .92); MODELS.person(s, .058, 0, .034, false); return s.arr();
  },
  walker() { const s = new Shape(); MODELS.person(s, 0, 0, 0, false); s.box(.011, 0, .0125, .0132, .072, .0147, MAT.wood); s.blob(-.0125, .043, 0, .0065, .0095, .008, MAT.wool, 6, 0, .1); return s.arr(); },
  rider() { const s = new Shape(); MODELS.horse(s, 0, 0, 1); s.box(-.012, .054, -.0125, .008, .0575, .0125, MAT.cloth); for (const q of [-1, 1]) { s.quad([-.012, .057, q * .0125], [.008, .057, q * .0125], [.006, .036, q * .0142], [-.011, .036, q * .0142], MAT.cloth); s.box(-.003, .03, q * .0155 - .002, .004, .058, q * .0155 + .002, MAT.wool); } MODELS.person(s, -.002, .054, 0, true); return s.arr(); },
  // reeds stand in the shallows
  reed() { const s = new Shape(); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .006 + (i % 4) * .008, x = Math.cos(a) * r * 1.3, z = Math.sin(a) * r, h = .045 + (i * 5 % 7) * .006, l = .006 + (i % 3) * .005, c = Math.cos(a + 1.2) * .0019, d = Math.sin(a + 1.2) * .0019; s.tri([x - c, -.02, z - d], [x + c, -.02, z + d], [x + Math.cos(a) * l, h, z + Math.sin(a) * l], MAT.reed, [0, 0], [1, 0], [.5, 1], [Math.cos(a) * .4, .85, Math.sin(a) * .4]); if (i % 3 === 0) s.box(x + Math.cos(a) * l * .8 - .0016, h * .8, z + Math.sin(a) * l * .8 - .0016, x + Math.cos(a) * l * .8 + .0016, h * 1.04, z + Math.sin(a) * l * .8 + .0016, MAT.wood); } return s.arr(); },
  // a tuft underfoot, for when you come down to walk
  tuft() { const s = new Shape(); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .004 + (i % 3) * .004, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .013 + (i * 5 % 7) * .0022, l = .005 + (i % 4) * .002, c = Math.cos(a + 1.2) * .0014, d = Math.sin(a + 1.2) * .0014; s.tri([x - c, 0, z - d], [x + c, 0, z + d], [x + Math.cos(a) * l, h, z + Math.sin(a) * l], MAT.grass, [0, 0], [1, 0], [.5, 1], [Math.cos(a) * .25, .95, Math.sin(a) * .25]); } return s.arr(); },
  // a house nobody lives in: walls without a roof, and a rafter or two
  ruin() { const s = new Shape(), w = (x0, z0, x1, z1, h) => s.box(x0, 0, z0, x1, h, z1, MAT.stone); w(-.14, .07, -.02, .09, .085); w(-.02, .07, .06, .09, .05); w(.1, .07, .14, .09, .11); w(-.14, -.09, .05, -.07, .1); w(.05, -.09, .14, -.07, .06); w(-.14, -.09, -.12, .09, .13); w(.12, -.09, .14, .03, .075); s.quad([-.13, .12, -.08], [-.115, .12, -.08], [.03, .0, .05], [.015, .0, .05], MAT.wood); s.quad([-.13, .1, .07], [-.115, .1, .07], [-.02, .02, -.06], [-.035, .02, -.06], MAT.wood); s.blob(.03, 0, 0, .09, .03, .06, MAT.wood, 5, 0, .2); return s.arr(); },
  // whose market a village goes to flies from its green
  banner() { const s = new Shape(); s.box(-.012, 0, -.012, .012, .92, .012, MAT.wood); s.quad([.012, .62, 0], [.34, .68, .02], [.34, .86, .02], [.012, .9, 0], MAT.cloth); s.tri([.34, .68, .02], [.46, .77, .0], [.34, .86, .02], MAT.cloth); return s.arr(); },
  stake() { const s = new Shape(); s.box(-.012, 0, -.012, .012, .4, .012, MAT.wood); s.tri([.012, .22, 0], [.2, .31, .01], [.012, .4, 0], MAT.cloth); return s.arr(); },
  sheep() { const s = new Shape(); s.blob(0, .024, 0, .026, .018, .017, MAT.fur, 3, 0, .06); s.box(.02, .022, -.007, .036, .036, .007, MAT.dark); return s.arr(); },
  tree(k, far) { const s = new Shape(); if (far) { s.blob(0, k === 2 ? .16 : .165, 0, k === 2 ? .085 : .135, k === 2 ? .165 : .13, k === 2 ? .085 : .135, MAT.leaf, 1 + k * 3, 0, .1); return s.arr(); } if (k === 0) { s.blob(0, .17, 0, .13, .13, .13, MAT.leaf, 1, 1, .12); s.box(-.012, 0, -.012, .012, .08, .012, MAT.wood); } else if (k === 1) { s.blob(-.03, .13, .01, .1, .1, .1, MAT.leaf, 4, 0, .12); s.blob(.05, .17, -.02, .09, .1, .09, MAT.leaf, 7, 0, .12); s.box(-.01, 0, -.01, .01, .08, .01, MAT.wood); } else { s.blob(0, .16, 0, .08, .16, .08, MAT.leaf, 9, 1, .1); } return s.arr(); },
  // the same trees, near to: a forked trunk and a crown of many boughs
  oak(k) {
    const s = new Shape(), tall = k === 2, R = VALLEY.rng(40 + k), H = tall ? .3 : k ? .22 : .26, w = tall ? .055 : k ? .1 : .115; s.cone(0, -.01, 0, .017, .07, 7, MAT.wood, .011);
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + k, c = Math.cos(a), d = Math.sin(a), x = c * w * .5, z = d * w * .5, y = H * .5; s.quad([-d * .006, .055, c * .006], [d * .006, .055, -c * .006], [x + d * .003, y, z - c * .003], [x - d * .003, y, z + c * .003], MAT.wood); s.quad([0, .05, 0], [0, .064, 0], [x, y + .004, z], [x, y - .004, z], MAT.wood); }
    const n = tall ? 13 : 17; for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = 1 - 2 * t, r = Math.sqrt(1 - y * y), a = i * 2.4 + k, q = w * (.62 + R() * .3), b = (tall ? .036 : .046) * (.8 + R() * .5); s.blob(Math.cos(a) * r * q, H * .62 + y * (tall ? .115 : .075) + (R() - .5) * .02, Math.sin(a) * r * q, b * 1.15, b * .9, b * 1.15, MAT.leaf, i * 1.3 + k, 1, .22); }
    s.blob(0, H * .62, 0, w * .75, tall ? .1 : .07, w * .75, MAT.leaf, 3, 1, .1); return s.arr();
  },
  bird() { const s = new Shape(); s.tri([0, 0, -.012], [.03, 0, 0], [0, 0, .012], MAT.dark); s.tri([.004, 0, .004], [.018, 0, .004], [.0, 0, .05], MAT.dark, [0, 0], [0, 0], [1, 0]); s.tri([.018, 0, -.004], [.004, 0, -.004], [.0, 0, -.05], MAT.dark, [0, 0], [0, 0], [1, 0]); return s.arr(); },
  quad() { const s = new Shape(); s.quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], 0, 1, 1); return s.arr(); }
};
