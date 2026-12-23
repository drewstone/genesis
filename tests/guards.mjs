// Every refusal in the shared rules, provoked once, plus the values just inside
// each limit. studies/wall removes the guards one at a time to check this file.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const G = createRequire(import.meta.url)('../plugins/genesis/skills/genesis/scripts/rules.js')

const t0 = 1_700_000_000_000
let tick = 0
const play = (events, s = G.fresh()) => {
  for (const e of events) G.apply(s, { at: t0 + ++tick, ...e })
  return s
}
const quest = (id, skill = 'mass', more = {}) => ({ type: 'start', id, skill, goal: 'g', input: 'in-' + id, ...more })
const done = (id, outcome = 'pass') => ({ type: 'finish', id, outcome, evidence: 'seen' })
const card = (id, from, more = {}) => ({ type: 'learn', id, from, when: 'w', move: 'm', unless: 'u', test: 't', ...more })
const trial = (id, family, input = id + family, after = 'yes', before = 'no') =>
  ({ type: 'trial', id, family, input, expected: 'yes', before, after })
const item = (id, note = 'n', kind = 'idea') => ({ type: 'stash', id, note, kind })
const lesson = (id, more = {}) => ({ type: 'study', id, format: 'genesis-lesson/1', skill: 'mass', stat: 'insight', when: 'w', move: 'm', unless: 'u', test: 't', ...more })
// A skill that has won in two families, so its card is carried.
const earned = (skill, more = {}) => [quest('q-' + skill, skill, more), done('q-' + skill), card('c-' + skill, 'q-' + skill),
  trial('c-' + skill, 'one'), trial('c-' + skill, 'two')]

const refuse = (why, before, move) => {
  let s = G.fresh()
  if (before.length) assert.doesNotThrow(() => { play(before, s) })
  assert.throws(() => typeof move === 'function' ? move(s) : play([move], s), why)
}

refuse(/must start with a lowercase/, [], item('Bad'))
refuse(/must start with a lowercase/, [], item(7))
refuse(/short, single-line/, [], item('a', ' '))
refuse(/short, single-line/, [], item('a', 'two\nlines'))
refuse(/short, single-line/, [], item('a', 'x'.repeat(321)))
refuse(/Invalid event time/, [], { ...item('a'), at: 0 })
refuse(/Invalid event time/, [], { ...item('a'), at: 1.5 })
refuse(/before playing/, [quest('q')], { type: 'vow', id: 'v', purpose: 'p', objective: 'o' })
refuse(/before playing/, [lesson('c')], { type: 'vow', id: 'v', purpose: 'p', objective: 'o' })
refuse(/before playing/, [{ type: 'vow', id: 'v', purpose: 'p', objective: 'o' }], { type: 'vow', id: 'w', purpose: 'p', objective: 'o' })
refuse(/new item ID/, [item('a')], item('a'))
refuse(/item kind/, [], item('a', 'n', 'sword'))
refuse(/Choose a stored item/, [], { type: 'equip', id: 'a' })
refuse(/Choose a stored item/, [item('a'), { type: 'equip', id: 'a' }], { type: 'equip', id: 'a' })
refuse(/Backpack full/, ['a', 'b', 'c'].flatMap(k => k === 'c' ? [item(k)] : [item(k), { type: 'equip', id: k }]), { type: 'equip', id: 'c' })
refuse(/Backpack full/, [item('a', 'x'.repeat(257))], { type: 'equip', id: 'a' })
refuse(/Choose an equipped item/, [item('a')], { type: 'store', id: 'a' })
refuse(/Quest ID already used/, [quest('q')], quest('q'))
refuse(/Unknown attribute or outfit/, [], quest('q', 'mass', { stat: 'luck' }))
refuse(/Unknown attribute or outfit/, [], quest('q', 'mass', { gear: 'crown' }))
refuse(/another attribute/, [quest('q')], quest('r', 'mass', { stat: 'memory' }))
for (const chance of ['1', -0.1, 1.1]) refuse(/between 0 and 1/, [], quest('q', 'mass', { chance }))
refuse(/Open a quest/, [], { type: 'cast', id: 'q', spell: 'tea' })
refuse(/Open a quest/, [quest('q'), done('q')], { type: 'cast', id: 'q', spell: 'tea' })
refuse(/single-use/, [quest('q')], { type: 'cast', id: 'q', spell: 'tea' })
refuse(/unused spell/, [quest('q')], { type: 'cast', id: 'q', spell: 'storm' })
refuse(/unused spell/, [quest('q'), { type: 'cast', id: 'q', spell: 'lantern' }], { type: 'cast', id: 'q', spell: 'lantern' })
refuse(/Low mana/, [quest('q'), { type: 'cast', id: 'q', spell: 'hammer' }], { type: 'cast', id: 'q', spell: 'mirror' })
refuse(/already closed/, [], done('q'))
refuse(/already closed/, [quest('q'), done('q')], done('q'))
refuse(/pass, miss or unknown/, [quest('q')], done('q', 'won'))
refuse(/evidence needs/, [quest('q')], { type: 'finish', id: 'q', outcome: 'pass' })
refuse(/That card exists/, [quest('q'), done('q'), card('c', 'q')], card('c', 'q'))
refuse(/closed quest/, [quest('q')], card('c', 'q'))
refuse(/closed quest/, [quest('q'), done('q', 'unknown')], card('c', 'q'))
refuse(/Unknown lesson format/, [], lesson('c', { format: 'other/1' }))
refuse(/Unknown lesson format/, [], lesson('c', { stat: 'luck' }))
refuse(/Attribute conflict/, [quest('q')], lesson('c', { stat: 'memory' }))
for (const needs of ['x', ['c-mass', 'c-mass'], ['a', 'b', 'c', 'd', 'e']])
  refuse(/four different/, [...earned('mass'), quest('q', 'heat'), done('q')], card('c', 'q', { needs }))
