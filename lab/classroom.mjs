// A deliberately finite model of teaching. A task has a hidden target rule.
// Each column is one possible student's policy, evaluated on common probes.
// A teacher gets predictions and labels it buys. It cannot read the target,
// unselected answers, grading function, test results or the test inputs.
import {navigate,writeMove} from './compass.mjs'
import {createHash} from 'node:crypto'
import Course from '../plugins/genesis/skills/genesis/assets/course.js'

const mean = a=>a.reduce((x,y)=>x+y,0)/a.length
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const policyNames=['reality','first','witness','published','messages','perspective']
const roadPolicies=['sign','radio','trail'].flatMap(source=>
  ['north','body','reverse'].map(frame=>writeMove({source,frame})))

function random(seed) {
  let x=createHash('sha256').update(seed).digest().readUInt32BE(0)
  return n=>{
    x=(x+0x6d2b79f5)>>>0
    let t=Math.imul(x^(x>>>15),1|x)
    t^=t+Math.imul(t^(t>>>7),61|t)
    return Math.floor(((t^(t>>>14))>>>0)/4294967296*n)
  }
}
function shuffle(xs,draw) {
  for(let i=xs.length-1;i>0;i--){
    const j=draw(i+1)
    const v=xs[i]; xs[i]=xs[j]; xs[j]=v
  }
  return xs
}

function predictions(family,draw) {
  if(family==='courier') {
    // Sensors sometimes agree. A useful teacher discovers which demonstrations
    // expose disagreements and which hide them.
    const sign=draw(4), same=draw(2)
    const data={sign,radio:same?sign:draw(4),trail:same?sign:draw(4),heading:draw(4)}
    return {key:JSON.stringify(data),pred:roadPolicies.map(m=>navigate(m,[data])[0])}
  }
  // A different task family with variable-length event histories. No mail
  // or location strings and no belief policies were used to fit the teacher.
  const story=[{place:draw(5),audience:'sw',mail:false}]
  for(let j=draw(4)+1;j>0;j--) story.push({place:draw(5),audience:['s','sw','w','p'][draw(4)],mail:!!draw(2)})
  return {key:JSON.stringify(story),pred:policyNames.map(rule=>Course.predict(rule,story))}
}

function episode(seed,family,story) {
  if(!['courier','belief'].includes(family)) throw new Error('Unknown course.')
  const draw=random(seed+'/'+family)
  const used=new Set(), rows=[]
  while(rows.length<38) {
    const {key,pred}=predictions(family,draw)
    if(used.has(key)) continue
    used.add(key); rows.push(pred)
  }
  const n=rows[0].length
  const options=shuffle(Array.from({length:n},(_,i)=>i),draw)
  const target=story ? policyNames.indexOf(story.id) : draw(n)
  if(target<0)throw new Error('The story branch has no candidate rule.')
  const pool=Object.freeze(rows.slice(0,14).map(row=>Object.freeze(row)))
  const held=rows.slice(14)
  const score=story
    ? policy=>mean(story.worlds.map(w=>Number(Course.predict(policyNames[policy],w.events)===w.answer)))
    : policy=>mean(held.map(pred=>Number(pred[policy]===pred[target])))
  function guide(mode) {
    // Keep the true policy and grading function in the host. One fresh
    // metered interaction per arm, with the same exercises in the same order.
    let possible=options
    const seen=new Set()
    return {options:Object.freeze([...options]),pool,mode,query(i){
      if(mode==='none'||seen.size>=2||!Number.isInteger(i)||!pool[i]||seen.has(i))
        throw new Error('Ineligible exercise or feedback limit exceeded.')
      seen.add(i)
      const pred=pool[i]
      const answer=mode==='bit' ? pred[possible[0]]===pred[target] : pred[target]
      possible=contrast(pred,possible,mode,answer)
      return answer
    }}
  }
  return {options,guide,score,champion:target}
}

// These observables cost no answer queries. The prediction set is finite.
// Score-only feedback says just whether the current first policy was right.
function groups(pred,options) {
  const answer=pred[options[0]], m=new Map()
  for(const i of options) m.set(pred[i],(m.get(pred[i])||0)+1)
  return {share:m.get(answer)/options.length,weights:[...m.values()].map(v=>v/options.length)}
}
function features(pred,options) {
  const {share,weights}=groups(pred,options)
  return [1,options.length/10,weights.length/5,share,Math.max(...weights),Math.min(...weights),share**2,
    weights.reduce((s,x)=>s+x*x,0)]
}
export const fields=['constant','remaining / 10','distinct / 5','leader share','largest group',
  'smallest group','squared leader share','sum of squared shares']

function contrast(pred,options,mode,answer) {
  if(mode==='none') return options
  const first=pred[options[0]]
  if(mode==='bit')return options.filter(i=>(pred[i]===first)===answer)
  if(mode==='full')return options.filter(i=>pred[i]===answer)
  throw new Error('Unknown feedback.')
}
function purchase(guide,i,options) {
  return contrast(guide.pool[i],options,guide.mode,guide.query(i))
}
function value(kind,options,pred,weights,mode) {
  if(kind==='first') return 0
  if(kind==='information') {
    const {share,weights:ps}=groups(pred,options)
    const p=mode==='bit'?[share,1-share]:ps
    return -p.reduce((s,q)=>s+(q?q*Math.log(q):0),0)
  }
  if(kind==='learned')return dot(features(pred,options),weights)
  throw new Error('Unknown teacher.')
}

