import {readFileSync,writeFileSync,lstatSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {stack,api,versions} from './packages.mjs'
import {withGenesis,materialize} from './profile.mjs'
import {methods,search,decode,describeEpisode,report} from './season-search.mjs'

process.umask(0o077)
const {positionals:[command,path,...extra],values}=parseArgs({allowPositionals:true,
  options:{seed:{type:'string'},receipt:{type:'string'},help:{type:'boolean',short:'h'}}})
const usage='genesis season train NEW.profile.json [--seed 431]\ngenesis season exam PROFILE.json\ngenesis season verify PROFILE.json --receipt TRAIN.json'
if(values.help){console.log(usage);process.exit(0)}
const seed=Number(values.seed??431)
if(!path?.endsWith('.json') || extra.length || !['train','exam','verify'].includes(command) ||
   ((command==='verify')!==Boolean(values.receipt)) ||
   !Number.isSafeInteger(seed) || seed<1 || seed>100000 || (command!=='train'&&values.seed!==undefined))throw new Error(usage)

const world=await stack('agent-eval/world')
const scenario=world.launchQuarterScenario
const skill='season-policy'
const digest=api.canonicalCandidateDigest
const rules=digest({scenario,versions,algorithm:readFileSync(new URL('./season-search.mjs',import.meta.url),'utf8')})
function encode(assessment){
  return ['---','name: '+skill,'description: Compare evidence policies in a simulated product launch quarter.','---',
    '# Launch simulation',
    'Use only in the Agent Eval launch quarter simulator. Three search methods supplied these experimental policies. They have no authority to set real budgets or make external decisions.',
    'Read the chosen settings as parameters to the simulator’s evidencePolicy. Adjust only using visible observations, approved rates and notes. Check the separate evaluation before any claim of transfer.',
    'Experiment '+JSON.stringify(assessment)].join('\n')
}
function read(profile){
  const {plan,digest:profileDigest}=materialize(profile,'codex')
  const cards=plan.files.filter(r=>r.relPath.endsWith('/'+skill+'/SKILL.md'))
  if(cards.length!==1)throw new Error('Expected one simulation policy.')
  const text=cards[0].content
  const a=JSON.parse(text.split('\n').find(r=>r.startsWith('Experiment '))?.slice(11)??'null')
  if(a?.format!=='genesis-season/1'||a.rules!==rules||!Number.isSafeInteger(a.seed)||
      a.seed<1||a.seed>100000||encode(a)!==text)throw new Error('Incompatible season policy.')
  return {profileDigest,seed:a.seed,trainingDigest:a.trainingDigest,
    policies:Object.fromEntries(methods.map(k=>[k,decode(a.policies[k])]))}
}
const log=value=>console.log(JSON.stringify(value,null,2))
async function episode(s,seed,agent){
  return describeEpisode(await world.runWorldEpisode({scenario:s,seed,agent}))
}
function readLocal(path){
  const st=lstatSync(path)
  if(!st.isFile()||st.size>1024*1024)throw new Error('Use a small local profile or training receipt.')
  return JSON.parse(readFileSync(path,'utf8'))
}
if(command==='train'||command==='verify'){
  const saved=command==='verify'?read(readLocal(path)):null
  const receipt=saved?readLocal(values.receipt):null
  const trainingSeed=saved?.seed??seed
  const attempts=[]
  const run=(policy,shock)=>episode(scenario,shock,world.evidencePolicy(policy))
  for(const method of methods)attempts.push(await search(method,trainingSeed,run))
  const policies=Object.fromEntries(attempts.map(r=>[r.method,r.policy]))
  const assessment={format:'genesis-season/1',rules,seed:trainingSeed,policies,trainingDigest:digest(attempts)}
  const profile=withGenesis()
  profile.resources.skills.push(api.defineInlineResource(skill,encode(assessment)))
  const summary=read(profile)
  const training={...summary,rules,versions,attempts,modelCalls:0}
  if(saved){
    if(digest(saved)!==digest(summary)||digest(receipt)!==digest(training))
      throw new Error('The saved profile or training receipt differs from an independent replay.')
    log({...summary,replayed:attempts.reduce((n,r)=>n+r.episodes,0),rules,versions,verified:true})
  }else{
    writeFileSync(path,JSON.stringify(profile,null,2)+'\n',{mode:0o600,flag:'wx'})
    log(training)
  }
}else{
  const info=read(readLocal(path))
  const changed=structuredClone(scenario)
  changed.id='launch-quarter-shifted'
  const markets=changed.key.levers
  for(const [a,b] of [['content','paid_social'],['community','paid_search']])
    [markets[a].yield,markets[b].yield]=[markets[b].yield,markets[a].yield]
  const seeds=Array.from({length:48},(_,i)=>5_200_000+i)
  const actors={patient:world.patientPolicy,none:world.doNothingPolicy,hold:world.setAndHoldPolicy,impulsive:world.impulsivePolicy,
    ...Object.fromEntries(methods.map(m=>[m,world.evidencePolicy(info.policies[m])]))}
  const comparisons=[]
  for(const s of [scenario,changed]){
    const scores={},controls={}
    for(const [name,actor] of Object.entries(actors)){
      const rows=[]
      const check=name==='patient'||methods.includes(name)
      let actionChanges=0,valueChanges=0
      for(const shock of seeds){
        const r=await episode(s,shock,actor)
        rows.push(r)
        if(check) {
          const ablated=await episode(s,shock,session=>actor({...session,notes:{}}))
          actionChanges+=Number(r.actions!==ablated.actions)
          valueChanges+=Number(r.value!==ablated.value)
        }
      }
      if(check)controls[name]={actionChanges,valueChanges}
      scores[name]=rows
    }
    comparisons.push({market:s.id,marketDigest:digest(s),controls,
      scores:Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,report(v,scores.patient)]))})
  }
  log({...info,rules,versions,seeds,comparisons,modelCalls:0,scope:'Paired simulator outcomes. Use season verify separately to replay training. The six settings constrain the search. No deployment.'})
}
