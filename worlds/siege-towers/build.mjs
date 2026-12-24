// Puts the page together: node build.mjs → index.html. Nothing to install.
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`src/${f}`, import.meta.url), 'utf8');
const code = ['ground.js', 'gl.js', 'rules.js', 'world.js', 'people.js', '../../common/sound.js', 'sound.js', 'stage.js', 'render.js', 'main.js'].map((f) => read(f).replace(/^if \(typeof module.*$/m, '')).join('\n');
new Function(code); // stops here if a stray comment or bracket broke the script
if (/<\/script/i.test(code)) throw new Error('a script file closes the script tag');
const page = read('page.html').replace('/*SCRIPT*/', () => code);
writeFileSync(new URL('index.html', import.meta.url), page); console.log(`index.html ${(page.length / 1024).toFixed(0)} KB`);
