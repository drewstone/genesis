import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import rules from '../plugins/genesis/skills/genesis/scripts/rules.js'
import seed from '../plugins/genesis/skills/genesis/scripts/seed.js'
import { shopFields, saleFields, ledgers, keyOf, score, evidence } from './market.mjs'

const skill = fileURLToPath(new URL('../plugins/genesis/skills/genesis/', import.meta.url))
const list = 'Use one or more of item,town,season,buyer separated by commas.'
const tool = (name, description, properties = {}) => ({name,description,
  inputSchema:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}})
export const tools = [
  tool('open_shop','Inspect the starting price cache. Charge a real sample order in the simulated market.'),
  tool('compare_keys','Run rival cache keys on the visible ledger. Report both accuracy and price reads.',{
    keys:{type:'array',minItems:2,maxItems:4,items:{type:'string',maxLength:64},description:'Two to four different proposals. ' + list}
  }),
  tool('forge_key','Freeze one compared key and play the first unseen market. No changes after this.',{
    key:{type:'string',description:list,maxLength:64},
    exception:{type:'string',description:'One specific change to the shop that could break your rule.',minLength:1,maxLength:320}
  }),
  tool('night_market','Run the frozen move on the second unseen market. Let the game decide what to equip.'),
  tool('next_shift','Recall the equipped move from the private save and apply it at the fair. Play once after the night market.'),
  tool('guild_sale','Choose the fields for the new guild offer. The referee will compare your choice against blind reuse. One attempt.',{
    fields:{type:'string',description:'Comma-separated fields from '+saleFields.join(', ')+'.',maxLength:64}
  }),
  tool('character_sheet','Look up your objective, progress, equipment, exception and market results.')
]

export function saveJson(target, data) {
  const temp = target + '.' + process.pid + '.tmp'
  writeFileSync(temp, JSON.stringify(data,null,2)+'\n',{mode:0o600,flag:'wx'})
  renameSync(temp,target)
}

const load = path => existsSync(path) ? JSON.parse(readFileSync(path,'utf8')) : null
const ensure = (ok, why) => { if (!ok) throw new Error(why) }

