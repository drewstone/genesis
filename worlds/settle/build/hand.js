/* A hand that plays the page the way a person does: pointer events on the canvas, pauses to look,
   strokes you can see, and one time in four a poor idea. watch.mjs and film.mjs load it into the
   page after setting window.HAND = { seed }. Call hand(dt) before every step. */
(() => {
  const R = VALLEY.rng(+window.HAND.seed * 7 + 1), C = document.querySelector('#c'), H = window.H = { clock: 0, plan: null, i: 0, wait: 1.2, last: '', log: [], did: 0 };
  const fire = window.fire = (t, x, y) => C.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: t === 'pointerdown' || window.HAND.held ? 1 : 0, bubbles: true }));
  const at = window.spotOf = (x, y) => { const q = GAME.Z.screen(x, y); return [q[0] * innerWidth, q[1] * innerHeight]; };
  const dot = document.createElement('div'); dot.style.cssText = 'position:fixed;width:16px;height:16px;margin:-8px;border-radius:50%;border:2px solid #fff;background:rgba(255,255,255,.35);box-shadow:0 1px 4px rgba(0,0,0,.6);z-index:99;pointer-events:none;display:none'; document.body.append(dot);
  const show = window.showHand = q => { dot.style.display = q ? 'block' : 'none'; if (q) { dot.style.left = q[0] + 'px'; dot.style.top = q[1] + 'px'; } };
  const note = window.note = () => { const st = GAME.state(); if (st.line !== H.last) { H.last = st.line; if (st.line) H.log.push([+H.clock.toFixed(1), GAME.S.year | 0, st.line]); } };
  window.hand = dt => {
    const S = GAME.S; GAME.Z.aim(); H.clock += dt; note(); H.wait -= dt;
    if (GAME.mode === 'title') { if (H.wait < 0) { GAME.begin(); H.wait = 2.5; } return; }
    if (GAME.mode === 'place') { if (H.wait < 0) { const q = at(64.5, 40.5); fire('pointermove', ...q); fire('pointerdown', ...q); fire('pointerup', ...q); H.wait = 7; } return; }
    if (GAME.mode !== 'play') { show(null); return; }
    if (H.plan) {
      if (H.i === 0) { if (GAME.gliding) return; const q = at(...H.plan[0]); show(q); fire('pointerdown', ...q); H.i = 1; return; }
      const n = H.plan.length; if (H.i < n) { const q = at(...H.plan[H.i]); show(q); fire('pointermove', ...q); H.i += 1; if (H.i === n) H.hold = .9; return; }
      H.hold -= dt; if (H.hold < 0) { fire('pointerup', ...at(...H.plan[n - 1])); H.plan = null; H.did++; H.log.push([+H.clock.toFixed(1), S.year | 0, '    (draws a road)']); H.wait = 5 + R() * 4; } return;
    }
    show(null); if (H.wait > 0 || GAME.gliding || S.busy.some(l => l.who === 1)) return;
    // the dots, if there are any; else a road worth having; one time in four a village that looked nice
    let pts = null; const b = GAME.guide || S.think(S.you);
    if (b && (window.HAND.steady || R() < .75 || !H.did)) pts = S.smooth(b.cells); else { const g = S.villages[(R() * S.villages.length) | 0], y = S.you, k = Math.min(1, 14 / Math.hypot(g.x - y.x, g.y - y.y)); pts = Array.from({ length: 14 }, (_, i) => [y.x + (g.x - y.x) * k * i / 13 + Math.sin(i * .7) * .4, y.y + (g.y - y.y) * k * i / 13]); }
    if (!pts || pts.length < 2) { H.wait = 2; return; } const n = Math.max(12, Math.min(45, pts.length)); H.plan = Array.from({ length: n }, (_, i) => pts[Math.round(i / (n - 1) * (pts.length - 1))]); H.i = 0;
  };
  window.play = s => { const n = Math.round(s * 30); for (let i = 0; i < n; i++) { hand(1 / 30); advance(1, i === n - 1 ? false : 'none', 1000 / 30); } return [GAME.mode, H.clock]; };
})();
