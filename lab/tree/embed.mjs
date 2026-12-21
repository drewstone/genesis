// Optional. Reuse a local, installed runtime and the user's cached EmbeddingGemma.
// No downloaded weights, hosted calls, index mutations or source messages.
import {createHash} from 'node:crypto'
import {createReadStream, readFileSync, lstatSync, writeFileSync, appendFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {homedir} from 'node:os'
import {pathToFileURL} from 'node:url'

process.umask(0o077)
const [jobs, dest, reuse] = process.argv.slice(2)
if (!jobs || !dest) throw Error('Use embed.mjs requests.json embeddings.jsonl [prior-embeddings.jsonl]')
const lib = resolve(process.env.GENESIS_LLAMA_JS || join(homedir(),'.local/lib/fleet-memory/node_modules/node-llama-cpp/dist/index.js'))
const modelPath = resolve(process.env.GENESIS_EMBEDDING_GEMMA || join(homedir(),'.cache/qmd/models/hf_ggml-org_embeddinggemma-300M-Q8_0.gguf'))
if (!lstatSync(modelPath).isFile() || !lstatSync(lib).isFile()) throw Error('Choose a locally installed node-llama-cpp entry and cached EmbeddingGemma GGUF.')
const hash = createHash('sha256')
for await (const chunk of createReadStream(modelPath)) hash.update(chunk)
const modelDigest = hash.digest('hex')
const texts = JSON.parse(readFileSync(jobs,'utf8'))
if (!Array.isArray(texts) || !texts.length || texts.length>20000) throw Error('Expected 1 to 20000 strings.')
// Optional reuse avoids embedding the full ledger again for one new query.
const cached = new Map()
if (reuse) {
  const stat = lstatSync(reuse)
  if (!stat.isFile() || stat.size > 192 << 20) throw Error('Expected a local vector file up to 192 MiB.')
  const [info,...lines] = readFileSync(reuse,'utf8').trimEnd().split('\n')
  const header = JSON.parse(info)
  if (header.modelDigest !== modelDigest || header.format !== 'gemma-f32-v1')
    throw Error('The cached bank must use the same model and vector format.')
  for (const row of lines) {
    const {id,bytes} = JSON.parse(row)
    if (typeof bytes !== 'string' || !bytes.length || bytes.length > 65536 ||
        !/^[a-f0-9]{64}$/.test(id) || cached.has(id)) throw Error('Malformed vector cache.')
    cached.set(id,bytes)
  }
}
const {getLlama,LlamaLogLevel}=await import(pathToFileURL(lib))
const llama=await getLlama({build:'never',skipDownload:true,logLevel:LlamaLogLevel.error})
const model=await llama.loadModel({modelPath})
try {
  const ctx=await model.createEmbeddingContext({contextSize:1536, threads:4})
  try {
    writeFileSync(dest,JSON.stringify({modelDigest,format:'gemma-f32-v1'})+'\n',{flag:'wx',mode:0o600})
    let n=0
    for (const text of new Set(texts)) {
      if (typeof text!=='string'||text.length>1400) throw Error('Invalid bounded embedding request.')
      const id=createHash('sha256').update(text).digest('hex')
      let bytes=cached.get(id)
      if (!bytes) {
        const {vector}=await ctx.getEmbeddingFor(text)
        if (!vector.length || !vector.every(Number.isFinite)) throw Error('Invalid embedding.')
        bytes=Buffer.from(new Float32Array(vector).buffer).toString('base64')
      }
      appendFileSync(dest,JSON.stringify({id,bytes})+'\n')
      if (++n%100===0) console.error(n+' vectors')
    }
    console.log(JSON.stringify({count:n,modelDigest}))
  } finally {await ctx.dispose()}
} finally {await model.dispose();await llama.dispose()}
