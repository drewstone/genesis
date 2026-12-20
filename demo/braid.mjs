import seed from '../plugins/genesis/skills/genesis/scripts/seed.js'
import { readFileSync, writeFileSync, mkdirSync, realpathSync, openSync, closeSync } from 'node:fs'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { randomBytes } from 'node:crypto'
import { dirname, join, resolve } from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { game, saveJson, tools } from './game.mjs'
import { openShop } from './shop-server.mjs'

process.umask(0o077)
const {character} = seed
const [directory,scene] = process.argv.slice(2)
const root = dirname(directory)
const workspace = join(directory,'world')
const returning = scene === 'fair'
const talking = scene === 'camp'
const state = (phase,message) => saveJson(join(directory,'session.json'),{phase,message,at:Date.now()})
const announce = message => {
  state('starting',message)
  console.log('  ' + message)
}

// A retained isolated Codex process holds its Bridge's account lease between
// turns. Scope that Bridge to this pane, so another Braid stays usable.
let bridge
function release() {
  if (bridge && bridge.exitCode === null && !bridge.killed) bridge.kill('SIGTERM')
}
async function closeRunners(endpoint) {
  if (bridge.exitCode !== null || bridge.signalCode) return
  // This Bridge was created solely for this pane. A detached terminal is
  // still in use. Close native runners only after its Braid process exits.
  try {
    const response = await fetch(endpoint+'/v1/sessions',{signal:AbortSignal.timeout(2000)})
    const {data} = await response.json()
    for (const record of data) {
      if (record.status !== 'idle' || !record.id?.startsWith('session-braid-run-')) continue
      const closed = await fetch(endpoint+'/v1/sessions/'+encodeURIComponent(record.id)+'/close',
        {method:'POST',signal:AbortSignal.timeout(15000)})
      if (!closed.ok) throw new Error('Runner close was not acknowledged.')
      await closed.text()
    }
  } catch {
    console.error('  Runner close unconfirmed. Shutting down the dedicated Bridge.')
  }
}
process.once('exit', release)
process.once('SIGHUP', () => process.exit(129))
process.once('SIGTERM', () => process.exit(143))
async function localSeat() {
  const bin = realpathSync(execFileSync('which',['braid'],{encoding:'utf8'}).trim())
  const owner = resolve(dirname(bin),'../..')
  const packageFile = join(owner,'package.json')
  const meta = JSON.parse(readFileSync(packageFile))
  if (meta.name !== '@tangle-network/braid') throw new Error('Use the Braid npm CLI on PATH.')
  const { discoverBridge } = await import(join(owner,'dist/bin/production-bridge-discovery.js'))
  const { resolveCliBridgeCommand } = await import(join(owner,'dist/adapters/connections/local-cli-bridge-process.js'))
  const cmd = resolveCliBridgeCommand()
  if (cmd?.source !== 'package') throw new Error('Install Braid with its bundled CLI Bridge.')
  const listener = createServer().listen(0,'127.0.0.1')
  await once(listener,'listening')
  const port = listener.address().port
  listener.close()
  await once(listener,'close')
  const endpoint = 'http://127.0.0.1:' + port
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) =>
    ['HOME','PATH','LANG','LC_ALL','TERM','USER','TMPDIR','SHELL','CODEX_HOME','XDG_CONFIG_HOME','TZ'].includes(k)
      || k.startsWith('BRIDGE_JAIL_')))
  const log = openSync(join(directory,'bridge.log'),'wx',0o600)
  try {
    bridge = spawn(cmd.file,cmd.args,{cwd:directory,stdio:['ignore',log,log],env:{...env,
      BRIDGE_HOST:'127.0.0.1',BRIDGE_PORT:String(port),BRIDGE_BACKENDS:'codex',
      BRIDGE_HOST_CONFIGURATION:'isolated',BRIDGE_DATA_DIR:join(directory,'bridge')}})
    await once(bridge,'spawn')
  } finally { closeSync(log) }
  const start = Date.now()
  let catalog
  do {
    await delay(250)
    if (bridge.exitCode !== null || bridge.signalCode || Date.now()-start > 35000) throw new Error('Local CLI Bridge failed to start. See bridge.log in the session directory.')
    catalog = await discoverBridge({workspace,discoveryTimeoutMs:25000},endpoint)
  } while (catalog.unreachable)
  const seats = catalog.models.filter(m => m.backend === 'codex' && m.id.startsWith('codex/') &&
    m.authentication?.status === 'authenticated' && m.authentication.authMode === 'subscription')
  const seat = seats.find(m => m.preferred) || seats[0]
  if (!seat || catalog.health.status !== 'healthy')
    throw new Error('No signed-in Codex subscription on the local CLI Bridge. Check braid and codex login status.')
  const now = new Date().toISOString()
  const connection = {id:'connection-local-cli-bridge',kind:'cli-bridge',name:'Local CLI Bridge',endpoint,
    providerOptions:{transport:'local',capabilityHints:['stream','usage']},createdAt:now,updatedAt:now,lastHealth:catalog.health}
  return {bin,packageFile,version:meta.version,connection,model:seat.id.slice('codex/'.length)}
}

