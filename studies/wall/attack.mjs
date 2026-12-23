// Attack the shared rules with one deliberate mistake at a time and record
// which checks in the test files notice. Prints JSON. Changes nothing in the
// checkout. Usage: node studies/wall/attack.mjs [--jobs N] [test.mjs ...]
// Tests default to tests/journey.mjs and tests/guards.mjs.
import { spawn } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = fileURLToPath(new URL('../..', import.meta.url))
const skill = join(root, 'plugins/genesis/skills/genesis')
const rules = readFileSync(join(skill, 'scripts/rules.js'), 'utf8')
const args = process.argv.slice(2), at = args.indexOf('--jobs')
const jobs = at >= 0 ? Number(args.splice(at, 2)[1]) : Math.min(12, availableParallelism())
const files = args.length ? args : ['tests/journey.mjs', 'tests/guards.mjs']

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
  // For whole numbers ">= 2" to "> 2" is the same mistake as ">= 2" to ">= 3".
  // Count it once. A chance is a fraction, so there the two differ.
  if (kind === 'number nudged' && /(?:>=|<)\s*$/.test(code.slice(0, m.index)) && !/chance\s*(?:>=|<)\s*$/.test(code.slice(0, m.index))) continue
  const next = change(m[0])
  const source = rules.slice(0, m.index) + next + rules.slice(m.index + m[0].length)
  try { new vm.Script(source) } catch { continue }
  attacks.push({ line, column: m.index - rules.lastIndexOf('\n', m.index - 1), kind, was: m[0], now: next, source })
}

// The same tests, except that a failed check is written down and the test goes
// on. Otherwise the first check to fail would hide all the later ones.
const shim = `
import strict from 'node:assert/strict'
import { appendFileSync } from 'node:fs'
const counts = new Map()
function record(run) {
  // The outermost line of the test file, so a shared helper is charged to its caller.
  const frame = new Error().stack.split('\\n').filter(l => l.includes('soft.mjs')).at(-1)
  const line = Number(frame.match(/soft\\.mjs:(\\d+)/)[1]), n = (counts.get(line) || 0) + 1
  counts.set(line, n)
  let ok = true
  try { run() } catch { ok = false }
  appendFileSync(process.env.WALL_LOG, JSON.stringify({ line, n, ok }) + '\\n')
}
const assert = (...a) => record(() => strict(...a))
for (const kind of ['equal', 'deepEqual', 'match', 'throws', 'doesNotThrow']) assert[kind] = (...a) => record(() => strict[kind](...a))
export default assert
const absent = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => NaN : absent })
export const parse = text => { try { return JSON.parse(text) } catch { return absent } }
`
const tests = files.map(file => {
  const original = readFileSync(join(root, file), 'utf8'), name = basename(file, '.mjs')
  const soft = original
    .replace("import assert from 'node:assert/strict'", "import assert, { parse } from './shim.mjs'")
    .replace('return JSON.parse(result.stdout)', 'return parse(result.stdout)')
    .replace("'../plugins/genesis/skills/genesis/scripts/rules.js'", "'./skill/scripts/rules.js'")
  if (!soft.includes("'./shim.mjs'") || /assert\.(?!equal|deepEqual|match|throws|doesNotThrow)\w+/.test(soft))
    throw new Error(file + ' uses a check this study cannot record yet.')
  return { name, soft, lines: original.split('\n') }
})

const work = mkdtempSync(join(tmpdir(), 'genesis-wall-'))
async function run(id, source) {
  const dir = join(work, id), checks = []
  cpSync(skill, join(dir, 'skill'), { recursive: true })
  writeFileSync(join(dir, 'skill/scripts/rules.js'), source)
  writeFileSync(join(dir, 'shim.mjs'), shim)
  for (const { name, soft } of tests) {
    const file = join(dir, name + '.soft.mjs'), log = join(dir, name + '.log')
    writeFileSync(file, soft)
    writeFileSync(log, '')
    const finished = await new Promise((done, fail) => {
      const child = spawn(process.execPath, [file, join(dir, 'skill')],
        { env: { PATH: process.env.PATH, TMPDIR: dir, WALL_LOG: log }, stdio: 'ignore' })
      const timer = setTimeout(() => child.kill('SIGKILL'), 120_000)
      child.on('close', (status, signal) => { clearTimeout(timer); signal ? fail(new Error(id + ' ran out of time, which proves nothing.')) : done(status === 0) })
    })
    for (const text of readFileSync(log, 'utf8').split('\n').filter(Boolean)) {
      const { line, n, ok } = JSON.parse(text)
      checks.push({ id: name + ':' + line + '.' + n, name, line, ok })
    }
    // A test that falls over has noticed something, even with no failed check.
    if (!finished) checks.push({ id: name + ':stopped', name, line: null, ok: false })
  }
  rmSync(dir, { recursive: true, force: true })
  return checks
}

try {
  const calm = await run('calm', rules)
  if (calm.some(c => !c.ok)) throw new Error('The tests must pass before they are attacked.')
  const results = Array(attacks.length)
  let next = 0
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (next < attacks.length) {
      const i = next++, { source, ...attack } = attacks[i]
      results[i] = { ...attack, noticed: (await run('a' + i, source)).filter(c => !c.ok).map(c => c.id) }
    }
  }))
  // Few enough checks to notice everything the whole set notices, chosen greedily.
  let left = results.map(r => r.noticed).filter(ids => ids.some(id => !id.endsWith(':stopped')))
  const enough = []
  while (left.length) {
    const votes = new Map()
    for (const id of left.flat()) if (!id.endsWith(':stopped')) votes.set(id, (votes.get(id) || 0) + 1)
    const [best] = [...votes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
    enough.push(best)
    left = left.filter(ids => !ids.includes(best))
  }
  const caught = results.filter(r => r.noticed.length).length
  console.log(JSON.stringify({ node: process.version, tests: files, attacks: results.length, caught, through: results.length - caught,
    guards: results.filter(r => r.kind === 'guard removed').length,
    guardsCaught: results.filter(r => r.kind === 'guard removed' && r.noticed.length).length,
    checks: calm.length, enough: enough.length,
    wall: calm.map(({ id, name, line }) => ({ id, noticed: results.filter(r => r.noticed.includes(id)).length,
      text: tests.find(t => t.name === name).lines[line - 1].trim() })),
    results }, null, 1))
} finally { rmSync(work, { recursive: true, force: true }) }
