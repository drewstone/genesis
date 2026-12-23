// Reading past sessions: nothing twice, nothing lost, nothing leaked, nothing
// earned by reading. Every session here is invented and lives in a new folder.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
process.umask(0o077)
const dir = mkdtempSync(join(tmpdir(), 'genesis-past-')), skill = join(dir, 'skill')
cpSync(fileURLToPath(new URL('../plugins/genesis/skills/genesis', import.meta.url)), skill, { recursive: true })
let home, minute = 0
function run(args, { input, refuse, env } = {}) {
  const out = spawnSync(process.execPath, [join(skill, 'scripts/genesis.mjs'), ...args],
    { cwd: dir, env: { GENESIS_HOME: join(home, 'save'), HOME: home, ...env }, input, encoding: 'utf8' })
  if (refuse) { assert.equal(out.status, 1, out.stdout); assert.match(out.stderr, refuse); return }
  assert.equal(out.status, 0, out.stderr)
  return JSON.parse(out.stdout)
}
const past = (args, more) => run(['past', ...args], more)
const read = (...more) => past(['read', '--model', 'reader-1', ...more])
const keep = (passage, lessons = [], more) => past(['keep', '-'], { input: JSON.stringify({ ...passage.file, lessons }), ...more })
const db = () => join(home, 'save', 'owner.sqlite')
const print = () => createHash('sha256').update(readFileSync(db())).digest('hex')
const rows = table => { const d = new DatabaseSync(db(), { readOnly: true }); try { return d.prepare('SELECT data FROM ' + table).all().map(x => x.data).join('\n') } finally { d.close() } }
const said = p => p.turns.filter(t => t.moment).map(t => t.text)

// One invented conversation, in the shape Claude Code writes.
const claude = id => {
  const at = () => new Date(Date.UTC(2026, 0, 5, 9, ++minute)).toISOString()
  const line = o => JSON.stringify({ sessionId: id, cwd: '/home/ada/kiln', timestamp: at(), ...o }) + '\n'
  return {
    line,
    person: (content, o) => line({ type: 'user', origin: { kind: 'human' }, message: { role: 'user', content }, ...o }),
    agent: text => line({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } })
  }
}
function begin(name) {
  home = join(dir, name)
  const folder = join(home, '.claude/projects/-home-ada-kiln')
  mkdirSync(folder, { recursive: true })
  return folder
}
const lesson = (moment, more) => ({ moment, branch: 'pictures', skill: 'one-clear-shape', stat: 'insight', voice: 'person',
  wanted: 'A jug that reads from across the room', did: 'Covered it in detail', when: 'Something will be seen small or far away',
  move: 'Settle the outline before adding any detail', unless: 'It is only ever held in the hand', test: 'Show both at thumbnail size and ask what each is', ...more })
const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222'

