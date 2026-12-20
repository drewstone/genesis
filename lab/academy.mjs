import {readFileSync,writeFileSync,lstatSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {materialize,withGenesis} from './profile.mjs'
import {api,stack} from './packages.mjs'
import {exam,fields,fit,storyExam,learningCases} from './classroom.mjs'

process.umask(0o077)
const {values,positionals}=parseArgs({allowPositionals:true,options:{
  help:{type:'boolean',short:'h'},seed:{type:'string'},feedback:{type:'string'}
}})
const usage='genesis academy train NEW.json [--feedback full|bit] [--seed 41]\n'+
            'genesis academy exam TEACHER.json [--seed 83] [includes paired adaptation curves]'
const [command,file,...rest]=positionals
const seed=Number(values.seed??(command==='train'?41:83))
const mode=values.feedback??'full'
if(values.help){console.log(usage);process.exit(0)}
if(!['train','exam'].includes(command) || !file?.endsWith('.json') || rest.length ||
  !Number.isSafeInteger(seed) || seed<0 || (command==='exam' && values.feedback!==undefined))
  throw new Error(usage)

const skill='lesson-planning'
function writePolicy(teacher) {
  return ['---','name: '+skill,'description: Choose a demonstration for a student with a finite set of possible policies.','---',
    '# Choose a useful demonstration',
    'This method was learned from simulated couriers. Use it only inside the academy.',
    'Ask each compatible program for its answer to each prospective exercise. Compute the listed features in order. Multiply each by its coefficient and sum. Ask for feedback on the highest scoring exercise, breaking ties in input order. Remove programs inconsistent with the reply and repeat once. Without feedback, keep the current program.',
    'The leader is the first remaining program. A group is a set of programs giving the same answer. All shares are fractions of the remaining programs.',
    ...fields.map((field,i)=>'- '+field+' × '+teacher.weights[i].toFixed(6)),
    'Policy '+JSON.stringify(teacher)].join('\n')
}

function readPolicy(p) {
  const profile=api.agentProfileSchema.parse(p)
  const materialized=materialize(profile,'codex')
  const paths=materialized.plan.files.filter(f=>f.relPath.endsWith('/'+skill+'/SKILL.md'))
  if(paths.length!==1)throw new Error('Expected a single teacher policy.')
  const text=paths[0].content
  const line=text.split('\n').find(x=>x.startsWith('Policy '))
  const t=JSON.parse(line?.slice(7)??'null')
  if(!t||t.format!=='genesis-teacher/1'||!['full','bit'].includes(t.mode)||!Array.isArray(t.weights)||
    t.weights.length!==fields.length||!t.weights.every(x=>Number.isFinite(x)&&Math.abs(x)<100)||
    !Number.isSafeInteger(t.seed)||t.seed<0||writePolicy(t)!==text) throw new Error('Invalid or altered policy.')
  return {teacher:t,digest:materialized.digest}
}
if(command==='train') {
  const learned=fit(seed,mode)
  const p=withGenesis()
  p.resources.skills.push(api.defineInlineResource(skill,writePolicy(learned)))
  const {teacher,digest}=readPolicy(p)
  writeFileSync(file,JSON.stringify(p,null,2)+'\n',{flag:'wx',mode:0o600})
  console.log(JSON.stringify({file,digest,fields,teacher,modelCalls:0},null,2))
} else {
  const stat=lstatSync(file)
  if(!stat.isFile()||stat.size>1024*1024)throw new Error('Use a small local teacher profile.')
  const {teacher,digest}=readPolicy(JSON.parse(readFileSync(file,'utf8')))
  // The exam gets a fresh process and reads only an allowlisted numeric
  // policy from the artifact. Do not import or run supplied profile code.
  const recomputed=fit(teacher.seed,teacher.mode)
  if(writePolicy(recomputed)!==writePolicy(teacher))throw new Error('Could not reproduce this teacher from its declared seed.')
  const evaluatorDigest=api.canonicalCandidateDigest(['academy.mjs','classroom.mjs','compass.mjs',
    '../plugins/genesis/skills/genesis/assets/course.js'].map(path=>readFileSync(new URL(path,import.meta.url),'utf8')))
  const comparison=[]
  const rl=await stack('agent-eval/rl')
  const curves=[]
  for(const family of ['courier','belief']) {
    for(const feedback of [teacher.mode,'none']) comparison.push(exam(teacher,seed,family,feedback))
    const scenarios=learningCases(seed,family,teacher)
    const arms={},means={},paired={}
    for(const kind of ['first','learned','information']){
      const curve=await rl.runAdaptationCurve({scenarios,ks:[0,1,2],reps:1,runner:{
        async run({scenario,k}){return scenario.score(kind,k)}
      }})
      const points=curve.points.map(p=>p.meanScore)
      const scores=comparison.find(r=>r.family===family&&r.mode===teacher.mode).scores
      if(Math.abs(points[0]-scores.baseline)>1e-10||Math.abs(points[2]-scores[kind])>1e-10)
        throw new Error('Adaptation curve and direct exam disagree.')
      arms[kind]=curve
      means[kind]={points,area:curve.adaptationArea}
    }
    for(const k of ['first','information']){
      const r=rl.compareAdaptationCurves(arms.learned,arms[k],{seed:491,bootstrapResamples:2000})
      paired[k]={delta:r.areaDelta.mean,low:r.aImprovement.low,high:r.aImprovement.high,
        verdict:r.verdict,rationale:r.rationale}
    }
    curves.push({family,limits:[0,1,2],means,learnedMinus:paired})
  }
  console.log(JSON.stringify({teacherDigest:digest,trainSeed:teacher.seed,examSeed:seed,feedback:teacher.mode,
    trainedOn:'courier',fitReproduced:true,evaluatorDigest,maxQueriesPerStudent:2,comparison,
    stories:storyExam(teacher,seed),curves,modelCalls:0,
    scope:'Agreement with hidden rules in finite libraries, including shortcuts. Intervals describe generated students conditional on a single fit. Practice scores are visible during training even in bit mode. No live model was invoked.'},null,2))
}
