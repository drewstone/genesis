import {createHash} from 'node:crypto'
import {join,dirname,resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import {lines,features} from '../offline/ingest.mjs'
import {checkTrees,scriptOf,ruleId} from '../offline/guard.mjs'
import {missingScriptLog} from '../offline/evidence.mjs'

export const hash=s=>createHash('sha256').update(s).digest('hex')
const id=/^[a-f0-9]{40}$/

// This identifier is independent of the machine, mode, attempt and outcome.
export function task(job){
  const script=scriptOf(job?.command)
  const revision=job?.tested_sha
  if(!script||typeof revision!=='string'||!id.test(revision))return
  let project
  try{project=features(job).project}catch{return}
  const rule=ruleId(project,script)
  return {caseId:hash(rule+'\0'+revision),rule,project,script,revision}
}

// Collect observations, including unknowns. A failed attempt with no matching
// log must not be replaced by its successful retry.
export async function* observations(receipts){
  const logs=join(dirname(receipts),'sandbox-logs')
  for await(const r of lines(receipts)){
    if(r?.host!=='sandbox'||!r.job_id||r.timed_out||r.trigger==='test_override'||
       String(r.refused_because).startsWith('test override')||!Number.isInteger(r.exit)||
       !/^sandbox-[a-f0-9]{32}$/.test(r.gate_id)||!Number.isFinite(Date.parse(r.at)))continue
    const t=task(r)
    if(!t)continue
    const observed=r.exit===0?'present':
      r.exit===127&&missingScriptLog(logs,r.gate_id,t.script)?'absent':'unknown'
    const duration=Number.isSafeInteger(r.ran_s)&&r.ran_s>0?r.ran_s:null
    yield {...t,at:Date.parse(r.at),gate:r.gate_id,observed,duration}
  }
}

// The user maps repository identifiers to local checkouts explicitly. No
// path or program in an imported receipt is ever used as a checkout root.
export async function collect(receipts,repos,output){
  const roots=new Map()
  for(const [repo,dir]of Object.entries(repos)){
    const {project}=features({repo,mode:'light',command:'git'})
    if(typeof dir!=='string'||!dir||roots.has(project))throw new Error('Invalid checkout map.')
    roots.set(project,resolve(dir))
  }
  const rows=[]
  for await(const r of observations(receipts))rows.push(r)
  for(const [project,root]of roots){
    const batch=rows.filter(r=>r.project===project)
    const answers=await checkTrees(root,batch)
    batch.forEach((r,i)=>r.predicted=answers[i])
  }
  const reduced=rows.map(({script,revision,...r})=>({...r,predicted:r.predicted??'unknown'}))
  writeFileSync(output,reduced.map(r=>JSON.stringify(r)+'\n').join(''),{flag:'wx',mode:0o600})
  return {observations:rows.length,projects:new Set(rows.map(r=>r.project)).size,readable:rows.filter(r=>r.predicted&&r.predicted!=='unknown').length}
}
