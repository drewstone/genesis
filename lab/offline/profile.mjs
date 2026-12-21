import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {dirname, join, resolve, sep} from 'node:path'
import {api,mounts} from '../packages.mjs'
import {validate} from './validate.mjs'

const skill='check-forecast'
const sources=['advise.mjs','guard.mjs','predict.mjs','ingest.mjs','validate.mjs','policy.json']
const file=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8')

export function attach(policy,parent={name:'genesis-work'}){
  validate(policy)
  const base=api.agentProfileSchema.parse(parent)
  const r=base.resources||{}, skills=r.skills||[], files=r.files||[]
  if(skills.some(s=>s.name===skill)||files.some(f=>f.path.includes('/skills/'+skill+'/')))
    throw new Error('That profile already has the check forecasting skill.')
  const assets=sources.map(name=>{
    const body=name==='policy.json'?JSON.stringify(policy):file(name)
    const id=skill+'/'+name
    return {path:'.agents/skills/'+id,resource:api.defineInlineResource(id,body)}
  })
  // Preserve the harness defaults and all existing prompts and capabilities.
  return api.agentProfileSchema.parse({...base,resources:{...r,
    skills:[...skills,api.defineInlineResource(skill,file('SKILL.md'))],
    files:[...files,...assets]}})
}

export function inspect(profile,harness){
  if(!['codex','claude-code','opencode'].includes(harness))throw new Error('Use codex, claude-code or opencode.')
  const p=api.agentProfileSchema.parse(profile)
  const plan=mounts.materializeProfile(p,harness,mounts.HARNESS_LAUNCH_MATERIALIZE_OPTIONS[harness])
  if(plan.unsupported.length)throw new Error('Unsupported resource in the selected harness.')
  const cards=plan.files.filter(f=>f.relPath.endsWith('/'+skill+'/SKILL.md'))
  if(cards.length!==1||cards[0].content!==file('SKILL.md'))throw new Error('Missing or changed skill.')
  const path=dirname(cards[0].relPath)
  const outputs=[cards[0]]
  for(const name of sources){
    const matches=plan.files.filter(f=>f.relPath===path+'/'+name)
    if(matches.length!==1||name!=='policy.json'&&matches[0].content!==file(name))
      throw new Error('Missing or changed check resource '+name)
    outputs.push(matches[0])
  }
  let policy
  try {policy=JSON.parse(outputs.at(-1).content)}catch{throw new Error('Invalid policy JSON.')}
  validate(policy)
  return {path,outputs,policy,digest:api.canonicalAgentProfileDigest(p)}
}

// Only write the inspected skill, never an arbitrary extra file from a base profile.
export function extract(profile,harness,newDirectory){
  const {path,outputs,digest}=inspect(profile,harness)
  const root=resolve(newDirectory)
  if(!resolve(root,path).startsWith(root+sep))throw new Error('Unexpected materialized skill directory.')
  mkdirSync(root,{mode:0o700})
  mkdirSync(join(root,path),{recursive:true,mode:0o700})
  for(const f of outputs)writeFileSync(join(root,f.relPath),f.content,{flag:'wx',mode:0o600})
  return {harness,digest,directory:join(root,path),files:outputs.length}
}
