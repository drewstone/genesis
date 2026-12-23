/* Shared by the plain-block sketches: the map, the pointer, a clock that can be stepped. */
const land = VALLEY.decode(LAND), W = land.w, H = land.h;
const cv = document.querySelector('canvas'), g = cv.getContext('2d'), hill = new Image(); hill.src = 'hill.jpg';
cv.width = 1320; cv.height = 990; const K = 1320 / W;
document.body.style.cssText = 'margin:0;background:#222;color:#fff;font:20px Georgia;overflow:hidden';
cv.style.cssText = 'display:block;width:100vw;height:auto;touch-action:none';
const say = document.createElement('div'); say.style.cssText = 'position:fixed;left:16px;top:12px;text-shadow:0 1px 4px #000;max-width:70vw'; document.body.append(say);
const X = c => (c % W + .5) * K, Y = c => (((c / W) | 0) + .5) * K;
const cellAt = (x, y) => Math.max(1, Math.min(H - 2, Math.floor(y / K))) * W + Math.max(1, Math.min(W - 2, Math.floor(x / K)));
const at = (e, n) => cellAt((e - land.e0) / 50 * K, (land.n1 - n) / 50 * K);
const ptr = { down: false, x: 0, y: 0 };
const pos = e => { const r = cv.getBoundingClientRect(); ptr.x = (e.clientX - r.left) / r.width * 1320; ptr.y = (e.clientY - r.top) / r.height * 990; };
cv.addEventListener('pointerdown', e => { pos(e); ptr.down = true; window.down && down(); }); addEventListener('pointermove', e => { pos(e); window.move && move(); }); addEventListener('pointerup', e => { pos(e); ptr.down = false; window.up && up(); });
function line(a, b) { const out = [], x0 = a % W, y0 = (a / W) | 0, x1 = b % W, y1 = (b / W) | 0, n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) out.push(Math.round(y0 + (y1 - y0) * i / n) * W + Math.round(x0 + (x1 - x0) * i / n)); return out; }
const dot = (c, s, col, ox, oy) => { g.fillStyle = col; g.fillRect(X(c) - s / 2 + (ox || 0), Y(c) - s / 2 + (oy || 0), s, s); };
function back(level) { g.drawImage(hill, 0, 0, 1320, 990); g.fillStyle = '#3d8fd6'; for (let c = 0; c < W * H; c++) if (land.river[c] === 2) g.fillRect(X(c) - K / 2, Y(c) - K / 2, K, K); if (level > .02) { g.fillStyle = 'rgba(90,160,220,.75)'; for (let c = 0; c < W * H; c++) if (land.rem[c] < level) g.fillRect(X(c) - K / 2, Y(c) - K / 2, K + .5, K + .5); } }
const stepMs = +(location.hash.match(/step=(\d+)/) || [])[1] || 0; let last = 0;
function start(tick, draw) { if (stepMs) { window.advance = n => { for (let i = 0; i < n; i++) tick(stepMs / 1000); draw(); }; hill.decode().then(() => { draw(); window.ready = true; }); } else { const f = t => { tick(Math.min(.05, (t - last) / 1000)); last = t; draw(); requestAnimationFrame(f); }; requestAnimationFrame(f); } }
