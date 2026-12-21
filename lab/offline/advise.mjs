import {readFileSync,realpathSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {features} from './ingest.mjs'
import {forecastCheck} from './predict.mjs'
import {validate} from './validate.mjs'
import {scriptOf,ruleId,checkTrees} from './guard.mjs'

export async function advise(policy,jobs,checkout){
  validate(policy)
  if(!Array.isArray(jobs)||jobs.length<1||jobs.length>128)
    throw new Error('Expected a local policy and an array of 1 to 128 proposed checks.')
  const inputs=jobs.map(features)
  const requests=jobs.map((job,i)=>{
    const input=inputs[i]
    const script=scriptOf(job.command)
    const evidence=script?policy.guards[ruleId(input.project,script)]:0
    return {revision:job.tested_sha,script:evidence?script:null}
  })
  const known=requests.filter(x=>x.script)
  const states=await checkTrees(checkout,known)
  let cursor=0
  const decisions=inputs.map((input,i)=>{
    const status=requests[i].script?states[cursor++]:'no-rule'
    const scope=policy.scopes[input.scope]||0
    const result={index:i,priorChecks:scope,script:status}
    if(status==='absent')return {...result,advice:'The script is absent from this Git tree. Verify the path and revision before queuing.',forecast:null}
    if(scope<12)return {...result,advice:'Insufficient history for this project and install mode.',forecast:null}
    const p=forecastCheck(policy.model,input)
    return {...result,forecast:{exit1or2Given012:+p.risk.toFixed(3),medianRunSeconds:Math.round(p.typical)}}
  })
  return {trainedBefore:policy.until,decisions,
    scope:'Estimates cover completed exits 0, 1 or 2. They exclude timeouts and queue time. No check was executed, reordered or skipped.'}
}

async function main(){
  const [file,checkout,...extra]=process.argv.slice(2)
  if(!file||extra.length)throw new Error('Use node advise.mjs PROPOSALS.json [ABSOLUTE_REPOSITORY_ROOT]')
  let policy,jobs
  try {
    policy=JSON.parse(readFileSync(new URL('./policy.json',import.meta.url),'utf8'))
    jobs=JSON.parse(readFileSync(file,'utf8'))
  }catch{throw new Error('Unable to read the local policy or proposals as JSON.')}
  console.log(JSON.stringify(await advise(policy,jobs,checkout),null,2))
}
if(process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
  try {await main()} catch(error){console.error(error.message);process.exitCode=1}
}
