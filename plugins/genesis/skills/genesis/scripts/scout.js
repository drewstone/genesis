'use strict'
const {slug} = require('./rules.js')
const entropy = probabilities => -probabilities.reduce((total,p)=>total+(p?p*Math.log2(p):0),0)
const requireThat=(ok,message)=>{if(!ok)throw new Error(message)}
const unique=(keys,title)=>{
  for(const key of keys) slug(key,title)
  requireThat(new Set(keys).size===keys.length,'Duplicate '+title)
}

// A planning aid for competing explanations. Each row forecasts an observable
// categorical answer. It never sends, executes or grades an experiment.
function scout({hypotheses,probes}) {
  requireThat(Array.isArray(hypotheses)&&hypotheses.length>=2&&hypotheses.length<=64,'Use 2–64 hypotheses.')
  requireThat(Array.isArray(probes)&&probes.length&&probes.length<=512,'Use 1–512 probes.')
  unique(hypotheses,'hypothesis')
  unique(probes.map(row=>row.id),'probe')
  for(const row of probes) {
    requireThat(Array.isArray(row.predict) && row.predict.length===hypotheses.length,'One forecast per hypothesis in '+row.id)
    row.predict.forEach(y=>slug(y,'predicted answer'))
    if(row.answer!=null) slug(row.answer,'observed answer')
    if(row.cost!==undefined) requireThat(Number.isFinite(row.cost)&&row.cost>=0.001&&row.cost<=1e9,'Use positive, comparable costs.')
    if(row.available!==undefined)requireThat(typeof row.available==='boolean','The available field must be boolean.')
  }
  const known=probes.filter(row=>row.answer!=null)
  const alive=hypotheses.map((_,i)=>i).filter(i=>known.every(row=>row.predict[i]===row.answer))
  const remaining=alive.map(i=>hypotheses[i])
  const recommendations=probes.filter(row=>row.answer==null&&row.available!==false).map(row=>{
    const groups=new Map()
    for(const index of alive) {
      const label=row.predict[index]
      if(!groups.has(label))groups.set(label,[])
      groups.get(label).push(hypotheses[index])
    }
    const bits=entropy([...groups.values()].map(g=>g.length/alive.length))
    const cost=row.cost??1
    return {probe:row.id,cost,bits,bitsPerCost:bits/cost,ifObserved:Object.fromEntries(groups)}
  }).filter(r=>r.bits>0).sort((a,b)=>b.bitsPerCost-a.bitsPerCost||b.bits-a.bits)
  const reason=alive.length===0?'No rule fits. Check the evidence or add a different explanation.':
    alive.length===1?'One surviving rule. Try to falsify it on a fresh case.':
    !recommendations.length?'No available probe separates these rules. Find another observation.':
    'Buy the most separation per unit of cost.'
  return {reason,remaining,answers:known.length,next:recommendations[0]??null,
    alternatives:recommendations.slice(1).map(({probe,bitsPerCost})=>({probe,bitsPerCost})),
    assumptions:'Equally likely rules and reliable, deterministic answers. No claim about safety, quality or intent.'}
}
module.exports={scout,entropy}
