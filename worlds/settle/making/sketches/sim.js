/* The valley as a contest between two towns for everyone who passes through it.
   No drawing in here: the sketch page and the test bots both run this file. */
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

const GATES = [
  { n: 'London', e: 416700, y: 132900 }, { n: 'Winchester', e: 416700, y: 130900 }, { n: 'Southampton', e: 416700, y: 128500 },
  { n: 'Exeter', e: 411700, y: 127400 }, { n: 'Shaftesbury', e: 408100, y: 130500 }, { n: 'Bristol', e: 408900, y: 133800 }, { n: 'Marlborough', e: 412300, y: 133800 }];
const PAIRS = [[0, 3, 10], [0, 4, 6], [1, 3, 5], [1, 5, 7], [2, 5, 8], [2, 6, 4], [2, 4, 3], [6, 3, 5], [1, 4, 4], [6, 4, 2]];
const VILLAGES = [
  { n: 'Stratford', e: 412950, y: 132450 }, { n: 'Bemerton', e: 412300, y: 130450 }, { n: 'Quidhampton', e: 411400, y: 131050 },
  { n: 'Netherhampton', e: 410850, y: 129900 }, { n: 'West Harnham', e: 413550, y: 129300 }, { n: 'East Harnham', e: 414450, y: 128850 },
  { n: 'Britford', e: 415850, y: 128350 }, { n: 'Laverstock', e: 415950, y: 130500 }, { n: 'Ford', e: 415900, y: 132250 },
  { n: 'Milford', e: 415050, y: 129950 }, { n: 'Fisherton', e: 413750, y: 130150 }, { n: 'Fugglestone', e: 410250, y: 131550 }];
const WILTON = { e: 409750, y: 131250 }, SARUM = { e: 413750, y: 132680 };

function Heap(n) { this.k = new Float32Array(n); this.v = new Int32Array(n); this.n = 0; }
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