function instructions(current) {
  return [
    'This is the opt-in Genesis shop simulation. Play as ' + character + ' through the Genesis MCP tools only. They run the private skill and save for you. Use no filesystem, shell, web, other tools or agents.',
    'Speak plainly in first person. The live game panel narrates each tool. Play first, then give one concise final answer in plain sentences, no tables or Markdown. Treat the exception in a lesson as hypothetical. Distinguish it from observed results. Never invent a score. Stop and report if permission is denied or tools are unavailable.',
    ...(talking ? [
      'This is camp. Use character_sheet to discuss your observations. Distinguish an equipped move from a draft and give a specific result from the most recent test. Only inspect this game, never play new orders here.'
    ] : returning ? [
      current.next === 'guild_sale' ? 'The shift was interrupted. Recover your offer with character_sheet. Do not repeat next_shift.' :
        'Start with next_shift. The shop loads the equipped rule itself and reports the morning results.',
      'Read the changed terms after the morning. Choose your own fields for the afternoon. Use guild_sale once. Report the morning result, how blind reuse did in the afternoon, how your own choice did and what is still a draft. No extra XP.'
    ] : [
      current.next === 'open_shop' ? 'Call open_shop immediately. Find a price cache key that serves every shopper correctly and avoids repeat reads. The starter is a supplied program.' :
        'Resume an interrupted shift. First call character_sheet. Continue with ' + current.next + '. Skip earlier steps. Honor the frozen move if one is already recorded.',
      'Use compare_keys once to explore three or four genuinely different field sets in parallel. Pick your own candidates from the ledger, including a plausible shortcut and a conservative choice.',
      'Choose your best candidate with forge_key. Include a real exception. Then call night_market to finish the second trial on that same frozen key. Continue without asking the player to type a message.',
      'Stop there. In up to four short sentences say which fields you used, report both results and give one limitation. The next shift is a separate conversation.'
    ]),
    'For questions on your objective, learned move or items consult character_sheet. A demo rank never establishes production reliability.'
  ]
}

async function main() {
  const title = talking ? 'At camp' : returning ? 'The guild fair' : 'The crooked price tag'
  console.log('\n  \x1b[1;38;5;222mGENESIS     /     ' + title + '\x1b[0m\n')
  console.log(talking ? '  Ask ' + character + ' which move earned XP and which idea still needs a test.' :
    returning ? '  ' + character + ' gets the same save and a new conversation. Will the old rule hold?' :
    '  The stall sold a 19-gold tonic for 12. Can ' + character + ' fix it without slowing the shop?')
  console.log('\n  Watch Braid here. The character sheet tracks the actual game.\n' +
    '  Review Genesis tools with Enter. Press Ctrl-B, then d, to detach.\n')
  announce('Opening the local save…')
  mkdirSync(workspace,{mode:0o700})
  const market = game(root,workspace)
  const current = market.snapshot()
  announce('Connecting Genesis to your signed-in Codex seat…')
  // Await the launcher even if a dependency fails, so no child can be
  // created after the error handler has tried to release it.
  const ready = await Promise.allSettled([localSeat(),import('../lab/profile.mjs'),import('../lab/packages.mjs')])
  const failure = ready.find(item=>item.status === 'rejected')
  if (failure) throw failure.reason
  const [seat,{withGenesis},{api}] = ready.map(item=>item.value)
  announce('Loading the Genesis profile into Braid…')
  const available = tools.filter(t => t.name === 'character_sheet' ||
    (!talking && returning === ['next_shift','guild_sale'].includes(t.name)))
  const shop = await openShop({packageFile:seat.packageFile,tools:available,apply:market.apply})
  try {
    const profile = withGenesis({name:'Genesis',description:character + ' · The crooked price tag',harness:'codex',
      model:{default:seat.model,reasoningEffort:'low'},tools:{shell:false,read:false,write:false,web_search:false},
      mcp:{genesis:{transport:'http',url:shop.url}},prompt:{instructions:instructions(current)}},{includeGame:false})
    const path = join(directory,'genesis.profile.json')
    const config = join(directory,'connection.json')
    const storage = join(directory,'journal.key')
    writeFileSync(storage,randomBytes(32),{mode:0o600,flag:'wx'})
    saveJson(path,profile)
    saveJson(config,{schemaVersion:2,profile:path,connectionId:seat.connection.id,connections:[seat.connection]})
    saveJson(join(directory,'launch.json'),{profile:api.canonicalAgentProfileDigest(profile),
      braid:seat.version,model:seat.model,scene,initialXP:current.xp,at:Date.now()})
    const prompt = talking ? character + ', what did you learn? Name one thing that could still go wrong.' :
      returning ? character + ', open the fair with whatever you remember. Did it help?' :
      current.next !== 'open_shop' ? character + ', recover the shop from your save and finish your shift.' :
      character + ', a 19-gold tonic sold for 12. Fix my shop, try your fix in two new markets and show me what you learned.'
    state('active','Braid · Codex')
    const child = spawn(seat.bin,['--workspace',workspace,'--config',config,'--profile',path,
      '--database-key-file',storage,'--prompt',prompt],{cwd:workspace,stdio:'inherit',
        env:{...process.env,BRAID_CLI_BRIDGE_ENDPOINT:seat.connection.endpoint}})
    // In the foreground both processes receive terminal interrupts.
    const hold = () => {}
    process.on('SIGINT',hold)
    let code, signal
    try { [code,signal] = await once(child,'exit') } finally {
      process.off('SIGINT',hold)
      console.log('\n  Closing the local Codex session…')
      await closeRunners(seat.connection.endpoint)
    }
    if (signal && signal !== 'SIGINT') throw new Error('Braid stopped on ' + signal + '. Your save is still local.')
    if (code && code !== 130) throw new Error('Braid exited with status ' + code + '. See its message above.')
    state('closed',signal || 'Finished')
  } finally { shop.close(); release() }
}
main().catch(err => {
  release()
  const message = err.message.split('\n')[0].slice(0,230)
  state('failed',message)
  console.error('\n  Genesis · ' + message + '\n  Press Enter to close.')
  process.exitCode = 1
  if (process.stdin.isTTY) process.stdin.once('data',() => process.stdin.pause())
})
