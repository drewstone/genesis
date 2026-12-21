// Inference is independent of Python. Never evaluate model or transcript text.
export function forecastCheck(model,event){
  const vec=model.fields.map(([name,key])=>{
    if(name==='numeric')return event.numeric[key]
    if(name==='flags')return Number(event.flags.includes(key))
    return Number(event[name]===key)
  })
  const result={}
  for(const label of ['typical','mean','risk']){
    let score=0
    for(const tree of model.models[label].trees){
      let node=tree
      while(Array.isArray(node))node=vec[node[0]]<=node[1]?node[2]:node[3]
      score+=node
    }
    if(!Number.isFinite(score))throw new Error('Invalid forecast.')
    result[label]=label==='risk'?1/(1+Math.exp(-score)):Math.max(1,score)
  }
  return result
}
