import { createHash } from 'node:crypto'
import { createReadStream, lstatSync } from 'node:fs'
import { createInterface } from 'node:readline'

// Emit bounded features and private fingerprints. Never evaluate the supplied command.
const hex = s => createHash('sha256').update(s).digest('hex').slice(0,32)
const keywords = (
  'bash sh python python3 node pnpm npm yarn bun cargo uv tsc typecheck check types test tests vitest '+
  'playwright wrangler lint format fmt clippy integration unit e2e build install clean frozen-lockfile '+
  'workspace filter recursive verify proof signoff ci gate deploy release dry-run smoke browser worker '+
  'web server api sdk package packages docker parallel serial concurrency jobs coverage sqlite quick '+
  'lint-staged run exec scripts check-types'
).split(' ')
const terms = new Set(keywords)
const sha = /^[a-f0-9]{40}$/
const modes = new Set(['install','no-install','light'])

export function validField(field){
  if(!Array.isArray(field)||field.length!==2)return false
  const [name,arg]=field
  if(name==='numeric')return Number.isInteger(arg)&&arg>=0&&arg<10
  if(name==='flags')return terms.has(arg)
  if(name==='mode')return modes.has(arg)
  return (name==='project'||name==='shape')&&typeof arg==='string'&&/^[a-f0-9]{32}$/.test(arg)
}

export function features(input) {
  const {repo,mode,command}=input??{}
  if(typeof repo !== 'string' || !repo.trim() || repo.length>4096 || !modes.has(mode) ||
      typeof command !== 'string' || !command.trim() || command.length>262144)
    throw new Error('Supply repo, mode (install, no-install or light) and a bounded command.')
  // Keep the full source, including host and owner. Repositories can share a basename.
  const name=repo.trim().replace(/\/+$/,'').replace(/\.git$/,'')
  if(!name)throw new Error('Expected a repository identifier.')
  const project=hex('repository\0'+name)
  const scope=hex(project+':'+mode)
  const words=command.toLowerCase().match(/[a-z][a-z0-9-]{0,39}/g) || []
  const flags=[...new Set(words.filter(word=>terms.has(word)))].sort()
  const bucket=Math.min(16,Math.floor(Math.log2(command.length)))
  const shape=hex(scope+':'+bucket+':'+flags.join(','))
  const exact=hex(scope+'\0'+command.trim())
  const count=re=>(command.match(re)||[]).length
  const numeric=[command.length,words.length,count(/\n/g),count(/--[a-z]/g),count(/\//g),
    count(/\.(?:spec|test)\.[mc]?[jt]sx?\b/g),count(/\.(?:sh|py|ts|js|mjs)\b/g),
    count(/\b(?:test|tests)\b/g),count(/[;&|]+/g),count(/\b[a-f0-9]{7,64}\b/g)]
  return {project,mode,scope,shape,exact,flags,bucket,numeric}
}

export function observation(row) {
  if (!row || typeof row!=='object' || Array.isArray(row)) return 'invalid'
  const t=Date.parse(row.at)
  if(!Number.isFinite(t) || !/^sandbox-[0-9a-f]{32}$/.test(row.gate_id) ||
      !sha.test(row.sha) || !sha.test(row.tested_sha)) return 'identity'
  // refused_because describes prior placement attempts, including successful sandbox jobs.
  if(row.timed_out || !row.job_id || row.trigger==='test_override' || String(row.refused_because).startsWith('test override') ||
      row.host!=='sandbox' || ![0,1,2].includes(row.exit)) return 'other'
  if(!Number.isSafeInteger(row.ran_s) || row.ran_s<=0 || row.ran_s>86400) return 'duration'
  let f
  try {f=features(row)} catch {return 'input'}
  return {...f,t,id:hex('run\0'+row.gate_id),rev:hex(f.project+':'+row.tested_sha),
    head:hex(f.project+':'+row.sha),tier:hex(String(row.class||'')),seconds:row.ran_s,bad:Number(row.exit!==0),partial:row.verdict==='deferred'}
}

export async function* lines(file) {
  if(!lstatSync(file).isFile())throw new Error('Expected a regular local JSONL file.')
  const input=createReadStream(file,{encoding:'utf8'})
  try {
    for await(const line of createInterface({input,crlfDelay:Infinity})){
      if(!line.trim())continue
      if(line.length>1048576){yield null;continue}
      let row
      try {row=JSON.parse(line)}catch {row=null}
      yield row
    }
  } finally {input.destroy()}
}
export async function scan(file, from, until) {
  if(!Number.isFinite(from)||!Number.isFinite(until)||from>=until)throw new Error('Invalid observation window.')
  const events=[],summary={rows:0,outside:0,identity:0,other:0,input:0,duration:0,invalid:0}
  for await(const r of lines(file)){
    summary.rows++
    if(!r || typeof r.at!=='string'||!Number.isFinite(Date.parse(r.at))){summary.invalid++;continue}
    const at=Date.parse(r.at)
    if(at<from||at>=until){summary.outside++;continue}
    const event=observation(r)
    if(typeof event==='string')summary[event]++
    else events.push(event)
  }
  return {summary:{...summary,eligible:events.length},events}
}
