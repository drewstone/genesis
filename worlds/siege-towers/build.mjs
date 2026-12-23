// Puts the page together: node build.mjs → index.html. Nothing to install.
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`src/${f}`, import.meta.url), 'utf8');
const code = ['rules.js', 'blocks.js'].map(read).join('\n'); new Function(code); // stops here if a stray comment or bracket broke the script
const page = read('page.html').replace('/*CODE*/', () => code.replace(/<\/script/g, '<\\/script'));
writeFileSync(new URL('index.html', import.meta.url), page); console.log(`index.html ${(page.length / 1024).toFixed(0)} KB`);