refuse(/must be equipped/, [quest('q'), done('q')], card('c', 'q', { needs: ['ghost'] }))
refuse(/must be equipped/, [quest('p'), done('p'), card('draft', 'p'), quest('q', 'heat'), done('q')], card('c', 'q', { needs: ['draft'] }))
refuse(/must be equipped/, [...earned('mass'), quest('q'), done('q')], card('c', 'q', { needs: ['c-mass'] }))
refuse(/Circular/, [...earned('mass'), quest('q', 'heat'), done('q'), card('hot', 'q', { needs: ['c-mass'] }), trial('hot', 'one'), trial('hot', 'two'),
  quest('r'), done('r')], card('loop', 'r', { needs: ['hot'] }))
refuse(/wisdom quest/, [quest('q'), done('q')], card('c', 'q', { kind: 'mentor' }))
refuse(/wisdom quest/, [quest('q', 'coach', { stat: 'wisdom' }), done('q')], card('c', 'q', { kind: 'hero' }))
refuse(/wisdom quest/, [], lesson('c', { stat: 'wisdom', kind: 'mentor' }))
refuse(/separate skills/, [quest('q', 'coach', { stat: 'wisdom' }), done('q'), card('c', 'q')], card('d', 'q', { kind: 'mentor' }))
refuse(/Unknown card/, [], trial('c', 'one'))
refuse(/Card is suspended/, [...earned('mass'), trial('c-mass', 'three', 'x', 'no', 'yes')], trial('c-mass', 'four'))
refuse(/fresh holdout/, [quest('q'), done('q'), card('c', 'q')], trial('c', 'one', 'in-q'))
refuse(/inactive card/, [], { type: 'retire', id: 'c' })
refuse(/inactive card/, [...earned('mass'), { type: 'retire', id: 'c-mass' }], { type: 'retire', id: 'c-mass' })
refuse(/Unknown event/, [], { type: 'dance', id: 'a' })
// Only a proven lesson can be taught. A draft, and a mentor's private advice, cannot.
refuse(/can be taught/, [], s => G.gift(s, 'ghost'))
refuse(/can be taught/, [quest('q'), done('q'), card('c', 'q')], s => G.gift(s, 'c'))
refuse(/can be taught/, [quest('q', 'coach', { stat: 'wisdom' }), done('q'), card('c', 'q', { kind: 'mentor' }), trial('c', 'one'), trial('c', 'two')], s => G.gift(s, 'c'))

// Just inside each limit.
play([item('a', 'x'.repeat(320)), item('b'.repeat(48)), quest('q', 'mass', { chance: 0 }), quest('r', 'mass', { chance: 1 })])
const roots = ['a', 'b', 'c', 'd'].flatMap(k => earned(k))
play([...roots, quest('q', 'heat'), done('q'), card('c', 'q', { needs: ['c-a', 'c-b', 'c-c', 'c-d'] })])
const light = play([item('a', 'x'.repeat(64)), item('b', 'x'.repeat(65))])
assert.deepEqual([light.chest.a.weight, light.chest.b.weight], [1, 2])

// A list of what is carried never shows the notes themselves unless asked.
const bag = play([item('a', 'private words'), { type: 'equip', id: 'a' }, item('b', 'more words')])
assert.equal(JSON.stringify([G.pack(bag), G.sheet(bag, t0).pack]).includes('words'), false)
assert.equal(G.pack(bag, true).items[0].note, 'private words')

// Growth: one skill, then enough of them to reach every cap.
assert.deepEqual(G.score(G.fresh()), { hp: 3, wounds: [], xp: 0, level: 1, title: 'Seedling' })
const one = play(earned('mass'))
assert.deepEqual([G.score(one).level, G.pack(one).capacity, G.pack(one).slots], [2, 6, 2])
const many = play('abcdefghij'.split('').flatMap(k => earned(k)))
assert.deepEqual([G.score(many).title, G.pack(many).capacity, G.pack(many).slots], ['Elder', 16, 6])
const hurt = play(['a', 'b', 'c', 'd'].flatMap(k => [quest('q-' + k, k), done('q-' + k, 'miss')]))
assert.equal(G.score(hurt).hp, 0)

// A carried lesson becomes rooted only by winning again a week later.
const base = t0 + ++tick, later = play([])
for (const e of earned('mass')) G.apply(later, { at: base, ...e })
const week = base + 7 * G.day
assert.equal(G.camp(later, week - 1).due.length, 0)
assert.equal(G.camp(later, week).due.length, 1)
assert.equal(G.apply(later, { at: week - 1, ...trial('c-mass', 'early') }).rank, 'Transferred')
assert.equal(G.apply(later, { at: week, ...trial('c-mass', 'late') }).rank, 'Rooted')
assert.deepEqual([G.score(later).xp, G.pack(later).capacity, G.camp(later, week).due.length], [3, 7, 0])
console.log('Pass · every refusal, the edge of each limit, growth and its caps')
