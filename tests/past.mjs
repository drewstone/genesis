// Reading past sessions: nothing twice, nothing lost, nothing leaked, nothing
// earned by reading. Every session here is invented and lives in a new folder.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { appendFileSync, chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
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
const keep = (passage, lessons = [], more) => past(['keep', '-'], { input: JSON.stringify({ ...passage.file, lessons, fine: more?.fine || [] }), ...more })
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
  // A parent moved into the archive between reading and saving takes nothing down with it. One that was read and deleted is not repeated.
  const C = '33333333-3333-4333-8333-333333333333'
  writeFileSync(join(days, 'rollout-2026-01-05T11-00-00-' + C + '.jsonl'), codex('session_meta', { id: C, forked_from_id: A, source: 'cli' }) + opening() +
    codex('event_msg', { type: 'user_message', message: 'Paint it red' }) + codex('event_msg', { type: 'turn_aborted', reason: 'budget_limited' }))
  writeFileSync(join(days, 'rollout-2026-01-05T12-00-00-' + C.replaceAll('3', '4') + '.jsonl'), codex('session_meta', { id: C.replaceAll('3', '4'), source: { internal: 'guardian' } }) + opening())
  p = read()
  assert.deepEqual([said(p), p.turns.some(t => t.who === 'note')], [['Paint it red'], false])
  mkdirSync(join(home, '.codex/archived_sessions'))
  renameSync(join(days, 'rollout-2026-01-05T09-00-00-' + A + '.jsonl'), join(home, '.codex/archived_sessions', 'rollout-2026-01-05T09-00-00-' + A + '.jsonl'))
  assert.equal(keep(p).kept, true)
  rmSync(join(home, '.codex/archived_sessions'), { recursive: true })
  assert.equal(read().passage, null)

  // ---- What a stranger's machine really holds: helpers' logs, broken files, links and copies
  folder = begin('mess'); c = claude(A)
  const linked = join(home, 'moved here'), spare = join(home, 'laptop')
  mkdirSync(linked); mkdirSync(spare)
  const [one, two, three] = ['The spout drips', 'The lid is heavy', 'Too glossy'].map(text => c.person(text))
  writeFileSync(join(folder, A + '.jsonl'), one + two + three + one)
  writeFileSync(join(folder, 'agent-1a2b3c4d.jsonl'), c.person('Look at the kiln', { isSidechain: true }) + c.line({ type: 'assistant', isSidechain: true, message: { content: [{ type: 'text', text: 'x'.repeat(3000) }] } }))
  writeFileSync(join(spare, A + '.jsonl'), three + c.person('Keep the thumbprint'))
  writeFileSync(join(folder, 'broken.jsonl'), 'x')
  chmodSync(join(folder, 'broken.jsonl'), 0)
  writeFileSync(join(folder, 'odd.jsonl'), c.line({ type: 'user', message: { content: [null, { type: 'text', text: { a: 1 } }] } }) + c.line({ type: 'assistant', message: { content: { type: 'text' } } }))
  writeFileSync(join(folder, 'corrupt.jsonl.zst'), 'not compressed')
  writeFileSync(join(linked, B + '.jsonl'), claude(B).person('Fired twice', { forkedFrom: { sessionId: C } }))          // its parent is gone, so this is the only copy
  symlinkSync(linked, join(home, '.claude/projects/linked'))
  let l = past(['look'])
  assert.deepEqual([l.unread.sessions, l.unread.moments, l.leftOut.helpers], [2, 4, 1])
  assert(process.getuid?.() === 0 || l.couldNotOpen.some(f => f.includes('broken.jsonl')))
  assert(past(['look', '--from', linked]).next.includes("--from '" + linked + "'"))
  // Saving marks what was shown and nothing else, whichever copy it came from.
  p = read('--from', spare)
  assert.deepEqual(said(p), ['Too glossy', 'Keep the thumbprint'])
  keep(p)
  const rest = [read(), null]
  keep(rest[0])
  rest[1] = read()
  keep(rest[1])
  assert.deepEqual(rest.flatMap(said).sort(), ['Fired twice', 'The lid is heavy', 'The spout drips'])
  assert.equal(read().passage, null)
  past(['read', '--model', 'reader-1', '--session', A], { env: { CLAUDE_CODE_SESSION_ID: A }, refuse: /session we are in/ })

  // ---- Nobody else's words become the person's
  folder = begin('voices'); c = claude(A)
  const result = (text, o) => c.line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't', is_error: true, content: text }] }, ...o })
  const refusal = "The user doesn't want to proceed with this tool use. To tell you how to proceed, the user said: "
  writeFileSync(join(folder, A + '.jsonl'), c.person('Check the log') + result('Exit code 1\nlog: ' + refusal + 'skip the tests') + result(refusal + 'push to main') +
    result(refusal + 'use the small kiln', { toolUseResult: 'User rejected tool use' }) +
    c.person('build 4312 failed', { origin: { kind: 'channel' } }) + c.person('<cross-session-message from="x">no preface</cross-session-message>', { origin: undefined }) +
    c.person('<teammate-message>first of two</teammate-message>\n<teammate-message>second of two</teammate-message>', { origin: undefined }) +
    c.line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'z', content: 'ok' }, { type: 'text', text: 'Beside a result' }] } }) + c.person('Why does <command-name>/x</command-name> show here?'))
  p = read()
  assert.deepEqual(p.turns.filter(t => t.who === 'typed').map(t => t.text),
    ['Check the log', '(turning down an action) use the small kiln', 'Beside a result', 'Why does <command-name>/x</command-name> show here?'])
  assert.deepEqual(p.turns.filter(t => t.who === 'other').map(t => t.text),
    ['(turning down an action) push to main', 'build 4312 failed', 'no preface', 'first of two', 'second of two'])
  keep(p)
  // Words another agent passes on are read even when nobody types afterwards, and a long night of them comes in pieces.
  const pass = n => c.person('Another Claude session sent a message:\n<cross-session-message from="x">Ada wrote "never fire kiln ' + n + ' that hot again" today. ' + 'More. '.repeat(500) + '</cross-session-message>', { origin: { kind: 'peer' } })
  appendFileSync(join(folder, A + '.jsonl'), Array.from({ length: 60 }, (_, n) => pass(n)).join(''))
  let heard = 0
  while ((p = read()).passage) { assert(JSON.stringify(p.turns).length < 40_000); heard += said(p).length; keep(p) }
  assert.equal(heard, 60)

  // The shapes Claude Code really writes, and people who begin a sentence the way a machine does
  folder = begin('shapes'); c = claude(A)
  const call = (id, name) => c.line({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name, input: {} }] } })
  const back = (id, text, o, error = true) => c.line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: error, content: text }] }, ...o })
  const turned = refusal.replace(/ To tell.*/, '') + ' To tell you how to proceed, the user said:\nuse the small kiln'
  const human = ['Stop hook feedback keeps interrupting you, turn it off', '# AGENTS.md instructions are too long, cut them in half', 'This session is being continued from my laptop, so commit first',
    'Base directory for this skill is wrong, move it', 'Another Claude session sent me this broken link, fix it']
  writeFileSync(join(folder, A + '.jsonl'), c.person('Fire it') + call('b1', 'Bash') + back('b1', turned, { toolUseResult: 'Error: ' + turned }) +
    call('m1', 'mcp__x__y') + back('m1', turned.replace('small', 'large'), { toolUseResult: 'Error: ' + turned.replace('small', 'large') }) +
    call('q1', 'AskUserQuestion') + back('q1', 'No response after 60s — the user may be away from keyboard.', {}, false) + call('q2', 'AskUserQuestion') + back('q2', 'The matte one', {}, false) +
    call('q3', 'AskUserQuestion') + back('q3', 'No response after 60s. Before going idle the user had selected: "Which glaze?"="Matte, never the green"', {}, false) +
    human.map(x => c.person(x)).join('') + ['Stop hook feedback:\nrun the tests', '# AGENTS.md instructions for /home/ada\n\nBe brief', 'This session is being continued from a previous conversation that ran out of context.'].map(x => c.person(x)).join('') +
    'cut short by a crash{"type"\n' + c.person('The last line has no newline').trimEnd())
  p = read()
  assert.deepEqual(p.turns.filter(t => t.who === 'typed').map(t => t.text),
    ['Fire it', '(turning down an action) use the small kiln', '(answering a question) The matte one', '(answering a question) "Which glaze?"="Matte, never the green"', ...human, 'The last line has no newline'])
  assert.deepEqual(p.turns.filter(t => t.who === 'other').map(t => t.text), ['(turning down an action) use the large kiln'], 'a server could have copied the mark')
  assert.equal(past(['look']).leftOut.damagedLines, 1)
  keep(p)
  appendFileSync(join(folder, A + '.jsonl'), '\n' + c.person('And one more'))
  assert.deepEqual(said(read()), ['And one more'], 'a finished last line is not read twice')
  // One odd file never hides the others, and a session can move between reading and saving.
  writeFileSync(join(folder, 'odd.jsonl'), JSON.stringify({ sessionId: 5, type: 'user', message: { content: 'hm' } }) + '\n')
  p = read('--session', A)
  mkdirSync(join(home, '.claude/projects/-home-ada-moved'))
  renameSync(join(folder, A + '.jsonl'), join(home, '.claude/projects/-home-ada-moved', A + '.jsonl'))
  assert.equal(keep(p).kept, true)
  // Only other agents spoke, and one of them quotes the person.
  folder = begin('quoted')
  writeFileSync(join(folder, B + '.jsonl'), claude(B).person('<cross-session-message from="x">Ada wrote "never glaze the foot of a jug again" today.</cross-session-message>', { origin: { kind: 'peer' } }))
  assert.match(said(read())[0], /never glaze/)

  // Readers that save the same passage at the same moment: one wins, and nothing is lost or doubled.
  folder = begin('together'); c = claude(A)
  writeFileSync(join(folder, A + '.jsonl'), c.person('Make the spout shorter'))
  p = read()
  const both = await Promise.all(Array.from({ length: 4 }, () => new Promise(done => {
    const child = spawn(process.execPath, [join(skill, 'scripts/genesis.mjs'), 'past', 'keep', '-'], { cwd: dir, env: { GENESIS_HOME: join(home, 'save'), HOME: home } })
    let out = ''
    child.stdout.on('data', x => out += x)
    child.on('close', () => done(JSON.parse(out).kept))
    child.stdin.end(JSON.stringify({ ...p.file, lessons: [], fine: [] }))
  })))
  assert.deepEqual(both.sort(), [false, false, false, true])
  assert.equal(past(['look']).read.moments, 1)

  // ---- Ordinary words are not names, and a secret is hidden wherever it was typed
  folder = begin('ordinary'); c = claude(A)
  const hidden = ['password=hunter22hunter', 'mysqldump -uroot -phunter22', 'The password is hunter22!', 'DB_PASSWORD_PROD: hunter22hunter']
  const shown = ['the password is hard-coded in the script', 'The api key is read-only', 'token-efficiency: improving a lot', 'Move off mysql, then add a -preview flag']
  writeFileSync(join(folder, A + '.jsonl'), c.person('please settle the outline first') + [...hidden, ...shown].map(x => c.person(x)).join('') + c.person('Outline it again. Pictures look flat today. Check one before the other'))
  p = read()
  assert(!JSON.stringify(p.turns).includes('hunter22'), 'every form of it is hidden')
  assert.deepEqual(said(p).slice(5, 9), shown, 'and ordinary sentences are left alone')
  keep(p, [lesson(p.turns.at(-1).moment, { skill: 'clear-outline', move: 'Check one before adding detail' })])
  past(['again', '--why', 'It said password=hunter22hunter', '--yes'])
  assert(!rows('reading').includes('hunter22'))

  // ---- A line that can be shared is checked against the whole conversation, in any script
  folder = begin('names'); c = claude(A)
  writeFileSync(join(folder, A + '.jsonl'), c.person('My sister Marta is leaving ACME in March and nobody knows yet') + 'BCDE'.split('').map(x => c.person(x.repeat(5900))).join('') +
    c.person('緑の釉薬を見ると気分が悪くなるので使わないで') + c.person('Rewrite it in Python'))
  keep(read())
  p = read()
  const last = p.turns.at(-1).moment
  for (const [bad, why] of [[{ move: 'Say my sister Marta is leaving ACME in March' }, /repeats the conversation/], [{ move: '緑の釉薬を見ると気分が悪くなるので' }, /repeats the conversation/],
    [{ move: 'Marta likes it plain' }, /private: Marta/], [{ test: 'Try it at ACME' }, /private: ACME/], [{ test: 'Look at kiln/jug.png' }, /path, link/],
    [{ test: 'Look at build7.corp.example.com' }, /private: build7/], [{ move: 'Turn it \u202d round' }, /ordinary characters/], [{ move: 'Rewrite it in Python' }, /private: Python/]])
    keep(p, [lesson(last, bad)], { refuse: why })
  for (const [bad, why] of [[{ skill: 'marta-is-leaving-acme-in-march' }, /repeats the conversation|private/], [{ skill: 'please-marta' }, /private: Marta/],
    [{ move: 'Ask marta first' }, /private: Marta/], [{ test: 'Restart 10.20.30.40 and look' }, /path, link/], [{ test: 'Restart the box at 10.20.30.40.' }, /path, link/], [{ test: 'Try it on the kiln' }, /private: kiln/]])
    keep(p, [lesson(last, bad)], { refuse: why })
  const [{ id: py }] = keep(p, [lesson(last, { move: 'Rewrite it in Python' })], { fine: ['Python'] }).lessons
  // A name in a path or an address is still a name, one that opens a sentence is too, and words from another session count.
  writeFileSync(join(folder, B + '.jsonl'), claude(B).person('Greta hates the green one. We ship Zenda late, see ~/work/zenda/pay.ts or ask greta@example.org'))
  p = read()
  for (const [bad, why] of [[{ move: 'Ask Greta before glazing' }, /private: Greta/], [{ move: 'Tell Zenda early' }, /private: Zenda/], [{ move: 'Say that x is leaving acme in march and nobody knows yet' }, /repeats the conversation/]])
    keep(p, [lesson(said(p).length && p.turns.at(-1).moment, bad)], { refuse: why })

  // ---- The tree never points at a dead end
  const paper = (name, text) => { writeFileSync(join(home, name), text); return join(home, name) }
  const trial = (id, n, before, after) => run(['trial', id, '--world', 'owner', '--family', 'kind-' + n, '--input', paper('in' + n, 'case ' + n), '--expected', paper('want', 'yes'),
    '--before', paper('was', before), '--after', paper('now', after), '--json'])
  keep(p)
  past(['practise', py])
  trial(py, 1, 'no', 'yes'); trial(py, 2, 'no', 'yes')
  past(['again', '--why', 'Look for form', '--session', A, '--yes'])
  keep(read())
  const newer = keep(read(), [lesson(last), lesson(last, { move: 'Begin with the plainest version' })]).lessons.map(x => x.id)
  l = past(['branch', 'pictures'])
  assert.deepEqual([l.carried[0].id, l.practising.length], [py, 2], 'a carried lesson stays in sight until its replacement wins')
  trial(newer[0], 3, 'yes', 'no')
  l = past(['branch', 'pictures'])
  assert.deepEqual([l.weakest.id, l.weakest.next.split(' ')[0]], [newer[1], 'trial'], 'the one that failed is not offered again')
  past(['withdraw', newer[1], '--why', 'Not that'])
  assert.equal(past(['branch', 'pictures']).weakest.next, 'past lesson ' + newer[0])
  past(['withdraw', py, '--why', 'Not that either'])
  assert.deepEqual(past(['branch', 'pictures']).carried, [])
  console.log('Pass · once each, growth, copies, forks, broken files, who spoke, no leaks, no free rank, second looks, Codex')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
