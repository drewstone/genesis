/* Hands, words and the shape of a run. */
(async function () {
const $ = s => document.querySelector(s), hash = location.hash, opt = (k, d) => { const m = hash.match(new RegExp('[#&]' + k + '=([\\w.-]+)')); return m ? m[1] : d; };
const stepMs = +opt('step', 0), load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const D = {}; await Promise.all(Object.keys(ART).map(async k => { D[k] = await load(ART[k]); })); D.parcels = PARCELS; D.keep = !!stepMs; D.light_ = opt('light', '') === '1'; D.samples = +opt('msaa', 4);
const land = VALLEY.decode(LAND), cv = $('#c'), Z = Scene(cv, D);
// sound may fail on any machine for its own reasons; the game never waits for it
const snd = (() => { let a = {}; try { a = Sound(); } catch (e) { console.warn(e); } return new Proxy({}, { get: (_, k) => (...x) => { try { return a[k] && a[k](...x); } catch (e) { if (!a.told) { a.told = 1; console.warn('sound', e); } } } }); })();
let S, mode = 'title', draft = null, name = '', day = 0, fade = 0, runs = 0, wins = 0, seed = +opt('seed', (Math.random() * 1e6) | 0), endT = 0, auto = null, follow = null, back = null, said = {}, later = [], stakes = null, dip = 0, pace = 1, mine = null, scale = +opt('scale', 0) || Math.min(1.5, devicePixelRatio || 1);
const TRUE = { city: [64.7, 39.4], church: [63, 43.6], bridge: [63.85, 48.15] };       // market place, cathedral, and the bishop's bridge of 1244
const after = (t, f) => later.push([t, f]), PN = VALLEY.PAIRS.length;

function fresh() { S = VALLEY.Sim(land, { seed: seed + runs * 77, water: Z.water, rival: Math.max(4.5, 6.8 - wins * .8), stone: 30 }); Z.begin(S); draft = null; day = 0; endT = 0; said = {}; name = ''; stakes = null; follow = null; guide = asking = foe = asked = null; askAt = idle = quiet = strolls = 0; aside = false; lost = []; given = []; visit = null; hang = 0; waves = []; wonWas = []; later = []; Z.storm = Z.sick = 0; }

// ---------- words: one line at a time, only when it helps
const lineEl = $('#line'); let queue = [], shown = 0, holdFor = 0, seat = [0, 0, 0];      // seat: where the sentence lies, so no name is printed under it
function tell(t, hold, now) { if (now) { queue = []; holdFor = 0; } if (queue.length > 1) return; queue.push([t, hold || 3.6]); }
const inFlood = () => mode === 'play' && S.level > .05, RIVER = { theirs: 1, drown: 1, cut: 1, raised: 1, short: 1 };       // while the water is up, the page talks of nothing else; the rest is said when it has gone down
const once = (k, t, hold, now) => { if (!said[k] && (!inFlood() || RIVER[k])) { said[k] = 1; tell(t, hold, now); return true; } };
function words(dt) { holdFor -= dt; if (holdFor > 0 && shown) return; if (queue.length) { const q = queue.shift(); lineEl.textContent = q[0]; lineEl.className = 'on'; holdFor = q[1]; shown = 1; const g = document.createRange(); g.selectNodeContents(lineEl); const r = g.getBoundingClientRect(), o = cv.getBoundingClientRect(); seat = [r.top - o.top, r.bottom - o.top, r.width / 2]; } else if (shown) { lineEl.className = ''; shown = 0; } }
const hush = () => { queue = []; holdFor = 0; };
const pairName = i => { const p = VALLEY.PAIRS[i]; return `${VALLEY.GATES[p[0]].n} to ${VALLEY.GATES[p[1]].n}`; };

// a name by the rules English place names really follow: who is near, and what the ground is
function christen(x, y) {
  const near = S.villages.map(v => [Math.hypot(v.x - x, v.y - y), v.n]).concat([[Math.hypot(S.sarum.x - x, S.sarum.y - y), 'Sarum']]).sort((a, b) => a[0] - b[0])[0], rem = land.rem[S.cellOf(x, y)];
  const stem = { Stratford: 'Strat', Bemerton: 'Bemer', Quidhampton: 'Quid', Netherhampton: 'Nether', 'West Harnham': 'Harn', 'East Harnham': 'Harn', Britford: 'Brit', Laverstock: 'Laver', Ford: 'Winter', Milford: 'Mil', Fisherton: 'Fisher', Fugglestone: 'Fuggle', Sarum: 'Sar' }[near[1]];
  let river = 9; for (let a = 0; a < 12; a++) for (const r of [.3, .6, .9, 1.2]) if (Z.water(x + Math.cos(a / 12 * 6.283) * r, y + Math.sin(a / 12 * 6.283) * r)) river = Math.min(river, r);
  return stem + (near[1] === 'Sarum' && near[0] < 2.2 ? 'bury' : rem > 22 ? 'don' : river < 1.3 ? 'bourne' : rem < 1.3 ? 'mead' : rem < 4 ? 'wick' : 'leigh');
}

// ---------- labels that belong to places. A bigger town has bigger letters, as on any map.
const placed = [];                                                               // names already on the map this frame. The first keeps its place
let foot = 0, footW = 0;                                                        // how far down and out the words of promise reach
const tags = {}; function tag(id, x, y, lift, text, cls, show, size) {
  let e = tags[id]; if (!e) { e = tags[id] = document.createElement('div'); e.className = 'tag ' + (cls || ''); $('#tags').append(e); e.h = ''; }
  // clear of the year, and of the line of promise under it
  const p = Z.screen(x, y, lift), small = cv.clientWidth <= 640; if (cls === 'gate' && Math.abs(p[0] - .5) < (small ? .46 : .3)) p[1] = Math.max(p[1], (draft ? small ? 116 : 108 : small ? 64 : 76) / cv.clientHeight);
  const on = show && p[2] && p[0] > -.05 && p[0] < 1.05 && p[1] > .02 && p[1] < 1; e.style.opacity = on ? 1 : 0; e.on = on; if (!on) return;
  if (e.h !== text) { e.textContent = text; e.h = text; e.half = 0; } if (size && Math.abs(size - (e.fs || 0)) > .6) { e.fs = size; e.style.fontSize = size.toFixed(1) + 'px'; e.half = 0; }
  if (!e.half) e.half = e.offsetWidth / 2; const w = cv.clientWidth, half = e.half; let px = p[0] * w; px = Math.min(w - half - (small && p[1] * cv.clientHeight < 122 ? 58 : 8), Math.max(half + 8, px)); let py = p[1] * cv.clientHeight; if (cls === 'gate' && px > w - 120) py = Math.min(py, cv.clientHeight - 46); const tall_ = e.fs || (cls && cls.startsWith('town') ? 20 : 15); if (foot && py - tall_ < foot && Math.abs(px - w / 2) < half + footW) py = foot + tall_ + 4; e.X = px; e.Y = py;
  // a far place gives way to the town it runs into
  if (cls === 'gate' && !e.classList.contains('hot')) { const t = tags.wilton; if (t && t.on && Math.abs(t.X - px) < half + t.half + 5 && py > t.Y - (t.fs || 20) - 6 && py < t.Y + 18) { e.style.opacity = 0; e.on = false; } }
  const mid = Math.abs(px - w / 2) - half; if ((shown && py > seat[0] - 2 && py - tall_ < seat[1] + 2 && mid < seat[2] + 4) || (mode === 'play' && py - tall_ < 50 && mid < 36)) { e.style.opacity = 0; e.on = false; }
  if (e.on) { const hit = () => placed.find(q => Math.abs(q[0] - px) < q[2] + half + 3 && py - tall_ < q[1] + 1 && py > q[1] - q[3] - 1), q = hit(); if (q && cls === 'plan') py = q[1] + tall_ + 5; else if (q && !cls.startsWith('town')) { e.style.opacity = 0; e.on = false; } if (e.on) placed.push([px, py, half, tall_]); }
  e.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-100%)`;
}
const num = v => Math.round(v).toLocaleString('en-GB'), letters = p => 14 + 18 * Math.sqrt(clamp(p, 0, 3400) / 3400);
function labels() {
  placed.length = 0;
  const play = mode === 'play' || mode === 'place', d = Z.cam.d, up = 1 + d * .011, truth = mode === 'truth', near = d > 7;
  tag('wilton', S.them.x, S.them.y, .5 + up, 'Wilton', 'town them', mode !== 'title' && near, letters(S.them.pop));
  tag('you', S.you ? S.you.x : 0, S.you ? S.you.y : 0, .3 + up, truth ? 'Salisbury' : name, 'town you', !!S.you && near, letters(S.you ? S.you.pop : 0));
  tag('sarum', S.sarum.x, S.sarum.y, up + .2, 'Old Sarum', 'small', truth || (play && (S.t < 30 || d < 40)));
  tag('bishop', TRUE.bridge[0], TRUE.bridge[1], .5 + d * .018, 'the bishop’s bridge, 1244', 'plan hot', truth && endT > 7.8);
  const w = draft && draft.what; S.gates.forEach((g, i) => { let hot = false; if (w) VALLEY.PAIRS.forEach((p, k) => { if ((p[0] === i || p[1] === i) && w.won[k] && !S.won[k]) hot = true; }); tag('g' + i, clamp(g.x, 1.4, 86.6), clamp(g.y, 1.6, 65), .4, 'to ' + g.n, 'gate', play && d > 26); tags['g' + i].classList.toggle('hot', hot); });
  S.villages.forEach((v, i) => { const hot = !!w && w.won[PN + i] && !S.won[PN + i]; tag('v' + i, v.x, v.y, .55 + d * .016, v.n, 'small', play && ((d < 46 && d > 5) || hot)); tags['v' + i].classList.toggle('hot', hot); });
  const pl = mode === 'play' && S.plan; if (pl) { const m = pl.pts[pl.pts.length * .55 | 0]; tag('plan', m[0], m[1], .5 + up * .4, pl.gain > 0 ? 'Wilton has staked a road here' : 'Wilton raises this in stone', 'plan', true); } else if (tags.plan) { tags.plan.style.opacity = 0; }
}
const stones = $('#stone'), cobbles = Array.from({ length: 20 }, () => { const e = document.createElement('i'); stones.querySelector('div').append(e); return e; });
function purse() { const on = mode === 'play' && !follow; stones.className = on ? 'on' : ''; if (!on) return; const have = S.you.stone / 3, cost = draft && draft.r ? draft.r.cost / 3 : 0; cobbles.forEach((e, i) => { const v = clamp(have - i, 0, 1); e.style.transform = `scale(${v < .15 ? 0 : .55 + .45 * v})`; e.className = v > 0 && cost && i >= have - cost - .5 ? 'spend' : ''; }); }
// anything covered is really gone: no clicks, no Tab stops
function show(el, cls) { el.className = cls || ''; el.inert = !cls || cls === 'off'; }

// ---------- hands
const ptr = new Map(); let pinch = null, tapAt = null, vel = [0, 0], cursor = null;
const rel = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
const perPx = () => Z.cam.d * .5236 / cv.clientHeight, tall = () => cv.clientHeight > cv.clientWidth * .93, far = () => tall() ? 160 : Math.max(86, 108 * cv.clientHeight / cv.clientWidth), base = () => tall() ? -Math.PI / 2 : 0;
const tilt = () => { const d = Z.cam.d; Z.cam.pitch = d < 12 ? lerp(.2, .5, ease(1.6, 12, d)) : lerp(.5, .84, ease(12, 64, d)); };
function snap(x, y, r) { let best = null, bd = r; const see = (qx, qy, w) => { const d = Math.hypot(qx - x, qy - y) * w; if (d < bd) { bd = d; best = [qx, qy]; } }; if (S.you) see(S.you.x, S.you.y, .6); const c0 = S.cellOf(x, y), n = Math.ceil(r / S.U) + 1; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const c = c0 + i + j * S.W; if (c > 0 && c < S.N && S.road[c]) see(S.px[c], S.py[c], 1); } return best; }
// what is under a press: your town's own name counts as your town
function under(e, touch) { const t = tags.you; if (t && t.on && S.you) { const r = t.getBoundingClientRect(); if (e.clientX > r.left - 6 && e.clientX < r.right + 6 && e.clientY > r.top - 4 && e.clientY < r.bottom + 6) return [S.you.x, S.you.y]; } const q = Z.pick(...rel(e)); if (touch) return q && S.you && Math.hypot(q[0] - S.you.x, q[1] - S.you.y) < Math.max(perPx() * 28, .4 + .034 * Math.sqrt(S.you.pop)) ? [S.you.x, S.you.y] : null; return q && snap(q[0], q[1], Math.max(.5, perPx() * (touch ? 26 : 16))); }
// your own door, however many people stand at it. Close to, only the door itself; from high up, the whole town.
function atDoor(e, touch) { const t = tags.you; if (t && t.on) { const r = t.getBoundingClientRect(); if (e.clientX > r.left - 6 && e.clientX < r.right + 6 && e.clientY > r.top - 4 && e.clientY < r.bottom + 6) return true; } const q = Z.pick(...rel(e)); return !!q && Math.hypot(q[0] - S.you.x, q[1] - S.you.y) < (Z.cam.d < 14 ? .3 : Math.max(perPx() * (touch ? 32 : 24), .4 + .034 * Math.sqrt(S.you.pop))); }
// in a feed one finger moving over the picture belongs to the page, unless it began at your own door
cv.addEventListener('touchstart', e => { if (mode === 'title') return; if (e.touches.length > 1 || (mode === 'play' && under(e.touches[0], true))) e.preventDefault(); }, { passive: false });
function down(e) {
  // a first finger means every earlier one has gone, whether or not we were told
  if (e.isPrimary && ptr.size) { ptr.clear(); pinch = null; draft = null; tapAt = null; }
  const p = rel(e); ptr.set(e.pointerId, p); if (ptr.size === 2) { draft = null; tapAt = null; const [a, b] = [...ptr.values()]; pinch = { l: Math.hypot(a[0] - b[0], (a[1] - b[1]) * cv.clientHeight / cv.clientWidth), d: Z.cam.d, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
  if (ptr.size > 2 || (e.button && e.button > 0)) return; if (visit) { const s = under(e, true); rise(6); tapAt = null; if (s) draft = { pts: [s], what: null, r: null, dirty: false, touch: e.pointerType === 'touch' }; return; } tapAt = { p, moved: 0, touch: e.pointerType === 'touch' }; vel = [0, 0];
  if (mode === 'play' && !follow) { const s = under(e, tapAt.touch); if (s) { draft = { pts: [s], what: null, r: null, dirty: false, touch: tapAt.touch }; tapAt.road = true; if (auto) auto.k = Math.max(auto.k, 6); } }
}
function move(e) {
  const p = rel(e); cursor = e.pointerType === 'mouse' ? p : null; if (!ptr.has(e.pointerId)) return; const was = ptr.get(e.pointerId); ptr.set(e.pointerId, p); if (tapAt) tapAt.moved = Math.max(tapAt.moved, Math.hypot((p[0] - tapAt.p[0]) * cv.clientWidth, (p[1] - tapAt.p[1]) * cv.clientHeight));
  if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()], l = Math.hypot(a[0] - b[0], (a[1] - b[1]) * cv.clientHeight / cv.clientWidth), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zoom(pinch.d * pinch.l / Math.max(.02, l), m); shove(pinch.m, m); pinch.m = m; return; }
  if (draft) { if ((tapAt && tapAt.moved < 5) || (auto && Math.abs(auto.d - Z.cam.d) > auto.d * .08)) return; const q = Z.pick(...p); if (q) extend(q); return; }
  if (tapAt && tapAt.moved > 6 && mode !== 'title' && !tapAt.touch) { if (follow) unfollow(); shove(was, p); }   // one finger over the land belongs to the page; two move the valley
}
function shove(a, b) { const A = Z.pick(...a), B = Z.pick(...b); if (!A || !B) return; const dx = A[0] - B[0], dy = A[1] - B[1]; if (Math.hypot(dx, dy) > 30) return; Z.cam.x = clamp(Z.cam.x + dx, 2, 86); Z.cam.y = clamp(Z.cam.y + dy, 4, 63); vel = [dx * 30, dy * 30]; auto = null; Z.aim(); }
function zoom(d, at) { if (follow) unfollow(true); d = clamp(d, 1.7, far()); const A = at && Z.pick(...at); Z.cam.d = d; tilt(); Z.aim(); const B = at && Z.pick(...at); if (A && B && Math.hypot(A[0] - B[0], A[1] - B[1]) < 30) { Z.cam.x = clamp(Z.cam.x + A[0] - B[0], 2, 86); Z.cam.y = clamp(Z.cam.y + A[1] - B[1], 4, 63); } auto = null; Z.aim(); }
function extend(q) {
  const pts = draft.pts, l = pts[pts.length - 1]; q = [clamp(q[0], .8, 87.2), clamp(q[1], .8, 65.2)]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) < .22) return;
  for (let i = 0; i < pts.length - 4; i++) if (Math.hypot(pts[i][0] - q[0], pts[i][1] - q[1]) < .45) { pts.length = i + 1; draft.dirty = true; return; }   // drawing back over the line rubs it out
  pts.push(q); draft.dirty = true;
}
const round = pts => { let p = pts; for (let r = 0; r < 2; r++) p = p.flatMap((q, i) => i < p.length - 1 ? (i ? [] : [q]).concat([[q[0] * .75 + p[i + 1][0] * .25, q[1] * .75 + p[i + 1][1] * .25], [q[0] * .25 + p[i + 1][0] * .75, q[1] * .25 + p[i + 1][1] * .75]]) : [q]); return p; };
// the ways that would change hands, as lines to draw
function changes(w) { const out = []; VALLEY.PAIRS.forEach((p, i) => { if (S.won[i] === w.won[i]) return; const c = Z.way(w.won[i] ? w.P[0] : w.P[1], S.gates[p[0]].c, S.gates[p[1]].c); let s = []; for (let q = 0; q < c.length; q += 2) s.push([S.px[c[q]], S.py[c[q]]]); for (let r = 0; r < 2; r++) s = s.map((q, j) => j && j < s.length - 1 ? [(s[j - 1][0] + 2 * q[0] + s[j + 1][0]) / 4, (s[j - 1][1] + 2 * q[1] + s[j + 1][1]) / 4] : q); out.push({ pts: s, won: w.won[i], w: p[2], i }); }); return out; }
function consider() {                                                                      // what would this road do?
  if (!draft || !draft.dirty || draft.pts.length < 2) return; draft.dirty = false; const e = draft.pts[draft.pts.length - 1], s = snap(e[0], e[1], Math.max(.5, perPx() * 13)), end = s && Math.hypot(s[0] - draft.pts[0][0], s[1] - draft.pts[0][1]) > .8 ? s : null;
  const f = S.follow(round(end ? draft.pts.concat([end]) : draft.pts), guide && guide.cells, clamp(perPx() * (draft.touch ? 20 : 14), .5, 1.5)); draft.line = f.pts; draft.cells = f.cells; draft.r = S.reach(draft.cells, S.you.stone); draft.what = S.what(draft.r.cells, draft.r.raise); draft.turns = changes(draft.what);
  const lv = draft.r.raise ? 3 : 2, on = new Set(draft.r.cells), wet = S.mark - S.deck(lv); draft.runs = []; draft.wet = 0; let run = null;   // where the last flood would have covered it
  draft.line.forEach((p, i) => { const c = draft.cells[i], k = !on.has(c) ? 2 : S.mark && lv < 3 && (land.river[c] === 2 ? S.mark > 1.05 : land.rem[c] < wet) ? 1 : 0; if (k === 1) draft.wet++; if (!run || run.k !== k) { const n = { k, pts: run ? [run.pts[run.pts.length - 1]] : [] }; draft.runs.push(n); run = n; } run.pts.push(p); });
  const n = draft.turns.filter(t => t.won).length; if (n > (draft.n || 0)) snd.pluck(n * 2); draft.n = n;
}
function upp(e) {
  const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; if (e.type === 'pointercancel') { draft = null; tapAt = null; vel = [0, 0]; return; }
  const tapped = tapAt && tapAt.moved < 7 && p; if (tapped) { draft = null; vel = [0, 0]; if (mode === 'place') { const q = Z.pick(...p); if (q) place(q); } else if (mode === 'play') { if (follow) unfollow(); else if (atDoor(e, tapAt.touch)) tell('Drag from your door to lay a road.', 2.6, true); else walkWith(p, tapAt.touch); } tapAt = null; return; }
  if (draft) { consider(); if (draft.r && draft.line && draft.line.length > 2) { const raise = draft.r.raise, l = S.lay(S.you, draft.line, draft.cells); if (l) { snd.dig(); if (guide || asking || said.guide === 1) { hush(); said.guide = 2; } guide = asking = null; idle = 0; lost = lost.filter(b => !l.cells.some(c => Math.hypot(S.px[c] - b.x, S.py[c] - b.y) < 1.3)); if (!l.whole) once('short', 'The stone ran out. Carry the road on when more comes in.'); if (raise) once('raised', 'Stone, standing clear of the river. It will hold.'); } else if (S.you.stone < 3) tell('Not enough stone yet.', 1.8, true); } draft = null; } tapAt = null;
}
// Where to stand so that all of these are in sight, between the year at the top and the stone at the foot, and no further off than that.
function frame(pts, k, near) {
  const c = Z.cam, was = { x: c.x, y: c.y, d: c.d, yaw: c.yaw, pitch: c.pitch }, w = cv.clientWidth, h = cv.clientHeight, box = [Math.min(.12, 70 / w), Math.min(.25, (w <= 640 ? 132 : 104) / h), 1 - Math.min(.12, 70 / w), 1 - Math.min(.27, (w <= 640 ? 158 : 118) / h)]; let best = null;
  const see = () => { Z.aim(); const b = [9, 9, -9, -9]; for (const p of pts) { const q = Z.screen(p[0], p[1], 0); if (!q[2]) return null; b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); } return b; };
  const fits = d => { c.d = d; tilt(); let b = null; for (let i = 0; i < 6; i++) { b = see(); if (!b) { c.y = 35; c.x = 44; return false; } const A = Z.pick((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), B = Z.pick((box[0] + box[2]) / 2, (box[1] + box[3]) / 2); if (!A || !B) break; c.x = clamp(c.x + A[0] - B[0], 2, 86); c.y = clamp(c.y + A[1] - B[1], 4, 63); } b = see(); return !!b && b[0] > box[0] - .015 && b[1] > box[1] - .015 && b[2] < box[2] + .015 && b[3] < box[3] + .015; };
  c.yaw = base(); c.x = 44; c.y = 35; let lo = near || (tall() ? 62 : 54), hi = far(); if (fits(lo)) best = { x: c.x, y: c.y, d: lo }; else { for (let i = 0; i < 8; i++) { const d = (lo + hi) / 2; if (fits(d)) { best = { x: c.x, y: c.y, d }; hi = d; } else lo = d; } if (!best) { fits(far()); best = { x: c.x, y: c.y, d: far() }; } }
  Object.assign(c, was); Z.aim(); return Object.assign(best, { k: k || 1.1, yaw: base() });
}
function both(q) { auto = frame([[S.them.x, S.them.y], q]); }
function place(q) { if (!S.settle(q[0], q[1])) { tell(Z.water(q[0], q[1]) ? 'That is the river.' : 'Too close to Wilton. They would not have it.', 2.2, true); return; } name = christen(q[0], q[1]); wonWas = Array.from(S.won); mode = 'play'; both(q); look({ now: 1, x: q[0], y: q[1], d: 5, hold: 3.5, k: 2, pace: .3, yaw: base() - .25 }); snd.hammer(1); snd.pluck(3); tell(`You call it ${name}. Nobody comes. The road runs through Wilton.`, 3.4, true); guide = null; asking = S.thinking(S.you); }
// a new town is shown one road that would pay, so the first stone is not wasted. After that you are on your own.
// Later the dots come back when stone lies idle, or when there is a road that would beat the one Wilton has staked.
let guide = null, asking = null, askAt = 0, idle = 0, foe = null, asked = null, lost = [], given = []; const mineYet = () => S.lines.some(l => l.who === 1);
const placeName = (x, y) => S.villages.concat([Object.assign({ n: 'Old Sarum' }, S.sarum), Object.assign({ n: 'Wilton' }, S.them)]).sort((p, r) => Math.hypot(p.x - x, p.y - y) - Math.hypot(r.x - x, r.y - y))[0].n;
// bring the whole of a road into sight, with both towns, unless it already is
function showWay(pts, always) { const all = pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1), seen = !visit && !auto && (mineYet() ? all : all.concat([[S.them.x, S.them.y], [S.you.x, S.you.y]])).every(p => { const q = Z.screen(p[0], p[1], 0); return q[2] && q[0] > .03 && q[0] < .97 && q[1] > .08 && q[1] < 1 - 128 / cv.clientHeight && !(q[0] * cv.clientWidth > cv.clientWidth - 66 && q[1] * cv.clientHeight < 104); }); if (seen && !always) return; const f = frame(all.concat([[S.you.x, S.you.y], [S.them.x, S.them.y]]), 1.3); if (visit) view = f; else if (!draft && !ptr.size && !follow) auto = f; else return; aside = mineYet(); }
// the camera went aside to show some dots: when they are gone, and your hand is off the map, it goes home
let aside = false, quiet = 0, strolls = 0;
function tidy(dt) {
  if (aside && !guide && !asking && !draft && !visit && !follow && !ptr.size && idle > 1.6) { aside = false; if (!auto) { both([S.you.x, S.you.y]); auto.k = .9; } }
  quiet = draft || visit || follow || auto || guide || queue.length || shown || S.plan || waves.length || S.level > .05 || S.warn > .5 || !mineYet() || S.busy.length ? 0 : quiet + dt; if (quiet > 4 && idle > 4) { quiet = 0; stroll(); }
}
// a quiet stretch: go down and see how people live. A cart coming to a bridge if there is one, or else the street by the church.
function stroll() {
  let best = null, bs = 9; if (strolls++ % 2 === 0) for (const f of Z.folk()) if (f.mine && f.kind !== 1 && f.x > 3 && f.x < 85 && f.y > 3 && f.y < 63) for (const b of Z.bridges) { const d = Math.hypot(b.x - f.x, b.y - f.y); if (d < 2.4 && Math.cos(f.a) * (b.x - f.x) + Math.sin(f.a) * (b.y - f.y) > .3 * d && d < bs) { bs = d; best = f; } }
  if (best) look({ gap: 16, f: best, d: 3, hold: 5.5, k: 2, pace: .12, yaw: base() + .6 }); else { const h = S.you.houses, q = h[(h.length * .4) | 0] || S.you, a = S.you.green || [S.you.x, S.you.y]; look({ gap: 16, x: (q.x + a[0]) / 2, y: (q.y + a[1]) / 2, d: 3.6, hold: 5, k: 1.8, pace: .3, yaw: base() - .5 + strolls * .4 }); }
}
const promise = (b, w, turns) => { const up = turns.filter(t => t.won).sort((p, r) => r.w - p.w)[0], v = S.villages.find((v, i) => w.won[PN + i] && !S.won[PN + i]); return up ? `turn everyone going ${pairName(up.i)} your way` : v ? `bring ${v.n} to your door` : null; };
function again_() {                                                                        // the dots, once you have a road of your own
  const p = S.plan && S.plan.gain > 0 && stakes && stakes.plan === S.plan ? S.plan : null; if (guide && (guide.first || (guide.foe && guide.foe !== p) || S.t - guide.t > 26)) guide = null;
  if (guide && guide.stamp !== S.stamp) { const w = S.what(guide.cells, guide.raise); guide.stamp = S.stamp; guide.turns = changes(w); if (!guide.raise && !guide.foe && !promise(null, w, guide.turns)) guide = null; }
  if (S.level > .05 || S.warn > .7) { asking = null; if (!guide || !guide.foe) guide = null; return; }
  if (asking) { const q = asking.next(); if (!q.done) return; asking = null; const b = q.value; askAt = S.t + 9; if (foe && (!b || !b.beats || S.plan !== foe)) return; if (!b || (!b.raise && !b.beats && b.gain < 1.4)) return; const w = S.what(b.cells, b.raise), turns = changes(w), pts = S.smooth(b.cells), say = b.raise ? null : promise(b, w, turns); if (!b.raise && !b.beats && !say) return;
    const kind = foe ? 'foe' : b.raise ? 'raise' : 'road', before = given.filter(g => g.kind === kind).length, fresh_ = b.cells.filter(c => S.price(c, b.raise) > 0); if (before > 2 || given.some(g => fresh_.filter(c => g.on.has(c)).length > fresh_.length * .5)) { askAt = S.t + 14; return; } given.push({ kind, on: new Set(b.cells) });
    guide = { pts, cells: b.cells, raise: b.raise, turns, foe, stamp: S.stamp, t: S.t }; showWay(pts); const also = say ? ` It would ${say}, too.` : ''; tell(foe ? ['There is still time. A road along the dots would make Wilton’s stakes useless.', `You can beat Wilton to this one as well, along the dots.${also}`, `Wilton is staking again. The dots would leave it nothing to dig for.${also}`][before] : b.raise ? ['You have stone to spare. Draw along the dots to raise that road before the river comes back.', 'This stretch is still timber. Raise it along the dots while the river is low.', 'One more crossing the river could take. The dots show which.'][before] : [`You have stone to spare. A road along the dots would ${say}.`, `The dots would ${say}.`, `There is one more road worth the stone. It would ${say}.`][before], foe ? 5 : 6, true); return; }
  if (draft || follow || visit || ptr.size || S.busy.some(l => l.who === 1)) return;
  if (p && asked !== p && S.you.stone > 9 && idle > 2) { asked = foe = p; asking = S.thinking(S.you, 0, p.cells); } else if (!p && !guide && idle > 12 && S.you.stone > 25 && S.t > askAt) { foe = null; asking = S.thinking(S.you, 0, null, true); }
}
function advise(dt) {
  if (mode !== 'play') { guide = asking = null; return; } idle = draft ? 0 : idle + dt; if (mineYet()) { again_(); return; } if (!asking) { if (S.t > askAt && !draft) asking = S.thinking(S.you); return; } const q = asking.next(); if (!q.done) return; asking = null; askAt = S.t + 6; const b = q.value, near = S.villages.slice().sort((p, r) => Math.hypot(p.x - S.you.x, p.y - S.you.y) - Math.hypot(r.x - S.you.x, r.y - S.you.y))[0].n;
  if (!b) { guide = null; once('noway', `No road you can afford from here would turn anyone. Reach for ${near}, and grow.`, 60); return; } const w = S.what(b.cells), fresh_ = !guide; guide = { first: true, cells: b.cells, pts: S.smooth(b.cells), turns: changes(w) }; if (fresh_ || b.to !== said.to) showWay(guide.pts, fresh_); said.to = b.to; const up = guide.turns.filter(t => t.won).sort((p, r) => r.w - p.w)[0], v = S.villages.find((v, i) => w.won[PN + i] && !S.won[PN + i]);
  once('guide', up ? `A road along the dots would turn everyone going ${pairName(up.i)} your way. Drag from your door.` : v ? `A road along the dots would bring ${v.n} to your door. Drag from your door.` : `The dots are the quickest way to a road from here. Drag from your door.`, 90);
}
// The camera goes down by itself for a moment worth seeing, and comes back up. A press brings it up at once.
let visit = null, view = null, lastVisit = -99, hang = 0, waves = [], wonWas = [];
function look(o) { if (mode !== 'play' || follow || draft || ptr.size || (!o.now && Z.now - lastVisit < (o.gap || 13))) return false; if (!visit) view = auto && !auto.zoom ? Object.assign({}, auto) : { x: Z.cam.x, y: Z.cam.y, d: Z.cam.d }; visit = Object.assign({ t: 0, k: 1.5, hold: 4, pace: .3 }, o); lastVisit = Z.now; auto = null; vel = [0, 0]; return true; }
function rise(k) { if (!visit) return; auto = { x: view.x, y: view.y, d: view.d, k: k || 1.6, yaw: base() }; visit = null; lastVisit = Z.now; }
function visiting(dt, turn) {
  const v = visit, c = Z.cam, f = v.f, k = 1 - Math.exp(-dt * v.k * ease(0, .5, v.t)); v.t += dt; if (f && f.x !== undefined && !f.done) { v.x = f.x; v.y = f.y; } c.x += (v.x - c.x) * k; c.y += (v.y - c.y) * k; c.d *= Math.pow(v.d / c.d, k); tilt(); turn(v.yaw === undefined ? base() : v.yaw + v.t * .035, k * .8); if (v.t > v.hold || mode !== 'play') rise();
}
// ways that have just changed hands: a light runs along each, and then you are taken to someone who turned round
function turned() {
  if (S.won.length !== wonWas.length) { wonWas = Array.from(S.won); return; } let up = 0; VALLEY.PAIRS.forEach((p, i) => { if (S.won[i] === wonWas[i]) return; const c = Z.way((S.won[i] ? S.you : S.them).P, S.gates[p[0]].c, S.gates[p[1]].c), pts = S.smooth(c); waves.push({ pts, won: S.won[i], w: p[2], t: 0 }); if (S.won[i]) up += p[2]; });
  wonWas = Array.from(S.won); if (waves.length && S.t > 1) hang = up > 0 && !draft ? 2 : Math.max(hang, .8); if (up > (said.dive ? 2 : 0) && (!said.dive || S.level < .05)) said.dive = -1;
}
// down to someone turning round, or else the first who comes
function dive() { let best = null, bs = 1e9; said.dived = said.dived || 0; for (const f of Z.folk()) if (f.mine && f.toward && f.x > 2 && f.x < 86 && f.y > 2 && f.y < 64) { const s = Math.hypot(f.x - S.you.x, f.y - S.you.y) + (f.kind === 0 ? 0 : 6) + (f.turned > .15 ? 0 : 40); if (s < bs) { bs = s; best = f; } } return !!best && look({ now: !said.dived++, f: best, d: 2.7, hold: 5, k: 2.1, pace: .09, yaw: base() + .5 }); }
// go down and walk beside someone
function walkWith(p, touch) {
  let best = null, bd = touch ? 30 : 20; for (const f of Z.folk()) { if (f.x === undefined) continue; const q = Z.screen(f.x, f.y, .06), d = Math.hypot((q[0] - p[0]) * cv.clientWidth, (q[1] - p[1]) * cv.clientHeight); if (q[2] && d < bd) { bd = d; best = f; } } if (best) walk(best);
}
function walk(best) {
  back = visit ? view : { x: Z.cam.x, y: Z.cam.y, d: Z.cam.d }; visit = null; follow = best; auto = null; said.walk = 1; const f = best, to = f.mine ? name : 'Wilton', who = ['A cart', 'Someone on foot', 'A rider'][f.kind]; let t; if (f.i >= PN) t = `${who} from ${S.villages[f.i - PN].n}, going to market at ${to}.`; else { const g = VALLEY.PAIRS[f.i], a = VALLEY.GATES[g[f.dir ? 1 : 0]].n, b = VALLEY.GATES[g[f.dir ? 0 : 1]].n; t = `${who} from ${a}, bound for ${b} by way of ${to}.`; } tell(t, 5, true); snd.pluck(2);
}
function unfollow(stay) { follow = null; if (!stay && back) auto = Object.assign({ k: 1.8, yaw: base() }, back); else auto = { x: Z.cam.x, y: Z.cam.y, d: Math.max(8, Z.cam.d), k: 2, yaw: base() }; }
cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch (_) {} down(e); }); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', upp); cv.addEventListener('pointercancel', upp); cv.addEventListener('pointerleave', () => { cursor = null; });
for (const [id, k] of [['#nearer', .62], ['#further', 1.6]]) $(id).onclick = () => { if (follow) unfollow(true); const c = Z.cam, f = auto && auto.zoom ? auto : c, d = clamp(f.d * k, 1.7, far()), y = S.you && k < 1 && c.d > 30 ? S.you : c; auto = { x: y.x, y: y.y, d, k: 3.2, yaw: base(), zoom: 1 }; };
// the wheel turns the page, as it does everywhere else; with Ctrl or Command it brings you nearer
cv.addEventListener('wheel', e => { if (mode === 'title' || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); zoom(Z.cam.d * Math.exp(clamp(e.deltaY, -120, 120) * .0022), rel(e)); }, { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
const keys = {}; addEventListener('keydown', e => { if (mode === 'title') return; keys[e.key] = 1; if (e.key.startsWith('Arrow')) e.preventDefault(); if (e.key === 'Escape') { draft = null; if (follow) unfollow(); } }); addEventListener('keyup', e => { keys[e.key] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });

// ---------- what just happened
Z.arrived = f => { if (f.mine) snd.coin(); }; Z.built = k => { if (mode !== 'play') return; snd.bell(k); after([.4, 1, 2, 4.5][k], () => { if (S.you && S.you.green) look({ now: k > 1, gap: k ? 4 : 13, x: S.you.green[0], y: S.you.green[1], d: [5, 6.5, 9, 13][k], hold: [3, 4, 4.5, 6][k], pace: k > 2 ? .55 : .35, yaw: base() + .35 }); }); if (k > 0) once('church' + k, ['', `${name} has a church of its own.`, 'Masons come. There will be a minster.', 'They are raising a spire. You will see it from Wilton.'][k], 4); };
function hear() {
  for (const e of S.events) {
    if (e.k === 'turn') turned(); if (e.k === 'turn' && S.t > 1) { if (e.up > e.down) { if (e.up > 2) snd.turn(e.up); if (!said.first && !inFlood() && S.lines.some(l => l.who === 1 && l.done >= l.cells.length)) { said.first = 1; tell('Look at the carts. They are turning to you.', 3.6, true); once('second', 'Roads cost stone. Travellers bring you more.', 3.6); } } else if (e.down > 2) { snd.lose(); } }
    if (e.k === 'stake') { if (e.gain > 0) { snd.drum(); const p = S.plan, w = S.what(S.reach(p.cells, S.them.stone).cells); stakes = { turns: changes(w), plan: p }; once('stake', 'Red stakes: Wilton will dig there soon. Get in first, or make it useless.', 5, true); } }
    if (e.k === 'foiled' && e.yours) { snd.turn(6); for (let i = 0; i < e.pts.length; i += 3) Z.puff(e.pts[i][0], e.pts[i][1], .05, .3, [.62, .22, .14], .7, 1.5, .4); tell(`Wilton pulls up its stakes. You have made that road useless.`, 4, true); }
    if (e.k === 'rival' && e.gain > 2.9) { snd.drum(); if (said.stake > 1) tell(`Wilton digs its road towards ${e.to}.`, 2.2); said.stake = 2; }
    if (e.k === 'flood') { snd.flood(e.peak); hush(); }
    if (e.k === 'swept') { snd.crash(); for (let i = 0; i < 12; i++) Z.puff(e.x + (Math.random() - .5) * .5, e.y + (Math.random() - .5) * .5, .05, .12, [.85, .88, .9], .6, 1.4, .3); if (e.who === 1) { said.swept = 1; if (!lost.some(b => Math.hypot(b.x - e.x, b.y - e.y) < 1.3)) { lost.push({ x: e.x, y: e.y, c: e.c, t: S.t }); if (lost.length > 2) lost.shift(); } if (S.flood && !S.flood.took) { S.flood.took = 1; const n = placeName(e.x, e.y); tell(`The river has taken your timber bridge near ${n}. Draw it again, or raise it in stone.`, 5.5, true); after(visit ? Math.max(.2, visit.hold - visit.t) : .1, () => look({ now: 1, x: e.x, y: e.y, d: 6.5, hold: 4, k: 2, pace: .35, yaw: base() + .4 })); } } else once('theirs', 'Their bridge is gone. For now the road is open to you.', 3.4); }
    if (e.k === 'drown') { Z.lost(Object.assign({ drown: 1 }, e)); if (e.who === 1) once('drown', 'Low ground drowns.', 2.6); } if (e.k === 'leave') { Z.lost(e); if (e.who === 2 && S.them.pop < 700) once('thin', 'Doors are shut in Wilton. Its fields are going back to grass.', 4); if (e.who === 1 && S.t > 20) once('thinyou', 'Families are leaving. The road is slipping away from you.', 3.4); }
    if (e.k === 'dry') { once('line', 'The flood has left its line on the ground. A road drawn below it shows blue.', 5) || once('stone', 'Draw along a road you have made to raise it in stone. The river cannot take stone.', 5); }
    if (e.k === 'wet') tell('1315. It rains all summer, and the next, and the next.', 4.5, true); if (e.k === 'plague') { tell('1348. The pestilence comes in with the carts.', 5, true); snd.toll(); } if (e.k === 'healed') tell('It took the same share of both towns. The roads decide which one fills again.', 5, true); if (e.k === 'over') finish();
    if (e.k === 'open' && e.who === 1) snd.hammer(.6);
  } S.events.length = 0; if (!S.you) return; if (lost.length) lost = lost.filter(b => !S.road[b.c] && S.t - b.t < 24); if (S.flood && inFlood()) highWater(S.flood);
  if (S.warn > .25 && once('rain', 'Rain on the hills. The river will rise.', 3.6, true)) said.rain = 1; if (S.t > 6 && S.you.thirst < .9) once('dry', 'The wells are deep up here, and often dry.', 4);
  if (S.t > 34 && !queue.length && !shown && Z.folk().some(f => f.mine)) once('walk', 'Tap anyone on the road to walk with them.', 3.6);
}

// the river among your houses: go down and see it. Or else see who is left waiting at its edge.
function highWater(f) {
  if (!f.streets) { const h = S.you.houses.filter(h => S.level - Z.rem(h.x, h.y) > .12); if (h.length > 1 && h.length >= S.you.houses.length * .12) { f.streets = said.streets = (said.streets || 0) + 1; tell([`The river is in the streets of ${name}.`, 'The water is at the doors again.', 'Up come the floorboards. The river is back.'][(f.streets - 1) % 3], 4.5, true);
    const m = h.reduce((a, q) => [a[0] + q.x / h.length, a[1] + q.y / h.length], [0, 0]); look({ now: f.streets === 1, x: (m[0] + S.you.x) / 2, y: (m[1] + S.you.y) / 2, d: 5.4, hold: 6, k: 1.7, pace: .42, yaw: base() + .35 }); } }
  if (follow && follow.wait > .3 && !follow.stuck) { follow.stuck = 1; tell('The road goes under the water. They wait for it to drop.', 3.6, true); }
  if (follow && follow.lost && !follow.gaveUp) { follow.gaveUp = 1; tell('They give it up, and turn for home.', 3.6, true); }
  if (S.level > .6 && Z.folk().filter(q => q.mine && (q.wait > .2 || q.lost)).length > 1) once('cut', 'They wait at the water’s edge, and some turn for home.', 4);
}

// ---------- the end of a run, and what really happened
const card = $('#card');
function finish() { mode = 'end'; endT = 0; draft = null; hush(); if (follow) unfollow(); else both([S.you.x, S.you.y]); snd.end(S.over); if (S.over === 'won') wins++; mine = nearest(); }
function nearest() { let b = 1e9; for (const q of Z.bridges || []) if (S.owner[q.c] === 1 && S.road[q.c] > 1) b = Math.min(b, Math.hypot(q.x - TRUE.bridge[0], q.y - TRUE.bridge[1]) * 100); return b; }
function ending(dt) {
  const was = endT; endT += dt; const cross = t => was < t && endT >= t;
  if (cross(.4)) { const gone = S.over === 'gone'; card.innerHTML = gone ? `<h2>${S.year | 0}</h2><p>The last of them shuts the door. ${name} goes back to grass.</p>` : `<h2>1377</h2><p>The king puts a tax on heads, so his men come to count them.</p><div class="tally"><span class="you"><b>${num(S.you.pop)}</b>${name}</span><span class="them"><b>${num(S.them.pop)}</b>Wilton</span></div><p>${S.over === 'won' ? 'The road is yours, and the valley with it.' : 'The road never quite left Wilton.'}</p>`; show(card, 'on'); }
  if (cross(6.4)) show(card, ''); if (cross(6.8)) dip = 1; if (cross(7.3)) reveal();
  if (cross(10.2)) { card.innerHTML = `<h2>What really happened here</h2><p>In 1244 a bishop put a stone bridge across the river, just there. The road from London to the west swung over it and left Wilton behind. In 1377 the king’s men counted <b>3,226</b> taxpayers in Salisbury and <b>639</b> in Wilton.</p><p>${mine < 9000 ? `Your nearest bridge stood <b>${mine < 1000 ? Math.max(10, Math.round(mine / 10) * 10) + ' metres' : (mine / 1000).toFixed(1) + ' kilometres'}</b> from his. ` : ''}His is still in use.</p><p class="src">A History of the County of Wiltshire, volumes 4 and 6. Ground: Environment Agency survey.</p><button id="again">Settle again</button>`; show(card, 'on low'); $('#again').onclick = again; }
}
// the same valley, with the city that people really built: first the bridge from the river bank, then what it did
function reveal() { S = VALLEY.Sim(land, { seed: 3, water: Z.water }); S.truth({ city: TRUE.city, church: TRUE.church, bridge: [[64.05, 46.9], TRUE.bridge, [63.5, 49.6]], west: round([[64.3, 40.4], [64.2, 44.6], [64.05, 46.9], TRUE.bridge, [63.5, 49.6], [58, 53.6], [52, 57.9], [46, 61.2], [S.gates[3].x + 2, 64]]) }); mode = 'truth'; stakes = null; Z.begin(S); auto = null; Object.assign(Z.cam, { x: 63.7, y: tall() ? 50 : 49.2, d: tall() ? 19 : 12.5, yaw: 0 }); tilt(); auto = null; after(3.4, () => { if (mode === 'truth') auto = tall() ? { x: 62.5, y: 52, d: 46, k: .42, yaw: 0 } : { x: 62.4, y: 50.5, d: 27, k: .42 }; }); day = .3; snd.bell(3); }
function again() { show(card, ''); card.textContent = ''; runs++; fresh(); mode = 'place'; dip = 1; home(1); hush(); tell('Put down the first house. Somewhere else, this time?', 90, true); snd.start(); }
function home(k) { const h = frame(S.villages.concat([S.them, S.sarum]).map(v => [v.x, v.y]), k, 60); if (k) auto = Object.assign({ k }, h); else Object.assign(Z.cam, h); tilt(); }
$('#begin').onclick = () => { show($('#title'), 'off'); mode = 'place'; home(.9); tell('It is 1220. Put down the first house.', 90, true); snd.wake(); snd.start(); };   // the game first, then the sound
const mute = $('#mute'); mute.onclick = () => { mute.textContent = snd.mute() ? 'Sound off' : 'Sound on'; };

// ---------- the marks your hand makes, and theirs
const GOLD = [1, .78, .3], RED = [.95, .2, .12];
function marks() {
  const wide = Math.max(1, Z.cam.d / 42);
  if (mode === 'place' && cursor) { const q = Z.pick(...cursor); if (q && Math.hypot(q[0] - S.them.x, q[1] - S.them.y) > 14 && !Z.water(q[0], q[1])) Z.ring(q[0], q[1], .55 * wide, .05 * wide, [1, .92, .7], 0); }
  for (const b of lost) { const a = .5 + .5 * Math.sin(Z.now * 5); if (mode === 'play') Z.ring(b.x, b.y, (.55 + .1 * a) * wide, .07 * wide, [1, .3 + .2 * a, .16], 0); }
  if (draft && draft.r && !draft.r.whole && draft.runs) { const r = draft.runs.filter(r => r.k !== 2).pop(), e = r && r.pts[r.pts.length - 1]; if (e) Z.ring(e[0], e[1], .42 * wide, .08 * wide, [1, .62, .3], 0); }
  if (mode === 'play' && (!mineYet() || (guide && S.level <= .05))) { if (!draft) Z.ring(S.you.x, S.you.y, (.62 + .08 * Math.sin(Z.now * 4)) * wide, .05 * wide, [1, .92, .7], 0); if (guide) { if (!draft) { for (const t of guide.turns) if (t.won) Z.ribbon(t.pts, (.06 + t.w * .01) * wide, GOLD, 1); const n = guide.pts.length - 1, k = (Z.now * .42) % 1.35 * n, g = guide.pts[Math.min(n, k | 0)]; Z.ring(g[0], g[1], .3 * wide, .09 * wide, [1, 1, .95], 0); } Z.ribbon(guide.pts, .2 * wide, [.16, .1, .04], 0); Z.ribbon(guide.pts, .15 * wide, [1, 1, .95], 3); } }
  if (mode === 'play' && Z.cam.d > 14 && S.plan && stakes && stakes.plan === S.plan) { const a = .5 + .5 * Math.sin(Z.now * 6); Z.ribbon(S.plan.pts, .1 * wide, [.95, .16 + .1 * a, .1], 2); if (!draft) for (const t of stakes.turns) if (!t.won) Z.ribbon(t.pts, (.08 + t.w * .014) * wide, RED, 1); }
  if (draft && draft.runs) { for (const r of draft.runs) if (r.pts.length > 1) Z.ribbon(r.pts, (r.k === 2 ? .08 : draft.r.raise ? .16 : .13) * Math.max(1, wide * .9), r.k === 2 ? [1, .75, .5] : r.k === 1 ? [.25, .62, 1] : draft.r.raise ? [.86, .88, .92] : [1, .94, .76], r.k === 2 ? 2 : 0); for (const t of draft.turns) Z.ribbon(t.pts, (.1 + t.w * .018) * wide, t.won ? GOLD : RED, 1); }
  if (Z.cam.d > 14) for (const w of waves) { const k = w.t / 2.4, n = w.pts.length, h = Math.min(n, k * 1.5 * n | 0), l = Math.max(0, (k * 1.5 - .34) * n | 0), col = w.won ? GOLD : RED; if (k > .25 && k < 1) Z.ribbon(w.pts, (.09 + w.w * .012) * wide * (1 - k), col, 1); if (h - l > 1) Z.ribbon(w.pts.slice(l, h), (.17 + w.w * .022) * wide, w.won ? [1, .9, .55] : [1, .4, .28], 0); }
  if (mode === 'truth') Z.ring(TRUE.bridge[0], TRUE.bridge[1], .8 + .05 * Math.sin(Z.now * 2.4), .05, [1, .82, .4], 0);
}
const beats = () => { if (!guide || !guide.foe || !draft.r.whole) return false; const on = new Set(draft.cells); return guide.cells.every(c => on.has(c) || S.price(c) === 0); };   // the whole answer to the stakes, not half of it
function advice() { const w = draft && draft.what, e = $('#would'); if (follow && mode === 'play') { const t = 'Tap anywhere to go back up'; if (e.t !== t) { e.t = t; e.textContent = t; } e.className = 'on'; foot = 84; footW = 100; return; } if (!w || !draft.r) { e.className = e.t = ''; foot = 0; return; } const up = draft.turns.filter(t => t.won).sort((a, b) => b.w - a.w), dn = draft.turns.filter(t => !t.won), vs = S.villages.filter((v, i) => w.won[PN + i] && !S.won[PN + i]).map(v => v.n);
  let t = draft.r.raise ? 'Raise this road in stone' : up.length ? `${pairName(up[0].i)}${up.length > 1 ? ` and ${up.length - 1} more road${up.length > 2 ? 's' : ''}` : ''} would turn to you` : dn.length ? `This would hand ${pairName(dn[0].i)} to Wilton` : vs.length ? `${vs.slice(0, 2).join(' and ')} would come to you` : beats() ? 'This would leave Wilton nothing to dig for' : 'Nobody would turn for this yet'; if (!draft.r.whole) { const left = draft.cells.slice(draft.r.cells.length).some(c => land.river[c] === 2 && S.price(c, draft.r.raise) > 0), s = draft.r.cells.length < 2 ? 'Not enough stone yet' : `Your stone reaches only as far as the ring${left ? ', short of the bridge' : ''}`; t = draft.r.raise || draft.r.cells.length < 2 || !(up.length || vs.length || dn.length) ? s : t + '. ' + s; } if (draft.wet > 2) t += '. The last flood would have covered the blue'; if (e.t !== t) { e.t = t; e.textContent = t; const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(), o = cv.getBoundingClientRect(); foot = r.bottom - o.top; footW = r.width / 2; } e.className = 'on' + (up.length || vs.length || (!dn.length && beats()) ? ' good' : dn.length ? ' bad' : ''); }

// ---------- the clock
let last = 0, slowT = 0, frames = 0, lastFrame = 0, drawn = 0; const bare = +opt('bare', 0);    // the fault tests draw one frame in many, and run everything else
function step(dt, draw) {
  words(dt); for (const q of later) q[0] -= dt; later.filter(q => q[0] <= 0).forEach(q => q[1]()); later = later.filter(q => q[0] > 0);
  if (hang > 0) hang -= dt; if (said.dive === -1 && hang <= .7) { said.diving = (said.diving || 0) + dt; if (dive() || said.diving > 6) { said.dive = 1; said.diving = 0; } } for (const w of waves) w.t += dt; waves = waves.filter(w => w.t < 2.4);
  advise(dt); if (mode === 'play') tidy(dt); pace += ((guide && guide.foe && !follow && !visit ? .42 : follow ? (follow.wait > 1 || S.level > .05 && follow.lost ? .7 : .06) : visit ? visit.pace : hang > 0 && !draft ? .22 : mode === 'play' && S.t < 6 && !mineYet() ? .3 : 1) - pace) * (1 - Math.exp(-dt * (follow || hang > 0 ? 6 : 2.4)));               // walking beside someone, the years wait
  if (mode === 'play') { S.tick(dt * pace); hear(); } else if (mode === 'end' || mode === 'truth') { ending(dt); if (mode === 'truth') { S.t += dt; S.events.length = 0; } }
  const want = mode === 'title' ? .035 + .02 * Math.sin(Z.now * .1) : mode === 'place' ? .05 : mode === 'truth' ? .36 : clamp((S.year - 1220) / 157, 0, 1) * .95 + .05; day += (want - day) * Math.min(1, dt * (mode === 'place' ? 1.5 : mode === 'truth' ? .3 : 4));
  const st = mode === 'play' ? Math.max(S.warn * .8, S.level > .05 ? 1 : 0) : 0; Z.storm += (st - Z.storm) * Math.min(1, dt * .9); const sk = mode === 'play' && S.plague > 0 ? Math.min(1, S.plague * 2.2) : 0; Z.sick += (sk - Z.sick) * Math.min(1, dt * 1.2); fade = Math.min(1, fade + dt * .7); dip = Math.max(0, dip - dt * (dip > .5 ? 1 : 1.4)); Z.sides = draft && draft.what ? draft.what.won : null; Z.asking = !!draft;
  const c = Z.cam, v = c.d * dt * .6, key = (x, y) => { if (follow) unfollow(); c.x = clamp(c.x + x * v, 2, 86); c.y = clamp(c.y + y * v, 4, 63); auto = null; }; if (mode !== 'title') { if (keys.ArrowLeft || keys.a) key(-1, 0); if (keys.ArrowRight || keys.d) key(1, 0); if (keys.ArrowUp || keys.w) key(0, -1); if (keys.ArrowDown || keys.s) key(0, 1); }
  if (!ptr.size && Math.hypot(...vel) > .05) { c.x = clamp(c.x + vel[0] * dt, 2, 86); c.y = clamp(c.y + vel[1] * dt, 4, 63); vel = vel.map(q => q * Math.exp(-dt * 6)); }
  const turn = (to, k) => { let a = to - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * k; return Math.abs(a); };
  if (follow && follow.turned > .5 && !follow.told) { follow.told = 1; tell(follow.mine ? `They have heard of your road, and turn back for ${name}.` : 'They have heard of Wilton’s new road, and turn away.', 4, true); }
  if (follow) { if (mode !== 'play') unfollow(); else if (follow.done) { follow.rest = (follow.rest || 0) + dt; c.d += (5.5 - c.d) * dt * .8; tilt(); if (follow.rest > 2.2) unfollow(); } else { const k = 1 - Math.exp(-dt * 3.2), f = follow; c.x += (f.x - c.x) * Math.min(1, k * 1.6); c.y += (f.y - c.y) * Math.min(1, k * 1.6); c.d += (1.75 - c.d) * (1 - Math.exp(-dt * 1.9)); tilt(); turn(Math.atan2(Math.cos(f.a), -Math.sin(f.a)) + .55, 1 - Math.exp(-dt * 1.3)); } }
  else if (visit) visiting(dt, turn);
  else if (auto) { const k = 1 - Math.exp(-dt * auto.k); c.x += (auto.x - c.x) * k; c.y += (auto.y - c.y) * k; c.d += (auto.d - c.d) * k; tilt(); const a = auto.yaw === undefined ? 0 : turn(auto.yaw, k); if (Math.abs(auto.d - c.d) < .1 && Math.hypot(auto.x - c.x, auto.y - c.y) < .05 && a < .002) auto = null; }
  if (mode === 'title') { c.x = 50 + 3 * Math.sin(Z.now * .05); c.y = 36; }
  Z.live(dt, dt * pace); consider(); snd.state({ storm: Z.storm, level: S.level, people: S.you ? S.you.pop : 0, share: S.you ? S.you.income / 74 : 0, day, sick: Z.sick, mode, dt, close: ease(60, 8, c.d) });
  if (draw !== false) { fit(); Z.aim(); marks(); if (!bare || drawn++ % bare === 0) Z.draw(dt, day, { watch: c.d > 6 ? null : follow || visit && visit.f || null, fade: ease(0, 1, fade) * (1 - ease(0, .6, dip)), tilt: draft ? .2 : c.d < 12 ? .45 : ease(20, 60, c.d) * .45 + .25 }); labels(); purse(); advice(); const y = $('#year'), on = mode === 'play'; if (on) y.textContent = S.year | 0; y.className = on ? 'on' : ''; const zo = mode !== 'title' ? 'on' : ''; if ($('#zoom').className !== zo) show($('#zoom'), zo); }
}
function fit() { const w = Math.max(2, Math.round(cv.clientWidth * scale)), h = Math.max(2, Math.round(cv.clientHeight * scale)), t = tall(); if (w !== cv.width || h !== cv.height) { const as = w / h, new_ = fit.t !== t || Math.abs(Math.log(as / (fit.as || as))) > .15; Z.size(w, h); if (new_ || !fit.as) fit.as = as; if (new_) { fit.t = t; Z.cam.yaw = base(); if (mode === 'place') home(0); else if (mode === 'play' && !follow) { visit = null; both([S.you.x, S.you.y]); } } } }
fresh(); Object.assign(Z.cam, { x: 50, y: 36, d: tall() ? 62 : 44, yaw: base() }); tilt(); fit.t = tall(); Z.size(Math.round(cv.clientWidth * scale), Math.round(cv.clientHeight * scale)); show(card, '');
// Ask the page we sit in for a height. The frame can have no width yet when this first runs, so ask again whenever the width changes.
let askedAt = 0; const askHeight = () => { const w = innerWidth; if (parent === window || !w || w === askedAt) return; askedAt = w; try { parent.postMessage({ type: 'disco-resize', height: Math.round(w < 480 ? clamp(w * 1.65, 560, 660) : w < 900 ? 620 : clamp(w * .6, 620, 760)) }, '*'); } catch (_) {} };
askHeight(); addEventListener('resize', askHeight);
window.GAME = { get S() { return S; }, Z, get mode() { return mode; }, get name() { return name; }, get draft() { return draft; }, get guide() { return guide; }, get follow() { return follow; }, get visiting() { return !!visit; }, rest: () => { if (visit) rise(); if (auto) { Object.assign(Z.cam, { x: auto.x, y: auto.y, d: auto.d, yaw: auto.yaw === undefined ? base() : auto.yaw }); auto = null; tilt(); } Z.aim(); }, get gliding() { return !!auto || !!visit || Math.hypot(...vel) > .05; }, begin: () => $('#begin').onclick(), place: (x, y) => place([x, y]), walk, again, snd, finish: k => { S.over = k; S.events.push({ k: 'over' }); }, cam: o => { Object.assign(Z.cam, o); auto = null; if (o.pitch === undefined) tilt(); }, set day(v) { day = v; }, get scale() { return scale; }, set scale(v) { scale = v; }, state: () => ({ mode, name, t: +S.t.toFixed(2), year: S.year | 0, you: S.you && S.you.pop | 0, them: S.them.pop | 0, stone: S.you && +S.you.stone.toFixed(1), share: S.you && S.you.income, level: +S.level.toFixed(2), over: S.over, folk: Z.folk().length, line: lineEl.className ? lineEl.textContent : '' }) };
if (stepMs) { window.advance = (n, draw, ms) => { for (let i = 0; i < n; i++) step((ms || stepMs) / 1000, draw === 'all' || (draw !== 'none' && i === n - 1)); return GAME.state(); }; fade = 1; step(.001); $('#wait').remove(); window.ready = true; }
else {
  const f = t => { const raw = (t - last) / 1000; last = t; lastFrame = performance.now(); snd.rise(); if (raw < 1) { slowT += raw; frames++; if (frames === 50) { const fps = frames / slowT; if (fps < 42 && scale > .7) scale = Math.max(.7, scale * .82); else if (fps < 25 && D.samples > 0) D.samples = 0; frames = slowT = 0; } } step(clamp(raw, .001, bare ? .3 : .05)); requestAnimationFrame(f); };
  requestAnimationFrame(t => { last = t; $('#wait').remove(); f(t); window.ready = true; }); setInterval(() => { if (performance.now() - lastFrame > 400) snd.sleep(); }, 200);
}
})().catch(e => { const w = document.querySelector('#wait'); if (w) w.textContent = e.message.includes('WebGL2') ? e.message : 'Something went wrong: ' + e.message; console.error(e); });
