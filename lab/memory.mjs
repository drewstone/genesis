// Explicit opt-in for one earlier, compatible local campaign. All files stay
// under its private run directory. Runtime verifies the receipt and recomputes
// paired training evidence from ledger bytes. Do not import previous finals.
import {lstatSync,realpathSync,readFileSync} from 'node:fs'
import {join,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {campaign} from './packages.mjs'

export function priorSearch(home,id,parts) {
  if(!/^exp-[0-9a-f]{32}$/.test(id)) throw new Error('Use the request ID of a local scored run.')
  const dir=join(home,id), st=lstatSync(dir)
  if(!st.isDirectory() || st.uid!==process.getuid() || st.mode&0o077)
    throw new Error('Expected one private, local run.')
  const root=realpathSync(dir)+sep
  const storage={read(path){
    if(!realpathSync(path).startsWith(root) || !lstatSync(path).isFile())throw new Error('Read outside the prior run.')
    return readFileSync(path,'utf8')
  }}
  const receipt=JSON.parse(storage.read(join(dir,'history.json')))
  const path=receipt.ledger.uri.startsWith('file:')?fileURLToPath(receipt.ledger.uri):receipt.ledger.uri
  if(!realpathSync(path).startsWith(root+'search'+sep))throw new Error('Unexpected history path.')
  // Runtime protects its own partitions. The separate student exam is
  // ours to protect, including against the prior campaign's development data.
  const {header}=campaign.verifySearchHistoryArtifact(receipt,storage)
  if(header.finalEvidence?.requestId!==id)throw new Error('Mismatched prior request.')
  const {train,selection,test}=header.splits
  const oldExam=JSON.parse(storage.read(join(dir,'student.json')))
  if(!Array.isArray(oldExam)||!oldExam.length||oldExam.some(r=>typeof r.id!=='string'))
    throw new Error('Missing prior student roster.')
  const reserved=new Set([...test.tasks.map(t=>t.unitId),...oldExam.map(r=>r.id)])
  const priorUnits=new Set([...reserved,...train.tasks.map(t=>t.unitId),...selection.tasks.map(t=>t.unitId)])
  if(parts.student.some(r=>priorUnits.has(r.id)) ||
    [...parts.train,...parts.selection,...parts.final].some(r=>reserved.has(r.id)))
    throw new Error('A reserved or student case overlaps the prior campaign. Use fresh cases.')
  return {receipt,options:{receipts:[receipt],maxAttempts:8,notAfter:Date.now(),storage}}
}

export function readMoves(summary,id) {
  // This is the pinned Runtime text projection. A format change must be
  // visible. Never send full context, case IDs or raw notes to the proposer.
  const marker='## Prior verified training attempts, newest first'
  const lines=String(summary).split(marker).at(1)?.trim().split('\n') || []
  const moves=[]
  for(const line of lines) {
    if(!line.startsWith('{'))continue
    const row=JSON.parse(line)
    if(row.search!==id || !Number.isInteger(row.pairedTrainUnits))throw new Error('Incompatible memory row.')
    if(row.pairedTrainUnits>0 && Number.isFinite(row.pairedTrainDelta))
      moves.push({n:row.pairedTrainUnits,delta:row.pairedTrainDelta})
  }
  if(!moves.length)throw new Error('No verified paired training results in that run.')
  return moves
}