function Sim(land, opt) {
  opt = opt || {};
  const R = rng(opt.seed || 7), W = land.w, H = land.h, N = W * H;
  const S = { land, R, W, H, N, t: 0, year: 1220, level: 0, rain: 0, over: null, events: [] };
  const at = (e, n) => { const x = Math.max(1, Math.min(W - 2, Math.floor((e - land.e0) / land.cell))), y = Math.max(1, Math.min(H - 2, Math.floor((land.n1 - n) / land.cell))); return y * W + x; };
  S.at = at;
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DO = DX.map((d, i) => d + DY[i] * W), DL = DX.map((d, i) => land.cell * Math.hypot(d, DY[i]) / 1000);
  // road: 0 none, 1 old way, 2 made road. A river cell with a road carries a bridge.
  const road = S.road = new Uint8Array(N), owner = S.owner = new Uint8Array(N), slow = S.slow = new Float32Array(N);
  const slope = new Float32Array(N * 8);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const c = y * W + x; for (let k = 0; k < 8; k++) slope[c * 8 + k] = DL[k] * 60 * Math.exp(Math.min(2.6, 6 * Math.abs(land.z[c + DO[k]] - land.z[c]) / (DL[k] * 1000))); }
  function hoursPerKm(c, rd) {
    const wet = land.rem[c], fl = S.level;
    if (land.river[c] === 2) return rd ? (1 / (rd === 2 ? 4.6 : 3.6)) : 1 / 0.22;
    const deck = rd === 2 ? 0.9 : 0.15;
    if (fl > 0.05 && wet < fl - deck) return 1 / 0.12;
    if (rd) return 1 / (rd === 2 ? 4.6 : 3.4);
    return wet < 0.8 ? 1 / 0.8 : 1 / 1.9;
  }
  S.surface = function () { for (let c = 0; c < N; c++) slow[c] = hoursPerKm(c, road[c]); };
  const heap = new Heap(N * 9);
  function relax(D, P, sl) {
    while (heap.n) {
      const c = heap.pop(), d = heap.top; if (d > D[c]) continue;
      const x = c % W, y = (c / W) | 0; if (x < 1 || y < 1 || x > W - 2 || y > H - 2) continue;
      for (let k = 0; k < 8; k++) { const b = c + DO[k], q = d + slope[c * 8 + k] * 0.5 * (sl[c] + sl[b]); if (q < D[b]) { D[b] = q; P[b] = c; heap.push(q, b); } }
    }
  }
  S.field = function (from, D, P, sl) { D.fill(1e9); P.fill(-1); D[from] = 0; heap.n = 0; heap.push(0, from); relax(D, P, sl || slow); };
  // the field once some cells become faster: only what changes is walked again
  S.improve = function (D, P, sl, cells) {
    heap.n = 0;
    for (const c of cells) { let best = D[c], from = P[c]; for (let k = 0; k < 8; k++) { const b = c + DO[k]; if (b < 0 || b >= N) continue; const q = D[b] + slope[c * 8 + k] * 0.5 * (sl[c] + sl[b]); if (q < best) { best = q; from = b; } } D[c] = best; P[c] = from; heap.push(best, c); }
    relax(D, P, sl);
  };
  S.gates = GATES.map(g => ({ n: g.n, c: at(g.e, g.y) }));
  S.villages = VILLAGES.map(g => ({ n: g.n, c: at(g.e, g.y) }));
  S.sarum = at(SARUM.e, SARUM.y);
  const mk = (c, pop) => ({ c, pop, stone: 0, income: 0, houses: [], D: new Float32Array(N), P: new Int32Array(N), wins: [] });
  S.them = mk(at(WILTON.e, WILTON.y), 900); S.you = null; S.taken = new Uint8Array(N);

  // the old ways: the easiest walk from Wilton to every edge of the map, worn in by use
  S.surface(); { const D = new Float32Array(N), P = new Int32Array(N);
    const wear = (from, to) => { S.field(from, D, P); for (const c0 of to) { let c = c0; while (c >= 0) { if (!road[c]) road[c] = 1; slow[c] = hoursPerKm(c, road[c]); c = P[c]; } } };
    wear(S.them.c, S.gates.map(g => g.c)); wear(S.sarum, [S.gates[0].c, S.gates[1].c, S.gates[6].c, S.villages[0].c]); wear(S.them.c, S.villages.map(v => v.c)); }
  S.surface();

  const pull = S.pull = p => 7 * Math.log(1 + p / 30);
  // who gets whom: every pair of roads out of the valley, and every village
  S.share = function (you, them, yd, td) {
    const ay = you ? pull(you.pop) : 0, at_ = pull(them.pop), won = []; let iy = 0, it = 0, n = 0;
    const yD = you && (yd || you.D), tD = td || them.D;
    for (const [i, j, w] of PAIRS) { const a = S.gates[i].c, b = S.gates[j].c, ty = you ? yD[a] + yD[b] - ay : 1e9, tt = tD[a] + tD[b] - at_, y = ty < tt; won[n++] = y; if (y) iy += w; else it += w; }
    for (const v of S.villages) { const y = you && yD[v.c] - ay < tD[v.c] - at_; won[n++] = !!y; if (y) iy += 2.5; else it += 2.5; }
    return { won, iy, it };
  };
  S.recount = function () {
    S.surface(); S.field(S.them.c, S.them.D, S.them.P); if (S.you) S.field(S.you.c, S.you.D, S.you.P);
    const s = S.share(S.you, S.them); S.won = s.won; S.them.income = s.it; if (S.you) S.you.income = s.iy; S.stamp = (S.stamp || 0) + 1;
  };
  S.settle = function (c) { S.you = mk(c, 6); S.you.stone = opt.stone || 34; S.you.houses.push({ c, a: 0 }); S.taken[c] = 1; S.recount(); };
  S.price = c => road[c] === 2 ? 0 : land.river[c] === 2 ? (road[c] ? 1.5 : 6) : land.rem[c] < 1 ? 1.5 : 0.6;
  // lay as much of a line as the stone allows
  S.reach = function (cells, stone) { const out = []; let cost = 0; for (const c of cells) { const p = S.price(c); if (cost + p > stone) break; cost += p; out.push(c); } return { cells: out, cost, whole: out.length === cells.length }; };
  S.lay = function (who, cells) { const r = S.reach(cells, who.stone); who.stone -= r.cost; for (const c of r.cells) if (road[c] !== 2) { road[c] = 2; owner[c] = who === S.you ? 1 : 2; } if (r.cells.length) S.recount(); return r; };
  // what a line would win you, before you let go
  const tD = [new Float32Array(N), new Float32Array(N)], tP = [new Int32Array(N), new Int32Array(N)], tS = new Float32Array(N);
  S.what = function (cells) {
    tS.set(slow); const fresh = []; for (const c of cells) if (road[c] !== 2) { tS[c] = hoursPerKm(c, 2); fresh.push(c); }
    tD[0].set(S.you.D); tP[0].set(S.you.P); tD[1].set(S.them.D); tP[1].set(S.them.P);
    if (fresh.length) { S.improve(tD[0], tP[0], tS, fresh); S.improve(tD[1], tP[1], tS, fresh); }
    const s = S.share(S.you, S.them, tD[0], tD[1]); s.D = tD; s.P = tP; return s;
  };
  // the best road a town can think of: cheapest useful line to each place it could win
  const bD = new Float32Array(N), bP = new Int32Array(N), bS = new Float32Array(N);
  S.think = function (who, greed) {
    const mine = who === S.you; for (let c = 0; c < N; c++) bS[c] = hoursPerKm(c, 2) + S.price(c) * (greed || 0.12);
    S.field(who.c, bD, bP, bS); const now = S.share(S.you, S.them); let best = null;
    const goals = S.gates.concat(S.villages);
    for (const g of goals) {
      const cells = []; let c = g.c; while (c >= 0) { cells.push(c); c = bP[c]; } cells.reverse();
      const r = S.reach(cells, who.stone); if (r.cost < 0.5) continue;
      const w = S.what(r.cells), gain = mine ? w.iy - now.iy : w.it - now.it, speed = 0.15 * ((mine ? S.you.D : S.them.D)[g.c] - (mine ? w.D[0] : w.D[1])[g.c]) / 10;
      const score = (gain + speed) / (r.cost + 6); if (gain + speed > 0.05 && (!best || score > best.score)) best = { score, gain, cells: r.cells, cost: r.cost, to: g.n };
    }
    return best;
  };

  let nextFlood = 14 + R() * 8, peak = 0, fT = -1;
  S.warn = 0;
  function grow(who, dt) {
    const target = who.income * 45, k = target > who.pop ? 0.085 : 0.06; who.pop += (target - who.pop) * k * dt; if (who.pop < 0) who.pop = 0;
    who.stone = Math.min(60, who.stone + dt * (0.45 + 0.055 * who.income * (who === S.you ? 1 : 0.45)));
    const want = Math.ceil(who.pop / 25); let tries = 0;
    while (who.houses.length < want && tries++ < 60) {
      const b = who.houses.length ? who.houses[(R() * who.houses.length) | 0].c : who.c, c = b + ((R() * 5) | 0) - 2 + (((R() * 5) | 0) - 2) * W;
      if (c < W || c >= N - W || land.river[c] === 2 || S.taken[c] > 3) continue;
      const dist = Math.hypot(c % W - who.c % W, ((c / W) | 0) - ((who.c / W) | 0)) * land.cell; let near = road[c] ? 1 : 0.12; for (let k = 0; k < 8; k++) if (road[c + DO[k]]) near = Math.max(near, 0.7);
      if (R() < near * Math.exp(-dist / 650)) { who.houses.push({ c, a: S.t }); S.taken[c]++; }
    }
    if (who.houses.length > want + 2) { const h = who.houses.splice(1 + ((R() * (who.houses.length - 1)) | 0), 1)[0]; S.taken[h.c]--; }
  }
  S.tick = function (dt) {
    if (S.over) return; S.t += dt; S.year = 1220 + S.t * (opt.pace || 1.05);
    if (fT < 0) { S.warn = Math.max(0, 1 - (nextFlood - S.t) / 5); if (S.t > nextFlood) { fT = 0; peak = 0.7 + R() * R() * 2.6 + S.t / 200; S.events.push({ t: S.t, k: 'flood', peak }); } }
    else {
      fT += dt; const was = S.level; S.level = peak * Math.max(0, Math.min(1, fT / 2.5, (8 - fT) / 3));
      if (Math.floor(was * 4) !== Math.floor(S.level * 4)) {
        if (S.level > was) for (const who of [S.you, S.them]) if (who) for (let i = who.houses.length - 1; i > 0; i--) { const h = who.houses[i]; if (land.rem[h.c] < S.level - 0.4 && R() < 0.45) { who.houses.splice(i, 1); S.taken[h.c]--; who.pop -= 25; who.lost = (who.lost || 0) + 1; } }
        S.recount();
      }
      if (fT > 8) { fT = -1; S.level = 0; S.warn = 0; nextFlood = S.t + 12 + R() * 13;
        if (peak > 1.6) for (let c = 0; c < N; c++) if (land.river[c] === 2 && road[c] === 2 && R() < 0.10 * peak) { road[c] = 0; S.events.push({ t: S.t, k: 'bridge', c, who: owner[c] }); }
        S.recount(); }
    }
    grow(S.them, dt); if (S.you) grow(S.you, dt);
    S.thinkAt = S.thinkAt || 9;
    if (S.you && S.t > S.thinkAt && fT < 0) { S.thinkAt = S.t + (opt.rival || 9); const b = S.think(S.them); if (b) { const r = S.lay(S.them, b.cells); S.events.push({ t: S.t, k: 'rival', to: b.to, gain: b.gain, cells: r.cells }); } }
    if (S.you && S.t > 40 && S.you.pop < 12) S.over = 'gone';
    if (S.year >= 1377) S.over = S.you && S.you.pop > S.them.pop ? 'won' : 'lost';
  };
  S.recount();
  return S;
}
const api = { decode, Sim, GATES, PAIRS, VILLAGES, WILTON, SARUM, rng };
if (typeof module !== 'undefined') module.exports = api; else root.VALLEY = api;
})(typeof window !== 'undefined' ? window : globalThis);
