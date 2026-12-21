import {createHash} from 'node:crypto'
import {compile} from './compile.mjs'
import {partition} from './ledger.mjs'
import {forecastCheck} from './predict.mjs'
import {estimate, keys, options, indexCheckHistory} from './prior.mjs'

const mean = values => values.reduce((a,b)=>a+b,0)/values.length
const round = n => Number(n.toFixed(5))
const hash = rows => createHash('sha256').update(JSON.stringify(rows)).digest('hex')
const digest = rows => hash(rows.map(r=>r.id))
const methods = [...options,'learned']

function score(row,prediction) {
  return {
    abs:Math.abs(row.seconds-prediction.typical),
    brier:(prediction.risk-row.bad)**2,
    probability:prediction.risk
  }
}

// Resample whole project-days. These intervals describe the recorded workloads.
// The best comparator is picked after scoring and can differ by slice.
function compare(rows,measure) {
  const values = Object.fromEntries(methods.map(name=>[
    name, mean(rows.map(r=>r.scores[name][measure]))
  ]))
  const best = options.reduce((a,b)=>values[a]<=values[b]?a:b)
  const days = Object.values(Object.groupBy(rows,r=>r.group))
  const groups = days.map(g=>[g.length,g.reduce((a,row)=>
    a+row.scores[best][measure]-row.scores.learned[measure],0)])
  let state=42
  const draws=Array.from({length:5000},()=>{
    let n=0,sum=0
    for(let j=0;j<groups.length;j++){
      state=(Math.imul(state,1664525)+1013904223)>>>0
      const [size,gain]=groups[Math.floor(state/4294967296*groups.length)]
      n+=size
      sum+=gain
    }
    return sum/n
  }).sort((a,b)=>a-b)
  return {
    loss:Object.fromEntries(methods.map(k=>[k,round(values[k])])),
    bestSimple:best, improvement:round(values[best]-values.learned),
    projectDays:groups.length, range95:groups.length<2?null:[round(draws[124]),round(draws[4874])]
  }
}

function measure(rows) {
  if(!rows.length)return {n:0}
  const ordered=[...rows].sort((a,b)=>a.scores.learned.probability-b.scores.learned.probability)
  const count=Math.max(1,Math.floor(rows.length/10))
  const summarize=set=>({
    n:set.length, nonzero:set.reduce((s,x)=>s+x.bad,0),
    predicted:round(mean(set.map(r=>r.scores.learned.probability)))
  })
  return {n:rows.length, newCommands:rows.filter(r=>r.fresh).length,
    medianSecondsMAE:compare(rows,'abs'), nonzeroBrier:compare(rows,'brier'),
    low:summarize(ordered.slice(0,count)), high:summarize(ordered.slice(-count))}
}

export function evaluate({split,fitUntil},snapshots) {
  const index=split.indexOf(fitUntil)
  if(index<1||index>=split.length-1 || snapshots.some(s=>s.from!==split[0]||s.until!==split.at(-1)))
    throw new Error('Use the same outer window as the snapshots and a fitUntil boundary inside it.')
  const {skipped,slices}=partition(snapshots.flatMap(s=>s.events),split)
  const past=slices.slice(0,index).flat()
  const future=slices.slice(index)
  if(future.some(rows=>!rows.length))throw new Error('Each evaluation window needs independent observations.')
  // No guard evidence in this assessment. Guard extraction uses the full snapshot.
  const model=compile(past), history=indexCheckHistory(past)
  const prepare=row=>{
    const xs=keys(row)
    return {
      group:row.project+':'+Math.floor(row.t/86400000), bad:row.bad,
      fresh:!history[xs.at(-1)], supported:(history[xs[2]]?.[0]??0)>=12,
      scores:Object.fromEntries(methods.map(name=>[name,score(row,
        name==='learned'?forecastCheck(model,row):estimate(history,xs,name))]))
    }
  }
  const all=[]
  const periods=future.map((rows,i)=>{
    const scored=rows.map(prepare)
    all.push(...scored)
    return {from:split[index+i],until:split[index+i+1],digest:digest(rows),...measure(scored)}
  })
  return {fitUntil,training:past.length,trainingDigest:digest(past),skipped,version:model.version,
    modelDigest:hash(model),periods,combined:measure(all),
    supported:measure(all.filter(r=>r.supported)),unseen:measure(all.filter(r=>r.fresh)),
    note:'Lower losses are better. Positive improvement favors the fitted model. Advice excludes rare scopes. No dispatch or queue savings measured.'}
}
