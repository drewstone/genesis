import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { api, mounts, versions } from './packages.mjs'
import seed from '../plugins/genesis/skills/genesis/scripts/seed.js'

const skillDir = new URL('../plugins/genesis/skills/genesis/',import.meta.url)
const read = path => readFileSync(new URL(path, skillDir), 'utf8')
const siblings = ['references/experiments.json','scripts/scout.js','scripts/package.json','scripts/seed.js','scripts/rules.js','scripts/store.mjs','scripts/sessions.mjs','scripts/past.mjs','scripts/genesis.mjs',
  'references/play.md','references/learn.md','references/reading.md']
const game = ['agents/openai.yaml','assets/fonts/fraunces-OFL.txt','assets/fonts/nunito-OFL.txt','assets/style.css','assets/course.js','assets/sheet.html']

export function embedFonts(css) {
  return css.replace(/url\(['"]?fonts\/(\w+\.woff2)['"]?\)/g, (_, file) =>
    'url(data:font/woff2;base64,'+readFileSync(new URL('assets/fonts/'+file,skillDir)).toString('base64')+')')
}

// This is an unpublished local source. No invented Git origin or commit.
// A published checkout can use mountSkillDirectory with its real immutable ref.
export function withGenesis(parent = seed.profile, { includeGame = true } = {}) {
  const source = api.agentProfileSchema.parse(structuredClone(parent))
  const resources = source.resources || {}
  const existing = resources.skills || []
  if (existing.some(s=>s.name==='genesis') || (resources.files||[]).some(f=>
    f.resource.name?.startsWith('genesis/') || /(^|\/)skills\/genesis\//.test(f.path)))
    throw new Error('This profile already carries Genesis. Resolve the conflict before adding it.')
  const files = [...siblings, ...(includeGame ? game : [])].map(file=>{
    const name = 'genesis/' + file
    const content = file.endsWith('.css') ? embedFonts(read(file)) : read(file)
    return {path: '.agents/skills/' + name, resource: api.defineInlineResource(name, content)}
  })
  // Keep the existing role, permissions, model and harness. A host selects
  // providers outside the portable seed. Workspaces own the actual save.
  const instructions = [...new Set([...(source.prompt?.instructions || []), ...seed.profile.prompt.instructions])]
  return api.agentProfileSchema.parse({...source, prompt:{...source.prompt,instructions},
    resources:{...resources, failOnError:true,
      skills:[...existing,api.defineInlineResource('genesis',read('SKILL.md'))], files:[...(resources.files || []),...files]}})
}

export function materialize(profile, harness) {
  const validated = api.agentProfileSchema.parse(profile)
  const plan = mounts.materializeProfile(validated,harness,mounts.HARNESS_LAUNCH_MATERIALIZE_OPTIONS[harness])
  if (plan.unsupported.length) throw new Error('Unsupported profile fields: ' + JSON.stringify(plan.unsupported))
  const instructionFiles = plan.files.filter(f=>!f.relPath.includes('/skills/'))
  for(const line of validated.prompt?.instructions || []) {
    if (!plan.appendSystemPrompt?.includes(line) && !instructionFiles.some(f=>f.content.includes(line)))
      throw new Error('Missing instruction in materialized plan for '+harness)
  }
  const matches = plan.files.filter(f=>f.relPath.endsWith('/genesis/SKILL.md'))
  const main = matches[0]
  const original = validated.resources?.skills?.filter(s=>s.name==='genesis') || []
  if (matches.length!==1 || original.length!==1 || main.content!==original[0].content)
    throw new Error('Missing, duplicate or changed skill in materialized plan')
  const directory = dirname(main.relPath)
  for (const f of validated.resources.files || []) {
    if (!f.resource.name?.startsWith('genesis/')) continue
    const name = directory + '/' + f.resource.name.slice('genesis/'.length)
    if (!plan.files.some(g=>g.relPath===name && g.content===f.resource.content)) throw new Error('Missing sibling ' + name)
  }
  return { plan, directory, digest: api.canonicalAgentProfileDigest(validated) }
}

export function proveSeed(harness) {
  const profile = withGenesis()
  const {plan,directory,digest}=materialize(profile,harness)
  const staging = mkdtempSync(join(tmpdir(),'genesis-plan-'))
  for (const f of plan.files) {
    const target = resolve(staging,f.relPath)
    if (!target.startsWith(staging+sep)) throw new Error('Unsafe file path')
    mkdirSync(dirname(target),{mode:0o700,recursive:true})
    writeFileSync(target,f.content,{mode:0o600,flag:'wx'})
  }
  const command = join(staging,directory,'scripts/genesis.mjs')
  const run = args => JSON.parse(execFileSync(process.execPath,[command,...args,'--json'],{
    cwd:staging,env:{GENESIS_HOME:join(staging,'save')},encoding:'utf8'}))
  const first = run(['self'])
  run(['start','arrival','--input',join(staging,directory,'SKILL.md'),'--skill','observation','--goal','Locate the materialized skill'])
  const next = run(['status'])
  if (next.open[0]?.id !== 'arrival') throw new Error('New process did not recover its quest.')
  return { harness, character:first.name, digest, skill:directory, files:plan.files.length,
    instructions:plan.appendSystemPrompt?'launch field':'workspace file',
    openInFreshProcess:next.open[0].id, modelInvoked:false, versions }
}

if (process.argv[1] && fileURLToPath(import.meta.url)===resolve(process.argv[1])) {
  process.umask(0o077)
  const [verb,output,origin] = process.argv.slice(2)
  if (verb==='proof') {
    console.log(JSON.stringify(['codex','claude-code','opencode'].map(proveSeed),null,2))
  } else if (verb==='profile' && output && !existsSync(output)) {
    const profile = withGenesis(origin ? JSON.parse(readFileSync(origin)) : seed.profile)
    writeFileSync(output,JSON.stringify(profile,null,2)+'\n',{mode:0o600,flag:'wx'})
    console.log(JSON.stringify({path:resolve(output),profile:api.canonicalAgentProfileDigest(profile)},null,2))
  } else throw new Error('Use profile NEW-FILE.json [BASE.json] or proof.')
}
