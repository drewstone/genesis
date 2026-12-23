// Finds Claude Code and Codex sessions on this machine and turns each into a
// flat list of who said what. It only reads. A change to this file changes what
// a reader is shown, so its fingerprint is stored with everything read.
import { createHash } from 'node:crypto'
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import zlib from 'node:zlib'

const sha = data => createHash('sha256').update(data).digest('hex')
const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/

// Best effort. A key in an old conversation should not be copied into a new one.
const secrets = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*-----|$)/g, '[secret]'],
  [/\b(?:sk|rk|pk|ghp|gho|ghu|ghs|github_pat|xox[abeprs]|glpat|npm|hf)[-_][A-Za-z0-9_-]{16,}/g, '[secret]'],
  [/\b(?:AKIA|ASIA|AIza)[A-Za-z0-9_-]{12,}/g, '[secret]'],
  [/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g, '[secret]'],
  [/\b(bearer\s+)[\w.~+/=-]{16,}/gi, '$1[secret]'],
  [/((?:password|passwd|secret|token|api[_-]?key)["']?\s*[:=]\s*["']?)[^\s"',;]{8,}/gi, '$1[secret]'],
  [/(:\/\/)[^\s/:@]+:[^\s/@]+@/g, '$1[secret]@'],
  [/\b(?:0x)?[a-f0-9]{64}\b/gi, '[secret]']
]
export const redact = text => secrets.reduce((t, [find, put]) => t.replace(find, put), text)

function* lines(file) {
  if (file.endsWith('.zst')) {
    if (!zlib.zstdDecompressSync) throw new Error('compressed')
    const all = zlib.zstdDecompressSync(readFileSync(file), { maxOutputLength: 2 ** 30 })
    for (let from = 0, cut; (cut = all.indexOf(10, from)) >= 0; from = cut + 1)
      yield { text: all.toString('utf8', from, cut), start: from, end: cut + 1 }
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
    // A last line with no newline is still being written. Leave it for next time.
  } finally { closeSync(fd) }
}