try {
  // ---- Once each, growth, copies
  let folder = begin('once'), c = claude(A), file = join(folder, A + '.jsonl')
  const first = c.person('Draw me a jug with a handle like a swan') + c.agent('Here is a jug covered in feathers.') +
    c.person('Too fussy, I cannot tell what it is from across the room') + c.agent('Simplified.')
  writeFileSync(file, first)
  let p = read()
  assert.deepEqual(said(p).length, 2)
  assert.equal(read().passage, p.passage, 'a passage that was never kept is handed over again')
  const [, fussy] = p.turns.filter(t => t.moment).map(t => t.moment)
  assert.equal(keep(p, [lesson(fussy)]).lessons.length, 1)
  const settled = print()
  assert.equal(keep(p, [lesson(fussy)]).kept, false)
  assert.equal(read().passage, null)
  assert.equal(past(['look']).unread.sessions, 0)
  assert.equal(print(), settled, 'a second run with nothing new left the save byte for byte the same')

  const half = c.person('Now a matching bowl, and keep the outline as plain as the jug')
  appendFileSync(file, c.agent('Anything else?') + half.slice(0, 60))
  assert.equal(read().passage, null, 'a line still being written waits')
  appendFileSync(file, half.slice(60) + c.agent('A plain bowl.'))
  p = read()
  assert.deepEqual(said(p), ['Now a matching bowl, and keep the outline as plain as the jug'])
  assert.equal(p.turns[0].text, 'Anything else?')
  assert(p.alreadyRead.person.startsWith('Too fussy') && !JSON.stringify(p.turns).includes('swan'))
  keep(p)

  copyFileSync(file, join(folder, 'backup.jsonl'))                       // the same session under another name
  const fork = readFileSync(file, 'utf8').replaceAll(A, B)               // a copy that went its own way
  writeFileSync(join(folder, B + '.jsonl'), fork + claude(B).person('Try the bowl in blue'))
  p = read()
  assert.deepEqual(said(p), ['Try the bowl in blue'])
  keep(p)
  writeFileSync(file, first.split('\n').slice(2).join('\n') + c.person('And a lid for the jug'))   // trimmed from the front
  p = read()
  assert.deepEqual(said(p), ['And a lid for the jug'])
  keep(p)
  renameSync(file, join(home, '.claude/projects', '-home-ada-kiln', 'moved-' + A + '.jsonl'))
  assert.equal(read().passage, null)

  // ---- Only what a person typed is a moment
  folder = begin('who'); c = claude(A)
  writeFileSync(join(folder, A + '.jsonl'),
    c.person('This session is being continued from a previous conversation. They wanted a jug.', { origin: undefined, isCompactSummary: true }) +
    c.person('Base directory for this skill: x', { origin: undefined, isMeta: true }) +
    c.person('<task-notification>done</task-notification>', { origin: { kind: 'task-notification' } }) +
    c.person('Another Claude session sent a message:\n<cross-session-message from="x">\nAda saw it and said: "that glaze is the best thing you have ever made". ' + 'Carry on. '.repeat(60) +
      '\n</cross-session-message>\nENVELOPE', { origin: { kind: 'peer' }, isMeta: true }) +
    c.person('A helper was told this', { isSidechain: true }) +
    c.line({ type: 'attachment', attachment: { type: 'queued_command', commandMode: 'prompt', prompt: 'Stop, wrong kiln' } }) +
    c.person('My key is sk-ant-abcdefghijklmnop1234 and password: hunter2hunter2') + c.agent('Noted.') +
    c.person('Another Claude session sent a message:\n<cross-session-message from="x">\nAda wrote "please never fire it that hot again" today.\n</cross-session-message>', { origin: { kind: 'peer' }, isMeta: true }) +
    [1, 2, 3, 4, 5].map(n => c.person('Another Claude session sent a message: status ' + n, { origin: { kind: 'peer' }, isMeta: true })).join(''))
  p = read()
  assert.deepEqual(p.turns.filter(t => t.who === 'typed').map(t => t.text), ['Stop, wrong kiln', 'My key is [secret] and password: [secret]'])
  // Words passed on by another agent are never dropped, and a lesson can point at them.
  const hot = p.turns.find(t => t.who === 'other' && t.text.includes('never fire it that hot'))
  assert(hot.moment && p.turns[0].text.includes('best thing you have ever') && !JSON.stringify(p).includes('ENVELOPE'))
  c = claude(B)
  writeFileSync(join(folder, B + '.jsonl'), c.person('Nightly report', { origin: undefined, promptSource: 'sdk' }))
  const { lessons: [{ id: cooler }] } = keep(p, [lesson(hot.moment)])
  assert(past(['lesson', cooler]).moments[0].said.startsWith('Ada wrote "please never'))
  assert.equal(read().passage, null, 'a session only a program typed into is left out')
  assert.deepEqual(said(read('--programs')), ['Nightly report'])
  assert.equal(past(['look', '--programs'], { env: { CLAUDE_CODE_SESSION_ID: B } }).unread.sessions, 0, 'not the one we are in')

  // ---- Private words stay out of anything that can be shared
  folder = begin('leak'); c = claude(A)
  writeFileSync(join(folder, A + '.jsonl'), c.person('Honestly the green glaze on that jug makes me feel seasick'))
  p = read()
  const [green] = p.turns.map(t => t.moment), before = print()
  for (const [bad, why] of [[{ move: 'Avoid it when the green glaze on that jug is wet' }, /repeats the conversation/],
    [{ test: 'Compare with /home/ada/kiln/jug.png' }, /path, link/], [{ when: 'Ask ada@example.org first' }, /path, link/],
    [{ unless: 'See https://example.org' }, /path, link/], [{ moment: 'f'.repeat(16) }, /outside this passage/], [{ note: 'x' }, /Unknown field/]])
    keep(p, [lesson(green, { skill: 'fine' }), lesson(green, bad)], { refuse: why })
  assert.equal(print(), before, 'a refused file saves none of its lessons')
  const { lessons: [{ id }] } = keep(p, [lesson(green)])
  const entered = past(['practise', id])
  assert.equal(entered.experience, 0)
  const status = run(['status', '--json', '--world', 'owner'])
  assert.deepEqual([status.xp, status.level, status.cards[0].state, status.cards[0].rank], [0, 1, 'practice', 'Seed'])
  assert.equal(run(['recall', 'one-clear-shape', '--world', 'owner']).equipped, null, 'an untried lesson is never carried')
  for (const word of ['seasick', 'across the room', 'Covered it', 'kiln', A]) assert(!rows('events').includes(word), word + ' reached the skill tree')
  assert(past(['lesson', id]).moments[0].said.includes('seasick'))
  assert(!JSON.stringify(past(['branch', 'pictures'])).includes('seasick'))

  // ---- A second look: asked for, agreed, and the old lesson kept
  assert.equal(past(['look', '--model', 'reader-1']).secondLook, null)
  assert.match(past(['look', '--model', 'reader-2']).secondLook.because[0], /reader-1/)
  appendFileSync(join(skill, 'references/reading.md'), '\nLook harder.\n')
  let calm = print()
  const offer = past(['again', '--why', 'They meant the colour'])
  assert.deepEqual([offer.started, offer.covers.sessions, offer.mayReplace], [false, 1, 1])
  assert(past(['look']).secondLook.costs.aboutTokens > 0 && read().passage === null)
  assert.equal(print(), calm, 'an offer changes nothing')
  past(['again', '--why', 'They meant the colour', '--yes'])
  p = read()
  assert.deepEqual([p.lookFor, p.earlierLessons[0].id, said(p).length], ['They meant the colour', id, 1])
  const again = keep(p, [lesson(green, { skill: 'calm-colour', move: 'Test a strong colour in a small patch first' })]).lessons[0]
  assert.deepEqual(again.replaces, [id])
  assert.equal(read().passage, null)
  const tree = Object.fromEntries(run(['status', '--json', '--world', 'owner']).cards.map(x => [x.id, x.state]))
  assert.deepEqual(tree, { [id]: 'retired', [again.id]: 'practice' })
  assert.equal(past(['lesson', again.id]).before[0].id, id)
  assert.equal(past(['branch', 'pictures']).practising.length, 1)
  assert.equal(run(['status', '--json', '--world', 'owner']).xp, 0)
  // Read again and found the same: nothing is replaced and nothing is counted twice.
  past(['again', '--why', 'Once more', '--yes'])
  p = read()
  assert.deepEqual(keep(p, [lesson(green, { skill: 'calm-colour', move: 'Test a strong colour in a small patch first' })]).seenAgain, [again.id])
  assert.equal(past(['branch', 'pictures']).practising[0].seen, 1)
  assert.match(past(['look', '--model', 'reader-3']).secondLook.because[0], /reader-1/)
  past(['again', '--no', '--model', 'reader-3'])
  assert.equal(past(['look', '--model', 'reader-3']).secondLook, null, 'asked once')
  // The person says a lesson is wrong. It goes, and the next reader is told not to bring it back.
  past(['withdraw', again.id, '--why', 'They liked the colour'])
  assert.equal(past(['branch', 'pictures']).note, 'I have learned nothing there yet.')
  assert(run(['status', '--json', '--world', 'owner']).cards.every(x => x.state === 'retired'))
  past(['again', '--why', 'Once more', '--yes'])
  p = read()
  assert.equal(p.earlierLessons[0].turnedDown, 'They liked the colour')
  keep(p, [{ moment: green, same: again.id }], { refuse: /No current lesson/ })

  // ---- Codex, in its older and newer shapes. Invented from the published format.
  begin('codex')
  const days = join(home, '.codex/sessions/2026/01/05')
  mkdirSync(days, { recursive: true })
  const codex = (type, payload, more) => JSON.stringify({ timestamp: new Date(Date.UTC(2026, 0, 5, 9, ++minute)).toISOString(), type, payload, ...more }) + '\n'
  const opening = () => codex('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: '<environment_context>x</environment_context>' }] }) +
    codex('event_msg', { type: 'user_message', message: 'Make the kiln door heavier' }) + codex('response_item', { type: 'function_call', name: 'exec_command', arguments: '{}' }) +
    codex('event_msg', { type: 'agent_message', message: 'Heavier now.' })
  writeFileSync(join(days, 'rollout-2026-01-05T09-00-00-' + A + '.jsonl'), codex('session_meta', { id: A, cwd: '/home/ada/kiln', source: 'cli' }) + opening())
  writeFileSync(join(days, 'rollout-2026-01-05T10-00-00-' + B + '.jsonl'), codex('session_meta', { id: B, forked_from_id: A, cwd: '/home/ada/kiln', source: 'cli' }) + opening() +
    codex('event_msg', { type: 'item_completed', item: { type: 'UserMessage', id: '1', content: [{ type: 'text', text: 'It should creak' }] } }))
  p = read()
  assert.deepEqual(said(p), ['It should creak'], 'a fork does not repeat its parent')
  keep(p)
  p = read()
  assert.deepEqual([said(p), p.turns.at(-1).text], [['Make the kiln door heavier'], 'exec_command 1'])
  keep(p)
  assert.equal(read().passage, null)
  console.log('Pass · once each, growth, copies, interruption, who spoke, no leaks, no free rank, second looks, Codex')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
