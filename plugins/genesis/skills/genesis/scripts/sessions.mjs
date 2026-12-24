// Finds Claude Code and Codex sessions on this machine and turns each into a
// flat list of who said what. It only reads. A change to this file changes what
// a reader is shown, so its fingerprint is stored with everything read.
import { createHash } from 'node:crypto'
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import zlib from 'node:zlib'

const sha = data => createHash('sha256').update(data).digest('hex')
const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/

// Best effort. A key in an old conversation should not be copied into a new one.
const secrets = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*-----|$)/g, '[secret]'],
  [/\b(?:sk|rk|pk|ghp|gho|ghu|ghs|github_pat|xox[abeprs]|glpat|npm|hf)[-_][A-Za-z0-9_-]{16,}/g, '[secret]'],
  [/\b(?:AKIA|ASIA|AIza)[A-Za-z0-9_-]{12,}/g, '[secret]'],
  [/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g, '[secret]'],
  [/\b(?:ya29\.|SG\.|whsec_)[\w.-]{12,}/g, '[secret]'],
  [/(hooks\.slack\.com\/services\/)\S+/g, '$1[secret]'],
  [/\b(bearer\s+)[\w.~+/=-]{16,}/gi, '$1[secret]'],
  [/(authorization["']?\s*[:=]\s*["']?basic\s+)[\w+/=-]{8,}/gi, '$1[secret]'],
  [/((?:password|passwd|passphrase|secret|token|credential|api[_-]?key|private[_-]?key)(?:_\w{1,40}|-(?:key|id|value|hash|secret|token|prod|staging|dev|test|live))?["']?\s*[:=]\s*["']?)[^\s"',;]{8,}/gi, '$1[secret]'],
  [/((?:password|passphrase|api key) is\s+["']?)(?=[^\s"']{0,200}(?:[\d_]|[^\w\s"'.,;:!?()/*`-]))[^\s"',;]{6,}/gi, '$1[secret]'],
  [/(\bmysql(?:dump|admin)?\b(?=[^\n]{0,400}\s-u)[^\n]{0,400}?\s-p)[^\s]{4,}/g, '$1[secret]'],
  [/(:\/\/)[^\s/:@]+:[^\s/@]+@/g, '$1[secret]@'],
  [/\b(?:0x)?[a-f0-9]{64}\b/gi, '[secret]']
]
export const redact = text => secrets.reduce((t, [find, put]) => t.replace(find, put), text)

function* lines(file) {
  if (file.endsWith('.zst')) {
    if (!zlib.zstdDecompressSync) throw new Error('compressed')
    const all = zlib.zstdDecompressSync(readFileSync(file), { maxOutputLength: 2 ** 30 })
    let from = 0
    for (let cut; (cut = all.indexOf(10, from)) >= 0; from = cut + 1)
      yield { text: all.toString('utf8', from, cut), start: from, end: cut + 1 }
    if (from < all.length) yield { text: all.toString('utf8', from), start: from, end: all.length, last: true }
    return
  }
  const fd = openSync(file, 'r')
  try {
    const chunk = Buffer.allocUnsafe(1 << 22)
    let held = [], start = 0, at = 0
    for (let n; (n = readSync(fd, chunk, 0, chunk.length, null));) {
      const part = chunk.subarray(0, n)
      let from = 0
      for (let cut; (cut = part.indexOf(10, from)) >= 0; from = cut + 1) {
        const piece = part.subarray(from, cut), end = at + cut + 1
        yield { text: (held.length ? Buffer.concat([...held, piece]) : piece).toString('utf8'), start, end }
        held = []
        start = end
      }
      if (from < n) held.push(Buffer.from(part.subarray(from)))
      at += n
    }
    // A last line with no newline may still be being written. The caller finds out by parsing it.
    if (held.length) yield { text: Buffer.concat(held).toString('utf8'), start, end: at, last: true }
  } finally { closeSync(fd) }
}

// Machine text that arrives where a person types: notices, hook output, and the
// summary written when a conversation is compacted, which repeats what was said.
// Each is matched in full, because a person can begin a sentence with the same words.
const machine = /^\s*(?:<(?:local-command|task-notification|bash-|command-message|user-memory|environment_context|user_instructions)|Caveat: The messages below were generated|This session is being continued from a previous conversation|Stop hook feedback:\s*\n|# AGENTS\.md instructions(?: for [^\n]*)?\s*\n|Base directory for this skill: |\[Image: )/
// Session files are written by many versions of many tools, so nothing about their shape is certain.
const str = x => typeof x === 'string' ? x : ''
const blocks = content => typeof content === 'string' ? [{ type: 'text', text: content }] :
  Array.isArray(content) ? content.filter(b => b && typeof b === 'object') : []
const words = content => blocks(content).map(b => str(b.text) || (b.type === 'image' ? '[image]' : '')).filter(Boolean).join('\n')
const envelope = /^\s*(?:Another Claude session sent[^\n]*\n\s*)?<(?:teammate-message|cross-session-message)\b/
// What Claude Code writes when a person turns an action down, and when a question gets no answer.
const refused = /^\s*The user doesn['’]t want to (?:proceed with this tool use|take this action)/, unanswered = /^\s*(?:No response after|The user did not answer)/

function claude(r, s) {
  s.id ||= str(r.sessionId)
  if (r.cwd) s.cwd ||= r.cwd
  if (r.type === 'user' || r.type === 'assistant') s[r.isSidechain ? 'side' : 'main'] = true
  if (r.isSidechain || r.isCompactSummary || r.isApiErrorMessage) return
  const copied = Boolean(r.forkedFrom)
  if (copied) s.parent ||= str(r.forkedFrom.sessionId)
  if (r.type === 'assistant') {
    for (const b of blocks(r.message?.content)) {
      if (b.type === 'text' && str(b.text).trim()) s.say('agent', b.text, copied)
      if (b.type === 'tool_use') { s.tools.set(b.id, b.name); s.use(String(b.name)) }
    }
    return
  }
  // A message typed while the agent was busy is filed as an attachment.
  const queued = r.type === 'attachment' && r.attachment?.type === 'queued_command' ? r.attachment : null
  if (r.type !== 'user' && !queued) return
  const content = queued ? queued.prompt : r.message?.content
  const results = blocks(content).filter(b => b.type === 'tool_result')
  for (const b of results) {
    const said = words(b.content), name = s.tools.get(b.tool_use_id)
    if (name === 'AskUserQuestion' && !b.is_error) {
      // A question can run out of time after the person has picked something.
      const picked = /the user had selected:\s*([\s\S]+)/i.exec(said)?.[1]
      if (unanswered.test(said) && !picked) s.say('note', 'Nobody answered a question here.', copied)
      else s.say('typed', '(answering a question) ' + (unanswered.test(said) ? picked : said), copied)
    } else if (b.is_error && refused.test(said)) {
      // A command that failed can print anything, so only Claude Code's own marks make these the person's words:
      // one for a plain refusal, and one that repeats the whole message when they gave a reason. A server's tool could copy that one.
      const sure = r.toolUseResult === 'User rejected tool use' || (r.toolUseResult === 'Error: ' + said && Boolean(name) && !/^mcp__/.test(name)), reason = /the user said:\s*([\s\S]+)/i.exec(said)?.[1].split(/\n\s*Note: The user['’]s next message may/)[0]
      if (reason) s.say(sure ? 'typed' : 'other', '(turning down an action) ' + reason, copied, true)
      else if (sure) s.say('note', 'The person turned down an action here.', copied)
      else s.fail()
    } else if (b.is_error) s.fail()
  }
  let text = words(blocks(content).filter(b => b.type !== 'tool_result')).replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim()
  const kind = (queued?.origin ?? r.origin)?.kind
  const command = /^(?:<command-message>[^<]*<\/command-message>\s*)?<command-name>([^<]*)<\/command-name>/.exec(text)
  if (command) {
    const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(text)?.[1].trim()
    if (!args) return
    text = command[1] + ' ' + args
  }
  if (/^\[Request interrupted by user/.test(text)) return s.say('note', 'The person stopped the agent here.', copied)
  if (kind === 'peer' || envelope.test(text)) {
    // Keep what the other agents wrote, without the envelope and its warnings.
    const sent = [...text.matchAll(/<(cross-session-message|teammate-message)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(m => m[2].trim())
    for (const body of sent.length ? sent : [text]) if (body) s.say('other', body, copied)
    return
  }
  if (!text || r.isMeta || queued?.isMeta || machine.test(text)) return
  if (queued && queued.commandMode && queued.commandMode !== 'prompt') return
  // A channel carries a person's chat or a build server's notice, and the file doesn't say which.
  if (kind === 'channel') return s.say('other', text, copied, true)
  if (kind && kind !== 'human') return
  const program = !kind && (r.promptSource === 'sdk' || (!r.promptSource && /^sdk/.test(r.entrypoint || '')))
  s.say(program ? 'program' : 'typed', text, copied)
}

function codex(r, s) {
  const p = r.payload || {}
  if (r.type === 'session_meta') {
    if (s.id) return
    s.id = str(p.id)
    s.cwd = p.cwd
    s.parent = str(p.forked_from_id) || null
    s.inherited = p.forked_from_ordinal_exclusive ?? 0
    s.program = p.source === 'exec' || p.source === 'mcp'
    // Helpers and Codex's own background work are objects here. So is another maker's app, which a person types into.
    s.child = typeof p.source === 'object' && p.source !== null && !('custom' in p.source)
    return
  }
  if (r.type === 'response_item') {
    if (/_call$/.test(str(p.type))) s.use(String(p.name || p.type.replace(/_call$/, '')))
    return
  }
  if (r.type !== 'event_msg') return
  const copied = Number.isInteger(r.ordinal) && r.ordinal < s.inherited
  // Older files keep user_message and agent_message. Newer ones keep whole items.
  const item = p.type === 'item_completed' ? p.item || {} : {}
  const person = p.type === 'user_message' ? str(p.message) : item.type === 'UserMessage' ? words(item.content) : ''
  const agent = p.type === 'agent_message' ? str(p.message) : item.type === 'AgentMessage' ? words(item.content) : ''
  if (person.trim() && !machine.test(person)) s.say(s.program ? 'program' : 'typed', person.trim(), copied)
  if (agent.trim()) s.say('agent', agent, copied)
  if (p.type === 'turn_aborted' && (p.reason || 'interrupted') === 'interrupted') s.say('note', 'The person stopped the agent here.', copied)
}

// Turns keep byte offsets, so a later run can tell the new part from the old.
export function parse(file) {
  const turns = [], heard = new Set()
  let line, tool = null, end = 0, broken = 0
  const s = {
    id: null, cwd: null, parent: null, tools: new Map(),
    say(who, raw, copied, cite) {
      const at = line.at || null, turn = { who, at, text: redact(raw), start: line.start, end: line.end }
      // The same moment keeps its name in a copied, renamed or resumed file.
      // Another agent may be passing on the person's words, so its messages have one too.
      if (who === 'typed' || who === 'program' || who === 'other') {
        const name = sha((at || s.id + ':' + line.start) + '\0' + raw).slice(0, 16)
        if (at && heard.has(name)) return
        heard.add(name)
        turn[who === 'other' ? 'ref' : 'id'] = name
      }
      if (copied) turn.copied = true
      if (cite) turn.cite = true
      turns.push(turn)
    },
    use(name) {
      let last = turns.at(-1)
      if (last?.who !== 'tools') turns.push(last = { who: 'tools', at: line.at, used: Object.create(null), failed: 0, start: line.start, end: line.end })
      last.used[name] = (last.used[name] || 0) + 1
    },
    fail() { const last = turns.findLast(t => t.who === 'tools'); if (last) last.failed++ }
  }
  for (const { text, start, end: stop, last } of lines(file)) {
    let r
    try { r = JSON.parse(text) } catch {
      if (last) break          // still being written, so leave it for next time
      if (text.trim()) broken++
    }
    end = stop
    if (!r || typeof r !== 'object') continue
    if (!tool) {
      if (r.payload && typeof r.type === 'string') tool = 'codex'
      else if (r.sessionId && typeof r.type === 'string') tool = 'claude-code'
      else continue
    }
    line = { start, end: stop, at: typeof r.timestamp === 'string' ? r.timestamp : null }
    if (tool === 'codex') codex(r, s)
    else claude(r, s)
  }
  if (!tool) return null
  // A helper's own log carries the name of the session that started it. It is never that session.
  const helper = tool === 'claude-code' && (/^agent-/.test(basename(file)) || (s.side && !s.main))
  const id = uuid.exec(basename(file))?.[0] || s.id || sha(realpathSync(file)), key = id => sha(tool + '\0' + id).slice(0, 16)
  return { key: key(id), id, tool, end, turns, broken, parent: s.parent ? key(s.parent) : null, child: Boolean(s.child || helper),
    project: s.cwd ? basename(String(s.cwd)) : null }
}

function walk(dir, deep, found, miss, been = new Set([dir])) {
  let entries
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch (error) { return miss(dir, error) }
  for (let entry of entries) {
    let path = join(dir, entry.name)
    if (entry.isSymbolicLink()) try { path = realpathSync(path); entry = statSync(path) } catch (error) { miss(path, error); continue }
    if (entry.isDirectory()) { if (deep > 0 && !been.has(path)) walk(path, deep - 1, found, miss, been.add(path)) }
    else if (entry.isFile() && /\.jsonl(?:\.zst)?$/.test(path)) found.add(path)
  }
}
// The nested folders beside a Claude Code session hold its helpers' own logs.
export function find(from, miss) {
  const found = new Set(), home = homedir(), env = process.env
  for (const path of from) {
    if (statSync(path).isDirectory()) walk(realpathSync(path), 8, found, miss)
    else found.add(realpathSync(path))
  }
  if (from.length) return [...found]
  const roots = [[join(env.CLAUDE_CONFIG_DIR || join(home, '.claude'), 'projects'), 1],
    ...['sessions', 'archived_sessions'].map(d => [join(env.CODEX_HOME || join(home, '.codex'), d), 4])]
  for (const [dir, deep] of roots) if (existsSync(dir)) walk(realpathSync(dir), deep, found, miss)
  return [...found]
}

// True while the bytes before `end` are the ones that were read.
export function mark(file, end) {
  if (file.endsWith('.zst')) return 'compressed'
  const size = Math.min(end, 512), bytes = Buffer.alloc(size), fd = openSync(file, 'r')
  try { return readSync(fd, bytes, 0, size, end - size) === size ? sha(bytes).slice(0, 16) : 'short' }
  finally { closeSync(fd) }
}
export const here = () => [process.env.CLAUDE_CODE_SESSION_ID, process.env.CODEX_THREAD_ID].filter(Boolean)
export const version = file => sha(readFileSync(file)).slice(0, 12)
// Older versions of Node can't open a compressed session, and a newer one can.
export const unpacks = Boolean(zlib.zstdDecompressSync)