// Machine text that arrives where a person types: notices, hook output, and the
// summary written when a conversation is compacted, which repeats what was said.
const machine = /^\s*(?:<(?:local-command|task-notification|bash-|command-message|user-memory|environment_context|user_instructions)|Caveat: The messages below|This session is being continued from|Stop hook feedback|# AGENTS\.md instructions|Base directory for this skill|\[Image: )/
const words = content => typeof content === 'string' ? content :
  (content || []).map(b => b.text ?? (b.type === 'image' ? '[image]' : '')).filter(Boolean).join('\n')

function claude(r, s) {
  if (r.sessionId) s.id ||= r.sessionId
  if (r.cwd) s.cwd ||= r.cwd
  if (r.isSidechain || r.isCompactSummary || r.isApiErrorMessage) return
  const copied = Boolean(r.forkedFrom)
  if (r.type === 'assistant') {
    for (const b of r.message?.content || []) {
      if (b.type === 'text' && b.text?.trim()) s.say('agent', b.text, copied)
      if (b.type === 'tool_use') { s.tools.set(b.id, b.name); s.use(b.name) }
    }
    return
  }
  // A message typed while the agent was busy is filed as an attachment.
  const queued = r.type === 'attachment' && r.attachment?.type === 'queued_command' ? r.attachment : null
  if (r.type !== 'user' && !queued) return
  const content = queued ? queued.prompt : r.message?.content
  const results = Array.isArray(content) ? content.filter(b => b.type === 'tool_result') : []
  for (const b of results) {
    const text = words(b.content), name = s.tools.get(b.tool_use_id)
    const reason = /the user said:\s*([\s\S]+)/i.exec(text)
    if (name === 'AskUserQuestion' && !b.is_error) s.say('typed', '(answering a question) ' + text, copied)
    else if (b.is_error && /user doesn['’]t want/i.test(text)) {
      if (reason) s.say('typed', '(turning down an action) ' + reason[1], copied)
      else s.say('note', 'The person turned down an action here.', copied)
    } else if (b.is_error) s.fail()
  }
  if (results.length) return
  let text = words(content).replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim()
  const kind = (queued?.origin ?? r.origin)?.kind
  const command = /<command-name>([^<]*)<\/command-name>/.exec(text)
  if (command) {
    const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(text)?.[1].trim()
    if (!args) return
    text = command[1] + ' ' + args
  }
  if (/^\[Request interrupted by user/.test(text)) return s.say('note', 'The person stopped the agent here.', copied)
  if (kind === 'peer' || /^(?:Another Claude session sent|<teammate-message)/.test(text)) {
    // Keep what the other agent wrote, without the envelope and its warnings.
    const body = /<(cross-session-message|teammate-message)\b[^>]*>([\s\S]*?)<\/\1>/.exec(text)?.[2] ?? text
    return s.say('other', body.trim(), copied)
  }
  if (!text || r.isMeta || queued?.isMeta || machine.test(text)) return
  if (queued && queued.commandMode && queued.commandMode !== 'prompt') return
  if (kind && kind !== 'human' && kind !== 'channel') return
  const program = !kind && (r.promptSource === 'sdk' || (!r.promptSource && /^sdk/.test(r.entrypoint || '')))
  s.say(program ? 'program' : 'typed', text, copied)
}

function codex(r, s) {
  const p = r.payload || {}
  if (r.type === 'session_meta') {
    if (s.id) return
    s.id = p.id
    s.cwd = p.cwd
    s.parent = p.forked_from_id || null
    s.inherited = p.forked_from_ordinal_exclusive ?? 0
    s.program = p.source === 'exec' || p.source === 'mcp'
    s.child = typeof p.source === 'object' && p.source !== null && 'subagent' in p.source
    return
  }
  if (r.type === 'response_item') {
    if (/_call$/.test(p.type || '')) s.use(p.name || p.type.replace(/_call$/, ''))
    return
  }
  if (r.type !== 'event_msg') return
  const copied = Number.isInteger(r.ordinal) && r.ordinal < s.inherited
  // Older files keep user_message and agent_message. Newer ones keep whole items.
  const item = p.type === 'item_completed' ? p.item || {} : {}
  const person = p.type === 'user_message' ? p.message : item.type === 'UserMessage' ? words(item.content) : ''
  const agent = p.type === 'agent_message' ? p.message : item.type === 'AgentMessage' ? words(item.content) : ''
  if (person?.trim() && !machine.test(person)) s.say(s.program ? 'program' : 'typed', person.trim(), copied)
  if (agent?.trim()) s.say('agent', agent, copied)
  if (p.type === 'turn_aborted') s.say('note', 'The person stopped the agent here.', copied)
}

// Turns keep byte offsets, so a later run can tell the new part from the old.
export function parse(file) {
  const turns = []
  let line, tool = null, end = 0
  const s = {
    id: null, cwd: null, parent: null, tools: new Map(),
    say(who, raw, copied) {
      const at = line.at || null, text = redact(raw)
      const turn = { who, at, text, start: line.start, end: line.end }
      // The same moment keeps its name in a copied, renamed or resumed file.
      if (who === 'typed' || who === 'program') turn.id = sha(at + '\0' + raw).slice(0, 16)
      // Another agent may be passing on the person's words, so it can be cited too.
      if (who === 'other') turn.ref = sha(at + '\0' + raw).slice(0, 16)
      if (copied) turn.copied = true
      turns.push(turn)
    },
    use(name) {
      let last = turns.at(-1)
      if (last?.who !== 'tools') turns.push(last = { who: 'tools', at: line.at, used: {}, failed: 0, start: line.start, end: line.end })
      last.used[name] = (last.used[name] || 0) + 1
    },
    fail() { const last = turns.findLast(t => t.who === 'tools'); if (last) last.failed++ }
  }
  for (const { text, start, end: stop } of lines(file)) {
    end = stop
    let r
    try { r = JSON.parse(text) } catch { continue }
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
  const named = uuid.exec(basename(file))?.[0]
  const id = named || s.id || sha(realpathSync(file))
  return { key: sha(tool + '\0' + id).slice(0, 16), id, tool, end, turns, parent: s.parent, child: Boolean(s.child),
    project: s.cwd ? basename(s.cwd) : null }
}

// Older Codex forks copy the parent's messages under new times. Mark the shared
// opening so it is not read twice. Needs the parent file.
export function markCopies(child, parent) {
  const said = turns => turns.filter(t => t.id)
  const before = said(parent.turns)
  said(child.turns).every((t, i) => before[i]?.text === t.text && (t.copied = true))
}

function walk(dir, deep, found) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) { if (deep > 0) walk(path, deep - 1, found) }
    else if (entry.isFile() && /\.jsonl(?:\.zst)?$/.test(entry.name)) found.add(path)
  }
}
// The nested folders beside a Claude Code session hold its helpers' own logs.
export function find(from = []) {
  const found = new Set(), home = homedir(), env = process.env
  if (from.length) {
    for (const path of from) {
      if (statSync(path).isDirectory()) walk(realpathSync(path), 8, found)
      else found.add(realpathSync(path))
    }
    return [...found]
  }
  const roots = [[join(env.CLAUDE_CONFIG_DIR || join(home, '.claude'), 'projects'), 1],
    [join(home, '.claude', 'projects'), 1],
    ...['sessions', 'archived_sessions'].map(d => [join(env.CODEX_HOME || join(home, '.codex'), d), 4])]
  for (const [dir, deep] of roots) if (existsSync(dir)) walk(realpathSync(dir), deep, found)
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
export const folder = file => basename(dirname(file))