// Play the same commands available to the player. The referee supplies four
// separate evidence files. The model has no interface for declaring wins.
export function game(root, workspace) {
  const store = join(root,'save')
  const receipts = join(root,'evidence')
  const viewFile = join(root,'sheet.json')
  const proposals = join(receipts,'proposals.json')
  const binary = join(skill,'scripts/genesis.mjs')
  for (const directory of [store,receipts]) mkdirSync(directory,{recursive:true,mode:0o700})
  function cli(...args) {
    const output = execFileSync(process.execPath,[binary,...args,'--world','shop','--json'],{
      cwd:root,env:{GENESIS_HOME:store},encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:12000
    })
    return JSON.parse(output)
  }
  // Verify the real Codex materialization, then execute our trusted copy.
  // Never execute code from the model's workspace.
  function checkMount() {
    for (const f of ['SKILL.md','scripts/rules.js','scripts/genesis.mjs','scripts/store.mjs','scripts/seed.js','scripts/package.json','scripts/scout.js']) {
      const dest = join(workspace,'.codex/skills/genesis',f)
      ensure(existsSync(dest) && lstatSync(dest).isFile() && readFileSync(dest).equals(readFileSync(join(skill,f))),
        'The Genesis skill in the Braid workspace differs from the game. Reopen with a fresh profile.')
    }
  }
  function file(name, value) {
    const path = join(receipts,name+'.json')
    if (!existsSync(path)) saveJson(path,value)
    ensure(JSON.stringify(load(path)) === JSON.stringify(value),'Recorded evidence differs. Keep this run for inspection.')
    return path
  }
  // Never show a historical verdict alongside a fresh set of scores.
  // A changed game needs a new save. The CLI fingerprints the trial files.
  file('rules',{version:1,market:createHash('sha256').update(readFileSync(new URL('market.mjs',import.meta.url))).digest('hex')})
  function original(name,digest) {
    const bytes = readFileSync(join(receipts,name+'.json'))
    ensure(createHash('sha256').update(bytes).digest('hex') === digest, 'Evidence changed for ' + name + '.')
    return JSON.parse(bytes)
  }
  function trialRecord(t,leader) {
    const report = evidence(t.family,leader)
    for (const [suffix,hash,value] of [['',t.input,report.input],['-old',t.before,report.before.result],
      ['-new',t.after,report.after.result],['-posted',t.expected,report.after.expected]]) {
      ensure(JSON.stringify(original(t.family+suffix,hash)) === JSON.stringify(value),'The trial differs from the saved game.')
    }
    return {...report,verdict:t.verdict}
  }
  // Write only through the plugin CLI. For display, replay the complete
  // event stream once in this process, using the very same skill rules.
  function readSave() {
    const state = rules.fresh()
    const path = join(store,'shop.sqlite')
    if (!existsSync(path)) return state
    const st = lstatSync(path)
    ensure(st.isFile() && st.uid === process.getuid() && st.nlink === 1 && !(st.mode & 0o077),'Use a private game save.')
    const db = new DatabaseSync(path,{readOnly:true})
    try {
      db.exec('PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=5000')
      for (const row of db.prepare('SELECT version, data FROM events ORDER BY seq').iterate()) {
        ensure(row.version === 1,'This game uses a different save format.')
        rules.apply(state, JSON.parse(row.data))
      }
    } finally { db.close() }
    return state
  }
  const draftNote = result => 'Guild sale: ' + result.key + ' · ' + result.summary + '. One sample only.'
  // The chest is authoritative. A crash between stash and file export
  // regenerates the exact same receipt without giving a second attempt.
  function savedSale(item,leader) {
    if (!item) {
      ensure(!existsSync(join(receipts,'guild.json')),'A guild receipt has no matching draft. Preserve this run for review.')
      return null
    }
    const proposed = /^Guild sale: ([a-z,]+) · /.exec(item.note)?.[1]
    const after = score('guild',proposed)
    ensure(item.note === draftNote(after),'The stored guild draft differs from the game.')
    const report = {name:'guild',before:score('guild',leader),after,input:ledgers.guild}
    file('guild',report)
    return report
  }
  function snapshot() {
    const state = readSave()
    const s = rules.sheet(state,Date.now())
    const {stall,fair} = state.quests
    const card = state.cards['price-tag']
    const board = load(proposals) ?? []
    const attempts = card?.trials.length || 0
    const leader = card?.move
    const guild = savedSale(state.chest['guild-proposal'],leader)
    const next = !stall?.outcome ? 'open_shop' : !board.length ? 'compare_keys' :
      !attempts ? 'forge_key' : attempts === 1 ? 'night_market' :
      !fair?.outcome && s.cards[0].state === 'equipped' ? 'next_shift' :
      fair?.outcome === 'pass' && !guild ? 'guild_sale' : 'done'
    const trials = (card?.trials || []).map(t => trialRecord(t,leader))
    const result = {name:seed.character,level:s.level,title:s.title,xp:s.xp,hp:s.hp,pack:s.pack,card:s.cards[0],
      move:leader,exception:card?.unless,next,board,trials,
      opening:stall?.outcome ? original('stall-score',stall.evidence) : null,
      gear:stall,guild,fair:fair?.outcome ? {...evidence('fair',leader),after:original('fair-score',fair.evidence),
        used:fair.card,outcome:fair.outcome} : null}
    saveJson(viewFile,result)
    return result
  }
  function begin({pack,gear}) {
    if (!pack.items.length) {
      if (!pack.stored.length) cli('stash','ledger','--kind','artifact','--note','Compare posted prices with what each shopper paid.')
      cli('equip','ledger')
    }
    const q = gear || cli('start','stall','--stat','insight','--skill','pricing','--gear','apron',
      '--input',file('stall',ledgers.stall),'--goal','Charge the posted price with one lookup per distinct quote.').quest
    if (!q.casts.includes('hammer')) cli('cast','stall','hammer')
    const opening = score('stall','item')
    if (!q.outcome) cli('finish','stall',opening.ok ? 'pass' : 'miss','--evidence',file('stall-score',opening))
    return ['The shop caches by item alone. First lookup reads the posted price. A hit reuses the cached value.',
      [...shopFields,'posted','charged'].join(' | '),
      ...ledgers.stall.map((row,i) => [...row, opening.result.prices[i]].join(' | ')),
      'Hammer found a counterexample. ' + opening.summary + '. Get every price right within budget. Fewer reads are better.'].join('\n')
  }
  function compare({keys}) {
    ensure(Array.isArray(keys) && keys.length >= 2 && keys.length <= 4, 'Compare two to four keys.')
    const rows = keys.map(text => score('stall',text))
    ensure(new Set(rows.map(row => row.key)).size === rows.length,'Choose different field sets.')
    saveJson(proposals,rows)
    return rows.map(r => r.key + ' → ' + r.summary + (r.ok ? ' · passes' : ' · fails')).join('\n')
  }
  function trial(family, key) {
    const {before,after,input} = evidence(family,key)
    const saved = cli('trial','price-tag','--family',family,'--input',file(family,input),
      '--expected',file(family+'-posted',after.expected),'--before',file(family+'-old',before.result),
      '--after',file(family+'-new',after.result))
    return family + ' | starter ' + before.summary + ' | frozen key ' + after.summary + ' | ' + saved.verdict + ', ' + saved.rank
  }
  function forge({key,exception}, s) {
    const move = keyOf(key)
    ensure(s.board.some(r => r.key === move), 'Choose one of the compared keys.')
    ensure(typeof exception === 'string' && exception.trim() && exception.length <= 320 && !/\p{C}/u.test(exception),
      'Name a single-line exception in 320 characters or fewer.')
    if (!s.move) cli('learn','price-tag','--from','stall','--when','Cache the shop’s standard posted prices.',
      '--move',move,'--unless',exception,'--test','Change towns, seasons and shoppers. Check overcharges and missed reuse.')
    else ensure(move === s.move,'The key is already frozen.')
    return trial('caravan',move)
  }
  function reopen() {
    // A fresh CLI process selects the actual card. Nothing in the tool input
    // can supply a preferred key or a previous answer.
    const learned = cli('recall','pricing').equipped
    ensure(learned,'No qualified move for the next shift.')
    const {after,before,input} = evidence('fair',learned.move)
    const q = readSave().quests.fair || cli('start','fair','--skill','pricing','--gear','apron',
      '--input',file('fair',input),'--goal','Serve the fair using a recovered skill.').quest
    ensure(q.card === learned.id,'The saved move changed before use.')
    if (!q.outcome) cli('finish','fair',after.ok?'pass':'miss','--evidence',file('fair-score',after))
    return 'Recalled ' + learned.id + ' (' + learned.move + '). Fair | starter ' + before.summary + ' | recalled ' + after.summary +
      '. Exception to check: ' + learned.unless + '. A field use awards no extra XP.\n' + offer
  }
  const offer = 'Surprise! The guild now gives members a special price on some goods. ' +
    'New orders have item, town, season, buyer (name), tier (visitor or member). You get seven reads. ' +
    'Decide what to keep or change. The test orders are still hidden.'
  function sale(args,current) {
    const chosen = keyOf(args.fields,saleFields)
    const before = score('guild',current.move)
    const after = score('guild',chosen)
    cli('stash','guild-proposal','--kind','idea','--note',draftNote(after))
    return 'Blind reuse ' + before.summary + '. Your fields (' + chosen + ') ' + after.summary +
      (after.ok ? ' · passed.' : ' · missed.') + ' Filed as a draft in the chest. One test, no XP or change to the standard rule.'
  }
  function apply(name,args) {
    checkMount()
    let current = snapshot()
    if (name === 'character_sheet') return JSON.stringify({identity:cli('self'),...current,
      offer:current.next === 'guild_sale' ? offer : undefined})
    ensure(current.next === name || (name === 'compare_keys' && current.next === 'forge_key' && !current.move),
      'That action is unavailable. Current step: ' + current.next + '.')
    let message
    switch(name) {
      case 'open_shop': message = begin(current); break
      case 'compare_keys': message = compare(args); break
      case 'forge_key': message = forge(args,current); break
      case 'night_market': message = trial('night',current.move); break
      case 'next_shift': message = reopen(); break
      case 'guild_sale': message = sale(args,current); break
      default: throw new Error('Unknown shop action.')
    }
    current = snapshot()
    return message + '\nLevel ' + current.level + ' · ' + current.xp + ' XP · ' + current.hp +
      '/3 HP · pack ' + current.pack.load + '/' + current.pack.capacity + ' · ' +
      (current.card?.state || 'no move') + ' · next ' + current.next
  }
  return {snapshot,apply}
}
