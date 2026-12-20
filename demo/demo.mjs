#!/usr/bin/env node
import { existsSync,readFileSync,realpathSync,mkdirSync,mkdtempSync,lstatSync } from 'node:fs'
import { dirname,join,isAbsolute } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { saveJson } from './game.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const command = join(here,'../genesis')
const help = `Run a Genesis AgentProfile inside Braid using your local Codex subscription.

  genesis demo              Start or rejoin the latest shop
  genesis demo --new        Start a fresh game with no inherited progress
  genesis demo --next       Take the saved move into a new Braid conversation
  genesis demo --talk       Discuss your save at camp
  genesis demo --watch      Join the live shop as a spectator
  genesis demo --status     Print the last score, profile and save locations

Use --detach to leave a newly started game waiting in tmux.
Use --run shop-XXXXXX to select an earlier game. Combine --watch with
--next to watch the fair. In Braid, review the Genesis tools with Enter.
Ctrl-B then d detaches. Quit Braid to close that game's tool endpoint.
`
const read = file => existsSync(file) ? JSON.parse(readFileSync(file,'utf8')) : null
function tmux(...args) {
  const result = spawnSync('tmux',['-L','genesis-live','-f','/dev/null',...args],{encoding:'utf8'})
  if (result.error) throw new Error('tmux is needed on PATH.')
  if (result.status !== 0) throw new Error(result.stderr.trim() || 'tmux failed.')
  return result.stdout.trim()
}
function live(session) {
  try { tmux('has-session','-t','='+session); return true } catch { return false }
}
function privateFolder(dir) {
  if (!isAbsolute(dir)) throw new Error('Use an absolute directory for GENESIS_DEMO_HOME.')
  mkdirSync(dir,{recursive:true,mode:0o700})
  const st = lstatSync(dir)
  if (!st.isDirectory() || st.uid !== process.getuid() || (st.mode & 0o077)) throw new Error('Use a private directory you own with mode 0700.')
  return realpathSync(dir)
}
function start(root,scene,session) {
  const episode = mkdtempSync(join(root,scene+'-'))
  const cols = process.stdout.columns || 137, rows = process.stdout.rows || 37
  const side = cols >= 113 && rows >= 22
  const height = Math.max(18,rows), width = Math.max(75,cols)
  const panel = side ? ['-h','-l',String(Math.min(44,Math.max(37,cols-83)))] : ['-v','-l',rows >= 24 ? '7' : '5']
  const target = session + ':0'
  tmux('new-session','-d','-s',session,'-n','Braid','-x',String(width),'-y',String(height),'-c',episode,
    '--',process.execPath,join(here,'braid.mjs'),episode,scene)
  try {
    tmux('set-option','-t',session,'status','off')
    tmux('set-window-option','-t',target,'pane-border-style','fg=colour239')
    tmux('set-window-option','-t',target,'pane-active-border-style','fg=colour239')
    tmux('split-window','-d','-t',target,...panel,'-c',episode,'--',process.execPath,join(here,'hud.mjs'),episode,scene)
    saveJson(join(root,scene+'.json'),{episode,session})
  } catch (err) {
    if (live(session)) tmux('kill-session','-t','='+session)
    throw err
  }
}
function main() {
  process.umask(0o077)
  const flag = {type:'boolean'}
  const {values:v} = parseArgs({options:{new:flag,next:flag,talk:flag,watch:flag,detach:flag,status:flag,help:{...flag,short:'h'},run:{type:'string'}}})
  if (v.help) return console.log(help)
  if ((v.new && (v.watch || v.next || v.talk || v.run || v.status)) || (v.watch && v.detach) || (v.talk && v.next)) throw new Error('Incompatible options. See demo --help.')
  if (!v.detach && !v.status && (!process.stdin.isTTY || !process.stdout.isTTY)) throw new Error('Run in an interactive terminal or add --detach.')
  const base = privateFolder(process.env.GENESIS_DEMO_HOME || join(process.env.XDG_STATE_HOME || join(homedir(),'.local/state'),'genesis-agent','braid'))
  const last = join(base,'latest.json')
  let id = v.run || read(last)?.id
  if (v.new || (!id && !v.watch && !v.status && !v.next && !v.talk)) {
    id = mkdtempSync(join(base,'shop-')).slice(base.length+1)
    saveJson(last,{id})
  }
  if (!id || !/^shop-[a-zA-Z0-9]{6}$/.test(id) || !existsSync(join(base,id))) throw new Error('No such game. Start one with '+command+' demo --new')
  const root = privateFolder(join(base,id))
  const scene = v.talk ? 'camp' : v.next ? 'fair' : 'market'
  const session = scene+'-'+id.slice(5)
  const previous = read(join(root,scene+'.json'))
  const s = read(join(root,'sheet.json'))
  if (v.status) {
    console.log('Game      '+id+'   '+(live(session)?'open':'closed'))
    if (s) {
      console.log(s.name+'      Lv '+s.level+' · '+s.xp+' XP · '+s.hp+'/3 HP · pack '+s.pack.load+'/'+s.pack.capacity)
      if (s.move) console.log('Move      '+s.move+' · '+s.card.state)
      for (const t of [...s.trials,s.fair,s.guild].filter(Boolean)) console.log(t.name.padEnd(10)+t.before.summary+' → '+t.after.summary)
      if (s.guild) console.log('Draft     '+s.guild.after.key+' · chest only')
      console.log('Next      '+s.next)
    }
    console.log('Save      '+join(root,'save','shop.sqlite'))
    if (previous) {
      console.log('Profile   '+join(previous.episode,'genesis.profile.json'))
      const state = read(join(previous.episode,'session.json'))
      if (state?.phase === 'failed') console.log('Error     '+state.message)
    }
    return
  }
  if (!live(session)) {
    if (v.watch) throw new Error('No open session to watch. Use '+command+' demo first.')
    if (v.next && !['next_shift','guild_sale'].includes(s?.next)) throw new Error(s?.fair?'The fair has finished. See demo --status.':'Complete both shop trials with a qualified move first.')
    if (!v.next && !v.talk && s && s.next !== 'open_shop') {
      if (['next_shift','guild_sale'].includes(s.next)) throw new Error('The shop is complete. Use '+command+' demo --next for a new conversation.')
      if (s.next === 'done') throw new Error('This run is complete. Use '+command+' demo --talk or demo --new.')
    }
    start(root,scene,session)
  }
  if (v.detach) return console.log(command+' demo --run '+id+(v.next?' --next':v.talk?' --talk':'')+'\n'+root)
  const attach = spawnSync('tmux',['-L','genesis-live','attach-session',...(v.watch?['-r']:[]),'-t','='+session],{stdio:'inherit'})
  process.exitCode = attach.status ?? 1
}
try { main() } catch (err) { console.error('Genesis · ' + err.message); process.exitCode=1 }
