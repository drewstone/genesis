import {constants,closeSync,fstatSync,lstatSync,openSync,readSync} from 'node:fs'
import {join} from 'node:path'
import {features,lines} from './ingest.mjs'
import {scriptOf,ruleId} from './guard.mjs'

export function missingScriptLog(logs,gate,script){
  if(!/^sandbox-[a-f0-9]{32}$/.test(gate)||!scriptOf('bash '+script))return false
  let fd
  try{
    if(!lstatSync(logs).isDirectory())return false
    fd=openSync(join(logs,gate+'.log'),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
    if(!fstatSync(fd).isFile())return false
    const buffer=Buffer.alloc(32768)
    const length=readSync(fd,buffer)
    const expected='bash: '+script+': No such file or directory'
    return buffer.toString('utf8',0,length).split('\n').some(s=>s.trim()===expected)
  }catch(error){
    if(error.code!=='ENOENT'&&error.code!=='ELOOP')throw error
    return false
  }finally{if(fd!==undefined)closeSync(fd)}
}

export async function learnGuards(receipts,logs,from,until){
  if(!lstatSync(logs).isDirectory())throw new Error('Expected a local sandbox-logs directory.')
  const found=new Map()
  for await(const row of lines(receipts)){
    const t=Date.parse(row?.at)
    if(!Number.isFinite(t)||t<from||t>=until||row.host!=='sandbox'||!row.job_id||
       row.timed_out||row.trigger==='test_override'||String(row.refused_because).startsWith('test override')||
       row.exit!==127||!/^sandbox-[a-f0-9]{32}$/.test(row.gate_id)||
       !/^[a-f0-9]{40}$/.test(row.tested_sha))continue
    const script=scriptOf(row.command)
    if(!script)continue
    if(!missingScriptLog(logs,row.gate_id,script))continue
    const key=ruleId(features(row).project,script)
    if(!found.has(key))found.set(key,new Set())
    found.get(key).add(row.tested_sha)
  }
  return Object.fromEntries([...found].map(([k,v])=>[k,v.size]))
}
