// A local projection of an existing save. Only Genesis commands write to it.
import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { isAbsolute, join } from 'node:path'
import { homedir } from 'node:os'
import { lstatSync, readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import rules from '../../plugins/genesis/skills/genesis/scripts/rules.js'
import seed from '../../plugins/genesis/skills/genesis/scripts/seed.js'

function openSave(world) {
  const state = process.env.XDG_STATE_HOME || join(homedir(), '.local/state')
  const root = process.env.GENESIS_HOME || join(state, 'genesis-agent')
  const file = join(root, rules.slug(world, 'world') + '.sqlite')
  const parent = lstatSync(root), db = lstatSync(file)
  const mine = s => s.uid === process.getuid() && !(s.mode & 0o077)
  if (!isAbsolute(root) || !parent.isDirectory() || !db.isFile() ||
      !mine(parent) || !mine(db) || db.nlink !== 1) {
    throw Error('Select an existing private Genesis save you own.')
  }
  const connection = new DatabaseSync(file, {readOnly: true})
  connection.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; PRAGMA busy_timeout=1500')
  return connection
}

function project(db, world) {
  const state = rules.fresh()
  for (const row of db.prepare('SELECT version, data FROM events ORDER BY seq').iterate()) {
    if (row.version !== 1) throw Error('Unsupported save version.')
    rules.apply(state, JSON.parse(row.data))
  }
  const view = rules.sheet(state, Date.now())
  // Copy only the fields the owner reads. Keep raw events, file hashes and
  // trial inputs out of the viewer. A lesson or item note may itself be private.
  for (const card of view.cards) {
    const {when,move,unless,test,from} = state.cards[card.id]
    Object.assign(card, {when,move,unless,test,from})
  }
  for (const item of [...view.pack.stored,...view.pack.items]) item.note = state.chest[item.id].note
  const history = Object.values(state.quests).map(({id,skill,outcome}) => ({id,skill,outcome}))
  return {...view, world, history, name:seed.character,
    purpose:state.mission?.purpose || seed.purpose,
    objective:state.mission?.objective || seed.objective}
}

function serve(db, world, html, open) {
  const root = '/' + randomBytes(24).toString('base64url') + '/'
  const version = db.prepare('PRAGMA data_version')
  let host, cached, priorVersion, validUntil = 0
  const server = createServer((req,res) => {
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    const deny = () => { res.writeHead(404); res.end() }
    if (!host || req.method !== 'GET' || req.headers.host !== host) return deny()
    if (req.url === root) {
      res.writeHead(200, {'content-type':'text/html; charset=utf-8'})
      res.end(html)
      return
    }
    if (req.url !== root + 'character' || req.headers['x-genesis-view'] !== '1' ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) return deny()
    try {
      const v = version.get().data_version
      if (v !== priorVersion || Date.now() >= validUntil) {
        cached = JSON.stringify(project(db,world))
        priorVersion = v
        validUntil = Date.now() + 60000
      }
      res.writeHead(200, {'content-type':'application/json; charset=utf-8'})
      res.end(cached)
    } catch {
      res.writeHead(503)
      res.end()
    }
  })
  server.once('close', () => db.close())
  server.listen(0,'127.0.0.1', () => {
    host = '127.0.0.1:' + server.address().port
    const address = 'http://' + host + root
    console.log(address)
    console.error('Read-only viewer for ' + world + '. Stop with Ctrl-C.')
    if (open) {
      const launcher = process.platform === 'darwin' ? 'open' : 'xdg-open'
      spawn(launcher,[address],{stdio:'ignore'}).on('error', () => console.error('Open the local address above.'))
    }
  })
}

try {
  const [, , mode, world, flag] = process.argv
  const db = openSave(world)
  if (mode === 'view') {
    try { console.log(JSON.stringify(project(db,world))) } finally { db.close() }
  } else if (mode === 'watch') {
    serve(db,world,readFileSync(0),flag === '--open')
  } else throw Error('Use genesis tree view or watch.')
} catch (e) {
  console.error('Genesis · '+(e.code==='ENOENT'?'Select an existing world in GENESIS_HOME.':e.message))
  process.exitCode = 1
}
