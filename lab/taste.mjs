import {readFileSync,writeFileSync,lstatSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {audit,compare,learn,predict} from './preferences.mjs'

process.umask(0o077)
const {positionals:[verb,file,second,...extra],values:{help}}=parseArgs({allowPositionals:true,
  options:{help:{type:'boolean',short:'h'}}})
const usage='genesis taste audit CHOICES.json\ngenesis taste compare TRAIN.json EXAM.json\n'+
  'genesis taste train CHOICES.json NEW.profile.json\ngenesis taste predict TEACHER.profile.json NEW-PAIRS.json'
const read=path=>{
  const st=lstatSync(path)
  if(!st.isFile()||st.size>8*1024*1024)throw new Error('Use a small local JSON file.')
  return JSON.parse(readFileSync(path,'utf8'))
}
const out=o=>console.log(JSON.stringify(o,null,2))
if(help){console.log(usage);process.exit(0)}
if(!['audit','compare','train','predict'].includes(verb)||!file||Boolean(second)!==(verb!=='audit')||extra.length)
  throw new Error(usage)
const data=read(file)
if(verb==='audit')out(audit(data))
else if(verb==='compare')out(compare(data,read(second)))
else {
  const {withGenesis,materialize}=await import('./profile.mjs')
  const {api}=await import('./packages.mjs')
  const skill='pairwise-preference'
  function write(model){
    return ['---','name: '+skill,'description: Estimate a binary preference on '+model.domain+' comparisons only.','---',
      '# Compare two options',
      'Provisional, private model based on recorded two-way choices. Never claim authority to approve, speak for, or act for the owner.',
      'Read the same ordered descriptors in [0,1] on both options. Subtract the second vector from the first, take the dot product with the weights, then apply the logistic function. Positive differences favor the first option.',
      'Consult the task-specific feature definitions. If context, features or purpose have changed, abstain. Respect ties and neither. Ask for a blind choice before using that choice for training.',
      'Preference '+JSON.stringify(model)].join('\n')
  }
  function decode(profile) {
    const {plan,digest}=materialize(profile,'codex')
    const matches=plan.files.filter(f=>f.relPath.endsWith('/'+skill+'/SKILL.md'))
    if(matches.length!==1)throw new Error('Expected one preference skill.')
    const text=matches[0].content
    const model=JSON.parse(text.split('\n').find(s=>s.startsWith('Preference '))?.slice(11)??'null')
    if(model?.format!=='genesis-preference/1' || !Array.isArray(model.weights) ||
      !Array.isArray(model.features) || model.features.length!==model.weights.length ||
      !model.weights.every(x=>Number.isFinite(x)&&Math.abs(x)<100) || write(model)!==text)
      throw new Error('Invalid preference policy.')
    return {digest,model}
  }
  if(verb==='train') {
    if(!second.endsWith('.json'))throw new Error(usage)
    const profile=withGenesis()
    const model=learn(data)
    profile.resources.skills.push(api.defineInlineResource(skill,write(model)))
    const result=decode(profile)
    writeFileSync(second,JSON.stringify(profile,null,2)+'\n',{mode:0o600,flag:'wx'})
    out(result)
  }else{
    const {digest,model}=decode(data)
    out({digest,domain:model.domain,comparisons:model.comparisons,predictions:predict(model,read(second)),
      scope:'Provisional binary preference. No guarantees of calibration or authority.'})
  }
}