function student(e,kind,weights,limit=2) {
  const {mode}=e
  let options=e.options
  const bought=[]
  if(mode!=='none') while(options.length>1 && bought.length<limit) {
    let best=-Infinity, pick
    for(let i=0;i<e.pool.length;i++) {
      if(bought.includes(i))continue
      const v=value(kind,options,e.pool[i],weights,mode)
      if(v>best) {pick=i;best=v}
    }
    bought.push(pick)
    options=purchase(e,pick,options)
    if(!options.length)throw new Error('Target is outside the student library.')
  }
  return {policy:options[0], bought, remaining:options.length}
}

// Present the same anonymous student to every method and every query limit.
// The evaluator retains the score and target outside the teacher's guide.
export function learningCases(seed,family,teacher,n=240){
  return Array.from({length:n},(_,i)=>{
    const e=episode('exam/'+seed+'/'+i,family)
    return {scenarioId:family+'-'+seed+'-'+i,score(kind,k){
      if(!Number.isInteger(k)||k<0||k>2)throw new Error('Choose a budget of zero, one or two replies.')
      return e.score(student(e.guide(teacher.mode),kind,teacher.weights,k).policy)
    }}
  })
}

// Retain a fitted policy and aggregate counts only. The response is the change
// in an actual student's accuracy on 24 other examples, not rule novelty.
export function fit(seed,mode) {
  if(!['full','bit'].includes(mode))throw new Error('Learning a teacher requires a labeled development environment.')
  const d=fields.length
  const A=Array.from({length:d},(_,i)=>Array.from({length:d+1},(_,j)=>i===j?1:0))
  const classrooms=768
  let observations=0, totalGain=0
  for(let n=0;n<classrooms;n++){
    const e=episode('practice/'+seed+'/'+n,'courier')
    const guide=e.guide(mode)
    let options=e.options
    for(const i of [0,1]) {
      if(options.length===1)break
      const x=features(guide.pool[i],options)
      const next=purchase(guide,i,options)
      const gain=e.score(next[0])-e.score(options[0])
      totalGain+=gain; observations++
      for(let j=0;j<d;j++){
        for(let k=0;k<d;k++) A[j][k]+=x[j]*x[k]
        A[j][d]+=x[j]*gain
      }
      options=next
    }
  }
  // Ridge least squares with unit regularization, small positive definite A.
  for(let j=0;j<d;j++) {
    const p=A[j][j]
    for(let k=j;k<=d;k++) A[j][k]/=p
    for(let i=0;i<d;i++) if(i!==j) {
      const multiple=A[i][j]
      for(let k=j;k<=d;k++) A[i][k]-=multiple*A[j][k]
    }
  }
  return {format:'genesis-teacher/1',mode,seed,classrooms,observations,
    meanGain:totalGain/observations,weights:A.map(row=>row[d])}
}

function summary(array) {
  const avg=mean(array)
  const variance=array.reduce((s,x)=>s+(x-avg)**2,0)/(array.length-1)
  const margin=1.96*Math.sqrt(variance/array.length)
  return {mean:avg,interval:[avg-margin,avg+margin]}
}
export function exam(teacher,seed,family,mode,n=240) {
  const runs=[]
  for(let i=0;i<n;i++) {
    const e=episode('exam/'+seed+'/'+i,family)
    const row={baseline:e.score(e.options[0])}
    for(const kind of ['first','learned','information']) {
      const r=student(e.guide(mode),kind,teacher.weights)
      row[kind]=e.score(r.policy)
      row[kind+'Queries']=r.bought.length
      row[kind+'Exact']=Number(r.policy===e.champion)
    }
    runs.push(row)
  }
  const scores=Object.fromEntries(Object.keys(runs[0]).map(k=>[k,mean(runs.map(r=>r[k]))]))
  return {family,mode,students:n,examItemsPerStudent:24,scores,
    learnedVsFirst:summary(runs.map(r=>r.learned-r.first)),
    learnedVsInformation:summary(runs.map(r=>r.learned-r.information))}
}

// This separate check uses the actual answer authored for each of 21
// stories. Shuffling students measures sensitivity to starting hypotheses
// and exercise order. The same stories are reused in every shuffle.
export function storyExam(teacher,seed,reorders=120) {
  const scores=[]
  for(const ch of Course.chapters) {
    const totals={untrained:0,first:0,learned:0,information:0}
    for(let i=0;i<reorders;i++) {
      const e=episode('stories/'+seed+'/'+ch.id+'/'+i,'belief',ch)
      totals.untrained+=e.score(e.options[0])
      for(const kind of ['first','learned','information']) {
        const pupil=student(e.guide(teacher.mode),kind,teacher.weights)
        totals[kind]+=e.score(pupil.policy)
      }
    }
    scores.push({skill:ch.id,stories:ch.worlds.length,
      mean:Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,v/reorders]))})
  }
  return {reorders,scores,scope:'Oracle demonstrates the intended rule on synthetic exercises. Scoring uses seven fixed story answers per chapter, shared across all reorders.'}
}
