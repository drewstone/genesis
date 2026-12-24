// The recordings one game uses, as a line of script for its page: how each is cut, and the mp3 itself.
import { readFileSync } from 'node:fs';
const at = (f) => new URL(`recordings/${f}`, import.meta.url);
export const recordings = (name) => { const { cut, notes } = JSON.parse(readFileSync(at(name + '.json'), 'utf8')); return `const REC = ${JSON.stringify({ [name]: { cut, notes, mp3: readFileSync(at(name + '.mp3')).toString('base64') } })};\n`; };
