// A SHA seen in an older slice stays there, including retries against a new merge base.
export function partition(events,windows) {
  const cuts=windows.map(v=>Date.parse(v))
  if(cuts.length<2||cuts.some((t,i)=>!Number.isFinite(t)||(i>0&&t<=cuts[i-1]))) throw new Error('Use increasing UTC dates.')
  const ids=new Map(), revisited=new Set(), seen=new Map()
  const slices=cuts.slice(1).map(()=>[])
  const skipped={copy:0,retry:0,outside:0,spanning:0,olderRevision:0}
  for(const row of [...events].sort((a,b)=>a.t-b.t||a.id.localeCompare(b.id))) {
    const {id,t,seconds,head,rev,exact}=row
    const col=cuts.findIndex(c=>t<c)-1
    if(col<0){skipped.outside++;continue}
    if(ids.has(id)){
      if(ids.get(id)!==JSON.stringify(row))throw new Error('Two outcomes for one attempt. Resolve the source first.')
      skipped.copy++;continue
    }
    ids.set(id,JSON.stringify(row))
    const fingerprint=rev+':'+exact
    if(revisited.has(fingerprint)){skipped.retry++;continue}
    revisited.add(fingerprint)
    if(t-1000*seconds<cuts[col]){skipped.spanning++;continue}
    if([head,rev].some(k=>seen.has(k)&&seen.get(k)!==col)){skipped.olderRevision++;continue}
    seen.set(head,col);seen.set(rev,col)
    slices[col].push(row)
  }
  return {skipped,slices}
}
