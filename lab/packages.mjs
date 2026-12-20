import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Prefer a normal install. A host that already ships the whole stack may
// instead point to its package.json. Never install dependencies at runtime.
const manifest = JSON.parse(readFileSync(new URL('package.json', import.meta.url)))
const local = createRequire(import.meta.url)
const host = join(homedir(), '.local/lib/node_modules/@tangle-network/traces/package.json')
const from = process.env.GENESIS_PACKAGES || (!existsSync(new URL('node_modules/@tangle-network/agent-runtime',import.meta.url))
  && existsSync(host) ? host : null)
const resolver = from ? createRequire(from) : local
export const versions = {}
export async function stack(id) {
  const name = '@tangle-network/' + id
  const pkg = name.split('/').slice(0,2).join('/')
  let entry
  try { entry = resolver.resolve(name) }
  catch { throw new Error('Missing ' + name + '. Use the lab dependencies or set GENESIS_PACKAGES to an installed host package.json.') }
  let dir = dirname(entry)
  while (dirname(dir) !== dir) {
    if (existsSync(join(dir,'package.json'))) {
      const meta = JSON.parse(readFileSync(join(dir,'package.json')))
      if (meta.name === pkg) {
        if (manifest.dependencies[pkg] !== meta.version) throw new Error(pkg + ' version mismatch. See lab/package.json.')
        versions[pkg] = meta.version
        break
      }
    }
    dir = dirname(dir)
  }
  if (!versions[pkg]) throw new Error('Unknown package identity for ' + pkg)
  return import(pathToFileURL(entry))
}
export const [api, mounts, runtime, campaign, experiment] = await Promise.all(
  ['agent-interface','agent-profile-materialize','agent-runtime','agent-eval/campaign','agent-eval/experiment'].map(stack))
