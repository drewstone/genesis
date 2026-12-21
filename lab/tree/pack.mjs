// Only a reviewed procedure, strict counts and opaque source handles travel.
// The underlying predictions, commands and source text stay in the local guide.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { api, versions } from '../packages.mjs'
import { materialize, withGenesis } from '../profile.mjs'

const key = 'measurement-scout'
const procedure = readFileSync(new URL('./measurement.md',import.meta.url),'utf8')
const [mode,file,variant='original'] = process.argv.slice(2)
const data = JSON.parse(readFileSync(0,'utf8'))
const content = JSON.stringify(data,null,2)+'\n'
const resource = api.defineInlineResource(key+'/evidence.json',content)
const main = api.defineInlineResource(key,procedure)
const examples = data.lessons.map(lesson=>'Prior case '+lesson.key+'. '+lesson.finding+' '+lesson.move)
const base = withGenesis({
  name:'genesis-measurement-scout',
  description:'Plan an informative comparison for a sandbox performance change.',
  prompt:{instructions:[
    'Use measurement-scout for sandbox performance questions. Name the user-facing measure, control, cohort and stop condition. Show one way the proposed mechanism could improve while the user still loses.',
    ...examples,
    ...(variant==='check' ? ["First define the observable result that must remain correct. Verify equivalent final state and work in each arm, accounting for all attempts even when no timing is reported. Reject apparent speedups from skipping work. Instrument at least two competing mechanisms so the data can separate them. Respect explicit operating limits and propose a reversible test before recommending changes."] : []),
    'Use historical cases for hypotheses. Check current code, permissions and measurement definitions independently. This role grants no right to launch work, change services or spend funds.',
  ]},
},{includeGame:false})
const expected = api.agentProfileSchema.parse({...base, resources:{...base.resources,
  skills:[...base.resources.skills,main],
  files:[...base.resources.files,{path:'.agents/skills/'+resource.name,resource}]}})
if (!['make','verify'].includes(mode) || !file) throw Error('Use genesis tree pack or view.')
const profile = mode==='make' ? expected : api.agentProfileSchema.parse(JSON.parse(readFileSync(file,'utf8')))
const digest = api.canonicalAgentProfileDigest(profile)
if (digest!==api.canonicalAgentProfileDigest(expected)) throw Error('The profile, procedure and evidence snapshot must agree.')
const plans = ['codex','claude-code','opencode'].map(harness=>{
  const {plan} = materialize(profile,harness)
  const match = plan.files.filter(f=>f.relPath.endsWith('/'+key+'/SKILL.md'))
  if (match.length!==1 || match[0].content!==procedure) throw Error('Missing procedure for '+harness)
  const directory = dirname(match[0].relPath)
  const attachment = plan.files.filter(f=>f.relPath===join(directory,'evidence.json'))
  if (attachment.length!==1 || attachment[0].content!==content) throw Error('Missing evidence for '+harness)
  return {harness, directory, files:plan.files.length, instructions:plan.appendSystemPrompt?'appended at launch':'workspace file'}
})
const bytes = JSON.stringify(profile,null,2)+'\n'
if (mode==='make') writeFileSync(file,bytes,{flag:'wx',mode:0o600})
console.log(JSON.stringify({name:profile.name,description:profile.description,digest,
  variant,dataset:data.dataset,branches:data.branches,plans,skills:profile.resources.skills.map(s=>s.name),instructions:profile.prompt.instructions,
  resources:profile.resources.files.map(f=>({path:f.path,bytes:Buffer.byteLength(f.resource.content)})),
  versions, bytes:Buffer.byteLength(bytes),role:procedure,modelInvoked:false}))
