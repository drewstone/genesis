import {readFileSync,writeFileSync,lstatSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {train,restore,disjoint,recommend,judge} from './party.mjs'

process.umask(0o077)
const {positionals:[verb,file,second,third,...extra],values}=parseArgs({
  allowPositionals:true,options:{help:{type:'boolean',short:'h'}}})
const usage='genesis party train RUNS.json NEW.profile.json\n'+
  'genesis party plan PROFILE.json QUESTIONS.json\n'+
  'genesis party exam PROFILE.json QUESTIONS.json SEPARATE-RUNS.json'
if(values.help){console.log(usage);process.exit(0)}
if(!['train','plan','exam'].includes(verb)||!file||!second||Boolean(third)!==(verb==='exam')||extra.length)throw new Error(usage)
function read(path){
  const st=lstatSync(path)
  if(!st.isFile()||st.size>4*1024*1024)throw new Error('Use a small local JSON file.')
  return JSON.parse(readFileSync(path,'utf8'))
}
const {api}=await import('./packages.mjs')
const {withGenesis,materialize}=await import('./profile.mjs')
const skill='party-size'
function encode(model){
  return ['---','name: '+skill,'description: Estimate how many independent attempts to try on '+model.family+'.','---',
    '# Choose party size',
    'Read the decision using the Genesis lab party plan command. Each attempt gets the same share of total cost and the entire time allowance. Keep the best finished result. Treat every distinct historical set of a given size as equally likely.',
    'Use only for comparable independent starts with a reliable measurement and negligible selection cost. The small sample, common task and timing assumptions can change the decision. Check a fresh cohort. This planning exercise cannot launch work or authorize spending.',
    'Cohort '+JSON.stringify(model)].join('\n')
}
function load(profile) {
  const {plan,digest}=materialize(profile,'codex')
  const cards=plan.files.filter(r=>r.relPath.endsWith('/'+skill+'/SKILL.md'))
  if(cards.length!==1)throw new Error('Expected a single party size skill.')
  const text=cards[0].content
  const model=restore(JSON.parse(text.split('\n').find(s=>s.startsWith('Cohort '))?.slice(7)??'null'))
  if(encode(model)!==text)throw new Error('Unexpected party profile encoding.')
  return {model,digest}
}
const log=value=>console.log(JSON.stringify(value,null,2))
if(verb==='train'){
  if(!second.endsWith('.json'))throw new Error(usage)
  const profile=withGenesis()
  profile.resources.skills.push(api.defineInlineResource(skill,encode(train(read(file)))))
  const data=JSON.stringify(profile,null,2)+'\n'
  if(Buffer.byteLength(data)>4*1024*1024)throw new Error('Profile too large. Supply a smaller cohort.')
  const {model,digest}=load(profile)
  writeFileSync(second,data,{flag:'wx',mode:0o600})
  log({digest,family:model.family,runs:model.runs.length,commonHorizon:Math.min(...model.runs.map(r=>r.until)),
    privacy:'Stored numeric improvement curves, observed cost horizons and hashed IDs. Keep this profile private.'})
}else{
  const {model,digest}=load(read(file))
  const questions=read(second)
  if(!Array.isArray(questions)||questions.length<1||questions.length>128)throw new Error('Supply an array of 1 to 128 questions.')
  const plans=questions.map(q=>recommend(model,q))
  const exam=third?train(read(third)):null
  if(exam)disjoint(model,exam)
  const results=exam?plans.map((p,i)=>judge(p,recommend(exam,questions[i]))):plans
  log({digest,modelCalls:0,results,scope:'Distinct historical subsets overlap. Assumes simultaneous starts, no coordination cost and a reliable selector. No guarantee on a new task.'})
}
