// Find, for each shape of frame, the camera that keeps the smallest of the seven stretches as large as it can,
// with the ditch, the men waiting beyond it and the great gun all in view, and some sky for the dawn.
// usage: node camera.cjs [shape name]
const fs = require('fs'), vm = require('vm'), src = (f) => fs.readFileSync(__dirname + '/../src/' + f, 'utf8');
const box = vm.createContext({ atob, Math, Float32Array, Uint8Array, Int16Array, Object, console });
vm.runInContext(['ground.js', 'gl.js', 'world.js'].map(src).join('\n').replace(/^const (LAND|M4|V|WALL_H)\b/gm, 'var $1') + '\n;var out={LAND,M4,V};', box);
const { LAND, M4 } = box.out, L = 224, W = 32, mid = L / 2, f = LAND.fr(mid), FOV = .56;
let r = 7; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647, mix = (a, b) => a + (b - a) * rnd();
const SHAPES = [['wide', 1.85, 690, .2, .3, .27], ['laptop', 1.45, 690, .2, .3, .3], ['feed', 1.07, 560, .2, .3, .34], ['phone in feed', .72, 540, .1, .2, .4], ['phone', .56, 690, .1, .2, .45], ['phone turned', .56, 690, .8, 1.05, .55]]; // aspect, height in px, least and most turn, least slope down
for (const [name, asp, tall, t0, t1, steep] of SHAPES.filter((q) => !process.argv[2] || q[0] === process.argv[2])) {
  const score = (p) => {
    const c = LAND.spot(mid + p.slide, -2), y = LAND.along(mid, -2), dx = -f.ox * Math.cos(p.turn) + f.tx * Math.sin(p.turn), dz = -f.oz * Math.cos(p.turn) + f.tz * Math.sin(p.turn);
    const vp = M4.mul(M4.persp(FOV, asp, 4, 9000), M4.look([c[0] - dx * p.D, y + p.up, c[1] - dz * p.D], [c[0], y + p.at, c[1]])), q = (s, o, h) => { const w = LAND.spot(s, o); return M4.to(vp, [w[0], LAND.along(s, o) + h, w[1]]); };
    let bad = Math.max(0, steep - (p.up - p.at) / p.D) * 60, worst = 1e9, last; const keep = (u, x, lo, hi) => { bad += Math.max(0, Math.abs(u[0]) - x) * 60 + Math.max(0, u[1] - hi) * 50 + Math.max(0, lo - u[1]) * 50; };
    for (let k = 0; k <= 7; k++) { const u = q(k * W, 0, 13), g = q(k * W, 0, 0); if (u[2] < 5) return [-1e9]; keep(u, .96, -.9, .8); if (last) worst = Math.min(worst, Math.max(Math.abs(u[0] - last[0]) * asp, Math.abs(u[1] - last[1])) * tall / 2); last = u; }
    for (let k = 0; k < 7; k++) keep(q((k + .5) * W, 62, 2), .97, -.93, .9); // where they wait
    keep(q(mid, 84, 4), .97, -.96, .9); const sky = q(mid, -4000, 60); if (asp > .9) bad += Math.max(0, sky[1] - .8) * 20;
    const a = q(mid, 0, 0), b = q(mid, 0, 13), size = Math.abs(b[1] - a[1]) * tall / 2; return [worst + size * .5 - bad, worst, size, bad];
  };
  let best = null, bs = [-1e9]; for (let i = 0; i < 9000; i++) { const w = i < 3500 || !best ? 1 : i < 6500 ? .22 : .05, g = (k, a, z) => w === 1 ? mix(a, z) : Math.min(z, Math.max(a, best[k] + (rnd() - .5) * (z - a) * w)), p = { turn: g('turn', t0, t1) , D: g('D', 120, 620), up: g('up', 45, 420), at: g('at', -30, 40), slide: g('slide', -70, 70) }, s = score(p); if (s[0] > bs[0]) { bs = s; best = p; } }
  console.log(name.padEnd(14), `[${asp}, ${['turn', 'D', 'up', 'at', 'slide'].map((k) => +best[k].toFixed(2)).join(', ')}]`.padEnd(48), 'smallest stretch', bs[1].toFixed(0), 'px, wall', bs[2].toFixed(0), 'px, penalty', bs[3].toFixed(1));
}
