import {readFileSync,writeFileSync,lstatSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {scan} from './ingest.mjs'
import {learnGuards} from './evidence.mjs'
import {partition} from './ledger.mjs'
import {validate} from './validate.mjs'

process.umask(0o077)
const usage = [
  'genesis ingest collect FROM_UTC UNTIL_UTC RECEIPTS.jsonl NEW.private.json [LOG_DIRECTORY]',
  'genesis ingest evaluate PLAN.json SNAPSHOT.private.json ...',
  'genesis ingest fit NEW.private.json SNAPSHOT.private.json ... [--dedup-boundary UTC]',
  'genesis ingest equip FIT.private.json NEW.profile.json [BASE.profile.json]',
  'genesis ingest open PROFILE.json HARNESS NEW_DIRECTORY',
  'genesis ingest advise PROFILE.json PROPOSALS.json [ABSOLUTE_REPOSITORY_ROOT]'
].join('\n')
function check(ok){if(!ok)throw new Error(usage)}
function read(file,limit=8000000){
  const stat=lstatSync(file)
  if(!stat.isFile()||stat.size>limit)throw new Error('Expected a bounded regular JSON file.')
  try{return JSON.parse(readFileSync(file,'utf8'))}catch{throw new Error('Invalid input JSON.')}
}
function save(file,data){
  writeFileSync(file,JSON.stringify(data)+'\n',{mode:0o600,flag:'wx'})
}
function parseTime(s){
  if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)||
      !Number.isFinite(Date.parse(s))||new Date(s).toISOString()!==s.replace('Z','.000Z'))
    throw new Error('Use an explicit UTC instant with seconds.')
  return Date.parse(s)
}
async function main(argv){
  const [op,...args]=argv,[a,b,c,d,e]=args
  if(!op||op==='--help'||op==='-h')return usage
  if(op==='collect'){
    check(args.length===4||args.length===5)
    const from=parseTime(a),until=parseTime(b)
    const observed=await scan(c,from,until)
    const guards=e?await learnGuards(c,e,from,until):{}
    save(d,{format:'genesis.receipts.v2',from:a,until:b,...observed,guards})
    return {...observed.summary,rules:Object.keys(guards).length}
  }
  if(op==='fit'||op==='evaluate'){
    check(args.length>=2)
    const files=args.slice(1)
    const split=op==='fit'&&files.at(-2)==='--dedup-boundary'?files.splice(-2)[1]:null
    if(split!==null)parseTime(split)
    check(files.length)
    const snapshots=files.map(name=>read(name,128*1024*1024))
    const {from,until}=snapshots[0]
    if(snapshots.some(s=>s.from!==from||s.until!==until||s.format!=='genesis.receipts.v2'))
      throw new Error('Collect v2 snapshots with identical time windows.')
    if(op==='evaluate'){
      const plan=read(a)
      check(Array.isArray(plan?.split)&&plan.split.length>=3)
      plan.split.forEach(parseTime)
      const {evaluate}=await import('./evaluate.mjs')
      return evaluate(plan,snapshots)
    }
    const raw=snapshots.flatMap(s=>s.events)
    const {skipped,slices}=partition(raw,split?[from,split,until]:[from,until])
    const jobs=slices.flat()
    const {compile}=await import('./compile.mjs')
    const model=compile(jobs)
    // Counts can overlap across collectors. Retain the largest observed support for each rule.
    const guards=Object.create(null)
    for(const snapshot of snapshots)for(const [key,count] of Object.entries(snapshot.guards)){
      guards[key]=Math.max(guards[key]??0,count)
    }
    const scopes=Object.fromEntries(Object.entries(Object.groupBy(jobs,x=>x.scope)).map(([k,v])=>[k,v.length]))
    const digest=createHash('sha256').update(JSON.stringify(jobs)).digest('hex')
    save(a,validate({format:'genesis.checks.v2',from,until,digest,model,guards,scopes}))
    return {from,until,n:model.n,skipped,bytes:Buffer.byteLength(JSON.stringify(model)),digest}
  }
  if(op==='equip'){
    check([2,3].includes(args.length))
    const {attach,inspect}=await import('./profile.mjs')
    const policy=validate(read(a))
    const profile=attach(policy,c?read(c):undefined)
    const {digest}=inspect(profile,'codex')
    save(b,profile)
    return {digest,rows:policy.model.n,until:policy.until}
  }
  if(op==='open'){
    check(args.length===3)
    const {extract}=await import('./profile.mjs')
    return extract(read(a),b,c)
  }
  if(op==='advise'){
    check([2,3].includes(args.length))
    const {inspect}=await import('./profile.mjs')
    const {advise}=await import('./advise.mjs')
    const {policy,digest}=inspect(read(a),'codex')
    return {digest,...await advise(policy,read(b),c)}
  }
  throw new Error(usage)
}
try {
  const result=await main(process.argv.slice(2))
  console.log(typeof result==='string'?result:JSON.stringify(result,null,2))
}catch(error){console.error(error.message);process.exitCode=1}
