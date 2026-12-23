// Join two attack results into one page that runs without a network.
// Usage: node studies/wall/build.mjs before.json after.json > wall.html
import { readFileSync } from 'node:fs'
const [before, after] = process.argv.slice(2, 4).map(path => JSON.parse(readFileSync(path)))
const here = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const rules = here('../../plugins/genesis/skills/genesis/scripts/rules.js').split('\n')
const same = (a, b) => ['line', 'column', 'kind', 'was', 'now'].every(k => a[k] === b[k])
if (before.results.length !== after.results.length || !before.results.every((a, i) => same(a, after.results[i])))
  throw new Error('Both results must attack the same version of the rules.')
// A test that fell over noticed the mistake, but falling over is not a check.
const height = ({ noticed }) => noticed.length && Math.max(1, noticed.filter(id => !id.endsWith(':stopped')).length)
const attacks = before.results.map((a, i) => ({ line: a.line, before: height(a), after: height(after.results[i]),
  what: a.kind === 'guard removed' ? 'Removed a guard.' : `Changed “${a.was}” to “${a.now}”.`,
  code: (rules[a.line - 1].trim() + (a.kind === 'guard removed' && !rules[a.line - 1].includes("')") ? ' ' + rules[a.line].trim() : '')).slice(0, 220) }))
const total = ({ checks, caught, through }) => ({ checks, caught, through })
const data = JSON.stringify({ attacks, before: total(before), after: total(after) }).replace(/</g, '\\u003c')
process.stdout.write(here('scene.html').replace('/*DATA*/', () => data))
