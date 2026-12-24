// Does it start, whatever the speakers? node making/check.js <tools dir>
// Presses the real page at real speed with the sound card forced to 44100, 48000 and 96000 Hz, with a sound card that fails, and with none.
// The day must begin every time, and the sound must be running wherever there is one.
const path = require('path'), fs = require('fs'), os = require('os'); const tools = path.resolve(process.argv[2]), only = process.argv[3]; const { chromium } = require(tools + '/node_modules/playwright-core');
const cases = { 44100: 44100, 48000: 48000, 96000: 96000, broken: 'broken', none: 'none' };
(async () => {
  let bad = 0; const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-')), b = await chromium.launchPersistentContext(dir, { executablePath: tools + '/chrome/chrome', headless: false, viewport: { width: 320, height: 180 }, args: ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const [name, how] of Object.entries(cases)) {
      if (only && only != name) continue; const p = await b.newPage(), said = []; p.on('pageerror', e => said.push('ERROR ' + e.message)); p.on('console', m => { if (m.type() == 'warning' && /sound/.test(m.text()) || m.type() == 'error') said.push(m.text().slice(0, 140)) });
      await p.addInitScript(how => { const A = window.AudioContext; if (how == 'none') { delete window.AudioContext; window.AudioContext = undefined; window.webkitAudioContext = undefined } else if (how == 'broken') window.AudioContext = class extends A { createConvolver() { throw Error('a sound card that fails') } }; else window.AudioContext = class extends A { constructor() { super({ sampleRate: how }); window.made = this } } }, how);
      const t0 = Date.now(); await p.goto('file://' + path.resolve(__dirname, '../index.html')); for (let i = 0; i < 200 && !await p.evaluate(() => !!(window.GAME && GAME.ready)); i++) await new Promise(r => setTimeout(r, 100)); const ready = Date.now() - t0, before = await p.evaluate(() => [GAME.S.phase, window.made ? made.state : 'no sound']);
      await p.mouse.move(120, 120); await p.mouse.down(); for (let i = 0; i < 100 && !await p.evaluate(() => GAME.S.phase == 'day' && GAME.S.tDay > .3); i++) await new Promise(r => setTimeout(r, 100)); await p.mouse.up();
      const s = await p.evaluate(() => ({ phase: GAME.S.phase, day: +GAME.S.tDay.toFixed(1), sound: window.made ? made.state : 'no sound', rate: window.made ? made.sampleRate : 0, clock: window.made ? +made.currentTime.toFixed(1) : 0, press: Math.max(...GAME.stalls.map(s => s.press), 0) })); const ok = s.phase == 'day' && s.day > .2 && before[1] != 'running' && (typeof how != 'number' || s.sound == 'running' && s.rate == how && s.clock > 0 && !said.length); if (!ok) bad++;
      console.log(ok ? 'ok  ' : 'BAD ', name.padEnd(6), `ready ${ready} ms, before: ${before.join(', ')}, after: ${JSON.stringify(s)}`, said.join(' | ')); await p.close()
    }
  } finally { await b.close(); fs.rmSync(dir, { recursive: true, force: true }) } process.exit(bad ? 1 : 0)
})().catch(e => { console.log(String(e).slice(0, 600)); process.exit(1) });
