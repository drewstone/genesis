// Join two attack results and their pictures into one page that runs without a network.
// Usage: node worlds/city/page.mjs before.json after.json spots.json > worlds/city/city.html
import { readFileSync } from 'node:fs'
const [before, after, spots] = process.argv.slice(2, 5).map(path => JSON.parse(readFileSync(path)))
const here = name => readFileSync(new URL(name, import.meta.url))
const rules = here('../../plugins/genesis/skills/genesis/scripts/rules.js').toString().split('\n')
const same = (a, b) => ['line', 'column', 'kind', 'was', 'now'].every(k => a[k] === b[k])
if (before.results.length !== after.results.length || !before.results.every((a, i) => same(a, after.results[i])))
  throw new Error('Both results must attack the same version of the rules.')
// Pair the results first, then walk the code from top to bottom, as city.py does.
const pairs = before.results.map((a, i) => [a, after.results[i]]).sort(([a], [b]) => a.line - b.line || a.column - b.column)
if (spots.length !== before.results.length) throw new Error('The map and the results have different numbers of sections.')
// How many checks failed, or -1 if the test only crashed. Either way the wall stands.
const failed = ({ noticed }) => noticed.length && (noticed.filter(id => !id.endsWith(':stopped')).length || -1)
const attacks = pairs.map(([a, b], i) => ({ line: a.line, before: failed(a), after: failed(b), at: spots[i],
  what: a.kind === 'guard removed' ? 'Removed a guard.' : `Changed “${a.was}” to “${a.now}”.`,
  code: (rules[a.line - 1].trim() + (a.kind === 'guard removed' && !rules[a.line - 1].includes("')") ? ' ' + rules[a.line].trim() : '')).slice(0, 220) }))
const total = ({ checks, caught, through }) => ({ checks, caught, through })
const data = JSON.stringify({ attacks, before: total(before), after: total(after) }).replace(/</g, '\\u003c')
const picture = name => 'data:image/jpeg;base64,' + here(name).toString('base64')
process.stdout.write(here('page.html').toString().replace('/*DATA*/', () => data)
  .replace('BEFORE.JPG', () => picture('before.jpg')).replace('AFTER.JPG', () => picture('after.jpg')))
