#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { closeSync, constants, existsSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync,
  realpathSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { DatabaseSync } from 'node:sqlite'
import r from './rules.js'
import planner from './scout.js'
import seed from './seed.js'

const assets = fileURLToPath(new URL('../assets/', import.meta.url))
const usage = `Genesis Agent
  scout PLAN.json                Choose a discriminating, low-cost probe
  self                           Purpose, objective, evidence and limitations
  vow --purpose TEXT --objective TEXT  Set a new world's mission before play
  stash ITEM --kind knowledge|tool|artifact|idea --note TEXT
  pack                           Show the backpack and stored items
  equip ITEM | store ITEM        Carry an item or put it back in the chest
  teach CARD NEW-FILE.json       Give a lesson to another agent without XP
  study CARD FILE.json           Add a lesson for fresh trials, never auto-equip
  status [--json]                Read the character sheet
  play                           Print the offline training game URL
  sheet FILE.html                Save a private, read-only character sheet
  camp                           List wounds, due trials, practice and mentor advice
  history                        Find past quest IDs, skills and outcomes
  recall SKILL                   Show the equipped move, if any
  inspect ID                     Read a named card or quest (includes private notes)
  start QUEST --skill ID --goal TEXT --input FILE
        [--stat strength|insight|empathy|memory|wisdom] [--chance 0..1]
        [--gear hood|apron|cloak]
  cast QUEST lantern|hammer|mirror|tea
  finish QUEST pass|miss|unknown [--evidence FILE]
  learn CARD --from QUEST --when TEXT --move TEXT --unless TEXT --test TEXT
        [--needs CARD,CARD] [--kind move|mentor]
  trial CARD --family ID --input FILE --expected FILE --before FILE --after FILE
  retire CARD                    Withdraw a move, falling back where possible

Add --world ID to use the same named save across workspaces. Default is local
to the nearest Git checkout or working directory. GENESIS_HOME sets the save
directory. All inputs and outputs are compared as bytes. Never use secrets.`
const flags = {
  scout: [], self: [], vow: ['purpose','objective'], stash:['kind','note'], equip:[], store:[], pack:[],
  teach: [], study: [], status: [], play: [], sheet: [], camp: [], history: [], recall: [], inspect: [],
  start: ['skill', 'goal', 'input', 'gear', 'chance', 'stat'], cast: [],
  finish: ['evidence'], learn: ['from','when','move','unless','test','needs','kind'],
  trial: ['family','input','expected','before','after'], retire: []
}
const sha = data => createHash('sha256').update(data).digest('hex')
function fingerprint(filename, field, roles = new Map()) {
  if (!filename) throw new Error('Supply --' + field + ' FILE.')
  const fd = openSync(filename, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW)
  try {
    const st = fstatSync(fd)
    if (!st.isFile() || !st.size || st.size > 32 * 1024 * 1024)
      throw new Error('Use a nonempty regular file up to 32 MiB for --' + field + '.')
    const key = st.dev + '/' + st.ino
    if (roles.has(key)) throw new Error('--' + field + ' must be a separate file from --' + roles.get(key) + '.')
    roles.set(key, field)
    return sha(readFileSync(fd))
  } finally { closeSync(fd) }
}
function workspace() {
  const cwd = realpathSync(process.cwd())
  let dir = cwd
  while (!existsSync(join(dir, '.git')) && dirname(dir) !== dir) dir = dirname(dir)
  return 'local-' + sha(existsSync(join(dir, '.git')) ? dir : cwd).slice(0, 20)
}
function saveFile(world) {
  const env = process.env
  const root = env.GENESIS_HOME || join(env.XDG_STATE_HOME || join(homedir(), '.local/state'), 'genesis-agent')
  if (!isAbsolute(root)) throw new Error('Choose an absolute GENESIS_HOME or XDG_STATE_HOME.')
  mkdirSync(root, { mode: 0o700, recursive: true })
  const parent = lstatSync(root)
  if (!parent.isDirectory() || (parent.mode & 0o077) || parent.uid !== process.getuid())
    throw new Error('Choose a private GENESIS_HOME directory you own with mode 0700.')
  const file = join(root, world + '.sqlite')
  if (existsSync(file)) {
    const info = lstatSync(file)
    if (!info.isFile() || info.nlink !== 1 || info.uid !== process.getuid() || (info.mode & 0o077))
      throw new Error('Expected a private, regular save file.')
  } else {
    try { closeSync(openSync(file, 'wx', 0o600)) }
    catch (err) {
      if (err.code !== 'EEXIST' || !existsSync(file)) throw err
      return saveFile(world)
    }
  }
  return file
}
function event(type, id, arg, args) {
  const e = { type, id: type==='vow' ? 'mission' : id, at: Date.now(), ...args }
  if (type === 'study') {
    const info = lstatSync(arg)
    if (!info.isFile() || info.size > 8192) throw new Error('Use a small, local lesson JSON file.')
    const packet = JSON.parse(readFileSync(arg,'utf8'))
    for (const k of ['format','skill','stat','when','move','unless','test']) e[k] = packet[k]
  }
  if (type === 'start') {
    if (Object.hasOwn(args, 'chance')) {
      if (!args.chance.trim()) throw new Error('Supply a forecast between 0 and 1.')
      e.chance = Number(args.chance)
    }
    e.input = fingerprint(args.input, 'input')
  }
  if (type === 'finish') {
    e.outcome = arg
    if (arg !== 'unknown' || args.evidence) e.evidence = fingerprint(args.evidence, 'evidence')
  }
  if (type === 'cast') e.spell = arg
  if (type === 'learn' && args.needs) e.needs = args.needs.split(',')
  if (type === 'trial') {
    const roles = new Map()
    for (const field of ['input', 'before', 'after', 'expected']) e[field] = fingerprint(args[field], field, roles)
  }
  return e
}
function read(s, world, cmd, arg, dest) {
  const now = Date.now()
  if (cmd === 'self') {
    const view = r.sheet(s, now)
    return { name:seed.character, world, purpose:s.mission?.purpose || seed.purpose,
      objective:s.mission?.objective || seed.objective, level:view.level, xp:view.xp,
      evidence:view.cards.filter(c=>c.state==='equipped'), gaps:view.wounds,
      unproven:view.cards.filter(c=>c.state!=='equipped').map(c=>({id:c.id,state:c.state})),
      forecast:view.forecasts, pack:view.pack,
      limits:'Local records and submitted comparisons. Competence depends on the task, tools and evaluation quality.' }
  }
  if (cmd === 'pack') return r.pack(s,true)
  if (cmd === 'teach') {
    const lesson = r.gift(s,arg)
    if (!dest.endsWith('.json')) throw new Error('Choose a new .json file.')
    writeFileSync(dest,JSON.stringify(lesson,null,2)+'\n',{flag:'wx',mode:0o600})
    return { skill:lesson.skill, file:resolve(dest), rankTransferred:false }
  }
  if (cmd === 'recall') return { skill: arg, equipped: r.recall(s, arg) }
  if (cmd === 'inspect') {
    const id = r.slug(arg)
    if (!s.cards[id] && !s.quests[id] && !s.chest[id]) throw new Error('Unknown card, item or quest.')
    return { card: s.cards[id], quest: s.quests[id], item:s.chest[id] }
  }
  if (cmd === 'camp') return r.camp(s, now)
  if (cmd === 'history') return Object.values(s.quests).reverse().map(({id,skill,stat,started,outcome,card}) =>
    ({ id, skill, stat, started: new Date(started).toISOString(), outcome, card }))
  const sheet = { name:seed.character, world, ...r.sheet(s, now) }
  if (cmd === 'sheet') {
    if (!arg.endsWith('.html')) throw new Error('Choose a new .html file.')
    const source = name => readFileSync(join(assets, name), 'utf8')
    const css = source('style.css').replace(/url\(['"]?fonts\/(\w+\.woff2)['"]?\)/g, (_, file) =>
      'url(data:font/woff2;base64,'+readFileSync(join(assets,'fonts',file)).toString('base64')+')')
    const notices = ['fraunces','jersey10','nunito'].map(font=>source('fonts/'+font+'-OFL.txt')).join('\n')
    const html = source('sheet.html').replace('/* STYLE */', () => css + '\n/* ' + notices.replaceAll('*/','') + ' */')
      .replace('/* ART */', () => source('art.js'))
      .replace('/* PROFILE */', () => JSON.stringify(sheet).replaceAll('<', '\\u003c'))
    writeFileSync(arg, html, { flag: 'wx', mode: 0o600 })
    return { sheet: pathToFileURL(resolve(arg)).href, events: s.count }
  }
  return sheet
}
function printSheet(p) {
  const bar = (value, max) => '■'.repeat(value) + '□'.repeat(max - value)
  console.log(p.name + '  ·  Level ' + p.level + ' ' + p.title + '  ·  ' + p.world)
  console.log('HP ' + bar(p.hp, 3) + '   XP ' + p.xp + '   ' + p.quests + ' quests')
  console.log('Pack ' + p.pack.load + '/' + p.pack.capacity + ' weight   ' + p.pack.items.length + '/' + p.pack.slots + ' slots')
  if (p.wounds.length) console.log('Wounds  ' + p.wounds.join(', '))
  for (const q of p.open)
    console.log('↳ ' + q.id + '   ' + r.outfits[q.gear].name + '   MP ' + bar(q.mana, 3) + '   ' + (q.card || 'No move equipped'))
  for (const c of p.cards)
    console.log([c.stat, c.skill, c.id, c.rank, c.state, c.due ? 'review due' : ''].filter(Boolean).join('  ›  '))
  if (!p.quests) console.log('Start a quest with "start" or try the training game with "play".')
}
function main() {
  process.umask(0o077)
  const options = { world: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } }
  for (const flag of Object.values(flags).flat()) options[flag] = { type: 'string' }
  const { values, positionals } = parseArgs({ options, allowPositionals: true })
  const [cmd = 'status', id, arg] = positionals
  const { world = workspace(), help, json, ...args } = values
  if (help || cmd === 'help') { console.log(usage); return }
  if (!Object.hasOwn(flags, cmd)) throw new Error('Unknown command. See --help.')
  for (const field of Object.keys(args)) {
    if (!flags[cmd].includes(field)) throw new Error('Unexpected --' + field + ' for ' + cmd + '.')
  }
  const arity = ['status','self','vow','play','camp','history','pack'].includes(cmd) ? 0 : ['cast','finish','teach','study'].includes(cmd) ? 2 : 1
  if (Math.max(0, positionals.length - 1) !== arity) throw new Error('Check arguments for ' + cmd + ' with --help.')
  if (cmd === 'scout') {
    const st = lstatSync(id)
    if (!st.isFile() || st.size > 1024*1024) throw new Error('Use a local experiment plan up to 1 MiB.')
    const plan = JSON.parse(readFileSync(id, 'utf8'))
    console.log(JSON.stringify(planner.scout(plan),null,json ? 0 : 2))
    return
  }
  if (cmd === 'play') {
    if (!existsSync(join(assets,'index.html'))) throw new Error('The game needs a full profile or the standalone plugin.')
    console.log(pathToFileURL(join(assets, 'index.html')).href); return }
  const mutate = ['start','cast','finish','learn','trial','retire','vow','stash','equip','store','study'].includes(cmd)
  const e = mutate ? event(cmd, id, arg, args) : null
  const db = new DatabaseSync(saveFile(r.slug(world, 'world')))
  try {
    db.exec('PRAGMA busy_timeout=5000; PRAGMA trusted_schema=OFF;')
    db.exec('CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL)')
    db.exec(mutate ? 'BEGIN IMMEDIATE' : 'BEGIN')
    const s = r.fresh()
    for (const row of db.prepare('SELECT version, data FROM events ORDER BY seq').iterate()) {
      if (row.version !== 1) throw new Error('Unsupported save format. Keep the original save.')
      r.apply(s, JSON.parse(row.data))
    }
    let response
    if (e) {
      response = { ...r.apply(s, e), ...r.score(s) }
      db.prepare('INSERT INTO events (version, data) VALUES (1, ?)').run(JSON.stringify(e))
    } else response = read(s, world, cmd, id, arg)
    db.exec('COMMIT')
    if (cmd === 'status' && !json) printSheet(response)
    else console.log(JSON.stringify(response, null, json ? 0 : 2))
  } finally { db.close() }
}
try { main() } catch (error) {
  console.error('Genesis · ' + error.message)
  process.exitCode = 1
}
