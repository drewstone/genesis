import {createHash} from 'node:crypto'
const id=s=>createHash('sha256').update(s).digest('hex').slice(0,24)
const taskTerms=new Set((
  'typecheck lint build test tests integration e2e playwright vitest verify shell gate unit check-types '+
  'scripts coverage smoke deploy release cargo pytest'
).split(' '))
export function keys(x){
  const flags=x.flags.filter(f=>taskTerms.has(f)).join('.')
  return ['all','m:'+x.mode,'r:'+x.scope,'t:'+id(x.scope+'|'+flags),'s:'+x.shape,'e:'+x.exact]
}
export function indexCheckHistory(rows){
  if(!rows.length)throw new Error('Empty history.')
  const groups=new Map()
  for(const row of rows)for(const key of keys(row)){
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(row)
  }
  const table={}
  for(const [k,rs] of groups){
    const ss=rs.map(r=>r.seconds).sort((a,b)=>a-b)
    const n=ss.length, sum=rs.reduce((s,x)=>s+x.seconds,0),errors=rs.reduce((s,x)=>s+x.bad,0)
    table[k]=[n,errors,(ss[(n-1)>>1]+ss[n>>1])/2,sum,ss[Math.ceil(n*.9)-1],rs.at(-1).seconds]
  }
  return table
}
export const options=['all','project','exact','last','type','shape','smooth','cautious','recent']
function make(a){
  const [n,fail,median,total,tail,last]=a
  return {n,risk:(fail+1)/(n+2),typical:median,mean:total/n,tail,last}
}
export function estimate(table,features,method){
  const levels=Array.isArray(features)? features:keys(features)
  const [common,mode,base,kind,shape,exact]=levels.map(k=>table[k])
  const local=base||common
  if(method==='all')return make(common)
  if(method==='project')return make(local)
  if(method==='exact')return make(exact||local)
  if(method==='last'){
    const v=make(exact||local)
    return {...v,typical:v.last}
  }
  if(method==='type')return make(kind||local)
  if(method==='shape')return make(shape||kind||local)
  const mass=method==='cautious'?[16,12,12,14,18]:[12,6,5,5,6]
  let g=make(common)
  let prev=0
  for(const [j,row] of [mode,base,kind,shape,exact].entries()) {
    if(!row || (j>=2 && prev===row[0] && method!=='recent'))continue
    const h=make(row),n=h.n
    const shrink=(x,y,m)=>(n*x+m*y)/(m+n)
    g={n,risk:shrink(row[1]/n,g.risk,mass[j]),typical:shrink(h.typical,g.typical,2),
      mean:shrink(h.mean,g.mean,3),tail:shrink(h.tail,g.tail,6),last:h.last}
    prev=n
  }
  if(method==='recent')g.typical=.7*g.typical+.3*g.last
  return g
}
