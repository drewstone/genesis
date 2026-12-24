/* Thirty seconds of real play, cut from one game, with the page's own sound.
     node film.mjs <tools dir> <out dir> [width] [height] [seed] [frames a second] [draft]
   The game is stepped, so every frame is a true frame however slow the machine is. Between the
   parts that are kept it plays on undrawn. The sound of the whole game is rendered by the page in
   one go and cut at the same places. With `draft`, one frame in ten is drawn, small. Needs ffmpeg. */
import { createRequire } from 'module'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import fs from 'fs'; import { execFileSync } from 'child_process';
const here = path.dirname(fileURLToPath(import.meta.url)), [tools, out, W = 1280, HH = 720, seed = 5, fps = 30, draft] = process.argv.slice(2), page = pathToFileURL(path.join(here, '..', 'index.html')).href, dt = 1 / fps;
const { chromium } = createRequire(path.join(tools, 'x.js'))('playwright-core'); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: path.join(tools, 'chrome/chrome'), headless: true, args: ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
const cuts = []; let shot = 0, now = 0;
try {
  const p = await b.newPage({ viewport: { width: +W, height: +HH }, deviceScaleFactor: 1 }); p.setDefaultTimeout(120000); p.on('pageerror', e => say('ERROR', e.message));
  await p.goto(page + `#step=33&seed=${seed}&` + (draft ? 'light=1&msaa=1&scale=0.4' : 'msaa=4&scale=1')); await p.waitForFunction(() => window.ready);
  await p.evaluate(seed => { window.HAND = { seed, steady: true }; }, seed); await p.evaluate(fs.readFileSync(path.join(here, 'hand.js'), 'utf8')); await p.evaluate(async () => { await GAME.snd.ready(); GAME.snd.offline(300); });
  // draw a part: window.part.f moves the hand before every step of the clock
  const roll = async (name, most) => { const from = now; for (let k = 0; k < most * fps; k++) { const draw = !draft || k % 10 === 0; await p.evaluate(([dt, draw]) => { part.t += dt; GAME.Z.aim(); part.f(part.t, dt); note(); H.clock += dt; advance(1, draw ? 'all' : 'none', dt * 1000); }, [dt, draw]); now += dt; if (draw) await p.screenshot({ path: path.join(out, `f-${String(shot++).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 93 }); } cuts.push([from, now]); say('kept', name, (now - from).toFixed(1) + 's', JSON.stringify(await p.evaluate(() => [GAME.S.year | 0, GAME.state().line]))); };
  // play on undrawn until something is true
  const skip = async (name, most, f) => { const n = await p.evaluate(([src, most, dt]) => { let i = 0; const ok = window.tests[src]; for (; i < most / dt && !ok(); i++) { hand(dt); advance(1, 'none', dt * 1000); } showHand(null); return i; }, [f, most, dt]); now += n * dt; say('played on', name, (n * dt).toFixed(0) + 's', JSON.stringify(await p.evaluate(() => GAME.state()))); };
  await p.evaluate(() => {
    const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], along = (pts, t) => { const x = t * (pts.length - 1), i = Math.min(pts.length - 2, x | 0); return mix(pts[i], pts[i + 1], x - i); };
    const door = [64.5, 40.5]; let cur = [innerWidth * .52, innerHeight * .78], from = null, road = null, stage = 0, t1 = 0; const go = q => { cur = q; showHand(q); fire('pointermove', ...q); };
    window.parts = {
      // put down the first house, and be taken down to it
      found(t) { if (!from) from = cur; if (stage === 0) { go(mix(from, spotOf(...door), ease(t / .9))); if (t > 1.05) { fire('pointerdown', ...cur); fire('pointerup', ...cur); stage = 1; } } else if (t > 1.5) showHand(null); return false; },
      // draw along the dots; let go; watch the ways light up and somebody turn round
      draw(t, dt) { if (stage < 3) { stage = 3; from = [innerWidth * .6, innerHeight * .8]; road = GAME.guide ? GAME.guide.pts : [door, [64.3, 45], [63.4, 51]]; } if (stage === 3) { go(mix(from, spotOf(...road[0]), ease(t / .6))); if (t > .75) { fire('pointerdown', ...cur); HAND.held = 1; stage = 4; t1 = t; } } else if (stage === 4) { const k = ease((t - t1) / 2.1); go(spotOf(...along(road, k))); if (t - t1 > 2.75) { HAND.held = 0; fire('pointerup', ...cur); stage = 5; t1 = t; H.did = 1; H.wait = 14; } } else if (t - t1 > .5) showHand(null); return false; },
      look() { showHand(null); return false; },
    };
    let seen = 0; window.tests = {
      placed: () => GAME.mode === 'place' && !GAME.gliding, dots: () => GAME.guide && !GAME.visiting && !GAME.gliding,
      streets: () => GAME.S.flood && GAME.S.flood.streets && GAME.visiting && GAME.S.you.houses.length > 24,
      dusk: () => GAME.S.year > 1335 && GAME.S.level < .05 && GAME.S.warn < .2 && !GAME.S.plan && !GAME.visiting && !GAME.gliding && !H.plan && GAME.Z.folk().some(f => f.mine && f.kind === 0 && Math.hypot(f.x - GAME.S.you.x, f.y - GAME.S.you.y) < 5 && Math.hypot(f.x - GAME.S.you.x, f.y - GAME.S.you.y) > 2.2 && f.toward),
      counted: () => GAME.mode === 'end' && ++seen > 14, truth: () => GAME.mode === 'truth' && ++seen > 34,
    };
  });
  const part = async (name, most, set) => { await p.evaluate(([n, s]) => { window.part = { t: 0, f: window.parts[n] }; if (s) { const S = GAME.S, f = GAME.Z.folk().filter(f => f.mine && f.kind === 0 && f.toward && Math.hypot(f.x - S.you.x, f.y - S.you.y) < 5 && Math.hypot(f.x - S.you.x, f.y - S.you.y) > 2.2)[0]; if (f) GAME.walk(f); } }, [name === 'draw' || name === 'found' ? name : 'look', set]); await roll(name, most); };
  await p.evaluate(() => GAME.begin()); await skip('to the valley', 6, 'placed');
  await part('found', 5.6); await skip('to the dots', 8, 'dots'); await part('draw', 9.4); await skip('to the flood', 120, 'streets'); await part('flood', 5.6); await skip('to the evening', 200, 'dusk'); await part('evening', 4.4, true); await skip('to the count', 90, 'counted'); await part('count', 1.8); await skip('to the real city', 12, 'truth'); await part('truth', 3.4);
  say('rendering the sound'); const wav = await p.evaluate(async () => { const a = await GAME.snd.render(), n = a.length, v = new Int16Array(n * 2), L = a.getChannelData(0), R = a.getChannelData(1); for (let i = 0; i < n; i++) { v[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; v[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } const u = new Uint8Array(v.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }); fs.writeFileSync(path.join(out, 'sound.raw'), Buffer.from(wav, 'base64'));
} finally { await b.close(); }
// cut the sound where the picture is cut, with a short fade at each join
const len = cuts.map(c => c[1] - c[0]), f = .12, a = cuts.map((c, i) => `[1:a]atrim=${c[0].toFixed(3)}:${c[1].toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=${f},afade=t=out:st=${(len[i] - (i === cuts.length - 1 ? .6 : f)).toFixed(3)}:d=${i === cuts.length - 1 ? .6 : f}[a${i}]`).join(';') + ';' + cuts.map((_, i) => `[a${i}]`).join('') + `concat=n=${cuts.length}:v=0:a=1[a]`;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(draft ? fps / 10 : fps), '-i', path.join(out, 'f-%04d.jpg'), '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', path.join(out, 'sound.raw'), '-filter_complex', a, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-threads', '6', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '160k', '-shortest', path.join(out, 'play.mp4')], { stdio: 'inherit' });
say('film', len.reduce((p, q) => p + q, 0).toFixed(1) + 's', shot, 'frames', (fs.statSync(path.join(out, 'play.mp4')).size / 1048576).toFixed(1) + ' MiB');
