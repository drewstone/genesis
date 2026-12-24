/* The rules of the valley. No drawing in here: the page and the test bots both run this file.

   Two towns share one valley. Everyone who crosses it, or lives in it, goes to the town that is
   quicker to reach by the ground as it is, with a bigger town worth a longer walk. Roads make
   ground quicker. Floods take low roads and timber bridges. That is all the game is. */
(function (root) {
'use strict';
function bytes(b64) {
  if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
  const s = atob(b64), a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}
function decode(j) {
  const u16 = b => { const a = bytes(b); return new Uint16Array(a.buffer, a.byteOffset, a.length / 2); };
  return { w: j.w, h: j.h, cell: j.cell, e0: j.e0, n1: j.n1,
    z: Float32Array.from(u16(j.z), v => v / 100), rem: Float32Array.from(u16(j.rem), v => v / 100), river: bytes(j.river) };
}
function rng(seed) { let s = seed >>> 0 || 1; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// where the roads leave the valley, and how many use each pair of them
const GATES = [
  { n: 'London', e: 416650, y: 132900 }, { n: 'Winchester', e: 416650, y: 130900 }, { n: 'Southampton', e: 416650, y: 128500 },
  { n: 'Exeter', e: 411700, y: 127450 }, { n: 'Shaftesbury', e: 408150, y: 130500 }, { n: 'Bristol', e: 408900, y: 133750 }, { n: 'Marlborough', e: 412300, y: 133750 }];
const PAIRS = [[0, 3, 10], [0, 4, 6], [1, 3, 5], [1, 5, 6], [2, 5, 8], [2, 6, 4], [2, 4, 3], [6, 3, 5], [1, 4, 4], [6, 4, 3]];
const VILLAGES = [
  { n: 'Stratford', e: 412950, y: 132450 }, { n: 'Bemerton', e: 412300, y: 130450 }, { n: 'Quidhampton', e: 411400, y: 131050 },
  { n: 'Netherhampton', e: 410850, y: 129900 }, { n: 'West Harnham', e: 413550, y: 129300 }, { n: 'East Harnham', e: 414450, y: 128850 },
  { n: 'Britford', e: 415850, y: 128350 }, { n: 'Laverstock', e: 415950, y: 130500 }, { n: 'Ford', e: 415900, y: 132250 },
  { n: 'Milford', e: 415050, y: 129950 }, { n: 'Fisherton', e: 413750, y: 130150 }, { n: 'Fugglestone', e: 410250, y: 131550 }];
const WILTON = { e: 409750, y: 131250 }, SARUM = { e: 413750, y: 132680 };
const HEADS = 52, FOLK = 1.5, HOUSE = 22, START = 1220, END = 1377;

function Heap(n) { this.k = new Float32Array(n); this.v = new Int32Array(n); this.n = 0; this.top = 0; }
Heap.prototype.push = function (k, v) {
  let i = this.n++; const K = this.k, V = this.v;
  while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; }
  K[i] = k; V[i] = v;
};
Heap.prototype.pop = function () {
  const K = this.k, V = this.v, top = V[0]; this.top = K[0];
  const k = K[--this.n], v = V[this.n]; let i = 0;
  for (;;) { let c = 2 * i + 1; if (c >= this.n) break; if (c + 1 < this.n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; }
  K[i] = k; V[i] = v; return top;
};

/* World units are 100 m: x runs east from the west edge, y runs south from the north edge. */
function Sim(land, opt) {
  opt = Object.assign({ seed: 7, pace: 1.05, rival: 8, stone: 30 }, opt);
  const R = rng(opt.seed), W = land.w, H = land.h, N = W * H, U = land.cell / 100;
  const S = { land, opt, R, W, H, N, U, t: 0, year: START, level: 0, warn: 0, mark: 0, plan: null, flood: null, over: null, events: [], lines: [], stamp: 0, plague: 0 };
  const cellOf = S.cellOf = (x, y) => Math.max(1, Math.min(H - 2, Math.floor(y / U))) * W + Math.max(1, Math.min(W - 2, Math.floor(x / U)));
  const toXY = S.toXY = p => ({ x: (p.e - land.e0) / 100, y: (land.n1 - p.y) / 100 });
  const say = (k, o) => S.events.push(Object.assign({ k, t: S.t, year: S.year | 0 }, o));

  // road strength: 0 none, 1 old way, 2 made road (timber bridge), 3 raised stone road (stone bridge)
  const road = S.road = new Uint8Array(N), owner = S.owner = new Uint8Array(N), slow = S.slow = new Float32Array(N);
  const px = S.px = new Float32Array(N), py = S.py = new Float32Array(N);           // where the road runs inside each cell
  for (let c = 0; c < N; c++) { px[c] = (c % W + .5) * U; py[c] = (((c / W) | 0) + .5) * U; }
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DO = DX.map((d, i) => d + DY[i] * W), DL = DX.map((d, i) => land.cell * Math.hypot(d, DY[i]) / 1000);
  // minutes to cross between two cells at 1 h/km, longer the steeper it is
  const climb = new Float32Array(N * 8);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const c = y * W + x;
    for (let k = 0; k < 8; k++) {
      let m = DL[k] * 60 * Math.exp(Math.min(2.6, 6 * Math.abs(land.z[c + DO[k]] - land.z[c]) / (DL[k] * 1000)));
      if (k > 3 && land.river[c + DX[k]] === 2 && land.river[c + DY[k] * W] === 2 && land.river[c] !== 2 && land.river[c + DO[k]] !== 2) m = 1e6;   // no slipping between two river cells
      climb[c * 8 + k] = m;
    }
  }
  const DECK = [0, .15, .7, 2.6];                                      // how far each kind of road stands above the ground
  function pace(c, rd) {                                                // hours a kilometre
    const fl = S.level;
    if (land.river[c] === 2) return !rd ? 1 / .16 : fl > (rd === 3 ? 9 : rd === 2 ? 1 : 1.2) ? 1 / .05 : 1 / (rd === 1 ? 3.4 : 4.6);
    if (fl > .05 && land.rem[c] < fl - DECK[rd]) return 1 / .1;
    if (rd) return 1 / (rd === 1 ? 3.3 : rd === 2 ? 4.6 : 4.8);
    return land.rem[c] < .8 ? 1 / .8 : 1 / 1.9;
  }
  S.surface = () => { for (let c = 0; c < N; c++) slow[c] = pace(c, road[c]); };
  const heap = new Heap(N * 9);
  function relax(D, P, sl) {
    while (heap.n) {
      const c = heap.pop(), d = heap.top; if (d > D[c]) continue;
      const x = c % W, y = (c / W) | 0; if (x < 1 || y < 1 || x > W - 2 || y > H - 2) continue;
      const s0 = sl[c], o = c * 8;
      for (let k = 0; k < 8; k++) { const b = c + DO[k], q = d + climb[o + k] * .5 * (s0 + sl[b]); if (q < D[b]) { D[b] = q; P[b] = c; heap.push(q, b); } }
    }
  }
  S.field = (from, D, P, sl) => { D.fill(1e9); P.fill(-1); D[from] = 0; heap.n = 0; heap.push(0, from); relax(D, P, sl || slow); };
  function improve(D, P, sl, cells) {                                   // some cells got quicker: walk again only what changes
    heap.n = 0;
    for (const c of cells) { let best = D[c], from = P[c]; for (let k = 0; k < 8; k++) { const b = c + DO[k]; if (b < 0 || b >= N) continue; const q = D[b] + climb[c * 8 + k] * .5 * (sl[c] + sl[b]); if (q < best) { best = q; from = b; } } D[c] = best; P[c] = from; heap.push(best, c); }
    relax(D, P, sl);
  }
  S.gates = GATES.map(g => { const p = toXY(g); return { n: g.n, x: p.x, y: p.y, c: cellOf(p.x, p.y) }; });
  S.villages = VILLAGES.map(g => { const p = toXY(g); return { n: g.n, x: p.x, y: p.y, c: cellOf(p.x, p.y) }; });
  { const p = toXY(SARUM); S.sarum = { x: p.x, y: p.y, c: cellOf(p.x, p.y), pop: 420 }; }

  /* Streets: lots stand back to back on a grid, the way Salisbury's own chequers were laid out,
     and fill in order of how quickly you can walk to them from the middle. */
  function lots(who) {
    const a = who.turn, ca = Math.cos(a), sa = Math.sin(a), out = [];
    for (let i = -17; i <= 17; i++) for (let j = -13; j <= 13; j++) {
      const u = (i + Math.floor(i / 5) * .75 + .5) * .37, v = j * .46 + Math.floor(j / 2) * .42 + .3;
      const jx = (R() - .5) * .07, jy = (R() - .5) * .07, x = who.x + (u + jx) * ca - (v + jy) * sa, y = who.y + (u + jx) * sa + (v + jy) * ca;
      if (x < 1 || y < 1 || x > W * U - 1 || y > H * U - 1) continue;
      out.push({ x, y, a: a + (((j % 2) + 2) % 2 ? 0 : Math.PI) + (R() - .5) * .12, c: cellOf(x, y), v: R(), used: false, z: 0 });
    }
    // the green: one block near the middle is kept for the church
    const gu = 1.7, gv = 1.87; who.green = who.green || [who.x + gu * ca - gv * sa, who.y + gu * sa + gv * ca];
    who.lots = out.filter(l => { const dx = l.x - who.green[0], dy = l.y - who.green[1]; return Math.abs(dx * ca + dy * sa) > 1.08 || Math.abs(-dx * sa + dy * ca) > .5; });
  }
  const wet = S.wet = opt.water || ((x, y) => land.river[cellOf(x, y)] === 2);  // the page passes the fine river
  function rank(who) {
    for (const l of who.lots) { const c = l.c, d = Math.hypot(px[c] - l.x, py[c] - l.y);
      l.z = who.D[c] * .35 + Math.hypot(l.x - who.x, l.y - who.y) * 8 + l.v * 6 + (land.rem[c] < .4 ? 3 : 0);
      if (wet(l.x, l.y) || (road[c] > 1 && d < .17 && l.x !== who.x)) l.z = 1e9; }
    who.lots.sort((p, q) => p.z - q.z);
  }
  const town = (x, y, pop, turn, green) => { const who = { green, x, y, c: cellOf(x, y), pop, stone: 0, income: 0, houses: [], lots: [], turn, lost: 0, best: pop, D: new Float32Array(N), P: new Int32Array(N) }; lots(who); return who; };
  { const p = toXY(WILTON); S.them = town(p.x, p.y, 900, .28); } S.you = null;

  // a line on the ground, and the cells it runs through
  S.cells = pts => { const out = []; const add = c => { if (out[out.length - 1] !== c) out.push(c); };
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .12)); for (let k = 0; k < n; k++) { const c = cellOf(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n), l = out[out.length - 1];
      if (l !== undefined && c !== l && c % W !== l % W && ((c / W) | 0) !== ((l / W) | 0)) add(((l / W) | 0) * W + c % W); add(c); } }
    return out; };
  const smooth = S.smooth = cells => { let p = cells.map(c => [px[c], py[c]]); for (let r = 0; r < 4; r++) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q); return p; };
  function centre(pts, cells) { const near = new Map(cells.map(c => [c, 9])); for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / .08)); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n, c = cellOf(x, y), d = Math.hypot(x - (c % W + .5) * U, y - (((c / W) | 0) + .5) * U); if (near.has(c) && d < near.get(c)) { near.set(c, d); px[c] = x; py[c] = y; } } } }

  // the old ways: the easiest walk from Wilton and Old Sarum to every edge of the valley, worn in by use
  S.surface(); { const D = new Float32Array(N), P = new Int32Array(N);
    const wear = (from, to) => { S.field(from, D, P); for (const c0 of to) { const cs = []; let c = c0; while (c >= 0) { cs.push(c); if (road[c] && cs.length > 3) break; c = P[c]; } for (const q of cs) { if (!road[q]) road[q] = 1; slow[q] = pace(q, road[q]); } S.lines.push({ pts: smooth(cs), cells: cs, level: 1, who: 0, t: -99, done: cs.length }); } };
    wear(S.them.c, S.gates.map(g => g.c)); wear(S.sarum.c, [S.gates[0].c, S.gates[1].c, S.gates[6].c, S.villages[0].c]); wear(S.them.c, S.villages.map(v => v.c));
    for (const l of S.lines) centre(l.pts, l.cells); }

  S.pull = p => 7.5 * Math.log(1 + p / 40);
  S.share = function (yD, tD) {                                         // who gets whom
    const you = S.you, ay = you ? S.pull(you.pop) - 3 : 0, at = S.pull(S.them.pop), won = []; let iy = 0, it = 0;
    const give = (y, w) => { won.push(!!y); if (y) iy += w; else it += w; };
    for (const [i, j, w] of PAIRS) { const a = S.gates[i].c, b = S.gates[j].c; give(you && yD[a] + yD[b] - ay < tD[a] + tD[b] - at, w); }
    for (const v of S.villages) give(you && yD[v.c] - ay < tD[v.c] - at, FOLK);
    return { won, iy, it };
  };
  S.recount = function () {
    S.surface(); S.field(S.them.c, S.them.D, S.them.P); if (S.you) S.field(S.you.c, S.you.D, S.you.P);
    const s = S.share(S.you && S.you.D, S.them.D), was = S.won; S.won = s.won; S.them.income = s.it; if (S.you) { S.you.income = s.iy; rank(S.you); } rank(S.them); S.stamp++;
    if (was && S.you) { let up = 0, down = 0; for (let i = 0; i < s.won.length; i++) if (s.won[i] !== was[i]) { const w = i < PAIRS.length ? PAIRS[i][2] : FOLK; if (s.won[i]) up += w; else down += w; } if (up || down) say('turn', { up, down }); }
  };

  // what a cell costs to build, and to raise in stone
  S.price = (c, raise) => { const r = road[c], v = land.river[c] === 2, w = land.rem[c] < 1; if (raise) return r === 2 ? (v ? 5 : w ? 1 : .35) : r > 2 ? 0 : v ? 9 : w ? 2 : .8; return r > 1 ? 0 : v ? 6 : w ? 1.4 : .6; };
  // a stroke laid mostly along a made road raises it; anything else builds
  S.raising = cells => { let on = 0; for (const c of cells) if (road[c] === 2) on++; return cells.length > 2 && on > cells.length * .7; };
  S.reach = function (cells, stone) { const raise = S.raising(cells); let cost = 0, n = 0; for (const c of cells) { const p = S.price(c, raise); if (cost + p > stone + 1e-6) break; cost += p; n++; } while (n && n < cells.length && land.river[cells[n - 1]] === 2) cost -= S.price(cells[--n], raise); return { cells: cells.slice(0, n), cost, raise, whole: n === cells.length }; };
  /* What a hand meant. Nobody traces a line exactly, and a near miss used to build a second road, or
     a second bridge, beside the first. So the road takes the easiest way within reach of the stroke:
     along the dots (`want`) or a road already there when one is that near, and on open ground just as
     it was drawn. Gives the cells and one point for each. */
  S.follow = function (pts, want, reach) {
    const near = new Map(), n = Math.ceil(reach / U), e = pts[pts.length - 1], dots = new Set(want || []), made = c => dots.has(c) || road[c] > 1;
    let at = 0; const bend = Math.ceil(reach * 2.2 / .2);
    const see = (x, y) => { at++; const cx = Math.floor(x / U), cy = Math.floor(y / U); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const qx = cx + i, qy = cy + j; if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue; const d = Math.hypot((qx + .5) * U - x, (qy + .5) * U - y), c = qy * W + qx, o = near.get(c); if ((d < reach || (!i && !j)) && (!o || d < o[0])) near.set(c, [d, x, y, at]); } };
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .2)); for (let k = 0; k < m; k++) see(p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m); }
    const hold = p => { let best = cellOf(p[0], p[1]), bd = reach; if (!want) return best; for (const c of [want[0], want[want.length - 1]]) { const d = Math.hypot(px[c] - p[0], py[c] - p[1]) / 1.6; if (d < bd) { bd = d; best = c; } } if (bd < reach) return best; for (const c of want) { const d = Math.hypot(px[c] - p[0], py[c] - p[1]); if (d < bd) { bd = d; best = c; } } return best; };
    const a = hold(pts[0]), b = hold(e); for (const c of dots) if (!near.has(c) && (Math.hypot(px[c] - e[0], py[c] - e[1]) < reach * 1.7 || Math.hypot(px[c] - pts[0][0], py[c] - pts[0][1]) < reach * 1.7)) near.set(c, [0, px[c], py[c], -1]);
    let crossing = false; for (const c of near.keys()) if (land.river[c] === 2 && made(c)) crossing = true;
    const D = new Map([[a, 0]]), P = new Map(), shut = new Set(), open = [[0, a]];
    while (open.length) {
      let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i; const [d, c] = open[m]; open[m] = open[open.length - 1]; open.pop(); if (shut.has(c)) continue; shut.add(c); if (c === b) break;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = c % W + i; if ((!i && !j) || x < 0 || x >= W) continue; const q = c + j * W + i, o = near.get(q), f = near.get(c); if (!o || shut.has(q) || (f && f[3] > 0 && o[3] > 0 && Math.abs(f[3] - o[3]) > bend && !(made(c) && made(q)))) continue; const v = d + (i && j ? 1.414 : 1) * (dots.has(q) ? .2 : made(q) ? .25 : 1 + o[0] / U * .9) + (crossing && land.river[q] === 2 && !made(q) ? 4 : 0); if (v < (D.has(q) ? D.get(q) : 1e9)) { D.set(q, v); P.set(q, c); open.push([v, q]); } }
    }
    if (!shut.has(b) || a === b) { const cells = S.cells(pts); return { cells, pts: cells.map(c => [px[c], py[c]]) }; }
    const cells = [b]; while (cells[0] !== a) cells.unshift(P.get(cells[0]));
    let line = cells.map(c => { if (made(c)) return [px[c], py[c]]; const o = near.get(c); return [o[1] * .75 + (c % W + .5) * U * .25, o[2] * .75 + (((c / W) | 0) + .5) * U * .25]; });
    for (let r = 0; r < 2; r++) line = line.map((q, i) => i && i < line.length - 1 ? [(line[i - 1][0] + 2 * q[0] + line[i + 1][0]) / 4, (line[i - 1][1] + 2 * q[1] + line[i + 1][1]) / 4] : q);
    return { cells, pts: line };
  };
  const beside = (c, f) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = c + j * W + i; if ((i || j) && q >= 0 && q < N && f(q)) return true; } return false; };
  S.busy = [];
  S.lay = function (who, pts, given) {                                  // builders set off; the road opens when they finish. `given` has a cell for each point
    const cells = given || S.cells(pts), r = S.reach(cells, who.stone), n = r.cells.length; if (n < 2 || r.cost < .3) return null; who.stone -= r.cost; let ahead = [];
    if (r.raise) for (const c of r.cells.slice()) if (land.river[c] === 2) beside(c, q => { if (land.river[q] === 2 && road[q] === 2 && !r.cells.includes(q)) r.cells.push(q); });   // the whole bridge, not a strip of it
    if (!r.whole && given) { ahead = pts.slice(Math.max(2, n)); pts = pts.slice(0, Math.max(2, n)); }
    else if (!r.whole) { const on = new Set(r.cells); let k = 0; while (k < pts.length && on.has(cellOf(pts[k][0], pts[k][1]))) k++; ahead = pts.slice(Math.max(2, k)); pts = pts.slice(0, Math.max(2, k)); }
    const a = pts[pts.length - 2], b = pts[pts.length - 1]; if (wet(b[0], b[1])) {                     // nobody builds half a bridge: carry the last span to the bank
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, on = []; let q = b, dry = 0, d = 0; while (d < 1.7 && dry < 3) { let t = ahead[0]; if (t && Math.hypot(t[0] - q[0], t[1] - q[1]) < .1) { ahead.shift(); t = ahead[0]; } const m = t ? Math.hypot(t[0] - q[0], t[1] - q[1]) : 1, u = t ? [(t[0] - q[0]) / m, (t[1] - q[1]) / m] : [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; q = [q[0] + u[0] * .1, q[1] + u[1] * .1]; d += .1; on.push(q); dry = wet(q[0], q[1]) ? 0 : dry + 1; }
      if (dry >= 3) { pts = pts.concat(on); const have = new Set(r.cells); for (const c of S.cells([b].concat(on))) if (!have.has(c)) r.cells.push(c); } }
    const line = { pts, cells: r.cells, whole: r.whole, level: r.raise ? 3 : 2, who: who === S.you ? 1 : 2, t: S.t, done: 0 }; S.lines.push(line); S.busy.push(line); centre(pts, r.cells); say('lay', { line, who: line.who }); return line;
  };
  function builders(dt) {
    for (let i = S.busy.length - 1; i >= 0; i--) { const l = S.busy[i], was = l.done | 0; l.done = Math.min(l.cells.length, l.done + dt * 16); for (let k = was; k < (l.done | 0); k++) { const c = l.cells[k]; if (road[c] < l.level) { road[c] = l.level; owner[c] = l.who; } }
      if (l.done >= l.cells.length) { S.busy.splice(i, 1); if (l.who === 1) S.opened = S.t; S.recount(); say('open', { line: l, who: l.who }); } }
  }
  S.deck = lv => DECK[lv];
  S.settle = function (x, y) {
    const c = cellOf(x, y); if (wet(x, y) || Math.hypot(x - S.them.x, y - S.them.y) < 14) return false;
    let turn = 0, best = 1e9; for (let q = 0; q < N; q++) if (road[q]) { const d = Math.hypot(px[q] - x, py[q] - y); if (d > .8 && d < best) { best = d; turn = Math.atan2(py[q] - y, px[q] - x); } }   // the main street looks towards the nearest road
    S.you = town(x, y, 6, turn); S.you.stone = opt.stone; S.you.houses.push({ x, y, a: turn, c, t: S.t, v: .1, first: true }); S.recount(); say('settle', {}); return true;
  };

  /* What people really did here. The city stands where Salisbury stands, its church where the
     cathedral is, the bishop's stone bridge of 1244 at Harnham, and the towns are the size the
     tax men found in 1377. The roads follow the easiest ground, and the old coach road south-west. */
  S.truth = function (o) {
    S.you = town(o.city[0], o.city[1], 3226, .1, o.church); S.you.houses.push({ x: o.city[0], y: o.city[1], a: .1, c: S.you.c, t: S.t, v: .1, first: true }); S.recount();
    const pave = (pts, level) => { const cells = S.cells(pts); for (const c of cells) road[c] = Math.max(road[c], level); centre(pts, cells); S.lines.push({ pts, cells, level, who: 1, t: S.t, done: cells.length, whole: true }); };
    const walks = [0, 1, 2, 5, 6].map(i => { const cs = []; let c = S.gates[i].c; while (c >= 0) { cs.push(c); c = S.you.P[c]; } return smooth(cs); }); walks.forEach(p => pave(p, 2)); pave(o.west, 2); pave(o.bridge, 3); S.recount();
    S.them.pop = 639; S.them.houses.length = 30; const want = Math.ceil(3226 / HOUSE); while (S.you.houses.length < want) { const l = S.you.lots.find(q => !q.used && q.z < 1e8); l.used = true; S.you.houses.push({ x: l.x, y: l.y, a: l.a, c: l.c, t: S.t + .4 + S.you.houses.length * .022, v: l.v, lot: l }); } S.sarum.pop = 12; S.over = 'truth'; S.year = END;
  };

  // what a line would win you, before you let go
  const tD = [new Float32Array(N), new Float32Array(N)], tP = [new Int32Array(N), new Int32Array(N)], tS = new Float32Array(N);
  S.what = function (cells, raise) {
    tS.set(slow); const fresh = []; for (const c of cells) if (road[c] < (raise ? 3 : 2)) { tS[c] = pace(c, raise ? 3 : 2); fresh.push(c); }
    tD[0].set(S.you.D); tP[0].set(S.you.P); tD[1].set(S.them.D); tP[1].set(S.them.P);
    if (fresh.length) { improve(tD[0], tP[0], tS, fresh); improve(tD[1], tP[1], tS, fresh); }
    const s = S.share(tD[0], tD[1]); s.D = tD; s.P = tP; return s;
  };
  // the best road a town can think of, one destination a step so the page never stalls
  const bD = new Float32Array(N), bP = new Int32Array(N), bS = new Float32Array(N);
  // with `foe`, a road the other town has staked: one that leaves theirs with nothing to win comes first
  // and with `roads`, a road that pays comes before raising an old one in stone
  S.thinking = function* (who, thrift, foe, roads) {
    const mine = who === S.you, own = mine ? 1 : 2; for (let c = 0; c < N; c++) bS[c] = pace(c, Math.max(2, road[c])) + S.price(c) * (thrift || .12);
    S.field(who.c, bD, bP, bS); const goals = S.gates.concat(S.villages), jobs = []; let best = null;
    for (const g of goals) { const cs = []; let c = g.c; while (c >= 0) { cs.push(c); c = bP[c]; } jobs.push({ g, cs: cs.reverse() }); }
    for (const { g, cs } of jobs) {
      const r = S.reach(cs, who.stone); if (r.raise || r.cost < .5) continue;
      const now = S.share(S.you.D, S.them.D), w = S.what(r.cells), gain = mine ? w.iy - now.iy : w.it - now.it, k = mine ? 0 : 1, quicker = .015 * (((mine ? S.you : S.them).D)[g.c] - w.D[k][g.c]);
      let beats = false; if (foe && r.whole) { const it = w.it, both = S.what(r.cells.concat(foe)); beats = both.it <= it + 1e-6; }
      const score = (gain + quicker) / (r.cost + 6) + (beats ? 5 : 0); if ((beats || gain + quicker > .05) && (!best || score > best.score)) best = { score, gain, beats, cells: r.cells, cost: r.cost, to: g.n };
      yield null;
    }
    // or raise in stone what the river threatens: worth it in proportion to who walks on it
    if (who.hurt > 0 || who.stone > 40) for (const { g, cs } of jobs) {
      const at = cs.filter(c => road[c] === 2 && (land.river[c] === 2 || land.rem[c] < 1.6)); if (at.length < 1) continue; let a = cs.indexOf(at[0]), b = cs.indexOf(at[at.length - 1]); a = Math.max(0, a - 1); b = Math.min(cs.length - 1, b + 1);
      const run = cs.slice(a, b + 1); if (!S.raising(run)) continue; const r = S.reach(run, who.stone); if (r.cost < .3) continue; let use = 0; PAIRS.forEach((p, i) => { if (S.won[i] === mine && (S.gates[p[0]] === g || S.gates[p[1]] === g)) use += p[2]; });
      const score = use * .3 / (r.cost + 6) * (1 + (who.hurt || 0)) * (roads ? .25 : 1); if (score > .02 && (!best || score > best.score)) best = { score, gain: 0, cells: r.cells, cost: r.cost, to: g.n, raise: true };
    }
    return best;
  };
  S.think = (who, thrift) => { const it = S.thinking(who, thrift); let s; do s = it.next(); while (!s.done); return s.value; };

  let nextFlood = 17 + R() * 7, fT = -1, peak = 0, wetYears = false, mind = null, thinkAt = 7;
  S.nextFlood = () => nextFlood;
  const plagueAt = (1348 - START) / opt.pace, clear = t => t > plagueAt - 9.5 && t < plagueAt + 5 ? plagueAt + 5 : t;    // one calamity at a time
  function water(dt) {
    if (fT < 0) { S.warn = Math.max(0, 1 - (nextFlood - S.t) / 7); if (S.t >= nextFlood) { fT = 0; peak = .7 + Math.pow(R(), 1.6) * 2 + Math.min(.5, S.t / 220); if (wetYears) peak = Math.max(peak, 1.7); S.flood = { peak }; say('flood', { peak }); } return; }
    fT += dt; const was = S.level; S.level = peak * Math.max(0, Math.min(1, fT / 3, (9 - fT) / 3.5)); if (fT < 3) S.mark = Math.max(S.level, S.rose === S.flood ? S.mark : 0), S.rose = S.flood, S.markT = S.t;   // the line the last flood left
    if (Math.floor(was * 5) !== Math.floor(S.level * 5)) {
      if (S.level > was) {
        for (const who of [S.you, S.them]) if (who) for (let i = who.houses.length - 1; i > 0; i--) { const h = who.houses[i]; if (land.rem[h.c] < S.level - .35 && R() < .3) { who.houses.splice(i, 1); h.lot && (h.lot.used = false); who.pop = Math.max(6, who.pop - HOUSE); who.lost++; say('drown', { x: h.x, y: h.y, a: h.a, v: h.v, who: who === S.you ? 1 : 2 }); } }
        for (let c = 0; c < N; c++) if (land.river[c] === 2 && road[c] === 2 && S.level > 1.05 && R() < .11 * S.level && !beside(c, q => road[q] === 3)) { road[c] = 0; const who = owner[c] === 1 ? S.you : S.them; who.hurt = 2; say('swept', { c, x: px[c], y: py[c], who: owner[c] }); }
      }
      S.recount();
    }
    if (fT > 9) { fT = -1; S.level = 0; S.warn = 0; S.flood = null; nextFlood = clear(S.t + (wetYears ? 8 : 21) + R() * (wetYears ? 8 : 13)); S.recount(); say('dry', {}); }
  }
  function grow(who, dt) {
    const hill = land.rem[who.c], thirst = hill < 14 ? 1 : Math.max(.62, 1 - (hill - 14) * .011), sick = S.plague > 0 ? .55 : 1;
    const target = who.income * HEADS * thirst * sick, k = target > who.pop ? .08 * Math.min(1, (who.pop + 18) / 260) : S.plague > 0 ? .16 : .05; who.thirst = thirst; who.pop = Math.max(0, who.pop + (target - who.pop) * k * dt); who.best = Math.max(who.best, who.pop);
    who.stone = Math.min(60, who.stone + dt * (who === S.you ? .95 + .042 * who.income : .5 + .03 * who.income)); who.hurt = Math.max(0, (who.hurt || 0) - dt * .04);
    const want = Math.ceil(who.pop / HOUSE); let quick = 3;
    while (who.houses.length < want && quick--) { const l = who.lots.find(q => !q.used && q.z < 1e8); if (!l) break; l.used = true; who.houses.push({ x: l.x, y: l.y, a: l.a, c: l.c, t: S.t, v: l.v, lot: l }); }
    if (who.houses.length > want + 1 && who.houses.length > 1 && R() < dt * 6) { let far = 1; for (let i = 1; i < who.houses.length; i++) if (who.houses[i].lot.z > who.houses[far].lot.z) far = i; const h = who.houses.splice(far, 1)[0]; h.lot.used = false; say('leave', { x: h.x, y: h.y, a: h.a, v: h.v, who: who === S.you ? 1 : 2 }); }
  }
  S.tick = function (dt) {
    if (S.over) return; if (!S.you) return; S.t += dt; S.year = START + S.t * opt.pace;
    water(dt); builders(dt); grow(S.them, dt); grow(S.you, dt); S.sarum.pop = Math.max(12, S.sarum.pop - dt * 5);
    if (!wetYears && S.year >= 1315 && S.year < 1318) { wetYears = true; if (fT < 0) nextFlood = Math.min(nextFlood, S.t + 3); say('wet', {}); } if (wetYears && S.year > 1318) wetYears = false;
    if (S.year >= 1348 && !S.sick) { S.sick = true; S.plague = 1; say('plague', {}); } if (S.plague > 0 && !(S.plague = Math.max(0, S.plague - dt / 4.5))) say('healed', {});
    // Wilton stakes a road out in the open, then digs it a few seconds later, unless you have made it pointless
    if (S.plan) { if (S.t >= S.plan.at && fT < 0 && !S.busy.some(l => l.who === 1 && l.t >= S.plan.from)) {   // a road begun in time counts, even if its builders are still at it
      const p = S.plan; S.plan = null; thinkAt = S.t + opt.rival * (.7 + R() * .5); const r = S.reach(p.cells, S.them.stone), now = S.share(S.you.D, S.them.D), w = p.raise ? null : S.what(r.cells), gain = p.raise ? 1 : w.it - now.it;
      // only a road of yours, opened since they staked it, can take the credit
      if (p.gain > 0 && gain <= 0) say('foiled', { to: p.to, yours: S.opened >= p.from, pts: p.pts }); else { const l = S.lay(S.them, p.pts); if (l) say('rival', { to: p.to, gain, raise: !!p.raise, line: l }); } } }
    else if (mind && fT < 0) { const s = mind.next(); if (s.done) { mind = null; if (s.value) { const v = s.value; S.plan = { cells: v.cells, pts: smooth(v.cells), to: v.to, gain: v.gain, raise: v.raise, from: S.t, at: S.t + (v.gain > 0 ? 5.5 : 1.5) }; say('stake', { to: v.to, gain: v.gain, raise: !!v.raise }); } } }
    else if (S.t > thinkAt && fT < 0) { thinkAt = S.t + 4; mind = S.thinking(S.them); }
    if (S.t > 35 && S.you.pop < 14) { S.over = 'gone'; say('over', {}); }
    if (S.year >= END) { S.over = S.you.pop > S.them.pop ? 'won' : 'lost'; say('over', {}); }
  };
  S.recount(); S.them.stone = 14;
  while (S.them.houses.length < 41) { const l = S.them.lots.find(q => !q.used && q.z < 1e8); l.used = true; S.them.houses.push({ x: l.x, y: l.y, a: l.a, c: l.c, t: -99, v: l.v, lot: l }); }
  return S;
}
const api = { decode, Sim, GATES, PAIRS, VILLAGES, WILTON, SARUM, HEADS, FOLK, START, END, rng };
if (typeof module !== 'undefined') module.exports = api; else root.VALLEY = api;
})(typeof window !== 'undefined' ? window : globalThis);
