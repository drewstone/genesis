// Attack the shared rules with one deliberate mistake at a time and record
// which checks in tests/journey.mjs notice. Prints JSON. Changes nothing in
// the checkout. Usage: node studies/wall/attack.mjs [--jobs N] > results.json
import { spawn } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = fileURLToPath(new URL('../..', import.meta.url))
const skill = join(root, 'plugins/genesis/skills/genesis')
const rules = readFileSync(join(skill, 'scripts/rules.js'), 'utf8')
const at = process.argv.indexOf('--jobs')
const jobs = at > 0 ? Number(process.argv[at + 1]) : Math.min(12, availableParallelism())

// Blank out text the machine never acts on, keeping every offset in place.
const code = rules.replace(
  /\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|\/(?:\^|\[)[^\n]*?\/(?=\.test)/g,
  text => text.replace(/[^\n]/g, ' '))

const swaps = [
  ['guard removed', /\bcheck(?=\()/g, () => 'void'],
  ['comparison flipped', /===|!==/g, s => s === '===' ? '!==' : '==='],
  ['boundary moved', />=|<=|(?<![=<>-])[<>](?![=<>])/g, s => ({ '>=': '>', '<=': '<', '>': '>=', '<': '<=' })[s]],
  ['and/or swapped', /&&|\|\|(?!=)/g, s => s === '&&' ? '||' : '&&'],
  ['number nudged', /(?<![\w.$])\d+(?![\w.])/g, s => String(Number(s) + 1)],
  ['true/false swapped', /\b(?:true|false)\b/g, s => s === 'true' ? 'false' : 'true'],
  ['min/max swapped', /\bMath\.(?:min|max)\b/g, s => s === 'Math.min' ? 'Math.max' : 'Math.min'],
  ['plus became minus', /(?<!\+)\+(?![+=])/g, () => '-'],
]

const attacks = []
for (const [kind, pattern, change] of swaps) for (const m of code.matchAll(pattern)) {
  const line = rules.slice(0, m.index).split('\n').length
  // The first "check" is the guard's own definition, not a use of it.
  if (kind === 'guard removed' && /const $/.test(rules.slice(0, m.index))) continue
  const next = change(m[0])
  const source = rules.slice(0, m.index) + next + rules.slice(m.index + m[0].length)
  try { new vm.Script(source) } catch { continue }
  attacks.push({ line, column: m.index - rules.lastIndexOf('\n', m.index - 1), kind, was: m[0], now: next, source })
}

// Same journey, except that a failed check is written down and the journey
// goes on. Otherwise the first check to fail would hide all the later ones.
const shim = `
import strict from 'node:assert/strict'
import { appendFileSync } from 'node:fs'
const counts = new Map()
function where() {
  const lines = new Error().stack.split('\\n').filter(l => l.includes('journey.soft.mjs'))
  return Number(lines.at(-1).match(/journey\\.soft\\.mjs:(\\d+)/)[1])
}
function record(kind, run) {
  const line = where(), n = (counts.get(line) || 0) + 1
  counts.set(line, n)
  let ok = true
  try { run() } catch { ok = false }
  appendFileSync(process.env.WALL_LOG, JSON.stringify({ id: line + '.' + n, line, kind, ok }) + '\\n')
}
const assert = (...a) => record('holds', () => strict(...a))
assert.equal = (...a) => record('equal', () => strict.equal(...a))
assert.match = (...a) => record('match', () => strict.match(...a))
export default assert
const absent = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => NaN : absent })
export const parse = text => { try { return JSON.parse(text) } catch { return absent } }
`
const original = readFileSync(join(root, 'tests/journey.mjs'), 'utf8')
const soft = original
  .replace("import assert from 'node:assert/strict'", "import assert, { parse } from './shim.mjs'")
  .replace('return JSON.parse(result.stdout)', 'return parse(result.stdout)')
if (!soft.includes("'./shim.mjs'") || !soft.includes('return parse(')) throw new Error('tests/journey.mjs changed shape. Update this study.')

const work = mkdtempSync(join(tmpdir(), 'genesis-wall-'))
async function journey(name, source) {
  const dir = join(work, name)
  cpSync(skill, join(dir, 'skill'), { recursive: true })
  writeFileSync(join(dir, 'skill/scripts/rules.js'), source)
  writeFileSync(join(dir, 'shim.mjs'), shim)
  writeFileSync(join(dir, 'journey.soft.mjs'), soft)
  const log = join(dir, 'log')
  writeFileSync(log, '')
  const end = await new Promise(done => {
    const child = spawn(process.execPath, [join(dir, 'journey.soft.mjs'), join(dir, 'skill')],
      { env: { PATH: process.env.PATH, TMPDIR: dir, WALL_LOG: log }, stdio: 'ignore' })
    const timer = setTimeout(() => child.kill('SIGKILL'), 120_000)
    child.on('close', (status, signal) => { clearTimeout(timer); done(signal ? 'timeout' : status === 0 ? 'finished' : 'crashed') })
  })
  const checks = readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l))
  rmSync(dir, { recursive: true, force: true })
  return { end, checks }
}

try {
  const calm = await journey('calm', rules)
  if (calm.end !== 'finished' || calm.checks.some(c => !c.ok)) throw new Error('The journey must pass before it is attacked.')
  const results = Array(attacks.length)
  let next = 0
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (next < attacks.length) {
      const i = next++, { source, ...attack } = attacks[i]
      const { end, checks } = await journey('a' + i, source)
      results[i] = { ...attack, end, noticed: checks.filter(c => !c.ok).map(c => c.id) }
    }
  }))
  const caught = r => r.end !== 'finished' || r.noticed.length > 0
  const wall = calm.checks.map(({ id, line, kind }) => ({ id, line, kind, text: original.split('\n')[line - 1].trim(),
    noticed: results.filter(r => r.noticed.includes(id)).length,
    alone: results.filter(r => r.end === 'finished' && r.noticed.length === 1 && r.noticed[0] === id).length }))
  console.log(JSON.stringify({ node: process.version, attacks: results.length, caught: results.filter(caught).length,
    through: results.filter(r => !caught(r)).length, checks: wall.length,
    neverNoticed: wall.filter(w => !w.noticed).length, neverAlone: wall.filter(w => !w.alone).length,
    wall, results }, null, 1))
} finally { rmSync(work, { recursive: true, force: true }) }
