import { mkdirSync, readFileSync, writeFileSync, existsSync, lstatSync, linkSync, unlinkSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { randomUUID } from 'node:crypto'
import { api, runtime, campaign, experiment, versions } from './packages.mjs'
import { withGenesis, materialize } from './profile.mjs'
import { priorSearch, readMoves } from './memory.mjs'

const digest = value => api.canonicalCandidateDigest(value)
// Publish entire files, or accept byte-identical recovery after interruption.
// The private directory is trusted. Receipts are verifiable records, not signatures.
function save(path,value) {
  const content=JSON.stringify(value,null,2)+'\n'
  const tmp=path+'.'+randomUUID()
  writeFileSync(tmp,content,{flag:'wx',mode:0o600})
  try { linkSync(tmp,path) }
  catch(e) {
    if(e.code!=='EEXIST') throw e
    if(!lstatSync(path).isFile() || readFileSync(path,'utf8')!==content)
      throw new Error('Conflicting local artifact at '+path+'. Preserve the evidence and investigate.')
  } finally {unlinkSync(tmp)}
}
function directory(path) {
  mkdirSync(path,{recursive:true,mode:0o700})
  const st=lstatSync(path)
  if (!st.isDirectory() || st.uid!==process.getuid() || st.mode&0o077) throw new Error('Use a private lab directory.')
}
function units(domain) {
  const labels = new Map()
  const parts = {}
  for(const part of ['train','selection','final','student']) {
    if(!Array.isArray(domain[part]) || !domain[part].length) throw new Error('Missing cases in '+part)
    parts[part]=domain[part].map(({unit,observations,key})=>{
      if (observations===undefined || key===undefined) throw new Error('Each scored unit needs observations and a key.')
      if(unit!==undefined && (typeof unit!=='string' || !unit.trim())) throw new Error('Use a stable unit ID.')
      const id='u'+digest(unit===undefined ? {observations} : {unit}).slice(7,39)
      if(labels.has(id)) throw new Error('Repeated case across or within partitions.')
      labels.set(id,structuredClone(key))
      return {id,kind:domain.name,observations:structuredClone(observations)}
    })
  }
  return {labels,parts}
}
function packet(profile,name) {
  const card = profile.resources.skills.filter(s=>s.name===name)
  if(card.length!==1 || card[0].kind!=='inline') throw new Error('Expected one inline card.')
  return card[0].content
}

// The adapter is trusted host code. The proposer gets this allowlisted
// projection only, never the full runtime context, answer key or ledger.
function projection(scope,ctx,train) {
  if(scope==='none') return {}
  const id=ctx.parents?.[0]?.nodeId
  const scores = id ? ctx.train?.unitScores(id) || [] : []
  const average = scores.length ? scores.reduce((sum,row)=>sum+row.mean,0)/scores.length : null
  if(scope==='score') return {average}
  const observations = new Map(train.map(t=>[t.id,t.observations]))
  return {average, examples:scores.map(t=>({observation:structuredClone(observations.get(t.unitId)),score:t.mean}))}
}

// Same evaluator for every method. The host below supports deterministic
// in-process agents only. Never wrap a paid model or tool in this lane.
export async function runExpedition(domain, {home,search,feedback,steps=4,base,memory}) {
  const {name}=domain
  if (!['local','wide','adaptive'].includes(search) || !['full','score','none'].includes(feedback) ||
      !Number.isSafeInteger(steps) || steps<1 || steps>32) throw new Error('Check search, feedback and step count.')
  directory(home)
  if(memory!==undefined && (search!=='adaptive'||feedback==='none'))
    throw new Error('Use memory with a scored adaptive search.')
  const profile = withGenesis(base,{includeGame:false})
  profile.resources.skills.push(api.defineInlineResource(name,domain.seed))
  const scored=feedback!=='none'
  const {labels,parts}=scored ? units(domain) : {}
  const prior=memory!==undefined?priorSearch(home,memory,parts):null
  const evaluatorDigest=scored ? digest({domain:domain.revision, identity:domain.identity,
    grade:String(domain.grade),labels:Array.from(labels.entries())}) : null
  // Separate the grading rule (stable across samples) from the evidence
  // identity (binds all labels and inputs for this particular draw).
  const rule=digest({name,revision:domain.revision,grade:String(domain.grade),population:domain.population})
  const executionRef=digest({host:'genesis-3', versions, identity:domain.identity,
    prior:prior?.receipt.receiptDigest??null,
    memory:readFileSync(new URL('memory.mjs',import.meta.url),'utf8'),
    execute:String(domain.execute),draft:String(domain.draft), validate:String(domain.validate),
    runner:readFileSync(new URL('expedition.mjs',import.meta.url),'utf8'), search,feedback,steps})
  const requestId = 'exp-'+digest({executionRef,evaluatorDigest,parts:parts??null,profile:api.canonicalAgentProfileDigest(profile),
    effect:domain.minimumEffect,minimumLift:domain.minimumLift??0,population:domain.population}).slice(7,39)
  const runDir=join(home,requestId)
  directory(runDir)
  const receiptPath=join(runDir,'receipt.json')
  const reopened=existsSync(receiptPath)
  if (reopened && !lstatSync(receiptPath).isFile()) throw new Error('Unexpected receipt path.')
  const proposed=new Set([domain.seed])
  const propose = (parent,operator,info) => {
    const surface=domain.draft({parent,operator,used:[...proposed],feedback:info})
    domain.validate(surface)
    proposed.add(surface)
    return {surface, label:operator+' '+digest(surface).slice(7,15),
      rationale:operator==='draft'?'Try a complete alternative.':'Change a neighboring decision.'}
  }
  if (feedback==='none') {
    for(let i=0;i<steps;i++) propose(domain.seed,search==='wide'?'draft':'improve',{})
    const record={requestId,decision:'unscored',reason:'Waiting for a check or preference.',search,feedback,
      observations:domain.condition, proposals:[...proposed].slice(1), cells:0, lift:null, student:null }
    save(receiptPath,record)
    return {...record,reopened}
  }
  const getScore = (output,key) => {
    const v = domain.grade(output,key)
    if(typeof v!=='number' || !Number.isFinite(v) || v<0 || v>1) throw new Error('No valid score. Stop before promotion.')
    return v
  }
  const observed = new Map()
  const proposer = {kind:'genesis-'+search+'-'+feedback,
    async propose(ctx) {
      // Eval may resume a partially completed search. Recover previous moves
      // from the trusted training-side journal, never from final outputs.
      const key=join(runDir,'draft-'+ctx.generation+'.json')
      for(let i=0;i<ctx.generation;i++) {
        const earlier=join(runDir,'draft-'+i+'.json')
        if(existsSync(earlier)) proposed.add(JSON.parse(readFileSync(earlier)).surface)
      }
      const info=projection(feedback,ctx,parts.train)
      const previous=prior ? readMoves(ctx.summary,prior.receipt.summary.searchId) : []
      const jump=previous.length>=3 && previous.every(x=>x.delta<=0) && ctx.generation===0
      const next=propose(ctx.currentSurface,jump?'draft':ctx.operator,info)
      if(jump) next.rationale='Try two linked changes after a previous search had no positive paired training deltas.'
      const row={...next,operator:ctx.operator,jump,previous,origin:digest(ctx.currentSurface),
        seen:info.examples?.length ?? 0, mean:info.average ?? null}
      if(!existsSync(key)) save(key,row)
      else if(digest(row)!==digest(JSON.parse(readFileSync(key)))) throw new Error('Draft history differs. Start a clean study with fresh cases.')
      return [next]
    }}
  const agent=async(candidate,scenario)=>{
    // A card must survive native profile materialization and be read from
    // the resulting plan. A declared resource alone is insufficient.
    const move=packet(candidate,name)
    if(!observed.has(move)){
      const {plan,digest:profileId}=materialize(candidate,'codex')
      const lowered=plan.files.find(f=>f.relPath.endsWith('/'+name+'/SKILL.md'))
      if(!lowered || lowered.content!==move) throw new Error('Materialized move differs from the measured move.')
      observed.set(move,{profileId,skillPath:lowered.relPath,content:lowered.content})
    }
    return domain.execute(observed.get(move).content,structuredClone(scenario.observations))
  }
  const judge = {name:'objective', judgeVersion:rule,
    dimensions:[{key:'quality',description:'Successful actions in the episode'}],
    score({artifact,scenario}) {
      const composite=getScore(artifact,labels.get(scenario.id))
      return {dimensions:{quality:composite},composite,notes:''}
    }}
  const started=performance.now()
  const result=await runtime.improve(profile,{
    surface:'skills',skills:{resourceName:name},executionRef,minimumLift:domain.minimumLift??0,
    subject:name+'-'+api.canonicalAgentProfileDigest(profile).slice(7,31),
    method:runtime.searchMethod({proposer,maxExpansions:steps,
      ...(prior?{memory:prior.options}:{}),
      policy:search==='wide'?campaign.aide({drafts:Math.min(3,steps)}):campaign.incumbent(),
      allocation:campaign.uniform(),lanes:[runtime.dedicatedLane({capacity:2,cellUsd:0})]}),
    claim:{use:'comparison',population:{id:domain.namespace,description:domain.population},
      samplingFrame:domain.population, independentUnit:'id',generalization:'new-units',minimumEffect:domain.minimumEffect},
    finalEvidence:{ledger:experiment.openFinalEvidenceLedger({path:join(home,'final.jsonl')}),requestId,evaluatorDigest},
    trainScenarios:parts.train,selectionScenarios:parts.selection,testScenarios:parts.final,
    judges:[judge],agent,runDir,costCeiling:0,expectUsage:'off'
  })
  // Re-enter the native search even on resume, then independently replay
  // the ledger. Never accept a decision simply because a receipt exists.
  const replay=campaign.verifySearchHistoryArtifact(result.searchHistory,{read(path){
    if(!resolve(path).startsWith(resolve(runDir)+sep)) throw new Error('Unexpected ledger location.')
    return readFileSync(path,'utf8')
  }})
  if(campaign.verifySearchClaim(replay)?.status!=='verified' || replay.closed.claim.decision!==result.claim.decision)
    throw new Error('The replay did not verify this claim.')
  const leader=packet(result.candidate.profile,name)
  domain.validate(leader)
  const accepted=result.decision==='ship' && result.claim.decision==='ship' &&
    result.liftInterval?.low > (domain.minimumLift??0)
  const move=accepted ? leader : domain.seed
  // Reconstruct a fresh student without the teacher's memory, scores or
  // search directory. Only the accepted lesson crosses this boundary.
  const studentProfile = withGenesis(undefined,{includeGame:false})
  studentProfile.resources.skills.push(api.defineInlineResource(name,move))
  observed.clear()
  const student=[]
  for(const episode of parts.student) {
    const key=labels.get(episode.id)
    const before=getScore(await agent(profile,episode),key)
    const after=getScore(await agent(studentProfile,episode),key)
    student.push({id:episode.id,before,after})
  }
  const mean=k=>student.reduce((total,item)=>total+item[k],0)/student.length
  const archive=[...Array(steps).keys()].map(i=>join(runDir,'draft-'+i+'.json'))
    .filter(existsSync).map(p=>JSON.parse(readFileSync(p,'utf8')))
  const selected=domain.validate(leader)
  const record={requestId,search,feedback,observations:domain.condition,decision:result.decision,reason:result.reason,
    claim:result.claim.decision,selected, candidateDigest:api.canonicalAgentProfileDigest(result.candidate.profile),
    evaluatorDigest,executionRef,versions,minimumLift:domain.minimumLift??0,minimumEffect:domain.minimumEffect,
    verifiedClaim:true,usedByStudent:accepted?'lesson':'baseline',deployedToSimulation:domain.validate(move),
    ledger:result.searchHistory.summary, trainingCases:parts.train.length, selectionCases:parts.selection.length,
    reservedFinalCases:parts.final.length, lift:result.lift??null,interval:result.liftInterval??null,
    priorRequest:memory??null,previousTrain:archive[0]?.previous??[],
    proposals:archive.map(a=>({operator:a.operator,jump:a.jump,build:domain.validate(a.surface),seen:a.seen,mean:a.mean})),
    student:{n:student.length,before:mean('before'),after:mean('after')},
    modelCalls:0}
  save(join(runDir,'history.json'),result.searchHistory)
  if (accepted) save(join(runDir,'lesson.json'),{format:'genesis-resource/1',name,move,from:record.candidateDigest})
  else if (existsSync(join(runDir,'lesson.json'))) throw new Error('A held build must not supply a lesson.')
  save(join(runDir,'student.json'),student)
  save(receiptPath,record)
  return {...record,reopened,wallMs:Math.round(performance.now()-started)}
}
