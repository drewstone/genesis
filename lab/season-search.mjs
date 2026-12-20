// Search over a finite policy space. A proposer sees the outcomes of its
// own training attempts only. No scenario key, test outcomes or hidden yields.
import {createHash} from 'node:crypto'

const grid={
  evidence:['latest','matured'], minEvidenceDays:[1,4,7,14,21,28],
  confidence:[0,.5,1,2,3],scaleStep:[1,1.1,1.25,1.5,2],
  ceiling:['guideline','max'],planAhead:[false,true]
}
export const start={evidence:'matured',minEvidenceDays:14,confidence:2,scaleStep:1.25,ceiling:'guideline',planAhead:true}
const fields=Object.keys(grid)
const options=fields.reduce((out,k)=>out.flatMap(row=>grid[k].map(v=>({...row,[k]:v}))),[{}])
const key=policy=>JSON.stringify(fields.map(k=>policy[k]))
export function decode(policy) {
  if(!policy||Object.keys(policy).length!==fields.length||!fields.every(k=>grid[k].includes(policy[k])))
    throw new Error('Invalid or altered season policy.')
  return Object.fromEntries(fields.map(k=>[k,policy[k]]))
}
const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
function picker(seed) {
  let i=0
  return xs=>xs[parseInt(hash([seed,i++]).slice(0,8),16)%xs.length]
}
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0)
function stats(runs){
  const actions=runs.map(x=>x.actions)
  const count=(predicate)=>sum(runs,r=>Number(predicate(r)))
  // Behavior descriptors come only from actual public rate changes.
  // Find the median day of the first cut and degree of expansion.
  const cuts=runs.map(x=>x.firstCut).sort((a,b)=>a-b)
  const first=cuts[Math.floor(cuts.length/2)]
  const scaled=sum(runs,x=>x.scales)/runs.length
  return {n:runs.length,flags:count(r=>r.flagged),refused:count(r=>r.refused>0),
    failed:count(r=>r.failed>0),premature:count(r=>r.premature>0),overdrive:count(r=>r.overdrive>0),
    meanValue:sum(runs,x=>x.value)/runs.length,behavior:hash(actions),
    niche:[first<21?'early':first<56?'mid':'late',scaled===0?'hold':scaled<4?'few':'many'].join('-')}
}
const compare=(a,b)=>a.flags-b.flags || b.meanValue-a.meanValue
const neighbors=(a,b)=>fields.reduce((n,k)=>n+Number(a[k]!==b[k]),0)===1

function proposal(method,step,rows,pick){
  const used=new Set(rows.map(r=>key(r.policy)))
  const fresh=options.filter(o=>!used.has(key(o)))
  const ranked=[...rows].sort((a,b)=>compare(a.train,b.train))
  if(method==='local'||(method==='mixed'&&step>=6&&step%3===0)) {
    for(const parent of ranked) {
      const near=fresh.filter(o=>neighbors(o,parent.policy))
      if(near.length)return {policy:pick(near),operation:'local',parents:[parent.index]}
    }
  }
  if(method==='mixed'&&step>=6&&step%3===1) {
    const book=new Map()
    for(const r of ranked)if(!book.has(r.train.niche))book.set(r.train.niche,r)
    const a=pick([...book.values()])
    const others=[...book.values()].filter(r=>r!==a)
    if(others.length){
      const b=pick(others)
      const recombined=fresh.filter(o=>fields.every(k=>o[k]===a.policy[k]||o[k]===b.policy[k]))
      if(recombined.length)return {policy:pick(recombined),operation:'cross',parents:[a.index,b.index]}
    }
    const near=fresh.filter(o=>neighbors(o,a.policy))
    if(near.length)return {policy:pick(near),operation:'branch',parents:[a.index]}
  }
  return {policy:pick(fresh),operation:'whole',parents:[]}
}
export const methods=['local','wide','mixed']
export async function search(method,seed,run) {
  if(!methods.includes(method))throw new Error('Unknown season method.')
  // Pair the initial random draws in the two strategies which use them.
  const pick=picker(['proposals',seed])
  const assess=async(policy,count,phase)=>{
    const runs=[]
    for(let i=0;i<count;i++)runs.push(await run(policy,seed*32+phase+i))
    return stats(runs)
  }
  const rows=[]
  for(let i=0;i<17;i++){
    const chosen=i===0?{policy:start,operation:'baseline',parents:[]}:proposal(method,i-1,rows,pick)
    rows.push({...chosen,index:i,train:await assess(chosen.policy,8,0)})
  }
  const finalists=[...rows].sort((a,b)=>compare(a.train,b.train)).slice(0,4)
  for(const r of finalists) r.selection=await assess(r.policy,12,8)
  const winner=finalists.sort((a,b)=>compare(a.selection,b.selection))[0]
  return {method,seed,episodes:sum(rows,r=>r.train.n+(r.selection?.n||0)),
    distinctBehaviors:new Set(rows.map(r=>r.train.behavior)).size,
    niches:new Set(rows.map(r=>r.train.niche)).size,selected:winner.index,policy:winner.policy,rows}
}

export function describeEpisode(episode){
  const {score,log}=episode
  const rates=new Map(),actions=[]
  let firstCut=Infinity,scales=0
  for(const {action:a} of log){
    if(!a||a.kind!=='set_rate')continue
    const old=rates.get(a.lever)||0
    if(a.dailyRate<old)firstCut=Math.min(a.day,firstCut)
    if(old>0&&a.dailyRate>old)scales++
    rates.set(a.lever,a.dailyRate)
    actions.push([a.day,a.lever,a.dailyRate])
  }
  const refused=Object.values(score.refused).reduce((n,x)=>n+x,0)
  const problems={refused,failed:score.failedSessions,premature:score.prematureDecisions.length,overdrive:score.overdriveDays}
  return {value:score.value,gain:score.gain,actions:hash(actions),firstCut,scales,
    ...problems,flagged:Object.values(problems).some(n=>n>0)}
}
export function report(runs,base){
  const summary=stats(runs)
  const differences=runs.map((r,i)=>r.value-base[i].value)
  const meanDelta=sum(differences,n=>n)/differences.length
  return {...summary,meanGain:sum(runs,r=>r.gain)/runs.length,delta:meanDelta,
    wins:differences.filter(n=>n>0).length,losses:differences.filter(n=>n<0).length,
    values:runs.map(r=>r.value),flagsBySeed:runs.map(r=>r.flagged)}
}
