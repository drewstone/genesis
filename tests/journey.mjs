// One end-to-end journey through the same executable shipped in the plugin.
// Every command runs in a new process and the store is isolated.
import {mkdtempSync,readFileSync,writeFileSync,linkSync,rmSync,mkdirSync,cpSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
process.umask(0o077)
const dir=mkdtempSync(join(tmpdir(),'genesis-journey-'))
const source=resolve(process.argv[2] || fileURLToPath(new URL('../plugins/genesis/skills/genesis',import.meta.url)))
const command=join(dir,'project','.agents','skills','genesis')
const save=join(dir,'private')
function run(world,args,refusal) {
  const result=spawnSync(process.execPath,[join(command,'scripts/genesis.mjs'),...args,'--json','--world',world],
    {cwd:join(dir,'project'),env:{GENESIS_HOME:save},encoding:'utf8'})
  if(refusal) {
    assert.equal(result.status,1)
    assert.match(result.stderr,refusal)
    return
  }
  assert.equal(result.status,0,result.stderr)
  return JSON.parse(result.stdout)
}
const teach=(...args)=>run('teacher',args)
const child=(...args)=>run('pupil',args)
function put(file,text){
  const path=join(dir,file)
  writeFileSync(path,text,{flag:'wx'})
  return path
}
function evidence(family,question,base,revised,expected) {
  return ['--family',family,'--input',put(family+'.txt',question),
    '--before',put(family+'.first',base),'--after',put(family+'.last',revised),
    '--expected',put(family+'.answer',expected)]
}
try {
  mkdirSync(join(dir,'project'))
  writeFileSync(join(dir,'project','package.json'),'{"type":"module"}')
  cpSync(source,command,{recursive:true})
  const mission='Make a private procedural memory.'
  teach('vow','--purpose',mission,'--objective','Get better at unit conversion.')
  assert.equal(teach('self').purpose,mission)
  teach('stash','scale','--note','One kilogram is one thousand grams.','--kind','knowledge')
  teach('equip','scale')
  teach('stash','heavy','--note','a'.repeat(250),'--kind','artifact')
  run('teacher',['equip','heavy'],/Backpack full/)
  const sourceCase=put('quest.txt','Convert 2 kg to grams')
  const q=teach('start','origin','--skill','mass','--stat','insight','--input',sourceCase,'--goal','Resolve units','--gear','apron','--chance','.8')
  assert.equal(q.carried[0].id,'scale')
  assert.equal(teach('cast','origin','hammer').mana,2)
  assert.equal(teach('cast','origin','tea').mana,3)
  run('teacher',['cast','origin','tea'],/single-use/)
  teach('finish','origin','miss','--evidence',put('grader','2000, got 2'))
  assert.equal(teach('status').hp,2)
  assert.equal(teach('self').forecast.brier,.64)
  teach('learn','units','--from','origin','--when','Convert kg to grams','--move','Multiply the quantity by 1000',
    '--unless','The quantity has already been converted','--test','Use a fraction')
  const a=evidence('recipe','Convert .7 kg to g','0.7','700','700')
  const b=evidence('cargo','Grams in 4.5 kilograms','4.5','4500','4500')
  const aliased=join(dir,'alias')
  linkSync(a.at(-1),aliased)
  run('teacher',['trial','units',...a.slice(0,7),aliased,...a.slice(8)],/separate file/)
  run('teacher',['trial','units',...a.slice(0,3),sourceCase,...a.slice(4)],/already/)
  const before=teach('status').events
  assert.equal(teach('trial','units',...a).rank,'Tested')
  run('teacher',['trial','units',...a],/already/)
  assert.equal(teach('status').events,before+1)
  assert.equal(teach('recall','mass').equipped,null)
  const promoted=teach('trial','units',...b)
  assert.equal(promoted.rank,'Transferred')
  assert.equal(promoted.hp,3)
  assert.equal(teach('equip','heavy').load,5)
  const packet=join(dir,'gift.json')
  teach('teach','units',packet)
  child('study','student-move',packet)
  assert.equal(child('self').xp,0)
  assert.equal(child('recall','mass').equipped,null)
  for(const trial of [evidence('farm','0.125 kilograms in g','0.125','125','125'),
    evidence('clinic','Convert 9.1 kg to grams','9.1','9100','9100')]) child('trial','student-move',...trial)
  assert.equal(child('recall','mass').equipped.id,'student-move')
  const regression=evidence('precision','0.002 kg in grams','2','0','2')
  assert.equal(teach('trial','units',...regression).state,'suspended')
  assert.equal(teach('recall','mass').equipped,null)
  assert.equal(child('self').evidence.length,1)
  assert.equal(teach('status').xp,2)
  const html=join(dir,'sheet.html')
  teach('sheet',html)
  const snapshot=readFileSync(html,'utf8')
  assert(!snapshot.includes(mission) && !snapshot.includes('/* PROFILE */') && snapshot.includes('data:font/woff2'))
  const experiments=join(command,'references','experiments.json')
  assert.equal(teach('scout',experiments).next.probe,'witness-then-leave')
  const plan=JSON.parse(readFileSync(experiments))
  plan.probes[2].answer='bridge'
  assert.equal(teach('scout',put('next.json',JSON.stringify(plan))).next.probe,'deliver-a-message')
  if(process.env.GENESIS_JOURNEY_SHEET) writeFileSync(process.env.GENESIS_JOURNEY_SHEET,snapshot,{flag:'wx',mode:0o600})
  console.log('Pass · forecast, gear, capacity, independent study, regression, export, next question')
} finally {
  rmSync(dir,{recursive:true,force:true})
}
