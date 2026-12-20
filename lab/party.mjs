// Empirical order statistics. A party consists of distinct, independently
// started historical attempts. Only the best eligible result counts.
import {createHash} from 'node:crypto'

const check = (ok,reason) => { if(!ok) throw new Error(reason) }
const slug = x => typeof x==='string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(x)
const absolute = x => Number.isFinite(x) && Math.abs(x)<=1e15
const better = (dir,a,b) => dir==='min'?a<b:a>b
const identity = value => createHash('sha256').update(value).digest('hex')
const sum = a => a.reduce((x,y)=>x+y,0)

function cohort(data,encoded) {
  const {family,metric,direction,unit,starter,runs}=data
  check([family,metric,unit].every(slug)&&['min','max'].includes(direction)&&absolute(starter),
    'Supply family, metric, direction (min or max), unit and finite starter.')
  check(Array.isArray(runs)&&runs.length>=2&&runs.length<=512,'Use 2 to 512 independent runs.')
  const ids=new Set()
  const curves=runs.map(({id,until,curve})=>{
    check((encoded ? typeof id==='string'&&/^[a-f0-9]{64}$/.test(id) : slug(id)) && !ids.has(id),
      'Supply distinct stable run IDs.')
    ids.add(id)
    check(absolute(until)&&until>0&&Array.isArray(curve)&&curve.length<=5000,'Supply a positive observed cost horizon and a curve.')
    let last=0, elapsed=0, record=starter
    const improvements=[]
    for(const row of curve) {
      check(Array.isArray(row)&&row.length===3&&row.every(absolute),'Use [cost, seconds, value] checkpoints.')
      const [spent,seconds,value]=row
      check(spent>=last&&spent<=until&&seconds>=elapsed,'Unordered checkpoint or cost beyond observed horizon.')
      last=spent
      elapsed=seconds
      if(better(direction,value,record)){
        record=value
        improvements.push(row)
      }
    }
    return {id:encoded?id:identity(id),until,curve:improvements}
  })
  return {format:'genesis-party/1',family,metric,direction,unit,starter,runs:curves}
}
export const train = data => cohort(data,false)
export const restore = data => cohort(data,true)

export function disjoint(model,test) {
  for(const k of ['family','metric','direction','unit','starter'])check(model[k]===test[k],'Incompatible '+k)
  const seen=new Set(model.runs.map(r=>r.id))
  check(!test.runs.some(r=>seen.has(r.id)),'A run appeared in both the fit and the exam.')
}

// C(n,k) is exact in this range (k <= 4 and n <= 512).
function choose(n,k) {
  let total=1
  for(let i=1;i<=k;i++)total=total*(n-i+1)/i
  return total
}
function forecast(model,request,width) {
  const {direction,starter,runs}=model
  const {budget,deadline,target}=request
  const share=budget/width
  const values=runs.map(r=>{
    let best=starter
    for(const [spent,seconds,next] of r.curve){
      if(spent>share||(deadline!=null&&seconds>deadline))break
      best=next
    }
    return best
  }).sort((a,b)=>direction==='min'?a-b:b-a)
  const n=values.length
  const sets=choose(n,width)
  const successes=values.filter(x=>!better(direction,target,x)).length
  // In a sorted cohort, index i leads exactly C(n-i-1,width-1) subsets.
  const mean=sum(values.slice(0,n-width+1).map((v,i)=>v*choose(n-i-1,width-1)))/sets
  return {width,share,runs:n,sets,improved:values.filter(x=>x!==starter).length,successes,
    hitSets:sets-choose(n-successes,width),hitRate:(sets-choose(n-successes,width))/sets,mean}
}

export function recommend(model,request) {
  const {family,metric,unit,direction}=model
  for(const key of ['family','unit','metric','direction'])check(request[key]===model[key],'Question does not match '+key)
  const {target,budget,deadline,widths,priority}=request
  check(absolute(target)&&absolute(budget)&&budget>0&&(deadline==null||(absolute(deadline)&&deadline>0))&&
    ['hit','mean'].includes(priority),'Supply target, positive budget, optional deadline in seconds and priority (hit or mean).')
  check(Array.isArray(widths)&&widths.length>0&&widths.length<=4&&new Set(widths).size===widths.length&&
    widths.every(x=>Number.isInteger(x)&&x>0&&x<=4&&x<=model.runs.length),'Choose distinct available party sizes between one and four.')
  check(model.runs.every(r=>r.until>=budget/Math.min(...widths)),
    'At least one history ends before the required cost. Shorten the budget or collect longer histories.')
  const rows=widths.map(k=>forecast(model,request,k))
  const rank=(a,b)=>{
    const quality=direction==='min'?a.mean-b.mean:b.mean-a.mean
    const hits=b.hitRate-a.hitRate
    return (priority==='hit'? hits||quality:quality||hits)||a.width-b.width
  }
  const choice=[...rows].sort(rank)[0]
  return {family,metric,unit,direction,target,budget,deadline:deadline??null,priority,choice,rows}
}

export function judge(plan,exam) {
  const row=exam.rows.find(r=>r.width===plan.choice.width)
  const targetRegret=exam.choice.hitRate-row.hitRate
  const meanRegret=(row.mean-exam.choice.mean)*(plan.direction==='min'?1:-1)
  return {forecast:plan,exam,observed:row,regret:plan.priority==='hit'?targetRegret:meanRegret}
}
