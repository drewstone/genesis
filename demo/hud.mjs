import seed from '../plugins/genesis/skills/genesis/scripts/seed.js'
import { readFileSync, watch, existsSync } from 'node:fs'
import { dirname,join } from 'node:path'
const [directory,scene] = process.argv.slice(2)
const root = dirname(directory)
const load = f => existsSync(f) ? JSON.parse(readFileSync(f,'utf8')) : null
const out = process.stdout
const esc = '\x1b['
const ink = (n,s) => esc+'38;5;'+n+'m'+s+esc+'0m'
const jade = s => ink(115,s), gold = s => ink(222,s), dim = s => ink(246,s)
const blue = s => ink(117,s), red = s => ink(210,s), white = s => ink(255,s)
const label = s => gold(s.toUpperCase())
const marks = (n,icon,color) => color((icon+' ').repeat(n)) + dim('· '.repeat(3-n))
const actions = {open_shop:'Inspect the stall',compare_keys:'Try rival keys',forge_key:'Pick one key',night_market:'Play the night market',
  next_shift:'Return at the fair',guild_sale:'Choose a rule for members',done:'Shift complete'}
const sprite = [
  '   ▄█  ▄█ ',
  '  ▀██▄█▀  ',
  '  ▄████▄  ',
  '  █ ▀█ ▀█ ',
  '  ▀████▀  '
]
function draw() {
  const session = load(join(directory,'session.json'))
  if (['closed','failed'].includes(session?.phase)) process.exit(0)
  const s = load(join(root,'sheet.json')) || {name:seed.character,title:'Seedling',xp:0,level:1,hp:3,pack:{capacity:4,load:0},board:[],trials:[],next:'open_shop'}
  const height = out.rows || 36, width = (out.columns || 42)-4
  const camping = scene === 'camp'
  const fair = scene === 'fair' || (camping && !!s.fair)
  const mana = fair ? 3 : s.gear?.mana ?? 3
  const bars = 'HP '+marks(s.hp,'♥',red)+'  MP '+marks(mana,'◆',blue)
  const kit = 'Pack '+s.pack.load+'/'+s.pack.capacity+(s.gear?'   Smith’s apron':'   At camp')
  const title = s.name+'   Lv '+s.level+'   '+s.xp+' XP'
  const done = s.next === 'done' || (!fair && ['next_shift','guild_sale'].includes(s.next))
  const key = s.move?.replaceAll(',', ' + ')
  const next = session?.phase !== 'active' ? 'Connecting to Codex…' : camping ? 'Ask about my last shift' : fair && s.guild ? 'Draft saved in the chest' :
    done ? (s.card?.state === 'equipped' ? 'Move equipped' : 'Keep practicing') : actions[s.next]
  const lines = []
  const add = (...args) => lines.push(...args)
  const rule = dim('─'.repeat(Math.max(1,width)))
  const summary = (name,r) => (r.after.ok ? jade('✓ ') : red('× '))+name.padEnd(13)+
      dim(String(r.before.correct)+'/'+r.before.total+' → ')+white(r.after.correct+'/'+r.after.total)+
      (r.after.reads > r.after.budget ? red('  '+r.after.reads+'/'+r.after.budget+' reads') :
        r.verdict==='win' ? gold('  +1 XP') : (r.outcome ? jade('  recall') : dim('  0 XP')))
  if (height < 18 || width < 30) {
    add(label('Genesis')+'  '+white(title)+'    '+bars+'  '+dim(kit))
    add(gold(next)+(key ? '   '+jade(key) : '  Tonic 12g / posted 19g'))
    const trials = [...s.trials,s.fair,s.guild].filter(Boolean).reverse()
    if (trials.length) add(trials.slice(0,2).map(t=>summary(t.name,t)).join('   '))
    if(fair && s.guild) add(white('Guild draft   ')+jade(s.guild.after.key))
    else if(s.board.length) add([...s.board].sort((a,b)=>Number(b.ok)-Number(a.ok)).map(r =>
      (r.ok?jade:dim)(r.key+' '+r.correct+'/'+r.total+' · '+r.reads+'r')).join('   '))
  } else {
    add(label('G E N E S I S') + '   ' + dim(camping?'AT CAMP':fair?'02  /  THE FAIR':'01  /  THE SHOP'))
    if (height >= 34 && width >= 35) {
      add('',...sprite.map((row,i)=>(i<2?jade:gold)(row)+'  '+[
        white(s.name)+'   '+gold('Lv '+s.level),jade(s.title)+'  ·  '+s.xp+' XP',bars,dim(kit),
        fair?dim('Ledger  ·  New shift'):s.gear?dim('Ledger  ·  Hammer'):dim('Waiting for an order')][i]))
    } else add(white(title)+'  '+jade(s.title),bars,dim(kit))
    if (fair) {
      add(rule,label('A new conversation'),dim('Same save  ·  no earlier chat'),jade(key),'',label('Morning  /  Recall'))
      add(s.fair ? summary('Fair',s.fair) : dim('Can the saved rule travel?'))
      if (s.fair) add('',label('Afternoon  /  A surprise'),white('Guild members now pay less.'))
      if (s.guild) {
        add('',white('Fields'.padEnd(18)+'Right    Reads'))
        for (const [who,r] of [['Reuse',s.guild.before],['New proposal',s.guild.after]]) {
          add((r.ok ? jade : red)(who.padEnd(18)+(r.correct+'/'+r.total).padEnd(9)+r.reads+'/'+r.budget))
        }
        add('',white('Proposed fields'),jade(s.guild.after.key))
      }
    } else {
      add(rule,label('The crooked price tag'))
      add(red('12g charged')+dim('  /  ')+jade('19g posted'))
      if (height >= 27) add(s.opening?dim('Starter   ' + s.opening.summary):dim('One tonic. Two different towns.'))
      add('',white('Cache fields'.padEnd(23)+'Right  Reads'))
      if (!s.board.length) add(s.opening ? dim('Compare the fields buyers share.') : dim('Waiting for rival ideas…'))
      for (const r of s.board) {
        const key = r.key === 'item,town,season,buyer' ? 'all four fields' : r.key
        add((r.ok?jade:dim)((r.key===s.move?'› ':'  ')+key.padEnd(21)+(r.correct+'/'+r.total).padEnd(7))+
          (r.reads>r.budget?red:white)(r.reads+'/'+r.budget))
      }
      if (height >= 30) add('')
      add(label('New orders'))
      for (const [i,name] of ['Caravan','Night market','Fair'].entries()) {
        const result = [...s.trials,s.fair][i]
        add(result ? summary(name,result) : dim('· '+name.padEnd(14)+(i===2?'next shift':'unplayed')))
      }
    }
    if (height >= 30) add('')
    if (height >= 25) add(rule)
    add(white('Insight')+dim('  ›  ')+white('Pricing')+dim('  ›  ')+(s.card?jade(s.card.rank):dim('Seed')))
    if (key) add(jade(key))
    else if (height >= 27) add(dim('No price rule equipped yet.'))
    add('',gold('◆  '+next))
    if (height >= 29) {
      if (s.guild && fair) add(dim('One trial. No promotion or XP.'))
      else if (s.fair) add(dim('From the save, without chat history.'))
      else if (s.next === 'next_shift') add(dim('Next  ·  genesis demo --next'))
      else if (!done) add(dim('Each win earns one XP.'))
      else add(dim('Ask '+s.name+' what broke.'))
    }
  }
  const footer = done ? 'Talk in Braid  ·  Ctrl-B d  detach' : 'Enter  allow  ·  Ctrl-B d  detach'
  while(lines.length<height-2 && width>28) add('')
  add(dim(footer))
  const fit = line => {
    let length = 0
    return (line.match(/\x1b\[[0-9;]*m|./gu)||[]).filter(c=>c.startsWith('\x1b') || ++length <= width+2).join('')+esc+'0m'
  }
  const content = lines.length > height ? [...lines.slice(0,height-2),gold(next),dim(footer)] : lines
  out.write(esc+'?25l'+esc+'H'+content.map(line=>esc+'2K  '+fit(line)).join('\r\n')+esc+'J')
}
out.on('resize',draw)
for (const dir of [root,directory]) watch(dir,(_,name)=>{if (['session.json','sheet.json'].includes(name)) draw()})
draw()
