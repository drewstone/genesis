// The private save. One SQLite file per world, readable by its owner only.
import { closeSync, existsSync, lstatSync, mkdirSync, openSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import r from './rules.js'

export function saveFile(world) {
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

const eventTable = 'CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL)'
export function prepare(db) {
  // Several readers may share a save, and one can hold it while it opens a very large session.
  db.exec('PRAGMA busy_timeout=120000; PRAGMA trusted_schema=OFF;')
  db.exec(eventTable)
}
export function character(db) {
  const s = r.fresh()
  for (const row of db.prepare('SELECT version, data FROM events ORDER BY seq').iterate()) {
    if (row.version !== 1) throw new Error('Unsupported save format. Keep the original save.')
    r.apply(s, JSON.parse(row.data))
  }
  return s
}
export function record(db, s, e) {
  const result = r.apply(s, e)
  db.prepare('INSERT INTO events (version, data) VALUES (1, ?)').run(JSON.stringify(e))
  return result
}
